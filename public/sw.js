/* HomeWork237 service worker — minimal, installability only.
   Chrome only offers "Install app" when a service worker with a fetch
   handler is registered. This one caches the app shell (same-origin
   static files) so the installed app still opens offline, and never
   caches API calls or POSTs — live jobs, houses and messages always
   come from the network. */
const CACHE = 'homework237-v1';
const SHELL = ['/', '/index.html', '/styles.css', '/app.js', '/logo.webp', '/favicon.png', '/icon-192.png', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // API calls and uploads: network only, never cached.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads')) return;
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('/index.html')))
  );
});
