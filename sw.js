const CACHE_NAME = "moallem-nabd-cache-v1.5.0";
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./sw.js",
  "./AmiriQuran-Regular.ttf"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE.map((u) => new Request(u, { cache: "reload" }))))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME && !key.startsWith("moallem-nabd-mushaf-images") && !key.startsWith("moallem-nabd-tilawa-")).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const reqUrl = new URL(event.request.url);
  if (reqUrl.hostname.endsWith("mp3quran.net")) return;
  const lm = reqUrl.pathname.match(/\/tilawa-local\/(khalid|minshawi)\/(\d{3})\.mp3$/);
  if (lm) {
    event.respondWith((async () => {
      const bases = { khalid: "https://cdn.mp3quran.net/audio/khalid-jalil/r1/", minshawi: "https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/" };
      const c = await caches.open("moallem-nabd-tilawa-" + lm[1]);
      const m = await c.match(bases[lm[1]] + lm[2] + ".mp3");
      if (!m) return new Response("", { status: 404 });
      const blob = await m.blob(); const size = blob.size;
      const rg = event.request.headers.get("range");
      const mm = rg && rg.match(/bytes=(\d*)-(\d*)/);
      if (!mm) return new Response(blob, { status: 200, headers: { "Content-Type": "audio/mpeg", "Content-Length": String(size), "Accept-Ranges": "bytes" } });
      let a = mm[1] === "" ? size - parseInt(mm[2], 10) : parseInt(mm[1], 10);
      let b = mm[1] !== "" && mm[2] !== "" ? Math.min(parseInt(mm[2], 10), size - 1) : size - 1;
      if (a > b || a >= size) return new Response("", { status: 416, headers: { "Content-Range": "bytes */" + size } });
      return new Response(blob.slice(a, b + 1), { status: 206, headers: { "Content-Type": "audio/mpeg", "Content-Range": "bytes " + a + "-" + b + "/" + size, "Content-Length": String(b - a + 1), "Accept-Ranges": "bytes" } });
    })());
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            event.request.method === "GET"
          ) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
