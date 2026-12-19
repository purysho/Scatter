// Scatter service worker — scoped to /Scatter/, versioned cache. Bump CACHE on release.
const CACHE = 'scatter-v1.0.0';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const isStatic = url.origin === location.origin && /\.(js|css|png|svg|webmanifest)$/.test(url.pathname);
  if (isStatic) {
    // Cache-first for hashed static assets (immutable per build), network fallback + runtime fill.
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    })));
    return;
  }
  // Navigations/documents: network-first (fresh app shell), cached shell offline.
  e.respondWith(fetch(e.request).then(res => {
    const copy = res.clone();
    if (res.ok && url.origin === location.origin) caches.open(CACHE).then(c => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || caches.match('./index.html'))));
});
