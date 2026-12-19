/*
 * Service worker di Nook.
 * Fa una cosa sola: tiene in cache l'"involucro" dell'app (HTML, JS, CSS,
 * font, icone) così Nook si apre velocemente e si installa come app.
 * NON mette in cache i dati dei luoghi, le ricerche o le mappe: quelli
 * arrivano sempre freschi dalla rete, per non mostrare informazioni vecchie.
 */
const VERSION = 'nook-shell-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icons/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // mappe, OpenStreetMap, ricerche: sempre dalla rete

  // Pagine: prima la rete, se offline la copia salvata dell'app.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put('/', copy)); return res; })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // File statici con nome versionato: prima la cache, poi la rete.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
