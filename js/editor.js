// Code editor (CodeMirror 5, bundled offline): syntax highlighting, auto-indent (Python: after ":" adds a level),
// Tab = 4 spaces, Shift+Tab = dedent, auto-closing brackets/quotes, bracket matching, Ctrl+/ comments.
(function () {
  const MODES = { python: "python", javascript: "javascript", sql: "text/x-sqlite", html: "htmlmixed", bash: "shell" };

  function create(host, lang, value) {
    const cm = CodeMirror(host, {
      value: value || "",
      mode: MODES[lang] || "python",
      theme: "op",
      lineNumbers: true,
      indentUnit: 4,
      tabSize: 4,
      indentWithTabs: false,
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
          else ed.replaceSelection("    ", "end");
        },
        "Shift-Tab": (ed) => ed.indentSelection("subtract"),
        "Ctrl-/": "toggleComment",
        "Cmd-/": "toggleComment",
        Backspace: (ed) => {
          // Delete a whole indentation level when the cursor is inside leading spaces.
          const c = ed.getCursor();
          const before = ed.getLine(c.line).slice(0, c.ch);
          if (!ed.somethingSelected() && before.length && /^ +$/.test(before)) {
            const n = before.length % 4 || 4;
            ed.replaceRange("", { line: c.line, ch: c.ch - n }, c);
          } else return CodeMirror.Pass;
        }
      }
    });
    return cm;
  }

  window.Editor = { create };
})();
