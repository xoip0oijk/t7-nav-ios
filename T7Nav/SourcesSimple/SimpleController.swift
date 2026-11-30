import UIKit
import WebKit
import CoreLocation

/// t7s://localhost/<datei> → Dateien aus dem App-Paket (Ordner "SimpleWeb")
final class SimpleFiles: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.resourceURL!.appendingPathComponent("SimpleWeb")

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        var data: Data? = nil
        if file.path.hasPrefix(root.standardizedFileURL.path) { data = try? Data(contentsOf: file) }
        let ext = file.pathExtension.lowercased()
        let type: String
        switch ext {
        case "html": type = "text/html"
        case "js": type = "application/javascript"
        case "png": type = "image/png"
        case "json": type = "application/json"
        default: type = "application/octet-stream"
        }
        let resp = HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1",
                                   headerFields: ["Content-Type": type, "Access-Control-Allow-Origin": "*"])!
        task.didReceive(resp)
        task.didReceive(data ?? Data())
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// Schwacher Verweis, damit WKUserContentController den Controller nicht festhält
final class SimpleWeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(ucc, didReceive: message)
    }
}

/// Text sicher als JavaScript-Zeichenkette
func simpleJS(_ s: String) -> String {
    guard let d = try? JSONSerialization.data(withJSONObject: [s]), let a = String(data: d, encoding: .utf8) else { return "\"\"" }
    return String(a.dropFirst().dropLast())
}

/// Zeigt die Oberfläche und verbindet sie mit GPS, Sprache und Teilen.
/// Oberfläche → nativ: window.webkit.messageHandlers.t7s.postMessage({cmd: …})
/// nativ → Oberfläche: window.simpleLocs([...]), window.simpleImport(name, text)
final class SimpleController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private var web: WKWebView!
    let location = LocationService()
    let speech = SpeechService()
    private var ready = false
    private var pendingFiles: [(String, String)] = []
    var keepAwake = true

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        UIDevice.current.userInterfaceIdiom == .pad ? .all : .allButUpsideDown
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.02, green: 0.03, blue: 0.04, alpha: 1)

        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(SimpleFiles(), forURLScheme: "t7s")
        cfg.setURLSchemeHandler(TileScheme(), forURLScheme: "t7tiles")   // Kacheln mit eigener Kennung + Speicher auf dem Gerät
        cfg.allowsInlineMediaPlayback = true
        cfg.websiteDataStore = .default()
        cfg.userContentController.add(SimpleWeakHandler(self), name: "t7s")
        cfg.userContentController.addUserScript(WKUserScript(source: "window.T7S_NATIVE = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true))

        web = WKWebView(frame: view.bounds, configuration: cfg)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.backgroundColor = view.backgroundColor
        web.navigationDelegate = self
        web.uiDelegate = self
        if #available(iOS 16.4, *) { web.isInspectable = true }
        view.addSubview(web)

        location.onBatch = { [weak self] batch in self?.sendLocations(batch) }
        location.onLocation = { [weak self] loc in
            guard let self = self else { return }
            // bei gesperrtem Bildschirm sagt die App die Kurven selbst an
            if UIApplication.shared.applicationState != .active { self.location.navAnnouncer.update(loc, speech: self.speech) }
        }
        location.start()
        web.load(URLRequest(url: URL(string: "t7s://localhost/index.html")!))
    }

    func didBecomeActive() {
        location.flushBuffered()
    }

    private func sendLocations(_ batch: [[String: Any]]) {
        guard ready, !batch.isEmpty, UIApplication.shared.applicationState == .active,
              let d = try? JSONSerialization.data(withJSONObject: batch), let s = String(data: d, encoding: .utf8) else { return }
        js("window.simpleLocs && simpleLocs(\(s))")
    }

    func js(_ code: String) {
        DispatchQueue.main.async { self.web?.evaluateJavaScript(code, completionHandler: nil) }
    }

    // GPX von außen („Öffnen mit“) – wird an die Bibliothek der Oberfläche übergeben
    func openFile(_ url: URL) {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let data = try? Data(contentsOf: url) else { return }
        let text = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1) ?? ""
        let name = url.lastPathComponent
        if ready { js("window.simpleImport && simpleImport(\(simpleJS(name)), \(simpleJS(text)))") }
        else { pendingFiles.append((name, text)) }
    }

    // MARK: Nachrichten der Oberfläche
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let cmd = m["cmd"] as? String else { return }
        switch cmd {
        case "ready":
            ready = true
            let files = pendingFiles; pendingFiles.removeAll()
            for (n, t) in files { js("window.simpleImport && simpleImport(\(simpleJS(n)), \(simpleJS(t)))") }
        case "speak":
            speech.speak(m["text"] as? String ?? "", prio: m["prio"] as? Int ?? 1)
        case "nav":
            location.navActive = (m["on"] as? Bool) ?? false
            if !location.navActive { location.navAnnouncer.clear() }
        case "man":
            location.navAnnouncer.set(m["items"] as? [[String: Any]] ?? [])
        case "awake":
            keepAwake = (m["on"] as? Bool) ?? true
            UIApplication.shared.isIdleTimerDisabled = keepAwake
        case "share":
            share(name: m["name"] as? String ?? "Track.gpx", text: m["data"] as? String ?? "")
        default:
            break
        }
    }

    private func share(name: String, text: String) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do { try text.write(to: url, atomically: true, encoding: .utf8) } catch { return }
        let vc = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let pop = vc.popoverPresentationController {   // iPad: Teilen-Fenster braucht einen Ankerpunkt
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        present(vc, animated: true)
    }

    // MARK: Links nach außen im Browser öffnen, alles andere in der App
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let u = action.request.url, let s = u.scheme, s == "http" || s == "https", action.navigationType == .linkActivated {
            UIApplication.shared.open(u); decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready = false
        webView.reload()
    }

    // MARK: alert / confirm / prompt der Oberfläche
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
