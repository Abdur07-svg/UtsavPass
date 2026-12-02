// UtsavPass Service Worker (Static App Shell Caching Only; Never Caches Auth or Live API Responses)
const CACHE_NAME = 'utsavpass-v3-shell';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './operator.html',
  './live.html',
  './manifest.json',
  './css/app/tokens.css',
  './css/app/components.css',
  './css/app/shell.css',
  './css/app/pages.css',
  './js/app/config.js',
  './js/app/utils/helpers.js',
  './js/app/utils/qr.js',
  './js/app/services/supabase-client.js',
  './js/app/data/mock-data.js',
  './js/app/services/store.js',
  './js/app/components/ui.js',
  './js/app/components/charts.js',
  './js/app/pages/dashboard.js',
  './js/app/pages/competitions.js',
  './js/app/pages/categories.js',
  './js/app/pages/registrations.js',
  './js/app/pages/participants.js',
  './js/app/pages/operators.js',
  './js/app/pages/heats.js',
  './js/app/pages/results.js',
  './js/app/pages/payments.js',
  './js/app/pages/live-results-admin.js',
  './js/app/pages/settings.js',
  './js/app/main.js',
  './js/app/operator-desk.js',
  './js/app/public-live.js',
  './assets/icons/logo.svg',
  './assets/icons/favicon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // Strictly NEVER cache Supabase Auth, PostgREST RPC, or cross-origin requests
  if (url.origin !== self.location.origin || url.pathname.includes('/auth/') || url.pathname.includes('/rest/')) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;
      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const clone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return networkResponse;
      });
    })
  );
});
