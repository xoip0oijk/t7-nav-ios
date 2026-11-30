// =============================================================================================
//  T7 Nav – iPhone/Browser-Brücke. Ersetzt die Android-Schnittstelle (window.Android) durch
//  Browser-Funktionen: GPS (Safari), Sprache, Routing/Suche/Wetter/POIs direkt über die freien
//  Dienste, GPX-Bibliothek und Fahrtenbuch im Browserspeicher (IndexedDB).
//  Nicht möglich im Browser: OBD (Bluetooth), automatische Notfall-SMS, Hintergrund-GPS.
// =============================================================================================
(() => {
"use strict";
window.T7WEB = true;
const UA_NOTE = "T7Nav-Web (private motorcycle dashboard)";
const T7 = () => window.T7 || {};
const cb = (fn, arg) => { try { const f = T7()[fn]; if (f) f(arg); } catch (e) { console.error(fn, e); } };
const toast = (m) => cb("toast", m);
const R6 = 6371000, RAD = Math.PI / 180;
const distM = (a, b, c, d) => { const dLa = (c - a) * RAD, dLo = (d - b) * RAD, h = Math.sin(dLa / 2) ** 2 + Math.cos(a * RAD) * Math.cos(c * RAD) * Math.sin(dLo / 2) ** 2; return 2 * R6 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)); };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn("Speicher voll?", e); } };

// ---------------------------------------------------------------- Fehlerprotokoll (lokal)
const LOG_KEY = "t7web_log";
function logError(kind, msg) { const l = lsGet(LOG_KEY, []); l.push(`${new Date().toISOString().replace("T", " ").slice(0, 19)} [${kind}] ${String(msg).slice(0, 2000)}`); while (l.length > 400) l.shift(); lsSet(LOG_KEY, l); }
const origErr = console.error.bind(console);
console.error = (...a) => { try { logError("JS", a.map((x) => (x && x.stack) || String(x)).join(" ")); } catch {} origErr(...a); };
window.addEventListener("error", (e) => logError("JS", `${e.message} @${(e.filename || "").split("/").pop()}:${e.lineno}`));

// ---------------------------------------------------------------- IndexedDB (Bibliothek, Fahrten, POI-Kacheln)
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise((res, rej) => { const r = indexedDB.open("t7nav", 1); r.onupgradeneeded = () => { const d = r.result; for (const s of ["lib", "rides", "cells", "kv"]) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return dbP;
}
async function idb(store, mode, fn) { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction(store, mode), st = tx.objectStore(store); let out; const r = fn(st); if (r) r.onsuccess = () => { out = r.result; }; tx.oncomplete = () => res(out); tx.onerror = () => rej(tx.error); }); }
const idbGet = (s, k) => idb(s, "readonly", (st) => st.get(k));
const idbPut = (s, k, v) => idb(s, "readwrite", (st) => st.put(v, k));
const idbDel = (s, k) => idb(s, "readwrite", (st) => st.delete(k));
const idbAll = (s) => idb(s, "readonly", (st) => st.getAll());
const idbKeys = (s) => idb(s, "readonly", (st) => st.getAllKeys());
const idbClear = (s) => idb(s, "readwrite", (st) => st.clear());

// ---------------------------------------------------------------- HTTP
async function getJSON(url, ms = 25000) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { signal: c.signal }); if (r.status === 429) throw new Error("429"); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } finally { clearTimeout(t); } }
async function postJSON(url, body, ms = 30000) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" }, signal: c.signal }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } finally { clearTimeout(t); } }

// ---------------------------------------------------------------- GPS
const G = { last: null, odo: lsGet("t7web_odo", 0), prev: null, watch: null, rec: null };
function onPos(p) {
  const c = p.coords, l = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, alt: c.altitude, spd: c.speed != null && c.speed >= 0 ? c.speed * 3.6 : null, brg: c.heading != null && !isNaN(c.heading) && c.speed > .8 ? c.heading : null, t: p.timestamp || Date.now(), mono: performance.now() };
  if (G.prev && l.acc < 35) { const d = distM(G.prev.lat, G.prev.lon, l.lat, l.lon); if (d > 3 && d < 500) { G.odo += d; G.prev = l; if (Math.random() < .1) lsSet("t7web_odo", G.odo); } } else if (l.acc < 35) G.prev = l;
  G.last = l; recTick(l); if (l.spd != null && l.spd > 3) G.lastMove = Date.now();
}
function startGps() {
  if (window.T7webNoGeo) return;
  if (!navigator.geolocation) { toast("Kein GPS im Browser verfügbar"); return; }
  if (G.watch != null) return;
  G.watch = navigator.geolocation.watchPosition(onPos, (e) => { if (e.code === 1) toast("GPS nicht erlaubt – in den iPhone-Einstellungen für Safari erlauben"); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
function push() {
  const l = G.last, fresh = l && performance.now() - l.mono < 5000;
  const gps = { fix: !!(fresh && l.acc < 60) };
  if (l) { Object.assign(gps, { lat: l.lat, lon: l.lon, acc: l.acc, id: Math.round(l.t), age: performance.now() - l.mono, odo: G.odo }); if (l.alt != null) gps.alt = l.alt; if (l.spd != null) gps.spd = l.spd; if (l.brg != null) gps.brg = l.brg; }
  cb("update", { gps, obd: obdState() });
}
// iOS-App: echte Positionen vom Gerät (auch nachgereichte aus dem Hintergrund) einspeisen
window.T7webPos = (c, ts) => onPos({ coords: c, timestamp: ts || Date.now() });
window.T7webNoGeo = false;   // iOS-App setzt true: kein navigator.geolocation, die App liefert selbst
// Test-Einstieg: simulierte Position einspeisen (Entwicklung am Rechner ohne GPS)
window.T7webSim = (lat, lon, spdKmh = 0, brg = null) => onPos({ coords: { latitude: lat, longitude: lon, accuracy: 5, altitude: 600, speed: spdKmh / 3.6, heading: brg }, timestamp: Date.now() });
// Bildschirm anlassen (iOS 16.4+)
let wake = null;
async function keepAwake() { try { if ("wakeLock" in navigator && document.visibilityState === "visible") { wake = await navigator.wakeLock.request("screen"); } } catch {} }
let wakeWarned = false, wakeT = 0;
async function keepAwakeTouch() { if (performance.now() - wakeT < 10000) return; wakeT = performance.now(); if (wake && !wake.released) return; await keepAwake(); if (!("wakeLock" in navigator) && !wakeWarned) { wakeWarned = true; toast("Tipp: iPhone-Einstellungen → Anzeige → Automatische Sperre → Nie (während der Fahrt)"); } }
document.addEventListener("touchstart", keepAwakeTouch, { passive: true });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") keepAwake(); else if (G.rec && G.rec.on) lsSet(REC_KEY, G.rec); });

// ---------------------------------------------------------------- Sprache
let speakPrio = 0;
// Safari gibt Sprache erst nach einem Tippen frei: beim ersten Tippen einmal leise „entsperren“
document.addEventListener("pointerdown", () => { try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); speechSynthesis.getVoices(); } catch (e) {} }, { once: true, capture: true });
function speak(text, prio = 1) {
  if (!("speechSynthesis" in window) || !text) return;
  const s = speechSynthesis;
  if (s.speaking) { if (prio === 0) return; if (prio > speakPrio) s.cancel(); }
  const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; u.rate = 1.05;
  const v = s.getVoices().find((x) => x.lang && x.lang.startsWith("de")); if (v) u.voice = v;
  speakPrio = prio; u.onend = () => { speakPrio = 0; }; s.speak(u);
}

// ---------------------------------------------------------------- Valhalla (Routing, Abbiegehinweise, Tempolimits)
const VALHALLA = "https://valhalla1.openstreetmap.de";
function decode6(s) { const out = []; let i = 0, la = 0, lo = 0; while (i < s.length) { let sh = 0, r = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); la += r & 1 ? ~(r >> 1) : r >> 1; sh = 0; r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lo += r & 1 ? ~(r >> 1) : r >> 1; out.push([la / 1e6, lo / 1e6]); } return out; }
const manOf = (m, sh) => { const idx = Math.min(sh.length - 1, Math.max(0, m.begin_shape_index)); return { type: m.type, text: m.instruction || "", alert: m.verbal_transition_alert_instruction || m.verbal_pre_transition_instruction || "", now: m.verbal_pre_transition_instruction || m.instruction || "", street: (m.street_names || [])[0] || "", exit: m.roundabout_exit_count || 0, lat: sh[idx][0], lon: sh[idx][1] }; };
async function doRoute(req) {
  const r = JSON.parse(req), prof = r.profile || "kurvig", [hw, tr] = prof === "schnell" ? [1, 0] : prof === "offroad" ? [0, 1] : [0, .1];
  try {
    const locs = [Object.assign({ lat: r.fromLat, lon: r.fromLon }, r.heading != null ? { heading: r.heading, heading_tolerance: 60 } : {})].concat((r.via || []).map((v) => ({ lat: v.lat, lon: v.lon, type: "through" })), [{ lat: r.toLat, lon: r.toLon }]);
    const j = await postJSON(VALHALLA + "/route", { locations: locs, costing: "motorcycle", costing_options: { motorcycle: { use_highways: hw, use_trails: tr, use_tolls: .5 } }, directions_options: { units: "kilometers", language: "de-DE" } });
    const leg = j.trip.legs[0], sh = decode6(leg.shape);
    cb("routeResult", { seq: r.seq, pts: sh, man: leg.maneuvers.map((m) => manOf(m, sh)), km: j.trip.summary.length, min: j.trip.summary.time / 60, profile: prof });
  } catch (e) { cb("routeResult", { seq: r.seq, error: e.message || "offline?" }); }
}
async function doTrace(req) {
  const r = JSON.parse(req);
  try {
    const j = await postJSON(VALHALLA + "/trace_route", { shape: r.pts.map((p) => ({ lat: p[0], lon: p[1] })), shape_match: "map_snap", costing: "motorcycle", costing_options: { motorcycle: { use_trails: 1 } }, directions_options: { units: "kilometers", language: "de-DE" } });
    const man = []; for (const leg of j.trip.legs) { const sh = decode6(leg.shape); for (const m of leg.maneuvers) man.push(manOf(m, sh)); }
    cb("traceResult", { seq: r.seq, man });
  } catch (e) { cb("traceResult", { seq: r.seq, error: e.message || "offline?" }); }
}
async function doAttr(req) {
  const r = JSON.parse(req);
  try {
    const j = await postJSON(VALHALLA + "/trace_attributes", { shape: r.pts.map((p) => ({ lat: p[0], lon: p[1] })), shape_match: "map_snap", costing: "motorcycle", costing_options: { motorcycle: { use_trails: 1 } }, filters: { action: "include", attributes: ["edge.speed_limit", "edge.surface", "edge.length", "edge.road_class"] } });
    cb("attrResult", { seq: r.seq, edges: (j.edges || []).map((e) => ({ l: (e.length || 0) * 1000, lim: e.speed_limit || 0, sf: e.surface || "", rc: e.road_class || "" })) });
  } catch (e) { cb("attrResult", { seq: r.seq, error: e.message || "offline?" }); }
}

// ---------------------------------------------------------------- Suche (Photon)
async function doSearch(q, lat, lon, seq) {
  try {
    const bias = lat || lon ? `&lat=${lat}&lon=${lon}` : "";
    const j = await getJSON(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10&lang=de${bias}`);
    const items = j.features.map((f) => { const p = f.properties, c = f.geometry.coordinates, st = [p.street, p.housenumber].filter(Boolean).join(" "), name = p.name || st || "Ort";
      return { name, sub: [st !== name ? st : "", [p.postcode, p.city].filter(Boolean).join(" "), p.country].filter(Boolean).join(", "), kind: p.osm_value || "", lat: c[1], lon: c[0] }; });
    cb("searchResult", { seq, items });
  } catch (e) { cb("searchResult", { seq, error: e.message || "offline?" }); }
}

// ---------------------------------------------------------------- POIs (OpenStreetMap / Overpass), Kachelverfahren wie in der Android-App
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
let ovPref = 0; const ovDead = {};
// Versetzt parallel: erster Server sofort, alle 4 s ein weiterer – die erste gültige Antwort gewinnt, der Rest wird abgebrochen.
function overpass(q) {
  const t = Date.now(), order = OVERPASS.map((_, i) => (ovPref + i) % OVERPASS.length).sort((a, b) => (ovDead[a] > t) - (ovDead[b] > t));
  const ctrls = []; let done = false, left = order.length, lastErr = null;
  return new Promise((res, rej) => {
    const tryOne = async (i) => {
      if (done) return; const c = new AbortController(); ctrls.push(c); const to = setTimeout(() => c.abort(), 40000);
      try { const r = await fetch(OVERPASS[i], { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: c.signal });
        if (!r.ok) throw new Error("Overpass " + r.status); const j = await r.json(); if (String(j.remark || "").includes("runtime error")) throw new Error("Overpass Zeitüberschreitung");
        if (!done) { done = true; ovPref = i; ovDead[i] = 0; ctrls.forEach((x) => x !== c && x.abort()); res(j); }
      } catch (e) { if (!done) { lastErr = e; ovDead[i] = Date.now() + 600000; kick(); } }
      finally { clearTimeout(to); if (--left === 0 && !done) rej(lastErr || new Error("keine Verbindung")); }
    };
    // nächster Server nach 4 s – oder sofort, sobald einer scheitert
    let started = 0; const timers = [];
    const kick = () => { if (done || started >= order.length) return; const k = started++; tryOne(order[k]); timers.forEach(clearTimeout); if (started < order.length) timers.push(setTimeout(kick, 4000)); };
    kick();
  });
}
function parsePois(j) {
  const out = [];
  for (const e of j.elements || []) {
    const t = e.tags; if (!t) continue; const lat = e.lat ?? (e.center && e.center.lat), lon = e.lon ?? (e.center && e.center.lon); if (lat == null) continue;
    const am = t.amenity || "", tu = t.tourism || "", le = t.leisure || "";
    const cat = t.highway === "speed_camera" ? "camera" : t.mountain_pass === "yes" ? "pass" : am === "fuel" ? "fuel" : am === "drinking_water" || t.natural === "spring" ? "water" : tu === "camp_site" || tu === "caravan_site" ? "camping"
      : le === "picnic_table" || tu === "picnic_site" ? "table" : am === "shelter" || tu === "wilderness_hut" || tu === "alpine_hut" ? "shelter" : tu === "viewpoint" ? "view" : am === "toilets" ? "toilet" : "food";
    const info = [];
    if (cat === "table") { if (t.covered === "yes" || t.shelter === "yes") info.push("überdacht"); if (tu === "picnic_site") info.push("Rastplatz"); if (t.fireplace === "yes") info.push("Feuerstelle"); }
    else if (cat === "shelter") info.push(({ picnic_shelter: "Picknickhütte", basic_hut: "einfache Hütte", weather_shelter: "Wetterschutz", lean_to: "Unterstand" })[t.shelter_type] || (tu ? "Hütte" : "Unterstand"));
    else if (cat === "water") info.push(t.natural === "spring" ? "Quelle, Trinkwasser" : "Trinkwasser");
    else if (cat === "toilet") { if (t.fee === "yes") info.push("kostenpflichtig"); else if (t.fee === "no") info.push("kostenlos"); }
    else if (cat === "view" && t.ele) info.push(t.ele + " m");
    else if (cat === "fuel" && t.opening_hours === "24/7") info.push("24 h");
    else if (cat === "food") info.push(({ cafe: "Café", fast_food: "Imbiss", biergarten: "Biergarten" })[am] || "Restaurant");
    else if (cat === "pass") { if (t.ele) info.push(String(t.ele).split(/[.;]/)[0] + " m"); }
    else if (cat === "camera") { if (t.maxspeed) info.push(/^\d+$/.test(t.maxspeed) ? t.maxspeed + " km/h" : t.maxspeed); info.push("fest installiert"); }
    const label = { fuel: "Tankstelle", water: "Wasser", camping: "Camping", food: "Essen", table: "Picknicktisch", shelter: "Unterstand", view: "Aussicht", toilet: "WC", camera: "Blitzer", pass: "Pass" }[cat];
    out.push({ cat, name: t.name || t.brand || label, lat, lon, info: info.join(" · ") });
  }
  return out;
}
const CELL = .1, RADIUS = { fuel: 1500, water: 700, camping: 2500, food: 700, table: 500, shelter: 1000, view: 800, toilet: 500, camera: 80, pass: 300 };
const cellKey = (la, lo) => "v2_" + Math.floor(la / CELL) + "_" + Math.floor(lo / CELL);   // v2: mit Pässen
function cellQuery(cells) {
  let q = "[out:json][timeout:40];\n(\n";
  for (const k of cells) { const [a, b] = k.replace(/^v2_/, "").split("_").map(Number), bb = `${(a * CELL).toFixed(1)},${(b * CELL).toFixed(1)},${((a + 1) * CELL).toFixed(1)},${((b + 1) * CELL).toFixed(1)}`;
    q += `node["amenity"~"^(fuel|drinking_water|restaurant|fast_food|cafe|biergarten|toilets|shelter)$"](${bb});\nway["amenity"~"^(fuel|toilets|shelter)$"](${bb});\nnode["natural"="spring"]["drinking_water"="yes"](${bb});\nnwr["tourism"~"^(camp_site|caravan_site|picnic_site|wilderness_hut|alpine_hut|viewpoint)$"](${bb});\nnode["leisure"="picnic_table"](${bb});\nnode["highway"="speed_camera"](${bb});\nnode["mountain_pass"="yes"](${bb});\n`; }
  return q + ");\nout center tags;";
}
async function loadCells(cells, onPart) {
  const out = [], todo = [], maxAge = 30 * 86400e3;
  for (const k of cells) { const c = await idbGet("cells", k).catch(() => null); if (c && Date.now() - c.t < maxAge) out.push(...c.items); else todo.push(k); }
  if (out.length || !todo.length) onPart && onPart(out.slice(), 0, todo.length);
  let done = 0, pending = todo;
  // bis zu 3 Durchgänge: fehlgeschlagene Kacheln mit kleineren Abfragen erneut versuchen (sonst fehlen ganze Streifen)
  for (let round = 0; round < 3 && pending.length; round++) {
    if (round) await new Promise((r) => setTimeout(r, round === 1 ? 3000 : 8000));
    const failed = [], size = round ? 2 : 4;
    for (let i = 0; i < pending.length; i += size) {
      const batch = pending.slice(i, i + size);
      try { const list = parsePois(await overpass(cellQuery(batch))), by = {};
        for (const p of list) (by[cellKey(p.lat, p.lon)] = by[cellKey(p.lat, p.lon)] || []).push(p);
        for (const k of batch) { await idbPut("cells", k, { t: Date.now(), items: by[k] || [] }).catch(() => {}); out.push(...(by[k] || [])); }
      } catch (e) { failed.push(...batch); }
      if (!round) done += batch.length;
      onPart && onPart(out.slice(), done, todo.length);
    }
    pending = failed;
  }
  return { all: out, fails: pending.length, n: todo.length };
}
function routeGrid(pts) {
  const thin = []; let cum = 0, last = null; const cs = [];
  for (const p of pts) { if (last) { const d = distM(last[0], last[1], p[0], p[1]); if (d < 30) continue; cum += d; } thin.push(p); cs.push(cum); last = p; }
  const map = new Map(), key = (a, b) => a + "," + b;
  thin.forEach((p, i) => { const k = key(Math.floor(p[0] / .03), Math.floor(p[1] / .045)); if (!map.has(k)) map.set(k, []); map.get(k).push(i); });
  return { thin, cs, near(la, lo) { const a = Math.floor(la / .03), b = Math.floor(lo / .045); let bi = -1, bd = 1e12; for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) for (const i of map.get(key(a + da, b + db)) || []) { const d = distM(la, lo, thin[i][0], thin[i][1]); if (d < bd) { bd = d; bi = i; } } return bi < 0 ? null : [cs[bi], bd]; } };
}
async function poisForRoute(pts, tag) {
  const g = routeGrid(pts), seen = new Map(), here = G.last;
  let startD = 0; if (here) { const n = g.near(here.lat, here.lon); if (n && n[1] < 3000) startD = n[0]; }
  for (let i = 0; i < g.thin.length; i++) { const p = g.thin[i]; for (const dl of [-.025, 0, .025]) for (const dn of [-.035, 0, .035]) { const k = cellKey(p[0] + dl, p[1] + dn); if (!seen.has(k)) seen.set(k, g.cs[i]); } }
  const cells = [...seen.entries()].sort((a, b) => { const da = a[1] - startD, db = b[1] - startD; return (da >= -2000 ? da : 1e9 - da) - (db >= -2000 ? db : 1e9 - db); }).map((e) => e[0]);
  const keep = (list) => { const s = new Set(), res = []; for (const p of list) { const n = g.near(p.lat, p.lon); if (!n || n[1] > (RADIUS[p.cat] || 700)) continue; const k = p.lat.toFixed(5) + p.lon.toFixed(5) + p.cat; if (!s.has(k)) { s.add(k); res.push(p); } } return res; };
  const r = await loadCells(cells, (part, k, n) => { if (k < n) cb("setPois", { tag, items: keep(part), partial: true }); });
  if (r.n && r.fails === r.n) { toast("POIs nicht geladen (OpenStreetMap-Server ausgelastet?) – neuer Versuch in 2 min"); setTimeout(() => poisForRoute(pts, tag), 120000); return; }
  const items = keep(r.all);
  if (r.fails) { toast(`${items.length} POIs geladen – ${r.fails} Gebiete fehlen (Server ausgelastet), versuche es in 2 min erneut`); setTimeout(() => poisForRoute(pts, tag), 120000); }
  else if (r.n) toast(`${items.length} POIs entlang der Route geladen · © OpenStreetMap-Mitwirkende`);
  cb("setPois", { tag, items });
}
async function poisNear(lat, lon, radius, seq) {
  try {
    const dLa = radius / 111000, dLo = radius / (111000 * Math.cos(lat * RAD)), cells = [];
    for (let a = Math.floor((lat - dLa) / CELL); a <= Math.floor((lat + dLa) / CELL); a++) for (let b = Math.floor((lon - dLo) / CELL); b <= Math.floor((lon + dLo) / CELL); b++) cells.push("v2_" + a + "_" + b);
    const r = await loadCells(cells); if (r.n && r.fails === r.n) throw new Error("OpenStreetMap-Server nicht erreichbar");
    const lim = { fuel: 1, camping: 1, shelter: .5, camera: 1, pass: 1, table: .34, toilet: .34 };
    cb("setNear", { seq, lat, lon, items: r.all.filter((p) => distM(lat, lon, p.lat, p.lon) <= radius * (lim[p.cat] || .5)) });
  } catch (e) { cb("setNear", { seq, error: e.message || "offline?" }); }
}
async function accessCheck(pts, tag) {
  try {
    const g = routeGrid(pts), sample = []; let next = 0, step = Math.max(250, (g.cs[g.cs.length - 1] || 0) / 400);
    g.thin.forEach((p, i) => { if (g.cs[i] >= next) { sample.push(p); next += step; } }); sample.push(g.thin[g.thin.length - 1]);
    const bad = "^(no|private|forestry|agricultural)$", out = [], seen = new Set(); let ok = 0, fail = 0;
    for (let i = 0; i < sample.length - 1; i += 119) {
      const line = sample.slice(i, i + 120).map((p) => p[0].toFixed(5) + "," + p[1].toFixed(5)).join(",");
      const q = `[out:json][timeout:60];(way["highway"]["motor_vehicle"~"${bad}"](around:30,${line});way["highway"]["motorcycle"~"${bad}"](around:30,${line});way["highway"]["access"~"${bad}"][!"motor_vehicle"][!"motorcycle"](around:30,${line});way["highway"]["vehicle"~"${bad}"][!"motor_vehicle"][!"motorcycle"](around:30,${line}););out center tags;`;
      try { const j = await overpass(q); ok++;
        for (const e of j.elements || []) { if (seen.has(e.id) || !e.center) continue; seen.add(e.id); const t = e.tags || {}; const k = ["motorcycle", "motor_vehicle", "vehicle", "access"].find((x) => new RegExp(bad).test(t[x] || ""));
          out.push({ lat: e.center.lat, lon: e.center.lon, why: k ? `${k}=${t[k]}` : "Fahrverbot", hw: t.highway || "", name: t.name || "" }); }
      } catch { fail++; }
    }
    if (!ok) throw new Error("timeout"); if (fail) out.push({ partial: fail });
    cb("accessResult", { tag, items: out });
  } catch (e) { cb("accessResult", { tag, error: e.message || "offline?" }); }
}

// ---------------------------------------------------------------- GPX lesen, Route setzen, Bibliothek
function parseGpx(text) {
  const x = new DOMParser().parseFromString(text, "application/xml"); if (x.querySelector("parsererror")) throw new Error("keine gültige GPX-Datei");
  const pt = (n) => [parseFloat(n.getAttribute("lat")), parseFloat(n.getAttribute("lon"))];
  const nm = (n) => { const c = [...n.children].find((c) => c.localName === "name"); return c ? c.textContent.trim() : ""; };
  const tracks = [];
  for (const t of x.getElementsByTagNameNS("*", "trk")) { const pts = [...t.getElementsByTagNameNS("*", "trkpt")].map(pt).filter((p) => isFinite(p[0])); if (pts.length >= 2) tracks.push({ name: nm(t), pts }); }
  for (const r of x.getElementsByTagNameNS("*", "rte")) { const pts = [...r.getElementsByTagNameNS("*", "rtept")].map(pt).filter((p) => isFinite(p[0])); if (pts.length >= 2) tracks.push({ name: nm(r), pts }); }
  const wpts = [...x.getElementsByTagNameNS("*", "wpt")].map((w) => { const [lat, lon] = pt(w); return { lat, lon, name: nm(w) || "Wegpunkt" }; }).filter((w) => isFinite(w.lat));
  return { tracks, wpts };
}
const kmOf = (pts) => { let m = 0; for (let i = 1; i < pts.length; i++) m += distM(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); return m / 1000; };
let CUR = lsGet("t7web_route", null), PENDING = null;
function setRoute(pts, wpts, name) {
  CUR = { name, pts, wpts }; lsSet("t7web_route", CUR);
  cb("setRoute", CUR);
  poisForRoute(pts, `gpx:${pts.length}:${name || ""}`);
}
function useGpx(text, fname) {
  const g = parseGpx(text);
  if (g.tracks.length > 1) { PENDING = { g, fname }; cb("chooseTrack", { file: fname, tracks: g.tracks.map((t, i) => ({ i, name: t.name || `Strecke ${i + 1}`, km: kmOf(t.pts) })) }); return; }
  const t = g.tracks[0] || (g.wpts.length >= 2 ? { pts: g.wpts.map((w) => [w.lat, w.lon]) } : null);
  if (!t) { toast("Keine Strecke in der Datei"); return; }
  setRoute(t.pts, g.wpts, fname);
}
function selectTrack(i) {
  if (!PENDING) return; const t = PENDING.g.tracks[i]; if (!t) return;
  const g = routeGrid(t.pts), near = PENDING.g.wpts.filter((w) => { const n = g.near(w.lat, w.lon); return n && n[1] < 3000; });
  setRoute(t.pts, near, t.name || `${PENDING.fname} ${i + 1}`);
}
function libMeta(id, rec) {
  const o = { path: id, name: rec.name, src: rec.src, date: rec.date, size: rec.text.length };
  try { const g = parseGpx(rec.text), tr = g.tracks.length ? g.tracks : [];
    o.km = tr.reduce((a, t) => a + kmOf(t.pts), 0); o.pts = tr.reduce((a, t) => a + t.pts.length, 0); o.tracks = Math.max(1, tr.length); o.wpts = g.wpts.length;
    if (tr[0]) { o.lat = tr[0].pts[0][0]; o.lon = tr[0].pts[0][1]; }
    if (tr.length > 1) o.parts = tr.map((t, i) => ({ i, name: t.name || `Strecke ${i + 1}`, km: kmOf(t.pts), pts: t.pts.length }));
  } catch (e) { o.error = e.message; }
  return o;
}
const metaCache = new Map();
async function libList(seq) {
  const keys = await idbKeys("lib"), items = [];
  for (const k of keys) { let m = metaCache.get(k); if (!m) { const rec = await idbGet("lib", k); if (!rec) continue; m = libMeta(k, rec); metaCache.set(k, m); } items.push(m); }
  items.sort((a, b) => b.date - a.date);
  cb("libResult", { seq, items, active: CUR ? CUR.name : "" });
}
async function libAdd(name, text, src) {
  let base = name.replace(/\.gpx$/i, "").replace(/[\\/:*?"<>|]/g, "_").slice(0, 80) || "Track", n = base, i = 2;
  const keys = new Set(await idbKeys("lib")); while (keys.has(src + "/" + n)) n = `${base} (${i++})`;
  const id = src + "/" + n; await idbPut("lib", id, { name: n, src, date: Date.now(), text }); return id;
}
function pickFiles(accept, multiple) {
  return new Promise((res) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = !!multiple; i.style.display = "none";
    i.onchange = () => { res([...i.files]); i.remove(); }; document.body.appendChild(i); i.click(); });
}
async function pickGpx() {
  const files = await pickFiles(".gpx,application/gpx+xml,application/xml,text/xml", true); if (!files.length) return;
  toast(files.length > 1 ? `Importiere ${files.length} Dateien …` : "Lese GPX …");
  const ids = []; for (const f of files) { try { ids.push(await libAdd(f.name, await f.text(), "import")); } catch (e) { toast("Import fehlgeschlagen: " + f.name); } }
  if (files.length === 1 && ids[0]) { const rec = await idbGet("lib", ids[0]); try { useGpx(rec.text, rec.name); } catch (e) { toast("GPX-Fehler: " + e.message); } }
  else if (T7().libImported) T7().libImported(ids.length, files.length);
}

// ---------------------------------------------------------------- GPX-Aufnahme
const REC_KEY = "t7web_rec";
G.rec = lsGet(REC_KEY, null);
function recTick(l) {
  const r = G.rec; if (!r || !r.on || l.acc > 40) return;
  const last = r.pts[r.pts.length - 1];
  if (!last || distM(last[0], last[1], l.lat, l.lon) > 10) { if (last) r.km += distM(last[0], last[1], l.lat, l.lon) / 1000; r.pts.push([+l.lat.toFixed(6), +l.lon.toFixed(6), l.alt != null ? Math.round(l.alt) : null, new Date(l.t).toISOString()]); if (r.pts.length % 10 === 0) lsSet(REC_KEY, r); }
}
function gpxOf(name, pts, wpts) {
  const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="T7 Nav (iPhone)" xmlns="http://www.topografix.com/GPX/1/1">\n${(wpts || []).map((w) => `<wpt lat="${w[0]}" lon="${w[1]}"><name>${esc(w[2] || "Wegpunkt")}</name></wpt>`).join("\n")}\n<trk><name>${esc(name)}</name><trkseg>\n${pts.map((p) => `<trkpt lat="${p[0]}" lon="${p[1]}">${p[2] != null ? `<ele>${p[2]}</ele>` : ""}${p[3] ? `<time>${p[3]}</time>` : ""}</trkpt>`).join("\n")}\n</trkseg></trk>\n</gpx>\n`;
}

// ---------------------------------------------------------------- Teilen / Speichern
async function shareFile(name, data, mime, base64) {
  let blob;
  if (base64) { const b = atob(data.split(",").pop()), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); blob = new Blob([u], { type: mime }); }
  else blob = new Blob([data], { type: mime });
  const file = new File([blob], name, { type: mime });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } } catch (e) { if (e.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
}

// ---------------------------------------------------------------- Fahrtenbuch (im Speicher gespiegelt, damit rideLoad sofort antworten kann)
const RIDES = new Map();
(async () => { try { const d = await db(); const tx = d.transaction("rides", "readonly"); tx.objectStore("rides").openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { RIDES.set(c.key, c.value); c.continue(); } }; } catch {} })();

// ---------------------------------------------------------------- OBD über Bluetooth LE (Web Bluetooth – im Browser „Bluefy“ auf dem iPhone, Chrome auf Android/PC)
// Nur BLE-Adapter (z. B. Vgate iCar Pro BLE, OBDLink CX). Klassische ELM327 (Bluetooth Classic) lässt iOS grundsätzlich nicht zu.
const OBD = { dev: null, w: null, n: null, status: "aus", buf: "", waiter: null, gen: 0, vals: {}, t: {}, dtc: null };
const BLE_SERVICES = [0xfff0, 0xffe0, 0x18f0, "e7810a71-73ae-499d-8c15-faa9aef0c3f2", "0000fff0-0000-1000-8000-00805f9b34fb"];
const CYCLE = [0x0D, 0x0C, 0x0D, 0x0C, 0x05, 0x0D, 0x0C, 0x11, 0x0D, 0x0C, 0x42, 0x0D, 0x0C, 0x0F, 0x0D, 0x0C, 0x04];
const obdStatus = (s) => { OBD.status = s; };
function obdOnData(e) {
  const v = e.target.value, s = new TextDecoder().decode(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
  OBD.buf += s; if (OBD.buf.includes(">") && OBD.waiter) { const r = OBD.buf.split(">")[0]; OBD.buf = ""; const w = OBD.waiter; OBD.waiter = null; w(r); }
}
async function obdCmd(cmd, ms = 1500) {
  OBD.buf = ""; const data = new TextEncoder().encode(cmd + "\r");
  const p = new Promise((res) => { OBD.waiter = res; setTimeout(() => { if (OBD.waiter === res) { OBD.waiter = null; res(OBD.buf); } }, ms); });
  for (let i = 0; i < data.length; i += 20) { const part = data.slice(i, i + 20); if (OBD.w.properties.writeWithoutResponse) await OBD.w.writeValueWithoutResponse(part); else await OBD.w.writeValue(part); }
  return p;
}
function obdParse(pid, resp) { const hex = resp.toUpperCase().replace(/[^0-9A-F]/g, ""), key = "41" + pid.toString(16).toUpperCase().padStart(2, "0"), i = hex.indexOf(key); if (i < 0) return null; const d = hex.slice(i + 4), out = []; for (let k = 0; k + 1 < d.length; k += 2) out.push(parseInt(d.slice(k, k + 2), 16)); return out.length ? out : null; }
function obdDecode(pid, b) { const A = b[0], B = b[1] || 0; switch (pid) { case 0x0D: return A; case 0x0C: return b.length >= 2 ? (A * 256 + B) / 4 : null; case 0x05: case 0x0F: return A - 40; case 0x11: case 0x04: return A * 100 / 255; case 0x42: return b.length >= 2 ? (A * 256 + B) / 1000 : null; } return null; }
const PIDKEY = { 0x0D: "speed", 0x0C: "rpm", 0x05: "coolant", 0x0F: "air", 0x11: "thr", 0x04: "load", 0x42: "voltage" };
function obdDtcParse(resp) {
  const up = resp.toUpperCase(); if (up.includes("NO DATA")) return [];
  const hex = up.split(/\r|\n/).map((l) => l.trim().replace(/^[0-9A-F]:/, "")).join("").replace(/[^0-9A-F]/g, ""), i = hex.indexOf("43"); if (i < 0) return null;
  let b = []; for (let k = i + 2; k + 1 < hex.length; k += 2) b.push(parseInt(hex.slice(k, k + 2), 16));
  if (b.length && (b.length - 1) % 2 === 0 && b[0] === (b.length - 1) / 2) b = b.slice(1);
  const out = []; for (let k = 0; k + 1 < b.length; k += 2) { const b1 = b[k], b2 = b[k + 1]; if (!b1 && !b2) continue; out.push("PCBU"[b1 >> 6] + ((b1 >> 4) & 3) + (b1 & 15).toString(16).toUpperCase() + (b2 >> 4).toString(16).toUpperCase() + (b2 & 15).toString(16).toUpperCase()); }
  return out;
}
async function obdAttach(dev, g) {
  obdStatus("verbinde …");
  const gatt = await dev.gatt.connect(); let w = null, n = null;
  for (const s of await gatt.getPrimaryServices()) { for (const c of await s.getCharacteristics()) { if (!n && (c.properties.notify || c.properties.indicate)) n = c; if (!w && (c.properties.write || c.properties.writeWithoutResponse)) w = c; } if (w && n) break; }
  if (!w || !n) throw new Error("Adapter ohne passende Datenleitung");
  OBD.w = w; OBD.n = n; n.addEventListener("characteristicvaluechanged", obdOnData); await n.startNotifications();
  await obdCmd("ATZ", 2500); for (const c of ["ATE0", "ATL0", "ATS0", "ATH0", "ATAT1", "ATSP6"]) await obdCmd(c, 1500);
  obdStatus("verbunden"); let i = 0, errors = 0;
  while (g === OBD.gen && dev.gatt.connected) {
    if (OBD.dtc) { const cmd = OBD.dtc; OBD.dtc = null; const r = await obdCmd(cmd, 4000); if (cmd === "03") cb("dtcResult", { codes: obdDtcParse(r) }); else T7().dtcCleared && T7().dtcCleared(r.toUpperCase().includes("44")); }
    const pid = CYCLE[i++ % CYCLE.length], b = obdParse(pid, await obdCmd("01" + pid.toString(16).toUpperCase().padStart(2, "0"), 1500));
    if (!b) { if (++errors > 25) { obdStatus("keine Antwort vom Motorrad (Zündung an?)"); errors = 0; await new Promise((r) => setTimeout(r, 2000)); } continue; }
    errors = 0; const v = obdDecode(pid, b); if (v != null) { OBD.vals[PIDKEY[pid]] = v; OBD.t[PIDKEY[pid]] = performance.now(); }
  }
}
async function obdRun(dev) {
  const g = ++OBD.gen; OBD.dev = dev;
  dev.addEventListener("gattserverdisconnected", () => { if (g === OBD.gen) obdStatus("getrennt – verbinde neu …"); });
  while (g === OBD.gen) { try { await obdAttach(dev, g); } catch (e) { if (g !== OBD.gen) break; obdStatus(e.message || "Fehler"); } await new Promise((r) => setTimeout(r, 3000)); }
}
function obdConnect() {
  if (!navigator.bluetooth) { toast("Bluetooth geht nicht in Safari – T7 Nav im kostenlosen Browser „Bluefy“ öffnen"); return; }
  navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BLE_SERVICES })   // muss direkt im Tipp passieren
    .then((dev) => { lsSet("t7web_obd", dev.id); toast("Verbinde mit " + (dev.name || "Adapter") + " …"); obdRun(dev); })
    .catch((e) => { if (e.name !== "NotFoundError") toast("OBD: " + e.message); });
}
async function obdAutoReconnect() {   // beim Start: zuletzt genutzten Adapter wieder verbinden (wenn der Browser das erlaubt)
  const id = lsGet("t7web_obd", null); if (!id || !navigator.bluetooth || !navigator.bluetooth.getDevices) return;
  try { const d = (await navigator.bluetooth.getDevices()).find((x) => x.id === id); if (d) obdRun(d); } catch {}
}
let OBD_EXT = null;   // iOS-App: OBD-Werte kommen nativ (CoreBluetooth)
window.T7webObd = (o) => { OBD_EXT = o; };
function obdState() {
  if (OBD_EXT) return OBD_EXT;
  const o = { status: OBD.status, live: false }, now = performance.now();
  for (const k in OBD.vals) if (now - OBD.t[k] < 3000) o[k] = OBD.vals[k];
  o.live = o.speed != null || o.rpm != null; return o;
}

// ---------------------------------------------------------------- Sturzerkennung mit den iPhone-Sensoren (gleiche Logik wie in der Android-App)
const CRASH = { on: false, ref: [0, 0, 0], refN: 0, grav: [0, 0, 9.8], impactT: 0, impactG: 0, lastFastT: 0, since: 0, fired: -1e9, hiN: 0, stopT: 0 };   // fired weit in der Vergangenheit: sonst gäbe es in den ersten 2 min keinen Alarm
const gpsSpeed = () => { const o = obdState(); if (o.speed != null) return o.speed; const l = G.last; return l && performance.now() - l.mono < 5000 && l.spd != null ? l.spd : 0; };
function onMotion(e) {
  if (!CRASH.on) return; const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  const t = performance.now(), v = [a.x, a.y, a.z], g = Math.hypot(...v) / 9.81, spd = gpsSpeed();
  for (let i = 0; i < 3; i++) CRASH.grav[i] += (v[i] - CRASH.grav[i]) * .08;
  if (spd > 20) { CRASH.lastFastT = t; if (g > .7 && g < 1.3) { const k = CRASH.refN < 200 ? 1 / ++CRASH.refN : .005; for (let i = 0; i < 3; i++) CRASH.ref[i] += (CRASH.grav[i] - CRASH.ref[i]) * k; } }
  CRASH.hiN = g > 3.5 ? CRASH.hiN + 1 : 0;   // ≥ 3 Werte in Folge, keine Einzelspitzen (Schlagloch)
  if (CRASH.hiN >= 3 && t - CRASH.lastFastT < 5000) { if (!CRASH.impactT) CRASH.stopT = 0; CRASH.impactT = t; CRASH.impactG = Math.max(CRASH.impactG, g); }
  if (!CRASH.impactT || t - CRASH.impactT > 60000) { CRASH.impactT = 0; CRASH.impactG = 0; CRASH.since = 0; CRASH.stopT = 0; return; }
  if (spd < 3) { if (!CRASH.stopT) CRASH.stopT = t; } else CRASH.stopT = 0;
  const r = CRASH.ref, q = CRASH.grav, la = Math.hypot(...r), lb = Math.hypot(...q), tilt = la > 1 && lb > 1 ? Math.acos(Math.max(-1, Math.min(1, (r[0] * q[0] + r[1] * q[1] + r[2] * q[2]) / (la * lb)))) / RAD : 0;
  // liegt + steht; Stillstand allein (Ampel nach Schlagloch) nur bei sehr hartem Schlag direkt davor
  const hardStop = CRASH.impactG > 6 && CRASH.stopT && CRASH.stopT - CRASH.impactT <= 3000;
  const bad = spd < 3 && ((CRASH.refN > 50 && tilt > 50) || hardStop);
  if (bad) { if (!CRASH.since) CRASH.since = t; } else CRASH.since = 0;
  if (CRASH.since && t - CRASH.since > 12000 && t - CRASH.fired > 120000) { CRASH.fired = t; const why = `Schlag ${CRASH.impactG.toFixed(1)} g, Lage ${Math.round(tilt)}° gedreht`; CRASH.impactT = 0; CRASH.impactG = 0; CRASH.since = 0; cb("crashSuspect", why); }
}
window.T7webCrash = () => JSON.stringify(Object.assign({}, CRASH, { spd: gpsSpeed() }));   // Fehlersuche
window.T7webMotionTest = () => { CRASH.on = true; if (!CRASH.listening) { window.addEventListener("devicemotion", onMotion); CRASH.listening = true; } return "Sensor ohne Freigabe angehängt (nur Test am Rechner)"; };
function crashEnable(on) {
  CRASH.on = !!on; if (!on) return;
  const add = () => { if (!CRASH.listening) { window.addEventListener("devicemotion", onMotion); CRASH.listening = true; } };
  if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function")   // iOS: Erlaubnis nur direkt nach einem Tipp
    DeviceMotionEvent.requestPermission().then((s) => { if (s === "granted") { add(); toast("Sturzerkennung aktiv (Bewegungssensor erlaubt)"); } else toast("Bewegungssensor nicht erlaubt – Sturzerkennung aus"); }).catch(() => { if (CRASH.waitTap) return; CRASH.waitTap = true; const retry = () => { CRASH.waitTap = false; document.removeEventListener("touchend", retry); document.removeEventListener("click", retry); crashEnable(CRASH.on); }; document.addEventListener("touchend", retry); document.addEventListener("click", retry); });   // ohne Tipp abgelehnt: beim nächsten Tippen erneut fragen
  else add();
}

// ---------------------------------------------------------------- Notruf vom iPhone: Kurzbefehl (SMS ohne Rückfrage) oder Telegram (vollautomatisch) oder SMS-App
async function telegramSend(cfg, text, l) {
  const base = `https://api.telegram.org/bot${cfg.token}/`;
  const r = await fetch(base + "sendMessage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: cfg.chat, text }) });
  if (!r.ok) throw new Error("Telegram " + r.status);
  if (l) await fetch(base + "sendLocation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: cfg.chat, latitude: l.lat, longitude: l.lon }) }).catch(() => {});
}
function sendSos(number, text) {
  const cfg = lsGet("t7sosway", { mode: "sms" }), l = G.last, pos = l ? `\nPosition: https://maps.google.com/?q=${l.lat.toFixed(6)},${l.lon.toFixed(6)} (±${Math.round(l.acc)} m)` : "\nPosition unbekannt";
  const msg = text + pos;
  if (cfg.mode === "telegram" && cfg.token && cfg.chat) { telegramSend(cfg, msg, l).then(() => toast("Notruf per Telegram gesendet")).catch((e) => { toast("Telegram fehlgeschlagen – öffne SMS"); location.href = `sms:${(number || "").split(/[,;]/)[0].trim()}&body=${encodeURIComponent(msg)}`; }); return true; }
  if (cfg.mode === "shortcut") { location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(cfg.name || "T7 Notruf")}&input=text&text=${encodeURIComponent(msg)}`; return true; }
  location.href = `sms:${(number || "").split(/[,;]/)[0].trim()}&body=${encodeURIComponent(msg)}`; return true;
}

// ---------------------------------------------------------------- Sicherung
let pendingBackup = null;

// ---------------------------------------------------------------- Die Brücke
window.Android = {
  ready() { startGps(); keepAwake(); setInterval(push, 250); obdAutoReconnect(); if (CUR && CUR.pts) setTimeout(() => { cb("setRoute", CUR); poisForRoute(CUR.pts, `gpx:${CUR.pts.length}:${CUR.name || ""}`); }, 300); },
  openWeb(url) { if (/^https:\/\//.test(String(url))) window.open(String(url), "_blank", "noopener"); },   // Links (TET, Lost Places, Strava, Karten)
  setTyping() {}, setNav() {}, prefetchTiles() {}, setCrashDetect(on) { crashEnable(on); },
  // OBD gibt es im Browser nicht (kein Bluetooth in Safari)
  listObd() { if (!navigator.bluetooth) { toast("Bluetooth geht nicht in Safari – T7 Nav im kostenlosen Browser „Bluefy“ öffnen (App Store)"); return "[]"; } return JSON.stringify([{ name: "Bluetooth-LE-Adapter suchen …", addr: "web-ble" }]); },
  connectObd() { obdConnect(); }, disconnectObd() { OBD.gen++; try { OBD.dev && OBD.dev.gatt.disconnect(); } catch {} OBD.status = "aus"; localStorage.removeItem("t7web_obd"); },
  readDtc() { if (OBD.status !== "verbunden") return toast("OBD-Adapter nicht verbunden"); OBD.dtc = "03"; }, clearDtc() { if (OBD.status !== "verbunden") return toast("OBD-Adapter nicht verbunden"); OBD.dtc = "04"; },
  say(t) { speak(t, 1); }, say2(t, p) { speak(t, p); }, speechStats() { return JSON.stringify({ pending: 0, prio: speakPrio }); },
  getJson(url, id) { const host = (() => { try { return new URL(url).host; } catch { return ""; } })(); if (!["api.open-meteo.com", "api.rainviewer.com", "photon.komoot.io"].includes(host)) { T7().json && T7().json(id, null); return; }
    getJSON(url).then((j) => T7().json(id, j)).catch((e) => T7().json(id, e.message === "429" ? { __error: 429 } : null)); },
  elevation(lats, lons, seq) { (async () => { try { const la = lats.split(","), lo = lons.split(","), out = []; for (let i = 0; i < la.length; i += 100) { const r = await getJSON(`https://api.open-meteo.com/v1/elevation?latitude=${la.slice(i, i + 100).join(",")}&longitude=${lo.slice(i, i + 100).join(",")}`); out.push(...r.elevation); } cb("elevation", { seq, ele: out }); } catch (e) { cb("elevation", { seq, error: e.message || "offline?" }); } })(); },
  route(req) { doRoute(req); }, trace(req) { doTrace(req); }, attrs(req) { doAttr(req); }, search(q, lat, lon, seq) { doSearch(q, lat, lon, seq); },
  fetchPois() { if (CUR && CUR.pts) poisForRoute(CUR.pts, `gpx:${CUR.pts.length}:${CUR.name || ""}`); },
  fetchPoisFor(ptsJson, tag) { try { poisForRoute(JSON.parse(ptsJson), tag); } catch {} },
  fetchPoisNear(lat, lon, radius, seq) { poisNear(lat, lon, radius, seq); },
  accessCheck(ptsJson, tag) { try { accessCheck(JSON.parse(ptsJson), tag); } catch {} },
  clearRoute() { CUR = null; localStorage.removeItem("t7web_route"); cb("setRoute", null); },
  pickGpx() { pickGpx(); }, selectTrack(i) { selectTrack(i); },
  libList(seq) { libList(seq); },
  libLoad(id) { idbGet("lib", id).then((rec) => { if (!rec) return toast("Datei nicht gefunden"); toast("Lade " + rec.name + " …"); try { useGpx(rec.text, rec.name); } catch (e) { toast("GPX-Fehler: " + e.message); } }); },
  libLoadTrack(id, i) { idbGet("lib", id).then((rec) => { if (!rec) return; const g = parseGpx(rec.text), t = g.tracks[i]; if (!t) return toast("Strecke nicht gefunden"); const gr = routeGrid(t.pts); setRoute(t.pts, g.wpts.filter((w) => { const n = gr.near(w.lat, w.lon); return n && n[1] < 3000; }), t.name || `${rec.name} ${i + 1}`); }); },
  libDelete(id) { idbDel("lib", id); metaCache.delete(id); return true; },
  libRename(id, newName) { (async () => { const rec = await idbGet("lib", id); if (!rec) return; const nid = await libAdd(newName, rec.text, rec.src); await idbDel("lib", id); metaCache.delete(id); T7().libResult && libList(-1); })(); return id; },
  saveGpx(name, xml) { libAdd(name, xml, "aufnahme").then(() => toast("Track gespeichert: " + name)); },
  recStart() { G.rec = { on: true, km: 0, pts: [], wpts: [], name: "Fahrt " + new Date().toLocaleString("de-DE").replace(/[/:]/g, "-") }; lsSet(REC_KEY, G.rec); return G.rec.name; },
  recWaypoint(lat, lon, name) { if (G.rec && G.rec.on) { G.rec.wpts.push([lat, lon, name]); lsSet(REC_KEY, G.rec); } },
  recStop() { const r = G.rec; if (!r || !r.on) return ""; r.on = false; localStorage.removeItem(REC_KEY); G.rec = null; if (r.pts.length >= 2) libAdd(r.name, gpxOf(r.name, r.pts, r.wpts), "aufnahme").then(() => toast("Aufnahme gespeichert: " + r.name)); return r.name; },
  recState() { const r = G.rec; return JSON.stringify({ on: !!(r && r.on), km: r ? r.km : 0, file: r ? r.name : "", pts: r ? r.pts.map((p) => [p[0], p[1]]) : [] }); },
  shareFile(name, data, mime, base64) { shareFile(name, data, mime, base64); },
  // Fahrtenbuch
  rideSave(id, json) { try { RIDES.set(id, json); idbPut("rides", id, json); } catch {} },
  rideList(seq) { const items = [...RIDES.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([, j]) => { try { const o = JSON.parse(j); delete o.pts; return o; } catch { return null; } }).filter(Boolean); cb("rideListResult", { seq, items }); },
  rideLoad(id) { return RIDES.get(id) || ""; },
  rideDelete(id) { RIDES.delete(id); idbDel("rides", id); return true; },
  // Notfall: iOS erlaubt kein automatisches Senden – SMS-App mit fertigem Text öffnen
  sosHasPermission() { return true; }, sosRequestPermission() {},
  // neu seit v2.x der Android-App: im Browser schlank nachgebildet
  motionLastMove() { return G.lastMove || 0; },             // Fahrtenbuch: letzte Bewegung (Hintergrund-Lücken)
  setManeuvers() {},                                        // Hintergrund-Ansagen macht die iOS-App selbst (ios-bridge)
  loadGpxText(name, xml) { libAdd(name, xml, "aufnahme").then((id) => id && this.libLoad(id)).catch(() => toast("TracBack konnte nicht geladen werden")); },
  sendSos(number, text) { return sendSos(number, text); },
  sosTest(text) { const cfg = lsGet("t7sosway", { mode: "sms" }); if (cfg.mode !== "telegram") return toast("Test nur für Telegram – Kurzbefehl/SMS bitte im Kurzbefehle-App testen"); telegramSend(cfg, text || "T7 Nav: Testnachricht – alles in Ordnung.", G.last).then(() => toast("Testnachricht per Telegram gesendet")).catch((e) => toast("Telegram-Test fehlgeschlagen: " + e.message)); },
  // Speicher
  storageInfo(seq) { (async () => { let est = { usage: 0 }; try { est = await navigator.storage.estimate(); } catch {} let tiles = 0; try { const c = await caches.open("t7-tiles"); tiles = (await c.keys()).length * 15000; } catch {}
    const lib = (await idbAll("lib").catch(() => [])).reduce((a, r) => a + (r.text || "").length, 0), cells = (await idbKeys("cells").catch(() => [])).length * 8000, rides = [...RIDES.values()].reduce((a, j) => a + j.length, 0);
    cb("storageResult", { seq, tiles, poi: cells, rides, gpx: lib, tracks: 0, total: est.usage || 0 }); })(); },
  clearCache(kind) { if (kind === "tiles") caches.delete("t7-tiles"); else if (kind === "poi") idbClear("cells"); return true; },
  // Fehlerprotokoll
  logInfo() { const l = lsGet(LOG_KEY, []); return JSON.stringify({ size: l.join("\n").length, lines: l.length }); },
  logShare() { const l = lsGet(LOG_KEY, []); if (!l.length) return toast("Protokoll ist leer"); shareFile(`T7-Fehlerprotokoll-${new Date().toISOString().slice(0, 10)}.txt`, `T7 Nav (iPhone/Browser) · ${navigator.userAgent}\n\n` + l.join("\n"), "text/plain", false); },
  logClear() { const had = lsGet(LOG_KEY, []).length > 0; localStorage.removeItem(LOG_KEY); return had; },
  logWrite(m) { logError("JS", m); },
  // Sicherung
  backupExport(localJson) { const rides = {}; for (const [k, v] of RIDES) rides[k] = v;
    shareFile(`T7Nav-Sicherung-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: "T7Nav", version: "web", created: new Date().toLocaleString("de-DE"), local: JSON.parse(localJson), rides }), "application/json", false); },
  backupPick() { pickFiles(".json,application/json", false).then(async (f) => { if (!f[0]) return; try { const o = JSON.parse(await f[0].text()); if (o.app !== "T7Nav") return toast("Das ist keine T7-Nav-Sicherung"); pendingBackup = o;
    cb("backupPicked", { created: o.created, version: o.version, keys: Object.keys(o.local || {}).length, rides: Object.keys(o.rides || {}).length }); } catch (e) { toast("Sicherung nicht lesbar"); } }); },
  backupApply() { const o = pendingBackup; if (!o) return ""; for (const [k, v] of Object.entries(o.rides || {})) { RIDES.set(k, v); idbPut("rides", k, v); } pendingBackup = null; return JSON.stringify(o.local || {}); },
};

// ---------------------------------------------------------------- Service Worker (App offline starten, Kartenkacheln zwischenspeichern)
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Service Worker", e));
})();
