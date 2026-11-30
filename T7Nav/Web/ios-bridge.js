// =============================================================================================
//  T7 Nav – iOS-App-Brücke. Läuft nach web-bridge.js und app.js NUR in der nativen iPhone-App.
//  Leitet an Swift weiter: GPS (auch im Hintergrund), Ansagen, OBD (CoreBluetooth), Sturzerkennung
//  (CoreMotion), Teilen; schickt die Abbiegehinweise für Ansagen bei gesperrtem Bildschirm.
// =============================================================================================
(() => {
"use strict";
if (!window.webkit || !window.webkit.messageHandlers || !window.webkit.messageHandlers.t7) return;   // nicht in der App
window.T7IOS = true;
window.T7webNoGeo = true;
const post = (cmd, o = {}) => { try { window.webkit.messageHandlers.t7.postMessage(Object.assign({ cmd }, o)); } catch (e) { console.error("iOS", cmd, e); } };
const A = window.Android, orig = Object.assign({}, A);

A.ready = () => { orig.ready(); post("ready"); syncSos(); };
A.say = (t) => post("speak", { text: String(t || ""), prio: 1 });
A.say2 = (t, p) => post("speak", { text: String(t || ""), prio: p | 0 });
A.listObd = () => JSON.stringify([{ name: "Bluetooth-LE-Adapter suchen …", addr: "scan" }]);
A.connectObd = () => post("obdConnect");
A.disconnectObd = () => post("obdDisconnect");
A.readDtc = () => post("obdDtc", { mode: "03" });
A.clearDtc = () => post("obdDtc", { mode: "04" });
A.setCrashDetect = (on) => post("crash", { on: !!on });
A.setNav = (on) => post("nav", { active: !!on });
A.openWeb = (url) => { if (/^https:\/\//.test(String(url))) post("openUrl", { url: String(url) }); };
A.shareFile = (name, data, mime, base64) => post("share", { name: String(name), data: String(data), mime: String(mime), base64: !!base64 });
A.recStart = () => { const r = orig.recStart(); post("rec", { on: true }); return r; };
A.recStop = () => { const r = orig.recStop(); post("rec", { on: false }); return r; };

// Notruf-Einstellungen an die App (für den Countdown, wenn die App im Hintergrund ist)
let lastSos = "";
function syncSos() {
  let way = {}; try { way = JSON.parse(localStorage.getItem("t7sosway") || "{}") || {}; } catch {}
  let nums = ""; try { nums = JSON.parse(localStorage.getItem("t7sos") || "\"\"") || ""; } catch {}
  const o = { mode: way.mode || "sms", token: way.token || "", chat: way.chat || "", numbers: nums };
  const k = JSON.stringify(o); if (k !== lastSos) { lastSos = k; post("sosConfig", o); }
}
setInterval(syncSos, 5000);

// Abbiegehinweise (Navigation und GPX-Abbiegehinweise) für die Ansagen bei gesperrtem Bildschirm
const manOut = (list) => (list || []).filter((m) => m && isFinite(m.lat)).map((m) => ({ lat: m.lat, lon: m.lon, alert: m.alert || m.text || "", now: m.now || m.text || "" }));
function hook(name, fn) { const t = window.T7; if (!t || !t[name]) return; const o = t[name].bind(t); t[name] = (json) => { o(json); try { fn(typeof json === "string" ? JSON.parse(json) : json); } catch (e) { console.error(e); } }; }
hook("routeResult", (j) => { if (!j.error && j.man) post("man", { list: manOut(j.man) }); });
hook("traceResult", (j) => { if (!j.error && j.man) post("man", { list: manOut(j.man) }); });

// Aufrufe aus Swift
window.T7IOS_api = {
  locs(batch) { for (const c of batch) window.T7webPos(c, c.t); },
  crash(why, secs) { if (window.T7 && T7.crashSuspect) T7.crashSuspect(why); },
};
})();
