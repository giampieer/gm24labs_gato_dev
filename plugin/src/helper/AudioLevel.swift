import Accelerate
import AudioToolbox
import CoreAudio
import Foundation

/// Real level of the audio leaving the Mac. Nothing is recorded.
final class Tap {
  var tap = AudioObjectID(0), agg = AudioObjectID(0), proc: AudioDeviceIOProcID?, on = false
  let n = 1024
  lazy var fft = vDSP_create_fftsetup(10, FFTRadix(kFFTRadix2))!
  var ring = [Float](repeating: 0, count: 1024), w = 0
  let lock = NSLock()
  func start() {
    guard !on, #available(macOS 14.2, *) else { return }
    let d = CATapDescription(stereoGlobalTapButExcludeProcesses: [])
    d.isPrivate = true
    d.muteBehavior = .unmuted
    guard AudioHardwareCreateProcessTap(d, &tap) == 0 else {
      return send(["t": "toast", "m": "sin permiso de audio"])
    }
    let desc: [String: Any] = [
      kAudioAggregateDeviceNameKey: "Panorama", kAudioAggregateDeviceUIDKey: UUID().uuidString,
      kAudioAggregateDeviceIsPrivateKey: true, kAudioAggregateDeviceTapAutoStartKey: true,
      kAudioAggregateDeviceTapListKey: [
        [kAudioSubTapUIDKey: d.uuid.uuidString, kAudioSubTapDriftCompensationKey: true]
      ],
    ]
    guard AudioHardwareCreateAggregateDevice(desc as CFDictionary, &agg) == 0 else {
      AudioHardwareDestroyProcessTap(tap)
      return
    }
    AudioDeviceCreateIOProcIDWithBlock(&proc, agg, nil) { [unowned self] _, input, _, _, _ in
      let l = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: input))
      guard let b = l.first, let p = b.mData?.assumingMemoryBound(to: Float.self) else { return }
      let ch = max(1, Int(b.mNumberChannels))
      let c = Int(b.mDataByteSize) / 4 / ch
      self.lock.lock()
      for i in 0..<c {
        self.ring[self.w] = p[i * ch]
        self.w = (self.w + 1) % self.n
      }
      self.lock.unlock()
    }
    AudioDeviceStart(agg, proc)
    on = true
  }
  func stop() {
    guard on, #available(macOS 14.2, *) else { return }
    AudioDeviceStop(agg, proc)
    if let p = proc { AudioDeviceDestroyIOProcID(agg, p) }
    AudioHardwareDestroyAggregateDevice(agg)
    AudioHardwareDestroyProcessTap(tap)
    on = false
  }
  func bands() -> [Double] {
    lock.lock()
    var x = Array(ring[w...] + ring[..<w])
    lock.unlock()
    var win = [Float](repeating: 0, count: n)
    vDSP_hann_window(&win, vDSP_Length(n), 0)
    vDSP_vmul(x, 1, win, 1, &x, 1, vDSP_Length(n))
    var re = [Float](repeating: 0, count: n / 2)
    var im = re
    var mg = re
    re.withUnsafeMutableBufferPointer { r in
      im.withUnsafeMutableBufferPointer { i in
        var s = DSPSplitComplex(realp: r.baseAddress!, imagp: i.baseAddress!)
        x.withUnsafeBufferPointer {
          $0.baseAddress!.withMemoryRebound(to: DSPComplex.self, capacity: n / 2) {
            vDSP_ctoz($0, 2, &s, 1, vDSP_Length(n / 2))
          }
        }
        vDSP_fft_zrip(fft, &s, 1, 10, FFTDirection(FFT_FORWARD))
        vDSP_zvabs(&s, 1, &mg, 1, vDSP_Length(n / 2))
      }
    }
    return (0..<24).map { k in
      let a = Int(pow(250, Double(k) / 24)) + 1
      let b = max(a + 1, Int(pow(250, Double(k + 1) / 24)) + 1)
      let m = Double(mg[a..<min(b, n / 2)].max() ?? 0) / Double(n)
      return (max(0, min(1, (20 * log10(max(m, 1e-6)) + 72) / 60)) * 100).rounded() / 100
    }
  }
}
let tap = Tap()
