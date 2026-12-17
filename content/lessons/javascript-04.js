// JavaScript course — lessons js-11 … js-13 (ES modules, classes, Node.js basics).
addLessons("javascript", [
  {
    id: "js-11",
    body: `
## Зачем нужны модули
Пока программа помещается в один файл на сотню строк, всё просто. Но настоящие проекты — это тысячи строк: работа с API, интерфейс, вспомогательные функции, настройки. Если держать всё в одном файле, его невозможно читать, а если разбить на несколько обычных скриптов \`<script src="...">\`, появляются старые проблемы:

- все переменные попадают в **общую глобальную область** — два файла с функцией \`format\` перезапишут друг друга;
- важен **порядок подключения** скриптов: если \`app.js\` подключён раньше \`utils.js\`, нужные функции ещё не существуют;
- непонятно, **кто от кого зависит**: глядя на файл, нельзя сказать, откуда взялась функция \`formatPrice\`.

**Модуль** — это файл со своей собственной областью видимости, который явно объявляет, что он отдаёт наружу (**export**), и явно указывает, что берёт из других файлов (**import**). Всё, что не экспортировано, остаётся внутри модуля и снаружи не видно. В JavaScript с 2015 года есть встроенная система модулей — **ES-модули** (ECMAScript modules, ESM). Они работают и в браузере, и в Node.js.

\`\`\`javascript
// файл math.js
const SECRET = 42;              // не экспортирован — снаружи не виден
export function sum(a, b) {
  return a + b;
}
export const PI = 3.14159;

// файл main.js
import { sum, PI } from './math.js';
console.log(sum(2, 3));   // 5
console.log(PI);          // 3.14159
console.log(typeof SECRET); // undefined — переменная живёт только внутри math.js
\`\`\`

## Именованный экспорт
Слово \`export\` перед объявлением делает его доступным для других модулей. Экспортировать можно переменные (\`const\`, \`let\`), функции и классы. У каждого такого экспорта есть **имя**, поэтому он называется **именованным** (named export). В одном модуле может быть сколько угодно именованных экспортов.

\`\`\`javascript
// strings.js
export const DEFAULT_LANG = 'ru';

export function capitalize(s) {
  return s[0].toUpperCase() + s.slice(1);
}

export function repeat(s, n) {
  return s.repeat(n);
}
\`\`\`

Можно сначала всё объявить, а экспортировать одним списком в конце файла — так сразу видно «публичный интерфейс» модуля:

\`\`\`javascript
// strings.js
const DEFAULT_LANG = 'ru';
function capitalize(s) { return s[0].toUpperCase() + s.slice(1); }
function repeat(s, n) { return s.repeat(n); }
function helper() { /* внутренняя функция, не экспортируется */ }

export { DEFAULT_LANG, capitalize, repeat };
\`\`\`

### Переименование при экспорте
В списке экспорта можно дать значению другое внешнее имя с помощью \`as\`:

\`\`\`javascript
function internalFormat(n) { return n.toFixed(2); }
export { internalFormat as format };   // снаружи функция называется format
\`\`\`

## Импорт именованных значений
Импортируемые имена перечисляются в фигурных скобках и должны **точно совпадать** с экспортированными (с учётом регистра). Порядок перечисления не важен, брать можно только нужное.

\`\`\`javascript
import { capitalize, repeat } from './strings.js';

console.log(capitalize('мир')); // Мир
console.log(repeat('ха', 3));   // хахаха
\`\`\`

Если имя конфликтует с вашим собственным или кажется неудачным, его переименовывают при импорте:

\`\`\`javascript
import { capitalize as cap } from './strings.js';
console.log(cap('москва')); // Москва
// capitalize здесь не определена — доступно только имя cap
\`\`\`

### Импорт всего модуля как объекта (namespace)
Запись \`import * as name\` собирает **все** именованные экспорты модуля в один объект — его называют объектом пространства имён (namespace object):

\`\`\`javascript
import * as str from './strings.js';

console.log(str.capitalize('кот'));  // Кот
console.log(str.DEFAULT_LANG);       // ru
console.log(Object.keys(str));       // [ 'DEFAULT_LANG', 'capitalize', 'repeat' ]
\`\`\`

Это удобно, когда из модуля нужно много функций и хочется видеть, откуда каждая взялась: \`str.capitalize\` читается понятнее, чем просто \`capitalize\`. Объект namespace **только для чтения**: присвоить \`str.capitalize = ...\` нельзя.

## Экспорт по умолчанию (default)
Часто модуль отдаёт наружу **одну главную вещь**: класс, функцию, объект настроек. Для этого есть **экспорт по умолчанию** — \`export default\`. В модуле он может быть **только один**.

\`\`\`javascript
// logger.js
export default function log(message) {
  console.log('[LOG] ' + message);
}

// main.js
import log from './logger.js';      // без фигурных скобок!
log('старт');                       // [LOG] старт
\`\`\`

При импорте default-значения фигурные скобки **не ставятся**, а имя выбирает тот, кто импортирует, — оно может быть любым:

\`\`\`javascript
import writeLog from './logger.js';   // то же самое значение под другим именем
writeLog('работает');                 // [LOG] работает
\`\`\`

После \`export default\` может стоять любое выражение — в том числе безымянная функция, объект или число:

\`\`\`javascript
// config.js
export default {
  apiUrl: 'https://example.com/api',
  timeout: 5000,
};
\`\`\`

### Default и именованные экспорты вместе
Модуль может иметь и default, и именованные экспорты. При импорте default идёт первым, без скобок, а именованные — в скобках:

\`\`\`javascript
// user.js
export default class User { /* ... */ }
export function validateEmail(email) { return email.includes('@'); }

// main.js
import User, { validateEmail } from './user.js';
\`\`\`

> Многие команды предпочитают только именованные экспорты: имена одинаковы во всём проекте, редактор лучше подсказывает автоимпорт, а опечатка сразу даёт ошибку.

## Подключение модулей в браузере
Чтобы браузер понял, что файл — модуль, тег script помечают атрибутом \`type="module"\`:

\`\`\`html
<script type="module" src="main.js"></script>
\`\`\`

Достаточно подключить только **входной** файл (точку входа). Все остальные модули браузер найдёт и загрузит сам, следуя по инструкциям \`import\`. Порядок подключения больше не нужно продумывать вручную.

### Пути к модулям
Строка после \`from\` называется **спецификатором** модуля. В браузере он должен быть:

- относительным путём, начинающимся с \`./\` или \`../\`: \`'./utils.js'\`, \`'../lib/api.js'\`;
- абсолютным путём от корня сайта: \`'/js/utils.js'\`;
- полным URL: \`'https://cdn.example.com/lib.js'\`.

Относительный путь считается **от файла, в котором написан import**, а не от HTML-страницы. Например, если в \`src/app/main.js\` написано \`import ... from '../lib/api.js'\`, будет загружен \`src/lib/api.js\`: \`..\` поднимает на уровень выше (из \`app\` в \`src\`), затем спускаемся в \`lib\`.

Расширение \`.js\` в браузере писать **обязательно**: \`'./utils'\` без расширения не найдётся. «Голые» имена вроде \`'lodash'\` браузер сам не понимает — их используют в Node.js и в сборщиках (Vite, webpack), которые знают, где искать пакеты.

### Модули не работают с file://
Если открыть HTML двойным щелчком (адрес начинается с \`file://\`), модули не загрузятся: браузер заблокирует их по правилам безопасности (CORS). Нужен локальный веб-сервер. Самые простые варианты:

\`\`\`bash
npx serve .
# или
python -m http.server 8000
\`\`\`

После этого откройте \`http://localhost:8000\` — и модули заработают.

## Особенности модулей
Модули отличаются от обычных скриптов не только импортом и экспортом.

### Своя область видимости
Переменные верхнего уровня модуля **не становятся глобальными**. \`const count = 0\` в одном модуле никак не связана с \`count\` в другом. Если что-то действительно нужно сделать глобальным, это делают явно через \`window\` (или \`globalThis\`), но обычно лучше экспортировать.

### Строгий режим
Код модуля всегда выполняется в **строгом режиме** (\`'use strict'\` включён автоматически). Например, присваивание необъявленной переменной вызывает ошибку, а \`this\` на верхнем уровне равен \`undefined\`, а не \`window\`.

\`\`\`javascript
// внутри модуля
counter = 5;          // ReferenceError: counter is not defined
console.log(this);    // undefined
\`\`\`

### Модуль выполняется один раз
Сколько бы файлов ни импортировали один и тот же модуль, его код выполнится **ровно один раз** — при первом импорте. Все импортирующие получают **один и тот же** экземпляр. Поэтому модуль удобно использовать для общего состояния:

\`\`\`javascript
// store.js
console.log('store загружен');   // выведется один раз
export const cart = [];

// a.js
import { cart } from './store.js';
cart.push('чай');

// b.js
import { cart } from './store.js';
console.log(cart);   // [ 'чай' ] — тот же самый массив
\`\`\`

### Живые привязки (live bindings)
Импорт — это не копия значения, а **живая ссылка** на переменную модуля. Если модуль меняет экспортированную \`let\`-переменную, импортирующие увидят новое значение. Но **изменять** импорт снаружи нельзя — импорты доступны только для чтения.

\`\`\`javascript
// counter.js
export let count = 0;
export function increment() { count++; }

// main.js
import { count, increment } from './counter.js';
console.log(count);  // 0
increment();
console.log(count);  // 1 — значение обновилось
count = 10;          // TypeError: Assignment to constant variable.
\`\`\`

### Отложенное выполнение
Скрипты \`type="module"\` ведут себя как скрипты с атрибутом \`defer\`: загружаются параллельно с разбором страницы и выполняются **после** того, как HTML полностью разобран. Поэтому в модуле можно сразу искать элементы через \`document.querySelector\`, не дожидаясь DOMContentLoaded.

### import поднимается и статичен
Инструкции \`import\` обрабатываются **до** выполнения кода модуля, независимо от того, где они написаны (обычно — в начале файла). Они должны стоять на верхнем уровне: внутри \`if\` или функции \`import\` писать нельзя, а путь должен быть обычной строкой, а не выражением. Благодаря этому инструменты заранее видят все зависимости и могут выбросить неиспользуемый код (tree shaking).

\`\`\`javascript
if (debug) {
  import { log } from './log.js';   // SyntaxError
}
\`\`\`

### Await на верхнем уровне
В модулях можно писать \`await\` прямо на верхнем уровне, вне async-функции. Модули, импортирующие такой файл, подождут его завершения.

\`\`\`javascript
// data.js
const response = await fetch('/data.json');
export const data = await response.json();
\`\`\`

### import.meta
Внутри модуля доступен объект \`import.meta\` с информацией о текущем модуле. Самое полезное свойство — \`import.meta.url\`, полный адрес файла модуля:

\`\`\`javascript
console.log(import.meta.url); // http://localhost:8000/js/main.js
\`\`\`

## Реэкспорт
В больших проектах часто делают «модуль-витрину» — файл \`index.js\`, который собирает экспорты нескольких модулей в одном месте. Для этого используют **реэкспорт** — \`export ... from\`:

\`\`\`javascript
// utils/index.js
export { capitalize, repeat } from './strings.js';
export { sum as add } from './math.js';
export * from './dates.js';               // все именованные экспорты dates.js
export { default as Logger } from './logger.js';
\`\`\`

Теперь вместо трёх импортов достаточно одного:

\`\`\`javascript
import { capitalize, add, Logger } from './utils/index.js';
\`\`\`

Заметьте: реэкспортированные имена **не становятся** переменными в самом \`index.js\` — он их просто пропускает дальше. \`export *\` не пересылает default-экспорт, его нужно указывать отдельно.

## Импорт ради побочного эффекта
Иногда модуль ничего не экспортирует, а просто что-то делает при загрузке: регистрирует обработчики, подключает полифилы, настраивает библиотеку. Такой модуль импортируют без имён:

\`\`\`javascript
import './polyfills.js';   // просто выполнить код модуля
\`\`\`

## Динамический импорт: import()
Обычный \`import\` загружает всё сразу при старте. Но иногда модуль нужен не всегда: тяжёлый редактор графиков, который открывают раз в неделю, или перевод интерфейса на выбранный язык. Для этого есть **функция** \`import(путь)\`. Она:

- работает в любом месте кода — внутри \`if\`, функций и обработчиков событий;
- принимает путь, вычисленный во время выполнения;
- возвращает **Promise**, который выполняется объектом модуля (namespace).

\`\`\`javascript
button.addEventListener('click', async () => {
  const module = await import('./chart.js');
  module.drawChart(data);           // именованный экспорт
});

const lang = 'en';
const { default: messages } = await import(\`./i18n/\${lang}.js\`);
console.log(messages.hello);        // default-экспорт лежит в свойстве default
\`\`\`

Динамический импорт работает и в обычных (не модульных) скриптах. Сборщики автоматически выносят такие модули в отдельные файлы — это называется **разделением кода** (code splitting) и ускоряет первую загрузку страницы.

## Как модули жили раньше
Встроенные модули появились не сразу, и в чужом коде вы встретите старые подходы.

**Шаблон «модуль» на IIFE.** Функция, которая вызывается сразу после объявления, создаёт собственную область видимости. Наружу возвращается объект только с нужными методами, а остальное прячется в замыкании:

\`\`\`javascript
const counter = (function () {
  let value = 0;                 // приватная переменная
  return {
    inc() { value++; return value; },
    get() { return value; },
  };
})();

console.log(counter.inc());  // 1
console.log(counter.inc());  // 2
console.log(counter.value);  // undefined — снаружи не добраться
\`\`\`

**CommonJS** — система модулей Node.js, появившаяся задолго до ES-модулей. Вместо \`import\` используется функция \`require\`, вместо \`export\` — объект \`module.exports\`:

\`\`\`javascript
// math.cjs
function sum(a, b) { return a + b; }
module.exports = { sum };

// main.cjs
const { sum } = require('./math.cjs');
console.log(sum(1, 2)); // 3
\`\`\`

Главные отличия: \`require\` — обычная функция, её можно вызвать где угодно и с вычисленным путём; модули грузятся синхронно; импортируется копия значения, а не живая привязка. В современном коде, и в браузере, и в Node.js, лучше использовать ES-модули. Подробнее о модулях в Node.js — в уроке про Node.js.

## Как организовать проект на модулях
Хорошее правило: **один модуль — одна ответственность**. Пример структуры небольшого приложения «Список задач»:

\`\`\`text
index.html
js/
  main.js        ← точка входа: связывает всё вместе
  api.js         ← запросы к серверу (fetch)
  storage.js     ← работа с localStorage
  render.js      ← отрисовка списка в DOM
  utils/
    format.js    ← форматирование дат и текста
\`\`\`

\`\`\`javascript
// js/main.js
import { loadTasks } from './api.js';
import { renderList } from './render.js';
import { formatDate } from './utils/format.js';

const tasks = await loadTasks();
renderList(tasks, formatDate);
\`\`\`

Советы:

- держите модули небольшими и с понятными именами;
- экспортируйте только то, что действительно нужно снаружи;
- избегайте **циклических зависимостей** (a.js импортирует b.js, а b.js — a.js): они работают, но легко приводят к обращению к ещё не инициализированной переменной;
- не смешивайте в одном модуле логику и работу с DOM — логику тогда легко проверять отдельно.

## Типичные ошибки
- **Забыли type="module".** Браузер выдаёт \`SyntaxError: Cannot use import statement outside a module\`.
- **Открыли страницу через file://.** Ошибка CORS в консоли — запустите локальный сервер.
- **Нет расширения или ./ в пути.** \`import { a } from 'utils.js'\` или \`from './utils'\` в браузере не сработает, нужно \`'./utils.js'\`.
- **Перепутали скобки.** \`import { log } from './logger.js'\`, когда в модуле только \`export default\`, даст ошибку «does not provide an export named log». И наоборот: \`import sum from './math.js'\` при именованном экспорте \`sum\` не сработает.
- **Опечатка в имени.** Имена импорта чувствительны к регистру: \`import { Sum }\` не найдёт \`export function sum\`.
- **Попытка изменить импорт.** Импортированные привязки доступны только для чтения; менять значение нужно функцией самого модуля.
- **Два default-экспорта в одном файле.** Это синтаксическая ошибка: default может быть только один.

## Итоги
- Модуль — файл со своей областью видимости; наружу видно только экспортированное.
- \`export\` перед объявлением или списком \`export { a, b }\` — именованные экспорты; \`export default\` — один главный экспорт.
- \`import { a, b as c } from './m.js'\` — именованный импорт с переименованием; \`import x from\` — default; \`import * as ns from\` — всё как объект.
- В браузере: \`<script type="module">\`, пути с \`./\` и расширением \`.js\`, нужен веб-сервер.
- Модули работают в строгом режиме, выполняются один раз, откладываются как defer и дают живые привязки.
- \`export ... from\` — реэкспорт, \`import('./m.js')\` — динамическая загрузка по требованию, возвращает Promise.
`,
    tasks: [
      {
        "q": "Разрешение относительного пути. Браузер вычисляет путь импорта относительно файла, в котором написан import. На первой строке дан путь текущего модуля (например, src/app/main.js), на второй — спецификатор из import (начинается с ./ или ../). Выведите путь файла, который будет загружен. Сегмент «.» означает текущую папку, «..» — подняться на уровень выше.",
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
        "q": "Модуль-счётчик на IIFE. До появления ES-модулей приватность получали с помощью функции, вызванной сразу после объявления. Создайте так объект counter с приватной переменной value (начальное значение 0) и методами inc(), dec() (значение не опускается ниже 0), reset() и get(). Читайте команды по одной на строке (inc, dec, reset, get), пока prompt() не вернёт null. На каждую команду get выводите текущее значение. В конце выведите строку «снаружи: undefined» — значение counter.value, доказывающее, что переменная скрыта.",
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
        "q": "Вид импорта. Дано несколько строк кода, каждая — инструкция импорта. Для каждой выведите её вид: «динамический» (есть вызов import(...)), «побочный эффект» (import сразу со строкой пути, например import './a.js'), «пространство имён» (import * as ...), «именованный» (import { ... }), «default и именованный» (import X, { ... }) или «default» (import X from ...).",
        "lang": "javascript",
        "solution": "const lines = input.split('\\n');\nfor (const raw of lines) {\n  const line = raw.trim();\n  if (!line) continue;\n  let kind;\n  if (line.includes('import(')) kind = 'динамический';\n  else if (/^import\\s+['\"]/.test(line)) kind = 'побочный эффект';\n  else if (/^import\\s+\\*\\s+as\\s/.test(line)) kind = 'пространство имён';\n  else if (/^import\\s*\\{/.test(line)) kind = 'именованный';\n  else if (/^import\\s+[\\w$]+\\s*,\\s*\\{/.test(line)) kind = 'default и именованный';\n  else kind = 'default';\n  console.log(kind);\n}",
        "method": "Важен порядок проверок: сначала самые узнаваемые формы — вызов import( и строка сразу после import, потом «* as», затем фигурная скобка сразу после import. Если перед скобкой есть имя и запятая — это default вместе с именованными. Всё остальное — импорт по умолчанию. Регулярные выражения проверяют начало строки (^) и пробелы (\\s).",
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
        "q": "Что экспортирует модуль? Дан исходный код модуля (несколько строк, читайте весь ввод из переменной input). Найдите все экспортированные имена в порядке появления: export function имя / export async function имя / export const|let|var имя / export class Имя дают это имя; export default — имя «default»; список export { a, b as c } даёт внешние имена (для «b as c» — c). Выведите имена через запятую с пробелом, а если экспортов нет — «нет экспортов».",
        "lang": "javascript",
        "solution": "const names = [];\nfor (const raw of input.split('\\n')) {\n  const line = raw.trim();\n  if (!line.startsWith('export')) continue;\n  if (/^export\\s+default\\b/.test(line)) {\n    names.push('default');\n    continue;\n  }\n  const decl = line.match(/^export\\s+(?:async\\s+)?(?:function\\*?|const|let|var|class)\\s+([\\w$]+)/);\n  if (decl) {\n    names.push(decl[1]);\n    continue;\n  }\n  const list = line.match(/^export\\s*\\{([^}]*)\\}/);\n  if (list) {\n    for (const item of list[1].split(',')) {\n      const s = item.trim();\n      if (!s) continue;\n      const parts = s.split(/\\s+as\\s+/);\n      names.push(parts[parts.length - 1]);\n    }\n  }\n}\nconsole.log(names.length ? names.join(', ') : 'нет экспортов');",
        "method": "Разбираем строки, начинающиеся с export. Объявления распознаём регулярным выражением с группой для имени. Для списка в фигурных скобках делим содержимое по запятым; если внутри есть «as», внешнее имя — то, что после него. Пустые элементы (висячая запятая) пропускаем.",
        "tests": [
          {
            "input": "const SECRET = 42;\nexport function sum(a, b) {\n  return a + b;\n}\nexport const PI = 3.14;\nexport default class Calc {}",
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
        "q": "Реестр модулей с кешем. Модуль выполняется только один раз, даже если его импортируют много раз, а его зависимости выполняются раньше него. В программе описаны модули и их зависимости: config — нет зависимостей, logger — [config], math — нет, api — [config, logger]. Напишите функцию load(name): если модуль уже выполнен — ничего не делать; если такого модуля нет — вывести «ошибка: модуль ИМЯ не найден»; иначе загрузить его зависимости по порядку и вывести «выполнение ИМЯ». На входе одна строка — имена запрашиваемых модулей через пробел. В конце выведите «Выполнено модулей: N».",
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
        "q": "Порядок загрузки модулей. Каждая строка ввода описывает модуль и то, что он импортирует: «main: api render» (после двоеточия — имена через пробел, их может не быть). Выведите через пробел порядок выполнения модулей: каждый модуль идёт после всех своих зависимостей. Обходите модули в порядке строк ввода, а зависимости — в порядке перечисления (поиск в глубину). Модули, которые упомянуты только как зависимости, тоже должны попасть в ответ. Циклов во входных данных нет.",
        "lang": "javascript",
        "solution": "const deps = {};\nconst order = [];\nfor (const line of input.split('\\n')) {\n  if (!line.trim()) continue;\n  const [name, rest] = line.split(':');\n  const key = name.trim();\n  deps[key] = rest.trim() ? rest.trim().split(/\\s+/) : [];\n  order.push(key);\n}\n\nconst done = new Set();\nconst result = [];\nfunction visit(name) {\n  if (done.has(name)) return;\n  done.add(name);\n  for (const d of deps[name] || []) visit(d);\n  result.push(name);\n}\nfor (const name of order) visit(name);\nconsole.log(result.join(' '));",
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
        "q": "Сводка зависимостей. Дан исходный код (читайте весь ввод из input). Найдите в нём все пути модулей: из инструкций вида ... from './путь' и import './путь', а также из динамических import('./путь'). Пути могут быть в одинарных или двойных кавычках. Выведите уникальные пути в алфавитном порядке в формате «путь: количество» (сколько раз путь встретился). Если импортов нет — «импортов нет».",
        "lang": "javascript",
        "solution": "const counts = {};\nconst re = /(?:from\\s*|import\\s*\\(\\s*|import\\s+)(['\"])([^'\"]+)\\1/g;\nfor (const m of input.matchAll(re)) {\n  const p = m[2];\n  counts[p] = (counts[p] || 0) + 1;\n}\nconst paths = Object.keys(counts).sort();\nif (!paths.length) console.log('импортов нет');\nfor (const p of paths) console.log(p + ': ' + counts[p]);",
        "method": "Одно регулярное выражение с флагом g покрывает три формы: from 'путь', import('путь') и import 'путь'. Группа (['\"]) запоминает кавычку, а \\1 требует такую же закрывающую. matchAll перебирает все совпадения, объект counts считает повторы, а sort упорядочивает ключи по алфавиту.",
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
        "q": "Калькулятор на модулях (проверяется вручную, в браузере через локальный сервер). Создайте проект: index.html подключает только js/main.js с type=\"module\"; js/math.js экспортирует именованные функции add, sub, mul, div (div выбрасывает ошибку при делении на ноль) и константу VERSION; js/format.js экспортирует по умолчанию функцию, которая форматирует число до двух знаков. В main.js импортируйте math.js как пространство имён, format.js — по умолчанию, вычислите несколько выражений и выведите результаты на страницу. Запустите через npx serve . или python -m http.server.",
        "lang": "javascript",
        "check": false,
        "solution": "// js/math.js\nexport const VERSION = '1.0';\nexport function add(a, b) { return a + b; }\nexport function sub(a, b) { return a - b; }\nexport function mul(a, b) { return a * b; }\nexport function div(a, b) {\n  if (b === 0) throw new Error('Деление на ноль');\n  return a / b;\n}\n\n// js/format.js\nexport default function format(n) {\n  return n.toFixed(2);\n}\n\n// js/main.js\nimport * as math from './math.js';\nimport format from './format.js';\n\nconst out = document.querySelector('#out');\nconst lines = [\n  'Версия: ' + math.VERSION,\n  '7 + 5 = ' + format(math.add(7, 5)),\n  '10 / 3 = ' + format(math.div(10, 3)),\n];\ntry {\n  math.div(1, 0);\n} catch (e) {\n  lines.push('Ошибка: ' + e.message);\n}\nout.textContent = lines.join('\\n');\n\n<!-- index.html -->\n<pre id=\"out\"></pre>\n<script type=\"module\" src=\"js/main.js\"></script>",
        "method": "В HTML подключается только точка входа, остальные модули браузер загрузит сам по import. Пространство имён (import * as math) удобно, когда функций много: видно, откуда каждая. Default-импорт пишется без фигурных скобок, а имя выбирает импортирующий. Пути обязательно с ./ и расширением .js, а страницу нужно открывать через http://, а не file://."
      },
      {
        "q": "Модуль-витрина (проверяется вручную). Создайте папку utils с файлами strings.js (capitalize, slugify — превращает «Привет мир» в «привет-мир»), numbers.js (clamp, randomInt) и logger.js (export default class Logger с методом log, добавляющим к сообщению время). Сделайте utils/index.js, который реэкспортирует всё: строки и числа — через export ... from, Logger — как именованный экспорт. В main.js импортируйте всё одной строкой из './utils/index.js' и проверьте работу в консоли.",
        "lang": "javascript",
        "check": false,
        "solution": "// utils/strings.js\nexport function capitalize(s) {\n  return s[0].toUpperCase() + s.slice(1);\n}\nexport function slugify(s) {\n  return s.trim().toLowerCase().split(/\\s+/).join('-');\n}\n\n// utils/numbers.js\nexport const clamp = (n, min, max) => Math.min(Math.max(n, min), max);\nexport const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));\n\n// utils/logger.js\nexport default class Logger {\n  log(msg) {\n    console.log('[' + new Date().toLocaleTimeString() + '] ' + msg);\n  }\n}\n\n// utils/index.js\nexport * from './strings.js';\nexport { clamp, randomInt } from './numbers.js';\nexport { default as Logger } from './logger.js';\n\n// main.js\nimport { capitalize, slugify, clamp, randomInt, Logger } from './utils/index.js';\nconst logger = new Logger();\nlogger.log(capitalize('москва'));      // [12:00:00] Москва\nlogger.log(slugify('Привет мир'));     // [12:00:00] привет-мир\nlogger.log(clamp(150, 0, 100));        // [12:00:00] 100\nlogger.log(randomInt(1, 6));",
        "method": "export * from пересылает все именованные экспорты, но не default, поэтому Logger реэкспортируется отдельно: export { default as Logger }. Сам index.js эти имена не использует — он только собирает публичный интерфейс папки. Теперь остальной код зависит от одного файла, и внутреннюю структуру utils можно менять, не трогая импорты."
      },
      {
        "q": "Ленивая загрузка темы (проверяется вручную). На странице есть кнопки «Светлая» и «Тёмная» с атрибутом data-theme. Для каждой темы сделайте модуль themes/light.js и themes/dark.js с export default { background, color, name }. По клику загрузите нужный модуль динамическим import() (путь собирается из data-theme), примените цвета к document.body и выведите название темы. Убедитесь во вкладке Network инструментов разработчика, что файл темы загружается только при первом клике и один раз.",
        "lang": "javascript",
        "check": false,
        "solution": "// themes/dark.js\nexport default { name: 'Тёмная', background: '#1e1e1e', color: '#eeeeee' };\n\n// themes/light.js\nexport default { name: 'Светлая', background: '#ffffff', color: '#222222' };\n\n// main.js (подключён как <script type=\"module\" src=\"main.js\">)\nconst label = document.querySelector('#theme-name');\n\ndocument.querySelectorAll('button[data-theme]').forEach((btn) => {\n  btn.addEventListener('click', async () => {\n    try {\n      const module = await import('./themes/' + btn.dataset.theme + '.js');\n      const theme = module.default;\n      document.body.style.background = theme.background;\n      document.body.style.color = theme.color;\n      label.textContent = theme.name;\n    } catch (e) {\n      label.textContent = 'Не удалось загрузить тему';\n    }\n  });\n});",
        "method": "import() можно вызывать внутри обработчика и с вычисленным путём — обычный import так не умеет. Функция возвращает Promise с объектом модуля, default-экспорт лежит в его свойстве default. Повторный import того же файла берётся из кеша модулей, поэтому сеть используется один раз. Ошибку загрузки (например, нет файла) ловим через try/catch."
      }
    ],
    quiz: [
      {"q":"Что увидит другой файл из модуля, в котором написано const SECRET = 1; export const PI = 3.14;?","o":["Только SECRET","Только PI","И SECRET, и PI","Ничего, пока не указан export default"],"a":1,"e":"Наружу видно только экспортированное. SECRET остаётся в области видимости модуля."},
      {"q":"Как импортировать значение, экспортированное через export default function log() {...}?","o":["import { log } from './logger.js'","import * from './logger.js'","import log from './logger.js'","require log from './logger.js'"],"a":2,"e":"Default-экспорт импортируется без фигурных скобок, имя можно выбрать любое."},
      {"q":"Сколько default-экспортов может быть в одном модуле?","o":["Сколько угодно","Не больше одного","Ровно два","Только один, и тогда именованных быть не может"],"a":1,"e":"Default может быть только один, но вместе с ним допускаются любые именованные экспорты."},
      {"q":"Что делает import * as utils from './utils.js'?","o":["Импортирует только default","Собирает все именованные экспорты в объект utils","Копирует файл utils.js в текущий","Импортирует модуль ради побочного эффекта без имён"],"a":1,"e":"Это объект пространства имён: utils.имя для каждого именованного экспорта (только для чтения)."},
      {"q":"Какой атрибут нужен тегу script, чтобы в файле можно было использовать import?","o":["defer","async","type=\"module\"","lang=\"esm\""],"a":2,"e":"Без type=\"module\" браузер считает файл обычным скриптом и выдаёт SyntaxError на import."},
      {"q":"Модуль store.js импортируют три разных файла. Сколько раз выполнится его код?","o":["Один раз","Три раза","Четыре раза","Зависит от порядка script на странице"],"a":0,"e":"Модуль выполняется при первом импорте, остальные получают тот же экземпляр из кеша."},
      {"q":"Страница открыта двойным щелчком по файлу (file://), и модули не загружаются. Почему?","o":["Модули работают только в Node.js","Браузер блокирует загрузку модулей с file:// по правилам безопасности (CORS)","Нужно указать async","Файлы должны иметь расширение .mjs"],"a":1,"e":"Для модулей нужен веб-сервер: npx serve . или python -m http.server."},
      {"q":"Что вернёт import('./chart.js')?","o":["Объект модуля сразу","Promise, который выполнится объектом модуля","undefined","Строку с кодом модуля"],"a":1,"e":"Динамический импорт асинхронный: результат получают через await или then."},
      {"q":"Модуль counter.js экспортирует let count = 0 и функцию increment(). Что выведет main.js: import { count, increment } ...; increment(); console.log(count);?","o":["0","undefined","Ошибку","1"],"a":3,"e":"Импорт — живая привязка: изменение переменной внутри модуля видно импортирующим."},
      {"q":"Какая запись реэкспортирует default-экспорт файла logger.js под именем Logger?","o":["export * from './logger.js'","export { default as Logger } from './logger.js'","import Logger; export Logger","export default Logger from './logger.js'"],"a":1,"e":"export * не пересылает default, поэтому его реэкспортируют явно через default as Имя."}
    ]
  },
  {
    id: "js-12",
    body: `
## Зачем нужны классы
В уроке про объекты мы создавали объекты литералом \`{ ... }\`. Это отлично работает, когда объект один. Но что, если нужно сто пользователей, у каждого из которых есть имя, возраст и метод \`greet()\`? Копировать литерал сто раз — плохая идея: метод пришлось бы дублировать, а изменение структуры — вносить во все копии.

Можно написать функцию, которая создаёт объект (её называют **фабрикой**):

\`\`\`javascript
function createUser(name, age) {
  return {
    name,
    age,
    greet() { return 'Привет, я ' + this.name; },
  };
}
const anna = createUser('Анна', 25);
console.log(anna.greet()); // Привет, я Анна
\`\`\`

**Класс** — это встроенный в язык способ описать такой «чертёж» объектов. Класс задаёт, какие у объекта будут данные (свойства) и что он умеет делать (методы). Объекты, созданные по классу, называются **экземплярами** (instances). Классы — основа объектно-ориентированного программирования (ООП), и в JavaScript они встречаются повсюду: в браузерных API, во фреймворках, в Node.js.

## Объявление класса и constructor
Класс объявляется словом \`class\`. Имя класса по соглашению пишут с заглавной буквы (PascalCase). Специальный метод \`constructor\` вызывается автоматически при создании объекта и заполняет его свойства. Внутри методов \`this\` — это создаваемый (или текущий) объект.

\`\`\`javascript
class User {
  constructor(name, age) {
    this.name = name;
    this.age = age;
  }

  greet() {
    return 'Привет, я ' + this.name;
  }

  isAdult() {
    return this.age >= 18;
  }
}

const anna = new User('Анна', 25);
const boris = new User('Борис', 15);

console.log(anna.name);         // Анна
console.log(anna.greet());      // Привет, я Анна
console.log(boris.isAdult());   // false
\`\`\`

Обратите внимание на синтаксис: методы пишутся **без** слова \`function\` и **без запятых** между ними — это не объект-литерал.

### Оператор new
Экземпляр создаётся оператором \`new\`. Он делает следующее:

- создаёт новый пустой объект;
- связывает его с классом, чтобы объекту были доступны методы класса;
- вызывает \`constructor\`, где \`this\` указывает на новый объект;
- возвращает этот объект.

Вызвать класс без \`new\` нельзя — будет ошибка:

\`\`\`javascript
const u = User('Анна', 25);
// TypeError: Class constructor User cannot be invoked without 'new'
\`\`\`

Если \`constructor\` не написан, JavaScript создаёт пустой конструктор автоматически.

### Методы общие для всех экземпляров
Методы класса не копируются в каждый объект: они хранятся в одном месте — в **прототипе** класса (\`User.prototype\`), и все экземпляры пользуются ими совместно. Это экономит память. Свойства же, заданные через \`this.x = ...\`, у каждого объекта свои.

\`\`\`javascript
console.log(anna.greet === boris.greet);  // true — одна и та же функция
console.log(typeof User);                  // function — класс это особая функция
console.log(anna instanceof User);         // true
\`\`\`

## Поля класса
Свойства можно объявить прямо в теле класса, вне конструктора, — это **поля** (class fields). Так сразу видно, из чего состоит объект, а значения по умолчанию не загромождают конструктор.

\`\`\`javascript
class Counter {
  count = 0;              // поле со значением по умолчанию
  step = 1;

  increment() {
    this.count += this.step;
    return this.count;
  }
}

const c = new Counter();
c.increment();
c.increment();
console.log(c.count); // 2
\`\`\`

Поля создаются в каждом экземпляре заново перед выполнением тела конструктора, поэтому в конструкторе их уже можно использовать и переопределять.

### Стрелочная функция в поле и потеря this
Частая проблема: метод передают как колбэк (например, в \`addEventListener\` или \`setTimeout\`), и он «теряет» \`this\`.

\`\`\`javascript
class Clicker {
  clicks = 0;
  handle() {
    this.clicks++;
  }
}
const cl = new Clicker();
const fn = cl.handle;
fn(); // TypeError: Cannot read properties of undefined (reading 'clicks')
\`\`\`

Метод вызван отдельно от объекта, поэтому \`this\` равен \`undefined\` (код классов всегда в строгом режиме). Решения: обернуть вызов в стрелку \`() => cl.handle()\`, привязать \`cl.handle.bind(cl)\` или объявить метод полем-стрелкой — стрелочная функция берёт \`this\` из места создания, то есть из экземпляра:

\`\`\`javascript
class Clicker {
  clicks = 0;
  handle = () => {
    this.clicks++;
  };
}
const cl = new Clicker();
button.addEventListener('click', cl.handle); // this всегда cl
\`\`\`

## Геттеры и сеттеры
**Геттер** (\`get\`) — метод, который вызывается при **чтении** свойства, **сеттер** (\`set\`) — при **записи**. Снаружи они выглядят как обычные свойства, без скобок. Геттеры удобны для вычисляемых значений, сеттеры — для проверки данных.

\`\`\`javascript
class Person {
  constructor(firstName, lastName) {
    this.firstName = firstName;
    this.lastName = lastName;
  }

  get fullName() {
    return this.firstName + ' ' + this.lastName;
  }

  set fullName(value) {
    const parts = value.split(' ');
    this.firstName = parts[0];
    this.lastName = parts[1];
  }
}

const p = new Person('Иван', 'Петров');
console.log(p.fullName);     // Иван Петров — вызов геттера, без скобок
p.fullName = 'Анна Смирнова'; // вызов сеттера
console.log(p.firstName);    // Анна
\`\`\`

Пример с проверкой: температура не может быть ниже абсолютного нуля.

\`\`\`javascript
class Temperature {
  constructor(celsius) {
    this.celsius = celsius;          // здесь уже сработает сеттер
  }
  get celsius() {
    return this._celsius;
  }
  set celsius(value) {
    if (value < -273.15) throw new Error('Ниже абсолютного нуля');
    this._celsius = value;
  }
  get fahrenheit() {
    return this._celsius * 9 / 5 + 32;
  }
}
const t = new Temperature(100);
console.log(t.fahrenheit); // 212
t.celsius = -300;          // Error: Ниже абсолютного нуля
\`\`\`

> Если у свойства есть только геттер без сеттера, присваивание ему значения в строгом режиме (и в модулях) вызывает TypeError, а в обычном скрипте молча игнорируется. Так делают свойства «только для чтения».

## Статические свойства и методы
Ключевое слово \`static\` объявляет свойство или метод, принадлежащий **самому классу**, а не экземплярам. Его вызывают через имя класса. Статика подходит для вспомогательных функций, констант и счётчиков, связанных с классом в целом, а также для альтернативных способов создания объекта («фабричных методов»).

\`\`\`javascript
class User {
  static count = 0;                 // общий счётчик

  constructor(name) {
    this.name = name;
    User.count++;
  }

  static fromString(str) {          // фабричный метод
    const [name] = str.split(':');
    return new User(name);
  }

  static compareByName(a, b) {
    return a.name.localeCompare(b.name);
  }
}

const u1 = new User('Вика');
const u2 = User.fromString('Анна:30');
console.log(User.count);                                  // 2
console.log([u1, u2].sort(User.compareByName).map(u => u.name)); // [ 'Анна', 'Вика' ]
console.log(u1.count);                                    // undefined — у экземпляра нет
\`\`\`

Знакомые примеры статических методов из стандартной библиотеки: \`Array.isArray()\`, \`Object.keys()\`, \`Number.parseInt()\`, \`Math.max()\`, \`Date.now()\`.

## Приватные поля и методы
Иногда данные объекта нельзя менять напрямую: баланс счёта должен меняться только через \`deposit\` и \`withdraw\`, иначе сломаются проверки. Раньше договаривались начинать «внутренние» имена с подчёркивания (\`_balance\`), но это лишь соглашение — доступ всё равно открыт. Теперь в JavaScript есть настоящая приватность: имя, начинающееся с \`#\`, доступно **только внутри класса**.

\`\`\`javascript
class BankAccount {
  #balance = 0;                       // приватное поле

  constructor(owner) {
    this.owner = owner;
  }

  deposit(amount) {
    if (amount <= 0) throw new Error('Сумма должна быть положительной');
    this.#balance += amount;
  }

  withdraw(amount) {
    if (amount > this.#balance) throw new Error('Недостаточно средств');
    this.#balance -= amount;
  }

  get balance() {                     // читать можно, менять напрямую — нет
    return this.#balance;
  }

  #log(msg) {                         // приватный метод
    console.log(msg);
  }
}

const acc = new BankAccount('Анна');
acc.deposit(1000);
acc.withdraw(300);
console.log(acc.balance);   // 700
// console.log(acc.#balance); // SyntaxError: поле недоступно вне класса
// acc.balance = 1000000;   // не сработает: есть только геттер
// (в строгом режиме и в модулях — TypeError, иначе присваивание просто игнорируется)
console.log(acc.balance);   // 700
\`\`\`

Приватные поля обязательно объявлять в теле класса. Принцип «прятать внутреннее устройство и давать наружу только безопасные методы» называется **инкапсуляцией**.

## Наследование: extends
Часто классы похожи: у кошки и собаки есть имя и они умеют есть, но звуки издают разные. Чтобы не дублировать код, общий класс делают **родительским** (базовым), а частные — **дочерними**, которые наследуют всё от родителя и добавляют своё. Наследование задаётся словом \`extends\`.

\`\`\`javascript
class Animal {
  constructor(name) {
    this.name = name;
  }
  eat() {
    return this.name + ' ест';
  }
  speak() {
    return this.name + ' издаёт звук';
  }
}

class Dog extends Animal {
  fetch() {
    return this.name + ' приносит мяч';
  }
}

const rex = new Dog('Рекс');
console.log(rex.eat());    // Рекс ест — метод родителя
console.log(rex.fetch());  // Рекс приносит мяч — собственный метод
console.log(rex instanceof Dog);    // true
console.log(rex instanceof Animal); // true — собака тоже животное
\`\`\`

### super в конструкторе
Если у дочернего класса есть свой \`constructor\`, он **обязан** вызвать \`super(...)\` — конструктор родителя — **до** первого обращения к \`this\`. Иначе будет ошибка \`ReferenceError: Must call super constructor...\`.

\`\`\`javascript
class Cat extends Animal {
  constructor(name, color) {
    super(name);          // родитель заполнит this.name
    this.color = color;   // теперь можно использовать this
  }
}
const murka = new Cat('Мурка', 'рыжая');
console.log(murka.name, murka.color); // Мурка рыжая
\`\`\`

### Переопределение методов и super.method()
Дочерний класс может **переопределить** (override) метод родителя — написать метод с тем же именем. Чтобы при этом использовать родительскую версию, вызывают \`super.имяМетода()\`.

\`\`\`javascript
class Cat extends Animal {
  speak() {                                 // переопределение
    return this.name + ' мяукает';
  }
}

class Parrot extends Animal {
  speak() {
    return super.speak() + ': «Привет!»';   // расширяем родительский метод
  }
}

console.log(new Cat('Барсик').speak());   // Барсик мяукает
console.log(new Parrot('Кеша').speak());  // Кеша издаёт звук: «Привет!»
\`\`\`

## Полиморфизм
Когда разные классы имеют методы с одинаковым именем, код может работать с ними одинаково, не зная конкретного класса. Это называется **полиморфизмом**:

\`\`\`javascript
class Shape {
  area() { return 0; }
  describe() { return this.constructor.name + ': площадь ' + this.area().toFixed(2); }
}
class Circle extends Shape {
  constructor(r) { super(); this.r = r; }
  area() { return Math.PI * this.r ** 2; }
}
class Square extends Shape {
  constructor(a) { super(); this.a = a; }
  area() { return this.a ** 2; }
}

const shapes = [new Circle(1), new Square(3)];
for (const s of shapes) console.log(s.describe());
// Circle: площадь 3.14
// Square: площадь 9.00
\`\`\`

Метод \`describe\` написан один раз в \`Shape\`, но вызывает правильный \`area()\` для каждой фигуры. \`this.constructor.name\` — имя класса объекта.

## instanceof и проверка типа
Оператор \`obj instanceof Class\` проверяет, создан ли объект этим классом или его потомком. Он полезен, когда нужно обработать разные типы объектов по-разному, например разные ошибки:

\`\`\`javascript
class ValidationError extends Error {
  constructor(field, message) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

try {
  throw new ValidationError('email', 'Неверный email');
} catch (e) {
  if (e instanceof ValidationError) {
    console.log(e.field + ': ' + e.message); // email: Неверный email
  } else {
    throw e;
  }
}
\`\`\`

Наследование от встроенного \`Error\` — стандартный способ создавать собственные типы ошибок. Так же можно наследоваться от \`Array\`, \`Map\` и других встроенных классов.

## Метод toString и вывод объектов
Если определить в классе метод \`toString()\`, он будет использоваться, когда объект превращается в строку — например, при сложении со строкой или в шаблонной строке:

\`\`\`javascript
class Point {
  constructor(x, y) { this.x = x; this.y = y; }
  toString() { return '(' + this.x + ', ' + this.y + ')'; }
}
const pt = new Point(2, 5);
console.log('Точка: ' + pt);  // Точка: (2, 5)
console.log(String(pt));      // (2, 5)
\`\`\`

## Классы «под капотом»
До появления \`class\` (ES2015) то же самое писали через функции-конструкторы и прототипы. Класс — это в основном удобный синтаксис поверх этого механизма:

\`\`\`javascript
function OldUser(name) {
  this.name = name;
}
OldUser.prototype.greet = function () {
  return 'Привет, я ' + this.name;
};
console.log(new OldUser('Олег').greet()); // Привет, я Олег
\`\`\`

Но есть и отличия: класс нельзя вызвать без \`new\`, код класса всегда в строгом режиме, а объявление класса не «поднимается» — использовать класс до строки с его объявлением нельзя.

## Композиция вместо глубокого наследования
Наследование удобно, но глубокие цепочки (\`A → B → C → D\`) трудно понимать и менять. Часто лучше **композиция**: объект содержит другие объекты и пользуется их методами. Правило: наследование — для отношения «является» (собака **является** животным), композиция — для «имеет» (машина **имеет** двигатель).

\`\`\`javascript
class Engine {
  start() { return 'двигатель запущен'; }
}
class Car {
  constructor() {
    this.engine = new Engine();   // машина «имеет» двигатель
  }
  drive() {
    return this.engine.start() + ', поехали';
  }
}
console.log(new Car().drive()); // двигатель запущен, поехали
\`\`\`

## Классы и модули
Классы естественно сочетаются с модулями: обычно один класс — один файл, экспортированный по имени или по умолчанию.

\`\`\`javascript
// models/User.js
export class User { /* ... */ }

// main.js
import { User } from './models/User.js';
\`\`\`

## Типичные ошибки
- **Забыли new.** \`User('Анна')\` даёт TypeError.
- **Забыли this.** Внутри метода \`name\` — это переменная, а свойство объекта — \`this.name\`.
- **Запятые между методами.** В теле класса методы не разделяются запятыми.
- **Обращение к this до super().** В конструкторе дочернего класса сначала \`super(...)\`, потом \`this\`.
- **Потеря this в колбэке.** Передали \`obj.method\` в обработчик — используйте стрелку, \`bind\` или поле-стрелку.
- **Бесконечная рекурсия в сеттере.** \`set name(v) { this.name = v; }\` вызывает сам себя. Храните значение в другом поле: \`this._name\` или \`this.#name\`.
- **Вызов статического метода у экземпляра.** \`user.fromString()\` не сработает — нужно \`User.fromString()\`.

## Итоги
- \`class\` описывает чертёж объектов, \`new\` создаёт экземпляр, \`constructor\` заполняет свойства.
- Методы хранятся в прототипе и общие для всех экземпляров; поля класса задают свойства по умолчанию.
- \`get\`/\`set\` — вычисляемые свойства и проверка значений; \`static\` — члены самого класса.
- \`#поле\` — настоящая приватность и инкапсуляция.
- \`extends\` — наследование, \`super(...)\` — вызов конструктора родителя, \`super.method()\` — родительский метод.
- Полиморфизм: одинаковые имена методов — единый код для разных классов; \`instanceof\` проверяет тип.
`,
    tasks: [
      {
        "q": "Класс Rectangle. Опишите класс Rectangle с конструктором (width, height) и методами area(), perimeter() и isSquare(). На входе одна строка: ширина и высота через пробел. Создайте объект через new и выведите три строки: «Площадь: S», «Периметр: P», «Квадрат: да» или «Квадрат: нет».",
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
        "q": "Банковский счёт с приватным балансом. Создайте класс BankAccount: приватное поле #balance = 0, свойство owner, методы deposit(amount) и withdraw(amount) и геттер balance. deposit выбрасывает ошибку «Сумма должна быть положительной», если amount <= 0; withdraw выбрасывает ту же ошибку для amount <= 0 и ошибку «Недостаточно средств», если amount больше баланса. Первая строка ввода — имя владельца, далее команды до конца ввода: «deposit N», «withdraw N», «balance». На balance выведите текущий баланс, на ошибку — «Ошибка: текст». В конце выведите «Итог: ИМЯ — БАЛАНС».",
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
        "q": "Температура: геттеры и сеттеры. Создайте класс Temperature, который хранит значение в градусах Цельсия (в поле _c). Сделайте пары get/set celsius и get/set fahrenheit (F = C × 9 / 5 + 32). Сеттер celsius выбрасывает ошибку «ниже абсолютного нуля», если значение меньше -273.15; сеттер fahrenheit переводит значение в Цельсии и записывает через сеттер celsius (чтобы проверка сработала и здесь). Каждая строка ввода — «C число» или «F число». Для каждой создайте объект, присвойте значение нужному свойству и выведите «C=… F=…» с двумя знаками после точки, а при ошибке — «Ошибка: ниже абсолютного нуля».",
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
        "q": "Статические члены. Создайте класс User со статическим полем count (сколько пользователей создано), конструктором (name, age), методом toString(), возвращающим «Имя (возраст)», статическим фабричным методом fromString(str) для строки вида «Анна:25» и статическим методом oldest(users), возвращающим самого старшего (при равенстве — первого). Каждая строка ввода — «имя:возраст». Создайте пользователей через User.fromString, выведите каждого (через String(user)), затем «Всего: N» и «Старший: …».",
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
        "q": "Класс Stack и проверка скобок. Создайте класс Stack с приватным массивом #items и методами push(x), pop(), peek() (верхний элемент без удаления), isEmpty() и геттером size. С его помощью проверьте, правильно ли расставлены скобки ()[]{} в каждой строке ввода (другие символы игнорируются). Для каждой строки выведите «верно» или «неверно».",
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
        "q": "Фигуры: наследование. Создайте базовый класс Shape с полем name, методом area() (возвращает 0) и методом describe(), возвращающим «name: площадь» с двумя знаками после точки. Наследники: Circle(r) — «Круг», π·r²; Rect(w, h) — «Прямоугольник», w·h; Square(a) наследует Rect и вызывает super(a, a), имя «Квадрат». Каждая строка ввода — «circle r», «rect w h» или «square a». Выведите describe() для каждой фигуры, а в конце — «Сумма площадей: S» (два знака после точки).",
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
        "q": "Животные: переопределение и super. Базовый класс Animal(name) имеет метод speak(), возвращающий «ИМЯ издаёт звук». Наследники: Dog — speak() возвращает «ИМЯ лает»; Cat — «ИМЯ мяукает»; Parrot(name, word) — вызывает super.speak() и добавляет «: ‹word›», то есть «Кеша издаёт звук: «Привет»». Каждая строка ввода: «dog Имя», «cat Имя», «parrot Имя Слово» или «animal Имя». Для неизвестного типа выведите «Неизвестное животное: тип». В конце выведите, сколько создано объектов, являющихся Animal (проверка instanceof).",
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
        "q": "Зарплаты: полиморфизм. Базовый класс Employee(name, base) имеет метод salary() (возвращает base) и метод info(), возвращающий «ИМЯ: ЗАРПЛАТА». Manager(name, base, team) переопределяет salary(): base + 5000 за каждого подчинённого. Intern(name, base) получает 60% от base (округлите Math.round). Строки ввода: «employee Имя База», «manager Имя База Команда», «intern Имя База». Выведите info() каждого, затем «Фонд оплаты: СУММА» и имя сотрудника с самой большой зарплатой в формате «Больше всех: Имя».",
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
        "q": "Своя ошибка валидации. Создайте класс ValidationError extends Error с дополнительным полем field (имя поля) и this.name = 'ValidationError'. Функция validate(name, age, email) бросает ValidationError: для пустого имени — поле name, «пустое имя»; для возраста, который не целое число от 0 до 150, — поле age, «недопустимый возраст»; для email без символа @ — поле email, «нет символа @». Каждая строка ввода — «имя;возраст;email». Выведите «OK: имя» или «Ошибка в поле ПОЛЕ: сообщение». Ловите только ValidationError (проверка instanceof), остальные ошибки пробрасывайте. В конце выведите «Корректных: N из M».",
        "lang": "javascript",
        "solution": "class ValidationError extends Error {\n  constructor(field, message) {\n    super(message);\n    this.name = 'ValidationError';\n    this.field = field;\n  }\n}\n\nfunction validate(name, age, email) {\n  if (!name.trim()) throw new ValidationError('name', 'пустое имя');\n  const n = Number(age);\n  if (!Number.isInteger(n) || n < 0 || n > 150) throw new ValidationError('age', 'недопустимый возраст');\n  if (!email.includes('@')) throw new ValidationError('email', 'нет символа @');\n}\n\nlet ok = 0;\nlet total = 0;\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (!line.trim()) continue;\n  total++;\n  const [name, age, email] = line.split(';');\n  try {\n    validate(name, age, email);\n    console.log('OK: ' + name);\n    ok++;\n  } catch (e) {\n    if (e instanceof ValidationError) {\n      console.log('Ошибка в поле ' + e.field + ': ' + e.message);\n    } else {\n      throw e;\n    }\n  }\n}\nconsole.log('Корректных: ' + ok + ' из ' + total);",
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
        "q": "Список задач на классах (проверяется вручную, в браузере). Создайте класс Task (title, done = false, метод toggle()) и класс TodoList, который получает элемент ul в конструкторе, хранит задачи в приватном массиве и имеет методы add(title), toggle(index), remove(index), геттер remaining (количество невыполненных) и метод render(), перерисовывающий список. Клик по задаче переключает её состояние (выполненные — зачёркнуты), кнопка «×» удаляет. Обработчики объявите полями-стрелками, чтобы не потерять this.",
        "lang": "html",
        "check": false,
        "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Задачи</title>\n  <style>\n    .done { text-decoration: line-through; color: gray; }\n    li { cursor: pointer; }\n  </style>\n</head>\n<body>\n  <form id=\"form\"><input id=\"title\" placeholder=\"Новая задача\"> <button>Добавить</button></form>\n  <ul id=\"list\"></ul>\n  <p>Осталось: <span id=\"left\">0</span></p>\n  <script>\n    class Task {\n      constructor(title, done = false) {\n        this.title = title;\n        this.done = done;\n      }\n      toggle() {\n        this.done = !this.done;\n      }\n    }\n\n    class TodoList {\n      #tasks = [];\n      constructor(ul, counter) {\n        this.ul = ul;\n        this.counter = counter;\n        this.ul.addEventListener('click', this.onClick);\n      }\n      add(title) {\n        this.#tasks.push(new Task(title));\n        this.render();\n      }\n      toggle(index) {\n        this.#tasks[index].toggle();\n        this.render();\n      }\n      remove(index) {\n        this.#tasks.splice(index, 1);\n        this.render();\n      }\n      get remaining() {\n        return this.#tasks.filter((t) => !t.done).length;\n      }\n      onClick = (e) => {\n        const li = e.target.closest('li');\n        if (!li) return;\n        const index = Number(li.dataset.index);\n        if (e.target.matches('button')) this.remove(index);\n        else this.toggle(index);\n      };\n      render() {\n        this.ul.innerHTML = '';\n        this.#tasks.forEach((task, i) => {\n          const li = document.createElement('li');\n          li.dataset.index = i;\n          li.textContent = task.title + ' ';\n          if (task.done) li.classList.add('done');\n          const btn = document.createElement('button');\n          btn.textContent = '×';\n          li.append(btn);\n          this.ul.append(li);\n        });\n        this.counter.textContent = this.remaining;\n      }\n    }\n\n    const todo = new TodoList(document.querySelector('#list'), document.querySelector('#left'));\n    document.querySelector('#form').addEventListener('submit', (e) => {\n      e.preventDefault();\n      const input = document.querySelector('#title');\n      if (input.value.trim()) todo.add(input.value.trim());\n      input.value = '';\n    });\n  </script>\n</body>\n</html>",
        "method": "Данные (массив задач) спрятаны в приватном поле, а изменять их можно только методами, которые сразу вызывают render — так интерфейс всегда соответствует данным. Один обработчик на ul использует делегирование событий. onClick объявлен полем-стрелкой, поэтому this внутри всегда указывает на объект TodoList, даже когда функцию вызывает браузер."
      }
    ],
    quiz: [
      {"q":"Что произойдёт при вызове класса без new: const u = User('Анна');?","o":["Создастся объект","Вернётся undefined","TypeError: класс нельзя вызвать без new","Создастся глобальная переменная name"],"a":2,"e":"Конструктор класса можно вызвать только через new, иначе TypeError."},
      {"q":"Где хранятся методы, объявленные в теле класса?","o":["Копируются в каждый экземпляр","В прототипе класса, общие для всех экземпляров","В глобальном объекте","В статическом поле methods"],"a":1,"e":"Методы лежат в Класс.prototype, поэтому anna.greet === boris.greet."},
      {"q":"Что вернёт typeof User, если User объявлен через class?","o":["'class'","'object'","'function'","'undefined'"],"a":2,"e":"Класс в JavaScript — особая функция-конструктор."},
      {"q":"Как прочитать геттер get fullName() {...} у объекта p?","o":["p.fullName()","p.fullName","p.get('fullName')","p.getFullName()"],"a":1,"e":"Геттер вызывается при обычном чтении свойства, без скобок."},
      {"q":"Как вызвать статический метод fromString класса User?","o":["new User().fromString(s)","User.fromString(s)","User.prototype.fromString(s)","this.fromString(s) в любом месте"],"a":1,"e":"Статические члены принадлежат самому классу и вызываются через его имя."},
      {"q":"Что будет при обращении acc.#balance снаружи класса?","o":["undefined","Значение баланса","SyntaxError — приватное поле недоступно вне класса","0"],"a":2,"e":"Поля с # доступны только внутри тела класса; обращение снаружи — ошибка ещё на этапе разбора кода."},
      {"q":"Что обязан сделать конструктор дочернего класса перед использованием this?","o":["Вызвать super(...)","Вызвать this.constructor()","Объявить все поля","Ничего"],"a":0,"e":"До вызова super(...) объект ещё не создан, и обращение к this вызывает ReferenceError."},
      {"q":"class Dog extends Animal {}; const d = new Dog('Рекс'); Что вернёт d instanceof Animal?","o":["false","true","undefined","Ошибку"],"a":1,"e":"instanceof учитывает всю цепочку наследования: собака тоже является животным."},
      {"q":"Как в переопределённом методе speak() вызвать версию родителя?","o":["parent.speak()","Animal.speak()","super.speak()","this.super()"],"a":2,"e":"super.method() вызывает метод родительского класса для текущего объекта."},
      {"q":"Метод obj.handle передали в addEventListener, и внутри this оказался не obj. Какое решение верное?","o":["Объявить handle полем-стрелкой: handle = () => {...}","Сделать handle статическим","Переименовать handle","Добавить return this"],"a":0,"e":"Стрелочная функция берёт this из места создания — из экземпляра; также подходят bind или обёртка () => obj.handle()."}
    ]
  },
  {
    id: "js-13",
    body: `
## Что такое Node.js
До сих пор наш JavaScript работал в браузере: менял страницу, реагировал на клики, отправлял запросы через fetch. Но JavaScript — это просто язык, и выполнять его можно не только в браузере. **Node.js** — это среда выполнения JavaScript **вне браузера**: на вашем компьютере или на сервере.

Node.js построен на движке **V8** — том же, что выполняет JavaScript в Chrome. К движку добавлены возможности, которых нет в браузере:

- работа с **файлами и папками** (модуль \`fs\`);
- создание **веб-серверов** и работа с сетью (\`http\`, \`net\`);
- запуск других программ, доступ к переменным окружения и аргументам командной строки (\`process\`, \`child_process\`);
- огромная экосистема пакетов **npm**.

Зато в Node.js **нет** того, что связано со страницей: объектов \`window\`, \`document\`, DOM, \`alert\`, \`prompt\`. Язык тот же, окружение — другое.

На Node.js пишут серверы и API (Express, Fastify, NestJS), инструменты разработчика (сборщики Vite и webpack, линтер ESLint, Prettier), консольные утилиты, скрипты автоматизации и даже настольные приложения (Electron — на нём сделан VS Code).

## Установка и первый запуск
Node.js скачивают с официального сайта nodejs.org — выбирайте версию **LTS** (Long Term Support, долгосрочная поддержка): она стабильна и подходит для обучения и работы. Вместе с Node.js устанавливается менеджер пакетов **npm**. Проверить установку можно в терминале:

\`\`\`bash
node --version    # v22.11.0 (у вас может быть другая версия)
npm --version     # 10.9.0
\`\`\`

Создайте файл \`hello.js\`:

\`\`\`javascript
const name = 'мир';
console.log('Привет, ' + name + '!');
console.log(2 + 3);
\`\`\`

и запустите его командой \`node\` с именем файла:

\`\`\`bash
node hello.js
# Привет, мир!
# 5
\`\`\`

\`console.log\` в Node.js печатает прямо в терминал. Если запустить \`node\` без файла, откроется **REPL** — интерактивная консоль, где можно вводить выражения и сразу видеть результат (как консоль браузера). Выход — \`.exit\` или дважды Ctrl+C.

\`\`\`bash
node
> 2 ** 10
1024
> [1, 2, 3].map(x => x * 2)
[ 2, 4, 6 ]
> .exit
\`\`\`

> Для автоматического перезапуска скрипта при изменении файла используйте node --watch app.js — удобно во время разработки.

## Глобальные объекты Node.js
Вместо \`window\` в Node.js глобальный объект называется \`global\`. Универсальное имя, работающее везде (и в браузере, и в Node.js), — \`globalThis\`. Многие привычные вещи доступны и здесь: \`console\`, \`setTimeout\`, \`setInterval\`, \`fetch\` (с Node.js 18), \`URL\`, \`JSON\`, \`Math\`, \`Promise\`.

Самый важный глобальный объект Node.js — \`process\`: информация о текущем запущенном процессе.

### process.argv: аргументы командной строки
Массив \`process.argv\` содержит аргументы, с которыми запустили программу. Первые два элемента — путь к \`node\` и путь к скрипту, а ваши аргументы начинаются с индекса 2:

\`\`\`javascript
// greet.js
console.log(process.argv);
const args = process.argv.slice(2);
console.log('Привет, ' + (args[0] || 'гость'));
\`\`\`

\`\`\`bash
node greet.js Анна --loud
# [ '/usr/bin/node', '/home/user/greet.js', 'Анна', '--loud' ]
# Привет, Анна
\`\`\`

Все аргументы приходят **строками**: \`node calc.js 2 3\` даст \`['2', '3']\`, и для сложения их надо превратить в числа через \`Number()\`. Флаги вида \`--name Анна\` или \`--verbose\` разбирают вручную или встроенной функцией \`parseArgs\` из модуля \`node:util\`; в больших утилитах используют пакеты commander или yargs.

### process.env: переменные окружения
\`process.env\` — объект с переменными окружения. В них принято хранить настройки, которые отличаются на разных машинах: порт сервера, адрес базы данных, секретные ключи. Значения всегда строки (или \`undefined\`, если переменная не задана).

\`\`\`javascript
const port = Number(process.env.PORT) || 3000;
const mode = process.env.NODE_ENV ?? 'development';
console.log('Порт: ' + port + ', режим: ' + mode);
\`\`\`

\`\`\`bash
PORT=8080 NODE_ENV=production node server.js   # Linux / macOS
# Порт: 8080, режим: production
\`\`\`

Часто переменные хранят в файле \`.env\` (строки вида \`PORT=8080\`). Node.js 20+ умеет загружать его сам: \`node --env-file=.env app.js\`. Файл \`.env\` с секретами **никогда** не добавляют в git.

### Код завершения
Программа сообщает операционной системе, успешно ли она завершилась, **кодом выхода**: 0 — успех, любое другое число — ошибка. Это важно для скриптов и CI: по коду система понимает, что что-то пошло не так.

\`\`\`javascript
if (process.argv.length < 3) {
  console.error('Использование: node app.js <файл>');
  process.exit(1);           // завершить с кодом ошибки
}
\`\`\`

\`console.error\` пишет в поток ошибок (stderr), а не в обычный вывод (stdout). Ещё полезны \`process.cwd()\` — текущая рабочая папка и \`process.platform\` — операционная система (\`'win32'\`, \`'linux'\`, \`'darwin'\`).

## Модули в Node.js
В Node.js есть две системы модулей. Исторически первая — **CommonJS**: \`require\` для импорта и \`module.exports\` для экспорта.

\`\`\`javascript
// math.js (CommonJS)
function sum(a, b) { return a + b; }
module.exports = { sum };

// app.js
const { sum } = require('./math');   // расширение можно не писать
const fs = require('fs');             // встроенный модуль
console.log(sum(2, 3));               // 5
\`\`\`

Современный способ — **ES-модули**, те же \`import\`/\`export\`, что в браузере. Чтобы Node.js воспринимал файлы \`.js\` как ES-модули, в \`package.json\` указывают \`"type": "module"\`, либо дают файлам расширение \`.mjs\`.

\`\`\`javascript
// app.js при "type": "module"
import { readFile } from 'node:fs/promises';
import { sum } from './math.js';      // в ESM расширение обязательно
console.log(sum(2, 3));
\`\`\`

Встроенные модули рекомендуется импортировать с префиксом \`node:\` (\`node:fs\`, \`node:path\`) — так сразу видно, что это часть Node.js, а не пакет из npm. В CommonJS доступны переменные \`__dirname\` (папка текущего файла) и \`__filename\`; в ES-модулях вместо них есть \`import.meta.dirname\` и \`import.meta.filename\` (Node.js 20.11+).

## Модуль path: работа с путями
Пути в Windows пишутся через \`\\\`, а в Linux и macOS — через \`/\`. Склеивать пути вручную строками ненадёжно. Модуль \`path\` делает это правильно для текущей системы:

\`\`\`javascript
import path from 'node:path';

console.log(path.join('src', 'utils', 'format.js')); // src/utils/format.js
console.log(path.join('/app', 'src', '..', 'public')); // /app/public — '..' сокращается
console.log(path.basename('/home/anna/report.pdf'));   // report.pdf
console.log(path.extname('photo.backup.jpg'));        // .jpg
console.log(path.dirname('/home/anna/report.pdf'));    // /home/anna
console.log(path.resolve('data', 'users.json'));      // абсолютный путь от текущей папки
\`\`\`

\`path.join\` соединяет части через правильный разделитель и **нормализует** путь: убирает лишние \`/\`, сегменты \`.\` (текущая папка) и обрабатывает \`..\` (папка выше). \`path.resolve\` строит **абсолютный** путь.

## Модуль fs: файловая система
Модуль \`fs\` (file system) читает и пишет файлы, создаёт папки, получает информацию о файлах. У большинства функций есть три варианта:

- синхронный: \`fs.readFileSync\` — блокирует программу до окончания операции; удобно в простых скриптах;
- на колбэках: \`fs.readFile(path, callback)\` — старый стиль;
- на промисах: \`fs.promises.readFile\` или \`import { readFile } from 'node:fs/promises'\` — современный стиль с \`async/await\`.

\`\`\`javascript
import { readFile, writeFile, appendFile, mkdir, readdir } from 'node:fs/promises';

const text = await readFile('notes.txt', 'utf8');  // без 'utf8' получите Buffer (байты)
console.log(text.split('\\n').length + ' строк');

await writeFile('out.txt', 'Привет!\\n');           // создать или перезаписать
await appendFile('out.txt', 'Ещё строка\\n');       // дописать в конец
await mkdir('logs', { recursive: true });           // создать папку (и родителей)
const files = await readdir('.');                   // список файлов в папке
console.log(files);
\`\`\`

Работа с JSON — очень частая задача: прочитать файл, разобрать \`JSON.parse\`, изменить, сохранить обратно \`JSON.stringify\` (третий аргумент — отступ для красивого форматирования):

\`\`\`javascript
const data = JSON.parse(await readFile('users.json', 'utf8'));
data.push({ name: 'Анна', age: 25 });
await writeFile('users.json', JSON.stringify(data, null, 2));
\`\`\`

Ошибки (например, файла нет) обрабатывают через \`try/catch\`. У ошибки есть свойство \`code\`: \`'ENOENT'\` — файл не найден, \`'EACCES'\` — нет прав.

\`\`\`javascript
try {
  await readFile('missing.txt', 'utf8');
} catch (err) {
  if (err.code === 'ENOENT') console.log('Файл не найден');
  else throw err;
}
\`\`\`

## Событийный цикл и неблокирующий ввод-вывод
Node.js выполняет ваш JavaScript в **одном потоке**. Как же сервер обслуживает тысячи клиентов одновременно? Секрет в **неблокирующем вводе-выводе**: пока файл читается с диска или ждётся ответ базы данных, Node.js не стоит на месте, а выполняет другой код. Когда операция завершается, её колбэк (или продолжение после \`await\`) ставится в очередь и выполняется **событийным циклом** (event loop) — тем же механизмом, что вы видели в уроке про асинхронность.

\`\`\`javascript
import { readFile } from 'node:fs/promises';

console.log('1: начинаем читать');
readFile('big.txt', 'utf8').then(() => console.log('3: файл прочитан'));
console.log('2: продолжаем работу, не дожидаясь');
// 1: начинаем читать
// 2: продолжаем работу, не дожидаясь
// 3: файл прочитан
\`\`\`

Отсюда главное правило Node.js: **не блокируйте событийный цикл**. Синхронные функции (\`readFileSync\`) и долгие вычисления в обработчике запроса заставляют ждать всех остальных клиентов. В скрипте, который запускается один раз, \`readFileSync\` допустим, а на сервере используйте асинхронные версии.

## События: EventEmitter
Многие объекты Node.js (сервер, потоки, процесс) сообщают о происходящем через **события**, как элементы DOM в браузере. Основа — класс \`EventEmitter\` из модуля \`node:events\`: подписка методом \`on\`, генерация события методом \`emit\`, однократная подписка — \`once\`.

\`\`\`javascript
import { EventEmitter } from 'node:events';

class Shop extends EventEmitter {
  buy(item) {
    this.emit('purchase', item, 1);   // сообщить подписчикам
  }
}

const shop = new Shop();
shop.on('purchase', (item, qty) => console.log('Куплено: ' + item + ' x' + qty));
shop.once('purchase', () => console.log('Первая покупка!'));

shop.buy('чай');
// Куплено: чай x1
// Первая покупка!
shop.buy('кофе');
// Куплено: кофе x1
\`\`\`

Внутри \`EventEmitter\` устроен просто: объект хранит для каждого имени события массив функций-обработчиков, а \`emit\` по очереди вызывает их с переданными аргументами. Отписаться можно методом \`off(имя, функция)\`.

## Простой веб-сервер: модуль http
Встроенный модуль \`http\` позволяет за несколько строк создать веб-сервер. Функция-обработчик вызывается на **каждый** запрос и получает два объекта: \`req\` (запрос: метод, адрес, заголовки) и \`res\` (ответ, который мы формируем).

\`\`\`javascript
import http from 'node:http';

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Главная страница');
  } else if (req.method === 'GET' && req.url === '/api/time') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ time: new Date().toISOString() }));
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Не найдено');
  }
});

server.listen(3000, () => {
  console.log('Сервер запущен: http://localhost:3000');
});
\`\`\`

Запустите \`node server.js\` и откройте адрес в браузере. Сервер работает, пока вы не остановите его клавишами Ctrl+C. Выбор ответа по методу и адресу называется **маршрутизацией** (routing). В реальных проектах её удобнее делать фреймворком, например Express, но знать, как это устроено внутри, полезно.

## npm и package.json
**npm** (Node Package Manager) — менеджер пакетов: он скачивает чужие библиотеки из реестра npmjs.com и следит за зависимостями проекта. Сведения о проекте хранятся в файле **package.json** в его корне. Создать его можно командой:

\`\`\`bash
npm init -y        # создать package.json со значениями по умолчанию
\`\`\`

\`\`\`text
{
  "name": "my-app",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "node src/index.js",
    "dev": "node --watch src/index.js",
    "test": "node --test"
  },
  "dependencies": {
    "express": "^4.21.0"
  },
  "devDependencies": {
    "eslint": "^9.0.0"
  }
}
\`\`\`

### Установка пакетов
\`\`\`bash
npm install express          # добавить в dependencies
npm install -D eslint        # добавить в devDependencies (нужен только при разработке)
npm install                  # установить всё, что перечислено в package.json
npm uninstall express        # удалить пакет
\`\`\`

Пакеты попадают в папку **node_modules**. Она бывает огромной, её **не добавляют в git** (пишут в \`.gitignore\`): любой может восстановить её командой \`npm install\`. Файл **package-lock.json** фиксирует точные версии всех установленных пакетов, чтобы у всех разработчиков проект собирался одинаково, — его в git добавляют.

После установки пакет подключается по «голому» имени — Node.js сам найдёт его в node_modules:

\`\`\`javascript
import express from 'express';
\`\`\`

### Версии пакетов (semver)
Версии пакетов записываются по правилам **семантического версионирования**: \`МАЖОР.МИНОР.ПАТЧ\`, например \`4.21.0\`. ПАТЧ растёт при исправлении ошибок, МИНОР — при добавлении возможностей без поломок, МАЖОР — при несовместимых изменениях. Символ перед версией задаёт допустимый диапазон:

- \`^4.21.0\` — любые версии \`4.x.x\`, не меньше \`4.21.0\` (мажорная версия фиксирована) — вариант по умолчанию;
- \`~4.21.0\` — только патчи: \`4.21.x\`;
- \`4.21.0\` — ровно эта версия.

### Скрипты npm и npx
Раздел \`scripts\` хранит команды проекта. Запускают их через \`npm run имя\`; для \`start\` и \`test\` слово \`run\` можно опустить:

\`\`\`bash
npm start          # node src/index.js
npm run dev        # node --watch src/index.js
npm test
\`\`\`

Команда \`npx\` запускает утилиту из пакета без глобальной установки: \`npx serve .\` поднимет локальный сервер для статических файлов, \`npx eslint .\` проверит код.

## Типичные ошибки
- **Использование document или window в Node.js.** \`ReferenceError: document is not defined\` — в Node.js нет DOM.
- **Аргументы как числа.** \`process.argv\` и \`process.env\` содержат строки — не забывайте \`Number()\`.
- **Смешивание require и import.** В ES-модуле (\`"type": "module"\`) \`require\` не определён, а в CommonJS нельзя писать \`import ... from\`.
- **Пути относительно не той папки.** Относительный путь в \`readFile('data.json')\` считается от **текущей папки терминала** (\`process.cwd()\`), а не от файла скрипта. Используйте \`path.join(import.meta.dirname, 'data.json')\` или \`__dirname\`.
- **Забыли кодировку.** \`readFile('a.txt')\` без \`'utf8'\` возвращает Buffer, а не строку.
- **node_modules в git.** Добавьте папку в \`.gitignore\`.
- **Блокирующий код на сервере.** Синхронные операции и тяжёлые циклы в обработчике запросов замедляют всех клиентов.

## Итоги
- Node.js — среда выполнения JavaScript на движке V8 вне браузера: файлы, сеть, процессы, но без DOM.
- \`node file.js\` запускает скрипт, \`node\` без аргументов — REPL.
- \`process.argv\` — аргументы (с индекса 2), \`process.env\` — переменные окружения, \`process.exit(code)\` — код выхода.
- Модули: CommonJS (\`require\`/\`module.exports\`) и ES-модули (\`import\`/\`export\`, \`"type": "module"\`).
- \`path\` — безопасная работа с путями, \`fs/promises\` — файлы, \`events\` — EventEmitter, \`http\` — веб-сервер.
- Node.js однопоточный, но не блокируется на вводе-выводе благодаря событийному циклу.
- npm: \`package.json\`, \`npm install\`, \`node_modules\`, \`package-lock.json\`, semver, \`npm run\`, \`npx\`.
`,
    tasks: [
      {
        "q": "Сумма аргументов командной строки. В Node.js аргументы лежат в массиве process.argv: [путь к node, путь к скрипту, аргументы...]. Здесь массив смоделирован: на входе одна строка — команда запуска, например «node sum.js 2 3 10»; разбейте её по пробелам и получите аргументы через slice(2). Если аргументов нет — выведите «Использование: node sum.js <числа>». Если какой-то аргумент не число — выведите «Ошибка: X — не число» (для первого такого). Иначе выведите «Сумма: S».",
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
        "q": "Разбор флагов. Напишите упрощённый парсер аргументов. На входе — команда запуска «node app.js ...». Аргументы (с индекса 2) разбираются так: «--key value» — флаг key со строковым значением, если следующий аргумент не начинается с «-»; иначе «--key» — флаг со значением true; «-v» (один дефис) — каждая буква после дефиса становится флагом со значением true («-abc» даёт a, b, c); остальные аргументы — позиционные. Выведите две строки: «флаги: » + JSON.stringify(объект флагов) и «позиционные: » + JSON.stringify(массив).",
        "lang": "javascript",
        "solution": "const args = prompt().split(' ').slice(2).filter(Boolean);\nconst flags = {};\nconst positional = [];\n\nfor (let i = 0; i < args.length; i++) {\n  const a = args[i];\n  if (a.startsWith('--')) {\n    const key = a.slice(2);\n    const next = args[i + 1];\n    if (next !== undefined && !next.startsWith('-')) {\n      flags[key] = next;\n      i++;\n    } else {\n      flags[key] = true;\n    }\n  } else if (a.startsWith('-') && a.length > 1) {\n    for (const ch of a.slice(1)) flags[ch] = true;\n  } else {\n    positional.push(a);\n  }\n}\nconsole.log('флаги: ' + JSON.stringify(flags));\nconsole.log('позиционные: ' + JSON.stringify(positional));",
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
        "q": "Своя path.join. На входе одна строка — части пути через пробел. Склейте их через «/» и нормализуйте, как path.join в Linux: несколько «/» подряд превращаются в один, сегменты «.» убираются, «..» удаляет предыдущий сегмент (если удалять нечего и путь относительный — «..» остаётся; у абсолютного пути выше корня не подняться). Путь абсолютный, если первая часть начинается с «/». Пустой относительный результат — «.», пустой абсолютный — «/».",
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
        "q": "Разбор файла .env. На входе содержимое файла .env (читайте весь ввод из input): строки вида KEY=VALUE. Пустые строки и строки, начинающиеся с #, пропускайте; пробелы вокруг ключа и значения убирайте; если значение заключено в одинарные или двойные кавычки — снимите их; знак = внутри значения сохраняется (делите только по первому). Затем выведите: «Переменных: N», «PORT: …» (число, по умолчанию 3000), «NODE_ENV: …» (по умолчанию development), «DEBUG: true/false» (true только если значение — строка true) и «DB_URL: …» (или «не задан»).",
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
        "q": "Свой EventEmitter. Реализуйте класс EventEmitter с методами on(event, fn), once(event, fn) (обработчик срабатывает один раз), off(event, fn) и emit(event, ...args), который вызывает обработчики в порядке подписки и возвращает true, если они были, иначе false. Команды на входе (до конца ввода): «on СОБЫТИЕ ИМЯ», «once СОБЫТИЕ ИМЯ», «off СОБЫТИЕ ИМЯ», «emit СОБЫТИЕ аргументы...». Обработчик с именем ИМЯ выводит «ИМЯ: аргументы через пробел». Если у emit не было слушателей — выведите «нет слушателей: СОБЫТИЕ». Для одного имени используйте одну и ту же функцию, чтобы off мог её найти.",
        "lang": "javascript",
        "solution": "class EventEmitter {\n  #listeners = {};\n  on(event, fn) {\n    (this.#listeners[event] ??= []).push(fn);\n    return this;\n  }\n  once(event, fn) {\n    const wrapper = (...args) => {\n      this.off(event, wrapper);\n      fn(...args);\n    };\n    return this.on(event, wrapper);\n  }\n  off(event, fn) {\n    const list = this.#listeners[event];\n    if (list) this.#listeners[event] = list.filter((f) => f !== fn);\n    return this;\n  }\n  emit(event, ...args) {\n    const list = this.#listeners[event];\n    if (!list || list.length === 0) return false;\n    for (const fn of [...list]) fn(...args);\n    return true;\n  }\n}\n\nconst handlers = {};\nconst handler = (name) => (handlers[name] ??= (...args) => console.log(name + ': ' + args.join(' ')));\n\nconst emitter = new EventEmitter();\nlet line;\nwhile ((line = prompt()) !== null) {\n  const [cmd, event, ...rest] = line.split(' ');\n  if (cmd === 'on') emitter.on(event, handler(rest[0]));\n  else if (cmd === 'once') emitter.once(event, handler(rest[0]));\n  else if (cmd === 'off') emitter.off(event, handler(rest[0]));\n  else if (cmd === 'emit' && !emitter.emit(event, ...rest)) console.log('нет слушателей: ' + event);\n}",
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
        "q": "Анализ package.json. На входе содержимое package.json (читайте весь ввод из input и разберите JSON.parse). Выведите: «ИМЯ@ВЕРСИЯ»; «Скрипты: » и имена скриптов через запятую с пробелом в алфавитном порядке (или «нет»); «Зависимостей: N, для разработки: M»; затем все зависимости (dependencies и devDependencies вместе) в алфавитном порядке, каждая на своей строке: «- имя версия» и пометка « (dev)» для devDependencies. Учтите, что любого из разделов scripts, dependencies, devDependencies может не быть.",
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
        "q": "Подходит ли версия? Каждая строка ввода — «ДИАПАЗОН ВЕРСИЯ», например «^1.2.3 1.5.0». Диапазон бывает трёх видов: «^X.Y.Z» — подходит любая версия с той же мажорной частью X, не меньше X.Y.Z; «~X.Y.Z» — та же мажорная и минорная часть, патч не меньше Z; «X.Y.Z» — ровно эта версия. Для каждой строки выведите «да» или «нет». Версии сравнивайте как числа по частям (1.10.0 больше 1.9.0).",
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
        "q": "Маршрутизатор HTTP-сервера. Смоделируйте обработчик запросов сервера на Node.js. Данные: массив users = [{ id: 1, name: 'Анна' }, { id: 2, name: 'Борис' }]. Каждая строка ввода — «МЕТОД ПУТЬ». Правила: GET / → «200 Главная»; GET /api/users → «200 » + JSON списка; GET /api/users/ЧИСЛО → «200 » + JSON пользователя или «404 Пользователь не найден»; POST /api/users → «201 Создано»; любой другой метод для путей /, /api/users и /api/users/ЧИСЛО → «405 Метод не поддерживается»; всё остальное → «404 Не найдено». Учтите, что адрес может содержать query-строку (?page=2) — её нужно отбросить.",
        "lang": "javascript",
        "solution": "const users = [{ id: 1, name: 'Анна' }, { id: 2, name: 'Борис' }];\n\nfunction handle(method, url) {\n  const path = url.split('?')[0];\n  if (path === '/') {\n    return method === 'GET' ? '200 Главная' : '405 Метод не поддерживается';\n  }\n  if (path === '/api/users') {\n    if (method === 'GET') return '200 ' + JSON.stringify(users);\n    if (method === 'POST') return '201 Создано';\n    return '405 Метод не поддерживается';\n  }\n  const m = path.match(/^\\/api\\/users\\/(\\d+)$/);\n  if (m) {\n    if (method !== 'GET') return '405 Метод не поддерживается';\n    const user = users.find((u) => u.id === Number(m[1]));\n    return user ? '200 ' + JSON.stringify(user) : '404 Пользователь не найден';\n  }\n  return '404 Не найдено';\n}\n\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (!line.trim()) continue;\n  const [method, url] = line.split(' ');\n  console.log(handle(method, url));\n}",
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
        "q": "Утилита подсчёта строк (выполняется в терминале, проверяется вручную). Создайте папку проекта, выполните npm init -y и добавьте в package.json \"type\": \"module\" и скрипт \"stats\": \"node stats.js\". Напишите stats.js, который принимает пути к файлам из process.argv, для каждого читает файл через fs/promises и выводит имя файла (path.basename), число строк, слов и символов; если файла нет (ошибка ENOENT) — пишет сообщение в console.error и в конце завершается с кодом 1. Без аргументов — выводит подсказку и завершается с кодом 1. Запустите: npm run stats -- stats.js package.json missing.txt и проверьте код выхода командой echo $?.",
        "lang": "javascript",
        "check": false,
        "solution": "// stats.js\nimport { readFile } from 'node:fs/promises';\nimport path from 'node:path';\n\nconst files = process.argv.slice(2);\nif (files.length === 0) {\n  console.error('Использование: node stats.js <файл> [файл...]');\n  process.exit(1);\n}\n\nlet failed = false;\nfor (const file of files) {\n  try {\n    const text = await readFile(file, 'utf8');\n    const lines = text.split('\\n').length;\n    const words = text.split(/\\s+/).filter(Boolean).length;\n    console.log(path.basename(file) + ': строк ' + lines + ', слов ' + words + ', символов ' + text.length);\n  } catch (err) {\n    if (err.code === 'ENOENT') {\n      console.error('Файл не найден: ' + file);\n      failed = true;\n    } else {\n      throw err;\n    }\n  }\n}\nif (failed) process.exit(1);\n\n// Терминал:\n// npm init -y\n// (в package.json: \"type\": \"module\", \"scripts\": { \"stats\": \"node stats.js\" })\n// npm run stats -- stats.js package.json missing.txt\n// echo $?    -> 1",
        "method": "Аргументы после «--» npm передаёт самому скрипту, и они попадают в process.argv начиная с индекса 2. В ES-модуле можно писать await на верхнем уровне. Отсутствующий файл распознаём по err.code === 'ENOENT', а остальные ошибки пробрасываем. Сообщения об ошибках идут в stderr (console.error), а ненулевой код выхода позволяет другим программам и CI понять, что что-то пошло не так."
      },
      {
        "q": "Свой API-сервер (выполняется в терминале и браузере, проверяется вручную). С помощью модуля node:http создайте сервер на порту из переменной окружения PORT (по умолчанию 3000). Маршруты: GET / — текст приветствия; GET /api/notes — JSON со списком заметок из файла notes.json (если файла нет — пустой список); POST /api/notes — читает тело запроса (JSON { text }), добавляет заметку с id и датой, сохраняет файл и отвечает 201; остальное — 404. Добавьте скрипты start и dev (node --watch). Проверьте сервер в браузере и командой curl -X POST -H \"Content-Type: application/json\" -d '{\"text\":\"Купить хлеб\"}' http://localhost:3000/api/notes.",
        "lang": "javascript",
        "check": false,
        "solution": "// server.js  (\"type\": \"module\" в package.json)\nimport http from 'node:http';\nimport { readFile, writeFile } from 'node:fs/promises';\n\nconst PORT = Number(process.env.PORT) || 3000;\nconst FILE = 'notes.json';\n\nasync function loadNotes() {\n  try {\n    return JSON.parse(await readFile(FILE, 'utf8'));\n  } catch (err) {\n    if (err.code === 'ENOENT') return [];\n    throw err;\n  }\n}\n\nfunction readBody(req) {\n  return new Promise((resolve, reject) => {\n    let data = '';\n    req.on('data', (chunk) => { data += chunk; });\n    req.on('end', () => resolve(data));\n    req.on('error', reject);\n  });\n}\n\nfunction sendJson(res, status, obj) {\n  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });\n  res.end(JSON.stringify(obj));\n}\n\nconst server = http.createServer(async (req, res) => {\n  try {\n    if (req.method === 'GET' && req.url === '/') {\n      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });\n      res.end('Привет! Это сервер заметок.');\n    } else if (req.method === 'GET' && req.url === '/api/notes') {\n      sendJson(res, 200, await loadNotes());\n    } else if (req.method === 'POST' && req.url === '/api/notes') {\n      const { text } = JSON.parse(await readBody(req));\n      const notes = await loadNotes();\n      const note = { id: notes.length + 1, text, created: new Date().toISOString() };\n      notes.push(note);\n      await writeFile(FILE, JSON.stringify(notes, null, 2));\n      sendJson(res, 201, note);\n    } else {\n      sendJson(res, 404, { error: 'Не найдено' });\n    }\n  } catch (err) {\n    sendJson(res, 400, { error: err.message });\n  }\n});\n\nserver.listen(PORT, () => console.log('Сервер: http://localhost:' + PORT));\n\n// package.json → \"scripts\": { \"start\": \"node server.js\", \"dev\": \"node --watch server.js\" }",
        "method": "Обработчик createServer вызывается на каждый запрос; маршрут выбираем по req.method и req.url. Тело POST-запроса приходит частями через события data и end объекта req (он — EventEmitter), поэтому оборачиваем их в Promise. Файл читаем и пишем асинхронно, чтобы не блокировать событийный цикл. Ошибки разбора JSON превращаем в ответ 400, а не в падение сервера."
      }
    ],
    quiz: [
      {"q":"Что такое Node.js?","o":["Фреймворк для вёрстки страниц","Среда выполнения JavaScript вне браузера на движке V8","Новая версия языка JavaScript","Браузер без интерфейса"],"a":1,"e":"Node.js выполняет JavaScript на компьютере или сервере и добавляет работу с файлами, сетью и процессами."},
      {"q":"Чего НЕТ в Node.js?","o":["console.log","setTimeout","document и DOM","Promise"],"a":2,"e":"DOM — часть браузера. В Node.js нет страницы, поэтому нет document и window."},
      {"q":"Команда node app.js hello world. Что лежит в process.argv[2]?","o":["'hello'","'app.js'","'world'","Путь к node"],"a":0,"e":"Индексы 0 и 1 — путь к node и к скрипту, аргументы начинаются с индекса 2."},
      {"q":"Какой тип у process.env.PORT, если переменная задана как PORT=8080?","o":["number","boolean","object","string"],"a":3,"e":"Переменные окружения всегда строки — для вычислений их переводят через Number()."},
      {"q":"Что выведет path.join('/app', 'src', '..', 'public')?","o":["/app/src/../public","/app/public","/public","app/public"],"a":1,"e":"path.join нормализует путь: '..' убирает предыдущий сегмент src."},
      {"q":"Что вернёт await readFile('a.txt') из node:fs/promises без указания кодировки?","o":["Строку","Массив строк","undefined","Buffer с байтами файла"],"a":3,"e":"Без кодировки возвращается Buffer; чтобы получить текст, передайте 'utf8'."},
      {"q":"Что нужно сделать, чтобы файлы .js в Node.js понимали import/export?","o":["Ничего, CommonJS понимает import","Установить пакет esm-loader","Добавить \"type\": \"module\" в package.json (или использовать .mjs)","Запускать через npx"],"a":2,"e":"По умолчанию .js — CommonJS; \"type\": \"module\" переключает проект на ES-модули."},
      {"q":"Какую папку НЕ добавляют в git?","o":["node_modules","src","public","test"],"a":0,"e":"node_modules восстанавливается командой npm install по package.json и package-lock.json."},
      {"q":"Какие версии подходят под диапазон ^2.3.0 в package.json?","o":["Только 2.3.0","2.3.x","2.3.0 и выше, но меньше 3.0.0","Любые версии"],"a":2,"e":"Каретка фиксирует мажорную версию: подходят минорные и патч-обновления."},
      {"q":"Почему на сервере не стоит использовать readFileSync в обработчике запросов?","o":["Он не умеет читать UTF-8","Он работает только в браузере","Он удаляет файл после чтения","Он блокирует событийный цикл, и остальные клиенты ждут"],"a":3,"e":"Node.js однопоточный: синхронная операция останавливает обработку всех остальных запросов."}
    ]
  }
]);
