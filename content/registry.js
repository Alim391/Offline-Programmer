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
window.COURSES = [];
window.registerCourse = function (c) { window.COURSES.push(c); };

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
