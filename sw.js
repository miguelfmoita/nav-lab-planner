const prefix = "planner-" + self.registration.scope + "-",
  cache = prefix + "0.4.1";
const files = [
  "./",
  "index.html",
  "app.js?v=0.4.1",
  "library.js?v=0.4.1",
  "layers.js?v=0.4.1",
  "segment-analysis.js?v=0.4.1",
  "leaflet.css",
  "leaflet.js",
  "manifest.webmanifest",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
];
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(cache)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  );
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(prefix) && k !== cache)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
self.onfetch = (e) => {
  if (
    !files.some(
      (f) => new URL(f, self.registration.scope).href === e.request.url,
    )
  )
    return;
  e.respondWith(
    caches.open(cache).then(async (c) => {
      try {
        const response = await fetch(e.request);
        if (response.ok) await c.put(e.request, response.clone());
        return response;
      } catch {
        return c.match(e.request);
      }
    }),
  );
};
