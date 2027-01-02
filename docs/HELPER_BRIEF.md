# Brief for lesson-writing helpers

You write lessons for "Offline Programmer", an offline web app that teaches programming. Repository:
/home/user/offline-programmer. All learner-facing text is in **Russian**, simple and friendly, full sentences.
The user's request: every course must be as detailed as possible, from absolute zero to professional.

## Read first
- `docs/LESSON_FORMAT.md` — quality bar, task statement standard, how each kind of task is checked.
- `docs/<course>-plan.txt` — the course plan. Every topic listed for your lesson gets its own `##`/`###` section with an
  explanation and an example. The learner has done only the EARLIER lessons of this plan (plus the prerequisite courses
  named in your assignment). Never use anything untaught in theory, tasks, solutions or quiz; if it is unavoidable,
  teach it first in a short section.
- `/tmp/src/basics/3-2.txt` — a finished lesson in the source format. Match its quality, tone and depth.

## Source format (tools/build_from_text.js)
One lesson = one file `/tmp/src/<course>/<lesson id>.txt`. Markers stand alone on a line:
```
@@LESSON <id>
theory in markdown-lite: ## / ###, paragraphs, "- " lists, "> " one-line tip, fenced code with a language, `code`, **bold**.
NO tables, NO numbered lists, NO links, NO images.
@@TASK
statement (plain text, no backticks or **; «…» for names)
@@LANG python            optional; python | javascript | sql | html | bash | dockerfile | yaml | text
@@STARTER                optional
@@SOLUTION
@@METHOD                 plain text: the idea, why, what to watch for
@@CASES                  python/javascript/sql: exactly 3 inputs separated by a line "---"; "(пусто)" = no input.
input                    After a line "=>" write the expected output worked out BY HAND from the statement. The builder
=>                       runs the solution and reports a mismatch. Give "=>" for every case. For sql the input is the
expected                 setup script (CREATE TABLE + INSERT). The 3 outputs must not all be equal.
@@TESTS                  html/bash/dockerfile/yaml/text: 3 lines "label :: JS check" (helpers: js/textcheck.js)
@@NOCHECK                task checked by the learner; then the statement needs «Что сделать:» and «Результат:»
@@QUIZ
? question               10 blocks separated by a blank line, one "+", three "-", one "!"
+ right
- wrong
! why
```
The statement must contain: python/javascript «Входные данные:» and «Выходные данные:» (types, ranges, exact format);
sql «Таблицы:» and «Выходные данные:»; html «Что должно быть на странице:»; bash/dockerfile/yaml/text «Что нужно написать:».

Write files with a quoted heredoc whose end marker cannot occur in the text (`<<'END_OF_LESSON'`, never `E` or `EOF`),
one or two lessons per command.

## Quality bar for each lesson
- Theory 7 000–12 000 characters (hard minimum 6 000): what it is, why it is needed, how it works, several runnable
  examples with the real output in comments, typical mistakes, tips, a short «## Итоги» list. No filler, no repetition.
- Exactly 10 tasks from easy to hard, at least 8 auto-checked. In framework/tool courses (Flask, Docker, AWS…) the
  third-party library is not available offline: check the logic with small standard-library python programs that model
  what the lesson teaches, or use `text`/`bash`/`yaml` answers. Vary the tasks: no two of the same shape in a lesson.
  numpy and pandas ARE bundled and may be used in the data/ai courses. The app runs Python 3.12.
- For bash/text/yaml checks accept every correct spelling (flag order, short/long flags, quotes, spaces), and make sure
  that a wrong answer fails. The starter must not already pass.
- Exactly 10 quiz questions about this lesson; wrong options are plausible; options have similar length.
- Facts must be right and current. If you are not sure of a flag, function, default or version, check it: run it,
  or look at the installed package. Do not write invented output.
- Security topics are taught for defence: show the vulnerable pattern, why it is dangerous and the fix.

## Check your work (cheap, from the repo root)
```bash
node tools/build_from_text.js <course> /tmp/build/<your name>.js /tmp/src/<course>/<id>.txt ...   # builds, runs all solutions
cd /tmp/build && node /home/user/offline-programmer/tools/validate_lessons.js /tmp/build/<your name>.js  # must say 0 problems
/tmp/venv/bin/python tools/check_examples.py /tmp/src/<course>/<id>.txt ...    # runs the theory examples
```
`/tmp/venv` has Flask, FastAPI, Django, DRF, SQLAlchemy, pytest, hypothesis, pandas, scikit-learn, matplotlib and more; do not
install into it. Fix everything they report; an «✗» for an example is fine only when the text itself explains the difference.
When a mistake is in a few lines, edit those lines, do not rewrite the file. Check the files you changed, not all of them.

## Rules
- Write only your own `/tmp/src/<course>/*.txt` and `/tmp/build/*`. Do not edit the repository, do not run git writes,
  do not start other agents, stop any server you start.
- Work through the lessons in order, finish each one completely before the next. If a source file of yours already
  exists and is complete, keep it and go on.
- Reply in at most 8 lines: lessons done, theory length and auto-checked tasks per lesson, the validator's summary line,
  and anything you could not verify.

## C++, C# and Go courses (cpp, csharp, go)
- The learner starts from absolute zero: no other course is required and no other language may be assumed.
- Default language of a task is the language of the course. The learner writes a complete program (Go: `package main`;
  C++: with its own `#include` lines and `main`; C#: top-level statements). `@@STARTER` = a skeleton that helps, in the first
  lessons always; it must compile or be obviously unfinished. Statements still need «Входные данные:»/«Выходные данные:».
- Tasks run on the app's own compilers (Clang C++23, .NET 10 / C# 14, Go 1.27) inside the browser, one file per program:
  - C++: no `std::thread`, `std::async`, no network; model threads with a simulation. Exceptions work. `<generator>` and some
    very new headers may be missing: try them.
  - C#: `Thread.Start`, `lock` contention, `Parallel.*`, `.Result`/`.Wait()` do not work (one thread); `async`/`await`, `Task.Run`,
    `Task.Delay`, `Channel`, `SemaphoreSlim.WaitAsync` do. Numbers print in the invariant culture. No ASP.NET, EF Core, DI container: model them.
  - Go: goroutines, channels, `sync`, `context`, `time` work. No `net`, `net/http`, `os/exec`, `testing`, `database/sql`, `embed`: model them.
  - Output to stderr is not compared. Any exit code is fine; an unhandled exception or panic fails the test.
- Theory code: use ```cpp / ```csharp / ```go for code that compiles here, ```text for everything that does not (several files, servers,
  libraries that are not available, pseudo-code). Fragments without `main` are allowed and are checked inside `main`.
  Show the output in comments (`// 5`). Input for an example: a comment `// Ввод: 5 7` (lines separated by ` / `).
  An example that must not compile contains the words «ошибка компиляции» in a comment.
- Check:
```bash
node tools/build_from_text.js go /tmp/build/<name>.js /tmp/src/go/<id>.txt ...
cd /tmp/build && node /home/user/offline-programmer/tools/validate_lessons.js /tmp/build/<name>.js
node tools/check_code_examples.js /tmp/src/go/<id>.txt ...
```
  The first two share a cache, so checking an unchanged lesson again costs nothing.
- A task without input has ONE case: `(пусто)`, `=>`, output. It is allowed only in the very first lesson of a course; elsewhere give input.
- Shorthand that saves typing (`/tmp/pp.py <course> <<'END_OF_LESSON'` reads one or more lessons and writes /tmp/src/<course>/<id>.txt):
  `@T @S @A @H @C @Q @N` = TASK, STARTER, SOLUTION, METHOD, CASES, QUIZ, NOCHECK (each alone on its line); `IN: text`, `OUT: text` =
  the two parts of a statement; `IN0` = no input; `%M fmt os` = header + imports/includes + the opening line of main
  (close the brace yourself), `%I fmt os` = the same without main. Go code is indented with real tabs.
- Model lessons for these courses: `/tmp/src/go/go-1-2.txt`, `/tmp/src/go/go-1-3.txt`. Theory length 7 000–10 000 characters.
- All checks in one command: `/tmp/ck.sh <course> <id> [<id> ...]` (build, validator, examples; must end with 0 problems and 0 замечаний).
  Check the lessons together after writing two or three of them. To fix a mistake edit the lines in /tmp/src/<course>/<id>.txt.
