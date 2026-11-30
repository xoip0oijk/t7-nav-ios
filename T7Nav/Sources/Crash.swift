import Foundation
import CoreMotion
import UserNotifications
import UIKit

/// Sturzerkennung (gleiche Logik wie in der Android-App): harter Schlag (> 3,5 g) während/kurz nach der Fahrt,
/// danach Lage stark verändert oder Stillstand, 12 s lang → Verdacht.
/// App vorne: die Oberfläche zeigt den Countdown. App im Hintergrund: Ansage + Mitteilung, nach 60 s Notruf
/// (Telegram vollautomatisch; SMS lässt iOS nur nach Antippen der Mitteilung zu).
final class CrashService {
    private let motion = CMMotionManager()
    private let queue = OperationQueue()
    private var enabled = false
    var speedKmh: Double = 0
    var obdSpeedKmh: Double?
    var onSuspect: ((String) -> Void)?
    var sos: [String: Any] = [:]            // vom Setup: mode, token, chat, numbers
    var posText = "\nPosition unbekannt"

    private var ref = [0.0, 0.0, 0.0], refN = 0, grav = [0.0, 0.0, -1.0]
    private var impactT = 0.0, impactG = 0.0, lastFastT = 0.0, since = 0.0, fired = -1e9, hiN = 0, stopT = 0.0

    private(set) var countdownActive = false
    private(set) var lastWhy = ""
    private var deadline = Date()
    private var timer: Timer?
    var secondsLeft: Int { max(0, Int(deadline.timeIntervalSinceNow.rounded())) }

    init() { queue.maxConcurrentOperationCount = 1 }

    func setEnabled(_ on: Bool) {
        enabled = on
        if on {
            UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .criticalAlert]) { _, _ in }
            guard motion.isAccelerometerAvailable, !motion.isAccelerometerActive else { return }
            motion.accelerometerUpdateInterval = 1.0 / 50
            motion.startAccelerometerUpdates(to: queue) { [weak self] data, _ in if let a = data?.acceleration { self?.sample(a) } }
        } else { motion.stopAccelerometerUpdates() }
    }
    func appActive(_ active: Bool) {}

    private func speed() -> Double { obdSpeedKmh ?? speedKmh }

    private func sample(_ a: CMAcceleration) {
        guard enabled else { return }
        let t = Date().timeIntervalSince1970
        let v = [a.x, a.y, a.z]                                      // in g, mit Schwerkraft
        let g = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).squareRoot()
        for i in 0..<3 { grav[i] += (v[i] - grav[i]) * 0.08 }
        let spd = speed()
        if spd > 20 {
            lastFastT = t
            if g > 0.7 && g < 1.3 { let k = refN < 200 ? 1.0 / Double(refN + 1) : 0.005; refN += 1; for i in 0..<3 { ref[i] += (grav[i] - ref[i]) * k } }
        }
        hiN = g > 3.5 ? hiN + 1 : 0                                  // ≥ 3 Werte in Folge (≈ 60 ms), keine Einzelspitzen
        if hiN >= 3 && t - lastFastT < 5 { if impactT == 0 { stopT = 0 }; impactT = t; impactG = max(impactG, g) }
        if impactT == 0 || t - impactT > 60 { impactT = 0; impactG = 0; since = 0; stopT = 0; return }
        if spd < 3 { if stopT == 0 { stopT = t } } else { stopT = 0 }
        let la = (ref[0] * ref[0] + ref[1] * ref[1] + ref[2] * ref[2]).squareRoot(), lb = (grav[0] * grav[0] + grav[1] * grav[1] + grav[2] * grav[2]).squareRoot()
        let tilt = la > 0.3 && lb > 0.3 ? acos(max(-1, min(1, (ref[0] * grav[0] + ref[1] * grav[1] + ref[2] * grav[2]) / (la * lb)))) * 180 / .pi : 0
        // liegt (> 50° gedreht) und steht – Stillstand allein nur bei sehr hartem Schlag direkt davor
        let hardStop = impactG > 6 && stopT > 0 && stopT - impactT <= 3
        let bad = spd < 3 && ((refN > 50 && tilt > 50) || hardStop)
        if bad { if since == 0 { since = t } } else { since = 0 }
        if since > 0 && t - since > 12 && t - fired > 120 {
            fired = t
            let why = String(format: "Schlag %.1f g, Lage %d° gedreht", impactG, Int(tilt))
            impactT = 0; impactG = 0; since = 0; stopT = 0
            DispatchQueue.main.async { self.onSuspect?(why) }
        }
    }

    // MARK: nativer Countdown (App im Hintergrund)
    func startNativeCountdown(why: String, speech: SpeechService) {
        guard !countdownActive else { return }
        countdownActive = true; lastWhy = why; deadline = Date().addingTimeInterval(60)
        speech.speak("Sturz erkannt. Notruf in einer Minute. App öffnen zum Abbrechen.", prio: 3)
        notify(title: "Sturz erkannt?", body: "Notruf in 60 Sekunden. Tippen, um abzubrechen.", id: "crash")
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 15, repeats: true) { [weak self] _ in
            guard let self else { return }
            let left = self.secondsLeft
            if left > 0 { speech.speak("Notruf in \(left) Sekunden. App öffnen zum Abbrechen.", prio: 3) }
            else { self.timer?.invalidate(); self.countdownActive = false; self.sendSos(speech: speech) }
        }
    }
    func cancelNativeCountdown() { timer?.invalidate(); countdownActive = false; UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: ["crash"]) }

    private func sendSos(speech: SpeechService) {
        let mode = sos["mode"] as? String ?? "sms"
        let text = (sos["text"] as? String ?? "T7 Nav – automatische Notfallnachricht: Möglicher Motorradsturz erkannt (\(lastWhy)). Der Fahrer hat 60 s lang nicht reagiert.") + posText
        if mode == "telegram", let token = sos["token"] as? String, let chat = sos["chat"] as? String, !token.isEmpty, !chat.isEmpty {
            guard let url = URL(string: "https://api.telegram.org/bot\(token)/sendMessage") else { return }
            var r = URLRequest(url: url); r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.httpBody = try? JSONSerialization.data(withJSONObject: ["chat_id": chat, "text": text])
            URLSession.shared.dataTask(with: r) { _, resp, _ in
                let ok = (resp as? HTTPURLResponse)?.statusCode == 200
                speech.speak(ok ? "Notruf gesendet." : "Notruf konnte nicht gesendet werden.", prio: 3)
                self.notify(title: ok ? "Notruf gesendet" : "Notruf fehlgeschlagen", body: ok ? "Telegram-Nachricht mit Position verschickt." : "Bitte App öffnen und selbst Hilfe rufen.", id: "sos")
            }.resume()
        } else {
            speech.speak("Bitte die Mitteilung antippen, um den Notruf zu senden.", prio: 3)
            notify(title: "Notruf jetzt senden", body: "iOS erlaubt das Senden nur nach Antippen. Tippen öffnet T7 Nav.", id: "sos")
        }
    }

    private func notify(title: String, body: String, id: String) {
        let c = UNMutableNotificationContent(); c.title = title; c.body = body; c.sound = .defaultCritical
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: c, trigger: nil))
    }
}
