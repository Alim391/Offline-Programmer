addLessons("databases", [
  {
    id: "databases-86-3",
    body: `В этом уроке завершаем обзор SQL: удобные операторы фильтрации \`IN\`, \`BETWEEN\`, \`LIKE\`, а затем — инструменты, которые превращают набор таблиц в надёжную и быструю базу: индексы, представления (views), хранимые процедуры, триггеры, ограничения (constraints), транзакции, \`EXPLAIN\` и оптимизация запросов. Все примеры выполняются в SQLite, отличия других СУБД (PostgreSQL, MySQL) отмечены отдельно.

Учебные таблицы урока:

\`\`\`sql
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);
INSERT INTO customers VALUES
    (1, 'Анна',  'anna@mail.ru',   'Москва'),
    (2, 'Борис', 'boris@gmail.com', 'Казань'),
    (3, 'Вера',  'vera@mail.ru',   'Москва'),
    (4, 'Глеб',  'gleb@yandex.ru', NULL);

CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);
INSERT INTO orders VALUES
    (1, 1, 1500, '2024-01-10'),
    (2, 1,  700, '2024-02-03'),
    (3, 2, 3200, '2024-02-15'),
    (4, 3,  400, '2024-03-01'),
    (5, 3, 9100, '2024-03-20');
\`\`\`

## IN
Оператор \`IN\` проверяет, входит ли значение в список. Это короткая запись для нескольких условий через \`OR\`.

\`\`\`sql
SELECT name FROM customers WHERE city IN ('Москва', 'Казань') ORDER BY id;
-- Анна
-- Борис
-- Вера
-- то же самое: WHERE city = 'Москва' OR city = 'Казань'
\`\`\`

Список может быть получен подзапросом. Подзапрос должен возвращать ровно один столбец:

\`\`\`sql
SELECT name FROM customers
WHERE id IN (SELECT customer_id FROM orders WHERE amount > 3000)
ORDER BY id;
-- Борис
-- Вера
\`\`\`

\`NOT IN\` выбирает значения, которых нет в списке. Важная ловушка: если в списке встречается NULL, то \`x NOT IN (1, NULL)\` даёт не TRUE, а UNKNOWN, и строка не попадёт в результат. Поэтому для подзапросов, которые могут вернуть NULL, используйте \`NOT EXISTS\` или добавляйте \`WHERE столбец IS NOT NULL\` внутрь подзапроса.

\`\`\`sql
SELECT name FROM customers
WHERE id NOT IN (SELECT customer_id FROM orders WHERE customer_id IS NOT NULL)
ORDER BY id;
-- Глеб
\`\`\`

> Строки с NULL в проверяемом столбце не попадают ни в IN, ни в NOT IN: сравнение с NULL всегда UNKNOWN.

## BETWEEN
\`x BETWEEN a AND b\` — это \`x >= a AND x <= b\`. Обе границы **включаются**. Работает с числами, строками и датами в формате \`ГГГГ-ММ-ДД\` (такие строки сортируются так же, как даты).

\`\`\`sql
SELECT id, amount FROM orders WHERE amount BETWEEN 700 AND 3200 ORDER BY id;
-- 1|1500
-- 2|700
-- 3|3200

SELECT id FROM orders WHERE created_at BETWEEN '2024-02-01' AND '2024-02-29' ORDER BY id;
-- 2
-- 3
\`\`\`

Типичные ошибки:
- границы в обратном порядке: \`BETWEEN 3200 AND 700\` не вернёт ничего, потому что условие \`x >= 3200 AND x <= 700\` невыполнимо;
- если в столбце хранится дата со временем (\`'2024-02-29 15:00'\`), то \`BETWEEN '2024-02-01' AND '2024-02-29'\` потеряет последний день: строка \`'2024-02-29 15:00'\` больше \`'2024-02-29'\`. Надёжнее полуоткрытый интервал: \`created_at >= '2024-02-01' AND created_at < '2024-03-01'\`.

\`NOT BETWEEN\` выбирает значения вне диапазона.

## LIKE
\`LIKE\` сравнивает строку с шаблоном. В шаблоне два специальных символа:
- \`%\` — любое количество любых символов (в том числе ноль);
- \`_\` — ровно один любой символ.

\`\`\`sql
SELECT email FROM customers WHERE email LIKE '%@mail.ru' ORDER BY id;
-- anna@mail.ru
-- vera@mail.ru

SELECT name FROM customers WHERE name LIKE '_е%' ORDER BY id;   -- вторая буква «е»
-- Вера
\`\`\`

Особенности SQLite: \`LIKE\` по умолчанию **не различает регистр**, но только для латиницы (\`'A' LIKE 'a'\` — истина, а для кириллицы — нет). В PostgreSQL \`LIKE\` чувствителен к регистру, а для поиска без учёта регистра есть \`ILIKE\`. Для поиска самих символов \`%\` или \`_\` используют \`ESCAPE\`:

\`\`\`sql
-- коды, содержащие символ подчёркивания
SELECT code FROM promo WHERE code LIKE '%!_%' ESCAPE '!';
\`\`\`

Шаблон, начинающийся с \`%\` (\`'%mail.ru'\`), не может использовать обычный индекс: СУБД вынуждена просмотреть все строки. Шаблон с фиксированным началом (\`'anna%'\`) в принципе индексируем. Для полнотекстового поиска есть специальные механизмы (FTS5 в SQLite, \`tsvector\` в PostgreSQL).

## Индексы
Индекс — отдельная структура данных (обычно B-дерево), которая хранит значения столбца в отсортированном виде вместе со ссылками на строки. Как алфавитный указатель в книге: вместо чтения всех страниц мы сразу находим нужную.

\`\`\`sql
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE UNIQUE INDEX idx_customers_email ON customers(email);
CREATE INDEX idx_orders_cust_date ON orders(customer_id, created_at);  -- составной
DROP INDEX idx_orders_customer;
\`\`\`

Что важно знать:
- индекс ускоряет \`WHERE\`, \`JOIN\`, \`ORDER BY\` и \`GROUP BY\` по индексированным столбцам;
- \`UNIQUE\`-индекс одновременно запрещает дубликаты;
- составной индекс \`(customer_id, created_at)\` помогает запросам, которые фильтруют по \`customer_id\` или по \`customer_id\` и \`created_at\`, но **не** по одному \`created_at\` — работает правило «левого префикса»;
- индекс замедляет \`INSERT\`, \`UPDATE\`, \`DELETE\` (его тоже нужно обновлять) и занимает место; не создавайте индексы «на всякий случай»;
- первичный ключ индексируется автоматически.

Список индексов в SQLite хранится в служебной таблице \`sqlite_master\`:

\`\`\`sql
SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'orders' ORDER BY name;
-- idx_orders_cust_date
\`\`\`

## Views (представления)
Представление — это сохранённый под именем \`SELECT\`. Данных оно не хранит: при каждом обращении запрос выполняется заново, поэтому view всегда показывает актуальные данные.

\`\`\`sql
CREATE VIEW customer_totals AS
SELECT c.id, c.name, COUNT(o.id) AS orders_cnt, COALESCE(SUM(o.amount), 0) AS total
FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name;

SELECT name, total FROM customer_totals WHERE total > 1000 ORDER BY total DESC;
-- Вера|9500
-- Борис|3200
-- Анна|2200
\`\`\`

Зачем нужны представления:
- спрятать сложный запрос за простым именем и переиспользовать его;
- дать пользователю доступ только к части столбцов (безопасность);
- сохранить старый интерфейс при изменении структуры таблиц.

Удаление: \`DROP VIEW customer_totals;\`. В SQLite представления только для чтения (изменять данные через них можно лишь с помощью триггеров \`INSTEAD OF\`). В PostgreSQL есть **материализованные представления** (\`CREATE MATERIALIZED VIEW\`), которые хранят результат и обновляются командой \`REFRESH MATERIALIZED VIEW\`.

## Stored Procedures (хранимые процедуры)
Хранимая процедура — именованный блок кода, который хранится и выполняется внутри сервера СУБД. Она может принимать параметры, содержать переменные, условия, циклы и несколько SQL-команд. Плюсы: меньше обменов по сети, логика рядом с данными, единые правила для всех приложений. Минусы: код сложнее тестировать и версионировать, он привязан к конкретной СУБД.

**В SQLite хранимых процедур нет**: это встраиваемая база, и логику пишут на языке приложения (например, в Python). Пример для PostgreSQL:

\`\`\`sql
CREATE OR REPLACE PROCEDURE transfer(src INT, dst INT, amt INT)
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE accounts SET balance = balance - amt WHERE id = src;
    UPDATE accounts SET balance = balance + amt WHERE id = dst;
END;
$$;

CALL transfer(1, 2, 500);
\`\`\`

В MySQL синтаксис похожий: \`CREATE PROCEDURE ... BEGIN ... END\` и вызов через \`CALL\`. Близкий родственник — **функция** (\`CREATE FUNCTION\`), которая возвращает значение и может использоваться прямо в \`SELECT\`.

## Triggers (триггеры)
Триггер — код, который СУБД выполняет автоматически при \`INSERT\`, \`UPDATE\` или \`DELETE\` в таблице. Задаётся момент (\`BEFORE\`, \`AFTER\`, \`INSTEAD OF\` для представлений) и событие. Внутри доступны псевдостроки \`NEW\` (новые значения) и \`OLD\` (старые значения).

\`\`\`sql
CREATE TABLE price_log (product_id INTEGER, old_price INTEGER, new_price INTEGER);

CREATE TRIGGER trg_price_change
AFTER UPDATE OF price ON products
WHEN OLD.price <> NEW.price
BEGIN
    INSERT INTO price_log VALUES (NEW.id, OLD.price, NEW.price);
END;

UPDATE products SET price = 120 WHERE id = 1;   -- было 100
SELECT * FROM price_log;
-- 1|100|120
\`\`\`

\`NEW\` доступен в \`INSERT\` и \`UPDATE\`, \`OLD\` — в \`UPDATE\` и \`DELETE\`. Триггер может и запретить операцию: в SQLite для этого используется \`SELECT RAISE(ABORT, 'сообщение')\` внутри тела.

\`\`\`sql
CREATE TRIGGER trg_no_negative
BEFORE UPDATE ON accounts
WHEN NEW.balance < 0
BEGIN
    SELECT RAISE(ABORT, 'баланс не может быть отрицательным');
END;
\`\`\`

Типичные применения: журнал изменений (аудит), автоматическое заполнение \`updated_at\`, поддержка денормализованных счётчиков. Не перегружайте базу триггерами: их работа «невидима» из кода приложения, и неожиданные побочные эффекты трудно отлаживать.

## Constraints (ограничения)
Ограничения — правила, которые СУБД проверяет при каждом изменении данных. Это последняя линия защиты: даже если в приложении ошибка, некорректные данные не попадут в таблицу.

\`\`\`sql
CREATE TABLE accounts (
    id      INTEGER PRIMARY KEY,                 -- уникален и не NULL
    email   TEXT NOT NULL UNIQUE,                -- обязателен и без повторов
    balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
    owner_id INTEGER REFERENCES customers(id)    -- внешний ключ
);
\`\`\`

- \`PRIMARY KEY\` — идентификатор строки;
- \`NOT NULL\` — значение обязательно;
- \`UNIQUE\` — без повторов (несколько NULL при этом допускаются);
- \`CHECK (условие)\` — произвольное условие на строку;
- \`DEFAULT\` — значение по умолчанию (формально не ограничение, но задаётся там же);
- \`FOREIGN KEY\` / \`REFERENCES\` — ссылка на другую таблицу. В SQLite проверка внешних ключей включается командой \`PRAGMA foreign_keys = ON;\`.

Нарушение ограничения вызывает ошибку, и команда отменяется. В SQLite можно выбрать другое поведение: \`INSERT OR IGNORE\` пропускает строки-нарушители, \`INSERT OR REPLACE\` заменяет конфликтующую строку.

\`\`\`sql
INSERT OR IGNORE INTO accounts (id, email, balance) VALUES (1, 'a@x.ru', -5);
-- строка не вставлена: нарушен CHECK, но ошибки нет
\`\`\`

## Transactions (транзакции)
Транзакция объединяет несколько команд в одно неделимое действие: либо выполняются все, либо ни одна (свойства ACID вы уже знаете из урока об основах БД).

\`\`\`sql
BEGIN;
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
COMMIT;        -- зафиксировать
-- или ROLLBACK; -- отменить всё с момента BEGIN
\`\`\`

Точки сохранения (\`SAVEPOINT\`) позволяют откатить часть транзакции:

\`\`\`sql
BEGIN;
INSERT INTO accounts (email, balance) VALUES ('x@x.ru', 10);
SAVEPOINT sp1;
DELETE FROM accounts;          -- ошибочное действие
ROLLBACK TO sp1;               -- отменяем только DELETE
RELEASE sp1;
COMMIT;                        -- вставка x@x.ru сохранена
\`\`\`

Без явного \`BEGIN\` SQLite работает в режиме автофиксации: каждая команда — отдельная транзакция. Объединение тысяч \`INSERT\` в одну транзакцию ускоряет загрузку в десятки раз, потому что запись на диск выполняется один раз. Уровни изоляции (\`READ COMMITTED\`, \`REPEATABLE READ\`, \`SERIALIZABLE\`) настраиваются в серверных СУБД; SQLite по сути всегда работает как \`SERIALIZABLE\`.

## EXPLAIN
\`EXPLAIN\` показывает, **как** СУБД собирается выполнять запрос. В SQLite удобна форма \`EXPLAIN QUERY PLAN\`:

\`\`\`sql
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 3;
-- без индекса:  SCAN orders
-- с индексом:   SEARCH orders USING INDEX idx_orders_customer (customer_id=?)
\`\`\`

Ключевые слова плана:
- \`SCAN\` — полный перебор таблицы (на больших таблицах — медленно);
- \`SEARCH ... USING INDEX\` — поиск по индексу;
- \`USING COVERING INDEX\` — все нужные столбцы есть в индексе, к таблице обращаться не нужно;
- \`USE TEMP B-TREE FOR ORDER BY\` — сортировка во временной структуре (индекса для сортировки нет).

В PostgreSQL используют \`EXPLAIN\` (план с оценкой стоимости) и \`EXPLAIN ANALYZE\` (запрос реально выполняется, показывается фактическое время). В MySQL — \`EXPLAIN\` и \`EXPLAIN ANALYZE\`.

## Query Optimization (оптимизация запросов)
Оптимизация начинается с измерения: найдите медленный запрос, посмотрите его план, внесите одно изменение, сравните. Основные приёмы:

- **Выбирайте только нужные столбцы.** \`SELECT *\` тянет лишние данные и мешает покрывающим индексам.
- **Пишите «индексируемые» условия.** Функция над столбцом отключает индекс: \`WHERE strftime('%Y', created_at) = '2024'\` → \`SCAN\`. Эквивалентный диапазон использует индекс:

\`\`\`sql
-- плохо
SELECT COUNT(*) FROM orders WHERE strftime('%Y', created_at) = '2024';
-- хорошо
SELECT COUNT(*) FROM orders WHERE created_at >= '2024-01-01' AND created_at < '2025-01-01';
\`\`\`

- **Индексируйте столбцы соединений и фильтров**, особенно внешние ключи (\`orders.customer_id\`).
- **Избегайте проблемы «запрос в цикле»**: один \`JOIN\` + \`GROUP BY\` быстрее, чем подзапрос в \`SELECT\`, выполняемый для каждой строки, и тем более быстрее, чем сотня отдельных запросов из приложения.
- **Ограничивайте выборку** (\`LIMIT\`) и используйте пагинацию по ключу (\`WHERE id > последний_id ORDER BY id LIMIT 20\`) вместо больших \`OFFSET\`.
- **\`EXISTS\` вместо \`COUNT(*) > 0\`**: \`EXISTS\` останавливается на первой найденной строке.
- **Обновляйте статистику**: \`ANALYZE\` в SQLite и PostgreSQL помогает планировщику выбрать правильный план.

\`\`\`sql
-- медленно: подзапрос для каждого клиента
SELECT name, (SELECT SUM(amount) FROM orders o WHERE o.customer_id = c.id) FROM customers c;
-- обычно быстрее: одно соединение и группировка
SELECT c.name, SUM(o.amount)
FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name;
\`\`\`

> Не оптимизируйте вслепую: сначала EXPLAIN, потом изменения, потом снова EXPLAIN.

## Итоги
- \`IN\`, \`BETWEEN\`, \`LIKE\` — компактные условия фильтрации; помните про NULL в \`NOT IN\` и включённые границы \`BETWEEN\`.
- Индексы ускоряют чтение ценой замедления записи; составной индекс работает по левому префиксу.
- Представление — сохранённый запрос; хранимая процедура — серверный код (в SQLite её нет); триггер — автоматическая реакция на изменения.
- Ограничения защищают данные, транзакции делают группы изменений атомарными.
- \`EXPLAIN QUERY PLAN\` показывает, используется ли индекс; оптимизация — это измерение, а не догадки.
`,
    tasks: [
      {"q": "Таблица customers(id, name, email, city). Выведите имена клиентов из городов Москва, Казань и Пермь (используйте IN), упорядочив по id.", "lang": "sql", "starter": "SELECT name FROM customers\nWHERE city IN (...)\nORDER BY id;\n", "solution": "SELECT name FROM customers WHERE city IN ('Москва', 'Казань', 'Пермь') ORDER BY id", "method": "IN проверяет принадлежность значения списку и заменяет цепочку условий city = ... OR city = ... . Клиенты с city = NULL в результат не попадут: сравнение с NULL никогда не истинно.", "tests": [{"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');", "expected": "Анна\nБорис\nВера\nДина"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');", "expected": "Ева\nЖанна\nИван"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');", "expected": "Мила\nНил\nОльга\nПётр"}]},
      {"q": "Оптимизация запроса. Медленная версия отчёта выглядит так:\nSELECT name, (SELECT SUM(amount) FROM orders o WHERE o.customer_id = c.id AND strftime('%Y', o.created_at) = '2024') AS total FROM customers c;\nПерепишите её без коррелированного подзапроса и без функции над столбцом даты: используйте JOIN, GROUP BY и диапазон дат created_at >= '2024-01-01' AND created_at < '2025-01-01'. Выведите только клиентов, у которых есть заказы в 2024 году: name|total, по убыванию total.", "lang": "sql", "starter": "SELECT c.name, SUM(o.amount) AS total\nFROM customers c\nJOIN orders o ON ...\nWHERE ...\nGROUP BY ...\nORDER BY total DESC;\n", "solution": "SELECT c.name, SUM(o.amount) AS total FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.created_at >= '2024-01-01' AND o.created_at < '2025-01-01' GROUP BY c.id, c.name ORDER BY total DESC", "method": "Коррелированный подзапрос выполняется для каждого клиента, а strftime над столбцом не даёт использовать индекс по created_at. Одно соединение с группировкой обрабатывает все заказы за один проход, а полуоткрытый диапазон дат — «индексируемое» условие. INNER JOIN сразу отбрасывает клиентов без заказов в 2024 году.", "tests": [{"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');", "expected": "Вера|9500\nБорис|3200\nАнна|2200"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');", "expected": "Иван|5100\nЕва|800\nЗоя|700\nЖанна|300"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');", "expected": "Пётр|6050\nКира|2000\nЛев|700\nНил|250"}]},
      {"q": "Выведите id и amount заказов, сделанных в первом квартале 2024 года (с 2024-01-01 по 2024-03-31 включительно) на сумму от 500 до 5000 включительно. Используйте BETWEEN для обоих условий. Формат строки: id|amount, порядок по id.", "lang": "sql", "starter": "SELECT id, amount FROM orders\nWHERE created_at BETWEEN ... AND ...\n  AND amount BETWEEN ... AND ...\nORDER BY id;\n", "solution": "SELECT id, amount FROM orders WHERE created_at BETWEEN '2024-01-01' AND '2024-03-31' AND amount BETWEEN 500 AND 5000 ORDER BY id", "method": "BETWEEN включает обе границы, поэтому заказ ровно на 5000 или от 2024-03-31 попадает в результат. Даты в формате ГГГГ-ММ-ДД сравниваются как строки в правильном порядке.", "tests": [{"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');", "expected": "1|1500\n2|700\n3|3200"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');", "expected": "6|700"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');", "expected": "1|999\n2|1001"}]},
      {"q": "Выведите имена и email клиентов, чей email заканчивается на «@mail.ru» (именно на него, а не на «@mail.ru.com»). Формат: name|email, порядок по name.", "lang": "sql", "starter": "SELECT name, email FROM customers\nWHERE email LIKE ...\nORDER BY name;\n", "solution": "SELECT name, email FROM customers WHERE email LIKE '%@mail.ru' ORDER BY name", "method": "Шаблон '%@mail.ru' означает: любые символы, затем ровно «@mail.ru» в конце строки. Адрес «mila@mail.ru.com» не подходит, потому что после «@mail.ru» есть ещё символы. Шаблон '%@mail.ru%' был бы ошибкой.", "tests": [{"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');", "expected": "Анна|anna@mail.ru\nВера|vera@mail.ru\nДина|dina_k@mail.ru"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');", "expected": "Жанна|zh_anna@mail.ru\nЗоя|zoya@mail.ru"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');", "expected": "Лев|lev@mail.ru\nОльга|olga@mail.ru\nПётр|petr@mail.ru"}]},
      {"q": "Таблица promo(id, code). Выведите коды, в которых есть символ подчёркивания «_», по id. Помните, что «_» в LIKE — это любой один символ, поэтому его нужно экранировать с помощью ESCAPE.", "lang": "sql", "starter": "SELECT code FROM promo\nWHERE code LIKE ... ESCAPE ...\nORDER BY id;\n", "solution": "SELECT code FROM promo WHERE code LIKE '%!_%' ESCAPE '!' ORDER BY id", "method": "Без экранирования шаблон '%_%' совпадёт с любой непустой строкой. С ESCAPE '!' запись '!_' означает обычный символ подчёркивания. Подойдёт и функция instr(code, '_') > 0, но здесь тренируем ESCAPE.", "tests": [{"setup": "CREATE TABLE promo (id INTEGER PRIMARY KEY, code TEXT);\nINSERT INTO promo VALUES (1,'SALE_10'),(2,'SALE10'),(3,'WINTER_SALE'),(4,'sale_5'),(5,'NEWYEAR');", "expected": "SALE_10\nWINTER_SALE\nsale_5"}, {"setup": "CREATE TABLE promo (id INTEGER PRIMARY KEY, code TEXT);\nINSERT INTO promo VALUES (1,'A_B'),(2,'SALEX'),(3,'BLACK_FRIDAY'),(4,'SPRING%');", "expected": "A_B\nBLACK_FRIDAY"}, {"setup": "CREATE TABLE promo (id INTEGER PRIMARY KEY, code TEXT);\nINSERT INTO promo VALUES (1,'GIFT'),(2,'SALE'),(3,'X_SALE_Y'),(4,'SALE_');", "expected": "X_SALE_Y\nSALE_"}]},
      {"q": "Создайте индекс idx_orders_customer по столбцу customer_id таблицы orders и уникальный индекс idx_customers_email по столбцу email таблицы customers. Затем выведите имена всех индексов базы, созданных пользователем (поле sql у них не NULL), в алфавитном порядке, — используйте служебную таблицу sqlite_master. В некоторых тестах в базе уже есть другие индексы.", "lang": "sql", "starter": "CREATE INDEX ...;\nCREATE UNIQUE INDEX ...;\nSELECT name FROM sqlite_master\nWHERE type = 'index' AND sql IS NOT NULL\nORDER BY name;\n", "solution": "CREATE INDEX idx_orders_customer ON orders(customer_id);\nCREATE UNIQUE INDEX idx_customers_email ON customers(email);\nSELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL ORDER BY name", "method": "CREATE INDEX имя ON таблица(столбец) создаёт индекс, CREATE UNIQUE INDEX дополнительно запрещает повторы. Сведения о всех объектах базы хранятся в sqlite_master; у автоматически созданных индексов (для PRIMARY KEY и UNIQUE в определении таблицы) поле sql равно NULL, поэтому их отсекаем.", "tests": [{"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');", "expected": "idx_customers_email\nidx_orders_customer"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');\nCREATE INDEX idx_orders_date ON orders(created_at);", "expected": "idx_customers_email\nidx_orders_customer\nidx_orders_date"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');\nCREATE INDEX a_city ON customers(city);\nCREATE INDEX z_amount ON orders(amount);", "expected": "a_city\nidx_customers_email\nidx_orders_customer\nz_amount"}]},
      {"q": "Создайте представление customer_totals со столбцами name, orders_cnt (число заказов клиента) и total (сумма заказов, 0 если заказов нет) для КАЖДОГО клиента. Затем выберите из представления клиентов с total больше 1000: name|orders_cnt|total, по убыванию total, при равенстве — по name.", "lang": "sql", "starter": "CREATE VIEW customer_totals AS\nSELECT ...\nFROM customers c LEFT JOIN orders o ON ...\nGROUP BY ...;\n\nSELECT ... FROM customer_totals WHERE ...;\n", "solution": "CREATE VIEW customer_totals AS SELECT c.name AS name, COUNT(o.id) AS orders_cnt, COALESCE(SUM(o.amount), 0) AS total FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id, c.name;\nSELECT name, orders_cnt, total FROM customer_totals WHERE total > 1000 ORDER BY total DESC, name", "method": "Представление сохраняет запрос под именем; дальше с ним работают как с таблицей. LEFT JOIN нужен, чтобы клиенты без заказов тоже были в представлении, а COALESCE заменяет NULL-сумму на 0. ORDER BY лучше писать в запросе к представлению, а не внутри него.", "tests": [{"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');", "expected": "Вера|2|9500\nБорис|1|3200\nДина|1|2500\nАнна|2|2200"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');", "expected": "Иван|2|5100\nЖанна|2|1500"}, {"setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');", "expected": "Пётр|3|10050\nКира|2|2000"}]},
      {"q": "В базе есть таблица products(id, title, price), журнал price_log(id, product_id, old_price, new_price) и триггер trg_price: после изменения цены (если она действительно изменилась) он записывает в журнал старую и новую цену. Выполните: повысьте на 10 цены всех товаров дешевле 100, затем установите цену 500 товару с id = 1. После этого выведите журнал: product_id|old_price|new_price в порядке id записей журнала.", "lang": "sql", "starter": "UPDATE products SET price = price + 10 WHERE ...;\nUPDATE products SET price = 500 WHERE id = 1;\nSELECT product_id, old_price, new_price FROM price_log ORDER BY id;\n", "solution": "UPDATE products SET price = price + 10 WHERE price < 100;\nUPDATE products SET price = 500 WHERE id = 1;\nSELECT product_id, old_price, new_price FROM price_log ORDER BY id", "method": "Триггер срабатывает автоматически для каждой изменённой строки: OLD содержит значения до UPDATE, NEW — после. Условие WHEN OLD.price <> NEW.price не даёт записать «изменение», если цена осталась той же (например, у товара уже была цена 500).", "tests": [{"setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER);\nCREATE TABLE price_log (id INTEGER PRIMARY KEY, product_id INTEGER, old_price INTEGER, new_price INTEGER);\nCREATE TRIGGER trg_price AFTER UPDATE OF price ON products WHEN OLD.price <> NEW.price\nBEGIN\n  INSERT INTO price_log (product_id, old_price, new_price) VALUES (NEW.id, OLD.price, NEW.price);\nEND;\nINSERT INTO products VALUES (1,'Ручка',50),(2,'Тетрадь',90),(3,'Рюкзак',2000);", "expected": "1|50|60\n2|90|100\n1|60|500"}, {"setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER);\nCREATE TABLE price_log (id INTEGER PRIMARY KEY, product_id INTEGER, old_price INTEGER, new_price INTEGER);\nCREATE TRIGGER trg_price AFTER UPDATE OF price ON products WHEN OLD.price <> NEW.price\nBEGIN\n  INSERT INTO price_log (product_id, old_price, new_price) VALUES (NEW.id, OLD.price, NEW.price);\nEND;\nINSERT INTO products VALUES (1,'Пенал',500),(2,'Ластик',15),(3,'Линейка',99),(4,'Клей',100);", "expected": "2|15|25\n3|99|109"}, {"setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER);\nCREATE TABLE price_log (id INTEGER PRIMARY KEY, product_id INTEGER, old_price INTEGER, new_price INTEGER);\nCREATE TRIGGER trg_price AFTER UPDATE OF price ON products WHEN OLD.price <> NEW.price\nBEGIN\n  INSERT INTO price_log (product_id, old_price, new_price) VALUES (NEW.id, OLD.price, NEW.price);\nEND;\nINSERT INTO products VALUES (1,'Глобус',700),(2,'Карта',300);", "expected": "1|700|500"}]},
      {"q": "Таблица staging(id, email, age) содержит сырые данные. Создайте таблицу users(id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, age INTEGER CHECK (age BETWEEN 0 AND 150)) и перенесите в неё строки из staging в порядке id командой INSERT OR IGNORE, чтобы строки, нарушающие ограничения, просто пропускались. Выведите содержимое users: id|email|age по id.", "lang": "sql", "starter": "CREATE TABLE users (\n  ...\n);\nINSERT OR IGNORE INTO users SELECT id, email, age FROM staging ORDER BY id;\nSELECT id, email, age FROM users ORDER BY id;\n", "solution": "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, age INTEGER CHECK (age BETWEEN 0 AND 150));\nINSERT OR IGNORE INTO users SELECT id, email, age FROM staging ORDER BY id;\nSELECT id, email, age FROM users ORDER BY id", "method": "NOT NULL отбрасывает строки без email, UNIQUE — повторный email (сохраняется первая строка, так как вставляем по порядку id), CHECK — недопустимый возраст. Обычный INSERT остановился бы на первой ошибке, а INSERT OR IGNORE молча пропускает строку-нарушителя. Заметьте: age = NULL проходит CHECK, потому что условие с NULL не ложно.", "tests": [{"setup": "CREATE TABLE staging (id INTEGER, email TEXT, age INTEGER);\nINSERT INTO staging VALUES (1,'a@x.ru',20),(2,'b@x.ru',-3),(3,'a@x.ru',30),(4,NULL,40),(5,'c@x.ru',150);", "expected": "1|a@x.ru|20\n5|c@x.ru|150"}, {"setup": "CREATE TABLE staging (id INTEGER, email TEXT, age INTEGER);\nINSERT INTO staging VALUES (1,'q@x.ru',NULL),(2,'w@x.ru',151),(3,'e@x.ru',0);", "expected": "1|q@x.ru|NULL\n3|e@x.ru|0"}, {"setup": "CREATE TABLE staging (id INTEGER, email TEXT, age INTEGER);\nINSERT INTO staging VALUES (3,'k@x.ru',33),(5,'k@x.ru',44),(7,'m@x.ru',55),(8,NULL,NULL),(9,'n@x.ru',200);", "expected": "3|k@x.ru|33\n7|m@x.ru|55"}]},
      {"q": "Таблица accounts(id, owner, balance). Выполните в одной транзакции перевод 300 со счёта 1 на счёт 2 и зафиксируйте её. Затем начните вторую транзакцию, в которой списываете 1000000 со счёта 2, и откатите её (ROLLBACK). Выведите id|balance всех счетов по id.", "lang": "sql", "starter": "BEGIN;\nUPDATE accounts SET balance = balance - 300 WHERE id = 1;\nUPDATE accounts SET balance = ...;\nCOMMIT;\n\nBEGIN;\n...\nROLLBACK;\n\nSELECT id, balance FROM accounts ORDER BY id;\n", "solution": "BEGIN;\nUPDATE accounts SET balance = balance - 300 WHERE id = 1;\nUPDATE accounts SET balance = balance + 300 WHERE id = 2;\nCOMMIT;\nBEGIN;\nUPDATE accounts SET balance = balance - 1000000 WHERE id = 2;\nROLLBACK;\nSELECT id, balance FROM accounts ORDER BY id", "method": "Между BEGIN и COMMIT обе команды перевода выполняются как одно целое. ROLLBACK отменяет все изменения второй транзакции, поэтому огромное списание не оставляет следа. Остальные счета не меняются.", "tests": [{"setup": "CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT, balance INTEGER);\nINSERT INTO accounts VALUES (1,'Анна',1000),(2,'Борис',50);", "expected": "1|700\n2|350"}, {"setup": "CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT, balance INTEGER);\nINSERT INTO accounts VALUES (1,'Вера',300),(2,'Глеб',0),(3,'Дина',777);", "expected": "1|0\n2|300\n3|777"}, {"setup": "CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT, balance INTEGER);\nINSERT INTO accounts VALUES (1,'Ева',-100),(2,'Жора',5000);", "expected": "1|-400\n2|5300"}]}
    ],
    quiz: [
      {"q": "Что вернёт условие amount BETWEEN 100 AND 200 для amount = 200?", "o": ["FALSE — правая граница не включается", "TRUE — обе границы включаются", "NULL", "Ошибку"], "a": 1, "e": "BETWEEN a AND b равносильно x >= a AND x <= b: обе границы входят в диапазон."},
      {"q": "Почему запрос WHERE id NOT IN (SELECT customer_id FROM orders) может вернуть пустой результат, хотя клиенты без заказов есть?", "o": ["NOT IN не работает с подзапросами", "Подзапрос нужно писать в скобках дважды", "Если подзапрос вернул NULL, условие NOT IN ни для одной строки не будет истинным", "NOT IN сравнивает только строки"], "a": 2, "e": "x NOT IN (1, NULL) даёт UNKNOWN. Добавьте WHERE customer_id IS NOT NULL в подзапрос или используйте NOT EXISTS."},
      {"q": "Какой шаблон LIKE найдёт строки, начинающиеся на «SQL» и содержащие ровно ещё 2 символа?", "o": ["'SQL%'", "'SQL__'", "'%SQL__'", "'SQL**'"], "a": 1, "e": "Символ _ означает ровно один любой символ, % — любое их количество."},
      {"q": "Составной индекс создан по (customer_id, created_at). Какой запрос НЕ сможет эффективно его использовать?", "o": ["WHERE customer_id = 5", "WHERE customer_id = 5 AND created_at > '2024-01-01'", "WHERE created_at > '2024-01-01'", "WHERE customer_id = 5 ORDER BY created_at"], "a": 2, "e": "Работает правило левого префикса: без условия на первый столбец индекса поиск по нему невозможен."},
      {"q": "Чем является обычное представление (VIEW)?", "o": ["Копией таблицы, которая обновляется по расписанию", "Сохранённым под именем запросом SELECT, выполняемым при каждом обращении", "Индексом для ускорения поиска", "Хранимой процедурой"], "a": 1, "e": "Обычный VIEW данных не хранит. Хранит результат материализованное представление (например, в PostgreSQL)."},
      {"q": "Как в SQLite реализовать хранимую процедуру?", "o": ["CREATE PROCEDURE ... BEGIN ... END", "CREATE FUNCTION ... LANGUAGE plpgsql", "Никак: в SQLite нет хранимых процедур, логику пишут в коде приложения", "Через CREATE VIEW"], "a": 2, "e": "SQLite — встраиваемая СУБД без серверного процедурного языка. Процедуры есть в PostgreSQL, MySQL, SQL Server."},
      {"q": "Какие псевдостроки доступны в триггере AFTER DELETE?", "o": ["Только OLD", "Только NEW", "OLD и NEW", "Никакие"], "a": 0, "e": "При удалении новых значений нет: OLD — для UPDATE и DELETE, NEW — для INSERT и UPDATE."},
      {"q": "Что произойдёт при INSERT строки, нарушающей ограничение CHECK, обычной командой INSERT?", "o": ["Строка вставится, а нарушение будет записано в журнал", "Команда завершится ошибкой, строка не будет вставлена", "Значение будет исправлено автоматически", "Строка вставится с NULL в столбце"], "a": 1, "e": "Ограничения проверяются при каждом изменении, нарушение отменяет команду. Пропуск строки без ошибки даёт INSERT OR IGNORE."},
      {"q": "Что делает ROLLBACK TO sp1?", "o": ["Откатывает всю транзакцию", "Удаляет точку сохранения без отката", "Фиксирует изменения до sp1", "Отменяет изменения, сделанные после SAVEPOINT sp1, оставляя транзакцию открытой"], "a": 3, "e": "Точка сохранения позволяет откатить часть транзакции; транзакция продолжается и потом фиксируется COMMIT."},
      {"q": "EXPLAIN QUERY PLAN показал «SCAN orders» для запроса WHERE strftime('%Y', created_at) = '2024'. Как ускорить запрос при наличии индекса по created_at?", "o": ["Заменить условие диапазоном created_at >= '2024-01-01' AND created_at < '2025-01-01'", "Добавить DISTINCT", "Заменить WHERE на HAVING", "Использовать SELECT *"], "a": 0, "e": "Функция над столбцом мешает использовать индекс; эквивалентный диапазон по самому столбцу позволяет выполнить SEARCH по индексу."}
    ]
  },
  {
    id: "databases-87",
    body: `SQLite — встраиваемая реляционная СУБД: вся база хранится в одном файле, отдельный сервер не нужен. Её используют в мобильных приложениях, браузерах, настольных программах, тестах и небольших сайтах. В Python работа с SQLite встроена в стандартную библиотеку — модуль \`sqlite3\`, поэтому ничего устанавливать не нужно. В этом уроке мы научимся подключаться к базе, создавать таблицы, выполнять CRUD-операции, управлять транзакциями, создавать индексы и делать резервные копии.

## sqlite3
Модуль \`sqlite3\` реализует стандарт DB-API 2.0 (PEP 249). Это общий интерфейс для драйверов баз данных в Python: у драйверов PostgreSQL (\`psycopg\`) и MySQL (\`mysqlclient\`, \`PyMySQL\`) те же основные объекты и методы. Изучив \`sqlite3\`, вы почти без изменений сможете работать и с ними.

\`\`\`python
import sqlite3

print(sqlite3.sqlite_version)   # версия библиотеки SQLite, например 3.45.1
\`\`\`

Основные объекты DB-API:
- \`Connection\` — соединение с базой, управляет транзакциями;
- \`Cursor\` — курсор, через который выполняются запросы и читаются результаты;
- исключения \`sqlite3.Error\`, \`sqlite3.IntegrityError\`, \`sqlite3.OperationalError\` и другие.

## Подключение к базе
Соединение создаётся функцией \`sqlite3.connect(путь)\`. Если файла нет, он будет создан.

\`\`\`python
import sqlite3

conn = sqlite3.connect("shop.db")        # файл рядом со скриптом
mem = sqlite3.connect(":memory:")        # временная база в оперативной памяти
print(type(conn).__name__)               # Connection
conn.close()
mem.close()
\`\`\`

База \`":memory:"\` существует, пока открыто соединение, — идеальна для тестов и учебных задач. Соединение нужно закрывать методом \`close()\`. Удобно использовать \`contextlib.closing\`:

\`\`\`python
from contextlib import closing
import sqlite3

with closing(sqlite3.connect(":memory:")) as conn:
    print(conn.execute("SELECT 1 + 1").fetchone())   # (2,)
# здесь соединение уже закрыто
\`\`\`

> Внимание: конструкция \`with conn:\` (без closing) НЕ закрывает соединение — она управляет транзакцией. Об этом ниже.

Полезные параметры \`connect\`: \`timeout\` — сколько секунд ждать, если база заблокирована другим процессом (по умолчанию 5); \`isolation_level=None\` — режим автофиксации, когда транзакциями вы управляете сами командами \`BEGIN\`/\`COMMIT\`.

## Создание базы
Отдельной команды «создать базу» в SQLite нет: база появляется при первом \`connect\` к несуществующему файлу, а реальная запись на диск происходит при создании первой таблицы. Проверить, какие таблицы уже есть, можно через служебную таблицу \`sqlite_master\`:

\`\`\`python
conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)")
rows = conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()
print(rows)   # [('users',)]
\`\`\`

Полезные настройки базы задаются командами \`PRAGMA\`: \`PRAGMA foreign_keys = ON\` включает проверку внешних ключей (по умолчанию выключена!), \`PRAGMA journal_mode = WAL\` включает журнал с упреждающей записью — читатели не блокируют писателя.

## Создание таблиц
Таблицы создаются обычным SQL. Чтобы скрипт можно было запускать повторно, используйте \`IF NOT EXISTS\`. Несколько команд сразу выполняет \`executescript\`:

\`\`\`python
conn = sqlite3.connect(":memory:")
conn.executescript("""
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS categories (
        id   INTEGER PRIMARY KEY,
        name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS products (
        id          INTEGER PRIMARY KEY,
        title       TEXT NOT NULL,
        price       INTEGER NOT NULL CHECK (price >= 0),
        category_id INTEGER REFERENCES categories(id)
    );
""")
print([r[1] for r in conn.execute("PRAGMA table_info(products)")])
# ['id', 'title', 'price', 'category_id']
\`\`\`

Типы в SQLite гибкие: есть классы хранения \`NULL\`, \`INTEGER\`, \`REAL\`, \`TEXT\`, \`BLOB\`. Столбец \`INTEGER PRIMARY KEY\` становится псевдонимом внутреннего \`rowid\` и заполняется автоматически. Модуль \`sqlite3\` сам преобразует типы: \`int\` ↔ INTEGER, \`float\` ↔ REAL, \`str\` ↔ TEXT, \`bytes\` ↔ BLOB, \`None\` ↔ NULL.

## Execute
Метод \`execute(sql, параметры)\` выполняет одну SQL-команду. Значения **всегда** передавайте через параметры, а не через f-строки. Иначе получите SQL-инъекцию и ошибки с кавычками:

\`\`\`python
name = "O'Brien"
# ПЛОХО: conn.execute(f"INSERT INTO users(name) VALUES ('{name}')")  -> синтаксическая ошибка или инъекция
conn.execute("INSERT INTO users(name) VALUES (?)", (name,))           # вопросительные знаки
conn.execute("SELECT * FROM users WHERE name = :n", {"n": name})      # именованные параметры
\`\`\`

Обратите внимание: параметры передаются **кортежем**, и кортеж из одного элемента пишется с запятой: \`(name,)\`. Через параметры подставляются только значения — имена таблиц и столбцов так передать нельзя.

\`execute\` есть и у соединения, и у курсора. \`conn.execute(...)\` — сокращение: оно создаёт курсор, выполняет запрос и возвращает этот курсор.

## Cursor
Курсор — объект, который выполняет запросы и позволяет построчно читать результат.

\`\`\`python
cur = conn.cursor()
cur.execute("CREATE TABLE nums (n INTEGER)")
cur.executemany("INSERT INTO nums VALUES (?)", [(5,), (3,), (8,), (1,)])
cur.execute("SELECT n FROM nums ORDER BY n")
print(cur.fetchone())      # (1,)          — следующая строка или None
print(cur.fetchmany(2))    # [(3,), (5,)]  — до 2 следующих строк
print(cur.fetchall())      # [(8,)]        — все оставшиеся
print(cur.fetchone())      # None          — строк больше нет
\`\`\`

Курсор — итерируемый объект, строки можно перебирать в цикле без загрузки всего результата в память:

\`\`\`python
for (n,) in conn.execute("SELECT n FROM nums ORDER BY n DESC"):
    print(n, end=" ")      # 8 5 3 1
\`\`\`

Полезные атрибуты курсора:
- \`cur.lastrowid\` — id последней вставленной строки;
- \`cur.rowcount\` — сколько строк затронули \`INSERT\`/\`UPDATE\`/\`DELETE\`;
- \`cur.description\` — описание столбцов результата (первый элемент каждого кортежа — имя столбца).

По умолчанию строки — кортежи. Установите \`conn.row_factory = sqlite3.Row\`, и к столбцам можно будет обращаться по имени:

\`\`\`python
conn.row_factory = sqlite3.Row
row = conn.execute("SELECT 1 AS id, 'Анна' AS name").fetchone()
print(row["name"], row[0], dict(row))   # Анна 1 {'id': 1, 'name': 'Анна'}
\`\`\`

## Executemany
\`executemany(sql, последовательность)\` выполняет одну команду для каждого набора параметров. Это короче и намного быстрее цикла с \`execute\`, так как запрос разбирается один раз.

\`\`\`python
items = [("Ручка", 30), ("Тетрадь", 55), ("Пенал", 240)]
cur = conn.executemany("INSERT INTO goods(title, price) VALUES (?, ?)", items)
print(cur.rowcount)   # 3
\`\`\`

Последовательностью может быть генератор — данные не обязательно держать в памяти целиком.

## CRUD
CRUD — четыре базовые операции: Create, Read, Update, Delete. Соберём их вместе:

\`\`\`python
import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER)")

# Create
cur = conn.execute("INSERT INTO users(name, age) VALUES (?, ?)", ("Анна", 25))
print(cur.lastrowid)                       # 1
conn.executemany("INSERT INTO users(name, age) VALUES (?, ?)", [("Борис", 31), ("Вера", 19)])

# Read
for row in conn.execute("SELECT id, name, age FROM users WHERE age >= ? ORDER BY age", (20,)):
    print(row)                             # (1, 'Анна', 25)  затем  (2, 'Борис', 31)

# Update
cur = conn.execute("UPDATE users SET age = age + 1 WHERE name = ?", ("Вера",))
print(cur.rowcount)                        # 1

# Delete
cur = conn.execute("DELETE FROM users WHERE age < ?", (21,))
print(cur.rowcount)                        # 1  (удалена Вера, ей теперь 20)

conn.commit()
print(conn.execute("SELECT COUNT(*) FROM users").fetchone()[0])   # 2
\`\`\`

Полезный приём SQLite — UPSERT: вставить строку или обновить, если такая уже есть.

\`\`\`python
conn.execute("CREATE TABLE stock (sku TEXT PRIMARY KEY, qty INTEGER)")
sql = "INSERT INTO stock VALUES (?, ?) ON CONFLICT(sku) DO UPDATE SET qty = qty + excluded.qty"
conn.execute(sql, ("A1", 5))
conn.execute(sql, ("A1", 3))
print(conn.execute("SELECT * FROM stock").fetchall())   # [('A1', 8)]
\`\`\`

## Commit
Модуль \`sqlite3\` по умолчанию сам открывает транзакцию перед \`INSERT\`, \`UPDATE\`, \`DELETE\` и \`REPLACE\`. Изменения становятся постоянными только после \`conn.commit()\`. Если закрыть соединение без \`commit()\`, изменения пропадут.

\`\`\`python
conn = sqlite3.connect("data.db")
conn.execute("INSERT INTO users(name) VALUES (?)", ("Глеб",))
print(conn.in_transaction)   # True — транзакция открыта
conn.commit()
print(conn.in_transaction)   # False
conn.close()
\`\`\`

Частая ошибка новичков — забыть \`commit()\`: в своей программе данные видны (то же соединение), а после перезапуска их нет.

## Rollback
\`conn.rollback()\` отменяет все изменения с начала текущей транзакции.

\`\`\`python
conn.execute("DELETE FROM users")             # ой!
conn.rollback()                               # отменяем
print(conn.execute("SELECT COUNT(*) FROM users").fetchone()[0])   # прежнее число строк
\`\`\`

Ошибки SQL выбрасывают исключения: нарушение \`UNIQUE\`, \`NOT NULL\`, \`CHECK\` или внешнего ключа — \`sqlite3.IntegrityError\`, синтаксическая ошибка или отсутствующая таблица — \`sqlite3.OperationalError\`. Обычно их ловят и откатывают транзакцию:

\`\`\`python
try:
    conn.execute("INSERT INTO users(name) VALUES (NULL)")
    conn.commit()
except sqlite3.IntegrityError as e:
    conn.rollback()
    print("Ошибка:", e)   # Ошибка: NOT NULL constraint failed: users.name
\`\`\`

## Transactions
Самый удобный способ управлять транзакцией — использовать соединение как контекстный менеджер. При успешном выходе из блока выполняется \`commit()\`, при исключении — \`rollback()\`, а исключение пробрасывается дальше.

\`\`\`python
conn.execute("CREATE TABLE acc (id INTEGER PRIMARY KEY, balance INTEGER CHECK (balance >= 0))")
conn.executemany("INSERT INTO acc VALUES (?, ?)", [(1, 100), (2, 50)])
conn.commit()

def transfer(src, dst, amount):
    try:
        with conn:                                   # транзакция
            conn.execute("UPDATE acc SET balance = balance + ? WHERE id = ?", (amount, dst))
            conn.execute("UPDATE acc SET balance = balance - ? WHERE id = ?", (amount, src))
        return "OK"
    except sqlite3.IntegrityError:
        return "отказ"

print(transfer(1, 2, 70))    # OK
print(transfer(1, 2, 70))    # отказ — у счёта 1 осталось 30, CHECK не пропустил
print(conn.execute("SELECT * FROM acc").fetchall())   # [(1, 30), (2, 120)]
\`\`\`

Во втором переводе первая команда (зачисление) успела выполниться, но откат вернул всё как было — в этом и есть атомарность.

Если нужен полный ручной контроль, откройте соединение с \`isolation_level=None\` и пишите \`BEGIN\`, \`COMMIT\`, \`ROLLBACK\`, \`SAVEPOINT\` сами. Пакетная загрузка в одной транзакции многократно быстрее, чем фиксация после каждой строки: при записи в файл каждая фиксация — это синхронизация с диском.

> В Python 3.12 появился параметр autocommit у connect, который делает поведение транзакций полностью соответствующим PEP 249; старый isolation_level по-прежнему работает.

## SQLite Indexes
Индексы в SQLite создаются стандартной командой. Проверить, используется ли индекс, помогает \`EXPLAIN QUERY PLAN\` — его результат можно прочитать прямо из Python (последний столбец — текстовое описание шага):

\`\`\`python
conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, city TEXT)")
q = "EXPLAIN QUERY PLAN SELECT id FROM users WHERE email = ?"
print(conn.execute(q, ("a@x.ru",)).fetchall()[0][-1])
# SCAN users
conn.execute("CREATE UNIQUE INDEX idx_users_email ON users(email)")
print(conn.execute(q, ("a@x.ru",)).fetchall()[0][-1])
# SEARCH users USING COVERING INDEX idx_users_email (email=?)
\`\`\`

Список индексов таблицы — \`PRAGMA index_list(users)\`, столбцы индекса — \`PRAGMA index_info(idx_users_email)\`. После загрузки больших объёмов данных выполните \`ANALYZE\` — SQLite соберёт статистику и будет лучше выбирать индексы. Помните, что каждый индекс замедляет вставку, поэтому при массовом импорте иногда выгоднее создать индексы после загрузки.

## SQLite Backup
Поскольку база — это один файл, его можно просто скопировать, но только когда к базе никто не пишет, иначе копия окажется повреждённой. Надёжный способ сделать копию работающей базы — метод \`Connection.backup\`, использующий онлайн-API резервного копирования SQLite:

\`\`\`python
src = sqlite3.connect(":memory:")
src.execute("CREATE TABLE t (x INTEGER)")
src.executemany("INSERT INTO t VALUES (?)", [(1,), (2,), (3,)])
src.commit()

dst = sqlite3.connect(":memory:")       # на практике: sqlite3.connect("backup.db")
src.backup(dst)                         # полная копия
src.execute("DELETE FROM t")
src.commit()
print(src.execute("SELECT COUNT(*) FROM t").fetchone()[0])   # 0
print(dst.execute("SELECT COUNT(*) FROM t").fetchone()[0])   # 3 — копия не изменилась
\`\`\`

У \`backup\` есть параметры \`pages\` (сколько страниц копировать за шаг) и \`progress\` (функция, вызываемая после каждого шага) — это позволяет копировать большую базу частями, не блокируя её надолго. Ещё два способа: \`conn.iterdump()\` выдаёт SQL-скрипт (команды \`CREATE\` и \`INSERT\`), по которому базу можно восстановить, а команда \`VACUUM INTO 'copy.db'\` создаёт сжатую копию базы.

\`\`\`python
for line in src.iterdump():
    print(line)
# BEGIN TRANSACTION;
# CREATE TABLE t (x INTEGER);
# COMMIT;
\`\`\`

## Типичные ошибки
- Подстановка значений через f-строки вместо \`?\` — SQL-инъекции.
- Забытый \`commit()\` — данные пропадают после перезапуска.
- Ожидание, что \`with conn:\` закроет соединение (на самом деле только фиксирует транзакцию).
- Забытая запятая в кортеже из одного параметра: \`(name)\` — это просто строка, а не кортеж.
- Выключенные внешние ключи: без \`PRAGMA foreign_keys = ON\` ссылки не проверяются.
- Одно соединение из нескольких потоков: по умолчанию \`sqlite3\` это запрещает (\`check_same_thread\`).

## Итоги
- \`sqlite3.connect()\` открывает (и при необходимости создаёт) базу; \`":memory:"\` — база в памяти.
- \`execute\` — одна команда, \`executemany\` — много наборов параметров, \`executescript\` — несколько команд.
- Курсор читает результат: \`fetchone\`, \`fetchmany\`, \`fetchall\` или цикл \`for\`.
- Изменения фиксируются \`commit()\` и отменяются \`rollback()\`; \`with conn:\` делает это автоматически.
- \`EXPLAIN QUERY PLAN\` показывает, работает ли индекс; \`backup()\` и \`iterdump()\` создают копию базы.
`,
    tasks: [
      {"q": "Создайте базу в памяти (sqlite3.connect(\":memory:\")) и таблицу users(id INTEGER PRIMARY KEY, name TEXT, age INTEGER). В первой строке ввода — число n, далее n строк «имя возраст». Добавьте каждого пользователя командой execute с параметрами «?». Затем выведите количество строк в таблице, а потом имена пользователей не младше 18 лет в алфавитном порядке, по одному в строке.", "lang": "python", "starter": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\n# создайте таблицу users\nn = int(input())\n", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)\")\nn = int(input())\nfor _ in range(n):\n    name, age = input().split()\n    conn.execute(\"INSERT INTO users(name, age) VALUES (?, ?)\", (name, int(age)))\nconn.commit()\nprint(conn.execute(\"SELECT COUNT(*) FROM users\").fetchone()[0])\nfor (name,) in conn.execute(\"SELECT name FROM users WHERE age >= ? ORDER BY name\", (18,)):\n    print(name)", "method": "Значения передаются отдельно от текста запроса — через «?» и кортеж параметров, поэтому кавычки в данных не сломают SQL. fetchone()[0] достаёт единственное значение из результата COUNT(*). Курсор, который возвращает execute, можно сразу перебирать циклом for; каждая строка — кортеж, поэтому распаковываем (name,).", "tests": [{"input": "4\nВера 17\nАнна 25\nБорис 18\nГлеб 40", "expected": "4\nАнна\nБорис\nГлеб"}, {"input": "1\nДина 10", "expected": "1"}, {"input": "3\nOBrien 33\nZed 18\nAl 99", "expected": "3\nAl\nOBrien\nZed"}]},
      {"q": "Склад. В первой строке — число n, далее n строк «товар цена количество». Создайте в памяти таблицу goods(title TEXT, price INTEGER, qty INTEGER) и добавьте все строки ОДНИМ вызовом executemany. Выведите: общее количество единиц товара (сумма qty), общую стоимость склада (сумма price * qty) и название самого дорогого по цене товара (при равенстве — первого по алфавиту), каждое в отдельной строке.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE goods (title TEXT, price INTEGER, qty INTEGER)\")\nn = int(input())\nrows = []\nfor _ in range(n):\n    title, price, qty = input().split()\n    rows.append((title, int(price), int(qty)))\nconn.executemany(\"INSERT INTO goods VALUES (?, ?, ?)\", rows)\ntotal_qty, total_cost = conn.execute(\"SELECT SUM(qty), SUM(price * qty) FROM goods\").fetchone()\nprint(total_qty)\nprint(total_cost)\nprint(conn.execute(\"SELECT title FROM goods ORDER BY price DESC, title LIMIT 1\").fetchone()[0])", "method": "executemany принимает SQL-команду и список кортежей параметров и выполняет вставку для каждого кортежа — быстрее и короче цикла. Агрегаты SUM считаем в SQL; fetchone() возвращает кортеж из двух значений, который удобно распаковать. Для «самого дорогого» сортируем по цене по убыванию, а при равенстве — по названию.", "tests": [{"input": "3\nручка 30 100\nпенал 240 5\nтетрадь 55 40", "expected": "145\n6400\nпенал"}, {"input": "1\nглобус 700 2", "expected": "2\n1400\nглобус"}, {"input": "4\nb 10 1\na 10 2\nc 5 10\nd 1 0", "expected": "13\n80\na"}]},
      {"q": "CRUD. Создайте в памяти таблицу contacts(name TEXT PRIMARY KEY, phone TEXT). Читайте команды до строки END:\nADD имя телефон — добавить контакт;\nUPD имя телефон — изменить телефон;\nDEL имя — удалить контакт.\nДля UPD и DEL, если контакта нет (rowcount равен 0), выведите «нет: имя». В конце выведите все контакты в формате «имя: телефон» по алфавиту, или «пусто», если контактов нет.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE contacts (name TEXT PRIMARY KEY, phone TEXT)\")\nwhile True:\n    parts = input().split()\n    if parts[0] == \"END\":\n        break\n    cmd, name = parts[0], parts[1]\n    if cmd == \"ADD\":\n        conn.execute(\"INSERT INTO contacts VALUES (?, ?)\", (name, parts[2]))\n    elif cmd == \"UPD\":\n        cur = conn.execute(\"UPDATE contacts SET phone = ? WHERE name = ?\", (parts[2], name))\n        if cur.rowcount == 0:\n            print(\"нет:\", name)\n    elif cmd == \"DEL\":\n        cur = conn.execute(\"DELETE FROM contacts WHERE name = ?\", (name,))\n        if cur.rowcount == 0:\n            print(\"нет:\", name)\nconn.commit()\nrows = conn.execute(\"SELECT name, phone FROM contacts ORDER BY name\").fetchall()\nif not rows:\n    print(\"пусто\")\nfor name, phone in rows:\n    print(f\"{name}: {phone}\")", "method": "Каждая команда — одна SQL-операция: INSERT, UPDATE или DELETE. Атрибут rowcount курсора показывает, сколько строк затронула команда; 0 означает, что контакта с таким именем нет. Обратите внимание на кортеж из одного элемента (name,) — без запятой это была бы просто строка.", "tests": [{"input": "ADD Анна 111\nADD Борис 222\nUPD Анна 333\nDEL Глеб\nEND", "expected": "нет: Глеб\nАнна: 333\nБорис: 222"}, {"input": "ADD Вера 1\nDEL Вера\nUPD Вера 2\nEND", "expected": "нет: Вера\nпусто"}, {"input": "ADD Яна 5\nADD Ася 7\nUPD Ася 8\nEND", "expected": "Ася: 8\nЯна: 5"}]},
      {"q": "Курсор. В первой строке — числа через пробел, во второй — число k. Сохраните числа в таблицу nums(n INTEGER) в памяти, выполните запрос, упорядочивающий их по убыванию, и с помощью ОДНОГО курсора выведите: первое число (fetchone), затем следующие k чисел одной строкой через пробел (fetchmany(k)), затем количество оставшихся строк (len(fetchall())).", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE nums (n INTEGER)\")\nnums = [(int(x),) for x in input().split()]\nk = int(input())\nconn.executemany(\"INSERT INTO nums VALUES (?)\", nums)\ncur = conn.cursor()\ncur.execute(\"SELECT n FROM nums ORDER BY n DESC\")\nprint(cur.fetchone()[0])\nprint(\" \".join(str(r[0]) for r in cur.fetchmany(k)))\nprint(len(cur.fetchall()))", "method": "Курсор запоминает позицию в результате. fetchone() берёт одну следующую строку, fetchmany(k) — до k следующих строк (меньше, если строк не хватает), fetchall() — все оставшиеся. Каждая строка — кортеж, поэтому число достаём индексом [0].", "tests": [{"input": "5 3 8 1 9 2\n3", "expected": "9\n8 5 3\n2"}, {"input": "4 7\n5", "expected": "7\n4\n0"}, {"input": "10 20 30\n1", "expected": "30\n20\n1"}]},
      {"q": "sqlite3.Row. Создайте таблицу cities(name TEXT, population INTEGER, region TEXT) и загрузите в неё n строк из ввода (первая строка — n, далее строки «город население регион»). Установите conn.row_factory = sqlite3.Row и выведите города с населением больше 1000000 по убыванию населения в формате «город (регион): население», обращаясь к столбцам по именам. Если таких нет, выведите «нет».", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.row_factory = sqlite3.Row\nconn.execute(\"CREATE TABLE cities (name TEXT, population INTEGER, region TEXT)\")\nn = int(input())\nrows = [input().split() for _ in range(n)]\nconn.executemany(\"INSERT INTO cities VALUES (?, ?, ?)\", [(c, int(p), r) for c, p, r in rows])\nfound = conn.execute(\"SELECT * FROM cities WHERE population > ? ORDER BY population DESC\", (1000000,)).fetchall()\nif not found:\n    print(\"нет\")\nfor row in found:\n    print(f\"{row['name']} ({row['region']}): {row['population']}\")", "method": "Фабрика строк sqlite3.Row позволяет обращаться к столбцу и по индексу, и по имени: row['name']. Это делает код понятнее и устойчивее к изменению порядка столбцов в SELECT. Число из ввода приводим к int, чтобы сравнение и сортировка были числовыми.", "tests": [{"input": "3\nКазань 1300000 Татарстан\nСочи 450000 Краснодарский\nПермь 1030000 Пермский", "expected": "Казань (Татарстан): 1300000\nПермь (Пермский): 1030000"}, {"input": "1\nТверь 400000 Тверской", "expected": "нет"}, {"input": "2\nНовосибирск 1600000 Новосибирский\nОмск 1100000 Омский", "expected": "Новосибирск (Новосибирский): 1600000\nОмск (Омский): 1100000"}]},
      {"q": "Транзакции. Таблица счетов acc(id INTEGER PRIMARY KEY, balance INTEGER CHECK (balance >= 0)). Первая строка — начальные балансы счетов 1, 2, 3, … через пробел. Далее до строки END идут переводы «откуда куда сумма». Каждый перевод выполняйте в блоке «with conn:» — сначала зачисление получателю, потом списание у отправителя. Если списание нарушает CHECK (sqlite3.IntegrityError), перевод должен откатиться целиком. В конце выведите число успешных и неуспешных переводов через пробел, затем балансы всех счетов через пробел по id.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE acc (id INTEGER PRIMARY KEY, balance INTEGER CHECK (balance >= 0))\")\nbalances = [int(x) for x in input().split()]\nconn.executemany(\"INSERT INTO acc VALUES (?, ?)\", list(enumerate(balances, start=1)))\nconn.commit()\nok = fail = 0\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    src, dst, amount = map(int, line.split())\n    try:\n        with conn:\n            conn.execute(\"UPDATE acc SET balance = balance + ? WHERE id = ?\", (amount, dst))\n            conn.execute(\"UPDATE acc SET balance = balance - ? WHERE id = ?\", (amount, src))\n        ok += 1\n    except sqlite3.IntegrityError:\n        fail += 1\nprint(ok, fail)\nprint(\" \".join(str(b) for (b,) in conn.execute(\"SELECT balance FROM acc ORDER BY id\")))", "method": "Соединение как контекстный менеджер: при нормальном выходе из блока with выполняется commit(), при исключении — rollback(), а исключение летит дальше, где мы его ловим. Поэтому уже выполненное зачисление получателю отменяется, если списание у отправителя нарушило CHECK, — деньги не появляются из ниоткуда.", "tests": [{"input": "100 50 0\n1 2 70\n1 3 70\n2 3 120\nEND", "expected": "2 1\n30 0 120"}, {"input": "10\nEND", "expected": "0 0\n10"}, {"input": "5 5\n1 2 5\n2 1 11\n2 1 10\n1 2 0\nEND", "expected": "3 1\n10 0"}]},
      {"q": "Rollback. Создайте таблицу marks(student TEXT, mark INTEGER). Ввод состоит из пакетов: каждая строка — пакет оценок в виде «имя:оценка» через пробел. Пакет нужно сохранить целиком, если все оценки в нём от 1 до 5, иначе — полностью отменить вызовом conn.rollback() (вставляйте записи по одной и проверяйте каждую перед вставкой; при первой неверной оценке откатите уже вставленные записи пакета). После каждого пакета выведите «OK» или «ROLLBACK», а в конце — общее число сохранённых оценок и их среднее с двумя знаками после запятой (или «0 -», если оценок нет). Ввод заканчивается строкой END.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE marks (student TEXT, mark INTEGER)\")\nconn.commit()\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    good = True\n    for item in line.split():\n        name, mark = item.split(\":\")\n        mark = int(mark)\n        if not 1 <= mark <= 5:\n            good = False\n            break\n        conn.execute(\"INSERT INTO marks VALUES (?, ?)\", (name, mark))\n    if good:\n        conn.commit()\n        print(\"OK\")\n    else:\n        conn.rollback()\n        print(\"ROLLBACK\")\ncnt, avg = conn.execute(\"SELECT COUNT(*), AVG(mark) FROM marks\").fetchone()\nprint(f\"{cnt} {avg:.2f}\" if cnt else \"0 -\")", "method": "Модуль sqlite3 сам открывает транзакцию перед первым INSERT. commit() фиксирует пакет, rollback() отменяет все вставки с начала транзакции — то есть ровно записи текущего пакета, ведь предыдущий уже зафиксирован. AVG вычисляется в SQL; при пустой таблице COUNT(*) равен 0, а AVG — None.", "tests": [{"input": "анна:5 борис:4\nвера:3 глеб:7 дина:5\nеля:2\nEND", "expected": "OK\nROLLBACK\nOK\n3 3.67"}, {"input": "а:0\nEND", "expected": "ROLLBACK\n0 -"}, {"input": "x:5 y:5 z:4\nq:1\nw:6 e:5\nEND", "expected": "OK\nOK\nROLLBACK\n4 3.75"}]},
      {"q": "Индексы и EXPLAIN QUERY PLAN. Создайте таблицу users(id INTEGER PRIMARY KEY, email TEXT, city TEXT, age INTEGER) и индекс idx_users_email по столбцу email. На вход подаются строки с именами столбцов (до END). Для каждого столбца выполните EXPLAIN QUERY PLAN для запроса «SELECT * FROM users WHERE <столбец> = ?» и выведите «столбец: index», если в описании плана (последний элемент первой строки результата) встречается слово INDEX, иначе «столбец: scan». В конце выведите имена индексов таблицы из PRAGMA index_list(users) (второй элемент строки) через пробел в алфавитном порядке.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, city TEXT, age INTEGER)\")\nconn.execute(\"CREATE INDEX idx_users_email ON users(email)\")\nwhile True:\n    col = input()\n    if col == \"END\":\n        break\n    plan = conn.execute(f\"EXPLAIN QUERY PLAN SELECT * FROM users WHERE {col} = ?\", (1,)).fetchall()\n    detail = plan[0][-1]\n    print(f\"{col}: {'index' if 'INDEX' in detail or 'PRIMARY KEY' in detail else 'scan'}\")\nnames = sorted(row[1] for row in conn.execute(\"PRAGMA index_list(users)\"))\nprint(\" \".join(names))", "method": "Поиск по email использует индекс (SEARCH ... USING INDEX), по city и age индексов нет — SQLite перебирает таблицу (SCAN). Поиск по id идёт по первичному ключу — в описании будет «INTEGER PRIMARY KEY», это тоже индексный поиск, поэтому проверяем оба варианта. Имя столбца подставлено в текст запроса f-строкой только потому, что через параметры передаются лишь значения, а не имена; в реальном коде такое имя нужно сверять со списком допустимых.", "tests": [{"input": "email\ncity\nEND", "expected": "email: index\ncity: scan\nidx_users_email"}, {"input": "age\nid\nEND", "expected": "age: scan\nid: index\nidx_users_email"}, {"input": "city\nemail\nage\nEND", "expected": "city: scan\nemail: index\nage: scan\nidx_users_email"}]},
      {"q": "UPSERT. Посчитайте частоту слов с помощью SQLite. Создайте таблицу freq(word TEXT PRIMARY KEY, cnt INTEGER). Прочитайте одну строку текста, приведите слова к нижнему регистру и для каждого выполните INSERT ... ON CONFLICT(word) DO UPDATE SET cnt = cnt + 1. Выведите три самых частых слова в формате «слово cnt» (при равенстве — по алфавиту), а затем общее число разных слов.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE freq (word TEXT PRIMARY KEY, cnt INTEGER)\")\nsql = \"INSERT INTO freq VALUES (?, 1) ON CONFLICT(word) DO UPDATE SET cnt = cnt + 1\"\nconn.executemany(sql, [(w,) for w in input().lower().split()])\nfor word, cnt in conn.execute(\"SELECT word, cnt FROM freq ORDER BY cnt DESC, word LIMIT 3\"):\n    print(word, cnt)\nprint(conn.execute(\"SELECT COUNT(*) FROM freq\").fetchone()[0])", "method": "ON CONFLICT(word) срабатывает, когда вставка нарушает первичный ключ: вместо ошибки выполняется DO UPDATE и счётчик увеличивается. executemany прогоняет команду для каждого слова. Сортировка ORDER BY cnt DESC, word с LIMIT 3 даёт тройку лидеров с однозначным порядком.", "tests": [{"input": "the cat and the dog and THE bird", "expected": "the 3\nand 2\nbird 1\n5"}, {"input": "Один", "expected": "один 1\n1"}, {"input": "a b c d e a b c a b a", "expected": "a 4\nb 3\nc 2\n5"}]},
      {"q": "Резервная копия. Создайте базу src в памяти с таблицей notes(id INTEGER PRIMARY KEY, text TEXT) и добавьте в неё все строки ввода до строки END как заметки, зафиксируйте. Сделайте резервную копию в другую базу в памяти методом src.backup(dst). После этого удалите в src все заметки, длина текста которых меньше 5 символов, и зафиксируйте. Выведите число заметок в src и в dst через пробел, а затем первую строку из src.iterdump().", "lang": "python", "starter": "", "solution": "import sqlite3\n\nsrc = sqlite3.connect(\":memory:\")\nsrc.execute(\"CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)\")\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    src.execute(\"INSERT INTO notes(text) VALUES (?)\", (line,))\nsrc.commit()\ndst = sqlite3.connect(\":memory:\")\nsrc.backup(dst)\nsrc.execute(\"DELETE FROM notes WHERE length(text) < 5\")\nsrc.commit()\na = src.execute(\"SELECT COUNT(*) FROM notes\").fetchone()[0]\nb = dst.execute(\"SELECT COUNT(*) FROM notes\").fetchone()[0]\nprint(a, b)\nprint(next(iter(src.iterdump())))", "method": "backup() копирует всю базу постранично в другое соединение — так безопасно копируют даже работающую базу. Копия независима: последующие изменения src её не затрагивают. iterdump() выдаёт SQL-скрипт для восстановления базы; первой строкой всегда идёт BEGIN TRANSACTION;.", "tests": [{"input": "купить хлеб\nок\nпозвонить маме\nEND", "expected": "2 3\nBEGIN TRANSACTION;"}, {"input": "a\nb\nEND", "expected": "0 2\nBEGIN TRANSACTION;"}, {"input": "длинная заметка\nEND", "expected": "1 1\nBEGIN TRANSACTION;"}]}
    ],
    quiz: [
      {"q": "Что произойдёт при вызове sqlite3.connect(\"shop.db\"), если файла shop.db нет?", "o": ["Будет выброшено исключение FileNotFoundError", "Файл базы будет создан", "Будет открыта база в памяти", "Нужно сначала выполнить CREATE DATABASE"], "a": 1, "e": "SQLite создаёт файл базы при подключении к несуществующему пути. Команды CREATE DATABASE в SQLite нет."},
      {"q": "Как правильно передать значение в запрос?", "o": ["f\"SELECT * FROM users WHERE name = '{name}'\"", "\"SELECT * FROM users WHERE name = ?\" и кортеж (name,)", "\"SELECT * FROM users WHERE name = \" + name", "\"SELECT * FROM users WHERE name = %s\" % name"], "a": 1, "e": "Параметры «?» защищают от SQL-инъекций и проблем с кавычками; кортеж из одного элемента пишется с запятой."},
      {"q": "Что вернёт cur.fetchone(), если строк в результате больше нет?", "o": ["Пустой кортеж ()", "Пустой список []", "None", "Исключение StopIteration"], "a": 2, "e": "fetchone() возвращает следующую строку или None, когда строки закончились."},
      {"q": "Чем executemany отличается от execute?", "o": ["Выполняет одну команду для каждого набора параметров из последовательности", "Выполняет несколько разных SQL-команд, разделённых «;»", "Работает только с SELECT", "Возвращает сразу все строки результата"], "a": 0, "e": "Несколько разных команд выполняет executescript, а executemany повторяет одну команду с разными параметрами."},
      {"q": "Программа вставила строки, но после перезапуска их нет. Наиболее вероятная причина?", "o": ["Не был вызван conn.commit()", "Не был вызван cursor.close()", "SQLite не сохраняет данные между запусками", "Строки были вставлены через executemany"], "a": 0, "e": "Модуль sqlite3 открывает транзакцию перед INSERT; без commit() изменения теряются при закрытии соединения."},
      {"q": "Что делает конструкция with conn: ... для соединения sqlite3?", "o": ["Закрывает соединение по выходу из блока", "Фиксирует транзакцию при успехе и откатывает при исключении; соединение остаётся открытым", "Создаёт новую базу в памяти", "Блокирует базу для других процессов навсегда"], "a": 1, "e": "Для закрытия используют conn.close() или contextlib.closing."},
      {"q": "Какое исключение будет при нарушении ограничения UNIQUE?", "o": ["sqlite3.OperationalError", "ValueError", "sqlite3.IntegrityError", "KeyError"], "a": 2, "e": "Нарушения UNIQUE, NOT NULL, CHECK и внешних ключей — IntegrityError; синтаксические ошибки и отсутствующие таблицы — OperationalError."},
      {"q": "Как узнать id только что вставленной строки?", "o": ["cur.rowcount", "cur.description", "conn.total_changes", "cur.lastrowid"], "a": 3, "e": "lastrowid — rowid последней вставленной строки; rowcount — число затронутых строк."},
      {"q": "Что означает строка плана «SEARCH users USING INDEX idx_users_email (email=?)»?", "o": ["Таблица перебирается целиком", "Для поиска используется индекс по email", "Индекс будет создан автоматически", "Запрос содержит ошибку"], "a": 1, "e": "SEARCH ... USING INDEX — поиск по индексу; SCAN — полный перебор таблицы."},
      {"q": "Как безопасно сделать копию базы SQLite, с которой сейчас работает приложение?", "o": ["Скопировать файл командой cp в любой момент", "Выполнить DROP DATABASE и создать заново", "Использовать метод conn.backup(другое_соединение)", "Вызвать conn.commit() дважды"], "a": 2, "e": "Онлайн-API backup копирует согласованное состояние базы; простое копирование файла во время записи может дать повреждённую копию."}
    ]
  },
  {
    id: "databases-90-1",
    body: `До сих пор мы писали SQL вручную и получали из базы кортежи. В реальных приложениях данные — это объекты: пользователь, заказ, статья. ORM (Object-Relational Mapping, объектно-реляционное отображение) связывает таблицы базы с классами языка программирования. В этом уроке разберём идею ORM и самую популярную ORM-библиотеку Python — SQLAlchemy (версии 2.x): её уровни Core и ORM, объекты Engine, Connection и Session, описание моделей и связей «один к одному» и «один ко многим».

> SQLAlchemy — сторонний пакет (pip install sqlalchemy). Примеры с ней в теории можно запускать у себя на компьютере. Автопроверяемые задачи урока используют только стандартную библиотеку (sqlite3), но моделируют те же механизмы, которые ORM выполняет «под капотом».

## ORM Concepts
ORM решает проблему «несоответствия моделей» (object-relational impedance mismatch): в базе — таблицы, строки и внешние ключи, в коде — классы, объекты и ссылки между ними. ORM берёт на себя преобразование:

- **класс ↔ таблица**: класс \`User\` описывает таблицу \`users\`;
- **атрибут ↔ столбец**: \`user.name\` — столбец \`name\`;
- **объект ↔ строка**: каждый экземпляр соответствует одной строке;
- **ссылка ↔ внешний ключ**: \`post.author\` вместо \`posts.author_id\`.

Без ORM мы вручную превращаем кортежи в объекты:

\`\`\`python
import sqlite3
from dataclasses import dataclass

@dataclass
class User:
    id: int
    name: str

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)")
conn.execute("INSERT INTO users(name) VALUES ('Анна')")
users = [User(*row) for row in conn.execute("SELECT id, name FROM users")]
print(users)   # [User(id=1, name='Анна')]
\`\`\`

ORM делает это автоматически и добавляет многое другое: генерацию SQL, отслеживание изменённых объектов (unit of work), кэш загруженных объектов (identity map), загрузку связанных объектов, транзакции.

Плюсы ORM:
- меньше однотипного кода, работа с привычными объектами;
- защита от SQL-инъекций (параметры подставляются автоматически);
- переносимость между СУБД (SQLite в тестах, PostgreSQL в продакшене);
- интеграция с миграциями, валидацией, фреймворками.

Минусы:
- скрытый SQL: легко написать код, который делает сотни запросов (проблема N+1, разберём в следующем уроке);
- сложные отчёты и аналитику проще и быстрее написать на чистом SQL;
- ещё один слой абстракции, который нужно изучить.

Шаблоны, на которых построены ORM: **Active Record** (объект сам умеет себя сохранять: \`user.save()\` — Django ORM, Peewee) и **Data Mapper** (отдельный объект-«сессия» сохраняет объекты: \`session.add(user)\` — SQLAlchemy).

## SQLAlchemy
SQLAlchemy — библиотека из двух уровней:
- **Core** — построитель SQL-выражений и слой работы с соединениями. Вы пишете запросы в виде Python-выражений, но мыслите таблицами и строками;
- **ORM** — построен поверх Core; вы работаете с классами и объектами.

Обе части используют общий фундамент — **Engine** (пул соединений и диалект конкретной СУБД). Адрес базы задаётся URL: \`sqlite:///shop.db\`, \`sqlite+pysqlite:///:memory:\`, \`postgresql+psycopg://user:pass@host/db\`.

## Engine
\`Engine\` — точка входа: знает, к какой базе подключаться, через какой драйвер, и держит пул соединений. Обычно создаётся один раз на всё приложение.

\`\`\`python
from sqlalchemy import create_engine

engine = create_engine("sqlite+pysqlite:///:memory:", echo=True)
# echo=True печатает весь сгенерированный SQL — очень полезно при изучении
\`\`\`

Сам \`create_engine\` к базе не подключается — соединение открывается при первой необходимости.

## Connection
\`Connection\` — одно соединение с базой, полученное у Engine. Через него выполняют запросы Core или текстовый SQL. В SQLAlchemy 2.x изменения нужно фиксировать явно.

\`\`\`python
from sqlalchemy import text

with engine.connect() as conn:                       # соединение берётся из пула
    conn.execute(text("CREATE TABLE t (x INTEGER)"))
    conn.execute(text("INSERT INTO t VALUES (:x)"), [{"x": 1}, {"x": 2}])
    conn.commit()                                    # без commit изменения откатятся
    result = conn.execute(text("SELECT x FROM t ORDER BY x"))
    print(result.all())                              # [(1,), (2,)]

with engine.begin() as conn:                         # транзакция: commit при успехе, rollback при ошибке
    conn.execute(text("DELETE FROM t WHERE x = :x"), {"x": 1})
\`\`\`

\`text()\` позволяет выполнять обычный SQL с именованными параметрами \`:имя\`. При выходе из \`with\` соединение возвращается в пул.

## SQLAlchemy Core
В Core таблицы описываются объектами \`Table\` внутри \`MetaData\`, а запросы строятся функциями \`select\`, \`insert\`, \`update\`, \`delete\`:

\`\`\`python
from sqlalchemy import MetaData, Table, Column, Integer, String, select, insert

metadata = MetaData()
users = Table(
    "users", metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(50), nullable=False),
    Column("age", Integer),
)
metadata.create_all(engine)          # CREATE TABLE users (...)

with engine.begin() as conn:
    conn.execute(insert(users), [{"name": "Анна", "age": 25}, {"name": "Борис", "age": 17}])
    stmt = select(users.c.name).where(users.c.age >= 18).order_by(users.c.name)
    print(stmt)                      # SELECT users.name FROM users WHERE users.age >= :age_1 ORDER BY users.name
    print(conn.execute(stmt).scalars().all())   # ['Анна']
\`\`\`

Выражение \`users.c.age >= 18\` — не булево значение, а объект-условие, из которого SQLAlchemy строит SQL с параметром. Core хорош, когда нужен контроль над SQL без ручной склейки строк: отчёты, массовые операции, миграции данных.

## SQLAlchemy ORM
На уровне ORM вместо \`Table\` описываются классы-модели, а вместо Connection используется Session. Ниже — все части по очереди.

## Declarative Base
Модели наследуются от общего базового класса. В SQLAlchemy 2.x он создаётся наследованием от \`DeclarativeBase\`:

\`\`\`python
from sqlalchemy.orm import DeclarativeBase

class Base(DeclarativeBase):
    pass
\`\`\`

\`Base\` хранит реестр всех моделей и общий объект \`Base.metadata\`. Команда \`Base.metadata.create_all(engine)\` создаёт таблицы всех моделей (в реальных проектах вместо неё используют миграции).

## Models
Модель — класс, унаследованный от \`Base\`, с атрибутом \`__tablename__\` и описанием столбцов:

\`\`\`python
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50))
    email: Mapped[str] = mapped_column(unique=True)
    age: Mapped[int | None]                     # необязательный столбец (NULL разрешён)

    def __repr__(self):
        return f"User(id={self.id}, name={self.name!r})"
\`\`\`

Объект модели создаётся как обычный объект Python: \`User(name="Анна", email="a@x.ru")\`. Пока его не добавили в сессию, база о нём ничего не знает, а \`id\` равен \`None\`.

## Columns
\`mapped_column()\` задаёт свойства столбца. Тип выводится из аннотации \`Mapped[...]\` (\`int\` → INTEGER, \`str\` → VARCHAR, \`datetime\` → DATETIME, \`bool\` → BOOLEAN), а \`Mapped[X | None]\` означает \`nullable=True\`. Основные параметры:

- \`primary_key=True\` — первичный ключ;
- \`nullable=False/True\` — разрешён ли NULL;
- \`unique=True\` — уникальность;
- \`index=True\` — создать индекс;
- \`default=...\` — значение по умолчанию на стороне Python, \`server_default=...\` — на стороне базы;
- \`ForeignKey("users.id")\` — внешний ключ;
- явный тип: \`String(100)\`, \`Numeric(10, 2)\`, \`Text\`, \`DateTime\`.

\`\`\`python
from datetime import datetime
from sqlalchemy import ForeignKey, func

class Post(Base):
    __tablename__ = "posts"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200), index=True)
    views: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
\`\`\`

## Session
\`Session\` — рабочее пространство ORM. Она:
- хранит добавленные и загруженные объекты (**identity map**: один и тот же \`id\` — один и тот же объект Python);
- отслеживает изменения объектов и при \`flush\`/\`commit\` превращает их в \`INSERT\`/\`UPDATE\`/\`DELETE\` (**unit of work**);
- управляет транзакцией.

\`\`\`python
from sqlalchemy.orm import Session

Base.metadata.create_all(engine)

with Session(engine) as session:
    anna = User(name="Анна", email="anna@x.ru")
    session.add(anna)                      # объект в состоянии pending
    session.commit()                       # INSERT ... ; COMMIT
    print(anna.id)                         # 1 — id присвоен базой

    user = session.get(User, 1)            # поиск по первичному ключу
    print(user is anna)                    # True — identity map
    user.name = "Анна П."                  # изменение отслеживается
    session.commit()                       # UPDATE users SET name=? WHERE id=?

    users = session.scalars(select(User).where(User.name.like("А%"))).all()
    session.delete(user)
    session.commit()                       # DELETE
\`\`\`

Для веб-приложений обычно создают фабрику сессий \`SessionLocal = sessionmaker(engine)\` и открывают отдельную сессию на каждый запрос. Если внутри \`with session.begin():\` возникает исключение, транзакция откатывается.

Состояния объекта: **transient** (создан, но не в сессии), **pending** (добавлен, ещё не записан), **persistent** (есть в базе и в сессии), **detached** (сессия закрыта).

## Relationships
Внешний ключ — это связь на уровне базы. \`relationship()\` — связь на уровне объектов: позволяет писать \`user.posts\` и \`post.author\` вместо ручных запросов. \`back_populates\` связывает две стороны, чтобы изменения одной сразу отражались на другой.

## One-to-Many
«Один ко многим»: у пользователя много постов, у поста один автор. Внешний ключ ставится на стороне «многих» (\`posts.author_id\`).

\`\`\`python
from sqlalchemy.orm import relationship

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    posts: Mapped[list["Post"]] = relationship(back_populates="author", cascade="all, delete-orphan")

class Post(Base):
    __tablename__ = "posts"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str]
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    author: Mapped["User"] = relationship(back_populates="posts")

with Session(engine) as session:
    u = User(name="Анна", posts=[Post(title="Первый"), Post(title="Второй")])
    session.add(u)                       # посты добавятся каскадом
    session.commit()
    print([p.title for p in u.posts])    # ['Первый', 'Второй']
    print(u.posts[0].author.name)        # Анна
\`\`\`

\`cascade="all, delete-orphan"\` означает: операции с пользователем (добавление, удаление) распространяются на его посты, а пост, убранный из списка \`user.posts\`, удаляется из базы. На уровне базы похожий эффект даёт \`ForeignKey("users.id", ondelete="CASCADE")\`.

## One-to-One
«Один к одному»: у пользователя один профиль. Технически это «один ко многим», в котором внешний ключ сделан уникальным, а со стороны «одного» указано, что связь — не список (в 2.x это выводится из аннотации \`Mapped["Profile"]\` вместо \`Mapped[list[...]]\`, раньше писали \`uselist=False\`).

\`\`\`python
class Profile(Base):
    __tablename__ = "profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    bio: Mapped[str]
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True)
    user: Mapped["User"] = relationship(back_populates="profile")

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    profile: Mapped["Profile"] = relationship(back_populates="user")

u = User(name="Анна", profile=Profile(bio="Люблю SQL"))
print(u.profile.user is u)    # True — back_populates связал стороны
\`\`\`

Ограничение \`UNIQUE\` на \`user_id\` гарантирует на уровне базы, что второй профиль для того же пользователя создать нельзя: попытка закончится \`IntegrityError\`.

## Как это выглядит в SQL
Полезно понимать, какой SQL генерирует ORM. Для моделей выше \`create_all\` выполнит примерно:

\`\`\`sql
CREATE TABLE users (id INTEGER NOT NULL, name VARCHAR NOT NULL, PRIMARY KEY (id));
CREATE TABLE profiles (
    id INTEGER NOT NULL, bio VARCHAR NOT NULL, user_id INTEGER NOT NULL,
    PRIMARY KEY (id), UNIQUE (user_id), FOREIGN KEY(user_id) REFERENCES users (id)
);
\`\`\`

А \`session.add(u); session.commit()\` — \`BEGIN\`, \`INSERT INTO users ...\`, \`INSERT INTO profiles ...\` (с полученным \`users.id\`), \`COMMIT\`. Включайте \`echo=True\`, чтобы видеть это своими глазами.

## Типичные ошибки
- Забыть \`session.commit()\` — изменения пропадут при закрытии сессии.
- Использовать одну сессию на всё приложение или на несколько потоков — правильно: короткая сессия на одну единицу работы.
- Обращаться к ленивым связям после закрытия сессии — \`DetachedInstanceError\`.
- Ставить внешний ключ не на ту сторону связи «один ко многим» (он всегда на стороне «многих»).
- Путать \`Base.metadata.create_all\` с миграциями: \`create_all\` не изменяет уже существующие таблицы.

## Итоги
- ORM отображает классы на таблицы, объекты на строки, ссылки на внешние ключи.
- SQLAlchemy состоит из Core (SQL-выражения, Connection) и ORM (модели, Session) поверх общего Engine.
- Модели наследуются от \`DeclarativeBase\`, столбцы описываются \`Mapped[...]\` и \`mapped_column()\`.
- Session реализует identity map и unit of work и управляет транзакцией.
- \`relationship()\` с \`back_populates\` описывает связи; «один ко многим» — FK на стороне «многих», «один к одному» — уникальный FK.
`,
    tasks: [
      {"q": "Отображение строк на объекты (суть ORM). Опишите dataclass Book с полями id: int, title: str, year: int. В первой строке ввода — число n, далее n строк «название;год». Сохраните книги в таблицу books(id INTEGER PRIMARY KEY, title TEXT, year INTEGER) в памяти. В последней строке — год Y. Выберите книги с year >= Y по возрастанию года (при равенстве — по id), превратите каждую строку в объект Book и выведите объекты через print (стандартный repr dataclass). Если книг нет, выведите «[]».", "lang": "python", "starter": "", "solution": "import sqlite3\nfrom dataclasses import dataclass\n\n@dataclass\nclass Book:\n    id: int\n    title: str\n    year: int\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, year INTEGER)\")\nn = int(input())\nfor _ in range(n):\n    title, year = input().split(\";\")\n    conn.execute(\"INSERT INTO books(title, year) VALUES (?, ?)\", (title, int(year)))\ny = int(input())\nrows = conn.execute(\"SELECT id, title, year FROM books WHERE year >= ? ORDER BY year, id\", (y,))\nbooks = [Book(*row) for row in rows]\nif not books:\n    print(\"[]\")\nfor b in books:\n    print(b)", "method": "Это то, что ORM делает за нас при каждом запросе: строка-кортеж (id, title, year) превращается в объект класса-модели. Порядок столбцов в SELECT совпадает с порядком полей dataclass, поэтому работает распаковка Book(*row). Repr dataclass выглядит как Book(id=1, title='...', year=...).", "tests": [{"input": "3\nМастер и Маргарита;1967\nДюна;1965\nSQL для чайников;2020\n1966", "expected": "Book(id=1, title='Мастер и Маргарита', year=1967)\nBook(id=3, title='SQL для чайников', year=2020)"}, {"input": "1\nА;2000\n2001", "expected": "[]"}, {"input": "4\nX;2010\nY;2005\nZ;2010\nW;1999\n2005", "expected": "Book(id=2, title='Y', year=2005)\nBook(id=1, title='X', year=2010)\nBook(id=3, title='Z', year=2010)"}]},
      {"q": "Модель → таблица. Как и Base.metadata.create_all, сгенерируйте CREATE TABLE по описанию модели. Первая строка — имя таблицы. Далее до END — описания столбцов: «имя тип [флаги]», где тип — int или str (в SQL: INTEGER или TEXT), а флаги могут быть pk (PRIMARY KEY), required (NOT NULL), unique (UNIQUE) в любом порядке. Выведите сгенерированную команду в формате «CREATE TABLE имя (столбец ТИП [PRIMARY KEY] [NOT NULL] [UNIQUE], ...)» — модификаторы именно в этом порядке. Затем выполните её в SQLite и для каждого столбца из PRAGMA table_info выведите «имя ТИП notnull pk» (значения 0/1 из PRAGMA).", "lang": "python", "starter": "", "solution": "import sqlite3\n\nTYPES = {\"int\": \"INTEGER\", \"str\": \"TEXT\"}\ntable = input()\ncols = []\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    name, typ, *flags = line.split()\n    parts = [name, TYPES[typ]]\n    if \"pk\" in flags:\n        parts.append(\"PRIMARY KEY\")\n    if \"required\" in flags:\n        parts.append(\"NOT NULL\")\n    if \"unique\" in flags:\n        parts.append(\"UNIQUE\")\n    cols.append(\" \".join(parts))\nddl = f\"CREATE TABLE {table} ({', '.join(cols)})\"\nprint(ddl)\nconn = sqlite3.connect(\":memory:\")\nconn.execute(ddl)\nfor cid, name, typ, notnull, default, pk in conn.execute(f\"PRAGMA table_info({table})\"):\n    print(name, typ, notnull, 1 if pk else 0)", "method": "ORM по описанию столбцов модели (тип Python, primary_key, nullable, unique) генерирует DDL. Мы делаем то же: переводим тип Python в тип SQL и добавляем модификаторы в фиксированном порядке. PRAGMA table_info возвращает строки (cid, name, type, notnull, dflt_value, pk) — по ним можно проверить, что таблица создана как задумано.", "tests": [{"input": "users\nid int pk\nemail str unique required\nage int\nEND", "expected": "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, age INTEGER)\nid INTEGER 0 1\nemail TEXT 1 0\nage INTEGER 0 0"}, {"input": "tags\nname str\nEND", "expected": "CREATE TABLE tags (name TEXT)\nname TEXT 0 0"}, {"input": "posts\nid int pk\ntitle str required\nslug str required unique\nauthor_id int required\nEND", "expected": "CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, author_id INTEGER NOT NULL)\nid INTEGER 0 1\ntitle TEXT 1 0\nslug TEXT 1 0\nauthor_id INTEGER 1 0"}]},
      {"q": "Столбцы с проверкой типов. Реализуйте дескриптор Column(тип, nullable=True), который при присваивании атрибуту модели проверяет значение: None допустим только при nullable=True (иначе ValueError с текстом «имя: NULL запрещён»), а значение не того типа вызывает TypeError с текстом «имя: ожидается int» (или str). Имя атрибута дескриптор узнаёт в __set_name__. Модель: class User с атрибутами name = Column(str, nullable=False) и age = Column(int). Читайте строки «name age» до END; слово null означает None, возраст из цифр приводится к int, иначе остаётся строкой. Для каждой строки создайте User, присвоив name и затем age, и выведите «ok имя возраст» или текст ошибки.", "lang": "python", "starter": "", "solution": "class Column:\n    def __init__(self, typ, nullable=True):\n        self.typ = typ\n        self.nullable = nullable\n\n    def __set_name__(self, owner, name):\n        self.name = name\n\n    def __get__(self, obj, owner=None):\n        if obj is None:\n            return self\n        return obj.__dict__.get(self.name)\n\n    def __set__(self, obj, value):\n        if value is None:\n            if not self.nullable:\n                raise ValueError(f\"{self.name}: NULL запрещён\")\n        elif not isinstance(value, self.typ):\n            raise TypeError(f\"{self.name}: ожидается {self.typ.__name__}\")\n        obj.__dict__[self.name] = value\n\n\nclass User:\n    name = Column(str, nullable=False)\n    age = Column(int)\n\n\ndef parse(s):\n    if s == \"null\":\n        return None\n    return int(s) if s.isdigit() else s\n\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    raw_name, raw_age = line.split()\n    try:\n        u = User()\n        u.name = None if raw_name == \"null\" else raw_name\n        u.age = parse(raw_age)\n        print(\"ok\", u.name, u.age)\n    except (TypeError, ValueError) as e:\n        print(e)", "method": "Атрибуты моделей ORM (Column, mapped_column) — это дескрипторы: они перехватывают чтение и запись атрибута объекта. __set_name__ вызывается при создании класса и сообщает дескриптору имя атрибута. В __set__ проверяем nullable и тип, а значение храним в __dict__ объекта. Так ORM узнаёт и об изменениях объекта, чтобы потом сделать UPDATE.", "tests": [{"input": "Анна 25\nnull 30\nБорис abc\nВера null\nEND", "expected": "ok Анна 25\nname: NULL запрещён\nage: ожидается int\nok Вера None"}, {"input": "Глеб 7\nEND", "expected": "ok Глеб 7"}, {"input": "null null\nДина 0\nЕва x1\nEND", "expected": "name: NULL запрещён\nok Дина 0\nage: ожидается int"}]},
      {"q": "Сессия и unit of work. Реализуйте класс Session над соединением sqlite3 с таблицей users(id INTEGER PRIMARY KEY, name TEXT): add(obj) — запоминает новый объект; commit() — выполняет INSERT для новых объектов (присваивая obj.id из lastrowid), UPDATE для изменённых загруженных объектов (сравните текущее имя со снимком, сделанным при последнем сохранении), затем conn.commit(). Команды до END: «add имя» — создать объект User и добавить в сессию; «rename старое новое» — изменить имя объекта, уже добавленного в сессию (поиск по текущему имени среди всех объектов сессии); «commit» — вывести «commit: I insert, U update» и сохранить. В конце выведите строки таблицы «id name» по id.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nclass User:\n    def __init__(self, name):\n        self.id = None\n        self.name = name\n\nclass Session:\n    def __init__(self, conn):\n        self.conn = conn\n        self.new = []\n        self.snapshots = {}      # объект -> имя при последнем сохранении\n        self.objects = []\n\n    def add(self, obj):\n        self.new.append(obj)\n        self.objects.append(obj)\n\n    def commit(self):\n        inserts = updates = 0\n        for obj in self.objects:\n            if obj in self.new:\n                continue\n            if self.snapshots[obj] != obj.name:\n                self.conn.execute(\"UPDATE users SET name = ? WHERE id = ?\", (obj.name, obj.id))\n                updates += 1\n        for obj in self.new:\n            cur = self.conn.execute(\"INSERT INTO users(name) VALUES (?)\", (obj.name,))\n            obj.id = cur.lastrowid\n            inserts += 1\n        self.conn.commit()\n        for obj in self.objects:\n            self.snapshots[obj] = obj.name\n        self.new = []\n        return inserts, updates\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\")\nsession = Session(conn)\nwhile True:\n    parts = input().split()\n    if parts[0] == \"END\":\n        break\n    if parts[0] == \"add\":\n        session.add(User(parts[1]))\n    elif parts[0] == \"rename\":\n        for obj in session.objects:\n            if obj.name == parts[1]:\n                obj.name = parts[2]\n                break\n    elif parts[0] == \"commit\":\n        i, u = session.commit()\n        print(f\"commit: {i} insert, {u} update\")\nfor row in conn.execute(\"SELECT id, name FROM users ORDER BY id\"):\n    print(*row)", "method": "Так работает Session в SQLAlchemy: новые объекты (pending) при commit превращаются в INSERT и получают id от базы, а у загруженных (persistent) объектов сессия сравнивает текущее состояние со снимком и генерирует UPDATE только для изменившихся. Объект, переименованный до первого commit, просто вставляется с новым именем — отдельный UPDATE не нужен.", "tests": [{"input": "add Анна\nadd Борис\ncommit\nrename Анна Аня\ncommit\nEND", "expected": "commit: 2 insert, 0 update\ncommit: 0 insert, 1 update\n1 Аня\n2 Борис"}, {"input": "add Вера\nrename Вера Верочка\ncommit\ncommit\nEND", "expected": "commit: 1 insert, 0 update\ncommit: 0 insert, 0 update\n1 Верочка"}, {"input": "add a\ncommit\nadd b\nrename a c\nrename b d\ncommit\nrename c c\ncommit\nEND", "expected": "commit: 1 insert, 0 update\ncommit: 1 insert, 1 update\ncommit: 0 insert, 0 update\n1 c\n2 d"}]},
      {"q": "Identity map. В таблицу users(id INTEGER PRIMARY KEY, name TEXT) загрузите имена из первой строки ввода (через пробел; id назначаются по порядку с 1). Реализуйте класс Session с методом get(id): если объект с таким id уже загружался в этой сессии, вернуть тот же самый объект без запроса к базе; иначе выполнить SELECT, создать объект (или вернуть None, если строки нет) и запомнить его. Вторая строка — id через пробел для вызовов get. Подсчитайте реально выполненные запросы SELECT с помощью conn.set_trace_callback. Выведите имена найденных пользователей через пробел (вместо отсутствующих — «?»), затем число SELECT-запросов, затем «same» если первый и последний вызовы вернули один и тот же объект (оператор is), иначе «different».", "lang": "python", "starter": "", "solution": "import sqlite3\n\nclass User:\n    def __init__(self, id, name):\n        self.id, self.name = id, name\n\nclass Session:\n    def __init__(self, conn):\n        self.conn = conn\n        self.identity = {}\n\n    def get(self, id):\n        if id in self.identity:\n            return self.identity[id]\n        row = self.conn.execute(\"SELECT id, name FROM users WHERE id = ?\", (id,)).fetchone()\n        obj = User(*row) if row else None\n        self.identity[id] = obj\n        return obj\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\")\nconn.executemany(\"INSERT INTO users(name) VALUES (?)\", [(n,) for n in input().split()])\nselects = []\nconn.set_trace_callback(lambda sql: selects.append(sql) if sql.startswith(\"SELECT\") else None)\nsession = Session(conn)\nids = [int(x) for x in input().split()]\nresult = [session.get(i) for i in ids]\nprint(\" \".join(u.name if u else \"?\" for u in result))\nprint(len(selects))\nprint(\"same\" if result[0] is result[-1] else \"different\")", "method": "Identity map гарантирует: в пределах одной сессии одной строке базы соответствует ровно один объект Python. Поэтому session.get(User, 1) в SQLAlchemy второй раз не идёт в базу и возвращает тот же объект. Мы кэшируем и отсутствие строки (None), чтобы не спрашивать базу повторно. set_trace_callback вызывается с текстом каждой выполненной SQL-команды — удобный способ считать запросы.", "tests": [{"input": "Анна Борис Вера\n1 2 1 3 2 1", "expected": "Анна Борис Анна Вера Борис Анна\n3\nsame"}, {"input": "Глеб\n5 5", "expected": "? ?\n1\nsame"}, {"input": "a b c d\n4 1 2 3 4", "expected": "d a b c d\n4\nsame"}]},
      {"q": "Один ко многим. Таблицы authors(id INTEGER PRIMARY KEY, name TEXT UNIQUE) и books(id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER REFERENCES authors(id)). Первая строка — имена авторов через пробел. Далее до END строки «автор;название книги». Загрузите данные, затем ОДНИМ запросом с LEFT JOIN получите всех авторов и их книги и соберите объекты Author с атрибутом books (список названий), как это сделал бы ORM при жадной загрузке. Выведите авторов по алфавиту: «автор (k): книга1, книга2» — книги по алфавиту; для автора без книг — «автор (0): -».", "lang": "python", "starter": "", "solution": "import sqlite3\n\nclass Author:\n    def __init__(self, name):\n        self.name = name\n        self.books = []\n\nconn = sqlite3.connect(\":memory:\")\nconn.executescript('''\nCREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT UNIQUE);\nCREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER REFERENCES authors(id));\n''')\nconn.executemany(\"INSERT INTO authors(name) VALUES (?)\", [(n,) for n in input().split()])\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    author, title = line.split(\";\")\n    conn.execute(\"INSERT INTO books(title, author_id) SELECT ?, id FROM authors WHERE name = ?\", (title, author))\n\nauthors = {}\nsql = \"SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id ORDER BY a.name, b.title\"\nfor name, title in conn.execute(sql):\n    obj = authors.setdefault(name, Author(name))\n    if title is not None:\n        obj.books.append(title)\nfor a in authors.values():\n    print(f\"{a.name} ({len(a.books)}): {', '.join(a.books) if a.books else '-'}\")", "method": "Внешний ключ author_id стоит на стороне «многих» — в таблице books. LEFT JOIN возвращает по строке на каждую пару «автор — книга», а для автора без книг — одну строку с NULL. Группируя строки по автору в словаре, мы собираем граф объектов: так работает joinedload в SQLAlchemy. Словарь сохраняет порядок вставки, а строки уже отсортированы по имени.", "tests": [{"input": "Толстой Пушкин Гоголь\nПушкин;Евгений Онегин\nТолстой;Война и мир\nПушкин;Борис Годунов\nEND", "expected": "Гоголь (0): -\nПушкин (2): Борис Годунов, Евгений Онегин\nТолстой (1): Война и мир"}, {"input": "Иванов\nEND", "expected": "Иванов (0): -"}, {"input": "B A\nA;z\nA;y\nB;x\nEND", "expected": "A (2): y, z\nB (1): x"}]},
      {"q": "Один к одному. Таблицы users(id INTEGER PRIMARY KEY, name TEXT UNIQUE) и profiles(id INTEGER PRIMARY KEY, user_id INTEGER UNIQUE REFERENCES users(id), bio TEXT). Ограничение UNIQUE на user_id делает связь «один к одному». Команды до END: «user имя» — создать пользователя; «profile имя текст...» — создать профиль пользователю (текст может содержать пробелы). Если у пользователя уже есть профиль, вставка нарушит UNIQUE — поймайте sqlite3.IntegrityError и выведите «у имя уже есть профиль». В конце выведите всех пользователей по алфавиту: «имя: текст профиля» или «имя: нет профиля».", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.executescript('''\nCREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT UNIQUE);\nCREATE TABLE profiles (id INTEGER PRIMARY KEY, user_id INTEGER UNIQUE REFERENCES users(id), bio TEXT);\n''')\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    parts = line.split(maxsplit=2)\n    if parts[0] == \"user\":\n        conn.execute(\"INSERT INTO users(name) VALUES (?)\", (parts[1],))\n    else:\n        uid = conn.execute(\"SELECT id FROM users WHERE name = ?\", (parts[1],)).fetchone()[0]\n        try:\n            with conn:\n                conn.execute(\"INSERT INTO profiles(user_id, bio) VALUES (?, ?)\", (uid, parts[2]))\n        except sqlite3.IntegrityError:\n            print(f\"у {parts[1]} уже есть профиль\")\nsql = \"SELECT u.name, p.bio FROM users u LEFT JOIN profiles p ON p.user_id = u.id ORDER BY u.name\"\nfor name, bio in conn.execute(sql):\n    print(f\"{name}: {bio if bio is not None else 'нет профиля'}\")", "method": "Связь «один к одному» на уровне базы — это обычный внешний ключ с ограничением UNIQUE: второй профиль с тем же user_id база отвергнет IntegrityError. В SQLAlchemy такая связь описывается unique=True у ForeignKey и relationship без списка. split(maxsplit=2) оставляет текст профиля целиком с пробелами.", "tests": [{"input": "user Анна\nuser Борис\nprofile Анна Люблю SQL\nprofile Анна Ещё раз\nEND", "expected": "у Анна уже есть профиль\nАнна: Люблю SQL\nБорис: нет профиля"}, {"input": "user Вера\nEND", "expected": "Вера: нет профиля"}, {"input": "user b\nuser a\nprofile b first\nprofile a second one\nprofile b again\nprofile b and again\nEND", "expected": "у b уже есть профиль\nу b уже есть профиль\na: second one\nb: first"}]},
      {"q": "Мини-Core: построитель запросов. Реализуйте класс Col(name), у которого операторы ==, >, < и >= возвращают объект условия с атрибутами sql (например «age > ?») и params (список значений), а условия объединяются оператором & в «(усл1) AND (усл2)» с объединёнными параметрами. Функция select(table, *cols) возвращает объект запроса с методом where(cond) и свойством sql. Входные данные: таблица people(name TEXT, age INTEGER, city TEXT) — первая строка n, затем n строк «имя возраст город»; далее до END строки условий «столбец оператор значение» (значение из цифр — int). Объедините все условия через & и выведите: SQL-текст запроса «SELECT name FROM people WHERE ... ORDER BY name», список параметров (print списка) и имена найденных людей через пробел (или «-»).", "lang": "python", "starter": "", "solution": "import sqlite3\n\nclass Cond:\n    def __init__(self, sql, params):\n        self.sql, self.params = sql, params\n    def __and__(self, other):\n        return Cond(f\"({self.sql}) AND ({other.sql})\", self.params + other.params)\n\nclass Col:\n    def __init__(self, name):\n        self.name = name\n    def _op(self, op, value):\n        return Cond(f\"{self.name} {op} ?\", [value])\n    def __eq__(self, v): return self._op(\"=\", v)\n    def __gt__(self, v): return self._op(\">\", v)\n    def __lt__(self, v): return self._op(\"<\", v)\n    def __ge__(self, v): return self._op(\">=\", v)\n\nclass Select:\n    def __init__(self, table, cols):\n        self.table, self.cols, self.cond = table, cols, None\n    def where(self, cond):\n        self.cond = cond\n        return self\n    @property\n    def sql(self):\n        s = f\"SELECT {', '.join(self.cols)} FROM {self.table}\"\n        if self.cond:\n            s += f\" WHERE {self.cond.sql}\"\n        return s + f\" ORDER BY {self.cols[0]}\"\n\ndef select(table, *cols):\n    return Select(table, list(cols))\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE people (name TEXT, age INTEGER, city TEXT)\")\nn = int(input())\nfor _ in range(n):\n    name, age, city = input().split()\n    conn.execute(\"INSERT INTO people VALUES (?, ?, ?)\", (name, int(age), city))\nops = {\"=\": Col.__eq__, \">\": Col.__gt__, \"<\": Col.__lt__, \">=\": Col.__ge__}\ncond = None\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    col, op, value = line.split()\n    value = int(value) if value.isdigit() else value\n    c = ops[op](Col(col), value)\n    cond = c if cond is None else cond & c\nstmt = select(\"people\", \"name\").where(cond)\nprint(stmt.sql)\nprint(cond.params)\nnames = [r[0] for r in conn.execute(stmt.sql, cond.params)]\nprint(\" \".join(names) if names else \"-\")", "method": "Так устроен SQLAlchemy Core: выражение users.c.age > 18 вызывает перегруженный оператор __gt__, который возвращает не bool, а объект-условие с текстом SQL и параметрами. Условия комбинируются, а значения никогда не вклеиваются в текст — они идут отдельным списком параметров, поэтому инъекции невозможны.", "tests": [{"input": "4\nАнна 25 Москва\nБорис 17 Москва\nВера 30 Казань\nГлеб 41 Москва\nage >= 18\ncity = Москва\nEND", "expected": "SELECT name FROM people WHERE (age >= ?) AND (city = ?) ORDER BY name\n[18, 'Москва']\nАнна Глеб"}, {"input": "1\nДина 20 Сочи\nage > 50\nEND", "expected": "SELECT name FROM people WHERE age > ? ORDER BY name\n[50]\n-"}, {"input": "3\nb 10 X\na 70 Y\nc 35 X\nage > 5\nage < 50\ncity = X\nEND", "expected": "SELECT name FROM people WHERE ((age > ?) AND (age < ?)) AND (city = ?) ORDER BY name\n[5, 50, 'X']\nb c"}]},
      {"q": "Каскадное удаление. Включите проверку внешних ключей (PRAGMA foreign_keys = ON) и создайте таблицы authors(id INTEGER PRIMARY KEY, name TEXT) и posts(id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER REFERENCES authors(id) ON DELETE CASCADE). Первая строка — авторы через пробел, далее до END строки «автор;заголовок», а последняя строка ввода (после END) — имя автора, которого нужно удалить. Выведите число постов до удаления и после через пробел, затем заголовки оставшихся постов по алфавиту через запятую с пробелом (или «-»). Наконец попробуйте вставить пост с author_id = 999 и выведите «FK работает», если возникла sqlite3.IntegrityError.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"PRAGMA foreign_keys = ON\")\nconn.executescript('''\nCREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT,\n                    author_id INTEGER REFERENCES authors(id) ON DELETE CASCADE);\n''')\nconn.executemany(\"INSERT INTO authors(name) VALUES (?)\", [(n,) for n in input().split()])\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    author, title = line.split(\";\")\n    conn.execute(\"INSERT INTO posts(title, author_id) SELECT ?, id FROM authors WHERE name = ?\", (title, author))\nvictim = input()\ncount = lambda: conn.execute(\"SELECT COUNT(*) FROM posts\").fetchone()[0]\nbefore = count()\nconn.execute(\"DELETE FROM authors WHERE name = ?\", (victim,))\nconn.commit()\nprint(before, count())\ntitles = [r[0] for r in conn.execute(\"SELECT title FROM posts ORDER BY title\")]\nprint(\", \".join(titles) if titles else \"-\")\ntry:\n    conn.execute(\"INSERT INTO posts(title, author_id) VALUES ('x', 999)\")\nexcept sqlite3.IntegrityError:\n    print(\"FK работает\")", "method": "ON DELETE CASCADE заставляет базу удалить посты вместе с автором — это аналог cascade=\"all, delete-orphan\" в relationship SQLAlchemy, только на уровне СУБД. В SQLite проверка внешних ключей выключена по умолчанию, поэтому PRAGMA foreign_keys = ON обязателен: без него и каскад, и проверка ссылки на несуществующего автора не сработают.", "tests": [{"input": "Анна Борис\nАнна;Привет\nБорис;SQL\nАнна;ORM\nEND\nАнна", "expected": "3 1\nSQL\nFK работает"}, {"input": "Вера\nВера;Один\nEND\nГлеб", "expected": "1 1\nОдин\nFK работает"}, {"input": "a b c\nb;t1\nc;t2\nb;t3\nEND\nb", "expected": "3 1\nt2\nFK работает"}]},
      {"q": "Опишите на SQLAlchemy 2.x (DeclarativeBase, Mapped, mapped_column, relationship) модели блога: User (id, username — уникальный, обязательный), Profile (id, bio, user_id — уникальный внешний ключ, связь «один к одному» с User), Post (id, title, author_id — внешний ключ, связь «один ко многим»: user.posts и post.author с back_populates и каскадным удалением постов). Создайте таблицы в SQLite в памяти, добавьте пользователя с профилем и двумя постами через Session и выведите заголовки его постов. Задача проверяется вручную: SQLAlchemy нужно установить (pip install sqlalchemy).", "check": false, "lang": "python", "starter": "from sqlalchemy import create_engine, ForeignKey, String, select\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, Session\n\nclass Base(DeclarativeBase):\n    pass\n\n# опишите модели User, Profile, Post\n", "solution": "from sqlalchemy import create_engine, ForeignKey, String, select\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, Session\n\nclass Base(DeclarativeBase):\n    pass\n\nclass User(Base):\n    __tablename__ = \"users\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    username: Mapped[str] = mapped_column(String(50), unique=True)\n    profile: Mapped[\"Profile\"] = relationship(back_populates=\"user\", cascade=\"all, delete-orphan\")\n    posts: Mapped[list[\"Post\"]] = relationship(back_populates=\"author\", cascade=\"all, delete-orphan\")\n\nclass Profile(Base):\n    __tablename__ = \"profiles\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    bio: Mapped[str | None]\n    user_id: Mapped[int] = mapped_column(ForeignKey(\"users.id\"), unique=True)\n    user: Mapped[\"User\"] = relationship(back_populates=\"profile\")\n\nclass Post(Base):\n    __tablename__ = \"posts\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str] = mapped_column(String(200))\n    author_id: Mapped[int] = mapped_column(ForeignKey(\"users.id\"))\n    author: Mapped[\"User\"] = relationship(back_populates=\"posts\")\n\nengine = create_engine(\"sqlite+pysqlite:///:memory:\", echo=False)\nBase.metadata.create_all(engine)\n\nwith Session(engine) as session:\n    anna = User(username=\"anna\", profile=Profile(bio=\"Люблю SQL\"),\n                posts=[Post(title=\"Первый пост\"), Post(title=\"ORM — это просто\")])\n    session.add(anna)\n    session.commit()\n    user = session.scalars(select(User).where(User.username == \"anna\")).one()\n    print([p.title for p in user.posts])   # ['Первый пост', 'ORM — это просто']\n    print(user.profile.bio)                # Люблю SQL\n", "method": "Mapped[str] без None означает NOT NULL, а Mapped[str | None] — необязательный столбец. Для «один к одному» внешний ключ user_id делаем уникальным, а со стороны User аннотация без list даёт одиночный объект. Для «один ко многим» FK стоит в Post, а у User — Mapped[list[\"Post\"]]. back_populates связывает обе стороны, cascade=\"all, delete-orphan\" добавляет и удаляет посты вместе с пользователем. Session.add добавляет весь граф объектов, commit выполняет INSERT в правильном порядке."}
    ],
    quiz: [
      {"q": "Что в ORM обычно соответствует строке таблицы?", "o": ["Класс модели", "Экземпляр (объект) класса модели", "Атрибут класса", "Сессия"], "a": 1, "e": "Класс ↔ таблица, атрибут ↔ столбец, объект ↔ строка."},
      {"q": "Чем SQLAlchemy Core отличается от SQLAlchemy ORM?", "o": ["Core работает с таблицами и SQL-выражениями, ORM — с классами-моделями и объектами поверх Core", "Core — только для PostgreSQL", "ORM не умеет выполнять SELECT", "Core — устаревшая версия ORM"], "a": 0, "e": "ORM построен поверх Core; оба используют общий Engine."},
      {"q": "Что такое Engine в SQLAlchemy?", "o": ["Одна открытая транзакция", "Класс-модель", "Объект, знающий адрес базы и драйвер и держащий пул соединений", "Инструмент миграций"], "a": 2, "e": "Engine создаётся create_engine один раз на приложение; соединения берутся из его пула."},
      {"q": "Что произойдёт с изменениями, сделанными через engine.connect() в SQLAlchemy 2.x, если не вызвать conn.commit()?", "o": ["Они зафиксируются автоматически", "Они будут откачены при закрытии соединения", "Они сохранятся частично", "SQLAlchemy выбросит ошибку при выполнении запроса"], "a": 1, "e": "В 2.x фиксация явная: conn.commit() или блок engine.begin()."},
      {"q": "Что гарантирует identity map в сессии?", "o": ["Что все объекты сохраняются мгновенно", "Что в пределах одной сессии одной строке базы соответствует один и тот же объект Python", "Что id генерируются последовательно", "Что связи загружаются жадно"], "a": 1, "e": "Поэтому session.get(User, 1) дважды возвращает один и тот же объект и не делает второй запрос."},
      {"q": "Как в SQLAlchemy 2.x объявить необязательный (nullable) столбец age?", "o": ["age: Mapped[int]", "age: Mapped[int | None]", "age = Column(Optional)", "age: int = None"], "a": 1, "e": "Mapped[X | None] (или Optional[X]) делает столбец nullable."},
      {"q": "На какой стороне связи «один ко многим» находится внешний ключ?", "o": ["На стороне «одного» (users)", "В отдельной связующей таблице", "На стороне «многих» (posts.author_id)", "На обеих сторонах"], "a": 2, "e": "У каждого поста один автор, поэтому author_id хранится в posts."},
      {"q": "Как на уровне базы гарантируется связь «один к одному» profile → user?", "o": ["Ограничением UNIQUE на внешнем ключе profiles.user_id", "Индексом на users.name", "Связующей таблицей", "Ничем, только кодом приложения"], "a": 0, "e": "Уникальный FK не позволит создать второй профиль для того же пользователя."},
      {"q": "Зачем нужен параметр back_populates в relationship?", "o": ["Для каскадного удаления", "Чтобы связать две стороны связи: изменение одной сразу отражается на другой", "Для ленивой загрузки", "Для создания индекса"], "a": 1, "e": "Например, добавление поста в user.posts сразу заполняет post.author."},
      {"q": "Какой шаблон использует SQLAlchemy ORM для сохранения объектов?", "o": ["Active Record: user.save()", "Data Mapper: объекты сохраняет сессия (session.add, session.commit)", "Singleton", "Observer"], "a": 1, "e": "Django ORM и Peewee используют Active Record, SQLAlchemy — Data Mapper с unit of work."}
    ]
  },
  {
    id: "databases-90-2",
    body: `Продолжаем изучать ORM. В прошлом уроке мы описали модели, сессию и связи «один к одному» и «один ко многим». Теперь разберём связь «многие ко многим», стратегии загрузки связанных объектов (ленивую и жадную), построение запросов с фильтрами и соединениями, транзакции, миграции схемы с Alembic, асинхронную SQLAlchemy и коротко познакомимся с другими ORM Python: Django ORM, Peewee и Tortoise ORM.

Во всех примерах SQLAlchemy используются импорты и базовый класс из прошлого урока:

\`\`\`python
from sqlalchemy import create_engine, select, func, ForeignKey, Table, Column
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, Session

class Base(DeclarativeBase):
    pass
\`\`\`

## Many-to-Many
«Многие ко многим»: студент записан на несколько курсов, на курсе учится много студентов. Хранить список в одном столбце нельзя (это нарушение первой нормальной формы), поэтому создаётся **связующая (ассоциативная) таблица** с двумя внешними ключами.

\`\`\`python
enrollments = Table(
    "enrollments", Base.metadata,
    Column("student_id", ForeignKey("students.id"), primary_key=True),
    Column("course_id", ForeignKey("courses.id"), primary_key=True),
)

class Student(Base):
    __tablename__ = "students"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    courses: Mapped[list["Course"]] = relationship(secondary=enrollments, back_populates="students")

class Course(Base):
    __tablename__ = "courses"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str]
    students: Mapped[list["Student"]] = relationship(secondary=enrollments, back_populates="courses")

anna = Student(name="Анна")
sql, py = Course(title="SQL"), Course(title="Python")
anna.courses.extend([sql, py])
print([s.name for s in sql.students])   # ['Анна'] — вторая сторона обновилась сама
\`\`\`

Параметр \`secondary\` указывает связующую таблицу; ORM сам вставляет и удаляет в ней строки. Составной первичный ключ \`(student_id, course_id)\` запрещает записать студента на один курс дважды. Если у связи есть свои данные (дата записи, оценка), вместо \`Table\` используют полноценную модель — **Association Object** — с двумя связями «многие к одному».

В чистом SQL такая связь читается двумя соединениями:

\`\`\`sql
SELECT s.name, c.title
FROM students s
JOIN enrollments e ON e.student_id = s.id
JOIN courses c ON c.id = e.course_id
ORDER BY s.name, c.title;
\`\`\`

## Lazy Loading
По умолчанию связи в SQLAlchemy загружаются **лениво** (\`lazy="select"\`): при загрузке пользователя его посты не читаются; запрос выполняется только при первом обращении к \`user.posts\`.

\`\`\`python
users = session.scalars(select(User)).all()      # 1 запрос
for u in users:
    print(u.name, len(u.posts))                  # +1 запрос на КАЖДОГО пользователя
\`\`\`

Это и есть знаменитая **проблема N+1**: 1 запрос за списком и ещё N запросов за связанными данными. На 1000 пользователей — 1001 запрос. Ленивая загрузка удобна, когда связь нужна редко, но в циклах она убивает производительность. Ещё одна ловушка: после закрытия сессии ленивая связь не может загрузиться — получите \`DetachedInstanceError\` (в асинхронном коде ленивая загрузка не работает вовсе).

Можно запретить неявную загрузку: \`lazy="raise"\` превращает случайное обращение к незагруженной связи в ошибку, и проблема N+1 становится заметной сразу.

## Eager Loading
**Жадная загрузка** читает связанные объекты заранее. Стратегия задаётся опциями запроса:

\`\`\`python
from sqlalchemy.orm import selectinload, joinedload

# 2 запроса: пользователи + все их посты одним SELECT ... WHERE author_id IN (...)
users = session.scalars(select(User).options(selectinload(User.posts))).all()

# 1 запрос: LEFT OUTER JOIN posts
users = session.scalars(select(User).options(joinedload(User.posts))).unique().all()
\`\`\`

- \`selectinload\` — второй запрос с \`IN (...)\` по списку ключей; лучший выбор по умолчанию для коллекций («один ко многим», «многие ко многим»);
- \`joinedload\` — один запрос с \`LEFT JOIN\`; хорош для связей «многие к одному» и «один к одному» (\`post.author\`). Для коллекций строки родителя дублируются, поэтому нужен \`.unique()\`;
- \`subqueryload\` — устаревший вариант, используется редко.

Стратегию можно задать и в самой модели: \`relationship(lazy="selectin")\`. Количество запросов при любом подходе легко проверить, включив \`echo=True\`.

## Querying
В SQLAlchemy 2.x все запросы строятся функцией \`select()\` и выполняются сессией. Старый стиль \`session.query(User)\` ещё работает, но считается устаревшим.

\`\`\`python
stmt = select(User).order_by(User.name).limit(10).offset(20)
users = session.scalars(stmt).all()            # список объектов User

user = session.scalars(select(User).where(User.email == "a@x.ru")).first()   # объект или None
one = session.scalars(select(User).where(User.id == 1)).one()               # ровно один, иначе ошибка
user = session.get(User, 5)                    # по первичному ключу (с учётом identity map)

rows = session.execute(select(User.name, User.age)).all()    # кортежи отдельных столбцов
count = session.scalar(select(func.count()).select_from(User))
\`\`\`

\`scalars()\` возвращает первые столбцы строк (обычно объекты моделей), \`execute()\` — строки-кортежи. Методы результата: \`all()\`, \`first()\`, \`one()\`, \`one_or_none()\`.

## Filtering
Условия задаются методом \`where()\` (синоним — \`filter()\`); несколько аргументов или вызовов объединяются через AND. Операторы Python перегружены и превращаются в SQL:

\`\`\`python
from sqlalchemy import and_, or_

select(Product).where(Product.price >= 100, Product.price < 500)
select(Product).where(Product.category.in_(["книги", "игры"]))
select(Product).where(Product.title.like("%SQL%"))       # ilike() — без учёта регистра
select(Product).where(Product.price.between(100, 500))
select(Product).where(Product.deleted_at.is_(None))       # IS NULL
select(Product).where(or_(Product.price < 50, Product.stock == 0))
select(Product).filter_by(category="книги")               # короткая форма для равенства
\`\`\`

Значения всегда передаются как параметры — инъекции невозможны. Важно: пишите \`Product.deleted_at.is_(None)\`, а не \`Product.deleted_at is None\` — оператор \`is\` нельзя перегрузить, и Python просто вернёт \`False\`.

## Joins
Соединения строятся методом \`join()\`. Если между моделями есть внешний ключ, условие соединения SQLAlchemy найдёт сам:

\`\`\`python
stmt = (
    select(User.name, func.count(Post.id).label("cnt"))
    .outerjoin(Post)                       # LEFT OUTER JOIN posts ON users.id = posts.author_id
    .group_by(User.id)
    .order_by(User.name)
)
for name, cnt in session.execute(stmt):
    print(name, cnt)

# соединение по связи и фильтр по связанной таблице
stmt = select(Post).join(Post.author).where(User.name == "Анна")
\`\`\`

Не путайте \`join\` и жадную загрузку: \`join()\` нужен, чтобы **фильтровать или сортировать** по связанной таблице, а \`selectinload\`/\`joinedload\` — чтобы **загрузить** связанные объекты. Их можно комбинировать (\`contains_eager\`).

## Transactions
Сессия всегда работает внутри транзакции: первая операция открывает её, \`commit()\` фиксирует, \`rollback()\` отменяет. Удобный шаблон — блок \`begin()\`:

\`\`\`python
with Session(engine) as session:
    with session.begin():              # commit при успехе, rollback при исключении
        session.add(Order(user_id=1, total=500))
        session.execute(update(Account).where(Account.id == 1).values(balance=Account.balance - 500))
\`\`\`

Вложенные транзакции реализуются точками сохранения (\`SAVEPOINT\`):

\`\`\`python
with session.begin():
    session.add(User(name="Анна"))
    try:
        with session.begin_nested():   # SAVEPOINT
            session.add(User(name="Анна"))   # нарушит UNIQUE
    except IntegrityError:
        pass                           # откатится только вложенная часть
# COMMIT: первая Анна сохранена
\`\`\`

Метод \`session.flush()\` отправляет накопленные изменения в базу (например, чтобы получить \`id\`), но не фиксирует транзакцию.

## Migrations
Схема базы меняется вместе с кодом: добавляются столбцы, таблицы, индексы. \`create_all\` создаёт только отсутствующие таблицы и не меняет существующие, поэтому в реальных проектах используют **миграции** — пронумерованные скрипты изменения схемы. Каждая миграция имеет:
- уникальный номер (ревизию) и ссылку на предыдущую;
- функцию \`upgrade()\` — применить изменение;
- функцию \`downgrade()\` — откатить его.

В самой базе хранится номер текущей версии схемы, и инструмент миграций применяет только недостающие миграции по порядку. Так база любого разработчика, тестового и боевого сервера приводится к одному состоянию. Миграции хранятся в git вместе с кодом.

## Alembic
Alembic — инструмент миграций для SQLAlchemy от тех же авторов.

\`\`\`bash
pip install alembic
alembic init migrations                          # создаёт alembic.ini и папку migrations/
# в migrations/env.py: target_metadata = Base.metadata, в alembic.ini — sqlalchemy.url
alembic revision --autogenerate -m "add users.age"   # сравнить модели с базой и создать скрипт
alembic upgrade head                             # применить все миграции
alembic downgrade -1                             # откатить последнюю
alembic current                                  # текущая версия
alembic history                                  # список миграций
\`\`\`

Сгенерированный файл миграции:

\`\`\`python
revision = "3f2a1c9b7d10"
down_revision = "a1b2c3d4e5f6"

def upgrade():
    op.add_column("users", sa.Column("age", sa.Integer(), nullable=True))
    op.create_index("ix_users_email", "users", ["email"], unique=True)

def downgrade():
    op.drop_index("ix_users_email", table_name="users")
    op.drop_column("users", "age")
\`\`\`

Текущая ревизия хранится в таблице \`alembic_version\`. Автогенерация не всемогуща: переименование столбца она видит как удаление и добавление — всегда просматривайте сгенерированный скрипт. SQLite почти не умеет \`ALTER TABLE\`, поэтому Alembic для неё использует режим «batch» (создание новой таблицы и копирование данных).

## Async SQLAlchemy
В асинхронных приложениях (FastAPI, aiohttp) блокирующие запросы к базе останавливали бы цикл событий. SQLAlchemy поддерживает asyncio через асинхронные драйверы: \`aiosqlite\`, \`asyncpg\`, \`asyncmy\`.

\`\`\`python
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.orm import selectinload

engine = create_async_engine("sqlite+aiosqlite:///app.db")
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)

async def main():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with SessionLocal() as session:
        session.add(User(name="Анна"))
        await session.commit()
        result = await session.scalars(select(User).options(selectinload(User.posts)))
        for u in result:
            print(u.name, len(u.posts))
    await engine.dispose()

asyncio.run(main())
\`\`\`

Главное отличие: все операции с базой ожидаются через \`await\`, а ленивая загрузка связей в асинхронном режиме недоступна — связи нужно загружать жадно (\`selectinload\`) или через \`await session.refresh(obj, ["posts"])\`. Одна \`AsyncSession\` не должна использоваться одновременно из нескольких задач.

## Django ORM
Django ORM встроен во фреймворк Django и следует шаблону Active Record: модель сама умеет сохраняться.

\`\`\`python
from django.db import models

class Author(models.Model):
    name = models.CharField(max_length=100)

class Book(models.Model):
    title = models.CharField(max_length=200)
    price = models.IntegerField()
    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name="books")
    tags = models.ManyToManyField("Tag")

# запросы — ленивые QuerySet
Book.objects.filter(price__gte=100, title__icontains="sql").order_by("-price")[:10]
Book.objects.select_related("author")      # JOIN (аналог joinedload)
Author.objects.prefetch_related("books")   # второй запрос с IN (аналог selectinload)
book = Book(title="SQL", price=500, author=a); book.save()
\`\`\`

Фильтры записываются как «поле__операция=значение»: \`__gte\`, \`__lt\`, \`__in\`, \`__contains\`, \`__icontains\`, \`__startswith\`, \`__isnull\`, а через \`__\` можно пройти и по связи: \`author__name="Анна"\`. QuerySet ленив: запрос к базе выполняется только при переборе, срезе с шагом, \`len()\` или \`list()\`. Миграции встроены: \`python manage.py makemigrations\` и \`python manage.py migrate\`.

## Peewee
Peewee — небольшая и простая ORM (тоже Active Record), удобна для скриптов и небольших приложений.

\`\`\`python
from peewee import SqliteDatabase, Model, CharField, IntegerField, ForeignKeyField

db = SqliteDatabase("app.db")

class BaseModel(Model):
    class Meta:
        database = db

class User(BaseModel):
    name = CharField(unique=True)

class Tweet(BaseModel):
    user = ForeignKeyField(User, backref="tweets")
    text = CharField()
    likes = IntegerField(default=0)

db.create_tables([User, Tweet])
anna = User.create(name="Анна")
Tweet.create(user=anna, text="Привет")
query = Tweet.select().join(User).where(User.name == "Анна", Tweet.likes >= 0)
for t in query:
    print(t.text)
with db.atomic():          # транзакция
    ...
\`\`\`

## Tortoise ORM
Tortoise ORM — асинхронная ORM с синтаксисом, похожим на Django ORM. Её часто используют с FastAPI.

\`\`\`python
from tortoise import Tortoise, fields, run_async
from tortoise.models import Model

class Author(Model):
    id = fields.IntField(primary_key=True)
    name = fields.CharField(max_length=100)

class Book(Model):
    id = fields.IntField(primary_key=True)
    title = fields.CharField(max_length=200)
    author = fields.ForeignKeyField("models.Author", related_name="books")

async def main():
    await Tortoise.init(db_url="sqlite://:memory:", modules={"models": ["__main__"]})
    await Tortoise.generate_schemas()
    a = await Author.create(name="Анна")
    await Book.create(title="SQL", author=a)
    books = await Book.filter(author__name="Анна").prefetch_related("author")
    print([b.title for b in books])

run_async(main())
\`\`\`

Миграции для Tortoise делает инструмент Aerich.

## Как выбрать ORM
- **SQLAlchemy** — самая мощная и гибкая, работает с любым фреймворком, есть синхронный и асинхронный режимы; стандарт де-факто.
- **Django ORM** — если вы пишете на Django: всё встроено, включая админку и миграции.
- **Peewee** — для небольших проектов и скриптов, когда нужна простота.
- **Tortoise ORM** — асинхронные проекты в стиле Django.

Какую бы ORM вы ни выбрали, помните про N+1, смотрите на генерируемый SQL и не бойтесь писать чистый SQL там, где он проще.

## Итоги
- «Многие ко многим» — связующая таблица и \`relationship(secondary=...)\`.
- Ленивая загрузка выполняет запрос при обращении к связи (риск N+1); жадная (\`selectinload\`, \`joinedload\`) загружает связи заранее.
- Запросы строятся \`select()\`, фильтры — \`where()\`, соединения — \`join()\`/\`outerjoin()\`.
- \`session.begin()\` и \`begin_nested()\` управляют транзакциями и точками сохранения.
- Миграции версионируют схему; Alembic генерирует и применяет их для SQLAlchemy.
- Async SQLAlchemy работает через \`AsyncSession\` и асинхронные драйверы; Django ORM, Peewee и Tortoise — альтернативы со своим синтаксисом.
`,
    tasks: [
      {"q": "Многие ко многим. Создайте таблицы students(id INTEGER PRIMARY KEY, name TEXT UNIQUE), courses(id INTEGER PRIMARY KEY, title TEXT UNIQUE) и связующую enrollments(student_id, course_id, PRIMARY KEY (student_id, course_id)). До END идут строки «студент: курс1, курс2, ...». Создавайте студентов и курсы по мере появления (INSERT OR IGNORE), а записи на курс — тоже через INSERT OR IGNORE, чтобы повторная запись игнорировалась составным ключом. Выведите для каждого курса по алфавиту «курс (k): студенты через запятую с пробелом по алфавиту», а в последней строке — общее число строк в enrollments.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.executescript('''\nCREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT UNIQUE);\nCREATE TABLE courses (id INTEGER PRIMARY KEY, title TEXT UNIQUE);\nCREATE TABLE enrollments (\n    student_id INTEGER REFERENCES students(id),\n    course_id INTEGER REFERENCES courses(id),\n    PRIMARY KEY (student_id, course_id)\n);\n''')\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    name, rest = line.split(\":\")\n    name = name.strip()\n    conn.execute(\"INSERT OR IGNORE INTO students(name) VALUES (?)\", (name,))\n    for title in rest.split(\",\"):\n        title = title.strip()\n        conn.execute(\"INSERT OR IGNORE INTO courses(title) VALUES (?)\", (title,))\n        conn.execute('''INSERT OR IGNORE INTO enrollments\n                        SELECT s.id, c.id FROM students s, courses c\n                        WHERE s.name = ? AND c.title = ?''', (name, title))\nsql = '''SELECT c.title, COUNT(*) FROM courses c\n         JOIN enrollments e ON e.course_id = c.id\n         GROUP BY c.id ORDER BY c.title'''\nfor title, cnt in conn.execute(sql).fetchall():\n    names = [r[0] for r in conn.execute('''SELECT s.name FROM students s\n        JOIN enrollments e ON e.student_id = s.id\n        JOIN courses c ON c.id = e.course_id WHERE c.title = ? ORDER BY s.name''', (title,))]\n    print(f\"{title} ({cnt}): {', '.join(names)}\")\nprint(conn.execute(\"SELECT COUNT(*) FROM enrollments\").fetchone()[0])", "method": "Связь «многие ко многим» хранится в связующей таблице с двумя внешними ключами — так же устроен relationship(secondary=...) в SQLAlchemy и ManyToManyField в Django. Составной первичный ключ (student_id, course_id) не даёт записать студента на курс дважды, а INSERT OR IGNORE превращает такую попытку в «ничего не делать». Чтение связи — два JOIN через связующую таблицу.", "tests": [{"input": "Анна: SQL, Python\nБорис: SQL\nАнна: SQL\nEND", "expected": "Python (1): Анна\nSQL (2): Анна, Борис\n3"}, {"input": "Вера: Git\nEND", "expected": "Git (1): Вера\n1"}, {"input": "b: x, y, z\na: z\nc: y, x\nb: z, x\nEND", "expected": "x (2): b, c\ny (2): b, c\nz (2): a, b\n6"}]},
      {"q": "Проблема N+1. Таблицы authors(id INTEGER PRIMARY KEY, name TEXT) и books(id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER). Первая строка — авторы через пробел, далее до END строки «автор;книга». Реализуйте три способа получить словарь «автор → отсортированный список книг» для всех авторов и посчитайте выполненные SELECT-запросы через conn.set_trace_callback: lazy — один запрос за авторами и по отдельному запросу за книгами каждого автора; selectin — запрос за авторами и один запрос за книгами с author_id IN (...); joined — один запрос с LEFT JOIN. Выведите строки «lazy N», «selectin N», «joined N», затем «same», если все три словаря равны, и наконец для каждого автора по алфавиту «автор: число книг».", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT)\")\nconn.execute(\"CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER)\")\nconn.executemany(\"INSERT INTO authors(name) VALUES (?)\", [(n,) for n in input().split()])\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    a, t = line.split(\";\")\n    conn.execute(\"INSERT INTO books(title, author_id) SELECT ?, id FROM authors WHERE name = ?\", (t, a))\n\nlog = []\nconn.set_trace_callback(lambda s: log.append(s) if s.lstrip().upper().startswith(\"SELECT\") else None)\n\ndef lazy():\n    res = {}\n    for aid, name in conn.execute(\"SELECT id, name FROM authors\").fetchall():\n        res[name] = sorted(t for (t,) in conn.execute(\"SELECT title FROM books WHERE author_id = ?\", (aid,)))\n    return res\n\ndef selectin():\n    authors = conn.execute(\"SELECT id, name FROM authors\").fetchall()\n    res = {name: [] for _, name in authors}\n    by_id = {aid: name for aid, name in authors}\n    if authors:\n        marks = \", \".join(\"?\" * len(authors))\n        for t, aid in conn.execute(f\"SELECT title, author_id FROM books WHERE author_id IN ({marks})\", list(by_id)):\n            res[by_id[aid]].append(t)\n    return {k: sorted(v) for k, v in res.items()}\n\ndef joined():\n    res = {}\n    for name, t in conn.execute(\"SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id\"):\n        res.setdefault(name, [])\n        if t is not None:\n            res[name].append(t)\n    return {k: sorted(v) for k, v in res.items()}\n\nresults = []\nfor fn in (lazy, selectin, joined):\n    log.clear()\n    results.append(fn())\n    print(fn.__name__, len(log))\nif results[0] == results[1] == results[2]:\n    print(\"same\")\nfor name in sorted(results[0]):\n    print(f\"{name}: {len(results[0][name])}\")", "method": "Ленивая загрузка делает 1 запрос за списком и ещё по запросу на каждый объект — 1 + N запросов. selectinload собирает все ключи и загружает связанные строки одним запросом с IN — всего 2 запроса при любом N. joinedload делает один запрос с LEFT JOIN, но строки родителя повторяются. Результат у всех стратегий одинаковый — разница только в числе обращений к базе.", "tests": [{"input": "Пушкин Толстой Гоголь\nПушкин;Онегин\nТолстой;Война и мир\nПушкин;Дубровский\nEND", "expected": "lazy 4\nselectin 2\njoined 1\nsame\nГоголь: 0\nПушкин: 2\nТолстой: 1"}, {"input": "Один\nEND", "expected": "lazy 2\nselectin 2\njoined 1\nsame\nОдин: 0"}, {"input": "a b c d e\na;1\nb;2\nc;3\nd;4\ne;5\ne;6\nEND", "expected": "lazy 6\nselectin 2\njoined 1\nsame\na: 1\nb: 1\nc: 1\nd: 1\ne: 2"}]},
      {"q": "Жадная загрузка selectin. Таблицы users(id INTEGER PRIMARY KEY, name TEXT, age INTEGER) и posts(id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT). Первая строка — n, далее n строк «имя возраст»; затем m и m строк «имя_автора;заголовок»; последняя строка — минимальный возраст A. Первым запросом выберите пользователей с age >= A, упорядочив по id. Вторым запросом загрузите их посты одним SELECT с «user_id IN (?, ?, ...)» — по числу найденных пользователей, упорядочив по id поста. Выведите текст второго запроса (или «второй запрос не нужен», если пользователей нет), затем для каждого пользователя «имя: заголовки через «; »» или «имя: -».", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)\")\nconn.execute(\"CREATE TABLE posts (id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT)\")\nfor _ in range(int(input())):\n    name, age = input().split()\n    conn.execute(\"INSERT INTO users(name, age) VALUES (?, ?)\", (name, int(age)))\nfor _ in range(int(input())):\n    name, title = input().split(\";\")\n    conn.execute(\"INSERT INTO posts(user_id, title) SELECT id, ? FROM users WHERE name = ?\", (title, name))\na = int(input())\nusers = conn.execute(\"SELECT id, name FROM users WHERE age >= ? ORDER BY id\", (a,)).fetchall()\nposts = {uid: [] for uid, _ in users}\nif users:\n    sql = f\"SELECT user_id, title FROM posts WHERE user_id IN ({', '.join('?' * len(users))}) ORDER BY id\"\n    print(sql)\n    for uid, title in conn.execute(sql, [uid for uid, _ in users]):\n        posts[uid].append(title)\nelse:\n    print(\"второй запрос не нужен\")\nfor uid, name in users:\n    print(f\"{name}: {'; '.join(posts[uid]) if posts[uid] else '-'}\")", "method": "Именно так работает selectinload: после основного запроса ORM собирает первичные ключи загруженных объектов и одним запросом с IN получает все связанные строки, а затем раскладывает их по объектам. Количество «?» должно совпадать с числом значений; ', '.join('?' * k) даёт «?, ?, ?». При пустом списке запрос с IN () невалиден, поэтому его пропускают.", "tests": [{"input": "3\nАнна 25\nБорис 15\nВера 30\n3\nАнна;Привет\nВера;SQL\nАнна;ORM\n18", "expected": "SELECT user_id, title FROM posts WHERE user_id IN (?, ?) ORDER BY id\nАнна: Привет; ORM\nВера: SQL"}, {"input": "1\nГлеб 10\n0\n18", "expected": "второй запрос не нужен"}, {"input": "2\nx 40\ny 50\n1\ny;пост\n0", "expected": "SELECT user_id, title FROM posts WHERE user_id IN (?, ?) ORDER BY id\nx: -\ny: пост"}]},
      {"q": "Фильтры в стиле Django ORM. Таблица products(name TEXT, price INTEGER, category TEXT): первая строка n, затем n строк «название цена категория». Следующая строка — фильтры через пробел в формате «поле__операция=значение» или «поле=значение» (точное равенство). Операции: gt (>), gte (>=), lt (<), lte (<=), contains (LIKE '%значение%'), startswith (LIKE 'значение%'), in (значения через запятую → IN (?, ?)). Значения из цифр приводите к int. Постройте WHERE из условий, объединённых через AND, с параметрами «?». Выведите строку WHERE (без слова WHERE), список параметров и названия найденных товаров по цене, затем по названию, через пробел (или «-»).", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (name TEXT, price INTEGER, category TEXT)\")\nfor _ in range(int(input())):\n    name, price, cat = input().split()\n    conn.execute(\"INSERT INTO products VALUES (?, ?, ?)\", (name, int(price), cat))\n\nOPS = {\"gt\": \">\", \"gte\": \">=\", \"lt\": \"<\", \"lte\": \"<=\"}\nconv = lambda v: int(v) if v.isdigit() else v\nparts, params = [], []\nfor item in input().split():\n    key, value = item.split(\"=\", 1)\n    field, _, op = key.partition(\"__\")\n    if op == \"\":\n        parts.append(f\"{field} = ?\"); params.append(conv(value))\n    elif op in OPS:\n        parts.append(f\"{field} {OPS[op]} ?\"); params.append(conv(value))\n    elif op == \"contains\":\n        parts.append(f\"{field} LIKE ?\"); params.append(f\"%{value}%\")\n    elif op == \"startswith\":\n        parts.append(f\"{field} LIKE ?\"); params.append(f\"{value}%\")\n    elif op == \"in\":\n        vals = [conv(v) for v in value.split(\",\")]\n        parts.append(f\"{field} IN ({', '.join('?' * len(vals))})\"); params.extend(vals)\nwhere = \" AND \".join(parts)\nprint(where)\nprint(params)\nnames = [r[0] for r in conn.execute(f\"SELECT name FROM products WHERE {where} ORDER BY price, name\", params)]\nprint(\" \".join(names) if names else \"-\")", "method": "Django ORM разбирает имя аргумента filter(price__gte=100) по двойному подчёркиванию: слева поле, справа операция (lookup). Каждая операция превращается в фрагмент SQL с параметром, фрагменты соединяются через AND — так filter с несколькими аргументами и работает. Значения не вклеиваются в текст запроса, а передаются отдельно. str.partition('__') удобно делит строку по первому разделителю.", "tests": [{"input": "4\nчай 150 напитки\nкофе 400 напитки\nсыр 600 еда\nчайник 2000 техника\nprice__gte=150 name__startswith=ча", "expected": "price >= ? AND name LIKE ?\n[150, 'ча%']\nчай чайник"}, {"input": "3\na 10 x\nb 20 y\nc 30 z\ncategory__in=x,z price__lt=25", "expected": "category IN (?, ?) AND price < ?\n['x', 'z', 25]\na"}, {"input": "2\nmilk 80 food\nbread 40 food\nname__contains=zzz category=food", "expected": "name LIKE ? AND category = ?\n['%zzz%', 'food']\n-"}]},
      {"q": "Запросы: сортировка и пагинация. Таблица products(id INTEGER PRIMARY KEY, title TEXT, price INTEGER): первая строка n, затем n строк «название цена». Следующая строка — поля сортировки через пробел в стиле order_by Django/SQLAlchemy: «-price» означает по убыванию, «title» — по возрастанию. Последняя строка — «размер_страницы номер_страницы» (страницы с 1). Сформируйте запрос «SELECT title, price FROM products ORDER BY ... LIMIT ? OFFSET ?», выведите его текст, затем строки страницы в формате «title price», а в конце «страница p из k» (k — общее число страниц, минимум 1).", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER)\")\nn = int(input())\nfor _ in range(n):\n    title, price = input().split()\n    conn.execute(\"INSERT INTO products(title, price) VALUES (?, ?)\", (title, int(price)))\norder = []\nfor f in input().split():\n    order.append(f\"{f[1:]} DESC\" if f.startswith(\"-\") else f\"{f} ASC\")\nsize, page = map(int, input().split())\nsql = f\"SELECT title, price FROM products ORDER BY {', '.join(order)} LIMIT ? OFFSET ?\"\nprint(sql)\nfor title, price in conn.execute(sql, (size, (page - 1) * size)):\n    print(title, price)\ntotal = conn.execute(\"SELECT COUNT(*) FROM products\").fetchone()[0]\npages = max(1, (total + size - 1) // size)\nprint(f\"страница {page} из {pages}\")", "method": "order_by('-price', 'title') в ORM превращается в ORDER BY price DESC, title ASC — порядок полей важен: второе поле работает только при равенстве первого. Пагинация — это LIMIT размер OFFSET (номер - 1) * размер. Число страниц — деление с округлением вверх: (total + size - 1) // size. Чтобы страницы не «плыли», сортировка должна быть однозначной.", "tests": [{"input": "5\nA 100\nB 300\nC 100\nD 200\nE 300\n-price title\n2 2", "expected": "SELECT title, price FROM products ORDER BY price DESC, title ASC LIMIT ? OFFSET ?\nD 200\nA 100\nстраница 2 из 3"}, {"input": "1\nX 5\nprice\n10 1", "expected": "SELECT title, price FROM products ORDER BY price ASC LIMIT ? OFFSET ?\nX 5\nстраница 1 из 1"}, {"input": "4\nd 1\nc 2\nb 3\na 4\ntitle\n3 2", "expected": "SELECT title, price FROM products ORDER BY title ASC LIMIT ? OFFSET ?\nd 1\nстраница 2 из 2"}]},
      {"q": "Соединения и агрегаты. Таблицы users(id INTEGER PRIMARY KEY, name TEXT) и posts(id INTEGER PRIMARY KEY, user_id INTEGER, likes INTEGER). Первая строка — имена пользователей через пробел, далее до END строки «имя лайки» (каждая — один пост). Как в select(User.name, func.count(Post.id), func.sum(Post.likes)).outerjoin(Post).group_by(User.id), выведите для ВСЕХ пользователей «имя посты лайки» (у пользователя без постов — 0 0), упорядочив по числу постов по убыванию, затем по имени. Последней строкой выведите имя пользователя с наибольшей суммой лайков среди тех, у кого есть посты (при равенстве — первое по алфавиту).", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\")\nconn.execute(\"CREATE TABLE posts (id INTEGER PRIMARY KEY, user_id INTEGER, likes INTEGER)\")\nconn.executemany(\"INSERT INTO users(name) VALUES (?)\", [(n,) for n in input().split()])\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    name, likes = line.split()\n    conn.execute(\"INSERT INTO posts(user_id, likes) SELECT id, ? FROM users WHERE name = ?\", (int(likes), name))\nsql = '''SELECT u.name, COUNT(p.id) AS cnt, COALESCE(SUM(p.likes), 0) AS total\n         FROM users u LEFT JOIN posts p ON p.user_id = u.id\n         GROUP BY u.id, u.name\n         ORDER BY cnt DESC, u.name'''\nfor row in conn.execute(sql):\n    print(*row)\nbest = conn.execute('''SELECT u.name FROM users u JOIN posts p ON p.user_id = u.id\n                       GROUP BY u.id, u.name ORDER BY SUM(p.likes) DESC, u.name LIMIT 1''').fetchone()\nprint(best[0])", "method": "outerjoin в SQLAlchemy — это LEFT OUTER JOIN: пользователи без постов остаются в результате. COUNT(p.id) считает только непустые id, поэтому даёт 0, а SUM от одних NULL равен NULL — его заменяет COALESCE. Для «лучшего автора» нужен обычный JOIN: пользователи без постов не участвуют.", "tests": [{"input": "Анна Борис Вера\nАнна 10\nВера 5\nАнна 1\nВера 20\nEND", "expected": "Анна 2 11\nВера 2 25\nБорис 0 0\nВера"}, {"input": "Глеб Дина\nДина 0\nEND", "expected": "Дина 1 0\nГлеб 0 0\nДина"}, {"input": "z y x\nx 3\ny 3\nz 1\nz 5\nEND", "expected": "z 2 6\nx 1 3\ny 1 3\nz"}]},
      {"q": "Вложенные транзакции (SAVEPOINT, аналог session.begin_nested()). Откройте соединение с isolation_level=None (ручное управление транзакциями) и создайте таблицу users(email TEXT PRIMARY KEY, age INTEGER CHECK (age >= 0)). Каждая строка ввода до END — пакет пользователей «email:возраст» через пробел. Каждый пакет выполняйте во внешней транзакции BEGIN ... COMMIT, а каждую вставку — внутри SAVEPOINT sp: при sqlite3.IntegrityError выполните ROLLBACK TO sp (отмена только этой вставки), затем RELEASE sp. После пакета выведите «сохранено a, ошибок b». В конце выведите всех пользователей «email age» по email.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\", isolation_level=None)\nconn.execute(\"CREATE TABLE users (email TEXT PRIMARY KEY, age INTEGER CHECK (age >= 0))\")\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    saved = failed = 0\n    conn.execute(\"BEGIN\")\n    for item in line.split():\n        email, age = item.split(\":\")\n        conn.execute(\"SAVEPOINT sp\")\n        try:\n            conn.execute(\"INSERT INTO users VALUES (?, ?)\", (email, int(age)))\n            saved += 1\n        except sqlite3.IntegrityError:\n            conn.execute(\"ROLLBACK TO sp\")\n            failed += 1\n        conn.execute(\"RELEASE sp\")\n    conn.execute(\"COMMIT\")\n    print(f\"сохранено {saved}, ошибок {failed}\")\nfor email, age in conn.execute(\"SELECT email, age FROM users ORDER BY email\"):\n    print(email, age)", "method": "Точка сохранения позволяет откатить часть транзакции, не теряя остальную работу: ROLLBACK TO sp отменяет только неудачную вставку, а внешняя транзакция продолжается и фиксируется COMMIT. Ровно так работает session.begin_nested() в SQLAlchemy. С isolation_level=None модуль sqlite3 не открывает транзакции сам, и все команды BEGIN/SAVEPOINT/COMMIT пишем явно.", "tests": [{"input": "a@x:20 b@x:-1 c@x:30\nd@x:5 a@x:99\nEND", "expected": "сохранено 2, ошибок 1\nсохранено 1, ошибок 1\na@x 20\nc@x 30\nd@x 5"}, {"input": "q@x:0\nEND", "expected": "сохранено 1, ошибок 0\nq@x 0"}, {"input": "m@x:1 m@x:2 n@x:-5 o@x:3\nEND", "expected": "сохранено 2, ошибок 2\nm@x 1\no@x 3"}]},
      {"q": "Миграции. Как Alembic, храните версию схемы в базе — в PRAGMA user_version. Миграции (номер: upgrade / downgrade):\n1: CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT) / DROP TABLE users\n2: ALTER TABLE users ADD COLUMN email TEXT / ALTER TABLE users DROP COLUMN email\n3: CREATE INDEX ix_users_email ON users(email) / DROP INDEX ix_users_email\n4: ALTER TABLE users ADD COLUMN age INTEGER DEFAULT 0 / ALTER TABLE users DROP COLUMN age\nКаждая строка ввода до END — целевая версия (0–4). Доведите базу до неё: при повышении применяйте upgrade по возрастанию, при понижении — downgrade по убыванию, после каждого шага обновляйте user_version. Выведите выполненные шаги через пробел («up 1 up 2» … «down 4»), или «nothing», если база уже на этой версии. В конце выведите версию и столбцы таблицы users через пробел (или «нет таблицы»), а затем число индексов ix_ в базе.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nMIGRATIONS = {\n    1: (\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\", \"DROP TABLE users\"),\n    2: (\"ALTER TABLE users ADD COLUMN email TEXT\", \"ALTER TABLE users DROP COLUMN email\"),\n    3: (\"CREATE INDEX ix_users_email ON users(email)\", \"DROP INDEX ix_users_email\"),\n    4: (\"ALTER TABLE users ADD COLUMN age INTEGER DEFAULT 0\", \"ALTER TABLE users DROP COLUMN age\"),\n}\n\nconn = sqlite3.connect(\":memory:\")\n\ndef version():\n    return conn.execute(\"PRAGMA user_version\").fetchone()[0]\n\ndef migrate(target):\n    steps = []\n    cur = version()\n    while cur < target:\n        cur += 1\n        conn.execute(MIGRATIONS[cur][0])\n        conn.execute(f\"PRAGMA user_version = {cur}\")\n        steps.append(f\"up {cur}\")\n    while cur > target:\n        conn.execute(MIGRATIONS[cur][1])\n        steps.append(f\"down {cur}\")\n        cur -= 1\n        conn.execute(f\"PRAGMA user_version = {cur}\")\n    conn.commit()\n    return steps\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    steps = migrate(int(line))\n    print(\" \".join(steps) if steps else \"nothing\")\ncols = [r[1] for r in conn.execute(\"PRAGMA table_info(users)\")]\nprint(version(), \" \".join(cols) if cols else \"нет таблицы\")\nprint(conn.execute(\"SELECT COUNT(*) FROM sqlite_master WHERE type = 'index' AND name LIKE 'ix!_%' ESCAPE '!'\").fetchone()[0])", "method": "Инструмент миграций хранит в базе номер текущей версии (Alembic — в таблице alembic_version, мы — в PRAGMA user_version) и применяет только недостающие шаги по порядку. Откат идёт в обратном порядке функциями downgrade. Повторный запуск с той же целью ничего не делает — миграции идемпотентны на уровне версии. Номер версии подставлен в PRAGMA f-строкой, так как PRAGMA не принимает параметры «?»; это безопасно, потому что значение — наше целое число.", "tests": [{"input": "2\n4\n4\nEND", "expected": "up 1 up 2\nup 3 up 4\nnothing\n4 id name email age\n1"}, {"input": "3\n1\nEND", "expected": "up 1 up 2 up 3\ndown 3 down 2\n1 id name\n0"}, {"input": "4\n0\n2\nEND", "expected": "up 1 up 2 up 3 up 4\ndown 4 down 3 down 2 down 1\nup 1 up 2\n2 id name email\n0"}]},
      {"q": "Ленивый QuerySet (как в Django ORM). Таблица products(name TEXT, price INTEGER, category TEXT): первая строка n, затем n строк «название цена категория». Реализуйте класс QuerySet: методы filter(**условия) (только равенство и суффикс __gte) и order_by(поле или «-поле») возвращают НОВЫЙ QuerySet и не обращаются к базе; запрос выполняется при первой итерации или len(), результат кэшируется; метод count() всегда выполняет SELECT COUNT(*). Предпоследняя строка ввода — минимальная цена P, последняя — категория C. Выполните: qs = QuerySet().filter(price__gte=P); qs2 = qs.filter(category=C).order_by(\"-price\"). Выведите число выполненных запросов (через set_trace_callback), затем имена из qs2 через пробел (или «-»), затем len(qs2), затем снова число запросов, затем qs.count(), затем итоговое число запросов.", "lang": "python", "starter": "", "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (name TEXT, price INTEGER, category TEXT)\")\nfor _ in range(int(input())):\n    name, price, cat = input().split()\n    conn.execute(\"INSERT INTO products VALUES (?, ?, ?)\", (name, int(price), cat))\nqueries = []\nconn.set_trace_callback(lambda s: queries.append(s) if s.startswith(\"SELECT\") else None)\n\nclass QuerySet:\n    def __init__(self, conds=(), order=None):\n        self.conds, self.order, self._cache = list(conds), order, None\n\n    def filter(self, **kw):\n        conds = list(self.conds)\n        for key, value in kw.items():\n            field, _, op = key.partition(\"__\")\n            conds.append((f\"{field} >= ?\" if op == \"gte\" else f\"{field} = ?\", value))\n        return QuerySet(conds, self.order)\n\n    def order_by(self, field):\n        return QuerySet(self.conds, field)\n\n    def _where(self):\n        if not self.conds:\n            return \"\", []\n        return \" WHERE \" + \" AND \".join(c for c, _ in self.conds), [v for _, v in self.conds]\n\n    def _fetch(self):\n        if self._cache is None:\n            where, params = self._where()\n            sql = \"SELECT name FROM products\" + where\n            if self.order:\n                f = self.order\n                sql += f\" ORDER BY {f[1:]} DESC\" if f.startswith(\"-\") else f\" ORDER BY {f}\"\n            self._cache = [r[0] for r in conn.execute(sql, params)]\n        return self._cache\n\n    def __iter__(self):\n        return iter(self._fetch())\n\n    def __len__(self):\n        return len(self._fetch())\n\n    def count(self):\n        where, params = self._where()\n        return conn.execute(\"SELECT COUNT(*) FROM products\" + where, params).fetchone()[0]\n\np = int(input())\nc = input()\nqs = QuerySet().filter(price__gte=p)\nqs2 = qs.filter(category=c).order_by(\"-price\")\nprint(len(queries))\nnames = list(qs2)\nprint(\" \".join(names) if names else \"-\")\nprint(len(qs2))\nprint(len(queries))\nprint(qs.count())\nprint(len(queries))", "method": "QuerySet в Django ленив: filter и order_by лишь накапливают условия и возвращают новый объект, поэтому до первого обращения к данным запросов 0. Итерация выполняет один SELECT и кэширует результат — повторный len() уже не идёт в базу. count() специально выполняет SELECT COUNT(*) в базе, не загружая строки. Понимание того, когда именно выполняется запрос, — ключ к производительности при работе с любой ORM.", "tests": [{"input": "4\nчай 150 напитки\nкофе 400 напитки\nсок 90 напитки\nсыр 600 еда\n100\nнапитки", "expected": "0\nкофе чай\n2\n1\n3\n2"}, {"input": "1\nx 1 a\n5\na", "expected": "0\n-\n0\n1\n0\n2"}, {"input": "3\na 10 k\nb 30 k\nc 20 k\n10\nk", "expected": "0\nb c a\n3\n1\n3\n2"}]},
      {"q": "Async SQLAlchemy и Alembic. 1) Напишите асинхронную функцию get_users_with_posts(session), которая через AsyncSession загружает всех пользователей вместе с их постами (жадно, selectinload), и функцию main(), создающую движок create_async_engine(\"sqlite+aiosqlite:///blog.db\"), таблицы и выводящую «имя: число постов». 2) Напишите команды Alembic, чтобы инициализировать миграции, сгенерировать миграцию «add users.age» автоматически и применить её, а также пример функций upgrade/downgrade для добавления столбца age. Задача проверяется вручную (нужны пакеты sqlalchemy, aiosqlite, alembic).", "check": false, "lang": "python", "starter": "import asyncio\nfrom sqlalchemy import select\nfrom sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker\nfrom sqlalchemy.orm import selectinload\n# модели User и Post из прошлого урока\n", "solution": "import asyncio\nfrom sqlalchemy import select\nfrom sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession\nfrom sqlalchemy.orm import selectinload\nfrom models import Base, User   # модели User/Post с relationship posts\n\nasync def get_users_with_posts(session: AsyncSession):\n    result = await session.scalars(\n        select(User).options(selectinload(User.posts)).order_by(User.username)\n    )\n    return result.all()\n\nasync def main():\n    engine = create_async_engine(\"sqlite+aiosqlite:///blog.db\")\n    async with engine.begin() as conn:\n        await conn.run_sync(Base.metadata.create_all)\n    SessionLocal = async_sessionmaker(engine, expire_on_commit=False)\n    async with SessionLocal() as session:\n        for user in await get_users_with_posts(session):\n            print(f\"{user.username}: {len(user.posts)}\")\n    await engine.dispose()\n\nasyncio.run(main())\n\n# --- Alembic (в терминале) ---\n# alembic init migrations\n#   в alembic.ini: sqlalchemy.url = sqlite:///blog.db\n#   в migrations/env.py: from models import Base; target_metadata = Base.metadata\n# alembic revision --autogenerate -m \"add users.age\"\n# alembic upgrade head\n# alembic downgrade -1        # откат при необходимости\n\n# --- migrations/versions/xxxx_add_users_age.py ---\n# def upgrade():\n#     op.add_column(\"users\", sa.Column(\"age\", sa.Integer(), nullable=True))\n#\n# def downgrade():\n#     op.drop_column(\"users\", \"age\")\n", "method": "В асинхронном режиме все обращения к базе ожидаются через await, а ленивая загрузка связей недоступна — поэтому посты загружаются жадно через selectinload. expire_on_commit=False позволяет читать атрибуты объектов после commit без повторного запроса. create_all синхронный, поэтому вызывается через conn.run_sync. Alembic сравнивает Base.metadata с базой и генерирует скрипт миграции; его нужно просмотреть и применить командой alembic upgrade head."}
    ],
    quiz: [
      {"q": "Как в реляционной базе хранится связь «многие ко многим»?", "o": ["Списком id в текстовом столбце", "Внешним ключом в одной из таблиц", "Связующей таблицей с двумя внешними ключами", "Двумя первичными ключами в одной таблице"], "a": 2, "e": "В SQLAlchemy такую таблицу указывают в relationship(secondary=...), в Django её создаёт ManyToManyField."},
      {"q": "Вы загрузили 100 пользователей и в цикле обратились к user.posts при ленивой загрузке. Сколько запросов выполнится?", "o": ["1", "2", "100", "101"], "a": 3, "e": "1 запрос за пользователями и по одному на каждого — проблема N+1."},
      {"q": "Какую стратегию лучше выбрать для загрузки коллекции user.posts для многих пользователей?", "o": ["selectinload — второй запрос с IN по ключам", "lazy='select'", "Отдельный session.get для каждого поста", "lazy='raise'"], "a": 0, "e": "selectinload всегда выполняет 2 запроса, независимо от числа пользователей, и не дублирует строки."},
      {"q": "Почему условие Product.deleted_at is None в where() не работает?", "o": ["SQLAlchemy не поддерживает NULL", "Оператор is нельзя перегрузить: Python вычислит False ещё до построения SQL; нужно .is_(None)", "Нужно писать == 'NULL'", "where() принимает только строки"], "a": 1, "e": "Сравнения ==, <, > перегружаются и строят SQL, а is — нет."},
      {"q": "Что вернёт Django-запрос Book.objects.filter(price__gte=100) в момент вызова?", "o": ["Список книг", "Ленивый QuerySet, запрос к базе ещё не выполнен", "Количество книг", "Ошибку, так как нет order_by"], "a": 1, "e": "QuerySet выполняется при итерации, len(), list() и т. п."},
      {"q": "Чем join() отличается от joinedload() в SQLAlchemy?", "o": ["Ничем", "join() нужен для фильтрации/сортировки по связанной таблице, joinedload() — для загрузки связанных объектов", "join() работает только в Core", "joinedload() делает INNER JOIN, а join() — LEFT JOIN"], "a": 1, "e": "join не заполняет relationship-атрибуты, а joinedload заполняет; их можно комбинировать через contains_eager."},
      {"q": "Что делает session.begin_nested()?", "o": ["Открывает новое соединение", "Создаёт точку сохранения (SAVEPOINT), которую можно откатить отдельно от внешней транзакции", "Фиксирует транзакцию", "Выполняет миграцию"], "a": 1, "e": "Ошибка внутри вложенного блока откатывает только его, внешняя транзакция продолжается."},
      {"q": "Где Alembic хранит номер текущей версии схемы базы?", "o": ["В файле alembic.ini", "В таблице alembic_version в самой базе", "В переменной окружения", "В models.py"], "a": 1, "e": "По этому номеру alembic upgrade head понимает, какие миграции ещё не применены."},
      {"q": "Почему в async SQLAlchemy связи обычно загружают через selectinload?", "o": ["Ленивая загрузка при обращении к атрибуту требует неявного запроса, что невозможно без await", "selectinload быстрее во всех случаях", "AsyncSession не поддерживает JOIN", "Так требует aiosqlite"], "a": 0, "e": "Обращение к незагруженной связи в асинхронном коде приводит к ошибке; связи загружают заранее."},
      {"q": "Какая ORM асинхронная и похожа по синтаксису на Django ORM?", "o": ["Peewee", "SQLAlchemy Core", "Tortoise ORM", "sqlite3"], "a": 2, "e": "Tortoise ORM — асинхронная ORM с моделями и фильтрами в стиле Django (author__name=...)."}
    ]
  }
]);
