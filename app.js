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
  adventure: { label: "Adventure", sub: "Touren mit Schotter", rotTh: 10, gloves: true, offTol: 150, camWarn: "aus", homeDesign: "rund", tileSize: "m", accessWarn: true, gpxTurns: true, limitShow: true, limitWarn: true, longMs: 600, poiShow: "alle", radar: false, navProfile: "kurvig", theme: "auto", mapStyle: "topo", homeSide: true, curveCall: "eng", reportsAhead: true, voice: true, limit: 0, shift: 8500, pause: 7200, frost: true, cons: 4.3, tank: 16, cardsLocked: true,
    home1: ["tacho", "pois", "trip"], home2: ["kurve", "tacho", "fahrzeug"],
    cards: [{ k: "speed", x: 2, y: 70 }, { k: "alt", x: 19, y: 76 }, { k: "fuel", x: 33, y: 76 }] },
  enduro: { label: "Enduro", sub: "Gelände, Roadbook", rotTh: 10, gloves: true, offTol: 150, camWarn: "aus", homeDesign: "rund", tileSize: "m", accessWarn: true, gpxTurns: true, limitShow: true, limitWarn: true, longMs: 600, poiShow: "alle", radar: false, navProfile: "offroad", theme: "auto", mapStyle: "topo", homeSide: true, curveCall: "alle", reportsAhead: true, voice: true, limit: 0, shift: 9000, pause: 5400, frost: true, cons: 4.8, tank: 16, cardsLocked: true,
    home1: ["kurve", "tacho", "kompass"], home2: ["fahrzeug", "tacho", "trip"],
    cards: [{ k: "speed", x: 2, y: 70 }, { k: "gear", x: 18, y: 70 }, { k: "rpm", x: 29, y: 76 }, { k: "cool", x: 44, y: 76 }] },
  touring: { label: "Touring", sub: "Straße, entspannt", rotTh: 10, gloves: true, offTol: 150, camWarn: "aus", homeDesign: "rund", tileSize: "m", accessWarn: true, gpxTurns: true, limitShow: true, limitWarn: true, longMs: 600, poiShow: "alle", radar: false, navProfile: "schnell", theme: "auto", mapStyle: "osm", homeSide: false, curveCall: "aus", reportsAhead: true, voice: true, limit: 100, shift: 8000, pause: 7200, frost: true, cons: 4.1, tank: 16, cardsLocked: true,
    home1: ["tacho", "trip", "pois"], home2: ["tacho", "fahrzeug", "kompass"],
    cards: [{ k: "speed", x: 2, y: 70 }, { k: "clock", x: 18, y: 76 }, { k: "trip", x: 31, y: 76 }] },
};
let SAVE = store.get("t7app", null);
if (!SAVE || !SAVE.profiles) SAVE = { profile: "adventure", profiles: clone(PROFILE_DEF), demo: !NATIVE };
for (const k in SAVE.profiles) if (SAVE.profiles[k].offTol == null) SAVE.profiles[k].offTol = 150;   // neue Einstellung in alten Profilen
for (const k in SAVE.profiles) { const p = SAVE.profiles[k]; if (p.dtcAuto == null) p.dtcAuto = true; if (p.rpmSmooth == null) p.rpmSmooth = true; }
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
  pass: { label: "Pass", color: "#6a4fb3", g: "⛰" },
  lost: { label: "Lost Place", color: "#4a3b5c", g: "🏚" },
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
    // Fahrverbote/Furten/Sperren auf die neu gebaute Route übertragen statt neu bei Overpass abzufragen
    if (typeof ACC !== "undefined") {
      if (ACC.route === oldR) { ACC.route = R; for (const a of ACC.items) { a.d0 *= f; a.d1 *= f; a.d *= f; } for (const o of ACC.obst || []) { const [x, y] = toXY(o.lat, o.lon); o.x = x; o.y = y; o.d *= f; } }
      if (ACC.pend === oldR) ACC.pend = R;
    }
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
// h (Fahrtrichtung, nur in Fahrt übergeben): Punkte in Gegenrichtung werden bestraft – bei Stichstraßen/Hin-und-zurück
// liegt sonst der Rückweg genauso nah wie der Hinweg und die Position springt; dazu kleiner Malus fürs Zurückspringen
function routeLocate(x, y, h = null) {
  if (!R) return null;
  const pts = R.pts; let best = -1, bd = 1e18, bdRaw = 1e18;
  const ch = h == null ? 0 : Math.cos(h), sh = h == null ? 0 : Math.sin(h), last = R.last;
  const scan = (a, b) => { for (let i = Math.max(0, a); i < Math.min(pts.length, b); i++) { const dx = pts[i].x - x, dy = pts[i].y - y, raw = dx * dx + dy * dy;
    let dd = raw;
    if (h != null) dd += (1 - (ch * Math.cos(pts[i].h) + sh * Math.sin(pts[i].h))) * 1500;   // Gegenrichtung: +3000 m² (≈ 55 m)
    if (i < last - 30) dd += 900;                                                             // rückwärts springen: +900 m² (≈ 30 m)
    if (dd < bd) { bd = dd; bdRaw = raw; best = i; } } };
  scan(last - 300, last + 600);
  bd = bdRaw;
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
// Demo-Fahrt hat einen eigenen Trip-Zähler – Demo-Kilometer landen nie in Trip A/B, Tank oder Gesamt-km
function tripKey() { return (typeof SAVE !== "undefined" && SAVE && SAVE.demo) ? "t7tripdemo" : "t7trip"; }
// ============================================================  Zustand
const S = {
  gps: { fix: false, lat: 0, lon: 0, alt: NaN, spd: NaN, brg: NaN, acc: 99, t: 0 },
  obd: { status: "aus", live: false, speed: NaN, rpm: NaN, rpmRaw: NaN, fuel: NaN, fuelT: 0, sup: null, coolant: NaN, voltage: NaN, air: NaN, thr: NaN, load: NaN, t: 0 },
  x: 0, y: 0, h: -Math.PI / 2, dist: null, off: 0, lean: 0, lastBrg: null, lastBrgT: 0,
  recording: false, track: [], recKm: 0,
  trip: Object.assign({ a: 0, b: 0, tank: 0, odo: 0, ride: 0, vmax: 0 }, store.get(tripKey(), {})),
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
// Tankfüllstand vom Steuergerät (PID 2F), falls die Maschine ihn liefert – sonst aus gefahrenen km geschätzt
const fuelObd = () => S.obd.fuel != null && !isNaN(S.obd.fuel) && now() - (S.obd.fuelT || 0) < 90000;
const fuelLiters = () => fuelObd() ? O.tank * S.obd.fuel / 100 : Math.max(0, O.tank - S.trip.tank * O.cons / 100);
const rangeKm = () => fuelLiters() / O.cons * 100;
// Mehr als 25 % über die volle Tankreichweite gefahren → „Getankt“ wurde vergessen: Reichweite unbekannt statt 0 (keine Fehlwarnungen)
const rangeKnown = () => fuelObd() || S.trip.tank * O.cons / 100 <= O.tank * 1.25;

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
  if (R) { const l = routeLocate(x, y, !isNaN(g.brg) && dispSpeed().v > 10 ? S.h : null); S.dist = l.d; S.off = l.off; if (isNaN(g.brg)) S.h = l.h; }
  if (!was) toast("GPS-Empfang");
}
window.T7 = {
  update(json) {
    const j = typeof json === "string" ? JSON.parse(json) : json; if (SAVE.demo) return; if (j.gps) applyGps(j.gps);
    if (j.obd) {
      const o = j.obd, r = o.rpm; delete o.rpm;
      if (o.fuel != null) S.obd.fuelT = now();
      Object.assign(S.obd, o); if (o.live) S.obd.t = now();
      if (r != null && now() - RPMF.tIn > 1000) rpmSample(r, 125);   // Ersatz, falls der schnelle Weg (rpmIn) fehlt
      dtcAutoCheck();
    }
  },
  rpmIn(v, age) { if (SAVE.demo) return; RPMF.tIn = now(); rpmSample(+v, +age || 0); },
  obdSup(list) { S.obd.sup = list; S.obd.fuelSup = list.includes(0x2F); },
  sniffResult(j) { j = typeof j === "string" ? JSON.parse(j) : j; SNIFF.last = j; showSniff(j); },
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
  dtcResult(json) { const j = typeof json === "string" ? JSON.parse(json) : json; S.dtc = j.codes; renderDtc(); const quiet = DTCA.quiet; DTCA.quiet = false; if (quiet && !(j.codes && j.codes.length)) return; toast(j.codes == null ? "Keine gültige Antwort vom Motorrad" : j.codes.length ? `${j.codes.length} Fehler gespeichert` : "Keine Fehler gespeichert"); },
  dtcCleared(ok) { toast(ok ? "Fehlerspeicher gelöscht" : "Löschen fehlgeschlagen"); if (ok) { S.dtc = []; renderDtc(); } },
  toast(msg) { toast(msg); },
  libImported(n, of) { toast(n === of ? `${n} Dateien importiert` : `${n} von ${of} Dateien importiert`); LIB.filter = "import"; LIB.sort = "neu"; LIB.sel = 0; openLibrary(); },
  crashSuspect(why) { if (O.crashDetect) crashAlarm(why, false); },
  sosResult(num, ok, tries) { sosResult(num, ok, tries); },
  rideListResult(json) { const j = typeof json === "string" ? JSON.parse(json) : json; if (j.seq !== RB.seq) return; RB.items = j.items || []; if (SH.open && SH.cfg && SH.cfg.title === "Fahrtenbuch") renderSheet(); },
  backupPicked(json) { onBackupPicked(typeof json === "string" ? JSON.parse(json) : json); },
  storageResult(json) { onStorage(typeof json === "string" ? JSON.parse(json) : json); },
  libResult(json) { onLibrary(typeof json === "string" ? JSON.parse(json) : json); },
  accessResult(json) { onAccess(typeof json === "string" ? JSON.parse(json) : json); },
  attrResult(json) { onAttr(typeof json === "string" ? JSON.parse(json) : json); },
  traceResult(json) { onTrace(typeof json === "string" ? JSON.parse(json) : json); },
  json(id, data) { if (typeof data === "string") { try { data = JSON.parse(data); } catch { data = null; } } onJson(id, data); },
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

// =====================================================================  Drehzahl: Interpolation gegen die Dongle-Latenz
// Jeder Messwert kommt mit seinem Alter an. Aus den letzten zwei Werten wird die Änderung pro Sekunde geschätzt und
// bis zu 150 ms in die Gegenwart weitergerechnet (gleicht die Verzögerung aus), dann pro Bild weich nachgeführt.
const RPMF = { a: null, b: null, disp: NaN, tIn: 0 };
function rpmSample(v, ageMs) {
  if (!isFinite(v)) return;
  const t = now() - Math.max(0, Math.min(800, ageMs));
  if (RPMF.b && t <= RPMF.b.t) return;              // alte/doppelte Werte ignorieren
  RPMF.a = RPMF.b; RPMF.b = { v, t };
  S.obd.rpmRaw = v;
  if (isNaN(RPMF.disp) || O.rpmSmooth === false) { RPMF.disp = v; S.obd.rpm = v; }
}
function rpmSmooth(dt) {
  const b = RPMF.b; if (!b) return;
  if (O.rpmSmooth === false) { S.obd.rpm = b.v; RPMF.disp = b.v; return; }
  let target = b.v;
  const a = RPMF.a, age = now() - b.t;
  if (a && b.t - a.t > 10 && b.t - a.t < 700 && age < 600) {
    const slope = clamp((b.v - a.v) / ((b.t - a.t) / 1000), -15000, 15000);   // U/min pro Sekunde
    target = b.v + slope * Math.min(age, 150) / 1000;
  }
  target = clamp(target, 0, 11500);
  const k = 1 - Math.exp(-dt / 0.05);                 // ~50 ms Nachführzeit: flüssig, aber kaum Verzug
  RPMF.disp = isNaN(RPMF.disp) ? target : RPMF.disp + (target - RPMF.disp) * k;
  S.obd.rpm = RPMF.disp;
}

// =====================================================================  Fehlerspeicher automatisch lesen
// Nach jedem Verbinden einmal (Zündung an): meldet sich nur, wenn Fehler gespeichert sind.
const DTCA = { wasLive: false, at: 0, done: false, quiet: false };
function dtcAutoCheck() {
  const live = obdLive();
  if (live && !DTCA.wasLive) { DTCA.at = now() + 4000; DTCA.done = false; }
  DTCA.wasLive = live;
  if (live && !DTCA.done && O.dtcAuto !== false && now() > DTCA.at) { DTCA.done = true; DTCA.quiet = true; call("readDtc"); }
}

// =====================================================================  CAN-Mitschnitt (Tankgeber suchen)
const SNIFF = { last: null };
function canSniff() {
  if (SAVE.demo || !NATIVE || !obdLive()) { toast("OBD-Dongle nicht verbunden"); return "kein OBD"; }
  call("canSniff", 15); return "CAN-Mitschnitt";
}
function showSniff(j) {
  const ids = j.ids || [];
  if (!ids.length) { toast("Keine CAN-Botschaften empfangen – der Adapter kann evtl. nicht mithören"); return; }
  const rows = ids.slice(0, 40).map((x) => ({ icon: x.var > 1 ? "≈" : "=", color: x.var > 1 ? "#1e88e5" : "#5b6472", label: `ID ${x.id} · ${x.n}×`, sub: `${x.last.replace(/(..)/g, "$1 ").trim()} · ${x.var} versch. Werte`, fn: () => closeMenu() }));
  openMenu(`CAN: ${ids.length} IDs · gespeichert als ${j.file}`, rows.concat([{ icon: "✕", color: "#5b6472", label: "Schließen", fn: () => closeMenu() }]), UI.menu);
}
window.T7obdDbg = { thr: () => VAL.thrNum(), rpmTxt: () => VAL.rpmTxt(), get S() { return S; }, get O() { return O; }, get SAVE() { return SAVE; }, RPMF, DTCA, rpmSample, fuelPct: () => typeof fuelObd === "function" && fuelObd() ? Math.round(S.obd.fuel) : null, range: () => rangeKm(), renderDtc: () => renderDtc(), showSniff };

// ---------------------------------------------------------------- Modul 08-zaehler-statistik.js
// ============================================================  Zähler & Statistik (laufen bei echten und Demo-Daten)
let lastSave = 0;
function counters(dt) {
  const sp = dispSpeed(), v = isNaN(sp.v) ? 0 : sp.v;
  // Strecke: in der App aus Androids GPS-Wegstrecke (geht bei Rucklern/Hintergrund nicht verloren), sonst Tempo × Zeit
  let km = v / 3600 * dt;
  if (NATIVE && !SAVE.demo && S.gps.odo != null) { if (S.odoLast == null || S.gps.odo < S.odoLast) S.odoLast = S.gps.odo; km = (S.gps.odo - S.odoLast) / 1000; S.odoLast = S.gps.odo; }
  S.trip.a += km; S.trip.b += km; S.trip.tank += km; S.trip.odo += km;
  if (SAVE.demo && rangeKm() < 25) S.trip.tank = 0;   // Demo tankt von selbst – sonst zeigt jede längere Demo „Reichweite 0“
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
    if (S.track.length > 20000) S.track = S.track.filter((_, k) => k % 2 === 0 || k === S.track.length - 1);   // begrenzen (Android schreibt die volle Spur ohnehin mit)
  }
  if (v > 3) ST.lastMoveT = Date.now();
  try { rideTick(dt, v, km); voltTick(dt); maintTick(v); gadgetsTick(dt); } catch (e) { console.error(e); }
  if (now() - lastSave > 10000) { lastSave = now(); store.set(tripKey(), S.trip); store.set("t7stats", { saved: Date.now(), st: ST }); }
}

// ---------------------------------------------------------------- Modul 09-warnungen-sprache.js
// ============================================================  Toast, Banner, Sprache, Warnungen
// prio: 3 Abbiegen/rote Warnung, 2 Gefahr, 1 Kurve/Hinweis, 0 Info (verfällt, wenn gerade etwas gesagt wird)
function say(text, prio = 1) { if (!O.voice || !text) return; if (NATIVE) { call("say2", text, prio); return; } try { const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} }
function toast(msg) { const t = $("toast"); t.textContent = msg; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, 2000); }
let warnings = [], shownAt = {}, bannerUntil = 0;
function showBanner(x, ms = x.lvl === "red" ? 6000 : 4000) { const b = $("banner"); b.className = "banner " + x.lvl; b.innerHTML = `${esc(x.t)}<small>${esc(x.s)}</small>`; bannerUntil = now() + ms; }
const firstSeen = {}, lastSeen = {};
function computeWarnings() {
  const w = [], sp = dispSpeed();
  if (obdLive() && S.obd.coolant > 105) w.push({ id: "hot", lvl: "red", t: `Motor heiß: ${S.obd.coolant} °C`, s: "Anhalten, Motor im Leerlauf abkühlen lassen", v: "Achtung, Motor heiß" });
  if (O.limit && !isNaN(sp.v) && sp.v > O.limit + 3) w.push({ id: "limit", lvl: "red", t: `Tempo ${Math.round(sp.v)} – Limit ${O.limit}`, s: "Tempowarner aus dem Profil", v: "Tempo" });
  if (R && !NAV && !UI.navPending && !RESUME && gpsLive() && S.off > (O.offTol || 150) && S.off < 50000) w.push({ id: "off", lvl: "amber", t: `Abseits der Route · ${fmtDist(S.off)}`, s: "OK lang → „Zurück zum Track“", v: "Du hast die Route verlassen" });
  if (O.reportsAhead && R && S.dist != null) for (const b of BOXES) { if (b.kind !== "report") continue; const ds = b.d - S.dist; if (ds > 0 && ds < 1500) { w.push({ id: "rep" + b.n, lvl: "amber", t: `Gemeldet voraus: ${b.t}`, s: `in ${fmtDist(ds)}`, v: `Achtung, ${b.t} in ${fmtDist(ds)}` }); break; } }
  if (O.frost && obdLive() && S.obd.air < 3) w.push({ id: "frost", lvl: "blue", t: `Glättegefahr: ${S.obd.air} °C`, s: "Lufttemperatur unter 3 °C", v: "Glättegefahr" });
  const rk = rangeKm(), nf = poiAhead("fuel");
  if (!rangeKnown()) w.push({ id: "fuelunk", lvl: "blue", t: "Reichweite unbekannt", s: "Getankt vergessen? Setup → „Getankt“", v: "" });
  else if (rk < 50) w.push({ id: "fuel", lvl: "amber", t: `Reichweite ${de(rk)} km`, s: nf ? `${nf.name} in ${fmtDist(nf.ds)}` : "Tankstelle suchen", v: `Reichweite ${Math.round(rk)} Kilometer` });
  if (S.dtc && S.dtc.length) w.push({ id: "dtc", lvl: "amber", t: `Motorfehler ${S.dtc[0]}`, s: "Details auf der Seite Fahrzeug", v: "Motorfehler gespeichert" });
  if (O.pause && S.sinceBreak > O.pause) w.push({ id: "pause", lvl: "amber", t: `${hm(S.sinceBreak)} h ohne Pause`, s: "Zeit für eine Pause", v: "Zeit für eine Pause" });
  if (!SAVE.demo && S.obd.status !== "aus" && !obdLive()) w.push({ id: "obd", lvl: "amber", t: "OBD-Dongle antwortet nicht", s: S.obd.status, v: "" });
  if (!gpsLive()) { S.noGps = S.noGps || now(); if (now() - S.noGps > 8000) w.push({ id: "gps", lvl: "amber", t: "Kein GPS-Empfang", s: "Karte und Kurs warten auf Satelliten", v: "" }); } else S.noGps = 0;
  try { extraWarnings(w); } catch (e) { console.error(e); }
  const order = { red: 0, amber: 1, blue: 2 }; w.sort((a, b) => order[a.lvl] - order[b.lvl]);
  warnings = w;
  const t = now();
  // gegen Flackern: Warnung erst melden, wenn sie ≥ 1,5 s ansteht (rot sofort); die 90-s-Sperre bleibt auch bestehen,
  // wenn die Warnung kurz verschwindet – erst nach 5 min ohne die Warnung wird sie vergessen
  for (const x of w) { const f = firstSeen[x.id] || (firstSeen[x.id] = t); lastSeen[x.id] = t;
    if (x.lvl !== "red" && t - f < 1500) continue;
    if (!shownAt[x.id] || t - shownAt[x.id] > 90000) { shownAt[x.id] = t; showBanner(x); if (x.v) say(x.v, x.lvl === "red" ? 3 : x.lvl === "amber" ? 2 : 1); break; } }
  for (const id in lastSeen) if (t - lastSeen[id] > 3000) delete firstSeen[id];        // „ansteht“ neu zählen, wenn sie weg war
  for (const id in shownAt) if (t - (lastSeen[id] || 0) > 300000) { delete shownAt[id]; delete lastSeen[id]; }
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
  airTxt: () => obdLive() ? "Luft " + S.obd.air + " °C" : "",   // beschriftet – daneben steht die Wettertemperatur
  wxChip: () => wxChip(),
  limitNow: () => { const l = limitNow(); return l ? String(l) : ""; },
  climbLeft: () => { const c = climbLeft(); return c == null ? "" : `noch ↑ ${de(c)} m`; },
  voltTxt: () => obdLive() ? de(S.obd.voltage, 1) + " V" : "-- V",
  speed: () => { const s = dispSpeed(); return isNaN(s.v) ? "--" : String(Math.round(s.v)); },
  speedSrc: () => { const s = dispSpeed(); return "KM/H" + (s.src ? " · " + s.src : ""); },
  gear: gearTxt,
  rpmTxt: () => obdLive() ? de(Math.round(S.obd.rpm / 10) * 10) : "--", rpmNum: () => obdLive() ? de(Math.round(S.obd.rpm / 10) * 10) : "--",
  coolNum: () => obdLive() && !isNaN(S.obd.coolant) ? String(S.obd.coolant) : "--",
  airNum: () => obdLive() && !isNaN(S.obd.air) ? String(S.obd.air) : "--",
  thrNum: () => obdLive() && !isNaN(S.obd.thr) ? String(Math.round(S.obd.thr)) : "--",   // Gasgriff ganze Prozent
  loadNum: () => obdLive() && !isNaN(S.obd.load) ? String(S.obd.load) : "--",
  voltNum: () => obdLive() && !isNaN(S.obd.voltage) ? de(S.obd.voltage, 1) : "--",
  fuelL: () => de(fuelLiters(), 1), fuelLbl: () => fuelObd() ? `Tank (OBD) ${Math.round(S.obd.fuel)} %` : "Tank (gerechnet)", fuelPct: () => fuelObd() ? String(Math.round(S.obd.fuel)) : "--",
  tpF: () => "--", tpR: () => "--", tpFt: () => "", tpRt: () => "", tpms: () => "--", tpNote: () => "· keine Sensoren gekoppelt",
  tripA: () => de(S.trip.a, 1), tripB: () => de(S.trip.b, 1), ride: () => hm(S.trip.ride),
  avg: () => S.trip.ride > 60 ? de(S.trip.a / (S.trip.ride / 3600)) : "--",
  vmax: () => de(S.trip.vmax), range: () => rangeKnown() ? de(rangeKm()) : "--",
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
  curveAfter: () => { const a = manAhead(); if (a) return a.m.street ? a.m.street : ""; const b = nextBox(); return b ? `Roadbook: ${b.t} in ${fmtDist(b.d - S.dist)}` : R ? "" : "GPX laden: OK lang → GPX-Route laden"; },
  navName: () => UI.nav ? UI.nav.name : "",
  navInfo: () => { if (!UI.nav || S.dist == null) return UI.navPending ? "berechne …" : ""; const ds = UI.nav.d - S.dist; return `${fmtDist(ds)} · ca. ${Math.max(1, Math.round(navMin(ds)))} min`; },
  navEta: () => { if (!UI.nav || S.dist == null) return ""; const t = new Date(Date.now() + navMin(UI.nav.d - S.dist) * 60000); return (NAV && NAV.pending ? "Neuberechnung … · " : "") + `Ankunft ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}` + (NAV ? " · " + NAVPROF[NAV.profile] : "") + (NAV && NAV.vias && NAV.vias.length ? ` · über ${NAV.vias.length}` : "") + (climbLeft() > 30 ? ` · ↑ ${de(climbLeft())} m` : ""); },
  mapModeTxt: () => S.free ? "frei verschoben · ✕ zentriert" : { follow: "Fahrtrichtung oben", north: "Norden oben", overview: "Übersicht" }[UI.mapMode],
  miniInfo: () => { if (UI.nav) return `→ ${UI.nav.name} · ${fmtDist(UI.nav.d - (S.dist || 0))}`; const q = poiAhead("fuel"); return q ? `Tankstelle in ${fmtDist(q.ds)}` : R ? R.name : "Keine Route geladen"; },
  rbTotal: () => rbTotalKm().toFixed(2).padStart(6, "0"),
  rbPartial: () => Math.max(0, rbTotalKm() - S.rb.partMark).toFixed(2).padStart(5, "0"),
  rbMode: () => !R ? "keine Route" : UI.rbOffset ? `manuell ${UI.rbOffset > 0 ? "+" : ""}${UI.rbOffset} · Rot = Auto` : "Auto-Scroll",
  rbNext: () => { const b = nextBox(); return b ? fmtDist(b.d - S.dist) : "--"; },
};
const STATE = {
  cool: () => obdLive() && S.obd.coolant > 105 ? "warn" : "", air: () => obdLive() && S.obd.air < 3 ? "amber" : "",
  fuel: () => rangeKnown() && rangeKm() < 50 ? "amber" : "", tpF: () => "", tpR: () => "",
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
  pass: { d: "M2.5 20L9.5 8.5l3.5 5.5 2.5-3.5 6 9.5zM9.5 8.5V3l4 1.5-4 1.5" },
  lost: { d: "M3 21V11l4-3.2 2 2.2 3-4 9 5v10h-6v-5H9v5zM12 6l-1 3 2 1-1 3" },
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
function poiMigrate(o) { if (!o) return; if (Array.isArray(o.poiOff) && !o.lostMig) { o.lostMig = 1; if (!o.poiOff.includes("lost")) o.poiOff.push("lost"); } if (!Array.isArray(o.poiOff)) { const set = POI_SETS[o.poiShow]; o.poiOff = set && set.length ? PSEL_CATS.filter((c) => c !== "camera" && !set.includes(c)) : ["lost"]; o.lostMig = 1; if (o.poiShow !== "aus") o.poiShow = "alle"; } }
const PSEL_CATS = ["fuel", "food", "water", "table", "shelter", "toilet", "view", "pass", "lost", "camping", "gpx", "camera"];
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
  if (j.error) { NEARST.fails = (NEARST.fails || 0) + 1; NEARST.tTry = now() - 90000 + Math.min(30000 * 2 ** (NEARST.fails - 1), 600000); return; }   // Backoff: 30 s, 1, 2, 4 … max. 10 min
  NEARST.fails = 0;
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
const POI_TIER = { lost: 3, table: 0, camera: 0, pass: 1, water: 1, fuel: 1, shelter: 1, gpx: 1, camping: 2, food: 2, view: 3, toilet: 3 };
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
    box.innerHTML = `<div class="pcard empty" id="ckPoiEmpty">${O.poiShow === "aus" ? "POIs ausgeblendet · hier tippen zum Einschalten" : !nextPoiCandidates() ? "Alle POI-Arten ausgeblendet · hier tippen zum Auswählen" : NEARST.busy ? "Lade Picknicktische, Wasser, Hütten und Tankstellen aus OpenStreetMap …" : "Noch keine POIs · hier tippen oder OK lang → „POIs in der Nähe“"}</div>`;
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
const RPM_SHIFT = 8500;   // Beginn der gelben Zone im Drehzahlband (Schaltblitz entfernt)
const GAUGE = { bg: null, key: "", last: "" };
function gaugeGeom(w, h) { const R0 = Math.min(w / 2, h * .54) * .96; return { cx: w / 2, cy: h * .5, R0, a0: Math.PI * .75, sweep: Math.PI * 1.5, ringW: R0 * .1, rr: R0 - R0 * .05, r2: R0 * .74, vmax: 180, N: 50 }; }
const gaugeKey = (w, h, d) => [w, h, d, lastNight, O.limit, RPM_SHIFT].join("|");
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
  const flash = false;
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
    g.strokeStyle = flash ? T.warn : v0 >= 9000 ? T.warn : v0 >= RPM_SHIFT - 1000 ? T.amber : T.acc;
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
  const flash = false;
  // Drehzahl-Segmente außen
  const N = 50, ringW = R0 * .1, rr = R0 - ringW / 2;
  g.lineWidth = ringW; g.lineCap = "butt";
  for (let i = 0; i < N; i++) {
    const v0 = i / N * 10000, on = rpm > v0 + 100;
    const a = a0 + sweep * i / N, b = a0 + sweep * (i + 1) / N - .018;
    g.strokeStyle = !on ? T.tile2 : flash ? T.warn : v0 >= 9000 ? T.warn : v0 >= RPM_SHIFT - 1000 ? T.amber : T.acc;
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
// Race-Design: schräge Drehzahlsegmente (steigen nach rechts an), Skala in 1.000 U/min
function drawRaceBar() {
  const c = $("rcBar"); if (!c) return;
  const live = obdLive(), rpm = live ? S.obd.rpm : 0, flash = false;
  // Tempolimit-Schild und rote Geschwindigkeit bei Überschreitung (günstig, nur bei Änderung ins DOM)
  { const lim = O.limitShow ? limitNow() : 0, sp = dispSpeed().v, el = $("rcLim"), over = lim && !isNaN(sp) && sp > lim + 3;
    const lk = lim + "|" + over; if (el._k !== lk) { el._k = lk; el.hidden = !lim; el.textContent = lim || ""; $("rcSp").classList.toggle("over", !!over); } }
  const key = [Math.round(rpm / 100), flash, lastNight, RPM_SHIFT, c.clientWidth, c.clientHeight].join("|");
  if (key === c._k) return; c._k = key;
  const { g, w, h } = ctx2(c), T = TC, MAX = 11000;
  // 2) Drehzahlband aus schrägen Segmenten
  const fs = Math.max(11, Math.min(15, h * .1)), top = h * .06, base = h - fs - 6, band = base - top;
  const N = 33, skew = band * .28, gap = Math.max(2, w / N * .2), sw = (w - skew - gap * (N - 1)) / N;
  for (let i = 0; i < N; i++) {
    const v0 = i / N * MAX, f = i / (N - 1), hh = band * (.42 + .58 * Math.pow(f, 1.4)), x = i * (sw + gap), on = rpm > v0 + 80;
    const red = v0 >= 9000, col = flash ? T.warn : red ? T.warn : v0 >= RPM_SHIFT - 1500 ? T.amber : T.acc;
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
$("ckPlus").onclick = (e) => { e.stopPropagation(); UI.miniZoom = clamp(UI.miniZoom + 1, 6, 18); };
$("ckMinus").onclick = (e) => { e.stopPropagation(); UI.miniZoom = clamp(UI.miniZoom - 1, 6, 18); };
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
    foot: "▲/▼ wählen · OK: erledigt oder Intervall ändern · Rot: schließen" });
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
  // im Hintergrund weitergefahren? Die Oberfläche schlief – letzte Bewegung vom nativen GPS nehmen (die Kilometer kommen über den Zähler nach)
  if (RIDE && NATIVE && !SAVE.demo && t - (RIDE.lastMove || RIDE.start) > 20 * 60000) { const lm = +call("motionLastMove") || 0; if (lm > (RIDE.lastMove || 0)) RIDE.lastMove = lm; }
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
    foot: "Fahrten werden automatisch erkannt (ab 10 km/h, Ende nach 20 min Stillstand) · ▲/▼ wählen · OK öffnen · ✕ schließen" });
}
function openRide(x) {
  if (!x) return "–"; let full = null; try { full = JSON.parse(call("rideLoad", x.id) || "null"); } catch {}
  const r = full || x;
  return openSheet({ title: r.name || "Fahrt", sub: new Date(r.start).toLocaleString("de-DE", { weekday: "long", day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }),
    buttons: [{ t: "Als Bild teilen", cls: "go", fn: () => shareRideImage(r) }, { t: "Löschen", cls: "del", fn: () => openMenu("Fahrt löschen?", [{ icon: "✓", color: "#c62828", label: "Ja, löschen", sub: "kann nicht rückgängig gemacht werden", fn: () => { closeMenu(); call("rideDelete", r.id); toast("Fahrt gelöscht"); openRides(); return "gelöscht"; } }, { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]) }],
    back: () => openRides(), backLabel: "Zurück zur Liste", ok: () => shareRideImage(r), okLabel: "Als Bild teilen",
    body: () => `<div class="rdgrid"><div class="shchart rdmap"><canvas id="rideC"></canvas></div><div class="shkpis col">${rideKpis(r).map(([l, v, u]) => `<div class="kpi"><div class="lbl">${l}</div><div class="num">${v}<span class="unit">${u}</span></div></div>`).join("")}</div></div>`,
    after: () => { const c = $("rideC"); if (c) { const { g, w, h } = ctx2(c); drawRideTrack(g, w, h, r.pts || [], TC); } }, foot: "OK: als Bild teilen · Rot: zurück zur Liste" });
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
  renderCrash(); say(test ? "Test der Sturzerkennung. Zum Abbrechen OK zwei Sekunden halten." : secs ? `Notruf in ${secs} Sekunden. Zum Abbrechen OK zwei Sekunden halten.` : "Sturz erkannt. Notruf in einer Minute. Zum Abbrechen OK oder Kreuz zwei Sekunden halten.", 3);
  clearInterval(CR.timer);
  CR.timer = setInterval(() => {
    CR.left--; renderCrash();
    if (CR.left > 0 && CR.left % 15 === 0) say(`Notruf in ${CR.left} Sekunden. Zum Abbrechen OK zwei Sekunden halten.`, 3);
    if (CR.left <= 0) { clearInterval(CR.timer); crashSend(); }
  }, 1000);
}
function crashCancel() { clearInterval(CR.timer); CR.open = false; renderCrash(); toast(CR.test ? "Test beendet" : "Notruf abgebrochen"); say("Abgebrochen", 2); return "abgebrochen"; }
function crashSend() {
  const nums = sosNumbers(); CR.open = false; renderCrash();
  if (CR.test) { toast(nums ? `Test: SMS wäre jetzt an ${nums} gegangen (nicht gesendet)` : "Test: keine Notfallnummer eingetragen"); say("Test beendet. Es wurde nichts gesendet.", 2); return; }
  if (!nums) { toast("Keine Notfallnummer eingetragen – Setup → Sicherheit"); return; }
  const ok = call("sendSos", nums, `T7 Nav – automatische Notfallnachricht: Möglicher Motorradsturz erkannt (${CR.why}). ${CR.why === "manuell ausgelöst" ? "Vom Fahrer selbst ausgelöst." : "Der Fahrer hat 60 s lang nicht reagiert."}`);
  // „gesendet“ erst, wenn Android den Versand bestätigt (T7.sosResult) – vorher nur „wird gesendet“
  toast(ok ? "Notruf-SMS wird gesendet an " + nums + " …" : "Notruf-SMS konnte nicht gesendet werden (Berechtigung/Nummer?) – bitte selbst Hilfe rufen"); say(ok ? "Notruf wird gesendet." : "Notruf konnte nicht gesendet werden. Bitte selbst Hilfe rufen.", 3);
}
function sosResult(num, ok, tries) {
  if (ok) { toast(`Notruf-SMS an ${num} gesendet`); say("Notruf gesendet.", 3); }
  else { toast(tries < 10 ? `Notruf-SMS an ${num} fehlgeschlagen (kein Netz?) – neuer Versuch in 60 s` : `Notruf-SMS an ${num} endgültig fehlgeschlagen – bitte selbst Hilfe rufen`); say(tries < 10 ? "Notruf noch nicht gesendet. Neuer Versuch in einer Minute." : "Notruf konnte nicht gesendet werden. Bitte selbst Hilfe rufen.", 3); }
}
function renderCrash() {
  const el = $("crash");
  if (!CR.open) { el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.innerHTML = `<div class="crbox"><div class="crt">${CR.test ? "TEST · " : ""}Sturz erkannt?</div><div class="crn num">${CR.left}</div><div class="crs">${CR.test ? "Im Test wird nichts gesendet." : `Danach geht eine SMS mit deiner Position an ${esc(sosNumbers() || "– keine Nummer eingetragen –")}.`}</div><button id="crOk">Mir geht's gut – abbrechen</button><div class="crf">Lenker: OK oder ✕ 2 s halten · ${esc(CR.why)}</div></div>`;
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
    .concat(MARKS.map((m) => `<wpt lat="${m.lat.toFixed(6)}" lon="${m.lon.toFixed(6)}"><name>${esc(m.name ? m.name + " " + m.n : "Wegpunkt " + m.n)}</name><type>${esc(m.name || "Wegpunkt")}</type></wpt>`));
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
      closeMenu();
      // Erst prüfen, dann löschen: ist die Sicherung weg (Doppeltipp, Neustart) oder leer/kaputt, bleibt alles wie es ist
      let local = null; try { local = JSON.parse(call("backupApply") || "null"); } catch { local = null; }
      const keys = local && typeof local === "object" ? Object.keys(local).filter((k) => k.startsWith("t7") && typeof local[k] === "string") : [];
      if (!keys.length) { toast("Sicherung nicht lesbar oder leer – nichts geändert. Bitte erneut wählen."); return "nichts geändert"; }
      const before = {}; for (const k of Object.keys(localStorage)) if (k.startsWith("t7")) before[k] = localStorage.getItem(k);
      try {
        for (const k of Object.keys(before)) localStorage.removeItem(k);
        for (const k of keys) localStorage.setItem(k, local[k]);
      } catch (e) {   // z. B. Speicher voll → alten Stand wiederherstellen
        for (const k of Object.keys(localStorage)) if (k.startsWith("t7")) localStorage.removeItem(k);
        for (const [k, v] of Object.entries(before)) try { localStorage.setItem(k, v); } catch {}
        toast("Einspielen fehlgeschlagen – alter Stand wiederhergestellt"); return "fehlgeschlagen";
      }
      toast("Sicherung eingespielt – starte neu …"); setTimeout(() => location.reload(), 800); return "eingespielt"; } },
    { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]);
}

// ---------------------------------------------------------------- Modul 21-wischgesten.js
// ============================================================  Wischgesten (Handschuhe): links/rechts wischen = Seite wechseln
{ let sw = null; const pages = document.querySelector(".pages");
  pages.addEventListener("pointerdown", (e) => { // nie auf Karten wischen: Hauptkarte, GPX-Editor (Karte verschieben/auswählen/radieren) und Auswahl-Karten (Offline, TET, Lost Places)
    sw = (UI.page === "karte" || UI.page === "edit" || (typeof MP !== "undefined" && MP.open) || e.target.closest("canvas#mapC, canvas#edC, canvas#mpC, .mapwrap, .mpick, #edMap, input, textarea, select, .libtabs, .rpchips")) ? null : { x: e.clientX, y: e.clientY, t: now() }; }, true);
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
// Tageslicht gegen Ankunft: reicht das Licht bis zum Ziel? (Ankunft aus Navigation, sonst Restweg / bisheriger Schnitt, mind. 40 km/h)
function daylightPlan() {
  if (!R || S.dist == null) return null;
  const left = (UI.nav && NAV ? UI.nav.d : R.L) - S.dist; if (left < 3000) return null;
  const avg = ST.moving > 600 ? ST.dist / (ST.moving / 3600) : 0, kmh = clamp(avg || 50, 40, 90);
  const min = NAV ? navMin(left) : left / 1000 / kmh * 60;
  const end = R.pts[R.pts.length - 1], [lat, lon] = toLL(end.x, end.y);
  const eta = new Date(Date.now() + min * 60000), sun = sunTimes(eta, lat, lon); if (!sun) return null;
  const dark = (eta - sun.set) / 60000;   // > 0: Ankunft nach Sonnenuntergang
  return { eta, set: sun.set, dark, min, kmh: Math.round(kmh) };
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
  getJson(`https://api.open-meteo.com/v1/forecast?latitude=${p[0].toFixed(3)}&longitude=${p[1].toFixed(3)}&current=temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,cloud_cover&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_gusts_10m&daily=sunrise,sunset&timezone=auto&timeformat=unixtime&forecast_days=2`)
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
  getJson(`https://api.open-meteo.com/v1/forecast?latitude=${pts.map((p) => p.lat.toFixed(3)).join(",")}&longitude=${pts.map((p) => p.lon.toFixed(3)).join(",")}&minutely_15=precipitation&hourly=precipitation_probability,weather_code,temperature_2m,wind_gusts_10m&forecast_minutely_15=64&forecast_hours=16&timezone=GMT&timeformat=unixtime`)
    .then((j) => {
      RAIN.busy = false; if (!j) { RAIN.t = now() - 8 * 60000; return; }
      const arr = Array.isArray(j) ? j : [j]; const t0 = Date.now() / 1000;
      RAIN.along = pts.map((p, i) => {
        const r = arr[i]; if (!r) return null; const tt = t0 + p.eta * 60;
        let mm = 0, pr = 0, code = 0, temp = NaN, gust = NaN;
        if (r.minutely_15) { const T = r.minutely_15.time; let k = 0, bd = 1e12; for (let m = 0; m < T.length; m++) { const dd = Math.abs(T[m] - tt); if (dd < bd) { bd = dd; k = m; } } if (bd < 1800) mm = (r.minutely_15.precipitation[k] || 0) * 4; }
        if (r.hourly) { const H = r.hourly, T = H.time; let k = 0, bd = 1e12; for (let m = 0; m < T.length; m++) { const dd = Math.abs(T[m] - tt); if (dd < bd) { bd = dd; k = m; } } pr = H.precipitation_probability[k] || 0; code = H.weather_code[k] || 0;
          if (H.temperature_2m && H.temperature_2m[k] != null) temp = H.temperature_2m[k]; if (H.wind_gusts_10m && H.wind_gusts_10m[k] != null) gust = H.wind_gusts_10m[k]; }
        return { ...p, mmh: mm, pr, code, temp, gust, wet: mm >= .4 || (pr >= 65 && code >= 51) || code >= 95, at: new Date(tt * 1000) };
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
// Steilstück voraus: erste Stelle in den nächsten 3 km mit ≥ 12 % Steigung/Gefälle über mind. 150 m (aus dem Höhenprofil, 50-m-Schritte über 200 m gemittelt)
function steepAhead() {
  const p = R && R.prof; if (!p || p.length < 3 || S.dist == null || S.off > 300) return null;
  const end = Math.min(R.L - 200, S.dist + 3000); let start = null, maxG = 0;
  for (let d = Math.max(0, S.dist); d <= end; d += 50) {
    const a = eleAt(d), b = eleAt(d + 200); if (isNaN(a) || isNaN(b)) return null;
    const g = (b - a) / 200 * 100;
    if (Math.abs(g) >= 12) { if (start == null) { start = d; maxG = g; } else if (Math.abs(g) > Math.abs(maxG)) maxG = g; }
    else if (start != null) { if (d - start >= 150) return { ds: start - S.dist, g: maxG, len: d - start + 200 }; start = null; maxG = 0; }
  }
  return start != null && end - start >= 150 ? { ds: start - S.dist, g: maxG, len: end - start + 200 } : null;
}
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
// Tankstellen-Lücken auf der restlichen Route (unabhängig vom aktuellen Tankstand): Abschnitte ohne Tankstelle,
// die länger sind als 60 % einer vollen Tankfüllung – davor rechtzeitig volltanken
function fuelGaps() {
  if (!R || S.dist == null || !POIS.length) return [];
  const full = O.tank / O.cons * 100 * 1000, lim = full * .6;
  const st = POIS.concat(WPTS).filter((q) => q.cat === "fuel" && q.d != null && q.off < 2500 && q.d > S.dist).sort((a, b) => a.d - b.d);
  const out = []; let prev = { d: S.dist, name: null };
  for (const q of st.concat([{ d: R.L, name: "Ziel", end: true }])) { const len = q.d - prev.d; if (len > lim) out.push({ from: prev, to: q, len }); prev = q; }
  return out;
}
function fuelPlan() {
  if (!R || S.dist == null || !rangeKnown()) return null;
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
  const ob = obstacleAhead();
  if (ob && ob.ds < 600) { const o = ob.o, ford = o.kind === "ford", nm = ford ? "Furt" : (BARNAME[o.why] || "Sperre"); w.push({ id: "obst" + Math.round(o.d), lvl: ford ? "blue" : "amber", t: `${nm} ${ob.ds < 30 ? "hier" : "in " + fmtDist(ob.ds)}`, s: ford ? "Wasserdurchfahrt – Tiefe und Strömung prüfen" : `${o.access && o.access !== "yes" ? "Zugang: " + o.access + " · " : ""}evtl. geschlossen – langsam`, v: `${nm} in ${Math.max(50, Math.round(ob.ds / 50) * 50)} Metern` }); }
  const ac = accessAhead();
  if (ac && ac.ds < 2000) { const a = ac.a; w.push({ id: "acc" + Math.round(a.d0 / 100), lvl: "amber", t: `Fahrverbot ${ac.ds < 30 ? "hier" : "in " + fmtDist(ac.ds)}`, s: `${HWNAME[a.hw] || a.hw || "Weg"}${a.name ? " „" + a.name + "“" : ""} · OSM: ${a.why} · Strecke prüfen`, v: `Achtung, laut Karte Fahrverbot ${ac.ds < 30 ? "hier" : "in " + Math.max(100, Math.round(ac.ds / 100) * 100) + " Metern"}` }); }
  const stp = steepAhead();
  if (stp && stp.ds < 1200) { const sf = typeof attrAt === "function" ? attrAt(S.dist + stp.ds) : null, loose = sf && /gravel|dirt|path|compacted/.test(sf.sf || ""), up = stp.g > 0;
    w.push({ id: "steep" + Math.round((S.dist + stp.ds) / 200), lvl: loose && !up ? "amber" : "blue", t: `${Math.round(Math.abs(stp.g))} % ${up ? "Steigung" : "Gefälle"} ${stp.ds < 50 ? "jetzt" : "in " + fmtDist(stp.ds)}`, s: `${fmtDist(stp.len)} lang${loose ? " · auf " + (SURF[sf.sf] || "losem Untergrund") : ""}${up ? "" : " · früh runterschalten"}`, v: `${Math.round(Math.abs(stp.g))} Prozent ${up ? "Steigung" : "Gefälle"} in ${Math.max(50, Math.round(stp.ds / 50) * 50)} Metern${loose && !up ? ", auf losem Untergrund" : ""}` }); }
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
  dwdWarnings(w); routeWxWarnings(w);   // amtliche DWD-Warnungen, Kälte und Böen voraus (Modul 36)
  const sun = sunNow();
  if (sun && gpsLive()) { const m = (sun.set - Date.now()) / 60000; if (m > 0 && m < 45) w.push({ id: "sunset", lvl: "blue", t: `Sonnenuntergang in ${Math.round(m)} min`, s: `um ${hhmm(sun.set)} · Licht prüfen, Wild auf der Straße`, v: `Sonnenuntergang in ${Math.round(m)} Minuten` }); }
  // Lücke voraus: die letzte Tankstelle vor einem langen Abschnitt ohne Tankstelle liegt in < 25 km
  if (rangeKnown()) for (const gp of fuelGaps()) { const ds = gp.from.d - S.dist; if (gp.from.name && ds > 0 && ds < 25000) { w.push({ id: "fuelgap" + gp.from.name + Math.round(gp.from.d), lvl: "amber", t: `Tanklücke voraus: ${fmtDist(gp.len)} ohne Tankstelle`, s: `letzte davor: ${gp.from.name} in ${fmtDist(ds)} · volltanken`, v: `Achtung, Tanklücke voraus. Nach ${gp.from.name} kommen ${Math.round(gp.len / 1000)} Kilometer ohne Tankstelle. Dort volltanken.` }); break; } }
  { const dp = daylightPlan(), s2 = sunNow();   // Ankunft im Dunkeln? (nur solange es jetzt noch hell ist)
    if (dp && s2 && Date.now() < s2.set && dp.dark > 10) w.push({ id: "darkarr", lvl: "blue", t: `Ankunft ${hhmm(dp.eta)} – dunkel ab ${hhmm(dp.set)}`, s: `etwa ${hm(dp.dark * 60)} h Fahrt im Dunkeln · Licht, Visier, Wild`, v: `Ankunft erst nach Sonnenuntergang, etwa ${Math.round(dp.dark)} Minuten im Dunkeln.` }); }
  const fp = fuelPlan();
  if (fp && fp.none && rangeKnown() && rangeKm() < 120 && POIS.length > 0) w.push({ id: "fuelnone", lvl: "amber", t: "Keine Tankstelle in Reichweite", s: `auf der Route · Reichweite ${de(rangeKm())} km`, v: "Achtung, keine Tankstelle in Reichweite auf der Route" });
  else if (fp && fp.last && fp.ds < 20000 && fp.gap > fp.rk * .5) w.push({ id: "fuellast" + fp.last.name, lvl: "amber", t: `Letzte Tankstelle in Reichweite: ${fmtDist(fp.ds)}`, s: `${fp.last.name} · danach ${fmtDist(fp.gap)} ohne Tankstelle`, v: `Letzte Tankstelle in Reichweite in ${Math.round(fp.ds / 100) / 10} Kilometern. ${fp.last.name}` });
}
// Sicherung: hängt eine Abfrage (Antwort kam nie, z. B. Neustart der App), wird „busy“ nach 3 min freigegeben
function busyWatchdog() {
  const t = now();
  for (const o of [WX, RAIN, RADAR, ELEV, GPXT, ATTR, ACC, RGQ, DWD]) if (o && o.busy && t - (o.t || 0) > 180000) { o.busy = false; console.log("busy freigegeben (Zeitlimit)"); }
  if (NEARST.busy && t - NEARST.tTry > 180000) NEARST.busy = false;
}
function extraTick() { wxTick(); rainTick(); dwdTick(); radarTick(false); elevTick(); busyWatchdog(); routeLookahead(); offLimitTick(); }
const wxChip = () => { const c = WX.data && WX.data.current; if (!c) return ""; const ra = rainAhead(); const sun = sunNow(); const m = sun ? (sun.set - Date.now()) / 60000 : -1; return `${WMO(c.weather_code)} ${Math.round(c.temperature_2m)}°` + (ra ? ` · 🌧 ${fmtDist(ra.ds)}` : "") + (m > 0 && m < 120 ? ` · 🌇 ${hhmm(sun.set)}` : ""); };

// ---------------------------------------------------------------- Modul 25-seiten-home-roadbook.js
const PAGES = ["home", "karte", "road", "car", "stats", "gadgets", "lib", "setup"];
const PNAME = { home: "Home", karte: "Karte", road: "Roadbook", car: "Fahrzeug", stats: "Statistik", gadgets: "Gadgets", lib: "Bibliothek", setup: "Setup" };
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
  if (x === "gadgets") requestAnimationFrame(() => renderGadgets());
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
  $("app").querySelectorAll(".segs").forEach((s) => { [...s.children].forEach((el, i) => { const seg = (i + 1) * 250; const c = rv < seg - 125 ? "" : seg > 9000 ? "r" : seg > RPM_SHIFT - 1000 ? "o" : "b"; if (el.className !== c) el.className = c; }); });
  const flash = false;
  $("app").querySelectorAll(".t-speed").forEach((el) => el.classList.toggle("shiftflash", flash));
}
const CARD = {
  speed: { label: "KM/H", bind: "speed", big: true }, gear: { label: "GANG", bind: "gear", big: true }, alt: { label: "HÖHE M", bind: "alt" },
  rpm: { label: "U/MIN", bind: "rpmNum" }, cool: { label: "MOTOR °C", bind: "coolNum", st: "cool" }, fuel: { label: "TANKSTELLE", bind: "poi_fuel" }, tankp: { label: "TANK %", bind: "fuelPct" }, thr: { label: "GAS %", bind: "thrNum" },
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
  if (!R || !BOXES.length) { if (UI.rbKey !== "none") { UI.rbKey = "none"; list.innerHTML = `<div class="box cur" style="grid-row:1/-1;display:grid;place-items:center;text-align:center"><div class="bt">${R ? "Keine Kurven oder Punkte auf dieser Route" : "Keine Route geladen"}<small>OK → GPX-Bibliothek öffnen (z. B. Stegra-Export laden)</small></div></div>`; } return; }
  const auto = rbAutoIndex(), idx = clamp(auto + UI.rbOffset, 0, BOXES.length - 1);
  const key = idx + "|" + BOXES.length + "|" + isNight() + "|" + auto;
  if (!force && key === UI.rbKey) return;
  UI.rbKey = key;
  const show = BOXES.slice(idx, idx + 4);
  list.innerHTML = show.map((b, j) => `<div class="box${j === 0 ? " cur" : ""}"><div class="bn"><em>${b.n}</em><b>${(b.d / 1000).toFixed(2)}</b><span>+${(b.part / 1000).toFixed(2)}</span></div><canvas data-tul="${BOXES.indexOf(b)}"></canvas><div class="bt">${esc(b.t)}${b.sev ? `<span class="dng">${"!".repeat(b.sev)}</span>` : ""}<small>${esc(b.s)}</small></div></div>`).join("");
  requestAnimationFrame(() => list.querySelectorAll("canvas[data-tul]").forEach((c) => { const b = BOXES[+c.dataset.tul]; if (b) drawTulip(c, b.kind, b.angle || 0); }));
}
const DTC_TEXT = { P0135: "Lambdasonde Heizung (Bank 1, Sensor 1)", P0217: "Motor-Übertemperatur", P0300: "Zündaussetzer erkannt", P0115: "Kühlmitteltemperatur-Sensor", P0120: "Drosselklappensensor", P0500: "Geschwindigkeitssensor", P0562: "Bordspannung zu niedrig", P0563: "Bordspannung zu hoch", P0335: "Kurbelwellensensor", P0130: "Lambdasonde (Bank 1, Sensor 1)", P0201: "Einspritzdüse Zylinder 1", P0202: "Einspritzdüse Zylinder 2" };
const dtcBtns = () => `<div class="dtcbtns"><button data-dtc="read">🔧 Fehlerspeicher lesen</button>${S.dtc && S.dtc.length ? `<button data-dtc="clear" class="red">✕ Löschen</button>` : ""}<button data-dtc="auto" class="${O.dtcAuto !== false ? "on" : ""}">Automatisch: ${O.dtcAuto !== false ? "an" : "aus"}</button></div>`;
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-dtc]"); if (!b) return;
  const a = b.dataset.dtc;
  if (a === "read") readDtc();
  else if (a === "clear") openMenu("Fehler wirklich löschen?", [{ icon: "✓", color: "#c62828", label: "Ja, löschen", fn: () => { closeMenu(); return clearDtc(); } }, { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }], UI.menu);
  else if (a === "auto") { O.dtcAuto = O.dtcAuto === false; saveOpts(); toast(`Fehlerspeicher automatisch lesen: ${O.dtcAuto ? "an" : "aus"}`); renderDtc(); }
});
function renderDtc() {
  const c = $("dtcCard");
  if (S.dtc == null) { c.innerHTML = `<div class="lbl">Fehlerspeicher (OBD)</div><div class="dtchint" style="font-size:2.6cqh">Noch nicht gelesen.</div><div class="dtchint">OK: Fehlerspeicher lesen</div>${dtcBtns()}`; return; }
  if (!S.dtc.length) { c.innerHTML = `<div class="lbl">Fehlerspeicher (OBD)</div><div class="okline">✓ Keine Fehler gespeichert</div><div class="dtchint">OK: erneut lesen</div>${dtcBtns()}`; return; }
  UI.carSel = clamp(UI.carSel, 0, S.dtc.length - 1);
  c.innerHTML = `<div class="lbl">Fehlerspeicher · ${S.dtc.length} Eintrag${S.dtc.length > 1 ? "e" : ""}</div>` + S.dtc.map((d, i) => `<div class="dtcrow${i === UI.carSel ? " sel" : ""}"><b>${esc(d)}</b><span>${esc(DTC_TEXT[d] || "siehe Werkstatthandbuch")}</span><em>aktiv</em></div>`).join("") + `<div class="dtchint">OK: erneut lesen · OK lang → Schnellmenü: löschen</div>${dtcBtns()}`;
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
  { id: "mapStyle", label: "Kartenstil", vals: ["topo", "osm", "sathyb", "dunkel", "vec"], fmt: (v) => ({ topo: "Topo (Höhenlinien)", osm: "Straße", sat: "Satellit", sathyb: "Satellit + Namen", dunkel: "Dunkel", vec: "Offline-Karte" })[v], grp: "Karte", hint: "Hintergrundkarte. Topo zeigt Höhenlinien und Feldwege. Offline-Karte: Schnellmenü → Mehr → Offline-Karten." },
  { id: "rotTh", label: "Karte drehen ab", vals: [5, 10, 15, 20, 30], fmt: (v) => v + "° Richtungsänderung", grp: "Karte", hint: "Ab welcher Richtungsänderung sich die Karte mitdreht – höher = ruhigere Karte." },
  { id: "_poisel", label: "POIs auf Karte & Home", grp: "Karte", hint: "Antippen: einzeln wählen, welche Orte (Tische, Wasser, Tanke …) erscheinen – oder alle aus." },
  { id: "radar", label: "Regenradar auf der Karte", vals: [false, true], grp: "Karte", hint: "Blendet das Regenradar über der Karte ein." },
  { id: "obstShow", label: "Tore & Furten auf der Karte", vals: [true, false], grp: "Karte", hint: "Tore, Schranken, Weideroste und Furten als Symbol (ab Zoom 13) – aus Routen, unterwegs geladenen Gebieten und der Limit-Datei." },
  { id: "navProfile", label: "Navigation", vals: ["kurvig", "schnell", "offroad"], fmt: (v) => NAVPROF[v], grp: "Navigation & Ansagen", hint: "Wie neue Routen berechnet werden: kurvige Landstraße, schnell oder mit Schotter." },
  { id: "voice", label: "Sprachansagen", vals: [true, false], grp: "Navigation & Ansagen", hint: "Alle gesprochenen Hinweise an oder aus." },
  { id: "curveCall", label: "Kurvenansage", vals: ["eng", "alle", "aus"], fmt: (v) => ({ eng: "nur enge", alle: "alle ab 45°", aus: "aus" })[v], grp: "Navigation & Ansagen", hint: "Ansage vor Kurven auf der Route." },
  { id: "_voiceTest", label: "Ansage testen", grp: "Navigation & Ansagen", hint: "Spielt eine Beispielansage ab – Lautstärke und Musik-Absenkung prüfen." },
  { id: "offTol", label: "Abseits-Warnung ab", vals: [50, 100, 150, 300, 500], fmt: (v) => v + " m", grp: "Navigation & Ansagen", hint: "Ab welchem Abstand zur geladenen Route „Abseits der Route“ gewarnt wird. Klein für Trails, groß für Umleitungen." },
  { id: "surfColor", label: "Belag auf der Karte färben", vals: [true, false], grp: "Navigation & Ansagen", hint: "Unbefestigte Abschnitte der Route farbig: Schotter gelb/orange, Erde braun, Pfad rot (aus Valhalla, abschnittsweise beim Fahren)." },
  { id: "gpxTurns", label: "Abbiegehinweise auf GPX-Tracks", vals: [true, false], grp: "Navigation & Ansagen", hint: "Erzeugt Abbiegehinweise auch für geladene GPX-Tracks." },
  { id: "limitShow", label: "Tempolimit & Belag voraus anzeigen", vals: [true, false], grp: "Navigation & Ansagen", hint: "Zeigt Tempolimit und Straßenbelag des nächsten Abschnitts." },
  { id: "limitWarn", label: "Warnen über dem Tempolimit", vals: [true, false], grp: "Warnungen", hint: "Warnt, wenn du schneller als das erlaubte Tempo fährst." },
  { id: "camWarn", label: "Blitzer (fest, aus OSM)", vals: ["aus", "karte", "warnen"], fmt: (v) => ({ aus: "aus", karte: "nur auf der Karte", warnen: "Karte + Warnung" })[v || "aus"], grp: "Warnungen", hint: "Achtung: In Deutschland ist die Blitzerwarnung beim Fahren verboten (§ 23 Abs. 1c StVO)." },
  { id: "limit", label: "Tempowarner", vals: [0, 50, 70, 80, 100, 130], fmt: (v) => v ? v + " km/h" : "aus", grp: "Warnungen", hint: "Feste Höchstgeschwindigkeit, ab der gewarnt wird – unabhängig vom Schild." },
  { id: "accessWarn", label: "Fahrverbote auf GPX-Routen melden (OSM)", vals: [true, false], grp: "Warnungen", hint: "Prüft GPX-Routen auf Fahrverbote in OpenStreetMap." },
  { id: "reportsAhead", label: "Eigene Gefahren voraus melden", vals: [true, false], grp: "Warnungen", hint: "Erinnert an selbst gemeldete Gefahrenstellen voraus." },
  { id: "frost", label: "Glättewarnung unter 3 °C", vals: [true, false], grp: "Warnungen", hint: "Warnt bei Außentemperatur unter 3 °C vor Glätte." },
  { id: "pause", label: "Pausen-Erinnerung", vals: [0, 3600, 5400, 7200], fmt: (v) => v ? String(v / 3600).replace(".", ",") + " h" : "aus", grp: "Warnungen", hint: "Erinnert nach dieser Fahrzeit an eine Pause." },
  { id: "_obd", label: "OBD-Dongle wählen", grp: "Fahrzeug & Tank", hint: "Bluetooth-OBD-Adapter (ELM327) auswählen und verbinden." },
  { id: "dtcAuto", label: "Fehlerspeicher automatisch lesen", vals: [true, false], fmt: (v) => v === false ? "aus" : "an", grp: "Fahrzeug & Tank", hint: "Liest nach jedem Verbinden (Zündung an) den Fehlerspeicher und sagt Bescheid, wenn etwas drinsteht." },
  { id: "rpmSmooth", label: "Drehzahl flüssig (Interpolation)", vals: [true, false], fmt: (v) => v === false ? "aus (Rohwerte)" : "an", grp: "Fahrzeug & Tank", hint: "Rechnet zwischen den Messwerten des Dongles weiter und gleicht seine Verzögerung aus." },
  { id: "_canSniff", label: "CAN-Mitschnitt (15 s)", grp: "Fahrzeug & Tank", fmtFn: () => S.obd.sup ? (S.obd.fuelSup ? "Tank per OBD: ja" : "Tank per OBD: nein") : "OK →", hint: "Hört 15 s den CAN-Bus mit (z. B. Tankgeber suchen: dabei Zündung an, Füllstand ändert sich nicht – Vergleich voll/leer)." },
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
  { id: "_clearRoute", label: "Route / Navigation beenden", grp: "Routen & Daten", hint: "Entfernt die geladene Route von Karte und Roadbook." },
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
const optFmt = (o) => o.fmtFn ? o.fmtFn() : o.id === "_sosWay" ? sosWayTxt() : o.id === "_log" ? logSummary() : o.id === "_poisel" ? poiSelSummary() : o.id === "_sos" ? (sosNumbers() || "nicht eingetragen") : o.id === "_odo" ? de(bikeKm()) + " km" : o.id === "_maint" ? ((maintNext() || {}).s || {}).due ? "fällig: " + maintNext().d.t : "alles ok" : o.id === "_profile" ? O.label : o.id === "_demo" ? (SAVE.demo ? "an" : "aus") : o.id === "_calib" ? "Faktor " + gearCal.toFixed(3) : o.id === "_home1" ? O.home1.map((r) => ROWS[r] ? ROWS[r].label : r).join(" · ") : o.id === "_obd" ? S.obd.status : o.id.startsWith("_") ? "OK →" : (o.fmt ? o.fmt(O[o.id]) : (O[o.id] ? "an" : "aus"));
const optIsBool = (o) => o.vals && o.vals.length === 2 && typeof o.vals[0] === "boolean" && !o.fmt;
const optValTxt = (o, v) => o.fmt ? o.fmt(v) : (v ? "an" : "aus");
// Einfache Ansicht: nur das, was man wirklich braucht. „Alle Einstellungen“ zeigt den Rest (O.setAll).
const SET_ESS = new Set(["_profile", "theme", "gloves", "mapStyle", "rotTh", "_poisel", "navProfile", "voice", "limitWarn", "_obd", "tank", "cons", "_refuel", "crashDetect", "_sos", "_setAll"]);
function optVisible(o) {
  if (o.id === "_sosWay" && NATIVE && !WEB) return false;              // nur fürs iPhone
  return !!O.setAll || SET_ESS.has(o.id);
}
function setupStep(d) { const n = OPTS.length; let i = UI.setSel; for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (optVisible(OPTS[i])) break; } UI.setSel = i; renderSetup(); return OPTS[i].label; }
if (!OPTS.some((o) => o.id === "_setAll")) OPTS.push({ id: "_setAll", label: "Alle Einstellungen", grp: "Mehr", hint: "Zeigt auch Feineinstellungen: Home-Layout, Warnungen, Wartung, Fahrtenbuch, Sicherung, Musik …", fmtFn: () => O.setAll ? "werden gezeigt – zurück zur einfachen Ansicht" : `${OPTS.length - SET_ESS.size} weitere`, act: () => { O.setAll = !O.setAll; saveOpts(); if (!optVisible(OPTS[UI.setSel])) UI.setSel = OPTS.findIndex((o) => o.id === "_setAll"); return O.setAll ? "alle Einstellungen" : "einfache Ansicht"; } });
function renderSetup() {
  if (!optVisible(OPTS[UI.setSel] || {})) UI.setSel = Math.max(0, OPTS.findIndex(optVisible));
  $("profs").innerHTML = Object.keys(PROFILE_DEF).map((k) => `<button data-p="${k}" class="${SAVE.profile === k ? "on" : ""}"><b>${SAVE.profiles[k].label}</b><small>${PROFILE_DEF[k].sub}</small></button>`).join("");
  $("profs").querySelectorAll("button").forEach((b) => b.onclick = () => switchProfile(b.dataset.p));
  const box = $("optList"); let g = "", html = "";
  OPTS.forEach((o, i) => {
    if (!optVisible(o)) return;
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
  const grps = [...new Set(OPTS.filter(optVisible).map((x) => x.grp))], gi = grps.indexOf(o.grp);
  let body = "";
  if (o.vals) {
    const cur = O[o.id];
    body = `<div class="ivals">${o.vals.map((v, k) => `<span data-k="${k}" class="${v === cur ? "on" : ""}">${esc(optValTxt(o, v))}</span>`).join("")}</div><div class="ikey">OK: nächster Wert · oder Wert antippen</div>`;
  } else if (o.id === "_profile") body = `<div class="ivals">${Object.keys(PROFILE_DEF).map((k) => `<span data-p="${k}" class="${SAVE.profile === k ? "on" : ""}">${esc(SAVE.profiles[k].label)}</span>`).join("")}</div><div class="ikey">OK: nächstes Profil</div>`;
  else if (o.id === "_demo") body = `<div class="ivals"><span class="${SAVE.demo ? "on" : ""}">an</span><span class="${SAVE.demo ? "" : "on"}">aus</span></div><div class="ikey">OK: umschalten</div>`;
  else body = `<div class="inow">${esc(optFmt(o))}</div><div class="ikey">OK: ausführen</div>`;
  el.innerHTML = `<div class="igrp">${esc(o.grp)} <span>${gi + 1}/${grps.length}</span></div><div class="ilabel">${esc(o.label)}</div><p>${esc(o.hint || "")}</p>${body}
    <div class="ihelp"><b>Lenker:</b> ▲/▼ wählen · OK ändern · ⚑: nächste Rubrik · ▶ Seite · OK lang: Schnellmenü</div>
    <div class="idata">Karte, POIs, Limits © OpenStreetMap (ODbL) · Topo © OpenTopoMap (CC-BY-SA) · Satellit © Esri, Maxar, Earthstar · Suche Photon · Routing Valhalla (FOSSGIS) · Wetter/Höhen Open-Meteo (CC-BY 4.0) · Radar © RainViewer</div>`;
  el.querySelectorAll(".ivals span[data-k]").forEach((sp) => sp.onclick = () => { O[o.id] = o.vals[+sp.dataset.k]; saveOpts(); toast(`${o.label}: ${optFmt(o)}`); optApplied(o); renderSetup(); });
  el.querySelectorAll(".ivals span[data-p]").forEach((sp) => sp.onclick = () => switchProfile(sp.dataset.p));
}
function optApplied(o) {
  if (o.id === "crashDetect") { syncCrash(); if (O.crashDetect && !sosNumbers()) toast("Sturzerkennung an – jetzt noch die Notfallnummer eintragen"); else if (O.crashDetect && NATIVE && !call("sosHasPermission")) call("sosRequestPermission"); } if (o.id === "homeDesign" || o.id === "tileSize") buildHome(); if (o.id === "voice" && O.voice) say("Sprachansagen sind an"); }
function setupNextGroup(d = 1) { const grps = [...new Set(OPTS.filter(optVisible).map((x) => x.grp))], gi = grps.indexOf(OPTS[UI.setSel].grp), ng = grps[(gi + d + grps.length) % grps.length]; UI.setSel = OPTS.findIndex((x) => x.grp === ng && optVisible(x)); renderSetup(); return ng; }
function setupActivate() {
  const o = OPTS[UI.setSel]; let res = o.label;
  if (o.act) { res = o.act() || o.label; if (UI.page === "setup") renderSetup(); return res; }   // Einträge aus späteren Modulen bringen ihre Aktion mit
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
    case "_clearRoute": res = endRoute(); break;
    case "_pois": res = reloadPois(); break;
    case "_obd": res = chooseObd(); break;
    case "_canSniff": res = canSniff(); break;
    case "_learn": res = openLearnMenu(); break;
    case "_home1": O.home1 = O.home1.slice(1).concat(O.home1[0]); saveOpts(); res = "Home 1 getauscht"; toast(res); break;
    case "_calib": res = calibrate(); break;
    case "_refuel": res = confirmAct("Getankt?", "Reichweite startet wieder bei vollem Tank", "Ja, getankt", () => { S.trip.tank = 0; store.set(tripKey(), S.trip); toast("Getankt: Reichweite voll"); }); break;
    case "_tripA": res = confirmAct("Trip A zurücksetzen?", `${de(S.trip.a, 1)} km, Fahrzeit und Vmax werden auf null gesetzt`, "Ja, zurücksetzen", () => { S.trip.a = 0; S.trip.ride = 0; S.trip.vmax = 0; store.set(tripKey(), S.trip); toast("Trip A zurückgesetzt"); }); break;
    case "_stats": res = confirmAct("Statistik zurücksetzen?", `${de(ST.dist, 1)} km dieser Fahrt gehen verloren (Fahrtenbuch bleibt)`, "Ja, löschen", () => { resetStats(); store.set("t7stats", null); toast("Statistik zurückgesetzt"); }); break;
    case "_demo": res = toggleDemoSafe(); break;
    case "_reset": res = confirmAct(`Profil „${O.label}“ auf Standard?`, "Alle Einstellungen dieses Profils gehen verloren", "Ja, zurücksetzen", () => { SAVE.profiles[SAVE.profile] = clone(PROFILE_DEF[SAVE.profile]); O = SAVE.profiles[SAVE.profile]; saveOpts(); toast("Profil zurückgesetzt"); if (UI.page === "setup") renderSetup(); }); break;
    default: { const i = o.vals.indexOf(O[o.id]); O[o.id] = o.vals[(i + 1) % o.vals.length]; saveOpts(); res = `${o.label}: ${optFmt(o)}`; toast(res); optApplied(o); }
  }
  if (UI.page === "setup") renderSetup();
  return res;
}
// Sicherheitsabfrage für Aktionen, die etwas löschen oder zurücksetzen. „Abbrechen“ ist vorausgewählt – ein versehentliches OK richtet nichts an.
function confirmAct(title, sub, yesLabel, fn) {
  openMenu(title, [
    { icon: "✕", color: "#5b6472", label: "Abbrechen", sub: "nichts ändern", fn: () => { closeMenu(); return "abgebrochen"; } },
    { icon: "✓", color: "#c62828", label: yesLabel, sub, fn: () => { closeMenu(); fn(); if (UI.page === "setup") renderSetup(); return yesLabel; } }]);
  return title;
}
// Demo umschalten nur mit Rückfrage, wenn gerade navigiert oder aufgezeichnet wird
function toggleDemoSafe() {
  if (!SAVE.demo && (NAV || S.recording)) return confirmAct("Demo-Fahrt starten?", NAV ? "Die laufende Navigation wird mit simulierter Position weitergeführt" : "Die laufende Aufnahme wird unterbrochen", "Ja, Demo starten", () => toggleDemo());
  return toggleDemo();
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
  store.set(tripKey(), S.trip);                                     // Zähler des alten Modus sichern …
  SAVE.demo = !SAVE.demo; saveOpts();
  const real = S.trip.real; S.trip = Object.assign({ a: 0, b: 0, tank: 0, odo: 0, ride: 0, vmax: 0 }, store.get(tripKey(), {}));   // … und die des neuen laden
  if (real != null) S.trip.real = real;   // echte Kilometer (Wartung) laufen in beiden Modi mit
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
const LIBF = { alle: "Alle", import: "Importiert", aufnahme: "Aufnahmen", karten: "Offline-Karten" };
const libSrc = (it) => it.src === "aufnahme" ? "aufnahme" : "import";
function libSorted() { const f = LIB.filter || "alle"; const a = LIB.items.filter((it) => f === "alle" || libSrc(it) === f); const m = LIB.sort || "neu"; if (m === "name") a.sort((x, y) => x.name.localeCompare(y.name, "de")); else if (m === "km") a.sort((x, y) => (y.km || 0) - (x.km || 0)); return a; }
function renderLibrary() {
  const list = $("libList"), items = libSorted();
  // Zeilen: Dateien, darunter bei aufgeklappter Datei ihre Einzelstrecken
  const rows = []; items.forEach((it) => { rows.push({ it }); if (LIB.open === it.path && !LIB.selMode && it.parts) it.parts.forEach((pt) => rows.push({ it, pt })); });
  LIB.view = rows;
  if (LIB.filter !== "karten") LIB.sel = clamp(LIB.sel || 0, 0, Math.max(0, rows.length - 1));   // Karten-Reiter hat eigene Zeilen
  // Filter-Reiter mit Anzahl; nicht mehr vorhandene Markierungen verwerfen
  const all = LIB.items, nRec = all.filter((it) => libSrc(it) === "aufnahme").length, cnt = { alle: all.length, import: all.length - nRec, aufnahme: nRec, karten: offOK() ? (offInfo().maps || []).length : 0 };
  if (LIB.filter === "karten" && !offOK()) LIB.filter = "alle";
  $("libTabs").querySelectorAll("span").forEach((sp) => { sp.hidden = sp.dataset.f === "karten" && !offOK(); sp.classList.toggle("on", sp.dataset.f === (LIB.filter || "alle")); sp.innerHTML = `${LIBF[sp.dataset.f]}<em>${cnt[sp.dataset.f]}</em>`; });
  const karten = LIB.filter === "karten";
  $("libTitle").textContent = karten ? "Offline-Karten & Limits" : "GPX-Bibliothek"; $("libSort").hidden = karten; $("libImport").textContent = karten ? "＋ Karte / Datei importieren" : "＋ GPX importieren";
  $("libFoot").textContent = karten ? "▲/▼ wählen · OK öffnen · ⚑: Reiter wechseln · ▶ nächste Seite" : "▲/▼ wählen · OK laden (lang: umbenennen/löschen) · ⚑: Filter · ●: mehrere auswählen · ▶ nächste Seite";
  if (karten) { renderLibOffline(); return; }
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
  if (!items.length) { list.innerHTML = `<div class="lib-empty">${LIB.filter === "aufnahme" ? "Noch keine eigenen Aufnahmen.<br>● startet die GPX-Aufnahme." : LIB.filter === "import" ? "Noch nichts importiert.<br>„＋ GPX importieren“ – mehrere Dateien auf einmal möglich." : "Noch keine Tracks.<br>„＋ GPX importieren“ oder eine Fahrt aufnehmen (●)."}</div>`; return; }
  const partActive = (it) => it.parts && it.parts.some((pt) => pt.name === LIB.active);
  list.innerHTML = rows.map((r, i) => { const it = r.it;
    if (r.pt) { const pt = r.pt, act = pt.name === LIB.active;
      return `<div class="libitem part${i === LIB.sel ? " sel" : ""}${act ? " act" : ""}" data-i="${i}"><i style="background:${act ? "#1474ff" : "#2c3a46"}">${act ? "●" : pt.i + 1}</i>
        <div style="min-width:0"><b>${esc(pt.name)}</b><small>Strecke ${pt.i + 1} von ${it.parts.length}${act ? " · geladen" : ""}</small></div>
        <div class="km">${de(pt.km || 0, (pt.km || 0) < 100 ? 1 : 0)}<span>km</span></div>
        <div class="acts">${NATIVE && !WEB ? `<button data-a="ana" title="Analyse">📊</button>` : ""}<button class="go" data-a="load">Laden</button></div></div>`; }
    const act = it.name === LIB.active || partActive(it), aufn = it.src === "aufnahme", pk = LIB.picked.has(it.path), multi = !!(it.parts && it.parts.length > 1), open = LIB.open === it.path;
    return `<div class="libitem${i === LIB.sel ? " sel" : ""}${act ? " act" : ""}${pk ? " picked" : ""}${open ? " open" : ""}" data-i="${i}">${LIB.selMode ? `<div class="chk">${pk ? "✓" : ""}</div>` : ""}<i style="background:${act ? "#1474ff" : aufn ? "#d92626" : "#455a64"}">${act ? "●" : aufn ? "◉" : "≋"}</i>
      <div style="min-width:0"><b>${esc(it.name)}</b><small>${it.error ? "nicht lesbar: " + esc(it.error) : `${it.tracks > 1 ? it.tracks + " Strecken · " : ""}${it.wpts ? it.wpts + " Wegpunkte · " : ""}${libDate(it.date)} · ${aufn ? "eigene Aufnahme" : "importiert"}${act ? " · " + (partActive(it) ? "„" + esc(LIB.active) + "“ geladen" : "geladen") : ""}`}</small></div>
      <div class="km">${de(it.km || 0, (it.km || 0) < 100 ? 1 : 0)}<span>km</span></div>
      <div class="acts">${NATIVE && !WEB && !it.error ? `<button data-a="ana" title="Analyse">📊</button>` : ""}${multi && NATIVE && !WEB ? `<button data-a="map">🗺</button>` : ""}${multi ? `<button class="go" data-a="open">${open ? "▴ zuklappen" : `▾ ${it.parts.length} Strecken`}</button>` : `<button class="go" data-a="load">Laden</button>`}<button data-a="ren">✎</button><button class="del" data-a="del">✕</button></div></div>`; }).join("");
  list.querySelectorAll(".libitem").forEach((el) => {
    el.onclick = (e) => { const i = +el.dataset.i, a = e.target.closest("button") && e.target.closest("button").dataset.a; LIB.sel = i; if (LIB.selMode) { libTogglePick(); return; }
      if (a === "ana") { const row = LIB.view[i]; openAnalyse(row.it, row.pt ? row.pt.i : -1); } else if (a === "map") openTetSections(LIB.view[i].it); else if (a === "ren") libRenameSel(); else if (a === "del") libDeleteSel(); else libLoadSel(); };
  });
  const sel = list.querySelector(".libitem.sel"); if (sel) sel.scrollIntoView({ block: "nearest" });
}
const libRow = () => (LIB.view || [])[LIB.sel || 0];
const libCur = () => { const r = libRow(); return r && r.it; };
function libToggleOpen(it) { LIB.open = LIB.open === it.path ? null : it.path; LIB.sel = Math.max(0, (LIB.view || []).findIndex((r) => r.it === it && !r.pt)); renderLibrary(); return LIB.open ? `${it.parts.length} Strecken` : "zugeklappt"; }
function libLoadSel() { const r = libRow(); if (!r) return "–"; if (r.off) return r.off.fn() || r.off.label; const it = r.it;
  if (!r.pt && it.parts && it.parts.length > 1) return libToggleOpen(it);   // Datei mit mehreren Strecken: aufklappen statt laden
  if (SAVE.demo) toggleDemo();
  if (r.pt) { call("libLoadTrack", it.path, r.pt.i); LIB.active = r.pt.name; toast("Lade " + r.pt.name); renderLibrary(); return "Lade " + r.pt.name; }
  call("libLoad", it.path); LIB.active = it.name; renderLibrary(); return "Lade " + it.name; }
function libRenameSel() { const r0 = libRow(); if (r0 && r0.off) return r0.off.fn() || "–"; const it = libCur(); if (!it) return "–"; const n = prompt("Neuer Name für den Track", it.name); if (!n || n === it.name) return "–"; const r = call("libRename", it.path, n); toast(r ? "Umbenannt" : "Umbenennen nicht möglich (Name schon vergeben?)"); openLibrary(); return "umbenannt"; }
function libDeleteSel() { const r0 = libRow(); if (r0 && r0.off) { const a = r0.off.acts; return a && a.del ? a.del() : a && a.clr ? a.clr() : "–"; } const it = libCur(); if (!it) return "–"; return openMenu(`„${it.name}“ wirklich löschen?`, [
  { icon: "✓", color: "#c62828", label: "Ja, löschen", sub: "kann nicht rückgängig gemacht werden", fn: () => { closeMenu(); const ok = call("libDelete", it.path); toast(ok ? "Gelöscht" : "Löschen fehlgeschlagen"); openLibrary(); return "gelöscht"; } },
  { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]); }
function libMove(d) { const n = (LIB.view || []).length; if (!n) return "–"; LIB.sel = (LIB.sel + d + n) % n; renderLibrary(); const r = libRow(); return r.off ? r.off.label : libCur().name; }
function libTogglePick() { if (LIB.filter === "karten") return "–"; const it = libCur(); if (!it) return "–"; if (LIB.picked.has(it.path)) LIB.picked.delete(it.path); else LIB.picked.add(it.path); renderLibrary(); return LIB.picked.size + " gewählt"; }
function libSetFilter(f) { LIB.filter = f; LIB.sel = 0; renderLibrary(); return LIBF[f]; }
function libCycleFilter() { const k = Object.keys(LIBF).filter((f) => f !== "karten" || offOK()); return libSetFilter(k[(k.indexOf(LIB.filter || "alle") + 1) % k.length]); }
function libSelAction(a) {
  if (LIB.filter === "karten") return "–";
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
$("libImport").onclick = () => LIB.filter === "karten" ? call("offmapImport") : pickGpx();
$("libSort").onclick = () => { const m = ["neu", "name", "km"]; LIB.sort = m[(m.indexOf(LIB.sort || "neu") + 1) % 3]; renderLibrary(); };
function onLibrary(j) {
  if (j.seq !== LIB.seq) return;
  LIB.items = j.items || []; LIB.active = j.active || "";
  if (LIB.after) { const f = LIB.after; LIB.after = null; f(); return; }   // z. B. TET-Auswahl wartet auf die aktuelle Liste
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
    { icon: "📊", color: "#6d4c41", label: "Analyse", sub: "Höhenprofil, Höhenmeter, Steigungen, Untergrund, Fahrzeit", fn: () => openAnalyse(it) },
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
  el.innerHTML = `<div class="mbox"><div class="mtitle">${esc(m.title)}</div><div class="mlist">${m.items.map((it, i) => `<div class="mi${i === m.sel ? " sel" : ""}" data-i="${i}"><i style="background:${it.color || "#5b6472"}">${it.icon || ""}</i><div><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</div></div>`).join("")}</div><div class="mfoot">▲/▼ wählen · OK bestätigen · ✕ zurück</div></div>`;
  el.querySelectorAll(".mi").forEach((r) => r.onclick = (e) => { e.stopPropagation(); m.sel = +r.dataset.i; menuOk(); });
  el.onclick = (e) => { if (e.target === el) closeMenu(); };
  const list = el.querySelector(".mlist"), sel = list.children[m.sel];
  if (sel) { const top = sel.offsetTop - list.offsetTop, hh = sel.offsetHeight; if (top + hh > list.scrollTop + list.clientHeight) list.scrollTop = top + hh - list.clientHeight + 4; else if (top < list.scrollTop) list.scrollTop = top; }
}
function menuMove(d) { const m = UI.menu; m.sel = (m.sel + d + m.items.length) % m.items.length; renderMenu(); return m.items[m.sel].label; }
function menuOk() { const it = UI.menu.items[UI.menu.sel]; return it.fn() || it.label; }
function menuBack() { if (UI.menu.parent) { UI.menu = UI.menu.parent; renderMenu(); return "Zurück"; } return closeMenu(); }
function openQuick() {
  // Schnellmenü schlank: feste Fahr-Aktionen oben (≤ 8, je nach Lage), alles andere unter „Mehr …“, Notruf immer als letzter Eintrag (rot)
  const items = [
    { icon: "⌕", color: "#1474ff", label: "Ziel suchen", sub: "Ort, Adresse, POI, Koordinate", fn: () => { closeMenu(); return openSearch(); } },
    { icon: "!", color: "#e08600", label: "Gefahr melden", sub: "an deiner Position speichern", fn: () => openReportMenu(UI.menu) },
    { icon: "◆", color: "#7b3fe4", label: "Wegpunkt speichern", sub: `${MARKS.length} gespeichert`, fn: () => { closeMenu(); return openMarkMenu(); } },
    R && !NAV && S.off > Math.min(100, O.offTol || 150) ? { icon: "↩", color: "#00897b", label: "Zurück zum Track", sub: `${fmtDist(S.off)} neben ${R.name} · Einstieg wählen`, fn: () => openBackMenu(UI.menu) } : null,
    R && S.off < 400 ? { icon: "➜", color: "#1474ff", label: "Navigieren zu …", sub: "nächste POIs auf der Route", fn: () => openNavMenu(UI.menu) } : null,
    NAV ? { icon: "↻", color: "#00897b", label: "Route neu berechnen", sub: `${NAV.dest.name} · ${NAVPROF[NAV.profile]}`, fn: () => { closeMenu(); return startNav(NAV.dest, NAV.profile, true); } } : null,
    R || NAV ? { icon: "✕", color: "#c62828", label: NAV ? "Navigation / Route beenden" : "Route beenden", sub: NAV ? NAV.dest.name : R.name, fn: () => { closeMenu(); return endRoute(); } } : null,
    { icon: "●", color: "#d92626", label: S.recording ? "GPX-Aufnahme stoppen" : "GPX-Aufnahme starten", sub: S.recording ? `${de(S.recKm, 1)} km aufgezeichnet` : "Fahrt als Track speichern", fn: () => { closeMenu(); return toggleRec(); } },
    !R && !NAV && tracBackPts() ? { icon: "⟲", color: "#00897b", label: "TracBack – Spur zurück", sub: "die heute gefahrene Strecke umgedreht als Route", fn: () => { closeMenu(); return tracBack(); } } : null,
    { icon: "⋯", color: "#455a64", label: "Mehr …", sub: "Rundtour, POIs, Fahrtenbuch, Wartung, Anzeige, Demo …", fn: () => openQuickMore(UI.menu) },
    sosNumbers() ? { icon: "SOS", color: "#c62828", label: "Notruf-SMS senden", sub: "mit 10 s Countdown an " + sosNumbers(), fn: () => { closeMenu(); crashAlarm("manuell ausgelöst", false, 10); return "Notruf"; } } : null,
  ].filter(Boolean);
  return openMenu("Schnellmenü", items);
}
function openQuickMore(parent) {
  const items = [
    { icon: "⚑", color: "#455a64", label: "Länderinfo", sub: RGQ.cur && RGQ.cur.cc ? `Tempo, Vignette, Notruf – ${(COUNTRY[RGQ.cur.cc] || [RGQ.cur.cc])[0]}` : "Tempo, Vignette, Notruf – aktuelles Land", fn: () => { closeMenu(); return RGQ.cur && RGQ.cur.cc ? countryInfo(RGQ.cur.cc) : openMenu("Länderinfo", Object.keys(COUNTRY).map((k) => ({ icon: k, color: "#455a64", label: COUNTRY[k][0], sub: COUNTRY[k][1], fn: () => countryInfo(k) }))); } },
    R ? { icon: "☾", color: "#3949ab", label: "Schlafplatz bei Sonnenuntergang", sub: "Camping & Hütten um den Punkt, an dem es dunkel wird", fn: () => openSleepMenu(UI.menu) } : null,
    R ? { icon: "≋", color: "#f08a24", label: "Belag dieser Route", sub: (() => { const st = surfStats(); return st ? `${de(st.known)} km bekannt · ${Math.round(((st.km["Schotter"] || 0) + (st.km["Schotter fest"] || 0) + (st.km["Erde"] || 0) + (st.km["Pfad"] || 0)) / st.known * 100)} % unbefestigt` : "Asphalt / Schotter / Erde / Pfad in %"; })(), fn: () => { closeMenu(); return openSurfStats(); } } : null,
    { icon: "⟲", color: "#00897b", label: "TracBack – Spur zurück", sub: tracBackPts() ? "gefahrene Strecke umgedreht als Route laden" : "noch keine gefahrene Spur", fn: () => { closeMenu(); return tracBack(); } },
    { icon: "⟳", color: "#00897b", label: "Rundtour ab hier", sub: "1–4 h kurvig, 3 Varianten", fn: () => openRoundMenu(UI.menu) },
    RECENT.length ? { icon: "↺", color: "#1474ff", label: "Letzte Ziele", sub: RECENT[0].name, fn: () => openRecent() } : null,
    R ? { icon: "☰", color: "#8d6e3f", label: "Alle POIs entlang der Route", sub: (() => { const g = fuelGaps(); return `${POIS.length} Punkte` + (g.length ? ` · ⚠ ${g.length} Tanklücke${g.length > 1 ? "n" : ""} (max. ${fmtDist(Math.max(...g.map((x) => x.len)))})` : " · filtern nach Tanken, Wasser, Tisch …"); })(), fn: () => openRoutePois() } : null,
    NAV && NAV.vias && NAV.vias.length ? { icon: "⋯", color: "#1e88e5", label: `Zwischenziele (${NAV.vias.length})`, sub: NAV.vias.map((v) => v.name).join(" → "), fn: () => openViaMenu(UI.menu) } : null,
    NAV ? { icon: "≈", color: "#00897b", label: "Routenprofil ändern", sub: "aktuell: " + NAVPROF[NAV.profile], fn: () => openMenu("Routenprofil", Object.keys(NAVPROF).map((k) => ({ icon: NAVPROF[k][0], color: k === NAV.profile ? "#1474ff" : "#5b6472", label: NAVPROF[k], sub: { kurvig: "Landstraße, keine Autobahn", schnell: "Autobahn erlaubt", offroad: "Schotter und Feldwege bevorzugt" }[k], fn: () => { closeMenu(); O.navProfile = k; saveOpts(); return startNav(NAV.dest, k, true); } })), UI.menu) } : null,
    { icon: "⏱", color: "#1474ff", label: "0–100-Messer & Gadgets", sub: PERF.best["0-100"] ? "Bestzeit 0–100: " + fmtS(PERF.best["0-100"].s) : "Beschleunigung, G-Meter, Steigung, Stoppuhr", fn: () => { closeMenu(); return goPage("gadgets"); } },
    { icon: "☂", color: "#1565c0", label: O.radar ? "Regenradar aus" : "Regenradar an", sub: "RainViewer-Radar über der Karte", fn: () => { closeMenu(); return toggleRadar(); } },
    { icon: "☁", color: "#1565c0", label: "Wetter & Warnungen", sub: DWD.alerts.length ? `${DWD.alerts.length} DWD-Warnung${DWD.alerts.length > 1 ? "en" : ""} · ${dwdEvent(DWD.alerts[0])}` : "DWD-Warnungen, Regen, Kälte, Böen auf der Route", fn: () => openWxMenu(UI.menu) },
    { icon: "♪", color: "#1db954", label: "Musik", sub: musicLine() || "Play/Pause, Titel vor/zurück", fn: () => openMusicMenu(UI.menu) },
    { icon: "S", color: "#fc4c02", label: "Strava", sub: "Routen & Aktivitäten laden · " + stravaSummary(), fn: () => openStrava(UI.menu) },
    { icon: "☰", color: "#1474ff", label: "Fahrtenbuch", sub: RIDE ? `läuft: ${de(RIDE.dist, 1)} km` : "alle Fahrten · als Bild teilen", fn: () => openRides() },
    { icon: "🔧", color: "#455a64", label: "Wartung", sub: (() => { const n = maintNext(); return n ? `${n.d.t}: ${n.s.txt}` : ""; })(), fn: () => openMaint() },
    { icon: "◉", color: "#8d6e3f", label: "POIs auswählen", sub: "welche Orte angezeigt werden · aktuell " + poiSelSummary(), fn: () => openPoiSel() },
    { icon: "🏚", color: "#4a3b5c", label: "Lost-Place-Karte", sub: "Ruinen & verlassene Orte im Umkreis · mit Link", fn: () => openLostMap() },
    { icon: "π", color: "#8d6e3f", label: "POIs in der Nähe laden", sub: "Tische, Wasser, Hütten, Tanken · 6 km", fn: () => { closeMenu(); return nearFetch(true); } },
    offOK() && { icon: "▦", color: "#00897b", label: "Offline-Karten & Limits", sub: (() => { const I = offInfo(); return I.status ? I.status : `${(I.maps || []).length} Karte(n)${I.lim && I.lim.ways ? " · " + I.lim.ways + " Limit-Wegstücke" : ""}${O.mapStyle === "vec" ? " · aktiv" : ""}`; })(), fn: () => { closeMenu(); return openOffLib(); } },
    { icon: "↥", color: "#00897b", label: "GPX-Bibliothek", sub: "Tracks laden, umbenennen, löschen · importieren", fn: () => openLibrary() },
    { icon: "◧", color: "#00897b", label: "Home-Design wechseln", sub: "aktuell: " + ({ rund: "Rund", race: "Race", klassik: "Klassik" })[O.homeDesign || "rund"], fn: () => { closeMenu(); const d = ["rund", "race", "klassik"]; O.homeDesign = d[(d.indexOf(O.homeDesign || "rund") + 1) % 3]; saveOpts(); UI.home = 1; goPage("home"); toast("Home-Design: " + ({ rund: "Rund", race: "Race", klassik: "Klassik" })[O.homeDesign]); return O.homeDesign; } },
    { icon: "⇄", color: "#00897b", label: `Home ${UI.home === 1 ? 2 : 1} anzeigen`, sub: "zweites Home-Layout", fn: () => { closeMenu(); return toggleHome(); } },
    { icon: "◐", color: "#37474f", label: isNight() ? "Tagmodus" : "Nachtmodus", sub: "Anzeige umschalten", fn: () => { closeMenu(); return toggleTheme(); } },
    { icon: "🔧", color: "#455a64", label: "Fehlerspeicher lesen", sub: obdLive() ? "über den OBD-Dongle" : "OBD nicht verbunden", fn: () => { closeMenu(); return readDtc(); } },
    S.dtc && S.dtc.length ? { icon: "✕", color: "#c62828", label: "Fehlerspeicher löschen", sub: "Motorkontrollleuchte aus, Ursache bleibt", fn: () => openMenu("Fehler wirklich löschen?", [{ icon: "✓", color: "#c62828", label: "Ja, löschen", fn: () => { closeMenu(); return clearDtc(); } }, { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }], UI.menu) } : null,
    { icon: "☰", color: "#455a64", label: "Profil wechseln", sub: "aktuell: " + O.label, fn: () => openMenu("Profil wechseln", Object.keys(PROFILE_DEF).map((k) => ({ icon: SAVE.profiles[k].label[0], color: k === SAVE.profile ? "#1474ff" : "#5b6472", label: SAVE.profiles[k].label, sub: PROFILE_DEF[k].sub, fn: () => { closeMenu(); return switchProfile(k); } })), UI.menu) },
    { icon: "▶", color: "#7b3fe4", label: SAVE.demo ? "Demo beenden" : "Demo-Fahrt starten", sub: "simulierte T7 auf der Route", fn: () => { closeMenu(); return toggleDemoSafe(); } },
  ].filter(Boolean);
  return openMenu("Mehr", items, parent);
}
function openReportMenu(parent = null) { return openMenu("Gefahr melden", Object.keys(RTYPES).map((k) => ({ icon: "!", color: k === "fire" ? "#c62828" : "#e08600", label: RTYPES[k], sub: "an deiner Position speichern", fn: () => { closeMenu(); return addReport(k); } })), parent); }
// Schlafplatz-Finder: wo bin ich bei Sonnenuntergang (Restzeit × Schnitt) – Camping, Hütten/Unterstände und Wasser um diesen Routenpunkt
function openSleepMenu(parent) {
  if (!R || S.dist == null) { toast("Erst eine Route laden"); return "keine Route"; }
  const sun = sunNow(); const m = sun ? Math.max(0, (sun.set - Date.now()) / 60000) : 0;
  const avg = ST.moving > 600 ? ST.dist / (ST.moving / 3600) : 0, kmh = clamp(avg || 45, 30, 80);
  const dSun = Math.min(R.L, S.dist + kmh * m / 60 * 1000);
  const win = 20000, near = POIS.filter((q) => q.d != null && q.off < 3000 && (q.cat === "camping" || q.cat === "shelter") && Math.abs(q.d - dSun) < win && q.d > S.dist)
    .sort((a, b) => Math.abs(a.d - dSun) - Math.abs(b.d - dSun)).slice(0, 8);
  const water = (q) => POIS.some((w) => w.cat === "water" && w.d != null && Math.abs(w.d - q.d) < 3000);
  if (!near.length) { toast(m > 0 ? `Keine Camping-/Hüttenpunkte um km ${de(dSun / 1000)} (Sonnenuntergang ${hhmm(sun.set)})` : "Keine Camping-/Hüttenpunkte voraus"); return "keine"; }
  const title = m > 0 ? `Schlafplatz · Sonnenuntergang ${hhmm(sun.set)} ≈ km ${de(dSun / 1000)}` : "Schlafplatz · voraus";
  return openMenu(title, near.map((q) => { const ds = q.d - S.dist, dm = (q.d - dSun) / 1000;
    return { icon: CAT[q.cat].g, color: CAT[q.cat].color, label: q.name || CAT[q.cat].label, sub: `${CAT[q.cat].label} · in ${fmtDist(ds)}${m > 0 ? ` · ${Math.abs(dm) < 1 ? "genau zur Dämmerung" : dm < 0 ? de(-dm) + " km vorher" : de(dm) + " km danach"}` : ""}${water(q) ? " · Wasser in der Nähe" : ""}${q.off > 300 ? ` · ${fmtDist(q.off)} abseits` : ""}`,
      fn: () => { UI.nav = { ...q, ds }; closeMenu(); toast("Navigation: " + (q.name || CAT[q.cat].label)); say("Navigation zum Schlafplatz"); return "Schlafplatz"; } }; }), parent);
}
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
    <div class="psfoot"><b>Antippen:</b> ein-/ausblenden · <b>lang drücken:</b> nur diese Art zeigen · Lenker: ▲/▼ wählen · OK ein/aus · OK lang: nur diese · ✕ schließen</div></div>`;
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
    <div class="rpfoot">▲/▼ wählen · OK: auf der Karte zeigen · ⚑: Filter · ●: voraus/ganze Route · Rot: schließen</div></div>`;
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
// Wegpunkt-Schnellmarker: Position sofort merken (Moment des Tastendrucks), danach Art wählen – ohne Wahl bleibt „Wegpunkt“
const MARK_KINDS = [["camp", "Camp / Schlafplatz", "⛺", "#2e8b3e"], ["water", "Wasser", "W", "#1e88e5"], ["view", "Aussicht", "A", "#00838f"], ["danger", "Gefahr", "!", "#e08600"], ["block", "Sperre / Tor", "✕", "#c62828"], ["photo", "Foto", "◉", "#7b3fe4"], ["fuel", "Tanken", "T", "#e58600"]];
const markKind = (k) => MARK_KINDS.find((x) => x[0] === k);
function openMarkMenu() {
  const r = saveWaypoint(); if (r === "kein GPS") return r;
  const m = MARKS[MARKS.length - 1];
  return openMenu(`Wegpunkt ${m.n} – was ist hier?`, MARK_KINDS.map(([k, label, g, col]) => ({ icon: g, color: col, label, sub: "als Art speichern", fn: () => { m.k = k; m.name = label; store.set("t7marks", MARKS); closeMenu(); toast(`Wegpunkt ${m.n}: ${label}`); return label; } })));
}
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
  const name = "T7_" + new Date().toISOString().slice(0, 19).replace("T", "_").replace(/:/g, "-") + ".gpx";   // sekundengenau: kein Überschreiben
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
  // Sturzalarm: nur bewusst abbrechen – OK oder ✕ 2 s halten. Kurz drücken oder andere Tasten (Helfer, liegendes Motorrad) brechen nicht ab.
  if (CR.open) return btn === "OK" || btn === "BACK"
    ? { s: "zum Abbrechen 2 s halten", l: "Notruf abgebrochen", holdMs: 2000, fn: () => { toast("Zum Abbrechen OK oder ✕ 2 Sekunden halten"); return "2 s halten"; }, lfn: crashCancel }
    : { s: "zum Abbrechen OK oder ✕ halten", fn: () => { toast("Zum Abbrechen OK oder ✕ 2 Sekunden halten"); return "OK/✕ halten"; } };
  if (MP && MP.open && !UI.menu) {   // Auswahl auf der Karte
    if (btn === "PLUS") return { s: "Voriger Punkt", fn: () => mpFocusMove(-1), rep: true };
    if (btn === "MINUS") return { s: "Nächster Punkt", fn: () => mpFocusMove(1), rep: true };
    if (btn === "OK") return { s: "An-/abwählen", fn: mpFocusOk };
    if (btn === "NEXT") return { s: "Bestätigen", fn: () => { const bs = MP.btns ? MP.btns() : []; const b = bs.filter((x) => !x.off).pop(); if (!b) return "–"; b.fn(); return b.t; } };
    if (btn === "PREV" || btn === "FLAG") return { s: "Hineinzoomen", fn: () => mpZoom(1) || "Zoom" };
    if (btn === "REC") return { s: "Herauszoomen", fn: () => mpZoom(-1) || "Zoom" };
    if (btn === "BACK") return { s: "Schließen", fn: mpClose };
  }
  if (typeof ANA !== "undefined" && ANA.open && !UI.menu) {   // GPX-Analyse
    if (btn === "PLUS") return { s: "Hochscrollen", fn: () => anaScroll(-1), rep: true };
    if (btn === "MINUS") return { s: "Runterscrollen", fn: () => anaScroll(1), rep: true };
    if (btn === "OK") return { s: "Als Route laden", fn: anaLoad };
    if (btn === "NEXT") return { s: "Im Editor öffnen", fn: anaEditor };
    if (btn === "BACK") return { s: "Schließen", fn: anaClose };
  }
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
  if (p === "gadgets" && !UI.menu && !SH.open) {
    if (btn === "PLUS") return { s: "Kachel zurück", fn: () => gadMove(-1), rep: true };
    if (btn === "MINUS") return { s: "Kachel weiter", fn: () => gadMove(1), rep: true };
    if (btn === "OK") { const g = gadCur(); return { s: g ? g.okLabel : "–", l: g ? g.longLabel : "–", fn: gadOk, lfn: gadLong }; }
    if (btn === "FLAG") return { s: "Stoppuhr-Runde", l: "Kacheln auswählen", fn: watchLap, lfn: openGadPicker };
  }
  if (p === "lib" && !UI.menu) {
    if (btn === "PLUS") return { s: "Auswahl hoch", fn: () => libMove(-1), rep: true };
    if (btn === "MINUS") return { s: "Auswahl runter", fn: () => libMove(1), rep: true };
    if (LIB.filter === "karten") {   // Reiter Offline-Karten: eigene Zeilen (Einstellungen, Karten, Limits)
      if (btn === "OK") { const r = libRow(); return { s: r && r.off ? r.off.label : "Öffnen", l: "Löschen / Leeren", fn: libLoadSel, lfn: libDeleteSel }; }
      if (btn === "FLAG") return { s: "Filter: Alle", fn: libCycleFilter };
      if (btn === "REC") return { s: "–", fn: () => "–" };
    }
    if (LIB.selMode) {
      if (btn === "OK") return { s: "Track an-/abwählen", l: "Gewählte löschen", fn: libTogglePick, lfn: libDeletePicked };
      if (btn === "FLAG") return { s: "Alle / keine", fn: () => libSelAction("all") };
      if (btn === "REC") return { s: "Auswahl beenden", fn: () => libSelAction("done") };
    }
    if (btn === "FLAG") return { s: "Filter: " + LIBF[{ alle: "import", import: "aufnahme", aufnahme: offOK() ? "karten" : "alle" }[LIB.filter || "alle"]], fn: libCycleFilter };
    if (btn === "REC") return { s: "Mehrere auswählen", fn: () => libSelAction("on") };
    if (btn === "OK") { const r = libRow(); const multi = r && !r.pt && r.it.parts && r.it.parts.length > 1;
      return { s: multi ? (LIB.open === r.it.path ? "Zuklappen" : "Strecken zeigen") : "Track laden", l: "Umbenennen / Löschen", fn: libLoadSel, lfn: () => { const it = libCur(); if (!it) return "–"; return openMenu(it.name, [{ icon: "✎", color: "#455a64", label: "Umbenennen", fn: () => { closeMenu(); return libRenameSel(); } }, { icon: "✕", color: "#c62828", label: "Löschen", fn: () => libDeleteSel() }, { icon: "＋", color: "#00897b", label: "GPX importieren", fn: () => { closeMenu(); return pickGpx(); } }, { icon: "☰", color: "#455a64", label: "Schnellmenü", fn: () => openQuick() }]); } }; }
  }
  if (btn === "NEXT") return { s: "Nächste Seite", l: "Vorige Seite", fn: () => goPage(1), lfn: () => goPage(-1) };
  if (btn === "PREV") return { s: "Vorige Seite", fn: () => goPage(-1) };
  if (btn === "FLAG" && p === "setup") return { s: "Nächste Rubrik", l: "Vorige Rubrik", fn: () => setupNextGroup(1), lfn: () => setupNextGroup(-1) };
  if (btn === "FLAG") return p === "road" ? { s: "Trip +10 m", fn: () => { S.rb.corr += .01; return "Trip +10 m"; }, rep: true } : { s: "Gefahr melden", l: "Wegpunkt + Art", fn: () => openReportMenu(), lfn: openMarkMenu };
  if (btn === "REC") return p === "road" ? { s: "Trip −10 m", fn: () => { S.rb.corr -= .01; return "Trip −10 m"; }, rep: true } : { s: S.recording ? "GPX stoppen" : "GPX aufnehmen", l: "Norden/Fahrtrichtung", fn: toggleRec, lfn: () => { UI.mapMode = UI.mapMode === "north" ? "follow" : "north"; S.free = false; toast(VAL.mapModeTxt()); return VAL.mapModeTxt(); } };
  if (btn === "OK") {
    const q = { l: "Schnellmenü", lfn: openQuick };
    if (p === "home") return { s: `Home ${UI.home === 1 ? 2 : 1}`, fn: toggleHome, ...q };
    if (p === "karte") return { s: "Ansicht wechseln", fn: () => { const m = ["follow", "north", "overview"]; UI.mapMode = m[(m.indexOf(UI.mapMode) + 1) % 3]; S.free = false; toast(VAL.mapModeTxt()); return VAL.mapModeTxt(); }, ...q };
    if (p === "road" && (!R || !BOXES.length)) return { s: "GPX-Bibliothek", fn: () => openLibrary(), ...q };   // leeres Roadbook: OK öffnet die Bibliothek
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
  if (p === "home") return O.homeSide || UI.home === 1 ? { s: up ? "Zoom +" : "Zoom −", fn: () => { UI.miniZoom = clamp(UI.miniZoom + d, 6, 18); return "Zoom " + UI.miniZoom; }, rep: true } : { s: up ? "Home 2" : "Home 1", fn: () => { UI.home = up ? 2 : 1; buildHome(); return "Home " + UI.home; } };
  if (p === "karte") return { s: up ? "Zoom +" : "Zoom −", fn: () => { UI.zoom = clamp(UI.zoom + d, 3, 18); return "Zoom " + UI.zoom; }, rep: true };
  if (p === "edit") return { s: up ? "Zoom +" : "Zoom −", fn: () => edZoom(d), rep: true };
  if (p === "road") return { s: up ? "Box vor" : "Box zurück", fn: () => { UI.rbOffset = clamp(UI.rbOffset + d, -rbAutoIndex(), Math.max(0, BOXES.length - 1 - rbAutoIndex())); return "Roadbook"; }, rep: true };
  if (p === "car") return { s: up ? "Fehler hoch" : "Fehler runter", fn: () => { UI.carSel = clamp(UI.carSel - d, 0, Math.max(0, (S.dtc || []).length - 1)); renderDtc(); return "Auswahl"; } };
  if (p === "stats") return { s: up ? "Diagramm vor" : "Diagramm zurück", fn: () => { UI.statsChart = (UI.statsChart + (up ? 1 : 2)) % 3; drawStats(); return "Diagramm"; } };
  return { s: up ? "Auswahl hoch" : "Auswahl runter", fn: () => setupStep(-d), rep: true };
}
function sayStats() { const avg = ST.moving > 30 ? ST.dist / (ST.moving / 3600) : 0; const t = `${de(ST.dist, 1)} Kilometer in ${Math.round(ST.moving / 60)} Minuten, Schnitt ${Math.round(avg)}, maximal ${Math.round(ST.vmax)}, ${ST.curL + ST.curR} Kurven`; toast(t); say(t); return "Bilanz"; }

// ---- Tasten: kurz / lang / halten
const BTNS = ["BACK", "PLUS", "OK", "MINUS", "NEXT", "PREV", "FLAG", "REC"];
const BTN_NAME = { BACK: "✕", PLUS: "▲", OK: "OK", MINUS: "▼", NEXT: "▶", PREV: "◀", FLAG: "⚑", REC: "●" };   // Symbole wie auf der Fernbedienung – keine doppelten Farbnamen
const BTN_HINT = { BACK: "rot, oben", PLUS: "weiß", OK: "grün", MINUS: "gelb", NEXT: "blau", PREV: "andere Fernbedienung", FLAG: "rot, hinten", REC: "gelb, hinten" };   // nur zum Anlernen
const DEF_KEYS = {
  BACK: ["ESCAPE", "DEL", "BUTTON_B"], PLUS: ["DPAD_UP", "VOLUME_UP", "MEDIA_NEXT", "PLUS"], OK: ["ENTER", "NUMPAD_ENTER", "DPAD_CENTER", "BUTTON_A", "MEDIA_PLAY_PAUSE"],
  MINUS: ["DPAD_DOWN", "VOLUME_DOWN", "MEDIA_PREVIOUS", "MINUS"], NEXT: ["DPAD_RIGHT", "BUTTON_R1"], PREV: ["DPAD_LEFT", "BUTTON_L1"], FLAG: ["F6", "M", "BUTTON_X"], REC: ["F7", "R", "BUTTON_Y"],
};
let keyMap = Object.assign(clone(DEF_KEYS), store.get("t7keysApp", {}));
const btnFor = (code) => BTNS.find((b) => (keyMap[b] || []).includes(code));
const held = {};
// Rückmeldung auf jeden Tastendruck: kleiner Chip unten rechts (Taste + was passiert ist), verdeckt keine Fahrinfos.
// Vibration bringt nichts – das Tablet hängt am Lenker, nicht in der Hand.
function keyFeedback(btn, text) {
  const el = $("keyfb"); if (!el || !text) return;
  el.innerHTML = `<b>${esc(BTN_NAME[btn] || btn)}</b>${esc(String(text))}`; el.style.opacity = 1;
  clearTimeout(keyFeedback.h); keyFeedback.h = setTimeout(() => el.style.opacity = 0, 1100);
}
function run(btn, long, h) {
  const fn = long ? h.c.lfn : h.c.fn;
  const label = long ? h.c.l : h.c.s;
  if (!fn) { keyFeedback(btn, long ? "lang: nichts belegt" : "hier nicht belegt"); return; }
  const r = fn();
  keyFeedback(btn, typeof r === "string" && r ? r : label || "");
}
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
  else if (c.lfn) h.timer = setTimeout(() => { if (held[btn] !== h) return; h.long = true; run(btn, true, h); }, c.holdMs || longMs());
}
function btnUp(btn, t) {
  const h = held[btn]; if (!h) return; clearTimeout(h.timer); delete held[btn];
  if (h.c.rep || h.long) return;
  // Druckdauer nach Android-Zeitstempeln: robust, auch wenn die Oberfläche gerade viel rechnet
  const dur = t != null && h.t0 != null ? t - h.t0 : now() - h.tj;
  if (h.c.lfn && dur >= (h.c.holdMs || longMs())) { h.long = true; run(btn, true, h); }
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
  return openMenu("Lenker-Tasten anlernen", BTNS.map((b) => ({ icon: "⌨", color: "#455a64", label: `${BTN_NAME[b]}  (${BTN_HINT[b]})`, sub: (keyMap[b] || []).join(", ") || "—", fn: () => {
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

// Vorausladen entlang der Route (statt Massen-Download eines „Offline-Pakets“, das die Nutzungsregeln der Kachel-Server verbieten):
// in Fahrt höchstens einmal je Minute die Kacheln der aktuellen Zoomstufe für die nächsten 3 km Route anmelden – etwa so viel,
// wie man beim Hinschauen ohnehin laden würde, aber rechtzeitig vor einem Funkloch im Speicher
const LOOK = { t: -1e9, sent: new Set() };
function routeLookahead() {
  if (!NATIVE || WEB || SAVE.demo || !R || S.dist == null || S.off > 300 || !(dispSpeed().v > 15)) return;
  const t = now(); if (t - LOOK.t < 60000) return; LOOK.t = t;
  const sat = O.mapStyle === "sat" || O.mapStyle === "sathyb", style = sat ? "sat" : O.mapStyle === "topo" ? "topo" : O.mapStyle === "vec" && offOK() ? "vec" : "osm";
  const z = clamp(Math.round(UI.zoom || 15), 10, style === "topo" ? 17 : 18), n = 2 ** z, batch = [];
  for (let d = S.dist; d <= Math.min(R.L, S.dist + 3000); d += 150) {
    const q = routeAt(d); if (!q) continue; const [la, lo] = toLL(q.x, q.y);
    const key = `${style}/${z}/${Math.floor(lon2t(lo, n))}/${Math.floor(lat2t(la, n))}`;
    if (!LOOK.sent.has(key) && !tiles.has(key)) { LOOK.sent.add(key); batch.push(key + "." + tileExt(style)); }
  }
  if (LOOK.sent.size > 3000) LOOK.sent.clear();
  if (batch.length) call("prefetchTiles", batch.slice(0, 40).join(","));
}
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
    if (mode === "follow" && zoom < 11) mode = "north";   // weit herausgezoomt: Norden oben (Drehen bringt dort nichts, Schrift bleibt lesbar)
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
  const style = sat ? "sat" : O.mapStyle === "topo" ? "topo" : O.mapStyle === "vec" && offOK() && zoom >= 8.5 ? "vec" : "osm";
  const lbl = O.mapStyle === "sathyb" || O.mapStyle === "sat";   // Satellit immer mit Ortsnamen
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
  // Belag-Färbung: unbefestigte Abschnitte als farbiger Streifen auf der Route (Schotter gelb/orange, Erde braun, Pfad rot)
  if (R && O.surfColor !== false && typeof SURFMAP !== "undefined" && SURFMAP.route === R && SURFMAP.segs.length) {
    g.lineWidth = 3.4 * pxw; g.lineJoin = "round"; g.lineCap = "butt";
    for (const sg of SURFMAP.segs) { const c = SURF_COL[sg.sf]; if (!c) continue; const a = routeAt(sg.d0), b = routeAt(sg.d1); if (!a || !b) continue;
      g.strokeStyle = c; g.beginPath(); g.moveTo(a.x, a.y); for (let i = a.i + 1; i <= b.i; i++) g.lineTo(R.pts[i].x, R.pts[i].y); g.lineTo(b.x, b.y); g.stroke(); }
  }
  // Track-Kompass: neben einem GPX-Track (ohne Navigation) gestrichelte Linie zum nächsten Trackpunkt + Abstand
  if (R && !NAV && S.dist != null && S.off > 25 && S.off < 3000 && (gpsLive() || SAVE.demo) && V.init) {
    const q = routeAt(S.dist); if (q) { g.save(); g.strokeStyle = "#ffb020"; g.lineWidth = 3 * pxw; g.setLineDash([9 * pxw, 7 * pxw]); g.beginPath(); g.moveTo(V.x, V.y); g.lineTo(q.x, q.y); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#ffb020"; g.beginPath(); g.arc(q.x, q.y, 6 * pxw, 0, 7); g.fill(); g.restore(); TRKC.x = (V.x + q.x) / 2; TRKC.y = (V.y + q.y) / 2; TRKC.on = true; } } else TRKC.on = false;
  if (S.track.length > 1) { if (S.track.length > 300 && tol >= 2) lineIdx(S.track, lodIdx(S.track, S.track, tol), 4 * pxw, P.rec); else line(S.track, 4 * pxw, P.rec); }
  screen();
  if (style === "vec") vecLabels(g, todo, zt, toS, d, w, h, !!o.mini, P);
  if (!o.mini && zoom >= 13 && O.obstShow !== false) drawObstacles(g, clat, clon, radM, toS, d, w, h, zoom);   // Tore, Schranken, Furten   // Offline-Karte: Ortsnamen immer aufrecht (Kacheln haben keine Schrift)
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
  for (const m of MARKS) { const [x, y] = toXY(m.lat, m.lon); hitItem = { kind: "mark", ref: m }; icon(x, y, () => { const mk = m.k && markKind(m.k); g.fillStyle = mk ? mk[3] : "#7b3fe4"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(8, 0); g.lineTo(0, 9); g.lineTo(-8, 0); g.closePath(); g.fill(); g.stroke(); if (mk) { g.fillStyle = "#fff"; g.font = "700 8px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(mk[2], 0, .5); } }); }
  hitItem = null;
  // Ziel-⚑ (Navigation) und gewähltes Ziel (Zielkarte)
  const flag = (q, col) => { const [x, y] = toXY(q.lat, q.lon); icon(x, y, () => { g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -30); g.stroke(); g.strokeStyle = "#222"; g.lineWidth = 2; g.stroke(); g.fillStyle = col; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(1, -30); g.lineTo(20, -24); g.lineTo(1, -17); g.closePath(); g.fill(); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill(); }); };
  if (R && RAIN.route === R && zoom >= 8) for (const p of RAIN.along) if (p.wet && p.x != null) icon(p.x, p.y, () => drawPoiIcon(g, "rain", 9.5));
  if (typeof WORLD !== "undefined" && WORLD.layer && zoom >= 9 && WORLD.arr.length) {   // „deine Welt“: gefahrene Felder lila
    const r = Math.max(1.5, 52 * scale); g.fillStyle = "rgba(155,93,229,.30)";
    for (const [x, y] of worldVisible(cx, cy, Math.hypot(w, h) / 2 / scale)) { const [sx, sy] = toS(x, y); if (sx > -r && sy > -r && sx < w + r && sy < h + r) g.fillRect(sx - r, sy - r, 2 * r, 2 * r); }
  }
  if (typeof rutDraw === "function") rutDraw(g, toS, d);   // Rüttel-Index-Spur
  if (NAV) { flag(NAV.dest, "#1f9d50"); for (const v of NAV.vias || []) flag(v, "#1e88e5"); }
  if (DEST) flag(DEST, "#d92626");
  { const gp = typeof ghostPos === "function" && ghostPos(); if (gp) { const [x, y] = toS(gp.x, gp.y); g.globalAlpha = .75; g.fillStyle = "#b0bec5"; g.strokeStyle = "#fff"; g.lineWidth = 2.5 * d; g.beginPath(); g.arc(x, y, 8 * d * sc, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1; } }   // Ghost Rider
  if (S.lastKnown && !gpsLive() && !SAVE.demo) { const [x, y] = toS(S.x, S.y); g.fillStyle = "rgba(120,130,140,.9)"; g.strokeStyle = "#fff"; g.lineWidth = 3 * d; g.beginPath(); g.arc(x, y, 9 * d * sc, 0, 7); g.fill(); g.stroke(); }
  if (gpsLive() || SAVE.demo || S.dr) { const [x, y] = toS(V.x, V.y); if (S.dr) g.globalAlpha = .55; g.save(); g.translate(x, y); g.rotate(V.h + rot + Math.PI / 2); g.scale(d * sc, d * sc);
    g.fillStyle = "rgba(20,116,255,.18)"; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill();
    g.fillStyle = "#1474ff"; g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.fill(); g.stroke(); g.restore(); g.globalAlpha = 1; }
  if (!o.mini) {
    const target = 90 * pxw, nice = [20, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000].find((v) => v >= target * .6) || 1000000;
    const len = nice / pxw * d, x0 = 16 * d, y0 = h - 16 * d;
    g.strokeStyle = P.text; g.lineWidth = 2 * d; g.beginPath(); g.moveTo(x0, y0 - 5 * d); g.lineTo(x0, y0); g.lineTo(x0 + len, y0); g.lineTo(x0 + len, y0 - 5 * d); g.stroke();
    g.font = `600 ${11 * d}px Inter, sans-serif`; g.textAlign = "center"; g.lineWidth = 3 * d; g.strokeStyle = P.halo; const lbl = nice >= 1000 ? nice / 1000 + " km" : nice + " m"; g.strokeText(lbl, x0 + len / 2, y0 - 11 * d); g.fillStyle = P.text; g.fillText(lbl, x0 + len / 2, y0 - 11 * d);
    g.font = `500 ${9 * d}px Inter, sans-serif`; g.textAlign = "right"; g.fillStyle = P.text; g.fillText((style === "sat" ? "© Esri, Maxar, Earthstar Geographics" : style === "topo" ? "© OpenStreetMap · OpenTopoMap" : style === "vec" ? "© OpenStreetMap-Mitwirkende · Offline-Karte" : "© OpenStreetMap-Mitwirkende") + (O.radar && RADAR.frame ? ` · Radar ${hhmm(new Date(RADAR.frame.time * 1000))} © RainViewer` : ""), w - 6 * d, h - 5 * d);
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
  if (rpm > 0) { g.strokeStyle = rpm >= RPM_SHIFT ? T.warn : rpm > RPM_SHIFT - 1000 ? T.amber : T.acc; g.beginPath(); g.arc(cx, cy, r, a0, A(Math.min(rpm, 10000))); g.stroke(); }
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
    ST.rpmH.forEach((v, i) => { const rpm = 1000 + i * 500, bh = Math.max(0, (h - padB - 16) * v / mx), x = 4 + i * bw; g.fillStyle = rpm >= 9000 ? T.warn : rpm >= RPM_SHIFT - 1000 ? T.amber : T.acc; g.fillRect(x + 1, h - padB - bh, bw - 2, bh); });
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
  el.innerHTML = `<i style="background:${i.color}">${it.kind === "poi" && ICON[it.ref.cat] ? iconSvg(it.ref.cat) : esc(i.glyphTxt)}</i><div class="pc-t"><b>${esc(i.title)}</b><small>${esc(i.sub)}</small><span>${esc(i.dist)}</span><em>${i.lat.toFixed(5)}, ${i.lon.toFixed(5)}</em></div><div class="pc-b">${canNav ? `<button id="pcNav" class="pc-go">OK · Auf der Route hierhin</button>` : ""}<button id="pcRoute" class="${canNav ? "" : "pc-go"}">${canNav ? "" : "OK · "}Route hierhin</button>${NAV ? `<button id="pcVia">Als Zwischenziel</button>` : ""}${it.kind === "poi" && it.ref.cat === "lost" ? `<button id="pcOsm">OSM-Seite ↗</button>` : ""}${it.kind !== "poi" ? `<button id="pcDel" class="pc-del">Löschen</button>` : ""}<button id="pcClose">Rot · Schließen</button></div>`;
  el.hidden = false;
  $("pcClose").onclick = closePoi;
  if ($("pcNav")) $("pcNav").onclick = poiNavigate;
  $("pcRoute").onclick = poiRoute;
  if ($("pcVia")) $("pcVia").onclick = () => { const i = poiInfo(UI.poi); closePoi(); addVia({ name: i.title, lat: i.lat, lon: i.lon }); };
  if ($("pcDel")) $("pcDel").onclick = poiDelete;
  if ($("pcOsm")) $("pcOsm").onclick = () => lostOpenLink({ lat: i.lat, lon: i.lon });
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
// Manöver an Android, damit Abbiegungen auch bei aus­geschaltetem Bildschirm / anderer App angesagt werden (nicht im Demo)
function sendManNative(list) {
  if (!NATIVE || WEB || SAVE.demo) return;
  const out = (list || []).filter((m) => m && isFinite(m.lat) && isFinite(m.lon)).map((m) => ({ lat: m.lat, lon: m.lon, alert: m.alert || m.text || "", now: m.now || m.text || "" }));
  try { call("setManeuvers", JSON.stringify(out)); } catch {}
}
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
  sendManNative(j.man);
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
// „Route beenden“: Navigation und/oder geladenen Track mit einem Griff beenden (Knopf ✕ auf der Karte, Schnellmenü, Setup)
function endRoute() {
  if (!R && !NAV) { toast("Keine Route geladen"); return "keine Route"; }
  const clearAll = () => { if (NAV) stopNav(true); if (NATIVE) call("clearRoute"); else { R = null; POIS = []; WPTS = []; BOXES = []; } S.dist = null; toast("Route beendet"); return "Route beendet"; };
  if (NAV && NAV.backup) return openMenu("Route beenden", [
    { icon: "✕", color: "#c62828", label: "Navigation beenden", sub: `zurück zum Track „${NAV.backup.name || "GPX"}“`, fn: () => { closeMenu(); return stopNav(); } },
    { icon: "✕✕", color: "#7f1d1d", label: "Navigation und Track beenden", sub: "Karte und Roadbook ohne Route", fn: () => { closeMenu(); return clearAll(); } },
    { icon: "←", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]);
  return openMenu(NAV ? "Navigation beenden?" : `Route „${R.name || "GPX"}“ beenden?`, [
    { icon: "✓", color: "#c62828", label: NAV ? "Ja, Navigation beenden" : "Ja, Route beenden", sub: "die GPX-Datei bleibt in der Bibliothek", fn: () => { closeMenu(); return NAV ? stopNav() : clearAll(); } },
    { icon: "←", color: "#5b6472", label: "Abbrechen", fn: () => closeMenu() }]);
}
$("mbEnd").onclick = (e) => { e.stopPropagation(); endRoute(); };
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
  GPXT.from = pend.from; GPXT.to = pend.to; GPXT.man = out; sendManNative(out);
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
  surfMerge(pend.from, pend.to, segs);
  console.log(`trace_attributes km ${Math.round(pend.from / 1000)}–${Math.round(pend.to / 1000)}: ${segs.length} Abschnitte, Limits ${[...new Set(segs.map((x) => x.lim))].join("/")}, Belag ${[...new Set(segs.map((x) => x.sf))].join("/")}`);
}
// Belag der ganzen Route sammeln (aus den ohnehin geladenen trace_attributes-Fenstern – keine Zusatzabfragen)
const SURFMAP = { route: null, segs: [] };
const SURF_COL = { compacted: "#e0c341", gravel: "#f08a24", dirt: "#9c5b2e", path: "#e53935", impassable: "#7b1fa2" };
const SURF_CLASS = (sf) => !sf ? null : /^paved/.test(sf) ? "Asphalt" : sf === "compacted" ? "Schotter fest" : sf === "gravel" ? "Schotter" : sf === "dirt" ? "Erde" : sf === "path" ? "Pfad" : sf === "impassable" ? "unbefahrbar" : null;
function surfMerge(from, to, segs) {
  if (SURFMAP.route !== R) { SURFMAP.route = R; SURFMAP.segs = []; }
  const keep = []; for (const g of SURFMAP.segs) { if (g.d1 <= from || g.d0 >= to) keep.push(g); else { if (g.d0 < from) keep.push({ ...g, d1: from }); if (g.d1 > to) keep.push({ ...g, d0: to }); } }   // Überlappung zuschneiden, nicht wegwerfen
  SURFMAP.segs = keep.concat(segs.map((g) => ({ d0: g.d0, d1: g.d1, sf: g.sf }))).sort((a, b) => a.d0 - b.d0);
}
function surfStats() {
  if (SURFMAP.route !== R || !SURFMAP.segs.length) return null;
  const km = {}; let known = 0;
  for (const g of SURFMAP.segs) { const c = SURF_CLASS(g.sf); if (!c) continue; const l = (g.d1 - g.d0) / 1000; km[c] = (km[c] || 0) + l; known += l; }
  return { km, known, total: R.L / 1000 };
}
function openSurfStats() {
  const st = surfStats();
  if (!st) { toast(SAVE.demo ? "Belag wird in der Demo nicht abgefragt" : "Noch keine Belagsdaten – kommen beim Fahren abschnittsweise (Valhalla)"); return "–"; }
  const order = ["Asphalt", "Schotter fest", "Schotter", "Erde", "Pfad", "unbefahrbar"], col = { "Asphalt": "#607d8b", "Schotter fest": SURF_COL.compacted, "Schotter": SURF_COL.gravel, "Erde": SURF_COL.dirt, "Pfad": SURF_COL.path, "unbefahrbar": SURF_COL.impassable };
  return openMenu(`Belag · ${de(st.known)} von ${de(st.total)} km bekannt`, order.filter((c) => st.km[c]).map((c) => ({ icon: Math.round(st.km[c] / st.known * 100) + "%", color: col[c], label: c, sub: `${de(st.km[c], 1)} km`, fn: () => { closeMenu(); return c; } })));
}
function attrAt(d) { if (ATTR.route !== R || S.off > 300) return null; for (const g of ATTR.segs) if (d >= g.d0 && d < g.d1) return g; return null; }
const limitNow = () => { const g = S.dist != null ? attrAt(S.dist) : null; return g && g.lim ? g.lim : offLimit(); };   // ohne Route/offline: Offline-Speicher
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
  if (ACC.route === R && !ACC.offline) return;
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
  ACC.offline = !!j.offline; ACC.err = j.offline ? 2 : 0; ACC.route = R;   // Offline-Ergebnis: in 10 min online nachprüfen
  const items = [];
  const part = (j.items || []).find((it) => it.partial); if (part) console.log(`Fahrverbote: ${part.partial} Abschnitt(e) nicht abrufbar`);
  const obst = [];
  for (const it of (j.items || []).filter((x) => !x.partial)) { const [x, y] = toXY(it.lat, it.lon); const n = routeNearestLoc(x, y); if (n.off < (it.kind ? 30 : 80)) (it.kind ? obst : items).push({ ...it, d: n.d, x, y }); }
  ACC.obst = obst.sort((a, b) => a.d - b.d);   // Furten / Sperren einzeln (nicht zusammengefasst)
  const nf = obst.filter((o) => o.kind === "ford").length, nb = obst.length - nf;
  if (obst.length) setTimeout(() => toast(`Auf der Route laut OSM: ${nf ? nf + " Furt" + (nf > 1 ? "en" : "") : ""}${nf && nb ? " · " : ""}${nb ? nb + " Tor/Schranke/Sperre" + (nb > 1 ? "n" : "") : ""}`), 3500);
  items.sort((a, b) => a.d - b.d);
  // benachbarte Wegstücke zu Abschnitten zusammenfassen
  const merged = []; for (const it of items) { const l = merged[merged.length - 1]; if (l && it.d - l.d1 < 400) { l.d1 = it.d; l.n++; } else merged.push({ ...it, d0: it.d, d1: it.d, n: 1 }); }
  ACC.items = merged;
  console.log(`Fahrverbote entlang ${R.name}: ${items.length} Wege → ${merged.length} Abschnitte`);
  if (merged.length) toast(`Achtung: ${merged.length} Abschnitt${merged.length > 1 ? "e" : ""} mit Fahrverbot laut OSM auf dieser Route`);
}
const BARNAME = { gate: "Tor", lift_gate: "Schranke", swing_gate: "Schwenktor", chain: "Kette", bollard: "Poller", block: "Sperrblock", kissing_gate: "Durchgangstor", cattle_grid: "Weiderost" };
function obstacleAhead() {
  if (ACC.route !== R || !ACC.obst || S.dist == null || S.off > 300) return null;
  for (const o of ACC.obst) if (o.d > S.dist - 20) return { o, ds: Math.max(0, o.d - S.dist) };
  return null;
}
function accessAhead() {
  if (ACC.route !== R || S.dist == null || S.off > 300) return null;
  for (const a of ACC.items) if (a.d1 > S.dist - 50) return { a, ds: Math.max(0, a.d0 - S.dist) };
  return null;
}

// ---- Zurück zum Track: Route zum nächsten Trackpunkt vor mir, danach geht es auf der GPX-Route weiter
// Zurück zum Track – mit Wahl des Einstiegs (wie bei Kurviger/OsmAnd): voraus, kürzester Weg oder Abschnitt überspringen
function backToTrack(mode = "ahead", skipM = 0) {
  if (!R || NAV) return "–";
  if (!P0 || !gpsLive()) { toast("Noch keine GPS-Position"); return "kein GPS"; }
  const near = routeNearestLoc(S.x, S.y);
  let dT;
  if (mode === "nearest") dT = clamp(near.d, 0, R.L);                                      // kürzeste Anfahrt, egal wo auf dem Track
  else dT = clamp(Math.max(near.d, S.lastOnD || 0) + 200 + skipM, 0, R.L);                  // in Fahrtrichtung, optional Stück überspringen
  const q = routeAt(dT), [lat, lon] = toLL(q.x, q.y);
  return startNav({ name: "Zurück zum Track", sub: `${R.name} · km ${de(dT / 1000, 1)}`, lat, lon, track: true });
}
function openBackMenu(parent) {
  if (!R) return "–";
  const near = routeNearestLoc(S.x, S.y), ahead = Math.max(near.d, S.lastOnD || 0);
  return openMenu("Zurück zum Track", [
    { icon: "↩", color: "#00897b", label: "Voraus wieder einsteigen", sub: `bei km ${de((ahead + 200) / 1000, 1)} · in Fahrtrichtung`, fn: () => { closeMenu(); return backToTrack("ahead"); } },
    { icon: "⤓", color: "#1474ff", label: "Kürzester Weg zum Track", sub: `nächster Punkt bei km ${de(near.d / 1000, 1)}`, fn: () => { closeMenu(); return backToTrack("nearest"); } },
    { icon: "⤼", color: "#7b3fe4", label: "5 km überspringen", sub: `Einstieg bei km ${de(Math.min(R.L, ahead + 5200) / 1000, 1)}`, fn: () => { closeMenu(); return backToTrack("ahead", 5000); } },
    { icon: "⤼", color: "#7b3fe4", label: "20 km überspringen", sub: `Einstieg bei km ${de(Math.min(R.L, ahead + 20200) / 1000, 1)}`, fn: () => { closeMenu(); return backToTrack("ahead", 20000); } },
  ], parent);
}

// ---- TracBack: die heute gefahrene Spur umgedreht als Route laden (zurück zum Start auf demselben Weg – wie Garmin TracBack)
function tracBackPts() {
  const a = S.recording && S.track && S.track.length > 5 ? S.track.map((p) => [p.lat, p.lon]) : RIDE && RIDE.pts && RIDE.pts.length > 5 ? RIDE.pts : null;
  return a ? a.slice().reverse() : null;
}
function tracBack() {
  const pts = tracBackPts();
  if (!pts) { toast("Noch keine gefahrene Spur (Fahrtenbuch oder Aufnahme)"); return "keine Spur"; }
  let km = 0; for (let i = 1; i < pts.length; i++) km += distLL(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) / 1000;
  const name = "TracBack " + new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="T7Nav" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${esc(name)}</name><trkseg>\n${pts.map((p) => `<trkpt lat="${(+p[0]).toFixed(6)}" lon="${(+p[1]).toFixed(6)}"/>`).join("\n")}\n</trkseg></trk>\n</gpx>`;
  if (NATIVE && !WEB) call("loadGpxText", "TracBack_" + new Date().toTimeString().slice(0, 5).replace(":", "-") + ".gpx", xml);
  else T7.setRoute({ pts, name });
  toast(`TracBack: ${de(km, 1)} km zurück zum Start`); say("Track zurück wird geladen", 1);
  return "TracBack";
}

// ---- Rundtour-Generator: 3 Rundkurse in verschiedene Richtungen (Kreis durch den Startpunkt, 4 Stützpunkte, Profil kurvig)
const ROUND = { pending: {}, vars: [], hours: 0, start: null, left: 0 };
function llMove(lat, lon, bearingDeg, km) { const b = bearingDeg * RAD; return [lat + km / 111.32 * Math.cos(b), lon + km / (111.32 * Math.cos(lat * RAD)) * Math.sin(b)]; }
function roundTrip(hours) {
  const p = posLL(); if (!p) { toast("Noch keine GPS-Position"); return "kein GPS"; }
  if (!NATIVE) { toast("Routing nur in der Android-App"); return "–"; }
  const km = hours * 45, r = km / (2 * Math.PI * 1.6);   // ~45 km/h kurvig, Straßen ~60 % länger als der Kreis (gemessen)
  const base = Math.random() * 360;
  Object.assign(ROUND, { pending: {}, vars: [], hours, start: p, left: 3, q: [] });
  for (let k = 0; k < 3; k++) {
    roundRequest(k, base + k * 120, r, 0);
  }
  toast(`Berechne 3 Rundtouren à ca. ${de(hours * 45)} km …`);
  return "Rundtouren";
}
function roundRequest(k, b, r, tries) {
  const p = ROUND.start, c = llMove(p[0], p[1], b, r);
  const pts = [1, 2, 3, 4].map((i) => { const q = llMove(c[0], c[1], b + 180 + i * 72, r); return { name: "Stützpunkt " + i, lat: q[0], lon: q[1] }; });
  (ROUND.q = ROUND.q || []).unshift({ k, b, r, pts, tries, p }); roundPump();   // Warteschlange: Valhalla (FOSSGIS) nie mit mehreren Anfragen gleichzeitig belasten
}
function roundPump() {
  if (Object.keys(ROUND.pending).length || !ROUND.q || !ROUND.q.length) return;
  const x = ROUND.q.pop(), seq = ++navSeq; ROUND.pending[seq] = x;
  call("route", JSON.stringify({ seq, fromLat: x.p[0], fromLon: x.p[1], toLat: x.p[0], toLon: x.p[1], profile: "kurvig", via: x.pts.map((v) => ({ lat: v.lat, lon: v.lon })) }));
}
function onRound(j) {
  const pd = ROUND.pending[j.seq]; delete ROUND.pending[j.seq]; ROUND.left--;
  if (!j.error && j.pts && j.pts.length > 1) {
    // Selbstkalibrierung: Fahrzeit weicht >25 % vom Wunsch ab → einmal (max. zweimal) mit skaliertem Radius neu rechnen
    const ratio = j.km / (ROUND.hours * 45);   // Ziel nach Strecke (≈45 km/h auf kurvigen Straßen); Valhallas Zeitschätzung ist für Motorräder sehr vorsichtig
    if ((ratio > 1.25 || ratio < 0.75) && pd.tries < 2) { ROUND.left++; roundRequest(pd.k, pd.b, pd.r / Math.max(.3, Math.min(3, ratio)), pd.tries + 1); return; }
    ROUND.vars.push({ ...pd, km: j.km, min: j.min });
  }
  if (ROUND.left > 0) { roundPump(); return; }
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
  return openMenu("Zwischenziele", NAV.vias.map((v, i) => ({ icon: String(i + 1), color: "#1e88e5", label: v.name, sub: (v.d != null && S.dist != null ? fmtDist(Math.max(0, v.d - S.dist)) + " · " : "") + "OK = entfernen", fn: () => { closeMenu(); return removeVia(i); } })), parent);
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
  // Neuberechnung frühestens alle 45 s (Valhalla schonen)
  if (NAV.offSince && now() - NAV.offSince > 6000 && !NAV.pending && now() - NAV.tReq > 45000) { NAV.offSince = 0; startNav(NAV.dest, NAV.profile, true); }
}

// ---- Suche
function openSearch(q) {
  UI.search = { q: q || "", sel: 0, online: [], seq: 0, busy: false, err: "" };
  const el = $("search"); el.hidden = false;
  el.innerHTML = `<div class="mbox"><div class="sq"><input id="sqIn" type="search" enterkeyhint="search" autocomplete="off" placeholder="Ort, Adresse, POI oder 48.12, 8.34"><button id="sqX">✕</button></div><div class="mlist" id="sqList"></div><div class="mfoot">Tippen oder ▲/▼ · OK wählen · ✕ schließen · lange auf die Karte drücken setzt ein Ziel</div></div>`;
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
    <div class="pc-b"><button id="dcGo" class="pc-go">OK · Route berechnen</button>${NAV ? `<button id="dcVia">Als Zwischenziel</button>` : ""}<button id="dcClose">Rot · Abbrechen</button></div>`;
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
mw.addEventListener("wheel", (e) => { e.preventDefault(); UI.zoom = clamp(UI.zoom - Math.sign(e.deltaY), 3, 18); }, { passive: false });
$("mbPlus").onclick = () => { UI.zoom = clamp(UI.zoom + 1, 3, 18); };
$("mbMinus").onclick = () => { UI.zoom = clamp(UI.zoom - 1, 3, 18); };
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
    if (!SAVE.demo) rpmSmooth(dt);
    smoothView(dt);
    if (t - tTick > 120) { tTick = t; tick(); }
    if (t - tLive > 250) { tLive = t; liveChecks(); }
    if (t - tWarn > 600) { tWarn = t; computeWarnings(); }
    if (t - tStats > 800) { tStats = t; drawStats(); }
    // Karte ~20 Bilder/s (beim Verschieben flüssig), Minikarten ~10/s: schont Akku und Tablet in der Sonne
    // große Karte ~30 Bilder/s (beim Ziehen volle Rate) – halbiert die Rechenlast gegenüber jedem Bild
    const mapIdle = !drag && !SAVE.demo && !(dispSpeed().v > 1) && !S.free;   // im Stand reichen 4 Bilder/s – spart Akku
    if (UI.page === "karte" && (drag || t - tMap >= (mapIdle ? 250 : 31))) { tMap = t; drawMap($("mapC"), { zoom: UI.zoom, mode: UI.mapMode }); }
    const miniN = mapIdle ? 15 : 2;   // Minikarten im Stand nur 4 Bilder/s statt 30
    if (UI.page === "home" && UI.home !== 1 && O.homeSide && frameN % miniN === 0) drawMap($("homeMini"), { zoom: UI.miniZoom, mode: "follow", mini: true });
    if (UI.page === "home" && UI.home === 1 && O.homeDesign !== "klassik") { if (frameN % miniN === 0) drawMap($("ckMap"), { zoom: UI.miniZoom, mode: "follow", mini: true }); else if (O.homeDesign === "race") drawRaceBar(); else drawGauge2(); if (frameN % 20 === 0) renderCkPois(); }
    if (UI.page === "gadgets" && frameN % 3 === 0) renderGadgets();
    if (frameN % 30 === 0) { const me = $("mbEnd"); if (me.hidden === !!R) me.hidden = !R; }
    if (frameN % 30 === 0) { const mb = $("mbPois"); if (mb.hidden === !!R) mb.hidden = !R; if (RP.open && frameN % 60 === 0) renderRoutePois(true); }
    if (UI.page === "road" && frameN % (mapIdle ? 15 : 3) === 0) drawMap($("rbMini"), { zoom: 15, mode: "follow", mini: true });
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

// ---------------------------------------------------------------- Modul 34-gadgets.js
// ============================================================  Gadgets – Gerüst
// Jede Kachel ist ein Eintrag in GADGETS (Titel, Beschreibung, Anzeige, Aktionen). Welche Kacheln sichtbar sind,
// wählt der Fahrer selbst (gespeichert in t7gad). Die Seite zeigt 6 Kacheln je Blatt; ▲/▼ blättert durch alle.
const GADGETS = {};
const GADGET_ORDER = [];
function gadget(id, def) { GADGETS[id] = Object.assign({ id, desc: "", okLabel: "Aktion", longLabel: "Zurücksetzen" }, def); GADGET_ORDER.push(id); }
let GD_TILES = [];                                   // sichtbare Kacheln in Reihenfolge (für Lenker und Anzeige)
const GD = { sel: 0 };
const GAD_PAGE = 6;
// gespeichert: {on: [...], known: [...]} – neue Kacheln späterer Versionen erscheinen automatisch, abgewählte bleiben aus
function gadSaveList(on) { store.set("t7gad", { on: on.slice(), known: GADGET_ORDER.slice() }); if (typeof sensUpdate === "function") sensUpdate(); }
function gadLoad() {
  const raw = store.get("t7gad", null);
  if (!raw || !Array.isArray(raw.on)) return GADGET_ORDER.slice();
  const on = GADGET_ORDER.filter((id) => raw.on.includes(id) || !(raw.known || []).includes(id));
  return on.length ? on : GADGET_ORDER.slice(0, 1);
}
const fmtS = (s) => s == null || isNaN(s) ? "–" : de(s, 2) + " s";

// ---- gemeinsame Sensordaten (Beschleunigungssensor des Tablets; Halterung: Bildschirm zum Fahrer)
const SENS = { has: false, ref: null, pitch: 0, roll: 0, lon: 0, lat: 0, gTot: 1, max: { acc: 0, brk: 0, l: 0, r: 0 }, listeners: [] };
function sensOnMotion(e) {
  const a = e.acceleration, ag = e.accelerationIncludingGravity; if (!ag || ag.x == null) return;
  SENS.has = true;
  const grav = [ag.x - (a && a.x != null ? a.x : 0), ag.y - (a && a.y != null ? a.y : 0), ag.z - (a && a.z != null ? a.z : 0)];
  if (!SENS.ref) SENS.ref = grav.slice();
  const ang = (u, v) => Math.atan2(u, v) / RAD;
  SENS.pitch += ((ang(grav[2], grav[1]) - ang(SENS.ref[2], SENS.ref[1])) - SENS.pitch) * .1;
  SENS.roll += ((ang(grav[0], grav[1]) - ang(SENS.ref[0], SENS.ref[1])) - SENS.roll) * .1;
  SENS.gTot = Math.hypot(ag.x, ag.y, ag.z) / 9.81;
  if (a && a.x != null) {
    const lon = -a.z / 9.81, lat = a.x / 9.81;
    SENS.lon += (lon - SENS.lon) * .15; SENS.lat += (lat - SENS.lat) * .15;
    const m = SENS.max; if (SENS.lon > m.acc) m.acc = SENS.lon; if (-SENS.lon > m.brk) m.brk = -SENS.lon; if (SENS.lat > m.r) m.r = SENS.lat; if (-SENS.lat > m.l) m.l = -SENS.lat;
  }
  for (const f of SENS.listeners) { try { f(e, a, ag); } catch (err) { console.error(err); } }
}
// Sensor nur abonnieren, wenn eine Kachel ihn braucht (spart Akku – das Tablet liefert sonst dauernd 50 Werte/s)
const SENS_TILES = ["gmeter", "slope", "rut", "air", "wheelie"];
let sensOn = false;
function sensUpdate() {
  const need = gadLoad().some((id) => SENS_TILES.includes(id));
  if (need && !sensOn) window.addEventListener("devicemotion", sensOnMotion);
  else if (!need && sensOn) { window.removeEventListener("devicemotion", sensOnMotion); SENS.has = false; }
  sensOn = need;
}
function sensZero() { SENS.ref = null; SENS.pitch = 0; SENS.roll = 0; SENS.max = { acc: 0, brk: 0, l: 0, r: 0 }; toast("Sensor genullt – Motorrad gerade hinstellen"); return "genullt"; }

// ---- Takt: jede Kachel darf eine tick(dt)-Funktion haben (läuft immer, auch wenn die Seite nicht sichtbar ist)
function gadgetsTick(dt) { for (const id of GADGET_ORDER) { const g = GADGETS[id]; if (g.tick) try { g.tick(dt); } catch (e) { console.error(id, e); } } }

// ---- Anzeige: schlicht – kleine Überschrift, große Zahl, eine Zeile darunter
function renderGadgets() {
  if (UI.page !== "gadgets") return;
  GD_TILES = gadLoad();
  GD.sel = clamp(GD.sel, 0, GD_TILES.length - 1);
  const pages = Math.ceil(GD_TILES.length / GAD_PAGE), page = Math.floor(GD.sel / GAD_PAGE);
  const bar = `<div class="gdots">${pages > 1 ? Array.from({ length: pages }, (_, i) => `<i class="${i === page ? "on" : ""}" data-p="${i}"></i>`).join("") : ""}</div><button id="gadPick">Kacheln</button>`;
  if (bar !== GD.bar) { GD.bar = bar; $("gadBar").innerHTML = bar; }
  const ids = GD_TILES.slice(page * GAD_PAGE, page * GAD_PAGE + GAD_PAGE);
  const html = ids.map((id) => {
    const g = GADGETS[id]; let v = {}; try { v = g.render() || {}; } catch (e) { v = { big: "!", sub: e.message }; }
    return `<div class="gad${GD_TILES[GD.sel] === id ? " sel" : ""}${v.cls ? " " + v.cls : ""}" data-g="${id}"><div class="glbl">${esc(g.title)}</div>
      ${v.canvas ? `<div class="gcv"><canvas id="gc_${id}"></canvas></div>` : `<div class="gval num">${v.big ?? "–"}${v.unit ? `<span class="unit">${v.unit}</span>` : ""}</div>`}
      <div class="gsub">${v.sub ?? ""}</div>${v.small ? `<div class="gsmall">${v.small}</div>` : ""}</div>`;
  }).join("");
  if (html !== GD.html) {   // DOM nur bei Änderung neu aufbauen (vorher 20×/s)
    GD.html = html; $("gadGrid").innerHTML = html;
    $("gadGrid").querySelectorAll(".gad").forEach((n) => n.onclick = () => { GD.sel = GD_TILES.indexOf(n.dataset.g); gadOk(); });
  }
  $("gadBar").querySelectorAll(".gdots i").forEach((n) => n.onclick = () => { GD.sel = +n.dataset.p * GAD_PAGE; renderGadgets(); });
  $("gadPick").onclick = () => openGadPicker();
  for (const id of ids) { const g = GADGETS[id]; if (g.draw) { const c = $("gc_" + id); if (c) try { g.draw(c); } catch (e) { console.error(e); } } }
}
const gadCur = () => GADGETS[GD_TILES[GD.sel]];
function gadOk() { const g = gadCur(); return g && g.ok ? g.ok() : "–"; }
function gadLong() { const g = gadCur(); return g && g.long ? g.long() : "–"; }
function gadMove(d) { GD_TILES = gadLoad(); GD.sel = (GD.sel + d + GD_TILES.length) % GD_TILES.length; renderGadgets(); return gadCur().title; }

// ---- Kachel-Auswahl
function openGadPicker() {
  let on = gadLoad();
  return openSheet({ title: "Kacheln auswählen", sub: () => `${on.length} von ${GADGET_ORDER.length} sichtbar · antippen zum An-/Abwählen`,
    count: () => GADGET_ORDER.length, okLabel: "An/Aus",
    ok: (i) => { const id = GADGET_ORDER[i]; on = on.includes(id) ? on.filter((x) => x !== id) : GADGET_ORDER.filter((x) => on.includes(x) || x === id); if (!on.length) on = [id]; gadSaveList(on); renderSheet(); return GADGETS[id].title; },
    buttons: [{ t: "Alle", fn: () => { on = GADGET_ORDER.slice(); gadSaveList(on); renderSheet(); } }],
    body: (sel) => GADGET_ORDER.map((id, i) => { const g = GADGETS[id], o = on.includes(id);
      return `<div class="shrow${i === sel ? " sel" : ""}" data-row="${i}"><div class="mt-t"><b>${esc(g.title)}</b><small>${esc(g.desc)}</small></div><i class="gsw${o ? " on" : ""}"></i></div>`; }).join(""),
    onClose: () => { GD.sel = 0; renderGadgets(); },
    foot: "▲/▼ wählen · OK an/aus · ✕ fertig" });
}

// ============================================================  Kacheln
// ---- 0–100 km/h (Standard: GPS-Tempo mit den Zeitstempeln der GPS-Messungen; OBD wählbar)
const PERF = Object.assign({ best: {}, hist: [] }, store.get("t7perf", {}));
const RUN = { state: "aus", t0: 0, split50: 0, lastV: null, lastT: 0, lastId: null, done: null, src: store.get("t7perfsrc", "GPS") };
function perfSample() {   // liefert {v, t} nur bei NEUEN Messwerten der gewählten Quelle
  if (RUN.src === "OBD" && obdLive() && !isNaN(S.obd.speed)) { const t = S.obd.t; if (t === RUN.lastId) return null; RUN.lastId = t; return { v: S.obd.speed, t }; }
  if (SAVE.demo) { const v = dispSpeed().v; if (isNaN(v)) return null; return { v, t: now() }; }   // Demo: simuliertes Tempo
  if (!gpsLive() || isNaN(S.gps.spd)) return null;
  if (S.gps.id === RUN.lastId) return null; RUN.lastId = S.gps.id; return { v: S.gps.spd, t: S.gps.tFix || now() };
}
function perfSave(kind, s, extra) {
  if (!(s > 0.5 && s < 60)) return;
  PERF.hist.unshift(Object.assign({ kind, s: +s.toFixed(2), t: Date.now() }, extra || {})); PERF.hist = PERF.hist.slice(0, 30);
  if (!PERF.best[kind] || s < PERF.best[kind].s) { PERF.best[kind] = { s: +s.toFixed(2), t: Date.now() }; toast(`Neue Bestzeit ${kind}: ${fmtS(s)}`); }
  store.set("t7perf", PERF);
}
function openPerfHistory() {
  const items = PERF.hist.filter((h) => h.kind === "0-100").slice(0, 15).map((h) => ({ icon: "⏱", color: "#1474ff", label: `0–100: ${fmtS(h.s)}`, sub: `${new Date(h.t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}${h["0-50"] ? " · 0–50 " + fmtS(h["0-50"]) : ""} · ${h.src || "?"}`, fn: () => closeMenu() }));
  items.push({ icon: "⇄", color: "#455a64", label: `Quelle: ${RUN.src}`, sub: RUN.src === "GPS" ? "GPS misst echtes Tempo (empfohlen) · antippen für OBD" : "OBD = Tachowert · antippen für GPS", fn: () => { RUN.src = RUN.src === "GPS" ? "OBD" : "GPS"; store.set("t7perfsrc", RUN.src); closeMenu(); toast("0–100-Quelle: " + RUN.src); return RUN.src; } });
  items.push({ icon: "✕", color: "#c62828", label: "Messungen löschen", sub: "Bestzeit und Verlauf", fn: () => { PERF.best = {}; PERF.hist = []; store.set("t7perf", PERF); closeMenu(); toast("Messungen gelöscht"); return "gelöscht"; } });
  return openMenu(`0–100 · ${PERF.hist.filter((h) => h.kind === "0-100").length} Messungen`, items);
}
gadget("perf", { title: "0–100 km/h", desc: "Beschleunigung messen (GPS), Bestzeit, Verlauf", okLabel: "Scharf schalten", longLabel: "Verlauf & Quelle",
  tick() {
    const m = perfSample(); if (!m) return;
    const r = RUN, cross = (a, b, ta, tb, x) => b === a ? tb : ta + (tb - ta) * (x - a) / (b - a);
    if (r.lastV != null) {
      if (r.state === "bereit" && r.lastV < 3 && m.v >= 3) { r.state = "läuft"; r.t0 = cross(r.lastV, m.v, r.lastT, m.t, 1); r.split50 = 0; say("Los", 2); }
      if (r.state === "läuft") {
        if (!r.split50 && r.lastV < 50 && m.v >= 50) r.split50 = cross(r.lastV, m.v, r.lastT, m.t, 50) - r.t0;
        if (r.lastV < 100 && m.v >= 100) { const total = (cross(r.lastV, m.v, r.lastT, m.t, 100) - r.t0) / 1000; perfSave("0-100", total, { "0-50": r.split50 / 1000, src: r.src }); r.done = { total, s50: r.split50 / 1000 }; r.state = "bereit"; say(`Null auf hundert in ${de(total, 1)} Sekunden`, 2); }
        else if (m.v < r.lastV - 8 || m.t - r.t0 > 30000) { r.state = "bereit"; toast("0–100 abgebrochen"); }
      }
    }
    r.lastV = m.v; r.lastT = m.t;
  },
  render() {
    const r = RUN, live = r.state === "läuft" ? (now() - r.t0) / 1000 : r.done ? r.done.total : null;
    return { big: live == null ? "–" : de(live, live < 10 ? 2 : 1), unit: "s", cls: r.state === "läuft" ? "live" : r.state === "bereit" ? "armed" : "",
      sub: r.state === "aus" ? "OK: scharf schalten" : r.state === "bereit" ? "bereit – losfahren" : "läuft",
      small: `0–50 ${r.done ? fmtS(r.done.s50) : "–"} · Best ${PERF.best["0-100"] ? fmtS(PERF.best["0-100"].s) : "–"} · ${r.src}` };
  },
  ok() { const r = RUN; if (r.state === "aus") { if (dispSpeed().v >= 3) { toast("Für 0–100 erst anhalten"); return "anhalten"; } r.state = "bereit"; r.done = null; say("Bereit. Losfahren startet die Messung.", 2); return "bereit"; } r.state = "aus"; return "aus"; },
  long: openPerfHistory,
});

// ---- Sonne & Wetter
gadget("sun", { title: "Sonne & Wetter", desc: "Wie lange es noch hell ist, Temperatur, Regen in den nächsten Stunden", okLabel: "Sonnenuntergang ansagen",
  render() {
    const s = sunNow(), n = new Date(), soon = wxSoon(), cur = WX.data && WX.data.current;
    let big = "–", sub = "Position unbekannt", cls = "";
    if (s) { const toSet = (s.set - n) / 60000, toRise = (s.rise - n) / 60000;
      if (toSet > 0 && toRise < 0) { big = `${Math.floor(toSet / 60)}:${String(Math.floor(toSet % 60)).padStart(2, "0")}`; sub = `hell bis ${s.set.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`; if (toSet < 60) cls = "warn"; }
      else { big = "dunkel"; sub = `hell ab ${s.rise.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`; } }
    const dp = daylightPlan(); if (dp && big !== "dunkel") sub += dp.dark > 0 ? ` · Ziel ${hhmm(dp.eta)} – ${Math.round(dp.dark)} min dunkel` : ` · Ziel ${hhmm(dp.eta)} noch hell`;
    return { big, unit: /:/.test(big) ? "h" : "", sub, cls, small: `${cur ? `${de(cur.temperature_2m)} °C` : "–"} · ${soon ? `Regen ab ${new Date(soon.t * 1000).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}` : WX.data ? "kein Regen in 3 h" : "Wetter lädt"}` };
  },
  ok() { const s = sunNow(); const t = s ? `Sonnenuntergang um ${s.set.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}` : "Position unbekannt"; say(t, 1); toast(t); return "Sonne"; },
});

// ---- G-Meter
gadget("gmeter", { title: "G-Meter", desc: "Längs- und Querbeschleunigung mit Höchstwerten", okLabel: "Nullen", longLabel: "Nullen",
  render() { return { canvas: true, sub: SENS.has ? `Beschl. ${de(SENS.max.acc, 2)} g · Bremsen ${de(SENS.max.brk, 2)} g` : "kein Bewegungssensor" }; },
  draw(c) {
    const { g, w, h } = ctx2(c), T = TC, s = Math.min(w, h) / 2 - 4, cx = w / 2, cy = h / 2;
    g.strokeStyle = T.line; g.lineWidth = 1; for (const k of [.5, 1]) { g.beginPath(); g.arc(cx, cy, s * k, 0, 7); g.stroke(); }
    g.beginPath(); g.moveTo(cx - s, cy); g.lineTo(cx + s, cy); g.moveTo(cx, cy - s); g.lineTo(cx, cy + s); g.stroke();
    g.fillStyle = T.acc; g.beginPath(); g.arc(cx + clamp(SENS.lat, -1, 1) * s, cy - clamp(SENS.lon, -1, 1) * s, 6, 0, 7); g.fill();
  },
  ok: sensZero, long: sensZero,
});

// ---- Steigung & Neigung
gadget("slope", { title: "Steigung", desc: "Steigung in % und Seitenneigung (im Stand nullen)", okLabel: "Nullen", longLabel: "Nullen",
  render() { return SENS.has ? { big: Math.round(Math.tan(SENS.pitch * RAD) * 100), unit: "%", sub: `${de(SENS.pitch, 0)}° · seitlich ${de(SENS.roll, 0)}°` } : { big: "–", sub: "kein Bewegungssensor" }; },
  ok: sensZero, long: sensZero,
});

// ---- Stoppuhr
const WATCH = { on: false, t0: 0, acc: 0, laps: [] };
const watchMs = () => WATCH.acc + (WATCH.on ? now() - WATCH.t0 : 0);
const fmtWatch = (ms) => { const s = ms / 1000, m = Math.floor(s / 60); return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")},${Math.floor((s * 10) % 10)}`; };
function watchLap() { if (!WATCH.on) return "–"; const ms = watchMs(), prev = WATCH.laps.length ? WATCH.laps[0].at : 0; WATCH.laps.unshift({ at: ms, lap: ms - prev }); WATCH.laps = WATCH.laps.slice(0, 6); say(`Runde ${WATCH.laps.length}: ${fmtWatch(ms - prev)}`, 1); return "Runde"; }
gadget("watch", { title: "Stoppuhr", desc: "Start/Stopp, Runden mit der ⚑", okLabel: "Start/Stopp", longLabel: "Auf null",
  render() { return { big: fmtWatch(watchMs()), sub: WATCH.laps.length ? `Runde ${WATCH.laps.length}: ${fmtWatch(WATCH.laps[0].lap)}` : "OK Start/Stopp · ⚑ Runde", cls: WATCH.on ? "live" : "" }; },
  ok() { if (WATCH.on) { WATCH.acc += now() - WATCH.t0; WATCH.on = false; return "Stopp"; } WATCH.t0 = now(); WATCH.on = true; return "Start"; },
  long() { Object.assign(WATCH, { on: false, t0: 0, acc: 0, laps: [] }); return "Stoppuhr null"; },
});

// ---- Diese Fahrt
// ---- Ghost Rider: Zeit je 100 m entlang der Route; die beste Fahrt fährt als Geist mit (Δ in Sekunden, Punkt auf der Karte)
const GHOST = Object.assign({ best: {} }, store.get("t7ghost", {}));
const GH = { key: null, t0: 0, marks: [], last: -1, startIdx: 0, done: false };
const ghostKey = () => R ? R.name + "|" + Math.round(R.L / 100) : null;
function ghostBest() { const k = ghostKey(); return k ? GHOST.best[k] : null; }
function ghostTimeAt(b, d) {   // Zeit der Bestfahrt an Routenstelle d (linear zwischen den 100-m-Marken)
  const i = Math.floor(d / 100), f = d / 100 - i, a = b.marks[i], c = b.marks[i + 1];
  if (a == null) return null; return c == null ? a : a + (c - a) * f;
}
function ghostDistAt(b, t) {   // wo der Geist nach t Sekunden ist
  const m = b.marks; let i = 0; while (i < m.length - 1 && m[i + 1] != null && m[i + 1] <= t) i++;
  if (m[i + 1] == null) return i * 100; return (i + (t - m[i]) / Math.max(m[i + 1] - m[i], .01)) * 100;
}
function ghostTick() {
  const k = ghostKey();
  if (k !== GH.key) Object.assign(GH, { key: k, t0: 0, marks: [], last: -1, done: false });
  if (!k || S.dist == null || S.off > 150 || GH.done) return;
  const idx = Math.floor(S.dist / 100), t = now() / 1000;
  if (GH.last < 0) { if (idx > 2) return; GH.t0 = t - idx * 0; GH.last = idx; GH.startIdx = idx; for (let i = 0; i <= idx; i++) GH.marks[i] = 0; return; }   // nur ab dem Routenanfang (≤ 300 m) – sonst ist der Vergleich unfair
  if (idx <= GH.last) return;
  if (idx - GH.last > 20) { GH.done = true; return; }   // Sprung (> 2 km): abgekürzt oder neu positioniert → diese Fahrt zählt nicht
  const el = t - GH.t0, prevT = GH.marks[GH.last];
  for (let i = GH.last + 1; i <= idx; i++) GH.marks[i] = prevT + (el - prevT) * (i - GH.last) / (idx - GH.last);
  GH.last = idx;
  const endIdx = Math.floor(R.L / 100);
  if (idx >= endIdx - 1) {   // Ziel erreicht
    GH.done = true; const b = ghostBest(), total = el;
    if (!b || total < b.total) {
      GHOST.best[k] = { marks: GH.marks.map((x) => +x.toFixed(1)), total: +total.toFixed(1), t: Date.now(), name: R.name };
      const keys = Object.keys(GHOST.best).sort((a, c) => GHOST.best[c].t - GHOST.best[a].t); for (const x of keys.slice(20)) delete GHOST.best[x];   // höchstens 20 Strecken
      store.set("t7ghost", GHOST);
      const msg = b ? `Neue Bestzeit: ${fmtWatch(total * 1000)} (${(b.total - total).toFixed(0)} s schneller)` : `Geist gespeichert: ${fmtWatch(total * 1000)}`; toast(msg); say(msg, 1);
    } else toast(`Ziel: ${fmtWatch(total * 1000)} · Bestzeit bleibt ${fmtWatch(b.total * 1000)}`);
  }
}
function ghostDelta() {   // + = langsamer als der Geist
  const b = ghostBest(); if (!b || GH.last < 0 || S.dist == null || GH.done) return null;
  const tb = ghostTimeAt(b, S.dist); if (tb == null) return null;
  return (now() / 1000 - GH.t0) - tb;
}
function ghostPos() { const b = ghostBest(); if (!b || GH.last < 0 || GH.done) return null; return routeAt(ghostDistAt(b, now() / 1000 - GH.t0)); }
gadget("ghost", { title: "Ghost Rider", desc: "Gegen deine beste Fahrt auf dieser Route – Δ in Sekunden, Geist auf der Karte", okLabel: "Bestzeit ansagen", longLabel: "Geist löschen",
  tick: ghostTick,
  render() {
    if (!R) return { big: "–", sub: "Route laden – dann fährt deine Bestzeit als Geist mit" };
    const b = ghostBest(), dl = ghostDelta();
    if (!b) return { big: GH.last >= 0 && !GH.done ? "●" : "–", sub: GH.last >= 0 && !GH.done ? "erste Fahrt – Geist wird aufgezeichnet" : "Start am Routenanfang zeichnet den Geist auf", small: esc(R.name) };
    if (dl == null) return { big: fmtWatch(b.total * 1000), sub: `Bestzeit vom ${new Date(b.t).toLocaleDateString("de-DE")}`, small: GH.done ? "Fahrt beendet" : "Start am Routenanfang" };
    return { big: (dl > 0 ? "+" : "−") + de(Math.abs(dl), 1), unit: "s", cls: dl > 0 ? "gbad" : "ggood", sub: dl > 0 ? "hinter dem Geist" : "vor dem Geist", small: `Bestzeit ${fmtWatch(b.total * 1000)}` };
  },
  ok() { const b = ghostBest(), dl = ghostDelta(); const t = !b ? "Noch keine Bestzeit für diese Route" : dl == null ? `Bestzeit ${fmtWatch(b.total * 1000)}` : `${Math.abs(dl).toFixed(0)} Sekunden ${dl > 0 ? "hinter" : "vor"} dem Geist`; toast(t); say(t, 1); return t; },
  long() { const k = ghostKey(); if (!k || !GHOST.best[k]) { toast("Kein Geist für diese Route"); return "–"; } return confirmAct("Geist löschen?", "Bestzeit dieser Route wird gelöscht", "Ja, löschen", () => { delete GHOST.best[k]; store.set("t7ghost", GHOST); toast("Geist gelöscht"); }); },
});
// ---- Pass-Sammler: OSM-Pässe (mountain_pass) im Umkreis < 100 m werden gesammelt (Name, Höhe, Datum)
let PASSES = store.get("t7passes", []);   // { name, ele, lat, lon, t }
const PASSCHK = { t: 0, last: null };
const passKey = (q) => `${Math.round(q.lat * 2000)}_${Math.round(q.lon * 2000)}`;   // ~50 m Raster: derselbe Pass nur einmal
function passTick() {
  const t = now(); if (t - PASSCHK.t < 1500) return; PASSCHK.t = t;
  const me = posLL(); if (!me) return;
  for (const q of POIS.concat(NEAR)) {
    if (q.cat !== "pass" || q.lat == null) continue;
    if (distLL(me[0], me[1], q.lat, q.lon) > 100) continue;
    const k = passKey(q); if (PASSES.some((p) => passKey(p) === k)) continue;
    const ele = parseInt(String(q.info || "").replace(/\./g, ""), 10);
    const p = { name: q.name || "Pass", ele: isNaN(ele) ? null : ele, lat: +q.lat.toFixed(5), lon: +q.lon.toFixed(5), t: Date.now() };
    PASSES.unshift(p); store.set("t7passes", PASSES); PASSCHK.last = p;
    const msg = `Pass gesammelt: ${p.name}${p.ele ? ", " + de(p.ele) + " Meter" : ""}`; toast("⛰ " + msg); say(msg, 1);
  }
}
function openPassList() {
  const hi = PASSES.reduce((a, p) => p.ele && (!a || p.ele > a.ele) ? p : a, null);
  if (!PASSES.length) { toast("Noch keine Pässe gesammelt – überfahre einen Pass (OSM mountain_pass)"); return "keine Pässe"; }
  return openSheet({ title: `Pass-Sammlung · ${PASSES.length}`, sub: () => hi ? `höchster: ${hi.name} · ${de(hi.ele)} m` : "",
    count: () => PASSES.length, okLabel: "–", ok: () => "–",
    body: (sel) => PASSES.map((p, i) => `<div class="shrow${i === sel ? " sel" : ""}" data-row="${i}"><div class="mt-t"><b>${esc(p.name)}</b><small>${new Date(p.t).toLocaleDateString("de-DE")}</small></div><b class="num">${p.ele ? de(p.ele) + " m" : "–"}</b></div>`).join(""),
    foot: "▲/▼ blättern · ✕ schließen" });
}
gadget("passes", { title: "Pass-Sammler", desc: "Gesammelte Pässe mit Höhe und Datum – automatisch beim Überfahren", okLabel: "Sammlung zeigen", longLabel: "Sammlung zeigen",
  tick: passTick,
  render() {
    const hi = PASSES.reduce((a, p) => p.ele && (!a || p.ele > a.ele) ? p : a, null), last = PASSES[0];
    const ahead = R ? POIS.filter((q) => q.cat === "pass" && q.d != null && S.dist != null && q.d > S.dist).sort((a, b) => a.d - b.d)[0] : null;
    return { big: PASSES.length, unit: PASSES.length === 1 ? "Pass" : "Pässe", sub: ahead ? `nächster: ${esc(ahead.name || "Pass")} in ${fmtDist(ahead.d - S.dist)}` : last ? `zuletzt ${esc(last.name)}` : "Pass überfahren = gesammelt", small: hi ? `höchster ${esc(hi.name)} · ${de(hi.ele)} m` : "" };
  },
  ok: openPassList, long: openPassList,
});
// ---- Neuland: alle gefahrenen ~100-m-Felder („deine Welt“), Anteil neuer Felder heute, Kartenebene
const WORLD = { set: new Set(store.get("t7world", [])), arr: [], day: store.get("t7worldday", { d: "", all: 0, neu: 0 }), daySet: new Set(), t: 0, dirty: 0, layer: store.get("t7worldlayer", false), vis: [], visT: 0, visKey: "" };
const wKey = (lat, lon) => Math.round(lat * 1000) + "_" + Math.round(lon * 700);   // 1/1000° Breite × 1/700° Länge ≈ 110 × 100 m (Mitteleuropa)
for (const k of WORLD.set) { const [a, b] = k.split("_"); WORLD.arr.push([+a, +b]); }
function worldAdd(lat, lon, today) {
  const k = wKey(lat, lon); let neu = false;
  if (!WORLD.set.has(k)) { if (WORLD.set.size >= 250000) return false; WORLD.set.add(k); const [a, b] = k.split("_"); WORLD.arr.push([+a, +b]); WORLD.dirty++; neu = true; }
  if (today && !WORLD.daySet.has(k)) { WORLD.daySet.add(k); WORLD.day.all++; if (neu) WORLD.day.neu++; WORLD.dirty++; }
  return neu;
}
function worldSave() { store.set("t7world", [...WORLD.set]); store.set("t7worldday", WORLD.day); WORLD.dirty = 0; }
function worldTick() {
  const t = now(); if (t - WORLD.t < 1000) return; WORLD.t = t;
  const d = new Date().toDateString(); if (WORLD.day.d !== d) { WORLD.day = { d, all: 0, neu: 0 }; WORLD.daySet.clear(); }
  if (SAVE.demo || !gpsLive() || S.gps.lat == null || (S.gps.acc || 99) > 40 || !(dispSpeed().v > 5)) return;   // nur echte Fahrt mit gutem GPS
  worldAdd(S.gps.lat, S.gps.lon, true);
  if (WORLD.dirty && (t - (WORLD.tSave || 0) > 30000)) { WORLD.tSave = t; worldSave(); }
}
function worldImport() {
  if (!NATIVE) { toast("Geht in der Android-App"); return "–"; }
  RB.seq++; const seq = RB.seq; RB.items = null; call("rideList", seq); toast("Lese Fahrtenbuch …");
  const wait = (n) => setTimeout(() => {
    if (RB.items == null) { if (n < 20) wait(n + 1); else toast("Fahrtenbuch nicht lesbar"); return; }
    let neu = 0, rides = 0;
    for (const it of RB.items) { let r = null; try { r = JSON.parse(call("rideLoad", it.id) || "null"); } catch {} if (!r || !Array.isArray(r.pts)) continue; rides++;
      for (let i = 0; i < r.pts.length; i++) { const [la, lo] = r.pts[i]; if (worldAdd(la, lo, false)) neu++; const nx = r.pts[i + 1]; if (nx) if (worldAdd((la + nx[0]) / 2, (lo + nx[1]) / 2, false)) neu++; } }
    worldSave(); WORLD.visKey = ""; toast(`${rides} Fahrten eingelesen · ${de(neu)} neue Felder · deine Welt: ${de(WORLD.set.size)} Felder`);
  }, 300);
  wait(0); return "Fahrtenbuch einlesen";
}
// sichtbare Felder für die Kartenebene (höchstens einmal je Sekunde neu bestimmt)
function worldVisible(cx, cy, radM) {
  const key = Math.round(cx / 300) + "," + Math.round(cy / 300) + "," + Math.round(radM / 500) + "," + (P0 ? P0.lat.toFixed(4) : "");
  if (key === WORLD.visKey && now() - WORLD.visT < 1500) return WORLD.vis;
  WORLD.visKey = key; WORLD.visT = now();
  const [lat, lon] = toLL(cx, cy), dLa = radM / 111000 * 1000, dLo = radM / (111000 * Math.cos(lat * RAD)) * 700, la0 = lat * 1000, lo0 = lon * 700, out = [];
  for (const [a, b] of WORLD.arr) if (Math.abs(a - la0) < dLa && Math.abs(b - lo0) < dLo) { out.push(toXY(a / 1000, b / 700)); if (out.length > 20000) break; }
  WORLD.vis = out; return out;
}
gadget("world", { title: "Neuland", desc: "Wie viel heute neu war · Kartenebene „deine Welt“ · Fahrtenbuch einlesen", okLabel: "Kartenebene an/aus", longLabel: "Fahrtenbuch einlesen",
  tick: worldTick,
  render() {
    const a = WORLD.day.all, n = WORLD.day.neu, km2 = WORLD.set.size * 0.011;
    return { big: a ? Math.round(n / a * 100) : "–", unit: a ? "% neu" : "", sub: a ? `${de(n)} neue von ${de(a)} Feldern heute` : "noch nichts gefahren heute", small: `deine Welt: ${de(WORLD.set.size)} Felder ≈ ${de(km2, km2 < 10 ? 1 : 0)} km² · Ebene ${WORLD.layer ? "an" : "aus"}` };
  },
  ok() { WORLD.layer = !WORLD.layer; store.set("t7worldlayer", WORLD.layer); const t = "Kartenebene „deine Welt“ " + (WORLD.layer ? "an" : "aus"); toast(t); return t; },
  long: worldImport,
});
// ---- Länder-/Regionen-Sammler: Photon (OSM) Rückwärtssuche, gedrosselt (≥ 3 min und ≥ 3 km Abstand), Länder/Bundesländer/Landkreise
const REG = Object.assign({ c: {}, s: {}, k: {} }, store.get("t7regions", {}));   // c: Länder, s: Bundesländer, k: Landkreise – je { name, t }
const RGQ = { t: -1e9, lat: null, lon: null, busy: false, cur: null };
async function regionCheck(force) {
  const me = posLL(); if (!me || RGQ.busy) return null;
  if (!force && (now() - RGQ.t < 180000 || (RGQ.lat != null && distLL(me[0], me[1], RGQ.lat, RGQ.lon) < 3000))) return null;
  RGQ.busy = true; RGQ.t = now(); RGQ.lat = me[0]; RGQ.lon = me[1];
  const j = await getJson(`https://photon.komoot.io/reverse?lat=${me[0].toFixed(4)}&lon=${me[1].toFixed(4)}&lang=de&limit=1`);
  RGQ.busy = false;
  const p = j && j.features && j.features[0] && j.features[0].properties; if (!p) return null;
  const cur = { c: p.country || "", cc: (p.countrycode || "").toUpperCase(), s: p.state || "", k: p.county || p.district || p.city || "" }; RGQ.cur = cur;
  if (SAVE.demo) return cur;   // Demo: nur anzeigen, nicht sammeln
  const news = [];
  if (cur.cc && RGQ.lastCC && cur.cc !== RGQ.lastCC && COUNTRY[cur.cc]) { say(`Willkommen in ${COUNTRY[cur.cc][0]}`, 1); setTimeout(() => { if (!UI.menu) countryInfo(cur.cc, `Willkommen in ${COUNTRY[cur.cc][0]}`); }, 1500); }   // Grenzübertritt
  RGQ.lastCC = cur.cc;
  if (cur.cc && !REG.c[cur.cc]) { REG.c[cur.cc] = { name: cur.c, t: Date.now() }; news.push(`neues Land: ${cur.c}`); }
  if (cur.s && !REG.s[cur.s]) { REG.s[cur.s] = { name: cur.s, c: cur.cc, t: Date.now() }; news.push(`neue Region: ${cur.s}`); }
  const kk = cur.s + "|" + cur.k;
  if (cur.k && !REG.k[kk]) { REG.k[kk] = { name: cur.k, s: cur.s, t: Date.now() }; news.push(`neuer Kreis: ${cur.k}`); }
  if (news.length) { store.set("t7regions", REG); toast("🗺 " + news.join(" · ")); say(news[0], 1); }
  return cur;
}
function regionTick() { if (!SAVE.demo && gpsLive()) regionCheck(false); }
function openRegionList() {
  const ks = Object.values(REG.k).sort((a, b) => b.t - a.t);
  if (!ks.length && !Object.keys(REG.c).length) { toast("Noch nichts gesammelt – fahr los, Grenzen werden erkannt"); return "leer"; }
  const rows = [...Object.values(REG.c).map((x) => ({ n: x.name, k: "Land", t: x.t })), ...Object.values(REG.s).map((x) => ({ n: x.name, k: "Bundesland / Region", t: x.t })), ...ks.map((x) => ({ n: x.name, k: x.s, t: x.t }))];
  return openSheet({ title: "Länder & Regionen", sub: () => `${Object.keys(REG.c).length} Länder · ${Object.keys(REG.s).length} Regionen · ${ks.length} Kreise`,
    count: () => rows.length, okLabel: "–", ok: () => "–",
    body: (sel) => rows.map((r, i) => `<div class="shrow${i === sel ? " sel" : ""}" data-row="${i}"><div class="mt-t"><b>${esc(r.n)}</b><small>${esc(r.k || "")}</small></div><small>${new Date(r.t).toLocaleDateString("de-DE")}</small></div>`).join(""),
    foot: "▲/▼ blättern · ✕ schließen" });
}
// ---- Länderinfo beim Grenzübertritt (offline, Motorrad; Stand 2026 – ohne Gewähr, vor der Reise prüfen)
// Tempo: innerorts / Landstraße / Autobahn (km/h) · Vignette/Maut fürs Motorrad · Notruf · Licht am Tag
const COUNTRY = {
  DE: ["Deutschland", "50 / 100 / keine Grenze (Richtwert 130)", "keine Vignette", "112 · Polizei 110", "Abblendlicht Pflicht"],
  AT: ["Österreich", "50 / 100 / 130", "Vignette Pflicht (Motorrad-Vignette, auch digital)", "112 · Polizei 133", "Abblendlicht Pflicht"],
  CH: ["Schweiz", "50 / 80 / 120", "Vignette Pflicht (auch Motorrad, Jahresvignette)", "112 · Polizei 117", "Abblendlicht Pflicht"],
  FR: ["Frankreich", "50 / 80 (teils 90) / 130 (bei Regen 110)", "Autobahn-Maut (péage)", "112", "Licht Pflicht · Handschuhe Pflicht · reflektierende Helmaufkleber · Warnweste mitführen"],
  IT: ["Italien", "50 / 90 / 130", "Autobahn-Maut", "112", "Abblendlicht Pflicht"],
  NL: ["Niederlande", "50 / 80 / 100 tagsüber, 130 nachts (Schilder beachten)", "keine Vignette", "112", "Licht empfohlen"],
  BE: ["Belgien", "50 (oft 30) / 70–90 / 120", "keine Vignette", "112", "Abblendlicht Pflicht"],
  LU: ["Luxemburg", "50 / 90 / 130 (Regen 110)", "keine Vignette", "112 · Polizei 113", "Abblendlicht Pflicht"],
  CZ: ["Tschechien", "50 / 90 / 130", "Motorräder vignettenfrei", "112", "Abblendlicht Pflicht"],
  PL: ["Polen", "50 (nachts 60) / 90 / 140", "einige Autobahnen mautpflichtig", "112", "Abblendlicht Pflicht"],
  SI: ["Slowenien", "50 / 90 / 130", "Vignette Pflicht (digitale Motorrad-Vignette)", "112 · Polizei 113", "Abblendlicht Pflicht"],
  HR: ["Kroatien", "50 / 90 / 130", "Autobahn-Maut", "112", "Abblendlicht Pflicht"],
  HU: ["Ungarn", "50 / 90 / 130", "e-Vignette Pflicht (Kategorie Motorrad)", "112", "Abblendlicht Pflicht (außerorts)"],
  DK: ["Dänemark", "50 / 80 / 130", "Brückenmaut (Storebælt, Øresund)", "112", "Abblendlicht Pflicht"],
  ES: ["Spanien", "50 (oft 30) / 90 / 120", "teils Autobahn-Maut", "112", "Abblendlicht Pflicht"],
  PT: ["Portugal", "50 / 90 / 120", "Autobahn-Maut (oft elektronisch)", "112", "Abblendlicht empfohlen"],
};
function countryInfo(cc, title) {
  const c = COUNTRY[cc]; if (!c) { toast(cc ? `Keine Länderinfo für ${cc} hinterlegt` : "Land unbekannt"); return "–"; }
  const rows = [["⏱", "Tempo innerorts / Land / Autobahn", c[1]], ["€", "Vignette / Maut (Motorrad)", c[2]], ["☎", "Notruf", c[3]], ["💡", "Licht & Pflichten", c[4]]];
  return openMenu(title || `Länderinfo ${c[0]}`, rows.map(([i, l, v]) => ({ icon: i, color: "#455a64", label: v, sub: l + " · ohne Gewähr", fn: () => { closeMenu(); return "ok"; } })));
}
gadget("regions", { title: "Länder & Regionen", desc: "Gesammelte Länder, Bundesländer und Landkreise – Meldung bei jeder neuen Region", okLabel: "Wo bin ich?", longLabel: "Länderinfo",
  tick: regionTick,
  render() {
    const nk = Object.keys(REG.k).length, ns = Object.keys(REG.s).length, nc = Object.keys(REG.c).length, c = RGQ.cur;
    return { big: nk, unit: nk === 1 ? "Kreis" : "Kreise", sub: `${nc} ${nc === 1 ? "Land" : "Länder"} · ${ns} ${ns === 1 ? "Region" : "Regionen"}`, small: c ? esc([c.k, c.s, c.cc].filter(Boolean).join(", ")) + (SAVE.demo ? " (Demo)" : "") : "" };
  },
  ok() { toast("Frage Ort ab …"); regionCheck(true).then((c) => { if (!c) { toast("Ort nicht ermittelt (offline?)"); return; } const t = [c.k, c.s, c.c].filter(Boolean).join(", "); toast(t); say(t, 1); }); return "Wo bin ich?"; },
  long: () => RGQ.cur && RGQ.cur.cc ? countryInfo(RGQ.cur.cc) : openRegionList(),
});
// ---- Blendwarnung: tief stehende Sonne (0–25°) genau in Fahrtrichtung – jetzt oder 400 m voraus auf der Route, nur bei klarem Himmel
function sunPos(date, lat, lon) {   // Azimut (° ab Nord, im Uhrzeigersinn) und Höhe (°) – NOAA-Näherung, genau genug für ±1°
  const d = date / 86400000 - 10957.5, g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, ha = ((gmst * 15 + lon) * RAD - ra), la = lat * RAD;
  const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
  return { az: (az / RAD + 360) % 360, el: el / RAD };
}
const hToBrg = (h) => ((h / RAD) + 90 + 360) % 360;   // Kurs aus dem Karten-Winkel (x Ost, y Süd)
const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const GLARE = { t: -1e9, said: -1e9, cur: null };
function glareNow() {
  const me = posLL(); if (!me) return null;
  const sp = sunPos(Date.now(), me[0], me[1]); if (sp.el < 0 || sp.el > 25) return { sun: sp, clear: true, hit: null };
  const c = WX.data && WX.data.current, clear = !c || ((c.cloud_cover == null || c.cloud_cover < 60) && (c.weather_code == null || c.weather_code <= 2));
  const moving = dispSpeed().v > 5, now0 = moving ? hToBrg(V.h) : null;
  let hit = null;
  if (now0 != null && angDiff(now0, sp.az) < 25) hit = { at: 0 };
  else if (R && S.dist != null) { for (const ds of [150, 300, 400]) { const q = routeAt(S.dist + ds); if (q && angDiff(hToBrg(q.h), sp.az) < 25) { hit = { at: ds }; break; } } }
  return { sun: sp, clear, hit: clear ? hit : null };
}
function glareTick() {
  const t = now(); if (t - GLARE.t < 2000) return; GLARE.t = t;
  GLARE.cur = glareNow();
  if (GLARE.cur && GLARE.cur.hit && t - GLARE.said > 600000 && dispSpeed().v > 15) { GLARE.said = t; const m = GLARE.cur.hit.at ? `Blendende Sonne in ${fmtDist(GLARE.cur.hit.at)}` : "Blendende Sonne voraus"; toast("☀ " + m + " – Visier runter"); say(m, 1); }
}
gadget("glare", { title: "Blendwarnung", desc: "Warnt vor tief stehender Sonne in Fahrtrichtung (jetzt oder 400 m voraus)", okLabel: "Sonnenstand ansagen", longLabel: "Sonnenstand ansagen",
  tick: glareTick,
  render() {
    const g = GLARE.cur; if (!g) return { big: "–", sub: "wartet auf Position" };
    const s = g.sun; if (s.el < 0) return { big: "–", sub: "Sonne unter dem Horizont", small: `Höhe ${Math.round(s.el)}°` };
    if (g.hit) return { big: "☀", cls: "gbad", sub: g.hit.at ? `Blendung in ${fmtDist(g.hit.at)}` : "Blendung jetzt", small: `Sonne ${Math.round(s.el)}° hoch · Azimut ${Math.round(s.az)}°` };
    return { big: Math.round(s.el), unit: "°", sub: s.el > 25 ? "Sonne hoch – keine Blendung" : g.clear ? "keine Sonne in Fahrtrichtung" : "bewölkt – keine Blendung", small: `Azimut ${Math.round(s.az)}°` };
  },
  ok() { const g = GLARE.cur || glareNow(); if (!g) return "–"; const t = g.sun.el < 0 ? "Sonne unter dem Horizont" : `Sonne ${Math.round(g.sun.el)} Grad hoch, Richtung ${Math.round(g.sun.az)} Grad`; toast(t); say(t, 1); return t; },
  long() { return GADGETS.glare.ok(); },
});
// ---- Rüttel-Index: Vibrationen am Lenker → Index 0–10, Untergrund-Einstufung, farbige Spur auf der Karte
const RUT = { ema: 1, sq: 0, n: 0, idx: null, avg: [], trk: [], last: null, layer: store.get("t7rutlayer", false), tS: 0, max: 0 };
SENS.listeners.push((e, a, ag) => { const g = SENS.gTot; if (!isFinite(g)) return; if (!isFinite(RUT.ema)) RUT.ema = g; const d = g - RUT.ema; RUT.ema += d * .02; RUT.sq += d * d; RUT.n++; });   // ungültige Sensorwerte ignorieren (sonst bleibt alles NaN)   // Abweichung vom gleitenden Mittel = Erschütterung
const RUT_CLASS = [[2, "glatter Asphalt", "#2ec27e"], [4, "rauer Asphalt / Pflaster", "#9bd23c"], [6, "Schotter", "#f5c211"], [8, "grober Schotter", "#ff8c1a"], [11, "Gelände / Trail", "#e01b24"]];
const rutClass = (i) => RUT_CLASS.find((c) => i < c[0]);
function rutTick() {
  const t = now(); if (t - RUT.tS < 1000) return; RUT.tS = t;
  if (!RUT.n) { RUT.idx = null; return; }
  const rms = Math.sqrt(RUT.sq / RUT.n); RUT.sq = 0; RUT.n = 0; if (!isFinite(rms)) return;
  const v = dispSpeed().v; if (!(v > 8)) { RUT.idx = null; return; }   // im Stand/Schritttempo nichts werten (Motor-Leerlauf)
  const i = clamp(rms * 20, 0, 10);   // 0,5 g Effektivwert = 10
  RUT.idx = RUT.idx == null ? i : RUT.idx + (i - RUT.idx) * .35; RUT.max = Math.max(RUT.max, RUT.idx);
  RUT.avg.push(RUT.idx); if (RUT.avg.length > 600) RUT.avg.shift();
  const me = posLL(); if (!me) return;
  if (!RUT.last || distLL(RUT.last[0], RUT.last[1], me[0], me[1]) > 40) { RUT.last = me; RUT.trk.push([me[0], me[1], +RUT.idx.toFixed(1)]); if (RUT.trk.length > 6000) RUT.trk.splice(0, 1000); }
}
function rutDraw(g, toS, d) {   // aus 31-karte: farbige Punkte entlang der gefahrenen Spur
  if (!RUT.layer || !RUT.trk.length || !P0) return;
  const r = 3.2 * d;
  for (const [la, lo, i] of RUT.trk) { const [x, y] = toXY(la, lo), [sx, sy] = toS(x, y); g.fillStyle = rutClass(i)[2]; g.beginPath(); g.arc(sx, sy, r, 0, 7); g.fill(); }
}
gadget("rut", { title: "Rüttel-Index", desc: "Erschütterung 0–10 und Untergrund (Asphalt … Trail), farbige Spur auf der Karte", okLabel: "Spur auf der Karte an/aus", longLabel: "Spur löschen",
  tick: rutTick,
  render() {
    if (!SENS.has) return { big: "–", sub: "kein Bewegungssensor" };
    if (RUT.idx == null) return { big: "–", sub: "misst ab 8 km/h", small: RUT.avg.length ? `Schnitt ${de(RUT.avg.reduce((a, b) => a + b, 0) / RUT.avg.length, 1)} · max ${de(RUT.max, 1)}` : `Spur ${RUT.layer ? "an" : "aus"}` };
    const c = rutClass(RUT.idx), avg = RUT.avg.reduce((a, b) => a + b, 0) / RUT.avg.length;
    return { big: de(RUT.idx, 1), unit: "/10", sub: c[1], small: `Schnitt ${de(avg, 1)} · max ${de(RUT.max, 1)} · Spur ${RUT.layer ? "an" : "aus"}` };
  },
  ok() { RUT.layer = !RUT.layer; store.set("t7rutlayer", RUT.layer); const t = "Rüttel-Spur " + (RUT.layer ? "an" : "aus"); toast(t); return t; },
  long() { return confirmAct("Rüttel-Spur löschen?", `${RUT.trk.length} Messpunkte dieser Fahrt`, "Ja, löschen", () => { RUT.trk = []; RUT.avg = []; RUT.max = 0; toast("Rüttel-Spur gelöscht"); }); },
});
// ---- Airtime-Messer: freier Fall (< 0,35 g) bis zur Landung → Flugzeit und Sprunghöhe (h = g·t²/8), Bestwert
const AIR = Object.assign({ best: null, hist: [] }, store.get("t7air", {}));
const AIRS = { t0: 0, last: null, low: 0, hi: 0 };
SENS.listeners.push(() => {
  const g = SENS.gTot, t = performance.now(); if (!isFinite(g)) return;
  if (g < 0.35) { if (!AIRS.t0) AIRS.t0 = t; AIRS.low = t; AIRS.hi = 0; return; }
  if (!AIRS.t0) return;
  if (g < 0.7) return;                                   // Übergang – Flug noch nicht vorbei
  if (++AIRS.hi < 2 && t - AIRS.low < 150) return;      // Landung erst nach 2 Messwerten > 0,7 g (einzelne Störwerte beenden den Flug nicht)
  const dur = (AIRS.low - AIRS.t0) / 1000; AIRS.t0 = 0; AIRS.hi = 0;
  if (dur < 0.12 || dur > 3) return;   // zu kurz (Schlagloch) oder unplausibel lang (Tablet fällt runter)
  if (!SAVE.demo && !(dispSpeed().v > 10)) return;   // nur in Fahrt – nicht beim Abnehmen/Fallenlassen des Tablets
  const h = 9.81 * dur * dur / 8, j = { s: +dur.toFixed(2), h: +h.toFixed(2), land: +g.toFixed(1), t: Date.now() };
  AIRS.last = j; AIR.hist.unshift(j); AIR.hist = AIR.hist.slice(0, 30);
  const rec = !AIR.best || dur > AIR.best.s; if (rec) AIR.best = j; store.set("t7air", AIR);
  const msg = `${de(dur, 2)} Sekunden Airtime${rec ? " – neuer Rekord" : ""}`; toast("🛫 " + msg + ` · ${de(h * 100)} cm`); say(msg, 1);
});
gadget("air", { title: "Airtime", desc: "Sprünge: Flugzeit, Höhe, Landung in g, Bestwert", okLabel: "Letzte Sprünge", longLabel: "Rekord löschen",
  render() {
    const l = AIRS.last || AIR.hist[0], b = AIR.best;
    if (!l) return { big: "–", unit: "s", sub: SENS.has ? "bereit – spring!" : "kein Bewegungssensor", small: b ? `Rekord ${de(b.s, 2)} s` : "" };
    return { big: de(l.s, 2), unit: "s", sub: `${de(l.h * 100)} cm hoch · Landung ${de(l.land, 1)} g`, small: b ? `Rekord ${de(b.s, 2)} s · ${AIR.hist.length} Sprünge` : "" };
  },
  ok() {
    if (!AIR.hist.length) { toast("Noch keine Sprünge"); return "–"; }
    return openMenu(`Sprünge · ${AIR.hist.length}`, AIR.hist.slice(0, 12).map((j) => ({ icon: "🛫", color: j === AIR.best || (AIR.best && j.t === AIR.best.t) ? "#e08600" : "#1474ff", label: `${de(j.s, 2)} s · ${de(j.h * 100)} cm`, sub: `${new Date(j.t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} · Landung ${de(j.land, 1)} g`, fn: () => { closeMenu(); return "–"; } })));
  },
  long() { return confirmAct("Sprünge löschen?", "Rekord und Verlauf", "Ja, löschen", () => { AIR.best = null; AIR.hist = []; AIRS.last = null; store.set("t7air", AIR); toast("Sprünge gelöscht"); }); },
});
// ---- Wheelie-Messer: Nickwinkel gegen gleitende Grundlage (fährt Steigungen mit) → Winkel, Dauer, Bestwerte; Richtung umkehrbar (Einbaulage)
const WH = Object.assign({ best: null, hist: [], dir: 1 }, store.get("t7wheelie", {}));
const WHS = { base: null, t0: 0, max: 0, last: null, tP: 0 };
SENS.listeners.push(() => {
  const t = performance.now(), p = SENS.pitch; if (!isFinite(p)) return;
  if (WHS.base == null) WHS.base = p;
  const rel = (p - WHS.base) * WH.dir, moving = SAVE.demo || dispSpeed().v > 5;
  if (WHS.t0) {   // im Wheelie
    WHS.max = Math.max(WHS.max, rel);
    if (rel < 4) {   // gelandet
      const dur = (t - WHS.t0) / 1000; WHS.t0 = 0;
      if (dur >= 0.5 && dur < 120) {
        const j = { s: +dur.toFixed(1), deg: Math.round(WHS.max), t: Date.now() }; WHS.last = j; WH.hist.unshift(j); WH.hist = WH.hist.slice(0, 30);
        const rec = !WH.best || dur > WH.best.s; if (rec) WH.best = j; store.set("t7wheelie", WH);
        const msg = `Wheelie ${de(dur, 1)} Sekunden, ${j.deg} Grad${rec ? " – neuer Rekord" : ""}`; toast("🏍 " + msg); say(msg, 1);
      }
    }
    return;
  }
  if (rel > 8 && moving) { WHS.t0 = t; WHS.max = rel; return; }
  WHS.base += (p - WHS.base) * Math.min(1, (t - (WHS.tP || t)) / 8000); WHS.tP = t;   // Grundlage folgt langsam (~8 s): Steigungen zählen nicht als Wheelie
});
gadget("wheelie", { title: "Wheelie", desc: "Winkel und Dauer jedes Wheelies, Rekord · Richtung umkehrbar", okLabel: "Letzte Wheelies", longLabel: "Richtung umkehren",
  render() {
    if (!SENS.has) return { big: "–", sub: "kein Bewegungssensor" };
    if (WHS.t0) return { big: Math.round(WHS.max), unit: "°", cls: "ggood", sub: `läuft · ${de((performance.now() - WHS.t0) / 1000, 1)} s` };
    const l = WHS.last || WH.hist[0], b = WH.best;
    if (!l) return { big: "–", unit: "s", sub: "bereit", small: `Richtung ${WH.dir > 0 ? "normal" : "umgekehrt"}` };
    return { big: de(l.s, 1), unit: "s", sub: `${l.deg}° hoch`, small: b ? `Rekord ${de(b.s, 1)} s · ${b.deg}° · ${WH.hist.length} Wheelies` : "" };
  },
  ok() {
    if (!WH.hist.length) { toast("Noch keine Wheelies"); return "–"; }
    return openMenu(`Wheelies · ${WH.hist.length}`, [...WH.hist.slice(0, 12).map((j) => ({ icon: "🏍", color: WH.best && j.t === WH.best.t ? "#e08600" : "#1474ff", label: `${de(j.s, 1)} s · ${j.deg}°`, sub: new Date(j.t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }), fn: () => { closeMenu(); return "–"; } })),
      { icon: "✕", color: "#c62828", label: "Wheelies löschen", sub: "Rekord und Verlauf", fn: () => { closeMenu(); return confirmAct("Wheelies löschen?", "Rekord und Verlauf", "Ja, löschen", () => { WH.best = null; WH.hist = []; WHS.last = null; store.set("t7wheelie", WH); toast("Wheelies gelöscht"); }); } }]);
  },
  long() { WH.dir = -WH.dir; WHS.base = null; store.set("t7wheelie", WH); const t = "Wheelie-Richtung " + (WH.dir > 0 ? "normal" : "umgekehrt"); toast(t); return t; },
});
gadget("ride", { title: "Diese Fahrt", desc: "Vmax, Schräglage, Höhe, Anstieg", okLabel: "–",
  render() { return { big: de(ST.vmax), unit: "km/h", sub: `Schräglage ${Math.round(ST.leanL)}°/${Math.round(ST.leanR)}°`, small: `${isNaN(S.gps.alt) ? "–" : de(S.gps.alt) + " m"} · ↑ ${de(ST.altUp)} m · ${de(ST.dist, 1)} km` }; },
});
window.T7gadDbg = () => JSON.stringify({ rut: { idx: RUT.idx, n: RUT.n, trk: RUT.trk.length, has: SENS.has }, v: dispSpeed().v, ghost: GH.last, world: WORLD.set.size });   // Fehlersuche (Testlauf)

sensUpdate();

// ---------------------------------------------------------------- Modul 35-offline.js
// ============================================================ Offline-Karten (Mapsforge / OpenAndroMaps) & Offline-Limits
// Karten: Android zeichnet .map-Dateien selbst zu Kacheln (Stil „vec“). Außerhalb der Karte: normale Straßenkarte.
// Limits: Android merkt sich Tempolimits/Sperren (Routen-Korridor, unterwegs geladene Gebiete, importierte Datei).
var OFFL = { lim: 0, t: 0, d: 99, known: false, acc: null, gen: -1 };
function offOK() { return !!(NATIVE && !WEB && !window.T7IOS && typeof NATIVE.offmapInfo === "function"); }   // nur in der Android-App
var OAM_WEB = "https://www.openandromaps.org/downloads/deutschland";

function offLimitTick() {
  if (!OFFL || !offOK() || !S.gps.fix || S.gps.lat == null || now() - OFFL.t < 2000) return;
  OFFL.t = now();
  const brg = S.gps.spd > 8 && !isNaN(S.gps.brg) ? S.gps.brg : -1;
  try { const j = JSON.parse(call("limitAt", S.gps.lat, S.gps.lon, brg) || "{}"); OFFL.lim = j.lim || 0; OFFL.d = j.d; OFFL.known = !!j.known; OFFL.acc = j.acc || null; } catch (e) { OFFL.lim = 0; }
}
// 999 = „kein Limit“ (z. B. Autobahn DE) → nichts anzeigen
function offLimit() { return OFFL && OFFL.lim > 0 && OFFL.lim < 999 && now() - OFFL.t < 6000 ? OFFL.lim : 0; }

function offInfo() { try { return JSON.parse(call("offmapInfo") || "{}"); } catch (e) { return {}; } }
var dayDE = (ms) => { if (!ms) return "?"; const d = new Date(ms); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };
function offOn() { return O.mapStyle === "vec"; }

// Android meldet: neue Karte, neuer Stil, Download-Fortschritt → Kacheln verwerfen, offenes Menü auffrischen
T7.offmapChanged = () => {
  const g = call("offmapGen");
  if (g != null && g !== OFFL.gen) {
    OFFL.gen = g;
    for (const k of [...tiles.keys()]) if (k.startsWith("vec/")) tiles.delete(k);
    VLAB.clear();
    for (const k of [...prefetched]) if (k.startsWith("vec/")) prefetched.delete(k);
  }
  if (UI.page === "lib" && LIB.filter === "karten" && !UI.menu) renderLibrary();
  const m = UI.menu; if (m && m.offmap) { const sel = m.sel; m.fn(m.parent); if (UI.menu) { UI.menu.sel = Math.min(sel, UI.menu.items.length - 1); renderMenu(); } }
};

/** Untermenü merken, damit es sich bei Änderungen selbst neu aufbaut. */
function offMenu(title, items, parent, fn) { openMenu(title, items, parent); UI.menu.offmap = true; UI.menu.fn = fn; return title; }

function openOffmap(parent) {
  const I = offInfo(), maps = I.maps || [], lim = I.lim || {};
  if (OFFL.gen < 0) OFFL.gen = call("offmapGen") || 0;
  const items = [];
  if (I.status) items.push({ icon: "⇣", color: "#1474ff", label: I.status, sub: "läuft im Hintergrund weiter · wird nach Abbruch fortgesetzt", fn: () => "Download" });
  items.push({ icon: offOn() ? "●" : "○", color: offOn() ? "#2e7d32" : "#5b6472", label: offOn() ? "Offline-Karte wird angezeigt" : "Offline-Karte anzeigen",
    sub: maps.length ? (offOn() ? "zurück zur Online-Karte: hier drücken" : "Kartenstil auf die installierten Karten umstellen") : "erst eine Karte laden oder importieren",
    fn: () => { if (!maps.length && !offOn()) { toast("Noch keine Offline-Karte installiert"); return "keine Karte"; }
      if (offOn()) { O.mapStyle = O.mapStylePrev || "topo"; } else { O.mapStylePrev = O.mapStyle; O.mapStyle = "vec"; }
      saveOpts(); T7.offmapChanged(); toast(offOn() ? "Offline-Karte an" : "Online-Karte an"); return O.mapStyle; } });
  for (const m of maps) items.push({ icon: "▦", color: m.newer ? "#f08a24" : "#00897b", label: m.name,
    sub: `${m.mb} MB · Stand ${dayDE(m.date)} · ` + (m.src === "mapsforge" ? (m.auto ? "aktualisiert sich selbst (WLAN)" : "keine Auto-Aktualisierung") : m.src === "oam" ? (m.newer ? "⚠ neue OpenAndroMaps-Version verfügbar" : "OpenAndroMaps · Hinweis bei neuer Version") : "importiert"),
    fn: () => openOffmapOne(m, UI.menu) });
  items.push({ icon: "⇣", color: "#1474ff", label: "Region laden (automatisch aktuell)", sub: "Mapsforge-Karten: Bundesländer, Nachbarländer · nur im WLAN", fn: () => openOffmapRegions(UI.menu) });
  items.push({ icon: "⛰", color: "#6d4c41", label: "OpenAndroMaps (mit Wanderwegen)", sub: "selbst herunterladen, dann hier importieren · Update-Hinweis automatisch", fn: () => openOffmapOam(UI.menu) });
  items.push({ icon: "◐", color: "#455a64", label: "Kartenstil (Theme)", sub: I.theme ? "aktuell: " + I.theme.split("/").pop().replace(/\.xml$/i, "") : "aktuell: eingebaut (Mapsforge Standard)", fn: () => openOffmapThemes(UI.menu) });
  items.push({ icon: I.wifiOnly !== false ? "☑" : "☐", color: "#455a64", label: "Nur im WLAN laden", sub: I.wifiOnly !== false ? "an – kein mobiles Datenvolumen" : "aus – lädt auch über Mobilfunk", fn: () => { call("offmapOpt", "wifiOnly", I.wifiOnly === false); T7.offmapChanged(); return "WLAN"; } });
  items.push({ icon: I.chargeOnly ? "☑" : "☐", color: "#455a64", label: "Automatisch nur beim Laden", sub: I.chargeOnly ? "an – Updates nur, wenn das Tablet lädt" : "aus – Updates auch im Akkubetrieb", fn: () => { call("offmapOpt", "chargeOnly", !I.chargeOnly); T7.offmapChanged(); return "Laden"; } });
  items.push({ icon: "⟳", color: "#455a64", label: "Jetzt auf Updates prüfen", sub: I.lastCheck ? "zuletzt " + dayDE(I.lastCheck) : "noch nie", fn: () => { call("offmapCheck"); toast("Prüfe Offline-Karten …"); return "prüfen"; } });
  items.push({ icon: "50", color: "#c62828", label: "Offline-Limits & Sperren", sub: lim.ways != null ? `${lim.ways} Wegstücke · ${lim.cells} Gebiete (≈ ${lim.km2} km²) · ${lim.pts} Furten/Sperren` : "Speicher für Tempolimits ohne Netz", fn: () => openOffLimits(UI.menu) });
  items.push({ icon: "ⓘ", color: "#5b6472", label: `Frei: ${I.freeMb != null ? de(I.freeMb / 1024, 1) + " GB" : "?"}`, sub: "Hessen ≈ 220 MB · Bayern ≈ 700 MB · Österreich ≈ 530 MB", fn: () => "Speicher" });
  return offMenu("Offline-Karten", items, parent, openOffmap);
}

function openOffmapOne(m, parent) {
  const items = [];
  if (m.src === "mapsforge") items.push({ icon: m.auto ? "☑" : "☐", color: "#455a64", label: "Automatisch aktuell halten", sub: m.auto ? "an – prüft täglich, lädt neue Version im WLAN" : "aus", fn: () => { call("offmapAuto", m.id, !m.auto); m.auto = !m.auto; closeMenu(); return openOffmap(null); } });
  if (m.src === "oam") items.push({ icon: "↗", color: "#6d4c41", label: m.newer ? "Neue Version herunterladen" : "OpenAndroMaps-Webseite öffnen", sub: "Datei laden, danach hier „importieren“ – ersetzt die alte Karte", fn: () => { call("openWeb", OAM_WEB); return "Webseite"; } });
  if (m.bbox) items.push({ icon: "⌖", color: "#455a64", label: "Abdeckung", sub: `${m.bbox[0].toFixed(2)}…${m.bbox[2].toFixed(2)}° N · ${m.bbox[1].toFixed(2)}…${m.bbox[3].toFixed(2)}° O`, fn: () => "Abdeckung" });
  items.push({ icon: "🗑", color: "#c62828", label: "Karte löschen", sub: `${m.mb} MB freigeben`, fn: () => confirmAct(`${m.name} löschen?`, "Die Offline-Karte wird entfernt", "Löschen", () => { call("offmapRemove", m.id); toast(m.name + " gelöscht"); }) });
  return openMenu(m.name, items, parent);
}

function openOffmapRegions(parent) {
  const I = offInfo(), have = new Set((I.maps || []).map((m) => m.id));
  return openMenu("Region laden", (I.regions || []).map(([path, name]) => { const id = path.split("/").pop(); return { icon: have.has(id) ? "✓" : "⇣", color: have.has(id) ? "#2e7d32" : "#1474ff", label: name, sub: have.has(id) ? "installiert · neu laden" : path.startsWith("europe/germany") ? "Bundesland" : "Land / Region",
    fn: () => { closeMenu(); call("offmapDownload", path, false); toast(`${name}: Download startet (WLAN) …`); return name; } }; }), parent);
}

function openOffmapOam(parent) {
  return openMenu("OpenAndroMaps", [
    { icon: "↗", color: "#6d4c41", label: "1. Webseite öffnen", sub: "Region wählen (z. B. Hessen), „Android“-Download antippen, Zip laden", fn: () => { call("openWeb", OAM_WEB); return "Webseite"; } },
    { icon: "↥", color: "#00897b", label: "2. Heruntergeladene Datei importieren", sub: ".zip oder .map aus „Downloads“ · ersetzt eine ältere Version", fn: () => { closeMenu(); call("offmapImport"); return "Import"; } },
    { icon: "◐", color: "#455a64", label: "Tipp: Stil „Elevate“ für Wanderwege", sub: "auf openandromaps.org → Kartenstile laden und unter „Kartenstil“ importieren", fn: () => "Tipp" },
  ], parent);
}

function openOffmapThemes(parent) {
  const I = offInfo(), ths = I.themes || [];
  const items = [{ icon: !I.theme ? "●" : "○", color: "#455a64", label: "Eingebaut (Mapsforge Standard)", sub: "Straßen, Wege, Höhenlinien (wenn in der Karte)", fn: () => { call("offmapTheme", ""); toast("Kartenstil: eingebaut"); closeMenu(); return "eingebaut"; } }];
  for (const t of ths) items.push({ icon: I.theme === t ? "●" : "○", color: "#6d4c41", label: t.split("/").pop().replace(/\.xml$/i, ""), sub: t, fn: () => { call("offmapTheme", t); toast("Kartenstil wird geladen …"); closeMenu(); return t; } });
  items.push({ icon: "↥", color: "#00897b", label: "Kartenstil importieren (.zip)", sub: "z. B. Elevate von openandromaps.org – nur für den privaten Gebrauch", fn: () => { closeMenu(); call("offmapImport"); return "Import"; } });
  return openMenu("Kartenstil", items, parent);
}

function openOffLimits(parent) {
  const I = offInfo(), lim = I.lim || {};
  const items = [
    { icon: "ⓘ", color: "#5b6472", label: `${lim.ways || 0} Wegstücke mit Limit/Sperre`, sub: `${lim.cells || 0} Gebiete komplett (≈ ${lim.km2 || 0} km²) · ${de(lim.mb || 0, 1)} MB`, fn: () => "Info" },
    { icon: OFFL.lim ? String(OFFL.lim >= 999 ? "∞" : OFFL.lim) : "–", color: "#c62828", label: OFFL.lim ? (OFFL.lim >= 999 ? "Hier: kein Tempolimit" : `Hier: ${OFFL.lim} km/h`) : "Hier: kein Limit gespeichert", sub: OFFL.known ? "Gebiet ist geladen" : "Gebiet noch nicht geladen", fn: () => "hier" },
    { icon: I.limLearn !== false ? "☑" : "☐", color: "#455a64", label: "Unterwegs automatisch laden", sub: I.limLearn !== false ? "an – unbekannte Gebiete werden einmal geladen (≈ 2 × 1,4 km je Abfrage)" : "aus – nur Routen-Korridor und Import", fn: () => { O.limLearn = I.limLearn === false; saveOpts(); call("limLearnSet", O.limLearn); T7.offmapChanged(); return "lernen"; } },
    { icon: "↥", color: "#00897b", label: "Limit-Datei importieren (.db)", sub: "ganzes Bundesland, auf dem Mac erzeugt (tools/build_limits.py)", fn: () => { closeMenu(); call("offmapImport"); return "Import"; } },
    { icon: "🗑", color: "#c62828", label: "Limit-Speicher leeren", sub: "alle gespeicherten Limits und Sperren löschen", fn: () => confirmAct("Limit-Speicher leeren?", "Alle offline gespeicherten Limits und Sperren werden gelöscht", "Leeren", () => { call("limClear"); toast("Limit-Speicher geleert"); }) },
  ];
  return offMenu("Offline-Limits", items, parent, openOffLimits);
}

// Einstellung „unterwegs lernen“ beim Start an Android geben
setTimeout(() => { if (NATIVE && O.limLearn === false) call("limLearnSet", false); }, 1500);
// Fehlersuche (Testlauf): Zustand abfragen, Stil/Menü/Seite schalten
window.T7offDbg = (cmd) => { if (cmd === "vec" || cmd === "topo") { O.mapStyle = cmd; saveOpts(); T7.offmapChanged(); } if (cmd === "menu") openOffmap(null); if (cmd === "lim") openOffLimits(null); if (PAGES.includes(cmd)) goPage(cmd); if (cmd === "close") closeMenu(); if (cmd === "libk") openOffLib(); if (cmd === "regpick") openRegionPicker(); if (cmd === "tet") openTetPicker(); if (cmd === "shp") { const f = LIB.items.find((it) => it.parts && it.parts.length > 1); if (f) openTetSections(f); }
  return JSON.stringify({ style: O.mapStyle, offl: OFFL, vec: [...tiles.keys()].filter((k) => k.startsWith("vec/")).length, ok: [...tiles.entries()].filter(([k, t]) => k.startsWith("vec/") && t.ok).length, page: UI.page, limit: limitNow(), gps: [S.gps.lat, S.gps.lon, S.gps.fix], demo: SAVE.demo, zoom: UI.zoom }); };

// ---- Bibliothek: Reiter „Offline-Karten“ (gleiche Zeilen wie die GPX-Liste, Tasten ▲/▼/OK funktionieren genauso)
function libOffRows() {
  // bewusst kurz: an/aus · auf der Karte wählen · installierte Karten · Tempolimits · weitere Optionen
  const I = offInfo(), maps = I.maps || [], lim = I.lim || {}, rows = [];
  const R1 = (o) => rows.push(o);
  if (I.status) R1({ icon: "⇣", color: "#1474ff", label: I.status, sub: "läuft im Hintergrund weiter", fn: () => "Download" });
  R1({ icon: offOn() ? "●" : "○", color: offOn() ? "#1f9d50" : "#5b6472", label: offOn() ? "Offline-Karte an" : "Offline-Karte aus", act: offOn(),
    sub: maps.length ? "wird auf der Karte angezeigt, sonst Straßenkarte" : "erst unten Karten auswählen",
    btns: [{ a: "tog", t: offOn() ? "Aus" : "An", go: !offOn() }], acts: { tog: () => offToggle(maps.length) }, fn: () => offToggle(maps.length) });
  R1({ icon: "🗺", color: "#1474ff", label: "Karten & TET auf der Karte auswählen", sub: "Regionen antippen · TET des Landes gleich mit oder einzeln · Karten laden im WLAN",
    btns: [{ a: "tet", t: "Nur TET" }, { a: "go", t: "Karte öffnen", go: true }], acts: { go: () => openRegionPicker(), tet: () => openRegionPicker("tet") }, fn: () => openRegionPicker() });
  for (const m of maps) R1({ icon: "▦", color: m.newer ? "#f08a24" : "#00897b", label: m.name, val: m.mb, unit: "MB",
    sub: m.newer ? "⚠ neue Version verfügbar" : `Stand ${dayDE(m.date)}${m.src === "mapsforge" && m.auto ? " · aktualisiert sich selbst" : ""}`,
    btns: [{ a: "del", t: "✕", del: true }],
    acts: { del: () => confirmAct(`${m.name} löschen?`, `Die Offline-Karte wird entfernt (${m.mb} MB)`, "Löschen", () => { call("offmapRemove", m.id); toast(m.name + " gelöscht"); }) },
    fn: () => openOffmapOne(m, null) });
  R1({ icon: "50", color: "#c62828", label: "Tempolimits offline", val: lim.ways ? Math.round(lim.ways / 1000) : "", unit: lim.ways ? "Tsd." : "",
    sub: lim.ways ? `≈ ${de(lim.km2)} km² abgedeckt · lädt unterwegs selbst nach` : "lädt unterwegs selbst nach · Datei importieren möglich",
    btns: [{ a: "imp", t: "Datei importieren" }], acts: { imp: () => { call("offmapImport"); return "Import"; } }, fn: () => openOffLimits(null) });
  R1({ icon: "⋯", color: "#455a64", label: "Weitere Optionen", sub: "OpenAndroMaps, Kartenstil, WLAN, Updates, Limits leeren", btns: [{ a: "go", t: "Öffnen" }], acts: { go: () => openOffMore() }, fn: () => openOffMore() });
  return { rows, I, maps };
}
function openOffMore() {
  const I = offInfo();
  return openMenu("Offline-Karten · Optionen", [
    { icon: "⛰", color: "#6d4c41", label: "OpenAndroMaps (mit Wanderwegen)", sub: "auf der Webseite laden, dann importieren", fn: () => openOffmapOam(UI.menu) },
    { icon: "◐", color: "#455a64", label: "Kartenstil", sub: I.theme ? "aktuell: " + I.theme.split("/").pop().replace(/\.xml$/i, "") : "aktuell: eingebaut", fn: () => openOffmapThemes(UI.menu) },
    { icon: I.wifiOnly !== false ? "☑" : "☐", color: "#455a64", label: "Nur im WLAN laden", sub: I.wifiOnly !== false ? "an" : "aus – auch Mobilfunk", fn: () => { call("offmapOpt", "wifiOnly", I.wifiOnly === false); closeMenu(); return openOffMore(); } },
    { icon: I.chargeOnly ? "☑" : "☐", color: "#455a64", label: "Updates nur beim Laden", sub: I.chargeOnly ? "an" : "aus", fn: () => { call("offmapOpt", "chargeOnly", !I.chargeOnly); closeMenu(); return openOffMore(); } },
    { icon: "⟳", color: "#455a64", label: "Jetzt auf Updates prüfen", sub: I.lastCheck ? "zuletzt " + dayDE(I.lastCheck) : "noch nie", fn: () => { closeMenu(); call("offmapCheck"); toast("Prüfe Offline-Karten …"); return "prüfen"; } },
    { icon: "50", color: "#c62828", label: "Tempolimits & Sperren", sub: "unterwegs laden, importieren, leeren", fn: () => openOffLimits(UI.menu) },
  ]);
}
function offToggle(n) {
  if (!n && !offOn()) { toast("Noch keine Offline-Karte installiert"); return "keine Karte"; }
  if (offOn()) O.mapStyle = O.mapStylePrev || "topo"; else { O.mapStylePrev = O.mapStyle; O.mapStyle = "vec"; }
  saveOpts(); T7.offmapChanged(); toast(offOn() ? "Offline-Karte an" : "Online-Karte an"); if (UI.page === "lib") renderLibrary(); return O.mapStyle;
}
function renderLibOffline() {
  const { rows, I, maps } = libOffRows(), list = $("libList");
  LIB.view = rows.map((o) => ({ off: o })); LIB.sel = clamp(LIB.sel || 0, 0, rows.length - 1);
  $("libSub").textContent = `${maps.length} Karte${maps.length === 1 ? "" : "n"} · ${maps.reduce((a, m) => a + m.mb, 0)} MB · frei ${I.freeMb != null ? de(I.freeMb / 1024, 1) + " GB" : "?"}${offOn() ? " · Offline-Karte aktiv" : ""}`;
  $("libSelBar").innerHTML = ""; list.classList.remove("selmode");
  list.innerHTML = rows.map((o, i) => `<div class="libitem${i === LIB.sel ? " sel" : ""}${o.act ? " act" : ""}" data-i="${i}"><i style="background:${o.color}">${esc(String(o.icon))}</i>
    <div style="min-width:0"><b>${esc(o.label)}</b><small>${esc(o.sub || "")}</small></div>
    <div class="km">${o.val !== undefined && o.val !== "" ? `${o.val}<span>${o.unit}</span>` : ""}</div>
    <div class="acts">${(o.btns || []).map((b) => `<button class="${b.go ? "go" : b.del ? "del" : ""}" data-a="${b.a}">${esc(b.t)}</button>`).join("")}</div></div>`).join("");
  list.querySelectorAll(".libitem").forEach((el) => el.onclick = (e) => { const i = +el.dataset.i, b = e.target.closest("button"), o = rows[i]; LIB.sel = i;
    if (b && o.acts && o.acts[b.dataset.a]) o.acts[b.dataset.a](); else o.fn(); });
  const sel = list.querySelector(".libitem.sel"); if (sel) sel.scrollIntoView({ block: "nearest" });
}
/** Bibliothek mit dem Reiter „Offline-Karten“ öffnen. */
function openOffLib() { LIB.filter = "karten"; LIB.sel = 0; if (UI.page !== "lib") goPage("lib"); else renderLibrary(); return "Offline-Karten"; }

// ---- Aufrechte Beschriftung der Offline-Karte: Orte, Gipfel, Pässe (aus der Kartendatei, je Kachel zwischengespeichert)
var VLAB = new Map();
const VLAB_MINZ = { 1: 6, 2: 9, 3: 11, 4: 13, 5: 14 };
function vecLabels(g, todo, zt, toS, d, w, h, mini, P) {
  let fetched = 0; const items = [];
  for (const t of todo) { const key = zt + "/" + t[3] + "/" + t[2];
    let arr = VLAB.get(key);
    if (!arr) { if (fetched >= 6) continue; fetched++; try { arr = JSON.parse(call("offmapLabels", zt, t[3], t[2]) || "[]"); } catch (e) { arr = []; } VLAB.set(key, arr); if (VLAB.size > 600) VLAB.delete(VLAB.keys().next().value); }
    for (const a of arr) if (zt >= VLAB_MINZ[a[3]] + (mini ? 1 : 0)) items.push(a); }
  if (!items.length) return;
  items.sort((a, b) => a[3] - b[3]);
  const boxes = [], sc = mini ? .85 : 1; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  for (const [name, la, lo, rank, kind, ele] of items) {
    const [x0, y0] = toXY(la, lo), [x, y] = toS(x0, y0); if (x < -40 || y < -20 || x > w + 40 || y > h + 20) continue;
    const px = (rank === 1 ? 17 : rank === 2 ? 15 : rank === 3 ? 13.5 : 12.5) * d * sc;
    const txt = kind === "peak" ? "▲ " + name + (ele && !mini ? " " + ele : "") : kind === "pass" ? ")( " + name : name;
    g.font = `${rank <= 2 ? 800 : 700} ${px}px Inter, sans-serif`;
    const tw = g.measureText(txt).width, bx = [x - tw / 2 - 3 * d, y - px * .65, x + tw / 2 + 3 * d, y + px * .65];
    if (boxes.some((q) => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])) continue; boxes.push(bx);
    g.lineWidth = 3.6 * d; g.strokeStyle = P.halo; g.strokeText(txt, x, y);
    g.fillStyle = kind === "peak" ? (P.dark ? "#e0b890" : "#6d4c41") : kind === "pass" ? (P.dark ? "#ffb070" : "#a14b00") : P.text; g.fillText(txt, x, y);
  }
  g.textBaseline = "alphabetic";
}

// ---- Tore, Schranken, Weideroste, Furten auf der Karte (aus dem Offline-Speicher: Routen, geladene Gebiete, Limit-Datei)
var OBS = { box: null, ver: -1, t: 0, list: [] };
function obstaclesView(s, w, n, e) {
  if (!NATIVE || WEB || typeof NATIVE.obstaclesIn !== "function") return [];
  const b = OBS.box, ver = call("limVersion");
  if (!b || ver !== OBS.ver || s < b[0] || w < b[1] || n > b[2] || e > b[3] || now() - OBS.t > 20000) {
    if (now() - OBS.t < 800) return OBS.list;                 // nicht bei jedem Bild fragen
    const dl = (n - s) * .5, dw = (e - w) * .5; OBS.box = [s - dl, w - dw, n + dl, e + dw]; OBS.ver = ver; OBS.t = now();
    try { OBS.list = JSON.parse(call("obstaclesIn", OBS.box[0], OBS.box[1], OBS.box[2], OBS.box[3]) || "[]"); } catch (er) { OBS.list = []; }
  }
  return OBS.list;
}
const OBS_NAME = { gate: "Tor", lift_gate: "Schranke", swing_gate: "Schwenktor", chain: "Kette", kissing_gate: "Durchgangstor", cattle_grid: "Weiderost", bollard: "Poller", block: "Sperrblock" };
// Symbol: Furt = blauer Kreis mit Wellen · Weiderost = Gitter · sonst Tor/Schranke (roter Ring mit Balken)
function obstIcon(g, x, y, kind, why, sc, label) {
  const r = 9 * sc; g.save(); g.lineCap = "round";
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = kind === "ford" ? "#1e88e5" : "#ffffff"; g.fill(); g.lineWidth = 2.4 * sc; g.strokeStyle = kind === "ford" ? "#ffffff" : "#c62828"; g.stroke();
  if (kind === "ford") { g.strokeStyle = "#fff"; g.lineWidth = 1.6 * sc; for (const dy of [-3, 2]) { g.beginPath(); for (let k = -5; k <= 5; k++) { const xx = x + k * sc, yy = y + dy * sc + Math.sin(k * 1.2) * 1.4 * sc; k === -5 ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke(); } }
  else if (why === "cattle_grid") { g.strokeStyle = "#333"; g.lineWidth = 1.4 * sc; for (const k of [-3, 0, 3]) { g.beginPath(); g.moveTo(x + k * sc, y - 5 * sc); g.lineTo(x + k * sc, y + 5 * sc); g.stroke(); } }
  else { g.strokeStyle = "#c62828"; g.lineWidth = 2.6 * sc; g.beginPath(); g.moveTo(x - 5.5 * sc, y); g.lineTo(x + 5.5 * sc, y); g.stroke(); }
  if (label) { const t = kind === "ford" ? "Furt" : (OBS_NAME[why] || "Sperre"); g.font = `700 ${11 * sc}px Inter, sans-serif`; g.textAlign = "left"; g.lineWidth = 3 * sc; g.strokeStyle = "rgba(255,255,255,.9)"; g.strokeText(t, x + r + 3 * sc, y + 4 * sc); g.fillStyle = "#7a1010"; g.fillText(t, x + r + 3 * sc, y + 4 * sc); }
  g.restore();
}
function drawObstacles(g, clat, clon, radM, toS, d, w, h, zoom) {
  const dLat = radM / 111000, dLon = radM / (111000 * Math.cos(clat * Math.PI / 180));
  const list = obstaclesView(clat - dLat, clon - dLon, clat + dLat, clon + dLon); if (!list.length) return;
  for (const [la, lo, kind, why] of list) { const [wx, wy] = toXY(la, lo), [x, y] = toS(wx, wy); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
    obstIcon(g, x, y, kind, String(why || "").split("|")[0], d * (zoom >= 15 ? 1.1 : .85), zoom >= 16); }
}
setTimeout(() => { let ch = false; if (O.mapStyle === "sat") { O.mapStyle = "sathyb"; ch = true; } if (O.obstShow === undefined) { O.obstShow = true; ch = true; } if (ch) saveOpts(); }, 0);   // Satellit gibt es nur noch mit Ortsnamen

// ---------------------------------------------------------------- Modul 36-phone.js
// ============================================================ Fahrer-Ansicht fürs Handy (iPhone/kleine Bildschirme)
// Die Tablet-Oberfläche ist für ~1280×800 gebaut – auf dem Handy wäre alles winzig. Darum gibt es hier eine eigene
// Ansicht mit wenigen, sehr großen Werten: Abbiegehinweis, Tempo + Limit, Karte, drei Fahrwerte, große Knöpfe.
// Hochkant: alles untereinander, Karte in der Mitte. Quer: Karte links, Werte rechts.
// Die volle Oberfläche (Einstellungen usw.) bleibt über „Mehr“ erreichbar, zurück mit dem blauen Knopf.
var PH = { on: false, zoom: 15, t: 0, key: "" };
function isPhone() {
  if (/[?&]phone=1/.test(location.search)) return true;
  if (/[?&]phone=0/.test(location.search)) return false;
  return Math.min(screen.width, screen.height) < 600;          // iPhone: 375–440 CSS-Pixel breit; Tablets ab ~800
}

function phoneInit() {
  if (!isPhone() || $("phone")) return;
  document.body.classList.add("phone");
  const st = document.createElement("style");
  st.textContent = `
  #phone{position:fixed;inset:0;z-index:40;background:var(--a-bg);color:var(--a-fg);display:grid;font-family:Inter,-apple-system,sans-serif;
    padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr) auto auto;grid-template-areas:"bar" "turn" "speed" "map" "vals" "btns"}
  #phone[hidden]{display:none}
  #phone .pbar{grid-area:bar;display:flex;align-items:center;gap:10px;padding:4px 14px;font:600 17px Inter,sans-serif;color:var(--a-dim);min-height:28px}
  #phone .pbar b{color:var(--a-fg)} #phone .pbar .pw{margin-left:auto;background:var(--a-amber);color:#000;border-radius:12px;padding:1px 10px;font-weight:800;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #phone .pbar .pgps.bad{color:var(--a-warn)}
  #phone .pturn{grid-area:turn;display:flex;align-items:center;gap:14px;margin:4px 10px;padding:10px 14px;border-radius:18px;background:var(--a-acc);color:#fff;min-height:96px}
  #phone .pturn.idle{background:var(--a-tile);color:var(--a-fg);min-height:64px}
  #phone .pturn canvas{width:84px;height:84px;flex:none;color:#fff}
  #phone .pturn .pd{font:800 46px/1 Inter,sans-serif;letter-spacing:-1px} #phone .pturn .pt{font:600 20px/1.2 Inter,sans-serif;opacity:.95;margin-top:4px}
  #phone .pturn.idle .pt{font-size:22px;opacity:1} #phone .pturn.idle .ps{font:500 16px Inter,sans-serif;color:var(--a-dim);margin-top:2px}
  #phone .pspeed{grid-area:speed;display:flex;align-items:center;justify-content:center;gap:18px;padding:2px 10px}
  #phone .pv{font:800 min(128px,27vw)/0.95 Inter,sans-serif;letter-spacing:-5px;font-variant-numeric:tabular-nums;min-width:2ch;text-align:right}
  #phone .pu{display:flex;flex-direction:column;gap:6px;font:700 20px Inter,sans-serif;color:var(--a-dim)}
  #phone .pgear{font:800 34px/1 Inter,sans-serif;color:var(--a-fg);border:3px solid var(--a-line);border-radius:12px;padding:4px 10px;text-align:center}
  #phone .plim{width:min(96px,21vw);height:min(96px,21vw);border-radius:50%;background:#fff;border:min(11px,2.4vw) solid #d92626;color:#000;display:flex;align-items:center;justify-content:center;font:800 min(40px,8.6vw)/1 Inter,sans-serif;flex:none}
  #phone .plim.over{animation:plim .6s infinite alternate} @keyframes plim{to{background:#ffd0d0;transform:scale(1.06)}}
  #phone .plim[hidden]{display:none}
  #phone .pmap{grid-area:map;position:relative;margin:4px 10px;border-radius:18px;overflow:hidden;background:var(--a-tile);min-height:120px}
  #phone .pmap canvas{width:100%;height:100%;display:block}
  #phone .pzoom{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:8px}
  #phone .pzoom button{width:58px;height:58px;border-radius:14px;border:0;background:var(--a-glass);color:var(--a-fg);font:700 30px Inter,sans-serif}
  #phone .pvals{grid-area:vals;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:4px 10px}
  #phone .pvals div{background:var(--a-tile);border-radius:14px;padding:8px 10px}
  #phone .pvals small{display:block;font:700 14px Inter,sans-serif;color:var(--a-dim);letter-spacing:.5px;text-transform:uppercase}
  #phone .pvals b{display:block;font:800 30px/1.1 Inter,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #phone .pbtns{grid-area:btns;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:6px 10px 8px}
  #phone .pbtns button{height:66px;border-radius:16px;border:0;background:var(--a-tile2);color:var(--a-fg);font:700 17px Inter,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
  #phone .pbtns button span{font-size:26px;line-height:1} #phone .pbtns button.sos{background:#c62828;color:#fff}
  @media (orientation:landscape){
    #phone{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr) auto;grid-template-areas:"map bar" "map turn" "map speed" "map vals" "map btns"}
    #phone .pmap{margin:6px 0 6px 6px}
    #phone .pturn{min-height:74px;padding:6px 12px} #phone .pturn canvas{width:62px;height:62px} #phone .pturn .pd{font-size:36px} #phone .pturn .pt{font-size:17px}
    #phone .pv{font-size:92px;letter-spacing:-4px} #phone .plim{width:76px;height:76px;border-width:9px;font-size:32px}
    #phone .pvals b{font-size:24px} #phone .pvals small{font-size:14px}
    #phone .pbtns button{height:52px;font-size:14px} #phone .pbtns button span{font-size:22px}
  }
  @media (orientation:landscape) and (max-height:340px){ #phone .pvals{display:none} }
  /* volle Oberfläche auf dem Handy: Menüs, Suche und Hinweise größer, Rückweg zur Fahrer-Ansicht */
  body.phone .mbox{width:calc(100% - 16px);max-height:calc(100% - 16px);border-radius:18px}
  body.phone .mtitle{font-size:22px!important;padding:14px 16px 8px!important}
  body.phone .mi{min-height:62px;padding:8px 12px;gap:12px;border-radius:12px} body.phone .mi i{width:44px;height:44px;border-radius:12px;font-size:20px}
  body.phone .mi b{font-size:20px} body.phone .mi small{font-size:15px}
  body.phone .mfoot{font-size:14px!important}
  body.phone .search .mbox{max-height:calc(100% - 16px)} body.phone .sq input{font-size:20px;padding:12px 14px;border-radius:12px} body.phone .sq button{font-size:20px;padding:12px 16px;border-radius:12px}
  body.phone .menu{position:fixed;inset:0;z-index:50;background:var(--a-bg);padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
  body.phone .toast{position:fixed;bottom:auto;top:calc(40px + env(safe-area-inset-top));font-size:20px;padding:10px 18px;z-index:60;white-space:normal;text-align:center;width:max-content;max-width:calc(100% - 24px)}
  #phBack{position:fixed;z-index:45;right:calc(10px + env(safe-area-inset-right));bottom:calc(10px + env(safe-area-inset-bottom));height:56px;padding:0 18px;border-radius:28px;border:0;background:var(--a-acc);color:#fff;font:800 18px Inter,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.4)}
  #phBack[hidden]{display:none}
  body.phone:not(.full) #banner{display:none!important}   /* Warnungen stehen in der Fahrer-Ansicht oben in der Leiste */
  #phRot{display:none;position:fixed;inset:0;z-index:44;background:var(--a-bg);color:var(--a-fg);flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:30px;font:700 24px Inter,sans-serif}
  #phRot small{font:500 17px Inter,sans-serif;color:var(--a-dim)}
  @media (orientation:portrait){ body.phone.full #phRot{display:flex} }`;
  document.head.appendChild(st);
  const el = document.createElement("div"); el.id = "phone";
  el.innerHTML = `<div class="pbar"><b id="phClock">--:--</b><span id="phGps" class="pgps">GPS</span><span id="phSrc"></span><span id="phWarn" class="pw" hidden></span></div>
    <div class="pturn idle" id="phTurn"><canvas id="phTurnC"></canvas><div><div class="pd" id="phTurnD"></div><div class="pt" id="phTurnT">Kein Ziel</div><div class="ps" id="phTurnS">„Ziel“ antippen zum Suchen</div></div></div>
    <div class="pspeed"><div class="pv" id="phV">--</div><div class="pu"><span>km/h</span><span class="pgear" id="phGear">-</span></div><div class="plim" id="phLim" hidden>50</div></div>
    <div class="pmap"><canvas id="phMap"></canvas><div class="pzoom"><button id="phZin">+</button><button id="phZout">−</button></div></div>
    <div class="pvals"><div><small id="phL1">Trip</small><b id="phV1">-</b></div><div><small id="phL2">Reichweite</small><b id="phV2">-</b></div><div><small id="phL3">Höhe</small><b id="phV3">-</b></div></div>
    <div class="pbtns"><button id="phBMenu"><span>☰</span>Menü</button><button id="phBDest"><span>⌕</span>Ziel</button><button id="phBRec"><span>●</span>Aufnahme</button><button id="phBMore"><span>▦</span>Mehr</button></div>`;
  $("app").appendChild(el);
  const rot = document.createElement("div"); rot.id = "phRot"; rot.innerHTML = `<div style="font-size:64px">⟲</div>Volle Ansicht: iPhone quer halten<small>Einstellungen, Bibliothek und Statistik sind fürs Querformat gebaut.<br>Unten rechts geht es zurück zur Fahrer-Ansicht.</small>`; $("app").appendChild(rot);
  const back = document.createElement("button"); back.id = "phBack"; back.textContent = "◀ Fahrer-Ansicht"; back.hidden = true; $("app").appendChild(back);
  const tap = (id, fn) => $(id).addEventListener("click", (e) => { e.stopPropagation(); fn(); });
  tap("phZin", () => { PH.zoom = Math.min(18, PH.zoom + 1); PH.key = ""; });
  tap("phZout", () => { PH.zoom = Math.max(9, PH.zoom - 1); PH.key = ""; });
  tap("phBMenu", () => openQuick());
  tap("phBDest", () => openSearch(""));
  tap("phBRec", () => toggleRec());
  tap("phBMore", () => phoneShow(false));
  tap("phTurn", () => { if (!UI.nav && !manAhead()) openSearch(""); });
  tap("phBack", () => phoneShow(true));
  phoneShow(store.get("t7phone", true) !== false);
  requestAnimationFrame(phoneFrame);
}

function phoneShow(on) {
  PH.on = on; document.body.classList.toggle("full", !on); $("phone").hidden = !on; $("phBack").hidden = on; store.set("t7phone", on); PH.key = "";
  if (!on) goPage("home");
}

function phoneFrame() {
  requestAnimationFrame(phoneFrame);
  if (!PH.on || UI.menu || (UI.search && !$("search").hidden)) return;
  const t = now(); if (t - PH.t < 66) return; PH.t = t;     // ~15 Bilder/s reichen und schonen den Akku
  try {
    const set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
    set("phClock", hhmm(new Date()));
    const g = $("phGps"), live = gpsLive(); set("phGps", live ? `GPS ±${Math.round(S.gps.acc || 0)} m` : SAVE.demo ? "Demo" : "kein GPS"); g.classList.toggle("bad", !live && !SAVE.demo);
    const w = $("phWarn"); w.hidden = !warnings.length; if (warnings.length) set("phWarn", "⚠ " + warnings[0].t);
    // Tempo, Gang, Limit
    const sp = dispSpeed(); set("phV", isNaN(sp.v) ? "--" : String(Math.round(sp.v)));
    set("phGear", typeof gearTxt === "function" ? gearTxt() : "-");
    const lim = limitNow(), le = $("phLim"); le.hidden = !lim; if (lim) { set("phLim", String(lim)); le.classList.toggle("over", !isNaN(sp.v) && sp.v > lim + 5); }
    // Abbiegehinweis / Ziel
    const ma = manAhead(), te = $("phTurn");
    if (ma) {
      te.classList.remove("idle"); set("phTurnD", fmtDist(ma.ds)); set("phTurnT", manText(ma.m) + (ma.m.street ? " · " + ma.m.street : "")); set("phTurnS", "");
      const k = "m" + ma.m.type + "/" + (ma.m.exit || 0); if (PH.mk !== k) { PH.mk = k; const c = $("phTurnC"); canvasFit(c); drawMan(c, ma.m); } $("phTurnC").hidden = false;
    } else if (UI.nav && S.dist != null) {
      te.classList.remove("idle"); set("phTurnD", fmtDist(Math.max(0, UI.nav.d - S.dist))); set("phTurnT", UI.nav.name || "Ziel"); set("phTurnS", ""); $("phTurnC").hidden = true; PH.mk = "";
    } else if (R && S.dist != null) {
      te.classList.add("idle"); set("phTurnD", ""); set("phTurnT", R.name || "Route"); set("phTurnS", `noch ${fmtDist(Math.max(0, R.L - S.dist))}${S.off > 150 ? " · " + fmtDist(S.off) + " abseits" : ""}`); $("phTurnC").hidden = true; PH.mk = "";
    } else { te.classList.add("idle"); set("phTurnD", ""); set("phTurnT", "Kein Ziel"); set("phTurnS", "„Ziel“ antippen zum Suchen"); $("phTurnC").hidden = true; PH.mk = ""; }
    // drei Fahrwerte
    set("phV1", de(S.trip.a, 1) + " km");
    if (UI.nav && S.dist != null) { set("phL2", "Ziel"); set("phV2", fmtDist(Math.max(0, UI.nav.d - S.dist))); }
    else { set("phL2", "Reichweite"); set("phV2", rangeKnown() ? Math.round(rangeKm()) + " km" : "--"); }
    set("phV3", isNaN(S.gps.alt) ? "--" : Math.round(S.gps.alt) + " m");
    const rk = recOn() ? 1 : 0; if (PH.rk !== rk) { PH.rk = rk; $("phBRec").innerHTML = recOn() ? "<span>■</span>Stopp" : "<span>●</span>Aufnahme"; $("phBRec").classList.toggle("sos", !!rk); }
    // Karte (folgt der Position)
    if (frameNo() % 2 === 0 || PH.key === "") { PH.key = "x"; drawMap($("phMap"), { zoom: PH.zoom, mode: "follow", mini: true }); }
  } catch (e) { if (!PH.err) { PH.err = 1; console.error("phone", e); } }
}
const recOn = () => !!S.recording;
let phF = 0; const frameNo = () => ++phF;

setTimeout(phoneInit, 0);

// ---------------------------------------------------------------- Modul 36-wetter-dwd.js
// ============================================================  Amtliche Wetterwarnungen (DWD über Bright Sky) + Kälte/Böen entlang der Route
// Bright Sky (api.brightsky.dev) stellt die Warnungen des Deutschen Wetterdienstes frei und ohne Konto bereit – nur für Deutschland.
// Abgefragt werden der Standort und bis zu 3 Punkte voraus auf der Route (25 / 60 / 120 km), höchstens alle 15 Minuten.
const DWD = { alerts: [], t: -1e9, busy: false, pos: null, routeKey: "" };
const DWD_SEV = { minor: 1, moderate: 2, severe: 3, extreme: 4 };
function dwdTick() {
  const p = posLL(); if (!p || DWD.busy) return;
  const rk = R ? `${R.name}|${Math.round(R.L)}` : "", moved = DWD.pos ? distLL(p[0], p[1], DWD.pos[0], DWD.pos[1]) : 1e9;
  if (now() - DWD.t < 15 * 60000 && moved < 20000 && rk === DWD.routeKey) return;
  if (now() - DWD.t < 90000) return;
  const pts = [{ d: 0, lat: p[0], lon: p[1], where: "hier" }];
  if (R && S.dist != null) for (const ahead of [25000, 60000, 120000]) { const d = S.dist + ahead; if (d > R.L) break; const q = routeAt(d); if (!q) continue; const [la, lo] = toLL(q.x, q.y); pts.push({ d: ahead, lat: la, lon: lo, where: "in " + fmtDist(ahead) }); }
  DWD.busy = true; DWD.t = now(); DWD.pos = p; DWD.routeKey = rk;
  Promise.all(pts.map((q) => getJson(`https://api.brightsky.dev/alerts?lat=${q.lat.toFixed(3)}&lon=${q.lon.toFixed(3)}`).then((j) => ({ q, j }))))
    .then((res) => {
      DWD.busy = false; const byId = new Map(), t = Date.now();
      for (const { q, j } of res) for (const a of (j && j.alerts) || []) {
        const exp = Date.parse(a.expires || ""), on = Date.parse(a.onset || "");
        if (exp && exp < t) continue; if (on && on > t + 6 * 3600e3) continue;
        const old = byId.get(a.id); if (old && old.ds <= q.d) continue;
        byId.set(a.id, { id: a.id, ev: a.event_de || a.event_en || "Wetterwarnung", head: a.headline_de || "", desc: a.description_de || "", instr: a.instruction_de || "", sev: DWD_SEV[a.severity] || 1, on, exp, ds: q.d, where: q.where });
      }
      DWD.alerts = [...byId.values()].sort((x, y) => y.sev - x.sev || x.ds - y.ds);
    });
}
const dwdEvent = (a) => { const s = a.ev.toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
const dwdTime = (a) => { const t = Date.now(); return a.on && a.on > t ? `ab ${hhmm(new Date(a.on))}` : a.exp ? `bis ${hhmm(new Date(a.exp))}` : ""; };
function dwdWarnings(w) {
  // Hinweis-Stufe (z. B. Frost, Böen) nur, wenn sie hier oder auf der Route gilt; ab „markant“ immer
  for (const a of DWD.alerts.slice(0, 2)) {
    w.push({ id: "dwd" + a.id, lvl: a.sev >= 3 ? "red" : a.sev === 2 ? "amber" : "blue", t: `${a.sev >= 3 ? "Unwetter" : "Warnung"}: ${dwdEvent(a)} ${a.where}`,
      s: `${dwdTime(a)} · Deutscher Wetterdienst`, v: `Amtliche Warnung vor ${a.ev.toLowerCase()}${a.ds ? " in " + Math.round(a.ds / 1000) + " Kilometern" : ""}` });
  }
}
// Kälte und Böen entlang der Route (aus der Vorhersage, die rainTick ohnehin holt)
function routeWxAhead() {
  if (!RAIN.along.length || RAIN.route !== R || S.dist == null) return null;
  let cold = null, gust = null;
  for (const p of RAIN.along) {
    const ds = p.d - S.dist; if (ds < -1000 || ds > 120000) continue;
    if (!isNaN(p.temp) && p.temp < 3 && (!cold || p.temp < cold.p.temp)) cold = { p, ds: Math.max(0, ds) };
    if (!isNaN(p.gust) && p.gust >= 60 && (!gust || p.gust > gust.p.gust)) gust = { p, ds: Math.max(0, ds) };
  }
  return cold || gust ? { cold, gust } : null;
}
function routeWxWarnings(w) {
  const a = routeWxAhead(); if (!a) return;
  const su = typeof summitAhead === "function" ? summitAhead() : null, summitCold = su && !isNaN(su.tTop) && su.tTop < 3;
  if (a.cold && O.frost !== false && !summitCold && a.cold.ds > 2000) { const p = a.cold.p;
    w.push({ id: "rcold" + Math.round(p.d / 10000), lvl: p.temp < 1 ? "amber" : "blue", t: `Kalt voraus: ${de(p.temp)} °C in ${fmtDist(a.cold.ds)}`, s: `auf der Route · ca. ${hhmm(p.at)} · Glättegefahr`, v: `Achtung, in ${Math.round(a.cold.ds / 1000)} Kilometern nur ${Math.round(p.temp)} Grad, Glättegefahr` }); }
  if (a.gust && a.gust.ds > 2000) { const p = a.gust.p;
    w.push({ id: "rgust" + Math.round(p.d / 10000), lvl: p.gust >= 75 ? "amber" : "blue", t: `Böen bis ${Math.round(p.gust)} km/h in ${fmtDist(a.gust.ds)}`, s: `auf der Route · ca. ${hhmm(p.at)} · Seitenwind`, v: `Achtung, Böen bis ${Math.round(p.gust)} Kilometer pro Stunde in ${Math.round(a.gust.ds / 1000)} Kilometern` }); }
}
// Wetter-Überblick: DWD-Warnungen + was auf der Route kommt
function openWxMenu(parent = null) {
  const items = [];
  for (const a of DWD.alerts) items.push({ icon: "!", color: a.sev >= 3 ? "#c62828" : a.sev === 2 ? "#e08600" : "#1565c0", label: `${dwdEvent(a)} · ${a.where}`, sub: `${dwdTime(a)} · ${a.head || "Deutscher Wetterdienst"}`,
    fn: () => { const t = (a.desc || a.head || a.ev).replace(/\s+/g, " ").slice(0, 260); toast(t); say(t); return dwdEvent(a); } });
  const ra = rainAhead(), rw = routeWxAhead();
  if (ra) items.push({ icon: "☂", color: "#1e88e5", label: `${cap1(rainTxt(ra.p.mmh))} in ${fmtDist(ra.ds)}`, sub: `auf der Route · ca. ${hhmm(ra.p.at)} · etwa ${fmtDist(ra.len)} lang`, fn: () => "Regen" });
  if (rw && rw.cold) items.push({ icon: "❄", color: "#1565c0", label: `${de(rw.cold.p.temp)} °C in ${fmtDist(rw.cold.ds)}`, sub: `kältester Punkt der nächsten 120 km · ca. ${hhmm(rw.cold.p.at)}`, fn: () => "Kälte" });
  if (rw && rw.gust) items.push({ icon: "≋", color: "#455a64", label: `Böen ${Math.round(rw.gust.p.gust)} km/h in ${fmtDist(rw.gust.ds)}`, sub: `stärkster Wind der nächsten 120 km · ca. ${hhmm(rw.gust.p.at)}`, fn: () => "Böen" });
  if (R && RAIN.route === R && RAIN.along.length) {
    const temps = RAIN.along.filter((p) => !isNaN(p.temp) && p.d > (S.dist || 0) - 1000);
    if (temps.length) { const lo = Math.min(...temps.map((p) => p.temp)), hi = Math.max(...temps.map((p) => p.temp));
      items.push({ icon: "°", color: "#00897b", label: `Route: ${de(lo)} bis ${de(hi)} °C`, sub: `Vorhersage für die nächsten ${fmtDist(Math.min(200000, R.L - (S.dist || 0)))} zur jeweiligen Ankunftszeit`, fn: () => "Temperatur" }); }
  }
  if (!items.length) items.push({ icon: "✓", color: "#2e7d32", label: DWD.t > 0 ? "Keine Warnungen" : "Wetter wird geladen …", sub: R ? "weder DWD-Warnungen noch Regen, Kälte oder Sturm auf der Route" : "keine DWD-Warnung am Standort", fn: () => "ok" });
  items.push({ icon: "☂", color: "#1565c0", label: O.radar ? "Regenradar aus" : "Regenradar an", sub: "RainViewer-Radar über der Karte", fn: () => { closeMenu(); return toggleRadar(); } });
  return openMenu("Wetter & Warnungen", items, parent);
}

// ---------------------------------------------------------------- Modul 37-kartenwahl.js
// ============================================================ Auswahl auf der Karte: Offline-Regionen und TET
// Eine schlichte Karte (Kacheln wie die Hauptkarte) mit Punkten (Regionen, TET-Länder) oder Linien (TET-Abschnitte).
// Antippen wählt an/ab · ziehen verschiebt · +/− zoomt. Lenker: ▲/▼ nächster Punkt, OK wählen, ▶ bestätigen, ✕ schließen.
var MP = { open: false };

// ungefähre Mitte jeder Mapsforge-Region (für den Punkt auf der Karte)
var REG_POS = {
  hessen: [50.6, 9.0], "rheinland-pfalz": [49.9, 7.4], "nordrhein-westfalen": [51.5, 7.5], bayern: [48.9, 11.4], "baden-wuerttemberg": [48.6, 9.0],
  thueringen: [50.9, 11.0], niedersachsen: [52.7, 9.3], saarland: [49.4, 6.95], sachsen: [51.0, 13.3], "sachsen-anhalt": [52.0, 11.7],
  brandenburg: [51.9, 13.7], berlin: [52.52, 13.4], "mecklenburg-vorpommern": [53.8, 12.5], "schleswig-holstein": [54.2, 9.8], hamburg: [53.55, 10.0], bremen: [53.08, 8.8],
  austria: [47.6, 14.1], switzerland: [46.8, 8.2], liechtenstein: [47.14, 9.55], luxembourg: [49.7, 6.1], belgium: [50.6, 4.6], netherlands: [52.2, 5.5],
  "czech-republic": [49.8, 15.5], slovenia: [46.1, 14.8], croatia: [45.1, 15.3], alsace: [48.3, 7.5], lorraine: [48.9, 6.2], "rhone-alpes": [45.4, 5.6],
  "provence-alpes-cote-d-azur": [43.9, 6.2], corse: [42.1, 9.1], "nord-est": [45.9, 11.8], "nord-ovest": [45.2, 8.6], andorra: [42.55, 1.57], spain: [40.2, -3.7],
  portugal: [39.6, -8.0], norway: [61.5, 9.5], sweden: [62.5, 15.5], poland: [52.1, 19.4], romania: [45.9, 25.0], "bosnia-herzegovina": [44.2, 17.8],
  montenegro: [42.8, 19.3], albania: [41.1, 20.1], greece: [39.3, 22.0],
};
// TET-Länder: Seite auf transeurotrail.org und ungefähre Mitte. Die GPX lädt der Fahrer dort selbst (Bedingungen der TET verbieten App-Downloads).
var TET = [
  ["albania", "Albanien", 41.1, 20.0], ["andorra", "Andorra", 42.55, 1.55], ["belarus", "Belarus", 53.7, 28.0], ["belgium", "Belgien", 50.5, 4.7],
  ["bosnia-herzegovina", "Bosnien-Herzegowina", 44.2, 17.8], ["bulgaria", "Bulgarien", 42.7, 25.3], ["croatia", "Kroatien", 45.0, 15.5], ["denmark", "Dänemark", 56.0, 9.3],
  ["estonia", "Estland", 58.7, 25.5], ["finland", "Finnland", 63.5, 26.5], ["france", "Frankreich", 46.6, 2.5], ["georgia", "Georgien", 42.2, 43.5],
  ["germany", "Deutschland", 51.0, 10.2], ["greece", "Griechenland", 39.3, 22.0], ["hungary", "Ungarn", 47.2, 19.4], ["italy", "Italien", 42.8, 12.5],
  ["kosovo", "Kosovo", 42.6, 20.9], ["latvia", "Lettland", 56.9, 24.8], ["lithuania", "Litauen", 55.3, 23.9], ["luxembourg", "Luxemburg", 49.75, 6.1],
  ["moldova", "Moldau", 47.2, 28.5], ["montenegro", "Montenegro", 42.8, 19.3], ["netherlands", "Niederlande", 52.2, 5.6], ["north-macedonia", "Nordmazedonien", 41.6, 21.7],
  ["norway", "Norwegen", 61.5, 9.5], ["poland", "Polen", 52.0, 19.3], ["portugal", "Portugal", 39.7, -8.1], ["romania", "Rumänien", 45.9, 24.9],
  ["serbia", "Serbien", 44.0, 20.9], ["slovenia", "Slowenien", 46.1, 14.8], ["spain", "Spanien", 40.3, -3.7], ["sweden", "Schweden", 62.5, 15.5],
  ["switzerland", "Schweiz", 46.8, 8.2], ["turkiye", "Türkei", 39.0, 35.0], ["ukraine", "Ukraine", 49.0, 31.4], ["united-kingdom", "Großbritannien", 53.5, -2.0],
];
var TETPEND = null;     // Land, dessen Datei gerade importiert wird

// ---- Projektion (Web-Mercator, 256er Kacheln)
const mpX = (lon, z) => (lon + 180) / 360 * 256 * 2 ** z;
const mpY = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; };

function mpBuild() {
  if ($("mpick")) return;
  const st = document.createElement("style");
  st.textContent = `
  .mpick{position:absolute;inset:0;z-index:8;background:var(--a-bg);color:var(--a-fg);display:flex;flex-direction:column}
  .mpick[hidden]{display:none}
  .mp-head{display:flex;align-items:center;gap:1.6cqw;padding:1.4cqh 2cqw}
  .mp-head b{font:700 4cqh var(--font-display);letter-spacing:.04em;text-transform:uppercase} .mp-head small{flex:1;font:600 2.3cqh var(--font-body);color:var(--a-dim)}
  .mp-head button,.mp-foot button,.mp-zoom button{border:0;border-radius:1.4cqh;padding:1.3cqh 2.2cqh;font:700 2.6cqh var(--font-body);background:var(--a-tile2);color:var(--a-fg);cursor:pointer;white-space:nowrap}
  .mp-foot button.go{background:#1f9d50;color:#fff} .mp-foot button[disabled]{opacity:.4}
  .mp-body{flex:1;position:relative;margin:0 2cqw;border-radius:2cqh;overflow:hidden;background:var(--a-tile);touch-action:none}
  .mp-body canvas{width:100%;height:100%;display:block}
  .mp-zoom{position:absolute;right:1.4cqh;top:1.4cqh;display:flex;flex-direction:column;gap:1cqh} .mp-zoom button{width:7cqh;height:7cqh;padding:0;font-size:3.6cqh;background:var(--a-glass)}
  .mp-foot{display:flex;align-items:center;gap:1.2cqw;padding:1.4cqh 2cqw}
  .mp-foot span{flex:1;min-width:0;font:600 2.6cqh var(--font-body);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .mp-foot span b{font-weight:800}
  body.phone .mpick{position:fixed;z-index:48;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
  body.phone .mp-head b{font-size:20px} body.phone .mp-head small{font-size:14px} body.phone .mp-foot span{font-size:16px;white-space:normal}
  body.phone .mp-head button,body.phone .mp-foot button{font-size:17px;padding:12px 14px;border-radius:12px} body.phone .mp-zoom button{width:52px;height:52px;font-size:26px}
  body.phone .mp-foot{flex-wrap:wrap}`;
  document.head.appendChild(st);
  const el = document.createElement("div"); el.id = "mpick"; el.className = "mpick"; el.hidden = true;
  el.innerHTML = `<div class="mp-head"><b id="mpTitle"></b><small id="mpSub"></small><button id="mpX">✕ Schließen</button></div>
    <div class="mp-body" id="mpBody"><canvas id="mpC"></canvas><div class="mp-zoom"><button id="mpZi">+</button><button id="mpZo">−</button></div></div>
    <div class="mp-foot"><span id="mpInfo"></span><span id="mpBtns" style="flex:none;display:flex;gap:1cqw"></span></div>`;
  const menu = $("menu"); menu.parentNode.insertBefore(el, menu);       // unter Menü und Hinweisen
  $("mpX").onclick = () => mpClose();
  $("mpZi").onclick = () => mpZoom(1); $("mpZo").onclick = () => mpZoom(-1);
  const body = $("mpBody"); let drag = null;
  body.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; drag = { x: e.clientX, y: e.clientY, cx: MP.cx, cy: MP.cy, moved: false }; body.setPointerCapture(e.pointerId); });
  body.addEventListener("pointermove", (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 6) drag.moved = true; if (drag.moved) { MP.cx = drag.cx - dx; MP.cy = drag.cy - dy; MP.dirty = true; } });
  body.addEventListener("pointerup", (e) => { if (drag && !drag.moved) { const r = $("mpC").getBoundingClientRect(); mpTap(e.clientX - r.left, e.clientY - r.top); } drag = null; });
  body.addEventListener("wheel", (e) => { e.preventDefault(); mpZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
}

/** Karte öffnen. o = { title, sub, lat, lon, z, pins:[{id,label,lat,lon,state}], lines:[{i,label,pts,km}], info(), btns(), onTap(item) } */
function mpOpen(o) {
  mpBuild(); closeMenu();
  const wasOpen = MP.open;
  for (const k of Object.keys(MP)) delete MP[k];            // nichts von der vorigen Karte übernehmen (Punkte, Linien, Fokus)
  Object.assign(MP, { open: true, z: o.z || 5, focus: -1, dirty: true }, o);
  $("mpTitle").textContent = o.title; $("mpSub").textContent = o.sub || "";
  $("mpick").hidden = false;
  if (o.fit) {   // Ausschnitt so wählen, dass [Süd, Nord, West, Ost] in die Karte passt
    const b = $("mpBody"), W = b.clientWidth || 800, H = b.clientHeight || 500, [s1, n1, w1, e1] = o.fit;
    let z = 14; while (z > 3 && (mpX(e1, z) - mpX(w1, z) > W * .88 || mpY(s1, z) - mpY(n1, z) > H * .85)) z--;
    MP.z = z; MP.cx = (mpX(w1, z) + mpX(e1, z)) / 2; MP.cy = (mpY(s1, z) + mpY(n1, z)) / 2;
  } else { MP.cx = mpX(o.lon, MP.z); MP.cy = mpY(o.lat, MP.z); }
  mpFoot(); if (!wasOpen) requestAnimationFrame(mpLoop);
  return o.title;
}
function mpClose() { MP.open = false; PK.guide = null; if ($("mpick")) $("mpick").hidden = true; if (UI.page === "lib") renderLibrary(); return "geschlossen"; }
function mpZoom(d) { const nz = clamp(MP.z + d, 3, 14); if (nz === MP.z) return; const f = 2 ** (nz - MP.z); MP.cx *= f; MP.cy *= f; MP.z = nz; MP.dirty = true; return "Zoom " + nz; }
function mpFoot() {
  $("mpInfo").innerHTML = MP.info ? MP.info() : "";
  const bs = MP.btns ? MP.btns() : [];
  $("mpBtns").innerHTML = bs.map((b, i) => `<button data-i="${i}" class="${b.go ? "go" : ""}"${b.off ? " disabled" : ""}>${esc(b.t)}</button>`).join("");
  $("mpBtns").querySelectorAll("button").forEach((el) => el.onclick = () => { const b = bs[+el.dataset.i]; if (!b.off) b.fn(); });
  MP.dirty = true;
}
function mpItems() { return MP.pins || MP.lines || []; }
function mpTap(x, y) {
  const c = $("mpC"), w = c.clientWidth, h = c.clientHeight, ox = MP.cx - w / 2, oy = MP.cy - h / 2;
  let best = null, bd = 1e9;
  if (MP.pins) for (const p of MP.pins) { const d = Math.hypot(mpX(p.lon, MP.z) - ox - x, mpY(p.lat, MP.z) - oy - y); if (d < bd) { bd = d; best = p; } }
  if (MP.lines) for (const l of MP.lines) { for (let k = 1; k < l.pts.length; k++) {
    const ax = mpX(l.pts[k - 1][1], MP.z) - ox, ay = mpY(l.pts[k - 1][0], MP.z) - oy, bx = mpX(l.pts[k][1], MP.z) - ox, by = mpY(l.pts[k][0], MP.z) - oy;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, u = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), d = Math.hypot(ax + u * dx - x, ay + u * dy - y);
    if (d < bd) { bd = d; best = l; } } }
  if (best && bd < (MP.pins ? 34 : 20)) { MP.focus = mpItems().indexOf(best); MP.onTap(best); mpFoot(); }
}
function mpFocusMove(d) {
  const it = mpItems(); if (!it.length) return "–";
  MP.focus = (MP.focus + d + it.length) % it.length; const f = it[MP.focus];
  const [la, lo] = f.pts ? f.pts[Math.floor(f.pts.length / 2)] : [f.lat, f.lon]; MP.cx = mpX(lo, MP.z); MP.cy = mpY(la, MP.z); MP.dirty = true; mpFoot();
  return f.label;
}
function mpFocusOk() { const f = mpItems()[MP.focus]; if (!f) return "erst ▲/▼ wählen"; MP.onTap(f); mpFoot(); return f.label; }

function mpLoop() {
  if (!MP.open) return;
  requestAnimationFrame(mpLoop);
  const t = now(); if (!MP.dirty && t - (MP.t || 0) < 300) return; MP.t = t; MP.dirty = false;
  const c = $("mpC"); const { g, w, h } = ctx2(c); const ox = MP.cx - w / 2, oy = MP.cy - h / 2, z = MP.z, n = 2 ** z;
  // Kacheln
  const style = O.mapStyle === "topo" ? "topo" : "osm";
  for (let ty = Math.floor(oy / 256); ty <= Math.floor((oy + h) / 256); ty++) { if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(ox / 256); tx <= Math.floor((ox + w) / 256); tx++) {
      const t2 = getTile(style, z, ((tx % n) + n) % n, ty); if (t2.ok) g.drawImage(t2.img, tx * 256 - ox, ty * 256 - oy, 256, 256); else MP.dirty = true; } }
  g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(0, 0, w, h);
  // Linien (TET-Abschnitte)
  if (MP.lines) for (let li = 0; li < MP.lines.length; li++) { const l = MP.lines[li], sel = l.sel, foc = li === MP.focus;
    g.beginPath(); l.pts.forEach((p, k) => { const x = mpX(p[1], z) - ox, y = mpY(p[0], z) - oy; if (k) g.lineTo(x, y); else g.moveTo(x, y); });
    g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = "#fff"; g.lineWidth = sel || foc ? 9 : 6; g.stroke();
    g.strokeStyle = sel ? "#1474ff" : foc ? "#f08a24" : "#c2410c"; g.lineWidth = sel || foc ? 6 : 3; g.stroke(); }
  if (MP.lines && z >= 6) { g.font = "700 13px Inter, sans-serif"; g.textAlign = "center";
    for (const l of MP.lines) { const p = l.pts[Math.floor(l.pts.length / 2)], x = mpX(p[1], z) - ox, y = mpY(p[0], z) - oy; if (x < 0 || y < 0 || x > w || y > h) continue;
      const tx = String(l.i + 1); g.fillStyle = l.sel ? "#1474ff" : "#c2410c"; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillText(tx, x, y + 4.5); } }
  // Punkte (Regionen / Länder)
  if (MP.pins) { g.textAlign = "center"; const boxes = [];
    // gewählte / fokussierte zuerst beschriften; Namen, die sich überdecken würden, erst beim Hineinzoomen zeigen
    const order = MP.pins.map((p, i) => i).sort((a, b) => (b === MP.focus) - (a === MP.focus) || (MP.pins[b].state === "sel") - (MP.pins[a].state === "sel") || (MP.pins[b].state === "have") - (MP.pins[a].state === "have"));
    for (const p of MP.pins) { const x = mpX(p.lon, z) - ox, y = mpY(p.lat, z) - oy; boxes.push([x - 11, y - 11, x + 11, y + 11]); }
    for (const pi of order) { const p = MP.pins[pi], x = mpX(p.lon, z) - ox, y = mpY(p.lat, z) - oy; if (x < -60 || y < -30 || x > w + 60 || y > h + 30) continue;
      const col = p.col && p.state !== "sel" ? p.col : p.state === "sel" ? "#1474ff" : p.state === "have" ? "#1f9d50" : p.state === "new" ? "#f08a24" : "#ffffff", foc = pi === MP.focus;
      if (MP.ring && p.tet) { g.beginPath(); g.arc(x, y, 15, 0, 7); g.lineWidth = 3; g.strokeStyle = "#f08a24"; g.stroke(); }
      g.beginPath(); g.arc(x, y, foc ? 13 : 10, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 3; g.strokeStyle = foc ? "#f08a24" : "#1b2026"; g.stroke();
      if (p.state === "sel" || p.state === "have") { g.fillStyle = "#fff"; g.font = "800 12px Inter, sans-serif"; g.fillText("✓", x, y + 4); }
      g.font = `700 ${z >= 6 ? 14 : 12}px Inter, sans-serif`; const tw = g.measureText(p.label).width, bx = [x + 13, y - 9, x + 17 + tw, y + 9];
      if (p.state !== "sel" && pi !== MP.focus && boxes.some((q) => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])) continue; boxes.push(bx);
      g.textAlign = "left"; g.lineWidth = 4; g.strokeStyle = "rgba(255,255,255,.9)"; g.strokeText(p.label, x + 15, y + 5); g.fillStyle = "#111"; g.fillText(p.label, x + 15, y + 5); g.textAlign = "center"; } }
  g.font = "600 10px Inter, sans-serif"; g.textAlign = "right"; g.fillStyle = "#333"; g.fillText("© OpenStreetMap-Mitwirkende", w - 6, h - 5);
}

// ---------------------------------------------------------------- Eine Auswahl-Karte für Offline-Karten und TET
// Umschalter unten: „Karte“ (nur Offline-Karten) · „Karte + TET“ (zu jeder Region gleich den TET des Landes) · „Nur TET“.
// Karten lädt die App selbst (WLAN). TET-GPX lädt der Fahrer auf der offiziellen Seite (TET-Bedingungen verbieten App-Downloads) –
// die App führt Land für Land durch: Seite öffnen → GPX importieren → nächstes Land → am Ende Abschnitte wählen.
// TET-Land je Mapsforge-Region (keine Angabe = dort gibt es keinen TET)
var REG_TET = { hessen: "germany", "rheinland-pfalz": "germany", "nordrhein-westfalen": "germany", bayern: "germany", "baden-wuerttemberg": "germany", thueringen: "germany",
  niedersachsen: "germany", saarland: "germany", sachsen: "germany", "sachsen-anhalt": "germany", brandenburg: "germany", berlin: "germany", "mecklenburg-vorpommern": "germany",
  "schleswig-holstein": "germany", hamburg: "germany", bremen: "germany", switzerland: "switzerland", luxembourg: "luxembourg", belgium: "belgium", netherlands: "netherlands",
  slovenia: "slovenia", croatia: "croatia", alsace: "france", lorraine: "france", "rhone-alpes": "france", "provence-alpes-cote-d-azur": "france", corse: "france",
  "nord-est": "italy", "nord-ovest": "italy", andorra: "andorra", spain: "spain", portugal: "portugal", norway: "norway", sweden: "sweden", poland: "poland",
  romania: "romania", "bosnia-herzegovina": "bosnia-herzegovina", montenegro: "montenegro", albania: "albania", greece: "greece" };
const tetName = (slug) => (TET.find((t) => t[0] === slug) || [slug, slug])[1];
const tetFile = (name) => LIB.items.find((it) => it.name === "TET " + name);
const MODES = { karte: "Karte", beides: "Karte + TET", tet: "Nur TET" };
var PK = { mode: "karte", selR: new Set(), selT: new Set(), guide: null };

function openRegionPicker(mode) {
  if (mode) PK.mode = mode;
  if (NATIVE && !WEB) { LIB.after = () => { if (MP.open && MP.picker) pkShow(); }; LIB.seq++; call("libList", LIB.seq); }   // welche TET-Länder schon importiert sind
  return pkShow(true);
}
function pkShow(first) {
  const I = offInfo(), have = new Set((I.maps || []).map((m) => m.id)), tetMode = PK.mode === "tet";
  const pins = tetMode
    ? TET.map(([slug, name, lat, lon]) => ({ id: slug, label: name, lat, lon, state: PK.selT.has(slug) ? "sel" : tetFile(name) ? "have" : "" }))
    : (I.regions || []).map(([path, name]) => { const id = path.split("/").pop(), pos = REG_POS[id] || [50, 10];
        return { id, path, tet: REG_TET[id], label: name.replace(/^Frankreich: |^Italien: /, ""), lat: pos[0], lon: pos[1], state: PK.selR.has(id) ? "sel" : have.has(id) ? "have" : "" }; });
  const keep = MP.open && MP.picker ? { z: MP.z, cx: MP.cx, cy: MP.cy } : null;
  mpOpen({ picker: true, title: tetMode ? "TET wählen" : PK.mode === "beides" ? "Karten + TET wählen" : "Offline-Karten wählen",
    sub: tetMode ? "Land antippen · grün = GPX schon importiert" : PK.mode === "beides" ? "antippen = wählen · grün = installiert · Ring = mit TET" : "Punkt antippen = an-/abwählen · grün = installiert",
    lat: 50.3, lon: tetMode ? 13 : 10.5, z: tetMode ? 4 : 5, pins, ring: PK.mode === "beides",
    onTap: (p) => { const set = tetMode ? PK.selT : PK.selR;
      if (p.state === "have" && !tetMode) { toast(`${p.label} ist installiert · löschen in der Liste`); return; }
      if (p.state === "have" && tetMode) { const f = tetFile(p.label); if (f) { mpClose(); openTetSections(f); } return; }
      if (set.has(p.id)) set.delete(p.id); else set.add(p.id); p.state = set.has(p.id) ? "sel" : ""; },
    info: pkInfo, btns: pkBtns });
  if (keep && !first) { Object.assign(MP, keep); MP.dirty = true; }
  return MP.title;
}
// TET-Länder, die zu den gewählten Karten gehören (bzw. im TET-Modus gewählt sind) und noch nicht importiert sind
function pkTetTodo() {
  const slugs = new Set();
  if (PK.mode === "tet") PK.selT.forEach((s) => slugs.add(s));
  else if (PK.mode === "beides") PK.selR.forEach((id) => { if (REG_TET[id]) slugs.add(REG_TET[id]); });
  return [...slugs].filter((s) => !tetFile(tetName(s)));
}
function pkInfo() {
  if (PK.guide) { const g = PK.guide, name = tetName(g.list[g.i]);
    return `<b>TET ${esc(name)}</b> (${g.i + 1} von ${g.list.length}): Seite öffnen, dort „Download GPX Track“, zurück und „GPX importieren“`; }
  if (PK.mode === "tet") { const n = PK.selT.size, todo = pkTetTodo(); return n ? `<b>${n} TET-Land${n > 1 ? "länder" : ""}:</b> ${esc([...PK.selT].map(tetName).join(", "))}${todo.length < n ? " · grün antippen = Abschnitte wählen" : ""}` : "Land antippen · grünes Land antippen = Abschnitte wählen"; }
  const c = MP.pins ? MP.pins.filter((p) => p.state === "sel") : [], todo = pkTetTodo();
  if (!c.length) return PK.mode === "beides" ? "Regionen antippen · der TET des Landes kommt gleich mit" : "Regionen antippen, die du offline haben willst";
  return `<b>${c.length} Karte${c.length > 1 ? "n" : ""}:</b> ${esc(c.map((p) => p.label).join(", "))}${PK.mode === "beides" ? ` · TET: ${todo.length ? esc(todo.map(tetName).join(", ")) : "schon da / keiner"}` : ""}`;
}
function pkBtns() {
  if (PK.guide) { const g = PK.guide, slug = g.list[g.i];
    return [{ t: "Überspringen", fn: () => pkGuideNext() }, { t: "1. Seite öffnen", fn: () => { call("openWeb", `https://transeurotrail.org/${slug}/`); toast("„Download GPX Track“ antippen – danach zurück in T7 Nav"); } },
      { t: "2. GPX importieren", go: true, fn: () => { TETPEND = tetName(slug); call("pickGpxAs", "TET " + tetName(slug)); } }]; }
  const modeBtn = { t: "⇄ " + MODES[PK.mode], fn: () => { PK.mode = { karte: "beides", beides: "tet", tet: "karte" }[PK.mode]; pkShow(); } };
  const nR = PK.selR.size, todo = pkTetTodo();
  if (PK.mode === "tet") return [modeBtn, { t: "Keine", off: !PK.selT.size, fn: () => { PK.selT.clear(); pkShow(); } },
    { t: todo.length ? `TET laden (${todo.length})` : "TET laden", go: true, off: !todo.length, fn: () => pkStartGuide(todo) }];
  const lbl = nR ? (PK.mode === "beides" && todo.length ? `${nR} Karte${nR > 1 ? "n" : ""} + ${todo.length} TET laden` : `${nR} laden (WLAN)`) : "Laden";
  return [modeBtn, { t: "Keine", off: !nR, fn: () => { PK.selR.clear(); pkShow(); } }, { t: lbl, go: true, off: !nR, fn: () => {
    const regs = (offInfo().regions || []).filter(([path]) => PK.selR.has(path.split("/").pop()));
    regs.forEach(([path]) => call("offmapMark", path)); call("offmapCheck");
    toast(`${regs.length} Karte${regs.length > 1 ? "n" : ""} vorgemerkt – Download läuft im WLAN`); PK.selR.clear();
    if (PK.mode === "beides" && todo.length) pkStartGuide(todo); else mpClose(); } }];
}
function pkStartGuide(list) { PK.guide = { list, i: 0, done: [] }; PK.selT.clear(); mpFoot(); return "TET"; }
function pkGuideNext(imported) {
  const g = PK.guide; if (!g) return;
  if (imported) g.done.push(g.list[g.i]);
  g.i++;
  if (g.i >= g.list.length) {   // fertig: bei genau einem importierten Land gleich die Abschnitte zeigen
    PK.guide = null; const done = g.done;
    LIB.after = () => { if (done.length === 1) { const f = tetFile(tetName(done[0])); if (f) { openTetSections(f); return; } } if (MP.open) pkShow(); };
    LIB.seq++; call("libList", LIB.seq);
    toast(done.length ? `TET importiert: ${done.map(tetName).join(", ")}` : "TET übersprungen");
    return;
  }
  mpFoot();
}

// Nach dem Import fragt Android, welche Strecke geladen werden soll → stattdessen im Ablauf weiter bzw. Abschnitte auf der Karte zeigen
const chooseTrackOrig = T7.chooseTrack;
T7.chooseTrack = (j) => {
  const o = typeof j === "string" ? JSON.parse(j) : j;
  if (TETPEND && o && o.file === "TET " + TETPEND) { const name = TETPEND; TETPEND = null;
    if (PK.guide) { toast(`TET ${name} importiert`); pkGuideNext(true); return; }
    toast(`TET ${name} importiert – Abschnitte wählen`); LIB.after = () => { const f = tetFile(name); if (f) openTetSections(f); }; LIB.seq++; call("libList", LIB.seq); return; }
  return chooseTrackOrig ? chooseTrackOrig(j) : undefined;
};
function openTetPicker() { return openRegionPicker("tet"); }

var SHP = { seq: 0, f: null };
T7.libShapes = (j) => { const o = typeof j === "string" ? JSON.parse(j) : j; if (o.seq !== SHP.seq) return;
  if (o.error) { toast("Strecken nicht lesbar: " + o.error); return; } tetSectionsShow(SHP.f, o.tracks || []); };
function openTetSections(f) { SHP.seq++; SHP.f = f; toast("Lese Abschnitte …"); call("libShapes", f.path, SHP.seq); return "Abschnitte"; }
function tetSectionsShow(f, tracks) {
  const lines = tracks.filter((t) => t.pts && t.pts.length > 1).map((t) => ({ i: t.i, label: t.name, km: t.km, pts: t.pts, sel: false }));
  if (!lines.length) { toast("Keine Strecken in der Datei"); return; }
  let a = 90, b = -90, c = 180, d = -180; for (const l of lines) for (const p of l.pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }
  const chosen = () => lines.filter((l) => l.sel), km = () => chosen().reduce((s, l) => s + l.km, 0);
  mpOpen({ title: f.name, sub: "Abschnitt antippen = an-/abwählen · gewählte werden als eine Route geladen", fit: [a, b, c, d], lines,
    onTap: (l) => { l.sel = !l.sel; },
    info: () => { const ch = chosen(); return ch.length ? `<b>${ch.length} Abschnitt${ch.length > 1 ? "e" : ""} · ${de(km())} km:</b> ${esc(ch.map((l) => l.i + 1 + " " + l.label).join(" · "))}` : `${lines.length} Abschnitte · ${de(lines.reduce((s, l) => s + l.km, 0))} km · tippe die gewünschten an`; },
    btns: () => { const ch = chosen(); return [{ t: ch.length === lines.length ? "Keine" : "Alle", fn: () => { const all = ch.length !== lines.length; lines.forEach((l) => l.sel = all); mpFoot(); } },
      { t: ch.length ? `Als Route laden (${de(km())} km)` : "Als Route laden", go: true, off: !ch.length, fn: () => {
        if (SAVE.demo) toggleDemo();
        const nm = ch.length === 1 ? ch[0].label : `${f.name}: ${ch[0].i + 1}–${ch[ch.length - 1].i + 1} (${ch.length} Abschnitte)`;
        call("libLoadTracks", f.path, JSON.stringify(ch.map((l) => l.i)), nm); LIB.active = nm; toast("Lade " + nm); mpClose(); goPage("karte"); } }]; } });
}

// ---------------------------------------------------------------- Modul 37-musik-strava.js
// ============================================================  Musik (Player steuern, Titel anzeigen) und Strava (Routen/Aktivitäten laden)

// ---- Musik ------------------------------------------------------------------------------------
// Android steuert den laufenden Player (Spotify, YouTube Music, Radio …). Titel/Interpret gibt es nur, wenn der
// Fahrer T7 Nav einmal den Benachrichtigungs-Zugriff erlaubt hat; Play/Pause/Weiter gehen auch ohne.
for (const k in PROFILE_DEF) if (PROFILE_DEF[k].musicToast == null) PROFILE_DEF[k].musicToast = true;
for (const k in SAVE.profiles) if (SAVE.profiles[k].musicToast == null) SAVE.profiles[k].musicToast = true;
const MUS = { st: null, last: "", t: 0 };
function musicPoll() {
  if (!NATIVE || typeof NATIVE.musicState !== "function") return;
  try { MUS.st = JSON.parse(call("musicState") || "null"); } catch { MUS.st = null; }
  const s = MUS.st; MUS.t = now();
  if (!s || !s.active || !s.title) return;
  const key = s.title + "|" + s.artist;
  if (key !== MUS.last) { const first = !MUS.last; MUS.last = key; if (!first && s.playing && O.musicToast !== false) toast(`♪ ${s.title}${s.artist ? " – " + s.artist : ""}`); }
}
setInterval(musicPoll, 2500);
const MUSCMD = { toggle: "Play/Pause", play: "Play", pause: "Pause", next: "Nächster Titel", prev: "Voriger Titel" };
function musicCmd(c) {
  if (!NATIVE) { toast("Musik gibt es in der Android-App"); return "–"; }
  call("musicCmd", c); setTimeout(musicPoll, 600);
  return MUSCMD[c] || c;
}
function musicAccess() { if (NATIVE) call("musicAccess"); toast("„T7 Nav – Musik-Titel“ einschalten, dann zurück zur App"); return "Freigabe"; }
const musicLine = () => { const s = MUS.st; return s && s.active && s.title ? `${s.playing ? "▶" : "❚❚"} ${s.title}${s.artist ? " – " + s.artist : ""}` : ""; };
function openMusicMenu(parent = null) {
  const s = MUS.st || {};
  const items = [
    { icon: s.playing ? "❚❚" : "▶", color: "#1db954", label: s.playing ? "Pause" : "Abspielen", sub: s.title ? `${s.title}${s.artist ? " – " + s.artist : ""}${s.app ? " · " + s.app : ""}` : s.access ? "kein Player aktiv – Musik-App einmal starten" : "steuert den zuletzt aktiven Player", fn: () => musicCmd("toggle") },
    { icon: "⏭", color: "#1db954", label: "Nächster Titel", sub: "▲/▼ wählen · OK", fn: () => musicCmd("next") },
    { icon: "⏮", color: "#1db954", label: "Voriger Titel", sub: "", fn: () => musicCmd("prev") },
    { icon: O.musicToast !== false ? "☑" : "☐", color: "#455a64", label: "Neuen Titel einblenden", sub: O.musicToast !== false ? "an – kurzer Hinweis bei jedem Titelwechsel" : "aus", fn: () => { O.musicToast = O.musicToast === false; saveOpts(); return openMusicMenu(parent); } },
    !s.access ? { icon: "🔓", color: "#e08600", label: "Titelanzeige erlauben", sub: "einmalig: Benachrichtigungs-Zugriff für T7 Nav – es werden keine Nachrichten gelesen", fn: () => { closeMenu(); return musicAccess(); } } : null,
  ].filter(Boolean);
  return openMenu("Musik", items, parent);
}
// Kachel auf der Gadget-Seite: OK = Play/Pause, OK lang = nächster Titel
gadget("music", { title: "Musik", desc: "Laufenden Player steuern: OK Play/Pause, lang nächster Titel", okLabel: "Play/Pause", longLabel: "Nächster Titel",
  render() {
    if (!NATIVE) return { big: "♪", sub: "nur in der Android-App", small: "" };
    const s = MUS.st;
    if (!s || !s.active) return { big: "♪", sub: s && !s.access ? "Titelanzeige: Schnellmenü → Mehr → Musik" : "kein Player aktiv", small: "OK: abspielen" };
    return { big: s.playing ? "▶" : "❚❚", sub: s.title || "unbekannter Titel", small: [s.artist, s.app].filter(Boolean).join(" · "), cls: s.playing ? "live" : "" };
  },
  ok: () => musicCmd("toggle"), long: () => musicCmd("next"),
});

// ---- Strava -----------------------------------------------------------------------------------
// Eigene Strava-API-App (strava.com/settings/api): Client-ID + Secret in T7 Nav eintragen, dann verbinden.
// Geladene Tracks landen als „Strava – Name“ in der GPX-Bibliothek und werden sofort als Route geladen;
// die Fahrverbots-Prüfung (OSM) läuft darauf wie bei jedem GPX – wichtig, weil Strava-Routen meist fürs Rad geplant sind.
const STRV = { seq: 0, pending: null, parent: null };
const stravaState = () => { try { return JSON.parse(call("stravaState") || "{}"); } catch { return {}; } };
const stravaSummary = () => { if (!NATIVE) return "nur Android"; const s = stravaState(); return s.connected ? "verbunden" + (s.athlete ? ": " + s.athlete : "") : s.configured ? "nicht verbunden" : "nicht eingerichtet"; };
function stravaSetApp() {
  const s = stravaState();
  const id = prompt("Strava Client-ID (Zahl von strava.com/settings/api)", s.clientId || ""); if (id == null) return "–";
  const sec = prompt("Strava Client-Secret (wird nur auf diesem Gerät gespeichert)", ""); if (sec == null) return "–";
  if (!/\d{3,}/.test(id) || sec.trim().length < 20) { toast("Client-ID oder Secret sieht falsch aus"); return "–"; }
  call("stravaSetApp", id, sec); toast("Strava-Zugangsdaten gespeichert – jetzt verbinden");
  if (UI.page === "setup") renderSetup();
  return "gespeichert";
}
function openStrava(parent = null) {
  if (!NATIVE) { toast("Strava gibt es in der Android-App"); return "–"; }
  STRV.parent = parent;
  const s = stravaState(), items = [];
  if (!s.configured) {
    items.push({ icon: "1", color: "#fc4c02", label: "Strava-API-App anlegen", sub: "öffnet strava.com/settings/api · Name egal, Website egal, Callback-Domain: localhost", fn: () => { call("openWeb", "https://www.strava.com/settings/api"); return "Strava-Seite"; } });
    items.push({ icon: "2", color: "#fc4c02", label: "Client-ID & Secret eintragen", sub: "stehen auf derselben Seite unter „Meine API-Anwendung“", fn: () => { closeMenu(); return stravaSetApp(); } });
  } else if (!s.connected) {
    items.push({ icon: "→", color: "#fc4c02", label: "Mit Strava verbinden", sub: "Anmeldung im Browser oder in der Strava-App · alle Häkchen setzen", fn: () => { closeMenu(); call("stravaConnect"); return "Strava-Anmeldung"; } });
    items.push({ icon: "✎", color: "#455a64", label: "Zugangsdaten ändern", sub: "Client-ID " + s.clientId, fn: () => { closeMenu(); return stravaSetApp(); } });
  } else {
    items.push({ icon: "⟿", color: "#fc4c02", label: "Meine Routen", sub: "mit dem Strava-Routenplaner erstellt oder gespeichert", fn: () => stravaList("route", 1) });
    items.push({ icon: "◉", color: "#fc4c02", label: "Meine Aktivitäten", sub: "gefahrene Touren mit GPS-Spur", fn: () => stravaList("act", 1) });
    items.push({ icon: "ⓘ", color: "#455a64", label: "Link teilen geht auch", sub: "in der Strava-App: Route → Teilen → T7 Nav", fn: () => "Tipp" });
    items.push({ icon: "✕", color: "#c62828", label: "Von Strava abmelden", sub: s.athlete ? "angemeldet als " + s.athlete : "", fn: () => confirmAct("Von Strava abmelden?", "Geladene Tracks bleiben in der Bibliothek", "Abmelden", () => call("stravaDisconnect")) });
  }
  return openMenu("Strava" + (s.athlete ? " · " + s.athlete : ""), items, parent);
}
function stravaList(kind, page) {
  STRV.seq++; STRV.pending = { kind, page };
  call("stravaList", kind, page, STRV.seq);
  openMenu(kind === "route" ? "Strava-Routen" : "Strava-Aktivitäten", [{ icon: "…", color: "#5b6472", label: "Lade von Strava …", sub: "", fn: () => "lädt" }], UI.menu);
  return "lädt";
}
const SPORT = { Ride: "Rad", GravelRide: "Gravel", MountainBikeRide: "MTB", EBikeRide: "E-Bike", EMountainBikeRide: "E-MTB", Run: "Lauf", TrailRun: "Trail", Hike: "Wandern", Walk: "Gehen", VirtualRide: "virtuell" };
function onStravaList(j) {
  if (j.seq !== STRV.seq || !UI.menu || !/^Strava-/.test(UI.menu.title)) return;
  const parent = UI.menu.parent;
  if (j.error) { openMenu(UI.menu.title, [{ icon: "!", color: "#c62828", label: "Laden fehlgeschlagen", sub: j.error, fn: () => "Fehler" }, { icon: "↻", color: "#455a64", label: "Nochmal versuchen", fn: () => { UI.menu = parent; return stravaList(j.kind, j.page); } }], parent); return; }
  const list = (j.items || []).filter((it) => j.kind === "route" || it.gps !== false);
  const items = list.map((it) => ({ icon: j.kind === "route" ? (it.starred ? "★" : "⟿") : "◉", color: "#fc4c02", label: it.name,
    sub: `${de(it.km, it.km < 100 ? 1 : 0)} km${it.up ? " · ↑ " + de(it.up) + " m" : ""}${it.date ? " · " + libDate(Date.parse(it.date)) : ""} · ${SPORT[it.type] || it.type || ""}`,
    fn: () => { closeMenu(); if (SAVE.demo) toggleDemo(); call("stravaGet", j.kind, it.id, it.name); return "Lade " + it.name; } }));
  if ((j.items || []).length >= 30) items.push({ icon: "⋯", color: "#455a64", label: "Weitere laden", sub: `Seite ${j.page + 1}`, fn: () => { UI.menu = parent; return stravaList(j.kind, j.page + 1); } });
  if (!items.length) items.push({ icon: "–", color: "#5b6472", label: j.kind === "route" ? "Keine Routen gefunden" : "Keine Aktivitäten mit GPS gefunden", sub: j.page > 1 ? "Ende der Liste" : "bei Strava angelegte/gespeicherte Routen erscheinen hier", fn: () => "leer" });
  openMenu(`${j.kind === "route" ? "Strava-Routen" : "Strava-Aktivitäten"}${j.page > 1 ? " · Seite " + j.page : ""}`, items, parent);
}
Object.assign(window.T7, {
  stravaList(json) { onStravaList(typeof json === "string" ? JSON.parse(json) : json); },
  stravaChanged() { if (UI.page === "setup") renderSetup(); if (UI.menu && /^Strava/.test(UI.menu.title)) { closeMenu(); openStrava(STRV.parent); } },
  stravaLoaded(name) { LIB.active = "Strava – " + name; if (O.accessWarn !== false) setTimeout(() => toast("Strava-Routen sind oft fürs Rad geplant – Fahrverbote werden geprüft"), 2500); },
});

// ---- Einstellungen: neue Rubrik „Musik & Strava“ vor „System“, Wetter-Überblick unter Warnungen
{ const sys = OPTS.findIndex((o) => o.grp === "System"), at = sys < 0 ? OPTS.length : sys;
  OPTS.splice(at, 0,
    { id: "_music", label: "Musik steuern", grp: "Musik & Strava", hint: "Play/Pause, Titel vor/zurück für Spotify, YouTube Music, Radio … – auch als Kachel auf der Gadget-Seite.", fmtFn: () => musicLine() || (MUS.st && MUS.st.access ? "kein Player aktiv" : "Titelanzeige nicht erlaubt"), act: () => openMusicMenu() },
    { id: "musicToast", label: "Neuen Musiktitel einblenden", vals: [true, false], grp: "Musik & Strava", hint: "Kurzer Hinweis unten, wenn ein neuer Titel startet (braucht die Titelanzeige)." },
    { id: "_strava", label: "Strava", grp: "Musik & Strava", hint: "Eigene Strava-Routen und Aktivitäten als GPX laden. Einmalig eine eigene API-App auf strava.com anlegen (kostenlos).", fmtFn: stravaSummary, act: () => openStrava() });
  const fz = OPTS.findIndex((o) => o.id === "frost");
  OPTS.splice(fz + 1, 0, { id: "_wx", label: "Wetter & amtliche Warnungen", grp: "Warnungen", hint: "DWD-Warnungen (Bright Sky) hier und auf der Route, Regen, Kälte und Böen voraus.", fmtFn: () => DWD.alerts.length ? `${DWD.alerts.length} DWD-Warnung${DWD.alerts.length > 1 ? "en" : ""}` : "keine Warnung", act: () => openWxMenu() });
}

// Fehlersuche (Testlauf, tools/smoketest.py): Zustand von Wetter/DWD, Musik und Strava, Menüs öffnen
window.T7newDbg = (cmd) => {
  const menu = () => { const r = UI.menu ? { title: UI.menu.title, items: UI.menu.items.map((i) => i.label + " | " + (i.sub || "")) } : null; closeMenu(); return r; };
  const out = { demo: SAVE.demo, route: R ? R.name : null };
  if (cmd === "wx") Object.assign(out, { rain: RAIN.along.slice(0, 5).map((p) => [Math.round(p.d / 1000), p.temp, p.gust, p.wet]), dwd: { loaded: DWD.t > 0, busy: DWD.busy, n: DWD.alerts.length, first: DWD.alerts[0] && [DWD.alerts[0].ev, DWD.alerts[0].where, DWD.alerts[0].sev] }, warn: warnings.map((x) => x.t) });
  if (cmd === "wxmenu") { openWxMenu(); out.menu = menu(); }
  if (cmd === "music") { musicPoll(); out.st = MUS.st; out.gadget = GADGETS.music.render(); out.line = musicLine(); }
  if (cmd === "musicmenu") { openMusicMenu(); out.menu = menu(); }
  if (cmd === "toggle") out.r = musicCmd("toggle");
  if (cmd === "strava") { out.sum = stravaSummary(); openStrava(); out.menu = menu(); }
  if (cmd === "more") { openQuickMore(null); out.menu = menu(); }
  if (cmd === "setup") { out.opts = OPTS.filter((o) => o.grp === "Musik & Strava" || o.id === "_wx").map((o) => o.label + ": " + optFmt(o)); UI.setSel = OPTS.findIndex((o) => o.id === "_strava"); out.act = setupActivate(); out.menu = menu(); }
  return JSON.stringify(out);
};

// ---------------------------------------------------------------- Modul 38-gpx-editor.js
// ============================================================ GPX-Editor (eigene Seite, Kachel in der linken Leiste)
// Track aus der Bibliothek oder die geladene Route öffnen – oder neu zeichnen. Werkzeuge: Anhängen, Verschieben,
// Einfügen, Löschen, Abschneiden · Rückgängig, Umkehren, Vereinfachen · Speichern in die Bibliothek, als Route laden.
var ED = { selSet: new Set(), selN: 0, pts: [], wpts: [], name: "", src: "", tool: "add", undo: [], z: 12, cx: 0, cy: 0, init: false, dirty: true, sel: -1, seq: 0, saved: true };
const ED_TOOLS = { add: ["＋", "Anhängen", "Tippen hängt einen Punkt ans Ende"], sel: ["▭", "Auswählen", "Über Punkte wischen wählt sie aus · Tippen wählt einzeln"], move: ["✥", "Verschieben", "Punkt anfassen und ziehen · gewählte Punkte gehen alle mit"], ins: ["⊕", "Einfügen", "Auf die Linie tippen fügt einen Punkt ein"],
  del: ["✕", "Löschen", "Punkt antippen löscht ihn"], cut: ["✂", "Abschneiden", "Punkt antippen: davor oder danach abschneiden"],
  erase: ["⌫", "Radierer", "Über den Track wischen radiert Punkte und Wegpunkte weg"] };

function edBuild() {
  if ($("p-edit")) return;
  PAGES.splice(PAGES.indexOf("setup"), 0, "edit"); PNAME.edit = "GPX-Editor";
  const rb = document.createElement("button"); rb.dataset.page = "edit"; rb.setAttribute("aria-label", "GPX-Editor");
  rb.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18c3-6 6 2 9-4"/><circle cx="4" cy="18" r="1.6" fill="currentColor"/><circle cx="13" cy="14" r="1.6" fill="currentColor"/><path d="M15 9l4-4 2 2-4 4z"/><path d="M14 10l-1.5 3.5L16 12"/></svg>`;
  const setupBtn = document.querySelector('.rail button[data-page="setup"]'); setupBtn.parentNode.insertBefore(rb, setupBtn);
  rb.addEventListener("click", () => goPage("edit"));
  const sec = document.createElement("section"); sec.className = "page"; sec.id = "p-edit";
  sec.innerHTML = `<div class="ed-map" id="edMap"><canvas id="edC"></canvas><div class="ed-zoom"><button id="edZi">+</button><button id="edZo">−</button><button id="edFit" title="Ganzen Track zeigen">⤢</button><button id="edLayer" title="Kartenart">🛰</button></div><div class="ed-hint" id="edHint"></div></div>
    <div class="ed-side">
      <div class="ed-name" id="edName"></div><div class="ed-stats" id="edStats"></div>
      <div class="ed-tools" id="edTools"></div>
      <div class="ed-selbar" id="edSelBar" hidden><div id="edSelTxt"></div><div class="ed-acts"><button id="edSelRange">⟷ Lücken füllen</button><button id="edSelMove">↦ Um km verschieben</button><button id="edSelAll">Alle Punkte</button><button id="edSelNone">Auswahl aufheben</button><button id="edSelDel" style="grid-column:1/-1">✕ Gewählte löschen</button></div></div>
      <button class="ed-search" id="edSearch">⌕ Ort suchen</button>
      <button class="ed-search" id="edSingle">🥾 Singletracks: an</button>
      <div class="ed-acts"><button id="edSnap" title="Aus → Straße → Offroad">🧲 Offroad</button><button id="edSnapAll">🧲 Ganzen Track anpassen</button></div>
      <div class="ed-acts"><button id="edUndo">↶ Rückgängig</button><button id="edRev">⇄ Umkehren</button><button id="edSimp">≈ Vereinfachen</button><button id="edWpt">⚑ Wegpunkt</button></div>
      <div class="ed-file"><button id="edNew">Neu</button><button id="edOpen">Öffnen …</button><button id="edSave" class="go">Speichern</button><button id="edRoute" class="go">Als Route laden</button></div>
    </div>`;
  $("p-setup").parentNode.appendChild(sec);
  const st = document.createElement("style");
  st.textContent = `
  #p-edit.on{display:grid;grid-template-columns:minmax(0,1fr) 34cqw;gap:1.4cqw}
  .ed-map{position:relative;border-radius:2cqh;overflow:hidden;background:var(--a-tile);touch-action:none;min-height:0}
  .ed-map canvas{width:100%;height:100%;display:block}
  .ed-zoom button{background:var(--a-glass)}
  .ed-hint{position:absolute;left:1.4cqh;bottom:1.4cqh;right:12cqh;font:700 2.4cqh var(--font-body);color:#fff;background:rgba(10,13,17,.78);padding:1cqh 1.6cqh;border-radius:1.4cqh;pointer-events:none}
  .ed-side{display:flex;flex-direction:column;gap:1.4cqh;min-height:0;overflow:auto}
  .ed-name{font:700 3.6cqh var(--font-display);letter-spacing:.03em;text-transform:uppercase;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ed-stats{font:600 2.4cqh var(--font-body);color:var(--a-dim);margin-top:-1cqh}
  .ed-stats b{color:var(--a-fg);font:700 4.4cqh var(--font-display)}
  .ed-tools{display:grid;grid-template-columns:repeat(3,1fr);gap:.8cqw}
  .ed-zoom{position:absolute;right:1.4cqh;top:1.4cqh;display:flex;flex-direction:column;gap:1cqh}
  .ed-zoom button{width:8cqh;height:8cqh;border:0;border-radius:1.4cqh;color:var(--a-fg);font:700 3.8cqh var(--font-body);cursor:pointer}
  .ed-tools button{display:flex;flex-direction:column;align-items:center;gap:.4cqh;padding:1.2cqh .4cqw;white-space:nowrap;border:0;border-radius:1.4cqh;background:var(--a-tile2);color:var(--a-fg);font:700 1.9cqh var(--font-body);cursor:pointer}
  .ed-tools button span{font-size:3.6cqh;line-height:1} .ed-tools button.on{background:var(--a-acc);color:#fff}
  .ed-search{border:0;border-radius:1.4cqh;padding:1.6cqh 1.6cqw;font:700 2.6cqh var(--font-body);background:var(--a-tile2);color:var(--a-fg);text-align:left;cursor:pointer}
  #edSingle.on{background:#ff8a1f;color:#1a0d00}
  #edSnap.on{background:#7b3fe4;color:#fff} #edSnap.on.off{background:#a0522d} #edSnap.on.sgl{background:#1f7a3a}
  .ed-selbar{background:color-mix(in srgb,var(--a-acc) 14%,var(--a-tile));border:1px solid var(--a-acc);border-radius:1.6cqh;padding:1.2cqh 1.2cqw;display:flex;flex-direction:column;gap:1cqh}
  .ed-selbar #edSelTxt{font:700 2.4cqh var(--font-body)}
  .ed-acts,.ed-file{display:grid;grid-template-columns:1fr 1fr;gap:.8cqw}
  .ed-acts button,.ed-file button{border:0;border-radius:1.4cqh;padding:1.5cqh 1cqw;font:700 2.4cqh var(--font-body);background:var(--a-tile2);color:var(--a-fg);cursor:pointer}
  .ed-file button.go{background:#1f9d50;color:#fff} .ed-acts button[disabled],.ed-file button[disabled]{opacity:.4}`;
  document.head.appendChild(st);
  // Bedienung
  $("edTools").innerHTML = Object.entries(ED_TOOLS).map(([k, [ic, lb]]) => `<button data-t="${k}"><span>${ic}</span>${lb}</button>`).join("");
  $("edTools").querySelectorAll("button").forEach((b) => b.onclick = () => { ED.tool = b.dataset.t; ED.sel = -1; edUi(); });
  $("edZi").onclick = () => edZoom(1); $("edZo").onclick = () => edZoom(-1); $("edFit").onclick = () => edFit();
  $("edLayer").onclick = () => { const L = ["osm", "topo", "sathyb"]; ED.layer = L[(L.indexOf(ED.layer || "osm") + 1) % L.length]; toast("Kartenart: " + { osm: "Straße", topo: "Topo", sathyb: "Satellit mit Ortsnamen" }[ED.layer]); ED.dirty = true; return ED.layer; };
  $("edSearch").onclick = () => edSearch();
  $("edSelRange").onclick = () => { const a = [...ED.selSet]; if (a.length < 2) return; const lo = Math.min(...a), hi = Math.max(...a); for (let i = lo; i <= hi; i++) ED.selSet.add(i); edUi(); };
  $("edSelAll").onclick = () => { ED.pts.forEach((_, i) => ED.selSet.add(i)); ED.selN = ED.pts.length; edUi(); };
  $("edSelNone").onclick = () => { ED.selSet.clear(); edUi(); };
  $("edSelMove").onclick = () => edMoveBy();
  $("edSelDel").onclick = () => { if (!ED.selSet.size) return; edPush(); const n = ED.selSet.size; ED.pts = ED.pts.filter((_, i) => !ED.selSet.has(i)); ED.selSet.clear(); ED.saved = false; edUi(); toast(`${n} Punkt${n === 1 ? "" : "e"} gelöscht`); };
  $("edSnap").onclick = () => {
    const cur = O.edSnap === false ? "off" : (O.edSnapMode || "offroad"), nx = { off: "road", road: "offroad", offroad: "single", single: "off" }[cur];
    O.edSnap = nx !== "off"; if (nx !== "off") O.edSnapMode = nx; saveOpts(); edUi();
    toast({ off: "Aus: gerade Linien zwischen den Punkten", road: "Straße: folgt befestigten Straßen", offroad: "Offroad: bevorzugt Schotter-, Feld- und Waldwege (nur wo Motorräder erlaubt sind)", single: "Singletrail: Punkte legen sich auf Pfade (Mountainbike-Routing, beachtet Radverbote)" }[nx]); };
  $("edSnapAll").onclick = () => edSnapAll();
  $("edSingle").onclick = () => { O.edSingle = O.edSingle === false; saveOpts(); edUi(); toast(O.edSingle !== false ? "Singletracks orange (ab Zoom 13) – Achtung: in Deutschland für Motorräder meist verboten" : "Singletracks ausgeblendet"); };
  $("edUndo").onclick = () => edUndo(); $("edRev").onclick = () => edReverse(); $("edSimp").onclick = () => edSimplify(); $("edWpt").onclick = () => { ED.tool = "wpt"; edUi(); };
  $("edNew").onclick = () => edNew(); $("edOpen").onclick = () => edOpenMenu(); $("edSave").onclick = () => edSave(); $("edRoute").onclick = () => edAsRoute();
  $("edName").onclick = () => { const n = prompt("Name des Tracks", ED.name || "Neuer Track"); if (n) { ED.name = n.trim(); ED.saved = false; edUi(); } };
  const m = $("edMap"); let drag = null;
  m.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; const p = edPt(e);
    if (ED.tool === "erase") { ED.erase = { pts: new Set(), wpts: new Set(), x: p.x, y: p.y }; edEraseAt(p); m.setPointerCapture(e.pointerId); return; }
    if (ED.tool === "sel") { ED.selDrag = { x: p.x, y: p.y, cx: p.x, cy: p.y, moved: false }; m.setPointerCapture(e.pointerId); return; }
    const vi = ED.tool === "move" ? edNearVertex(p.x, p.y, 26) : -1;
    drag = { x: e.clientX, y: e.clientY, cx: ED.cx, cy: ED.cy, moved: false, vi };
    if (vi >= 0 && ED.selSet.has(vi) && ED.selSet.size > 1) {   // Gruppe: alle gewählten Punkte gehen mit
      edPush(); drag.group = [...ED.selSet].sort((a, b) => a - b); drag.p0 = p; drag.wp = drag.group.map((i) => [mpX(ED.pts[i][1], ED.z), mpY(ED.pts[i][0], ED.z)]);
    } else if (vi >= 0) { edPush(); ED.sel = vi; }
    m.setPointerCapture(e.pointerId); });
  m.addEventListener("pointermove", (e) => {
    if (ED.selDrag) { const p = edPt(e), sd = ED.selDrag; sd.cx = p.x; sd.cy = p.y; if (!sd.moved && Math.hypot(p.x - sd.x, p.y - sd.y) > 6) { sd.moved = true; edSelAt({ x: sd.x, y: sd.y }); } if (sd.moved) edSelAt(p); return; }
    if (drag && drag.group) { const p = edPt(e); if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) > 4) drag.moved = true; const dx = p.x - drag.p0.x, dy = p.y - drag.p0.y;
      drag.group.forEach((i, k) => { ED.pts[i] = edWorldLL(drag.wp[k][0] + dx, drag.wp[k][1] + dy, ED.z); }); ED.saved = false; ED.dirty = true; return; }
    if (ED.erase) { const p = edPt(e); ED.erase.x = p.x; ED.erase.y = p.y; edEraseAt(p); return; } if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 6) drag.moved = true; if (!drag.moved) return;
    if (drag.vi >= 0) { const p = edPt(e); ED.pts[drag.vi] = edLL(p.x, p.y); ED.saved = false; } else { ED.cx = drag.cx - dx; ED.cy = drag.cy - dy; } ED.dirty = true; });
  m.addEventListener("pointerup", (e) => { if (ED.erase) { edEraseApply(); return; }
    if (ED.selDrag) { const sd = ED.selDrag; ED.selDrag = null; if (!sd.moved) { const i = edNearVertex(sd.x, sd.y, 26); if (i >= 0) { if (ED.selSet.has(i)) ED.selSet.delete(i); else ED.selSet.add(i); ED.selN = ED.pts.length; } } edUi(); return; }
    if (drag && drag.group) { const g = drag.group, mv = drag.moved; drag = null; if (!mv) { ED.undo.pop(); edUi(); return; }
      if (O.edSnap !== false) edReconnect(g); else edUi(); return; } if (drag && !drag.moved) { if (drag.vi >= 0) ED.undo.pop(); edTap(edPt(e)); } else if (drag && drag.vi >= 0) { if (O.edSnap !== false) edSnapMove(drag.vi); else edUi(); } drag = null; });
  m.addEventListener("wheel", (e) => { e.preventDefault(); edZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  requestAnimationFrame(edLoop);
}
const edPt = (e) => { const r = $("edC").getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const edOrigin = () => { const c = $("edC"); return [ED.cx - c.clientWidth / 2, ED.cy - c.clientHeight / 2]; };
const edS = (p) => { const [ox, oy] = edOrigin(); return [mpX(p[1], ED.z) - ox, mpY(p[0], ED.z) - oy]; };
function edLL(x, y) { const [ox, oy] = edOrigin(), n = 256 * 2 ** ED.z, wx = (x + ox) / n, wy = (y + oy) / n;
  return [+(Math.atan(Math.sinh(Math.PI * (1 - 2 * wy))) * 180 / Math.PI).toFixed(6), +(wx * 360 - 180).toFixed(6)]; }
function edNearVertex(x, y, r) { let bi = -1, bd = r; ED.pts.forEach((p, i) => { const [sx, sy] = edS(p), d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; bi = i; } }); return bi; }
function edNearSeg(x, y, r) { let bi = -1, bd = r, bu = 0;
  for (let i = 1; i < ED.pts.length; i++) { const [ax, ay] = edS(ED.pts[i - 1]), [bx, by] = edS(ED.pts[i]), dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, u = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), d = Math.hypot(ax + u * dx - x, ay + u * dy - y); if (d < bd) { bd = d; bi = i; bu = u; } }
  return bi; }
function edPush() { ED.undo.push({ pts: ED.pts.map((p) => p.slice()), wpts: ED.wpts.map((w) => w.slice()) }); if (ED.undo.length > 60) ED.undo.shift(); }
function edTap(p) {
  const t = ED.tool;
  const snap = O.edSnap !== false;
  if (t === "add") { const q = edLL(p.x, p.y); if (snap && ED.pts.length) { edSnapAdd(q); return; } edPush(); ED.pts.push(q); }
  else if (t === "ins") { const i = edNearSeg(p.x, p.y, 24); if (i < 0) { toast("Auf die Linie tippen"); return; } const q = edLL(p.x, p.y); if (snap) { edSnapIns(i, q); return; } edPush(); ED.pts.splice(i, 0, q); }
  else if (t === "del") { const i = edNearVertex(p.x, p.y, 26); if (i < 0) { toast("Einen Punkt antippen"); return; } edPush(); ED.pts.splice(i, 1); }
  else if (t === "cut") { const i = edNearVertex(p.x, p.y, 26), j = i >= 0 ? i : edNearSeg(p.x, p.y, 24); if (j < 0) { toast("Auf den Track tippen"); return; } ED.sel = j; edCutMenu(j); return; }
  else if (t === "wpt") { const n = prompt("Name des Wegpunkts", "Wegpunkt " + (ED.wpts.length + 1)); if (!n) return; edPush(); const ll = edLL(p.x, p.y); ED.wpts.push([ll[0], ll[1], n]); ED.tool = "add"; }
  else if (t === "move") { toast("Einen Punkt anfassen und ziehen"); return; }
  ED.saved = false; edUi();
}
function edCutMenu(i) {
  const km = (a, b) => de(edLen(ED.pts.slice(a, b + 1)) / 1000, 1);
  openMenu(`Abschneiden bei Punkt ${i + 1}`, [
    { icon: "⇤", color: "#c62828", label: "Alles davor entfernen", sub: `${km(0, i)} km weg · ${km(i, ED.pts.length - 1)} km bleiben`, fn: () => { closeMenu(); edPush(); ED.pts = ED.pts.slice(i); ED.saved = false; ED.sel = -1; edUi(); return "gekürzt"; } },
    { icon: "⇥", color: "#c62828", label: "Alles danach entfernen", sub: `${km(i, ED.pts.length - 1)} km weg · ${km(0, i)} km bleiben`, fn: () => { closeMenu(); edPush(); ED.pts = ED.pts.slice(0, i + 1); ED.saved = false; ED.sel = -1; edUi(); return "gekürzt"; } },
    { icon: "✕", color: "#5b6472", label: "Abbrechen", fn: () => { closeMenu(); ED.sel = -1; edUi(); return "–"; } }]);
}
function edLen(pts) { let m = 0; for (let i = 1; i < pts.length; i++) m += distLL(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); return m; }
function edUndo() { const u = ED.undo.pop(); if (!u) { toast("Nichts rückgängig zu machen"); return "–"; } ED.pts = u.pts; ED.wpts = u.wpts; ED.saved = false; edUi(); return "rückgängig"; }
function edReverse() { if (ED.pts.length < 2) return "–"; edPush(); ED.pts.reverse(); ED.saved = false; edUi(); toast("Richtung umgekehrt"); return "umgekehrt"; }
// Douglas-Peucker mit 8 m Toleranz: weniger Punkte, gleiche Form (gut für sehr dichte Aufnahmen)
function edSimplify() {
  if (ED.pts.length < 3) return "–"; const before = ED.pts.length, kx = 111320 * Math.cos(ED.pts[0][0] * Math.PI / 180), ky = 110540, tol = 8;
  const P = ED.pts.map((p) => [p[1] * kx, p[0] * ky]), keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const [ax, ay] = P[a], [bx, by] = P[b], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * P[i][0] - dx * P[i][1] + bx * ay - by * ax) / l; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
  edPush(); ED.pts = ED.pts.filter((_, i) => keep[i]); ED.saved = false; edUi(); toast(`Vereinfacht: ${before} → ${ED.pts.length} Punkte`); return "vereinfacht";
}
function edZoom(d) { const nz = clamp(ED.z + d, 3, 18); if (nz === ED.z) return "Zoom"; const f = 2 ** (nz - ED.z); ED.cx *= f; ED.cy *= f; ED.z = nz; ED.dirty = true; return "Zoom " + nz; }
function edFit() {
  const all = ED.pts.concat(ED.wpts); if (!all.length) { edCenter(); return; }
  let a = 90, b = -90, c = 180, d = -180; for (const p of all) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }
  const W = $("edC").clientWidth || 800, H = $("edC").clientHeight || 600; let z = 17;
  while (z > 3 && (mpX(d, z) - mpX(c, z) > W * .85 || mpY(a, z) - mpY(b, z) > H * .85)) z--;
  ED.z = z; ED.cx = (mpX(c, z) + mpX(d, z)) / 2; ED.cy = (mpY(a, z) + mpY(b, z)) / 2; ED.dirty = true;
}
function edCenter() { const lat = S.gps.fix ? S.gps.lat : P0 ? P0.lat : 50.5, lon = S.gps.fix ? S.gps.lon : P0 ? P0.lon : 9.5; ED.z = 12; ED.cx = mpX(lon, 12); ED.cy = mpY(lat, 12); ED.dirty = true; }
function edConfirmDiscard(fn) { if (ED.saved || ED.pts.length < 2) return fn(); return confirmAct("Änderungen verwerfen?", `„${ED.name || "Neuer Track"}“ ist nicht gespeichert`, "Verwerfen", fn); }
function edNew() { return edConfirmDiscard(() => { Object.assign(ED, { pts: [], wpts: [], name: "Neuer Track", src: "", undo: [], tool: "add", saved: true, sel: -1 }); edCenter(); edUi(); toast("Neuer Track: auf die Karte tippen, um Punkte zu setzen"); }); }
function edOpenMenu() {
  const show = () => {
    const items = [];
    if (R && R.ll && R.ll.length > 1) items.push({ icon: "●", color: "#1474ff", label: "Geladene Route", sub: `${R.name || "Route"} · ${de(R.L / 1000)} km`, fn: () => { closeMenu(); edLoad(R.name || "Route", R.ll.map((p) => [p[0], p[1]]), [], ""); return "Route"; } });
    for (const it of LIB.items) {
      if (it.parts && it.parts.length > 1) items.push({ icon: "≋", color: "#455a64", label: it.name, sub: `${it.parts.length} Strecken · ${de(it.km || 0)} km · Strecke wählen`, fn: () => openMenu(it.name, it.parts.map((pt) => ({ icon: String(pt.i + 1), color: "#455a64", label: pt.name, sub: de(pt.km || 0, 1) + " km", fn: () => { closeMenu(); edFetch(it.path, pt.i); return pt.name; } })), UI.menu) });
      else items.push({ icon: it.src === "aufnahme" ? "◉" : "≋", color: it.src === "aufnahme" ? "#d92626" : "#455a64", label: it.name, sub: `${de(it.km || 0, 1)} km · ${libDate(it.date)} · ${it.src === "aufnahme" ? "eigene Aufnahme" : "importiert"}`, fn: () => { closeMenu(); edFetch(it.path, -1); return it.name; } });
    }
    if (!items.length) { toast("Keine Tracks in der Bibliothek – „Neu“ zum Zeichnen"); return; }
    openMenu("Track zum Bearbeiten öffnen", items);
  };
  if (!NATIVE || WEB) return show();
  edConfirmDiscard(() => { LIB.after = show; LIB.seq++; call("libList", LIB.seq); toast("Lese Bibliothek …"); });
  return "Öffnen";
}
function edFetch(path, i) { ED.seq++; ED.pendPath = path; toast("Lade Track …"); call("libTrackPts", path, i, ED.seq); }
T7.libPts = (j) => { const o = typeof j === "string" ? JSON.parse(j) : j; if (o.seq !== ED.seq) return; if (o.error) { toast("Nicht lesbar: " + o.error); return; } edLoad(o.name, o.pts || [], o.wpts || [], ED.pendPath); };
function edLoad(name, pts, wpts, src) { Object.assign(ED, { pts, wpts, name, src, undo: [], tool: "move", saved: true, sel: -1 }); edFit(); edUi(); toast(`${name}: ${pts.length} Punkte`); }
function edSave(then) {
  if (ED.pts.length < 2) { toast("Mindestens 2 Punkte setzen"); return "–"; }
  if (!NATIVE || WEB) { toast("Speichern geht in der Android-App"); return "–"; }
  const n = prompt("Speichern unter", ED.name || "Neuer Track"); if (!n) return "–";
  const path = call("libSaveGpx", n.trim(), JSON.stringify({ pts: ED.pts, wpts: ED.wpts }));
  if (!path) return "Fehler";
  ED.name = n.trim(); ED.src = path; ED.saved = true; edUi(); toast(`Gespeichert: ${ED.name} (${de(edLen(ED.pts) / 1000, 1)} km)`);
  if (typeof then === "function") then(path);
  return "gespeichert";
}
function edAsRoute() {
  const go = (path) => { if (SAVE.demo) toggleDemo(); call("libLoad", path); LIB.active = ED.name; goPage("karte"); };
  if (ED.saved && ED.src) { go(ED.src); return "Route"; }
  return edSave(go);
}
// Ortssuche (Photon, wie die Zielsuche der App): Treffer wählen → Karte springt dorthin
function edSearch() {
  const q = prompt("Ort, Adresse oder Koordinate", ED.lastQ || ""); if (!q || !q.trim()) return "–"; ED.lastQ = q.trim();
  const m = q.match(/^\s*(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)\s*$/);
  if (m) { edGoto(+m[1].replace(",", "."), +m[2].replace(",", "."), q.trim()); return "Koordinate"; }
  const c = edLL($("edC").clientWidth / 2, $("edC").clientHeight / 2); ED.sq = 900000 + (ED.sqn = (ED.sqn || 0) + 1);
  if (NATIVE && !WEB) call("search", q.trim(), 0, 0, ED.sq);   // ohne Ortsvorliebe: man sucht oft weit weg
  else fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q.trim())}&limit=8&lang=de`).then((r) => r.json()).then((j) => T7.searchResult({ seq: ED.sq, items: (j.features || []).map((f) => ({ name: f.properties.name || "Ort", sub: [f.properties.postcode, f.properties.city, f.properties.country].filter(Boolean).join(" "), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] })) })).catch((e) => T7.searchResult({ seq: ED.sq, error: String(e) }));
  toast("Suche „" + q.trim() + "“ …"); return "Suche";
}
function edGoto(lat, lon, name) { ED.z = Math.max(ED.z, 14); ED.cx = mpX(lon, ED.z); ED.cy = mpY(lat, ED.z); ED.mark = [lat, lon, name]; ED.dirty = true; toast(name); }
const edSearchOrig = T7.searchResult;
T7.searchResult = (json) => { const j = typeof json === "string" ? JSON.parse(json) : json;
  if (ED.sq && j.seq === ED.sq) { if (j.error) { toast("Suche fehlgeschlagen: " + j.error); return; } const it = (j.items || []).filter((x) => x.name); if (!it.length) { toast("Nichts gefunden"); return; }
    openMenu(`Suche: ${ED.lastQ}`, it.map((x) => ({ icon: "⌖", color: "#1474ff", label: x.name, sub: x.sub || "", fn: () => { closeMenu(); edGoto(x.lat, x.lon, x.name); return x.name; } }))); return; }
  return edSearchOrig(json); };
// ---- An Wege anschmiegen (Valhalla: Motorrad inkl. Feldwege, kürzester Weg) – abschaltbar über „🧲 An Wege“
var SNAPQ = new Map(); let snapSeq = 0;
T7.snapResult = (j) => { const o = typeof j === "string" ? JSON.parse(j) : j, cb = SNAPQ.get(o.seq); if (!cb) return; SNAPQ.delete(o.seq); cb(o); };
function snapReq(a, b) {   // Weg von a nach b → Punkte (inkl. Anfang/Ende) oder null
  return new Promise((res) => { const seq = ++snapSeq; SNAPQ.set(seq, (o) => res(o.error || !o.pts || o.pts.length < 2 ? null : o.pts));
    const md = O.edSnapMode || "offroad";
    if (NATIVE && !WEB) call("snapRoute", a[0], a[1], b[0], b[1], seq, md);
    else fetch("https://valhalla1.openstreetmap.de/route?json=" + encodeURIComponent(JSON.stringify({ locations: [{ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }], costing: md === "single" ? "bicycle" : "motorcycle", costing_options: { [md === "single" ? "bicycle" : "motorcycle"]: snapOpts(md) }, directions_options: { narrative: false } })))
      .then((r) => r.json()).then((j) => T7.snapResult({ seq, pts: j.trip.legs.flatMap((l) => decodePoly6(l.shape)) })).catch((e) => T7.snapResult({ seq, error: String(e) }));
    setTimeout(() => { if (SNAPQ.has(seq)) { SNAPQ.delete(seq); res(null); } }, 20000); });
}
// Straße: befestigte Wege, Hauptstraßen erlaubt · Offroad: Schotter, Feld- und Waldwege bevorzugt, kürzester Weg (Valhalla beachtet Fahrverbote für Motorräder)
const snapOpts = (md) => md === "single" ? { bicycle_type: "Mountain", use_roads: 0, avoid_bad_surfaces: 0, use_hills: .6 } : md === "offroad" ? { use_trails: 1, use_highways: 0, use_primary: 0.1, use_tolls: 0, shortest: true } : { use_trails: 0, use_highways: 0.2, use_primary: 0.5, exclude_unpaved: true };
function decodePoly6(s) { const out = []; let i = 0, la = 0, lo = 0; while (i < s.length) { for (const k of [0, 1]) { let sh = 0, r = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lo += d; else la += d; } out.push([+(la / 1e6).toFixed(6), +(lo / 1e6).toFixed(6)]); } return out; }
const edBusy = (on, txt) => { ED.busy = on; if (on) toast(txt || "Folge dem Weg …"); };
async function edSnapAdd(q) {
  if (ED.busy) { toast("Moment – Weg wird noch berechnet"); return; }
  const a = ED.pts[ED.pts.length - 1]; ED.pend = [a, q]; edBusy(true); ED.dirty = true;
  const r = await snapReq(a, q); ED.pend = null; edBusy(false);
  edPush(); if (r) ED.pts.push(...r.slice(1)); else { ED.pts.push(q); toast("Kein Weg gefunden – gerade Linie"); }
  ED.saved = false; edUi();
}
async function edSnapIns(i, q) {
  if (ED.busy) return; const a = ED.pts[i - 1], b = ED.pts[i]; edBusy(true);
  const [r1, r2] = await Promise.all([snapReq(a, q), snapReq(q, b)]); edBusy(false);
  edPush(); ED.pts.splice(i, 0, ...(r1 && r2 ? r1.slice(1).concat(r2.slice(1, -1)) : [q])); if (!(r1 && r2)) toast("Kein Weg gefunden – Punkt gerade eingefügt");
  ED.saved = false; edUi();
}
async function edSnapMove(k) {   // nach dem Ziehen: Weg zum vorigen und zum nächsten Punkt neu legen
  const p = ED.pts[k], a = ED.pts[k - 1], b = ED.pts[k + 1]; if (!a && !b) { edUi(); return; } edBusy(true);
  const [r1, r2] = await Promise.all([a ? snapReq(a, p) : null, b ? snapReq(p, b) : null]); edBusy(false);
  const mid = (r1 ? r1.slice(1, -1) : []).concat([r1 ? r1[r1.length - 1] : p], r2 ? r2.slice(1, -1) : []);
  ED.pts.splice(k, 1, ...mid); ED.saved = false; edUi();
}
async function edSnapAll() {   // ganzen Track aufs Wegenetz legen (in Abschnitten, damit der Server nicht überlastet)
  if (ED.pts.length < 2 || ED.busy) return "–";
  const src = ED.pts.length > 3000 ? ED.pts.filter((_, i) => i % Math.ceil(ED.pts.length / 3000) === 0 || i === ED.pts.length - 1) : ED.pts;
  const out = []; edBusy(true, `Passe ${de(edLen(ED.pts) / 1000, 1)} km an die Wege an …`);
  for (let i = 0; i < src.length - 1; i += 399) {
    const part = src.slice(i, i + 400);
    const r = await new Promise((res) => { const seq = ++snapSeq; SNAPQ.set(seq, (o) => res(o.error || !o.pts ? null : o.pts));
      const md = O.edSnapMode || "offroad";
      if (NATIVE && !WEB) call("snapTrace", JSON.stringify(part), seq, md);
      else fetch("https://valhalla1.openstreetmap.de/trace_route?json=" + encodeURIComponent(JSON.stringify({ shape: part.map((p) => ({ lat: p[0], lon: p[1] })), shape_match: "map_snap", costing: md === "single" ? "bicycle" : "motorcycle", costing_options: { [md === "single" ? "bicycle" : "motorcycle"]: Object.assign(snapOpts(md), { shortest: undefined, exclude_unpaved: undefined }) }, directions_options: { narrative: false } })))
        .then((x) => x.json()).then((j) => T7.snapResult({ seq, pts: j.trip.legs.flatMap((l) => decodePoly6(l.shape)) })).catch((e) => T7.snapResult({ seq, error: String(e) })); });
    if (!r) { edBusy(false); toast("Anpassen nicht möglich (offline oder Track abseits der Wege)"); return "Fehler"; }
    out.push(...(out.length ? r.slice(1) : r));
  }
  edBusy(false); edPush(); const before = ED.pts.length; ED.pts = out; ED.saved = false; edUi(); toast(`An Wege angepasst: ${before} → ${out.length} Punkte · ↶ macht es rückgängig`); return "angepasst";
}
// ---- Radierer: Punkte unter dem Finger (Pinsel ≈ 26 px) markieren, beim Loslassen löschen.
// Wird mitten im Track radiert, verbindet die App die Enden wieder – bei „🧲“ entlang der Wege, sonst gerade.
const ED_BRUSH = 26;
function edEraseAt(p) {
  const er = ED.erase; ED.pts.forEach((q, i) => { const [x, y] = edS(q); if (Math.hypot(x - p.x, y - p.y) < ED_BRUSH) er.pts.add(i); });
  ED.wpts.forEach((q, i) => { const [x, y] = edS(q); if (Math.hypot(x - p.x, y - p.y) < ED_BRUSH) er.wpts.add(i); });
  ED.dirty = true;
}
async function edEraseApply() {
  const er = ED.erase; ED.erase = null; ED.dirty = true;
  if (!er.pts.size && !er.wpts.size) return;
  edPush();
  const keep = [], bridges = [];   // bridges: Index in keep, vor dem eine Lücke war
  ED.pts.forEach((q, i) => { if (er.pts.has(i)) return; if (keep.length && er.pts.has(i - 1)) bridges.push(keep.length); keep.push(q); });
  ED.pts = keep; ED.wpts = ED.wpts.filter((_, i) => !er.wpts.has(i)); ED.saved = false;
  toast(`${er.pts.size} Punkt${er.pts.size === 1 ? "" : "e"}${er.wpts.size ? ` und ${er.wpts.size} Wegpunkt${er.wpts.size === 1 ? "" : "e"}` : ""} wegradiert` + (bridges.length ? (O.edSnap !== false ? " – Lücke folgt dem Weg" : " – Lücke gerade verbunden") : ""));
  if (bridges.length && O.edSnap !== false) {   // Lücken entlang der Wege schließen (von hinten, damit die Indizes stimmen)
    edBusy(true, "Schließe die Lücke entlang des Wegs …");
    for (const b of bridges.reverse()) { const r = await snapReq(ED.pts[b - 1], ED.pts[b]); if (r && r.length > 2) ED.pts.splice(b, 0, ...r.slice(1, -1)); }
    edBusy(false);
  }
  edUi();
}
// ---- Mehrfachauswahl: wischen wählt Punkte, „Verschieben“ zieht alle gewählten zusammen, „Um km verschieben“ versetzt sie genau
function edWorldLL(wx, wy, z) { const n = 256 * 2 ** z; return [+(Math.atan(Math.sinh(Math.PI * (1 - 2 * wy / n))) * 180 / Math.PI).toFixed(6), +(wx / n * 360 - 180).toFixed(6)]; }
function edSelAt(p) { ED.pts.forEach((q, i) => { const [x, y] = edS(q); if (Math.hypot(x - p.x, y - p.y) < ED_BRUSH) ED.selSet.add(i); }); ED.selN = ED.pts.length; ED.dirty = true; }
const ED_DIRS = { N: 0, NO: 45, NE: 45, O: 90, E: 90, SO: 135, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
function edMoveBy() {
  if (!ED.selSet.size) { toast("Erst Punkte auswählen"); return "–"; }
  const t = prompt("Richtung und Entfernung, z. B. „N 2“, „SO 0,5“, „W 12“ oder „135 3“ (Grad, km)", ED.lastMove || "N 1"); if (!t) return "–";
  const m = t.trim().toUpperCase().replace(",", ".").match(/^([A-Z]{1,2}|\d+(?:\.\d+)?)\s*(-?\d+(?:\.\d+)?)\s*(KM|M)?$/);
  if (!m) { toast("Nicht verstanden – z. B. „N 2“ oder „135 3“"); return "–"; }
  const brg = /^\d/.test(m[1]) ? +m[1] : ED_DIRS[m[1]]; if (brg == null) { toast("Richtung: N, NO, O, SO, S, SW, W, NW oder Grad"); return "–"; }
  const dist = +m[2] * (m[3] === "M" ? 1 : 1000); ED.lastMove = t.trim();
  edPush(); const r = brg * Math.PI / 180, sel = [...ED.selSet].sort((a, b) => a - b);
  for (const i of sel) { const [la, lo] = ED.pts[i]; ED.pts[i] = [+(la + dist * Math.cos(r) / 111320).toFixed(6), +(lo + dist * Math.sin(r) / (111320 * Math.cos(la * Math.PI / 180))).toFixed(6)]; }
  ED.saved = false; toast(`${sel.length} Punkte um ${de(dist / 1000, dist < 10000 ? 2 : 1)} km nach ${m[1]}${/^\d/.test(m[1]) ? "°" : ""} verschoben`);
  if (O.edSnap !== false) edReconnect(sel); else edUi();
  return "verschoben";
}
// Nach dem Verschieben: Übergänge zu den nicht gewählten Nachbarn entlang der Wege neu legen (Magnet an)
async function edReconnect(sel) {
  const S2 = new Set(sel), runs = []; let a = -1;
  for (let i = 0; i <= ED.pts.length; i++) { if (S2.has(i)) { if (a < 0) a = i; } else if (a >= 0) { runs.push([a, i - 1]); a = -1; } }
  edBusy(true, "Verbinde die Übergänge entlang der Wege …");
  for (const [lo, hi] of runs.reverse()) {
    if (hi + 1 < ED.pts.length) { const r = await snapReq(ED.pts[hi], ED.pts[hi + 1]); if (r && r.length > 2) ED.pts.splice(hi + 1, 0, ...r.slice(1, -1)); }
    if (lo > 0) { const r = await snapReq(ED.pts[lo - 1], ED.pts[lo]); if (r && r.length > 2) ED.pts.splice(lo, 0, ...r.slice(1, -1)); }
  }
  edBusy(false); ED.selSet.clear(); edUi();
}
// ---- Singletracks (Pfade) orange: aus der Offline-Karte, sonst online (Overpass); ab Zoom 13, je Ausschnitt einmal
var SGL = { box: null, lines: [], busy: false, t: 0, seq: 0, src: "" };
T7.singleResult = (j) => { const o = typeof j === "string" ? JSON.parse(j) : j; if (o.seq !== SGL.seq) return; SGL.busy = false;
  if (o.error) { SGL.t = now() + 60000; return; } SGL.box = SGL.pend; SGL.lines = o.lines || []; SGL.src = "online"; ED.dirty = true; };
function singleView(s, w, n, e) {
  const b = SGL.box; if (b && s >= b[0] && w >= b[1] && n <= b[2] && e <= b[3]) return SGL.lines;
  if (SGL.busy || now() < SGL.t) return SGL.lines;
  const dl = (n - s) * .4, dw = (e - w) * .4, bb = [s - dl, w - dw, n + dl, e + dw]; SGL.t = now() + 1500;
  if (NATIVE && !WEB) {
    const off = call("singletracksOffline", bb[0], bb[1], bb[2], bb[3]);
    if (off && off !== "null") { try { SGL.lines = JSON.parse(off).map((q) => Array.isArray(q) ? { d: -1, c: q } : q); SGL.box = bb; SGL.src = "offline"; return SGL.lines; } catch (er) {} }
  }
  // ohne Offline-Karte: Pfade aus den OpenFreeMap-Vektorkacheln (39-streckenbauer.js) – zuverlässiger als Overpass
  SGL.busy = true; const seq = ++SGL.seq;
  ofmPaths(bb[0], bb[1], bb[2], bb[3]).then((ps) => { if (seq !== SGL.seq) return; SGL.lines = ps.map((q) => ({ d: q.d, c: q.pts.flat() })); SGL.box = bb; SGL.src = "online"; ED.dirty = true; })
    .catch(() => { SGL.t = now() + 30000; }).finally(() => { if (seq === SGL.seq) SGL.busy = false; });
  return SGL.lines;
}
function edDrawSingles(g, w, h) {   // nach Schwierigkeit gefärbt (S0 grün · S1 blau · S2 rot · S3+ schwarz · unbekannt orange), gestrichelt
  const a = edLL(0, h), b = edLL(w, 0), lines = singleView(a[0], a[1], b[0], b[1]); if (!lines.length) return;
  g.save(); g.lineJoin = "round"; g.lineCap = "round";
  const groups = new Map(); for (const L of lines) { const d = L.d == null ? -1 : Math.min(3, L.d); if (!groups.has(d)) groups.set(d, []); groups.get(d).push(L.c); }
  for (const pass of [0, 1]) for (const [d, ls] of groups) { g.beginPath();
    for (const c of ls) for (let k = 0; k < c.length; k += 2) { const [x, y] = edS([c[k], c[k + 1]]); k ? g.lineTo(x, y) : g.moveTo(x, y); }
    if (pass) g.setLineDash([8, 5]); g.strokeStyle = pass ? SB_DCOL(d) : d >= 3 ? "rgba(255,255,255,.85)" : "rgba(50,20,0,.7)"; g.lineWidth = pass ? 3.4 : 6.5; g.stroke(); g.setLineDash([]); }
  g.restore();
}
function edUi() {
  if (!$("p-edit")) return;
  const km = edLen(ED.pts) / 1000;
  $("edName").textContent = (ED.name || "Kein Track") + (ED.saved ? "" : " •");
  $("edStats").innerHTML = ED.pts.length ? `<b>${de(km, km < 100 ? 1 : 0)}</b> km · ${ED.pts.length} Punkte${ED.wpts.length ? ` · ${ED.wpts.length} Wegpunkte` : ""}${ED.saved ? "" : " · nicht gespeichert"}` : "Neu: auf die Karte tippen · oder „Öffnen …“";
  $("edTools").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.t === ED.tool));
  $("edHint").textContent = ED.tool === "wpt" ? "Wegpunkt: auf die Karte tippen" : (ED_TOOLS[ED.tool] || ["", "", ""])[2] + (ED.tool === "erase" || ED.tool === "sel" ? " · Karte verschieben: anderes Werkzeug wählen" : " · ziehen verschiebt die Karte");
  if (ED.selSet.size && ED.pts.length !== ED.selN) ED.selSet.clear();   // Punkte hinzugefügt/gelöscht: alte Auswahl passt nicht mehr
  const ns = ED.selSet.size; $("edSelBar").hidden = !ns;
  if (ns) { const a = [...ED.selSet].sort((x, y) => x - y); let km = 0; for (let k = 1; k < a.length; k++) if (a[k] === a[k - 1] + 1) km += distLL(ED.pts[a[k - 1]][0], ED.pts[a[k - 1]][1], ED.pts[a[k]][0], ED.pts[a[k]][1]);
    $("edSelTxt").textContent = `${ns} Punkt${ns === 1 ? "" : "e"} gewählt${km > 0 ? ` · ${de(km / 1000, 1)} km Strecke` : ""} – mit „Verschieben“ ziehen`; }
  const sg = O.edSingle !== false; $("edSingle").innerHTML = sg ? `🥾 Singletracks: an<br><small style="font-weight:600;opacity:.85">${SB_DLEG}</small>` : "🥾 Singletracks: aus"; $("edSingle").classList.toggle("on", sg);
  const sn = O.edSnap !== false, md = O.edSnapMode || "offroad"; $("edSnap").textContent = !sn ? "🧲 An Wege: aus" : md === "offroad" ? "🧲 Offroad" : md === "single" ? "🧲 Singletrail" : "🧲 Straße"; $("edSnap").classList.toggle("on", sn); $("edSnap").classList.toggle("off", sn && md === "offroad"); $("edSnap").classList.toggle("sgl", sn && md === "single"); $("edSnapAll").disabled = ED.pts.length < 2;
  $("edUndo").disabled = !ED.undo.length; $("edSave").disabled = ED.pts.length < 2; $("edRoute").disabled = ED.pts.length < 2;
  ED.dirty = true;
}
function edLoop() {
  requestAnimationFrame(edLoop);
  if (UI.page !== "edit") return;
  if (!ED.init) { ED.init = true; edCenter(); edUi(); if (!ED.name) ED.name = "Neuer Track"; edUi(); }
  const t = now(); if (!ED.dirty && t - (ED.t || 0) < 400) return; ED.t = t; ED.dirty = false;
  const c = $("edC"); const { g, w, h } = ctx2(c); const [ox, oy] = edOrigin(), z = ED.z, n = 2 ** z;
  const lay = ED.layer || (O.mapStyle === "topo" ? "topo" : "osm"), style = lay === "sathyb" ? "sat" : lay;
  for (let ty = Math.floor(oy / 256); ty <= Math.floor((oy + h) / 256); ty++) { if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(ox / 256); tx <= Math.floor((ox + w) / 256); tx++) { const xx = ((tx % n) + n) % n;
      const t2 = getTile(style, z, xx, ty); if (t2.ok) g.drawImage(t2.img, tx * 256 - ox, ty * 256 - oy, 256, 256); else ED.dirty = true;
      if (lay === "sathyb") { const t3 = getTile("lbl", z, xx, ty); if (t3.ok) g.drawImage(t3.img, tx * 256 - ox, ty * 256 - oy, 256, 256); } } }
  if (z >= 13 && O.edSingle !== false) edDrawSingles(g, w, h);
  if (z >= 10 && O.edMtb !== false && typeof edDrawMtb === "function") edDrawMtb(g, w, h);   // ausgeschilderte MTB-Strecken (pink)
  if (typeof sbDraw === "function") sbDraw(g);   // Vorschläge des Streckenbauers
  // Track
  if (ED.pts.length > 1) { g.lineJoin = "round"; g.lineCap = "round"; g.beginPath(); ED.pts.forEach((p, i) => { const [x, y] = edS(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.strokeStyle = "#fff"; g.lineWidth = 8; g.stroke(); g.strokeStyle = "#e5482f"; g.lineWidth = 4.5; g.stroke(); }
  // Punkte: alle, wenn sie nicht zu dicht liegen; sonst nur Anfang/Ende
  const showV = ED.tool !== "add" || (O.edSnap === false && ED.pts.length < 300); let lastX = -99, lastY = -99;
  if (showV) ED.pts.forEach((p, i) => { const [x, y] = edS(p); if (x < -10 || y < -10 || x > w + 10 || y > h + 10) return; if (Math.hypot(x - lastX, y - lastY) < 9 && i !== ED.sel) return; lastX = x; lastY = y;
    g.beginPath(); g.arc(x, y, i === ED.sel ? 8 : 4.5, 0, 7); g.fillStyle = i === ED.sel ? "#1474ff" : "#fff"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#e5482f"; g.stroke(); });
  if (ED.selSet.size) { g.lineCap = "round"; g.strokeStyle = "#1474ff"; g.lineWidth = 7; g.beginPath(); for (let i = 1; i < ED.pts.length; i++) if (ED.selSet.has(i) && ED.selSet.has(i - 1)) { const [x1, y1] = edS(ED.pts[i - 1]), [x2, y2] = edS(ED.pts[i]); g.moveTo(x1, y1); g.lineTo(x2, y2); } g.stroke();
    let lx2 = -99, ly2 = -99; for (const i of ED.selSet) { const q = ED.pts[i]; if (!q) continue; const [x, y] = edS(q); if (Math.hypot(x - lx2, y - ly2) < 6) continue; lx2 = x; ly2 = y; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fillStyle = "#1474ff"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke(); } }
  if (ED.selDrag && ED.selDrag.moved) { g.beginPath(); g.arc(ED.selDrag.cx, ED.selDrag.cy, ED_BRUSH, 0, 7); g.fillStyle = "rgba(20,116,255,.18)"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#1474ff"; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); }
  if (ED.erase) { g.fillStyle = "rgba(120,120,120,.85)"; for (const i of ED.erase.pts) { const q = ED.pts[i]; if (!q) continue; const [x, y] = edS(q); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    g.beginPath(); g.arc(ED.erase.x, ED.erase.y, ED_BRUSH, 0, 7); g.fillStyle = "rgba(255,255,255,.25)"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#333"; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); }
  if (ED.pend) { const [a, b] = ED.pend, [x1, y1] = edS(a), [x2, y2] = edS(b); g.save(); g.setLineDash([8, 6]); g.strokeStyle = "#7b3fe4"; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.restore(); ED.dirty = true; }
  if (z >= 13 && O.obstShow !== false) { const a = edLL(0, h), b = edLL(w, 0); for (const [la, lo, kind, why] of obstaclesView(a[0], a[1], b[0], b[1])) { const [x, y] = edS([la, lo]); if (x > -20 && y > -20 && x < w + 20 && y < h + 20) obstIcon(g, x, y, kind, String(why || "").split("|")[0], z >= 15 ? 1.1 : .9, z >= 16); } }
  if (ED.mark) { const [x, y] = edS(ED.mark); g.beginPath(); g.arc(x, y, 14, 0, 7); g.lineWidth = 4; g.strokeStyle = "#1474ff"; g.stroke(); g.font = "800 13px Inter, sans-serif"; g.textAlign = "left"; g.lineWidth = 3.5; g.strokeStyle = "#fff"; g.strokeText(ED.mark[2], x + 18, y + 5); g.fillStyle = "#0b3a8a"; g.fillText(ED.mark[2], x + 18, y + 5); }
  const mark = (p, col, txt) => { const [x, y] = edS(p); g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 3; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.font = "800 12px Inter, sans-serif"; g.textAlign = "center"; g.fillText(txt, x, y + 4); };
  if (ED.pts.length) mark(ED.pts[0], "#1f9d50", "S"); if (ED.pts.length > 1) mark(ED.pts[ED.pts.length - 1], "#c62828", "Z");
  for (const wp of ED.wpts) { const [x, y] = edS(wp); g.fillStyle = "#1474ff"; g.font = "800 18px Inter, sans-serif"; g.textAlign = "center"; g.fillText("⚑", x, y); g.font = "700 12px Inter, sans-serif"; g.lineWidth = 3; g.strokeStyle = "#fff"; g.strokeText(wp[2] || "", x, y + 16); g.fillStyle = "#111"; g.fillText(wp[2] || "", x, y + 16); }
  g.font = "600 10px Inter, sans-serif"; g.textAlign = "right"; g.fillStyle = "#333"; g.fillText(style === "sat" ? "© Esri, Maxar, Earthstar Geographics" : style === "topo" ? "© OpenStreetMap · OpenTopoMap" : "© OpenStreetMap-Mitwirkende", w - 6, h - 5);
}
setTimeout(edBuild, 0);

// ---------------------------------------------------------------- Modul 39-streckenbauer.js
// ============================================================ Streckenbauer (GPX-Editor): Hard-Enduro/MTB-Runden mit viel Singletrack und Steilstücken
// ===== Streckenbauer-Kern (gleich im Tablet-Editor und im Web-Editor; Quelle: tools/streckenbauer-kern.js) =====
// Baut Rundstrecken mit möglichst viel Singletrack und steilen Stücken, abseits von Waldautobahnen, Asphalt und Ortschaften.
// Ablauf: 1) Pfade im Umkreis holen (Overpass, nur Mittelpunkte) · 2) mehrere Schleifen mit Ankerpunkten auf guten Pfaden routen
// (Valhalla: MTB = Fahrrad „Mountain“, Enduro = Motorrad mit Feldwegen, beide beachten Fahrverbote) · 3) jede Schleife mit
// trace_attributes bewerten (Wegart, Belag, Steigung, Bebauungsdichte, Doppelungen) · 4) beste zuerst.
const SB_HOME = [50.9256, 7.9339]; // @HOME Heimatgebiet der eigenen App (Freunde-Fassung: null = überall)
const SB_HOME_NAME = "Oberholzklau"; // @HOME
const SB_RADIUS_KM = 100;                    // Gebiet um den Heimatort
const sbDist = (a, b) => { const r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r, s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(s)); };
function sbDec6(s) { const out = []; let i = 0, la = 0, lo = 0; while (i < s.length) { for (const k of [0, 1]) { let sh = 0, r = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lo += d; else la += d; } out.push([+(la / 1e6).toFixed(6), +(lo / 1e6).toFixed(6)]); } return out; }
function sbEnc6(pts) { let out = "", pla = 0, plo = 0; const enc = (v) => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { out += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } out += String.fromCharCode(v + 63); };
  for (const [a, b] of pts) { const la = Math.round(a * 1e6), lo = Math.round(b * 1e6); enc(la - pla); enc(lo - plo); pla = la; plo = lo; } return out; }
// ---- Pfade aus OpenFreeMap-Vektorkacheln (OpenMapTiles-Schema, Ebene „transportation“, Klasse „path“) – frei, ohne Schlüssel, per CDN
// Ersetzt Overpass für Singletracks (Overpass ist oft überlastet). Daten © OpenMapTiles, © OpenStreetMap-Mitwirkende.
const OFM = { url: null, tiles: new Map() };
function mvtRead(buf) {   // minimaler Protobuf-/MVT-Leser: nur was für Linien gebraucht wird
  const u8 = new Uint8Array(buf); let pos = 0;
  const varint = () => { let r = 0, s = 0, b; do { b = u8[pos++]; r += (b & 127) * 2 ** s; s += 7; } while (b >= 128); return r; };
  const skip = (t) => { if (t === 0) varint(); else if (t === 1) pos += 8; else if (t === 2) pos += varint(); else if (t === 5) pos += 4; };
  const str = (end) => new TextDecoder().decode(u8.subarray(pos, end));
  const layers = [];
  while (pos < u8.length) { const k = varint(), f = k >> 3, t = k & 7;
    if (f === 3 && t === 2) { const len = varint(), end = pos + len, L = { name: "", keys: [], vals: [], feats: [], extent: 4096 };
      while (pos < end) { const k2 = varint(), f2 = k2 >> 3, t2 = k2 & 7;
        if (f2 === 1) { const l = varint(); L.name = str(pos + l); pos += l; }
        else if (f2 === 3) { const l = varint(); L.keys.push(str(pos + l)); pos += l; }
        else if (f2 === 4) { const l = varint(), e2 = pos + l; let v = null; while (pos < e2) { const k3 = varint(), f3 = k3 >> 3, t3 = k3 & 7; if (f3 === 1) { const l3 = varint(); v = str(pos + l3); pos += l3; } else if (f3 >= 4 && f3 <= 6) { v = varint(); } else if (f3 === 7) v = !!varint(); else skip(t3); } L.vals.push(v); }
        else if (f2 === 5) L.extent = varint();
        else if (f2 === 2) { const l = varint(), e2 = pos + l, F = { tags: [], type: 0, geom: [] }; while (pos < e2) { const k3 = varint(), f3 = k3 >> 3, t3 = k3 & 7;
            if (f3 === 2) { const l3 = varint(), e3 = pos + l3; while (pos < e3) F.tags.push(varint()); } else if (f3 === 3) F.type = varint(); else if (f3 === 4) { const l3 = varint(), e3 = pos + l3; while (pos < e3) F.geom.push(varint()); } else skip(t3); }
          L.feats.push(F); }
        else skip(t2); }
      layers.push(L); }
    else skip(t); }
  return layers;
}
async function ofmTile(z, x, y) {
  const key = z + "/" + x + "/" + y; if (OFM.tiles.has(key)) return OFM.tiles.get(key);
  if (!OFM.url) { const tj = await (await fetch("https://tiles.openfreemap.org/planet")).json(); OFM.url = tj.tiles[0]; }
  const buf = await (await fetch(OFM.url.replace("{z}", z).replace("{x}", x).replace("{y}", y))).arrayBuffer();
  const out = []; const n = 2 ** z;
  for (const L of mvtRead(buf)) { if (L.name !== "transportation") continue;
    for (const F of L.feats) { if (F.type !== 2) continue; const tg = {}; for (let i = 0; i < F.tags.length; i += 2) tg[L.keys[F.tags[i]]] = L.vals[F.tags[i + 1]];
      // Flowtrails sind oft als Radweg (cycleway, leisure=track) eingetragen: mit MTB-Skala und unbefestigt zählen sie mit
      const mtbT = tg.mtb_scale != null && tg.mtb_scale !== "";
      if (tg.class !== "path" || !(/^(path|bridleway)$/.test(tg.subclass || "path") || (mtbT && /^(cycleway|footway)$/.test(tg.subclass)))) continue;
      if (tg.surface === "paved" || (tg.bicycle === "designated" && !mtbT)) continue;   // asphaltierte Wege und ausgewiesene Radwege an Straßen sind keine Singletrails
      let cx = 0, cy = 0, i = 0, line = null; const lines = [];
      while (i < F.geom.length) { const cmd = F.geom[i] & 7, cnt = F.geom[i] >> 3; i++;
        for (let c = 0; c < cnt; c++) { if (cmd === 7) break; const dx = F.geom[i++], dy = F.geom[i++]; cx += (dx >> 1) ^ -(dx & 1); cy += (dy >> 1) ^ -(dy & 1);
          const wx = (x + cx / L.extent) / n, wy = (y + cy / L.extent) / n, p = [+(Math.atan(Math.sinh(Math.PI * (1 - 2 * wy))) * 180 / Math.PI).toFixed(6), +(wx * 360 - 180).toFixed(6)];
          if (cmd === 1) { line = [p]; lines.push(line); } else if (cmd === 2 && line) line.push(p); } }
      const dd = tg.mtb_scale != null && tg.mtb_scale !== "" ? Math.min(6, parseInt(tg.mtb_scale, 10) || 0) : -1;
      for (const l of lines) if (l.length > 1) out.push({ pts: l, d: dd, sub: tg.subclass || "path", mtb: tg.mtb_scale || "", surface: tg.surface || "", bicycle: tg.bicycle || "", access: tg.access || "" }); } }
  OFM.tiles.set(key, out); if (OFM.tiles.size > 400) OFM.tiles.delete(OFM.tiles.keys().next().value);
  return out;
}
// Pfade im Ausschnitt [S, W, N, E] (Zoom-14-Kacheln, höchstens ~120 Kacheln)
async function ofmPaths(s, w, n, e) {
  const z = 14, N = 2 ** z, tx = (lon) => Math.floor((lon + 180) / 360 * N), ty = (lat) => Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * N);
  const x0 = tx(w), x1 = tx(e), y0 = ty(n), y1 = ty(s); if ((x1 - x0 + 1) * (y1 - y0 + 1) > 260) throw new Error("Ausschnitt zu groß");
  const jobs = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push([x, y]);
  const out = []; for (let i = 0; i < jobs.length; i += 6) { const part = await Promise.all(jobs.slice(i, i + 6).map(([x, y]) => ofmTile(z, x, y).catch(() => []))); for (const p of part) out.push(...p); }
  return out;
}
// Pfade im Korridor entlang eines Tracks (nur die Kacheln, die der Korridor berührt; höchstens ~300)
async function ofmPathsAlong(pts, corrM) {
  const z = 14, N = 2 ** z, tx = (lon) => Math.floor((lon + 180) / 360 * N), ty = (lat) => Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * N);
  const set = new Set(); let last = null;
  for (const p of pts) { if (last && sbDist(last, p) < 400) continue; last = p; const dl = corrM / 110540, dw = corrM / (111320 * Math.cos(p[0] * Math.PI / 180));
    for (let x = tx(p[1] - dw); x <= tx(p[1] + dw); x++) for (let y = ty(p[0] + dl); y <= ty(p[0] - dl); y++) set.add(x + "/" + y); }
  if (set.size > 300) throw new Error("Track zu lang für den Umbau (Korridor zu groß)");
  const jobs = [...set].map((k) => k.split("/").map(Number)), out = [];
  for (let i = 0; i < jobs.length; i += 6) { const part = await Promise.all(jobs.slice(i, i + 6).map(([x, y]) => ofmTile(z, x, y).catch(() => []))); for (const q of part) out.push(...q); }
  return out;
}
function sbDec5(s) { const out = []; let i = 0, la = 0, lo = 0; while (i < s.length) { for (const k of [0, 1]) { let sh = 0, r = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lo += d; else la += d; } out.push([la / 1e5, lo / 1e5]); } return out; }
// Strava-Segmente (beliebt, oft genau die Trails, die Leute fahren) → Wege mit hohem Gewicht; steile Segmente zählen mehr
async function sbMtbWays(s, w, n, e, progress) {
  try { progress("Suche ausgeschilderte MTB-Strecken …"); const rs = await wmtRoutes(s, w, n, e); const ways = [];
    for (const r of rs) for (const l of r.lines) { if (l.length < 2) continue; let len = 0; for (let i = 1; i < l.length; i++) len += sbDist(l[i - 1], l[i]); if (len < 300) continue;
      ways.push({ a: l[0], b: l[l.length - 1], m: l[Math.floor(l.length / 2)], len, mtbRoute: r.name, w: 4 + Math.min(2, len / 1500) }); }
    return ways; } catch (er) { return []; }
}
async function sbStravaWays(api, s, w, n, e, grid, progress) {
  if (!api.segments) return [];
  try { progress("Frage beliebte Strava-Segmente ab …"); const segs = await api.segments(s, w, n, e, grid);
    return segs.map((sg) => { const g = sbDec5(sg.pts || ""); if (g.length < 2) return null; return { a: g[0], b: g[g.length - 1], m: g[Math.floor(g.length / 2)], len: sg.km * 1000, strava: sg.name, w: 2 + Math.min(3, Math.abs(sg.grade) / 4) + (sg.climb || 0) * .5 }; }).filter(Boolean);
  } catch (er) { progress("Strava nicht erreichbar – nur Kartenpfade …"); return []; }
}
// Pfade → Streckenbauer-Format (Enden, Mitte, Länge, Gewicht); Rad-Verbote und gesperrte Wege raus
function sbWaysFrom(paths, minLen) {
  const ways = [];
  for (const p of paths) { if (p.bicycle === "no" || /^(no|private)$/.test(p.access)) continue; const g = p.pts; let len = 0; for (let i = 1; i < g.length; i++) len += sbDist(g[i - 1], g[i]); if (len < minLen) continue;
    ways.push({ a: g[0], b: g[g.length - 1], m: g[Math.floor(g.length / 2)], len, w: Math.min(3, len / 600) + (p.mtb ? 1 + Math.min(3, parseFloat(p.mtb) || 0) : 0) + (p.surface === "unpaved" ? .7 : 0) }); }
  return ways;
}
// Farbe je MTB-Schwierigkeit (Singletrail-Skala): S0 grün · S1 blau · S2 rot · S3+ schwarz · unbekannt orange
const SB_DCOL = (d) => d < 0 ? "#ff7a00" : d === 0 ? "#2fbf71" : d === 1 ? "#1f7bff" : d === 2 ? "#e5392b" : "#111111";
const SB_DLEG = "S0 grün · S1 blau · S2 rot · S3+ schwarz · ohne Angabe orange";
const SB_SINGLE = /^(path|mountain_bike|footway|bridleway|steps|pedestrian)$/;
function sbScore(edges, pts, wantKm) {
  let L = 0, single = 0, track = 0, paved = 0, urban = 0, steep = 0, climb = 0, maxG = 0, sac = 0;
  for (const e of edges) { const l = e.length || 0; L += l; const g = e.weighted_grade || 0, srf = e.surface || "", use = e.use || "";
    if (SB_SINGLE.test(use) && !/^paved/.test(srf)) single += l;
    if (use === "track") track += l;
    if (/^paved/.test(srf) && !SB_SINGLE.test(use) && use !== "track") paved += l;   // Asphalt-Straßen (asphaltierte Waldwege zählen bei „Waldweg“)
    if ((e.density || 0) >= 7) urban += l;
    if (Math.abs(g) >= 10 || (e.max_upward_grade || 0) >= 18 || (e.max_downward_grade || 0) <= -18) steep += l;
    if (g > 0) climb += g * l * 10; maxG = Math.max(maxG, e.max_upward_grade || 0, -(e.max_downward_grade || 0)); sac = Math.max(sac, e.sac_scale || 0); }
  const cells = new Map(); let dup = 0; for (let i = 0; i < pts.length; i += 3) { const k = (pts[i][0] * 3000 | 0) + ":" + (pts[i][1] * 3000 | 0); const c = cells.get(k) || 0; if (c && i - c > 30) dup++; if (!c) cells.set(k, i); }
  const over = dup / Math.max(1, pts.length / 3), km = L, f = (x) => x / Math.max(.001, L);
  const score = 100 * (3 * f(single) + 2.5 * f(steep) - 1.2 * f(track) - 2 * f(urban) - 1.5 * f(paved) - 2 * over) - 40 * Math.abs(km / wantKm - 1);
  return { km, climb: Math.round(climb), single: f(single), track: f(track), paved: f(paved), urban: f(urban), steepKm: steep, over, maxG, sac, score };
}
// Route über beliebig viele Wegpunkte: der Server erlaubt höchstens 10 je Anfrage → in Stücken, die sich die Enden teilen
async function sbRoute(api, wps, costing) {
  // Wegpunkte, die fast aufeinander liegen, zusammenfassen: Valhalla bricht sonst mit „leg_shape_index not set“ ab
  const w2 = []; wps.forEach((p, i) => { if (!w2.length || i === wps.length - 1 || sbDist(w2[w2.length - 1], p) > 25) w2.push(p); }); wps = w2;
  let pts = [];
  for (let i = 0; i < wps.length - 1; i += 9) { const chunk = wps.slice(i, i + 10); if (chunk.length < 2) break;
    const req = (thru) => api.route(Object.assign({ locations: chunk.map((p, k) => ({ lat: p[0], lon: p[1], type: thru && k > 0 && k < chunk.length - 1 ? "through" : "break" })), directions_options: { narrative: false } }, costing));
    let r; try { r = await req(true); } catch (e) { r = null; }
    if (!r || !r.trip) r = await req(false);   // zweiter Versuch ohne Durchfahrtspunkte
    if (!r || !r.trip) throw new Error("keine Route");
    const seg = r.trip.legs.flatMap((l, k) => { const d = sbDec6(l.shape); return k ? d.slice(1) : d; }); pts = pts.length ? pts.concat(seg.slice(1)) : seg; }
  return pts;
}
// api: { route(body) → Promise<json>, trace(body) → Promise<json>, overpass(query) → Promise<json> } · o: { start, km, mode: "mtb"|"enduro", n }
async function sbBuild(api, o, progress) {
  if (SB_HOME && sbDist(o.start, SB_HOME) > SB_RADIUS_KM * 1000) throw new Error(`Der Start liegt außerhalb von ${SB_RADIUS_KM} km um ${SB_HOME_NAME} – Karte dorthin schieben oder „Start: ${SB_HOME_NAME}“ wählen`);
  const R = o.km / (2 * Math.PI) * .8 * 1000, kx = 111320 * Math.cos(o.start[0] * Math.PI / 180), ky = 110540;
  const off = (p, dx, dy) => [p[0] + dy / ky, p[1] + dx / kx];
  // Pfade mit Geometrie: jede Runde fährt ausgewählte Pfade komplett von einem Ende zum anderen (nicht nur ihre Mitte)
  let ways = [];
  if (o.mode === "mtb") {
    progress("Suche Singletrails im Umkreis …");
    const r = R * 1.9, s = off(o.start, -r, -r), n = off(o.start, r, r);
    try { ways = sbWaysFrom(await ofmPaths(s[0], s[1], n[0], n[1]), 250).concat(await sbStravaWays(api, s[0], s[1], n[0], n[1], 4, progress), await sbMtbWays(s[0], s[1], n[0], n[1], progress), await sbInofWays(api, s[0], s[1], n[0], n[1], progress));
    } catch (e) { progress("Singletrails gerade nicht abrufbar – baue ohne …"); }
  }
  const costing = o.mode === "mtb"
    ? { costing: "bicycle", costing_options: { bicycle: { bicycle_type: "Mountain", use_roads: 0, use_hills: 1, avoid_bad_surfaces: 0, use_living_streets: 0 } } }
    : { costing: "motorcycle", costing_options: { motorcycle: { use_trails: 1, use_highways: 0, use_primary: 0, use_tolls: 0 } } };
  const res = [];
  for (let c = 0; c < o.n; c++) {
    progress(`Baue Strecke ${c + 1} von ${o.n} …`);
    const rot = Math.random() * 2 * Math.PI, wps = [o.start];
    if (ways.length) {
      // Pfad-Hüpfen: vom Ende eines Pfads zum nächsten guten Pfad in der Nähe, im Uhrzeigersinn um einen gedachten Mittelpunkt,
      // bis die Länge fast erreicht ist – kurze Verbindungen, viel Singletrail
      const ctr = off(o.start, Math.cos(rot) * R, Math.sin(rot) * R), ang = (p) => Math.atan2((p[0] - ctr[0]) * ky, (p[1] - ctr[1]) * kx);
      const a0 = ang(o.start), used = new Set(); let pos = o.start, est = 0, turned = 0, lastA = a0;
      while (est < o.km * 1000 * .72 && wps.length < 40) {
        let best = -1, bs = -Infinity, bestEnds = null;
        ways.forEach((wy, wi) => { if (used.has(wi)) return; const dA = sbDist(pos, wy.a), dB = sbDist(pos, wy.b), d = Math.min(dA, dB); if (d > 3500) return;
          const [e1, e2] = dA <= dB ? [wy.a, wy.b] : [wy.b, wy.a]; let prog = ang(e2) - lastA; while (prog > Math.PI) prog -= 2 * Math.PI; while (prog < -Math.PI) prog += 2 * Math.PI;
          if (prog > .9) return;   // nicht quer über die Runde springen
          const rDev = Math.abs(sbDist(ctr, wy.m) - R) / R, sc = wy.w * wy.len / (d + 250) * (prog > -.05 ? 1 + 2 * prog : .1) / (1 + rDev * 1.5) * (.8 + Math.random() * .4);
          if (sc > bs) { bs = sc; best = wi; bestEnds = [e1, e2, d, prog]; } });
        if (best < 0) break;
        used.add(best); const [e1, e2, d, prog] = bestEnds; wps.push(e1, e2); est += d * 1.4 + ways[best].len; pos = e2; turned += Math.max(0, Math.min(.9, prog)); lastA = ang(e2);
        if (turned > 2 * Math.PI * .85) break;
      }
    } else {
      const k = 3 + (c % 2), center = off(o.start, Math.cos(rot) * R, Math.sin(rot) * R);
      for (let i = 1; i <= k; i++) { const a = rot + Math.PI + i * 2 * Math.PI / (k + 1) + (Math.random() - .5) * .6, rr = R * (.7 + Math.random() * .5); wps.push(off(center, Math.cos(a) * rr, Math.sin(a) * rr)); }
    }
    wps.push(o.start);
    let pts; try { pts = await sbRoute(api, wps, costing); } catch (e) { continue; } if (pts.length < 2) continue;
    let edges = [];
    const attrs = ["edge.use", "edge.surface", "edge.length", "edge.density", "edge.weighted_grade", "edge.max_upward_grade", "edge.max_downward_grade", "edge.sac_scale"];
    for (const match of ["edge_walk", "map_snap"]) { try { const t = await api.trace(Object.assign({ encoded_polyline: sbEnc6(pts), shape_match: match, filters: { action: "include", attributes: attrs } }, costing)); edges = t.edges || []; if (edges.length) break; } catch (e) {} }
    if (!edges.length) continue;
    res.push(Object.assign({ pts, wps }, sbScore(edges, pts, o.km)));
  }
  return res.sort((a, b) => b.score - a.score);
}
// ---- Vorhandenen Track auf Hard-Enduro/MTB umbauen: Verlauf grob behalten, nahe Singletrails einbauen.
// Varianten: Korridor 0,6 / 1,2 / 2 km neben dem Original. Jeder Abschnitt (≈ 3 km) bekommt bis zu 2 Pfade, die komplett gefahren werden.
async function sbRebuild(api, o, progress) {
  const src = o.pts; if (!src || src.length < 2) throw new Error("Erst einen Track öffnen oder zeichnen");
  const inArea = SB_HOME ? src.filter((p, i) => i % 10 === 0 && sbDist(p, SB_HOME) <= SB_RADIUS_KM * 1000).length / Math.ceil(src.length / 10) : 1;
  if (inArea < .8) throw new Error(`Der Track liegt nicht (überwiegend) im Gebiet ${SB_RADIUS_KM} km um ${SB_HOME_NAME}`);
  let a = 90, b = -90, c = 180, d = -180; for (const p of src) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }
  if ((b - a) > .9 || (d - c) > 1.4) throw new Error("Track zu groß für den Umbau (höchstens ca. 90 km Ausdehnung)");
  const costing = o.mode === "mtb"
    ? { costing: "bicycle", costing_options: { bicycle: { bicycle_type: "Mountain", use_roads: 0, use_hills: 1, avoid_bad_surfaces: 0, use_living_streets: 0 } } }
    : { costing: "motorcycle", costing_options: { motorcycle: { use_trails: 1, use_highways: 0, use_primary: 0, use_tolls: 0 } } };
  const attrs = ["edge.use", "edge.surface", "edge.length", "edge.density", "edge.weighted_grade", "edge.max_upward_grade", "edge.max_downward_grade", "edge.sac_scale"];
  const score = async (pts, want) => { for (const m of ["map_snap", "edge_walk"]) { try { const t = await api.trace(Object.assign({ encoded_polyline: sbEnc6(pts.length > 3000 ? pts.filter((_, i) => i % Math.ceil(pts.length / 3000) === 0) : pts), shape_match: m, filters: { action: "include", attributes: attrs } }, costing)); if (t.edges && t.edges.length) return sbScore(t.edges, pts, want); } catch (e) {} } return null; };
  let srcLen = 0; for (let i = 1; i < src.length; i++) srcLen += sbDist(src[i - 1], src[i]);
  progress("Bewerte den Original-Track …");
  const orig = await score(src, srcLen / 1000);
  let ways = [];
  if (o.mode === "mtb") {
    progress("Suche Singletrails entlang des Tracks …");
    try { ways = sbWaysFrom(await ofmPathsAlong(src, 2200), 200).concat(await sbStravaWays(api, a - .02, c - .03, b + .02, d + .03, 4, progress), await sbMtbWays(a - .02, c - .03, b + .02, d + .03, progress), await sbInofWays(api, a - .02, c - .03, b + .02, d + .03, progress));
    } catch (e) { throw new Error("Singletrails gerade nicht abrufbar (Server ausgelastet) – später noch einmal"); }
    if (!ways.length) throw new Error("Keine Singletrails entlang dieses Tracks gefunden");
  }
  // Stützpunkte des Originals alle ~3 km
  const anchors = [src[0]]; let acc = 0; for (let i = 1; i < src.length; i++) { acc += sbDist(src[i - 1], src[i]); if (acc >= 3000) { anchors.push(src[i]); acc = 0; } } if (anchors[anchors.length - 1] !== src[src.length - 1]) anchors.push(src[src.length - 1]);
  const res = [];
  for (const [vi, corr] of [[0, 600], [1, 1200], [2, 2000]]) {
    progress(`Baue Variante ${vi + 1} von 3 (bis ${corr >= 1000 ? (corr / 1000).toString().replace(".", ",") + " km" : corr + " m"} neben dem Original) …`);
    const wps = [anchors[0]], used = new Set();
    for (let s2 = 1; s2 < anchors.length; s2++) {
      const A = anchors[s2 - 1], B = anchors[s2], segL = sbDist(A, B) || 1;
      // Pfade nahe dem Abschnitt, nach Lage entlang des Abschnitts sortiert
      const kx2 = 111320 * Math.cos(A[0] * Math.PI / 180), ky2 = 110540, ax = 0, ay = 0, bx = (B[1] - A[1]) * kx2, by = (B[0] - A[0]) * ky2, L2 = bx * bx + by * by || 1;
      const near = [];
      ways.forEach((wy, wi) => { if (used.has(wi)) return; const mx = (wy.m[1] - A[1]) * kx2, my = (wy.m[0] - A[0]) * ky2, u = (mx * bx + my * by) / L2; if (u < -.1 || u > 1.1) return;
        const dd = Math.hypot(mx - u * bx, my - u * by); if (dd > corr) return; near.push({ wi, u, sc: wy.w / (1 + dd / (corr * .6)) }); });
      near.sort((x, y) => y.sc - x.sc); const pick = near.slice(0, segL > 2500 ? 2 : 1).sort((x, y) => x.u - y.u);
      for (const pk of pick) { used.add(pk.wi); const wy = ways[pk.wi], prev = wps[wps.length - 1]; const [e1, e2] = sbDist(prev, wy.a) <= sbDist(prev, wy.b) ? [wy.a, wy.b] : [wy.b, wy.a]; wps.push(e1, e2); }
      wps.push(B);
    }
    let pts = [], ok = true; try { pts = await sbRoute(api, wps, costing); } catch (e) { ok = false; }
    if (!ok || pts.length < 2) continue;
    const sc = await score(pts, srcLen / 1000); if (!sc) continue;
    res.push(Object.assign({ pts, wps, variant: ["nah am Original", "mittel", "weit"][vi] }, sc));
  }
  return { orig, res: res.sort((x, y) => y.score - x.score) };
}
const sbPct = (x) => Math.round(x * 100) + " %";
const sbLabel = (r) => `${r.km.toFixed(1).replace(".", ",")} km · ↑ ${r.climb} m · Singletrack ${sbPct(r.single)} · steil ${r.steepKm.toFixed(1).replace(".", ",")} km`;
const sbSub = (r) => `Waldweg ${sbPct(r.track)} · Asphalt ${sbPct(r.paved)} · Ort ${sbPct(r.urban)} · max. ${Math.round(r.maxG)} % Steigung${r.over > .05 ? ` · ${sbPct(r.over)} doppelt` : ""}`;
// ---- Ausgeschilderte MTB-Strecken (OpenStreetMap route=mtb über Waymarked Trails) – pink auf der Karte, bevorzugt im Streckenbauer
// Geometrie kommt in Web-Mercator-Metern; je Route einmal laden und merken (auch im Browser-Speicher, 7 Tage).
const WMT = { list: new Map(), det: new Map(), busy: false };
const SB_MTB_COL = "#ff2d95";
const wmtM = (lon, lat) => [lon * 20037508.34 / 180, Math.log(Math.tan((90 + lat) * Math.PI / 360)) * 20037508.34 / Math.PI];
const wmtLL = (x, y) => [+(Math.atan(Math.exp(y * Math.PI / 20037508.34)) * 360 / Math.PI - 90).toFixed(6), +(x * 180 / 20037508.34).toFixed(6)];
function wmtCollect(node, out) { if (!node || typeof node !== "object") return; if (node.geometry && node.geometry.type === "LineString") out.push(node.geometry.coordinates.map(([x, y]) => wmtLL(x, y)));
  for (const k of Object.keys(node)) { const v = node[k]; if (Array.isArray(v)) v.forEach((c) => wmtCollect(c, out)); else if (v && typeof v === "object" && k !== "geometry") wmtCollect(v, out); } }
async function wmtRoute(id) {
  if (WMT.det.has(id)) return WMT.det.get(id);
  try { const c = JSON.parse(localStorage.getItem("wmt" + id) || "null"); if (c && Date.now() - c.t < 7 * 864e5) { WMT.det.set(id, c.r); return c.r; } } catch (e) {}
  const j = await (await fetch("https://mtb.waymarkedtrails.org/api/v1/details/relation/" + id)).json();
  const lines = []; wmtCollect(j.route, lines);
  const r = { id, name: j.name || j.ref || "MTB-Strecke", ref: j.ref || "", lines: lines.map((l) => l.filter((_, i) => i % 2 === 0 || i === l.length - 1)) };
  WMT.det.set(id, r); try { localStorage.setItem("wmt" + id, JSON.stringify({ t: Date.now(), r })); } catch (e) {}
  return r;
}
// MTB-Strecken im Ausschnitt [S, W, N, E] → [{id, name, ref, lines}]
async function wmtRoutes(s, w, n, e) {
  const [x1, y1] = wmtM(w, s), [x2, y2] = wmtM(e, n), key = [x1, y1, x2, y2].map((v) => Math.round(v / 2000)).join(",");
  let ids = WMT.list.get(key);
  if (!ids) { const j = await (await fetch(`https://mtb.waymarkedtrails.org/api/v1/list/by_area?bbox=${x1.toFixed(0)},${y1.toFixed(0)},${x2.toFixed(0)},${y2.toFixed(0)}&limit=40`)).json(); ids = (j.results || []).map((r) => r.id); WMT.list.set(key, ids); }
  const out = []; for (let i = 0; i < Math.min(ids.length, 30); i += 4) { const part = await Promise.all(ids.slice(i, i + 4).map((id) => wmtRoute(id).catch(() => null))); out.push(...part.filter(Boolean)); }
  return out;
}
// ---- Inoffizielle MTB-Trails aus OpenStreetMap (keine Routen-Relation, aber benannt, als Flowtrail/Rennstrecke oder mit mtb=*)
// sowie eigene Trails, die man selbst einträgt (z. B. wenn ein Flowtrail noch nicht in OSM steht) → violett / türkis
const INOF = { box: new Map() }, SB_INOF_COL = "#8e24ff", SB_OWN_COL = "#00b8d4";
async function inofTrails(overpass, s, w, n, e) {
  const key = [s, w, n, e].map((v) => (Math.round(v * 20) / 20).toFixed(2)).join(","); if (INOF.box.has(key)) return INOF.box.get(key);
  try { const c = JSON.parse(localStorage.getItem("inof3" + key) || "null"); if (c && Date.now() - c.t < 7 * 864e5) { INOF.box.set(key, c.r); return c.r; } } catch (er) {}
  const out = await inofFetch(overpass, s, w, n, e);
  INOF.box.set(key, out); try { localStorage.setItem("inof3" + key, JSON.stringify({ t: Date.now(), r: out })); } catch (er) {}
  return out;
}
async function inofFetch(overpass, s, w, n, e) {
  const bb = `(${s.toFixed(4)},${w.toFixed(4)},${n.toFixed(4)},${e.toFixed(4)})`, hw = `["highway"~"^(path|track|cycleway|footway|bridleway)$"]`, nopave = `["surface"!~"^(asphalt|paved|concrete|paving_stones)$"]`;
  const ok = `["bicycle"!="no"]["access"!~"^(no|private)$"]`, soft = `["surface"~"^(ground|dirt|earth|rock|roots|mud|grass|gravel|pebblestone|unpaved)$"]`;
  const q = `[out:json][timeout:50];(` +
    `way${hw}["mtb:scale"]["name"]${bb};` +                                                   // benannte Trails mit MTB-Skala
    `way["highway"~"^(path|footway|bridleway)$"]["mtb:scale"~"^[1-6]"]${ok}${bb};` +           // unbenannte Pfade ab S1
    `way["highway"="path"]["sac_scale"~"^(mountain_hiking|demanding_mountain_hiking|alpine_hiking)$"]${ok}${bb};` +   // Bergpfade (Schwierigkeit geschätzt)
    `way["highway"="path"]["smoothness"~"^(very_bad|horrible|very_horrible|impassable)$"]${soft}${ok}${bb};` +     // ruppige Naturpfade
    `way["highway"="path"]["trail_visibility"~"^(bad|horrible|no)$"]${ok}${bb};` +             // kaum sichtbare Pfade
    `way["leisure"~"^(track|pitch)$"]["sport"~"cycling|mountain_bike|bmx|downhill|fahrrad"]${bb};` +   // Flow-/Pumptracks, Bikeparks
    `way${hw}["mtb:type"]${bb};way${hw}["mtb"~"designated|yes"]${nopave}${bb};` +
    `way${hw}["name"~"[Tt]rail|[Ff]low|[Dd]ownhill|[Bb]ikepark|Enduro"]${nopave}${bb};way["highway"="cycleway"]["mtb:scale"]${bb};);out tags geom;`;
  const j = await overpass(q), named = new Map(), loose = [];
  for (const el of (typeof j === "string" ? JSON.parse(j) : j).elements || []) { const t = el.tags || {}; if (!el.geometry || el.geometry.length < 2) continue;
    const park = /^(track|pitch)$/.test(t.leisure || "") && /cycling|mountain_bike|bmx|downhill|fahrrad/.test(t.sport || "");
    if (!park && /^(asphalt|paved|concrete|paving_stones)$/.test(t.surface || "")) continue;   // Pumptracks dürfen asphaltiert sein
    const flow = park || /flow|downhill|bikepark/i.test(t.name || "") || /flow|downhill/.test(t["mtb:type"] || "");
    // Schwierigkeit: MTB-Skala, sonst geschätzt aus Wanderskala / Oberfläche (est = geschätzt)
    let d = t["mtb:scale"] != null ? Math.min(6, parseInt(t["mtb:scale"], 10) || 0) : -1, est = false;
    if (d < 0) { const sac = { mountain_hiking: 1, demanding_mountain_hiking: 2, alpine_hiking: 3 }[t.sac_scale]; const sm = { very_bad: 1, horrible: 2, very_horrible: 3, impassable: 4 }[t.smoothness];
      if (sac || sm) { d = Math.max(sac || 0, sm || 0); est = true; } }
    const line = el.geometry.map((g) => [+g.lat.toFixed(6), +g.lon.toFixed(6)]), track = t.highway === "track";
    if (t.name || park) { const name = t.name || (t.leisure === "pitch" ? "Pumptrack / Bikepark" : "Flowtrail"), k = t.name ? name : name + ":" + el.id;
      let r = named.get(k); if (!r) named.set(k, r = { name, flow, d, est, lines: [], osm: el.id, track, named: !!t.name }); if (d > r.d) { r.d = d; r.est = est; } r.flow = r.flow || flow; r.track = r.track && track; r.lines.push(line); }
    else if (!track) loose.push({ d, est, flow, line, osm: el.id }); }
  // unbenannte Stücke, die sich an den Enden berühren, zu einem Trail verbinden (OSM teilt Wege oft in viele Teile)
  const key = (p) => p[0] + "," + p[1], par = loose.map((_, i) => i), f = (i) => par[i] === i ? i : (par[i] = f(par[i])), at = new Map();
  loose.forEach((x, i) => { for (const p of [x.line[0], x.line[x.line.length - 1]]) { const k = key(p); if (at.has(k)) par[f(i)] = f(at.get(k)); else at.set(k, i); } });
  const grp = new Map(); loose.forEach((x, i) => { const r = f(i); if (!grp.has(r)) grp.set(r, { name: "", flow: false, d: -1, est: true, lines: [], osm: x.osm, track: false, named: false }); const g = grp.get(r);
    g.lines.push(x.line); if (x.d > g.d || (x.d === g.d && !x.est)) { g.d = x.d; g.est = x.est; } g.flow = g.flow || x.flow; });
  const len = (r) => r.lines.reduce((a, l) => { for (let i = 1; i < l.length; i++) a += sbDist(l[i - 1], l[i]); return a; }, 0);
  const out = [];
  for (const r of named.values()) if (r.flow || !r.track || r.d >= 1 || /trail|pfad/i.test(r.name)) { r.km = +(len(r) / 1000).toFixed(2); out.push(r); }   // benannte S0-Fahrwege raus
  for (const g of grp.values()) { const L = len(g); if (L < 150 || g.d < 1) continue; g.km = +(L / 1000).toFixed(2); g.name = (g.flow ? "Flowtrail" : "Trail") + " S" + g.d + (g.est ? "?" : ""); out.push(g); }
  return out;
}
// ---- Höhenunterschied je Trail (Valhalla-Höhendienst, gebündelt): dh = höchster − tiefster Punkt, hm = Höhenmeter am Stück
// (größere Summe aus Auf- und Abstieg, weil die Fahrrichtung offen ist), grad = steilstes Stück in % (über ≥ 60 m gemittelt)
function inofSample(r) { const out = []; for (const l of r.lines) { const pts = [l[0]]; let acc = 0; for (let i = 1; i < l.length; i++) { acc += sbDist(l[i - 1], l[i]); if (acc >= 35 || i === l.length - 1) { pts.push(l[i]); acc = 0; } }
  out.push(pts.length > 40 ? pts.filter((_, i) => i % Math.ceil(pts.length / 40) === 0 || i === pts.length - 1) : pts); } return out; }
async function inofHeights(height, list) {
  const todo = list.filter((r) => r.dh == null); if (!todo.length) return 0;
  let batch = [], n = 0;
  const run = async () => { if (!batch.length) return; const shape = batch.flatMap((b) => b.pts.flat()).map((p) => ({ lat: p[0], lon: p[1] })); const j = await height({ shape, range: false }); const h = j.height || [];
    let o = 0; for (const b of batch) { const ls = b.pts.map((l) => { const hs = h.slice(o, o + l.length); o += l.length; return hs; }); let mn = 1e9, mx = -1e9, best = 0, grad = 0;
      ls.forEach((hs, li) => { const l = b.pts[li]; let up = 0, dn = 0; for (let i = 0; i < hs.length; i++) { if (hs[i] == null || hs[i] < -100) continue; mn = Math.min(mn, hs[i]); mx = Math.max(mx, hs[i]); if (i) { const dd = hs[i] - hs[i - 1]; if (dd > 0) up += dd; else dn -= dd; }
        let dist = 0; for (let k = i + 1; k < hs.length; k++) { dist += sbDist(l[k - 1], l[k]); if (dist >= 60) { grad = Math.max(grad, Math.abs(hs[k] - hs[i]) / dist * 100); break; } } } best = Math.max(best, up, dn); });
      b.r.dh = mx > mn ? Math.round(mx - mn) : 0; b.r.hm = Math.round(best); b.r.grad = Math.round(grad); n++; }
    batch = []; };
  let cnt = 0; for (const r of todo) { const pts = inofSample(r), c = pts.reduce((a, l) => a + l.length, 0); if (cnt + c > 450) { await run(); cnt = 0; } batch.push({ r, pts }); cnt += c; }
  await run(); return n;
}
// Kategorien: Schwierigkeit (Farbe wie Singletrail-Skala) und Höhenunterschied (Linienbreite)
const SB_HCAT = [[0, "flach (< 40 m)"], [40, "mittel (40–100 m)"], [100, "viel (100–200 m)"], [200, "sehr viel (> 200 m)"]];
const sbHcat = (r) => r.dh == null ? -1 : r.dh >= 200 ? 3 : r.dh >= 100 ? 2 : r.dh >= 40 ? 1 : 0;
const sbTrailW = (r) => [3, 4.5, 6, 8][Math.max(0, sbHcat(r))];
const sbTrailCol = (r) => r.flow ? SB_INOF_COL : SB_DCOL(r.d);
const sbTrailTxt = (r) => [r.d >= 0 ? "S" + r.d + (r.est ? "?" : "") : "", r.dh != null ? "↕ " + r.dh + " m" : "", r.grad ? "max " + r.grad + " %" : "", r.km ? String(r.km).replace(".", ",") + " km" : ""].filter(Boolean).join(" · ");
// Filter (beide Editoren): {d: Mindest-Schwierigkeit, h: Mindest-Höhenunterschied}
const sbTrailOk = (r, f) => !f || ((r.d >= (f.d || 0) || (r.flow && !f.d)) && (!f.h || (r.dh != null && r.dh >= f.h)));
// Kartenansicht: festes Raster aus 0,1°-Kacheln. Fehlende Kacheln der Ansicht werden in EINER Overpass-Abfrage geholt
// (je 2×2 Kacheln, Mitte zuerst) und danach auf die Kacheln verteilt; jede Kachel wird 7 Tage gespeichert.
// Misslingt die Abfrage, wird nach 15 s erneut versucht. Schon gesehene Gegenden erscheinen sofort.
const INOFV = { cells: new Map(), fly: [], busy: false, retry: 0, G: .1, msg: "" };   // fly: laufende Abfragen [{ya, xa, yb, xb}] – höchstens 2
function inofCell(k) { if (INOFV.cells.has(k)) return INOFV.cells.get(k);
  try { const c = JSON.parse(localStorage.getItem("inofc3" + k) || "null"); if (c && Date.now() - c.t < 7 * 864e5) { INOFV.cells.set(k, c.r); return c.r; } } catch (er) {}
  return null; }
function inofView(overpass, s, w, n, e, onUpd) {
  const G = INOFV.G, y0 = Math.floor(s / G), y1 = Math.floor(n / G), x0 = Math.floor(w / G), x1 = Math.floor(e / G), cy = (s + n) / 2 / G, cx = (w + e) / 2 / G;
  const out = [], seen = new Set(), miss = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = y + "," + x, c = inofCell(k);
    if (c) { for (const t of c) { t._c = k; const l = t.lines[0], id = t.name + "|" + l[0][0] + "," + l[0][1]; if (!seen.has(id)) { seen.add(id); out.push(t); } } } else miss.push([y, x]); }
  const cells = (y1 - y0 + 1) * (x1 - x0 + 1);
  // Laufende Abfragen für andere Gegenden blockieren nicht: eine neue startet, sobald die fehlende Kachel nächst der Mitte
  // nicht schon in einer laufenden Abfrage steckt (höchstens 2 gleichzeitig)
  const inFly = (y, x) => INOFV.fly.some((f) => y >= f.ya && y <= f.yb && x >= f.xa && x <= f.xb);
  const want = miss.filter(([y, x]) => !inFly(y, x));
  if (want.length && cells <= 150 && INOFV.fly.length < 2 && Date.now() > INOFV.retry) {   // nur ganz herausgezoomt (Zoom < 10): nichts Neues laden
    want.sort((a, b) => Math.hypot(a[0] + .5 - cy, a[1] + .5 - cx) - Math.hypot(b[0] + .5 - cy, b[1] + .5 - cx));
    // je Abfrage 2×2 Kacheln (0,2°) rund um die fehlende Kachel nächst der Mitte – größere Blöcke laufen bei Overpass ins Zeitlimit
    const c0 = want[0], ya = c0[0] - (cy < c0[0] + .5 ? 1 : 0), xa = c0[1] - (cx < c0[1] + .5 ? 1 : 0), yb = ya + 1, xb = xa + 1, fl = { ya, xa, yb, xb };
    INOFV.fly.push(fl); INOFV.busy = true; INOFV.msg = "⟳ lade Trails …";
    inofFetch(overpass, ya * G, xa * G, (yb + 1) * G, (xb + 1) * G).then((r) => {
      const per = new Map(); for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) per.set(y + "," + x, []);
      for (const t of r) { const by = new Map(); for (const l of t.lines) { const k = Math.floor(l[0][0] / G) + "," + Math.floor(l[0][1] / G); if (!per.has(k)) continue; if (!by.has(k)) by.set(k, []); by.get(k).push(l); }
        for (const [k, ls] of by) per.get(k).push(Object.assign({}, t, { lines: ls })); }
      for (const [k, v] of per) { INOFV.cells.set(k, v); try { localStorage.setItem("inofc3" + k, JSON.stringify({ t: Date.now(), r: v })); } catch (er) {} }
      INOFV.retry = 0; INOFV.msg = r.length + " Trails geladen"; INOFV.msgT = Date.now();
    }).catch((e) => { const m = /pausiert noch (\d+)/.exec((e && e.message) || "");   // App: gemeinsame Server-Pause nach Überlastung abwarten
      INOFV.retry = Date.now() + (m ? (+m[1] + 2) * 1000 : 10000); INOFV.msg = ""; })
      .finally(() => { INOFV.fly = INOFV.fly.filter((f) => f !== fl); INOFV.busy = INOFV.fly.length > 0; if (INOFV.busy) INOFV.msg = "⟳ lade Trails …"; onUpd && onUpd(); });
  }
  // Höhen für Kacheln nachladen, die noch keine haben (eine Abfrage nach der anderen), dann Kachel neu speichern
  if (INOFV.height && !INOFV.hbusy && Date.now() > (INOFV.hretry || 0)) { const k = [...new Set(out.filter((r) => r.dh == null).map((r) => r._c))].find(Boolean);
    if (k) { INOFV.hbusy = true; const c = INOFV.cells.get(k) || [];
      inofHeights(INOFV.height, c).then(() => { try { localStorage.setItem("inofc3" + k, JSON.stringify({ t: Date.now(), r: c })); } catch (er) {} })
        .catch(() => { INOFV.hretry = Date.now() + 20000; }).finally(() => { INOFV.hbusy = false; onUpd && onUpd(); }); } }
  return out;
}
// Statuszeile für die Karte: lädt / wartet (mit Countdown) / kurz „N Trails geladen“; leer = nichts anzeigen
function inofMsg() {
  if (INOFV.busy) return "⟳ lade Trails …";
  const w = Math.ceil((INOFV.retry - Date.now()) / 1000); if (w > 0) return `Trail-Server überlastet – lädt in ${w} s automatisch`;
  return INOFV.msg && Date.now() - (INOFV.msgT || 0) < 4000 ? INOFV.msg : "";
}
// „Hier Trails neu laden“: gespeicherte Kacheln im Ausschnitt verwerfen, beim nächsten Zeichnen frisch von OpenStreetMap holen
function inofReload(s, w, n, e) {
  const G = INOFV.G; let k = 0;
  for (let y = Math.floor(s / G); y <= Math.floor(n / G); y++) for (let x = Math.floor(w / G); x <= Math.floor(e / G); x++) { const key = y + "," + x; if (INOFV.cells.delete(key)) k++; try { localStorage.removeItem("inofc3" + key); } catch (er) {} }
  INOF.box.clear(); INOFV.retry = 0; INOFV.hretry = 0; INOFV.fly = []; INOFV.busy = false; INOFV.msg = "⟳ lade Trails …"; return k;   // laufende Abfragen nicht abwarten
}
// eigene Trails (lokal gespeichert): [{name, lines:[[lat,lon]…]}]
function myTrails() { try { return JSON.parse(localStorage.getItem("myTrails") || "[]"); } catch (er) { return []; } }
function myTrailAdd(name, pts) { const a = myTrails(); a.push({ name: name || "Eigener Trail", lines: [pts.map((p) => [+p[0].toFixed(6), +p[1].toFixed(6)])], t: Date.now() }); localStorage.setItem("myTrails", JSON.stringify(a)); return a.length; }
function myTrailDel(i) { const a = myTrails(); a.splice(i, 1); localStorage.setItem("myTrails", JSON.stringify(a)); }
// inoffizielle + eigene Trails als Wege für den Streckenbauer (hohes Gewicht: das sind die Strecken, die Biker wirklich fahren)
async function sbInofWays(api, s, w, n, e, progress) {
  let rs = []; try { if (api.overpass) { progress("Suche inoffizielle Trails & Flowtrails …"); rs = await inofTrails(api.overpass, s, w, n, e); } } catch (er) {}
  const ways = [];
  for (const r of rs.concat(myTrails().map((m) => Object.assign({ own: true, d: 1 }, m)))) for (const l of r.lines) { if (l.length < 2) continue; let len = 0; for (let i = 1; i < l.length; i++) len += sbDist(l[i - 1], l[i]);
    if (len < 120) continue; const mid = l[Math.floor(l.length / 2)]; if (mid[0] < s || mid[0] > n || mid[1] < w || mid[1] > e) continue;
    ways.push({ a: l[0], b: l[l.length - 1], m: mid, len, inof: r.name, w: 3 + (r.own ? 2 : 0) + (r.flow ? 1.5 : 0) + Math.max(0, r.d) * .7 + Math.min(1.5, len / 1500) + Math.min(2.5, (r.hm || 0) / 80) }); }
  return ways;
}
// Legende (für beide Editoren)
const SB_LEGEND = [[SB_MTB_COL, "Ausgeschilderte MTB-Strecke", "solid"], [SB_INOF_COL, "Flowtrail / Bikepark", "solid"], ["#555", "Inoffizieller Trail: Farbe = Schwierigkeit (S0–S3+), dicker = mehr Höhenunterschied", "solid"], [SB_OWN_COL, "Eigener Trail", "solid"], ["#2fbf71", "Singletrail S0 (leicht)", "dash"], ["#1f7bff", "Singletrail S1", "dash"], ["#e5392b", "Singletrail S2", "dash"], ["#111111", "Singletrail S3+ (schwer)", "dash"], ["#ff7a00", "Pfad ohne Schwierigkeitsangabe", "dash"], ["#e5482f", "Dein Track", "solid"], ["#c62828", "Tor / Schranke", "dot"], ["#1e88e5", "Furt", "dot"]];
function sbLegendHtml() { return SB_LEGEND.map(([c, t, k]) => `<div style="display:flex;align-items:center;gap:8px;white-space:nowrap"><span style="flex:none;width:26px;height:${k === "dot" ? 12 : 4}px;${k === "dot" ? "width:12px;border-radius:50%;margin:0 7px;" : ""}background:${k === "dash" ? `repeating-linear-gradient(90deg,${c} 0 7px,transparent 7px 11px)` : c}"></span>${t}</div>`).join(""); }
// ===== Ende Kern =====

// ---- Anbindung an Android: Valhalla und Overpass laufen nativ (gedrosselt, mit Server-Wechsel)
var SBQ = new Map(); let sbSeq = 0;
const sbCall = (fn, ...a) => new Promise((res, rej) => { const seq = ++sbSeq; SBQ.set(seq, (o) => o.error ? rej(new Error(o.error)) : res(o.json)); call(fn, ...a, seq); setTimeout(() => { if (SBQ.has(seq)) { SBQ.delete(seq); rej(new Error("Zeitüberschreitung")); } }, 60000); });
T7.valResult = (j) => { const o = typeof j === "string" ? JSON.parse(j) : j, cb = SBQ.get(o.seq); if (cb) { SBQ.delete(o.seq); cb(o); } };
T7.ovpResult = T7.valResult;
const SB_API = NATIVE && !WEB
  ? { route: (b) => sbCall("valhallaReq", "route", JSON.stringify(b)), trace: (b) => sbCall("valhallaReq", "trace_attributes", JSON.stringify(b)), height: (b) => sbCall("valhallaReq", "height", JSON.stringify(b)), overpass: (q) => sbCall("overpassReq", q),
      // Strava-Segmente nur, wenn ein Strava-Konto verbunden ist
      get segments() { try { return JSON.parse(call("stravaState") || "{}").connected ? (s, w, n, e, g) => sbCall("stravaSegments", s, w, n, e, g).then((j) => j.segs || []) : undefined; } catch (er) { return undefined; } } }
  : { route: (b) => fetch("https://valhalla1.openstreetmap.de/route", { method: "POST", body: JSON.stringify(b) }).then((r) => r.json()),
      trace: (b) => fetch("https://valhalla1.openstreetmap.de/trace_attributes", { method: "POST", body: JSON.stringify(b) }).then((r) => r.json()),
      height: (b) => fetch("https://valhalla1.openstreetmap.de/height", { method: "POST", body: JSON.stringify(b) }).then((r) => r.ok ? r.json() : Promise.reject(new Error("Höhe " + r.status))),
      overpass: sbOvpWeb };
// iPhone/Browser: Overpass über mehrere Server, gestaffelt (alle 6 s der nächste, die erste gültige Antwort gewinnt,
// die übrigen werden abgebrochen); ein hängender oder überlasteter Server blockiert so nichts mehr
function sbOvpWeb(q) {
  const S = ["https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  const off = (sbOvpWeb.n = ((sbOvpWeb.n || 0) + 1)) % S.length, acs = [];
  return new Promise((res, rej) => {
    let done = false, fails = 0, started = 0;
    const next = () => { if (done || started >= S.length) return; const u = S[(off + started++) % S.length], ac = new AbortController(); acs.push(ac);
      const t = setTimeout(() => ac.abort(), 40000), h = setTimeout(next, 6000);
      fetch(u, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ac.signal })
        .then((r) => r.ok ? r.json() : Promise.reject(new Error("Overpass " + r.status)))
        .then((j) => { if (done) return; done = true; acs.forEach((a) => a !== ac && a.abort()); res(j); })
        .catch((e) => { clearTimeout(h); if (done) return; if (++fails >= S.length) { done = true; rej(e); } else next(); })
        .finally(() => clearTimeout(t)); };
    next(); });
}

// ---- Bedienung im Editor: Menü (auch mit Lenkertasten), Vorschau aller Vorschläge auf der Karte, Übernehmen
var SB = { mode: "mtb", km: 35, start: "center", res: [], busy: false, pick: -1, orig: null };
const SB_COL = ["#ff2d55", "#ff9500", "#34c759", "#af52de", "#00c7be", "#ffcc00"];
function openSB() {
  if (SB.busy) { toast("Streckenbauer arbeitet noch …"); return "–"; }
  const it = [
    { icon: SB.mode === "mtb" ? "🚵" : "🏍", color: "#6d4c41", label: SB.mode === "mtb" ? "Art: Mountainbike" : "Art: Enduro (nur erlaubte Wege)", sub: SB.mode === "mtb" ? "Pfade und Singletrails, die fürs Rad nicht gesperrt sind" : "Motorrad: nur Wege ohne Fahrverbot – Singletrails sind dafür in Deutschland fast immer gesperrt", fn: () => { SB.mode = SB.mode === "mtb" ? "enduro" : "mtb"; closeMenu(); return openSB(); } },
    { icon: SB.km, color: "#455a64", label: `Länge: ca. ${SB.km} km`, sub: "20 · 35 · 50 · 80 km", fn: () => { const L = [20, 35, 50, 80]; SB.km = L[(L.indexOf(SB.km) + 1) % L.length]; closeMenu(); return openSB(); } },
    { icon: "⌖", color: "#455a64", label: SB.start === "center" ? "Start: Kartenmitte" : "Start: Oberholzklau", sub: `Gebiet: ${SB_RADIUS_KM} km um Oberholzklau (Freudenberg)`, fn: () => { SB.start = SB.start === "center" ? "home" : "center"; closeMenu(); return openSB(); } },
    { icon: "▶", color: "#1f9d50", label: "Neue Runden bauen", sub: "6 Vorschläge ab Start · dauert etwa eine halbe bis eine Minute", fn: () => { closeMenu(); sbRun(); return "baue"; } },
  ];
  if (ED.pts.length > 1) it.push({ icon: "⟳", color: "#c2410c", label: "Geladenen Track umbauen", sub: `„${ED.name || "Track"}“ (${de(edLen(ED.pts) / 1000, 1)} km): Verlauf bleibt, Asphalt und Waldwege werden durch nahe Singletrails ersetzt · 3 Varianten`, fn: () => { closeMenu(); sbRebuildRun(); return "baue um"; } });
  it.push({ icon: "★", color: SB_OWN_COL, label: "Eigene Trails", sub: `${myTrails().length} gespeichert · fehlende Trails selbst eintragen – der Streckenbauer baut sie bevorzugt ein`, fn: () => { closeMenu(); return openMyTrails(); } });
  if (SB.res.length) it.push({ icon: "☰", color: "#1474ff", label: `Vorschläge ansehen (${SB.res.length})`, sub: "auf der Karte bunt eingezeichnet", fn: () => sbList() });
  return openMenu("🏔 Streckenbauer", it, null);
}
async function sbRebuildRun() {
  SB.busy = true; SB.res = []; SB.pick = -1; SB.orig = null; ED.dirty = true;
  try {
    const { orig, res } = await sbRebuild(SB_API, { pts: ED.pts, mode: SB.mode }, (t) => toast("🏔 " + t));
    SB.busy = false; SB.orig = orig; SB.res = res;
    if (!res.length) { toast("Umbau nicht möglich – keine passenden Singletrails gefunden"); return; }
    sbFit(); ED.dirty = true; sbList();
  } catch (e) { SB.busy = false; toast("Umbau: " + (e.message || e)); }
}
async function sbRun() { SB.orig = null;
  const start = SB.start === "home" ? SB_HOME : edLL($("edC").clientWidth / 2, $("edC").clientHeight / 2);
  SB.busy = true; SB.res = []; SB.pick = -1; ED.dirty = true;
  try {
    const r = await sbBuild(SB_API, { start, km: SB.km, mode: SB.mode, n: 6 }, (t) => toast("🏔 " + t));
    SB.res = r; SB.busy = false;
    if (!r.length) { toast("Keine Strecke gefunden – andere Länge oder anderer Start"); return; }
    sbFit(); ED.dirty = true; sbList();
  } catch (e) { SB.busy = false; toast("Streckenbauer: " + (e.message || e)); }
}
function sbFit() { const all = SB.res.flatMap((r) => r.pts); if (!all.length) return; const save = ED.pts; ED.pts = all; edFit(); ED.pts = save; }
function sbList() {
  const head = SB.orig ? [{ icon: "≡", color: "#5b6472", label: "Original: " + sbLabel(SB.orig), sub: sbSub(SB.orig) + " · zum Vergleich", fn: () => "Original" }] : [];
  return openMenu(SB.orig ? `🏔 Umbau · ${SB.res.length} Varianten` : `🏔 ${SB.res.length} Vorschläge · beste zuerst`, head.concat(SB.res.map((r, i) => ({ icon: String(i + 1), color: SB_COL[i % SB_COL.length], label: (r.variant ? r.variant[0].toUpperCase() + r.variant.slice(1) + ": " : "") + sbLabel(r), sub: sbSub(r),
    fn: () => { closeMenu(); edPush(); ED.pts = r.pts.map((p) => p.slice()); ED.wpts = []; ED.name = SB.orig ? `${ED.name || "Track"} (Hard)` : `${SB.mode === "mtb" ? "MTB" : "Enduro"} ${Math.round(r.km)} km · Singletrack ${sbPct(r.single)}`; ED.saved = false; SB.pick = i; edFit(); edUi(); toast("Übernommen – mit „Speichern“ in die Bibliothek · ↶ holt das Original zurück"); return "übernommen"; } }))), null);
}
// Vorschläge auf der Editor-Karte (unter dem Track) zeichnen
function sbDraw(g) {
  if (!SB.res.length) return; g.save(); g.lineJoin = "round"; g.lineCap = "round";
  SB.res.forEach((r, i) => { if (i === SB.pick) return; g.beginPath(); r.pts.forEach((p, k) => { const [x, y] = edS(p); k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.globalAlpha = .75; g.strokeStyle = SB_COL[i % SB_COL.length]; g.lineWidth = 3; g.stroke();
    const p = r.pts[Math.floor(r.pts.length / 2)], [x, y] = edS(p); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = SB_COL[i % SB_COL.length]; g.fill(); g.fillStyle = "#fff"; g.font = "800 12px Inter, sans-serif"; g.textAlign = "center"; g.fillText(String(i + 1), x, y + 4); });
  g.restore();
}
setTimeout(() => {   // Knopf im Editor
  const s = $("edSearch"); if (!s) return; const b = document.createElement("button"); b.className = "ed-search"; b.id = "edSB"; b.textContent = "🏔 Streckenbauer (Hard-Enduro / MTB)";
  b.style.background = "#6d4c41"; b.style.color = "#fff"; s.parentNode.insertBefore(b, s); b.onclick = () => openSB();
}, 0);


// ---- Ausgeschilderte MTB-Strecken (pink) und Legende im Tablet-Editor
var MTBV = { box: null, routes: [], busy: false, t: 0 };
function mtbView(s, w, n, e) {
  const b = MTBV.box; if (b && s >= b[0] && w >= b[1] && n <= b[2] && e <= b[3]) return MTBV.routes;
  if (MTBV.busy || now() < MTBV.t) return MTBV.routes;
  const dl = (n - s) * .5, dw = (e - w) * .5, bb = [s - dl, w - dw, n + dl, e + dw]; MTBV.busy = true; MTBV.t = now() + 2000;
  wmtRoutes(bb[0], bb[1], bb[2], bb[3]).then((r) => { MTBV.routes = r; MTBV.box = bb; ED.dirty = true; }).catch(() => { MTBV.t = now() + 30000; }).finally(() => { MTBV.busy = false; });
  return MTBV.routes;
}
function edDrawMtb(g, w, h) {
  const a = edLL(0, h), b = edLL(w, 0), rs = mtbView(a[0], a[1], b[0], b[1]);
  INOFV.height = SB_API.height; MTBV.inof = inofView(SB_API.overpass, a[0], a[1], b[0], b[1], () => { ED.dirty = true; });
  edDrawTrails(g, w, h, MTBV.inof.filter((r) => sbTrailOk(r, O.trF)).map((r) => Object.assign({ col: sbTrailCol(r), w: sbTrailW(r), lab: (r.flow ? "🌀 " : "") + r.name + (r.dh != null ? " · ↕" + r.dh + " m" : "") }, r)).concat(myTrails().map((r) => Object.assign({ col: SB_OWN_COL, lab: "★ " + r.name }, r))));
  const im = inofMsg(); if (im) { g.save(); g.font = "800 15px Inter, sans-serif"; g.textAlign = "center"; const tw = g.measureText(im).width;   // oben Mitte (unten liegt die Hinweiszeile)
    g.fillStyle = "rgba(0,0,0,.75)"; g.fillRect(w / 2 - tw / 2 - 10, 12, tw + 20, 28); g.fillStyle = "#fff"; g.fillText(im, w / 2, 31); g.restore(); ED.dirty = true; }
  if (!rs.length) return;
  g.save(); g.lineJoin = "round"; g.lineCap = "round";
  for (const pass of [0, 1]) { g.beginPath(); for (const r of rs) for (const l of r.lines) l.forEach((p, k) => { const [x, y] = edS(p); k ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.strokeStyle = pass ? SB_MTB_COL : "rgba(255,255,255,.9)"; g.lineWidth = pass ? 4.5 : 8; g.stroke(); }
  if (ED.z >= 12) { g.font = "800 13px Inter, sans-serif"; g.textAlign = "center"; for (const r of rs) { const l = r.lines[Math.floor(r.lines.length / 2)]; if (!l) continue; const [x, y] = edS(l[Math.floor(l.length / 2)]); if (x < 0 || y < 0 || x > w || y > h) continue;
    const t = "🚵 " + (r.ref ? r.ref + " · " : "") + r.name; g.lineWidth = 4; g.strokeStyle = "#fff"; g.strokeText(t, x, y - 10); g.fillStyle = "#b0005e"; g.fillText(t, x, y - 10); } }
  g.restore();
}
// inoffizielle (violett) und eigene (türkis) Trails: durchgezogen mit weißem Rand, Namen ab Zoom 13
function edDrawTrails(g, w, h, list) {
  if (!list.length) return; g.save(); g.lineJoin = "round"; g.lineCap = "round";
  for (const r of list) for (const pass of [0, 1]) { g.beginPath(); for (const l of r.lines) l.forEach((p, k) => { const [x, y] = edS(p); k ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.strokeStyle = pass ? r.col : "rgba(255,255,255,.9)"; g.lineWidth = pass ? (r.w || 3.5) : (r.w || 3.5) + 3.5; g.stroke(); }
  if (ED.z >= 13) { g.font = "800 12px Inter, sans-serif"; g.textAlign = "center"; for (const r of list) { const l = r.lines[0], [x, y] = edS(l[Math.floor(l.length / 2)]); if (x < 0 || y < 0 || x > w || y > h) continue;
    g.lineWidth = 4; g.strokeStyle = "#fff"; g.strokeText(r.lab, x, y - 9); g.fillStyle = r.col; g.fillText(r.lab, x, y - 9); } }
  g.restore();
}
// Trail-Liste: alle Trails im Ausschnitt nach Höhenunterschied, mit Filter (Schwierigkeit / Höhenunterschied); antippen = hinzoomen
function openTrailList() {
  const f = O.trF || (O.trF = { d: 0, h: 0 }), all = (MTBV.inof || []), list = all.filter((r) => sbTrailOk(r, f)).sort((a, b) => (b.dh || 0) - (a.dh || 0) || b.d - a.d);
  const D = [0, 1, 2, 3], H = [0, 40, 100, 200], it = [
    { icon: "S", color: "#1f7bff", label: `Schwierigkeit: ${f.d ? "ab S" + f.d : "alle"}`, sub: "alle · ab S1 · ab S2 · ab S3", fn: () => { f.d = D[(D.indexOf(f.d) + 1) % D.length]; saveOpts(); ED.dirty = true; closeMenu(); return openTrailList(); } },
    { icon: "↕", color: "#6d4c41", label: `Höhenunterschied: ${f.h ? "ab " + f.h + " m" : "alle"}`, sub: "alle · ab 40 · ab 100 · ab 200 m (Linienbreite auf der Karte)", fn: () => { f.h = H[(H.indexOf(f.h) + 1) % H.length]; saveOpts(); ED.dirty = true; closeMenu(); return openTrailList(); } }];
  it.push({ icon: "⟳", color: "#00897b", label: "Hier Trails neu laden", sub: "Ausschnitt frisch von OpenStreetMap holen", fn: () => { closeMenu(); $("edTrReload").click(); return "neu laden"; } });
  list.slice(0, 40).forEach((r) => it.push({ icon: r.d >= 0 ? "S" + r.d : "🌀", color: sbTrailCol(r), label: r.name, sub: sbTrailTxt(r) || "Höhe wird noch ermittelt …",
    fn: () => { closeMenu(); const save = ED.pts; ED.pts = r.lines.flat(); edFit(); ED.pts = save; ED.dirty = true; return r.name; } }));
  if (!list.length) it.push({ icon: "i", color: "#5b6472", label: all.length ? "Kein Trail passt zum Filter" : "Noch keine Trails im Ausschnitt", sub: "Karte verschieben oder Filter lockern (ab Zoom 10)", fn: () => "–" });
  return openMenu(`📋 Trails hier: ${list.length} von ${all.length}`, it, null);
}
function openMyTrails() {
  const a = myTrails(), it = [];
  if (ED.pts.length > 1) it.push({ icon: "★", color: SB_OWN_COL, label: "Aktuellen Track als eigenen Trail speichern", sub: `„${ED.name || "Track"}“ · ${de(edLen(ED.pts) / 1000, 1)} km · wird türkis angezeigt und vom Streckenbauer bevorzugt`,
    fn: () => { closeMenu(); myTrailAdd(ED.name || "Eigener Trail", ED.selSet && ED.selSet.size > 1 ? ED.pts.filter((_, i) => ED.selSet.has(i)) : ED.pts); ED.dirty = true; toast("Eigener Trail gespeichert"); return "gespeichert"; } });
  a.forEach((t, i) => it.push({ icon: "✕", color: "#5b6472", label: t.name, sub: "eigener Trail · antippen zum Löschen", fn: () => { myTrailDel(i); ED.dirty = true; closeMenu(); toast("gelöscht: " + t.name); return openMyTrails(); } }));
  if (!it.length) it.push({ icon: "i", color: "#5b6472", label: "Noch keine eigenen Trails", sub: "Trail im Editor zeichnen (z. B. einen Flowtrail, der in OSM fehlt) und hier speichern", fn: () => "–" });
  return openMenu("★ Eigene Trails", it, null);
}
setTimeout(() => {
  const s1 = $("edSingle"); if (!s1) return;
  const b = document.createElement("button"); b.className = "ed-search"; b.id = "edMtb"; s1.parentNode.insertBefore(b, s1.nextSibling);
  const upd = () => { const on = O.edMtb !== false; b.textContent = on ? "🚵 MTB-Strecken + inoffizielle Trails: an" : "🚵 MTB-Strecken: aus"; b.style.background = on ? SB_MTB_COL : ""; b.style.color = on ? "#fff" : ""; };
  const rl = document.createElement("button"); rl.className = "ed-search"; rl.id = "edTrReload"; rl.textContent = "⟳ Hier Trails neu laden"; b.parentNode.insertBefore(rl, b.nextSibling);
  rl.onclick = () => { if (ED.z < 10) { toast("Erst näher heranzoomen (ab Zoom 10)"); return; } const c = $("edC"), a = edLL(0, c.clientHeight), e = edLL(c.clientWidth, 0); inofReload(a[0], a[1], e[0], e[1]); MTBV.box = null; MTBV.t = 0; ED.dirty = true; toast("Lade Trails im Ausschnitt neu …"); };
  const tl = document.createElement("button"); tl.className = "ed-search"; tl.id = "edTrList"; tl.textContent = "📋 Trail-Liste · nach Schwierigkeit & Höhenunterschied"; b.parentNode.insertBefore(tl, b.nextSibling); tl.onclick = () => openTrailList();
  b.onclick = () => { O.edMtb = O.edMtb === false; saveOpts(); upd(); ED.dirty = true; toast(O.edMtb !== false ? "Ausgeschilderte MTB-Strecken pink (ab Zoom 10)" : "MTB-Strecken ausgeblendet"); }; upd();
  // Legende als ausklappbares Feld auf der Karte
  const m = $("edMap"), lg = document.createElement("div"); lg.id = "edLegend";
  lg.style.cssText = "position:absolute;left:1.4cqh;top:1.4cqh;z-index:2;background:rgba(255,255,255,.94);color:#111;border-radius:1.4cqh;padding:1cqh 1.4cqh;font:600 1.9cqh Inter,sans-serif;box-shadow:0 .6cqh 2cqh rgba(0,0,0,.3);display:flex;flex-direction:column;gap:.6cqh;cursor:pointer";
  const shut = "<b>☰ Legende</b>"; lg.innerHTML = shut; let open = false;
  lg.onclick = (e) => { e.stopPropagation(); open = !open; lg.innerHTML = open ? "<b>Legende ✕</b>" + sbLegendHtml() : shut; };
  lg.addEventListener("pointerdown", (e) => e.stopPropagation()); m.appendChild(lg);
}, 0);

// ---------------------------------------------------------------- Modul 40-lostplaces.js
// ---------------------------------------------------------------- Lost-Place-Karte
// Ruinen, verlassene Gebäude, stillgelegte Bahnen/Industrie aus OpenStreetMap im Umkreis (~25 km), jeweils mit Link zur OSM-Seite
// (und Wikipedia, falls verknüpft). Nur öffentliche OSM-Daten, keine Urbex-Seiten abgegrast. Betreten oft verboten/gefährlich.
const LOST = { pts: null, at: null, busy: false };
const LOST_KIND = (t) => t.castle_type || /castle|burg/i.test(t.ruins || "") || /burg|schloss/i.test(t.name || "") ? ["Burgruine", "#7a5c2e"]
  : t["abandoned:railway"] || /station|railway/.test(t.ruins || t["historic:railway"] || "") ? ["Bahn (stillgelegt)", "#455a64"]
  : /industrial|factory|mine|works/.test(t.ruins || t["abandoned:building"] || t["abandoned:man_made"] || "") || t["abandoned:man_made"] ? ["Industrie", "#8d3b2e"]
  : /church|chapel|monastery/.test(t.ruins || "") || /kirche|kapelle|kloster/i.test(t.name || "") ? ["Kirchenruine", "#5b4b8a"]
  : t.historic === "ruins" ? ["Ruine", "#4a3b5c"] : ["verlassenes Gebäude", "#6d6d6d"];
function lostUrl(p) { return p.type && p.id ? `https://www.openstreetmap.org/${p.type}/${p.id}` : `https://www.openstreetmap.org/?mlat=${p.lat.toFixed(6)}&mlon=${p.lon.toFixed(6)}#map=18/${p.lat.toFixed(6)}/${p.lon.toFixed(6)}`; }
function lostWiki(p) { const w = p.wiki; if (!w) return null; const m = /^([a-z]{2,3}):(.+)$/.exec(w); return m ? `https://${m[1]}.wikipedia.org/wiki/${encodeURIComponent(m[2].replace(/ /g, "_"))}` : null; }
function lostOpenLink(p) { call("openWeb", lostUrl(p)); return "OSM-Seite"; }
function lostQuery(lat, lon, km) {
  const d = km / 111, e = d / Math.cos(lat * Math.PI / 180), bb = `${(lat - d).toFixed(4)},${(lon - e).toFixed(4)},${(lat + d).toFixed(4)},${(lon + e).toFixed(4)}`;
  return `[out:json][timeout:40];(nwr["historic"="ruins"](${bb});nwr["building"="ruins"](${bb});nwr["abandoned:building"](${bb});nwr["ruins"="yes"]["building"](${bb});nwr["abandoned:railway"="station"](${bb});nwr["abandoned:man_made"](${bb}););out center tags 400;`;
}
function lostParse(j) {
  const o = typeof j === "string" ? JSON.parse(j) : j, seen = new Set(), out = [];
  for (const el of o.elements || []) {
    const t = el.tags || {}, lat = el.lat ?? (el.center && el.center.lat), lon = el.lon ?? (el.center && el.center.lon); if (lat == null) continue;
    const k = Math.round(lat * 2000) + ":" + Math.round(lon * 2000); if (seen.has(k) && !t.name) continue; seen.add(k);
    const [kind, col] = LOST_KIND(t);
    out.push({ lat, lon, type: el.type, id: el.id, kind, col, name: t.name || t["name:de"] || kind, wiki: t.wikipedia || null, label: (t.name || kind).slice(0, 26) });
  }
  return out.sort((a, b) => (!!b.wiki - !!a.wiki) || (!!(b.name !== b.kind) - !!(a.name !== a.kind)));
}
function lostHere() { if (S.gps && S.gps.fix) return [S.gps.lat, S.gps.lon]; if (P0) return [P0.lat, P0.lon]; return SB_HOME.slice(); }
function openLostMap() {
  const [lat, lon] = lostHere();
  const sel = () => MP.focus >= 0 && MP.pins ? MP.pins[MP.focus] : null;
  mpOpen({ title: "Lost Places", sub: "Ruinen & verlassene Orte (OpenStreetMap) · Betreten oft verboten oder gefährlich – nur von außen ansehen", lat, lon, z: 11,
    pins: LOST.pts || [],
    onTap: () => {},
    info: () => { const p = sel(); if (LOST.busy) return "lädt Lost Places …"; if (!p) return `${(MP.pins || []).length} Orte · Punkt antippen`; return `<b>${esc(p.name)}</b> · ${esc(p.kind)}${p.wiki ? " · Wikipedia" : ""}<br><small>${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</small>`; },
    btns: () => { const p = sel(); return [
      { t: "OSM-Seite ↗", off: !p, go: !!p, fn: () => lostOpenLink(p) },
      { t: "Wikipedia ↗", off: !p || !lostWiki(p), fn: () => call("openWeb", lostWiki(p)) },
      { t: "Hinfahren", off: !p, fn: () => { mpClose(); startNav({ name: p.name, sub: "Lost Place · " + p.kind, lat: p.lat, lon: p.lon }); } },
      { t: "Neu laden", fn: () => lostLoad(true) },
      { t: "Schließen", fn: mpClose }]; } });
  if (!LOST.pts || !LOST.at || Math.hypot(LOST.at[0] - lat, LOST.at[1] - lon) > .1) lostLoad(); else mpFoot();
  return "Lost Places";
}
function lostLoad(force) {
  if (LOST.busy) return "lädt"; const [lat, lon] = MP.open ? [mpLat(MP.cy, MP.z), mpLon(MP.cx, MP.z)] : lostHere();
  LOST.busy = true; if (MP.open) mpFoot();
  sbCall("overpassReq", lostQuery(lat, lon, 25)).then((j) => { LOST.pts = lostParse(j); LOST.at = [lat, lon]; if (MP.open && MP.title === "Lost Places") { MP.pins = LOST.pts; MP.focus = -1; } toast(LOST.pts.length + " Lost Places"); })
    .catch((e) => toast("Lost Places: " + e.message)).finally(() => { LOST.busy = false; if (MP.open) mpFoot(); });
  return "lädt";
}
window.T7trailDbg = { get MTBV() { return MTBV; }, get INOFV() { return INOFV; }, wmtRoutes, mtbView, edDrawMtb, edLL, ED, mpX, mpY, inofTrails, ofmPaths, api: SB_API, openLostMap, lostLoad, LOST, MP, openMyTrails, myTrails };   // Fehlersuche (Lost Places, Trails)
function mpLon(x, z) { return x / (256 * 2 ** z) * 360 - 180; }
function mpLat(y, z) { const n = Math.PI - 2 * Math.PI * y / (256 * 2 ** z); return 180 / Math.PI * Math.atan(Math.sinh(n)); }

// ---------------------------------------------------------------- Modul 41-gpx-analyse.js
// ============================================================  GPX-Analyse (aus der Bibliothek)
// Distanz, Höhenmeter, Höhenprofil (eingefärbt nach Steigung), Steigungsverteilung, steilste Stellen, Untergrund
// (Asphalt / Waldweg / Singletrail über Valhalla), geschätzte Fahrzeit mit der T7 – bei Aufnahmen zusätzlich Fahrzeit,
// Schnitt und Höchstgeschwindigkeit aus den Zeitstempeln. Höhen aus der GPX-Datei, sonst aus dem Höhendienst.
var ANA = { open: false, seq: 900000, it: null, part: -1, res: null, busy: "" };
const ANA_GB = [[0, 5, "#2fbf71", "< 5 %"], [5, 10, "#f2c200", "5–10 %"], [10, 15, "#ff8a00", "10–15 %"], [15, 20, "#e5392b", "15–20 %"], [20, 999, "#7a1020", "≥ 20 %"]];
const anaGcol = (g) => (ANA_GB.find((b) => Math.abs(g) >= b[0] && Math.abs(g) < b[1]) || ANA_GB[4])[2];

function anaBuild() {
  if ($("ana")) return;
  const st = document.createElement("style");
  st.textContent = `
  .ana{position:absolute;inset:0;z-index:8;background:var(--a-bg);color:var(--a-fg);display:flex;flex-direction:column}
  .ana[hidden]{display:none}
  .ana-head{display:flex;align-items:center;gap:1.6cqw;padding:1.4cqh 2cqw}
  .ana-head b{font:700 4cqh var(--font-display);letter-spacing:.04em;text-transform:uppercase} .ana-head small{flex:1;min-width:0;font:600 2.4cqh var(--font-body);color:var(--a-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ana button{border:0;border-radius:1.4cqh;padding:1.3cqh 2.2cqh;font:700 2.6cqh var(--font-body);background:var(--a-tile2);color:var(--a-fg);cursor:pointer;white-space:nowrap}
  .ana button.go{background:#1f9d50;color:#fff}
  .ana-body{flex:1;overflow:auto;padding:0 2cqw 1cqh;display:flex;flex-direction:column;gap:1.6cqh}
  .ana-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:1.2cqh}
  .ana-t{background:var(--a-tile);border-radius:1.8cqh;padding:1.4cqh 1.8cqh} .ana-t small{display:block;font:700 1.9cqh var(--font-body);color:var(--a-dim);text-transform:uppercase;letter-spacing:.05em}
  .ana-t b{font:700 4.4cqh var(--font-display)} .ana-t i{font:600 2cqh var(--font-body);font-style:normal;color:var(--a-dim);margin-left:.6cqh}
  .ana-card{background:var(--a-tile);border-radius:1.8cqh;padding:1.4cqh 1.8cqh} .ana-card h4{margin:0 0 1cqh;font:700 2.3cqh var(--font-body);color:var(--a-dim);text-transform:uppercase;letter-spacing:.05em}
  .ana-prof{width:100%;height:26cqh;display:block}
  .ana-bar{display:flex;height:4.4cqh;border-radius:1cqh;overflow:hidden} .ana-bar span{display:block;height:100%}
  .ana-leg{display:flex;flex-wrap:wrap;gap:.6cqh 2.4cqh;margin-top:1cqh;font:600 2.2cqh var(--font-body)} .ana-leg em{display:inline-block;width:2.2cqh;height:2.2cqh;border-radius:.5cqh;margin-right:.8cqh;vertical-align:-.3cqh}
  .ana-row{display:flex;justify-content:space-between;gap:2cqw;font:600 2.4cqh var(--font-body);padding:.6cqh 0;border-top:1px solid var(--a-line)} .ana-row:first-of-type{border-top:0}
  .ana-foot{display:flex;align-items:center;gap:1.2cqw;padding:1.4cqh 2cqw;justify-content:flex-end} .ana-foot span{flex:1;font:600 2.4cqh var(--font-body);color:var(--a-dim)}
  body.phone .ana{position:fixed;z-index:48;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
  body.phone .ana-tiles{grid-template-columns:repeat(2,1fr)} body.phone .ana-t b{font-size:26px} body.phone .ana-t small,body.phone .ana-card h4{font-size:12px}
  body.phone .ana-head b{font-size:20px} body.phone .ana button{font-size:16px;padding:11px 13px} body.phone .ana-row,body.phone .ana-leg{font-size:15px} body.phone .ana-prof{height:170px}`;
  document.head.appendChild(st);
  const el = document.createElement("div"); el.id = "ana"; el.className = "ana"; el.hidden = true;
  el.innerHTML = `<div class="ana-head"><b>📊 Analyse</b><small id="anaName"></small><button id="anaX">✕ Schließen</button></div>
    <div class="ana-body" id="anaBody"></div>
    <div class="ana-foot"><span id="anaState"></span><button id="anaEd">✎ Im Editor öffnen</button><button class="go" id="anaGo">▶ Als Route laden</button></div>`;
  const menu = $("menu"); menu.parentNode.insertBefore(el, menu);
  $("anaX").onclick = anaClose; $("anaGo").onclick = anaLoad; $("anaEd").onclick = anaEditor;
}
function openAnalyse(it, part = -1) {
  if (!NATIVE || WEB) { toast("Analyse geht in der Android-App"); return "–"; }
  closeMenu(); anaBuild(); ANA.open = true; ANA.it = it; ANA.part = part; ANA.res = null; ANA.seq++;
  $("anaName").textContent = it.name + (part >= 0 && it.parts && it.parts[part] ? " · " + it.parts[part].name : "");
  $("anaBody").innerHTML = `<div class="ana-card"><h4>Lese GPX-Datei …</h4></div>`; $("anaState").textContent = ""; $("ana").hidden = false;
  call("libTrackPts", it.path, part, ANA.seq);
  return "Analyse";
}
function anaClose() { ANA.open = false; ANA.seq++; if ($("ana")) $("ana").hidden = true; return "Analyse zu"; }
function anaLoad() { const it = ANA.it; if (!it) return "–"; anaClose(); if (SAVE.demo) toggleDemo(); call("libLoad", it.path); return "lädt"; }
function anaEditor() { const it = ANA.it; if (!it) return "–"; anaClose(); goPage("edit"); edFetch(it.path, ANA.part); return "Editor"; }
// Antwort der App: Analyse-Anfragen haben eigene Nummern, alles andere geht wie bisher an den Editor
{ const prev = T7.libPts; T7.libPts = (j) => { const o = typeof j === "string" ? JSON.parse(j) : j; if (o.seq === ANA.seq && ANA.open) anaGot(o); else if (prev) prev(j); }; }

async function anaGot(o) {
  if (o.error) { $("anaBody").innerHTML = `<div class="ana-card"><h4>Nicht lesbar</h4>${esc(o.error)}</div>`; return; }
  const seq = o.seq, alive = () => ANA.open && ANA.seq === seq;
  const pts = o.pts || []; if (pts.length < 2) { $("anaBody").innerHTML = `<div class="ana-card"><h4>Zu wenige Punkte</h4></div>`; return; }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + sbDist(pts[i - 1], pts[i]));
  const L = cum[cum.length - 1], res = { L, n: pts.length, wpts: (o.wpts || []).length };
  // Zeit (nur Aufnahmen): Gesamt, in Bewegung (> 3 km/h, Lücken < 2 min), Schnitt, Spitze (über 3 Punkte geglättet)
  if (o.t && o.t.filter((x) => x != null).length > pts.length * .8) {
    const t = o.t; let mov = 0, vmax = 0, movD = 0; const t0 = t.find((x) => x != null), t1 = [...t].reverse().find((x) => x != null);
    for (let i = 1; i < pts.length; i++) { if (t[i] == null || t[i - 1] == null) continue; const dt = (t[i] - t[i - 1]) / 1000, dd = cum[i] - cum[i - 1]; if (dt <= 0 || dt > 120) continue; if (dd / dt > 3 / 3.6) { mov += dt; movD += dd; } }
    for (let i = 3; i < pts.length; i++) { if (t[i] == null || t[i - 3] == null) continue; const dt = (t[i] - t[i - 3]) / 1000; if (dt > 0 && dt < 60) vmax = Math.max(vmax, (cum[i] - cum[i - 3]) / dt * 3.6); }
    res.time = { total: (t1 - t0) / 1000, mov, avg: mov ? movD / mov * 3.6 : 0, vmax: Math.min(vmax, 250), start: t0 };
  }
  ANA.res = res; anaRender();
  // Höhenprofil: Höhen aus der Datei (geglättet), sonst gebündelt vom Höhendienst
  const step = Math.max(20, L / 400); let prof = [];
  // Position bzw. Höhe bei Distanz d: zwischen den beiden Nachbarpunkten linear einsetzen (sonst Treppen bei dünnen Tracks)
  const at = (d, j) => { const a = cum[j], b = cum[j + 1], f = b > a ? Math.min(1, Math.max(0, (d - a) / (b - a))) : 0; return f; };
  const hasE = o.ele && o.ele.filter((x) => x != null).length > pts.length * .8;
  if (hasE) { let j = 0; for (let d = 0; d <= L; d += step) { while (j < cum.length - 2 && cum[j + 1] < d) j++; const e0 = o.ele[j], e1 = o.ele[j + 1], f = at(d, j);
      const e = e0 != null && e1 != null ? e0 + (e1 - e0) * f : e0 != null ? e0 : e1 != null ? e1 : o.ele.find((x) => x != null); prof.push({ d, e }); }
    prof = prof.map((p, i) => ({ d: p.d, e: prof.slice(Math.max(0, i - 2), i + 3).reduce((a, q) => a + q.e, 0) / prof.slice(Math.max(0, i - 2), i + 3).length })); res.eleSrc = "aus der GPX-Datei"; }
  else { $("anaState").textContent = "Höhen werden ermittelt …";
    try { const smp = []; let j = 0; for (let d = 0; d <= L; d += step) { while (j < cum.length - 2 && cum[j + 1] < d) j++; const f = at(d, j), a = pts[j], b = pts[j + 1]; smp.push({ d, p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] }); }
      const hs = []; for (let k = 0; k < smp.length; k += 400) { const part = smp.slice(k, k + 400), r = await SB_API.height({ shape: part.map((s) => ({ lat: s.p[0], lon: s.p[1] })), range: false }); hs.push(...(r.height || [])); }
      prof = smp.map((s, i) => ({ d: s.d, e: hs[i] })).filter((p) => p.e != null && p.e > -100); res.eleSrc = "vom Höhendienst (Datei ohne Höhen)"; }
    catch (e) { res.eleErr = "Höhen nicht verfügbar (offline?)"; } }
  if (!alive()) return;
  if (prof.length > 2) {
    let up = 0, dn = 0, ref = prof[0].e, mn = 1e9, mx = -1e9;   // Höhenmeter mit 4-m-Schwelle (Rauschen raus)
    for (const p of prof) { mn = Math.min(mn, p.e); mx = Math.max(mx, p.e); if (p.e - ref >= 4) { up += p.e - ref; ref = p.e; } else if (ref - p.e >= 4) { dn += ref - p.e; ref = p.e; } }
    // Steigung über ~100-m-Abschnitte: Verteilung und steilste Stellen
    const win = Math.max(1, Math.round(100 / step)), segs = [];
    for (let i = 0; i + win < prof.length; i += win) { const a = prof[i], b = prof[i + win]; segs.push({ d0: a.d, d1: b.d, g: (b.e - a.e) / (b.d - a.d) * 100 }); }
    const gkm = ANA_GB.map((bk) => segs.filter((s) => Math.abs(s.g) >= bk[0] && Math.abs(s.g) < bk[1]).reduce((a, s) => a + (s.d1 - s.d0), 0) / 1000);
    const steep = [...segs].sort((a, b) => Math.abs(b.g) - Math.abs(a.g)).filter((s, i, arr) => arr.slice(0, i).every((q) => Math.abs(q.d0 - s.d0) > 400)).slice(0, 4);
    Object.assign(res, { prof, up: Math.round(up), dn: Math.round(dn), mn: Math.round(mn), mx: Math.round(mx), segs, gkm, steep, maxG: segs.reduce((m, s) => Math.max(m, Math.abs(s.g)), 0) });
  }
  anaRender();
  // Untergrund über Valhalla (Fahrrad-Profil passt am besten auf Pfade); geschätzte Fahrzeit mit der T7
  $("anaState").textContent = "Untergrund wird ermittelt …";
  try {
    const sp = pts.length > 3000 ? pts.filter((_, i) => i % Math.ceil(pts.length / 3000) === 0) : pts; let edges = [];
    for (const m of ["map_snap", "edge_walk"]) { try { const t = await SB_API.trace({ encoded_polyline: sbEnc6(sp), shape_match: m, costing: "bicycle", costing_options: { bicycle: { bicycle_type: "Mountain" } }, filters: { action: "include", attributes: ["edge.use", "edge.surface", "edge.length", "edge.density", "edge.weighted_grade", "edge.max_upward_grade", "edge.max_downward_grade", "edge.sac_scale"] } }); edges = t.edges || []; if (edges.length) break; } catch (e) {} }
    if (!alive()) return;
    if (edges.length) { const sc = sbScore(edges, sp, L / 1000), other = Math.max(0, 1 - sc.single - sc.track - sc.paved);
      res.srf = { paved: sc.paved, track: sc.track, single: sc.single, other, urban: sc.urban, sac: sc.sac };
      const km = L / 1000; res.eta = (km * sc.paved / 55 + km * sc.track / 28 + km * sc.single / 12 + km * other / 32) * 3600; }
    else res.srfErr = "Untergrund nicht ermittelbar (Track liegt nicht auf Wegen?)";
  } catch (e) { res.srfErr = "Untergrund nicht verfügbar (offline?)"; }
  if (!alive()) return;
  $("anaState").textContent = ""; anaRender();
}
const anaDur = (s) => { s = Math.round(s / 60); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} h` : `${s} min`; };
const anaPct = (x) => Math.round(x * 100) + " %";
function anaRender() {
  const r = ANA.res; if (!r || !$("anaBody")) return;
  const tile = (k, v, u) => `<div class="ana-t"><small>${k}</small><b>${v}</b>${u ? `<i>${u}</i>` : ""}</div>`, wait = "…";
  const tiles = [tile("Distanz", de(r.L / 1000, 1), "km"), tile("Aufstieg", r.up != null ? "↑ " + de(r.up) : wait, "m"), tile("Abstieg", r.dn != null ? "↓ " + de(r.dn) : wait, "m"),
    tile("Höhe min / max", r.mn != null ? `${de(r.mn)} / ${de(r.mx)}` : wait, "m"), tile("Max. Steigung", r.maxG != null ? de(r.maxG) : wait, "% (100 m)"),
    tile("Steil ≥ 10 %", r.gkm ? de(r.gkm.slice(2).reduce((a, b) => a + b, 0), 1) : wait, "km"), tile("Singletrail", r.srf ? anaPct(r.srf.single) : wait, r.srf ? de(r.L / 1000 * r.srf.single, 1) + " km" : ""),
    tile("Fahrzeit T7 (geschätzt)", r.eta ? anaDur(r.eta) : wait, "")];
  if (r.time) tiles.push(tile("Gefahren", anaDur(r.time.mov), "in Bewegung"), tile("Gesamtzeit", anaDur(r.time.total), "mit Pausen"), tile("Ø in Bewegung", de(r.time.avg, 1), "km/h"), tile("Spitze", de(r.time.vmax), "km/h"));
  let h = `<div class="ana-tiles">${tiles.join("")}</div>`;
  h += `<div class="ana-card"><h4>Höhenprofil${r.eleSrc ? " · " + r.eleSrc : ""}</h4>${r.prof ? `<canvas class="ana-prof" id="anaProf"></canvas><div class="ana-leg">${ANA_GB.map((b) => `<span><em style="background:${b[2]}"></em>${b[3]}</span>`).join("")}</div>` : `<small>${r.eleErr || "wird ermittelt …"}</small>`}</div>`;
  if (r.gkm) { const tot = r.gkm.reduce((a, b) => a + b, 0) || 1;
    h += `<div class="ana-card"><h4>Steigung (bergauf und bergab)</h4><div class="ana-bar">${r.gkm.map((k, i) => `<span style="width:${k / tot * 100}%;background:${ANA_GB[i][2]}"></span>`).join("")}</div>
      <div class="ana-leg">${r.gkm.map((k, i) => `<span><em style="background:${ANA_GB[i][2]}"></em>${ANA_GB[i][3]}: ${de(k, 1)} km</span>`).join("")}</div></div>`; }
  if (r.srf) { const S = [["Asphalt", r.srf.paved, "#7a8794"], ["Waldweg / Schotter", r.srf.track, "#b8860b"], ["Pfad / Singletrail", r.srf.single, "#1f9d50"], ["sonstige Wege", r.srf.other, "#8e6cd1"]];
    h += `<div class="ana-card"><h4>Untergrund</h4><div class="ana-bar">${S.map((s) => `<span style="width:${s[1] * 100}%;background:${s[2]}"></span>`).join("")}</div>
      <div class="ana-leg">${S.map((s) => `<span><em style="background:${s[2]}"></em>${s[0]}: ${anaPct(s[1])} · ${de(r.L / 1000 * s[1], 1)} km</span>`).join("")}</div>
      <div class="ana-leg" style="color:var(--a-dim)">durch Ortschaften: ${anaPct(r.srf.urban)}${r.srf.sac ? ` · schwierigster Pfad: Wanderskala T${r.srf.sac}` : ""}</div></div>`; }
  else if (r.srfErr) h += `<div class="ana-card"><h4>Untergrund</h4><small>${r.srfErr}</small></div>`;
  if (r.steep && r.steep.length) h += `<div class="ana-card"><h4>Steilste Stellen</h4>${r.steep.map((s) => `<div class="ana-row"><span>bei km ${de(s.d0 / 1000, 1)}</span><span style="color:${anaGcol(s.g)};font-weight:800">${s.g > 0 ? "↗" : "↘"} ${de(Math.abs(s.g))} %</span><span>${s.g > 0 ? "bergauf" : "bergab"} (in Datei-Richtung)</span></div>`).join("")}</div>`;
  h += `<div class="ana-card"><div class="ana-row"><span>Punkte in der Datei</span><span>${de(r.n)}</span></div><div class="ana-row"><span>Wegpunkte</span><span>${de(r.wpts)}</span></div>${r.time ? `<div class="ana-row"><span>Aufgenommen am</span><span>${new Date(r.time.start).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" })}</span></div>` : ""}</div>`;
  $("anaBody").innerHTML = h;
  if (r.prof) requestAnimationFrame(anaDrawProf);
}
// Höhenprofil: Fläche je Abschnitt nach Steigung eingefärbt, Achsen mit km und Höhe
function anaDrawProf() {
  const c = $("anaProf"), r = ANA.res; if (!c || !r || !r.prof) return;
  const { g, w, h } = ctx2(c), P = r.prof, L = P[P.length - 1].d || 1, pad = { l: 46, r: 8, t: 8, b: 20 };
  const lo = Math.floor((r.mn - 10) / 50) * 50, hi = Math.ceil((r.mx + 10) / 50) * 50, X = (d) => pad.l + d / L * (w - pad.l - pad.r), Y = (e) => h - pad.b - (e - lo) / Math.max(1, hi - lo) * (h - pad.t - pad.b);
  g.font = "600 11px Inter, sans-serif"; g.fillStyle = getComputedStyle(document.body).getPropertyValue("--a-dim") || "#888"; g.strokeStyle = "rgba(128,128,128,.25)"; g.lineWidth = 1;
  const stepE = Math.max(50, Math.ceil((hi - lo) / 4 / 50) * 50); g.textAlign = "right";
  for (let e = lo; e <= hi; e += stepE) { g.beginPath(); g.moveTo(pad.l, Y(e)); g.lineTo(w - pad.r, Y(e)); g.stroke(); g.fillText(e + " m", pad.l - 5, Y(e) + 4); }
  const stepK = [1, 2, 5, 10, 20, 50, 100].find((k) => L / 1000 / k <= 8) || 100; g.textAlign = "center";
  for (let k = 0; k <= L / 1000; k += stepK) g.fillText(k + " km", X(k * 1000), h - 5);
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], gr = (b.e - a.e) / Math.max(1, b.d - a.d) * 100;
    g.beginPath(); g.moveTo(X(a.d), Y(lo)); g.lineTo(X(a.d), Y(a.e)); g.lineTo(X(b.d), Y(b.e)); g.lineTo(X(b.d), Y(lo)); g.closePath(); g.fillStyle = anaGcol(gr); g.fill(); }
  g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(p.d), Y(p.e)) : g.moveTo(X(p.d), Y(p.e))); g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 1.5; g.stroke();
}
function anaScroll(d) { const b = $("anaBody"); if (b) b.scrollBy({ top: d * b.clientHeight * .6, behavior: "smooth" }); return d > 0 ? "runter" : "hoch"; }
window.T7anaDbg = () => ({ open: ANA.open, res: ANA.res && Object.fromEntries(Object.entries(ANA.res).filter(([k]) => !["prof", "segs"].includes(k))) });   // Fehlersuche

})();
