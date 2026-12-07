/* Cuan City — service worker (offline-first untuk file game, jaringan dulu untuk halaman utama)
   Naikkan VERSION setiap kali index.html atau ikon diubah supaya cache lama dibersihkan. */
const VERSION = 'v1';
const CORE = `cuan-city-core-${VERSION}`;
const FONTS = `cuan-city-fonts-${VERSION}`;

const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-192.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'favicon-32.png',
  'favicon-48.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CORE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('cuan-city-') && k !== CORE && k !== FONTS)
            .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts: stylesheet = stale-while-revalidate, file font = cache-first
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONTS).then(async (cache) => {
        const cached = await cache.match(req);
        const fetching = fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
          return res;
        }).catch(() => cached);
        return cached || fetching;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Halaman utama: jaringan dulu (pemain dapat versi terbaru), cadangan dari cache saat offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CORE).then((c) => c.put('index.html', copy));
        }
        return res;
      }).catch(() =>
        caches.match('index.html').then((r) => r || caches.match('./'))
      )
    );
    return;
  }

  // File lain di domain sendiri: cache dulu, lalu jaringan
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CORE).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});



