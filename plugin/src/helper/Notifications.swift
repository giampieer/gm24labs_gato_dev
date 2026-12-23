import AppKit

// Incoming calls and notifications. Their text is never stored or logged.
let callPattern = try! NSRegularExpression(
  pattern:
    "llamada entrante|videollamada|te est[aá] llamando|est[aá] llamando|ll[aá]mandote|llamada de|incoming .*call|is calling|calling you|facetime (audio|video|de audio|de video)",
  options: .caseInsensitive)
let notCallPattern = try! NSRegularExpression(
  pattern: "perdid|missed|finaliz|ended|invitaci|invitation|evento|event|grabaci|recording",
  options: .caseInsensitive)
let acceptPattern = try! NSRegularExpression(
  pattern: "^(aceptar|contestar|responder|accept|answer|unirse|join)", options: .caseInsensitive)
let declinePattern = try! NSRegularExpression(
  pattern: "^(rechazar|ignorar|decline|ignore|reject)", options: .caseInsensitive)
func matches(_ r: NSRegularExpression, _ s: String) -> Bool {
  r.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) != nil
}
func ax(_ e: AXUIElement, _ k: String) -> AnyObject? {
  var v: AnyObject?
  return AXUIElementCopyAttributeValue(e, k as CFString, &v) == .success ? v : nil
}
let clockPattern = try! NSRegularExpression(
  pattern: "^(ahora|now|hace .*|.* ago|\\d+ ?(s|m|min|h)|\\d{1,2}:\\d\\d.*)$", options: .caseInsensitive)
let justNowPattern = try! NSRegularExpression(
  pattern: "^(ahora|now|just now|hace (un|1) (s|min)|(1 ?m|\\d+ ?s)( ago)?$|hace \\d+ s)",
  options: .caseInsensitive)
final class CallWatcher {
  let q = DispatchQueue(label: "calls"),
    apps = [
      "com.microsoft.teams2", "net.whatsapp.WhatsApp", "ru.keepcoder.Telegram", "com.apple.FaceTime",
      "com.apple.mobilephone", "us.zoom.xos", "com.tinyspeck.slackmacgap", "com.hnc.Discord",
      "Cisco-Systems.Spark", "com.automattic.beeper.desktop",
    ]
  var acceptButton: (AXUIElement, String)?, declineButton: (AXUIElement, String)?, last = "", misses = 0
  func inspect(
    _ e: AXUIElement, _ d: Int, _ n: inout Int, _ t: inout [String], _ a: inout (AXUIElement, String)?,
    _ r: inout (AXUIElement, String)?
  ) {
    n += 1
    guard d < 14, n < 260 else { return }
    let role = ax(e, kAXRoleAttribute) as? String ?? ""
    let s = [kAXTitleAttribute, kAXValueAttribute, kAXDescriptionAttribute].compactMap {
      ax(e, $0) as? String
    }.filter { !$0.isEmpty && $0.count < 160 }
    if role == kAXButtonRole as String {
      for x in s {
        if matches(declinePattern, x) {
          r = (e, kAXPressAction)
        } else if matches(acceptPattern, x) {
          a = (e, kAXPressAction)
        }
      }
    } else {
      for x in s where !t.contains(x) { t.append(x) }
    }
    var ns: CFArray?
    if AXUIElementCopyActionNames(e, &ns) == .success, let l = ns as? [String] {
      for x in l where x.hasPrefix("Name:") {
        let m = String(x.dropFirst(5))
        if matches(declinePattern, m) { r = (e, x) } else if matches(acceptPattern, m) { a = (e, x) }
      }
    }
    for c in ax(e, kAXChildrenAttribute) as? [AXUIElement] ?? [] { inspect(c, d + 1, &n, &t, &a, &r) }
  }
  func scan() {
    guard AXIsProcessTrusted() else { return }
    var o: [String: Any] = ["t": "call", "on": false]
    var a: (AXUIElement, String)?
    var r: (AXUIElement, String)?
    for id in ["com.apple.notificationcenterui"] + apps {
      guard let p = NSRunningApplication.runningApplications(withBundleIdentifier: id).first else { continue }
      let e = AXUIElementCreateApplication(p.processIdentifier)
      AXUIElementSetMessagingTimeout(e, 0.25)
      let nc = id == "com.apple.notificationcenterui"
      for w in ax(e, kAXWindowsAttribute) as? [AXUIElement] ?? [] {
        var sz = CGSize.zero
        if let v = ax(w, kAXSizeAttribute) { AXValueGetValue(v as! AXValue, .cgSize, &sz) }
        let ti = ax(w, kAXTitleAttribute) as? String ?? ""
        if !nc && !matches(callPattern, ti) && (sz.height > 420 || sz.width > 640 || sz.height < 40) {
          continue
        }
        var n = 0
        var t: [String] = []
        a = nil
        r = nil
        inspect(w, 0, &n, &t, &a, &r)
        let j = t.joined(separator: "\n")
        if (matches(callPattern, j) || (a != nil && r != nil)) && !matches(notCallPattern, j) {
          o = [
            "t": "call", "on": true, "app": nc ? "" : id, "x": Array(t.prefix(8)), "b": a != nil && r != nil,
          ]
          break
        }
      }
      if o["on"] as? Bool == true { break }
    }
    if o["on"] as? Bool == false { scanNotifications() }
    acceptButton = a
    declineButton = r
    if o["on"] as? Bool == false {
      acceptButton = nil
      declineButton = nil
      misses += 1
      if misses == 1 { return }
    } else {
      misses = 0
    }
    if let d = try? JSONSerialization.data(withJSONObject: o, options: .sortedKeys),
      let s = String(data: d, encoding: .utf8), s != last
    {
      last = s
      send(o)
    }
  }
  /* notifications: each new alert is sent once to the plugin; its text is never stored or logged */
  var seenAlerts: [String: (AXUIElement, Date)] = [:], shape = ""
  func collectAlerts(_ e: AXUIElement, _ d: Int, _ n: inout Int, _ g: inout [AXUIElement], _ f: inout String)
  {
    n += 1
    guard d < 12, n < 300 else { return }
    let s = ax(e, kAXSubroleAttribute) as? String ?? ""
    if n < 25 { f += "\(d):\(ax(e, kAXRoleAttribute) as? String ?? "?")/\(s) " }
    let hs = ax(e, kAXChildrenAttribute) as? [AXUIElement] ?? []
    let isAlert = s.hasPrefix("AXNotificationCenter")
    if isAlert, !s.hasSuffix("Stack") {
      g.append(e)
      return
    }
    let countBefore = g.count
    for c in hs { collectAlerts(c, d + 1, &n, &g, &f) }
    /* a stack holds alerts inside or, when collapsed, the text of the latest one directly */
    if isAlert, g.count == countBefore { g.append(e) }
  }
  func collectTexts(_ e: AXUIElement, _ d: Int, _ t: inout [[String]]) {
    guard d < 8, t.count < 12 else { return }
    if ax(e, kAXRoleAttribute) as? String == kAXStaticTextRole as String,
      let v = (ax(e, kAXValueAttribute) ?? ax(e, kAXDescriptionAttribute)) as? String, !v.isEmpty
    {
      t.append([ax(e, kAXIdentifierAttribute) as? String ?? "", String(v.prefix(400))])
    }
    for c in ax(e, kAXChildrenAttribute) as? [AXUIElement] ?? [] { collectTexts(c, d + 1, &t) }
  }
  func scanNotifications() {
    var allAlerts: [(AXUIElement, String)] = []
    var f = ""
    var hasWindow = false
    for (id, app) in [
      ("com.apple.notificationcenterui", ""), ("com.microsoft.teams2.notificationcenter", "Microsoft Teams"),
    ] {
      guard let p = NSRunningApplication.runningApplications(withBundleIdentifier: id).first else { continue }
      let e = AXUIElementCreateApplication(p.processIdentifier)
      AXUIElementSetMessagingTimeout(e, 0.25)
      for w in ax(e, kAXWindowsAttribute) as? [AXUIElement] ?? [] {
        if app.isEmpty {
          hasWindow = true
          var n = 0
          var g: [AXUIElement] = []
          collectAlerts(w, 0, &n, &g, &f)
          allAlerts += g.map { ($0, "") }
        } else {
          var z = CGSize.zero
          if let v = ax(w, kAXSizeAttribute) { AXValueGetValue(v as! AXValue, .cgSize, &z) }
          if z.height >= 40 && z.height < 420 && z.width < 700 { allAlerts.append((w, app)) }
        }
      }
    }
    if hasWindow && allAlerts.isEmpty && shape != f {
      shape = f
      send(["t": "shape", "x": String(f.prefix(700))])
    }
    let currentTime = Date()
    var fresh: [[String: Any]] = []
    for (e, app) in allAlerts {
      var t: [[String]] = []
      collectTexts(e, 0, &t)
      let d = String((ax(e, kAXDescriptionAttribute) as? String ?? "").prefix(600))
      if t.isEmpty && d.isEmpty { continue }
      let k = String(
        (t.isEmpty
          ? d
          : t.filter { $0[0] != "date" && !matches(clockPattern, $0[1]) }.map { $0[1] }.joined(separator: "|"))
          .hashValue)
      if seenAlerts[k] == nil && isRecent(t) {
        let n = app.isEmpty ? String(d.prefix { $0 != "," && $0 != "\n" }) : app
        fresh.append(["t": "notif", "k": k, "d": d, "x": t, "app": n, "p": pathOfApp(n)])
      }
      seenAlerts[k] = (e, currentTime)
    }
    seenAlerts = seenAlerts.filter { currentTime.timeIntervalSince($0.value.1) < 20 }
    /* opening Notification Center brings old ones back: with no time to tell them apart, more than five at once are that */
    if fresh.count <= 5 { fresh.forEach { send($0) } }
  }
  /* those already saying «hace 5 min» belong to Notification Center, they did not just arrive */
  func isRecent(_ t: [[String]]) -> Bool {
    guard let h = t.first(where: { $0[0] == "date" || matches(clockPattern, $0[1]) })?[1] else { return true }
    return matches(justNowPattern, h)
  }
  func openAlert(_ k: String, _ p: String) {
    q.async {
      if let e = self.seenAlerts[k]?.0, AXUIElementPerformAction(e, kAXPressAction as CFString) == .success {
        return
      }
      send(["t": "notifFailed", "p": p])
    }
  }
  func press(_ v: Bool) {
    q.async {
      if let b = v ? self.acceptButton : self.declineButton {
        AXUIElementPerformAction(b.0, b.1 as CFString)
      } else {
        send(["t": "toast", "m": "Contesta desde la app"])
      }
    }
  }
  func loop() {
    q.asyncAfter(deadline: .now() + 0.25) {
      self.scan()
      self.loop()
    }
  }
}
let callWatcher = CallWatcher()
