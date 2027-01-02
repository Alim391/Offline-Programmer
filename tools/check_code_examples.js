#!/usr/bin/env node
// Runs the ```cpp, ```csharp and ```go examples of lesson text sources with the app's compilers.
// Usage: node tools/check_code_examples.js lesson.txt [...]
// - A block without main() is a fragment: it is tried inside main, then next to an empty main.
// - Input for an example: a comment "// Ввод: 5 7 / second line" in the block (" / " separates lines).
// - Printed lines must be visible in the block (in comments). A block that must not compile says «ошибка компиляции»;
//   one that must crash names the error.  Code that is not meant to run uses the language "text".
const fs = require("fs"), { runAll } = require("./engine_run.js");
const INC = ["iostream", "string", "vector", "map", "set", "unordered_map", "unordered_set", "algorithm", "numeric", "memory", "optional", "variant", "array", "span", "ranges", "format", "print", "functional", "tuple", "utility", "cmath", "climits", "cstdint", "iomanip", "sstream", "stdexcept", "string_view", "deque", "list", "queue", "stack", "limits", "concepts", "type_traits", "chrono", "expected", "bitset", "iterator", "fstream", "filesystem"].map((h) => `#include <${h}>`).join("\n") + "\n";
const GOPK = ["bufio", "bytes", "cmp", "context", "encoding/json", "errors", "fmt", "io", "maps", "math", "math/rand", "os", "slices", "sort", "strconv", "strings", "sync", "sync/atomic", "time", "unicode", "unicode/utf8", "log", "reflect", "iter", "regexp"];
function variants(lang, code) {
  if (lang === "csharp") return [code];
  if (lang === "cpp") {
    if (/\bmain\s*\(/.test(code)) return [code];
    const incs = (code.match(/^#include.*$/gm) || []).join("\n"), rest = code.replace(/^#include.*$/gm, "");
    const ns = /std::|using namespace/.test(code) ? "" : "using namespace std;\n";
    return [`${INC}${incs}\n${ns}int main() {\n${rest}\n}`, `${INC}${incs}\n${ns}${rest}\nint main() {}`];
  }
  if (/^package /m.test(code)) return [code];
  if (/^import/m.test(code)) return ["package main\n" + code + (/func main\(/.test(code) ? "" : "\nfunc main() {}")];
  const use = (body) => "package main\n" + GOPK.filter((p) => new RegExp(`\\b${p.split("/").pop()}\\.`).test(body.replace(/"(?:[^"\\]|\\.)*"|\/\/.*$/gm, ""))).map((p) => `import "${p}"`).join("\n") + "\n" + body;
  const keep = [...new Set([...code.matchAll(/^(?:\t| {4})?(?:var )?([a-zA-Z_]\w*(?:, *[a-zA-Z_]\w*)*) *(?::=|(?:[\w\[\]*.]+ *)?=|[\w\[\]*.]+$)/gm)].flatMap((m) => m[1].split(/, */)))].filter((n) => n !== "_");
  if (/func main\(/.test(code)) return [use(code)];
  return [use(`func main() {\n${code}\n}`), use(`func main() {\n${code}\n${keep.map((n) => `_ = ${n}`).join("\n")}\n}`), use(code + "\nfunc main() {}")];
}
(async () => {
  const blocks = [];
  for (const f of process.argv.slice(2)) {
    const body = fs.readFileSync(f, "utf8").split("\n@@TASK")[0];
    for (const m of body.matchAll(/^```(cpp|csharp|go)\n([\s\S]*?)^```/gm)) {
      const inp = m[2].match(/\/\/ Ввод: (.*)$/m);
      blocks.push({ where: `${f}:${body.slice(0, m.index).split("\n").length}`, lang: m[1], code: m[2], input: inp ? inp[1].split(" / ").join("\n") : "", reads: !inp && /cin|ReadLine|Scan|os\.Stdin|getline/.test(m[2]), v: variants(m[1], m[2]), n: 0 });
    }
  }
  let todo = blocks;
  while (todo.length) {
    const r = await runAll(todo.map((b) => ({ lang: b.lang, code: b.v[b.n], inputs: [b.input] })));
    todo.forEach((b, i) => { b.r = r[i][0]; b.first = b.first || b.r; });
    todo = todo.filter((b) => b.r.stop && ++b.n < b.v.length);
  }
  const flat = (s) => s.replace(/\s+/g, ""); let bad = 0;
  for (const b of blocks) {
    const seen = flat(b.code), say = (t) => { bad++; console.log(`✗ ${b.where}: ${t}`); };
    if (b.r.stop) { if (!/ошибка компиляции/i.test(b.code)) say("не компилируется: " + b.first.error.split("\n").slice(0, 4).join("\n    ")); continue; }
    if (/ошибка компиляции/i.test(b.code)) say("в тексте «ошибка компиляции», но пример компилируется");
    if (b.reads) continue;
    if (!b.r.ok && !b.r.error.split("\n").some((l) => l.split(/[:\s]+/).some((w) => w.length > 5 && seen.includes(w)))) say("аварийно завершился: " + b.r.error.slice(0, 200));
    const miss = b.r.stdout.split("\n").filter((l) => flat(l) && !seen.includes(flat(l)));
    if (miss.length) say("напечатано, но не показано: " + JSON.stringify(miss.slice(0, 5)));
  }
  console.log(`примеров ${blocks.length}, замечаний ${bad}`);
})();
