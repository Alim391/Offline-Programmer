addLessons("html", [
 {
  "id": "html-6-2",
  "body": "## Интерактивность без программирования\nРаскрывающийся блок, всплывающее меню, окно с вопросом «Удалить?» — раньше для всего этого писали скрипты. Сейчас HTML умеет это сам. Готовые элементы надёжнее самодельных: они работают с клавиатуры, понятны экранному диктору и закрываются клавишей Esc.\n\n## details и summary\n`<details>` скрывает содержимое, `<summary>` — видимый заголовок, по которому щёлкают:\n```html\n<details>\n  <summary>Сколько стоит доставка?</summary>\n  <p>По городу бесплатно, в другие города — 300 ₽.</p>\n</details>\n```\n- `<summary>` должен быть **первым** внутри `<details>`. Без него браузер покажет стандартное слово «Подробнее» или «Details»;\n- атрибут `open` раскрывает блок сразу;\n- внутри `<summary>` можно использовать заголовок `<h3>`, но не ссылку и не кнопку: непонятно, что сработает при щелчке.\n\nПодходит для частых вопросов, технических подробностей, длинных условий. Не прячьте то, что нужно всем: цену, предупреждение, главную кнопку.\n\nПоиск по странице (Ctrl + F) в части браузеров находит текст и внутри закрытых блоков и сам их раскрывает.\n\n## Аккордеон: атрибут name\nЕсли дать нескольким `<details>` одинаковое имя, открытым будет только **один**: открываете второй — первый закрывается.\n```html\n<details name=\"faq\" open>\n  <summary>Как оплатить?</summary>\n  <p>Картой или наличными.</p>\n</details>\n<details name=\"faq\">\n  <summary>Как вернуть товар?</summary>\n  <p>В течение 14 дней.</p>\n</details>\n```\nТак же устроены радиокнопки: общее имя объединяет их в группу. Подумайте, удобно ли это: иногда человек хочет сравнить два ответа, и тогда `name` лучше не ставить.\n\n## dialog: окно поверх страницы\n`<dialog>` — диалоговое окно. Пока у него нет атрибута `open`, на экране его не видно. Окна бывают двух видов:\n- **модальное** — закрывает всё остальное: пока окно открыто, страницей пользоваться нельзя. Для важного вопроса;\n- **немодальное** — просто лежит поверх, страница доступна.\n\n### Открываем кнопкой\nНовые атрибуты `commandfor` и `command` связывают кнопку с окном:\n```html\n<button type=\"button\" commandfor=\"confirm\" command=\"show-modal\">Удалить фото</button>\n\n<dialog id=\"confirm\" aria-labelledby=\"confirm-title\">\n  <h2 id=\"confirm-title\">Удалить фото?</h2>\n  <p>Восстановить его не получится.</p>\n  <button type=\"button\" commandfor=\"confirm\" command=\"close\">Отмена</button>\n</dialog>\n```\n- `commandfor` — `id` элемента, которым управляем;\n- `command` — что сделать: `show-modal` открывает модальное окно, `close` закрывает.\n\nМодальное окно само делает многое: затемняет фон, переносит внутрь фокус, закрывается по Esc и после закрытия возвращает фокус на кнопку.\n\n> Команды появились во всех основных браузерах только к концу 2025 года. В более старых кнопка не сработает, и там окно открывают скриптом методом showModal().\n\n### Форма внутри окна\nФорма с `method=\"dialog\"` ничего не отправляет на сервер, а просто **закрывает окно**:\n```html\n<dialog id=\"rate\">\n  <form method=\"dialog\">\n    <p>Вам понравился урок?</p>\n    <button value=\"yes\">Да</button>\n    <button value=\"no\">Нет</button>\n  </form>\n</dialog>\n```\nЗначение нажатой кнопки окно запомнит, и скрипт сможет его прочитать.\n\n### Чего не делать\n- Не пишите атрибут `open` руками, чтобы показать важное окно: оно откроется **немодальным**, без затемнения и защиты.\n- Всегда давайте окну видимый способ закрыться.\n- Дайте имя: `aria-labelledby` с `id` заголовка окна.\n\n## popover: лёгкое всплывающее окошко\nПодсказка, меню профиля, уведомление — для них окно слишком тяжёлое. Глобальный атрибут `popover` превращает **любой** элемент во всплывающий:\n```html\n<button type=\"button\" popovertarget=\"user-menu\">Профиль</button>\n\n<div id=\"user-menu\" popover>\n  <ul>\n    <li><a href=\"orders.html\">Мои заказы</a></li>\n    <li><a href=\"logout.html\">Выйти</a></li>\n  </ul>\n</div>\n```\n- `popovertarget` у кнопки хранит `id` окошка;\n- повторный щелчок закрывает его;\n- `popovertargetaction` уточняет действие: `show`, `hide` или `toggle` (по умолчанию).\n\n### Два режима\n- `popover` или `popover=\"auto\"` — закрывается от щелчка мимо и по Esc, открытым бывает только одно;\n- `popover=\"manual\"` — закрывается только кнопкой. Для уведомлений, которые не должны исчезнуть случайно.\n\nВсплывающее окошко рисуется **поверх всего**, его не обрежет соседний блок. По умолчанию оно появляется в центре экрана, место рядом с кнопкой задают стилями.\n\n`popover` ничего не говорит о **смысле**. Меню сделайте списком ссылок, а не россыпью текста.\n\n## Клавиатура и диктор: что вы получаете бесплатно\nСравните готовый `<details>` с самодельным блоком из `<div>`:\n- до `<summary>` можно дойти клавишей Tab и открыть его Enter или пробелом. До `<div>` — нет;\n- диктор скажет «Состав, свёрнуто», а после щелчка — «развёрнуто». О `<div>` он не скажет ничего;\n- модальный `<dialog>` не выпускает фокус на страницу под ним. В самодельном окне человек с клавиатурой легко «проваливается» за него и не понимает, где находится;\n- кнопка с `popovertarget` сама сообщает, открыто окошко или закрыто.\n\nПовторить всё это вручную — сотни строк кода, и в них почти всегда есть ошибки. Поэтому сначала ищите готовый элемент, и только потом думайте о скрипте.\n\n### Как проверить свою страницу\n- Отложите мышь и пройдите страницу клавишами Tab, Enter и Esc.\n- Убедитесь, что каждое окно можно открыть и закрыть.\n- После закрытия окна фокус должен вернуться на кнопку, которая его открыла.\n\n## Что выбрать\n- Спрятать подробности прямо в тексте — `<details>`.\n- Задать вопрос, без ответа на который дальше нельзя, — модальный `<dialog>`.\n- Меню, подсказка, уведомление — `popover`.\n- Просто показать текст — ничего из этого, обычный абзац.\n\nСравним поведение:\n- страница под окном недоступна: только у модального `<dialog>`;\n- закрывается щелчком мимо: `popover=\"auto\"`;\n- закрывается по Esc: модальный `<dialog>` и `popover=\"auto\"`;\n- остаётся в потоке страницы и сдвигает текст: `<details>`.\n\n## Типичные ошибки\n- `<summary>` не первый или его нет.\n- Ссылка внутри `<summary>`.\n- Кнопка без `type=\"button\"` внутри формы: вместо окна форма отправится.\n- `popovertarget` с решёткой: нужен просто `id`.\n- Окно без кнопки закрытия.\n- Реклама во весь экран сразу при входе: технически возможно, но раздражает всех.",
  "tasks": [
   {
    "q": "Спрячьте ответ на вопрос в раскрывающийся блок.\n\nЧто должно быть на странице:\n- элемент <details>, закрытый по умолчанию;\n- первым внутри <summary> «Сколько стоит доставка?»;\n- после него абзац с непустым ответом.",
    "lang": "html",
    "starter": "",
    "solution": "<details>\n  <summary>Сколько стоит доставка?</summary>\n  <p>По городу бесплатно.</p>\n</details>",
    "method": "<summary> всегда виден, всё остальное внутри <details> появляется после щелчка. Скрипты не нужны.",
    "tests": [
     {
      "check": "doc.querySelector('details')?.open === false",
      "label": "Блок закрыт по умолчанию"
     },
     {
      "check": "doc.querySelector('details')?.firstElementChild?.matches('summary') === true && doc.querySelector('summary').textContent.trim() === 'Сколько стоит доставка?'",
      "label": "Первым стоит summary с вопросом"
     },
     {
      "check": "doc.querySelector('details > summary ~ p')?.textContent.trim().length > 0",
      "label": "Есть ответ"
     }
    ]
   },
   {
    "q": "Сделайте аккордеон из трёх вопросов: открытым может быть только один.\n\nЧто должно быть на странице:\n- три элемента <details> с одинаковым именем faq;\n- первый открыт сразу, остальные закрыты;\n- у каждого непустой <summary> и абзац с ответом.",
    "lang": "html",
    "starter": "",
    "solution": "<details name=\"faq\" open>\n  <summary>Как оплатить?</summary>\n  <p>Картой или наличными.</p>\n</details>\n<details name=\"faq\">\n  <summary>Как вернуть товар?</summary>\n  <p>В течение 14 дней.</p>\n</details>\n<details name=\"faq\">\n  <summary>Где вы находитесь?</summary>\n  <p>Улица Навои, дом 10.</p>\n</details>",
    "method": "Общее значение name объединяет блоки в группу, как у радиокнопок. open ставят только одному.",
    "tests": [
     {
      "check": "doc.querySelectorAll('details').length === 3 && [...doc.querySelectorAll('details')].every(d => d.getAttribute('name') === 'faq')",
      "label": "Три блока с именем faq"
     },
     {
      "check": "[...doc.querySelectorAll('details')].map(d => d.open).join() === 'true,false,false'",
      "label": "Открыт только первый"
     },
     {
      "check": "doc.querySelectorAll('details').length === 3 && [...doc.querySelectorAll('details')].every(d => d.querySelector('summary')?.textContent.trim() && d.querySelector('p')?.textContent.trim())",
      "label": "У каждого вопрос и ответ"
     }
    ]
   },
   {
    "q": "Сделайте кнопку, которая открывает всплывающее меню.\n\nЧто должно быть на странице:\n- кнопка «Профиль» типа button;\n- блок с id, равным user-menu, и атрибутом popover, внутри список <ul> минимум из двух ссылок;\n- кнопка связана с блоком через popovertarget.",
    "lang": "html",
    "starter": "",
    "solution": "<button type=\"button\" popovertarget=\"user-menu\">Профиль</button>\n<div id=\"user-menu\" popover>\n  <ul>\n    <li><a href=\"orders.html\">Мои заказы</a></li>\n    <li><a href=\"logout.html\">Выйти</a></li>\n  </ul>\n</div>",
    "method": "popovertarget хранит id без решётки. Меню закроется повторным щелчком, щелчком мимо или клавишей Esc.",
    "tests": [
     {
      "check": "((b) => b?.textContent.trim() === 'Профиль' && b.type === 'button' && b.getAttribute('popovertarget') === 'user-menu')(doc.querySelector('button'))",
      "label": "Кнопка «Профиль» связана с меню"
     },
     {
      "check": "['', 'auto'].includes(doc.getElementById('user-menu')?.getAttribute('popover'))",
      "label": "Блок user-menu всплывающий"
     },
     {
      "check": "doc.querySelectorAll('#user-menu ul > li > a[href]').length >= 2",
      "label": "Внутри список минимум из двух ссылок"
     }
    ]
   },
   {
    "q": "Сделайте окно подтверждения, которое открывается кнопкой без скриптов.\n\nЧто должно быть на странице:\n- <dialog> с id, равным confirm, закрытый, с заголовком <h2> внутри;\n- кнопка вне окна «Удалить» открывает его как модальное (command и commandfor);\n- кнопка внутри окна «Отмена» закрывает его.",
    "lang": "html",
    "starter": "",
    "solution": "<button type=\"button\" commandfor=\"confirm\" command=\"show-modal\">Удалить</button>\n<dialog id=\"confirm\" aria-labelledby=\"confirm-title\">\n  <h2 id=\"confirm-title\">Удалить фото?</h2>\n  <button type=\"button\" commandfor=\"confirm\" command=\"close\">Отмена</button>\n</dialog>",
    "method": "commandfor указывает, чем управляет кнопка, command — что сделать. show-modal затемняет страницу и не даёт ею пользоваться, пока окно открыто.",
    "tests": [
     {
      "check": "doc.querySelector('dialog#confirm')?.open === false && doc.querySelector('dialog h2')?.textContent.trim().length > 0",
      "label": "Окно confirm закрыто, внутри заголовок"
     },
     {
      "check": "[...doc.querySelectorAll('button')].some(b => !b.closest('dialog') && b.textContent.trim() === 'Удалить' && b.getAttribute('commandfor') === 'confirm' && b.getAttribute('command') === 'show-modal')",
      "label": "Кнопка «Удалить» открывает окно"
     },
     {
      "check": "[...doc.querySelectorAll('dialog button')].some(b => b.textContent.trim() === 'Отмена' && b.getAttribute('commandfor') === 'confirm' && b.getAttribute('command') === 'close')",
      "label": "Кнопка «Отмена» закрывает окно"
     }
    ]
   },
   {
    "q": "Спросите мнение в окне с формой, которая ничего не отправляет, а только закрывает окно.\n\nЧто должно быть на странице:\n- <dialog> с формой, у которой method равен dialog;\n- в форме абзац с вопросом;\n- две кнопки: «Да» со значением yes и «Нет» со значением no.",
    "lang": "html",
    "starter": "",
    "solution": "<dialog id=\"rate\">\n  <form method=\"dialog\">\n    <p>Вам понравился урок?</p>\n    <button value=\"yes\">Да</button>\n    <button value=\"no\">Нет</button>\n  </form>\n</dialog>",
    "method": "Обычная форма ушла бы на сервер. С method=\"dialog\" окно просто закрывается и запоминает значение нажатой кнопки.",
    "tests": [
     {
      "check": "doc.querySelector('dialog > form, dialog form')?.getAttribute('method') === 'dialog'",
      "label": "Форма с method=\"dialog\" внутри окна"
     },
     {
      "check": "doc.querySelector('dialog form p')?.textContent.trim().length > 0",
      "label": "Есть вопрос"
     },
     {
      "check": "[...doc.querySelectorAll('dialog form button')].map(b => b.textContent.trim() + ':' + b.value).join() === 'Да:yes,Нет:no'",
      "label": "Кнопки «Да» и «Нет» со значениями"
     }
    ]
   },
   {
    "q": "Исправьте раскрывающийся блок: заголовок стоит не на своём месте, а внутри него лежит ссылка.\n\nЧто должно быть на странице:\n- <details>, где <summary> стоит первым и содержит только текст «Состав»;\n- ссылка на recipe.html находится в <details>, но не внутри <summary>.",
    "lang": "html",
    "starter": "<details>\n  <p>Мука, вода, соль.</p>\n  <summary>Состав <a href=\"recipe.html\">рецепт</a></summary>\n</details>",
    "solution": "<details>\n  <summary>Состав</summary>\n  <p>Мука, вода, соль. <a href=\"recipe.html\">Весь рецепт</a></p>\n</details>",
    "method": "Щелчок по summary раскрывает блок, а щелчок по ссылке уводит со страницы. Вместе они путают, поэтому ссылку переносят в содержимое.",
    "tests": [
     {
      "check": "doc.querySelector('details')?.firstElementChild?.tagName === 'SUMMARY'",
      "label": "summary стоит первым"
     },
     {
      "check": "doc.querySelector('summary')?.textContent.trim() === 'Состав' && doc.querySelector('summary').children.length === 0",
      "label": "В summary только текст «Состав»"
     },
     {
      "check": "doc.querySelector('details a[href=\"recipe.html\"]') !== null && doc.querySelector('summary a') === null",
      "label": "Ссылка осталась внутри details"
     }
    ]
   },
   {
    "q": "Сделайте уведомление, которое не исчезает от случайного щелчка мимо.\n\nЧто должно быть на странице:\n- кнопка «Показать», открывающая блок notice;\n- блок с id, равным notice, во всплывающем режиме manual, внутри абзац с текстом;\n- внутри блока кнопка «Закрыть», которая только закрывает его.",
    "lang": "html",
    "starter": "",
    "solution": "<button type=\"button\" popovertarget=\"notice\">Показать</button>\n<div id=\"notice\" popover=\"manual\">\n  <p>Заказ принят!</p>\n  <button type=\"button\" popovertarget=\"notice\" popovertargetaction=\"hide\">Закрыть</button>\n</div>",
    "method": "В режиме manual окошко закрывается только кнопкой, поэтому она обязательна. popovertargetaction=\"hide\" уточняет: эта кнопка лишь закрывает.",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('button')].some(b => b.textContent.trim() === 'Показать' && b.getAttribute('popovertarget') === 'notice' && !b.closest('#notice'))",
      "label": "Кнопка «Показать» связана с блоком"
     },
     {
      "check": "doc.getElementById('notice')?.getAttribute('popover') === 'manual' && doc.querySelector('#notice p')?.textContent.trim().length > 0",
      "label": "Блок в режиме manual с текстом"
     },
     {
      "check": "[...doc.querySelectorAll('#notice button')].some(b => b.textContent.trim() === 'Закрыть' && b.getAttribute('popovertarget') === 'notice' && b.getAttribute('popovertargetaction') === 'hide')",
      "label": "Кнопка «Закрыть» внутри блока"
     }
    ]
   },
   {
    "q": "Дайте окну понятное имя для экранного диктора и способ закрыться.\n\nЧто должно быть на странице:\n- <dialog> с id, равным info, связан со своим заголовком через aria-labelledby;\n- у заголовка <h2> есть id;\n- внутри окна кнопка с непустым текстом, закрывающая его: через command, равный close, или через форму с method, равным dialog.",
    "lang": "html",
    "starter": "<dialog id=\"info\">\n  <h2>Режим работы</h2>\n  <p>Каждый день с 9 до 18.</p>\n</dialog>",
    "solution": "<dialog id=\"info\" aria-labelledby=\"info-title\">\n  <h2 id=\"info-title\">Режим работы</h2>\n  <p>Каждый день с 9 до 18.</p>\n  <button type=\"button\" commandfor=\"info\" command=\"close\">Закрыть</button>\n</dialog>",
    "method": "aria-labelledby берёт имя окна из видимого заголовка. Esc знают не все, поэтому кнопка закрытия должна быть всегда.",
    "tests": [
     {
      "check": "((d) => !!d && !!d.getAttribute('aria-labelledby') && doc.getElementById(d.getAttribute('aria-labelledby'))?.closest('dialog') === d)(doc.querySelector('dialog#info'))",
      "label": "Имя окна взято из заголовка"
     },
     {
      "check": "doc.querySelector('dialog h2[id]')?.textContent.trim() === 'Режим работы'",
      "label": "Заголовок на месте"
     },
     {
      "check": "[...doc.querySelectorAll('dialog button')].some(b => b.textContent.trim() && ((b.getAttribute('command') === 'close' && b.getAttribute('commandfor') === 'info') || b.closest('form')?.getAttribute('method') === 'dialog'))",
      "label": "Есть кнопка закрытия"
     }
    ]
   },
   {
    "q": "Выберите подходящий элемент для каждого случая.\n\nЧто должно быть на странице:\n- технические характеристики спрятаны в <details> с <summary> «Характеристики» и списком <ul> внутри;\n- подсказка о размере открывается кнопкой «Какой размер?» во всплывающем блоке с id, равным size-help;\n- предупреждение «Товар хрупкий» видно всегда: это обычный абзац вне <details> и всплывающего блока.",
    "lang": "html",
    "starter": "",
    "solution": "<p>Товар хрупкий</p>\n<details>\n  <summary>Характеристики</summary>\n  <ul>\n    <li>Высота 20 см</li>\n    <li>Вес 300 г</li>\n  </ul>\n</details>\n<button type=\"button\" popovertarget=\"size-help\">Какой размер?</button>\n<div id=\"size-help\" popover>\n  <p>Выбирайте на размер больше.</p>\n</div>",
    "method": "Подробности — details, короткая подсказка — popover. Предупреждение прятать нельзя: его должны увидеть все.",
    "tests": [
     {
      "check": "doc.querySelector('details > summary')?.textContent.trim() === 'Характеристики' && doc.querySelectorAll('details ul > li').length > 0",
      "label": "Характеристики в details со списком"
     },
     {
      "check": "[...doc.querySelectorAll('button')].some(b => b.textContent.trim() === 'Какой размер?' && b.getAttribute('popovertarget') === 'size-help') && doc.querySelector('#size-help[popover]')?.textContent.trim().length > 0",
      "label": "Подсказка открывается кнопкой"
     },
     {
      "check": "[...doc.querySelectorAll('p')].some(p => p.textContent.trim() === 'Товар хрупкий' && !p.closest('details, [popover], dialog'))",
      "label": "Предупреждение видно всегда"
     }
    ]
   },
   {
    "q": "Соберите страницу товара с меню, вопросами и окном заказа.\n\nЧто должно быть на странице:\n- кнопка «Меню», открывающая всплывающий блок с id, равным menu, где есть <nav> минимум с двумя ссылками;\n- два <details> с общим именем info, у каждого <summary> и абзац;\n- кнопка «Заказать», открывающая модальное окно с id, равным order;\n- в окне заголовок <h2>, подписанное обязательное поле phone и форма с method, равным dialog.",
    "lang": "html",
    "starter": "",
    "solution": "<button type=\"button\" popovertarget=\"menu\">Меню</button>\n<div id=\"menu\" popover>\n  <nav>\n    <a href=\"index.html\">Главная</a>\n    <a href=\"catalog.html\">Каталог</a>\n  </nav>\n</div>\n<h1>Ваза</h1>\n<details name=\"info\">\n  <summary>Доставка</summary>\n  <p>Два дня.</p>\n</details>\n<details name=\"info\">\n  <summary>Возврат</summary>\n  <p>В течение 14 дней.</p>\n</details>\n<button type=\"button\" commandfor=\"order\" command=\"show-modal\">Заказать</button>\n<dialog id=\"order\" aria-labelledby=\"order-title\">\n  <h2 id=\"order-title\">Оформление заказа</h2>\n  <form method=\"dialog\">\n    <label for=\"phone\">Телефон</label>\n    <input type=\"tel\" id=\"phone\" name=\"phone\" required>\n    <button>Отправить</button>\n  </form>\n</dialog>",
    "method": "Меню — popover: лёгкое и закрывается щелчком мимо. Вопросы — details с общим именем. Оформление заказа требует внимания, поэтому модальное окно.",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('button')].some(b => b.textContent.trim() === 'Меню' && b.getAttribute('popovertarget') === 'menu') && doc.querySelectorAll('#menu[popover] nav a[href]').length >= 2",
      "label": "Кнопка «Меню» открывает навигацию"
     },
     {
      "check": "doc.querySelectorAll('details[name=\"info\"] > summary').length === 2 && doc.querySelectorAll('details[name=\"info\"] > p').length >= 2",
      "label": "Аккордеон из двух вопросов"
     },
     {
      "check": "[...doc.querySelectorAll('button')].some(b => b.textContent.trim() === 'Заказать' && b.getAttribute('commandfor') === 'order' && b.getAttribute('command') === 'show-modal') && doc.querySelector('dialog#order h2') !== null && doc.querySelector('dialog#order form[method=\"dialog\"] [name=\"phone\"]')?.required === true && doc.querySelector('[name=\"phone\"]').labels.length > 0",
      "label": "Окно заказа с формой"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что видно на странице, пока <details> закрыт?",
    "o": [
     "Только первый абзац",
     "Ничего",
     "Только <summary>",
     "Всё содержимое серым цветом"
    ],
    "a": 2,
    "e": "Остальное появляется после щелчка по заголовку."
   },
   {
    "q": "Как сделать, чтобы из нескольких <details> открытым был только один?",
    "o": [
     "Дать им одинаковый name",
     "Дать им одинаковый id",
     "Вложить друг в друга",
     "Поставить всем open"
    ],
    "a": 0,
    "e": "Это работает так же, как группа радиокнопок."
   },
   {
    "q": "Чем модальное окно отличается от немодального?",
    "o": [
     "Оно всегда больше",
     "Пока оно открыто, остальной страницей пользоваться нельзя",
     "Его нельзя закрыть",
     "Оно открывается в новой вкладке"
    ],
    "a": 1,
    "e": "Модальное окно нужно для вопросов, требующих ответа."
   },
   {
    "q": "Какая команда открывает модальное окно?",
    "o": [
     "open",
     "toggle-popover",
     "show-modal",
     "popover"
    ],
    "a": 2,
    "e": "Её пишут в атрибуте command, а id окна — в commandfor."
   },
   {
    "q": "Что делает форма с method=\"dialog\"?",
    "o": [
     "Открывает новое окно",
     "Отправляет данные методом GET",
     "Закрывает окно, ничего не отправляя на сервер",
     "Очищает поля"
    ],
    "a": 2,
    "e": "Окно запоминает значение нажатой кнопки."
   },
   {
    "q": "Как закрыть popover=\"manual\"?",
    "o": [
     "Щелчком мимо",
     "Клавишей Esc",
     "Только кнопкой или скриптом",
     "Он закрывается сам через минуту"
    ],
    "a": 2,
    "e": "Щелчок мимо и Esc закрывают режим auto."
   },
   {
    "q": "На каких элементах можно использовать popover?",
    "o": [
     "Только на <div>",
     "На любых: это глобальный атрибут",
     "Только на <dialog>",
     "Только на <menu>"
    ],
    "a": 1,
    "e": "Смысл содержимого при этом нужно передать обычными элементами."
   },
   {
    "q": "Почему не стоит писать open у <dialog> вручную?",
    "o": [
     "Браузер выдаст ошибку",
     "Окно откроется немодальным, без затемнения и защиты страницы",
     "Окно нельзя будет стилизовать",
     "Окно закроется через секунду"
    ],
    "a": 1,
    "e": "Модальным окно делает только команда show-modal или метод showModal()."
   },
   {
    "q": "Что подойдёт для вопроса «Удалить аккаунт навсегда?»?",
    "o": [
     "<details>",
     "popover",
     "Атрибут title",
     "Модальный <dialog>"
    ],
    "a": 3,
    "e": "Без ответа продолжать нельзя, значит, нужно модальное окно."
   },
   {
    "q": "Что не стоит прятать в <details>?",
    "o": [
     "Ответ на редкий вопрос",
     "Цену товара",
     "Технические подробности",
     "Историю версий"
    ],
    "a": 1,
    "e": "То, что нужно каждому, должно быть видно сразу."
   }
  ]
 },
 {
  "id": "html-6-3",
  "body": "## Сайты собирают из одинаковых деталей\nОткройте любой магазин или блог, и вы увидите одни и те же блоки: шапка, «хлебные крошки», карточки, номера страниц, комментарии. Придумывать разметку для каждого заново не нужно: есть проверенные образцы. В этом уроке соберём набор таких блоков. Все теги вам уже знакомы, новое здесь — как они работают **вместе**.\n\n## Шапка сайта\n```html\n<header>\n  <a href=\"index.html\"><img src=\"logo.svg\" width=\"120\" height=\"40\" alt=\"Чайная лавка — на главную\"></a>\n  <nav aria-label=\"Основное меню\">\n    <ul>\n      <li><a href=\"catalog.html\" aria-current=\"page\">Каталог</a></li>\n      <li><a href=\"about.html\">О нас</a></li>\n    </ul>\n  </nav>\n  <search>\n    <form action=\"/search\">\n      <label for=\"q\">Поиск по сайту</label>\n      <input type=\"search\" id=\"q\" name=\"q\">\n      <button type=\"submit\">Найти</button>\n    </form>\n  </search>\n</header>\n```\n- У логотипа-ссылки `alt` говорит, **куда** она ведёт.\n- `aria-current=\"page\"` отмечает текущую страницу: и диктор скажет об этом, и стилем её легко выделить.\n- Если `<nav>` несколько, каждому дают имя через `aria-label`.\n\n### Элемент search\n`<search>` — сравнительно новый элемент-ориентир: внутри него поиск или фильтры. Диктор позволяет перепрыгнуть к нему сразу. Он не заменяет форму, а оборачивает её.\n\n## Хлебные крошки\nПуть от главной до текущей страницы: «Главная → Чай → Зелёный чай». Порядок важен, поэтому `<ol>`:\n```html\n<nav aria-label=\"Хлебные крошки\">\n  <ol>\n    <li><a href=\"/\">Главная</a></li>\n    <li><a href=\"/tea/\">Чай</a></li>\n    <li><a href=\"/tea/green/\" aria-current=\"page\">Зелёный чай</a></li>\n  </ol>\n</nav>\n```\nСтрелки между пунктами добавляют стилями, а не символами в тексте: иначе диктор прочитает «Главная больше Чай больше».\n\n## Заголовок с подзаголовком: hgroup\n```html\n<hgroup>\n  <h1>Как заварить чай</h1>\n  <p>Пять ошибок, которые портят вкус</p>\n</hgroup>\n```\n`<hgroup>` связывает **один** заголовок с поясняющими абзацами. Подзаголовок — не `<h2>`: он не открывает новый раздел, поэтому это обычный `<p>`.\n\n## Карточка товара\n```html\n<article>\n  <h3><a href=\"green-tea.html\">Зелёный чай «Весна»</a></h3>\n  <img src=\"green.jpg\" width=\"300\" height=\"200\" alt=\"Листья зелёного чая в чашке\" loading=\"lazy\">\n  <p>Собран в апреле, лёгкий вкус.</p>\n  <p><s aria-label=\"Старая цена\">600 ₽</s> <strong>450 ₽</strong></p>\n  <button type=\"button\">В корзину</button>\n</article>\n```\nПочему `<article>`? Карточка понятна сама по себе, даже если вынуть её со страницы. Заголовок стоит первым: диктор сначала узнает, о каком товаре речь.\n\n### Каталог карточек\nКарточки одного вида — это список. Поэтому каталог делают через `<ul>`, а карточку кладут в `<li>`:\n```html\n<section aria-labelledby=\"new\">\n  <h2 id=\"new\">Новинки</h2>\n  <ul>\n    <li><article>...</article></li>\n    <li><article>...</article></li>\n  </ul>\n</section>\n```\nДиктор объявит количество товаров. `aria-labelledby` даёт разделу имя из его заголовка.\n\n## Постраничная навигация\n```html\n<nav aria-label=\"Страницы каталога\">\n  <ul>\n    <li><a href=\"?page=1\" rel=\"prev\" aria-label=\"Предыдущая страница\">←</a></li>\n    <li><a href=\"?page=1\" aria-label=\"Страница 1\">1</a></li>\n    <li><a href=\"?page=2\" aria-label=\"Страница 2\" aria-current=\"page\">2</a></li>\n    <li><a href=\"?page=3\" aria-label=\"Страница 3\">3</a></li>\n    <li><a href=\"?page=3\" rel=\"next\" aria-label=\"Следующая страница\">→</a></li>\n  </ul>\n</nav>\n```\nСсылка «3» или «→» вне контекста непонятна, `aria-label` объясняет её диктору. `rel=\"prev\"` и `rel=\"next\"` описывают связь страниц.\n\n## Комментарии\nКомментарий — самостоятельная запись, то есть `<article>` внутри статьи:\n```html\n<article>\n  <h1>Как заварить чай</h1>\n  <p>...</p>\n  <section aria-labelledby=\"comments\">\n    <h2 id=\"comments\">Комментарии (2)</h2>\n    <article>\n      <header>\n        <h3>Анна</h3>\n        <p><time datetime=\"2026-03-10T14:30\">10 марта, 14:30</time></p>\n      </header>\n      <p>Спасибо, теперь получается вкусно!</p>\n      <article>\n        <header><h4>Борис</h4></header>\n        <p>Анна, попробуйте ещё и белый чай.</p>\n      </article>\n    </article>\n  </section>\n</article>\n```\nОтвет вложен в комментарий, на который отвечают. У `<article>` может быть собственный `<header>` — это не шапка сайта.\n\n## Блок автора\n```html\n<footer>\n  <p>Автор: <a href=\"anna.html\" rel=\"author\">Анна Ким</a></p>\n  <address>Связаться: <a href=\"mailto:anna@example.com\">anna@example.com</a></address>\n</footer>\n```\n`<footer>` внутри `<article>` относится к статье. `<address>` — контакты автора статьи или владельца сайта, а не любой почтовый адрес.\n\n## Первый экран\nПервое, что видит посетитель: заголовок, одна фраза и одна главная кнопка.\n```html\n<section aria-labelledby=\"hero-title\">\n  <h1 id=\"hero-title\">Свежий чай с доставкой за день</h1>\n  <p>Более 50 сортов прямо с плантаций.</p>\n  <a href=\"catalog.html\">Выбрать чай</a>\n</section>\n```\nЗдесь ссылка, а не кнопка: она **ведёт** на другую страницу. `<button>` что-то **делает** на текущей.\n\n## Отзывы\n```html\n<figure>\n  <blockquote>\n    <p>Лучший чай в городе, заказываю третий год.</p>\n  </blockquote>\n  <figcaption>Мария, Самарканд</figcaption>\n</figure>\n```\nСлова клиента — цитата, подпись под ними — `<figcaption>`.\n\n## Подвал\nКонтакты, вторая навигация и авторские права:\n```html\n<footer>\n  <nav aria-label=\"Служебные ссылки\">\n    <ul>\n      <li><a href=\"delivery.html\">Доставка</a></li>\n      <li><a href=\"privacy.html\">Конфиденциальность</a></li>\n    </ul>\n  </nav>\n  <p><small>© 2026 Чайная лавка</small></p>\n</footer>\n```\n\n## Как собирать страницу\n- Сначала выпишите блоки сверху вниз словами.\n- Для каждого найдите элемент-ориентир: `header`, `nav`, `main`, `section`, `footer`.\n- Проставьте заголовки: один `<h1>`, разделы `<h2>`, карточки `<h3>`.\n- Прочитайте только заголовки. Если по ним понятно, о чём страница, структура хорошая.\n\n## Типичные ошибки\n- Стрелки `>` и `/` текстом в хлебных крошках.\n- Несколько `<nav>` без имён.\n- Подзаголовок как `<h2>`.\n- Карточки в `<div>` без заголовков.\n- Кнопка вместо ссылки для перехода на страницу.",
  "tasks": [
   {
    "q": "Сделайте хлебные крошки.\n\nЧто должно быть на странице:\n- <nav> с aria-label «Хлебные крошки»;\n- внутри <ol> из трёх пунктов со ссылками: «Главная», «Чай», «Зелёный чай»;\n- последняя ссылка отмечена как текущая страница;\n- стрелок и косых черт в тексте нет.",
    "lang": "html",
    "starter": "",
    "solution": "<nav aria-label=\"Хлебные крошки\">\n  <ol>\n    <li><a href=\"/\">Главная</a></li>\n    <li><a href=\"/tea/\">Чай</a></li>\n    <li><a href=\"/tea/green/\" aria-current=\"page\">Зелёный чай</a></li>\n  </ol>\n</nav>",
    "method": "Порядок пунктов — это путь по сайту, поэтому <ol>. Разделители рисуют стилями, чтобы их не читал диктор.",
    "tests": [
     {
      "check": "doc.querySelector('nav')?.getAttribute('aria-label') === 'Хлебные крошки'",
      "label": "Навигация с именем «Хлебные крошки»"
     },
     {
      "check": "[...doc.querySelectorAll('nav > ol > li')].map(l => l.textContent.trim()).join('|') === 'Главная|Чай|Зелёный чай' && doc.querySelectorAll('nav li > a[href]').length === 3",
      "label": "Три ссылки в ol без лишних символов"
     },
     {
      "check": "doc.querySelectorAll('[aria-current=\"page\"]').length === 1 && doc.querySelector('nav li:last-child > a')?.getAttribute('aria-current') === 'page'",
      "label": "Последняя отмечена как текущая"
     }
    ]
   },
   {
    "q": "Свяжите заголовок статьи с подзаголовком.\n\nЧто должно быть на странице:\n- <hgroup> с заголовком <h1> «Как заварить чай»;\n- внутри него после заголовка абзац <p> «Пять частых ошибок»;\n- элементов <h2> нет.",
    "lang": "html",
    "starter": "<h1>Как заварить чай</h1>\n<h2>Пять частых ошибок</h2>",
    "solution": "<hgroup>\n  <h1>Как заварить чай</h1>\n  <p>Пять частых ошибок</p>\n</hgroup>",
    "method": "Подзаголовок не открывает новый раздел, поэтому <h2> здесь портил бы структуру. <hgroup> объединяет заголовок и пояснение.",
    "tests": [
     {
      "check": "doc.querySelector('hgroup > h1')?.textContent.trim() === 'Как заварить чай'",
      "label": "Заголовок внутри hgroup"
     },
     {
      "check": "doc.querySelector('hgroup > h1 + p')?.textContent.trim() === 'Пять частых ошибок'",
      "label": "Подзаголовок — абзац после заголовка"
     },
     {
      "check": "doc.querySelector('hgroup') !== null && doc.querySelector('h2') === null",
      "label": "Элементов h2 нет"
     }
    ]
   },
   {
    "q": "Оформите поиск по сайту с элементом-ориентиром.\n\nЧто должно быть на странице:\n- элемент <search>, внутри него форма;\n- в форме поле типа search с именем q и связанной подписью;\n- кнопка отправки «Найти».",
    "lang": "html",
    "starter": "",
    "solution": "<search>\n  <form action=\"/search\">\n    <label for=\"q\">Поиск по сайту</label>\n    <input type=\"search\" id=\"q\" name=\"q\">\n    <button type=\"submit\">Найти</button>\n  </form>\n</search>",
    "method": "<search> лишь сообщает, что внутри поиск. Отправляет запрос по-прежнему форма.",
    "tests": [
     {
      "check": "doc.querySelector('search > form, search form') !== null",
      "label": "Форма внутри search"
     },
     {
      "check": "doc.querySelector('search input[type=\"search\"][name=\"q\"]')?.labels[0]?.textContent.trim().length > 0",
      "label": "Поле поиска с именем и подписью"
     },
     {
      "check": "doc.querySelector('search button')?.textContent.trim() === 'Найти' && doc.querySelector('search button').type === 'submit'",
      "label": "Кнопка «Найти»"
     }
    ]
   },
   {
    "q": "Сверстайте карточку товара.\n\nЧто должно быть на странице:\n- <article>, первым внутри заголовок <h3> со ссылкой на товар;\n- картинка с непустым alt и размерами;\n- абзац, где старая цена в <s>, а новая в <strong>;\n- кнопка «В корзину» типа button.",
    "lang": "html",
    "starter": "",
    "solution": "<article>\n  <h3><a href=\"green-tea.html\">Зелёный чай</a></h3>\n  <img src=\"green.jpg\" width=\"300\" height=\"200\" alt=\"Листья зелёного чая в чашке\">\n  <p><s>600 ₽</s> <strong>450 ₽</strong></p>\n  <button type=\"button\">В корзину</button>\n</article>",
    "method": "Карточка понятна сама по себе — это <article>. Название — ссылка, она ведёт на страницу, а «В корзину» — действие, поэтому кнопка.",
    "tests": [
     {
      "check": "doc.querySelector('article')?.firstElementChild?.matches('h3') === true && doc.querySelector('article > h3 > a[href]')?.textContent.trim().length > 0",
      "label": "Карточка начинается с заголовка-ссылки"
     },
     {
      "check": "doc.querySelector('article img')?.alt.trim().length > 0 && doc.querySelector('article img').hasAttribute('width') && doc.querySelector('article img').hasAttribute('height')",
      "label": "Картинка с alt и размерами"
     },
     {
      "check": "doc.querySelector('article p > s ~ strong') !== null && doc.querySelector('article button')?.textContent.trim() === 'В корзину' && doc.querySelector('article button').type === 'button'",
      "label": "Две цены и кнопка"
     }
    ]
   },
   {
    "q": "Соберите каталог из двух карточек как список внутри раздела с именем.\n\nЧто должно быть на странице:\n- <section>, имя которого через aria-labelledby берётся из заголовка <h2> «Новинки»;\n- внутри список <ul> из двух пунктов;\n- в каждом пункте <article> с непустым заголовком <h3>.",
    "lang": "html",
    "starter": "",
    "solution": "<section aria-labelledby=\"new\">\n  <h2 id=\"new\">Новинки</h2>\n  <ul>\n    <li><article><h3>Зелёный чай</h3><p>450 ₽</p></article></li>\n    <li><article><h3>Чёрный чай</h3><p>380 ₽</p></article></li>\n  </ul>\n</section>",
    "method": "Одинаковые карточки — это список, и диктор назовёт их количество. id заголовка связан с aria-labelledby раздела.",
    "tests": [
     {
      "check": "((s) => !!s && doc.getElementById(s.getAttribute('aria-labelledby') || '-')?.matches('section > h2') === true && doc.querySelector('section > h2').textContent.trim() === 'Новинки')(doc.querySelector('section'))",
      "label": "Раздел назван заголовком «Новинки»"
     },
     {
      "check": "doc.querySelectorAll('section > ul > li').length === 2",
      "label": "В списке два пункта"
     },
     {
      "check": "doc.querySelectorAll('section li > article').length === 2 && [...doc.querySelectorAll('li > article')].every(a => a.querySelector('h3')?.textContent.trim())",
      "label": "В каждом карточка с заголовком"
     }
    ]
   },
   {
    "q": "Сделайте номера страниц понятными для экранного диктора.\n\nЧто должно быть на странице:\n- <nav> с непустым aria-label;\n- список из четырёх ссылок: «1», «2», «3» и «→»;\n- у ссылок с цифрами aria-label «Страница 1», «Страница 2», «Страница 3», у стрелки «Следующая страница»;\n- вторая страница отмечена как текущая, у стрелки rel, равный next.",
    "lang": "html",
    "starter": "<nav>\n  <ul>\n    <li><a href=\"?page=1\">1</a></li>\n    <li><a href=\"?page=2\">2</a></li>\n    <li><a href=\"?page=3\">3</a></li>\n    <li><a href=\"?page=3\">→</a></li>\n  </ul>\n</nav>",
    "solution": "<nav aria-label=\"Страницы каталога\">\n  <ul>\n    <li><a href=\"?page=1\" aria-label=\"Страница 1\">1</a></li>\n    <li><a href=\"?page=2\" aria-label=\"Страница 2\" aria-current=\"page\">2</a></li>\n    <li><a href=\"?page=3\" aria-label=\"Страница 3\">3</a></li>\n    <li><a href=\"?page=3\" rel=\"next\" aria-label=\"Следующая страница\">→</a></li>\n  </ul>\n</nav>",
    "method": "Для глаз хватает цифры, а диктору нужен полный текст. aria-current сообщает, где человек сейчас.",
    "tests": [
     {
      "check": "doc.querySelector('nav')?.getAttribute('aria-label')?.trim().length > 0 && [...doc.querySelectorAll('nav li > a')].map(a => a.getAttribute('aria-label')).join('|') === 'Страница 1|Страница 2|Страница 3|Следующая страница'",
      "label": "Имена навигации и ссылок"
     },
     {
      "check": "doc.querySelectorAll('[aria-current=\"page\"]').length === 1 && doc.querySelector('[aria-current=\"page\"]').textContent.trim() === '2'",
      "label": "Текущая — вторая"
     },
     {
      "check": "doc.querySelector('nav li:last-child a')?.relList.contains('next') === true",
      "label": "У стрелки rel=\"next\""
     }
    ]
   },
   {
    "q": "Разметьте отзыв клиента.\n\nЧто должно быть на странице:\n- <figure>, внутри него <blockquote> с абзацем текста;\n- подпись <figcaption> «Мария, Самарканд» после цитаты.",
    "lang": "html",
    "starter": "",
    "solution": "<figure>\n  <blockquote>\n    <p>Лучший чай в городе.</p>\n  </blockquote>\n  <figcaption>Мария, Самарканд</figcaption>\n</figure>",
    "method": "Слова клиента — цитата. Имя автора — не часть цитаты, поэтому оно в подписи, а <figure> связывает их вместе.",
    "tests": [
     {
      "check": "doc.querySelector('figure > blockquote > p')?.textContent.trim().length > 0",
      "label": "Цитата с абзацем внутри figure"
     },
     {
      "check": "doc.querySelector('figure > figcaption')?.textContent.trim() === 'Мария, Самарканд'",
      "label": "Подпись «Мария, Самарканд»"
     },
     {
      "check": "doc.querySelector('figure > blockquote + figcaption') !== null",
      "label": "Подпись стоит после цитаты"
     }
    ]
   },
   {
    "q": "Разметьте обсуждение: комментарий и ответ на него.\n\nЧто должно быть на странице:\n- <section> с заголовком <h2> «Комментарии»;\n- в нём <article> с комментарием: <header> с именем в <h3> и датой в <time> с атрибутом datetime, затем абзац текста;\n- ответ — ещё один <article>, вложенный в первый, с именем в <h4> и абзацем.",
    "lang": "html",
    "starter": "",
    "solution": "<section>\n  <h2>Комментарии</h2>\n  <article>\n    <header>\n      <h3>Анна</h3>\n      <p><time datetime=\"2026-03-10\">10 марта</time></p>\n    </header>\n    <p>Спасибо за рецепт!</p>\n    <article>\n      <h4>Борис</h4>\n      <p>Попробуйте и белый чай.</p>\n    </article>\n  </article>\n</section>",
    "method": "Каждый комментарий — самостоятельная запись. Вложенность показывает, на что отвечают, а уровень заголовка опускается вместе с ней.",
    "tests": [
     {
      "check": "doc.querySelector('section > h2')?.textContent.trim() === 'Комментарии' && doc.querySelector('section > article > p')?.textContent.trim().length > 0",
      "label": "Раздел «Комментарии» с комментарием"
     },
     {
      "check": "doc.querySelector('section > article > header h3')?.textContent.trim().length > 0 && doc.querySelector('section > article > header time')?.hasAttribute('datetime') === true",
      "label": "Имя и дата в header"
     },
     {
      "check": "doc.querySelector('section > article > article h4')?.textContent.trim().length > 0 && doc.querySelector('article > article p')?.textContent.trim().length > 0",
      "label": "Ответ вложен в комментарий"
     }
    ]
   },
   {
    "q": "Сделайте первый экран сайта с одной главной ссылкой.\n\nЧто должно быть на странице:\n- <section>, имя которой через aria-labelledby берётся из <h1>;\n- <h1> с непустым текстом и абзац с пояснением;\n- ровно одна ссылка «Выбрать чай» на catalog.html; кнопок нет.",
    "lang": "html",
    "starter": "",
    "solution": "<section aria-labelledby=\"hero-title\">\n  <h1 id=\"hero-title\">Свежий чай с доставкой за день</h1>\n  <p>Более 50 сортов.</p>\n  <a href=\"catalog.html\">Выбрать чай</a>\n</section>",
    "method": "Действие ведёт на другую страницу, поэтому это ссылка, даже если стили сделают её похожей на кнопку. Одна главная ссылка не рассеивает внимание.",
    "tests": [
     {
      "check": "((s) => !!s && doc.getElementById(s.getAttribute('aria-labelledby') || '-')?.tagName === 'H1')(doc.querySelector('section'))",
      "label": "Имя раздела взято из h1"
     },
     {
      "check": "doc.querySelector('section h1')?.textContent.trim().length > 0 && doc.querySelector('section p')?.textContent.trim().length > 0",
      "label": "Есть заголовок и пояснение"
     },
     {
      "check": "doc.querySelectorAll('section a').length === 1 && doc.querySelector('section a').textContent.trim() === 'Выбрать чай' && doc.querySelector('section a').getAttribute('href') === 'catalog.html' && doc.querySelector('button') === null",
      "label": "Одна ссылка, кнопок нет"
     }
    ]
   },
   {
    "q": "Соберите каркас страницы магазина из готовых блоков.\n\nЧто должно быть на странице:\n- <header> с <nav> «Основное меню» (aria-label), в нём список минимум из двух ссылок, одна отмечена aria-current;\n- <main> с хлебными крошками (<nav> с aria-label «Хлебные крошки» и <ol>), одним <h1> и минимум двумя <article> с заголовками <h2> или <h3>;\n- <footer> со строкой авторских прав в <small>.",
    "lang": "html",
    "starter": "",
    "solution": "<header>\n  <nav aria-label=\"Основное меню\">\n    <ul>\n      <li><a href=\"catalog.html\" aria-current=\"page\">Каталог</a></li>\n      <li><a href=\"about.html\">О нас</a></li>\n    </ul>\n  </nav>\n</header>\n<main>\n  <nav aria-label=\"Хлебные крошки\">\n    <ol>\n      <li><a href=\"/\">Главная</a></li>\n      <li><a href=\"catalog.html\">Каталог</a></li>\n    </ol>\n  </nav>\n  <h1>Каталог чая</h1>\n  <article>\n    <h2>Зелёный чай</h2>\n    <p>450 ₽</p>\n  </article>\n  <article>\n    <h2>Чёрный чай</h2>\n    <p>380 ₽</p>\n  </article>\n</main>\n<footer>\n  <p><small>© 2026 Чайная лавка</small></p>\n</footer>",
    "method": "Две навигации различаются именами. Прочитайте только заголовки: «Каталог чая, Зелёный чай, Чёрный чай» — страница понятна и без остального текста.",
    "tests": [
     {
      "check": "doc.querySelectorAll('header nav[aria-label=\"Основное меню\"] ul > li > a').length >= 2 && doc.querySelector('header [aria-current=\"page\"]') !== null",
      "label": "Шапка с главным меню"
     },
     {
      "check": "doc.querySelectorAll('main nav[aria-label=\"Хлебные крошки\"] ol > li').length >= 2 && doc.querySelectorAll('h1').length === 1 && doc.querySelector('main h1') !== null && [...doc.querySelectorAll('main article')].filter(a => a.querySelector('h2, h3')?.textContent.trim()).length >= 2",
      "label": "Основная часть: крошки, h1 и карточки"
     },
     {
      "check": "doc.querySelector('footer small')?.textContent.trim().length > 0",
      "label": "Подвал с авторскими правами"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему хлебные крошки делают через <ol>?",
    "o": [
     "<ul> нельзя класть в <nav>",
     "Порядок пунктов — это путь по сайту",
     "Чтобы видеть номера",
     "Так быстрее загружается"
    ],
    "a": 1,
    "e": "Номера потом убирают стилями, а порядок остаётся в разметке."
   },
   {
    "q": "Как отметить текущую страницу в меню?",
    "o": [
     "class=\"page\"",
     "aria-current=\"page\"",
     "rel=\"current\"",
     "title=\"текущая\""
    ],
    "a": 1,
    "e": "Диктор скажет «текущая страница», а стили смогут выделить ссылку."
   },
   {
    "q": "Что внутри <hgroup>?",
    "o": [
     "Все заголовки страницы",
     "Один заголовок и поясняющие абзацы",
     "Несколько <h1>",
     "Меню и поиск"
    ],
    "a": 1,
    "e": "Элемент связывает заголовок с подзаголовком."
   },
   {
    "q": "Почему карточки каталога кладут в список?",
    "o": [
     "Диктор сообщит их количество",
     "Иначе они не встанут в ряд",
     "<article> нельзя использовать без <li>",
     "Так требует поисковик"
    ],
    "a": 0,
    "e": "Однородные элементы — это список, и человеку полезно знать его длину."
   },
   {
    "q": "На странице два <nav>. Что нужно сделать?",
    "o": [
     "Удалить один из них",
     "Вложить один в другой",
     "Заменить второй на <div>",
     "Дать каждому имя через aria-label"
    ],
    "a": 3,
    "e": "Тогда в списке ориентиров их можно различить."
   },
   {
    "q": "Кнопка «В каталог» открывает другую страницу. Какой элемент верен?",
    "o": [
     "<a href>",
     "<button>",
     "<div>",
     "<input type=\"button\">"
    ],
    "a": 0,
    "e": "Переход — это ссылка, даже если она выглядит как кнопка."
   },
   {
    "q": "Как разметить ответ на комментарий?",
    "o": [
     "<aside> внизу страницы",
     "<blockquote> рядом",
     "<article> внутри <article> комментария",
     "<h6> под комментарием"
    ],
    "a": 2,
    "e": "Вложенность показывает, на что отвечают."
   },
   {
    "q": "К чему относится <footer> внутри <article>?",
    "o": [
     "Ко всему сайту",
     "К этой статье",
     "К следующей статье",
     "Ни к чему, это ошибка"
    ],
    "a": 1,
    "e": "header и footer относятся к ближайшему разделу."
   },
   {
    "q": "Что делает элемент <search>?",
    "o": [
     "Ищет текст на странице",
     "Заменяет форму",
     "Обозначает область поиска или фильтров",
     "Подключает поисковую систему"
    ],
    "a": 2,
    "e": "Сам он ничего не ищет, форма внутри по-прежнему нужна."
   },
   {
    "q": "Почему стрелки между крошками не пишут текстом?",
    "o": [
     "Диктор прочитает их вслух, а смысла в них нет",
     "Стрелок нет в UTF-8",
     "Ссылки перестанут работать",
     "Браузер удалит их"
    ],
    "a": 0,
    "e": "Украшения добавляют через CSS."
   }
  ]
 },
 {
  "id": "html-7-2",
  "body": "## Как рассказать поисковику о содержании\nЧеловек видит «450 ₽» рядом с фотографией и понимает: это цена товара. Для программы это просто текст. **Структурированные данные** — описание страницы на языке, который программа понимает однозначно: «это товар, его цена 450, валюта — рубль».\n\nЧто это даёт:\n- в поиске страница может получить **расширенный вид**: цену, рейтинг, фото, путь по сайту;\n- поисковики и голосовые помощники точнее понимают, о чём страница.\n\nЧего это не даёт: гарантии. Поисковик сам решает, показывать ли расширенный вид, и правила со временем меняются. Например, Google долго показывал в выдаче вопросы и ответы (`FAQPage`), а в мае 2026 года перестал. Поэтому перед работой смотрите свежую документацию поисковика.\n\n## Словарь schema.org\nЧтобы все говорили на одном языке, крупные поисковики договорились о словаре **schema.org**. В нём описаны типы и их свойства:\n- `Organization` — организация, `LocalBusiness` — местная компания;\n- `Product` — товар, `Offer` — предложение с ценой;\n- `Article` — статья, `Person` — человек;\n- `BreadcrumbList` — хлебные крошки;\n- `Event` — событие, `Recipe` — рецепт, `VideoObject` — видео.\n\n## Немного о JSON\nСамый удобный способ записи — **JSON-LD**. JSON — это текстовый формат данных. Правил немного:\n- данные лежат в фигурных скобках `{ }` парами `\"имя\": значение`;\n- пары разделяет запятая, после **последней** запятой нет;\n- имена и строки — только в **двойных прямых** кавычках;\n- числа пишут без кавычек;\n- список значений — в квадратных скобках `[ ]`;\n- значением может быть ещё один объект в `{ }`;\n- комментариев в JSON нет.\n```json\n{\n  \"name\": \"Зелёный чай\",\n  \"price\": 450,\n  \"tags\": [\"чай\", \"весна\"],\n  \"maker\": { \"name\": \"Чайная лавка\" }\n}\n```\nОдна лишняя запятая — и весь блок не читается, поэтому после правки его обязательно проверяют.\n\n## JSON-LD на странице\nДанные кладут в элемент `<script>` с особым типом:\n```html\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Organization\",\n  \"name\": \"Чайная лавка\",\n  \"url\": \"https://tea.example/\",\n  \"logo\": \"https://tea.example/logo.png\",\n  \"telephone\": \"+998901234567\"\n}\n</script>\n```\n- `<script>` обычно содержит программу, но с этим типом браузер ничего не выполняет: это просто данные;\n- `@context` — какой словарь используем;\n- `@type` — что описываем;\n- остальное — свойства из словаря.\n\nМесто — `<head>` или `<body>`, на экране блок не виден. Адреса пишут полностью, с `https://`.\n\n## Статья\n```html\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Article\",\n  \"headline\": \"Как заварить зелёный чай\",\n  \"image\": [\"https://tea.example/img/brew.jpg\"],\n  \"datePublished\": \"2026-03-10\",\n  \"dateModified\": \"2026-03-15\",\n  \"author\": {\n    \"@type\": \"Person\",\n    \"name\": \"Анна Ким\",\n    \"url\": \"https://tea.example/anna.html\"\n  }\n}\n</script>\n```\n`author` — вложенный объект со своим типом. Даты — в знакомом формате `ГГГГ-ММ-ДД`.\n\n## Товар с ценой\n```html\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Product\",\n  \"name\": \"Зелёный чай «Весна»\",\n  \"image\": \"https://tea.example/img/green.jpg\",\n  \"description\": \"Листовой чай, собран в апреле.\",\n  \"offers\": {\n    \"@type\": \"Offer\",\n    \"price\": \"450.00\",\n    \"priceCurrency\": \"RUB\",\n    \"availability\": \"https://schema.org/InStock\"\n  }\n}\n</script>\n```\n- `price` — число с **точкой**, без значка валюты и пробелов;\n- `priceCurrency` — код валюты из трёх букв: `RUB`, `UZS`, `KZT`, `TJS`, `USD`;\n- `availability` — ссылка на готовое значение: `InStock` — в наличии, `OutOfStock` — нет.\n\n## Хлебные крошки\n```html\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"BreadcrumbList\",\n  \"itemListElement\": [\n    { \"@type\": \"ListItem\", \"position\": 1, \"name\": \"Главная\", \"item\": \"https://tea.example/\" },\n    { \"@type\": \"ListItem\", \"position\": 2, \"name\": \"Чай\", \"item\": \"https://tea.example/tea/\" },\n    { \"@type\": \"ListItem\", \"position\": 3, \"name\": \"Зелёный чай\" }\n  ]\n}\n</script>\n```\nКвадратные скобки — список, `position` — порядковый номер с единицы. У последнего пункта, текущей страницы, `item` можно не писать.\n\n### Несколько описаний\nНа странице может быть несколько блоков `<script type=\"application/ld+json\">`: один для товара, другой для крошек. Это нормально.\n\n## Микроданные: тот же смысл в атрибутах\nДругой способ — пометить уже существующую разметку:\n```html\n<div itemscope itemtype=\"https://schema.org/Product\">\n  <h1 itemprop=\"name\">Зелёный чай</h1>\n  <img itemprop=\"image\" src=\"green.jpg\" alt=\"Чашка чая\">\n  <div itemprop=\"offers\" itemscope itemtype=\"https://schema.org/Offer\">\n    <span itemprop=\"price\" content=\"450.00\">450</span>\n    <span itemprop=\"priceCurrency\" content=\"RUB\">₽</span>\n  </div>\n</div>\n```\n- `itemscope` — «здесь начинается описание предмета»;\n- `itemtype` — тип предмета;\n- `itemprop` — имя свойства, значение берётся из текста;\n- `content` — точное значение, если текст для людей отличается.\n\nУ ссылок значение берётся из `href`, у картинок — из `src`, у `<time>` — из `datetime`.\n\nЧто выбрать? JSON-LD: он лежит отдельно, его проще писать и менять. Микроданные полезно узнавать в чужом коде. Не описывайте одно и то же обоими способами сразу.\n\n## Главное правило: только правда\nОписывайте то, что **действительно есть на странице**. Нельзя указать рейтинг, которого посетитель не видит, или цену ниже настоящей. За обман поисковик убирает расширенный вид, а иногда понижает весь сайт.\n\n## Как проверить\n- **validator.schema.org** — проверяет разметку по словарю;\n- **Rich Results Test** от Google — показывает, подходит ли страница для расширенного вида.\n\nОбоим нужен интернет. Быстрая проверка без него: редактор кода подсветит ошибку в JSON.\n\n## Типичные ошибки\n- Лишняя запятая после последней пары.\n- «Ёлочки» вместо прямых кавычек вокруг имён. Внутри строки ёлочки допустимы.\n- Цена как `\"450 ₽\"`.\n- Относительные адреса: `\"image\": \"green.jpg\"`.\n- `type=\"text/javascript\"` или пропущенный тип: браузер попытается выполнить данные как программу.\n- Данные не совпадают с содержимым страницы.",
  "tasks": [
   {
    "q": "Опишите организацию в формате JSON-LD.\n\nЧто должно быть на странице:\n- <script> с типом application/ld+json и правильным JSON;\n- словарь https://schema.org, тип Organization;\n- name «Чайная лавка» и url https://tea.example/.",
    "lang": "html",
    "starter": "",
    "solution": "<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Organization\",\n  \"name\": \"Чайная лавка\",\n  \"url\": \"https://tea.example/\"\n}\n</script>",
    "method": "@context задаёт словарь, @type — тип предмета. После последней пары запятой нет, иначе весь блок не прочитается.",
    "tests": [
     {
      "check": "typeof JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent) === 'object'",
      "label": "Есть блок JSON-LD с правильным JSON"
     },
     {
      "check": "((d) => /^https?:\\/\\/schema\\.org\\/?$/.test(d['@context']) && d['@type'] === 'Organization')(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent))",
      "label": "Словарь schema.org и тип Organization"
     },
     {
      "check": "((d) => d.name === 'Чайная лавка' && d.url === 'https://tea.example/')(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent))",
      "label": "Название и адрес"
     }
    ]
   },
   {
    "q": "В JSON стартового кода три ошибки, и поисковик его не читает. Исправьте.\n\nЧто должно быть на странице:\n- блок application/ld+json, который читается без ошибок;\n- тип Person, name «Анна Ким», jobTitle «Чайный мастер».",
    "lang": "html",
    "starter": "<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  '@type': \"Person\"\n  \"name\": \"Анна Ким\",\n  \"jobTitle\": \"Чайный мастер\",\n}\n</script>",
    "solution": "<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Person\",\n  \"name\": \"Анна Ким\",\n  \"jobTitle\": \"Чайный мастер\"\n}\n</script>",
    "method": "В JSON только двойные кавычки, между парами обязательна запятая, а после последней пары её быть не должно.",
    "tests": [
     {
      "check": "typeof JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent) === 'object'",
      "label": "JSON читается без ошибок"
     },
     {
      "check": "JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent)['@type'] === 'Person'",
      "label": "Тип Person"
     },
     {
      "check": "((d) => d.name === 'Анна Ким' && d.jobTitle === 'Чайный мастер')(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent))",
      "label": "Имя и профессия на месте"
     }
    ]
   },
   {
    "q": "Опишите товар с ценой.\n\nЧто должно быть на странице:\n- блок JSON-LD с типом Product и name «Зелёный чай»;\n- offers — вложенный объект с типом Offer;\n- в нём цена 450.00, валюта RUB и наличие https://schema.org/InStock.",
    "lang": "html",
    "starter": "",
    "solution": "<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Product\",\n  \"name\": \"Зелёный чай\",\n  \"offers\": {\n    \"@type\": \"Offer\",\n    \"price\": \"450.00\",\n    \"priceCurrency\": \"RUB\",\n    \"availability\": \"https://schema.org/InStock\"\n  }\n}\n</script>",
    "method": "Цена принадлежит не самому товару, а предложению, поэтому лежит во вложенном объекте Offer. Валюта записана отдельно, трёхбуквенным кодом.",
    "tests": [
     {
      "check": "((d) => d['@type'] === 'Product' && d.name === 'Зелёный чай')(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent))",
      "label": "Тип Product с названием"
     },
     {
      "check": "((o) => o['@type'] === 'Offer' && Number(o.price) === 450 && o.priceCurrency === 'RUB')(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).offers)",
      "label": "Предложение с ценой в рублях"
     },
     {
      "check": "/^https?:\\/\\/schema\\.org\\/InStock$/.test(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).offers.availability)",
      "label": "Товар в наличии"
     }
    ]
   },
   {
    "q": "Опишите статью с автором.\n\nЧто должно быть на странице:\n- заголовок <h1> «Как заварить чай»;\n- блок JSON-LD: тип Article, headline совпадает с текстом <h1>;\n- datePublished — 10 марта 2026 года в правильном формате;\n- author — вложенный объект типа Person с непустым name.",
    "lang": "html",
    "starter": "",
    "solution": "<h1>Как заварить чай</h1>\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Article\",\n  \"headline\": \"Как заварить чай\",\n  \"datePublished\": \"2026-03-10\",\n  \"author\": {\n    \"@type\": \"Person\",\n    \"name\": \"Анна Ким\"\n  }\n}\n</script>",
    "method": "Данные повторяют то, что видно на странице: заголовок совпадает с <h1>. Автор — не просто строка, а объект со своим типом.",
    "tests": [
     {
      "check": "((d) => d['@type'] === 'Article' && d.headline === 'Как заварить чай' && doc.querySelector('h1')?.textContent.trim() === d.headline)(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent))",
      "label": "Тип Article, заголовок совпадает с h1"
     },
     {
      "check": "JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).datePublished.startsWith('2026-03-10')",
      "label": "Дата публикации"
     },
     {
      "check": "((a) => a['@type'] === 'Person' && a.name.trim() !== '')(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).author)",
      "label": "Автор — Person с именем"
     }
    ]
   },
   {
    "q": "Опишите хлебные крошки: Главная, Чай, Зелёный чай.\n\nЧто должно быть на странице:\n- блок JSON-LD с типом BreadcrumbList;\n- itemListElement — список из трёх элементов типа ListItem с position 1, 2, 3 и нужными name;\n- у первых двух элементов item — полный адрес, начинающийся с https://.",
    "lang": "html",
    "starter": "",
    "solution": "<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"BreadcrumbList\",\n  \"itemListElement\": [\n    { \"@type\": \"ListItem\", \"position\": 1, \"name\": \"Главная\", \"item\": \"https://tea.example/\" },\n    { \"@type\": \"ListItem\", \"position\": 2, \"name\": \"Чай\", \"item\": \"https://tea.example/tea/\" },\n    { \"@type\": \"ListItem\", \"position\": 3, \"name\": \"Зелёный чай\" }\n  ]\n}\n</script>",
    "method": "Список пишут в квадратных скобках, объекты в нём разделяют запятыми. position — число, кавычки не нужны.",
    "tests": [
     {
      "check": "((d) => d['@type'] === 'BreadcrumbList' && d.itemListElement.length === 3 && d.itemListElement.every(i => i['@type'] === 'ListItem'))(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent))",
      "label": "Тип BreadcrumbList, три элемента ListItem"
     },
     {
      "check": "JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).itemListElement.map(i => Number(i.position) + i.name).join() === '1Главная,2Чай,3Зелёный чай'",
      "label": "Номера и названия по порядку"
     },
     {
      "check": "JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).itemListElement.slice(0, 2).every(i => String(i.item).startsWith('https://'))",
      "label": "Полные адреса у первых двух"
     }
    ]
   },
   {
    "q": "Пометьте готовую карточку микроданными.\n\nЧто должно быть на странице:\n- <div> с itemscope и типом https://schema.org/Product;\n- у <h1> свойство name, у <img> свойство image;\n- у абзаца с описанием свойство description.",
    "lang": "html",
    "starter": "<div>\n  <h1>Зелёный чай</h1>\n  <img src=\"green.jpg\" alt=\"Чашка чая\">\n  <p>Собран в апреле.</p>\n</div>",
    "solution": "<div itemscope itemtype=\"https://schema.org/Product\">\n  <h1 itemprop=\"name\">Зелёный чай</h1>\n  <img itemprop=\"image\" src=\"green.jpg\" alt=\"Чашка чая\">\n  <p itemprop=\"description\">Собран в апреле.</p>\n</div>",
    "method": "itemscope открывает описание предмета, itemtype называет его тип, itemprop — свойства. Текст страницы не меняется.",
    "tests": [
     {
      "check": "/^https?:\\/\\/schema\\.org\\/Product$/.test(doc.querySelector('div[itemscope]')?.getAttribute('itemtype') || '')",
      "label": "Предмет типа Product"
     },
     {
      "check": "doc.querySelector('[itemscope] h1')?.getAttribute('itemprop') === 'name' && doc.querySelector('[itemscope] img')?.getAttribute('itemprop') === 'image'",
      "label": "Название и картинка помечены"
     },
     {
      "check": "doc.querySelector('[itemscope] p')?.getAttribute('itemprop') === 'description'",
      "label": "Описание помечено"
     }
    ]
   },
   {
    "q": "Добавьте к микроданным товара цену: для людей «450 ₽», для программы 450.00 и RUB.\n\nЧто должно быть на странице:\n- внутри товара (Product) блок со свойством offers, который сам является предметом типа https://schema.org/Offer;\n- элемент со свойством price: видимый текст 450, точное значение 450.00;\n- элемент со свойством priceCurrency: видимый текст ₽, точное значение RUB.",
    "lang": "html",
    "starter": "<div itemscope itemtype=\"https://schema.org/Product\">\n  <h1 itemprop=\"name\">Зелёный чай</h1>\n</div>",
    "solution": "<div itemscope itemtype=\"https://schema.org/Product\">\n  <h1 itemprop=\"name\">Зелёный чай</h1>\n  <p itemprop=\"offers\" itemscope itemtype=\"https://schema.org/Offer\">\n    <span itemprop=\"price\" content=\"450.00\">450</span>\n    <span itemprop=\"priceCurrency\" content=\"RUB\">₽</span>\n  </p>\n</div>",
    "method": "Предложение — предмет внутри предмета: у него одновременно itemprop, itemscope и itemtype. Атрибут content хранит точное значение для программы.",
    "tests": [
     {
      "check": "/\\/Offer$/.test(doc.querySelector('[itemtype$=\"/Product\"] [itemprop=\"offers\"][itemscope]')?.getAttribute('itemtype') || '')",
      "label": "Предложение вложено в товар"
     },
     {
      "check": "((e) => e?.textContent.trim() === '450' && e.getAttribute('content') === '450.00')(doc.querySelector('[itemprop=\"offers\"] [itemprop=\"price\"]'))",
      "label": "Цена: текст 450, значение 450.00"
     },
     {
      "check": "((e) => e?.textContent.trim() === '₽' && e.getAttribute('content') === 'RUB')(doc.querySelector('[itemprop=\"offers\"] [itemprop=\"priceCurrency\"]'))",
      "label": "Валюта: текст ₽, значение RUB"
     }
    ]
   },
   {
    "q": "Данные не совпадают со страницей и записаны неверно. Исправьте JSON-LD, опираясь на видимый текст.\n\nЧто должно быть на странице:\n- видимый текст не изменён: «Чёрный чай», «380 ₽», «Нет в наличии»;\n- в JSON-LD: name «Чёрный чай», цена 380.00 без значка валюты, валюта RUB, наличие https://schema.org/OutOfStock.",
    "lang": "html",
    "starter": "<h1>Чёрный чай</h1>\n<p>380 ₽</p>\n<p>Нет в наличии</p>\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Product\",\n  \"name\": \"Чай\",\n  \"offers\": {\n    \"@type\": \"Offer\",\n    \"price\": \"300 ₽\",\n    \"availability\": \"https://schema.org/InStock\"\n  }\n}\n</script>",
    "solution": "<h1>Чёрный чай</h1>\n<p>380 ₽</p>\n<p>Нет в наличии</p>\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Product\",\n  \"name\": \"Чёрный чай\",\n  \"offers\": {\n    \"@type\": \"Offer\",\n    \"price\": \"380.00\",\n    \"priceCurrency\": \"RUB\",\n    \"availability\": \"https://schema.org/OutOfStock\"\n  }\n}\n</script>",
    "method": "Структурированные данные — это пересказ страницы, а не реклама. Несовпадение поисковик считает обманом.",
    "tests": [
     {
      "check": "doc.querySelector('h1')?.textContent.trim() === 'Чёрный чай' && doc.querySelector('p').textContent.trim().replace(/\\s/g, ' ') === '380 ₽' && JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).name === 'Чёрный чай'",
      "label": "Видимый текст не изменён, название совпадает"
     },
     {
      "check": "((o) => Number(o.price) === 380 && o.priceCurrency === 'RUB')(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).offers)",
      "label": "Цена и валюта записаны правильно"
     },
     {
      "check": "/\\/OutOfStock$/.test(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).offers.availability)",
      "label": "Наличие соответствует странице"
     }
    ]
   },
   {
    "q": "Опишите событие, которое есть на странице.\n\nЧто должно быть на странице:\n- <h1> «Чайная церемония» и дата в <time> с datetime 2026-05-09T18:30;\n- блок JSON-LD с типом Event: name «Чайная церемония», startDate с той же датой и временем;\n- location — вложенный объект типа Place с непустым name и address.",
    "lang": "html",
    "starter": "",
    "solution": "<h1>Чайная церемония</h1>\n<p><time datetime=\"2026-05-09T18:30\">9 мая в 18:30</time></p>\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Event\",\n  \"name\": \"Чайная церемония\",\n  \"startDate\": \"2026-05-09T18:30\",\n  \"location\": {\n    \"@type\": \"Place\",\n    \"name\": \"Чайная лавка\",\n    \"address\": \"Ташкент, улица Навои, 10\"\n  }\n}\n</script>",
    "method": "Дата в startDate записана так же, как в datetime. Место — отдельный объект Place.",
    "tests": [
     {
      "check": "doc.querySelector('h1')?.textContent.trim() === 'Чайная церемония' && doc.querySelector('time')?.getAttribute('datetime')?.startsWith('2026-05-09T18:30') === true",
      "label": "Заголовок и дата видны на странице"
     },
     {
      "check": "((d) => d['@type'] === 'Event' && d.name === 'Чайная церемония' && d.startDate.startsWith('2026-05-09T18:30'))(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent))",
      "label": "Событие с названием и началом"
     },
     {
      "check": "((p) => p['@type'] === 'Place' && p.name.trim() !== '' && !!p.address)(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).location)",
      "label": "Место проведения"
     }
    ]
   },
   {
    "q": "Подготовьте страницу товара с двумя описаниями.\n\nЧто должно быть на странице:\n- <title>, <meta name=\"description\"> и <h1> с непустым текстом;\n- два отдельных блока JSON-LD, оба читаются без ошибок;\n- один с типом Product (name совпадает с <h1>, есть offers с ценой и валютой);\n- другой с типом BreadcrumbList минимум из двух элементов.",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <title>Зелёный чай — Чайная лавка</title>\n    <meta name=\"description\" content=\"Листовой зелёный чай весеннего сбора с доставкой за день.\">\n    <script type=\"application/ld+json\">\n    {\n      \"@context\": \"https://schema.org\",\n      \"@type\": \"Product\",\n      \"name\": \"Зелёный чай\",\n      \"offers\": { \"@type\": \"Offer\", \"price\": \"450.00\", \"priceCurrency\": \"RUB\" }\n    }\n    </script>\n    <script type=\"application/ld+json\">\n    {\n      \"@context\": \"https://schema.org\",\n      \"@type\": \"BreadcrumbList\",\n      \"itemListElement\": [\n        { \"@type\": \"ListItem\", \"position\": 1, \"name\": \"Главная\", \"item\": \"https://tea.example/\" },\n        { \"@type\": \"ListItem\", \"position\": 2, \"name\": \"Зелёный чай\" }\n      ]\n    }\n    </script>\n  </head>\n  <body>\n    <h1>Зелёный чай</h1>\n    <p>450 ₽</p>\n  </body>\n</html>",
    "method": "Для каждого предмета свой блок: так их легче проверять и менять. Название в данных совпадает с заголовком страницы.",
    "tests": [
     {
      "check": "doc.title.trim() !== '' && doc.querySelector('meta[name=\"description\"]')?.content.trim().length > 0 && doc.querySelector('h1')?.textContent.trim().length > 0",
      "label": "Метаданные и заголовок заполнены"
     },
     {
      "check": "[...doc.querySelectorAll('script[type=\"application/ld+json\"]')].map(s => JSON.parse(s.textContent)).some(d => d['@type'] === 'Product' && d.name === doc.querySelector('h1').textContent.trim() && Number(d.offers.price) > 0 && !!d.offers.priceCurrency)",
      "label": "Есть Product с ценой, название совпадает с h1"
     },
     {
      "check": "doc.querySelectorAll('script[type=\"application/ld+json\"]').length === 2 && [...doc.querySelectorAll('script[type=\"application/ld+json\"]')].map(s => JSON.parse(s.textContent)).some(d => d['@type'] === 'BreadcrumbList' && d.itemListElement.length >= 2)",
      "label": "Есть BreadcrumbList в отдельном блоке"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Зачем нужны структурированные данные?",
    "o": [
     "Чтобы страница быстрее загружалась",
     "Чтобы программы точно понимали содержание страницы",
     "Чтобы спрятать текст от посетителей",
     "Чтобы заменить заголовки"
    ],
    "a": 1,
    "e": "Поисковик узнаёт, что 450 — это цена товара, а не просто число."
   },
   {
    "q": "Гарантирует ли разметка расширенный вид в поиске?",
    "o": [
     "Да, всегда",
     "Да, если использовать JSON-LD",
     "Нет, решает поисковик, и правила меняются",
     "Да, но только для магазинов"
    ],
    "a": 2,
    "e": "Например, показ вопросов и ответов Google прекратил."
   },
   {
    "q": "Какой тип у <script> с JSON-LD?",
    "o": [
     "text/javascript",
     "application/schema",
     "text/json-ld",
     "application/ld+json"
    ],
    "a": 3,
    "e": "С этим типом браузер не выполняет содержимое как программу."
   },
   {
    "q": "Что не так: { \"name\": \"Чай\", \"price\": 450, }?",
    "o": [
     "Число без кавычек",
     "Лишняя запятая после последней пары",
     "Русские буквы в строке",
     "Фигурные скобки"
    ],
    "a": 1,
    "e": "После последней пары запятая запрещена, числа без кавычек разрешены."
   },
   {
    "q": "Что указывают в @type?",
    "o": [
     "Формат файла",
     "Язык страницы",
     "Тип предмета, например Product",
     "Адрес словаря"
    ],
    "a": 2,
    "e": "Адрес словаря хранит @context."
   },
   {
    "q": "Как правильно записать цену 1 250 рублей?",
    "o": [
     "\"price\": \"1 250 ₽\"",
     "\"price\": \"1250,00 руб\"",
     "\"price\": \"1250.00\" и \"priceCurrency\": \"RUB\"",
     "\"price\": \"RUB 1250\""
    ],
    "a": 2,
    "e": "Число с точкой, без пробелов и значков, валюта отдельно."
   },
   {
    "q": "Что означают квадратные скобки в JSON?",
    "o": [
     "Комментарий",
     "Список значений",
     "Необязательное свойство",
     "Вложенный объект"
    ],
    "a": 1,
    "e": "Вложенный объект пишут в фигурных скобках."
   },
   {
    "q": "Что делает атрибут itemprop?",
    "o": [
     "Задаёт стиль элемента",
     "Скрывает элемент",
     "Называет свойство предмета в микроданных",
     "Создаёт ссылку"
    ],
    "a": 2,
    "e": "Начало предмета отмечает itemscope, тип — itemtype."
   },
   {
    "q": "Можно ли указать в данных рейтинг, которого нет на странице?",
    "o": [
     "Да, это поможет в поиске",
     "Да, если рейтинг высокий",
     "Да, но только в JSON-LD",
     "Нет, данные должны совпадать с содержимым"
    ],
    "a": 3,
    "e": "За недостоверные данные поисковик может наказать сайт."
   },
   {
    "q": "Какой способ удобнее для новой страницы?",
    "o": [
     "Микроданные",
     "JSON-LD",
     "Оба сразу",
     "Комментарии в HTML"
    ],
    "a": 1,
    "e": "Он лежит отдельным блоком и не смешивается с разметкой."
   }
  ]
 },
 {
  "id": "html-7-3",
  "body": "## Почему скорость важна\nЕсли страница не появилась за три секунды, многие просто уходят. Медленный сайт хуже ищется, раздражает и тратит чужой трафик. Удивительно, но значительная часть скорости зависит от HTML: от **порядка** элементов и нескольких атрибутов. Серверы и программы трогать не нужно.\n\n## Как браузер загружает страницу\n- Получает HTML и читает его **сверху вниз**, строя дерево.\n- По пути находит ссылки на файлы: стили, картинки, скрипты — и заказывает их.\n- Когда готовы дерево **и стили**, рисует страницу.\n- Догружает остальное: картинки, шрифты, скрипты.\n\nОтсюда главный принцип: всё, что мешает первому рисованию, должно быть лёгким, а остальное — подождать.\n\nНекоторые файлы **блокируют**: пока они не загружены, работа стоит. Это стили и обычные скрипты в `<head>`.\n\n## Стили\nСтили подключают в `<head>`:\n```html\n<link rel=\"stylesheet\" href=\"css/style.css\">\n```\nБраузер не рисует страницу, пока их не получит, и это правильно: иначе она мелькнула бы без оформления. Что можно сделать:\n- не подключать лишние файлы;\n- стили для печати отметить `media=\"print\"`: на экране они не будут блокировать.\n```html\n<link rel=\"stylesheet\" href=\"css/print.css\" media=\"print\">\n```\n\n## Скрипты: три способа подключить\nЭлемент `<script>` подключает программу на JavaScript. Писать программы мы научимся в другом курсе, а правильно подключить файл — задача HTML.\n\n### Обычный script\n```html\n<script src=\"app.js\"></script>\n```\nВстретив его, браузер **останавливает** чтение страницы, загружает файл, выполняет и только потом идёт дальше. В `<head>` это означает белый экран.\n\n### defer — выполнить в конце\n```html\n<script src=\"app.js\" defer></script>\n```\nФайл загружается параллельно, а выполняется, когда вся страница прочитана. Порядок скриптов сохраняется. Это **лучший выбор по умолчанию**.\n\n### async — выполнить как можно скорее\n```html\n<script src=\"stats.js\" async></script>\n```\nЗагружается параллельно и выполняется сразу после загрузки, в любой момент и в любом порядке. Подходит для независимых скриптов: счётчиков посещений, рекламы.\n\n### type=\"module\"\n```html\n<script type=\"module\" src=\"main.js\"></script>\n```\nСовременный формат — модули. Они ведут себя как `defer` автоматически, писать его не нужно.\n\nЗапомните ещё две вещи:\n- `defer` и `async` работают только вместе с `src`;\n- `</script>` нужен всегда: запись `<script src=\"app.js\"/>` сломает страницу.\n\n### А скрипт в конце body?\nРаньше скрипты ставили перед `</body>`, чтобы не задерживать страницу. Способ работает, но `defer` лучше: браузер узнаёт о файле раньше и успевает его скачать.\n\n## noscript\nСодержимое `<noscript>` видно, только если скрипты отключены:\n```html\n<noscript>\n  <p>Для калькулятора нужен JavaScript. Цены есть <a href=\"prices.html\">в таблице</a>.</p>\n</noscript>\n```\nНе просто сообщайте о проблеме, а давайте другой путь к цели.\n\n## Подсказки: resource hints\nБраузер узнаёт о файле, только когда до него дочитает. Элемент `<link>` в `<head>` помогает ему начать раньше.\n\n### preload — этот файл точно нужен, сейчас\n```html\n<link rel=\"preload\" href=\"fonts/main.woff2\" as=\"font\" type=\"font/woff2\" crossorigin>\n```\n- `as` обязателен: `font`, `image`, `style`, `script`. Без него файл может загрузиться дважды;\n- шрифтам всегда нужен `crossorigin`, даже если они лежат на вашем сайте.\n\nПрименяйте к одному-трём файлам, которые браузер находит **поздно**: шрифтам из CSS или фоновой картинке первого экрана. Если пометить всё, важного не останется.\n\n### preconnect — скоро понадобится этот сервер\n```html\n<link rel=\"preconnect\" href=\"https://cdn.example.com\">\n```\nСоединение с новым сервером занимает заметное время: найти адрес, договориться о защите. `preconnect` делает это заранее. Подходит для двух-трёх самых важных чужих серверов.\n\n### dns-prefetch — только узнать адрес\n```html\n<link rel=\"dns-prefetch\" href=\"https://stats.example.com\">\n```\nОблегчённый вариант: находит адрес сервера, но не соединяется. Для менее важных.\n\n### prefetch — пригодится на следующей странице\n```html\n<link rel=\"prefetch\" href=\"checkout.html\">\n```\nЗагрузит файл в свободное время. Из корзины почти все идут на оформление — его и готовим. Поддерживается не всеми браузерами, но остальные просто не заметят подсказку.\n\n### modulepreload\n`<link rel=\"modulepreload\" href=\"main.js\">` — то же, что `preload`, но для скриптов-модулей.\n\n## Картинки и рамки\nПовторим то, что уже знаем:\n- `loading=\"lazy\"` всему ниже первого экрана;\n- `fetchpriority=\"high\"` одной главной картинке;\n- `width` и `height` всегда;\n- `srcset`, WebP и AVIF вместо тяжёлых JPEG;\n- `poster` и `preload=\"none\"` для видео.\n\n`loading=\"lazy\"` и `fetchpriority=\"high\"` на одной картинке противоречат друг другу.\n\n## Порядок в head\n```html\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Чайная лавка</title>\n  <link rel=\"preconnect\" href=\"https://cdn.example.com\">\n  <link rel=\"preload\" href=\"fonts/main.woff2\" as=\"font\" type=\"font/woff2\" crossorigin>\n  <link rel=\"stylesheet\" href=\"css/style.css\">\n  <script src=\"js/app.js\" defer></script>\n  <meta name=\"description\" content=\"Свежий чай с доставкой за день\">\n  <link rel=\"icon\" href=\"favicon.svg\">\n</head>\n```\nСначала кодировка, потом то, что ускоряет, затем стили и скрипты, в конце справочные данные.\n\n## Как измерить\n- Вкладка **Network** в DevTools показывает каждый файл, его вес и время. Там же можно включить медленный интернет.\n- **Lighthouse** в Chrome ставит странице оценку и советует, что исправить.\n\nGoogle оценивает удобство страницы тремя числами (Core Web Vitals):\n- **LCP** — когда появился самый большой элемент; хорошо до 2,5 секунды;\n- **INP** — как быстро страница отвечает на действия; до 200 миллисекунд;\n- **CLS** — насколько сильно прыгает макет; до 0,1.\n\nИзмеряйте до и после правки: иногда «ускорение» только замедляет.\n\n## Типичные ошибки\n- Обычный `<script>` в `<head>` без `defer`.\n- `async` у скриптов, которые зависят друг от друга.\n- `preload` без `as` или для десятка файлов.\n- `loading=\"lazy\"` у главной картинки.\n- Десять разных шрифтов.",
  "tasks": [
   {
    "q": "Скрипт в стартовом коде задерживает показ страницы. Исправьте подключение.\n\nЧто должно быть на странице:\n- в <head> скрипт с файлом js/app.js;\n- он загружается параллельно и выполняется после чтения всей страницы (defer);\n- заголовок <h1> на месте.",
    "lang": "html",
    "starter": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <title>Лавка</title>\n    <script src=\"js/app.js\"></script>\n  </head>\n  <body>\n    <h1>Чайная лавка</h1>\n  </body>\n</html>",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <title>Лавка</title>\n    <script src=\"js/app.js\" defer></script>\n  </head>\n  <body>\n    <h1>Чайная лавка</h1>\n  </body>\n</html>",
    "method": "defer — логический атрибут. Файл скачивается, пока браузер читает страницу, а выполняется в конце.",
    "tests": [
     {
      "check": "doc.querySelector('head > script')?.getAttribute('src') === 'js/app.js'",
      "label": "Скрипт остался в head"
     },
     {
      "check": "doc.querySelector('script[src=\"js/app.js\"]')?.hasAttribute('defer') === true && !doc.querySelector('script').hasAttribute('async')",
      "label": "У скрипта есть defer"
     },
     {
      "check": "doc.querySelector('h1')?.textContent.trim() === 'Чайная лавка' && doc.querySelector('script[defer]') !== null",
      "label": "Страница не изменилась"
     }
    ]
   },
   {
    "q": "Подберите способ подключения для каждого скрипта.\n\nЧто должно быть на странице:\n- независимый счётчик stats.js — с async;\n- два зависимых скрипта lib.js и app.js, именно в таком порядке — с defer;\n- современный модуль main.js — с type, равным module, без defer.",
    "lang": "html",
    "starter": "<script src=\"stats.js\"></script>\n<script src=\"lib.js\"></script>\n<script src=\"app.js\"></script>\n<script src=\"main.js\"></script>",
    "solution": "<script src=\"stats.js\" async></script>\n<script src=\"lib.js\" defer></script>\n<script src=\"app.js\" defer></script>\n<script type=\"module\" src=\"main.js\"></script>",
    "method": "async не хранит порядок, поэтому годится только счётчику. defer выполнит lib.js раньше app.js. Модули откладываются сами.",
    "tests": [
     {
      "check": "((s) => !!s && s.hasAttribute('async') && !s.hasAttribute('defer'))(doc.querySelector('script[src=\"stats.js\"]'))",
      "label": "stats.js с async"
     },
     {
      "check": "[...doc.querySelectorAll('script[defer]')].map(s => s.getAttribute('src')).join() === 'lib.js,app.js' && !doc.querySelector('script[src=\"lib.js\"]').hasAttribute('async') && !doc.querySelector('script[src=\"app.js\"]').hasAttribute('async')",
      "label": "lib.js и app.js с defer, по порядку"
     },
     {
      "check": "((s) => s?.type === 'module' && !s.hasAttribute('defer'))(doc.querySelector('script[src=\"main.js\"]'))",
      "label": "main.js подключён как модуль"
     }
    ]
   },
   {
    "q": "Загрузите шрифт заранее.\n\nЧто должно быть на странице:\n- в <head> <link> с rel, равным preload, и файлом fonts/main.woff2;\n- указано, что это шрифт (as), и тип font/woff2;\n- есть атрибут crossorigin.",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <title>Лавка</title>\n    <link rel=\"preload\" href=\"fonts/main.woff2\" as=\"font\" type=\"font/woff2\" crossorigin>\n  </head>\n  <body>\n    <p>Текст</p>\n  </body>\n</html>",
    "method": "О шрифте браузер узнаёт поздно, из файла стилей. preload сообщает о нём сразу. Без as и crossorigin файл загрузился бы дважды.",
    "tests": [
     {
      "check": "doc.querySelector('head > link[rel=\"preload\"]')?.getAttribute('href') === 'fonts/main.woff2'",
      "label": "Предзагрузка файла шрифта"
     },
     {
      "check": "doc.querySelector('link[rel=\"preload\"]')?.getAttribute('as') === 'font' && doc.querySelector('link[rel=\"preload\"]').type === 'font/woff2'",
      "label": "Указаны as и type"
     },
     {
      "check": "doc.querySelector('link[rel=\"preload\"]')?.hasAttribute('crossorigin') === true",
      "label": "Есть crossorigin"
     }
    ]
   },
   {
    "q": "Подготовьте соединения с чужими серверами.\n\nЧто должно быть на странице:\n- для важного сервера https://cdn.example.com — полное соединение заранее (preconnect);\n- для второстепенного https://stats.example.com — только поиск адреса (dns-prefetch).",
    "lang": "html",
    "starter": "",
    "solution": "<link rel=\"preconnect\" href=\"https://cdn.example.com\">\n<link rel=\"dns-prefetch\" href=\"https://stats.example.com\">",
    "method": "preconnect делает больше работы и дороже, поэтому его дают двум-трём главным серверам, остальным хватает dns-prefetch.",
    "tests": [
     {
      "check": "/^https:\\/\\/cdn\\.example\\.com\\/?$/.test(doc.querySelector('link[rel=\"preconnect\"]')?.getAttribute('href') || '')",
      "label": "preconnect к cdn.example.com"
     },
     {
      "check": "/^https:\\/\\/stats\\.example\\.com\\/?$/.test(doc.querySelector('link[rel=\"dns-prefetch\"]')?.getAttribute('href') || '')",
      "label": "dns-prefetch к stats.example.com"
     },
     {
      "check": "doc.querySelectorAll('link').length === 2",
      "label": "Подсказок ровно две"
     }
    ]
   },
   {
    "q": "Стили для печати не должны задерживать показ на экране.\n\nЧто должно быть на странице:\n- основные стили css/style.css подключены как обычно;\n- css/print.css подключён только для печати.",
    "lang": "html",
    "starter": "<link rel=\"stylesheet\" href=\"css/style.css\">\n<link rel=\"stylesheet\" href=\"css/print.css\">",
    "solution": "<link rel=\"stylesheet\" href=\"css/style.css\">\n<link rel=\"stylesheet\" href=\"css/print.css\" media=\"print\">",
    "method": "media=\"print\" говорит браузеру, что на экране файл не нужен. Он загрузит его с низким приоритетом и рисовать страницу не задержит.",
    "tests": [
     {
      "check": "((l) => l?.rel === 'stylesheet' && !l.media)(doc.querySelector('link[href=\"css/style.css\"]'))",
      "label": "Основные стили без ограничений"
     },
     {
      "check": "doc.querySelector('link[href=\"css/print.css\"]')?.rel === 'stylesheet'",
      "label": "Стили печати подключены"
     },
     {
      "check": "doc.querySelector('link[href=\"css/print.css\"]')?.media === 'print'",
      "label": "Они действуют только для печати"
     }
    ]
   },
   {
    "q": "Помогите посетителю, у которого отключены скрипты.\n\nЧто должно быть на странице:\n- заголовок <h1> «Калькулятор» (уже есть в стартовом коде);\n- после него элемент <noscript>;\n- внутри абзац с пояснением и ссылкой на prices.html.",
    "lang": "html",
    "starter": "<h1>Калькулятор</h1>",
    "solution": "<h1>Калькулятор</h1>\n<noscript>\n  <p>Калькулятору нужен JavaScript. Цены есть <a href=\"prices.html\">в таблице</a>.</p>\n</noscript>",
    "method": "Хорошее сообщение предлагает другой путь. В этой проверке скрипты отключены, поэтому содержимое noscript становится обычной разметкой.",
    "tests": [
     {
      "check": "doc.querySelector('h1 ~ noscript') !== null",
      "label": "Есть noscript после заголовка"
     },
     {
      "check": "doc.querySelector('noscript')?.textContent.replace(/<[^>]*>/g, '').trim().length > 10",
      "label": "Внутри есть пояснение"
     },
     {
      "check": "/href=\"prices\\.html\"/.test(doc.querySelector('noscript')?.innerHTML || '') || doc.querySelector('noscript a[href=\"prices.html\"]') !== null",
      "label": "Внутри есть ссылка на prices.html"
     }
    ]
   },
   {
    "q": "Уберите противоречия в загрузке картинок и рамки.\n\nЧто должно быть на странице:\n- hero.jpg (первый экран): высокий приоритет, без ленивой загрузки;\n- footer-map.jpg и рамка map.html (низ страницы): ленивая загрузка, без высокого приоритета;\n- у обеих картинок остались размеры и alt.",
    "lang": "html",
    "starter": "<img src=\"hero.jpg\" loading=\"lazy\" fetchpriority=\"high\" width=\"1200\" height=\"500\" alt=\"Витрина\">\n<p>Длинный текст страницы.</p>\n<img src=\"footer-map.jpg\" fetchpriority=\"high\" width=\"600\" height=\"400\" alt=\"Схема проезда\">\n<iframe src=\"map.html\" title=\"Карта\" width=\"600\" height=\"400\"></iframe>",
    "solution": "<img src=\"hero.jpg\" fetchpriority=\"high\" width=\"1200\" height=\"500\" alt=\"Витрина\">\n<p>Длинный текст страницы.</p>\n<img src=\"footer-map.jpg\" loading=\"lazy\" width=\"600\" height=\"400\" alt=\"Схема проезда\">\n<iframe src=\"map.html\" title=\"Карта\" width=\"600\" height=\"400\" loading=\"lazy\"></iframe>",
    "method": "«Лениво» и «срочно» вместе не имеют смысла. Первый экран — срочно, всё внизу — потом.",
    "tests": [
     {
      "check": "((i) => i?.getAttribute('fetchpriority') === 'high' && i.getAttribute('loading') !== 'lazy')(doc.querySelector('img[src=\"hero.jpg\"]'))",
      "label": "hero.jpg срочная и не ленивая"
     },
     {
      "check": "((i) => i?.getAttribute('loading') === 'lazy' && i.getAttribute('fetchpriority') !== 'high')(doc.querySelector('img[src=\"footer-map.jpg\"]')) && doc.querySelector('iframe')?.getAttribute('loading') === 'lazy'",
      "label": "Нижняя картинка и рамка ленивые"
     },
     {
      "check": "doc.querySelectorAll('img[width][height][alt]').length === 2 && doc.querySelectorAll('[fetchpriority=\"high\"]').length === 1",
      "label": "Размеры и alt сохранены"
     }
    ]
   },
   {
    "q": "На странице корзины заранее подготовьте следующую страницу.\n\nЧто должно быть на странице:\n- <h1> «Корзина»;\n- <link> с rel, равным prefetch, на checkout.html;\n- ссылка «Оформить заказ» на checkout.html.",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <title>Корзина</title>\n    <link rel=\"prefetch\" href=\"checkout.html\">\n  </head>\n  <body>\n    <h1>Корзина</h1>\n    <a href=\"checkout.html\">Оформить заказ</a>\n  </body>\n</html>",
    "method": "prefetch загружает файл в свободное время, поэтому переход окажется быстрым. Имеет смысл, когда следующий шаг почти наверняка известен.",
    "tests": [
     {
      "check": "doc.querySelector('h1')?.textContent.trim() === 'Корзина'",
      "label": "Заголовок «Корзина»"
     },
     {
      "check": "doc.querySelector('link[rel=\"prefetch\"]')?.getAttribute('href') === 'checkout.html'",
      "label": "prefetch для checkout.html"
     },
     {
      "check": "[...doc.querySelectorAll('a')].some(a => a.textContent.trim() === 'Оформить заказ' && a.getAttribute('href') === 'checkout.html')",
      "label": "Ссылка «Оформить заказ»"
     }
    ]
   },
   {
    "q": "Главная картинка первого экрана находится поздно. Предзагрузите её и подключите обычным способом.\n\nЧто должно быть на странице:\n- <link> с rel, равным preload, на hero.webp, где as указывает на картинку;\n- на странице <img> с тем же файлом, размерами и непустым alt, без ленивой загрузки.",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <title>Лавка</title>\n    <link rel=\"preload\" href=\"hero.webp\" as=\"image\">\n  </head>\n  <body>\n    <img src=\"hero.webp\" width=\"1200\" height=\"500\" alt=\"Витрина чайной лавки\">\n  </body>\n</html>",
    "method": "Предзагруженный файл обязательно должен использоваться, иначе трафик потрачен зря. Поэтому адреса в link и img совпадают.",
    "tests": [
     {
      "check": "((l) => l?.getAttribute('href') === 'hero.webp' && l.getAttribute('as') === 'image')(doc.querySelector('link[rel=\"preload\"]'))",
      "label": "Предзагрузка картинки"
     },
     {
      "check": "doc.querySelector('img')?.getAttribute('src') === 'hero.webp' && doc.querySelector('img').alt.trim() !== ''",
      "label": "Картинка использует тот же файл"
     },
     {
      "check": "doc.querySelector('img')?.hasAttribute('width') === true && doc.querySelector('img').hasAttribute('height') && doc.querySelector('img').getAttribute('loading') !== 'lazy'",
      "label": "Есть размеры, ленивой загрузки нет"
     }
    ]
   },
   {
    "q": "Наведите порядок в <head> медленной страницы.\n\nЧто должно быть на странице:\n- первым элементом <head> стоит <meta charset=\"UTF-8\">, есть viewport и <title>;\n- есть preconnect к https://cdn.example.com, и он стоит раньше стилей;\n- стили css/style.css подключены;\n- скрипт js/app.js с defer;\n- всё это лежит в <head>, а в <body> остался <h1>.",
    "lang": "html",
    "starter": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <script src=\"js/app.js\"></script>\n    <title>Лавка</title>\n    <link rel=\"stylesheet\" href=\"css/style.css\">\n    <link rel=\"preconnect\" href=\"https://cdn.example.com\">\n    <meta charset=\"UTF-8\">\n  </head>\n  <body>\n    <h1>Чайная лавка</h1>\n  </body>\n</html>",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <title>Лавка</title>\n    <link rel=\"preconnect\" href=\"https://cdn.example.com\">\n    <link rel=\"stylesheet\" href=\"css/style.css\">\n    <script src=\"js/app.js\" defer></script>\n  </head>\n  <body>\n    <h1>Чайная лавка</h1>\n  </body>\n</html>",
    "method": "Кодировку браузер ищет в самом начале файла. Подсказка о соединении полезна, только если стоит раньше того, что она ускоряет.",
    "tests": [
     {
      "check": "doc.head.firstElementChild?.hasAttribute('charset') === true && doc.querySelector('head meta[name=\"viewport\"]') !== null && doc.title.trim() !== ''",
      "label": "Кодировка первая, есть viewport и title"
     },
     {
      "check": "doc.querySelector('head > link[rel=\"preconnect\"][href^=\"https://cdn.example.com\"] ~ link[rel=\"stylesheet\"][href=\"css/style.css\"]') !== null",
      "label": "preconnect стоит раньше стилей"
     },
     {
      "check": "doc.querySelector('head > script[src=\"js/app.js\"]')?.hasAttribute('defer') === true && doc.querySelector('body > h1') !== null",
      "label": "Скрипт в head с defer, h1 на месте"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему обычный <script> в <head> опасен для скорости?",
    "o": [
     "Браузер останавливает чтение страницы, пока не выполнит его",
     "Он загружается дважды",
     "Он удаляет стили",
     "Он работает только после нажатия"
    ],
    "a": 0,
    "e": "Поэтому добавляют defer."
   },
   {
    "q": "Чем defer отличается от async?",
    "o": [
     "defer сохраняет порядок и ждёт конца страницы",
     "defer быстрее скачивает файл",
     "async работает только с модулями",
     "Ничем"
    ],
    "a": 0,
    "e": "async выполняет скрипт сразу после загрузки, в любом порядке."
   },
   {
    "q": "Какому скрипту подходит async?",
    "o": [
     "Скрипту, который использует другой скрипт",
     "Главной программе страницы",
     "Любому, у которого нет src",
     "Независимому счётчику посещений"
    ],
    "a": 3,
    "e": "Порядок выполнения async-скриптов непредсказуем."
   },
   {
    "q": "Что обязательно указать у preload?",
    "o": [
     "media",
     "title",
     "as",
     "name"
    ],
    "a": 2,
    "e": "Без as браузер не знает приоритет и может загрузить файл дважды."
   },
   {
    "q": "Что делает preconnect?",
    "o": [
     "Загружает главную страницу сервера",
     "Заранее соединяется с сервером",
     "Сохраняет файлы в кэш навсегда",
     "Проверяет скорость интернета"
    ],
    "a": 1,
    "e": "Сами файлы при этом ещё не загружаются."
   },
   {
    "q": "Когда уместен prefetch?",
    "o": [
     "Для файла, который понадобится на следующей странице",
     "Для главной картинки этой страницы",
     "Для основных стилей",
     "Для кодировки"
    ],
    "a": 0,
    "e": "Он загружается в последнюю очередь, в свободное время."
   },
   {
    "q": "Что показывает CLS?",
    "o": [
     "Насколько прыгает макет",
     "Время ответа сервера",
     "Вес страницы",
     "Число ошибок в коде"
    ],
    "a": 0,
    "e": "Сдвиги вызывают картинки без размеров и поздно появившиеся блоки."
   },
   {
    "q": "Что видно в <noscript> у обычного посетителя?",
    "o": [
     "Ничего",
     "Текст серым цветом",
     "Код скрипта",
     "Предупреждение браузера"
    ],
    "a": 0,
    "e": "Содержимое показывается, только если скрипты отключены."
   },
   {
    "q": "Как подключить стили для печати, чтобы они не мешали экрану?",
    "o": [
     "rel=\"print\"",
     "defer",
     "loading=\"lazy\"",
     "media=\"print\""
    ],
    "a": 3,
    "e": "Для экрана такой файл не блокирует рисование."
   },
   {
    "q": "Почему не стоит ставить preload десяти файлам?",
    "o": [
     "Файлы начнут мешать друг другу, и важное замедлится",
     "Браузер разрешает только один preload",
     "Файлы не загрузятся вообще",
     "Стили перестанут работать"
    ],
    "a": 0,
    "e": "Когда срочно всё, срочного нет ничего."
   }
  ]
 }
]);
