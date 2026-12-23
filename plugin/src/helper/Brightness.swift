import AppKit

let dsh = dlopen("/System/Library/PrivateFrameworks/DisplayServices.framework/DisplayServices", RTLD_NOW)
typealias BG = @convention(c) (CGDirectDisplayID, UnsafeMutablePointer<Float>) -> Int32
typealias BS = @convention(c) (CGDirectDisplayID, Float) -> Int32
let bget = dlsym(dsh, "DisplayServicesGetBrightness").map { unsafeBitCast($0, to: BG.self) }
let bset = dlsym(dsh, "DisplayServicesSetBrightness").map { unsafeBitCast($0, to: BS.self) }
func screens() -> [CGDirectDisplayID] {
  var a = [CGDirectDisplayID](repeating: 0, count: 8)
  var n: UInt32 = 0
  CGGetOnlineDisplayList(8, &a, &n)
  return Array(a.prefix(Int(n)))
}
func bri() -> Double {
  for s in screens() {
    var f: Float = 0
    if bget?(s, &f) == 0 { return Double(f) }
  }
  return -1
}
