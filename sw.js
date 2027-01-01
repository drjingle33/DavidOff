'use strict';
const CACHE = 'davidoff-1.36.0';
const SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './video.js',
  './games.js',
  './solitaire.js',
  './yams.js',
  './games/bijoux/index.html',
  './games/bijoux/style.css',
  './games/bijoux/game.js',
  './sound.js',
  './contact.js',
  './ring.js',
  './updater.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Force a network revalidation so a new service worker cannot cache old app files.
    const requests = SHELL.map((url) => new Request(url, { cache: 'reload' }));
    await cache.addAll(requests);
    // Installation automatique : aucune action demandée sur la tablette.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((key) => key.startsWith('davidoff-') && key !== CACHE)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  const scopePath = new URL(self.registration.scope).pathname;

  if (request.method !== 'GET' ||
      url.origin !== self.location.origin ||
      !url.pathname.startsWith(scopePath)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const networkResponse = await fetch(request, { cache: 'no-store' });
        if (networkResponse.ok) return networkResponse;
      } catch (_) {}
      return (await caches.match(request)) || (await caches.match('./index.html')) || Response.error();
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (_) {
      return Response.error();
    }
  })());
});
