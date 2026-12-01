/* Signal service worker: versioned cache, network first, falls back to the cache when offline. */
const VERSION = "signal-v1";
const FILES = [
  "./", "index.html", "app.js", "style.css", "manifest.webmanifest",
  "icons/icon.svg", "icons/icon-maskable.svg",
  "../assets/tokens.css",
  "../assets/fonts/inter.woff2", "../assets/fonts/newsreader.woff2", "../assets/fonts/newsreader-italic.woff2"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, {cache: "reload"}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("signal-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const keyFor = (request) => { const u = new URL(request.url); return u.origin + u.pathname; };

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") cache.put(keyFor(request), response.clone());
      return response;
    } catch (error) {
      const hit = await cache.match(keyFor(request));
      if (hit) return hit;
      if (request.mode === "navigate") {
        const page = await cache.match(new URL("index.html", self.registration.scope).href);
        if (page) return page;
      }
      return Response.error();
    }
  })());
});
