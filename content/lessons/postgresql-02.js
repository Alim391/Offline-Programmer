addLessons("postgresql", [
 {
  "id": "postgresql-88-1",
  "body": "## PostgreSQL как база данных для приложений\nВ первых уроках курса вы работали с PostgreSQL через консоль `psql`: создавали таблицы, вставляли строки, разбирались с типами данных. Но в реальной жизни с базой почти никогда не общается человек — с ней общается **программа**: веб-сервис, бот, скрипт выгрузки отчётов. В этом уроке мы научимся работать с PostgreSQL из Python и разберём то, без чего не обходится ни одно серьёзное приложение: безопасные запросы, транзакции, пул соединений, индексы и хранение JSON.\n\nПочему именно PostgreSQL так популярен у разработчиков:\n\n- **надёжность** — строгое соблюдение ACID, журнал предзаписи (WAL), восстановление после сбоев;\n- **богатые типы** — массивы, JSONB, UUID, диапазоны, геоданные (PostGIS);\n- **мощный SQL** — оконные функции, CTE, `RETURNING`, `ON CONFLICT`, полнотекстовый поиск;\n- **расширяемость** — свои типы, функции, индексы и расширения;\n- **открытая лицензия** — можно бесплатно использовать где угодно.\n\nPostgreSQL работает как **сервер**: отдельный процесс слушает сетевой порт (по умолчанию 5432), а клиенты подключаются к нему по сети. Каждое подключение — это отдельный серверный процесс со своей памятью. Это важная деталь: соединение — дорогой ресурс, и к этому мы вернёмся в разделе о пуле соединений.\n\n> В упражнениях этого урока нет настоящего сервера PostgreSQL: задачи проверяются прямо в браузере. Поэтому для практики CRUD и транзакций мы используем встроенный в Python модуль sqlite3 как **учебную замену** (stand-in). Его API устроен по тому же стандарту DB-API 2.0, что и psycopg, поэтому навыки переносятся почти один в один. Остальные темы (пул, JSONB, индексы) мы будем моделировать на чистом Python.\n\n## psycopg — драйвер PostgreSQL для Python\n**psycopg** — самый распространённый драйвер PostgreSQL для Python. Актуальная версия — **psycopg 3** (пакет `psycopg`); старая версия называется `psycopg2` и до сих пор встречается в проектах. Драйвер переводит вызовы Python в сетевой протокол PostgreSQL и обратно превращает строки результата в объекты Python: `integer` → `int`, `numeric` → `Decimal`, `timestamptz` → `datetime`, `jsonb` → `dict`/`list`, массивы → `list`.\n\nУстановка (на своём компьютере, не в браузере):\n\n```bash\npip install \"psycopg[binary]\"     # драйвер с готовой скомпилированной libpq\npip install psycopg-pool          # пул соединений (понадобится позже)\n```\n\nОсновные объекты, с которыми вы будете работать:\n\n- **connection** (соединение) — сеанс работы с сервером, управляет транзакциями;\n- **cursor** (курсор) — выполняет запросы и выдаёт строки результата;\n- **исключения** — `psycopg.errors.UniqueViolation`, `psycopg.errors.ForeignKeyViolation` и другие, все наследуются от `psycopg.Error`.\n\nТот же стандарт DB-API реализует и `sqlite3`, поэтому сравните:\n\n```python\n# psycopg 3 (PostgreSQL)              # sqlite3 (учебная замена)\nimport psycopg                         import sqlite3\nconn = psycopg.connect(\"dbname=shop\")  conn = sqlite3.connect(\":memory:\")\ncur = conn.cursor()                    cur = conn.cursor()\ncur.execute(\"SELECT %s + 1\", (41,))    cur.execute(\"SELECT ? + 1\", (41,))\nprint(cur.fetchone())   # (42,)        print(cur.fetchone())   # (42,)\n```\n\nЕдинственное заметное отличие — **плейсхолдеры**: psycopg использует `%s` и `%(name)s`, а sqlite3 — `?` и `:name`.\n\n## Подключение\nЧтобы подключиться, драйверу нужны: адрес сервера, порт, имя базы, пользователь и пароль. Их передают **строкой подключения** (conninfo) в одном из двух форматов:\n\n```python\nimport psycopg\n\n# формат \"ключ=значение\"\nconn = psycopg.connect(\"host=localhost port=5432 dbname=shop user=app password=secret\")\n\n# формат URI\nconn = psycopg.connect(\"postgresql://app:secret@localhost:5432/shop\")\n\n# или именованными аргументами\nconn = psycopg.connect(host=\"localhost\", dbname=\"shop\", user=\"app\", password=\"secret\")\n```\n\nХранить пароль прямо в коде нельзя: код попадает в Git, логи, скриншоты. Обычно строку подключения кладут в переменную окружения:\n\n```python\nimport os\nimport psycopg\n\nDSN = os.environ[\"DATABASE_URL\"]   # postgresql://app:secret@db:5432/shop\nwith psycopg.connect(DSN) as conn:\n    print(conn.info.server_version)   # 160002 — PostgreSQL 16.2\n```\n\nВ psycopg 3 соединение — **контекстный менеджер**: при выходе из блока `with` без исключения транзакция фиксируется (commit), при исключении — откатывается (rollback), а соединение закрывается. Это самый безопасный способ работы.\n\nПолезные параметры подключения: `connect_timeout=5` (не ждать сервер вечно), `application_name=billing` (видно в `pg_stat_activity`), `sslmode=require` (шифровать трафик при работе по сети).\n\nТипичные ошибки подключения:\n\n- `connection refused` — сервер не запущен или слушает другой порт/адрес;\n- `password authentication failed` — неверный пароль или правила в `pg_hba.conf`;\n- `database \"shop\" does not exist` — базу забыли создать.\n\n## CRUD: создание, чтение, изменение, удаление\nCRUD — это четыре базовые операции: **Create** (INSERT), **Read** (SELECT), **Update** (UPDATE), **Delete** (DELETE).\n\n### Параметризованные запросы\nГлавное правило работы с базой из кода: **никогда не вставляйте значения в SQL через f-строки или конкатенацию**. Это открывает дорогу SQL-инъекциям:\n\n```python\nname = \"x'; DROP TABLE users; --\"\ncur.execute(f\"SELECT * FROM users WHERE name = '{name}'\")   # ОПАСНО!\ncur.execute(\"SELECT * FROM users WHERE name = %s\", (name,)) # правильно\n```\n\nВо втором случае драйвер передаёт значение отдельно от текста запроса, и никакие кавычки внутри него не могут изменить смысл SQL. Обратите внимание: параметры передаются **кортежем или списком** — даже если параметр один, нужна запятая: `(name,)`. А ещё `%s` пишется **без кавычек** и подходит для любого типа — числа, строки, даты.\n\nЕсли нужен символ `%` в самом запросе (например, в `LIKE`), его удваивают или, лучше, передают шаблон параметром:\n\n```python\ncur.execute(\"SELECT name FROM users WHERE name LIKE %s\", (\"Ан%\",))\n```\n\nИмена таблиц и столбцов параметрами передать нельзя — для них есть модуль `psycopg.sql`:\n\n```python\nfrom psycopg import sql\nquery = sql.SQL(\"SELECT * FROM {} ORDER BY {}\").format(\n    sql.Identifier(\"users\"), sql.Identifier(\"created_at\"))\ncur.execute(query)\n```\n\n### Create и Read\n\n```python\nwith psycopg.connect(DSN) as conn:\n    with conn.cursor() as cur:\n        cur.execute(\n            \"INSERT INTO products (name, price) VALUES (%s, %s) RETURNING id\",\n            (\"Чайник\", 2490))\n        new_id = cur.fetchone()[0]\n        print(new_id)                        # 17\n\n        cur.execute(\"SELECT id, name, price FROM products WHERE price < %(max)s ORDER BY id\",\n                    {\"max\": 3000})\n        for row in cur.fetchall():\n            print(row)                       # (17, 'Чайник', 2490)\n```\n\n`RETURNING` — особенность PostgreSQL: INSERT/UPDATE/DELETE возвращают выбранные столбцы изменённых строк, не нужен отдельный SELECT. Методы чтения: `fetchone()` — одна строка или `None`, `fetchmany(n)` — до n строк, `fetchall()` — все строки. Курсор можно перебирать в цикле `for row in cur`.\n\nСтроки по умолчанию — кортежи. Если удобнее словари, задайте фабрику строк:\n\n```python\nfrom psycopg.rows import dict_row\nwith psycopg.connect(DSN, row_factory=dict_row) as conn:\n    row = conn.execute(\"SELECT id, name FROM products WHERE id = %s\", (17,)).fetchone()\n    print(row[\"name\"])                       # Чайник\n```\n\n### Update и Delete\n\n```python\ncur.execute(\"UPDATE products SET price = price * 0.9 WHERE category = %s\", (\"посуда\",))\nprint(cur.rowcount)        # 12 — сколько строк изменено\ncur.execute(\"DELETE FROM products WHERE id = %s\", (17,))\nprint(cur.rowcount)        # 1 (или 0, если такой строки не было)\n```\n\nДля пакетной вставки используйте `executemany` или, для больших объёмов, `COPY`:\n\n```python\nrows = [(\"Ложка\", 90), (\"Вилка\", 95)]\ncur.executemany(\"INSERT INTO products (name, price) VALUES (%s, %s)\", rows)\n```\n\n### То же самое на sqlite3\nВ задачах мы используем sqlite3. Вот эквивалент — обратите внимание на `?` вместо `%s`:\n\n```python\nimport sqlite3\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER)\")\nconn.execute(\"INSERT INTO products (name, price) VALUES (?, ?)\", (\"Чайник\", 2490))\nconn.execute(\"UPDATE products SET price = ? WHERE name = ?\", (1990, \"Чайник\"))\nprint(conn.execute(\"SELECT name, price FROM products\").fetchall())\n# [('Чайник', 1990)]\n```\n\n## Transactions: транзакции\n**Транзакция** — группа операций, которая выполняется по принципу «всё или ничего». Классический пример — перевод денег: списать с одного счёта и зачислить на другой. Если программа упадёт между этими шагами, деньги не должны исчезнуть.\n\nСвойства транзакций описывают аббревиатурой **ACID**: атомарность (всё или ничего), согласованность (ограничения соблюдаются), изоляция (параллельные транзакции не мешают друг другу), долговечность (зафиксированное не теряется при сбое).\n\n### Транзакции в psycopg\nВ psycopg по умолчанию первая команда **неявно открывает транзакцию**, и она остаётся открытой, пока вы не вызовете `conn.commit()` или `conn.rollback()`. Забытый commit — частая ошибка новичков: данные «вставились», а в базе их нет.\n\n```python\nwith psycopg.connect(DSN) as conn:\n    try:\n        conn.execute(\"UPDATE accounts SET balance = balance - %s WHERE id = %s\", (100, 1))\n        conn.execute(\"UPDATE accounts SET balance = balance + %s WHERE id = %s\", (100, 2))\n        conn.commit()\n    except psycopg.Error:\n        conn.rollback()\n        raise\n```\n\nУдобнее явный блок `conn.transaction()`: commit при успехе, rollback при исключении. Вложенный `transaction()` создаёт **точку сохранения** (SAVEPOINT) — можно откатить часть работы:\n\n```python\nwith conn.transaction():\n    conn.execute(\"INSERT INTO orders (user_id) VALUES (%s)\", (5,))\n    try:\n        with conn.transaction():               # SAVEPOINT\n            conn.execute(\"INSERT INTO coupons_used VALUES (%s)\", (\"SALE\",))\n    except psycopg.errors.UniqueViolation:\n        print(\"купон уже использован\")          # откатился только купон\n```\n\nРежим `conn.autocommit = True` делает каждую команду отдельной транзакцией. Он нужен для команд, которые нельзя выполнять внутри транзакции, например `CREATE DATABASE` или `CREATE INDEX CONCURRENTLY`.\n\n### Ошибка внутри транзакции\nЕсли в PostgreSQL команда внутри транзакции упала, вся транзакция переходит в состояние «aborted»: любые следующие команды получат ошибку `current transaction is aborted, commands ignored until end of transaction block`. Выход один — `rollback()` (или откат до точки сохранения).\n\n### Уровни изоляции\nPostgreSQL поддерживает `READ COMMITTED` (по умолчанию: каждый запрос видит данные, зафиксированные к его началу), `REPEATABLE READ` (вся транзакция видит один снимок данных) и `SERIALIZABLE` (результат как при последовательном выполнении; при конфликте — ошибка сериализации, транзакцию нужно повторить).\n\n```python\nconn.isolation_level = psycopg.IsolationLevel.SERIALIZABLE\n```\n\nДля защиты от «гонок» при изменении одной строки используют блокировку `SELECT ... FOR UPDATE`: другие транзакции будут ждать, пока ваша не завершится.\n\n### Транзакции в sqlite3\nВ sqlite3 соединение как контекстный менеджер делает commit при успехе и rollback при исключении (но, в отличие от psycopg, **не закрывает** соединение):\n\n```python\nwith conn:                       # транзакция\n    conn.execute(\"UPDATE accounts SET balance = balance - 100 WHERE id = 1\")\n    raise ValueError(\"сбой\")     # rollback: списание отменено\n```\n\n## Connection Pooling: пул соединений\nОткрыть соединение с PostgreSQL дорого: TCP-рукопожатие, TLS, аутентификация, запуск отдельного серверного процесса — десятки миллисекунд. Веб-сервис, который открывает новое соединение на каждый запрос, тратит на это больше времени, чем на сам SQL. Кроме того, у сервера есть лимит `max_connections` (по умолчанию 100).\n\n**Пул соединений** держит набор уже открытых соединений. Код «берёт» соединение из пула, работает и «возвращает» его обратно, а не закрывает. Если все соединения заняты, следующий запрос **ждёт**, пока какое-то освободится (или получает ошибку по таймауту).\n\n```python\nfrom psycopg_pool import ConnectionPool\n\npool = ConnectionPool(DSN, min_size=2, max_size=10, timeout=5, open=True)\n\ndef get_product(pid):\n    with pool.connection() as conn:          # взяли соединение из пула\n        return conn.execute(\"SELECT name FROM products WHERE id = %s\",\n                            (pid,)).fetchone()\n    # здесь соединение уже вернулось в пул (транзакция завершена)\n\npool.close()                                 # при остановке приложения\n```\n\nПараметры пула: `min_size` — сколько соединений держать открытыми всегда, `max_size` — сколько максимум, `timeout` — сколько секунд ждать свободное соединение (потом `PoolTimeout`), `max_idle` — через сколько закрывать простаивающие лишние соединения.\n\nВажно: соединение возвращается в пул только при выходе из `with pool.connection()`. Если держать его долго (например, во время запроса к внешнему API), пул быстро исчерпается. Для асинхронного кода есть `AsyncConnectionPool`.\n\nКроме пула в приложении используют внешний пулер **PgBouncer** — он стоит между приложениями и базой и позволяет сотням клиентов делить несколько десятков реальных соединений.\n\n## Indexes: индексы\nБез индекса, чтобы найти строку по условию, PostgreSQL читает **всю таблицу** (Seq Scan). На миллионе строк это долго. **Индекс** — отдельная структура данных, отсортированная по значениям столбца, которая позволяет найти строки почти мгновенно, как алфавитный указатель в книге.\n\n```sql\nCREATE INDEX idx_users_email ON users (email);\nCREATE UNIQUE INDEX idx_users_login ON users (login);      -- ещё и уникальность\nCREATE INDEX idx_orders_user_date ON orders (user_id, created_at);  -- составной\nCREATE INDEX idx_users_lower_email ON users (lower(email)); -- по выражению\nCREATE INDEX idx_orders_new ON orders (created_at) WHERE status = 'new'; -- частичный\nCREATE INDEX CONCURRENTLY idx_big ON big_table (col);      -- без блокировки записи\n```\n\n### Типы индексов\n- **B-tree** (по умолчанию) — для `=`, `<`, `>`, `BETWEEN`, `ORDER BY`, `LIKE 'abc%'`;\n- **Hash** — только для `=`;\n- **GIN** — для «составных» значений: JSONB, массивы, полнотекстовый поиск;\n- **GiST** — геометрия, диапазоны, поиск ближайших;\n- **BRIN** — очень компактный индекс для огромных таблиц, где данные упорядочены физически (например, логи по времени).\n\n### Составные индексы и правило левого префикса\nСоставной индекс `(user_id, created_at)` отсортирован сначала по `user_id`, а внутри — по `created_at`. Поэтому он эффективно помогает запросам, которые используют **левую часть** списка столбцов: `WHERE user_id = 5` или `WHERE user_id = 5 AND created_at > '2024-01-01'`. А вот для `WHERE created_at > '2024-01-01'` (без `user_id`) он почти бесполезен — как телефонный справочник, отсортированный по фамилии, бесполезен для поиска по имени.\n\n### Почему индекс может не использоваться\n- функция над столбцом: `WHERE lower(email) = 'a@b.ru'` не использует индекс по `email` — нужен индекс по выражению `lower(email)`;\n- условие выбирает большую долю таблицы — последовательное чтение быстрее;\n- `LIKE '%abc'` с процентом в начале;\n- несовпадение типов, например сравнение текстового столбца с числом.\n\n### Цена индексов\nИндексы не бесплатны: они занимают место на диске и **замедляют запись** — каждый INSERT/UPDATE/DELETE обновляет все индексы таблицы. Создавайте индексы под реальные запросы, а не «на всякий случай». Обычный `CREATE INDEX` блокирует запись в таблицу на время построения; на рабочей базе используйте `CREATE INDEX CONCURRENTLY` (вне транзакции).\n\n## JSONB\n**JSONB** — двоичный формат хранения JSON в PostgreSQL. В отличие от типа `json` (который хранит текст как есть), JSONB разбирает документ при записи: дубликаты ключей удаляются, порядок ключей не сохраняется, зато поиск и индексирование работают быстро. На практике почти всегда выбирают JSONB.\n\n```sql\nCREATE TABLE events (\n    id   bigserial PRIMARY KEY,\n    data jsonb NOT NULL\n);\nINSERT INTO events (data) VALUES\n  ('{\"type\": \"click\", \"user\": {\"id\": 7, \"city\": \"Казань\"}, \"tags\": [\"promo\", \"mobile\"]}');\n```\n\n### Операторы JSONB\n```sql\nSELECT data -> 'user'              FROM events;  -- {\"id\": 7, \"city\": \"Казань\"} (jsonb)\nSELECT data -> 'user' ->> 'city'   FROM events;  -- Казань (text)\nSELECT data #>> '{user,id}'        FROM events;  -- 7 (text, по пути)\nSELECT * FROM events WHERE data @> '{\"type\": \"click\"}';   -- содержит\nSELECT * FROM events WHERE data ? 'tags';                  -- есть ключ\nSELECT * FROM events WHERE data -> 'tags' ? 'promo';       -- в массиве есть элемент\nUPDATE events SET data = jsonb_set(data, '{user,city}', '\"Самара\"') WHERE id = 1;\n```\n\n- `->` возвращает JSONB (можно продолжать цепочку), `->>` — текст;\n- `#>` и `#>>` — то же, но по пути из нескольких ключей;\n- `@>` — **содержит**: левый документ содержит правый как «подмножество». Для объектов это значит, что все ключи правого есть слева с содержащимися значениями; для массивов — что каждый элемент правого массива содержится в каком-то элементе левого. Например, `'{\"a\":1,\"b\":{\"c\":2,\"d\":3}}' @> '{\"b\":{\"c\":2}}'` — истина, `'[1,2,3]' @> '[3,1]'` — тоже истина;\n- `?` — есть ли ключ (или строковый элемент массива).\n\n### Индекс для JSONB\n```sql\nCREATE INDEX idx_events_data ON events USING GIN (data);                  -- для @>, ?, ?|, ?&\nCREATE INDEX idx_events_data2 ON events USING GIN (data jsonb_path_ops);  -- только @>, но компактнее\nCREATE INDEX idx_events_type ON events ((data ->> 'type'));               -- B-tree по одному полю\n```\n\n### JSONB из Python\npsycopg автоматически превращает JSONB в `dict`/`list` при чтении. При записи словарь нужно обернуть в `Jsonb`:\n\n```python\nfrom psycopg.types.json import Jsonb\n\nevent = {\"type\": \"click\", \"user\": {\"id\": 7}}\nconn.execute(\"INSERT INTO events (data) VALUES (%s)\", (Jsonb(event),))\nrow = conn.execute(\"SELECT data FROM events WHERE data @> %s\",\n                   (Jsonb({\"type\": \"click\"}),)).fetchone()\nprint(row[0][\"user\"][\"id\"])      # 7\n```\n\n### Когда JSONB уместен\nJSONB хорош для данных с гибкой структурой: настройки, атрибуты товаров разных категорий, сырые события, ответы внешних API. Но не превращайте PostgreSQL в «хранилище документов»: поля, по которым вы постоянно фильтруете, соединяете таблицы или на которые нужны внешние ключи и ограничения, лучше хранить обычными столбцами.\n\n> Итог: подключайтесь через переменные окружения, всегда используйте параметры вместо f-строк, явно управляйте транзакциями, берите соединения из пула, создавайте индексы под реальные запросы и используйте JSONB для гибких данных — но не вместо нормальной схемы.",
  "tasks": [
   {
    "q": "CRUD: Create и Read. Настоящего сервера PostgreSQL в браузере нет, поэтому используется модуль sqlite3 как учебная замена: API тот же (DB-API 2.0), только плейсхолдер «?» вместо «%s» из psycopg.\nСоздайте в памяти («:memory:») таблицу products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER). Вставьте каждый товар из ввода параметризованным запросом (значения — только через плейсхолдеры, никаких f-строк внутри SQL). Затем выберите все товары запросом SELECT с сортировкой и напечатайте их.\n\nВходные данные:\n1-я строка — целое число n (от 1 до 20), количество товаров.\nДалее n строк вида «название;цена»: название — строка (может содержать пробелы и апостроф, но не «;»), цена — целое число от 0 до 1 000 000.\nid выдаёт база по порядку вставки: 1, 2, 3, ...\n\nВыходные данные:\nn строк, по одной на товар, в формате «id. название — цена» (между названием и ценой — пробел, длинное тире «—», пробел).\nПорядок: по цене по убыванию, при равной цене — по названию по алфавиту.\nПоследняя строка — «Всего: <n>».",
    "lang": "python",
    "starter": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\n",
    "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER)\")\nn = int(input())\nfor _ in range(n):\n    name, price = input().split(\";\")\n    conn.execute(\"INSERT INTO products (name, price) VALUES (?, ?)\", (name, int(price)))\nrows = conn.execute(\"SELECT id, name, price FROM products ORDER BY price DESC, name\").fetchall()\nfor pid, name, price in rows:\n    print(f\"{pid}. {name} — {price}\")\nprint(f\"Всего: {len(rows)}\")",
    "method": "Значения попадают в запрос только через плейсхолдеры «?» и кортеж параметров — так же, как с «%s» в psycopg. id генерируется автоматически (INTEGER PRIMARY KEY), поэтому в INSERT его не указываем. Сортировку делает база: ORDER BY price DESC, name. В psycopg код выглядел бы так же, только с «%s» и, скорее всего, с RETURNING id.",
    "tests": [
     {
      "input": "2\nЧайник;2490\nКружка;350",
      "expected": "1. Чайник — 2490\n2. Кружка — 350\nВсего: 2"
     },
     {
      "input": "4\nЛожка;90\nВилка;90\nТарелка;400\nНож;250",
      "expected": "3. Тарелка — 400\n4. Нож — 250\n2. Вилка — 90\n1. Ложка — 90\nВсего: 4"
     },
     {
      "input": "1\nO'Reilly книга;1500",
      "expected": "1. O'Reilly книга — 1500\nВсего: 1"
     }
    ]
   },
   {
    "q": "CRUD: Update и Delete с подсчётом изменённых строк. Настоящего сервера PostgreSQL в браузере нет, поэтому используется модуль sqlite3 как учебная замена: API тот же (DB-API 2.0), только плейсхолдер «?» вместо «%s» из psycopg.\nСоздайте таблицу accounts (name TEXT PRIMARY KEY, balance INTEGER), заполните её начальными данными и выполните команды. После каждой команды напечатайте, сколько строк она изменила (cursor.rowcount).\nКоманды:\n- «add имя сумма» — увеличить баланс этого человека на сумму (UPDATE ... WHERE name = ?);\n- «del имя» — удалить запись (DELETE);\n- «bonus порог сумма» — всем, у кого баланс меньше порога, добавить сумму (один UPDATE).\n\nВходные данные:\n1-я строка — целое число n (от 1 до 10), затем n строк «имя баланс» (имя — латинское слово без пробелов, имена не повторяются; баланс — целое число ≥ 0).\nЗатем строка с целым числом m (от 1 до 10) и m строк-команд в описанном формате (суммы и пороги — целые числа). Команда может называть несуществующее имя.\n\nВыходные данные:\nm строк «изменено: k», где k — число изменённых строк (0, если ничего не подошло).\nЗатем все оставшиеся записи, по одной на строку, в формате «имя: баланс», по алфавиту имён.",
    "lang": "python",
    "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER)\")\nfor _ in range(int(input())):\n    name, bal = input().split()\n    conn.execute(\"INSERT INTO accounts VALUES (?, ?)\", (name, int(bal)))\nfor _ in range(int(input())):\n    cmd = input().split()\n    if cmd[0] == \"add\":\n        cur = conn.execute(\"UPDATE accounts SET balance = balance + ? WHERE name = ?\", (int(cmd[2]), cmd[1]))\n    elif cmd[0] == \"del\":\n        cur = conn.execute(\"DELETE FROM accounts WHERE name = ?\", (cmd[1],))\n    else:\n        cur = conn.execute(\"UPDATE accounts SET balance = balance + ? WHERE balance < ?\", (int(cmd[2]), int(cmd[1])))\n    print(f\"изменено: {cur.rowcount}\")\nfor name, bal in conn.execute(\"SELECT name, balance FROM accounts ORDER BY name\"):\n    print(f\"{name}: {bal}\")",
    "method": "UPDATE и DELETE не возвращают строк, но курсор сообщает количество затронутых строк в «rowcount». Это удобно, чтобы понять, нашлась ли запись: rowcount == 0 означает, что условие ничего не выбрало. Обратите внимание, что изменение баланса делается на стороне базы (balance = balance + ?), а не «прочитать — сложить в Python — записать»: так нет гонки между параллельными запросами.",
    "tests": [
     {
      "input": "2\nann 100\nbob 50\n2\nbonus 80 10\ndel kate",
      "expected": "изменено: 1\nизменено: 0\nann: 100\nbob: 60"
     },
     {
      "input": "3\nann 10\nbob 20\ncat 30\n3\nbonus 100 5\nadd bob 100\ndel ann",
      "expected": "изменено: 3\nизменено: 1\nизменено: 1\nbob: 125\ncat: 35"
     },
     {
      "input": "1\nzed 0\n2\nadd zed 7\nadd max 1",
      "expected": "изменено: 1\nизменено: 0\nzed: 7"
     }
    ]
   },
   {
    "q": "Транзакция «перевод денег». Настоящего сервера PostgreSQL в браузере нет, поэтому используется модуль sqlite3 как учебная замена: API тот же (DB-API 2.0), только плейсхолдер «?» вместо «%s» из psycopg.\nСоздайте таблицу accounts (name TEXT PRIMARY KEY, balance INTEGER CHECK (balance >= 0)) и выполните переводы. Каждый перевод — отдельная транзакция (блок «with conn:»): сначала зачислите сумму получателю, затем спишите с отправителя. Если списание нарушает CHECK (возникает sqlite3.IntegrityError) или одного из счетов нет (UPDATE изменил 0 строк — тогда бросьте своё исключение), транзакция откатывается целиком, балансы не меняются.\n\nВходные данные:\n1-я строка — целое число n (от 1 до 10), затем n строк «имя баланс» (имя — латинское слово, баланс — целое ≥ 0).\nЗатем строка с целым m (от 1 до 10) и m строк «откуда куда сумма» (имена — слова, сумма — целое > 0; имя может не существовать).\n\nВыходные данные:\nm строк — по одной на перевод: «OK», если перевод прошёл, или «ОТКАТ», если транзакция откатилась.\nЗатем все счета, по одному на строку, в формате «имя: баланс», по алфавиту имён.",
    "lang": "python",
    "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER CHECK (balance >= 0))\")\nwith conn:\n    for _ in range(int(input())):\n        name, bal = input().split()\n        conn.execute(\"INSERT INTO accounts VALUES (?, ?)\", (name, int(bal)))\n\n\nclass TransferError(Exception):\n    pass\n\n\nfor _ in range(int(input())):\n    src, dst, amount = input().split()\n    amount = int(amount)\n    try:\n        with conn:\n            cur = conn.execute(\"UPDATE accounts SET balance = balance + ? WHERE name = ?\", (amount, dst))\n            if cur.rowcount == 0:\n                raise TransferError(\"нет получателя\")\n            cur = conn.execute(\"UPDATE accounts SET balance = balance - ? WHERE name = ?\", (amount, src))\n            if cur.rowcount == 0:\n                raise TransferError(\"нет отправителя\")\n        print(\"OK\")\n    except (sqlite3.IntegrityError, TransferError):\n        print(\"ОТКАТ\")\nfor name, bal in conn.execute(\"SELECT name, balance FROM accounts ORDER BY name\"):\n    print(f\"{name}: {bal}\")",
    "method": "Порядок «сначала зачислить, потом списать» выбран специально: если бы транзакций не было, после ошибки списания у получателя остались бы «лишние» деньги. Блок «with conn:» делает rollback при любом исключении, поэтому зачисление отменяется. В psycopg то же самое пишется через «with conn.transaction():», а нарушение CHECK приходит как psycopg.errors.CheckViolation.",
    "tests": [
     {
      "input": "2\nann 100\nbob 0\n2\nann bob 70\nann bob 70",
      "expected": "OK\nОТКАТ\nann: 30\nbob: 70"
     },
     {
      "input": "2\nann 50\nbob 50\n3\nann kate 10\nkate ann 10\nbob ann 50",
      "expected": "ОТКАТ\nОТКАТ\nOK\nann: 100\nbob: 0"
     },
     {
      "input": "3\na 10\nb 20\nc 30\n4\nc a 30\na b 40\nb c 25\nb a 100",
      "expected": "OK\nOK\nOK\nОТКАТ\na: 0\nb: 35\nc: 25"
     }
    ]
   },
   {
    "q": "Построитель параметризованного запроса для psycopg. Значения фильтров приходят от пользователя, поэтому их нельзя вставлять в текст SQL: в SQL пишутся плейсхолдеры «%s», а значения собираются в отдельный список параметров.\nДопустимые поля: name, price, category. Допустимые операторы: =, <, >, like. Фильтр с другим полем или оператором пропускается. Значение для price превращается в int, остальные остаются строками. Оператор like в SQL пишется заглавными: «name LIKE %s».\n\nВходные данные:\nОт 1 до 10 строк до конца ввода. Каждая строка — «поле оператор значение», разделённые одним пробелом; значение — всё после второго пробела (может содержать пробелы и кавычки).\n\nВыходные данные:\nСначала для каждого пропущенного фильтра, в порядке ввода, — строка «пропущено: <поле>».\nЗатем строка «SQL: SELECT * FROM products WHERE <условия через « AND »> ORDER BY id»; если допустимых условий нет, часть « WHERE ...» не пишется: «SQL: SELECT * FROM products ORDER BY id».\nПоследняя строка — «PARAMS: <список>», где список печатается как print(list), например «PARAMS: [1000, 'Ча%']» или «PARAMS: []».",
    "lang": "python",
    "solution": "import sys\n\nFIELDS = {\"name\", \"price\", \"category\"}\nOPS = {\"=\": \"=\", \"<\": \"<\", \">\": \">\", \"like\": \"LIKE\"}\nconds, params = [], []\nfor line in sys.stdin.read().splitlines():\n    if not line.strip():\n        continue\n    field, op, value = line.split(\" \", 2)\n    if field not in FIELDS or op not in OPS:\n        print(f\"пропущено: {field}\")\n        continue\n    conds.append(f\"{field} {OPS[op]} %s\")\n    params.append(int(value) if field == \"price\" else value)\nsql = \"SELECT * FROM products\"\nif conds:\n    sql += \" WHERE \" + \" AND \".join(conds)\nsql += \" ORDER BY id\"\nprint(\"SQL:\", sql)\nprint(\"PARAMS:\", params)",
    "method": "В текст SQL попадают только имена полей и операторы из белых списков — их мы контролируем сами. Пользовательские значения уходят в отдельный список параметров, и драйвер передаст их серверу отдельно от запроса; поэтому строка вроде «x' OR 1=1 --» останется просто строкой. Плейсхолдер «%s» пишется без кавычек для любого типа. Ввод читаем целиком через sys.stdin.read(), потому что число строк заранее не известно.",
    "tests": [
     {
      "input": "price < 1000\nname like Ча%\nid = 1",
      "expected": "пропущено: id\nSQL: SELECT * FROM products WHERE price < %s AND name LIKE %s ORDER BY id\nPARAMS: [1000, 'Ча%']"
     },
     {
      "input": "category = посуда\nname = x' OR 1=1 --\nprice > 50",
      "expected": "SQL: SELECT * FROM products WHERE category = %s AND name = %s AND price > %s ORDER BY id\nPARAMS: ['посуда', \"x' OR 1=1 --\", 50]"
     },
     {
      "input": "password = 123\nprice >= 5",
      "expected": "пропущено: password\nпропущено: price\nSQL: SELECT * FROM products ORDER BY id\nPARAMS: []"
     }
    ]
   },
   {
    "q": "Строка подключения: URI → conninfo. psycopg принимает и URI «postgresql://user:password@host:port/dbname», и формат «ключ=значение». Разберите URI функцией urllib.parse.urlsplit и напечатайте обе формы, скрыв пароль. Если порт не указан — 5432, если хост не указан — localhost.\n\nВходные данные:\nОдна строка — URI вида postgresql://user[:password]@[host][:port]/dbname. Пользователь и база всегда есть; пароль, хост и порт могут отсутствовать.\n\nВыходные данные:\nДве строки.\n1) «host=<хост> port=<порт> dbname=<база> user=<пользователь> password=***» — пары через пробел; если пароля нет, пара password не печатается вовсе.\n2) «safe: <URI>», где пароль заменён ровно на «***»; если пароля нет — исходный URI без изменений.",
    "lang": "python",
    "solution": "from urllib.parse import urlsplit\n\nuri = input().strip()\nu = urlsplit(uri)\nhost = u.hostname or \"localhost\"\nport = u.port or 5432\ndbname = u.path.lstrip(\"/\")\nparts = [f\"host={host}\", f\"port={port}\", f\"dbname={dbname}\", f\"user={u.username}\"]\nif u.password is not None:\n    parts.append(\"password=***\")\nprint(\" \".join(parts))\nif u.password is not None:\n    safe = uri.replace(f\":{u.password}@\", \":***@\", 1)\nelse:\n    safe = uri\nprint(\"safe:\", safe)",
    "method": "urlsplit разбирает URI на части: username, password, hostname, port и path (имя базы — это путь без ведущего «/»). Значения по умолчанию подставляем через «or». Маскировать пароль нужно всегда, когда строка подключения попадает в логи или сообщения об ошибках, — утечка DSN из логов встречается очень часто.",
    "tests": [
     {
      "input": "postgresql://app:s3cret@db.local:6432/shop",
      "expected": "host=db.local port=6432 dbname=shop user=app password=***\nsafe: postgresql://app:***@db.local:6432/shop"
     },
     {
      "input": "postgresql://reader@pg.example.com/analytics",
      "expected": "host=pg.example.com port=5432 dbname=analytics user=reader\nsafe: postgresql://reader@pg.example.com/analytics"
     },
     {
      "input": "postgresql://admin:p@ss@/test",
      "expected": "host=localhost port=5432 dbname=test user=admin password=***\nsafe: postgresql://admin:***@/test"
     }
    ]
   },
   {
    "q": "Модель пула соединений. В пуле max_size соединений с номерами 1..max_size. Выдача: если есть свободные — самое маленькое по номеру; если свободных нет, клиент встаёт в очередь ожидания (первым пришёл — первым обслужен). При возврате соединение сразу получает первый клиент из очереди; если очередь пуста, соединение становится свободным.\n\nВходные данные:\n1-я строка — целое max_size (от 1 до 5).\nДалее до конца ввода — команды, по одной на строку: «get клиент» (клиент просит соединение) или «put клиент» (клиент возвращает своё соединение). Клиент — слово без пробелов.\n\nВыходные данные:\nДля каждой команды, в порядке ввода, печатайте:\n- «клиент -> conn N» при выдаче соединения N (в том числе когда соединение передаётся ожидающему клиенту во время put — тогда печатается имя этого ожидающего клиента);\n- «клиент ждёт» при постановке в очередь;\n- «клиент: нет соединения», если put делает клиент без соединения (например, он ещё в очереди);\n- обычный put без очереди ничего не печатает.\nПоследняя строка — «свободно: K, в очереди: Q».",
    "lang": "python",
    "solution": "import sys\nfrom collections import deque\n\n\nclass Pool:\n    def __init__(self, size):\n        self.free = list(range(1, size + 1))\n        self.waiting = deque()\n        self.used = {}\n\n    def get(self, client):\n        if self.free:\n            conn = min(self.free)\n            self.free.remove(conn)\n            self.used[client] = conn\n            print(f\"{client} -> conn {conn}\")\n        else:\n            self.waiting.append(client)\n            print(f\"{client} ждёт\")\n\n    def put(self, client):\n        if client not in self.used:\n            print(f\"{client}: нет соединения\")\n            return\n        conn = self.used.pop(client)\n        if self.waiting:\n            nxt = self.waiting.popleft()\n            self.used[nxt] = conn\n            print(f\"{nxt} -> conn {conn}\")\n        else:\n            self.free.append(conn)\n\n\nlines = sys.stdin.read().split(\"\\n\")\npool = Pool(int(lines[0]))\nfor line in lines[1:]:\n    if not line.strip():\n        continue\n    cmd, client = line.split()\n    if cmd == \"get\":\n        pool.get(client)\n    else:\n        pool.put(client)\nprint(f\"свободно: {len(pool.free)}, в очереди: {len(pool.waiting)}\")",
    "method": "Пул хранит три вещи: свободные соединения, очередь ожидающих (deque — быстрый popleft) и словарь «клиент → соединение». Возвращённое соединение не закрывается, а сразу передаётся следующему ожидающему — именно так работает ConnectionPool из psycopg_pool: «with pool.connection()» ждёт свободное соединение до timeout. Пример с a/b показывает, почему соединение нельзя долго держать: пока a не вернул conn 1, b стоит.",
    "tests": [
     {
      "input": "1\nget a\nget b\nput a",
      "expected": "a -> conn 1\nb ждёт\nb -> conn 1\nсвободно: 0, в очереди: 0"
     },
     {
      "input": "2\nget a\nget b\nget c\nget d\nput b\nput d\nput a\nput c",
      "expected": "a -> conn 1\nb -> conn 2\nc ждёт\nd ждёт\nc -> conn 2\nd: нет соединения\nd -> conn 1\nсвободно: 1, в очереди: 0"
     },
     {
      "input": "3\nget x\nput y\nget y\nput x\nget z\nget w",
      "expected": "x -> conn 1\ny: нет соединения\ny -> conn 2\nz -> conn 1\nw -> conn 3\nсвободно: 0, в очереди: 0"
     }
    ]
   },
   {
    "q": "Поможет ли составной индекс? Упрощённое правило для B-tree индекса по столбцам (c1, c2, ..., ck): идём по столбцам индекса слева направо и берём столбцы, по которым в запросе есть условие. Остановка — на первом столбце без условия (он не входит) или сразу после первого столбца с диапазоном <, >, <=, >= (он входит). Если по c1 условия нет, индекс не используется. Если по столбцу есть и =, и диапазон, считается =.\n\nВходные данные:\n1-я строка — названия столбцов индекса через запятую без пробелов.\n2-я строка — целое q (от 1 до 10).\nДалее q строк-запросов: условия через « AND », каждое в виде «столбец оператор значение» (оператор: =, <, >, <=, >=; значение — одно слово или число).\n\nВыходные данные:\nq строк, по одной на запрос: «нет», если индекс не используется, иначе «да: c1,c2,...» — использованные столбцы индекса через запятую без пробелов, в порядке индекса.",
    "lang": "python",
    "solution": "cols = input().strip().split(\",\")\nfor _ in range(int(input())):\n    conds = {}\n    for part in input().split(\" AND \"):\n        col, op, _val = part.split()\n        if conds.get(col) != \"=\":\n            conds[col] = op\n    used = []\n    for c in cols:\n        if c not in conds:\n            break\n        used.append(c)\n        if conds[c] != \"=\":\n            break\n    print(\"да: \" + \",\".join(used) if used else \"нет\")",
    "method": "Составной индекс отсортирован сначала по первому столбцу, внутри — по второму и т. д., как телефонная книга «фамилия, имя». Поэтому без условия на первый столбец индекс не помогает (правило левого префикса). Порядок условий в WHERE роли не играет — важен порядок столбцов в индексе. После диапазона следующие столбцы уже не упорядочены внутри найденного отрезка, поэтому префикс обрывается. Реальный планировщик сложнее, но для проектирования индексов это правило — главный ориентир.",
    "tests": [
     {
      "input": "user_id,status,created_at\n3\nuser_id = 5 AND created_at > 2024\nstatus = new\nstatus = new AND user_id = 5 AND created_at > 2024",
      "expected": "да: user_id\nнет\nда: user_id,status,created_at"
     },
     {
      "input": "a,b\n4\nb = 1 AND a = 2\na > 1 AND b = 2\nb < 3\na = 1",
      "expected": "да: a,b\nда: a\nнет\nда: a"
     },
     {
      "input": "country,city,street,house\n2\ncity = Kazan AND country = RU AND street >= L AND house = 5\nhouse = 1 AND street = Lenina AND city = Omsk",
      "expected": "да: country,city,street\nнет"
     }
    ]
   },
   {
    "q": "Эмуляция оператора JSONB @> (содержит). «a @> b» истинно, если документ a содержит документ b:\n- объект содержит объект, если каждый ключ b есть в a и a[ключ] содержит b[ключ];\n- массив содержит массив, если каждый элемент b содержится хотя бы в одном элементе a;\n- скаляры сравниваются на равенство с учётом типа: 1 и \"1\" различны, true не равно 1;\n- объект или массив никогда не содержится в скаляре и наоборот.\nНайдите документы, для которых «data @> фильтр». Используйте модуль json.\n\nВходные данные:\n1-я строка — JSON-фильтр (объект).\n2-я строка — целое n (от 1 до 10).\nДалее n строк «id<TAB>JSON-документ»: id — целое число, затем символ табуляции, затем документ в формате JSON.\n\nВыходные данные:\nОдна строка: id подходящих документов через пробел, в порядке ввода; если подходящих нет — «нет».",
    "lang": "python",
    "solution": "import json\n\n\ndef same_scalar(a, b):\n    return type(a) is type(b) and a == b\n\n\ndef contains(a, b):\n    if isinstance(b, dict):\n        return isinstance(a, dict) and all(k in a and contains(a[k], v) for k, v in b.items())\n    if isinstance(b, list):\n        return isinstance(a, list) and all(any(contains(x, y) for x in a) for y in b)\n    if isinstance(a, (dict, list)):\n        return False\n    return same_scalar(a, b)\n\n\nflt = json.loads(input())\nfound = []\nfor _ in range(int(input())):\n    doc_id, raw = input().split(\"\\t\", 1)\n    if contains(json.loads(raw), flt):\n        found.append(doc_id)\nprint(\" \".join(found) if found else \"нет\")",
    "method": "Проверка рекурсивная: для объекта — все ключи фильтра есть и значения содержатся; для массива — каждый элемент фильтра «находится» в каком-то элементе документа (порядок и повторы неважны). Для скаляров сравниваем ещё и тип: в Python True == 1, а в JSONB true и 1 — разные значения. Именно такие запросы «WHERE data @> %s» ускоряет GIN-индекс по JSONB-столбцу.",
    "tests": [
     {
      "input": "{\"type\": \"click\", \"tags\": [\"promo\"]}\n2\n1\t{\"type\": \"click\", \"tags\": [\"promo\", \"mobile\"]}\n2\t{\"type\": \"click\", \"tags\": []}",
      "expected": "1"
     },
     {
      "input": "{\"user\": {\"city\": \"Казань\"}}\n4\n10\t{\"user\": {\"id\": 1, \"city\": \"Казань\"}}\n11\t{\"user\": {\"id\": 2, \"city\": \"Самара\"}}\n12\t{\"city\": \"Казань\"}\n13\t{\"user\": {\"city\": \"Казань\", \"vip\": true}, \"x\": 1}",
      "expected": "10 13"
     },
     {
      "input": "{\"active\": true, \"items\": [{\"sku\": \"A\"}]}\n3\n7\t{\"active\": 1, \"items\": [{\"sku\": \"A\", \"qty\": 2}]}\n8\t{\"active\": true, \"items\": [{\"sku\": \"B\"}, {\"sku\": \"A\", \"qty\": 1}]}\n9\t{\"active\": true, \"items\": {\"sku\": \"A\"}}",
      "expected": "8"
     }
    ]
   },
   {
    "q": "Эмуляция операторов -> , ->> и #>>. Примените к JSON-документу выражения и напечатайте результат каждого так, как его показал бы PostgreSQL. «-> ключ» и «->> ключ» применяются к корню документа; «#>> {k1,k2,...}» — путь (элементы массива адресуются числовым индексом с нуля).\n\nВходные данные:\n1-я строка — JSON-документ (объект).\nДалее до конца ввода — выражения, по одному на строку: «-> ключ», «->> ключ» или «#>> {k1,k2,...}» (оператор, пробел, аргумент).\n\nВыходные данные:\nПо одной строке на выражение, в порядке ввода:\n- «->» возвращает JSONB: печатайте json.dumps(значение, ensure_ascii=False);\n- «->>» и «#>>» возвращают текст: строку — без кавычек, число — как есть, true/false — в нижнем регистре, объект или массив — как json.dumps(..., ensure_ascii=False), JSON null — «NULL»;\n- если ключа или индекса нет — «NULL».",
    "lang": "python",
    "solution": "import json\nimport sys\n\nMISSING = object()\n\n\ndef step(value, key):\n    if isinstance(value, dict):\n        return value.get(key, MISSING)\n    if isinstance(value, list):\n        try:\n            i = int(key)\n        except ValueError:\n            return MISSING\n        return value[i] if -len(value) <= i < len(value) else MISSING\n    return MISSING\n\n\ndef as_text(v):\n    if v is MISSING or v is None:\n        return \"NULL\"\n    if isinstance(v, str):\n        return v\n    return json.dumps(v, ensure_ascii=False)\n\n\nlines = sys.stdin.read().split(\"\\n\")\ndoc = json.loads(lines[0])\nfor line in lines[1:]:\n    if not line.strip():\n        continue\n    op, arg = line.split(\" \", 1)\n    if op == \"->\":\n        v = step(doc, arg)\n        print(\"NULL\" if v is MISSING else json.dumps(v, ensure_ascii=False))\n    elif op == \"->>\":\n        print(as_text(step(doc, arg)))\n    else:\n        v = doc\n        for key in arg.strip(\"{}\").split(\",\"):\n            v = step(v, key)\n            if v is MISSING:\n                break\n        print(as_text(v))",
    "method": "Ключевое отличие операторов: «->» возвращает JSON (строка остаётся в кавычках, можно продолжать цепочку), «->>» — уже текст. json.dumps превращает True в true и None в null, поэтому для текстового вида достаточно отдельно обработать строки и отсутствующие значения. Специальный объект MISSING отличает «ключа нет» от «значение null». В SQL это выглядело бы так: data -> 'user', data #>> '{user,tags,1}'.",
    "tests": [
     {
      "input": "{\"user\": {\"name\": \"Аня\", \"tags\": [\"a\", \"b\"]}, \"ok\": true}\n-> user\n#>> {user,tags,1}\n->> ok\n->> nope",
      "expected": "{\"name\": \"Аня\", \"tags\": [\"a\", \"b\"]}\nb\ntrue\nNULL"
     },
     {
      "input": "{\"id\": 7, \"price\": 99.5, \"title\": \"Чай\", \"meta\": null}\n-> title\n->> title\n->> price\n-> meta\n->> meta",
      "expected": "\"Чай\"\nЧай\n99.5\nnull\nNULL"
     },
     {
      "input": "{\"items\": [{\"sku\": \"A1\", \"qty\": 2}, {\"sku\": \"B2\", \"qty\": 5}]}\n#>> {items,1,sku}\n#>> {items,0}\n#>> {items,5,sku}\n-> items",
      "expected": "B2\n{\"sku\": \"A1\", \"qty\": 2}\nNULL\n[{\"sku\": \"A1\", \"qty\": 2}, {\"sku\": \"B2\", \"qty\": 5}]"
     }
    ]
   },
   {
    "q": "Реальный код на psycopg 3 и psycopg_pool (без автопроверки: в браузере нет сервера PostgreSQL).\n\nЧто сделать:\nНапишите функцию create_order(pool, user_id, items) для веб-сервиса. items — список пар (product_id, qty). Соединение берите из пула (pool.connection()). В одной транзакции (conn.transaction()) функция должна:\n1) заблокировать нужные товары запросом SELECT ... FOR UPDATE и проверить остатки (stock);\n2) если какого-то товара не хватает — выбросить ValueError (транзакция откатится);\n3) создать заказ в таблице orders и получить его id через RETURNING;\n4) вставить позиции в order_items и уменьшить stock у товаров;\n5) сохранить в orders.meta (JSONB) словарь {\"items_count\": ..., \"source\": \"api\"}.\n\nРезультат:\nФункция возвращает id нового заказа. После вызова в orders появляется одна строка, в order_items — по строке на позицию, stock товаров уменьшается; при нехватке товара выбрасывается ValueError, и в базе ничего не меняется.",
    "lang": "python",
    "check": false,
    "solution": "from psycopg.types.json import Jsonb\nfrom psycopg_pool import ConnectionPool\n\n\ndef create_order(pool: ConnectionPool, user_id: int, items: list[tuple[int, int]]) -> int:\n    ids = [pid for pid, _ in items]\n    with pool.connection() as conn:\n        with conn.transaction():\n            rows = conn.execute(\n                \"SELECT id, stock FROM products WHERE id = ANY(%s) ORDER BY id FOR UPDATE\",\n                (ids,),\n            ).fetchall()\n            stock = dict(rows)\n            for pid, qty in items:\n                if stock.get(pid, 0) < qty:\n                    raise ValueError(f\"Недостаточно товара {pid}\")\n            order_id = conn.execute(\n                \"INSERT INTO orders (user_id, meta) VALUES (%s, %s) RETURNING id\",\n                (user_id, Jsonb({\"items_count\": len(items), \"source\": \"api\"})),\n            ).fetchone()[0]\n            with conn.cursor() as cur:\n                cur.executemany(\n                    \"INSERT INTO order_items (order_id, product_id, qty) VALUES (%s, %s, %s)\",\n                    [(order_id, pid, qty) for pid, qty in items],\n                )\n                cur.executemany(\n                    \"UPDATE products SET stock = stock - %s WHERE id = %s\",\n                    [(qty, pid) for pid, qty in items],\n                )\n    return order_id\n\n\n# pool = ConnectionPool(os.environ[\"DATABASE_URL\"], min_size=2, max_size=10)",
    "method": "«with pool.connection()» берёт соединение из пула и возвращает его после блока. «with conn.transaction()» делает COMMIT при успехе и ROLLBACK при любом исключении, включая наш ValueError. FOR UPDATE блокирует строки товаров, чтобы два параллельных заказа не продали последний товар дважды; сортировка ORDER BY id задаёт одинаковый порядок блокировок и снижает риск взаимоблокировок. Список Python передаётся как массив PostgreSQL для «= ANY(%s)», а словарь для JSONB оборачивается в Jsonb."
   }
  ],
  "quiz": [
   {
    "q": "Какой плейсхолдер используется для параметров в psycopg?",
    "o": [
     "?",
     "%s",
     "$1 только",
     ":name только"
    ],
    "a": 1,
    "e": "psycopg использует %s (позиционные) и %(name)s (именованные). «?» — плейсхолдер sqlite3."
   },
   {
    "q": "Что делает выход из блока «with psycopg.connect(...) as conn:» без исключения?",
    "o": [
     "Только закрывает соединение, изменения теряются",
     "Делает rollback",
     "Делает commit и закрывает соединение",
     "Ничего не делает"
    ],
    "a": 2,
    "e": "В psycopg 3 соединение-контекстный менеджер фиксирует транзакцию при успешном выходе, откатывает при исключении и закрывает соединение."
   },
   {
    "q": "Почему нельзя писать cur.execute(f\"SELECT * FROM users WHERE name = '{name}'\")?",
    "o": [
     "Это медленнее",
     "f-строки не работают с psycopg",
     "Это открывает возможность SQL-инъекции",
     "PostgreSQL не понимает одинарные кавычки"
    ],
    "a": 2,
    "e": "Значение, подставленное в текст запроса, может изменить сам SQL. Параметры передаются драйвером отдельно и не интерпретируются как код."
   },
   {
    "q": "Как правильно передать один параметр в execute?",
    "o": [
     "cur.execute(sql, (name,))",
     "cur.execute(sql, (name))",
     "cur.execute(sql % name)",
     "cur.execute(sql, name=name)"
    ],
    "a": 0,
    "e": "Параметры передаются последовательностью. (name) — это просто name в скобках, кортеж из одного элемента требует запятую."
   },
   {
    "q": "Что произойдёт после ошибки в одной из команд транзакции PostgreSQL?",
    "o": [
     "Следующие команды выполнятся как обычно",
     "Транзакция перейдёт в состояние aborted, нужен rollback",
     "Сервер перезапустится",
     "Ошибочная команда автоматически повторится"
    ],
    "a": 1,
    "e": "После ошибки все следующие команды получат «current transaction is aborted» до ROLLBACK (или отката к SAVEPOINT)."
   },
   {
    "q": "Зачем нужен пул соединений?",
    "o": [
     "Чтобы шифровать трафик",
     "Чтобы хранить кэш результатов запросов",
     "Чтобы распределять данные между серверами",
     "Чтобы не открывать дорогое соединение на каждый запрос и ограничить их число"
    ],
    "a": 3,
    "e": "Открытие соединения требует сети, аутентификации и нового серверного процесса. Пул переиспользует открытые соединения и не даёт превысить max_connections."
   },
   {
    "q": "Есть индекс (user_id, created_at). Какой запрос НЕ сможет эффективно его использовать?",
    "o": [
     "WHERE user_id = 5",
     "WHERE user_id = 5 AND created_at > '2024-01-01'",
     "WHERE created_at > '2024-01-01'",
     "WHERE user_id = 5 ORDER BY created_at"
    ],
    "a": 2,
    "e": "Правило левого префикса: без условия на первый столбец составной B-tree индекс почти бесполезен."
   },
   {
    "q": "Какой оператор JSONB возвращает значение как текст?",
    "o": [
     "->",
     "->>",
     "@>",
     "?"
    ],
    "a": 1,
    "e": "-> возвращает jsonb, ->> — text. @> проверяет вхождение, ? — наличие ключа."
   },
   {
    "q": "Какой тип индекса подходит для запросов WHERE data @> '{\"type\": \"click\"}'?",
    "o": [
     "B-tree по data",
     "Hash",
     "GIN",
     "BRIN"
    ],
    "a": 2,
    "e": "GIN индексирует элементы составных значений (ключи и значения JSONB, элементы массивов) и поддерживает @>, ?, ?|, ?&."
   },
   {
    "q": "Какой минус есть у каждого дополнительного индекса?",
    "o": [
     "Он замедляет все SELECT",
     "Он отключает транзакции",
     "Он запрещает NULL в столбце",
     "Он занимает место и замедляет INSERT/UPDATE/DELETE"
    ],
    "a": 3,
    "e": "При каждом изменении данных PostgreSQL обновляет все индексы таблицы, поэтому лишние индексы — это лишняя работа и место на диске."
   }
  ]
 },
 {
  "id": "postgresql-88-2",
  "body": "## Что нас ждёт\nВ первой части вы научились работать с PostgreSQL из Python: подключение, CRUD, транзакции, пул, индексы и JSONB. Во второй части — инструменты, которые отличают «просто базу» от хорошо работающей системы: массивы, представления, материализованные представления, полнотекстовый поиск, оптимизация запросов и чтение `EXPLAIN ANALYZE`, миграции схемы и резервное копирование.\n\n> Как и раньше, в задачах нет настоящего сервера PostgreSQL. Представления мы попрактикуем на SQLite (синтаксис `CREATE VIEW` у них совпадает), а массивы, поиск, разбор планов, миграции и бэкапы смоделируем на Python. Настоящий PostgreSQL-код приведён в теории и в задачах без автопроверки.\n\n## PostgreSQL Arrays: массивы\nВ PostgreSQL любой тип может быть массивом: `integer[]`, `text[]`, `uuid[]`. Массивы удобны для небольших списков, которые принадлежат одной строке и не требуют отдельной таблицы: теги статьи, список телефонов, разрешения роли.\n\n```sql\nCREATE TABLE posts (\n    id    serial PRIMARY KEY,\n    title text NOT NULL,\n    tags  text[] NOT NULL DEFAULT '{}'\n);\nINSERT INTO posts (title, tags) VALUES\n  ('Индексы в PostgreSQL', ARRAY['postgres', 'performance']),\n  ('Основы Python',        '{python,beginner}');\n```\n\nЛитерал массива можно записать как `ARRAY[...]` или строкой `'{a,b,c}'`.\n\n### Доступ к элементам и функции\nИндексы массивов в PostgreSQL начинаются **с единицы**, а обращение за границу возвращает `NULL`, а не ошибку:\n\n```sql\nSELECT tags[1] FROM posts WHERE id = 1;          -- postgres\nSELECT tags[10] FROM posts WHERE id = 1;         -- NULL\nSELECT tags[1:2] FROM posts;                     -- срез\nSELECT array_length(tags, 1), cardinality(tags) FROM posts;  -- 2 | 2\nSELECT array_append(tags, 'sql'), array_remove(tags, 'beginner') FROM posts;\nSELECT array_position(tags, 'performance') FROM posts WHERE id = 1;  -- 2\n```\n\n### Поиск по массивам\n```sql\nSELECT * FROM posts WHERE 'python' = ANY(tags);            -- есть элемент\nSELECT * FROM posts WHERE tags @> ARRAY['python'];         -- содержит все элементы\nSELECT * FROM posts WHERE tags && ARRAY['sql', 'python'];  -- есть пересечение\nSELECT * FROM posts WHERE tags <@ ARRAY['python', 'beginner', 'web']; -- содержится в\n```\n\n- `@>` — левый массив содержит все элементы правого (порядок и повторы неважны);\n- `&&` — у массивов есть хотя бы один общий элемент;\n- `= ANY(arr)` — значение равно какому-нибудь элементу.\n\nОператоры `@>`, `<@` и `&&` ускоряются GIN-индексом: `CREATE INDEX ON posts USING GIN (tags);`. А вот `'python' = ANY(tags)` GIN-индекс не использует — пишите `tags @> ARRAY['python']`.\n\n### unnest и array_agg\n`unnest` «разворачивает» массив в строки, `array_agg` собирает строки обратно в массив:\n\n```sql\nSELECT tag, count(*) FROM posts, unnest(tags) AS tag GROUP BY tag ORDER BY count(*) DESC;\nSELECT user_id, array_agg(product_id ORDER BY product_id) FROM orders GROUP BY user_id;\n```\n\n### Массивы из Python\npsycopg автоматически превращает список Python в массив PostgreSQL и обратно. Это особенно удобно для запросов «по списку id» — вместо сборки `IN (%s, %s, ...)` вручную:\n\n```python\nids = [3, 7, 42]\nrows = conn.execute(\"SELECT id, title FROM posts WHERE id = ANY(%s)\", (ids,)).fetchall()\nconn.execute(\"UPDATE posts SET tags = array_append(tags, %s) WHERE id = %s\", (\"new\", 3))\ntags = conn.execute(\"SELECT tags FROM posts WHERE id = 1\").fetchone()[0]\nprint(tags)        # ['postgres', 'performance'] — обычный list\n```\n\nКогда массив — плохая идея: если по элементам нужно делать внешние ключи, хранить дополнительные атрибуты («тег + кто его добавил») или часто менять отдельные элементы. Тогда нужна отдельная таблица связей.\n\n## Напоминание: соединение, группировка и LIMIT\nДальше в примерах представлений и оптимизации встретятся конструкции, которые раньше в этом курсе подробно не разбирались. Коротко о каждой.\n\n### JOIN — соединение таблиц\n`JOIN` склеивает строки двух таблиц по условию после `ON`. Короткие имена после таблиц (`c`, `o`) — псевдонимы, через них обращаются к столбцам: `c.name`.\n\n```sql\n-- customers: (1, 'Анна'), (2, 'Борис')\n-- orders:    (1, 1, 500), (2, 1, 700), (3, 2, 900)   -- id, customer_id, total\nSELECT c.name, o.total\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nORDER BY o.id;\n--  name  | total\n--  Анна  |   500\n--  Анна  |   700\n--  Борис |   900\n```\n\nКлиенты без заказов в результат обычного (внутреннего) `JOIN` не попадают.\n\n### GROUP BY и агрегатные функции\n`GROUP BY` собирает строки с одинаковым значением в группы, а агрегатные функции считают по каждой группе одно число: `count(*)` — сколько строк, `sum(x)` — сумма, `avg`, `min`, `max`.\n\n```sql\nSELECT c.name, count(*) AS orders_count, sum(o.total) AS revenue\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nGROUP BY c.name\nORDER BY revenue DESC;\n--  name  | orders_count | revenue\n--  Анна  |            2 |    1200\n--  Борис |            1 |     900\n```\n\nПорядок частей: `SELECT ... FROM ... JOIN ... WHERE ... GROUP BY ... ORDER BY ... LIMIT ...`. `WHERE` фильтрует строки до группировки. В `SELECT` при группировке можно писать только столбцы из `GROUP BY` и агрегаты.\n\n### LIMIT и OFFSET\n`LIMIT n` оставляет первые n строк результата, `OFFSET k` пропускает k строк перед ними. Без `ORDER BY` «первые» строки не определены, поэтому их всегда используют вместе:\n\n```sql\nSELECT name FROM customers ORDER BY id LIMIT 10 OFFSET 20;   -- строки с 21-й по 30-ю\n```\n\n## Views: представления\n**Представление** (view) — это сохранённый под именем запрос. Оно не хранит данные: каждый раз, когда вы обращаетесь к представлению, PostgreSQL выполняет лежащий в его основе запрос.\n\n```sql\nCREATE VIEW active_customers AS\nSELECT c.id, c.name, count(o.id) AS orders_count, sum(o.total) AS revenue\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nWHERE o.status = 'paid'\nGROUP BY c.id, c.name;\n\nSELECT * FROM active_customers WHERE revenue > 10000 ORDER BY revenue DESC;\n```\n\nЗачем нужны представления:\n\n- **упрощение** — сложный JOIN пишется один раз, а дальше используется как таблица;\n- **единое определение** — понятие «активный клиент» описано в одном месте, а не копируется по коду;\n- **безопасность** — можно дать аналитику доступ к представлению без доступа к исходным таблицам (`GRANT SELECT ON active_customers TO analyst`) и скрыть лишние столбцы (например, пароли и телефоны);\n- **совместимость** — при переделке схемы старое имя можно сохранить в виде представления.\n\nИзменить определение можно через `CREATE OR REPLACE VIEW` (новые столбцы можно добавлять только в конец), удалить — `DROP VIEW`. Простые представления (одна таблица, без группировок) в PostgreSQL **обновляемые**: в них можно делать INSERT/UPDATE/DELETE, и изменения попадут в исходную таблицу. Опция `WITH CHECK OPTION` запрещает вставлять через представление строки, которые в него не попадут.\n\nВажно понимать: представление не ускоряет запрос само по себе — это просто подстановка текста запроса. Если базовый запрос медленный, медленным будет и представление.\n\n## Materialized Views: материализованные представления\n**Материализованное представление** выполняет запрос один раз и **сохраняет результат на диск**, как таблицу. Чтение из него очень быстрое, но данные — это снимок на момент последнего обновления.\n\n```sql\nCREATE MATERIALIZED VIEW daily_sales AS\nSELECT date_trunc('day', created_at)::date AS day, count(*) AS orders, sum(total) AS revenue\nFROM orders\nWHERE status = 'paid'\nGROUP BY 1;\n\nCREATE UNIQUE INDEX ON daily_sales (day);   -- на матпредставление можно создавать индексы\n\nREFRESH MATERIALIZED VIEW daily_sales;               -- пересчитать (блокирует чтение)\nREFRESH MATERIALIZED VIEW CONCURRENTLY daily_sales;  -- без блокировки чтения\n```\n\nОсобенности:\n\n- после новых заказов `daily_sales` **не изменится**, пока вы не выполните `REFRESH`;\n- обычный `REFRESH` блокирует чтение на время пересчёта; `CONCURRENTLY` не блокирует, но требует **уникального индекса** и работает медленнее;\n- `WITH NO DATA` создаёт пустое представление, которое нужно наполнить первым `REFRESH`;\n- обновление запускают по расписанию (cron, pg_cron, задача в приложении) или после загрузки данных.\n\nКогда использовать: тяжёлые отчёты и агрегаты для дашбордов, где допустима задержка в минуты или часы. Когда не использовать: если пользователю нужны свежие данные «прямо сейчас».\n\nСравнение: обычное представление — всегда свежие данные, но каждый раз полный расчёт; материализованное — быстрое чтение, но данные устаревают; таблица-кэш, которую обновляет приложение, — максимум гибкости, но больше кода.\n\n## Full-Text Search: полнотекстовый поиск\nПоиск через `LIKE '%слово%'` плох: он не понимает словоформ («индекс» не найдёт «индексы»), не умеет ранжировать результаты и не использует обычный B-tree индекс. В PostgreSQL есть встроенный полнотекстовый поиск.\n\n### tsvector и tsquery\n- **tsvector** — документ, превращённый в отсортированный список **лексем** (нормализованных форм слов) с позициями. Стоп-слова («и», «в», «на») выбрасываются.\n- **tsquery** — поисковый запрос из лексем с операторами `&` (И), `|` (ИЛИ), `!` (НЕ), `<->` (следует за).\n- Оператор `@@` проверяет, соответствует ли документ запросу.\n\n```sql\nSELECT to_tsvector('russian', 'Быстрые индексы ускоряют запросы');\n-- 'быстр':1 'запрос':4 'индекс':2 'ускоря':3\n\nSELECT to_tsvector('russian', 'Быстрые индексы ускоряют запросы')\n       @@ to_tsquery('russian', 'индекс & запрос');     -- true\n```\n\nКонфигурация `'russian'` задаёт правила разбора и стемминга (отсечения окончаний) для русского языка. Для пользовательского ввода используйте безопасные функции: `plainto_tsquery` (все слова через И) или `websearch_to_tsquery` (понимает кавычки, `or` и минус, как поисковик). `to_tsquery` требует корректного синтаксиса и упадёт на произвольном вводе.\n\n### Хранение и индекс\nВычислять `to_tsvector` для каждой строки при каждом поиске дорого. Обычно заводят **генерируемый столбец** и GIN-индекс по нему:\n\n```sql\nALTER TABLE articles ADD COLUMN search tsvector\n  GENERATED ALWAYS AS (\n    setweight(to_tsvector('russian', coalesce(title, '')), 'A') ||\n    setweight(to_tsvector('russian', coalesce(body, '')), 'B')\n  ) STORED;\n\nCREATE INDEX idx_articles_search ON articles USING GIN (search);\n```\n\n`setweight` помечает слова из заголовка более важными (вес A), чем из текста (вес B).\n\n### Ранжирование и подсветка\n```sql\nSELECT id, title, ts_rank(search, q) AS rank,\n       ts_headline('russian', body, q) AS snippet\nFROM articles, websearch_to_tsquery('russian', 'индексы postgres') AS q\nWHERE search @@ q\nORDER BY rank DESC\nLIMIT 10;\n```\n\n`ts_rank` оценивает релевантность (частота и вес совпадений), `ts_headline` возвращает фрагмент текста с выделенными словами. Из Python поисковую строку передают обычным параметром: `conn.execute(sql, (user_query,))`.\n\nВстроенного поиска хватает для большинства приложений. Если нужны опечатки, синонимы и фасеты на миллионах документов — смотрят в сторону расширения `pg_trgm` (поиск по триграммам, устойчивый к опечаткам) или внешних систем вроде Elasticsearch.\n\n## Query Optimization: оптимизация запросов\nОптимизация начинается не с «добавим индекс везде», а с **измерения**: найдите медленные запросы, посмотрите их план, исправьте причину, измерьте снова.\n\n### Где искать медленные запросы\n- расширение `pg_stat_statements` собирает статистику по всем запросам: сколько раз вызван, суммарное и среднее время;\n- параметр `log_min_duration_statement = 500` пишет в лог все запросы дольше 500 мс;\n- `pg_stat_user_tables` показывает, по каким таблицам много последовательных чтений (`seq_scan`).\n\n### Типичные причины и исправления\n- **Нет подходящего индекса** — Seq Scan по большой таблице с фильтром, который отбрасывает почти все строки. Решение: индекс под условие.\n- **Функция над столбцом** — `WHERE date(created_at) = '2024-05-01'` не использует индекс по `created_at`. Перепишите диапазоном: `WHERE created_at >= '2024-05-01' AND created_at < '2024-05-02'`, или создайте индекс по выражению.\n- **SELECT *** — тянет лишние столбцы, мешает Index Only Scan, увеличивает трафик. Выбирайте только нужное.\n- **Проблема N+1** — приложение делает один запрос за списком, а потом по запросу на каждый элемент. 100 заказов — 101 запрос. Решение: JOIN или `WHERE id = ANY(%s)` одним запросом.\n- **Большой OFFSET** — `LIMIT 20 OFFSET 100000` заставляет базу прочитать и выбросить 100 000 строк. Решение — **keyset-пагинация**: `WHERE id > :last_id ORDER BY id LIMIT 20`.\n- **Устаревшая статистика** — планировщик выбирает план по оценкам числа строк. После массовой загрузки выполните `ANALYZE таблица`. Регулярную работу (`VACUUM`, `ANALYZE`) делает autovacuum — не отключайте его.\n- **Долгие транзакции** — мешают VACUUM чистить старые версии строк, таблицы «распухают».\n\n```sql\n-- Плохо: сканирует всё, индекс по created_at не поможет\nSELECT id, total FROM orders WHERE extract(year FROM created_at) = 2024;\n-- Хорошо: диапазон, индекс работает\nSELECT id, total FROM orders\nWHERE created_at >= '2024-01-01' AND created_at < '2025-01-01';\n```\n\n## EXPLAIN ANALYZE: как читать план запроса\n`EXPLAIN` показывает **план** — как PostgreSQL собирается выполнить запрос. `EXPLAIN ANALYZE` **реально выполняет** запрос и добавляет фактическое время и число строк.\n\n```sql\nEXPLAIN ANALYZE\nSELECT * FROM orders WHERE customer_id = 42;\n```\n\n```text\nSeq Scan on orders  (cost=0.00..1943.00 rows=12 width=48) (actual time=0.031..14.812 rows=10 loops=1)\n  Filter: (customer_id = 42)\n  Rows Removed by Filter: 99990\nPlanning Time: 0.112 ms\nExecution Time: 14.840 ms\n```\n\nКак читать:\n\n- **Seq Scan on orders** — тип узла: последовательное чтение всей таблицы;\n- **cost=0.00..1943.00** — оценка стоимости в условных единицах: до первой строки и до последней;\n- **rows=12** (в скобках cost) — сколько строк планировщик **ожидал**; **actual ... rows=10** — сколько получилось на самом деле;\n- **actual time=0.031..14.812** — фактическое время в миллисекундах до первой и до последней строки (на одну итерацию);\n- **loops=1** — сколько раз выполнялся узел (во вложенных циклах бывает больше; общее время = time × loops);\n- **Rows Removed by Filter: 99990** — прочитали 100 000 строк, чтобы вернуть 10. Это главный сигнал, что нужен индекс.\n\nПосле `CREATE INDEX ON orders (customer_id)`:\n\n```text\nIndex Scan using orders_customer_id_idx on orders  (cost=0.29..8.50 rows=12 width=48) (actual time=0.020..0.035 rows=10 loops=1)\n  Index Cond: (customer_id = 42)\nPlanning Time: 0.130 ms\nExecution Time: 0.058 ms\n```\n\nВремя упало с 14.8 мс до 0.06 мс.\n\n### Основные узлы плана\n- **Seq Scan** — чтение всей таблицы. Нормально для маленьких таблиц и запросов, которые возвращают большую долю строк.\n- **Index Scan** — поиск по индексу, затем чтение строк из таблицы.\n- **Index Only Scan** — все нужные столбцы есть в индексе, таблицу читать не надо.\n- **Bitmap Index Scan + Bitmap Heap Scan** — сначала собирается «карта» подходящих страниц, затем они читаются по порядку; выбирается для средних выборок.\n- **Nested Loop**, **Hash Join**, **Merge Join** — три способа соединения таблиц.\n- **Sort**, **HashAggregate**, **Limit** — сортировка, группировка, ограничение.\n\nПлан читается **изнутри наружу**: самые вложенные узлы выполняются первыми. Ищите: узлы с наибольшим actual time, большое расхождение между ожидаемыми и фактическими rows (в 10 и более раз — признак устаревшей статистики), большие «Rows Removed by Filter», сортировку на диске (`Sort Method: external merge`).\n\n### Полезные опции и предостережения\n```sql\nEXPLAIN (ANALYZE, BUFFERS) SELECT ...;   -- плюс сколько страниц прочитано из кэша/диска\nEXPLAIN (FORMAT JSON) SELECT ...;        -- план в JSON для инструментов визуализации\n```\n\n`EXPLAIN ANALYZE` действительно выполняет запрос. Для `UPDATE`/`DELETE` оберните его в транзакцию и откатите:\n\n```sql\nBEGIN;\nEXPLAIN ANALYZE DELETE FROM logs WHERE created_at < now() - interval '1 year';\nROLLBACK;\n```\n\nИз Python план можно получить как обычный результат запроса: каждая строка плана — отдельная строка выборки.\n\n```python\nfor (line,) in conn.execute(\"EXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = %s\", (42,)):\n    print(line)\n```\n\n## PostgreSQL Migrations: миграции схемы\nСхема базы меняется вместе с кодом: новые таблицы, столбцы, индексы. Менять её руками в `psql` на каждом сервере — путь к хаосу: на тестовом сервере столбец есть, на рабочем — нет, и никто не помнит почему. **Миграции** — это пронумерованные скрипты изменения схемы, которые хранятся в Git вместе с кодом и применяются автоматически.\n\nКак это устроено:\n\n- каждая миграция имеет **версию** (номер или временную метку) и описание: `0001_create_users.sql`, `0002_add_email_index.sql`;\n- в базе есть служебная таблица (например, `schema_migrations` или `alembic_version`), где записано, какие миграции уже применены;\n- инструмент сравнивает список файлов со списком применённых и выполняет недостающие **по порядку**;\n- у миграции может быть часть **up** (применить) и **down** (откатить).\n\nПопулярные инструменты: **Alembic** (для SQLAlchemy), миграции Django, а также не зависящие от языка Flyway, Liquibase, sqitch, dbmate.\n\n```python\n# Alembic: файл миграции\ndef upgrade():\n    op.add_column(\"users\", sa.Column(\"phone\", sa.Text(), nullable=True))\n    op.create_index(\"ix_users_phone\", \"users\", [\"phone\"])\n\ndef downgrade():\n    op.drop_index(\"ix_users_phone\", table_name=\"users\")\n    op.drop_column(\"users\", \"phone\")\n```\n\n```bash\nalembic revision -m \"add phone\"     # создать файл миграции\nalembic upgrade head                # применить все новые\nalembic downgrade -1                # откатить последнюю\n```\n\n### Особенности PostgreSQL\n- **DDL транзакционен**: `CREATE TABLE`, `ALTER TABLE` можно выполнить в транзакции и откатить целиком. Если миграция упала посередине, база не останется «наполовину изменённой». Исключение — `CREATE INDEX CONCURRENTLY`, его нельзя выполнять внутри транзакции.\n- Некоторые `ALTER TABLE` берут **сильную блокировку** и на большой таблице могут остановить приложение. Добавление столбца с `NULL` или с константным `DEFAULT` выполняется мгновенно, а смена типа столбца переписывает всю таблицу.\n\n### Безопасные изменения: expand/contract\nЧтобы обновлять схему без простоя, изменения делят на шаги. Например, переименование столбца:\n\n- **expand**: добавить новый столбец, код пишет в оба;\n- перенести данные пакетами;\n- переключить чтение на новый столбец;\n- **contract**: в следующем релизе удалить старый столбец.\n\nПравила хорошего тона: никогда не редактируйте уже применённую миграцию (создайте новую), одна миграция — одно логическое изменение, тестируйте миграции на копии реальных данных.\n\n## Backup and Restore: резервное копирование\nРезервная копия нужна не «если что-то случится», а **когда** случится: ошибочный `DELETE` без `WHERE`, сбой диска, атака шифровальщика. Бэкап, который ни разу не восстанавливали, бэкапом не считается.\n\n### Логические копии: pg_dump и pg_restore\n`pg_dump` выгружает одну базу в виде SQL-команд или специального архива:\n\n```bash\n# SQL-скрипт (читается человеком, восстанавливается через psql)\npg_dump -h localhost -U app -d shop -f shop.sql\npsql -h localhost -U app -d shop_restore -f shop.sql\n\n# custom-формат: сжатый архив, выборочное и параллельное восстановление\npg_dump -h localhost -U app -d shop -Fc -f shop_2024-05-01.dump\npg_restore -h localhost -U app -d shop_restore -j 4 shop_2024-05-01.dump\n\n# только схема или только данные, одна таблица\npg_dump -d shop --schema-only -f schema.sql\npg_dump -d shop --data-only -t orders -Fc -f orders.dump\n\n# все базы + роли и табличные пространства\npg_dumpall -f cluster.sql\n```\n\n- `-Fc` (custom) — рекомендуемый формат: сжатие, `pg_restore` умеет восстанавливать отдельные таблицы (`-t`) и работать в несколько потоков (`-j`); `-Fd` (directory) позволяет и **выгружать** параллельно;\n- `pg_dump` делает **согласованный снимок** и не блокирует работу приложения;\n- роли и пароли пользователей в `pg_dump` не попадают — для них нужен `pg_dumpall --globals-only`;\n- пароль не пишут в команде: используют файл `~/.pgpass` или переменную `PGPASSWORD` в окружении задачи.\n\n### Физические копии и PITR\nДля больших баз логический дамп слишком медленный. **Физическая** копия (`pg_basebackup`) копирует файлы кластера целиком. Вместе с **архивом WAL** (журнала предзаписи) она позволяет восстановление на момент времени — **PITR** (Point-In-Time Recovery): «верните базу в состояние на 14:59, за минуту до ошибочного DELETE». Готовые инструменты для этого — pgBackRest, Barman, WAL-G.\n\n### Стратегия\n- **Правило 3-2-1**: три копии, на двух разных носителях, одна — в другом месте (другой дата-центр, облако).\n- **Ротация**: хранить, например, 7 ежедневных, 4 еженедельных и 12 ежемесячных копий, старые удалять автоматически.\n- **Проверка восстановления**: регулярно разворачивайте копию на отдельном сервере и проверяйте данные — это единственный способ знать, что бэкап рабочий.\n- **Шифрование и доступ**: в дампе все данные, включая персональные, — храните его так же бережно, как саму базу.\n- Реплика — **не** бэкап: ошибочный `DELETE` мгновенно реплицируется.\n\n> Итог: массивы и JSONB — для гибких данных внутри строки; представления — для повторного использования запросов; материализованные — для тяжёлых отчётов; встроенный полнотекстовый поиск закрывает большинство задач поиска; оптимизируйте по плану EXPLAIN ANALYZE, а не наугад; меняйте схему только миграциями; делайте бэкапы и регулярно проверяйте восстановление.",
  "tasks": [
   {
    "q": "Эмуляция операторов массивов @> и && для таблицы posts, где у каждой строки есть массив тегов tags text[].\n- «tags @> arg» истинно, если все элементы arg есть в tags;\n- «tags && arg» истинно, если есть хотя бы один общий элемент.\nТакже посчитайте, сколько строк вернул бы «SELECT unnest(tags) FROM posts» — то есть общее число элементов во всех массивах.\n\nВходные данные:\n1-я строка — оператор (@> или &&), пробел и массив-аргумент: теги через запятую без пробелов, например «@> python,sql».\n2-я строка — целое n (от 1 до 10).\nДалее n строк «id:тег1,тег2,...» (id — целое число; после двоеточия может быть пусто — пустой массив; теги могут повторяться).\n\nВыходные данные:\nДве строки.\n1) id подходящих строк через пробел по возрастанию id; если подходящих нет — «нет».\n2) «unnest: <число>» — общее количество элементов во всех массивах (с повторами).",
    "lang": "python",
    "solution": "op, arg = input().split(\" \", 1)\nneed = set(arg.split(\",\"))\nrows = []\nfor _ in range(int(input())):\n    rid, tags = input().split(\":\", 1)\n    rows.append((int(rid), tags.split(\",\") if tags else []))\nfound = []\ntotal = 0\nfor rid, tags in rows:\n    total += len(tags)\n    s = set(tags)\n    ok = need <= s if op == \"@>\" else bool(need & s)\n    if ok:\n        found.append(rid)\nfound.sort()\nprint(\" \".join(map(str, found)) if found else \"нет\")\nprint(f\"unnest: {total}\")",
    "method": "Операторы массивов работают как операции над множествами: @> — «является надмножеством» (порядок и повторы не важны, поэтому сравниваем set), && — «пересечение не пусто». unnest разворачивает каждый элемент массива в отдельную строку, поэтому дубликаты тоже считаются. В PostgreSQL такие запросы ускоряет GIN-индекс по столбцу tags.",
    "tests": [
     {
      "input": "@> python\n3\n1:python,beginner\n2:postgres\n3:python,web,python",
      "expected": "1 3\nunnest: 6"
     },
     {
      "input": "&& go,rust\n4\n4:python\n2:rust,c\n9:\n1:go,web",
      "expected": "1 2\nunnest: 5"
     },
     {
      "input": "@> sql,postgres\n2\n1:sql\n2:postgres,mysql",
      "expected": "нет\nunnest: 3"
     }
    ]
   },
   {
    "q": "Представление (VIEW). Синтаксис CREATE VIEW в SQLite совпадает с PostgreSQL, поэтому задача проверяется в SQLite.\nСоздайте представление paid_customers со столбцами name, orders_count, revenue: для каждого клиента, у которого есть хотя бы один заказ со статусом 'paid', — количество и сумма только оплаченных заказов (JOIN + WHERE + GROUP BY). Затем выберите все строки из представления.\n\nТаблицы:\ncustomers — клиенты. Столбцы:\n- id — целое число, номер клиента (первичный ключ);\n- name — строка, имя.\norders — заказы. Столбцы:\n- id — целое число, номер заказа (первичный ключ);\n- customer_id — целое число, номер клиента из customers;\n- total — целое число, сумма заказа;\n- status — строка: 'paid', 'new', 'cancelled' и т. п.\n\nВыходные данные:\nРезультат последнего запроса — три столбца: name, orders_count, revenue.\nПо строке на каждого клиента с оплаченными заказами; клиенты без оплаченных заказов не выводятся.\nСортировка: revenue по убыванию, при равенстве — name по алфавиту.",
    "lang": "sql",
    "solution": "CREATE VIEW paid_customers AS\nSELECT c.name, COUNT(o.id) AS orders_count, SUM(o.total) AS revenue\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nWHERE o.status = 'paid'\nGROUP BY c.id, c.name;\n\nSELECT name, orders_count, revenue\nFROM paid_customers\nORDER BY revenue DESC, name;",
    "method": "Представление хранит только запрос: JOIN клиентов с заказами, фильтр по статусу и группировку. Внутри определения ORDER BY не нужен — сортировку делаем в запросе к представлению. Фильтр WHERE стоит до GROUP BY, поэтому неоплаченные заказы не попадают ни в count, ни в sum, а клиенты без оплаченных заказов отпадают ещё на JOIN+WHERE. В PostgreSQL этот же код работает без изменений.",
    "tests": [
     {
      "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, total INTEGER, status TEXT);\nINSERT INTO customers VALUES (1,'Анна'),(2,'Борис'),(3,'Вика');\nINSERT INTO orders VALUES (1,1,500,'paid'),(2,1,700,'paid'),(3,2,300,'new'),(4,2,900,'paid'),(5,3,100,'cancelled');",
      "expected": "Анна|2|1200\nБорис|1|900"
     },
     {
      "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, total INTEGER, status TEXT);\nINSERT INTO customers VALUES (1,'Олег'),(2,'Пётр'),(3,'Яна'),(4,'Ира');\nINSERT INTO orders VALUES (1,1,100,'paid'),(2,2,100,'paid'),(3,3,50,'paid'),(4,3,50,'paid'),(5,3,10,'new'),(6,4,1000,'new');",
      "expected": "Олег|1|100\nПётр|1|100\nЯна|2|100"
     },
     {
      "setup": "CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, total INTEGER, status TEXT);\nINSERT INTO customers VALUES (1,'Single');\nINSERT INTO orders VALUES (1,1,42,'paid'),(2,1,8,'refunded');",
      "expected": "Single|1|42"
     }
    ]
   },
   {
    "q": "Материализованное представление и REFRESH. В SQLite нет MATERIALIZED VIEW, поэтому оно смоделировано обычной таблицей-снимком daily_sales. Снимок был заполнен запросом «SELECT day, COUNT(*), SUM(total) FROM orders GROUP BY day», после чего данные в orders изменились — снимок устарел, как матпредставление без REFRESH.\nВыполните «обновление»: удалите все строки из daily_sales и заново заполните её тем же агрегирующим запросом (INSERT ... SELECT) — именно это делает REFRESH MATERIALIZED VIEW. Затем выведите снимок.\n\nТаблицы:\norders — заказы (актуальные данные). Столбцы:\n- id — целое число, номер заказа (первичный ключ);\n- day — строка-дата в формате ГГГГ-ММ-ДД;\n- total — целое число, сумма заказа.\ndaily_sales — устаревший снимок. Столбцы:\n- day — дата (строка);\n- orders — количество заказов за день;\n- revenue — сумма заказов за день.\n\nВыходные данные:\nТри столбца: day, orders, revenue — обновлённое содержимое daily_sales (по строке на каждый день, в который есть заказы).\nСтроки отсортированы по day по возрастанию.",
    "lang": "sql",
    "solution": "DELETE FROM daily_sales;\nINSERT INTO daily_sales (day, orders, revenue)\nSELECT day, COUNT(*), SUM(total) FROM orders GROUP BY day;\nSELECT day, orders, revenue FROM daily_sales ORDER BY day;",
    "method": "Материализованное представление — это сохранённый результат запроса, который сам не следит за изменениями исходных таблиц. REFRESH пересчитывает его полностью: старое содержимое заменяется результатом запроса. В PostgreSQL вы бы написали просто REFRESH MATERIALIZED VIEW daily_sales; а при наличии уникального индекса по day — REFRESH ... CONCURRENTLY, чтобы не блокировать чтение. Заметьте: удалённые из orders строки тоже исчезают из снимка только после обновления.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, day TEXT, total INTEGER);\nINSERT INTO orders VALUES (1,'2024-05-01',100),(2,'2024-05-01',250),(3,'2024-05-02',80);\nCREATE TABLE daily_sales AS SELECT day, COUNT(*) AS orders, SUM(total) AS revenue FROM orders GROUP BY day;\nINSERT INTO orders VALUES (4,'2024-05-02',20),(5,'2024-05-03',500);",
      "expected": "2024-05-01|2|350\n2024-05-02|2|100\n2024-05-03|1|500"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, day TEXT, total INTEGER);\nINSERT INTO orders VALUES (1,'2024-01-10',10);\nCREATE TABLE daily_sales AS SELECT day, COUNT(*) AS orders, SUM(total) AS revenue FROM orders GROUP BY day;\nINSERT INTO orders VALUES (2,'2024-01-09',5),(3,'2024-01-10',15),(4,'2024-01-10',30);",
      "expected": "2024-01-09|1|5\n2024-01-10|3|55"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, day TEXT, total INTEGER);\nINSERT INTO orders VALUES (1,'2023-12-31',999),(2,'2024-01-01',1);\nCREATE TABLE daily_sales AS SELECT day, COUNT(*) AS orders, SUM(total) AS revenue FROM orders GROUP BY day;\nDELETE FROM orders WHERE id = 1;\nINSERT INTO orders VALUES (3,'2024-01-01',2);",
      "expected": "2024-01-01|2|3"
     }
    ]
   },
   {
    "q": "Упрощённый полнотекстовый поиск: смоделируйте to_tsvector / plainto_tsquery / ts_rank.\n- Лексема — слово в нижнем регистре из букв и цифр: re.findall(r\"\\w+\", text.lower()).\n- Стоп-слова выбрасываются: и, в, на, с, по, для, не, а, the, of.\n- «Стемминг»: от слова длиннее 4 символов оставляем первые 5 символов (индексы → индек, индексов → индек).\n- Документ подходит, если содержит все лексемы запроса (оператор &).\n- Ранг — сколько раз лексемы запроса встречаются в документе (сумма по всем лексемам запроса).\n\nВходные данные:\n1-я строка — поисковая фраза (слова через пробел).\n2-я строка — целое n (от 1 до 10).\nДалее n строк «id|текст»: id — целое число, после первой «|» — текст документа.\n\nВыходные данные:\nДля каждого подходящего документа — строка «id rank» (через пробел), по убыванию ранга, при равном ранге — по возрастанию id.\nЕсли после удаления стоп-слов запрос пуст или ничего не найдено — одна строка «ничего не найдено».",
    "lang": "python",
    "solution": "import re\nfrom collections import Counter\n\nSTOP = {\"и\", \"в\", \"на\", \"с\", \"по\", \"для\", \"не\", \"а\", \"the\", \"of\"}\n\n\ndef lexemes(text):\n    words = re.findall(r\"\\w+\", text.lower())\n    return [w[:5] if len(w) > 4 else w for w in words if w not in STOP]\n\n\nquery = set(lexemes(input()))\ndocs = []\nfor _ in range(int(input())):\n    doc_id, text = input().split(\"|\", 1)\n    docs.append((int(doc_id), Counter(lexemes(text))))\nresult = []\nif query:\n    for doc_id, cnt in docs:\n        if all(q in cnt for q in query):\n            result.append((-sum(cnt[q] for q in query), doc_id))\nresult.sort()\nif not result:\n    print(\"ничего не найдено\")\nfor neg_rank, doc_id in result:\n    print(doc_id, -neg_rank)",
    "method": "Документ и запрос нормализуются одинаково — это главный принцип полнотекстового поиска: «Индексы» и «Индекс» превращаются в одну лексему, поэтому находятся друг через друга. Counter играет роль tsvector (лексема → число вхождений), проверка «все лексемы запроса есть» — это оператор & в tsquery, а сумма вхождений — грубый аналог ts_rank. Для сортировки «ранг по убыванию, id по возрастанию» удобно хранить отрицательный ранг. Настоящий стеммер для русского языка, конечно, умнее «первых пяти букв».",
    "tests": [
     {
      "input": "индексы postgres\n3\n1|Индексы в Postgres ускоряют поиск. Индекс B-tree\n2|Postgres и JSONB\n3|Индексов много",
      "expected": "1 3"
     },
     {
      "input": "в и на\n2\n1|в лесу\n2|на поле",
      "expected": "ничего не найдено"
     },
     {
      "input": "запросы\n4\n5|Медленные запросы\n2|Запросов слишком много, каждый запрос важен\n9|SQL запрос\n7|Таблицы",
      "expected": "2 2\n5 1\n9 1"
     }
    ]
   },
   {
    "q": "Разбор вывода EXPLAIN ANALYZE. Строки узлов плана содержат «(cost=...)» и «(actual time=A..B rows=R loops=L)». Название узла — текст до двух пробелов перед «(cost», без ведущих пробелов и без префикса «->  ». Полное время узла T = B × L. Удобно использовать модуль re.\n\nВходные данные:\nТекст плана до конца ввода: строки узлов (с отступами и «->  » для вложенных), служебные строки (Filter:, Index Cond:, Planning Time: и т. п.) и одна строка «Execution Time: X ms».\n\nВыходные данные:\n1) Для каждого узла в порядке появления — строка «<название>: rows=R, total=T ms», где T округлено до 3 знаков после точки (формат :.3f).\n2) Строка «самый долгий: <название>» — узел с наибольшим T (при равенстве — первый).\n3) Строка «Execution Time: X ms» точно как во вводе (без ведущих пробелов).",
    "lang": "python",
    "solution": "import re\nimport sys\n\nNODE = re.compile(r\"^\\s*(?:->\\s+)?(.+?)  \\(cost=.*?\\(actual time=([\\d.]+)\\.\\.([\\d.]+) rows=(\\d+) loops=(\\d+)\\)\")\nnodes = []\nexec_line = None\nfor line in sys.stdin.read().splitlines():\n    m = NODE.match(line)\n    if m:\n        name, _start, end, rows, loops = m.groups()\n        total = float(end) * int(loops)\n        nodes.append((name, int(rows), total))\n        print(f\"{name}: rows={rows}, total={total:.3f} ms\")\n    elif line.strip().startswith(\"Execution Time:\"):\n        exec_line = line.strip()\nbest = max(nodes, key=lambda n: n[2])  # max возвращает первый из равных\nprint(f\"самый долгий: {best[0]}\")\nprint(exec_line)",
    "method": "Регулярное выражение вытаскивает название узла и четыре числа из скобок actual. Важная деталь: actual time показан на одну итерацию, поэтому во вложенных циклах (loops > 1) реальное время узла — это время × loops. Время родительского узла включает время дочерних, поэтому «самым долгим» обычно оказывается корень; на практике смотрят, у какого дочернего узла время резко растёт. Execution Time — полное время выполнения запроса на сервере.",
    "tests": [
     {
      "input": "Seq Scan on orders  (cost=0.00..1943.00 rows=12 width=48) (actual time=0.031..14.812 rows=10 loops=1)\n  Filter: (customer_id = 42)\n  Rows Removed by Filter: 99990\nPlanning Time: 0.112 ms\nExecution Time: 14.840 ms",
      "expected": "Seq Scan on orders: rows=10, total=14.812 ms\nсамый долгий: Seq Scan on orders\nExecution Time: 14.840 ms"
     },
     {
      "input": "Nested Loop  (cost=0.29..120.50 rows=50 width=64) (actual time=0.040..2.500 rows=48 loops=1)\n  ->  Seq Scan on customers c  (cost=0.00..1.50 rows=50 width=32) (actual time=0.010..0.030 rows=50 loops=1)\n  ->  Index Scan using orders_customer_id_idx on orders o  (cost=0.29..2.30 rows=1 width=32) (actual time=0.004..0.040 rows=1 loops=50)\n        Index Cond: (customer_id = c.id)\nPlanning Time: 0.300 ms\nExecution Time: 2.610 ms",
      "expected": "Nested Loop: rows=48, total=2.500 ms\nSeq Scan on customers c: rows=50, total=0.030 ms\nIndex Scan using orders_customer_id_idx on orders o: rows=1, total=2.000 ms\nсамый долгий: Nested Loop\nExecution Time: 2.610 ms"
     },
     {
      "input": "Limit  (cost=0.42..1.20 rows=10 width=40) (actual time=0.015..0.090 rows=10 loops=1)\n  ->  Index Only Scan using users_pkey on users  (cost=0.42..780.42 rows=100000 width=40) (actual time=0.013..0.085 rows=10 loops=1)\n        Heap Fetches: 0\nPlanning Time: 0.050 ms\nExecution Time: 0.110 ms",
      "expected": "Limit: rows=10, total=0.090 ms\nIndex Only Scan using users_pkey on users: rows=10, total=0.085 ms\nсамый долгий: Limit\nExecution Time: 0.110 ms"
     }
    ]
   },
   {
    "q": "Подсказки по плану запроса: напишите «анализатор» плана EXPLAIN ANALYZE. Название узла определяется как в предыдущей задаче. Правила:\n- узел «Seq Scan on <таблица>», после которого идёт «Rows Removed by Filter: K»: если K > 1000 и K больше фактического rows узла более чем в 10 раз — подсказка «индекс: <таблица> (<условие из строки Filter без внешних скобок>)»;\n- любой узел, у которого оценка rows из cost и фактическое rows отличаются более чем в 10 раз (большее / меньшее > 10, 0 считается как 1), — «статистика: <название узла>, ожидали E, получили A»;\n- строка «Sort Method: external merge ...» — «сортировка на диске: увеличьте work_mem».\n\nВходные данные:\nТекст плана EXPLAIN ANALYZE до конца ввода (узлы, строки Filter:, Rows Removed by Filter:, Sort Method: и другие).\n\nВыходные данные:\nПодсказки по одной на строку в порядке появления в плане (подсказка «статистика» печатается на строке узла, «индекс» — на строке Rows Removed by Filter, «сортировка» — на строке Sort Method).\nЕсли подсказок нет — одна строка «план в порядке».",
    "lang": "python",
    "solution": "import re\nimport sys\n\nNODE = re.compile(r\"^\\s*(?:->\\s+)?(.+?)  \\(cost=[\\d.]+\\.\\.[\\d.]+ rows=(\\d+) .*?\\(actual time=[\\d.]+\\.\\.[\\d.]+ rows=(\\d+) loops=\\d+\\)\")\nhints = []\ncurrent = None\nfor line in sys.stdin.read().splitlines():\n    s = line.strip()\n    m = NODE.match(line)\n    if m:\n        name, est, act = m.group(1), int(m.group(2)), int(m.group(3))\n        current = {\"name\": name, \"rows\": act, \"filter\": None}\n        hi, lo = max(est, act, 1), max(min(est, act), 1)\n        if hi / lo > 10:\n            hints.append(f\"статистика: {name}, ожидали {est}, получили {act}\")\n    elif s.startswith(\"Filter:\") and current:\n        cond = s[len(\"Filter:\"):].strip()\n        if cond.startswith(\"(\") and cond.endswith(\")\"):\n            cond = cond[1:-1]\n        current[\"filter\"] = cond\n    elif s.startswith(\"Rows Removed by Filter:\") and current:\n        k = int(s.split(\":\")[1])\n        if current[\"name\"].startswith(\"Seq Scan on \") and k > 1000 and k > 10 * current[\"rows\"]:\n            table = current[\"name\"][len(\"Seq Scan on \"):].split()[0]\n            hints.append(f\"индекс: {table} ({current['filter']})\")\n    elif s.startswith(\"Sort Method: external merge\"):\n        hints.append(\"сортировка на диске: увеличьте work_mem\")\nprint(\"\\n\".join(hints) if hints else \"план в порядке\")",
    "method": "Программа запоминает текущий узел плана, потому что строки Filter и Rows Removed by Filter относятся к последнему встреченному узлу. Три правила соответствуют трём классическим проблемам: последовательное чтение большой таблицы ради нескольких строк (нужен индекс), сильная ошибка оценки числа строк (устаревшая статистика — поможет ANALYZE) и сортировка, не поместившаяся в память. Название таблицы берём первым словом после «Seq Scan on», чтобы отбросить псевдоним.",
    "tests": [
     {
      "input": "Seq Scan on orders  (cost=0.00..1943.00 rows=12 width=48) (actual time=0.031..14.812 rows=10 loops=1)\n  Filter: (customer_id = 42)\n  Rows Removed by Filter: 99990",
      "expected": "индекс: orders (customer_id = 42)"
     },
     {
      "input": "Sort  (cost=100.00..101.00 rows=500 width=40) (actual time=50.000..60.000 rows=200000 loops=1)\n  Sort Key: created_at\n  Sort Method: external merge  Disk: 9800kB\n  ->  Seq Scan on events e  (cost=0.00..80.00 rows=500 width=40) (actual time=0.010..20.000 rows=200000 loops=1)\n        Filter: (kind = 'click'::text)\n        Rows Removed by Filter: 5000",
      "expected": "статистика: Sort, ожидали 500, получили 200000\nсортировка на диске: увеличьте work_mem\nстатистика: Seq Scan on events e, ожидали 500, получили 200000"
     },
     {
      "input": "Index Scan using users_pkey on users  (cost=0.42..8.44 rows=1 width=40) (actual time=0.010..0.011 rows=1 loops=1)\n  Index Cond: (id = 7)\nPlanning Time: 0.050 ms\nExecution Time: 0.030 ms",
      "expected": "план в порядке"
     }
    ]
   },
   {
    "q": "Keyset-пагинация вместо OFFSET. Настоящего сервера PostgreSQL в браузере нет, поэтому используется модуль sqlite3 как учебная замена: API тот же (DB-API 2.0), только плейсхолдер «?» вместо «%s» из psycopg.\nСоздайте таблицу items(id INTEGER PRIMARY KEY, name TEXT) и вставьте имена по порядку (id = 1, 2, 3, ...). Пройдите по таблице страницами запросом «SELECT id, name FROM items WHERE id > ? ORDER BY id LIMIT ?», где первый параметр — последний id предыдущей страницы (для первой страницы 0). Остановитесь, когда очередной запрос вернёт пустой результат.\n\nВходные данные:\n1-я строка — целое size (от 1 до 10), размер страницы.\n2-я строка — имена через пробел (от 1 до 20 слов).\n\nВыходные данные:\nДля каждой непустой страницы — строка «стр. N: имя1 имя2 ...» (N с 1, имена через пробел).\nПоследняя строка — «запросов: Q», где Q — сколько всего SELECT выполнено, включая последний пустой.",
    "lang": "python",
    "solution": "import sqlite3\n\nsize = int(input())\nnames = input().split()\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)\")\nconn.executemany(\"INSERT INTO items (name) VALUES (?)\", [(n,) for n in names])\nlast_id = 0\npage = 0\nqueries = 0\nwhile True:\n    rows = conn.execute(\"SELECT id, name FROM items WHERE id > ? ORDER BY id LIMIT ?\", (last_id, size)).fetchall()\n    queries += 1\n    if not rows:\n        break\n    page += 1\n    print(f\"стр. {page}: \" + \" \".join(name for _, name in rows))\n    last_id = rows[-1][0]\nprint(f\"запросов: {queries}\")",
    "method": "При OFFSET база каждый раз читает и выбрасывает все предыдущие строки, и чем дальше страница, тем медленнее запрос. Keyset-пагинация запоминает последний ключ и начинает следующую страницу сразу с него: «WHERE id > последний» отлично работает с индексом по id, и скорость не зависит от номера страницы. Бонус: если между запросами вставят новые строки, страницы не «съедут».",
    "tests": [
     {
      "input": "2\nа б в",
      "expected": "стр. 1: а б\nстр. 2: в\nзапросов: 3"
     },
     {
      "input": "3\nчай кофе сок вода",
      "expected": "стр. 1: чай кофе сок\nстр. 2: вода\nзапросов: 3"
     },
     {
      "input": "5\nодин два три четыре пять",
      "expected": "стр. 1: один два три четыре пять\nзапросов: 2"
     }
    ]
   },
   {
    "q": "Планировщик миграций. Файлы миграций называются «0003_add_index.sql»: 4 цифры версии, подчёркивание, описание. В таблице schema_migrations записаны уже применённые версии. Определите, что делать.\nПравила:\n- если какая-то применённая версия отсутствует среди файлов — для каждой такой версии по возрастанию напечатайте «ошибка: нет файла для версии V» и больше ничего не печатайте;\n- иначе, если среди неприменённых есть версии меньше максимальной применённой, — для каждой такой по возрастанию «предупреждение: пропущена V» (но её всё равно применяют);\n- затем «применить: <файл>» для каждого неприменённого файла по возрастанию версии; если таких нет — «схема актуальна».\n\nВходные данные:\n1-я строка — имена файлов через пробел в произвольном порядке.\n2-я строка — применённые версии (4 цифры) через пробел; строка может быть пустой или отсутствовать.\n\nВыходные данные:\nСтроки «ошибка: ...», либо строки «предупреждение: ...» и затем «применить: ...» / «схема актуальна» — как описано в правилах, каждая с новой строки.",
    "lang": "python",
    "solution": "files = input().split()\ntry:\n    line = input().strip()\nexcept EOFError:\n    line = \"\"\napplied = set(line.split())\nby_version = {f.split(\"_\", 1)[0]: f for f in files}\nmissing = sorted(v for v in applied if v not in by_version)\nif missing:\n    for v in missing:\n        print(f\"ошибка: нет файла для версии {v}\")\nelse:\n    pending = sorted(v for v in by_version if v not in applied)\n    top = max(applied) if applied else None\n    for v in pending:\n        if top is not None and v < top:\n            print(f\"предупреждение: пропущена {v}\")\n    for v in pending:\n        print(f\"применить: {by_version[v]}\")\n    if not pending:\n        print(\"схема актуальна\")",
    "method": "Инструменты миграций (Alembic, Flyway, dbmate) делают ровно это: сравнивают список файлов со служебной таблицей применённых версий и выполняют недостающие по порядку. Версии из четырёх цифр с ведущими нулями можно сравнивать как строки. Пропавший файл применённой миграции — серьёзная ошибка (кто-то удалил или переименовал её), поэтому дальше идти нельзя. А «дыра» в последовательности обычно появляется, когда две ветки разработки добавили миграции параллельно.",
    "tests": [
     {
      "input": "0002_users.sql 0001_init.sql 0003_index.sql\n0001",
      "expected": "применить: 0002_users.sql\nприменить: 0003_index.sql"
     },
     {
      "input": "0001_init.sql 0003_orders.sql 0002_users.sql 0004_idx.sql\n0001 0003",
      "expected": "предупреждение: пропущена 0002\nприменить: 0002_users.sql\nприменить: 0004_idx.sql"
     },
     {
      "input": "0001_init.sql 0002_users.sql\n0001 0002 0005",
      "expected": "ошибка: нет файла для версии 0005"
     }
    ]
   },
   {
    "q": "Ротация резервных копий. Каждую ночь pg_dump создаёт файл «shop_ГГГГ-ММ-ДД.dump». Политика хранения: оставить копии за последние D дней (дата > новейшая − D дней, новейшая копия всегда остаётся) и, кроме того, последние M копий, сделанных 1-го числа месяца. Всё остальное удалить. Файлы, не подходящие под шаблон, не трогать и не упоминать. Удобно использовать re и datetime.date.\n\nВходные данные:\n1-я строка — два целых числа D (от 1 до 30) и M (от 0 до 12) через пробел.\n2-я строка — имена файлов через пробел в произвольном порядке.\n\nВыходные данные:\nДве строки.\n1) «оставить: <файлы>» — оставляемые копии через пробел по возрастанию даты.\n2) «удалить: <файлы>» — удаляемые копии через пробел по возрастанию даты.\nЕсли список пуст, после двоеточия ничего не пишется (например, «удалить:»).",
    "lang": "python",
    "solution": "import re\nfrom datetime import date, timedelta\n\nd, m = map(int, input().split())\npattern = re.compile(r\"^shop_(\\d{4}-\\d{2}-\\d{2})\\.dump$\")\nbackups = []\nfor name in input().split():\n    mt = pattern.match(name)\n    if mt:\n        backups.append((date.fromisoformat(mt.group(1)), name))\nbackups.sort()\nkeep = set()\nif backups:\n    newest = backups[-1][0]\n    border = newest - timedelta(days=d)\n    keep |= {name for day, name in backups if day > border}\n    monthly = [name for day, name in backups if day.day == 1]\n    if m > 0:\n        keep |= set(monthly[-m:])\nprint(\"оставить: \" + \" \".join(n for _, n in backups if n in keep))\nprint(\"удалить: \" + \" \".join(n for _, n in backups if n not in keep))",
    "method": "Даты разбираем через date.fromisoformat, а вычитание timedelta даёт границу окна. Посторонние файлы отсеивает регулярное выражение — скрипт удаления бэкапов должен быть особенно осторожен и трогать только то, что точно является копией. Срез monthly[-m:] при m = 0 вернул бы весь список, поэтому этот случай обработан отдельно. В реальности к ротации добавляют проверку, что самая свежая копия действительно восстанавливается.",
    "tests": [
     {
      "input": "2 1\nshop_2024-05-01.dump shop_2024-04-01.dump shop_2024-05-03.dump shop_2024-05-02.dump",
      "expected": "оставить: shop_2024-05-01.dump shop_2024-05-02.dump shop_2024-05-03.dump\nудалить: shop_2024-04-01.dump"
     },
     {
      "input": "3 2\nshop_2024-01-01.dump shop_2024-02-01.dump shop_2024-03-01.dump shop_2024-03-05.dump shop_2024-03-06.dump shop_2024-03-07.dump notes.txt",
      "expected": "оставить: shop_2024-02-01.dump shop_2024-03-01.dump shop_2024-03-05.dump shop_2024-03-06.dump shop_2024-03-07.dump\nудалить: shop_2024-01-01.dump"
     },
     {
      "input": "1 0\nshop_2023-12-31.dump shop_2024-01-01.dump shop_2024-01-02.dump",
      "expected": "оставить: shop_2024-01-02.dump\nудалить: shop_2023-12-31.dump shop_2024-01-01.dump"
     }
    ]
   },
   {
    "q": "Реальный PostgreSQL (без автопроверки: полнотекстового поиска, матпредставлений и pg_dump в SQLite нет).\n\nЧто сделать:\nДля таблицы articles(id, title, body, tags text[], created_at) напишите:\n1) генерируемый столбец search типа tsvector (заголовок с весом A, текст с весом B, конфигурация russian) и GIN-индекс по нему, а также GIN-индекс по tags;\n2) запрос поиска по фразе пользователя через websearch_to_tsquery с фильтром по тегу 'postgres', ранжированием (ts_rank) и фрагментом текста (ts_headline), первые 10 результатов;\n3) проверку плана этого запроса через EXPLAIN (ANALYZE, BUFFERS);\n4) материализованное представление tag_stats (тег, число статей) с уникальным индексом и его обновление без блокировки чтения (CONCURRENTLY);\n5) команды терминала: резервная копия базы blog в custom-формате и восстановление в новую базу в 4 потока.\n\nРезультат:\nГотовый скрипт. В плане запроса из пункта 3 виден узел Bitmap Index Scan по idx_articles_search; tag_stats содержит по строке на тег; pg_restore создаёт копию базы blog_restore.",
    "lang": "sql",
    "check": false,
    "solution": "-- 1. Поисковый столбец и индексы\nALTER TABLE articles ADD COLUMN search tsvector\n  GENERATED ALWAYS AS (\n    setweight(to_tsvector('russian', coalesce(title, '')), 'A') ||\n    setweight(to_tsvector('russian', coalesce(body, '')), 'B')\n  ) STORED;\nCREATE INDEX idx_articles_search ON articles USING GIN (search);\nCREATE INDEX idx_articles_tags ON articles USING GIN (tags);\n\n-- 2. Поиск\nSELECT id, title,\n       ts_rank(search, q) AS rank,\n       ts_headline('russian', body, q) AS snippet\nFROM articles, websearch_to_tsquery('russian', 'индексы -mysql') AS q\nWHERE search @@ q\n  AND tags @> ARRAY['postgres']\nORDER BY rank DESC\nLIMIT 10;\n\n-- 3. План (ищем Bitmap Index Scan on idx_articles_search)\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT id FROM articles, websearch_to_tsquery('russian', 'индексы') AS q\nWHERE search @@ q AND tags @> ARRAY['postgres'];\n\n-- 4. Материализованное представление\nCREATE MATERIALIZED VIEW tag_stats AS\nSELECT tag, count(*) AS articles\nFROM articles, unnest(tags) AS tag\nGROUP BY tag;\nCREATE UNIQUE INDEX ON tag_stats (tag);\nREFRESH MATERIALIZED VIEW CONCURRENTLY tag_stats;\n\n-- 5. Бэкап и восстановление (в терминале, не в psql):\n-- pg_dump -d blog -Fc -f blog.dump\n-- createdb blog_restore\n-- pg_restore -d blog_restore -j 4 blog.dump",
    "method": "Генерируемый столбец пересчитывается автоматически при каждой вставке и изменении, а GIN-индекс по нему делает «search @@ q» быстрым. websearch_to_tsquery безопасна для произвольного пользовательского ввода (понимает кавычки, or и минус). Фильтр по тегу пишем через @>, чтобы мог сработать GIN-индекс по массиву (с «= ANY» он не работает). REFRESH ... CONCURRENTLY требует уникального индекса на матпредставлении. Custom-формат pg_dump (-Fc) позволяет pg_restore работать в несколько потоков (-j 4)."
   }
  ],
  "quiz": [
   {
    "q": "С какого номера начинаются индексы элементов массива в PostgreSQL?",
    "o": [
     "С 0",
     "С 1",
     "С -1",
     "Зависит от типа элементов"
    ],
    "a": 1,
    "e": "По умолчанию массивы PostgreSQL индексируются с единицы, а обращение за границы возвращает NULL."
   },
   {
    "q": "Что вернёт условие tags && ARRAY['sql', 'go'] для строки с tags = '{python,go}'?",
    "o": [
     "false",
     "NULL",
     "Ошибку типа",
     "true"
    ],
    "a": 3,
    "e": "&& — пересечение: у массивов есть общий элемент 'go', значит true."
   },
   {
    "q": "Чем обычное представление (VIEW) отличается от материализованного?",
    "o": [
     "Обычное хранит данные на диске",
     "Обычное каждый раз выполняет запрос, материализованное хранит сохранённый результат",
     "Материализованное обновляется автоматически при каждом INSERT",
     "Ничем, это синонимы"
    ],
    "a": 1,
    "e": "VIEW — сохранённый текст запроса, MATERIALIZED VIEW — сохранённый результат, который обновляют командой REFRESH."
   },
   {
    "q": "Что требуется для REFRESH MATERIALIZED VIEW CONCURRENTLY?",
    "o": [
     "Уникальный индекс на материализованном представлении",
     "Режим autocommit",
     "Расширение pg_cron",
     "Отсутствие индексов"
    ],
    "a": 0,
    "e": "CONCURRENTLY сравнивает старый и новый результат построчно, для этого нужен уникальный индекс."
   },
   {
    "q": "Какую функцию безопасно применять к произвольному вводу пользователя в поиске?",
    "o": [
     "to_tsquery",
     "to_tsvector",
     "websearch_to_tsquery",
     "ts_rank"
    ],
    "a": 2,
    "e": "websearch_to_tsquery (и plainto_tsquery) не падают на произвольном тексте; to_tsquery требует корректного синтаксиса операторов."
   },
   {
    "q": "Что означает строка «Rows Removed by Filter: 99990» в узле Seq Scan, вернувшем 10 строк?",
    "o": [
     "Удалено 99990 строк из таблицы",
     "Прочитали почти всю таблицу ради 10 строк — вероятно, нужен индекс",
     "Индекс работает идеально",
     "Запрос вернул ошибку"
    ],
    "a": 1,
    "e": "Фильтр отбросил почти все прочитанные строки — классический признак отсутствия подходящего индекса."
   },
   {
    "q": "Чем опасен EXPLAIN ANALYZE DELETE FROM logs ...?",
    "o": [
     "Ничем, ANALYZE только оценивает план",
     "Он удалит строки по-настоящему — нужно обернуть в BEGIN ... ROLLBACK",
     "Он заблокирует всю базу навсегда",
     "Он удалит индексы"
    ],
    "a": 1,
    "e": "EXPLAIN ANALYZE реально выполняет запрос, поэтому изменяющие команды проверяют внутри транзакции с откатом."
   },
   {
    "q": "Почему WHERE date(created_at) = '2024-05-01' может работать медленно?",
    "o": [
     "Функция над столбцом мешает использовать обычный индекс по created_at",
     "Тип date не поддерживается",
     "Строковые даты запрещены",
     "Такой запрос всегда использует GIN"
    ],
    "a": 0,
    "e": "Индекс построен по значениям created_at, а не date(created_at). Перепишите условие диапазоном или создайте индекс по выражению."
   },
   {
    "q": "Что правильно сделать, если уже применённая миграция содержит ошибку?",
    "o": [
     "Отредактировать старый файл миграции",
     "Удалить запись из schema_migrations вручную",
     "Создать новую миграцию, исправляющую проблему",
     "Изменить схему руками в psql на всех серверах"
    ],
    "a": 2,
    "e": "Применённые миграции не редактируют: на других серверах они уже выполнены. Исправление оформляют новой миграцией."
   },
   {
    "q": "Какое утверждение о резервном копировании верно?",
    "o": [
     "Реплика полностью заменяет бэкап",
     "pg_dump сохраняет роли и пароли всех пользователей",
     "Формат -Fc нельзя восстановить выборочно",
     "Бэкап нужно регулярно проверять пробным восстановлением"
    ],
    "a": 3,
    "e": "Непроверенный бэкап может оказаться нерабочим. Реплика копирует и ошибки, роли сохраняет pg_dumpall --globals-only, а -Fc как раз позволяет выборочное восстановление."
   }
  ]
 }
]);
