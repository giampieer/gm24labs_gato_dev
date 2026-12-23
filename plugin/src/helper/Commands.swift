import AppKit
import AudioToolbox
import IOBluetooth

func run(_ o: [String: Any]) {
  let v = o["v"]
  switch o["c"] as? String ?? "" {
  case "vol":
    let f = Float(v as? Double ?? 0)
    let ok = put(dev(false), vmain, outS, f)
    if !ok { send(["t": "toast", "m": "esta salida no permite cambiar el volumen"]) }
  case "mute": _ = put(dev(false), kAudioDevicePropertyMute, outS, UInt32((v as? Bool ?? false) ? 1 : 0))
  case "mic":
    let m = v as? Bool ?? false
    if !put(dev(true), kAudioDevicePropertyMute, inS, UInt32(m ? 1 : 0)) {
      _ = put(dev(true), vmain, inS, Float(m ? 0 : 0.75))
    }
  case "bri":
    for s in screens() {
      var f: Float = 0
      if bget?(s, &f) == 0 { _ = bset?(s, Float(v as? Double ?? 0.5)) }
    }
  case "key": key(o["k"] as? Int ?? 0, o["m"] as? [String] ?? [])
  case "media": mediaKey(["next": 17, "previous": 18][v as? String ?? ""] ?? 16)
  case "level": (v as? Bool ?? false) ? tap.start() : tap.stop()
  case "micv": _ = put(dev(true), vmain, inS, Float(v as? Double ?? 0.7))
  case "notif": callWatcher.openAlert(o["k"] as? String ?? "", o["p"] as? String ?? "")
  case "focus": if let p = o["pid"] as? Int { NSRunningApplication(processIdentifier: pid_t(p))?.activate() }
  case "answer": callWatcher.press(v as? Bool ?? true)
  case "location": locationProvider.go()
  case "pick": pickFile()
  case "video":
    let i = o["in"] as? String ?? ""
    let u = o["out"] as? String ?? ""
    Task.detached { await video(i, u) }
  case "icon": icon(o["p"] as? String ?? "", o["out"] as? String ?? "")
  case "bt":
    let a = o["a"] as? String ?? ""
    let on = v as? Bool ?? true
    DispatchQueue.global().async {
      let d = IOBluetoothDevice(addressString: a)
      let r = on ? d?.openConnection() : d?.closeConnection()
      send(["t": "bt", "a": a, "ok": r == kIOReturnSuccess])
    }
  case "remote":
    sendRemote(
      o["b"] as? String ?? "", o["t"] as? String ?? "", o["k"] as? Int, o["m"] as? [String] ?? [],
      hangup: o["hangup"] as? Bool ?? false)
  case "audible": audibleTabs(o["b"] as? String ?? "")
  case "chat": toggleChat(v as? Bool ?? true, o["n"] as? String ?? "", o["tel"] as? String ?? "")
  case "displays": displayWatcher.setLive(v as? Bool ?? false)
  case "display": displayWatcher.goTo(o["id"] as? String ?? "")
  case "as" where o["background"] as? Bool == true:
    runScriptInBackground(o["id"] ?? 0, o["s"] as? String ?? "", inJavaScript: o["js"] as? Bool ?? false)
  case "as":
    var e: NSDictionary?
    let r = NSAppleScript(source: o["s"] as? String ?? "")?.executeAndReturnError(&e)
    send([
      "t": "as", "id": o["id"] ?? 0, "ok": e == nil, "r": r?.stringValue ?? "",
      "e": e?[NSAppleScript.errorNumber] ?? 0,
    ])
  default: break
  }
}
