import AVFoundation
import AppKit

func video(_ path: String, _ out: String) async {
  let a = AVURLAsset(url: URL(fileURLWithPath: path))
  let g = AVAssetImageGenerator(asset: a)
  g.appliesPreferredTrackTransform = true
  g.requestedTimeToleranceBefore = .zero
  g.requestedTimeToleranceAfter = .zero
  let dur = (try? await a.load(.duration).seconds) ?? 0
  let n = min(225, Int(dur * 15))
  guard n > 0 else { return send(["t": "video", "in": path, "n": 0]) }
  try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
  var k = 0
  for i in 0..<n {
    guard let r = try? await g.image(at: CMTime(seconds: Double(i) / 15, preferredTimescale: 600)).image
    else { continue }
    let c = CGContext(
      data: nil, width: 800, height: 100, bitsPerComponent: 8, bytesPerRow: 0,
      space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    c.interpolationQuality = .high
    let s = max(800 / Double(r.width), 100 / Double(r.height))
    let w = Double(r.width) * s
    let h = Double(r.height) * s
    c.draw(r, in: CGRect(x: (800 - w) / 2, y: (100 - h) / 2, width: w, height: h))
    if let d = NSBitmapImageRep(cgImage: c.makeImage()!).representation(
      using: .jpeg, properties: [.compressionFactor: 0.82])
    {
      try? d.write(to: URL(fileURLWithPath: "\(out)/\(k).jpg"))
      k += 1
    }
  }
  send(["t": "video", "in": path, "n": k])
}
func icon(_ path: String, _ out: String) {
  let i = NSWorkspace.shared.icon(forFile: path)
  let r = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: 144, pixelsHigh: 144, bitsPerSample: 8, samplesPerPixel: 4,
    hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: r)
  i.draw(in: NSRect(x: 0, y: 0, width: 144, height: 144))
  NSGraphicsContext.restoreGraphicsState()
  try? r.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: out))
  send(["t": "icon", "p": path])
}
