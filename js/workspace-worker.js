// Runs the programs of the code workspace, away from the page and without internet.
// In:  { type: "run", lang, main, files: { name: text }, sab }
//      { type: "check", lang, code, inputs: [text] } compiles a C++, C# or Go answer once and runs it on every input.
//      Out for it: { type: "ready" }, then { type: "case", i, ok, stdout, error } per input, or { type: "failed", error }.
// Out: { type: "status", key } | { type: "input" } | { type: "table", cols, rows } | { type: "exit", code, ms, error }
//      Text goes through the shared buffer, or as { type: "out", fd, text } when the page has none.
importScripts("runner-worker.js", "wasi.js"); // getPython, getSQL, fixAsyncioRun; Wasi

const ENGINES = new URL("../vendor/engines/", self.location).href;
const enc = new TextEncoder(), dec = new TextDecoder();
const status = (key) => self.postMessage({ type: "status", key });

// ---------- Terminal ----------
// Shared buffer: [0] input state (0 none, 1 line, 2 end), [1] input length, [2] write position, [3] read position,
// then 64 KB for input and a ring of output: byte fd, 4 bytes length, text.
const HEAD = 16, INPUT = 65536;
let ctl = null, inp = null, ring = null;
function attach(sab) {
  if (!sab) { ctl = null; return; }
  ctl = new Int32Array(sab, 0, 4); inp = new Uint8Array(sab, HEAD, INPUT); ring = new Uint8Array(sab, HEAD + INPUT);
}
// While a task is checked: { lines, pos, text: { fd: text } }. Input comes from the example, output is collected here.
let test = null;
function put(fd, bytes) {
  if (test) { const d = test.dec[fd] = test.dec[fd] || new TextDecoder(); if (test.size < 2e6) { test.text[fd] = (test.text[fd] || "") + d.decode(bytes, { stream: true }); test.size += bytes.length; } return; }
  if (!ctl) { self.postMessage({ type: "out", fd, text: dec.decode(bytes) }); return; }
  const size = ring.length;
  for (let o = 0; o < bytes.length;) {
    const n = Math.min(bytes.length - o, size >> 2), need = n + 5;
    let w = Atomics.load(ctl, 2), r;
    // The page has not shown the earlier text yet: wait, so that an endless loop does not fill the memory.
    while (size - 1 - ((w - (r = Atomics.load(ctl, 3)) + size) % size) < need) Atomics.wait(ctl, 3, r, 1000);
    const b = (x) => { ring[w] = x; w = (w + 1) % size; };
    b(fd); b(n & 255); b((n >> 8) & 255); b((n >> 16) & 255); b(n >> 24);
    const first = Math.min(n, size - w);
    ring.set(bytes.subarray(o, o + first), w); ring.set(bytes.subarray(o + first, o + n), 0);
    w = (w + n) % size; o += n;
    Atomics.store(ctl, 2, w);
  }
}
const write = (fd, text) => { if (text) put(fd, enc.encode(text)); };
// One line with its line break, or null at the end of input (Ctrl+D).
function readBytes() {
  if (test) return test.pos < test.lines.length ? enc.encode(test.lines[test.pos++] + "\n") : null;
  if (!ctl) { self.postMessage({ type: "noinput" }); return null; }
  self.postMessage({ type: "input" });
  Atomics.wait(ctl, 0, 0);
  const end = Atomics.load(ctl, 0) === 2, line = inp.slice(0, Atomics.load(ctl, 1));
  Atomics.store(ctl, 0, 0);
  return end ? null : line;
}
const readLine = () => { const b = readBytes(); return b && dec.decode(b).replace(/\n$/, ""); };
const sleepCell = typeof SharedArrayBuffer === "function" ? new Int32Array(new SharedArrayBuffer(4)) : null;
const sleep = (ms) => { if (sleepCell) Atomics.wait(sleepCell, 0, 0, ms); else { const end = performance.now() + ms; while (performance.now() < end); } };

// ---------- Engine files ----------
// They are stored compressed. Code of the engines asks for the plain names, so the requests are redirected here.
const plainFetch = self.fetch.bind(self);
async function engineFile(url) {
  const r = await plainFetch(url + ".gz");
  if (!r.ok || !r.body) throw new Error("engine file: " + url.slice(ENGINES.length) + " " + r.status);
  return new Response(r.body.pipeThrough(new DecompressionStream("gzip")), { headers: { "Content-Type": url.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" } });
}
self.fetch = (what, init) => {
  const url = new URL(typeof what === "string" ? what : what.url || what, self.location).href;
  return url.startsWith(ENGINES) && !url.endsWith(".js") ? engineFile(url) : plainFetch(what, init);
};
const bytes = async (path) => new Uint8Array(await (await engineFile(ENGINES + path)).arrayBuffer());
const wasm = async (path) => WebAssembly.compileStreaming(engineFile(ENGINES + path));
const once = (fn) => { let p = null; return () => p || (p = fn().catch((e) => { p = null; throw e; })); };

// Result of a program: { code, error }. Explains what the browser says about a crashed program.
function crash(e) {
  const s = String(e && e.message || e);
  if (e instanceof RangeError || /call stack|recursion/i.test(s)) return { code: 139, key: "wsStack" };
  if (/divide by zero/.test(s)) return { code: 136, key: "wsDivZero" };
  if (/out of bounds|null function|signature mismatch/.test(s)) return { code: 139, key: "wsMemory" };
  if (/out of memory|allocation failed/i.test(s)) return { code: 137, key: "wsNoMemory" };
  if (/unreachable/.test(s)) return { code: 134, key: "wsAborted" };
  return { code: 1, error: s };
}
function runWasm(module, name, fs) {
  try {
    return { code: Wasi.run(module, { args: [name], env: { PWD: "/" }, fs, stdout: (b) => put(1, b), stderr: (b) => put(2, b), stdin: readBytes, sleep }) };
  } catch (e) { return crash(e); }
}
const workFS = (files) => { const fs = new Wasi.FS(); for (const n in files) fs.write(n, files[n]); return fs; };

// ---------- Python ----------
async function python(files, main) {
  if (!pyodide) status("wsLoading");
  const py = await getPython();
  const sink = (fd) => ({ write: (b) => { put(fd, b.slice()); return b.length; }, isatty: true });
  py.setStdout(sink(1)); py.setStderr(sink(2)); py.setStdin({ stdin: () => { const b = readBytes(); return b ? dec.decode(b) : null; }, isatty: false }); // false: input() then prints its question to stdout, not stderr
  const all = Object.entries(files).filter(([n]) => n.endsWith(".py")).map(([, t]) => t).join("\n");
  try { await py.loadPackagesFromImports(all, { messageCallback: () => {}, errorCallback: () => {} }); } catch (_) { /* not bundled: the import itself reports it */ }
  const home = "/home/pyodide/";
  for (const n in files) py.FS.writeFile(home + n, files[n]);
  const ns = py.globals.get("dict")();
  ns.set("__name__", "__main__"); ns.set("__file__", home + main);
  const names = py.toPy([main, ...Object.keys(files).filter((n) => n.endsWith(".py")).map((n) => n.slice(0, -3))]);
  py.globals.set("_op_names", names);
  // Modules of the learner may have changed since the previous run.
  py.runPython("import sys, os, importlib, linecache, asyncio\n" +
    "for _n in _op_names[1:]: sys.modules.pop(_n, None)\n" +
    "importlib.invalidate_caches(); linecache.clearcache()\n" +
    "os.chdir('/home/pyodide'); sys.argv = [_op_names[0]]\n" +
    "if '/home/pyodide' not in sys.path: sys.path.insert(0, '/home/pyodide')\n" +
    "def _op_exc(loop, ctx):\n" +
    "    if ctx.get('message') or set(ctx) - {'exception'}:\n" +
    "        loop.default_exception_handler(ctx)\n" +
    "asyncio.get_event_loop().set_exception_handler(_op_exc)\n");
  status("wsRunning");
  try {
    await py.runPythonAsync(fixAsyncioRun(files[main]), { globals: ns, filename: home + main });
    return { code: 0 };
  } catch (e) {
    const msg = String(e.message || e);
    if (e.type === "SystemExit") {
      const v = (msg.trim().split("\n").pop().match(/^SystemExit: ?([\s\S]*)$/) || [])[1] || "";
      if (/^-?\d+$/.test(v)) return { code: +v };
      if (!v || v === "None") return { code: 0 };
      write(2, v + "\n"); return { code: 1 };
    }
    const lines = msg.trim().split("\n"), at = lines.findIndex((l) => l.includes(`File "${home}`));
    write(2, (at > 0 ? [lines[0], ...lines.slice(at)] : lines).join("\n").replaceAll(home, "") + "\n");
    return { code: 1 };
  } finally {
    try { py.runPython("import sys; sys.stdout.flush(); sys.stderr.flush()"); } catch (_) {}
    ns.destroy(); names.destroy();
  }
}

// ---------- JavaScript and TypeScript ----------
function show(v, depth = 0, seen = []) {
  if (typeof v === "string") return depth ? JSON.stringify(v) : v;
  if (typeof v === "bigint") return v + "n";
  if (typeof v === "function") return /^class\b/.test(Function.prototype.toString.call(v)) ? `[class ${v.name || "(anonymous)"}]` : `[Function: ${v.name || "(anonymous)"}]`;
  if (Object.is(v, -0)) return "-0";
  if (v === null || typeof v !== "object") return String(v);
  if (v instanceof Error) return depth ? `[${v.name}: ${v.message}]` : errorText(v);
  if (v instanceof Date) return isNaN(v) ? "Invalid Date" : v.toISOString();
  if (v instanceof RegExp) return String(v);
  if (v instanceof Promise) return "Promise {}";
  if (seen.includes(v)) return "[Circular]";
  const sub = [...seen, v], name = v.constructor && v.constructor.name, arr = Array.isArray(v);
  if (depth > 3) return arr ? "[Array]" : `[${name || "Object"}]`;
  const item = (x) => show(x, depth + 1, sub), key = (k) => (typeof k === "symbol" ? `[${String(k)}]` : /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(k) ? k : JSON.stringify(k));
  let parts, o = "{", c = "}", head = "";
  if (arr || ArrayBuffer.isView(v) && v.length !== undefined) {
    const a = Array.from(v).slice(0, 100); parts = a.map((x, i) => (i in v ? item(x) : "<empty>")); if (v.length > 100) parts.push(`... ${v.length - 100} more`);
    o = "["; c = "]"; if (!arr) head = `${name}(${v.length}) `;
  } else if (v instanceof Map) { parts = [...v].map(([k, x]) => `${item(k)} => ${item(x)}`); head = `Map(${v.size}) `; }
  else if (v instanceof Set) { parts = [...v].map(item); head = `Set(${v.size}) `; }
  else {
    parts = Reflect.ownKeys(v).filter((k) => Object.prototype.propertyIsEnumerable.call(v, k)).map((k) => {
      const d = Object.getOwnPropertyDescriptor(v, k); return `${key(k)}: ${d.get ? "[Getter]" : item(v[k])}`;
    });
    if (!Object.getPrototypeOf(v)) head = "[Object: null prototype] "; else if (name && name !== "Object") head = name + " ";
  }
  if (!parts.length) return head + o + c;
  const line = `${head}${o} ${parts.join(", ")} ${c}`;
  return line.length <= 76 && !line.includes("\n") ? line : `${head}${o}\n${parts.map((p) => "  " + p.replace(/\n/g, "\n  ")).join(",\n")}\n${c}`;
}
// Keeps only the learner's own lines of the stack.
function errorText(e) {
  if (!(e instanceof Error)) return "Uncaught " + show(e, 1);
  const at = String(e.stack || "").split("\n").map((l) => l.match(/(?:at (?:async )?(.*?) ?\(?|^(.*?)@)?(?:\(|@| |^)workspace\/([^():]+):(\d+):(\d+)/)).filter(Boolean)
    .map((m) => `    at ${m[3]}:${Math.max(1, m[4] - 2)}:${m[5]}`);
  return [`${e.name}: ${e.message}`, ...new Set(at)].join("\n");
}
const format = (a) => {
  if (typeof a[0] !== "string" || !/%[sdifoOjc%]/.test(a[0])) return a.map((x) => show(x)).join(" ");
  let i = 1;
  const s = a[0].replace(/%([sdifoOjc%])/g, (m, k) => {
    if (k === "%") return "%"; if (i >= a.length) return m; const v = a[i++];
    return k === "s" ? (typeof v === "string" ? v : show(v, 1)) : k === "d" ? String(Number(v)) : k === "i" ? String(parseInt(v, 10)) : k === "f" ? String(parseFloat(v)) : k === "c" ? "" : k === "j" ? JSON.stringify(v) : show(v, 1);
  });
  return [s, ...a.slice(i).map((x) => show(x))].join(" ");
};
function makeConsole() {
  let pad = ""; const counts = {}, timers = {};
  const out = (fd, s) => write(fd, (pad ? pad + s.replace(/\n/g, "\n" + pad) : s) + "\n");
  const log = (...a) => out(1, format(a)), err = (...a) => out(2, format(a));
  return {
    log, info: log, debug: log, warn: err, error: err, dir: (v) => log(v), trace: (...a) => err("Trace:", ...a),
    assert: (ok, ...a) => { if (!ok) err("Assertion failed" + (a.length ? ":" : ""), ...a); },
    group: (...a) => { if (a.length) log(...a); pad += "  "; }, groupCollapsed: (...a) => { if (a.length) log(...a); pad += "  "; }, groupEnd: () => { pad = pad.slice(2); },
    count: (l = "default") => log(`${l}: ${(counts[l] = (counts[l] || 0) + 1)}`), countReset: (l = "default") => { counts[l] = 0; },
    time: (l = "default") => { timers[l] = performance.now(); },
    timeEnd: (l = "default") => { if (l in timers) { log(`${l}: ${(performance.now() - timers[l]).toFixed(3)}ms`); delete timers[l]; } },
    timeLog: (l = "default", ...a) => { if (l in timers) log(`${l}: ${(performance.now() - timers[l]).toFixed(3)}ms`, ...a); }, clear: () => {},
    table: (v) => {
      if (v === null || typeof v !== "object") return log(v);
      const entries = v instanceof Map ? [...v] : Object.entries(v), cols = [];
      for (const [, r] of entries) if (r && typeof r === "object") for (const k of Object.keys(r)) if (!cols.includes(k)) cols.push(k);
      const plain = entries.some(([, r]) => !r || typeof r !== "object");
      self.postMessage({ type: "table", cols: ["(index)", ...cols, ...(plain ? ["Values"] : [])], rows: entries.map(([k, r]) => { const ob = r && typeof r === "object"; return [String(k), ...cols.map((c) => (ob && c in r ? show(r[c], 1) : "")), ...(plain ? [ob ? "" : show(r, 1)] : [])]; }) });
    }
  };
}

const getTS = once(async () => {
  status("wsLoading");
  const code = dec.decode(await bytes("typescript/typescript.js"));
  const ts = new Function("module", "exports", code + "\nreturn ts;")(undefined, undefined);
  const lib = new Wasi.FS(); lib.untar(await bytes("typescript/lib.tar"));
  return { ts, lib, parsed: new Map() };
});
// What programs in the workspace can use besides the language itself.
const GLOBALS = `interface Console { log(...a: any[]): void; info(...a: any[]): void; debug(...a: any[]): void; warn(...a: any[]): void; error(...a: any[]): void; table(v: any): void; dir(v: any): void;
 group(...a: any[]): void; groupCollapsed(...a: any[]): void; groupEnd(): void; count(l?: string): void; countReset(l?: string): void; time(l?: string): void; timeEnd(l?: string): void; timeLog(l?: string, ...a: any[]): void; assert(ok?: boolean, ...a: any[]): void; trace(...a: any[]): void; clear(): void; }
declare var console: Console; declare function prompt(message?: string): string | null; declare function alert(message?: any): void;
declare function setTimeout(f: (...a: any[]) => void, ms?: number, ...a: any[]): number; declare function clearTimeout(id?: number): void;
declare function setInterval(f: (...a: any[]) => void, ms?: number, ...a: any[]): number; declare function clearInterval(id?: number): void;
declare function queueMicrotask(f: () => void): void; declare function structuredClone<T>(v: T): T; declare var performance: { now(): number };
declare class TextEncoder { encode(s?: string): Uint8Array; } declare class TextDecoder { decode(b?: Uint8Array): string; }`;
const isModule = (s) => /^\s*(import\b(?!\s*\()|export\b)/m.test(s);
const CODE = /\.(ts|js|mjs)$/;

async function transpile(files, main, check) {
  const { ts, lib, parsed } = await getTS();
  const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, moduleDetection: ts.ModuleDetectionKind.Force,
    strict: true, allowImportingTsExtensions: true, noEmit: true, types: [], lib: ["lib.es2023.d.ts"] };
  if (check) {
    status("wsCompiling");
    const text = (n) => { const b = n.replace(/^\//, ""); return n.startsWith("/lib/") ? (lib.read(n.slice(5)) ? dec.decode(lib.read(n.slice(5))) : undefined) : b === "globals.d.ts" ? GLOBALS : files[b]; };
    const host = {
      getSourceFile: (n, target) => {
        const s = text(n); if (s === undefined) return undefined;
        if (!n.startsWith("/lib/")) return ts.createSourceFile(n, s, target, true);
        if (!parsed.has(n)) parsed.set(n, ts.createSourceFile(n, s, target, true)); return parsed.get(n);
      },
      getDefaultLibFileName: () => "/lib/lib.es2023.d.ts", getDefaultLibLocation: () => "/lib", writeFile: () => {}, getCurrentDirectory: () => "/", getCanonicalFileName: (n) => n,
      useCaseSensitiveFileNames: () => true, getNewLine: () => "\n", fileExists: (n) => text(n) !== undefined, readFile: text, directoryExists: () => true, getDirectories: () => []
    };
    const program = ts.createProgram(["/" + main, "/globals.d.ts"], options, host);
    const found = ts.getPreEmitDiagnostics(program);
    if (found.length) {
      write(2, found.slice(0, 50).map((d) => {
        const p = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start) : null;
        return `${p ? `${d.file.fileName.slice(1)}:${p.line + 1}:${p.character + 1} - ` : ""}error TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`;
      }).join("\n") + "\n");
      return null;
    }
  }
  const out = {};
  for (const n in files) if (CODE.test(n) && !n.endsWith(".d.ts")) out[n] = ts.transpileModule(files[n], { fileName: n, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true, newLine: ts.NewLineKind.LineFeed, inlineSourceMap: false } }).outputText;
  return out;
}

async function script(files, main, typed) {
  let code = files;
  if (typed || Object.keys(files).some((n) => CODE.test(n) && isModule(files[n]))) { code = await transpile(files, main, typed); if (!code) return { code: 1 }; }
  status("wsRunning");
  const con = makeConsole(), timers = new Set(), cache = {};
  let idle = null, fail = null;
  const failed = new Promise((_, no) => { fail = no; }); failed.catch(() => {});
  const settle = () => { if (!timers.size && idle) idle(); };
  const timer = (set, again) => (f, ms, ...a) => { const id = set(() => { if (!again) timers.delete(id); try { f(...a); } catch (e) { fail(e); } settle(); }, ms); timers.add(id); return id; };
  const clear = (id) => { self.clearTimeout(id); timers.delete(id); settle(); };
  const ask = (m) => { if (m !== undefined) write(1, String(m) + " "); return readLine(); };
  const AsyncFunction = (async () => {}).constructor;
  const globals = { console: con, prompt: ask, alert: (m) => con.log(m), setTimeout: timer(self.setTimeout.bind(self), false), setInterval: timer(self.setInterval.bind(self), true), clearTimeout: clear, clearInterval: clear, postMessage: undefined, self: undefined, close: undefined };
  const make = (F, n) => new F(...Object.keys(globals), "require", "module", "exports", `${code[n]}\n//# sourceURL=workspace/${n}`);
  const args = (m) => [...Object.values(globals), (r) => load(r, m), m, m.exports];
  const load = (r) => {
    const base = r.replace(/^\.\//, ""), n = [base, base + ".ts", base + ".js", base.replace(/\.js$/, ".ts")].find((x) => CODE.test(x) && x in code);
    if (!n) throw new Error(`Cannot find module '${r}'`);
    if (!cache[n]) { const m = (cache[n] = { exports: {} }); make(Function, n).call(undefined, ...args(m)); }
    return cache[n].exports;
  };
  const rejected = (e) => { e.preventDefault(); fail(e.reason); };
  self.addEventListener("unhandledrejection", rejected);
  try {
    const m = (cache[main] = { exports: {} });
    const done = make(AsyncFunction, main).call(undefined, ...args(m));
    await Promise.race([done, failed]);
    if (timers.size) await Promise.race([new Promise((r) => { idle = r; }), failed]);
    return { code: 0 };
  } catch (e) {
    if (e instanceof RangeError && /call stack|recursion/i.test(e.message)) return { code: 1, key: "wsStack" };
    write(2, errorText(e) + "\n"); return { code: 1 };
  } finally {
    self.removeEventListener("unhandledrejection", rejected);
    timers.forEach((id) => self.clearTimeout(id));
  }
}

// ---------- SQL (SQLite) ----------
async function sql(files, main) {
  if (!SQL) status("wsLoading");
  const S = await getSQL(), db = new S.Database();
  status("wsRunning");
  try {
    for (const st of db.iterateStatements(files[main])) {
      const cols = st.getColumnNames(), rows = []; let total = 0;
      while (st.step()) { total++; if (rows.length < 1000) rows.push(st.get().map((v) => (v === null ? "NULL" : v instanceof Uint8Array ? `x'${[...v].map((b) => b.toString(16).padStart(2, "0")).join("")}'` : String(v)))); }
      if (cols.length) self.postMessage({ type: "table", cols, rows, total });
      else if (/^\s*(--.*\n|\/\*[\s\S]*?\*\/|\s)*(insert|update|delete|replace)\b/i.test(st.getSQL())) self.postMessage({ type: "changed", n: db.getRowsModified() });
    }
    return { code: 0 };
  } catch (e) { write(2, "Error: " + String(e.message || e) + "\n"); return { code: 1 }; } finally { db.close(); }
}

// ---------- C++ ----------
const getClang = once(async () => { status("wsLoading"); return import(ENGINES + "cpp/bundle.js"); });
// For a compiled language: returns a function that runs the program, or null when it does not compile.
async function cpp(files, main) {
  const { commands } = await getClang();
  status("wsCompiling");
  let log = "";
  const sink = (b) => { if (b) log += dec.decode(b); };
  let out = null;
  try {
    out = await commands["clang++"](["-std=c++23", "-O1", "-Wall", "-fwasm-exceptions", main, "-o", "program.wasm", "-Wl,--wrap=__main_void", "-Wl,-z,stack-size=8388608"], { ...files },
      { stdout: sink, stderr: sink, fetchProgress: () => {} });
  } catch (e) { if (!log) log = String(e.message || e) + "\n"; }
  write(2, log);
  if (!out) return null;
  const module = await WebAssembly.compile(out["program.wasm"]);
  return () => runWasm(module, "program", workFS(files));
}

// ---------- Go ----------
const getGo = once(async () => {
  status("wsLoading");
  const [compile, link, pkg] = await Promise.all([wasm("go/compile.wasm"), wasm("go/link.wasm"), bytes("go/pkg.tar")]);
  const lib = new Wasi.FS(); lib.untar(pkg);
  const names = (m, p) => [...m].flatMap(([k, v]) => (v instanceof Map ? names(v, p + k + "/") : k.endsWith(".a") ? [p + k.slice(0, -2)] : []));
  return { compile, link, lib: lib.root, cfg: names(lib.root, "").map((n) => `packagefile ${n}=/go/${n}.a`).join("\n") + "\npackagefile main=/go-out/main.a\n" };
});
async function go(files, main) {
  const g = await getGo();
  status("wsCompiling");
  const fs = new Wasi.FS(); fs.root.set("go", g.lib); fs.root.set("go-out", new Map());
  fs.write("go-out/cfg", g.cfg); fs.write(main, files[main]);
  let log = "";
  const sink = (b) => { log += dec.decode(b); };
  const tool = (module, args) => Wasi.run(module, { args, env: { PWD: "/", GOOS: "wasip1", GOARCH: "wasm" }, fs, stdout: sink, stderr: sink, stdin: () => null, sleep });
  let code = tool(g.compile, ["compile", "-o", "/go-out/main.a", "-p", "main", "-complete", "-importcfg", "/go-out/cfg", "-pack", "./" + main]);
  if (!code) code = tool(g.link, ["link", "-o", "/go-out/main.wasm", "-importcfg", "/go-out/cfg", "-buildmode=exe", "-s", "-w", "/go-out/main.a"]);
  write(2, log.replace(/^\.\//gm, ""));
  if (code) return null;
  const module = await WebAssembly.compile(fs.read("go-out/main.wasm").slice());
  return () => runWasm(module, "main", workFS(files));
}

// ---------- C# ----------
const getCSharp = once(async () => {
  status("wsLoading");
  self.dotnetSidecar = true; // otherwise .NET takes a worker with "onmessage" for one of its own threads and waits forever
  const { dotnet } = await import(ENGINES + "csharp/dotnet.js");
  const { setModuleImports, getAssemblyExports, getConfig, runMain } = await dotnet.withConfig({ disableIntegrityCheck: true, disableNoCacheFetch: true }).create();
  setModuleImports("host", { write, readLine });
  await runMain();
  const host = (await getAssemblyExports(getConfig().mainAssemblyName)).Host;
  const refs = new Wasi.FS(); refs.untar(await bytes("csharp/refs.tar"));
  for (const n of refs.root.keys()) if (n.endsWith(".dll")) host.AddReference(refs.read(n));
  return host;
});
async function csharp(files, main) {
  const host = await getCSharp();
  status("wsCompiling");
  const compile = () => host.Compile([main], [files[main]]);
  if (!compile()) return null;
  let used = false;
  return async () => {
    if (used) compile(); // a fresh copy of the program: static fields keep their values between runs
    used = true;
    try { return { code: await host.Run() }; } catch (e) { return { ...crash(e), broken: true }; }
  };
}
const compiled = (build) => async (files, main) => {
  const start = await build(files, main);
  if (!start) return { code: 1 };
  status("wsRunning");
  return start();
};

// Checks the answer to a practice task.
const MAIN = { cpp: [cpp, "main.cpp"], go: [go, "main.go"], csharp: [csharp, "Program.cs"] };
async function check({ lang, code, inputs }) {
  const begin = (input) => { test = { lines: input ? input.split("\n") : [], pos: 0, text: {}, dec: {}, size: 0 }; };
  const [build, name] = MAIN[lang];
  begin("");
  const start = await build({ [name]: code }, name);
  if (!start) { self.postMessage({ type: "failed", error: (test.text[2] || "").trim() }); return; }
  self.postMessage({ type: "ready" });
  for (const [i, input] of inputs.entries()) {
    begin(input);
    const r = await start(), err = (test.text[2] || "").trim();
    // A program may end with any exit code; only a crash is an error.
    const ok = !r.key && !r.error && !/^(panic: |fatal error: |Unhandled exception\. )/m.test(err);
    self.postMessage({ type: "case", i, ok, stdout: test.text[1] || "", key: r.key, error: ok ? "" : [err, r.error].filter(Boolean).join("\n") });
    if (r.broken) return;
  }
}

const RUN = { python, javascript: (f, m) => script(f, m, false), typescript: (f, m) => script(f, m, true), sql, cpp: compiled(cpp), go: compiled(go), csharp: compiled(csharp) };
self.onmessage = async ({ data }) => {
  if (data.type === "check") {
    attach(null);
    try { await check(data); } catch (e) { self.postMessage({ type: "failed", error: String(e && e.message || e), broken: true }); }
    test = null;
    return;
  }
  if (data.type !== "run") return;
  attach(data.sab);
  let r;
  try { r = await RUN[data.lang](data.files, data.main); } catch (e) { r = { code: 1, error: String(e && e.message || e), broken: true }; }
  self.postMessage({ type: "exit", ...r });
};
