// Interface strings added in v0.2 (code editor, instant quiz feedback, "finish for today").
(function () {
  const X = {};
  X.en = {
    updateLoading: "Downloading the new version… The page will reload by itself.", updateFailed: "Could not install the update. Check the internet connection and try again.",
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
    updateLoading: "Скачиваю новую версию… Страница перезагрузится сама.", updateFailed: "Не удалось установить обновление. Проверьте интернет и попробуйте ещё раз.",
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
  X.zh = {
    updateLoading: "正在下载新版本…页面会自动重新加载。", updateFailed: "无法安装更新。请检查网络连接后重试。",
    lockedNeed: "请先通过第 {n} 课：“{title}”。课程按顺序依次解锁。",
    lockedSoon: "第 {n} 课“{title}”仍在准备中。课程按顺序依次解锁。",
    goToLesson: "前往该课", solve: "解题", checkSolution: "检查答案", resetCode: "重置代码",
    loadingPython: "正在加载 Python…（仅首次）", allTestsPassed: "所有示例均已通过——题目已解决！",
    testsFailed: "通过 {a} / {b} 个示例", example: "示例 {n}", inputLbl: "输入", expectedLbl: "预期输出", actualLbl: "你的输出",
    solved: "已解决", autoCheck: "自动检查",
    passReq: "通过本课的条件：完成所有自动检查的题目，并通过测验。",
    needQuiz: "通过测验（10 题中答对 {n} 题）", needTasks: "完成题目：{list}",
    correct: "正确！", incorrect: "错误。", quizDone: "测验已通过！",
    translationMissing: "本课尚未翻译成所选语言——当前显示俄语版本。",
    endDay: "今天到此为止", endDayTitle: "结束今天的学习？", endDayText: "你的所有进度都已保存，随时可以继续。",
    endDaySaved: "进度已保存。下次见！", goodbye: "干得好，{name}！", todayStats: "今天",
    continueLearning: "继续学习", minutesToday: "学习分钟数", tasksSolved: "已解决题目",
    act_quiz: "通过测验", act_check: "检查答案", act_endday: "结束今日学习"
  };
  X.hi = {
    updateLoading: "नया संस्करण डाउनलोड हो रहा है… पेज अपने आप फिर से खुलेगा।", updateFailed: "अपडेट इंस्टॉल नहीं हो सका। इंटरनेट जाँचें और फिर कोशिश करें।",
    lockedNeed: "पहले पाठ {n} पास करें: “{title}”। पाठ एक-एक करके खुलते हैं।",
    lockedSoon: "पाठ {n} “{title}” अभी तैयार किया जा रहा है। पाठ एक-एक करके खुलते हैं।",
    goToLesson: "पाठ पर जाएँ", solve: "हल करें", checkSolution: "हल जाँचें", resetCode: "कोड रीसेट करें",
    loadingPython: "Python लोड हो रहा है… (केवल पहली बार)", allTestsPassed: "सभी उदाहरण सफल — प्रश्न हल हो गया!",
    testsFailed: "{b} में से {a} उदाहरण सफल", example: "उदाहरण {n}", inputLbl: "इनपुट", expectedLbl: "अपेक्षित आउटपुट", actualLbl: "आपका आउटपुट",
    solved: "हल हो गया", autoCheck: "स्वतः जाँच",
    passReq: "पाठ पास करने के लिए: स्वतः जाँच वाले सभी प्रश्न हल करें और क्विज़ पास करें।",
    needQuiz: "क्विज़ पास करें (10 में से {n})", needTasks: "प्रश्न हल करें: {list}",
    correct: "सही!", incorrect: "गलत।", quizDone: "क्विज़ पास!",
    translationMissing: "यह पाठ अभी चुनी गई भाषा में अनूदित नहीं है — रूसी संस्करण दिखाया जा रहा है।",
    endDay: "आज के लिए समाप्त करें", endDayTitle: "आज की पढ़ाई समाप्त करें?", endDayText: "आपकी सारी प्रगति सहेजी गई है। आप कभी भी जारी रख सकते हैं।",
    endDaySaved: "आपकी प्रगति सहेज ली गई है। फिर मिलेंगे!", goodbye: "बहुत बढ़िया, {name}!", todayStats: "आज",
    continueLearning: "पढ़ाई जारी रखें", minutesToday: "पढ़ाई के मिनट", tasksSolved: "हल किए गए प्रश्न",
    act_quiz: "क्विज़ पास किया", act_check: "हल जाँचा", act_endday: "आज के लिए समाप्त किया"
  };
  X.es = {
    updateLoading: "Descargando la nueva versión… La página se recargará sola.", updateFailed: "No se pudo instalar la actualización. Comprueba tu conexión e inténtalo de nuevo.",
    lockedNeed: "Primero aprueba la lección {n}: «{title}». Las lecciones se desbloquean en orden.",
    lockedSoon: "La lección {n} «{title}» aún se está preparando. Las lecciones se desbloquean en orden.",
    goToLesson: "Ir a la lección", solve: "Resolver", checkSolution: "Comprobar solución", resetCode: "Restablecer código",
    loadingPython: "Cargando Python… (solo la primera vez)", allTestsPassed: "Todos los ejemplos superados: ¡ejercicio resuelto!",
    testsFailed: "Superados {a} de {b} ejemplos", example: "Ejemplo {n}", inputLbl: "Entrada", expectedLbl: "Salida esperada", actualLbl: "Tu salida",
    solved: "Resuelto", autoCheck: "Corrección automática",
    passReq: "Para aprobar la lección: resuelve todos los ejercicios con corrección automática y aprueba el test.",
    needQuiz: "Aprueba el test ({n} de 10)", needTasks: "Resuelve los ejercicios: {list}",
    correct: "¡Correcto!", incorrect: "Incorrecto.", quizDone: "¡Test aprobado!",
    translationMissing: "Esta lección aún no está traducida al idioma seleccionado; se muestra la versión en ruso.",
    endDay: "Terminar por hoy", endDayTitle: "¿Terminar por hoy?", endDayText: "Todo tu progreso está guardado. Puedes continuar cuando quieras.",
    endDaySaved: "Tu progreso está guardado. ¡Hasta la próxima!", goodbye: "¡Buen trabajo, {name}!", todayStats: "Hoy",
    continueLearning: "Seguir aprendiendo", minutesToday: "Minutos de estudio", tasksSolved: "Ejercicios resueltos",
    act_quiz: "Test aprobado", act_check: "Solución comprobada", act_endday: "Sesión terminada por hoy"
  };
  X.fr = {
    updateLoading: "Téléchargement de la nouvelle version… La page se rechargera toute seule.", updateFailed: "Impossible d’installer la mise à jour. Vérifiez votre connexion et réessayez.",
    lockedNeed: "Réussissez d’abord la leçon {n} : « {title} ». Les leçons se débloquent l’une après l’autre.",
    lockedSoon: "La leçon {n} « {title} » est encore en préparation. Les leçons se débloquent l’une après l’autre.",
    goToLesson: "Aller à la leçon", solve: "Résoudre", checkSolution: "Vérifier la solution", resetCode: "Réinitialiser le code",
    loadingPython: "Chargement de Python… (première fois uniquement)", allTestsPassed: "Tous les exemples sont réussis — exercice résolu !",
    testsFailed: "Exemples réussis : {a} sur {b}", example: "Exemple {n}", inputLbl: "Entrée", expectedLbl: "Sortie attendue", actualLbl: "Votre sortie",
    solved: "Résolu", autoCheck: "Vérification automatique",
    passReq: "Pour réussir la leçon : résolvez tous les exercices à vérification automatique et réussissez le quiz.",
    needQuiz: "Réussissez le quiz ({n} sur 10)", needTasks: "Résolvez les exercices : {list}",
    correct: "Correct !", incorrect: "Incorrect.", quizDone: "Quiz réussi !",
    translationMissing: "Cette leçon n’est pas encore traduite dans la langue choisie — la version russe est affichée.",
    endDay: "Terminer pour aujourd’hui", endDayTitle: "Terminer pour aujourd’hui ?", endDayText: "Toute votre progression est enregistrée. Vous pouvez reprendre à tout moment.",
    endDaySaved: "Votre progression est enregistrée. À bientôt !", goodbye: "Excellent travail, {name} !", todayStats: "Aujourd’hui",
    continueLearning: "Continuer à apprendre", minutesToday: "Minutes d’étude", tasksSolved: "Exercices résolus",
    act_quiz: "Quiz réussi", act_check: "Solution vérifiée", act_endday: "Séance terminée pour aujourd’hui"
  };
  X.ar = {
    updateLoading: "جارٍ تنزيل الإصدار الجديد… ستُعاد تحميل الصفحة تلقائياً.", updateFailed: "تعذّر تثبيت التحديث. تحقق من الإنترنت وحاول مرة أخرى.",
    lockedNeed: "اجتز الدرس {n} أولاً: «{title}». تُفتح الدروس بالترتيب.",
    lockedSoon: "الدرس {n} «{title}» قيد الإعداد. تُفتح الدروس بالترتيب.",
    goToLesson: "الانتقال إلى الدرس", solve: "حلّ", checkSolution: "تحقق من الحل", resetCode: "إعادة ضبط الكود",
    loadingPython: "جارٍ تحميل Python… (في المرة الأولى فقط)", allTestsPassed: "نجحت جميع الأمثلة — تم حل التمرين!",
    testsFailed: "نجح {a} من {b} أمثلة", example: "مثال {n}", inputLbl: "المدخلات", expectedLbl: "المخرجات المتوقعة", actualLbl: "مخرجاتك",
    solved: "تم الحل", autoCheck: "تحقق تلقائي",
    passReq: "لاجتياز الدرس: حلّ جميع التمارين ذات التحقق التلقائي واجتز الاختبار.",
    needQuiz: "اجتز الاختبار ({n} من 10)", needTasks: "حلّ التمارين: {list}",
    correct: "صحيح!", incorrect: "غير صحيح.", quizDone: "تم اجتياز الاختبار!",
    translationMissing: "هذا الدرس غير مترجم بعد إلى اللغة المختارة — تُعرض النسخة الروسية.",
    endDay: "إنهاء لهذا اليوم", endDayTitle: "هل تريد إنهاء التعلّم لهذا اليوم؟", endDayText: "تم حفظ كل تقدّمك. يمكنك المتابعة في أي وقت.",
    endDaySaved: "تم حفظ تقدّمك. إلى اللقاء!", goodbye: "عمل رائع يا {name}!", todayStats: "اليوم",
    continueLearning: "متابعة التعلّم", minutesToday: "دقائق الدراسة", tasksSolved: "تمارين محلولة",
    act_quiz: "اجتاز الاختبار", act_check: "تحقق من حل", act_endday: "أنهى التعلّم لهذا اليوم"
  };
  X.bn = {
    updateLoading: "নতুন সংস্করণ ডাউনলোড হচ্ছে… পেজটি নিজেই আবার লোড হবে।", updateFailed: "আপডেট ইনস্টল করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।",
    lockedNeed: "আগে পাঠ {n} পাস করুন: “{title}”। পাঠগুলো একটির পর একটি খোলে।",
    lockedSoon: "পাঠ {n} “{title}” এখনও প্রস্তুত হচ্ছে। পাঠগুলো একটির পর একটি খোলে।",
    goToLesson: "পাঠে যান", solve: "সমাধান করুন", checkSolution: "সমাধান যাচাই করুন", resetCode: "কোড রিসেট করুন",
    loadingPython: "Python লোড হচ্ছে… (শুধু প্রথমবার)", allTestsPassed: "সব উদাহরণ সফল — সমস্যার সমাধান হয়েছে!",
    testsFailed: "{b}টির মধ্যে {a}টি উদাহরণ সফল", example: "উদাহরণ {n}", inputLbl: "ইনপুট", expectedLbl: "প্রত্যাশিত আউটপুট", actualLbl: "আপনার আউটপুট",
    solved: "সমাধান হয়েছে", autoCheck: "স্বয়ংক্রিয় যাচাই",
    passReq: "পাঠ পাস করতে: স্বয়ংক্রিয় যাচাইযুক্ত সব সমস্যার সমাধান করুন এবং কুইজ পাস করুন।",
    needQuiz: "কুইজ পাস করুন (১০টির মধ্যে {n}টি)", needTasks: "সমস্যাগুলোর সমাধান করুন: {list}",
    correct: "সঠিক!", incorrect: "ভুল।", quizDone: "কুইজ পাস হয়েছে!",
    translationMissing: "এই পাঠটি এখনও নির্বাচিত ভাষায় অনূদিত হয়নি — রুশ সংস্করণ দেখানো হচ্ছে।",
    endDay: "আজকের মতো শেষ করুন", endDayTitle: "আজকের মতো শেখা শেষ করবেন?", endDayText: "আপনার সব অগ্রগতি সংরক্ষিত আছে। যেকোনো সময় আবার শুরু করতে পারবেন।",
    endDaySaved: "আপনার অগ্রগতি সংরক্ষিত হয়েছে। আবার দেখা হবে!", goodbye: "দারুণ কাজ, {name}!", todayStats: "আজ",
    continueLearning: "শেখা চালিয়ে যান", minutesToday: "পড়াশোনার মিনিট", tasksSolved: "সমাধান করা সমস্যা",
    act_quiz: "কুইজ পাস", act_check: "সমাধান যাচাই", act_endday: "আজকের মতো শেষ"
  };
  X.pt = {
    updateLoading: "Baixando a nova versão… A página será recarregada sozinha.", updateFailed: "Não foi possível instalar a atualização. Verifique a internet e tente de novo.",
    lockedNeed: "Primeiro conclua a lição {n}: “{title}”. As lições são liberadas uma após a outra.",
    lockedSoon: "A lição {n} “{title}” ainda está sendo preparada. As lições são liberadas uma após a outra.",
    goToLesson: "Ir para a lição", solve: "Resolver", checkSolution: "Verificar solução", resetCode: "Redefinir código",
    loadingPython: "Carregando Python… (só na primeira vez)", allTestsPassed: "Todos os exemplos passaram — exercício resolvido!",
    testsFailed: "{a} de {b} exemplos passaram", example: "Exemplo {n}", inputLbl: "Entrada", expectedLbl: "Saída esperada", actualLbl: "Sua saída",
    solved: "Resolvido", autoCheck: "Verificação automática",
    passReq: "Para concluir a lição: resolva todos os exercícios com verificação automática e passe no teste.",
    needQuiz: "Passe no teste ({n} de 10)", needTasks: "Resolva os exercícios: {list}",
    correct: "Correto!", incorrect: "Incorreto.", quizDone: "Você passou no teste!",
    translationMissing: "Esta lição ainda não foi traduzida para o idioma selecionado — exibindo a versão em russo.",
    endDay: "Encerrar por hoje", endDayTitle: "Encerrar os estudos por hoje?", endDayText: "Todo o seu progresso está salvo. Você pode continuar quando quiser.",
    endDaySaved: "Seu progresso foi salvo. Até a próxima!", goodbye: "Ótimo trabalho, {name}!", todayStats: "Hoje",
    continueLearning: "Continuar aprendendo", minutesToday: "Minutos de estudo", tasksSolved: "Exercícios resolvidos",
    act_quiz: "Teste aprovado", act_check: "Solução verificada", act_endday: "Estudos encerrados por hoje"
  };
  X.ur = {
    updateLoading: "نیا ورژن ڈاؤن لوڈ ہو رہا ہے… صفحہ خود دوبارہ لوڈ ہو جائے گا۔", updateFailed: "اپ ڈیٹ انسٹال نہیں ہو سکی۔ انٹرنیٹ چیک کریں اور دوبارہ کوشش کریں۔",
    lockedNeed: "پہلے سبق {n} پاس کریں: “{title}”۔ اسباق ایک کے بعد ایک کھلتے ہیں۔",
    lockedSoon: "سبق {n} “{title}” ابھی تیار ہو رہا ہے۔ اسباق ایک کے بعد ایک کھلتے ہیں۔",
    goToLesson: "سبق پر جائیں", solve: "حل کریں", checkSolution: "حل چیک کریں", resetCode: "کوڈ ری سیٹ کریں",
    loadingPython: "Python لوڈ ہو رہا ہے… (صرف پہلی بار)", allTestsPassed: "تمام مثالیں کامیاب — سوال حل ہو گیا!",
    testsFailed: "{b} میں سے {a} مثالیں کامیاب", example: "مثال {n}", inputLbl: "ان پٹ", expectedLbl: "متوقع آؤٹ پٹ", actualLbl: "آپ کا آؤٹ پٹ",
    solved: "حل ہو گیا", autoCheck: "خودکار جانچ",
    passReq: "سبق پاس کرنے کے لیے: خودکار جانچ والے تمام سوالات حل کریں اور کوئز پاس کریں۔",
    needQuiz: "کوئز پاس کریں (10 میں سے {n})", needTasks: "سوالات حل کریں: {list}",
    correct: "درست!", incorrect: "غلط۔", quizDone: "کوئز پاس ہو گیا!",
    translationMissing: "یہ سبق ابھی منتخب زبان میں ترجمہ نہیں ہوا — روسی ورژن دکھایا جا رہا ہے۔",
    endDay: "آج کے لیے ختم کریں", endDayTitle: "آج کی پڑھائی ختم کریں؟", endDayText: "آپ کی تمام پیش رفت محفوظ ہے۔ آپ کسی بھی وقت جاری رکھ سکتے ہیں۔",
    endDaySaved: "آپ کی پیش رفت محفوظ ہو گئی۔ پھر ملیں گے!", goodbye: "بہت خوب، {name}!", todayStats: "آج",
    continueLearning: "پڑھائی جاری رکھیں", minutesToday: "پڑھائی کے منٹ", tasksSolved: "حل شدہ سوالات",
    act_quiz: "کوئز پاس کیا", act_check: "حل چیک کیا", act_endday: "آج کے لیے ختم کیا"
  };
  X.tg = {
    updateLoading: "Версияи нав бор карда мешавад… Саҳифа худаш аз нав кушода мешавад.", updateFailed: "Навсозӣ насб нашуд. Интернетро санҷед ва бори дигар кӯшиш кунед.",
    lockedNeed: "Аввал дарси {n}-ро гузаред: «{title}». Дарсҳо пай дар пай кушода мешаванд.",
    lockedSoon: "Дарси {n} «{title}» ҳоло омода мешавад. Дарсҳо пай дар пай кушода мешаванд.",
    goToLesson: "Ба дарс гузаштан", solve: "Ҳал кардан", checkSolution: "Санҷидани ҳал", resetCode: "Барқарор кардани код",
    loadingPython: "Python бор карда мешавад… (танҳо бори аввал)", allTestsPassed: "Ҳамаи мисолҳо гузаштанд — масъала ҳал шуд!",
    testsFailed: "Аз {b} мисол {a} гузашт", example: "Мисоли {n}", inputLbl: "Вуруд", expectedLbl: "Хуруҷи интизоршаванда", actualLbl: "Хуруҷи шумо",
    solved: "Ҳал шуд", autoCheck: "Санҷиши худкор",
    passReq: "Барои гузаштани дарс: ҳамаи масъалаҳои дорои санҷиши худкорро ҳал кунед ва тестро супоред.",
    needQuiz: "Тестро супоред ({n} аз 10)", needTasks: "Масъалаҳоро ҳал кунед: {list}",
    correct: "Дуруст!", incorrect: "Нодуруст.", quizDone: "Тест супорида шуд!",
    translationMissing: "Ин дарс ҳанӯз ба забони интихобшуда тарҷума нашудааст — варианти русӣ нишон дода мешавад.",
    endDay: "Барои имрӯз анҷом додан", endDayTitle: "Омӯзишро барои имрӯз анҷом медиҳед?", endDayText: "Ҳамаи пешрафти шумо нигоҳ дошта шуд. Ҳар вақт метавонед идома диҳед.",
    endDaySaved: "Пешрафти шумо нигоҳ дошта шуд. То дидор!", goodbye: "Офарин, {name}!", todayStats: "Имрӯз",
    continueLearning: "Идомаи омӯзиш", minutesToday: "Дақиқаҳои машғулият", tasksSolved: "Масъалаҳои ҳалшуда",
    act_quiz: "Тест супорида шуд", act_check: "Ҳал санҷида шуд", act_endday: "Барои имрӯз анҷом ёфт"
  };
  X.uz = {
    updateLoading: "Yangi versiya yuklanmoqda… Sahifa o‘zi qayta ochiladi.", updateFailed: "Yangilanishni o‘rnatib bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.",
    lockedNeed: "Avval {n}-darsni o‘ting: “{title}”. Darslar ketma-ket ochiladi.",
    lockedSoon: "{n}-dars “{title}” hali tayyorlanmoqda. Darslar ketma-ket ochiladi.",
    goToLesson: "Darsga o‘tish", solve: "Yechish", checkSolution: "Yechimni tekshirish", resetCode: "Kodni tiklash",
    loadingPython: "Python yuklanmoqda… (faqat birinchi marta)", allTestsPassed: "Barcha misollardan o‘tildi — masala yechildi!",
    testsFailed: "{b} ta misoldan {a} tasi o‘tdi", example: "{n}-misol", inputLbl: "Kiritish", expectedLbl: "Kutilgan natija", actualLbl: "Sizning natijangiz",
    solved: "Yechildi", autoCheck: "Avtotekshiruv",
    passReq: "Darsdan o‘tish uchun: avtotekshiruvli barcha masalalarni yeching va testdan o‘ting.",
    needQuiz: "Testdan o‘ting (10 tadan {n} ta)", needTasks: "Masalalarni yeching: {list}",
    correct: "To‘g‘ri!", incorrect: "Noto‘g‘ri.", quizDone: "Testdan o‘tildi!",
    translationMissing: "Bu dars hali tanlangan tilga tarjima qilinmagan — rus tilidagi varianti ko‘rsatilmoqda.",
    endDay: "Bugunga yakunlash", endDayTitle: "Bugungi mashg‘ulotni yakunlaysizmi?", endDayText: "Barcha natijalaringiz saqlandi. Istalgan vaqtda davom ettirishingiz mumkin.",
    endDaySaved: "Natijalaringiz saqlandi. Ko‘rishguncha!", goodbye: "Ajoyib ish, {name}!", todayStats: "Bugun",
    continueLearning: "O‘qishni davom ettirish", minutesToday: "Mashg‘ulot daqiqalari", tasksSolved: "Yechilgan masalalar",
    act_quiz: "Testdan o‘tildi", act_check: "Yechim tekshirildi", act_endday: "Bugungi mashg‘ulot yakunlandi"
  };
  X.kk = {
    updateLoading: "Жаңа нұсқа жүктелуде… Бет өзі қайта ашылады.", updateFailed: "Жаңартуды орнату мүмкін болмады. Интернетті тексеріп, қайталап көріңіз.",
    lockedNeed: "Алдымен {n}-сабақты өтіңіз: «{title}». Сабақтар ретімен ашылады.",
    lockedSoon: "{n}-сабақ «{title}» әлі дайындалуда. Сабақтар ретімен ашылады.",
    goToLesson: "Сабаққа өту", solve: "Шешу", checkSolution: "Шешімді тексеру", resetCode: "Кодты қалпына келтіру",
    loadingPython: "Python жүктелуде… (тек алғашқы рет)", allTestsPassed: "Барлық мысалдан өтті — есеп шешілді!",
    testsFailed: "{b} мысалдан {a} өтті", example: "{n}-мысал", inputLbl: "Кіріс", expectedLbl: "Күтілетін шығыс", actualLbl: "Сіздің шығысыңыз",
    solved: "Шешілді", autoCheck: "Автотексеру",
    passReq: "Сабақтан өту үшін: автотексерілетін барлық есептерді шешіп, тесттен өтіңіз.",
    needQuiz: "Тесттен өтіңіз (10 ішінен {n})", needTasks: "Есептерді шешіңіз: {list}",
    correct: "Дұрыс!", incorrect: "Қате.", quizDone: "Тест тапсырылды!",
    translationMissing: "Бұл сабақ әлі таңдалған тілге аударылмаған — орысша нұсқасы көрсетілуде.",
    endDay: "Бүгінге аяқтау", endDayTitle: "Бүгінгі оқуды аяқтайсыз ба?", endDayText: "Барлық прогресіңіз сақталды. Кез келген уақытта жалғастыра аласыз.",
    endDaySaved: "Прогресіңіз сақталды. Кездескенше!", goodbye: "Керемет жұмыс, {name}!", todayStats: "Бүгін",
    continueLearning: "Оқуды жалғастыру", minutesToday: "Сабақ минуттары", tasksSolved: "Шешілген есептер",
    act_quiz: "Тест тапсырылды", act_check: "Шешім тексерілді", act_endday: "Бүгінге аяқталды"
  };
  const T = window.I18N._tables;
  for (const lang in X) Object.assign(T[lang], X[lang]);
  window.I18N.extend = (lang, obj) => Object.assign(T[lang] || (T[lang] = {}), obj);
})();
