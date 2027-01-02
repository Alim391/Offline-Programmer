// Main-thread side of the code runner: timeouts, test checking, HTML checks.
(function () {
  let worker = null, seq = 0;
  const pending = new Map();
  const TIMEOUT = 8000;

  function spawn() {
    worker = new Worker("js/runner-worker.js");
    worker.onmessage = (e) => {
      const p = pending.get(e.data.id);
      if (p) { clearTimeout(p.timer); pending.delete(e.data.id); p.resolve(e.data); }
    };
  }

  function run(lang, code, input, setup, timeout) {
    if (!worker) spawn();
    return new Promise((resolve) => {
      const id = ++seq;
      const timer = setTimeout(() => {
        // Infinite loop or very slow code: kill the worker and start a fresh one.
        pending.delete(id);
        worker.terminate(); worker = null;
        pending.forEach((p) => p.resolve({ ok: false, stdout: "", error: "Timeout" }));
        pending.clear();
        resolve({ ok: false, stdout: "", error: "TimeoutError: выполнение заняло больше " + (timeout || TIMEOUT) / 1000 + " с (возможно, бесконечный цикл)" });
      }, timeout || TIMEOUT);
      pending.set(id, { resolve, timer });
      worker.postMessage({ id, lang, code, input, setup });
    });
  }

  const norm = (s) => String(s ?? "").replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").replace(/\n+$/, "");

  function checkHTML(code, tests) {
    return new Promise((resolve) => {
      const f = document.createElement("iframe");
      f.setAttribute("sandbox", "allow-same-origin");
      f.style.cssText = "position:absolute;width:800px;height:600px;left:-9999px;top:0;";
      f.srcdoc = code;
      f.onload = () => {
        const doc = f.contentDocument;
        const results = tests.map((t) => {
          let pass = false, error = "";
          try { pass = !!new Function("doc", "return (" + t.check + ");")(doc); } catch (e) { error = e.message; }
          return { pass, label: t.label || t.check, error };
        });
        f.remove();
        resolve(results);
      };
      document.body.appendChild(f);
    });
  }

  // C++, C# and Go: the compilers of the code editor page. One worker stays loaded, so only the first check is slow.
  const COMPILED = ["cpp", "csharp", "go"];
  const LOAD_TIMEOUT = 180000, CASE_TIMEOUT = 15000;
  let engine = null, chain = Promise.resolve();
  function runCompiled(lang, code, inputs, onStatus) {
    const job = () => new Promise((resolve) => {
      if (!engine) engine = new Worker("js/workspace-worker.js");
      const w = engine, results = [];
      let timer = 0, compiling = true;
      const done = (rest, kill) => {
        clearTimeout(timer); w.onmessage = w.onerror = null;
        if (kill) { w.terminate(); if (engine === w) engine = null; }
        while (rest && results.length < inputs.length) { results.push(rest); if (rest.stop) break; }
        resolve(results);
      };
      const wait = (ms) => { clearTimeout(timer); timer = setTimeout(() => done({ ok: false, stdout: "", stop: true, error: compiling ? I18N.t("wsTooLong") : "TimeoutError: " + I18N.t("wsTooLong") }, true), ms); };
      w.onmessage = ({ data: m }) => {
        if (m.type === "status") { if (onStatus) onStatus(I18N.t(m.key)); wait(LOAD_TIMEOUT); }
        else if (m.type === "ready") { compiling = false; if (onStatus) onStatus(I18N.t("wsRunning")); wait(CASE_TIMEOUT); }
        else if (m.type === "failed") done({ ok: false, stdout: "", stop: true, error: m.error }, m.broken);
        else if (m.type === "case") {
          results.push({ ok: m.ok, stdout: m.stdout, error: [m.key && I18N.t(m.key), m.error].filter(Boolean).join("\n") });
          if (results.length === inputs.length) done(null, false); else wait(CASE_TIMEOUT);
        }
      };
      w.onerror = (e) => done({ ok: false, stdout: "", stop: true, error: e.message || "Error" }, true);
      wait(LOAD_TIMEOUT);
      w.postMessage({ type: "check", lang, code, inputs });
    });
    return (chain = chain.then(job, job));
  }

  // Returns [{ pass, input, expected, actual, error, label }]
  async function check(task, lang, code, onStatus) {
    const tests = task.tests || [];
    if (lang === "html") return checkHTML(code, tests);
    if (TextCheck.langs.includes(lang)) return TextCheck.check(lang, code, tests);
    if (COMPILED.includes(lang)) {
      const rs = await runCompiled(lang, code, tests.map((t) => t.input || ""), onStatus);
      return rs.map((r, i) => ({ pass: r.ok && norm(r.stdout) === norm(tests[i].expected), input: tests[i].input || "", setup: "", expected: norm(tests[i].expected), actual: norm(r.stdout), error: r.error || "" }));
    }
    const results = [];
    for (const t of tests) {
      const r = await run(lang, code, t.input || "", t.setup || "", t.timeout);
      const actual = norm(r.stdout);
      const pass = r.ok && actual === norm(t.expected);
      results.push({ pass, input: t.input || "", setup: t.setup || "", expected: norm(t.expected), actual, error: r.error || "" });
      if (r.error && r.error.startsWith("TimeoutError")) break;
    }
    return results;
  }

  const supported = (lang) => ["python", "javascript", "sql", "html", ...COMPILED, ...TextCheck.langs].includes(lang);
  // Tasks checked by a list of requirements instead of input/output examples.
  const byRules = (lang) => lang === "html" || TextCheck.langs.includes(lang);
  const warmup = () => run("warmup", "", "", "", 60000);

  window.Runner = { run, runCompiled, check, supported, byRules, warmup };
})();
