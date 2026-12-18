addLessons("databases", [
  {
    "id": "databases-86-3",
    "body": "В этом уроке завершаем обзор SQL: удобные операторы фильтрации `IN`, `BETWEEN`, `LIKE`, а затем — инструменты, которые превращают набор таблиц в надёжную и быструю базу: индексы, представления (views), хранимые процедуры, триггеры, ограничения (constraints), транзакции, `EXPLAIN` и оптимизация запросов. Все примеры выполняются в SQLite, отличия других СУБД (PostgreSQL, MySQL) отмечены отдельно.\n\nУчебные таблицы урока:\n\n```sql\nCREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES\n    (1, 'Анна',  'anna@mail.ru',   'Москва'),\n    (2, 'Борис', 'boris@gmail.com', 'Казань'),\n    (3, 'Вера',  'vera@mail.ru',   'Москва'),\n    (4, 'Глеб',  'gleb@yandex.ru', NULL);\n\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES\n    (1, 1, 1500, '2024-01-10'),\n    (2, 1,  700, '2024-02-03'),\n    (3, 2, 3200, '2024-02-15'),\n    (4, 3,  400, '2024-03-01'),\n    (5, 3, 9100, '2024-03-20');\n```\n\n## IN\nОператор `IN` проверяет, входит ли значение в список. Это короткая запись для нескольких условий через `OR`.\n\n```sql\nSELECT name FROM customers WHERE city IN ('Москва', 'Казань') ORDER BY id;\n-- Анна\n-- Борис\n-- Вера\n-- то же самое: WHERE city = 'Москва' OR city = 'Казань'\n```\n\nСписок может быть получен подзапросом. Подзапрос должен возвращать ровно один столбец:\n\n```sql\nSELECT name FROM customers\nWHERE id IN (SELECT customer_id FROM orders WHERE amount > 3000)\nORDER BY id;\n-- Борис\n-- Вера\n```\n\n`NOT IN` выбирает значения, которых нет в списке. Важная ловушка: если в списке встречается NULL, то `x NOT IN (1, NULL)` даёт не TRUE, а UNKNOWN, и строка не попадёт в результат. Поэтому для подзапросов, которые могут вернуть NULL, используйте `NOT EXISTS` или добавляйте `WHERE столбец IS NOT NULL` внутрь подзапроса.\n\n```sql\nSELECT name FROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders WHERE customer_id IS NOT NULL)\nORDER BY id;\n-- Глеб\n```\n\n> Строки с NULL в проверяемом столбце не попадают ни в IN, ни в NOT IN: сравнение с NULL всегда UNKNOWN.\n\n## BETWEEN\n`x BETWEEN a AND b` — это `x >= a AND x <= b`. Обе границы **включаются**. Работает с числами, строками и датами в формате `ГГГГ-ММ-ДД` (такие строки сортируются так же, как даты).\n\n```sql\nSELECT id, amount FROM orders WHERE amount BETWEEN 700 AND 3200 ORDER BY id;\n-- 1|1500\n-- 2|700\n-- 3|3200\n\nSELECT id FROM orders WHERE created_at BETWEEN '2024-02-01' AND '2024-02-29' ORDER BY id;\n-- 2\n-- 3\n```\n\nТипичные ошибки:\n- границы в обратном порядке: `BETWEEN 3200 AND 700` не вернёт ничего, потому что условие `x >= 3200 AND x <= 700` невыполнимо;\n- если в столбце хранится дата со временем (`'2024-02-29 15:00'`), то `BETWEEN '2024-02-01' AND '2024-02-29'` потеряет последний день: строка `'2024-02-29 15:00'` больше `'2024-02-29'`. Надёжнее полуоткрытый интервал: `created_at >= '2024-02-01' AND created_at < '2024-03-01'`.\n\n`NOT BETWEEN` выбирает значения вне диапазона.\n\n## LIKE\n`LIKE` сравнивает строку с шаблоном. В шаблоне два специальных символа:\n- `%` — любое количество любых символов (в том числе ноль);\n- `_` — ровно один любой символ.\n\n```sql\nSELECT email FROM customers WHERE email LIKE '%@mail.ru' ORDER BY id;\n-- anna@mail.ru\n-- vera@mail.ru\n\nSELECT name FROM customers WHERE name LIKE '_е%' ORDER BY id;   -- вторая буква «е»\n-- Вера\n```\n\nОсобенности SQLite: `LIKE` по умолчанию **не различает регистр**, но только для латиницы (`'A' LIKE 'a'` — истина, а для кириллицы — нет). В PostgreSQL `LIKE` чувствителен к регистру, а для поиска без учёта регистра есть `ILIKE`. Для поиска самих символов `%` или `_` используют `ESCAPE`:\n\n```sql\n-- коды, содержащие символ подчёркивания\nSELECT code FROM promo WHERE code LIKE '%!_%' ESCAPE '!';\n```\n\nШаблон, начинающийся с `%` (`'%mail.ru'`), не может использовать обычный индекс: СУБД вынуждена просмотреть все строки. Шаблон с фиксированным началом (`'anna%'`) в принципе индексируем. Для полнотекстового поиска есть специальные механизмы (FTS5 в SQLite, `tsvector` в PostgreSQL).\n\n## Индексы\nИндекс — отдельная структура данных (обычно B-дерево), которая хранит значения столбца в отсортированном виде вместе со ссылками на строки. Как алфавитный указатель в книге: вместо чтения всех страниц мы сразу находим нужную.\n\n```sql\nCREATE INDEX idx_orders_customer ON orders(customer_id);\nCREATE UNIQUE INDEX idx_customers_email ON customers(email);\nCREATE INDEX idx_orders_cust_date ON orders(customer_id, created_at);  -- составной\nDROP INDEX idx_orders_customer;\n```\n\nЧто важно знать:\n- индекс ускоряет `WHERE`, `JOIN`, `ORDER BY` и `GROUP BY` по индексированным столбцам;\n- `UNIQUE`-индекс одновременно запрещает дубликаты;\n- составной индекс `(customer_id, created_at)` помогает запросам, которые фильтруют по `customer_id` или по `customer_id` и `created_at`, но **не** по одному `created_at` — работает правило «левого префикса»;\n- индекс замедляет `INSERT`, `UPDATE`, `DELETE` (его тоже нужно обновлять) и занимает место; не создавайте индексы «на всякий случай»;\n- первичный ключ индексируется автоматически.\n\nСписок индексов в SQLite хранится в служебной таблице `sqlite_master`:\n\n```sql\nSELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'orders' ORDER BY name;\n-- idx_orders_cust_date\n```\n\n## Views (представления)\nПредставление — это сохранённый под именем `SELECT`. Данных оно не хранит: при каждом обращении запрос выполняется заново, поэтому view всегда показывает актуальные данные.\n\n```sql\nCREATE VIEW customer_totals AS\nSELECT c.id, c.name, COUNT(o.id) AS orders_cnt, COALESCE(SUM(o.amount), 0) AS total\nFROM customers c LEFT JOIN orders o ON o.customer_id = c.id\nGROUP BY c.id, c.name;\n\nSELECT name, total FROM customer_totals WHERE total > 1000 ORDER BY total DESC;\n-- Вера|9500\n-- Борис|3200\n-- Анна|2200\n```\n\nЗачем нужны представления:\n- спрятать сложный запрос за простым именем и переиспользовать его;\n- дать пользователю доступ только к части столбцов (безопасность);\n- сохранить старый интерфейс при изменении структуры таблиц.\n\nУдаление: `DROP VIEW customer_totals;`. В SQLite представления только для чтения (изменять данные через них можно лишь с помощью триггеров `INSTEAD OF`). В PostgreSQL есть **материализованные представления** (`CREATE MATERIALIZED VIEW`), которые хранят результат и обновляются командой `REFRESH MATERIALIZED VIEW`.\n\n## Stored Procedures (хранимые процедуры)\nХранимая процедура — именованный блок кода, который хранится и выполняется внутри сервера СУБД. Она может принимать параметры, содержать переменные, условия, циклы и несколько SQL-команд. Плюсы: меньше обменов по сети, логика рядом с данными, единые правила для всех приложений. Минусы: код сложнее тестировать и версионировать, он привязан к конкретной СУБД.\n\n**В SQLite хранимых процедур нет**: это встраиваемая база, и логику пишут на языке приложения (например, в Python). Пример для PostgreSQL:\n\n```sql\nCREATE OR REPLACE PROCEDURE transfer(src INT, dst INT, amt INT)\nLANGUAGE plpgsql AS $$\nBEGIN\n    UPDATE accounts SET balance = balance - amt WHERE id = src;\n    UPDATE accounts SET balance = balance + amt WHERE id = dst;\nEND;\n$$;\n\nCALL transfer(1, 2, 500);\n```\n\nВ MySQL синтаксис похожий: `CREATE PROCEDURE ... BEGIN ... END` и вызов через `CALL`. Близкий родственник — **функция** (`CREATE FUNCTION`), которая возвращает значение и может использоваться прямо в `SELECT`.\n\n## Triggers (триггеры)\nТриггер — код, который СУБД выполняет автоматически при `INSERT`, `UPDATE` или `DELETE` в таблице. Задаётся момент (`BEFORE`, `AFTER`, `INSTEAD OF` для представлений) и событие. Внутри доступны псевдостроки `NEW` (новые значения) и `OLD` (старые значения).\n\n```sql\nCREATE TABLE price_log (product_id INTEGER, old_price INTEGER, new_price INTEGER);\n\nCREATE TRIGGER trg_price_change\nAFTER UPDATE OF price ON products\nWHEN OLD.price <> NEW.price\nBEGIN\n    INSERT INTO price_log VALUES (NEW.id, OLD.price, NEW.price);\nEND;\n\nUPDATE products SET price = 120 WHERE id = 1;   -- было 100\nSELECT * FROM price_log;\n-- 1|100|120\n```\n\n`NEW` доступен в `INSERT` и `UPDATE`, `OLD` — в `UPDATE` и `DELETE`. Триггер может и запретить операцию: в SQLite для этого используется `SELECT RAISE(ABORT, 'сообщение')` внутри тела.\n\n```sql\nCREATE TRIGGER trg_no_negative\nBEFORE UPDATE ON accounts\nWHEN NEW.balance < 0\nBEGIN\n    SELECT RAISE(ABORT, 'баланс не может быть отрицательным');\nEND;\n```\n\nТипичные применения: журнал изменений (аудит), автоматическое заполнение `updated_at`, поддержка денормализованных счётчиков. Не перегружайте базу триггерами: их работа «невидима» из кода приложения, и неожиданные побочные эффекты трудно отлаживать.\n\n## Constraints (ограничения)\nОграничения — правила, которые СУБД проверяет при каждом изменении данных. Это последняя линия защиты: даже если в приложении ошибка, некорректные данные не попадут в таблицу.\n\n```sql\nCREATE TABLE accounts (\n    id      INTEGER PRIMARY KEY,                 -- уникален и не NULL\n    email   TEXT NOT NULL UNIQUE,                -- обязателен и без повторов\n    balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),\n    owner_id INTEGER REFERENCES customers(id)    -- внешний ключ\n);\n```\n\n- `PRIMARY KEY` — идентификатор строки;\n- `NOT NULL` — значение обязательно;\n- `UNIQUE` — без повторов (несколько NULL при этом допускаются);\n- `CHECK (условие)` — произвольное условие на строку;\n- `DEFAULT` — значение по умолчанию (формально не ограничение, но задаётся там же);\n- `FOREIGN KEY` / `REFERENCES` — ссылка на другую таблицу. В SQLite проверка внешних ключей включается командой `PRAGMA foreign_keys = ON;`.\n\nНарушение ограничения вызывает ошибку, и команда отменяется. В SQLite можно выбрать другое поведение: `INSERT OR IGNORE` пропускает строки-нарушители, `INSERT OR REPLACE` заменяет конфликтующую строку.\n\n```sql\nINSERT OR IGNORE INTO accounts (id, email, balance) VALUES (1, 'a@x.ru', -5);\n-- строка не вставлена: нарушен CHECK, но ошибки нет\n```\n\n## Transactions (транзакции)\nТранзакция объединяет несколько команд в одно неделимое действие: либо выполняются все, либо ни одна (свойства ACID вы уже знаете из урока об основах БД).\n\n```sql\nBEGIN;\nUPDATE accounts SET balance = balance - 500 WHERE id = 1;\nUPDATE accounts SET balance = balance + 500 WHERE id = 2;\nCOMMIT;        -- зафиксировать\n-- или ROLLBACK; -- отменить всё с момента BEGIN\n```\n\nТочки сохранения (`SAVEPOINT`) позволяют откатить часть транзакции:\n\n```sql\nBEGIN;\nINSERT INTO accounts (email, balance) VALUES ('x@x.ru', 10);\nSAVEPOINT sp1;\nDELETE FROM accounts;          -- ошибочное действие\nROLLBACK TO sp1;               -- отменяем только DELETE\nRELEASE sp1;\nCOMMIT;                        -- вставка x@x.ru сохранена\n```\n\nБез явного `BEGIN` SQLite работает в режиме автофиксации: каждая команда — отдельная транзакция. Объединение тысяч `INSERT` в одну транзакцию ускоряет загрузку в десятки раз, потому что запись на диск выполняется один раз. Уровни изоляции (`READ COMMITTED`, `REPEATABLE READ`, `SERIALIZABLE`) настраиваются в серверных СУБД; SQLite по сути всегда работает как `SERIALIZABLE`.\n\n## EXPLAIN\n`EXPLAIN` показывает, **как** СУБД собирается выполнять запрос. В SQLite удобна форма `EXPLAIN QUERY PLAN`:\n\n```sql\nEXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 3;\n-- без индекса:  SCAN orders\n-- с индексом:   SEARCH orders USING INDEX idx_orders_customer (customer_id=?)\n```\n\nКлючевые слова плана:\n- `SCAN` — полный перебор таблицы (на больших таблицах — медленно);\n- `SEARCH ... USING INDEX` — поиск по индексу;\n- `USING COVERING INDEX` — все нужные столбцы есть в индексе, к таблице обращаться не нужно;\n- `USE TEMP B-TREE FOR ORDER BY` — сортировка во временной структуре (индекса для сортировки нет).\n\nВ PostgreSQL используют `EXPLAIN` (план с оценкой стоимости) и `EXPLAIN ANALYZE` (запрос реально выполняется, показывается фактическое время). В MySQL — `EXPLAIN` и `EXPLAIN ANALYZE`.\n\n## Query Optimization (оптимизация запросов)\nОптимизация начинается с измерения: найдите медленный запрос, посмотрите его план, внесите одно изменение, сравните. Основные приёмы:\n\n- **Выбирайте только нужные столбцы.** `SELECT *` тянет лишние данные и мешает покрывающим индексам.\n- **Пишите «индексируемые» условия.** Функция над столбцом отключает индекс: `WHERE strftime('%Y', created_at) = '2024'` → `SCAN`. Эквивалентный диапазон использует индекс:\n\n```sql\n-- плохо\nSELECT COUNT(*) FROM orders WHERE strftime('%Y', created_at) = '2024';\n-- хорошо\nSELECT COUNT(*) FROM orders WHERE created_at >= '2024-01-01' AND created_at < '2025-01-01';\n```\n\n- **Индексируйте столбцы соединений и фильтров**, особенно внешние ключи (`orders.customer_id`).\n- **Избегайте проблемы «запрос в цикле»**: один `JOIN` + `GROUP BY` быстрее, чем подзапрос в `SELECT`, выполняемый для каждой строки, и тем более быстрее, чем сотня отдельных запросов из приложения.\n- **Ограничивайте выборку** (`LIMIT`) и используйте пагинацию по ключу (`WHERE id > последний_id ORDER BY id LIMIT 20`) вместо больших `OFFSET`.\n- **`EXISTS` вместо `COUNT(*) > 0`**: `EXISTS` останавливается на первой найденной строке.\n- **Обновляйте статистику**: `ANALYZE` в SQLite и PostgreSQL помогает планировщику выбрать правильный план.\n\n```sql\n-- медленно: подзапрос для каждого клиента\nSELECT name, (SELECT SUM(amount) FROM orders o WHERE o.customer_id = c.id) FROM customers c;\n-- обычно быстрее: одно соединение и группировка\nSELECT c.name, SUM(o.amount)\nFROM customers c LEFT JOIN orders o ON o.customer_id = c.id\nGROUP BY c.id, c.name;\n```\n\n> Не оптимизируйте вслепую: сначала EXPLAIN, потом изменения, потом снова EXPLAIN.\n\n## Итоги\n- `IN`, `BETWEEN`, `LIKE` — компактные условия фильтрации; помните про NULL в `NOT IN` и включённые границы `BETWEEN`.\n- Индексы ускоряют чтение ценой замедления записи; составной индекс работает по левому префиксу.\n- Представление — сохранённый запрос; хранимая процедура — серверный код (в SQLite её нет); триггер — автоматическая реакция на изменения.\n- Ограничения защищают данные, транзакции делают группы изменений атомарными.\n- `EXPLAIN QUERY PLAN` показывает, используется ли индекс; оптимизация — это измерение, а не догадки.\n",
    "tasks": [
      {
        "q": "Выведите клиентов из трёх городов: Москва, Казань и Пермь. Используйте оператор IN со списком значений.\n\nТаблицы:\ncustomers — клиенты:\n- id — номер клиента (первичный ключ);\n- name — имя (строка);\n- email — почта (строка);\n- city — город (строка, может быть NULL).\norders — заказы:\n- id — номер заказа (первичный ключ);\n- customer_id — номер клиента из customers;\n- amount — сумма заказа (целое число);\n- created_at — дата заказа, строка в формате ГГГГ-ММ-ДД.\n\nВыходные данные:\nОдин столбец name — клиенты, у которых city входит в список ('Москва', 'Казань', 'Пермь'). Строки упорядочьте по id по возрастанию. Клиенты с city = NULL в результат не попадают.",
        "lang": "sql",
        "starter": "SELECT name FROM customers\nWHERE city IN (...)\nORDER BY id;\n",
        "solution": "SELECT name FROM customers WHERE city IN ('Москва', 'Казань', 'Пермь') ORDER BY id",
        "method": "IN проверяет принадлежность значения списку и заменяет цепочку условий city = ... OR city = ... . Клиенты с city = NULL в результат не попадут: сравнение с NULL никогда не истинно.",
        "tests": [
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');",
            "expected": "Анна\nБорис\nВера\nДина"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');",
            "expected": "Ева\nЖанна\nИван"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');",
            "expected": "Мила\nНил\nОльга\nПётр"
          }
        ]
      },
      {
        "q": "Оптимизируйте медленный отчёт. Исходная версия:\nSELECT name, (SELECT SUM(amount) FROM orders o WHERE o.customer_id = c.id AND strftime('%Y', o.created_at) = '2024') AS total FROM customers c;\nПерепишите её без коррелированного подзапроса и без функции над столбцом даты: соедините customers и orders через JOIN, сгруппируйте по клиенту (GROUP BY c.id, c.name) и отберите заказы 2024 года условием-диапазоном created_at >= '2024-01-01' AND created_at < '2025-01-01'.\n\nТаблицы:\ncustomers — клиенты:\n- id — номер клиента (первичный ключ);\n- name — имя (строка);\n- email — почта (строка);\n- city — город (строка, может быть NULL).\norders — заказы:\n- id — номер заказа (первичный ключ);\n- customer_id — номер клиента из customers;\n- amount — сумма заказа (целое число);\n- created_at — дата заказа, строка в формате ГГГГ-ММ-ДД.\n\nВыходные данные:\nДва столбца в порядке name, total (сумма заказов клиента за 2024 год). Только клиенты, у которых есть заказы в 2024 году. Строки упорядочьте по total по убыванию (в тестах суммы разные).",
        "lang": "sql",
        "starter": "SELECT c.name, SUM(o.amount) AS total\nFROM customers c\nJOIN orders o ON ...\nWHERE ...\nGROUP BY ...\nORDER BY total DESC;\n",
        "solution": "SELECT c.name, SUM(o.amount) AS total FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.created_at >= '2024-01-01' AND o.created_at < '2025-01-01' GROUP BY c.id, c.name ORDER BY total DESC",
        "method": "Коррелированный подзапрос выполняется для каждого клиента, а strftime над столбцом не даёт использовать индекс по created_at. Одно соединение с группировкой обрабатывает все заказы за один проход, а полуоткрытый диапазон дат — «индексируемое» условие. INNER JOIN сразу отбрасывает клиентов без заказов в 2024 году.",
        "tests": [
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');",
            "expected": "Вера|9500\nБорис|3200\nАнна|2200"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');",
            "expected": "Иван|5100\nЕва|800\nЗоя|700\nЖанна|300"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');",
            "expected": "Пётр|6050\nКира|2000\nЛев|700\nНил|250"
          }
        ]
      },
      {
        "q": "Выведите заказы первого квартала 2024 года на сумму от 500 до 5000. Используйте BETWEEN для обоих условий (BETWEEN включает обе границы).\n\nТаблицы:\norders — заказы:\n- id — номер заказа (первичный ключ);\n- customer_id — номер клиента из customers;\n- amount — сумма заказа (целое число);\n- created_at — дата заказа, строка в формате ГГГГ-ММ-ДД.\n(таблица customers тоже есть в базе, но не нужна.)\n\nВыходные данные:\nДва столбца в порядке id, amount — заказы, у которых created_at от '2024-01-01' до '2024-03-31' включительно и amount от 500 до 5000 включительно. Строки упорядочьте по id по возрастанию.",
        "lang": "sql",
        "starter": "SELECT id, amount FROM orders\nWHERE created_at BETWEEN ... AND ...\n  AND amount BETWEEN ... AND ...\nORDER BY id;\n",
        "solution": "SELECT id, amount FROM orders WHERE created_at BETWEEN '2024-01-01' AND '2024-03-31' AND amount BETWEEN 500 AND 5000 ORDER BY id",
        "method": "BETWEEN включает обе границы, поэтому заказ ровно на 5000 или от 2024-03-31 попадает в результат. Даты в формате ГГГГ-ММ-ДД сравниваются как строки в правильном порядке.",
        "tests": [
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');",
            "expected": "1|1500\n2|700\n3|3200"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');",
            "expected": "6|700"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');",
            "expected": "1|999\n2|1001"
          }
        ]
      },
      {
        "q": "Выведите клиентов, у которых почта заканчивается ровно на «@mail.ru» (адрес вида «x@mail.ru.com» не подходит). Используйте LIKE с шаблоном, где % — любая последовательность символов.\n\nТаблицы:\ncustomers — клиенты:\n- id — номер клиента (первичный ключ);\n- name — имя (строка);\n- email — почта (строка);\n- city — город (строка, может быть NULL).\n(таблица orders тоже есть в базе, но не нужна.)\n\nВыходные данные:\nДва столбца в порядке name, email. Строки упорядочьте по name по алфавиту.",
        "lang": "sql",
        "starter": "SELECT name, email FROM customers\nWHERE email LIKE ...\nORDER BY name;\n",
        "solution": "SELECT name, email FROM customers WHERE email LIKE '%@mail.ru' ORDER BY name",
        "method": "Шаблон '%@mail.ru' означает: любые символы, затем ровно «@mail.ru» в конце строки. Адрес «mila@mail.ru.com» не подходит, потому что после «@mail.ru» есть ещё символы. Шаблон '%@mail.ru%' был бы ошибкой.",
        "tests": [
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');",
            "expected": "Анна|anna@mail.ru\nВера|vera@mail.ru\nДина|dina_k@mail.ru"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');",
            "expected": "Жанна|zh_anna@mail.ru\nЗоя|zoya@mail.ru"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');",
            "expected": "Лев|lev@mail.ru\nОльга|olga@mail.ru\nПётр|petr@mail.ru"
          }
        ]
      },
      {
        "q": "Выведите промокоды, в которых есть символ подчёркивания «_». В шаблоне LIKE символ _ означает «любой один символ», поэтому его нужно экранировать: например, шаблон '%!_%' с ESCAPE '!' ищет именно символ «_».\n\nТаблицы:\npromo — промокоды:\n- id — номер (первичный ключ);\n- code — промокод (строка).\n\nВыходные данные:\nОдин столбец code — промокоды, содержащие «_». Строки упорядочьте по id по возрастанию.",
        "lang": "sql",
        "starter": "SELECT code FROM promo\nWHERE code LIKE ... ESCAPE ...\nORDER BY id;\n",
        "solution": "SELECT code FROM promo WHERE code LIKE '%!_%' ESCAPE '!' ORDER BY id",
        "method": "Без экранирования шаблон '%_%' совпадёт с любой непустой строкой. С ESCAPE '!' запись '!_' означает обычный символ подчёркивания. Подойдёт и функция instr(code, '_') > 0, но здесь тренируем ESCAPE.",
        "tests": [
          {
            "setup": "CREATE TABLE promo (id INTEGER PRIMARY KEY, code TEXT);\nINSERT INTO promo VALUES (1,'SALE_10'),(2,'SALE10'),(3,'WINTER_SALE'),(4,'sale_5'),(5,'NEWYEAR');",
            "expected": "SALE_10\nWINTER_SALE\nsale_5"
          },
          {
            "setup": "CREATE TABLE promo (id INTEGER PRIMARY KEY, code TEXT);\nINSERT INTO promo VALUES (1,'A_B'),(2,'SALEX'),(3,'BLACK_FRIDAY'),(4,'SPRING%');",
            "expected": "A_B\nBLACK_FRIDAY"
          },
          {
            "setup": "CREATE TABLE promo (id INTEGER PRIMARY KEY, code TEXT);\nINSERT INTO promo VALUES (1,'GIFT'),(2,'SALE'),(3,'X_SALE_Y'),(4,'SALE_');",
            "expected": "X_SALE_Y\nSALE_"
          }
        ]
      },
      {
        "q": "Создайте два индекса: обычный индекс idx_orders_customer по столбцу customer_id таблицы orders и уникальный индекс idx_customers_email по столбцу email таблицы customers. Затем выведите имена всех индексов базы, созданных пользователем.\n\nТаблицы:\ncustomers — клиенты:\n- id — номер клиента (первичный ключ);\n- name — имя (строка);\n- email — почта (строка);\n- city — город (строка, может быть NULL).\norders — заказы:\n- id — номер заказа (первичный ключ);\n- customer_id — номер клиента из customers;\n- amount — сумма заказа (целое число);\n- created_at — дата заказа, строка в формате ГГГГ-ММ-ДД.\nВ некоторых тестах в базе уже есть другие индексы.\nsqlite_master — служебная таблица: type ('table' / 'index'), name (имя), tbl_name (таблица), sql (команда создания; NULL у автоматических индексов).\n\nВыходные данные:\nСначала два CREATE INDEX, затем SELECT. Результат — один столбец name: все индексы базы (type = 'index') с sql IS NOT NULL, по алфавиту.",
        "lang": "sql",
        "starter": "CREATE INDEX ...;\nCREATE UNIQUE INDEX ...;\nSELECT name FROM sqlite_master\nWHERE type = 'index' AND sql IS NOT NULL\nORDER BY name;\n",
        "solution": "CREATE INDEX idx_orders_customer ON orders(customer_id);\nCREATE UNIQUE INDEX idx_customers_email ON customers(email);\nSELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL ORDER BY name",
        "method": "CREATE INDEX имя ON таблица(столбец) создаёт индекс, CREATE UNIQUE INDEX дополнительно запрещает повторы. Сведения о всех объектах базы хранятся в sqlite_master; у автоматически созданных индексов (для PRIMARY KEY и UNIQUE в определении таблицы) поле sql равно NULL, поэтому их отсекаем.",
        "tests": [
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');",
            "expected": "idx_customers_email\nidx_orders_customer"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');\nCREATE INDEX idx_orders_date ON orders(created_at);",
            "expected": "idx_customers_email\nidx_orders_customer\nidx_orders_date"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');\nCREATE INDEX a_city ON customers(city);\nCREATE INDEX z_amount ON orders(amount);",
            "expected": "a_city\nidx_customers_email\nidx_orders_customer\nz_amount"
          }
        ]
      },
      {
        "q": "Создайте представление customer_totals — итоги по КАЖДОМУ клиенту (даже без заказов), а затем выберите из него крупных клиентов.\n\nСтолбцы представления:\n- name — имя клиента;\n- orders_cnt — число его заказов (COUNT(o.id), у клиента без заказов 0);\n- total — сумма его заказов; у клиента без заказов должно быть 0, а не NULL (используйте COALESCE(SUM(o.amount), 0)).\nЧтобы клиенты без заказов не потерялись, соединяйте customers и orders через LEFT JOIN и группируйте по c.id, c.name.\n\nТаблицы:\ncustomers — клиенты:\n- id — номер клиента (первичный ключ);\n- name — имя (строка);\n- email — почта (строка);\n- city — город (строка, может быть NULL).\norders — заказы:\n- id — номер заказа (первичный ключ);\n- customer_id — номер клиента из customers;\n- amount — сумма заказа (целое число);\n- created_at — дата заказа, строка в формате ГГГГ-ММ-ДД.\n\nВыходные данные:\nСначала CREATE VIEW, затем SELECT из customer_totals. Результат — три столбца в порядке name, orders_cnt, total, только строки с total > 1000. Строки упорядочьте по total по убыванию, при равенстве — по name по алфавиту.",
        "lang": "sql",
        "starter": "CREATE VIEW customer_totals AS\nSELECT ...\nFROM customers c LEFT JOIN orders o ON ...\nGROUP BY ...;\n\nSELECT ... FROM customer_totals WHERE ...;\n",
        "solution": "CREATE VIEW customer_totals AS SELECT c.name AS name, COUNT(o.id) AS orders_cnt, COALESCE(SUM(o.amount), 0) AS total FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id, c.name;\nSELECT name, orders_cnt, total FROM customer_totals WHERE total > 1000 ORDER BY total DESC, name",
        "method": "Представление сохраняет запрос под именем; дальше с ним работают как с таблицей. LEFT JOIN нужен, чтобы клиенты без заказов тоже были в представлении, а COALESCE заменяет NULL-сумму на 0. ORDER BY лучше писать в запросе к представлению, а не внутри него.",
        "tests": [
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Анна','anna@mail.ru','Москва'),(2,'Борис','boris@gmail.com','Казань'),(3,'Вера','vera@mail.ru','Москва'),(4,'Глеб','gleb@yandex.ru',NULL),(5,'Дина','dina_k@mail.ru','Пермь');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,1500,'2024-01-10'),(2,1,700,'2024-02-03'),(3,2,3200,'2024-02-15'),(4,3,400,'2024-03-01'),(5,3,9100,'2024-03-20'),(6,5,2500,'2023-12-31');",
            "expected": "Вера|2|9500\nБорис|1|3200\nДина|1|2500\nАнна|2|2200"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Ева','eva@gmail.com','Казань'),(2,'Жанна','zh_anna@mail.ru','Казань'),(3,'Зоя','zoya@mail.ru','Сочи'),(4,'Иван','ivan@bk.ru','Москва');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,4,5000,'2024-05-05'),(2,4,100,'2024-03-31'),(3,1,800,'2024-04-01'),(4,2,1200,'2025-01-01'),(5,2,300,'2024-12-31'),(6,3,700,'2024-02-29');",
            "expected": "Иван|2|5100\nЖанна|2|1500"
          },
          {
            "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT, city TEXT);\nINSERT INTO customers VALUES (1,'Кира','kira@yandex.ru','Омск'),(2,'Лев','lev@mail.ru',NULL),(3,'Мила','mila@mail.ru.com','Пермь'),(4,'Нил','nil@gmail.com','Москва'),(5,'Ольга','olga@mail.ru','Москва'),(6,'Пётр','petr@mail.ru','Казань');\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, created_at TEXT);\nINSERT INTO orders VALUES (1,1,999,'2024-03-15'),(2,1,1001,'2024-03-16'),(3,4,250,'2024-01-01'),(4,6,4000,'2023-06-01'),(5,6,6000,'2024-07-07'),(6,6,50,'2024-07-08'),(7,2,700,'2024-11-11');",
            "expected": "Пётр|3|10050\nКира|2|2000"
          }
        ]
      },
      {
        "q": "В базе уже есть триггер trg_price: после изменения цены товара (только если цена действительно изменилась) он записывает в журнал price_log старую и новую цену. Выполните два изменения и посмотрите, что записал триггер:\n1) повысьте на 10 цены всех товаров, у которых цена меньше 100;\n2) установите цену 500 товару с id = 1.\n\nТаблицы:\nproducts — товары: id (первичный ключ), title (название), price (цена, целое число).\nprice_log — журнал изменений цены (заполняется триггером):\n- id — номер записи (растёт по порядку);\n- product_id — id товара;\n- old_price — цена до изменения;\n- new_price — цена после изменения.\n\nВыходные данные:\nСначала два UPDATE, затем SELECT из журнала. Результат — три столбца в порядке product_id, old_price, new_price, строки упорядочены по id записи журнала по возрастанию. Если цена товара 1 уже была 500, триггер для второго UPDATE запись не добавит.",
        "lang": "sql",
        "starter": "UPDATE products SET price = price + 10 WHERE ...;\nUPDATE products SET price = 500 WHERE id = 1;\nSELECT product_id, old_price, new_price FROM price_log ORDER BY id;\n",
        "solution": "UPDATE products SET price = price + 10 WHERE price < 100;\nUPDATE products SET price = 500 WHERE id = 1;\nSELECT product_id, old_price, new_price FROM price_log ORDER BY id",
        "method": "Триггер срабатывает автоматически для каждой изменённой строки: OLD содержит значения до UPDATE, NEW — после. Условие WHEN OLD.price <> NEW.price не даёт записать «изменение», если цена осталась той же (например, у товара уже была цена 500).",
        "tests": [
          {
            "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER);\nCREATE TABLE price_log (id INTEGER PRIMARY KEY, product_id INTEGER, old_price INTEGER, new_price INTEGER);\nCREATE TRIGGER trg_price AFTER UPDATE OF price ON products WHEN OLD.price <> NEW.price\nBEGIN\n  INSERT INTO price_log (product_id, old_price, new_price) VALUES (NEW.id, OLD.price, NEW.price);\nEND;\nINSERT INTO products VALUES (1,'Ручка',50),(2,'Тетрадь',90),(3,'Рюкзак',2000);",
            "expected": "1|50|60\n2|90|100\n1|60|500"
          },
          {
            "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER);\nCREATE TABLE price_log (id INTEGER PRIMARY KEY, product_id INTEGER, old_price INTEGER, new_price INTEGER);\nCREATE TRIGGER trg_price AFTER UPDATE OF price ON products WHEN OLD.price <> NEW.price\nBEGIN\n  INSERT INTO price_log (product_id, old_price, new_price) VALUES (NEW.id, OLD.price, NEW.price);\nEND;\nINSERT INTO products VALUES (1,'Пенал',500),(2,'Ластик',15),(3,'Линейка',99),(4,'Клей',100);",
            "expected": "2|15|25\n3|99|109"
          },
          {
            "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER);\nCREATE TABLE price_log (id INTEGER PRIMARY KEY, product_id INTEGER, old_price INTEGER, new_price INTEGER);\nCREATE TRIGGER trg_price AFTER UPDATE OF price ON products WHEN OLD.price <> NEW.price\nBEGIN\n  INSERT INTO price_log (product_id, old_price, new_price) VALUES (NEW.id, OLD.price, NEW.price);\nEND;\nINSERT INTO products VALUES (1,'Глобус',700),(2,'Карта',300);",
            "expected": "1|700|500"
          }
        ]
      },
      {
        "q": "Перенесите данные из «сырой» таблицы в таблицу с ограничениями так, чтобы неправильные строки просто пропускались.\n1) Создайте таблицу: CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, age INTEGER CHECK (age BETWEEN 0 AND 150)).\n2) Перенесите в неё все строки staging в порядке id командой INSERT OR IGNORE INTO users SELECT … FROM staging ORDER BY id. Строки, нарушающие ограничения (email равен NULL, email повторяется, возраст вне 0–150), будут пропущены; из двух строк с одинаковым email останется та, что раньше по id.\n\nТаблицы:\nstaging — сырые данные:\n- id — номер строки (целое число, разные);\n- email — почта (строка, может быть NULL или повторяться);\n- age — возраст (целое число, может быть любым).\n\nВыходные данные:\nРезультат последнего SELECT — все строки users, три столбца в порядке id, email, age, упорядоченные по id по возрастанию.",
        "lang": "sql",
        "starter": "CREATE TABLE users (\n  ...\n);\nINSERT OR IGNORE INTO users SELECT id, email, age FROM staging ORDER BY id;\nSELECT id, email, age FROM users ORDER BY id;\n",
        "solution": "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, age INTEGER CHECK (age BETWEEN 0 AND 150));\nINSERT OR IGNORE INTO users SELECT id, email, age FROM staging ORDER BY id;\nSELECT id, email, age FROM users ORDER BY id",
        "method": "NOT NULL отбрасывает строки без email, UNIQUE — повторный email (сохраняется первая строка, так как вставляем по порядку id), CHECK — недопустимый возраст. Обычный INSERT остановился бы на первой ошибке, а INSERT OR IGNORE молча пропускает строку-нарушителя. Заметьте: age = NULL проходит CHECK, потому что условие с NULL не ложно.",
        "tests": [
          {
            "setup": "CREATE TABLE staging (id INTEGER, email TEXT, age INTEGER);\nINSERT INTO staging VALUES (1,'a@x.ru',20),(2,'b@x.ru',-3),(3,'a@x.ru',30),(4,NULL,40),(5,'c@x.ru',150);",
            "expected": "1|a@x.ru|20\n5|c@x.ru|150"
          },
          {
            "setup": "CREATE TABLE staging (id INTEGER, email TEXT, age INTEGER);\nINSERT INTO staging VALUES (1,'q@x.ru',NULL),(2,'w@x.ru',151),(3,'e@x.ru',0);",
            "expected": "1|q@x.ru|NULL\n3|e@x.ru|0"
          },
          {
            "setup": "CREATE TABLE staging (id INTEGER, email TEXT, age INTEGER);\nINSERT INTO staging VALUES (3,'k@x.ru',33),(5,'k@x.ru',44),(7,'m@x.ru',55),(8,NULL,NULL),(9,'n@x.ru',200);",
            "expected": "3|k@x.ru|33\n7|m@x.ru|55"
          }
        ]
      },
      {
        "q": "Выполните две транзакции:\n1) переведите 300 со счёта 1 на счёт 2 (BEGIN, два UPDATE, COMMIT);\n2) начните вторую транзакцию, спишите 1000000 со счёта 2 и отмените её командой ROLLBACK.\n\nТаблицы:\naccounts — счета:\n- id — номер счёта (первичный ключ);\n- owner — владелец (строка);\n- balance — баланс (целое число).\n\nВыходные данные:\nПосле обеих транзакций выполните SELECT. Результат — все счета, два столбца в порядке id, balance, строки упорядочены по id по возрастанию. Изменения второй транзакции в результате не видны.",
        "lang": "sql",
        "starter": "BEGIN;\nUPDATE accounts SET balance = balance - 300 WHERE id = 1;\nUPDATE accounts SET balance = ...;\nCOMMIT;\n\nBEGIN;\n...\nROLLBACK;\n\nSELECT id, balance FROM accounts ORDER BY id;\n",
        "solution": "BEGIN;\nUPDATE accounts SET balance = balance - 300 WHERE id = 1;\nUPDATE accounts SET balance = balance + 300 WHERE id = 2;\nCOMMIT;\nBEGIN;\nUPDATE accounts SET balance = balance - 1000000 WHERE id = 2;\nROLLBACK;\nSELECT id, balance FROM accounts ORDER BY id",
        "method": "Между BEGIN и COMMIT обе команды перевода выполняются как одно целое. ROLLBACK отменяет все изменения второй транзакции, поэтому огромное списание не оставляет следа. Остальные счета не меняются.",
        "tests": [
          {
            "setup": "CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT, balance INTEGER);\nINSERT INTO accounts VALUES (1,'Анна',1000),(2,'Борис',50);",
            "expected": "1|700\n2|350"
          },
          {
            "setup": "CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT, balance INTEGER);\nINSERT INTO accounts VALUES (1,'Вера',300),(2,'Глеб',0),(3,'Дина',777);",
            "expected": "1|0\n2|300\n3|777"
          },
          {
            "setup": "CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT, balance INTEGER);\nINSERT INTO accounts VALUES (1,'Ева',-100),(2,'Жора',5000);",
            "expected": "1|-400\n2|5300"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Что вернёт условие amount BETWEEN 100 AND 200 для amount = 200?",
        "o": [
          "FALSE — правая граница не включается",
          "TRUE — обе границы включаются",
          "NULL",
          "Ошибку"
        ],
        "a": 1,
        "e": "BETWEEN a AND b равносильно x >= a AND x <= b: обе границы входят в диапазон."
      },
      {
        "q": "Почему запрос WHERE id NOT IN (SELECT customer_id FROM orders) может вернуть пустой результат, хотя клиенты без заказов есть?",
        "o": [
          "NOT IN не работает с подзапросами",
          "Подзапрос нужно писать в скобках дважды",
          "Если подзапрос вернул NULL, условие NOT IN ни для одной строки не будет истинным",
          "NOT IN сравнивает только строки"
        ],
        "a": 2,
        "e": "x NOT IN (1, NULL) даёт UNKNOWN. Добавьте WHERE customer_id IS NOT NULL в подзапрос или используйте NOT EXISTS."
      },
      {
        "q": "Какой шаблон LIKE найдёт строки, начинающиеся на «SQL» и содержащие ровно ещё 2 символа?",
        "o": [
          "'SQL%'",
          "'SQL__'",
          "'%SQL__'",
          "'SQL**'"
        ],
        "a": 1,
        "e": "Символ _ означает ровно один любой символ, % — любое их количество."
      },
      {
        "q": "Составной индекс создан по (customer_id, created_at). Какой запрос НЕ сможет эффективно его использовать?",
        "o": [
          "WHERE customer_id = 5",
          "WHERE customer_id = 5 AND created_at > '2024-01-01'",
          "WHERE created_at > '2024-01-01'",
          "WHERE customer_id = 5 ORDER BY created_at"
        ],
        "a": 2,
        "e": "Работает правило левого префикса: без условия на первый столбец индекса поиск по нему невозможен."
      },
      {
        "q": "Чем является обычное представление (VIEW)?",
        "o": [
          "Копией таблицы, которая обновляется по расписанию",
          "Сохранённым под именем запросом SELECT, выполняемым при каждом обращении",
          "Индексом для ускорения поиска",
          "Хранимой процедурой"
        ],
        "a": 1,
        "e": "Обычный VIEW данных не хранит. Хранит результат материализованное представление (например, в PostgreSQL)."
      },
      {
        "q": "Как в SQLite реализовать хранимую процедуру?",
        "o": [
          "CREATE PROCEDURE ... BEGIN ... END",
          "CREATE FUNCTION ... LANGUAGE plpgsql",
          "Никак: в SQLite нет хранимых процедур, логику пишут в коде приложения",
          "Через CREATE VIEW"
        ],
        "a": 2,
        "e": "SQLite — встраиваемая СУБД без серверного процедурного языка. Процедуры есть в PostgreSQL, MySQL, SQL Server."
      },
      {
        "q": "Какие псевдостроки доступны в триггере AFTER DELETE?",
        "o": [
          "Только OLD",
          "Только NEW",
          "OLD и NEW",
          "Никакие"
        ],
        "a": 0,
        "e": "При удалении новых значений нет: OLD — для UPDATE и DELETE, NEW — для INSERT и UPDATE."
      },
      {
        "q": "Что произойдёт при INSERT строки, нарушающей ограничение CHECK, обычной командой INSERT?",
        "o": [
          "Строка вставится, а нарушение будет записано в журнал",
          "Команда завершится ошибкой, строка не будет вставлена",
          "Значение будет исправлено автоматически",
          "Строка вставится с NULL в столбце"
        ],
        "a": 1,
        "e": "Ограничения проверяются при каждом изменении, нарушение отменяет команду. Пропуск строки без ошибки даёт INSERT OR IGNORE."
      },
      {
        "q": "Что делает ROLLBACK TO sp1?",
        "o": [
          "Откатывает всю транзакцию",
          "Удаляет точку сохранения без отката",
          "Фиксирует изменения до sp1",
          "Отменяет изменения, сделанные после SAVEPOINT sp1, оставляя транзакцию открытой"
        ],
        "a": 3,
        "e": "Точка сохранения позволяет откатить часть транзакции; транзакция продолжается и потом фиксируется COMMIT."
      },
      {
        "q": "EXPLAIN QUERY PLAN показал «SCAN orders» для запроса WHERE strftime('%Y', created_at) = '2024'. Как ускорить запрос при наличии индекса по created_at?",
        "o": [
          "Заменить условие диапазоном created_at >= '2024-01-01' AND created_at < '2025-01-01'",
          "Добавить DISTINCT",
          "Заменить WHERE на HAVING",
          "Использовать SELECT *"
        ],
        "a": 0,
        "e": "Функция над столбцом мешает использовать индекс; эквивалентный диапазон по самому столбцу позволяет выполнить SEARCH по индексу."
      }
    ]
  },
  {
    "id": "databases-87",
    "body": "SQLite — встраиваемая реляционная СУБД: вся база хранится в одном файле, отдельный сервер не нужен. Её используют в мобильных приложениях, браузерах, настольных программах, тестах и небольших сайтах. В Python работа с SQLite встроена в стандартную библиотеку — модуль `sqlite3`, поэтому ничего устанавливать не нужно. В этом уроке мы научимся подключаться к базе, создавать таблицы, выполнять CRUD-операции, управлять транзакциями, создавать индексы и делать резервные копии.\n\n## sqlite3\nМодуль `sqlite3` реализует стандарт DB-API 2.0 (PEP 249). Это общий интерфейс для драйверов баз данных в Python: у драйверов PostgreSQL (`psycopg`) и MySQL (`mysqlclient`, `PyMySQL`) те же основные объекты и методы. Изучив `sqlite3`, вы почти без изменений сможете работать и с ними.\n\n```python\nimport sqlite3\n\nprint(sqlite3.sqlite_version)   # версия библиотеки SQLite, например 3.45.1\n```\n\nОсновные объекты DB-API:\n- `Connection` — соединение с базой, управляет транзакциями;\n- `Cursor` — курсор, через который выполняются запросы и читаются результаты;\n- исключения `sqlite3.Error`, `sqlite3.IntegrityError`, `sqlite3.OperationalError` и другие.\n\n## Подключение к базе\nСоединение создаётся функцией `sqlite3.connect(путь)`. Если файла нет, он будет создан.\n\n```python\nimport sqlite3\n\nconn = sqlite3.connect(\"shop.db\")        # файл рядом со скриптом\nmem = sqlite3.connect(\":memory:\")        # временная база в оперативной памяти\nprint(type(conn).__name__)               # Connection\nconn.close()\nmem.close()\n```\n\nБаза `\":memory:\"` существует, пока открыто соединение, — идеальна для тестов и учебных задач. Соединение нужно закрывать методом `close()`. Удобно использовать `contextlib.closing`:\n\n```python\nfrom contextlib import closing\nimport sqlite3\n\nwith closing(sqlite3.connect(\":memory:\")) as conn:\n    print(conn.execute(\"SELECT 1 + 1\").fetchone())   # (2,)\n# здесь соединение уже закрыто\n```\n\n> Внимание: конструкция `with conn:` (без closing) НЕ закрывает соединение — она управляет транзакцией. Об этом ниже.\n\nПолезные параметры `connect`: `timeout` — сколько секунд ждать, если база заблокирована другим процессом (по умолчанию 5); `isolation_level=None` — режим автофиксации, когда транзакциями вы управляете сами командами `BEGIN`/`COMMIT`.\n\n## Создание базы\nОтдельной команды «создать базу» в SQLite нет: база появляется при первом `connect` к несуществующему файлу, а реальная запись на диск происходит при создании первой таблицы. Проверить, какие таблицы уже есть, можно через служебную таблицу `sqlite_master`:\n\n```python\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\")\nrows = conn.execute(\"SELECT name FROM sqlite_master WHERE type = 'table'\").fetchall()\nprint(rows)   # [('users',)]\n```\n\nПолезные настройки базы задаются командами `PRAGMA`: `PRAGMA foreign_keys = ON` включает проверку внешних ключей (по умолчанию выключена!), `PRAGMA journal_mode = WAL` включает журнал с упреждающей записью — читатели не блокируют писателя.\n\n## Создание таблиц\nТаблицы создаются обычным SQL. Чтобы скрипт можно было запускать повторно, используйте `IF NOT EXISTS`. Несколько команд сразу выполняет `executescript`:\n\n```python\nconn = sqlite3.connect(\":memory:\")\nconn.executescript(\"\"\"\n    PRAGMA foreign_keys = ON;\n    CREATE TABLE IF NOT EXISTS categories (\n        id   INTEGER PRIMARY KEY,\n        name TEXT NOT NULL UNIQUE\n    );\n    CREATE TABLE IF NOT EXISTS products (\n        id          INTEGER PRIMARY KEY,\n        title       TEXT NOT NULL,\n        price       INTEGER NOT NULL CHECK (price >= 0),\n        category_id INTEGER REFERENCES categories(id)\n    );\n\"\"\")\nprint([r[1] for r in conn.execute(\"PRAGMA table_info(products)\")])\n# ['id', 'title', 'price', 'category_id']\n```\n\nТипы в SQLite гибкие: есть классы хранения `NULL`, `INTEGER`, `REAL`, `TEXT`, `BLOB`. Столбец `INTEGER PRIMARY KEY` становится псевдонимом внутреннего `rowid` и заполняется автоматически. Модуль `sqlite3` сам преобразует типы: `int` ↔ INTEGER, `float` ↔ REAL, `str` ↔ TEXT, `bytes` ↔ BLOB, `None` ↔ NULL.\n\n## Execute\nМетод `execute(sql, параметры)` выполняет одну SQL-команду. Значения **всегда** передавайте через параметры, а не через f-строки. Иначе получите SQL-инъекцию и ошибки с кавычками:\n\n```python\nname = \"O'Brien\"\n# ПЛОХО: conn.execute(f\"INSERT INTO users(name) VALUES ('{name}')\")  -> синтаксическая ошибка или инъекция\nconn.execute(\"INSERT INTO users(name) VALUES (?)\", (name,))           # вопросительные знаки\nconn.execute(\"SELECT * FROM users WHERE name = :n\", {\"n\": name})      # именованные параметры\n```\n\nОбратите внимание: параметры передаются **кортежем**, и кортеж из одного элемента пишется с запятой: `(name,)`. Через параметры подставляются только значения — имена таблиц и столбцов так передать нельзя.\n\n`execute` есть и у соединения, и у курсора. `conn.execute(...)` — сокращение: оно создаёт курсор, выполняет запрос и возвращает этот курсор.\n\n## Cursor\nКурсор — объект, который выполняет запросы и позволяет построчно читать результат.\n\n```python\ncur = conn.cursor()\ncur.execute(\"CREATE TABLE nums (n INTEGER)\")\ncur.executemany(\"INSERT INTO nums VALUES (?)\", [(5,), (3,), (8,), (1,)])\ncur.execute(\"SELECT n FROM nums ORDER BY n\")\nprint(cur.fetchone())      # (1,)          — следующая строка или None\nprint(cur.fetchmany(2))    # [(3,), (5,)]  — до 2 следующих строк\nprint(cur.fetchall())      # [(8,)]        — все оставшиеся\nprint(cur.fetchone())      # None          — строк больше нет\n```\n\nКурсор — итерируемый объект, строки можно перебирать в цикле без загрузки всего результата в память:\n\n```python\nfor (n,) in conn.execute(\"SELECT n FROM nums ORDER BY n DESC\"):\n    print(n, end=\" \")      # 8 5 3 1\n```\n\nПолезные атрибуты курсора:\n- `cur.lastrowid` — id последней вставленной строки;\n- `cur.rowcount` — сколько строк затронули `INSERT`/`UPDATE`/`DELETE`;\n- `cur.description` — описание столбцов результата (первый элемент каждого кортежа — имя столбца).\n\nПо умолчанию строки — кортежи. Установите `conn.row_factory = sqlite3.Row`, и к столбцам можно будет обращаться по имени:\n\n```python\nconn.row_factory = sqlite3.Row\nrow = conn.execute(\"SELECT 1 AS id, 'Анна' AS name\").fetchone()\nprint(row[\"name\"], row[0], dict(row))   # Анна 1 {'id': 1, 'name': 'Анна'}\n```\n\n## Executemany\n`executemany(sql, последовательность)` выполняет одну команду для каждого набора параметров. Это короче и намного быстрее цикла с `execute`, так как запрос разбирается один раз.\n\n```python\nitems = [(\"Ручка\", 30), (\"Тетрадь\", 55), (\"Пенал\", 240)]\ncur = conn.executemany(\"INSERT INTO goods(title, price) VALUES (?, ?)\", items)\nprint(cur.rowcount)   # 3\n```\n\nПоследовательностью может быть генератор — данные не обязательно держать в памяти целиком.\n\n## CRUD\nCRUD — четыре базовые операции: Create, Read, Update, Delete. Соберём их вместе:\n\n```python\nimport sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER)\")\n\n# Create\ncur = conn.execute(\"INSERT INTO users(name, age) VALUES (?, ?)\", (\"Анна\", 25))\nprint(cur.lastrowid)                       # 1\nconn.executemany(\"INSERT INTO users(name, age) VALUES (?, ?)\", [(\"Борис\", 31), (\"Вера\", 19)])\n\n# Read\nfor row in conn.execute(\"SELECT id, name, age FROM users WHERE age >= ? ORDER BY age\", (20,)):\n    print(row)                             # (1, 'Анна', 25)  затем  (2, 'Борис', 31)\n\n# Update\ncur = conn.execute(\"UPDATE users SET age = age + 1 WHERE name = ?\", (\"Вера\",))\nprint(cur.rowcount)                        # 1\n\n# Delete\ncur = conn.execute(\"DELETE FROM users WHERE age < ?\", (21,))\nprint(cur.rowcount)                        # 1  (удалена Вера, ей теперь 20)\n\nconn.commit()\nprint(conn.execute(\"SELECT COUNT(*) FROM users\").fetchone()[0])   # 2\n```\n\nПолезный приём SQLite — UPSERT: вставить строку или обновить, если такая уже есть.\n\n```python\nconn.execute(\"CREATE TABLE stock (sku TEXT PRIMARY KEY, qty INTEGER)\")\nsql = \"INSERT INTO stock VALUES (?, ?) ON CONFLICT(sku) DO UPDATE SET qty = qty + excluded.qty\"\nconn.execute(sql, (\"A1\", 5))\nconn.execute(sql, (\"A1\", 3))\nprint(conn.execute(\"SELECT * FROM stock\").fetchall())   # [('A1', 8)]\n```\n\n## Commit\nМодуль `sqlite3` по умолчанию сам открывает транзакцию перед `INSERT`, `UPDATE`, `DELETE` и `REPLACE`. Изменения становятся постоянными только после `conn.commit()`. Если закрыть соединение без `commit()`, изменения пропадут.\n\n```python\nconn = sqlite3.connect(\"data.db\")\nconn.execute(\"INSERT INTO users(name) VALUES (?)\", (\"Глеб\",))\nprint(conn.in_transaction)   # True — транзакция открыта\nconn.commit()\nprint(conn.in_transaction)   # False\nconn.close()\n```\n\nЧастая ошибка новичков — забыть `commit()`: в своей программе данные видны (то же соединение), а после перезапуска их нет.\n\n## Rollback\n`conn.rollback()` отменяет все изменения с начала текущей транзакции.\n\n```python\nconn.execute(\"DELETE FROM users\")             # ой!\nconn.rollback()                               # отменяем\nprint(conn.execute(\"SELECT COUNT(*) FROM users\").fetchone()[0])   # прежнее число строк\n```\n\nОшибки SQL выбрасывают исключения: нарушение `UNIQUE`, `NOT NULL`, `CHECK` или внешнего ключа — `sqlite3.IntegrityError`, синтаксическая ошибка или отсутствующая таблица — `sqlite3.OperationalError`. Обычно их ловят и откатывают транзакцию:\n\n```python\ntry:\n    conn.execute(\"INSERT INTO users(name) VALUES (NULL)\")\n    conn.commit()\nexcept sqlite3.IntegrityError as e:\n    conn.rollback()\n    print(\"Ошибка:\", e)   # Ошибка: NOT NULL constraint failed: users.name\n```\n\n## Transactions\nСамый удобный способ управлять транзакцией — использовать соединение как контекстный менеджер. При успешном выходе из блока выполняется `commit()`, при исключении — `rollback()`, а исключение пробрасывается дальше.\n\n```python\nconn.execute(\"CREATE TABLE acc (id INTEGER PRIMARY KEY, balance INTEGER CHECK (balance >= 0))\")\nconn.executemany(\"INSERT INTO acc VALUES (?, ?)\", [(1, 100), (2, 50)])\nconn.commit()\n\ndef transfer(src, dst, amount):\n    try:\n        with conn:                                   # транзакция\n            conn.execute(\"UPDATE acc SET balance = balance + ? WHERE id = ?\", (amount, dst))\n            conn.execute(\"UPDATE acc SET balance = balance - ? WHERE id = ?\", (amount, src))\n        return \"OK\"\n    except sqlite3.IntegrityError:\n        return \"отказ\"\n\nprint(transfer(1, 2, 70))    # OK\nprint(transfer(1, 2, 70))    # отказ — у счёта 1 осталось 30, CHECK не пропустил\nprint(conn.execute(\"SELECT * FROM acc\").fetchall())   # [(1, 30), (2, 120)]\n```\n\nВо втором переводе первая команда (зачисление) успела выполниться, но откат вернул всё как было — в этом и есть атомарность.\n\nЕсли нужен полный ручной контроль, откройте соединение с `isolation_level=None` и пишите `BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT` сами. Пакетная загрузка в одной транзакции многократно быстрее, чем фиксация после каждой строки: при записи в файл каждая фиксация — это синхронизация с диском.\n\n> В Python 3.12 появился параметр autocommit у connect, который делает поведение транзакций полностью соответствующим PEP 249; старый isolation_level по-прежнему работает.\n\n## SQLite Indexes\nИндексы в SQLite создаются стандартной командой. Проверить, используется ли индекс, помогает `EXPLAIN QUERY PLAN` — его результат можно прочитать прямо из Python (последний столбец — текстовое описание шага):\n\n```python\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, city TEXT)\")\nq = \"EXPLAIN QUERY PLAN SELECT id FROM users WHERE email = ?\"\nprint(conn.execute(q, (\"a@x.ru\",)).fetchall()[0][-1])\n# SCAN users\nconn.execute(\"CREATE UNIQUE INDEX idx_users_email ON users(email)\")\nprint(conn.execute(q, (\"a@x.ru\",)).fetchall()[0][-1])\n# SEARCH users USING COVERING INDEX idx_users_email (email=?)\n```\n\nСписок индексов таблицы — `PRAGMA index_list(users)`, столбцы индекса — `PRAGMA index_info(idx_users_email)`. После загрузки больших объёмов данных выполните `ANALYZE` — SQLite соберёт статистику и будет лучше выбирать индексы. Помните, что каждый индекс замедляет вставку, поэтому при массовом импорте иногда выгоднее создать индексы после загрузки.\n\n## SQLite Backup\nПоскольку база — это один файл, его можно просто скопировать, но только когда к базе никто не пишет, иначе копия окажется повреждённой. Надёжный способ сделать копию работающей базы — метод `Connection.backup`, использующий онлайн-API резервного копирования SQLite:\n\n```python\nsrc = sqlite3.connect(\":memory:\")\nsrc.execute(\"CREATE TABLE t (x INTEGER)\")\nsrc.executemany(\"INSERT INTO t VALUES (?)\", [(1,), (2,), (3,)])\nsrc.commit()\n\ndst = sqlite3.connect(\":memory:\")       # на практике: sqlite3.connect(\"backup.db\")\nsrc.backup(dst)                         # полная копия\nsrc.execute(\"DELETE FROM t\")\nsrc.commit()\nprint(src.execute(\"SELECT COUNT(*) FROM t\").fetchone()[0])   # 0\nprint(dst.execute(\"SELECT COUNT(*) FROM t\").fetchone()[0])   # 3 — копия не изменилась\n```\n\nУ `backup` есть параметры `pages` (сколько страниц копировать за шаг) и `progress` (функция, вызываемая после каждого шага) — это позволяет копировать большую базу частями, не блокируя её надолго. Ещё два способа: `conn.iterdump()` выдаёт SQL-скрипт (команды `CREATE` и `INSERT`), по которому базу можно восстановить, а команда `VACUUM INTO 'copy.db'` создаёт сжатую копию базы.\n\n```python\nfor line in src.iterdump():\n    print(line)\n# BEGIN TRANSACTION;\n# CREATE TABLE t (x INTEGER);\n# COMMIT;\n```\n\n## Типичные ошибки\n- Подстановка значений через f-строки вместо `?` — SQL-инъекции.\n- Забытый `commit()` — данные пропадают после перезапуска.\n- Ожидание, что `with conn:` закроет соединение (на самом деле только фиксирует транзакцию).\n- Забытая запятая в кортеже из одного параметра: `(name)` — это просто строка, а не кортеж.\n- Выключенные внешние ключи: без `PRAGMA foreign_keys = ON` ссылки не проверяются.\n- Одно соединение из нескольких потоков: по умолчанию `sqlite3` это запрещает (`check_same_thread`).\n\n## Итоги\n- `sqlite3.connect()` открывает (и при необходимости создаёт) базу; `\":memory:\"` — база в памяти.\n- `execute` — одна команда, `executemany` — много наборов параметров, `executescript` — несколько команд.\n- Курсор читает результат: `fetchone`, `fetchmany`, `fetchall` или цикл `for`.\n- Изменения фиксируются `commit()` и отменяются `rollback()`; `with conn:` делает это автоматически.\n- `EXPLAIN QUERY PLAN` показывает, работает ли индекс; `backup()` и `iterdump()` создают копию базы.\n",
    "tasks": [
      {
        "q": "Создайте базу SQLite в памяти (sqlite3.connect(\":memory:\")) и таблицу users(id INTEGER PRIMARY KEY, name TEXT, age INTEGER). Добавьте в неё пользователей из ввода — каждого отдельным вызовом execute с параметрами «?» (не вставляйте значения в текст запроса). Затем двумя запросами SELECT узнайте число строк и список взрослых.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50) — количество пользователей. Далее n строк вида «имя возраст»: имя — одно слово, возраст — целое число от 0 до 120.\n\nВыходные данные:\nВ первой строке — количество строк в таблице users (то есть n). Затем имена пользователей, у которых возраст 18 или больше, по одному в строке, в алфавитном порядке (ORDER BY name). Если взрослых нет, выводится только первая строка.",
        "lang": "python",
        "starter": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\n# создайте таблицу users\nn = int(input())\n",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)\")\nn = int(input())\nfor _ in range(n):\n    name, age = input().split()\n    conn.execute(\"INSERT INTO users(name, age) VALUES (?, ?)\", (name, int(age)))\nconn.commit()\nprint(conn.execute(\"SELECT COUNT(*) FROM users\").fetchone()[0])\nfor (name,) in conn.execute(\"SELECT name FROM users WHERE age >= ? ORDER BY name\", (18,)):\n    print(name)",
        "method": "Значения передаются отдельно от текста запроса — через «?» и кортеж параметров, поэтому кавычки в данных не сломают SQL. fetchone()[0] достаёт единственное значение из результата COUNT(*). Курсор, который возвращает execute, можно сразу перебирать циклом for; каждая строка — кортеж, поэтому распаковываем (name,).",
        "tests": [
          {
            "input": "4\nВера 17\nАнна 25\nБорис 18\nГлеб 40",
            "expected": "4\nАнна\nБорис\nГлеб"
          },
          {
            "input": "1\nДина 10",
            "expected": "1"
          },
          {
            "input": "3\nOBrien 33\nZed 18\nAl 99",
            "expected": "3\nAl\nOBrien\nZed"
          }
        ]
      },
      {
        "q": "Склад: загрузите товары в таблицу ОДНИМ вызовом executemany и посчитайте итоги запросами SQL.\n\nСоздайте в памяти таблицу goods(title TEXT, price INTEGER, qty INTEGER), соберите все строки ввода в список кортежей и вставьте их одним conn.executemany(…).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк вида «название цена количество»: название — одно слово, цена и количество — целые числа (от 0 до 100000).\n\nВыходные данные:\nТри строки:\n1) общее количество единиц товара — сумма qty по всем строкам;\n2) общая стоимость склада — сумма price * qty по всем строкам;\n3) название товара с самой высокой ценой price (если таких несколько — первое по алфавиту).",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE goods (title TEXT, price INTEGER, qty INTEGER)\")\nn = int(input())\nrows = []\nfor _ in range(n):\n    title, price, qty = input().split()\n    rows.append((title, int(price), int(qty)))\nconn.executemany(\"INSERT INTO goods VALUES (?, ?, ?)\", rows)\ntotal_qty, total_cost = conn.execute(\"SELECT SUM(qty), SUM(price * qty) FROM goods\").fetchone()\nprint(total_qty)\nprint(total_cost)\nprint(conn.execute(\"SELECT title FROM goods ORDER BY price DESC, title LIMIT 1\").fetchone()[0])",
        "method": "executemany принимает SQL-команду и список кортежей параметров и выполняет вставку для каждого кортежа — быстрее и короче цикла. Агрегаты SUM считаем в SQL; fetchone() возвращает кортеж из двух значений, который удобно распаковать. Для «самого дорогого» сортируем по цене по убыванию, а при равенстве — по названию.",
        "tests": [
          {
            "input": "3\nручка 30 100\nпенал 240 5\nтетрадь 55 40",
            "expected": "145\n6400\nпенал"
          },
          {
            "input": "1\nглобус 700 2",
            "expected": "2\n1400\nглобус"
          },
          {
            "input": "4\nb 10 1\na 10 2\nc 5 10\nd 1 0",
            "expected": "13\n80\na"
          }
        ]
      },
      {
        "q": "CRUD-справочник контактов. Создайте в памяти таблицу contacts(name TEXT PRIMARY KEY, phone TEXT) и выполняйте команды из ввода через INSERT, UPDATE и DELETE. Узнать, изменила ли команда UPDATE или DELETE хоть одну строку, можно по cursor.rowcount (0 — ни одной).\n\nВходные данные:\nНесколько строк-команд, последняя строка — END. Команды:\n- «ADD имя телефон» — добавить контакт (такого имени ещё нет);\n- «UPD имя телефон» — заменить телефон у контакта;\n- «DEL имя» — удалить контакт.\nИмя и телефон — одно слово без пробелов.\n\nВыходные данные:\nВо время работы: если UPD или DEL не нашли контакт (rowcount равен 0), сразу выведите строку «нет: имя». После END выведите все контакты в алфавитном порядке имён, по одному в строке, в формате «имя: телефон». Если контактов не осталось, выведите одно слово «пусто».",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE contacts (name TEXT PRIMARY KEY, phone TEXT)\")\nwhile True:\n    parts = input().split()\n    if parts[0] == \"END\":\n        break\n    cmd, name = parts[0], parts[1]\n    if cmd == \"ADD\":\n        conn.execute(\"INSERT INTO contacts VALUES (?, ?)\", (name, parts[2]))\n    elif cmd == \"UPD\":\n        cur = conn.execute(\"UPDATE contacts SET phone = ? WHERE name = ?\", (parts[2], name))\n        if cur.rowcount == 0:\n            print(\"нет:\", name)\n    elif cmd == \"DEL\":\n        cur = conn.execute(\"DELETE FROM contacts WHERE name = ?\", (name,))\n        if cur.rowcount == 0:\n            print(\"нет:\", name)\nconn.commit()\nrows = conn.execute(\"SELECT name, phone FROM contacts ORDER BY name\").fetchall()\nif not rows:\n    print(\"пусто\")\nfor name, phone in rows:\n    print(f\"{name}: {phone}\")",
        "method": "Каждая команда — одна SQL-операция: INSERT, UPDATE или DELETE. Атрибут rowcount курсора показывает, сколько строк затронула команда; 0 означает, что контакта с таким именем нет. Обратите внимание на кортеж из одного элемента (name,) — без запятой это была бы просто строка.",
        "tests": [
          {
            "input": "ADD Анна 111\nADD Борис 222\nUPD Анна 333\nDEL Глеб\nEND",
            "expected": "нет: Глеб\nАнна: 333\nБорис: 222"
          },
          {
            "input": "ADD Вера 1\nDEL Вера\nUPD Вера 2\nEND",
            "expected": "нет: Вера\nпусто"
          },
          {
            "input": "ADD Яна 5\nADD Ася 7\nUPD Ася 8\nEND",
            "expected": "Ася: 8\nЯна: 5"
          }
        ]
      },
      {
        "q": "Курсор: прочитайте результат одного запроса частями методами fetchone, fetchmany и fetchall.\n\nСохраните числа в таблицу nums(n INTEGER) в памяти, создайте курсор conn.cursor() и выполните на нём запрос «SELECT n FROM nums ORDER BY n DESC». Дальше читайте только из этого курсора: каждый вызов fetch… продолжает с того места, где остановился предыдущий.\n\nВходные данные:\nПервая строка — целые числа через пробел (от 2 до 50 чисел). Вторая строка — целое число k (от 0 до количества чисел минус 1).\n\nВыходные данные:\nТри строки:\n1) первое (самое большое) число — результат fetchone();\n2) следующие k чисел через пробел — результат fetchmany(k) (при k = 0 строка пустая);\n3) количество оставшихся строк — len(fetchall()).",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE nums (n INTEGER)\")\nnums = [(int(x),) for x in input().split()]\nk = int(input())\nconn.executemany(\"INSERT INTO nums VALUES (?)\", nums)\ncur = conn.cursor()\ncur.execute(\"SELECT n FROM nums ORDER BY n DESC\")\nprint(cur.fetchone()[0])\nprint(\" \".join(str(r[0]) for r in cur.fetchmany(k)))\nprint(len(cur.fetchall()))",
        "method": "Курсор запоминает позицию в результате. fetchone() берёт одну следующую строку, fetchmany(k) — до k следующих строк (меньше, если строк не хватает), fetchall() — все оставшиеся. Каждая строка — кортеж, поэтому число достаём индексом [0].",
        "tests": [
          {
            "input": "5 3 8 1 9 2\n3",
            "expected": "9\n8 5 3\n2"
          },
          {
            "input": "4 7\n5",
            "expected": "7\n4\n0"
          },
          {
            "input": "10 20 30\n1",
            "expected": "30\n20\n1"
          }
        ]
      },
      {
        "q": "Доступ к столбцам по именам: установите conn.row_factory = sqlite3.Row — тогда к значениям строки можно обращаться как row['name'].\n\nСоздайте в памяти таблицу cities(name TEXT, population INTEGER, region TEXT), загрузите в неё города из ввода и выберите города с населением больше 1000000, по убыванию населения.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк вида «город население регион»: город и регион — по одному слову, население — целое число.\n\nВыходные данные:\nПо одной строке на каждый подходящий город (население строго больше 1000000), от большего населения к меньшему, в формате «город (регион): население», например «Казань (Татарстан): 1300000». Если таких городов нет, выведите одно слово «нет».",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.row_factory = sqlite3.Row\nconn.execute(\"CREATE TABLE cities (name TEXT, population INTEGER, region TEXT)\")\nn = int(input())\nrows = [input().split() for _ in range(n)]\nconn.executemany(\"INSERT INTO cities VALUES (?, ?, ?)\", [(c, int(p), r) for c, p, r in rows])\nfound = conn.execute(\"SELECT * FROM cities WHERE population > ? ORDER BY population DESC\", (1000000,)).fetchall()\nif not found:\n    print(\"нет\")\nfor row in found:\n    print(f\"{row['name']} ({row['region']}): {row['population']}\")",
        "method": "Фабрика строк sqlite3.Row позволяет обращаться к столбцу и по индексу, и по имени: row['name']. Это делает код понятнее и устойчивее к изменению порядка столбцов в SELECT. Число из ввода приводим к int, чтобы сравнение и сортировка были числовыми.",
        "tests": [
          {
            "input": "3\nКазань 1300000 Татарстан\nСочи 450000 Краснодарский\nПермь 1030000 Пермский",
            "expected": "Казань (Татарстан): 1300000\nПермь (Пермский): 1030000"
          },
          {
            "input": "1\nТверь 400000 Тверской",
            "expected": "нет"
          },
          {
            "input": "2\nНовосибирск 1600000 Новосибирский\nОмск 1100000 Омский",
            "expected": "Новосибирск (Новосибирский): 1600000\nОмск (Омский): 1100000"
          }
        ]
      },
      {
        "q": "Транзакции: переводы между счетами, где неудачный перевод откатывается целиком.\n\nСоздайте в памяти таблицу acc(id INTEGER PRIMARY KEY, balance INTEGER CHECK (balance >= 0)) — ограничение CHECK не даёт балансу стать отрицательным. Каждый перевод выполняйте в блоке «with conn:» в таком порядке: сначала зачисление получателю (UPDATE … balance + сумма), потом списание у отправителя (UPDATE … balance − сумма). Если списание нарушает CHECK, возникает sqlite3.IntegrityError и блок with откатывает весь перевод, включая уже сделанное зачисление. Поймайте исключение через try/except.\n\nВходные данные:\nПервая строка — начальные балансы счетов 1, 2, 3, … через пробел (целые числа ≥ 0). Далее строки переводов вида «откуда куда сумма» (три целых числа: номера существующих счетов и сумма ≥ 0), последняя строка — END. Переводов может не быть.\n\nВыходные данные:\nДве строки:\n1) число успешных переводов и число неуспешных через пробел;\n2) итоговые балансы всех счетов через пробел в порядке id.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE acc (id INTEGER PRIMARY KEY, balance INTEGER CHECK (balance >= 0))\")\nbalances = [int(x) for x in input().split()]\nconn.executemany(\"INSERT INTO acc VALUES (?, ?)\", list(enumerate(balances, start=1)))\nconn.commit()\nok = fail = 0\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    src, dst, amount = map(int, line.split())\n    try:\n        with conn:\n            conn.execute(\"UPDATE acc SET balance = balance + ? WHERE id = ?\", (amount, dst))\n            conn.execute(\"UPDATE acc SET balance = balance - ? WHERE id = ?\", (amount, src))\n        ok += 1\n    except sqlite3.IntegrityError:\n        fail += 1\nprint(ok, fail)\nprint(\" \".join(str(b) for (b,) in conn.execute(\"SELECT balance FROM acc ORDER BY id\")))",
        "method": "Соединение как контекстный менеджер: при нормальном выходе из блока with выполняется commit(), при исключении — rollback(), а исключение летит дальше, где мы его ловим. Поэтому уже выполненное зачисление получателю отменяется, если списание у отправителя нарушило CHECK, — деньги не появляются из ниоткуда.",
        "tests": [
          {
            "input": "100 50 0\n1 2 70\n1 3 70\n2 3 120\nEND",
            "expected": "2 1\n30 0 120"
          },
          {
            "input": "10\nEND",
            "expected": "0 0\n10"
          },
          {
            "input": "5 5\n1 2 5\n2 1 11\n2 1 10\n1 2 0\nEND",
            "expected": "3 1\n10 0"
          }
        ]
      },
      {
        "q": "Rollback: сохраняйте пакеты оценок целиком или отменяйте их полностью.\n\nСоздайте в памяти таблицу marks(student TEXT, mark INTEGER). Для каждого пакета вставляйте оценки по одной, проверяя каждую перед вставкой. Если все оценки пакета от 1 до 5 — вызовите conn.commit(). Как только встретилась неверная оценка, остановите пакет и вызовите conn.rollback() — уже вставленные записи этого пакета исчезнут.\n\nВходные данные:\nНесколько строк-пакетов, последняя строка — END. В каждом пакете — оценки через пробел в виде «имя:оценка» (имя — одно слово, оценка — целое число, может быть любым, например 0 или 7).\n\nВыходные данные:\nПосле каждого пакета — строка OK (пакет сохранён) или ROLLBACK (пакет отменён). В конце ещё одна строка: число сохранённых оценок и их среднее с двумя знаками после запятой через пробел (например «3 3.67»). Если сохранённых оценок нет, выведите «0 -».",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE marks (student TEXT, mark INTEGER)\")\nconn.commit()\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    good = True\n    for item in line.split():\n        name, mark = item.split(\":\")\n        mark = int(mark)\n        if not 1 <= mark <= 5:\n            good = False\n            break\n        conn.execute(\"INSERT INTO marks VALUES (?, ?)\", (name, mark))\n    if good:\n        conn.commit()\n        print(\"OK\")\n    else:\n        conn.rollback()\n        print(\"ROLLBACK\")\ncnt, avg = conn.execute(\"SELECT COUNT(*), AVG(mark) FROM marks\").fetchone()\nprint(f\"{cnt} {avg:.2f}\" if cnt else \"0 -\")",
        "method": "Модуль sqlite3 сам открывает транзакцию перед первым INSERT. commit() фиксирует пакет, rollback() отменяет все вставки с начала транзакции — то есть ровно записи текущего пакета, ведь предыдущий уже зафиксирован. AVG вычисляется в SQL; при пустой таблице COUNT(*) равен 0, а AVG — None.",
        "tests": [
          {
            "input": "анна:5 борис:4\nвера:3 глеб:7 дина:5\nеля:2\nEND",
            "expected": "OK\nROLLBACK\nOK\n3 3.67"
          },
          {
            "input": "а:0\nEND",
            "expected": "ROLLBACK\n0 -"
          },
          {
            "input": "x:5 y:5 z:4\nq:1\nw:6 e:5\nEND",
            "expected": "OK\nOK\nROLLBACK\n4 3.75"
          }
        ]
      },
      {
        "q": "Индексы и EXPLAIN QUERY PLAN: узнайте, использует ли SQLite индекс для поиска по разным столбцам.\n\nСоздайте в памяти таблицу users(id INTEGER PRIMARY KEY, email TEXT, city TEXT, age INTEGER) и индекс idx_users_email по столбцу email. Для каждого столбца из ввода выполните «EXPLAIN QUERY PLAN SELECT * FROM users WHERE столбец = ?» (с любым значением параметра) и посмотрите на текст плана — последний элемент первой строки результата. Если в нём есть слово INDEX или слова PRIMARY KEY (поиск по id идёт через первичный ключ), поиск идёт по индексу, иначе — полный просмотр (SCAN).\n\nВходные данные:\nНесколько строк, в каждой — имя одного столбца таблицы users (id, email, city или age). Последняя строка — END.\n\nВыходные данные:\nДля каждого столбца в порядке ввода — строка «столбец: index» или «столбец: scan». Последняя строка — имена индексов таблицы из «PRAGMA index_list(users)» (второй элемент каждой строки результата) через пробел в алфавитном порядке.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, city TEXT, age INTEGER)\")\nconn.execute(\"CREATE INDEX idx_users_email ON users(email)\")\nwhile True:\n    col = input()\n    if col == \"END\":\n        break\n    plan = conn.execute(f\"EXPLAIN QUERY PLAN SELECT * FROM users WHERE {col} = ?\", (1,)).fetchall()\n    detail = plan[0][-1]\n    print(f\"{col}: {'index' if 'INDEX' in detail or 'PRIMARY KEY' in detail else 'scan'}\")\nnames = sorted(row[1] for row in conn.execute(\"PRAGMA index_list(users)\"))\nprint(\" \".join(names))",
        "method": "Поиск по email использует индекс (SEARCH ... USING INDEX), по city и age индексов нет — SQLite перебирает таблицу (SCAN). Поиск по id идёт по первичному ключу — в описании будет «INTEGER PRIMARY KEY», это тоже индексный поиск, поэтому проверяем оба варианта. Имя столбца подставлено в текст запроса f-строкой только потому, что через параметры передаются лишь значения, а не имена; в реальном коде такое имя нужно сверять со списком допустимых.",
        "tests": [
          {
            "input": "email\ncity\nEND",
            "expected": "email: index\ncity: scan\nidx_users_email"
          },
          {
            "input": "age\nid\nEND",
            "expected": "age: scan\nid: index\nidx_users_email"
          },
          {
            "input": "city\nemail\nage\nEND",
            "expected": "city: scan\nemail: index\nage: scan\nidx_users_email"
          }
        ]
      },
      {
        "q": "UPSERT: посчитайте, сколько раз встречается каждое слово, силами SQLite.\n\nСоздайте в памяти таблицу freq(word TEXT PRIMARY KEY, cnt INTEGER). Для каждого слова выполните «INSERT INTO freq VALUES (?, 1) ON CONFLICT(word) DO UPDATE SET cnt = cnt + 1»: новое слово вставляется со счётчиком 1, а повторное увеличивает счётчик на 1.\n\nВходные данные:\nОдна строка текста: слова через пробел (только буквы, без знаков препинания). Перед подсчётом приведите все слова к нижнему регистру (THE и the — одно слово).\n\nВыходные данные:\nСначала до трёх строк — самые частые слова в формате «слово количество», от большего количества к меньшему, при равенстве — по алфавиту (если разных слов меньше трёх — выведите все). Последняя строка — число разных слов.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE freq (word TEXT PRIMARY KEY, cnt INTEGER)\")\nsql = \"INSERT INTO freq VALUES (?, 1) ON CONFLICT(word) DO UPDATE SET cnt = cnt + 1\"\nconn.executemany(sql, [(w,) for w in input().lower().split()])\nfor word, cnt in conn.execute(\"SELECT word, cnt FROM freq ORDER BY cnt DESC, word LIMIT 3\"):\n    print(word, cnt)\nprint(conn.execute(\"SELECT COUNT(*) FROM freq\").fetchone()[0])",
        "method": "ON CONFLICT(word) срабатывает, когда вставка нарушает первичный ключ: вместо ошибки выполняется DO UPDATE и счётчик увеличивается. executemany прогоняет команду для каждого слова. Сортировка ORDER BY cnt DESC, word с LIMIT 3 даёт тройку лидеров с однозначным порядком.",
        "tests": [
          {
            "input": "the cat and the dog and THE bird",
            "expected": "the 3\nand 2\nbird 1\n5"
          },
          {
            "input": "Один",
            "expected": "один 1\n1"
          },
          {
            "input": "a b c d e a b c a b a",
            "expected": "a 4\nb 3\nc 2\n5"
          }
        ]
      },
      {
        "q": "Резервная копия базы: метод backup копирует всю базу в другое соединение.\n\n1) Создайте базу src в памяти с таблицей notes(id INTEGER PRIMARY KEY, text TEXT), добавьте в неё все строки ввода как заметки и вызовите src.commit().\n2) Создайте вторую базу dst в памяти и сделайте копию: src.backup(dst).\n3) В src удалите все заметки, у которых длина текста меньше 5 символов (функция SQL length(text)), и снова вызовите commit.\n\nВходные данные:\nНесколько строк — тексты заметок (любые символы, могут быть пробелы), последняя строка — END. Хотя бы одна заметка есть.\n\nВыходные данные:\nДве строки:\n1) число заметок в src и число заметок в dst через пробел;\n2) первая строка, которую выдаёт src.iterdump() (генератор SQL-команд для восстановления базы) — next(iter(src.iterdump())).",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nsrc = sqlite3.connect(\":memory:\")\nsrc.execute(\"CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)\")\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    src.execute(\"INSERT INTO notes(text) VALUES (?)\", (line,))\nsrc.commit()\ndst = sqlite3.connect(\":memory:\")\nsrc.backup(dst)\nsrc.execute(\"DELETE FROM notes WHERE length(text) < 5\")\nsrc.commit()\na = src.execute(\"SELECT COUNT(*) FROM notes\").fetchone()[0]\nb = dst.execute(\"SELECT COUNT(*) FROM notes\").fetchone()[0]\nprint(a, b)\nprint(next(iter(src.iterdump())))",
        "method": "backup() копирует всю базу постранично в другое соединение — так безопасно копируют даже работающую базу. Копия независима: последующие изменения src её не затрагивают. iterdump() выдаёт SQL-скрипт для восстановления базы; первой строкой всегда идёт BEGIN TRANSACTION;.",
        "tests": [
          {
            "input": "купить хлеб\nок\nпозвонить маме\nEND",
            "expected": "2 3\nBEGIN TRANSACTION;"
          },
          {
            "input": "a\nb\nEND",
            "expected": "0 2\nBEGIN TRANSACTION;"
          },
          {
            "input": "длинная заметка\nEND",
            "expected": "1 1\nBEGIN TRANSACTION;"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Что произойдёт при вызове sqlite3.connect(\"shop.db\"), если файла shop.db нет?",
        "o": [
          "Будет выброшено исключение FileNotFoundError",
          "Файл базы будет создан",
          "Будет открыта база в памяти",
          "Нужно сначала выполнить CREATE DATABASE"
        ],
        "a": 1,
        "e": "SQLite создаёт файл базы при подключении к несуществующему пути. Команды CREATE DATABASE в SQLite нет."
      },
      {
        "q": "Как правильно передать значение в запрос?",
        "o": [
          "f\"SELECT * FROM users WHERE name = '{name}'\"",
          "\"SELECT * FROM users WHERE name = ?\" и кортеж (name,)",
          "\"SELECT * FROM users WHERE name = \" + name",
          "\"SELECT * FROM users WHERE name = %s\" % name"
        ],
        "a": 1,
        "e": "Параметры «?» защищают от SQL-инъекций и проблем с кавычками; кортеж из одного элемента пишется с запятой."
      },
      {
        "q": "Что вернёт cur.fetchone(), если строк в результате больше нет?",
        "o": [
          "Пустой кортеж ()",
          "Пустой список []",
          "None",
          "Исключение StopIteration"
        ],
        "a": 2,
        "e": "fetchone() возвращает следующую строку или None, когда строки закончились."
      },
      {
        "q": "Чем executemany отличается от execute?",
        "o": [
          "Выполняет одну команду для каждого набора параметров из последовательности",
          "Выполняет несколько разных SQL-команд, разделённых «;»",
          "Работает только с SELECT",
          "Возвращает сразу все строки результата"
        ],
        "a": 0,
        "e": "Несколько разных команд выполняет executescript, а executemany повторяет одну команду с разными параметрами."
      },
      {
        "q": "Программа вставила строки, но после перезапуска их нет. Наиболее вероятная причина?",
        "o": [
          "Не был вызван conn.commit()",
          "Не был вызван cursor.close()",
          "SQLite не сохраняет данные между запусками",
          "Строки были вставлены через executemany"
        ],
        "a": 0,
        "e": "Модуль sqlite3 открывает транзакцию перед INSERT; без commit() изменения теряются при закрытии соединения."
      },
      {
        "q": "Что делает конструкция with conn: ... для соединения sqlite3?",
        "o": [
          "Закрывает соединение по выходу из блока",
          "Фиксирует транзакцию при успехе и откатывает при исключении; соединение остаётся открытым",
          "Создаёт новую базу в памяти",
          "Блокирует базу для других процессов навсегда"
        ],
        "a": 1,
        "e": "Для закрытия используют conn.close() или contextlib.closing."
      },
      {
        "q": "Какое исключение будет при нарушении ограничения UNIQUE?",
        "o": [
          "sqlite3.OperationalError",
          "ValueError",
          "sqlite3.IntegrityError",
          "KeyError"
        ],
        "a": 2,
        "e": "Нарушения UNIQUE, NOT NULL, CHECK и внешних ключей — IntegrityError; синтаксические ошибки и отсутствующие таблицы — OperationalError."
      },
      {
        "q": "Как узнать id только что вставленной строки?",
        "o": [
          "cur.rowcount",
          "cur.description",
          "conn.total_changes",
          "cur.lastrowid"
        ],
        "a": 3,
        "e": "lastrowid — rowid последней вставленной строки; rowcount — число затронутых строк."
      },
      {
        "q": "Что означает строка плана «SEARCH users USING INDEX idx_users_email (email=?)»?",
        "o": [
          "Таблица перебирается целиком",
          "Для поиска используется индекс по email",
          "Индекс будет создан автоматически",
          "Запрос содержит ошибку"
        ],
        "a": 1,
        "e": "SEARCH ... USING INDEX — поиск по индексу; SCAN — полный перебор таблицы."
      },
      {
        "q": "Как безопасно сделать копию базы SQLite, с которой сейчас работает приложение?",
        "o": [
          "Скопировать файл командой cp в любой момент",
          "Выполнить DROP DATABASE и создать заново",
          "Использовать метод conn.backup(другое_соединение)",
          "Вызвать conn.commit() дважды"
        ],
        "a": 2,
        "e": "Онлайн-API backup копирует согласованное состояние базы; простое копирование файла во время записи может дать повреждённую копию."
      }
    ]
  },
  {
    "id": "databases-90-1",
    "body": "До сих пор мы писали SQL вручную и получали из базы кортежи. В реальных приложениях данные — это объекты: пользователь, заказ, статья. ORM (Object-Relational Mapping, объектно-реляционное отображение) связывает таблицы базы с классами языка программирования. В этом уроке разберём идею ORM и самую популярную ORM-библиотеку Python — SQLAlchemy (версии 2.x): её уровни Core и ORM, объекты Engine, Connection и Session, описание моделей и связей «один к одному» и «один ко многим».\n\n> SQLAlchemy — сторонний пакет (pip install sqlalchemy). Примеры с ней в теории можно запускать у себя на компьютере. Автопроверяемые задачи урока используют только стандартную библиотеку (sqlite3), но моделируют те же механизмы, которые ORM выполняет «под капотом».\n\n## ORM Concepts\nORM решает проблему «несоответствия моделей» (object-relational impedance mismatch): в базе — таблицы, строки и внешние ключи, в коде — классы, объекты и ссылки между ними. ORM берёт на себя преобразование:\n\n- **класс ↔ таблица**: класс `User` описывает таблицу `users`;\n- **атрибут ↔ столбец**: `user.name` — столбец `name`;\n- **объект ↔ строка**: каждый экземпляр соответствует одной строке;\n- **ссылка ↔ внешний ключ**: `post.author` вместо `posts.author_id`.\n\nБез ORM мы вручную превращаем кортежи в объекты:\n\n```python\nimport sqlite3\nfrom dataclasses import dataclass\n\n@dataclass\nclass User:\n    id: int\n    name: str\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\")\nconn.execute(\"INSERT INTO users(name) VALUES ('Анна')\")\nusers = [User(*row) for row in conn.execute(\"SELECT id, name FROM users\")]\nprint(users)   # [User(id=1, name='Анна')]\n```\n\nORM делает это автоматически и добавляет многое другое: генерацию SQL, отслеживание изменённых объектов (unit of work), кэш загруженных объектов (identity map), загрузку связанных объектов, транзакции.\n\nПлюсы ORM:\n- меньше однотипного кода, работа с привычными объектами;\n- защита от SQL-инъекций (параметры подставляются автоматически);\n- переносимость между СУБД (SQLite в тестах, PostgreSQL в продакшене);\n- интеграция с миграциями, валидацией, фреймворками.\n\nМинусы:\n- скрытый SQL: легко написать код, который делает сотни запросов (проблема N+1, разберём в следующем уроке);\n- сложные отчёты и аналитику проще и быстрее написать на чистом SQL;\n- ещё один слой абстракции, который нужно изучить.\n\nШаблоны, на которых построены ORM: **Active Record** (объект сам умеет себя сохранять: `user.save()` — Django ORM, Peewee) и **Data Mapper** (отдельный объект-«сессия» сохраняет объекты: `session.add(user)` — SQLAlchemy).\n\n## SQLAlchemy\nSQLAlchemy — библиотека из двух уровней:\n- **Core** — построитель SQL-выражений и слой работы с соединениями. Вы пишете запросы в виде Python-выражений, но мыслите таблицами и строками;\n- **ORM** — построен поверх Core; вы работаете с классами и объектами.\n\nОбе части используют общий фундамент — **Engine** (пул соединений и диалект конкретной СУБД). Адрес базы задаётся URL: `sqlite:///shop.db`, `sqlite+pysqlite:///:memory:`, `postgresql+psycopg://user:pass@host/db`.\n\n## Engine\n`Engine` — точка входа: знает, к какой базе подключаться, через какой драйвер, и держит пул соединений. Обычно создаётся один раз на всё приложение.\n\n```python\nfrom sqlalchemy import create_engine\n\nengine = create_engine(\"sqlite+pysqlite:///:memory:\", echo=True)\n# echo=True печатает весь сгенерированный SQL — очень полезно при изучении\n```\n\nСам `create_engine` к базе не подключается — соединение открывается при первой необходимости.\n\n## Connection\n`Connection` — одно соединение с базой, полученное у Engine. Через него выполняют запросы Core или текстовый SQL. В SQLAlchemy 2.x изменения нужно фиксировать явно.\n\n```python\nfrom sqlalchemy import text\n\nwith engine.connect() as conn:                       # соединение берётся из пула\n    conn.execute(text(\"CREATE TABLE t (x INTEGER)\"))\n    conn.execute(text(\"INSERT INTO t VALUES (:x)\"), [{\"x\": 1}, {\"x\": 2}])\n    conn.commit()                                    # без commit изменения откатятся\n    result = conn.execute(text(\"SELECT x FROM t ORDER BY x\"))\n    print(result.all())                              # [(1,), (2,)]\n\nwith engine.begin() as conn:                         # транзакция: commit при успехе, rollback при ошибке\n    conn.execute(text(\"DELETE FROM t WHERE x = :x\"), {\"x\": 1})\n```\n\n`text()` позволяет выполнять обычный SQL с именованными параметрами `:имя`. При выходе из `with` соединение возвращается в пул.\n\n## SQLAlchemy Core\nВ Core таблицы описываются объектами `Table` внутри `MetaData`, а запросы строятся функциями `select`, `insert`, `update`, `delete`:\n\n```python\nfrom sqlalchemy import MetaData, Table, Column, Integer, String, select, insert\n\nmetadata = MetaData()\nusers = Table(\n    \"users\", metadata,\n    Column(\"id\", Integer, primary_key=True),\n    Column(\"name\", String(50), nullable=False),\n    Column(\"age\", Integer),\n)\nmetadata.create_all(engine)          # CREATE TABLE users (...)\n\nwith engine.begin() as conn:\n    conn.execute(insert(users), [{\"name\": \"Анна\", \"age\": 25}, {\"name\": \"Борис\", \"age\": 17}])\n    stmt = select(users.c.name).where(users.c.age >= 18).order_by(users.c.name)\n    print(stmt)                      # SELECT users.name FROM users WHERE users.age >= :age_1 ORDER BY users.name\n    print(conn.execute(stmt).scalars().all())   # ['Анна']\n```\n\nВыражение `users.c.age >= 18` — не булево значение, а объект-условие, из которого SQLAlchemy строит SQL с параметром. Core хорош, когда нужен контроль над SQL без ручной склейки строк: отчёты, массовые операции, миграции данных.\n\n## SQLAlchemy ORM\nНа уровне ORM вместо `Table` описываются классы-модели, а вместо Connection используется Session. Ниже — все части по очереди.\n\n## Declarative Base\nМодели наследуются от общего базового класса. В SQLAlchemy 2.x он создаётся наследованием от `DeclarativeBase`:\n\n```python\nfrom sqlalchemy.orm import DeclarativeBase\n\nclass Base(DeclarativeBase):\n    pass\n```\n\n`Base` хранит реестр всех моделей и общий объект `Base.metadata`. Команда `Base.metadata.create_all(engine)` создаёт таблицы всех моделей (в реальных проектах вместо неё используют миграции).\n\n## Models\nМодель — класс, унаследованный от `Base`, с атрибутом `__tablename__` и описанием столбцов:\n\n```python\nfrom sqlalchemy import String\nfrom sqlalchemy.orm import Mapped, mapped_column\n\nclass User(Base):\n    __tablename__ = \"users\"\n\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str] = mapped_column(String(50))\n    email: Mapped[str] = mapped_column(unique=True)\n    age: Mapped[int | None]                     # необязательный столбец (NULL разрешён)\n\n    def __repr__(self):\n        return f\"User(id={self.id}, name={self.name!r})\"\n```\n\nОбъект модели создаётся как обычный объект Python: `User(name=\"Анна\", email=\"a@x.ru\")`. Пока его не добавили в сессию, база о нём ничего не знает, а `id` равен `None`.\n\n## Columns\n`mapped_column()` задаёт свойства столбца. Тип выводится из аннотации `Mapped[...]` (`int` → INTEGER, `str` → VARCHAR, `datetime` → DATETIME, `bool` → BOOLEAN), а `Mapped[X | None]` означает `nullable=True`. Основные параметры:\n\n- `primary_key=True` — первичный ключ;\n- `nullable=False/True` — разрешён ли NULL;\n- `unique=True` — уникальность;\n- `index=True` — создать индекс;\n- `default=...` — значение по умолчанию на стороне Python, `server_default=...` — на стороне базы;\n- `ForeignKey(\"users.id\")` — внешний ключ;\n- явный тип: `String(100)`, `Numeric(10, 2)`, `Text`, `DateTime`.\n\n```python\nfrom datetime import datetime\nfrom sqlalchemy import ForeignKey, func\n\nclass Post(Base):\n    __tablename__ = \"posts\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str] = mapped_column(String(200), index=True)\n    views: Mapped[int] = mapped_column(default=0)\n    created_at: Mapped[datetime] = mapped_column(server_default=func.now())\n    author_id: Mapped[int] = mapped_column(ForeignKey(\"users.id\"))\n```\n\n## Session\n`Session` — рабочее пространство ORM. Она:\n- хранит добавленные и загруженные объекты (**identity map**: один и тот же `id` — один и тот же объект Python);\n- отслеживает изменения объектов и при `flush`/`commit` превращает их в `INSERT`/`UPDATE`/`DELETE` (**unit of work**);\n- управляет транзакцией.\n\n```python\nfrom sqlalchemy.orm import Session\n\nBase.metadata.create_all(engine)\n\nwith Session(engine) as session:\n    anna = User(name=\"Анна\", email=\"anna@x.ru\")\n    session.add(anna)                      # объект в состоянии pending\n    session.commit()                       # INSERT ... ; COMMIT\n    print(anna.id)                         # 1 — id присвоен базой\n\n    user = session.get(User, 1)            # поиск по первичному ключу\n    print(user is anna)                    # True — identity map\n    user.name = \"Анна П.\"                  # изменение отслеживается\n    session.commit()                       # UPDATE users SET name=? WHERE id=?\n\n    users = session.scalars(select(User).where(User.name.like(\"А%\"))).all()\n    session.delete(user)\n    session.commit()                       # DELETE\n```\n\nДля веб-приложений обычно создают фабрику сессий `SessionLocal = sessionmaker(engine)` и открывают отдельную сессию на каждый запрос. Если внутри `with session.begin():` возникает исключение, транзакция откатывается.\n\nСостояния объекта: **transient** (создан, но не в сессии), **pending** (добавлен, ещё не записан), **persistent** (есть в базе и в сессии), **detached** (сессия закрыта).\n\n## Relationships\nВнешний ключ — это связь на уровне базы. `relationship()` — связь на уровне объектов: позволяет писать `user.posts` и `post.author` вместо ручных запросов. `back_populates` связывает две стороны, чтобы изменения одной сразу отражались на другой.\n\n## One-to-Many\n«Один ко многим»: у пользователя много постов, у поста один автор. Внешний ключ ставится на стороне «многих» (`posts.author_id`).\n\n```python\nfrom sqlalchemy.orm import relationship\n\nclass User(Base):\n    __tablename__ = \"users\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str]\n    posts: Mapped[list[\"Post\"]] = relationship(back_populates=\"author\", cascade=\"all, delete-orphan\")\n\nclass Post(Base):\n    __tablename__ = \"posts\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str]\n    author_id: Mapped[int] = mapped_column(ForeignKey(\"users.id\"))\n    author: Mapped[\"User\"] = relationship(back_populates=\"posts\")\n\nwith Session(engine) as session:\n    u = User(name=\"Анна\", posts=[Post(title=\"Первый\"), Post(title=\"Второй\")])\n    session.add(u)                       # посты добавятся каскадом\n    session.commit()\n    print([p.title for p in u.posts])    # ['Первый', 'Второй']\n    print(u.posts[0].author.name)        # Анна\n```\n\n`cascade=\"all, delete-orphan\"` означает: операции с пользователем (добавление, удаление) распространяются на его посты, а пост, убранный из списка `user.posts`, удаляется из базы. На уровне базы похожий эффект даёт `ForeignKey(\"users.id\", ondelete=\"CASCADE\")`.\n\n## One-to-One\n«Один к одному»: у пользователя один профиль. Технически это «один ко многим», в котором внешний ключ сделан уникальным, а со стороны «одного» указано, что связь — не список (в 2.x это выводится из аннотации `Mapped[\"Profile\"]` вместо `Mapped[list[...]]`, раньше писали `uselist=False`).\n\n```python\nclass Profile(Base):\n    __tablename__ = \"profiles\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    bio: Mapped[str]\n    user_id: Mapped[int] = mapped_column(ForeignKey(\"users.id\"), unique=True)\n    user: Mapped[\"User\"] = relationship(back_populates=\"profile\")\n\nclass User(Base):\n    __tablename__ = \"users\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str]\n    profile: Mapped[\"Profile\"] = relationship(back_populates=\"user\")\n\nu = User(name=\"Анна\", profile=Profile(bio=\"Люблю SQL\"))\nprint(u.profile.user is u)    # True — back_populates связал стороны\n```\n\nОграничение `UNIQUE` на `user_id` гарантирует на уровне базы, что второй профиль для того же пользователя создать нельзя: попытка закончится `IntegrityError`.\n\n## Как это выглядит в SQL\nПолезно понимать, какой SQL генерирует ORM. Для моделей выше `create_all` выполнит примерно:\n\n```sql\nCREATE TABLE users (id INTEGER NOT NULL, name VARCHAR NOT NULL, PRIMARY KEY (id));\nCREATE TABLE profiles (\n    id INTEGER NOT NULL, bio VARCHAR NOT NULL, user_id INTEGER NOT NULL,\n    PRIMARY KEY (id), UNIQUE (user_id), FOREIGN KEY(user_id) REFERENCES users (id)\n);\n```\n\nА `session.add(u); session.commit()` — `BEGIN`, `INSERT INTO users ...`, `INSERT INTO profiles ...` (с полученным `users.id`), `COMMIT`. Включайте `echo=True`, чтобы видеть это своими глазами.\n\n## Типичные ошибки\n- Забыть `session.commit()` — изменения пропадут при закрытии сессии.\n- Использовать одну сессию на всё приложение или на несколько потоков — правильно: короткая сессия на одну единицу работы.\n- Обращаться к ленивым связям после закрытия сессии — `DetachedInstanceError`.\n- Ставить внешний ключ не на ту сторону связи «один ко многим» (он всегда на стороне «многих»).\n- Путать `Base.metadata.create_all` с миграциями: `create_all` не изменяет уже существующие таблицы.\n\n## Итоги\n- ORM отображает классы на таблицы, объекты на строки, ссылки на внешние ключи.\n- SQLAlchemy состоит из Core (SQL-выражения, Connection) и ORM (модели, Session) поверх общего Engine.\n- Модели наследуются от `DeclarativeBase`, столбцы описываются `Mapped[...]` и `mapped_column()`.\n- Session реализует identity map и unit of work и управляет транзакцией.\n- `relationship()` с `back_populates` описывает связи; «один ко многим» — FK на стороне «многих», «один к одному» — уникальный FK.\n",
    "tasks": [
      {
        "q": "Суть ORM — превращать строки таблицы в объекты Python. Опишите dataclass Book с полями id: int, title: str, year: int. Сохраните книги из ввода в таблицу books(id INTEGER PRIMARY KEY, title TEXT, year INTEGER) в памяти (id назначается автоматически: 1, 2, 3… в порядке ввода). Затем выберите книги с year >= Y по возрастанию года (при равенстве — по id), создайте из каждой строки объект Book(*row) и напечатайте его.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк вида «название;год»: название (может содержать пробелы, без «;») и год — целое число. Последняя строка — целое число Y.\n\nВыходные данные:\nКаждый найденный объект — в отдельной строке, напечатанный через print(book), то есть в стандартном виде dataclass: Book(id=1, title='Дюна', year=1965). Если ни одна книга не подходит, выведите []",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\nfrom dataclasses import dataclass\n\n@dataclass\nclass Book:\n    id: int\n    title: str\n    year: int\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, year INTEGER)\")\nn = int(input())\nfor _ in range(n):\n    title, year = input().split(\";\")\n    conn.execute(\"INSERT INTO books(title, year) VALUES (?, ?)\", (title, int(year)))\ny = int(input())\nrows = conn.execute(\"SELECT id, title, year FROM books WHERE year >= ? ORDER BY year, id\", (y,))\nbooks = [Book(*row) for row in rows]\nif not books:\n    print(\"[]\")\nfor b in books:\n    print(b)",
        "method": "Это то, что ORM делает за нас при каждом запросе: строка-кортеж (id, title, year) превращается в объект класса-модели. Порядок столбцов в SELECT совпадает с порядком полей dataclass, поэтому работает распаковка Book(*row). Repr dataclass выглядит как Book(id=1, title='...', year=...).",
        "tests": [
          {
            "input": "3\nМастер и Маргарита;1967\nДюна;1965\nSQL для чайников;2020\n1966",
            "expected": "Book(id=1, title='Мастер и Маргарита', year=1967)\nBook(id=3, title='SQL для чайников', year=2020)"
          },
          {
            "input": "1\nА;2000\n2001",
            "expected": "[]"
          },
          {
            "input": "4\nX;2010\nY;2005\nZ;2010\nW;1999\n2005",
            "expected": "Book(id=2, title='Y', year=2005)\nBook(id=1, title='X', year=2010)\nBook(id=3, title='Z', year=2010)"
          }
        ]
      },
      {
        "q": "Сгенерируйте команду CREATE TABLE по описанию модели — так делает Base.metadata.create_all в SQLAlchemy — и проверьте результат через PRAGMA table_info.\n\nВходные данные:\nПервая строка — имя таблицы (одно слово). Далее строки-описания столбцов, последняя строка — END. Описание столбца: «имя тип флаги…» через пробел, где тип — int (в SQL: INTEGER) или str (в SQL: TEXT), а флаги (их может не быть) — в любом порядке из набора: pk (PRIMARY KEY), required (NOT NULL), unique (UNIQUE).\n\nВыходные данные:\nПервая строка — сгенерированная команда в формате «CREATE TABLE имя (столбец ТИП модификаторы, столбец ТИП модификаторы, …)»: столбцы в порядке ввода через «, », модификаторы всегда в порядке PRIMARY KEY, NOT NULL, UNIQUE (только те, что указаны). Затем выполните эту команду в SQLite в памяти и для каждого столбца из «PRAGMA table_info(имя)» выведите строку «имя ТИП notnull pk», где notnull и pk — 0 или 1.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nTYPES = {\"int\": \"INTEGER\", \"str\": \"TEXT\"}\ntable = input()\ncols = []\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    name, typ, *flags = line.split()\n    parts = [name, TYPES[typ]]\n    if \"pk\" in flags:\n        parts.append(\"PRIMARY KEY\")\n    if \"required\" in flags:\n        parts.append(\"NOT NULL\")\n    if \"unique\" in flags:\n        parts.append(\"UNIQUE\")\n    cols.append(\" \".join(parts))\nddl = f\"CREATE TABLE {table} ({', '.join(cols)})\"\nprint(ddl)\nconn = sqlite3.connect(\":memory:\")\nconn.execute(ddl)\nfor cid, name, typ, notnull, default, pk in conn.execute(f\"PRAGMA table_info({table})\"):\n    print(name, typ, notnull, 1 if pk else 0)",
        "method": "ORM по описанию столбцов модели (тип Python, primary_key, nullable, unique) генерирует DDL. Мы делаем то же: переводим тип Python в тип SQL и добавляем модификаторы в фиксированном порядке. PRAGMA table_info возвращает строки (cid, name, type, notnull, dflt_value, pk) — по ним можно проверить, что таблица создана как задумано.",
        "tests": [
          {
            "input": "users\nid int pk\nemail str unique required\nage int\nEND",
            "expected": "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, age INTEGER)\nid INTEGER 0 1\nemail TEXT 1 0\nage INTEGER 0 0"
          },
          {
            "input": "tags\nname str\nEND",
            "expected": "CREATE TABLE tags (name TEXT)\nname TEXT 0 0"
          },
          {
            "input": "posts\nid int pk\ntitle str required\nslug str required unique\nauthor_id int required\nEND",
            "expected": "CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, author_id INTEGER NOT NULL)\nid INTEGER 0 1\ntitle TEXT 1 0\nslug TEXT 1 0\nauthor_id INTEGER 1 0"
          }
        ]
      },
      {
        "q": "Дескриптор Column проверяет значения, которые присваивают атрибутам модели (так ORM проверяет столбцы).\n\nРеализуйте класс Column(тип, nullable=True) с методами __set_name__ (запоминает имя атрибута), __get__ и __set__. При присваивании:\n- None допустим только при nullable=True, иначе ValueError с текстом «имя: NULL запрещён»;\n- значение не того типа — TypeError с текстом «имя: ожидается int» (или «ожидается str»).\nМодель: class User с атрибутами name = Column(str, nullable=False) и age = Column(int).\nДля каждой строки ввода создайте User(), присвойте сначала name, потом age, и поймайте ошибки.\n\nВходные данные:\nНесколько строк вида «name age» (два слова через пробел), последняя строка — END. Слово null означает None. Возраст, состоящий только из цифр, превращается в int, любой другой текст остаётся строкой.\n\nВыходные данные:\nДля каждой строки ввода одна строка: «ok имя возраст» (возраст None печатается как None), если оба присваивания прошли, иначе текст первой возникшей ошибки, например «age: ожидается int».",
        "lang": "python",
        "starter": "",
        "solution": "class Column:\n    def __init__(self, typ, nullable=True):\n        self.typ = typ\n        self.nullable = nullable\n\n    def __set_name__(self, owner, name):\n        self.name = name\n\n    def __get__(self, obj, owner=None):\n        if obj is None:\n            return self\n        return obj.__dict__.get(self.name)\n\n    def __set__(self, obj, value):\n        if value is None:\n            if not self.nullable:\n                raise ValueError(f\"{self.name}: NULL запрещён\")\n        elif not isinstance(value, self.typ):\n            raise TypeError(f\"{self.name}: ожидается {self.typ.__name__}\")\n        obj.__dict__[self.name] = value\n\n\nclass User:\n    name = Column(str, nullable=False)\n    age = Column(int)\n\n\ndef parse(s):\n    if s == \"null\":\n        return None\n    return int(s) if s.isdigit() else s\n\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    raw_name, raw_age = line.split()\n    try:\n        u = User()\n        u.name = None if raw_name == \"null\" else raw_name\n        u.age = parse(raw_age)\n        print(\"ok\", u.name, u.age)\n    except (TypeError, ValueError) as e:\n        print(e)",
        "method": "Атрибуты моделей ORM (Column, mapped_column) — это дескрипторы: они перехватывают чтение и запись атрибута объекта. __set_name__ вызывается при создании класса и сообщает дескриптору имя атрибута. В __set__ проверяем nullable и тип, а значение храним в __dict__ объекта. Так ORM узнаёт и об изменениях объекта, чтобы потом сделать UPDATE.",
        "tests": [
          {
            "input": "Анна 25\nnull 30\nБорис abc\nВера null\nEND",
            "expected": "ok Анна 25\nname: NULL запрещён\nage: ожидается int\nok Вера None"
          },
          {
            "input": "Глеб 7\nEND",
            "expected": "ok Глеб 7"
          },
          {
            "input": "null null\nДина 0\nЕва x1\nEND",
            "expected": "name: NULL запрещён\nok Дина 0\nage: ожидается int"
          }
        ]
      },
      {
        "q": "Сессия по шаблону «unit of work» (как Session в ORM): изменения копятся в памяти и записываются в базу только при commit().\n\nТаблица users(id INTEGER PRIMARY KEY, name TEXT) в памяти. Объект User хранит id (сначала None) и name. Класс Session:\n- add(obj) — запоминает новый объект;\n- commit() — для каждого ранее сохранённого объекта, у которого имя отличается от имени при последнем сохранении, выполняет UPDATE; для каждого нового объекта выполняет INSERT и записывает obj.id = cursor.lastrowid; затем conn.commit(). Возвращает число INSERT и UPDATE.\n\nВходные данные:\nНесколько строк-команд, последняя — END:\n- «add имя» — создать User с этим именем и добавить в сессию;\n- «rename старое новое» — найти в сессии первый объект с текущим именем «старое» и поменять имя (в базу пока ничего не пишется);\n- «commit» — сохранить изменения.\nИмена — одно слово.\n\nВыходные данные:\nНа каждую команду commit — строка «commit: I insert, U update» (I и U — числа выполненных INSERT и UPDATE). Переименование ещё не сохранённого объекта — не UPDATE: он просто вставится с новым именем. После END — все строки таблицы users в формате «id name», по возрастанию id.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nclass User:\n    def __init__(self, name):\n        self.id = None\n        self.name = name\n\nclass Session:\n    def __init__(self, conn):\n        self.conn = conn\n        self.new = []\n        self.snapshots = {}      # объект -> имя при последнем сохранении\n        self.objects = []\n\n    def add(self, obj):\n        self.new.append(obj)\n        self.objects.append(obj)\n\n    def commit(self):\n        inserts = updates = 0\n        for obj in self.objects:\n            if obj in self.new:\n                continue\n            if self.snapshots[obj] != obj.name:\n                self.conn.execute(\"UPDATE users SET name = ? WHERE id = ?\", (obj.name, obj.id))\n                updates += 1\n        for obj in self.new:\n            cur = self.conn.execute(\"INSERT INTO users(name) VALUES (?)\", (obj.name,))\n            obj.id = cur.lastrowid\n            inserts += 1\n        self.conn.commit()\n        for obj in self.objects:\n            self.snapshots[obj] = obj.name\n        self.new = []\n        return inserts, updates\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\")\nsession = Session(conn)\nwhile True:\n    parts = input().split()\n    if parts[0] == \"END\":\n        break\n    if parts[0] == \"add\":\n        session.add(User(parts[1]))\n    elif parts[0] == \"rename\":\n        for obj in session.objects:\n            if obj.name == parts[1]:\n                obj.name = parts[2]\n                break\n    elif parts[0] == \"commit\":\n        i, u = session.commit()\n        print(f\"commit: {i} insert, {u} update\")\nfor row in conn.execute(\"SELECT id, name FROM users ORDER BY id\"):\n    print(*row)",
        "method": "Так работает Session в SQLAlchemy: новые объекты (pending) при commit превращаются в INSERT и получают id от базы, а у загруженных (persistent) объектов сессия сравнивает текущее состояние со снимком и генерирует UPDATE только для изменившихся. Объект, переименованный до первого commit, просто вставляется с новым именем — отдельный UPDATE не нужен.",
        "tests": [
          {
            "input": "add Анна\nadd Борис\ncommit\nrename Анна Аня\ncommit\nEND",
            "expected": "commit: 2 insert, 0 update\ncommit: 0 insert, 1 update\n1 Аня\n2 Борис"
          },
          {
            "input": "add Вера\nrename Вера Верочка\ncommit\ncommit\nEND",
            "expected": "commit: 1 insert, 0 update\ncommit: 0 insert, 0 update\n1 Верочка"
          },
          {
            "input": "add a\ncommit\nadd b\nrename a c\nrename b d\ncommit\nrename c c\ncommit\nEND",
            "expected": "commit: 1 insert, 0 update\ncommit: 1 insert, 1 update\ncommit: 0 insert, 0 update\n1 c\n2 d"
          }
        ]
      },
      {
        "q": "Identity map: в пределах одной сессии каждая строка базы соответствует одному объекту Python.\n\nЗагрузите имена из первой строки в таблицу users(id INTEGER PRIMARY KEY, name TEXT) — id назначаются по порядку с 1. Реализуйте класс Session с методом get(id): если объект с этим id уже запрашивался в этой сессии, вернуть тот же самый объект (без запроса к базе); иначе выполнить SELECT, создать объект User (или получить None, если строки нет), запомнить результат и вернуть его. Запросы считайте через conn.set_trace_callback (считайте только тексты, которые начинаются с SELECT).\n\nВходные данные:\nПервая строка — имена пользователей через пробел (от 1 до 20 имён). Вторая строка — id через пробел (целые числа, от 1 до 30 штук) — по ним по очереди вызывается get.\n\nВыходные данные:\nТри строки:\n1) результаты всех вызовов get через пробел: имя пользователя или «?», если такого id нет;\n2) сколько запросов SELECT реально выполнено (повторный get того же id, в том числе несуществующего, запроса не делает);\n3) same — если первый и последний вызовы вернули один и тот же объект (проверка через is), иначе different.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nclass User:\n    def __init__(self, id, name):\n        self.id, self.name = id, name\n\nclass Session:\n    def __init__(self, conn):\n        self.conn = conn\n        self.identity = {}\n\n    def get(self, id):\n        if id in self.identity:\n            return self.identity[id]\n        row = self.conn.execute(\"SELECT id, name FROM users WHERE id = ?\", (id,)).fetchone()\n        obj = User(*row) if row else None\n        self.identity[id] = obj\n        return obj\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\")\nconn.executemany(\"INSERT INTO users(name) VALUES (?)\", [(n,) for n in input().split()])\nselects = []\nconn.set_trace_callback(lambda sql: selects.append(sql) if sql.startswith(\"SELECT\") else None)\nsession = Session(conn)\nids = [int(x) for x in input().split()]\nresult = [session.get(i) for i in ids]\nprint(\" \".join(u.name if u else \"?\" for u in result))\nprint(len(selects))\nprint(\"same\" if result[0] is result[-1] else \"different\")",
        "method": "Identity map гарантирует: в пределах одной сессии одной строке базы соответствует ровно один объект Python. Поэтому session.get(User, 1) в SQLAlchemy второй раз не идёт в базу и возвращает тот же объект. Мы кэшируем и отсутствие строки (None), чтобы не спрашивать базу повторно. set_trace_callback вызывается с текстом каждой выполненной SQL-команды — удобный способ считать запросы.",
        "tests": [
          {
            "input": "Анна Борис Вера\n1 2 1 3 2 1",
            "expected": "Анна Борис Анна Вера Борис Анна\n3\nsame"
          },
          {
            "input": "Глеб\n5 5",
            "expected": "? ?\n1\nsame"
          },
          {
            "input": "a b c d\n4 1 2 3 4",
            "expected": "d a b c d\n4\nsame"
          }
        ]
      },
      {
        "q": "Связь «один ко многим» и жадная загрузка: соберите объекты авторов со списками их книг одним запросом.\n\nТаблицы в памяти: authors(id INTEGER PRIMARY KEY, name TEXT UNIQUE) и books(id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER REFERENCES authors(id)). Загрузите данные, затем ОДНИМ запросом с LEFT JOIN получите всех авторов вместе с их книгами и соберите объекты Author с атрибутом books — списком названий.\n\nВходные данные:\nПервая строка — имена авторов через пробел (имена разные). Далее строки «автор;название книги» (автор — один из перечисленных, название может содержать пробелы), последняя строка — END. Книг может не быть.\n\nВыходные данные:\nДля каждого автора, по алфавиту имён, одна строка «автор (k): книга1, книга2», где k — число его книг, а книги перечислены по алфавиту через «, ». Для автора без книг — «автор (0): -».",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nclass Author:\n    def __init__(self, name):\n        self.name = name\n        self.books = []\n\nconn = sqlite3.connect(\":memory:\")\nconn.executescript('''\nCREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT UNIQUE);\nCREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER REFERENCES authors(id));\n''')\nconn.executemany(\"INSERT INTO authors(name) VALUES (?)\", [(n,) for n in input().split()])\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    author, title = line.split(\";\")\n    conn.execute(\"INSERT INTO books(title, author_id) SELECT ?, id FROM authors WHERE name = ?\", (title, author))\n\nauthors = {}\nsql = \"SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id ORDER BY a.name, b.title\"\nfor name, title in conn.execute(sql):\n    obj = authors.setdefault(name, Author(name))\n    if title is not None:\n        obj.books.append(title)\nfor a in authors.values():\n    print(f\"{a.name} ({len(a.books)}): {', '.join(a.books) if a.books else '-'}\")",
        "method": "Внешний ключ author_id стоит на стороне «многих» — в таблице books. LEFT JOIN возвращает по строке на каждую пару «автор — книга», а для автора без книг — одну строку с NULL. Группируя строки по автору в словаре, мы собираем граф объектов: так работает joinedload в SQLAlchemy. Словарь сохраняет порядок вставки, а строки уже отсортированы по имени.",
        "tests": [
          {
            "input": "Толстой Пушкин Гоголь\nПушкин;Евгений Онегин\nТолстой;Война и мир\nПушкин;Борис Годунов\nEND",
            "expected": "Гоголь (0): -\nПушкин (2): Борис Годунов, Евгений Онегин\nТолстой (1): Война и мир"
          },
          {
            "input": "Иванов\nEND",
            "expected": "Иванов (0): -"
          },
          {
            "input": "B A\nA;z\nA;y\nB;x\nEND",
            "expected": "A (2): y, z\nB (1): x"
          }
        ]
      },
      {
        "q": "Связь «один к одному»: у пользователя может быть не больше одного профиля. Её обеспечивает ограничение UNIQUE на столбце user_id.\n\nТаблицы в памяти: users(id INTEGER PRIMARY KEY, name TEXT UNIQUE) и profiles(id INTEGER PRIMARY KEY, user_id INTEGER UNIQUE REFERENCES users(id), bio TEXT). Повторная вставка профиля тому же пользователю нарушит UNIQUE — поймайте sqlite3.IntegrityError.\n\nВходные данные:\nНесколько строк-команд, последняя — END:\n- «user имя» — создать пользователя (имя — одно слово, новое);\n- «profile имя текст» — создать профиль существующему пользователю; текст — всё после имени, может содержать пробелы.\n\nВыходные данные:\nВо время работы: если у пользователя уже есть профиль — строка «у имя уже есть профиль» (профиль не меняется). После END — все пользователи по алфавиту, по одной строке: «имя: текст профиля» или «имя: нет профиля».",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.executescript('''\nCREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT UNIQUE);\nCREATE TABLE profiles (id INTEGER PRIMARY KEY, user_id INTEGER UNIQUE REFERENCES users(id), bio TEXT);\n''')\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    parts = line.split(maxsplit=2)\n    if parts[0] == \"user\":\n        conn.execute(\"INSERT INTO users(name) VALUES (?)\", (parts[1],))\n    else:\n        uid = conn.execute(\"SELECT id FROM users WHERE name = ?\", (parts[1],)).fetchone()[0]\n        try:\n            with conn:\n                conn.execute(\"INSERT INTO profiles(user_id, bio) VALUES (?, ?)\", (uid, parts[2]))\n        except sqlite3.IntegrityError:\n            print(f\"у {parts[1]} уже есть профиль\")\nsql = \"SELECT u.name, p.bio FROM users u LEFT JOIN profiles p ON p.user_id = u.id ORDER BY u.name\"\nfor name, bio in conn.execute(sql):\n    print(f\"{name}: {bio if bio is not None else 'нет профиля'}\")",
        "method": "Связь «один к одному» на уровне базы — это обычный внешний ключ с ограничением UNIQUE: второй профиль с тем же user_id база отвергнет IntegrityError. В SQLAlchemy такая связь описывается unique=True у ForeignKey и relationship без списка. split(maxsplit=2) оставляет текст профиля целиком с пробелами.",
        "tests": [
          {
            "input": "user Анна\nuser Борис\nprofile Анна Люблю SQL\nprofile Анна Ещё раз\nEND",
            "expected": "у Анна уже есть профиль\nАнна: Люблю SQL\nБорис: нет профиля"
          },
          {
            "input": "user Вера\nEND",
            "expected": "Вера: нет профиля"
          },
          {
            "input": "user b\nuser a\nprofile b first\nprofile a second one\nprofile b again\nprofile b and again\nEND",
            "expected": "у b уже есть профиль\nу b уже есть профиль\na: second one\nb: first"
          }
        ]
      },
      {
        "q": "Мини-построитель запросов (как SQLAlchemy Core): условия строятся операторами Python, а SQL получается из объектов.\n\nРеализуйте:\n- класс Col(name): операторы ==, >, < и >= возвращают объект-условие с атрибутами sql (например, «age > ?») и params (список из одного значения);\n- оператор & у условий: (a & b).sql = «(a.sql) AND (b.sql)», params — params a, затем params b;\n- функцию select(table, *cols): объект запроса с методом where(cond) и свойством sql = «SELECT столбцы FROM таблица WHERE условие ORDER BY первый_столбец».\nЗагрузите людей в таблицу people(name TEXT, age INTEGER, city TEXT), объедините все условия слева направо: cond = усл1 & усл2 & усл3…, постройте select(\"people\", \"name\").where(cond) и выполните запрос с params.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк «имя возраст город» (по одному слову, возраст — целое число). Затем строки условий «столбец оператор значение», где оператор — один из =, >, <, >= (значение из цифр превращается в int, иначе остаётся строкой); последняя строка — END. Условий хотя бы одно.\n\nВыходные данные:\nТри строки:\n1) SQL-текст запроса, например «SELECT name FROM people WHERE (age >= ?) AND (city = ?) ORDER BY name» (при одном условии скобок нет: «WHERE age > ?»; при трёх — «((…) AND (…)) AND (…)»);\n2) список параметров, напечатанный через print(список), например [18, 'Москва'];\n3) имена найденных людей через пробел (по алфавиту) или «-», если никто не подошёл.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nclass Cond:\n    def __init__(self, sql, params):\n        self.sql, self.params = sql, params\n    def __and__(self, other):\n        return Cond(f\"({self.sql}) AND ({other.sql})\", self.params + other.params)\n\nclass Col:\n    def __init__(self, name):\n        self.name = name\n    def _op(self, op, value):\n        return Cond(f\"{self.name} {op} ?\", [value])\n    def __eq__(self, v): return self._op(\"=\", v)\n    def __gt__(self, v): return self._op(\">\", v)\n    def __lt__(self, v): return self._op(\"<\", v)\n    def __ge__(self, v): return self._op(\">=\", v)\n\nclass Select:\n    def __init__(self, table, cols):\n        self.table, self.cols, self.cond = table, cols, None\n    def where(self, cond):\n        self.cond = cond\n        return self\n    @property\n    def sql(self):\n        s = f\"SELECT {', '.join(self.cols)} FROM {self.table}\"\n        if self.cond:\n            s += f\" WHERE {self.cond.sql}\"\n        return s + f\" ORDER BY {self.cols[0]}\"\n\ndef select(table, *cols):\n    return Select(table, list(cols))\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE people (name TEXT, age INTEGER, city TEXT)\")\nn = int(input())\nfor _ in range(n):\n    name, age, city = input().split()\n    conn.execute(\"INSERT INTO people VALUES (?, ?, ?)\", (name, int(age), city))\nops = {\"=\": Col.__eq__, \">\": Col.__gt__, \"<\": Col.__lt__, \">=\": Col.__ge__}\ncond = None\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    col, op, value = line.split()\n    value = int(value) if value.isdigit() else value\n    c = ops[op](Col(col), value)\n    cond = c if cond is None else cond & c\nstmt = select(\"people\", \"name\").where(cond)\nprint(stmt.sql)\nprint(cond.params)\nnames = [r[0] for r in conn.execute(stmt.sql, cond.params)]\nprint(\" \".join(names) if names else \"-\")",
        "method": "Так устроен SQLAlchemy Core: выражение users.c.age > 18 вызывает перегруженный оператор __gt__, который возвращает не bool, а объект-условие с текстом SQL и параметрами. Условия комбинируются, а значения никогда не вклеиваются в текст — они идут отдельным списком параметров, поэтому инъекции невозможны.",
        "tests": [
          {
            "input": "4\nАнна 25 Москва\nБорис 17 Москва\nВера 30 Казань\nГлеб 41 Москва\nage >= 18\ncity = Москва\nEND",
            "expected": "SELECT name FROM people WHERE (age >= ?) AND (city = ?) ORDER BY name\n[18, 'Москва']\nАнна Глеб"
          },
          {
            "input": "1\nДина 20 Сочи\nage > 50\nEND",
            "expected": "SELECT name FROM people WHERE age > ? ORDER BY name\n[50]\n-"
          },
          {
            "input": "3\nb 10 X\na 70 Y\nc 35 X\nage > 5\nage < 50\ncity = X\nEND",
            "expected": "SELECT name FROM people WHERE ((age > ?) AND (age < ?)) AND (city = ?) ORDER BY name\n[5, 50, 'X']\nb c"
          }
        ]
      },
      {
        "q": "Каскадное удаление: при удалении автора его посты удаляются автоматически (ON DELETE CASCADE).\n\nВыполните conn.execute(\"PRAGMA foreign_keys = ON\") (без этого SQLite не проверяет внешние ключи) и создайте таблицы authors(id INTEGER PRIMARY KEY, name TEXT) и posts(id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER REFERENCES authors(id) ON DELETE CASCADE).\n\nВходные данные:\n- первая строка — имена авторов через пробел (разные);\n- далее строки «автор;заголовок» (автор — один из перечисленных), затем строка END;\n- последняя строка (после END) — имя автора, которого нужно удалить.\n\nВыходные данные:\nТри строки:\n1) число постов до удаления и после удаления автора через пробел;\n2) заголовки оставшихся постов по алфавиту через «, » или «-», если постов не осталось;\n3) «FK работает» — выведите это после попытки вставить пост с author_id = 999 (несуществующий автор), которая должна вызвать sqlite3.IntegrityError.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"PRAGMA foreign_keys = ON\")\nconn.executescript('''\nCREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT,\n                    author_id INTEGER REFERENCES authors(id) ON DELETE CASCADE);\n''')\nconn.executemany(\"INSERT INTO authors(name) VALUES (?)\", [(n,) for n in input().split()])\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    author, title = line.split(\";\")\n    conn.execute(\"INSERT INTO posts(title, author_id) SELECT ?, id FROM authors WHERE name = ?\", (title, author))\nvictim = input()\ncount = lambda: conn.execute(\"SELECT COUNT(*) FROM posts\").fetchone()[0]\nbefore = count()\nconn.execute(\"DELETE FROM authors WHERE name = ?\", (victim,))\nconn.commit()\nprint(before, count())\ntitles = [r[0] for r in conn.execute(\"SELECT title FROM posts ORDER BY title\")]\nprint(\", \".join(titles) if titles else \"-\")\ntry:\n    conn.execute(\"INSERT INTO posts(title, author_id) VALUES ('x', 999)\")\nexcept sqlite3.IntegrityError:\n    print(\"FK работает\")",
        "method": "ON DELETE CASCADE заставляет базу удалить посты вместе с автором — это аналог cascade=\"all, delete-orphan\" в relationship SQLAlchemy, только на уровне СУБД. В SQLite проверка внешних ключей выключена по умолчанию, поэтому PRAGMA foreign_keys = ON обязателен: без него и каскад, и проверка ссылки на несуществующего автора не сработают.",
        "tests": [
          {
            "input": "Анна Борис\nАнна;Привет\nБорис;SQL\nАнна;ORM\nEND\nАнна",
            "expected": "3 1\nSQL\nFK работает"
          },
          {
            "input": "Вера\nВера;Один\nEND\nГлеб",
            "expected": "1 1\nОдин\nFK работает"
          },
          {
            "input": "a b c\nb;t1\nc;t2\nb;t3\nEND\nb",
            "expected": "3 1\nt2\nFK работает"
          }
        ]
      },
      {
        "q": "Опишите модели блога на SQLAlchemy 2.x и проверьте их на базе в памяти.\n\nЧто сделать:\n1) Установите пакет: pip install sqlalchemy.\n2) Опишите модели через DeclarativeBase, Mapped, mapped_column и relationship:\n- User: id, username (уникальный, обязательный);\n- Profile: id, bio, user_id — уникальный внешний ключ на users.id (связь «один к одному» с User: user.profile и profile.user);\n- Post: id, title, author_id — внешний ключ на users.id (связь «один ко многим»: user.posts и post.author с back_populates; посты удаляются вместе с пользователем — cascade=\"all, delete-orphan\").\n3) Создайте движок create_engine(\"sqlite+pysqlite:///:memory:\") и таблицы через Base.metadata.create_all(engine).\n4) В Session добавьте пользователя с профилем и двумя постами, сделайте commit, затем загрузите пользователя запросом select(User) и выведите заголовки его постов и текст профиля.\n\nРезультат:\nПрограмма без ошибок создаёт три таблицы и печатает список из двух заголовков постов (например ['Первый пост', 'ORM — это просто']) и текст профиля. Задача проверяется вручную.",
        "check": false,
        "lang": "python",
        "starter": "from sqlalchemy import create_engine, ForeignKey, String, select\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, Session\n\nclass Base(DeclarativeBase):\n    pass\n\n# опишите модели User, Profile, Post\n",
        "solution": "from sqlalchemy import create_engine, ForeignKey, String, select\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, Session\n\nclass Base(DeclarativeBase):\n    pass\n\nclass User(Base):\n    __tablename__ = \"users\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    username: Mapped[str] = mapped_column(String(50), unique=True)\n    profile: Mapped[\"Profile\"] = relationship(back_populates=\"user\", cascade=\"all, delete-orphan\")\n    posts: Mapped[list[\"Post\"]] = relationship(back_populates=\"author\", cascade=\"all, delete-orphan\")\n\nclass Profile(Base):\n    __tablename__ = \"profiles\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    bio: Mapped[str | None]\n    user_id: Mapped[int] = mapped_column(ForeignKey(\"users.id\"), unique=True)\n    user: Mapped[\"User\"] = relationship(back_populates=\"profile\")\n\nclass Post(Base):\n    __tablename__ = \"posts\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str] = mapped_column(String(200))\n    author_id: Mapped[int] = mapped_column(ForeignKey(\"users.id\"))\n    author: Mapped[\"User\"] = relationship(back_populates=\"posts\")\n\nengine = create_engine(\"sqlite+pysqlite:///:memory:\", echo=False)\nBase.metadata.create_all(engine)\n\nwith Session(engine) as session:\n    anna = User(username=\"anna\", profile=Profile(bio=\"Люблю SQL\"),\n                posts=[Post(title=\"Первый пост\"), Post(title=\"ORM — это просто\")])\n    session.add(anna)\n    session.commit()\n    user = session.scalars(select(User).where(User.username == \"anna\")).one()\n    print([p.title for p in user.posts])   # ['Первый пост', 'ORM — это просто']\n    print(user.profile.bio)                # Люблю SQL\n",
        "method": "Mapped[str] без None означает NOT NULL, а Mapped[str | None] — необязательный столбец. Для «один к одному» внешний ключ user_id делаем уникальным, а со стороны User аннотация без list даёт одиночный объект. Для «один ко многим» FK стоит в Post, а у User — Mapped[list[\"Post\"]]. back_populates связывает обе стороны, cascade=\"all, delete-orphan\" добавляет и удаляет посты вместе с пользователем. Session.add добавляет весь граф объектов, commit выполняет INSERT в правильном порядке."
      }
    ],
    "quiz": [
      {
        "q": "Что в ORM обычно соответствует строке таблицы?",
        "o": [
          "Класс модели",
          "Экземпляр (объект) класса модели",
          "Атрибут класса",
          "Сессия"
        ],
        "a": 1,
        "e": "Класс ↔ таблица, атрибут ↔ столбец, объект ↔ строка."
      },
      {
        "q": "Чем SQLAlchemy Core отличается от SQLAlchemy ORM?",
        "o": [
          "Core работает с таблицами и SQL-выражениями, ORM — с классами-моделями и объектами поверх Core",
          "Core — только для PostgreSQL",
          "ORM не умеет выполнять SELECT",
          "Core — устаревшая версия ORM"
        ],
        "a": 0,
        "e": "ORM построен поверх Core; оба используют общий Engine."
      },
      {
        "q": "Что такое Engine в SQLAlchemy?",
        "o": [
          "Одна открытая транзакция",
          "Класс-модель",
          "Объект, знающий адрес базы и драйвер и держащий пул соединений",
          "Инструмент миграций"
        ],
        "a": 2,
        "e": "Engine создаётся create_engine один раз на приложение; соединения берутся из его пула."
      },
      {
        "q": "Что произойдёт с изменениями, сделанными через engine.connect() в SQLAlchemy 2.x, если не вызвать conn.commit()?",
        "o": [
          "Они зафиксируются автоматически",
          "Они будут откачены при закрытии соединения",
          "Они сохранятся частично",
          "SQLAlchemy выбросит ошибку при выполнении запроса"
        ],
        "a": 1,
        "e": "В 2.x фиксация явная: conn.commit() или блок engine.begin()."
      },
      {
        "q": "Что гарантирует identity map в сессии?",
        "o": [
          "Что все объекты сохраняются мгновенно",
          "Что в пределах одной сессии одной строке базы соответствует один и тот же объект Python",
          "Что id генерируются последовательно",
          "Что связи загружаются жадно"
        ],
        "a": 1,
        "e": "Поэтому session.get(User, 1) дважды возвращает один и тот же объект и не делает второй запрос."
      },
      {
        "q": "Как в SQLAlchemy 2.x объявить необязательный (nullable) столбец age?",
        "o": [
          "age: Mapped[int]",
          "age: Mapped[int | None]",
          "age = Column(Optional)",
          "age: int = None"
        ],
        "a": 1,
        "e": "Mapped[X | None] (или Optional[X]) делает столбец nullable."
      },
      {
        "q": "На какой стороне связи «один ко многим» находится внешний ключ?",
        "o": [
          "На стороне «одного» (users)",
          "В отдельной связующей таблице",
          "На стороне «многих» (posts.author_id)",
          "На обеих сторонах"
        ],
        "a": 2,
        "e": "У каждого поста один автор, поэтому author_id хранится в posts."
      },
      {
        "q": "Как на уровне базы гарантируется связь «один к одному» profile → user?",
        "o": [
          "Ограничением UNIQUE на внешнем ключе profiles.user_id",
          "Индексом на users.name",
          "Связующей таблицей",
          "Ничем, только кодом приложения"
        ],
        "a": 0,
        "e": "Уникальный FK не позволит создать второй профиль для того же пользователя."
      },
      {
        "q": "Зачем нужен параметр back_populates в relationship?",
        "o": [
          "Для каскадного удаления",
          "Чтобы связать две стороны связи: изменение одной сразу отражается на другой",
          "Для ленивой загрузки",
          "Для создания индекса"
        ],
        "a": 1,
        "e": "Например, добавление поста в user.posts сразу заполняет post.author."
      },
      {
        "q": "Какой шаблон использует SQLAlchemy ORM для сохранения объектов?",
        "o": [
          "Active Record: user.save()",
          "Data Mapper: объекты сохраняет сессия (session.add, session.commit)",
          "Singleton",
          "Observer"
        ],
        "a": 1,
        "e": "Django ORM и Peewee используют Active Record, SQLAlchemy — Data Mapper с unit of work."
      }
    ]
  },
  {
    "id": "databases-90-2",
    "body": "Продолжаем изучать ORM. В прошлом уроке мы описали модели, сессию и связи «один к одному» и «один ко многим». Теперь разберём связь «многие ко многим», стратегии загрузки связанных объектов (ленивую и жадную), построение запросов с фильтрами и соединениями, транзакции, миграции схемы с Alembic, асинхронную SQLAlchemy и коротко познакомимся с другими ORM Python: Django ORM, Peewee и Tortoise ORM.\n\nВо всех примерах SQLAlchemy используются импорты и базовый класс из прошлого урока:\n\n```python\nfrom sqlalchemy import create_engine, select, func, ForeignKey, Table, Column\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, Session\n\nclass Base(DeclarativeBase):\n    pass\n```\n\n## Many-to-Many\n«Многие ко многим»: студент записан на несколько курсов, на курсе учится много студентов. Хранить список в одном столбце нельзя (это нарушение первой нормальной формы), поэтому создаётся **связующая (ассоциативная) таблица** с двумя внешними ключами.\n\n```python\nenrollments = Table(\n    \"enrollments\", Base.metadata,\n    Column(\"student_id\", ForeignKey(\"students.id\"), primary_key=True),\n    Column(\"course_id\", ForeignKey(\"courses.id\"), primary_key=True),\n)\n\nclass Student(Base):\n    __tablename__ = \"students\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str]\n    courses: Mapped[list[\"Course\"]] = relationship(secondary=enrollments, back_populates=\"students\")\n\nclass Course(Base):\n    __tablename__ = \"courses\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str]\n    students: Mapped[list[\"Student\"]] = relationship(secondary=enrollments, back_populates=\"courses\")\n\nanna = Student(name=\"Анна\")\nsql, py = Course(title=\"SQL\"), Course(title=\"Python\")\nanna.courses.extend([sql, py])\nprint([s.name for s in sql.students])   # ['Анна'] — вторая сторона обновилась сама\n```\n\nПараметр `secondary` указывает связующую таблицу; ORM сам вставляет и удаляет в ней строки. Составной первичный ключ `(student_id, course_id)` запрещает записать студента на один курс дважды. Если у связи есть свои данные (дата записи, оценка), вместо `Table` используют полноценную модель — **Association Object** — с двумя связями «многие к одному».\n\nВ чистом SQL такая связь читается двумя соединениями:\n\n```sql\nSELECT s.name, c.title\nFROM students s\nJOIN enrollments e ON e.student_id = s.id\nJOIN courses c ON c.id = e.course_id\nORDER BY s.name, c.title;\n```\n\n## Lazy Loading\nПо умолчанию связи в SQLAlchemy загружаются **лениво** (`lazy=\"select\"`): при загрузке пользователя его посты не читаются; запрос выполняется только при первом обращении к `user.posts`.\n\n```python\nusers = session.scalars(select(User)).all()      # 1 запрос\nfor u in users:\n    print(u.name, len(u.posts))                  # +1 запрос на КАЖДОГО пользователя\n```\n\nЭто и есть знаменитая **проблема N+1**: 1 запрос за списком и ещё N запросов за связанными данными. На 1000 пользователей — 1001 запрос. Ленивая загрузка удобна, когда связь нужна редко, но в циклах она убивает производительность. Ещё одна ловушка: после закрытия сессии ленивая связь не может загрузиться — получите `DetachedInstanceError` (в асинхронном коде ленивая загрузка не работает вовсе).\n\nМожно запретить неявную загрузку: `lazy=\"raise\"` превращает случайное обращение к незагруженной связи в ошибку, и проблема N+1 становится заметной сразу.\n\n## Eager Loading\n**Жадная загрузка** читает связанные объекты заранее. Стратегия задаётся опциями запроса:\n\n```python\nfrom sqlalchemy.orm import selectinload, joinedload\n\n# 2 запроса: пользователи + все их посты одним SELECT ... WHERE author_id IN (...)\nusers = session.scalars(select(User).options(selectinload(User.posts))).all()\n\n# 1 запрос: LEFT OUTER JOIN posts\nusers = session.scalars(select(User).options(joinedload(User.posts))).unique().all()\n```\n\n- `selectinload` — второй запрос с `IN (...)` по списку ключей; лучший выбор по умолчанию для коллекций («один ко многим», «многие ко многим»);\n- `joinedload` — один запрос с `LEFT JOIN`; хорош для связей «многие к одному» и «один к одному» (`post.author`). Для коллекций строки родителя дублируются, поэтому нужен `.unique()`;\n- `subqueryload` — устаревший вариант, используется редко.\n\nСтратегию можно задать и в самой модели: `relationship(lazy=\"selectin\")`. Количество запросов при любом подходе легко проверить, включив `echo=True`.\n\n## Querying\nВ SQLAlchemy 2.x все запросы строятся функцией `select()` и выполняются сессией. Старый стиль `session.query(User)` ещё работает, но считается устаревшим.\n\n```python\nstmt = select(User).order_by(User.name).limit(10).offset(20)\nusers = session.scalars(stmt).all()            # список объектов User\n\nuser = session.scalars(select(User).where(User.email == \"a@x.ru\")).first()   # объект или None\none = session.scalars(select(User).where(User.id == 1)).one()               # ровно один, иначе ошибка\nuser = session.get(User, 5)                    # по первичному ключу (с учётом identity map)\n\nrows = session.execute(select(User.name, User.age)).all()    # кортежи отдельных столбцов\ncount = session.scalar(select(func.count()).select_from(User))\n```\n\n`scalars()` возвращает первые столбцы строк (обычно объекты моделей), `execute()` — строки-кортежи. Методы результата: `all()`, `first()`, `one()`, `one_or_none()`.\n\n## Filtering\nУсловия задаются методом `where()` (синоним — `filter()`); несколько аргументов или вызовов объединяются через AND. Операторы Python перегружены и превращаются в SQL:\n\n```python\nfrom sqlalchemy import and_, or_\n\nselect(Product).where(Product.price >= 100, Product.price < 500)\nselect(Product).where(Product.category.in_([\"книги\", \"игры\"]))\nselect(Product).where(Product.title.like(\"%SQL%\"))       # ilike() — без учёта регистра\nselect(Product).where(Product.price.between(100, 500))\nselect(Product).where(Product.deleted_at.is_(None))       # IS NULL\nselect(Product).where(or_(Product.price < 50, Product.stock == 0))\nselect(Product).filter_by(category=\"книги\")               # короткая форма для равенства\n```\n\nЗначения всегда передаются как параметры — инъекции невозможны. Важно: пишите `Product.deleted_at.is_(None)`, а не `Product.deleted_at is None` — оператор `is` нельзя перегрузить, и Python просто вернёт `False`.\n\n## Joins\nСоединения строятся методом `join()`. Если между моделями есть внешний ключ, условие соединения SQLAlchemy найдёт сам:\n\n```python\nstmt = (\n    select(User.name, func.count(Post.id).label(\"cnt\"))\n    .outerjoin(Post)                       # LEFT OUTER JOIN posts ON users.id = posts.author_id\n    .group_by(User.id)\n    .order_by(User.name)\n)\nfor name, cnt in session.execute(stmt):\n    print(name, cnt)\n\n# соединение по связи и фильтр по связанной таблице\nstmt = select(Post).join(Post.author).where(User.name == \"Анна\")\n```\n\nНе путайте `join` и жадную загрузку: `join()` нужен, чтобы **фильтровать или сортировать** по связанной таблице, а `selectinload`/`joinedload` — чтобы **загрузить** связанные объекты. Их можно комбинировать (`contains_eager`).\n\n## Transactions\nСессия всегда работает внутри транзакции: первая операция открывает её, `commit()` фиксирует, `rollback()` отменяет. Удобный шаблон — блок `begin()`:\n\n```python\nwith Session(engine) as session:\n    with session.begin():              # commit при успехе, rollback при исключении\n        session.add(Order(user_id=1, total=500))\n        session.execute(update(Account).where(Account.id == 1).values(balance=Account.balance - 500))\n```\n\nВложенные транзакции реализуются точками сохранения (`SAVEPOINT`):\n\n```python\nwith session.begin():\n    session.add(User(name=\"Анна\"))\n    try:\n        with session.begin_nested():   # SAVEPOINT\n            session.add(User(name=\"Анна\"))   # нарушит UNIQUE\n    except IntegrityError:\n        pass                           # откатится только вложенная часть\n# COMMIT: первая Анна сохранена\n```\n\nМетод `session.flush()` отправляет накопленные изменения в базу (например, чтобы получить `id`), но не фиксирует транзакцию.\n\n## Migrations\nСхема базы меняется вместе с кодом: добавляются столбцы, таблицы, индексы. `create_all` создаёт только отсутствующие таблицы и не меняет существующие, поэтому в реальных проектах используют **миграции** — пронумерованные скрипты изменения схемы. Каждая миграция имеет:\n- уникальный номер (ревизию) и ссылку на предыдущую;\n- функцию `upgrade()` — применить изменение;\n- функцию `downgrade()` — откатить его.\n\nВ самой базе хранится номер текущей версии схемы, и инструмент миграций применяет только недостающие миграции по порядку. Так база любого разработчика, тестового и боевого сервера приводится к одному состоянию. Миграции хранятся в git вместе с кодом.\n\n## Alembic\nAlembic — инструмент миграций для SQLAlchemy от тех же авторов.\n\n```bash\npip install alembic\nalembic init migrations                          # создаёт alembic.ini и папку migrations/\n# в migrations/env.py: target_metadata = Base.metadata, в alembic.ini — sqlalchemy.url\nalembic revision --autogenerate -m \"add users.age\"   # сравнить модели с базой и создать скрипт\nalembic upgrade head                             # применить все миграции\nalembic downgrade -1                             # откатить последнюю\nalembic current                                  # текущая версия\nalembic history                                  # список миграций\n```\n\nСгенерированный файл миграции:\n\n```python\nrevision = \"3f2a1c9b7d10\"\ndown_revision = \"a1b2c3d4e5f6\"\n\ndef upgrade():\n    op.add_column(\"users\", sa.Column(\"age\", sa.Integer(), nullable=True))\n    op.create_index(\"ix_users_email\", \"users\", [\"email\"], unique=True)\n\ndef downgrade():\n    op.drop_index(\"ix_users_email\", table_name=\"users\")\n    op.drop_column(\"users\", \"age\")\n```\n\nТекущая ревизия хранится в таблице `alembic_version`. Автогенерация не всемогуща: переименование столбца она видит как удаление и добавление — всегда просматривайте сгенерированный скрипт. SQLite почти не умеет `ALTER TABLE`, поэтому Alembic для неё использует режим «batch» (создание новой таблицы и копирование данных).\n\n## Async SQLAlchemy\nВ асинхронных приложениях (FastAPI, aiohttp) блокирующие запросы к базе останавливали бы цикл событий. SQLAlchemy поддерживает asyncio через асинхронные драйверы: `aiosqlite`, `asyncpg`, `asyncmy`.\n\n```python\nimport asyncio\nfrom sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker\nfrom sqlalchemy.orm import selectinload\n\nengine = create_async_engine(\"sqlite+aiosqlite:///app.db\")\nSessionLocal = async_sessionmaker(engine, expire_on_commit=False)\n\nasync def main():\n    async with engine.begin() as conn:\n        await conn.run_sync(Base.metadata.create_all)\n    async with SessionLocal() as session:\n        session.add(User(name=\"Анна\"))\n        await session.commit()\n        result = await session.scalars(select(User).options(selectinload(User.posts)))\n        for u in result:\n            print(u.name, len(u.posts))\n    await engine.dispose()\n\nasyncio.run(main())\n```\n\nГлавное отличие: все операции с базой ожидаются через `await`, а ленивая загрузка связей в асинхронном режиме недоступна — связи нужно загружать жадно (`selectinload`) или через `await session.refresh(obj, [\"posts\"])`. Одна `AsyncSession` не должна использоваться одновременно из нескольких задач.\n\n## Django ORM\nDjango ORM встроен во фреймворк Django и следует шаблону Active Record: модель сама умеет сохраняться.\n\n```python\nfrom django.db import models\n\nclass Author(models.Model):\n    name = models.CharField(max_length=100)\n\nclass Book(models.Model):\n    title = models.CharField(max_length=200)\n    price = models.IntegerField()\n    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name=\"books\")\n    tags = models.ManyToManyField(\"Tag\")\n\n# запросы — ленивые QuerySet\nBook.objects.filter(price__gte=100, title__icontains=\"sql\").order_by(\"-price\")[:10]\nBook.objects.select_related(\"author\")      # JOIN (аналог joinedload)\nAuthor.objects.prefetch_related(\"books\")   # второй запрос с IN (аналог selectinload)\nbook = Book(title=\"SQL\", price=500, author=a); book.save()\n```\n\nФильтры записываются как «поле__операция=значение»: `__gte`, `__lt`, `__in`, `__contains`, `__icontains`, `__startswith`, `__isnull`, а через `__` можно пройти и по связи: `author__name=\"Анна\"`. QuerySet ленив: запрос к базе выполняется только при переборе, срезе с шагом, `len()` или `list()`. Миграции встроены: `python manage.py makemigrations` и `python manage.py migrate`.\n\n## Peewee\nPeewee — небольшая и простая ORM (тоже Active Record), удобна для скриптов и небольших приложений.\n\n```python\nfrom peewee import SqliteDatabase, Model, CharField, IntegerField, ForeignKeyField\n\ndb = SqliteDatabase(\"app.db\")\n\nclass BaseModel(Model):\n    class Meta:\n        database = db\n\nclass User(BaseModel):\n    name = CharField(unique=True)\n\nclass Tweet(BaseModel):\n    user = ForeignKeyField(User, backref=\"tweets\")\n    text = CharField()\n    likes = IntegerField(default=0)\n\ndb.create_tables([User, Tweet])\nanna = User.create(name=\"Анна\")\nTweet.create(user=anna, text=\"Привет\")\nquery = Tweet.select().join(User).where(User.name == \"Анна\", Tweet.likes >= 0)\nfor t in query:\n    print(t.text)\nwith db.atomic():          # транзакция\n    ...\n```\n\n## Tortoise ORM\nTortoise ORM — асинхронная ORM с синтаксисом, похожим на Django ORM. Её часто используют с FastAPI.\n\n```python\nfrom tortoise import Tortoise, fields, run_async\nfrom tortoise.models import Model\n\nclass Author(Model):\n    id = fields.IntField(primary_key=True)\n    name = fields.CharField(max_length=100)\n\nclass Book(Model):\n    id = fields.IntField(primary_key=True)\n    title = fields.CharField(max_length=200)\n    author = fields.ForeignKeyField(\"models.Author\", related_name=\"books\")\n\nasync def main():\n    await Tortoise.init(db_url=\"sqlite://:memory:\", modules={\"models\": [\"__main__\"]})\n    await Tortoise.generate_schemas()\n    a = await Author.create(name=\"Анна\")\n    await Book.create(title=\"SQL\", author=a)\n    books = await Book.filter(author__name=\"Анна\").prefetch_related(\"author\")\n    print([b.title for b in books])\n\nrun_async(main())\n```\n\nМиграции для Tortoise делает инструмент Aerich.\n\n## Как выбрать ORM\n- **SQLAlchemy** — самая мощная и гибкая, работает с любым фреймворком, есть синхронный и асинхронный режимы; стандарт де-факто.\n- **Django ORM** — если вы пишете на Django: всё встроено, включая админку и миграции.\n- **Peewee** — для небольших проектов и скриптов, когда нужна простота.\n- **Tortoise ORM** — асинхронные проекты в стиле Django.\n\nКакую бы ORM вы ни выбрали, помните про N+1, смотрите на генерируемый SQL и не бойтесь писать чистый SQL там, где он проще.\n\n## Итоги\n- «Многие ко многим» — связующая таблица и `relationship(secondary=...)`.\n- Ленивая загрузка выполняет запрос при обращении к связи (риск N+1); жадная (`selectinload`, `joinedload`) загружает связи заранее.\n- Запросы строятся `select()`, фильтры — `where()`, соединения — `join()`/`outerjoin()`.\n- `session.begin()` и `begin_nested()` управляют транзакциями и точками сохранения.\n- Миграции версионируют схему; Alembic генерирует и применяет их для SQLAlchemy.\n- Async SQLAlchemy работает через `AsyncSession` и асинхронные драйверы; Django ORM, Peewee и Tortoise — альтернативы со своим синтаксисом.\n",
    "tasks": [
      {
        "q": "Связь «многие ко многим» через связующую таблицу.\n\nСоздайте в памяти таблицы students(id INTEGER PRIMARY KEY, name TEXT UNIQUE), courses(id INTEGER PRIMARY KEY, title TEXT UNIQUE) и enrollments(student_id, course_id, PRIMARY KEY (student_id, course_id)). Студентов и курсы добавляйте по мере появления командой INSERT OR IGNORE (повтор имени просто пропускается). Записи на курс тоже вставляйте через INSERT OR IGNORE — повторная запись того же студента на тот же курс будет пропущена благодаря составному ключу.\n\nВходные данные:\nНесколько строк вида «студент: курс1, курс2, …», последняя строка — END. Имя студента и названия курсов не содержат запятых и двоеточий; пробелы вокруг них нужно убрать. Один студент может встречаться в нескольких строках.\n\nВыходные данные:\nДля каждого курса, по алфавиту названий, — строка «курс (k): студент1, студент2», где k — число студентов курса, а имена перечислены по алфавиту через «, ». Последняя строка — общее число строк в таблице enrollments.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.executescript('''\nCREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT UNIQUE);\nCREATE TABLE courses (id INTEGER PRIMARY KEY, title TEXT UNIQUE);\nCREATE TABLE enrollments (\n    student_id INTEGER REFERENCES students(id),\n    course_id INTEGER REFERENCES courses(id),\n    PRIMARY KEY (student_id, course_id)\n);\n''')\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    name, rest = line.split(\":\")\n    name = name.strip()\n    conn.execute(\"INSERT OR IGNORE INTO students(name) VALUES (?)\", (name,))\n    for title in rest.split(\",\"):\n        title = title.strip()\n        conn.execute(\"INSERT OR IGNORE INTO courses(title) VALUES (?)\", (title,))\n        conn.execute('''INSERT OR IGNORE INTO enrollments\n                        SELECT s.id, c.id FROM students s, courses c\n                        WHERE s.name = ? AND c.title = ?''', (name, title))\nsql = '''SELECT c.title, COUNT(*) FROM courses c\n         JOIN enrollments e ON e.course_id = c.id\n         GROUP BY c.id ORDER BY c.title'''\nfor title, cnt in conn.execute(sql).fetchall():\n    names = [r[0] for r in conn.execute('''SELECT s.name FROM students s\n        JOIN enrollments e ON e.student_id = s.id\n        JOIN courses c ON c.id = e.course_id WHERE c.title = ? ORDER BY s.name''', (title,))]\n    print(f\"{title} ({cnt}): {', '.join(names)}\")\nprint(conn.execute(\"SELECT COUNT(*) FROM enrollments\").fetchone()[0])",
        "method": "Связь «многие ко многим» хранится в связующей таблице с двумя внешними ключами — так же устроен relationship(secondary=...) в SQLAlchemy и ManyToManyField в Django. Составной первичный ключ (student_id, course_id) не даёт записать студента на курс дважды, а INSERT OR IGNORE превращает такую попытку в «ничего не делать». Чтение связи — два JOIN через связующую таблицу.",
        "tests": [
          {
            "input": "Анна: SQL, Python\nБорис: SQL\nАнна: SQL\nEND",
            "expected": "Python (1): Анна\nSQL (2): Анна, Борис\n3"
          },
          {
            "input": "Вера: Git\nEND",
            "expected": "Git (1): Вера\n1"
          },
          {
            "input": "b: x, y, z\na: z\nc: y, x\nb: z, x\nEND",
            "expected": "x (2): b, c\ny (2): b, c\nz (2): a, b\n6"
          }
        ]
      },
      {
        "q": "Проблема N+1: сравните три способа загрузить авторов вместе с их книгами по числу запросов SELECT.\n\nТаблицы в памяти: authors(id INTEGER PRIMARY KEY, name TEXT) и books(id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER). Каждый способ строит словарь «имя автора → отсортированный список названий книг» для всех авторов:\n- lazy — один запрос за всеми авторами и затем отдельный запрос за книгами каждого автора;\n- selectin — запрос за авторами и один запрос за книгами всех авторов сразу: author_id IN (?, ?, …);\n- joined — один запрос с LEFT JOIN.\nЗапросы считайте через conn.set_trace_callback (только тексты, начинающиеся с SELECT), отдельно для каждого способа.\n\nВходные данные:\nПервая строка — имена авторов через пробел (разные). Далее строки «автор;название книги», последняя строка — END. Книг может не быть.\n\nВыходные данные:\n- три строки «lazy N», «selectin N», «joined N» — число SELECT-запросов каждого способа;\n- строка same, если три словаря одинаковые (иначе different);\n- для каждого автора, по алфавиту, строка «автор: число книг».",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT)\")\nconn.execute(\"CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER)\")\nconn.executemany(\"INSERT INTO authors(name) VALUES (?)\", [(n,) for n in input().split()])\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    a, t = line.split(\";\")\n    conn.execute(\"INSERT INTO books(title, author_id) SELECT ?, id FROM authors WHERE name = ?\", (t, a))\n\nlog = []\nconn.set_trace_callback(lambda s: log.append(s) if s.lstrip().upper().startswith(\"SELECT\") else None)\n\ndef lazy():\n    res = {}\n    for aid, name in conn.execute(\"SELECT id, name FROM authors\").fetchall():\n        res[name] = sorted(t for (t,) in conn.execute(\"SELECT title FROM books WHERE author_id = ?\", (aid,)))\n    return res\n\ndef selectin():\n    authors = conn.execute(\"SELECT id, name FROM authors\").fetchall()\n    res = {name: [] for _, name in authors}\n    by_id = {aid: name for aid, name in authors}\n    if authors:\n        marks = \", \".join(\"?\" * len(authors))\n        for t, aid in conn.execute(f\"SELECT title, author_id FROM books WHERE author_id IN ({marks})\", list(by_id)):\n            res[by_id[aid]].append(t)\n    return {k: sorted(v) for k, v in res.items()}\n\ndef joined():\n    res = {}\n    for name, t in conn.execute(\"SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id\"):\n        res.setdefault(name, [])\n        if t is not None:\n            res[name].append(t)\n    return {k: sorted(v) for k, v in res.items()}\n\nresults = []\nfor fn in (lazy, selectin, joined):\n    log.clear()\n    results.append(fn())\n    print(fn.__name__, len(log))\nif results[0] == results[1] == results[2]:\n    print(\"same\")\nfor name in sorted(results[0]):\n    print(f\"{name}: {len(results[0][name])}\")",
        "method": "Ленивая загрузка делает 1 запрос за списком и ещё по запросу на каждый объект — 1 + N запросов. selectinload собирает все ключи и загружает связанные строки одним запросом с IN — всего 2 запроса при любом N. joinedload делает один запрос с LEFT JOIN, но строки родителя повторяются. Результат у всех стратегий одинаковый — разница только в числе обращений к базе.",
        "tests": [
          {
            "input": "Пушкин Толстой Гоголь\nПушкин;Онегин\nТолстой;Война и мир\nПушкин;Дубровский\nEND",
            "expected": "lazy 4\nselectin 2\njoined 1\nsame\nГоголь: 0\nПушкин: 2\nТолстой: 1"
          },
          {
            "input": "Один\nEND",
            "expected": "lazy 2\nselectin 2\njoined 1\nsame\nОдин: 0"
          },
          {
            "input": "a b c d e\na;1\nb;2\nc;3\nd;4\ne;5\ne;6\nEND",
            "expected": "lazy 6\nselectin 2\njoined 1\nsame\na: 1\nb: 1\nc: 1\nd: 1\ne: 2"
          }
        ]
      },
      {
        "q": "Жадная загрузка selectin вручную: два запроса вместо N+1.\n\nТаблицы в памяти: users(id INTEGER PRIMARY KEY, name TEXT, age INTEGER) и posts(id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT); id назначаются по порядку ввода. Первым запросом выберите пользователей с age >= A по возрастанию id. Вторым запросом загрузите посты ВСЕХ найденных пользователей сразу: «SELECT user_id, title FROM posts WHERE user_id IN (?, ?, …) ORDER BY id» — знаков «?» столько, сколько найдено пользователей.\n\nВходные данные:\n- первая строка — целое число n (от 1 до 20), далее n строк «имя возраст» (имя — одно слово, имена разные);\n- затем целое число m (от 0 до 50) и m строк «имя_автора;заголовок» (автор — один из пользователей);\n- последняя строка — целое число A (минимальный возраст).\n\nВыходные данные:\nПервая строка — точный текст второго запроса, например «SELECT user_id, title FROM posts WHERE user_id IN (?, ?) ORDER BY id», или «второй запрос не нужен», если ни один пользователь не подошёл (тогда больше ничего не выводится). Затем для каждого найденного пользователя по возрастанию id — строка «имя: заголовок1; заголовок2» (посты в порядке их id, разделитель «; ») или «имя: -», если постов нет.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)\")\nconn.execute(\"CREATE TABLE posts (id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT)\")\nfor _ in range(int(input())):\n    name, age = input().split()\n    conn.execute(\"INSERT INTO users(name, age) VALUES (?, ?)\", (name, int(age)))\nfor _ in range(int(input())):\n    name, title = input().split(\";\")\n    conn.execute(\"INSERT INTO posts(user_id, title) SELECT id, ? FROM users WHERE name = ?\", (title, name))\na = int(input())\nusers = conn.execute(\"SELECT id, name FROM users WHERE age >= ? ORDER BY id\", (a,)).fetchall()\nposts = {uid: [] for uid, _ in users}\nif users:\n    sql = f\"SELECT user_id, title FROM posts WHERE user_id IN ({', '.join('?' * len(users))}) ORDER BY id\"\n    print(sql)\n    for uid, title in conn.execute(sql, [uid for uid, _ in users]):\n        posts[uid].append(title)\nelse:\n    print(\"второй запрос не нужен\")\nfor uid, name in users:\n    print(f\"{name}: {'; '.join(posts[uid]) if posts[uid] else '-'}\")",
        "method": "Именно так работает selectinload: после основного запроса ORM собирает первичные ключи загруженных объектов и одним запросом с IN получает все связанные строки, а затем раскладывает их по объектам. Количество «?» должно совпадать с числом значений; ', '.join('?' * k) даёт «?, ?, ?». При пустом списке запрос с IN () невалиден, поэтому его пропускают.",
        "tests": [
          {
            "input": "3\nАнна 25\nБорис 15\nВера 30\n3\nАнна;Привет\nВера;SQL\nАнна;ORM\n18",
            "expected": "SELECT user_id, title FROM posts WHERE user_id IN (?, ?) ORDER BY id\nАнна: Привет; ORM\nВера: SQL"
          },
          {
            "input": "1\nГлеб 10\n0\n18",
            "expected": "второй запрос не нужен"
          },
          {
            "input": "2\nx 40\ny 50\n1\ny;пост\n0",
            "expected": "SELECT user_id, title FROM posts WHERE user_id IN (?, ?) ORDER BY id\nx: -\ny: пост"
          }
        ]
      },
      {
        "q": "Фильтры в стиле Django ORM: превратите строку вида price__gte=150 в условие SQL с параметрами.\n\nТаблица products(name TEXT, price INTEGER, category TEXT) в памяти. Каждый фильтр — «поле__операция=значение» или «поле=значение» (точное равенство, «поле = ?»). Операции:\n- gt → «поле > ?», gte → «поле >= ?», lt → «поле < ?», lte → «поле <= ?»;\n- contains → «поле LIKE ?» с параметром '%значение%';\n- startswith → «поле LIKE ?» с параметром 'значение%';\n- in → значения через запятую, «поле IN (?, ?, …)» с параметром на каждое значение.\nЗначения, состоящие только из цифр, превращайте в int. Условия объединяйте через « AND » в порядке ввода.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк «название цена категория» (по одному слову, цена — целое число). Последняя строка — фильтры через пробел (хотя бы один).\n\nВыходные данные:\nТри строки:\n1) текст условия без слова WHERE, например «price >= ? AND name LIKE ?»;\n2) список параметров, напечатанный через print(список), например [150, 'ча%'];\n3) названия найденных товаров через пробел, упорядоченные по цене, затем по названию, или «-», если ничего не найдено.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (name TEXT, price INTEGER, category TEXT)\")\nfor _ in range(int(input())):\n    name, price, cat = input().split()\n    conn.execute(\"INSERT INTO products VALUES (?, ?, ?)\", (name, int(price), cat))\n\nOPS = {\"gt\": \">\", \"gte\": \">=\", \"lt\": \"<\", \"lte\": \"<=\"}\nconv = lambda v: int(v) if v.isdigit() else v\nparts, params = [], []\nfor item in input().split():\n    key, value = item.split(\"=\", 1)\n    field, _, op = key.partition(\"__\")\n    if op == \"\":\n        parts.append(f\"{field} = ?\"); params.append(conv(value))\n    elif op in OPS:\n        parts.append(f\"{field} {OPS[op]} ?\"); params.append(conv(value))\n    elif op == \"contains\":\n        parts.append(f\"{field} LIKE ?\"); params.append(f\"%{value}%\")\n    elif op == \"startswith\":\n        parts.append(f\"{field} LIKE ?\"); params.append(f\"{value}%\")\n    elif op == \"in\":\n        vals = [conv(v) for v in value.split(\",\")]\n        parts.append(f\"{field} IN ({', '.join('?' * len(vals))})\"); params.extend(vals)\nwhere = \" AND \".join(parts)\nprint(where)\nprint(params)\nnames = [r[0] for r in conn.execute(f\"SELECT name FROM products WHERE {where} ORDER BY price, name\", params)]\nprint(\" \".join(names) if names else \"-\")",
        "method": "Django ORM разбирает имя аргумента filter(price__gte=100) по двойному подчёркиванию: слева поле, справа операция (lookup). Каждая операция превращается в фрагмент SQL с параметром, фрагменты соединяются через AND — так filter с несколькими аргументами и работает. Значения не вклеиваются в текст запроса, а передаются отдельно. str.partition('__') удобно делит строку по первому разделителю.",
        "tests": [
          {
            "input": "4\nчай 150 напитки\nкофе 400 напитки\nсыр 600 еда\nчайник 2000 техника\nprice__gte=150 name__startswith=ча",
            "expected": "price >= ? AND name LIKE ?\n[150, 'ча%']\nчай чайник"
          },
          {
            "input": "3\na 10 x\nb 20 y\nc 30 z\ncategory__in=x,z price__lt=25",
            "expected": "category IN (?, ?) AND price < ?\n['x', 'z', 25]\na"
          },
          {
            "input": "2\nmilk 80 food\nbread 40 food\nname__contains=zzz category=food",
            "expected": "name LIKE ? AND category = ?\n['%zzz%', 'food']\n-"
          }
        ]
      },
      {
        "q": "Сортировка и пагинация, как order_by и срезы в ORM.\n\nТаблица products(id INTEGER PRIMARY KEY, title TEXT, price INTEGER) в памяти. Поле сортировки «-price» означает «price DESC», а «title» — «title ASC». Постройте запрос «SELECT title, price FROM products ORDER BY … LIMIT ? OFFSET ?» (поля сортировки через «, »), где LIMIT = размер страницы, OFFSET = (номер страницы − 1) × размер.\n\nВходные данные:\n- первая строка — целое число n (от 1 до 50), далее n строк «название цена» (название — одно слово, цена — целое число);\n- следующая строка — поля сортировки через пробел (title или price, с минусом или без);\n- последняя строка — два целых числа «размер_страницы номер_страницы» (оба от 1, страницы нумеруются с 1).\n\nВыходные данные:\n- первая строка — текст запроса, например «SELECT title, price FROM products ORDER BY price DESC, title ASC LIMIT ? OFFSET ?»;\n- затем строки выбранной страницы в формате «название цена» (если страница пустая, таких строк нет);\n- последняя строка — «страница p из k», где p — номер запрошенной страницы, k — общее число страниц (n / размер с округлением вверх, но не меньше 1).",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER)\")\nn = int(input())\nfor _ in range(n):\n    title, price = input().split()\n    conn.execute(\"INSERT INTO products(title, price) VALUES (?, ?)\", (title, int(price)))\norder = []\nfor f in input().split():\n    order.append(f\"{f[1:]} DESC\" if f.startswith(\"-\") else f\"{f} ASC\")\nsize, page = map(int, input().split())\nsql = f\"SELECT title, price FROM products ORDER BY {', '.join(order)} LIMIT ? OFFSET ?\"\nprint(sql)\nfor title, price in conn.execute(sql, (size, (page - 1) * size)):\n    print(title, price)\ntotal = conn.execute(\"SELECT COUNT(*) FROM products\").fetchone()[0]\npages = max(1, (total + size - 1) // size)\nprint(f\"страница {page} из {pages}\")",
        "method": "order_by('-price', 'title') в ORM превращается в ORDER BY price DESC, title ASC — порядок полей важен: второе поле работает только при равенстве первого. Пагинация — это LIMIT размер OFFSET (номер - 1) * размер. Число страниц — деление с округлением вверх: (total + size - 1) // size. Чтобы страницы не «плыли», сортировка должна быть однозначной.",
        "tests": [
          {
            "input": "5\nA 100\nB 300\nC 100\nD 200\nE 300\n-price title\n2 2",
            "expected": "SELECT title, price FROM products ORDER BY price DESC, title ASC LIMIT ? OFFSET ?\nD 200\nA 100\nстраница 2 из 3"
          },
          {
            "input": "1\nX 5\nprice\n10 1",
            "expected": "SELECT title, price FROM products ORDER BY price ASC LIMIT ? OFFSET ?\nX 5\nстраница 1 из 1"
          },
          {
            "input": "4\nd 1\nc 2\nb 3\na 4\ntitle\n3 2",
            "expected": "SELECT title, price FROM products ORDER BY title ASC LIMIT ? OFFSET ?\nd 1\nстраница 2 из 2"
          }
        ]
      },
      {
        "q": "Соединение и агрегаты для всех пользователей — аналог select(User.name, func.count(Post.id), func.sum(Post.likes)).outerjoin(Post).group_by(User.id).\n\nТаблицы в памяти: users(id INTEGER PRIMARY KEY, name TEXT) и posts(id INTEGER PRIMARY KEY, user_id INTEGER, likes INTEGER). Используйте LEFT JOIN, чтобы пользователи без постов не потерялись, и COALESCE(SUM(…), 0), чтобы вместо NULL был 0.\n\nВходные данные:\nПервая строка — имена пользователей через пробел (разные). Далее строки «имя лайки» — каждая строка означает один пост этого пользователя с указанным числом лайков (целое ≥ 0); последняя строка — END. Хотя бы у одного пользователя есть пост.\n\nВыходные данные:\nДля каждого пользователя строка «имя число_постов сумма_лайков» (у пользователя без постов — «имя 0 0»), упорядоченные по числу постов по убыванию, затем по имени по алфавиту. Последняя строка — имя пользователя с наибольшей суммой лайков среди тех, у кого есть посты (при равенстве — первое по алфавиту).",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\")\nconn.execute(\"CREATE TABLE posts (id INTEGER PRIMARY KEY, user_id INTEGER, likes INTEGER)\")\nconn.executemany(\"INSERT INTO users(name) VALUES (?)\", [(n,) for n in input().split()])\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    name, likes = line.split()\n    conn.execute(\"INSERT INTO posts(user_id, likes) SELECT id, ? FROM users WHERE name = ?\", (int(likes), name))\nsql = '''SELECT u.name, COUNT(p.id) AS cnt, COALESCE(SUM(p.likes), 0) AS total\n         FROM users u LEFT JOIN posts p ON p.user_id = u.id\n         GROUP BY u.id, u.name\n         ORDER BY cnt DESC, u.name'''\nfor row in conn.execute(sql):\n    print(*row)\nbest = conn.execute('''SELECT u.name FROM users u JOIN posts p ON p.user_id = u.id\n                       GROUP BY u.id, u.name ORDER BY SUM(p.likes) DESC, u.name LIMIT 1''').fetchone()\nprint(best[0])",
        "method": "outerjoin в SQLAlchemy — это LEFT OUTER JOIN: пользователи без постов остаются в результате. COUNT(p.id) считает только непустые id, поэтому даёт 0, а SUM от одних NULL равен NULL — его заменяет COALESCE. Для «лучшего автора» нужен обычный JOIN: пользователи без постов не участвуют.",
        "tests": [
          {
            "input": "Анна Борис Вера\nАнна 10\nВера 5\nАнна 1\nВера 20\nEND",
            "expected": "Анна 2 11\nВера 2 25\nБорис 0 0\nВера"
          },
          {
            "input": "Глеб Дина\nДина 0\nEND",
            "expected": "Дина 1 0\nГлеб 0 0\nДина"
          },
          {
            "input": "z y x\nx 3\ny 3\nz 1\nz 5\nEND",
            "expected": "z 2 6\nx 1 3\ny 1 3\nz"
          }
        ]
      },
      {
        "q": "Вложенные транзакции через SAVEPOINT (аналог session.begin_nested() в SQLAlchemy): ошибка одной вставки отменяет только её, а не весь пакет.\n\nОткройте соединение sqlite3.connect(\":memory:\", isolation_level=None) — так BEGIN/COMMIT пишутся вручную — и создайте таблицу users(email TEXT PRIMARY KEY, age INTEGER CHECK (age >= 0)). Каждый пакет выполняйте между BEGIN и COMMIT. Каждую вставку делайте так: SAVEPOINT sp; INSERT; если возникла sqlite3.IntegrityError (повтор email или отрицательный возраст) — ROLLBACK TO sp; в любом случае затем RELEASE sp.\n\nВходные данные:\nНесколько строк-пакетов, последняя строка — END. В пакете — пользователи через пробел в виде «email:возраст» (email без пробелов и двоеточий, возраст — целое число, может быть отрицательным).\n\nВыходные данные:\nПосле каждого пакета — строка «сохранено a, ошибок b» (a — сколько вставок пакета прошло, b — сколько отменено). После END — все сохранённые пользователи в формате «email возраст», упорядоченные по email.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\", isolation_level=None)\nconn.execute(\"CREATE TABLE users (email TEXT PRIMARY KEY, age INTEGER CHECK (age >= 0))\")\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    saved = failed = 0\n    conn.execute(\"BEGIN\")\n    for item in line.split():\n        email, age = item.split(\":\")\n        conn.execute(\"SAVEPOINT sp\")\n        try:\n            conn.execute(\"INSERT INTO users VALUES (?, ?)\", (email, int(age)))\n            saved += 1\n        except sqlite3.IntegrityError:\n            conn.execute(\"ROLLBACK TO sp\")\n            failed += 1\n        conn.execute(\"RELEASE sp\")\n    conn.execute(\"COMMIT\")\n    print(f\"сохранено {saved}, ошибок {failed}\")\nfor email, age in conn.execute(\"SELECT email, age FROM users ORDER BY email\"):\n    print(email, age)",
        "method": "Точка сохранения позволяет откатить часть транзакции, не теряя остальную работу: ROLLBACK TO sp отменяет только неудачную вставку, а внешняя транзакция продолжается и фиксируется COMMIT. Ровно так работает session.begin_nested() в SQLAlchemy. С isolation_level=None модуль sqlite3 не открывает транзакции сам, и все команды BEGIN/SAVEPOINT/COMMIT пишем явно.",
        "tests": [
          {
            "input": "a@x:20 b@x:-1 c@x:30\nd@x:5 a@x:99\nEND",
            "expected": "сохранено 2, ошибок 1\nсохранено 1, ошибок 1\na@x 20\nc@x 30\nd@x 5"
          },
          {
            "input": "q@x:0\nEND",
            "expected": "сохранено 1, ошибок 0\nq@x 0"
          },
          {
            "input": "m@x:1 m@x:2 n@x:-5 o@x:3\nEND",
            "expected": "сохранено 2, ошибок 2\nm@x 1\no@x 3"
          }
        ]
      },
      {
        "q": "Миграции, как в Alembic: номер версии схемы хранится в самой базе — в PRAGMA user_version (в новой базе он равен 0).\n\nМиграции (номер: upgrade / downgrade):\n1: CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT) / DROP TABLE users\n2: ALTER TABLE users ADD COLUMN email TEXT / ALTER TABLE users DROP COLUMN email\n3: CREATE INDEX ix_users_email ON users(email) / DROP INDEX ix_users_email\n4: ALTER TABLE users ADD COLUMN age INTEGER DEFAULT 0 / ALTER TABLE users DROP COLUMN age\nЧтобы довести базу до целевой версии: при повышении применяйте upgrade следующих номеров по возрастанию, при понижении — downgrade по убыванию (от текущей версии до целевой + 1). После каждого шага записывайте новый номер: PRAGMA user_version = N.\n\nВходные данные:\nНесколько строк, в каждой — целевая версия (целое число от 0 до 4). Последняя строка — END.\n\nВыходные данные:\nДля каждой целевой версии — одна строка с выполненными шагами через пробел, например «up 1 up 2» или «down 4 down 3», или «nothing», если база уже на этой версии. После END:\n- строка «версия столбцы»: текущая user_version и имена столбцов таблицы users через пробел (из PRAGMA table_info(users)), или «версия нет таблицы», если таблицы users нет;\n- строка с числом индексов в базе, имя которых начинается с «ix_».",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nMIGRATIONS = {\n    1: (\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\", \"DROP TABLE users\"),\n    2: (\"ALTER TABLE users ADD COLUMN email TEXT\", \"ALTER TABLE users DROP COLUMN email\"),\n    3: (\"CREATE INDEX ix_users_email ON users(email)\", \"DROP INDEX ix_users_email\"),\n    4: (\"ALTER TABLE users ADD COLUMN age INTEGER DEFAULT 0\", \"ALTER TABLE users DROP COLUMN age\"),\n}\n\nconn = sqlite3.connect(\":memory:\")\n\ndef version():\n    return conn.execute(\"PRAGMA user_version\").fetchone()[0]\n\ndef migrate(target):\n    steps = []\n    cur = version()\n    while cur < target:\n        cur += 1\n        conn.execute(MIGRATIONS[cur][0])\n        conn.execute(f\"PRAGMA user_version = {cur}\")\n        steps.append(f\"up {cur}\")\n    while cur > target:\n        conn.execute(MIGRATIONS[cur][1])\n        steps.append(f\"down {cur}\")\n        cur -= 1\n        conn.execute(f\"PRAGMA user_version = {cur}\")\n    conn.commit()\n    return steps\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    steps = migrate(int(line))\n    print(\" \".join(steps) if steps else \"nothing\")\ncols = [r[1] for r in conn.execute(\"PRAGMA table_info(users)\")]\nprint(version(), \" \".join(cols) if cols else \"нет таблицы\")\nprint(conn.execute(\"SELECT COUNT(*) FROM sqlite_master WHERE type = 'index' AND name LIKE 'ix!_%' ESCAPE '!'\").fetchone()[0])",
        "method": "Инструмент миграций хранит в базе номер текущей версии (Alembic — в таблице alembic_version, мы — в PRAGMA user_version) и применяет только недостающие шаги по порядку. Откат идёт в обратном порядке функциями downgrade. Повторный запуск с той же целью ничего не делает — миграции идемпотентны на уровне версии. Номер версии подставлен в PRAGMA f-строкой, так как PRAGMA не принимает параметры «?»; это безопасно, потому что значение — наше целое число.",
        "tests": [
          {
            "input": "2\n4\n4\nEND",
            "expected": "up 1 up 2\nup 3 up 4\nnothing\n4 id name email age\n1"
          },
          {
            "input": "3\n1\nEND",
            "expected": "up 1 up 2 up 3\ndown 3 down 2\n1 id name\n0"
          },
          {
            "input": "4\n0\n2\nEND",
            "expected": "up 1 up 2 up 3 up 4\ndown 4 down 3 down 2 down 1\nup 1 up 2\n2 id name email\n0"
          }
        ]
      },
      {
        "q": "Ленивый QuerySet, как в Django ORM: цепочка filter/order_by ничего не запрашивает у базы, пока результат не понадобится.\n\nТаблица products(name TEXT, price INTEGER, category TEXT) в памяти. Реализуйте класс QuerySet:\n- filter(**условия) — условия «поле=значение» (равенство) и «поле__gte=значение» (>=); возвращает НОВЫЙ QuerySet, базу не трогает;\n- order_by(\"поле\" или \"-поле\") — тоже новый QuerySet без запроса;\n- итерация (for, list) и len() выполняют SELECT один раз и запоминают результат (повторно запрос не делается);\n- count() всегда выполняет отдельный SELECT COUNT(*).\nЗапросы считайте через conn.set_trace_callback (только тексты, начинающиеся с SELECT). Выполните: qs = QuerySet().filter(price__gte=P); qs2 = qs.filter(category=C).order_by(\"-price\").\n\nВходные данные:\n- первая строка — целое число n (от 1 до 30), далее n строк «название цена категория» (по одному слову, цена — целое число);\n- предпоследняя строка — целое число P (минимальная цена);\n- последняя строка — категория C (одно слово).\n\nВыходные данные:\nШесть строк по порядку:\n1) число выполненных SELECT сразу после построения qs и qs2 (должно быть 0);\n2) названия товаров из qs2 через пробел (от дорогих к дешёвым) или «-», если их нет;\n3) len(qs2);\n4) снова число выполненных SELECT;\n5) qs.count();\n6) итоговое число выполненных SELECT.",
        "lang": "python",
        "starter": "",
        "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (name TEXT, price INTEGER, category TEXT)\")\nfor _ in range(int(input())):\n    name, price, cat = input().split()\n    conn.execute(\"INSERT INTO products VALUES (?, ?, ?)\", (name, int(price), cat))\nqueries = []\nconn.set_trace_callback(lambda s: queries.append(s) if s.startswith(\"SELECT\") else None)\n\nclass QuerySet:\n    def __init__(self, conds=(), order=None):\n        self.conds, self.order, self._cache = list(conds), order, None\n\n    def filter(self, **kw):\n        conds = list(self.conds)\n        for key, value in kw.items():\n            field, _, op = key.partition(\"__\")\n            conds.append((f\"{field} >= ?\" if op == \"gte\" else f\"{field} = ?\", value))\n        return QuerySet(conds, self.order)\n\n    def order_by(self, field):\n        return QuerySet(self.conds, field)\n\n    def _where(self):\n        if not self.conds:\n            return \"\", []\n        return \" WHERE \" + \" AND \".join(c for c, _ in self.conds), [v for _, v in self.conds]\n\n    def _fetch(self):\n        if self._cache is None:\n            where, params = self._where()\n            sql = \"SELECT name FROM products\" + where\n            if self.order:\n                f = self.order\n                sql += f\" ORDER BY {f[1:]} DESC\" if f.startswith(\"-\") else f\" ORDER BY {f}\"\n            self._cache = [r[0] for r in conn.execute(sql, params)]\n        return self._cache\n\n    def __iter__(self):\n        return iter(self._fetch())\n\n    def __len__(self):\n        return len(self._fetch())\n\n    def count(self):\n        where, params = self._where()\n        return conn.execute(\"SELECT COUNT(*) FROM products\" + where, params).fetchone()[0]\n\np = int(input())\nc = input()\nqs = QuerySet().filter(price__gte=p)\nqs2 = qs.filter(category=c).order_by(\"-price\")\nprint(len(queries))\nnames = list(qs2)\nprint(\" \".join(names) if names else \"-\")\nprint(len(qs2))\nprint(len(queries))\nprint(qs.count())\nprint(len(queries))",
        "method": "QuerySet в Django ленив: filter и order_by лишь накапливают условия и возвращают новый объект, поэтому до первого обращения к данным запросов 0. Итерация выполняет один SELECT и кэширует результат — повторный len() уже не идёт в базу. count() специально выполняет SELECT COUNT(*) в базе, не загружая строки. Понимание того, когда именно выполняется запрос, — ключ к производительности при работе с любой ORM.",
        "tests": [
          {
            "input": "4\nчай 150 напитки\nкофе 400 напитки\nсок 90 напитки\nсыр 600 еда\n100\nнапитки",
            "expected": "0\nкофе чай\n2\n1\n3\n2"
          },
          {
            "input": "1\nx 1 a\n5\na",
            "expected": "0\n-\n0\n1\n0\n2"
          },
          {
            "input": "3\na 10 k\nb 30 k\nc 20 k\n10\nk",
            "expected": "0\nb c a\n3\n1\n3\n2"
          }
        ]
      },
      {
        "q": "Асинхронный SQLAlchemy и миграции Alembic.\n\nЧто сделать:\n1) Установите пакеты: pip install sqlalchemy aiosqlite alembic.\n2) Напишите асинхронную функцию get_users_with_posts(session), которая через AsyncSession загружает всех пользователей вместе с их постами жадно (select(User).options(selectinload(User.posts))).\n3) Напишите функцию main(): создайте движок create_async_engine(\"sqlite+aiosqlite:///blog.db\"), создайте таблицы (conn.run_sync(Base.metadata.create_all)), вызовите get_users_with_posts и выведите для каждого пользователя «имя: число постов». Запустите через asyncio.run(main()).\n4) Запишите команды Alembic: инициализация папки миграций, автоматическая генерация миграции «add users.age», применение миграции и откат на один шаг.\n5) Напишите функции upgrade() и downgrade() этой миграции: добавление и удаление столбца age (op.add_column / op.drop_column).\n\nРезультат:\nПрограмма запускается без ошибок и печатает строки «имя: число постов»; после «alembic upgrade head» в таблице users появляется столбец age, а после «alembic downgrade -1» он исчезает. Задача проверяется вручную.",
        "check": false,
        "lang": "python",
        "starter": "import asyncio\nfrom sqlalchemy import select\nfrom sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker\nfrom sqlalchemy.orm import selectinload\n# модели User и Post из прошлого урока\n",
        "solution": "import asyncio\nfrom sqlalchemy import select\nfrom sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession\nfrom sqlalchemy.orm import selectinload\nfrom models import Base, User   # модели User/Post с relationship posts\n\nasync def get_users_with_posts(session: AsyncSession):\n    result = await session.scalars(\n        select(User).options(selectinload(User.posts)).order_by(User.username)\n    )\n    return result.all()\n\nasync def main():\n    engine = create_async_engine(\"sqlite+aiosqlite:///blog.db\")\n    async with engine.begin() as conn:\n        await conn.run_sync(Base.metadata.create_all)\n    SessionLocal = async_sessionmaker(engine, expire_on_commit=False)\n    async with SessionLocal() as session:\n        for user in await get_users_with_posts(session):\n            print(f\"{user.username}: {len(user.posts)}\")\n    await engine.dispose()\n\nasyncio.run(main())\n\n# --- Alembic (в терминале) ---\n# alembic init migrations\n#   в alembic.ini: sqlalchemy.url = sqlite:///blog.db\n#   в migrations/env.py: from models import Base; target_metadata = Base.metadata\n# alembic revision --autogenerate -m \"add users.age\"\n# alembic upgrade head\n# alembic downgrade -1        # откат при необходимости\n\n# --- migrations/versions/xxxx_add_users_age.py ---\n# def upgrade():\n#     op.add_column(\"users\", sa.Column(\"age\", sa.Integer(), nullable=True))\n#\n# def downgrade():\n#     op.drop_column(\"users\", \"age\")\n",
        "method": "В асинхронном режиме все обращения к базе ожидаются через await, а ленивая загрузка связей недоступна — поэтому посты загружаются жадно через selectinload. expire_on_commit=False позволяет читать атрибуты объектов после commit без повторного запроса. create_all синхронный, поэтому вызывается через conn.run_sync. Alembic сравнивает Base.metadata с базой и генерирует скрипт миграции; его нужно просмотреть и применить командой alembic upgrade head."
      }
    ],
    "quiz": [
      {
        "q": "Как в реляционной базе хранится связь «многие ко многим»?",
        "o": [
          "Списком id в текстовом столбце",
          "Внешним ключом в одной из таблиц",
          "Связующей таблицей с двумя внешними ключами",
          "Двумя первичными ключами в одной таблице"
        ],
        "a": 2,
        "e": "В SQLAlchemy такую таблицу указывают в relationship(secondary=...), в Django её создаёт ManyToManyField."
      },
      {
        "q": "Вы загрузили 100 пользователей и в цикле обратились к user.posts при ленивой загрузке. Сколько запросов выполнится?",
        "o": [
          "1",
          "2",
          "100",
          "101"
        ],
        "a": 3,
        "e": "1 запрос за пользователями и по одному на каждого — проблема N+1."
      },
      {
        "q": "Какую стратегию лучше выбрать для загрузки коллекции user.posts для многих пользователей?",
        "o": [
          "selectinload — второй запрос с IN по ключам",
          "lazy='select'",
          "Отдельный session.get для каждого поста",
          "lazy='raise'"
        ],
        "a": 0,
        "e": "selectinload всегда выполняет 2 запроса, независимо от числа пользователей, и не дублирует строки."
      },
      {
        "q": "Почему условие Product.deleted_at is None в where() не работает?",
        "o": [
          "SQLAlchemy не поддерживает NULL",
          "Оператор is нельзя перегрузить: Python вычислит False ещё до построения SQL; нужно .is_(None)",
          "Нужно писать == 'NULL'",
          "where() принимает только строки"
        ],
        "a": 1,
        "e": "Сравнения ==, <, > перегружаются и строят SQL, а is — нет."
      },
      {
        "q": "Что вернёт Django-запрос Book.objects.filter(price__gte=100) в момент вызова?",
        "o": [
          "Список книг",
          "Ленивый QuerySet, запрос к базе ещё не выполнен",
          "Количество книг",
          "Ошибку, так как нет order_by"
        ],
        "a": 1,
        "e": "QuerySet выполняется при итерации, len(), list() и т. п."
      },
      {
        "q": "Чем join() отличается от joinedload() в SQLAlchemy?",
        "o": [
          "Ничем",
          "join() нужен для фильтрации/сортировки по связанной таблице, joinedload() — для загрузки связанных объектов",
          "join() работает только в Core",
          "joinedload() делает INNER JOIN, а join() — LEFT JOIN"
        ],
        "a": 1,
        "e": "join не заполняет relationship-атрибуты, а joinedload заполняет; их можно комбинировать через contains_eager."
      },
      {
        "q": "Что делает session.begin_nested()?",
        "o": [
          "Открывает новое соединение",
          "Создаёт точку сохранения (SAVEPOINT), которую можно откатить отдельно от внешней транзакции",
          "Фиксирует транзакцию",
          "Выполняет миграцию"
        ],
        "a": 1,
        "e": "Ошибка внутри вложенного блока откатывает только его, внешняя транзакция продолжается."
      },
      {
        "q": "Где Alembic хранит номер текущей версии схемы базы?",
        "o": [
          "В файле alembic.ini",
          "В таблице alembic_version в самой базе",
          "В переменной окружения",
          "В models.py"
        ],
        "a": 1,
        "e": "По этому номеру alembic upgrade head понимает, какие миграции ещё не применены."
      },
      {
        "q": "Почему в async SQLAlchemy связи обычно загружают через selectinload?",
        "o": [
          "Ленивая загрузка при обращении к атрибуту требует неявного запроса, что невозможно без await",
          "selectinload быстрее во всех случаях",
          "AsyncSession не поддерживает JOIN",
          "Так требует aiosqlite"
        ],
        "a": 0,
        "e": "Обращение к незагруженной связи в асинхронном коде приводит к ошибке; связи загружают заранее."
      },
      {
        "q": "Какая ORM асинхронная и похожа по синтаксису на Django ORM?",
        "o": [
          "Peewee",
          "SQLAlchemy Core",
          "Tortoise ORM",
          "sqlite3"
        ],
        "a": 2,
        "e": "Tortoise ORM — асинхронная ORM с моделями и фильтрами в стиле Django (author__name=...)."
      }
    ]
  }
]);
