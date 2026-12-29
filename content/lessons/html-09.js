addLessons("html", [
 {
  "id": "html-8-2",
  "body": "## ARIA: мощно, но осторожно\nМы уже знакомы с основами: `aria-label`, `aria-hidden`, `aria-expanded`. Теперь разберёмся, как всё это устроено, и соберём настоящие шаблоны. Начнём с важного: исследования сайтов из года в год показывают, что на страницах **с** ARIA ошибок доступности в среднем больше, чем без неё. Причина простая: неправильная ARIA хуже никакой.\n\n## Дерево доступности\nКроме обычного дерева документа, браузер строит **дерево доступности** — то, что получает экранный диктор. У каждого узла есть:\n- **роль** — что это: кнопка, ссылка, заголовок;\n- **имя** — как называется: «Отправить»;\n- **состояние** — что с ним сейчас: нажата, свёрнута, недоступна;\n- **описание** — дополнительное пояснение.\n\nЭлемент `<button>Отправить</button>` даёт роль и имя сам. Увидеть это дерево можно в DevTools: вкладка Elements, раздел Accessibility.\n\nARIA меняет **только дерево доступности**. Она не добавляет ни внешнего вида, ни поведения: `<div role=\"button\">` не станет нажиматься с клавиатуры.\n\n## Пять правил ARIA\n- Есть подходящий элемент HTML — берите его, а не ARIA.\n- Не меняйте смысл готовых элементов: `<h2 role=\"button\">` лишит страницу заголовка.\n- Всё интерактивное должно работать с клавиатуры.\n- Не прячьте от диктора то, на что можно попасть клавишей Tab: ни `aria-hidden=\"true\"`, ни `role=\"none\"` на кнопках и ссылках.\n- У каждого интерактивного элемента должно быть имя.\n\n## Доступное имя: откуда оно берётся\nБраузер ищет имя по порядку и берёт первое найденное:\n- `aria-labelledby` — текст других элементов по их `id`;\n- `aria-label` — строка в атрибуте;\n- родной способ: `<label>` у поля, `alt` у картинки, `<caption>` у таблицы, `<legend>` у группы, текст у кнопки и ссылки;\n- `title` — последний шанс.\n\n### Собираем имя из нескольких частей\n```html\n<h3 id=\"tea-1\">Зелёный чай</h3>\n<a id=\"more-1\" href=\"tea-1.html\" aria-labelledby=\"more-1 tea-1\">Подробнее</a>\n```\nДиктор прочитает «Подробнее Зелёный чай», а на экране останется короткая ссылка. `aria-labelledby` может ссылаться и на сам элемент.\n\n### Имя должно содержать видимый текст\nНекоторые люди управляют компьютером голосом: «нажми Отправить». Если на кнопке написано «Отправить», а в `aria-label` — «Послать форму», команда не сработает. Видимый текст всегда должен входить в имя.\n\n`aria-label` не работает на обычных `<div>`, `<span>` и `<p>` без роли: называть там нечего.\n\n## Роли\nБольшинство ролей уже встроено: у `<nav>` — `navigation`, у `<main>` — `main`, у `<ul>` — `list`. Писать `<nav role=\"navigation\">` не нужно.\n\nРоли понадобятся там, где элемента HTML нет:\n- `tablist`, `tab`, `tabpanel` — вкладки;\n- `switch` — переключатель «вкл/выкл»;\n- `alert`, `status` — сообщения;\n- `region` — важная область с именем;\n- `group` — группа элементов;\n- `none` — убрать роль у элемента, нужного только для оформления.\n\nБерясь за роль, вы **обещаете** и её поведение. Например, `role=\"menu\"` — это меню программы с управлением стрелками, а не навигация сайта. Для меню сайта хватает `<nav>` и списка.\n\n## Состояния и свойства\n- `aria-expanded=\"true/false\"` — раскрыто ли то, чем управляет кнопка;\n- `aria-pressed` — нажата ли кнопка-переключатель;\n- `aria-checked` — отмечен ли переключатель;\n- `aria-selected` — выбрана ли вкладка;\n- `aria-current` — текущий элемент: `page`, `step`, `date`;\n- `aria-disabled` — недоступно, но фокус получить можно;\n- `aria-controls` — `id` управляемого блока;\n- `aria-required`, `aria-invalid` — у полей;\n- `aria-busy` — содержимое обновляется.\n\nВ отличие от `hidden`, это **не** логические атрибуты: `aria-expanded` без значения не работает. Пишите `true` или `false` полностью. И меняться они должны вместе со страницей, это делает скрипт.\n\n## Шаблон: вкладки\n```html\n<div role=\"tablist\" aria-label=\"О товаре\">\n  <button type=\"button\" role=\"tab\" id=\"tab-1\" aria-selected=\"true\" aria-controls=\"panel-1\">Описание</button>\n  <button type=\"button\" role=\"tab\" id=\"tab-2\" aria-selected=\"false\" aria-controls=\"panel-2\" tabindex=\"-1\">Отзывы</button>\n</div>\n<div role=\"tabpanel\" id=\"panel-1\" aria-labelledby=\"tab-1\" tabindex=\"0\">\n  <p>Чай весеннего сбора.</p>\n</div>\n<div role=\"tabpanel\" id=\"panel-2\" aria-labelledby=\"tab-2\" tabindex=\"0\" hidden>\n  <p>Пока нет отзывов.</p>\n</div>\n```\n- `tablist` — ряд вкладок с именем;\n- у каждой `tab` — связь со своей панелью и состояние `aria-selected`;\n- панель названа своей вкладкой;\n- закрытая панель спрятана через `hidden`;\n- `tabindex=\"-1\"` убирает невыбранные вкладки из обхода клавишей Tab: между вкладками ходят стрелками.\n\nРазметка готова, а переключение и стрелки добавит JavaScript. Если скрипта не будет, возьмите `<details>`.\n\n## Шаблон: переключатель\n```html\n<button type=\"button\" role=\"switch\" aria-checked=\"false\">Тёмная тема</button>\n```\nДиктор скажет: «Тёмная тема, переключатель, выключено». Другой способ, где часть работы сделает браузер: `<input type=\"checkbox\" role=\"switch\">`.\n\n## Живые области\nДиктор читает то, где находится человек. Если сообщение появилось в другом месте, он его не заметит. Живая область решает это:\n- `role=\"status\"` (или `aria-live=\"polite\"`) — дождаться паузы и прочитать: «Товар добавлен»;\n- `role=\"alert\"` (или `aria-live=\"assertive\"`) — прервать и прочитать немедленно: «Соединение потеряно»;\n- `aria-atomic=\"true\"` — читать область целиком, а не только изменённую часть.\n```html\n<p role=\"status\"></p>\n```\nОбласть должна **уже быть** на странице пустой, а текст в неё вставляют потом. `alert` приберегите для действительно срочного.\n\n## Ошибки в формах\n```html\n<div role=\"alert\">\n  <h2>Проверьте форму</h2>\n  <ul>\n    <li><a href=\"#email\">Почта: нет знака @</a></li>\n  </ul>\n</div>\n\n<label for=\"email\">Почта</label>\n<input type=\"email\" id=\"email\" name=\"email\" aria-invalid=\"true\" aria-describedby=\"email-err\">\n<p id=\"email-err\">Введите адрес с @, например anna@example.com</p>\n```\nВверху — список ошибок со ссылками на поля, рядом с полем — подробность. `aria-describedby` связывает поле с пояснением. Если пояснений два, `id` перечисляют через пробел.\n\n## Скрыть, но не от всех\n- `hidden` — скрыто **от всех**;\n- `aria-hidden=\"true\"` — видно на экране, но скрыто от диктора: украшения, повторы;\n- «только для диктора» — текст прячут специальным CSS-классом, его часто называют `visually-hidden`.\n```html\n<button type=\"button\"><span aria-hidden=\"true\">★</span> В избранное</button>\n```\n\n## Типичные ошибки\n- `role=\"button\"` на `<div>` без поддержки клавиатуры.\n- `aria-label` повторяет видимый текст или противоречит ему.\n- Ссылка `aria-labelledby` на несуществующий `id`.\n- `aria-hidden=\"true\"` на блоке с кнопками внутри.\n- `role=\"menu\"` для навигации сайта.\n- `aria-expanded`, который никогда не меняется.",
  "tasks": [
   {
    "q": "Уберите лишнюю и вредную ARIA из стартового кода, сохранив смысл.\n\nЧто должно быть на странице:\n- <nav> без атрибута role, внутри ссылка «Каталог»;\n- заголовок <h2> «Новости» без атрибута role;\n- настоящая кнопка <button> типа button с текстом «Обновить» вместо <div>.",
    "lang": "html",
    "starter": "<nav role=\"navigation\"><a href=\"catalog.html\">Каталог</a></nav>\n<h2 role=\"button\">Новости</h2>\n<div role=\"button\">Обновить</div>",
    "solution": "<nav><a href=\"catalog.html\">Каталог</a></nav>\n<h2>Новости</h2>\n<button type=\"button\">Обновить</button>",
    "method": "У <nav> роль уже есть. role=\"button\" на заголовке стирает его из структуры. А <div> не нажимается с клавиатуры, какую бы роль ему ни дали.",
    "tests": [
     {
      "check": "doc.querySelector('nav a')?.textContent.trim() === 'Каталог' && !doc.querySelector('nav').hasAttribute('role')",
      "label": "У nav нет лишней роли"
     },
     {
      "check": "doc.querySelector('h2')?.textContent.trim() === 'Новости' && !doc.querySelector('h2').hasAttribute('role')",
      "label": "Заголовок снова заголовок"
     },
     {
      "check": "doc.querySelector('button')?.textContent.trim() === 'Обновить' && doc.querySelector('button').type === 'button' && doc.querySelector('div[role]') === null",
      "label": "«Обновить» — настоящая кнопка"
     }
    ]
   },
   {
    "q": "Сделайте ссылки «Подробнее» понятными, не меняя видимый текст.\n\nЧто должно быть на странице:\n- два заголовка <h3>: «Зелёный чай» и «Чёрный чай», у каждого свой id;\n- после каждого ссылка с видимым текстом «Подробнее»;\n- имя каждой ссылки через aria-labelledby собрано из неё самой и её заголовка (в таком порядке).",
    "lang": "html",
    "starter": "<h3>Зелёный чай</h3>\n<a href=\"green.html\">Подробнее</a>\n<h3>Чёрный чай</h3>\n<a href=\"black.html\">Подробнее</a>",
    "solution": "<h3 id=\"green\">Зелёный чай</h3>\n<a id=\"more-green\" href=\"green.html\" aria-labelledby=\"more-green green\">Подробнее</a>\n<h3 id=\"black\">Чёрный чай</h3>\n<a id=\"more-black\" href=\"black.html\" aria-labelledby=\"more-black black\">Подробнее</a>",
    "method": "aria-labelledby принимает несколько id, и один из них может принадлежать самому элементу. Получится «Подробнее Зелёный чай».",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('a')].map(a => a.textContent.trim()).join() === 'Подробнее,Подробнее'",
      "label": "Видимый текст ссылок прежний"
     },
     {
      "check": "(doc.querySelectorAll('a')[0]?.getAttribute('aria-labelledby') || '').trim().split(/\\s+/).map(i => doc.getElementById(i)?.textContent.trim()).join(' ') === 'Подробнее Зелёный чай'",
      "label": "Имя первой — «Подробнее Зелёный чай»"
     },
     {
      "check": "(doc.querySelectorAll('a')[1]?.getAttribute('aria-labelledby') || '').trim().split(/\\s+/).map(i => doc.getElementById(i)?.textContent.trim()).join(' ') === 'Подробнее Чёрный чай'",
      "label": "Имя второй — «Подробнее Чёрный чай»"
     }
    ]
   },
   {
    "q": "Сделайте кнопку-переключатель тёмной темы.\n\nЧто должно быть на странице:\n- <button> типа button с текстом «Тёмная тема»;\n- роль переключателя (switch);\n- состояние: выключено.",
    "lang": "html",
    "starter": "",
    "solution": "<button type=\"button\" role=\"switch\" aria-checked=\"false\">Тёмная тема</button>",
    "method": "Состояние пишут полностью: aria-checked=\"false\". Текст кнопки не меняется при переключении, меняется только состояние.",
    "tests": [
     {
      "check": "doc.querySelector('button')?.textContent.trim() === 'Тёмная тема' && doc.querySelector('button').type === 'button'",
      "label": "Кнопка «Тёмная тема»"
     },
     {
      "check": "doc.querySelector('button')?.getAttribute('role') === 'switch'",
      "label": "Роль switch"
     },
     {
      "check": "doc.querySelector('button')?.getAttribute('aria-checked') === 'false'",
      "label": "Состояние «выключено»"
     }
    ]
   },
   {
    "q": "Подготовьте две области для сообщений: спокойную и срочную.\n\nЧто должно быть на странице:\n- пустой абзац <p> с id, равным cart-msg, для сообщений вроде «Товар добавлен» (role, равный status);\n- пустой абзац <p> с id, равным error-msg, для срочных ошибок (role, равный alert).",
    "lang": "html",
    "starter": "",
    "solution": "<p id=\"cart-msg\" role=\"status\"></p>\n<p id=\"error-msg\" role=\"alert\"></p>",
    "method": "Области пустые: текст в них позже вставит скрипт, и диктор прочитает его сам. status ждёт паузы, alert прерывает чтение.",
    "tests": [
     {
      "check": "doc.querySelector('p#cart-msg')?.getAttribute('role') === 'status'",
      "label": "Спокойная область status"
     },
     {
      "check": "doc.querySelector('p#error-msg')?.getAttribute('role') === 'alert'",
      "label": "Срочная область alert"
     },
     {
      "check": "doc.querySelectorAll('p[role]').length === 2 && [...doc.querySelectorAll('p[role]')].every(p => p.textContent.trim() === '')",
      "label": "Обе пока пустые"
     }
    ]
   },
   {
    "q": "Исправьте состояния ARIA: они записаны как логические атрибуты и поэтому не работают.\n\nЧто должно быть на странице:\n- кнопка «Фильтры»: aria-expanded со значением false и aria-controls с id блока;\n- кнопка «Избранное»: aria-pressed со значением true;\n- блок с id, равным filters, скрыт атрибутом hidden.",
    "lang": "html",
    "starter": "<button type=\"button\" aria-controls=\"filters\" aria-expanded>Фильтры</button>\n<button type=\"button\" aria-pressed>Избранное</button>\n<div id=\"filters\" hidden>Цена, сорт, вес</div>",
    "solution": "<button type=\"button\" aria-controls=\"filters\" aria-expanded=\"false\">Фильтры</button>\n<button type=\"button\" aria-pressed=\"true\">Избранное</button>\n<div id=\"filters\" hidden>Цена, сорт, вес</div>",
    "method": "hidden — логический атрибут HTML, ему значение не нужно. Атрибутам aria- значение true или false обязательно.",
    "tests": [
     {
      "check": "((b) => b?.getAttribute('aria-expanded') === 'false' && b.getAttribute('aria-controls') === 'filters')([...doc.querySelectorAll('button')].find(b => b.textContent.trim() === 'Фильтры'))",
      "label": "«Фильтры»: свёрнуто, управляет блоком filters"
     },
     {
      "check": "[...doc.querySelectorAll('button')].find(b => b.textContent.trim() === 'Избранное')?.getAttribute('aria-pressed') === 'true'",
      "label": "«Избранное»: нажато"
     },
     {
      "check": "doc.querySelector('#filters')?.hidden === true && doc.querySelector('[aria-expanded=\"false\"]') !== null",
      "label": "Блок скрыт, пока кнопка свёрнута"
     }
    ]
   },
   {
    "q": "Свяжите поле с двумя пояснениями: подсказкой и ошибкой.\n\nЧто должно быть на странице:\n- поле login с подписью «Логин», отмеченное как ошибочное (aria-invalid);\n- абзац с id, равным hint: «От 3 до 20 символов»;\n- абзац с id, равным err: «Такой логин уже занят»;\n- поле связано с обоими абзацами через aria-describedby.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"login\">Логин</label>\n<input type=\"text\" id=\"login\" name=\"login\" aria-invalid=\"true\" aria-describedby=\"hint err\">\n<p id=\"hint\">От 3 до 20 символов</p>\n<p id=\"err\">Такой логин уже занят</p>",
    "method": "В aria-describedby перечисляют id через пробел. Диктор прочитает подпись, сообщит об ошибке, а затем оба пояснения.",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"login\"]')?.labels[0]?.textContent.trim() === 'Логин' && doc.querySelector('[name=\"login\"]').getAttribute('aria-invalid') === 'true'",
      "label": "Поле с подписью и отметкой ошибки"
     },
     {
      "check": "doc.querySelector('p#hint')?.textContent.trim() === 'От 3 до 20 символов' && doc.querySelector('p#err')?.textContent.trim() === 'Такой логин уже занят'",
      "label": "Оба пояснения на месте"
     },
     {
      "check": "(doc.querySelector('[name=\"login\"]')?.getAttribute('aria-describedby') || '').trim().split(/\\s+/).sort().join() === 'err,hint'",
      "label": "Поле связано с обоими"
     }
    ]
   },
   {
    "q": "Спрячьте от диктора украшение, но не кнопку.\n\nЧто должно быть на странице:\n- <button> с символом ★ и словом «В избранное»;\n- символ лежит в <span> с aria-hidden, равным true;\n- у самой кнопки aria-hidden нет.",
    "lang": "html",
    "starter": "<button type=\"button\" aria-hidden=\"true\">★ В избранное</button>",
    "solution": "<button type=\"button\"><span aria-hidden=\"true\">★</span> В избранное</button>",
    "method": "aria-hidden на кнопке сделал бы её невидимой для диктора, но на неё всё равно можно попасть клавишей Tab. Прячут только украшение внутри.",
    "tests": [
     {
      "check": "doc.querySelector('button > span[aria-hidden=\"true\"]')?.textContent.trim() === '★'",
      "label": "Звезда спрятана в span"
     },
     {
      "check": "doc.querySelector('button') !== null && !doc.querySelector('button').hasAttribute('aria-hidden')",
      "label": "Кнопка доступна диктору"
     },
     {
      "check": "[...(doc.querySelector('button')?.childNodes || [])].filter(n => !(n.getAttribute && n.getAttribute('aria-hidden') === 'true')).map(n => n.textContent).join('').trim() === 'В избранное'",
      "label": "Слова «В избранное» не спрятаны"
     }
    ]
   },
   {
    "q": "Сверстайте список ошибок формы со ссылками на поля.\n\nЧто должно быть на странице:\n- блок с role, равным alert, внутри заголовок <h2> и список с двумя ссылками: на #name и на #email;\n- поля name и email с подписями и такими же id;\n- у обоих полей aria-invalid, равный true.",
    "lang": "html",
    "starter": "",
    "solution": "<div role=\"alert\">\n  <h2>Проверьте форму</h2>\n  <ul>\n    <li><a href=\"#name\">Имя: поле пустое</a></li>\n    <li><a href=\"#email\">Почта: нет знака @</a></li>\n  </ul>\n</div>\n<form>\n  <label for=\"name\">Имя</label>\n  <input type=\"text\" id=\"name\" name=\"name\" aria-invalid=\"true\">\n  <label for=\"email\">Почта</label>\n  <input type=\"email\" id=\"email\" name=\"email\" aria-invalid=\"true\">\n</form>",
    "method": "Ссылка-якорь на поле переносит в него фокус, поэтому исправить ошибку можно сразу. role=\"alert\" заставит диктор прочитать список.",
    "tests": [
     {
      "check": "doc.querySelector('[role=\"alert\"] h2')?.textContent.trim().length > 0",
      "label": "Блок alert с заголовком"
     },
     {
      "check": "[...doc.querySelectorAll('[role=\"alert\"] li > a')].map(a => a.getAttribute('href')).join() === '#name,#email' && ['name', 'email'].every(i => doc.getElementById(i)?.tagName === 'INPUT')",
      "label": "Ссылки ведут на поля"
     },
     {
      "check": "['name', 'email'].every(i => doc.getElementById(i)?.labels?.length > 0 && doc.getElementById(i).getAttribute('aria-invalid') === 'true')",
      "label": "Поля подписаны и отмечены"
     }
    ]
   },
   {
    "q": "Напишите разметку вкладок по шаблону.\n\nЧто должно быть на странице:\n- блок с role, равным tablist, и непустым aria-label;\n- в нём две кнопки с role, равным tab: первая выбрана (aria-selected true), вторая нет (false);\n- две панели с role, равным tabpanel: вкладка связана со своей панелью через aria-controls, а панель с вкладкой через aria-labelledby;\n- вторая панель скрыта атрибутом hidden.",
    "lang": "html",
    "starter": "",
    "solution": "<div role=\"tablist\" aria-label=\"О товаре\">\n  <button type=\"button\" role=\"tab\" id=\"tab-1\" aria-selected=\"true\" aria-controls=\"panel-1\">Описание</button>\n  <button type=\"button\" role=\"tab\" id=\"tab-2\" aria-selected=\"false\" aria-controls=\"panel-2\" tabindex=\"-1\">Отзывы</button>\n</div>\n<div role=\"tabpanel\" id=\"panel-1\" aria-labelledby=\"tab-1\" tabindex=\"0\">\n  <p>Чай весеннего сбора.</p>\n</div>\n<div role=\"tabpanel\" id=\"panel-2\" aria-labelledby=\"tab-2\" tabindex=\"0\" hidden>\n  <p>Пока нет отзывов.</p>\n</div>",
    "method": "Связь двусторонняя: вкладка знает панель, панель названа вкладкой. Переключать состояния будет скрипт, но без верной разметки он бесполезен.",
    "tests": [
     {
      "check": "doc.querySelector('[role=\"tablist\"]')?.getAttribute('aria-label')?.trim().length > 0 && [...doc.querySelectorAll('[role=\"tablist\"] button[role=\"tab\"]')].map(t => t.getAttribute('aria-selected')).join() === 'true,false'",
      "label": "Ряд вкладок с именем и состояниями"
     },
     {
      "check": "doc.querySelectorAll('[role=\"tab\"]').length === 2 && [...doc.querySelectorAll('[role=\"tab\"]')].every(t => { const p = doc.getElementById(t.getAttribute('aria-controls') || '-'); return !!t.id && p?.getAttribute('role') === 'tabpanel' && p.getAttribute('aria-labelledby') === t.id; })",
      "label": "Вкладки и панели связаны в обе стороны"
     },
     {
      "check": "[...doc.querySelectorAll('[role=\"tabpanel\"]')].map(p => p.hidden).join() === 'false,true'",
      "label": "Видна только первая панель"
     }
    ]
   },
   {
    "q": "Проведите аудит карточки: найдите пять ошибок ARIA и исправьте.\n\nЧто должно быть на странице:\n- <section>, названный своим заголовком <h2> «Чай недели» через aria-labelledby (id совпадают);\n- смысловая картинка с alt «Чашка чая», без aria-hidden;\n- кнопка «Купить»: настоящая <button>, без aria-label, который расходится с видимым текстом;\n- меню раздела: <nav> со списком ссылок без role, равного menu;\n- пустая область с role, равным status.",
    "lang": "html",
    "starter": "<section aria-labelledby=\"title\">\n  <h2 id=\"tea-title\">Чай недели</h2>\n  <img src=\"cup.jpg\" alt=\"Чашка чая\" aria-hidden=\"true\">\n  <div role=\"button\" aria-label=\"Оформить\">Купить</div>\n  <nav role=\"menu\"><ul><li><a href=\"reviews.html\">Отзывы</a></li></ul></nav>\n  <p aria-live></p>\n</section>",
    "solution": "<section aria-labelledby=\"tea-title\">\n  <h2 id=\"tea-title\">Чай недели</h2>\n  <img src=\"cup.jpg\" alt=\"Чашка чая\">\n  <button type=\"button\">Купить</button>\n  <nav aria-label=\"О чае\"><ul><li><a href=\"reviews.html\">Отзывы</a></li></ul></nav>\n  <p role=\"status\"></p>\n</section>",
    "method": "Проверяйте по очереди: есть ли цель у каждой ссылки на id, не спрятано ли важное, настоящие ли кнопки, совпадает ли имя с видимым текстом, есть ли значения у атрибутов.",
    "tests": [
     {
      "check": "doc.getElementById(doc.querySelector('section')?.getAttribute('aria-labelledby') || '-')?.textContent.trim() === 'Чай недели' && doc.querySelector('img[alt=\"Чашка чая\"]')?.hasAttribute('aria-hidden') === false",
      "label": "Раздел назван заголовком, картинка доступна"
     },
     {
      "check": "((b) => b?.textContent.trim() === 'Купить' && (!b.hasAttribute('aria-label') || b.getAttribute('aria-label').includes('Купить')))(doc.querySelector('section button')) && doc.querySelector('div[role=\"button\"]') === null",
      "label": "Кнопка настоящая, имя совпадает с текстом"
     },
     {
      "check": "doc.querySelector('nav ul a') !== null && !doc.querySelector('nav').hasAttribute('role') && doc.querySelector('p[role=\"status\"]')?.textContent.trim() === ''",
      "label": "Навигация без role=\"menu\", есть область status"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что меняет ARIA?",
    "o": [
     "Внешний вид элемента",
     "Поведение клавиш",
     "Только то, что получает экранный диктор",
     "Скорость загрузки"
    ],
    "a": 2,
    "e": "Вид задаёт CSS, поведение — браузер и скрипты."
   },
   {
    "q": "Какое первое правило ARIA?",
    "o": [
     "Если есть подходящий элемент HTML, использовать его",
     "Добавлять роль каждому элементу",
     "Всегда писать aria-label",
     "Проверять страницу раз в год"
    ],
    "a": 0,
    "e": "Родные элементы уже умеют всё нужное."
   },
   {
    "q": "Что важнее при определении имени?",
    "o": [
     "title",
     "aria-labelledby",
     "Текст внутри элемента",
     "alt"
    ],
    "a": 1,
    "e": "Он побеждает даже aria-label."
   },
   {
    "q": "На кнопке написано «Отправить». Какой aria-label плох?",
    "o": [
     "Отправить заявку",
     "Отправить",
     "Послать данные",
     "Отправить форму заказа"
    ],
    "a": 2,
    "e": "Голосовая команда «нажми Отправить» не найдёт кнопку с другим именем."
   },
   {
    "q": "Чем role=\"alert\" отличается от role=\"status\"?",
    "o": [
     "alert открывает окно",
     "status виден только на телефоне",
     "alert прерывает чтение, status ждёт паузы",
     "Ничем"
    ],
    "a": 2,
    "e": "Поэтому alert оставляют для срочного."
   },
   {
    "q": "Почему aria-hidden=\"true\" нельзя ставить на кнопку?",
    "o": [
     "Кнопка исчезнет с экрана",
     "Кнопка перестанет нажиматься мышью",
     "До неё можно дойти клавишей Tab, но диктор промолчит",
     "Это сломает стили"
    ],
    "a": 2,
    "e": "Человек попадёт на «пустое место» и не поймёт, что это."
   },
   {
    "q": "Какая запись верна?",
    "o": [
     "aria-expanded",
     "aria-expanded=\"false\"",
     "aria-expanded=\"no\"",
     "aria-expanded=\"0\""
    ],
    "a": 1,
    "e": "Атрибуты ARIA требуют значений true или false."
   },
   {
    "q": "Когда пустая живая область должна появиться на странице?",
    "o": [
     "Вместе с сообщением",
     "Заранее, до сообщения",
     "После сообщения",
     "Только при ошибке"
    ],
    "a": 1,
    "e": "Диктор следит за изменениями области, которая уже существует."
   },
   {
    "q": "Подходит ли role=\"menu\" для меню сайта?",
    "o": [
     "Да, всегда",
     "Да, если в нём есть ссылки",
     "Да, вместе с <nav>",
     "Нет, это меню программы с управлением стрелками"
    ],
    "a": 3,
    "e": "Для сайта достаточно <nav> со списком ссылок."
   },
   {
    "q": "Как связать поле с двумя пояснениями?",
    "o": [
     "aria-describedby=\"hint, err\"",
     "aria-describedby=\"hint err\"",
     "Два атрибута aria-describedby",
     "aria-label=\"hint err\""
    ],
    "a": 1,
    "e": "Несколько id перечисляют через пробел."
   }
  ]
 },
 {
  "id": "html-9-2",
  "body": "## От цвета к раскладке\nМы умеем подключать стили, выбирать элементы и задавать цвета и отступы. Но блоки пока идут один под другим. В этом уроке научимся ставить их **рядом** и сделаем так, чтобы страница удобно выглядела и на телефоне, и на большом мониторе. CSS — огромная тема, мы возьмём из неё то, что нужно почти каждой странице.\n\n## Свойство display\nОно определяет, как элемент ведёт себя на странице:\n- `block` — блок во всю ширину, с новой строки;\n- `inline` — часть строки: ширину и высоту задать нельзя;\n- `inline-block` — стоит в строке, но с размерами;\n- `none` — убрать со страницы совсем, в том числе от диктора;\n- `flex` и `grid` — раскладка для **детей** элемента.\n```css\nnav a { display: inline-block; padding: 10px 16px; }\n.draft { display: none; }\n```\n\n## box-sizing: честная ширина\nПо умолчанию `padding` и `border` **прибавляются** к `width`: блок с `width: 300px` и `padding: 20px` займёт 340 пикселей. Почти каждый сайт начинается с правила, которое это исправляет:\n```css\n* { box-sizing: border-box; }\n```\nТеперь 300 — это вся ширина вместе с отступами.\n\n## Flexbox: в ряд или в столбик\n`display: flex` ставит детей элемента в ряд:\n```html\n<style>\n  .menu { display: flex; gap: 16px; }\n</style>\n<div class=\"menu\">\n  <a href=\"#\">Главная</a>\n  <a href=\"#\">Каталог</a>\n  <a href=\"#\">Контакты</a>\n</div>\n```\nСвойства **контейнера**:\n- `flex-direction` — направление: `row` (в ряд, по умолчанию) или `column` (в столбик);\n- `gap` — расстояние между детьми;\n- `justify-content` — распределение вдоль ряда: `flex-start`, `center`, `flex-end`, `space-between`;\n- `align-items` — выравнивание поперёк: `stretch`, `center`, `flex-start`;\n- `flex-wrap: wrap` — переносить на новую строку, если не помещается.\n\nСвойство **ребёнка**: `flex: 1` — занять свободное место. Если оно есть у всех, ширина делится поровну.\n\n### Частые приёмы\nШапка — логотип слева, меню справа:\n```css\nheader { display: flex; justify-content: space-between; align-items: center; }\n```\nРовно по центру, и по ширине, и по высоте:\n```css\n.hero { display: flex; justify-content: center; align-items: center; min-height: 300px; }\n```\n\n## Grid: сетка\nFlexbox управляет одним рядом, а Grid — строками и столбцами сразу:\n```css\n.catalog {\n  display: grid;\n  grid-template-columns: 1fr 1fr 1fr;\n  gap: 20px;\n}\n```\n`fr` — доля свободного места. `1fr 1fr 1fr` — три равных столбца, коротко `repeat(3, 1fr)`. `200px 1fr` — узкая колонка фиксированной ширины и широкая на всё остальное.\n\n### Сетка, которая перестраивается сама\n```css\n.catalog {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 20px;\n}\n```\nЧитаем: «помести столько столбцов, сколько влезет, каждый не уже 220 пикселей». На мониторе будет четыре карточки в ряд, на телефоне — одна. Одна строка заменяет несколько правил.\n\n### Что выбрать\n- Один ряд: меню, кнопки, шапка — Flexbox.\n- Сетка: каталог, галерея, каркас страницы — Grid.\n\n## Медиазапросы\nПравила внутри `@media` действуют только при выполнении условия:\n```css\n.layout { display: grid; gap: 20px; }\n\n@media (min-width: 800px) {\n  .layout { grid-template-columns: 250px 1fr; }\n}\n```\nСначала пишем стили для **телефона** (один столбец), потом добавляем правила для широких экранов. Этот подход называется mobile first: простое — по умолчанию, сложное — по условию.\n\nУсловия бывают и другие:\n- `(max-width: 600px)` — не шире 600 пикселей;\n- `(prefers-color-scheme: dark)` — у человека включена тёмная тема;\n- `(prefers-reduced-motion: reduce)` — он просит меньше движения;\n- `print` — страницу печатают.\n\nПомните про `<meta name=\"viewport\">`: без него телефон притворится широким экраном, и медиазапросы не сработают.\n\n## Единицы размеров\n- `px` — пиксели: рамки, мелкие отступы;\n- `%` — доля от родителя;\n- `rem` — размер относительно шрифта страницы, обычно 1rem = 16px. Удобно для текста: если человек увеличит шрифт в настройках, всё вырастет вместе;\n- `vw` и `vh` — сотая часть ширины и высоты окна;\n- `ch` — ширина цифры 0: `max-width: 65ch` ограничит строку удобной для чтения длиной.\n\n## Картинки, которые не ломают макет\n```css\nimg { max-width: 100%; height: auto; }\n```\nКартинка сожмётся вместе с блоком, а `height: auto` сохранит пропорции из атрибутов `width` и `height`.\n\nЧтобы картинки разных размеров выглядели одинаково, помогает `object-fit`:\n```css\n.card img { width: 100%; height: 200px; object-fit: cover; }\n```\n`cover` заполняет рамку и обрезает лишнее, `contain` показывает картинку целиком.\n\n## Контейнер по центру\nТекст во всю ширину большого монитора читать тяжело:\n```css\n.container { max-width: 1000px; margin: 0 auto; padding: 0 16px; }\n```\n`max-width` ограничивает ширину, `margin: 0 auto` делит свободное место поровну слева и справа, `padding` не даёт тексту прилипнуть к краю телефона.\n\n## Состояния: псевдоклассы\n```css\na:hover { text-decoration: none; }\nbutton:focus-visible { outline: 3px solid orange; }\ninput:user-invalid { border-color: crimson; }\nli:first-child { font-weight: bold; }\n```\n- `:hover` — под указателем мыши. На телефоне его нет, поэтому важное не прячем за ним;\n- `:focus-visible` — выбран с клавиатуры. Рамку не убирают, а делают заметнее;\n- `:first-child`, `:last-child`, `:nth-child(2)` — по месту среди соседей.\n\n## Переменные\n```css\n:root { --main: darkgreen; --gap: 20px; }\nh1 { color: var(--main); }\n.catalog { gap: var(--gap); }\n```\nИмя начинается с двух дефисов, значение читают через `var()`. Захотели другой цвет сайта — меняете одну строку.\n\n## Собираем макет\n```css\n* { box-sizing: border-box; }\nbody { margin: 0; font-family: sans-serif; line-height: 1.5; }\nimg { max-width: 100%; height: auto; }\n.container { max-width: 1000px; margin: 0 auto; padding: 0 16px; }\nheader { display: flex; justify-content: space-between; align-items: center; }\n.catalog { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 20px; }\n```\nШести строк хватает, чтобы страница выглядела аккуратно на любом экране.\n\n## Типичные ошибки\n- `display: flex` поставили детям, а не контейнеру.\n- Фиксированная ширина `width: 1200px`: на телефоне появится горизонтальная прокрутка. Нужен `max-width`.\n- Забыт `<meta name=\"viewport\">`.\n- `outline: none` без замены: с клавиатуры непонятно, где вы.\n- Порядок блоков изменён только стилями: диктор и клавиша Tab пойдут по порядку в HTML.",
  "tasks": [
   {
    "q": "Поставьте ссылки меню в ряд с промежутками.\n\nЧто должно быть на странице:\n- блок с классом menu из стартового кода с тремя ссылками;\n- в элементе <style> правило для .menu: раскладка flex, промежуток 16px.",
    "lang": "html",
    "starter": "<style>\n</style>\n<div class=\"menu\">\n  <a href=\"#a\">Главная</a>\n  <a href=\"#b\">Каталог</a>\n  <a href=\"#c\">Контакты</a>\n</div>",
    "solution": "<style>\n  .menu { display: flex; gap: 16px; }\n</style>\n<div class=\"menu\">\n  <a href=\"#a\">Главная</a>\n  <a href=\"#b\">Каталог</a>\n  <a href=\"#c\">Контакты</a>\n</div>",
    "method": "display: flex пишут контейнеру, а не ссылкам. gap задаёт расстояние только между детьми, по краям оно не появляется.",
    "tests": [
     {
      "check": "doc.querySelectorAll('.menu > a').length === 3",
      "label": "Три ссылки в меню"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('.menu')).display === 'flex'",
      "label": "Раскладка flex"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('.menu')).columnGap === '16px'",
      "label": "Промежуток 16px"
     }
    ]
   },
   {
    "q": "Сверстайте шапку: название слева, меню справа, всё выровнено по высоте.\n\nЧто должно быть на странице:\n- <header>, внутри него ровно два блока: абзац <p> с названием и <nav> со ссылками;\n- стили шапки: flex, свободное место между блоками, выравнивание по центру поперёк.",
    "lang": "html",
    "starter": "<style>\n</style>\n<header>\n  <p>Чайная лавка</p>\n  <nav><a href=\"catalog.html\">Каталог</a> <a href=\"about.html\">О нас</a></nav>\n</header>",
    "solution": "<style>\n  header { display: flex; justify-content: space-between; align-items: center; }\n</style>\n<header>\n  <p>Чайная лавка</p>\n  <nav><a href=\"catalog.html\">Каталог</a> <a href=\"about.html\">О нас</a></nav>\n</header>",
    "method": "space-between прижимает первый блок к левому краю, последний — к правому. align-items: center ставит их на одну линию.",
    "tests": [
     {
      "check": "doc.querySelector('header')?.children.length === 2 && doc.querySelector('header > p + nav a') !== null",
      "label": "В шапке название и меню"
     },
     {
      "check": "((s) => s.display === 'flex' && s.justifyContent === 'space-between')(doc.defaultView.getComputedStyle(doc.querySelector('header')))",
      "label": "Раскладка flex, место между блоками"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('header')).alignItems === 'center'",
      "label": "Выравнивание по центру"
     }
    ]
   },
   {
    "q": "Сделайте сетку из трёх равных столбцов.\n\nЧто должно быть на странице:\n- блок с классом catalog, внутри шесть элементов <article>;\n- раскладка grid, три столбца одинаковой ширины, промежуток 20px.",
    "lang": "html",
    "starter": "<style>\n</style>\n<div class=\"catalog\">\n  <article>1</article>\n  <article>2</article>\n  <article>3</article>\n  <article>4</article>\n  <article>5</article>\n  <article>6</article>\n</div>",
    "solution": "<style>\n  .catalog { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }\n</style>\n<div class=\"catalog\">\n  <article>1</article>\n  <article>2</article>\n  <article>3</article>\n  <article>4</article>\n  <article>5</article>\n  <article>6</article>\n</div>",
    "method": "repeat(3, 1fr) — то же, что 1fr 1fr 1fr. Четвёртая карточка сама перейдёт на вторую строку.",
    "tests": [
     {
      "check": "doc.querySelectorAll('.catalog > article').length === 6 && doc.defaultView.getComputedStyle(doc.querySelector('.catalog')).display === 'grid'",
      "label": "Раскладка grid с шестью карточками"
     },
     {
      "check": "((c) => c.length === 3 && c.every(x => Math.abs(parseFloat(x) - parseFloat(c[0])) < 1))(doc.defaultView.getComputedStyle(doc.querySelector('.catalog')).gridTemplateColumns.split(' '))",
      "label": "Три равных столбца"
     },
     {
      "check": "((s) => s.columnGap === '20px' && s.rowGap === '20px')(doc.defaultView.getComputedStyle(doc.querySelector('.catalog')))",
      "label": "Промежуток 20px"
     }
    ]
   },
   {
    "q": "Ограничьте ширину текста и поставьте его по центру.\n\nЧто должно быть на странице:\n- блок с классом container и текстом внутри;\n- максимальная ширина 600px (не фиксированная width);\n- блок стоит по центру благодаря margin.",
    "lang": "html",
    "starter": "<style>\n</style>\n<div class=\"container\">\n  <p>Чай пьют во всём мире, и у каждого народа свои привычки.</p>\n</div>",
    "solution": "<style>\n  .container { max-width: 600px; margin: 0 auto; }\n</style>\n<div class=\"container\">\n  <p>Чай пьют во всём мире, и у каждого народа свои привычки.</p>\n</div>",
    "method": "max-width разрешает блоку сжаться на телефоне, а width: 600px вызвал бы прокрутку. auto делит оставшееся место поровну.",
    "tests": [
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('.container')).maxWidth === '600px'",
      "label": "Максимальная ширина 600px"
     },
     {
      "check": "doc.querySelector('.container').getBoundingClientRect().width <= 600 && doc.defaultView.getComputedStyle(doc.querySelector('.container')).maxWidth !== 'none'",
      "label": "Ширина блока не больше 600"
     },
     {
      "check": "((r) => r.left > 20 && Math.abs(r.left - (doc.documentElement.clientWidth - r.right)) < 2)(doc.querySelector('.container').getBoundingClientRect())",
      "label": "Блок по центру"
     }
    ]
   },
   {
    "q": "Картинка шириной 2000 пикселей вылезает за край. Сделайте её гибкой.\n\nЧто должно быть на странице:\n- картинка с прежними src, width, height и alt;\n- в стилях для img: максимальная ширина 100%, высота auto.",
    "lang": "html",
    "starter": "<style>\n</style>\n<img src=\"sea.jpg\" width=\"2000\" height=\"1000\" alt=\"Море\">",
    "solution": "<style>\n  img { max-width: 100%; height: auto; }\n</style>\n<img src=\"sea.jpg\" width=\"2000\" height=\"1000\" alt=\"Море\">",
    "method": "max-width: 100% не даёт картинке стать шире родителя. Без height: auto высота осталась бы 1000 пикселей, и картинка вытянулась бы.",
    "tests": [
     {
      "check": "doc.querySelector('img')?.getAttribute('width') === '2000' && doc.querySelector('img').getAttribute('height') === '1000' && doc.querySelector('img').alt === 'Море'",
      "label": "Атрибуты картинки сохранены"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('img')).maxWidth === '100%'",
      "label": "Максимальная ширина 100%"
     },
     {
      "check": "[...doc.styleSheets].flatMap(s => [...s.cssRules]).some(r => r.selectorText && doc.querySelector('img').matches(r.selectorText) && r.style.height === 'auto')",
      "label": "Высота auto"
     }
    ]
   },
   {
    "q": "Сделайте блок с честной шириной: вместе с отступами и рамкой ровно 300 пикселей.\n\nЧто должно быть на странице:\n- блок с классом card: ширина 300px, внутренний отступ 20px, сплошная рамка 5px;\n- box-sizing со значением border-box, поэтому на странице блок занимает ровно 300 пикселей.",
    "lang": "html",
    "starter": "<style>\n  .card { width: 300px; padding: 20px; border: 5px solid green; }\n</style>\n<div class=\"card\">Карточка</div>",
    "solution": "<style>\n  .card { box-sizing: border-box; width: 300px; padding: 20px; border: 5px solid green; }\n</style>\n<div class=\"card\">Карточка</div>",
    "method": "Без border-box ширина была бы 300 + 40 + 10 = 350. Правило обычно пишут сразу для всех элементов: * { box-sizing: border-box; }.",
    "tests": [
     {
      "check": "((s) => s.paddingLeft === '20px' && s.borderLeftWidth === '5px' && s.borderLeftStyle === 'solid')(doc.defaultView.getComputedStyle(doc.querySelector('.card')))",
      "label": "Отступ 20px и рамка 5px сохранены"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('.card')).boxSizing === 'border-box'",
      "label": "Включён border-box"
     },
     {
      "check": "Math.round(doc.querySelector('.card').getBoundingClientRect().width) === 300",
      "label": "Полная ширина ровно 300 пикселей"
     }
    ]
   },
   {
    "q": "Сделайте страницу с боковой колонкой, которая на телефоне превращается в один столбец.\n\nЧто должно быть на странице:\n- блок с классом layout: внутри <aside> и <main>;\n- раскладка grid; по умолчанию столбец один;\n- медиазапрос (min-width: 700px): колонки 200px и 1fr. (Проверка идёт в окне шириной 800 пикселей.)",
    "lang": "html",
    "starter": "<style>\n</style>\n<div class=\"layout\">\n  <aside>Разделы</aside>\n  <main>Основной текст</main>\n</div>",
    "solution": "<style>\n  .layout { display: grid; }\n  @media (min-width: 700px) {\n    .layout { grid-template-columns: 200px 1fr; }\n  }\n</style>\n<div class=\"layout\">\n  <aside>Разделы</aside>\n  <main>Основной текст</main>\n</div>",
    "method": "Сначала простые стили для телефона, затем правило для широкого экрана. Без условия две колонки сжались бы на телефоне до нечитаемых.",
    "tests": [
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('.layout')).display === 'grid' && doc.querySelector('.layout > aside + main') !== null",
      "label": "Раскладка grid"
     },
     {
      "check": "[...doc.styleSheets].flatMap(s => [...s.cssRules]).some(r => r.media && /min-width:\\s*700px|width\\s*>=\\s*700px/.test(r.media.mediaText)) && ![...doc.styleSheets].flatMap(s => [...s.cssRules]).some(r => r.selectorText && r.style.gridTemplateColumns.includes('200px'))",
      "label": "Есть медиазапрос min-width: 700px"
     },
     {
      "check": "((c) => c.length === 2 && c[0] === '200px' && parseFloat(c[1]) > 200)(doc.defaultView.getComputedStyle(doc.querySelector('.layout')).gridTemplateColumns.split(' '))",
      "label": "На широком экране колонка 200px и остальное"
     }
    ]
   },
   {
    "q": "Задайте цвет сайта переменной и используйте её дважды.\n\nЧто должно быть на странице:\n- в :root переменная --main со значением darkgreen;\n- цвет текста <h1> и цвет фона кнопки берутся из неё через var(--main);\n- цвет текста кнопки — white.",
    "lang": "html",
    "starter": "<style>\n</style>\n<h1>Чайная лавка</h1>\n<button type=\"button\">Купить</button>",
    "solution": "<style>\n  :root { --main: darkgreen; }\n  h1 { color: var(--main); }\n  button { background: var(--main); color: white; }\n</style>\n<h1>Чайная лавка</h1>\n<button type=\"button\">Купить</button>",
    "method": "Чтобы перекрасить сайт, достаточно изменить значение --main. darkgreen в вычисленном виде — rgb(0, 100, 0).",
    "tests": [
     {
      "check": "doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue('--main').trim() === 'darkgreen'",
      "label": "Переменная --main задана"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('h1')).color === 'rgb(0, 100, 0)' && doc.defaultView.getComputedStyle(doc.querySelector('button')).backgroundColor === 'rgb(0, 100, 0)' && doc.defaultView.getComputedStyle(doc.querySelector('button')).color === 'rgb(255, 255, 255)'",
      "label": "Заголовок и фон кнопки цвета darkgreen, текст кнопки белый"
     },
     {
      "check": "(doc.querySelector('style')?.textContent.match(/var\\(\\s*--main\\s*\\)/g) || []).length >= 2",
      "label": "Переменная использована минимум дважды"
     }
    ]
   },
   {
    "q": "Верните видимый фокус: автор убрал рамку у кнопки.\n\nЧто должно быть на странице:\n- правила с outline: none (или 0) в стилях нет;\n- для button:focus-visible задана рамка outline толщиной 3px, сплошная (solid), любого цвета.",
    "lang": "html",
    "starter": "<style>\n  button:focus { outline: none; }\n</style>\n<button type=\"button\">Отправить</button>",
    "solution": "<style>\n  button:focus-visible { outline: 3px solid orange; }\n</style>\n<button type=\"button\">Отправить</button>",
    "method": ":focus-visible срабатывает при работе с клавиатуры, поэтому рамка не мешает тем, кто пользуется мышью. Убирать её без замены нельзя.",
    "tests": [
     {
      "check": "doc.querySelector('button') !== null && !/outline(-style|-width)?:\\s*(none|0)/.test(doc.querySelector('style').textContent)",
      "label": "Рамку никто не отключает"
     },
     {
      "check": "[...doc.styleSheets].flatMap(s => [...s.cssRules]).some(r => /button:focus-visible/.test(r.selectorText || ''))",
      "label": "Есть правило для focus-visible"
     },
     {
      "check": "[...doc.styleSheets].flatMap(s => [...s.cssRules]).some(r => /:focus-visible/.test(r.selectorText || '') && r.style.outlineWidth === '3px' && r.style.outlineStyle === 'solid')",
      "label": "Рамка сплошная, 3px"
     }
    ]
   },
   {
    "q": "Соберите адаптивный каталог целиком.\n\nЧто должно быть на странице:\n- <meta name=\"viewport\"> с width=device-width;\n- <header> с раскладкой flex;\n- блок с классом catalog минимум из трёх <article>, раскладка grid, столбцы через repeat(auto-fit, minmax(200px, 1fr)), промежуток 20px;\n- для img задано max-width: 100%;\n- у всех элементов box-sizing: border-box (правило для *).",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <title>Каталог</title>\n    <style>\n      * { box-sizing: border-box; }\n      img { max-width: 100%; height: auto; }\n      header { display: flex; justify-content: space-between; align-items: center; }\n      .catalog { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; }\n    </style>\n  </head>\n  <body>\n    <header>\n      <p>Чайная лавка</p>\n      <nav><a href=\"about.html\">О нас</a></nav>\n    </header>\n    <main>\n      <h1>Каталог</h1>\n      <div class=\"catalog\">\n        <article><h2>Зелёный</h2><img src=\"green.jpg\" width=\"400\" height=\"300\" alt=\"Зелёный чай\"></article>\n        <article><h2>Чёрный</h2><img src=\"black.jpg\" width=\"400\" height=\"300\" alt=\"Чёрный чай\"></article>\n        <article><h2>Белый</h2><img src=\"white.jpg\" width=\"400\" height=\"300\" alt=\"Белый чай\"></article>\n      </div>\n    </main>\n  </body>\n</html>",
    "method": "Число столбцов нигде не указано: браузер сам считает, сколько карточек не уже 200px помещается в ряд. Медиазапросы здесь не понадобились.",
    "tests": [
     {
      "check": "/width=device-width/.test(doc.querySelector('meta[name=\"viewport\"]')?.content || '') && doc.defaultView.getComputedStyle(doc.querySelector('header')).display === 'flex' && doc.defaultView.getComputedStyle(doc.querySelector('article')).boxSizing === 'border-box'",
      "label": "viewport, шапка flex, border-box"
     },
     {
      "check": "doc.querySelectorAll('.catalog > article').length >= 3 && ((s) => s.display === 'grid' && s.columnGap === '20px')(doc.defaultView.getComputedStyle(doc.querySelector('.catalog'))) && [...doc.styleSheets].flatMap(s => [...s.cssRules]).some(r => /repeat\\(auto-fit,\\s*minmax\\(200px,\\s*1fr\\)\\)/.test(r.style?.gridTemplateColumns || ''))",
      "label": "Каталог — самоперестраивающаяся сетка"
     },
     {
      "check": "[...doc.styleSheets].flatMap(s => [...s.cssRules]).some(r => r.selectorText === 'img' && r.style.maxWidth === '100%')",
      "label": "Картинки не шире блока"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Кому задают display: flex, чтобы три ссылки встали в ряд?",
    "o": [
     "Каждой ссылке",
     "Их общему родителю",
     "Только первой ссылке",
     "Элементу <html>"
    ],
    "a": 1,
    "e": "flex управляет детьми элемента."
   },
   {
    "q": "Блок: width 200px, padding 10px, border-box. Сколько места он займёт по ширине?",
    "o": [
     "220px",
     "200px",
     "210px",
     "180px"
    ],
    "a": 1,
    "e": "С border-box отступы входят в указанную ширину."
   },
   {
    "q": "Что означает 1fr?",
    "o": [
     "Один пиксель",
     "Одну долю свободного места",
     "Один процент",
     "Одну строку"
    ],
    "a": 1,
    "e": "repeat(3, 1fr) делит ширину на три равные доли."
   },
   {
    "q": "Какой раскладкой удобнее сделать каталог карточек?",
    "o": [
     "Grid",
     "display: none",
     "inline",
     "Таблицей"
    ],
    "a": 0,
    "e": "Grid управляет строками и столбцами сразу."
   },
   {
    "q": "Что делает justify-content: space-between?",
    "o": [
     "Ставит все блоки по центру",
     "Переносит блоки на новую строку",
     "Делает блоки одинаковой ширины",
     "Прижимает крайние блоки к краям, остальное место делит между ними"
    ],
    "a": 3,
    "e": "Типичный пример — шапка с логотипом и меню."
   },
   {
    "q": "Почему max-width лучше width для контейнера?",
    "o": [
     "На узком экране блок сможет сжаться",
     "Он работает быстрее",
     "width действует только на картинки",
     "max-width ставит блок по центру"
    ],
    "a": 0,
    "e": "Фиксированная ширина вызовет горизонтальную прокрутку."
   },
   {
    "q": "Когда действует @media (min-width: 800px)?",
    "o": [
     "Когда окно уже 800 пикселей",
     "Только на телефонах",
     "Когда окно шириной 800 пикселей и больше",
     "Только при печати"
    ],
    "a": 2,
    "e": "min-width — минимальная ширина, начиная с которой правило работает."
   },
   {
    "q": "Зачем картинке height: auto вместе с max-width: 100%?",
    "o": [
     "Чтобы загрузить её раньше",
     "Чтобы сохранить пропорции при сжатии",
     "Чтобы скрыть её на телефоне",
     "Чтобы растянуть на весь экран"
    ],
    "a": 1,
    "e": "Иначе высота останется прежней, и картинка исказится."
   },
   {
    "q": "Как прочитать переменную --main?",
    "o": [
     "$main",
     "get(--main)",
     "var(--main)",
     "--main()"
    ],
    "a": 2,
    "e": "Объявляют переменную обычно в :root."
   },
   {
    "q": "Почему нельзя просто написать outline: none?",
    "o": [
     "С клавиатуры станет непонятно, какой элемент выбран",
     "Кнопка перестанет нажиматься",
     "Браузер выдаст ошибку",
     "Исчезнет текст кнопки"
    ],
    "a": 0,
    "e": "Рамку можно изменить, но не убрать совсем."
   }
  ]
 }
]);
