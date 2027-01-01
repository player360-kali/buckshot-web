// Serves assets that src/lib/assets.ts has downloaded and verified.
// It never writes to the cache itself.
const CACHE_NAME = "buckshot-assets-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await caches.delete("buckshot-models-v1"); // old cache
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (!/\.(glb|png|jpg|ogg|wav|mp3|ttf|otf)$/i.test(url.pathname)) return;
  // The downloader's own requests must reach the network.
  if (request.cache === "no-store") return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url.pathname, { ignoreSearch: true });
      if (!cached) return fetch(request);
      const range = /bytes=(\d+)-(\d*)/.exec(request.headers.get("range") ?? "");
      if (!range) return cached;
      // Safari needs a real 206 for audio.
      const blob = await cached.blob();
      const start = Number(range[1]);
      const end = range[2] ? Math.min(Number(range[2]), blob.size - 1) : blob.size - 1;
      return new Response(blob.slice(start, end + 1), {
        status: 206,
        headers: {
          "Content-Type": cached.headers.get("Content-Type") ?? "",
          "Content-Range": `bytes ${start}-${end}/${blob.size}`,
          "Content-Length": String(end - start + 1),
        },
      });
    })(),
  );
});
