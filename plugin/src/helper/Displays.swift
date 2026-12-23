import AppKit
import ScreenCaptureKit

// The Mac displays, left to right, with a live thumbnail while the folder is open.
extension NSScreen {
  var id: CGDirectDisplayID {
    deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? CGDirectDisplayID ?? 0
  }
}

final class DisplayWatcher {
  private var streams: [CGDirectDisplayID: ScreenStream] = [:]
  private var thumbnails: [CGDirectDisplayID: (v: Int, i: String)] = [:]
  private var sentVersions: [CGDirectDisplayID: Int] = [:]
  private var timer: Timer?
  private var lastList = ""
  private var requestingStreams = false
  private(set) var live = false

  func startWatching() {
    setLive(false)
    NotificationCenter.default.addObserver(
      forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main
    ) { _ in self.refresh() }
  }

  func setLive(_ v: Bool) {
    live = v
    if !v {
      streams.values.forEach { $0.stopStream() }
      streams = [:]
      thumbnails = [:]
      sentVersions = [:]
    }
    timer?.invalidate()
    timer = Timer(timeInterval: v ? 1.0 / 15 : 5, repeats: true) { _ in self.refresh() }
    RunLoop.main.add(timer!, forMode: .common)
    lastList = ""
    refresh()
  }

  private var sortedScreens: [NSScreen] {
    NSScreen.screens.sorted { $0.frame.minX < $1.frame.minX }
  }

  private func refresh() {
    if live { captureDisplays() }
    let p = CGEvent(source: nil)?.location ?? .zero
    let l = sortedScreens.map { s in
      describe(String(s.id), s.localizedName, CGDisplayBounds(s.id), p, s.id)
    }
    guard let d = try? JSONSerialization.data(withJSONObject: l, options: .sortedKeys),
      let s = String(data: d, encoding: .utf8), s != lastList
    else { return }
    lastList = s
    send(["t": "displays", "l": l])
  }

  private func describe(_ id: String, _ n: String, _ m: CGRect, _ p: CGPoint, _ d: CGDirectDisplayID)
    -> [String: Any]
  {
    let hasPointer = m.contains(p)
    var o: [String: Any] = ["id": id, "n": n, "w": m.width, "h": m.height, "act": hasPointer]
    o["x"] = hasPointer && live ? ((p.x - m.minX) / m.width * 1000).rounded() / 1000 : 0.5
    o["y"] = hasPointer && live ? ((p.y - m.minY) / m.height * 1000).rounded() / 1000 : 0.5
    /* the thumbnail only travels when it changes */
    if let q = thumbnails[d], sentVersions[d] != q.v {
      sentVersions[d] = q.v
      o["v"] = q.v
      o["mini"] = q.i
    }
    return o
  }

  private func captureDisplays() {
    let missing = sortedScreens.map(\.id).filter { streams[$0]?.isLive != true }
    guard !missing.isEmpty, !requestingStreams, canRecord() else { return }
    requestingStreams = true
    Task {
      let c = try? await SCShareableContent.current
      await MainActor.run {
        self.requestingStreams = false
        guard self.live else { return }
        for d in c?.displays ?? [] where missing.contains(d.displayID) {
          let id = d.displayID
          let k = min(248 / Double(d.width), 160 / Double(d.height))
          self.streams[id] = ScreenStream(
            SCContentFilter(display: d, excludingWindows: []), pixelWidth: Int(Double(d.width) * k),
            pixelHeight: Int(Double(d.height) * k), framesPerSecond: 10, quality: 0.6
          ) { i in
            DispatchQueue.main.async { self.thumbnails[id] = ((self.thumbnails[id]?.v ?? 0) + 1, i) }
          }
        }
      }
    }
  }

  /* moves the pointer to the center and activates the front window */
  func goTo(_ id: String) {
    guard let s = sortedScreens.first(where: { String($0.id) == id }) else { return }
    let m = CGDisplayBounds(s.id)
    CGWarpMouseCursorPosition(CGPoint(x: m.midX, y: m.midY))
    CGAssociateMouseAndMouseCursorPosition(1)
    if let v = firstWindow(inside: m) { bringToFront(v) }
  }
}
let displayWatcher = DisplayWatcher()
