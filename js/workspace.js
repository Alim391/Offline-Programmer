// "Code editor" page: files, tabs, a language picker, a terminal and a page preview. Works offline.
// Programs run in js/workspace-worker.js. Files are stored in the local database, setting "workspace".
(function () {
  const t = (...a) => I18N.t(...a);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const LANGS = {
    python: { name: "Python", icon: "🐍", ext: ["py"], file: "main.py", mode: "python", unit: 4, cmd: "python",
      hello: () => `name = input("${t("wsAskName")} ")\nprint(f"${t("wsHi")}, {name}!")\n\nfor i in range(1, 4):\n    print(i, i ** 2)\n` },
    javascript: { name: "JavaScript", icon: "🟨", ext: ["js", "mjs"], file: "main.js", mode: "javascript", unit: 2, cmd: "node",
      hello: () => `const name = prompt("${t("wsAskName")}");\nconsole.log(\`${t("wsHi")}, \${name}!\`);\n\nfor (let i = 1; i <= 3; i++) {\n  console.log(i, i ** 2);\n}\n` },
    typescript: { name: "TypeScript", icon: "🔷", ext: ["ts"], file: "main.ts", mode: "text/typescript", unit: 2, cmd: "ts-node",
      hello: () => `function square(n: number): number {\n  return n ** 2;\n}\n\nconst name: string = prompt("${t("wsAskName")}") ?? "";\nconsole.log(\`${t("wsHi")}, \${name}!\`);\n\nfor (const i of [1, 2, 3]) {\n  console.log(i, square(i));\n}\n` },
    html: { name: "HTML / CSS", icon: "🌐", ext: ["html", "htm", "css"], file: "index.html", mode: "htmlmixed", unit: 2, cmd: "open",
      hello: () => `<!DOCTYPE html>\n<html>\n<head>\n  <meta charset="utf-8">\n  <style>\n    body { font-family: sans-serif; text-align: center; padding: 40px; }\n    button { padding: 12px 24px; font-size: 18px; }\n  </style>\n</head>\n<body>\n  <h1>${t("wsHi")}!</h1>\n  <button id="b">0</button>\n  <script>\n    let n = 0;\n    b.onclick = () => { b.textContent = ++n; console.log(n); };\n  </script>\n</body>\n</html>\n` },
    sql: { name: "SQL", icon: "🗄️", ext: ["sql"], file: "main.sql", mode: "text/x-sqlite", unit: 4, cmd: "sqlite3",
      hello: () => `-- SQLite\nCREATE TABLE users (\n    id INTEGER PRIMARY KEY,\n    name TEXT NOT NULL,\n    age INTEGER\n);\n\nINSERT INTO users (name, age) VALUES\n    ('Anna', 25),\n    ('Karim', 31),\n    ('Maria', 19);\n\nSELECT name, age FROM users WHERE age > 20 ORDER BY age;\n` },
    cpp: { name: "C++", icon: "⚙️", ext: ["cpp", "cc", "cxx", "h", "hpp"], file: "main.cpp", mode: "text/x-c++src", unit: 4, cmd: "g++",
      hello: () => `#include <iostream>\n#include <string>\n\nint main() {\n    std::string name;\n    std::cout << "${t("wsAskName")} ";\n    std::getline(std::cin, name);\n    std::cout << "${t("wsHi")}, " << name << "!\\n";\n\n    for (int i = 1; i <= 3; i++) {\n        std::cout << i << " " << i * i << "\\n";\n    }\n}\n` },
    csharp: { name: "C#", icon: "🟪", ext: ["cs"], file: "Program.cs", mode: "text/x-csharp", unit: 4, cmd: "dotnet",
      hello: () => `Console.Write("${t("wsAskName")} ");\nstring? name = Console.ReadLine();\nConsole.WriteLine($"${t("wsHi")}, {name}!");\n\nfor (int i = 1; i <= 3; i++)\n{\n    Console.WriteLine($"{i} {i * i}");\n}\n` },
    go: { name: "Go", icon: "🐹", ext: ["go"], file: "main.go", mode: "text/x-go", unit: 4, tabs: true, cmd: "go",
      hello: () => `package main\n\nimport (\n\t"bufio"\n\t"fmt"\n\t"os"\n)\n\nfunc main() {\n\tfmt.Print("${t("wsAskName")} ")\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tfmt.Printf("${t("wsHi")}, %s!\\n", in.Text())\n\n\tfor i := 1; i <= 3; i++ {\n\t\tfmt.Println(i, i*i)\n\t}\n}\n` }
  };
  const extOf = (n) => (n.match(/\.([^.]+)$/) || ["", ""])[1].toLowerCase();
  const langOf = (n) => Object.keys(LANGS).find((k) => LANGS[k].ext.includes(extOf(n))) || null;
  const iconOf = (n) => (langOf(n) ? LANGS[langOf(n)].icon : "📄");
  const modeOf = (n) => (extOf(n) === "css" ? "css" : extOf(n) === "json" ? "application/json" : langOf(n) ? LANGS[langOf(n)].mode : "text/plain");

  // state = { files: [{ name, text }], open: [names], active: name }
  let state = null, docs = {}, root = null, cm = null, saveTimer = 0;
  const file = (n) => state.files.find((f) => f.name === n);
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500); };
  const saveNow = () => { clearTimeout(saveTimer); return state ? DB.setSetting("workspace", state) : null; };
  const $ = (s) => root.querySelector(s);

  // ---------- Files ----------
  const freeName = (name) => { if (!file(name)) return name; const e = extOf(name), b = name.slice(0, -e.length - 1); let i = 2; while (file(`${b}${i}.${e}`)) i++; return `${b}${i}.${e}`; };
  function addFile(name, text) { name = freeName(name); state.files.push({ name, text }); openFile(name); return name; }
  function openFile(name) {
    if (!file(name)) return;
    if (!state.open.includes(name)) state.open.push(name);
    state.active = name; drawFiles(); showDoc(); save();
  }
  function closeTab(name) {
    const i = state.open.indexOf(name); state.open.splice(i, 1);
    if (state.active === name) state.active = state.open[Math.min(i, state.open.length - 1)] || null;
    drawFiles(); showDoc(); save();
  }
  function pickLang(lang) {
    const mine = state.files.filter((f) => langOf(f.name) === lang);
    const last = [...state.open].reverse().find((n) => langOf(n) === lang);
    if (mine.length) openFile(last || mine[0].name); else addFile(LANGS[lang].file, LANGS[lang].hello());
    cm.focus();
  }
  async function removeFile(name) {
    if (!(await App.modal({ icon: "🗑️", title: t("wsDeleteQ", { name }), text: t("wsDeleteText"), ok: t("wsDelete"), danger: true }))) return;
    state.files = state.files.filter((f) => f.name !== name); delete docs[name];
    if (state.open.includes(name)) closeTab(name); else { drawFiles(); save(); }
  }
  function rename(name) {
    const row = [...root.querySelectorAll(".ws-file")].find((r) => r.dataset.name === name); if (!row) return;
    row.innerHTML = `<input class="ws-rename" maxlength="60" spellcheck="false" value="${esc(name)}" aria-label="${esc(t("wsFileName"))}">`;
    const inp = row.firstChild; inp.focus(); inp.setSelectionRange(0, name.length - extOf(name).length - 1);
    let done = false;
    const end = (ok) => {
      if (done) return; done = true;
      const to = inp.value.trim();
      if (ok && to && to !== name) {
        if (!/^[\p{L}\p{N}_][\p{L}\p{N}_. -]*\.[A-Za-z0-9]+$/u.test(to)) App.toast(t("wsBadName"));
        else if (file(to)) App.toast(t("wsNameTaken"));
        else {
          file(name).text = docs[name] ? docs[name].getValue() : file(name).text;
          file(name).name = to; delete docs[name];
          state.open = state.open.map((n) => (n === name ? to : n)); if (state.active === name) state.active = to;
          save();
        }
      }
      drawFiles(); showDoc(); cm.focus();
    };
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") end(true); else if (e.key === "Escape") end(false); });
    inp.addEventListener("blur", () => end(true));
  }

  function drawFiles() {
    $(".ws-list").innerHTML = state.files.map((f) => `<div class="ws-file ${f.name === state.active ? "active" : ""}" data-name="${esc(f.name)}">
      <button class="nm" type="button">${iconOf(f.name)} <span>${esc(f.name)}</span></button>
      <button class="act" data-act="ren" type="button" title="${esc(t("wsRename"))}" aria-label="${esc(t("wsRename"))}">✎</button>
      <button class="act" data-act="del" type="button" title="${esc(t("wsDelete"))}" aria-label="${esc(t("wsDelete"))}">✕</button></div>`).join("");
    $(".ws-tabs").innerHTML = state.open.map((n) => `<div class="ws-tab ${n === state.active ? "active" : ""}" data-name="${esc(n)}"><button class="nm" type="button">${iconOf(n)} ${esc(n)}</button><button class="act" type="button" aria-label="✕">✕</button></div>`).join("");
    const on = $(".ws-tab.active"); on && on.scrollIntoView({ block: "nearest", inline: "nearest" });
    const lang = state.active && langOf(state.active);
    root.querySelectorAll(".ws-lang").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  }
  function showDoc() {
    const n = state.active, none = !n;
    $(".ws-empty").classList.toggle("hidden", !none); $(".ws-cm").classList.toggle("hidden", none);
    if (none) return;
    if (!docs[n]) docs[n] = CodeMirror.Doc(file(n).text, modeOf(n));
    if (cm.getDoc() !== docs[n]) cm.swapDoc(docs[n]);
    const l = LANGS[langOf(n)] || { unit: 4 };
    cm.setOption("indentUnit", l.unit); cm.setOption("tabSize", l.unit); cm.setOption("indentWithTabs", !!l.tabs);
    cm.refresh(); drawPos();
  }
  function drawPos() { const c = cm.getCursor(); $(".ws-pos").textContent = `${c.line + 1}:${c.ch + 1}`; }

  // ---------- Terminal ----------
  const RING = 1 << 20, HEAD = 16, INPUT = 65536;
  let worker = null, running = null, sab = null, ctl = null, drainTimer = 0, rpos = 0;
  let lines = [], waiting = false, history = [], hpos = 0, size = 0, color = "";
  const decoders = {};

  function put(text, cls) {
    const out = $(".ws-out"), end = $(".ws-term").scrollHeight - $(".ws-term").scrollTop - $(".ws-term").clientHeight < 60;
    if (text.length > 100000) text = text.slice(-100000); // an endless loop prints faster than anyone can read
    for (const part of text.replace(/\r\n/g, "\n").split(/(\x1b\[[0-9;?]*[A-Za-z]|\r)/)) {
      if (!part) continue;
      if (part === "\r") { eraseLine(out); continue; }
      const m = part.match(/^\x1b\[([0-9;?]*)([A-Za-z])$/);
      if (m) {
        if (m[2] === "m") for (const c of (m[1] || "0").split(";").map(Number)) { if (c === 0 || c === 39) color = ""; else if ((c >= 30 && c <= 37) || (c >= 90 && c <= 97)) color = "a" + (c % 10); }
        else if (m[2] === "J") { out.textContent = ""; size = 0; }
        continue;
      }
      const s = document.createElement("span"); s.className = [cls, color].filter(Boolean).join(" "); s.textContent = part; out.append(s); size += part.length;
    }
    while (size > 400000 && out.firstChild !== out.lastChild) { size -= out.firstChild.textContent.length; out.firstChild.remove(); }
    if (end) toEnd();
  }
  function eraseLine(out) {
    for (let n = out.lastChild; n;) {
      const i = n.textContent.lastIndexOf("\n"); if (i >= 0 || n.nodeName !== "SPAN") { if (i >= 0) n.textContent = n.textContent.slice(0, i + 1); return; }
      const p = n.previousSibling; n.remove(); n = p;
    }
  }
  const toEnd = () => { const el = $(".ws-term"); el.scrollTop = el.scrollHeight; };
  const note = (text, cls = "dim") => { const o = $(".ws-out"); const last = o.textContent.slice(-1); put((last && last !== "\n" ? "\n" : "") + text + "\n", cls); };
  function table({ cols, rows, total }) {
    const d = document.createElement("div"); d.className = "ws-table";
    d.innerHTML = `<table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>` +
      (total === undefined ? "" : `<small>${esc(t("wsRows", { n: total }))}</small>`);
    $(".ws-out").append(d); toEnd();
  }

  function drain() {
    if (!ctl || !root) return;
    const ring = new Uint8Array(sab, HEAD + INPUT), n = ring.length, w = Atomics.load(ctl, 2);
    let fd = 0, text = "";
    while (rpos !== w) {
      const at = (i) => ring[(rpos + i) % n], f = at(0), len = at(1) | (at(2) << 8) | (at(3) << 16) | (at(4) << 24);
      const from = (rpos + 5) % n, b = new Uint8Array(len), first = Math.min(len, n - from);
      b.set(ring.subarray(from, from + first)); b.set(ring.subarray(0, len - first), first);
      if (f !== fd && text) { put(text, fd === 2 ? "err" : ""); text = ""; }
      fd = f; text += (decoders[f] = decoders[f] || new TextDecoder()).decode(b, { stream: true });
      rpos = (from + len) % n;
    }
    if (text) put(text, fd === 2 ? "err" : "");
    Atomics.store(ctl, 3, rpos); Atomics.notify(ctl, 3);
  }

  function spawn() {
    worker = new Worker("js/workspace-worker.js");
    worker.onmessage = ({ data: m }) => {
      if (!running) return;
      drain();
      if (m.type === "status") setStatus(t(m.key));
      else if (m.type === "out") put(m.text, m.fd === 2 ? "err" : "");
      else if (m.type === "input") { waiting = true; feed(); }
      else if (m.type === "noinput") note(t("wsNoInput"), "err");
      else if (m.type === "table") table(m);
      else if (m.type === "changed") note(t("wsChanged", { n: m.n }));
      else if (m.type === "exit") {
        if (m.key) note(t(m.key), "err"); if (m.error) note(m.error, "err");
        if (m.broken || m.key) kill();
        finish(m.code ? t("wsCode", { n: m.code }) : t("wsDone"));
      }
    };
    worker.onerror = (e) => { if (!running) return; drain(); note(e.message || "Error", "err"); kill(); finish(t("wsCode", { n: 1 })); };
  }
  const kill = () => { if (worker) { worker.terminate(); worker = null; } };
  function setStatus(s) { if (root) $(".ws-status").textContent = s; if (running && s === t("wsRunning")) running.start = performance.now(); }
  function setRunning(on) {
    if (!root) return;
    root.classList.toggle("running", on); $(".ws-run").classList.toggle("hidden", on); $(".ws-stop").classList.toggle("hidden", !on);
    $(".ws-prompt").classList.toggle("hidden", on);
  }
  function finish(text) {
    const s = ((performance.now() - running.start) / 1000).toFixed(2);
    running = null; waiting = false; lines = []; clearInterval(drainTimer); color = "";
    if (root) { note(`${text} · ${s} ${t("wsSec")}`); $(".ws-status").textContent = ""; }
    setRunning(false);
  }
  function stop() { if (!running) return; drain(); kill(); finish(t("wsStopped")); }
  // Hands the next typed line to the waiting program.
  function feed() {
    if (root && waiting && !lines.length) { $(".ws-in").focus({ preventScroll: true }); toEnd(); return; }
    if (!waiting || !lines.length) return;
    const l = lines.shift(); waiting = false;
    if (l === null) Atomics.store(ctl, 1, 0);
    else { const b = new TextEncoder().encode(l + "\n").subarray(0, INPUT); new Uint8Array(sab, HEAD, INPUT).set(b); Atomics.store(ctl, 1, b.length); }
    Atomics.store(ctl, 0, l === null ? 2 : 1); Atomics.notify(ctl, 0);
  }

  function run(name) {
    name = name || state.active; if (!name || running) return;
    saveNow();
    const lang = langOf(name);
    if (!lang) { showPanel("term"); note(t("wsNoRun", { name }), "err"); return; }
    put(`$ ${LANGS[lang].cmd} ${name}\n`, "cmd");
    if (lang === "html") return preview(name);
    showPanel("term");
    if (!worker) spawn();
    sab = self.crossOriginIsolated ? new SharedArrayBuffer(HEAD + INPUT + RING) : null; ctl = sab && new Int32Array(sab, 0, 4); rpos = 0;
    for (const k in decoders) delete decoders[k];
    running = { start: performance.now() }; waiting = false; lines = []; color = "";
    setRunning(true); setStatus(t("wsRunning"));
    drainTimer = setInterval(drain, 30);
    worker.postMessage({ type: "run", lang, main: name, files: Object.fromEntries(state.files.map((f) => [f.name, f.text])), sab });
    remember(lang);
  }

  // The activity list gets one line per language until the app is opened again, not one per run.
  const logged = new Set();
  function remember(lang) { if (!logged.has(lang)) { logged.add(lang); DB.log("code", { lang: LANGS[lang].name }); } }

  // ---------- Page preview ----------
  function preview(name) {
    if (extOf(name) === "css") {
      const pages = state.files.filter((f) => /^html?$/.test(extOf(f.name)));
      const page = pages.find((f) => f.text.includes(name)) || pages[0];
      if (!page) return note(t("wsNoRun", { name }), "err");
      name = page.name;
    }
    const local = (u) => file(u.replace(/^\.\//, ""));
    const html = file(name).text
      .replace(/<link\b[^>]*\bhref=["']?([^"'\s>]+)["']?[^>]*>/gi, (m, u) => (/stylesheet/i.test(m) && local(u) ? `<style>${local(u).text}</style>` : m))
      .replace(/<script\b([^>]*)\bsrc=["']?([^"'\s>]+)["']?([^>]*)><\/script>/gi, (m, a, u, b) => {
        if (!local(u)) return m;
        const code = local(u).text.replace(/<\/script/gi, "<\\/script"), module = /module/i.test(a + b);
        // "defer" has no effect on inline code, so such a script starts when the page is ready.
        return module ? `<script type="module">${code}</script>` : /\bdefer\b/i.test(a + b) ? `<script type="module">(0,eval)(${JSON.stringify(local(u).text).replace(/</g, "\\u003c")})</script>` : `<script>${code}</script>`;
      });
    const hook = `<script>(()=>{const s=(c,a)=>parent.postMessage({op:"console",c,s:a.map(v=>{try{return typeof v==="string"?v:v instanceof Error?v.name+": "+v.message:v instanceof Element?v.outerHTML.slice(0,300):typeof v==="object"&&v?JSON.stringify(v):String(v)}catch(_){return String(v)}}).join(" ")},"*");for(const k of["log","info","debug","warn","error"]){const o=console[k];console[k]=(...a)=>{o.apply(console,a);s(k==="warn"||k==="error"?"err":"",a)}}addEventListener("error",e=>s("err",[e.message]));addEventListener("unhandledrejection",e=>s("err",["Uncaught (in promise) "+e.reason]));document.currentScript.remove()})()</script>`;
    const doctype = (html.match(/^\s*<!doctype[^>]*>/i) || [""])[0];
    const f = document.createElement("iframe");
    f.className = "ws-page"; f.title = name; f.setAttribute("sandbox", "allow-scripts allow-modals allow-forms allow-popups");
    f.srcdoc = doctype + hook + html.slice(doctype.length);
    $(".ws-preview").replaceChildren(f); showPanel("page");
    remember("html");
  }
  addEventListener("message", (e) => {
    const f = root && $(".ws-page");
    if (f && e.source === f.contentWindow && e.data && e.data.op === "console") put(String(e.data.s).slice(0, 20000) + "\n", e.data.c === "err" ? "err" : "");
  });
  function showPanel(p) {
    root.querySelectorAll(".ws-ptab").forEach((b) => { b.setAttribute("aria-selected", String(b.dataset.p === p)); if (b.dataset.p === "page" && p === "page") b.classList.remove("hidden"); });
    $(".ws-preview").classList.toggle("hidden", p !== "page"); $(".ws-term").classList.toggle("hidden", p !== "term");
    if (p === "term") toEnd();
  }

  // ---------- Commands typed when nothing runs ----------
  function command(s) {
    put(`$ ${s}\n`, "cmd");
    const [c, ...a] = s.trim().split(/\s+/); if (!c) return;
    if (c === "clear" || c === "cls") return clear();
    if (c === "ls" || c === "dir") return put(state.files.map((f) => f.name).join("\n") + "\n");
    if (c === "cat" || c === "type") { const f = file(a[0]); return f ? put((docs[f.name] ? docs[f.name].getValue() : f.text).replace(/\n?$/, "\n")) : note(t("wsNoFile", { name: a[0] || "" }), "err"); }
    if (c === "help") return put(t("wsHelp") + "\n  " + Object.values(LANGS).map((l) => `${l.cmd}${l.cmd === "go" || l.cmd === "dotnet" ? " run" : ""} ${l.file}`).join("\n  ") + "\n  ls, cat, clear\n", "dim");
    const lang = Object.keys(LANGS).find((k) => LANGS[k].cmd === c) || { python3: "python", py: "python", "clang++": "cpp", tsx: "typescript" }[c];
    if (!lang && c !== "run") return note(t("wsNoCmd", { name: c }), "err");
    const want = a.filter((x) => x !== "run")[0];
    const f = want ? file(want) : (lang && langOf(state.active || "") !== lang ? state.files.find((x) => langOf(x.name) === lang) : file(state.active));
    if (!f) return note(t("wsNoFile", { name: want || "" }), "err");
    $(".ws-out").lastChild.remove(); run(f.name);
  }
  const clear = () => { $(".ws-out").textContent = ""; size = 0; };

  function onKey(e) {
    const inp = e.target;
    if (e.key === "Enter") {
      const v = inp.value; inp.value = "";
      if (v.trim()) { history.push(v); } hpos = history.length;
      if (running) { put(v + "\n", "in"); lines.push(v); feed(); } else command(v);
      toEnd();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault(); hpos = Math.max(0, Math.min(history.length, hpos + (e.key === "ArrowUp" ? -1 : 1))); inp.value = history[hpos] || "";
    } else if (e.ctrlKey && e.key.toLowerCase() === "d" && running) { e.preventDefault(); lines.push(null); feed(); }
    else if (e.ctrlKey && e.key.toLowerCase() === "c" && running && inp.selectionStart === inp.selectionEnd && !String(getSelection())) { e.preventDefault(); stop(); }
  }

  // ---------- Page ----------
  const shell = () => `<div class="ws" dir="ltr">
    <div class="ws-bar">
      <div class="ws-langs" role="group" aria-label="${esc(t("wsChooseLang"))}">${Object.entries(LANGS).map(([k, l]) => `<button class="ws-lang" data-lang="${k}" type="button" aria-pressed="false">${l.icon} ${esc(l.name)}</button>`).join("")}</div>
      <button class="btn btn-sm ws-run" type="button" title="Ctrl+Enter">▶ <span data-i18n="wsRun"></span></button>
      <button class="btn btn-sm btn-danger ws-stop hidden" type="button">■ <span data-i18n="wsStop"></span></button>
    </div>
    <div class="ws-body">
      <aside class="ws-side"><div class="ws-head"><span data-i18n="wsFiles"></span><button class="ws-new" type="button" title="${esc(t("wsNewFile"))}" aria-label="${esc(t("wsNewFile"))}">＋</button></div><div class="ws-list"></div></aside>
      <section class="ws-main">
        <div class="ws-tabs"></div>
        <div class="ws-cm"></div><div class="ws-empty hidden" data-i18n="wsChooseLang"></div>
        <div class="ws-split" role="separator" aria-orientation="horizontal"></div>
        <div class="ws-panel">
          <div class="ws-phead"><button class="ws-ptab" data-p="term" aria-selected="true" type="button" data-i18n="wsTerminal"></button><button class="ws-ptab hidden" data-p="page" aria-selected="false" type="button" data-i18n="wsPage"></button>
            <span class="ws-status" role="status"></span><span class="ws-pos"></span><button class="ws-clear" type="button" data-i18n="wsClear"></button></div>
          <div class="ws-term"><span class="ws-out"></span><span class="ws-line"><span class="ws-prompt cmd">$ </span><input class="ws-in" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${esc(t("wsTerminal"))}"></span></div>
          <div class="ws-preview hidden"></div>
        </div>
      </section>
    </div></div>`;

  async function open(render) {
    // Typing into a running program needs an isolated page. The service worker adds the headers
    // for it, but not to the very first load of a website: load once more.
    if (!self.crossOriginIsolated && navigator.serviceWorker && navigator.serviceWorker.controller && !sessionStorage.getItem("op-isolate")) {
      sessionStorage.setItem("op-isolate", "1"); location.reload(); return;
    }
    if (!state) state = (await DB.getSetting("workspace", null)) || { files: [{ name: "main.py", text: LANGS.python.hello() }], open: ["main.py"], active: "main.py" };
    leave();
    render(shell(), "code");
    document.body.classList.add("ws-mode");
    root = document.querySelector(".ws");
    cm = Editor.create($(".ws-cm"), "python", "");
    cm.setOption("viewportMargin", 10);
    cm.setOption("extraKeys", { ...cm.getOption("extraKeys"), "Ctrl-Enter": () => run(), "Cmd-Enter": () => run(), "Ctrl-S": () => saveNow(), "Cmd-S": () => saveNow(),
      Tab: (ed) => { if (ed.somethingSelected()) ed.indentSelection("add"); else ed.replaceSelection(ed.getOption("indentWithTabs") ? "\t" : " ".repeat(ed.getOption("indentUnit")), "end"); } });
    docs = {};
    cm.on("change", () => { const f = state.active && file(state.active); if (f && cm.getDoc() === docs[f.name]) { f.text = cm.getValue(); save(); } });
    cm.on("cursorActivity", drawPos);
    drawFiles(); showDoc();

    root.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const row = b.closest("[data-name]");
      if (b.classList.contains("ws-lang")) pickLang(b.dataset.lang);
      else if (b.classList.contains("ws-run")) run();
      else if (b.classList.contains("ws-stop")) stop();
      else if (b.classList.contains("ws-clear")) clear();
      else if (b.classList.contains("ws-ptab")) showPanel(b.dataset.p);
      else if (b.classList.contains("ws-new")) { const l = langOf(state.active || "") || "python"; rename(addFile(LANGS[l].file, "")); }
      else if (row && b.classList.contains("nm")) openFile(row.dataset.name);
      else if (row && row.classList.contains("ws-tab")) closeTab(row.dataset.name);
      else if (row && b.dataset.act === "ren") rename(row.dataset.name);
      else if (row && b.dataset.act === "del") removeFile(row.dataset.name);
    });
    $(".ws-list").addEventListener("dblclick", (e) => { const r = e.target.closest(".ws-file"); if (r && e.target.closest(".nm")) rename(r.dataset.name); });
    $(".ws-in").addEventListener("keydown", onKey);
    $(".ws-in").addEventListener("paste", (e) => {
      const p = e.clipboardData.getData("text"); if (!running || !/\n/.test(p)) return;
      e.preventDefault(); const l = ($(".ws-in").value + p).replace(/\r/g, "").split("\n"); $(".ws-in").value = l.pop(); l.forEach((x) => { put(x + "\n", "in"); lines.push(x); }); feed();
    });
    $(".ws-term").addEventListener("click", () => { if (!String(getSelection())) $(".ws-in").focus({ preventScroll: true }); });
    $(".ws-split").addEventListener("pointerdown", (e) => {
      const panel = $(".ws-panel"), h = panel.offsetHeight, y = e.clientY, s = e.currentTarget; s.setPointerCapture(e.pointerId); root.classList.add("drag");
      s.onpointermove = (m) => { panel.style.height = Math.max(90, Math.min($(".ws-main").offsetHeight - 160, h + y - m.clientY)) + "px"; cm.refresh(); };
      s.onpointerup = s.onpointercancel = () => { s.onpointermove = null; root.classList.remove("drag"); };
    });
    note(t("wsWelcome"));
  }
  function leave() {
    if (!root) return;
    if (running) { kill(); clearInterval(drainTimer); running = null; waiting = false; lines = []; }
    saveNow(); root = null; cm = null; size = 0; document.body.classList.remove("ws-mode");
  }
  addEventListener("pagehide", () => saveNow());

  window.Workspace = { open, leave, forget: () => { leave(); clearTimeout(saveTimer); state = null; } };
})();
