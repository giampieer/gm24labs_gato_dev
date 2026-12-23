import AppKit

// The app at the front: name, window title and commands from its menu bar.
final class FrontAppWatcher {
  private let workQueue = DispatchQueue(label: "front")
  private var lastSent = ""
  private var menu: (pid: pid_t, l: [[String]]) = (0, [])
  private let ownPid = ProcessInfo.processInfo.processIdentifier

  func check() {
    guard let a = NSWorkspace.shared.frontmostApplication, a.processIdentifier != ownPid else { return }
    workQueue.async {
      let e = AXUIElementCreateApplication(a.processIdentifier)
      AXUIElementSetMessagingTimeout(e, 0.25)
      var t = ""
      if AXIsProcessTrusted() {
        if let w = ax(e, kAXFocusedWindowAttribute) {
          t = ax(w as! AXUIElement, kAXTitleAttribute) as? String ?? ""
        }
        if self.menu.pid != a.processIdentifier { self.menu = (a.processIdentifier, menuCommands(e)) }
      }
      let o: [String: Any] = [
        "t": "front", "n": a.localizedName ?? "", "b": a.bundleIdentifier ?? "",
        "p": a.bundleURL?.path ?? "", "ti": String(t.prefix(160)), "menu": self.menu.l,
      ]
      guard let d = try? JSONSerialization.data(withJSONObject: o, options: .sortedKeys),
        let s = String(data: d, encoding: .utf8), s != self.lastSent
      else { return }
      self.lastSent = s
      send(o)
    }
  }
}
let frontWatcher = FrontAppWatcher()

/* those that close or hide the app are not offered: an accidental touch would be annoying */
private let hiddenMenuPattern = try! NSRegularExpression(
  pattern:
    "^(salir|cerrar|ocultar|minimizar|ajustes|preferencias|quit|close|hide|minimi[sz]e|settings|preferences|delete|eliminar|borrar)",
  options: .caseInsensitive)

private func walkMenu(_ e: AXUIElement, _ f: (AXUIElement, String) -> Bool) -> Bool {
  let menus = (ax(e, kAXMenuBarAttribute)).map {
    ax($0 as! AXUIElement, kAXChildrenAttribute) as? [AXUIElement] ?? []
  }
  /* the first is Apple's and the second belongs to the app itself */
  for m in (menus ?? []).dropFirst(2) {
    for l in ax(m, kAXChildrenAttribute) as? [AXUIElement] ?? [] {
      for i in ax(l, kAXChildrenAttribute) as? [AXUIElement] ?? [] {
        if let t = ax(i, kAXTitleAttribute) as? String, !t.isEmpty, f(i, t) { return true }
      }
    }
  }
  return false
}

/* only those with a shortcut: the ones the app itself considers important */
func menuCommands(_ e: AXUIElement) -> [[String]] {
  var l: [[String]] = []
  _ = walkMenu(e) { i, t in
    if let k = ax(i, kAXMenuItemCmdCharAttribute) as? String, !k.isEmpty, !matches(hiddenMenuPattern, t) {
      l.append([t])
    }
    return l.count >= 12
  }
  return l
}

func pressMenuItem(_ e: AXUIElement, _ title: String) -> Bool {
  walkMenu(e) { i, t in
    t == title && AXUIElementPerformAction(i, kAXPressAction as CFString) == .success
  }
}
