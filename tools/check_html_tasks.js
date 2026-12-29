#!/usr/bin/env node
// Runs every auto-checked HTML task in a real browser (Playwright): the reference solution must pass all
// tests, the starter code must not. Usage: node tools/check_html_tasks.js content/lessons/html-*.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const { chromium } = require("playwright");
(async () => {
  const lessons = [];
  const ctx = vm.createContext({ addLessons: (c, a) => lessons.push(...a) });
  for (const f of process.argv.slice(2)) vm.runInContext(fs.readFileSync(f, "utf8"), ctx);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route("**/*", (r) => (r.request().url().startsWith("http://op.test/") && r.request().isNavigationRequest() && !r.request().frame().parentFrame()
    ? r.fulfill({ contentType: "text/html", body: "<!DOCTYPE html><body></body>" }) : r.abort()));
  await page.goto("http://op.test/");
  await page.addScriptTag({ path: path.join(__dirname, "../js/runner.js") });
  let bad = 0, n = 0;
  for (const l of lessons) for (const [i, t] of l.tasks.entries()) {
    if (t.lang !== "html" || t.check === false) continue;
    n++;
    const run = (code) => page.evaluate(([t, c]) => window.Runner.check(t, "html", c), [t, code]);
    for (const r of (await run(t.solution)).filter((r) => !r.pass)) { bad++; console.log(`✗ ${l.id} task ${i + 1}: ${r.label} ${r.error}`); }
    if ((await run(t.starter || "")).every((r) => r.pass)) { bad++; console.log(`✗ ${l.id} task ${i + 1}: starter code already passes`); }
  }
  console.log(`${n} HTML tasks checked in the browser, ${bad} problems`);
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
