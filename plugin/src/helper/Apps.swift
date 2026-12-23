import AppKit

// Path of an app from the name macOS shows, which may be translated («Mensajes» is Messages.app).
private var appPaths: [String: String] = [:]
private var lastRead = Date.distantPast
private let appsLock = NSLock()

func pathOfApp(_ name: String) -> String {
  appsLock.lock()
  defer { appsLock.unlock() }
  let n = name.trimmingCharacters(in: .whitespaces).lowercased()
  guard !n.isEmpty else { return "" }
  if let p = appPaths[n] { return p }
  /* if missing, it may be a newly installed app; it is read again at most once a minute */
  if Date().timeIntervalSince(lastRead) > 60 { readApps() }
  return appPaths[n] ?? ""
}

private func readApps() {
  lastRead = Date()
  let fm = FileManager.default
  let root = [
    "/System/Library/CoreServices", "/System/Applications", "/Applications",
    NSHomeDirectory() + "/Applications",
  ]
  for c in root {
    for f in (try? fm.contentsOfDirectory(atPath: c)) ?? [] {
      let p = c + "/" + f
      if f.hasSuffix(".app") {
        remember(p)
      } else if c != root[0], !f.hasPrefix("."), let children = try? fm.contentsOfDirectory(atPath: p) {
        for h in children where h.hasSuffix(".app") { remember(p + "/" + h) }
      }
    }
  }
}

private func remember(_ p: String) {
  let file = (p as NSString).lastPathComponent
  let b = Bundle(path: p)
  let names = [
    FileManager.default.displayName(atPath: p), file,
    b?.infoDictionary?["CFBundleDisplayName"] as? String, b?.infoDictionary?["CFBundleName"] as? String,
    translatedName(p),
  ]
  for case let n? in names where !n.isEmpty {
    appPaths[n.replacingOccurrences(of: ".app", with: "").lowercased()] = p
  }
}

/* Apple's apps keep every translation together, in InfoPlist.loctable */
private func translatedName(_ p: String) -> String? {
  guard let d = NSDictionary(contentsOfFile: p + "/Contents/Resources/InfoPlist.loctable") else { return nil }
  for i in Locale.preferredLanguages {
    let parts = i.split(separator: "-")
    for k in [i.replacingOccurrences(of: "-", with: "_"), String(parts[0]) + "_419", String(parts[0])] {
      if let t = d[k] as? [String: Any], let n = (t["CFBundleDisplayName"] ?? t["CFBundleName"]) as? String {
        return n
      }
    }
  }
  return nil
}
