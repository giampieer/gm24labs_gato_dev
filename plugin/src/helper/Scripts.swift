import Foundation

// AppleScript or JavaScript off the main thread, for repeated reads: a slow answer does not freeze the rest.
private let scriptQueue = DispatchQueue(label: "scripts", attributes: .concurrent)

func runScriptInBackground(_ id: Any, _ script: String, inJavaScript: Bool, _ limit: Double = 6) {
  scriptQueue.async {
    let p = Process()
    let outPipe = Pipe()
    let inPipe = Pipe()
    p.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
    p.arguments = (inJavaScript ? ["-l", "JavaScript"] : []) + ["-"]
    p.standardInput = inPipe
    p.standardOutput = outPipe
    p.standardError = FileHandle.nullDevice
    do { try p.run() } catch { return send(["t": "as", "id": id, "ok": false, "r": ""]) }
    scriptQueue.asyncAfter(deadline: .now() + limit) { if p.isRunning { p.terminate() } }
    inPipe.fileHandleForWriting.write(script.data(using: .utf8)!)
    try? inPipe.fileHandleForWriting.close()
    let d = outPipe.fileHandleForReading.readDataToEndOfFile()
    p.waitUntilExit()
    var r = String(decoding: d, as: UTF8.self)
    if r.hasSuffix("\n") { r.removeLast() }
    send(["t": "as", "id": id, "ok": p.terminationStatus == 0, "r": r])
  }
}
