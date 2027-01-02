# Lesson format (for authors)

Lesson content lives in `content/lessons/<file>.js`. A file adds lessons for ONE course:

```js
addLessons("python", [ { id: "python-7.1-1", body: `...`, tasks: [...], quiz: [...] }, ... ]);
```

- `id` must be an id from `content/catalog.js` (the plan). Title, level and topic list come from the catalog —
  do NOT repeat them in the lesson. The lesson must cover **every topic listed for that id in the catalog**.
- All learner-facing text is in **Russian** (translations are added later in separate files).
- Lessons inside a course go from easy to hard. **Strict rule (the user insists on it): theory examples, tasks,
  starter code, reference solutions and quiz questions may only use what was taught in EARLIER lessons of the
  course plan (content/catalog.js order) or in THIS lesson's theory.** The learner starts from absolute zero.
  Example: f-strings must not appear before the lesson that teaches them; `split()` must not appear in a task
  before string methods are taught. If something new is unavoidable, the theory of this lesson must teach it
  first in its own short section (what it is, an example, what it prints).
- Python course: the first lessons (py-0-1 print, py-0-2 input/int/float, py-0-3 output with sep/end and basic
  f-strings) teach the tools every later task relies on.

## body — theory (markdown-lite, string)
Rendered by `renderMd` in `content/registry.js`. Supported: `## Heading`, `### Sub`, paragraphs, `- list`,
`> tip` (one-line tip box), fenced code blocks with a language (```python, ```javascript, ```sql, ```html,
```bash, ```text), inline `code`, **bold**. Nothing else (no tables, no numbered-list syntax, no links, no images).

Requirements:
- A complete, detailed explanation, like a good textbook chapter: **at least 6 000 characters**, typically 8 000–14 000.
- Every topic from the catalog gets its own `##`/`###` section: what it is, why it matters, how it works,
  several code examples with the printed output shown in comments, typical mistakes, and practical tips.
- Examples must be correct and runnable (Python 3.12).
- Write inside a JS template literal: escape backticks as \` and `${` as \${ ; a backslash in code must be written as \\.

## tasks — exactly 10 practice tasks, from easy to hard
```js
{
  q: "Напишите программу, которая ...\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100).\n\nВыходные данные:\nВыведите одно число — n, умноженное на 2.",
  lang: "python",                 // python | javascript | sql | html   (auto-checked)
  starter: "# необязательный стартовый код\n",
  solution: "n = int(input())\nprint(n * 2)",
  method: "Объяснение решения: идея, почему так, на что обратить внимание.",
  tests: [                         // exactly 3
    { input: "5", expected: "10" },
    { input: "0", expected: "0" },
    { input: "-7", expected: "-14" }
  ]
}
```
### Task statement standard (mandatory for every task)
The learner must understand the task without guessing. Every `q` has three parts, as plain text:
1. **What to do** — 1–3 plain sentences in simple words; no vague phrases like «обработайте данные».
2. `Входные данные:` — exactly what arrives, line by line: how many lines, what each line contains,
   its type (целое число / дробное число / строка / слова через пробел) and range or limits.
   If the program gets no input, write «Входных данных нет.»
3. `Выходные данные:` — exactly what to print: how many lines, in what order, the exact format
   (separators, spaces, words, rounding, «Да»/«Нет» spelling).
The UI shows the 3 tests below the statement as «Пример 1–3» (input + expected output), so don't repeat examples
in `q` unless a short one helps understanding. For SQL use `Таблицы:` (columns and their meaning) instead of
`Входные данные:`, and `Выходные данные:` for the columns and ORDER BY the result must have. For HTML use
`Что должно быть на странице:` with a list of requirements that the checks test. For `check: false` tasks
write `Что сделать:` and `Результат:` (what the learner should see or get).

How checking works (offline, in the browser):
- **python** (Pyodide, Python 3.12, standard library only): the program reads stdin with `input()` (prompt text is
  ignored, so `input("Число: ")` is fine) and prints with `print()`. `input` = lines joined with `\n`.
  The printed stdout is compared with `expected` exactly, after trimming trailing spaces per line and trailing newlines.
- **javascript**: the code runs as the body of an async function. `prompt()` returns the next input line
  (or null), `input` is the whole input string, output via `console.log` (objects/arrays are JSON.stringify-ed).
  No DOM.
- **sql** (SQLite): each test has `setup` (SQL that creates and fills tables) instead of `input`. The learner's
  query runs after setup; the rows of the LAST result set are printed one row per line, values joined by `|`,
  NULL as `NULL`, no header. Make row order deterministic (use ORDER BY).
- **html**: each test is `{ check: "doc.querySelector('h1') !== null", label: "Есть заголовок h1" }`.
  `check` is a JS expression evaluated against the learner's rendered document `doc` (no scripts run).
- Tests must be different and meaningful (normal case, edge case, another case). The reference `solution`
  MUST pass all 3 tests — the validator runs it.
- **bash, dockerfile, yaml, text** (Docker course): nothing is executed, `js/textcheck.js` parses the answer and every
  test is a JS expression over it, e.g. `{ check: 'cmd("docker run", c => c.on("rm") && c.port(8080, 80))', label: "…" }`.
  Statement needs `Что нужно написать:` instead of input/output data. Accept every correct spelling (short/long flags,
  any flag order), not only the model answer. The helpers (`cmd`, `at`, `order`, `D`, `svc`, `kind`, `ans`, `has`) are
  defined in `js/textcheck.js`. Lessons can be written as plain text and built with `tools/build_from_text.js`.
- Tasks that cannot be auto-checked (shell/Docker/Git commands, theory questions, framework setup) use
  `check: false` and `lang: "bash" | "text" | "python"...` (only for highlighting) with no `tests`.
  Prefer auto-checked tasks: in Python-based courses at least 8 of 10 tasks should be auto-checked
  (model the logic as a small stdin → stdout program). In bash/Git/Docker/DevOps courses auto-check what you can
  with python (e.g. parse a log line, build a command string), the rest `check: false`.
- Do not use third-party packages in auto-checked Python tasks (no numpy/pandas/requests/fastapi…).

## quiz — exactly 10 questions
```js
{ q: "Вопрос?", o: ["вариант A", "вариант B", "вариант C", "вариант D"], a: 1, e: "Почему правильный ответ B." }
```
- exactly 4 options, `a` = index of the correct one (0–3), vary the position of the correct answer,
- `e` — short explanation shown immediately after answering.

## Validate
```bash
node tools/validate_lessons.js content/lessons/<your-file>.js
```
Fix everything it reports. It checks counts, lengths, and runs every solution against its tests.

## C++, C#, Go tasks
`lang: "cpp" | "csharp" | "go"`, tests as for python (`input`, `expected`). The answer is compiled once by the compilers in `vendor/engines`
(`js/workspace-worker.js`, message `check`) and runs on every example. `tools/engine_run.js` does the same in headless Chromium for the
builder and the validator. Limits and rules: docs/HELPER_BRIEF.md, section about these courses.
