// Interface strings added in v0.2 (code editor, instant quiz feedback, "finish for today").
(function () {
  const X = {};
  X.en = {
    lockedNeed: "First pass lesson {n}: “{title}”. Lessons open one after another.",
    lockedSoon: "Lesson {n} “{title}” is still being prepared. Lessons open one after another.",
    goToLesson: "Go to the lesson", solve: "Solve", checkSolution: "Check solution", resetCode: "Reset code",
    loadingPython: "Loading Python… (first time only)", allTestsPassed: "All examples passed — task solved!",
    testsFailed: "Passed {a} of {b} examples", example: "Example {n}", inputLbl: "Input", expectedLbl: "Expected output", actualLbl: "Your output",
    solved: "Solved", autoCheck: "Auto-check",
    passReq: "To pass the lesson: solve all auto-checked tasks and pass the quiz.",
    needQuiz: "Pass the quiz ({n} of 10)", needTasks: "Solve tasks: {list}",
    correct: "Correct!", incorrect: "Incorrect.", quizDone: "Quiz passed!",
    translationMissing: "This lesson is not translated into the selected language yet — showing the Russian version.",
    endDay: "Finish for today", endDayTitle: "Finish learning for today?", endDayText: "All your progress is saved. You can continue any time.",
    endDaySaved: "Your progress is saved. See you next time!", goodbye: "Great work, {name}!", todayStats: "Today",
    continueLearning: "Continue learning", minutesToday: "Minutes of study", tasksSolved: "Tasks solved",
    act_quiz: "Passed the quiz", act_check: "Checked a solution", act_endday: "Finished for today"
  };
  X.ru = {
    lockedNeed: "Сначала пройдите урок {n}: «{title}». Уроки открываются по порядку.",
    lockedSoon: "Урок {n} «{title}» ещё готовится. Уроки открываются по порядку.",
    goToLesson: "Перейти к уроку", solve: "Решить", checkSolution: "Проверить решение", resetCode: "Сбросить код",
    loadingPython: "Загрузка Python… (только в первый раз)", allTestsPassed: "Все примеры пройдены — задача решена!",
    testsFailed: "Пройдено {a} из {b} примеров", example: "Пример {n}", inputLbl: "Ввод", expectedLbl: "Ожидаемый вывод", actualLbl: "Ваш вывод",
    solved: "Решено", autoCheck: "Автопроверка",
    passReq: "Чтобы пройти урок: решите все задачи с автопроверкой и сдайте тест.",
    needQuiz: "Сдайте тест ({n} из 10)", needTasks: "Решите задачи: {list}",
    correct: "Верно!", incorrect: "Неверно.", quizDone: "Тест сдан!",
    translationMissing: "Этот урок ещё не переведён на выбранный язык — показан русский вариант.",
    endDay: "Завершить на сегодня", endDayTitle: "Завершить обучение на сегодня?", endDayText: "Весь прогресс сохранён. Продолжить можно в любой момент.",
    endDaySaved: "Прогресс сохранён. До встречи!", goodbye: "Отличная работа, {name}!", todayStats: "Сегодня",
    continueLearning: "Продолжить обучение", minutesToday: "Минут занятий", tasksSolved: "Решено задач",
    act_quiz: "Сдан тест", act_check: "Проверено решение", act_endday: "Завершено на сегодня"
  };
  const T = window.I18N._tables;
  for (const lang in X) Object.assign(T[lang], X[lang]);
  window.I18N.extend = (lang, obj) => Object.assign(T[lang] || (T[lang] = {}), obj);
})();
