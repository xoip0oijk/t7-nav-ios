// T7 Nav – Service Worker: App-Dateien offline verfügbar, Kartenkacheln zwischenspeichern (zuerst Speicher, dann Netz).
const APP = "t7-app-20261130104831", TILES = "t7-tiles", MAX_TILES = 4000;
const SHELL = ["./", "index.html", "app.js", "web-bridge.js", "manifest.webmanifest", "icon-180.png", "icon-512.png", "simple.html", "simple.webmanifest", "gpx-editor.html", "fonts/Inter-400-latin-ext.woff2", "fonts/Inter-400-latin.woff2", "fonts/Inter-500-latin-ext.woff2", "fonts/Inter-500-latin.woff2", "fonts/Inter-600-latin-ext.woff2", "fonts/Inter-600-latin.woff2", "fonts/Inter-700-latin-ext.woff2", "fonts/Inter-700-latin.woff2", "fonts/SairaCondensed-500-latin-ext.woff2", "fonts/SairaCondensed-500-latin.woff2", "fonts/SairaCondensed-600-latin-ext.woff2", "fonts/SairaCondensed-600-latin.woff2", "fonts/SairaCondensed-700-latin-ext.woff2", "fonts/SairaCondensed-700-latin.woff2", "fonts/SairaCondensed-800-latin-ext.woff2", "fonts/SairaCondensed-800-latin.woff2", "fonts/ShareTechMono-400-latin.woff2"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("t7-app-") && k !== APP).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const isTile = (u) => /tile\.openstreetmap\.org|tile\.opentopomap\.org|arcgisonline\.com\/ArcGIS\/rest\/services\/(World_Imagery|Reference)/.test(u);
let trimming = false;
async function trim() { if (trimming) return; trimming = true; try { const c = await caches.open(TILES), ks = await c.keys(); for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]); } finally { trimming = false; } }
self.addEventListener("fetch", (e) => {
  const u = e.request.url;
  if (e.request.method !== "GET") return;
  if (isTile(u)) {
    e.respondWith(caches.open(TILES).then(async (c) => {
      const hit = await c.match(u); if (hit) return hit;
      const r = await fetch(e.request); if (r.ok && (r.type === "cors" || r.type === "basic")) { c.put(u, r.clone()); if (Math.random() < .02) trim(); } return r;
    }));
    return;
  }
  if (new URL(u).origin === self.location.origin) {
    // eigene Dateien: Netz zuerst (Updates), sonst aus dem Speicher (offline)
    e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(APP).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match("index.html"))));
  }
});
