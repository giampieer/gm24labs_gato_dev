import AudioToolbox
import CoreAudio

let glob = kAudioObjectPropertyScopeGlobal
let outS = kAudioObjectPropertyScopeOutput
let inS = kAudioObjectPropertyScopeInput
func get<T>(
  _ o: AudioObjectID, _ s: AudioObjectPropertySelector, _ sc: AudioObjectPropertyScope, _ v: inout T
) -> Bool {
  var a = AudioObjectPropertyAddress(mSelector: s, mScope: sc, mElement: 0)
  var z = UInt32(MemoryLayout<T>.size)
  return AudioObjectGetPropertyData(o, &a, 0, nil, &z, &v) == 0
}
func put<T>(_ o: AudioObjectID, _ s: AudioObjectPropertySelector, _ sc: AudioObjectPropertyScope, _ v: T)
  -> Bool
{
  var a = AudioObjectPropertyAddress(mSelector: s, mScope: sc, mElement: 0)
  var x = v
  return AudioObjectSetPropertyData(o, &a, 0, nil, UInt32(MemoryLayout<T>.size), &x) == 0
}
func dev(_ input: Bool) -> AudioDeviceID {
  var d = AudioDeviceID(0)
  _ = get(
    1, input ? kAudioHardwarePropertyDefaultInputDevice : kAudioHardwarePropertyDefaultOutputDevice, glob, &d)
  return d
}
let vmain = kAudioHardwareServiceDeviceProperty_VirtualMainVolume
func vol(_ input: Bool) -> Double {
  var v: Float = -1
  return get(dev(input), vmain, input ? inS : outS, &v) ? Double(v) : -1
}
func muted(_ input: Bool) -> Bool {
  var m: UInt32 = 0
  return get(dev(input), kAudioDevicePropertyMute, input ? inS : outS, &m) && m == 1
}
func bundleOf(_ p: AudioObjectID) -> String {
  var a = AudioObjectPropertyAddress(mSelector: kAudioProcessPropertyBundleID, mScope: glob, mElement: 0)
  var s: Unmanaged<CFString>?
  var z = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
  return AudioObjectGetPropertyData(p, &a, 0, nil, &z, &s) == 0
    ? (s?.takeRetainedValue() as String? ?? "") : ""
}
func playing(_ sel: AudioObjectPropertySelector = kAudioProcessPropertyIsRunningOutput) -> [String] {
  var a = AudioObjectPropertyAddress(
    mSelector: kAudioHardwarePropertyProcessObjectList, mScope: glob, mElement: 0)
  var z: UInt32 = 0
  guard AudioObjectGetPropertyDataSize(1, &a, 0, nil, &z) == 0, z > 0 else { return [] }
  var ps = [AudioObjectID](repeating: 0, count: Int(z) / 4)
  AudioObjectGetPropertyData(1, &a, 0, nil, &z, &ps)
  return ps.compactMap {
    var r: UInt32 = 0
    return get($0, sel, glob, &r) && r == 1 ? bundleOf($0) : nil
  }.filter { !$0.isEmpty }
}
