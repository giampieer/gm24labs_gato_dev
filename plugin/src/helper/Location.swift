import CoreLocation
import Foundation

/// Approximate location: one decimal, about 11 km.
final class LocationProvider: NSObject, CLLocationManagerDelegate {
  let m = CLLocationManager()
  var requesting = false
  override init() {
    super.init()
    m.delegate = self
    m.desiredAccuracy = kCLLocationAccuracyThreeKilometers
  }
  func go() {
    requesting = true
    switch m.authorizationStatus {
    case .notDetermined: m.requestWhenInUseAuthorization()
    case .denied, .restricted:
      requesting = false
      send(["t": "location", "ok": false, "m": "permission"])
    default: m.requestLocation()
    }
  }
  func locationManagerDidChangeAuthorization(_ x: CLLocationManager) {
    if requesting && x.authorizationStatus != .notDetermined { go() }
  }
  func locationManager(_ x: CLLocationManager, didUpdateLocations l: [CLLocation]) {
    guard requesting, let c = l.last?.coordinate else { return }
    requesting = false
    send([
      "t": "location", "ok": true, "la": (c.latitude * 10).rounded() / 10,
      "lo": (c.longitude * 10).rounded() / 10,
    ])
  }
  func locationManager(_ x: CLLocationManager, didFailWithError e: Error) {
    if requesting, (e as? CLError)?.code != .locationUnknown {
      requesting = false
      send(["t": "location", "ok": false, "m": e.localizedDescription])
    }
  }
}
let locationProvider = LocationProvider()
