// Service worker: keeps the whole app in a local cache so it works fully offline.
// Bump CACHE_VERSION together with APP_VERSION (js/config.js) and version.json on every release.
const CACHE_VERSION = "0.2.0";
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
  "js/i18n-extra.js",
  "js/editor.js",
  "js/runner.js",
  "js/runner-worker.js",
  "content/registry.js",
  // content:start
  "content/catalog.js",
  "content/i18n-index.js",
  "content/lessons/basics.js",
  "content/lessons/databases-01.js",
  "content/lessons/docker.js",
  "content/lessons/fastapi.js",
  "content/lessons/git-01.js",
  "content/lessons/html-01.js",
  "content/lessons/javascript-01.js",
  "content/lessons/mysql.js",
  "content/lessons/postgresql.js",
  "content/lessons/python-01.js",
  "content/lessons/python-02.js",
  "content/lessons/python-03.js",
  "vendor/codemirror/closebrackets.js",
  "vendor/codemirror/codemirror.css",
  "vendor/codemirror/codemirror.js",
  "vendor/codemirror/comment.js",
  "vendor/codemirror/matchbrackets.js",
  "vendor/codemirror/mode/css.js",
  "vendor/codemirror/mode/htmlmixed.js",
  "vendor/codemirror/mode/javascript.js",
  "vendor/codemirror/mode/python.js",
  "vendor/codemirror/mode/shell.js",
  "vendor/codemirror/mode/sql.js",
  "vendor/codemirror/mode/xml.js",
  "vendor/pyodide/package.json",
  "vendor/pyodide/pyodide-lock.json",
  "vendor/pyodide/pyodide.asm.js",
  "vendor/pyodide/pyodide.asm.wasm",
  "vendor/pyodide/pyodide.js",
  "vendor/pyodide/python_stdlib.zip",
  "vendor/sqljs/sql-wasm.js",
  "vendor/sqljs/sql-wasm.wasm",
  // content:end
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
