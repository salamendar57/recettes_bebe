// Service worker : l'app fonctionne hors ligne.
// Changer VERSION à chaque mise à jour des fichiers pour forcer le rafraîchissement.
const VERSION = 'ptits-plats-v4';
const IMG_CACHE = 'ptits-plats-img';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/favicon-64.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'data/ingredients.js', 'data/r1.js', 'data/r2.js', 'data/r3.js', 'data/r4.js', 'data/r2b.js', 'data/r3b.js', 'data/r4b.js', 'data/famille.js', 'data/credits.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // Seulement nos propres anciens caches : le carnet de diversification partage la même origine
      .then(keys => Promise.all(keys.filter(k => k.startsWith('ptits-plats') && k !== VERSION && k !== IMG_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Page : réseau d'abord (pour recevoir les mises à jour), cache si hors ligne
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put('index.html', copy)); return res; })
        .catch(() => caches.match('index.html'))
    );
    return;
  }

  // Photos (Wikimedia Commons) : cache dédié conservé entre les versions
  if (url.hostname === 'thumb.wikimedia.org' || url.hostname === 'upload.wikimedia.org') {
    e.respondWith(
      caches.open(IMG_CACHE).then(c => c.match(req.url).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req.url, res.clone()); return res; })))
    );
    return;
  }

  // Fichiers de l'app et polices : cache d'abord, puis réseau
  if (url.origin === location.origin || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
