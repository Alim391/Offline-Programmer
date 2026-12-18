# Brief for lesson-writing helpers

You write lesson content for "Offline Programmer", an offline web app for learning programming
(plain HTML/CSS/JS, no build). Project root: /home/user/op. Learners are Russian-speaking; ALL learner-facing
text must be in Russian.

Read first, carefully:
- docs/LESSON_FORMAT.md — exact lesson format and quality bar. Follow it strictly.
- content/catalog.js — course plans. For each of your lesson ids take the title and the `topics` the lesson MUST
  cover (every topic gets its own `##`/`###` section). Lessons with an empty topic list: cover the title's subject
  thoroughly. Look at the ids BEFORE yours in the same course to know what the learner already studied, and
  only rely on that (introduce anything new briefly in the theory before tasks use it).
- content/registry.js — how markdown-lite `body` is rendered (only the listed syntax works).
- Optionally look at an existing finished lesson file of the same course in content/lessons/ for style.

The user's rules (2026-12-17, strict):
- The learner starts from ABSOLUTE ZERO. Never use in theory examples, tasks, starter code, solutions or quiz
  anything that is not taught in an earlier lesson of the course plan (catalog order) or in this lesson's own
  theory. Read the topic lists of all earlier lessons of the course to know what is allowed.
- Course «python» = «Python с нуля до Junior» (plan: docs/python-junior-plan.txt, 20 blocks, ids pyj-B-N, the user's
  own topic order — follow it strictly). The very first lessons teach what programming is, print(), input()...;
  a lesson may only use topics of EARLIER pyj lessons and its own topics. Example: string methods (block 5) come
  before if/else (block 7) and loops (block 8), so block 5 tasks print results directly (True/False, numbers,
  strings) without if or loops; «Перебор строки» (pyj-5-3) introduces a minimal `for ch in s` itself.
  Course «python-pro» = «Продвинутый Python» (plan: docs/python-advanced-plan.txt, ids pya-B-N): everything from
  the junior course is allowed, plus earlier pya lessons.
- Old Python/OOP lessons (an earlier plan) are kept in docs/drafts/old-python/*.js. You MAY reuse their theory
  text, examples, tasks and quiz questions when the topic matches — but adapt them to the new order and rules.
- Every task statement follows the «Task statement standard» in docs/LESSON_FORMAT.md («Входные данные:» and
  «Выходные данные:» parts, etc.). The validator enforces it.

Lessons learned from earlier helpers:
- Task `q`, `method`, `solution` and all quiz text are shown as plain escaped text (newlines kept), NOT markdown.
  Don't use backticks/bold there; use «…» for inline code names.
- Writing the JS file through a small generator script kept OUTSIDE the project (e.g. /tmp/<name>/) is the easiest
  way to get escaping right (template literal: escape \ ` and ${). Compute `expected` outputs by running the
  reference solutions, and make the 3 tests produce different outputs so hard-coded answers fail.
- JavaScript checker prints non-strings with JSON.stringify (NaN → null): print via template strings when needed.
- SQL checker shows the rows of the last statement that returned rows; make the final SELECT return ≥ 1 row,
  avoid float results, always ORDER BY.
- HTML checks are not run by the validator; verify them yourself (e.g. jsdom installed under /tmp, not in the project).
- Auto-checked Python tasks use only the standard library (sqlite3, decimal, hashlib, lzma and the rest of the
  stdlib work offline in the browser). Exception: numpy and pandas are bundled and may be used in the data/AI courses.

Rules:
- Create only the file(s) named in your assignment (and delete an old file only if the assignment says so).
  Do not edit any other file. Do not run git commands.
- Run `node tools/validate_lessons.js <your files>` from /home/user/op and fix everything until it reports 0 problems.
- Reply briefly: files written, lesson ids, body length per lesson, auto-checked tasks per lesson, validator summary line.
