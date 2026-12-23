import AppKit

// A monito_real_time button: brings the app to the front and sends its shortcut, menu command or button.
private let hangupPattern = try! NSRegularExpression(
  pattern: "^(colgar|salir de la llamada|abandonar|finalizar( la)? llamada|leave( call)?|hang ?up|end call)",
  options: .caseInsensitive)

func findApp(_ b: String) -> NSRunningApplication? {
  b.hasPrefix("/")
    ? NSWorkspace.shared.runningApplications.first { $0.bundleURL?.path == b }
    : NSRunningApplication.runningApplications(withBundleIdentifier: b).first
}

func sendRemote(_ b: String, _ title: String, _ keyCode: Int?, _ mods: [String], hangup: Bool) {
  guard AXIsProcessTrusted() else { return send(["t": "toast", "m": "falta permiso de Accesibilidad"]) }
  guard let a = findApp(b) else { return send(["t": "toast", "m": "Esa app ya no está abierta"]) }
  let delay = a.isActive ? 0 : 0.2
  if !a.isActive { a.activate() }
  DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
    /* the shortcut is only sent if the app reached the front: nothing is ever typed into another one */
    if let k = keyCode {
      return a.isActive ? key(k, mods) : send(["t": "toast", "m": "No pude traer la app al frente"])
    }
    let e = AXUIElementCreateApplication(a.processIdentifier)
    AXUIElementSetMessagingTimeout(e, 0.5)
    let ok = hangup ? pressButton(e, hangupPattern) : pressMenuItem(e, title)
    if !ok { send(["t": "toast", "m": hangup ? "Cuelga desde la app" : "Esa orden no está disponible"]) }
  }
}

func pressButton(_ root: AXUIElement, _ buttonPattern: NSRegularExpression) -> Bool {
  var n = 0
  func search(_ e: AXUIElement, _ d: Int) -> Bool {
    n += 1
    guard d < 24, n < 2500 else { return false }
    if ax(e, kAXRoleAttribute) as? String == kAXButtonRole as String {
      for k in [kAXTitleAttribute, kAXDescriptionAttribute] {
        if let t = ax(e, k) as? String, matches(buttonPattern, t) {
          return AXUIElementPerformAction(e, kAXPressAction as CFString) == .success
        }
      }
    }
    return (ax(e, kAXChildrenAttribute) as? [AXUIElement] ?? []).contains { search($0, d + 1) }
  }
  return (ax(root, kAXWindowsAttribute) as? [AXUIElement] ?? []).contains { search($0, 0) }
}

/* media key: 16 play or pause, 17 next, 18 previous */
func mediaKey(_ k: Int) {
  for d in [0xA, 0xB] {
    NSEvent.otherEvent(
      with: .systemDefined, location: .zero, modifierFlags: NSEvent.ModifierFlags(rawValue: UInt(d << 8)),
      timestamp: 0, windowNumber: 0, context: nil, subtype: 8, data1: (k << 16) | (d << 8), data2: -1)?
      .cgEvent?.post(tap: .cghidEventTap)
  }
}
