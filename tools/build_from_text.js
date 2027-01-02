#!/usr/bin/env node
// Builds a lesson file from simple text sources (no JS escaping needed).
// Usage: node tools/build_from_text.js <course> <out.js> <lesson1.txt> [lesson2.txt ...]
//
// Source format of one lesson (every marker stands alone on its line):
//   @@LESSON html-1-2      theory (markdown-lite) follows
//   @@TASK                 statement follows; optional "@@LANG x" line right after (default: html; docker course: bash)
//   @@STARTER / @@SOLUTION / @@METHOD
//   @@TESTS                one per line:  label :: JS check        (html, bash, dockerfile, yaml, text)
//   @@CASES                python / javascript / cpp / csharp / go / sql: three inputs (for sql: setup scripts) separated by a line "---".
//                          The expected output is computed by running @@SOLUTION. Write it by hand after a line "=>"
//                          to have it compared with the real output. "(пусто)" means no input.
//                          A task without input has a single case "(пусто)"; it is stored three times.
//   @@NOCHECK              task without auto-check
//   @@QUIZ                 blocks separated by a blank line: "? question", "+ right", "- wrong" x3, "! explanation"
const fs = require("fs");
const { spawnSync } = require("child_process");
const [course, out, ...srcs] = process.argv.slice(2);
const lessons = [];
let seed = 7;
const DEFAULT_LANG = { docker: "bash", html: "html", git: "bash", mysql: "sql", postgresql: "sql", databases: "sql", javascript: "javascript", cpp: "cpp", csharp: "csharp", go: "go" }[course] || "python";
const PY = "import builtins,sys\ndef _i(p=''):\n    l=sys.stdin.readline()\n    if l=='': raise EOFError('EOF')\n    return l.rstrip('\\n')\nbuiltins.input=_i\n";
const ENGINE = ["cpp", "csharp", "go"]; // run by the app's own compilers, all programs of one build together
const ready = new Map();
const split = (text) => text.split(/\n---\n/).map((c) => { let [input, want] = c.split(/\n=>\n/); input = input.replace(/^\n+|\s+$/g, ""); return [input === "(пусто)" ? "" : input, want]; });
function prepare(tasks) {
  const jobs = tasks.filter((t) => t.cases !== undefined && ENGINE.includes(t.lang)).map((t) => ({ lang: t.lang, code: t.solution, inputs: split(t.cases).map((x) => x[0]) }));
  if (!jobs.length) return;
  const r = spawnSync("node", [require("path").join(__dirname, "engine_run.js")], { input: JSON.stringify(jobs), encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(r.stderr);
  JSON.parse(r.stdout).forEach((res, i) => jobs[i].inputs.forEach((x, k) => ready.set(JSON.stringify([jobs[i].lang, jobs[i].code, x]), res[k] || res[res.length - 1])));
}
const SQL = "import sqlite3,sys,json\nd=json.load(sys.stdin)\nc=sqlite3.connect(':memory:')\nc.executescript(d['s'])\nrows=None\nb=''\nfor ch in d['q']+'\\n;':\n    b+=ch\n    if ch==';' and sqlite3.complete_statement(b):\n        q,b=b,''\n        if not q.strip(' \\n;'): continue\n        cur=c.execute(q)\n        r=cur.fetchall() if cur.description else None\n        if r: rows=r\nprint('\\n'.join('|'.join('NULL' if v is None else str(v) for v in r) for r in rows or []))\n";
const JS = "const L=require('fs').readFileSync(0,'utf8'),a=L.split('\\n');let p=0;const o=console.log.bind(console),f=v=>typeof v==='string'?v:JSON.stringify(v);const c={log:(...x)=>o(x.map(f).join(' '))};c.error=c.warn=c.info=c.log;new Function('console','prompt','input','\"use strict\";return(async()=>{\\n'+process.argv[1]+'\\n})()')(c,()=>p<a.length?a[p++]:null,L)";
function runCase(lang, code, input) {
  if (ENGINE.includes(lang)) { const r = ready.get(JSON.stringify([lang, code, input])); if (!r.ok) throw new Error(r.error); return r.stdout.replace(/\s+$/, ""); }
  const r = lang === "sql" ? spawnSync("python3", ["-I", "-c", SQL], { input: JSON.stringify({ s: input, q: code }), encoding: "utf8", timeout: 10000 })
    : lang === "javascript" ? spawnSync("node", ["-e", JS, code], { input, encoding: "utf8", timeout: 10000 })
    : spawnSync("python3", ["-I", "-c", PY + "exec(compile(" + "sys.argv[1]" + ",'<exec>','exec'),{'__name__':'__main__'})", code], { input, encoding: "utf8", timeout: 10000, cwd: require("os").tmpdir() });
  if (r.status !== 0) throw new Error((r.stderr || String(r.error)).trim().split("\n").slice(-3).join("\n"));
  return r.stdout.replace(/\s+$/, "");
}
let problems = 0;
function cases(id, n, task) {
  const seen = new Set();
  task.tests = split(task.cases).map(([input, want]) => {
    let expected = "";
    try { expected = runCase(task.lang, task.solution, input); } catch (e) { problems++; console.log(`✗ ${id} task ${n}: ${e.message}`); }
    if (want !== undefined && want.trim() !== expected.trim()) { problems++; console.log(`✗ ${id} task ${n}: по условию ${JSON.stringify(want)}, решение вывело ${JSON.stringify(expected)}`); }
    if (process.env.SHOW) console.log(`${id} #${n} ${JSON.stringify(input).slice(0, 200)} => ${JSON.stringify(expected)}`);
    seen.add(expected);
    return task.lang === "sql" ? { setup: input, expected } : { input, expected };
  });
  // A task without input has one case: the app shows three examples everywhere, so it is repeated.
  const fixed = task.tests.length === 1 && task.tests[0].input === "";
  if (fixed) task.tests = [0, 1, 2].map(() => ({ ...task.tests[0] }));
  if (task.tests.length !== 3) { problems++; console.log(`✗ ${id} task ${n}: нужно 3 примера, есть ${task.tests.length}`); }
  if (seen.size === 1 && !fixed) { problems++; console.log(`✗ ${id} task ${n}: все три ответа одинаковые`); }
  delete task.cases;
}
const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % 997 % n;
for (const f of srcs) {
  let l = null, task = null, key = null, buf = [];
  const flush = () => {
    const text = buf.join("\n").replace(/^\n+|\s+$/g, ""); buf = [];
    if (!key) return;
    if (key === "LESSON") l.body = text;
    else if (key === "TASK") task.q = text;
    else if (key === "TESTS") task.tests = text.split("\n").filter((x) => x.trim()).map((x) => {
      const i = x.indexOf(" :: "); if (i < 0) throw new Error(`${l.id}: bad test line: ${x}`);
      return { check: x.slice(i + 4).trim(), label: x.slice(0, i).trim() };
    });
    else if (key === "QUIZ") l.quiz = text.split(/\n\s*\n/).map((b) => {
      const g = (c) => b.split("\n").filter((x) => x.startsWith(c + " ")).map((x) => x.slice(2).trim());
      const right = g("+"), wrong = g("-");
      if (right.length !== 1 || wrong.length !== 3 || g("?").length !== 1 || g("!").length !== 1) throw new Error(`${l.id}: bad quiz block:\n${b}`);
      const a = rnd(4), o = wrong.slice(); o.splice(a, 0, right[0]);
      return { q: g("?")[0], o, a, e: g("!")[0] };
    });
    else task[key.toLowerCase()] = text;
  };
  for (const line of fs.readFileSync(f, "utf8").replace(/\r/g, "").split("\n")) {
    const m = line.match(/^@@([A-Z]+)(?:\s+(\S+))?\s*$/);
    if (!m) { buf.push(line); continue; }
    if (m[1] === "LANG") { task.lang = m[2]; continue; }
    if (m[1] === "NOCHECK") { flush(); key = null; task.check = false; continue; }
    flush(); key = m[1];
    if (key === "LESSON") { l = { id: m[2], body: "", tasks: [], quiz: [] }; lessons.push(l); }
    if (key === "TASK") { task = { q: "", lang: DEFAULT_LANG, starter: "" }; l.tasks.push(task); }
  }
  flush();
}
prepare(lessons.flatMap((l) => l.tasks));
lessons.forEach((l) => l.tasks.forEach((t, i) => { if (t.cases !== undefined) cases(l.id, i + 1, t); }));
fs.writeFileSync(out, `addLessons(${JSON.stringify(course)}, ${JSON.stringify(lessons, null, 1)});\n`);
console.log(`${out}: ${lessons.map((l) => `${l.id} (${l.body.length})`).join(", ")}`);
if (problems) process.exit(1);
