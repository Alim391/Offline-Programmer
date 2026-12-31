addLessons("postgresql", [
 {
  "id": "pg-3-2",
  "body": "До сих пор каждая строка результата соответствовала одной строке таблицы. Но руководителю нужны не строки, а ответы: сколько заказов за месяц, какая категория приносит больше денег, какой средний чек. Для этого строки объединяют в группы и считают по каждой группе итог.\n\n## Учебная таблица\nРезультаты в комментариях: столбцы разделены знаком `|`, отсутствие значения записано словом `NULL`.\n\n```sql\nCREATE TABLE orders (\n    id     INTEGER PRIMARY KEY,\n    region TEXT NOT NULL,\n    city   TEXT NOT NULL,\n    client TEXT NOT NULL,\n    status TEXT NOT NULL,\n    total  INTEGER\n);\nINSERT INTO orders VALUES\n    (1, 'юг',    'Алматы',  'Анна',  'оплачен', 500),\n    (2, 'юг',    'Алматы',  'Борис', 'отменён', 300),\n    (3, 'юг',    'Тараз',   'Анна',  'оплачен', 200),\n    (4, 'север', 'Астана',  'Вера',  'оплачен', 900),\n    (5, 'север', 'Астана',  'Вера',  'новый',   NULL),\n    (6, 'север', 'Костанай','Глеб',  'оплачен', 400);\n```\n\n## Агрегатные функции: COUNT, SUM, AVG\n**Агрегатная функция** получает много строк и возвращает одно значение:\n\n```sql\nSELECT count(*), sum(total), min(total), max(total), round(avg(total), 2) FROM orders;\n-- 6 | 2300 | 200 | 900 | 460.00\n```\n\n- `count` — количество, `sum` — сумма;\n- `min` и `max` — наименьшее и наибольшее, работают и с текстом, и с датами;\n- `avg` — среднее. Для целых чисел результат имеет тип `NUMERIC` с длинной дробной частью, поэтому его округляют через `round`.\n\n`WHERE` отбирает строки **до** подсчёта: `SELECT sum(total) FROM orders WHERE status = 'оплачен'` сложит только оплаченные.\n\n### Агрегаты и NULL\nВсе агрегаты, кроме `count(*)`, **пропускают NULL**. Среднее выше равно 2300 / 5 = 460, а не 2300 / 6. Три вида `count` считают разное:\n\n```sql\nSELECT count(*), count(total), count(DISTINCT client) FROM orders;\n-- 6 | 5 | 4\n```\n\n- `count(*)` — все строки;\n- `count(total)` — строки, где `total` не NULL;\n- `count(DISTINCT client)` — сколько **разных** клиентов.\n\nЕсли подходящих строк нет, `count` вернёт 0, а `sum`, `avg`, `min`, `max` — NULL. Чтобы в отчёте был ноль, пишут `COALESCE`:\n\n```sql\nSELECT count(*), sum(total), COALESCE(sum(total), 0) FROM orders WHERE region = 'запад';\n-- 0 | NULL | 0\n```\n\n## GROUP BY — итог по каждой группе\n`GROUP BY` раскладывает строки по группам с одинаковым значением, и агрегат считается отдельно для каждой:\n\n```sql\nSELECT region, count(*) AS cnt, sum(total) AS revenue\nFROM orders\nGROUP BY region\nORDER BY revenue DESC;\n-- север | 3 | 1300\n-- юг | 3 | 1000\n```\n\nПолучилось по одной строке на группу. Отсюда **главное правило**: в `SELECT` могут стоять только столбцы из `GROUP BY` и агрегаты. Остальные столбцы внутри группы разные, и база не знает, какое значение показать:\n\n```sql\nSELECT region, client, count(*) FROM orders GROUP BY region;\n-- ERROR:  column \"orders.client\" must appear in the GROUP BY clause or be used in an aggregate function\n```\n\nИсправить можно двумя способами: добавить столбец в `GROUP BY` (групп станет больше) или завернуть в агрегат, например `min(client)`.\n\n> Есть удобное исключение: если группируете по первичному ключу таблицы, остальные её столбцы можно выводить свободно. Ключ однозначно определяет строку.\n\nГруппировать можно по нескольким столбцам, тогда группа — это их сочетание. И по выражению, например по месяцу или по ценовому диапазону:\n\n```sql\nSELECT region, city, count(*) FROM orders GROUP BY region, city ORDER BY region, city;\n-- север | Астана | 2\n-- север | Костанай | 1\n-- юг | Алматы | 2\n-- юг | Тараз | 1\nSELECT CASE WHEN total >= 400 THEN 'крупный' ELSE 'мелкий' END AS size, count(*)\nFROM orders WHERE total IS NOT NULL\nGROUP BY size ORDER BY size;\n-- крупный | 3\n-- мелкий | 2\n```\n\nВ `GROUP BY` PostgreSQL разрешает писать псевдоним из `SELECT`. Для отчёта по месяцам группируют по `date_trunc('month', created_at)`. Все NULL попадают в одну общую группу.\n\n## HAVING — отбор групп\n`WHERE` работает до группировки и про итоги ничего не знает. Условие на итог пишут в `HAVING`:\n\n```sql\nSELECT sum(total) FROM orders WHERE sum(total) > 1000 GROUP BY region;\n-- ERROR:  aggregate functions are not allowed in WHERE\nSELECT client, count(*) AS cnt, sum(total) AS spent\nFROM orders\nWHERE status = 'оплачен'\nGROUP BY client\nHAVING sum(total) >= 500\nORDER BY client;\n-- Анна | 2 | 700\n-- Вера | 1 | 900\n```\n\nПорядок выполнения: `FROM` — `WHERE` — `GROUP BY` — `HAVING` — `SELECT` — `ORDER BY` — `LIMIT`. В `HAVING` псевдонимы из `SELECT` не видны, поэтому сумму повторяют.\n\nУсловие на обычный столбец ставьте в `WHERE`: лишние строки отсеются раньше и запрос будет быстрее.\n\n## FILTER — условие для одного агрегата\nНужны рядом и общее число заказов, и число оплаченных, и сумма отменённых. Один `WHERE` тут не поможет: он отсеет строки сразу для всех. `FILTER` задаёт условие **отдельному** агрегату:\n\n```sql\nSELECT region,\n       count(*) AS all_orders,\n       count(*) FILTER (WHERE status = 'оплачен') AS paid,\n       COALESCE(sum(total) FILTER (WHERE status = 'отменён'), 0) AS lost\nFROM orders\nGROUP BY region ORDER BY region;\n-- север | 3 | 2 | 0\n-- юг | 3 | 2 | 300\n```\n\nТак строки превращаются в столбцы отчёта. В базах без `FILTER` пишут длиннее: `sum(CASE WHEN status = 'оплачен' THEN 1 ELSE 0 END)`.\n\nДоля оплаченных: `round(100.0 * count(*) FILTER (WHERE status = 'оплачен') / count(*), 1)`. Число `100.0` с точкой делает деление дробным.\n\n## string_agg и array_agg — собрать значения группы\nИногда нужен не итог, а сам список. `string_agg` склеивает строки через разделитель, `array_agg` собирает значения в массив. Порядок задают **внутри** скобок:\n\n```sql\nSELECT region, string_agg(DISTINCT city, ', ' ORDER BY city) AS cities\nFROM orders GROUP BY region ORDER BY region;\n-- север | Астана, Костанай\n-- юг | Алматы, Тараз\nSELECT client, array_agg(id ORDER BY id DESC) AS ids\nFROM orders GROUP BY client ORDER BY client;\n-- Анна | {3,1}\n-- Борис | {2}\n-- Вера | {5,4}\n-- Глеб | {6}\n```\n\nБез `ORDER BY` внутри скобок порядок элементов не определён, а `ORDER BY` в конце запроса сортирует только готовые строки. `string_agg` принимает текст, поэтому число приводят: `string_agg(id::TEXT, ',')`. NULL `string_agg` пропускает, а `array_agg` сохраняет как элемент массива.\n\nС `DISTINCT` внутри агрегата сортировать можно только по самому собираемому значению.\n\n### Другие полезные агрегаты\n- `bool_and(условие)` — истина, если условие верно для **всех** строк группы, `bool_or` — хотя бы для одной;\n- `percentile_cont(0.5) WITHIN GROUP (ORDER BY total)` — **медиана**, значение посередине. В отличие от среднего, её не искажают редкие огромные значения;\n- `mode() WITHIN GROUP (ORDER BY city)` — самое частое значение.\n\n```sql\nSELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY total) AS median, bool_and(total > 100) FROM orders;\n-- 400 | t\n```\n\n## ROLLUP и GROUPING SETS — итоги разных уровней\nВ отчётах под строками городов обычно стоит «Итого по региону», а в самом низу — «Всего». Можно написать три запроса и объединить их, но `ROLLUP` делает это одним проходом:\n\n```sql\nSELECT region, city, sum(total) AS revenue\nFROM orders\nGROUP BY ROLLUP (region, city)\nORDER BY region NULLS LAST, city NULLS LAST;\n-- север | Астана | 900\n-- север | Костанай | 400\n-- север | NULL | 1300\n-- юг | Алматы | 800\n-- юг | Тараз | 200\n-- юг | NULL | 1000\n-- NULL | NULL | 2300\n```\n\n`ROLLUP (a, b)` считает группы по `(a, b)`, потом по `(a)`, потом общую. Столбцы «сворачиваются» справа налево, поэтому порядок важен: от крупного к мелкому. NULL здесь означает «все значения».\n\nЧтобы отличить итог от настоящего NULL в данных, есть функция `grouping(столбец)`: она возвращает 1, если столбец в этой строке свёрнут:\n\n```sql\nSELECT CASE WHEN grouping(region) = 1 THEN 'ВСЕГО' ELSE region END AS region,\n       sum(total) AS revenue\nFROM orders\nGROUP BY ROLLUP (region)\nORDER BY grouping(region), region;\n-- север | 1300\n-- юг | 1000\n-- ВСЕГО | 2300\n```\n\n`GROUPING SETS` перечисляет нужные группировки явно, каждая в своих скобках. Пустые скобки — общий итог:\n\n```sql\nSELECT region, status, count(*)\nFROM orders\nGROUP BY GROUPING SETS ((region), (status), ())\nORDER BY region NULLS LAST, status NULLS LAST;\n-- север | NULL | 3\n-- юг | NULL | 3\n-- NULL | новый | 1\n-- NULL | оплачен | 4\n-- NULL | отменён | 1\n-- NULL | NULL | 6\n```\n\nЕсть и `CUBE (a, b)` — все возможные сочетания: `(a, b)`, `(a)`, `(b)`, `()`. Число группировок растёт как 2 в степени n, поэтому много столбцов в `CUBE` не ставят.\n\n## Типичные ошибки\n- Условие на агрегат в `WHERE` вместо `HAVING`.\n- `count(столбец)` там, где нужны все строки: NULL не посчитаются.\n- Среднее из средних. Среднее по стране не равно среднему от средних по городам, если в городах разное число заказов. Считайте по исходным строкам.\n- Ноль вместо отсутствия строки: группа без единой строки в результат **не попадёт**. Чтобы увидеть клиента с нулём заказов, нужен `LEFT JOIN`, о нём в следующем уроке.\n\n## Итоги\n- Агрегат превращает много строк в одно значение; NULL пропускают все, кроме `count(*)`.\n- `GROUP BY` даёт одну строку на группу; в `SELECT` — только столбцы группировки и агрегаты.\n- `WHERE` фильтрует строки до группировки, `HAVING` — готовые группы.\n- `FILTER (WHERE ...)` задаёт условие отдельному агрегату.\n- `string_agg` и `array_agg` собирают значения, порядок пишут внутри скобок.\n- `ROLLUP` добавляет промежуточные и общий итоги, `GROUPING SETS` — любые выбранные.",
  "tasks": [
   {
    "q": "Посчитайте общую статистику продаж: количество всех чеков, сумму, самый маленький и самый большой чек. Если чеков нет, вместо суммы должен быть 0 (минимум и максимум остаются NULL).\n\nТаблицы:\nreceipts — чеки. Столбцы:\n- id — целое число, первичный ключ;\n- total — целое число, сумма чека (всегда указана).\n\nВыходные данные:\nОдна строка из четырёх столбцов: количество, сумма, минимум, максимум.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT count(*), COALESCE(sum(total), 0), min(total), max(total)\nFROM receipts;",
    "method": "Без GROUP BY вся таблица — одна группа, поэтому строка результата будет даже для пустой таблицы. count при этом вернёт 0, а остальные агрегаты — NULL, для суммы его заменяет COALESCE.",
    "tests": [
     {
      "setup": "CREATE TABLE receipts (id INTEGER PRIMARY KEY, total INTEGER NOT NULL);\nINSERT INTO receipts VALUES (1, 300), (2, 1200), (3, 50);",
      "expected": "3|1550|50|1200"
     },
     {
      "setup": "CREATE TABLE receipts (id INTEGER PRIMARY KEY, total INTEGER NOT NULL);",
      "expected": "0|0|NULL|NULL"
     },
     {
      "setup": "CREATE TABLE receipts (id INTEGER PRIMARY KEY, total INTEGER NOT NULL);\nINSERT INTO receipts VALUES (7, 990);",
      "expected": "1|990|990|990"
     }
    ]
   },
   {
    "q": "Посчитайте для каждой категории, сколько в ней видов товаров и сколько всего штук лежит на складе.\n\nТаблицы:\nproducts — товары. Столбцы:\n- id — целое число, первичный ключ;\n- title — текст, название;\n- category — текст, категория;\n- qty — целое число, количество штук.\n\nВыходные данные:\nСтолбцы: category, количество товаров, сумма qty. Сортировка по category по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT category, count(*) AS items, sum(qty) AS pieces\nFROM products\nGROUP BY category\nORDER BY category;",
    "method": "GROUP BY собирает строки с одинаковой категорией. count(*) считает строки, то есть виды товаров, а sum(qty) складывает штуки. Это разные числа, их часто путают.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, category TEXT, qty INTEGER);\nINSERT INTO products VALUES (1, 'Чайник', 'кухня', 5), (2, 'Лампа', 'свет', 7), (3, 'Нож', 'кухня', 20);",
      "expected": "кухня|2|25\nсвет|1|7"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, category TEXT, qty INTEGER);\nINSERT INTO products VALUES (1, 'Мяч', 'спорт', 0), (2, 'Обруч', 'спорт', 0);",
      "expected": "спорт|2|0"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, category TEXT, qty INTEGER);\nINSERT INTO products VALUES (1, 'Роман', 'книги', 3), (2, 'Атлас', 'карты', 1), (3, 'Сказки', 'книги', 4), (4, 'Плед', 'дом', 2);",
      "expected": "дом|1|2\nкарты|1|1\nкниги|2|7"
     }
    ]
   },
   {
    "q": "Отдел лояльности ищет постоянных клиентов: тех, у кого не меньше двух оплаченных заказов. Неоплаченные заказы не учитываются.\n\nТаблицы:\norders — заказы. Столбцы:\n- id — целое число, первичный ключ;\n- client — текст, имя клиента;\n- status — текст, статус («оплачен», «новый» или «отменён»);\n- total — целое число, сумма.\n\nВыходные данные:\nСтолбцы: client, количество оплаченных заказов, сумма оплаченных заказов. Сортировка по сумме по убыванию, при равенстве — по client по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT client, count(*) AS cnt, sum(total) AS spent\nFROM orders\nWHERE status = 'оплачен'\nGROUP BY client\nHAVING count(*) >= 2\nORDER BY spent DESC, client;",
    "method": "Условие на строку (статус) стоит в WHERE и работает до группировки. Условие на группу (сколько заказов) стоит в HAVING и работает после. Переставить их местами нельзя.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, client TEXT, status TEXT, total INTEGER);\nINSERT INTO orders VALUES (1, 'Анна', 'оплачен', 100), (2, 'Анна', 'оплачен', 200), (3, 'Борис', 'оплачен', 900), (4, 'Борис', 'новый', 100), (5, 'Вера', 'оплачен', 400), (6, 'Вера', 'оплачен', 5);",
      "expected": "Вера|2|405\nАнна|2|300"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, client TEXT, status TEXT, total INTEGER);\nINSERT INTO orders VALUES (1, 'Глеб', 'оплачен', 50), (2, 'Глеб', 'оплачен', 50), (3, 'Глеб', 'отменён', 500);",
      "expected": "Глеб|2|100"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, client TEXT, status TEXT, total INTEGER);\nINSERT INTO orders VALUES (1, 'Зоя', 'оплачен', 10), (2, 'Зоя', 'оплачен', 20), (3, 'Дана', 'оплачен', 15), (4, 'Дана', 'оплачен', 14), (5, 'Дана', 'оплачен', 1);",
      "expected": "Дана|3|30\nЗоя|2|30"
     }
    ]
   },
   {
    "q": "Проверьте качество анкет по городам: сколько всего анкет, в скольких указан телефон и сколько разных профессий назвали жители.\n\nТаблицы:\nforms — анкеты. Столбцы:\n- id — целое число, первичный ключ;\n- city — текст, город;\n- phone — текст или NULL;\n- job — текст, профессия, или NULL.\n\nВыходные данные:\nСтолбцы: city, количество анкет, количество анкет с телефоном, количество разных профессий (NULL не считается). Сортировка по city по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT city, count(*), count(phone), count(DISTINCT job)\nFROM forms\nGROUP BY city\nORDER BY city;",
    "method": "Три вида count: count(*) считает строки, count(phone) — строки, где телефон не NULL, count(DISTINCT job) — разные значения, тоже без NULL.",
    "tests": [
     {
      "setup": "CREATE TABLE forms (id INTEGER PRIMARY KEY, city TEXT, phone TEXT, job TEXT);\nINSERT INTO forms VALUES (1, 'Актау', '701', 'повар'), (2, 'Актау', NULL, 'повар'), (3, 'Семей', '702', NULL);",
      "expected": "Актау|2|1|1\nСемей|1|1|0"
     },
     {
      "setup": "CREATE TABLE forms (id INTEGER PRIMARY KEY, city TEXT, phone TEXT, job TEXT);\nINSERT INTO forms VALUES (1, 'Орал', NULL, NULL);",
      "expected": "Орал|1|0|0"
     },
     {
      "setup": "CREATE TABLE forms (id INTEGER PRIMARY KEY, city TEXT, phone TEXT, job TEXT);\nINSERT INTO forms VALUES (1, 'Тараз', '1', 'врач'), (2, 'Тараз', '2', 'учитель'), (3, 'Тараз', '3', 'врач'), (4, 'Тараз', NULL, 'юрист');",
      "expected": "Тараз|4|3|3"
     }
    ]
   },
   {
    "q": "Сделайте отчёт по курсам: сколько студентов записано, сколько сдали (оценка 60 и больше) и сколько не сдали (оценка меньше 60). Студенты без оценки (NULL) входят только в первое число. Используйте FILTER.\n\nТаблицы:\nresults — результаты. Столбцы:\n- id — целое число, первичный ключ;\n- course — текст, курс;\n- score — целое число от 0 до 100 или NULL.\n\nВыходные данные:\nСтолбцы: course, записано, сдали, не сдали. Сортировка по course по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT course,\n       count(*) AS enrolled,\n       count(*) FILTER (WHERE score >= 60) AS passed,\n       count(*) FILTER (WHERE score < 60) AS failed\nFROM results\nGROUP BY course\nORDER BY course;",
    "method": "FILTER ограничивает строки только для своего агрегата, поэтому в одной строке отчёта помещаются три разных подсчёта. Студенты без оценки не проходят ни одно из двух условий: сравнение с NULL неизвестно.",
    "tests": [
     {
      "setup": "CREATE TABLE results (id INTEGER PRIMARY KEY, course TEXT, score INTEGER);\nINSERT INTO results VALUES (1, 'SQL', 60), (2, 'SQL', 59), (3, 'SQL', NULL), (4, 'Git', 100);",
      "expected": "Git|1|1|0\nSQL|3|1|1"
     },
     {
      "setup": "CREATE TABLE results (id INTEGER PRIMARY KEY, course TEXT, score INTEGER);\nINSERT INTO results VALUES (1, 'HTML', NULL), (2, 'HTML', NULL);",
      "expected": "HTML|2|0|0"
     },
     {
      "setup": "CREATE TABLE results (id INTEGER PRIMARY KEY, course TEXT, score INTEGER);\nINSERT INTO results VALUES (1, 'CSS', 0), (2, 'CSS', 61), (3, 'CSS', 75), (4, 'API', 10);",
      "expected": "API|1|0|1\nCSS|3|2|1"
     }
    ]
   },
   {
    "q": "Для объявления нужны составы команд: одна строка на команду, имена участников через запятую и пробел по алфавиту.\n\nТаблицы:\nmembers — участники. Столбцы:\n- id — целое число, первичный ключ;\n- team — текст, название команды;\n- name — текст, имя (в команде не повторяется).\n\nВыходные данные:\nСтолбцы: team и список имён. Сортировка по team по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT team, string_agg(name, ', ' ORDER BY name) AS members\nFROM members\nGROUP BY team\nORDER BY team;",
    "method": "Разделитель — второй аргумент string_agg. ORDER BY внутри скобок упорядочивает имена в списке, а ORDER BY в конце — сами команды. Это две независимые сортировки.",
    "tests": [
     {
      "setup": "CREATE TABLE members (id INTEGER PRIMARY KEY, team TEXT, name TEXT);\nINSERT INTO members VALUES (1, 'Барс', 'Жан'), (2, 'Акула', 'Вера'), (3, 'Барс', 'Анна'), (4, 'Барс', 'Глеб');",
      "expected": "Акула|Вера\nБарс|Анна, Глеб, Жан"
     },
     {
      "setup": "CREATE TABLE members (id INTEGER PRIMARY KEY, team TEXT, name TEXT);\nINSERT INTO members VALUES (1, 'Сокол', 'Юля'), (2, 'Сокол', 'Аида');",
      "expected": "Сокол|Аида, Юля"
     },
     {
      "setup": "CREATE TABLE members (id INTEGER PRIMARY KEY, team TEXT, name TEXT);\nINSERT INTO members VALUES (1, 'В', 'Г'), (2, 'Б', 'Д'), (3, 'А', 'Е');",
      "expected": "А|Е\nБ|Д\nВ|Г"
     }
    ]
   },
   {
    "q": "Программе удобнее получить номера заказов клиента не строкой, а массивом PostgreSQL.\n\nЧто нужно написать:\nЗапрос к таблице orders (id INTEGER, client_id INTEGER), который:\n- группирует заказы по client_id;\n- выводит client_id и массив номеров заказов id под именем order_ids, номера в массиве идут по возрастанию;\n- оставляет только клиентов, у которых больше 3 заказов;\n- сортирует строки по client_id.",
    "lang": "text",
    "starter": "",
    "solution": "SELECT client_id, array_agg(id ORDER BY id) AS order_ids\nFROM orders\nGROUP BY client_id\nHAVING count(*) > 3\nORDER BY client_id;",
    "method": "array_agg собирает значения группы в массив, порядок элементов задаёт ORDER BY внутри скобок. Условие на количество заказов — это условие на группу, поэтому HAVING.",
    "tests": [
     {
      "check": "has(/select\\s+(orders\\.)?client_id\\s*,\\s*array_agg\\s*\\(\\s*(orders\\.)?id\\s+order\\s+by\\s+(orders\\.)?id(\\s+asc)?\\s*\\)\\s+(as\\s+)?\"?order_ids\"?\\s+from\\s+(public\\.)?orders\\b/i)",
      "label": "Массив номеров по возрастанию под именем order_ids"
     },
     {
      "check": "has(/group\\s+by\\s+((orders\\.)?client_id|1)\\s+having\\s+count\\s*\\(\\s*(\\*|1|(orders\\.)?id)\\s*\\)\\s*(>\\s*3|>=\\s*4)(?!\\d)/i)",
      "label": "Группировка и условие на группу"
     },
     {
      "check": "has(/having[\\s\\S]*order\\s+by\\s+((orders\\.)?client_id|1)(\\s+asc)?\\s*;?\\s*$/i)",
      "label": "Сортировка по client_id"
     }
    ]
   },
   {
    "q": "Нужен отчёт продаж, где после городов каждого региона стоит итог по региону, а в конце — общий итог.\n\nЧто нужно написать:\nОдин запрос PostgreSQL к таблице sales (region TEXT, city TEXT, amount INTEGER), который:\n- выводит region, city и сумму amount;\n- группирует с помощью ROLLUP так, чтобы получились итоги по городам, по регионам и общий;\n- сортирует по region, затем по city, итоговые строки (NULL) — после обычных. Положение NULL укажите явно у обоих столбцов.",
    "lang": "text",
    "starter": "",
    "solution": "SELECT region, city, sum(amount) AS total\nFROM sales\nGROUP BY ROLLUP (region, city)\nORDER BY region NULLS LAST, city NULLS LAST;",
    "method": "ROLLUP сворачивает столбцы справа налево, поэтому крупное деление пишут первым: сначала region, потом city. При обратном порядке получились бы итоги по городам без регионов.",
    "tests": [
     {
      "check": "has(/select\\s+region\\s*,\\s*city\\s*,\\s*sum\\s*\\(\\s*amount\\s*\\)[\\s\\S]*?from\\s+(public\\.)?sales\\b/i)",
      "label": "Выводятся region, city и сумма"
     },
     {
      "check": "has(/group\\s+by\\s+(rollup\\s*\\(\\s*region\\s*,\\s*city\\s*\\)|grouping\\s+sets\\s*\\(\\s*\\(\\s*region\\s*,\\s*city\\s*\\)\\s*,\\s*\\(?\\s*region\\s*\\)?\\s*,\\s*\\(\\s*\\)\\s*\\))/i)",
      "label": "ROLLUP от региона к городу"
     },
     {
      "check": "has(/order\\s+by\\s+(region|1)(\\s+asc)?\\s+nulls\\s+last\\s*,\\s*(city|2)(\\s+asc)?\\s+nulls\\s+last\\s*;?\\s*$/i)",
      "label": "Сортировка с NULLS LAST у обоих столбцов"
     }
    ]
   },
   {
    "q": "Разделите покупателей на три группы по возрасту: «до 18» (младше 18 лет), «18-39» и «40+» (40 лет и старше). Посчитайте, сколько покупателей в каждой группе и сколько всего они потратили. Группа, в которой никого нет, в отчёт не попадает.\n\nТаблицы:\ncustomers — покупатели. Столбцы:\n- id — целое число, первичный ключ;\n- age — целое число, возраст (всегда указан);\n- spent — целое число, потрачено.\n\nВыходные данные:\nСтолбцы: название группы, количество покупателей, сумма spent. Сортировка от младшей группы к старшей.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT CASE\n           WHEN age < 18 THEN 'до 18'\n           WHEN age < 40 THEN '18-39'\n           ELSE '40+'\n       END AS age_group,\n       count(*) AS people,\n       sum(spent) AS spent_total\nFROM customers\nGROUP BY age_group\nORDER BY min(age);",
    "method": "Группировать можно по результату CASE. Сортировка по названию группы дала бы неверный порядок: цифры идут раньше букв, и «до 18» оказалось бы последним. Поэтому сортируем по наименьшему возрасту внутри группы: в ORDER BY агрегаты разрешены.",
    "tests": [
     {
      "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, age INTEGER, spent INTEGER);\nINSERT INTO customers VALUES (1, 17, 100), (2, 18, 200), (3, 39, 300), (4, 40, 400);",
      "expected": "до 18|1|100\n18-39|2|500\n40+|1|400"
     },
     {
      "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, age INTEGER, spent INTEGER);\nINSERT INTO customers VALUES (1, 65, 10), (2, 41, 0), (3, 7, 5);",
      "expected": "до 18|1|5\n40+|2|10"
     },
     {
      "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, age INTEGER, spent INTEGER);\nINSERT INTO customers VALUES (1, 25, 1000);",
      "expected": "18-39|1|1000"
     }
    ]
   },
   {
    "q": "Смоделируйте агрегаты PostgreSQL для одного столбца. Агрегаты пропускают NULL, а если подходящих значений нет, sum, avg и медиана равны NULL. Медиана — это среднее по порядку значение отсортированного списка, а при чётном количестве — полусумма двух средних.\n\nВходные данные:\nОдна строка — значения столбца через пробел (от 1 до 1000 штук): целые числа от -10000 до 10000 или слово NULL.\n\nВыходные данные:\nПять строк в формате «имя=значение»: count(*), count(x), sum(x), avg(x), median(x), в таком порядке. avg и median выводятся ровно с двумя знаками после точки, отсутствующее значение — словом NULL.",
    "lang": "python",
    "starter": "",
    "solution": "items = input().split()\nvalues = sorted(int(v) for v in items if v != \"NULL\")\nn = len(values)\nprint(f\"count(*)={len(items)}\")\nprint(f\"count(x)={n}\")\nif n == 0:\n    print(\"sum(x)=NULL\")\n    print(\"avg(x)=NULL\")\n    print(\"median(x)=NULL\")\nelse:\n    if n % 2 == 1:\n        median = values[n // 2]\n    else:\n        median = (values[n // 2 - 1] + values[n // 2]) / 2\n    print(f\"sum(x)={sum(values)}\")\n    print(f\"avg(x)={sum(values) / n:.2f}\")\n    print(f\"median(x)={median:.2f}\")",
    "method": "Считаем NULL только в count(*), для остального оставляем настоящие числа. Делим на количество чисел, а не всех строк: так поступает и avg. В PostgreSQL медиану даёт percentile_cont(0.5) WITHIN GROUP (ORDER BY x).",
    "tests": [
     {
      "input": "10 NULL 20 1000",
      "expected": "count(*)=4\ncount(x)=3\nsum(x)=1030\navg(x)=343.33\nmedian(x)=20.00"
     },
     {
      "input": "NULL NULL",
      "expected": "count(*)=2\ncount(x)=0\nsum(x)=NULL\navg(x)=NULL\nmedian(x)=NULL"
     },
     {
      "input": "4 1 3 -5",
      "expected": "count(*)=4\ncount(x)=4\nsum(x)=3\navg(x)=0.75\nmedian(x)=2.00"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "В столбце 10 строк, в трёх из них NULL. Что вернут count(*) и count(столбец)?",
    "o": [
     "10 и 10",
     "7 и 7",
     "10 и 7",
     "7 и 3"
    ],
    "a": 2,
    "e": "count(*) считает строки, а count(столбец) — только значения, не равные NULL."
   },
   {
    "q": "Что вернёт sum(total), если под условие WHERE не подошла ни одна строка?",
    "o": [
     "NULL",
     "0",
     "Ошибку",
     "Пустой результат без строк"
    ],
    "a": 0,
    "e": "Без GROUP BY строка результата есть всегда, но суммировать нечего. Ноль даёт COALESCE(sum(total), 0)."
   },
   {
    "q": "Почему запрос SELECT city, name, count(*) FROM users GROUP BY city завершится ошибкой?",
    "o": [
     "count(*) нельзя использовать вместе с двумя столбцами",
     "В одной группе много разных name, и выбрать одно нельзя",
     "GROUP BY нужно писать до слова FROM, а не после",
     "Для группировки по тексту нужен индекс на столбце"
    ],
    "a": 1,
    "e": "Столбец должен быть либо в GROUP BY, либо внутри агрегата."
   },
   {
    "q": "Где пишут условие «сумма заказов клиента больше 1000»?",
    "o": [
     "WHERE sum(total) > 1000",
     "FILTER (WHERE total > 1000)",
     "HAVING sum(total) > 1000",
     "GROUP BY sum(total) > 1000"
    ],
    "a": 2,
    "e": "Сумма известна только после группировки, а WHERE работает до неё."
   },
   {
    "q": "Что делает count(*) FILTER (WHERE status = 'оплачен')?",
    "o": [
     "Убирает неоплаченные строки из всего запроса",
     "Убирает группы, где нет ни одной оплаты",
     "Считает оплаченные, не затрагивая другие агрегаты",
     "Сортирует оплаченные строки раньше остальных"
    ],
    "a": 2,
    "e": "Условие относится только к этому агрегату. Из всего запроса строки убирает WHERE."
   },
   {
    "q": "Как получить имена по алфавиту внутри строки, собранной string_agg?",
    "o": [
     "string_agg(name, ', ') ORDER BY name",
     "string_agg(ORDER BY name, ', ')",
     "string_agg(name, ', ' ORDER BY name)",
     "string_agg(sort(name), ', ')"
    ],
    "a": 2,
    "e": "ORDER BY пишут внутри скобок после разделителя. Сортировка в конце запроса упорядочивает уже готовые строки."
   },
   {
    "q": "Какие группировки создаёт ROLLUP (region, city)?",
    "o": [
     "(region, city), (region), (city) и общий итог",
     "(region, city), (region) и общий итог",
     "(region) и (city) без общего итога",
     "Только (region, city) и общий итог"
    ],
    "a": 1,
    "e": "ROLLUP сворачивает столбцы справа налево. Все сочетания, включая (city), даёт CUBE."
   },
   {
    "q": "Зачем нужна функция grouping(region) в запросе с ROLLUP?",
    "o": [
     "Чтобы задать порядок групп в результате",
     "Чтобы отличить строку итога от настоящего NULL",
     "Чтобы посчитать количество строк в группе",
     "Чтобы объединить регионы с похожими названиями"
    ],
    "a": 1,
    "e": "Она возвращает 1, если столбец свёрнут в итог, и 0 в обычной строке."
   },
   {
    "q": "Почему среднее по стране не равно среднему от средних по городам?",
    "o": [
     "avg округляет каждый промежуточный результат",
     "avg учитывает NULL только в подзапросах",
     "Порядок сложения городов меняет сумму",
     "В городах разное количество строк"
    ],
    "a": 3,
    "e": "Город с одним заказом получил бы такой же вес, как город с тысячей. Среднее считают по исходным строкам."
   },
   {
    "q": "Какой агрегат устойчивее всего к одному огромному ошибочному значению?",
    "o": [
     "Среднее: avg",
     "Медиана: percentile_cont(0.5)",
     "Сумма: sum",
     "Наибольшее: max"
    ],
    "a": 1,
    "e": "Медиана — значение посередине упорядоченного списка, один выброс её почти не меняет."
   }
  ]
 },
 {
  "id": "pg-3-3",
  "body": "Данные в базе разложены по таблицам: клиенты отдельно, заказы отдельно, товары отдельно. Так нет повторов, и имя клиента хранится в одном месте. Но отчёту нужно всё вместе. Собрать строки из разных таблиц помогает `JOIN` — соединение.\n\n## Учебные таблицы\nРезультаты в комментариях: столбцы разделены знаком `|`, отсутствие значения записано словом `NULL`.\n\n```sql\nCREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT NOT NULL);\nCREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT NOT NULL, price INTEGER NOT NULL);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER REFERENCES clients (id), status TEXT NOT NULL);\nCREATE TABLE order_items (\n    order_id   INTEGER REFERENCES orders (id),\n    product_id INTEGER REFERENCES products (id),\n    qty        INTEGER NOT NULL,\n    PRIMARY KEY (order_id, product_id)\n);\nINSERT INTO clients VALUES (1, 'Анна'), (2, 'Борис'), (3, 'Вера');\nINSERT INTO products VALUES (1, 'Чай', 100), (2, 'Кофе', 300), (3, 'Какао', 200);\nINSERT INTO orders VALUES (10, 1, 'оплачен'), (11, 1, 'новый'), (12, 2, 'оплачен'), (13, NULL, 'новый');\nINSERT INTO order_items VALUES (10, 1, 2), (10, 2, 1), (11, 1, 1), (12, 2, 3);\n```\n\nОбратите внимание: у Веры нет заказов, а заказ 13 оформлен без клиента. На них хорошо видна разница между видами соединений.\n\n## INNER JOIN — только пары\n`JOIN` берёт строку одной таблицы и ищет подходящие строки в другой. Условие пары пишут после `ON`:\n\n```sql\nSELECT o.id, c.name, o.status\nFROM orders AS o\nJOIN clients AS c ON c.id = o.client_id\nORDER BY o.id;\n-- 10 | Анна | оплачен\n-- 11 | Анна | новый\n-- 12 | Борис | оплачен\n```\n\n`o` и `c` — **псевдонимы таблиц**: короткие имена, чтобы не повторять длинные. Столбец `id` есть в обеих таблицах, поэтому перед ним обязательно имя таблицы, иначе будет ошибка `column reference \"id\" is ambiguous`.\n\nСлово `JOIN` без уточнений означает `INNER JOIN`: остаются только строки, у которых нашлась пара. Заказ 13 и Вера исчезли. Анна, наоборот, повторилась: у неё два заказа, значит, две пары.\n\n> Полезно представлять соединение как перебор: для каждой строки слева просматриваем строки справа и на каждую подходящую выдаём строку результата. Одна строка слева может дать ноль, одну или много строк.\n\nЕсли столбцы связи называются одинаково, вместо `ON` можно написать `USING (order_id)`, и столбец будет в результате один раз. От `NATURAL JOIN` лучше отказаться: он сам связывает все одноимённые столбцы, и новый столбец в таблице незаметно сломает запрос.\n\n## LEFT JOIN — все строки слева\n`LEFT JOIN` сохраняет **все** строки левой таблицы. Если пары нет, столбцы правой заполняются NULL:\n\n```sql\nSELECT c.name, o.id\nFROM clients AS c\nLEFT JOIN orders AS o ON o.client_id = c.id\nORDER BY c.id, o.id;\n-- Анна | 10\n-- Анна | 11\n-- Борис | 12\n-- Вера | NULL\n```\n\nВместе с группировкой это даёт отчёт, где есть и нули. Считайте столбец **правой** таблицы, а не `count(*)`, иначе у Веры получится 1:\n\n```sql\nSELECT c.name, count(o.id) AS orders_count\nFROM clients AS c\nLEFT JOIN orders AS o ON o.client_id = c.id\nGROUP BY c.id, c.name\nORDER BY c.id;\n-- Анна | 2\n-- Борис | 1\n-- Вера | 0\n```\n\n`RIGHT JOIN` — то же самое, но сохраняются строки правой таблицы. На практике его почти не пишут: понятнее поменять таблицы местами и оставить `LEFT JOIN`.\n\n## FULL JOIN — все строки с обеих сторон\n`FULL JOIN` сохраняет строки без пары и слева, и справа. Главное применение — сверка двух списков:\n\n```sql\nSELECT o.id AS order_id, c.name\nFROM orders AS o\nFULL JOIN clients AS c ON c.id = o.client_id\nORDER BY o.id NULLS LAST;\n-- 10 | Анна\n-- 11 | Анна\n-- 12 | Борис\n-- 13 | NULL\n-- NULL | Вера\n```\n\nКлюч при сверке собирают через `COALESCE(a.id, b.id)`: он возьмётся с той стороны, где есть.\n\n## CROSS JOIN — каждый с каждым\n`CROSS JOIN` не имеет условия и выдаёт все сочетания. Строк получится произведение: 3 на 2 — это 6. Он нужен, чтобы построить полную сетку: размеры и цвета, магазины и дни:\n\n```sql\nSELECT s.size, c.color\nFROM (VALUES ('S'), ('M')) AS s (size)\nCROSS JOIN (VALUES ('белый'), ('синий')) AS c (color)\nORDER BY s.size, c.color;\n-- M | белый\n-- M | синий\n-- S | белый\n-- S | синий\n```\n\nЗдесь `(VALUES ...) AS s (size)` — временная таблица прямо в запросе: имя `s`, столбец `size`.\n\nСлучайный `CROSS JOIN` — опасная ошибка. Старая запись `FROM orders, clients` без условия перемножит таблицы: из двух таблиц по 100 000 строк выйдет 10 миллиардов.\n\n## Соединение нескольких таблиц\nСоединения пишут цепочкой. Каждое следующее присоединяется к уже собранному результату:\n\n```sql\nSELECT o.id, c.name, sum(oi.qty * p.price) AS total\nFROM orders AS o\nJOIN clients AS c      ON c.id = o.client_id\nJOIN order_items AS oi ON oi.order_id = o.id\nJOIN products AS p     ON p.id = oi.product_id\nGROUP BY o.id, c.name\nORDER BY o.id;\n-- 10 | Анна | 500\n-- 11 | Анна | 100\n-- 12 | Борис | 900\n```\n\nСоставляйте такой запрос постепенно: добавили одну таблицу — посмотрели на строки, добавили следующую. База сама выберет порядок соединения внутренних `JOIN`, от порядка записи скорость обычно не зависит.\n\n### Таблица сама с собой\nНачальник — тоже сотрудник, и лежит он в той же таблице. Её соединяют с самой собой под двумя псевдонимами:\n\n```sql\nCREATE TABLE staff (id INTEGER PRIMARY KEY, name TEXT, boss_id INTEGER);\nINSERT INTO staff VALUES (1, 'Дана', NULL), (2, 'Ерлан', 1), (3, 'Жан', 1);\nSELECT e.name, b.name AS boss\nFROM staff AS e\nLEFT JOIN staff AS b ON b.id = e.boss_id\nORDER BY e.id;\n-- Дана | NULL\n-- Ерлан | Дана\n-- Жан | Дана\n```\n\n## Подзапросы\n**Подзапрос** — запрос в скобках внутри другого запроса. Он может вернуть:\n- одно значение: `WHERE price > (SELECT avg(price) FROM products)`;\n- список: `WHERE id IN (SELECT product_id FROM order_items)`;\n- целую таблицу: `FROM (SELECT ...) AS t`.\n\n```sql\nSELECT title FROM products WHERE price > (SELECT avg(price) FROM products);\n-- Кофе\n```\n\nЕсли подзапрос для одного значения вернёт две строки, будет ошибка `more than one row returned by a subquery used as an expression`.\n\nПодзапрос, который использует столбцы внешнего запроса, называют **связанным** (correlated). По смыслу он вычисляется заново для каждой внешней строки:\n\n```sql\nSELECT c.name, (SELECT max(o.id) FROM orders AS o WHERE o.client_id = c.id) AS last_order\nFROM clients AS c ORDER BY c.id;\n-- Анна | 11\n-- Борис | 12\n-- Вера | NULL\n```\n\n## EXISTS — есть ли хоть одна строка\n`EXISTS (подзапрос)` истинно, если подзапрос нашёл хотя бы одну строку. Что стоит в его `SELECT`, неважно, поэтому пишут `SELECT 1`:\n\n```sql\n-- клиенты, у которых есть оплаченный заказ\nSELECT c.name FROM clients AS c\nWHERE EXISTS (SELECT 1 FROM orders AS o WHERE o.client_id = c.id AND o.status = 'оплачен')\nORDER BY c.id;\n-- Анна\n-- Борис\n\n-- клиенты без заказов\nSELECT c.name FROM clients AS c\nWHERE NOT EXISTS (SELECT 1 FROM orders AS o WHERE o.client_id = c.id);\n-- Вера\n```\n\nЧем `EXISTS` лучше `JOIN`: он не размножает строки. Клиент с пятью заказами появится один раз, и `DISTINCT` не нужен.\n\nЧем `NOT EXISTS` лучше `NOT IN`: он не ломается на NULL. У заказа 13 нет клиента, поэтому `NOT IN` ничего не найдёт:\n\n```sql\nSELECT count(*) FROM clients WHERE id NOT IN (SELECT client_id FROM orders);\n-- 0\n```\n\n## LATERAL — подзапрос для каждой строки\nОбычный подзапрос в `FROM` не видит соседних таблиц. Слово `LATERAL` («боковой») разрешает ему использовать столбцы таблиц, стоящих левее. Классическая задача — **несколько последних заказов каждого клиента**:\n\n```sql\nSELECT c.name, last.id, last.status\nFROM clients AS c\nCROSS JOIN LATERAL (\n    SELECT o.id, o.status\n    FROM orders AS o\n    WHERE o.client_id = c.id\n    ORDER BY o.id DESC\n    LIMIT 1\n) AS last\nORDER BY c.id;\n-- Анна | 11 | новый\n-- Борис | 12 | оплачен\n```\n\nПоменяйте `LIMIT 1` на `LIMIT 3` — получите до трёх заказов на клиента. `DISTINCT ON` так не умеет, он даёт только одну строку.\n\n`CROSS JOIN LATERAL` теряет клиентов, для которых подзапрос пуст. Чтобы сохранить Веру, пишут `LEFT JOIN LATERAL (...) AS last ON true`: условие уже стоит внутри, а `ON` требует синтаксис.\n\n> С индексом по `(client_id, id)` такой запрос очень быстр: для каждого клиента база читает из индекса всего несколько строк.\n\n## Частые ошибки\n### Условие на правую таблицу в WHERE\nХотели всех клиентов и их оплаченные заказы:\n\n```sql\nSELECT c.name, o.id FROM clients AS c\nLEFT JOIN orders AS o ON o.client_id = c.id\nWHERE o.status = 'оплачен' ORDER BY c.id;\n-- Анна | 10\n-- Борис | 12\nSELECT c.name, o.id FROM clients AS c\nLEFT JOIN orders AS o ON o.client_id = c.id AND o.status = 'оплачен'\nORDER BY c.id;\n-- Анна | 10\n-- Борис | 12\n-- Вера | NULL\n```\n\nВ первом запросе у Веры `o.status` равен NULL, `WHERE` её выбросил, и `LEFT JOIN` превратился в `INNER`. Условие на правую таблицу пишут в `ON`.\n\n### Размножение строк\nСоединим клиентов сразу с двумя независимыми списками, например с платежами и звонками. Каждый платёж встанет в пару с **каждым** звонком, и сумма вырастет в несколько раз:\n\n```sql\nCREATE TABLE payments (client_id INTEGER, amount INTEGER);\nCREATE TABLE calls (client_id INTEGER, minutes INTEGER);\nINSERT INTO payments VALUES (1, 100), (1, 200);\nINSERT INTO calls VALUES (1, 5), (1, 7), (1, 1);\n\nSELECT sum(p.amount) FROM clients AS c\nJOIN payments AS p ON p.client_id = c.id\nJOIN calls AS k ON k.client_id = c.id;\n-- 900\n```\n\nВерный ответ — 300, а получили 300 на три звонка. Выход: сначала посчитать итог в подзапросе, чтобы осталась одна строка на клиента, и только потом соединять:\n\n```sql\nSELECT c.name, p.paid, k.minutes\nFROM clients AS c\nJOIN (SELECT client_id, sum(amount) AS paid FROM payments GROUP BY client_id) AS p ON p.client_id = c.id\nJOIN (SELECT client_id, sum(minutes) AS minutes FROM calls GROUP BY client_id) AS k ON k.client_id = c.id;\n-- Анна | 300 | 13\n```\n\nНасторожитесь, если рука тянется добавить `DISTINCT` «чтобы убрать лишнее»: скорее всего, соединение размножает строки.\n\n### Ещё две\n- Условие `ON` забыли обновить при копировании: `ON o.client_id = o.client_id` верно почти всегда и даёт все сочетания.\n- Сравнение с NULL в `ON`: NULL не равен NULL, такие строки пары не образуют.\n\n## Итоги\n- `INNER JOIN` — только пары, `LEFT JOIN` — все строки слева, `FULL JOIN` — все с обеих сторон, `CROSS JOIN` — все сочетания.\n- Для подсчёта с нулями: `LEFT JOIN` и `count(столбец правой таблицы)`.\n- Условие на правую таблицу при `LEFT JOIN` стоит в `ON`.\n- `EXISTS` проверяет наличие и не размножает строки, `NOT EXISTS` безопасен при NULL.\n- `LATERAL` выполняет подзапрос для каждой строки слева — удобно для «N последних».\n- Два независимых списка сначала сворачивают в подзапросах, потом соединяют.",
  "tasks": [
   {
    "q": "Выведите список заказов с именами клиентов. Заказы, у которых клиент не указан, показывать не нужно.\n\nТаблицы:\nclients — клиенты. Столбцы:\n- id — целое число, первичный ключ;\n- name — текст, имя.\norders — заказы. Столбцы:\n- id — целое число, первичный ключ;\n- client_id — целое число, номер клиента, или NULL;\n- total — целое число, сумма.\n\nВыходные данные:\nСтолбцы: номер заказа, имя клиента, total. Сортировка по номеру заказа по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT o.id, c.name, o.total\nFROM orders AS o\nJOIN clients AS c ON c.id = o.client_id\nORDER BY o.id;",
    "method": "Обычный JOIN оставляет только строки с парой, поэтому заказы без клиента исчезают сами. Столбец id есть в обеих таблицах, перед ним нужен псевдоним.",
    "tests": [
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER, total INTEGER);\nINSERT INTO clients VALUES (1, 'Анна'), (2, 'Борис');\nINSERT INTO orders VALUES (10, 2, 500), (11, NULL, 50), (12, 1, 300);",
      "expected": "10|Борис|500\n12|Анна|300"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER, total INTEGER);\nINSERT INTO clients VALUES (5, 'Вера'), (6, 'Глеб');\nINSERT INTO orders VALUES (3, 5, 10), (1, 5, 20), (2, 5, 30);",
      "expected": "1|Вера|20\n2|Вера|30\n3|Вера|10"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER, total INTEGER);\nINSERT INTO clients VALUES (7, 'Дана');\nINSERT INTO orders VALUES (100, 7, 0), (99, NULL, 900);",
      "expected": "100|Дана|0"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько книг каждого автора есть в библиотеке. Авторы, чьих книг нет, тоже должны быть в списке — с нулём.\n\nТаблицы:\nauthors — авторы. Столбцы:\n- id — целое число, первичный ключ;\n- name — текст, имя.\nbooks — книги. Столбцы:\n- id — целое число, первичный ключ;\n- author_id — целое число, номер автора;\n- title — текст, название.\n\nВыходные данные:\nСтолбцы: имя автора и количество книг. Сортировка по количеству по убыванию, при равенстве — по имени по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT a.name, count(b.id) AS books_count\nFROM authors AS a\nLEFT JOIN books AS b ON b.author_id = a.id\nGROUP BY a.id, a.name\nORDER BY books_count DESC, a.name;",
    "method": "LEFT JOIN сохраняет авторов без книг, у них b.id равен NULL, и count(b.id) даёт 0. С count(*) получилась бы единица: строка ведь есть. Группируем и по id: у двух авторов могут совпасть имена.",
    "tests": [
     {
      "setup": "CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE books (id INTEGER PRIMARY KEY, author_id INTEGER, title TEXT);\nINSERT INTO authors VALUES (1, 'Ауэзов'), (2, 'Булгаков'), (3, 'Чехов');\nINSERT INTO books VALUES (1, 1, 'Абай жолы'), (2, 3, 'Чайка'), (3, 3, 'Дядя Ваня');",
      "expected": "Чехов|2\nАуэзов|1\nБулгаков|0"
     },
     {
      "setup": "CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE books (id INTEGER PRIMARY KEY, author_id INTEGER, title TEXT);\nINSERT INTO authors VALUES (1, 'Толстой'), (2, 'Гоголь');",
      "expected": "Гоголь|0\nТолстой|0"
     },
     {
      "setup": "CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE books (id INTEGER PRIMARY KEY, author_id INTEGER, title TEXT);\nINSERT INTO authors VALUES (1, 'Ким'), (2, 'Ким');\nINSERT INTO books VALUES (1, 2, 'Первая'), (2, 2, 'Вторая'), (3, 1, 'Третья');",
      "expected": "Ким|2\nКим|1"
     }
    ]
   },
   {
    "q": "Найдите товары, которые ни разу не заказывали. В таблице заказанных позиций встречаются строки, где товар не указан (NULL): запрос должен правильно работать и с ними.\n\nТаблицы:\nproducts — товары. Столбцы:\n- id — целое число, первичный ключ;\n- title — текст, название.\norder_items — позиции заказов. Столбцы:\n- id — целое число, первичный ключ;\n- product_id — целое число, номер товара, или NULL.\n\nВыходные данные:\nСтолбцы id и title. Сортировка по id по возрастанию.",
    "lang": "sql",
    "starter": "SELECT id, title\nFROM products\nWHERE id NOT IN (SELECT product_id FROM order_items)\nORDER BY id;",
    "solution": "SELECT p.id, p.title\nFROM products AS p\nWHERE NOT EXISTS (\n    SELECT 1 FROM order_items AS oi WHERE oi.product_id = p.id\n)\nORDER BY p.id;",
    "method": "NOT IN со списком, где есть NULL, никогда не истинно, поэтому стартовый запрос не находит ничего. NOT EXISTS ищет совпадающую строку, а NULL ни с чем не совпадает и не мешает. Подойдёт и LEFT JOIN с условием WHERE oi.id IS NULL.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT);\nCREATE TABLE order_items (id INTEGER PRIMARY KEY, product_id INTEGER);\nINSERT INTO products VALUES (1, 'Чай'), (2, 'Кофе'), (3, 'Какао');\nINSERT INTO order_items VALUES (1, 1), (2, NULL), (3, 1);",
      "expected": "2|Кофе\n3|Какао"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT);\nCREATE TABLE order_items (id INTEGER PRIMARY KEY, product_id INTEGER);\nINSERT INTO products VALUES (4, 'Сок');",
      "expected": "4|Сок"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT);\nCREATE TABLE order_items (id INTEGER PRIMARY KEY, product_id INTEGER);\nINSERT INTO products VALUES (1, 'Хлеб'), (2, 'Сыр'), (5, 'Мёд');\nINSERT INTO order_items VALUES (1, 5), (2, 1), (3, NULL);",
      "expected": "2|Сыр"
     }
    ]
   },
   {
    "q": "Посчитайте выручку по каждому клиенту. Выручка — это сумма произведений количества на цену по всем позициям всех его заказов. Клиенты без покупок в отчёт не входят.\n\nТаблицы:\nclients — клиенты: id — целое число, первичный ключ; name — текст, имя (не повторяется).\norders — заказы: id — целое число, первичный ключ; client_id — целое число, номер клиента.\norder_items — позиции: order_id — целое число, номер заказа; product_id — целое число, номер товара; qty — целое число, количество.\nproducts — товары: id — целое число, первичный ключ; title — текст; price — целое число, цена.\n\nВыходные данные:\nСтолбцы: имя клиента и выручка. Сортировка по имени по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT c.name, sum(oi.qty * p.price) AS revenue\nFROM clients AS c\nJOIN orders AS o ON o.client_id = c.id\nJOIN order_items AS oi ON oi.order_id = o.id\nJOIN products AS p ON p.id = oi.product_id\nGROUP BY c.id, c.name\nORDER BY c.name;",
    "method": "Идём по цепочке связей: клиент, его заказы, позиции заказа, товар с ценой. После соединений одна строка — это одна позиция, поэтому можно умножить количество на цену и сложить по клиенту.",
    "tests": [
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER);\nCREATE TABLE order_items (order_id INTEGER, product_id INTEGER, qty INTEGER);\nCREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER);\nINSERT INTO clients VALUES (1, 'Борис'), (2, 'Анна'), (3, 'Вера');\nINSERT INTO orders VALUES (10, 1), (11, 2), (12, 1);\nINSERT INTO products VALUES (1, 'Чай', 100), (2, 'Кофе', 300);\nINSERT INTO order_items VALUES (10, 1, 2), (10, 2, 1), (11, 2, 1), (12, 1, 1);",
      "expected": "Анна|300\nБорис|600"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER);\nCREATE TABLE order_items (order_id INTEGER, product_id INTEGER, qty INTEGER);\nCREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER);\nINSERT INTO clients VALUES (1, 'Глеб');\nINSERT INTO orders VALUES (1, 1);\nINSERT INTO products VALUES (7, 'Лампа', 7000);\nINSERT INTO order_items VALUES (1, 7, 3);",
      "expected": "Глеб|21000"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER);\nCREATE TABLE order_items (order_id INTEGER, product_id INTEGER, qty INTEGER);\nCREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER);\nINSERT INTO clients VALUES (1, 'Дана'), (2, 'Ерлан');\nINSERT INTO orders VALUES (1, 2), (2, 1), (3, 1);\nINSERT INTO products VALUES (1, 'Ручка', 10), (2, 'Блокнот', 50), (3, 'Пенал', 90);\nINSERT INTO order_items VALUES (1, 1, 5), (2, 2, 2), (1, 3, 1);",
      "expected": "Дана|100\nЕрлан|140"
     }
    ]
   },
   {
    "q": "Руководитель хочет видеть всех клиентов и рядом — номер каждого их оплаченного заказа. Если оплаченных заказов нет, клиент всё равно должен остаться в списке, с NULL вместо номера. Стартовый запрос таких клиентов теряет — исправьте его.\n\nТаблицы:\nclients — клиенты: id — целое число, первичный ключ; name — текст, имя.\norders — заказы: id — целое число, первичный ключ; client_id — целое число, номер клиента; status — текст, статус («оплачен» или «новый»).\n\nВыходные данные:\nСтолбцы: имя клиента и номер оплаченного заказа (или NULL). Сортировка по id клиента, затем по номеру заказа по возрастанию.",
    "lang": "sql",
    "starter": "SELECT c.name, o.id\nFROM clients AS c\nLEFT JOIN orders AS o ON o.client_id = c.id\nWHERE o.status = 'оплачен'\nORDER BY c.id, o.id;",
    "solution": "SELECT c.name, o.id\nFROM clients AS c\nLEFT JOIN orders AS o ON o.client_id = c.id AND o.status = 'оплачен'\nORDER BY c.id, o.id;",
    "method": "Условие в WHERE проверяется после соединения и выбрасывает строки с NULL. В ON оно решает, какие заказы считать парой: неоплаченный заказ парой не становится, а клиент остаётся в результате.",
    "tests": [
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER, status TEXT);\nINSERT INTO clients VALUES (1, 'Анна'), (2, 'Борис'), (3, 'Вера');\nINSERT INTO orders VALUES (10, 1, 'оплачен'), (11, 2, 'новый'), (12, 1, 'оплачен');",
      "expected": "Анна|10\nАнна|12\nБорис|NULL\nВера|NULL"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER, status TEXT);\nINSERT INTO clients VALUES (1, 'Глеб');",
      "expected": "Глеб|NULL"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, client_id INTEGER, status TEXT);\nINSERT INTO clients VALUES (4, 'Дана'), (2, 'Ерлан');\nINSERT INTO orders VALUES (7, 4, 'новый'), (8, 4, 'оплачен'), (9, 2, 'новый');",
      "expected": "Ерлан|NULL\nДана|8"
     }
    ]
   },
   {
    "q": "На складе провели пересчёт. Сравните учёт и факт и выведите все расхождения: товары, количество которых отличается, товары, которых нет в одном из списков. Отсутствие в списке считайте за 0 штук.\n\nТаблицы:\nbook — данные учёта: sku — текст, первичный ключ, артикул; qty — целое число больше 0.\nfact — данные пересчёта: sku — текст, первичный ключ, артикул; qty — целое число больше 0.\n\nВыходные данные:\nСтолбцы: артикул, количество по учёту, количество по факту. Только строки, где эти количества разные. Сортировка по артикулу по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT COALESCE(b.sku, f.sku) AS sku,\n       COALESCE(b.qty, 0) AS book_qty,\n       COALESCE(f.qty, 0) AS fact_qty\nFROM book AS b\nFULL JOIN fact AS f ON f.sku = b.sku\nWHERE COALESCE(b.qty, 0) <> COALESCE(f.qty, 0)\nORDER BY 1;",
    "method": "FULL JOIN сохраняет товары без пары с обеих сторон. Артикул берём оттуда, где он есть, а отсутствующее количество заменяем нулём. ORDER BY 1 означает сортировку по первому столбцу результата.",
    "tests": [
     {
      "setup": "CREATE TABLE book (sku TEXT PRIMARY KEY, qty INTEGER);\nCREATE TABLE fact (sku TEXT PRIMARY KEY, qty INTEGER);\nINSERT INTO book VALUES ('A1', 5), ('B2', 7), ('C3', 1);\nINSERT INTO fact VALUES ('A1', 5), ('B2', 6), ('D4', 2);",
      "expected": "B2|7|6\nC3|1|0\nD4|0|2"
     },
     {
      "setup": "CREATE TABLE book (sku TEXT PRIMARY KEY, qty INTEGER);\nCREATE TABLE fact (sku TEXT PRIMARY KEY, qty INTEGER);\nINSERT INTO fact VALUES ('X', 3);",
      "expected": "X|0|3"
     },
     {
      "setup": "CREATE TABLE book (sku TEXT PRIMARY KEY, qty INTEGER);\nCREATE TABLE fact (sku TEXT PRIMARY KEY, qty INTEGER);\nINSERT INTO book VALUES ('K9', 10), ('K1', 4);\nINSERT INTO fact VALUES ('K9', 11);",
      "expected": "K1|4|0\nK9|10|11"
     }
    ]
   },
   {
    "q": "Магазин хочет, чтобы каждая модель была в продаже в каждом размере. Найдите все сочетания модели и размера, которых сейчас нет в наличии.\n\nТаблицы:\nmodels — модели: name — текст, первичный ключ.\nsizes — размеры: size — целое число, первичный ключ.\nstock — наличие: model — текст, название модели; size — целое число, размер. Одна строка означает, что такое сочетание есть.\n\nВыходные данные:\nСтолбцы: модель и размер отсутствующего сочетания. Сортировка по модели, затем по размеру по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT m.name, s.size\nFROM models AS m\nCROSS JOIN sizes AS s\nWHERE NOT EXISTS (\n    SELECT 1 FROM stock AS st\n    WHERE st.model = m.name AND st.size = s.size\n)\nORDER BY m.name, s.size;",
    "method": "CROSS JOIN строит полную сетку «каждая модель в каждом размере», а NOT EXISTS оставляет клетки, которых нет в наличии. Так находят любые пропуски: дни без продаж, смены без сотрудников.",
    "tests": [
     {
      "setup": "CREATE TABLE models (name TEXT PRIMARY KEY);\nCREATE TABLE sizes (size INTEGER PRIMARY KEY);\nCREATE TABLE stock (model TEXT, size INTEGER);\nINSERT INTO models VALUES ('Бег'), ('Зал');\nINSERT INTO sizes VALUES (40), (41), (42);\nINSERT INTO stock VALUES ('Бег', 40), ('Бег', 42), ('Зал', 41);",
      "expected": "Бег|41\nЗал|40\nЗал|42"
     },
     {
      "setup": "CREATE TABLE models (name TEXT PRIMARY KEY);\nCREATE TABLE sizes (size INTEGER PRIMARY KEY);\nCREATE TABLE stock (model TEXT, size INTEGER);\nINSERT INTO models VALUES ('Парк');\nINSERT INTO sizes VALUES (36), (35);",
      "expected": "Парк|35\nПарк|36"
     },
     {
      "setup": "CREATE TABLE models (name TEXT PRIMARY KEY);\nCREATE TABLE sizes (size INTEGER PRIMARY KEY);\nCREATE TABLE stock (model TEXT, size INTEGER);\nINSERT INTO models VALUES ('Юг'), ('Гора'), ('Лес');\nINSERT INTO sizes VALUES (39);\nINSERT INTO stock VALUES ('Лес', 39), ('Гора', 38);",
      "expected": "Гора|39\nЮг|39"
     }
    ]
   },
   {
    "q": "Найдите сотрудников, которые зарабатывают больше своего начальника.\n\nТаблицы:\nstaff — сотрудники. Столбцы:\n- id — целое число, первичный ключ;\n- name — текст, имя;\n- salary — целое число, зарплата;\n- boss_id — целое число, id начальника из этой же таблицы, или NULL.\n\nВыходные данные:\nСтолбцы: имя сотрудника, его зарплата, имя начальника, зарплата начальника. Сортировка по id сотрудника по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT e.name, e.salary, b.name, b.salary\nFROM staff AS e\nJOIN staff AS b ON b.id = e.boss_id\nWHERE e.salary > b.salary\nORDER BY e.id;",
    "method": "Таблица участвует дважды: e — сотрудник, b — его начальник. Псевдонимы обязательны, иначе непонятно, чья это зарплата. Директор без начальника отсеивается сам: пары для него нет.",
    "tests": [
     {
      "setup": "CREATE TABLE staff (id INTEGER PRIMARY KEY, name TEXT, salary INTEGER, boss_id INTEGER);\nINSERT INTO staff VALUES (1, 'Дана', 500, NULL), (2, 'Ерлан', 600, 1), (3, 'Жан', 400, 1), (4, 'Зоя', 450, 3);",
      "expected": "Ерлан|600|Дана|500\nЗоя|450|Жан|400"
     },
     {
      "setup": "CREATE TABLE staff (id INTEGER PRIMARY KEY, name TEXT, salary INTEGER, boss_id INTEGER);\nINSERT INTO staff VALUES (1, 'Анна', 100, 2), (2, 'Борис', 90, NULL);",
      "expected": "Анна|100|Борис|90"
     },
     {
      "setup": "CREATE TABLE staff (id INTEGER PRIMARY KEY, name TEXT, salary INTEGER, boss_id INTEGER);\nINSERT INTO staff VALUES (9, 'Вера', 300, NULL), (5, 'Глеб', 301, 9), (7, 'Ира', 300, 9), (3, 'Кира', 999, 5);",
      "expected": "Кира|999|Глеб|301\nГлеб|301|Вера|300"
     }
    ]
   },
   {
    "q": "На странице клиента показывают три его последних заказа. Напишите один запрос, который сделает это сразу для всех клиентов.\n\nЧто нужно написать:\nЗапрос PostgreSQL к таблицам clients (id, name) и orders (id, client_id, created_at), который:\n- использует LEFT JOIN LATERAL, чтобы клиенты без заказов тоже остались в результате;\n- внутри подзапроса выбирает из orders заказы текущего клиента, сортирует их по created_at по убыванию и оставляет не больше 3 строк;\n- псевдоним таблицы clients — c, псевдоним подзапроса — last;\n- выводит c.name, last.id, last.created_at.",
    "lang": "text",
    "starter": "",
    "solution": "SELECT c.name, last.id, last.created_at\nFROM clients AS c\nLEFT JOIN LATERAL (\n    SELECT o.id, o.created_at\n    FROM orders AS o\n    WHERE o.client_id = c.id\n    ORDER BY o.created_at DESC\n    LIMIT 3\n) AS last ON true\nORDER BY c.id, last.created_at DESC;",
    "method": "LATERAL разрешает подзапросу использовать c.id. Сортировка и LIMIT внутри подзапроса действуют отдельно для каждого клиента, а LIMIT снаружи ограничил бы весь результат. Условие ON true обязательно по синтаксису LEFT JOIN.",
    "tests": [
     {
      "check": "has(/select\\s+c\\.name\\s*,\\s*last\\.id\\s*,\\s*last\\.created_at\\s+from\\s+(public\\.)?clients\\s+(as\\s+)?c\\b/i)",
      "label": "Выборка из clients c с нужными столбцами"
     },
     {
      "check": "has(/left\\s+(outer\\s+)?join\\s+lateral\\s*\\([\\s\\S]*\\)\\s*(as\\s+)?last\\s+on\\s+\\(?\\s*(true|1\\s*=\\s*1)\\b/i)",
      "label": "LEFT JOIN LATERAL (...) last ON true"
     },
     {
      "check": "has(/lateral\\s*\\(\\s*select\\b[\\s\\S]*\\bfrom\\s+(public\\.)?orders\\b[\\s\\S]*\\bwhere\\s+((\\w+\\.)?client_id\\s*=\\s*c\\.id|c\\.id\\s*=\\s*(\\w+\\.)?client_id)\\s+order\\s+by\\s+(\\w+\\.)?created_at\\s+desc(\\s+nulls\\s+last)?(\\s*,\\s*(\\w+\\.)?id(\\s+desc|\\s+asc)?)?\\s+(limit\\s+3|fetch\\s+first\\s+3\\s+rows\\s+only)\\s*\\)/i)",
      "label": "Внутри: заказы клиента, свежие первыми, не больше трёх"
     }
    ]
   },
   {
    "q": "Для каждого клиента посчитайте сумму платежей и общее время звонков. Стартовый запрос соединяет обе таблицы сразу, поэтому суммы получаются завышенными. Исправьте его. У кого платежей или звонков нет, там должен быть 0.\n\nТаблицы:\nclients — клиенты: id — целое число, первичный ключ; name — текст, имя.\npayments — платежи: id — целое число, первичный ключ; client_id — целое число, номер клиента; amount — целое число, сумма.\ncalls — звонки: id — целое число, первичный ключ; client_id — целое число, номер клиента; minutes — целое число, длительность в минутах.\n\nВыходные данные:\nСтолбцы: имя, сумма платежей, сумма минут. Сортировка по id клиента по возрастанию.",
    "lang": "sql",
    "starter": "SELECT c.name, sum(p.amount), sum(k.minutes)\nFROM clients AS c\nLEFT JOIN payments AS p ON p.client_id = c.id\nLEFT JOIN calls AS k ON k.client_id = c.id\nGROUP BY c.id, c.name\nORDER BY c.id;",
    "solution": "SELECT c.name, COALESCE(p.paid, 0), COALESCE(k.minutes, 0)\nFROM clients AS c\nLEFT JOIN (\n    SELECT client_id, sum(amount) AS paid\n    FROM payments GROUP BY client_id\n) AS p ON p.client_id = c.id\nLEFT JOIN (\n    SELECT client_id, sum(minutes) AS minutes\n    FROM calls GROUP BY client_id\n) AS k ON k.client_id = c.id\nORDER BY c.id;",
    "method": "Каждый список сначала сворачиваем до одной строки на клиента, тогда соединение ничего не размножает. Другое решение — два связанных подзапроса прямо в SELECT. DISTINCT внутри sum не поможет: он потеряет одинаковые платежи.",
    "tests": [
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE payments (id INTEGER PRIMARY KEY, client_id INTEGER, amount INTEGER);\nCREATE TABLE calls (id INTEGER PRIMARY KEY, client_id INTEGER, minutes INTEGER);\nINSERT INTO clients VALUES (1, 'Анна'), (2, 'Борис');\nINSERT INTO payments VALUES (1, 1, 100), (2, 1, 100);\nINSERT INTO calls VALUES (1, 1, 5), (2, 1, 7), (3, 1, 1), (4, 2, 9);",
      "expected": "Анна|200|13\nБорис|0|9"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE payments (id INTEGER PRIMARY KEY, client_id INTEGER, amount INTEGER);\nCREATE TABLE calls (id INTEGER PRIMARY KEY, client_id INTEGER, minutes INTEGER);\nINSERT INTO clients VALUES (3, 'Вера');",
      "expected": "Вера|0|0"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE payments (id INTEGER PRIMARY KEY, client_id INTEGER, amount INTEGER);\nCREATE TABLE calls (id INTEGER PRIMARY KEY, client_id INTEGER, minutes INTEGER);\nINSERT INTO clients VALUES (5, 'Глеб'), (4, 'Дана');\nINSERT INTO payments VALUES (1, 5, 10), (2, 4, 70), (3, 5, 20), (4, 5, 30);\nINSERT INTO calls VALUES (1, 5, 2), (2, 5, 2);",
      "expected": "Дана|70|0\nГлеб|60|4"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "У клиента пять заказов, у другого — ни одного. Сколько строк даст clients LEFT JOIN orders для этих двоих?",
    "o": [
     "5",
     "6",
     "2",
     "10"
    ],
    "a": 1,
    "e": "Пять пар для первого и одна строка с NULL для второго. INNER JOIN дал бы 5."
   },
   {
    "q": "Почему после LEFT JOIN пишут count(o.id), а не count(*)?",
    "o": [
     "count(*) запрещён в запросах с соединениями",
     "count(*) посчитает строку без пары как единицу",
     "count(o.id) работает быстрее за счёт индекса",
     "count(*) пропустит заказы с одинаковыми id"
    ],
    "a": 1,
    "e": "У клиента без заказов есть одна строка, где o.id равен NULL. count(o.id) её не считает."
   },
   {
    "q": "Что будет, если условие на правую таблицу поставить в WHERE после LEFT JOIN?",
    "o": [
     "Условие применится до соединения таблиц",
     "Строки без пары исчезнут, как при INNER JOIN",
     "Запрос завершится синтаксической ошибкой",
     "Строки без пары останутся с NULL"
    ],
    "a": 1,
    "e": "У строк без пары значения справа равны NULL, условие для них не истинно. Такое условие пишут в ON."
   },
   {
    "q": "Какое соединение удобно для сверки двух списков, где пропуски бывают с обеих сторон?",
    "o": [
     "FULL JOIN",
     "INNER JOIN",
     "LEFT JOIN",
     "CROSS JOIN"
    ],
    "a": 0,
    "e": "Только FULL JOIN сохраняет строки без пары и слева, и справа."
   },
   {
    "q": "Сколько строк даст CROSS JOIN таблиц из 20 и 30 строк?",
    "o": [
     "50",
     "30",
     "20",
     "600"
    ],
    "a": 3,
    "e": "Каждая строка первой таблицы сочетается с каждой строкой второй: 20 * 30."
   },
   {
    "q": "Чем NOT EXISTS надёжнее, чем NOT IN с подзапросом?",
    "o": [
     "Правильно работает, когда в подзапросе есть NULL",
     "Возвращает строки сразу в нужном порядке",
     "Умеет сравнивать значения разных типов",
     "Сам убирает повторы во внешней таблице"
    ],
    "a": 0,
    "e": "Если в списке есть NULL, условие NOT IN не бывает истинным, и результат пуст."
   },
   {
    "q": "Что разрешает слово LATERAL?",
    "o": [
     "Соединять больше двух таблиц одним запросом",
     "Выполнять подзапрос один раз и хранить результат",
     "Подзапросу в FROM видеть столбцы таблиц слева",
     "Соединять таблицы из разных баз данных"
    ],
    "a": 2,
    "e": "Поэтому такой подзапрос может, например, выбрать три последних заказа именно текущего клиента."
   },
   {
    "q": "У клиента 2 платежа и 3 звонка. Обе таблицы соединили с clients сразу. Во сколько раз завысится сумма платежей?",
    "o": [
     "В 2 раза",
     "В 3 раза",
     "В 6 раз",
     "Не изменится"
    ],
    "a": 1,
    "e": "Каждый платёж повторится по числу звонков. Итоги нужно посчитать в подзапросах до соединения."
   },
   {
    "q": "Как соединить таблицу сотрудников с самой собой?",
    "o": [
     "Создать копию таблицы под другим именем",
     "Использовать обязательно FULL JOIN",
     "Дать ей в запросе два разных псевдонима",
     "Написать имя таблицы один раз и два условия ON"
    ],
    "a": 2,
    "e": "Для базы это две независимые роли одной таблицы: сотрудник и его начальник."
   },
   {
    "q": "Что значит ошибка column reference \"id\" is ambiguous?",
    "o": [
     "Столбец id есть в нескольких таблицах, нужно уточнить",
     "Столбца id нет ни в одной из соединённых таблиц",
     "В столбце id встретились повторяющиеся значения",
     "Столбцы id в таблицах имеют разные типы данных"
    ],
    "a": 0,
    "e": "Напишите имя или псевдоним таблицы перед столбцом, например o.id."
   }
  ]
 },
 {
  "id": "pg-3-4",
  "body": "Сложный отчёт трудно написать одним махом. В этом уроке — три инструмента, которые превращают запутанный запрос в понятный: `WITH` делит его на шаги с именами, рекурсия проходит по деревьям, а оконные функции сравнивают строку с её соседями, не склеивая строки.\n\n## Учебная таблица\nРезультаты в комментариях: столбцы разделены знаком `|`, отсутствие значения записано словом `NULL`.\n\n```sql\nCREATE TABLE sales (\n    month  INTEGER,\n    shop   TEXT,\n    amount INTEGER,\n    PRIMARY KEY (month, shop)\n);\nINSERT INTO sales VALUES\n    (1, 'Центр', 100), (2, 'Центр', 150), (3, 'Центр', 120),\n    (1, 'Вокзал', 80), (2, 'Вокзал', 80), (3, 'Вокзал', 200);\n```\n\n## WITH — запрос по шагам\n`WITH` даёт подзапросу имя, и дальше им пользуются как таблицей. Такой именованный подзапрос называют **CTE** (common table expression, общее табличное выражение). Он живёт только до конца запроса:\n\n```sql\nWITH totals AS (\n    SELECT shop, sum(amount) AS total\n    FROM sales\n    GROUP BY shop\n)\nSELECT shop, total\nFROM totals\nWHERE total > (SELECT avg(total) FROM totals)   -- среднее равно 365\nORDER BY total DESC;\n-- Центр | 370\n```\n\nК `totals` мы обратились дважды, а подзапрос написали один раз. Шагов может быть несколько: слово `WITH` пишут один раз, шаги разделяют запятыми, и каждый видит предыдущие:\n\n```sql\nWITH totals AS (\n    SELECT shop, sum(amount) AS total FROM sales GROUP BY shop\n),\nbest AS (\n    SELECT max(total) AS top FROM totals\n)\nSELECT t.shop, t.total, b.top - t.total AS gap\nFROM totals AS t CROSS JOIN best AS b\nORDER BY gap;\n-- Центр | 370 | 0\n-- Вокзал | 360 | 10\n```\n\nЗапрос теперь читается сверху вниз, как программа. Каждый шаг можно проверить отдельно, временно написав в конце `SELECT * FROM totals`.\n\n> Скорость: если CTE используется один раз, PostgreSQL обычно встраивает его в основной запрос. Если несколько — вычисляет один раз и запоминает. Поведение можно задать явно: `AS MATERIALIZED (...)` или `AS NOT MATERIALIZED (...)`.\n\n### WITH и изменение данных\nВ PostgreSQL внутри `WITH` разрешены `INSERT`, `UPDATE` и `DELETE` с `RETURNING`. Так строки переносят в архив одной командой, и потерять их по дороге нельзя:\n\n```sql\nCREATE TABLE logs (id INTEGER, year INTEGER);\nCREATE TABLE logs_archive (id INTEGER, year INTEGER);\nINSERT INTO logs VALUES (1, 2020), (2, 2021), (3, 2025);\n\nWITH moved AS (\n    DELETE FROM logs WHERE year < 2024 RETURNING id, year\n)\nINSERT INTO logs_archive (id, year)\nSELECT id, year FROM moved;\n\nSELECT (SELECT count(*) FROM logs), (SELECT count(*) FROM logs_archive);\n-- 1 | 2\n```\n\nВсе части такой команды видят данные такими, какими они были **до** её начала. Изменения одного шага другой узнаёт только через `RETURNING`.\n\n## Рекурсивный запрос\nОбычный запрос не знает заранее, сколько уровней в дереве папок или подчинённых. `WITH RECURSIVE` повторяет шаг, пока он находит новые строки. Устроен он из двух частей, соединённых `UNION ALL`:\n- **начало** — запрос, который выполняется один раз;\n- **шаг** — запрос, который обращается к самому CTE и получает строки, найденные на прошлом круге.\n\n```sql\nWITH RECURSIVE numbers AS (\n    SELECT 1 AS n              -- начало\n    UNION ALL\n    SELECT n + 1 FROM numbers  -- шаг\n    WHERE n < 4                -- условие остановки\n)\nSELECT n FROM numbers ORDER BY n;\n-- 1\n-- 2\n-- 3\n-- 4\n```\n\nКруг за кругом: 1, потом 2, 3, 4. При `n = 4` шаг не возвращает ни одной строки, и повторение заканчивается.\n\n> Для простого ряда чисел или дат в PostgreSQL есть готовая функция: `SELECT * FROM generate_series(1, 4)`. Рекурсия нужна там, где следующий шаг зависит от данных.\n\n### Обход дерева\nКаждая папка хранит номер родителя. Начинаем с корня и на каждом круге присоединяем детей. По дороге считаем уровень и собираем путь:\n\n```sql\nCREATE TABLE folders (id INTEGER PRIMARY KEY, parent_id INTEGER, name TEXT);\nINSERT INTO folders VALUES (1, NULL, 'Диск'), (2, 1, 'Фото'), (3, 1, 'Музыка'), (4, 2, 'Горы');\n\nWITH RECURSIVE tree AS (\n    SELECT id, name, 0 AS level, name AS path\n    FROM folders\n    WHERE parent_id IS NULL\n    UNION ALL\n    SELECT f.id, f.name, t.level + 1, t.path || '/' || f.name\n    FROM folders AS f\n    JOIN tree AS t ON f.parent_id = t.id\n)\nSELECT level, path FROM tree ORDER BY path;\n-- 0 | Диск\n-- 1 | Диск/Музыка\n-- 1 | Диск/Фото\n-- 2 | Диск/Фото/Горы\n```\n\nЧтобы пройти вверх, от папки к корню, начните с нужной папки и соединяйте наоборот: `ON f.id = t.parent_id` (тогда `parent_id` должен быть среди столбцов CTE).\n\n### Бесконечная рекурсия\nЕсли условие остановки забыли или в данных кольцо (А подчиняется Б, а Б — А), запрос не закончится. Защита:\n- ограничить глубину: `WHERE t.level < 100`;\n- использовать `UNION` вместо `UNION ALL`: он отбрасывает уже встречавшиеся строки (поможет, только если в строке нет растущего счётчика);\n- в PostgreSQL 14 и новее — предложение `CYCLE id SET is_cycle USING visited` после скобок CTE: база сама отметит повтор и остановится.\n\n## Оконные функции\n`GROUP BY` сворачивает группу в одну строку. **Оконная функция** считает по группе, но **оставляет все строки**. Признак окна — слово `OVER`:\n\n```sql\nSELECT month, shop, amount, sum(amount) OVER (PARTITION BY shop) AS shop_total\nFROM sales\nORDER BY shop, month;\n-- 1 | Вокзал | 80 | 360\n-- 2 | Вокзал | 80 | 360\n-- 3 | Вокзал | 200 | 360\n-- 1 | Центр | 100 | 370\n-- 2 | Центр | 150 | 370\n-- 3 | Центр | 120 | 370\n```\n\nВ скобках после `OVER` описывают окно — набор строк, видимых функции:\n- `PARTITION BY` делит строки на независимые части. Если его нет, окно — все строки;\n- `ORDER BY` задаёт порядок **внутри** окна. На порядок вывода он не влияет, для вывода нужен свой `ORDER BY` в конце.\n\nДоля месяца в выручке магазина: `round(100.0 * amount / sum(amount) OVER (PARTITION BY shop), 1)`.\n\n## ROW_NUMBER и RANK\nТри функции расставляют номера по порядку и отличаются поведением при равенстве:\n\n```sql\nSELECT shop, month, amount,\n       row_number() OVER (ORDER BY amount DESC, shop, month) AS rn,\n       rank()       OVER (ORDER BY amount DESC) AS rnk,\n       dense_rank() OVER (ORDER BY amount DESC) AS dense\nFROM sales\nORDER BY rn;\n-- Вокзал | 3 | 200 | 1 | 1 | 1\n-- Центр | 2 | 150 | 2 | 2 | 2\n-- Центр | 3 | 120 | 3 | 3 | 3\n-- Центр | 1 | 100 | 4 | 4 | 4\n-- Вокзал | 1 | 80 | 5 | 5 | 5\n-- Вокзал | 2 | 80 | 6 | 5 | 5\n```\n\n- `row_number()` — номера без повторов: 1, 2, 3, 4;\n- `rank()` — равным одинаковое место, после них **пропуск**: 1, 2, 2, 4, как в спорте;\n- `dense_rank()` — равным одинаковое место без пропуска: 1, 2, 2, 3.\n\nДля `row_number()` сортировка должна быть однозначной, иначе равные строки получат номера в случайном порядке.\n\n### Лучшие N в каждой группе\nОкно вычисляется **после** `WHERE`, поэтому отфильтровать по номеру сразу нельзя:\n\n```sql\nSELECT shop FROM sales WHERE row_number() OVER (ORDER BY amount) = 1;\n-- ERROR:  window functions are not allowed in WHERE\nWITH ranked AS (\n    SELECT shop, month, amount,\n           row_number() OVER (PARTITION BY shop ORDER BY amount DESC, month) AS rn\n    FROM sales\n)\nSELECT shop, month, amount FROM ranked WHERE rn = 1 ORDER BY shop;\n-- Вокзал | 3 | 200\n-- Центр | 2 | 150\n```\n\nСначала шаг с номерами, затем отбор. Поменяйте условие на `rn <= 3` — получите по три лучших месяца.\n\n## LAG и LEAD — предыдущая и следующая строка\n`lag(столбец)` берёт значение из предыдущей строки окна, `lead(столбец)` — из следующей. Так считают изменение к прошлому месяцу:\n\n```sql\nSELECT month, amount,\n       lag(amount) OVER (ORDER BY month) AS prev,\n       amount - lag(amount) OVER (ORDER BY month) AS diff\nFROM sales WHERE shop = 'Центр'\nORDER BY month;\n-- 1 | 100 | NULL | NULL\n-- 2 | 150 | 100 | 50\n-- 3 | 120 | 150 | -30\n```\n\nУ первой строки предыдущей нет, поэтому NULL. Полная форма — `lag(amount, 12, 0)`: на сколько строк отступить и что вернуть, если строки нет. Если в данных несколько магазинов, добавьте `PARTITION BY shop`, иначе январь одного сравнится с мартом другого.\n\n> `lag` берёт предыдущую **строку**, а не предыдущий месяц. Если за февраль данных нет, март сравнится с январём.\n\n## Рамка окна\nКогда в окне есть `ORDER BY`, агрегат считается не по всему окну, а по **рамке** — части строк вокруг текущей. Рамку описывают так:\n\n```text\nROWS BETWEEN начало AND конец\n\nUNBOUNDED PRECEDING   с самой первой строки\n2 PRECEDING           две строки до текущей\nCURRENT ROW           текущая строка\n1 FOLLOWING           одна строка после\nUNBOUNDED FOLLOWING   до самой последней строки\n```\n\nСкользящее среднее по двум последним месяцам:\n\n```sql\nSELECT month, amount,\n       round(avg(amount) OVER (ORDER BY month ROWS BETWEEN 1 PRECEDING AND CURRENT ROW), 1) AS avg2\nFROM sales WHERE shop = 'Центр' ORDER BY month;\n-- 1 | 100 | 100.0\n-- 2 | 150 | 125.0\n-- 3 | 120 | 135.0\n```\n\nВ первой строке среднее взято по одному месяцу: в рамке просто меньше строк.\n\nЕсли рамка не указана, а `ORDER BY` есть, действует `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`: от начала до текущей строки. Отсюда известная ловушка: `last_value(amount) OVER (ORDER BY month)` вернёт значение **текущей** строки, потому что рамка на ней заканчивается. Нужна рамка до `UNBOUNDED FOLLOWING`, или проще: `first_value` с обратной сортировкой.\n\n## Накопительные итоги\nСумма с рамкой «от начала до текущей строки» — это нарастающий итог:\n\n```sql\nSELECT shop, month, amount,\n       sum(amount) OVER (PARTITION BY shop ORDER BY month ROWS UNBOUNDED PRECEDING) AS running\nFROM sales\nORDER BY shop, month;\n-- Вокзал | 1 | 80 | 80\n-- Вокзал | 2 | 80 | 160\n-- Вокзал | 3 | 200 | 360\n-- Центр | 1 | 100 | 100\n-- Центр | 2 | 150 | 250\n-- Центр | 3 | 120 | 370\n```\n\n`ROWS UNBOUNDED PRECEDING` — короткая запись `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.\n\n### ROWS или RANGE\nРазница видна, когда в сортировке есть равные значения. `ROWS` считает строки по одной, а `RANGE` (по умолчанию) захватывает сразу **все строки, равные текущей**:\n\n```sql\nSELECT shop, amount,\n       sum(amount) OVER (ORDER BY amount) AS by_range,\n       sum(amount) OVER (ORDER BY amount, month ROWS UNBOUNDED PRECEDING) AS by_rows\nFROM sales WHERE amount <= 100\nORDER BY amount, month;\n-- Вокзал | 80 | 160 | 80\n-- Вокзал | 80 | 160 | 160\n-- Центр | 100 | 260 | 260\n```\n\nДля баланса счёта почти всегда нужен `ROWS` с однозначной сортировкой, например по дате и `id`.\n\n### Имя для окна\nОдинаковое окно не нужно повторять. Его выносят в `WINDOW`, а в `OVER` пишут имя:\n\n```sql\nSELECT month, sum(amount) OVER w AS running, max(amount) OVER w AS best\nFROM sales WHERE shop = 'Центр'\nWINDOW w AS (ORDER BY month)\nORDER BY month;\n-- 1 | 100 | 100\n-- 2 | 250 | 150\n-- 3 | 370 | 150\n```\n\n## Итоги\n- `WITH` делит запрос на именованные шаги; с `DELETE ... RETURNING` внутри он переносит строки одной командой.\n- `WITH RECURSIVE` — начало, `UNION ALL`, шаг; следите за остановкой и кольцами.\n- Оконная функция не сворачивает строки: `OVER (PARTITION BY ... ORDER BY ...)`.\n- `row_number` — без повторов, `rank` — с пропусками, `dense_rank` — без пропусков.\n- Отбор по номеру делают в следующем шаге `WITH`, в `WHERE` окна запрещены.\n- `lag` и `lead` смотрят на соседние строки.\n- Рамка `ROWS BETWEEN` даёт скользящие и накопительные итоги; по умолчанию действует `RANGE` до текущей строки.",
  "tasks": [
   {
    "q": "Найдите клиентов, чья общая сумма заказов больше 1000. Оформите подсчёт сумм отдельным шагом WITH с именем totals, а отбор сделайте в основном запросе.\n\nТаблицы:\norders — заказы. Столбцы:\n- id — целое число, первичный ключ;\n- client — текст, имя клиента;\n- total — целое число, сумма заказа.\n\nВыходные данные:\nСтолбцы: клиент и общая сумма. Сортировка по сумме по убыванию, при равенстве — по клиенту по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH totals AS (\n    SELECT client, sum(total) AS spent\n    FROM orders\n    GROUP BY client\n)\nSELECT client, spent\nFROM totals\nWHERE spent > 1000\nORDER BY spent DESC, client;",
    "method": "После шага totals сумма — обычный столбец, поэтому её можно проверять в WHERE. Без WITH пришлось бы писать HAVING. Проверка в отдельном шаге удобнее, когда к итогам обращаются несколько раз.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, client TEXT, total INTEGER);\nINSERT INTO orders VALUES (1, 'Анна', 700), (2, 'Борис', 1000), (3, 'Анна', 400), (4, 'Вера', 5000);",
      "expected": "Вера|5000\nАнна|1100"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, client TEXT, total INTEGER);\nINSERT INTO orders VALUES (1, 'Глеб', 1001);",
      "expected": "Глеб|1001"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, client TEXT, total INTEGER);\nINSERT INTO orders VALUES (1, 'Зоя', 600), (2, 'Дана', 1200), (3, 'Зоя', 600), (4, 'Ерлан', 999);",
      "expected": "Дана|1200\nЗоя|1200"
     }
    ]
   },
   {
    "q": "Составьте итоговую таблицу забега. Место определяется по времени: чем меньше секунд, тем выше. Участники с одинаковым временем делят одно место, а следующий получает место с пропуском: 1, 2, 2, 4.\n\nТаблицы:\nrunners — участники. Столбцы:\n- id — целое число, первичный ключ;\n- name — текст, имя;\n- seconds — целое число, время.\n\nВыходные данные:\nСтолбцы: место, имя, время. Сортировка по месту, затем по имени по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT rank() OVER (ORDER BY seconds) AS place, name, seconds\nFROM runners\nORDER BY place, name;",
    "method": "Пропуск после равных мест даёт именно rank(). Функция dense_rank() продолжила бы без пропуска, а row_number() раздала бы равным разные номера. Сортировка внутри OVER определяет места, а сортировка в конце — порядок вывода.",
    "tests": [
     {
      "setup": "CREATE TABLE runners (id INTEGER PRIMARY KEY, name TEXT, seconds INTEGER);\nINSERT INTO runners VALUES (1, 'Вера', 62), (2, 'Анна', 60), (3, 'Борис', 62), (4, 'Глеб', 70);",
      "expected": "1|Анна|60\n2|Борис|62\n2|Вера|62\n4|Глеб|70"
     },
     {
      "setup": "CREATE TABLE runners (id INTEGER PRIMARY KEY, name TEXT, seconds INTEGER);\nINSERT INTO runners VALUES (1, 'Дана', 55), (2, 'Ерлан', 55), (3, 'Жан', 56);",
      "expected": "1|Дана|55\n1|Ерлан|55\n3|Жан|56"
     },
     {
      "setup": "CREATE TABLE runners (id INTEGER PRIMARY KEY, name TEXT, seconds INTEGER);\nINSERT INTO runners VALUES (5, 'Зоя', 100);",
      "expected": "1|Зоя|100"
     }
    ]
   },
   {
    "q": "Для витрины нужны два самых дорогих товара из каждой категории. Если цены равны, раньше идёт товар с меньшим id. Если в категории один товар, выведите его одного.\n\nТаблицы:\nproducts — товары. Столбцы:\n- id — целое число, первичный ключ;\n- category — текст, категория;\n- title — текст, название;\n- price — целое число, цена.\n\nВыходные данные:\nСтолбцы: category, title, price. Сортировка по category по возрастанию, внутри категории — в порядке отбора (дорогие первыми).",
    "lang": "sql",
    "starter": "",
    "solution": "WITH ranked AS (\n    SELECT category, title, price,\n           row_number() OVER (PARTITION BY category ORDER BY price DESC, id) AS rn\n    FROM products\n)\nSELECT category, title, price\nFROM ranked\nWHERE rn <= 2\nORDER BY category, rn;",
    "method": "PARTITION BY начинает нумерацию заново в каждой категории. Номер нельзя проверить в том же запросе, поэтому сначала считаем его в WITH, затем отбираем. Нужен row_number: rank при равных ценах мог бы дать три товара.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, category TEXT, title TEXT, price INTEGER);\nINSERT INTO products VALUES (1, 'кухня', 'Нож', 500), (2, 'кухня', 'Плита', 90000), (3, 'кухня', 'Чайник', 9000), (4, 'свет', 'Лампа', 7000);",
      "expected": "кухня|Плита|90000\nкухня|Чайник|9000\nсвет|Лампа|7000"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, category TEXT, title TEXT, price INTEGER);\nINSERT INTO products VALUES (4, 'дом', 'Плед', 100), (2, 'дом', 'Ваза', 100), (3, 'дом', 'Рама', 100);",
      "expected": "дом|Ваза|100\nдом|Рама|100"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, category TEXT, title TEXT, price INTEGER);\nINSERT INTO products VALUES (1, 'Б', 'б1', 1), (2, 'А', 'а1', 5), (3, 'Б', 'б2', 3), (4, 'А', 'а2', 6), (5, 'Б', 'б3', 2);",
      "expected": "А|а2|6\nА|а1|5\nБ|б2|3\nБ|б3|2"
     }
    ]
   },
   {
    "q": "Счётчик электричества записывают раз в месяц нарастающим итогом. Посчитайте расход за каждый месяц: разность с предыдущим показанием этой же квартиры. Для первого показания квартиры расход неизвестен — NULL.\n\nТаблицы:\nmeters — показания. Столбцы:\n- flat — целое число, номер квартиры;\n- month — целое число, номер месяца;\n- value — целое число, показание счётчика.\nПара (flat, month) не повторяется.\n\nВыходные данные:\nСтолбцы: flat, month, расход. Сортировка по flat, затем по month по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT flat, month,\n       value - lag(value) OVER (PARTITION BY flat ORDER BY month) AS used\nFROM meters\nORDER BY flat, month;",
    "method": "lag берёт значение предыдущей строки окна. PARTITION BY flat обязателен: без него первое показание второй квартиры сравнилось бы с последним показанием первой.",
    "tests": [
     {
      "setup": "CREATE TABLE meters (flat INTEGER, month INTEGER, value INTEGER);\nINSERT INTO meters VALUES (1, 1, 100), (1, 2, 180), (2, 1, 50), (2, 2, 50), (1, 3, 300);",
      "expected": "1|1|NULL\n1|2|80\n1|3|120\n2|1|NULL\n2|2|0"
     },
     {
      "setup": "CREATE TABLE meters (flat INTEGER, month INTEGER, value INTEGER);\nINSERT INTO meters VALUES (7, 5, 900);",
      "expected": "7|5|NULL"
     },
     {
      "setup": "CREATE TABLE meters (flat INTEGER, month INTEGER, value INTEGER);\nINSERT INTO meters VALUES (3, 4, 40), (3, 2, 10), (3, 3, 25);",
      "expected": "3|2|NULL\n3|3|15\n3|4|15"
     }
    ]
   },
   {
    "q": "Покажите историю счетов: после каждой операции — остаток. В начале на каждом счёте 0. Пополнения записаны положительными числами, списания — отрицательными.\n\nТаблицы:\noperations — операции. Столбцы:\n- id — целое число, первичный ключ (растёт по времени);\n- account — текст, название счёта;\n- amount — целое число, сумма операции.\n\nВыходные данные:\nСтолбцы: account, id, amount, остаток после операции. Сортировка по account, затем по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT account, id, amount,\n       sum(amount) OVER (PARTITION BY account ORDER BY id ROWS UNBOUNDED PRECEDING) AS balance\nFROM operations\nORDER BY account, id;",
    "method": "Остаток — это сумма всех операций счёта от первой до текущей. PARTITION BY разделяет счета, ORDER BY id задаёт порядок, рамка ROWS UNBOUNDED PRECEDING берёт строки от начала до текущей.",
    "tests": [
     {
      "setup": "CREATE TABLE operations (id INTEGER PRIMARY KEY, account TEXT, amount INTEGER);\nINSERT INTO operations VALUES (1, 'карта', 1000), (2, 'вклад', 500), (3, 'карта', -300), (4, 'карта', 50);",
      "expected": "вклад|2|500|500\nкарта|1|1000|1000\nкарта|3|-300|700\nкарта|4|50|750"
     },
     {
      "setup": "CREATE TABLE operations (id INTEGER PRIMARY KEY, account TEXT, amount INTEGER);\nINSERT INTO operations VALUES (10, 'касса', 5), (9, 'касса', 5), (11, 'касса', -10);",
      "expected": "касса|9|5|5\nкасса|10|5|10\nкасса|11|-10|0"
     },
     {
      "setup": "CREATE TABLE operations (id INTEGER PRIMARY KEY, account TEXT, amount INTEGER);\nINSERT INTO operations VALUES (1, 'Б', -7), (2, 'А', 7);",
      "expected": "А|2|7|7\nБ|1|-7|-7"
     }
    ]
   },
   {
    "q": "График посещений сильно скачет, поэтому его сглаживают: для каждого дня берут среднее за этот день и шесть предыдущих строк.\n\nЧто нужно написать:\nЗапрос PostgreSQL к таблице visits (day DATE, cnt INTEGER; один день — одна строка), который:\n- выводит day, cnt и скользящее среднее cnt под именем avg7;\n- среднее считает оконной функцией avg с сортировкой окна по day и явной рамкой ROWS: 6 строк до текущей и текущая (округлять не обязательно);\n- сортирует результат по day.",
    "lang": "text",
    "starter": "",
    "solution": "SELECT day, cnt,\n       avg(cnt) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS avg7\nFROM visits\nORDER BY day;",
    "method": "Семь дней — это шесть предыдущих строк и текущая, поэтому 6 PRECEDING, а не 7. Рамка считает строки: если какого-то дня нет в таблице, в среднее попадёт более ранний день.",
    "tests": [
     {
      "check": "has(/select\\s+day\\s*,\\s*cnt\\s*,[\\s\\S]*[\\s)](as\\s+)?avg7\\s+from\\s+(public\\.)?visits\\b/i)",
      "label": "Выводятся day, cnt и avg7 из visits"
     },
     {
      "check": "has(/avg\\s*\\(\\s*cnt\\s*\\)\\s*over\\s*(\\w+|\\(\\s*order\\s+by\\s+day(\\s+asc)?\\s+rows\\s+(between\\s+6\\s+preceding\\s+and\\s+current\\s+row|6\\s+preceding)\\s*\\))/i) && has(/\\(\\s*order\\s+by\\s+day(\\s+asc)?\\s+rows\\s+(between\\s+6\\s+preceding\\s+and\\s+current\\s+row|6\\s+preceding)\\s*\\)/i)",
      "label": "Среднее по рамке из семи строк"
     },
     {
      "check": "has(/from\\s+(public\\.)?visits\\b[\\s\\S]*\\border\\s+by\\s+(day|1)(\\s+asc)?\\s*;?\\s*$/i)",
      "label": "Результат отсортирован по day"
     }
    ]
   },
   {
    "q": "Билеты пронумерованы подряд от 1 до самого большого номера, который есть в таблице. Некоторые номера потерялись. Найдите пропущенные номера. Ряд чисел постройте рекурсивным запросом.\n\nТаблицы:\ntickets — билеты. Столбцы:\n- num — целое число от 1 до 500, первичный ключ. В таблице есть хотя бы один билет, и хотя бы один номер пропущен.\n\nВыходные данные:\nОдин столбец — пропущенные номера. Сортировка по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH RECURSIVE numbers AS (\n    SELECT 1 AS n\n    UNION ALL\n    SELECT n + 1 FROM numbers\n    WHERE n < (SELECT max(num) FROM tickets)\n)\nSELECT n\nFROM numbers\nWHERE NOT EXISTS (SELECT 1 FROM tickets WHERE num = n)\nORDER BY n;",
    "method": "Рекурсия начинается с 1 и прибавляет единицу, пока не дойдёт до наибольшего номера. Затем оставляем числа, которых нет в таблице. В PostgreSQL ряд короче построить функцией generate_series, но принцип рекурсии полезно освоить на простом примере.",
    "tests": [
     {
      "setup": "CREATE TABLE tickets (num INTEGER PRIMARY KEY);\nINSERT INTO tickets VALUES (1), (2), (4), (7);",
      "expected": "3\n5\n6"
     },
     {
      "setup": "CREATE TABLE tickets (num INTEGER PRIMARY KEY);\nINSERT INTO tickets VALUES (3);",
      "expected": "1\n2"
     },
     {
      "setup": "CREATE TABLE tickets (num INTEGER PRIMARY KEY);\nINSERT INTO tickets VALUES (2), (3), (4), (5);",
      "expected": "1"
     }
    ]
   },
   {
    "q": "Выведите всех подчинённых сотрудника с id = 1: прямых, подчинённых этих подчинённых и так далее на любую глубину. Самого сотрудника 1 в списке быть не должно. Для каждого укажите уровень: 1 — прямой подчинённый, 2 — подчинённый подчинённого.\n\nТаблицы:\nstaff — сотрудники. Столбцы:\n- id — целое число, первичный ключ;\n- name — текст, имя;\n- boss_id — целое число, id начальника, или NULL. Колец в подчинении нет.\n\nВыходные данные:\nСтолбцы: уровень, имя. Сортировка по уровню, затем по id сотрудника по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH RECURSIVE team AS (\n    SELECT id, name, 1 AS level\n    FROM staff\n    WHERE boss_id = 1\n    UNION ALL\n    SELECT s.id, s.name, t.level + 1\n    FROM staff AS s\n    JOIN team AS t ON s.boss_id = t.id\n)\nSELECT level, name\nFROM team\nORDER BY level, id;",
    "method": "Начало — прямые подчинённые. На каждом шаге присоединяем тех, чей начальник найден на прошлом круге, и увеличиваем уровень. Когда новых сотрудников нет, рекурсия останавливается сама.",
    "tests": [
     {
      "setup": "CREATE TABLE staff (id INTEGER PRIMARY KEY, name TEXT, boss_id INTEGER);\nINSERT INTO staff VALUES (1, 'Дана', NULL), (2, 'Ерлан', 1), (3, 'Жан', 2), (4, 'Зоя', 1), (5, 'Ира', 3);",
      "expected": "1|Ерлан\n1|Зоя\n2|Жан\n3|Ира"
     },
     {
      "setup": "CREATE TABLE staff (id INTEGER PRIMARY KEY, name TEXT, boss_id INTEGER);\nINSERT INTO staff VALUES (9, 'Анна', NULL), (1, 'Борис', 9), (3, 'Вера', 9), (4, 'Глеб', 1);",
      "expected": "1|Глеб"
     },
     {
      "setup": "CREATE TABLE staff (id INTEGER PRIMARY KEY, name TEXT, boss_id INTEGER);\nINSERT INTO staff VALUES (1, 'Кира', NULL), (5, 'Лев', 7), (7, 'Мира', 1), (6, 'Нина', 7);",
      "expected": "1|Мира\n2|Лев\n2|Нина"
     }
    ]
   },
   {
    "q": "Старые записи журнала нужно перенести в архив одной командой, чтобы ни одна строка не потерялась между удалением и вставкой.\n\nЧто нужно написать:\nОдну команду PostgreSQL с WITH:\n- шаг с именем moved удаляет из таблицы events строки, у которых created_at раньше '2025-01-01', и возвращает все их столбцы;\n- основной запрос вставляет эти строки в таблицу events_archive (столбцы у таблиц одинаковые).",
    "lang": "text",
    "starter": "",
    "solution": "WITH moved AS (\n    DELETE FROM events\n    WHERE created_at < '2025-01-01'\n    RETURNING *\n)\nINSERT INTO events_archive\nSELECT * FROM moved;",
    "method": "DELETE ... RETURNING отдаёт удалённые строки, а INSERT ... SELECT сразу их сохраняет. Команда одна, поэтому при любой ошибке отменяется целиком: строки останутся в events.",
    "tests": [
     {
      "check": "has(/^\\s*with\\s+moved\\s+as\\s*(materialized\\s*)?\\(\\s*delete\\s+from\\s+(public\\.)?events\\s+where\\s+(events\\.)?created_at\\s*<\\s*(date\\s*|timestamp\\s*|timestamptz\\s*)?'2025-01-01'/i)",
      "label": "Шаг moved удаляет старые строки из events"
     },
     {
      "check": "has(/returning\\s+(events\\.)?\\*\\s*\\)/i)",
      "label": "Удалённые строки возвращаются целиком"
     },
     {
      "check": "has(/\\)\\s*insert\\s+into\\s+(public\\.)?events_archive\\s*(\\([^)]*\\)\\s*)?select\\s+(moved\\.)?\\*\\s+from\\s+moved\\s*;?\\s*$/i)",
      "label": "Основной запрос вставляет их в events_archive"
     }
    ]
   },
   {
    "q": "Приложение для привычек хранит номера дней, когда пользователь занимался. Найдите все серии занятий без пропусков: когда серия началась, когда закончилась и сколько дней длилась.\n\nТаблицы:\nactivity — занятия. Столбцы:\n- user_id — целое число, номер пользователя;\n- day — целое число, порядковый номер дня.\nПара (user_id, day) не повторяется.\n\nВыходные данные:\nСтолбцы: user_id, первый день серии, последний день серии, длина серии. Сортировка по user_id, затем по первому дню по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH numbered AS (\n    SELECT user_id, day,\n           day - row_number() OVER (PARTITION BY user_id ORDER BY day) AS grp\n    FROM activity\n)\nSELECT user_id, min(day) AS first_day, max(day) AS last_day, count(*) AS days\nFROM numbered\nGROUP BY user_id, grp\nORDER BY user_id, first_day;",
    "method": "Внутри серии и день, и номер строки растут на 1, поэтому их разность постоянна. После пропуска день прыгает дальше номера, и разность меняется. Значит, разность — готовый признак серии, по нему и группируем. Для настоящих дат приём тот же: из даты вычитают номер строки.",
    "tests": [
     {
      "setup": "CREATE TABLE activity (user_id INTEGER, day INTEGER);\nINSERT INTO activity VALUES (1, 3), (1, 4), (1, 5), (1, 8), (2, 1), (2, 2);",
      "expected": "1|3|5|3\n1|8|8|1\n2|1|2|2"
     },
     {
      "setup": "CREATE TABLE activity (user_id INTEGER, day INTEGER);\nINSERT INTO activity VALUES (7, 10);",
      "expected": "7|10|10|1"
     },
     {
      "setup": "CREATE TABLE activity (user_id INTEGER, day INTEGER);\nINSERT INTO activity VALUES (5, 9), (5, 7), (5, 6), (5, 1), (5, 10), (4, 6);",
      "expected": "4|6|6|1\n5|1|1|1\n5|6|7|2\n5|9|10|2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Сколько времени существует CTE, созданный через WITH?",
    "o": [
     "До конца текущей транзакции",
     "До конца того запроса, где он записан",
     "До отключения от базы данных",
     "Пока его не удалят командой DROP"
    ],
    "a": 1,
    "e": "CTE — часть запроса. Чтобы сохранить запрос под именем надолго, создают представление."
   },
   {
    "q": "Из каких частей состоит рекурсивный запрос?",
    "o": [
     "Цикл со счётчиком, тело цикла и команда выхода из него",
     "Два независимых CTE, соединённых через CROSS JOIN",
     "Начальный запрос, UNION ALL и шаг, который обращается к CTE",
     "Основной запрос и функция, которая вызывает его повторно"
    ],
    "a": 2,
    "e": "Начало выполняется один раз, а шаг повторяется, пока находит новые строки."
   },
   {
    "q": "Когда рекурсивный запрос останавливается?",
    "o": [
     "Когда выполнено ровно 100 повторений шага",
     "Когда результат достиг размера исходной таблицы",
     "Когда начальный запрос выполнился второй раз",
     "Когда шаг не вернул ни одной новой строки"
    ],
    "a": 3,
    "e": "Встроенного предела нет, поэтому кольцо в данных или забытое условие приводят к бесконечной работе."
   },
   {
    "q": "Чем sum(amount) OVER (PARTITION BY shop) отличается от суммы с GROUP BY shop?",
    "o": [
     "Сумма считается только по разным значениям",
     "Все исходные строки остаются в результате",
     "В результате остаётся по одной строке на магазин",
     "Сумма считается до выполнения условия WHERE"
    ],
    "a": 1,
    "e": "Окно добавляет итог к каждой строке, а GROUP BY сворачивает группу в одну."
   },
   {
    "q": "Очки: 90, 80, 80, 70. Какие места даст rank() по убыванию?",
    "o": [
     "1, 2, 2, 3",
     "1, 2, 3, 4",
     "1, 2, 2, 4",
     "1, 3, 3, 4"
    ],
    "a": 2,
    "e": "rank() оставляет пропуск после равных мест. Без пропуска работает dense_rank()."
   },
   {
    "q": "Почему нельзя написать WHERE row_number() OVER (...) <= 3?",
    "o": [
     "row_number() возвращает текст, а не число",
     "В WHERE запрещены любые функции",
     "Оконные функции вычисляются после WHERE",
     "row_number() работает только с GROUP BY"
    ],
    "a": 2,
    "e": "Номер вычисляют в CTE или подзапросе, а отбирают в следующем запросе."
   },
   {
    "q": "Что вернёт lag(amount) для первой строки окна?",
    "o": [
     "0",
     "NULL",
     "Значение самой первой строки",
     "Значение последней строки окна"
    ],
    "a": 1,
    "e": "Предыдущей строки нет. Другое значение задаётся третьим аргументом: lag(amount, 1, 0)."
   },
   {
    "q": "Какая рамка нужна для среднего по текущей строке и двум предыдущим?",
    "o": [
     "ROWS BETWEEN 3 PRECEDING AND CURRENT ROW",
     "ROWS BETWEEN CURRENT ROW AND 2 FOLLOWING",
     "ROWS BETWEEN 2 PRECEDING AND CURRENT ROW",
     "ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING"
    ],
    "a": 2,
    "e": "Две строки до текущей и она сама — всего три строки."
   },
   {
    "q": "Какая рамка действует, если в окне есть ORDER BY, а рамка не указана?",
    "o": [
     "ROWS от начала окна ровно до текущей строки",
     "Все строки окна от первой до последней",
     "Только текущая строка без соседних",
     "RANGE от начала окна до текущей строки и равных ей"
    ],
    "a": 3,
    "e": "Поэтому строки с одинаковым значением сортировки получают одинаковый накопительный итог."
   },
   {
    "q": "Что делает WITH moved AS (DELETE ... RETURNING *) INSERT INTO archive SELECT * FROM moved?",
    "o": [
     "Копирует строки в archive, не удаляя их из таблицы",
     "Переносит строки в archive одной неделимой командой",
     "Удаляет строки из archive и вставляет в исходную таблицу",
     "Создаёт таблицу archive и временную таблицу moved"
    ],
    "a": 1,
    "e": "При ошибке отменяется вся команда, поэтому строки не потеряются."
   }
  ]
 },
 {
  "id": "pg-4-1",
  "body": "## Зачем в реляционной базе JSON\nОбычная таблица требует заранее знать все столбцы. Но у некоторых данных набор полей разный: у телефона важны диагональ и память, у чайника — объём и мощность, у футболки — размер и ткань. Можно завести сто столбцов, почти пустых, а можно хранить **изменчивую часть** в одном столбце типа `JSONB`.\n\nВ уроке про `psycopg` вы уже видели этот тип. Теперь разберём его подробно: чтение, поиск, изменение, индексы и язык путей. И главное — когда JSONB помогает, а когда вредит.\n\n**JSON** — текстовая запись данных: объект `{\"ключ\": значение}`, массив `[1, 2]`, строка в двойных кавычках, число, `true`, `false` и `null`. В PostgreSQL для неё есть два типа:\n- `json` хранит **текст как есть**, вместе с пробелами, и разбирает его заново при каждом обращении;\n- `jsonb` хранит данные в **разобранном двоичном виде**: читается быстрее и поддерживает индексы. Пробелы, порядок и повторы ключей не сохраняются.\n\n```sql\nSELECT '{\"b\": 1,   \"a\": 2, \"a\": 3}'::json;    -- {\"b\": 1,   \"a\": 2, \"a\": 3}\nSELECT '{\"b\": 1,   \"a\": 2, \"a\": 3}'::jsonb;   -- {\"a\": 3, \"b\": 1}\n```\nПочти всегда нужен `jsonb`. Неправильный JSON база не примет: `SELECT '{a: 1}'::jsonb;` закончится ошибкой `invalid input syntax for type json`.\n\nВсе примеры урока используют одну таблицу:\n```sql\nCREATE TABLE products (\n    id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    name  TEXT NOT NULL,\n    price INTEGER NOT NULL,\n    attrs JSONB NOT NULL DEFAULT '{}'\n);\nINSERT INTO products (name, price, attrs) VALUES\n  ('Телефон', 90000, '{\"color\": \"black\", \"memory\": 128, \"tags\": [\"5g\", \"nfc\"], \"size\": {\"w\": 7, \"h\": 15}}'),\n  ('Чайник',  12000, '{\"color\": \"white\", \"volume\": 1.7, \"tags\": [\"kitchen\"]}'),\n  ('Планшет', 70000, '{\"color\": \"black\", \"memory\": 256, \"tags\": [\"wifi\"], \"size\": {\"w\": 17, \"h\": 25}}'),\n  ('Кружка',   2000, '{\"color\": null}');\n```\n\n## Чтение: `->` и `->>`\nДва главных оператора отличаются одним символом и типом результата:\n- `attrs -> 'color'` возвращает **jsonb**: строка останется в кавычках;\n- `attrs ->> 'color'` возвращает **text**: обычную строку без кавычек.\n\n```sql\nSELECT name, attrs -> 'color' AS j, attrs ->> 'color' AS t FROM products ORDER BY id;\n--   name   |    j    |   t\n-- ---------+---------+-------\n--  Телефон | \"black\" | black\n--  Чайник  | \"white\" | white\n--  Планшет | \"black\" | black\n--  Кружка  | null    |\n```\nПравило простое: **идём вглубь через `->`, последний шаг делаем через `->>`**. После `->>` уже текст, у него нет ключей, поэтому дальше идти нельзя.\n\n```sql\nSELECT attrs -> 'size' ->> 'w'  FROM products WHERE id = 1;   -- 7\nSELECT attrs -> 'tags' ->> 0    FROM products WHERE id = 1;   -- 5g    (элементы массива считаются с нуля)\nSELECT attrs -> 'tags' ->> -1   FROM products WHERE id = 1;   -- nfc   (первый с конца)\nSELECT attrs #>> '{size,w}'     FROM products WHERE id = 1;   -- 7     (путь одной строкой)\n```\nЕщё есть запись с квадратными скобками: `attrs['size']['w']`. Она появилась в PostgreSQL 14 и возвращает `jsonb`.\n\n### Числа нужно приводить к типу\nРезультат `->>` — всегда текст, поэтому сравнивать его с числом нельзя:\n```sql\nSELECT name FROM products WHERE attrs ->> 'memory' > 200;\n-- ERROR:  operator does not exist: text > integer\nSELECT name FROM products WHERE (attrs ->> 'memory')::int > 200;   -- Планшет\n```\nСкобки обязательны: `::` сильнее `->>`, и без скобок PostgreSQL попытается привести к числу слово `'memory'`. Стандартная запись `CAST(attrs ->> 'memory' AS INTEGER)` делает то же самое и от этой ловушки свободна.\n\n### Нет ключа и ключ со значением null\nЕсли ключа нет, оба оператора дают SQL `NULL`, ошибки не будет. А если ключ есть и в нём JSON `null`, то `->` вернёт jsonb-значение `null`, а `->>` — снова `NULL`. Поэтому `attrs ->> 'color' IS NULL` не отличает «нет ключа» от «ключ равен null». Опечатка в имени ключа тоже молча даёт `NULL` — это частая причина «пустых» отчётов.\n\n## Поиск: `@>` и `?`\nОператор `@>` («содержит») проверяет, что документ слева включает всё, что написано справа:\n```sql\nSELECT name FROM products WHERE attrs @> '{\"color\": \"black\"}' ORDER BY id;    -- Телефон, Планшет\nSELECT name FROM products WHERE attrs @> '{\"tags\": [\"nfc\"]}';                 -- Телефон\nSELECT name FROM products WHERE attrs @> '{\"size\": {\"w\": 17}}';               -- Планшет\n```\nМожно искать сразу по нескольким ключам и на любой глубине, но путь пишется **с самого верха**: `attrs @> '{\"w\": 17}'` ничего не найдёт, потому что `w` лежит внутри `size`. Типы тоже важны: `{\"memory\": \"128\"}` и `{\"memory\": 128}` — разные значения.\n\nОператор `?` проверяет, есть ли **ключ на верхнем уровне** (для массива — строка среди элементов):\n```sql\nSELECT name FROM products WHERE attrs ? 'volume';                     -- Чайник\nSELECT name FROM products WHERE attrs ?| array['volume', 'memory'] ORDER BY id;   -- хотя бы один ключ: Телефон, Чайник, Планшет\nSELECT name FROM products WHERE attrs ?& array['memory', 'size'] ORDER BY id;     -- все ключи: Телефон, Планшет\nSELECT name FROM products WHERE attrs -> 'tags' ? 'wifi';             -- Планшет\n```\nИменно `?` отличает отсутствие ключа от `null`: у кружки `attrs ? 'color'` истинно.\n\n> В psycopg знак `?` пишется как обычно, а вот символ `%` в тексте запроса с параметрами удваивают.\n\n## Изменение JSONB\nОператоры и функции ничего не меняют «на месте»: они возвращают **новый документ**, который нужно записать через `UPDATE`.\n\n### Слияние `||`\n```sql\nUPDATE products SET attrs = attrs || '{\"color\": \"red\", \"sale\": true}' WHERE id = 2;\nSELECT attrs FROM products WHERE id = 2;\n-- {\"sale\": true, \"tags\": [\"kitchen\"], \"color\": \"red\", \"volume\": 1.7}\n```\nНовые ключи добавились, совпавшие заменились. Слияние **поверхностное**: вложенный объект заменяется целиком, а не дополняется.\n```sql\nSELECT '{\"size\": {\"w\": 7, \"h\": 15}}'::jsonb || '{\"size\": {\"w\": 8}}';   -- {\"size\": {\"w\": 8}}   высота пропала!\n```\n\n### Точечная замена `jsonb_set`\nЧтобы изменить значение внутри, используют `jsonb_set(документ, путь, новое_значение)`. Путь — массив строк, новое значение имеет тип `jsonb`:\n```sql\nUPDATE products SET attrs = jsonb_set(attrs, '{size,w}', '8') WHERE id = 1;\nSELECT attrs -> 'size' FROM products WHERE id = 1;    -- {\"h\": 15, \"w\": 8}\nSELECT jsonb_set('{\"a\": 1}', '{b}', '\"new\"');         -- {\"a\": 1, \"b\": \"new\"}   ключ создан\nSELECT jsonb_set('{\"a\": 1}', '{x,y}', '5');           -- {\"a\": 1}               промежуточного x нет — ничего не изменилось\n```\nСтрока как JSON требует двойных кавычек **внутри** одинарных: `'\"new\"'`. Из переменной или столбца её делает функция `to_jsonb(значение)`.\n\n> Ловушка: если новое значение равно SQL `NULL`, функция `jsonb_set` вернёт `NULL` — и весь документ пропадёт. Защитите значение через `COALESCE`.\n\n### Удаление и счётчик\n```sql\nSELECT '{\"a\": 1, \"b\": 2}'::jsonb - 'a';                 -- {\"b\": 2}\nSELECT '{\"s\": {\"w\": 1, \"h\": 2}}'::jsonb #- '{s,w}';     -- {\"s\": {\"h\": 2}}\nUPDATE products\nSET attrs = jsonb_set(attrs, '{views}', to_jsonb(COALESCE((attrs ->> 'views')::int, 0) + 1))\nWHERE id = 3\nRETURNING attrs ->> 'views';                             -- 1\n```\nПри любом изменении PostgreSQL записывает **новую версию всей строки**. Менять один счётчик в документе на 200 килобайт дорого: счётчику место в отдельном столбце.\n\n## Собрать и развернуть JSON\nДля ответа веб-сервиса удобно собрать JSON прямо в запросе:\n```sql\nSELECT jsonb_build_object('name', name, 'price', price) FROM products WHERE id = 4;   -- {\"name\": \"Кружка\", \"price\": 2000}\nSELECT jsonb_agg(name ORDER BY id) FROM products;     -- [\"Телефон\", \"Чайник\", \"Планшет\", \"Кружка\"]\n```\nОбратное действие — превратить части документа в строки таблицы:\n```sql\nSELECT p.name, t.tag\nFROM products AS p CROSS JOIN LATERAL jsonb_array_elements_text(p.attrs -> 'tags') AS t(tag)\nORDER BY p.id, t.tag;\n--   name   |   tag\n-- ---------+---------\n--  Телефон | 5g\n--  Телефон | nfc\n--  Чайник  | kitchen\n--  Планшет | wifi\n\nSELECT key, value FROM jsonb_each_text('{\"w\": 7, \"h\": 15}');    -- две строки: h | 15 и w | 7\nSELECT jsonb_object_keys('{\"w\": 7, \"h\": 15}');                   -- две строки: h и w\nSELECT jsonb_typeof('[1, 2]'), jsonb_array_length('[1, 2]');     -- array | 2\n```\nКружка в первом запросе не появилась: у неё нет тегов. Чтобы её сохранить, пишут `LEFT JOIN LATERAL ... ON true`.\n\n## Индекс GIN\nБез индекса поиск по `@>` читает всю таблицу и разбирает каждый документ. **GIN** — «перевёрнутый» индекс: он разбирает документ на части и для каждой части хранит список строк, где она встречается. Как предметный указатель в книге: слово и номера страниц.\n```sql\nCREATE INDEX products_attrs_idx ON products USING GIN (attrs);\n```\nТакой индекс помогает операторам `@>`, `?`, `?|`, `?&`, а также `@?` и `@@`. Есть второй вариант — класс операторов `jsonb_path_ops`:\n```sql\nCREATE INDEX products_attrs_path_idx ON products USING GIN (attrs jsonb_path_ops);\n```\nОн обычно меньше и быстрее для `@>`, но **не поддерживает** проверку ключей `?`.\n\nГлавная ошибка: сделать GIN и писать `WHERE attrs ->> 'color' = 'black'`. Оператор `->>` с последующим `=` этот индекс не использует. Есть два выхода: переписать условие через `@>` или создать обычный индекс по выражению для одного часто нужного ключа:\n```sql\nCREATE INDEX products_color_idx ON products ((attrs ->> 'color'));\n```\nДвойные скобки обязательны: внешние — список столбцов, внутренние — выражение. Такой индекс маленький, быстрый и умеет ещё сортировку и сравнения.\n\n## jsonpath\n**jsonpath** — язык путей внутри JSON, похожий на XPath для XML. `$` — корень документа, `.key` — ключ, `[*]` — все элементы массива, `? (условие)` — фильтр, `@` — текущий элемент.\n```sql\nCREATE TABLE orders (id INTEGER PRIMARY KEY, doc JSONB NOT NULL);\nINSERT INTO orders VALUES\n  (1, '{\"items\": [{\"sku\": \"A1\", \"price\": 300, \"qty\": 2}, {\"sku\": \"B2\", \"price\": 900, \"qty\": 1}]}'),\n  (2, '{\"items\": [{\"sku\": \"C3\", \"price\": 100, \"qty\": 5}]}');\n\nSELECT id, jsonb_path_query(doc, '$.items[*].sku') AS sku FROM orders ORDER BY id;\n--  id | sku\n-- ----+------\n--   1 | \"A1\"\n--   1 | \"B2\"\n--   2 | \"C3\"\n\nSELECT jsonb_path_query_array(doc, '$.items[*] ? (@.price > 200).sku') FROM orders WHERE id = 1;   -- [\"A1\", \"B2\"]\nSELECT jsonb_path_query_first(doc, '$.items[0].price') FROM orders WHERE id = 2;                   -- 100\nSELECT id FROM orders WHERE doc @? '$.items[*] ? (@.price > 500)';                                  -- 1\nSELECT id FROM orders WHERE doc @@ '$.items[0].qty == 5';                                          -- 2\n```\nОператор `@?` отвечает «нашёлся ли хоть один элемент», а `@@` — «чему равно условие пути». Равенство в jsonpath пишется двумя знаками `==`, «и» — `&&`, «или» — `||`. `jsonb_path_query` возвращает **ноль или много строк**, поэтому в списке `SELECT` может размножить или убрать строки результата.\n\nЗначения из программы не вклеивают в путь, а передают третьим аргументом:\n```sql\nSELECT jsonb_path_query_array(doc, '$.items[*] ? (@.price > $min).sku', '{\"min\": 500}')\nFROM orders WHERE id = 1;                                                    -- [\"B2\"]\n```\nФункция `JSON_TABLE`, которая превращает документ сразу в таблицу, появилась в PostgreSQL 17; в 16 используйте `jsonb_array_elements`.\n\n## Когда JSONB, а когда столбцы\nСтолбец даёт то, чего у ключа внутри JSON нет: тип, `NOT NULL`, внешний ключ, точную статистику для планировщика и понятную структуру.\n\nВыбирайте **столбцы**, если:\n- поле есть почти у каждой строки;\n- по нему фильтруют, сортируют, соединяют таблицы или считают суммы;\n- нужны ограничения: уникальность, проверка, ссылка на другую таблицу.\n\nВыбирайте **JSONB**, если:\n- набор полей разный и меняется без вашего участия;\n- документ пришёл из внешнего сервиса и его нужно сохранить целиком;\n- это настройки, которые читают и пишут одним куском.\n\nОбычно побеждает **смешанный** вариант: главное — в столбцах, остальное — в `attrs`. Если ключ стал важным, его выносят. Можно даже автоматически, вычисляемым столбцом:\n```sql\nALTER TABLE products ADD COLUMN color TEXT GENERATED ALWAYS AS (attrs ->> 'color') STORED;\nSELECT name, color FROM products WHERE color = 'black' ORDER BY id;   -- Телефон, Планшет\n```\nА минимальный порядок внутри документа держит `CHECK`:\n```sql\nALTER TABLE products ADD CHECK (jsonb_typeof(attrs) = 'object');\n```\n\n## Итоги\n- `jsonb` хранит разобранный документ и поддерживает индексы; `json` — просто текст.\n- `->` возвращает jsonb, `->>` — text; для чисел нужно приведение: `(attrs ->> 'memory')::int`.\n- `@>` ищет по содержимому с верхнего уровня, `?` проверяет наличие ключа.\n- `||` сливает поверхностно, `jsonb_set` меняет по пути, `-` и `#-` удаляют.\n- GIN ускоряет `@>` и `?`, но не `->> ... =`; для одного ключа берут индекс по выражению.\n- jsonpath удобен для условий по элементам массивов.\n- Постоянные и важные поля — в столбцы, изменчивые — в JSONB.",
  "tasks": [
   {
    "q": "У каждого товара характеристики лежат в JSON-документе attrs. Выведите название товара и его цвет обычным текстом, без кавычек.\n\nТаблицы:\nproducts — товары: id (целое число), name (текст), attrs (JSONB, объект; ключ color — строка, может отсутствовать).\n\nВыходные данные:\nСтолбцы: name, цвет. Если цвета нет — NULL. Порядок: по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name, attrs ->> 'color' AS color\nFROM products\nORDER BY id;",
    "method": "Нужен текст, поэтому оператор с двумя стрелками. Одна стрелка вернула бы JSON-значение в кавычках. Если ключа нет, результат — NULL, а не ошибка.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, attrs JSONB);\nINSERT INTO products VALUES (1, 'Телефон', '{\"color\": \"black\", \"memory\": 128}'), (2, 'Чайник', '{\"color\": \"white\"}');",
      "expected": "Телефон|black\nЧайник|white"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, attrs JSONB);\nINSERT INTO products VALUES (3, 'Кружка', '{\"volume\": 300}'), (1, 'Стол', '{\"color\": \"brown\"}');",
      "expected": "Стол|brown\nКружка|NULL"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, attrs JSONB);\nINSERT INTO products VALUES (7, 'Лампа', '{}');",
      "expected": "Лампа|NULL"
     }
    ]
   },
   {
    "q": "Найдите клиентов из нужного города с большим числом бонусов. Город лежит внутри вложенного объекта address, бонусы — на верхнем уровне документа.\n\nТаблицы:\nclients — клиенты: id (целое число), name (текст), data (JSONB). Пример документа: {\"address\": {\"city\": \"Алматы\", \"street\": \"Абая\"}, \"bonus\": 120}. Все эти ключи есть в каждом документе, bonus — целое число.\n\nВыходные данные:\nСтолбцы: name и bonus. Только клиенты из города «Алматы», у которых bonus не меньше 100. Порядок: по бонусам по убыванию, при равенстве — по name.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name, CAST(data ->> 'bonus' AS INTEGER) AS bonus\nFROM clients\nWHERE data -> 'address' ->> 'city' = 'Алматы'\n  AND CAST(data ->> 'bonus' AS INTEGER) >= 100\nORDER BY bonus DESC, name;",
    "method": "Вглубь идём одной стрелкой, последний шаг — двумя. Результат двойной стрелки в PostgreSQL — текст, поэтому перед сравнением и сортировкой приводим его к целому числу. Без приведения строка «90» оказалась бы больше строки «100».",
    "tests": [
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT, data JSONB);\nINSERT INTO clients VALUES (1, 'Анна', '{\"address\": {\"city\": \"Алматы\", \"street\": \"Абая\"}, \"bonus\": 120}'), (2, 'Борис', '{\"address\": {\"city\": \"Астана\", \"street\": \"Сауран\"}, \"bonus\": 500}'), (3, 'Вера', '{\"address\": {\"city\": \"Алматы\", \"street\": \"Сатпаева\"}, \"bonus\": 1000}'), (4, 'Глеб', '{\"address\": {\"city\": \"Алматы\", \"street\": \"Абая\"}, \"bonus\": 90}');",
      "expected": "Вера|1000\nАнна|120"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT, data JSONB);\nINSERT INTO clients VALUES (1, 'Яна', '{\"address\": {\"city\": \"Алматы\", \"street\": \"Абая\"}, \"bonus\": 100}'), (2, 'Денис', '{\"address\": {\"city\": \"Алматы\", \"street\": \"Абая\"}, \"bonus\": 100}');",
      "expected": "Денис|100\nЯна|100"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT, data JSONB);\nINSERT INTO clients VALUES (1, 'Игорь', '{\"address\": {\"city\": \"Алматы\", \"street\": \"Абая\"}, \"bonus\": 99}'), (2, 'Лена', '{\"address\": {\"city\": \"Алматы\", \"street\": \"Абая\"}, \"bonus\": 101}');",
      "expected": "Лена|101"
     }
    ]
   },
   {
    "q": "Напишите запрос PostgreSQL, который находит чёрные товары оператором «содержит», чтобы мог работать индекс GIN.\n\nЧто нужно написать:\nОдин запрос SELECT к таблице products: столбец name, условие — документ attrs содержит ключ color со значением black (маленькими буквами). Операторы -> и ->> не используйте.",
    "lang": "text",
    "starter": "",
    "solution": "SELECT name FROM products WHERE attrs @> '{\"color\": \"black\"}';",
    "method": "Справа от @> стоит JSON-документ в одинарных кавычках, внутри него ключи и строки — в двойных. Условие attrs ->> 'color' = 'black' вернуло бы те же строки, но GIN по столбцу attrs для него бесполезен.",
    "tests": [
     {
      "check": "has(/^\\s*select\\s+(\\w+\\.)?name\\s+from\\s+(public\\.)?products\\b/i)",
      "label": "Выбирается name из products"
     },
     {
      "check": "has(/WHERE\\s+\\(?\\s*(\\w+\\.)?attrs\\s*@>\\s*(jsonb\\s*)?'\\s*\\{\\s*\"color\"\\s*:\\s*\"black\"\\s*\\}\\s*'/i)&&has(/\"color\"\\s*:\\s*\"black\"/)",
      "label": "Условие с оператором @> и документом {\"color\": \"black\"}"
     },
     {
      "check": "has(/@>/)&&!has(/->/)",
      "label": "Операторов -> и ->> нет"
     }
    ]
   },
   {
    "q": "Найдите товары, для которых не заполнена гарантия: ключа warranty нет в документе. Такие товары нужно отправить на проверку.\n\nТаблицы:\nproducts — товары: id (целое число), name (текст), price (целое число), attrs (JSONB, объект; ключ warranty — целое число месяцев, если он есть, то не равен null).\n\nВыходные данные:\nСтолбцы: id, name. Только товары без ключа warranty. Порядок: по цене по убыванию, при равной цене — по id. В каждом примере найдётся хотя бы один товар.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT id, name\nFROM products\nWHERE attrs ->> 'warranty' IS NULL\nORDER BY price DESC, id;",
    "method": "Для отсутствующего ключа обе стрелки дают NULL, значит, подходит проверка IS NULL. В PostgreSQL можно написать точнее: NOT (attrs ? 'warranty') — эта проверка отличает отсутствие ключа от значения null. Товар с гарантией 0 месяцев в ответ не попадает: ноль — это значение.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER, attrs JSONB);\nINSERT INTO products VALUES (1, 'Телефон', 90000, '{\"warranty\": 12}'), (2, 'Чехол', 1500, '{\"color\": \"red\"}'), (3, 'Кабель', 2500, '{}');",
      "expected": "3|Кабель\n2|Чехол"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER, attrs JSONB);\nINSERT INTO products VALUES (1, 'Лампа', 700, '{\"warranty\": 0}'), (2, 'Свеча', 700, '{\"power\": 5}');",
      "expected": "2|Свеча"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER, attrs JSONB);\nINSERT INTO products VALUES (9, 'Ручка', 100, '{\"color\": \"blue\"}'), (4, 'Блокнот', 100, '{\"pages\": 48}'), (5, 'Весы', 9000, '{\"warranty\": 24}');",
      "expected": "4|Блокнот\n9|Ручка"
     }
    ]
   },
   {
    "q": "Напишите команду PostgreSQL, которая меняет одно значение внутри документа, не трогая остальные.\n\nЧто нужно написать:\nОдин UPDATE таблицы products для строки с id = 5: функцией jsonb_set замените в столбце attrs значение по пути size, w (ключ w внутри объекта size) на число 20.",
    "lang": "text",
    "starter": "",
    "solution": "UPDATE products\nSET attrs = jsonb_set(attrs, '{size,w}', '20')\nWHERE id = 5;",
    "method": "jsonb_set получает документ, путь и новое JSON-значение и возвращает изменённый документ, который мы записываем обратно. Слияние attrs || '{\"size\": {\"w\": 20}}' стёрло бы остальные ключи внутри size. Без WHERE изменились бы все товары.",
    "tests": [
     {
      "check": "has(/^\\s*update\\s+(only\\s+)?(public\\.)?products\\s+(as\\s+\\w+\\s+|\\w+\\s+)?set\\s+attrs\\s*=\\s*jsonb_set\\s*\\(\\s*(\\w+\\.)?attrs\\s*,/i)",
      "label": "UPDATE products и attrs = jsonb_set(attrs, ...)"
     },
     {
      "check": "has(/jsonb_set\\s*\\(\\s*(\\w+\\.)?attrs\\s*,\\s*('\\s*\\{\\s*\"?size\"?\\s*,\\s*\"?w\"?\\s*\\}\\s*'(::text\\[\\])?|array\\s*\\[\\s*'size'\\s*,\\s*'w'\\s*\\])\\s*,\\s*('\\s*20\\s*'(::jsonb)?|to_jsonb\\s*\\(\\s*20\\s*\\))\\s*(,\\s*(true|false)\\s*)?\\)/i)&&has(/\\{\\s*\"?size\"?\\s*,\\s*\"?w\"?\\s*\\}|'size'\\s*,\\s*'w'/)",
      "label": "Путь {size,w} и новое значение 20"
     },
     {
      "check": "has(/\\)\\s*where\\s+(\\w+\\.)?id\\s*=\\s*5\\s*(returning\\s+[^;]+)?;?\\s*$/i)",
      "label": "Меняется только строка с id = 5"
     }
    ]
   },
   {
    "q": "Смоделируйте оператор PostgreSQL «a || b» для объектов jsonb и последующее удаление ключа. Слияние поверхностное: ключи из b заменяют одноимённые ключи a целиком, вложенные объекты не объединяются.\n\nВходные данные:\nПервая строка — JSON-объект a. Вторая строка — JSON-объект b. Третья строка — имя ключа, который нужно удалить после слияния, или знак «-», если удалять ничего не нужно. Если такого ключа нет, ничего не происходит.\n\nВыходные данные:\nОдна строка — получившийся объект в формате JSON. Ключи верхнего уровня и вложенных объектов отсортированы по алфавиту (json.dumps с sort_keys=True и ensure_ascii=False).",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\na = json.loads(input())\nb = json.loads(input())\nkey = input()\n\nresult = dict(a)\nresult.update(b)\nif key != \"-\":\n    result.pop(key, None)\nprint(json.dumps(result, ensure_ascii=False, sort_keys=True))",
    "method": "Метод update как раз поверхностный: он заменяет значение ключа целиком. pop со вторым аргументом None не падает, если ключа нет, — так же ведёт себя оператор «минус» в PostgreSQL. Настоящий jsonb упорядочивает ключи сначала по длине, а потом по байтам; здесь для простоты алфавитный порядок.",
    "tests": [
     {
      "input": "{\"color\": \"red\", \"size\": {\"w\": 7, \"h\": 15}}\n{\"size\": {\"w\": 8}, \"sale\": true}\n-",
      "expected": "{\"color\": \"red\", \"sale\": true, \"size\": {\"w\": 8}}"
     },
     {
      "input": "{\"a\": 1, \"b\": 2}\n{\"b\": 3}\na",
      "expected": "{\"b\": 3}"
     },
     {
      "input": "{\"имя\": \"Анна\"}\n{}\nвозраст",
      "expected": "{\"имя\": \"Анна\"}"
     }
    ]
   },
   {
    "q": "Напишите команду PostgreSQL для индекса, который ускоряет поиск по всему документу оператором @> и занимает меньше места, чем GIN по умолчанию.\n\nЧто нужно написать:\nОдну команду CREATE INDEX: имя индекса products_attrs_gin, таблица products, метод GIN, столбец attrs с классом операторов jsonb_path_ops.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE INDEX products_attrs_gin ON products USING GIN (attrs jsonb_path_ops);",
    "method": "Метод индекса указывают после USING, а класс операторов — сразу после столбца внутри скобок. jsonb_path_ops хорош для @>, но не умеет проверять ключи оператором ?.",
    "tests": [
     {
      "check": "has(/^\\s*create\\s+index\\s+(concurrently\\s+)?(if\\s+not\\s+exists\\s+)?products_attrs_gin\\s+on\\s/i)",
      "label": "Создаётся индекс products_attrs_gin"
     },
     {
      "check": "has(/\\son\\s+(only\\s+)?(public\\.)?products\\s+using\\s+gin\\s*\\(/i)",
      "label": "Таблица products и метод GIN"
     },
     {
      "check": "has(/\\(\\s*attrs\\s+jsonb_path_ops\\s*\\)\\s*;?\\s*$/i)",
      "label": "Столбец attrs с классом jsonb_path_ops"
     }
    ]
   },
   {
    "q": "Команда решила, что город нужен в каждом отчёте, и выносит его из JSON в обычный столбец. Добавьте в таблицу столбец city типа TEXT, заполните его из документа и посчитайте клиентов по городам.\n\nТаблицы:\nclients — клиенты: id (целое число), name (текст), data (JSONB, объект; ключ city — строка, может отсутствовать). Столбца city в таблице ещё нет.\n\nВыходные данные:\nПоследний запрос выводит столбцы: city, число клиентов. Если города нет, в столбце city должно быть значение «не указан». Порядок: по числу клиентов по убыванию, затем по city.",
    "lang": "sql",
    "starter": "",
    "solution": "ALTER TABLE clients ADD COLUMN city TEXT;\nUPDATE clients SET city = COALESCE(data ->> 'city', 'не указан');\nSELECT city, COUNT(*) AS cnt\nFROM clients\nGROUP BY city\nORDER BY cnt DESC, city;",
    "method": "Это обычная миграция: добавить столбец, заполнить его из документа, дальше работать со столбцом. COALESCE подставляет текст вместо NULL. В реальном проекте после этого столбцу дают ограничение NOT NULL и индекс, а программу учат писать город сразу в столбец.",
    "tests": [
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT, data JSONB);\nINSERT INTO clients VALUES (1, 'Анна', '{\"city\": \"Астана\"}'), (2, 'Борис', '{\"city\": \"Алматы\"}'), (3, 'Вера', '{\"city\": \"Алматы\", \"vip\": true}'), (4, 'Глеб', '{}');",
      "expected": "Алматы|2\nАстана|1\nне указан|1"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT, data JSONB);\nINSERT INTO clients VALUES (1, 'Дина', '{\"vip\": false}'), (2, 'Егор', '{}');",
      "expected": "не указан|2"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT, data JSONB);\nINSERT INTO clients VALUES (5, 'Жанна', '{\"city\": \"Семей\"}'), (6, 'Захар', '{\"city\": \"Актау\"}');",
      "expected": "Актау|1\nСемей|1"
     }
    ]
   },
   {
    "q": "Смоделируйте индекс GIN. Для каждой пары «ключ=значение» индекс хранит множество номеров строк, где она встретилась. Запрос «содержит все пары» — это пересечение таких множеств.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100), количество документов. Далее n строк — плоские JSON-объекты со строковыми значениями; номера строк таблицы идут с 1. Последняя строка — JSON-объект запроса (хотя бы один ключ, значения — строки).\n\nВыходные данные:\nПервая строка — сколько разных пар «ключ=значение» попало в индекс. Вторая строка — номера подходящих документов по возрастанию через пробел или слово «нет», если таких документов нет.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nn = int(input())\nindex = {}\nfor row in range(1, n + 1):\n    doc = json.loads(input())\n    for pair in doc.items():\n        index.setdefault(pair, set()).add(row)\n\nquery = json.loads(input())\nfound = set(range(1, n + 1))\nfor pair in query.items():\n    found = found & index.get(pair, set())\n\nprint(len(index))\nprint(*sorted(found) if found else [\"нет\"])",
    "method": "Пара (ключ, значение) — кортеж, поэтому может быть ключом словаря. При поиске документы заново не читаются: берём готовые множества и пересекаем. Если пары нет в индексе, множество пустое и ответ пуст. По той же причине настоящий GIN быстро отвечает на условие с @>, но замедляет вставку: один документ добавляет в индекс много записей.",
    "tests": [
     {
      "input": "3\n{\"color\": \"black\", \"os\": \"android\"}\n{\"color\": \"white\", \"os\": \"android\"}\n{\"color\": \"black\", \"os\": \"ios\"}\n{\"color\": \"black\", \"os\": \"android\"}",
      "expected": "4\n1"
     },
     {
      "input": "2\n{\"size\": \"m\"}\n{\"size\": \"m\", \"color\": \"red\"}\n{\"size\": \"m\"}",
      "expected": "2\n1 2"
     },
     {
      "input": "2\n{\"a\": \"1\"}\n{\"b\": \"1\"}\n{\"a\": \"2\"}",
      "expected": "2\nнет"
     }
    ]
   },
   {
    "q": "Сделайте маленький исполнитель путей jsonpath. Путь начинается со знака «$», затем идут шаги двух видов: «.имя» — взять ключ объекта и «[*]» — взять все элементы массива. Если у объекта нет ключа или значение не того вида (ключ у массива или числа, «[*]» не у массива), такая ветка просто ничего не даёт.\n\nВходные данные:\nПервая строка — JSON-документ. Вторая строка — путь, например $.items[*].price. Имена состоят из латинских букв, цифр и подчёркиваний.\n\nВыходные данные:\nКаждое найденное значение — на отдельной строке в формате JSON (json.dumps с ensure_ascii=False), в порядке обхода документа. Если ничего не найдено — слово «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport re\n\ndoc = json.loads(input())\npath = input()\n\ncurrent = [doc]\nfor step in re.findall(r\"\\.\\w+|\\[\\*\\]\", path[1:]):\n    following = []\n    for value in current:\n        if step == \"[*]\":\n            if isinstance(value, list):\n                following.extend(value)\n        elif isinstance(value, dict) and step[1:] in value:\n            following.append(value[step[1:]])\n    current = following\n\nif current:\n    for value in current:\n        print(json.dumps(value, ensure_ascii=False))\nelse:\n    print(\"пусто\")",
    "method": "На каждом шаге храним список текущих значений. Шаг превращает его в новый список: ключ даёт не больше одного значения, а «[*]» может дать много. Поэтому jsonb_path_query тоже возвращает ноль, одну или много строк. Настоящий jsonpath в мягком режиме чуть добрее: он сам разворачивает массив, если к нему применили ключ.",
    "tests": [
     {
      "input": "{\"items\": [{\"sku\": \"A1\", \"price\": 300}, {\"sku\": \"B2\"}, {\"sku\": \"C3\", \"price\": 50}]}\n$.items[*].price",
      "expected": "300\n50"
     },
     {
      "input": "{\"user\": {\"name\": \"Анна\", \"tags\": [\"vip\", \"new\"]}}\n$.user.tags",
      "expected": "[\"vip\", \"new\"]"
     },
     {
      "input": "{\"items\": {\"price\": 5}}\n$.items[*].price",
      "expected": "пусто"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем результат attrs -> 'color' отличается от attrs ->> 'color'?",
    "o": [
     "Первый имеет тип jsonb, второй — text",
     "Первый имеет тип text, второй — jsonb",
     "Первый ищет ключ на любой глубине",
     "Второй меняет документ, первый только читает"
    ],
    "a": 0,
    "e": "Одна стрелка возвращает JSON-значение (строка в кавычках), две стрелки — обычный текст."
   },
   {
    "q": "Почему запрос WHERE attrs ->> 'memory' > 200 заканчивается ошибкой?",
    "o": [
     "Слева текст, справа число, нужно приведение типа",
     "Для чисел нужна одна стрелка, а не две",
     "В условии WHERE нельзя обращаться к JSONB",
     "Сравнение разрешено только при наличии индекса"
    ],
    "a": 0,
    "e": "Оператор ->> всегда даёт text. Правильно: (attrs ->> 'memory')::int > 200."
   },
   {
    "q": "Документ равен {\"size\": {\"w\": 17}}. Какое условие его найдёт?",
    "o": [
     "attrs @> '{\"w\": 17}'",
     "attrs @> '{\"size\": 17}'",
     "attrs ? 'w'",
     "attrs @> '{\"size\": {\"w\": 17}}'"
    ],
    "a": 3,
    "e": "Оператор @> сравнивает структуру с верхнего уровня, а ? видит только ключи верхнего уровня."
   },
   {
    "q": "Чему равно '{\"s\": {\"a\": 1, \"b\": 2}}'::jsonb || '{\"s\": {\"a\": 5}}'?",
    "o": [
     "{\"s\": {\"a\": 5, \"b\": 2}}",
     "{\"s\": {\"a\": 1, \"b\": 2}}",
     "{\"s\": {\"a\": 5}}",
     "{\"s\": [1, 2, 5]}"
    ],
    "a": 2,
    "e": "Слияние поверхностное: вложенный объект заменяется целиком, поэтому ключ b пропал."
   },
   {
    "q": "Какая функция меняет значение по пути {size,w}, сохраняя остальные ключи?",
    "o": [
     "jsonb_each",
     "jsonb_set",
     "jsonb_typeof",
     "jsonb_agg"
    ],
    "a": 1,
    "e": "jsonb_set(документ, путь, значение) возвращает документ с изменённым значением по указанному пути."
   },
   {
    "q": "На таблице есть только GIN-индекс по столбцу attrs. Какое условие сможет его использовать?",
    "o": [
     "attrs @> '{\"color\": \"black\"}'",
     "attrs ->> 'color' = 'black'",
     "lower(attrs ->> 'color') = 'black'",
     "attrs -> 'color' = '\"black\"'"
    ],
    "a": 0,
    "e": "GIN по jsonb обслуживает операторы @>, ?, ?|, ?&, @? и @@. Для ->> нужен отдельный индекс по выражению."
   },
   {
    "q": "Чего не умеет GIN-индекс с классом jsonb_path_ops?",
    "o": [
     "Ускорять проверку наличия ключа оператором ?",
     "Ускорять поиск по вложенным объектам",
     "Ускорять поиск оператором @>",
     "Работать со столбцом типа jsonb"
    ],
    "a": 0,
    "e": "jsonb_path_ops обычно меньше и быстрее для @>, но операторы проверки ключей не поддерживает."
   },
   {
    "q": "Что вернёт attrs ->> 'colour', если такого ключа в документе нет?",
    "o": [
     "Значение NULL без ошибки",
     "Ошибку «key does not exist»",
     "Пустую строку",
     "Текст «null»"
    ],
    "a": 0,
    "e": "Отсутствие ключа — не ошибка, поэтому опечатки в именах ключей легко не заметить."
   },
   {
    "q": "Что означает путь $.items[*] ? (@.price > 500) в jsonpath?",
    "o": [
     "Первые 500 элементов массива items",
     "Все цены из items, умноженные на 500",
     "Проверка, что в items больше 500 элементов",
     "Элементы массива items с ценой больше 500"
    ],
    "a": 3,
    "e": "$ — корень, [*] — все элементы, после ? стоит фильтр, @ — текущий элемент."
   },
   {
    "q": "Поле email есть у каждого пользователя и должно быть уникальным. Где его хранить?",
    "o": [
     "В обычном столбце TEXT с NOT NULL и UNIQUE",
     "В JSONB вместе с остальными настройками",
     "В столбце json, чтобы сохранить исходный текст",
     "В отдельном GIN-индексе без столбца"
    ],
    "a": 0,
    "e": "Обязательное поле с ограничением уникальности — типичный случай для обычного столбца."
   }
  ]
 }
]);
