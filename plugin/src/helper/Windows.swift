import AppKit

// Windows of other apps: which one is on each display, and bringing it to the front.
struct WindowInfo {
  let id: CGWindowID, pid: pid_t, bounds: CGRect
  var app: NSRunningApplication? { NSRunningApplication(processIdentifier: pid) }
}

/* front to back; normal windows only */
func visibleWindows() -> [WindowInfo] {
  let l =
    CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)
    as? [[String: Any]] ?? []
  return l.compactMap {
    guard $0[kCGWindowLayer as String] as? Int == 0, let id = $0[kCGWindowNumber as String] as? CGWindowID,
      let pid = $0[kCGWindowOwnerPID as String] as? pid_t,
      let b = $0[kCGWindowBounds as String] as? NSDictionary, let m = CGRect(dictionaryRepresentation: b),
      m.width >= 160, m.height >= 120
    else { return nil }
    return WindowInfo(id: id, pid: pid, bounds: m)
  }
}

func firstWindow(inside area: CGRect) -> WindowInfo? {
  visibleWindows().first { area.contains(CGPoint(x: $0.bounds.midX, y: $0.bounds.midY)) }
}

/* the same window, seen through Accessibility: this is the one that can be brought to the front */
func elementOf(_ v: WindowInfo) -> AXUIElement? {
  let a = AXUIElementCreateApplication(v.pid)
  AXUIElementSetMessagingTimeout(a, 0.4)
  let l = ax(a, kAXWindowsAttribute) as? [AXUIElement] ?? []
  return l.first {
    let m = boundsOf($0)
    return abs(m.minX - v.bounds.minX) < 3 && abs(m.minY - v.bounds.minY) < 3
      && abs(m.width - v.bounds.width) < 3
  } ?? (l.count == 1 ? l[0] : nil)
}

func boundsOf(_ e: AXUIElement) -> CGRect {
  var p = CGPoint.zero
  var z = CGSize.zero
  if let v = ax(e, kAXPositionAttribute) { AXValueGetValue(v as! AXValue, .cgPoint, &p) }
  if let v = ax(e, kAXSizeAttribute) { AXValueGetValue(v as! AXValue, .cgSize, &z) }
  return CGRect(origin: p, size: z)
}

func bringToFront(_ v: WindowInfo) {
  if let e = elementOf(v) { AXUIElementPerformAction(e, kAXRaiseAction as CFString) }
  v.app?.activate()
}
