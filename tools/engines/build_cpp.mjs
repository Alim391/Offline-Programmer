// Builds vendor/engines/cpp from the npm package @yowasp/clang.
// Its libc++ is compiled without exceptions, so a program with try/catch does not link.
// This script compiles libc++, libc++abi and the wasm part of libunwind again with exceptions on,
// using the same compiler, and puts them into the archive with headers and libraries.
//
//   npm pack @yowasp/clang && tar xzf yowasp-clang-*.tgz -C <yowasp>
//   <llvm> = system/lib of Emscripten 4.0.9 (it carries the sources of the LLVM runtimes)
//   node tools/engines/build_cpp.mjs <yowasp>/package <llvm> <scratch folder>
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { fileURLToPath, pathToFileURL } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const readTree = (dir, keep = () => true) => {
  const out = {};
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out[e.name] = readTree(p, keep);
    else if (keep(p)) out[e.name] = new Uint8Array(fs.readFileSync(p));
  }
  return out;
};

// The unpacker in bundle.js wants folder entries without the slash that the tar command adds.
function ustar(root) {
  const out = [];
  const entry = (name, data, dir) => {
    const h = Buffer.alloc(512); let pre = "", base = name;
    if (base.length > 100) { const i = name.indexOf("/", name.length - 101); pre = name.slice(0, i); base = name.slice(i + 1); }
    h.write(base, 0); h.write(dir ? "0000755" : "0000644", 100); h.write("0000000", 108); h.write("0000000", 116);
    h.write(data.length.toString(8).padStart(11, "0"), 124); h.write("00000000000", 136); h.write(dir ? "5" : "0", 156);
    h.write("ustar\0" + "00", 257); h.write(pre, 345); h.fill(" ", 148, 156);
    h.write(h.reduce((a, b) => a + b, 0).toString(8).padStart(6, "0") + "\0 ", 148);
    out.push(h, data, Buffer.alloc((512 - data.length % 512) % 512));
  };
  const walk = (rel) => { for (const n of fs.readdirSync(path.join(root, rel)).sort()) {
    const name = path.posix.join(rel, n), p = path.join(root, name);
    if (fs.statSync(p).isDirectory()) { entry(name, Buffer.alloc(0), true); walk(name); } else entry(name, fs.readFileSync(p));
  } };
  walk(""); out.push(Buffer.alloc(1024));
  return Buffer.concat(out);
}

if (!isMainThread) {
  const { pkg, llvm, hdr, jobs } = workerData;
  const { commands } = await import(pathToFileURL(path.join(pkg, "gen/bundle.js")));
  const files = { cxx: readTree(path.join(llvm, "libcxx/src")), abi: readTree(path.join(llvm, "libcxxabi/src")),
    abiinc: readTree(path.join(llvm, "libcxxabi/include")), uw: readTree(path.join(llvm, "libunwind")), h: readTree(hdr) };
  // Newer compilers expect the library to define the wasm tag of C++ exceptions.
  const uw = files.uw.src["Unwind-wasm.c"];
  files.uw.src["Unwind-wasm.c"] = new TextDecoder().decode(uw) + '\n__asm__(".globl __cpp_exception\\n.tagtype __cpp_exception i32\\n__cpp_exception:\\n");\n';
  // Wasm exceptions do not stop at the edge of main: without this (and --wrap=__main_void when linking)
  // an uncaught exception would leave the program without the usual "terminating due to..." message.
  files.uw.src["main.cpp"] = 'namespace std { [[noreturn]] void terminate() noexcept; } extern "C" int __real___main_void(); extern "C" int __wrap___main_void() { try { return __real___main_void(); } catch (...) { std::terminate(); } }';
  for (const [src, flags] of jobs) {
    let log = "";
    const sink = (b) => { if (b) log += Buffer.from(b).toString(); };
    const cc = src.endsWith(".c") ? "clang" : "clang++";
    const args = [...(cc === "clang++" ? ["-std=c++23", "-nostdinc++", "-isystem", "h"] : []), "-Os", "-DNDEBUG", "-fwasm-exceptions", "-w",
      ...flags, "-c", src, "-o", "out.o"];
    try {
      const r = await commands[cc](args, files, { stdout: sink, stderr: sink, fetchProgress: () => {} });
      parentPort.postMessage({ src, obj: r["out.o"] });
    } catch (e) { parentPort.postMessage({ src, error: log || String(e) }); }
  }
} else {
  const [pkg, llvm, work] = process.argv.slice(2).map((p) => path.resolve(p));
  const out = path.resolve(path.dirname(SELF), "../../vendor/engines/cpp");
  const sys = path.join(work, "sys"), objs = path.join(work, "obj"), hdr = path.join(sys, "include/c++/v1");
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(sys, { recursive: true }); fs.mkdirSync(objs);
  execFileSync("tar", ["xf", path.join(pkg, "gen/llvm-resources.tar"), "-C", sys]);

  // Headers and libraries must come from one libc++ version.
  fs.rmSync(hdr, { recursive: true }); fs.cpSync(path.join(llvm, "libcxx/include"), hdr, { recursive: true });
  for (const f of ["cxxabi.h", "__cxxabi_config.h"]) fs.copyFileSync(path.join(llvm, "libcxxabi/include", f), path.join(hdr, f));

  // A GCC header that many textbooks and contest solutions include.
  const all = ("algorithm any array atomic bit bitset cctype cerrno cfloat charconv chrono climits clocale cmath compare complex concepts coroutine cstddef cstdint cstdio cstdlib cstring ctime " +
    "deque exception expected filesystem format forward_list fstream functional initializer_list iomanip ios iosfwd iostream istream iterator limits list locale map memory mutex new numbers numeric " +
    "optional ostream print queue random ranges ratio regex set span sstream stack stdexcept streambuf string string_view system_error thread tuple type_traits typeindex typeinfo unordered_map " +
    "unordered_set utility valarray variant vector").split(" ");
  fs.mkdirSync(path.join(hdr, "bits")); fs.writeFileSync(path.join(hdr, "bits/stdc++.h"), "#pragma once\n" + all.map((h) => `#include <${h}>\n`).join(""));

  const cxx = [], add = (d) => fs.readdirSync(path.join(llvm, "libcxx/src", d)).filter((f) => f.endsWith(".cpp")).forEach((f) => cxx.push(path.posix.join("cxx", d, f)));
  add(""); add("filesystem"); add("ryu");
  const cxxFlags = ["-D_LIBCPP_BUILDING_LIBRARY", "-DLIBCXX_BUILDING_LIBCXXABI", "-Icxx", "-Iabiinc"];
  const abi = ["cxa_aux_runtime", "cxa_default_handlers", "cxa_demangle", "cxa_exception", "cxa_exception_storage", "cxa_guard", "cxa_handlers",
    "cxa_personality", "cxa_vector", "cxa_virtual", "fallback_malloc", "private_typeinfo", "stdlib_exception", "stdlib_new_delete", "stdlib_stdexcept",
    "stdlib_typeinfo", "abort_message"].map((f) => `abi/${f}.cpp`);
  const abiFlags = ["-D_LIBCXXABI_BUILDING_LIBRARY", "-D_LIBCPP_BUILDING_LIBRARY", "-DLIBCXXABI_USE_LLVM_UNWINDER=1", "-Iabi", "-Iabiinc", "-Icxx", "-Iuw/include"];
  const jobs = [
    ...cxx.map((f) => [f, cxxFlags]),
    ...abi.map((f) => [f, abiFlags]),
    ["uw/src/main.cpp", []],
    ["uw/src/Unwind-wasm.c", ["-D_LIBUNWIND_HIDE_SYMBOLS", "-Iuw/include"]]
  ];
  const N = 4, failed = [];
  await Promise.all([...Array(N).keys()].map((k) => new Promise((done) => {
    const w = new Worker(SELF, { workerData: { pkg, llvm, hdr, jobs: jobs.filter((_, i) => i % N === k) } });
    w.on("message", (m) => {
      if (m.error) failed.push(`${m.src}\n${m.error.slice(0, 1200)}`);
      else fs.writeFileSync(path.join(objs, m.src.replace(/\//g, "_") + ".o"), m.obj);
    });
    w.on("error", (e) => failed.push(String(e))); w.on("exit", done);
  })));
  if (failed.length) { console.error(failed.join("\n\n")); process.exit(1); }

  const { commands } = await import(pathToFileURL(path.join(pkg, "gen/bundle.js")));
  const ar = async (name, pick) => {
    const files = {}; for (const f of fs.readdirSync(objs).filter(pick)) files[f] = new Uint8Array(fs.readFileSync(path.join(objs, f)));
    const r = await commands.ar(["crs", name, ...Object.keys(files)], files, { fetchProgress: () => {} });
    fs.writeFileSync(path.join(sys, "lib/wasm32-wasip1", name), r[name]);
  };
  await ar("libc++.a", (f) => f.startsWith("cxx_"));
  await ar("libc++abi.a", (f) => !f.startsWith("cxx_"));

  // Drop what a wasm program cannot use: shared libraries, sanitizers, headers of other processors.
  const inc = path.join(sys, "include"), lib = path.join(sys, "lib/wasm32-wasip1");
  for (const d of ["sanitizer", "fuzzer", "orc", "profile", "cuda_wrappers", "openmp_wrappers", "ppc_wrappers", "zos_wrappers", "hlsl", "llvm_offload_wrappers", "llvm_libc_wrappers"]) fs.rmSync(path.join(inc, d), { recursive: true, force: true });
  const KEEP = /^(std.*|__std.*|__float.*|float|limits|inttypes|iso646|tgmath|varargs|unwind|wasm_simd128|builtins)\.h$/;
  for (const e of fs.readdirSync(inc, { withFileTypes: true })) if (e.isFile() && !KEEP.test(e.name)) fs.rmSync(path.join(inc, e.name));
  for (const f of fs.readdirSync(lib)) if (f.endsWith(".so") || /experimental|modules/.test(f)) fs.rmSync(path.join(lib, f));
  fs.rmSync(path.join(sys, "lib/wasm32-unknown-wasip1/libclang_rt.profile.a"), { force: true });
  fs.rmSync(path.join(sys, "share"), { recursive: true, force: true });

  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const tar = path.join(work, "llvm-resources.tar");
  fs.writeFileSync(tar, ustar(sys));
  const gz = (from, name) => fs.writeFileSync(path.join(out, name + ".gz"), execFileSync("gzip", ["-9nc", from], { maxBuffer: 1 << 28 }));
  gz(tar, "llvm-resources.tar");
  for (const f of fs.readdirSync(path.join(pkg, "gen"))) if (f.endsWith(".wasm")) gz(path.join(pkg, "gen", f), f);
  fs.copyFileSync("/usr/share/common-licenses/Apache-2.0", path.join(out, "LICENSE"));
  fs.copyFileSync(path.join(pkg, "gen/bundle.js"), path.join(out, "bundle.js"));
  console.log(execFileSync("ls", ["-la", out]).toString());
}
