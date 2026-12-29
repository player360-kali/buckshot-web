// Service Worker — persistent cache for 3D models
// Cache name with version — bump version to invalidate all
const CACHE_NAME = "buckshot-models-v1";
const MODEL_PATTERNS = [/\.glb$/i, /\.gltf$/i, /\.ktx2$/i, /\.bin$/i];

function shouldCache(url) {
  return MODEL_PATTERNS.some((pattern) => pattern.test(url.pathname));
}

// Install — activate immediately
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Clean old versions
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith("buckshot-models-") && n !== CACHE_NAME)
          .map((n) => caches.delete(n)),
      );
      // Take control of all clients immediately
      await self.clients.claim();
    })(),
  );
});

// Fetch — serve from cache first, fallback to network
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (!shouldCache(url)) return; // non-model requests → browser default

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // 1. Check cache first
      const cached = await cache.match(event.request);
      if (cached) {
        return cached;
      }

      // 2. Not in cache — fetch from network
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          // Store in persistent cache
          cache.put(event.request, response.clone());
        }
        return response;
      } catch (err) {
        // Network failed (offline) — return generic error
        return new Response("Model load failed", { status: 503 });
      }
    })(),
  );
});
