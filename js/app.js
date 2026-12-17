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
  function isUnlocked(c, idx) { return idx === 0 || isPassed(c.lessons[idx - 1].id); }
  function coursePct(c) {
    // Progress is measured against the full course plan, so unpublished topics count as "remaining".
    const total = Math.max(c.roadmap.length, c.lessons.length);
    if (!total) return 0;
    return Math.round((c.lessons.filter((l) => isPassed(l.id)).length / total) * 100);
  }
  // A certificate requires every topic of the course plan to exist and be passed.
  const courseDone = (c) => c.lessons.length > 0 && c.lessons.length >= c.roadmap.length && c.lessons.every((l) => isPassed(l.id));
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
    (await DB.allProgress()).forEach((r) => { progress[r.lessonId] = r; });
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

  function modal({ icon, title, text, ok, cancel, danger }) {
    return new Promise((resolve) => {
      const root = $("#modal-root");
      root.innerHTML = `<div class="modal-backdrop"><div class="modal card" role="dialog" aria-modal="true">
        <div class="icon">${icon || "❓"}</div><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}
        <div class="actions"><button class="btn btn-ghost" data-r="0">${esc(cancel || t("cancel"))}</button>
        <button class="btn ${danger ? "btn-danger" : ""}" data-r="1">${esc(ok)}</button></div></div></div>`;
      const close = (v) => { root.innerHTML = ""; resolve(v); };
      root.querySelectorAll("[data-r]").forEach((b) => b.addEventListener("click", () => close(b.dataset.r === "1")));
      root.querySelector(".modal-backdrop").addEventListener("click", (e) => { if (e.target.classList.contains("modal-backdrop")) close(false); });
      root.querySelector('[data-r="1"]').focus();
    });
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
    $("#ui-lang").addEventListener("change", async (e) => { I18N.set(e.target.value); await DB.setSetting("lang", e.target.value); });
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
  function viewHome() {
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
      <h2 data-i18n="chooseCourse" style="margin-bottom:18px"></h2>
      <div class="grid stagger">${cards}</div>`, "home");
  }

  // ---------- Course ----------
  function viewCourse(id) {
    const c = course(id);
    if (!c) return (location.hash = "#/");
    const pct = coursePct(c);
    const rows = c.roadmap.map((title, idx) => {
      const l = c.lessons[idx];
      if (!l) {
        return `<div class="lesson-row soon"><div class="num">${idx + 1}</div><div class="t"><b>${esc(title)}</b></div><span class="badge" data-i18n="comingSoon"></span></div>`;
      }
      const done = isPassed(l.id), open = isUnlocked(c, idx);
      const cls = done ? "done" : open ? "current" : "locked";
      const rec = progress[l.id];
      const badge = done ? `<span class="badge ok">✓ ${rec.bestScore}/10</span>` : open ? `<span class="badge" data-i18n="${rec ? "continue" : "startLesson"}"></span>` : `<span class="badge lock">🔒 <span data-i18n="locked"></span></span>`;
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
      else { row.style.animation = "shake .4s"; setTimeout(() => (row.style.animation = ""), 450); toast("🔒 " + t("lockedHint")); }
    }));
    $("#get-cert").addEventListener("click", () => { if (done) location.hash = `#/cert/${c.id}`; });
  }

  // ---------- Lesson ----------
  async function viewLesson(cid, lid, tab) {
    const c = course(cid);
    const idx = c ? c.lessons.findIndex((l) => l.id === lid) : -1;
    if (idx < 0) return (location.hash = "#/");
    if (!isUnlocked(c, idx)) { toast("🔒 " + t("lockedHint")); return (location.hash = `#/course/${cid}`); }
    const l = c.lessons[idx];
    let rec = getRec(c, l);
    if (!progress[l.id]) { await saveRec(rec); await DB.log("start", { course: c.id, lesson: l.id }); }
    tab = tab || "theory";

    const tasks = l.tasks.map((tk, i) => {
      const shown = rec.solutions.includes(i);
      return `<div class="card task"><h4>🧩 <span data-i18n="task"></span> ${i + 1}</h4>
        <p class="q">${esc(tk.q)}</p>
        <button class="btn btn-ghost btn-sm show-sol ${shown ? "hidden" : ""}" data-i="${i}">👁 <span data-i18n="showSolution"></span></button>
        <div class="solution ${shown ? "open" : ""}" id="sol-${i}"><div>
          <h4 style="margin-top:6px">✅ <span data-i18n="solution"></span></h4>
          ${renderMd("```" + langOf(c.id) + "\n" + tk.solution + "\n```")}
          <div class="method"><b data-i18n="method"></b><br>${esc(tk.method)}</div>
        </div></div></div>`;
    }).join("");

    const quiz = l.quiz.map((q, qi) => `<div class="card quiz-q" data-q="${qi}">
        <div class="qt"><span class="n">${String(qi + 1).padStart(2, "0")}</span><span>${esc(q.q)}</span></div>
        <div class="opts">${q.o.map((o, oi) => `<button class="opt" data-o="${oi}" type="button"><span class="mark">${"ABCD"[oi]}</span><span>${esc(o)}</span></button>`).join("")}</div>
      </div>`).join("");

    const next = c.lessons[idx + 1];
    render(`
      <div class="crumbs"><a href="#/" data-i18n="courses"></a> › <a href="#/course/${c.id}">${esc(c.title)}</a> › <span>${idx + 1}</span></div>
      <h1 class="page-title">${esc(l.title)}</h1>
      <span class="badge" data-i18n="level_${l.level}"></span> ${rec.passed ? `<span class="badge ok">✓ <span data-i18n="completed"></span> · ${rec.bestScore}/10</span>` : ""}
      <div class="tabs" role="tablist">
        <button data-tab="theory">📖 <span data-i18n="theory"></span></button>
        <button data-tab="practice">🧩 <span data-i18n="practice"></span></button>
        <button data-tab="quiz">🎯 <span data-i18n="quiz"></span>${rec.passed ? "" : '<span class="dot"></span>'}</button>
      </div>
      <section data-pane="theory" class="card lesson-body">${renderMd(l.body)}
        <div class="actions"><button class="btn" data-goto="practice">🧩 <span data-i18n="practice"></span> →</button></div></section>
      <section data-pane="practice" class="stagger">${tasks}
        <div class="actions"><button class="btn" data-goto="quiz">🎯 <span data-i18n="quiz"></span> →</button></div></section>
      <section data-pane="quiz">
        <p class="sub">${esc(t("quizIntro", { n: PASS() }))}</p>
        <div id="quiz" class="stagger">${quiz}</div>
        <div id="quiz-result"></div>
        <div class="actions" id="quiz-actions"><button class="btn btn-lg" id="check" data-i18n="checkAnswers"></button></div>
      </section>`, "home");

    const showTab = (name) => {
      app.querySelectorAll("[data-pane]").forEach((p) => p.classList.toggle("hidden", p.dataset.pane !== name));
      app.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
      const pane = app.querySelector(`[data-pane="${name}"]`);
      pane.style.animation = "none"; void pane.offsetWidth; pane.style.animation = "pageIn .45s var(--ease) both";
    };
    showTab(tab);
    app.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
    app.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => { showTab(b.dataset.goto); window.scrollTo({ top: 0, behavior: "smooth" }); }));

    // Solutions: 1st click -> confirmation, 2nd click (confirm) -> reveal.
    app.querySelectorAll(".show-sol").forEach((b) => b.addEventListener("click", async () => {
      const i = +b.dataset.i;
      const ok = await modal({ icon: "🤔", title: t("confirmTitle"), text: t("confirmText"), ok: t("yesShow") });
      if (!ok) return;
      b.classList.add("hidden");
      $("#sol-" + i).classList.add("open");
      rec = getRec(c, l);
      if (!rec.solutions.includes(i)) {
        rec.solutions = [...rec.solutions, i];
        await saveRec(rec);
        await DB.log("solution", { course: c.id, lesson: l.id, task: i + 1 });
      }
    }));

    // Quiz
    const answers = new Array(l.quiz.length).fill(null);
    app.querySelectorAll(".quiz-q").forEach((qEl) => {
      const qi = +qEl.dataset.q;
      qEl.querySelectorAll(".opt").forEach((o) => o.addEventListener("click", () => {
        qEl.querySelectorAll(".opt").forEach((x) => x.classList.remove("sel"));
        o.classList.add("sel"); answers[qi] = +o.dataset.o;
      }));
    });
    $("#check").addEventListener("click", async () => {
      const firstEmpty = answers.findIndex((a) => a === null);
      if (firstEmpty >= 0) {
        toast("⚠️ " + t("answerAll"));
        const el = app.querySelector(`.quiz-q[data-q="${firstEmpty}"]`);
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.style.animation = "shake .4s"; setTimeout(() => (el.style.animation = ""), 450);
        return;
      }
      let score = 0;
      app.querySelectorAll(".quiz-q").forEach((qEl) => {
        const qi = +qEl.dataset.q, right = l.quiz[qi].a;
        qEl.querySelector(".opts").classList.add("locked");
        qEl.querySelectorAll(".opt").forEach((o) => {
          const oi = +o.dataset.o;
          if (oi === right) o.classList.add("right");
          else if (oi === answers[qi]) o.classList.add("wrong");
        });
        if (answers[qi] === right) score++;
      });
      const passed = score >= PASS();
      rec = getRec(c, l);
      const firstPass = passed && !rec.passed;
      rec.attempts = (rec.attempts || 0) + 1;
      rec.bestScore = Math.max(rec.bestScore || 0, score);
      rec.scores = [...(rec.scores || []), score];
      if (passed) { rec.passed = true; rec.passedAt = rec.passedAt || Date.now(); }
      await saveRec(rec);
      await DB.log(passed ? "pass" : "fail", { course: c.id, lesson: l.id, score });

      const res = $("#quiz-result");
      res.innerHTML = `<div class="card quiz-result ${passed ? "ok" : "bad"}">
        <div class="big">${score}/10</div>
        <h2>${esc(passed ? t("passed") : t("failed", { n: PASS() }))}</h2>
        <p class="muted">${esc(t("score", { a: score, b: 10 }))}</p></div>`;
      $("#quiz-actions").innerHTML = `
        <button class="btn btn-ghost" id="retry">↻ ${esc(t("retry"))}</button>
        ${passed && next ? `<a class="btn" href="#/lesson/${c.id}/${next.id}">${esc(t("nextLesson"))} →</a>` : ""}
        ${passed && !next ? `<a class="btn" href="#/course/${c.id}">${esc(t("backToCourse"))}</a>` : ""}
        ${passed && courseDone(c) ? `<a class="btn" href="#/cert/${c.id}">🏆 ${esc(t("getCertificate"))}</a>` : ""}`;
      $("#retry").addEventListener("click", () => viewLesson(cid, lid, "quiz"));
      res.scrollIntoView({ behavior: "smooth", block: "center" });
      if (passed) FX.confetti(firstPass ? 200 : 90);
    });
  }

  function langOf(cid) {
    return { python: "python", html: "html", javascript: "javascript", fastapi: "python", docker: "bash", mysql: "sql", postgresql: "sql" }[cid] || "";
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
        <canvas id="cert-canvas" width="1600" height="1130"></canvas>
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
    const x = cv.getContext("2d"), W = cv.width, H = cv.height;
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
    x.fillStyle = "#2ee88f"; x.font = `700 34px ${F}`; x.fillText("OFFLINE PROGRAMMER", W / 2, 170);
    x.fillStyle = "#e8d28a"; x.font = `800 74px ${F}`; x.fillText(t("certTitle"), W / 2, 280);
    x.fillStyle = "#cfeedd"; x.font = `400 34px ${F}`; x.fillText(t("certThis"), W / 2, 380);
    // name
    x.fillStyle = "#ffffff"; x.font = `800 96px ${F}`;
    x.shadowColor = "rgba(46,232,143,.6)"; x.shadowBlur = 30; x.fillText(cert.name || profile.name, W / 2, 510); x.shadowBlur = 0;
    x.strokeStyle = "rgba(232,210,138,.6)"; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 420, 545); x.lineTo(W / 2 + 420, 545); x.stroke();
    x.fillStyle = "#cfeedd"; x.font = `400 34px ${F}`; x.fillText(t("certCompleted"), W / 2, 620);
    x.fillStyle = c.color; x.font = `800 80px ${F}`; x.fillText(c.title, W / 2, 725);
    x.fillStyle = "#8fbfa6"; x.font = `400 28px ${F}`;
    x.fillText(`${t("lessons")}: ${c.lessons.length} · 100%`, W / 2, 785);
    // footer
    x.font = `400 26px ${F}`; x.fillStyle = "#8fbfa6";
    x.textAlign = "left"; x.fillText(t("certDate"), 160, 930);
    x.fillStyle = "#e6fff2"; x.font = `700 32px ${F}`; x.fillText(fmtDate(cert.date), 160, 975);
    x.textAlign = "right"; x.fillStyle = "#8fbfa6"; x.font = `400 26px ${F}`; x.fillText(t("certId"), W - 160, 930);
    x.fillStyle = "#e6fff2"; x.font = `700 32px Consolas, monospace`; x.fillText(cert.id, W - 160, 975);
    // seal
    x.textAlign = "center";
    const sx = W / 2, sy = 935;
    const sg = x.createRadialGradient(sx, sy, 10, sx, sy, 95);
    sg.addColorStop(0, "#f5e3a3"); sg.addColorStop(1, "#b8932f");
    x.fillStyle = sg; x.beginPath();
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, r = i % 2 ? 88 : 98; x.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
    x.closePath(); x.fill();
    x.fillStyle = "#06281c"; x.font = `900 54px ${F}`; x.fillText("</>", sx, sy + 18);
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
    const counts = {};
    acts.forEach((a) => { const d = new Date(a.ts); d.setHours(0, 0, 0, 0); counts[d.getTime()] = (counts[d.getTime()] || 0) + 1; });
    let heat = "";
    for (let i = 104; i >= 0; i--) {
      const n = counts[today.getTime() - i * DAY] || 0;
      heat += `<span data-l="${n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4}" title="${fmtDate(today.getTime() - i * DAY)}: ${n}"></span>`;
    }
    const icons = { start: "📖", pass: "✅", fail: "🎯", solution: "👁", cert: "🏆", join: "🌱" };
    const actList = acts.slice(0, 30).map((a) => {
      const c = a.data.course && course(a.data.course);
      const l = c && c.lessons.find((x) => x.id === a.data.lesson);
      const what = [c && c.title, l && l.title].filter(Boolean).join(" · ");
      const extra = a.data.score !== undefined ? ` — ${a.data.score}/10` : a.data.task ? ` — #${a.data.task}` : "";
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
        <div class="card stat"><div class="v" data-count="${sols}">0</div><div class="k" data-i18n="solutionsViewed"></div></div>
        <div class="card stat"><div class="v" data-count="${certs.length}">0</div><div class="k" data-i18n="certificates"></div></div>
      </div>
      <div class="two-col">
        <div class="card"><h3 data-i18n="coursesProgress"></h3>${cp}
          <div class="heat">${heat}</div>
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
      </div>`, "settings");

    $("#save-name").addEventListener("click", async () => {
      const v = $("#nm").value.trim(); if (!v) return;
      profile.name = v; await DB.saveProfile(profile); toast("✓ " + t("saved"));
    });
    app.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", async () => {
      I18N.set(b.dataset.lang); await DB.setSetting("lang", b.dataset.lang); viewSettings();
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
      else { st.innerHTML = `${esc(t("updateAvailable"))}: <b>${esc(r.version)}</b> <button class="btn btn-sm" id="do-upd">${esc(t("updateNow"))}</button>`; $("#do-upd").onclick = () => Updater.apply(); }
    });
    $("#install").addEventListener("click", async () => {
      if (!installPrompt) return;
      installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $("#install-card").classList.add("hidden");
    });
    $("#reset").addEventListener("click", async () => {
      const ok = await modal({ icon: "⚠️", title: t("resetProgress"), text: t("resetConfirm"), ok: t("resetProgress"), danger: true });
      if (!ok) return;
      const lang = I18N.lang;
      await DB.resetAll(); await DB.setSetting("lang", lang);
      profile = null; progress = {}; location.hash = "#/"; route();
    });
  }

  // ---------- Router ----------
  async function route() {
    if (!profile) return viewWelcome();
    $("#topbar").classList.remove("hidden");
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    $("#modal-root").innerHTML = "";
    switch (parts[0]) {
      case "course": return viewCourse(parts[1]);
      case "lesson": return viewLesson(parts[1], parts[2]);
      case "cert": return viewCert(parts[1]);
      case "profile": return viewProfile();
      case "settings": return viewSettings();
      default: return viewHome();
    }
  }

  function netStatus() {
    const el = $("#net-status");
    el.classList.toggle("off", !navigator.onLine);
    el.title = navigator.onLine ? t("online") : t("offline");
  }

  async function init() {
    FX.initBackground(); FX.initGlow(); FX.initRipple();
    await DB.open();
    I18N.set(await DB.getSetting("lang", I18N.detect()));
    profile = await DB.getProfile();
    await loadProgress();
    addEventListener("hashchange", route);
    addEventListener("online", netStatus); addEventListener("offline", netStatus); netStatus();
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; const card = $("#install-card"); card && card.classList.remove("hidden"); });
    await route();
    await Updater.registerSW();
    if (profile) setTimeout(() => Updater.auto(), 1500);
  }

  window.App = { toast };
  init();
})();
