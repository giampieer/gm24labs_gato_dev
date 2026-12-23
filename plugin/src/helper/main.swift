// Panorama helper: talks to macOS and answers the plugin over a local socket (one JSON per line).
import AppKit
import CoreAudio

setvbuf(stdout, nil, _IOLBF, 0)
guard CommandLine.arguments.count > 1 else {
  print("missing socket")
  exit(2)
}
let sockPath = CommandLine.arguments[1]
let fd = socket(AF_UNIX, SOCK_STREAM, 0)
var sa = sockaddr_un()
sa.sun_family = sa_family_t(AF_UNIX)
_ = withUnsafeMutablePointer(to: &sa.sun_path) { p in
  sockPath.withCString { strlcpy(UnsafeMutableRawPointer(p).assumingMemoryBound(to: CChar.self), $0, 104) }
}
let okc = withUnsafePointer(to: &sa) {
  $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
    connect(fd, $0, socklen_t(MemoryLayout<sockaddr_un>.size))
  }
}
guard okc == 0 else {
  print("cannot connect")
  exit(3)
}
signal(SIGPIPE, SIG_IGN)

callWatcher.loop()
/* the Accessibility permission is requested once per helper version */
if !AXIsProcessTrusted() {
  let k = "prompted"
  let v =
    (try? FileManager.default.attributesOfItem(atPath: Bundle.main.executablePath ?? ""))?[.size] as? Int ?? 0
  if UserDefaults.standard.integer(forKey: k) != v {
    UserDefaults.standard.set(v, forKey: k)
    _ = AXIsProcessTrustedWithOptions(
      [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary)
  }
}

Thread.detachNewThread {
  var buf = Data()
  var b = [UInt8](repeating: 0, count: 65536)
  while true {
    let n = read(fd, &b, b.count)
    if n <= 0 { exit(0) }
    buf.append(contentsOf: b[0..<n])
    while let i = buf.firstIndex(of: 10) {
      let l = buf[buf.startIndex..<i]
      buf.removeSubrange(buf.startIndex...i)
      if let o = try? JSONSerialization.jsonObject(with: Data(l)) as? [String: Any] {
        DispatchQueue.main.async { run(o) }
      }
    }
  }
}
var lastS = ""
let t1 = Timer(timeInterval: 0.3, repeats: true) { _ in
  let o: [String: Any] = [
    "t": "state", "vol": vol(false), "mute": muted(false), "mic": !muted(true) && vol(true) != 0,
    "bri": bri(), "playingApps": playing(), "micApps": playing(kAudioProcessPropertyIsRunningInput),
    "micv": vol(true), "ax": AXIsProcessTrusted(),
    "wallpaper": NSScreen.screens.compactMap { NSWorkspace.shared.desktopImageURL(for: $0)?.path }.first
      ?? "",
    "openApps": NSWorkspace.shared.runningApplications.filter { $0.activationPolicy == .regular }.compactMap {
      $0.bundleURL?.path
    }.sorted(),
  ]
  if let d = try? JSONSerialization.data(withJSONObject: o, options: .sortedKeys),
    let s = String(data: d, encoding: .utf8), s != lastS
  {
    lastS = s
    send(o)
  }
}
let t2 = Timer(timeInterval: 0.033, repeats: true) { _ in
  if tap.on { send(["t": "level", "b": tap.bands()]) }
}
let t3 = Timer(timeInterval: 0.4, repeats: true) { _ in frontWatcher.check() }
RunLoop.main.add(t3, forMode: .common)
RunLoop.main.add(t1, forMode: .common)
RunLoop.main.add(t2, forMode: .common)
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
displayWatcher.startWatching()
app.run()
