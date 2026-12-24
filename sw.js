// Offline support for the Home Screen app. The game page is fetched fresh when online
// (so updates arrive at once) and served from the cache when offline. Icons and fonts
// come from the cache first. Bump VERSION to drop old caches.
const VERSION = 'rt-3';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/hood-1-152.png', './icons/hood-1-167.png', './icons/hood-1-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon.svg', './icons/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const page = req.mode === 'navigate' || (url.origin === location.origin && /\/(index\.html)?$/.test(url.pathname));
  if (page) {
    // Network first: a fresh copy when online, the cached one offline.
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put('./index.html', copy));
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Videos are big and phones ask for them in pieces, so leave them (and their pictures) to the browser.
  if (/\/media\/[^/]+\.(mp4|jpg)$/.test(url.pathname)) return;
  // Everything else (icons, fonts): cache first, then the network, keeping a copy.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});
