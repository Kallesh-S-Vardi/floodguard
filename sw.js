// FloodGuard service worker
// Needed so phone notifications work. Offline caching is added in Step 10.

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(function (list) {
      if (list.length > 0) return list[0].focus();
      return self.clients.openWindow("./");
    })
  );
});