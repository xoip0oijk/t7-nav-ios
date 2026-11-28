// =============================================================================================
//  T7 Nav – Oberfläche. GENERIERT aus app/src/main/web/*.js – bitte dort bearbeiten, nicht hier.
//  Android liefert: GPS, OBD, GPX-Route, POIs, Kartenkacheln (Cache), Sprache, Dateien.
//  Ohne Android (Browser) oder mit "Demo-Modus" fährt eine simulierte T7 die Route ab.
// =============================================================================================
(() => {
"use strict";
// ---------------------------------------------------------------- Modul 01-grundlagen.js
const $ = (id) => document.getElementById(id);
const NATIVE = window.Android || null;
const WEB = !!window.T7WEB;   // iPhone/Browser-Fassung: Brücke in web-bridge.js statt Android
const call = (fn, ...args) => { try { if (NATIVE && typeof NATIVE[fn] === "function") return NATIVE[fn](...args); } catch (e) { console.error(fn, e); } return null; };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const de = (v, d = 0) => Number(v).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmtDist = (m) => m < 950 ? de(Math.max(0, Math.round(m / 10) * 10)) + " m" : de(m / 1000, m < 9950 ? 1 : 0) + " km";
const hm = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}`;
const clone = (o) => JSON.parse(JSON.stringify(o));
const RAD = Math.PI / 180;

// ---------------------------------------------------------------- Modul 02-uebersetzung-gang.js
// ============================================================  Übersetzung T7 (Gang aus U/min ÷ km/h)
const PRIMARY = 77 / 40, FINAL = 46 / 15, CIRC = 2.05;
const GEARS = [2.846, 2.125, 1.632, 1.300, 1.091, 0.964];
let gearCal = store.get("t7cal", 1);
const ratio = (g, cal = 1) => (1000 / 60 / CIRC) * PRIMARY * GEARS[g - 1] * FINAL * cal;
function appGear(rpm, kmh) {
  if (isNaN(rpm) || isNaN(kmh)) return -1;
  if (kmh < 4) return rpm < 1600 ? 0 : -1;
  const r = rpm / kmh; let best = -1, err = 1e9;
  for (let g = 1; g <= 6; g++) { const e = Math.abs(r / ratio(g, gearCal) - 1); if (e < err) { err = e; best = g; } }
  return err < 0.08 ? best : 0;
}

// ---------------------------------------------------------------- Modul 03-profile-optionen.js
// ============================================================  Profile & Optionen
const PROFILE_DEF = {
  adventure: { label: "Adventure", sub: "Touren mit Schotter", rotTh: 10, camWarn: "aus", homeDesign: "rund", tileSize: "m", accessWarn: true, gpxTurns: true, limitShow: true, limitWarn: true, longMs: 600, poiShow: "alle", radar: false, navProfile: "kurvig", theme: "auto", mapStyle: "topo", homeSide: true, curveCall: "eng", reportsAhead: true, voice: true, limit: 0, shift: 8500, pause: 7200, frost: true, cons: 4.3, tank: 16, cardsLocked: true,
    home1: ["tacho", "pois", "trip"], home2: ["kurve", "tacho", "fahrzeug"],
    cards: [{ k: "speed", x: 2, y: 70 }, { k: "alt", x: 19, y: 76 }, { k: "fuel", x: 33, y: 76 }] },
  enduro: { label: "Enduro", sub: "Gelände, Roadbook", rotTh: 10, camWarn: "aus", homeDesign: "rund", tileSize: "m", accessWarn: true, gpxTurns: true, limitShow: true, limitWarn: true, longMs: 600, poiShow: "alle", radar: false, navProfile: "offroad", theme: "auto", mapStyle: "topo", homeSide: true, curveCall: "alle", reportsAhead: true, voice: true, limit: 0, shift: 9000, pause: 5400, frost: true, cons: 4.8, tank: 16, cardsLocked: true,
    home1: ["kurve", "tacho", "kompass"], home2: ["fahrzeug", "tacho", "trip"],
    cards: [{ k: "speed", x: 2, y: 70 }, { k: "gear", x: 18, y: 70 }, { k: "rpm", x: 29, y: 76 }, { k: "cool", x: 44, y: 76 }] },
  touring: { label: "Touring", sub: "Straße, entspannt", rotTh: 10, camWarn: "aus", homeDesign: "rund", tileSize: "m", accessWarn: true, gpxTurns: true, limitShow: true, limitWarn: true, longMs: 600, poiShow: "alle", radar: false, navProfile: "schnell", theme: "auto", mapStyle: "osm", homeSide: false, curveCall: "aus", reportsAhead: true, voice: true, limit: 100, shift: 8000, pause: 7200, frost: true, cons: 4.1, tank: 16, cardsLocked: true,
    home1: ["tacho", "trip", "pois"], home2: ["tacho", "fahrzeug", "kompass"],
    cards: [{ k: "speed", x: 2, y: 70 }, { k: "clock", x: 18, y: 76 }, { k: "trip", x: 31, y: 76 }] },
};
let SAVE = store.get("t7app", null);
if (!SAVE || !SAVE.profiles) SAVE = { profile: "adventure", profiles: clone(PROFILE_DEF), demo: !NATIVE };
for (const k in PROFILE_DEF) SAVE.profiles[k] = Object.assign(clone(PROFILE_DEF[k]), SAVE.profiles[k] || {});
if (!PROFILE_DEF[SAVE.profile]) SAVE.profile = "adventure";
if (!NATIVE) SAVE.demo = true;
let O = SAVE.profiles[SAVE.profile];
const saveOpts = () => store.set("t7app", SAVE);
const isNight = () => O.theme === "nacht" || O.theme === "rot" || (O.theme === "auto" && (() => { const h = new Date().getHours(); return h >= 20 || h < 7; })());

// ---------------------------------------------------------------- Modul 04-projektion.js
// ============================================================  Projektion (lokale Meter, y nach unten)
let P0 = null;
function setOrigin(lat, lon) { P0 = { lat, lon, kx: 111320 * Math.cos(lat * RAD), ky: 110540 }; }
const toXY = (lat, lon) => [(lon - P0.lon) * P0.kx, -(lat - P0.lat) * P0.ky];
const toLL = (x, y) => [P0.lat - y / P0.ky, P0.lon + x / P0.kx];
const bearingOf = (h) => ((Math.atan2(Math.cos(h), -Math.sin(h)) / RAD) + 360) % 360;
const hOfBearing = (b) => (b - 90) * RAD;
const DIRS = ["N", "NO", "O", "SO", "S", "SW", "W", "NW"];

// ---------------------------------------------------------------- Modul 05-route.js
// ============================================================  Route (aus GPX) mit Kurven und Roadbook
const BUILDLOG = [];
let R = null;          // { pts:[{x,y,d,h,k,v}], L, curves, boxes, name, bbox }
let POIS = [];         // { cat,name,lat,lon,x,y,d,off }
let WPTS = [];         // Wegpunkte aus der GPX (z. B. Stegra)
const CAT = {
  fuel: { label: "Tankstelle", short: "Tanken", color: "#e58600", g: "T" }, water: { label: "Wasser", color: "#1e88e5", g: "W" },
  camping: { label: "Camping", color: "#2e8b3e", g: "C" }, food: { label: "Essen", color: "#c2185b", g: "E" },
  table: { label: "Picknicktisch", short: "Tisch", color: "#a07438", g: "π" }, shelter: { label: "Hütte / Unterstand", short: "Hütte", color: "#795548", g: "H" },
  view: { label: "Aussicht", color: "#00838f", g: "A" }, toilet: { label: "WC", color: "#546e7a", g: "WC" },
  camera: { label: "Blitzer", color: "#d32f2f", g: "⦿" },
  gpx: { label: "GPX-Punkt", color: "#7b3fe4", g: "◆" },
  rain: { label: "Regen", color: "#1565c0", g: "☂" },
};
const RTYPES = { gate: "Tor verschlossen", tree: "Baum auf dem Weg", bridge: "Brücke gesperrt", washed: "Weg ausgewaschen", water: "Furt zu tief", mud: "Schlamm / Schnee", slippery: "Rutschig / Rollsplitt", fire: "Feuer / Rauch", hunt: "Jagd im Gange" };
let REPORTS = store.get("t7reports", []);       // { type, lat, lon, t }
let MARKS = store.get("t7marks", []);           // { lat, lon, n }

function buildRoute(ll, name) {
  BUILDLOG.push([Math.round(now() / 1000), name, (new Error().stack || "").split("\n")[2] || ""]); if (BUILDLOG.length > 8) BUILDLOG.shift();
  if (!ll || ll.length < 2) { R = null; return; }
  if (!P0) setOrigin(ll[0][0], ll[0][1]);
  else if (!gpsLive() && !SAVE.demo && distLL(ll[0][0], ll[0][1], P0.lat, P0.lon) > 100000) { setOrigin(ll[0][0], ll[0][1]); V.init = false; }   // ferne Route ohne GPS: Ursprung an den Start
  // gleichmäßig verteilen: 10 m, bei sehr langen Strecken gröber (max. ~60.000 Punkte)
  const raw = ll.map(([la, lo]) => toXY(la, lo));
  let rawLen = 0; for (let i = 1; i < raw.length; i++) rawLen += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
  const STEP = Math.max(10, rawLen / 60000);
  const pts = [{ x: raw[0][0], y: raw[0][1] }];
  for (let i = 1; i < raw.length; i++) {
    let [ax, ay] = [pts[pts.length - 1].x, pts[pts.length - 1].y];
    const [bx, by] = raw[i]; let seg = Math.hypot(bx - ax, by - ay);
    while (seg >= STEP) { const t = STEP / seg; ax += (bx - ax) * t; ay += (by - ay) * t; pts.push({ x: ax, y: ay }); seg = Math.hypot(bx - ax, by - ay); }
  }
  const last = raw[raw.length - 1]; pts.push({ x: last[0], y: last[1] });
  let d = 0; pts[0].d = 0;
  for (let i = 1; i < pts.length; i++) { d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); pts[i].d = d; }
  const n = pts.length;
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; pts[i].h = Math.atan2(b.y - a.y, b.x - a.x); }
  // geglättete Linie (±3 Punkte) für die Krümmung, damit GPS-Zittern keine Scheinkurven erzeugt
  const sm = pts.map((p, i) => { let sx = 0, sy = 0, c = 0; for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) { sx += pts[j].x; sy += pts[j].y; c++; } return { x: sx / c, y: sy / c }; });
  const W = Math.max(2, Math.round(60 / STEP));
  for (let i = 0; i < n; i++) {
    const a = sm[Math.max(0, i - W)], b = sm[i], c = sm[Math.min(n - 1, i + W)];
    const h1 = Math.atan2(b.y - a.y, b.x - a.x), h2 = Math.atan2(c.y - b.y, c.x - b.x);
    let dh = h2 - h1; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    b.k = (i < W || i > n - 1 - W) ? 0 : dh / Math.max(1, Math.hypot(c.x - a.x, c.y - a.y) / 2);
    pts[i].k = b.k;
    pts[i].vt = clamp(Math.sqrt(3.2 / Math.max(Math.abs(b.k), 1e-5)) * 3.6, 30, 110);
  }
  for (let i = 0; i < n; i++) { let m = pts[i].vt; for (let j = 1; j < 50 && i + j < n; j++) m = Math.min(m, pts[i + j].vt + j * 1.5); pts[i].v = m; }
  // Kurven
  const curves = []; let cur = null;
  for (let i = 0; i < n; i++) {
    const p = pts[i], k = p.k;
    if (Math.abs(k) > 1 / 260) {
      const dir = Math.sign(k);
      if (cur && cur.dir === dir && p.d - cur.end < 28) { cur.end = p.d; cur.endI = i; cur.minR = Math.min(cur.minR, 1 / Math.abs(k)); }
      else { if (cur) curves.push(cur); cur = { dir, start: p.d, end: p.d, startI: i, endI: i, minR: 1 / Math.abs(k) }; }
    }
  }
  if (cur) curves.push(cur);
  for (let j = curves.length - 1; j >= 0; j--) {
    const c = curves[j];
    const a = pts[Math.max(0, c.startI - 4)].h, b = pts[Math.min(n - 1, c.endI + 4)].h;
    let dh = b - a; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    c.angle = dh / RAD; c.minR = Math.max(c.minR, 6); c.sev = c.minR < 45 ? 2 : c.minR < 85 ? 1 : 0;
    if (Math.abs(c.angle) < 25 || c.end - c.start < STEP) curves.splice(j, 1);
  }
  curves.forEach((c, i) => c.id = i);
  const bbox = pts.reduce((b, p) => ({ minX: Math.min(b.minX, p.x), maxX: Math.max(b.maxX, p.x), minY: Math.min(b.minY, p.y), maxY: Math.max(b.maxY, p.y) }), { minX: 1e12, maxX: -1e12, minY: 1e12, maxY: -1e12 });
  const chunks = [];
  for (let a = 0; a < n - 1; a += 150) {
    const b = Math.min(n, a + 151); let minX = 1e12, maxX = -1e12, minY = 1e12, maxY = -1e12;
    for (let i = a; i < b; i++) { const p = pts[i]; if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y; }
    chunks.push({ a, b, minX, maxX, minY, maxY });
  }
  R = { pts, L: d, curves, name: name || "Route", bbox, last: 0, chunks, ll };
  S.lastCall = ""; S.curveHot = 0; ST.inCurve = -1; UI.rbOffset = 0;   // Ansagen/Kurvenzähler gehören zur alten Route
  placePois();
  buildBoxes();
}
// Projektion neu verankern (>100 km vom Ursprung: sonst bis ~15 % Fehler bei Distanzen, Kurvenradien und Maßstab).
// Alle lokalen x/y-Werte werden aus Breite/Länge neu berechnet, Distanzen auf der Route proportional angepasst.
function reanchor(lat, lon) {
  const oldR = R, oldL = R ? R.L : 0;
  setOrigin(lat, lon);
  if (oldR && oldR.ll) {
    buildRoute(oldR.ll, oldR.name);
    const f = oldL ? R.L / oldL : 1;
    if (NAV) for (const m of NAV.man) if (m.d != null) m.d *= f;
    if (UI.nav) { if (UI.nav.isRoute) UI.nav.d = R.L; else if (UI.nav.lat != null) { const [x, y] = toXY(UI.nav.lat, UI.nav.lon); UI.nav.d = routeNearestLoc(x, y).d; } }
    if (S.lastOnD) S.lastOnD *= f;
    if (oldR.prof) { R.prof = oldR.prof.map((p) => ({ ...p, d: p.d * f })); R.up = oldR.up; R.dn = oldR.dn; ELEV.route = R; }
  }
  for (const p of NEAR) p.x = p.y = null;   // werden bei Bedarf neu berechnet
  S.track = S.track.map((t) => { const [x, y] = toXY(t.lat, t.lon); return { ...t, x, y }; });
  // Regenpunkte überträgt rainTick auf die neu gebaute Route (keine neue Abfrage nötig)
  V.init = false; S.free = false; P0.n = (P0.n || 0) + 1;
  console.log(`Projektion neu verankert bei ${lat.toFixed(3)}, ${lon.toFixed(3)}`);
}
// nach einem Routenwechsel die eigene Position neu einordnen (applyGps ignoriert den gleichen Fix ein zweites Mal)
function relocate() {
  if (!R) { S.dist = null; S.off = 0; return; }
  if (!P0 || !(S.gps.fix || SAVE.demo) || !isFinite(S.x)) { S.dist = null; return; }   // ohne Position lieber „unbekannt“ als ein Wert der alten Route
  R.last = 0; const l = routeLocate(S.x, S.y); S.dist = l.d; S.off = l.off;
}
function routeLocate(x, y) {
  if (!R) return null;
  const pts = R.pts; let best = -1, bd = 1e18;
  const scan = (a, b) => { for (let i = Math.max(0, a); i < Math.min(pts.length, b); i++) { const dx = pts[i].x - x, dy = pts[i].y - y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } } };
  scan(R.last - 300, R.last + 600);
  if (Math.sqrt(bd) > 250) { const n = routeNearest(x, y); if (n.dd < bd) { bd = n.dd; best = n.i; } }
  R.last = best;
  return { i: best, d: pts[best].d, off: Math.sqrt(bd), h: pts[best].h };
}
// Nächster Routenpunkt über die Abschnitts-Rahmen (R.chunks): nur Abschnitte prüfen, die näher sein können als der bisher beste Punkt.
// Statt bis zu 60.000 Punkte je Abfrage meist nur ein paar hundert.
function routeNearest(x, y) {
  const pts = R.pts, ch = R.chunks;
  const boxD = (k) => { const dx = x < k.minX ? k.minX - x : x > k.maxX ? x - k.maxX : 0, dy = y < k.minY ? k.minY - y : y > k.maxY ? y - k.maxY : 0; return dx * dx + dy * dy; };
  // grobe Obergrenze: jeder 40. Punkt – danach fallen fast alle Abschnitte weg
  let best = 0, bd = 1e18;
  for (let i = 0; i < pts.length; i += 40) { const dx = pts[i].x - x, dy = pts[i].y - y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } }
  const order = [];
  for (const k of ch) { const d2 = boxD(k); if (d2 <= bd) order.push([d2, k]); }
  order.sort((a, b) => a[0] - b[0]);
  for (const [d2, k] of order) {
    if (d2 > bd) break;
    for (let i = k.a; i < k.b; i++) { const dx = pts[i].x - x, dy = pts[i].y - y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } }
  }
  return { i: best, dd: bd };
}
function routeNearestLoc(x, y) { const n = routeNearest(x, y); return { i: n.i, d: R.pts[n.i].d, off: Math.sqrt(n.dd) }; }
// Wo liegt der (geglättete) Fahrzeugpfeil auf der Route? Stufenlos zwischen zwei Routenpunkten projiziert –
// damit die Navigationslinie genau unter dem Pfeil beginnt, statt am sekündlich springenden GPS-Punkt (kein „Schwanz“)
function vRouteProj() {
  if (!R || S.dist == null || !V.init) return null;
  const pts = R.pts, c = routeAt(S.dist).i; let bi = c, bd = 1e18;
  for (let i = Math.max(0, c - 80); i < Math.min(pts.length, c + 80); i++) { const dd = (pts[i].x - V.x) ** 2 + (pts[i].y - V.y) ** 2; if (dd < bd) { bd = dd; bi = i; } }
  let best = null;
  for (const a of [bi - 1, bi]) { if (a < 0 || a + 1 >= pts.length) continue; const A = pts[a], B = pts[a + 1], dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy || 1e-9;
    const t = clamp(((V.x - A.x) * dx + (V.y - A.y) * dy) / L2, 0, 1), x = A.x + dx * t, y = A.y + dy * t, dd = (x - V.x) ** 2 + (y - V.y) ** 2;
    if (!best || dd < best.dd) best = { x, y, i: a, d: A.d + (B.d - A.d) * t, dd }; }
  return best && best.dd < 80 * 80 ? best : null;   // Pfeil weit neben der Route: dann wie bisher am GPS-Punkt
}
function routeAt(dist) {
  if (!R) return null;
  dist = clamp(dist, 0, R.L);
  let lo = 0, hi = R.pts.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R.pts[m].d <= dist) lo = m; else hi = m; }
  const a = R.pts[lo], b = R.pts[hi], f = (dist - a.d) / Math.max(b.d - a.d, 1e-6);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, h: a.h, v: a.v, k: a.k, i: lo };
}
function placePois() {
  if (!R) return;
  for (const p of POIS.concat(WPTS)) { const [x, y] = toXY(p.lat, p.lon); p.x = x; p.y = y; const loc = routeNearestLoc(x, y); p.d = loc.d; p.off = loc.off; }
}
const ahead = (target) => target - S.dist;
// kurzer Zwischenspeicher (50 ms): Anzeige, Ansagen und Karte fragen dieselben Werte pro Takt bis zu 13× ab
const MEMO = new Map();
function memo(key, fn) { const t = now(), e = MEMO.get(key); if (!window.__noMemo && e && t - e.t < 50) return e.v; const v = fn(); MEMO.set(key, { t, v }); return v; }
function curveAhead(minAngle = 25) { return memo("curve" + minAngle, () => curveAheadRaw(minAngle)); }
function curveAheadRaw(minAngle) {
  if (!R || S.dist == null || S.off > 400) return null;   // weit neben der Route: keine Kurvenhinweise
  for (const c of R.curves) {
    if (Math.abs(c.angle) < minAngle) continue;
    if (S.dist >= c.start && S.dist <= c.end) return { c, ds: 0, inside: true };
    if (c.start > S.dist) return { c, ds: c.start - S.dist, inside: false };
  }
  return null;
}
const curveName = (c) => (c.sev === 2 ? "sehr enge " : c.sev === 1 ? "enge " : "") + (c.dir > 0 ? "Rechtskurve" : "Linkskurve");
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function poiAhead(cat) {
  if (!R || S.dist == null || S.off > 400) return null;   // weit neben der Route gibt es kein „auf der Route voraus“
  let best = null;
  for (const q of POIS.concat(WPTS)) { if (q.cat !== cat || q.off > 3000) continue; const ds = q.d - (S.dist || 0); if (ds < -30) continue; if (!best || ds < best.ds) best = { ...q, ds: Math.max(0, ds) }; }
  return best;
}
let BOXES = [];
function buildBoxes() {
  if (!R) { BOXES = []; UI.rbKey = ""; return; }
  let items = [];
  R.curves.forEach((c) => { if (Math.abs(c.angle) >= 45) items.push({ d: c.start, kind: "curve", angle: c.angle, sev: c.sev, t: cap1(curveName(c)), s: `${Math.round(Math.abs(c.angle))}° · Radius ${Math.round(c.minR)} m` }); });
  POIS.filter((p) => p.cat === "fuel" && p.off < 400).forEach((p) => items.push({ d: p.d, kind: "fuel", sev: 0, t: "Tankstelle", s: p.name }));
  WPTS.forEach((p) => { if (p.off < 300) items.push({ d: p.d, kind: "wpt", sev: 0, t: p.name, s: "GPX-Wegpunkt" }); });
  REPORTS.forEach((r) => { if (!P0) return; const [x, y] = toXY(r.lat, r.lon); const l = routeNearestLoc(x, y); if (l.off < 200) items.push({ d: l.d, kind: "report", sev: 2, t: RTYPES[r.type] || r.type, s: "deine Meldung" }); });
  items.sort((a, b) => a.d - b.d);
  const out = [];
  for (const it of items) { const last = out[out.length - 1]; if (last && it.d - last.d < 45) continue; out.push(it); }
  out.forEach((b, i) => { b.n = i + 1; b.part = i ? b.d - out[i - 1].d : b.d; });
  BOXES = out; UI.rbKey = "";
}

// ---------------------------------------------------------------- Modul 06-zustand.js
// ============================================================  Zustand
const S = {
  gps: { fix: false, lat: 0, lon: 0, alt: NaN, spd: NaN, brg: NaN, acc: 99, t: 0 },
  obd: { status: "aus", live: false, speed: NaN, rpm: NaN, coolant: NaN, voltage: NaN, air: NaN, thr: NaN, load: NaN, t: 0 },
  x: 0, y: 0, h: -Math.PI / 2, dist: null, off: 0, lean: 0, lastBrg: null, lastBrgT: 0,
  recording: false, track: [], recKm: 0,
  trip: Object.assign({ a: 0, b: 0, tank: 0, odo: 0, ride: 0, vmax: 0 }, store.get("t7trip", {})),
  rb: { corr: 0, partMark: 0 }, sinceBreak: 0, free: false, panX: 0, panY: 0,
  lastCall: "", curveHot: 0, dtc: null,
};
const UI = { page: "home", home: 1, mapMode: "follow", zoom: 15, miniZoom: 14, menu: null, rbOffset: 0, rbKey: "", carSel: 0, setSel: 0, statsChart: 0, learn: null };
const ST = {};
function resetStats() { Object.assign(ST, { dist: 0, time: 0, moving: 0, vmax: 0, shifts: 0, curL: 0, curR: 0, gearT: [0, 0, 0, 0, 0, 0, 0], rpmH: new Array(18).fill(0), leanL: 0, leanR: 0, prof: [], lastD: -1, wasMoving: false, altUp: 0, lastAlt: null, inCurve: -1, lastGear: -1, altDown: 0, altMax: null, altMin: null, stopT: 0, stops: 0, offKm: 0, overT: 0, startT: Date.now() }); }
resetStats();
// Statistik der laufenden Fahrt übersteht einen App-Neustart; nach 6 h ohne Bewegung beginnt automatisch eine neue Fahrt
{ const sv = store.get("t7stats", null);
  if (sv && sv.st && Date.now() - (sv.st.lastMoveT || sv.saved) < 6 * 3600e3) { Object.assign(ST, sv.st, { inCurve: -1, lastAlt: null, wasMoving: false }); ST.restored = true; } }
const obdLive = () => S.obd.live && now() - S.obd.t < 3000;
const gpsLive = () => S.gps.fix && now() - S.gps.t < 4000;
function dispSpeed() {
  if (obdLive() && !isNaN(S.obd.speed)) return { v: S.obd.speed, src: "OBD" };
  if (gpsLive() && !isNaN(S.gps.spd)) return { v: S.gps.spd, src: "GPS" };
  return { v: NaN, src: "" };
}
const appGearNow = () => obdLive() ? appGear(S.obd.rpm, S.obd.speed) : -1;
const gearTxt = () => { const g = appGearNow(); return g === -1 ? "-" : g === 0 ? "N" : String(g); };
const rangeKm = () => Math.max(0, O.tank - S.trip.tank * O.cons / 100) / O.cons * 100;

// ---------------------------------------------------------------- Modul 07-android-daten-demo.js
// ============================================================  Daten von Android (oder Demo)
function applyGps(g) {
  const was = S.gps.fix;
  const isNew = g.id == null || g.id !== S.gps.id;
  // dieselbe Position kommt mehrmals pro Sekunde: nur den Empfangsstatus auffrischen
  if (!isNew) { S.gps.t = now(); S.gps.fix = g.fix; return; }
  Object.assign(S.gps, { spd: NaN, brg: NaN, alt: NaN }, g, { t: now(), tFix: now() - (g.age || 0) });   // fehlende Werte nicht vom letzten Fix übernehmen
  if (!g.fix) {
    // noch kein frischer Fix: letzte bekannte Position als Kartenmitte (grauer Punkt), statt „Warte auf GPS …“
    if (!P0 && g.lat != null && !SAVE.demo) { setOrigin(g.lat, g.lon); [S.x, S.y] = toXY(g.lat, g.lon); S.lastKnown = true; V.init = false; }
    return;
  }
  S.lastKnown = false; S.dr = false;
  if (!P0) setOrigin(g.lat, g.lon);
  else if (!SAVE.demo && distLL(g.lat, g.lon, P0.lat, P0.lon) > 100000) reanchor(g.lat, g.lon);
  const [x, y] = toXY(g.lat, g.lon);
  S.x = x; S.y = y;
  if (!isNaN(g.brg) && (g.spd > 3 || isNaN(g.spd))) {
    const h = hOfBearing(g.brg);
    // Schräglage aus Drehrate: tan(lean) = v·ω/g
    if (S.lastBrg != null) {
      let db = g.brg - S.lastBrg; while (db > 180) db -= 360; while (db < -180) db += 360;
      const dt = (S.gps.tFix - S.lastBrgT) / 1000;
      if (dt > .2 && dt < 5) { const w = db * RAD / dt, v = (g.spd || 0) / 3.6; S.lean += (clamp(Math.atan(v * w / 9.81) / RAD, -55, 55) - S.lean) * .5; }
    }
    // Kurvenrate (rad/s) aus zwei Punkten, leicht geglättet: damit dreht die Karte zwischen den Punkten gleichmäßig weiter
    if (S.lastBrg != null) {
      const dtf = (S.gps.tFix - S.lastBrgT) / 1000;
      if (dtf > .15 && dtf < 4) { let dh2 = h - S.h; while (dh2 > Math.PI) dh2 -= 2 * Math.PI; while (dh2 < -Math.PI) dh2 += 2 * Math.PI; S.turn = clamp(.5 * (S.turn || 0) + .5 * dh2 / dtf, -1.2, 1.2); }
      else S.turn = 0;
    }
    S.lastBrg = g.brg; S.lastBrgT = S.gps.tFix; S.h = h;
  }
  if (R) { const l = routeLocate(x, y); S.dist = l.d; S.off = l.off; if (isNaN(g.brg)) S.h = l.h; }
  if (!was) toast("GPS-Empfang");
}
window.T7 = {
  update(json) { const j = typeof json === "string" ? JSON.parse(json) : json; if (SAVE.demo) return; if (j.gps) applyGps(j.gps); if (j.obd) { Object.assign(S.obd, j.obd); if (j.obd.live) S.obd.t = now(); } },
  setRoute(json) {
    const j = typeof json === "string" ? JSON.parse(json) : json;
    if (NAV && !(j && j.restore)) { NAV = null; UI.nav = null; UI.navPending = null; store.set("t7nav", null); }   // neue GPX-Route ersetzt die Navigation
    if (!j || !j.pts || j.pts.length < 2) { R = null; WPTS = []; POIS = []; BOXES = []; toast("Route entfernt"); return; }
    GPXTAG = `gpx:${j.pts.length}:${j.name || ""}`; S.lastOnD = 0;
    WPTS = (j.wpts || []).map((w) => ({ cat: "gpx", name: w.name || "Wegpunkt", lat: w.lat, lon: w.lon }));
    buildRoute(j.pts, j.name);
    relocate();
    toast(`Route: ${fmtDist(R.L)}, ${R.curves.length} Kurven, ${WPTS.length} Wegpunkte`);
    if (UI.page === "lib") setTimeout(openLibrary, 300);   // Bibliothek zeigt den neuen/geladenen Track
    if (UI.page === "karte") UI.mapMode = "overview";
  },
  chooseTrack(json) {
    const j = typeof json === "string" ? JSON.parse(json) : json;
    openMenu(`${j.file}: ${j.tracks.length} Strecken`, j.tracks.map((t) => ({ icon: String(t.i + 1), color: "#1474ff", label: t.name, sub: de(t.km, t.km < 100 ? 1 : 0) + " km", fn: () => { closeMenu(); call("selectTrack", t.i); toast("Lade " + t.name); return t.name; } })));
  },
  setPois(json) {
    const j = typeof json === "string" ? JSON.parse(json) : json;
    const tag = j && !Array.isArray(j) ? j.tag : null, raw = tag ? j.items : j;
    const items = (raw || []).filter((p) => CAT[p.cat]).map((p) => ({ cat: p.cat, name: p.name, lat: p.lat, lon: p.lon, info: p.info || "" }));
    // Antworten können Minuten dauern: nur übernehmen, wenn sie noch zur aktuellen Route gehören
    if (tag && tag.startsWith("gpx:")) {
      if (tag !== GPXTAG) { console.log("POIs verworfen (alte GPX-Route)"); return; }
      if (NAV) { if (NAV.backup) NAV.backup.pois = items; return; }   // gehört zur GPX-Route unter der Navigation
    } else if (tag && tag.startsWith("demo:")) {
      if (!SAVE.demo || NAV) return;   // Demo inzwischen beendet
    } else if (tag && tag.startsWith("nav:")) {
      if (!NAV || NAV.poiTag !== tag) { console.log("POIs verworfen (alte Navigation)"); return; }
    }
    POIS = items; UI.ckKey = ""; placePois(); buildBoxes(); if (RP.open) renderRoutePois();
  },
  dtcResult(json) { const j = typeof json === "string" ? JSON.parse(json) : json; S.dtc = j.codes; renderDtc(); toast(j.codes == null ? "Keine gültige Antwort vom Motorrad" : j.codes.length ? `${j.codes.length} Fehler gespeichert` : "Keine Fehler gespeichert"); },
  dtcCleared(ok) { toast(ok ? "Fehlerspeicher gelöscht" : "Löschen fehlgeschlagen"); if (ok) { S.dtc = []; renderDtc(); } },
  toast(msg) { toast(msg); },
  libImported(n, of) { toast(n === of ? `${n} Dateien importiert` : `${n} von ${of} Dateien importiert`); LIB.filter = "import"; LIB.sort = "neu"; LIB.sel = 0; openLibrary(); },
  crashSuspect(why) { if (O.crashDetect) crashAlarm(why, false); },
  rideListResult(json) { const j = typeof json === "string" ? JSON.parse(json) : json; if (j.seq !== RB.seq) return; RB.items = j.items || []; if (SH.open && SH.cfg && SH.cfg.title === "Fahrtenbuch") renderSheet(); },
  backupPicked(json) { onBackupPicked(typeof json === "string" ? JSON.parse(json) : json); },
  storageResult(json) { onStorage(typeof json === "string" ? JSON.parse(json) : json); },
  libResult(json) { onLibrary(typeof json === "string" ? JSON.parse(json) : json); },
  accessResult(json) { onAccess(typeof json === "string" ? JSON.parse(json) : json); },
  attrResult(json) { onAttr(typeof json === "string" ? JSON.parse(json) : json); },
  traceResult(json) { onTrace(typeof json === "string" ? JSON.parse(json) : json); },
  json(id, data) { onJson(id, data); },
  elevation(json) { onElevation(typeof json === "string" ? JSON.parse(json) : json); },
  setNear(json) { setNear(typeof json === "string" ? JSON.parse(json) : json); },
  searchResult(json) { const j = typeof json === "string" ? JSON.parse(json) : json; const s = UI.search; if (!s || j.seq !== s.seq) return; s.busy = false; s.err = j.error || ""; s.online = (j.items || []).filter((it) => it.name); renderSearch(); },
  routeResult(json) { const j = typeof json === "string" ? JSON.parse(json) : json; if (ROUND.pending[j.seq]) return onRound(j); onRoute(j); },
  repeat(name) {
    const b = btnFor(name), h = b && held[b]; if (!h) return;
    // Android meldet "lange gedrückt" mit dem ersten Wiederholungs-Ereignis
    if (!h.c.rep) { if (h.c.lfn && !h.long && now() - h.tj >= longMs() - 60) { h.long = true; clearTimeout(h.timer); run(b, true, h); } return; } const t = now(); if (t - (h.lastRep || 0) < 110) return; h.lastRep = t; h.rep++; run(b, false, h); },
  key(name, down, t) { if (down) physicalDown("Android", name, t); else physicalUp(name, t); },
};

// ---- Demo: simulierte T7 auf der Route (oder einer Teststrecke im Schwarzwald)
const DEMO_LL = [[48.762,8.240],[48.735,8.228],[48.700,8.220],[48.664,8.214],[48.630,8.205],[48.598,8.200],[48.580,8.215],[48.561,8.233],[48.530,8.250],[48.500,8.260],[48.477,8.265],[48.470,8.330],[48.463,8.411]];
function demoRouteLL() { const out = []; for (let s = 0; s < DEMO_LL.length - 1; s++) { const [a, b] = DEMO_LL[s], [c, d] = DEMO_LL[s + 1]; for (let i = 0; i < 40; i++) { const t = i / 40, w = Math.sin(t * Math.PI * 3) * .0015; out.push([a + (c - a) * t + w, b + (d - b) * t - w]); } } out.push(DEMO_LL[DEMO_LL.length - 1]); return out; }
const D = { dist: 0, speed: 30, gear: 2, clutch: false, clutchUntil: 0, rpm: 2500, upAt: 6500, coolant: 40, simT: 0 };
function demoStep(dt) {
  if (!R) { buildRoute(demoRouteLL(), "Demo: Schwarzwaldhochstraße");
    // POIs auch für die Demo-Strecke laden (kommen aus dem Kachel-Speicher, beim ersten Mal von OpenStreetMap)
    if (NATIVE && R && R.ll) call("fetchPoisFor", JSON.stringify(R.ll.filter((_, i) => i % 4 === 0 || i === R.ll.length - 1)), "demo:1"); }
  D.simT += dt;
  const p = routeAt(D.dist); if (!p) return;
  let target = p.v; if (O.limit) target = Math.min(target, O.limit + 8);
  D.speed = Math.max(0, D.speed + clamp(target - D.speed, -14 * dt, (D.clutch ? 0 : 8) * dt));
  if (!D.clutch) { const r = D.speed * ratio(D.gear); if (r > D.upAt && D.gear < 6) { D.gear++; D.clutch = true; D.clutchUntil = D.simT + .3; ST.shifts++; } else if (r < 2900 && D.gear > 1 && D.speed > 6) { D.gear--; D.clutch = true; D.clutchUntil = D.simT + .3; ST.shifts++; } }
  if (D.clutch && D.simT > D.clutchUntil) { D.clutch = false; D.upAt = Math.random() < .15 ? 9100 : 5600 + Math.random() * 2000; }
  const rt = D.clutch ? 1500 : Math.max(1300, D.speed * ratio(D.gear));
  D.rpm += (Math.min(rt, 10200) - D.rpm) * Math.min(1, dt * 10);
  D.coolant += (88 - D.coolant) * dt * .02;
  D.dist += D.speed / 3.6 * dt;
  if (D.dist >= R.L - 1) { D.dist = 0; R.last = 0; }
  const q = routeAt(D.dist), [lat, lon] = toLL(q.x, q.y);
  S.gps = { fix: true, lat, lon, alt: 600 + Math.sin(D.dist / 900) * 200, spd: D.speed, brg: bearingOf(q.h), acc: 5, t: now() };
  S.x = q.x; S.y = q.y; S.h = q.h; S.dist = D.dist; S.off = 0; R.last = q.i;
  S.lean += (clamp(Math.atan((D.speed / 3.6) ** 2 * q.k / 9.81) / RAD, -52, 52) - S.lean) * Math.min(1, dt * 4);
  S.obd = { status: "Demo", live: true, speed: Math.round(D.speed), rpm: Math.round(D.rpm / 4) * 4, coolant: Math.round(D.coolant), voltage: 13.9, air: 14, thr: Math.round(clamp(10 + D.rpm / 120, 0, 100)), load: 40, t: now() };
}

// ---------------------------------------------------------------- Modul 08-zaehler-statistik.js
// ============================================================  Zähler & Statistik (laufen bei echten und Demo-Daten)
let lastSave = 0;
function counters(dt) {
  const sp = dispSpeed(), v = isNaN(sp.v) ? 0 : sp.v;
  // Strecke: in der App aus Androids GPS-Wegstrecke (geht bei Rucklern/Hintergrund nicht verloren), sonst Tempo × Zeit
  let km = v / 3600 * dt;
  if (NATIVE && !SAVE.demo && S.gps.odo != null) { if (S.odoLast == null || S.gps.odo < S.odoLast) S.odoLast = S.gps.odo; km = (S.gps.odo - S.odoLast) / 1000; S.odoLast = S.gps.odo; }
  S.trip.a += km; S.trip.b += km; S.trip.tank += km; S.trip.odo += km;
  if (!SAVE.demo) S.trip.real = (S.trip.real || 0) + km;   // echte Kilometer (ohne Demo) für Wartung/Kilometerstand
  if (v > 3) { S.trip.ride += dt; S.sinceBreak += dt; ST.moving += dt; } else if (v < 1) S.sinceBreak = Math.max(0, S.sinceBreak - dt * 4);
  S.trip.vmax = Math.max(S.trip.vmax, v); ST.vmax = Math.max(ST.vmax, v);
  if (S.recording) { if (!S.recSnap) S.recSnap = store.get("t7recsnap", null); if (S.recSnap && v > S.recSnap.vmax) S.recSnap.vmax = v; }
  ST.time += dt; ST.dist += km;
  const g = appGearNow();
  if (v > 3 && g > 0) ST.gearT[g] += dt; else if (v <= 3) ST.gearT[0] += dt;
  if (obdLive()) ST.rpmH[clamp(Math.floor((S.obd.rpm - 1000) / 500), 0, 17)] += dt;
  if (v > 10) ST.wasMoving = true;
  if (v < 1.5 && ST.wasMoving) { ST.wasMoving = false; ST.stops = (ST.stops || 0) + 1; }
  if (v <= 3 && ST.moving > 0) ST.stopT = (ST.stopT || 0) + dt;   // Stand-/Pausenzeit erst ab Fahrtbeginn
  if (!SAVE.demo && v > 3 && g > 0) { if (ST.lastGear > 0 && g !== ST.lastGear) ST.shifts++; ST.lastGear = g; }
  if (v > 3 && km > 0 && S.dist != null) { const seg = attrAt(S.dist); if (seg && UNPAVED[seg.sf]) ST.offKm = (ST.offKm || 0) + km; }
  { const lim = limitNow(); if (lim && v > lim + 5) ST.overT = (ST.overT || 0) + dt; }
  if (S.lean < 0) ST.leanL = Math.max(ST.leanL, -S.lean); else ST.leanR = Math.max(ST.leanR, S.lean);
  if (R && S.dist != null) {
    const ci = R.curves.findIndex((c) => S.dist >= c.start && S.dist <= c.end);
    if (ST.inCurve >= 0 && ci !== ST.inCurve) { const c = R.curves[ST.inCurve]; if (c && Math.abs(c.angle) >= 45) { if (c.dir > 0) ST.curR++; else ST.curL++; } }
    ST.inCurve = ci;
  }
  const alt = S.gps.alt;
  if (!isNaN(alt) && (S.gps.fix || SAVE.demo)) { ST.altMax = ST.altMax == null ? alt : Math.max(ST.altMax, alt); ST.altMin = ST.altMin == null ? alt : Math.min(ST.altMin, alt); }
  if (!isNaN(alt)) { if (ST.lastAlt != null && alt > ST.lastAlt + .5) ST.altUp += alt - ST.lastAlt; if (ST.lastAlt != null && alt < ST.lastAlt - .5) ST.altDown = (ST.altDown || 0) + ST.lastAlt - alt; if (ST.lastAlt == null || Math.abs(alt - ST.lastAlt) > .5) ST.lastAlt = alt; }
  if (ST.dist - ST.lastD >= .05) { ST.lastD = ST.dist; ST.prof.push([ST.dist, v, isNaN(alt) ? 0 : alt, obdLive() ? S.obd.coolant : 0]); if (ST.prof.length > 1600) ST.prof = ST.prof.filter((_, i) => i % 2 === 0); }
  if (S.recording && gpsLive()) {
    const lastP = S.track[S.track.length - 1];
    if (!lastP || Math.hypot(S.x - lastP.x, S.y - lastP.y) > 15) { if (lastP) S.recKm += Math.hypot(S.x - lastP.x, S.y - lastP.y) / 1000; S.track.push({ x: S.x, y: S.y, lat: S.gps.lat, lon: S.gps.lon, ele: S.gps.alt, t: new Date().toISOString() }); }
  }
  if (v > 3) ST.lastMoveT = Date.now();
  try { rideTick(dt, v, km); voltTick(dt); maintTick(v); } catch (e) { console.error(e); }
  if (now() - lastSave > 10000) { lastSave = now(); store.set("t7trip", S.trip); store.set("t7stats", { saved: Date.now(), st: ST }); }
}

// ---------------------------------------------------------------- Modul 09-warnungen-sprache.js
// ============================================================  Toast, Banner, Sprache, Warnungen
// prio: 3 Abbiegen/rote Warnung, 2 Gefahr, 1 Kurve/Hinweis, 0 Info (verfällt, wenn gerade etwas gesagt wird)
function say(text, prio = 1) { if (!O.voice || !text) return; if (NATIVE) { call("say2", text, prio); return; } try { const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} }
function toast(msg) { const t = $("toast"); t.textContent = msg; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, 2000); }
let warnings = [], shownAt = {}, bannerUntil = 0;
function showBanner(x, ms = 6000) { const b = $("banner"); b.className = "banner " + x.lvl; b.innerHTML = `${esc(x.t)}<small>${esc(x.s)}</small>`; bannerUntil = now() + ms; }
function computeWarnings() {
  const w = [], sp = dispSpeed();
  if (obdLive() && S.obd.coolant > 105) w.push({ id: "hot", lvl: "red", t: `Motor heiß: ${S.obd.coolant} °C`, s: "Anhalten, Motor im Leerlauf abkühlen lassen", v: "Achtung, Motor heiß" });
  if (O.limit && !isNaN(sp.v) && sp.v > O.limit + 3) w.push({ id: "limit", lvl: "red", t: `Tempo ${Math.round(sp.v)} – Limit ${O.limit}`, s: "Tempowarner aus dem Profil", v: "Tempo" });
  if (R && !NAV && !UI.navPending && !RESUME && gpsLive() && S.off > 150 && S.off < 50000) w.push({ id: "off", lvl: "amber", t: `Abseits der Route · ${fmtDist(S.off)}`, s: "Grün lang → „Zurück zum Track“", v: "Du hast die Route verlassen" });
  if (O.reportsAhead && R && S.dist != null) for (const b of BOXES) { if (b.kind !== "report") continue; const ds = b.d - S.dist; if (ds > 0 && ds < 1500) { w.push({ id: "rep" + b.n, lvl: "amber", t: `Gemeldet voraus: ${b.t}`, s: `in ${fmtDist(ds)}`, v: `Achtung, ${b.t} in ${fmtDist(ds)}` }); break; } }
  if (O.frost && obdLive() && S.obd.air < 3) w.push({ id: "frost", lvl: "blue", t: `Glättegefahr: ${S.obd.air} °C`, s: "Lufttemperatur unter 3 °C", v: "Glättegefahr" });
  const rk = rangeKm(), nf = poiAhead("fuel");
  if (rk < 50) w.push({ id: "fuel", lvl: "amber", t: `Reichweite ${de(rk)} km`, s: nf ? `${nf.name} in ${fmtDist(nf.ds)}` : "Tankstelle suchen", v: `Reichweite ${Math.round(rk)} Kilometer` });
  if (S.dtc && S.dtc.length) w.push({ id: "dtc", lvl: "amber", t: `Motorfehler ${S.dtc[0]}`, s: "Details auf der Seite Fahrzeug", v: "Motorfehler gespeichert" });
  if (O.pause && S.sinceBreak > O.pause) w.push({ id: "pause", lvl: "amber", t: `${hm(S.sinceBreak)} h ohne Pause`, s: "Zeit für eine Pause", v: "Zeit für eine Pause" });
  if (!SAVE.demo && S.obd.status !== "aus" && !obdLive()) w.push({ id: "obd", lvl: "amber", t: "OBD-Dongle antwortet nicht", s: S.obd.status, v: "" });
  if (!gpsLive()) { S.noGps = S.noGps || now(); if (now() - S.noGps > 8000) w.push({ id: "gps", lvl: "amber", t: "Kein GPS-Empfang", s: "Karte und Kurs warten auf Satelliten", v: "" }); } else S.noGps = 0;
  try { extraWarnings(w); } catch (e) { console.error(e); }
  const order = { red: 0, amber: 1, blue: 2 }; w.sort((a, b) => order[a.lvl] - order[b.lvl]);
  warnings = w;
  const t = now();
  for (const x of w) if (!shownAt[x.id] || t - shownAt[x.id] > 90000) { shownAt[x.id] = t; showBanner(x); if (x.v) say(x.v, x.lvl === "red" ? 3 : x.lvl === "amber" ? 2 : 1); break; }
  for (const id in shownAt) if (!w.find((x) => x.id === id)) delete shownAt[id];
  const btn = $("stWarn"); btn.hidden = !w.length;
  if (w.length) { btn.textContent = "⚠ " + w.length; btn.classList.toggle("red", w[0].lvl === "red"); }
  if (t > bannerUntil) $("banner").classList.add("hide");
}
$("stWarn").addEventListener("click", () => { if (warnings[0]) showBanner(warnings[0]); });
function liveChecks() {
  const ca = curveAhead(O.curveCall === "alle" ? 45 : 25);
  const ma = manAhead();
  if (ca && !ca.inside && ca.ds < 260 && gpsLive() && !(ma && ma.ds < 450)) {
    const c = ca.c, key = String(c.id);
    const callable = O.curveCall === "alle" ? Math.abs(c.angle) >= 45 : O.curveCall === "eng" ? c.sev >= 1 : false;
    if (callable && S.lastCall !== key) { S.lastCall = key; S.curveHot = now() + 3500; say(`In ${Math.max(50, Math.round(ca.ds / 50) * 50)} Metern ${curveName(c)}, ${Math.round(Math.abs(c.angle))} Grad`, 1); }
  }
  if (UI.nav && S.dist != null) { const ds = UI.nav.d - S.dist; if (ds < (UI.nav.isRoute ? 30 : 25) && S.off < 80) { const tr = NAV && NAV.dest.track; toast(tr ? "Wieder auf dem Track" : "Ziel erreicht: " + UI.nav.name); say(tr ? "Wieder auf dem Track. Weiter auf der Route." : "Ziel erreicht. " + UI.nav.name, 3); if (NAV) stopNav(true); else UI.nav = null; } }
  navChecks();
  nearAuto();
  extraTick();
  gpxTurnTick();
  attrTick();
  accessTick();
}

// ---------------------------------------------------------------- Modul 10-anzeigewerte.js
// ============================================================  Anzeige-Werte
const rbTotalKm = () => Math.max(0, (S.dist || 0) / 1000 + S.rb.corr);
function rbAutoIndex() { const p = S.dist || 0; for (let i = 0; i < BOXES.length; i++) if (BOXES[i].d >= p - 15) return i; return Math.max(0, BOXES.length - 1); }
const nextBox = () => BOXES.length && S.dist != null && S.off < 400 ? BOXES[rbAutoIndex()] : null;
const navMin = (ds) => NAV && R && R.L > 0 ? NAV.min * Math.max(0, ds) / R.L : Math.max(0, ds) / 1000 / 45 * 60;
const curveCtx = () => curveAhead(O.curveCall === "alle" ? 45 : 25);
const VAL = {
  profile: () => O.label + (SAVE.demo ? " · Demo" : ""),
  clock: () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); },
  airTxt: () => obdLive() ? S.obd.air + " °C" : "",
  wxChip: () => wxChip(),
  limitNow: () => { const l = limitNow(); return l ? String(l) : ""; },
  climbLeft: () => { const c = climbLeft(); return c == null ? "" : `noch ↑ ${de(c)} m`; },
  voltTxt: () => obdLive() ? de(S.obd.voltage, 1) + " V" : "-- V",
  speed: () => { const s = dispSpeed(); return isNaN(s.v) ? "--" : String(Math.round(s.v)); },
  speedSrc: () => { const s = dispSpeed(); return "KM/H" + (s.src ? " · " + s.src : ""); },
  gear: gearTxt,
  rpmTxt: () => obdLive() ? de(S.obd.rpm) : "--", rpmNum: () => obdLive() ? de(S.obd.rpm) : "--",
  coolNum: () => obdLive() && !isNaN(S.obd.coolant) ? String(S.obd.coolant) : "--",
  airNum: () => obdLive() && !isNaN(S.obd.air) ? String(S.obd.air) : "--",
  thrNum: () => obdLive() && !isNaN(S.obd.thr) ? String(S.obd.thr) : "--",
  loadNum: () => obdLive() && !isNaN(S.obd.load) ? String(S.obd.load) : "--",
  voltNum: () => obdLive() && !isNaN(S.obd.voltage) ? de(S.obd.voltage, 1) : "--",
  fuelL: () => de(Math.max(0, O.tank - S.trip.tank * O.cons / 100), 1),
  tpF: () => "--", tpR: () => "--", tpFt: () => "", tpRt: () => "", tpms: () => "--", tpNote: () => "· keine Sensoren gekoppelt",
  tripA: () => de(S.trip.a, 1), tripB: () => de(S.trip.b, 1), ride: () => hm(S.trip.ride),
  avg: () => S.trip.ride > 60 ? de(S.trip.a / (S.trip.ride / 3600)) : "--",
  vmax: () => de(S.trip.vmax), range: () => de(rangeKm()),
  capDeg: () => gpsLive() ? String(Math.round(bearingOf(S.h)) % 360).padStart(3, "0") + "°" : "---°",
  alt: () => { if (gpsLive() && !isNaN(S.gps.alt)) return de(S.gps.alt); if (S.dist != null && S.off < 300) { const e = eleAt(S.dist); if (!isNaN(e)) return de(e); } return "--"; },
  poi_fuel: () => { const q = nearestPoi("fuel"); return q ? fmtDist(q.ds) : "--"; }, poi_water: () => { const q = nearestPoi("water"); return q ? fmtDist(q.ds) : "--"; },
  poi_camping: () => { const q = nearestPoi("camping"); return q ? fmtDist(q.ds) : "--"; }, poi_food: () => { const q = nearestPoi("food"); return q ? fmtDist(q.ds) : "--"; },
  poi_table: () => { const q = nearestPoi("table"); return q ? fmtDist(q.ds) : "--"; },
  ckLbl: () => manAhead() ? (NAV ? "Navigation · " + NAV.dest.name : "Track · " + (R ? R.name : "")) : curveCtx() ? "Nächste Kurve" : "Kurs",
  ckNum: () => { const a = manAhead(); if (a) return a.ds < 15 ? "jetzt" : fmtDist(a.ds); const c = curveCtx(); if (c) return c.inside ? "jetzt" : fmtDist(c.ds); return VAL.capDeg(); },
  ckDir: () => { const a = manAhead(); if (a) return manText(a.m); const c = curveCtx(); if (c) return `${cap1(curveName(c.c))} ${Math.round(Math.abs(c.c.angle))}°`; return UI.navPending ? "Route wird berechnet …" : "Kein Ziel · tippen zum Suchen"; },
  ckSub: () => { const a = manAhead(); if (a) return [a.m.street, VAL.navInfo()].filter(Boolean).join(" · "); if (curveCtx()) return VAL.curveAfter() || (R ? R.name : ""); if (R) return R.name; const c = WX.data && WX.data.current, sun = sunNow(); return [c ? `${WMO(c.weather_code)} ${Math.round(c.temperature_2m)}° ${WMOTXT(c.weather_code)}` : "", sun ? `Sonne ${hhmm(sun.rise)}–${hhmm(sun.set)}` : ""].filter(Boolean).join(" · ") || "Tippen: Ort, Adresse oder Koordinate"; },
  curveDist: () => { const a = manAhead(); if (a) return a.ds < 15 ? "jetzt" : fmtDist(a.ds); if (!R) return "--"; const c = curveCtx(); return !c ? "--" : c.inside ? "jetzt" : fmtDist(c.ds); },
  curveDir: () => { const a = manAhead(); if (a) return manText(a.m); if (!R) return "keine Route"; const c = curveCtx(); return !c ? "keine Kurve mehr" : `${cap1(curveName(c.c))} ${Math.round(Math.abs(c.c.angle))}°`; },
  curveAfter: () => { const a = manAhead(); if (a) return a.m.street ? a.m.street : ""; const b = nextBox(); return b ? `Roadbook: ${b.t} in ${fmtDist(b.d - S.dist)}` : R ? "" : "GPX laden: Grün lang → GPX-Route laden"; },
  navName: () => UI.nav ? UI.nav.name : "",
  navInfo: () => { if (!UI.nav || S.dist == null) return UI.navPending ? "berechne …" : ""; const ds = UI.nav.d - S.dist; return `${fmtDist(ds)} · ca. ${Math.max(1, Math.round(navMin(ds)))} min`; },
  navEta: () => { if (!UI.nav || S.dist == null) return ""; const t = new Date(Date.now() + navMin(UI.nav.d - S.dist) * 60000); return (NAV && NAV.pending ? "Neuberechnung … · " : "") + `Ankunft ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}` + (NAV ? " · " + NAVPROF[NAV.profile] : "") + (NAV && NAV.vias && NAV.vias.length ? ` · über ${NAV.vias.length}` : "") + (climbLeft() > 30 ? ` · ↑ ${de(climbLeft())} m` : ""); },
  mapModeTxt: () => S.free ? "frei verschoben · Rot zentriert" : { follow: "Fahrtrichtung oben", north: "Norden oben", overview: "Übersicht" }[UI.mapMode],
  miniInfo: () => { if (UI.nav) return `→ ${UI.nav.name} · ${fmtDist(UI.nav.d - (S.dist || 0))}`; const q = poiAhead("fuel"); return q ? `Tankstelle in ${fmtDist(q.ds)}` : R ? R.name : "Keine Route geladen"; },
  rbTotal: () => rbTotalKm().toFixed(2).padStart(6, "0"),
  rbPartial: () => Math.max(0, rbTotalKm() - S.rb.partMark).toFixed(2).padStart(5, "0"),
  rbMode: () => !R ? "keine Route" : UI.rbOffset ? `manuell ${UI.rbOffset > 0 ? "+" : ""}${UI.rbOffset} · Rot = Auto` : "Auto-Scroll",
  rbNext: () => { const b = nextBox(); return b ? fmtDist(b.d - S.dist) : "--"; },
};
const STATE = {
  cool: () => obdLive() && S.obd.coolant > 105 ? "warn" : "", air: () => obdLive() && S.obd.air < 3 ? "amber" : "",
  fuel: () => rangeKm() < 50 ? "amber" : "", tpF: () => "", tpR: () => "",
  speed: () => { const s = dispSpeed(); return O.limit && s.v > O.limit + 3 ? "warn" : ""; },
  gear: () => appGearNow() === 0 ? "ok" : "",
};
// nur Statusleiste + sichtbare Seite aktualisieren (vorher: alle Seiten inkl. versteckter, 8×/s)
function bindAll() {
  const roots = [document.querySelector(".status"), $("p-" + UI.page)].filter(Boolean);
  for (const root of roots) bindIn(root);
}
function bindIn(root) {
  root.querySelectorAll("[data-bind]").forEach((el) => { const f = VAL[el.dataset.bind]; if (f) { const v = f(); if (el.textContent !== v) el.textContent = v; } });
  root.querySelectorAll("[data-s-bind]").forEach((el) => { const f = STATE[el.dataset.sBind]; if (f) { const v = f(); if (el.dataset.s !== v) el.dataset.s = v; } });
}

// ---------------------------------------------------------------- Modul 11-poi-symbole.js
// ============================================================  Seiten
// ============================================================  POI-Symbole (Vektor, 24×24) – gleich auf Karte und in Kacheln
const ICON = {
  fuel: { d: "M5 21V5.5A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5V21M3.5 21h12M5 10h9M14 9h1.5a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 0 3 0V8l-3-3" },
  water: { d: "M12 2.8c3.3 4.6 6.2 7.9 6.2 11.6a6.2 6.2 0 0 1-12.4 0c0-3.7 2.9-7 6.2-11.6z", fill: true },
  camping: { d: "M2.5 20L12 4l9.5 16zM12 20l-3.2-6h6.4z" },
  food: { d: "M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17 21V3c-2.5 1.5-3.5 4.5-3.5 8H17" },
  table: { d: "M2.5 9h19M7.5 9L5 20M16.5 9L19 20M3.5 15h17" },
  shelter: { d: "M2 12.5L12 4l10 8.5M5.5 10v10M18.5 10v10M3.5 20h17" },
  view: { d: "M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z" },
  gpx: { d: "M12 3l7 9-7 9-7-9z", fill: true },
  camera: { d: "M3 8.5h13.5v8H3zM16.5 11l4.5-2.5v8L16.5 14M7.5 12.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M5 6h4" },
  rain: { d: "M7 15.5a4.5 4.5 0 0 1-.4-9 5.5 5.5 0 0 1 10.6 1.6A3.7 3.7 0 0 1 17 15.5zM8 18.5l-1 2.5M12 18.5l-1 2.5M16 18.5l-1 2.5" },
};
const iconSvg = (cat) => { const ic = ICON[cat]; if (!ic) return `<b>${esc((CAT[cat] || {}).g || "?")}</b>`; return `<svg viewBox="0 0 24 24"><path d="${ic.d}" fill="${ic.fill ? "#fff" : "none"}" stroke="#fff" stroke-width="${ic.fill ? 0 : 2.3}" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };
const P2D = {};
function drawPoiIcon(g, cat, r) {
  const c = CAT[cat] || CAT.gpx;
  g.fillStyle = c.color; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
  const ic = ICON[cat];
  if (!ic) { g.fillStyle = "#fff"; g.font = `800 ${r * .95}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(c.g, 0, .5); return; }
  const p = P2D[cat] || (P2D[cat] = new Path2D(ic.d));
  g.save(); const k = r * 1.25 / 24; g.scale(k, k); g.translate(-12, -12);
  if (ic.fill) { g.fillStyle = "#fff"; g.fill(p); } else { g.strokeStyle = "#fff"; g.lineWidth = 2.4; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(p); }
  g.restore();
}
const POI_SETS = { alle: null, pause: ["table", "shelter", "water", "toilet", "view", "gpx"], versorgung: ["fuel", "food", "water", "camping", "toilet", "gpx"], aus: [] };
// Sichtbarkeit: Hauptschalter (O.poiShow "aus") + einzeln ausgeblendete Kategorien (O.poiOff). Alte Voreinstellungen werden übernommen.
function poiMigrate(o) { if (!o) return; if (!Array.isArray(o.poiOff)) { const set = POI_SETS[o.poiShow]; o.poiOff = set && set.length ? PSEL_CATS.filter((c) => c !== "camera" && !set.includes(c)) : []; if (o.poiShow !== "aus") o.poiShow = "alle"; } }
const PSEL_CATS = ["fuel", "food", "water", "table", "shelter", "toilet", "view", "camping", "gpx", "camera"];
const poiVisible = (cat) => { if (cat === "camera") return (O.camWarn || "aus") !== "aus"; if (O.poiShow === "aus") return false; poiMigrate(O); return !O.poiOff.includes(cat); };

// ---------------------------------------------------------------- Modul 12-pois-naehe.js
// ============================================================  POIs in der Nähe (ohne Route, OSM-Umkreissuche)
const NEARSAVE = store.get("t7near", null);   // letzter Abruf: nach dem Neustart sofort da
let NEAR = NEARSAVE ? NEARSAVE.items.map((p) => ({ ...p, near: true })) : [];   // { cat,name,lat,lon,info,x,y }
const NEARST = { lat: NEARSAVE ? NEARSAVE.lat : null, lon: NEARSAVE ? NEARSAVE.lon : null, tTry: -1e9, seq: 0, busy: false };
function nearFetch(manual) {
  const p = posLL();
  if (!p) { if (manual) toast("Noch keine GPS-Position"); return "kein GPS"; }
  if (!NATIVE) { if (manual) toast("POI-Abruf nur in der Android-App"); return "–"; }
  NEARST.tTry = now(); NEARST.busy = true; NEARST.seq++;
  call("fetchPoisNear", p[0], p[1], 6000, NEARST.seq);
  if (manual) toast("Lade POIs im Umkreis von 6 km …");
  return "POIs werden geladen";
}
function nearAuto() {
  if (!NATIVE || !(gpsLive() || SAVE.demo) || NEARST.busy || now() - NEARST.tTry < 90000) return;
  if (NEARST.lat != null && P0) { const [a, b] = toXY(NEARST.lat, NEARST.lon); if (Math.hypot(a - S.x, b - S.y) < 3000) return; }
  if (NEARST.tTry < 0 && NEAR.length && NEARST.lat != null && P0) { const [a, b] = toXY(NEARST.lat, NEARST.lon); if (Math.hypot(a - S.x, b - S.y) < 3000) return; }
  nearFetch(false);
}
function setNear(j) {
  if (j.seq !== NEARST.seq) return;
  NEARST.busy = false;
  console.log("POIs Umkreis:", j.error || (j.items || []).length);
  if (j.error) { NEARST.tTry = now() - 60000; return; }   // in 30 s noch mal
  NEARST.lat = j.lat; NEARST.lon = j.lon;
  const items = (j.items || []).filter((p) => CAT[p.cat]).map((p) => ({ cat: p.cat, name: p.name, lat: p.lat, lon: p.lon, info: p.info || "" }));
  store.set("t7near", { lat: j.lat, lon: j.lon, items });
  NEAR = items.map((p) => ({ ...p, near: true }));
  if (P0) for (const p of NEAR) { const [x, y] = toXY(p.lat, p.lon); p.x = x; p.y = y; }
  UI.ckKey = "";
}
// nächster POI einer Kategorie: auf der Route vor mir (Streckenmeter) oder sonst in der Nähe (Luftlinie)
function nearestPoi(cat) { return memo("poi" + cat, () => nearestPoiRaw(cat)); }
function nearestPoiRaw(cat) {
  let best = null;
  if (R && S.dist != null && S.off < 400) for (const q of POIS.concat(WPTS)) {   // „auf der Route“ nur, wenn man auch auf der Route ist
    if (q.cat !== cat || q.off > (cat === "fuel" || cat === "camping" ? 2500 : 800) || q.d == null) continue;
    const ds = q.d - S.dist; if (ds < -30) continue;
    if (!best || ds < best.ds) best = { q, ds: Math.max(0, ds), route: true };
  }
  if (best) return best;
  if (!P0 || !(gpsLive() || SAVE.demo || S.dr || (S.gps.t > 0 && now() - S.gps.t < 300000))) return null;   // im Funkloch: geschätzte/letzte Position (bis 5 min)
  for (const q of NEAR.concat(R ? [] : POIS)) {
    if (q.cat !== cat) continue;
    if (q.x == null) { const [x, y] = toXY(q.lat, q.lon); q.x = x; q.y = y; }
    const dd = Math.hypot(q.x - S.x, q.y - S.y);
    if (dd < 8000 && (!best || dd < best.ds)) best = { q, ds: dd, route: false, rel: Math.atan2(q.y - S.y, q.x - S.x) - S.h };
  }
  return best;
}
// Messung: 300 zufällige Punkte gegen die aktuelle Route – neu (Abschnitte) gegen alt (alle Punkte)
window.T7bench = (near) => { if (!R) return "keine Route"; const b = R.bbox, P = []; for (let i = 0; i < 300; i++) { if (near) { const q = R.pts[Math.floor(Math.random() * R.pts.length)]; P.push([q.x + (Math.random() - .5) * 6000, q.y + (Math.random() - .5) * 6000]); } else P.push([b.minX + Math.random() * (b.maxX - b.minX), b.minY + Math.random() * (b.maxY - b.minY)]); }
  let t = performance.now(), ok = 0; const nn = P.map(([x, y]) => routeNearest(x, y)); const tNew = performance.now() - t; t = performance.now();
  P.forEach(([x, y], j) => { let bd = 1e18, bi = 0; for (let i = 0; i < R.pts.length; i++) { const dx = R.pts[i].x - x, dy = R.pts[i].y - y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; bi = i; } } if (Math.abs(bd - nn[j].dd) < 1e-6) ok++; });
  return JSON.stringify({ punkte: R.pts.length, neu_ms: Math.round(tNew), alt_ms: Math.round(performance.now() - t), gleich: ok + "/300" }); };
// Messung: Übersichtskarte 30× zeichnen – mit und ohne Vereinfachung
window.T7mapBench = () => { const c = $("mapC"); const run = (lod) => { const keep = lodIdx; if (!lod) window.__noLod = true; const t = performance.now(); for (let i = 0; i < 30; i++) drawMap(c, { zoom: UI.zoom, mode: "overview" }); window.__noLod = false; return (performance.now() - t) / 30; };
  const a = run(false), b = run(true); const tol = 0; return JSON.stringify({ punkte: R ? R.pts.length : 0, ohne_ms: +a.toFixed(1), mit_ms: +b.toFixed(1), vereinfacht: R && R._lod ? Object.entries(R._lod).map(([k, v]) => k + "m:" + v.idx.length).join(" ") : "" }); };
// Messung: Karte (Folgemodus) 60× zeichnen – mit und ohne gemerkte Kachelliste
window.T7tileBench = () => { const c = $("mapC"); const run = (off) => { window.__noTileCache = off; const t = performance.now(); for (let i = 0; i < 60; i++) drawMap(c, { zoom: UI.zoom, mode: UI.mapMode }); window.__noTileCache = false; return (performance.now() - t) / 60; };
  const a = run(true), b = run(false); return JSON.stringify({ ohne_ms: +a.toFixed(2), mit_ms: +b.toFixed(2), kacheln: c._tl ? c._tl.todo.length : 0 }); };
// Messung: Anzeigetakt (Werte binden + Tulpen) 200× – mit und ohne Zwischenspeicher
window.T7tickBench = () => { const run = (off) => { window.__noMemo = off; MEMO.clear(); const t = performance.now(); for (let i = 0; i < 200; i++) { MEMO.clear(); tick(); } window.__noMemo = false; return (performance.now() - t) / 200; };
  const a = run(true), b = run(false); return JSON.stringify({ ohne_ms: +a.toFixed(3), mit_ms: +b.toFixed(3), seite: UI.page }); };
window.T7dbg = () => JSON.stringify({ stats: { km: +ST.dist.toFixed(2), moving: Math.round(ST.moving), vmax: Math.round(ST.vmax), prof: ST.prof.length, restored: !!ST.restored }, builds: BUILDLOG.map((b) => b[0] + " " + b[1] + " " + b[2].trim().slice(0, 60)), access: { route: ACC.route === R, n: ACC.items.length, busy: ACC.busy, err: ACC.err, first: ACC.items.slice(0, 3).map((a) => [Math.round(a.d0 / 100) / 10, a.why, a.hw, a.n]) }, tripA: +S.trip.a.toFixed(3), odo: S.gps.odo != null ? Math.round(S.gps.odo) : null, omBlockMin: Math.max(0, Math.round((OM_BLOCK - now()) / 60000)), summit: summitAhead(), man: NAV && NAV.man.slice(0, 12).map((m) => m.type + "@" + (m.d != null ? Math.round(m.d / 100) / 10 : "?")), sdist: S.dist != null ? Math.round(S.dist) : null, vias: NAV && (NAV.vias || []).map((v) => [v.name, v.d != null ? Math.round(v.d) : null]), navKm: NAV && NAV.km, P0: P0 && [+P0.lat.toFixed(3), +P0.lon.toFixed(3)], routeL: R && Math.round(R.L), routeName: R && R.name, held: Object.keys(held), attr: { win: [Math.round(ATTR.from), Math.round(ATTR.to)], n: ATTR.segs.length, lim: limitNow(), here: (attrAt(S.dist || 0) || {}).sf, err: ATTR.err, ahead: surfaceAhead() && [surfaceAhead().g.sf, Math.round(surfaceAhead().ds)] }, gpxt: { win: [Math.round(GPXT.from), Math.round(GPXT.to)], n: GPXT.man.length, err: GPXT.err, busy: GPXT.busy, next: (manAhead() || {}).ds, txt: manAhead() && manText(manAhead().m) }, off: Math.round(S.off), lastOnD: S.lastOnD, elevCache: ELEVC.size, poiTag: NAV && NAV.poiTag, pois: POIS.length, gpxTag: GPXTAG, tiles: tiles.size, tileUnits, mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null, rain: RAIN.along.map((p) => [Math.round(p.d / 1000), +p.mmh.toFixed(1), p.pr, p.code, p.wet]), elev: R && R.prof ? [R.prof.length, Math.round(R.up), Math.round(R.dn)] : null, wx: WX.data ? WX.data.current : null, radar: RADAR.frame && RADAR.frame.time, fuel: fuelPlan(), warn: warnings.map((x) => x.t), near: NEAR.length, cats: [...new Set(NEAR.map((q) => q.cat))], pos: [S.x, S.y], q0: NEAR[0] && [NEAR[0].x, NEAR[0].y, NEAR[0].cat], list: nextPois(5).map((b) => b.q.cat + ":" + Math.round(b.ds)), show: O.poiShow, gps: gpsLive(), P0: !!P0, home: UI.home, page: UI.page, busy: NEARST.busy });
const POI_TIER = { table: 0, camera: 0, water: 1, fuel: 1, shelter: 1, gpx: 1, camping: 2, food: 2, view: 3, toilet: 3 };
const CK_ORDER = ["table", "water", "fuel", "shelter", "toilet", "food", "view", "camping", "gpx"];
const nextPoiCandidates = () => CK_ORDER.some((c) => poiVisible(c));
function nextPois(n) {
  const out = [];
  for (const c of CK_ORDER) { if (!poiVisible(c)) continue; const b = nearestPoi(c); if (b) out.push(b); }
  out.sort((a, b) => a.ds - b.ds);
  return out.slice(0, n);
}
const relArrow = (rad) => { let a = rad / RAD; while (a > 180) a -= 360; while (a < -180) a += 360; return `<span class="dir" style="transform:rotate(${Math.round(a)}deg)">↑</span>`; };
function renderCkPois() {
  const box = $("ckPois"); if (!box || UI.page !== "home" || UI.home !== 1) return;
  const list = nextPois(POIN[O.tileSize || "m"]);
  const key = list.map((b) => b.q.name + Math.round(b.ds / 50) + (b.rel != null ? Math.round(b.rel * 8) : "")).join("|") + NEARST.busy + O.poiShow + (O.poiOff || []).join() + O.tileSize;
  if (key === UI.ckKey) return; UI.ckKey = key;
  if (!list.length) {
    box.innerHTML = `<div class="pcard empty" id="ckPoiEmpty">${O.poiShow === "aus" ? "POIs ausgeblendet · hier tippen zum Einschalten" : !nextPoiCandidates() ? "Alle POI-Arten ausgeblendet · hier tippen zum Auswählen" : NEARST.busy ? "Lade Picknicktische, Wasser, Hütten und Tankstellen aus OpenStreetMap …" : "Noch keine POIs · hier tippen oder Grün lang → „POIs in der Nähe“"}</div>`;
    const e = $("ckPoiEmpty"); if (e) e.onclick = () => (O.poiShow === "aus" || !nextPoiCandidates()) ? openPoiSel() : nearFetch(true);
    return;
  }
  box.innerHTML = list.map((b, i) => { const c = CAT[b.q.cat] || CAT.gpx;
    const nm = b.q.name === c.label ? (b.q.info || c.label) : b.q.name;
    return `<div class="pcard" data-i="${i}" style="--pc:${c.color}"><div class="ph"><div class="pi">${iconSvg(b.q.cat)}</div><div class="pk">${esc(c.short || c.label)}</div></div><div class="pn">${esc(nm)}</div><div class="pd"><span class="num">${fmtDist(b.ds)}</span>${b.route ? "<small>Route</small>" : relArrow(b.rel)}</div></div>`; }).join("");
  box.querySelectorAll(".pcard").forEach((el) => el.onclick = () => { const b = list[+el.dataset.i]; goPage("karte"); openPoi({ kind: "poi", ref: b.q }); });
}
// Drehzahl- und Tachoring
// Tacho-Ring: statische Teile (Skala, Zahlen, inaktive Segmente, rote Zone, Limit-Marke) einmal auf eine Hintergrund-Canvas,
// pro Bild nur aktive Drehzahl-Segmente und den Tempobogen – und nur, wenn sich Tempo/Drehzahl/Blitz sichtbar geändert haben.

// ---------------------------------------------------------------- Modul 13-home-tacho-race.js
const GAUGE = { bg: null, key: "", last: "" };
function gaugeGeom(w, h) { const R0 = Math.min(w / 2, h * .54) * .96; return { cx: w / 2, cy: h * .5, R0, a0: Math.PI * .75, sweep: Math.PI * 1.5, ringW: R0 * .1, rr: R0 - R0 * .05, r2: R0 * .74, vmax: 180, N: 50 }; }
const gaugeKey = (w, h, d) => [w, h, d, lastNight, O.limit, O.shift].join("|");
function gaugeBg(w, h, d) {
  const key = gaugeKey(w, h, d);
  if (GAUGE.bg && GAUGE.key === key) return GAUGE.bg;
  const c = GAUGE.bg || document.createElement("canvas"); c.width = Math.round(w * d); c.height = Math.round(h * d);
  const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  const T = TC, G = gaugeGeom(w, h), { cx, cy, R0, a0, sweep, ringW, rr, r2, vmax, N } = G;
  g.lineWidth = ringW; g.lineCap = "butt"; g.strokeStyle = T.tile2;
  for (let i = 0; i < N; i++) { g.beginPath(); g.arc(cx, cy, rr, a0 + sweep * i / N, a0 + sweep * (i + 1) / N - .018); g.stroke(); }
  g.strokeStyle = T.warn; g.lineWidth = R0 * .018; g.beginPath(); g.arc(cx, cy, R0 - ringW - R0 * .03, a0 + sweep * .9, a0 + sweep); g.stroke();
  g.lineCap = "round"; g.lineWidth = R0 * .035; g.strokeStyle = T.tile2; g.beginPath(); g.arc(cx, cy, r2, a0, a0 + sweep); g.stroke();
  g.fillStyle = T.dim; g.font = `600 ${Math.max(9, R0 * .065)}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  for (let v = 0; v <= vmax; v += 20) {
    const a = a0 + sweep * v / vmax, x1 = cx + Math.cos(a) * (r2 - R0 * .06), y1 = cy + Math.sin(a) * (r2 - R0 * .06);
    g.strokeStyle = T.dim; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x1, y1); g.lineTo(cx + Math.cos(a) * (r2 - R0 * .1), cy + Math.sin(a) * (r2 - R0 * .1)); g.stroke();
    if (v % 40 === 0) g.fillText(String(v), cx + Math.cos(a) * (r2 - R0 * .17), cy + Math.sin(a) * (r2 - R0 * .17));
  }
  if (O.limit) { const a = a0 + sweep * clamp(O.limit / vmax, 0, 1); g.strokeStyle = T.warn; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r2 - R0 * .05), cy + Math.sin(a) * (r2 - R0 * .05)); g.lineTo(cx + Math.cos(a) * (r2 + R0 * .05), cy + Math.sin(a) * (r2 + R0 * .05)); g.stroke(); }
  GAUGE.bg = c; GAUGE.key = key; GAUGE.last = "";
  return c;
}
function drawGauge2(force) {
  const c = $("ckGauge"); if (!c) return;
  const live = obdLive(), rpm = live ? S.obd.rpm : 0, sp = dispSpeed().v;
  const flash = live && rpm >= O.shift && Math.floor(now() / 120) % 2 === 0;
  const f = canvasFit(c), w = f.cw, h = f.ch, G = gaugeGeom(w, h);
  if (G.R0 < 20) return;
  const lit = Math.min(G.N, Math.ceil((rpm - 100) / 200)), spf = isNaN(sp) ? 0 : clamp(sp / G.vmax, 0, 1);
  const state = [lit, Math.round(spf * 400), flash, O.limit && sp > O.limit + 3, gaugeKey(w, h, f.d)].join("|");
  if (!force && state === GAUGE.last) return;   // nichts Sichtbares geändert
  const bg = gaugeBg(w, h, f.d);
  const g = c.getContext("2d"); g.setTransform(f.d, 0, 0, f.d, 0, 0); g.clearRect(0, 0, w, h);
  g.drawImage(bg, 0, 0, w, h);
  const T = TC, { cx, cy, a0, sweep, ringW, rr, r2, N, R0 } = G;
  g.lineWidth = ringW; g.lineCap = "butt";
  for (let i = 0; i < lit; i++) {
    const v0 = i / N * 10000;
    g.strokeStyle = flash ? T.warn : v0 >= 9000 ? T.warn : v0 >= O.shift - 1000 ? T.amber : T.acc;
    g.beginPath(); g.arc(cx, cy, rr, a0 + sweep * i / N, a0 + sweep * (i + 1) / N - .018); g.stroke();
  }
  if (spf > 0) { g.lineCap = "round"; g.lineWidth = R0 * .035; g.strokeStyle = O.limit && sp > O.limit + 3 ? T.warn : T.fg; g.beginPath(); g.arc(cx, cy, r2, a0, a0 + sweep * spf); g.stroke(); }
  GAUGE.last = state;
}
// Messung: alte Vollzeichnung gegen neue (mit Hintergrund-Canvas), je 200×
window.T7gaugeBench = () => { const t0 = performance.now(); for (let i = 0; i < 200; i++) drawGauge2Full(); const tOld = performance.now() - t0; const t1 = performance.now(); for (let i = 0; i < 200; i++) drawGauge2(true); const tNew = performance.now() - t1; let skipped = 0; const t2 = performance.now(); for (let i = 0; i < 200; i++) drawGauge2(false); const tSkip = performance.now() - t2; return JSON.stringify({ alt_ms: +(tOld / 200).toFixed(3), neu_ms: +(tNew / 200).toFixed(3), unveraendert_ms: +(tSkip / 200).toFixed(3) }); };
function drawGauge2Full() {   // alte Vollzeichnung, nur noch für die Messung
  const c = $("ckGauge"); if (!c) return;
  const { g, w, h } = ctx2(c), T = TC;
  const cx = w / 2, cy = h * .5, R0 = Math.min(w / 2, h * .54) * .96;
  if (R0 < 20) return;
  const a0 = Math.PI * .75, sweep = Math.PI * 1.5;
  const live = obdLive(), rpm = live ? S.obd.rpm : 0, sp = dispSpeed().v;
  const flash = live && rpm >= O.shift && Math.floor(now() / 120) % 2 === 0;
  // Drehzahl-Segmente außen
  const N = 50, ringW = R0 * .1, rr = R0 - ringW / 2;
  g.lineWidth = ringW; g.lineCap = "butt";
  for (let i = 0; i < N; i++) {
    const v0 = i / N * 10000, on = rpm > v0 + 100;
    const a = a0 + sweep * i / N, b = a0 + sweep * (i + 1) / N - .018;
    g.strokeStyle = !on ? T.tile2 : flash ? T.warn : v0 >= 9000 ? T.warn : v0 >= O.shift - 1000 ? T.amber : T.acc;
    g.beginPath(); g.arc(cx, cy, rr, a, b); g.stroke();
  }
  // rote Zone markieren
  g.strokeStyle = T.warn; g.lineWidth = R0 * .018; g.beginPath(); g.arc(cx, cy, R0 - ringW - R0 * .03, a0 + sweep * .9, a0 + sweep); g.stroke();
  // Tacho-Bogen innen (0–180 km/h)
  const r2 = R0 * .74, vmax = 180, f = isNaN(sp) ? 0 : clamp(sp / vmax, 0, 1);
  g.lineCap = "round"; g.lineWidth = R0 * .035; g.strokeStyle = T.tile2; g.beginPath(); g.arc(cx, cy, r2, a0, a0 + sweep); g.stroke();
  if (f > 0) { g.strokeStyle = O.limit && sp > O.limit + 3 ? T.warn : T.fg; g.beginPath(); g.arc(cx, cy, r2, a0, a0 + sweep * f); g.stroke(); }
  g.fillStyle = T.dim; g.font = `600 ${Math.max(9, R0 * .065)}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  for (let v = 0; v <= vmax; v += 20) {
    const a = a0 + sweep * v / vmax, x1 = cx + Math.cos(a) * (r2 - R0 * .06), y1 = cy + Math.sin(a) * (r2 - R0 * .06);
    g.strokeStyle = T.dim; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x1, y1); g.lineTo(cx + Math.cos(a) * (r2 - R0 * .1), cy + Math.sin(a) * (r2 - R0 * .1)); g.stroke();
    if (v % 40 === 0) g.fillText(String(v), cx + Math.cos(a) * (r2 - R0 * .17), cy + Math.sin(a) * (r2 - R0 * .17));
  }
  // Tempolimit-Marke
  if (O.limit) { const a = a0 + sweep * clamp(O.limit / vmax, 0, 1); g.strokeStyle = T.warn; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r2 - R0 * .05), cy + Math.sin(a) * (r2 - R0 * .05)); g.lineTo(cx + Math.cos(a) * (r2 + R0 * .05), cy + Math.sin(a) * (r2 + R0 * .05)); g.stroke(); }
}
const TS = { s: .85, m: 1, l: 1.2 }, POIN = { s: 6, m: 5, l: 4 };
// Race-Design: Schaltblitz-LEDs oben, darunter schräge Drehzahlsegmente (steigen nach rechts an), Skala in 1.000 U/min
function drawRaceBar() {
  const c = $("rcBar"); if (!c) return;
  const live = obdLive(), rpm = live ? S.obd.rpm : 0, flash = live && rpm >= O.shift && Math.floor(now() / 120) % 2 === 0;
  // Tempolimit-Schild und rote Geschwindigkeit bei Überschreitung (günstig, nur bei Änderung ins DOM)
  { const lim = O.limitShow ? limitNow() : 0, sp = dispSpeed().v, el = $("rcLim"), over = lim && !isNaN(sp) && sp > lim + 3;
    const lk = lim + "|" + over; if (el._k !== lk) { el._k = lk; el.hidden = !lim; el.textContent = lim || ""; $("rcSp").classList.toggle("over", !!over); } }
  const key = [Math.round(rpm / 100), flash, lastNight, O.shift, c.clientWidth, c.clientHeight].join("|");
  if (key === c._k) return; c._k = key;
  const { g, w, h } = ctx2(c), T = TC, MAX = 11000;
  // 1) Schaltblitz: 12 LEDs, grün → gelb → rot in den 3.000 U/min vor der Schaltdrehzahl
  const NL = 12, ledR = Math.min(h * .07, w / NL / 2 * .55), ly = ledR + 1, lit = live ? clamp(Math.ceil((rpm - (O.shift - 3000)) / 3000 * NL), 0, NL) : 0;
  for (let i = 0; i < NL; i++) {
    const x = w / 2 + (i - (NL - 1) / 2) * (ledR * 2.9), col = flash ? T.warn : i < 4 ? T.ok : i < 8 ? T.amber : T.warn;
    g.beginPath(); g.arc(x, ly, ledR, 0, 7);
    if (i < lit || flash) { g.fillStyle = col; g.shadowColor = col; g.shadowBlur = ledR * 1.6; g.fill(); g.shadowBlur = 0; }
    else { g.fillStyle = T.tile2; g.fill(); }
  }
  // 2) Drehzahlband aus schrägen Segmenten
  const fs = Math.max(11, Math.min(15, h * .1)), top = ledR * 2 + h * .08, base = h - fs - 6, band = base - top;
  const N = 33, skew = band * .28, gap = Math.max(2, w / N * .2), sw = (w - skew - gap * (N - 1)) / N;
  for (let i = 0; i < N; i++) {
    const v0 = i / N * MAX, f = i / (N - 1), hh = band * (.42 + .58 * Math.pow(f, 1.4)), x = i * (sw + gap), on = rpm > v0 + 80;
    const red = v0 >= 9000, col = flash ? T.warn : red ? T.warn : v0 >= O.shift - 1500 ? T.amber : T.acc;
    g.fillStyle = on ? col : red ? T.warn : T.tile2; g.globalAlpha = on ? 1 : red ? .3 : 1;
    const k = skew * hh / band;
    g.beginPath(); g.moveTo(x, base); g.lineTo(x + sw, base); g.lineTo(x + sw + k, base - hh); g.lineTo(x + k, base - hh); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
  // 3) Skala
  g.font = `700 ${fs}px Inter, sans-serif`; g.textBaseline = "bottom";
  for (let kk = 0; kk <= 11; kk++) { const x = kk / 11 * (w - skew - sw) + sw / 2; g.fillStyle = kk >= 9 ? T.warn : rpm >= kk * 1000 && live ? T.fg : T.dim; g.textAlign = kk === 0 ? "left" : kk === 11 ? "right" : "center"; g.fillText(String(kk), kk === 11 ? Math.min(w, x + sw) : x, h); }
}
function buildCk() {
  const ck = $("ck"), des = O.homeDesign || "rund", ts = TS[O.tileSize || "m"];
  const on = UI.home === 1 && des !== "klassik";
  ck.hidden = !on; $("hrows").hidden = on;
  $("p-home").classList.toggle("ckmode", on);
  $("p-home").style.setProperty("--ts", ts);
  ck.classList.toggle("race", des === "race");
  ck.dataset.ts = O.tileSize || "m";
  // POIs ganz aus (Hauptschalter oder keine Art gewählt): Kachelreihe weg, Tacho und Karte bekommen den Platz
  const poiRow = O.poiShow !== "aus" && nextPoiCandidates(); UI.ckPoiRow = poiRow;
  $("ckPois").parentElement.hidden = !poiRow;
  ck.classList.toggle("nopoi", !poiRow); $("ckPoiOn").hidden = poiRow;
  ck.style.gridTemplateRows = poiRow ? `minmax(0, ${23 * ts}cqh) minmax(0, 1fr) ${21 * ts}cqh` : `minmax(0, ${23 * ts}cqh) minmax(0, 1fr)`;
  $("ckPois").style.gridTemplateColumns = `repeat(${POIN[O.tileSize || "m"]}, minmax(0, 1fr))`;
  if (on) { $("homeMiniWrap").hidden = true; $("p-home").classList.remove("side"); UI.ckKey = ""; renderCkPois(); }
  return on;
}
$("ckNext").onclick = () => { if (NAV || UI.navPending) goPage("karte"); else openSearch(); };
$("ckPlus").onclick = (e) => { e.stopPropagation(); UI.miniZoom = clamp(UI.miniZoom + 1, 10, 18); };
$("ckMinus").onclick = (e) => { e.stopPropagation(); UI.miniZoom = clamp(UI.miniZoom - 1, 10, 18); };
$("ckMap").parentElement.addEventListener("click", (e) => { if (!e.target.closest("button")) goPage("karte"); });

// ---------------------------------------------------------------- Modul 14-sheet.js
// ============================================================  Sheet: einfache Vollbild-Ansicht (Wartung, Batterie, Fahrtenbuch …), lenkerbedienbar
const SH = { open: false, sel: 0, cfg: null };
function openSheet(cfg) { if (UI.menu) closeMenu(); SH.cfg = cfg; SH.open = true; SH.sel = cfg.sel || 0; renderSheet(); return cfg.title; }
function closeSheet() { const c = SH.cfg; SH.open = false; SH.cfg = null; renderSheet(); if (c && c.onClose) c.onClose(); return "zu"; }
function renderSheet() {
  const el = $("sheet");
  if (!SH.open) { el.hidden = true; el.innerHTML = ""; return; }
  const c = SH.cfg, n = c.count ? c.count() : 0; SH.sel = n ? clamp(SH.sel, 0, n - 1) : 0;
  el.innerHTML = `<div class="shbox"><div class="shhead"><div><b>${esc(c.title)}</b>${c.sub ? `<small>${esc(typeof c.sub === "function" ? c.sub() : c.sub)}</small>` : ""}</div><div class="shbtns">${(c.buttons || []).map((b, i) => `<button data-b="${i}" class="${b.cls || ""}">${esc(b.t)}</button>`).join("")}<button data-x="close">✕</button></div></div>
    <div class="shbody">${c.body(SH.sel)}</div>${c.foot ? `<div class="shfoot">${c.foot}</div>` : ""}</div>`;
  el.hidden = false;
  el.onclick = (e) => { if (e.target === el) closeSheet(); };
  el.querySelector("[data-x=close]").onclick = (e) => { e.stopPropagation(); closeSheet(); };
  el.querySelectorAll("[data-b]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); c.buttons[+b.dataset.b].fn(); });
  el.querySelectorAll("[data-row]").forEach((r) => r.onclick = (e) => { e.stopPropagation(); SH.sel = +r.dataset.row; if (c.ok) c.ok(SH.sel, e); else renderSheet(); });
  if (c.after) c.after(el);
  const body = el.querySelector(".shbody"), s = body.querySelector(".sel");
  if (s) { const top = s.offsetTop - body.offsetTop, hh = s.offsetHeight; if (top + hh > body.scrollTop + body.clientHeight) body.scrollTop = top + hh - body.clientHeight + 4; else if (top < body.scrollTop) body.scrollTop = Math.max(0, top - 4); }
}
function sheetCtx(btn) {
  const c = SH.cfg, n = c.count ? c.count() : 0;
  if (btn === "PLUS" && n) return { s: "Auswahl hoch", fn: () => { SH.sel = (SH.sel - 1 + n) % n; renderSheet(); return "Auswahl"; }, rep: true };
  if (btn === "MINUS" && n) return { s: "Auswahl runter", fn: () => { SH.sel = (SH.sel + 1) % n; renderSheet(); return "Auswahl"; }, rep: true };
  if (btn === "OK" && c.ok) return { s: c.okLabel || "Öffnen", l: c.longLabel, fn: () => c.ok(SH.sel) || "OK", lfn: c.okLong ? () => c.okLong(SH.sel) || "OK" : undefined };
  if (btn === "BACK" || btn === "NEXT") return { s: c.backLabel || "Schließen", fn: c.back || closeSheet };
  if (btn === "FLAG" && c.flag) return { s: c.flagLabel || "Aktion", fn: c.flag };
  return { s: "–", fn: () => "–" };
}
const mb = (b) => b >= 1e9 ? de(b / 1e9, 1) + " GB" : b >= 1e6 ? de(b / 1e6, 0) + " MB" : de(b / 1e3, 0) + " KB";

// ---------------------------------------------------------------- Modul 15-wartung.js
// ============================================================  Wartungsplaner (Richtwerte T7, in der Bedienungsanleitung prüfen)
const MAINT_DEF = [
  { id: "oil", t: "Motoröl + Ölfilter", km: 10000, mo: 12 },
  { id: "chain", t: "Kette reinigen & schmieren", km: 500, mo: 0, rain: true },
  { id: "chainAdj", t: "Kettenspannung prüfen", km: 1000, mo: 0 },
  { id: "air", t: "Luftfilter prüfen / reinigen", km: 10000, mo: 0 },
  { id: "plugs", t: "Zündkerzen", km: 20000, mo: 0 },
  { id: "valves", t: "Ventilspiel prüfen", km: 40000, mo: 0 },
  { id: "brake", t: "Bremsflüssigkeit", km: 0, mo: 24 },
  { id: "cool", t: "Kühlflüssigkeit", km: 0, mo: 36 },
];
const bikeKm = () => (store.get("t7odoOff", 0) || 0) + (S.trip.real || 0);
let MAINT = store.get("t7maint", null);
function maintInit() {
  if (!MAINT || MAINT.v !== 2) MAINT = { v: 2, items: {}, rain: false };
  for (const d of MAINT_DEF) if (!MAINT.items[d.id]) MAINT.items[d.id] = { km: d.km, mo: d.mo, lastKm: bikeKm(), lastT: Date.now() };
  store.set("t7maint", MAINT);
}
maintInit();
function maintState(d) {
  const it = MAINT.items[d.id], usedKm = bikeKm() - it.lastKm, usedMo = (Date.now() - it.lastT) / (30.4 * 86400e3);
  let f = Math.max(it.km ? usedKm / it.km : 0, it.mo ? usedMo / it.mo : 0); const rain = d.rain && MAINT.rain; if (rain) f = Math.max(f, 1);
  const left = [it.km ? `${de(Math.max(0, it.km - usedKm))} km` : "", it.mo ? `${de(Math.max(0, it.mo - usedMo), 0)} Mon.` : ""].filter(Boolean).join(" / ");
  return { it, f, rain, due: f >= 1, soon: f >= .85, txt: rain ? "nach Regenfahrt fällig" : f >= 1 ? "fällig" : "noch " + left };
}
function maintNext() { let best = null; for (const d of MAINT_DEF) { const s = maintState(d); if (!best || s.f > best.s.f) best = { d, s }; } return best; }
function maintDone(i) {
  const d = MAINT_DEF[i]; if (!d) return "–";
  return openMenu(`„${d.t}“ erledigt?`, [
    { icon: "✓", color: "#1f9d50", label: "Ja, heute erledigt", sub: `bei ${de(bikeKm())} km`, fn: () => { const it = MAINT.items[d.id]; it.lastKm = bikeKm(); it.lastT = Date.now(); if (d.rain) MAINT.rain = false; store.set("t7maint", MAINT); closeMenu(); renderSheet(); renderMaintTile(); toast("Erledigt: " + d.t); return "erledigt"; } },
    { icon: "✎", color: "#455a64", label: "Intervall ändern", sub: [MAINT.items[d.id].km ? MAINT.items[d.id].km + " km" : "", MAINT.items[d.id].mo ? MAINT.items[d.id].mo + " Monate" : ""].filter(Boolean).join(" / "), fn: () => {
      const it = MAINT.items[d.id]; const v = prompt(`Intervall für „${d.t}“ (z. B. „10000“ km oder „24m“ Monate)`, it.km ? String(it.km) : it.mo + "m"); closeMenu();
      if (v) { const m = v.trim().match(/^(\d+)\s*(m|mon)?/i); if (m) { if (m[2]) it.mo = +m[1]; else it.km = +m[1]; store.set("t7maint", MAINT); renderSheet(); renderMaintTile(); } } return "Intervall"; } },
    { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]);
}
function openMaint() {
  return openSheet({ title: "Wartung", sub: () => `Kilometerstand ${de(bikeKm())} km · Richtwerte, bitte mit der Bedienungsanleitung abgleichen`,
    count: () => MAINT_DEF.length, okLabel: "Erledigt / ändern", ok: (i) => maintDone(i),
    buttons: [{ t: "Kilometerstand", fn: setBikeKm }],
    body: (sel) => MAINT_DEF.map((d, i) => { const s = maintState(d), col = s.due ? "var(--a-warn)" : s.soon ? "var(--a-amber)" : "var(--a-ok)";
      return `<div class="shrow${i === sel ? " sel" : ""}" data-row="${i}"><div class="mt-t"><b>${esc(d.t)}</b><small>${esc(s.txt)} · zuletzt ${new Date(s.it.lastT).toLocaleDateString("de-DE")} bei ${de(s.it.lastKm)} km</small><div class="mt-bar"><i style="width:${Math.min(100, s.f * 100)}%;background:${col}"></i></div></div><em style="color:${col}">${s.due ? "fällig" : Math.round(s.f * 100) + " %"}</em></div>`; }).join(""),
    foot: "▲/▼ wählen · Grün: erledigt oder Intervall ändern · Rot: schließen" });
}
function setBikeKm() {
  const v = prompt("Aktueller Kilometerstand der Ténéré (Tacho)", String(Math.round(bikeKm()))); if (!v) return "–";
  const n = +String(v).replace(/[^\d]/g, ""); if (!n) return "–";
  const old = bikeKm(); store.set("t7odoOff", n - (S.trip.real || 0));
  // bisherige Wartungsstände mitverschieben, damit nichts plötzlich fällig wird
  for (const k in MAINT.items) MAINT.items[k].lastKm += n - old; store.set("t7maint", MAINT);
  toast(`Kilometerstand ${de(n)} km`); renderSheet(); renderMaintTile(); return "Kilometerstand";
}
function renderMaintTile() {
  const el = $("maintTile"); if (!el) return; const nx = maintNext(); if (!nx) return;
  const s = nx.s; el.dataset.s = s.due ? "warn" : s.soon ? "amber" : "";
  el.innerHTML = `<div class="lbl">Wartung</div><div class="mt-next"><b>${esc(nx.d.t)}</b><small>${esc(s.txt)}</small></div>`;
}
function maintTick(v) {
  // Kette: nach einer Fahrt bei Regen vorziehen
  if (v > 10 && WX.data && WX.data.current && WX.data.current.precipitation > .2 && !MAINT.rain && WX.lat != null && S.gps.lat != null && distLL(WX.lat, WX.lon, S.gps.lat, S.gps.lon) < 15000) { MAINT.rain = true; store.set("t7maint", MAINT); renderMaintTile(); }
}

// ---------------------------------------------------------------- Modul 16-batterie.js
// ============================================================  Batterie / Ladespannung (OBD)
let VOLT = store.get("t7volt", []);   // [t, Volt, Motor läuft]
const VSTAT = { lowRun: 0, high: 0, lowRest: 0, lastSample: 0 };
function voltTick(dt) {
  if (!obdLive() || isNaN(S.obd.voltage)) { VSTAT.lowRun = VSTAT.high = VSTAT.lowRest = 0; return; }
  const v = S.obd.voltage, run = S.obd.rpm > 900;
  VSTAT.lowRun = run && S.obd.rpm > 1500 && v < 12.8 ? VSTAT.lowRun + dt : 0;
  VSTAT.high = v > 15.2 ? VSTAT.high + dt : 0;
  VSTAT.lowRest = !run && v < 12.0 ? VSTAT.lowRest + dt : 0;
  if (now() - VSTAT.lastSample > 60000) { VSTAT.lastSample = now(); VOLT.push([Date.now(), +v.toFixed(2), run ? 1 : 0]); if (VOLT.length > 2000) VOLT = VOLT.slice(-1500); store.set("t7volt", VOLT); }
}
function voltWarnings(w) {
  if (VSTAT.lowRun > 60) w.push({ id: "vlow", lvl: "amber", t: `Ladespannung niedrig: ${de(S.obd.voltage, 1)} V`, s: "Lichtmaschine/Regler prüfen lassen", v: "Ladespannung niedrig" });
  if (VSTAT.high > 20) w.push({ id: "vhigh", lvl: "red", t: `Überspannung: ${de(S.obd.voltage, 1)} V`, s: "Regler defekt? Batterie kann Schaden nehmen", v: "Achtung, Überspannung" });
  if (VSTAT.lowRest > 30) w.push({ id: "vrest", lvl: "amber", t: `Batterie schwach: ${de(S.obd.voltage, 1)} V`, s: "Ruhespannung unter 12,0 V – laden", v: "Batterie schwach" });
}
function openBattery() {
  return openSheet({ title: "Batterie & Ladespannung", sub: () => VOLT.length ? `${VOLT.length} Messwerte · einer pro Minute bei OBD-Verbindung` : "Noch keine Messwerte – erscheint mit OBD-Verbindung",
    body: () => {
      const run = VOLT.filter((x) => x[2]), rest = VOLT.filter((x) => !x[2]), avg = (a) => a.length ? a.reduce((s, x) => s + x[1], 0) / a.length : NaN;
      const k = (l, v, u, s) => `<div class="kpi"><div class="lbl">${l}</div><div class="num">${v}<span class="unit">${u}</span></div>${s ? `<div class="ksub">${s}</div>` : ""}</div>`;
      return `<div class="shkpis">${k("Jetzt", obdLive() && !isNaN(S.obd.voltage) ? de(S.obd.voltage, 1) : "--", "V", obdLive() ? (S.obd.rpm > 900 ? "Motor läuft" : "Zündung an") : "OBD aus")}${k("Laden Ø", isNaN(avg(run)) ? "--" : de(avg(run), 1), "V", "Soll 13,5–14,6 V")}${k("Ruhe Ø", isNaN(avg(rest)) ? "--" : de(avg(rest), 1), "V", "gut ≥ 12,4 V")}${k("Minimum", VOLT.length ? de(Math.min(...VOLT.map((x) => x[1])), 1) : "--", "V", "")}</div><div class="shchart"><canvas id="voltC"></canvas></div>`;
    },
    after: () => drawVoltChart(), foot: "Warnt bei Ladespannung unter 12,8 V, über 15,2 V und Ruhespannung unter 12,0 V · Rot: schließen" });
}
function drawVoltChart() {
  const c = $("voltC"); if (!c) return; const { g, w, h } = ctx2(c), T = TC, data = VOLT.slice(-600);
  g.font = "500 11px Inter, sans-serif"; g.fillStyle = T.dim;
  if (data.length < 2) { g.textAlign = "center"; g.fillText("Verlauf erscheint nach einigen Minuten mit OBD", w / 2, h / 2); return; }
  const y0 = 11, y1 = 15.5, padL = 36, Y = (v) => 8 + (h - 24) * (1 - (clamp(v, y0, y1) - y0) / (y1 - y0)), X = (i) => padL + (w - padL - 8) * i / (data.length - 1);
  for (const [v, col] of [[12, T.warn], [12.4, T.amber], [13.5, T.ok], [14.6, T.ok], [15.2, T.warn]]) { g.strokeStyle = col; g.globalAlpha = .35; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(padL, Y(v)); g.lineTo(w - 8, Y(v)); g.stroke(); g.globalAlpha = 1; g.setLineDash([]); g.textAlign = "right"; g.fillText(de(v, 1), padL - 4, Y(v) + 4); }
  g.strokeStyle = T.acc; g.lineWidth = 2; g.beginPath(); data.forEach((x, i) => { const px = X(i), py = Y(x[1]); if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke();
}

// ---------------------------------------------------------------- Modul 17-fahrtenbuch.js
// ============================================================  Fahrtenbuch: Fahrten automatisch erkennen und speichern
let RIDE = store.get("t7ride", null);
function rideFinish(r) {
  if (!r || r.dist < 1) return;   // unter 1 km: keine Fahrt
  const sum = { id: r.id, name: r.name, start: r.start, end: r.lastMove || Date.now(), km: +r.dist.toFixed(2), moving: Math.round(r.moving), stopT: Math.round(r.stopT), vmax: Math.round(r.vmax),
    avg: r.moving > 30 ? +(r.dist / (r.moving / 3600)).toFixed(1) : 0, up: Math.round(r.up), down: Math.round(r.down), curves: Math.max(0, ST.curL + ST.curR - r.cur0), offKm: +Math.max(0, (ST.offKm || 0) - r.off0).toFixed(1),
    leanL: Math.round(r.leanL), leanR: Math.round(r.leanR), pts: r.pts };
  if (NATIVE) call("rideSave", r.id, JSON.stringify(sum));
}
function rideTick(dt, v, km) {
  const t = Date.now();
  if (RIDE && t - (RIDE.lastMove || RIDE.start) > 20 * 60000) { rideFinish(RIDE); RIDE = null; store.set("t7ride", null); }
  if (SAVE.demo || !gpsLive() || S.gps.lat == null) return;
  if (!RIDE) { if (v < 10) return; const d = new Date(); RIDE = { id: d.toISOString().slice(0, 19).replace(/[:T]/g, "-"), start: t, lastMove: t, name: R && !NAV ? R.name : NAV ? "→ " + NAV.dest.name : "Fahrt", dist: 0, moving: 0, stopT: 0, vmax: 0, up: 0, down: 0, lastAlt: null, leanL: 0, leanR: 0, cur0: ST.curL + ST.curR, off0: ST.offKm || 0, pts: [] }; }
  const r = RIDE; r.dist += km; r.vmax = Math.max(r.vmax, v);
  if (v > 3) { r.moving += dt; r.lastMove = t; } else r.stopT += dt;
  if (S.lean < 0) r.leanL = Math.max(r.leanL, -S.lean); else r.leanR = Math.max(r.leanR, S.lean);
  const alt = S.gps.alt; if (!isNaN(alt)) { if (r.lastAlt != null) { if (alt > r.lastAlt + 2) { r.up += alt - r.lastAlt; r.lastAlt = alt; } else if (alt < r.lastAlt - 2) { r.down += r.lastAlt - alt; r.lastAlt = alt; } } else r.lastAlt = alt; }
  const last = r.pts[r.pts.length - 1];
  if (!last || distLL(last[0], last[1], S.gps.lat, S.gps.lon) > 80) { r.pts.push([+S.gps.lat.toFixed(5), +S.gps.lon.toFixed(5)]); if (r.pts.length > 3000) r.pts = r.pts.filter((_, i) => i % 2 === 0 || i === r.pts.length - 1); }
  if (!rideTick.saved || t - rideTick.saved > 30000) { rideTick.saved = t; store.set("t7ride", RIDE); }
}
const RB = { seq: 0, items: [] };
function openRides() {
  if (!NATIVE) { toast("Das Fahrtenbuch gibt es in der Android-App"); return "–"; }
  RB.seq++; call("rideList", RB.seq); RB.items = null;
  return openSheet({ title: "Fahrtenbuch", sub: () => RB.items ? (RB.items.length ? `${RB.items.length} Fahrten · ${de(RB.items.reduce((a, x) => a + x.km, 0))} km` : "noch keine Fahrten") : "lade …",
    count: () => (RB.items || []).length, okLabel: "Fahrt öffnen", ok: (i) => openRide(RB.items[i]),
    body: (sel) => !RB.items ? `<div class="rpempty">Lade Fahrten …</div>` : !RB.items.length ? `<div class="rpempty">Noch keine Fahrten gespeichert.<br>Jede Fahrt ab 1 km wird automatisch aufgezeichnet und nach 20 Minuten Stillstand abgeschlossen.</div>`
      : RB.items.map((x, i) => `<div class="shrow${i === sel ? " sel" : ""}" data-row="${i}"><div class="mt-t"><b>${esc(x.name || "Fahrt")}</b><small>${new Date(x.start).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "2-digit" })} · ${new Date(x.start).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}–${new Date(x.end).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} · ${hm(x.moving)} h · Ø ${de(x.avg)} km/h · ↑ ${de(x.up)} m${x.curves ? " · " + x.curves + " Kurven" : ""}</small></div><em><span class="num">${de(x.km, x.km < 100 ? 1 : 0)}</span> km</em></div>`).join(""),
    foot: "Fahrten werden automatisch erkannt (ab 10 km/h, Ende nach 20 min Stillstand) · ▲/▼ wählen · Grün öffnen · Rot schließen" });
}
function openRide(x) {
  if (!x) return "–"; let full = null; try { full = JSON.parse(call("rideLoad", x.id) || "null"); } catch {}
  const r = full || x;
  return openSheet({ title: r.name || "Fahrt", sub: new Date(r.start).toLocaleString("de-DE", { weekday: "long", day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }),
    buttons: [{ t: "Als Bild teilen", cls: "go", fn: () => shareRideImage(r) }, { t: "Löschen", cls: "del", fn: () => openMenu("Fahrt löschen?", [{ icon: "✓", color: "#c62828", label: "Ja, löschen", sub: "kann nicht rückgängig gemacht werden", fn: () => { closeMenu(); call("rideDelete", r.id); toast("Fahrt gelöscht"); openRides(); return "gelöscht"; } }, { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]) }],
    back: () => openRides(), backLabel: "Zurück zur Liste", ok: () => shareRideImage(r), okLabel: "Als Bild teilen",
    body: () => `<div class="rdgrid"><div class="shchart rdmap"><canvas id="rideC"></canvas></div><div class="shkpis col">${rideKpis(r).map(([l, v, u]) => `<div class="kpi"><div class="lbl">${l}</div><div class="num">${v}<span class="unit">${u}</span></div></div>`).join("")}</div></div>`,
    after: () => { const c = $("rideC"); if (c) { const { g, w, h } = ctx2(c); drawRideTrack(g, w, h, r.pts || [], TC); } }, foot: "Grün: als Bild teilen · Rot: zurück zur Liste" });
}
const rideKpis = (r) => [["Strecke", de(r.km, 1), "km"], ["Fahrzeit", hm(r.moving), "h"], ["Schnitt", de(r.avg), "km/h"], ["Vmax", de(r.vmax), "km/h"], ["Anstieg", de(r.up), "m"], ["Kurven", de(r.curves || 0), ""], ["Pausen", hm(r.stopT || 0), "h"], ["Schräge max", `${r.leanL || 0}/${r.leanR || 0}`, "°"]];
function drawRideTrack(g, w, h, pts, T, pad = 18) {
  if (pts.length < 2) { g.fillStyle = T.dim; g.font = "500 13px Inter, sans-serif"; g.textAlign = "center"; g.fillText("Kein Track gespeichert", w / 2, h / 2); return; }
  const k = Math.cos(pts[0][0] * RAD); let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const [la, lo] of pts) { const x = lo * k, y = -la; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
  const s = Math.min((w - 2 * pad) / Math.max(b - a, 1e-6), (h - 2 * pad) / Math.max(d - c, 1e-6)), ox = (w - (b - a) * s) / 2, oy = (h - (d - c) * s) / 2;
  const P = ([la, lo]) => [ox + (lo * k - a) * s, oy + (-la - c) * s];
  g.lineJoin = g.lineCap = "round"; g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 7; g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
  g.strokeStyle = "#ffb020"; g.lineWidth = 4; g.stroke();
  const dot = (p, col) => { const [x, y] = P(p); g.fillStyle = col; g.strokeStyle = "#fff"; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.stroke(); };
  dot(pts[0], "#1f9d50"); dot(pts[pts.length - 1], "#d92626");
}
function shareRideImage(r) {
  if (!NATIVE) { toast("Teilen geht in der Android-App"); return "–"; }
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#10151c"); bg.addColorStop(1, "#06080b"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = "#1474ff"; g.fillRect(0, 0, W, 10);
  g.fillStyle = "#fff"; g.font = "700 64px Inter, sans-serif"; g.textAlign = "left"; g.fillText((r.name || "Fahrt").slice(0, 26), 60, 120);
  g.fillStyle = "#9aa6b2"; g.font = "500 34px Inter, sans-serif"; g.fillText(new Date(r.start).toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }), 60, 172);
  g.save(); g.translate(60, 220); g.fillStyle = "#151c25"; g.fillRect(0, 0, W - 120, 640); drawRideTrack(g, W - 120, 640, r.pts || [], { dim: "#9aa6b2" }, 50); g.restore();
  const kp = rideKpis(r);
  kp.forEach(([l, v, u], i) => { const col = i % 4, row = Math.floor(i / 4), x = 60 + col * 245, y = 920 + row * 170;
    g.fillStyle = "#151c25"; g.fillRect(x, y, 225, 150); g.fillStyle = "#9aa6b2"; g.font = "700 24px Inter, sans-serif"; g.fillText(l.toUpperCase(), x + 20, y + 42);
    g.fillStyle = "#fff"; g.font = "700 56px Inter, sans-serif"; g.fillText(v, x + 20, y + 110); const vw = g.measureText(v).width; g.fillStyle = "#9aa6b2"; g.font = "600 26px Inter, sans-serif"; g.fillText(u, x + 28 + vw, y + 110); });
  g.fillStyle = "#5b6472"; g.font = "600 28px Inter, sans-serif"; g.fillText("T7 Nav · Yamaha Ténéré 700", 60, H - 50);
  call("shareFile", `T7-Fahrt-${r.id}.png`, c.toDataURL("image/png"), "image/png", true);
  return "Teilen";
}

// ---------------------------------------------------------------- Modul 18-sturzerkennung.js
// ============================================================  Sturzerkennung mit Notfall-SMS
const CR = { open: false, left: 0, timer: 0, test: false, why: "" };
const sosNumbers = () => (store.get("t7sos", "") || "").trim();
function crashAlarm(why, test, secs) {
  if (CR.open) return; CR.open = true; CR.test = !!test; CR.why = why; CR.left = secs || (test ? 10 : 60);
  if (UI.menu) closeMenu();
  renderCrash(); say(test ? "Test der Sturzerkennung. Taste drücken zum Abbrechen." : secs ? `Notruf in ${secs} Sekunden. Taste drücken zum Abbrechen.` : "Sturz erkannt. Notruf in einer Minute. Beliebige Taste drücken zum Abbrechen.", 3);
  clearInterval(CR.timer);
  CR.timer = setInterval(() => {
    CR.left--; renderCrash();
    if (CR.left > 0 && CR.left % 15 === 0) say(`Notruf in ${CR.left} Sekunden. Taste drücken zum Abbrechen.`, 3);
    if (CR.left <= 0) { clearInterval(CR.timer); crashSend(); }
  }, 1000);
}
function crashCancel() { clearInterval(CR.timer); CR.open = false; renderCrash(); toast(CR.test ? "Test beendet" : "Notruf abgebrochen"); say("Abgebrochen", 2); return "abgebrochen"; }
function crashSend() {
  const nums = sosNumbers(); CR.open = false; renderCrash();
  if (CR.test) { toast(nums ? `Test: SMS wäre jetzt an ${nums} gegangen (nicht gesendet)` : "Test: keine Notfallnummer eingetragen"); say("Test beendet. Es wurde nichts gesendet.", 2); return; }
  if (!nums) { toast("Keine Notfallnummer eingetragen – Setup → Sicherheit"); return; }
  const ok = call("sendSos", nums, `T7 Nav – automatische Notfallnachricht: Möglicher Motorradsturz erkannt (${CR.why}). ${CR.why === "manuell ausgelöst" ? "Vom Fahrer selbst ausgelöst." : "Der Fahrer hat 60 s lang nicht reagiert."}`);
  toast(ok ? "Notruf-SMS gesendet an " + nums : "Notruf-SMS konnte nicht gesendet werden (Berechtigung/Netz?)"); say(ok ? "Notruf gesendet." : "Notruf konnte nicht gesendet werden.", 3);
}
function renderCrash() {
  const el = $("crash");
  if (!CR.open) { el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.innerHTML = `<div class="crbox"><div class="crt">${CR.test ? "TEST · " : ""}Sturz erkannt?</div><div class="crn num">${CR.left}</div><div class="crs">${CR.test ? "Im Test wird nichts gesendet." : `Danach geht eine SMS mit deiner Position an ${esc(sosNumbers() || "– keine Nummer eingetragen –")}.`}</div><button id="crOk">Mir geht's gut – abbrechen</button><div class="crf">Jede Lenkertaste bricht ab · ${esc(CR.why)}</div></div>`;
  $("crOk").onclick = crashCancel;
}
function setSosNumber() {
  const v = prompt("Notfallnummer(n) für die SMS, mehrere mit Komma (z. B. +49 170 1234567)", sosNumbers()); if (v == null) return "–";
  const clean = v.split(/[,;]/).map((x) => x.replace(/[^\d+]/g, "")).filter((x) => x.length >= 6).join(", ");
  store.set("t7sos", clean); toast(clean ? "Notfallnummer gespeichert" : "Notfallnummer gelöscht");
  if (clean && NATIVE && !call("sosHasPermission")) call("sosRequestPermission");
  if (UI.page === "setup") renderSetup(); return "Notfallnummer";
}
function syncCrash() { if (NATIVE) call("setCrashDetect", !!O.crashDetect); }

// Notruf-Weg auf dem iPhone (Web-App darf keine SMS selbst senden): Kurzbefehl, Telegram-Bot oder SMS-App
const sosWay = () => store.get("t7sosway", { mode: "sms" });
const sosWayTxt = () => { if (!WEB) return "Android: SMS direkt"; const w = sosWay(); return w.mode === "shortcut" ? `Kurzbefehl „${w.name || "T7 Notruf"}“` : w.mode === "telegram" ? (w.token && w.chat ? "Telegram (automatisch)" : "Telegram – unvollständig") : "SMS-App (selbst senden)"; };
function setSosWay() {
  if (!WEB) { toast("Die Android-App sendet die SMS selbst – hier ist nichts nötig"); return "–"; }
  const save = (w, msg) => { store.set("t7sosway", w); toast(msg); if (UI.page === "setup") renderSetup(); };
  return openMenu("Notruf-Weg auf dem iPhone", [
    { icon: "⚡", color: "#7b3fe4", label: "Kurzbefehl – SMS ohne Rückfrage", sub: "einmal in der App „Kurzbefehle“ anlegen (Anleitung)", fn: () => openMenu("Kurzbefehl „T7 Notruf“ anlegen", [
      { icon: "1", color: "#455a64", label: "App „Kurzbefehle“ öffnen → ＋ → Aktion „Nachricht senden“", sub: "Empfänger: deine Notfallkontakte" },
      { icon: "2", color: "#455a64", label: "Nachricht = „Kurzbefehl-Eingabe“", sub: "dort kommt der Text mit deiner Position hinein" },
      { icon: "3", color: "#455a64", label: "„Beim Ausführen anzeigen“ ausschalten", sub: "sonst fragt iOS vor dem Senden nach" },
      { icon: "4", color: "#455a64", label: "Kurzbefehl „T7 Notruf“ nennen, einmal testen", sub: "beim ersten Mal „Immer erlauben“ wählen" },
      { icon: "✓", color: "#1f9d50", label: "Fertig – Kurzbefehl verwenden", sub: "die App startet ihn nach dem Countdown", fn: () => { closeMenu(); save({ mode: "shortcut", name: "T7 Notruf" }, "Notruf über Kurzbefehl „T7 Notruf“"); return "Kurzbefehl"; } },
    ], UI.menu) },
    { icon: "✈", color: "#229ed9", label: "Telegram – vollautomatisch", sub: "kostenloser Bot schickt Text + Standort an deine Kontakte", fn: () => {
      closeMenu(); const w = sosWay();
      const token = prompt("Telegram: Bot-Token (von @BotFather, „/newbot“)", w.token || ""); if (!token) return "–";
      const chat = prompt("Chat-ID des Empfängers (Kontakt schreibt dem Bot einmal, ID z. B. über @userinfobot)", w.chat || ""); if (!chat) return "–";
      save({ mode: "telegram", token: token.trim(), chat: chat.trim() }, "Notruf über Telegram gespeichert"); call("sosTest", "T7 Nav: Testnachricht – der Notruf über Telegram ist eingerichtet."); return "Telegram"; } },
    { icon: "✉", color: "#455a64", label: "SMS-App öffnen (selbst senden)", sub: "Text und Position sind schon eingetragen", fn: () => { closeMenu(); save({ mode: "sms" }, "Notruf: SMS-App mit fertigem Text"); return "SMS"; } },
  ]);
}

// ---------------------------------------------------------------- Modul 19-teilen-speicher.js
// ============================================================  Meldungen teilen, Speicher, Ansage-Test
function shareReports() {
  if (!REPORTS.length && !MARKS.length) { toast("Noch keine Gefahrenmeldungen oder Wegpunkte"); return "–"; }
  if (!NATIVE) { toast("Teilen geht in der Android-App"); return "–"; }
  const x = (s) => String(s).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
  const w = REPORTS.map((r) => `<wpt lat="${r.lat.toFixed(6)}" lon="${r.lon.toFixed(6)}"><time>${new Date(r.t).toISOString()}</time><name>${x(RTYPES[r.type] || r.type)}</name><desc>Gemeldet mit T7 Nav</desc><type>Gefahr</type></wpt>`)
    .concat(MARKS.map((m) => `<wpt lat="${m.lat.toFixed(6)}" lon="${m.lon.toFixed(6)}"><name>Wegpunkt ${m.n}</name><type>Wegpunkt</type></wpt>`));
  const gpx = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="T7 Nav" xmlns="http://www.topografix.com/GPX/1/1">\n${w.join("\n")}\n</gpx>\n`;
  call("shareFile", `T7-Meldungen-${new Date().toISOString().slice(0, 10)}.gpx`, gpx, "application/gpx+xml", false);
  return `${REPORTS.length} Meldungen teilen`;
}
const STO = { seq: 0 };
function openStorage() { if (!NATIVE) { toast("Geht in der Android-App"); return "–"; } STO.seq++; call("storageInfo", STO.seq); toast("Ermittle Speicher …"); return "Speicher"; }
function onStorage(j) {
  if (j.seq !== STO.seq) return;
  const clear = (kind, label) => openMenu(`${label} löschen?`, [{ icon: "✓", color: "#c62828", label: "Ja, löschen", sub: "wird bei Bedarf neu geladen (braucht Internet)", fn: () => { const ok = call("clearCache", kind); toast(ok ? label + " gelöscht" : "Löschen fehlgeschlagen"); closeMenu(); return openStorage(); } }, { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => menuBack() }], UI.menu);
  openMenu(`Daten & Speicher · ${mb(j.tiles + j.poi + j.rides + j.gpx + j.tracks)}`, [
    { icon: "▦", color: "#455a64", label: `Kartenkacheln · ${mb(j.tiles)}`, sub: "Zwischenspeicher der Karten · antippen zum Leeren", fn: () => clear("tiles", "Kartenkacheln") },
    { icon: "π", color: "#8d6e3f", label: `POI-Daten · ${mb(j.poi)}`, sub: "OpenStreetMap-POIs (30 Tage) · antippen zum Leeren", fn: () => clear("poi", "POI-Daten") },
    { icon: "≋", color: "#00897b", label: `GPX-Bibliothek · ${mb(j.gpx)}`, sub: "importierte Tracks · verwalten in der Bibliothek", fn: () => { closeMenu(); return openLibrary(); } },
    { icon: "◉", color: "#d92626", label: `Eigene Aufnahmen · ${mb(j.tracks)}`, sub: "aufgezeichnete GPX-Tracks", fn: () => { closeMenu(); return openLibrary(); } },
    { icon: "☰", color: "#1474ff", label: `Fahrtenbuch · ${mb(j.rides)}`, sub: "gespeicherte Fahrten", fn: () => { closeMenu(); return openRides(); } },
  ]);
}
function voiceTest() { const was = O.voice; if (!was) toast("Sprachansagen sind aus – Test trotzdem"); O.voice = true; say("Test. In dreihundert Metern rechts abbiegen.", 3); O.voice = was; toast("Ansage-Test läuft"); return "Ansage-Test"; }

// ---------------------------------------------------------------- Modul 20-protokoll-sicherung.js
// ============================================================  Fehlerprotokoll & Sicherung
window.addEventListener("error", (e) => { (window.__t7errs = window.__t7errs || []).push(String(e.message)); });
window.addEventListener("unhandledrejection", (e) => { const r = e.reason; (window.__t7errs = window.__t7errs || []).push("Promise: " + r); console.error("Promise abgelehnt: " + (r && r.stack || r)); });
function logSummary() { if (!NATIVE) return "–"; try { const j = JSON.parse(call("logInfo")); return j.lines ? `${j.lines} Einträge` : "leer"; } catch { return "–"; } }
function openLog() {
  if (!NATIVE) { toast("Geht in der Android-App"); return "–"; }
  return openMenu(`Fehlerprotokoll · ${logSummary()}`, [
    { icon: "↗", color: "#1474ff", label: "Protokoll teilen", sub: "als Textdatei, z. B. per Mail oder Messenger", fn: () => { closeMenu(); call("logShare"); return "teilen"; } },
    { icon: "✕", color: "#c62828", label: "Protokoll löschen", fn: () => { closeMenu(); toast(call("logClear") ? "Protokoll gelöscht" : "Protokoll war leer"); if (UI.page === "setup") renderSetup(); return "gelöscht"; } },
    { icon: "←", color: "#5b6472", label: "Zurück", fn: () => closeMenu() }]);
}
function backupExport() {
  if (!NATIVE) { toast("Geht in der Android-App"); return "–"; }
  const local = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("t7")) local[k] = localStorage.getItem(k); }
  call("backupExport", JSON.stringify(local)); toast("Sicherung wird erstellt …"); return "Sicherung";
}
function backupRestore() { if (!NATIVE) { toast("Geht in der Android-App"); return "–"; } call("backupPick"); return "Sicherung wählen"; }
function onBackupPicked(info) {
  openMenu("Sicherung einspielen?", [
    { icon: "✓", color: "#c62828", label: "Ja, einspielen und neu starten", sub: `vom ${info.created} (Version ${info.version}) · ${info.keys} Einstellungsblöcke, ${info.rides} Fahrten · ersetzt die aktuellen Einstellungen`, fn: () => {
      closeMenu(); let local = {}; try { local = JSON.parse(call("backupApply") || "{}"); } catch {}
      for (const k of Object.keys(localStorage)) if (k.startsWith("t7")) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(local)) if (k.startsWith("t7") && typeof v === "string") localStorage.setItem(k, v);
      toast("Sicherung eingespielt – starte neu …"); setTimeout(() => location.reload(), 800); return "eingespielt"; } },
    { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]);
}

// ---------------------------------------------------------------- Modul 21-wischgesten.js
// ============================================================  Wischgesten (Handschuhe): links/rechts wischen = Seite wechseln
{ let sw = null; const pages = document.querySelector(".pages");
  pages.addEventListener("pointerdown", (e) => { sw = (UI.page === "karte" || e.target.closest("canvas#mapC, .mapwrap, input, .libtabs, .rpchips")) ? null : { x: e.clientX, y: e.clientY, t: now() }; }, true);
  pages.addEventListener("pointerup", (e) => { if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y, dt = now() - sw.t; sw = null;
    if (Math.abs(dx) > Math.max(110, innerWidth * .12) && Math.abs(dy) < Math.abs(dx) * .5 && dt < 700 && !UI.menu && !SH.open && !PS.open && !RP.open) goPage(dx < 0 ? 1 : -1); }, true);
}

// ---------------------------------------------------------------- Modul 22-wetter-regen-radar.js
// ============================================================  Wetter, Regen entlang der Route, Regenradar, Sonne, Höhenprofil, Tankplan
// Daten: Open-Meteo (Wetter/Höhe, frei, ohne Konto), RainViewer (Radar, frei mit Quellenangabe)
const JSONCB = {}; let jsonSeq = 0;
function getJson(url) {
  if (NATIVE) return new Promise((res) => { const id = ++jsonSeq; JSONCB[id] = res; call("getJson", url, id); setTimeout(() => { if (JSONCB[id]) { delete JSONCB[id]; res(null); } }, 30000); });
  return fetch(url).then((r) => r.ok ? r.json() : null).catch(() => null);
}
// Open-Meteo ist kostenlos mit Kontingent: bei „429 zu viele Anfragen“ 15 min Pause für alle Open-Meteo-Abfragen
let OM_BLOCK = 0;
const omOk = () => now() > OM_BLOCK;
function omBlocked(why) { OM_BLOCK = now() + 15 * 60000; console.log("Open-Meteo pausiert 15 min: " + why); }
function onJson(id, data) { const f = JSONCB[id]; if (!f) return; delete JSONCB[id]; if (data && data.__error === 429) { omBlocked("429"); data = null; } f(data); }
const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

// ---- Sonnenauf- und -untergang (Rechnung nach NOAA/suncalc, offline)
function sunTimes(date, lat, lon) {
  const dayMs = 864e5, J1970 = 2440588, J2000 = 2451545, e = RAD * 23.4397, J0 = 0.0009;
  const d = date.valueOf() / dayMs - 0.5 + J1970 - J2000, lw = RAD * -lon, phi = RAD * lat;
  const n = Math.round(d - J0 - lw / (2 * Math.PI)), ds = J0 + lw / (2 * Math.PI) + n;
  const M = RAD * (357.5291 + 0.98560028 * ds);
  const L = M + RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + RAD * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const cosw = (Math.sin(-0.833 * RAD) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (cosw < -1 || cosw > 1) return null;   // Polartag/-nacht
  const w = Math.acos(cosw), Jset = J2000 + (J0 + (w + lw) / (2 * Math.PI) + n) + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const fromJ = (j) => new Date((j + 0.5 - J1970) * dayMs);
  return { rise: fromJ(Jnoon - (Jset - Jnoon)), set: fromJ(Jset) };
}
function sunNow() { const p = posLL() || (P0 ? [P0.lat, P0.lon] : null); return p ? sunTimes(new Date(), p[0], p[1]) : null; }

// ---- Wetter am Standort
const WX = { data: null, t: -1e9, lat: null, lon: null, busy: false };
const WMO = (c) => c == null ? "" : c === 0 ? "☀️" : c <= 2 ? "🌤️" : c === 3 ? "☁️" : c <= 48 ? "🌫️" : c <= 57 ? "🌦️" : c <= 67 ? "🌧️" : c <= 77 ? "🌨️" : c <= 82 ? "🌦️" : c <= 86 ? "🌨️" : "⛈️";
const WMOTXT = (c) => c == null ? "" : c === 0 ? "klar" : c <= 3 ? "bewölkt" : c <= 48 ? "Nebel" : c <= 57 ? "Niesel" : c <= 67 ? "Regen" : c <= 77 ? "Schnee" : c <= 82 ? "Schauer" : c <= 86 ? "Schneeschauer" : "Gewitter";
function wxTick() {
  const p = posLL(); if (!p || WX.busy || !omOk()) return;
  const moved = WX.lat == null ? 1e9 : distLL(p[0], p[1], WX.lat, WX.lon);
  if (now() - WX.t < 20 * 60000 && moved < 15000) return;
  if (now() - WX.t < 60000) return;
  WX.busy = true; WX.t = now();
  getJson(`https://api.open-meteo.com/v1/forecast?latitude=${p[0].toFixed(3)}&longitude=${p[1].toFixed(3)}&current=temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_gusts_10m&daily=sunrise,sunset&timezone=auto&timeformat=unixtime&forecast_days=2`)
    .then((j) => { WX.busy = false; if (!j || !j.current) { WX.t = now() - 18 * 60000; return; } WX.data = j; WX.lat = p[0]; WX.lon = p[1]; });
}
function distLL(a, b, c, d) { const x = (d - b) * RAD * Math.cos((a + c) / 2 * RAD), y = (c - a) * RAD; return Math.hypot(x, y) * 6371000; }
function wxSoon() {   // nächste 3 Stunden am Standort
  const j = WX.data; if (!j || !j.hourly) return null;
  const t0 = Date.now() / 1000, H = j.hourly; let best = null;
  for (let i = 0; i < H.time.length; i++) { const dt = H.time[i] - t0; if (dt < -1800 || dt > 3 * 3600) continue; const pr = H.precipitation_probability[i] || 0, mm = H.precipitation[i] || 0; if ((pr >= 60 || mm >= .5) && (!best || H.time[i] < best.t)) best = { t: H.time[i], pr, mm, code: H.weather_code[i] }; }
  return best;
}

// ---- Regen entlang der Route (Wettervorhersage für die Punkte, an denen ich zur jeweiligen Zeit bin)
const RAIN = { along: [], t: -1e9, route: null, d0: null, busy: false };
function rainTick() {
  if (!R || S.dist == null || RAIN.busy || !(gpsLive() || SAVE.demo) || !omOk()) return;
  // neue Route (z. B. Neuberechnung): vorhandene Regenpunkte auf die neue Route übertragen statt sofort neu zu fragen
  if (RAIN.route && RAIN.route !== R && RAIN.along.length) {
    const kept = [];
    for (const p of RAIN.along) { const [x, y] = toXY(p.lat, p.lon); const n = routeNearestLoc(x, y); if (n.off < 1500) kept.push({ ...p, d: n.d, x: R.pts[n.i].x, y: R.pts[n.i].y }); }
    RAIN.along = kept; RAIN.route = R;
  }
  const fresh = RAIN.route === R && now() - RAIN.t < 10 * 60000 && Math.abs(S.dist - (RAIN.d0 || 0)) < 15000;
  if (fresh || now() - RAIN.t < 5 * 60000) return;   // höchstens alle 5 min (18 Orte zählen bei Open-Meteo als 18 Abfragen)
  const end = Math.min(R.L, S.dist + 200000), span = end - S.dist; if (span < 3000) { RAIN.along = []; return; }
  const step = Math.max(6000, span / 18), avg = Math.max(35, ST.moving > 600 ? ST.dist / (ST.moving / 3600) : 55);
  const pts = [];
  for (let d = S.dist + Math.min(2000, step / 2); d <= end; d += step) { const q = routeAt(d); if (!q) continue; const [la, lo] = toLL(q.x, q.y); pts.push({ d, lat: la, lon: lo, eta: NAV ? navMin(d - S.dist) : (d - S.dist) / 1000 / avg * 60 }); }
  if (!pts.length) return;
  RAIN.busy = true; RAIN.t = now(); const route = R, d0 = S.dist;
  getJson(`https://api.open-meteo.com/v1/forecast?latitude=${pts.map((p) => p.lat.toFixed(3)).join(",")}&longitude=${pts.map((p) => p.lon.toFixed(3)).join(",")}&minutely_15=precipitation&hourly=precipitation_probability,weather_code&forecast_minutely_15=64&forecast_hours=16&timezone=GMT&timeformat=unixtime`)
    .then((j) => {
      RAIN.busy = false; if (!j) { RAIN.t = now() - 8 * 60000; return; }
      const arr = Array.isArray(j) ? j : [j]; const t0 = Date.now() / 1000;
      RAIN.along = pts.map((p, i) => {
        const r = arr[i]; if (!r) return null; const tt = t0 + p.eta * 60;
        let mm = 0, pr = 0, code = 0;
        if (r.minutely_15) { const T = r.minutely_15.time; let k = 0, bd = 1e12; for (let m = 0; m < T.length; m++) { const dd = Math.abs(T[m] - tt); if (dd < bd) { bd = dd; k = m; } } if (bd < 1800) mm = (r.minutely_15.precipitation[k] || 0) * 4; }
        if (r.hourly) { const T = r.hourly.time; let k = 0, bd = 1e12; for (let m = 0; m < T.length; m++) { const dd = Math.abs(T[m] - tt); if (dd < bd) { bd = dd; k = m; } } pr = r.hourly.precipitation_probability[k] || 0; code = r.hourly.weather_code[k] || 0; }
        return { ...p, mmh: mm, pr, code, wet: mm >= .4 || (pr >= 65 && code >= 51) || code >= 95, at: new Date(tt * 1000) };
      }).filter(Boolean);
      RAIN.route = route; RAIN.d0 = d0;
      for (const p of RAIN.along) { const q = routeAt(p.d); if (q) { p.x = q.x; p.y = q.y; } }
    });
}
function rainAhead() {
  if (!RAIN.along.length || RAIN.route !== R || S.dist == null) return null;
  for (const p of RAIN.along) if (p.wet && p.d > S.dist - 1000) { let last = p; for (const q of RAIN.along) if (q.d > p.d && q.wet) last = q; else if (q.d > p.d) break; return { p, ds: Math.max(0, p.d - S.dist), len: last.d - p.d + 6000 }; }
  return null;
}
const rainTxt = (mmh) => mmh >= 4 ? "Starkregen" : mmh >= 1.5 ? "Regen" : mmh >= .4 ? "leichter Regen" : "Schauer möglich";

// ---- Regenradar (RainViewer) als Kartenebene
const RADAR = { host: "", frame: null, t: -1e9, busy: false, tiles: new Map() };
const RADAR_MAXZ = 7;   // frei verfügbare Auflösung; feiner wird hochskaliert
function radarTick(force) {
  if (!O.radar || RADAR.busy || (!force && now() - RADAR.t < 5 * 60000)) return;
  RADAR.busy = true; RADAR.t = now();
  getJson("https://api.rainviewer.com/public/weather-maps.json").then((j) => {
    RADAR.busy = false;
    if (!j || !j.radar) { RADAR.t = now() - 4 * 60000; if (force) toast("Regenradar nicht erreichbar"); return; }
    const fr = (j.radar.nowcast && j.radar.nowcast.length ? null : null) || j.radar.past[j.radar.past.length - 1];
    if (!RADAR.frame || RADAR.frame.time !== fr.time) RADAR.tiles.clear();
    RADAR.host = j.host; RADAR.frame = fr;
    if (force) toast(`Regenradar · Stand ${hhmm(new Date(fr.time * 1000))} (RainViewer)`);
  });
}
function radarTile(z, x, y) {
  const k = `${z}/${x}/${y}`; let t = RADAR.tiles.get(k);
  if (!t) { t = { img: new Image(), ok: false }; t.img.onload = () => t.ok = true; t.img.src = `${RADAR.host}${RADAR.frame.path}/256/${z}/${x}/${y}/2/1_1.png`; RADAR.tiles.set(k, t); if (RADAR.tiles.size > 80) { const old = RADAR.tiles.keys().next().value; const o = RADAR.tiles.get(old); RADAR.tiles.delete(old); o.img.removeAttribute("src"); } }
  return t;
}
function drawRadar(g, todo, zt, n, toXYf) {
  if (!O.radar || !RADAR.frame) return;
  const zr = Math.min(zt, RADAR_MAXZ), f = 1 << (zt - zr), nr = 1 << zr, seen = new Set();
  g.globalAlpha = .62;
  for (const [, tx, ty] of todo) {
    const rxw = Math.floor(tx / f), ry = Math.floor(ty / f), key = rxw + "/" + ry; if (seen.has(key)) continue; seen.add(key);
    const t = radarTile(zr, ((rxw % nr) + nr) % nr, ry); if (!t.ok) continue;
    const [x1, y1] = toXYf(t2lat(ry, nr), t2lon(rxw, nr)), [x2, y2] = toXYf(t2lat(ry + 1, nr), t2lon(rxw + 1, nr));
    g.drawImage(t.img, x1, y1, x2 - x1, y2 - y1);
  }
  g.globalAlpha = 1;
}
function toggleRadar() { O.radar = !O.radar; saveOpts(); if (O.radar) radarTick(true); else toast("Regenradar aus"); return O.radar ? "Regenradar an" : "Regenradar aus"; }

// ---------------------------------------------------------------- Modul 23-hoehenprofil-tankplan.js
// ---- Höhenprofil der Route
// Höhen werden pro ~100-m-Rasterpunkt gemerkt: nach einer Neuberechnung (oder auf bekannten Strecken) ist das Profil sofort da,
// es werden nur noch fehlende Punkte nachgefragt.
const ELEV = { route: null, seq: 0, busy: false, t: -1e9 };
const ELEVC = new Map();
const ekey = (la, lo) => la.toFixed(3) + "," + lo.toFixed(3);
function elevTick() {
  if (!R || ELEV.route === R || ELEV.busy) return;
  const N = clamp(Math.ceil(R.L / 150), 20, 300), smp = [];
  for (let i = 0; i < N; i++) { const d = R.L * i / (N - 1), q = routeAt(d); if (!q) continue; const [a, b] = toLL(q.x, q.y); smp.push({ d, la: a, lo: b, k: ekey(a, b) }); }
  const miss = smp.filter((p) => !ELEVC.has(p.k));
  if (!miss.length) { setProfile(R, smp.map((p) => ({ d: p.d, e: ELEVC.get(p.k) }))); return; }
  if (!NATIVE || ELEV.busy || now() - ELEV.t < 120000 || !omOk()) return;   // höchstens alle 2 min nachfragen
  ELEV.busy = true; ELEV.t = now(); ELEV.seq++; ELEV.pending = miss;
  call("elevation", miss.map((p) => p.la.toFixed(4)).join(","), miss.map((p) => p.lo.toFixed(4)).join(","), ELEV.seq);
}
function onElevation(j) {
  if (j.seq !== ELEV.seq) return; ELEV.busy = false;
  if (j.error && /429/.test(j.error)) omBlocked("Höhen 429");
  const miss = ELEV.pending; if (!miss || j.error || !j.ele) return;
  miss.forEach((p, i) => { const e = j.ele[i]; if (isFinite(e)) ELEVC.set(p.k, e); else ELEVC.set(p.k, NaN); });
  while (ELEVC.size > 30000) ELEVC.delete(ELEVC.keys().next().value);
  ELEV.t = now() - 120000; elevTick();   // Profil sofort aus dem Speicher bauen (ohne neue Anfrage, alles ist jetzt im Speicher)
}
function setProfile(route, raw) {
  ELEV.route = route;
  const prof = raw.filter((p) => isFinite(p.e));
  // leicht glätten (Höhenmodell rauscht), dann Summen
  for (let i = 1; i < prof.length - 1; i++) prof[i].es = (prof[i - 1].e + prof[i].e * 2 + prof[i + 1].e) / 4;
  if (prof.length) { prof[0].es = prof[0].e; prof[prof.length - 1].es = prof[prof.length - 1].e; }
  route.prof = prof;
  let up = 0, dn = 0; for (let i = 1; i < prof.length; i++) { const de = prof[i].es - prof[i - 1].es; if (de > 0) up += de; else dn -= de; }
  route.up = up; route.dn = dn;
}
function climbLeft() { if (!R || !R.prof || S.dist == null) return null; let up = 0; const p = R.prof; for (let i = 1; i < p.length; i++) if (p[i].d > S.dist) { const de = p[i].es - p[i - 1].es; if (de > 0) up += de; } return up; }
function eleAt(d) { const p = R && R.prof; if (!p || !p.length) return NaN; let lo = 0, hi = p.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m].d < d) lo = m; else hi = m; } const a = p[lo], b = p[hi], f = b.d > a.d ? clamp((d - a.d) / (b.d - a.d), 0, 1) : 0; return a.es + (b.es - a.es) * f; }
function drawProfile(c) {
  if (!c) return;
  const { g, w, h } = ctx2(c), T = TC, p = R && R.prof;
  if (!p || p.length < 2) { g.fillStyle = T.dim; g.font = "600 12px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(R ? (NATIVE ? "Höhenprofil wird geladen …" : "Höhenprofil nur in der App") : "Keine Route", w / 2, h / 2); return; }
  let mn = 1e9, mx = -1e9; for (const q of p) { mn = Math.min(mn, q.es); mx = Math.max(mx, q.es); }
  if (mx - mn < 50) { const m = (mx + mn) / 2; mn = m - 25; mx = m + 25; }
  const L = p[p.length - 1].d, X = (d) => 2 + (w - 4) * d / L, Y = (e) => h - 14 - (h - 22) * (e - mn) / (mx - mn);
  const cur = S.dist == null ? 0 : clamp(S.dist, 0, L);
  const path = () => { g.beginPath(); g.moveTo(X(0), h - 14); for (const q of p) g.lineTo(X(q.d), Y(q.es)); g.lineTo(X(L), h - 14); g.closePath(); };
  g.save(); path(); g.clip();
  g.fillStyle = T.tile2; g.fillRect(0, 0, X(cur), h);
  g.fillStyle = T.acc; g.globalAlpha = .35; g.fillRect(X(cur), 0, w, h); g.globalAlpha = 1;
  // Regenabschnitte blau hinterlegen
  if (RAIN.route === R) for (const r of RAIN.along) if (r.wet) { g.fillStyle = "rgba(30,136,229,.55)"; g.fillRect(X(r.d - 3000), 0, X(r.d + 3000) - X(r.d - 3000), h); }
  g.restore();
  g.strokeStyle = T.acc; g.lineWidth = 1.6; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q.d), Y(q.es)) : g.moveTo(X(q.d), Y(q.es))); g.stroke();
  if (S.dist != null) { const x = X(cur), y = Y(eleAt(cur)); g.strokeStyle = T.fg; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h - 14); g.stroke(); g.fillStyle = T.warn; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  g.fillStyle = T.dim; g.font = "600 10px Inter, sans-serif"; g.textBaseline = "alphabetic";
  g.textAlign = "left"; g.fillText(`${de(mn)}–${de(mx)} m`, 3, h - 2);
  g.textAlign = "right"; g.fillText(`↑ ${de(R.up || 0)} m  ↓ ${de(R.dn || 0)} m · ${fmtDist(L)}`, w - 3, h - 2);
}

// ---- Höchster Punkt voraus (aus dem Höhenprofil) + geschätzte Temperatur dort (−0,65 °C je 100 m)
function summitAhead() {
  const p = R && R.prof; if (!p || p.length < 3 || S.dist == null || S.off > 300) return null;
  let best = null;
  for (const q of p) { if (q.d <= S.dist || q.d > S.dist + 30000) continue; if (!best || q.es > best.es) best = q; }
  if (!best) return null;
  const here = gpsLive() && !isNaN(S.gps.alt) ? S.gps.alt : eleAt(S.dist);
  if (isNaN(here) || best.es - here < 150) return null;   // nur echte Anstiege
  const tHere = obdLive() && !isNaN(S.obd.air) ? S.obd.air : WX.data && WX.data.current ? WX.data.current.temperature_2m : NaN;
  const tTop = isNaN(tHere) ? NaN : tHere - .65 * (best.es - here) / 100;
  return { d: best.d, ds: best.d - S.dist, e: best.es, climb: best.es - here, tTop };
}

// ---- Tankplan: reicht der Sprit bis zur nächsten Tankstelle auf der Route?
function fuelPlan() {
  if (!R || S.dist == null) return null;
  const rk = rangeKm() * 1000 * .9, left = R.L - S.dist;
  if (left < rk) return null;   // reicht bis zum Ziel
  const fuels = POIS.concat(WPTS).filter((q) => q.cat === "fuel" && q.d != null && q.off < 2500 && q.d > S.dist + 200).sort((a, b) => a.d - b.d);
  const reach = fuels.filter((q) => q.d - S.dist < rk);
  if (!reach.length) return { none: true, rk };
  const last = reach[reach.length - 1], next = fuels.find((q) => q.d - S.dist >= rk);
  return { last, ds: last.d - S.dist, gap: next ? next.d - last.d : left - (last.d - S.dist), rk };
}

// ---------------------------------------------------------------- Modul 24-zusatzwarnungen.js
// ---- Warnungen aus diesem Modul (werden in computeWarnings eingehängt)
// Blitzer (fest installiert, Daten aus OpenStreetMap): voraus auf der Route oder – ohne Route – im Fahrtrichtungskegel
function cameraAhead() {
  if ((O.camWarn || "aus") !== "warnen" || !P0 || !(gpsLive() || SAVE.demo)) return null;
  let best = null;
  if (R && S.dist != null && S.off < 150) for (const q of POIS) { if (q.cat !== "camera" || q.off > 60 || q.d == null) continue; const ds = q.d - S.dist; if (ds > -20 && ds < 800 && (!best || ds < best.ds)) best = { q, ds: Math.max(0, ds) }; }
  if (best) return best;
  for (const q of NEAR.concat(R ? [] : POIS)) {
    if (q.cat !== "camera") continue; if (q.x == null) { const [x, y] = toXY(q.lat, q.lon); q.x = x; q.y = y; }
    const dd = Math.hypot(q.x - S.x, q.y - S.y); if (dd > 600) continue;
    let rel = Math.atan2(q.y - S.y, q.x - S.x) - S.h; while (rel > Math.PI) rel -= 2 * Math.PI; while (rel < -Math.PI) rel += 2 * Math.PI;
    if (Math.abs(rel) < .5 && (!best || dd < best.ds)) best = { q, ds: dd };
  }
  return best;
}
function extraWarnings(w) {
  voltWarnings(w);
  const cam = cameraAhead();
  if (cam) { const q = cam.q, lim = (q.info.match(/(\d+) km\/h/) || [])[1], key = "cam" + q.lat.toFixed(4) + q.lon.toFixed(4);
    w.push({ id: key, lvl: "red", t: `Blitzer ${cam.ds < 40 ? "hier" : "in " + fmtDist(Math.round(cam.ds / 10) * 10)}${lim ? " · " + lim + " km/h" : ""}`, s: q.name !== "Blitzer" ? q.name : "fest installiert (OpenStreetMap)", v: `Blitzer in ${Math.max(50, Math.round(cam.ds / 50) * 50)} Metern${lim ? ", " + lim : ""}` }); }
  const ac = accessAhead();
  if (ac && ac.ds < 2000) { const a = ac.a; w.push({ id: "acc" + Math.round(a.d0 / 100), lvl: "amber", t: `Fahrverbot ${ac.ds < 30 ? "hier" : "in " + fmtDist(ac.ds)}`, s: `${HWNAME[a.hw] || a.hw || "Weg"}${a.name ? " „" + a.name + "“" : ""} · OSM: ${a.why} · Strecke prüfen`, v: `Achtung, laut Karte Fahrverbot ${ac.ds < 30 ? "hier" : "in " + Math.max(100, Math.round(ac.ds / 100) * 100) + " Metern"}` }); }
  const su = summitAhead();
  if (su && su.ds < 15000) {
    const key = "summit" + Math.round(su.d / 1000), cold = !isNaN(su.tTop) && su.tTop < 3;
    w.push({ id: key, lvl: cold ? "amber" : "blue", t: cold ? `Glättegefahr oben: ca. ${de(su.tTop)} °C auf ${de(su.e)} m` : `Höchster Punkt ${de(su.e)} m in ${fmtDist(su.ds)}`,
      s: `noch ↑ ${de(su.climb)} m${isNaN(su.tTop) ? "" : ` · oben ca. ${de(su.tTop)} °C`}${cold ? ` · in ${fmtDist(su.ds)}` : ""}`,
      v: cold ? `Achtung, oben wird es kalt, etwa ${Math.round(su.tTop)} Grad, Glättegefahr` : `Höchster Punkt ${Math.round(su.e)} Meter in ${Math.round(su.ds / 1000)} Kilometern` });
  }
  const lim = limitNow(), sp = dispSpeed().v;
  if (O.limitWarn !== false && lim && !isNaN(sp) && sp > lim + 7) { S.overSince = S.overSince || now(); if (now() - S.overSince > 3000) w.push({ id: "lim" + lim, lvl: "red", t: `Tempo ${Math.round(sp)} bei Limit ${lim}`, s: "Tempolimit aus OpenStreetMap", v: `Achtung, Tempolimit ${lim}` }); } else S.overSince = 0;
  const sa = surfaceAhead();
  if (sa) w.push({ id: "surf" + Math.round(sa.g.d0 / 100), lvl: "blue", t: `${cap1(UNPAVED[sa.g.sf])} in ${fmtDist(sa.ds)}`, s: `etwa ${fmtDist(sa.g.d1 - sa.g.d0)} lang · Belag aus OpenStreetMap`, v: `${cap1(UNPAVED[sa.g.sf])} in ${Math.max(100, Math.round(sa.ds / 100) * 100)} Metern` });
  const ra = rainAhead();
  if (ra && ra.ds < 60000) { const p = ra.p; w.push({ id: "rain" + Math.round(p.d / 5000), lvl: p.mmh >= 2 || p.code >= 95 ? "amber" : "blue", t: `${p.code >= 95 ? "Gewitter" : cap1(rainTxt(p.mmh))} in ${fmtDist(ra.ds)}`, s: `auf der Route · ca. ${hhmm(p.at)} · ${p.mmh >= .1 ? de(p.mmh, 1) + " mm/h · " : ""}${p.pr} % · etwa ${fmtDist(ra.len)} lang`, v: `Achtung, ${p.code >= 95 ? "Gewitter" : rainTxt(p.mmh)} in ${Math.round(ra.ds / 1000)} Kilometern` }); }
  else if (!R && WX.data) { const s = wxSoon(); const cur = WX.data.current; if (s && !(cur && cur.precipitation > .2)) w.push({ id: "wxsoon" + s.t, lvl: "blue", t: `${WMOTXT(s.code) === "Gewitter" ? "Gewitter" : "Regen"} erwartet ab ${hhmm(new Date(s.t * 1000))}`, s: `hier · ${s.pr} % · ${de(s.mm, 1)} mm`, v: `Regen erwartet ab ${new Date(s.t * 1000).getHours()} Uhr` }); }
  if (WX.data && WX.data.current && WX.data.current.wind_gusts_10m >= 60) w.push({ id: "gust", lvl: "amber", t: `Sturmböen bis ${Math.round(WX.data.current.wind_gusts_10m)} km/h`, s: "Seitenwind auf Brücken und Pässen", v: "Achtung, Sturmböen" });
  const sun = sunNow();
  if (sun && gpsLive()) { const m = (sun.set - Date.now()) / 60000; if (m > 0 && m < 45) w.push({ id: "sunset", lvl: "blue", t: `Sonnenuntergang in ${Math.round(m)} min`, s: `um ${hhmm(sun.set)} · Licht prüfen, Wild auf der Straße`, v: `Sonnenuntergang in ${Math.round(m)} Minuten` }); }
  const fp = fuelPlan();
  if (fp && fp.none && rangeKm() < 120 && POIS.length > 0) w.push({ id: "fuelnone", lvl: "amber", t: "Keine Tankstelle in Reichweite", s: `auf der Route · Reichweite ${de(rangeKm())} km`, v: "Achtung, keine Tankstelle in Reichweite auf der Route" });
  else if (fp && fp.last && fp.ds < 20000 && fp.gap > fp.rk * .5) w.push({ id: "fuellast" + fp.last.name, lvl: "amber", t: `Letzte Tankstelle in Reichweite: ${fmtDist(fp.ds)}`, s: `${fp.last.name} · danach ${fmtDist(fp.gap)} ohne Tankstelle`, v: `Letzte Tankstelle in Reichweite in ${Math.round(fp.ds / 100) / 10} Kilometern. ${fp.last.name}` });
}
function extraTick() { wxTick(); rainTick(); radarTick(false); elevTick(); }
const wxChip = () => { const c = WX.data && WX.data.current; if (!c) return ""; const ra = rainAhead(); const sun = sunNow(); const m = sun ? (sun.set - Date.now()) / 60000 : -1; return `${WMO(c.weather_code)} ${Math.round(c.temperature_2m)}°` + (ra ? ` · 🌧 ${fmtDist(ra.ds)}` : "") + (m > 0 && m < 120 ? ` · 🌇 ${hhmm(sun.set)}` : ""); };

// ---------------------------------------------------------------- Modul 25-seiten-home-roadbook.js
const PAGES = ["home", "karte", "road", "car", "stats", "lib", "setup"];
const PNAME = { home: "Home", karte: "Karte", road: "Roadbook", car: "Fahrzeug", stats: "Statistik", lib: "Bibliothek", setup: "Setup" };
function goPage(x) {
  if (typeof x === "number") { const i = PAGES.indexOf(UI.page) + x; x = PAGES[(i + PAGES.length) % PAGES.length]; }
  UI.page = x;
  if (x !== "karte" && UI.poi) closePoi();
  PAGES.forEach((p) => $("p-" + p).classList.toggle("on", p === x));
  document.querySelectorAll(".rail button").forEach((b) => b.classList.toggle("on", b.dataset.page === x));
  $("stPage").textContent = PNAME[x];
  if (x === "home") buildHome();
  if (x === "karte") buildCards();
  if (x === "road") UI.rbKey = "";
  if (x === "car") renderDtc();
  if (x === "setup") renderSetup();
  if (x === "lib") openLibrary();
  if (x === "stats") requestAnimationFrame(() => drawStats());
  return "Seite: " + PNAME[x];
}
document.querySelectorAll(".rail button").forEach((b) => b.addEventListener("click", () => goPage(b.dataset.page)));
$("indRec").addEventListener("click", () => toggleRec());

const ROWS = {
  tacho: { label: "Tacho", w: 1.55, html: () => `<div class="r-tacho"><div class="t-speed" data-s-bind="speed"><span class="num" data-bind="speed">--</span><span data-bind="speedSrc">KM/H</span></div><div class="t-gear" data-s-bind="gear"><small>GANG</small><span class="num" data-bind="gear">-</span></div><div class="t-rpm"><div class="rt"><span>U/min</span><b data-bind="rpmTxt">--</b></div><div class="segs"></div><div class="rt"><span>0</span><span>2</span><span>4</span><span>6</span><span>8</span><span>10</span></div></div></div>` },
  pois: { label: "POIs voraus", w: 1, html: () => `<div class="grid4">${["fuel", "table", "water", "food"].map((c) => `<div class="pchip"><i style="background:${CAT[c].color}">${iconSvg(c)}</i><div><div class="lbl">${CAT[c].label}</div><div class="num" data-bind="poi_${c}">--</div></div></div>`).join("")}</div>` },
  trip: { label: "Trip", w: 1, html: () => `<div class="grid4"><div class="cell"><div class="lbl">Trip A</div><div class="num"><span data-bind="tripA">--</span><span class="unit">km</span></div></div><div class="cell"><div class="lbl">Fahrzeit</div><div class="num" data-bind="ride">--</div></div><div class="cell"><div class="lbl">Schnitt</div><div class="num"><span data-bind="avg">--</span><span class="unit">km/h</span></div></div><div class="cell"><div class="lbl">Reichweite</div><div class="num" data-s-bind="fuel"><span data-bind="range">--</span><span class="unit">km</span></div></div></div>` },
  kurve: { label: "Nächste Kurve", w: 1.2, html: () => `<div class="r-curve"><canvas class="tulipNext"></canvas><div style="min-width:0"><div class="cd" data-bind="curveDir">--</div><div class="num" data-bind="curveDist">--</div><div class="ca" data-bind="curveAfter"></div></div></div>` },
  fahrzeug: { label: "Fahrzeug", w: 1, html: () => `<div class="grid4"><div class="cell"><div class="lbl">Motor</div><div class="num" data-s-bind="cool"><span data-bind="coolNum">--</span><span class="unit">°C</span></div></div><div class="cell"><div class="lbl">Spannung</div><div class="num"><span data-bind="voltNum">--</span><span class="unit">V</span></div></div><div class="cell"><div class="lbl">Luft</div><div class="num" data-s-bind="air"><span data-bind="airNum">--</span><span class="unit">°C</span></div></div><div class="cell"><div class="lbl">Tank</div><div class="num" data-s-bind="fuel"><span data-bind="fuelL">--</span><span class="unit">l</span></div></div></div>` },
  kompass: { label: "Kompass", w: 1, html: () => `<div class="r-comp"><canvas class="ribbonC"></canvas><div><div class="lbl">Kurs</div><div class="num" style="font-size:6cqh" data-bind="capDeg">--</div></div><div><div class="lbl">Höhe</div><div class="num" style="font-size:6cqh"><span data-bind="alt">--</span><span class="unit">m</span></div></div></div>` },
};
function buildHome() {
  if (buildCk()) { bindAll(); return; }
  const poiOn = O.poiShow !== "aus" && nextPoiCandidates(); UI.ckPoiRow = poiOn;
  const rows = O["home" + UI.home].filter((r) => ROWS[r] && !(r === "pois" && !poiOn));   // POIs aus: Zeile weglassen
  $("p-home").classList.toggle("side", !!O.homeSide);
  $("homeMiniWrap").hidden = !O.homeSide;
  const box = $("hrows");
  box.style.gridTemplateRows = rows.map((r) => ROWS[r].w + "fr").join(" ");
  box.innerHTML = rows.map((r, i) => `<div class="hrow"><div class="lbl">${ROWS[r].label}${i === 0 ? ` · Home ${UI.home}` : ""}</div><div class="hbody">${ROWS[r].html()}</div></div>`).join("");
  box.querySelectorAll(".segs").forEach((s) => { for (let i = 0; i < 40; i++) s.appendChild(document.createElement("i")); });
  bindAll();
}
function updateSegs() {
  const live = obdLive(), rv = live ? S.obd.rpm : 0;
  $("app").querySelectorAll(".segs").forEach((s) => { [...s.children].forEach((el, i) => { const seg = (i + 1) * 250; const c = rv < seg - 125 ? "" : seg > 9000 ? "r" : seg > O.shift - 1000 ? "o" : "b"; if (el.className !== c) el.className = c; }); });
  const flash = live && rv >= O.shift;
  $("app").querySelectorAll(".t-speed").forEach((el) => el.classList.toggle("shiftflash", flash));
}
const CARD = {
  speed: { label: "KM/H", bind: "speed", big: true }, gear: { label: "GANG", bind: "gear", big: true }, alt: { label: "HÖHE M", bind: "alt" },
  rpm: { label: "U/MIN", bind: "rpmNum" }, cool: { label: "MOTOR °C", bind: "coolNum", st: "cool" }, fuel: { label: "TANKSTELLE", bind: "poi_fuel" },
  trip: { label: "TRIP A KM", bind: "tripA" }, clock: { label: "UHR", bind: "clock" },
};
function buildCards() {
  const box = $("cards"); box.innerHTML = "";
  $("mapWrap").classList.toggle("unlocked", !O.cardsLocked);
  O.cards.forEach((c) => {
    const def = CARD[c.k]; if (!def) return;
    const el = document.createElement("div");
    el.className = "ocard glass" + (def.big ? " big" : ""); el.style.left = c.x + "%"; el.style.top = c.y + "%";
    el.innerHTML = `<small>${def.label}</small><div class="num" data-bind="${def.bind}"${def.st ? ` data-s-bind="${def.st}"` : ""}>--</div>`;
    el.addEventListener("pointerdown", (e) => {
      if (O.cardsLocked) return;
      e.stopPropagation(); el.setPointerCapture(e.pointerId);
      const wr = $("mapWrap").getBoundingClientRect(), r0 = el.getBoundingClientRect(), ox = e.clientX - r0.left, oy = e.clientY - r0.top;
      const move = (ev) => { c.x = clamp((ev.clientX - wr.left - ox) / wr.width * 100, 0, 88); c.y = clamp((ev.clientY - wr.top - oy) / wr.height * 100, 0, 86); el.style.left = c.x + "%"; el.style.top = c.y + "%"; };
      const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); saveOpts(); };
      el.addEventListener("pointermove", move); el.addEventListener("pointerup", up);
    });
    box.appendChild(el);
  });
  bindAll();
}
function renderRoadbook(force) {
  const list = $("rbList");
  if (!R || !BOXES.length) { if (UI.rbKey !== "none") { UI.rbKey = "none"; list.innerHTML = `<div class="box cur" style="grid-row:1/-1;display:grid;place-items:center;text-align:center"><div class="bt">${R ? "Keine Kurven oder Punkte auf dieser Route" : "Keine Route geladen"}<small>Grün lang → GPX-Route laden (z. B. Stegra-Export)</small></div></div>`; } return; }
  const auto = rbAutoIndex(), idx = clamp(auto + UI.rbOffset, 0, BOXES.length - 1);
  const key = idx + "|" + BOXES.length + "|" + isNight() + "|" + auto;
  if (!force && key === UI.rbKey) return;
  UI.rbKey = key;
  const show = BOXES.slice(idx, idx + 4);
  list.innerHTML = show.map((b, j) => `<div class="box${j === 0 ? " cur" : ""}"><div class="bn"><em>${b.n}</em><b>${(b.d / 1000).toFixed(2)}</b><span>+${(b.part / 1000).toFixed(2)}</span></div><canvas data-tul="${BOXES.indexOf(b)}"></canvas><div class="bt">${esc(b.t)}${b.sev ? `<span class="dng">${"!".repeat(b.sev)}</span>` : ""}<small>${esc(b.s)}</small></div></div>`).join("");
  requestAnimationFrame(() => list.querySelectorAll("canvas[data-tul]").forEach((c) => { const b = BOXES[+c.dataset.tul]; if (b) drawTulip(c, b.kind, b.angle || 0); }));
}
const DTC_TEXT = { P0135: "Lambdasonde Heizung (Bank 1, Sensor 1)", P0217: "Motor-Übertemperatur", P0300: "Zündaussetzer erkannt", P0115: "Kühlmitteltemperatur-Sensor", P0120: "Drosselklappensensor", P0500: "Geschwindigkeitssensor", P0562: "Bordspannung zu niedrig", P0563: "Bordspannung zu hoch", P0335: "Kurbelwellensensor", P0130: "Lambdasonde (Bank 1, Sensor 1)", P0201: "Einspritzdüse Zylinder 1", P0202: "Einspritzdüse Zylinder 2" };
function renderDtc() {
  const c = $("dtcCard");
  if (S.dtc == null) { c.innerHTML = `<div class="lbl">Fehlerspeicher (OBD)</div><div class="dtchint" style="font-size:2.6cqh">Noch nicht gelesen.</div><div class="dtchint">Grün: Fehlerspeicher lesen</div>`; return; }
  if (!S.dtc.length) { c.innerHTML = `<div class="lbl">Fehlerspeicher (OBD)</div><div class="okline">✓ Keine Fehler gespeichert</div><div class="dtchint">Grün: erneut lesen</div>`; return; }
  UI.carSel = clamp(UI.carSel, 0, S.dtc.length - 1);
  c.innerHTML = `<div class="lbl">Fehlerspeicher · ${S.dtc.length} Eintrag${S.dtc.length > 1 ? "e" : ""}</div>` + S.dtc.map((d, i) => `<div class="dtcrow${i === UI.carSel ? " sel" : ""}"><b>${esc(d)}</b><span>${esc(DTC_TEXT[d] || "siehe Werkstatthandbuch")}</span><em>aktiv</em></div>`).join("") + `<div class="dtchint">Grün: erneut lesen · Grün lang → Schnellmenü: löschen</div>`;
}

// ---------------------------------------------------------------- Modul 26-setup.js
// ---- Setup
const OPTS = [
  { id: "_profile", label: "Fahrerprofil", grp: "Profil & Anzeige", hint: "Wechselt das Fahrerprofil – jedes hat eigene Home-Zeilen, Overlays und Warnungen." },
  { id: "theme", label: "Anzeige", vals: ["auto", "tag", "nacht", "rot"], fmt: (v) => ({ auto: "automatisch", tag: "Tag", nacht: "Nacht", rot: "Rotlicht (Nacht)" })[v], grp: "Profil & Anzeige", hint: "Tag/Nacht-Farben. Rotlicht blendet nachts am wenigsten und erhält die Nachtsicht." },
  { id: "homeDesign", label: "Home-Design", vals: ["rund", "race", "klassik"], fmt: (v) => ({ rund: "Rund (Tacho-Ring)", race: "Race (Drehzahlbalken)", klassik: "Klassik (Zeilen)" })[v || "rund"], grp: "Profil & Anzeige", hint: "Aussehen der Startseite mit dem Tacho." },
  { id: "tileSize", label: "Kachelgröße Home", vals: ["s", "m", "l"], fmt: (v) => ({ s: "klein (6 POIs)", m: "mittel (5 POIs)", l: "groß (4 POIs)" })[v || "m"], grp: "Profil & Anzeige", hint: "Größe der Info-Kacheln auf Home. Groß = besser lesbar, weniger Kacheln." },
  { id: "gloves", label: "Handschuh-Modus", vals: [false, true], grp: "Profil & Anzeige", hint: "Größere Knöpfe und Listenzeilen; zum Blättern links/rechts wischen." },
  { id: "homeSide", label: "Karte neben Home 2", vals: [true, false], grp: "Profil & Anzeige", hint: "Zeigt auf Home 2 eine kleine Karte neben den Werten." },
  { id: "cardsLocked", label: "Karten-Overlays", vals: [true, false], fmt: (v) => v ? "fixiert" : "verschiebbar", grp: "Profil & Anzeige", hint: "Fixiert die Infokarten auf der Kartenseite gegen versehentliches Verschieben." },
  { id: "_home1", label: "Home 1: Zeilen tauschen", grp: "Profil & Anzeige", hint: "Tauscht die Reihenfolge der Zeilen auf Home 1." },
  { id: "mapStyle", label: "Kartenstil", vals: ["topo", "osm", "sat", "sathyb", "dunkel"], fmt: (v) => ({ topo: "Topo (Höhenlinien)", osm: "Straße", sat: "Satellit", sathyb: "Satellit + Namen", dunkel: "Dunkel" })[v], grp: "Karte", hint: "Hintergrundkarte. Topo zeigt Höhenlinien und Feldwege." },
  { id: "rotTh", label: "Karte drehen ab", vals: [5, 10, 15, 20, 30], fmt: (v) => v + "° Richtungsänderung", grp: "Karte", hint: "Ab welcher Richtungsänderung sich die Karte mitdreht – höher = ruhigere Karte." },
  { id: "_poisel", label: "POIs auf Karte & Home", grp: "Karte", hint: "Antippen: einzeln wählen, welche Orte (Tische, Wasser, Tanke …) erscheinen – oder alle aus." },
  { id: "radar", label: "Regenradar auf der Karte", vals: [false, true], grp: "Karte", hint: "Blendet das Regenradar über der Karte ein." },
  { id: "navProfile", label: "Navigation", vals: ["kurvig", "schnell", "offroad"], fmt: (v) => NAVPROF[v], grp: "Navigation & Ansagen", hint: "Wie neue Routen berechnet werden: kurvige Landstraße, schnell oder mit Schotter." },
  { id: "voice", label: "Sprachansagen", vals: [true, false], grp: "Navigation & Ansagen", hint: "Alle gesprochenen Hinweise an oder aus." },
  { id: "curveCall", label: "Kurvenansage", vals: ["eng", "alle", "aus"], fmt: (v) => ({ eng: "nur enge", alle: "alle ab 45°", aus: "aus" })[v], grp: "Navigation & Ansagen", hint: "Ansage vor Kurven auf der Route." },
  { id: "_voiceTest", label: "Ansage testen", grp: "Navigation & Ansagen", hint: "Spielt eine Beispielansage ab – Lautstärke und Musik-Absenkung prüfen." },
  { id: "gpxTurns", label: "Abbiegehinweise auf GPX-Tracks", vals: [true, false], grp: "Navigation & Ansagen", hint: "Erzeugt Abbiegehinweise auch für geladene GPX-Tracks." },
  { id: "limitShow", label: "Tempolimit & Belag voraus anzeigen", vals: [true, false], grp: "Navigation & Ansagen", hint: "Zeigt Tempolimit und Straßenbelag des nächsten Abschnitts." },
  { id: "limitWarn", label: "Warnen über dem Tempolimit", vals: [true, false], grp: "Warnungen", hint: "Warnt, wenn du schneller als das erlaubte Tempo fährst." },
  { id: "camWarn", label: "Blitzer (fest, aus OSM)", vals: ["aus", "karte", "warnen"], fmt: (v) => ({ aus: "aus", karte: "nur auf der Karte", warnen: "Karte + Warnung" })[v || "aus"], grp: "Warnungen", hint: "Achtung: In Deutschland ist die Blitzerwarnung beim Fahren verboten (§ 23 Abs. 1c StVO)." },
  { id: "limit", label: "Tempowarner", vals: [0, 50, 70, 80, 100, 130], fmt: (v) => v ? v + " km/h" : "aus", grp: "Warnungen", hint: "Feste Höchstgeschwindigkeit, ab der gewarnt wird – unabhängig vom Schild." },
  { id: "accessWarn", label: "Fahrverbote auf GPX-Routen melden (OSM)", vals: [true, false], grp: "Warnungen", hint: "Prüft GPX-Routen auf Fahrverbote in OpenStreetMap." },
  { id: "reportsAhead", label: "Eigene Gefahren voraus melden", vals: [true, false], grp: "Warnungen", hint: "Erinnert an selbst gemeldete Gefahrenstellen voraus." },
  { id: "frost", label: "Glättewarnung unter 3 °C", vals: [true, false], grp: "Warnungen", hint: "Warnt bei Außentemperatur unter 3 °C vor Glätte." },
  { id: "pause", label: "Pausen-Erinnerung", vals: [0, 3600, 5400, 7200], fmt: (v) => v ? String(v / 3600).replace(".", ",") + " h" : "aus", grp: "Warnungen", hint: "Erinnert nach dieser Fahrzeit an eine Pause." },
  { id: "shift", label: "Schaltblitz", vals: [7000, 7500, 8000, 8500, 9000, 9500], fmt: (v) => de(v) + " U/min", grp: "Warnungen", hint: "Blitzt bei dieser Drehzahl als Schaltempfehlung (OBD)." },
  { id: "_obd", label: "OBD-Dongle wählen", grp: "Fahrzeug & Tank", hint: "Bluetooth-OBD-Adapter (ELM327) auswählen und verbinden." },
  { id: "cons", label: "Verbrauch", vals: [3.8, 4.1, 4.3, 4.6, 4.8, 5.2], fmt: (v) => de(v, 1) + " l/100 km", grp: "Fahrzeug & Tank", hint: "Dein Durchschnittsverbrauch – Basis für Reichweite und Spritkosten." },
  { id: "tank", label: "Tankinhalt", vals: [16, 18, 20, 23], fmt: (v) => v + " l", grp: "Fahrzeug & Tank", hint: "Tankgröße der Maschine (Serie T7: 16 l)." },
  { id: "_maint", label: "Wartungsplaner", grp: "Fahrzeug & Tank", hint: "Öl, Kette, Ventile, Bremsflüssigkeit … nach Kilometern und Monaten." },
  { id: "_odo", label: "Kilometerstand der Ténéré", grp: "Fahrzeug & Tank", hint: "Einmal den Tachostand eintragen – danach zählt die App per GPS weiter." },
  { id: "_battery", label: "Batterie & Ladespannung", grp: "Fahrzeug & Tank", hint: "Verlauf der Bordspannung über OBD, mit Warnungen." },
  { id: "_refuel", label: "Getankt – Reichweite voll", grp: "Fahrzeug & Tank", hint: "Nach dem Tanken drücken: Reichweite startet wieder voll." },
  { id: "_calib", label: "Gang kalibrieren (im 3. Gang)", grp: "Fahrzeug & Tank", hint: "Im 3. Gang bei konstanter Fahrt drücken: macht die Gangberechnung genau." },
  { id: "longMs", label: "Lenkertaste lang ab", vals: [450, 600, 800], fmt: (v) => ({ 450: "0,45 s (schnell)", 600: "0,6 s (Standard)", 800: "0,8 s (dicke Handschuhe)" })[v || 600], grp: "Lenkerschalter", hint: "Wie lange eine Taste gedrückt werden muss, damit sie als „lang“ gilt." },
  { id: "_learn", label: "Lenker-Tasten anlernen", grp: "Lenkerschalter", hint: "Bringt der App die Tasten deiner Fernbedienung bei." },
  { id: "_gpx", label: "GPX-Bibliothek (Tracks laden, verwalten)", grp: "Routen & Daten", hint: "Öffnet die GPX-Bibliothek mit allen Tracks und Aufnahmen." },
  { id: "_rides", label: "Fahrtenbuch", grp: "Routen & Daten", hint: "Alle Fahrten mit Karte und Statistik – auch als Bild teilen." },
  { id: "_shareRep", label: "Gefahrenmeldungen teilen (GPX)", grp: "Routen & Daten", hint: "Eigene Meldungen und Wegpunkte als GPX-Datei an Freunde schicken." },
  { id: "_storage", label: "Daten & Speicher", grp: "Routen & Daten", hint: "Wie viel Platz Karten, POIs, Tracks und Fahrten belegen – Zwischenspeicher leeren." },
  { id: "_clearRoute", label: "Route entfernen", grp: "Routen & Daten", hint: "Entfernt die geladene Route von Karte und Roadbook." },
  { id: "_pois", label: "POIs entlang der Route neu laden", grp: "Routen & Daten", hint: "Lädt Tische, Wasser, Tankstellen … entlang der Route neu." },
  { id: "_tripA", label: "Trip A zurücksetzen", grp: "Routen & Daten", hint: "Setzt Trip A, Fahrzeit und Vmax auf null." },
  { id: "_stats", label: "Statistik zurücksetzen", grp: "Routen & Daten", hint: "Löscht die Fahrstatistik dieser Fahrt." },
  { id: "crashDetect", label: "Sturzerkennung", vals: [false, true], grp: "Sicherheit", hint: "Erkennt einen Sturz (Schlag + Lage + Stillstand) und schickt nach 60 s Countdown eine SMS mit Position." },
  { id: "_sos", label: "Notfallnummer(n)", grp: "Sicherheit", hint: "Empfänger der Notfall-SMS, mehrere mit Komma. Wird nur auf dem Gerät gespeichert." },
  { id: "_sosWay", label: "Notruf-Weg (iPhone)", grp: "Sicherheit", hint: "iPhone: Kurzbefehl (SMS ohne Rückfrage) oder Telegram (vollautomatisch). Android sendet selbst." },
  { id: "_sosTest", label: "Sturzerkennung testen", grp: "Sicherheit", hint: "Spielt den Alarm mit 10 s Countdown durch – es wird nichts gesendet." },
  { id: "_log", label: "Fehlerprotokoll", grp: "System", hint: "Fehler und Abstürze werden auf dem Gerät mitgeschrieben – zum Teilen oder Löschen." },
  { id: "_backup", label: "Sicherung erstellen", grp: "System", hint: "Einstellungen, Profile, Wartung, Meldungen und Fahrtenbuch als eine Datei (teilen/speichern)." },
  { id: "_restore", label: "Sicherung einspielen", grp: "System", hint: "Eine T7-Nav-Sicherung laden – ersetzt die aktuellen Einstellungen." },
  { id: "_demo", label: "Demo-Modus", grp: "System", hint: "Simulierte Fahrt zum Ausprobieren ohne GPS und OBD." },
  { id: "_reset", label: "Profil auf Standard", grp: "System", hint: "Setzt alle Einstellungen dieses Profils auf Standard zurück." },
];
const optFmt = (o) => o.id === "_sosWay" ? sosWayTxt() : o.id === "_log" ? logSummary() : o.id === "_poisel" ? poiSelSummary() : o.id === "_sos" ? (sosNumbers() || "nicht eingetragen") : o.id === "_odo" ? de(bikeKm()) + " km" : o.id === "_maint" ? ((maintNext() || {}).s || {}).due ? "fällig: " + maintNext().d.t : "alles ok" : o.id === "_profile" ? O.label : o.id === "_demo" ? (SAVE.demo ? "an" : "aus") : o.id === "_calib" ? "Faktor " + gearCal.toFixed(3) : o.id === "_home1" ? O.home1.map((r) => ROWS[r] ? ROWS[r].label : r).join(" · ") : o.id === "_obd" ? S.obd.status : o.id.startsWith("_") ? "OK →" : (o.fmt ? o.fmt(O[o.id]) : (O[o.id] ? "an" : "aus"));
const optIsBool = (o) => o.vals && o.vals.length === 2 && typeof o.vals[0] === "boolean" && !o.fmt;
const optValTxt = (o, v) => o.fmt ? o.fmt(v) : (v ? "an" : "aus");
function renderSetup() {
  $("profs").innerHTML = Object.keys(PROFILE_DEF).map((k) => `<button data-p="${k}" class="${SAVE.profile === k ? "on" : ""}"><b>${SAVE.profiles[k].label}</b><small>${PROFILE_DEF[k].sub}</small></button>`).join("");
  $("profs").querySelectorAll("button").forEach((b) => b.onclick = () => switchProfile(b.dataset.p));
  const box = $("optList"); let g = "", html = "";
  OPTS.forEach((o, i) => {
    if (o.grp !== g) { g = o.grp; html += `<div class="ogrp">${esc(g)}</div>`; }
    const isAct = o.id.startsWith("_") && o.id !== "_profile" && o.id !== "_demo", bool = optIsBool(o) || o.id === "_demo", on = o.id === "_demo" ? !!SAVE.demo : !!O[o.id];
    const val = bool ? `<i class="sw${on ? " on" : ""}"></i>` : isAct ? `<em class="go">${o.id === "_obd" ? esc(S.obd.status) + " ›" : "›"}</em>` : `<em>${esc(optFmt(o))}</em>`;
    html += `<div class="opt${i === UI.setSel ? " sel" : ""}${isAct ? " act" : ""}" data-i="${i}"><div class="ot"><b>${esc(o.label)}</b><small>${esc(o.hint || "")}</small></div>${val}</div>`;
  });
  box.innerHTML = html;
  box.querySelectorAll(".opt").forEach((el) => el.onclick = () => { UI.setSel = +el.dataset.i; setupActivate(); });
  const sel = box.querySelector(".opt.sel");
  if (sel) { const prev = sel.previousElementSibling, top = (prev && prev.classList.contains("ogrp") ? prev : sel).offsetTop - box.offsetTop, h = sel.offsetTop - box.offsetTop - top + sel.offsetHeight; if (top < box.scrollTop) box.scrollTop = Math.max(0, top - 4); else if (top + h > box.scrollTop + box.clientHeight) box.scrollTop = top + h - box.clientHeight + 6; }
  renderSetupInfo();
}
function renderSetupInfo() {
  const o = OPTS[UI.setSel], el = $("setInfo"); if (!o || !el) return;
  const grps = [...new Set(OPTS.map((x) => x.grp))], gi = grps.indexOf(o.grp);
  let body = "";
  if (o.vals) {
    const cur = O[o.id];
    body = `<div class="ivals">${o.vals.map((v, k) => `<span data-k="${k}" class="${v === cur ? "on" : ""}">${esc(optValTxt(o, v))}</span>`).join("")}</div><div class="ikey">Grün: nächster Wert · oder Wert antippen</div>`;
  } else if (o.id === "_profile") body = `<div class="ivals">${Object.keys(PROFILE_DEF).map((k) => `<span data-p="${k}" class="${SAVE.profile === k ? "on" : ""}">${esc(SAVE.profiles[k].label)}</span>`).join("")}</div><div class="ikey">Grün: nächstes Profil</div>`;
  else if (o.id === "_demo") body = `<div class="ivals"><span class="${SAVE.demo ? "on" : ""}">an</span><span class="${SAVE.demo ? "" : "on"}">aus</span></div><div class="ikey">Grün: umschalten</div>`;
  else body = `<div class="inow">${esc(optFmt(o))}</div><div class="ikey">Grün: ausführen</div>`;
  el.innerHTML = `<div class="igrp">${esc(o.grp)} <span>${gi + 1}/${grps.length}</span></div><div class="ilabel">${esc(o.label)}</div><p>${esc(o.hint || "")}</p>${body}
    <div class="ihelp"><b>Lenker:</b> ▲/▼ wählen · Grün ändern · Fahne: nächste Rubrik · Blau ▶ Seite · Grün lang: Schnellmenü</div>
    <div class="idata">Karte, POIs, Limits © OpenStreetMap (ODbL) · Topo © OpenTopoMap (CC-BY-SA) · Satellit © Esri, Maxar, Earthstar · Suche Photon · Routing Valhalla (FOSSGIS) · Wetter/Höhen Open-Meteo (CC-BY 4.0) · Radar © RainViewer</div>`;
  el.querySelectorAll(".ivals span[data-k]").forEach((sp) => sp.onclick = () => { O[o.id] = o.vals[+sp.dataset.k]; saveOpts(); toast(`${o.label}: ${optFmt(o)}`); optApplied(o); renderSetup(); });
  el.querySelectorAll(".ivals span[data-p]").forEach((sp) => sp.onclick = () => switchProfile(sp.dataset.p));
}
function optApplied(o) {
  if (o.id === "crashDetect") { syncCrash(); if (O.crashDetect && !sosNumbers()) toast("Sturzerkennung an – jetzt noch die Notfallnummer eintragen"); else if (O.crashDetect && NATIVE && !call("sosHasPermission")) call("sosRequestPermission"); } if (o.id === "homeDesign" || o.id === "tileSize") buildHome(); if (o.id === "voice" && O.voice) say("Sprachansagen sind an"); }
function setupNextGroup(d = 1) { const grps = [...new Set(OPTS.map((x) => x.grp))], gi = grps.indexOf(OPTS[UI.setSel].grp), ng = grps[(gi + d + grps.length) % grps.length]; UI.setSel = OPTS.findIndex((x) => x.grp === ng); renderSetup(); return ng; }
function setupActivate() {
  const o = OPTS[UI.setSel]; let res = o.label;
  switch (o.id) {
    case "_profile": { const ks = Object.keys(PROFILE_DEF); res = switchProfile(ks[(ks.indexOf(SAVE.profile) + 1) % ks.length]); break; }
    case "_gpx": res = openLibrary(); break;
    case "_poisel": res = openPoiSel(); break;
    case "_sos": res = setSosNumber(); break;
    case "_sosWay": res = setSosWay(); break;
    case "_sosTest": res = crashAlarm("Test", true) || "Test"; break;
    case "_maint": res = openMaint(); break;
    case "_odo": res = setBikeKm(); break;
    case "_battery": res = openBattery(); break;
    case "_rides": res = openRides(); break;
    case "_shareRep": res = shareReports(); break;
    case "_storage": res = openStorage(); break;
    case "_voiceTest": res = voiceTest(); break;
    case "_log": res = openLog(); break;
    case "_backup": res = backupExport(); break;
    case "_restore": res = backupRestore(); break;
    case "_clearRoute": if (NATIVE) call("clearRoute"); else { R = null; POIS = []; WPTS = []; BOXES = []; } res = "Route entfernt"; break;
    case "_pois": res = reloadPois(); break;
    case "_obd": res = chooseObd(); break;
    case "_learn": res = openLearnMenu(); break;
    case "_home1": O.home1 = O.home1.slice(1).concat(O.home1[0]); saveOpts(); res = "Home 1 getauscht"; toast(res); break;
    case "_calib": res = calibrate(); break;
    case "_refuel": S.trip.tank = 0; store.set("t7trip", S.trip); res = "Getankt: Reichweite voll"; toast(res); break;
    case "_tripA": S.trip.a = 0; S.trip.ride = 0; S.trip.vmax = 0; store.set("t7trip", S.trip); res = "Trip A zurückgesetzt"; toast(res); break;
    case "_stats": resetStats(); store.set("t7stats", null); res = "Statistik zurückgesetzt"; toast(res); break;
    case "_demo": res = toggleDemo(); break;
    case "_reset": SAVE.profiles[SAVE.profile] = clone(PROFILE_DEF[SAVE.profile]); O = SAVE.profiles[SAVE.profile]; saveOpts(); res = "Profil zurückgesetzt"; toast(res); break;
    default: { const i = o.vals.indexOf(O[o.id]); O[o.id] = o.vals[(i + 1) % o.vals.length]; saveOpts(); res = `${o.label}: ${optFmt(o)}`; toast(res); optApplied(o); }
  }
  if (UI.page === "setup") renderSetup();
  return res;
}
function switchProfile(k) { SAVE.profile = k; O = SAVE.profiles[k]; saveOpts(); syncCrash(); toast("Profil: " + O.label); if (UI.page === "home") buildHome(); if (UI.page === "karte") buildCards(); if (UI.page === "setup") renderSetup(); return "Profil: " + O.label; }
function calibrate() {
  if (!obdLive() || S.obd.speed < 20) { toast("Nur mit OBD-Daten über 20 km/h"); return "nicht möglich"; }
  const f = (S.obd.rpm / S.obd.speed) / ratio(3);
  if (f < .7 || f > 1.3) { toast("Passt zu keinem 3. Gang – Kupplung?"); return "fehlgeschlagen"; }
  gearCal = f; store.set("t7cal", f); toast("Gang kalibriert: Faktor " + f.toFixed(3)); return "kalibriert";
}
function toggleDemo() {
  if (!NATIVE) { toast("Im Browser läuft immer die Demo"); return "Demo"; }
  SAVE.demo = !SAVE.demo; saveOpts();
  if (NAV || UI.nav || UI.navPending) { NAV = null; UI.nav = null; UI.navPending = null; RESUME = null; store.set("t7nav", null); }   // Navigation gehört nicht in die Demo (und umgekehrt)
  if (DEST) closeDest(); S.dist = null; S.off = 0; POIS = []; WPTS = []; BOXES = [];
  if (SAVE.demo) { D.dist = 0; R = null; toast("Demo-Modus an: simulierte Fahrt"); }
  else { R = null; S.obd = { status: "aus", live: false, t: 0 }; S.gps.fix = false; call("ready"); toast("Demo aus: echte Daten"); }
  return "Demo " + (SAVE.demo ? "an" : "aus");
}

// ---------------------------------------------------------------- Modul 27-bibliothek.js
// ---- GPX-Bibliothek: importierte Dateien und eigene Aufnahmen
const LIB = { seq: 0, items: [], active: "", filter: "alle", selMode: false, picked: new Set(), open: null };
function openLibrary() {
  if (UI.page !== "lib") { goPage("lib"); return "GPX-Bibliothek"; }   // eigene Seite (Seitenleiste)
  if (!NATIVE) { $("libList").innerHTML = `<div class="lib-empty">Die Bibliothek gibt es in der Android-App</div>`; return "–"; }
  LIB.seq++; call("libList", LIB.seq); $("libSub").textContent = "Lese Bibliothek …";
  return "GPX-Bibliothek";
}
const libDate = (t) => new Date(t).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" });
const LIBF = { alle: "Alle", import: "Importiert", aufnahme: "Aufnahmen" };
const libSrc = (it) => it.src === "aufnahme" ? "aufnahme" : "import";
function libSorted() { const f = LIB.filter || "alle"; const a = LIB.items.filter((it) => f === "alle" || libSrc(it) === f); const m = LIB.sort || "neu"; if (m === "name") a.sort((x, y) => x.name.localeCompare(y.name, "de")); else if (m === "km") a.sort((x, y) => (y.km || 0) - (x.km || 0)); return a; }
function renderLibrary() {
  const list = $("libList"), items = libSorted();
  // Zeilen: Dateien, darunter bei aufgeklappter Datei ihre Einzelstrecken
  const rows = []; items.forEach((it) => { rows.push({ it }); if (LIB.open === it.path && !LIB.selMode && it.parts) it.parts.forEach((pt) => rows.push({ it, pt })); });
  LIB.view = rows;
  LIB.sel = clamp(LIB.sel || 0, 0, Math.max(0, rows.length - 1));
  // Filter-Reiter mit Anzahl; nicht mehr vorhandene Markierungen verwerfen
  const all = LIB.items, nRec = all.filter((it) => libSrc(it) === "aufnahme").length, cnt = { alle: all.length, import: all.length - nRec, aufnahme: nRec };
  $("libTabs").querySelectorAll("span").forEach((sp) => { sp.classList.toggle("on", sp.dataset.f === (LIB.filter || "alle")); sp.innerHTML = `${LIBF[sp.dataset.f]}<em>${cnt[sp.dataset.f]}</em>`; });
  const paths = new Set(all.map((it) => it.path)); [...LIB.picked].forEach((pth) => { if (!paths.has(pth)) LIB.picked.delete(pth); });
  const tot = items.reduce((a, it) => a + (it.km || 0), 0);
  if (LIB.filter === "aufnahme") { const recKm = tot, last = items.reduce((m, it) => Math.max(m, it.date || 0), 0);
    $("libSub").textContent = items.length ? `${items.length} eigene Aufnahmen · ${de(recKm)} km gefahren${last ? " · zuletzt " + libDate(last) : ""}` : "noch keine Aufnahmen"; }
  else $("libSub").textContent = items.length ? `${items.length} Tracks · ${de(tot)} km${LIB.filter === "alle" ? ` · ${cnt.import} importiert, ${nRec} eigene Aufnahmen` : ""}` : "leer";
  $("libSort").textContent = { neu: "Neueste zuerst", name: "Nach Name", km: "Längste zuerst" }[LIB.sort || "neu"];
  const np = LIB.picked.size, pickedKm = all.filter((it) => LIB.picked.has(it.path)).reduce((a, it) => a + (it.km || 0), 0);
  $("libSelBar").innerHTML = LIB.selMode
    ? `<span>${np} gewählt${np ? " · " + de(pickedKm) + " km" : ""}</span><button data-s="all">${items.length && items.every((it) => LIB.picked.has(it.path)) ? "Keine" : "Alle"}</button><button class="del" data-s="del"${np ? "" : " disabled style=\"opacity:.4\""}>Löschen</button><button data-s="done">Fertig</button>`
    : `<button data-s="on"${all.length ? "" : " disabled"}>☑ Auswählen</button>`;
  $("libSelBar").querySelectorAll("button").forEach((b) => b.onclick = () => libSelAction(b.dataset.s));
  list.classList.toggle("selmode", !!LIB.selMode);
  if (!items.length) { list.innerHTML = `<div class="lib-empty">${LIB.filter === "aufnahme" ? "Noch keine eigenen Aufnahmen.<br>Gelb hinten startet die GPX-Aufnahme." : LIB.filter === "import" ? "Noch nichts importiert.<br>„＋ GPX importieren“ – mehrere Dateien auf einmal möglich." : "Noch keine Tracks.<br>„＋ GPX importieren“ oder eine Fahrt aufnehmen (Gelb hinten)."}</div>`; return; }
  const partActive = (it) => it.parts && it.parts.some((pt) => pt.name === LIB.active);
  list.innerHTML = rows.map((r, i) => { const it = r.it;
    if (r.pt) { const pt = r.pt, act = pt.name === LIB.active;
      return `<div class="libitem part${i === LIB.sel ? " sel" : ""}${act ? " act" : ""}" data-i="${i}"><i style="background:${act ? "#1474ff" : "#2c3a46"}">${act ? "●" : pt.i + 1}</i>
        <div style="min-width:0"><b>${esc(pt.name)}</b><small>Strecke ${pt.i + 1} von ${it.parts.length}${act ? " · geladen" : ""}</small></div>
        <div class="km">${de(pt.km || 0, (pt.km || 0) < 100 ? 1 : 0)}<span>km</span></div>
        <div class="acts"><button class="go" data-a="load">Laden</button></div></div>`; }
    const act = it.name === LIB.active || partActive(it), aufn = it.src === "aufnahme", pk = LIB.picked.has(it.path), multi = !!(it.parts && it.parts.length > 1), open = LIB.open === it.path;
    return `<div class="libitem${i === LIB.sel ? " sel" : ""}${act ? " act" : ""}${pk ? " picked" : ""}${open ? " open" : ""}" data-i="${i}">${LIB.selMode ? `<div class="chk">${pk ? "✓" : ""}</div>` : ""}<i style="background:${act ? "#1474ff" : aufn ? "#d92626" : "#455a64"}">${act ? "●" : aufn ? "◉" : "≋"}</i>
      <div style="min-width:0"><b>${esc(it.name)}</b><small>${it.error ? "nicht lesbar: " + esc(it.error) : `${it.tracks > 1 ? it.tracks + " Strecken · " : ""}${it.wpts ? it.wpts + " Wegpunkte · " : ""}${libDate(it.date)} · ${aufn ? "eigene Aufnahme" : "importiert"}${act ? " · " + (partActive(it) ? "„" + esc(LIB.active) + "“ geladen" : "geladen") : ""}`}</small></div>
      <div class="km">${de(it.km || 0, (it.km || 0) < 100 ? 1 : 0)}<span>km</span></div>
      <div class="acts">${multi ? `<button class="go" data-a="open">${open ? "▴ zuklappen" : `▾ ${it.parts.length} Strecken`}</button>` : `<button class="go" data-a="load">Laden</button>`}<button data-a="ren">✎</button><button class="del" data-a="del">✕</button></div></div>`; }).join("");
  list.querySelectorAll(".libitem").forEach((el) => {
    el.onclick = (e) => { const i = +el.dataset.i, a = e.target.closest("button") && e.target.closest("button").dataset.a; LIB.sel = i; if (LIB.selMode) { libTogglePick(); return; }
      if (a === "ren") libRenameSel(); else if (a === "del") libDeleteSel(); else libLoadSel(); };
  });
  const sel = list.querySelector(".libitem.sel"); if (sel) sel.scrollIntoView({ block: "nearest" });
}
const libRow = () => (LIB.view || [])[LIB.sel || 0];
const libCur = () => { const r = libRow(); return r && r.it; };
function libToggleOpen(it) { LIB.open = LIB.open === it.path ? null : it.path; LIB.sel = Math.max(0, (LIB.view || []).findIndex((r) => r.it === it && !r.pt)); renderLibrary(); return LIB.open ? `${it.parts.length} Strecken` : "zugeklappt"; }
function libLoadSel() { const r = libRow(); if (!r) return "–"; const it = r.it;
  if (!r.pt && it.parts && it.parts.length > 1) return libToggleOpen(it);   // Datei mit mehreren Strecken: aufklappen statt laden
  if (SAVE.demo) toggleDemo();
  if (r.pt) { call("libLoadTrack", it.path, r.pt.i); LIB.active = r.pt.name; toast("Lade " + r.pt.name); renderLibrary(); return "Lade " + r.pt.name; }
  call("libLoad", it.path); LIB.active = it.name; renderLibrary(); return "Lade " + it.name; }
function libRenameSel() { const it = libCur(); if (!it) return "–"; const n = prompt("Neuer Name für den Track", it.name); if (!n || n === it.name) return "–"; const r = call("libRename", it.path, n); toast(r ? "Umbenannt" : "Umbenennen nicht möglich (Name schon vergeben?)"); openLibrary(); return "umbenannt"; }
function libDeleteSel() { const it = libCur(); if (!it) return "–"; return openMenu(`„${it.name}“ wirklich löschen?`, [
  { icon: "✓", color: "#c62828", label: "Ja, löschen", sub: "kann nicht rückgängig gemacht werden", fn: () => { closeMenu(); const ok = call("libDelete", it.path); toast(ok ? "Gelöscht" : "Löschen fehlgeschlagen"); openLibrary(); return "gelöscht"; } },
  { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]); }
function libMove(d) { const n = (LIB.view || []).length; if (!n) return "–"; LIB.sel = (LIB.sel + d + n) % n; renderLibrary(); return libCur().name; }
function libTogglePick() { const it = libCur(); if (!it) return "–"; if (LIB.picked.has(it.path)) LIB.picked.delete(it.path); else LIB.picked.add(it.path); renderLibrary(); return LIB.picked.size + " gewählt"; }
function libSetFilter(f) { LIB.filter = f; LIB.sel = 0; renderLibrary(); return LIBF[f]; }
function libCycleFilter() { const k = Object.keys(LIBF); return libSetFilter(k[(k.indexOf(LIB.filter || "alle") + 1) % k.length]); }
function libSelAction(a) {
  if (a === "on") { LIB.selMode = true; LIB.picked.clear(); LIB.open = null; LIB.sel = 0; renderLibrary(); return "Auswahlmodus"; }
  if (a === "done") { LIB.selMode = false; LIB.picked.clear(); renderLibrary(); return "Auswahl beendet"; }
  if (a === "all") { const v = (LIB.view || []).filter((r) => !r.pt).map((r) => r.it); if (v.length && v.every((it) => LIB.picked.has(it.path))) v.forEach((it) => LIB.picked.delete(it.path)); else v.forEach((it) => LIB.picked.add(it.path)); renderLibrary(); return LIB.picked.size + " gewählt"; }
  if (a === "del") return libDeletePicked();
  return "–";
}
function libDeletePicked() {
  const sel = LIB.items.filter((it) => LIB.picked.has(it.path)); if (!sel.length) { toast("Nichts ausgewählt"); return "–"; }
  const km = sel.reduce((a, it) => a + (it.km || 0), 0), nRec = sel.filter((it) => libSrc(it) === "aufnahme").length;
  return openMenu(`${sel.length} Tracks wirklich löschen?`, [
    { icon: "✓", color: "#c62828", label: `Ja, ${sel.length} löschen`, sub: `${de(km)} km${nRec ? ` · darunter ${nRec} eigene Aufnahme${nRec > 1 ? "n" : ""}` : ""} · kann nicht rückgängig gemacht werden`, fn: () => {
      closeMenu(); let ok = 0; sel.forEach((it) => { if (call("libDelete", it.path)) ok++; });
      toast(ok === sel.length ? `${ok} Tracks gelöscht` : `${ok} von ${sel.length} gelöscht`); LIB.picked.clear(); LIB.selMode = false; openLibrary(); return "gelöscht"; } },
    { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]);
}
$("libTabs").querySelectorAll("span").forEach((sp) => sp.onclick = () => libSetFilter(sp.dataset.f));
$("libImport").onclick = () => pickGpx();
$("libSort").onclick = () => { const m = ["neu", "name", "km"]; LIB.sort = m[(m.indexOf(LIB.sort || "neu") + 1) % 3]; renderLibrary(); };
function onLibrary(j) {
  if (j.seq !== LIB.seq) return;
  LIB.items = j.items || []; LIB.active = j.active || "";
  if (UI.page === "lib") { renderLibrary(); return; }
  const dt = (t) => new Date(t).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" });
  const items = [{ icon: "＋", color: "#00897b", label: "GPX importieren", sub: "Datei wählen – wird als Kopie in die Bibliothek gelegt", fn: () => { closeMenu(); return pickGpx(); } }]
    .concat(LIB.items.map((it) => ({ icon: it.name === LIB.active ? "●" : it.src === "aufnahme" ? "◉" : "≋", color: it.name === LIB.active ? "#1474ff" : it.src === "aufnahme" ? "#d92626" : "#455a64",
      label: it.name, sub: it.error ? "nicht lesbar: " + it.error : `${de(it.km || 0, (it.km || 0) < 100 ? 1 : 0)} km · ${it.tracks > 1 ? it.tracks + " Strecken · " : ""}${it.wpts ? it.wpts + " Wegpunkte · " : ""}${dt(it.date)} · ${it.src === "aufnahme" ? "eigene Aufnahme" : "importiert"}${it.name === LIB.active ? " · geladen" : ""}`,
      fn: () => libItemMenu(it) })));
  if (!LIB.items.length) items.push({ icon: "i", color: "#5b6472", label: "Noch keine Tracks", sub: "Importiere eine GPX oder starte eine Aufnahme", fn: () => closeMenu() });
  openMenu(`GPX-Bibliothek (${LIB.items.length})`, items);
}
function libItemMenu(it) {
  return openMenu(it.name, [
    { icon: "▶", color: "#1474ff", label: "Als Route laden", sub: `${de(it.km || 0, 1)} km${it.tracks > 1 ? " · Strecke wählen" : ""}`, fn: () => { closeMenu(); if (SAVE.demo) toggleDemo(); call("libLoad", it.path); return "lädt"; } },
    { icon: "✎", color: "#455a64", label: "Umbenennen", sub: "neuer Name", fn: () => { const n = prompt("Neuer Name für den Track", it.name); if (!n || n === it.name) return "–"; const r = call("libRename", it.path, n); toast(r ? "Umbenannt" : "Umbenennen nicht möglich (Name schon vergeben?)"); return openLibrary(); } },
    { icon: "✕", color: "#c62828", label: "Löschen", sub: "Datei aus der Bibliothek entfernen", fn: () => openMenu(`„${it.name}“ wirklich löschen?`, [
      { icon: "✓", color: "#c62828", label: "Ja, löschen", sub: "kann nicht rückgängig gemacht werden", fn: () => { const ok = call("libDelete", it.path); toast(ok ? "Gelöscht" : "Löschen fehlgeschlagen"); return openLibrary(); } },
      { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => menuBack() }], UI.menu) },
  ], UI.menu);
}
function pickGpx() { if (!NATIVE) { toast("GPX laden geht in der Android-App"); return "–"; } if (SAVE.demo) toggleDemo(); call("pickGpx"); return "GPX-Auswahl"; }
function reloadPois() { if (!R) { toast("Erst eine Route laden"); return "–"; } if (!NATIVE) { toast("POIs laden geht in der Android-App"); return "–"; } call("fetchPois", true); toast("Lade POIs aus OpenStreetMap …"); return "POIs laden"; }
function chooseObd() {
  if (!NATIVE) { toast("OBD geht in der Android-App"); return "–"; }
  const list = JSON.parse(call("listObd") || "[]");
  const off = S.obd.status !== "aus" ? [{ icon: "✕", color: "#5b6472", label: "OBD trennen", sub: "nicht mehr automatisch verbinden", fn: () => { closeMenu(); call("disconnectObd"); toast("OBD getrennt"); return "OBD aus"; } }] : [];
  if (!list.length && !off.length) { toast("Erst den Dongle in den Bluetooth-Einstellungen koppeln (PIN 1234)"); return "kein Gerät"; }
  return openMenu("OBD-Dongle wählen", off.concat(list.map((d) => ({ icon: "B", color: "#1474ff", label: d.name || "?", sub: d.addr, fn: () => { closeMenu(); call("connectObd", d.addr); if (SAVE.demo) toggleDemo(); toast("Verbinde mit " + (d.name || d.addr)); return "OBD: " + d.name; } }))));
}

// ---------------------------------------------------------------- Modul 28-schnellmenue.js
// ============================================================  Schnellmenü
function openMenu(title, items, parent = null) { UI.menu = { title, items, sel: 0, parent }; renderMenu(); return title; }
function closeMenu() { UI.menu = null; renderMenu(); return "Menü zu"; }
function renderMenu() {
  const el = $("menu");
  if (!UI.menu) { el.hidden = true; el.innerHTML = ""; return; }
  const m = UI.menu; el.hidden = false;
  el.innerHTML = `<div class="mbox"><div class="mtitle">${esc(m.title)}</div><div class="mlist">${m.items.map((it, i) => `<div class="mi${i === m.sel ? " sel" : ""}" data-i="${i}"><i style="background:${it.color || "#5b6472"}">${it.icon || ""}</i><div><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</div></div>`).join("")}</div><div class="mfoot">Weiß ▲ / Gelb ▼ wählen · Grün bestätigen · Rot zurück</div></div>`;
  el.querySelectorAll(".mi").forEach((r) => r.onclick = (e) => { e.stopPropagation(); m.sel = +r.dataset.i; menuOk(); });
  el.onclick = (e) => { if (e.target === el) closeMenu(); };
  const list = el.querySelector(".mlist"), sel = list.children[m.sel];
  if (sel) { const top = sel.offsetTop - list.offsetTop, hh = sel.offsetHeight; if (top + hh > list.scrollTop + list.clientHeight) list.scrollTop = top + hh - list.clientHeight + 4; else if (top < list.scrollTop) list.scrollTop = top; }
}
function menuMove(d) { const m = UI.menu; m.sel = (m.sel + d + m.items.length) % m.items.length; renderMenu(); return m.items[m.sel].label; }
function menuOk() { const it = UI.menu.items[UI.menu.sel]; return it.fn() || it.label; }
function menuBack() { if (UI.menu.parent) { UI.menu = UI.menu.parent; renderMenu(); return "Zurück"; } return closeMenu(); }
function openQuick() {
  const items = [
    { icon: "!", color: "#e08600", label: "Gefahr melden", sub: "an deiner Position speichern", fn: () => openReportMenu(UI.menu) },
    { icon: "◆", color: "#7b3fe4", label: "Wegpunkt speichern", sub: `${MARKS.length} gespeichert`, fn: () => { closeMenu(); return saveWaypoint(); } },
    { icon: "⌕", color: "#1474ff", label: "Ziel suchen", sub: "Ort, Adresse, POI, Koordinate", fn: () => { closeMenu(); return openSearch(); } },
    { icon: "⟳", color: "#00897b", label: "Rundtour ab hier", sub: "1–4 h kurvig, 3 Varianten", fn: () => openRoundMenu(UI.menu) },
    RECENT.length ? { icon: "↺", color: "#1474ff", label: "Letzte Ziele", sub: RECENT[0].name, fn: () => openRecent() } : null,
    R && !NAV && S.off > 100 ? { icon: "↩", color: "#00897b", label: "Zurück zum Track", sub: `${fmtDist(S.off)} neben ${R.name}`, fn: () => { closeMenu(); return backToTrack(); } } : null,
    R ? { icon: "☰", color: "#8d6e3f", label: "Alle POIs entlang der Route", sub: `${POIS.length} Punkte · filtern nach Tanken, Wasser, Tisch …`, fn: () => openRoutePois() } : null,
    R && S.off < 400 ? { icon: "➜", color: "#1474ff", label: "Navigieren zu …", sub: "nächste POIs auf der Route", fn: () => openNavMenu(UI.menu) } : null,
    NAV && NAV.vias && NAV.vias.length ? { icon: "⋯", color: "#1e88e5", label: `Zwischenziele (${NAV.vias.length})`, sub: NAV.vias.map((v) => v.name).join(" → "), fn: () => openViaMenu(UI.menu) } : null,
    NAV ? { icon: "↻", color: "#00897b", label: "Route neu berechnen", sub: `${NAV.dest.name} · ${NAVPROF[NAV.profile]}`, fn: () => { closeMenu(); return startNav(NAV.dest, NAV.profile, true); } } : null,
    NAV ? { icon: "≈", color: "#00897b", label: "Routenprofil ändern", sub: "aktuell: " + NAVPROF[NAV.profile], fn: () => openMenu("Routenprofil", Object.keys(NAVPROF).map((k) => ({ icon: NAVPROF[k][0], color: k === NAV.profile ? "#1474ff" : "#5b6472", label: NAVPROF[k], sub: { kurvig: "Landstraße, keine Autobahn", schnell: "Autobahn erlaubt", offroad: "Schotter und Feldwege bevorzugt" }[k], fn: () => { closeMenu(); O.navProfile = k; saveOpts(); return startNav(NAV.dest, k, true); } })), UI.menu) } : null,
    UI.nav ? { icon: "✕", color: "#5b6472", label: "Navigation beenden", sub: UI.nav.name, fn: () => { closeMenu(); return stopNav(); } } : null,
    { icon: "☂", color: "#1565c0", label: O.radar ? "Regenradar aus" : "Regenradar an", sub: "RainViewer-Radar über der Karte", fn: () => { closeMenu(); return toggleRadar(); } },
    { icon: "☰", color: "#1474ff", label: "Fahrtenbuch", sub: RIDE ? `läuft: ${de(RIDE.dist, 1)} km` : "alle Fahrten · als Bild teilen", fn: () => openRides() },
    { icon: "🔧", color: "#455a64", label: "Wartung", sub: (() => { const n = maintNext(); return n ? `${n.d.t}: ${n.s.txt}` : ""; })(), fn: () => openMaint() },
    sosNumbers() ? { icon: "SOS", color: "#c62828", label: "Notruf-SMS senden", sub: "mit 10 s Countdown an " + sosNumbers(), fn: () => { closeMenu(); crashAlarm("manuell ausgelöst", false, 10); return "Notruf"; } } : null,
    { icon: "◉", color: "#8d6e3f", label: "POIs auswählen", sub: "welche Orte angezeigt werden · aktuell " + poiSelSummary(), fn: () => openPoiSel() },
    { icon: "π", color: "#8d6e3f", label: "POIs in der Nähe laden", sub: "Tische, Wasser, Hütten, Tanken · 6 km", fn: () => { closeMenu(); return nearFetch(true); } },
    { icon: "●", color: "#d92626", label: S.recording ? "GPX-Aufnahme stoppen" : "GPX-Aufnahme starten", sub: S.recording ? `${de(S.recKm, 1)} km aufgezeichnet` : "Fahrt als Track speichern", fn: () => { closeMenu(); return toggleRec(); } },
    { icon: "↥", color: "#00897b", label: "GPX-Bibliothek", sub: "Tracks laden, umbenennen, löschen · importieren", fn: () => openLibrary() },
    { icon: "◧", color: "#00897b", label: "Home-Design wechseln", sub: "aktuell: " + ({ rund: "Rund", race: "Race", klassik: "Klassik" })[O.homeDesign || "rund"], fn: () => { closeMenu(); const d = ["rund", "race", "klassik"]; O.homeDesign = d[(d.indexOf(O.homeDesign || "rund") + 1) % 3]; saveOpts(); UI.home = 1; goPage("home"); toast("Home-Design: " + ({ rund: "Rund", race: "Race", klassik: "Klassik" })[O.homeDesign]); return O.homeDesign; } },
    { icon: "⇄", color: "#00897b", label: `Home ${UI.home === 1 ? 2 : 1} anzeigen`, sub: "zweites Home-Layout", fn: () => { closeMenu(); return toggleHome(); } },
    { icon: "◐", color: "#37474f", label: isNight() ? "Tagmodus" : "Nachtmodus", sub: "Anzeige umschalten", fn: () => { closeMenu(); return toggleTheme(); } },
    { icon: "🔧", color: "#455a64", label: "Fehlerspeicher lesen", sub: obdLive() ? "über den OBD-Dongle" : "OBD nicht verbunden", fn: () => { closeMenu(); return readDtc(); } },
    S.dtc && S.dtc.length ? { icon: "✕", color: "#c62828", label: "Fehlerspeicher löschen", sub: "Motorkontrollleuchte aus, Ursache bleibt", fn: () => openMenu("Fehler wirklich löschen?", [{ icon: "✓", color: "#c62828", label: "Ja, löschen", fn: () => { closeMenu(); return clearDtc(); } }, { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }], UI.menu) } : null,
    { icon: "☰", color: "#455a64", label: "Profil wechseln", sub: "aktuell: " + O.label, fn: () => openMenu("Profil wechseln", Object.keys(PROFILE_DEF).map((k) => ({ icon: SAVE.profiles[k].label[0], color: k === SAVE.profile ? "#1474ff" : "#5b6472", label: SAVE.profiles[k].label, sub: PROFILE_DEF[k].sub, fn: () => { closeMenu(); return switchProfile(k); } })), UI.menu) },
    { icon: "▶", color: "#7b3fe4", label: SAVE.demo ? "Demo beenden" : "Demo-Fahrt starten", sub: "simulierte T7 auf der Route", fn: () => { closeMenu(); return toggleDemo(); } },
  ].filter(Boolean);
  return openMenu("Schnellmenü", items);
}
function openReportMenu(parent = null) { return openMenu("Gefahr melden", Object.keys(RTYPES).map((k) => ({ icon: "!", color: k === "fire" ? "#c62828" : "#e08600", label: RTYPES[k], sub: "an deiner Position speichern", fn: () => { closeMenu(); return addReport(k); } })), parent); }
function openNavMenu(parent) {
  const items = Object.keys(CAT).map((c) => { const q = poiAhead(c); return q ? { icon: CAT[c].g, color: CAT[c].color, label: q.name, sub: `${CAT[c].label} · ${fmtDist(q.ds)} auf der Route`, fn: () => { UI.nav = q; closeMenu(); toast("Navigation: " + q.name); say("Navigation zu " + q.name); return "Navigation: " + q.name; } } : null; }).filter(Boolean);
  if (!items.length) { toast("Keine POIs vor dir auf der Route"); return "keine POIs"; }
  return openMenu("Navigieren zu", items, parent);
}

// ---------------------------------------------------------------- Modul 29-poi-auswahl-routenliste.js
// ---- POI-Auswahl: Hauptschalter, Kategorien einzeln, Schnellwahl
const PS = { open: false, sel: 0 };
function poiSelSummary() { poiMigrate(O); if (O.poiShow === "aus") return "aus"; const on = PSEL_CATS.filter((c) => c !== "camera" && !O.poiOff.includes(c)).length, all = PSEL_CATS.length - 1; return on === all ? "alle" : on === 0 ? "keine" : `${on} von ${all}`; }
function psItems() {
  return [{ k: "master" }].concat(PSEL_CATS.map((c) => ({ k: "cat", c })), [{ k: "p", p: "alle", t: "Alle" }, { k: "p", p: "pause", t: "Pause" }, { k: "p", p: "versorgung", t: "Versorgung" }, { k: "p", p: "keine", t: "Keine" }]);
}
function openPoiSel() { if (UI.menu) closeMenu(); poiMigrate(O); PS.open = true; PS.sel = 0; renderPoiSel(); return "POIs auswählen"; }
function closePoiSel() { PS.open = false; renderPoiSel(); if (UI.page === "setup") renderSetup(); return "POI-Auswahl zu"; }
function poiSelChanged() { saveOpts(); UI.ckKey = ""; if (UI.ckPoiRow !== (O.poiShow !== "aus" && nextPoiCandidates())) buildHome(); renderCkPois(); renderPoiSel(); if (RP.open) renderRoutePois(true); }
function psToggle(it) {
  if (it.k === "master") { O.poiShow = O.poiShow === "aus" ? "alle" : "aus"; toast(O.poiShow === "aus" ? "POIs aus" : "POIs an"); }
  else if (it.k === "cat") {
    if (it.c === "camera") { O.camWarn = (O.camWarn || "aus") === "aus" ? "karte" : "aus"; toast(O.camWarn === "aus" ? "Blitzer aus" : "Blitzer auf der Karte (Warnung: Setup → Warnungen)"); }
    else { const off = O.poiOff, i = off.indexOf(it.c); if (i >= 0) off.splice(i, 1); else off.push(it.c); if (O.poiShow === "aus") O.poiShow = "alle"; toast(`${CAT[it.c].label}: ${i >= 0 ? "an" : "aus"}`); }
  } else {
    const set = it.p === "alle" ? null : it.p === "keine" ? [] : POI_SETS[it.p];
    O.poiOff = set ? PSEL_CATS.filter((c) => c !== "camera" && !set.includes(c)) : []; O.poiShow = "alle"; toast("POIs: " + it.t);
  }
  poiSelChanged(); return it.k === "cat" ? CAT[it.c].label : it.t || "POIs";
}
function psSolo(it) {
  if (!it || it.k !== "cat" || it.c === "camera") return "–";
  O.poiOff = PSEL_CATS.filter((c) => c !== "camera" && c !== it.c); O.poiShow = "alle"; navigator.vibrate && navigator.vibrate(30);
  toast(`Nur noch ${CAT[it.c].label}`); poiSelChanged(); return "nur " + CAT[it.c].label;
}
function poiCount(c) { let n = 0; for (const q of POIS) if (q.cat === c) n++; for (const q of NEAR) if (q.cat === c) n++; for (const q of WPTS) if (q.cat === c) n++; return n; }
function renderPoiSel() {
  const el = $("poisel");
  if (!PS.open) { el.hidden = true; el.innerHTML = ""; return; }
  const items = psItems(); PS.sel = clamp(PS.sel, 0, items.length - 1);
  const master = O.poiShow !== "aus", sel = (i) => i === PS.sel ? " sel" : "";
  let h = `<div class="psbox"><div class="pshead"><b>POIs anzeigen</b><button data-x="close">✕</button></div>
    <div class="psmaster${sel(0)}" data-i="0"><div><b>${master ? "POIs sind an" : "POIs sind aus"}</b><small>auf Karte, Home und in der Nähe-Suche</small></div><i class="sw${master ? " on" : ""}"></i></div>
    <div class="psgrid${master ? "" : " off"}">`;
  items.forEach((it, i) => { if (it.k !== "cat") return; const c = CAT[it.c], on = poiVisible(it.c) || (!master && it.c !== "camera" && !O.poiOff.includes(it.c)), n = poiCount(it.c);
    h += `<div class="pst${on ? " on" : ""}${sel(i)}" data-i="${i}" style="--pc:${c.color}"><i>${iconSvg(it.c)}</i><div><b>${esc(c.short || c.label)}</b><small>${it.c === "camera" ? (O.camWarn === "warnen" ? "sichtbar + Warnung" : on ? "sichtbar" : "ausgeblendet") : on ? (n ? `sichtbar · ${n}` : "sichtbar") : "ausgeblendet"}</small></div><span class="tick">${on ? "✓" : ""}</span></div>`; });
  h += `</div><div class="pspre">${items.map((it, i) => it.k === "p" ? `<span class="${sel(i).trim()}" data-i="${i}">${it.t}</span>` : "").join("")}</div>
    <div class="psfoot"><b>Antippen:</b> ein-/ausblenden · <b>lang drücken:</b> nur diese Art zeigen · Lenker: ▲/▼ wählen · Grün ein/aus · Grün lang: nur diese · Rot schließen</div></div>`;
  el.innerHTML = h; el.hidden = false;
  el.onclick = (e) => { if (e.target === el) closePoiSel(); };
  el.querySelectorAll("[data-i]").forEach((n) => {
    n.onclick = (e) => { e.stopPropagation(); if (n._long) { n._long = false; return; } PS.sel = +n.dataset.i; psToggle(items[PS.sel]); };
    if (n.classList.contains("pst")) {   // lang drücken: nur diese Art
      n.onpointerdown = () => { clearTimeout(n._t); n._t = setTimeout(() => { n._long = true; PS.sel = +n.dataset.i; psSolo(items[PS.sel]); }, 550); };
      n.onpointerup = n.onpointerleave = n.onpointercancel = () => clearTimeout(n._t);
    }
  });
  el.querySelector("[data-x=close]").onclick = (e) => { e.stopPropagation(); closePoiSel(); };
}
function psMove(d) { const n = psItems().length; PS.sel = (PS.sel + d + n) % n; renderPoiSel(); const it = psItems()[PS.sel]; return it.k === "cat" ? CAT[it.c].label : it.k === "master" ? "POIs an/aus" : it.t; }
$("mbPoiSel").onclick = (e) => { e.stopPropagation(); openPoiSel(); };
$("ckPoiSel").onclick = (e) => { e.stopPropagation(); openPoiSel(); };
// Mini-Knopf auf der Home-Karte, wenn die POI-Reihe ausgeblendet ist: POIs direkt wieder an (keine Art gewählt → Auswahl öffnen)
$("ckPoiOn").onclick = (e) => { e.stopPropagation(); poiMigrate(O);
  if (O.poiShow === "aus") { O.poiShow = "alle"; toast("POIs an"); }
  if (!nextPoiCandidates()) return openPoiSel();
  poiSelChanged(); };
// ---- Alle POIs entlang der Route: Liste mit Kategorie-Filter, nur voraus / ganze Route
const RP = { open: false, f: "alle", ahead: true, sel: 0, rows: [] };
const RP_ORDER = ["fuel", "food", "water", "table", "shelter", "toilet", "view", "camping", "camera", "gpx"];
function rpAll() {
  if (!R) return [];
  const pos = S.dist != null && S.off < 1500 ? S.dist : null;
  return POIS.concat(WPTS).filter((q) => q.d != null && CAT[q.cat] && q.off <= (q.cat === "fuel" || q.cat === "camping" ? 2500 : q.cat === "camera" ? 80 : 1500) && (q.cat !== "camera" || poiVisible("camera")))
    .map((q) => ({ q, ds: pos != null ? q.d - pos : null })).sort((a, b) => a.q.d - b.q.d);
}
function openRoutePois() {
  if (!R) { toast("Erst eine Route laden"); return "keine Route"; }
  if (UI.menu) closeMenu();
  RP.open = true; RP.sel = 0; renderRoutePois();
  if (!POIS.length) rpFetch(false);
  return "POIs entlang der Route";
}
// POIs für die aktuelle Route (neu) holen – bei Navigation über die Navigations-Abfrage, sonst für den GPX-Track
function rpFetch(force) {
  if (!NATIVE || !R) return;
  if (NAV && R.ll) { NAV.poiTag = "nav:r" + Math.round(now()); NAV.poiT = now(); call("fetchPoisFor", JSON.stringify(R.ll.filter((_, i) => i % 4 === 0 || i === R.ll.length - 1)), NAV.poiTag); }
  else call("fetchPois", !!force);
  toast("Lade POIs entlang der Route aus OpenStreetMap …");
}
function closeRoutePois() { RP.open = false; renderRoutePois(); return "Liste zu"; }
function renderRoutePois(keep) {
  const el = $("rpois"), prevList = el.querySelector(".rplist"), prevScroll = prevList ? prevList.scrollTop : 0;
  if (!RP.open || !R) { el.hidden = true; el.innerHTML = ""; RP.open = false; return; }
  const all = rpAll(), hasPos = all.some((r) => r.ds != null);
  const base = RP.ahead && hasPos ? all.filter((r) => r.ds > -50) : all;
  const cnt = {}; base.forEach((r) => cnt[r.q.cat] = (cnt[r.q.cat] || 0) + 1);
  const cats = RP_ORDER.filter((c) => cnt[c]); if (RP.f !== "alle" && !cnt[RP.f]) RP.f = "alle";
  const rows = RP.f === "alle" ? base : base.filter((r) => r.q.cat === RP.f); RP.rows = rows;
  RP.sel = clamp(RP.sel, 0, Math.max(0, rows.length - 1));
  const totKm = R.L / 1000;
  el.hidden = false;
  el.innerHTML = `<div class="rpbox"><div class="rphead"><div><b>POIs entlang der Route</b><small>${esc(R.name || "Route")} · ${de(totKm, totKm < 100 ? 1 : 0)} km · ${base.length} ${RP.ahead && hasPos ? "vor dir" : "insgesamt"}</small></div>
    <div style="display:flex;gap:.8cqw">${hasPos ? `<button data-x="ahead" class="${RP.ahead ? "on" : ""}">${RP.ahead ? "Nur voraus" : "Ganze Route"}</button>` : ""}${NATIVE ? `<button data-x="reload">⟳ neu laden</button>` : ""}<button data-x="close">✕</button></div></div>
    <div class="rpchips"><span data-f="alle" class="${RP.f === "alle" ? "on" : ""}">Alle <em>${base.length}</em></span>${cats.map((c) => `<span data-f="${c}" class="${RP.f === c ? "on" : ""}"><i style="background:${CAT[c].color}"></i>${esc(CAT[c].short || CAT[c].label)} <em>${cnt[c]}</em></span>`).join("")}</div>
    <div class="rplist">${rows.length ? rows.slice(RP.w0 = Math.max(0, Math.min(RP.sel - 40, rows.length - 120)), RP.w0 + 120).map((r, k) => { const i = RP.w0 + k, q = r.q, c = CAT[q.cat], nm = q.name === c.label ? (q.info || c.label) : q.name;
      const sub = [c.label !== nm ? c.label : "", q.name !== c.label ? q.info : "", `bei km ${de(q.d / 1000, 1)}`, q.off > 80 ? fmtDist(q.off) + " neben der Route" : ""].filter(Boolean).join(" · ");
      const dist = r.ds == null ? `<span class="num">${de(q.d / 1000, q.d < 100000 ? 1 : 0)}</span><small>km ab Start</small>` : r.ds < -50 ? `<span class="num">${fmtDist(-r.ds)}</span><small>hinter dir</small>` : `<span class="num">${fmtDist(Math.max(0, r.ds))}</span><small>voraus</small>`;
      return `<div class="rpi${i === RP.sel ? " sel" : ""}${r.ds != null && r.ds < -50 ? " past" : ""}" data-i="${i}"><i style="background:${c.color}">${iconSvg(q.cat)}</i><div class="t"><b>${esc(nm)}</b><small>${esc(sub)}</small></div><div class="d">${dist}</div></div>`; }).join("") + (rows.length > RP.w0 + 120 ? `<div class="rpempty" style="margin:1cqh auto;font-size:2.2cqh">… ${rows.length - RP.w0 - 120} weitere – ▼ weiterblättern oder Filter wählen</div>` : "")
      : `<div class="rpempty">${POIS.length ? "Keine POIs in dieser Auswahl." : NATIVE ? "Noch keine POIs geladen.<br>„⟳ neu laden“ holt sie aus OpenStreetMap." : "Keine POIs geladen."}</div>`}</div>
    <div class="rpfoot">▲/▼ wählen · Grün: auf der Karte zeigen · Fahne: Filter · Rec: voraus/ganze Route · Rot: schließen</div></div>`;
  el.onclick = (e) => { if (e.target === el) closeRoutePois(); };
  el.querySelectorAll(".rpchips span").forEach((sp) => sp.onclick = () => { RP.f = sp.dataset.f; RP.sel = 0; renderRoutePois(); });
  el.querySelectorAll(".rphead button").forEach((b) => b.onclick = () => { const x = b.dataset.x; if (x === "close") closeRoutePois(); else if (x === "ahead") { RP.ahead = !RP.ahead; RP.sel = 0; renderRoutePois(); } else if (x === "reload") rpFetch(true); });
  el.querySelectorAll(".rpi").forEach((r) => r.onclick = () => { RP.sel = +r.dataset.i; rpOpen(); });
  const list = el.querySelector(".rplist"), sel = list.querySelector(".rpi.sel");
  if (keep) { list.scrollTop = prevScroll; return; }   // Live-Aktualisierung: Scrollposition behalten
  if (sel) { const top = sel.offsetTop - list.offsetTop, hh = sel.offsetHeight; if (top + hh > list.scrollTop + list.clientHeight) list.scrollTop = top + hh - list.clientHeight + 4; else if (top < list.scrollTop) list.scrollTop = Math.max(0, top - 4); }
}
function rpMove(d) { const n = RP.rows.length; if (!n) return "–"; RP.sel = (RP.sel + d + n) % n; renderRoutePois(); return RP.rows[RP.sel].q.name; }
function rpCycle() { const all = rpAll(), hasPos = all.some((r) => r.ds != null), base = RP.ahead && hasPos ? all.filter((r) => r.ds > -50) : all; const k = ["alle"].concat(RP_ORDER.filter((c) => base.some((r) => r.q.cat === c))); RP.f = k[(k.indexOf(RP.f) + 1) % k.length]; RP.sel = 0; renderRoutePois(); return RP.f === "alle" ? "Alle" : CAT[RP.f].label; }
function rpOpen() { const r = RP.rows[RP.sel]; if (!r) return "–"; closeRoutePois(); goPage("karte"); S.free = true; UI.mapMode = UI.mapMode === "overview" ? "follow" : UI.mapMode; UI.zoom = Math.max(UI.zoom, 14); if (r.q.x != null) { S.panX = r.q.x; S.panY = r.q.y; } openPoi({ kind: "poi", ref: r.q }); return r.q.name; }
$("maintTile").onclick = () => openMaint();
$("voltTile").onclick = () => openBattery();
$("ridesBtn").onclick = (e) => { e.stopPropagation(); openRides(); };
setTimeout(() => { renderMaintTile(); syncCrash(); const n = maintNext(); if (n && n.s.due) toast(`Wartung fällig: ${n.d.t}`); }, 4000);
setInterval(renderMaintTile, 60000);
$("mbPois").onclick = (e) => { e.stopPropagation(); openRoutePois(); };
function posLL() { if (SAVE.demo && P0 && isFinite(S.x)) return toLL(S.x, S.y); return gpsLive() ? [S.gps.lat, S.gps.lon] : null; }
function addReport(type) { const p = posLL(); if (!p) { toast("Noch keine GPS-Position"); return "kein GPS"; } REPORTS.push({ type, lat: p[0], lon: p[1], t: Date.now() }); store.set("t7reports", REPORTS); buildBoxes(); toast("Gemeldet: " + RTYPES[type]); say("Gespeichert: " + RTYPES[type]); return "Gemeldet: " + RTYPES[type]; }
function saveWaypoint() { const p = posLL(); if (!p) { toast("Noch keine GPS-Position"); return "kein GPS"; } MARKS.push({ lat: p[0], lon: p[1], n: MARKS.length + 1 }); store.set("t7marks", MARKS); if (S.recording) { S.track.wpts = (S.track.wpts || []).concat([{ lat: p[0], lon: p[1], name: "Wegpunkt " + MARKS.length }]); if (NATIVE && !SAVE.demo) call("recWaypoint", p[0], p[1], "Wegpunkt " + MARKS.length); } toast(`Wegpunkt ${MARKS.length} gespeichert`); say("Wegpunkt gespeichert"); return "Wegpunkt " + MARKS.length; }
// ---- Fahrtbilanz: Stand der Statistik beim Start der Aufnahme merken (übersteht Neustarts), beim Stoppen Differenz zeigen
function recSnapStart() { S.recSnap = { t: Date.now(), dist: ST.dist, moving: ST.moving, curL: ST.curL, curR: ST.curR, altUp: ST.altUp, vmax: 0 }; store.set("t7recsnap", S.recSnap); }
function rideSummary() {
  const sn = S.recSnap || store.get("t7recsnap", null);
  const km = sn && ST.dist >= sn.dist ? ST.dist - sn.dist : S.recKm;
  const mov = sn && ST.moving >= sn.moving ? ST.moving - sn.moving : 0;
  return { km, dur: sn ? (Date.now() - sn.t) / 1000 : 0, mov, avg: mov > 20 ? km / (mov / 3600) : 0, vmax: sn ? sn.vmax : 0,
    curL: sn ? Math.max(0, ST.curL - sn.curL) : 0, curR: sn ? Math.max(0, ST.curR - sn.curR) : 0, up: sn ? Math.max(0, ST.altUp - sn.altUp) : 0 };
}
const durTxt = (sec) => sec >= 3600 ? hm(sec) + " h" : `${Math.floor(sec / 60)} min ${String(Math.round(sec % 60)).padStart(2, "0")} s`;
function showSummary(b, file) {
  store.set("t7recsnap", null); S.recSnap = null;
  const row = (icon, label, sub) => ({ icon, color: "#455a64", label, sub, fn: () => closeMenu() });
  openMenu("Fahrtbilanz", [
    row("km", `${de(b.km, 1)} km`, `in ${durTxt(b.dur)} · davon ${durTxt(b.mov)} in Bewegung`),
    row("Ø", `Schnitt ${de(b.avg)} km/h`, `Spitze ${de(b.vmax)} km/h`),
    row("↑", `${de(b.up)} Höhenmeter bergauf`, "aus GPS-Höhe"),
    row("↪", `${b.curL + b.curR} Kurven`, `${b.curL} links · ${b.curR} rechts (ab 45°, nur auf Routen)`),
    row("✓", file ? "GPX gespeichert" : "Speichern fehlgeschlagen", file || "", ),
  ]);
  say(`Fahrt beendet. ${de(b.km, 1)} Kilometer in ${Math.round(b.dur / 60)} Minuten, Schnitt ${Math.round(b.avg)}.`, 1);
}
function toggleRec() {
  S.recording = !S.recording;
  if (S.recording) { S.track = []; S.recKm = 0; recSnapStart(); if (NATIVE && !SAVE.demo) call("recStart"); toast("GPX-Aufnahme läuft"); say("Aufnahme gestartet"); return "GPX-Aufnahme gestartet"; }
  const bilanz = rideSummary();
  // in der App schreibt Android die Datei laufend mit (überlebt Neustarts); hier nur abschließen
  if (NATIVE && !SAVE.demo) { const f = call("recStop"); showSummary(bilanz, f); return f ? "GPX gespeichert" : "Speichern fehlgeschlagen"; }
  const name = "T7_" + new Date().toISOString().slice(0, 16).replace("T", "_").replace(":", "-") + ".gpx";
  const w = (S.track.wpts || []).map((p) => `<wpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}"><name>${esc(p.name)}</name></wpt>`).join("\n");
  const pts = S.track.map((p) => `<trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}">${isNaN(p.ele) ? "" : `<ele>${p.ele.toFixed(1)}</ele>`}<time>${p.t}</time></trkpt>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="T7Nav" xmlns="http://www.topografix.com/GPX/1/1">\n${w}\n<trk><name>${name}</name><trkseg>\n${pts}\n</trkseg></trk>\n</gpx>\n`;
  if (NATIVE) call("saveGpx", name, xml);
  toast(`Gespeichert: ${name} · ${de(S.recKm, 1)} km`); return "GPX gespeichert";
}
function toggleHome() { UI.home = UI.home === 1 ? 2 : 1; if (UI.page === "home") buildHome(); return "Home " + UI.home; }
function toggleTheme() { O.theme = isNight() ? "tag" : "nacht"; saveOpts(); if (UI.page === "setup") renderSetup(); return isNight() ? "Nachtmodus" : "Tagmodus"; }
function readDtc() { if (SAVE.demo) { S.dtc = []; renderDtc(); toast("Demo: keine Fehler"); return "Demo"; } if (!NATIVE || !obdLive()) { toast("OBD-Dongle nicht verbunden"); return "kein OBD"; } call("readDtc"); toast("Lese Fehlerspeicher …"); return "Fehler lesen"; }
function clearDtc() { if (!NATIVE || !obdLive()) { toast("OBD-Dongle nicht verbunden"); return "kein OBD"; } call("clearDtc"); return "Fehler löschen"; }

// ---------------------------------------------------------------- Modul 30-lenkerschalter.js
// ============================================================  Lenkerschalter: Wirkung je Seite
function ctx(btn) {
  if (CR.open) return { s: "Notruf abbrechen", fn: crashCancel };   // Sturzalarm: jede Taste bricht ab
  if (UI.search) {
    if (btn === "PLUS") return { s: "Auswahl hoch", fn: () => searchMove(-1), rep: true };
    if (btn === "MINUS") return { s: "Auswahl runter", fn: () => searchMove(1), rep: true };
    if (btn === "OK") return { s: "Ziel wählen", fn: searchOk };
    if (btn === "BACK" || btn === "NEXT") return { s: "Suche schließen", fn: closeSearch };
  }
  if (DEST && !UI.menu && UI.page === "karte") {
    if (btn === "OK") return { s: "Route berechnen", fn: destGo };
    if (btn === "BACK") return { s: "Ziel verwerfen", fn: closeDest };
    if (btn === "PLUS" || btn === "MINUS") return { s: "Routenprofil", fn: () => destProfile(btn === "PLUS" ? -1 : 1) };
  }
  if (UI.poi && !UI.menu && UI.page === "karte") {
    if (btn === "OK") return { s: "Hierhin navigieren", fn: poiNavigate };
    if (btn === "BACK") return { s: "Info schließen", fn: closePoi };
  }
  if (SH.open && !UI.menu) return sheetCtx(btn);
  if (PS.open && !UI.menu) {
    if (btn === "PLUS") return { s: "Auswahl hoch", fn: () => psMove(-1), rep: true };
    if (btn === "MINUS") return { s: "Auswahl runter", fn: () => psMove(1), rep: true };
    if (btn === "OK") return { s: "Ein/aus", l: "Nur diese Art", fn: () => psToggle(psItems()[PS.sel]), lfn: () => psSolo(psItems()[PS.sel]) };
    if (btn === "BACK" || btn === "NEXT") return { s: "Schließen", fn: closePoiSel };
  }
  if (RP.open && !UI.menu) {
    if (btn === "PLUS") return { s: "Auswahl hoch", fn: () => rpMove(-1), rep: true };
    if (btn === "MINUS") return { s: "Auswahl runter", fn: () => rpMove(1), rep: true };
    if (btn === "OK") return { s: "Auf der Karte zeigen", fn: rpOpen };
    if (btn === "FLAG") return { s: "Filter wechseln", fn: rpCycle };
    if (btn === "REC") return { s: RP.ahead ? "Ganze Route" : "Nur voraus", fn: () => { RP.ahead = !RP.ahead; RP.sel = 0; renderRoutePois(); return RP.ahead ? "nur voraus" : "ganze Route"; } };
    if (btn === "BACK" || btn === "NEXT") return { s: "Liste schließen", fn: closeRoutePois };
  }
  if (UI.menu) {
    if (btn === "PLUS") return { s: "Auswahl hoch", fn: () => menuMove(-1), rep: true };
    if (btn === "MINUS") return { s: "Auswahl runter", fn: () => menuMove(1), rep: true };
    if (btn === "OK") return { s: "Bestätigen", fn: menuOk };
    if (btn === "BACK") return { s: UI.menu.parent ? "Zurück" : "Schließen", fn: menuBack };
    if (btn === "NEXT") return { s: "Menü schließen", fn: closeMenu };
  }
  const p = UI.page;
  if (p === "lib" && !UI.menu) {
    if (btn === "PLUS") return { s: "Auswahl hoch", fn: () => libMove(-1), rep: true };
    if (btn === "MINUS") return { s: "Auswahl runter", fn: () => libMove(1), rep: true };
    if (LIB.selMode) {
      if (btn === "OK") return { s: "Track an-/abwählen", l: "Gewählte löschen", fn: libTogglePick, lfn: libDeletePicked };
      if (btn === "FLAG") return { s: "Alle / keine", fn: () => libSelAction("all") };
      if (btn === "REC") return { s: "Auswahl beenden", fn: () => libSelAction("done") };
    }
    if (btn === "FLAG") return { s: "Filter: " + LIBF[{ alle: "import", import: "aufnahme", aufnahme: "alle" }[LIB.filter || "alle"]], fn: libCycleFilter };
    if (btn === "REC") return { s: "Mehrere auswählen", fn: () => libSelAction("on") };
    if (btn === "OK") { const r = libRow(); const multi = r && !r.pt && r.it.parts && r.it.parts.length > 1;
      return { s: multi ? (LIB.open === r.it.path ? "Zuklappen" : "Strecken zeigen") : "Track laden", l: "Umbenennen / Löschen", fn: libLoadSel, lfn: () => { const it = libCur(); if (!it) return "–"; return openMenu(it.name, [{ icon: "✎", color: "#455a64", label: "Umbenennen", fn: () => { closeMenu(); return libRenameSel(); } }, { icon: "✕", color: "#c62828", label: "Löschen", fn: () => libDeleteSel() }, { icon: "＋", color: "#00897b", label: "GPX importieren", fn: () => { closeMenu(); return pickGpx(); } }, { icon: "☰", color: "#455a64", label: "Schnellmenü", fn: () => openQuick() }]); } }; }
  }
  if (btn === "NEXT") return { s: "Nächste Seite", l: "Vorige Seite", fn: () => goPage(1), lfn: () => goPage(-1) };
  if (btn === "PREV") return { s: "Vorige Seite", fn: () => goPage(-1) };
  if (btn === "FLAG" && p === "setup") return { s: "Nächste Rubrik", l: "Vorige Rubrik", fn: () => setupNextGroup(1), lfn: () => setupNextGroup(-1) };
  if (btn === "FLAG") return p === "road" ? { s: "Trip +10 m", fn: () => { S.rb.corr += .01; return "Trip +10 m"; }, rep: true } : { s: "Gefahr melden", l: "Wegpunkt", fn: () => openReportMenu(), lfn: saveWaypoint };
  if (btn === "REC") return p === "road" ? { s: "Trip −10 m", fn: () => { S.rb.corr -= .01; return "Trip −10 m"; }, rep: true } : { s: S.recording ? "GPX stoppen" : "GPX aufnehmen", l: "Norden/Fahrtrichtung", fn: toggleRec, lfn: () => { UI.mapMode = UI.mapMode === "north" ? "follow" : "north"; S.free = false; toast(VAL.mapModeTxt()); return VAL.mapModeTxt(); } };
  if (btn === "OK") {
    const q = { l: "Schnellmenü", lfn: openQuick };
    if (p === "home") return { s: `Home ${UI.home === 1 ? 2 : 1}`, fn: toggleHome, ...q };
    if (p === "karte") return { s: "Ansicht wechseln", fn: () => { const m = ["follow", "north", "overview"]; UI.mapMode = m[(m.indexOf(UI.mapMode) + 1) % 3]; S.free = false; toast(VAL.mapModeTxt()); return VAL.mapModeTxt(); }, ...q };
    if (p === "road") return { s: "Teilstrecke null", fn: () => { S.rb.partMark = rbTotalKm(); return "Teilstrecke null"; }, ...q };
    if (p === "car") return { s: "Fehler lesen", fn: readDtc, ...q };
    if (p === "stats") return { s: "Ansage Bilanz", fn: sayStats, ...q };
    return { s: "Wert ändern", fn: setupActivate, ...q };
  }
  if (btn === "BACK") {
    const n = { l: "Tag / Nacht", lfn: toggleTheme };
    if (p === "karte") return { s: "Zentrieren", fn: () => { S.free = false; if (UI.mapMode === "overview") UI.mapMode = "follow"; return "zentriert"; }, ...n };
    if (p === "road") return { s: "Auto-Scroll", fn: () => { UI.rbOffset = 0; return "Roadbook folgt"; }, ...n };
    if (p === "home") return { s: "Zur Karte", fn: () => goPage("karte"), ...n };
    return { s: "Zu Home", fn: () => goPage("home"), ...n };
  }
  const up = btn === "PLUS", d = up ? 1 : -1;
  if (p === "home") return O.homeSide || UI.home === 1 ? { s: up ? "Zoom +" : "Zoom −", fn: () => { UI.miniZoom = clamp(UI.miniZoom + d, 10, 18); return "Zoom " + UI.miniZoom; }, rep: true } : { s: up ? "Home 2" : "Home 1", fn: () => { UI.home = up ? 2 : 1; buildHome(); return "Home " + UI.home; } };
  if (p === "karte") return { s: up ? "Zoom +" : "Zoom −", fn: () => { UI.zoom = clamp(UI.zoom + d, 8, 18); return "Zoom " + UI.zoom; }, rep: true };
  if (p === "road") return { s: up ? "Box vor" : "Box zurück", fn: () => { UI.rbOffset = clamp(UI.rbOffset + d, -rbAutoIndex(), Math.max(0, BOXES.length - 1 - rbAutoIndex())); return "Roadbook"; }, rep: true };
  if (p === "car") return { s: up ? "Fehler hoch" : "Fehler runter", fn: () => { UI.carSel = clamp(UI.carSel - d, 0, Math.max(0, (S.dtc || []).length - 1)); renderDtc(); return "Auswahl"; } };
  if (p === "stats") return { s: up ? "Diagramm vor" : "Diagramm zurück", fn: () => { UI.statsChart = (UI.statsChart + (up ? 1 : 2)) % 3; drawStats(); return "Diagramm"; } };
  return { s: up ? "Auswahl hoch" : "Auswahl runter", fn: () => { UI.setSel = (UI.setSel - d + OPTS.length) % OPTS.length; renderSetup(); return OPTS[UI.setSel].label; }, rep: true };
}
function sayStats() { const avg = ST.moving > 30 ? ST.dist / (ST.moving / 3600) : 0; const t = `${de(ST.dist, 1)} Kilometer in ${Math.round(ST.moving / 60)} Minuten, Schnitt ${Math.round(avg)}, maximal ${Math.round(ST.vmax)}, ${ST.curL + ST.curR} Kurven`; toast(t); say(t); return "Bilanz"; }

// ---- Tasten: kurz / lang / halten
const BTNS = ["BACK", "PLUS", "OK", "MINUS", "NEXT", "PREV", "FLAG", "REC"];
const BTN_NAME = { BACK: "Rot oben ✕", PLUS: "Weiß ▲", OK: "Grün OK", MINUS: "Gelb ▼", NEXT: "Blau ▶", PREV: "◀ (andere Fernbed.)", FLAG: "Rot hinten ⚑", REC: "Gelb hinten ●" };
const DEF_KEYS = {
  BACK: ["ESCAPE", "DEL", "BUTTON_B"], PLUS: ["DPAD_UP", "VOLUME_UP", "MEDIA_NEXT", "PLUS"], OK: ["ENTER", "NUMPAD_ENTER", "DPAD_CENTER", "BUTTON_A", "MEDIA_PLAY_PAUSE"],
  MINUS: ["DPAD_DOWN", "VOLUME_DOWN", "MEDIA_PREVIOUS", "MINUS"], NEXT: ["DPAD_RIGHT", "BUTTON_R1"], PREV: ["DPAD_LEFT", "BUTTON_L1"], FLAG: ["F6", "M", "BUTTON_X"], REC: ["F7", "R", "BUTTON_Y"],
};
let keyMap = Object.assign(clone(DEF_KEYS), store.get("t7keysApp", {}));
const btnFor = (code) => BTNS.find((b) => (keyMap[b] || []).includes(code));
const held = {};
function run(btn, long, h) { const fn = long ? h.c.lfn : h.c.fn; if (fn) fn(); }
// Eine Schwelle für „lang gedrückt“ überall (Timer, Android-Zeitstempel, Wiederholungs-Ereignis) – einstellbar, Standard 600 ms (handschuhtauglich)
const longMs = () => O.longMs || 600;
// verlorenes Loslassen (App pausiert, Suchfeld übernimmt Tasten) darf die Taste nicht dauerhaft blockieren
function releaseAll() { for (const b in held) { clearTimeout(held[b].timer); delete held[b]; } }
document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAll(); });
window.addEventListener("blur", releaseAll);
function btnDown(btn, t) {
  if (held[btn]) { if (now() - held[btn].tj < 5000) return; clearTimeout(held[btn].timer); delete held[btn]; }   // älter als 5 s: hing fest, neu beginnen
  const c = ctx(btn), h = held[btn] = { c, long: false, rep: 0, timer: 0, t0: t, tj: now() };
  if (c.rep && NATIVE) { run(btn, false, h); }
  else if (c.rep) { run(btn, false, h); const again = () => { if (held[btn] !== h) return; h.rep++; run(btn, false, h); h.timer = setTimeout(again, h.rep > 12 ? 70 : 140); }; h.timer = setTimeout(again, 420); }
  else if (c.lfn) h.timer = setTimeout(() => { if (held[btn] !== h) return; h.long = true; run(btn, true, h); }, longMs());
}
function btnUp(btn, t) {
  const h = held[btn]; if (!h) return; clearTimeout(h.timer); delete held[btn];
  if (h.c.rep || h.long) return;
  // Druckdauer nach Android-Zeitstempeln: robust, auch wenn die Oberfläche gerade viel rechnet
  const dur = t != null && h.t0 != null ? t - h.t0 : now() - h.tj;
  if (h.c.lfn && dur >= longMs()) { h.long = true; run(btn, true, h); }
  else run(btn, false, h);
}
const WEB2ANDROID = { ArrowUp: "DPAD_UP", ArrowDown: "DPAD_DOWN", ArrowLeft: "DPAD_LEFT", ArrowRight: "DPAD_RIGHT", Enter: "ENTER", NumpadEnter: "ENTER", Escape: "ESCAPE", Backspace: "DEL", "+": "PLUS", "-": "MINUS", AudioVolumeUp: "VOLUME_UP", AudioVolumeDown: "VOLUME_DOWN", MediaTrackNext: "MEDIA_NEXT", MediaTrackPrevious: "MEDIA_PREVIOUS", MediaPlayPause: "MEDIA_PLAY_PAUSE" };
const androidName = (e) => WEB2ANDROID[e.key] || (/^[a-z0-9]$/i.test(e.key) ? e.key.toUpperCase() : /^F\d+$/.test(e.key) ? e.key : (e.code || "?").toUpperCase());
function physicalDown(src, code, t) {
  if (UI.learn) { BTNS.forEach((b) => keyMap[b] = (keyMap[b] || []).filter((c) => c !== code)); keyMap[UI.learn].push(code); store.set("t7keysApp", keyMap); toast(`${code} → ${BTN_NAME[UI.learn]}`); UI.learn = null; $("learn")?.remove(); openLearnMenu(); return true; }
  const b = btnFor(code); if (!b) return false;
  btnDown(b, t); return true;
}
function physicalUp(code, t) { const b = btnFor(code); if (b) btnUp(b, t); }
document.addEventListener("keydown", (e) => { if (NATIVE && !WEB) return; if (e.repeat) { if (btnFor(androidName(e))) e.preventDefault(); return; } if (physicalDown("Tastatur", androidName(e))) e.preventDefault(); });
document.addEventListener("keyup", (e) => { if (!NATIVE || WEB) physicalUp(androidName(e)); });
if (NATIVE) document.querySelectorAll("button").forEach((b) => b.tabIndex = -1);
function openLearnMenu() {
  return openMenu("Lenker-Tasten anlernen", BTNS.map((b) => ({ icon: "⌨", color: "#455a64", label: BTN_NAME[b], sub: (keyMap[b] || []).join(", ") || "—", fn: () => {
    closeMenu(); UI.learn = b;
    const d = document.createElement("div"); d.id = "learn"; d.className = "learn"; d.innerHTML = `Jetzt die Taste für<br>${esc(BTN_NAME[b])} drücken<small>Tippen bricht ab</small>`;
    d.onclick = () => { UI.learn = null; d.remove(); };
    $("app").appendChild(d); return "anlernen";
  } })).concat([{ icon: "↺", color: "#c62828", label: "Standardbelegung", sub: "passt zur ESP32-Firmware", fn: () => { keyMap = clone(DEF_KEYS); store.set("t7keysApp", keyMap); closeMenu(); toast("Standardbelegung"); return "Standard"; } }]));
}

// ---------------------------------------------------------------- Modul 31-karte.js
// ============================================================  Karte mit echten Kacheln
let TC = {}, lastNight = null;
function readTheme() { const cs = getComputedStyle($("app")); const v = (k) => cs.getPropertyValue(k).trim(); TC = { fg: v("--a-fg"), dim: v("--a-dim"), faint: v("--a-faint"), acc: v("--a-acc"), warn: v("--a-warn"), amber: v("--a-amber"), ok: v("--a-ok"), line: v("--a-line"), tile2: v("--a-tile2") }; }
function canvasFit(c) { const r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1; const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return { w, h, d, cw: r.width, ch: r.height }; }
function ctx2(c) { const f = canvasFit(c), g = c.getContext("2d"); g.setTransform(f.d, 0, 0, f.d, 0, 0); g.clearRect(0, 0, f.cw, f.ch); return { g, w: f.cw, h: f.ch }; }
const tiles = new Map();
const TILEFAILS = new Map();
const TILEST = { ok: 0, err: 0, nErr: 0 };
const TRKC = { on: false, x: 0, y: 0 };   // Track-Kompass: Mitte der Linie (für die Abstandsbeschriftung)   // Kachel-Gesundheit: zeigt "Karte offline" statt stiller grauer Fläche
const tileExt = (s) => s === "sat" ? "jpg" : "png";
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/";
function tileUrl(s, z, x, y) {
  if (window.T7IOS) return `t7tiles://tiles/${s}/${z}/${x}/${y}.${tileExt(s)}`;   // iOS-App: nativer Kachel-Speicher
  if (NATIVE && !WEB) return `https://${"abc"[(x + y) % 3]}.t7tiles.local/${s}/${z}/${x}/${y}.${tileExt(s)}`;   // 3 Hosts = 3× so viele gleichzeitige Downloads
  if (s === "sat") return `${ESRI}World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  if (s === "lbl") return `${ESRI}Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}`;
  return s === "topo" ? `https://tile.opentopomap.org/${z}/${x}/${y}.png` : `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}
function getTile(style, z, x, y) {
  const key = `${style}/${z}/${x}/${y}`; let t = tiles.get(key);
  if (t && t.err && now() > t.retryAt) { tiles.delete(key); t = null; }
  if (!t) {
    t = { img: new Image(), ok: false }; t.img.decoding = "async"; if (WEB) t.img.crossOrigin = "anonymous";   // iPhone: Kacheln über den Service Worker zwischenspeicherbar
    t.img.onload = () => { TILEFAILS.delete(key); TILEST.ok = now(); TILEST.nErr = 0; (t.img.decode ? t.img.decode() : Promise.resolve()).catch(() => {}).then(() => { t.ok = true; }); };
    // Fehler: wachsende Wartezeit 5 s → 10 → 20 … max. 2 min (Android merkt sich harte Fehler zusätzlich)
    t.img.onerror = () => { TILEST.err = now(); TILEST.nErr++; const n = (TILEFAILS.get(key) || 0) + 1; TILEFAILS.set(key, n); t.err = true; t.retryAt = now() + Math.min(120000, 5000 * 2 ** (n - 1)); if (TILEFAILS.size > 3000) TILEFAILS.clear(); };
    t.img.src = tileUrl(style, z, x, y); tiles.set(key, t);
    evictTiles();
  } else { tiles.delete(key); tiles.set(key, t); }
  return t;
}
const prefetched = new Set();
const peekTile = (style, z, x, y) => { const t = tiles.get(`${style}/${z}/${x}/${y}`); return t && t.ok ? t : null; };
// Nachtmodus: Filter einmal pro Kachel anwenden und das Ergebnis behalten (statt bei jedem Bild)
// Speicherbudget: jede decodierte Kachel (256² RGBA ≈ 256 KB) zählt 1, eine Nachtfilter-Kopie zählt noch mal 1.
// ~320 Einheiten ≈ 80 MB statt bis zu 350 MB (alte Grenze: 700 Kacheln + Kopien). Älteste zuerst raus, Speicher sofort freigeben.
let tileUnits = 0;
const TILE_BUDGET = 320;
function evictTiles() {
  tileUnits = tiles.size; for (const t of tiles.values()) if (t.darkC) tileUnits++;
  while (tileUnits > TILE_BUDGET && tiles.size) {
    const k = tiles.keys().next().value, t = tiles.get(k); tiles.delete(k);
    tileUnits -= t.darkC ? 2 : 1;
    if (t.darkC) { t.darkC.width = t.darkC.height = 0; t.darkC = null; }
    t.img.onload = t.img.onerror = null; t.img.removeAttribute("src");
  }
}
function tileSrc(t, filter) {
  if (!filter) return t.img;
  if (!t.darkC || t.darkF !== filter) {
    const c = document.createElement("canvas"); c.width = t.img.naturalWidth || 256; c.height = t.img.naturalHeight || 256;
    const x = c.getContext("2d"); x.filter = filter; x.drawImage(t.img, 0, 0); if (!t.darkC) tileUnits++; t.darkC = c; t.darkF = filter;
  }
  return t.darkC;
}
const lon2t = (lon, n) => (lon + 180) / 360 * n;
const lat2t = (lat, n) => (1 - Math.log(Math.tan(lat * RAD) + 1 / Math.cos(lat * RAD)) / Math.PI) / 2 * n;
const t2lon = (x, n) => x / n * 360 - 180;
const t2lat = (y, n) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) / RAD;
function mapPal() { const dark = isNight() || O.mapStyle === "dunkel"; if (O.theme === "rot") return { dark: true, land: "#1b1210", route: "#ffd8c8", casing: "#2a0800", rec: "#ffffff", nav: "#ffb020", text: "#ffd0c0", halo: "rgba(0,0,0,.8)" }; return dark ? { dark, land: "#1b2026", route: "#3d8eff", casing: "#081426", rec: "#ff5a5a", nav: "#ffb020", text: "#c8d0d8", halo: "rgba(0,0,0,.75)" } : { dark, land: "#ece9e2", route: "#1474ff", casing: "#ffffff", rec: "#e53935", nav: "#ff8f00", text: "#3b3630", halo: "rgba(255,255,255,.9)" }; }
// Linien vereinfachen (Douglas-Peucker) je Zoomstufe: Toleranz ≈ 1 Bildschirmpixel. Ergebnis = Indexliste, pro Objekt zwischengespeichert.
function dpIdx(pts, tol) {
  const n = pts.length; if (n < 3) return pts.map((_, i) => i);
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const st = [[0, n - 1]], t2 = tol * tol;
  while (st.length) {
    const [a, b] = st.pop(); const A = pts[a], B = pts[b], dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy;
    let mx = -1, mi = -1;
    for (let i = a + 1; i < b; i++) { const P = pts[i]; let d2;
      if (L2 === 0) d2 = (P.x - A.x) ** 2 + (P.y - A.y) ** 2;
      else { const t = clamp(((P.x - A.x) * dx + (P.y - A.y) * dy) / L2, 0, 1), qx = A.x + t * dx - P.x, qy = A.y + t * dy - P.y; d2 = qx * qx + qy * qy; }
      if (d2 > mx) { mx = d2; mi = i; } }
    if (mx > t2) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(i); return out;
}
function lodIdx(holder, pts, tol) {
  const c = holder._lod || (holder._lod = {}); let e = c[tol];
  if (!e || pts.length - e.n > 100 || pts.length < e.n) { e = c[tol] = { n: pts.length, idx: dpIdx(pts, tol) }; }
  return e.idx;
}
function drawMap(c, o) {
  const { w, h, d } = canvasFit(c); if (w < 10 || h < 10) return;
  const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0);
  const P = mapPal();
  g.fillStyle = P.land; g.fillRect(0, 0, w, h);
  if (!P0) { g.fillStyle = P.text; g.font = `600 ${14 * d}px Inter, sans-serif`; g.textAlign = "center"; g.fillText("Warte auf GPS …", w / 2, h / 2); return; }
  let mode = o.mode, cx, cy, rot = 0, ox = w / 2, oy = h / 2, zoom = o.zoom;
  const mppAt = (z) => 156543.03 * Math.cos(P0.lat * RAD) / Math.pow(2, z);
  if (mode === "overview" && R) {
    const bw = R.bbox.maxX - R.bbox.minX + 200, bh = R.bbox.maxY - R.bbox.minY + 200;
    const mpp = Math.max(bw / (w / d), bh / (h / d)) * 1.15; zoom = clamp(Math.log2(156543.03 * Math.cos(P0.lat * RAD) / mpp), 3, 18);
    cx = (R.bbox.minX + R.bbox.maxX) / 2; cy = (R.bbox.minY + R.bbox.maxY) / 2;
  } else {
    if (mode === "overview") mode = "north";
    if (!o.mini && S.free) { cx = S.panX; cy = S.panY; mode = "north"; } else { cx = V.x; cy = V.y; }
    if (mode === "follow") { rot = -(V.h + Math.PI / 2); oy = h * (o.mini ? .64 : .66); }
  }
  const scale = d / mppAt(zoom);   // Gerätepixel je Meter
  const cs = Math.cos(rot), sn = Math.sin(rot), pxw = d / scale;
  const toS = (x, y) => [ox + scale * (cs * (x - cx) - sn * (y - cy)), oy + scale * (sn * (x - cx) + cs * (y - cy))];
  if (!o.mini) MAPT = { ox, oy, scale, cs, sn, cx, cy, d };
  const world = () => g.setTransform(scale * cs, scale * sn, -scale * sn, scale * cs, ox - scale * (cs * cx - sn * cy), oy - scale * (sn * cx + cs * cy));
  const screen = () => g.setTransform(1, 0, 0, 1, 0, 0);
  // Kacheln
  const sat = O.mapStyle === "sat" || O.mapStyle === "sathyb";
  const style = sat ? "sat" : O.mapStyle === "topo" ? "topo" : "osm";
  const lbl = O.mapStyle === "sathyb";
  const maxZ = style === "topo" ? 17 : 19;
  // eine Kachelstufe passend zum Zoom (nicht feiner für hochauflösende Displays: 4× weniger Kacheln, viel schneller)
  const zt = clamp(Math.round(zoom), 2, maxZ), n = Math.pow(2, zt);
  const [clat, clon] = toLL(cx, cy);
  const radM = Math.hypot(w, h) / 2 / scale * 1.05;
  const tileM = 40075016.686 * Math.cos(clat * RAD) / n;
  const tcx = Math.floor(lon2t(clon, n)), tcy = Math.floor(lat2t(clat, n)), rT = Math.ceil(radM / tileM) + 1;
  world();
  const filt = sat ? (isNight() ? "brightness(.6)" : "") : P.dark ? (O.mapStyle !== "topo" ? "invert(1) hue-rotate(180deg) brightness(.9) contrast(.9)" : "brightness(.55) contrast(1.1)") : "";
  // sichtbare Kacheln von der Mitte nach außen: die Mitte lädt zuerst.
  // Liste + Eckpunkte nur neu berechnen, wenn sich Stil/Zoomstufe/Mittelkachel/Ausschnitt ändern (pro Canvas gemerkt)
  const tkey = [style, lbl, zt, tcx, tcy, rT, Math.round(radM / 40), P0.lat, P0.lon].join("|");
  let todo, parents;
  if (c._tl && c._tl.key === tkey && !window.__noTileCache) ({ todo, parents } = c._tl);
  else {
    const fx = lon2t(clon, n), fy = lat2t(clat, n); todo = [];
    for (let ty = tcy - rT; ty <= tcy + rT; ty++) for (let tx = tcx - rT; tx <= tcx + rT; tx++) {
      if (ty < 0 || ty >= n) continue;
      const dist = Math.hypot((tx + .5 - fx) * tileM, (ty + .5 - fy) * tileM);
      if (dist <= radM + tileM * .75) { const [x1, y1] = toXY(t2lat(ty, n), t2lon(tx, n)), [x2, y2] = toXY(t2lat(ty + 1, n), t2lon(tx + 1, n)); todo.push([dist, tx, ty, ((tx % n) + n) % n, x1, y1, x2, y2]); }
    }
    todo.sort((a, b) => a[0] - b[0]);
    // Vorschau-Kacheln (2 Stufen gröber, nur die nötigen) und alle sichtbaren Kacheln vorab bei Android anmelden
    parents = []; const seenP = new Set();
    if (zt > 4) for (const t of todo) { const px = t[3] >> 2, py = t[2] >> 2, k = px + "/" + py; if (!seenP.has(k)) { seenP.add(k); parents.push([px, py]); } }
    if (NATIVE) {
      const batch = [];
      const ext = "." + tileExt(style);
      for (const [px, py] of parents) { const key = `${style}/${zt - 2}/${px}/${py}`; if (!tiles.has(key) && !prefetched.has(key)) { prefetched.add(key); batch.push(key + ext); } }
      for (const t of todo) { const key = `${style}/${zt}/${t[3]}/${t[2]}`; if (!tiles.has(key) && !prefetched.has(key)) { prefetched.add(key); batch.push(key + ext); } }
      if (lbl) for (const t of todo) { const key = `lbl/${zt}/${t[3]}/${t[2]}`; if (!tiles.has(key) && !prefetched.has(key)) { prefetched.add(key); batch.push(key + ".png"); } }
      if (batch.length) { call("prefetchTiles", batch.join(",")); if (prefetched.size > 5000) prefetched.clear(); }
    }
    c._tl = { key: tkey, todo, parents };
  }
  for (const [px, py] of parents) getTile(style, zt - 2, px, py);
  for (const [, , ty, xx, x1, y1, x2, y2] of todo) {
    const tw = x2 - x1 + .6 * pxw, th = y2 - y1 + .6 * pxw;
    const t = getTile(style, zt, xx, ty);
    if (t.ok) { g.drawImage(tileSrc(t, filt), x1, y1, tw, th); continue; }
    // Vorschau: Ausschnitt einer gröberen Kachel, bis die scharfe da ist
    for (let k = 1; k <= 4 && zt - k >= 2; k++) {
      const f = 1 << k, pt = peekTile(style, zt - k, Math.floor(xx / f), Math.floor(ty / f));
      if (!pt) continue;
      const src = tileSrc(pt, filt), sz = (src.width || 256) / f;
      g.drawImage(src, (xx % f) * sz, (ty % f) * sz, sz, sz, x1, y1, tw, th);
      break;
    }
  }
  drawRadar(g, todo, zt, n, toXY);
  // Satellit + Namen: transparente Beschriftungs-Kacheln (Orte, Grenzen) obendrauf
  if (lbl) for (const [, , ty, xx, x1, y1, x2, y2] of todo) {
    const t = getTile("lbl", zt, xx, ty);
    if (!t.ok) continue;
    g.drawImage(t.img, x1, y1, x2 - x1, y2 - y1);
  }
  const line = (pts, width, color, a0 = 0, a1 = pts.length) => { if (a1 - a0 < 2) return; g.strokeStyle = color; g.lineWidth = width; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath(); for (let i = a0; i < a1; i++) { const q = pts[i]; if (i === a0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); } g.stroke(); };
  const lineIdx = (pts, idx, width, color, lo = 0, hi = Infinity) => { g.strokeStyle = color; g.lineWidth = width; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath(); let first = true; for (const i of idx) { if (i < lo) continue; if (i > hi) break; const q = pts[i]; if (first) { g.moveTo(q.x, q.y); first = false; } else g.lineTo(q.x, q.y); } g.stroke(); };
  const tol = Math.pow(2, Math.floor(Math.log2(Math.max(1, pxw * 1.2))));   // Meter je Bildschirmpixel, auf Zweierpotenzen gerundet (wenige Cache-Stufen)
  // Navigationslinie: der Übergang Blau → Gelb liegt exakt unter dem Pfeil und wandert stufenlos mit (kein Springen)
  const navLine = (idx) => {
    const pr = vRouteProj(), q0 = pr || routeAt(S.dist), i0 = q0.i, i1 = routeAt(UI.nav.d).i, qe = routeAt(UI.nav.d);
    g.globalAlpha = .9; g.strokeStyle = P.nav; g.lineWidth = 5.5 * pxw; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath(); g.moveTo(q0.x, q0.y);
    if (idx) { for (const i of idx) { if (i <= i0) continue; if (i > i1) break; g.lineTo(R.pts[i].x, R.pts[i].y); } }
    else for (let i = i0 + 1; i <= i1; i++) g.lineTo(R.pts[i].x, R.pts[i].y);
    g.lineTo(qe.x, qe.y); g.stroke(); g.globalAlpha = 1;
  };
  if (R) {
    if (tol >= 8 && !window.__noLod) {   // herausgezoomt: vereinfachte Linie statt aller Punkte
      const idx = lodIdx(R, R.pts, tol);
      lineIdx(R.pts, idx, 11 * pxw, P.casing); lineIdx(R.pts, idx, 6.5 * pxw, P.route);
      if (UI.nav && S.dist != null) navLine(idx);
    } else {
      const vis = R.chunks.filter((k) => cx > k.minX - radM && cx < k.maxX + radM && cy > k.minY - radM && cy < k.maxY + radM);
      for (const k of vis) line(R.pts, 11 * pxw, P.casing, k.a, k.b);
      for (const k of vis) line(R.pts, 6.5 * pxw, P.route, k.a, k.b);
      if (UI.nav && S.dist != null) navLine(null);
    }
  }
  // Track-Kompass: neben einem GPX-Track (ohne Navigation) gestrichelte Linie zum nächsten Trackpunkt + Abstand
  if (R && !NAV && S.dist != null && S.off > 25 && S.off < 3000 && (gpsLive() || SAVE.demo) && V.init) {
    const q = routeAt(S.dist); if (q) { g.save(); g.strokeStyle = "#ffb020"; g.lineWidth = 3 * pxw; g.setLineDash([9 * pxw, 7 * pxw]); g.beginPath(); g.moveTo(V.x, V.y); g.lineTo(q.x, q.y); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#ffb020"; g.beginPath(); g.arc(q.x, q.y, 6 * pxw, 0, 7); g.fill(); g.restore(); TRKC.x = (V.x + q.x) / 2; TRKC.y = (V.y + q.y) / 2; TRKC.on = true; } } else TRKC.on = false;
  if (S.track.length > 1) { if (S.track.length > 300 && tol >= 2) lineIdx(S.track, lodIdx(S.track, S.track, tol), 4 * pxw, P.rec); else line(S.track, 4 * pxw, P.rec); }
  screen();
  const sc = o.mini ? .8 : 1;
  if (!o.mini) HITS.length = 0;
  let hitItem = null;
  const icon = (wx, wy, fn) => { const [x, y] = toS(wx, wy); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) return; if (!o.mini && hitItem) HITS.push({ x: x / d, y: y / d, item: hitItem }); const sel = !o.mini && UI.poi && hitItem && UI.poi.ref === hitItem.ref; g.save(); g.translate(x, y); g.scale(d * sc * (sel ? 1.35 : 1), d * sc * (sel ? 1.35 : 1)); fn(); g.restore(); };
  const glyph = (txt, size) => { g.fillStyle = "#fff"; g.font = `800 ${size}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 0, .5); };
  if (zoom >= 9) {
    // Ab Zoom 9 sichtbar (weit draußen nur die wichtigsten Arten, größere Abstände). Alle sichtbaren Arten zeichnen; herausgezoomt Nebensachen (WC, Aussicht) kleiner. Gegen Gedränge: pro Bildschirmzelle nur
    // ein Symbol, wichtigere zuerst – Tische ganz vorne. Das gewählte POI immer.
    const far = zoom < 13.5, veryFar = zoom < 11, small = far ? { toilet: 1, view: 1, food: 1 } : {};
    const cellPx = (veryFar ? 30 : far ? 20 : 15) * d * sc, occ = new Set(), TIER = POI_TIER, maxTier = veryFar ? 1 : 3;
    const list = (R ? POIS.concat(WPTS) : []).concat(NEAR);
    for (let tier = 0; tier < 4; tier++) for (const q of list) {
      if ((TIER[q.cat] ?? 3) !== tier || tier > maxTier) continue;
      if ((q.off > 3000 && !q.near) || !CAT[q.cat] || !poiVisible(q.cat)) continue;
      if (q.x == null) { const [x, y] = toXY(q.lat, q.lon); q.x = x; q.y = y; }
      const [sx, sy] = toS(q.x, q.y); if (sx < -20 || sy < -20 || sx > w + 20 || sy > h + 20) continue;
      const isSel = UI.poi && UI.poi.ref === q, key = Math.floor(sx / cellPx) + "," + Math.floor(sy / cellPx);
      if (occ.has(key) && !isSel) continue; occ.add(key);
      hitItem = { kind: "poi", ref: q }; icon(q.x, q.y, () => drawPoiIcon(g, q.cat, small[q.cat] ? 7.5 : 10.5));
    }
  }
  for (const r of REPORTS) { const [x, y] = toXY(r.lat, r.lon); hitItem = { kind: "report", ref: r }; icon(x, y, () => { g.fillStyle = "#f29900"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -12); g.lineTo(11, 8); g.lineTo(-11, 8); g.closePath(); g.fill(); g.stroke(); glyph("!", 12); }); }
  for (const m of MARKS) { const [x, y] = toXY(m.lat, m.lon); hitItem = { kind: "mark", ref: m }; icon(x, y, () => { g.fillStyle = "#7b3fe4"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(8, 0); g.lineTo(0, 9); g.lineTo(-8, 0); g.closePath(); g.fill(); g.stroke(); }); }
  hitItem = null;
  // Ziel-Fahne (Navigation) und gewähltes Ziel (Zielkarte)
  const flag = (q, col) => { const [x, y] = toXY(q.lat, q.lon); icon(x, y, () => { g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -30); g.stroke(); g.strokeStyle = "#222"; g.lineWidth = 2; g.stroke(); g.fillStyle = col; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(1, -30); g.lineTo(20, -24); g.lineTo(1, -17); g.closePath(); g.fill(); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill(); }); };
  if (R && RAIN.route === R && zoom >= 8) for (const p of RAIN.along) if (p.wet && p.x != null) icon(p.x, p.y, () => drawPoiIcon(g, "rain", 9.5));
  if (NAV) { flag(NAV.dest, "#1f9d50"); for (const v of NAV.vias || []) flag(v, "#1e88e5"); }
  if (DEST) flag(DEST, "#d92626");
  if (S.lastKnown && !gpsLive() && !SAVE.demo) { const [x, y] = toS(S.x, S.y); g.fillStyle = "rgba(120,130,140,.9)"; g.strokeStyle = "#fff"; g.lineWidth = 3 * d; g.beginPath(); g.arc(x, y, 9 * d * sc, 0, 7); g.fill(); g.stroke(); }
  if (gpsLive() || SAVE.demo || S.dr) { const [x, y] = toS(V.x, V.y); if (S.dr) g.globalAlpha = .55; g.save(); g.translate(x, y); g.rotate(V.h + rot + Math.PI / 2); g.scale(d * sc, d * sc);
    g.fillStyle = "rgba(20,116,255,.18)"; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill();
    g.fillStyle = "#1474ff"; g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.fill(); g.stroke(); g.restore(); g.globalAlpha = 1; }
  if (!o.mini) {
    const target = 90 * pxw, nice = [20, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000].find((v) => v >= target * .6) || 20000;
    const len = nice / pxw * d, x0 = 16 * d, y0 = h - 16 * d;
    g.strokeStyle = P.text; g.lineWidth = 2 * d; g.beginPath(); g.moveTo(x0, y0 - 5 * d); g.lineTo(x0, y0); g.lineTo(x0 + len, y0); g.lineTo(x0 + len, y0 - 5 * d); g.stroke();
    g.font = `600 ${11 * d}px Inter, sans-serif`; g.textAlign = "center"; g.lineWidth = 3 * d; g.strokeStyle = P.halo; const lbl = nice >= 1000 ? nice / 1000 + " km" : nice + " m"; g.strokeText(lbl, x0 + len / 2, y0 - 11 * d); g.fillStyle = P.text; g.fillText(lbl, x0 + len / 2, y0 - 11 * d);
    g.font = `500 ${9 * d}px Inter, sans-serif`; g.textAlign = "right"; g.fillStyle = P.text; g.fillText((style === "sat" ? "© Esri, Maxar, Earthstar Geographics" : style === "topo" ? "© OpenStreetMap · OpenTopoMap" : "© OpenStreetMap-Mitwirkende") + (O.radar && RADAR.frame ? ` · Radar ${hhmm(new Date(RADAR.frame.time * 1000))} © RainViewer` : ""), w - 6 * d, h - 5 * d);
  }
  if (TRKC.on && !o.mini) { const [lx, ly] = toS(TRKC.x, TRKC.y), t = `${fmtDist(S.off)} zum Track`; g.font = `700 ${13 * d}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 4 * d; g.strokeStyle = "rgba(0,0,0,.8)"; g.strokeText(t, lx, ly - 12 * d); g.fillStyle = "#ffb020"; g.fillText(t, lx, ly - 12 * d); g.textBaseline = "alphabetic"; }
  // Keine Kachel lädt mehr (Netz weg / DNS kaputt): sichtbarer Hinweis statt leerer Fläche
  if (TILEST.nErr >= 4 && now() - TILEST.err < 30000 && now() - TILEST.ok > 15000) {
    const txt = "Karte offline – keine Verbindung zum Kartenserver", sub = "Bereits geladene Gebiete bleiben sichtbar · versucht es automatisch weiter";
    const fs = (o.mini ? 10 : 13) * d; g.font = `700 ${fs}px Inter, sans-serif`; const tw = Math.max(g.measureText(txt).width, o.mini ? 0 : (g.font = `500 ${fs * .8}px Inter, sans-serif`, g.measureText(sub).width));
    const bx = w / 2 - tw / 2 - 14 * d, by = 14 * d, bh = (o.mini ? 26 : 46) * d;
    g.fillStyle = "rgba(20,24,30,.88)"; g.strokeStyle = "#f29900"; g.lineWidth = 2 * d; g.beginPath(); g.roundRect ? g.roundRect(bx, by, tw + 28 * d, bh, 10 * d) : g.rect(bx, by, tw + 28 * d, bh); g.fill(); g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffb020"; g.font = `700 ${fs}px Inter, sans-serif`; g.fillText(txt, w / 2, by + (o.mini ? bh / 2 : 16 * d));
    if (!o.mini) { g.fillStyle = "#c8d0d8"; g.font = `500 ${fs * .8}px Inter, sans-serif`; g.fillText(sub, w / 2, by + 33 * d); }
    g.textBaseline = "alphabetic";
  }
}

// ---- Tulpe, Kompass, Drehzahl, Statistik (wie in der Testbank)
// Pfeilfarbe = Textfarbe der Kachel, in der die Tulpe sitzt (Karten-Kacheln sind nachts dunkel, auch im Tagdesign)
function tulipCol(c) { if (c._tc && c._tcN === lastNight) return c._tc; const r = tulipColRaw(c); c._tc = r; c._tcN = lastNight; return r; }   // Farbe pro Canvas merken, nur bei Tag/Nacht-Wechsel neu lesen
function tulipColRaw(c) { const col = getComputedStyle(c).color; if (!col) return TC; const m = col.match(/\d+(\.\d+)?/g); const lum = m ? (+m[0] * .3 + +m[1] * .59 + +m[2] * .11) : 0; return { ...TC, fg: col, faint: lum > 128 ? "rgba(255,255,255,.3)" : "rgba(0,0,0,.25)" }; }
function drawTulip(c, kind, angle) {
  const { g, w, h } = ctx2(c), T = tulipCol(c);
  const cx = w / 2, by = h * .9, my = h * .52, len = Math.min(w, h) * .36, lw = Math.max(3, Math.min(w, h) * .075);
  g.lineCap = "round"; g.lineJoin = "round";
  const arrow = (x, y, a) => { g.beginPath(); g.moveTo(x + Math.cos(a) * lw * 1.6, y + Math.sin(a) * lw * 1.6); g.lineTo(x + Math.cos(a + 2.4) * lw * 1.5, y + Math.sin(a + 2.4) * lw * 1.5); g.lineTo(x + Math.cos(a - 2.4) * lw * 1.5, y + Math.sin(a - 2.4) * lw * 1.5); g.closePath(); g.fill(); };
  g.strokeStyle = T.faint; g.lineWidth = lw * .6;
  if (kind === "curve") { g.beginPath(); g.moveTo(cx, my); g.lineTo(cx, h * .08); g.stroke(); }
  g.strokeStyle = T.fg; g.fillStyle = T.fg; g.lineWidth = lw;
  g.beginPath(); g.arc(cx, by, lw * .9, 0, 7); g.fill();
  g.beginPath(); g.moveTo(cx, by);
  if (kind === "curve") { const a = -Math.PI / 2 + angle * RAD; g.lineTo(cx, my); const ex = cx + Math.cos(a) * len, ey = my + Math.sin(a) * len; g.quadraticCurveTo(cx, my - len * .15, ex, ey); g.stroke(); arrow(ex, ey, a); }
  else { const ey = h * .14; g.lineTo(cx, ey); g.stroke(); arrow(cx, ey - lw * .4, -Math.PI / 2); }
  const m = Math.min(w, h);
  const badge = (col, txt) => { g.fillStyle = col; const x = w * .78, y = h * .55, r = m * .12; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = `800 ${r * 1.1}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, x, y + 1); };
  if (kind === "fuel") badge(CAT.fuel.color, "T");
  if (kind === "dest") badge("#1f9d50", "Z");
  if (kind === "wpt") badge(CAT.gpx.color, "◆");
  if (kind === "report") { g.fillStyle = "#f29900"; const x = w * .78, y = h * .52, r = m * .15; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y + r * .75); g.lineTo(x - r, y + r * .75); g.closePath(); g.fill(); g.fillStyle = "#fff"; g.font = `900 ${r}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", x, y + r * .15); }
}
function drawRibbon(c) {
  const { g, w, h } = ctx2(c), T = TC, b = bearingOf(S.h), ppd = w / 120;
  g.textAlign = "center"; g.textBaseline = "middle";
  for (let a = Math.floor(b - 70); a <= b + 70; a++) {
    if (a % 5) continue;
    const x = w / 2 + (a - b) * ppd, n = ((a % 360) + 360) % 360, major = n % 45 === 0;
    g.strokeStyle = major ? T.fg : T.dim; g.lineWidth = major ? 2.4 : 1.1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * (major ? .36 : n % 15 === 0 ? .24 : .14)); g.stroke();
    if (n % 15 === 0) { g.fillStyle = major ? T.fg : T.dim; g.font = `${major ? 700 : 500} ${h * (major ? .3 : .22)}px Inter, sans-serif`; g.fillText(major ? DIRS[n / 45] : String(n), x, h * .68); }
  }
  g.fillStyle = T.acc; g.beginPath(); g.moveTo(w / 2 - 8, 0); g.lineTo(w / 2 + 8, 0); g.lineTo(w / 2, 10); g.closePath(); g.fill();
}
function drawGauge() {
  const { g, w, h } = ctx2($("rpmGauge")), T = TC;
  const cx = w / 2, cy = h * .56, r = Math.max(10, Math.min(w * .42, h * .44)), a0 = Math.PI * .75, sweep = Math.PI * 1.5, A = (v) => a0 + sweep * v / 10000;
  const live = obdLive(), rpm = live ? S.obd.rpm : 0;
  g.lineCap = "butt"; g.strokeStyle = T.tile2; g.lineWidth = r * .14; g.beginPath(); g.arc(cx, cy, r, a0, a0 + sweep); g.stroke();
  g.strokeStyle = T.warn; g.globalAlpha = .35; g.beginPath(); g.arc(cx, cy, r, A(9000), A(10000)); g.stroke(); g.globalAlpha = 1;
  if (rpm > 0) { g.strokeStyle = rpm >= O.shift ? T.warn : rpm > O.shift - 1000 ? T.amber : T.acc; g.beginPath(); g.arc(cx, cy, r, a0, A(Math.min(rpm, 10000))); g.stroke(); }
  g.fillStyle = T.dim; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `600 ${r * .1}px Inter, sans-serif`;
  for (let v = 0; v <= 10000; v += 1000) { const a = A(v); g.strokeStyle = v >= 9000 ? T.warn : T.dim; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * .8, cy + Math.sin(a) * r * .8); g.lineTo(cx + Math.cos(a) * r * .72, cy + Math.sin(a) * r * .72); g.stroke(); g.fillText(String(v / 1000), cx + Math.cos(a) * r * .6, cy + Math.sin(a) * r * .6); }
  g.fillStyle = T.fg; g.font = `700 ${r * .42}px "Saira Condensed", sans-serif`; g.fillText(live ? de(rpm) : "--", cx, cy - r * .02);
  g.fillStyle = T.dim; g.font = `700 ${r * .1}px Inter, sans-serif`; g.fillText(live ? "U/MIN" : (SAVE.demo ? "U/MIN" : "OBD: " + S.obd.status), cx, cy + r * .26);
  g.fillStyle = appGearNow() === 0 ? T.ok : T.fg; g.font = `700 ${r * .3}px "Saira Condensed", sans-serif`; g.fillText(gearTxt(), cx, cy + r * .62);
  g.fillStyle = T.dim; g.font = `700 ${r * .085}px Inter, sans-serif`; g.fillText("GANG", cx, cy + r * .86);
}
function niceStep(range, n) { const r = range / n, p = Math.pow(10, Math.floor(Math.log10(r))), m = r / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; }
function drawStats() {
  if (UI.page !== "stats") return;
  const T = TC, avg = ST.moving > 30 ? ST.dist / (ST.moving / 3600) : 0;
  const tot = ST.moving + (ST.stopT || 0), avgAll = tot > 30 ? ST.dist / (tot / 3600) : 0, per100 = (n) => ST.dist > 1 ? de(n / ST.dist * 100) : "–";
  const off = ST.offKm || 0, overPct = ST.moving > 60 ? Math.round((ST.overT || 0) / ST.moving * 100) : 0, fuel = ST.dist * O.cons / 100;
  const kp = [
    ["Strecke", de(ST.dist, 1), "km", `Gesamt ${de(S.trip.odo || 0)} km`],
    ["Fahrzeit", hm(ST.moving), "h", `Pausen ${hm(ST.stopT || 0)} h`],
    ["Schnitt", de(avg), "km/h", `inkl. Pausen ${de(avgAll)}`],
    ["Vmax", de(ST.vmax), "km/h", `Über Limit ${hm(ST.overT || 0)} h${overPct ? ` (${overPct} %)` : ""}`],
    ["Kurven L/R", `${ST.curL}/${ST.curR}`, "", `${per100(ST.curL + ST.curR)} pro 100 km`],
    ["Schräge", `${Math.round(ST.leanL)}/${Math.round(ST.leanR)}`, "°", "max. links / rechts"],
    ["Schalten", de(ST.shifts || 0), "", `${per100(ST.shifts || 0)} pro 100 km`],
    ["Anstieg", de(ST.altUp), "m", ST.altMax != null ? `höchster Punkt ${de(ST.altMax)} m` : "–"],
    ["Abstieg", de(ST.altDown || 0), "m", ST.altMin != null ? `tiefster Punkt ${de(ST.altMin)} m` : "–"],
    ["Schotter", de(off, 1), "km", ST.dist > .5 ? `${Math.round(off / ST.dist * 100)} % der Strecke` : "laut Routendaten"],
    ["Stopps", de(ST.stops || 0), "", ST.stops ? `Ø ${de(ST.dist / (ST.stops + 1), 1)} km am Stück` : "noch keiner"],
    ["Verbrauch", de(fuel, 1), "l", `Profil ${de(O.cons, 1)} l/100`],
    ["Reichweite", de(rangeKm()), "km", `seit Tank ${de(S.trip.tank || 0)} km`],
    ["Start", ST.startT ? new Date(ST.startT).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) : "–", "", ST.startT ? `vor ${hm((Date.now() - ST.startT) / 1000)} h` : ""],
  ];
  $("kpis").innerHTML = kp.map(([l, v, u, sub]) => `<div class="kpi"><div class="lbl">${l}</div><div class="num">${v}${u ? `<span class="unit">${u}</span>` : ""}</div>${sub ? `<div class="ksub">${sub}</div>` : ""}</div>`).join("");
  document.querySelectorAll("#profSel span").forEach((s) => s.classList.toggle("on", +s.dataset.m === UI.statsChart));
  $("profTitle").textContent = ["Tempoprofil", "Höhenprofil", "Kühlmittel"][UI.statsChart];
  { const { g, w, h } = ctx2($("cProf")); const data = ST.prof, idx = UI.statsChart + 1, unit = ["km/h", "m", "°C"][UI.statsChart];
    const padL = 42, padB = 20, padT = 10, padR = 10, pw = w - padL - padR, ph = h - padT - padB;
    g.font = "500 11px Inter, sans-serif"; g.fillStyle = T.dim;
    if (data.length < 3 || pw < 20 || ph < 20) { g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Profil erscheint nach ein paar hundert Metern", w / 2, h / 2); }
    else {
      const x0 = data[0][0], x1 = data[data.length - 1][0];
      let y0 = Math.min(...data.map((r) => r[idx])), y1 = Math.max(...data.map((r) => r[idx]));
      if (UI.statsChart === 0) y0 = 0; const ys = niceStep(Math.max(1, y1 - y0), 4); y0 = Math.floor(y0 / ys) * ys; y1 = Math.ceil(y1 / ys) * ys; if (y1 <= y0) y1 = y0 + ys;
      const X = (v) => padL + (v - x0) / Math.max(1e-6, x1 - x0) * pw, Y = (v) => padT + ph - (v - y0) / (y1 - y0) * ph;
      g.strokeStyle = T.line; g.lineWidth = 1; g.textAlign = "right"; g.textBaseline = "middle";
      for (let v = y0; v <= y1 + 1e-9; v += ys) { g.beginPath(); g.moveTo(padL, Y(v)); g.lineTo(w - padR, Y(v)); g.stroke(); g.fillText(de(v), padL - 6, Y(v)); }
      const xs = niceStep(Math.max(.1, x1 - x0), 6), xd = xs < .1 ? 2 : xs < 1 ? 1 : 0; g.textAlign = "center"; g.textBaseline = "top";
      for (let v = Math.ceil(x0 / xs) * xs; v <= x1 + 1e-9; v += xs) g.fillText(de(v, xd) + " km", X(v), h - padB + 5);
      const col = UI.statsChart === 2 ? T.amber : UI.statsChart === 1 ? T.ok : T.acc;
      g.beginPath(); data.forEach((r, i) => i ? g.lineTo(X(r[0]), Y(r[idx])) : g.moveTo(X(r[0]), Y(r[idx]))); g.strokeStyle = col; g.lineWidth = 2; g.stroke();
      g.lineTo(X(x1), Y(y0)); g.lineTo(X(x0), Y(y0)); g.closePath();
      const grd = g.createLinearGradient(0, padT, 0, padT + ph); grd.addColorStop(0, col + "55"); grd.addColorStop(1, col + "00"); g.fillStyle = grd; g.fill();
      const lastP = data[data.length - 1]; g.fillStyle = T.fg; g.font = "700 12px Inter, sans-serif"; g.textAlign = "right"; g.textBaseline = "bottom"; g.fillText(de(lastP[idx]) + " " + unit, X(lastP[0]) - 6, Y(lastP[idx]) - 6);
    } }
  { const { g, w, h } = ctx2($("cGear")); const tot = ST.gearT.reduce((a, b) => a + b, 0) || 1, labels = ["N", "1", "2", "3", "4", "5", "6"], padB = 18, bw = (w - 8) / 7, mx = Math.max(...ST.gearT) / tot || 1;
    ST.gearT.forEach((v, i) => { const f = v / tot, bh = Math.max(0, (h - padB - 16) * (f / mx)), x = 4 + i * bw; g.fillStyle = i === 0 ? T.dim : T.acc; g.globalAlpha = i === 0 ? .5 : 1; g.fillRect(x + bw * .18, h - padB - bh, bw * .64, bh); g.globalAlpha = 1; g.fillStyle = T.fg; g.font = "600 10px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "bottom"; if (f > .005) g.fillText(Math.round(f * 100) + "%", x + bw / 2, h - padB - bh - 2); g.fillStyle = T.dim; g.textBaseline = "top"; g.fillText(labels[i], x + bw / 2, h - padB + 4); }); }
  { const { g, w, h } = ctx2($("cRpm")); const mx = Math.max(...ST.rpmH) || 1, padB = 18, bw = (w - 8) / 18;
    ST.rpmH.forEach((v, i) => { const rpm = 1000 + i * 500, bh = Math.max(0, (h - padB - 16) * v / mx), x = 4 + i * bw; g.fillStyle = rpm >= 9000 ? T.warn : rpm >= O.shift - 1000 ? T.amber : T.acc; g.fillRect(x + 1, h - padB - bh, bw - 2, bh); });
    g.fillStyle = T.dim; g.font = "600 10px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "top"; [1, 3, 5, 7, 9].forEach((k) => g.fillText(k + "k", 4 + (k - 1) * 2 * bw + bw / 2, h - padB + 4)); }
  { const { g, w, h } = ctx2($("cLean")); const cx = w / 2, cy = h - 22, r = Math.max(10, Math.min(w / 2 - 14, h - 34)), ang = (dg) => -Math.PI / 2 + dg * RAD;
    g.lineCap = "round"; g.strokeStyle = T.tile2; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, r, ang(-60), ang(60)); g.stroke();
    g.strokeStyle = T.acc; g.globalAlpha = .5; g.beginPath(); g.arc(cx, cy, r, ang(-ST.leanL), ang(0)); g.stroke(); g.beginPath(); g.arc(cx, cy, r, ang(0), ang(ST.leanR)); g.stroke(); g.globalAlpha = 1;
    g.save(); g.translate(cx, cy); g.rotate(S.lean * RAD); g.strokeStyle = T.fg; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r + 22); g.stroke(); g.fillStyle = T.fg; g.beginPath(); g.arc(0, -r + 22, 5, 0, 7); g.fill(); g.restore();
    g.fillStyle = T.fg; g.font = "700 12px Inter, sans-serif"; g.textBaseline = "bottom"; g.textAlign = "left"; g.fillText("L max " + de(ST.leanL) + "°", 2, h - 2); g.textAlign = "right"; g.fillText("R max " + de(ST.leanR) + "°", w - 2, h - 2); }
}
document.querySelectorAll("#profSel span").forEach((s) => s.addEventListener("click", () => { UI.statsChart = +s.dataset.m; drawStats(); }));

// ---------------------------------------------------------------- Modul 32-takt.js
// ============================================================  Takt
function tick() {
  const app = $("app"), night = isNight();
  app.classList.toggle("night", night); app.classList.toggle("red", O.theme === "rot"); app.classList.toggle("gloves", !!O.gloves);
  const nk = night ? (O.theme === "rot" ? "rot" : true) : false;   // Rotlicht zählt als eigener Zustand (Farben neu lesen, Zeichnungen erneuern)
  if (nk !== lastNight) { lastNight = nk; readTheme(); UI.rbKey = ""; }
  bindAll(); updateSegs();
  const live = obdLive();
  const st = SAVE.demo ? ["Demo", "#7b3fe4"] : S.obd.status === "aus" ? ["OBD aus", "var(--a-dim)"] : live ? ["OBD", "var(--a-ok)"] : ["OBD …", "var(--a-amber)"];
  const obdHtml = `<i class="dot" style="background:${st[1]}"></i>${st[0]}`;
  if ($("stObd").innerHTML !== obdHtml) $("stObd").innerHTML = obdHtml;
  const gl = gpsLive(), acc = Math.round(S.gps.acc || 0);
  const gt = gl ? `GPS ±${acc} m` : S.dr ? "GPS weg · geschätzt" : S.lastKnown ? "letzte Position" : "kein GPS";
  if ($("stGps").textContent !== gt) $("stGps").textContent = gt;
  $("stGps").style.color = gl ? (acc > 25 ? "var(--a-amber)" : "") : S.dr ? "var(--a-amber)" : "var(--a-warn)";
  $("indRec").classList.toggle("on", S.recording);
  $("navbox").hidden = !UI.nav;
  const ca = curveCtx();
  $("nextc").hidden = !R || (!manAhead() && !ca);   // ohne nächste Kurve/Abbiegung (oder weit neben der Route) ausblenden
  $("nextc").classList.toggle("hot", now() < S.curveHot);
  const ma = manAhead();
  if (UI.page === "karte" && ma) drawMan($("nextTul"), ma.m); else if (UI.page === "karte" && ca) drawTulip($("nextTul"), "curve", ca.c.angle);
  if (UI.page === "home" && ma) app.querySelectorAll(".tulipNext").forEach((c) => drawMan(c, ma.m)); else if (UI.page === "home" && ca) app.querySelectorAll(".tulipNext").forEach((c) => drawTulip(c, "curve", ca.c.angle));
  if (UI.page === "home" && UI.home === 1) $("ckNext").classList.toggle("nort", !ma && !ca);
  { const l = limitNow(), sp = dispSpeed().v, over = l && !isNaN(sp) && sp > l + 5;
    for (const id of ["ckLimit", "mapLimit"]) { const el = $(id); if (el) { el.hidden = !l; el.classList.toggle("over", !!over); } } }
  if (DEST && now() - (renderDest.t || 0) > 3000) { renderDest.t = now(); renderDest(); }
  if (UI.page === "road") renderRoadbook(false);
  if (UI.page === "car") drawGauge();
}
// Karte ziehen / zoomen
let drag = null;
const mw = $("mapWrap");
mw.addEventListener("pointerdown", (e) => { if (e.target.closest(".ocard, button")) return; if (!S.free) { S.panX = V.x; S.panY = V.y; } drag = { x: e.clientX, y: e.clientY, px: S.panX, py: S.panY, moved: false }; try { mw.setPointerCapture(e.pointerId); } catch {}
  const dr = drag; clearTimeout(mw.lp);
  mw.lp = setTimeout(() => { if (drag !== dr || dr.moved) return; dr.long = true; const r = $("mapC").getBoundingClientRect(), ll = screenToLL(dr.x - r.left, dr.y - r.top); if (!ll) return; navigator.vibrate && navigator.vibrate(30); const keepPan = [S.panX, S.panY, S.free]; openDest({ name: "Punkt auf der Karte", sub: "lange gedrückt", lat: ll[0], lon: ll[1] }); [S.panX, S.panY, S.free] = keepPan; S.free = true; }, 650); });
mw.addEventListener("pointermove", (e) => { if (!drag || !P0) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 6) return; if (!drag.moved && UI.mapMode === "overview") UI.mapMode = "north"; drag.moved = true; S.free = true; const mpp = 156543.03 * Math.cos(P0.lat * RAD) / Math.pow(2, UI.zoom); S.panX = drag.px - dx * mpp; S.panY = drag.py - dy * mpp; });
mw.addEventListener("pointerup", (e) => {
  clearTimeout(mw.lp);
  const wasTap = drag && !drag.moved && !drag.long; drag = null;
  if (!wasTap) return;
  const r = $("mapC").getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  let best = null, bd = 1e9;
  for (const h of HITS) { const dd = Math.hypot(h.x - px, h.y - py); if (dd < bd) { bd = dd; best = h; } }
  if (best && bd < 34) { closeDest(); openPoi(best.item); } else if (UI.poi) closePoi();
});
const HITS = [];
function poiInfo(it) {
  const q = it.ref;
  let title, sub, color, glyphTxt;
  if (it.kind === "poi") { title = q.name === CAT[q.cat].label && q.info ? `${q.name} (${q.info})` : q.name; sub = CAT[q.cat].label + (q.info ? " · " + q.info : ""); color = CAT[q.cat].color; glyphTxt = CAT[q.cat].g; }
  else if (it.kind === "report") { title = RTYPES[q.type] || q.type; sub = "deine Gefahrenmeldung · " + new Date(q.t).toLocaleDateString("de-DE"); color = "#f29900"; glyphTxt = "!"; }
  else { title = "Wegpunkt " + q.n; sub = "gespeichert"; color = "#7b3fe4"; glyphTxt = "◆"; }
  const lat = q.lat, lon = q.lon;
  let dist = "";
  if (it.kind === "poi" && R && S.dist != null && q.d != null) { const ds = q.d - S.dist; dist = ds >= 0 ? `${fmtDist(ds)} auf der Route vor dir` : `${fmtDist(-ds)} hinter dir`; if (q.off > 80) dist += ` · ${fmtDist(q.off)} neben der Route`; }
  else if (P0 && gpsLive()) { const [x, y] = toXY(lat, lon); dist = `${fmtDist(Math.hypot(x - S.x, y - S.y))} Luftlinie`; }
  return { title, sub, color, glyphTxt, dist, lat, lon };
}
function openPoi(it) {
  UI.poi = it;
  const i = poiInfo(it);
  let el = $("poiCard");
  if (!el) { el = document.createElement("div"); el.id = "poiCard"; el.className = "poicard glass"; $("mapWrap").appendChild(el); el.addEventListener("pointerdown", (e) => e.stopPropagation()); el.addEventListener("pointerup", (e) => e.stopPropagation()); }
  const canNav = !NAV && it.kind === "poi" && R && it.ref.d != null && it.ref.d > (S.dist || 0);
  el.innerHTML = `<i style="background:${i.color}">${it.kind === "poi" && ICON[it.ref.cat] ? iconSvg(it.ref.cat) : esc(i.glyphTxt)}</i><div class="pc-t"><b>${esc(i.title)}</b><small>${esc(i.sub)}</small><span>${esc(i.dist)}</span><em>${i.lat.toFixed(5)}, ${i.lon.toFixed(5)}</em></div><div class="pc-b">${canNav ? `<button id="pcNav" class="pc-go">Grün · Auf der Route hierhin</button>` : ""}<button id="pcRoute" class="${canNav ? "" : "pc-go"}">${canNav ? "" : "Grün · "}Route hierhin</button>${NAV ? `<button id="pcVia">Als Zwischenziel</button>` : ""}${it.kind !== "poi" ? `<button id="pcDel" class="pc-del">Löschen</button>` : ""}<button id="pcClose">Rot · Schließen</button></div>`;
  el.hidden = false;
  $("pcClose").onclick = closePoi;
  if ($("pcNav")) $("pcNav").onclick = poiNavigate;
  $("pcRoute").onclick = poiRoute;
  if ($("pcVia")) $("pcVia").onclick = () => { const i = poiInfo(UI.poi); closePoi(); addVia({ name: i.title, lat: i.lat, lon: i.lon }); };
  if ($("pcDel")) $("pcDel").onclick = poiDelete;
  return i.title;
}
function closePoi() { UI.poi = null; const el = $("poiCard"); if (el) el.hidden = true; return "Info geschlossen"; }
function poiRoute() { const it = UI.poi; if (!it) return "–"; const i = poiInfo(it); closePoi(); return startNav({ name: i.title, sub: i.sub, lat: i.lat, lon: i.lon }); }
function poiNavigate() {
  const it = UI.poi; if (!it) return "–";
  if (NAV || it.kind !== "poi" || !R || it.ref.d == null || it.ref.d <= (S.dist || 0)) return poiRoute();
  UI.nav = { ...it.ref }; closePoi(); toast("Navigation: " + it.ref.name); say("Navigation zu " + it.ref.name); return "Navigation";
}
function poiDelete() {
  const it = UI.poi; if (!it) return "–";
  if (it.kind === "report") { REPORTS = REPORTS.filter((r) => r !== it.ref); store.set("t7reports", REPORTS); buildBoxes(); }
  if (it.kind === "mark") { MARKS = MARKS.filter((m) => m !== it.ref); store.set("t7marks", MARKS); }
  closePoi(); toast("Gelöscht"); return "gelöscht";
}

// ---------------------------------------------------------------- Modul 33-navigation.js
// ============================================================  Navigation zu einem Ziel: Suche, Zielkarte, Abbiegehinweise
// Suche: Photon (OSM), Route: Valhalla (FOSSGIS, Motorrad-Profil) – beides über Android, Daten © OpenStreetMap-Mitwirkende
let GPXTAG = "";         // Kennung der geladenen GPX-Route (für POI-Antworten)
let NAV = null;          // { dest, man[], km, min, profile, tReq, offSince, backup }
let DEST = null;         // Ziel, das gerade auf der Zielkarte steht (noch keine Route)
let MAPT = null;         // letzte Transformation der großen Karte (für Langdruck → Koordinate)
let RECENT = store.get("t7dest", []);
let navSeq = 0;
let RESUME = store.get("t7nav", null);   // Navigation lief beim letzten Beenden der App → fortsetzen
const NAVPROF = { kurvig: "Kurvig", schnell: "Schnell", offroad: "Offroad" };
// Valhalla-Manövertyp → Winkel für die Pfeil-Tulpe (positiv = rechts) und Kurztext
const MAN = {
  1: [0, "Losfahren"], 2: [0, "Losfahren"], 3: [0, "Losfahren"], 4: [0, "Ziel"], 5: [0, "Ziel rechts"], 6: [0, "Ziel links"],
  7: [0, "Weiter"], 8: [0, "Geradeaus"], 9: [35, "Leicht rechts"], 10: [90, "Rechts abbiegen"], 11: [135, "Scharf rechts"],
  12: [180, "Wenden"], 13: [-180, "Wenden"], 14: [-135, "Scharf links"], 15: [-90, "Links abbiegen"], 16: [-35, "Leicht links"],
  17: [0, "Auffahrt geradeaus"], 18: [45, "Auffahrt rechts"], 19: [-45, "Auffahrt links"], 20: [45, "Ausfahrt rechts"], 21: [-45, "Ausfahrt links"],
  22: [0, "Geradeaus bleiben"], 23: [20, "Rechts halten"], 24: [-20, "Links halten"], 25: [0, "Einfädeln"], 26: [0, "Kreisverkehr"], 27: [0, "Kreisel verlassen"],
  28: [0, "Fähre"], 29: [0, "Fähre verlassen"], 37: [20, "Rechts einfädeln"], 38: [-20, "Links einfädeln"],
};
const isRound = (m) => m.type === 26;
const isDestM = (m) => m.type >= 4 && m.type <= 6;
function manText(m) {
  if (isRound(m)) return m.exit ? `Kreisel · ${m.exit}. Ausfahrt` : "Kreisverkehr";
  return (MAN[m.type] || [0, "Weiter"])[1];
}
function manAhead() { return memo("man", manAheadRaw); }
function manAheadRaw() {
  if (S.dist == null) return null;
  const list = NAV ? NAV.man : (O.gpxTurns !== false && GPXT.route === R && R && S.off < 300 ? GPXT.man : null);
  if (!list) return null;
  for (const m of list) if (m.type !== 1 && m.type !== 2 && m.type !== 3 && m.type !== 27 && m.d > S.dist - 5) return { m, ds: Math.max(0, m.d - S.dist) };
  return null;
}
function drawMan(c, m) {
  if (isRound(m)) { drawRound(c, m.exit || 1); return; }
  if (isDestM(m)) { drawTulip(c, "dest", 0); return; }
  drawTulip(c, "curve", (MAN[m.type] || [0])[0]);
}
function drawRound(c, exit) {
  const { g, w, h } = ctx2(c), T = tulipCol(c), m = Math.min(w, h), lw = Math.max(3, m * .075), cx = w / 2, cy = h * .45, r = m * .2;
  g.lineCap = "round"; g.strokeStyle = T.fg; g.fillStyle = T.fg; g.lineWidth = lw;
  g.beginPath(); g.moveTo(cx, h * .92); g.lineTo(cx, cy + r); g.stroke();
  g.beginPath(); g.arc(cx, cy, r, Math.PI / 2, Math.PI / 2 - .01, true); g.globalAlpha = .35; g.stroke(); g.globalAlpha = 1;
  const a = Math.PI / 2 - clamp(exit, 1, 6) * (Math.PI * 2 / 5) * .55 - .55;   // grobe Richtung der Ausfahrt (gegen den Uhrzeigersinn gefahren)
  g.beginPath(); g.arc(cx, cy, r, Math.PI / 2, a, true); g.stroke();
  const ex = cx + Math.cos(a) * r, ey = cy + Math.sin(a) * r, ox = cx + Math.cos(a) * r * 1.9, oy = cy + Math.sin(a) * r * 1.9;
  g.beginPath(); g.moveTo(ex, ey); g.lineTo(ox, oy); g.stroke();
  g.beginPath(); g.moveTo(ox + Math.cos(a) * lw * 1.6, oy + Math.sin(a) * lw * 1.6); g.lineTo(ox + Math.cos(a + 2.4) * lw * 1.5, oy + Math.sin(a + 2.4) * lw * 1.5); g.lineTo(ox + Math.cos(a - 2.4) * lw * 1.5, oy + Math.sin(a - 2.4) * lw * 1.5); g.closePath(); g.fill();
  g.font = `800 ${r * 1.05}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(exit), cx, cy + 1);
}
function addRecent(d) {
  RECENT = [{ name: d.name, sub: d.sub || "", lat: d.lat, lon: d.lon }].concat(RECENT.filter((r) => Math.abs(r.lat - d.lat) > 1e-5 || Math.abs(r.lon - d.lon) > 1e-5)).slice(0, 12);
  store.set("t7dest", RECENT);
}
function airDist(lat, lon) { if (!P0 || !gpsLive()) return null; const [x, y] = toXY(lat, lon); return Math.hypot(x - S.x, y - S.y); }

// ---- Ziel starten / Route berechnen
function startNav(dest, profile, reroute = false, vias) {
  // Zwischenziele: bei Neuberechnung zum selben Ziel die verbleibenden behalten
  if (vias === undefined) vias = reroute && NAV && NAV.dest.lat === dest.lat && NAV.dest.lon === dest.lon ? (NAV.vias || []) : [];
  const p = posLL();
  if (!p) { toast("Noch keine GPS-Position"); return "kein GPS"; }
  if (!NATIVE) { toast("Routing nur in der Android-App"); return "kein Routing"; }
  profile = profile || O.navProfile || "kurvig";
  const seq = ++navSeq;
  const req = { seq, fromLat: p[0], fromLon: p[1], toLat: dest.lat, toLon: dest.lon, profile };
  if (vias.length) req.via = vias.map((v) => ({ lat: v.lat, lon: v.lon }));
  if (gpsLive() && dispSpeed().v > 8) req.heading = Math.round(bearingOf(S.h)) % 360;
  if (NAV) { NAV.tReq = now(); NAV.pending = true; }
  UI.navPending = { dest, profile, reroute, seq, vias };
  call("route", JSON.stringify(req));
  if (!reroute) { toast("Berechne Route zu " + dest.name + " …"); if (!dest.track && !dest.round) addRecent(dest); }
  return reroute ? "Neuberechnung" : "Route wird berechnet";
}
function onRoute(j) {
  const pend = UI.navPending;
  if (!pend || j.seq !== pend.seq) return;
  UI.navPending = null;
  if (j.error || !j.pts || j.pts.length < 2) {
    if (NAV) NAV.pending = false;
    const offline = /resolve host|connect|timed? ?out|network|unreachable/i.test(j.error || "");
    const msg = offline ? "Keine Netzverbindung" : (j.error || "unbekannt");
    // Neuberechnung offline: nur alle 2 min melden, alte Route bleibt stehen
    if (!pend.reroute || now() - (onRoute.errT || 0) > 120000) { onRoute.errT = now(); toast(pend.reroute ? `${msg} · Neuberechnung später, alte Route bleibt` : "Keine Route: " + msg); }
    if (!pend.reroute) say(offline ? "Keine Netzverbindung, Route kann nicht berechnet werden" : "Keine Route gefunden");
    if (NAV && offline) NAV.tReq = now() + 30000;   // offline seltener versuchen (alle ~45 s)
    return;
  }
  // GPX-Route merken, damit sie nach der Navigation zurückkommt
  const backup = NAV ? NAV.backup : (R && R.ll ? { ll: R.ll, name: R.name, wpts: WPTS, pois: POIS } : null);
  // Neuberechnung zum selben Ziel: vorhandene POIs (oder die laufende Abfrage) weiter verwenden statt Overpass neu zu fragen
  const prev = NAV, same = prev && prev.dest.lat === pend.dest.lat && prev.dest.lon === pend.dest.lon && now() - (prev.poiT || 0) < 30 * 60000;
  const keepPois = same ? POIS : null;
  NAV = { dest: pend.dest, man: j.man || [], km: j.km, min: j.min, profile: pend.profile, tReq: now(), offSince: 0, backup, pending: false, vias: (pend.vias || []).map((v) => ({ ...v })) };
  WPTS = []; POIS = keepPois || [];
  buildRoute(j.pts, "Navigation: " + pend.dest.name);
  // Manöver auf die Route legen (der Reihe nach, damit Schleifen nicht verwechselt werden)
  let si = 0;
  for (const m of NAV.man) {
    const [x, y] = toXY(m.lat, m.lon); let best = si, bd = 1e18;
    for (let i = si; i < R.pts.length; i++) { const q = R.pts[i], dd = (q.x - x) ** 2 + (q.y - y) ** 2; if (dd < bd) { bd = dd; best = i; } if (bd < 64 && dd > 10000) break; }
    m.d = R.pts[best].d; si = best;
  }
  UI.nav = { name: pend.dest.name, d: R.L, lat: pend.dest.lat, lon: pend.dest.lon, isRoute: true };
  for (const v of NAV.vias) { const [x, y] = toXY(v.lat, v.lon); v.d = routeNearestLoc(x, y).d; }
  store.set("t7nav", { dest: pend.dest, profile: pend.profile, vias: NAV.vias }); call("setNav", true);
  R.last = 0;
  relocate();
  if (same && POIS.length) { NAV.poiTag = prev.poiTag; NAV.poiT = prev.poiT; }
  else { NAV.poiTag = "nav:" + pend.seq; NAV.poiT = now(); if (!SAVE.demo) call("fetchPoisFor", JSON.stringify(j.pts.filter((_, i) => i % 4 === 0 || i === j.pts.length - 1)), NAV.poiTag); }
  S.free = false; DEST = null; closeDest();
  if (!pend.reroute) { UI.mapMode = "overview"; setTimeout(() => { if (UI.mapMode === "overview") UI.mapMode = "follow"; }, 4000); }
  const t = `${de(j.km, j.km < 100 ? 1 : 0)} Kilometer, ${navDur(j.min)}`;
  toast((pend.reroute ? "Neu berechnet: " : "Route: ") + t);
  say(pend.reroute ? "Route neu berechnet" : `Route berechnet. ${t}.`);
}
const navDur = (min) => { min = Math.max(1, Math.round(min)); const h = Math.floor(min / 60), m = min % 60; return min < 60 ? min + " Minuten" : `${h} ${h === 1 ? "Stunde" : "Stunden"}${m ? ` ${m} Minuten` : ""}`; };
function stopNav(silent) {
  if (!NAV) { UI.nav = null; return "Navigation beendet"; }
  const b = NAV.backup; NAV = null; UI.nav = null; UI.navPending = null; store.set("t7nav", null); call("setNav", false);
  if (b) { WPTS = b.wpts || []; POIS = b.pois || []; buildRoute(b.ll, b.name); relocate(); }
  else { R = null; S.dist = null; POIS = []; BOXES = []; }
  if (!silent) toast("Navigation beendet");
  return "Navigation beendet";
}
// Abbiege-Ansagen (Navigation und GPX-Track): Vorwarnung (250/400/800 m je nach Tempo) und „jetzt“
function announceAhead() {
  const v = dispSpeed().v || 0, a = manAhead();
  if (!a) return;
  const m = a.m, far = v > 80 ? 800 : v > 50 ? 400 : 250, near = Math.max(35, v / 3.6 * 3);
  if (!m.saidA && a.ds <= far && a.ds > near * 2) { m.saidA = true; S.curveHot = now() + 3500; say(`In ${Math.max(50, Math.round(a.ds / 50) * 50)} Metern ${m.alert || manText(m)}`, 3); }
  if (!m.saidN && a.ds <= near && !isDestM(m)) { m.saidN = true; m.saidA = true; S.curveHot = now() + 3500; say(m.now || manText(m), 3); }
}

// ---- Abbiegehinweise auf GPX-Tracks: Valhalla ordnet die nächsten ~25 km dem Straßennetz zu (trace_route)
const GPXT = { route: null, from: 0, to: 0, man: [], seq: 0, busy: false, t: -1e9, err: 0 };
const TURN_TYPES = new Set([9, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 23, 24, 26, 37, 38]);
function gpxTurnTick() {
  if (O.gpxTurns === false || NAV || !R || !NATIVE || SAVE.demo || S.dist == null || S.off > 300) return;
  if (GPXT.route !== R) Object.assign(GPXT, { route: R, from: 0, to: 0, man: [], err: 0, t: Math.min(GPXT.t, now() - 20000) });
  const need = S.dist + 8000 > GPXT.to || S.dist < GPXT.from;
  if (!need || GPXT.busy || now() - GPXT.t < (GPXT.err >= 3 ? 300000 : 20000)) return;
  const from = Math.max(0, S.dist - 500), to = Math.min(R.L, from + 25000), pts = [];
  let lastD = -1e9;
  for (const q of R.pts) { if (q.d < from) continue; if (q.d > to) break; if (q.d - lastD >= 40) { pts.push(toLL(q.x, q.y).map((v) => +v.toFixed(6))); lastD = q.d; } }
  if (pts.length < 2) return;
  GPXT.busy = true; GPXT.t = now(); GPXT.seq++; GPXT.pending = { from, to, route: R };
  call("trace", JSON.stringify({ seq: GPXT.seq, pts }));
}
function onTrace(j) {
  if (j.seq !== GPXT.seq) return; GPXT.busy = false;
  const pend = GPXT.pending; if (!pend || pend.route !== R) return;
  if (j.error) { GPXT.err++; console.log("trace_route: " + j.error); return; }
  GPXT.err = 0;
  const pts = R.pts; let si = 0; while (si < pts.length - 1 && pts[si].d < pend.from) si++;
  const old = GPXT.man, out = [];
  for (const m of j.man || []) {
    const [x, y] = toXY(m.lat, m.lon); let best = si, bd = 1e18;
    for (let i = si; i < pts.length && pts[i].d <= pend.to + 200; i++) { const dd = (pts[i].x - x) ** 2 + (pts[i].y - y) ** 2; if (dd < bd) { bd = dd; best = i; } if (bd < 64 && dd > 40000) break; }
    si = best; m.d = pts[best].d;
    if (!TURN_TYPES.has(m.type) || bd > 2500 || m.d > pend.to - 300) continue;   // nur echte Abbiegungen, nah am Track, nicht am künstlichen Fensterende
    const prev = old.find((o) => Math.abs(o.d - m.d) < 40 && o.type === m.type); if (prev) { m.saidA = prev.saidA; m.saidN = prev.saidN; }
    out.push(m);
  }
  GPXT.from = pend.from; GPXT.to = pend.to; GPXT.man = out;
  console.log(`trace_route km ${Math.round(pend.from / 1000)}–${Math.round(pend.to / 1000)}: ${(j.man || []).length} roh → ${out.length} Abbiegungen ` + (j.man || []).map((m) => m.type + "@" + Math.round((m.d || 0) / 100) / 10).join(","));
}

// ---- Tempolimit und Belag voraus (Valhalla trace_attributes, Fenster 20 km, für Navigation und GPX-Tracks)
const ATTR = { route: null, from: 0, to: 0, segs: [], seq: 0, busy: false, t: -1e9, err: 0 };
const UNPAVED = { compacted: "verdichteter Schotter", gravel: "Schotter", dirt: "Erdweg", path: "Pfad", impassable: "unbefahrbar" };
const SURF = Object.assign({ paved_smooth: "Asphalt", paved: "Asphalt", paved_rough: "rauer Asphalt" }, UNPAVED);
function attrTick() {
  if (O.limitShow === false || !R || !NATIVE || SAVE.demo || S.dist == null || S.off > 300) return;
  if (ATTR.route !== R) Object.assign(ATTR, { route: R, from: 0, to: 0, segs: [], err: 0, t: Math.min(ATTR.t, now() - 20000) });   // Neuberechnung: Mindestabstand 20 s bleibt (FOSSGIS-Server schonen)
  const need = S.dist + 6000 > ATTR.to || S.dist < ATTR.from;
  if (!need || ATTR.busy || now() - ATTR.t < (ATTR.err >= 3 ? 300000 : 20000)) return;
  const from = Math.max(0, S.dist - 300), to = Math.min(R.L, from + 20000), pts = [];
  let lastD = -1e9;
  for (const q of R.pts) { if (q.d < from) continue; if (q.d > to) break; if (q.d - lastD >= 40) { pts.push(toLL(q.x, q.y).map((v) => +v.toFixed(6))); lastD = q.d; } }
  if (pts.length < 2) return;
  ATTR.busy = true; ATTR.t = now(); ATTR.seq++; ATTR.pending = { from, to, route: R };
  call("attrs", JSON.stringify({ seq: ATTR.seq, pts }));
}
function onAttr(j) {
  if (j.seq !== ATTR.seq) return; ATTR.busy = false;
  const pend = ATTR.pending; if (!pend || pend.route !== R) return;
  if (j.error || !j.edges || !j.edges.length) { ATTR.err++; console.log("trace_attributes: " + (j.error || "keine Kanten")); return; }
  ATTR.err = 0;
  const total = j.edges.reduce((a, e) => a + e.l, 0) || 1, f = (pend.to - pend.from) / total;   // auf die Fensterlänge skalieren
  let d = pend.from; const segs = [];
  for (const e of j.edges) { const len = e.l * f; const lim = e.lim > 0 && e.lim < 200 ? e.lim : 0; const last = segs[segs.length - 1];
    if (last && last.lim === lim && last.sf === e.sf) last.d1 = d + len; else segs.push({ d0: d, d1: d + len, lim, sf: e.sf, rc: e.rc }); d += len; }
  ATTR.from = pend.from; ATTR.to = pend.to; ATTR.segs = segs;
  console.log(`trace_attributes km ${Math.round(pend.from / 1000)}–${Math.round(pend.to / 1000)}: ${segs.length} Abschnitte, Limits ${[...new Set(segs.map((x) => x.lim))].join("/")}, Belag ${[...new Set(segs.map((x) => x.sf))].join("/")}`);
}
function attrAt(d) { if (ATTR.route !== R || S.off > 300) return null; for (const g of ATTR.segs) if (d >= g.d0 && d < g.d1) return g; return null; }
const limitNow = () => { const g = S.dist != null ? attrAt(S.dist) : null; return g && g.lim ? g.lim : 0; };
function surfaceAhead() {
  if (S.dist == null || ATTR.route !== R) return null;
  const cur = attrAt(S.dist); if (cur && UNPAVED[cur.sf]) return null;   // schon auf Schotter: nichts ankündigen
  for (const g of ATTR.segs) if (g.d0 > S.dist && g.d0 - S.dist < 1500 && UNPAVED[g.sf] && g.d1 - g.d0 > 100) return { g, ds: g.d0 - S.dist };
  return null;
}

// ---- Fahrverbote entlang einer GPX-Route (OSM access/motor_vehicle/motorcycle), einmal pro Route
const ACC = { route: null, tag: "", items: [], busy: false, t: -1e9, err: 0 };
const HWNAME = { track: "Feldweg/Forstweg", path: "Pfad", bridleway: "Reitweg", service: "Zufahrt", unclassified: "Nebenstraße", residential: "Wohnstraße", footway: "Fußweg", cycleway: "Radweg" };
function accessTick() {
  if (O.accessWarn === false || !R || NAV || !NATIVE || SAVE.demo || ACC.busy) return;
  if (ACC.route === R) return;
  if (now() - ACC.t < (ACC.err >= 2 ? 600000 : 60000)) return;
  const pts = R.ll || []; if (pts.length < 2) return;
  const step = Math.max(1, Math.floor(pts.length / 3000));
  ACC.busy = true; ACC.t = now(); ACC.tag = GPXTAG + "#" + pts.length; ACC.pend = R;
  call("accessCheck", JSON.stringify(pts.filter((_, i) => i % step === 0 || i === pts.length - 1)), ACC.tag);
}
function onAccess(j) {
  if (j.tag !== ACC.tag) return; ACC.busy = false;
  const route = ACC.pend; if (route !== R) return;
  if (j.error) { ACC.err++; console.log("Fahrverbot-Abfrage: " + j.error); return; }
  ACC.err = 0; ACC.route = R;
  const items = [];
  const part = (j.items || []).find((it) => it.partial); if (part) console.log(`Fahrverbote: ${part.partial} Abschnitt(e) nicht abrufbar`);
  for (const it of (j.items || []).filter((x) => !x.partial)) { const [x, y] = toXY(it.lat, it.lon); const n = routeNearestLoc(x, y); if (n.off < 80) items.push({ ...it, d: n.d, x, y }); }
  items.sort((a, b) => a.d - b.d);
  // benachbarte Wegstücke zu Abschnitten zusammenfassen
  const merged = []; for (const it of items) { const l = merged[merged.length - 1]; if (l && it.d - l.d1 < 400) { l.d1 = it.d; l.n++; } else merged.push({ ...it, d0: it.d, d1: it.d, n: 1 }); }
  ACC.items = merged;
  console.log(`Fahrverbote entlang ${R.name}: ${items.length} Wege → ${merged.length} Abschnitte`);
  if (merged.length) toast(`Achtung: ${merged.length} Abschnitt${merged.length > 1 ? "e" : ""} mit Fahrverbot laut OSM auf dieser Route`);
}
function accessAhead() {
  if (ACC.route !== R || S.dist == null || S.off > 300) return null;
  for (const a of ACC.items) if (a.d1 > S.dist - 50) return { a, ds: Math.max(0, a.d0 - S.dist) };
  return null;
}

// ---- Zurück zum Track: Route zum nächsten Trackpunkt vor mir, danach geht es auf der GPX-Route weiter
function backToTrack() {
  if (!R || NAV) return "–";
  if (!P0 || !gpsLive()) { toast("Noch keine GPS-Position"); return "kein GPS"; }
  const near = routeNearestLoc(S.x, S.y);
  const dT = clamp(Math.max(near.d, S.lastOnD || 0) + 200, 0, R.L);
  const q = routeAt(dT), [lat, lon] = toLL(q.x, q.y);
  return startNav({ name: "Zurück zum Track", sub: `${R.name} · km ${de(dT / 1000, 1)}`, lat, lon, track: true });
}

// ---- Rundtour-Generator: 3 Rundkurse in verschiedene Richtungen (Kreis durch den Startpunkt, 4 Stützpunkte, Profil kurvig)
const ROUND = { pending: {}, vars: [], hours: 0, start: null, left: 0 };
function llMove(lat, lon, bearingDeg, km) { const b = bearingDeg * RAD; return [lat + km / 111.32 * Math.cos(b), lon + km / (111.32 * Math.cos(lat * RAD)) * Math.sin(b)]; }
function roundTrip(hours) {
  const p = posLL(); if (!p) { toast("Noch keine GPS-Position"); return "kein GPS"; }
  if (!NATIVE) { toast("Routing nur in der Android-App"); return "–"; }
  const km = hours * 45, r = km / (2 * Math.PI * 1.6);   // ~45 km/h kurvig, Straßen ~60 % länger als der Kreis (gemessen)
  const base = Math.random() * 360;
  Object.assign(ROUND, { pending: {}, vars: [], hours, start: p, left: 3 });
  for (let k = 0; k < 3; k++) {
    roundRequest(k, base + k * 120, r, 0);
  }
  toast(`Berechne 3 Rundtouren à ca. ${de(hours * 45)} km …`);
  return "Rundtouren";
}
function roundRequest(k, b, r, tries) {
  const p = ROUND.start, c = llMove(p[0], p[1], b, r);
  const pts = [1, 2, 3, 4].map((i) => { const q = llMove(c[0], c[1], b + 180 + i * 72, r); return { name: "Stützpunkt " + i, lat: q[0], lon: q[1] }; });
  const seq = ++navSeq; ROUND.pending[seq] = { k, b, r, pts, tries };
  call("route", JSON.stringify({ seq, fromLat: p[0], fromLon: p[1], toLat: p[0], toLon: p[1], profile: "kurvig", via: pts.map((v) => ({ lat: v.lat, lon: v.lon })) }));
}
function onRound(j) {
  const pd = ROUND.pending[j.seq]; delete ROUND.pending[j.seq]; ROUND.left--;
  if (!j.error && j.pts && j.pts.length > 1) {
    // Selbstkalibrierung: Fahrzeit weicht >25 % vom Wunsch ab → einmal (max. zweimal) mit skaliertem Radius neu rechnen
    const ratio = j.km / (ROUND.hours * 45);   // Ziel nach Strecke (≈45 km/h auf kurvigen Straßen); Valhallas Zeitschätzung ist für Motorräder sehr vorsichtig
    if ((ratio > 1.25 || ratio < 0.75) && pd.tries < 2) { ROUND.left++; roundRequest(pd.k, pd.b, pd.r / Math.max(.3, Math.min(3, ratio)), pd.tries + 1); return; }
    ROUND.vars.push({ ...pd, km: j.km, min: j.min });
  }
  if (ROUND.left > 0) return;
  if (!ROUND.vars.length) { toast("Keine Rundtour gefunden" + (j.error ? ": " + j.error : "")); return; }
  ROUND.vars.sort((a, b) => a.k - b.k);
  const dirName = (b) => DIRS[Math.round((((b % 360) + 360) % 360) / 45) % 8];
  openMenu(`Rundtour ${ROUND.hours.toString().replace(".", ",")} h – Variante wählen`, ROUND.vars.map((v, i) => ({ icon: String(i + 1), color: ["#1474ff", "#00897b", "#7b3fe4"][i % 3], label: `Richtung ${dirName(v.b)} · ${de(v.km)} km`, sub: `${de(v.km / 45, 1)} h bei 45 km/h · Valhalla schätzt ${hm(v.min * 60)} h · zurück zum Start`, fn: () => {
    closeMenu(); const s0 = ROUND.start;
    return startNav({ name: `Rundtour ${dirName(v.b)}`, sub: `${de(v.km)} km · zurück zum Start`, lat: s0[0], lon: s0[1], round: true }, "kurvig", false, v.pts);
  } })));
}
function openRoundMenu(parent) {
  return openMenu("Rundtour ab hier", [1, 1.5, 2, 3, 4].map((h) => ({ icon: "⟳", color: "#00897b", label: `${h.toString().replace(".", ",")} Stunden`, sub: `ca. ${de(h * 45)} km kurvig, 3 Varianten`, fn: () => { closeMenu(); return roundTrip(h); } })), parent);
}

// ---- Zwischenziele: hinzufügen (nach Lage auf der Route sortiert), entfernen
function addVia(v) {
  const via = { name: v.name, lat: v.lat, lon: v.lon };
  if (!NAV) return startNav(via);   // ohne Navigation wird es einfach das Ziel
  if ((NAV.vias || []).length >= 8) { toast("Höchstens 8 Zwischenziele"); return "–"; }
  const all = (NAV.vias || []).concat([via]).map((x) => { const [px, py] = toXY(x.lat, x.lon); return { ...x, d: routeNearestLoc(px, py).d }; }).sort((a, b) => a.d - b.d);
  toast(`Zwischenziel: ${via.name} – Route wird neu berechnet`);
  return startNav(NAV.dest, NAV.profile, true, all);
}
function removeVia(i) {
  if (!NAV || !NAV.vias[i]) return "–";
  const rest = NAV.vias.filter((_, k) => k !== i);
  toast("Zwischenziel entfernt"); return startNav(NAV.dest, NAV.profile, true, rest);
}
function openViaMenu(parent) {
  if (!NAV || !NAV.vias.length) { toast("Keine Zwischenziele"); return "–"; }
  return openMenu("Zwischenziele", NAV.vias.map((v, i) => ({ icon: String(i + 1), color: "#1e88e5", label: v.name, sub: (v.d != null && S.dist != null ? fmtDist(Math.max(0, v.d - S.dist)) + " · " : "") + "Grün = entfernen", fn: () => { closeMenu(); return removeVia(i); } })), parent);
}

function navChecks() {
  if (RESUME && !NAV && !UI.navPending && gpsLive() && !SAVE.demo && NATIVE) { const r = RESUME; RESUME = null; toast("Navigation fortsetzen: " + r.dest.name); startNav(r.dest, r.profile, true, r.vias || []); }
  if (S.dist == null || !gpsLive()) return;
  announceAhead();
  if (!NAV) { if (R && S.off < 60) S.lastOnD = S.dist; return; }
  // Zwischenziel erreicht → aus der Liste (sonst schickt eine Neuberechnung zurück)
  if (NAV.vias && NAV.vias.length && S.off < 80) {
    // erreicht = wirklich nah dran (80 m) oder deutlich daran vorbei (falls es etwas neben der Straße liegt)
    const hit = NAV.vias.find((x) => x.d != null && (distLL(S.gps.lat, S.gps.lon, x.lat, x.lon) < 80 || (S.dist > x.d + 200 && S.dist < x.d + 2000 && x.d > 100)));
    if (hit) { NAV.vias = NAV.vias.filter((x) => x !== hit); store.set("t7nav", { dest: NAV.dest, profile: NAV.profile, vias: NAV.vias }); toast("Zwischenziel erreicht: " + hit.name); say("Zwischenziel erreicht. " + hit.name, 2); }
  }
  const v = dispSpeed().v || 0;
  // Neuberechnung, wenn ich die Route verlassen habe (5 s mehr als 60 m daneben)
  if (S.off > 60 && v > 6) { if (!NAV.offSince) NAV.offSince = now(); }
  else NAV.offSince = 0;
  if (NAV.offSince && now() - NAV.offSince > 5000 && !NAV.pending && now() - NAV.tReq > 15000) { NAV.offSince = 0; startNav(NAV.dest, NAV.profile, true); }
}

// ---- Suche
function openSearch(q) {
  UI.search = { q: q || "", sel: 0, online: [], seq: 0, busy: false, err: "" };
  const el = $("search"); el.hidden = false;
  el.innerHTML = `<div class="mbox"><div class="sq"><input id="sqIn" type="search" enterkeyhint="search" autocomplete="off" placeholder="Ort, Adresse, POI oder 48.12, 8.34"><button id="sqX">✕</button></div><div class="mlist" id="sqList"></div><div class="mfoot">Tippen oder Weiß ▲ / Gelb ▼ · Grün wählen · Rot schließen · lange auf die Karte drücken setzt ein Ziel</div></div>`;
  const inp = $("sqIn"); inp.value = UI.search.q;
  inp.addEventListener("focus", () => { releaseAll(); call("setTyping", true); });
  inp.addEventListener("blur", () => call("setTyping", false));
  inp.addEventListener("input", () => { UI.search.q = inp.value; UI.search.sel = 0; renderSearch(); queueSearch(); });
  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); inp.blur(); if (searchItems().length) searchOk(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); inp.blur(); searchMove(1); }
    else if (e.key === "Escape") { e.preventDefault(); closeSearch(); }
  });
  $("sqX").onclick = closeSearch;
  el.onclick = (e) => { if (e.target === el) closeSearch(); };
  el.addEventListener("pointerdown", (e) => e.stopPropagation());
  renderSearch();
  setTimeout(() => inp.focus(), 50);
  if (UI.search.q) queueSearch();
  return "Ziel suchen";
}
function closeSearch() { const inp = $("sqIn"); if (inp) inp.blur(); call("setTyping", false); releaseAll(); UI.search = null; const el = $("search"); el.hidden = true; el.innerHTML = ""; return "Suche zu"; }
function parseCoord(q) {
  const m = q.trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:[.,]\d+)?)$/);
  if (!m) return null;
  const lat = parseFloat(m[1].replace(",", ".")), lon = parseFloat(m[2].replace(",", "."));
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { name: `${lat.toFixed(5)}, ${lon.toFixed(5)}`, sub: "Koordinate", lat, lon, icon: "⌖", color: "#455a64" } : null;
}
function searchItems() {
  const s = UI.search; if (!s) return [];
  const q = s.q.trim().toLowerCase(), out = [];
  if (!q) {
    for (const r of RECENT) out.push({ ...r, icon: "↺", color: "#5b6472", head: "Letzte Ziele" });
    for (const m of MARKS.slice(-5).reverse()) out.push({ name: "Wegpunkt " + m.n, sub: "gespeichert", lat: m.lat, lon: m.lon, icon: "◆", color: "#7b3fe4", head: "Wegpunkte" });
    return out;
  }
  const c = parseCoord(q); if (c) out.push(c);
  const local = [];
  for (const p of POIS.concat(WPTS, NEAR)) if (p.name && CAT[p.cat] && (p.name.toLowerCase().includes(q) || CAT[p.cat].label.toLowerCase().includes(q))) local.push({ name: p.name, sub: CAT[p.cat].label, lat: p.lat, lon: p.lon, icon: CAT[p.cat].g, color: CAT[p.cat].color, head: p.near ? "In der Nähe" : "Auf der Route" });
  for (const r of RECENT) if (r.name.toLowerCase().includes(q)) local.push({ ...r, icon: "↺", color: "#5b6472", head: "Letzte Ziele" });
  out.push(...local.slice(0, 6));
  for (const o of s.online) out.push({ ...o, icon: ({ city: "●", town: "●", village: "●", street: "═", house: "⌂" })[o.kind] || "⌕", color: "#1474ff", head: "Suchergebnisse" });
  return out;
}
function renderSearch() {
  const s = UI.search, list = $("sqList"); if (!s || !list) return;
  const items = searchItems(); s.sel = clamp(s.sel, 0, Math.max(0, items.length - 1));
  let head = "", html = "";
  items.forEach((it, i) => {
    if (it.head !== head) { head = it.head; html += `<div class="shead">${esc(head)}</div>`; }
    const dd = airDist(it.lat, it.lon);
    html += `<div class="mi${i === s.sel ? " sel" : ""}" data-i="${i}"><i style="background:${it.color}">${esc(it.icon)}</i><div style="min-width:0"><b>${esc(it.name)}</b><small>${esc([it.sub, dd != null ? fmtDist(dd) + " Luftlinie" : ""].filter(Boolean).join(" · "))}</small></div></div>`;
  });
  if (s.busy) html += `<div class="shead">Suche läuft …</div>`;
  else if (s.err) html += `<div class="shead">Suche fehlgeschlagen: ${esc(s.err)}</div>`;
  else if (!items.length) html += `<div class="shead">${s.q.trim().length < 3 ? "Mindestens 3 Zeichen eingeben" : "Nichts gefunden"}</div>`;
  list.innerHTML = html;
  list.querySelectorAll(".mi").forEach((r) => r.onclick = (e) => { e.stopPropagation(); s.sel = +r.dataset.i; searchOk(); });
  const sel = list.querySelector(".mi.sel");
  if (sel) { const top = sel.offsetTop - list.offsetTop, hh = sel.offsetHeight; if (top + hh > list.scrollTop + list.clientHeight) list.scrollTop = top + hh - list.clientHeight + 4; else if (top < list.scrollTop) list.scrollTop = top - 30; }
}
function queueSearch() {
  const s = UI.search; clearTimeout(queueSearch.h);
  s.online = []; s.err = ""; s.busy = false;
  const q = s.q.trim(); if (q.length < 3 || parseCoord(q)) { renderSearch(); return; }
  queueSearch.h = setTimeout(() => {
    if (!UI.search) return;
    const p = posLL() || (P0 ? [P0.lat, P0.lon] : [51, 10]);
    s.seq = ++navSeq; s.busy = true; renderSearch();
    if (NATIVE) call("search", q, p[0], p[1], s.seq);
    else fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lang=de&lat=${p[0]}&lon=${p[1]}`).then((r) => r.json()).then((j) => window.T7.searchResult({ seq: s.seq, items: (j.features || []).map((f) => { const pr = f.properties; return { name: pr.name || [pr.street, pr.housenumber].filter(Boolean).join(" "), sub: [pr.postcode, pr.city || pr.county, pr.country].filter(Boolean).join(" "), kind: pr.type, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }; }) })).catch((e) => window.T7.searchResult({ seq: s.seq, error: String(e.message || e) }));
  }, 550);
}
function searchMove(d) { const s = UI.search, n = searchItems().length; if (!n) return "–"; s.sel = (s.sel + d + n) % n; renderSearch(); return searchItems()[s.sel].name; }
function searchOk() { const it = searchItems()[UI.search.sel]; if (!it) return "–"; closeSearch(); return openDest({ name: it.name, sub: it.sub, lat: it.lat, lon: it.lon }); }
function openRecent() {
  if (!RECENT.length) { toast("Noch keine Ziele"); return "keine Ziele"; }
  return openMenu("Letzte Ziele", RECENT.map((r) => ({ icon: "↺", color: "#1474ff", label: r.name, sub: [r.sub, (() => { const d = airDist(r.lat, r.lon); return d != null ? fmtDist(d) + " Luftlinie" : ""; })()].filter(Boolean).join(" · "), fn: () => { closeMenu(); return startNav(r); } })), UI.menu);
}

// ---- Zielkarte (unten auf der Karte): Profil wählen, Route berechnen
function openDest(d) {
  DEST = d; closePoi();
  if (UI.page !== "karte") goPage("karte");
  if (P0) { const [x, y] = toXY(d.lat, d.lon); S.free = true; S.panX = x; S.panY = y; UI.mapMode = "north"; }
  renderDest();
  return d.name;
}
function renderDest() {
  let el = $("destCard");
  if (!el) { el = document.createElement("div"); el.id = "destCard"; el.className = "poicard glass"; $("mapWrap").appendChild(el); el.addEventListener("pointerdown", (e) => e.stopPropagation()); el.addEventListener("pointerup", (e) => e.stopPropagation()); }
  if (!DEST) { el.hidden = true; return; }
  const d = DEST, dd = airDist(d.lat, d.lon), prof = O.navProfile || "kurvig";
  el.innerHTML = `<i style="background:#d92626">⚑</i><div class="pc-t"><b>${esc(d.name)}</b><small>${esc(d.sub || "Ziel")}</small><span>${dd != null ? fmtDist(dd) + " Luftlinie" : "Position unbekannt"}</span><em>${d.lat.toFixed(5)}, ${d.lon.toFixed(5)}</em></div>
    <div class="chips">${Object.keys(NAVPROF).map((k) => `<button data-p="${k}" class="${k === prof ? "on" : ""}">${NAVPROF[k]}</button>`).join("")}</div>
    <div class="pc-b"><button id="dcGo" class="pc-go">Grün · Route berechnen</button>${NAV ? `<button id="dcVia">Als Zwischenziel</button>` : ""}<button id="dcClose">Rot · Abbrechen</button></div>`;
  el.hidden = false;
  el.querySelectorAll(".chips button").forEach((b) => b.onclick = () => { O.navProfile = b.dataset.p; saveOpts(); renderDest(); });
  $("dcGo").onclick = destGo; $("dcClose").onclick = closeDest;
  if ($("dcVia")) $("dcVia").onclick = () => { const d = DEST; closeDest(); addVia(d); };
}
function closeDest() { DEST = null; const el = $("destCard"); if (el) el.hidden = true; if (S.free && !NAV) S.free = false; return "Ziel verworfen"; }
function destGo() { if (!DEST) return "–"; const d = DEST; return startNav(d, O.navProfile); }
function destProfile(dir) { const ks = Object.keys(NAVPROF); O.navProfile = ks[(ks.indexOf(O.navProfile || "kurvig") + dir + ks.length) % ks.length]; saveOpts(); renderDest(); return NAVPROF[O.navProfile]; }
function screenToLL(px, py) {
  if (!MAPT) return null;
  const t = MAPT, dx = px * t.d - t.ox, dy = py * t.d - t.oy;
  const x = t.cx + (t.cs * dx + t.sn * dy) / t.scale, y = t.cy + (-t.sn * dx + t.cs * dy) / t.scale;
  return toLL(x, y);
}
$("mbSearch").onclick = () => openSearch();
$("mbRadar").onclick = () => toggleRadar();
mw.addEventListener("wheel", (e) => { e.preventDefault(); UI.zoom = clamp(UI.zoom - Math.sign(e.deltaY), 8, 18); }, { passive: false });
$("mbPlus").onclick = () => { UI.zoom = clamp(UI.zoom + 1, 8, 18); };
$("mbMinus").onclick = () => { UI.zoom = clamp(UI.zoom - 1, 8, 18); };
$("mbCenter").onclick = () => { S.free = false; if (UI.mapMode === "overview") UI.mapMode = "follow"; };

// Anzeige-Position: zwischen den GPS-Punkten (4/s) weiterrechnen und weich nachführen
const V = { x: 0, y: 0, h: -Math.PI / 2, init: false };
// Funkloch/Tunnel: bis 60 s mit dem letzten Tempo entlang der Route weiterrechnen (nur wenn man vorher auf der Route war)
function deadReckon(dt) {
  if (SAVE.demo || !R || S.dist == null) { S.dr = false; return; }
  const lost = !gpsLive() && S.gps.t > 0;
  if (!lost) { S.drSp = dispSpeed().v; S.drOk = S.off < 50; S.drT0 = 0; S.dr = false; return; }
  if (!S.drOk || !(S.drSp > 15)) { S.dr = false; return; }
  if (!S.drT0) S.drT0 = now();
  if (now() - S.drT0 > 60000 || S.dist >= R.L - 20) { S.dr = false; return; }
  S.dr = true;
  S.dist = Math.min(R.L, S.dist + S.drSp / 3.6 * dt);
  const q = routeAt(S.dist); if (!q) return;
  S.x = q.x; S.y = q.y; S.h = q.h; S.off = 0; R.last = q.i; S.gps.tFix = now();
}
function smoothView(dt) {
  if (!P0) return;
  if (SAVE.demo) {   // Demo liefert jedes Bild eine neue Position
    if (!V.init) { V.x = S.x; V.y = S.y; V.h = S.h; V.init = true; }
    const k = 1 - Math.exp(-dt * 12);
    V.x += (S.x - V.x) * k; V.y += (S.y - V.y) * k;
    springHeading(S.h, dt, 6);
    return;
  }
  // Wo bin ich *jetzt*? Letzte Position + Tempo × echtes Alter (max. 2 s)
  // letztes Tempo auch über kurze GPS-Lücken halten (bis 4 s), sonst bremst die Karte bei jeder Lücke
  const spNow = dispSpeed().v; if (!isNaN(spNow)) { V.lastSp = spNow; V.lastSpT = now(); }
  const spRaw = now() - (V.lastSpT || 0) < 4000 ? V.lastSp : 0;
  // Tempo für die Bewegung über ~1 s glätten (verrauschte GPS-Tempi sollen die Karte nicht pulsieren lassen)
  V.spS = V.spS == null ? spRaw : V.spS + (spRaw - V.spS) * (1 - Math.exp(-dt * 1.2));
  const v = V.spS < 2 ? 0 : V.spS / 3.6;
  const age = S.gps.tFix ? Math.min(4, (now() - S.gps.tFix) / 1000) : 0;
  const tx = S.x + Math.cos(S.h) * v * age, ty = S.y + Math.sin(S.h) * v * age;
  if (!isFinite(tx) || !isFinite(ty)) return;
  if (!isFinite(V.x) || !isFinite(V.y) || !isFinite(V.h)) V.init = false;
  if (!isFinite(V.spS)) V.spS = spRaw || 0;
  if (!V.init || Math.hypot(tx - V.x, ty - V.y) > 250) { V.x = tx; V.y = ty; V.h = S.h; V.w = 0; V.hT = S.h; V.mh = S.h; V.follow = false; V.init = true; return; }
  // 1) gleichmäßig mit dem gefahrenen Tempo vorwärts (in Richtung der angezeigten Karte)
  // Fahrtrichtung für die Bewegung separat glätten (die Kartendrehung hat ja eine Schwelle)
  if (V.mh == null) V.mh = S.h;
  { let e = S.h - V.mh; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI; V.mh += e * (1 - Math.exp(-dt * 4)); }
  V.x += Math.cos(V.mh) * v * dt; V.y += Math.sin(V.mh) * v * dt;
  // 2) den Rest-Fehler weich einregeln (Halbwertszeit ~0,5 s) – keine Ruckler bei neuen GPS-Punkten
  // Korrektur begrenzen: höchstens ±25 % des Tempos (+1 m/s), damit das Tempo der Karte gleichmäßig bleibt
  const ex = tx - V.x, ey = ty - V.y, err = Math.hypot(ex, ey);
  if (err > 0.01) {
    const want = err * (1 - Math.exp(-dt * 1.4));
    const cap = (0.25 * v + 1 + Math.max(0, err - 25) * 0.6) * dt;   // wächst stufenlos mit dem Abstand – kein Ruck
    const step = Math.min(want, cap);
    V.x += ex / err * step; V.y += ey / err * step;
  }
  // Ziel-Richtung: letzte GPS-Richtung + Kurvenrate × Alter (max. ±50°), im Stand nicht drehen
  const moving = v > 1.4;
  const turn = Math.abs(S.turn || 0) > 3 * RAD ? S.turn : 0;            // Mini-Kurvenraten ignorieren
  const ext = moving ? clamp(turn * Math.min(age, 1.5), -0.87, 0.87) : 0;
  springHeading(rotTarget(S.h + ext, moving, dt), dt, moving ? 5 : 2.5);
}
// Drehschwelle mit Gedächtnis: erst ab O.rotTh Grad Abweichung drehen, dann der Kurve bis zum Ende folgen
function rotTarget(raw, moving, dt) {
  const TH = (O.rotTh || 10) * RAD;
  if (V.hT == null) { V.hT = raw; V.follow = false; V.calm = 0; V.drift = 0; }
  if (!moving) { V.follow = false; return V.hT; }                   // im Stand: Karte steht
  let diff = raw - V.hT; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
  if (!V.follow) {
    // große Abweichung sofort, kleine aber anhaltende Abweichung (lange, sanfte Kurve) nach 3 s
    V.drift = Math.abs(diff) > TH / 2 ? V.drift + dt : 0;
    if (Math.abs(diff) > TH || V.drift > 3) { V.follow = true; V.calm = 0; }
  }
  if (V.follow) {
    V.hT = raw;
    // wieder einrasten, wenn die Kurve vorbei ist: kaum Kurvenrate für 0,8 s
    V.calm = Math.abs(S.turn || 0) < 2 * RAD ? V.calm + dt : 0;
    if (V.calm > 0.8) { V.follow = false; V.drift = 0; }
  }
  return V.hT;
}
// kritisch gedämpfte Feder: Drehung läuft sanft an und aus, ohne Überschwingen
function springHeading(target, dt, w0) {
  let err = target - V.h; while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
  if (Math.abs(err) > 2.6) { V.h = target; V.w = 0; return; }   // Wende/Neustart: direkt setzen
  const steps = Math.max(1, Math.ceil(dt / 0.008)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    let e = target - V.h; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
    const acc = w0 * w0 * e - 2 * w0 * (V.w || 0);
    V.w = (V.w || 0) + acc * h;
    V.h += V.w * h;
  }
  if (V.h > Math.PI) V.h -= 2 * Math.PI; else if (V.h < -Math.PI) V.h += 2 * Math.PI;
}
let tMap = 0;
let last = now(), tTick = 0, tWarn = 0, tStats = 0, tLive = 0, frameN = 0;
function frame() {
  const t = now(), dt = Math.min(.25, (t - last) / 1000); last = t; frameN++;
  try {
    if (SAVE.demo) demoStep(dt);
    counters(dt);
    deadReckon(dt);
    smoothView(dt);
    if (t - tTick > 120) { tTick = t; tick(); }
    if (t - tLive > 250) { tLive = t; liveChecks(); }
    if (t - tWarn > 600) { tWarn = t; computeWarnings(); }
    if (t - tStats > 800) { tStats = t; drawStats(); }
    // Karte ~20 Bilder/s (beim Verschieben flüssig), Minikarten ~10/s: schont Akku und Tablet in der Sonne
    // große Karte ~30 Bilder/s (beim Ziehen volle Rate) – halbiert die Rechenlast gegenüber jedem Bild
    const mapIdle = !drag && !SAVE.demo && !(dispSpeed().v > 1) && !S.free;   // im Stand reichen 4 Bilder/s – spart Akku
    if (UI.page === "karte" && (drag || t - tMap >= (mapIdle ? 250 : 31))) { tMap = t; drawMap($("mapC"), { zoom: UI.zoom, mode: UI.mapMode }); }
    if (UI.page === "home" && UI.home !== 1 && O.homeSide && frameN % 2 === 0) drawMap($("homeMini"), { zoom: UI.miniZoom, mode: "follow", mini: true });
    if (UI.page === "home" && UI.home === 1 && O.homeDesign !== "klassik") { if (frameN % 2 === 0) drawMap($("ckMap"), { zoom: UI.miniZoom, mode: "follow", mini: true }); else if (O.homeDesign === "race") drawRaceBar(); else drawGauge2(); if (frameN % 20 === 0) renderCkPois(); }
    if (frameN % 30 === 0) { const mb = $("mbPois"); if (mb.hidden === !!R) mb.hidden = !R; if (RP.open && frameN % 60 === 0) renderRoutePois(true); }
    if (UI.page === "road" && frameN % 3 === 0) drawMap($("rbMini"), { zoom: 15, mode: "follow", mini: true });
    if (UI.page === "road" && frameN % 15 === 1) drawProfile($("rbProf"));
    if (UI.page === "home" && frameN % 6 === 0) $("app").querySelectorAll(".ribbonC").forEach(drawRibbon);
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
readTheme(); lastNight = null;   // erster Takt setzt Tag/Nacht und liest die Farben danach neu
goPage("home");
requestAnimationFrame(frame);
function restoreRec() {   // läuft eine Aufnahme schon (App oder Oberfläche neu gestartet)? Dann weiter anzeigen
  let st = null; try { st = JSON.parse(call("recState") || "null"); } catch {}
  if (!st || !st.on) return;
  S.recording = true; S.recKm = st.km || 0;
  if (!P0 && st.pts.length) setOrigin(st.pts[0][0], st.pts[0][1]);
  S.track = st.pts.map(([lat, lon]) => { const [x, y] = toXY(lat, lon); return { x, y, lat, lon, ele: NaN, t: "" }; });
  toast(`GPX-Aufnahme läuft weiter · ${de(S.recKm, 1)} km`);
}
if (NATIVE) setTimeout(() => { call("ready"); restoreRec(); }, 50); else toast("Demo-Modus: simulierte Fahrt im Schwarzwald");

})();
