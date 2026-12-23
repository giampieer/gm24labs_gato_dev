import AppKit

// The chat key: opens and closes it. It never types in WhatsApp, so nothing is sent by mistake.
let whatsAppId = "net.whatsapp.WhatsApp"

func toggleChat(_ shouldOpen: Bool, _ name: String, _ phone: String) {
  let a = NSRunningApplication.runningApplications(withBundleIdentifier: whatsAppId).first
  guard shouldOpen else {
    a?.hide()
    return
  }
  let number = phone.filter(\.isNumber)
  if !number.isEmpty, let u = URL(string: "whatsapp://send?phone=\(number)") {
    NSWorkspace.shared.open(u)
    return
  }
  guard let u = NSWorkspace.shared.urlForApplication(withBundleIdentifier: whatsAppId) else {
    return send(["t": "toast", "m": "Instala WhatsApp para Mac"])
  }
  NSWorkspace.shared.openApplication(at: u, configuration: NSWorkspace.OpenConfiguration()) { p, _ in
    guard let p, AXIsProcessTrusted(), !name.isEmpty else { return }
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
      let e = AXUIElementCreateApplication(p.processIdentifier)
      AXUIElementSetMessagingTimeout(e, 0.5)
      /* a group has no direct link: its row is pressed if it is visible in the list */
      let q = try! NSRegularExpression(
        pattern: "^\\W*" + NSRegularExpression.escapedPattern(for: name) + "(\\W|$)",
        options: .caseInsensitive)
      if !pressButton(e, q) { send(["t": "toast", "m": "Busca el chat en WhatsApp"]) }
    }
  }
}
