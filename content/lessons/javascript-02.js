// JavaScript course — lessons js-5 … js-8 (arrays, objects, DOM, events).
addLessons("javascript", [
  {
    id: "js-5",
    body: `
## Что такое массив
До сих пор каждая переменная хранила одно значение: число, строку, boolean. Но в программах постоянно встречаются **наборы** данных: список покупок, оценки ученика, товары в корзине, сообщения в чате. Заводить переменные \`score1\`, \`score2\`, \`score3\`… неудобно и невозможно, если заранее неизвестно, сколько будет значений.

**Массив** (array) — это упорядоченный список значений. У каждого элемента есть **индекс** — номер позиции. Нумерация начинается с **нуля**: первый элемент имеет индекс 0, второй — 1 и так далее.

\`\`\`javascript
const fruits = ["яблоко", "банан", "груша"];
console.log(fruits);        // [ 'яблоко', 'банан', 'груша' ]
console.log(fruits[0]);     // яблоко
console.log(fruits[2]);     // груша
console.log(fruits.length); // 3
\`\`\`

В массиве могут лежать значения любых типов, даже вперемешку, и другие массивы. Но на практике массив почти всегда хранит однотипные данные — так с ним проще работать.

\`\`\`javascript
const mixed = [1, "два", true, null, [5, 6]];
console.log(typeof mixed);          // object
console.log(Array.isArray(mixed));  // true
console.log(mixed[4][1]);           // 6
\`\`\`

> typeof для массива возвращает "object" — массив в JavaScript является особым видом объекта. Чтобы проверить, массив ли перед вами, используйте Array.isArray().

## Создание массива
Чаще всего массив создают **литералом** — квадратными скобками:
\`\`\`javascript
const empty = [];                 // пустой массив
const nums = [10, 20, 30];
const names = [
  "Анна",
  "Борис",
  "Вика",   // висячая запятая в конце разрешена
];
\`\`\`

Другие способы:
\`\`\`javascript
const zeros = new Array(3).fill(0);       // [0, 0, 0]
const letters = Array.from("abc");        // ['a', 'b', 'c']
const squares = Array.from({ length: 5 }, (_, i) => i * i);
console.log(squares);                     // [0, 1, 4, 9, 16]
const chars = [..."привет"];             // ['п','р','и','в','е','т']
\`\`\`
\`Array.from\` превращает в массив всё, что можно перебрать (строку, набор), а второй аргумент — функция, которая вычисляет каждый элемент. Запись \`...\` (spread, «расширение») разворачивает перебираемое значение в отдельные элементы — мы ещё встретим её ниже.

### Строка → массив и обратно: split и join
Ввод от пользователя обычно приходит строкой. Метод строки \`split(разделитель)\` режет её на части и возвращает массив строк. Метод массива \`join(разделитель)\` склеивает элементы обратно в строку.
\`\`\`javascript
const line = "5 12 7 3";
const parts = line.split(" ");
console.log(parts);              // [ '5', '12', '7', '3' ]  — это строки!
const numbers = parts.map(Number);
console.log(numbers);            // [ 5, 12, 7, 3 ]
console.log(numbers.join(", ")); // 5, 12, 7, 3
console.log(numbers.join(""));   // 51273
console.log("a-b-c".split("-")); // [ 'a', 'b', 'c' ]
console.log("кот".split(""));    // [ 'к', 'о', 'т' ]
\`\`\`
Запомните связку \`prompt().split(" ").map(Number)\` — так в задачах этого урока читается строка чисел через пробел. Что делает \`map\`, разберём чуть позже.

## Доступ к элементам и изменение
Элемент читают и записывают по индексу. Если индекса нет, результат — \`undefined\` (ошибки не будет).
\`\`\`javascript
const colors = ["красный", "зелёный", "синий"];
colors[1] = "жёлтый";
console.log(colors);      // [ 'красный', 'жёлтый', 'синий' ]
console.log(colors[10]);  // undefined
console.log(colors[colors.length - 1]); // синий — последний элемент
console.log(colors.at(-1));             // синий
console.log(colors.at(-2));             // жёлтый
\`\`\`
Метод \`at(i)\` понимает отрицательные индексы: \`-1\` — последний элемент, \`-2\` — предпоследний. Обычные квадратные скобки так не умеют: \`colors[-1]\` вернёт \`undefined\`.

### const и массивы
Объявление \`const\` запрещает **присвоить переменной другой массив**, но не запрещает менять содержимое:
\`\`\`javascript
const list = [1, 2];
list.push(3);       // можно: меняем содержимое
list[0] = 100;      // можно
console.log(list);  // [ 100, 2, 3 ]
// list = [5, 6];   // TypeError: Assignment to constant variable.
\`\`\`

### Свойство length
\`length\` — это «последний индекс + 1». Его можно уменьшить, чтобы обрезать массив, а \`arr.length = 0\` очищает массив целиком.
\`\`\`javascript
const a = [1, 2, 3, 4, 5];
a.length = 2;
console.log(a);  // [ 1, 2 ]
\`\`\`

## Добавление и удаление: push, pop, shift, unshift
Четыре базовых метода **изменяют** исходный массив:
- \`push(x, ...)\` — добавляет в конец, возвращает новую длину;
- \`pop()\` — удаляет последний элемент и возвращает его;
- \`unshift(x, ...)\` — добавляет в начало;
- \`shift()\` — удаляет первый элемент и возвращает его.

\`\`\`javascript
const queue = ["Аня"];
queue.push("Боря", "Вера");   // [ 'Аня', 'Боря', 'Вера' ]
queue.unshift("Глеб");        // [ 'Глеб', 'Аня', 'Боря', 'Вера' ]
const last = queue.pop();     // last = 'Вера'
const first = queue.shift();  // first = 'Глеб'
console.log(queue);           // [ 'Аня', 'Боря' ]
\`\`\`
Пара \`push\`/\`pop\` превращает массив в **стек** (последним пришёл — первым ушёл), а \`push\`/\`shift\` — в **очередь** (первым пришёл — первым ушёл). \`push\` и \`pop\` работают быстро, а \`shift\`/\`unshift\` на больших массивах медленнее: им приходится сдвигать все остальные элементы.

## Перебор массива
### Цикл for с индексом
\`\`\`javascript
const prices = [100, 250, 40];
for (let i = 0; i < prices.length; i++) {
  console.log(\`\${i}: \${prices[i]}\`);
}
// 0: 100
// 1: 250
// 2: 40
\`\`\`
Классический \`for\` нужен, когда важен индекс, нужно идти с шагом или в обратную сторону.

### for...of
Если индекс не нужен, удобнее \`for...of\` — он сразу даёт значения:
\`\`\`javascript
let total = 0;
for (const price of prices) {
  total += price;
}
console.log(total); // 390
\`\`\`
Нужны и индекс, и значение — используйте \`entries()\`:
\`\`\`javascript
for (const [i, price] of prices.entries()) {
  console.log(i, price);
}
\`\`\`

### forEach
Метод \`forEach(callback)\` вызывает функцию для каждого элемента. Функция получает три аргумента: элемент, индекс и сам массив.
\`\`\`javascript
["a", "b"].forEach((item, index) => {
  console.log(index, item);
});
// 0 a
// 1 b
\`\`\`
Из \`forEach\` нельзя выйти через \`break\`, и он ничего не возвращает. Если нужно прервать перебор — берите \`for...of\`.

## Поиск в массиве
- \`includes(x)\` — есть ли элемент: \`true\`/\`false\`;
- \`indexOf(x)\` — индекс первого вхождения или \`-1\`;
- \`lastIndexOf(x)\` — индекс последнего вхождения;
- \`find(fn)\` — первый элемент, для которого функция вернула истинное значение, иначе \`undefined\`;
- \`findIndex(fn)\` — индекс такого элемента или \`-1\`;
- \`findLast(fn)\` — то же, что find, но с конца.

\`\`\`javascript
const nums = [4, 9, 15, 9, 22];
console.log(nums.includes(15));            // true
console.log(nums.indexOf(9));              // 1
console.log(nums.lastIndexOf(9));          // 3
console.log(nums.indexOf(100));            // -1
console.log(nums.find((n) => n > 10));     // 15
console.log(nums.findIndex((n) => n > 10)); // 2
console.log(nums.find((n) => n > 100));    // undefined
\`\`\`
\`includes\` и \`indexOf\` сравнивают строго (\`===\`): \`[1, 2].includes("1")\` вернёт \`false\`.

## Методы высшего порядка: map, filter, reduce
Эти три метода принимают **функцию-колбэк** (вы знаете их по прошлому уроку) и не меняют исходный массив, а возвращают результат. Это основа современного стиля работы с данными в JavaScript.

### map — преобразовать каждый элемент
\`map\` создаёт **новый массив той же длины**, в котором каждый элемент — результат колбэка.
\`\`\`javascript
const nums = [1, 2, 3, 4];
const doubled = nums.map((n) => n * 2);
console.log(doubled); // [ 2, 4, 6, 8 ]
console.log(nums);    // [ 1, 2, 3, 4 ] — исходный не изменился
const words = ["кот", "пёс"];
console.log(words.map((w) => w.toUpperCase())); // [ 'КОТ', 'ПЁС' ]
console.log(words.map((w, i) => \`\${i + 1}. \${w}\`)); // [ '1. кот', '2. пёс' ]
\`\`\`

### filter — отобрать элементы
\`filter\` возвращает новый массив из тех элементов, для которых колбэк вернул истинное значение.
\`\`\`javascript
const ages = [12, 25, 17, 40, 8];
const adults = ages.filter((age) => age >= 18);
console.log(adults); // [ 25, 40 ]
const short = ["дом", "яблоко", "ум"].filter((w) => w.length <= 3);
console.log(short);  // [ 'дом', 'ум' ]
\`\`\`

### reduce — свернуть массив в одно значение
\`reduce(fn, initial)\` проходит по массиву и накапливает результат. Колбэк получает **аккумулятор** (накопленное значение) и текущий элемент и возвращает новое значение аккумулятора.
\`\`\`javascript
const nums = [5, 10, 15];
const sum = nums.reduce((acc, n) => acc + n, 0);
console.log(sum); // 30
// шаги: acc=0 → 0+5=5 → 5+10=15 → 15+15=30

const max = nums.reduce((acc, n) => (n > acc ? n : acc), nums[0]);
console.log(max); // 15
\`\`\`
Всегда передавайте начальное значение (второй аргумент). Без него \`reduce\` на пустом массиве выбросит ошибку \`TypeError: Reduce of empty array with no initial value\`.

### Цепочки методов
Поскольку \`map\` и \`filter\` возвращают массивы, вызовы можно соединять в цепочку:
\`\`\`javascript
const orders = [120, 45, 300, 80];
const result = orders
  .filter((x) => x >= 80)     // [120, 300, 80]
  .map((x) => x * 0.9)        // скидка 10%: [108, 270, 72]
  .reduce((a, b) => a + b, 0);
console.log(result); // 450
\`\`\`

### some и every
- \`some(fn)\` — \`true\`, если **хотя бы один** элемент подходит;
- \`every(fn)\` — \`true\`, если подходят **все**.
\`\`\`javascript
const marks = [5, 4, 3, 5];
console.log(marks.some((m) => m === 2));  // false
console.log(marks.every((m) => m >= 3));  // true
\`\`\`

## Части массива: slice и splice
Названия похожи, но поведение очень разное.

### slice — копия куска (не меняет массив)
\`slice(start, end)\` возвращает новый массив с элементами от \`start\` до \`end\` **не включая** end. Отрицательные индексы считаются с конца.
\`\`\`javascript
const arr = ["a", "b", "c", "d", "e"];
console.log(arr.slice(1, 3));  // [ 'b', 'c' ]
console.log(arr.slice(2));     // [ 'c', 'd', 'e' ]
console.log(arr.slice(-2));    // [ 'd', 'e' ]
console.log(arr.slice());      // копия всего массива
\`\`\`

### splice — вырезать и вставить (меняет массив)
\`splice(start, deleteCount, ...items)\` удаляет \`deleteCount\` элементов начиная со \`start\`, вставляет на их место \`items\` и возвращает массив удалённых элементов.
\`\`\`javascript
const arr = ["a", "b", "c", "d", "e"];
const removed = arr.splice(1, 2);
console.log(removed); // [ 'b', 'c' ]
console.log(arr);     // [ 'a', 'd', 'e' ]
arr.splice(1, 0, "X", "Y");  // вставка без удаления
console.log(arr);     // [ 'a', 'X', 'Y', 'd', 'e' ]
\`\`\`

## Объединение и копирование
\`\`\`javascript
const a = [1, 2];
const b = [3, 4];
console.log(a.concat(b));      // [ 1, 2, 3, 4 ]
console.log([...a, ...b, 5]);  // [ 1, 2, 3, 4, 5 ]
const copy = [...a];           // поверхностная копия
\`\`\`

### Массивы хранятся по ссылке
Это одна из самых частых ловушек. Переменная хранит не сам массив, а **ссылку** на него. Присваивание копирует ссылку, а не данные:
\`\`\`javascript
const original = [1, 2, 3];
const alias = original;   // та же самая коробка
alias.push(4);
console.log(original);    // [ 1, 2, 3, 4 ] — изменился и оригинал!

const copy = [...original];
copy.push(5);
console.log(original);    // [ 1, 2, 3, 4 ] — не изменился
console.log([1, 2] === [1, 2]); // false — это два разных массива
\`\`\`
Сравнение \`===\` у массивов проверяет, **один и тот же ли это объект**, а не одинаковое ли содержимое. Сравнить содержимое простых массивов можно, например, через \`a.join() === b.join()\` или поэлементно в цикле.

## Сортировка и разворот
\`reverse()\` разворачивает массив, \`sort()\` сортирует. Оба метода **меняют исходный массив** (и возвращают его же).

### Ловушка sort с числами
По умолчанию \`sort\` сравнивает элементы **как строки**:
\`\`\`javascript
const nums = [10, 1, 5, 100, 25];
nums.sort();
console.log(nums); // [ 1, 10, 100, 25, 5 ] — «по алфавиту»!
\`\`\`
Для чисел передайте **функцию сравнения**. Она получает два элемента \`a\` и \`b\` и возвращает отрицательное число, если \`a\` должен идти раньше, положительное — если позже, и 0, если порядок не важен:
\`\`\`javascript
nums.sort((a, b) => a - b);  // по возрастанию
console.log(nums);           // [ 1, 5, 10, 25, 100 ]
nums.sort((a, b) => b - a);  // по убыванию
console.log(nums);           // [ 100, 25, 10, 5, 1 ]
\`\`\`
Строки на русском корректно сравнивает \`localeCompare\`:
\`\`\`javascript
const names = ["Ёлка", "Яна", "Борис", "аист"];
names.sort((a, b) => a.localeCompare(b));
console.log(names); // [ 'аист', 'Борис', 'Ёлка', 'Яна' ]
\`\`\`
Если исходный массив нужно сохранить, сортируйте копию: \`[...nums].sort(...)\` или используйте новый метод \`toSorted()\`, который возвращает отсортированную копию (как и \`toReversed()\`).

## Деструктуризация массива
Деструктуризация позволяет одной строкой разложить массив по переменным:
\`\`\`javascript
const [first, second] = [10, 20, 30];
console.log(first, second);   // 10 20
const [head, ...rest] = [1, 2, 3, 4];
console.log(head, rest);      // 1 [ 2, 3, 4 ]
const [x, , z] = ["a", "b", "c"]; // пропуск элемента
console.log(x, z);            // a c

let p = 1, q = 2;
[p, q] = [q, p];              // обмен значениями без временной переменной
console.log(p, q);            // 2 1

const [w, h] = "800 600".split(" ").map(Number);
console.log(w * h);           // 480000
\`\`\`

## Другие полезные методы
- \`flat()\` — «расплющивает» вложенные массивы: \`[1, [2, 3]].flat()\` → \`[1, 2, 3]\`;
- \`fill(x)\` — заполняет массив значением;
- \`Math.max(...arr)\` — максимум массива чисел (spread передаёт элементы как отдельные аргументы);
- \`new Set(arr)\` — набор уникальных значений; \`[...new Set(arr)]\` — массив без повторов.
\`\`\`javascript
const nums = [3, 7, 3, 1, 7];
console.log(Math.max(...nums));    // 7
console.log(Math.min(...nums));    // 1
console.log([...new Set(nums)]);   // [ 3, 7, 1 ]
\`\`\`

## Какой метод выбрать
- Нужно преобразовать каждый элемент → \`map\`.
- Нужно оставить часть элементов → \`filter\`.
- Нужно одно число/строку/объект из всего массива → \`reduce\` (или простой цикл).
- Нужен первый подходящий элемент → \`find\` / \`findIndex\`.
- Проверка «есть ли» → \`includes\` / \`some\`; «все ли» → \`every\`.
- Просто выполнить действие для каждого элемента → \`for...of\` или \`forEach\`.

## Типичные ошибки
- Ошибка на единицу: последний элемент — \`arr[arr.length - 1]\`, а не \`arr[arr.length]\`.
- Забыли превратить строки в числа после \`split\`: \`["2", "3"]\` при сложении склеятся в \`"23"\`.
- \`sort()\` без функции сравнения для чисел.
- Ожидание, что \`map\`/\`filter\` изменят исходный массив — они возвращают новый, результат надо сохранить.
- Использование \`map\` там, где ничего не возвращается — для «просто сделать что-то» есть \`forEach\`.
- Забытый \`return\` в колбэке с фигурными скобками: \`arr.map((x) => { x * 2 })\` даст массив из \`undefined\`.
- Путаница \`slice\` (копирует) и \`splice\` (изменяет).
- Копирование присваиванием \`b = a\` вместо \`b = [...a]\`.

## Итоги
- Массив — упорядоченный список, индексы с 0, длина — \`length\`.
- \`push/pop/shift/unshift/splice/sort/reverse\` меняют массив; \`map/filter/slice/concat/join\` возвращают новые значения.
- \`map\`, \`filter\`, \`reduce\`, \`find\`, \`some\`, \`every\` принимают колбэк и позволяют писать короткий выразительный код.
- Числа сортируйте с компаратором \`(a, b) => a - b\`.
- Массивы передаются по ссылке; копию делайте через \`[...arr]\` или \`slice()\`.
`,
    tasks: [
      {
        "q": "Первый, последний, длина. В строке через пробел записаны слова. Прочитайте строку, превратите её в массив через split(' ') и выведите на трёх строках: количество слов, первое слово и последнее слово.",
        "lang": "javascript",
        "starter": "const words = prompt().split(' ');\n// выведите длину, первый и последний элемент\n",
        "solution": "const words = prompt().split(' ');\nconsole.log(words.length);\nconsole.log(words[0]);\nconsole.log(words[words.length - 1]);",
        "method": "split(' ') возвращает массив строк. Длина — свойство length, первый элемент имеет индекс 0, последний — length - 1 (можно также words.at(-1)). Если слово одно, первый и последний элемент совпадают.",
        "tests": [
          {
            "input": "яблоко банан груша",
            "expected": "3\nяблоко\nгруша"
          },
          {
            "input": "один",
            "expected": "1\nодин\nодин"
          },
          {
            "input": "a b c d e f",
            "expected": "6\na\nf"
          }
        ]
      },
      {
        "q": "Сумма и среднее. В строке через пробел записаны целые числа. Выведите на первой строке их сумму, на второй — среднее арифметическое с двумя знаками после точки (toFixed(2)).",
        "lang": "javascript",
        "solution": "const nums = prompt().split(' ').map(Number);\nconst sum = nums.reduce((acc, n) => acc + n, 0);\nconsole.log(sum);\nconsole.log((sum / nums.length).toFixed(2));",
        "method": "map(Number) превращает массив строк в массив чисел — без этого сложение склеило бы строки. reduce с начальным значением 0 накапливает сумму, среднее = сумма / количество.",
        "tests": [
          {
            "input": "1 2 3 4",
            "expected": "10\n2.50"
          },
          {
            "input": "10",
            "expected": "10\n10.00"
          },
          {
            "input": "-5 7 8",
            "expected": "10\n3.33"
          }
        ]
      },
      {
        "q": "Только чётные. Прочитайте строку целых чисел через пробел и выведите чётные числа в исходном порядке через пробел. Если чётных нет, выведите «нет».",
        "lang": "javascript",
        "solution": "const nums = prompt().split(' ').map(Number);\nconst even = nums.filter((n) => n % 2 === 0);\nconsole.log(even.length > 0 ? even.join(' ') : 'нет');",
        "method": "filter оставляет элементы, для которых колбэк вернул true. Пустой результат проверяем через length. join(' ') склеивает числа через пробел в одну строку.",
        "tests": [
          {
            "input": "1 2 3 4 5 6",
            "expected": "2 4 6"
          },
          {
            "input": "7 9 11",
            "expected": "нет"
          },
          {
            "input": "0 -2 15 8",
            "expected": "0 -2 8"
          }
        ]
      },
      {
        "q": "Квадраты. Прочитайте строку целых чисел через пробел и с помощью map выведите через пробел квадраты этих чисел в том же порядке.",
        "lang": "javascript",
        "solution": "const nums = prompt().split(' ').map(Number);\nconsole.log(nums.map((n) => n * n).join(' '));",
        "method": "map создаёт новый массив той же длины, каждый элемент которого — результат колбэка n => n * n. Затем join превращает массив в строку.",
        "tests": [
          {
            "input": "1 2 3",
            "expected": "1 4 9"
          },
          {
            "input": "-4 0 5",
            "expected": "16 0 25"
          },
          {
            "input": "12",
            "expected": "144"
          }
        ]
      },
      {
        "q": "Минимум и максимум. Прочитайте строку целых чисел через пробел и выведите строку «min: <минимум>, max: <максимум>».",
        "lang": "javascript",
        "solution": "const nums = prompt().split(' ').map(Number);\nconst min = Math.min(...nums);\nconst max = Math.max(...nums);\nconsole.log(`min: ${min}, max: ${max}`);",
        "method": "Math.min и Math.max принимают отдельные аргументы, поэтому массив разворачиваем оператором spread (...nums). Можно решить и через reduce, сравнивая аккумулятор с каждым элементом.",
        "tests": [
          {
            "input": "3 9 -2 7",
            "expected": "min: -2, max: 9"
          },
          {
            "input": "5",
            "expected": "min: 5, max: 5"
          },
          {
            "input": "100 100 99",
            "expected": "min: 99, max: 100"
          }
        ]
      },
      {
        "q": "Сортировка чисел. Прочитайте строку целых чисел через пробел. Выведите на первой строке числа, отсортированные по возрастанию, на второй — по убыванию (через пробел).",
        "lang": "javascript",
        "solution": "const nums = prompt().split(' ').map(Number);\nconst asc = [...nums].sort((a, b) => a - b);\nconst desc = [...nums].sort((a, b) => b - a);\nconsole.log(asc.join(' '));\nconsole.log(desc.join(' '));",
        "method": "Без функции сравнения sort сравнивает числа как строки, и 100 окажется раньше 25. Компаратор (a, b) => a - b сортирует по возрастанию, b - a — по убыванию. Сортируем копии ([...nums]), потому что sort меняет исходный массив.",
        "tests": [
          {
            "input": "10 1 5 100 25",
            "expected": "1 5 10 25 100\n100 25 10 5 1"
          },
          {
            "input": "3 -1 2",
            "expected": "-1 2 3\n3 2 -1"
          },
          {
            "input": "7 7 0",
            "expected": "0 7 7\n7 7 0"
          }
        ]
      },
      {
        "q": "Уникальные слова. Прочитайте строку слов через пробел. Выведите слова без повторов в порядке их первого появления (через пробел), а на второй строке — сколько слов было удалено как повторы.",
        "lang": "javascript",
        "solution": "const words = prompt().split(' ');\nconst unique = [];\nfor (const w of words) {\n  if (!unique.includes(w)) {\n    unique.push(w);\n  }\n}\nconsole.log(unique.join(' '));\nconsole.log(words.length - unique.length);",
        "method": "Перебираем слова и добавляем в новый массив только те, которых там ещё нет (includes). Порядок первого появления сохраняется. Короткий вариант — [...new Set(words)]. Число удалённых — разница длин.",
        "tests": [
          {
            "input": "кот пёс кот мышь пёс кот",
            "expected": "кот пёс мышь\n3"
          },
          {
            "input": "a b c",
            "expected": "a b c\n0"
          },
          {
            "input": "да да да",
            "expected": "да\n2"
          }
        ]
      },
      {
        "q": "Очередь в кассу. В первой строке — имена людей в очереди через пробел. Во второй строке — команды через пробел: «next» обслуживает первого в очереди (удаляет из начала), «add:Имя» ставит человека в конец. Выполните команды и выведите обслуженных людей через пробел (или «никого»), а на второй строке — оставшуюся очередь через пробел (или «пусто»). Команда next при пустой очереди ничего не делает.",
        "lang": "javascript",
        "solution": "const queue = prompt().split(' ');\nconst commands = prompt().split(' ');\nconst served = [];\nfor (const cmd of commands) {\n  if (cmd === 'next') {\n    if (queue.length > 0) {\n      served.push(queue.shift());\n    }\n  } else if (cmd.startsWith('add:')) {\n    queue.push(cmd.slice(4));\n  }\n}\nconsole.log(served.length ? served.join(' ') : 'никого');\nconsole.log(queue.length ? queue.join(' ') : 'пусто');",
        "method": "Очередь — это пара методов push (в конец) и shift (из начала). shift возвращает удалённый элемент, его сразу кладём в массив обслуженных. Имя после «add:» получаем через slice(4). Для пустых массивов выводим специальные слова.",
        "tests": [
          {
            "input": "Аня Боря Вера\nnext add:Глеб next",
            "expected": "Аня Боря\nВера Глеб"
          },
          {
            "input": "Ия\nnext next add:Олег",
            "expected": "Ия\nОлег"
          },
          {
            "input": "Ян Ли\nadd:Ким add:Ева",
            "expected": "никого\nЯн Ли Ким Ева"
          }
        ]
      },
      {
        "q": "Сдвиг по кругу. В первой строке — элементы через пробел, во второй — целое число k ≥ 0. Сдвиньте массив циклически вправо на k позиций (последний элемент переходит в начало) и выведите результат через пробел. k может быть больше длины массива.",
        "lang": "javascript",
        "solution": "const arr = prompt().split(' ');\nconst k = Number(prompt()) % arr.length;\nconst shifted = [...arr.slice(arr.length - k), ...arr.slice(0, arr.length - k)];\nconsole.log(shifted.join(' '));",
        "method": "Сдвиг на длину массива возвращает его в исходное состояние, поэтому берём k по модулю длины. Затем склеиваем «хвост» из k последних элементов (slice(length - k)) и «голову» (slice(0, length - k)) через spread.",
        "tests": [
          {
            "input": "1 2 3 4 5\n2",
            "expected": "4 5 1 2 3"
          },
          {
            "input": "a b c\n7",
            "expected": "c a b"
          },
          {
            "input": "x y\n0",
            "expected": "x y"
          }
        ]
      },
      {
        "q": "Табель оценок. В первой строке — имена учеников через пробел, во второй — их оценки через пробел (в том же порядке). Выведите учеников с оценкой не ниже 4, отсортированных по убыванию оценки (при равенстве — по алфавиту, localeCompare), в формате «Имя: оценка» по одному на строке. Если таких нет — «нет отличников и хорошистов».",
        "lang": "javascript",
        "solution": "const names = prompt().split(' ');\nconst marks = prompt().split(' ').map(Number);\nconst rows = names\n  .map((name, i) => [name, marks[i]])\n  .filter(([, mark]) => mark >= 4)\n  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));\nif (rows.length === 0) {\n  console.log('нет отличников и хорошистов');\n}\nfor (const [name, mark] of rows) {\n  console.log(`${name}: ${mark}`);\n}",
        "method": "map с индексом объединяет два массива в массив пар [имя, оценка]. filter с деструктуризацией оставляет пары с оценкой ≥ 4. Компаратор сначала сравнивает оценки (b - a); если разность 0 (ложное значение), оператор || переходит к сравнению имён. Вывод — for...of с деструктуризацией пары.",
        "tests": [
          {
            "input": "Оля Иван Петя Аня\n5 3 4 5",
            "expected": "Аня: 5\nОля: 5\nПетя: 4"
          },
          {
            "input": "Ким Лев\n2 3",
            "expected": "нет отличников и хорошистов"
          },
          {
            "input": "Яна Борис Вера\n4 4 5",
            "expected": "Вера: 5\nБорис: 4\nЯна: 4"
          }
        ]
      }
    ],
    quiz: [
      {"q":"Что выведет: const a = [10, 20, 30]; console.log(a[3]);?","o":["30","undefined","Ошибка","null"],"a":1,"e":"Индексы идут с 0, поэтому последний — 2. Обращение к несуществующему индексу даёт undefined, а не ошибку."},
      {"q":"Какой метод удаляет ПОСЛЕДНИЙ элемент массива и возвращает его?","o":["shift()","push()","splice()","pop()"],"a":3,"e":"pop удаляет последний элемент; shift — первый; push добавляет в конец."},
      {"q":"Что выведет: console.log([10, 1, 5].sort());?","o":["[1, 5, 10]","[1, 10, 5]","[10, 5, 1]","Ошибка"],"a":1,"e":"Без функции сравнения sort сравнивает элементы как строки: «1» < «10» < «5»."},
      {"q":"Чем map отличается от forEach?","o":["map возвращает новый массив из результатов колбэка, forEach ничего не возвращает","forEach работает быстрее и возвращает массив","map изменяет исходный массив","Ничем"],"a":0,"e":"map собирает возвращаемые значения в новый массив той же длины; forEach просто вызывает функцию и возвращает undefined."},
      {"q":"Что вернёт [1, 2, 3, 4].filter(n => n > 2)?","o":["true","[false, false, true, true]","[3, 4]","3"],"a":2,"e":"filter возвращает новый массив из элементов, для которых колбэк вернул true."},
      {"q":"Что выведет: const a = [1, 2]; const b = a; b.push(3); console.log(a.length);?","o":["2","3","1","Ошибка: a — константа"],"a":1,"e":"b = a копирует ссылку: обе переменные указывают на один массив, поэтому push через b меняет и a."},
      {"q":"Какой метод НЕ изменяет исходный массив?","o":["splice","sort","reverse","slice"],"a":3,"e":"slice возвращает копию части массива. splice, sort и reverse меняют исходный массив."},
      {"q":"Чему равно [5, 10, 15].reduce((acc, n) => acc + n, 0)?","o":["30","15","[5, 15, 30]","0"],"a":0,"e":"reduce накапливает сумму: 0 + 5 + 10 + 15 = 30."},
      {"q":"Что выведет: const [x, ...rest] = [7, 8, 9]; console.log(rest);?","o":["8","[7, 8, 9]","[8, 9]","9"],"a":2,"e":"Первый элемент попадает в x, а остаточный синтаксис ...rest собирает все остальные в новый массив."},
      {"q":"Что вернёт [3, 8, 12].find(n => n > 5)?","o":["[8, 12]","1","true","8"],"a":3,"e":"find возвращает первый подходящий элемент (а не индекс и не массив). Индекс вернул бы findIndex."}
    ]
  },
  {
    id: "js-6",
    body: `
## Что такое объект
Массив хранит значения по номерам. Но часто данные удобнее описывать **по именам**: у пользователя есть имя, возраст и email, у товара — название, цена и количество. Для этого в JavaScript есть **объекты**.

**Объект** — это набор пар «ключ: значение». Ключи (их ещё называют **свойствами**, properties) — строки, значения — что угодно: числа, строки, массивы, функции и другие объекты.

\`\`\`javascript
const user = {
  name: "Анна",
  age: 28,
  isAdmin: false,
  skills: ["JS", "HTML"],
};
console.log(user);       // { name: 'Анна', age: 28, isAdmin: false, skills: [ 'JS', 'HTML' ] }
console.log(user.name);  // Анна
console.log(user.skills[0]); // JS
\`\`\`
Такая запись в фигурных скобках называется **литералом объекта**. Пары разделяются запятыми, после последней пары запятая разрешена (и удобна при добавлении новых строк).

> Объекты — сердце JavaScript. Массивы, функции, даты и даже элементы веб-страницы (о них в следующем уроке) — это тоже объекты.

## Чтение свойств: точка и квадратные скобки
Есть два способа обратиться к свойству:
\`\`\`javascript
const car = { brand: "Lada", "max speed": 180 };
console.log(car.brand);         // Lada  — через точку
console.log(car["brand"]);      // Lada  — через скобки
console.log(car["max speed"]);  // 180   — ключ с пробелом только так
console.log(car.color);         // undefined — такого свойства нет
\`\`\`
Точка короче и используется чаще. Квадратные скобки нужны, когда:
- в ключе есть пробел, дефис или он начинается с цифры;
- имя свойства хранится **в переменной** или вычисляется.
\`\`\`javascript
const field = "brand";
console.log(car[field]);  // Lada
console.log(car.field);   // undefined — ищет свойство с именем "field"!
\`\`\`
Обращение к несуществующему свойству даёт \`undefined\`, а не ошибку. Но если попытаться читать свойство у \`undefined\`, будет ошибка: \`car.engine.power\` → \`TypeError: Cannot read properties of undefined\`.

## Добавление, изменение и удаление свойств
Объект можно менять после создания — даже если он объявлен через \`const\` (как и с массивами, \`const\` защищает лишь саму переменную от переприсваивания).
\`\`\`javascript
const book = { title: "Мастер и Маргарита" };
book.author = "Булгаков";   // добавили новое свойство
book.title = "Белая гвардия"; // изменили существующее
book["year"] = 1925;
delete book.year;            // удалили
console.log(book);           // { title: 'Белая гвардия', author: 'Булгаков' }
\`\`\`

### Проверка наличия свойства
\`\`\`javascript
const settings = { theme: "dark", volume: 0 };
console.log("theme" in settings);           // true
console.log("lang" in settings);            // false
console.log(Object.hasOwn(settings, "volume")); // true
console.log(settings.volume !== undefined); // true
if (settings.volume) { /* не выполнится: 0 — ложное значение! */ }
\`\`\`
Проверка \`if (obj.prop)\` ненадёжна: свойство может существовать, но иметь значение \`0\`, \`""\` или \`false\`. Для проверки существования используйте \`in\` или \`Object.hasOwn\`.

## Сокращённая запись и вычисляемые ключи
Если имя свойства совпадает с именем переменной, можно писать его один раз:
\`\`\`javascript
const name = "Тимур";
const age = 30;
const person = { name, age };   // то же, что { name: name, age: age }
console.log(person);            // { name: 'Тимур', age: 30 }
\`\`\`
Ключ можно **вычислить**, взяв выражение в квадратные скобки прямо в литерале:
\`\`\`javascript
const key = "color";
const item = { [key]: "red", ["size_" + 2]: "M" };
console.log(item);  // { color: 'red', size_2: 'M' }
\`\`\`

## Методы и this
Если значение свойства — функция, такое свойство называют **методом**. Внутри метода ключевое слово \`this\` указывает на объект, у которого метод вызван (тот, что стоит перед точкой).
\`\`\`javascript
const counter = {
  value: 0,
  increment() {        // короткая запись метода
    this.value++;
    return this.value;
  },
  reset() {
    this.value = 0;
  },
};
counter.increment();
counter.increment();
console.log(counter.value);  // 2
counter.reset();
console.log(counter.value);  // 0
\`\`\`
Запись \`increment() { ... }\` — короткая форма для \`increment: function () { ... }\`.

> Не делайте методы стрелочными функциями, если внутри нужен this: у стрелочной функции нет своего this, она берёт его снаружи, и this.value не будет указывать на объект.

\`\`\`javascript
const bad = {
  value: 5,
  show: () => console.log(this.value),
};
bad.show();  // undefined — стрелка не получила this объекта
\`\`\`

## Перебор объекта
### for...in
Цикл \`for...in\` перебирает **ключи** объекта:
\`\`\`javascript
const prices = { хлеб: 50, молоко: 90, сыр: 400 };
for (const key in prices) {
  console.log(\`\${key}: \${prices[key]}\`);
}
// хлеб: 50
// молоко: 90
// сыр: 400
\`\`\`
Обратите внимание: значение получаем через скобки \`prices[key]\`, потому что имя ключа лежит в переменной.

### Object.keys, Object.values, Object.entries
Эти функции превращают объект в массив — и дальше работают все методы массивов из прошлого урока:
\`\`\`javascript
console.log(Object.keys(prices));    // [ 'хлеб', 'молоко', 'сыр' ]
console.log(Object.values(prices));  // [ 50, 90, 400 ]
console.log(Object.entries(prices)); // [ [ 'хлеб', 50 ], [ 'молоко', 90 ], [ 'сыр', 400 ] ]

const total = Object.values(prices).reduce((a, b) => a + b, 0);
console.log(total);                  // 540
console.log(Object.keys(prices).length); // 3 — количество свойств

for (const [product, price] of Object.entries(prices)) {
  if (price > 60) console.log(product);  // молоко, сыр
}
\`\`\`
Обратная операция — \`Object.fromEntries\`: массив пар превращается в объект. Вместе с \`entries\` это позволяет «пропустить объект через map/filter»:
\`\`\`javascript
const expensive = Object.fromEntries(
  Object.entries(prices).filter(([, p]) => p >= 90)
);
console.log(expensive); // { 'молоко': 90, 'сыр': 400 }
\`\`\`

### Порядок ключей
Строковые ключи перебираются в порядке добавления. Исключение — ключи, похожие на целые числа (\`"1"\`, \`"25"\`): они идут первыми и по возрастанию. Если важен строгий порядок, храните данные в массиве или сортируйте ключи явно.

## Вложенные объекты и массивы объектов
Объекты можно вкладывать друг в друга, а массивы объектов — самый частый формат данных в веб-разработке (так выглядят ответы сервера, списки товаров, пользователей и т. д.).
\`\`\`javascript
const order = {
  id: 1024,
  customer: { name: "Ирина", city: "Казань" },
  items: [
    { title: "Книга", price: 500, qty: 2 },
    { title: "Ручка", price: 40, qty: 5 },
  ],
};
console.log(order.customer.city);      // Казань
console.log(order.items[1].title);     // Ручка
const sum = order.items.reduce((s, it) => s + it.price * it.qty, 0);
console.log(sum);                      // 1200
const titles = order.items.map((it) => it.title);
console.log(titles);                   // [ 'Книга', 'Ручка' ]
\`\`\`

### Опциональная цепочка ?.
Если промежуточного объекта может не быть, используйте \`?.\` — при \`null\`/\`undefined\` выражение вернёт \`undefined\` вместо ошибки:
\`\`\`javascript
const u = { name: "Ли" };
console.log(u.address?.city);           // undefined, без ошибки
console.log(u.address?.city ?? "не указан"); // не указан
\`\`\`
Оператор \`??\` вы знаете из урока про типы — он подставляет значение по умолчанию для \`null\` и \`undefined\`.

## Объект как словарь: подсчёт
Объект удобно использовать как **словарь** — таблицу «ключ → значение», где ключи появляются во время работы программы. Классическая задача — подсчитать, сколько раз встречается каждое слово:
\`\`\`javascript
const words = "кот пёс кот мышь кот".split(" ");
const counts = {};
for (const w of words) {
  counts[w] = (counts[w] || 0) + 1;
}
console.log(counts); // { 'кот': 3, 'пёс': 1, 'мышь': 1 }
\`\`\`
Выражение \`counts[w] || 0\` берёт текущее значение, а если ключа ещё нет (\`undefined\`) — 0. Так же группируют данные:
\`\`\`javascript
const people = [
  { name: "Аня", city: "Москва" },
  { name: "Олег", city: "Сочи" },
  { name: "Вика", city: "Москва" },
];
const byCity = {};
for (const p of people) {
  if (!byCity[p.city]) byCity[p.city] = [];
  byCity[p.city].push(p.name);
}
console.log(byCity); // { 'Москва': [ 'Аня', 'Вика' ], 'Сочи': [ 'Олег' ] }
\`\`\`

## Объекты хранятся по ссылке
Как и массивы, объекты копируются **по ссылке**:
\`\`\`javascript
const a = { x: 1 };
const b = a;
b.x = 99;
console.log(a.x);        // 99 — это один и тот же объект
console.log({ x: 1 } === { x: 1 }); // false — разные объекты
\`\`\`

### Копирование и слияние: spread и Object.assign
\`\`\`javascript
const base = { theme: "light", lang: "ru" };
const copy = { ...base };                       // поверхностная копия
const custom = { ...base, theme: "dark" };      // копия с заменой поля
console.log(custom); // { theme: 'dark', lang: 'ru' }
const merged = Object.assign({}, base, { size: 14 });
console.log(merged); // { theme: 'light', lang: 'ru', size: 14 }
\`\`\`
При слиянии побеждает свойство, указанное **позже**. Это удобный способ задать настройки по умолчанию: \`{ ...defaults, ...userSettings }\`.

### Поверхностная и глубокая копия
Spread копирует только верхний уровень. Вложенные объекты и массивы остаются общими:
\`\`\`javascript
const user = { name: "Ян", tags: ["js"] };
const shallow = { ...user };
shallow.tags.push("css");
console.log(user.tags);  // [ 'js', 'css' ] — изменился и оригинал!
const deep = structuredClone(user);
deep.tags.push("html");
console.log(user.tags);  // [ 'js', 'css' ] — оригинал не тронут
\`\`\`
\`structuredClone\` делает **глубокую** копию со всеми вложенными уровнями.

## Деструктуризация объекта
Деструктуризация достаёт свойства в переменные с теми же именами:
\`\`\`javascript
const product = { title: "Чай", price: 120, stock: 0 };
const { title, price } = product;
console.log(title, price);          // Чай 120
const { stock: left, sale = false } = product; // переименование и значение по умолчанию
console.log(left, sale);            // 0 false
\`\`\`
Особенно удобно деструктурировать параметры функции — сразу видно, какие поля нужны:
\`\`\`javascript
function describe({ title, price }) {
  return \`\${title} — \${price} ₽\`;
}
console.log(describe(product));  // Чай — 120 ₽
\`\`\`

## JSON: объекты в виде текста
**JSON** (JavaScript Object Notation) — текстовый формат обмена данными, похожий на литерал объекта. Его используют серверы, файлы настроек, localStorage.
\`\`\`javascript
const data = { name: "Ира", age: 21, langs: ["ru", "en"] };
const text = JSON.stringify(data);
console.log(text);         // {"name":"Ира","age":21,"langs":["ru","en"]}
console.log(typeof text);  // string
const back = JSON.parse('{"x": 5, "ok": true}');
console.log(back.x + 1);   // 6
console.log(JSON.stringify(data, null, 2)); // красивый вывод с отступами
\`\`\`
Отличия JSON от литерала объекта: ключи и строки только в **двойных** кавычках, нет функций, \`undefined\`, комментариев и висячих запятых. \`JSON.parse\` на некорректном тексте выбрасывает ошибку \`SyntaxError\`.

## Типичные ошибки
- \`obj.key\` вместо \`obj[key]\`, когда имя свойства хранится в переменной.
- Проверка существования через \`if (obj.prop)\` — ложно и для свойства со значением 0 или "".
- Стрелочная функция в роли метода, которому нужен \`this\`.
- Ожидание, что \`b = a\` создаёт копию объекта.
- Поверхностная копия \`{ ...obj }\` при вложенных данных — вложенные части остаются общими.
- Сравнение объектов через \`===\` для проверки «одинаковости» содержимого.
- Чтение свойства у \`undefined\`: \`user.address.city\`, когда \`address\` нет. Используйте \`?.\`.
- \`for...of\` по обычному объекту — ошибка \`obj is not iterable\`; для объектов используйте \`for...in\` или \`Object.entries\`.

## Итоги
- Объект — набор пар «ключ: значение»; доступ через \`.key\` или \`["key"]\`.
- Свойства можно добавлять, менять и удалять (\`delete\`); наличие проверяют через \`in\` и \`Object.hasOwn\`.
- Методы — функции внутри объекта, \`this\` указывает на объект перед точкой.
- \`Object.keys/values/entries\` превращают объект в массивы, \`Object.fromEntries\` — обратно.
- Массивы объектов + \`map/filter/reduce\` — основной способ обработки данных.
- Объекты передаются по ссылке; копия — \`{ ...obj }\` или \`structuredClone(obj)\`.
- \`JSON.stringify\` и \`JSON.parse\` переводят объекты в текст и обратно.
`,
    tasks: [
      {
        "q": "Карточка пользователя. Прочитайте три строки: имя, возраст (число) и город. Создайте объект user со свойствами name, age (числом) и city, используя сокращённую запись свойств. Выведите строку «<name>, <age> лет, г. <city>», а затем сам объект (console.log(user)).",
        "lang": "javascript",
        "solution": "const name = prompt();\nconst age = Number(prompt());\nconst city = prompt();\nconst user = { name, age, city };\nconsole.log(`${user.name}, ${user.age} лет, г. ${user.city}`);\nconsole.log(user);",
        "method": "Запись { name, age, city } создаёт свойства с именами переменных. Возраст переводим в число через Number, иначе в выводе объекта он окажется строкой в кавычках. Проверяющая система печатает объект через JSON.stringify.",
        "tests": [
          {
            "input": "Анна\n28\nКазань",
            "expected": "Анна, 28 лет, г. Казань\n{\"name\":\"Анна\",\"age\":28,\"city\":\"Казань\"}"
          },
          {
            "input": "Тимур\n35\nДушанбе",
            "expected": "Тимур, 35 лет, г. Душанбе\n{\"name\":\"Тимур\",\"age\":35,\"city\":\"Душанбе\"}"
          },
          {
            "input": "Ли\n7\nСочи",
            "expected": "Ли, 7 лет, г. Сочи\n{\"name\":\"Ли\",\"age\":7,\"city\":\"Сочи\"}"
          }
        ]
      },
      {
        "q": "Чтение свойства по имени. Дан объект const product = { title: 'Ноутбук', price: 55000, brand: 'Lenovo', stock: 4 }. Прочитайте с клавиатуры имя свойства и выведите его значение. Если такого свойства нет, выведите «нет свойства <имя>».",
        "lang": "javascript",
        "starter": "const product = { title: 'Ноутбук', price: 55000, brand: 'Lenovo', stock: 4 };\nconst key = prompt();\n",
        "solution": "const product = { title: 'Ноутбук', price: 55000, brand: 'Lenovo', stock: 4 };\nconst key = prompt();\nif (key in product) {\n  console.log(product[key]);\n} else {\n  console.log(`нет свойства ${key}`);\n}",
        "method": "Имя свойства лежит в переменной, поэтому нужны квадратные скобки: product[key]. Запись product.key искала бы свойство с именем «key». Наличие проверяем оператором in.",
        "tests": [
          {
            "input": "brand",
            "expected": "Lenovo"
          },
          {
            "input": "price",
            "expected": "55000"
          },
          {
            "input": "color",
            "expected": "нет свойства color"
          }
        ]
      },
      {
        "q": "Сумма корзины. В первой строке — число n, далее n строк вида «товар цена количество». Сохраните товары как массив объектов { title, price, qty } и выведите общую стоимость, а на второй строке — название самой дорогой позиции (по price * qty; при равенстве — первую).",
        "lang": "javascript",
        "solution": "const n = Number(prompt());\nconst cart = [];\nfor (let i = 0; i < n; i++) {\n  const [title, price, qty] = prompt().split(' ');\n  cart.push({ title, price: Number(price), qty: Number(qty) });\n}\nconst total = cart.reduce((sum, it) => sum + it.price * it.qty, 0);\nlet best = cart[0];\nfor (const it of cart) {\n  if (it.price * it.qty > best.price * best.qty) best = it;\n}\nconsole.log(total);\nconsole.log(best.title);",
        "method": "Каждую строку раскладываем деструктуризацией массива и создаём объект. reduce суммирует price * qty. Самую дорогую позицию ищем проходом с запоминанием лучшего объекта; строгое сравнение > оставляет первую при равенстве.",
        "tests": [
          {
            "input": "3\nхлеб 50 2\nсыр 400 1\nчай 120 3",
            "expected": "860\nсыр"
          },
          {
            "input": "1\nкнига 700 1",
            "expected": "700\nкнига"
          },
          {
            "input": "2\nручка 30 10\nблокнот 150 2",
            "expected": "600\nручка"
          }
        ]
      },
      {
        "q": "Частота слов. Прочитайте строку слов через пробел и посчитайте, сколько раз встречается каждое слово, используя объект-словарь. Выведите пары «слово: число» по одной на строке в порядке первого появления слова.",
        "lang": "javascript",
        "solution": "const words = prompt().split(' ');\nconst counts = {};\nfor (const w of words) {\n  counts[w] = (counts[w] || 0) + 1;\n}\nfor (const [word, count] of Object.entries(counts)) {\n  console.log(`${word}: ${count}`);\n}",
        "method": "Выражение counts[w] || 0 даёт 0 для нового слова, затем прибавляем 1. Строковые ключи перебираются в порядке добавления, поэтому Object.entries выдаёт слова в порядке первого появления.",
        "tests": [
          {
            "input": "кот пёс кот мышь кот",
            "expected": "кот: 3\nпёс: 1\nмышь: 1"
          },
          {
            "input": "да нет да",
            "expected": "да: 2\nнет: 1"
          },
          {
            "input": "один",
            "expected": "один: 1"
          }
        ]
      },
      {
        "q": "Настройки по умолчанию. Дан объект const defaults = { theme: 'light', lang: 'ru', fontSize: 14 }. Во входе — несколько строк вида «ключ=значение» (ввод заканчивается, когда prompt() вернёт null). Соберите из них объект пользовательских настроек (fontSize превращайте в число), объедините с defaults через spread так, чтобы пользовательские значения победили, и выведите итоговый объект.",
        "lang": "javascript",
        "solution": "const defaults = { theme: 'light', lang: 'ru', fontSize: 14 };\nconst custom = {};\nlet line = prompt();\nwhile (line !== null && line !== '') {\n  const [key, value] = line.split('=');\n  custom[key] = key === 'fontSize' ? Number(value) : value;\n  line = prompt();\n}\nconst settings = { ...defaults, ...custom };\nconsole.log(settings);",
        "method": "Строки читаем в цикле, пока prompt() не вернёт null. При слиянии { ...defaults, ...custom } свойства, указанные позже, перезаписывают ранние, а порядок ключей остаётся как в defaults; новые ключи добавляются в конец.",
        "tests": [
          {
            "input": "theme=dark",
            "expected": "{\"theme\":\"dark\",\"lang\":\"ru\",\"fontSize\":14}"
          },
          {
            "input": "fontSize=18\nlang=en",
            "expected": "{\"theme\":\"light\",\"lang\":\"en\",\"fontSize\":18}"
          },
          {
            "input": "theme=blue\nbeta=yes",
            "expected": "{\"theme\":\"blue\",\"lang\":\"ru\",\"fontSize\":14,\"beta\":\"yes\"}"
          }
        ]
      },
      {
        "q": "Счётчик с методами. Создайте объект counter со свойством value = 0 и методами inc(), dec() и reset(), которые меняют this.value. Прочитайте строку команд через пробел (inc, dec, reset), вызовите соответствующие методы и выведите итоговое значение. Подсказка: метод можно вызвать по имени из переменной: counter[cmd]().",
        "lang": "javascript",
        "solution": "const counter = {\n  value: 0,\n  inc() { this.value++; },\n  dec() { this.value--; },\n  reset() { this.value = 0; },\n};\nfor (const cmd of prompt().split(' ')) {\n  counter[cmd]();\n}\nconsole.log(counter.value);",
        "method": "Методы объявлены короткой записью, поэтому this внутри них указывает на counter. Выражение counter[cmd] достаёт функцию по имени, а скобки () её вызывают — при вызове через объект this тоже указывает на counter.",
        "tests": [
          {
            "input": "inc inc inc dec",
            "expected": "2"
          },
          {
            "input": "inc reset dec dec",
            "expected": "-2"
          },
          {
            "input": "inc inc reset inc inc inc inc",
            "expected": "4"
          }
        ]
      },
      {
        "q": "Группировка по городам. В первой строке — число n, далее n строк «Имя Город». Сгруппируйте людей по городам в объект { город: [имена] } и выведите для каждого города (в порядке первого появления) строку «Город (k): имя1, имя2».",
        "lang": "javascript",
        "solution": "const n = Number(prompt());\nconst byCity = {};\nfor (let i = 0; i < n; i++) {\n  const [name, city] = prompt().split(' ');\n  if (!byCity[city]) byCity[city] = [];\n  byCity[city].push(name);\n}\nfor (const [city, names] of Object.entries(byCity)) {\n  console.log(`${city} (${names.length}): ${names.join(', ')}`);\n}",
        "method": "Если для города ещё нет массива, создаём пустой, затем добавляем имя. Object.entries превращает словарь в пары [город, массив имён], которые удобно перебирать с деструктуризацией.",
        "tests": [
          {
            "input": "4\nАня Москва\nОлег Сочи\nВика Москва\nИра Пермь",
            "expected": "Москва (2): Аня, Вика\nСочи (1): Олег\nПермь (1): Ира"
          },
          {
            "input": "1\nЛев Омск",
            "expected": "Омск (1): Лев"
          },
          {
            "input": "3\nЯн Уфа\nЕва Уфа\nКим Уфа",
            "expected": "Уфа (3): Ян, Ева, Ким"
          }
        ]
      },
      {
        "q": "JSON-отчёт. Во входе одна строка — JSON массива учеников вида [{\"name\":\"Аня\",\"marks\":[5,4]}, ...]. Разберите её через JSON.parse и выведите JSON (JSON.stringify) массива объектов { name, avg }, где avg — средняя оценка, округлённая до одного знака (Math.round(x * 10) / 10). Учеников без оценок пропустите.",
        "lang": "javascript",
        "solution": "const students = JSON.parse(prompt());\nconst report = students\n  .filter((s) => s.marks.length > 0)\n  .map(({ name, marks }) => {\n    const avg = marks.reduce((a, b) => a + b, 0) / marks.length;\n    return { name, avg: Math.round(avg * 10) / 10 };\n  });\nconsole.log(JSON.stringify(report));",
        "method": "JSON.parse превращает текст в настоящий массив объектов. filter убирает учеников с пустым массивом оценок, map с деструктуризацией параметра строит новые объекты. JSON.stringify снова делает из них текст.",
        "tests": [
          {
            "input": "[{\"name\":\"Аня\",\"marks\":[5,4,5]},{\"name\":\"Боря\",\"marks\":[3,4]}]",
            "expected": "[{\"name\":\"Аня\",\"avg\":4.7},{\"name\":\"Боря\",\"avg\":3.5}]"
          },
          {
            "input": "[{\"name\":\"Ли\",\"marks\":[]},{\"name\":\"Ким\",\"marks\":[2]}]",
            "expected": "[{\"name\":\"Ким\",\"avg\":2}]"
          },
          {
            "input": "[{\"name\":\"Ия\",\"marks\":[4,4,5,5,5]}]",
            "expected": "[{\"name\":\"Ия\",\"avg\":4.6}]"
          }
        ]
      },
      {
        "q": "Склад. Начальный склад — объект { яблоки: 10, груши: 5 }. Во входе — строки команд до конца ввода: «add товар k» (добавить k штук, товар может быть новым), «take товар k» (забрать k штук; если товара не хватает или его нет — вывести «недостаточно: товар» и ничего не менять). Когда количество становится 0, удалите товар из объекта через delete. В конце выведите остатки по одному на строке в формате «товар: k», отсортировав товары по алфавиту (localeCompare), или «склад пуст».",
        "lang": "javascript",
        "solution": "const stock = { яблоки: 10, груши: 5 };\nlet line;\nwhile ((line = prompt()) !== null && line !== '') {\n  const [cmd, item, k] = line.split(' ');\n  const qty = Number(k);\n  if (cmd === 'add') {\n    stock[item] = (stock[item] || 0) + qty;\n  } else if (cmd === 'take') {\n    if ((stock[item] || 0) < qty) {\n      console.log(`недостаточно: ${item}`);\n      continue;\n    }\n    stock[item] -= qty;\n    if (stock[item] === 0) delete stock[item];\n  }\n}\nconst items = Object.keys(stock).sort((a, b) => a.localeCompare(b));\nif (items.length === 0) console.log('склад пуст');\nfor (const item of items) {\n  console.log(`${item}: ${stock[item]}`);\n}",
        "method": "Объект служит словарём «товар → количество». Для отсутствующего товара (stock[item] || 0) даёт 0. continue пропускает изменение при нехватке. delete удаляет свойство целиком, поэтому нулевые товары не попадут в вывод. Ключи сортируем отдельно, так как порядок добавления нам не подходит.",
        "tests": [
          {
            "input": "add сливы 3\ntake груши 2\ntake яблоки 20",
            "expected": "недостаточно: яблоки\nгруши: 3\nсливы: 3\nяблоки: 10"
          },
          {
            "input": "take яблоки 10\ntake груши 5",
            "expected": "склад пуст"
          },
          {
            "input": "take бананы 1\nadd бананы 4\ntake груши 5\nadd груши 1",
            "expected": "недостаточно: бананы\nбананы: 4\nгруши: 1\nяблоки: 10"
          }
        ]
      },
      {
        "q": "Глубокое сравнение. Напишите функцию isEqual(a, b), которая сравнивает два значения по содержимому: примитивы — через ===, массивы и объекты — рекурсивно (одинаковый набор ключей и равные значения). Во входе три строки с JSON: значения a, b и c. Выведите на первой строке результат сравнения a с b, на второй — a с c: «равны» или «различаются».",
        "lang": "javascript",
        "solution": "function isEqual(a, b) {\n  if (a === b) return true;\n  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {\n    return false;\n  }\n  if (Array.isArray(a) !== Array.isArray(b)) return false;\n  const keysA = Object.keys(a);\n  const keysB = Object.keys(b);\n  if (keysA.length !== keysB.length) return false;\n  return keysA.every((key) => Object.hasOwn(b, key) && isEqual(a[key], b[key]));\n}\nconst a = JSON.parse(prompt());\nconst b = JSON.parse(prompt());\nconst c = JSON.parse(prompt());\nconsole.log(isEqual(a, b) ? 'равны' : 'различаются');\nconsole.log(isEqual(a, c) ? 'равны' : 'различаются');",
        "method": "Оператор === сравнивает объекты по ссылке, поэтому нужна своя функция. Если значения не объекты — достаточно ===. Для объектов и массивов (у массива ключи — индексы) сравниваем количество ключей и рекурсивно каждое значение через every. Порядок ключей не важен.",
        "tests": [
          {
            "input": "{\"a\":1,\"b\":{\"c\":[1,2]}}\n{\"b\":{\"c\":[1,2]},\"a\":1}\n{\"a\":1,\"b\":{\"c\":[1]}}",
            "expected": "равны\nразличаются"
          },
          {
            "input": "{\"a\":1,\"b\":[1,2]}\n{\"a\":1,\"b\":[2,1]}\n{\"b\":[1,2],\"a\":1}",
            "expected": "различаются\nравны"
          },
          {
            "input": "[1,{\"x\":null}]\n[1,{\"x\":0}]\n[1,{\"x\":null,\"y\":2}]",
            "expected": "различаются\nразличаются"
          }
        ]
      }
    ],
    quiz: [
      {"q":"Как прочитать свойство, имя которого хранится в переменной key?","o":["obj.key","obj[key]","obj.(key)","obj->key"],"a":1,"e":"obj.key ищет свойство с буквальным именем «key». Для имени из переменной нужны квадратные скобки."},
      {"q":"Что выведет: const o = { a: 1 }; console.log(o.b);?","o":["null","Ошибка","undefined","0"],"a":2,"e":"Обращение к несуществующему свойству возвращает undefined."},
      {"q":"Как удалить свойство age из объекта user?","o":["user.age = null","remove user.age","user.delete('age')","delete user.age"],"a":3,"e":"Оператор delete удаляет свойство. Присваивание null оставляет свойство на месте со значением null."},
      {"q":"Что выведет: const a = { x: 1 }; const b = a; b.x = 5; console.log(a.x);?","o":["5","1","undefined","Ошибка"],"a":0,"e":"Объекты передаются по ссылке: a и b указывают на один объект."},
      {"q":"Что вернёт Object.keys({ x: 1, y: 2 })?","o":["[1, 2]","[['x', 1], ['y', 2]]","['x', 'y']","2"],"a":2,"e":"Object.keys возвращает массив ключей; значения даёт Object.values, пары — Object.entries."},
      {"q":"Что получится: const s = { ...{ a: 1, b: 2 }, ...{ b: 3 } };?","o":["{ a: 1, b: 2 }","{ a: 1, b: 3 }","{ b: 3 }","Ошибка: повтор ключа"],"a":1,"e":"При слиянии побеждает свойство, указанное позже."},
      {"q":"Почему метод show: () => console.log(this.name) не выводит имя объекта?","o":["Стрелочные функции нельзя хранить в объектах","this у стрелочной функции всегда равен объекту","Нужно писать self вместо this","У стрелочной функции нет своего this, она берёт его из внешнего кода"],"a":3,"e":"Для методов, использующих this, применяют обычные функции или короткую запись show() { ... }."},
      {"q":"Что выведет: const { a, c = 10 } = { a: 1, b: 2 }; console.log(a + c);?","o":["11","3","NaN","Ошибка"],"a":0,"e":"a получает 1, а свойства c нет, поэтому срабатывает значение по умолчанию 10."},
      {"q":"Что вернёт JSON.stringify({ n: 5, s: 'x' })?","o":["{ n: 5, s: 'x' }","Объект","'{\"n\":5,\"s\":\"x\"}' — строку","Ошибка"],"a":2,"e":"JSON.stringify превращает объект в строку формата JSON с ключами в двойных кавычках."},
      {"q":"Что выведет: const u = {}; console.log(u.address?.city);?","o":["Ошибка TypeError","undefined","null","\"\""],"a":1,"e":"Опциональная цепочка ?. останавливается на undefined и возвращает undefined без ошибки."}
    ]
  },
  {
    id: "js-7",
    body: `
## Что такое DOM
Когда браузер загружает HTML, он не работает с текстом страницы напрямую. Он читает разметку и строит из неё **дерево объектов** — **DOM** (Document Object Model, «объектная модель документа»). Каждый тег становится объектом-**элементом**, текст внутри тегов — **текстовым узлом**. JavaScript получает доступ к этому дереву и может читать и менять его: всё, что вы измените в DOM, браузер сразу перерисует на экране.

Возьмём разметку:
\`\`\`html
<body>
  <h1>Магазин</h1>
  <ul id="menu">
    <li>Главная</li>
    <li class="active">Каталог</li>
  </ul>
</body>
\`\`\`
Браузер построит такое дерево:
\`\`\`text
document
└── html
    ├── head
    └── body
        ├── h1 → «Магазин»
        └── ul#menu
            ├── li → «Главная»
            └── li.active → «Каталог»
\`\`\`
Элементы связаны отношениями «родитель — ребёнок»: \`ul\` — **родитель** для двух \`li\`, а сами \`li\` — **дети** \`ul\` и **соседи** (siblings) друг для друга.

Точка входа в DOM — глобальный объект **document**. Через него мы ищем элементы, создаём новые и узнаём сведения о странице:
\`\`\`javascript
console.log(document.title);   // текст из тега <title>
console.log(document.body);    // элемент <body>
document.title = "Новый заголовок вкладки";
\`\`\`

> DOM — это не HTML-файл. Если JavaScript добавил элемент, он появится в DOM и на экране, но исходный файл не изменится. Увидеть актуальный DOM можно во вкладке Elements инструментов разработчика (F12).

## Когда скрипт видит элементы
Скрипт может работать только с теми элементами, которые браузер уже успел построить. Если подключить скрипт в \`<head>\` без атрибутов, он выполнится раньше, чем появится \`<body>\`, и \`document.querySelector("h1")\` вернёт \`null\`.

Есть два надёжных способа:
\`\`\`html
<!-- Способ 1: defer — скрипт выполнится после разбора всей страницы -->
<head>
  <script src="app.js" defer></script>
</head>

<!-- Способ 2: скрипт в самом конце body -->
<body>
  <h1>Привет</h1>
  <script src="app.js"></script>
</body>
\`\`\`
В примерах этого урока считаем, что скрипт подключён одним из этих способов.

## Поиск элементов
### querySelector и querySelectorAll
Главные методы поиска принимают **CSS-селектор** — тот же, что вы пишете в CSS:
- \`document.querySelector(sel)\` — первый подходящий элемент или \`null\`;
- \`document.querySelectorAll(sel)\` — **все** подходящие элементы в виде коллекции \`NodeList\`.
\`\`\`javascript
const title = document.querySelector("h1");
const menu = document.querySelector("#menu");          // по id
const active = document.querySelector(".active");      // по классу
const links = document.querySelectorAll("nav a");      // все ссылки внутри nav
const firstItem = document.querySelector("#menu > li"); // прямой потомок
const email = document.querySelector('input[type="email"]'); // по атрибуту
console.log(links.length);  // количество найденных ссылок
\`\`\`
Напомним основные селекторы: \`tag\`, \`.class\`, \`#id\`, \`[attr="value"]\`, \`a b\` (b внутри a), \`a > b\` (прямой ребёнок), несколько селекторов через запятую \`h1, h2\`.

\`NodeList\` похож на массив: у него есть \`length\`, индексы и \`forEach\`, его можно перебирать \`for...of\`. Но методов \`map\` и \`filter\` у него нет — превратите его в массив через \`Array.from(list)\` или \`[...list]\`:
\`\`\`javascript
const items = document.querySelectorAll("li");
items.forEach((li) => console.log(li.textContent));
const texts = [...items].map((li) => li.textContent);
\`\`\`

Искать можно не только во всём документе, но и **внутри элемента** — так поиск быстрее и точнее:
\`\`\`javascript
const menu = document.querySelector("#menu");
const menuItems = menu.querySelectorAll("li");  // только li внутри menu
\`\`\`

### getElementById и другие старые методы
- \`document.getElementById("menu")\` — элемент по id (без решётки!);
- \`getElementsByClassName("active")\`, \`getElementsByTagName("li")\` — «живые» коллекции, которые сами обновляются при изменении DOM.
Они работают, но \`querySelector\`/\`querySelectorAll\` универсальнее, и в новом коде обычно используют их.

### Всегда проверяйте null
Если элемент не найден, \`querySelector\` вернёт \`null\`, и попытка обратиться к его свойству упадёт с ошибкой \`Cannot read properties of null\`:
\`\`\`javascript
const btn = document.querySelector(".buy");
if (btn) {
  btn.textContent = "Купить";
}
// или коротко: btn?.remove();
\`\`\`

## Изменение содержимого
### textContent
\`textContent\` читает и задаёт **текст** элемента (всё содержимое без тегов):
\`\`\`javascript
const h1 = document.querySelector("h1");
console.log(h1.textContent);   // Магазин
h1.textContent = "Наш магазин";
h1.textContent = "<b>жирный?</b>"; // теги НЕ сработают — покажется как текст
\`\`\`

### innerHTML
\`innerHTML\` читает и задаёт **HTML-разметку** внутри элемента. Браузер разбирает строку и строит из неё новые элементы:
\`\`\`javascript
const box = document.querySelector("#box");
box.innerHTML = "<p>Привет, <b>мир</b>!</p>";
console.log(box.innerHTML);  // <p>Привет, <b>мир</b>!</p>
box.innerHTML += "<p>Ещё абзац</p>"; // перестраивает всё содержимое заново
box.innerHTML = "";          // очистить элемент
\`\`\`

### Безопасность: не вставляйте ввод пользователя в innerHTML
Если в \`innerHTML\` попадает текст, который ввёл пользователь (комментарий, имя), злоумышленник может вставить туда разметку со скриптом — это уязвимость **XSS**. Правило простое:
- текст от пользователя — только через \`textContent\`;
- если без HTML-строки не обойтись — **экранируйте** спецсимволы: \`&\` → \`&amp;\`, \`<\` → \`&lt;\`, \`>\` → \`&gt;\`, \`"\` → \`&quot;\`, \`'\` → \`&#39;\`.
\`\`\`javascript
function escapeHtml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
console.log(escapeHtml("<script>")); // &lt;script&gt;
\`\`\`
Метод строки \`replaceAll(что, на_что)\` заменяет все вхождения подстроки. Обратите внимание: \`&\` заменяют **первым**, иначе испортятся уже вставленные \`&lt;\`.

## Атрибуты и свойства
У элементов есть HTML-атрибуты (\`href\`, \`src\`, \`id\`, \`type\`...). Работать с ними можно методами:
\`\`\`javascript
const link = document.querySelector("a");
console.log(link.getAttribute("href"));    // значение атрибута
link.setAttribute("target", "_blank");     // задать
link.removeAttribute("title");             // удалить
console.log(link.hasAttribute("target"));  // true
\`\`\`
Для стандартных атрибутов есть одноимённые **свойства** — так короче:
\`\`\`javascript
const img = document.querySelector("img");
img.src = "cat.jpg";
img.alt = "Кот";
const input = document.querySelector("input");
console.log(input.value);    // текущий текст в поле ввода
input.value = "";            // очистить поле
const checkbox = document.querySelector("#agree");
console.log(checkbox.checked); // true или false
const button = document.querySelector("button");
button.disabled = true;      // заблокировать кнопку
\`\`\`
Важно: значение поля ввода — свойство \`value\`, а не \`textContent\`. И \`value\` всегда **строка**, даже в \`<input type="number">\` — для вычислений превращайте его в число.

### data-атрибуты и dataset
Для своих данных в разметке используют атрибуты с приставкой \`data-\`. В JavaScript они доступны через объект \`dataset\`, а имена после \`data-\` превращаются в **camelCase**: \`data-product-id\` → \`dataset.productId\`.
\`\`\`html
<li data-product-id="42" data-price="990">Наушники</li>
\`\`\`
\`\`\`javascript
const li = document.querySelector("li");
console.log(li.dataset.productId);       // "42" — строка
console.log(Number(li.dataset.price));   // 990
li.dataset.inCart = "yes";               // появится атрибут data-in-cart="yes"
\`\`\`

## Классы: className и classList
Внешний вид лучше менять не прямыми стилями, а **классами**, описанными в CSS. Свойство \`className\` — вся строка классов, а \`classList\` — удобный объект для работы с отдельными классами:
\`\`\`javascript
const card = document.querySelector(".card");
card.classList.add("selected");          // добавить
card.classList.remove("hidden");         // убрать
card.classList.toggle("dark");           // нет — добавить, есть — убрать
console.log(card.classList.contains("selected")); // true
card.classList.replace("small", "big");  // заменить один класс другим
console.log(card.className);             // например: card selected dark
\`\`\`
\`classList.add\` не создаёт дубликатов: повторное добавление того же класса ничего не меняет. А \`toggle\` вторым аргументом может принудительно включить или выключить класс: \`toggle("dark", isNight)\`.

## Стили: style
Свойство \`style\` задаёт **встроенные** стили (атрибут \`style\`). Имена CSS-свойств с дефисом пишутся в camelCase:
\`\`\`javascript
const box = document.querySelector("#box");
box.style.color = "white";
box.style.backgroundColor = "teal";   // background-color
box.style.fontSize = "20px";          // единицы измерения обязательны!
box.style.display = "none";           // скрыть элемент
box.style.display = "";               // вернуть значение из CSS
\`\`\`
\`element.style\` показывает только встроенные стили. Узнать итоговый стиль с учётом CSS-файлов можно через \`getComputedStyle(element).color\`.

> Правило хорошего тона: в CSS описывайте классы (.hidden, .active, .error), а в JavaScript только включайте и выключайте их через classList. Так оформление и логика остаются раздельными.

## Создание и удаление элементов
### createElement и append
Новый элемент создаётся методом \`document.createElement(тег)\`, настраивается и вставляется в дерево:
\`\`\`javascript
const li = document.createElement("li");
li.textContent = "Контакты";
li.classList.add("menu-item");
const menu = document.querySelector("#menu");
menu.append(li);     // в конец menu
\`\`\`
Методы вставки:
- \`parent.append(...nodes)\` — в конец родителя (можно передать и строку — она станет текстом);
- \`parent.prepend(...nodes)\` — в начало;
- \`el.before(node)\` / \`el.after(node)\` — перед элементом или после него, как соседа;
- \`el.replaceWith(node)\` — заменить элемент;
- \`el.remove()\` — удалить элемент из DOM;
- \`el.insertAdjacentHTML("beforeend", html)\` — вставить HTML-строку, не перестраивая существующее содержимое.

### Отрисовка списка из данных
Самый частый приём во фронтенде: есть **массив данных**, и по нему строится разметка. Для этого используются уроки про массивы и объекты:
\`\`\`javascript
const products = [
  { title: "Чай", price: 120 },
  { title: "Кофе", price: 350 },
];
const list = document.querySelector("#products");
list.innerHTML = "";  // очищаем старое содержимое
for (const p of products) {
  const li = document.createElement("li");
  li.textContent = \`\${p.title} — \${p.price} ₽\`;
  if (p.price > 200) li.classList.add("expensive");
  list.append(li);
}
\`\`\`
Тот же результат можно получить, собрав HTML-строку через \`map\` и \`join\`:
\`\`\`javascript
list.innerHTML = products
  .map((p) => \`<li>\${escapeHtml(p.title)} — \${p.price} ₽</li>\`)
  .join("");
\`\`\`
Первый способ безопаснее (используется \`textContent\`), второй короче. Если данные приходят от пользователей, не забывайте экранирование.

Когда элементов много, их удобно сначала собрать в невидимом контейнере \`DocumentFragment\` и вставить в страницу за один раз — браузеру придётся перерисовать страницу только однажды:
\`\`\`javascript
const fragment = document.createDocumentFragment();
for (let i = 1; i <= 100; i++) {
  const li = document.createElement("li");
  li.textContent = \`Пункт \${i}\`;
  fragment.append(li);
}
list.append(fragment);
\`\`\`

## Навигация по дереву
От любого элемента можно перейти к родственникам:
\`\`\`javascript
const item = document.querySelector(".active");
console.log(item.parentElement);           // родитель (ul)
console.log(item.children);                // дети-элементы
console.log(item.firstElementChild);       // первый ребёнок
console.log(item.nextElementSibling);      // следующий сосед или null
console.log(item.previousElementSibling);  // предыдущий сосед
console.log(item.closest("ul"));           // ближайший предок (или сам элемент), подходящий под селектор
console.log(item.matches(".active"));      // подходит ли элемент под селектор: true
\`\`\`
\`closest\` особенно пригодится в следующем уроке про события: он помогает по вложенному элементу найти его «карточку» или «строку таблицы».

## Типичные ошибки
- Скрипт запускается до появления элементов — используйте \`defer\` или размещайте скрипт в конце \`body\`.
- Решётка в \`getElementById("#menu")\` — она нужна только в селекторах \`querySelector\`.
- Работа с \`querySelectorAll\` как с одним элементом: \`document.querySelectorAll("li").textContent = ...\` ничего не сделает — коллекцию нужно перебрать.
- \`map\` у \`NodeList\` — сначала превратите его в массив.
- Ввод пользователя в \`innerHTML\` без экранирования (XSS).
- Число без единиц в стилях: \`el.style.width = 100\` не сработает, нужно \`"100px"\`.
- Забыли, что \`value\` и \`dataset\` возвращают строки.

## Итоги
- DOM — дерево объектов, построенное браузером по HTML; изменения в нём сразу видны на странице.
- Поиск: \`querySelector\`, \`querySelectorAll\`, \`getElementById\`; не найден — \`null\`.
- Содержимое: \`textContent\` (безопасный текст) и \`innerHTML\` (разметка, осторожно).
- Атрибуты: \`getAttribute\`/\`setAttribute\`, свойства \`value\`, \`src\`, \`href\`, \`checked\`, \`dataset\`.
- Оформление: \`classList.add/remove/toggle/contains\` и \`style\`.
- Создание: \`createElement\` + \`append/prepend/before/after\`, удаление — \`remove()\`.
- Типичный приём: массив данных → цикл → элементы на странице.
`,
    tasks: [
      {
        "q": "Экранирование HTML. Напишите функцию escapeHtml(str), которая заменяет спецсимволы: & → &amp;, < → &lt;, > → &gt;, \" → &quot;, ' → &#39;. Такую функцию применяют перед вставкой пользовательского текста в innerHTML. Прочитайте строку и выведите результат.",
        "lang": "javascript",
        "starter": "function escapeHtml(str) {\n  // замените спецсимволы\n}\n\nconsole.log(escapeHtml(prompt()));\n",
        "solution": "function escapeHtml(str) {\n  return str\n    .replaceAll('&', '&amp;')\n    .replaceAll('<', '&lt;')\n    .replaceAll('>', '&gt;')\n    .replaceAll('\"', '&quot;')\n    .replaceAll(\"'\", '&#39;');\n}\nconsole.log(escapeHtml(prompt()));",
        "method": "replaceAll заменяет все вхождения подстроки. Символ & заменяем первым: если сделать это после замены <, то уже готовое &lt; превратится в &amp;lt;. Так текст от пользователя отобразится как текст, а не как разметка.",
        "tests": [
          {
            "input": "<script>alert('xss')</script>",
            "expected": "&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;"
          },
          {
            "input": "Том & Джерри",
            "expected": "Том &amp; Джерри"
          },
          {
            "input": "Цена < 100 и \"скидка\"",
            "expected": "Цена &lt; 100 и &quot;скидка&quot;"
          }
        ]
      },
      {
        "q": "Разметка списка. Во входе — пункты меню, по одному на строке (ввод заканчивается, когда prompt() вернёт null). Напишите функцию renderList(items), которая возвращает HTML-строку списка: первая строка «<ul>», затем каждый пункт в виде «  <li>пункт</li>» (два пробела отступа), последняя строка «</ul>». Строки соединяйте символом «\\n». Выведите результат.",
        "lang": "javascript",
        "solution": "function renderList(items) {\n  const lis = items.map((item) => `  <li>${item}</li>`);\n  return ['<ul>', ...lis, '</ul>'].join('\\n');\n}\nconst items = [];\nlet line;\nwhile ((line = prompt()) !== null && line !== '') {\n  items.push(line);\n}\nconsole.log(renderList(items));",
        "method": "Это приём «массив данных → разметка», на котором строится innerHTML-отрисовка: map превращает каждый пункт в строку <li>, spread вставляет их между открывающим и закрывающим тегами, а join('\\n') соединяет всё в одну строку.",
        "tests": [
          {
            "input": "Главная\nКаталог\nКонтакты",
            "expected": "<ul>\n  <li>Главная</li>\n  <li>Каталог</li>\n  <li>Контакты</li>\n</ul>"
          },
          {
            "input": "О нас",
            "expected": "<ul>\n  <li>О нас</li>\n</ul>"
          },
          {
            "input": "Новости\nБлог",
            "expected": "<ul>\n  <li>Новости</li>\n  <li>Блог</li>\n</ul>"
          }
        ]
      },
      {
        "q": "Эмуляция classList. В первой строке — исходное значение className (классы через пробел). Во второй — команды через пробел: «add:имя», «remove:имя», «toggle:имя». Выполните их так же, как это делают classList.add (без дубликатов), classList.remove и classList.toggle, и выведите итоговый className (классы через пробел) или «(нет классов)», если классов не осталось.",
        "lang": "javascript",
        "solution": "const classes = prompt().split(' ').filter((c) => c !== '');\nconst commands = prompt().split(' ');\nfor (const command of commands) {\n  const [action, name] = command.split(':');\n  const has = classes.includes(name);\n  if (action === 'add' && !has) {\n    classes.push(name);\n  } else if (action === 'remove' && has) {\n    classes.splice(classes.indexOf(name), 1);\n  } else if (action === 'toggle') {\n    if (has) classes.splice(classes.indexOf(name), 1);\n    else classes.push(name);\n  }\n}\nconsole.log(classes.length ? classes.join(' ') : '(нет классов)');",
        "method": "Список классов храним массивом. add добавляет в конец, только если класса ещё нет; remove находит индекс и удаляет через splice; toggle делает одно из двух в зависимости от includes. filter убирает пустые строки, если в className были лишние пробелы.",
        "tests": [
          {
            "input": "card big\nadd:selected remove:big toggle:dark",
            "expected": "card selected dark"
          },
          {
            "input": "btn\nadd:btn toggle:active toggle:active",
            "expected": "btn"
          },
          {
            "input": "menu open\ntoggle:open remove:menu",
            "expected": "(нет классов)"
          }
        ]
      },
      {
        "q": "Имена в dataset. Во входе — имена атрибутов по одному на строке (до конца ввода). Для атрибута вида data-... выведите имя свойства в element.dataset: часть после «data-», где слова через дефис склеены в camelCase (data-product-id → productId, data-price → price). Для остальных атрибутов выведите «<имя>: не data-атрибут».",
        "lang": "javascript",
        "solution": "function toDatasetKey(attr) {\n  const parts = attr.slice(5).split('-');\n  return parts\n    .map((part, i) => (i === 0 ? part : part[0].toUpperCase() + part.slice(1)))\n    .join('');\n}\nlet attr;\nwhile ((attr = prompt()) !== null && attr !== '') {\n  if (attr.startsWith('data-')) {\n    console.log(toDatasetKey(attr));\n  } else {\n    console.log(`${attr}: не data-атрибут`);\n  }\n}",
        "method": "slice(5) отрезает приставку «data-». Остаток делим по дефису; первое слово оставляем как есть, у остальных делаем первую букву заглавной (part[0].toUpperCase() + part.slice(1)) и склеиваем join('').",
        "tests": [
          {
            "input": "data-product-id\ndata-price\nhref",
            "expected": "productId\nprice\nhref: не data-атрибут"
          },
          {
            "input": "data-user-full-name",
            "expected": "userFullName"
          },
          {
            "input": "class\ndata-x\ndata-in-cart",
            "expected": "class: не data-атрибут\nx\ninCart"
          }
        ]
      },
      {
        "q": "Из style в CSS. В element.style свойства пишутся в camelCase (backgroundColor), а в CSS — через дефис (background-color). Во входе — строки «свойство значение» (до конца ввода), например «fontSize 20px». Соберите строку CSS, как в атрибуте style: «background-color: teal; font-size: 20px;» (пары через «; », в конце «;»). Выведите её.",
        "lang": "javascript",
        "solution": "function toKebab(name) {\n  let result = '';\n  for (const ch of name) {\n    if (ch !== ch.toLowerCase()) {\n      result += '-' + ch.toLowerCase();\n    } else {\n      result += ch;\n    }\n  }\n  return result;\n}\nconst rules = [];\nlet line;\nwhile ((line = prompt()) !== null && line !== '') {\n  const [prop, value] = line.split(' ');\n  rules.push(`${toKebab(prop)}: ${value}`);\n}\nconsole.log(rules.join('; ') + ';');",
        "method": "Заглавную букву узнаём по тому, что она не совпадает со своей строчной версией. Перед ней ставим дефис и переводим её в нижний регистр. Пары «свойство: значение» копим в массиве и соединяем join('; ').",
        "tests": [
          {
            "input": "backgroundColor teal\nfontSize 20px",
            "expected": "background-color: teal; font-size: 20px;"
          },
          {
            "input": "color red",
            "expected": "color: red;"
          },
          {
            "input": "borderTopLeftRadius 8px\nmarginTop 0\ndisplay flex",
            "expected": "border-top-left-radius: 8px; margin-top: 0; display: flex;"
          }
        ]
      },
      {
        "q": "Разбор селектора. Прочитайте простой CSS-селектор вида «тег#id.класс1.класс2» (любая часть может отсутствовать, id не больше одного). Выведите три строки: «тег: <тег или *>», «id: <id или нет>», «классы: <классы через запятую с пробелом или нет>».",
        "lang": "javascript",
        "solution": "const selector = prompt();\nlet tag = '';\nlet id = '';\nconst classes = [];\nlet mode = 'tag';\nlet current = '';\nconst save = () => {\n  if (mode === 'tag') tag = current;\n  else if (mode === 'id') id = current;\n  else if (current) classes.push(current);\n};\nfor (const ch of selector) {\n  if (ch === '#' || ch === '.') {\n    save();\n    mode = ch === '#' ? 'id' : 'class';\n    current = '';\n  } else {\n    current += ch;\n  }\n}\nsave();\nconsole.log(`тег: ${tag || '*'}`);\nconsole.log(`id: ${id || 'нет'}`);\nconsole.log(`классы: ${classes.length ? classes.join(', ') : 'нет'}`);",
        "method": "Идём по символам и накапливаем текущее имя. Символы # и . означают начало новой части: сохраняем накопленное в нужное место (по текущему режиму) и переключаем режим. После цикла сохраняем последнюю часть. Пустые значения заменяем на «*» и «нет» через ||.",
        "tests": [
          {
            "input": "div#main.card.big",
            "expected": "тег: div\nid: main\nклассы: card, big"
          },
          {
            "input": ".btn.primary",
            "expected": "тег: *\nid: нет\nклассы: btn, primary"
          },
          {
            "input": "section#about",
            "expected": "тег: section\nid: about\nклассы: нет"
          }
        ]
      },
      {
        "q": "Мини-querySelectorAll. В первой строке — JSON дерева элементов: каждый узел имеет вид {\"tag\":\"...\",\"id\":\"...\",\"classes\":[...],\"children\":[...]} (id, classes и children могут отсутствовать). Во второй — селектор: «#id», «.класс» или имя тега. Обойдите дерево рекурсивно в порядке документа (сначала узел, потом его дети по порядку) и выведите количество подходящих узлов, а на второй строке — путь от корня до первого найденного узла через « > » (по тегам) или «не найдено».",
        "lang": "javascript",
        "solution": "const root = JSON.parse(prompt());\nconst selector = prompt();\nfunction matches(node) {\n  if (selector.startsWith('#')) return node.id === selector.slice(1);\n  if (selector.startsWith('.')) return (node.classes || []).includes(selector.slice(1));\n  return node.tag === selector;\n}\nconst found = [];\nfunction walk(node, path) {\n  const current = [...path, node.tag];\n  if (matches(node)) found.push(current);\n  for (const child of node.children || []) {\n    walk(child, current);\n  }\n}\nwalk(root, []);\nconsole.log(found.length);\nconsole.log(found.length ? found[0].join(' > ') : 'не найдено');",
        "method": "Так браузер и ищет элементы: обходит дерево в глубину. Функция walk проверяет узел, а потом вызывает себя для каждого ребёнка, передавая путь от корня. Для отсутствующих classes и children подставляем пустой массив через ||. Первый найденный путь — результат querySelector, количество — длина querySelectorAll.",
        "tests": [
          {
            "input": "{\"tag\":\"body\",\"children\":[{\"tag\":\"h1\"},{\"tag\":\"ul\",\"id\":\"menu\",\"children\":[{\"tag\":\"li\"},{\"tag\":\"li\",\"classes\":[\"active\"]}]}]}\nli",
            "expected": "2\nbody > ul > li"
          },
          {
            "input": "{\"tag\":\"body\",\"children\":[{\"tag\":\"div\",\"classes\":[\"card\"],\"children\":[{\"tag\":\"p\",\"classes\":[\"price\",\"card\"]}]},{\"tag\":\"div\",\"classes\":[\"card\"]}]}\n.card",
            "expected": "3\nbody > div"
          },
          {
            "input": "{\"tag\":\"body\",\"children\":[{\"tag\":\"main\",\"children\":[{\"tag\":\"p\"}]}]}\n#app",
            "expected": "0\nне найдено"
          }
        ]
      },
      {
        "q": "Список товаров на странице (проверяется вручную, в браузере). Создайте index.html с пустым <ul id=\"products\"></ul> и абзацем <p id=\"total\"></p>. В скрипте объявите массив объектов товаров { title, price } (не меньше 4). С помощью createElement и append выведите каждый товар пунктом списка «Название — цена ₽»; товарам дороже 1000 добавьте класс expensive (в CSS сделайте его красным). В абзац total запишите через textContent «Итого: <сумма> ₽».",
        "lang": "html",
        "check": false,
        "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Товары</title>\n  <style>\n    .expensive { color: crimson; font-weight: bold; }\n  </style>\n</head>\n<body>\n  <h1>Товары</h1>\n  <ul id=\"products\"></ul>\n  <p id=\"total\"></p>\n  <script>\n    const products = [\n      { title: 'Чай', price: 120 },\n      { title: 'Наушники', price: 2500 },\n      { title: 'Кружка', price: 450 },\n      { title: 'Клавиатура', price: 3200 },\n    ];\n    const list = document.querySelector('#products');\n    for (const p of products) {\n      const li = document.createElement('li');\n      li.textContent = `${p.title} — ${p.price} ₽`;\n      if (p.price > 1000) {\n        li.classList.add('expensive');\n      }\n      list.append(li);\n    }\n    const sum = products.reduce((acc, p) => acc + p.price, 0);\n    document.querySelector('#total').textContent = `Итого: ${sum} ₽`;\n  </script>\n</body>\n</html>",
        "method": "Скрипт стоит в конце body, поэтому элементы уже существуют. Для каждого объекта создаём li, задаём текст через textContent (безопасно), при необходимости добавляем класс через classList и вставляем в список методом append. Сумму считаем reduce и выводим в абзац."
      },
      {
        "q": "Таблица умножения (проверяется вручную, в браузере). Создайте страницу с пустой <table id=\"table\"></table>. С помощью JavaScript заполните её таблицей умножения 1–9: девять строк tr по девять ячеек td с произведением. Ячейкам на главной диагонали (i === j) добавьте класс diagonal с жёлтым фоном, а ячейке с наибольшим числом задайте через style жирный шрифт. Соберите строки в DocumentFragment и вставьте в таблицу одним append.",
        "lang": "html",
        "check": false,
        "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Таблица умножения</title>\n  <style>\n    td { border: 1px solid #ccc; padding: 6px 10px; text-align: right; }\n    .diagonal { background: #ffe680; }\n  </style>\n</head>\n<body>\n  <table id=\"table\"></table>\n  <script>\n    const table = document.querySelector('#table');\n    const fragment = document.createDocumentFragment();\n    for (let i = 1; i <= 9; i++) {\n      const tr = document.createElement('tr');\n      for (let j = 1; j <= 9; j++) {\n        const td = document.createElement('td');\n        td.textContent = i * j;\n        if (i === j) {\n          td.classList.add('diagonal');\n        }\n        if (i === 9 && j === 9) {\n          td.style.fontWeight = 'bold';\n        }\n        tr.append(td);\n      }\n      fragment.append(tr);\n    }\n    table.append(fragment);\n  </script>\n</body>\n</html>",
        "method": "Два вложенных цикла создают строки и ячейки. Класс diagonal включаем через classList.add, а жирный шрифт задаём свойством style.fontWeight. Все строки сначала добавляем во фрагмент, чтобы браузер перерисовал страницу один раз."
      },
      {
        "q": "Фильтр по data-атрибутам (проверяется вручную, в браузере). В разметке сделайте список из 6 товаров вида <li data-price=\"1500\" data-stock=\"3\">Наушники</li> (у части товаров data-stock=\"0\"). Скрипт должен: найти все li через querySelectorAll; товарам с нулевым остатком добавить класс out (серый зачёркнутый текст) и дописать к тексту « (нет в наличии)»; в <span id=\"count\"> вывести количество товаров в наличии; в <span id=\"max\"> — название самого дорогого товара из тех, что в наличии.",
        "lang": "html",
        "check": false,
        "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Наличие товаров</title>\n  <style>\n    .out { color: gray; text-decoration: line-through; }\n  </style>\n</head>\n<body>\n  <ul id=\"goods\">\n    <li data-price=\"1500\" data-stock=\"3\">Наушники</li>\n    <li data-price=\"900\" data-stock=\"0\">Мышь</li>\n    <li data-price=\"4200\" data-stock=\"1\">Клавиатура</li>\n    <li data-price=\"12000\" data-stock=\"0\">Монитор</li>\n    <li data-price=\"300\" data-stock=\"10\">Коврик</li>\n    <li data-price=\"2500\" data-stock=\"2\">Веб-камера</li>\n  </ul>\n  <p>В наличии: <span id=\"count\"></span></p>\n  <p>Самый дорогой в наличии: <span id=\"max\"></span></p>\n  <script>\n    const items = [...document.querySelectorAll('#goods li')];\n    for (const li of items) {\n      if (Number(li.dataset.stock) === 0) {\n        li.classList.add('out');\n        li.textContent += ' (нет в наличии)';\n      }\n    }\n    const available = items.filter((li) => Number(li.dataset.stock) > 0);\n    document.querySelector('#count').textContent = available.length;\n    const best = available.reduce((a, b) => (Number(b.dataset.price) > Number(a.dataset.price) ? b : a));\n    document.querySelector('#max').textContent = best.textContent;\n  </script>\n</body>\n</html>",
        "method": "NodeList превращаем в массив ([...]), чтобы пользоваться filter и reduce. Значения из dataset — строки, поэтому переводим их в числа. Класс out добавляем через classList, текст дополняем через textContent. Самый дорогой товар ищем reduce среди отфильтрованных."
      }
    ],
    quiz: [
      {"q":"Что такое DOM?","o":["Язык разметки страниц","Дерево объектов, которое браузер строит по HTML и которым управляет JavaScript","Файл со стилями","Сервер, отдающий страницы"],"a":1,"e":"DOM — объектная модель документа: каждый тег становится объектом в дереве, и изменения в нём сразу видны на странице."},
      {"q":"Что вернёт document.querySelector('.missing'), если такого элемента нет?","o":["undefined","Пустой массив","null","Ошибку"],"a":2,"e":"querySelector возвращает null, если ничего не найдено, поэтому результат стоит проверять перед использованием."},
      {"q":"Какой метод найдёт ВСЕ элементы li внутри #menu?","o":["document.querySelectorAll('#menu li')","document.querySelector('#menu li')","document.getElementById('#menu li')","document.li('#menu')"],"a":0,"e":"querySelectorAll возвращает коллекцию всех подходящих элементов; querySelector — только первый."},
      {"q":"Чем textContent отличается от innerHTML при записи строки '<b>Hi</b>'?","o":["Ничем","textContent сделает текст жирным","innerHTML покажет теги как текст","textContent покажет теги как обычный текст, а innerHTML создаст элемент b"],"a":3,"e":"textContent всегда вставляет текст, а innerHTML разбирает строку как разметку."},
      {"q":"Почему опасно писать el.innerHTML = текстОтПользователя?","o":["Это медленно","Пользователь может вставить разметку со скриптом (XSS)","innerHTML не принимает строки","Текст будет на английском"],"a":1,"e":"Ввод пользователя вставляйте через textContent или предварительно экранируйте спецсимволы."},
      {"q":"Как добавить элементу класс active, не трогая остальные классы?","o":["el.className = 'active'","el.class.add('active')","el.classList.add('active')","el.style.class = 'active'"],"a":2,"e":"classList.add добавляет класс к существующим. Присваивание className заменило бы все классы."},
      {"q":"Как в JavaScript задать CSS-свойство background-color через style?","o":["el.style.backgroundColor = 'red'","el.style['background color'] = 'red'","el.style.background-color = 'red'","el.css('background-color', 'red')"],"a":0,"e":"В объекте style имена CSS-свойств с дефисом пишутся в camelCase."},
      {"q":"Как прочитать атрибут data-user-id элемента el?","o":["el.data.userId","el.dataset['user-id']","el.userId","el.dataset.userId"],"a":3,"e":"dataset хранит data-атрибуты, а имена после data- переводятся в camelCase."},
      {"q":"Почему скрипт в <head> без defer не находит элементы страницы?","o":["В head скрипты запрещены","Он выполняется до того, как браузер разобрал body и создал элементы","querySelector не работает в head","Нужно перезагрузить страницу"],"a":1,"e":"Скрипт выполняется в момент, когда браузер до него дошёл. defer или размещение в конце body решают проблему."},
      {"q":"Как создать новый абзац и добавить его в конец элемента box?","o":["box.add('<p>')","box.append(document.createElement('p'))","document.createElement(box, 'p')","box.innerHTML.push('p')"],"a":1,"e":"createElement создаёт элемент, а append вставляет его последним ребёнком родителя."}
    ]
  },
  {
    id: "js-8",
    body: `
## Что такое событие
В прошлом уроке скрипт менял страницу сразу при загрузке. Но настоящая интерактивность — это реакция на действия пользователя: нажал кнопку — открылось меню, ввёл текст — появилась подсказка, отправил форму — данные проверились. Каждое такое действие браузер оформляет как **событие** (event).

Событие — это сигнал «что-то произошло» с конкретным элементом: щелчок по кнопке, нажатие клавиши, ввод в поле, прокрутка, окончание загрузки страницы. Программа может **подписаться** на событие: передать браузеру функцию-**обработчик** (handler, listener), которую он вызовет, когда событие случится.

Самые частые события:
- \`click\` — щелчок мышью (или касание на телефоне, или Enter на кнопке);
- \`dblclick\` — двойной щелчок;
- \`input\` — значение поля ввода изменилось (срабатывает на каждый символ);
- \`change\` — значение изменено и «зафиксировано» (поле потеряло фокус, выбран пункт select, переключён checkbox);
- \`submit\` — отправка формы;
- \`keydown\` / \`keyup\` — клавиша нажата / отпущена;
- \`mouseover\` / \`mouseout\`, \`mouseenter\` / \`mouseleave\` — курсор вошёл в элемент / вышел;
- \`focus\` / \`blur\` — элемент получил / потерял фокус;
- \`DOMContentLoaded\` — HTML разобран, DOM построен;
- \`scroll\`, \`resize\` — прокрутка и изменение размера окна.

## addEventListener
Подписка на событие делается методом \`addEventListener(тип, обработчик)\`:
\`\`\`html
<button id="hello">Нажми меня</button>
<p id="out"></p>
\`\`\`
\`\`\`javascript
const button = document.querySelector("#hello");
const out = document.querySelector("#out");
button.addEventListener("click", () => {
  out.textContent = "Кнопку нажали!";
});
\`\`\`
Обратите внимание: мы **передаём** функцию, а не вызываем её. Браузер сам вызовет её позже, в момент события. Это тот самый колбэк из урока про функции.
\`\`\`javascript
function sayHi() {
  console.log("Привет!");
}
button.addEventListener("click", sayHi);    // правильно: передаём функцию
button.addEventListener("click", sayHi());  // ошибка: вызвали сразу, передали undefined
\`\`\`
На один элемент можно повесить несколько обработчиков одного события — они выполнятся по порядку добавления.

### Старый способ: onclick
Встречается и запись через свойство или атрибут:
\`\`\`javascript
button.onclick = () => console.log("клик");
\`\`\`
\`\`\`html
<button onclick="alert('клик')">Старый стиль</button>
\`\`\`
Недостаток: в свойстве \`onclick\` может быть только **один** обработчик, новое присваивание затирает старый, а атрибуты смешивают HTML и JavaScript. В современном коде используйте \`addEventListener\`.

### Счётчик кликов — первый интерактивный пример
\`\`\`javascript
let count = 0;
const counterBtn = document.querySelector("#counter");
counterBtn.addEventListener("click", () => {
  count++;
  counterBtn.textContent = \`Нажатий: \${count}\`;
});
\`\`\`
Переменная \`count\` живёт снаружи обработчика (замыкание), поэтому значение сохраняется между щелчками.

## Объект события
Обработчик получает аргумент — **объект события** (обычно его называют \`event\` или \`e\`). В нём лежат подробности:
- \`e.type\` — тип события (\`"click"\`, \`"keydown"\`...);
- \`e.target\` — элемент, на котором событие **произошло** (самый глубокий, по которому щёлкнули);
- \`e.currentTarget\` — элемент, на котором **сработал этот обработчик**;
- \`e.key\` — для клавиатуры: какая клавиша (\`"Enter"\`, \`"a"\`, \`"ArrowUp"\`, \`"Escape"\`);
- \`e.ctrlKey\`, \`e.shiftKey\`, \`e.altKey\` — зажаты ли клавиши-модификаторы;
- \`e.clientX\`, \`e.clientY\` — координаты курсора для событий мыши.
\`\`\`javascript
document.addEventListener("keydown", (e) => {
  console.log(e.type, e.key);           // keydown Enter
  if (e.ctrlKey && e.key === "s") {
    e.preventDefault();                 // не открывать окно «Сохранить страницу»
    console.log("Сохраняем черновик…");
  }
});
\`\`\`

## Ввод в полях: input и change
Значение поля читают из свойства \`value\` (оно всегда строка):
\`\`\`html
<input id="name" placeholder="Ваше имя">
<p id="greeting"></p>
\`\`\`
\`\`\`javascript
const nameInput = document.querySelector("#name");
const greeting = document.querySelector("#greeting");
nameInput.addEventListener("input", () => {
  const name = nameInput.value.trim();
  greeting.textContent = name ? \`Привет, \${name}!\` : "";
});
\`\`\`
Событие \`input\` срабатывает при **каждом** изменении — удобно для живого поиска, счётчика символов, мгновенной проверки. \`change\` — один раз, когда пользователь закончил: для \`select\`, \`checkbox\`, \`radio\` это самый подходящий выбор.
\`\`\`javascript
const agree = document.querySelector("#agree");
const sendBtn = document.querySelector("#send");
agree.addEventListener("change", () => {
  sendBtn.disabled = !agree.checked;
});
\`\`\`

## Действия по умолчанию: preventDefault
У многих событий есть **действие браузера по умолчанию**: щелчок по ссылке переходит по адресу, отправка формы перезагружает страницу, нажатие пробела прокручивает её. Метод \`e.preventDefault()\` отменяет это действие, и мы можем обработать событие сами.

Самый важный пример — форма:
\`\`\`html
<form id="login">
  <input name="email" type="email" placeholder="Email">
  <input name="password" type="password" placeholder="Пароль">
  <button type="submit">Войти</button>
  <p id="error"></p>
</form>
\`\`\`
\`\`\`javascript
const form = document.querySelector("#login");
const error = document.querySelector("#error");
form.addEventListener("submit", (e) => {
  e.preventDefault();                     // не перезагружать страницу
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  if (!email.includes("@")) {
    error.textContent = "Введите корректный email";
    return;
  }
  if (password.length < 6) {
    error.textContent = "Пароль — минимум 6 символов";
    return;
  }
  error.textContent = "";
  console.log("Отправляем:", { email, password });
});
\`\`\`
Слушайте именно \`submit\` у формы, а не \`click\` у кнопки: форма отправляется и по нажатию Enter в поле, и такой случай \`click\` не поймает. \`form.elements.имя\` даёт поле формы по его атрибуту \`name\`.

## Всплытие событий
Когда событие происходит на элементе, оно не остаётся только на нём. Сначала срабатывают обработчики на самом элементе, затем на его родителе, затем на родителе родителя — и так вверх до \`document\` и \`window\`. Это называется **всплытием** (bubbling).
\`\`\`html
<div id="card">
  <p id="text">
    <button id="btn">OK</button>
  </p>
</div>
\`\`\`
\`\`\`javascript
for (const id of ["card", "text", "btn"]) {
  document.querySelector("#" + id).addEventListener("click", (e) => {
    console.log(\`обработчик на \${id}, target = \${e.target.id}\`);
  });
}
// щелчок по кнопке выведет:
// обработчик на btn, target = btn
// обработчик на text, target = btn
// обработчик на card, target = btn
\`\`\`
\`e.target\` во всех трёх обработчиках — кнопка (где случился щелчок), а \`e.currentTarget\` у каждого свой — элемент, к которому привязан обработчик.

### stopPropagation
\`e.stopPropagation()\` останавливает всплытие: обработчики на родителях не сработают. Пользуйтесь им осторожно — другой код (например, закрытие меню по щелчку на документе) может перестать работать. Не путайте: \`preventDefault\` отменяет действие браузера, \`stopPropagation\` — дальнейшее всплытие. Они независимы.

### Фаза перехвата
На самом деле путь события состоит из трёх фаз: **перехват** (capturing) — от \`window\` вниз до элемента, **цель** и **всплытие** — обратно вверх. Обычные обработчики работают на всплытии. Чтобы поймать событие на спуске, передайте третий аргумент \`{ capture: true }\`. На практике это нужно редко.

## Делегирование событий
Представьте список из ста задач, у каждой кнопка «удалить». Вешать сто обработчиков неудобно, а для задач, добавленных позже, их пришлось бы вешать снова. Благодаря всплытию достаточно **одного обработчика на общем родителе** — это и есть **делегирование**:
\`\`\`html
<ul id="todos">
  <li data-id="1">Купить хлеб <button class="delete">✕</button></li>
  <li data-id="2">Выучить DOM <button class="delete">✕</button></li>
</ul>
\`\`\`
\`\`\`javascript
const todos = document.querySelector("#todos");
todos.addEventListener("click", (e) => {
  const button = e.target.closest(".delete");
  if (!button) return;                 // щёлкнули не по кнопке удаления
  const li = button.closest("li");
  console.log("Удаляем задачу", li.dataset.id);
  li.remove();
});
\`\`\`
Схема делегирования всегда одинакова:
- обработчик на контейнере;
- \`e.target.closest(селектор)\` — находим интересующий элемент (щелчок мог прийти по вложенному тегу внутри кнопки);
- если не нашли — выходим;
- данные берём из \`dataset\` найденного элемента.

Делегирование работает и для элементов, которые добавлены в список **после** подписки, — это его главное преимущество.

## Удаление обработчика и опция once
Чтобы отписаться, вызовите \`removeEventListener\` с **той же самой** функцией. Поэтому анонимную стрелку удалить не получится — сохраняйте функцию в переменную:
\`\`\`javascript
function onScroll() {
  console.log(window.scrollY);
}
window.addEventListener("scroll", onScroll);
// позже:
window.removeEventListener("scroll", onScroll);
\`\`\`
Если обработчик нужен ровно один раз, передайте опцию \`once\`:
\`\`\`javascript
button.addEventListener("click", () => {
  console.log("Сработает только при первом щелчке");
}, { once: true });
\`\`\`

## Клавиатура
\`\`\`javascript
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document.querySelector(".modal")?.classList.remove("open");
  }
  if (e.key === "ArrowRight") {
    console.log("следующий слайд");
  }
});
\`\`\`
\`e.key\` — символ или название клавиши с учётом раскладки (\`"a"\`, \`"ф"\`, \`"Enter"\`). \`e.code\` — физическая клавиша (\`"KeyA"\`), не зависит от раскладки, удобна для игр. Событие \`keydown\` повторяется, пока клавиша зажата (\`e.repeat === true\`).

## Событие загрузки страницы
\`DOMContentLoaded\` срабатывает на \`document\`, когда HTML полностью разобран и дерево построено. Если скрипт подключён в \`head\` без \`defer\`, оберните код в обработчик этого события:
\`\`\`javascript
document.addEventListener("DOMContentLoaded", () => {
  document.querySelector("h1").textContent = "Страница готова";
});
\`\`\`
Событие \`load\` на \`window\` наступает ещё позже — когда загружены и картинки, и стили.

## Частые события: debounce
События \`input\`, \`scroll\`, \`resize\` могут срабатывать десятки раз в секунду. Если на каждое отправлять запрос на сервер, это перегрузит и браузер, и сервер. Приём **debounce** («устранение дребезга») выполняет действие только тогда, когда события прекратились на заданное время:
\`\`\`javascript
function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
const search = document.querySelector("#search");
search.addEventListener("input", debounce(() => {
  console.log("Ищем:", search.value);
}, 300));
\`\`\`
\`setTimeout(функция, мс)\` вызывает функцию через указанное время, а \`clearTimeout\` отменяет запланированный вызов. Каждый новый символ отменяет прошлый таймер, и поиск запускается только через 300 мс после последнего нажатия. Таймеры подробнее разберём в уроке про асинхронность.

## Состояние и отрисовка
С ростом интерфейса удобно разделять **данные** и **отображение**. Обработчики событий меняют только данные (состояние), а отдельная функция \`render\` перерисовывает страницу по этим данным:
\`\`\`javascript
const state = { items: [], filter: "all" };

function render() {
  const list = document.querySelector("#list");
  list.innerHTML = "";
  const visible = state.items.filter((it) =>
    state.filter === "all" ? true : state.filter === "done" ? it.done : !it.done
  );
  for (const it of visible) {
    const li = document.createElement("li");
    li.textContent = it.text;
    li.classList.toggle("done", it.done);
    list.append(li);
  }
}

document.querySelector("#add").addEventListener("click", () => {
  const input = document.querySelector("#new");
  if (!input.value.trim()) return;
  state.items.push({ text: input.value.trim(), done: false });
  input.value = "";
  render();
});
\`\`\`
Так устроены и большие фреймворки (React, Vue): событие → изменение состояния → перерисовка.

## Типичные ошибки
- Вызов функции вместо передачи: \`addEventListener("click", handler())\`.
- Опечатка в типе события: \`"onclick"\` или \`"Click"\` вместо \`"click"\` — ошибки не будет, обработчик просто никогда не сработает.
- Обработчик \`click\` на кнопке отправки вместо \`submit\` на форме, и забытый \`preventDefault\` — страница перезагружается.
- Путаница \`e.target\` и \`e.currentTarget\` при вложенных элементах; при делегировании используйте \`closest\`.
- Попытка удалить анонимный обработчик через \`removeEventListener\`.
- Подписка на элементы, которых ещё нет на странице — лучше делегирование.
- Злоупотребление \`stopPropagation\`.

## Итоги
- Событие — сигнал о действии; обработчик подключают через \`addEventListener(тип, функция)\`.
- Объект события: \`type\`, \`target\`, \`currentTarget\`, \`key\`, модификаторы, координаты.
- \`preventDefault()\` отменяет действие браузера (отправку формы, переход по ссылке).
- События всплывают от элемента вверх по дереву; на этом основано делегирование с \`closest\`.
- \`input\` — каждое изменение поля, \`change\` — завершённое изменение, \`submit\` — отправка формы.
- Частые события сглаживают через debounce, а сложный интерфейс строят по схеме «событие → состояние → render».
`,
    tasks: [
      {
        "q": "Счётчик символов. На странице есть поле для твита с лимитом 20 символов, и на каждое событие input обработчик обновляет подсказку. Смоделируем это: каждая строка входа — значение поля после очередного события input (до конца ввода). Напишите функцию onInput(value), которая возвращает «осталось N» (N = 20 − длина) или «превышено на N», если длина больше 20. Выведите результат для каждого события.",
        "lang": "javascript",
        "solution": "const LIMIT = 20;\nfunction onInput(value) {\n  const left = LIMIT - value.length;\n  return left >= 0 ? `осталось ${left}` : `превышено на ${-left}`;\n}\nlet value;\nwhile ((value = prompt()) !== null) {\n  console.log(onInput(value));\n}",
        "method": "Обработчик события — обычная функция: получает текущее значение поля и вычисляет текст подсказки. В браузере её вызывали бы так: input.addEventListener('input', () => hint.textContent = onInput(input.value)). Здесь мы вызываем её сами для каждой строки ввода.",
        "tests": [
          {
            "input": "П\nПри\nПривет",
            "expected": "осталось 19\nосталось 17\nосталось 14"
          },
          {
            "input": "Сегодня отличный день для JS",
            "expected": "превышено на 8"
          },
          {
            "input": "абвгдеёжзийклмнопрст\nабвгдеёжзийклмнопрсту",
            "expected": "осталось 0\nпревышено на 1"
          }
        ]
      },
      {
        "q": "Горячие клавиши. Каждая строка входа описывает событие keydown в виде «модификаторы+клавиша», например «ctrl+s», «ctrl+shift+z», «escape» (до конца ввода, регистр не важен). По сочетанию выведите действие: ctrl+s → «сохранить», ctrl+z → «отменить», ctrl+shift+z → «повторить», escape → «закрыть окно», остальное → «нет действия». Порядок модификаторов во входе может быть любым (shift+ctrl+z = ctrl+shift+z). Разберите строку в объект { key, ctrlKey, shiftKey } и выбирайте действие по нему.",
        "lang": "javascript",
        "solution": "function parse(line) {\n  const parts = line.toLowerCase().split('+');\n  return {\n    key: parts[parts.length - 1],\n    ctrlKey: parts.includes('ctrl'),\n    shiftKey: parts.includes('shift'),\n  };\n}\nfunction action(e) {\n  if (e.ctrlKey && e.shiftKey && e.key === 'z') return 'повторить';\n  if (e.ctrlKey && !e.shiftKey && e.key === 's') return 'сохранить';\n  if (e.ctrlKey && !e.shiftKey && e.key === 'z') return 'отменить';\n  if (!e.ctrlKey && !e.shiftKey && e.key === 'escape') return 'закрыть окно';\n  return 'нет действия';\n}\nlet line;\nwhile ((line = prompt()) !== null && line !== '') {\n  console.log(action(parse(line)));\n}",
        "method": "parse делает объект, похожий на настоящий объект события: последняя часть — клавиша, модификаторы проверяем через includes, поэтому их порядок не важен. Сначала проверяем самое «длинное» сочетание ctrl+shift+z, иначе его перехватила бы проверка ctrl+z.",
        "tests": [
          {
            "input": "ctrl+s\nCtrl+Z\nshift+ctrl+z",
            "expected": "сохранить\nотменить\nповторить"
          },
          {
            "input": "Escape\nshift+escape\nalt+s",
            "expected": "закрыть окно\nнет действия\nнет действия"
          },
          {
            "input": "ctrl+shift+s\nctrl+z\nescape",
            "expected": "нет действия\nотменить\nзакрыть окно"
          }
        ]
      },
      {
        "q": "Проверка формы при submit. Смоделируйте обработчик отправки формы регистрации. Во входе три строки: email, пароль и повтор пароля. Функция validate({ email, password, repeat }) возвращает массив ошибок: «email: нужен символ @», если в email (без пробелов по краям) нет @; «пароль: минимум 8 символов»; «пароль: нужна хотя бы одна цифра»; «пароли не совпадают». Выведите ошибки по одной на строке в этом порядке, а если их нет — «Форма отправлена».",
        "lang": "javascript",
        "solution": "function validate({ email, password, repeat }) {\n  const errors = [];\n  if (!email.trim().includes('@')) errors.push('email: нужен символ @');\n  if (password.length < 8) errors.push('пароль: минимум 8 символов');\n  if (![...password].some((ch) => ch >= '0' && ch <= '9')) {\n    errors.push('пароль: нужна хотя бы одна цифра');\n  }\n  if (password !== repeat) errors.push('пароли не совпадают');\n  return errors;\n}\nconst data = { email: prompt(), password: prompt(), repeat: prompt() };\nconst errors = validate(data);\nconsole.log(errors.length ? errors.join('\\n') : 'Форма отправлена');",
        "method": "В браузере это код внутри form.addEventListener('submit', e => { e.preventDefault(); ... }). Ошибки собираем в массив, чтобы показать все сразу. Наличие цифры проверяем через some по символам: строки-цифры сравниваются посимвольно, '0' <= ch <= '9'.",
        "tests": [
          {
            "input": "anna@mail.ru\nsecret123\nsecret123",
            "expected": "Форма отправлена"
          },
          {
            "input": "anna.mail.ru\nqwerty\nqwerty1",
            "expected": "email: нужен символ @\nпароль: минимум 8 символов\nпароль: нужна хотя бы одна цифра\nпароли не совпадают"
          },
          {
            "input": "  ivan@site.com \nпарольбезцифр\nпарольбезцифр",
            "expected": "пароль: нужна хотя бы одна цифра"
          }
        ]
      },
      {
        "q": "Кнопки-счётчики и живое приветствие (проверяется вручную, в браузере). Сделайте страницу с кнопками «−», «+», «Сброс» и числом между ними: кнопки меняют значение, а при отрицательном значении число становится красным (класс negative через classList.toggle). Ниже — поле ввода имени и абзац: по событию input в абзаце сразу появляется «Привет, <имя>!» (пустое поле — пустой абзац).",
        "lang": "html",
        "check": false,
        "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Счётчик</title>\n  <style>\n    #value { display: inline-block; min-width: 3em; text-align: center; font-size: 24px; }\n    .negative { color: crimson; }\n  </style>\n</head>\n<body>\n  <button id=\"minus\">−</button>\n  <span id=\"value\">0</span>\n  <button id=\"plus\">+</button>\n  <button id=\"reset\">Сброс</button>\n\n  <p><input id=\"name\" placeholder=\"Ваше имя\"></p>\n  <p id=\"greeting\"></p>\n\n  <script>\n    let count = 0;\n    const valueEl = document.querySelector('#value');\n\n    function render() {\n      valueEl.textContent = count;\n      valueEl.classList.toggle('negative', count < 0);\n    }\n\n    document.querySelector('#minus').addEventListener('click', () => {\n      count--;\n      render();\n    });\n    document.querySelector('#plus').addEventListener('click', () => {\n      count++;\n      render();\n    });\n    document.querySelector('#reset').addEventListener('click', () => {\n      count = 0;\n      render();\n    });\n\n    const nameInput = document.querySelector('#name');\n    const greeting = document.querySelector('#greeting');\n    nameInput.addEventListener('input', () => {\n      const name = nameInput.value.trim();\n      greeting.textContent = name ? `Привет, ${name}!` : '';\n    });\n\n    render();\n  </script>\n</body>\n</html>",
        "method": "Каждой кнопке — свой обработчик click, все они меняют одну переменную count и вызывают общую функцию render, которая обновляет текст и класс. toggle с вторым аргументом включает класс, только когда условие истинно. Для поля используем событие input — оно срабатывает на каждый символ."
      },
      {
        "q": "Порядок всплытия. Первая строка — цепочка элементов от корня до цели через « > », например «body > div#card > p > button#ok» (последний — e.target). Вторая — элементы, на которых висят обработчики click, через пробел (в любом порядке). Третья — элемент, обработчик которого вызывает stopPropagation, или «нет». Выведите в порядке срабатывания строки «<currentTarget> (target: <target>)» для щелчка по цели.",
        "lang": "javascript",
        "solution": "const chain = prompt().split(' > ');\nconst withHandlers = prompt().split(' ');\nconst stopAt = prompt();\nconst target = chain[chain.length - 1];\nconst path = [...chain].reverse();\nfor (const el of path) {\n  if (!withHandlers.includes(el)) continue;\n  console.log(`${el} (target: ${target})`);\n  if (el === stopAt) break;\n}",
        "method": "Событие всплывает от цели к корню, поэтому идём по цепочке в обратном порядке (reverse копии). Срабатывают только элементы с обработчиками; e.target у всех один — последний элемент цепочки. stopPropagation прерывает путь сразу после текущего обработчика — это break.",
        "tests": [
          {
            "input": "body > div#card > p > button#ok\nbody button#ok div#card\nнет",
            "expected": "button#ok (target: button#ok)\ndiv#card (target: button#ok)\nbody (target: button#ok)"
          },
          {
            "input": "body > ul#list > li.item > span\nspan ul#list body\nul#list",
            "expected": "span (target: span)\nul#list (target: span)"
          },
          {
            "input": "body > form > input\nform input body\ninput",
            "expected": "input (target: input)"
          }
        ]
      },
      {
        "q": "Делегирование и closest. Первая строка — цепочка элементов от корня до e.target через « > », каждый элемент записан как «тег», «тег#id» или «тег.класс1.класс2», например «ul#todos > li.todo.done > button.delete > span». Вторая строка — селектор одного вида: «тег», «#id» или «.класс». Реализуйте closest: начиная с самого target и поднимаясь к корню, найдите первый элемент, подходящий под селектор. Выведите его запись и глубину (индекс в цепочке, корень = 0) в формате «<элемент> на уровне N» или «null».",
        "lang": "javascript",
        "solution": "function parse(token) {\n  const [head, ...classes] = token.split('.');\n  const [tag, id = ''] = head.split('#');\n  return { tag, id, classes };\n}\nfunction matches(el, selector) {\n  if (selector.startsWith('#')) return el.id === selector.slice(1);\n  if (selector.startsWith('.')) return el.classes.includes(selector.slice(1));\n  return el.tag === selector;\n}\nconst chain = prompt().split(' > ');\nconst selector = prompt();\nlet result = 'null';\nfor (let i = chain.length - 1; i >= 0; i--) {\n  if (matches(parse(chain[i]), selector)) {\n    result = `${chain[i]} на уровне ${i}`;\n    break;\n  }\n}\nconsole.log(result);",
        "method": "closest проверяет сам элемент и затем его предков снизу вверх, поэтому цикл идёт от конца цепочки к началу и останавливается на первом совпадении. Каждую запись разбираем деструктуризацией: split('.') отделяет классы, split('#') — id. Если ничего не нашли, closest возвращает null — тогда обработчик делегирования просто выходит.",
        "tests": [
          {
            "input": "ul#todos > li.todo.done > button.delete > span\n.delete",
            "expected": "button.delete на уровне 2"
          },
          {
            "input": "ul#todos > li.todo.done > button.delete > span\nli",
            "expected": "li.todo.done на уровне 1"
          },
          {
            "input": "div#app > p.text\n.delete",
            "expected": "null"
          }
        ]
      },
      {
        "q": "Debounce поиска. Поле поиска вызывает обработчик с задержкой d мс после ПОСЛЕДНЕГО события input. Первая строка — d. Вторая — события через пробел в виде «время:значение» (время в мс, по возрастанию), например «100:к 250:ко 300:кот». Таймер события срабатывает, если следующее событие пришло не раньше, чем через d мс (или следующего нет). Выведите для каждого срабатывания «поиск «значение» в момент T», где T = время события + d, а в конце «запросов: k из n».",
        "lang": "javascript",
        "solution": "const delay = Number(prompt());\nconst events = prompt().split(' ').map((item) => {\n  const [time, value] = item.split(':');\n  return { time: Number(time), value };\n});\nlet calls = 0;\nevents.forEach((ev, i) => {\n  const next = events[i + 1];\n  if (!next || next.time - ev.time >= delay) {\n    calls++;\n    console.log(`поиск «${ev.value}» в момент ${ev.time + delay}`);\n  }\n});\nconsole.log(`запросов: ${calls} из ${events.length}`);",
        "method": "В настоящем debounce каждое событие отменяет предыдущий таймер (clearTimeout) и ставит новый. Значит, таймер события i доживёт до конца, только если следующее событие придёт не раньше чем через d мс, — это и проверяем, сравнивая соседние времена. У последнего события следующего нет, поэтому оно срабатывает всегда.",
        "tests": [
          {
            "input": "300\n100:к 250:ко 300:кот 900:кото 1000:котик",
            "expected": "поиск «кот» в момент 600\nпоиск «котик» в момент 1300\nзапросов: 2 из 5"
          },
          {
            "input": "200\n0:a 500:ab 1000:abc",
            "expected": "поиск «a» в момент 200\nпоиск «ab» в момент 700\nпоиск «abc» в момент 1200\nзапросов: 3 из 3"
          },
          {
            "input": "1000\n10:j 20:ja 30:jav 40:java",
            "expected": "поиск «java» в момент 1040\nзапросов: 1 из 4"
          }
        ]
      },
      {
        "q": "Свой EventEmitter. Напишите объект emitter с методами on(type, name), off(type, name), once(type, name) и emit(type). Обработчик здесь — имя; при emit для каждого подписанного (в порядке подписки) выводится «<name> получил <type>», а подписки once после первого срабатывания удаляются. Если на emit нет подписчиков, выведите «<type>: нет обработчиков». Во входе — команды по одной на строке до конца ввода: «on click A», «once click B», «off click A», «emit click».",
        "lang": "javascript",
        "solution": "const emitter = {\n  handlers: {},\n  on(type, name, once = false) {\n    if (!this.handlers[type]) this.handlers[type] = [];\n    this.handlers[type].push({ name, once });\n  },\n  once(type, name) {\n    this.on(type, name, true);\n  },\n  off(type, name) {\n    const list = this.handlers[type] || [];\n    this.handlers[type] = list.filter((h) => h.name !== name);\n  },\n  emit(type) {\n    const list = this.handlers[type] || [];\n    if (list.length === 0) {\n      console.log(`${type}: нет обработчиков`);\n      return;\n    }\n    for (const h of list) {\n      console.log(`${h.name} получил ${type}`);\n    }\n    this.handlers[type] = list.filter((h) => !h.once);\n  },\n};\nlet line;\nwhile ((line = prompt()) !== null && line !== '') {\n  const [cmd, type, name] = line.split(' ');\n  emitter[cmd](type, name);\n}",
        "method": "Так устроен addEventListener внутри: объект-словарь «тип события → массив обработчиков». on добавляет запись, off отфильтровывает по имени (как removeEventListener ищет ту же функцию), once ставит флаг, и после emit такие записи отфильтровываются. Метод вызываем по имени команды: emitter[cmd](type, name).",
        "tests": [
          {
            "input": "on click A\nonce click B\nemit click\nemit click\noff click A\nemit click",
            "expected": "A получил click\nB получил click\nA получил click\nclick: нет обработчиков"
          },
          {
            "input": "emit submit\non submit Form\nemit submit",
            "expected": "submit: нет обработчиков\nForm получил submit"
          },
          {
            "input": "on key X\non key Y\noff key X\nonce key Z\nemit key\nemit key",
            "expected": "Y получил key\nZ получил key\nY получил key"
          }
        ]
      },
      {
        "q": "Список задач с делегированием (проверяется вручную, в браузере). Сделайте форму с полем и кнопкой «Добавить» и список ul. По submit формы (с preventDefault) новая задача добавляется в массив состояния и список перерисовывается функцией render. У каждой задачи есть кнопка «✕» (удалить), а щелчок по тексту задачи переключает её выполнение (класс done — зачёркнутый текст). Используйте ОДИН обработчик click на ul (делегирование, closest и data-id). Пустые задачи не добавляйте.",
        "lang": "html",
        "check": false,
        "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Задачи</title>\n  <style>\n    .done .text { text-decoration: line-through; color: gray; }\n    .text { cursor: pointer; }\n  </style>\n</head>\n<body>\n  <form id=\"form\">\n    <input id=\"new\" placeholder=\"Новая задача\">\n    <button type=\"submit\">Добавить</button>\n  </form>\n  <ul id=\"list\"></ul>\n\n  <script>\n    const state = { items: [], nextId: 1 };\n    const form = document.querySelector('#form');\n    const input = document.querySelector('#new');\n    const list = document.querySelector('#list');\n\n    function render() {\n      list.innerHTML = '';\n      for (const item of state.items) {\n        const li = document.createElement('li');\n        li.dataset.id = item.id;\n        li.classList.toggle('done', item.done);\n\n        const text = document.createElement('span');\n        text.className = 'text';\n        text.textContent = item.text;\n\n        const del = document.createElement('button');\n        del.className = 'delete';\n        del.textContent = '✕';\n\n        li.append(text, ' ', del);\n        list.append(li);\n      }\n    }\n\n    form.addEventListener('submit', (e) => {\n      e.preventDefault();\n      const text = input.value.trim();\n      if (!text) return;\n      state.items.push({ id: state.nextId++, text, done: false });\n      input.value = '';\n      render();\n    });\n\n    list.addEventListener('click', (e) => {\n      const li = e.target.closest('li');\n      if (!li) return;\n      const id = Number(li.dataset.id);\n      if (e.target.closest('.delete')) {\n        state.items = state.items.filter((item) => item.id !== id);\n      } else if (e.target.closest('.text')) {\n        const item = state.items.find((it) => it.id === id);\n        item.done = !item.done;\n      }\n      render();\n    });\n\n    render();\n  </script>\n</body>\n</html>",
        "method": "Состояние — массив объектов { id, text, done }. Обработчики только меняют массив и вызывают render, а render полностью перестраивает список. Благодаря делегированию один обработчик на ul работает и для задач, добавленных позже: closest('.delete') и closest('li') находят нужные элементы, а data-id связывает элемент с объектом в массиве."
      },
      {
        "q": "Модальное окно и клавиатура (проверяется вручную, в браузере). Сделайте кнопку «Открыть», по которой появляется модальное окно (класс open у затемнённого фона). Окно закрывается: кнопкой «Закрыть», щелчком по затемнённому фону (но НЕ по самому окну — сравните e.target и e.currentTarget) и клавишей Escape (keydown на document). Дополнительно: при открытом окне стрелки ← и → меняют номер «слайда» в окне (от 1 до 5 по кругу).",
        "lang": "html",
        "check": false,
        "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Модальное окно</title>\n  <style>\n    .backdrop { display: none; position: fixed; inset: 0; background: rgba(0, 0, 0, 0.5); }\n    .backdrop.open { display: flex; align-items: center; justify-content: center; }\n    .modal { background: white; padding: 24px; border-radius: 8px; min-width: 260px; }\n  </style>\n</head>\n<body>\n  <button id=\"open\">Открыть</button>\n\n  <div class=\"backdrop\" id=\"backdrop\">\n    <div class=\"modal\">\n      <h2>Слайд <span id=\"slide\">1</span> из 5</h2>\n      <p>Стрелки ← и → листают слайды, Escape закрывает окно.</p>\n      <button id=\"close\">Закрыть</button>\n    </div>\n  </div>\n\n  <script>\n    const backdrop = document.querySelector('#backdrop');\n    const slideEl = document.querySelector('#slide');\n    let slide = 1;\n\n    const open = () => backdrop.classList.add('open');\n    const close = () => backdrop.classList.remove('open');\n    const isOpen = () => backdrop.classList.contains('open');\n\n    document.querySelector('#open').addEventListener('click', open);\n    document.querySelector('#close').addEventListener('click', close);\n\n    backdrop.addEventListener('click', (e) => {\n      if (e.target === e.currentTarget) {\n        close();\n      }\n    });\n\n    document.addEventListener('keydown', (e) => {\n      if (!isOpen()) return;\n      if (e.key === 'Escape') {\n        close();\n      } else if (e.key === 'ArrowRight') {\n        slide = (slide % 5) + 1;\n      } else if (e.key === 'ArrowLeft') {\n        slide = ((slide + 3) % 5) + 1;\n      }\n      slideEl.textContent = slide;\n    });\n  </script>\n</body>\n</html>",
        "method": "Открытие и закрытие — это просто classList.add/remove('open'). Щелчок по окну всплывает до фона, поэтому в обработчике фона проверяем e.target === e.currentTarget: так закрываемся только при щелчке по самому фону. Клавиатуру слушаем на document и реагируем, только когда окно открыто; номер слайда меняем по кругу через остаток от деления."
      }
    ],
    quiz: [
      {"q":"Какой код правильно подписывает функцию handler на щелчок по кнопке btn?","o":["btn.addEventListener('click', handler())","btn.addEventListener('onclick', handler)","btn.addEventListener('click', handler)","btn.click(handler)"],"a":2,"e":"Нужно передать саму функцию (без скобок) и тип события без приставки on."},
      {"q":"Чем e.target отличается от e.currentTarget?","o":["target — элемент, где событие произошло; currentTarget — элемент, на котором сработал обработчик","Это одно и то же","currentTarget — всегда document","target есть только у событий клавиатуры"],"a":0,"e":"При всплытии target остаётся исходным элементом, а currentTarget меняется вместе с элементом, чей обработчик выполняется."},
      {"q":"Что делает e.preventDefault() в обработчике submit формы?","o":["Останавливает всплытие","Удаляет форму","Очищает поля","Отменяет действие браузера по умолчанию — отправку с перезагрузкой страницы"],"a":3,"e":"preventDefault отменяет стандартное действие; всплытие останавливает другой метод — stopPropagation."},
      {"q":"Какое событие срабатывает при каждом изменении текста в поле ввода?","o":["change","input","submit","keypress"],"a":1,"e":"input срабатывает на каждое изменение значения; change — когда изменение завершено (например, поле потеряло фокус)."},
      {"q":"Что такое всплытие события?","o":["Событие срабатывает сначала на элементе, а потом на его родителях вверх по дереву","Событие повторяется несколько раз","Событие передаётся детям элемента","Появление всплывающего окна"],"a":0,"e":"После обработчиков на целевом элементе событие поднимается к родителю, затем выше — до document и window."},
      {"q":"В чём главное преимущество делегирования событий?","o":["События срабатывают быстрее","Не нужен объект события","Один обработчик на родителе обслуживает всех детей, включая добавленных позже","Можно не использовать addEventListener"],"a":2,"e":"Благодаря всплытию обработчик на контейнере получает события от всех вложенных элементов; нужный находят через e.target.closest."},
      {"q":"Почему не сработает btn.removeEventListener('click', () => go())?","o":["removeEventListener не существует","Нужно передать ту же самую функцию, а это новая стрелка","Нельзя удалять обработчики click","Нужен третий аргумент true"],"a":1,"e":"Каждая стрелочная функция — новый объект. Сохраните обработчик в переменную и передайте её в оба метода."},
      {"q":"Что делает опция { once: true } в addEventListener?","o":["Запрещает всплытие","Вызывает обработчик сразу","Обработчик срабатывает один раз и автоматически удаляется","Отменяет действие по умолчанию"],"a":2,"e":"С once: true браузер сам снимает обработчик после первого вызова."},
      {"q":"Как в обработчике keydown проверить, что нажат Escape?","o":["e.key === 'Escape'","e.type === 'Escape'","e.target === 'Escape'","e.escape === true"],"a":0,"e":"Свойство key содержит название нажатой клавиши: 'Escape', 'Enter', 'ArrowUp', 'a'..."},
      {"q":"Для чего применяют debounce к событию input в поле поиска?","o":["Чтобы событие всплывало быстрее","Чтобы запустить поиск только после паузы в наборе, а не на каждый символ","Чтобы отменить ввод","Чтобы обработчик сработал один раз за всё время"],"a":1,"e":"debounce откладывает вызов и отменяет предыдущий таймер при каждом новом событии, поэтому действие выполняется, когда пользователь перестал печатать."}
    ]
  }
]);
