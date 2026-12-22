// Offline-Hülle: App-Dateien aus dem Cache, Produktdaten immer frisch aus dem Netz
const V = 'scanner-v9';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'facts.js', 'glossar.js', 'ki.js', 'scan-worker.js', 'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // no-cache: immer beim Server nachfragen, sonst zeigt das iPhone bis zu 10 Minuten eine alte Version
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(V).then(c => c.put(u.origin + u.pathname, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
