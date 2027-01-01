// Runs user code off the main thread, fully offline.
// Message in:  { id, lang: "python"|"javascript"|"sql", code, input, setup }
// Message out: { id, ok, stdout, error }
let pyodide = null;
let SQL = null;

async function getPython() {
  if (pyodide) return pyodide;
  importScripts("../vendor/pyodide/pyodide.js");
  pyodide = await loadPyodide({ indexURL: new URL("../vendor/pyodide/", self.location).href });
  return pyodide;
}

async function getSQL() {
  if (SQL) return SQL;
  importScripts("../vendor/sqljs/sql-wasm.js");
  SQL = await initSqlJs({ locateFile: (f) => new URL("../vendor/sqljs/" + f, self.location).href });
  return SQL;
}

// Pyodide cannot block on an event loop, so asyncio.run() fails ("stack switching not supported").
// Code runs with top-level await allowed, so top-level asyncio.run(x) becomes await (x).
function fixAsyncioRun(code) {
  if (!code.includes("asyncio.run(")) return code;
  let topIf = false;
  return code.split("\n").map((line) => {
    const ind = line.match(/^\s*/)[0].length;
    if (line.trim() && ind === 0) topIf = /^(if|else|elif|try|except|finally|for|while|with)\b/.test(line.trim());
    if ((ind === 0 || topIf) && /\basyncio\.run\(/.test(line)) return line.replace(/\basyncio\.run\(/g, "await (");
    return line;
  }).join("\n");
}

async function runPython(code, input) {
  const py = await getPython();
  let out = "";
  const lines = (input || "").split("\n");
  let pos = 0;
  // Raw byte handlers: "batched" mode loses a last line printed without a newline (print(x, end=" ")).
  const dec = new TextDecoder();
  const sink = { write: (buf) => { out += dec.decode(buf, { stream: true }); return buf.length; } };
  py.setStdout(sink);
  py.setStderr(sink);
  py.setStdin({ stdin: () => (pos < lines.length ? lines[pos++] : null) });
  try { await py.loadPackagesFromImports(code, { messageCallback: () => {}, errorCallback: () => {} }); } catch (_) { /* package not bundled: import will fail below */ }
  const ns = py.globals.get("dict")();
  ns.set("__name__", "__main__");
  // input(prompt) must not print the prompt, otherwise it would break the expected output.
  py.runPython(
    "import builtins, sys\n" +
    "def _op_input(prompt=''):\n" +
    "    line = sys.stdin.readline()\n" +
    "    if line == '':\n" +
    "        raise EOFError('EOF when reading a line')\n" +
    "    return line.rstrip('\\n')\n" +
    "builtins.input = _op_input\n" +
    // Pyodide's WebLoop reports a task's exception as "unhandled" as soon as the task fails, even if the
    // program awaits the task later. CPython stays silent in that case, so drop these early reports.
    "import asyncio\n" +
    "def _op_exc(loop, ctx):\n" +
    "    if ctx.get('message') or set(ctx) - {'exception'}:\n" +
    "        loop.default_exception_handler(ctx)\n" +
    "asyncio.get_event_loop().set_exception_handler(_op_exc)\n"
  );
  try {
    await py.runPythonAsync(fixAsyncioRun(code), { globals: ns });
    py.runPython("import sys; sys.stdout.flush()");
    return { ok: true, stdout: out };
  } catch (e) {
    const msg = String(e.message || e);
    // Keep only the user-relevant tail of the traceback.
    const tb = msg.split("\n");
    // sys.exit() ends a program normally; its text argument goes to stderr, as in CPython.
    if (e.type === "SystemExit") {
      const arg = (msg.split(/^SystemExit(?:: )?/m).pop() || "").trim();
      if (arg && !/^(-?\d+|None)$/.test(arg)) out += arg + "\n";
      return { ok: true, stdout: out };
    }
    const start = tb.findIndex((l) => l.includes('File "<exec>"'));
    return { ok: false, stdout: out, error: (start >= 0 ? ["Traceback (most recent call last):"].concat(tb.slice(start)) : tb).join("\n").trim() };
  } finally {
    ns.destroy();
  }
}

async function runJS(code, input) {
  let out = "";
  const lines = (input || "").split("\n");
  let pos = 0;
  const fmt = (v) => (typeof v === "string" ? v : (() => { try { return JSON.stringify(v); } catch (_) { return String(v); } })());
  const con = { log: (...a) => { out += a.map(fmt).join(" ") + "\n"; } };
  con.info = con.warn = con.error = con.log;
  const prompt = () => (pos < lines.length ? lines[pos++] : null);
  try {
    const fn = new Function("console", "prompt", "input", "alert", `"use strict"; return (async () => {\n${code}\n})();`);
    await fn(con, prompt, input || "", (m) => con.log(m));
    return { ok: true, stdout: out };
  } catch (e) {
    return { ok: false, stdout: out, error: `${e.name}: ${e.message}` };
  }
}

async function runSQL(code, setup) {
  const S = await getSQL();
  const db = new S.Database();
  try {
    if (setup) db.exec(setup);
    const res = db.exec(code);
    const last = res[res.length - 1];
    const out = last ? last.values.map((r) => r.map((v) => (v === null ? "NULL" : String(v))).join("|")).join("\n") : "";
    return { ok: true, stdout: out };
  } catch (e) {
    return { ok: false, stdout: "", error: String(e.message || e) };
  } finally {
    db.close();
  }
}

self.onmessage = async (e) => {
  const { id, lang, code, input, setup } = e.data;
  let r;
  try {
    if (lang === "warmup") { await getPython(); r = { ok: true, stdout: "" }; }
    else if (lang === "python") r = await runPython(code, input);
    else if (lang === "javascript") r = await runJS(code, input);
    else if (lang === "sql") r = await runSQL(code, setup);
    else r = { ok: false, stdout: "", error: "Unsupported language: " + lang };
  } catch (err) {
    r = { ok: false, stdout: "", error: String(err && err.message || err) };
  }
  self.postMessage({ id, ...r });
};
