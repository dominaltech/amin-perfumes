const MEDIA_CACHE = "amin-store-media-v2";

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
      if (cached) {
        return cached;
      }
      const res = await fetch(event.request);
      if (res && (res.ok || res.type === "opaque")) {
        cache.put(event.request, res.clone()).catch(() => undefined);
      }
      return res;
    })
  );
});
