// Offline cache: serve the app shell from cache, refresh it in the background.
const CACHE = 'hineni-v41';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/dial.js', 'js/zmanim.js', 'js/solar.js', 'js/hebrew.js', 'js/calendar.js', 'js/lore.js', 'js/art.js', 'js/levels.js', 'js/parshah.js', 'js/intro.js', 'js/sky.js', 'js/places.js', 'js/sound.js', 'icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Network first, so everyone always gets one consistent, current version; the cache is only for offline.
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
