// Service worker: la app funciona sin conexión.
// IMPORTANTE: subir el número de CACHE cada vez que se cambie algún archivo de la app.
const CACHE = 'gymgo-v3';
const IMG_CACHE = 'gymgo-fotos'; // fotos de ejercicios: se guardan la primera vez que se ven y no se borran al actualizar
const FILES = ['./', 'index.html', 'app.js', 'styles.css', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== IMG_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // Fotos de la base libre: primero la caché (no cambian nunca)
  if (url.hostname === 'raw.githubusercontent.com') {
    e.respondWith(caches.open(IMG_CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }))));
    return;
  }
  if (url.origin !== location.origin) return; // YouTube y demás: directo a la red

  // Archivos de la app: primero la caché (rápido y sin conexión); por detrás se actualiza desde la red.
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(cached => {
    const net = fetch(e.request).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => cached || caches.match('index.html'));
    return cached || net;
  }));
});
