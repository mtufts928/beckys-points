// Offline support: cache the app shell on install, serve it cache-first.
// Requests to other sites (Open Food Facts, Fitbit) always go to the network.
const VERSION = 'a82885eba4';
const CACHE = 'beckys-points-' + VERSION;
const SHELL = ["./","./app.js","./config.js","./dates.js","./fitbit.js","./fonts/nunito-latin.woff2","./icons/flower.svg","./icons/heart-outline.svg","./icons/heart.svg","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-512.png","./icons/icon.svg","./index.html","./manifest.webmanifest","./menopause-content.js","./menopause.js","./points.js","./recipes.js","./storage.js","./styles.css","./vendor/zxing.min.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('beckys-points-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('./index.html'))));
});
