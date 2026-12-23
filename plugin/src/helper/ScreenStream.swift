import AppKit
import CoreImage
import ScreenCaptureKit

// Live image of a display, as JPEG. Nothing is saved to disk.
let imageContext = CIContext(options: [.cacheIntermediates: false])
let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!

/* asks for Screen Recording only once per launch */
var askedToRecord = false
func canRecord() -> Bool {
  if CGPreflightScreenCaptureAccess() { return true }
  if !askedToRecord {
    askedToRecord = true
    CGRequestScreenCaptureAccess()
    send(["t": "toast", "m": "Permite Grabación de pantalla"])
  }
  return false
}

final class ScreenStream: NSObject, SCStreamOutput, SCStreamDelegate {
  private var captureStream: SCStream?
  private var closed = false
  private let workQueue = DispatchQueue(label: "capture", qos: .userInteractive)
  private let quality: Double
  private let onFrame: (String) -> Void

  init(
    _ contentFilter: SCContentFilter, pixelWidth: Int, pixelHeight: Int, framesPerSecond: Int,
    quality: Double = 0.7,
    onFrame: @escaping (String) -> Void
  ) {
    self.quality = quality
    self.onFrame = onFrame
    super.init()
    let c = SCStreamConfiguration()
    c.width = max(2, pixelWidth)
    c.height = max(2, pixelHeight)
    c.minimumFrameInterval = CMTime(value: 1, timescale: CMTimeScale(framesPerSecond))
    c.showsCursor = false
    c.queueDepth = 3
    let f = SCStream(filter: contentFilter, configuration: c, delegate: self)
    captureStream = f
    try? f.addStreamOutput(self, type: .screen, sampleHandlerQueue: workQueue)
    f.startCapture { e in if e != nil { self.stopStream() } }
  }

  var isLive: Bool { !closed }

  func stopStream() {
    guard !closed else { return }
    closed = true
    captureStream?.stopCapture { _ in }
    captureStream = nil
  }

  func stream(_ s: SCStream, didStopWithError e: Error) { closed = true }

  func stream(_ s: SCStream, didOutputSampleBuffer b: CMSampleBuffer, of t: SCStreamOutputType) {
    guard !closed, let p = b.imageBuffer else { return }
    let k = CIImageRepresentationOption(rawValue: kCGImageDestinationLossyCompressionQuality as String)
    guard
      let d = imageContext.jpegRepresentation(
        of: CIImage(cvPixelBuffer: p), colorSpace: sRGB, options: [k: quality])
    else { return }
    onFrame("data:image/jpeg;base64," + d.base64EncodedString())
  }
}
