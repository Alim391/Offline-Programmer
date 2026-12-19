// Checks content/i18n/<lang>/<file>.js against content/lessons/<file>.js.
// Usage: node tools/check_translation.js <lang> <file.js> [...]
const path = require("path");
const ROOT = path.join(__dirname, "..");
const [lang, ...files] = process.argv.slice(2);
let problems = 0;
const bad = (m) => { problems++; console.log("  " + m); };
for (const f of files) {
  const L = {}, T = {};
  global.window = global;
  global.addLessons = (c, arr) => arr.forEach((l) => (L[l.id] = l));
  global.addTranslations = (lg, map) => { if (lg !== lang) bad(`${f}: language code ${lg} != ${lang}`); Object.assign(T, map); };
  delete require.cache[path.join(ROOT, "content/lessons", f)];
  delete require.cache[path.join(ROOT, "content/i18n", lang, f)];
  require(path.join(ROOT, "content/lessons", f));
  require(path.join(ROOT, "content/i18n", lang, f));
  console.log(`${f}: ${Object.keys(T).length}/${Object.keys(L).length} lessons`);
  for (const [id, l] of Object.entries(L)) {
    const t = T[id];
    if (!t) { bad(`${id}: missing`); continue; }
    if (typeof t.body !== "string" || t.body.length < l.body.length * 0.5) bad(`${id}: body missing or too short`);
    const fences = (s) => (s.match(/```/g) || []).length;
    if (t.body && fences(t.body) !== fences(l.body)) bad(`${id}: code block count differs`);
    if (!Array.isArray(t.tasks) || t.tasks.length !== l.tasks.length) bad(`${id}: tasks count`);
    if (!Array.isArray(t.quiz) || t.quiz.length !== l.quiz.length) bad(`${id}: quiz count`);
    (t.tasks || []).forEach((tk, i) => {
      const o = l.tasks[i]; if (!o) return;
      if (!tk.q) bad(`${id} task ${i + 1}: no q`);
      if (o.method && !tk.method) bad(`${id} task ${i + 1}: no method`);
      // Words the program must print stay in the original language: every Cyrillic word of the expected
      // outputs that the original statement mentions must also appear in the translated statement.
      const words = new Set();
      (o.tests || []).forEach((ts) => ((ts.expected || "").match(/[А-Яа-яЁё][А-Яа-яЁё-]*/g) || []).forEach((w) => words.add(w)));
      const hasWord = (s, w) => new RegExp(`(^|[^А-Яа-яЁё])${w}($|[^А-Яа-яЁё])`).test(s);
      for (const w of words) if (w.length > 1 && hasWord(o.q, w) && tk.q && !hasWord(tk.q, w)) bad(`${id} task ${i + 1}: output word «${w}» missing from translated q`);
      if (tk.starter != null && o.starter) {
        const lits = (s) => (s.match(/(["'])(?:(?!\1).)*[А-Яа-яЁё](?:(?!\1).)*\1/g) || []);
        for (const s of lits(o.starter)) if (!tk.starter.includes(s)) bad(`${id} task ${i + 1}: starter string ${s} changed`);
      }
    });
    (t.quiz || []).forEach((q, i) => {
      const o = l.quiz[i]; if (!o) return;
      if (!q.q || !Array.isArray(q.o) || q.o.length !== o.o.length) bad(`${id} quiz ${i + 1}: q/options`);
    });
  }
}
console.log(problems ? `${problems} problems` : "0 problems");
process.exit(problems ? 1 : 0);
