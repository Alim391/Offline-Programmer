#!/usr/bin/env node
// Builds a lesson file from simple text sources (no JS escaping needed).
// Usage: node tools/build_from_text.js <course> <out.js> <lesson1.txt> [lesson2.txt ...]
//
// Source format of one lesson (every marker stands alone on its line):
//   @@LESSON html-1-2      theory (markdown-lite) follows
//   @@TASK                 statement follows; optional "@@LANG x" line right after (default: html; docker course: bash)
//   @@STARTER / @@SOLUTION / @@METHOD
//   @@TESTS                one per line:  label :: JS check        (html, bash, dockerfile, yaml, text)
//   @@NOCHECK              task without auto-check
//   @@QUIZ                 blocks separated by a blank line: "? question", "+ right", "- wrong" x3, "! explanation"
const fs = require("fs");
const [course, out, ...srcs] = process.argv.slice(2);
const lessons = [];
let seed = 7;
const DEFAULT_LANG = course === "docker" ? "bash" : "html";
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
fs.writeFileSync(out, `addLessons(${JSON.stringify(course)}, ${JSON.stringify(lessons, null, 1)});\n`);
console.log(`${out}: ${lessons.map((l) => `${l.id} (${l.body.length})`).join(", ")}`);
