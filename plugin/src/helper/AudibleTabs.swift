import AppKit

// Browsers mark each tab that is playing. macOS only tells which browser is playing, not which tab.
private let audibleMark = try! NSRegularExpression(
  pattern:
    "\\s*[-–—,:(]?\\s*(reproduciendo audio|audio en reproducci[oó]n|se est[aá] reproduciendo audio|audio playing|playing audio)\\)?.*$",
  options: .caseInsensitive)

private let audibleQueue = DispatchQueue(label: "audible-tabs")

func audibleTabs(_ bundle: String) {
  audibleQueue.async {
    var l: [String] = []
    if AXIsProcessTrusted(),
      let a = NSRunningApplication.runningApplications(withBundleIdentifier: bundle).first
    {
      let e = AXUIElementCreateApplication(a.processIdentifier)
      AXUIElementSetMessagingTimeout(e, 0.25)
      var n = 0
      func search(_ e: AXUIElement, _ d: Int) {
        n += 1
        guard d < 12, n < 900 else { return }
        let role = ax(e, kAXRoleAttribute) as? String
        /* inside the page there are no browser tabs and it can be huge */
        if role == "AXWebArea" { return }
        if role == kAXRadioButtonRole as String {
          for k in [kAXDescriptionAttribute, kAXTitleAttribute] {
            if let t = ax(e, k) as? String, matches(audibleMark, t) {
              let r = NSRange(t.startIndex..., in: t)
              l.append(audibleMark.stringByReplacingMatches(in: t, range: r, withTemplate: ""))
              return
            }
          }
          return
        }
        for c in ax(e, kAXChildrenAttribute) as? [AXUIElement] ?? [] { search(c, d + 1) }
      }
      for w in ax(e, kAXWindowsAttribute) as? [AXUIElement] ?? [] { search(w, 0) }
    }
    send(["t": "audible", "b": bundle, "l": l])
  }
}
