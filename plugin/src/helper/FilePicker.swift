import AppKit
import UniformTypeIdentifiers

var panel: NSOpenPanel?
func pickFile() {
  if let p = panel {
    NSApp.activate(ignoringOtherApps: true)
    p.makeKeyAndOrderFront(nil)
    return
  }
  let p = NSOpenPanel()
  panel = p
  p.message = "Elige un video para la pantalla larga o una imagen para los botones"
  p.prompt = "Usar"
  p.allowedContentTypes = [.mpeg4Movie, .quickTimeMovie, .jpeg, .png, .webP]
  p.level = .floating
  NSApp.activate(ignoringOtherApps: true)
  p.begin { r in
    panel = nil
    send(["t": "picked", "p": r == .OK ? p.url?.path ?? "" : ""])
  }
}
