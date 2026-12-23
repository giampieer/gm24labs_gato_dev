import Foundation

let wq = DispatchQueue(label: "output")
func send(_ o: [String: Any]) {
  guard let d = try? JSONSerialization.data(withJSONObject: o) else { return }
  wq.async {
    var b = d
    b.append(10)
    b.withUnsafeBytes { p in
      var i = 0
      while i < p.count {
        let n = write(fd, p.baseAddress! + i, p.count - i)
        if n <= 0 { exit(0) }
        i += n
      }
    }
  }
}
