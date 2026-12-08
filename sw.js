const CACHE_NAME = 'gai-helper-shell-v3';
const SHELL_FILES = [
  './',
  './index.html',
  './src/styles.css',
  './src/app.js',
  './src/data.js',
  './manifest.webmanifest',
  './assets/icon.svg',
  './data/manifest.json',
  './data/catalog.json',
  './data/koap/chapter-12.json',
  './data/koap/12-7.json',
  './data/koap/procedure-articles.json',
  './data/pdd/sections.json',
  './data/updates.json',
  './data/sources.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const isData = new URL(request.url).pathname.includes('/data/');
  if (isData) {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
      return response;
    }).catch(() => caches.match(request).then((cached) => cached || Response.error())));
    return;
  }
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
    return response;
  })));
});
