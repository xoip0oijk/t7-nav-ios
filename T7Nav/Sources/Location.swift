import Foundation
import CoreLocation
import UIKit

/// GPS: liefert Positionen an die Oberfläche. Läuft bei Navigation oder GPX-Aufnahme auch im Hintergrund weiter
/// (blaue Anzeige oben). Im Hintergrund gesammelte Punkte werden beim Zurückkehren nachgereicht.
final class LocationService: NSObject, CLLocationManagerDelegate {
    private let mgr = CLLocationManager()
    private var buffer: [[String: Any]] = []
    let navAnnouncer = NavAnnouncer()
    var onBatch: (([[String: Any]]) -> Void)?
    var onLocation: ((CLLocation) -> Void)?
    var navActive = false { didSet { updateBackground() } }
    var recActive = false { didSet { updateBackground() } }

    override init() {
        super.init()
        mgr.delegate = self
        mgr.desiredAccuracy = kCLLocationAccuracyBestForNavigation
        mgr.activityType = .automotiveNavigation
        mgr.distanceFilter = kCLDistanceFilterNone
        mgr.pausesLocationUpdatesAutomatically = false
    }

    func start() {
        switch mgr.authorizationStatus {
        case .notDetermined: mgr.requestWhenInUseAuthorization()
        case .denied, .restricted: break
        default: mgr.startUpdatingLocation()
        }
        updateBackground()
    }

    private func updateBackground() {
        let bg = navActive || recActive
        mgr.allowsBackgroundLocationUpdates = bg
        mgr.showsBackgroundLocationIndicator = bg
        // für Ansagen bei gesperrtem Bildschirm einmal "Immer" anbieten (nur wenn bisher "Beim Verwenden")
        if bg && mgr.authorizationStatus == .authorizedWhenInUse && !UserDefaults.standard.bool(forKey: "askedAlways") {
            UserDefaults.standard.set(true, forKey: "askedAlways"); mgr.requestAlwaysAuthorization()
        }
    }

    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        if m.authorizationStatus == .authorizedWhenInUse || m.authorizationStatus == .authorizedAlways { m.startUpdatingLocation() }
    }

    func locationManager(_ m: CLLocationManager, didUpdateLocations locs: [CLLocation]) {
        let active = UIApplication.shared.applicationState == .active
        var batch: [[String: Any]] = []
        for l in locs where l.horizontalAccuracy >= 0 {
            var c: [String: Any] = ["latitude": l.coordinate.latitude, "longitude": l.coordinate.longitude,
                                    "accuracy": l.horizontalAccuracy, "t": l.timestamp.timeIntervalSince1970 * 1000]
            if l.verticalAccuracy >= 0 { c["altitude"] = l.altitude }
            if l.speed >= 0 { c["speed"] = l.speed }
            if l.course >= 0 { c["heading"] = l.course }
            batch.append(c)
            onLocation?(l)
        }
        if active { onBatch?(batch) }
        else { buffer.append(contentsOf: batch); if buffer.count > 20000 { buffer.removeFirst(buffer.count - 20000) } }
    }

    func flushBuffered() {
        guard !buffer.isEmpty else { return }
        let b = buffer; buffer.removeAll()
        stride(from: 0, to: b.count, by: 500).forEach { i in onBatch?(Array(b[i..<min(b.count, i + 500)])) }
    }
}

/// Abbiegeansagen bei gesperrtem Bildschirm: die Oberfläche schickt die Manöver der Route,
/// solange die App im Hintergrund ist, sagt die App sie nativ an (Vorwarnung ~400 m, „jetzt“ ~70 m).
final class NavAnnouncer {
    private struct Man { let lat: Double; let lon: Double; let alert: String; let now: String; var alerted = false; var said = false; var passed = false }
    private var list: [Man] = []
    private var next = 0

    func set(_ items: [[String: Any]]) {
        list = items.compactMap { d in
            guard let la = d["lat"] as? Double, let lo = d["lon"] as? Double else { return nil }
            return Man(lat: la, lon: lo, alert: d["alert"] as? String ?? "", now: d["now"] as? String ?? "")
        }
        next = 0
    }
    func clear() { list = []; next = 0 }

    func update(_ loc: CLLocation, speech: SpeechService) {
        guard next < list.count else { return }
        // nächstes noch nicht passiertes Manöver suchen (die nächsten paar prüfen, falls eins übersprungen wurde)
        var best = next, bestD = Double.greatestFiniteMagnitude
        for i in next..<min(list.count, next + 6) {
            let d = loc.distance(from: CLLocation(latitude: list[i].lat, longitude: list[i].lon))
            if d < bestD { bestD = d; best = i }
        }
        if best > next { next = best }
        var m = list[next]
        let spd = max(loc.speed, 0)
        let early = max(350, spd * 18)                 // Vorwarnung ca. 18 s vorher, mindestens 350 m
        if !m.alerted && bestD < early && bestD > 150 && !m.alert.isEmpty { m.alerted = true; speech.speak(m.alert, prio: 3) }
        if !m.said && bestD < max(60, spd * 5) { m.said = true; m.alerted = true; speech.speak(m.now.isEmpty ? m.alert : m.now, prio: 3) }
        if m.said && bestD > 40 { m.passed = true }
        list[next] = m
        if m.passed { next += 1 }
    }
}
