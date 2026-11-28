import Foundation
import CoreBluetooth
import UIKit

/// OBD über einen Bluetooth-LE-Adapter (ELM327-kompatibel, z. B. Vgate iCar Pro BLE, OBDLink CX).
/// Klassische ELM327 (Bluetooth Classic/SPP) lässt iOS grundsätzlich nicht zu.
/// Die T7 (Euro 4) hat CAN 500 kbit/s, 11 bit → ELM-Protokoll 6. Gleiche Abfragen wie in der Android-App.
final class ObdService: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    private var central: CBCentralManager!
    private let bleQueue = DispatchQueue(label: "t7.ble")
    private let loopQueue = DispatchQueue(label: "t7.obd")
    private var peripheral: CBPeripheral?
    private var writeChar: CBCharacteristic?
    private var notifyChar: CBCharacteristic?
    private var found: [CBPeripheral] = []
    private var scanning = false
    private var gen = 0
    private var buffer = ""
    private let bufLock = NSLock()
    private var prompt = DispatchSemaphore(value: 0)
    private var dtcCmd: String?

    private(set) var status = "aus"
    private var values: [String: (Double, Date)] = [:]
    private let valLock = NSLock()

    weak var presenter: UIViewController?
    var onDtc: (([String]?) -> Void)?
    var onCleared: ((Bool) -> Void)?
    var speedForCrash: ((Double?) -> Void)?

    private let cycle: [UInt8] = [0x0D, 0x0C, 0x0D, 0x0C, 0x05, 0x0D, 0x0C, 0x11, 0x0D, 0x0C, 0x42, 0x0D, 0x0C, 0x0F, 0x0D, 0x0C, 0x04]
    private let key: [UInt8: String] = [0x0D: "speed", 0x0C: "rpm", 0x05: "coolant", 0x0F: "air", 0x11: "thr", 0x04: "load", 0x42: "voltage"]

    override init() {
        super.init()
        // Bluetooth erst starten, wenn es gebraucht wird (sonst fragt iOS schon beim App-Start nach)
        if UserDefaults.standard.string(forKey: "obdPeripheral") != nil { ensureCentral() }
    }

    private func ensureCentral() {
        if central == nil { central = CBCentralManager(delegate: self, queue: bleQueue, options: [CBCentralManagerOptionRestoreIdentifierKey: "t7obd"]) }
    }

    // MARK: Zustand für die Oberfläche
    func stateJSON() -> String {
        var o: [String: Any] = ["status": status]
        let now = Date(); var live = false
        valLock.lock()
        for (k, v) in values where now.timeIntervalSince(v.1) < 3 { o[k] = v.0; if k == "speed" || k == "rpm" { live = true } }
        valLock.unlock()
        o["live"] = live
        guard let d = try? JSONSerialization.data(withJSONObject: o), let s = String(data: d, encoding: .utf8) else { return "{\"status\":\"aus\",\"live\":false}" }
        return s
    }
    private func setStatus(_ s: String) { status = s }

    // MARK: Suchen und auswählen
    func scanAndChoose() {
        ensureCentral()
        found.removeAll()
        bleQueue.asyncAfter(deadline: .now() + 0.4) {
            guard self.central.state == .poweredOn else {
                DispatchQueue.main.async { self.alert("Bluetooth ist aus oder nicht erlaubt (Einstellungen → T7 Nav → Bluetooth).") }
                return
            }
            self.scanning = true
            self.setStatus("suche Adapter …")
            self.central.scanForPeripherals(withServices: nil, options: nil)
            self.bleQueue.asyncAfter(deadline: .now() + 5) {
                self.central.stopScan(); self.scanning = false
                let list = self.found
                DispatchQueue.main.async { self.choose(list) }
            }
        }
    }

    private func choose(_ list: [CBPeripheral]) {
        if status == "suche Adapter …" { setStatus("aus") }
        guard let vc = presenter else { return }
        let named = list.filter { ($0.name ?? "").isEmpty == false }
        let a = UIAlertController(title: "OBD-Adapter wählen", message: named.isEmpty ? "Kein Bluetooth-LE-Adapter gefunden. Zündung an? Klassische ELM327 (Bluetooth Classic) gehen am iPhone nicht." : "Gefundene Bluetooth-LE-Geräte", preferredStyle: .actionSheet)
        for p in named.prefix(12) {
            a.addAction(UIAlertAction(title: p.name ?? "?", style: .default) { _ in self.connect(p) })
        }
        a.addAction(UIAlertAction(title: "Abbrechen", style: .cancel))
        a.popoverPresentationController?.sourceView = vc.view
        a.popoverPresentationController?.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.midY, width: 1, height: 1)
        vc.present(a, animated: true)
    }

    private func alert(_ msg: String) {
        guard let vc = presenter else { return }
        let a = UIAlertController(title: "OBD", message: msg, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default))
        vc.present(a, animated: true)
    }

    func connect(_ p: CBPeripheral) {
        bleQueue.async {
            self.gen += 1
            if let old = self.peripheral, old != p { self.central.cancelPeripheralConnection(old) }
            self.peripheral = p
            p.delegate = self
            UserDefaults.standard.set(p.identifier.uuidString, forKey: "obdPeripheral")
            self.setStatus("verbinde …")
            self.central.connect(p, options: nil)
        }
    }

    func disconnect() {
        bleQueue.async {
            self.gen += 1
            UserDefaults.standard.removeObject(forKey: "obdPeripheral")
            if let p = self.peripheral { self.central?.cancelPeripheralConnection(p) }
            self.peripheral = nil; self.writeChar = nil; self.notifyChar = nil
            self.setStatus("aus")
            self.prompt.signal()
        }
    }

    func requestDtc(clear: Bool) {
        guard status == "verbunden" else { DispatchQueue.main.async { self.alert("OBD-Adapter nicht verbunden") }; return }
        dtcCmd = clear ? "04" : "03"
    }

    // MARK: CBCentralManagerDelegate
    func centralManagerDidUpdateState(_ c: CBCentralManager) {
        guard c.state == .poweredOn else { if c.state != .unknown && c.state != .resetting { setStatus("Bluetooth aus") }; return }
        // zuletzt genutzten Adapter automatisch wieder verbinden
        if peripheral == nil, let s = UserDefaults.standard.string(forKey: "obdPeripheral"), let id = UUID(uuidString: s),
           let p = c.retrievePeripherals(withIdentifiers: [id]).first { connect(p) }
    }
    func centralManager(_ c: CBCentralManager, willRestoreState dict: [String: Any]) {
        if let ps = dict[CBCentralManagerRestoredStatePeripheralsKey] as? [CBPeripheral], let p = ps.first { peripheral = p; p.delegate = self }
    }
    func centralManager(_ c: CBCentralManager, didDiscover p: CBPeripheral, advertisementData: [String: Any], rssi: NSNumber) {
        if scanning && !found.contains(where: { $0.identifier == p.identifier }) { found.append(p) }
    }
    func centralManager(_ c: CBCentralManager, didConnect p: CBPeripheral) {
        setStatus("verbunden, suche Datenleitung …")
        p.discoverServices(nil)
    }
    func centralManager(_ c: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) {
        setStatus("Verbindung fehlgeschlagen")
        retry(p)
    }
    func centralManager(_ c: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) {
        gen += 1; prompt.signal()
        guard UserDefaults.standard.string(forKey: "obdPeripheral") == p.identifier.uuidString else { return }
        setStatus("getrennt – verbinde neu …")
        retry(p)
    }
    private func retry(_ p: CBPeripheral) {
        bleQueue.asyncAfter(deadline: .now() + 3) {
            guard UserDefaults.standard.string(forKey: "obdPeripheral") == p.identifier.uuidString else { return }
            self.central.connect(p, options: nil)
        }
    }

    // MARK: CBPeripheralDelegate
    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        for s in p.services ?? [] { p.discoverCharacteristics(nil, for: s) }
    }
    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor s: CBService, error: Error?) {
        for c in s.characteristics ?? [] {
            if notifyChar == nil && (c.properties.contains(.notify) || c.properties.contains(.indicate)) { notifyChar = c; p.setNotifyValue(true, for: c) }
            if writeChar == nil && (c.properties.contains(.write) || c.properties.contains(.writeWithoutResponse)) { writeChar = c }
        }
        if writeChar != nil && notifyChar != nil && status.hasPrefix("verbunden, suche") {
            setStatus("initialisiere …")
            let g = gen
            loopQueue.async { self.loop(g) }
        }
    }
    func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        guard let d = c.value, let s = String(data: d, encoding: .ascii) else { return }
        bufLock.lock(); buffer += s; let hasPrompt = buffer.contains(">"); bufLock.unlock()
        if hasPrompt { prompt.signal() }
    }

    // MARK: ELM327-Ablauf (läuft auf eigener Warteschlange)
    private func command(_ cmd: String, timeout: Double) -> String {
        guard let p = peripheral, let w = writeChar else { return "" }
        bufLock.lock(); buffer = ""; bufLock.unlock()
        while prompt.wait(timeout: .now()) == .success {}          // alte Signale verwerfen
        let data = Array((cmd + "\r").utf8)
        let type: CBCharacteristicWriteType = w.properties.contains(.writeWithoutResponse) ? .withoutResponse : .withResponse
        var i = 0
        while i < data.count { let part = Data(data[i..<min(data.count, i + 20)]); p.writeValue(part, for: w, type: type); i += 20 }
        _ = prompt.wait(timeout: .now() + timeout)
        bufLock.lock(); let r = buffer.components(separatedBy: ">").first ?? buffer; buffer = ""; bufLock.unlock()
        return r
    }

    private func loop(_ g: Int) {
        _ = command("ATZ", timeout: 2.5)
        for c in ["ATE0", "ATL0", "ATS0", "ATH0", "ATAT1", "ATSP6"] { _ = command(c, timeout: 1.5) }
        guard g == gen else { return }
        setStatus("verbunden")
        var i = 0, errors = 0
        while g == gen && peripheral?.state == .connected {
            if let cmd = dtcCmd {
                dtcCmd = nil
                let r = command(cmd, timeout: 4)
                if cmd == "03" { let list = parseDtc(r); DispatchQueue.main.async { self.onDtc?(list) } }
                else { let ok = r.uppercased().contains("44"); DispatchQueue.main.async { self.onCleared?(ok) } }
            }
            let pid = cycle[i % cycle.count]; i += 1
            let resp = command(String(format: "01%02X", pid), timeout: 1.5)
            guard let b = parse(pid, resp) else {
                errors += 1
                if errors > 25 { setStatus("keine Antwort vom Motorrad (Zündung an?)"); errors = 0; Thread.sleep(forTimeInterval: 2) }
                continue
            }
            errors = 0
            if status != "verbunden" { setStatus("verbunden") }
            if let v = decode(pid, b), let k = key[pid] {
                valLock.lock(); values[k] = (v, Date()); valLock.unlock()
                if k == "speed" { speedForCrash?(v) }
            }
        }
    }

    private func hexBytes(_ s: String) -> String { s.uppercased().filter { "0123456789ABCDEF".contains($0) } }

    private func parse(_ pid: UInt8, _ resp: String) -> [Int]? {
        let hex = hexBytes(resp), k = String(format: "41%02X", pid)
        guard let r = hex.range(of: k) else { return nil }
        let data = Array(hex[r.upperBound...])
        var out: [Int] = []; var j = 0
        while j + 1 < data.count { if let v = Int(String(data[j...j + 1]), radix: 16) { out.append(v) }; j += 2 }
        return out.isEmpty ? nil : out
    }

    private func decode(_ pid: UInt8, _ b: [Int]) -> Double? {
        let A = Double(b[0]), B = b.count > 1 ? Double(b[1]) : 0
        switch pid {
        case 0x0D: return A
        case 0x0C: return b.count >= 2 ? (A * 256 + B) / 4 : nil
        case 0x05, 0x0F: return A - 40
        case 0x11, 0x04: return A * 100 / 255
        case 0x42: return b.count >= 2 ? (A * 256 + B) / 1000 : nil
        default: return nil
        }
    }

    private func parseDtc(_ resp: String) -> [String]? {
        let up = resp.uppercased()
        if up.contains("NO DATA") { return [] }
        let lines = up.components(separatedBy: CharacterSet.newlines.union(CharacterSet(charactersIn: "\r")))
        let hex = hexBytes(lines.map { l -> String in
            let t = l.trimmingCharacters(in: .whitespaces)
            if t.count > 2, t[t.index(t.startIndex, offsetBy: 1)] == ":" { return String(t.dropFirst(2)) }
            return t
        }.joined())
        guard let r = hex.range(of: "43") else { return nil }
        let rest = Array(hex[r.upperBound...]); var b: [Int] = []; var j = 0
        while j + 1 < rest.count { if let v = Int(String(rest[j...j + 1]), radix: 16) { b.append(v) }; j += 2 }
        if !b.isEmpty && (b.count - 1) % 2 == 0 && b[0] == (b.count - 1) / 2 { b.removeFirst() }
        var out: [String] = []; var k = 0
        let letters = ["P", "C", "B", "U"]
        while k + 1 < b.count {
            let b1 = b[k], b2 = b[k + 1]; k += 2
            if b1 == 0 && b2 == 0 { continue }
            out.append(letters[b1 >> 6] + String((b1 >> 4) & 3) + String(format: "%X%X%X", b1 & 0xF, b2 >> 4, b2 & 0xF))
        }
        return out
    }
}
