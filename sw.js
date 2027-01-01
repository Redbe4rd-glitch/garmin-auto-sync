const CACHE_NAME = 'garmin-hub-shell-v2';
const APP_SHELL = [
  './intervals.html',
  './intervals.css',
  './intervals-core.js',
  './intervals-api.js',
  './intervals-utils.js',
  './intervals-dashboard.js',
  './intervals-detail.js',
  './intervals-schedule.js',
  './intervals-library.js',
  './intervals-coach.js',
  './intervals-ui.js',
  './intervals.js',
  './garmin-hub-icon.svg',
  './garmin-hub-icon-192.png',
  './garmin-hub-icon-512.png',
  './apple-touch-icon-180.png',
  './manifest.webmanifest'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys
      .filter(key => key !== CACHE_NAME)
      .map(key => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request).then(cached => cached || caches.match('./intervals.html')))
    );
  }
});
