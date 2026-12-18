addLessons("javascript", [
 {
  "id": "js-11",
  "body": "\n## Зачем нужны модули\nПока программа помещается в один файл на сотню строк, всё просто. Но настоящие проекты — это тысячи строк: работа с API, интерфейс, вспомогательные функции, настройки. Если держать всё в одном файле, его невозможно читать, а если разбить на несколько обычных скриптов `<script src=\"...\">`, появляются старые проблемы:\n\n- все переменные попадают в **общую глобальную область** — два файла с функцией `format` перезапишут друг друга;\n- важен **порядок подключения** скриптов: если `app.js` подключён раньше `utils.js`, нужные функции ещё не существуют;\n- непонятно, **кто от кого зависит**: глядя на файл, нельзя сказать, откуда взялась функция `formatPrice`.\n\n**Модуль** — это файл со своей собственной областью видимости, который явно объявляет, что он отдаёт наружу (**export**), и явно указывает, что берёт из других файлов (**import**). Всё, что не экспортировано, остаётся внутри модуля и снаружи не видно. В JavaScript с 2015 года есть встроенная система модулей — **ES-модули** (ECMAScript modules, ESM). Они работают и в браузере, и в Node.js.\n\n```javascript\n// файл math.js\nconst SECRET = 42;              // не экспортирован — снаружи не виден\nexport function sum(a, b) {\n  return a + b;\n}\nexport const PI = 3.14159;\n\n// файл main.js\nimport { sum, PI } from './math.js';\nconsole.log(sum(2, 3));   // 5\nconsole.log(PI);          // 3.14159\nconsole.log(typeof SECRET); // undefined — переменная живёт только внутри math.js\n```\n\n## Именованный экспорт\nСлово `export` перед объявлением делает его доступным для других модулей. Экспортировать можно переменные (`const`, `let`), функции и классы. У каждого такого экспорта есть **имя**, поэтому он называется **именованным** (named export). В одном модуле может быть сколько угодно именованных экспортов.\n\n```javascript\n// strings.js\nexport const DEFAULT_LANG = 'ru';\n\nexport function capitalize(s) {\n  return s[0].toUpperCase() + s.slice(1);\n}\n\nexport function repeat(s, n) {\n  return s.repeat(n);\n}\n```\n\nМожно сначала всё объявить, а экспортировать одним списком в конце файла — так сразу видно «публичный интерфейс» модуля:\n\n```javascript\n// strings.js\nconst DEFAULT_LANG = 'ru';\nfunction capitalize(s) { return s[0].toUpperCase() + s.slice(1); }\nfunction repeat(s, n) { return s.repeat(n); }\nfunction helper() { /* внутренняя функция, не экспортируется */ }\n\nexport { DEFAULT_LANG, capitalize, repeat };\n```\n\n### Переименование при экспорте\nВ списке экспорта можно дать значению другое внешнее имя с помощью `as`:\n\n```javascript\nfunction internalFormat(n) { return n.toFixed(2); }\nexport { internalFormat as format };   // снаружи функция называется format\n```\n\n## Импорт именованных значений\nИмпортируемые имена перечисляются в фигурных скобках и должны **точно совпадать** с экспортированными (с учётом регистра). Порядок перечисления не важен, брать можно только нужное.\n\n```javascript\nimport { capitalize, repeat } from './strings.js';\n\nconsole.log(capitalize('мир')); // Мир\nconsole.log(repeat('ха', 3));   // хахаха\n```\n\nЕсли имя конфликтует с вашим собственным или кажется неудачным, его переименовывают при импорте:\n\n```javascript\nimport { capitalize as cap } from './strings.js';\nconsole.log(cap('москва')); // Москва\n// capitalize здесь не определена — доступно только имя cap\n```\n\n### Импорт всего модуля как объекта (namespace)\nЗапись `import * as name` собирает **все** именованные экспорты модуля в один объект — его называют объектом пространства имён (namespace object):\n\n```javascript\nimport * as str from './strings.js';\n\nconsole.log(str.capitalize('кот'));  // Кот\nconsole.log(str.DEFAULT_LANG);       // ru\nconsole.log(Object.keys(str));       // [ 'DEFAULT_LANG', 'capitalize', 'repeat' ]\n```\n\nЭто удобно, когда из модуля нужно много функций и хочется видеть, откуда каждая взялась: `str.capitalize` читается понятнее, чем просто `capitalize`. Объект namespace **только для чтения**: присвоить `str.capitalize = ...` нельзя.\n\n## Экспорт по умолчанию (default)\nЧасто модуль отдаёт наружу **одну главную вещь**: класс, функцию, объект настроек. Для этого есть **экспорт по умолчанию** — `export default`. В модуле он может быть **только один**.\n\n```javascript\n// logger.js\nexport default function log(message) {\n  console.log('[LOG] ' + message);\n}\n\n// main.js\nimport log from './logger.js';      // без фигурных скобок!\nlog('старт');                       // [LOG] старт\n```\n\nПри импорте default-значения фигурные скобки **не ставятся**, а имя выбирает тот, кто импортирует, — оно может быть любым:\n\n```javascript\nimport writeLog from './logger.js';   // то же самое значение под другим именем\nwriteLog('работает');                 // [LOG] работает\n```\n\nПосле `export default` может стоять любое выражение — в том числе безымянная функция, объект или число:\n\n```javascript\n// config.js\nexport default {\n  apiUrl: 'https://example.com/api',\n  timeout: 5000,\n};\n```\n\n### Default и именованные экспорты вместе\nМодуль может иметь и default, и именованные экспорты. При импорте default идёт первым, без скобок, а именованные — в скобках:\n\n```javascript\n// user.js\nexport default function createUser(name) { return { name }; }\nexport function validateEmail(email) { return email.includes('@'); }\n\n// main.js\nimport createUser, { validateEmail } from './user.js';\n```\n\n> Многие команды предпочитают только именованные экспорты: имена одинаковы во всём проекте, редактор лучше подсказывает автоимпорт, а опечатка сразу даёт ошибку.\n\n## Подключение модулей в браузере\nЧтобы браузер понял, что файл — модуль, тег script помечают атрибутом `type=\"module\"`:\n\n```html\n<script type=\"module\" src=\"main.js\"></script>\n```\n\nДостаточно подключить только **входной** файл (точку входа). Все остальные модули браузер найдёт и загрузит сам, следуя по инструкциям `import`. Порядок подключения больше не нужно продумывать вручную.\n\n### Пути к модулям\nСтрока после `from` называется **спецификатором** модуля. В браузере он должен быть:\n\n- относительным путём, начинающимся с `./` или `../`: `'./utils.js'`, `'../lib/api.js'`;\n- абсолютным путём от корня сайта: `'/js/utils.js'`;\n- полным URL: `'https://cdn.example.com/lib.js'`.\n\nОтносительный путь считается **от файла, в котором написан import**, а не от HTML-страницы. Например, если в `src/app/main.js` написано `import ... from '../lib/api.js'`, будет загружен `src/lib/api.js`: `..` поднимает на уровень выше (из `app` в `src`), затем спускаемся в `lib`.\n\nРасширение `.js` в браузере писать **обязательно**: `'./utils'` без расширения не найдётся. «Голые» имена вроде `'lodash'` браузер сам не понимает — их используют в Node.js и в сборщиках (Vite, webpack), которые знают, где искать пакеты.\n\n### Модули не работают с file://\nЕсли открыть HTML двойным щелчком (адрес начинается с `file://`), модули не загрузятся: браузер заблокирует их по правилам безопасности (CORS). Нужен локальный веб-сервер. Самые простые варианты:\n\n```bash\nnpx serve .\n# или\npython -m http.server 8000\n```\n\nПосле этого откройте `http://localhost:8000` — и модули заработают.\n\n## Особенности модулей\nМодули отличаются от обычных скриптов не только импортом и экспортом.\n\n### Своя область видимости\nПеременные верхнего уровня модуля **не становятся глобальными**. `const count = 0` в одном модуле никак не связана с `count` в другом. Если что-то действительно нужно сделать глобальным, это делают явно через `window` (или `globalThis`), но обычно лучше экспортировать.\n\n### Строгий режим\nКод модуля всегда выполняется в **строгом режиме** (`'use strict'` включён автоматически). Например, присваивание необъявленной переменной вызывает ошибку, а `this` на верхнем уровне равен `undefined`, а не `window`.\n\n```javascript\n// внутри модуля\ncounter = 5;          // ReferenceError: counter is not defined\nconsole.log(this);    // undefined\n```\n\n### Модуль выполняется один раз\nСколько бы файлов ни импортировали один и тот же модуль, его код выполнится **ровно один раз** — при первом импорте. Все импортирующие получают **один и тот же** экземпляр. Поэтому модуль удобно использовать для общего состояния:\n\n```javascript\n// store.js\nconsole.log('store загружен');   // выведется один раз\nexport const cart = [];\n\n// a.js\nimport { cart } from './store.js';\ncart.push('чай');\n\n// b.js\nimport { cart } from './store.js';\nconsole.log(cart);   // [ 'чай' ] — тот же самый массив\n```\n\n### Живые привязки (live bindings)\nИмпорт — это не копия значения, а **живая ссылка** на переменную модуля. Если модуль меняет экспортированную `let`-переменную, импортирующие увидят новое значение. Но **изменять** импорт снаружи нельзя — импорты доступны только для чтения.\n\n```javascript\n// counter.js\nexport let count = 0;\nexport function increment() { count++; }\n\n// main.js\nimport { count, increment } from './counter.js';\nconsole.log(count);  // 0\nincrement();\nconsole.log(count);  // 1 — значение обновилось\ncount = 10;          // TypeError: Assignment to constant variable.\n```\n\n### Отложенное выполнение\nСкрипты `type=\"module\"` ведут себя как скрипты с атрибутом `defer`: загружаются параллельно с разбором страницы и выполняются **после** того, как HTML полностью разобран. Поэтому в модуле можно сразу искать элементы через `document.querySelector`, не дожидаясь DOMContentLoaded.\n\n### import поднимается и статичен\nИнструкции `import` обрабатываются **до** выполнения кода модуля, независимо от того, где они написаны (обычно — в начале файла). Они должны стоять на верхнем уровне: внутри `if` или функции `import` писать нельзя, а путь должен быть обычной строкой, а не выражением. Благодаря этому инструменты заранее видят все зависимости и могут выбросить неиспользуемый код (tree shaking).\n\n```javascript\nif (debug) {\n  import { log } from './log.js';   // SyntaxError\n}\n```\n\n### Await на верхнем уровне\nВ модулях можно писать `await` прямо на верхнем уровне, вне async-функции. Модули, импортирующие такой файл, подождут его завершения.\n\n```javascript\n// data.js\nconst response = await fetch('/data.json');\nexport const data = await response.json();\n```\n\n### import.meta\nВнутри модуля доступен объект `import.meta` с информацией о текущем модуле. Самое полезное свойство — `import.meta.url`, полный адрес файла модуля:\n\n```javascript\nconsole.log(import.meta.url); // http://localhost:8000/js/main.js\n```\n\n## Реэкспорт\nВ больших проектах часто делают «модуль-витрину» — файл `index.js`, который собирает экспорты нескольких модулей в одном месте. Для этого используют **реэкспорт** — `export ... from`:\n\n```javascript\n// utils/index.js\nexport { capitalize, repeat } from './strings.js';\nexport { sum as add } from './math.js';\nexport * from './dates.js';               // все именованные экспорты dates.js\nexport { default as Logger } from './logger.js';\n```\n\nТеперь вместо трёх импортов достаточно одного:\n\n```javascript\nimport { capitalize, add, Logger } from './utils/index.js';\n```\n\nЗаметьте: реэкспортированные имена **не становятся** переменными в самом `index.js` — он их просто пропускает дальше. `export *` не пересылает default-экспорт, его нужно указывать отдельно.\n\n## Импорт ради побочного эффекта\nИногда модуль ничего не экспортирует, а просто что-то делает при загрузке: регистрирует обработчики, подключает полифилы, настраивает библиотеку. Такой модуль импортируют без имён:\n\n```javascript\nimport './polyfills.js';   // просто выполнить код модуля\n```\n\n## Динамический импорт: import()\nОбычный `import` загружает всё сразу при старте. Но иногда модуль нужен не всегда: тяжёлый редактор графиков, который открывают раз в неделю, или перевод интерфейса на выбранный язык. Для этого есть **функция** `import(путь)`. Она:\n\n- работает в любом месте кода — внутри `if`, функций и обработчиков событий;\n- принимает путь, вычисленный во время выполнения;\n- возвращает **Promise**, который выполняется объектом модуля (namespace).\n\n```javascript\nbutton.addEventListener('click', async () => {\n  const module = await import('./chart.js');\n  module.drawChart(data);           // именованный экспорт\n});\n\nconst lang = 'en';\nconst { default: messages } = await import(`./i18n/${lang}.js`);\nconsole.log(messages.hello);        // default-экспорт лежит в свойстве default\n```\n\nДинамический импорт работает и в обычных (не модульных) скриптах. Сборщики автоматически выносят такие модули в отдельные файлы — это называется **разделением кода** (code splitting) и ускоряет первую загрузку страницы.\n\n## Как модули жили раньше\nВстроенные модули появились не сразу, и в чужом коде вы встретите старые подходы.\n\n**Шаблон «модуль» на IIFE.** Функция, которая вызывается сразу после объявления, создаёт собственную область видимости. Наружу возвращается объект только с нужными методами, а остальное прячется в замыкании:\n\n```javascript\nconst counter = (function () {\n  let value = 0;                 // приватная переменная\n  return {\n    inc() { value++; return value; },\n    get() { return value; },\n  };\n})();\n\nconsole.log(counter.inc());  // 1\nconsole.log(counter.inc());  // 2\nconsole.log(counter.value);  // undefined — снаружи не добраться\n```\n\n**CommonJS** — система модулей Node.js, появившаяся задолго до ES-модулей. Вместо `import` используется функция `require`, вместо `export` — объект `module.exports`:\n\n```javascript\n// math.cjs\nfunction sum(a, b) { return a + b; }\nmodule.exports = { sum };\n\n// main.cjs\nconst { sum } = require('./math.cjs');\nconsole.log(sum(1, 2)); // 3\n```\n\nГлавные отличия: `require` — обычная функция, её можно вызвать где угодно и с вычисленным путём; модули грузятся синхронно; импортируется копия значения, а не живая привязка. В современном коде, и в браузере, и в Node.js, лучше использовать ES-модули. Подробнее о модулях в Node.js — в уроке про Node.js.\n\n## Как организовать проект на модулях\nХорошее правило: **один модуль — одна ответственность**. Пример структуры небольшого приложения «Список задач»:\n\n```text\nindex.html\njs/\n  main.js        ← точка входа: связывает всё вместе\n  api.js         ← запросы к серверу (fetch)\n  storage.js     ← работа с localStorage\n  render.js      ← отрисовка списка в DOM\n  utils/\n    format.js    ← форматирование дат и текста\n```\n\n```javascript\n// js/main.js\nimport { loadTasks } from './api.js';\nimport { renderList } from './render.js';\nimport { formatDate } from './utils/format.js';\n\nconst tasks = await loadTasks();\nrenderList(tasks, formatDate);\n```\n\nСоветы:\n\n- держите модули небольшими и с понятными именами;\n- экспортируйте только то, что действительно нужно снаружи;\n- избегайте **циклических зависимостей** (a.js импортирует b.js, а b.js — a.js): они работают, но легко приводят к обращению к ещё не инициализированной переменной;\n- не смешивайте в одном модуле логику и работу с DOM — логику тогда легко проверять отдельно.\n\n## Типичные ошибки\n- **Забыли type=\"module\".** Браузер выдаёт `SyntaxError: Cannot use import statement outside a module`.\n- **Открыли страницу через file://.** Ошибка CORS в консоли — запустите локальный сервер.\n- **Нет расширения или ./ в пути.** `import { a } from 'utils.js'` или `from './utils'` в браузере не сработает, нужно `'./utils.js'`.\n- **Перепутали скобки.** `import { log } from './logger.js'`, когда в модуле только `export default`, даст ошибку «does not provide an export named log». И наоборот: `import sum from './math.js'` при именованном экспорте `sum` не сработает.\n- **Опечатка в имени.** Имена импорта чувствительны к регистру: `import { Sum }` не найдёт `export function sum`.\n- **Попытка изменить импорт.** Импортированные привязки доступны только для чтения; менять значение нужно функцией самого модуля.\n- **Два default-экспорта в одном файле.** Это синтаксическая ошибка: default может быть только один.\n\n## Итоги\n- Модуль — файл со своей областью видимости; наружу видно только экспортированное.\n- `export` перед объявлением или списком `export { a, b }` — именованные экспорты; `export default` — один главный экспорт.\n- `import { a, b as c } from './m.js'` — именованный импорт с переименованием; `import x from` — default; `import * as ns from` — всё как объект.\n- В браузере: `<script type=\"module\">`, пути с `./` и расширением `.js`, нужен веб-сервер.\n- Модули работают в строгом режиме, выполняются один раз, откладываются как defer и дают живые привязки.\n- `export ... from` — реэкспорт, `import('./m.js')` — динамическая загрузка по требованию, возвращает Promise.\n",
  "tasks": [
   {
    "q": "Разрешение относительного пути. Браузер вычисляет путь импорта относительно папки файла, в котором написан import. Сегмент «.» означает текущую папку, «..» — подняться на одну папку выше, остальные сегменты — имена папок и файла. Выведите путь файла, который будет загружен.\n\nВходные данные:\nПервая строка — путь текущего модуля, например src/app/main.js (сегменты разделены «/», без «/» в начале).\nВторая строка — путь из import, начинается с ./ или ../ (например ../lib/api.js). «..» никогда не выводит выше первой папки.\n\nВыходные данные:\nОдна строка — итоговый путь файла через «/», без «.» и «..», например src/lib/api.js.",
    "lang": "javascript",
    "starter": "const file = prompt();\nconst spec = prompt();\n// возьмите папку файла и примените к ней сегменты spec\n",
    "solution": "const file = prompt();\nconst spec = prompt();\nconst parts = file.split('/');\nparts.pop(); // убираем имя файла — остаётся папка\nfor (const seg of spec.split('/')) {\n  if (seg === '.' || seg === '') continue;\n  if (seg === '..') parts.pop();\n  else parts.push(seg);\n}\nconsole.log(parts.join('/'));",
    "method": "Относительный путь считается от папки модуля, поэтому сначала отбрасываем имя файла (pop). Затем идём по сегментам спецификатора: «.» пропускаем, «..» удаляет последнюю папку, остальное добавляем. В конце склеиваем части через «/».",
    "tests": [
     {
      "input": "src/app/main.js\n./utils.js",
      "expected": "src/app/utils.js"
     },
     {
      "input": "src/app/main.js\n../lib/api.js",
      "expected": "src/lib/api.js"
     },
     {
      "input": "js/pages/admin/panel.js\n../../shared/./ui/button.js",
      "expected": "js/shared/ui/button.js"
     }
    ]
   },
   {
    "q": "Модуль-счётчик на IIFE. Создайте объект counter с помощью функции, вызванной сразу после объявления (как в разделе «Как модули жили раньше»). Внутри — приватная переменная value (сначала 0) и методы inc() (+1), dec() (−1, но значение не опускается ниже 0), reset() (обнулить) и get() (вернуть значение). Выполните команды из ввода.\n\nВходные данные:\nОт 1 до 20 строк до конца ввода (читайте prompt(), пока он не вернёт null). Каждая строка — одна команда: inc, dec, reset или get.\n\nВыходные данные:\nНа каждую команду get — строка с текущим значением счётчика.\nПоследняя строка — «снаружи: » + counter.value. Так как value спрятана внутри функции, должно получиться «снаружи: undefined».",
    "lang": "javascript",
    "solution": "const counter = (function () {\n  let value = 0;\n  return {\n    inc() { value++; },\n    dec() { if (value > 0) value--; },\n    reset() { value = 0; },\n    get() { return value; },\n  };\n})();\n\nlet cmd;\nwhile ((cmd = prompt()) !== null) {\n  if (cmd === 'inc') counter.inc();\n  else if (cmd === 'dec') counter.dec();\n  else if (cmd === 'reset') counter.reset();\n  else if (cmd === 'get') console.log(counter.get());\n}\nconsole.log('снаружи: ' + counter.value);",
    "method": "IIFE создаёт собственную область видимости: переменная value живёт в замыкании, и добраться до неё можно только через возвращённые методы — это и есть «публичный интерфейс» модуля. Свойства value у объекта нет, поэтому counter.value даёт undefined. ES-модули решают ту же задачу проще: всё неэкспортированное приватно.",
    "tests": [
     {
      "input": "inc\ninc\nget\ndec\nget",
      "expected": "2\n1\nснаружи: undefined"
     },
     {
      "input": "dec\nget\ninc\ninc\ninc\nreset\nget",
      "expected": "0\n0\nснаружи: undefined"
     },
     {
      "input": "inc\ninc\ninc\ninc\nget\ndec\ndec\ndec\ndec\ndec\nget",
      "expected": "4\n0\nснаружи: undefined"
     }
    ]
   },
   {
    "q": "Вид импорта. Для каждой строки кода с инструкцией импорта определите её вид.\n\nПравила (проверяйте в этом порядке):\n- в строке есть «import(» — «динамический»;\n- строка начинается с «import '» или «import \"» — «побочный эффект»;\n- начинается с «import * as » — «пространство имён»;\n- начинается с «import {» — «именованный»;\n- в строке есть «, {» (import X, { ... }) — «default и именованный»;\n- иначе — «default».\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — одна инструкция импорта, например import { sum } from './math.js'; после слова import стоит ровно один пробел.\n\nВыходные данные:\nДля каждой строки по порядку — одно из слов: динамический, побочный эффект, пространство имён, именованный, default и именованный, default.",
    "lang": "javascript",
    "solution": "let line;\nwhile ((line = prompt()) !== null) {\n  line = line.trim();\n  if (line === '') continue;\n  let kind;\n  if (line.includes('import(')) kind = 'динамический';\n  else if (line.startsWith(\"import '\") || line.startsWith('import \"')) kind = 'побочный эффект';\n  else if (line.startsWith('import * as ')) kind = 'пространство имён';\n  else if (line.startsWith('import {')) kind = 'именованный';\n  else if (line.includes(', {')) kind = 'default и именованный';\n  else kind = 'default';\n  console.log(kind);\n}",
    "method": "Читаем строки, пока prompt() не вернёт null, и проверяем признаки в правильном порядке. Сначала ищем вызов import( — он может стоять внутри любой строки. Потом смотрим, что идёт сразу после «import »: кавычка — импорт ради побочного эффекта, «* as» — пространство имён, «{» — именованный импорт. Если после имени по умолчанию стоит «, {», это default вместе с именованными. Всё остальное — обычный default-импорт.",
    "tests": [
     {
      "input": "import { sum, PI } from './math.js';\nimport log from './logger.js';\nimport './polyfills.js';",
      "expected": "именованный\ndefault\nпобочный эффект"
     },
     {
      "input": "import * as str from './strings.js';\nconst m = await import('./chart.js');\nimport User, { validateEmail } from './user.js';",
      "expected": "пространство имён\nдинамический\ndefault и именованный"
     },
     {
      "input": "import config from './config.js';\nimport {a as b} from './x.js';\nimport \"./styles.js\";\nimport * as api from '../api/index.js';",
      "expected": "default\nименованный\nпобочный эффект\nпространство имён"
     }
    ]
   },
   {
    "q": "Что экспортирует модуль? Найдите все имена, которые модуль экспортирует, в порядке появления.\n\nПравила (каждая строка, начинающаяся с «export », даёт одно или несколько имён):\n- export default ... — имя «default»;\n- export function ИМЯ(...), export async function ИМЯ(...), export const|let|var ИМЯ = ... — имя ИМЯ;\n- export { a, b as c } — внешние имена из списка: для «b as c» берётся c (пустые элементы после последней запятой пропускайте).\n\nВходные данные:\nИсходный код модуля — от 1 до 10 строк до конца ввода. Удобно взять весь ввод из переменной input и разбить по \"\\n\". Каждая инструкция export занимает одну строку и начинается с начала строки (пробелы по краям возможны).\n\nВыходные данные:\nОдна строка — найденные имена через запятую и пробел (например «sum, PI, default»), а если экспортов нет — «нет экспортов».",
    "lang": "javascript",
    "solution": "const names = [];\nfor (const raw of input.split('\\n')) {\n  const line = raw.trim();\n  if (!line.startsWith('export ')) continue;\n  if (line.startsWith('export default')) {\n    names.push('default');\n  } else if (line.startsWith('export {')) {\n    const inside = line.slice(line.indexOf('{') + 1, line.indexOf('}'));\n    for (const item of inside.split(',')) {\n      const s = item.trim();\n      if (s === '') continue;\n      const parts = s.split(' as ');\n      names.push(parts[parts.length - 1].trim());\n    }\n  } else {\n    let rest = line.slice('export '.length);\n    if (rest.startsWith('async ')) rest = rest.slice('async '.length);\n    // rest: \"function sum(a, b) {\" или \"const PI = 3.14;\"\n    let name = rest.split(' ')[1];\n    if (name.includes('(')) name = name.slice(0, name.indexOf('('));\n    names.push(name);\n  }\n}\nconsole.log(names.length > 0 ? names.join(', ') : 'нет экспортов');",
    "method": "Разбиваем исходный код на строки и смотрим только те, что начинаются с «export ». Для export default сразу записываем «default». Для списка export { ... } берём текст между фигурными скобками, делим по запятым и у элементов вида «b as c» берём последнее слово — внешнее имя. В остальных случаях отрезаем «export » и «async », и второе слово — это имя (у функций отрезаем всё начиная со скобки «(»).",
    "tests": [
     {
      "input": "const SECRET = 42;\nexport function sum(a, b) {\n  return a + b;\n}\nexport const PI = 3.14;\nexport default function calc() {}",
      "expected": "sum, PI, default"
     },
     {
      "input": "function a() {}\nfunction b() {}\nconst c = 1;\nexport { a, b as format, c, };\nexport async function load() {}",
      "expected": "a, format, c, load"
     },
     {
      "input": "// модуль без экспорта\nconst x = 5;\nconsole.log(x);",
      "expected": "нет экспортов"
     }
    ]
   },
   {
    "q": "Реестр модулей с кешем. Модуль выполняется только один раз, сколько бы раз его ни импортировали, а его зависимости выполняются раньше него. В стартовом коде описаны модули и их зависимости: config — нет зависимостей, logger — [config], math — нет, api — [config, logger]. Напишите функцию load(name): если модуль уже выполнен — ничего не делать; если такого модуля нет — вывести ошибку; иначе сначала загрузить его зависимости по порядку, затем вывести «выполнение ИМЯ» и запомнить модуль как выполненный (например, в Set). Вызовите load для каждого имени из ввода.\n\nВходные данные:\nОдна строка — от 1 до 10 имён модулей через один пробел.\n\nВыходные данные:\nСтроки «выполнение <имя>» в порядке выполнения модулей и строки «ошибка: модуль <имя> не найден» для неизвестных имён — в том порядке, в котором это происходит.\nПоследняя строка — «Выполнено модулей: <N>», где N — сколько разных модулей выполнено.",
    "lang": "javascript",
    "starter": "const modules = {\n  config: [],\n  logger: ['config'],\n  math: [],\n  api: ['config', 'logger'],\n};\n",
    "solution": "const modules = {\n  config: [],\n  logger: ['config'],\n  math: [],\n  api: ['config', 'logger'],\n};\nconst cache = new Set();\n\nfunction load(name) {\n  if (cache.has(name)) return;\n  if (!(name in modules)) {\n    console.log('ошибка: модуль ' + name + ' не найден');\n    return;\n  }\n  for (const dep of modules[name]) load(dep);\n  console.log('выполнение ' + name);\n  cache.add(name);\n}\n\nfor (const name of prompt().split(' ')) load(name);\nconsole.log('Выполнено модулей: ' + cache.size);",
    "method": "Set хранит уже выполненные модули — это аналог кеша модулей в браузере и Node.js. Функция рекурсивно загружает зависимости до вывода «выполнение», поэтому config всегда выполняется раньше logger и api. Повторные запросы мгновенно возвращаются из кеша.",
    "tests": [
     {
      "input": "api math api",
      "expected": "выполнение config\nвыполнение logger\nвыполнение api\nвыполнение math\nВыполнено модулей: 4"
     },
     {
      "input": "logger logger config",
      "expected": "выполнение config\nвыполнение logger\nВыполнено модулей: 2"
     },
     {
      "input": "math db config",
      "expected": "выполнение math\nошибка: модуль db не найден\nвыполнение config\nВыполнено модулей: 2"
     }
    ]
   },
   {
    "q": "Порядок загрузки модулей. Каждая строка ввода описывает модуль и то, что он импортирует. Выведите порядок выполнения модулей: каждый модуль идёт после всех своих зависимостей. Обходите модули в порядке строк ввода, а зависимости — в порядке перечисления (поиск в глубину: прежде чем добавить модуль, добавьте все его зависимости). Каждый модуль выводится один раз; модули, которые упомянуты только как зависимости, тоже попадают в ответ. Циклов нет.\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — «имя: зависимость1 зависимость2 ...»: имя модуля, двоеточие, затем имена зависимостей через пробел (зависимостей может не быть, тогда после двоеточия ничего нет).\n\nВыходные данные:\nОдна строка — имена модулей в порядке выполнения через один пробел, например «config api utils render main».",
    "lang": "javascript",
    "solution": "const deps = {};\nconst order = [];\nfor (const line of input.split('\\n')) {\n  if (!line.trim()) continue;\n  const [name, rest] = line.split(':');\n  const key = name.trim();\n  deps[key] = rest.split(' ').filter((s) => s !== '');\n  order.push(key);\n}\n\nconst done = new Set();\nconst result = [];\nfunction visit(name) {\n  if (done.has(name)) return;\n  done.add(name);\n  for (const d of deps[name] || []) visit(d);\n  result.push(name);\n}\nfor (const name of order) visit(name);\nconsole.log(result.join(' '));",
    "method": "Это топологическая сортировка поиском в глубину. Модуль добавляется в результат только после того, как обработаны все его зависимости, — именно так движок выполняет граф модулей начиная с самых «глубоких». Множество done не даёт выполнить модуль дважды. Для модулей без своей строки используем пустой список зависимостей (deps[name] || []).",
    "tests": [
     {
      "input": "main: api render\napi: config\nrender: utils\nutils:\nconfig:",
      "expected": "config api utils render main"
     },
     {
      "input": "app: store ui\nui: store dom\nstore: utils",
      "expected": "utils store dom ui app"
     },
     {
      "input": "single:",
      "expected": "single"
     }
    ]
   },
   {
    "q": "Сводка зависимостей. Найдите в исходном коде все пути модулей и посчитайте, сколько раз встретился каждый.\n\nПуть модуля стоит в кавычках (одинарных или двойных) в трёх местах:\n- после слова from: ... from './a.js' (в том числе export { x } from '...');\n- сразу после «import » в начале строки: import './a.js';\n- внутри динамического импорта: import('./a.js').\nДругие строки (например console.log('import here')) путей не содержат.\n\nВходные данные:\nИсходный код — от 1 до 10 строк до конца ввода (удобно взять весь ввод из переменной input). В одной строке — не больше одного импорта.\n\nВыходные данные:\nДля каждого разного пути, в алфавитном порядке (как сортирует sort()), — строка «<путь>: <количество>», например «./a.js: 2».\nЕсли путей нет — одна строка «импортов нет».",
    "lang": "javascript",
    "solution": "const counts = {};\nfor (const raw of input.split('\\n')) {\n  const line = raw.trim();\n  let rest = null;\n  if (line.includes(' from ')) rest = line.slice(line.lastIndexOf(' from ') + ' from '.length);\n  else if (line.includes('import(')) rest = line.slice(line.indexOf('import(') + 'import('.length);\n  else if (line.startsWith('import ')) rest = line.slice('import '.length);\n  if (rest === null) continue;\n  rest = rest.trim();\n  const quote = rest[0];\n  if (quote !== \"'\" && quote !== '\"') continue;\n  const path = rest.slice(1, rest.indexOf(quote, 1));\n  counts[path] = (counts[path] || 0) + 1;\n}\nconst paths = Object.keys(counts).sort();\nif (paths.length === 0) console.log('импортов нет');\nfor (const p of paths) console.log(p + ': ' + counts[p]);",
    "method": "Идём по строкам. Путь стоит сразу после « from », после «import(» или после «import » в начале строки — отрезаем начало строки до этого места. Первый символ остатка — кавычка (' или \"); путь — это текст до следующей такой же кавычки (indexOf с позиции 1). Количество храним в объекте counts, а ключи сортируем методом sort(): строки сортируются по алфавиту, точка «.» идёт раньше букв.",
    "tests": [
     {
      "input": "import { a } from './a.js';\nimport b from \"./b.js\";\nimport './a.js';\nconst c = await import('./c.js');",
      "expected": "./a.js: 2\n./b.js: 1\n./c.js: 1"
     },
     {
      "input": "import * as api from '../api/index.js';\nexport { x } from '../api/index.js';\nimport { y } from './utils.js';\nconsole.log('import here');",
      "expected": "../api/index.js: 2\n./utils.js: 1"
     },
     {
      "input": "const x = 1;\nconsole.log(x);",
      "expected": "импортов нет"
     }
    ]
   },
   {
    "q": "Калькулятор на модулях (проверяется вручную, в браузере через локальный сервер).\n\nЧто сделать:\n1) index.html подключает только js/main.js с атрибутом type=\"module\" и содержит элемент <pre id=\"out\">.\n2) js/math.js экспортирует именованные функции add, sub, mul, div (div выбрасывает ошибку «Деление на ноль», если делитель 0) и константу VERSION.\n3) js/format.js экспортирует по умолчанию функцию, которая округляет число до двух знаков после точки (toFixed(2)).\n4) В main.js импортируйте math.js как пространство имён (import * as math), format.js — по умолчанию, вычислите несколько выражений, поймайте ошибку деления на ноль и выведите все строки в #out.\n5) Запустите локальный сервер (python -m http.server или npx serve .) и откройте страницу.\n\nРезультат:\nНа странице видны строки вроде «Версия: 1.0», «7 + 5 = 12.00», «10 / 3 = 3.33» и «Ошибка: Деление на ноль»; в консоли браузера нет ошибок.",
    "lang": "javascript",
    "check": false,
    "solution": "// js/math.js\nexport const VERSION = '1.0';\nexport function add(a, b) { return a + b; }\nexport function sub(a, b) { return a - b; }\nexport function mul(a, b) { return a * b; }\nexport function div(a, b) {\n  if (b === 0) throw new Error('Деление на ноль');\n  return a / b;\n}\n\n// js/format.js\nexport default function format(n) {\n  return n.toFixed(2);\n}\n\n// js/main.js\nimport * as math from './math.js';\nimport format from './format.js';\n\nconst out = document.querySelector('#out');\nconst lines = [\n  'Версия: ' + math.VERSION,\n  '7 + 5 = ' + format(math.add(7, 5)),\n  '10 / 3 = ' + format(math.div(10, 3)),\n];\ntry {\n  math.div(1, 0);\n} catch (e) {\n  lines.push('Ошибка: ' + e.message);\n}\nout.textContent = lines.join('\\n');\n\n<!-- index.html -->\n<pre id=\"out\"></pre>\n<script type=\"module\" src=\"js/main.js\"></script>",
    "method": "В HTML подключается только точка входа, остальные модули браузер загрузит сам по import. Пространство имён (import * as math) удобно, когда функций много: видно, откуда каждая. Default-импорт пишется без фигурных скобок, а имя выбирает импортирующий. Пути обязательно с ./ и расширением .js, а страницу нужно открывать через http://, а не file://."
   },
   {
    "q": "Модуль-витрина (проверяется вручную, в браузере через локальный сервер).\n\nЧто сделать:\n1) Создайте папку utils с тремя файлами:\n   strings.js — функции capitalize (первая буква заглавная) и slugify (превращает «Привет мир» в «привет-мир»);\n   numbers.js — функции clamp(n, min, max) (ограничить число диапазоном) и randomInt(min, max) (случайное целое);\n   logger.js — экспорт по умолчанию: функция log(msg), которая выводит в консоль «[LOG] » + msg.\n2) Создайте utils/index.js, который реэкспортирует всё: строки и числа — через export ... from, функцию log — как именованный экспорт (export { default as log } from './logger.js').\n3) В main.js импортируйте всё одной строкой из './utils/index.js' и вызовите каждую функцию.\n\nРезультат:\nВ консоли браузера видны строки «[LOG] Москва», «[LOG] привет-мир», «[LOG] 100» и «[LOG] <случайное число от 1 до 6>»; в main.js только один import.",
    "lang": "javascript",
    "check": false,
    "solution": "// utils/strings.js\nexport function capitalize(s) {\n  return s[0].toUpperCase() + s.slice(1);\n}\nexport function slugify(s) {\n  return s.trim().toLowerCase().split(' ').filter((w) => w !== '').join('-');\n}\n\n// utils/numbers.js\nexport const clamp = (n, min, max) => Math.min(Math.max(n, min), max);\nexport const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));\n\n// utils/logger.js\nexport default function log(msg) {\n  console.log('[LOG] ' + msg);\n}\n\n// utils/index.js\nexport * from './strings.js';\nexport { clamp, randomInt } from './numbers.js';\nexport { default as log } from './logger.js';\n\n// main.js\nimport { capitalize, slugify, clamp, randomInt, log } from './utils/index.js';\nlog(capitalize('москва'));      // [LOG] Москва\nlog(slugify('Привет мир'));     // [LOG] привет-мир\nlog(clamp(150, 0, 100));        // [LOG] 100\nlog(randomInt(1, 6));           // [LOG] число от 1 до 6",
    "method": "export * from пересылает все именованные экспорты, но не default, поэтому Logger реэкспортируется отдельно: export { default as Logger }. Сам index.js эти имена не использует — он только собирает публичный интерфейс папки. Теперь остальной код зависит от одного файла, и внутреннюю структуру utils можно менять, не трогая импорты."
   },
   {
    "q": "Ленивая загрузка темы (проверяется вручную, в браузере через локальный сервер).\n\nЧто сделать:\n1) На странице сделайте две кнопки «Светлая» и «Тёмная» с атрибутами data-theme=\"light\" и data-theme=\"dark\" и элемент <span id=\"theme-name\">.\n2) Создайте модули themes/light.js и themes/dark.js, каждый с export default { name, background, color }.\n3) В main.js (подключён с type=\"module\") по клику на кнопку загрузите нужный модуль динамическим import(): путь соберите из data-theme, например './themes/' + btn.dataset.theme + '.js'. Примените цвета к document.body и выведите название темы в #theme-name. Ошибку загрузки поймайте try/catch.\n\nРезультат:\nПо клику меняются фон и цвет текста страницы и название темы. Во вкладке Network инструментов разработчика видно, что файл темы загружается только при первом клике по её кнопке и только один раз.",
    "lang": "javascript",
    "check": false,
    "solution": "// themes/dark.js\nexport default { name: 'Тёмная', background: '#1e1e1e', color: '#eeeeee' };\n\n// themes/light.js\nexport default { name: 'Светлая', background: '#ffffff', color: '#222222' };\n\n// main.js (подключён как <script type=\"module\" src=\"main.js\">)\nconst label = document.querySelector('#theme-name');\n\ndocument.querySelectorAll('button[data-theme]').forEach((btn) => {\n  btn.addEventListener('click', async () => {\n    try {\n      const module = await import('./themes/' + btn.dataset.theme + '.js');\n      const theme = module.default;\n      document.body.style.background = theme.background;\n      document.body.style.color = theme.color;\n      label.textContent = theme.name;\n    } catch (e) {\n      label.textContent = 'Не удалось загрузить тему';\n    }\n  });\n});",
    "method": "import() можно вызывать внутри обработчика и с вычисленным путём — обычный import так не умеет. Функция возвращает Promise с объектом модуля, default-экспорт лежит в его свойстве default. Повторный import того же файла берётся из кеша модулей, поэтому сеть используется один раз. Ошибку загрузки (например, нет файла) ловим через try/catch."
   }
  ],
  "quiz": [
   {
    "q": "Что увидит другой файл из модуля, в котором написано const SECRET = 1; export const PI = 3.14;?",
    "o": [
     "Только SECRET",
     "Только PI",
     "И SECRET, и PI",
     "Ничего, пока не указан export default"
    ],
    "a": 1,
    "e": "Наружу видно только экспортированное. SECRET остаётся в области видимости модуля."
   },
   {
    "q": "Как импортировать значение, экспортированное через export default function log() {...}?",
    "o": [
     "import { log } from './logger.js'",
     "import * from './logger.js'",
     "import log from './logger.js'",
     "require log from './logger.js'"
    ],
    "a": 2,
    "e": "Default-экспорт импортируется без фигурных скобок, имя можно выбрать любое."
   },
   {
    "q": "Сколько default-экспортов может быть в одном модуле?",
    "o": [
     "Сколько угодно",
     "Не больше одного",
     "Ровно два",
     "Только один, и тогда именованных быть не может"
    ],
    "a": 1,
    "e": "Default может быть только один, но вместе с ним допускаются любые именованные экспорты."
   },
   {
    "q": "Что делает import * as utils from './utils.js'?",
    "o": [
     "Импортирует только default",
     "Собирает все именованные экспорты в объект utils",
     "Копирует файл utils.js в текущий",
     "Импортирует модуль ради побочного эффекта без имён"
    ],
    "a": 1,
    "e": "Это объект пространства имён: utils.имя для каждого именованного экспорта (только для чтения)."
   },
   {
    "q": "Какой атрибут нужен тегу script, чтобы в файле можно было использовать import?",
    "o": [
     "defer",
     "async",
     "type=\"module\"",
     "lang=\"esm\""
    ],
    "a": 2,
    "e": "Без type=\"module\" браузер считает файл обычным скриптом и выдаёт SyntaxError на import."
   },
   {
    "q": "Модуль store.js импортируют три разных файла. Сколько раз выполнится его код?",
    "o": [
     "Один раз",
     "Три раза",
     "Четыре раза",
     "Зависит от порядка script на странице"
    ],
    "a": 0,
    "e": "Модуль выполняется при первом импорте, остальные получают тот же экземпляр из кеша."
   },
   {
    "q": "Страница открыта двойным щелчком по файлу (file://), и модули не загружаются. Почему?",
    "o": [
     "Модули работают только в Node.js",
     "Браузер блокирует загрузку модулей с file:// по правилам безопасности (CORS)",
     "Нужно указать async",
     "Файлы должны иметь расширение .mjs"
    ],
    "a": 1,
    "e": "Для модулей нужен веб-сервер: npx serve . или python -m http.server."
   },
   {
    "q": "Что вернёт import('./chart.js')?",
    "o": [
     "Объект модуля сразу",
     "Promise, который выполнится объектом модуля",
     "undefined",
     "Строку с кодом модуля"
    ],
    "a": 1,
    "e": "Динамический импорт асинхронный: результат получают через await или then."
   },
   {
    "q": "Модуль counter.js экспортирует let count = 0 и функцию increment(). Что выведет main.js: import { count, increment } ...; increment(); console.log(count);?",
    "o": [
     "0",
     "undefined",
     "Ошибку",
     "1"
    ],
    "a": 3,
    "e": "Импорт — живая привязка: изменение переменной внутри модуля видно импортирующим."
   },
   {
    "q": "Какая запись реэкспортирует default-экспорт файла logger.js под именем Logger?",
    "o": [
     "export * from './logger.js'",
     "export { default as Logger } from './logger.js'",
     "import Logger; export Logger",
     "export default Logger from './logger.js'"
    ],
    "a": 1,
    "e": "export * не пересылает default, поэтому его реэкспортируют явно через default as Имя."
   }
  ]
 },
 {
  "id": "js-12",
  "body": "\n## Зачем нужны классы\nВ уроке про объекты мы создавали объекты литералом `{ ... }`. Это отлично работает, когда объект один. Но что, если нужно сто пользователей, у каждого из которых есть имя, возраст и метод `greet()`? Копировать литерал сто раз — плохая идея: метод пришлось бы дублировать, а изменение структуры — вносить во все копии.\n\nМожно написать функцию, которая создаёт объект (её называют **фабрикой**):\n\n```javascript\nfunction createUser(name, age) {\n  return {\n    name,\n    age,\n    greet() { return 'Привет, я ' + this.name; },\n  };\n}\nconst anna = createUser('Анна', 25);\nconsole.log(anna.greet()); // Привет, я Анна\n```\n\n**Класс** — это встроенный в язык способ описать такой «чертёж» объектов. Класс задаёт, какие у объекта будут данные (свойства) и что он умеет делать (методы). Объекты, созданные по классу, называются **экземплярами** (instances). Классы — основа объектно-ориентированного программирования (ООП), и в JavaScript они встречаются повсюду: в браузерных API, во фреймворках, в Node.js.\n\n## Объявление класса и constructor\nКласс объявляется словом `class`. Имя класса по соглашению пишут с заглавной буквы (PascalCase). Специальный метод `constructor` вызывается автоматически при создании объекта и заполняет его свойства. Внутри методов `this` — это создаваемый (или текущий) объект.\n\n```javascript\nclass User {\n  constructor(name, age) {\n    this.name = name;\n    this.age = age;\n  }\n\n  greet() {\n    return 'Привет, я ' + this.name;\n  }\n\n  isAdult() {\n    return this.age >= 18;\n  }\n}\n\nconst anna = new User('Анна', 25);\nconst boris = new User('Борис', 15);\n\nconsole.log(anna.name);         // Анна\nconsole.log(anna.greet());      // Привет, я Анна\nconsole.log(boris.isAdult());   // false\n```\n\nОбратите внимание на синтаксис: методы пишутся **без** слова `function` и **без запятых** между ними — это не объект-литерал.\n\n### Оператор new\nЭкземпляр создаётся оператором `new`. Он делает следующее:\n\n- создаёт новый пустой объект;\n- связывает его с классом, чтобы объекту были доступны методы класса;\n- вызывает `constructor`, где `this` указывает на новый объект;\n- возвращает этот объект.\n\nВызвать класс без `new` нельзя — будет ошибка:\n\n```javascript\nconst u = User('Анна', 25);\n// TypeError: Class constructor User cannot be invoked without 'new'\n```\n\nЕсли `constructor` не написан, JavaScript создаёт пустой конструктор автоматически.\n\n### Методы общие для всех экземпляров\nМетоды класса не копируются в каждый объект: они хранятся в одном месте — в **прототипе** класса (`User.prototype`), и все экземпляры пользуются ими совместно. Это экономит память. Свойства же, заданные через `this.x = ...`, у каждого объекта свои.\n\n```javascript\nconsole.log(anna.greet === boris.greet);  // true — одна и та же функция\nconsole.log(typeof User);                  // function — класс это особая функция\nconsole.log(anna instanceof User);         // true\n```\n\n## Поля класса\nСвойства можно объявить прямо в теле класса, вне конструктора, — это **поля** (class fields). Так сразу видно, из чего состоит объект, а значения по умолчанию не загромождают конструктор.\n\n```javascript\nclass Counter {\n  count = 0;              // поле со значением по умолчанию\n  step = 1;\n\n  increment() {\n    this.count += this.step;\n    return this.count;\n  }\n}\n\nconst c = new Counter();\nc.increment();\nc.increment();\nconsole.log(c.count); // 2\n```\n\nПоля создаются в каждом экземпляре заново перед выполнением тела конструктора, поэтому в конструкторе их уже можно использовать и переопределять.\n\n### Стрелочная функция в поле и потеря this\nЧастая проблема: метод передают как колбэк (например, в `addEventListener` или `setTimeout`), и он «теряет» `this`.\n\n```javascript\nclass Clicker {\n  clicks = 0;\n  handle() {\n    this.clicks++;\n  }\n}\nconst cl = new Clicker();\nconst fn = cl.handle;\nfn(); // TypeError: Cannot read properties of undefined (reading 'clicks')\n```\n\nМетод вызван отдельно от объекта, поэтому `this` равен `undefined` (код классов всегда в строгом режиме). Решения: обернуть вызов в стрелку `() => cl.handle()`, привязать `cl.handle.bind(cl)` или объявить метод полем-стрелкой — стрелочная функция берёт `this` из места создания, то есть из экземпляра:\n\n```javascript\nclass Clicker {\n  clicks = 0;\n  handle = () => {\n    this.clicks++;\n  };\n}\nconst cl = new Clicker();\nbutton.addEventListener('click', cl.handle); // this всегда cl\n```\n\n## Геттеры и сеттеры\n**Геттер** (`get`) — метод, который вызывается при **чтении** свойства, **сеттер** (`set`) — при **записи**. Снаружи они выглядят как обычные свойства, без скобок. Геттеры удобны для вычисляемых значений, сеттеры — для проверки данных.\n\n```javascript\nclass Person {\n  constructor(firstName, lastName) {\n    this.firstName = firstName;\n    this.lastName = lastName;\n  }\n\n  get fullName() {\n    return this.firstName + ' ' + this.lastName;\n  }\n\n  set fullName(value) {\n    const parts = value.split(' ');\n    this.firstName = parts[0];\n    this.lastName = parts[1];\n  }\n}\n\nconst p = new Person('Иван', 'Петров');\nconsole.log(p.fullName);     // Иван Петров — вызов геттера, без скобок\np.fullName = 'Анна Смирнова'; // вызов сеттера\nconsole.log(p.firstName);    // Анна\n```\n\nПример с проверкой: температура не может быть ниже абсолютного нуля.\n\n```javascript\nclass Temperature {\n  constructor(celsius) {\n    this.celsius = celsius;          // здесь уже сработает сеттер\n  }\n  get celsius() {\n    return this._celsius;\n  }\n  set celsius(value) {\n    if (value < -273.15) throw new Error('Ниже абсолютного нуля');\n    this._celsius = value;\n  }\n  get fahrenheit() {\n    return this._celsius * 9 / 5 + 32;\n  }\n}\nconst t = new Temperature(100);\nconsole.log(t.fahrenheit); // 212\nt.celsius = -300;          // Error: Ниже абсолютного нуля\n```\n\n> Если у свойства есть только геттер без сеттера, присваивание ему значения в строгом режиме (и в модулях) вызывает TypeError, а в обычном скрипте молча игнорируется. Так делают свойства «только для чтения».\n\n## Статические свойства и методы\nКлючевое слово `static` объявляет свойство или метод, принадлежащий **самому классу**, а не экземплярам. Его вызывают через имя класса. Статика подходит для вспомогательных функций, констант и счётчиков, связанных с классом в целом, а также для альтернативных способов создания объекта («фабричных методов»).\n\n```javascript\nclass User {\n  static count = 0;                 // общий счётчик\n\n  constructor(name) {\n    this.name = name;\n    User.count++;\n  }\n\n  static fromString(str) {          // фабричный метод\n    const [name] = str.split(':');\n    return new User(name);\n  }\n\n  static compareByName(a, b) {\n    return a.name.localeCompare(b.name);\n  }\n}\n\nconst u1 = new User('Вика');\nconst u2 = User.fromString('Анна:30');\nconsole.log(User.count);                                  // 2\nconsole.log([u1, u2].sort(User.compareByName).map(u => u.name)); // [ 'Анна', 'Вика' ]\nconsole.log(u1.count);                                    // undefined — у экземпляра нет\n```\n\nЗнакомые примеры статических методов из стандартной библиотеки: `Array.isArray()`, `Object.keys()`, `Number.parseInt()`, `Math.max()`, `Date.now()`.\n\n## Приватные поля и методы\nИногда данные объекта нельзя менять напрямую: баланс счёта должен меняться только через `deposit` и `withdraw`, иначе сломаются проверки. Раньше договаривались начинать «внутренние» имена с подчёркивания (`_balance`), но это лишь соглашение — доступ всё равно открыт. Теперь в JavaScript есть настоящая приватность: имя, начинающееся с `#`, доступно **только внутри класса**.\n\n```javascript\nclass BankAccount {\n  #balance = 0;                       // приватное поле\n\n  constructor(owner) {\n    this.owner = owner;\n  }\n\n  deposit(amount) {\n    if (amount <= 0) throw new Error('Сумма должна быть положительной');\n    this.#balance += amount;\n  }\n\n  withdraw(amount) {\n    if (amount > this.#balance) throw new Error('Недостаточно средств');\n    this.#balance -= amount;\n  }\n\n  get balance() {                     // читать можно, менять напрямую — нет\n    return this.#balance;\n  }\n\n  #log(msg) {                         // приватный метод\n    console.log(msg);\n  }\n}\n\nconst acc = new BankAccount('Анна');\nacc.deposit(1000);\nacc.withdraw(300);\nconsole.log(acc.balance);   // 700\n// console.log(acc.#balance); // SyntaxError: поле недоступно вне класса\n// acc.balance = 1000000;   // не сработает: есть только геттер\n// (в строгом режиме и в модулях — TypeError, иначе присваивание просто игнорируется)\nconsole.log(acc.balance);   // 700\n```\n\nПриватные поля обязательно объявлять в теле класса. Принцип «прятать внутреннее устройство и давать наружу только безопасные методы» называется **инкапсуляцией**.\n\n## Наследование: extends\nЧасто классы похожи: у кошки и собаки есть имя и они умеют есть, но звуки издают разные. Чтобы не дублировать код, общий класс делают **родительским** (базовым), а частные — **дочерними**, которые наследуют всё от родителя и добавляют своё. Наследование задаётся словом `extends`.\n\n```javascript\nclass Animal {\n  constructor(name) {\n    this.name = name;\n  }\n  eat() {\n    return this.name + ' ест';\n  }\n  speak() {\n    return this.name + ' издаёт звук';\n  }\n}\n\nclass Dog extends Animal {\n  fetch() {\n    return this.name + ' приносит мяч';\n  }\n}\n\nconst rex = new Dog('Рекс');\nconsole.log(rex.eat());    // Рекс ест — метод родителя\nconsole.log(rex.fetch());  // Рекс приносит мяч — собственный метод\nconsole.log(rex instanceof Dog);    // true\nconsole.log(rex instanceof Animal); // true — собака тоже животное\n```\n\n### super в конструкторе\nЕсли у дочернего класса есть свой `constructor`, он **обязан** вызвать `super(...)` — конструктор родителя — **до** первого обращения к `this`. Иначе будет ошибка `ReferenceError: Must call super constructor...`.\n\n```javascript\nclass Cat extends Animal {\n  constructor(name, color) {\n    super(name);          // родитель заполнит this.name\n    this.color = color;   // теперь можно использовать this\n  }\n}\nconst murka = new Cat('Мурка', 'рыжая');\nconsole.log(murka.name, murka.color); // Мурка рыжая\n```\n\n### Переопределение методов и super.method()\nДочерний класс может **переопределить** (override) метод родителя — написать метод с тем же именем. Чтобы при этом использовать родительскую версию, вызывают `super.имяМетода()`.\n\n```javascript\nclass Cat extends Animal {\n  speak() {                                 // переопределение\n    return this.name + ' мяукает';\n  }\n}\n\nclass Parrot extends Animal {\n  speak() {\n    return super.speak() + ': «Привет!»';   // расширяем родительский метод\n  }\n}\n\nconsole.log(new Cat('Барсик').speak());   // Барсик мяукает\nconsole.log(new Parrot('Кеша').speak());  // Кеша издаёт звук: «Привет!»\n```\n\n## Полиморфизм\nКогда разные классы имеют методы с одинаковым именем, код может работать с ними одинаково, не зная конкретного класса. Это называется **полиморфизмом**:\n\n```javascript\nclass Shape {\n  area() { return 0; }\n  describe() { return this.constructor.name + ': площадь ' + this.area().toFixed(2); }\n}\nclass Circle extends Shape {\n  constructor(r) { super(); this.r = r; }\n  area() { return Math.PI * this.r ** 2; }\n}\nclass Square extends Shape {\n  constructor(a) { super(); this.a = a; }\n  area() { return this.a ** 2; }\n}\n\nconst shapes = [new Circle(1), new Square(3)];\nfor (const s of shapes) console.log(s.describe());\n// Circle: площадь 3.14\n// Square: площадь 9.00\n```\n\nМетод `describe` написан один раз в `Shape`, но вызывает правильный `area()` для каждой фигуры. `this.constructor.name` — имя класса объекта.\n\n## instanceof и проверка типа\nОператор `obj instanceof Class` проверяет, создан ли объект этим классом или его потомком. Он полезен, когда нужно обработать разные типы объектов по-разному, например разные ошибки:\n\n```javascript\nclass ValidationError extends Error {\n  constructor(field, message) {\n    super(message);\n    this.name = 'ValidationError';\n    this.field = field;\n  }\n}\n\ntry {\n  throw new ValidationError('email', 'Неверный email');\n} catch (e) {\n  if (e instanceof ValidationError) {\n    console.log(e.field + ': ' + e.message); // email: Неверный email\n  } else {\n    throw e;\n  }\n}\n```\n\nНаследование от встроенного `Error` — стандартный способ создавать собственные типы ошибок. Так же можно наследоваться от `Array`, `Map` и других встроенных классов.\n\n## Метод toString и вывод объектов\nЕсли определить в классе метод `toString()`, он будет использоваться, когда объект превращается в строку — например, при сложении со строкой или в шаблонной строке:\n\n```javascript\nclass Point {\n  constructor(x, y) { this.x = x; this.y = y; }\n  toString() { return '(' + this.x + ', ' + this.y + ')'; }\n}\nconst pt = new Point(2, 5);\nconsole.log('Точка: ' + pt);  // Точка: (2, 5)\nconsole.log(String(pt));      // (2, 5)\n```\n\n## Классы «под капотом»\nДо появления `class` (ES2015) то же самое писали через функции-конструкторы и прототипы. Класс — это в основном удобный синтаксис поверх этого механизма:\n\n```javascript\nfunction OldUser(name) {\n  this.name = name;\n}\nOldUser.prototype.greet = function () {\n  return 'Привет, я ' + this.name;\n};\nconsole.log(new OldUser('Олег').greet()); // Привет, я Олег\n```\n\nНо есть и отличия: класс нельзя вызвать без `new`, код класса всегда в строгом режиме, а объявление класса не «поднимается» — использовать класс до строки с его объявлением нельзя.\n\n## Композиция вместо глубокого наследования\nНаследование удобно, но глубокие цепочки (`A → B → C → D`) трудно понимать и менять. Часто лучше **композиция**: объект содержит другие объекты и пользуется их методами. Правило: наследование — для отношения «является» (собака **является** животным), композиция — для «имеет» (машина **имеет** двигатель).\n\n```javascript\nclass Engine {\n  start() { return 'двигатель запущен'; }\n}\nclass Car {\n  constructor() {\n    this.engine = new Engine();   // машина «имеет» двигатель\n  }\n  drive() {\n    return this.engine.start() + ', поехали';\n  }\n}\nconsole.log(new Car().drive()); // двигатель запущен, поехали\n```\n\n## Классы и модули\nКлассы естественно сочетаются с модулями: обычно один класс — один файл, экспортированный по имени или по умолчанию.\n\n```javascript\n// models/User.js\nexport class User { /* ... */ }\n\n// main.js\nimport { User } from './models/User.js';\n```\n\n## Типичные ошибки\n- **Забыли new.** `User('Анна')` даёт TypeError.\n- **Забыли this.** Внутри метода `name` — это переменная, а свойство объекта — `this.name`.\n- **Запятые между методами.** В теле класса методы не разделяются запятыми.\n- **Обращение к this до super().** В конструкторе дочернего класса сначала `super(...)`, потом `this`.\n- **Потеря this в колбэке.** Передали `obj.method` в обработчик — используйте стрелку, `bind` или поле-стрелку.\n- **Бесконечная рекурсия в сеттере.** `set name(v) { this.name = v; }` вызывает сам себя. Храните значение в другом поле: `this._name` или `this.#name`.\n- **Вызов статического метода у экземпляра.** `user.fromString()` не сработает — нужно `User.fromString()`.\n\n## Итоги\n- `class` описывает чертёж объектов, `new` создаёт экземпляр, `constructor` заполняет свойства.\n- Методы хранятся в прототипе и общие для всех экземпляров; поля класса задают свойства по умолчанию.\n- `get`/`set` — вычисляемые свойства и проверка значений; `static` — члены самого класса.\n- `#поле` — настоящая приватность и инкапсуляция.\n- `extends` — наследование, `super(...)` — вызов конструктора родителя, `super.method()` — родительский метод.\n- Полиморфизм: одинаковые имена методов — единый код для разных классов; `instanceof` проверяет тип.\n",
  "tasks": [
   {
    "q": "Класс Rectangle. Опишите класс Rectangle с конструктором (width, height) и методами area() (площадь), perimeter() (периметр) и isSquare() (true, если ширина равна высоте). Создайте объект через new и выведите результаты методов.\n\nВходные данные:\nОдна строка — два целых числа через пробел: ширина и высота (от 1 до 1000).\n\nВыходные данные:\nТри строки:\n«Площадь: <ширина × высота>»\n«Периметр: <2 × (ширина + высота)>»\n«Квадрат: да» или «Квадрат: нет».",
    "lang": "javascript",
    "starter": "class Rectangle {\n  constructor(width, height) {\n    // ...\n  }\n}\n",
    "solution": "class Rectangle {\n  constructor(width, height) {\n    this.width = width;\n    this.height = height;\n  }\n  area() {\n    return this.width * this.height;\n  }\n  perimeter() {\n    return 2 * (this.width + this.height);\n  }\n  isSquare() {\n    return this.width === this.height;\n  }\n}\n\nconst [w, h] = prompt().split(' ').map(Number);\nconst r = new Rectangle(w, h);\nconsole.log('Площадь: ' + r.area());\nconsole.log('Периметр: ' + r.perimeter());\nconsole.log('Квадрат: ' + (r.isSquare() ? 'да' : 'нет'));",
    "method": "Конструктор сохраняет данные в this, методы читают их оттуда же через this. Методы в теле класса пишутся без function и без запятых. Числа из строки переводим через map(Number), иначе периметр склеил бы строки.",
    "tests": [
     {
      "input": "3 4",
      "expected": "Площадь: 12\nПериметр: 14\nКвадрат: нет"
     },
     {
      "input": "5 5",
      "expected": "Площадь: 25\nПериметр: 20\nКвадрат: да"
     },
     {
      "input": "10 1",
      "expected": "Площадь: 10\nПериметр: 22\nКвадрат: нет"
     }
    ]
   },
   {
    "q": "Банковский счёт с приватным балансом. Создайте класс BankAccount: приватное поле #balance = 0, свойство owner (задаётся в конструкторе), методы deposit(amount) (пополнить) и withdraw(amount) (снять) и геттер balance. deposit и withdraw выбрасывают ошибку «Сумма должна быть положительной», если amount <= 0; withdraw выбрасывает ошибку «Недостаточно средств», если amount больше баланса. Ошибки ловите try/catch.\n\nВходные данные:\nПервая строка — имя владельца.\nДалее от 1 до 10 строк до конца ввода, каждая — одна команда: «deposit N», «withdraw N» (N — целое число от -1000 до 100000) или «balance».\n\nВыходные данные:\nНа каждую команду balance — строка с текущим балансом (число).\nНа каждую ошибку — строка «Ошибка: <текст ошибки>».\nПоследняя строка — «Итог: <имя> — <баланс>» (длинное тире «—» с пробелами).",
    "lang": "javascript",
    "solution": "class BankAccount {\n  #balance = 0;\n  constructor(owner) {\n    this.owner = owner;\n  }\n  deposit(amount) {\n    if (amount <= 0) throw new Error('Сумма должна быть положительной');\n    this.#balance += amount;\n  }\n  withdraw(amount) {\n    if (amount <= 0) throw new Error('Сумма должна быть положительной');\n    if (amount > this.#balance) throw new Error('Недостаточно средств');\n    this.#balance -= amount;\n  }\n  get balance() {\n    return this.#balance;\n  }\n}\n\nconst acc = new BankAccount(prompt());\nlet line;\nwhile ((line = prompt()) !== null) {\n  const [cmd, arg] = line.split(' ');\n  try {\n    if (cmd === 'deposit') acc.deposit(Number(arg));\n    else if (cmd === 'withdraw') acc.withdraw(Number(arg));\n    else if (cmd === 'balance') console.log(acc.balance);\n  } catch (e) {\n    console.log('Ошибка: ' + e.message);\n  }\n}\nconsole.log('Итог: ' + acc.owner + ' — ' + acc.balance);",
    "method": "Поле #balance доступно только внутри класса, поэтому изменить баланс можно лишь через методы с проверками — это инкапсуляция. Геттер balance даёт прочитать значение без скобок, но не даёт присвоить. Ошибки бросаем через throw new Error и ловим в цикле через try/catch, выводя e.message.",
    "tests": [
     {
      "input": "Анна\ndeposit 1000\nwithdraw 300\nbalance",
      "expected": "700\nИтог: Анна — 700"
     },
     {
      "input": "Борис\nwithdraw 50\ndeposit 0\ndeposit 200\nwithdraw 200\nbalance",
      "expected": "Ошибка: Недостаточно средств\nОшибка: Сумма должна быть положительной\n0\nИтог: Борис — 0"
     },
     {
      "input": "Вика\ndeposit 500\ndeposit 250\nwithdraw 1000\nwithdraw -5\nbalance\nwithdraw 750",
      "expected": "Ошибка: Недостаточно средств\nОшибка: Сумма должна быть положительной\n750\nИтог: Вика — 0"
     }
    ]
   },
   {
    "q": "Температура: геттеры и сеттеры. Создайте класс Temperature, который хранит значение в градусах Цельсия в поле _c (сначала 0). Сделайте пары get/set celsius и get/set fahrenheit (F = C × 9 / 5 + 32). Сеттер celsius выбрасывает ошибку «ниже абсолютного нуля», если значение меньше -273.15; сеттер fahrenheit переводит значение в Цельсии ((F − 32) × 5 / 9) и записывает его через сеттер celsius, чтобы проверка сработала и здесь.\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — «C число» или «F число» (буква шкалы, пробел, число — целое или дробное).\n\nВыходные данные:\nДля каждой строки создайте новый объект Temperature, присвойте число свойству celsius (для C) или fahrenheit (для F) и выведите одну строку:\n«C=<градусы Цельсия> F=<градусы Фаренгейта>», оба числа с двумя знаками после точки (toFixed(2)), например «C=100.00 F=212.00»;\nили «Ошибка: ниже абсолютного нуля», если сеттер выбросил ошибку.",
    "lang": "javascript",
    "solution": "class Temperature {\n  _c = 0;\n  get celsius() {\n    return this._c;\n  }\n  set celsius(value) {\n    if (value < -273.15) throw new Error('ниже абсолютного нуля');\n    this._c = value;\n  }\n  get fahrenheit() {\n    return this._c * 9 / 5 + 32;\n  }\n  set fahrenheit(value) {\n    this.celsius = (value - 32) * 5 / 9;\n  }\n}\n\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (!line.trim()) continue;\n  const [unit, num] = line.split(' ');\n  const t = new Temperature();\n  try {\n    if (unit === 'C') t.celsius = Number(num);\n    else t.fahrenheit = Number(num);\n    console.log('C=' + t.celsius.toFixed(2) + ' F=' + t.fahrenheit.toFixed(2));\n  } catch (e) {\n    console.log('Ошибка: ' + e.message);\n  }\n}",
    "method": "Снаружи celsius и fahrenheit выглядят как обычные свойства, но при чтении вызывается get, а при записи — set. Значение хранится в одном поле _c (не celsius — иначе сеттер вызывал бы сам себя бесконечно). Сеттер fahrenheit пересчитывает значение и присваивает this.celsius, поэтому проверка на абсолютный ноль работает для обеих шкал.",
    "tests": [
     {
      "input": "C 100\nF 32",
      "expected": "C=100.00 F=212.00\nC=0.00 F=32.00"
     },
     {
      "input": "C -300\nF -40\nC 36.6",
      "expected": "Ошибка: ниже абсолютного нуля\nC=-40.00 F=-40.00\nC=36.60 F=97.88"
     },
     {
      "input": "F -500\nF 212\nC -273.15",
      "expected": "Ошибка: ниже абсолютного нуля\nC=100.00 F=212.00\nC=-273.15 F=-459.67"
     }
    ]
   },
   {
    "q": "Статические члены. Создайте класс User:\n- статическое поле count — сколько пользователей создано (увеличивайте в конструкторе);\n- конструктор (name, age);\n- метод toString(), возвращающий «Имя (возраст)», например «Анна (25)»;\n- статический метод fromString(str), который из строки «Анна:25» создаёт нового User;\n- статический метод oldest(users), возвращающий самого старшего пользователя из массива (при равенстве возраста — того, кто раньше в массиве).\n\nВходные данные:\nОт 1 до 10 строк до конца ввода, каждая — «имя:возраст» (возраст — целое число от 1 до 120).\n\nВыходные данные:\nДля каждого пользователя в порядке ввода — строка String(user), например «Анна (25)».\nЗатем строка «Всего: <User.count>».\nПоследняя строка — «Старший: <самый старший в виде Имя (возраст)>».",
    "lang": "javascript",
    "solution": "class User {\n  static count = 0;\n  constructor(name, age) {\n    this.name = name;\n    this.age = age;\n    User.count++;\n  }\n  toString() {\n    return this.name + ' (' + this.age + ')';\n  }\n  static fromString(str) {\n    const [name, age] = str.split(':');\n    return new User(name.trim(), Number(age));\n  }\n  static oldest(users) {\n    return users.reduce((best, u) => (u.age > best.age ? u : best));\n  }\n}\n\nconst users = [];\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (line.trim()) users.push(User.fromString(line));\n}\nfor (const u of users) console.log(String(u));\nconsole.log('Всего: ' + User.count);\nconsole.log('Старший: ' + User.oldest(users));",
    "method": "Статические члены принадлежат самому классу: к ним обращаются User.count и User.fromString(), а не через экземпляр. Счётчик увеличивается в конструкторе, поэтому учитывает всех созданных пользователей. toString вызывается автоматически при String(u) и при сложении со строкой. В oldest строгое сравнение > оставляет первого при равных возрастах.",
    "tests": [
     {
      "input": "Анна:25\nБорис:31\nВика:19",
      "expected": "Анна (25)\nБорис (31)\nВика (19)\nВсего: 3\nСтарший: Борис (31)"
     },
     {
      "input": "Олег:40",
      "expected": "Олег (40)\nВсего: 1\nСтарший: Олег (40)"
     },
     {
      "input": "Ира:22\nМакс:35\nЛена:35\nТоня:18",
      "expected": "Ира (22)\nМакс (35)\nЛена (35)\nТоня (18)\nВсего: 4\nСтарший: Макс (35)"
     }
    ]
   },
   {
    "q": "Класс Stack и проверка скобок. Создайте класс Stack с приватным массивом #items, методами push(x), pop(), peek() (верхний элемент без удаления), isEmpty() и геттером size. С его помощью проверьте, правильно ли расставлены скобки в строке: каждая открывающая скобка ( [ { должна быть закрыта скобкой того же вида в правильном порядке. Остальные символы не учитываются.\n\nВходные данные:\nОт 1 до 5 строк до конца ввода; каждая строка — любой текст (может вообще не содержать скобок).\n\nВыходные данные:\nДля каждой строки — «верно», если скобки расставлены правильно (строка без скобок тоже верна), иначе «неверно».",
    "lang": "javascript",
    "solution": "class Stack {\n  #items = [];\n  push(x) { this.#items.push(x); }\n  pop() { return this.#items.pop(); }\n  peek() { return this.#items[this.#items.length - 1]; }\n  isEmpty() { return this.#items.length === 0; }\n  get size() { return this.#items.length; }\n}\n\nconst pairs = { ')': '(', ']': '[', '}': '{' };\nfunction check(s) {\n  const st = new Stack();\n  for (const ch of s) {\n    if ('([{'.includes(ch)) st.push(ch);\n    else if (ch in pairs) {\n      if (st.isEmpty() || st.peek() !== pairs[ch]) return false;\n      st.pop();\n    }\n  }\n  return st.isEmpty();\n}\n\nlet line;\nwhile ((line = prompt()) !== null) {\n  console.log(check(line) ? 'верно' : 'неверно');\n}",
    "method": "Стек — структура «последним пришёл — первым ушёл». Открывающую скобку кладём в стек, закрывающая должна совпасть с верхним элементом (peek), иначе порядок нарушен. В конце стек обязан быть пуст — иначе остались незакрытые скобки. Класс прячет массив в #items, наружу даёт только безопасные операции.",
    "tests": [
     {
      "input": "(a + b) * [c - {d}]\n(]",
      "expected": "верно\nневерно"
     },
     {
      "input": "{[()()]}\n((())\n)(",
      "expected": "верно\nневерно\nневерно"
     },
     {
      "input": "if (x) { return [1, 2]; }\nf(a[0)]\nбез скобок",
      "expected": "верно\nневерно\nверно"
     }
    ]
   },
   {
    "q": "Фигуры: наследование. Создайте базовый класс Shape с полем name, методом area() (возвращает 0) и методом describe(), который возвращает «<name>: <площадь с двумя знаками после точки>». Наследники:\n- Circle(r) — имя «Круг», площадь Math.PI × r²;\n- Rect(w, h) — имя «Прямоугольник», площадь w × h;\n- Square(a) — наследует Rect, вызывает super(a, a) и меняет имя на «Квадрат».\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — «circle r», «rect w h» или «square a» (числа положительные, могут быть дробными).\n\nВыходные данные:\nДля каждой фигуры в порядке ввода — результат describe(), например «Круг: 3.14».\nПоследняя строка — «Сумма площадей: <сумма>» с двумя знаками после точки (складывайте точные площади, а округляйте только сумму).",
    "lang": "javascript",
    "solution": "class Shape {\n  constructor(name) {\n    this.name = name;\n  }\n  area() {\n    return 0;\n  }\n  describe() {\n    return this.name + ': ' + this.area().toFixed(2);\n  }\n}\nclass Circle extends Shape {\n  constructor(r) {\n    super('Круг');\n    this.r = r;\n  }\n  area() {\n    return Math.PI * this.r ** 2;\n  }\n}\nclass Rect extends Shape {\n  constructor(w, h) {\n    super('Прямоугольник');\n    this.w = w;\n    this.h = h;\n  }\n  area() {\n    return this.w * this.h;\n  }\n}\nclass Square extends Rect {\n  constructor(a) {\n    super(a, a);\n    this.name = 'Квадрат';\n  }\n}\n\nconst shapes = [];\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (!line.trim()) continue;\n  const [type, ...nums] = line.split(' ');\n  const [a, b] = nums.map(Number);\n  if (type === 'circle') shapes.push(new Circle(a));\n  else if (type === 'rect') shapes.push(new Rect(a, b));\n  else if (type === 'square') shapes.push(new Square(a));\n}\nlet total = 0;\nfor (const s of shapes) {\n  console.log(s.describe());\n  total += s.area();\n}\nconsole.log('Сумма площадей: ' + total.toFixed(2));",
    "method": "describe написан один раз в Shape, а area переопределена в наследниках — это полиморфизм: для каждого объекта вызывается своя версия. В конструкторе наследника сначала вызывается super(...), и только потом используется this. Square наследует площадь от Rect, передав в super одинаковые стороны, и лишь меняет имя.",
    "tests": [
     {
      "input": "circle 1\nrect 3 4\nsquare 5",
      "expected": "Круг: 3.14\nПрямоугольник: 12.00\nКвадрат: 25.00\nСумма площадей: 40.14"
     },
     {
      "input": "square 2",
      "expected": "Квадрат: 4.00\nСумма площадей: 4.00"
     },
     {
      "input": "circle 2.5\ncircle 0.5\nrect 1.5 2",
      "expected": "Круг: 19.63\nКруг: 0.79\nПрямоугольник: 3.00\nСумма площадей: 23.42"
     }
    ]
   },
   {
    "q": "Животные: переопределение и super. Базовый класс Animal(name) имеет метод speak(), возвращающий «<имя> издаёт звук». Наследники:\n- Dog — speak() возвращает «<имя> лает»;\n- Cat — «<имя> мяукает»;\n- Parrot(name, word) — вызывает super.speak() и добавляет «: «<word>»», то есть получается «Кеша издаёт звук: «Привет»».\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — «dog Имя», «cat Имя», «parrot Имя Слово», «animal Имя» или другой (неизвестный) тип с именем.\n\nВыходные данные:\nДля каждой строки — результат speak() созданного животного, а для неизвестного типа — «Неизвестное животное: <тип>».\nПоследняя строка — «Животных: <N>», где N — сколько созданных объектов являются Animal (проверка instanceof).",
    "lang": "javascript",
    "solution": "class Animal {\n  constructor(name) {\n    this.name = name;\n  }\n  speak() {\n    return this.name + ' издаёт звук';\n  }\n}\nclass Dog extends Animal {\n  speak() {\n    return this.name + ' лает';\n  }\n}\nclass Cat extends Animal {\n  speak() {\n    return this.name + ' мяукает';\n  }\n}\nclass Parrot extends Animal {\n  constructor(name, word) {\n    super(name);\n    this.word = word;\n  }\n  speak() {\n    return super.speak() + ': «' + this.word + '»';\n  }\n}\n\nconst created = [];\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (!line.trim()) continue;\n  const [type, name, word] = line.split(' ');\n  let a = null;\n  if (type === 'dog') a = new Dog(name);\n  else if (type === 'cat') a = new Cat(name);\n  else if (type === 'parrot') a = new Parrot(name, word);\n  else if (type === 'animal') a = new Animal(name);\n  if (a) {\n    console.log(a.speak());\n    created.push(a);\n  } else {\n    console.log('Неизвестное животное: ' + type);\n  }\n}\nconsole.log('Животных: ' + created.filter((x) => x instanceof Animal).length);",
    "method": "Метод с тем же именем в наследнике заменяет родительский. super.speak() вызывает версию Animal, и попугай дополняет её своим словом. Конструктор Parrot должен вызвать super(name) до обращения к this. instanceof Animal истинно и для всех наследников, потому что они тоже являются животными.",
    "tests": [
     {
      "input": "dog Рекс\ncat Мурка\nparrot Кеша Привет",
      "expected": "Рекс лает\nМурка мяукает\nКеша издаёт звук: «Привет»\nЖивотных: 3"
     },
     {
      "input": "animal Ёжик\nfish Немо\ndog Шарик",
      "expected": "Ёжик издаёт звук\nНеизвестное животное: fish\nШарик лает\nЖивотных: 2"
     },
     {
      "input": "parrot Гоша Ура\nparrot Кеша Пока\ncow Бурёнка",
      "expected": "Гоша издаёт звук: «Ура»\nКеша издаёт звук: «Пока»\nНеизвестное животное: cow\nЖивотных: 2"
     }
    ]
   },
   {
    "q": "Зарплаты: полиморфизм. Базовый класс Employee(name, base) имеет метод salary() (возвращает base) и метод info(), возвращающий «<имя>: <зарплата>». Наследники переопределяют salary():\n- Manager(name, base, team) — base + 5000 × team (team — число подчинённых);\n- Intern(name, base) — 60% от base, округлённые Math.round.\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — «employee Имя База», «manager Имя База Команда» или «intern Имя База» (все числа целые, база от 1 до 1000000, команда от 0 до 50).\n\nВыходные данные:\nДля каждого сотрудника в порядке ввода — результат info(), например «Анна: 50000».\nЗатем строка «Фонд оплаты: <сумма всех зарплат>».\nПоследняя строка — «Больше всех: <имя>» — сотрудник с самой большой зарплатой (при равенстве — тот, кто раньше во вводе).",
    "lang": "javascript",
    "solution": "class Employee {\n  constructor(name, base) {\n    this.name = name;\n    this.base = base;\n  }\n  salary() {\n    return this.base;\n  }\n  info() {\n    return this.name + ': ' + this.salary();\n  }\n}\nclass Manager extends Employee {\n  constructor(name, base, team) {\n    super(name, base);\n    this.team = team;\n  }\n  salary() {\n    return this.base + 5000 * this.team;\n  }\n}\nclass Intern extends Employee {\n  salary() {\n    return Math.round(this.base * 0.6);\n  }\n}\n\nconst staff = [];\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (!line.trim()) continue;\n  const [type, name, base, team] = line.split(' ');\n  if (type === 'manager') staff.push(new Manager(name, Number(base), Number(team)));\n  else if (type === 'intern') staff.push(new Intern(name, Number(base)));\n  else staff.push(new Employee(name, Number(base)));\n}\nfor (const e of staff) console.log(e.info());\nconst total = staff.reduce((sum, e) => sum + e.salary(), 0);\nconsole.log('Фонд оплаты: ' + total);\nconst top = staff.reduce((best, e) => (e.salary() > best.salary() ? e : best));\nconsole.log('Больше всех: ' + top.name);",
    "method": "Метод info общий и вызывает this.salary(), а какая версия salary сработает, зависит от класса объекта. Поэтому суммирование и поиск максимума работают со списком разных сотрудников одинаково — без проверок типа. Intern не пишет свой конструктор: он наследуется от Employee.",
    "tests": [
     {
      "input": "employee Анна 50000\nmanager Борис 80000 3\nintern Вика 30000",
      "expected": "Анна: 50000\nБорис: 95000\nВика: 18000\nФонд оплаты: 163000\nБольше всех: Борис"
     },
     {
      "input": "intern Петя 25001",
      "expected": "Петя: 15001\nФонд оплаты: 15001\nБольше всех: Петя"
     },
     {
      "input": "manager Ира 70000 0\nemployee Олег 90000\nmanager Лев 60000 7",
      "expected": "Ира: 70000\nОлег: 90000\nЛев: 95000\nФонд оплаты: 255000\nБольше всех: Лев"
     }
    ]
   },
   {
    "q": "Своя ошибка валидации. Создайте класс ValidationError extends Error с дополнительным полем field (имя поля) и this.name = 'ValidationError'. Функция validate(name, age, email) по очереди проверяет поля и бросает ValidationError при первой ошибке:\n- имя пустое (или из одних пробелов) — поле name, сообщение «пустое имя»;\n- возраст не целое число от 0 до 150 — поле age, «недопустимый возраст» (проверка целого: Math.floor(n) === n; для текста Number даёт NaN, и проверка не проходит);\n- в email нет символа @ — поле email, «нет символа @».\nЛовите только ValidationError (проверка instanceof), остальные ошибки пробрасывайте дальше.\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — «имя;возраст;email» (три части через точку с запятой; имя может быть пустым).\n\nВыходные данные:\nДля каждой строки — «OK: <имя>», если всё верно, или «Ошибка в поле <field>: <сообщение>».\nПоследняя строка — «Корректных: <N> из <M>», где M — число строк.",
    "lang": "javascript",
    "solution": "class ValidationError extends Error {\n  constructor(field, message) {\n    super(message);\n    this.name = 'ValidationError';\n    this.field = field;\n  }\n}\n\nfunction validate(name, age, email) {\n  if (!name.trim()) throw new ValidationError('name', 'пустое имя');\n  const n = Number(age);\n  if (Math.floor(n) !== n || n < 0 || n > 150) throw new ValidationError('age', 'недопустимый возраст');\n  if (!email.includes('@')) throw new ValidationError('email', 'нет символа @');\n}\n\nlet ok = 0;\nlet total = 0;\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (!line.trim()) continue;\n  total++;\n  const [name, age, email] = line.split(';');\n  try {\n    validate(name, age, email);\n    console.log('OK: ' + name);\n    ok++;\n  } catch (e) {\n    if (e instanceof ValidationError) {\n      console.log('Ошибка в поле ' + e.field + ': ' + e.message);\n    } else {\n      throw e;\n    }\n  }\n}\nconsole.log('Корректных: ' + ok + ' из ' + total);",
    "method": "Наследуясь от Error, мы получаем message и стек вызовов, а super(message) передаёт текст родителю. Дополнительное поле field помогает понять, что исправлять. instanceof отличает ошибки валидации от неожиданных — их нельзя «проглатывать», поэтому они пробрасываются дальше через throw e.",
    "tests": [
     {
      "input": "Анна;25;anna@mail.ru\n;30;x@y.z\nБорис;abc;b@b.b",
      "expected": "OK: Анна\nОшибка в поле name: пустое имя\nОшибка в поле age: недопустимый возраст\nКорректных: 1 из 3"
     },
     {
      "input": "Вика;20;vika.mail.ru",
      "expected": "Ошибка в поле email: нет символа @\nКорректных: 0 из 1"
     },
     {
      "input": "Олег;151;o@o.o\nИра;0;ira@site.com\nЛев;33.5;lev@x.ru\nМакс;40;max@x.ru",
      "expected": "Ошибка в поле age: недопустимый возраст\nOK: Ира\nОшибка в поле age: недопустимый возраст\nOK: Макс\nКорректных: 2 из 4"
     }
    ]
   },
   {
    "q": "Список задач на классах (проверяется вручную, в браузере).\n\nЧто сделать:\n1) Сделайте страницу с формой (поле ввода и кнопка «Добавить»), списком <ul> и строкой «Осталось: N».\n2) Класс Task: поля title и done (по умолчанию false), метод toggle() — переключает done.\n3) Класс TodoList: получает в конструкторе элемент ul (и элемент для счётчика), хранит задачи в приватном массиве #tasks и имеет методы add(title), toggle(index), remove(index), геттер remaining (сколько задач не выполнено) и метод render(), который заново рисует список.\n4) Клик по задаче переключает её состояние (выполненные — зачёркнуты), кнопка «×» в задаче удаляет её. Обработчик клика объявите полем-стрелкой (onClick = (e) => {...}), чтобы не потерять this.\n\nРезультат:\nЗадачи добавляются из формы, по клику зачёркиваются и обратно, кнопка «×» удаляет задачу, а число «Осталось» всегда равно количеству незачёркнутых задач.",
    "lang": "html",
    "check": false,
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Задачи</title>\n  <style>\n    .done { text-decoration: line-through; color: gray; }\n    li { cursor: pointer; }\n  </style>\n</head>\n<body>\n  <form id=\"form\"><input id=\"title\" placeholder=\"Новая задача\"> <button>Добавить</button></form>\n  <ul id=\"list\"></ul>\n  <p>Осталось: <span id=\"left\">0</span></p>\n  <script>\n    class Task {\n      constructor(title, done = false) {\n        this.title = title;\n        this.done = done;\n      }\n      toggle() {\n        this.done = !this.done;\n      }\n    }\n\n    class TodoList {\n      #tasks = [];\n      constructor(ul, counter) {\n        this.ul = ul;\n        this.counter = counter;\n        this.ul.addEventListener('click', this.onClick);\n      }\n      add(title) {\n        this.#tasks.push(new Task(title));\n        this.render();\n      }\n      toggle(index) {\n        this.#tasks[index].toggle();\n        this.render();\n      }\n      remove(index) {\n        this.#tasks.splice(index, 1);\n        this.render();\n      }\n      get remaining() {\n        return this.#tasks.filter((t) => !t.done).length;\n      }\n      onClick = (e) => {\n        const li = e.target.closest('li');\n        if (!li) return;\n        const index = Number(li.dataset.index);\n        if (e.target.closest('button')) this.remove(index);\n        else this.toggle(index);\n      };\n      render() {\n        this.ul.innerHTML = '';\n        this.#tasks.forEach((task, i) => {\n          const li = document.createElement('li');\n          li.dataset.index = i;\n          li.textContent = task.title + ' ';\n          if (task.done) li.classList.add('done');\n          const btn = document.createElement('button');\n          btn.textContent = '×';\n          li.append(btn);\n          this.ul.append(li);\n        });\n        this.counter.textContent = this.remaining;\n      }\n    }\n\n    const todo = new TodoList(document.querySelector('#list'), document.querySelector('#left'));\n    document.querySelector('#form').addEventListener('submit', (e) => {\n      e.preventDefault();\n      const input = document.querySelector('#title');\n      if (input.value.trim()) todo.add(input.value.trim());\n      input.value = '';\n    });\n  </script>\n</body>\n</html>",
    "method": "Данные (массив задач) спрятаны в приватном поле, а изменять их можно только методами, которые сразу вызывают render — так интерфейс всегда соответствует данным. Один обработчик на ul использует делегирование событий. onClick объявлен полем-стрелкой, поэтому this внутри всегда указывает на объект TodoList, даже когда функцию вызывает браузер."
   }
  ],
  "quiz": [
   {
    "q": "Что произойдёт при вызове класса без new: const u = User('Анна');?",
    "o": [
     "Создастся объект",
     "Вернётся undefined",
     "TypeError: класс нельзя вызвать без new",
     "Создастся глобальная переменная name"
    ],
    "a": 2,
    "e": "Конструктор класса можно вызвать только через new, иначе TypeError."
   },
   {
    "q": "Где хранятся методы, объявленные в теле класса?",
    "o": [
     "Копируются в каждый экземпляр",
     "В прототипе класса, общие для всех экземпляров",
     "В глобальном объекте",
     "В статическом поле methods"
    ],
    "a": 1,
    "e": "Методы лежат в Класс.prototype, поэтому anna.greet === boris.greet."
   },
   {
    "q": "Что вернёт typeof User, если User объявлен через class?",
    "o": [
     "'class'",
     "'object'",
     "'function'",
     "'undefined'"
    ],
    "a": 2,
    "e": "Класс в JavaScript — особая функция-конструктор."
   },
   {
    "q": "Как прочитать геттер get fullName() {...} у объекта p?",
    "o": [
     "p.fullName()",
     "p.fullName",
     "p.get('fullName')",
     "p.getFullName()"
    ],
    "a": 1,
    "e": "Геттер вызывается при обычном чтении свойства, без скобок."
   },
   {
    "q": "Как вызвать статический метод fromString класса User?",
    "o": [
     "new User().fromString(s)",
     "User.fromString(s)",
     "User.prototype.fromString(s)",
     "this.fromString(s) в любом месте"
    ],
    "a": 1,
    "e": "Статические члены принадлежат самому классу и вызываются через его имя."
   },
   {
    "q": "Что будет при обращении acc.#balance снаружи класса?",
    "o": [
     "undefined",
     "Значение баланса",
     "SyntaxError — приватное поле недоступно вне класса",
     "0"
    ],
    "a": 2,
    "e": "Поля с # доступны только внутри тела класса; обращение снаружи — ошибка ещё на этапе разбора кода."
   },
   {
    "q": "Что обязан сделать конструктор дочернего класса перед использованием this?",
    "o": [
     "Вызвать super(...)",
     "Вызвать this.constructor()",
     "Объявить все поля",
     "Ничего"
    ],
    "a": 0,
    "e": "До вызова super(...) объект ещё не создан, и обращение к this вызывает ReferenceError."
   },
   {
    "q": "class Dog extends Animal {}; const d = new Dog('Рекс'); Что вернёт d instanceof Animal?",
    "o": [
     "false",
     "true",
     "undefined",
     "Ошибку"
    ],
    "a": 1,
    "e": "instanceof учитывает всю цепочку наследования: собака тоже является животным."
   },
   {
    "q": "Как в переопределённом методе speak() вызвать версию родителя?",
    "o": [
     "parent.speak()",
     "Animal.speak()",
     "super.speak()",
     "this.super()"
    ],
    "a": 2,
    "e": "super.method() вызывает метод родительского класса для текущего объекта."
   },
   {
    "q": "Метод obj.handle передали в addEventListener, и внутри this оказался не obj. Какое решение верное?",
    "o": [
     "Объявить handle полем-стрелкой: handle = () => {...}",
     "Сделать handle статическим",
     "Переименовать handle",
     "Добавить return this"
    ],
    "a": 0,
    "e": "Стрелочная функция берёт this из места создания — из экземпляра; также подходят bind или обёртка () => obj.handle()."
   }
  ]
 },
 {
  "id": "js-13",
  "body": "\n## Что такое Node.js\nДо сих пор наш JavaScript работал в браузере: менял страницу, реагировал на клики, отправлял запросы через fetch. Но JavaScript — это просто язык, и выполнять его можно не только в браузере. **Node.js** — это среда выполнения JavaScript **вне браузера**: на вашем компьютере или на сервере.\n\nNode.js построен на движке **V8** — том же, что выполняет JavaScript в Chrome. К движку добавлены возможности, которых нет в браузере:\n\n- работа с **файлами и папками** (модуль `fs`);\n- создание **веб-серверов** и работа с сетью (`http`, `net`);\n- запуск других программ, доступ к переменным окружения и аргументам командной строки (`process`, `child_process`);\n- огромная экосистема пакетов **npm**.\n\nЗато в Node.js **нет** того, что связано со страницей: объектов `window`, `document`, DOM, `alert`, `prompt`. Язык тот же, окружение — другое.\n\nНа Node.js пишут серверы и API (Express, Fastify, NestJS), инструменты разработчика (сборщики Vite и webpack, линтер ESLint, Prettier), консольные утилиты, скрипты автоматизации и даже настольные приложения (Electron — на нём сделан VS Code).\n\n## Установка и первый запуск\nNode.js скачивают с официального сайта nodejs.org — выбирайте версию **LTS** (Long Term Support, долгосрочная поддержка): она стабильна и подходит для обучения и работы. Вместе с Node.js устанавливается менеджер пакетов **npm**. Проверить установку можно в терминале:\n\n```bash\nnode --version    # v22.11.0 (у вас может быть другая версия)\nnpm --version     # 10.9.0\n```\n\nСоздайте файл `hello.js`:\n\n```javascript\nconst name = 'мир';\nconsole.log('Привет, ' + name + '!');\nconsole.log(2 + 3);\n```\n\nи запустите его командой `node` с именем файла:\n\n```bash\nnode hello.js\n# Привет, мир!\n# 5\n```\n\n`console.log` в Node.js печатает прямо в терминал. Если запустить `node` без файла, откроется **REPL** — интерактивная консоль, где можно вводить выражения и сразу видеть результат (как консоль браузера). Выход — `.exit` или дважды Ctrl+C.\n\n```bash\nnode\n> 2 ** 10\n1024\n> [1, 2, 3].map(x => x * 2)\n[ 2, 4, 6 ]\n> .exit\n```\n\n> Для автоматического перезапуска скрипта при изменении файла используйте node --watch app.js — удобно во время разработки.\n\n## Глобальные объекты Node.js\nВместо `window` в Node.js глобальный объект называется `global`. Универсальное имя, работающее везде (и в браузере, и в Node.js), — `globalThis`. Многие привычные вещи доступны и здесь: `console`, `setTimeout`, `setInterval`, `fetch` (с Node.js 18), `URL`, `JSON`, `Math`, `Promise`.\n\nСамый важный глобальный объект Node.js — `process`: информация о текущем запущенном процессе.\n\n### process.argv: аргументы командной строки\nМассив `process.argv` содержит аргументы, с которыми запустили программу. Первые два элемента — путь к `node` и путь к скрипту, а ваши аргументы начинаются с индекса 2:\n\n```javascript\n// greet.js\nconsole.log(process.argv);\nconst args = process.argv.slice(2);\nconsole.log('Привет, ' + (args[0] || 'гость'));\n```\n\n```bash\nnode greet.js Анна --loud\n# [ '/usr/bin/node', '/home/user/greet.js', 'Анна', '--loud' ]\n# Привет, Анна\n```\n\nВсе аргументы приходят **строками**: `node calc.js 2 3` даст `['2', '3']`, и для сложения их надо превратить в числа через `Number()`. Флаги вида `--name Анна` или `--verbose` разбирают вручную или встроенной функцией `parseArgs` из модуля `node:util`; в больших утилитах используют пакеты commander или yargs.\n\n### process.env: переменные окружения\n`process.env` — объект с переменными окружения. В них принято хранить настройки, которые отличаются на разных машинах: порт сервера, адрес базы данных, секретные ключи. Значения всегда строки (или `undefined`, если переменная не задана).\n\n```javascript\nconst port = Number(process.env.PORT) || 3000;\nconst mode = process.env.NODE_ENV ?? 'development';\nconsole.log('Порт: ' + port + ', режим: ' + mode);\n```\n\n```bash\nPORT=8080 NODE_ENV=production node server.js   # Linux / macOS\n# Порт: 8080, режим: production\n```\n\nЧасто переменные хранят в файле `.env` (строки вида `PORT=8080`). Node.js 20+ умеет загружать его сам: `node --env-file=.env app.js`. Файл `.env` с секретами **никогда** не добавляют в git.\n\n### Код завершения\nПрограмма сообщает операционной системе, успешно ли она завершилась, **кодом выхода**: 0 — успех, любое другое число — ошибка. Это важно для скриптов и CI: по коду система понимает, что что-то пошло не так.\n\n```javascript\nif (process.argv.length < 3) {\n  console.error('Использование: node app.js <файл>');\n  process.exit(1);           // завершить с кодом ошибки\n}\n```\n\n`console.error` пишет в поток ошибок (stderr), а не в обычный вывод (stdout). Ещё полезны `process.cwd()` — текущая рабочая папка и `process.platform` — операционная система (`'win32'`, `'linux'`, `'darwin'`).\n\n## Модули в Node.js\nВ Node.js есть две системы модулей. Исторически первая — **CommonJS**: `require` для импорта и `module.exports` для экспорта.\n\n```javascript\n// math.js (CommonJS)\nfunction sum(a, b) { return a + b; }\nmodule.exports = { sum };\n\n// app.js\nconst { sum } = require('./math');   // расширение можно не писать\nconst fs = require('fs');             // встроенный модуль\nconsole.log(sum(2, 3));               // 5\n```\n\nСовременный способ — **ES-модули**, те же `import`/`export`, что в браузере. Чтобы Node.js воспринимал файлы `.js` как ES-модули, в `package.json` указывают `\"type\": \"module\"`, либо дают файлам расширение `.mjs`.\n\n```javascript\n// app.js при \"type\": \"module\"\nimport { readFile } from 'node:fs/promises';\nimport { sum } from './math.js';      // в ESM расширение обязательно\nconsole.log(sum(2, 3));\n```\n\nВстроенные модули рекомендуется импортировать с префиксом `node:` (`node:fs`, `node:path`) — так сразу видно, что это часть Node.js, а не пакет из npm. В CommonJS доступны переменные `__dirname` (папка текущего файла) и `__filename`; в ES-модулях вместо них есть `import.meta.dirname` и `import.meta.filename` (Node.js 20.11+).\n\n## Модуль path: работа с путями\nПути в Windows пишутся через `\\`, а в Linux и macOS — через `/`. Склеивать пути вручную строками ненадёжно. Модуль `path` делает это правильно для текущей системы:\n\n```javascript\nimport path from 'node:path';\n\nconsole.log(path.join('src', 'utils', 'format.js')); // src/utils/format.js\nconsole.log(path.join('/app', 'src', '..', 'public')); // /app/public — '..' сокращается\nconsole.log(path.basename('/home/anna/report.pdf'));   // report.pdf\nconsole.log(path.extname('photo.backup.jpg'));        // .jpg\nconsole.log(path.dirname('/home/anna/report.pdf'));    // /home/anna\nconsole.log(path.resolve('data', 'users.json'));      // абсолютный путь от текущей папки\n```\n\n`path.join` соединяет части через правильный разделитель и **нормализует** путь: убирает лишние `/`, сегменты `.` (текущая папка) и обрабатывает `..` (папка выше). `path.resolve` строит **абсолютный** путь.\n\n## Модуль fs: файловая система\nМодуль `fs` (file system) читает и пишет файлы, создаёт папки, получает информацию о файлах. У большинства функций есть три варианта:\n\n- синхронный: `fs.readFileSync` — блокирует программу до окончания операции; удобно в простых скриптах;\n- на колбэках: `fs.readFile(path, callback)` — старый стиль;\n- на промисах: `fs.promises.readFile` или `import { readFile } from 'node:fs/promises'` — современный стиль с `async/await`.\n\n```javascript\nimport { readFile, writeFile, appendFile, mkdir, readdir } from 'node:fs/promises';\n\nconst text = await readFile('notes.txt', 'utf8');  // без 'utf8' получите Buffer (байты)\nconsole.log(text.split('\\n').length + ' строк');\n\nawait writeFile('out.txt', 'Привет!\\n');           // создать или перезаписать\nawait appendFile('out.txt', 'Ещё строка\\n');       // дописать в конец\nawait mkdir('logs', { recursive: true });           // создать папку (и родителей)\nconst files = await readdir('.');                   // список файлов в папке\nconsole.log(files);\n```\n\nРабота с JSON — очень частая задача: прочитать файл, разобрать `JSON.parse`, изменить, сохранить обратно `JSON.stringify` (третий аргумент — отступ для красивого форматирования):\n\n```javascript\nconst data = JSON.parse(await readFile('users.json', 'utf8'));\ndata.push({ name: 'Анна', age: 25 });\nawait writeFile('users.json', JSON.stringify(data, null, 2));\n```\n\nОшибки (например, файла нет) обрабатывают через `try/catch`. У ошибки есть свойство `code`: `'ENOENT'` — файл не найден, `'EACCES'` — нет прав.\n\n```javascript\ntry {\n  await readFile('missing.txt', 'utf8');\n} catch (err) {\n  if (err.code === 'ENOENT') console.log('Файл не найден');\n  else throw err;\n}\n```\n\n## Событийный цикл и неблокирующий ввод-вывод\nNode.js выполняет ваш JavaScript в **одном потоке**. Как же сервер обслуживает тысячи клиентов одновременно? Секрет в **неблокирующем вводе-выводе**: пока файл читается с диска или ждётся ответ базы данных, Node.js не стоит на месте, а выполняет другой код. Когда операция завершается, её колбэк (или продолжение после `await`) ставится в очередь и выполняется **событийным циклом** (event loop) — тем же механизмом, что вы видели в уроке про асинхронность.\n\n```javascript\nimport { readFile } from 'node:fs/promises';\n\nconsole.log('1: начинаем читать');\nreadFile('big.txt', 'utf8').then(() => console.log('3: файл прочитан'));\nconsole.log('2: продолжаем работу, не дожидаясь');\n// 1: начинаем читать\n// 2: продолжаем работу, не дожидаясь\n// 3: файл прочитан\n```\n\nОтсюда главное правило Node.js: **не блокируйте событийный цикл**. Синхронные функции (`readFileSync`) и долгие вычисления в обработчике запроса заставляют ждать всех остальных клиентов. В скрипте, который запускается один раз, `readFileSync` допустим, а на сервере используйте асинхронные версии.\n\n## События: EventEmitter\nМногие объекты Node.js (сервер, потоки, процесс) сообщают о происходящем через **события**, как элементы DOM в браузере. Основа — класс `EventEmitter` из модуля `node:events`: подписка методом `on`, генерация события методом `emit`, однократная подписка — `once`.\n\n```javascript\nimport { EventEmitter } from 'node:events';\n\nclass Shop extends EventEmitter {\n  buy(item) {\n    this.emit('purchase', item, 1);   // сообщить подписчикам\n  }\n}\n\nconst shop = new Shop();\nshop.on('purchase', (item, qty) => console.log('Куплено: ' + item + ' x' + qty));\nshop.once('purchase', () => console.log('Первая покупка!'));\n\nshop.buy('чай');\n// Куплено: чай x1\n// Первая покупка!\nshop.buy('кофе');\n// Куплено: кофе x1\n```\n\nВнутри `EventEmitter` устроен просто: объект хранит для каждого имени события массив функций-обработчиков, а `emit` по очереди вызывает их с переданными аргументами. Отписаться можно методом `off(имя, функция)`.\n\n## Простой веб-сервер: модуль http\nВстроенный модуль `http` позволяет за несколько строк создать веб-сервер. Функция-обработчик вызывается на **каждый** запрос и получает два объекта: `req` (запрос: метод, адрес, заголовки) и `res` (ответ, который мы формируем).\n\n```javascript\nimport http from 'node:http';\n\nconst server = http.createServer((req, res) => {\n  if (req.method === 'GET' && req.url === '/') {\n    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });\n    res.end('Главная страница');\n  } else if (req.method === 'GET' && req.url === '/api/time') {\n    res.writeHead(200, { 'Content-Type': 'application/json' });\n    res.end(JSON.stringify({ time: new Date().toISOString() }));\n  } else {\n    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });\n    res.end('Не найдено');\n  }\n});\n\nserver.listen(3000, () => {\n  console.log('Сервер запущен: http://localhost:3000');\n});\n```\n\nЗапустите `node server.js` и откройте адрес в браузере. Сервер работает, пока вы не остановите его клавишами Ctrl+C. Выбор ответа по методу и адресу называется **маршрутизацией** (routing). В реальных проектах её удобнее делать фреймворком, например Express, но знать, как это устроено внутри, полезно.\n\n## npm и package.json\n**npm** (Node Package Manager) — менеджер пакетов: он скачивает чужие библиотеки из реестра npmjs.com и следит за зависимостями проекта. Сведения о проекте хранятся в файле **package.json** в его корне. Создать его можно командой:\n\n```bash\nnpm init -y        # создать package.json со значениями по умолчанию\n```\n\n```text\n{\n  \"name\": \"my-app\",\n  \"version\": \"1.0.0\",\n  \"type\": \"module\",\n  \"scripts\": {\n    \"start\": \"node src/index.js\",\n    \"dev\": \"node --watch src/index.js\",\n    \"test\": \"node --test\"\n  },\n  \"dependencies\": {\n    \"express\": \"^4.21.0\"\n  },\n  \"devDependencies\": {\n    \"eslint\": \"^9.0.0\"\n  }\n}\n```\n\n### Установка пакетов\n```bash\nnpm install express          # добавить в dependencies\nnpm install -D eslint        # добавить в devDependencies (нужен только при разработке)\nnpm install                  # установить всё, что перечислено в package.json\nnpm uninstall express        # удалить пакет\n```\n\nПакеты попадают в папку **node_modules**. Она бывает огромной, её **не добавляют в git** (пишут в `.gitignore`): любой может восстановить её командой `npm install`. Файл **package-lock.json** фиксирует точные версии всех установленных пакетов, чтобы у всех разработчиков проект собирался одинаково, — его в git добавляют.\n\nПосле установки пакет подключается по «голому» имени — Node.js сам найдёт его в node_modules:\n\n```javascript\nimport express from 'express';\n```\n\n### Версии пакетов (semver)\nВерсии пакетов записываются по правилам **семантического версионирования**: `МАЖОР.МИНОР.ПАТЧ`, например `4.21.0`. ПАТЧ растёт при исправлении ошибок, МИНОР — при добавлении возможностей без поломок, МАЖОР — при несовместимых изменениях. Символ перед версией задаёт допустимый диапазон:\n\n- `^4.21.0` — любые версии `4.x.x`, не меньше `4.21.0` (мажорная версия фиксирована) — вариант по умолчанию;\n- `~4.21.0` — только патчи: `4.21.x`;\n- `4.21.0` — ровно эта версия.\n\n### Скрипты npm и npx\nРаздел `scripts` хранит команды проекта. Запускают их через `npm run имя`; для `start` и `test` слово `run` можно опустить:\n\n```bash\nnpm start          # node src/index.js\nnpm run dev        # node --watch src/index.js\nnpm test\n```\n\nКоманда `npx` запускает утилиту из пакета без глобальной установки: `npx serve .` поднимет локальный сервер для статических файлов, `npx eslint .` проверит код.\n\n## Типичные ошибки\n- **Использование document или window в Node.js.** `ReferenceError: document is not defined` — в Node.js нет DOM.\n- **Аргументы как числа.** `process.argv` и `process.env` содержат строки — не забывайте `Number()`.\n- **Смешивание require и import.** В ES-модуле (`\"type\": \"module\"`) `require` не определён, а в CommonJS нельзя писать `import ... from`.\n- **Пути относительно не той папки.** Относительный путь в `readFile('data.json')` считается от **текущей папки терминала** (`process.cwd()`), а не от файла скрипта. Используйте `path.join(import.meta.dirname, 'data.json')` или `__dirname`.\n- **Забыли кодировку.** `readFile('a.txt')` без `'utf8'` возвращает Buffer, а не строку.\n- **node_modules в git.** Добавьте папку в `.gitignore`.\n- **Блокирующий код на сервере.** Синхронные операции и тяжёлые циклы в обработчике запросов замедляют всех клиентов.\n\n## Итоги\n- Node.js — среда выполнения JavaScript на движке V8 вне браузера: файлы, сеть, процессы, но без DOM.\n- `node file.js` запускает скрипт, `node` без аргументов — REPL.\n- `process.argv` — аргументы (с индекса 2), `process.env` — переменные окружения, `process.exit(code)` — код выхода.\n- Модули: CommonJS (`require`/`module.exports`) и ES-модули (`import`/`export`, `\"type\": \"module\"`).\n- `path` — безопасная работа с путями, `fs/promises` — файлы, `events` — EventEmitter, `http` — веб-сервер.\n- Node.js однопоточный, но не блокируется на вводе-выводе благодаря событийному циклу.\n- npm: `package.json`, `npm install`, `node_modules`, `package-lock.json`, semver, `npm run`, `npx`.\n",
  "tasks": [
   {
    "q": "Сумма аргументов командной строки. В Node.js аргументы лежат в массиве process.argv: [путь к node, путь к скрипту, аргументы...]. Здесь массив смоделирован: стартовый код разбивает строку команды по пробелам (argv) и берёт аргументы через slice(2) (args). Проверьте аргументы и посчитайте сумму.\n\nВходные данные:\nОдна строка — команда запуска вида «node sum.js A B C ...»: после «node sum.js» идут от 0 до 10 аргументов через один пробел (числа или произвольные слова).\n\nВыходные данные:\nОдна строка:\n«Использование: node sum.js <числа>», если аргументов нет;\n«Ошибка: <X> — не число», где X — первый аргумент, который не является числом (Number(X) даёт NaN);\nиначе «Сумма: <сумма всех аргументов>».",
    "lang": "javascript",
    "starter": "const argv = prompt().split(' ');\nconst args = argv.slice(2);\n",
    "solution": "const argv = prompt().split(' ');\nconst args = argv.slice(2);\n\nif (args.length === 0) {\n  console.log('Использование: node sum.js <числа>');\n} else {\n  const bad = args.find((a) => Number.isNaN(Number(a)));\n  if (bad !== undefined) {\n    console.log('Ошибка: ' + bad + ' — не число');\n  } else {\n    const sum = args.reduce((s, a) => s + Number(a), 0);\n    console.log('Сумма: ' + sum);\n  }\n}",
    "method": "Первые два элемента argv — служебные, поэтому аргументы берём через slice(2). Все аргументы — строки: без Number() «+» склеил бы их. find ищет первый аргумент, который не превращается в число. В настоящей утилите после сообщения об ошибке вызывают process.exit(1).",
    "tests": [
     {
      "input": "node sum.js 2 3 10",
      "expected": "Сумма: 15"
     },
     {
      "input": "node sum.js",
      "expected": "Использование: node sum.js <числа>"
     },
     {
      "input": "node sum.js 5 abc 7 x",
      "expected": "Ошибка: abc — не число"
     }
    ]
   },
   {
    "q": "Разбор флагов. Напишите упрощённый парсер аргументов командной строки. Аргументы — всё после «node app.js». Правила разбора (идём слева направо):\n- «--key value» — флаг key со строковым значением value, если следующий аргумент существует и не начинается с «-» (тогда value пропускаем);\n- иначе «--key» — флаг key со значением true;\n- «-abc» (один дефис) — каждая буква после дефиса становится флагом со значением true (a, b, c);\n- остальные аргументы — позиционные.\n\nВходные данные:\nОдна строка — команда «node app.js ...» с аргументами через один пробел (аргументов от 0 до 10).\n\nВыходные данные:\nДве строки:\n«флаги: » + JSON.stringify(объект флагов) — ключи в порядке появления, например флаги: {\"out\":\"dist\",\"minify\":true};\n«позиционные: » + JSON.stringify(массив позиционных аргументов), например позиционные: [\"build\"].",
    "lang": "javascript",
    "solution": "const args = prompt().split(' ').slice(2).filter((a) => a !== '');\nconst flags = {};\nconst positional = [];\n\nfor (let i = 0; i < args.length; i++) {\n  const a = args[i];\n  if (a.startsWith('--')) {\n    const key = a.slice(2);\n    const next = args[i + 1];\n    if (next !== undefined && !next.startsWith('-')) {\n      flags[key] = next;\n      i++;\n    } else {\n      flags[key] = true;\n    }\n  } else if (a.startsWith('-') && a.length > 1) {\n    for (const ch of a.slice(1)) flags[ch] = true;\n  } else {\n    positional.push(a);\n  }\n}\nconsole.log('флаги: ' + JSON.stringify(flags));\nconsole.log('позиционные: ' + JSON.stringify(positional));",
    "method": "Идём по аргументам циклом for с индексом, чтобы при флаге со значением можно было «съесть» следующий аргумент (i++). Короткие флаги разворачиваем по буквам. В Node.js для этого есть parseArgs из node:util или пакеты commander/yargs, но устройство у них то же.",
    "tests": [
     {
      "input": "node app.js build --out dist --minify -v src/index.js",
      "expected": "флаги: {\"out\":\"dist\",\"minify\":true,\"v\":true}\nпозиционные: [\"build\",\"src/index.js\"]"
     },
     {
      "input": "node app.js",
      "expected": "флаги: {}\nпозиционные: []"
     },
     {
      "input": "node app.js -abc --port 8080 file1 file2 --debug",
      "expected": "флаги: {\"a\":true,\"b\":true,\"c\":true,\"port\":\"8080\",\"debug\":true}\nпозиционные: [\"file1\",\"file2\"]"
     }
    ]
   },
   {
    "q": "Своя path.join. Склейте части пути через «/» и нормализуйте результат, как path.join в Linux:\n- несколько «/» подряд превращаются в один;\n- сегменты «.» убираются;\n- «..» удаляет предыдущий сегмент; если удалять нечего: у относительного пути «..» остаётся в результате, а у абсолютного выше корня не подняться (просто пропускаем).\nПуть абсолютный, если первая часть начинается с «/».\n\nВходные данные:\nОдна строка — от 1 до 10 частей пути через пробел (сами части пробелов не содержат).\n\nВыходные данные:\nОдна строка — нормализованный путь, например src/utils/format.js или /app/public/img/logo.png. Если получился пустой относительный путь — «.», пустой абсолютный — «/».",
    "lang": "javascript",
    "solution": "const parts = prompt().split(' ').filter(Boolean);\nconst absolute = parts.length > 0 && parts[0].startsWith('/');\nconst segs = parts.join('/').split('/');\nconst out = [];\nfor (const s of segs) {\n  if (s === '' || s === '.') continue;\n  if (s === '..') {\n    if (out.length && out[out.length - 1] !== '..') out.pop();\n    else if (!absolute) out.push('..');\n  } else {\n    out.push(s);\n  }\n}\nlet result = out.join('/');\nif (absolute) result = '/' + result;\nconsole.log(result || '.');",
    "method": "Сначала склеиваем всё через «/» и снова делим — так лишние слэши дают пустые сегменты, которые мы пропускаем. «..» удаляет последний обычный сегмент; если удалять нечего, в относительном пути «..» сохраняется, а в абсолютном просто игнорируется. Признак абсолютного пути запоминаем заранее и возвращаем ведущий «/» в конце.",
    "tests": [
     {
      "input": "src utils format.js",
      "expected": "src/utils/format.js"
     },
     {
      "input": "/app src .. public ./img//logo.png",
      "expected": "/app/public/img/logo.png"
     },
     {
      "input": "a .. .. b",
      "expected": "../b"
     }
    ]
   },
   {
    "q": "Разбор файла .env. Файл .env хранит настройки в строках вида KEY=VALUE. Разберите его в объект:\n- пустые строки и строки, начинающиеся с #, пропускайте;\n- делите строку только по ПЕРВОМУ знаку = (остальные = остаются в значении);\n- пробелы вокруг ключа и значения убирайте;\n- если значение заключено в одинаковые кавычки (одинарные или двойные), снимите их.\n\nВходные данные:\nСодержимое файла .env — от 1 до 10 строк до конца ввода (удобно взять весь ввод из переменной input и разбить по \"\\n\").\n\nВыходные данные:\nПять строк:\n«Переменных: <число разобранных переменных>»\n«PORT: <число из PORT>» — если PORT нет или это не число, то 3000\n«NODE_ENV: <значение>» — по умолчанию development\n«DEBUG: true» только если значение DEBUG — строка true, иначе «DEBUG: false»\n«DB_URL: <значение>» или «DB_URL: не задан».",
    "lang": "javascript",
    "solution": "const env = {};\nfor (const raw of input.split('\\n')) {\n  const line = raw.trim();\n  if (!line || line.startsWith('#')) continue;\n  const eq = line.indexOf('=');\n  if (eq === -1) continue;\n  const key = line.slice(0, eq).trim();\n  let value = line.slice(eq + 1).trim();\n  if (value.length >= 2 && (value[0] === '\"' || value[0] === \"'\") && value[value.length - 1] === value[0]) {\n    value = value.slice(1, -1);\n  }\n  env[key] = value;\n}\n\nconst port = Number(env.PORT) || 3000;\nconsole.log('Переменных: ' + Object.keys(env).length);\nconsole.log('PORT: ' + port);\nconsole.log('NODE_ENV: ' + (env.NODE_ENV ?? 'development'));\nconsole.log('DEBUG: ' + (env.DEBUG === 'true'));\nconsole.log('DB_URL: ' + (env.DB_URL ?? 'не задан'));",
    "method": "indexOf('=') находит первый знак равенства, поэтому значение вроде строки подключения с = внутри не ломается. Переменные окружения — всегда строки: порт переводим Number() с запасным значением через ||, а DEBUG сравниваем со строкой 'true'. Оператор ?? подставляет значение по умолчанию, только если переменная не задана.",
    "tests": [
     {
      "input": "# настройки\nPORT=8080\nNODE_ENV=production\n\nDEBUG=true\nDB_URL=\"postgres://user:pass@localhost/db?ssl=true\"",
      "expected": "Переменных: 4\nPORT: 8080\nNODE_ENV: production\nDEBUG: true\nDB_URL: postgres://user:pass@localhost/db?ssl=true"
     },
     {
      "input": "# пусто\n\n",
      "expected": "Переменных: 0\nPORT: 3000\nNODE_ENV: development\nDEBUG: false\nDB_URL: не задан"
     },
     {
      "input": "  PORT = abc  \nDEBUG='false'\nSECRET='a=b=c'\nNODE_ENV=test",
      "expected": "Переменных: 4\nPORT: 3000\nNODE_ENV: test\nDEBUG: false\nDB_URL: не задан"
     }
    ]
   },
   {
    "q": "Свой EventEmitter. Реализуйте класс EventEmitter с методами:\n- on(event, fn) — подписать обработчик;\n- once(event, fn) — подписать обработчик, который сработает только один раз;\n- off(event, fn) — отписать обработчик;\n- emit(event, ...args) — вызвать обработчики события в порядке подписки и вернуть true, если они были, иначе false.\nОбработчик с именем ИМЯ выводит «ИМЯ: <аргументы через пробел>». Для одного имени используйте одну и ту же функцию (храните их в объекте), чтобы off мог её найти.\n\nВходные данные:\nОт 1 до 10 строк до конца ввода, каждая — одна команда:\n«on СОБЫТИЕ ИМЯ», «once СОБЫТИЕ ИМЯ», «off СОБЫТИЕ ИМЯ» или «emit СОБЫТИЕ арг1 арг2 ...» (аргументов может не быть). Все части разделены одним пробелом.\n\nВыходные данные:\nПри emit каждый вызванный обработчик выводит строку «ИМЯ: аргументы через пробел» (без аргументов — «ИМЯ: » с пробелом в конце).\nЕсли у emit не было слушателей — строка «нет слушателей: СОБЫТИЕ».",
    "lang": "javascript",
    "solution": "class EventEmitter {\n  #listeners = {};\n  on(event, fn) {\n    if (!this.#listeners[event]) this.#listeners[event] = [];\n    this.#listeners[event].push(fn);\n    return this;\n  }\n  once(event, fn) {\n    const wrapper = (...args) => {\n      this.off(event, wrapper);\n      fn(...args);\n    };\n    return this.on(event, wrapper);\n  }\n  off(event, fn) {\n    const list = this.#listeners[event];\n    if (list) this.#listeners[event] = list.filter((f) => f !== fn);\n    return this;\n  }\n  emit(event, ...args) {\n    const list = this.#listeners[event];\n    if (!list || list.length === 0) return false;\n    for (const fn of [...list]) fn(...args);\n    return true;\n  }\n}\n\nconst handlers = {};\nfunction handler(name) {\n  if (!handlers[name]) handlers[name] = (...args) => console.log(name + ': ' + args.join(' '));\n  return handlers[name];\n}\n\nconst emitter = new EventEmitter();\nlet line;\nwhile ((line = prompt()) !== null) {\n  const [cmd, event, ...rest] = line.split(' ');\n  if (cmd === 'on') emitter.on(event, handler(rest[0]));\n  else if (cmd === 'once') emitter.once(event, handler(rest[0]));\n  else if (cmd === 'off') emitter.off(event, handler(rest[0]));\n  else if (cmd === 'emit' && !emitter.emit(event, ...rest)) console.log('нет слушателей: ' + event);\n}",
    "method": "Для каждого события храним массив функций. once оборачивает обработчик: обёртка сначала отписывается, потом вызывает исходную функцию. В emit перебираем копию массива ([...list]), потому что once меняет список во время обхода. off сравнивает функции по ссылке, поэтому обработчики одного имени кешируются в объекте handlers. Встроенный EventEmitter из node:events устроен так же.",
    "tests": [
     {
      "input": "on greet A\nonce greet B\nemit greet Анна\nemit greet Борис",
      "expected": "A: Анна\nB: Анна\nA: Борис"
     },
     {
      "input": "emit save\non save Log\noff save Log\nemit save файл",
      "expected": "нет слушателей: save\nнет слушателей: save"
     },
     {
      "input": "on data X\non data Y\nonce end Z\nemit data 1 2 3\noff data X\nemit data 4\nemit end\nemit end",
      "expected": "X: 1 2 3\nY: 1 2 3\nY: 4\nZ: \nнет слушателей: end"
     }
    ]
   },
   {
    "q": "Анализ package.json. Разберите содержимое package.json через JSON.parse и выведите сводку. Любого из разделов scripts, dependencies, devDependencies может не быть.\n\nВходные данные:\nСодержимое файла package.json — корректный JSON на одной или нескольких строках (возьмите весь ввод из переменной input). Обязательно есть поля name и version.\n\nВыходные данные:\n1) «<name>@<version>»;\n2) «Скрипты: » и имена скриптов через запятую с пробелом в алфавитном порядке, или «Скрипты: нет»;\n3) «Зависимостей: <N>, для разработки: <M>» (N — в dependencies, M — в devDependencies);\n4) затем все зависимости из обоих разделов вместе в алфавитном порядке, каждая на своей строке: «- <имя> <версия>», а у зависимостей из devDependencies в конце добавьте « (dev)».",
    "lang": "javascript",
    "solution": "const pkg = JSON.parse(input);\nconsole.log(pkg.name + '@' + pkg.version);\n\nconst scripts = Object.keys(pkg.scripts || {}).sort();\nconsole.log('Скрипты: ' + (scripts.length ? scripts.join(', ') : 'нет'));\n\nconst deps = pkg.dependencies || {};\nconst dev = pkg.devDependencies || {};\nconsole.log('Зависимостей: ' + Object.keys(deps).length + ', для разработки: ' + Object.keys(dev).length);\n\nconst all = [\n  ...Object.entries(deps).map(([n, v]) => ({ n, v, dev: false })),\n  ...Object.entries(dev).map(([n, v]) => ({ n, v, dev: true })),\n];\nall.sort((a, b) => (a.n < b.n ? -1 : a.n > b.n ? 1 : 0));\nfor (const d of all) console.log('- ' + d.n + ' ' + d.v + (d.dev ? ' (dev)' : ''));",
    "method": "JSON.parse превращает текст в объект. Отсутствующие разделы заменяем пустыми объектами через ||, чтобы Object.keys не упал на undefined. Обе группы зависимостей собираем в один массив с пометкой dev и сортируем по имени. Именно так npm и другие инструменты читают package.json.",
    "tests": [
     {
      "input": "{\n  \"name\": \"my-app\",\n  \"version\": \"1.0.0\",\n  \"scripts\": { \"start\": \"node index.js\", \"dev\": \"node --watch index.js\", \"test\": \"node --test\" },\n  \"dependencies\": { \"express\": \"^4.21.0\", \"dotenv\": \"^16.4.5\" },\n  \"devDependencies\": { \"eslint\": \"^9.0.0\" }\n}",
      "expected": "my-app@1.0.0\nСкрипты: dev, start, test\nЗависимостей: 2, для разработки: 1\n- dotenv ^16.4.5\n- eslint ^9.0.0 (dev)\n- express ^4.21.0"
     },
     {
      "input": "{ \"name\": \"empty\", \"version\": \"0.0.1\" }",
      "expected": "empty@0.0.1\nСкрипты: нет\nЗависимостей: 0, для разработки: 0"
     },
     {
      "input": "{\"name\":\"tool\",\"version\":\"2.3.4\",\"devDependencies\":{\"vitest\":\"^2.1.0\",\"prettier\":\"3.3.3\"},\"dependencies\":{\"chalk\":\"~5.3.0\"}}",
      "expected": "tool@2.3.4\nСкрипты: нет\nЗависимостей: 1, для разработки: 2\n- chalk ~5.3.0\n- prettier 3.3.3 (dev)\n- vitest ^2.1.0 (dev)"
     }
    ]
   },
   {
    "q": "Подходит ли версия? Проверьте, подходит ли версия пакета под диапазон из package.json. Версия имеет вид X.Y.Z (три целых числа через точку). Виды диапазонов:\n- «^X.Y.Z» — подходит любая версия с той же первой частью X, не меньше X.Y.Z;\n- «~X.Y.Z» — та же первая и вторая часть (X.Y), третья часть не меньше Z;\n- «X.Y.Z» — подходит только ровно эта версия.\nВерсии сравнивайте как числа по частям слева направо (1.10.0 больше 1.9.0).\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — «ДИАПАЗОН ВЕРСИЯ» через пробел, например «^1.2.3 1.5.0».\n\nВыходные данные:\nДля каждой строки — «да», если версия подходит под диапазон, иначе «нет».",
    "lang": "javascript",
    "solution": "function parse(v) {\n  return v.split('.').map(Number);\n}\nfunction compare(a, b) {\n  for (let i = 0; i < 3; i++) {\n    if (a[i] !== b[i]) return a[i] - b[i];\n  }\n  return 0;\n}\nfunction satisfies(range, version) {\n  const v = parse(version);\n  if (range.startsWith('^')) {\n    const r = parse(range.slice(1));\n    return v[0] === r[0] && compare(v, r) >= 0;\n  }\n  if (range.startsWith('~')) {\n    const r = parse(range.slice(1));\n    return v[0] === r[0] && v[1] === r[1] && v[2] >= r[2];\n  }\n  return compare(v, parse(range)) === 0;\n}\n\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (!line.trim()) continue;\n  const [range, version] = line.split(' ');\n  console.log(satisfies(range, version) ? 'да' : 'нет');\n}",
    "method": "Версию разбиваем на три числа: сравнивать строки нельзя, ведь «1.10.0» < «1.9.0» как строка. compare возвращает разность первой отличающейся части, как функция для sort. Для ^ фиксируется мажорная часть, для ~ — мажорная и минорная. (В настоящем npm у версий 0.x для ^ есть особое правило — здесь его не учитываем.)",
    "tests": [
     {
      "input": "^1.2.3 1.5.0\n^1.2.3 2.0.0\n^1.2.3 1.2.1",
      "expected": "да\nнет\nнет"
     },
     {
      "input": "~4.21.0 4.21.7\n~4.21.0 4.22.0\n4.21.0 4.21.0",
      "expected": "да\nнет\nда"
     },
     {
      "input": "^1.9.0 1.10.0\n2.0.0 2.0.1\n~1.2.5 1.2.4\n^3.0.0 3.0.0",
      "expected": "да\nнет\nнет\nда"
     }
    ]
   },
   {
    "q": "Маршрутизатор HTTP-сервера. Смоделируйте обработчик запросов сервера на Node.js. Данные сервера: const users = [{ id: 1, name: 'Анна' }, { id: 2, name: 'Борис' }]. Сначала отбросьте у адреса query-строку (всё начиная с «?», например ?page=2), затем примените правила:\n- GET / → «200 Главная»;\n- GET /api/users → «200 » + JSON.stringify(users);\n- POST /api/users → «201 Создано»;\n- GET /api/users/ЧИСЛО (ЧИСЛО — только цифры) → «200 » + JSON.stringify(пользователь) или «404 Пользователь не найден»;\n- любой другой метод для путей /, /api/users и /api/users/ЧИСЛО → «405 Метод не поддерживается»;\n- всё остальное (в том числе /api/users/abc) → «404 Не найдено».\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — «МЕТОД АДРЕС» через пробел, например «GET /api/users/2» (метод — заглавными буквами).\n\nВыходные данные:\nДля каждой строки — ответ сервера по правилам выше, одной строкой.",
    "lang": "javascript",
    "solution": "const users = [{ id: 1, name: 'Анна' }, { id: 2, name: 'Борис' }];\n\nfunction handle(method, url) {\n  const path = url.split('?')[0];\n  if (path === '/') {\n    return method === 'GET' ? '200 Главная' : '405 Метод не поддерживается';\n  }\n  if (path === '/api/users') {\n    if (method === 'GET') return '200 ' + JSON.stringify(users);\n    if (method === 'POST') return '201 Создано';\n    return '405 Метод не поддерживается';\n  }\n  const idText = path.startsWith('/api/users/') ? path.slice('/api/users/'.length) : '';\n  const isId = idText !== '' && idText.split('').every((ch) => ch >= '0' && ch <= '9');\n  if (isId) {\n    if (method !== 'GET') return '405 Метод не поддерживается';\n    const user = users.find((u) => u.id === Number(idText));\n    return user ? '200 ' + JSON.stringify(user) : '404 Пользователь не найден';\n  }\n  return '404 Не найдено';\n}\n\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (!line.trim()) continue;\n  const [method, url] = line.split(' ');\n  console.log(handle(method, url));\n}",
    "method": "В http.createServer обработчик получает req.method и req.url, а дальше программист сам решает, что ответить, — это маршрутизация. Query-строку отрезаем по «?». Путь с id проверяем регулярным выражением с группой (\\d+). Код 405 честно сообщает, что адрес существует, но метод не тот, а 404 — что адреса нет.",
    "tests": [
     {
      "input": "GET /\nGET /api/users\nGET /api/users/2",
      "expected": "200 Главная\n200 [{\"id\":1,\"name\":\"Анна\"},{\"id\":2,\"name\":\"Борис\"}]\n200 {\"id\":2,\"name\":\"Борис\"}"
     },
     {
      "input": "POST /api/users\nDELETE /api/users/1\nGET /api/users/7\nGET /about",
      "expected": "201 Создано\n405 Метод не поддерживается\n404 Пользователь не найден\n404 Не найдено"
     },
     {
      "input": "GET /api/users?page=2\nPUT /\nGET /api/users/abc\nGET /api/users/1?full=true",
      "expected": "200 [{\"id\":1,\"name\":\"Анна\"},{\"id\":2,\"name\":\"Борис\"}]\n405 Метод не поддерживается\n404 Не найдено\n200 {\"id\":1,\"name\":\"Анна\"}"
     }
    ]
   },
   {
    "q": "Утилита подсчёта строк (выполняется в терминале, проверяется вручную).\n\nЧто сделать:\n1) Создайте папку проекта и выполните npm init -y. В package.json добавьте \"type\": \"module\" и скрипт \"stats\": \"node stats.js\".\n2) Напишите stats.js: он берёт пути к файлам из process.argv.slice(2), читает каждый файл через readFile из node:fs/promises и выводит «<имя файла>: строк N, слов M, символов K» (имя — через path.basename).\n3) Если файла нет (err.code === 'ENOENT'), напишите сообщение в console.error, продолжайте с остальными файлами и в конце завершитесь с кодом 1 (process.exit(1)).\n4) Без аргументов выведите подсказку «Использование: node stats.js <файл> [файл...]» и завершитесь с кодом 1.\n5) Запустите: npm run stats -- stats.js package.json missing.txt, затем echo $?.\n\nРезультат:\nВ терминале — по строке статистики для stats.js и package.json, сообщение «Файл не найден: missing.txt», а echo $? печатает 1. Запуск без аргументов показывает подсказку.",
    "lang": "javascript",
    "check": false,
    "solution": "// stats.js\nimport { readFile } from 'node:fs/promises';\nimport path from 'node:path';\n\nconst files = process.argv.slice(2);\nif (files.length === 0) {\n  console.error('Использование: node stats.js <файл> [файл...]');\n  process.exit(1);\n}\n\nlet failed = false;\nfor (const file of files) {\n  try {\n    const text = await readFile(file, 'utf8');\n    const lines = text.split('\\n').length;\n    const words = text.split('\\n').join(' ').split(' ').filter((w) => w !== '').length;\n    console.log(path.basename(file) + ': строк ' + lines + ', слов ' + words + ', символов ' + text.length);\n  } catch (err) {\n    if (err.code === 'ENOENT') {\n      console.error('Файл не найден: ' + file);\n      failed = true;\n    } else {\n      throw err;\n    }\n  }\n}\nif (failed) process.exit(1);\n\n// Терминал:\n// npm init -y\n// (в package.json: \"type\": \"module\", \"scripts\": { \"stats\": \"node stats.js\" })\n// npm run stats -- stats.js package.json missing.txt\n// echo $?    -> 1",
    "method": "Аргументы после «--» npm передаёт самому скрипту, и они попадают в process.argv начиная с индекса 2. В ES-модуле можно писать await на верхнем уровне. Отсутствующий файл распознаём по err.code === 'ENOENT', а остальные ошибки пробрасываем. Сообщения об ошибках идут в stderr (console.error), а ненулевой код выхода позволяет другим программам и CI понять, что что-то пошло не так."
   },
   {
    "q": "Свой API-сервер (выполняется в терминале и браузере, проверяется вручную).\n\nЧто сделать:\n1) С помощью модуля node:http создайте сервер на порту из process.env.PORT (по умолчанию 3000).\n2) Маршруты: GET / — текст приветствия; GET /api/notes — JSON со списком заметок из файла notes.json (если файла нет — пустой список []); POST /api/notes — прочитать тело запроса (JSON { text }), добавить заметку с id и датой, сохранить файл и ответить статусом 201 с новой заметкой; всё остальное — 404 и JSON { error: \"Не найдено\" }.\n3) Добавьте в package.json скрипты start (node server.js) и dev (node --watch server.js).\n4) Запустите npm run dev, откройте http://localhost:3000/ и /api/notes в браузере и отправьте заметку командой: curl -X POST -H \"Content-Type: application/json\" -d '{\"text\":\"Купить хлеб\"}' http://localhost:3000/api/notes\n\nРезультат:\nБраузер показывает приветствие и список заметок; curl получает ответ 201 с заметкой {\"id\":1,\"text\":\"Купить хлеб\",...}; после этого заметка появляется в /api/notes и в файле notes.json.",
    "lang": "javascript",
    "check": false,
    "solution": "// server.js  (\"type\": \"module\" в package.json)\nimport http from 'node:http';\nimport { readFile, writeFile } from 'node:fs/promises';\n\nconst PORT = Number(process.env.PORT) || 3000;\nconst FILE = 'notes.json';\n\nasync function loadNotes() {\n  try {\n    return JSON.parse(await readFile(FILE, 'utf8'));\n  } catch (err) {\n    if (err.code === 'ENOENT') return [];\n    throw err;\n  }\n}\n\nfunction readBody(req) {\n  return new Promise((resolve, reject) => {\n    let data = '';\n    req.on('data', (chunk) => { data += chunk; });\n    req.on('end', () => resolve(data));\n    req.on('error', reject);\n  });\n}\n\nfunction sendJson(res, status, obj) {\n  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });\n  res.end(JSON.stringify(obj));\n}\n\nconst server = http.createServer(async (req, res) => {\n  try {\n    if (req.method === 'GET' && req.url === '/') {\n      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });\n      res.end('Привет! Это сервер заметок.');\n    } else if (req.method === 'GET' && req.url === '/api/notes') {\n      sendJson(res, 200, await loadNotes());\n    } else if (req.method === 'POST' && req.url === '/api/notes') {\n      const { text } = JSON.parse(await readBody(req));\n      const notes = await loadNotes();\n      const note = { id: notes.length + 1, text, created: new Date().toISOString() };\n      notes.push(note);\n      await writeFile(FILE, JSON.stringify(notes, null, 2));\n      sendJson(res, 201, note);\n    } else {\n      sendJson(res, 404, { error: 'Не найдено' });\n    }\n  } catch (err) {\n    sendJson(res, 400, { error: err.message });\n  }\n});\n\nserver.listen(PORT, () => console.log('Сервер: http://localhost:' + PORT));\n\n// package.json → \"scripts\": { \"start\": \"node server.js\", \"dev\": \"node --watch server.js\" }",
    "method": "Обработчик createServer вызывается на каждый запрос; маршрут выбираем по req.method и req.url. Тело POST-запроса приходит частями через события data и end объекта req (он — EventEmitter), поэтому оборачиваем их в Promise. Файл читаем и пишем асинхронно, чтобы не блокировать событийный цикл. Ошибки разбора JSON превращаем в ответ 400, а не в падение сервера."
   }
  ],
  "quiz": [
   {
    "q": "Что такое Node.js?",
    "o": [
     "Фреймворк для вёрстки страниц",
     "Среда выполнения JavaScript вне браузера на движке V8",
     "Новая версия языка JavaScript",
     "Браузер без интерфейса"
    ],
    "a": 1,
    "e": "Node.js выполняет JavaScript на компьютере или сервере и добавляет работу с файлами, сетью и процессами."
   },
   {
    "q": "Чего НЕТ в Node.js?",
    "o": [
     "console.log",
     "setTimeout",
     "document и DOM",
     "Promise"
    ],
    "a": 2,
    "e": "DOM — часть браузера. В Node.js нет страницы, поэтому нет document и window."
   },
   {
    "q": "Команда node app.js hello world. Что лежит в process.argv[2]?",
    "o": [
     "'hello'",
     "'app.js'",
     "'world'",
     "Путь к node"
    ],
    "a": 0,
    "e": "Индексы 0 и 1 — путь к node и к скрипту, аргументы начинаются с индекса 2."
   },
   {
    "q": "Какой тип у process.env.PORT, если переменная задана как PORT=8080?",
    "o": [
     "number",
     "boolean",
     "object",
     "string"
    ],
    "a": 3,
    "e": "Переменные окружения всегда строки — для вычислений их переводят через Number()."
   },
   {
    "q": "Что выведет path.join('/app', 'src', '..', 'public')?",
    "o": [
     "/app/src/../public",
     "/app/public",
     "/public",
     "app/public"
    ],
    "a": 1,
    "e": "path.join нормализует путь: '..' убирает предыдущий сегмент src."
   },
   {
    "q": "Что вернёт await readFile('a.txt') из node:fs/promises без указания кодировки?",
    "o": [
     "Строку",
     "Массив строк",
     "undefined",
     "Buffer с байтами файла"
    ],
    "a": 3,
    "e": "Без кодировки возвращается Buffer; чтобы получить текст, передайте 'utf8'."
   },
   {
    "q": "Что нужно сделать, чтобы файлы .js в Node.js понимали import/export?",
    "o": [
     "Ничего, CommonJS понимает import",
     "Установить пакет esm-loader",
     "Добавить \"type\": \"module\" в package.json (или использовать .mjs)",
     "Запускать через npx"
    ],
    "a": 2,
    "e": "По умолчанию .js — CommonJS; \"type\": \"module\" переключает проект на ES-модули."
   },
   {
    "q": "Какую папку НЕ добавляют в git?",
    "o": [
     "node_modules",
     "src",
     "public",
     "test"
    ],
    "a": 0,
    "e": "node_modules восстанавливается командой npm install по package.json и package-lock.json."
   },
   {
    "q": "Какие версии подходят под диапазон ^2.3.0 в package.json?",
    "o": [
     "Только 2.3.0",
     "2.3.x",
     "2.3.0 и выше, но меньше 3.0.0",
     "Любые версии"
    ],
    "a": 2,
    "e": "Каретка фиксирует мажорную версию: подходят минорные и патч-обновления."
   },
   {
    "q": "Почему на сервере не стоит использовать readFileSync в обработчике запросов?",
    "o": [
     "Он не умеет читать UTF-8",
     "Он работает только в браузере",
     "Он удаляет файл после чтения",
     "Он блокирует событийный цикл, и остальные клиенты ждут"
    ],
    "a": 3,
    "e": "Node.js однопоточный: синхронная операция останавливает обработку всех остальных запросов."
   }
  ]
 }
]);
