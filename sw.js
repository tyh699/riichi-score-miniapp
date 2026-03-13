const CACHE_NAME = "riichi-score-pwa-v1";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./pwa.css",
  "./pwa-app.js",
  "./manifest.webmanifest",
  "./web/engine.bundle.js",
  "./assets/pwa/icon.svg",
  "./assets/tiles/0m.svg",
  "./assets/tiles/0p.svg",
  "./assets/tiles/0s.svg",
  "./assets/tiles/1m.svg",
  "./assets/tiles/1p.svg",
  "./assets/tiles/1s.svg",
  "./assets/tiles/2m.svg",
  "./assets/tiles/2p.svg",
  "./assets/tiles/2s.svg",
  "./assets/tiles/3m.svg",
  "./assets/tiles/3p.svg",
  "./assets/tiles/3s.svg",
  "./assets/tiles/4m.svg",
  "./assets/tiles/4p.svg",
  "./assets/tiles/4s.svg",
  "./assets/tiles/5m.svg",
  "./assets/tiles/5p.svg",
  "./assets/tiles/5s.svg",
  "./assets/tiles/6m.svg",
  "./assets/tiles/6p.svg",
  "./assets/tiles/6s.svg",
  "./assets/tiles/7m.svg",
  "./assets/tiles/7p.svg",
  "./assets/tiles/7s.svg",
  "./assets/tiles/8m.svg",
  "./assets/tiles/8p.svg",
  "./assets/tiles/8s.svg",
  "./assets/tiles/9m.svg",
  "./assets/tiles/9p.svg",
  "./assets/tiles/9s.svg",
  "./assets/tiles/east.svg",
  "./assets/tiles/south.svg",
  "./assets/tiles/west.svg",
  "./assets/tiles/north.svg",
  "./assets/tiles/white.svg",
  "./assets/tiles/green.svg",
  "./assets/tiles/red.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(event.request)
        .then((response) => {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cloned));
          return response;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
