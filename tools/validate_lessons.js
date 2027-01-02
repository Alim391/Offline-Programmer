#!/usr/bin/env node
// Validates lesson files and runs every auto-check task's reference solution against its tests.
// Usage: node tools/validate_lessons.js [content/lessons/file.js ...]   (no args = all files)
// Needs python3 on PATH for Python and SQL checks.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const ctx = { window: {}, console };
ctx.window.I18N = { lang: "ru" };
vm.createContext(ctx);
const load = (f) => vm.runInContext(fs.readFileSync(f, "utf8"), ctx, { filename: f });
load(path.join(ROOT, "content/registry.js"));
ctx.addLessons = ctx.window.addLessons;
ctx.registerCourse = ctx.window.registerCourse;
load(path.join(ROOT, "content/catalog.js"));

ctx.window.TEXTCHECK_DEBUG = true;
load(path.join(ROOT, "vendor/jsyaml/js-yaml.min.js"));
if (!ctx.window.jsyaml) ctx.window.jsyaml = ctx.jsyaml;
load(path.join(ROOT, "js/textcheck.js"));
const TC = ctx.window.TextCheck;

let files = process.argv.slice(2);
if (!files.length) files = fs.readdirSync(path.join(ROOT, "content/lessons")).filter((f) => f.endsWith(".js")).map((f) => path.join("content/lessons", f));
for (const f of files) load(path.resolve(ROOT, f));

const plan = {};
for (const c of ctx.window.CATALOG) c.plan.forEach((p, i) => { plan[p.id] = { course: c.id, idx: i, title: p.title }; });

const norm = (s) => String(s ?? "").replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").replace(/\n+$/, "");
const PY_PRELUDE = "import builtins, sys\ndef _i(p=''):\n    l = sys.stdin.readline()\n    if l == '':\n        raise EOFError('EOF')\n    return l.rstrip('\\n')\nbuiltins.input = _i\n";

function runPython(code, input) {
  const file = path.join(require("os").tmpdir(), `_op_code_${process.pid}.py`);
  fs.writeFileSync(file, code);
  const r = spawnSync("python3", ["-I", "-c", PY_PRELUDE + "exec(compile(open(sys.argv[1], encoding='utf-8').read(), '<exec>', 'exec'), {'__name__': '__main__'})", file],
    { input: input || "", encoding: "utf8", timeout: 10000, env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
  return { out: r.stdout + (r.status !== 0 ? r.stderr : ""), ok: r.status === 0, err: r.stderr || (r.error && String(r.error)) };
}
function runSQL(code, setup) {
  // Split into complete statements the way SQLite does (handles ";" inside triggers and strings).
  const py = "import sqlite3,sys,json\nd=json.load(sys.stdin)\nc=sqlite3.connect(':memory:')\nif d['s']: c.executescript(d['s'])\nrows=None\nbuf=''\nfor ch in d['q']:\n    buf+=ch\n    if ch==';' and sqlite3.complete_statement(buf):\n        cur=c.execute(buf); buf=''\n        if cur.description:\n            r=cur.fetchall()\n            if r: rows=r\nif buf.strip():\n    cur=c.execute(buf)\n    if cur.description:\n        r=cur.fetchall()\n        if r: rows=r\nif rows is not None:\n    print('\\n'.join('|'.join('NULL' if v is None else str(v) for v in r) for r in rows))\n";
  const r = spawnSync("python3", ["-I", "-c", py], { input: JSON.stringify({ s: setup || "", q: code }), encoding: "utf8", timeout: 10000 });
  return { out: r.stdout, ok: r.status === 0, err: r.stderr };
}
async function runJS(code, input) {
  let out = "";
  const lines = (input || "").split("\n"); let pos = 0;
  const fmt = (v) => (typeof v === "string" ? v : JSON.stringify(v));
  const con = { log: (...a) => { out += a.map(fmt).join(" ") + "\n"; } };
  con.info = con.warn = con.error = con.log;
  try {
    const fn = new Function("console", "prompt", "input", `"use strict"; return (async () => {\n${code}\n})();`);
    await fn(con, () => (pos < lines.length ? lines[pos++] : null), input || "");
    return { out, ok: true };
  } catch (e) { return { out, ok: false, err: String(e) }; }
}

let errors = 0, checked = 0, lessons = 0;
const err = (id, msg) => { errors++; console.log(`✗ ${id}: ${msg}`); };
const isText = (v) => typeof v === "string" || (v && typeof v === "object" && typeof v.ru === "string");

// C++, C# and Go run on the app's own compilers in headless Chromium, all programs together.
const engine = require("./engine_run.js");
(async () => {
const jobs = [], compiled = new Map();
for (const l of Object.values(ctx.window.LESSONS)) for (const t of l.tasks || [])
  if (t.check !== false && engine.LANGS.includes(t.lang) && Array.isArray(t.tests)) jobs.push([t, { lang: t.lang, code: t.solution, inputs: t.tests.map((x) => x.input || "") }]);
if (jobs.length) (await engine.runAll(jobs.map((j) => j[1]))).forEach((r, i) => compiled.set(jobs[i][0], r));
for (const [id, l] of Object.entries(ctx.window.LESSONS)) {
  lessons++;
  if (!plan[id]) { err(id, "id is not in content/catalog.js"); continue; }
  if (!isText(l.body) || String(l.body.ru || l.body).length < 6000) err(id, `body too short (${String(l.body && (l.body.ru || l.body)).length} chars, need >= 6000)`);
  if (!Array.isArray(l.tasks) || l.tasks.length !== 10) err(id, `need exactly 10 tasks, got ${l.tasks && l.tasks.length}`);
  if (!Array.isArray(l.quiz) || l.quiz.length !== 10) err(id, `need exactly 10 quiz questions, got ${l.quiz && l.quiz.length}`);
  (l.quiz || []).forEach((q, i) => {
    if (!isText(q.q) || !Array.isArray(q.o) || q.o.length !== 4 || !(q.a >= 0 && q.a <= 3)) err(id, `quiz ${i + 1}: needs q, 4 options o, a in 0..3`);
    if (!isText(q.e)) err(id, `quiz ${i + 1}: missing explanation e`);
  });
  for (const [i, t] of (l.tasks || []).entries()) {
    const tag = `${id} task ${i + 1}`;
    if (!isText(t.q) || !isText(t.solution) || !isText(t.method)) { err(tag, "needs q, solution, method"); continue; }
    const qt = typeof t.q === "string" ? t.q : (t.q && t.q.ru) || "";
    if (t.check === false) {
      if (!/Что сделать:/.test(qt) || !/Результат:/.test(qt)) err(tag, "statement standard: a check:false task needs «Что сделать:» and «Результат:» parts");
      continue;
    }
    const lang = t.lang;
    const need = lang === "sql" ? ["Таблицы:", "Выходные данные:"] : TC.langs.includes(lang) ? ["Что нужно написать:"] : lang === "html" ? ["Что должно быть на странице:"] : ["Входные данные:", "Выходные данные:"];
    const lacking = need.filter((w) => !qt.includes(w));
    if (lacking.length) err(tag, `statement standard: q must contain ${lacking.map((w) => "«" + w + "»").join(" and ")} (see docs/LESSON_FORMAT.md)`);
    if (!["python", "javascript", "sql", "html", ...engine.LANGS, ...TC.langs].includes(lang)) { err(tag, `auto-check task needs lang python|javascript|sql|html|cpp|csharp|go (or check:false), got ${lang}`); continue; }
    if (!Array.isArray(t.tests) || t.tests.length !== 3) { err(tag, "needs exactly 3 tests"); continue; }
    if (lang === "html") { t.tests.forEach((x, k) => { if (typeof x.check !== "string") err(tag, `test ${k + 1}: html test needs check`); }); continue; }
    if (TC.langs.includes(lang)) {
      const run = (code) => TC.check(lang, code, t.tests);
      run(t.solution).forEach((r, k) => { checked++; if (!r.pass) err(tag, `test ${k + 1}: solution fails «${r.label}» ${r.error}`); });
      if (run(t.starter || "").every((r) => r.pass)) err(tag, "starter code already passes");
      run(t.starter || "").forEach((r, k) => { if (r.pass && process.env.VERBOSE) console.log(`  note ${tag}: starter passes test ${k + 1}`); });
      continue;
    }
    for (const [k, x] of t.tests.entries()) {
      checked++;
      if (typeof x.expected !== "string") { err(tag, `test ${k + 1}: expected must be a string`); continue; }
      if (compiled.has(t)) {
        const rs = compiled.get(t), r = rs[k] || rs[rs.length - 1];
        if (!r.ok) err(tag, `test ${k + 1}: solution failed: ${r.error.slice(0, 300)}`);
        else if (norm(r.stdout) !== norm(x.expected)) err(tag, `test ${k + 1}: expected ${JSON.stringify(norm(x.expected))}, solution printed ${JSON.stringify(norm(r.stdout))}`);
        continue;
      }
      const r = lang === "python" ? runPython(t.solution, x.input) : lang === "sql" ? runSQL(t.solution, x.setup) : await runJS(t.solution, x.input);
      if (!r.ok) { err(tag, `test ${k + 1}: solution crashed: ${(r.err || "").trim().split("\n").pop()}`); continue; }
      if (norm(r.out) !== norm(x.expected)) err(tag, `test ${k + 1}: expected ${JSON.stringify(norm(x.expected))}, solution printed ${JSON.stringify(norm(r.out))}`);
    }
  }
}
console.log(`\n${lessons} lessons, ${checked} tests run, ${errors} problems`);
process.exit(errors ? 1 : 0);
})();
