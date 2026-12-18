# Brief for lesson auditors (fix existing lessons)

Project root: /home/user/op ("Offline Programmer", offline app for learning programming; Russian-speaking learners,
ALL learner-facing text in Russian). Read docs/HELPER_BRIEF.md and docs/LESSON_FORMAT.md first — they define the
format and the user's strict rules. Then read content/catalog.js for the course plan ORDER and topic lists.

The user (the app's owner) complained:
1. Early lessons explain badly and "start from the middle"; tasks use things not taught yet
   (e.g. f-strings or split() in the first lessons).
2. Task statements are unclear: they don't say exactly what is given on input and what must be printed.

Your job for each lesson in your assigned file(s):
- Rewrite EVERY task `q` to the «Task statement standard» (What to do / «Входные данные:» / «Выходные данные:»,
  or the SQL / HTML / check:false variants). Be concrete: number of lines, types, ranges, exact output format.
  Make sure the statement matches the tests exactly (e.g. if the expected output has «Да», say «Да»).
- Check theory examples, tasks, starter code, solutions and quiz questions against the plan order: anything that
  uses a construct taught only in a LATER lesson must be rewritten to use only earlier material (or the construct
  must be taught in this lesson's theory first). Simplify the task if needed; keep it useful.
- If a lesson was moved in the plan (python-4-2 «Переменные — часть 2» now comes right after python-33
  «Область видимости»), adapt it to its new place (it can now use functions; avoid duplicating python-33).
- Improve weak theory where it jumps ahead or skips basics: explain from zero in simple words, with examples
  and their output. Keep body ≥ 6000 chars and every catalog topic covered.
- Keep ids, exactly 10 tasks (3 tests each for auto-checked ones), 10 quiz questions with explanations.
  Recompute `expected` by running reference solutions; keep 3 tests with different outputs where possible.
- Easiest way to edit: a script under /tmp/<your-name>/ that loads the file with node `vm`
  (define `addLessons` in the context to capture the array), changes the objects, and writes the file back
  as `addLessons("<course>", <JSON>);` (JSON strings are valid JS; keep the same course id and file name).
- Edit only your assigned files. No git commands. Validate:
  `node tools/validate_lessons.js <your files>` must report 0 problems.
- Reply briefly: per lesson, what you changed (statements, removed ahead-of-plan constructs, theory fixes) and
  the validator summary line.
