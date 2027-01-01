addLessons("mysql", [
 {
  "id": "my-3-2",
  "body": "## От отдельных строк к итогам\nДо сих пор запрос возвращал сами строки: этот заказ, этот клиент. Но руководителю нужны другие ответы: сколько всего заказов, какая выручка по городам, у кого больше десяти покупок. Для этого много строк **сворачивают** в одно число, то есть **агрегируют**.\n\nВ уроке будем работать с одной таблицей:\n```sql\nCREATE TABLE orders (\n    id INT PRIMARY KEY,\n    customer VARCHAR(50) NOT NULL,\n    city VARCHAR(50) NOT NULL,\n    amount INT NOT NULL,\n    discount INT,\n    order_date DATE NOT NULL\n);\nINSERT INTO orders VALUES\n    (1, 'Алим', 'Душанбе', 300, 10, '2025-01-05'),\n    (2, 'Мадина', 'Худжанд', 150, NULL, '2025-01-20'),\n    (3, 'Алим', 'Душанбе', 500, NULL, '2025-02-03'),\n    (4, 'Тимур', 'Душанбе', 100, 20, '2025-02-14'),\n    (5, 'Зарина', 'Бохтар', 250, NULL, '2025-02-28'),\n    (6, 'Мадина', 'Худжанд', 350, 30, '2025-03-08');\n```\n\n## Агрегатные функции\n**Агрегатная функция** берёт значения из многих строк и возвращает одно:\n- `COUNT` — количество;\n- `SUM` — сумма;\n- `AVG` — среднее (average);\n- `MIN` и `MAX` — наименьшее и наибольшее.\n\n```sql\nSELECT COUNT(*) AS cnt, SUM(amount) AS total, AVG(amount) AS average,\n       MIN(amount) AS smallest, MAX(amount) AS biggest\nFROM orders;\n-- +-----+-------+----------+----------+---------+\n-- | cnt | total | average  | smallest | biggest |\n-- +-----+-------+----------+----------+---------+\n-- |   6 |  1650 | 275.0000 |      100 |     500 |\n-- +-----+-------+----------+----------+---------+\n```\nШесть строк превратились в одну. `MIN` и `MAX` работают и с датами, и со строками: `MIN(order_date)` — дата первого заказа.\n\n`WHERE` отбирает строки **до** подсчёта:\n```sql\nSELECT COUNT(*) AS cnt, SUM(amount) AS total FROM orders WHERE city = 'Душанбе';\n-- 3 | 900\n```\n\n### Как функции относятся к NULL\nВсе агрегатные функции пропускают `NULL`. Исключение одно: `COUNT(*)` считает строки, что бы в них ни было.\n```sql\nSELECT COUNT(*) AS all_rows, COUNT(discount) AS with_discount, AVG(discount) AS avg_discount\nFROM orders;\n-- 6 | 3 | 20.0000\n```\nСкидка указана в трёх заказах из шести, и среднее посчитано **по этим трём**: (10 + 20 + 30) / 3. Если отсутствие скидки для вас означает ноль, напишите об этом прямо: `AVG(IFNULL(discount, 0))` вернёт 10.\n\nЕсли подходящих строк нет совсем, `COUNT` вернёт 0, а остальные функции — `NULL`:\n```sql\nSELECT COUNT(*) AS cnt, SUM(amount) AS total, IFNULL(SUM(amount), 0) AS safe_total\nFROM orders WHERE city = 'Куляб';\n-- 0 | NULL | 0\n```\n\n## GROUP BY: итоги по группам\nОдно число на всю таблицу — это мало. `GROUP BY` раскладывает строки по группам с одинаковым значением и считает итог для каждой:\n```sql\nSELECT city, COUNT(*) AS cnt, SUM(amount) AS total\nFROM orders\nGROUP BY city\nORDER BY total DESC;\n-- Душанбе | 3 | 900\n-- Худжанд | 2 | 500\n-- Бохтар  | 1 | 250\n```\nПредставьте стопку чеков. Вы раскладываете её на кучки по городам, а потом считаете сумму каждой кучки. Сколько кучек, столько строк в ответе.\n\nВ каком порядке придут группы, сервер не обещает, поэтому `ORDER BY` нужен и здесь. Сортировать можно по псевдониму итога.\n\n### Группировка по нескольким столбцам\nГруппой становится каждое **сочетание** значений:\n```sql\nSELECT city, customer, SUM(amount) AS total\nFROM orders\nGROUP BY city, customer\nORDER BY city, customer;\n-- Бохтар  | Зарина | 250\n-- Душанбе | Алим   | 800\n-- Душанбе | Тимур  | 100\n-- Худжанд | Мадина | 500\n```\n\n### Группировка по выражению\nГруппировать можно по результату функции. Самый частый случай — отчёт по месяцам:\n```sql\nSELECT DATE_FORMAT(order_date, '%Y-%m') AS month, COUNT(*) AS cnt, SUM(amount) AS total\nFROM orders\nGROUP BY month\nORDER BY month;\n-- 2025-01 | 2 | 450\n-- 2025-02 | 3 | 850\n-- 2025-03 | 1 | 350\n```\nMySQL разрешает писать в `GROUP BY` псевдоним. Группировать просто по `MONTH(order_date)` опасно: январь 2024 и январь 2025 года сольются в одну группу. В задачах, которые проверяет SQLite, вместо `DATE_FORMAT` возьмите `SUBSTRING(order_date, 1, 7)`: дата записана как текст ГГГГ-ММ-ДД, и первые семь символов — это год и месяц.\n\n### NULL в группировке\nВсе строки с `NULL` попадают в одну общую группу.\n\n### Итоговая строка: WITH ROLLUP\nДобавка `WITH ROLLUP` дописывает строку с общим итогом. В столбце группировки у неё стоит `NULL`:\n```sql\nSELECT city, SUM(amount) AS total FROM orders GROUP BY city WITH ROLLUP;\n-- Бохтар  | 250\n-- Душанбе | 900\n-- Худжанд | 500\n-- NULL    | 1650\n```\n\n## HAVING: условие для групп\nДопустим, нужны только города с выручкой от 500. `WHERE` не подходит: он работает до группировки, когда сумм ещё нет.\n```sql\nSELECT city FROM orders WHERE SUM(amount) >= 500 GROUP BY city;\n-- ERROR 1111 (HY000): Invalid use of group function\n```\nГотовые группы отбирает `HAVING`:\n```sql\nSELECT city, SUM(amount) AS total\nFROM orders\nGROUP BY city\nHAVING SUM(amount) >= 500\nORDER BY city;\n-- Душанбе | 900\n-- Худжанд | 500\n```\nКак выбрать между ними:\n- условие про отдельную строку (город, дата, сумма заказа) — `WHERE`;\n- условие про итог группы (`COUNT`, `SUM`, `AVG`) — `HAVING`.\n\nЧасто нужны оба. Клиенты, у которых с февраля два заказа и больше или сумма от 400:\n```sql\nSELECT customer, COUNT(*) AS cnt, SUM(amount) AS total\nFROM orders\nWHERE order_date >= '2025-02-01'\nGROUP BY customer\nHAVING COUNT(*) >= 2 OR SUM(amount) >= 400\nORDER BY customer;\n-- Алим | 1 | 500\n```\nУсловие на строку формально можно написать и в `HAVING`, но тогда сервер зря соберёт группы, которые потом выбросит. Отсеивайте лишнее как можно раньше.\n\n### Порядок выполнения\nПишем: `SELECT` → `FROM` → `WHERE` → `GROUP BY` → `HAVING` → `ORDER BY` → `LIMIT`.\n\nВыполняется иначе:\n- `FROM` — взять таблицу;\n- `WHERE` — выбросить лишние строки;\n- `GROUP BY` — собрать группы;\n- `HAVING` — выбросить лишние группы;\n- `SELECT` — посчитать столбцы;\n- `ORDER BY` и `LIMIT` — упорядочить и отрезать.\n\n## COUNT(DISTINCT)\nСколько **разных** клиентов сделали заказы? `COUNT(customer)` посчитает повторы. Слово `DISTINCT` внутри функции оставляет уникальные значения:\n```sql\nSELECT COUNT(*) AS orders_cnt, COUNT(DISTINCT customer) AS customers_cnt FROM orders;\n-- 6 | 4\nSELECT city, COUNT(DISTINCT customer) AS customers_cnt\nFROM orders GROUP BY city ORDER BY city;\n-- Бохтар  | 1\n-- Душанбе | 2\n-- Худжанд | 1\n```\n`NULL` здесь тоже не считается. Не путайте с `SELECT DISTINCT COUNT(customer)`: там сначала считается количество с повторами, а потом `DISTINCT` применяется к единственной строке ответа, то есть не делает ничего.\n\n## Подсчёт по условию\nАгрегатную функцию можно соединить с `CASE` и получить несколько показателей за один проход:\n```sql\nSELECT city,\n       COUNT(*) AS cnt,\n       SUM(CASE WHEN amount >= 300 THEN 1 ELSE 0 END) AS big_cnt,\n       SUM(CASE WHEN amount >= 300 THEN amount ELSE 0 END) AS big_total\nFROM orders\nGROUP BY city\nORDER BY city;\n-- Бохтар  | 1 | 0 | 0\n-- Душанбе | 3 | 2 | 800\n-- Худжанд | 2 | 1 | 350\n```\nКаждый крупный заказ даёт единицу, остальные — ноль, сумма единиц и есть количество. Вместо этого в MySQL часто пишут коротко: `SUM(amount >= 300)`, ведь истина — это 1.\n\nВ отличие от `WHERE`, такой приём не теряет группы, где подходящих строк нет: Бохтар остался в отчёте с нулём.\n\n## GROUP_CONCAT: собрать значения в строку\n`GROUP_CONCAT` склеивает значения группы в одну строку:\n```sql\nSELECT city, GROUP_CONCAT(DISTINCT customer ORDER BY customer SEPARATOR '; ') AS customers\nFROM orders\nGROUP BY city\nORDER BY city;\n-- Бохтар  | Зарина\n-- Душанбе | Алим; Тимур\n-- Худжанд | Мадина\n```\nВнутри скобок по порядку идут:\n- `DISTINCT` — убрать повторы, необязательно;\n- столбец или выражение;\n- `ORDER BY` — порядок внутри строки, необязательно;\n- `SEPARATOR` — разделитель. Без него ставится запятая **без пробела**.\n\nВажная ловушка: длина результата ограничена, по умолчанию **1024 байта**. Лишнее сервер отрежет и добавит только предупреждение. Для длинных списков увеличьте предел:\n```sql\nSET SESSION group_concat_max_len = 100000;\n```\nРазбирать такую строку обратно в SQL неудобно, поэтому применяйте `GROUP_CONCAT` для показа людям, а не для хранения.\n\n> SEPARATOR есть только в MySQL и MariaDB. Запись GROUP_CONCAT(name ORDER BY name) без него работает и в SQLite.\n\n## Режим ONLY_FULL_GROUP_BY\nПосмотрите на запрос и подумайте, что он должен вывести:\n```sql\nSELECT city, customer, SUM(amount) AS total FROM orders GROUP BY city;\n-- ERROR 1055 (42000): Expression #2 of SELECT list is not in GROUP BY clause\n-- and contains nonaggregated column ... this is incompatible with\n-- sql_mode=only_full_group_by\n```\nВ Душанбе заказывали Алим и Тимур, а строка на город одна. Какое имя показать? Правильного ответа нет, поэтому сервер отказывается.\n\nПравило: в `SELECT` рядом с агрегатными функциями могут стоять только столбцы из `GROUP BY`. Это поведение задаёт режим `ONLY_FULL_GROUP_BY`, он включён по умолчанию. Раньше MySQL в такой ситуации показывал случайное имя из группы, и отчёты тихо врали. SQLite так делает до сих пор, поэтому следите за собой: проверка на сайте ошибку не покажет.\n\nКак исправить запрос:\n- добавить столбец в `GROUP BY`, если нужна строка на каждую пару «город и клиент»;\n- применить функцию: `MAX(customer)`, `GROUP_CONCAT(customer)`;\n- написать `ANY_VALUE(customer)`, если подходит любое значение и вы это понимаете.\n\nСтолбец можно не добавлять, если он однозначно определяется группировкой. Например, при `GROUP BY id`, где `id` — первичный ключ, остальные столбцы таблицы разрешены.\n\nЕсть и вторая похожая ошибка — смешать обычный столбец с итогом совсем без `GROUP BY`:\n```sql\nSELECT customer, MAX(amount) FROM orders;\n-- ERROR 1140 (42000): In aggregated query without GROUP BY, expression #1 of\n-- SELECT list contains nonaggregated column ...\n```\nЧеловек хотел узнать, чей заказ самый большой. Правильный запрос: `SELECT customer, amount FROM orders ORDER BY amount DESC LIMIT 1`.\n\nНе выключайте этот режим, чтобы «заработало». Он находит настоящие ошибки.\n\n## Частые ошибки\n- Агрегатная функция в `WHERE`. Её место — в `HAVING`.\n- `COUNT(столбец)` вместо `COUNT(*)`: строки с `NULL` не посчитаются.\n- Забытый `NULL` в сумме пустого набора: оберните в `IFNULL(..., 0)`.\n- Среднее от средних. Среднее по городам, усреднённое ещё раз, не равно общему среднему, если в городах разное число заказов.\n- Группировка по имени: два разных Алима станут одним. Группируйте по номеру клиента.\n\n## Итоги\n- `COUNT`, `SUM`, `AVG`, `MIN`, `MAX` сворачивают много строк в одно значение и пропускают `NULL`.\n- `GROUP BY` считает итог для каждой группы, в ответе одна строка на группу.\n- `WHERE` отбирает строки до группировки, `HAVING` — группы после неё.\n- `COUNT(DISTINCT x)` считает разные значения.\n- `SUM(CASE ...)` считает по условию, `GROUP_CONCAT` собирает список.\n- В `SELECT` ставьте только столбцы из `GROUP BY` и агрегатные функции.",
  "tasks": [
   {
    "q": "Посчитайте общие показатели магазина: сколько всего заказов, в скольких указан промокод, и какой заказ самый дорогой.\n\nТаблицы:\norders: id — номер, amount — сумма, целое число, promo — промокод или NULL. В таблице есть хотя бы один заказ.\n\nВыходные данные:\nОдна строка из трёх столбцов: число заказов, число заказов с промокодом, наибольшая сумма.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT COUNT(*) AS cnt, COUNT(promo) AS with_promo, MAX(amount) AS biggest\nFROM orders;",
    "method": "COUNT(*) считает строки, а COUNT(promo) — только те, где промокод не NULL. Отдельный запрос с WHERE не нужен.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, amount INT, promo VARCHAR(20));\nINSERT INTO orders VALUES (1, 100, 'SALE'), (2, 350, NULL), (3, 200, 'SALE');",
      "expected": "3|2|350"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, amount INT, promo VARCHAR(20));\nINSERT INTO orders VALUES (1, 80, NULL);",
      "expected": "1|0|80"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, amount INT, promo VARCHAR(20));\nINSERT INTO orders VALUES (1, 5, 'A'), (2, 5, 'B'), (3, 4, 'C'), (4, 1, NULL);",
      "expected": "4|3|5"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько студентов живёт в каждом городе.\n\nТаблицы:\nstudents: id — номер, name — имя, city — город.\n\nВыходные данные:\nСтолбцы city и cnt — число студентов. Сначала города, где студентов больше; при равенстве — по названию города.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT city, COUNT(*) AS cnt\nFROM students\nGROUP BY city\nORDER BY cnt DESC, city;",
    "method": "GROUP BY собирает строки с одинаковым городом, COUNT(*) считает строки в каждой группе. Псевдоним cnt можно использовать в ORDER BY. Второй ключ сортировки делает порядок однозначным.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INT PRIMARY KEY, name VARCHAR(50), city VARCHAR(50));\nINSERT INTO students VALUES (1, 'Алим', 'Душанбе'), (2, 'Мадина', 'Худжанд'), (3, 'Тимур', 'Душанбе'), (4, 'Лола', 'Бохтар');",
      "expected": "Душанбе|2\nБохтар|1\nХуджанд|1"
     },
     {
      "setup": "CREATE TABLE students (id INT PRIMARY KEY, name VARCHAR(50), city VARCHAR(50));\nINSERT INTO students VALUES (1, 'Анна', 'Куляб');",
      "expected": "Куляб|1"
     },
     {
      "setup": "CREATE TABLE students (id INT PRIMARY KEY, name VARCHAR(50), city VARCHAR(50));\nINSERT INTO students VALUES (1, 'А', 'Худжанд'), (2, 'Б', 'Худжанд'), (3, 'В', 'Худжанд'), (4, 'Г', 'Душанбе'), (5, 'Д', 'Душанбе');",
      "expected": "Худжанд|3\nДушанбе|2"
     }
    ]
   },
   {
    "q": "Для каждой категории товаров найдите самую низкую и самую высокую цену. Товары, которых нет на складе (stock равен 0), не учитывайте.\n\nТаблицы:\nproducts: id — номер, category — категория, price — цена, целое число, stock — остаток.\n\nВыходные данные:\nСтолбцы category, min_price, max_price. Сортировка по category.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT category, MIN(price) AS min_price, MAX(price) AS max_price\nFROM products\nWHERE stock > 0\nGROUP BY category\nORDER BY category;",
    "method": "Наличие на складе — свойство отдельной строки, поэтому условие стоит в WHERE и срабатывает до группировки. Категория, где всё закончилось, в отчёт не попадёт.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, category VARCHAR(50), price INT, stock INT);\nINSERT INTO products VALUES (1, 'быт', 12, 3), (2, 'быт', 5, 0), (3, 'быт', 40, 1), (4, 'еда', 7, 10);",
      "expected": "быт|12|40\nеда|7|7"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, category VARCHAR(50), price INT, stock INT);\nINSERT INTO products VALUES (1, 'обувь', 300, 0), (2, 'одежда', 150, 2), (3, 'одежда', 90, 2);",
      "expected": "одежда|90|150"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, category VARCHAR(50), price INT, stock INT);\nINSERT INTO products VALUES (1, 'книги', 60, 1), (2, 'игры', 200, 1), (3, 'книги', 80, 5), (4, 'игры', 100, 4);",
      "expected": "игры|100|200\nкниги|60|80"
     }
    ]
   },
   {
    "q": "Найдите постоянных покупателей: тех, у кого не меньше трёх заказов.\n\nТаблицы:\norders: id — номер заказа, customer_id — номер покупателя, amount — сумма, целое число.\n\nВыходные данные:\nСтолбцы customer_id, cnt — число заказов, total — сумма заказов. Сортировка по total от большего к меньшему, при равенстве — по customer_id.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT customer_id, COUNT(*) AS cnt, SUM(amount) AS total\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) >= 3\nORDER BY total DESC, customer_id;",
    "method": "Число заказов известно только после группировки, поэтому условие пишем в HAVING. Попытка поставить COUNT(*) в WHERE закончится ошибкой «Invalid use of group function».",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, amount INT);\nINSERT INTO orders VALUES (1, 7, 100), (2, 7, 50), (3, 8, 900), (4, 7, 25), (5, 9, 60), (6, 9, 60), (7, 9, 60);",
      "expected": "9|3|180\n7|3|175"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, amount INT);\nINSERT INTO orders VALUES (1, 1, 10), (2, 1, 10), (3, 1, 10), (4, 1, 10), (5, 2, 500), (6, 2, 500);",
      "expected": "1|4|40"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, amount INT);\nINSERT INTO orders VALUES (1, 5, 20), (2, 5, 20), (3, 5, 20), (4, 3, 30), (5, 3, 20), (6, 3, 10);",
      "expected": "3|3|60\n5|3|60"
     }
    ]
   },
   {
    "q": "Посчитайте для каждой страницы сайта число просмотров и число разных посетителей.\n\nТаблицы:\nvisits: id — номер, page — страница, user_id — номер посетителя или NULL, если он не вошёл на сайт.\n\nВыходные данные:\nСтолбцы page, views — все просмотры, users — число разных вошедших посетителей. Сортировка по page.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT page, COUNT(*) AS views, COUNT(DISTINCT user_id) AS users\nFROM visits\nGROUP BY page\nORDER BY page;",
    "method": "COUNT(*) считает каждый просмотр, даже анонимный. COUNT(DISTINCT user_id) убирает повторы и не замечает NULL. Поэтому у страницы с одними анонимными просмотрами users равно 0.",
    "tests": [
     {
      "setup": "CREATE TABLE visits (id INT PRIMARY KEY, page VARCHAR(50), user_id INT);\nINSERT INTO visits VALUES (1, 'home', 1), (2, 'home', 1), (3, 'home', 2), (4, 'about', NULL), (5, 'home', NULL);",
      "expected": "about|1|0\nhome|4|2"
     },
     {
      "setup": "CREATE TABLE visits (id INT PRIMARY KEY, page VARCHAR(50), user_id INT);\nINSERT INTO visits VALUES (1, 'cart', 5), (2, 'cart', 5), (3, 'cart', 5);",
      "expected": "cart|3|1"
     },
     {
      "setup": "CREATE TABLE visits (id INT PRIMARY KEY, page VARCHAR(50), user_id INT);\nINSERT INTO visits VALUES (1, 'shop', 3), (2, 'blog', 3), (3, 'blog', 4), (4, 'news', 9);",
      "expected": "blog|2|2\nnews|1|1\nshop|1|1"
     }
    ]
   },
   {
    "q": "Составьте список команд турнира: для каждой команды все её игроки одной строкой.\n\nТаблицы:\nplayers: id — номер, name — имя, team — команда.\n\nВыходные данные:\nСтолбцы team и players — имена через запятую без пробелов, по алфавиту. Сортировка по team.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT team, GROUP_CONCAT(name ORDER BY name) AS players\nFROM players\nGROUP BY team\nORDER BY team;",
    "method": "ORDER BY внутри скобок задаёт порядок имён в строке, а ORDER BY в конце — порядок команд. Это разные вещи, нужны оба. Запятая без пробела — разделитель по умолчанию. В MySQL другой разделитель задают словом SEPARATOR.",
    "tests": [
     {
      "setup": "CREATE TABLE players (id INT PRIMARY KEY, name VARCHAR(50), team VARCHAR(50));\nINSERT INTO players VALUES (1, 'Тимур', 'Барс'), (2, 'Алим', 'Барс'), (3, 'Лола', 'Орёл');",
      "expected": "Барс|Алим,Тимур\nОрёл|Лола"
     },
     {
      "setup": "CREATE TABLE players (id INT PRIMARY KEY, name VARCHAR(50), team VARCHAR(50));\nINSERT INTO players VALUES (1, 'Рустам', 'Волна'), (2, 'Анна', 'Волна'), (3, 'Мадина', 'Волна');",
      "expected": "Волна|Анна,Мадина,Рустам"
     },
     {
      "setup": "CREATE TABLE players (id INT PRIMARY KEY, name VARCHAR(50), team VARCHAR(50));\nINSERT INTO players VALUES (1, 'Нигора', 'Юг'), (2, 'Комрон', 'Север'), (3, 'Борис', 'Юг');",
      "expected": "Север|Комрон\nЮг|Борис,Нигора"
     }
    ]
   },
   {
    "q": "Составьте отчёт по курсам: сколько студентов сдали экзамен (балл от 50) и сколько не сдали. Курс, где никто не сдал, тоже должен быть в отчёте.\n\nТаблицы:\nexams: id — номер, course — курс, score — балл от 0 до 100.\n\nВыходные данные:\nСтолбцы course, passed, failed. Сортировка по course.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT course,\n       SUM(CASE WHEN score >= 50 THEN 1 ELSE 0 END) AS passed,\n       SUM(CASE WHEN score < 50 THEN 1 ELSE 0 END) AS failed\nFROM exams\nGROUP BY course\nORDER BY course;",
    "method": "Каждая подходящая строка даёт единицу, сумма единиц — это количество. С условием в WHERE пришлось бы писать два запроса, и курс без сдавших пропал бы из первого.",
    "tests": [
     {
      "setup": "CREATE TABLE exams (id INT PRIMARY KEY, course VARCHAR(50), score INT);\nINSERT INTO exams VALUES (1, 'SQL', 50), (2, 'SQL', 49), (3, 'SQL', 90), (4, 'Git', 10);",
      "expected": "Git|0|1\nSQL|2|1"
     },
     {
      "setup": "CREATE TABLE exams (id INT PRIMARY KEY, course VARCHAR(50), score INT);\nINSERT INTO exams VALUES (1, 'Python', 100), (2, 'Python', 75);",
      "expected": "Python|2|0"
     },
     {
      "setup": "CREATE TABLE exams (id INT PRIMARY KEY, course VARCHAR(50), score INT);\nINSERT INTO exams VALUES (1, 'HTML', 0), (2, 'CSS', 51), (3, 'HTML', 88), (4, 'CSS', 12), (5, 'CSS', 13);",
      "expected": "CSS|1|2\nHTML|1|1"
     }
    ]
   },
   {
    "q": "Найдите самый прибыльный месяц: тот, где сумма заказов наибольшая. Если таких месяцев несколько, возьмите самый ранний.\n\nТаблицы:\norders: id — номер, order_date — дата в виде ГГГГ-ММ-ДД, amount — сумма, целое число.\n\nВыходные данные:\nОдна строка: столбцы month в виде ГГГГ-ММ и total.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT SUBSTRING(order_date, 1, 7) AS month, SUM(amount) AS total\nFROM orders\nGROUP BY SUBSTRING(order_date, 1, 7)\nORDER BY total DESC, month\nLIMIT 1;",
    "method": "Первые семь символов даты — это год и месяц. Группируем по ним, сортируем по сумме и берём первую строку. Группировать только по номеру месяца нельзя: январь разных лет слился бы в одну группу. В MySQL вместо SUBSTRING обычно пишут DATE_FORMAT(order_date, '%Y-%m').",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, order_date DATE, amount INT);\nINSERT INTO orders VALUES (1, '2025-01-05', 300), (2, '2025-02-10', 200), (3, '2025-02-20', 250), (4, '2024-02-01', 400);",
      "expected": "2025-02|450"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, order_date DATE, amount INT);\nINSERT INTO orders VALUES (1, '2025-05-01', 100), (2, '2025-03-01', 100), (3, '2025-04-30', 99);",
      "expected": "2025-03|100"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, order_date DATE, amount INT);\nINSERT INTO orders VALUES (1, '2023-12-31', 700), (2, '2024-01-01', 650), (3, '2024-01-31', 40);",
      "expected": "2023-12|700"
     }
    ]
   },
   {
    "q": "MySQL отклоняет запрос с ошибкой 1055: в SELECT стоит столбец name, которого нет в GROUP BY. Автор хотел видеть для каждого отдела имена всех сотрудников одной строкой и среднюю зарплату.\n\nЧто нужно написать:\nИсправленный запрос к таблице employees (столбцы name, department, salary). Три столбца:\ndepartment;\nnames — имена через запятую с пробелом, по алфавиту;\navg_salary — средняя зарплата, округлённая до целого.\nГруппировка по department.",
    "lang": "text",
    "starter": "SELECT department, name, AVG(salary)\nFROM employees\nGROUP BY department;",
    "solution": "SELECT department,\n       GROUP_CONCAT(name ORDER BY name SEPARATOR ', ') AS names,\n       ROUND(AVG(salary)) AS avg_salary\nFROM employees\nGROUP BY department;",
    "method": "На отдел приходится одна строка, а имён в нём много, поэтому их нужно собрать функцией. Добавить name в GROUP BY нельзя: тогда получится строка на каждого человека, а не на отдел. Выключать режим ONLY_FULL_GROUP_BY тоже не нужно: он указал на настоящую ошибку.",
    "tests": [
     {
      "check": "has(/group_concat\\(\\s*(distinct\\s+)?(?:\\w+\\.)?`?name`?\\s+order\\s+by\\s+(?:\\w+\\.)?`?name`?(\\s+asc)?\\s+separator\\s+['\"], ['\"]\\s*\\)\\s+(as\\s+)?`?names`?\\s*[,\\n ]/i)",
      "label": "Имена собраны по алфавиту через запятую с пробелом"
     },
     {
      "check": "has(/round\\(\\s*avg\\(\\s*(?:\\w+\\.)?`?salary`?\\s*\\)\\s*(,\\s*0\\s*)?\\)\\s+(as\\s+)?`?avg_salary`?\\s/i)",
      "label": "Средняя зарплата округлена до целого"
     },
     {
      "check": "has(/^\\s*select\\s+(?:\\w+\\.)?`?department`?\\s*,/i) && has(/group\\s+by\\s+(?:\\w+\\.)?`?department`?\\s*(order\\s+by\\s+[^;]*)?;?\\s*$/i)",
      "label": "Одна строка на отдел: группировка только по department"
     }
    ]
   },
   {
    "q": "Найдите города с высоким спросом. Учитывайте только доставленные заказы (status равен «доставлен»). Нужны города, где таких заказов сделали не меньше двух разных покупателей и их общая сумма больше 1000.\n\nТаблицы:\norders: id — номер, city — город, customer_id — номер покупателя, amount — сумма, целое число, status — состояние.\n\nВыходные данные:\nСтолбцы city, customers — число разных покупателей, total — сумма доставленных заказов. Сортировка по total от большего к меньшему, при равенстве — по city.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT city, COUNT(DISTINCT customer_id) AS customers, SUM(amount) AS total\nFROM orders\nWHERE status = 'доставлен'\nGROUP BY city\nHAVING COUNT(DISTINCT customer_id) >= 2 AND SUM(amount) > 1000\nORDER BY total DESC, city;",
    "method": "Состояние — свойство строки, ему место в WHERE. Число покупателей и сумма — свойства группы, им место в HAVING. Обычный COUNT(*) здесь ошибся бы: два заказа одного человека — это один покупатель.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, city VARCHAR(50), customer_id INT, amount INT, status VARCHAR(20));\nINSERT INTO orders VALUES\n(1, 'Душанбе', 1, 700, 'доставлен'), (2, 'Душанбе', 2, 400, 'доставлен'), (3, 'Душанбе', 3, 5000, 'отменён'),\n(4, 'Худжанд', 4, 900, 'доставлен'), (5, 'Худжанд', 4, 900, 'доставлен');",
      "expected": "Душанбе|2|1100"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, city VARCHAR(50), customer_id INT, amount INT, status VARCHAR(20));\nINSERT INTO orders VALUES\n(1, 'Бохтар', 1, 500, 'доставлен'), (2, 'Бохтар', 2, 500, 'доставлен'),\n(3, 'Куляб', 3, 600, 'доставлен'), (4, 'Куляб', 4, 600, 'доставлен'), (5, 'Куляб', 3, 1, 'доставлен');",
      "expected": "Куляб|2|1201"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, city VARCHAR(50), customer_id INT, amount INT, status VARCHAR(20));\nINSERT INTO orders VALUES\n(1, 'Худжанд', 1, 800, 'доставлен'), (2, 'Худжанд', 2, 700, 'доставлен'),\n(3, 'Душанбе', 3, 1000, 'доставлен'), (4, 'Душанбе', 4, 500, 'доставлен'), (5, 'Бохтар', 5, 2000, 'доставлен');",
      "expected": "Душанбе|2|1500\nХуджанд|2|1500"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем COUNT(*) отличается от COUNT(phone)?",
    "o": [
     "COUNT(*) работает только с числами",
     "COUNT(phone) считает разные телефоны",
     "COUNT(phone) не считает строки с NULL",
     "Ничем, это одно и то же"
    ],
    "a": 2,
    "e": "COUNT(*) считает строки, COUNT(столбец) — только не NULL значения."
   },
   {
    "q": "Что вернёт SUM(amount), если ни одна строка не подошла?",
    "o": [
     "NULL",
     "0",
     "Ошибку",
     "Пустую строку"
    ],
    "a": 0,
    "e": "Ноль возвращает только COUNT. Для суммы пишут IFNULL(SUM(amount), 0)."
   },
   {
    "q": "Где писать условие «сумма заказов города больше 1000»?",
    "o": [
     "В WHERE",
     "В HAVING",
     "В ORDER BY",
     "В GROUP BY"
    ],
    "a": 1,
    "e": "Сумма известна только после группировки, а WHERE выполняется раньше."
   },
   {
    "q": "Где писать условие «заказ сделан в 2025 году»?",
    "o": [
     "В HAVING",
     "В GROUP BY",
     "В WHERE",
     "В LIMIT"
    ],
    "a": 2,
    "e": "Это свойство отдельной строки. Лишние строки отсеивают до группировки."
   },
   {
    "q": "Скидки в четырёх заказах: 10, NULL, 20, NULL. Что вернёт AVG(discount)?",
    "o": [
     "7.5",
     "NULL",
     "15",
     "30"
    ],
    "a": 2,
    "e": "NULL пропускаются: (10 + 20) / 2 = 15."
   },
   {
    "q": "Сколько строк вернёт запрос с GROUP BY city?",
    "o": [
     "Одну",
     "Столько же, сколько в таблице",
     "Столько, сколько разных городов",
     "Не больше десяти"
    ],
    "a": 2,
    "e": "Каждая группа сворачивается в одну строку."
   },
   {
    "q": "Как посчитать число разных клиентов?",
    "o": [
     "DISTINCT COUNT(client_id)",
     "COUNT(DISTINCT client_id)",
     "COUNT(client_id)",
     "COUNT(UNIQUE client_id)"
    ],
    "a": 1,
    "e": "DISTINCT пишут внутри скобок функции."
   },
   {
    "q": "О чём говорит ошибка 1055 с режимом ONLY_FULL_GROUP_BY?",
    "o": [
     "В запросе забыли написать ORDER BY",
     "В SELECT есть столбец не из GROUP BY и без функции",
     "В таблице слишком много групп",
     "Нельзя использовать HAVING без WHERE"
    ],
    "a": 1,
    "e": "Сервер не знает, какое из значений группы показать."
   },
   {
    "q": "Почему отчёт по месяцам нельзя группировать только по MONTH(order_date)?",
    "o": [
     "Функции в GROUP BY запрещены",
     "MONTH возвращает название месяца",
     "Так потеряются строки с NULL",
     "Одинаковые месяцы разных лет сольются"
    ],
    "a": 3,
    "e": "Нужны и год, и месяц, например DATE_FORMAT(order_date, '%Y-%m')."
   },
   {
    "q": "Какой разделитель ставит GROUP_CONCAT, если SEPARATOR не указан?",
    "o": [
     "Пробел",
     "Запятую без пробела",
     "Точку с запятой",
     "Перевод строки"
    ],
    "a": 1,
    "e": "Для другого разделителя в MySQL пишут SEPARATOR '; '."
   }
  ]
 },
 {
  "id": "my-3-3",
  "body": "## Почему данные лежат в разных таблицах\nПредставьте таблицу заказов, где в каждой строке записаны имя покупателя, его телефон и город. Покупатель сделал сто заказов — его телефон записан сто раз. Он сменил номер — нужно исправить сто строк, и одну обязательно пропустят.\n\nПоэтому данные разделяют: покупатели лежат в одной таблице, заказы — в другой, а в заказе хранится только **номер** покупателя. Телефон записан один раз. Чтобы снова увидеть всё вместе, таблицы **соединяют** командой `JOIN`.\n\nТаблицы для примеров этого урока:\n```sql\nCREATE TABLE customers (\n    id INT PRIMARY KEY,\n    name VARCHAR(50) NOT NULL,\n    city VARCHAR(50)\n);\nCREATE TABLE orders (\n    id INT PRIMARY KEY,\n    customer_id INT,\n    order_date DATE NOT NULL,\n    FOREIGN KEY (customer_id) REFERENCES customers (id)\n);\nINSERT INTO customers VALUES (1, 'Алим', 'Душанбе'), (2, 'Мадина', 'Худжанд'), (3, 'Тимур', 'Душанбе');\nINSERT INTO orders VALUES (10, 1, '2025-03-01'), (11, 1, '2025-03-05'), (12, 2, '2025-03-07'), (13, NULL, '2025-03-08');\n```\nУ Алима два заказа, у Мадины один, у Тимура заказов нет. Заказ 13 оформил гость, поэтому `customer_id` у него `NULL`.\n\n## Первичный и внешний ключ\n**Первичный ключ** (`PRIMARY KEY`) однозначно определяет строку своей таблицы. У покупателей это `customers.id`.\n\n**Внешний ключ** (`FOREIGN KEY`) — столбец, в котором лежит первичный ключ строки **другой** таблицы. У заказов это `customer_id`. Таблицу `customers` называют родительской, `orders` — дочерней: заказ не может ссылаться на покупателя, которого нет.\n\nТакая связь называется «один ко многим»: у одного покупателя много заказов, у заказа один покупатель. Ссылка всегда хранится на стороне «многих».\n\nОбъявление `FOREIGN KEY` заставляет сервер следить за порядком:\n```sql\nINSERT INTO orders VALUES (14, 99, '2025-03-09');\n-- ERROR 1452 (23000): Cannot add or update a child row: a foreign key constraint fails ...\nDELETE FROM customers WHERE id = 1;\n-- ERROR 1451 (23000): Cannot delete or update a parent row: a foreign key constraint fails ...\n```\nПокупателя 99 нет, поэтому заказ отклонён. У Алима есть заказы, поэтому удалить его нельзя.\n\nВажные детали:\n- типы столбцов должны совпадать: `INT` ссылается на `INT`, а `INT` на `BIGINT` или `INT UNSIGNED` — уже ошибка;\n- родительскую таблицу создают раньше дочерней;\n- `NULL` во внешнем ключе разрешён и означает «связи нет». Если связь обязательна, добавьте `NOT NULL`;\n- короткую запись `customer_id INT REFERENCES customers (id)` прямо у столбца MySQL 8.4 молча **не выполняет**. Пишите отдельную строку `FOREIGN KEY`.\n\nДля самого соединения внешний ключ не обязателен: `JOIN` работает и без него. Ключ нужен, чтобы в данных не появлялись ссылки в никуда.\n\n## INNER JOIN: только совпадения\n`INNER JOIN` берёт строку из одной таблицы, находит подходящие строки в другой и склеивает их в одну длинную строку:\n```sql\nSELECT orders.id, customers.name, orders.order_date\nFROM orders\nINNER JOIN customers ON orders.customer_id = customers.id\nORDER BY orders.id;\n-- 10 | Алим   | 2025-03-01\n-- 11 | Алим   | 2025-03-05\n-- 12 | Мадина | 2025-03-07\n```\nПосле `ON` стоит **условие соединения**: какие строки считать парой. Почти всегда это «внешний ключ равен первичному».\n\nСтроки без пары пропадают. В ответе нет Тимура (нет заказов) и нет заказа 13 (нет покупателя). Алим появился дважды — по разу на каждый заказ.\n\nСлово `INNER` можно опустить: `JOIN` означает то же самое.\n\n### Псевдонимы таблиц\nПисать полные имена долго, поэтому таблицам дают короткие псевдонимы:\n```sql\nSELECT o.id, c.name\nFROM orders AS o\nJOIN customers AS c ON o.customer_id = c.id\nWHERE c.city = 'Душанбе'\nORDER BY o.id;\n-- 10 | Алим\n-- 11 | Алим\n```\nСтолбец `id` есть в обеих таблицах. Если написать просто `id`, сервер не поймёт, какой нужен:\n```sql\nSELECT id, name FROM orders JOIN customers ON customer_id = customers.id;\n-- ERROR 1052 (23000): Column 'id' in field list is ambiguous\n```\nПривычка на будущее: в запросе с несколькими таблицами всегда ставьте псевдоним перед столбцом, даже если имя уникально.\n\n## LEFT JOIN: сохранить все строки слева\n«Покажи **всех** покупателей и их заказы, если они есть». Здесь `INNER JOIN` потеряет Тимура. `LEFT JOIN` оставляет все строки таблицы, стоящей **слева** (она написана раньше), а если пары справа нет, заполняет её столбцы значением `NULL`:\n```sql\nSELECT c.name, o.id AS order_id\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.id\nORDER BY c.id, o.id;\n-- Алим   | 10\n-- Алим   | 11\n-- Мадина | 12\n-- Тимур  | NULL\n```\n\n### Найти строки без пары\nКто ещё ничего не купил? Оставим строки, где справа пусто:\n```sql\nSELECT c.name\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.id\nWHERE o.id IS NULL;\n-- Тимур\n```\nПроверять на `NULL` нужно столбец, который в настоящей строке не бывает пустым, лучше всего первичный ключ правой таблицы.\n\n### Посчитать, включая нули\n```sql\nSELECT c.name, COUNT(o.id) AS cnt\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.id\nGROUP BY c.id, c.name\nORDER BY c.id;\n-- Алим   | 2\n-- Мадина | 1\n-- Тимур  | 0\n```\nЗдесь нужен именно `COUNT(o.id)`. У Тимура есть одна строка с `NULL`, и `COUNT(*)` насчитал бы ему один заказ.\n\n### RIGHT JOIN и FULL JOIN\n`RIGHT JOIN` сохраняет все строки **правой** таблицы. Обычно вместо него меняют таблицы местами и пишут `LEFT JOIN`: так легче читать. `FULL JOIN`, который сохраняет обе стороны, в MySQL нет.\n\n## Условие в ON или в WHERE\nДля `INNER JOIN` разницы нет, для `LEFT JOIN` она огромная. Задача: все покупатели и их заказы начиная с 5 марта.\n```sql\nSELECT c.name, o.id AS order_id\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.id AND o.order_date >= '2025-03-05'\nORDER BY c.id;\n-- Алим   | 11\n-- Мадина | 12\n-- Тимур  | NULL\n\nSELECT c.name, o.id AS order_id\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.id\nWHERE o.order_date >= '2025-03-05'\nORDER BY c.id;\n-- Алим   | 11\n-- Мадина | 12\n```\nВо втором запросе Тимур пропал. `WHERE` работает после соединения и видит у него `NULL >= '2025-03-05'`, а это не истина. `LEFT JOIN` незаметно превратился в `INNER JOIN`.\n\nПравило: условия на **правую** таблицу `LEFT JOIN` пишите в `ON`. Исключение — проверка `IS NULL` для поиска строк без пары.\n\n## Соединение трёх таблиц\nВ одном заказе много товаров, и один товар бывает во многих заказах. Это связь «многие ко многим». Её хранят в промежуточной таблице: одна строка — один товар в одном заказе.\n```sql\nCREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), price INT);\nCREATE TABLE order_items (\n    order_id INT,\n    product_id INT,\n    qty INT NOT NULL,\n    PRIMARY KEY (order_id, product_id),\n    FOREIGN KEY (order_id) REFERENCES orders (id),\n    FOREIGN KEY (product_id) REFERENCES products (id)\n);\nINSERT INTO products VALUES (1, 'Чай', 25), (2, 'Кофе', 200), (3, 'Мёд', 90);\nINSERT INTO order_items VALUES (10, 1, 2), (10, 2, 1), (11, 1, 4), (12, 3, 1);\n```\nПервичный ключ здесь состоит из двух столбцов: пара «заказ и товар» не повторяется.\n\nКаждый следующий `JOIN` присоединяет ещё одну таблицу к уже полученному результату. Идите по цепочке ключей:\n```sql\nSELECT o.id AS order_id, p.name, i.qty, i.qty * p.price AS cost\nFROM orders AS o\nJOIN order_items AS i ON i.order_id = o.id\nJOIN products AS p ON p.id = i.product_id\nORDER BY o.id, p.id;\n-- 10 | Чай  | 2 | 50\n-- 10 | Кофе | 1 | 200\n-- 11 | Чай  | 4 | 100\n-- 12 | Мёд  | 1 | 90\n```\nДобавим покупателей и группировку. Сколько потратил каждый?\n```sql\nSELECT c.name, SUM(i.qty * p.price) AS total\nFROM customers AS c\nJOIN orders AS o ON o.customer_id = c.id\nJOIN order_items AS i ON i.order_id = o.id\nJOIN products AS p ON p.id = i.product_id\nGROUP BY c.id, c.name\nORDER BY total DESC;\n-- Алим   | 350\n-- Мадина | 90\n```\nГруппируем по `c.id`, а не только по имени, чтобы не слить двух тёзок. Если в цепочке нужен `LEFT JOIN`, то и все следующие таблицы присоединяйте через `LEFT JOIN`, иначе сохранённые строки снова потеряются.\n\n> Пишите большой запрос по шагам: сначала две таблицы, проверьте результат, потом добавляйте следующую.\n\n## Соединение таблицы с собой\nИногда строка ссылается на строку **той же** таблицы. Начальник сотрудника — тоже сотрудник:\n```sql\nCREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), manager_id INT);\nINSERT INTO employees VALUES (1, 'Рустам', NULL), (2, 'Лола', 1), (3, 'Анна', 1), (4, 'Комрон', 2);\nSELECT e.name AS employee, m.name AS manager\nFROM employees AS e\nLEFT JOIN employees AS m ON e.manager_id = m.id\nORDER BY e.id;\n-- Рустам | NULL\n-- Лола   | Рустам\n-- Анна   | Рустам\n-- Комрон | Лола\n```\nЭто `SELF JOIN`. Представьте, что у вас две копии одной таблицы: `e` — сотрудники, `m` — начальники. Псевдонимы здесь обязательны. `LEFT JOIN` нужен, чтобы директор без начальника не пропал.\n\nВторое применение — поиск **пар** строк. Покупатели из одного города:\n```sql\nSELECT a.name AS first, b.name AS second\nFROM customers AS a\nJOIN customers AS b ON a.city = b.city AND a.id < b.id\nORDER BY a.id, b.id;\n-- Алим | Тимур\n```\nУсловие `a.id < b.id` решает сразу две проблемы: строка не образует пару с собой, и каждая пара выводится один раз, а не дважды.\n\n## ON DELETE: что делать с дочерними строками\nПо умолчанию нельзя удалить родителя, у которого есть дочерние строки. Другое поведение задают при создании внешнего ключа:\n- `ON DELETE RESTRICT` — запретить удаление. Так сервер ведёт себя и без указания;\n- `ON DELETE CASCADE` — удалить дочерние строки вместе с родителем;\n- `ON DELETE SET NULL` — оставить дочерние строки, но стереть ссылку. Столбец должен разрешать `NULL`.\n\n```sql\nCREATE TABLE posts (id INT PRIMARY KEY, title VARCHAR(50));\nCREATE TABLE comments (\n    id INT PRIMARY KEY,\n    post_id INT NOT NULL,\n    body VARCHAR(200),\n    FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE\n);\nINSERT INTO posts VALUES (1, 'Новость');\nINSERT INTO comments VALUES (1, 1, 'Ура'), (2, 1, 'Спасибо');\nDELETE FROM posts WHERE id = 1;\nSELECT COUNT(*) AS cnt FROM comments;   -- 0\n```\nКак выбирать:\n- дочерняя строка бессмысленна без родителя (комментарий без статьи, товар в удалённом заказе) — `CASCADE`;\n- строка важна сама по себе (заказ уволенного менеджера) — `SET NULL`;\n- удалять вообще опасно (покупатель, у которого есть оплаты) — `RESTRICT`.\n\nС `CASCADE` будьте осторожны: одно удаление может по цепочке стереть тысячи строк в других таблицах. Есть и похожая настройка `ON UPDATE` для случая, когда меняется сам ключ родителя.\n\n> В SQLite, на которой проверяются задачи, внешние ключи по умолчанию выключены. Поэтому задачи про ON DELETE проверяются по тексту команды.\n\n## Частые ошибки JOIN\n### Забытое условие ON\nMySQL разрешает `JOIN` без `ON`. Тогда каждая строка одной таблицы соединится с каждой строкой другой: 1000 покупателей на 1000 заказов — миллион строк. Это **декартово произведение**. Если нужно именно оно, пишут явно `CROSS JOIN`. То же случится со старой записью через запятую `FROM a, b`, если забыть условие в `WHERE`.\n\n### Удвоенные суммы\nУ заказа две позиции товаров и две оплаты. Соедините заказ сразу с обеими таблицами — получится 2 × 2 = 4 строки, и сумма вырастет вдвое. Признак беды: итоги больше ожидаемых. Лечение — считать каждую сумму отдельно, до соединения. Как это сделать, вы узнаете в следующем уроке про подзапросы.\n\nНе прячьте проблему словом `DISTINCT`: оно уберёт и настоящие одинаковые строки.\n\n### Ещё три ошибки\n- Соединили не те столбцы: `ON o.id = c.id` вместо `ON o.customer_id = c.id`. Запрос работает, а результат бессмысленный.\n- Условие на правую таблицу `LEFT JOIN` стоит в `WHERE`: строки без пары пропали.\n- `COUNT(*)` вместо `COUNT(o.id)` после `LEFT JOIN`: у «пустых» покупателей появился один заказ.\n\n## Итоги\n- Внешний ключ хранит номер строки другой таблицы и не даёт появиться ссылкам в никуда.\n- `JOIN ... ON` склеивает строки по условию, без пары строка пропадает.\n- `LEFT JOIN` сохраняет все строки слева, недостающее заполняет `NULL`.\n- Строки без пары ищут так: `LEFT JOIN ... WHERE правая.id IS NULL`.\n- Условия на правую таблицу `LEFT JOIN` пишут в `ON`.\n- Таблицу соединяют с собой через два разных псевдонима.\n- `ON DELETE` решает судьбу дочерних строк: запрет, каскад или `NULL`.",
  "tasks": [
   {
    "q": "Покажите список заказов с именами покупателей.\n\nТаблицы:\ncustomers: id — номер покупателя, name — имя.\norders: id — номер заказа, customer_id — номер покупателя (всегда указан и существует), amount — сумма.\n\nВыходные данные:\nСтолбцы: номер заказа, имя покупателя, сумма. Сортировка по номеру заказа.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT o.id, c.name, o.amount\nFROM orders AS o\nJOIN customers AS c ON o.customer_id = c.id\nORDER BY o.id;",
    "method": "Пара строк определяется равенством внешнего и первичного ключа. Столбец id есть в обеих таблицах, поэтому перед ним обязательно нужен псевдоним таблицы.",
    "tests": [
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, amount INT);\nINSERT INTO customers VALUES (1, 'Алим'), (2, 'Мадина');\nINSERT INTO orders VALUES (10, 2, 300), (11, 1, 50), (12, 2, 70);",
      "expected": "10|Мадина|300\n11|Алим|50\n12|Мадина|70"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, amount INT);\nINSERT INTO customers VALUES (5, 'Тимур'), (6, 'Лола');\nINSERT INTO orders VALUES (1, 6, 1000);",
      "expected": "1|Лола|1000"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, amount INT);\nINSERT INTO customers VALUES (3, 'Анна'), (1, 'Рустам');\nINSERT INTO orders VALUES (4, 3, 15), (3, 1, 25);",
      "expected": "3|Рустам|25\n4|Анна|15"
     }
    ]
   },
   {
    "q": "Библиотека хочет видеть все книги и того, кто их сейчас читает. Книги, которые никто не взял, тоже нужны в списке.\n\nТаблицы:\nbooks: id — номер книги, title — название, reader_id — номер читателя или NULL, если книга на полке.\nreaders: id — номер читателя, name — имя.\n\nВыходные данные:\nСтолбцы title и reader. Для книг на полке в столбце reader выведите слова «на полке». Сортировка по названию книги.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT b.title, COALESCE(r.name, 'на полке') AS reader\nFROM books AS b\nLEFT JOIN readers AS r ON b.reader_id = r.id\nORDER BY b.title;",
    "method": "Нужны все книги, поэтому books стоит слева от LEFT JOIN. Если читателя нет, r.name равен NULL, и COALESCE заменяет его понятными словами. Обычный JOIN потерял бы книги на полке.",
    "tests": [
     {
      "setup": "CREATE TABLE books (id INT PRIMARY KEY, title VARCHAR(50), reader_id INT);\nCREATE TABLE readers (id INT PRIMARY KEY, name VARCHAR(50));\nINSERT INTO books VALUES (1, 'Шахнаме', 2), (2, 'Алиса', NULL), (3, 'Мастер', 2);\nINSERT INTO readers VALUES (1, 'Алим'), (2, 'Мадина');",
      "expected": "Алиса|на полке\nМастер|Мадина\nШахнаме|Мадина"
     },
     {
      "setup": "CREATE TABLE books (id INT PRIMARY KEY, title VARCHAR(50), reader_id INT);\nCREATE TABLE readers (id INT PRIMARY KEY, name VARCHAR(50));\nINSERT INTO books VALUES (1, 'Каштанка', NULL);",
      "expected": "Каштанка|на полке"
     },
     {
      "setup": "CREATE TABLE books (id INT PRIMARY KEY, title VARCHAR(50), reader_id INT);\nCREATE TABLE readers (id INT PRIMARY KEY, name VARCHAR(50));\nINSERT INTO books VALUES (7, 'Остров', 9), (8, 'Азбука', 4);\nINSERT INTO readers VALUES (4, 'Тимур'), (9, 'Лола');",
      "expected": "Азбука|Тимур\nОстров|Лола"
     }
    ]
   },
   {
    "q": "Найдите товары, которые ни разу не покупали.\n\nТаблицы:\nproducts: id — номер товара, name — название.\nsales: id — номер продажи, product_id — номер товара, qty — количество.\n\nВыходные данные:\nСтолбцы id и name. Сортировка по id. Хотя бы один такой товар есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT p.id, p.name\nFROM products AS p\nLEFT JOIN sales AS s ON s.product_id = p.id\nWHERE s.id IS NULL\nORDER BY p.id;",
    "method": "LEFT JOIN сохраняет все товары, а у непроданных столбцы продаж равны NULL. Проверяем первичный ключ s.id: в настоящей продаже он не бывает пустым. Проверять s.qty опаснее, там NULL мог появиться по другой причине.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE sales (id INT PRIMARY KEY, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Чай'), (2, 'Кофе'), (3, 'Мёд');\nINSERT INTO sales VALUES (1, 1, 2), (2, 1, 1), (3, 3, NULL);",
      "expected": "2|Кофе"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE sales (id INT PRIMARY KEY, product_id INT, qty INT);\nINSERT INTO products VALUES (4, 'Соль'), (3, 'Сахар');",
      "expected": "3|Сахар\n4|Соль"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE sales (id INT PRIMARY KEY, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Рис'), (2, 'Мука'), (3, 'Масло'), (4, 'Уксус');\nINSERT INTO sales VALUES (1, 2, 5), (2, 3, 1);",
      "expected": "1|Рис\n4|Уксус"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько задач назначено каждому сотруднику. Сотрудники без задач должны быть в списке с нулём.\n\nТаблицы:\nemployees: id — номер сотрудника, name — имя (имена могут повторяться).\ntasks: id — номер задачи, employee_id — номер сотрудника или NULL, если задача никому не назначена.\n\nВыходные данные:\nСтолбцы: номер сотрудника, имя, число задач. Сортировка: по числу задач от большего к меньшему, при равенстве — по номеру сотрудника.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT e.id, e.name, COUNT(t.id) AS cnt\nFROM employees AS e\nLEFT JOIN tasks AS t ON t.employee_id = e.id\nGROUP BY e.id, e.name\nORDER BY cnt DESC, e.id;",
    "method": "COUNT(t.id) не считает NULL, поэтому сотрудник без задач получает 0. COUNT(*) дал бы ему 1, потому что после LEFT JOIN строка для него всё равно есть. Группируем по номеру: у двух тёзок должны быть отдельные строки.",
    "tests": [
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE tasks (id INT PRIMARY KEY, employee_id INT);\nINSERT INTO employees VALUES (1, 'Алим'), (2, 'Лола'), (3, 'Алим');\nINSERT INTO tasks VALUES (1, 3), (2, 3), (3, 1), (4, NULL);",
      "expected": "3|Алим|2\n1|Алим|1\n2|Лола|0"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE tasks (id INT PRIMARY KEY, employee_id INT);\nINSERT INTO employees VALUES (7, 'Анна'), (5, 'Рустам');",
      "expected": "5|Рустам|0\n7|Анна|0"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE tasks (id INT PRIMARY KEY, employee_id INT);\nINSERT INTO employees VALUES (1, 'Мадина'), (2, 'Тимур');\nINSERT INTO tasks VALUES (1, 2), (2, 1), (3, 2);",
      "expected": "2|Тимур|2\n1|Мадина|1"
     }
    ]
   },
   {
    "q": "Покажите, какие курсы посещает каждый студент. Записи хранятся в отдельной таблице.\n\nТаблицы:\nstudents: id — номер студента, name — имя (не повторяется).\ncourses: id — номер курса, title — название.\nenrollments: student_id — номер студента, course_id — номер курса.\n\nВыходные данные:\nСтолбцы name и title, одна строка на каждую запись. Сортировка по имени студента, затем по названию курса.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT s.name, c.title\nFROM enrollments AS e\nJOIN students AS s ON s.id = e.student_id\nJOIN courses AS c ON c.id = e.course_id\nORDER BY s.name, c.title;",
    "method": "Это связь «многие ко многим». Промежуточная таблица enrollments соединяет обе стороны, поэтому с неё удобно начать. Студенты без записей в ответ не попадут, и это соответствует условию: одна строка на каждую запись.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE courses (id INT PRIMARY KEY, title VARCHAR(50));\nCREATE TABLE enrollments (student_id INT, course_id INT, PRIMARY KEY (student_id, course_id));\nINSERT INTO students VALUES (1, 'Алим'), (2, 'Мадина'), (3, 'Тимур');\nINSERT INTO courses VALUES (1, 'SQL'), (2, 'Git'), (3, 'HTML');\nINSERT INTO enrollments VALUES (2, 1), (1, 1), (1, 2);",
      "expected": "Алим|Git\nАлим|SQL\nМадина|SQL"
     },
     {
      "setup": "CREATE TABLE students (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE courses (id INT PRIMARY KEY, title VARCHAR(50));\nCREATE TABLE enrollments (student_id INT, course_id INT, PRIMARY KEY (student_id, course_id));\nINSERT INTO students VALUES (5, 'Лола');\nINSERT INTO courses VALUES (8, 'Docker'), (9, 'CSS');\nINSERT INTO enrollments VALUES (5, 8);",
      "expected": "Лола|Docker"
     },
     {
      "setup": "CREATE TABLE students (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE courses (id INT PRIMARY KEY, title VARCHAR(50));\nCREATE TABLE enrollments (student_id INT, course_id INT, PRIMARY KEY (student_id, course_id));\nINSERT INTO students VALUES (1, 'Рустам'), (2, 'Анна');\nINSERT INTO courses VALUES (2, 'Python'), (1, 'Flask');\nINSERT INTO enrollments VALUES (1, 1), (2, 1), (1, 2);",
      "expected": "Анна|Flask\nРустам|Flask\nРустам|Python"
     }
    ]
   },
   {
    "q": "Посчитайте выручку по категориям. Выручка — это сумма произведений количества на цену по всем позициям заказов.\n\nТаблицы:\ncategories: id — номер, name — название категории (не повторяется).\nproducts: id — номер, category_id — номер категории, price — цена, целое число.\norder_items: order_id — номер заказа, product_id — номер товара, qty — количество.\n\nВыходные данные:\nСтолбцы name и revenue — только категории, где что-то продано. Сортировка по revenue от большего к меньшему, при равенстве — по name.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT c.name, SUM(i.qty * p.price) AS revenue\nFROM categories AS c\nJOIN products AS p ON p.category_id = c.id\nJOIN order_items AS i ON i.product_id = p.id\nGROUP BY c.id, c.name\nORDER BY revenue DESC, c.name;",
    "method": "Идём по цепочке ключей: категория, товар, позиция заказа. Сначала каждая позиция получает цену и категорию, потом произведения складываются внутри группы. Таблица заказов здесь не нужна, лишние соединения не добавляйте.",
    "tests": [
     {
      "setup": "CREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE products (id INT PRIMARY KEY, category_id INT, price INT);\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT, PRIMARY KEY (order_id, product_id));\nINSERT INTO categories VALUES (1, 'напитки'), (2, 'быт'), (3, 'игры');\nINSERT INTO products VALUES (1, 1, 25), (2, 1, 200), (3, 2, 12);\nINSERT INTO order_items VALUES (10, 1, 2), (10, 2, 1), (11, 3, 5), (12, 1, 1);",
      "expected": "напитки|275\nбыт|60"
     },
     {
      "setup": "CREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE products (id INT PRIMARY KEY, category_id INT, price INT);\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT, PRIMARY KEY (order_id, product_id));\nINSERT INTO categories VALUES (1, 'обувь'), (2, 'книги');\nINSERT INTO products VALUES (1, 1, 100), (2, 2, 50);\nINSERT INTO order_items VALUES (1, 1, 1), (1, 2, 2);",
      "expected": "книги|100\nобувь|100"
     },
     {
      "setup": "CREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE products (id INT PRIMARY KEY, category_id INT, price INT);\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT, PRIMARY KEY (order_id, product_id));\nINSERT INTO categories VALUES (4, 'мебель');\nINSERT INTO products VALUES (9, 4, 1500), (8, 4, 700);\nINSERT INTO order_items VALUES (3, 9, 1), (4, 8, 3);",
      "expected": "мебель|3600"
     }
    ]
   },
   {
    "q": "Покажите каждого сотрудника и его начальника. Оба хранятся в одной таблице.\n\nТаблицы:\nemployees: id — номер, name — имя, manager_id — номер начальника из этой же таблицы или NULL, если начальника нет.\n\nВыходные данные:\nСтолбцы employee и manager. Если начальника нет, выведите в manager знак «-». Сортировка по номеру сотрудника.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT e.name AS employee, COALESCE(m.name, '-') AS manager\nFROM employees AS e\nLEFT JOIN employees AS m ON e.manager_id = m.id\nORDER BY e.id;",
    "method": "Соединяем таблицу с собой: копия e — сотрудники, копия m — начальники. Условие легко перевернуть по ошибке: e.id = m.manager_id вывело бы подчинённых вместо начальников. LEFT JOIN сохраняет директора.",
    "tests": [
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), manager_id INT);\nINSERT INTO employees VALUES (1, 'Рустам', NULL), (2, 'Лола', 1), (3, 'Анна', 2);",
      "expected": "Рустам|-\nЛола|Рустам\nАнна|Лола"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), manager_id INT);\nINSERT INTO employees VALUES (1, 'Алим', 5), (5, 'Мадина', NULL), (3, 'Тимур', 5);",
      "expected": "Алим|Мадина\nТимур|Мадина\nМадина|-"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), manager_id INT);\nINSERT INTO employees VALUES (8, 'Комрон', NULL);",
      "expected": "Комрон|-"
     }
    ]
   },
   {
    "q": "Для каждого клиента покажите сумму его оплат за 2025 год. Клиенты без оплат в этом году должны остаться в списке с нулём.\n\nТаблицы:\nclients: id — номер, name — имя.\npayments: id — номер оплаты, client_id — номер клиента, paid_at — дата (DATE), amount — сумма, целое число.\n\nВыходные данные:\nСтолбцы: номер клиента, имя, сумма за 2025 год. Сортировка по номеру клиента.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT c.id, c.name, COALESCE(SUM(p.amount), 0) AS total\nFROM clients AS c\nLEFT JOIN payments AS p\n    ON p.client_id = c.id\n   AND p.paid_at >= '2025-01-01'\n   AND p.paid_at < '2026-01-01'\nGROUP BY c.id, c.name\nORDER BY c.id;",
    "method": "Условие по дате стоит в ON. В WHERE оно выбросило бы клиентов без оплат: у них paid_at равен NULL. SUM по пустой группе даёт NULL, поэтому нужен COALESCE.",
    "tests": [
     {
      "setup": "CREATE TABLE clients (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE payments (id INT PRIMARY KEY, client_id INT, paid_at DATE, amount INT);\nINSERT INTO clients VALUES (1, 'Алим'), (2, 'Мадина'), (3, 'Тимур');\nINSERT INTO payments VALUES (1, 1, '2025-01-01', 100), (2, 1, '2025-12-31', 50), (3, 2, '2024-12-31', 900);",
      "expected": "1|Алим|150\n2|Мадина|0\n3|Тимур|0"
     },
     {
      "setup": "CREATE TABLE clients (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE payments (id INT PRIMARY KEY, client_id INT, paid_at DATE, amount INT);\nINSERT INTO clients VALUES (4, 'Лола');\nINSERT INTO payments VALUES (1, 4, '2026-01-01', 70);",
      "expected": "4|Лола|0"
     },
     {
      "setup": "CREATE TABLE clients (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE payments (id INT PRIMARY KEY, client_id INT, paid_at DATE, amount INT);\nINSERT INTO clients VALUES (1, 'Анна'), (2, 'Рустам');\nINSERT INTO payments VALUES (1, 2, '2025-06-10', 30), (2, 1, '2025-07-01', 5), (3, 2, '2023-06-10', 1000);",
      "expected": "1|Анна|5\n2|Рустам|30"
     }
    ]
   },
   {
    "q": "Создайте таблицу позиций заказа для MySQL. При удалении заказа его позиции должны исчезать сами.\n\nЧто нужно написать:\nОдну команду CREATE TABLE для таблицы order_items:\nid — целое число, первичный ключ;\norder_id — целое число, обязательное, внешний ключ на столбец id таблицы orders, с каскадным удалением;\nqty — целое число, обязательное.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE TABLE order_items (\n    id INT PRIMARY KEY,\n    order_id INT NOT NULL,\n    qty INT NOT NULL,\n    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE\n);",
    "method": "Внешний ключ пишем отдельной строкой: короткую запись REFERENCES рядом со столбцом MySQL 8.4 не выполняет. Позиция без заказа бессмысленна, поэтому подходит CASCADE. SET NULL здесь невозможен: столбец объявлен NOT NULL.",
    "tests": [
     {
      "check": "has(/create\\s+table\\s+(if\\s+not\\s+exists\\s+)?`?order_items`?\\s*\\(/i) && has(/`?\\border_id`?\\s+int(eger)?\\s+(unsigned\\s+)?not\\s+null/i) && has(/`?\\bqty`?\\s+int(eger)?\\s+(unsigned\\s+)?not\\s+null/i) && has(/primary\\s+key/i)",
      "label": "Столбцы описаны верно"
     },
     {
      "check": "has(/,\\s*(constraint\\s+(`?\\w+`?\\s+)?)?foreign\\s+key\\s*(`?\\w+`?\\s*)?\\(\\s*`?order_id`?\\s*\\)\\s*references\\s+`?orders`?\\s*\\(\\s*`?id`?\\s*\\)/i)",
      "label": "Внешний ключ объявлен отдельной строкой"
     },
     {
      "check": "has(/references\\s+`?orders`?\\s*\\(\\s*`?id`?\\s*\\)\\s*(on\\s+update\\s+(cascade|restrict|no\\s+action)\\s+)?on\\s+delete\\s+cascade/i)",
      "label": "Позиции удаляются вместе с заказом"
     }
    ]
   },
   {
    "q": "Найдите все пары рейсов, которые вылетают из одного города в один день, чтобы пассажиры могли обменяться билетами.\n\nТаблицы:\nflights: id — номер рейса, city — город вылета, fly_date — дата вылета (DATE).\n\nВыходные данные:\nСтолбцы: номер первого рейса, номер второго рейса, город. Первый номер всегда меньше второго, каждая пара выводится один раз. Сортировка по первому номеру, затем по второму. Хотя бы одна пара есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT a.id, b.id, a.city\nFROM flights AS a\nJOIN flights AS b\n    ON a.city = b.city\n   AND a.fly_date = b.fly_date\n   AND a.id < b.id\nORDER BY a.id, b.id;",
    "method": "Соединяем таблицу с собой по двум равенствам. Условие a.id < b.id не даёт рейсу составить пару с собой и убирает зеркальные пары. Со знаком <> каждая пара вышла бы дважды.",
    "tests": [
     {
      "setup": "CREATE TABLE flights (id INT PRIMARY KEY, city VARCHAR(50), fly_date DATE);\nINSERT INTO flights VALUES (1, 'Душанбе', '2025-05-01'), (2, 'Худжанд', '2025-05-01'), (3, 'Душанбе', '2025-05-01'), (4, 'Душанбе', '2025-05-02');",
      "expected": "1|3|Душанбе"
     },
     {
      "setup": "CREATE TABLE flights (id INT PRIMARY KEY, city VARCHAR(50), fly_date DATE);\nINSERT INTO flights VALUES (7, 'Куляб', '2025-06-01'), (5, 'Куляб', '2025-06-01'), (6, 'Куляб', '2025-06-01');",
      "expected": "5|6|Куляб\n5|7|Куляб\n6|7|Куляб"
     },
     {
      "setup": "CREATE TABLE flights (id INT PRIMARY KEY, city VARCHAR(50), fly_date DATE);\nINSERT INTO flights VALUES (1, 'Худжанд', '2025-01-01'), (2, 'Душанбе', '2025-01-02'), (3, 'Душанбе', '2025-01-02'), (4, 'Худжанд', '2025-01-01');",
      "expected": "1|4|Худжанд\n2|3|Душанбе"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что хранит внешний ключ?",
    "o": [
     "Пароль для доступа к таблице",
     "Номер строки другой таблицы",
     "Копию всей связанной строки",
     "Порядковый номер столбца"
    ],
    "a": 1,
    "e": "В нём лежит значение первичного ключа связанной строки."
   },
   {
    "q": "Какие строки вернёт INNER JOIN?",
    "o": [
     "Все строки обеих таблиц",
     "Только строки, для которых нашлась пара",
     "Все строки левой таблицы",
     "Только строки без пары"
    ],
    "a": 1,
    "e": "Строка без пары в результат не попадает, с какой бы стороны она ни была."
   },
   {
    "q": "Что LEFT JOIN подставит в столбцы правой таблицы, если пары нет?",
    "o": [
     "Нули",
     "NULL",
     "Пустые строки",
     "Предыдущие значения"
    ],
    "a": 1,
    "e": "Строка слева сохраняется, а недостающие столбцы получают NULL."
   },
   {
    "q": "Как найти покупателей без заказов?",
    "o": [
     "LEFT JOIN и условие WHERE o.id IS NULL",
     "JOIN и условие WHERE o.id = 0",
     "LEFT JOIN и условие WHERE o.id = NULL",
     "JOIN и условие HAVING COUNT(*) = 0"
    ],
    "a": 0,
    "e": "LEFT JOIN сохраняет покупателя, а IS NULL оставляет только тех, у кого пары нет."
   },
   {
    "q": "Почему после LEFT JOIN считают COUNT(o.id), а не COUNT(*)?",
    "o": [
     "COUNT(*) не работает вместе с JOIN",
     "COUNT(o.id) уберёт повторы",
     "COUNT(*) считает строки в обеих таблицах",
     "COUNT(*) даст 1 тем, у кого пары нет"
    ],
    "a": 3,
    "e": "Для строки без пары остаётся одна строка с NULL. COUNT(o.id) её не считает."
   },
   {
    "q": "Что сделает условие o.amount > 100 в WHERE после LEFT JOIN orders AS o?",
    "o": [
     "Уберёт строки без заказов",
     "Ничего не изменит",
     "Вызовет ошибку",
     "Удвоит строки"
    ],
    "a": 0,
    "e": "У строк без пары amount равен NULL, сравнение не истинно. Такие условия пишут в ON."
   },
   {
    "q": "Что означает ошибка «Column 'id' in field list is ambiguous»?",
    "o": [
     "Столбца id нет ни в одной таблице",
     "Столбец id содержит повторы",
     "Столбец id есть в нескольких таблицах",
     "Столбец id нельзя выводить"
    ],
    "a": 2,
    "e": "Укажите таблицу: o.id или c.id."
   },
   {
    "q": "Зачем при поиске пар в одной таблице пишут a.id < b.id?",
    "o": [
     "Чтобы запрос работал быстрее",
     "Чтобы не было пар с собой и повторов",
     "Чтобы результат был отсортирован",
     "Чтобы пропустить строки с NULL"
    ],
    "a": 1,
    "e": "Без условия каждая строка нашла бы себя, а каждая пара вышла бы дважды."
   },
   {
    "q": "Что делает ON DELETE CASCADE?",
    "o": [
     "Запрещает удалять родительскую строку",
     "Записывает NULL в дочерние строки",
     "Удаляет дочерние строки вместе с родителем",
     "Создаёт копию удалённых строк"
    ],
    "a": 2,
    "e": "Удобно для частей целого, например комментариев статьи. Но одно удаление может затронуть много строк."
   },
   {
    "q": "Что получится, если соединить 100 и 50 строк без условия ON?",
    "o": [
     "5000 строк",
     "150 строк",
     "50 строк",
     "Ни одной строки"
    ],
    "a": 0,
    "e": "Каждая строка соединится с каждой: 100 × 50. Это декартово произведение."
   }
  ]
 },
 {
  "id": "my-3-4",
  "body": "## Запрос внутри запроса\nНекоторые вопросы состоят из двух шагов. «Какие товары дороже среднего?» Сначала нужно узнать среднюю цену, потом сравнить с ней каждую. Можно выполнить два запроса и переписать число руками, но завтра цены изменятся.\n\n**Подзапрос** — это `SELECT` в скобках внутри другого запроса. Сервер сам вычисляет внутреннюю часть и подставляет результат во внешнюю.\n\nТаблицы для примеров:\n```sql\nCREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), category VARCHAR(50), price INT);\nINSERT INTO products VALUES\n    (1, 'Чай', 'напитки', 30), (2, 'Кофе', 'напитки', 200), (3, 'Мыло', 'быт', 10), (4, 'Лампа', 'быт', 160);\nCREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nINSERT INTO customers VALUES (1, 'Алим'), (2, 'Мадина'), (3, 'Тимур');\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, product_id INT, amount INT);\nINSERT INTO orders VALUES (10, 1, 2, 200), (11, 1, 1, 60), (12, 2, 4, 160), (13, NULL, 1, 30);\n```\n\n## Подзапрос в WHERE\nЕсли подзапрос возвращает **одно значение**, его ставят на место обычного числа или строки:\n```sql\nSELECT name, price\nFROM products\nWHERE price > (SELECT AVG(price) FROM products)\nORDER BY price;\n-- Лампа | 160\n-- Кофе  | 200\n```\nВнутренний запрос вернул 100, и внешний превратился в `WHERE price > 100`. Просто написать `WHERE price > AVG(price)` нельзя: агрегатные функции в `WHERE` запрещены.\n\nТак же находят строку с наибольшим значением:\n```sql\nSELECT name FROM products WHERE price = (SELECT MAX(price) FROM products);\n-- Кофе\n```\nВ отличие от `ORDER BY price DESC LIMIT 1`, этот запрос покажет **все** товары с наибольшей ценой, если их несколько.\n\nКогда подзапрос возвращает несколько строк, знак `=` не справится:\n```sql\nSELECT name FROM customers WHERE id = (SELECT customer_id FROM orders);\n-- ERROR 1242 (21000): Subquery returns more than 1 row\n```\nА если подзапрос не нашёл ничего, результат — `NULL`, и сравнение с ним никогда не истинно.\n\n### Связанный подзапрос\nПодзапрос может обращаться к строке внешнего запроса. Товары дороже среднего **в своей категории**:\n```sql\nSELECT p.name, p.category\nFROM products AS p\nWHERE p.price > (SELECT AVG(x.price) FROM products AS x WHERE x.category = p.category)\nORDER BY p.name;\n-- Кофе  | напитки\n-- Лампа | быт\n```\nВнутри используется `p.category` из внешней строки, поэтому такой подзапрос называют **связанным**. По смыслу он вычисляется заново для каждой строки. На больших таблицах это бывает медленно.\n\n## IN и EXISTS\n### IN — значение есть в списке\nСписок для `IN` можно получить запросом:\n```sql\nSELECT name FROM customers\nWHERE id IN (SELECT customer_id FROM orders)\nORDER BY name;\n-- Алим\n-- Мадина\n```\nПодзапрос должен вернуть ровно один столбец. Повторы в списке не мешают: Алим сделал два заказа, но выведен один раз. С `JOIN` он появился бы дважды.\n\n### EXISTS — есть ли хоть одна строка\n```sql\nSELECT c.name\nFROM customers AS c\nWHERE EXISTS (SELECT 1 FROM orders AS o WHERE o.customer_id = c.id AND o.amount > 100)\nORDER BY c.name;\n-- Алим\n-- Мадина\n```\n`EXISTS` не интересует, что вернул подзапрос. Важно только, нашлась ли строка. Поэтому внутри пишут `SELECT 1`. Удобно, когда условие состоит из нескольких частей.\n\n### Ловушка NOT IN и NULL\nКто не сделал ни одного заказа? Хочется написать так:\n```sql\nSELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM orders);\n-- Empty set\n```\nОтвет пустой, хотя заказов нет у Тимура! Виноват заказ 13, где `customer_id` равен `NULL`. Условие `3 NOT IN (1, 1, 2, NULL)` означает «3 не равно 1, и не равно 2, и не равно NULL», а сравнение с `NULL` даёт «неизвестно». Поэтому строка не проходит никогда.\n\nНадёжный вариант — `NOT EXISTS`:\n```sql\nSELECT c.name\nFROM customers AS c\nWHERE NOT EXISTS (SELECT 1 FROM orders AS o WHERE o.customer_id = c.id);\n-- Тимур\n```\nПравило: для вопроса «кого нет» берите `NOT EXISTS` или `LEFT JOIN ... IS NULL`.\n\n> IN и EXISTS в MySQL 8 обычно одинаково быстры: сервер сам приводит их к соединению. Выбирайте то, что понятнее.\n\n## Подзапрос в FROM\nРезультат запроса — это таблица, значит, из неё тоже можно выбирать. Подзапрос в `FROM` называют **производной таблицей**:\n```sql\nSELECT MAX(t.cnt) AS max_orders\nFROM (\n    SELECT customer_id, COUNT(*) AS cnt\n    FROM orders\n    WHERE customer_id IS NOT NULL\n    GROUP BY customer_id\n) AS t;\n-- 2\n```\nСначала посчитали заказы каждого клиента, потом взяли наибольшее число. Написать `MAX(COUNT(*))` нельзя, поэтому нужны два уровня. Псевдоним обязателен:\n```sql\nSELECT cnt FROM (SELECT COUNT(*) AS cnt FROM orders);\n-- ERROR 1248 (42000): Every derived table must have its own alias\n```\n\n### Как не удвоить суммы\nВ прошлом уроке мы видели беду: если присоединить к клиенту сразу две таблицы «многих», строки размножатся. Лечение — сначала свернуть каждую таблицу до одной строки на клиента, потом соединить:\n```sql\nSELECT c.name, IFNULL(o.total, 0) AS total\nFROM customers AS c\nLEFT JOIN (\n    SELECT customer_id, SUM(amount) AS total\n    FROM orders\n    GROUP BY customer_id\n) AS o ON o.customer_id = c.id\nORDER BY c.id;\n-- Алим   | 260\n-- Мадина | 160\n-- Тимур  | 0\n```\nВторую таблицу, например оплаты, присоединяют таким же отдельным подзапросом.\n\n### Подзапрос в SELECT\nПодзапрос, возвращающий одно значение, можно поставить и в список столбцов: `SELECT name, price - (SELECT MIN(price) FROM products) AS diff FROM products`.\n\n### Подзапрос в UPDATE и DELETE\nЗдесь у MySQL есть ограничение: нельзя менять таблицу и читать её же в подзапросе.\n```sql\nDELETE FROM products WHERE price < (SELECT AVG(price) FROM products);\n-- ERROR 1093 (HY000): You can't specify target table 'products' for update in FROM clause\n```\nОбход — завернуть чтение в производную таблицу: `WHERE price < (SELECT a FROM (SELECT AVG(price) AS a FROM products) AS t)`.\n\n## UNION и UNION ALL\n`JOIN` соединяет таблицы **вширь**, добавляя столбцы. `UNION` складывает результаты запросов **вниз**, добавляя строки:\n```sql\nSELECT name FROM customers\nUNION\nSELECT name FROM products\nORDER BY name;\n-- Алим, Кофе, Лампа, Мадина, Мыло, Тимур, Чай\n```\nПравила:\n- в каждом `SELECT` одинаковое число столбцов, иначе ошибка 1222;\n- столбцы сопоставляются **по порядку**, а не по именам. Имена берутся из первого запроса;\n- `ORDER BY` в самом конце относится ко всему результату.\n\nРазница между двумя видами:\n- `UNION` убирает повторяющиеся строки. Для этого серверу нужна лишняя работа;\n- `UNION ALL` оставляет всё как есть и работает быстрее.\n\n```sql\nSELECT 1 AS n UNION SELECT 1 UNION SELECT 2;           -- две строки: 1, 2\nSELECT 1 AS n UNION ALL SELECT 1 UNION ALL SELECT 2;   -- три строки: 1, 1, 2\n```\nЕсли повторов быть не может или они нужны, пишите `UNION ALL`. Особенно осторожно с деньгами: `UNION` превратит два одинаковых платежа в один.\n\nУдобный приём — подписать, откуда взята строка:\n```sql\nSELECT 'клиент' AS kind, name FROM customers WHERE id = 1\nUNION ALL\nSELECT 'товар', name FROM products WHERE id = 1;\n-- клиент | Алим\n-- товар  | Чай\n```\nНачиная с версии 8.0.31 есть ещё `INTERSECT` — строки, которые есть в обоих результатах, и `EXCEPT` — строки первого результата, которых нет во втором.\n\n## WITH: запрос с именами шагов\nВложенные скобки быстро становятся нечитаемыми. **CTE** (common table expression, «общее табличное выражение») позволяет дать подзапросу имя и вынести его в начало:\n```sql\nWITH totals AS (\n    SELECT customer_id, SUM(amount) AS total\n    FROM orders\n    WHERE customer_id IS NOT NULL\n    GROUP BY customer_id\n)\nSELECT c.name, t.total\nFROM totals AS t\nJOIN customers AS c ON c.id = t.customer_id\nWHERE t.total > (SELECT AVG(total) FROM totals)\nORDER BY c.name;\n-- Алим | 260\n```\nЧитается сверху вниз, как рецепт: сначала суммы клиентов, потом те, кто выше среднего. Обратите внимание: к `totals` обратились дважды. С обычным подзапросом пришлось бы повторять его текст.\n\nШагов может быть несколько, слово `WITH` пишут один раз, шаги разделяют запятой. Каждый следующий видит предыдущие:\n```sql\nWITH cat AS (\n    SELECT category, AVG(price) AS avg_price FROM products GROUP BY category\n),\nbest AS (\n    SELECT MAX(avg_price) AS top_price FROM cat\n)\nSELECT cat.category\nFROM cat JOIN best ON cat.avg_price = best.top_price;\n-- напитки\n```\nCTE живёт только внутри одного запроса. В базе ничего не создаётся.\n\n## Рекурсивный CTE\nНекоторые данные устроены как дерево: раздел — подраздел — подподраздел. Глубина заранее неизвестна, и сколько писать `JOIN`, непонятно. Помогает **рекурсивный CTE** — запрос, который обращается к собственному результату.\n\nНачнём с простого счётчика:\n```sql\nWITH RECURSIVE nums AS (\n    SELECT 1 AS n\n    UNION ALL\n    SELECT n + 1 FROM nums WHERE n < 5\n)\nSELECT n FROM nums;\n-- 1, 2, 3, 4, 5 — каждое число на своей строке\n```\nОн состоит из двух частей, соединённых `UNION ALL`:\n- **начало** — `SELECT 1`, выполняется один раз;\n- **шаг** — берёт строки, полученные на прошлом шаге, и делает из них новые.\n\nШаг повторяется, пока даёт хотя бы одну строку. Когда `n` стало равно 5, условие `n < 5` не выполнилось, новых строк нет, и работа закончена. Забудете условие — сервер остановит запрос после 1000 шагов с ошибкой 3636. Предел задаёт настройка `cte_max_recursion_depth`.\n\n### Обход дерева\n```sql\nCREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50), parent_id INT);\nINSERT INTO categories VALUES\n    (1, 'Техника', NULL), (2, 'Телефоны', 1), (3, 'Чехлы', 2), (4, 'Книги', NULL), (5, 'Ноутбуки', 1);\n\nWITH RECURSIVE tree AS (\n    SELECT id, name, 0 AS level\n    FROM categories\n    WHERE id = 1\n    UNION ALL\n    SELECT c.id, c.name, t.level + 1\n    FROM categories AS c\n    JOIN tree AS t ON c.parent_id = t.id\n)\nSELECT level, name FROM tree ORDER BY level, id;\n-- 0 | Техника\n-- 1 | Телефоны\n-- 1 | Ноутбуки\n-- 2 | Чехлы\n```\nНачало — сам раздел «Техника». Каждый шаг находит детей тех строк, что получены на прошлом шаге. Столбец `level` считает глубину. «Книги» не попали: до них из «Техники» не добраться. Чтобы пройти вверх, от подраздела к корню, условие переворачивают: `ON c.id = t.parent_id`.\n\n### Путь строкой\nПолный путь собирают склейкой. Тут в MySQL есть тонкость: ширину столбца задаёт **начальная** часть, поэтому в ней тип расширяют явно:\n```sql\nWITH RECURSIVE paths AS (\n    SELECT id, CAST(name AS CHAR(200)) AS path FROM categories WHERE parent_id IS NULL\n    UNION ALL\n    SELECT c.id, CONCAT(p.path, ' / ', c.name)\n    FROM categories AS c JOIN paths AS p ON c.parent_id = p.id\n)\nSELECT path FROM paths ORDER BY path;\n-- Книги\n-- Техника\n-- Техника / Ноутбуки\n-- Техника / Телефоны\n-- Техника / Телефоны / Чехлы\n```\nБез `CAST` длинный путь не поместится, и запрос закончится ошибкой `Data too long for column 'path'`.\n\n### Календарь без пропусков\nОтчёт по дням теряет дни без продаж: группировать нечего. Создайте все даты рекурсией и присоедините к ним данные через `LEFT JOIN`:\n```sql\nWITH RECURSIVE days AS (\n    SELECT CAST('2025-03-01' AS DATE) AS d\n    UNION ALL\n    SELECT d + INTERVAL 1 DAY FROM days WHERE d < '2025-03-03'\n)\nSELECT d FROM days;\n-- 2025-03-01, 2025-03-02, 2025-03-03\n```\n\n## Что выбрать\n- Нужны столбцы из обеих таблиц — `JOIN`.\n- Нужно только проверить, есть ли связанная строка, — `EXISTS` или `IN`.\n- Сравнить с одним итогом — подзапрос в `WHERE`.\n- Расчёт в несколько шагов — `WITH`.\n- Дерево или последовательность — `WITH RECURSIVE`.\n\n## Частые ошибки\n- `=` вместо `IN`, когда подзапрос возвращает много строк.\n- `NOT IN` с подзапросом, где бывает `NULL`: ответ пустой.\n- Производная таблица без псевдонима.\n- `UNION` вместо `UNION ALL` для платежей: одинаковые строки пропали.\n- Рекурсия без условия остановки или по данным с кольцом, где раздел оказался собственным предком.\n\n## Итоги\n- Подзапрос — `SELECT` в скобках. Он возвращает одно значение, список или таблицу.\n- `EXISTS` проверяет, есть ли строка. Для отрицания надёжен `NOT EXISTS`.\n- Подзапрос в `FROM` требует псевдонима и помогает считать итоги итогов.\n- `UNION ALL` складывает строки, `UNION` ещё и убирает повторы.\n- `WITH` даёт шагам имена и делает запрос читаемым.\n- Рекурсивный CTE = начало + `UNION ALL` + шаг с условием остановки.",
  "tasks": [
   {
    "q": "Найдите сотрудников, которые зарабатывают больше среднего по компании.\n\nТаблицы:\nemployees: id — номер, name — имя, salary — зарплата, целое число. Хотя бы один такой сотрудник есть всегда.\n\nВыходные данные:\nСтолбцы name и salary. Сортировка по salary от большей к меньшей, при равенстве — по id.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary) FROM employees)\nORDER BY salary DESC, id;",
    "method": "Подзапрос возвращает одно число — среднюю зарплату, и внешний запрос сравнивает с ним каждую строку. Написать WHERE salary > AVG(salary) нельзя: агрегатные функции в WHERE запрещены.",
    "tests": [
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), salary INT);\nINSERT INTO employees VALUES (1, 'Алим', 100), (2, 'Мадина', 300), (3, 'Тимур', 200), (4, 'Лола', 400);",
      "expected": "Лола|400\nМадина|300"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), salary INT);\nINSERT INTO employees VALUES (1, 'Анна', 500), (2, 'Рустам', 500), (3, 'Комрон', 100);",
      "expected": "Анна|500\nРустам|500"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), salary INT);\nINSERT INTO employees VALUES (1, 'Нигора', 10), (2, 'Фарход', 11);",
      "expected": "Фарход|11"
     }
    ]
   },
   {
    "q": "Выведите имена клиентов, которые покупали товар «Кофе». Каждый клиент должен появиться один раз.\n\nТаблицы:\ncustomers: id — номер, name — имя.\norders: id — номер заказа, customer_id — номер клиента, product — название товара.\n\nВыходные данные:\nСтолбец name. Сортировка по номеру клиента. Хотя бы один такой клиент есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name\nFROM customers\nWHERE id IN (SELECT customer_id FROM orders WHERE product = 'Кофе')\nORDER BY id;",
    "method": "Подзапрос собирает номера покупателей кофе, внешний запрос оставляет клиентов из этого списка. Повторы в списке не важны, поэтому DISTINCT не нужен. С JOIN клиент с двумя покупками кофе вышел бы дважды.",
    "tests": [
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, product VARCHAR(50));\nINSERT INTO customers VALUES (1, 'Алим'), (2, 'Мадина'), (3, 'Тимур');\nINSERT INTO orders VALUES (1, 3, 'Кофе'), (2, 1, 'Чай'), (3, 3, 'Кофе'), (4, 2, 'Кофе');",
      "expected": "Мадина\nТимур"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, product VARCHAR(50));\nINSERT INTO customers VALUES (1, 'Лола'), (2, 'Лола');\nINSERT INTO orders VALUES (1, 1, 'Кофе'), (2, 2, 'Кофе'), (3, 1, 'Кофе');",
      "expected": "Лола\nЛола"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, product VARCHAR(50));\nINSERT INTO customers VALUES (4, 'Анна'), (5, 'Рустам');\nINSERT INTO orders VALUES (1, 4, 'Кофе'), (2, 5, 'Кофейник');",
      "expected": "Анна"
     }
    ]
   },
   {
    "q": "Найдите авторов, у которых нет ни одной книги. Учтите: у некоторых книг автор неизвестен (NULL).\n\nТаблицы:\nauthors: id — номер, name — имя.\nbooks: id — номер, author_id — номер автора или NULL, title — название.\n\nВыходные данные:\nСтолбец name. Сортировка по id автора. Хотя бы один такой автор есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT a.name\nFROM authors AS a\nWHERE NOT EXISTS (SELECT 1 FROM books AS b WHERE b.author_id = a.id)\nORDER BY a.id;",
    "method": "NOT IN здесь опасен: из-за NULL в списке он вернул бы пустой ответ. NOT EXISTS проверяет, есть ли строка с нужным номером, и NULL ему не мешает. Второй верный путь — LEFT JOIN с условием b.id IS NULL.",
    "tests": [
     {
      "setup": "CREATE TABLE authors (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE books (id INT PRIMARY KEY, author_id INT, title VARCHAR(50));\nINSERT INTO authors VALUES (1, 'Айни'), (2, 'Чехов'), (3, 'Турсунзаде');\nINSERT INTO books VALUES (1, 2, 'Каштанка'), (2, NULL, 'Сказки');",
      "expected": "Айни\nТурсунзаде"
     },
     {
      "setup": "CREATE TABLE authors (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE books (id INT PRIMARY KEY, author_id INT, title VARCHAR(50));\nINSERT INTO authors VALUES (5, 'Рудаки');",
      "expected": "Рудаки"
     },
     {
      "setup": "CREATE TABLE authors (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE books (id INT PRIMARY KEY, author_id INT, title VARCHAR(50));\nINSERT INTO authors VALUES (1, 'Толстой'), (2, 'Гоголь'), (3, 'Пушкин');\nINSERT INTO books VALUES (1, 1, 'Детство'), (2, 1, 'Юность'), (3, 3, 'Метель'), (4, NULL, 'Письма');",
      "expected": "Гоголь"
     }
    ]
   },
   {
    "q": "Соберите одну ленту событий из двух таблиц: оплат и возвратов. Одинаковые строки терять нельзя.\n\nТаблицы:\npayments: id — номер, day — дата (DATE), amount — сумма.\nrefunds: id — номер, day — дата (DATE), amount — сумма.\n\nВыходные данные:\nСтолбцы day, kind (слово «оплата» или «возврат»), amount. Сортировка по day, затем по kind, затем по amount.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT day, 'оплата' AS kind, amount FROM payments\nUNION ALL\nSELECT day, 'возврат', amount FROM refunds\nORDER BY day, kind, amount;",
    "method": "UNION ALL складывает строки двух запросов. Обычный UNION убрал бы повторы: две одинаковые оплаты в один день стали бы одной, и сумма не сошлась бы. ORDER BY в конце сортирует всю ленту.",
    "tests": [
     {
      "setup": "CREATE TABLE payments (id INT PRIMARY KEY, day DATE, amount INT);\nCREATE TABLE refunds (id INT PRIMARY KEY, day DATE, amount INT);\nINSERT INTO payments VALUES (1, '2025-03-02', 100), (2, '2025-03-01', 50), (3, '2025-03-02', 100);\nINSERT INTO refunds VALUES (1, '2025-03-02', 100);",
      "expected": "2025-03-01|оплата|50\n2025-03-02|возврат|100\n2025-03-02|оплата|100\n2025-03-02|оплата|100"
     },
     {
      "setup": "CREATE TABLE payments (id INT PRIMARY KEY, day DATE, amount INT);\nCREATE TABLE refunds (id INT PRIMARY KEY, day DATE, amount INT);\nINSERT INTO refunds VALUES (1, '2025-01-10', 5), (2, '2024-12-31', 7);",
      "expected": "2024-12-31|возврат|7\n2025-01-10|возврат|5"
     },
     {
      "setup": "CREATE TABLE payments (id INT PRIMARY KEY, day DATE, amount INT);\nCREATE TABLE refunds (id INT PRIMARY KEY, day DATE, amount INT);\nINSERT INTO payments VALUES (1, '2025-05-05', 30), (2, '2025-05-05', 20);\nINSERT INTO refunds VALUES (1, '2025-05-06', 30);",
      "expected": "2025-05-05|оплата|20\n2025-05-05|оплата|30\n2025-05-06|возврат|30"
     }
    ]
   },
   {
    "q": "Узнайте, сколько заказов сделал самый активный клиент и сколько клиентов вообще что-то заказывали.\n\nТаблицы:\norders: id — номер заказа, customer_id — номер клиента (всегда указан). Есть хотя бы один заказ.\n\nВыходные данные:\nОдна строка: наибольшее число заказов у одного клиента и число клиентов с заказами.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT MAX(t.cnt) AS max_orders, COUNT(*) AS customers\nFROM (\n    SELECT customer_id, COUNT(*) AS cnt\n    FROM orders\n    GROUP BY customer_id\n) AS t;",
    "method": "Нужен итог по итогам, поэтому уровней два: внутри считаем заказы каждого клиента, снаружи берём максимум и число строк. В производной таблице одна строка на клиента, значит, COUNT(*) снаружи считает клиентов. Псевдоним t в MySQL обязателен.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT);\nINSERT INTO orders VALUES (1, 5), (2, 5), (3, 7), (4, 5), (5, 8);",
      "expected": "3|3"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT);\nINSERT INTO orders VALUES (1, 1);",
      "expected": "1|1"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT);\nINSERT INTO orders VALUES (1, 1), (2, 2), (3, 1), (4, 2);",
      "expected": "2|2"
     }
    ]
   },
   {
    "q": "Для каждого клиента покажите сумму заказов и сумму оплат. У клиента может быть много заказов и много оплат, а может не быть ни одной.\n\nТаблицы:\nclients: id — номер, name — имя.\norders: id — номер, client_id — номер клиента, amount — сумма, целое число.\npayments: id — номер, client_id — номер клиента, amount — сумма, целое число.\n\nВыходные данные:\nСтолбцы name, ordered, paid. Если заказов или оплат нет, выведите 0. Сортировка по id клиента.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH o AS (\n    SELECT client_id, SUM(amount) AS total FROM orders GROUP BY client_id\n),\np AS (\n    SELECT client_id, SUM(amount) AS total FROM payments GROUP BY client_id\n)\nSELECT c.name, COALESCE(o.total, 0) AS ordered, COALESCE(p.total, 0) AS paid\nFROM clients AS c\nLEFT JOIN o ON o.client_id = c.id\nLEFT JOIN p ON p.client_id = c.id\nORDER BY c.id;",
    "method": "Если соединить клиента сразу с заказами и оплатами, строки размножатся: 2 заказа и 3 оплаты дадут 6 строк, и суммы вырастут. Поэтому сначала сворачиваем каждую таблицу до одной строки на клиента, а потом соединяем.",
    "tests": [
     {
      "setup": "CREATE TABLE clients (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, client_id INT, amount INT);\nCREATE TABLE payments (id INT PRIMARY KEY, client_id INT, amount INT);\nINSERT INTO clients VALUES (1, 'Алим'), (2, 'Мадина');\nINSERT INTO orders VALUES (1, 1, 100), (2, 1, 200);\nINSERT INTO payments VALUES (1, 1, 50), (2, 1, 50), (3, 1, 100);",
      "expected": "Алим|300|200\nМадина|0|0"
     },
     {
      "setup": "CREATE TABLE clients (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, client_id INT, amount INT);\nCREATE TABLE payments (id INT PRIMARY KEY, client_id INT, amount INT);\nINSERT INTO clients VALUES (3, 'Тимур');\nINSERT INTO payments VALUES (1, 3, 70);",
      "expected": "Тимур|0|70"
     },
     {
      "setup": "CREATE TABLE clients (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, client_id INT, amount INT);\nCREATE TABLE payments (id INT PRIMARY KEY, client_id INT, amount INT);\nINSERT INTO clients VALUES (1, 'Лола'), (2, 'Анна');\nINSERT INTO orders VALUES (1, 2, 10), (2, 2, 10), (3, 1, 5);\nINSERT INTO payments VALUES (1, 2, 10), (2, 2, 10);",
      "expected": "Лола|5|0\nАнна|20|20"
     }
    ]
   },
   {
    "q": "Найдите самый дорогой товар в каждой категории. Если таких товаров несколько, покажите все.\n\nТаблицы:\nproducts: id — номер, name — название, category — категория, price — цена, целое число.\n\nВыходные данные:\nСтолбцы category, name, price. Сортировка по category, затем по name.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT p.category, p.name, p.price\nFROM products AS p\nWHERE p.price = (SELECT MAX(x.price) FROM products AS x WHERE x.category = p.category)\nORDER BY p.category, p.name;",
    "method": "Подзапрос связанный: он берёт категорию текущей строки и находит наибольшую цену именно в ней. Запрос с GROUP BY category и столбцом name MySQL отклонит: он не знает, какое название показать. Другой путь — соединить таблицу с подзапросом, где посчитан максимум по категориям.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), category VARCHAR(50), price INT);\nINSERT INTO products VALUES (1, 'Чай', 'напитки', 25), (2, 'Кофе', 'напитки', 200), (3, 'Мыло', 'быт', 12), (4, 'Губка', 'быт', 12);",
      "expected": "быт|Губка|12\nбыт|Мыло|12\nнапитки|Кофе|200"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), category VARCHAR(50), price INT);\nINSERT INTO products VALUES (1, 'Мяч', 'спорт', 200), (2, 'Книга', 'школа', 90), (3, 'Скакалка', 'спорт', 90);",
      "expected": "спорт|Мяч|200\nшкола|Книга|90"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), category VARCHAR(50), price INT);\nINSERT INTO products VALUES (1, 'Стол', 'мебель', 700);",
      "expected": "мебель|Стол|700"
     }
    ]
   },
   {
    "q": "Покажите весь раздел каталога вместе со всеми вложенными подразделами любой глубины. Начать нужно с раздела, у которого id равен 1.\n\nТаблицы:\ncategories: id — номер, name — название, parent_id — номер раздела-родителя или NULL. Раздел с id 1 есть всегда.\n\nВыходные данные:\nСтолбцы level и name: глубина (для начального раздела 0, для его детей 1 и так далее) и название. Сортировка по level, затем по id.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH RECURSIVE tree AS (\n    SELECT id, name, 0 AS level\n    FROM categories\n    WHERE id = 1\n    UNION ALL\n    SELECT c.id, c.name, t.level + 1\n    FROM categories AS c\n    JOIN tree AS t ON c.parent_id = t.id\n)\nSELECT level, name\nFROM tree\nORDER BY level, id;",
    "method": "Начальная часть берёт сам раздел. Шаг находит детей тех разделов, которые получены на прошлом шаге, и увеличивает глубину на 1. Когда детей больше нет, рекурсия заканчивается сама. Чужие разделы не попадают: до них нет пути от раздела 1.",
    "tests": [
     {
      "setup": "CREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50), parent_id INT);\nINSERT INTO categories VALUES (1, 'Техника', NULL), (2, 'Телефоны', 1), (3, 'Чехлы', 2), (4, 'Книги', NULL), (5, 'Ноутбуки', 1);",
      "expected": "0|Техника\n1|Телефоны\n1|Ноутбуки\n2|Чехлы"
     },
     {
      "setup": "CREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50), parent_id INT);\nINSERT INTO categories VALUES (1, 'Книги', NULL), (2, 'Игры', NULL), (3, 'Шахматы', 2);",
      "expected": "0|Книги"
     },
     {
      "setup": "CREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50), parent_id INT);\nINSERT INTO categories VALUES (9, 'Дом', NULL), (1, 'Кухня', 9), (4, 'Посуда', 1), (3, 'Чашки', 4), (2, 'Детские', 3);",
      "expected": "0|Кухня\n1|Посуда\n2|Чашки\n3|Детские"
     }
    ]
   },
   {
    "q": "В таблице билетов есть пропуски в нумерации. Найдите все свободные номера от 1 до наибольшего проданного.\n\nТаблицы:\ntickets: num — номер проданного билета, целое число от 1 до 500, первичный ключ.\n\nВыходные данные:\nОдин столбец: свободные номера по возрастанию. Хотя бы один свободный номер есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH RECURSIVE nums AS (\n    SELECT 1 AS n\n    UNION ALL\n    SELECT n + 1 FROM nums WHERE n < (SELECT MAX(num) FROM tickets)\n)\nSELECT nums.n\nFROM nums\nLEFT JOIN tickets AS t ON t.num = nums.n\nWHERE t.num IS NULL\nORDER BY nums.n;",
    "method": "Того, чего нет в таблице, SELECT показать не может. Поэтому сначала рекурсией создаём все номера, потом ищем среди них те, которым нет пары. Условие остановки сравнивает n с наибольшим проданным номером. По тому же принципу строят календарь без пропущенных дней.",
    "tests": [
     {
      "setup": "CREATE TABLE tickets (num INT PRIMARY KEY);\nINSERT INTO tickets VALUES (1), (2), (4), (7);",
      "expected": "3\n5\n6"
     },
     {
      "setup": "CREATE TABLE tickets (num INT PRIMARY KEY);\nINSERT INTO tickets VALUES (3);",
      "expected": "1\n2"
     },
     {
      "setup": "CREATE TABLE tickets (num INT PRIMARY KEY);\nINSERT INTO tickets VALUES (2), (3), (5), (4), (6);",
      "expected": "1"
     }
    ]
   },
   {
    "q": "Для каждого файла постройте полный путь от корневой папки. Папки и файлы лежат в одной таблице.\n\nТаблицы:\nnodes: id — номер, name — имя, kind — слово dir (папка) или file (файл), parent_id — номер папки, в которой лежит элемент, или NULL для корневых. Вложенность не больше 10 уровней, путь не длиннее 200 символов.\n\nВыходные данные:\nОдин столбец path — только для файлов: имена от корня, разделённые знаком /, без знака в начале. Сортировка по path.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH RECURSIVE paths AS (\n    SELECT id, kind, CAST(name AS CHAR(200)) AS path\n    FROM nodes\n    WHERE parent_id IS NULL\n    UNION ALL\n    SELECT n.id, n.kind, CONCAT(p.path, '/', n.name)\n    FROM nodes AS n\n    JOIN paths AS p ON n.parent_id = p.id\n)\nSELECT path\nFROM paths\nWHERE kind = 'file'\nORDER BY path;",
    "method": "Начинаем с корневых элементов и на каждом шаге дописываем имя к пути родителя. CAST в начальной части нужен настоящему MySQL: он берёт ширину столбца из неё и без расширения сообщит, что данные не помещаются. Отбор файлов ставим только в конце: если отфильтровать раньше, пропадут папки, через которые идёт путь.",
    "tests": [
     {
      "setup": "CREATE TABLE nodes (id INT PRIMARY KEY, name VARCHAR(20), kind VARCHAR(10), parent_id INT);\nINSERT INTO nodes VALUES (1, 'home', 'dir', NULL), (2, 'docs', 'dir', 1), (3, 'plan.txt', 'file', 2), (4, 'photo.jpg', 'file', 1), (5, 'empty', 'dir', 1);",
      "expected": "home/docs/plan.txt\nhome/photo.jpg"
     },
     {
      "setup": "CREATE TABLE nodes (id INT PRIMARY KEY, name VARCHAR(20), kind VARCHAR(10), parent_id INT);\nINSERT INTO nodes VALUES (1, 'readme.md', 'file', NULL), (2, 'src', 'dir', NULL), (3, 'main.py', 'file', 2);",
      "expected": "readme.md\nsrc/main.py"
     },
     {
      "setup": "CREATE TABLE nodes (id INT PRIMARY KEY, name VARCHAR(20), kind VARCHAR(10), parent_id INT);\nINSERT INTO nodes VALUES (4, 'a', 'dir', NULL), (3, 'b', 'dir', 4), (2, 'c', 'dir', 3), (1, 'deep.log', 'file', 2);",
      "expected": "a/b/c/deep.log"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему нельзя написать WHERE price > AVG(price)?",
    "o": [
     "AVG работает только с целыми числами",
     "Агрегатные функции в WHERE запрещены",
     "Нужно писать HAVING без GROUP BY",
     "AVG не умеет пропускать NULL"
    ],
    "a": 1,
    "e": "WHERE проверяет отдельные строки до подсчёта итогов. Среднее получают подзапросом."
   },
   {
    "q": "Что означает ошибка «Subquery returns more than 1 row»?",
    "o": [
     "В подзапросе слишком много столбцов",
     "Подзапрос не нашёл ни одной строки",
     "Знак = сравнивает с несколькими строками",
     "Подзапрос написан без псевдонима"
    ],
    "a": 2,
    "e": "Для списка значений нужен IN, а для = подзапрос должен вернуть одну строку."
   },
   {
    "q": "Почему NOT IN с подзапросом может вернуть пустой ответ?",
    "o": [
     "NOT IN работает только с текстом",
     "Подзапрос возвращает повторы",
     "В подзапросе нет ORDER BY",
     "В списке подзапроса есть NULL"
    ],
    "a": 3,
    "e": "Сравнение с NULL даёт «неизвестно», и условие не выполняется ни для одной строки."
   },
   {
    "q": "Что проверяет EXISTS?",
    "o": [
     "Что все строки одинаковы",
     "Что подзапрос вернул хотя бы одну строку",
     "Что таблица создана в базе",
     "Что в столбце нет NULL"
    ],
    "a": 1,
    "e": "Содержимое строк не важно, поэтому внутри часто пишут SELECT 1."
   },
   {
    "q": "Что обязательно нужно подзапросу в FROM в MySQL?",
    "o": [
     "Сортировка",
     "Группировка",
     "Псевдоним",
     "Слово DISTINCT"
    ],
    "a": 2,
    "e": "Без имени сервер сообщит: Every derived table must have its own alias."
   },
   {
    "q": "Чем UNION ALL отличается от UNION?",
    "o": [
     "Складывает столбцы, а не строки",
     "Сортирует результат по первому столбцу",
     "Не убирает повторяющиеся строки",
     "Работает только с одной таблицей"
    ],
    "a": 2,
    "e": "Поэтому он ещё и быстрее: серверу не нужно искать повторы."
   },
   {
    "q": "По какому признаку UNION сопоставляет столбцы двух запросов?",
    "o": [
     "По именам столбцов",
     "По порядку в списке SELECT",
     "По типам данных",
     "По первичному ключу"
    ],
    "a": 1,
    "e": "Первый столбец складывается с первым, второй со вторым. Имена берутся из первого запроса."
   },
   {
    "q": "Сколько живёт таблица, описанная в WITH?",
    "o": [
     "До перезапуска сервера",
     "До отключения клиента",
     "Только во время этого запроса",
     "Пока её не удалит DROP TABLE"
    ],
    "a": 2,
    "e": "CTE — это имя для шага внутри одного запроса, в базе ничего не создаётся."
   },
   {
    "q": "Из каких частей состоит рекурсивный CTE?",
    "o": [
     "Из двух таблиц и условия ON",
     "Из цикла FOR и счётчика",
     "Из запроса и его копии",
     "Из начальной части и повторяемого шага"
    ],
    "a": 3,
    "e": "Части соединяют словом UNION ALL. Шаг повторяется, пока даёт новые строки."
   },
   {
    "q": "Как правильно посчитать для клиента и сумму заказов, и сумму оплат?",
    "o": [
     "Соединить все таблицы и взять SUM",
     "Свернуть каждую таблицу отдельно, потом соединить",
     "Соединить все таблицы и добавить DISTINCT",
     "Сложить таблицы через UNION"
    ],
    "a": 1,
    "e": "Иначе строки размножатся, и суммы окажутся завышены."
   }
  ]
 },
 {
  "id": "my-3-5",
  "body": "## Что умеют оконные функции\n`GROUP BY` сворачивает строки: было десять продаж, стал один итог, а сами продажи из ответа пропали. Но часто нужно и то и другое: показать **каждую** продажу и рядом — её долю в общей сумме, место в рейтинге, разницу с предыдущей.\n\n**Оконная функция** смотрит на набор строк, связанных с текущей, и дописывает результат в новый столбец. Сами строки остаются на месте. Этот набор и называют **окном**: строка как будто выглядывает в окно и видит соседей.\n\nОконные функции появились в MySQL 8.0, в версии 5.7 их нет. В примерах используем таблицу продаж:\n```sql\nCREATE TABLE sales (\n    id INT PRIMARY KEY,\n    seller VARCHAR(50),\n    city VARCHAR(50),\n    day DATE,\n    amount INT\n);\nINSERT INTO sales VALUES\n    (1, 'Алим', 'Душанбе', '2025-03-01', 100),\n    (2, 'Лола', 'Худжанд', '2025-03-01', 300),\n    (3, 'Алим', 'Душанбе', '2025-03-02', 250),\n    (4, 'Тимур', 'Душанбе', '2025-03-03', 250),\n    (5, 'Лола', 'Худжанд', '2025-03-04', 200),\n    (6, 'Тимур', 'Душанбе', '2025-03-05', 400);\n```\n\n## OVER и PARTITION BY\nОбычную агрегатную функцию превращает в оконную слово `OVER`. Пустые скобки означают «окно — весь результат»:\n```sql\nSELECT id, seller, amount, SUM(amount) OVER () AS total\nFROM sales\nORDER BY id;\n-- 1 | Алим  | 100 | 1500\n-- 2 | Лола  | 300 | 1500\n-- 3 | Алим  | 250 | 1500\n-- 4 | Тимур | 250 | 1500\n-- 5 | Лола  | 200 | 1500\n-- 6 | Тимур | 400 | 1500\n```\nВсе шесть строк на месте, и в каждой видна общая сумма. Теперь легко посчитать долю: `ROUND(100 * amount / SUM(amount) OVER (), 1)`.\n\n### PARTITION BY — разделить на части\n`PARTITION BY` делит строки на группы, и для каждой группы окно своё:\n```sql\nSELECT id, city, amount,\n       SUM(amount) OVER (PARTITION BY city) AS city_total,\n       COUNT(*) OVER (PARTITION BY city) AS city_cnt\nFROM sales\nORDER BY id;\n-- 1 | Душанбе | 100 | 1000 | 4\n-- 2 | Худжанд | 300 |  500 | 2\n-- 3 | Душанбе | 250 | 1000 | 4\n-- 4 | Душанбе | 250 | 1000 | 4\n-- 5 | Худжанд | 200 |  500 | 2\n-- 6 | Душанбе | 400 | 1000 | 4\n```\nСравните: `GROUP BY city` вернул бы две строки, а `PARTITION BY city` — все шесть. Похоже на связанный подзапрос, только короче и быстрее: сервер проходит таблицу не для каждой строки заново.\n\n### Когда вычисляется окно\nПорядок такой: `FROM` → `WHERE` → `GROUP BY` → `HAVING` → **оконные функции** → `ORDER BY` → `LIMIT`.\n\nОтсюда два следствия:\n- окно видит только строки, которые прошли `WHERE`;\n- в самом `WHERE` оконную функцию использовать **нельзя**, её ещё не посчитали:\n\n```sql\nSELECT id FROM sales WHERE SUM(amount) OVER () > 100;\n-- ERROR 3593 (HY000): You cannot use the window function 'sum' in this context.\n```\nЧтобы отобрать строки по результату окна, запрос оборачивают в CTE или подзапрос. Так мы поступим ниже.\n\n## ROW_NUMBER, RANK, DENSE_RANK\nЭти функции нумеруют строки. Порядок нумерации задаёт `ORDER BY` **внутри** `OVER`:\n```sql\nSELECT id, amount,\n       ROW_NUMBER() OVER (ORDER BY amount DESC, id) AS rn,\n       RANK() OVER (ORDER BY amount DESC) AS rnk,\n       DENSE_RANK() OVER (ORDER BY amount DESC) AS dense\nFROM sales\nORDER BY amount DESC, id;\n-- id | amount | rn | rnk | dense\n-- 6  | 400    | 1  | 1   | 1\n-- 2  | 300    | 2  | 2   | 2\n-- 3  | 250    | 3  | 3   | 3\n-- 4  | 250    | 4  | 3   | 3\n-- 5  | 200    | 5  | 5   | 4\n-- 1  | 100    | 6  | 6   | 5\n```\nРазница видна на одинаковых суммах 250:\n- `ROW_NUMBER` — просто номер по порядку, без повторов;\n- `RANK` — место как в спорте: два третьих места, затем сразу пятое;\n- `DENSE_RANK` — места без пропусков: два третьих, затем четвёртое.\n\nЕсли значения равны, `ROW_NUMBER` раздаёт номера произвольно. Чтобы результат не менялся от запуска к запуску, добавьте в сортировку уникальный столбец, как `id` в примере.\n\n`ORDER BY` внутри `OVER` управляет только нумерацией. Порядок строк в ответе задаёт отдельный `ORDER BY` в конце запроса. Имя `rank` в MySQL 8 — зарезервированное слово, поэтому для псевдонима выберите другое: `rnk` или `place`.\n\nС `PARTITION BY` нумерация в каждой группе начинается заново:\n```sql\nSELECT city, seller, amount,\n       ROW_NUMBER() OVER (PARTITION BY city ORDER BY amount DESC, id) AS rn\nFROM sales\nORDER BY city, rn;\n-- Душанбе | Тимур | 400 | 1\n-- Душанбе | Алим  | 250 | 2\n-- Душанбе | Тимур | 250 | 3\n-- Душанбе | Алим  | 100 | 4\n-- Худжанд | Лола  | 300 | 1\n-- Худжанд | Лола  | 200 | 2\n```\n\n## Лучшие N в группе\n«Две самые крупные продажи в каждом городе» — классическая задача. `LIMIT 2` здесь бессилен: он действует на весь ответ. Решение в два шага: пронумеровать строки внутри групп, а потом оставить первые номера.\n```sql\nWITH ranked AS (\n    SELECT city, seller, amount,\n           ROW_NUMBER() OVER (PARTITION BY city ORDER BY amount DESC, id) AS rn\n    FROM sales\n)\nSELECT city, seller, amount\nFROM ranked\nWHERE rn <= 2\nORDER BY city, amount DESC;\n-- Душанбе | Тимур | 400\n-- Душанбе | Алим  | 250\n-- Худжанд | Лола  | 300\n-- Худжанд | Лола  | 200\n```\nКакую функцию взять:\n- ровно N строк на группу — `ROW_NUMBER`;\n- все, кто занял первые N мест, даже если их больше, — `RANK`;\n- строки с N наибольшими **разными** значениями — `DENSE_RANK`.\n\nТот же приём находит **последнюю** запись каждого клиента (`ORDER BY created_at DESC` и `rn = 1`) и **дубликаты**: разделите строки по столбцам, которые должны быть уникальны, и всё, где `rn > 1`, — лишние копии.\n\n## LAG и LEAD\n`LAG` берёт значение из **предыдущей** строки окна, `LEAD` — из **следующей**:\n```sql\nSELECT day, amount,\n       LAG(amount) OVER (ORDER BY day) AS prev,\n       amount - LAG(amount) OVER (ORDER BY day) AS diff,\n       LEAD(day) OVER (ORDER BY day) AS next_day\nFROM sales\nWHERE city = 'Душанбе'\nORDER BY day;\n-- 2025-03-01 | 100 | NULL | NULL | 2025-03-02\n-- 2025-03-02 | 250 | 100  | 150  | 2025-03-03\n-- 2025-03-03 | 250 | 250  | 0    | 2025-03-05\n-- 2025-03-05 | 400 | 250  | 150  | NULL\n```\nУ первой строки нет предыдущей, поэтому `NULL`. Полная форма — `LAG(столбец, сдвиг, запасное)`: `LAG(amount, 2, 0)` смотрит на две строки назад и вместо отсутствующего значения ставит 0.\n\nБез оконных функций для этого пришлось бы соединять таблицу с собой и искать «ближайшую предыдущую дату».\n\n`LAG` помогает искать перерывы: `DATEDIFF(day, LAG(day) OVER (ORDER BY day))` покажет, сколько дней прошло с прошлой продажи. С `PARTITION BY seller` предыдущая строка ищется среди продаж того же продавца, и чужие значения не попадут.\n\n## Накопительный итог\nДобавьте `ORDER BY` в окно агрегатной функции, и сумма станет **нарастающей**: от начала до текущей строки.\n```sql\nSELECT id, day, amount,\n       SUM(amount) OVER (ORDER BY day, id) AS running\nFROM sales\nORDER BY day, id;\n-- 1 | 2025-03-01 | 100 | 100\n-- 2 | 2025-03-01 | 300 | 400\n-- 3 | 2025-03-02 | 250 | 650\n-- 4 | 2025-03-03 | 250 | 900\n-- 5 | 2025-03-04 | 200 | 1100\n-- 6 | 2025-03-05 | 400 | 1500\n```\nТак считают остаток на счёте, продажи с начала месяца, выполнение плана. С `PARTITION BY city` копилка у каждого города своя.\n\n### Рамка окна\nКакие именно строки входят в расчёт, определяет **рамка**. Её пишут после `ORDER BY`:\n```sql\nSELECT day, amount,\n       SUM(amount) OVER (ORDER BY id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running,\n       AVG(amount) OVER (ORDER BY id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS avg3\nFROM sales\nORDER BY id;\n-- 2025-03-01 | 100 | 100  | 100.0000\n-- 2025-03-01 | 300 | 400  | 200.0000\n-- 2025-03-02 | 250 | 650  | 216.6667\n-- 2025-03-03 | 250 | 900  | 266.6667\n-- 2025-03-04 | 200 | 1100 | 233.3333\n-- 2025-03-05 | 400 | 1500 | 283.3333\n```\n- `UNBOUNDED PRECEDING` — от самого начала;\n- `2 PRECEDING` — две строки назад;\n- `CURRENT ROW` — текущая строка;\n- `1 FOLLOWING` — одна строка вперёд, `UNBOUNDED FOLLOWING` — до конца.\n\nВторой столбец — **скользящее среднее** по трём последним продажам. Оно сглаживает случайные скачки на графике.\n\n### Ловушка одинаковых значений\nЕсли `ORDER BY` есть, а рамка не указана, действует `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. Слово `RANGE` работает со **значениями**: строки с одинаковым ключом сортировки входят в расчёт вместе.\n```sql\nSELECT id, day, SUM(amount) OVER (ORDER BY day) AS running\nFROM sales\nWHERE id <= 3\nORDER BY id;\n-- 1 | 2025-03-01 | 400\n-- 2 | 2025-03-01 | 400\n-- 3 | 2025-03-02 | 650\n```\nОбе продажи 1 марта сразу получили 400. Иногда это и нужно — итог на конец дня. Но если итог должен расти построчно, добавьте в сортировку уникальный столбец (`ORDER BY day, id`) или напишите рамку `ROWS`.\n\nПо той же причине удивляет `LAST_VALUE`: без явной рамки она возвращает не последнее значение группы, а значение текущей строки. `FIRST_VALUE` — первое значение окна — работает ожидаемо.\n\n## Имя для окна: WINDOW\nЕсли одно и то же окно повторяется, дайте ему имя. Описание пишут после `WHERE` и `HAVING`, но до `ORDER BY`:\n```sql\nSELECT id, amount,\n       SUM(amount) OVER w AS running,\n       COUNT(*) OVER w AS cnt\nFROM sales\nWINDOW w AS (ORDER BY id)\nORDER BY id\nLIMIT 2;\n-- 1 | 100 | 100 | 1\n-- 2 | 300 | 400 | 2\n```\n\n## Окна вместе с GROUP BY\nОкна считаются после группировки, поэтому их можно строить поверх итогов. Рейтинг продавцов по сумме продаж:\n```sql\nSELECT seller, SUM(amount) AS total,\n       RANK() OVER (ORDER BY SUM(amount) DESC) AS place\nFROM sales\nGROUP BY seller\nORDER BY place;\n-- Тимур | 650 | 1\n-- Лола  | 500 | 2\n-- Алим  | 350 | 3\n```\nЕсли такой запрос трудно читать, разбейте его на шаги с помощью `WITH`.\n\n## Как выбрать инструмент\n- Нужен только итог по группе — `GROUP BY`.\n- Нужны и строки, и итог рядом — окно с `PARTITION BY`.\n- Места и номера — `ROW_NUMBER`, `RANK`, `DENSE_RANK`.\n- Сравнение с соседней строкой — `LAG` или `LEAD`.\n- Нарастающая сумма — `SUM(...) OVER (ORDER BY ...)`.\n\n## Частые ошибки\n- Оконная функция в `WHERE`: сначала CTE, потом отбор.\n- Забыт `ORDER BY` в `OVER` у `ROW_NUMBER` или `LAG`: порядок случайный.\n- Нет `ORDER BY` в конце запроса: нумерация верная, а строки идут вразброс.\n- Накопительный итог «прыгает» на одинаковых датах: добавьте `id` в сортировку окна.\n- `LAG` без `PARTITION BY`: для первой продажи Лолы взята продажа Алима.\n\n## Итоги\n- `OVER` превращает функцию в оконную, строки при этом не сворачиваются.\n- `PARTITION BY` делит на группы, `ORDER BY` внутри `OVER` задаёт порядок расчёта.\n- `ROW_NUMBER` — номер, `RANK` — место с пропусками, `DENSE_RANK` — без пропусков.\n- Лучшие N в группе: пронумеровать в CTE и отобрать `rn <= N`.\n- `LAG` смотрит назад, `LEAD` — вперёд.\n- `ORDER BY` в окне суммы даёт накопительный итог.",
  "tasks": [
   {
    "q": "Покажите каждую покупку и рядом общую сумму всех покупок.\n\nТаблицы:\npurchases: id — номер, title — название, price — цена, целое число.\n\nВыходные данные:\nСтолбцы title, price, total — сумма цен всех покупок (одинаковая во всех строках). Сортировка по id.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT title, price, SUM(price) OVER () AS total\nFROM purchases\nORDER BY id;",
    "method": "OVER с пустыми скобками означает окно из всех строк. GROUP BY здесь не подходит: он свернул бы покупки в одну строку.",
    "tests": [
     {
      "setup": "CREATE TABLE purchases (id INT PRIMARY KEY, title VARCHAR(50), price INT);\nINSERT INTO purchases VALUES (1, 'Хлеб', 5), (2, 'Молоко', 12), (3, 'Сыр', 40);",
      "expected": "Хлеб|5|57\nМолоко|12|57\nСыр|40|57"
     },
     {
      "setup": "CREATE TABLE purchases (id INT PRIMARY KEY, title VARCHAR(50), price INT);\nINSERT INTO purchases VALUES (4, 'Билет', 90);",
      "expected": "Билет|90|90"
     },
     {
      "setup": "CREATE TABLE purchases (id INT PRIMARY KEY, title VARCHAR(50), price INT);\nINSERT INTO purchases VALUES (9, 'Мёд', 80), (8, 'Чай', 80);",
      "expected": "Чай|80|160\nМёд|80|160"
     }
    ]
   },
   {
    "q": "Для каждого сотрудника покажите его зарплату и наибольшую зарплату в его отделе.\n\nТаблицы:\nemployees: id — номер, name — имя, department — отдел, salary — зарплата, целое число.\n\nВыходные данные:\nСтолбцы name, department, salary, max_salary. Сортировка по id.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name, department, salary,\n       MAX(salary) OVER (PARTITION BY department) AS max_salary\nFROM employees\nORDER BY id;",
    "method": "PARTITION BY делит сотрудников по отделам, и MAX считается отдельно в каждом. То же самое дал бы связанный подзапрос, но с окном короче, а сервер проходит таблицу один раз.",
    "tests": [
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), department VARCHAR(50), salary INT);\nINSERT INTO employees VALUES (1, 'Алим', 'Продажи', 500), (2, 'Лола', 'Склад', 300), (3, 'Тимур', 'Продажи', 700);",
      "expected": "Алим|Продажи|500|700\nЛола|Склад|300|300\nТимур|Продажи|700|700"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), department VARCHAR(50), salary INT);\nINSERT INTO employees VALUES (5, 'Анна', 'IT', 900);",
      "expected": "Анна|IT|900|900"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), department VARCHAR(50), salary INT);\nINSERT INTO employees VALUES (3, 'Рустам', 'IT', 100), (2, 'Мадина', 'IT', 400), (1, 'Комрон', 'IT', 250);",
      "expected": "Комрон|IT|250|400\nМадина|IT|400|400\nРустам|IT|100|400"
     }
    ]
   },
   {
    "q": "Составьте таблицу результатов соревнования. Участники с одинаковыми очками делят место, а следующее место пропускается, как в спорте: 1, 2, 2, 4.\n\nТаблицы:\nplayers: id — номер, name — имя, points — очки, целое число.\n\nВыходные данные:\nСтолбцы place, name, points. Сортировка по месту, при равенстве — по имени.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT RANK() OVER (ORDER BY points DESC) AS place, name, points\nFROM players\nORDER BY place, name;",
    "method": "Пропуск мест после ничьей даёт именно RANK. DENSE_RANK продолжил бы 1, 2, 2, 3, а ROW_NUMBER раздал бы разные номера при равных очках. Псевдоним rank в MySQL 8 вызвал бы ошибку: это зарезервированное слово.",
    "tests": [
     {
      "setup": "CREATE TABLE players (id INT PRIMARY KEY, name VARCHAR(50), points INT);\nINSERT INTO players VALUES (1, 'Тимур', 80), (2, 'Алим', 80), (3, 'Лола', 95), (4, 'Анна', 60);",
      "expected": "1|Лола|95\n2|Алим|80\n2|Тимур|80\n4|Анна|60"
     },
     {
      "setup": "CREATE TABLE players (id INT PRIMARY KEY, name VARCHAR(50), points INT);\nINSERT INTO players VALUES (1, 'Рустам', 10), (2, 'Мадина', 10), (3, 'Комрон', 10);",
      "expected": "1|Комрон|10\n1|Мадина|10\n1|Рустам|10"
     },
     {
      "setup": "CREATE TABLE players (id INT PRIMARY KEY, name VARCHAR(50), points INT);\nINSERT INTO players VALUES (1, 'Нигора', 5), (2, 'Фарход', 7);",
      "expected": "1|Фарход|7\n2|Нигора|5"
     }
    ]
   },
   {
    "q": "Пронумеруйте заказы каждого клиента по порядку: первый заказ получает номер 1, следующий 2 и так далее.\n\nТаблицы:\norders: id — номер заказа, customer — клиент, order_date — дата (DATE). В один день у клиента бывает несколько заказов, раньше сделан тот, у которого id меньше.\n\nВыходные данные:\nСтолбцы customer, id, num — порядковый номер заказа у этого клиента. Сортировка по customer, затем по num.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT customer, id,\n       ROW_NUMBER() OVER (PARTITION BY customer ORDER BY order_date, id) AS num\nFROM orders\nORDER BY customer, num;",
    "method": "PARTITION BY начинает нумерацию заново для каждого клиента. В сортировку окна добавлен id: без него порядок двух заказов одного дня был бы случайным.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer VARCHAR(50), order_date DATE);\nINSERT INTO orders VALUES (1, 'Лола', '2025-03-05'), (2, 'Алим', '2025-03-01'), (3, 'Лола', '2025-02-01'), (4, 'Лола', '2025-03-05');",
      "expected": "Алим|2|1\nЛола|3|1\nЛола|1|2\nЛола|4|3"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer VARCHAR(50), order_date DATE);\nINSERT INTO orders VALUES (7, 'Анна', '2024-12-31'), (5, 'Анна', '2025-01-01');",
      "expected": "Анна|7|1\nАнна|5|2"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer VARCHAR(50), order_date DATE);\nINSERT INTO orders VALUES (1, 'Тимур', '2025-01-01'), (2, 'Мадина', '2025-01-01'), (3, 'Рустам', '2025-01-01');",
      "expected": "Мадина|2|1\nРустам|3|1\nТимур|1|1"
     }
    ]
   },
   {
    "q": "Метеостанция записывает температуру раз в день. Покажите, на сколько градусов она изменилась по сравнению с прошлой записью.\n\nТаблицы:\nweather: day — дата (DATE), первичный ключ; temp — температура, целое число.\n\nВыходные данные:\nСтолбцы day, temp, diff — разница с предыдущей записью. Для самой первой записи diff равен NULL. Сортировка по day.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT day, temp, temp - LAG(temp) OVER (ORDER BY day) AS diff\nFROM weather\nORDER BY day;",
    "method": "LAG берёт значение из предыдущей по дате строки. У первой строки предыдущей нет, получается NULL, а арифметика с NULL тоже даёт NULL. Даты в таблице могут идти с пропусками, для LAG это не помеха: он смотрит на соседнюю запись.",
    "tests": [
     {
      "setup": "CREATE TABLE weather (day DATE PRIMARY KEY, temp INT);\nINSERT INTO weather VALUES ('2025-01-01', 5), ('2025-01-02', 8), ('2025-01-03', -1);",
      "expected": "2025-01-01|5|NULL\n2025-01-02|8|3\n2025-01-03|-1|-9"
     },
     {
      "setup": "CREATE TABLE weather (day DATE PRIMARY KEY, temp INT);\nINSERT INTO weather VALUES ('2025-07-10', 38);",
      "expected": "2025-07-10|38|NULL"
     },
     {
      "setup": "CREATE TABLE weather (day DATE PRIMARY KEY, temp INT);\nINSERT INTO weather VALUES ('2025-02-05', 0), ('2025-02-01', 4), ('2025-02-09', 0);",
      "expected": "2025-02-01|4|NULL\n2025-02-05|0|-4\n2025-02-09|0|0"
     }
    ]
   },
   {
    "q": "Покажите историю счёта: каждую операцию и остаток после неё. Вначале на счёте 0.\n\nТаблицы:\noperations: id — номер операции (операции шли по возрастанию id), amount — сумма: положительная для пополнения, отрицательная для списания.\n\nВыходные данные:\nСтолбцы id, amount, balance — остаток после операции. Сортировка по id.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT id, amount, SUM(amount) OVER (ORDER BY id) AS balance\nFROM operations\nORDER BY id;",
    "method": "ORDER BY внутри OVER превращает сумму в накопительную: складываются строки от первой до текущей. Поле id уникально, поэтому остаток меняется на каждой строке. При сортировке окна по дате операции одного дня получили бы одинаковый остаток.",
    "tests": [
     {
      "setup": "CREATE TABLE operations (id INT PRIMARY KEY, amount INT);\nINSERT INTO operations VALUES (1, 500), (2, -120), (3, -80), (4, 300);",
      "expected": "1|500|500\n2|-120|380\n3|-80|300\n4|300|600"
     },
     {
      "setup": "CREATE TABLE operations (id INT PRIMARY KEY, amount INT);\nINSERT INTO operations VALUES (10, 50), (7, 100), (8, -100);",
      "expected": "7|100|100\n8|-100|0\n10|50|50"
     },
     {
      "setup": "CREATE TABLE operations (id INT PRIMARY KEY, amount INT);\nINSERT INTO operations VALUES (1, -30);",
      "expected": "1|-30|-30"
     }
    ]
   },
   {
    "q": "Найдите по два самых дорогих товара в каждой категории. Если цены равны, раньше идёт товар с меньшим id. Если в категории один товар, выведите его.\n\nТаблицы:\nproducts: id — номер, name — название, category — категория, price — цена, целое число.\n\nВыходные данные:\nСтолбцы category, name, price. Сортировка по category, затем по цене от большей к меньшей, затем по id.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH ranked AS (\n    SELECT id, category, name, price,\n           ROW_NUMBER() OVER (PARTITION BY category ORDER BY price DESC, id) AS rn\n    FROM products\n)\nSELECT category, name, price\nFROM ranked\nWHERE rn <= 2\nORDER BY category, rn;",
    "method": "LIMIT 2 дал бы две строки на весь ответ. Поэтому нумеруем товары внутри категорий и берём первые два номера. Условие по rn нельзя написать в том же запросе: WHERE выполняется раньше оконных функций, отсюда CTE.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), category VARCHAR(50), price INT);\nINSERT INTO products VALUES (1, 'Чай', 'напитки', 25), (2, 'Кофе', 'напитки', 200), (3, 'Сок', 'напитки', 40), (4, 'Мыло', 'быт', 12);",
      "expected": "быт|Мыло|12\nнапитки|Кофе|200\nнапитки|Сок|40"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), category VARCHAR(50), price INT);\nINSERT INTO products VALUES (3, 'Мяч', 'спорт', 100), (2, 'Ракетка', 'спорт', 100), (1, 'Гантели', 'спорт', 100);",
      "expected": "спорт|Гантели|100\nспорт|Ракетка|100"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), category VARCHAR(50), price INT);\nINSERT INTO products VALUES (1, 'Стол', 'мебель', 700), (2, 'Стул', 'мебель', 150), (3, 'Роза', 'цветы', 10), (4, 'Тюльпан', 'цветы', 8), (5, 'Ирис', 'цветы', 9);",
      "expected": "мебель|Стол|700\nмебель|Стул|150\nцветы|Роза|10\nцветы|Ирис|9"
     }
    ]
   },
   {
    "q": "При импорте в таблицу попали повторы: одна и та же почта записана несколько раз. Найдите лишние копии. Правильной считается запись с наименьшим id, все остальные с той же почтой — лишние.\n\nТаблицы:\nsubscribers: id — номер, email — почта маленькими буквами. Хотя бы один повтор есть всегда.\n\nВыходные данные:\nСтолбцы id и email лишних записей. Сортировка по id.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH numbered AS (\n    SELECT id, email, ROW_NUMBER() OVER (PARTITION BY email ORDER BY id) AS rn\n    FROM subscribers\n)\nSELECT id, email\nFROM numbered\nWHERE rn > 1\nORDER BY id;",
    "method": "Группа — это одинаковая почта. Первая запись группы получает номер 1 и остаётся, всё с номером больше 1 — копии. Номера из этого запроса потом можно передать в DELETE. А чтобы повторы не появлялись снова, на столбец ставят ограничение UNIQUE.",
    "tests": [
     {
      "setup": "CREATE TABLE subscribers (id INT PRIMARY KEY, email VARCHAR(50));\nINSERT INTO subscribers VALUES (1, 'a@x.tj'), (2, 'b@x.tj'), (3, 'a@x.tj'), (4, 'a@x.tj');",
      "expected": "3|a@x.tj\n4|a@x.tj"
     },
     {
      "setup": "CREATE TABLE subscribers (id INT PRIMARY KEY, email VARCHAR(50));\nINSERT INTO subscribers VALUES (9, 'z@x.tj'), (5, 'z@x.tj');",
      "expected": "9|z@x.tj"
     },
     {
      "setup": "CREATE TABLE subscribers (id INT PRIMARY KEY, email VARCHAR(50));\nINSERT INTO subscribers VALUES (1, 'm@x.tj'), (2, 'k@x.tj'), (3, 'k@x.tj'), (4, 'm@x.tj'), (5, 'n@x.tj');",
      "expected": "3|k@x.tj\n4|m@x.tj"
     }
    ]
   },
   {
    "q": "Посчитайте сумму продаж за последние три дня работы магазина: за текущий и два предыдущих. Для первых дней, где предыдущих меньше, берите те, что есть.\n\nТаблицы:\ndaily: day — дата (DATE), первичный ключ; amount — продажи за день, целое число.\n\nВыходные данные:\nСтолбцы day, amount, sum3. Сортировка по day. «Предыдущие дни» — это предыдущие строки таблицы по порядку дат, даже если между датами есть пропуск.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT day, amount,\n       SUM(amount) OVER (ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS sum3\nFROM daily\nORDER BY day;",
    "method": "Рамка ROWS BETWEEN 2 PRECEDING AND CURRENT ROW оставляет в расчёте не больше трёх строк. Без рамки получился бы накопительный итог с самого начала. Если заменить SUM на AVG, выйдет скользящее среднее.",
    "tests": [
     {
      "setup": "CREATE TABLE daily (day DATE PRIMARY KEY, amount INT);\nINSERT INTO daily VALUES ('2025-03-01', 10), ('2025-03-02', 20), ('2025-03-03', 30), ('2025-03-04', 40), ('2025-03-05', 0);",
      "expected": "2025-03-01|10|10\n2025-03-02|20|30\n2025-03-03|30|60\n2025-03-04|40|90\n2025-03-05|0|70"
     },
     {
      "setup": "CREATE TABLE daily (day DATE PRIMARY KEY, amount INT);\nINSERT INTO daily VALUES ('2025-06-01', 7);",
      "expected": "2025-06-01|7|7"
     },
     {
      "setup": "CREATE TABLE daily (day DATE PRIMARY KEY, amount INT);\nINSERT INTO daily VALUES ('2025-01-20', 1), ('2025-01-10', 100), ('2025-01-01', 5), ('2025-01-15', 50);",
      "expected": "2025-01-01|5|5\n2025-01-10|100|105\n2025-01-15|50|155\n2025-01-20|1|151"
     }
    ]
   },
   {
    "q": "Найдите для каждого города лучшего продавца по сумме всех его продаж. Если в городе несколько продавцов с одинаковой лучшей суммой, покажите всех.\n\nТаблицы:\nsales: id — номер, city — город, seller — продавец, amount — сумма продажи, целое число.\n\nВыходные данные:\nСтолбцы city, seller, total — сумма продаж этого продавца в этом городе. Сортировка по city, затем по seller.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH totals AS (\n    SELECT city, seller, SUM(amount) AS total\n    FROM sales\n    GROUP BY city, seller\n),\nranked AS (\n    SELECT city, seller, total,\n           RANK() OVER (PARTITION BY city ORDER BY total DESC) AS place\n    FROM totals\n)\nSELECT city, seller, total\nFROM ranked\nWHERE place = 1\nORDER BY city, seller;",
    "method": "Идём по шагам: сначала сумма каждого продавца, потом места внутри города, потом отбор первых мест. Берём RANK, а не ROW_NUMBER: при ничьей первое место должны получить оба. Первые два шага можно объединить, но по отдельности их легче проверить.",
    "tests": [
     {
      "setup": "CREATE TABLE sales (id INT PRIMARY KEY, city VARCHAR(50), seller VARCHAR(50), amount INT);\nINSERT INTO sales VALUES (1, 'Душанбе', 'Алим', 100), (2, 'Душанбе', 'Тимур', 150), (3, 'Душанбе', 'Алим', 80), (4, 'Худжанд', 'Лола', 20);",
      "expected": "Душанбе|Алим|180\nХуджанд|Лола|20"
     },
     {
      "setup": "CREATE TABLE sales (id INT PRIMARY KEY, city VARCHAR(50), seller VARCHAR(50), amount INT);\nINSERT INTO sales VALUES (1, 'Бохтар', 'Рустам', 60), (2, 'Бохтар', 'Анна', 30), (3, 'Бохтар', 'Анна', 30), (4, 'Бохтар', 'Комрон', 59);",
      "expected": "Бохтар|Анна|60\nБохтар|Рустам|60"
     },
     {
      "setup": "CREATE TABLE sales (id INT PRIMARY KEY, city VARCHAR(50), seller VARCHAR(50), amount INT);\nINSERT INTO sales VALUES (1, 'Куляб', 'Мадина', 500), (2, 'Худжанд', 'Мадина', 10), (3, 'Худжанд', 'Нигора', 11);",
      "expected": "Куляб|Мадина|500\nХуджанд|Нигора|11"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем оконная функция отличается от GROUP BY?",
    "o": [
     "Не сворачивает строки",
     "Работает только с датами",
     "Меняет данные в таблице",
     "Считает только количество"
    ],
    "a": 0,
    "e": "Каждая строка остаётся в ответе и получает рядом результат расчёта."
   },
   {
    "q": "Что означает OVER () с пустыми скобками?",
    "o": [
     "Окно из всех строк результата",
     "Окно из одной текущей строки",
     "Окно из строк с NULL",
     "Ошибка: скобки нельзя оставлять пустыми"
    ],
    "a": 0,
    "e": "Без PARTITION BY и ORDER BY функция видит весь результат запроса."
   },
   {
    "q": "Что делает PARTITION BY city?",
    "o": [
     "Сортирует строки ответа по городу",
     "Оставляет по одной строке на город",
     "Хранит города в разных файлах",
     "Делит строки на группы, окно считается в каждой"
    ],
    "a": 3,
    "e": "Строки остаются на месте, но итог или нумерация у каждого города свои."
   },
   {
    "q": "Очки: 90, 80, 80, 70. Какие места даст RANK?",
    "o": [
     "1, 2, 3, 4",
     "1, 2, 2, 3",
     "1, 2, 2, 4",
     "1, 3, 3, 4"
    ],
    "a": 2,
    "e": "После двух вторых мест третье пропускается. Без пропуска работает DENSE_RANK."
   },
   {
    "q": "Почему условие WHERE rn = 1 не работает в том же запросе, где считается rn?",
    "o": [
     "Псевдоним rn запрещён в MySQL",
     "WHERE выполняется раньше оконных функций",
     "Для окон нужен HAVING",
     "Номер строки имеет тип текст"
    ],
    "a": 1,
    "e": "Нумерацию выносят в CTE или подзапрос, а отбирают уже снаружи."
   },
   {
    "q": "Что вернёт LAG(amount) для первой строки окна?",
    "o": [
     "NULL",
     "0",
     "Значение той же строки",
     "Ошибку"
    ],
    "a": 0,
    "e": "Предыдущей строки нет. Запасное значение можно задать третьим аргументом."
   },
   {
    "q": "Как получить накопительный итог по дням?",
    "o": [
     "SUM(amount) OVER (ORDER BY day)",
     "SUM(amount) OVER (PARTITION BY day)",
     "SUM(amount) OVER ()",
     "SUM(amount) GROUP BY day"
    ],
    "a": 0,
    "e": "ORDER BY в окне заставляет складывать строки от начала до текущей."
   },
   {
    "q": "Как взять три лучшие строки в каждой группе?",
    "o": [
     "ROW_NUMBER в CTE и условие rn <= 3",
     "LIMIT 3 в конце запроса",
     "GROUP BY и HAVING COUNT(*) = 3",
     "MAX(3) OVER (PARTITION BY group_id)"
    ],
    "a": 0,
    "e": "LIMIT действует на весь ответ. Нумерация внутри групп решает задачу."
   },
   {
    "q": "Зачем в ORDER BY окна добавляют id?",
    "o": [
     "Без id функция не работает",
     "Чтобы вывести столбец id",
     "Чтобы разделить строки на группы",
     "Чтобы порядок одинаковых значений был однозначным"
    ],
    "a": 3,
    "e": "Иначе ROW_NUMBER раздаёт номера равным строкам произвольно, а накопительная сумма складывает их вместе."
   },
   {
    "q": "Что задаёт рамка ROWS BETWEEN 2 PRECEDING AND CURRENT ROW?",
    "o": [
     "Текущую строку и две перед ней",
     "Весь результат, кроме двух строк",
     "Две строки после текущей",
     "Строки со значениями больше двух"
    ],
    "a": 0,
    "e": "Так считают скользящие суммы и средние по последним трём строкам."
   }
  ]
 }
]);
