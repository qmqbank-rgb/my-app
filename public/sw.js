const SW_VERSION = "qmqbank-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (
    request.method === "GET" &&
    request.mode === "navigate"
  ) {
    event.respondWith(fetch(request));
  }
});
