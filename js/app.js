// Main application: routing, screens, progress logic.
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const app = document.getElementById("app");
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const PASS = () => window.APP_CONFIG.PASS_SCORE;

  let profile = null;
  let progress = {}; // lessonId -> record
  let installPrompt = null;

  // ---------- helpers ----------
  const course = (id) => window.COURSES.find((c) => c.id === id);
  const isPassed = (lessonId) => !!(progress[lessonId] && progress[lessonId].passed);
  // A lesson the learner already started stays open even if new lessons were inserted before it in an update.
  function isUnlocked(c, idx) { return idx === 0 || isPassed(c.plan[idx - 1].id) || !!progress[c.plan[idx].id]; }
  function coursePct(c) {
    // Progress is measured against the full course plan, so unpublished topics count as "remaining".
    const total = c.plan.length;
    if (!total) return 0;
    let sum = 0;
    c.plan.forEach((p, i) => { sum += lessonFrac(c.lessons[i], progress[p.id]); });
    return sum > 0 ? Math.max(1, Math.round((sum / total) * 100)) : 0;
  }
  // Partial credit for a lesson in progress: quiz = 30%, auto-checked tasks = 70%.
  function lessonFrac(l, rec) {
    if (!rec) return 0;
    if (rec.passed) return 1;
    if (!l) return 0;
    const auto = autoTasks(l).length;
    const solved = (rec.solved || []).length;
    const f = (rec.quizPassed ? 0.3 : 0) + (auto ? 0.7 * Math.min(solved, auto) / auto : 0.7 * (rec.quizPassed ? 1 : 0));
    return Math.min(f, 0.99);
  }
  // A certificate requires every topic of the course plan to exist and be passed.
  const courseDone = (c) => c.plan.length > 0 && c.lessons.every((l) => l && isPassed(l.id));
  function fmtDate(ts) {
    try { return new Date(ts).toLocaleDateString(I18N.lang, { year: "numeric", month: "long", day: "numeric" }); }
    catch (_) { return new Date(ts).toLocaleDateString(); }
  }
  function fmtDateTime(ts) {
    try { return new Date(ts).toLocaleString(I18N.lang, { dateStyle: "medium", timeStyle: "short" }); }
    catch (_) { return new Date(ts).toLocaleString(); }
  }

  async function loadProgress() {
    progress = {};
    (await DB.allProgress()).forEach((r) => {
      if (r.passed && r.quizPassed === undefined) r.quizPassed = true; // records from v0.1
      progress[r.lessonId] = r;
    });
  }
  async function saveRec(rec) { progress[rec.lessonId] = rec; await DB.saveProgress(rec); }
  function getRec(c, l) {
    return progress[l.id] || { lessonId: l.id, courseId: c.id, opened: Date.now(), attempts: 0, bestScore: 0, passed: false, solutions: [] };
  }

  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast"; el.textContent = msg;
    $("#toast-root").appendChild(el);
    setTimeout(() => { el.style.transition = "opacity .4s"; el.style.opacity = 0; setTimeout(() => el.remove(), 400); }, 2600);
  }

  function modal({ icon, title, text, ok, cancel, danger, delay }) {
    return new Promise((resolve) => {
      const root = $("#modal-root");
      root.innerHTML = `<div class="modal-backdrop"><div class="modal card" role="dialog" aria-modal="true">
        <div class="icon">${icon || "❓"}</div><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}
        <div class="actions"><button class="btn btn-ghost" data-r="0">${esc(cancel || t("cancel"))}</button>
        <button class="btn ${danger ? "btn-danger" : ""}" data-r="1">${esc(ok)}</button></div></div></div>`;
      const close = (v) => { root.innerHTML = ""; resolve(v); };
      root.querySelectorAll("[data-r]").forEach((b) => b.addEventListener("click", () => close(b.dataset.r === "1")));
      root.querySelector(".modal-backdrop").addEventListener("click", (e) => { if (e.target.classList.contains("modal-backdrop")) close(false); });
      const okBtn = root.querySelector('[data-r="1"]');
      if (delay) {
        // The confirm button unlocks only after a short countdown.
        okBtn.disabled = true; let left = delay;
        const tick = () => { if (!okBtn.isConnected) return; if (left <= 0) { okBtn.disabled = false; okBtn.textContent = ok; okBtn.focus(); return; } okBtn.textContent = `${ok} (${left})`; left--; setTimeout(tick, 1000); };
        tick(); root.querySelector('[data-r="0"]').focus();
      } else okBtn.focus();
    });
  }
  // Copyright notice shown at the bottom of the home page and in settings.
  function copyrightBlock() {
    return `<footer class="copyright card"><div class="cmark">©</div><div><b>${new Date().getFullYear()} Offline Programmer</b> · ${esc(t("rights"))}
      <div class="muted">${esc(t("noCopy"))}</div></div></footer>`;
  }

  function setNav(route) {
    document.querySelectorAll("#topbar nav a").forEach((a) => a.classList.toggle("active", a.dataset.route === route));
  }
  function render(html, route) {
    app.innerHTML = `<div class="page">${html}</div>`;
    setNav(route);
    I18N.apply(app);
    FX.tilt(app); FX.countUp(app); FX.highlight(app);
    app.querySelectorAll(".code .copy").forEach((b) => b.addEventListener("click", () => {
      navigator.clipboard && navigator.clipboard.writeText(b.closest(".code").querySelector("code").textContent);
      b.textContent = "✓"; setTimeout(() => (b.textContent = "⧉"), 1200);
    }));
    requestAnimationFrame(() => app.querySelectorAll(".bar > span[data-w]").forEach((s) => (s.style.width = s.dataset.w + "%")));
    requestAnimationFrame(() => app.querySelectorAll(".ring .fg[data-off]").forEach((s) => (s.style.strokeDashoffset = s.dataset.off)));
    window.scrollTo(0, 0);
  }

  function ring(pct, size = 120) {
    const r = 52, C = 2 * Math.PI * r;
    return `<div class="ring" style="width:${size}px;height:${size}px">
      <svg viewBox="0 0 120 120" width="${size}" height="${size}">
        <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7af5ff"/><stop offset="1" stop-color="#2ee88f"/></linearGradient></defs>
        <circle class="bg" cx="60" cy="60" r="${r}"/>
        <circle class="fg" cx="60" cy="60" r="${r}" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - pct / 100)}"/>
      </svg><div class="label"><div><span data-count="${pct}" data-suffix="%">0%</span><small>${esc(t("progressLeft", { n: 100 - pct }))}</small></div></div></div>`;
  }

  // ---------- Welcome / registration ----------
  function viewWelcome() {
    $("#topbar").classList.add("hidden");
    const langOpts = I18N.LANGS.map((l) => `<option value="${l.code}" ${l.code === I18N.lang ? "selected" : ""}>${l.name}</option>`).join("");
    app.innerHTML = `<div class="welcome page"><div class="card stagger">
      <img class="logo-big" src="icons/icon.svg" alt="">
      <h1 class="grad" data-i18n="welcomeTitle"></h1>
      <div class="typed" id="typed"></div>
      <p class="muted" data-i18n="welcomeText"></p>
      <form id="reg">
        <div class="field"><label data-i18n="chooseUiLang"></label><select class="input" id="ui-lang">${langOpts}</select></div>
        <div class="field"><label for="name" data-i18n="yourName"></label>
          <input class="input" id="name" maxlength="40" autocomplete="name" data-i18n-ph="namePlaceholder" required></div>
        <button class="btn btn-lg" style="width:100%" data-i18n="startLearning"></button>
      </form></div></div>`;
    I18N.apply(app);
    FX.typewriter($("#typed"), ['print("Hello, World!")', "console.log('Привет');", "SELECT * FROM knowledge;", "docker run future", "<h1>Салом!</h1>"]);
    $("#ui-lang").addEventListener("change", async (e) => { I18N.set(e.target.value); await DB.setSetting("lang", e.target.value); await window.loadTranslations(e.target.value); window.buildCourses(); });
    $("#name").focus();
    $("#reg").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("#name").value.trim();
      if (!name) return;
      profile = { name, createdAt: Date.now() };
      await DB.saveProfile(profile);
      await DB.setSetting("lang", I18N.lang);
      await DB.log("join", {});
      FX.confetti(120);
      $("#topbar").classList.remove("hidden");
      location.hash = "#/";
      route();
    });
  }

  // ---------- Home: courses ----------
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  async function todayStats() {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const acts = (await DB.activity()).filter((a) => a.ts >= start.getTime());
    return {
      opened: acts.filter((a) => a.type === "start").length,
      passed: acts.filter((a) => a.type === "pass").length,
      solved: acts.filter((a) => a.type === "check" && a.data.ok).length,
      quizzes: acts.filter((a) => a.type === "quiz" || a.type === "fail").length,
      minutes: Math.round((await DB.getSetting("time:" + dayKey(), 0)) / 60)
    };
  }
  const statsHtml = (s) => `<div class="stats stagger">
      <div class="card stat"><div class="v" data-count="${s.minutes}">0</div><div class="k" data-i18n="minutesToday"></div></div>
      <div class="card stat"><div class="v" data-count="${s.opened}">0</div><div class="k" data-i18n="act_start"></div></div>
      <div class="card stat"><div class="v" data-count="${s.solved}">0</div><div class="k" data-i18n="tasksSolved"></div></div>
      <div class="card stat"><div class="v" data-count="${s.quizzes}">0</div><div class="k" data-i18n="quizzesPassed"></div></div>
      <div class="card stat"><div class="v" data-count="${s.passed}">0</div><div class="k" data-i18n="lessonsDone"></div></div>
    </div>`;

  // "Finish for today": everything is already saved; show the day's summary and a goodbye screen.
  async function endDay() {
    const s = await todayStats();
    const ok = await modal({ icon: "🌙", title: t("endDayTitle"), text: t("endDayText"), ok: t("endDay") });
    if (!ok) return;
    await DB.setSetting("dayClosed:" + dayKey(), Date.now());
    await DB.log("endday", {});
    $("#topbar").classList.add("hidden");
    app.innerHTML = `<div class="welcome page"><div style="width:100%;max-width:980px">
      <div class="card" style="text-align:center;margin-bottom:22px;max-width:none">
        <div style="font-size:3.4rem;animation:float 4s ease-in-out infinite">🌙</div>
        <h1 class="grad">${esc(t("goodbye", { name: profile.name }))}</h1>
        <p class="muted">${esc(t("endDaySaved"))}</p>
      </div>
      <h3 data-i18n="todayStats"></h3>${statsHtml(s)}
      <div class="actions"><button class="btn btn-lg" id="resume">☀️ <span data-i18n="continueLearning"></span></button></div>
    </div></div>`;
    I18N.apply(app); FX.countUp(app);
    $("#resume").addEventListener("click", () => { $("#topbar").classList.remove("hidden"); location.hash = "#/"; route(); });
  }

  async function continueCard() {
    const last = await DB.getSetting("lastLesson", null);
    if (!last) return "";
    const c = course(last.course);
    if (!c) return "";
    // Continue with the first not-passed written lesson of that course.
    let k = c.plan.findIndex((p) => !isPassed(p.id));
    if (k < 0 || !c.lessons[k]) k = c.lessons.findIndex((l) => l && l.id === last.lesson);
    if (k < 0) return "";
    const p = c.plan[k];
    return `<a class="card continue-card" href="#/lesson/${c.id}/${p.id}" style="--c:${c.color}">
      <div class="course-icon">${esc(c.icon)}</div>
      <div style="flex:1"><small class="muted" data-i18n="continueLearning"></small><b>${esc(c.title)} · ${k + 1}. ${esc(p.title)}</b></div>
      <span class="btn btn-sm">→</span></a>`;
  }

  async function viewHome() {
    const cont = await continueCard();
    const cards = window.COURSES.map((c) => {
      const pct = coursePct(c);
      return `<a class="card course-card" href="#/course/${c.id}" style="--c:${c.color}">
        <div class="course-icon">${esc(c.icon)}</div>
        <h3>${esc(c.title)}</h3>
        <p>${esc(c.description)}</p>
        <div class="course-meta"><span>${esc(t("lessonsCount", { n: c.roadmap.length }))}</span><span>${esc(pct === 100 ? "✓ " + t("completed") : t("progressLeft", { n: 100 - pct }))}</span></div>
        <div class="bar"><span data-w="${pct}"></span></div>
      </a>`;
    }).join("");
    render(`
      <h1 class="page-title"><span data-i18n="welcomeTitle"></span> <span class="grad">${esc(profile.name)}</span></h1>
      <p class="sub" data-i18n="coursesSub"></p>
      ${cont}
      <h2 data-i18n="chooseCourse" style="margin-bottom:18px"></h2>
      <div class="grid stagger">${cards}</div>
      ${copyrightBlock()}`, "home");
  }

  // ---------- Course ----------
  function viewCourse(id) {
    const c = course(id);
    if (!c) return (location.hash = "#/");
    const pct = coursePct(c);
    const rows = c.roadmap.map((title, idx) => {
      const l = c.lessons[idx];
      if (!l) {
        const topics = c.plan[idx].topics || [];
        return `<div class="lesson-row soon"><div class="num">${idx + 1}</div><div class="t"><b>${esc(title)}</b>${topics.length ? `<small>${esc(topics.join(" · "))}</small>` : ""}</div><span class="badge" data-i18n="comingSoon"></span></div>`;
      }
      const done = isPassed(l.id), open = isUnlocked(c, idx);
      const cls = done ? "done" : open ? "current" : "locked";
      const rec = progress[l.id];
      const fr = lessonFrac(l, rec);
      const partial = !done && rec && (rec.quizPassed || (rec.solved || []).length)
        ? `<span class="badge">${rec.quizPassed ? "🎯 ✓" : "🎯 —"} · 🧩 ${(rec.solved || []).length}/${autoTasks(l).length} · ${Math.round(fr * 100)}%</span>` : "";
      const badge = done ? `<span class="badge ok">✓ ${rec.bestScore}/10</span>` : open ? (partial || `<span class="badge" data-i18n="${rec ? "continue" : "startLesson"}"></span>`) : `<span class="badge lock">🔒 <span data-i18n="locked"></span></span>`;
      return `<div class="lesson-row ${cls}" data-lesson="${l.id}" data-open="${open ? 1 : 0}" title="${open ? "" : esc(t("lockedHint"))}">
        <div class="num">${done ? "✓" : idx + 1}</div>
        <div class="t"><b>${esc(l.title)}</b><small data-i18n="level_${l.level}"></small></div>${badge}</div>`;
    }).join("");
    const done = courseDone(c);
    render(`
      <div class="crumbs"><a href="#/" data-i18n="courses"></a> › <span>${esc(c.title)}</span></div>
      <div class="course-hero card" style="--c:${c.color}">
        <div class="course-icon">${esc(c.icon)}</div>
        <div class="info"><h1 class="page-title" style="margin:0">${esc(c.title)}</h1><p class="muted" style="margin:.3em 0 0">${esc(c.description)}</p></div>
        ${ring(pct)}
      </div>
      <h2 data-i18n="lessons"></h2>
      <div class="lesson-list stagger">${rows}</div>
      <div class="card cert-box ${done ? "ready" : ""}">
        <div class="medal">${done ? "🏆" : "🔒"}</div>
        <div style="flex:1"><b data-i18n="certificate"></b><div class="muted">${done ? "" : esc(t("certLocked"))}</div></div>
        <button class="btn" id="get-cert" ${done ? "" : "disabled"} data-i18n="getCertificate"></button>
      </div>`, "home");
    app.querySelectorAll(".lesson-row[data-lesson]").forEach((row) => row.addEventListener("click", () => {
      if (row.dataset.open === "1") location.hash = `#/lesson/${c.id}/${row.dataset.lesson}`;
      else { row.style.animation = "shake .4s"; setTimeout(() => (row.style.animation = ""), 450); lockedHint(c, c.plan.findIndex((p) => p.id === row.dataset.lesson)); }
    }));
    $("#get-cert").addEventListener("click", () => { if (done) location.hash = `#/cert/${c.id}`; });
  }

  // ---------- Lesson ----------
  // A lesson is passed when the quiz is passed (PASS of 10) AND every auto-checked task is solved.
  const autoTasks = (l) => (l.tasks || []).map((tk, i) => ({ tk, i })).filter(({ tk }) => tk.check !== false && Runner.supported(tk.lang) && Array.isArray(tk.tests) && tk.tests.length);
  function missingFor(l, rec) {
    rec = rec || {};
    const solved = rec.solved || [];
    return {
      quiz: !rec.quizPassed,
      tasks: autoTasks(l).filter(({ i }) => !solved.includes(i)).map(({ i }) => i + 1)
    };
  }
  async function updatePassed(c, l, rec) {
    const m = missingFor(l, rec);
    if (!rec.passed && !m.quiz && !m.tasks.length) {
      rec.passed = true; rec.passedAt = Date.now();
      await saveRec(rec);
      await DB.log("pass", { course: c.id, lesson: l.id, score: rec.bestScore });
      return true;
    }
    await saveRec(rec);
    return false;
  }
  function lockedHint(c, idx) {
    // Find the first lesson before idx that is not passed.
    let k = 0;
    while (k < idx && isPassed(c.plan[k].id)) k++;
    const p = c.plan[k], written = !!c.lessons[k];
    const text = written
      ? t("lockedNeed", { n: k + 1, title: p.title })
      : t("lockedSoon", { n: k + 1, title: p.title });
    modal({ icon: "🔒", title: t("locked"), text, ok: written ? t("goToLesson") : "OK", cancel: t("cancel") })
      .then((ok) => { if (ok && written) location.hash = `#/lesson/${c.id}/${p.id}`; });
  }

  async function viewLesson(cid, lid, tab) {
    const c = course(cid);
    const idx = c ? c.lessons.findIndex((l) => l && l.id === lid) : -1;
    if (idx < 0) return (location.hash = "#/");
    if (!isUnlocked(c, idx)) { location.hash = `#/course/${cid}`; setTimeout(() => lockedHint(c, idx), 300); return; }
    const l = c.lessons[idx];
    let rec = getRec(c, l);
    rec.solved = rec.solved || []; rec.code = rec.code || {};
    if (!progress[l.id]) { await saveRec(rec); await DB.log("start", { course: c.id, lesson: l.id }); }
    await DB.setSetting("lastLesson", { course: c.id, lesson: l.id, ts: Date.now() });
    tab = tab || rec.lastTab || "theory";
    const translated = I18N.lang === "ru" || (l.body && typeof l.body === "object" && l.body[I18N.lang]);

    const tasks = l.tasks.map((tk, i) => {
      const shown = rec.solutions.includes(i);
      const lang = tk.lang || langOf(c.id);
      const auto = tk.check !== false && Runner.supported(lang) && Array.isArray(tk.tests) && tk.tests.length;
      const solved = rec.solved.includes(i);
      return `<div class="card task ${solved ? "solved" : ""}" data-task="${i}">
        <h4>🧩 <span data-i18n="task"></span> ${i + 1} ${auto ? (solved ? `<span class="badge ok">✓ <span data-i18n="solved"></span></span>` : `<span class="badge" data-i18n="autoCheck"></span>`) : ""}</h4>
        <p class="q">${esc(L(tk.q)).replace(/\n/g, "<br>")}</p>
        ${auto && !Runner.byRules(lang) ? `<div class="examples">${tk.tests.map((x, k) => `<div class="ex"><b>${esc(t("example", { n: k + 1 }))}</b>${lang === "sql" ? "" : `<div><small data-i18n="inputLbl"></small><pre>${esc(x.input || "—")}</pre></div>`}<div><small data-i18n="expectedLbl"></small><pre>${esc(x.expected)}</pre></div></div>`).join("")}</div>` : ""}
        <div class="row task-actions">
          ${auto ? `<button class="btn btn-sm solve-btn" data-i="${i}">✍️ <span data-i18n="solve"></span></button>` : ""}
          <button class="btn btn-ghost btn-sm show-sol ${shown ? "hidden" : ""}" data-i="${i}">👁 <span data-i18n="showSolution"></span></button>
        </div>
        ${auto ? `<div class="editor-box hidden" id="ed-${i}">
          <div class="editor-host"></div>
          <div class="row" style="margin-top:10px">
            <button class="btn btn-sm run-btn" data-i="${i}">▶ <span data-i18n="checkSolution"></span></button>
            <button class="btn btn-ghost btn-sm reset-btn" data-i="${i}" data-i18n="resetCode"></button>
            <span class="muted run-status"></span>
          </div>
          <div class="test-results"></div>
        </div>` : ""}
        <div class="solution ${shown ? "open" : ""}" id="sol-${i}"><div>
          <h4 style="margin-top:6px">✅ <span data-i18n="solution"></span></h4>
          ${renderMd("```" + lang + "\n" + L(tk.solution) + "\n```")}
          <div class="method"><b data-i18n="method"></b><br>${esc(L(tk.method)).replace(/\n/g, "<br>")}</div>
        </div></div></div>`;
    }).join("");

    const quiz = l.quiz.map((q, qi) => `<div class="card quiz-q" data-q="${qi}">
        <div class="qt"><span class="n">${String(qi + 1).padStart(2, "0")}</span><span>${esc(L(q.q))}</span></div>
        <div class="opts">${L(q.o).map((o, oi) => `<button class="opt" data-o="${oi}" type="button"><span class="mark">${"ABCD"[oi]}</span><span>${esc(o)}</span></button>`).join("")}</div>
        <div class="feedback hidden"></div>
      </div>`).join("");

    const next = c.lessons[idx + 1];
    const m0 = missingFor(l, rec);
    render(`
      <div class="crumbs"><a href="#/" data-i18n="courses"></a> › <a href="#/course/${c.id}">${esc(c.title)}</a> › <span>${idx + 1}</span></div>
      <h1 class="page-title">${esc(l.title)}</h1>
      <span class="badge" data-i18n="level_${l.level}"></span> ${rec.passed ? `<span class="badge ok">✓ <span data-i18n="completed"></span> · ${rec.bestScore}/10</span>` : ""}
      ${translated ? "" : `<div class="tip">🌐 <span data-i18n="translationMissing"></span></div>`}
      <div class="tabs" role="tablist">
        <button data-tab="theory">📖 <span data-i18n="theory"></span></button>
        <button data-tab="practice">🧩 <span data-i18n="practice"></span>${m0.tasks.length ? '<span class="dot"></span>' : ""}</button>
        <button data-tab="quiz">🎯 <span data-i18n="quiz"></span>${rec.quizPassed ? "" : '<span class="dot"></span>'}</button>
      </div>
      <section data-pane="theory" class="card lesson-body">${l.topics && l.topics.length ? `<div class="topics">${l.topics.map((x) => `<span>${esc(x.replace(/`/g, ""))}</span>`).join("")}</div>` : ""}${renderMd(L(l.body))}
        <div class="actions"><button class="btn" data-goto="practice">🧩 <span data-i18n="practice"></span> →</button></div></section>
      <section data-pane="practice">
        <p class="sub" data-i18n="passReq"></p>
        <div class="stagger">${tasks}</div>
        <div class="actions"><button class="btn" data-goto="quiz">🎯 <span data-i18n="quiz"></span> →</button></div></section>
      <section data-pane="quiz">
        <p class="sub">${esc(t("quizIntro", { n: PASS() }))}</p>
        <div id="quiz" class="stagger">${quiz}</div>
        <div id="quiz-result"></div>
        <div class="actions" id="quiz-actions"></div>
      </section>
      <div id="lesson-status"></div>`, "home");

    const showTab = (name) => {
      app.querySelectorAll("[data-pane]").forEach((p) => p.classList.toggle("hidden", p.dataset.pane !== name));
      app.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
      if (rec.lastTab !== name) { rec.lastTab = name; saveRec(rec); }
      const pane = app.querySelector(`[data-pane="${name}"]`);
      pane.style.animation = "none"; void pane.offsetWidth; pane.style.animation = "pageIn .45s var(--ease) both";
      app.querySelectorAll(".CodeMirror").forEach((cm) => cm.CodeMirror && cm.CodeMirror.refresh());
    };
    showTab(tab);
    app.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
    app.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => { showTab(b.dataset.goto); window.scrollTo({ top: 0, behavior: "smooth" }); }));

    // Status banner: what is still needed to pass the lesson.
    function renderStatus(justPassed) {
      const box = $("#lesson-status");
      const m = missingFor(l, rec);
      if (rec.passed) {
        box.innerHTML = `<div class="card quiz-result ok" style="margin-top:24px"><div class="big">✓</div><h2>${esc(t("passed"))}</h2>
          <div class="actions">${next ? `<a class="btn" href="#/lesson/${c.id}/${next.id}">${esc(t("nextLesson"))} →</a>` : `<a class="btn" href="#/course/${c.id}">${esc(t("backToCourse"))}</a>`}
          ${courseDone(c) ? `<a class="btn" href="#/cert/${c.id}">🏆 ${esc(t("getCertificate"))}</a>` : ""}</div></div>`;
        if (justPassed) { FX.confetti(200); box.scrollIntoView({ behavior: "smooth", block: "center" }); }
      } else {
        const parts = [];
        if (m.quiz) parts.push(t("needQuiz", { n: PASS() }));
        if (m.tasks.length) parts.push(t("needTasks", { list: m.tasks.join(", ") }));
        box.innerHTML = `<div class="tip" style="margin-top:24px">🎯 ${esc(parts.join(" · "))}</div>`;
      }
    }
    renderStatus(false);

    // Solutions: 1st click -> confirmation, confirm -> reveal.
    app.querySelectorAll(".show-sol").forEach((b) => b.addEventListener("click", async () => {
      const i = +b.dataset.i;
      const ok = await modal({ icon: "🤔", title: t("confirmTitle"), text: t("confirmText"), ok: t("yesShow") });
      if (!ok) return;
      b.classList.add("hidden");
      $("#sol-" + i).classList.add("open");
      if (!rec.solutions.includes(i)) {
        rec.solutions = [...rec.solutions, i];
        await saveRec(rec);
        await DB.log("solution", { course: c.id, lesson: l.id, task: i + 1 });
      }
    }));

    // Code editor + auto-check.
    const editors = {};
    app.querySelectorAll(".solve-btn").forEach((b) => b.addEventListener("click", () => {
      const i = +b.dataset.i, tk = l.tasks[i], lang = tk.lang || langOf(c.id);
      const box = $("#ed-" + i);
      box.classList.toggle("hidden");
      if (!editors[i]) {
        editors[i] = Editor.create(box.querySelector(".editor-host"), lang, rec.code[i] ?? L(tk.starter) ?? "");
        let saveT;
        editors[i].on("change", () => { clearTimeout(saveT); saveT = setTimeout(() => { rec.code[i] = editors[i].getValue(); saveRec(rec); }, 600); });
        if (lang === "python") {
          const st = box.querySelector(".run-status"); st.textContent = t("loadingPython");
          Runner.warmup().then(() => { if (st.textContent === t("loadingPython")) st.textContent = ""; });
        }
      }
      if (!box.classList.contains("hidden")) setTimeout(() => { editors[i].refresh(); editors[i].focus(); }, 50);
    }));
    app.querySelectorAll(".reset-btn").forEach((b) => b.addEventListener("click", () => {
      const i = +b.dataset.i; editors[i].setValue(L(l.tasks[i].starter) || ""); editors[i].focus();
    }));
    app.querySelectorAll(".run-btn").forEach((b) => b.addEventListener("click", async () => {
      const i = +b.dataset.i, tk = l.tasks[i], lang = tk.lang || langOf(c.id);
      const box = $("#ed-" + i), st = box.querySelector(".run-status"), out = box.querySelector(".test-results");
      const code = editors[i].getValue();
      rec.code[i] = code;
      b.disabled = true; st.textContent = lang === "python" ? t("loadingPython") : t("checking");
      if (lang === "python") { await Runner.warmup(); st.textContent = t("checking"); }
      const res = await Runner.check(tk, lang, code, (s) => { st.textContent = s; });
      b.disabled = false;
      const okCount = res.filter((r) => r.pass).length;
      const all = okCount === tk.tests.length;
      st.innerHTML = all ? `<b class="ok-text">✓ ${esc(t("allTestsPassed"))}</b>` : `<b class="bad-text">${esc(t("testsFailed", { a: okCount, b: tk.tests.length }))}</b>`;
      out.innerHTML = res.map((r, k) => Runner.byRules(lang)
        ? `<div class="test ${r.pass ? "pass" : "fail"}"><b>${r.pass ? "✓" : "✗"} ${esc(t("example", { n: k + 1 }))}:</b> ${esc(r.label)}${r.error ? `<pre>${esc(r.error)}</pre>` : ""}</div>`
        : `<div class="test ${r.pass ? "pass" : "fail"}"><b>${r.pass ? "✓" : "✗"} ${esc(t("example", { n: k + 1 }))}</b>
            <div class="tgrid">${lang === "sql" ? "" : `<div><small data-i18n="inputLbl"></small><pre>${esc(r.input || "—")}</pre></div>`}
            <div><small data-i18n="expectedLbl"></small><pre>${esc(r.expected)}</pre></div>
            <div><small data-i18n="actualLbl"></small><pre>${esc(r.actual || "")}</pre></div></div>
            ${r.error ? `<pre class="err">${esc(r.error)}</pre>` : ""}</div>`).join("");
      I18N.apply(out);
      await DB.log("check", { course: c.id, lesson: l.id, task: i + 1, ok: all });
      if (all && !rec.solved.includes(i)) {
        rec.solved = [...rec.solved, i];
        const card = app.querySelector(`.task[data-task="${i}"]`);
        card.classList.add("solved");
        const badge = card.querySelector("h4 .badge"); if (badge) { badge.className = "badge ok"; badge.innerHTML = "✓ " + esc(t("solved")); }
        FX.confetti(60);
        const justPassed = await updatePassed(c, l, rec);
        renderStatus(justPassed);
      } else await saveRec(rec);
    }));

    // Quiz: every answer is checked immediately; the result appears after the last answer.
    // Answers are saved as they are given, so a reopened lesson shows the quiz as it was left.
    const saved = Array.isArray(rec.quizAnswers) && rec.quizAnswers.length === l.quiz.length ? rec.quizAnswers : null;
    const answers = saved ? saved.slice() : new Array(l.quiz.length).fill(null);
    function markQ(qEl, qi, o) {
      const q = l.quiz[qi], right = answers[qi] === q.a;
        qEl.querySelector(".opts").classList.add("locked");
        o.classList.add("sel");
        qEl.querySelectorAll(".opt").forEach((x) => {
          if (+x.dataset.o === q.a) x.classList.add("right");
          else if (x === o) x.classList.add("wrong");
        });
        const fb = qEl.querySelector(".feedback");
        fb.className = "feedback " + (right ? "ok" : "bad");
        fb.innerHTML = `<b>${esc(right ? t("correct") : t("incorrect"))}</b>${q.e ? " " + esc(L(q.e)) : ""}`;
    }
    app.querySelectorAll(".quiz-q").forEach((qEl) => {
      const qi = +qEl.dataset.q;
      if (answers[qi] !== null) markQ(qEl, qi, qEl.querySelector(`.opt[data-o="${answers[qi]}"]`));
      qEl.querySelectorAll(".opt").forEach((o) => o.addEventListener("click", async () => {
        if (answers[qi] !== null) return;
        answers[qi] = +o.dataset.o;
        markQ(qEl, qi, o);
        rec.quizAnswers = answers.slice(); await saveRec(rec);
        if (answers.every((a) => a !== null)) await finishQuiz();
        else {
          const nextQ = app.querySelector(`.quiz-q[data-q="${answers.findIndex((a) => a === null)}"]`);
          if (nextQ && qi < l.quiz.length - 1) setTimeout(() => nextQ.scrollIntoView({ behavior: "smooth", block: "center" }), 700);
        }
      }));
    });
    if (answers.every((a) => a !== null)) finishQuiz(true);
    async function finishQuiz(restoring) {
      const score = answers.filter((a, i) => a === l.quiz[i].a).length;
      const ok = score >= PASS();
      if (!restoring) {
        rec.attempts = (rec.attempts || 0) + 1;
        rec.bestScore = Math.max(rec.bestScore || 0, score);
        rec.scores = [...(rec.scores || []), score];
        if (ok) rec.quizPassed = true;
        await DB.log(ok ? "quiz" : "fail", { course: c.id, lesson: l.id, score });
      }
      const res = $("#quiz-result");
      res.innerHTML = `<div class="card quiz-result ${ok ? "ok" : "bad"}">
        <div class="big">${score}/10</div>
        <h2>${esc(ok ? t("quizDone") : t("failed", { n: PASS() }))}</h2>
        <p class="muted">${esc(t("score", { a: score, b: 10 }))}</p></div>`;
      $("#quiz-actions").innerHTML = `<button class="btn btn-ghost" id="retry">↻ ${esc(t("retry"))}</button>`;
      $("#retry").addEventListener("click", async () => { rec.quizAnswers = null; await saveRec(rec); viewLesson(cid, lid, "quiz"); });
      if (restoring) return;
      res.scrollIntoView({ behavior: "smooth", block: "center" });
      const justPassed = await updatePassed(c, l, rec);
      renderStatus(justPassed);
      if (ok && !justPassed) FX.confetti(90);
    }
  }

  function langOf(cid) {
    return { html: "html", javascript: "javascript", databases: "sql", mysql: "sql", postgresql: "sql", git: "bash", devops: "bash", docker: "bash", cpp: "cpp", csharp: "csharp", go: "go" }[cid] || "python";
  }

  // ---------- Certificate ----------
  async function viewCert(cid) {
    const c = course(cid);
    if (!c) return (location.hash = "#/");
    if (!courseDone(c)) { toast("🔒 " + t("certLocked")); return (location.hash = `#/course/${cid}`); }
    let cert = await DB.getSetting("cert:" + cid, null);
    if (!cert) {
      cert = { id: "OP-" + cid.slice(0, 3).toUpperCase() + "-" + Date.now().toString(36).toUpperCase(), date: Date.now(), name: profile.name };
      await DB.setSetting("cert:" + cid, cert);
      await DB.log("cert", { course: cid });
      setTimeout(() => FX.confetti(260), 500);
    }
    render(`
      <div class="crumbs"><a href="#/" data-i18n="courses"></a> › <a href="#/course/${c.id}">${esc(c.title)}</a> › <span data-i18n="certificate"></span></div>
      <div class="cert-wrap">
        <canvas id="cert-canvas" width="3200" height="2260"></canvas>
        <div class="actions"><button class="btn" id="dl">⬇ ${esc(t("download"))}</button><button class="btn btn-ghost" id="pr">🖨 ${esc(t("print"))}</button></div>
      </div>`, "home");
    drawCert($("#cert-canvas"), c, cert);
    $("#dl").addEventListener("click", () => {
      const a = document.createElement("a");
      a.download = `certificate-${c.id}.png`; a.href = $("#cert-canvas").toDataURL("image/png"); a.click();
    });
    $("#pr").addEventListener("click", () => window.print());
  }

  function drawCert(cv, c, cert) {
    // Drawn on a 1600x1130 grid at double resolution, so that small text stays sharp in print.
    const K = 2, x = cv.getContext("2d"), W = cv.width / K, H = cv.height / K;
    x.scale(K, K);
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#03241a"); g.addColorStop(.5, "#0a3a28"); g.addColorStop(1, "#021a12");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // pattern
    x.globalAlpha = .06; x.fillStyle = "#2ee88f"; x.font = "28px Consolas, monospace";
    const sym = ["{ }", "</>", "def", "=>", "[]", "()", "SELECT", "λ"];
    for (let i = 0; i < 70; i++) x.fillText(sym[i % sym.length], (i * 211) % W, ((i * 137) % H) + 20);
    x.globalAlpha = 1;
    // borders
    const bg = x.createLinearGradient(0, 0, W, 0);
    bg.addColorStop(0, "#2ee88f"); bg.addColorStop(.5, "#e8d28a"); bg.addColorStop(1, "#2ee88f");
    x.strokeStyle = bg; x.lineWidth = 10; x.strokeRect(40, 40, W - 80, H - 80);
    x.lineWidth = 2; x.strokeRect(62, 62, W - 124, H - 124);
    // corners
    x.fillStyle = "#e8d28a";
    [[62, 62], [W - 62, 62], [62, H - 62], [W - 62, H - 62]].forEach(([px, py]) => { x.beginPath(); x.arc(px, py, 10, 0, Math.PI * 2); x.fill(); });
    x.textAlign = "center"; x.direction = document.documentElement.dir;
    const F = '"Segoe UI", system-ui, "Noto Sans", sans-serif';
    // Draws centered text, reducing the font size until it fits into maxW.
    const fit = (text, cx, y, weight, size, maxW) => {
      do { x.font = `${weight} ${size}px ${F}`; size -= 2; } while (x.measureText(text).width > maxW && size > 18);
      x.fillText(text, cx, y);
    };
    x.fillStyle = "#2ee88f"; x.font = `700 30px ${F}`; x.fillText("OFFLINE PROGRAMMER", W / 2, 130);
    x.fillStyle = "#e8d28a"; fit(t("certTitle"), W / 2, 215, 800, 66, 1300);
    x.fillStyle = "#cfeedd"; x.font = `400 30px ${F}`; x.fillText(t("certThis"), W / 2, 280);
    // name
    x.fillStyle = "#ffffff"; x.shadowColor = "rgba(46,232,143,.6)"; x.shadowBlur = 30 * K;
    fit(cert.name || profile.name, W / 2, 378, 800, 84, 1300); x.shadowBlur = 0;
    x.strokeStyle = "rgba(232,210,138,.6)"; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 420, 410); x.lineTo(W / 2 + 420, 410); x.stroke();
    x.fillStyle = "#cfeedd"; x.font = `400 30px ${F}`; x.fillText(t("certCompleted"), W / 2, 466);
    // course: badge + title, centered together
    const rtl = document.documentElement.dir === "rtl", B = 132, GAP = 34, midY = 560;
    let size = 72;
    do { x.font = `800 ${size}px ${F}`; size -= 2; } while (x.measureText(c.title).width > 1300 - B - GAP && size > 24);
    const tw = x.measureText(c.title).width, left = (W - tw - B - GAP) / 2;
    x.fillStyle = c.color; x.fillText(c.title, (rtl ? left : left + B + GAP) + tw / 2, midY + 10);
    const tcx = (rtl ? left : left + B + GAP) + tw / 2;
    x.fillStyle = "#8fbfa6"; x.font = `400 26px ${F}`; x.fillText(`${t("lessons")}: ${c.plan.length} · 100%`, tcx, midY + 54);
    drawCertBadge(x, c, rtl ? left + tw + GAP : left, midY - B / 2, B);
    // topics
    x.fillStyle = "#e8d28a"; x.font = `700 26px ${F}`;
    x.fillText(window.CERT_TOPICS_LABEL[I18N.lang] || window.CERT_TOPICS_LABEL.en, W / 2, 684);
    drawCertTopics(x, window.certTopics(c, I18N.lang), W / 2, 704, 1320, 158, F, rtl);
    // footer
    x.textAlign = "left"; x.fillStyle = "#8fbfa6"; x.font = `400 26px ${F}`; x.fillText(t("certDate"), 130, 965);
    x.fillStyle = "#e6fff2"; x.font = `700 32px ${F}`; x.fillText(fmtDate(cert.date), 130, 1010);
    x.textAlign = "right"; x.fillStyle = "#8fbfa6"; x.font = `400 26px ${F}`; x.fillText(t("certId"), W - 130, 965);
    x.fillStyle = "#e6fff2"; x.font = "700 32px Consolas, monospace"; x.fillText(cert.id, W - 130, 1010);
    // seal
    x.textAlign = "center"; x.direction = "ltr";
    const sx = W / 2, sy = 965;
    const sg = x.createRadialGradient(sx, sy, 8, sx, sy, 78);
    sg.addColorStop(0, "#f5e3a3"); sg.addColorStop(1, "#b8932f");
    x.fillStyle = sg; x.beginPath();
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, r = i % 2 ? 70 : 78; x.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
    x.closePath(); x.fill();
    x.fillStyle = "#06281c"; x.font = `900 44px ${F}`; x.fillText("</>", sx, sy + 15);
  }

  // The logo of the course on a light tile.
  function drawCertBadge(x, c, bx, by, B) {
    const parts = window.CERT_ICONS[c.id];
    x.save();
    x.beginPath(); x.roundRect(bx, by, B, B, 28); x.fillStyle = "#f6fffa"; x.fill();
    x.strokeStyle = "#e8d28a"; x.lineWidth = 5; x.stroke();
    if (parts) {
      const s = (B * 0.68) / 24;
      x.translate(bx + (B - 24 * s) / 2, by + (B - 24 * s) / 2); x.scale(s, s);
      x.lineWidth = 2; x.lineCap = x.lineJoin = "round";
      parts.forEach((p) => {
        const path = new Path2D(p.d);
        if (p.line) { x.strokeStyle = p.c; x.stroke(path); } else { x.fillStyle = p.c; x.fill(path); }
      });
    } else {
      x.fillStyle = "#06281c"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "800 48px system-ui, sans-serif"; x.fillText(c.icon, bx + B / 2, by + B / 2);
    }
    x.restore();
    if (c.id === "python-pro") {
      x.save(); x.direction = "ltr"; x.textAlign = "center";
      x.beginPath(); x.roundRect(bx + B - 58, by + B - 24, 74, 36, 18); x.fillStyle = "#e8d28a"; x.fill();
      x.fillStyle = "#06281c"; x.font = "800 22px system-ui, sans-serif"; x.fillText("PRO", bx + B - 21, by + B + 2);
      x.restore();
    }
  }

  // Topic names in centered rows separated by dots; the largest font at which every row fits the box.
  function drawCertTopics(x, items, cx, top, maxW, maxH, F, rtl) {
    let size = 28, rows, sep, lh;
    for (; ; size -= 1) {
      x.font = `500 ${size}px ${F}`; sep = size * 1.5; lh = size * 1.5; rows = [];
      let row = null;
      for (const s of items) {
        const w = x.measureText(s).width;
        if (row && row.w + sep + w <= maxW) { row.items.push({ s, w }); row.w += sep + w; }
        else rows.push(row = { items: [{ s, w }], w });
      }
      if (size <= 14 || (rows.length * lh <= maxH && rows.every((r) => r.w <= maxW))) break;
    }
    const y0 = top + (maxH - rows.length * lh) / 2 + lh * 0.72;
    rows.forEach((r, i) => {
      let pos = rtl ? cx + r.w / 2 : cx - r.w / 2;
      const y = y0 + i * lh, dir = rtl ? -1 : 1;
      r.items.forEach((it, k) => {
        if (k) { x.fillStyle = "#e8d28a"; x.beginPath(); x.arc(pos + dir * sep / 2, y - size * 0.33, size * 0.13, 0, Math.PI * 2); x.fill(); pos += dir * sep; }
        x.fillStyle = "#e6fff2"; x.fillText(it.s, pos + dir * it.w / 2, y);
        pos += dir * it.w;
      });
    });
  }

  // ---------- Profile ----------
  async function viewProfile() {
    const acts = await DB.activity();
    const recs = Object.values(progress);
    const passedCount = recs.filter((r) => r.passed).length;
    const attempts = recs.reduce((s, r) => s + (r.attempts || 0), 0);
    const allScores = recs.flatMap((r) => r.scores || []);
    const avg = allScores.length ? Math.round((allScores.reduce((a, b) => a + b, 0) / allScores.length) * 10) : 0;
    const sols = recs.reduce((s, r) => s + (r.solutions ? r.solutions.length : 0), 0);
    const certs = [];
    for (const c of window.COURSES) { const ce = await DB.getSetting("cert:" + c.id, null); if (ce) certs.push(c); }
    const lvl = passedCount >= 10 ? "level_advanced" : passedCount >= 4 ? "level_intermediate" : "level_beginner";

    // heatmap: last 105 days
    const DAY = 86400000, today = new Date(); today.setHours(0, 0, 0, 0);
    // Colour by study time per day: more hours -> darker green.
    const secs = {};
    for (let i = 0; i < 105; i++) { const ts = today.getTime() - i * DAY; secs[ts] = await DB.getSetting("time:" + dayKey(new Date(ts)), 0); }
    const level = (s) => (s <= 0 ? 0 : s < 1800 ? 1 : s < 3600 ? 2 : s < 5400 ? 3 : s < 7200 ? 4 : 5);
    const fmtDur = (s) => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} ${t("hShort")} ${m % 60 ? (m % 60) + " " + t("mShort") : ""}`.trim() : `${m} ${t("mShort")}`; };
    let heat = "";
    // Start the grid on a Monday so rows are weekdays.
    const start = new Date(today.getTime() - 104 * DAY); const pad = (start.getDay() + 6) % 7;
    for (let i = 0; i < pad; i++) heat += `<span class="pad"></span>`;
    for (let i = 104; i >= 0; i--) {
      const ts = today.getTime() - i * DAY, s = secs[ts] || 0;
      heat += `<span data-l="${level(s)}" title="${fmtDate(ts)}: ${fmtDur(s)}"></span>`;
    }
    const legend = `<div class="heat-legend"><small>${esc(t("less"))}</small>${[0, 1, 2, 3, 4, 5].map((k) => `<span data-l="${k}"></span>`).join("")}<small>${esc(t("more"))}</small>
      <small class="muted">0 · &lt;30 ${esc(t("mShort"))} · &lt;1 ${esc(t("hShort"))} · &lt;1.5 ${esc(t("hShort"))} · &lt;2 ${esc(t("hShort"))} · 2+ ${esc(t("hShort"))}</small></div>`;
    // Bar chart: last 30 days, height = hours.
    const days30 = []; for (let i = 29; i >= 0; i--) days30.push(today.getTime() - i * DAY);
    const maxS = Math.max(3600, ...days30.map((ts) => secs[ts] || 0));
    const maxH = Math.ceil(maxS / 3600);
    const bars = days30.map((ts) => { const s = secs[ts] || 0, d = new Date(ts);
      return `<div class="tb" title="${fmtDate(ts)}: ${fmtDur(s)}"><span data-l="${level(s)}" style="--h:${(s / (maxH * 3600)) * 100}%"></span><small>${d.getDate() % 5 === 0 || ts === today.getTime() ? d.getDate() : ""}</small></div>`; }).join("");
    const axis = Array.from({ length: maxH + 1 }, (_, k) => `<small style="bottom:${(k / maxH) * 100}%">${k} ${esc(t("hShort"))}</small>`).join("");
    const totalS = Object.values(secs).reduce((a, b) => a + b, 0);
    const timeChart = `<div class="card time-card"><div class="row" style="justify-content:space-between;align-items:baseline"><h3 style="margin:0">⏱ ${esc(t("studyTime"))}</h3>
      <span class="muted">${esc(t("totalTime"))}: <b>${esc(fmtDur(totalS))}</b></span></div>
      <div class="time-chart"><div class="axis">${axis}</div><div class="bars">${bars}</div></div><small class="muted">${esc(t("last30"))}</small>
      <div class="heat">${heat}</div>${legend}</div>`;
    const icons = { start: "📖", pass: "✅", fail: "🎯", quiz: "🎯", check: "🧪", solution: "👁", cert: "🏆", join: "🌱", endday: "🌙", code: "⌨" };
    const actList = acts.slice(0, 30).map((a) => {
      const c = a.data.course && course(a.data.course);
      const l = c && c.plan.find((x) => x.id === a.data.lesson);
      const what = [c && c.title, l && l.title, a.data.lang].filter(Boolean).join(" · ");
      const extra = a.data.score !== undefined ? ` — ${a.data.score}/10` : a.data.task ? ` — #${a.data.task}${a.type === "check" ? (a.data.ok ? " ✓" : " ✗") : ""}` : "";
      return `<li><div class="ai">${icons[a.type] || "•"}</div><div><b>${esc(t("act_" + a.type))}</b>${extra}<small>${esc(what)}</small><small>${fmtDateTime(a.ts)}</small></div></li>`;
    }).join("");
    const cp = window.COURSES.map((c) => { const p = coursePct(c); return `<div class="cp-row" style="--c:${c.color}"><span>${esc(c.title)}</span><div class="bar"><span data-w="${p}"></span></div><b>${p}%</b></div>`; }).join("");

    render(`
      <div class="card profile-hero">
        <div class="avatar">${esc(profile.name.trim()[0] || "?").toUpperCase()}</div>
        <div><h1>${esc(profile.name)}</h1>
          <div class="muted">${esc(t("memberSince"))}: ${fmtDate(profile.createdAt)}</div>
          <span class="level-pill">⭐ ${esc(t(lvl))}</span></div>
      </div>
      <div class="stats stagger">
        <div class="card stat"><div class="v" data-count="${passedCount}">0</div><div class="k" data-i18n="lessonsDone"></div></div>
        <div class="card stat"><div class="v" data-count="${attempts}">0</div><div class="k" data-i18n="quizzesPassed"></div></div>
        <div class="card stat"><div class="v" data-count="${avg}" data-suffix="%">0</div><div class="k" data-i18n="avgScore"></div></div>
        <div class="card stat"><div class="v" data-count="${recs.reduce((s, r) => s + (r.solved ? r.solved.length : 0), 0)}">0</div><div class="k" data-i18n="tasksSolved"></div></div>
        <div class="card stat"><div class="v" data-count="${sols}">0</div><div class="k" data-i18n="solutionsViewed"></div></div>
        <div class="card stat"><div class="v" data-count="${certs.length}">0</div><div class="k" data-i18n="certificates"></div></div>
      </div>
      ${timeChart}
      <div class="two-col">
        <div class="card"><h3 data-i18n="coursesProgress"></h3>${cp}
          ${certs.length ? `<h3 style="margin-top:22px" data-i18n="certificates"></h3><div class="cert-list">${certs.map((c) => `<a class="btn btn-sm" href="#/cert/${c.id}">🏆 ${esc(c.title)}</a>`).join("")}</div>` : ""}
        </div>
        <div class="card"><h3 data-i18n="recentActivity"></h3>${actList ? `<ul class="activity">${actList}</ul>` : `<p class="muted" data-i18n="noActivity"></p>`}</div>
      </div>`, "profile");
  }

  // ---------- Settings ----------
  async function viewSettings() {
    const mode = await DB.getSetting("updateMode", "manual");
    const last = await DB.getSetting("lastUpdateCheck", null);
    const modes = ["auto", "manual", "never"].map((m) => {
      const k = m[0].toUpperCase() + m.slice(1);
      return `<label class="radio-card ${m === mode ? "sel" : ""}"><input type="radio" name="upd" value="${m}" ${m === mode ? "checked" : ""}>
        <div><b data-i18n="upd${k}"></b><small data-i18n="upd${k}D"></small></div></label>`;
    }).join("");
    const langs = I18N.LANGS.map((l) => `<button data-lang="${l.code}" class="${l.code === I18N.lang ? "sel" : ""}">${l.name}</button>`).join("");
    render(`
      <h1 class="page-title" data-i18n="settings"></h1>
      <div class="settings stagger">
        <div class="card"><h3 data-i18n="changeName"></h3>
          <div class="row"><input class="input" id="nm" style="flex:1;min-width:200px" maxlength="40" value="${esc(profile.name)}"><button class="btn" id="save-name" data-i18n="save"></button></div></div>
        <div class="card"><h3 data-i18n="interfaceLang"></h3><div class="lang-grid">${langs}</div>
          <p class="muted" style="margin-bottom:0">ℹ️ <span data-i18n="contentLangNote"></span></p></div>
        <div class="card"><h3 data-i18n="updates"></h3><div class="radio-cards">${modes}</div>
          <div class="row" style="margin-top:16px"><button class="btn btn-ghost" id="check-upd" data-i18n="checkNow"></button><span id="upd-status" class="muted"></span></div>
          <p class="muted" style="margin-bottom:0"><span data-i18n="version"></span>: <b>${window.APP_CONFIG.APP_VERSION}</b> · <span data-i18n="lastCheck"></span>: ${last ? fmtDateTime(last) : esc(t("never"))}</p></div>
        <div class="card ${installPrompt ? "" : "hidden"}" id="install-card"><h3 data-i18n="installApp"></h3><p class="muted" data-i18n="installHint"></p><button class="btn" id="install" data-i18n="installApp"></button></div>
        <div class="card"><h3 data-i18n="dataSection"></h3><button class="btn btn-danger" id="reset" data-i18n="resetProgress"></button></div>
        ${copyrightBlock()}
      </div>`, "settings");

    $("#save-name").addEventListener("click", async () => {
      const v = $("#nm").value.trim(); if (!v) return;
      profile.name = v; await DB.saveProfile(profile); toast("✓ " + t("saved"));
    });
    app.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", async () => {
      I18N.set(b.dataset.lang); await DB.setSetting("lang", b.dataset.lang);
      await window.loadTranslations(b.dataset.lang); window.buildCourses(); viewSettings();
    }));
    app.querySelectorAll('input[name="upd"]').forEach((r) => r.addEventListener("change", async () => {
      await DB.setSetting("updateMode", r.value);
      app.querySelectorAll(".radio-card").forEach((c) => c.classList.toggle("sel", c.querySelector("input").checked));
      toast("✓ " + t("saved"));
    }));
    $("#check-upd").addEventListener("click", async () => {
      const st = $("#upd-status"); st.textContent = t("checking");
      const r = await Updater.check();
      if (r.status === "offline" || r.status === "error") st.textContent = t("offlineNoCheck");
      else if (r.status === "latest") st.textContent = "✓ " + t("upToDate");
      else { st.innerHTML = `${esc(t("updateAvailable"))}: <b>${esc(r.version)}</b> <button class="btn btn-sm" id="do-upd">${esc(t("updateNow"))}</button>`; $("#do-upd").onclick = async () => {
        st.textContent = t("updateLoading");
        if (!(await Updater.apply())) st.textContent = t("updateFailed");
      }; }
    });
    $("#install").addEventListener("click", async () => {
      if (!installPrompt) return;
      installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $("#install-card").classList.add("hidden");
    });
    $("#reset").addEventListener("click", async () => {
      // Four steps: the button, «Вы уверены?», «невозможно восстановить», and a final confirmation with a countdown.
      if (!(await modal({ icon: "⚠️", title: t("areYouSure"), text: t("resetConfirm"), ok: t("next"), danger: true }))) return;
      if (!(await modal({ icon: "🗑️", title: t("resetNoRestore"), text: t("resetNoRestoreText"), ok: t("next"), danger: true }))) return;
      if (!(await modal({ icon: "⛔", title: t("resetFinal"), text: t("resetFinalText", { name: profile ? profile.name : "" }), ok: t("deleteForever"), danger: true, delay: 5 }))) return;
      const lang = I18N.lang;
      Workspace.forget(); await DB.resetAll(); await DB.setSetting("lang", lang);
      profile = null; progress = {}; location.hash = "#/"; route();
    });
  }

  // ---------- Router ----------
  async function route() {
    if (!profile) return viewWelcome();
    $("#topbar").classList.remove("hidden");
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    $("#modal-root").innerHTML = "";
    if (parts[0] !== "code") Workspace.leave();
    switch (parts[0]) {
      case "course": return viewCourse(parts[1]);
      case "lesson": return viewLesson(parts[1], parts[2]);
      case "cert": return viewCert(parts[1]);
      case "profile": return viewProfile();
      case "settings": return viewSettings();
      case "code": return Workspace.open(render);
      default: return viewHome();
    }
  }

  function netStatus() {
    const el = $("#net-status");
    el.classList.toggle("off", !navigator.onLine);
    el.title = navigator.onLine ? t("online") : t("offline");
  }

  async function init() {
    window.buildCourses();
    FX.initBackground(); FX.initGlow(); FX.initRipple();
    await DB.open();
    I18N.set(await DB.getSetting("lang", I18N.detect()));
    await window.loadTranslations(I18N.lang); window.buildCourses();
    profile = await DB.getProfile();
    await loadProgress();
    addEventListener("hashchange", route);
    $("#end-day").addEventListener("click", endDay);
    // Study time: count active (visible) time per day.
    setInterval(async () => {
      if (document.visibilityState !== "visible" || !profile) return;
      const k = "time:" + dayKey();
      await DB.setSetting(k, (await DB.getSetting(k, 0)) + 30);
    }, 30000);
    addEventListener("online", netStatus); addEventListener("offline", netStatus); netStatus();
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; const card = $("#install-card"); card && card.classList.remove("hidden"); });
    await route();
    await Updater.registerSW();
    keepServerAlive();
    if (profile) setTimeout(() => Updater.auto(), 1500);
  }

  // launcher.py stops its background server when no page has reported for a few minutes.
  // POST, because the service worker answers GET requests from the cache.
  function keepServerAlive() {
    if (location.hostname !== "localhost") return;
    const ping = () => fetch("/__op/ping", { method: "POST", headers: { "X-Offline-Programmer": "1" } })
      .then((r) => { if (!r.ok) clearInterval(timer); }).catch(() => {});
    const timer = setInterval(ping, 60000);
    ping();
  }

  window.App = { toast, modal };
  init();
})();
