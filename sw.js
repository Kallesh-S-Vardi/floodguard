// FloodGuard service worker
// 1) Phone notifications  2) Offline mode (caches the app files)

const CACHE = "floodguard-v1";

// Must be cached for the app to work offline
const APP_FILES = [
  "./",
  "index.html",
  "css/style.css",
  "js/simulator.js",
  "js/riskEngine.js",
  "js/riverCanvas.js",
  "js/alerts.js",
  "js/storage.js",
  "js/charts.js",
  "js/locations.js",
  "js/admin.js",
  "js/selftest.js",
  "js/app.js"
];

// Nice to have (the app still works if one of these is missing)
const EXTRA_FILES = [
  "manifest.json",
  "icon-192.png",
  "icon-512.png"
];

// Graph and map libraries from the internet
const LIBRARY_FILES = [
  "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
];

function saveCopy(url) {
  return fetch(url).then(function (res) {
    if (res.ok) {
      return caches.open(CACHE).then(function (cache) {
        return cache.put(url, res);
      });
    }
  }).catch(function () {});
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(APP_FILES);
    }).then(function () {
      return Promise.all(EXTRA_FILES.concat(LIBRARY_FILES).map(saveCopy));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.filter(function (n) {
        return n !== CACHE;
      }).map(function (n) {
        return caches.delete(n);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Map pictures need internet, so do not cache them
  if (url.hostname.indexOf("tile.openstreetmap.org") !== -1) return;

  const sameSite = url.origin === self.location.origin;
  const isLibrary = LIBRARY_FILES.indexOf(req.url) !== -1;
  if (!sameSite && !isLibrary) return;

  // Libraries rarely change: use the saved copy first
  if (isLibrary) {
    event.respondWith(
      caches.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          const copy = res.clone();
          if (res.ok) caches.open(CACHE).then(function (c) { c.put(req, copy); });
          return res;
        });
      })
    );
    return;
  }

  // App files: try the internet first (so updates arrive), saved copy when offline
  event.respondWith(
    fetch(req).then(function (res) {
      const copy = res.clone();
      if (res.ok) caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === "navigate") return caches.match("index.html");
        return new Response("", { status: 504 });
      });
    })
  );
});

// Tapping a notification opens the app
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(function (list) {
      if (list.length > 0) return list[0].focus();
      return self.clients.openWindow("./");
    })
  );
});