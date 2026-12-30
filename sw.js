// Service worker: keeps the whole app in a local cache so it works fully offline.
// Bump CACHE_VERSION together with APP_VERSION (js/config.js) and version.json on every release.
const CACHE_VERSION = "0.11.1";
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
  "js/cert-data.js",
  "js/i18n-extra.js",
  "js/i18n-activity.js",
  "js/editor.js",
  "js/textcheck.js",
  "js/runner.js",
  "js/runner-worker.js",
  "content/registry.js",
  // content:start
  "content/catalog.js",
  "content/i18n-index.js",
  "content/lessons/basics.js",
  "content/lessons/databases-01.js",
  "content/lessons/databases-02.js",
  "content/lessons/databases-03.js",
  "content/lessons/docker-01.js",
  "content/lessons/docker-02.js",
  "content/lessons/docker-03.js",
  "content/lessons/docker-04.js",
  "content/lessons/docker-05.js",
  "content/lessons/docker-06.js",
  "content/lessons/docker-07.js",
  "content/lessons/docker-08.js",
  "content/lessons/docker-09.js",
  "content/lessons/docker-10.js",
  "content/lessons/docker-11.js",
  "content/lessons/fastapi-01.js",
  "content/lessons/git-01.js",
  "content/lessons/html-01.js",
  "content/lessons/html-02.js",
  "content/lessons/html-03.js",
  "content/lessons/html-04.js",
  "content/lessons/html-05.js",
  "content/lessons/html-06.js",
  "content/lessons/html-07.js",
  "content/lessons/html-08.js",
  "content/lessons/html-09.js",
  "content/lessons/html-10.js",
  "content/lessons/javascript-01.js",
  "content/lessons/javascript-02.js",
  "content/lessons/javascript-03.js",
  "content/lessons/javascript-04.js",
  "content/lessons/mysql-01.js",
  "content/lessons/postgresql-01.js",
  "content/lessons/postgresql-02.js",
  "content/lessons/python-a01.js",
  "content/lessons/python-a02.js",
  "content/lessons/python-a03.js",
  "content/lessons/python-a04.js",
  "content/lessons/python-a05.js",
  "content/lessons/python-a06.js",
  "content/lessons/python-a07.js",
  "content/lessons/python-a08.js",
  "content/lessons/python-a09.js",
  "content/lessons/python-a10.js",
  "content/lessons/python-a11.js",
  "content/lessons/python-a12.js",
  "content/lessons/python-a13.js",
  "content/lessons/python-a14.js",
  "content/lessons/python-a15.js",
  "content/lessons/python-a16.js",
  "content/lessons/python-a17.js",
  "content/lessons/python-a18.js",
  "content/lessons/python-a19.js",
  "content/lessons/python-a20.js",
  "content/lessons/python-a21.js",
  "content/lessons/python-a22.js",
  "content/lessons/python-a23.js",
  "content/lessons/python-a24.js",
  "content/lessons/python-a25.js",
  "content/lessons/python-a26.js",
  "content/lessons/python-a27.js",
  "content/lessons/python-a28.js",
  "content/lessons/python-a29.js",
  "content/lessons/python-a30.js",
  "content/lessons/python-a31.js",
  "content/lessons/python-a32.js",
  "content/lessons/python-a33.js",
  "content/lessons/python-a34.js",
  "content/lessons/python-a35.js",
  "content/lessons/python-a36.js",
  "content/lessons/python-a37.js",
  "content/lessons/python-j01.js",
  "content/lessons/python-j02.js",
  "content/lessons/python-j03.js",
  "content/lessons/python-j04.js",
  "content/lessons/python-j05.js",
  "content/lessons/python-j06.js",
  "content/lessons/python-j07.js",
  "content/lessons/python-j08.js",
  "content/lessons/python-j09.js",
  "content/lessons/python-j10.js",
  "content/lessons/python-j11.js",
  "content/lessons/python-j12.js",
  "content/lessons/python-j13.js",
  "content/lessons/python-j14.js",
  "content/lessons/python-j15.js",
  "content/lessons/python-j16.js",
  "content/lessons/python-j17.js",
  "content/lessons/python-j18.js",
  "content/lessons/python-j19.js",
  "content/lessons/python-j20.js",
  "content/lessons/python-j21.js",
  "content/lessons/python-j22.js",
  "content/lessons/python-j23.js",
  "content/lessons/python-j24.js",
  "content/lessons/python-j25.js",
  "content/lessons/python-j26.js",
  "content/lessons/python-j27.js",
  "content/lessons/python-j28.js",
  "content/lessons/python-j29.js",
  "content/lessons/python-j30.js",
  "content/lessons/python-j31.js",
  "content/lessons/python-j32.js",
  "content/lessons/python-j33.js",
  "content/lessons/python-j34.js",
  "content/lessons/python-j35.js",
  "content/lessons/python-j36.js",
  "content/lessons/python-j37.js",
  "content/lessons/python-j38.js",
  "content/lessons/python-j39.js",
  "content/lessons/python-j40.js",
  "content/lessons/python-j41.js",
  "content/lessons/python-j42.js",
  "content/i18n/ar/titles.js",
  "content/i18n/bn/titles.js",
  "content/i18n/en/python-a01.js",
  "content/i18n/en/python-a02.js",
  "content/i18n/en/python-a03.js",
  "content/i18n/en/python-a04.js",
  "content/i18n/en/python-a05.js",
  "content/i18n/en/python-a06.js",
  "content/i18n/en/python-a07.js",
  "content/i18n/en/python-a08.js",
  "content/i18n/en/python-a09.js",
  "content/i18n/en/python-a10.js",
  "content/i18n/en/python-a11.js",
  "content/i18n/en/python-a12.js",
  "content/i18n/en/python-a13.js",
  "content/i18n/en/python-a14.js",
  "content/i18n/en/python-a15.js",
  "content/i18n/en/python-a16.js",
  "content/i18n/en/python-a17.js",
  "content/i18n/en/python-a18.js",
  "content/i18n/en/python-a19.js",
  "content/i18n/en/python-a20.js",
  "content/i18n/en/python-j01.js",
  "content/i18n/en/python-j02.js",
  "content/i18n/en/python-j03.js",
  "content/i18n/en/python-j04.js",
  "content/i18n/en/python-j05.js",
  "content/i18n/en/python-j06.js",
  "content/i18n/en/python-j07.js",
  "content/i18n/en/python-j08.js",
  "content/i18n/en/python-j09.js",
  "content/i18n/en/python-j10.js",
  "content/i18n/en/python-j11.js",
  "content/i18n/en/python-j12.js",
  "content/i18n/en/python-j13.js",
  "content/i18n/en/python-j14.js",
  "content/i18n/en/python-j15.js",
  "content/i18n/en/python-j16.js",
  "content/i18n/en/python-j17.js",
  "content/i18n/en/python-j18.js",
  "content/i18n/en/python-j19.js",
  "content/i18n/en/python-j20.js",
  "content/i18n/en/python-j21.js",
  "content/i18n/en/python-j22.js",
  "content/i18n/en/python-j23.js",
  "content/i18n/en/python-j24.js",
  "content/i18n/en/python-j25.js",
  "content/i18n/en/python-j26.js",
  "content/i18n/en/python-j27.js",
  "content/i18n/en/python-j28.js",
  "content/i18n/en/python-j29.js",
  "content/i18n/en/python-j30.js",
  "content/i18n/en/python-j31.js",
  "content/i18n/en/python-j32.js",
  "content/i18n/en/python-j33.js",
  "content/i18n/en/python-j34.js",
  "content/i18n/en/python-j35.js",
  "content/i18n/en/python-j36.js",
  "content/i18n/en/python-j37.js",
  "content/i18n/en/python-j38.js",
  "content/i18n/en/python-j39.js",
  "content/i18n/en/python-j40.js",
  "content/i18n/en/python-j41.js",
  "content/i18n/en/python-j42.js",
  "content/i18n/en/titles.js",
  "content/i18n/es/titles.js",
  "content/i18n/fr/titles.js",
  "content/i18n/hi/titles.js",
  "content/i18n/kk/titles.js",
  "content/i18n/pt/titles.js",
  "content/i18n/tg/titles.js",
  "content/i18n/ur/titles.js",
  "content/i18n/uz/titles.js",
  "content/i18n/zh/titles.js",
  "vendor/codemirror/closebrackets.js",
  "vendor/codemirror/codemirror.css",
  "vendor/codemirror/codemirror.js",
  "vendor/codemirror/comment.js",
  "vendor/codemirror/matchbrackets.js",
  "vendor/codemirror/mode/css.js",
  "vendor/codemirror/mode/dockerfile.js",
  "vendor/codemirror/mode/htmlmixed.js",
  "vendor/codemirror/mode/javascript.js",
  "vendor/codemirror/mode/python.js",
  "vendor/codemirror/mode/shell.js",
  "vendor/codemirror/mode/sql.js",
  "vendor/codemirror/mode/xml.js",
  "vendor/codemirror/mode/yaml.js",
  "vendor/codemirror/simple.js",
  "vendor/jsyaml/js-yaml.min.js",
  "vendor/pyodide/hashlib-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "vendor/pyodide/lzma-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "vendor/pyodide/numpy-2.0.2-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "vendor/pyodide/openssl-1.1.1w.zip",
  "vendor/pyodide/package.json",
  "vendor/pyodide/pandas-2.2.3-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "vendor/pyodide/pydecimal-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "vendor/pyodide/pydoc_data-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "vendor/pyodide/pyodide-lock.json",
  "vendor/pyodide/pyodide.asm.js",
  "vendor/pyodide/pyodide.asm.wasm",
  "vendor/pyodide/pyodide.js",
  "vendor/pyodide/python_dateutil-2.9.0.post0-py2.py3-none-any.whl",
  "vendor/pyodide/python_stdlib.zip",
  "vendor/pyodide/pytz-2024.1-py2.py3-none-any.whl",
  "vendor/pyodide/six-1.16.0-py2.py3-none-any.whl",
  "vendor/pyodide/sqlite3-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "vendor/pyodide/ssl-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "vendor/sqljs/sql-wasm.js",
  "vendor/sqljs/sql-wasm.wasm",
  // content:end
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

// On the learner's own computer new files appear only after they updated the app themselves
// (git pull or a new archive), so the new version starts at once. Without this the browser keeps
// the old version until every app tab is closed. On a website the update settings decide.
const LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(self.location.hostname);

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => { if (LOCAL) self.skipWaiting(); })
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k.startsWith("op-cache-") && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (!LOCAL || !old.length) return;
    // Reload open pages: they still run the old code. Not awaited, because a page load
    // waits for this event to finish.
    for (const page of await self.clients.matchAll({ type: "window" })) page.navigate(page.url).catch(() => {});
  })());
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
