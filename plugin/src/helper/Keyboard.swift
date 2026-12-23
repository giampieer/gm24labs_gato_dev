import AppKit

func key(_ code: Int, _ mods: [String]) {
  let trusted = AXIsProcessTrustedWithOptions(
    [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary)
  guard trusted else { return send(["t": "toast", "m": "falta permiso de Accesibilidad"]) }
  var f: CGEventFlags = []
  for m in mods {
    f.insert(
      [
        "cmd": .maskCommand, "shift": .maskShift, "alt": .maskAlternate, "ctrl": .maskControl,
        "fn": .maskSecondaryFn,
      ][m] ?? [])
  }
  for d in [true, false] {
    let e = CGEvent(keyboardEventSource: nil, virtualKey: CGKeyCode(code), keyDown: d)
    e?.flags = f
    e?.post(tap: .cghidEventTap)
  }
}
