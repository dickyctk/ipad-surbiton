/* iPad 家庭看板 Service Worker — Lightweight offline cache for legacy iPads */
var CACHE_NAME = 'ipad-v5';
var ASSETS = [
  './',
  './index.html',
  './css/styles.css?v=3',
  './js/data.js?v=5',
  './js/qr.js',
  './js/audio.js',
  './js/live.js?v=3',
  './js/app.js?v=5',
  './manifest.json',
  './assets/icon.svg',
  './assets/thames_surbiton.jpg',
  './assets/mountain.jpg',
  './assets/hk_harbour.jpg'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS);
    }).catch(function () {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE_NAME) return caches.delete(k);
      }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  if (e.request.url.indexOf(self.location.origin) !== 0) return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE_NAME).then(function (cache) {
        cache.put(e.request, copy);
      }).catch(function () {});
      return res;
    }).catch(function () {
      return caches.match(e.request);
    })
  );
});
