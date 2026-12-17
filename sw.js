// Service worker: keeps the whole app in a local cache so it works fully offline.
// Bump CACHE_VERSION together with APP_VERSION (js/config.js) and version.json on every release.
const CACHE_VERSION = "0.1.0";
const CACHE = "op-cache-" + CACHE_VERSION;
const ASSETS = [
  "./",
  "index.html",
  "manifest.json",
  "css/style.css",
  "js/config.js",
  "js/i18n.js",
  "js/db.js",
  "js/effects.js",
  "js/updater.js",
  "js/app.js",
  "content/registry.js",
  "content/python.js",
  "content/html.js",
  "content/javascript.js",
  "content/fastapi.js",
  "content/docker.js",
  "content/mysql.js",
  "content/postgresql.js",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("op-cache-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", async (e) => {
  if (e.data === "skipWaiting") self.skipWaiting();
  if (e.data === "refresh") {
    // Re-download every file from the network into the cache (used by the in-app updater).
    const c = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async (u) => {
      try { const r = await fetch(u, { cache: "reload" }); if (r.ok) await c.put(u, r); } catch (_) {}
    }));
    e.source && e.source.postMessage("refreshed");
  }
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Update manifest is always fetched from the network.
  if (url.pathname.endsWith("/version.json")) {
    e.respondWith(fetch(e.request, { cache: "no-store" }).catch(() => new Response("{}", { headers: { "Content-Type": "application/json" } })));
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match("index.html")))
  );
});
