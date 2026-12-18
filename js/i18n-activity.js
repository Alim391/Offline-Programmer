// v0.4 keys: study-time activity chart in the profile.
(function () {
  const X = {
    en: { studyTime: "Study time", last30: "Last 30 days", hShort: "h", mShort: "min", less: "Less", more: "More", totalTime: "Total time" },
    zh: { studyTime: "学习时间", last30: "最近30天", hShort: "小时", mShort: "分钟", less: "少", more: "多", totalTime: "总时间" },
    hi: { studyTime: "अध्ययन समय", last30: "पिछले 30 दिन", hShort: "घं", mShort: "मि", less: "कम", more: "अधिक", totalTime: "कुल समय" },
    es: { studyTime: "Tiempo de estudio", last30: "Últimos 30 días", hShort: "h", mShort: "min", less: "Menos", more: "Más", totalTime: "Tiempo total" },
    fr: { studyTime: "Temps d'étude", last30: "30 derniers jours", hShort: "h", mShort: "min", less: "Moins", more: "Plus", totalTime: "Temps total" },
    ar: { studyTime: "وقت الدراسة", last30: "آخر 30 يومًا", hShort: "س", mShort: "د", less: "أقل", more: "أكثر", totalTime: "الوقت الإجمالي" },
    bn: { studyTime: "পড়াশোনার সময়", last30: "শেষ ৩০ দিন", hShort: "ঘ", mShort: "মি", less: "কম", more: "বেশি", totalTime: "মোট সময়" },
    pt: { studyTime: "Tempo de estudo", last30: "Últimos 30 dias", hShort: "h", mShort: "min", less: "Menos", more: "Mais", totalTime: "Tempo total" },
    ru: { studyTime: "Время учёбы", last30: "Последние 30 дней", hShort: "ч", mShort: "мин", less: "Меньше", more: "Больше", totalTime: "Всего времени" },
    ur: { studyTime: "مطالعے کا وقت", last30: "پچھلے 30 دن", hShort: "گھ", mShort: "منٹ", less: "کم", more: "زیادہ", totalTime: "کل وقت" },
    tg: { studyTime: "Вақти таҳсил", last30: "30 рӯзи охир", hShort: "соат", mShort: "дақ", less: "Камтар", more: "Бештар", totalTime: "Ҳамагӣ вақт" },
    uz: { studyTime: "O'qish vaqti", last30: "Oxirgi 30 kun", hShort: "soat", mShort: "daq", less: "Kamroq", more: "Ko'proq", totalTime: "Jami vaqt" },
    kk: { studyTime: "Оқу уақыты", last30: "Соңғы 30 күн", hShort: "сағ", mShort: "мин", less: "Аз", more: "Көп", totalTime: "Барлық уақыт" }
  };
  for (const lang in X) window.I18N.extend(lang, X[lang]);
})();
