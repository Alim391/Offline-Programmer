// Code editor (CodeMirror 5, bundled offline): syntax highlighting, auto-indent (Python: after ":" adds a level),
// Tab = 4 spaces, Shift+Tab = dedent, auto-closing brackets/quotes, bracket matching, Ctrl+/ comments.
(function () {
  const MODES = { python: "python", javascript: "javascript", sql: "text/x-sqlite", html: "htmlmixed", bash: "shell", dockerfile: "dockerfile", yaml: "yaml", text: "text/plain",
    cpp: "text/x-c++src", csharp: "text/x-csharp", go: "text/x-go" };

  function create(host, lang, value) {
    const unit = lang === "yaml" ? 2 : 4;
    const cm = CodeMirror(host, {
      value: value || "",
      mode: MODES[lang] || "python",
      theme: "op",
      lineNumbers: true,
      indentUnit: unit,
      tabSize: unit,
      indentWithTabs: lang === "go",
      smartIndent: true,
      electricChars: true,
      autoCloseBrackets: true,
      matchBrackets: true,
      lineWrapping: false,
      viewportMargin: Infinity,
      direction: "ltr",
      extraKeys: {
        Tab: (ed) => {
          if (ed.somethingSelected()) ed.indentSelection("add");
          else ed.replaceSelection(lang === "go" ? "\t" : " ".repeat(unit), "end");
        },
        "Shift-Tab": (ed) => ed.indentSelection("subtract"),
        "Ctrl-/": "toggleComment",
        "Cmd-/": "toggleComment",
        Backspace: (ed) => {
          // Delete a whole indentation level when the cursor is inside leading spaces.
          const c = ed.getCursor();
          const before = ed.getLine(c.line).slice(0, c.ch);
          if (!ed.somethingSelected() && before.length && /^ +$/.test(before)) {
            const n = before.length % unit || unit;
            ed.replaceRange("", { line: c.line, ch: c.ch - n }, c);
          } else return CodeMirror.Pass;
        }
      }
    });
    return cm;
  }

  window.Editor = { create };
})();
