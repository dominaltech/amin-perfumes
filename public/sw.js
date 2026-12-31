const MEDIA_CACHE = "amin-store-media-v3";

function isCacheableMedia(url) {
  if (url.origin === self.location.origin && url.pathname.startsWith("/images/")) {
    return true;
  }
  if (url.hostname === "cdn.aminperfumes.in" || url.hostname.endsWith(".workers.dev")) {
    if (url.pathname.startsWith("/amin-media/")) {
      return true;
    }
  }
  if (
    url.hostname.endsWith(".supabase.co") &&
    url.pathname.includes("/storage/v1/object/public/amin-media/")
  ) {
    return true;
  }
  return false;
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== MEDIA_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/")) return;
  if (!isCacheableMedia(url)) return;

  event.respondWith(
    caches.open(MEDIA_CACHE).then(async (cache) => {
      const cached = await cache.match(event.request, { ignoreSearch: false });
      const fetchPromise = fetch(event.request)
        .then((res) => {
          if (res && (res.ok || res.type === "opaque")) {
            cache.put(event.request, res.clone()).catch(() => undefined);
          }
          return res;
        })
        .catch(() => cached);

      if (cached) {
        if (url.origin === self.location.origin && url.pathname.startsWith("/images/")) {
          // Stale-while-revalidate local assets so deployments update them without cache stuck
          event.waitUntil(fetchPromise);
        }
        return cached;
      }
      const networkRes = await fetchPromise;
      return networkRes || Response.error();
    })
  );
});
