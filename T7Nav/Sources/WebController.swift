import UIKit
import WebKit

/// Zeigt die Oberfläche (Web/index.html) und verbindet sie mit den nativen Teilen.
/// Oberfläche → nativ: window.webkit.messageHandlers.t7.postMessage({cmd: …})
/// nativ → Oberfläche: window.T7IOS_api.<funktion>(…)
final class WebController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private(set) var web: WKWebView!
    let location = LocationService()
    let speech = SpeechService()
    let obd = ObdService()
    let crash = CrashService()
    private var pageReady = false
    private var obdTimer: Timer?

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.02, green: 0.03, blue: 0.04, alpha: 1)

        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(AppFilesScheme(), forURLScheme: "t7")
        cfg.setURLSchemeHandler(TileScheme(), forURLScheme: "t7tiles")
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.userContentController.add(WeakHandler(self), name: "t7")
        cfg.websiteDataStore = .default()

        web = WKWebView(frame: view.bounds, configuration: cfg)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.backgroundColor = view.backgroundColor
        web.navigationDelegate = self
        web.uiDelegate = self
        if #available(iOS 16.4, *) { web.isInspectable = true }   // Fehlersuche mit Safari am Mac
        view.addSubview(web)

        wireServices()
        web.load(URLRequest(url: URL(string: "t7://localhost/index.html")!))
    }

    // MARK: Verbindung der Dienste zur Oberfläche
    private func wireServices() {
        location.onBatch = { [weak self] batch in self?.sendLocations(batch) }
        location.onLocation = { [weak self] loc in
            guard let self else { return }
            self.crash.speedKmh = loc.speed >= 0 ? loc.speed * 3.6 : 0
            self.crash.posText = String(format: "\nPosition: https://maps.google.com/?q=%.6f,%.6f (±%d m)", loc.coordinate.latitude, loc.coordinate.longitude, Int(loc.horizontalAccuracy))
            if UIApplication.shared.applicationState != .active { self.location.navAnnouncer.update(loc, speech: self.speech) }
        }
        obd.speedForCrash = { [weak self] v in self?.crash.obdSpeedKmh = v }
        obd.onDtc = { [weak self] codes in
            let json = codes.map { "[" + $0.map { "\"\($0)\"" }.joined(separator: ",") + "]" } ?? "null"
            self?.js("window.T7 && T7.dtcResult({codes:\(json)})")
        }
        obd.onCleared = { [weak self] ok in self?.js("window.T7 && T7.dtcCleared(\(ok))") }
        obd.presenter = self
        crash.onSuspect = { [weak self] why in self?.crashSuspected(why) }
        // OBD-Werte 4× pro Sekunde an die Oberfläche
        obdTimer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            guard let self, self.pageReady, UIApplication.shared.applicationState == .active else { return }
            self.js("window.T7webObd && T7webObd(\(self.obd.stateJSON()))")
        }
    }

    private func sendLocations(_ batch: [[String: Any]]) {
        guard pageReady, UIApplication.shared.applicationState == .active, !batch.isEmpty,
              let data = try? JSONSerialization.data(withJSONObject: batch), let s = String(data: data, encoding: .utf8) else { return }
        js("window.T7IOS_api && T7IOS_api.locs(\(s))")
    }

    func js(_ code: String) {
        DispatchQueue.main.async { self.web?.evaluateJavaScript(code, completionHandler: nil) }
    }

    func didBecomeActive() {
        location.flushBuffered()                         // im Hintergrund gesammelte Positionen nachreichen (Aufnahme ohne Lücke)
        crash.appActive(true)
        if crash.countdownActive { js("window.T7IOS_api && T7IOS_api.crash(\(jsString(crash.lastWhy)), \(crash.secondsLeft))"); crash.cancelNativeCountdown() }
    }
    func didEnterBackground() { crash.appActive(false) }

    // Sturz: App vorne → Countdown in der Oberfläche; App im Hintergrund → nativ (Ansage, Mitteilung, ggf. Telegram)
    private func crashSuspected(_ why: String) {
        if UIApplication.shared.applicationState == .active { js("window.T7IOS_api && T7IOS_api.crash(\(jsString(why)), 60)") }
        else { crash.startNativeCountdown(why: why, speech: speech) }
    }

    // MARK: Nachrichten aus der Oberfläche
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let cmd = m["cmd"] as? String else { return }
        switch cmd {
        case "ready":
            pageReady = true
            location.start()
        case "speak":
            speech.speak(m["text"] as? String ?? "", prio: m["prio"] as? Int ?? 1)
        case "nav":
            location.navActive = m["active"] as? Bool ?? false
            if !location.navActive { location.navAnnouncer.clear() }
        case "rec":
            location.recActive = m["on"] as? Bool ?? false
        case "man":
            location.navAnnouncer.set(m["list"] as? [[String: Any]] ?? [])
        case "obdConnect": obd.scanAndChoose()
        case "obdDisconnect": obd.disconnect()
        case "obdDtc": obd.requestDtc(clear: (m["mode"] as? String) == "04")
        case "crash":
            crash.setEnabled(m["on"] as? Bool ?? false)
        case "sosConfig":
            crash.sos = m
        case "share":
            share(name: m["name"] as? String ?? "T7.txt", data: m["data"] as? String ?? "", base64: m["base64"] as? Bool ?? false)
        case "openUrl":   // externe Links (nur https) im Browser öffnen
            if let s = m["url"] as? String, s.hasPrefix("https://"), let u = URL(string: s) { UIApplication.shared.open(u) }
        default: break
        }
    }

    // MARK: Teilen (Bild einer Fahrt, GPX, Sicherung, Protokoll)
    private func share(name: String, data: String, base64: Bool) {
        let safe = name.replacingOccurrences(of: "/", with: "_")
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(safe)
        do {
            if base64 {
                let b64 = data.components(separatedBy: ",").last ?? data
                guard let d = Data(base64Encoded: b64) else { return }
                try d.write(to: url)
            } else { try data.write(to: url, atomically: true, encoding: .utf8) }
        } catch { return }
        let vc = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        vc.popoverPresentationController?.sourceView = view
        vc.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(vc, animated: true)
    }

    // MARK: Links zu anderen Apps (Kurzbefehle, SMS, Karten) öffnen statt in der WebView
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, let scheme = url.scheme?.lowercased() else { decisionHandler(.allow); return }
        if scheme == "t7" || scheme == "about" || scheme == "blob" || scheme == "data" { decisionHandler(.allow); return }
        if scheme == "http" || scheme == "https", action.targetFrame?.isMainFrame != true { decisionHandler(.allow); return }
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }

    // Abgestürzter Web-Prozess (z. B. Speicher): neu laden statt weißer Fläche
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { pageReady = false; webView.reload() }

    // alert/confirm/prompt der Oberfläche (Umbenennen, Notfallnummer …) als iOS-Dialoge
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(a, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Abbrechen", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(a, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Abbrechen", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
        present(a, animated: true)
    }
}

func jsString(_ s: String) -> String {
    if let d = try? JSONSerialization.data(withJSONObject: [s]), let t = String(data: d, encoding: .utf8) { return String(t.dropFirst().dropLast()) }
    return "\"\""
}

/// verhindert einen Speicher-Kreis zwischen WebView und Controller
final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) { target?.userContentController(ucc, didReceive: message) }
}
