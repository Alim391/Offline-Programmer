// Course registry. Each content/<course>.js calls registerCourse({...}).
//
// Course format:
// {
//   id, title, icon (short text), color (accent), description,
//   roadmap: ["Topic 1", ...]           // full ordered list of planned topics (beginner -> advanced)
//   lessons: [{
//     id, title, level: "beginner"|"intermediate"|"advanced",
//     body: `markdown-lite`,            // ## heading, ### sub, paragraphs, - lists, > tip, ```code```, `inline`, **bold**
//     tasks: [{ q, solution, method }], // 3-4 practice tasks; solution is code, method is an explanation
//     quiz:  [{ q, o: [..4 options], a: correctIndex }] // exactly 10 questions
//   }]
// }
// Roadmap items without a matching lesson are shown as "coming soon" and are not counted in progress.
// Lessons by id. The plan of every course (order, titles, topics) is in content/catalog.js;
// lesson files only add content for plan ids.
//
// Any text field (body, task q/solution/method, quiz q/o) may be a plain string (Russian) or an
// object with translations: { ru: "...", en: "...", tg: "..." }. The interface language is used
// when available, otherwise Russian.
// Tasks may also carry (for the upcoming code editor): starter: "code", tests: [{ input, expected }].
window.LESSONS = {};
window.addLessons = function (courseId, lessons) {
  lessons.forEach((l) => { window.LESSONS[l.id] = { ...l, courseId }; });
};
// Older course files call registerCourse({ id, lessons }); only their lessons are used.
window.registerCourse = function (c) { window.addLessons(c.id, c.lessons || []); };

// Pick the translation for the current interface language.
window.L = function (v) {
  if (v == null || typeof v !== "object" || Array.isArray(v)) return v;
  const lang = window.I18N ? window.I18N.lang : "ru";
  return v[lang] ?? v.ru ?? Object.values(v)[0];
};

// Builds window.COURSES from the catalog. course.lessons is index-aligned with course.plan;
// a null entry means the lesson is planned but not written yet ("coming soon").
// Course and lesson titles in other languages: content/i18n/<lang>/titles.js calls
//   addCatalogTranslations("en", { "python": { title, description }, "pyj-1-1": { title } })
window.CATALOG_TR = window.CATALOG_TR || {};
window.addCatalogTranslations = function (lang, map) {
  window.CATALOG_TR[lang] = Object.assign(window.CATALOG_TR[lang] || {}, map);
};
window.buildCourses = function () {
  const lang = (window.I18N && window.I18N.lang) || "ru";
  const tr = (lang !== "ru" && window.CATALOG_TR[lang]) || {};
  const T = (o, k) => (tr[o.id] && tr[o.id][k]) || o[k];
  window.COURSES = (window.CATALOG || []).map((c) => {
    const plan = c.plan.map((p) => ({ ...p, title: T(p, "title") }));
    return {
      ...c,
      title: T(c, "title"),
      description: T(c, "description"),
      plan,
      roadmap: plan.map((p) => p.title),
      lessons: plan.map((p) => (window.LESSONS[p.id] ? { ...window.LESSONS[p.id], title: p.title, level: p.level, topics: p.topics } : null))
    };
  });
};

window.renderMd = function (src) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const lines = src.replace(/^\n+|\s+$/g, "").split("\n");
  let out = "", i = 0;
  while (i < lines.length) {
    let line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) { buf.push(lines[i]); i++; }
      i++;
      const code = buf.join("\n").replace(/^\s*\n/, "");
      // remove common indentation
      const ind = Math.min(...code.split("\n").filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
      const dedent = code.split("\n").map((l) => l.slice(isFinite(ind) ? ind : 0)).join("\n");
      out += `<div class="code"><div class="code-head"><span>${esc(lang || "code")}</span><button class="copy" type="button">⧉</button></div><pre><code>${esc(dedent)}</code></pre></div>`;
      continue;
    }
    if (!trimmed) { i++; continue; }
    if (trimmed.startsWith("### ")) { out += `<h4>${inline(trimmed.slice(4))}</h4>`; i++; continue; }
    if (trimmed.startsWith("## ")) { out += `<h3>${inline(trimmed.slice(3))}</h3>`; i++; continue; }
    if (trimmed.startsWith("> ")) {
      const buf = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) { buf.push(lines[i].trim().slice(2)); i++; }
      out += `<div class="tip">${inline(buf.join(" "))}</div>`;
      continue;
    }
    if (trimmed.startsWith("- ")) {
      out += "<ul>";
      while (i < lines.length && lines[i].trim().startsWith("- ")) { out += `<li>${inline(lines[i].trim().slice(2))}</li>`; i++; }
      out += "</ul>";
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|## |### |> |- )/.test(lines[i].trim())) { buf.push(lines[i].trim()); i++; }
    out += `<p>${inline(buf.join(" "))}</p>`;
  }
  return out;
};

// ---- Lesson translations ----
// content/i18n/<lang>/<file>.js call:
//   addTranslations("en", { "python-2-1": { body, tasks: [{ q, method, starter? }], quiz: [{ q, o, e }] } })
// Code (solutions, tests) is not translated. Files are loaded only for the selected language.
window.addTranslations = function (lang, map) {
  const wrap = (orig, tr) => {
    if (tr == null) return orig;
    const base = orig && typeof orig === "object" && !Array.isArray(orig) ? orig : { ru: orig };
    return { ...base, [lang]: tr };
  };
  for (const [id, tr] of Object.entries(map)) {
    const l = window.LESSONS[id];
    if (!l) continue;
    if (tr.body) l.body = wrap(l.body, tr.body);
    (tr.tasks || []).forEach((t, i) => {
      const tk = l.tasks && l.tasks[i]; if (!tk || !t) return;
      ["q", "method", "starter"].forEach((k) => { if (t[k] != null) tk[k] = wrap(tk[k], t[k]); });
    });
    (tr.quiz || []).forEach((q, i) => {
      const qq = l.quiz && l.quiz[i]; if (!qq || !q) return;
      ["q", "o", "e"].forEach((k) => { if (q[k] != null) qq[k] = wrap(qq[k], q[k]); });
    });
  }
};
const _loadedLangs = {};
window.loadTranslations = function (lang) {
  if (_loadedLangs[lang]) return _loadedLangs[lang];
  const files = (window.TRANSLATION_FILES || {})[lang] || [];
  _loadedLangs[lang] = files.reduce((p, f) => p.then(() => new Promise((res) => {
    const s = document.createElement("script");
    s.src = f; s.onload = res; s.onerror = res;
    document.head.appendChild(s);
  })), Promise.resolve());
  return _loadedLangs[lang];
};
