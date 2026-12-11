const CACHE_NAME = 'cyber-monopoly-v4.0.1';
const RELATIVE_STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './favicon.svg',
];

function resolveScopedUrls() {
  const base = (self.registration && self.registration.scope) || self.location.href;
  return RELATIVE_STATIC_ASSETS.map((rel) => new URL(rel, base).toString());
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(resolveScopedUrls().map((u) => cache.add(u)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // API 與即時通訊請求直連網路，不寫入靜態快取
  if (
    url.pathname.includes('/api/') ||
    url.pathname.includes('/openapi/') ||
    url.pathname.includes('/socket.io/')
  ) {
    return;
  }

  // 靜態資源：網路優先，離線時回退快取
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') {
            const base = (self.registration && self.registration.scope) || self.location.href;
            return (
              caches.match(new URL('./index.html', base).toString()) ||
              caches.match(new URL('./', base).toString())
            );
          }
          return undefined;
        })
      )
  );
});
