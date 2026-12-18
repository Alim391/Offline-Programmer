addLessons("html", [
 {
  "id": "html-9",
  "body": "\n## HTML отвечает за смысл, CSS — за внешний вид\nЗа восемь уроков мы научились описывать **структуру** страницы: заголовки, абзацы, списки, ссылки, таблицы, формы, семантические области, метатеги и доступность. Но страница, свёрстанная на чистом HTML, выглядит одинаково скучно: чёрный текст на белом фоне, стандартный шрифт, синие подчёркнутые ссылки. За внешний вид отвечает другой язык — **CSS** (Cascading Style Sheets, «каскадные таблицы стилей»).\n\nРазделение ролей очень важно:\n- **HTML** говорит, *что* это: заголовок, список, кнопка, навигация;\n- **CSS** говорит, *как* это выглядит: цвет, размер шрифта, отступы, рамки, расположение на экране.\n\nРаньше внешний вид задавали прямо в HTML устаревшими тегами и атрибутами: `<font color=\"red\">`, `<center>`, `bgcolor`, `align`. Сегодня так не делают: эти конструкции убраны из стандарта. Одна и та же разметка может выглядеть совершенно по-разному с разными стилями — именно поэтому заголовок делают тегом `<h1>`, а не «большим жирным текстом».\n\n> Не выбирайте тег ради внешнего вида. Если нужен крупный текст, который не является заголовком, — это задача CSS, а не повод взять h1.\n\n## Как устроено правило CSS\nТаблица стилей состоит из **правил**. Каждое правило говорит: «вот этим элементам задай вот такие свойства».\n```html\n<style>\n  h1 {\n    color: darkblue;\n    font-size: 32px;\n  }\n</style>\n```\nРазберём по частям:\n- `h1` — **селектор**: какие элементы оформлять (здесь все заголовки первого уровня);\n- фигурные скобки `{ }` — **блок объявлений**;\n- `color: darkblue;` — **объявление**: **свойство** `color`, двоеточие, **значение** `darkblue`, точка с запятой.\n\nТочка с запятой разделяет объявления. После последнего её можно не ставить, но лучше ставить всегда: добавите новую строку — и не сломаете предыдущую. Пробелы и переносы строк CSS не важны, но принято писать каждое объявление на отдельной строке с отступом.\n\n### Комментарии в CSS\nКомментарии в CSS пишутся иначе, чем в HTML: `/* текст */`. Комментарий вида `<!-- -->` внутри CSS не работает, а `//` — тем более.\n```html\n<style>\n  /* Основной цвет текста сайта */\n  body {\n    color: #222;\n  }\n</style>\n```\n\n## Три способа подключить стили\nЕсть три места, где можно написать CSS. Важно знать все три и понимать, когда какой уместен.\n\n### 1. Встроенные стили: атрибут style\nАтрибут `style` есть у любого элемента. В нём пишут объявления без селектора и без фигурных скобок — они применяются только к этому элементу:\n```html\n<p style=\"color: red; font-weight: bold;\">Внимание: акция до пятницы!</p>\n```\nПлюсы: быстро, видно сразу. Минусы гораздо серьёзнее:\n- стиль нельзя переиспользовать — для десяти абзацев придётся десять раз повторить одно и то же;\n- HTML смешивается с оформлением и становится нечитаемым;\n- встроенный стиль очень сложно переопределить из таблицы стилей (у него самый высокий приоритет, об этом ниже).\n\nАтрибут `style` используют для быстрых экспериментов, в письмах для email-рассылок и когда значение вычисляется программой (например, ширина полоски прогресса). В обычной вёрстке его избегают.\n\n### 2. Внутренняя таблица стилей: элемент style\nЭлемент `<style>` размещают в `<head>`. Внутри него пишутся полноценные правила с селекторами:\n```html\n<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Моя страница</title>\n  <style>\n    body { font-family: Arial, sans-serif; }\n    h1 { color: teal; }\n    p { line-height: 1.5; }\n  </style>\n</head>\n<body>\n  <h1>Привет!</h1>\n  <p>Этот абзац оформлен правилом p.</p>\n</body>\n</html>\n```\nТак удобно оформлять одну страницу, учебный пример или письмо. Но если на сайте 20 страниц, одинаковые стили придётся копировать в каждую — и менять тоже в каждой.\n\n### 3. Внешняя таблица стилей: link\nСамый правильный способ для настоящих сайтов — вынести стили в отдельный файл с расширением `.css` и подключить его элементом `<link>` в `<head>`:\n```html\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Мой сайт</title>\n  <link rel=\"stylesheet\" href=\"css/style.css\">\n</head>\n```\nА в файле `css/style.css` — только правила, без тегов `<style>`:\n```text\n/* css/style.css */\nbody {\n  font-family: Arial, sans-serif;\n  color: #222;\n}\nh1 {\n  color: teal;\n}\n```\nАтрибуты `<link>`:\n- `rel=\"stylesheet\"` — обязателен: говорит, что подключается таблица стилей. Без него файл просто не применится;\n- `href` — путь к файлу: относительный (`style.css`, `css/style.css`, `../style.css`) или абсолютный (`/css/style.css`, `https://...`). Правила путей те же, что у ссылок и картинок;\n- `media` (необязательно) — для каких устройств применять: `media=\"print\"` — только при печати.\n\nПочему внешний файл лучше:\n- **один файл на весь сайт**: поменяли цвет в одном месте — он поменялся на всех страницах;\n- **кэширование**: браузер скачивает style.css один раз и берёт его из кэша на других страницах — сайт грузится быстрее;\n- **порядок в коде**: HTML отвечает за содержание, CSS — за вид, и каждый файл легко читать.\n\nМожно подключить несколько файлов — они применяются по порядку:\n```html\n<link rel=\"stylesheet\" href=\"css/base.css\">\n<link rel=\"stylesheet\" href=\"css/layout.css\">\n<link rel=\"stylesheet\" href=\"css/print.css\" media=\"print\">\n```\n> Ошибка новичка: написать <link href=\"style.css\"> без rel=\"stylesheet\" или положить link в body. Стили подключают в head, и rel обязателен.\n\n## Базовые селекторы\nСелектор выбирает, к каким элементам применить правило.\n\n### Селектор по тегу\nПишется просто имя тега и выбирает **все** такие элементы: `p`, `h2`, `a`, `li`.\n```html\n<style>\n  p { color: #444; }\n</style>\n```\n\n### Селектор по классу\nАтрибут `class` в HTML задаёт элементу один или несколько классов (через пробел). В CSS класс выбирают через **точку**:\n```html\n<style>\n  .note { background-color: lightyellow; }\n  .big { font-size: 24px; }\n</style>\n\n<p class=\"note\">Заметка на жёлтом фоне.</p>\n<p class=\"note big\">Крупная заметка: у абзаца два класса.</p>\n<div class=\"note\">Класс можно дать элементу любого типа.</div>\n```\nКлассы — главный инструмент оформления. Один класс можно дать сколько угодно элементам. Называют классы латиницей, по смыслу, через дефис: `card`, `menu-item`, `price-old`. Плохие имена описывают вид: `red-text` — завтра дизайнер сделает его синим, и имя будет врать.\n\n### Селектор по id\nАтрибут `id` уникален на странице. В CSS его выбирают через **решётку** `#`:\n```html\n<style>\n  #main-title { font-size: 40px; }\n</style>\n<h1 id=\"main-title\">Главная</h1>\n```\nНа практике оформлять через id стараются редко: у id слишком высокий приоритет (его трудно перебить), и он не переиспользуется. id чаще нужен для якорных ссылок, связи label с полем и JavaScript.\n\n### Универсальный селектор и группировка\n- `*` выбирает вообще все элементы: `* { box-sizing: border-box; }`.\n- Несколько селекторов через **запятую** получают одинаковые стили:\n```html\n<style>\n  h1, h2, h3 { font-family: Georgia, serif; }\n</style>\n```\n\n### Селектор потомков и составные селекторы\n- `nav a` (через пробел) — все ссылки `a`, находящиеся **внутри** `nav` на любой глубине;\n- `ul > li` — только **прямые** дети;\n- `p.note` (без пробела) — абзацы, у которых есть класс note;\n- `a:hover` — **псевдокласс**: ссылка, на которую наведён курсор.\n```html\n<style>\n  nav a { color: white; text-decoration: none; }\n  nav a:hover { text-decoration: underline; }\n  p.note { font-style: italic; }\n</style>\n```\n\n## Первые свойства\nПолный разбор CSS — в отдельном курсе, но для оформления страницы хватит небольшого набора свойств.\n\n### Цвета и фон\n- `color` — цвет текста;\n- `background-color` — цвет фона.\n\nЦвет записывают разными способами — все строки ниже дают один и тот же красный:\n```text\ncolor: red;                  /* имя цвета */\ncolor: #ff0000;              /* шестнадцатеричный код */\ncolor: #f00;                 /* короткая запись */\ncolor: rgb(255, 0, 0);       /* красный, зелёный, синий от 0 до 255 */\ncolor: rgba(255, 0, 0, 0.5); /* с прозрачностью 50% */\n```\n\n### Текст и шрифты\n- `font-family` — шрифт; перечисляют несколько через запятую, последним — общее семейство (`serif`, `sans-serif`, `monospace`). Браузер возьмёт первый установленный;\n- `font-size` — размер: `16px`, `1.5rem` (в полтора раза больше базового размера);\n- `font-weight` — насыщенность: `bold` или числом `700`;\n- `line-height` — межстрочный интервал; `1.5` — удобное значение для чтения;\n- `text-align` — выравнивание: `left`, `center`, `right`;\n- `text-decoration` — подчёркивание: `none` убирает его у ссылок.\n\n### Размеры и отступы: блочная модель\nКаждый элемент — прямоугольник из четырёх слоёв (изнутри наружу): содержимое, внутренний отступ `padding`, рамка `border`, внешний отступ `margin`.\n```html\n<style>\n  .card {\n    width: 300px;\n    padding: 16px;              /* от рамки до текста */\n    border: 2px solid #333;     /* толщина, стиль, цвет */\n    border-radius: 8px;         /* скруглённые углы */\n    margin-bottom: 20px;        /* отступ до следующего блока */\n  }\n  .page {\n    max-width: 800px;           /* не шире 800px */\n    margin: 0 auto;             /* по центру по горизонтали */\n  }\n</style>\n```\nЗапись `margin: 0 auto` означает «сверху и снизу 0, слева и справа — поровну, сколько останется». Вместе с `max-width` это классический способ поставить блок по центру страницы.\n\n## Каскад: что победит\nСлово «каскадные» в названии CSS не случайно. На один элемент часто действует несколько правил, и они могут спорить. Браузер решает спор по трём критериям.\n\n### 1. Специфичность\nЧем точнее селектор, тем он сильнее. Упрощённо:\n- селектор по тегу (`p`) — слабый;\n- по классу (`.note`), атрибуту или псевдоклассу — сильнее;\n- по id (`#intro`) — ещё сильнее;\n- атрибут `style` — сильнее любого селектора из таблицы стилей.\n```html\n<style>\n  #intro { color: green; }\n  .note { color: blue; }\n  p { color: red; }\n</style>\n<p class=\"note\" id=\"intro\">Какого я цвета?</p>   <!-- зелёный: id сильнее -->\n<p class=\"note\">А я?</p>                          <!-- синий: класс сильнее тега -->\n<p>А я?</p>                                       <!-- красный -->\n```\nПорядок правил здесь не важен — сравнивается именно сила селекторов.\n\n### 2. Порядок\nЕсли селекторы одинаковой силы, побеждает тот, что написан **позже**:\n```html\n<style>\n  p { color: red; }\n  p { color: blue; }   /* абзацы будут синими */\n</style>\n```\nЭто касается и файлов: правила из `<link>`, подключённого ниже, перекрывают правила из файла выше. Поэтому свой `style.css` подключают **после** чужих библиотек стилей.\n\n### 3. !important\nОбъявление с пометкой `!important` побеждает обычные: `color: red !important;`. Это «кувалда» для крайних случаев. Если её применять часто, стили превращаются в войну пометок. Сначала попробуйте написать более точный селектор.\n\n## Наследование\nНекоторые свойства **наследуются**: если задать их родителю, их получат все потомки, у которых не задано своё значение. Наследуются в основном свойства текста: `color`, `font-family`, `font-size`, `line-height`, `text-align`.\n```html\n<style>\n  body { font-family: Verdana, sans-serif; color: #333; }\n</style>\n<body>\n  <p>И абзац, и <strong>жирный текст</strong>, и пункты списка получат Verdana и цвет #333.</p>\n</body>\n```\nПоэтому общий шрифт и цвет текста задают один раз — у `body`. А вот `border`, `padding`, `margin`, `background-color`, `width` не наследуются: иначе рамка родителя появилась бы у каждого вложенного элемента.\n\n> Ссылки не наследуют цвет текста: у a свой цвет от браузера. Чтобы перекрасить ссылки, нужен отдельный селектор a.\n\n## Стили браузера по умолчанию\nДаже без вашего CSS страница уже оформлена: у `h1` крупный жирный шрифт, у `body` отступ 8px, у списков маркеры и отступ слева, ссылки синие. Это **стили браузера** (user agent stylesheet). Ваши правила их перекрывают. Многие разработчики начинают свой CSS со «сброса»:\n```html\n<style>\n  * { box-sizing: border-box; }\n  body { margin: 0; }\n</style>\n```\n\n## Как проверить, что стиль применился\nВ любом браузере есть **инструменты разработчика**: нажмите F12 (или правой кнопкой → «Просмотреть код»), выберите элемент — во вкладке Styles видно все правила, которые на него действуют, а зачёркнутые объявления проиграли каскад. Во вкладке Computed — итоговые значения.\n\nИтоговые значения можно получить и из JavaScript: `getComputedStyle(элемент).color`. Именно так проверяются задачи этого урока. Учтите, что браузер возвращает цвет в формате `rgb(...)`: `red` превращается в `rgb(255, 0, 0)`, а размеры — в пикселях: `2em` у абзаца превратится, например, в `32px`.\n\n## Типичные ошибки\n- Забыли точку перед классом: `note { ... }` ищет несуществующий тег `<note>`, а нужно `.note`.\n- Точка в HTML: `class=\".note\"` — неправильно. В HTML пишется `class=\"note\"`, точка нужна только в CSS.\n- Пропущена точка с запятой: `color: red font-size: 20px;` — оба объявления будут проигнорированы.\n- Пробел между числом и единицей: `16 px` не работает, нужно `16px`. Без единицы (`16`) тоже нельзя — кроме нуля и `line-height`.\n- Неверный путь в `href` у `<link>`: файл не найден — и стилей нет. Проверяйте вкладку Network в инструментах разработчика.\n- Ожидание, что `style` в body надёжно работает: браузеры его понимают, но по стандарту место `<style>` — в `<head>`.\n- Борьба с каскадом через `!important` вместо понимания специфичности.\n\n## Практические советы\n- Для сайта используйте **внешний файл**, для одной страницы или учебного примера — `<style>`, атрибут `style` — только в крайних случаях.\n- Оформляйте в основном **классами**: они переиспользуются и имеют умеренную силу.\n- Общие свойства текста задавайте у `body` и пользуйтесь наследованием.\n- Сначала напишите правильный HTML, а потом добавляйте стили. Если отключить CSS, страница должна оставаться понятной.\n- Пишите CSS аккуратно: одно объявление — одна строка, комментарии для разделов.\n",
  "tasks": [
   {
    "q": "Встроенный стиль. Оформите абзац из стартового кода атрибутом style.\n\nЧто должно быть на странице:\n- абзац <p> с текстом «Акция до пятницы!»;\n- у абзаца атрибут style;\n- текст абзаца красный (color: red) и жирный (font-weight: bold).",
    "lang": "html",
    "starter": "<p>Акция до пятницы!</p>\n",
    "solution": "<p style=\"color: red; font-weight: bold;\">Акция до пятницы!</p>",
    "method": "В атрибуте style пишутся объявления без селектора и фигурных скобок, разделённые точкой с запятой. Браузер переводит red в rgb(255, 0, 0), а bold — в насыщенность 700. Такой способ годится для одного элемента, но не переиспользуется.",
    "tests": [
     {
      "check": "doc.querySelector('p')?.textContent.trim() === 'Акция до пятницы!' && doc.querySelector('p').hasAttribute('style')",
      "label": "Абзац с текстом «Акция до пятницы!» и атрибутом style"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('p') || doc.createElement('i')).color === 'rgb(255, 0, 0)'",
      "label": "Текст абзаца красный"
     },
     {
      "check": "Number(doc.defaultView.getComputedStyle(doc.querySelector('p') || doc.createElement('i')).fontWeight) >= 700",
      "label": "Текст абзаца жирный"
     }
    ]
   },
   {
    "q": "Внутренняя таблица стилей. Оформите заголовок и абзац правилами в элементе <style>.\n\nЧто должно быть на странице:\n- в <head> — элемент <style>;\n- заголовок <h1> с текстом «Мой блог» синего цвета (color: blue);\n- абзац <p> серого цвета (color: gray);\n- атрибут style нигде не используется.",
    "lang": "html",
    "starter": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Блог</title>\n</head>\n<body>\n  <h1>Мой блог</h1>\n  <p>Пишу о программировании.</p>\n</body>\n</html>\n",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Блог</title>\n  <style>\n    h1 { color: blue; }\n    p { color: gray; }\n  </style>\n</head>\n<body>\n  <h1>Мой блог</h1>\n  <p>Пишу о программировании.</p>\n</body>\n</html>",
    "method": "Элемент style ставится в head, внутри пишутся правила: селектор и блок объявлений в фигурных скобках. Селектор по тегу h1 выбирает все заголовки первого уровня, p — все абзацы. Значение gray браузер вычисляет как rgb(128, 128, 128).",
    "tests": [
     {
      "check": "doc.querySelector('head style') !== null && doc.querySelector('[style]') === null",
      "label": "В head есть элемент style, атрибут style не используется"
     },
     {
      "check": "doc.querySelector('h1')?.textContent.trim() === 'Мой блог' && doc.defaultView.getComputedStyle(doc.querySelector('h1') || doc.createElement('i')).color === 'rgb(0, 0, 255)'",
      "label": "Заголовок h1 «Мой блог» синий"
     },
     {
      "check": "doc.querySelector('p') !== null && doc.defaultView.getComputedStyle(doc.querySelector('p') || doc.createElement('i')).color === 'rgb(128, 128, 128)'",
      "label": "Абзац серый"
     }
    ]
   },
   {
    "q": "Внешняя таблица стилей. Подключите к странице из стартового кода файл стилей css/style.css.\n\nЧто должно быть на странице:\n- в <head> — <link rel=\"stylesheet\" href=\"css/style.css\">;\n- <title> с текстом «Портфолио» сохранён;\n- в <body> есть заголовок <h1>.",
    "lang": "html",
    "starter": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Портфолио</title>\n</head>\n<body>\n  <h1>Портфолио</h1>\n</body>\n</html>\n",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Портфолио</title>\n  <link rel=\"stylesheet\" href=\"css/style.css\">\n</head>\n<body>\n  <h1>Портфолио</h1>\n</body>\n</html>",
    "method": "Внешний файл подключают элементом link в head. Атрибут rel=\"stylesheet\" обязателен — без него браузер не поймёт, что это таблица стилей. Путь в href относительный: папка css рядом с HTML-файлом и файл style.css в ней. Сам файл в песочнице проверки не загрузится, поэтому проверяются атрибуты.",
    "tests": [
     {
      "check": "doc.querySelector('head link[rel=\"stylesheet\"]') !== null",
      "label": "В head есть link с rel=\"stylesheet\""
     },
     {
      "check": "doc.querySelector('head link[rel=\"stylesheet\"]')?.getAttribute('href') === 'css/style.css'",
      "label": "href ссылается на css/style.css"
     },
     {
      "check": "doc.title.trim() === 'Портфолио' && doc.querySelector('body h1') !== null",
      "label": "Сохранены title «Портфолио» и заголовок h1"
     }
    ]
   },
   {
    "q": "Классы. На странице три абзаца, два из них — заметки. Выделите заметки фоном с помощью класса.\n\nЧто должно быть на странице:\n- ровно два из трёх абзацев имеют класс note;\n- в <style> правило для .note: светло-жёлтый фон (background-color: lightyellow) и внутренний отступ 10px со всех сторон (padding: 10px);\n- третий абзац без класса, и фон у него остаётся прозрачным.",
    "lang": "html",
    "starter": "<style>\n  /* правило для класса note */\n</style>\n<p>Не забудьте сохранить файл.</p>\n<p>Обычный текст урока.</p>\n<p>Ссылки пишутся тегом a.</p>\n",
    "solution": "<style>\n  .note {\n    background-color: lightyellow;\n    padding: 10px;\n  }\n</style>\n<p class=\"note\">Не забудьте сохранить файл.</p>\n<p>Обычный текст урока.</p>\n<p class=\"note\">Ссылки пишутся тегом a.</p>",
    "method": "Класс в HTML задаётся атрибутом class=\"note\" без точки, а в CSS выбирается селектором с точкой: .note. Одно правило оформляет все элементы с этим классом. Абзац без класса сохраняет прозрачный фон: rgba(0, 0, 0, 0).",
    "tests": [
     {
      "check": "doc.querySelectorAll('p.note').length === 2 && doc.querySelectorAll('p').length === 3",
      "label": "Ровно два абзаца с классом note"
     },
     {
      "check": "doc.querySelectorAll('p.note').length > 0 && [...doc.querySelectorAll('p.note')].every(p => doc.defaultView.getComputedStyle(p).backgroundColor === 'rgb(255, 255, 224)' && doc.defaultView.getComputedStyle(p).paddingTop === '10px' && doc.defaultView.getComputedStyle(p).paddingLeft === '10px')",
      "label": "У .note светло-жёлтый фон и padding 10px"
     },
     {
      "check": "[...doc.querySelectorAll('p:not(.note)')].length === 1 && doc.defaultView.getComputedStyle(doc.querySelector('p:not(.note)') || doc.createElement('i')).backgroundColor === 'rgba(0, 0, 0, 0)'",
      "label": "Абзац без класса не получил жёлтый фон"
     }
    ]
   },
   {
    "q": "Селектор по id и группировка. Оформите заголовки из стартового кода.\n\nЧто должно быть на странице:\n- у <h1> атрибут id=\"main-title\", а в <style> правило с селектором #main-title задаёт ему размер шрифта 40px (font-size: 40px);\n- в <style> одно правило с группировкой «h2, h3» задаёт заголовкам h2 и h3 шрифт Georgia (font-family: Georgia, serif) и цвет teal;\n- все три заголовка h2/h3 получили шрифт Georgia и цвет teal.",
    "lang": "html",
    "starter": "<style>\n</style>\n<h1>Путешествия</h1>\n<h2>Европа</h2>\n<h3>Италия</h3>\n<h2>Азия</h2>\n",
    "solution": "<style>\n  #main-title { font-size: 40px; }\n  h2, h3 {\n    font-family: Georgia, serif;\n    color: teal;\n  }\n</style>\n<h1 id=\"main-title\">Путешествия</h1>\n<h2>Европа</h2>\n<h3>Италия</h3>\n<h2>Азия</h2>",
    "method": "Селектор #main-title выбирает единственный элемент с таким id. Запятая в селекторе h2, h3 означает «и то, и другое»: одни и те же объявления применяются к обоим тегам, повторять правило не нужно. teal в вычисленном виде — rgb(0, 128, 128).",
    "tests": [
     {
      "check": "doc.querySelector('h1')?.id === 'main-title' && doc.defaultView.getComputedStyle(doc.querySelector('h1') || doc.createElement('i')).fontSize === '40px'",
      "label": "h1 имеет id=\"main-title\" и размер 40px"
     },
     {
      "check": "/#main-title\\s*\\{/.test(doc.querySelector('style')?.textContent || '') && /h2\\s*,\\s*h3|h3\\s*,\\s*h2/.test(doc.querySelector('style').textContent)",
      "label": "В style есть правило с селектором #main-title и группировка h2, h3"
     },
     {
      "check": "[...doc.querySelectorAll('h2, h3')].length === 3 && [...doc.querySelectorAll('h2, h3')].every(h => doc.defaultView.getComputedStyle(h).fontFamily.includes('Georgia') && doc.defaultView.getComputedStyle(h).color === 'rgb(0, 128, 128)')",
      "label": "Все h2 и h3 — шрифт Georgia и цвет teal"
     }
    ]
   },
   {
    "q": "Наследование. Задайте шрифт и цвет всему тексту страницы одним правилом для body.\n\nЧто должно быть на странице:\n- у body шрифт Verdana (font-family: Verdana, sans-serif) и цвет #333333;\n- вложенный <strong> в списке получил те же цвет и шрифт по наследству;\n- в CSS нет отдельных правил для p, li и ul — только правило для body.",
    "lang": "html",
    "starter": "<style>\n</style>\n<h1>Список дел</h1>\n<p>На сегодня:</p>\n<ul>\n  <li>Выучить CSS</li>\n  <li>Сделать <strong>домашнее задание</strong></li>\n</ul>\n",
    "solution": "<style>\n  body {\n    font-family: Verdana, sans-serif;\n    color: #333333;\n  }\n</style>\n<h1>Список дел</h1>\n<p>На сегодня:</p>\n<ul>\n  <li>Выучить CSS</li>\n  <li>Сделать <strong>домашнее задание</strong></li>\n</ul>",
    "method": "Свойства текста — color, font-family, font-size, line-height — наследуются: потомки берут значение родителя, если у них нет своего. Поэтому общий шрифт и цвет задают один раз у body. #333333 — тёмно-серый, в rgb это (51, 51, 51).",
    "tests": [
     {
      "check": "doc.defaultView.getComputedStyle(doc.body).fontFamily.includes('Verdana') && doc.defaultView.getComputedStyle(doc.body).color === 'rgb(51, 51, 51)'",
      "label": "У body шрифт Verdana и цвет #333333"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('li strong') || doc.createElement('i')).color === 'rgb(51, 51, 51)' && doc.defaultView.getComputedStyle(doc.querySelector('li strong') || doc.createElement('i')).fontFamily.includes('Verdana')",
      "label": "Вложенный strong унаследовал цвет и шрифт"
     },
     {
      "check": "doc.querySelector('style') !== null && !/(^|[},\\s])(p|li|ul)\\s*[,{]/.test(doc.querySelector('style')?.textContent || '')",
      "label": "В CSS нет отдельных правил с color для p и li"
     }
    ]
   },
   {
    "q": "Каскад и специфичность. Не трогая правило p из стартового кода, сделайте два абзаца разного цвета с помощью класса и id.\n\nЧто должно быть на странице:\n- правило p { color: black; } сохранено без изменений; первый абзац остаётся чёрным;\n- у абзаца «Сервер перегружен.» класс warning, а правило .warning делает его красным (color: red);\n- у абзаца «Внимание!» класс warning и id=\"alert\", а правило #alert делает его оранжевым (color: orange);\n- атрибут style и !important не используются.",
    "lang": "html",
    "starter": "<style>\n  p { color: black; }\n</style>\n<p>Обычное сообщение.</p>\n<p>Сервер перегружен.</p>\n<p class=\"warning\">Внимание!</p>\n",
    "solution": "<style>\n  p { color: black; }\n  .warning { color: red; }\n  #alert { color: orange; }\n</style>\n<p>Обычное сообщение.</p>\n<p class=\"warning\">Сервер перегружен.</p>\n<p class=\"warning\" id=\"alert\">Внимание!</p>",
    "method": "Селектор по классу сильнее селектора по тегу, поэтому .warning перекрывает p независимо от порядка. Селектор по id ещё сильнее класса, поэтому абзац с id=\"alert\" станет оранжевым, хотя у него есть класс warning. orange вычисляется как rgb(255, 165, 0).",
    "tests": [
     {
      "check": "/p\\s*\\{\\s*color:\\s*black;?\\s*\\}/.test(doc.querySelector('style')?.textContent || '') && !doc.querySelector('style').textContent.includes('!important') && doc.querySelector('[style]') === null",
      "label": "Правило p { color: black; } сохранено, style и !important не используются"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelectorAll('p')[0] || doc.createElement('i')).color === 'rgb(0, 0, 0)' && doc.querySelectorAll('p')[1].classList.contains('warning') && doc.defaultView.getComputedStyle(doc.querySelectorAll('p')[1] || doc.createElement('i')).color === 'rgb(255, 0, 0)'",
      "label": "Первый абзац чёрный, «Сервер перегружен.» — красный (класс warning)"
     },
     {
      "check": "doc.querySelector('p#alert.warning') !== null && doc.defaultView.getComputedStyle(doc.querySelector('#alert') || doc.createElement('i')).color === 'rgb(255, 165, 0)'",
      "label": "«Внимание!» с классом warning и id=\"alert\" — оранжевый"
     }
    ]
   },
   {
    "q": "Блочная модель. Сверстайте карточку и задайте ей размеры, отступы и рамку.\n\nЧто должно быть на странице:\n- блок <div class=\"card\">, а внутри него заголовок <h2> и абзац <p>;\n- у .card ширина 300px (width), внутренний отступ 16px со всех сторон (padding) и внешний отступ снизу 20px (margin-bottom);\n- у .card рамка 2px solid #333333 со всех сторон (border) и скругление углов 8px (border-radius).",
    "lang": "html",
    "solution": "<style>\n  .card {\n    width: 300px;\n    padding: 16px;\n    border: 2px solid #333333;\n    border-radius: 8px;\n    margin-bottom: 20px;\n  }\n</style>\n<div class=\"card\">\n  <h2>Кофе латте</h2>\n  <p>Эспрессо с молоком и пенкой.</p>\n</div>",
    "method": "padding — пространство между рамкой и содержимым, border — сама рамка (толщина, стиль, цвет), margin — расстояние снаружи до соседей. Значение padding: 16px задаёт одинаковый отступ со всех четырёх сторон, а margin-bottom — только снизу.",
    "tests": [
     {
      "check": "doc.querySelector('div.card h2') !== null && doc.querySelector('div.card p') !== null",
      "label": "Есть div.card с h2 и абзацем"
     },
     {
      "check": "(s => s.width === '300px' && s.paddingTop === '16px' && s.paddingRight === '16px' && s.marginBottom === '20px')(doc.defaultView.getComputedStyle(doc.querySelector('.card') || doc.createElement('i')))",
      "label": "Ширина 300px, padding 16px, margin-bottom 20px"
     },
     {
      "check": "(s => s.borderTopWidth === '2px' && s.borderTopStyle === 'solid' && s.borderTopColor === 'rgb(51, 51, 51)' && s.borderLeftWidth === '2px' && s.borderTopLeftRadius === '8px')(doc.defaultView.getComputedStyle(doc.querySelector('.card') || doc.createElement('i')))",
      "label": "Рамка 2px solid #333333 и скругление 8px"
     }
    ]
   },
   {
    "q": "Меню навигации. Оформите ссылки меню из стартового кода селектором потомков, не трогая ссылку в абзаце.\n\nЧто должно быть на странице:\n- у <nav> тёмный фон #222222 (background-color) и внутренний отступ 12px (padding);\n- все три ссылки внутри nav (селектор nav a) — белые (color: white) и без подчёркивания (text-decoration: none);\n- ссылка в абзаце вне nav осталась обычной: не белая и подчёркнутая;\n- у ссылок нет классов — используйте только правила в элементе <style>.",
    "lang": "html",
    "starter": "<style>\n</style>\n<nav>\n  <a href=\"#home\">Главная</a>\n  <a href=\"#blog\">Блог</a>\n  <a href=\"#contacts\">Контакты</a>\n</nav>\n<p>Подробнее читайте в <a href=\"#faq\">разделе вопросов</a>.</p>\n",
    "solution": "<style>\n  nav {\n    background-color: #222222;\n    padding: 12px;\n  }\n  nav a {\n    color: white;\n    text-decoration: none;\n  }\n</style>\n<nav>\n  <a href=\"#home\">Главная</a>\n  <a href=\"#blog\">Блог</a>\n  <a href=\"#contacts\">Контакты</a>\n</nav>\n<p>Подробнее читайте в <a href=\"#faq\">разделе вопросов</a>.</p>",
    "method": "Пробел в селекторе nav a означает «ссылка где-то внутри nav». Поэтому правило не затронет ссылку в абзаце. Ссылки не наследуют цвет от родителя — у них свой цвет из стилей браузера, — поэтому цвет нужно задать именно селектору ссылок, а не nav.",
    "tests": [
     {
      "check": "(s => s.backgroundColor === 'rgb(34, 34, 34)' && s.paddingTop === '12px')(doc.defaultView.getComputedStyle(doc.querySelector('nav') || doc.createElement('i')))",
      "label": "nav: фон #222222 и padding 12px"
     },
     {
      "check": "doc.querySelectorAll('nav a').length === 3 && [...doc.querySelectorAll('nav a')].every(a => doc.defaultView.getComputedStyle(a).color === 'rgb(255, 255, 255)' && doc.defaultView.getComputedStyle(a).textDecorationLine === 'none')",
      "label": "Ссылки в nav белые и без подчёркивания"
     },
     {
      "check": "(a => a !== null && doc.defaultView.getComputedStyle(a).color !== 'rgb(255, 255, 255)' && doc.defaultView.getComputedStyle(a).textDecorationLine === 'underline')(doc.querySelector('p a')) && doc.querySelector('a[class]') === null",
      "label": "Ссылка вне nav не изменилась, классы у ссылок не используются"
     }
    ]
   },
   {
    "q": "Полный документ со стилями. Создайте страницу «Рецепт блинов» с внутренними стилями и стилями для печати.\n\nЧто должно быть на странице:\n- <!DOCTYPE html>, <html lang=\"ru\">, в <head> — <meta charset> и непустой <title>;\n- в <head> первый <link rel=\"stylesheet\"> подключает href=\"css/print.css\" с media=\"print\" (только для печати);\n- в <body> — <div class=\"page\">, а в нём заголовок <h1> и список <ul> минимум из трёх ингредиентов;\n- в <style>: у body margin: 0; у .page max-width: 600px и margin: 0 auto (по центру); у h1 text-align: center.",
    "lang": "html",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Рецепт блинов</title>\n  <link rel=\"stylesheet\" href=\"css/print.css\" media=\"print\">\n  <style>\n    body { margin: 0; }\n    .page {\n      max-width: 600px;\n      margin: 0 auto;\n    }\n    h1 { text-align: center; }\n  </style>\n</head>\n<body>\n  <div class=\"page\">\n    <h1>Рецепт блинов</h1>\n    <ul>\n      <li>Молоко — 500 мл</li>\n      <li>Яйца — 2 шт.</li>\n      <li>Мука — 200 г</li>\n    </ul>\n  </div>\n</body>\n</html>",
    "method": "Атрибут media=\"print\" у link говорит, что файл нужен только при печати. Пара max-width и margin: 0 auto — классический способ поставить блок по центру: при ширине окна больше 600px свободное место делится поровну между левым и правым отступом. text-align: center выравнивает текст внутри заголовка.",
    "tests": [
     {
      "check": "doc.doctype !== null && doc.documentElement.lang === 'ru' && doc.querySelector('head meta[charset]') !== null && doc.title.trim().length > 0",
      "label": "Документ с lang=\"ru\", meta charset и title"
     },
     {
      "check": "(l => l !== null && l.getAttribute('href') === 'css/print.css' && l.getAttribute('media') === 'print')(doc.querySelector('head link[rel=\"stylesheet\"]'))",
      "label": "Подключён css/print.css с media=\"print\""
     },
     {
      "check": "(s => doc.defaultView.getComputedStyle(doc.body).marginLeft === '0px' && s.maxWidth === '600px' && parseFloat(s.marginLeft) > 0 && s.marginLeft === s.marginRight)(doc.defaultView.getComputedStyle(doc.querySelector('div.page') || doc.createElement('i'))) && doc.defaultView.getComputedStyle(doc.querySelector('.page h1') || doc.createElement('i')).textAlign === 'center' && doc.querySelectorAll('.page ul li').length >= 3",
      "label": "body без отступов, .page шириной не более 600px и по центру, h1 по центру, в списке ≥ 3 пунктов"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какой способ подключения стилей лучше всего подходит для сайта из многих страниц?",
    "o": [
     "Атрибут style у каждого элемента",
     "Элемент style на каждой странице",
     "Внешний файл .css, подключённый через link",
     "Теги font и center"
    ],
    "a": 2,
    "e": "Один внешний файл подключается на всех страницах, кэшируется браузером, а изменения вносятся в одном месте."
   },
   {
    "q": "Какой атрибут обязателен у link, чтобы файл применился как таблица стилей?",
    "o": [
     "type=\"css\"",
     "rel=\"stylesheet\"",
     "media=\"screen\"",
     "src=\"style.css\""
    ],
    "a": 1,
    "e": "rel=\"stylesheet\" сообщает браузеру, что подключается таблица стилей. Путь к файлу задаётся в href, а не в src."
   },
   {
    "q": "Как в CSS выбрать все элементы с атрибутом class=\"price\"?",
    "o": [
     "#price",
     "price",
     ".price",
     "*price"
    ],
    "a": 2,
    "e": "Класс выбирается через точку, id — через решётку, а селектор без знаков выбирает тег."
   },
   {
    "q": "Какого цвета будет абзац <p class=\"note\" id=\"intro\">, если в CSS: #intro { color: green; } .note { color: blue; } p { color: red; }?",
    "o": [
     "Зелёного",
     "Синего",
     "Красного",
     "Чёрного — правила конфликтуют и отменяются"
    ],
    "a": 0,
    "e": "Селектор по id специфичнее класса и тега, поэтому побеждает color: green, независимо от порядка правил."
   },
   {
    "q": "В CSS написано: p { color: red; } а ниже p { color: blue; }. Какого цвета абзацы?",
    "o": [
     "Красного — первое правило главнее",
     "Фиолетового — цвета смешиваются",
     "Синего — при равной специфичности побеждает правило, написанное позже",
     "Чёрного — повторяющиеся правила игнорируются"
    ],
    "a": 2,
    "e": "Когда селекторы одинаковой силы, решает порядок: последнее объявление перекрывает предыдущие."
   },
   {
    "q": "Какое из свойств наследуется потомками?",
    "o": [
     "border",
     "padding",
     "background-color",
     "font-family"
    ],
    "a": 3,
    "e": "Наследуются в основном свойства текста: color, font-family, font-size, line-height. Рамки, отступы и фон не наследуются."
   },
   {
    "q": "Как правильно записать комментарий в CSS?",
    "o": [
     "<!-- комментарий -->",
     "// комментарий",
     "/* комментарий */",
     "# комментарий"
    ],
    "a": 2,
    "e": "В CSS единственный вид комментария — /* ... */. HTML-комментарии и // внутри CSS не работают."
   },
   {
    "q": "Что выбирает селектор nav a?",
    "o": [
     "Все ссылки, находящиеся внутри nav на любой глубине",
     "Только элементы nav и a одновременно",
     "Элемент nav, внутри которого есть ссылка",
     "Ссылки, стоящие сразу после nav"
    ],
    "a": 0,
    "e": "Пробел в селекторе — комбинатор потомков: выбираются элементы a, у которых где-то выше по дереву есть nav."
   },
   {
    "q": "Почему не работает объявление font-size: 16 px;?",
    "o": [
     "Размер шрифта задаётся только в процентах",
     "Нужно писать font-size=16px",
     "Между числом и единицей не должно быть пробела: 16px",
     "Свойство называется text-size"
    ],
    "a": 2,
    "e": "Число и единица измерения пишутся слитно. Объявление с ошибкой браузер просто пропускает."
   },
   {
    "q": "Что делает пара свойств max-width: 800px; margin: 0 auto; у блока?",
    "o": [
     "Растягивает блок на всю ширину экрана",
     "Убирает у блока все отступы",
     "Делает блок шириной ровно 800px и прижимает влево",
     "Ограничивает ширину блока 800px и ставит его по центру по горизонтали"
    ],
    "a": 3,
    "e": "auto для левого и правого отступа делит свободное место поровну, а max-width не даёт блоку стать шире 800px."
   }
  ]
 },
 {
  "id": "html-10",
  "body": "\n## Что мы сделаем\nЭто последний урок курса, и в нём мы соберём всё изученное в одну настоящую работу — **личную страницу** (её ещё называют «сайт-визитка» или «портфолио»). Такая страница рассказывает о человеке: кто он, чем занимается, что умеет, какие проекты сделал и как с ним связаться. Её не стыдно показать работодателю или положить ссылку в резюме.\n\nВ проекте пригодится каждый урок курса:\n- структура документа, `<!DOCTYPE html>`, `lang`, `<head>` и `<body>`;\n- заголовки, абзацы, списки и ссылки, в том числе якорные;\n- изображения с альтернативным текстом;\n- таблица (например, для расписания или опыта работы);\n- форма обратной связи с подписями;\n- семантические области: `header`, `nav`, `main`, `section`, `article`, `footer`;\n- метатеги: `description`, `viewport`, Open Graph;\n- доступность: alt, label, порядок заголовков, видимый фокус;\n- подключение CSS и базовые свойства оформления.\n\nВы будете писать страницу о себе — или о вымышленном персонаже, если не хотите публиковать личные данные. Важна не биография, а качество разметки.\n\n## Шаг 1. Планируем содержание\nПрежде чем писать код, ответьте на вопросы на бумаге:\n- **Кто я** — имя и одна строка о себе («Начинающий веб-разработчик из Казани»).\n- **Обо мне** — 2–3 абзаца: чем занимаюсь, что изучаю, чем увлекаюсь.\n- **Навыки** — список: HTML, CSS, Git, английский язык…\n- **Проекты** — 2–3 карточки: название, короткое описание, ссылка.\n- **Контакты** — email, ссылки на профили, форма «Написать мне».\n\nИз плана сразу видна структура: шапка с именем и меню, основная часть из четырёх разделов, подвал. Каждый раздел получит `id`, чтобы меню вело к нему якорной ссылкой.\n\n## Шаг 2. Файлы и папки\nДаже маленький сайт лучше сразу разложить по папкам:\n```text\nmy-site/\n├── index.html        ← главная страница (имя index.html открывается по умолчанию)\n├── css/\n│   └── style.css     ← стили\n└── images/\n    ├── photo.jpg     ← фотография\n    └── project-1.png\n```\nИмена файлов и папок пишите латиницей, строчными буквами, без пробелов: `project-1.png`, а не `Мой Проект 1.PNG`. Сервер может различать регистр букв, и `Photo.jpg` и `photo.jpg` для него — разные файлы.\n\n## Шаг 3. Каркас и head\nНачинаем со скелета документа. В `<head>` — всё, что мы изучили в уроке о метатегах:\n```html\n<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Анна Смирнова — веб-разработчик</title>\n  <meta name=\"description\" content=\"Портфолио Анны Смирновой: проекты на HTML и CSS, навыки и контакты.\">\n  <meta property=\"og:title\" content=\"Анна Смирнова — веб-разработчик\">\n  <meta property=\"og:description\" content=\"Мои проекты и контакты\">\n  <link rel=\"icon\" href=\"images/favicon.png\">\n  <link rel=\"stylesheet\" href=\"css/style.css\">\n</head>\n<body>\n  ...\n</body>\n</html>\n```\nПроверьте себя:\n- `lang=\"ru\"` нужен программам чтения с экрана и переводчикам;\n- `charset` стоит первым в head — иначе русский текст может превратиться в «кракозябры»;\n- без `viewport` страница на телефоне будет крошечной;\n- `title` уникален и информативен: имя и род занятий;\n- стили подключены внешним файлом.\n\n## Шаг 4. Шапка и навигация\n```html\n<header class=\"site-header\">\n  <h1>Анна Смирнова</h1>\n  <p class=\"tagline\">Начинающий веб-разработчик</p>\n  <nav aria-label=\"Основное меню\">\n    <ul class=\"menu\">\n      <li><a href=\"#about\">Обо мне</a></li>\n      <li><a href=\"#skills\">Навыки</a></li>\n      <li><a href=\"#projects\">Проекты</a></li>\n      <li><a href=\"#contacts\">Контакты</a></li>\n    </ul>\n  </nav>\n</header>\n```\nМеню — это список ссылок, поэтому его размечают `ul` внутри `nav`. Каждая ссылка начинается с `#` и ведёт к разделу с таким же `id`. На странице ровно один `h1` — имя владельца.\n\n> Проверяйте каждую якорную ссылку: href=\"#skills\" работает, только если на странице есть элемент с id=\"skills\".\n\n## Шаг 5. Основное содержимое: разделы\nВсё главное — внутри `<main>`. Каждый раздел — `<section>` со своим `id` и заголовком `h2`.\n\n### Раздел «Обо мне» с фотографией\n```html\n<main>\n  <section id=\"about\">\n    <h2>Обо мне</h2>\n    <img src=\"images/photo.jpg\" alt=\"Анна Смирнова улыбается на фоне книжной полки\"\n         width=\"200\" height=\"200\" class=\"avatar\">\n    <p>Меня зовут Анна, я изучаю веб-разработку уже полгода.</p>\n    <p>Люблю аккуратную вёрстку, горы и настольные игры.</p>\n  </section>\n```\nУ изображения обязательно есть `alt`: что изображено, а не «фото» или «картинка». Атрибуты `width` и `height` помогают браузеру заранее зарезервировать место, и страница не «прыгает» при загрузке.\n\n### Раздел «Навыки»\n```html\n  <section id=\"skills\">\n    <h2>Навыки</h2>\n    <ul class=\"skills\">\n      <li>HTML5 и семантическая вёрстка</li>\n      <li>CSS: селекторы, блочная модель</li>\n      <li>Git и GitHub</li>\n      <li>Английский — B1</li>\n    </ul>\n  </section>\n```\nМожно добавить таблицу, если данные табличные — например, обучение: год, курс, результат. Таблица получает `<caption>` и заголовочные ячейки `<th>`:\n```html\n    <table>\n      <caption>Обучение</caption>\n      <tr><th scope=\"col\">Год</th><th scope=\"col\">Курс</th></tr>\n      <tr><td>2026</td><td>HTML для начинающих</td></tr>\n    </table>\n```\n\n### Раздел «Проекты»: карточки-статьи\nКаждый проект — самостоятельный кусок содержания, который имеет смысл и отдельно, поэтому его размечают `<article>`:\n```html\n  <section id=\"projects\">\n    <h2>Проекты</h2>\n    <article class=\"project\">\n      <h3>Кофейня «Зерно»</h3>\n      <p>Одностраничный сайт кофейни с меню и картой.</p>\n      <a href=\"https://example.com/coffee\">Посмотреть проект</a>\n    </article>\n    <article class=\"project\">\n      <h3>Список дел</h3>\n      <p>Простое приложение для заметок.</p>\n      <a href=\"https://example.com/todo\">Посмотреть проект</a>\n    </article>\n  </section>\n```\nПорядок заголовков не нарушается: `h1` → `h2` раздела → `h3` карточки. Текст ссылки понятен без контекста — а не «нажмите здесь».\n\n### Раздел «Контакты» с формой\n```html\n  <section id=\"contacts\">\n    <h2>Контакты</h2>\n    <p>Почта: <a href=\"mailto:anna@example.com\">anna@example.com</a></p>\n    <form action=\"/send\" method=\"post\" class=\"contact-form\">\n      <label for=\"name\">Имя</label>\n      <input type=\"text\" id=\"name\" name=\"name\" required autocomplete=\"name\">\n\n      <label for=\"email\">Email</label>\n      <input type=\"email\" id=\"email\" name=\"email\" required autocomplete=\"email\">\n\n      <label for=\"message\">Сообщение</label>\n      <textarea id=\"message\" name=\"message\" rows=\"5\" required></textarea>\n\n      <button type=\"submit\">Отправить</button>\n    </form>\n  </section>\n</main>\n```\nВсё как в уроке о формах: у каждого поля есть `name` (иначе данные не отправятся), `label` связан с полем через `for`/`id`, правильный `type` даёт удобную клавиатуру на телефоне, `required` не даст отправить пустую форму. Сообщение может быть длинным, поэтому это `textarea`. Ссылка `mailto:` открывает почтовую программу.\n\n## Шаг 6. Подвал\n```html\n<footer class=\"site-footer\">\n  <p>© 2026 Анна Смирнова</p>\n  <p><a href=\"#top\">Наверх</a></p>\n</footer>\n```\nЧтобы ссылка «Наверх» работала, дайте `id=\"top\"` шапке или `body`, либо используйте `href=\"#\"` — пустой якорь прокручивает к началу страницы.\n\n## Шаг 7. Оформляем: style.css\nКогда разметка готова и страница читается даже без стилей, переходим к CSS. Пишем от общего к частному.\n```text\n/* ===== Общие стили ===== */\n* { box-sizing: border-box; }\n\nbody {\n  margin: 0;\n  font-family: Arial, sans-serif;\n  line-height: 1.6;\n  color: #222222;\n  background-color: #fafafa;\n}\n\n/* ===== Шапка и меню ===== */\n.site-header {\n  background-color: #2b3a55;\n  color: white;\n  text-align: center;\n  padding: 24px;\n}\n.menu {\n  list-style: none;      /* убираем маркеры */\n  padding: 0;\n}\n.menu li {\n  display: inline-block; /* пункты в строку */\n  margin: 0 8px;\n}\n.menu a {\n  color: white;\n  text-decoration: none;\n}\n.menu a:hover,\n.menu a:focus {\n  text-decoration: underline;\n}\n\n/* ===== Содержимое ===== */\nmain {\n  max-width: 800px;\n  margin: 0 auto;        /* по центру */\n  padding: 16px;\n}\n.avatar {\n  border-radius: 50%;    /* круглое фото */\n}\n.project {\n  background-color: white;\n  border: 1px solid #dddddd;\n  border-radius: 8px;\n  padding: 16px;\n  margin-bottom: 16px;\n}\n\n/* ===== Форма ===== */\n.contact-form label,\n.contact-form input,\n.contact-form textarea {\n  display: block;\n  width: 100%;\n}\n.contact-form input,\n.contact-form textarea {\n  padding: 8px;\n  margin-bottom: 12px;\n}\n\n/* ===== Подвал ===== */\n.site-footer {\n  text-align: center;\n  padding: 16px;\n  color: #666666;\n}\n```\nНесколько новых, но интуитивных свойств:\n- `list-style: none` убирает маркеры списка — меню не должно выглядеть как маркированный список;\n- `display: inline-block` ставит пункты списка в строку, а `display: block` — наоборот, каждый элемент с новой строки;\n- `border-radius: 50%` у квадратной картинки делает её круглой;\n- `.menu a:focus` — стиль при фокусе с клавиатуры. Никогда не убирайте видимый фокус, не дав замены.\n\nОбратите внимание: классы называются по **смыслу** (`site-header`, `project`, `avatar`), а не по виду (`blue-box`).\n\n## Шаг 8. Проверяем качество\nГотовая страница должна пройти короткий чек-лист.\n\n### Разметка\n- есть `<!DOCTYPE html>`, `lang`, `charset`, `viewport`, информативный `title` и `description`;\n- ровно один `h1`, заголовки идут по порядку без пропусков уровней;\n- `header`, `nav`, `main`, `footer` на месте, разделы — `section` с заголовками;\n- все якорные ссылки меню ведут к существующим `id`; все `id` уникальны;\n- нет устаревших тегов (`font`, `center`) и атрибутов оформления — всё оформление в CSS.\n\n### Доступность\n- у каждого `img` есть осмысленный `alt` (у декоративных — пустой `alt=\"\"`);\n- у каждого поля формы есть `label`;\n- по странице можно пройти клавишей Tab, фокус виден;\n- текст контрастен фону: серый на сером читать тяжело;\n- тексты ссылок понятны без окружения.\n\n### Инструменты\n- **Валидатор** W3C (validator.w3.org) находит незакрытые теги, неверные атрибуты и дубли id. Ошибок быть не должно.\n- **Инструменты разработчика** (F12): режим мобильного устройства показывает, как страница выглядит на телефоне; вкладка Lighthouse оценивает доступность и SEO.\n- Отключите CSS и посмотрите на страницу: если она по-прежнему понятна, разметка сделана правильно.\n\n## Шаг 9. Публикация\nЧтобы страницу увидели другие, её нужно разместить на сервере. Самый простой бесплатный путь для статических сайтов — GitHub Pages: создаёте репозиторий, загружаете туда папку сайта с `index.html` в корне, в настройках включаете Pages — и через минуту сайт доступен по адресу вида `имя.github.io`. Есть и другие похожие сервисы статического хостинга. Работа с Git и GitHub подробно разбирается в отдельном курсе.\n\n## Типичные ошибки итогового проекта\n- Несколько `h1` или заголовки «через ступеньку» (`h2` → `h4`) ради размера шрифта — размер меняют в CSS.\n- Меню из ссылок без списка или ссылки с `href=\"#\"` вместо адресов разделов.\n- `alt=\"фото\"` или отсутствие alt. Поле формы без `label` и без `name`.\n- Пути с обратной косой чертой (`images\\photo.jpg`) или с пробелами и заглавными буквами — на сервере картинка не найдётся.\n- Огромная фотография на 5 МБ: уменьшайте изображения перед публикацией.\n- Оформление атрибутами `style` у каждого элемента вместо файла стилей.\n- Личные данные, которые не стоит публиковать: домашний адрес, номер паспорта. Для связи достаточно почты.\n\n## Что дальше\nПоздравляем: вы прошли курс HTML и умеете делать правильные, доступные и понятные поисковикам страницы. Дальше естественно перейти к курсу CSS (раскладка Flexbox и Grid, адаптивность, анимации), а затем к JavaScript — чтобы страница стала интерактивной. Ваша личная страница — отличный полигон: каждую новую тему можно сразу применять к ней.\n",
  "tasks": [
   {
    "q": "Шаг 1: каркас личной страницы.\n\nЧто должно быть на странице:\n- <!DOCTYPE html> и <html lang=\"ru\">;\n- в <head> — <meta charset=\"UTF-8\"> и <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">;\n- в <head> — непустой <title> с вашим именем и родом занятий (например, «Анна Смирнова — веб-разработчик»);\n- в <head> — <meta name=\"description\"> с content не короче 30 символов;\n- в <body> — заголовок <h1> с вашим именем.",
    "lang": "html",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Анна Смирнова — веб-разработчик</title>\n  <meta name=\"description\" content=\"Портфолио Анны Смирновой: проекты на HTML и CSS, навыки и контакты.\">\n</head>\n<body>\n  <h1>Анна Смирнова</h1>\n</body>\n</html>",
    "method": "Это повторение урока о структуре документа и метатегах. charset ставится первым в head, viewport нужен для телефонов, title должен быть информативным, а description — связным описанием страницы для поисковой выдачи. Проверка смотрит на каждый из этих элементов.",
    "tests": [
     {
      "check": "doc.doctype !== null && doc.documentElement.lang === 'ru' && (doc.querySelector('head meta[charset]')?.getAttribute('charset') || '').toLowerCase() === 'utf-8'",
      "label": "Есть DOCTYPE, lang=\"ru\" и meta charset"
     },
     {
      "check": "/width=device-width/.test(doc.querySelector('head meta[name=\"viewport\"]')?.getAttribute('content') || '')",
      "label": "Есть meta viewport с width=device-width"
     },
     {
      "check": "doc.title.trim().length > 0 && (doc.querySelector('head meta[name=\"description\"]')?.getAttribute('content') || '').trim().length >= 30 && doc.querySelector('body h1')?.textContent.trim().length > 0",
      "label": "title не пустой, description не короче 30 символов, в body есть h1"
     }
    ]
   },
   {
    "q": "Шаг 2: шапка страницы с меню.\n\nЧто должно быть на странице:\n- элемент <header>, а в нём заголовок <h1> с именем и абзац <p> с подзаголовком;\n- на всей странице ровно один <h1>;\n- в <header> — <nav> со списком <ul> из четырёх пунктов <li>, в каждом — ссылка <a>;\n- ссылки по порядку: «Обо мне» (href=\"#about\"), «Навыки» (#skills), «Проекты» (#projects), «Контакты» (#contacts).",
    "lang": "html",
    "solution": "<header>\n  <h1>Анна Смирнова</h1>\n  <p>Начинающий веб-разработчик</p>\n  <nav aria-label=\"Основное меню\">\n    <ul>\n      <li><a href=\"#about\">Обо мне</a></li>\n      <li><a href=\"#skills\">Навыки</a></li>\n      <li><a href=\"#projects\">Проекты</a></li>\n      <li><a href=\"#contacts\">Контакты</a></li>\n    </ul>\n  </nav>\n</header>",
    "method": "Меню — это список ссылок, поэтому структура nav > ul > li > a. Ссылки начинаются с # и ведут к разделам с такими id (их добавим на следующем шаге). h1 на странице один — имя владельца, это главный заголовок.",
    "tests": [
     {
      "check": "doc.querySelectorAll('h1').length === 1 && doc.querySelector('header h1') !== null && doc.querySelector('header p') !== null",
      "label": "В header есть ровно один h1 и абзац"
     },
     {
      "check": "doc.querySelectorAll('header nav ul > li > a').length === 4",
      "label": "В header > nav список ul из четырёх пунктов со ссылками"
     },
     {
      "check": "[...doc.querySelectorAll('header nav a')].map(a => a.getAttribute('href')).join(' ') === '#about #skills #projects #contacts'",
      "label": "Ссылки ведут на #about, #skills, #projects, #contacts по порядку"
     }
    ]
   },
   {
    "q": "Шаг 3: разделы страницы. Добавьте под шапкой из стартового кода основное содержимое.\n\nЧто должно быть на странице:\n- после <header> — элемент <main>;\n- прямо внутри <main> ровно четыре <section> с id about, skills, projects, contacts — в этом порядке;\n- в каждом разделе есть заголовок <h2> и хотя бы один абзац <p>;\n- каждая ссылка меню ведёт к существующему разделу.",
    "lang": "html",
    "starter": "<header>\n  <h1>Анна Смирнова</h1>\n  <nav>\n    <ul>\n      <li><a href=\"#about\">Обо мне</a></li>\n      <li><a href=\"#skills\">Навыки</a></li>\n      <li><a href=\"#projects\">Проекты</a></li>\n      <li><a href=\"#contacts\">Контакты</a></li>\n    </ul>\n  </nav>\n</header>\n",
    "solution": "<header>\n  <h1>Анна Смирнова</h1>\n  <nav>\n    <ul>\n      <li><a href=\"#about\">Обо мне</a></li>\n      <li><a href=\"#skills\">Навыки</a></li>\n      <li><a href=\"#projects\">Проекты</a></li>\n      <li><a href=\"#contacts\">Контакты</a></li>\n    </ul>\n  </nav>\n</header>\n<main>\n  <section id=\"about\">\n    <h2>Обо мне</h2>\n    <p>Изучаю веб-разработку.</p>\n  </section>\n  <section id=\"skills\">\n    <h2>Навыки</h2>\n    <p>HTML, CSS, Git.</p>\n  </section>\n  <section id=\"projects\">\n    <h2>Проекты</h2>\n    <p>Сайт кофейни и список дел.</p>\n  </section>\n  <section id=\"contacts\">\n    <h2>Контакты</h2>\n    <p>Пишите на почту.</p>\n  </section>\n</main>",
    "method": "main содержит главное содержимое страницы и стоит после header на том же уровне. Каждый section — тематический раздел, и у него обязательно есть заголовок; уровень h2, потому что h1 уже занят именем. id разделов совпадают с href ссылок без знака #.",
    "tests": [
     {
      "check": "doc.querySelector('header ~ main') !== null && [...doc.querySelectorAll('main > section')].map(s => s.id).join(' ') === 'about skills projects contacts'",
      "label": "main идёт после header, внутри четыре section с id about, skills, projects, contacts"
     },
     {
      "check": "doc.querySelectorAll('main > section').length === 4 && [...doc.querySelectorAll('main > section')].every(s => s.querySelector('h2') && s.querySelector('p'))",
      "label": "В каждом разделе есть h2 и абзац"
     },
     {
      "check": "doc.querySelectorAll('nav a').length === 4 && [...doc.querySelectorAll('nav a')].every(a => doc.getElementById(a.getAttribute('href').slice(1)) !== null)",
      "label": "Каждая ссылка меню ведёт к существующему элементу"
     }
    ]
   },
   {
    "q": "Шаг 4: раздел «Обо мне» с фотографией.\n\nЧто должно быть на странице:\n- элемент <section id=\"about\"> с заголовком <h2> «Обо мне» и минимум двумя абзацами <p>;\n- в разделе фотография <img src=\"images/photo.jpg\"> с width=\"200\", height=\"200\" и class=\"avatar\";\n- alt фотографии осмысленный: не короче 10 символов и не просто «фото», «картинка» или «изображение» — опишите, что на фото.",
    "lang": "html",
    "solution": "<section id=\"about\">\n  <h2>Обо мне</h2>\n  <img src=\"images/photo.jpg\" alt=\"Анна улыбается на фоне книжной полки\" width=\"200\" height=\"200\" class=\"avatar\">\n  <p>Меня зовут Анна, я изучаю веб-разработку уже полгода.</p>\n  <p>Люблю аккуратную вёрстку, горы и настольные игры.</p>\n</section>",
    "method": "alt описывает содержание изображения для тех, кто его не видит, и показывается, если картинка не загрузилась. width и height позволяют браузеру зарезервировать место заранее. Путь images/photo.jpg — относительный: папка images рядом со страницей.",
    "tests": [
     {
      "check": "doc.querySelector('section#about h2')?.textContent.trim() === 'Обо мне' && doc.querySelectorAll('section#about p').length >= 2",
      "label": "В section#about есть h2 «Обо мне» и два абзаца"
     },
     {
      "check": "(i => i !== null && i.getAttribute('src') === 'images/photo.jpg' && i.classList.contains('avatar') && i.getAttribute('width') === '200' && i.getAttribute('height') === '200')(doc.querySelector('section#about img'))",
      "label": "img src=\"images/photo.jpg\" с классом avatar, width=\"200\" и height=\"200\""
     },
     {
      "check": "(a => a.length >= 10 && !/^(фото|картинка|изображение|photo|image)$/i.test(a))((doc.querySelector('section#about img')?.getAttribute('alt') || '').trim())",
      "label": "alt осмысленный: не короче 10 символов и не просто «фото»"
     }
    ]
   },
   {
    "q": "Шаг 5: раздел «Навыки» со списком и таблицей обучения.\n\nЧто должно быть на странице:\n- элемент <section id=\"skills\"> с заголовком <h2>;\n- в разделе список <ul class=\"skills\"> минимум из четырёх пунктов <li>;\n- в разделе таблица <table> с подписью <caption> «Обучение» и заголовками столбцов <th scope=\"col\">: «Год» и «Курс»;\n- в таблице минимум две строки данных с ячейками <td>.",
    "lang": "html",
    "solution": "<section id=\"skills\">\n  <h2>Навыки</h2>\n  <ul class=\"skills\">\n    <li>HTML5 и семантическая вёрстка</li>\n    <li>CSS: селекторы и блочная модель</li>\n    <li>Git и GitHub</li>\n    <li>Английский — B1</li>\n  </ul>\n  <table>\n    <caption>Обучение</caption>\n    <thead>\n      <tr><th scope=\"col\">Год</th><th scope=\"col\">Курс</th></tr>\n    </thead>\n    <tbody>\n      <tr><td>2025</td><td>Основы программирования</td></tr>\n      <tr><td>2026</td><td>HTML для начинающих</td></tr>\n    </tbody>\n  </table>\n</section>",
    "method": "Навыки — однородный перечень без порядка, поэтому ul. Обучение — табличные данные (год и курс), поэтому таблица; caption подписывает её, а th со scope=\"col\" объявляют заголовки столбцов для программ чтения с экрана.",
    "tests": [
     {
      "check": "doc.querySelector('section#skills h2') !== null && doc.querySelectorAll('section#skills ul.skills > li').length >= 4",
      "label": "В section#skills есть h2 и ul.skills минимум из 4 пунктов"
     },
     {
      "check": "doc.querySelector('section#skills table caption')?.textContent.trim() === 'Обучение' && [...doc.querySelectorAll('section#skills table th')].filter(th => th.getAttribute('scope') === 'col').map(th => th.textContent.trim()).join('|') === 'Год|Курс'",
      "label": "Таблица с caption «Обучение» и двумя th со scope=\"col\""
     },
     {
      "check": "[...doc.querySelectorAll('section#skills table tr')].filter(tr => tr.querySelector('td')).length >= 2",
      "label": "Минимум две строки данных с ячейками td"
     }
    ]
   },
   {
    "q": "Шаг 6: раздел «Проекты» с карточками.\n\nЧто должно быть на странице:\n- элемент <section id=\"projects\">, первый заголовок которого — <h2> (прямо внутри section);\n- в разделе не меньше двух карточек <article class=\"project\">;\n- в каждой карточке — заголовок <h3>, абзац-описание <p> и ссылка <a>, у которой href начинается с https://;\n- текст каждой ссылки понятен без контекста: длиннее 5 символов и не «здесь», «тут», «сюда», «ссылка».",
    "lang": "html",
    "solution": "<section id=\"projects\">\n  <h2>Проекты</h2>\n  <article class=\"project\">\n    <h3>Кофейня «Зерно»</h3>\n    <p>Одностраничный сайт кофейни с меню и картой.</p>\n    <a href=\"https://example.com/coffee\">Сайт кофейни «Зерно»</a>\n  </article>\n  <article class=\"project\">\n    <h3>Список дел</h3>\n    <p>Простое приложение для заметок.</p>\n    <a href=\"https://example.com/todo\">Приложение «Список дел»</a>\n  </article>\n</section>",
    "method": "Карточка проекта — самостоятельный блок содержания, поэтому article. Внутри раздела с h2 заголовки карточек — h3, уровни не пропускаются. Текст ссылки читается программами отдельно от окружения, поэтому он должен сам говорить, куда ведёт.",
    "tests": [
     {
      "check": "doc.querySelector('section#projects > h2') !== null && doc.querySelectorAll('section#projects article.project').length >= 2",
      "label": "В section#projects есть h2 и не меньше двух article.project"
     },
     {
      "check": "doc.querySelectorAll('article.project').length >= 2 && [...doc.querySelectorAll('article.project')].every(a => a.querySelector('h3') && a.querySelector('p') && /^https:\\/\\//.test(a.querySelector('a')?.getAttribute('href') || ''))",
      "label": "В каждой карточке есть h3, абзац и ссылка https://"
     },
     {
      "check": "doc.querySelectorAll('article.project a').length >= 2 && [...doc.querySelectorAll('article.project a')].every(a => a.textContent.trim().length > 5 && !/^(здесь|тут|ссылка|нажмите здесь|сюда)$/i.test(a.textContent.trim()))",
      "label": "Тексты ссылок понятные: не «здесь», «тут», «ссылка»"
     }
    ]
   },
   {
    "q": "Шаг 7: раздел «Контакты» с формой обратной связи.\n\nЧто должно быть на странице:\n- внутри <section id=\"contacts\"> — форма <form action=\"/send\" method=\"post\">;\n- обязательное поле имени: <input type=\"text\" id=\"name\" name=\"name\" required>;\n- обязательное поле почты: <input type=\"email\" id=\"email\" name=\"email\" required>;\n- обязательное поле сообщения: <textarea id=\"message\" name=\"message\" required>;\n- у каждого из трёх полей — свой непустой <label> с for, равным id поля;\n- кнопка <button type=\"submit\"> с текстом «Отправить».",
    "lang": "html",
    "solution": "<section id=\"contacts\">\n  <h2>Контакты</h2>\n  <form action=\"/send\" method=\"post\">\n    <label for=\"name\">Имя</label>\n    <input type=\"text\" id=\"name\" name=\"name\" required autocomplete=\"name\">\n\n    <label for=\"email\">Email</label>\n    <input type=\"email\" id=\"email\" name=\"email\" required autocomplete=\"email\">\n\n    <label for=\"message\">Сообщение</label>\n    <textarea id=\"message\" name=\"message\" rows=\"5\" required></textarea>\n\n    <button type=\"submit\">Отправить</button>\n  </form>\n</section>",
    "method": "Форма меняет данные на сервере (отправляет сообщение), поэтому method=\"post\". name нужен, чтобы значение поля попало в отправленные данные, label for=\"...\" связывает подпись с полем по id, required не даёт отправить пустое поле. Для длинного текста используется textarea.",
    "tests": [
     {
      "check": "(f => f !== null && f.getAttribute('action') === '/send' && (f.getAttribute('method') || '').toLowerCase() === 'post')(doc.querySelector('section#contacts form'))",
      "label": "Форма в section#contacts с action=\"/send\" и method=\"post\""
     },
     {
      "check": "(f => f && f.querySelector('input#name[type=\"text\"][name=\"name\"][required]') && f.querySelector('input#email[type=\"email\"][name=\"email\"][required]') && f.querySelector('textarea#message[name=\"message\"][required]'))(doc.querySelector('form')) ? true : false",
      "label": "Поля name (text), email (email) и textarea message: с name и required"
     },
     {
      "check": "['name', 'email', 'message'].every(id => doc.querySelector('label[for=\"' + id + '\"]')?.textContent.trim().length > 0) && doc.querySelector('form button[type=\"submit\"]')?.textContent.trim() === 'Отправить'",
      "label": "У каждого поля есть label, кнопка «Отправить»"
     }
    ]
   },
   {
    "q": "Шаг 8: подвал и ссылка «Наверх». Дополните стартовый код.\n\nЧто должно быть на странице:\n- у <header> атрибут id=\"top\";\n- после <main> — элемент <footer>;\n- в подвале абзац <p> со знаком ©, годом и именем;\n- в подвале ссылка <a href=\"#top\"> с текстом «Наверх»;\n- в подвале ссылка на почту (href начинается с mailto:).",
    "lang": "html",
    "starter": "<header>\n  <h1>Анна Смирнова</h1>\n</header>\n<main>\n  <p>Содержимое страницы.</p>\n</main>\n",
    "solution": "<header id=\"top\">\n  <h1>Анна Смирнова</h1>\n</header>\n<main>\n  <p>Содержимое страницы.</p>\n</main>\n<footer>\n  <p>© 2026 Анна Смирнова · <a href=\"mailto:anna@example.com\">anna@example.com</a></p>\n  <p><a href=\"#top\">Наверх</a></p>\n</footer>",
    "method": "Якорная ссылка #top прокручивает к элементу с id=\"top\", поэтому id нужно дать шапке. footer — подвал страницы, стоит после main на том же уровне. Ссылка mailto: открывает почтовую программу с уже заполненным адресом получателя.",
    "tests": [
     {
      "check": "doc.querySelector('header#top') !== null && doc.querySelector('main ~ footer') !== null",
      "label": "У header есть id=\"top\", footer стоит после main"
     },
     {
      "check": "[...doc.querySelectorAll('footer p')].some(p => p.textContent.includes('©')) && [...doc.querySelectorAll('footer a')].some(a => a.getAttribute('href') === '#top' && a.textContent.trim() === 'Наверх')",
      "label": "В footer есть абзац со знаком © и ссылка «Наверх» на #top"
     },
     {
      "check": "doc.querySelector('footer a[href^=\"mailto:\"]') !== null",
      "label": "В footer есть ссылка mailto:"
     }
    ]
   },
   {
    "q": "Шаг 9: оформление. Добавьте в <head> страницы из стартового кода элемент <style> и напишите правила. HTML-разметку не меняйте, атрибут style не используйте.\n\nЧто должно быть на странице:\n- body: margin: 0 и font-family: Arial, sans-serif;\n- .site-header: фон #2b3a55 (background-color) и белый текст (color: white);\n- .menu: без маркеров (list-style: none); ссылки внутри .menu — белые и без подчёркивания;\n- main: max-width: 800px и центрирование margin: 0 auto;\n- .avatar: border-radius: 50% (круглая фотография).",
    "lang": "html",
    "starter": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Анна Смирнова</title>\n</head>\n<body>\n  <header class=\"site-header\">\n    <h1>Анна Смирнова</h1>\n    <nav>\n      <ul class=\"menu\">\n        <li><a href=\"#about\">Обо мне</a></li>\n        <li><a href=\"#contacts\">Контакты</a></li>\n      </ul>\n    </nav>\n  </header>\n  <main>\n    <section id=\"about\">\n      <h2>Обо мне</h2>\n      <img src=\"images/photo.jpg\" alt=\"Анна на фоне книжной полки\" width=\"200\" height=\"200\" class=\"avatar\">\n      <p>Изучаю веб-разработку.</p>\n    </section>\n    <section id=\"contacts\">\n      <h2>Контакты</h2>\n      <p>anna@example.com</p>\n    </section>\n  </main>\n</body>\n</html>\n",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Анна Смирнова</title>\n  <style>\n    body {\n      margin: 0;\n      font-family: Arial, sans-serif;\n    }\n    .site-header {\n      background-color: #2b3a55;\n      color: white;\n    }\n    .menu {\n      list-style: none;\n    }\n    .menu a {\n      color: white;\n      text-decoration: none;\n    }\n    main {\n      max-width: 800px;\n      margin: 0 auto;\n    }\n    .avatar {\n      border-radius: 50%;\n    }\n  </style>\n</head>\n<body>\n  <header class=\"site-header\">\n    <h1>Анна Смирнова</h1>\n    <nav>\n      <ul class=\"menu\">\n        <li><a href=\"#about\">Обо мне</a></li>\n        <li><a href=\"#contacts\">Контакты</a></li>\n      </ul>\n    </nav>\n  </header>\n  <main>\n    <section id=\"about\">\n      <h2>Обо мне</h2>\n      <img src=\"images/photo.jpg\" alt=\"Анна на фоне книжной полки\" width=\"200\" height=\"200\" class=\"avatar\">\n      <p>Изучаю веб-разработку.</p>\n    </section>\n    <section id=\"contacts\">\n      <h2>Контакты</h2>\n      <p>anna@example.com</p>\n    </section>\n  </main>\n</body>\n</html>",
    "method": "Стили пишутся от общего к частному: сначала body (шрифт наследуется всеми потомками), потом шапка, меню и содержимое. Ссылки не наследуют цвет шапки, поэтому для .menu a цвет задаётся отдельно. В песочнице проверки ширина окна 800px, поэтому проверяется вычисленная максимальная ширина main и равенство левого и правого отступов.",
    "tests": [
     {
      "check": "doc.querySelector('head style') !== null && doc.querySelector('[style]') === null && doc.defaultView.getComputedStyle(doc.body).marginTop === '0px' && doc.defaultView.getComputedStyle(doc.body).fontFamily.includes('Arial')",
      "label": "body: margin 0 и шрифт Arial; есть style в head, атрибуты style не используются"
     },
     {
      "check": "(s => s.backgroundColor === 'rgb(43, 58, 85)' && s.color === 'rgb(255, 255, 255)')(doc.defaultView.getComputedStyle(doc.querySelector('.site-header') || doc.createElement('i'))) && doc.defaultView.getComputedStyle(doc.querySelector('.menu') || doc.createElement('i')).listStyleType === 'none' && [...doc.querySelectorAll('.menu a')].every(a => doc.defaultView.getComputedStyle(a).color === 'rgb(255, 255, 255)' && doc.defaultView.getComputedStyle(a).textDecorationLine === 'none')",
      "label": "Шапка: фон #2b3a55 и белый текст; меню без маркеров, ссылки белые без подчёркивания"
     },
     {
      "check": "(s => s.maxWidth === '800px' && s.marginLeft === s.marginRight && /margin\\s*:\\s*0\\s+auto/.test(doc.querySelector('style').textContent))(doc.defaultView.getComputedStyle(doc.querySelector('main') || doc.createElement('i'))) && doc.defaultView.getComputedStyle(doc.querySelector('.avatar') || doc.createElement('i')).borderTopLeftRadius === '50%'",
      "label": "main: max-width 800px, margin auto по бокам; .avatar скруглён на 50%"
     }
    ]
   },
   {
    "q": "Шаг 10: аудит доступности. В стартовом коде собраны типичные ошибки. Исправьте их все, сохранив содержание страницы.\n\nЧто должно быть на странице:\n- содержание сохранено: один <h1>, два <section> в <main>, фото <img>, поле <textarea> и поле <input type=\"email\">;\n- у каждой картинки есть атрибут alt;\n- у каждого поля input и textarea есть id и <label> с for, равным этому id;\n- нет ссылок с текстом «здесь», «тут», «сюда» или «ссылка»;\n- заголовки не перескакивают уровни (h4 после h1 замените на h2); на странице минимум три заголовка h1/h2;\n- все id уникальны (второй раздел переименуйте, например, в id=\"contacts\");\n- нет атрибутов style и тегов <center> и <font>.",
    "lang": "html",
    "starter": "<header>\n  <center><h1 style=\"color: navy\">Тимур Алиев</h1></center>\n</header>\n<main>\n  <section id=\"about\">\n    <h2>Обо мне</h2>\n    <img src=\"images/timur.jpg\" width=\"200\" height=\"200\">\n    <p>Мои проекты смотрите <a href=\"https://example.com/timur\">здесь</a>.</p>\n  </section>\n  <section id=\"about\">\n    <h4>Написать мне</h4>\n    <form action=\"/send\" method=\"post\">\n      <label for=\"msg\">Сообщение</label>\n      <textarea id=\"msg\" name=\"msg\"></textarea>\n      <input type=\"email\" name=\"email\" placeholder=\"Ваш email\">\n      <button type=\"submit\">Отправить</button>\n    </form>\n  </section>\n</main>\n",
    "solution": "<style>\n  h1 {\n    color: navy;\n    text-align: center;\n  }\n</style>\n<header>\n  <h1>Тимур Алиев</h1>\n</header>\n<main>\n  <section id=\"about\">\n    <h2>Обо мне</h2>\n    <img src=\"images/timur.jpg\" alt=\"Тимур за ноутбуком в коворкинге\" width=\"200\" height=\"200\">\n    <p>Смотрите <a href=\"https://example.com/timur\">мои проекты на сайте-портфолио</a>.</p>\n  </section>\n  <section id=\"contacts\">\n    <h2>Написать мне</h2>\n    <form action=\"/send\" method=\"post\">\n      <label for=\"msg\">Сообщение</label>\n      <textarea id=\"msg\" name=\"msg\"></textarea>\n      <label for=\"email\">Email</label>\n      <input type=\"email\" id=\"email\" name=\"email\" placeholder=\"ivan@example.com\">\n      <button type=\"submit\">Отправить</button>\n    </form>\n  </section>\n</main>",
    "method": "Оформление переносим в CSS: центрирование заголовка — text-align: center вместо тега center, цвет — правило для h1 вместо атрибута style. Фото получает описательный alt. Полю email нужен id, чтобы связать с ним label; placeholder подписью не считается. Второй раздел получает свой уникальный id и заголовок h2 — после h1 идёт h2, а не h4. Текст ссылки переписан так, чтобы было понятно, куда она ведёт.",
    "tests": [
     {
      "check": "doc.querySelectorAll('h1').length === 1 && doc.querySelectorAll('main section').length === 2 && doc.querySelector('img') !== null && doc.querySelector('textarea') !== null && doc.querySelector('input[type=\"email\"]') !== null",
      "label": "Содержание сохранено: h1, два раздела, фото, textarea и поле email"
     },
     {
      "check": "doc.querySelector('img') !== null && doc.querySelector('input') !== null && [...doc.querySelectorAll('img')].every(i => i.hasAttribute('alt')) && [...doc.querySelectorAll('input:not([type=\"hidden\"]), textarea, select')].every(f => f.id && doc.querySelector('label[for=\"' + f.id + '\"]')) && [...doc.querySelectorAll('a')].every(a => !/^(здесь|тут|сюда|ссылка)$/i.test(a.textContent.trim()))",
      "label": "У всех img есть alt, у всех полей есть связанный label, тексты ссылок понятные"
     },
     {
      "check": "doc.querySelectorAll('h1, h2').length >= 3 && (hs => hs.every((h, k) => k === 0 || +h.tagName[1] <= +hs[k - 1].tagName[1] + 1))([...doc.querySelectorAll('h1, h2, h3, h4, h5, h6')]) && (ids => new Set(ids).size === ids.length)([...doc.querySelectorAll('[id]')].map(e => e.id)) && doc.querySelector('[style], center, font') === null",
      "label": "Уровни заголовков не перескакивают, id уникальны, нет style, center и font"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Сколько заголовков h1 рекомендуется иметь на личной странице?",
    "o": [
     "Ни одного — достаточно title",
     "Один — главный заголовок страницы, например имя владельца",
     "По одному в каждом разделе",
     "Столько, сколько нужно крупных надписей"
    ],
    "a": 1,
    "e": "h1 — главный заголовок страницы. Разделы получают h2, их подразделы — h3. Размер шрифта меняют в CSS, а не уровнем заголовка."
   },
   {
    "q": "Ссылка меню <a href=\"#skills\">Навыки</a> ничего не делает при нажатии. Что скорее всего не так?",
    "o": [
     "У ссылки нет атрибута target",
     "Якорные ссылки работают только внутри nav",
     "На странице нет элемента с id=\"skills\"",
     "Нужно писать href=\"skills\" без решётки"
    ],
    "a": 2,
    "e": "Якорная ссылка прокручивает к элементу с таким id. Если id нет или он написан с ошибкой, переход не сработает."
   },
   {
    "q": "Какой элемент лучше всего подходит для карточки отдельного проекта в портфолио?",
    "o": [
     "div с классом card — семантика не важна",
     "article — самостоятельный блок содержания",
     "aside — это дополнительная информация",
     "nav — карточка ведёт на проект"
    ],
    "a": 1,
    "e": "article — законченный самостоятельный фрагмент, который имеет смысл и отдельно от страницы. Карточка проекта именно такая."
   },
   {
    "q": "Какой alt лучше для фотографии владельца страницы?",
    "o": [
     "alt=\"фото\"",
     "alt=\"IMG_2041.jpg\"",
     "alt не нужен, это же просто фото",
     "alt=\"Анна улыбается на фоне книжной полки\""
    ],
    "a": 3,
    "e": "alt должен передавать содержание изображения тому, кто его не видит. Слова «фото» и имя файла ничего не сообщают."
   },
   {
    "q": "Почему поле формы без атрибута name — ошибка?",
    "o": [
     "Его значение не будет отправлено на сервер",
     "Браузер не покажет такое поле",
     "Поле нельзя будет связать с label",
     "Поле станет обязательным"
    ],
    "a": 0,
    "e": "Браузер отправляет только поля с атрибутом name — именно он становится ключом в паре имя=значение. Связь с label идёт через id."
   },
   {
    "q": "Как правильно назвать файл с фотографией для сайта?",
    "o": [
     "Моё Фото 1.JPG",
     "photo 1.jpg",
     "photo-1.jpg",
     "images\\photo-1.jpg"
    ],
    "a": 2,
    "e": "Имена пишут латиницей, строчными буквами, без пробелов. В путях используют прямую косую черту /, а не обратную."
   },
   {
    "q": "Нужно поставить пункты меню в строку и убрать маркеры. Как это сделать правильно?",
    "o": [
     "Отказаться от списка и записать ссылки подряд через пробел",
     "Использовать тег center и таблицу",
     "Оставить ul в nav, а в CSS задать list-style: none и display: inline-block для li",
     "Заменить ul на несколько h3"
    ],
    "a": 2,
    "e": "Меню остаётся списком ссылок по смыслу, а внешний вид меняется стилями: list-style убирает маркеры, inline-block ставит пункты в строку."
   },
   {
    "q": "Что показывает валидатор W3C?",
    "o": [
     "Скорость загрузки сайта",
     "Ошибки разметки: незакрытые теги, неверные атрибуты, повторяющиеся id",
     "Позицию сайта в поисковой выдаче",
     "Орфографические ошибки в тексте"
    ],
    "a": 1,
    "e": "Валидатор проверяет соответствие HTML стандарту. Скорость, доступность и SEO удобно оценивать вкладкой Lighthouse в инструментах разработчика."
   },
   {
    "q": "Какие сведения НЕ стоит публиковать на личной странице?",
    "o": [
     "Список навыков",
     "Ссылки на свои проекты",
     "Рабочий email для связи",
     "Домашний адрес и паспортные данные"
    ],
    "a": 3,
    "e": "Страница общедоступна. Для связи достаточно почты или формы, а адрес и документы могут использовать мошенники."
   },
   {
    "q": "Как простым способом проверить, что разметка страницы сделана правильно, независимо от оформления?",
    "o": [
     "Посмотреть страницу только на большом мониторе",
     "Удалить все заголовки",
     "Добавить побольше атрибутов style",
     "Отключить CSS: страница должна остаться понятной и логичной"
    ],
    "a": 3,
    "e": "Без стилей видна чистая структура: порядок заголовков, списки, подписи. Если без CSS всё понятно, HTML написан хорошо."
   }
  ]
 }
]);
