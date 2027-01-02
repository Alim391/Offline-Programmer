#!/usr/bin/env node
// Runs C++, C# and Go programs with the app's own compilers (vendor/engines) in headless Chromium.
// stdin: JSON [{ lang, code, inputs: [text] }]   stdout: JSON [[{ ok, stdout, error }, ...], ...]
// Results are kept in a cache folder, so an unchanged program is never compiled twice. JOBS = pages at a time (3).
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), crypto = require("crypto");
const ROOT = path.join(__dirname, ".."), CACHE = process.env.OP_CACHE || path.join(os.tmpdir(), "op-engine-cache");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm" };
const PAGE = `<!DOCTYPE html><script>window.I18N={t:k=>k,extend(){}};window.TextCheck={langs:[]}</script><script src="js/runner.js"></script>`;

async function runAll(jobs) {
  fs.mkdirSync(CACHE, { recursive: true });
  const key = (j) => path.join(CACHE, crypto.createHash("sha256").update(JSON.stringify([j.lang, j.code, j.inputs])).digest("hex") + ".json");
  const out = jobs.map((j) => { try { return JSON.parse(fs.readFileSync(key(j), "utf8")); } catch (_) { return null; } });
  const todo = jobs.map((j, i) => i).filter((i) => !out[i]).sort((a, b) => (jobs[a].lang < jobs[b].lang ? -1 : 1));
  if (!todo.length) return out;
  const server = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split("?")[0]), head = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
    if (p === "/") { r.writeHead(200, { ...head, "Content-Type": "text/html; charset=utf-8" }); return r.end(PAGE); }
    fs.readFile(path.join(ROOT, path.normalize(p)), (e, b) => { r.writeHead(e ? 404 : 200, { ...head, "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" }); r.end(b); });
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const browser = await require("playwright").chromium.launch();
  const lane = async () => {
    const page = await browser.newPage(); await page.goto(`http://127.0.0.1:${server.address().port}/`);
    while (todo.length) {
      const i = todo.shift(), t0 = Date.now();
      out[i] = await page.evaluate((j) => Runner.runCompiled(j.lang, j.code, j.inputs), jobs[i]);
      if (process.env.VERBOSE) console.error(jobs[i].lang, Date.now() - t0, "ms");
      if (!/wsTooLong|engine file/.test(JSON.stringify(out[i]))) fs.writeFileSync(key(jobs[i]), JSON.stringify(out[i]));
    }
    await page.close();
  };
  try { await Promise.all(Array.from({ length: Math.min(+process.env.JOBS || 3, todo.length) }, lane)); } finally { await browser.close(); server.close(); }
  return out;
}
module.exports = { runAll, LANGS: ["cpp", "csharp", "go"] };
if (require.main === module) runAll(JSON.parse(fs.readFileSync(0, "utf8"))).then((r) => process.stdout.write(JSON.stringify(r)));
