import Foundation
import WebKit

private func mime(for ext: String) -> String {
    switch ext.lowercased() {
    case "html": return "text/html"
    case "js": return "application/javascript"
    case "css": return "text/css"
    case "json", "webmanifest": return "application/json"
    case "png": return "image/png"
    case "jpg", "jpeg": return "image/jpeg"
    case "svg": return "image/svg+xml"
    case "woff2": return "font/woff2"
    case "woff": return "font/woff"
    case "ttf": return "font/ttf"
    default: return "application/octet-stream"
    }
}

private func respond(_ task: WKURLSchemeTask, url: URL, data: Data, mimeType: String, status: Int = 200) {
    let headers = ["Content-Type": mimeType, "Access-Control-Allow-Origin": "*", "Cache-Control": "max-age=604800"]
    let resp = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers)!
    task.didReceive(resp)
    task.didReceive(data)
    task.didFinish()
}

/// t7://localhost/<datei> → Dateien der Oberfläche aus dem App-Paket (Ordner "Web")
final class AppFilesScheme: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.resourceURL!.appendingPathComponent("Web")

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path; if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path), let data = try? Data(contentsOf: file) else {
            respond(task, url: url, data: Data(), mimeType: "text/plain", status: 404); return
        }
        respond(task, url: url, data: data, mimeType: mime(for: file.pathExtension))
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// t7tiles://tiles/<stil>/<z>/<x>/<y>.<ext> → Kartenkachel aus dem Speicher, sonst vom Kartenserver laden und ablegen.
/// Höchstens 4 gleichzeitige Downloads je Server (Nutzungsregeln OSM/OpenTopoMap), fehlgeschlagene Kacheln werden eine Weile gemieden.
final class TileScheme: NSObject, WKURLSchemeHandler {
    private let dir: URL = {
        let d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("tiles", isDirectory: true)
        try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        var v = d; var rv = URLResourceValues(); rv.isExcludedFromBackup = true; try? v.setResourceValues(rv)
        return d
    }()
    private let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.timeoutIntervalForRequest = 12
        c.httpMaximumConnectionsPerHost = 4
        c.httpAdditionalHeaders = ["User-Agent": "T7Nav-iOS/1.0 (private motorcycle dashboard)"]
        return URLSession(configuration: c)
    }()
    private var active = Set<ObjectIdentifier>()
    private let lock = NSLock()
    private var failed = [String: Date]()

    private func remote(_ p: [String]) -> URL? {
        guard p.count == 4 else { return nil }
        let (s, z, x) = (p[0], p[1], p[2]); let yFile = p[3]; let y = (yFile as NSString).deletingPathExtension
        switch s {
        case "topo":
            let sub = ["a", "b", "c"][((Int(x) ?? 0) + (Int(y) ?? 0)) % 3]
            return URL(string: "https://\(sub).tile.opentopomap.org/\(z)/\(x)/\(yFile)")
        case "osm": return URL(string: "https://tile.openstreetmap.org/\(z)/\(x)/\(yFile)")
        case "sat": return URL(string: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/\(z)/\(y)/\(x)")
        case "lbl": return URL(string: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/\(z)/\(y)/\(x)")
        default: return nil
        }
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let parts = url.path.split(separator: "/").map(String.init)      // [stil, z, x, y.ext]
        let key = parts.joined(separator: "/")
        let file = dir.appendingPathComponent(key)
        let type = parts.last.map { mime(for: ($0 as NSString).pathExtension) } ?? "image/png"
        let id = ObjectIdentifier(task)
        lock.lock(); active.insert(id); lock.unlock()
        let done: (Data?, Int) -> Void = { [weak self] data, status in
            DispatchQueue.main.async {
                guard let self else { return }
                self.lock.lock(); let still = self.active.remove(id) != nil; self.lock.unlock()
                guard still else { return }
                respond(task, url: url, data: data ?? Data(), mimeType: data == nil ? "text/plain" : type, status: data == nil ? status : 200)
            }
        }
        if let d = try? Data(contentsOf: file), !d.isEmpty { done(d, 200); return }
        lock.lock(); let blocked = (failed[key] ?? .distantPast) > Date(); lock.unlock()
        guard !blocked, let remoteURL = remote(parts) else { done(nil, 404); return }
        session.dataTask(with: remoteURL) { [weak self] data, resp, _ in
            guard let self else { return }
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            if code == 200, let data, !data.isEmpty {
                try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
                try? data.write(to: file, options: .atomic)
                done(data, 200)
            } else {
                self.lock.lock(); self.failed[key] = Date().addingTimeInterval(code == 404 ? 1800 : 60); self.lock.unlock()
                done(nil, code == 0 ? 504 : code)
            }
        }.resume()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        lock.lock(); active.remove(ObjectIdentifier(task)); lock.unlock()
    }
}
