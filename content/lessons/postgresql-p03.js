addLessons("postgresql", [
 {
  "id": "pg-4-2",
  "body": "## Зачем разбирать индексы глубже\nВы уже знаете, что индекс — отдельная структура, которая помогает найти строки без чтения всей таблицы. Теперь выясним, **как** она устроена. Тогда станет понятно, почему один индекс ускоряет запрос в сто раз, а другой база не использует вовсе, и почему нельзя просто проиндексировать всё.\n\nПодопытная таблица — 200 000 заказов. Функция `generate_series(1, 200000)` выдаёт числа от 1 до 200000 отдельными строками; это удобный способ создать тестовые данные:\n```sql\nCREATE TABLE orders (\n    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    customer_id INTEGER NOT NULL,\n    status      TEXT NOT NULL,\n    total       INTEGER NOT NULL,\n    email       TEXT NOT NULL,\n    created_at  TIMESTAMP NOT NULL\n);\nINSERT INTO orders (customer_id, status, total, email, created_at)\nSELECT n % 10000,\n       CASE WHEN n % 100 = 0 THEN 'new' ELSE 'done' END,\n       n % 5000,\n       'User' || n || '@Mail.kz',\n       TIMESTAMP '2025-01-01' + n * INTERVAL '1 minute'\nFROM generate_series(1, 200000) AS n;\nVACUUM ANALYZE orders;     -- привести таблицу в порядок и собрать статистику\n```\n\n## Как хранится таблица\nДанные лежат в файле, разбитом на **страницы** по 8 КБ. Строки не отсортированы: новая попадает туда, где есть место. Поэтому таблицу называют кучей (heap). У каждой строки есть адрес: номер страницы и номер места на ней. Его можно увидеть в служебном столбце `ctid`:\n```sql\nSELECT ctid, id FROM orders ORDER BY id LIMIT 2;    -- (0,1) | 1   и   (0,2) | 2\n```\nЛюбой индекс — это способ быстро получить нужные `ctid`. Без него остаётся прочитать все страницы подряд: это и есть Seq Scan.\n\n## Как работает B-tree\n**B-tree** — сбалансированное дерево, оно создаётся по умолчанию. Представьте картотеку: на корневой странице написано «до 3000 — налево, до 6000 — в середину, дальше — направо», на следующей — указатели точнее, а внизу лежат **листья** — отсортированные пары «значение → адрес строки».\n\n```text\n                 [ 3000 | 6000 ]                 корень\n               /        |        \\\n        [1..2999]  [3000..5999]  [6000..9999]    листья, отсортированы\n           <-->        <-->         <-->         и связаны между собой\n```\nИз этого устройства следуют все свойства:\n- **поиск короткий**: на странице помещаются сотни значений, поэтому даже для миллиардов строк хватает 4–5 уровней;\n- **диапазоны работают**: нашли начало — дальше идём по соседним листьям;\n- **сортировка бесплатна**: листья уже упорядочены, `ORDER BY` с `LIMIT` читает только край;\n- **поиск по началу строки** возможен, а по середине (`LIKE '%mail%'`) — нет: неясно, куда спускаться.\n\nB-tree обслуживает `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `IN`, `IS NULL` и `ORDER BY`.\n```sql\nEXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 42;\n--  Seq Scan on orders  (cost=0.00..4370.00 rows=20 width=42) (actual time=0.007..6.860 rows=20 loops=1)\n--    Filter: (customer_id = 42)\n--    Rows Removed by Filter: 199980\n--  Execution Time: 6.877 ms\n\nCREATE INDEX orders_customer_idx ON orders (customer_id);\nEXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 42;\n--  Bitmap Heap Scan on orders  (cost=4.45..78.49 rows=20 width=42) (actual time=0.103..0.127 rows=20 loops=1)\n--    ->  Bitmap Index Scan on orders_customer_idx\n--  Execution Time: 0.142 ms\n```\nВывод сокращён, а время на вашем компьютере будет другим. Важен порядок: было 7 мс, стало 0,1 мс.\n\n> Ограничения `PRIMARY KEY` и `UNIQUE` сами создают B-tree. А вот **внешний ключ индекса не создаёт** — столбец `customer_id` нужно индексировать вручную.\n\n### LIKE и язык сортировки\nДля `LIKE 'abc%'` обычный B-tree подходит только в базе с правилом сортировки `C`. В базе с русской или английской локалью нужен особый класс операторов: `CREATE INDEX ... ON orders (email text_pattern_ops);`.\n\n## Цена индекса\nИндекс — не бесплатное ускорение:\n- каждый `INSERT` добавляет запись во **все** индексы таблицы; пять индексов — пять дополнительных записей;\n- индексы занимают диск и память;\n- планировщик тратит время на выбор между ними.\n\nРазмер и пользу видно в системных представлениях:\n```sql\nSELECT pg_size_pretty(pg_relation_size('orders')) AS tbl,\n       pg_size_pretty(pg_relation_size('orders_customer_idx')) AS idx;\n--   tbl  |   idx\n-- -------+---------\n--  15 MB | 1528 kB\n\nSELECT indexrelname, idx_scan FROM pg_stat_user_indexes WHERE relname = 'orders' ORDER BY indexrelname;\n```\n`idx_scan` — сколько раз индекс использовали. Если за месяц ноль и это не ограничение уникальности, индекс — кандидат на удаление. Проверьте и реплики: у них своя статистика.\n\nИндекс бесполезен и тогда, когда условию подходит большая часть строк: прочитать 99% таблицы подряд быстрее, чем прыгать по адресам.\n\n## Составные индексы\nИндекс по нескольким столбцам отсортирован сначала по первому, а при равенстве — по следующему. Как телефонный справочник: фамилия, потом имя. Правило левого префикса вы видели раньше. Теперь — как **выбрать порядок**:\n- сначала столбцы, которые сравнивают на **равенство**;\n- затем один столбец для **диапазона** или **сортировки**.\n\n```sql\nCREATE INDEX orders_customer_date_idx ON orders (customer_id, created_at DESC);\n\nEXPLAIN SELECT id FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 5;\n--  Limit  (cost=0.42..21.48 rows=5 width=12)\n--    ->  Index Scan using orders_customer_date_idx on orders  (cost=0.42..84.65 rows=20 width=12)\n--          Index Cond: (customer_id = 42)\n```\nВ плане нет узла `Sort`: внутри клиента строки уже лежат по дате. База берёт первые пять и останавливается. Индекс `(created_at, customer_id)` так не сработал бы: заказы одного клиента разбросаны по всем датам.\n\nИндекс `(customer_id)` после этого **лишний**: его работу выполняет начало составного. А вот индекс `(created_at)` лишним не будет.\n\n### Покрывающий индекс: INCLUDE\nЕсли все столбцы запроса есть в индексе, таблицу можно не читать. Дополнительные столбцы, по которым не ищут, добавляют в `INCLUDE`:\n```sql\nCREATE INDEX orders_customer_total_idx ON orders (customer_id) INCLUDE (total);\nEXPLAIN SELECT total FROM orders WHERE customer_id = 42;\n--  Index Only Scan using orders_customer_total_idx on orders  (cost=0.42..4.77 rows=20 width=4)\n```\nДля `Index Only Scan` база должна знать, что строки на странице видны всем. Эту отметку ставит `VACUUM`, поэтому на свежеизменённой таблице выигрыш меньше.\n\n## Частичные индексы\nЕсли нужна малая часть строк, её и индексируют — добавляют `WHERE` к индексу:\n```sql\nCREATE INDEX orders_new_idx ON orders (created_at) WHERE status = 'new';\nSELECT pg_size_pretty(pg_relation_size('orders_new_idx'));     -- 64 kB\n\nEXPLAIN SELECT id FROM orders WHERE status = 'new' ORDER BY created_at LIMIT 10;\n--  Limit\n--    ->  Index Scan using orders_new_idx on orders\n```\nИндекс в 64 КБ вместо четырёх мегабайт, и он не меняется при вставке остальных заказов. Условие запроса должно **следовать** из условия индекса: для `status = 'done'` этот индекс не подойдёт.\n\nВторое применение — уникальность не для всех строк. «Активная подписка у пользователя одна, а завершённых сколько угодно»:\n```sql\nCREATE TABLE subs (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, active BOOLEAN NOT NULL);\nCREATE UNIQUE INDEX subs_one_active ON subs (user_id) WHERE active;\nINSERT INTO subs VALUES (1, 7, false), (2, 7, false), (3, 7, true);    -- можно\nINSERT INTO subs VALUES (4, 7, true);\n-- ERROR:  duplicate key value violates unique constraint \"subs_one_active\"\n```\n\n## Индексы по выражению\nИндекс хранит значения столбца, поэтому условие с функцией над столбцом его не использует. Решение — индексировать **само выражение**:\n```sql\nCREATE INDEX orders_email_lower_idx ON orders (lower(email));\nANALYZE orders;      -- собрать статистику и по новому выражению\nEXPLAIN SELECT id FROM orders WHERE lower(email) = 'user5@mail.kz';\n--  Index Scan using orders_email_lower_idx on orders\n--    Index Cond: (lower(email) = 'user5@mail.kz'::text)\n```\nВыражение в запросе должно совпадать с индексным: `upper(email)` уже не подойдёт. Функция обязана быть **неизменяемой** (`IMMUTABLE`): при одинаковых аргументах давать всегда один ответ. Поэтому индекс по `now()` создать нельзя. Уникальный вариант `CREATE UNIQUE INDEX ... (lower(email))` не даст зарегистрировать `Anna@mail.kz` и `anna@mail.kz` как двух людей.\n\n## GIN, GiST, BRIN\nМетод указывают после таблицы: `CREATE INDEX имя ON таблица USING метод (столбец)`.\n\n### GIN — много значений в одной ячейке\nПеревёрнутый индекс: для каждого элемента хранит список строк. Нужен для массивов, `JSONB`, полнотекстового поиска и триграмм. Ищет быстро, вставляет медленнее: одна строка даёт много записей.\n```sql\nCREATE TABLE posts (id INTEGER PRIMARY KEY, tags TEXT[] NOT NULL);\nCREATE INDEX posts_tags_idx ON posts USING GIN (tags);     -- для WHERE tags @> ARRAY['sql']\n```\n\n### GiST — диапазоны, пересечения, расстояния\nGiST хранит дерево **областей**: каждая страница описывает «коробку», в которую входят все её элементы. Так отвечают на вопросы «пересекается ли?» и «что ближе?».\n\nНам понадобятся **диапазонные типы**: `int4range` (целые), `daterange` (даты), `tstzrange` (моменты времени). Квадратная скобка включает границу, круглая — нет. `@>` значит «содержит», `&&` — «пересекается»:\n```sql\nSELECT int4range(10, 20) @> 20;                      -- f    по умолчанию правая граница не входит: [10,20)\nSELECT int4range(10, 20) && int4range(20, 30);       -- f    касаются, но не пересекаются\nSELECT int4range(10, 20) && int4range(19, 30);       -- t\n```\nНа GiST держится **ограничение-исключение** `EXCLUDE`: оно запрещает две строки, для которых все указанные операторы истинны. Это лучшая защита от двойной брони. Расширение `btree_gist` добавляет в GiST обычное равенство:\n```sql\nCREATE EXTENSION btree_gist;\nCREATE TABLE bookings (\n    room_id INTEGER NOT NULL,\n    during  DATERANGE NOT NULL,\n    EXCLUDE USING GIST (room_id WITH =, during WITH &&)\n);\nINSERT INTO bookings VALUES (1, daterange('2025-05-01', '2025-05-05'));\nINSERT INTO bookings VALUES (1, daterange('2025-05-05', '2025-05-07'));    -- можно: 5-е число уже свободно\nINSERT INTO bookings VALUES (1, daterange('2025-05-04', '2025-05-06'));\n-- ERROR:  conflicting key value violates exclusion constraint \"bookings_room_id_during_excl\"\n```\nЕщё GiST умеет искать ближайшее: `ORDER BY place <-> point '(76.9, 43.2)' LIMIT 5`, где `<->` — расстояние между точками.\n\n### BRIN — крошечный индекс для огромных таблиц\n**BRIN** делит таблицу на блоки по 128 страниц и для каждого запоминает только **минимум и максимум**. При поиске он отбрасывает блоки, где нужного быть не может, а остальные читает целиком.\n```sql\nCREATE INDEX orders_created_brin ON orders USING BRIN (created_at);\nCREATE INDEX orders_created_btree ON orders (created_at);\nSELECT pg_size_pretty(pg_relation_size('orders_created_brin')) AS brin,\n       pg_size_pretty(pg_relation_size('orders_created_btree')) AS btree;\n--  brin  |  btree\n-- -------+---------\n--  24 kB | 4408 kB\n```\nУсловие одно, но строгое: порядок значений должен совпадать с порядком строк на диске. Для журнала, который только дополняют по времени, это идеально. Для `customer_id` каждый блок содержал бы клиентов «от 0 до 9999», и отбросить было бы нечего.\n\n### Как выбрать\n- равенство, сравнение, сортировка — **B-tree**; это девять случаев из десяти;\n- массивы, `JSONB`, поиск по тексту — **GIN**;\n- диапазоны, пересечения, ближайшие точки — **GiST**;\n- огромная таблица, данные идут по порядку — **BRIN**;\n- только `=` по очень длинным значениям — можно **Hash**.\n\n## `CREATE INDEX CONCURRENTLY`\nОбычный `CREATE INDEX` не мешает читать таблицу, но **запрещает запись** до конца построения. На большой рабочей таблице сайт остановится на минуты. Вариант `CONCURRENTLY` строит индекс, не мешая вставкам и изменениям:\n```sql\nCREATE INDEX CONCURRENTLY orders_status_idx ON orders (status, created_at);\n```\nЗа это платят:\n- построение дольше: таблица читается дважды и ждёт завершения старых транзакций;\n- команду нельзя выполнять внутри `BEGIN ... COMMIT`;\n- при ошибке остаётся **недействительный** (INVALID) индекс: запросам он не помогает, а запись замедляет. Его удаляют и строят заново.\n\n```sql\nSELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;    -- найти недействительные\nDROP INDEX CONCURRENTLY IF EXISTS orders_status_idx;\nREINDEX INDEX CONCURRENTLY orders_customer_idx;                    -- перестроить раздутый индекс\n```\nИнструменты миграций обычно оборачивают всё в транзакцию, поэтому для таких команд её отключают.\n\n## Итоги\n- Индекс возвращает адреса строк; B-tree хранит значения отсортированными, поэтому умеет и диапазоны, и `ORDER BY`.\n- В составном индексе: сначала равенства, потом диапазон или сортировка.\n- Частичный индекс меньше и дешевле; уникальный частичный выражает правила вида «только один активный».\n- Для `lower(email)` нужен индекс по этому же выражению.\n- GIN — элементы, GiST — области и `EXCLUDE`, BRIN — огромные упорядоченные таблицы.\n- На рабочей базе индексы создают через `CONCURRENTLY` и проверяют, что они действительны.\n- Каждый индекс замедляет запись: неиспользуемые удаляют.",
  "tasks": [
   {
    "q": "Оцените высоту дерева B-tree. Упрощённая модель: на одной странице помещается f ссылок. Дерево из одного уровня находит до f значений, из двух — до f * f, из трёх — до f * f * f и так далее. Найдите наименьшее число уровней, которого хватит для n строк.\n\nВходные данные:\nДве строки: целое число n (от 1 до 10 в 12-й степени) — количество строк; целое число f (от 2 до 1000) — ссылок на странице.\n\nВыходные данные:\nОдно целое число — количество уровней.",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nf = int(input())\nlevels = 1\ncapacity = f\nwhile capacity < n:\n    capacity *= f\n    levels += 1\nprint(levels)",
    "method": "Каждый новый уровень умножает вместимость на f, поэтому высота растёт очень медленно. При 300 ссылках четырёх уровней хватает на восемь миллиардов строк: вот почему поиск по индексу быстрый даже в огромной таблице.",
    "tests": [
     {
      "input": "1000000\n300",
      "expected": "3"
     },
     {
      "input": "300\n300",
      "expected": "1"
     },
     {
      "input": "9\n2",
      "expected": "4"
     }
    ]
   },
   {
    "q": "Страница клиента показывает пять его последних заказов запросом: SELECT id, total FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 5. Создайте составной индекс, при котором базе не придётся сортировать.\n\nЧто нужно написать:\nОдну команду CREATE INDEX: имя orders_customer_date_idx, таблица orders, столбцы в правильном порядке. Для даты можно указать направление сортировки, а можно не указывать. Другие столбцы не добавляйте.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE INDEX orders_customer_date_idx ON orders (customer_id, created_at DESC);",
    "method": "Первым идёт столбец с равенством, вторым — столбец сортировки. Внутри одного клиента записи индекса уже упорядочены по дате. B-tree читается в обе стороны, поэтому индекс без DESC тоже подойдёт. При обратном порядке столбцов заказы одного клиента оказались бы разбросаны по всему индексу.",
    "tests": [
     {
      "check": "has(/^\\s*create\\s+index\\s+(concurrently\\s+)?(if\\s+not\\s+exists\\s+)?orders_customer_date_idx\\s+on\\s+(public\\.)?orders\\s*(using\\s+btree\\s*)?\\(/i)",
      "label": "Создаётся индекс orders_customer_date_idx на таблице orders"
     },
     {
      "check": "has(/\\(\\s*customer_id\\s*(asc\\s*)?,/i)",
      "label": "Первым стоит столбец customer_id"
     },
     {
      "check": "has(/,\\s*created_at\\s*((asc|desc)\\s*)?(nulls\\s+(first|last)\\s*)?\\)\\s*;?\\s*$/i)",
      "label": "Вторым и последним стоит created_at"
     }
    ]
   },
   {
    "q": "Перед созданием уникального индекса по выражению lower(email) нужно найти адреса, которые отличаются только регистром букв: из-за них команда закончится ошибкой.\n\nТаблицы:\nusers — пользователи: id (целое число), email (текст, латинские буквы).\n\nВыходные данные:\nСтолбцы: адрес маленькими буквами, количество пользователей с ним. Только адреса, которые встречаются больше одного раза. Порядок: по количеству по убыванию, затем по адресу. В каждом примере есть хотя бы один повтор.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT lower(email) AS mail, COUNT(*) AS cnt\nFROM users\nGROUP BY lower(email)\nHAVING COUNT(*) > 1\nORDER BY cnt DESC, mail;",
    "method": "Группируем по тому же выражению, по которому будет построен индекс. HAVING отбирает группы уже после подсчёта. Сначала исправляют найденные повторы и только потом создают уникальный индекс.",
    "tests": [
     {
      "setup": "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT);\nINSERT INTO users VALUES (1, 'Anna@mail.kz'), (2, 'anna@mail.kz'), (3, 'boris@mail.kz'), (4, 'ANNA@MAIL.KZ');",
      "expected": "anna@mail.kz|3"
     },
     {
      "setup": "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT);\nINSERT INTO users VALUES (1, 'z@a.kz'), (2, 'Z@a.kz'), (3, 'b@a.kz'), (4, 'B@A.kz'), (5, 'c@a.kz');",
      "expected": "b@a.kz|2\nz@a.kz|2"
     },
     {
      "setup": "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT);\nINSERT INTO users VALUES (1, 'x@x.kz'), (2, 'x@x.kz'), (3, 'Y@x.kz'), (4, 'y@X.kz'), (5, 'X@x.kz');",
      "expected": "x@x.kz|3\ny@x.kz|2"
     }
    ]
   },
   {
    "q": "Служба доставки постоянно запрашивает только неотправленные посылки, а их меньше одного процента. Создайте маленький индекс только для них.\n\nЧто нужно написать:\nОдну команду CREATE INDEX: имя parcels_waiting_idx, таблица parcels, столбец created_at, только строки, в которых столбец status равен waiting.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE INDEX parcels_waiting_idx ON parcels (created_at) WHERE status = 'waiting';",
    "method": "Условие WHERE после списка столбцов делает индекс частичным. Отправленные посылки в него не попадают, поэтому он маленький и почти не замедляет запись. Запрос использует его, если тоже содержит условие status = 'waiting'.",
    "tests": [
     {
      "check": "has(/^\\s*create\\s+index\\s+(concurrently\\s+)?(if\\s+not\\s+exists\\s+)?parcels_waiting_idx\\s+on\\s+(public\\.)?parcels\\b/i)",
      "label": "Создаётся индекс parcels_waiting_idx на таблице parcels"
     },
     {
      "check": "has(/parcels\\s*(using\\s+btree\\s*)?\\(\\s*created_at\\s*((asc|desc)\\s*)?\\)/i)",
      "label": "Индексируется столбец created_at"
     },
     {
      "check": "has(/\\)\\s*where\\s*\\(?\\s*status\\s*=\\s*'waiting'(::text)?\\s*\\)?\\s*;?\\s*$/i)&&has(/'waiting'/)",
      "label": "Условие: только status = 'waiting'"
     }
    ]
   },
   {
    "q": "У пользователя может быть много адресов, но основной — только один. Обеспечьте это уникальным частичным индексом. Затем попробуйте вставить адреса из таблицы incoming: лишние основные адреса должны молча пропускаться.\n\nТаблицы:\naddresses — адреса: id (целое число, первичный ключ), user_id (целое число), city (текст), is_main (целое число: 1 — основной, 0 — нет). В таблице уже есть строки, правило они не нарушают.\nincoming — новые адреса с такими же столбцами. Повторов id нет, основных адресов одного пользователя внутри incoming не больше одного.\n\nВыходные данные:\nПоследний запрос выводит все строки addresses после вставки: id, user_id, city, is_main. Порядок: по id.",
    "lang": "sql",
    "starter": "",
    "solution": "CREATE UNIQUE INDEX one_main_address ON addresses (user_id) WHERE is_main = 1;\nINSERT INTO addresses (id, user_id, city, is_main)\nSELECT id, user_id, city, is_main FROM incoming WHERE true\nON CONFLICT DO NOTHING;\nSELECT id, user_id, city, is_main FROM addresses ORDER BY id;",
    "method": "Индекс следит только за строками с is_main = 1, поэтому неосновных адресов может быть сколько угодно. ON CONFLICT DO NOTHING без списка столбцов пропускает строку при нарушении любой уникальности. Условие WHERE true нужно только SQLite, чтобы отличить ON CONFLICT от части запроса SELECT; в PostgreSQL оно не мешает.",
    "tests": [
     {
      "setup": "CREATE TABLE addresses (id INTEGER PRIMARY KEY, user_id INTEGER, city TEXT, is_main INTEGER);\nCREATE TABLE incoming (id INTEGER, user_id INTEGER, city TEXT, is_main INTEGER);\nINSERT INTO addresses VALUES (1, 10, 'Алматы', 1), (2, 10, 'Астана', 0);\nINSERT INTO incoming VALUES (3, 10, 'Семей', 1), (4, 10, 'Актау', 0), (5, 11, 'Шымкент', 1);",
      "expected": "1|10|Алматы|1\n2|10|Астана|0\n4|10|Актау|0\n5|11|Шымкент|1"
     },
     {
      "setup": "CREATE TABLE addresses (id INTEGER PRIMARY KEY, user_id INTEGER, city TEXT, is_main INTEGER);\nCREATE TABLE incoming (id INTEGER, user_id INTEGER, city TEXT, is_main INTEGER);\nINSERT INTO addresses VALUES (1, 5, 'Тараз', 0);\nINSERT INTO incoming VALUES (2, 5, 'Тараз', 0), (3, 5, 'Павлодар', 1);",
      "expected": "1|5|Тараз|0\n2|5|Тараз|0\n3|5|Павлодар|1"
     },
     {
      "setup": "CREATE TABLE addresses (id INTEGER PRIMARY KEY, user_id INTEGER, city TEXT, is_main INTEGER);\nCREATE TABLE incoming (id INTEGER, user_id INTEGER, city TEXT, is_main INTEGER);\nINSERT INTO addresses VALUES (1, 1, 'Атырау', 1), (2, 2, 'Актобе', 1);\nINSERT INTO incoming VALUES (3, 1, 'Уральск', 1), (4, 2, 'Костанай', 1);",
      "expected": "1|1|Атырау|1\n2|2|Актобе|1"
     }
    ]
   },
   {
    "q": "Сделайте поиск диапазона по листьям B-tree. Листья — это отсортированные по значению пары «значение, номер строки». Двоичным поиском найдите первую пару со значением не меньше low, а затем идите вправо, пока значение не больше high.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 1000). Далее n строк — пары «значение номер_строки» через пробел (целые числа), уже отсортированные по значению, а при равных значениях — по номеру. Последняя строка — два целых числа low и high через пробел (low не больше high).\n\nВыходные данные:\nПервая строка — номера найденных строк через пробел в порядке индекса или слово «нет». Вторая строка — сколько пар индекса пришлось посмотреть при движении вправо, считая и ту пару, на которой остановились из-за слишком большого значения.",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nleaves = []\nfor _ in range(n):\n    value, row = map(int, input().split())\n    leaves.append((value, row))\nlow, high = map(int, input().split())\n\nleft, right = 0, n\nwhile left < right:\n    middle = (left + right) // 2\n    if leaves[middle][0] < low:\n        left = middle + 1\n    else:\n        right = middle\n\nfound = []\nseen = 0\nposition = left\nwhile position < n:\n    seen += 1\n    value, row = leaves[position]\n    if value > high:\n        break\n    found.append(row)\n    position += 1\n\nprint(*found if found else [\"нет\"])\nprint(seen)",
    "method": "Двоичный поиск заменяет спуск по дереву: он находит начало диапазона. Дальше данные лежат подряд, поэтому лишней просматривается не больше одной пары. Работа зависит от размера ответа, а не от размера таблицы.",
    "tests": [
     {
      "input": "6\n10 3\n20 1\n20 5\n30 2\n40 4\n50 6\n20 30",
      "expected": "1 5 2\n4"
     },
     {
      "input": "3\n1 1\n2 2\n3 3\n2 9",
      "expected": "2 3\n2"
     },
     {
      "input": "3\n5 1\n15 2\n25 3\n6 14",
      "expected": "нет\n1"
     }
    ]
   },
   {
    "q": "Смоделируйте BRIN. Таблица делится на блоки по k значений (последний блок может быть короче), для каждого блока известны минимум и максимум. При поиске значений от low до high включительно читаются только блоки, которые могут их содержать: максимум блока не меньше low и минимум не больше high.\n\nВходные данные:\nПервая строка — целое число k (от 1 до 100). Вторая строка — от 1 до 1000 целых чисел через пробел: значения в порядке хранения на диске. Третья строка — два целых числа low и high через пробел.\n\nВыходные данные:\nОдна строка: «Блоков прочитано: X из Y, найдено строк: Z».",
    "lang": "python",
    "starter": "",
    "solution": "k = int(input())\nvalues = list(map(int, input().split()))\nlow, high = map(int, input().split())\n\nblocks = [values[i:i + k] for i in range(0, len(values), k)]\nread = 0\nfound = 0\nfor block in blocks:\n    if max(block) >= low and min(block) <= high:\n        read += 1\n        for value in block:\n            if low <= value <= high:\n                found += 1\nprint(f\"Блоков прочитано: {read} из {len(blocks)}, найдено строк: {found}\")",
    "method": "Для отбора блоков нужны только два числа, поэтому настоящий BRIN такой маленький. Сравните первый и второй примеры: значения одни и те же, но во втором они перемешаны, и индекс не отбросил ничего.",
    "tests": [
     {
      "input": "3\n1 2 3 4 5 6 7 8 9\n5 6",
      "expected": "Блоков прочитано: 1 из 3, найдено строк: 2"
     },
     {
      "input": "3\n1 9 5 2 8 6 3 7 4\n5 6",
      "expected": "Блоков прочитано: 3 из 3, найдено строк: 2"
     },
     {
      "input": "4\n10 20 30 40 50 60\n35 38",
      "expected": "Блоков прочитано: 1 из 2, найдено строк: 0"
     }
    ]
   },
   {
    "q": "Найдите лишние индексы. Обычный индекс B-tree лишний, если его столбцы — это начало списка столбцов другого индекса, более длинного. Например, (a) лишний при наличии (a, b), а (b) — нет.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк вида «имя: столбец,столбец,...». Имена разные, пробелов внутри списка столбцов нет, одинаковых списков нет.\n\nВыходные данные:\nИмена лишних индексов в порядке ввода, каждое на своей строке. Если лишних нет — слово «нет».",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nindexes = []\nfor _ in range(n):\n    name, columns = input().split(\": \")\n    indexes.append((name, columns.split(\",\")))\n\nextra = []\nfor name, columns in indexes:\n    for other_name, other in indexes:\n        if len(other) > len(columns) and other[:len(columns)] == columns:\n            extra.append(name)\n            break\n\nif extra:\n    for name in extra:\n        print(name)\nelse:\n    print(\"нет\")",
    "method": "Срез other[:len(columns)] — это начало более длинного списка. Сравниваем списки столбцов, а не строки: иначе индекс по «user» показался бы началом индекса по «user_id». В настоящей базе не удаляйте так уникальные и частичные индексы: они несут дополнительный смысл.",
    "tests": [
     {
      "input": "4\ni1: customer_id\ni2: customer_id,created_at\ni3: created_at\ni4: status,created_at",
      "expected": "i1"
     },
     {
      "input": "3\na: user\nb: user_id,city\nc: city,user_id",
      "expected": "нет"
     },
     {
      "input": "3\nx: a,b\ny: a\nz: a,b,c",
      "expected": "x\ny"
     }
    ]
   },
   {
    "q": "Коллега строил индекс на рабочей базе, но команда прервалась и остался недействительный индекс. Удалите его и постройте заново, не останавливая запись в таблицу.\n\nЧто нужно написать:\nДве команды по порядку, каждая с точкой с запятой: удалить индекс orders_status_idx и создать индекс orders_status_idx на таблице orders по столбцу status. Обе команды должны работать без блокировки записи. BEGIN и COMMIT не нужны.",
    "lang": "text",
    "starter": "",
    "solution": "DROP INDEX CONCURRENTLY IF EXISTS orders_status_idx;\nCREATE INDEX CONCURRENTLY orders_status_idx ON orders (status);",
    "method": "Недействительный индекс не помогает читать, но замедляет запись, поэтому сначала его убирают. Слово CONCURRENTLY есть у обеих команд. Внутри транзакции такие команды выполнять нельзя.",
    "tests": [
     {
      "check": "has(/^\\s*drop\\s+index\\s+concurrently\\s+(if\\s+exists\\s+)?(public\\.)?orders_status_idx\\s*;/i)",
      "label": "Сначала удаление с CONCURRENTLY"
     },
     {
      "check": "has(/;\\s*create\\s+index\\s+concurrently\\s+(if\\s+not\\s+exists\\s+)?orders_status_idx\\s+on\\s+(public\\.)?orders\\s*(using\\s+btree\\s*)?\\(\\s*status\\s*\\)\\s*;?\\s*$/i)",
      "label": "Затем создание с CONCURRENTLY"
     },
     {
      "check": "has(/orders_status_idx/i)&&!has(/\\b(begin|commit|start\\s+transaction)\\b/i)",
      "label": "Транзакции нет"
     }
    ]
   },
   {
    "q": "Запретите пересечение занятий в одной аудитории на уровне базы. Столбцы таблицы уже описаны, осталось добавить ограничение-исключение. Расширение btree_gist установлено.\n\nЧто нужно написать:\nКоманду CREATE TABLE lessons с тремя частями: room_id INTEGER NOT NULL, during TSRANGE NOT NULL и ограничение EXCLUDE методом GiST: нельзя, чтобы у двух строк совпадала аудитория и пересекалось время.",
    "lang": "text",
    "starter": "CREATE TABLE lessons (\n    room_id INTEGER NOT NULL,\n    during  TSRANGE NOT NULL\n    -- добавьте ограничение\n);",
    "solution": "CREATE TABLE lessons (\n    room_id INTEGER NOT NULL,\n    during  TSRANGE NOT NULL,\n    EXCLUDE USING GIST (room_id WITH =, during WITH &&)\n);",
    "method": "EXCLUDE запрещает пару строк, для которой истинны сразу все операторы: аудитория равна и диапазоны пересекаются. Проверка в программе (сначала SELECT, потом INSERT) ненадёжна: два запроса могут проверить одновременно. Ограничение базы сработает всегда.",
    "tests": [
     {
      "check": "has(/create\\s+table\\s+(if\\s+not\\s+exists\\s+)?(public\\.)?lessons\\s*\\([\\s\\S]*room_id\\s+(integer|int|int4)\\s+not\\s+null\\s*,\\s*during\\s+tsrange\\s+not\\s+null\\s*,/i)",
      "label": "Есть таблица lessons со столбцами room_id и during, после них стоит запятая"
     },
     {
      "check": "has(/exclude\\s+using\\s+gist\\s*\\(/i)",
      "label": "Ограничение EXCLUDE методом GiST"
     },
     {
      "check": "has(/gist\\s*\\(\\s*(room_id\\s+with\\s*=\\s*,\\s*during\\s+with\\s*&&|during\\s+with\\s*&&\\s*,\\s*room_id\\s+with\\s*=)\\s*\\)/i)",
      "label": "Аудитория сравнивается на равенство, время — на пересечение"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему B-tree помогает и для диапазонов, и для ORDER BY?",
    "o": [
     "Он хранит копию всей таблицы в памяти",
     "Он запоминает результаты прошлых запросов",
     "Его листья отсортированы и связаны между собой",
     "Он хранит минимум и максимум каждого блока"
    ],
    "a": 2,
    "e": "Найдя начало диапазона, база идёт по соседним листьям уже в нужном порядке."
   },
   {
    "q": "Запрос: WHERE status = 'new' AND created_at > '2025-05-01'. Какой составной индекс лучше?",
    "o": [
     "(status, created_at)",
     "(created_at, status)",
     "(created_at DESC)",
     "(status) INCLUDE (id)"
    ],
    "a": 0,
    "e": "Сначала столбец с равенством, затем столбец с диапазоном."
   },
   {
    "q": "В таблице есть индекс (customer_id, created_at). Какой индекс теперь лишний?",
    "o": [
     "(created_at)",
     "(customer_id)",
     "(created_at, customer_id)",
     "(status, customer_id)"
    ],
    "a": 1,
    "e": "Начало составного индекса выполняет работу индекса по одному customer_id."
   },
   {
    "q": "Почему условие lower(email) = 'a@b.kz' не использует индекс по столбцу email?",
    "o": [
     "Функции в WHERE запрещены при наличии индексов",
     "Индекс не работает со строковыми столбцами",
     "В индексе лежат значения email, а не lower(email)",
     "Нужно сначала выполнить команду VACUUM"
    ],
    "a": 2,
    "e": "Нужен индекс по тому же выражению: CREATE INDEX ... (lower(email))."
   },
   {
    "q": "Создаёт ли внешний ключ индекс на своём столбце?",
    "o": [
     "Да, всегда создаётся B-tree",
     "Да, но только для типа INTEGER",
     "Нет, его нужно создать вручную",
     "Да, создаётся индекс GiST"
    ],
    "a": 2,
    "e": "Автоматически индекс создают только PRIMARY KEY и UNIQUE (а также EXCLUDE — свой)."
   },
   {
    "q": "Для какой таблицы лучше всего подойдёт BRIN?",
    "o": [
     "Небольшой справочник городов с названиями",
     "Таблица товаров с характеристиками в JSONB",
     "Журнал событий, который пополняется по времени",
     "Таблица пользователей с поиском по почте"
    ],
    "a": 2,
    "e": "BRIN хранит границы блоков, поэтому полезен, когда порядок на диске совпадает с порядком значений."
   },
   {
    "q": "Какой метод индекса нужен для ограничения EXCLUDE с пересечением диапазонов?",
    "o": [
     "BRIN",
     "GiST",
     "Hash",
     "GIN"
    ],
    "a": 1,
    "e": "GiST понимает оператор пересечения &&, а btree_gist добавляет к нему обычное равенство."
   },
   {
    "q": "Что даёт слово INCLUDE в команде CREATE INDEX ... (customer_id) INCLUDE (total)?",
    "o": [
     "Поиск станет возможен и по одному total",
     "Запрос сможет взять total из индекса, не читая таблицу",
     "Индекс будет включать только строки с total",
     "Столбец total станет уникальным вместе с customer_id"
    ],
    "a": 1,
    "e": "Столбцы INCLUDE хранятся в листьях и нужны для Index Only Scan, но искать по ним нельзя."
   },
   {
    "q": "Чем опасен обычный CREATE INDEX на большой рабочей таблице?",
    "o": [
     "Он удаляет старые индексы этой таблицы",
     "Он запрещает чтение таблицы до перезапуска",
     "Он меняет порядок строк в самой таблице",
     "Он не даёт изменять данные до конца построения"
    ],
    "a": 3,
    "e": "Чтение продолжается, но INSERT, UPDATE и DELETE ждут. Вариант CONCURRENTLY запись не блокирует."
   },
   {
    "q": "Что останется после прерванного CREATE INDEX CONCURRENTLY?",
    "o": [
     "Ничего, база всё отменит сама",
     "Недействительный индекс, который надо удалить",
     "Готовый индекс по части строк",
     "Заблокированная для записи таблица"
    ],
    "a": 1,
    "e": "Такой индекс помечен как INVALID: он не помогает запросам, но замедляет запись."
   }
  ]
 },
 {
  "id": "pg-4-3",
  "body": "## Что делает планировщик\nSQL описывает **что** нужно получить, но не **как**. Один и тот же запрос можно выполнить десятками способов: прочитать таблицу подряд или по индексу, соединить таблицы в разном порядке, отсортировать до или после. **Планировщик** перебирает варианты, оценивает стоимость каждого и берёт самый дешёвый.\n\nОн не знает точного времени: он считает по **статистике** — кратким сведениям о данных. Поэтому медленный запрос почти всегда объясняется одной из причин: нет подходящего пути (индекса), ошибочная оценка числа строк или нехватка памяти. В этом уроке научимся находить причину, а не гадать.\n\nПродолжаем работать с таблицей `orders` из прошлого урока: 200 000 заказов, индекс `orders_customer_idx` по `customer_id`. Добавим 10 000 клиентов:\n```sql\nCREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL);\nINSERT INTO customers\nSELECT n, 'Клиент ' || n, CASE WHEN n % 10 = 0 THEN 'Астана' ELSE 'Алматы' END\nFROM generate_series(0, 9999) AS n;\nANALYZE customers;\n```\n\n## Чтение плана\n`EXPLAIN` показывает план и оценки, `EXPLAIN ANALYZE` ещё и **выполняет** запрос. Напомним числа узла: `cost=первая_строка..все_строки`, `rows` — сколько строк ждали, `actual ... rows` — сколько вышло, `loops` — сколько раз узел запускали.\n\n```sql\nEXPLAIN SELECT o.id, c.name FROM customers c JOIN orders o ON o.customer_id = c.id WHERE c.id = 42;\n--  Nested Loop  (cost=4.74..87.00 rows=20 width=21)\n--    ->  Index Scan using customers_pkey on customers c  (cost=0.29..8.30 rows=1 width=21)\n--          Index Cond: (id = 42)\n--    ->  Bitmap Heap Scan on orders o  (cost=4.45..78.49 rows=20 width=8)\n--          Recheck Cond: (customer_id = 42)\n--          ->  Bitmap Index Scan on orders_customer_idx  (cost=0.00..4.45 rows=20 width=0)\n--                Index Cond: (customer_id = 42)\n```\nПлан — это дерево. Стрелка `->` и отступ показывают вложенность: дети отдают строки родителю. Читаем так:\n- самые глубокие узлы работают первыми: найден клиент 42, затем его заказы;\n- `cost` родителя уже **включает** стоимость детей; время `actual time` — тоже;\n- `actual time` и `rows` даны **на один запуск**; полное время узла равно времени, умноженному на `loops`.\n\nОтсюда приём: собственное время узла = его полное время минус полное время детей. Ищите узел, где собственное время самое большое, — остальное оптимизировать бессмысленно.\n\n> Быстрее всего проблему видно по расхождению: `rows=1` в оценке и `rows=50000` на деле означает, что план построен на неверном предположении.\n\n### Сколько прочитано: BUFFERS\n```sql\nEXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM orders WHERE total = 5;\n--  ... Buffers: shared hit=1870\n```\n`hit` — страницы, найденные в кэше базы, `read` — прочитанные через операционную систему, возможно, с диска. Время от запуска к запуску скачет, а число страниц стабильно. Поэтому сравнивайте варианты запроса **по страницам**: 1870 страниц — это 15 МБ ради сорока строк.\n\n### Проверка изменяющих запросов\n`EXPLAIN ANALYZE UPDATE ...` действительно изменит данные. Оборачивайте его в `BEGIN;` и `ROLLBACK;`.\n\n## Seq Scan и Index Scan\nСтоимость измеряют в условных единицах: чтение одной страницы подряд — `1`, обработка одной строки — `0.01`, проверка одного условия — `0.0025`. В таблице 1870 страниц и 200 000 строк, значит, Seq Scan с одним условием стоит `1870 + 200000 * 0.01 + 200000 * 0.0025 = 4370`. Ровно это число и показывает план:\n```sql\nEXPLAIN SELECT * FROM orders WHERE customer_id < 9000;\n--  Seq Scan on orders  (cost=0.00..4370.00 rows=180299 width=42)\n--    Filter: (customer_id < 9000)\n```\nИндекс по `customer_id` есть, но не используется, и это **правильно**: подходят 90% строк. Чтение страницы в случайном месте по умолчанию считается вчетверо дороже (`random_page_cost = 4`), и прыгать по адресам невыгодно.\n\nСпособы чтения по росту доли строк:\n- **Index Only Scan** — всё есть в индексе;\n- **Index Scan** — мало строк: взять адрес, прочитать строку, повторить;\n- **Bitmap Scan** — средняя доля: сначала собрать адреса, упорядочить по страницам, потом прочитать каждую страницу один раз;\n- **Seq Scan** — большая доля строк или маленькая таблица.\n\nЕсли Seq Scan кажется ошибкой, проверьте: не стоит ли столбец внутри функции (`lower(email)`), совпадают ли типы, свежа ли статистика. Для опыта (не для рабочей базы!) способ можно запретить: `SET enable_seqscan = off;` — и сравнить стоимость.\n\n> `Filter` — условие проверяли после чтения строки, `Index Cond` — по нему искали в индексе. Большое число в `Rows Removed by Filter` подсказывает, какого индекса не хватает.\n\n## Виды соединений\n**Nested Loop** (вложенный цикл): для каждой строки первой таблицы ищем пары во второй. Отлично, когда слева мало строк, а справа есть индекс. Ужасно, когда слева неожиданно оказалось сто тысяч.\n\n**Hash Join**: по меньшей таблице строят хеш-таблицу (словарь) в памяти, затем один раз проходят по большей. Хорош для больших объёмов без порядка, но работает только для равенства.\n```sql\nEXPLAIN SELECT o.id, c.name FROM customers c JOIN orders o ON o.customer_id = c.id;\n--  Hash Join  (cost=309.00..4704.22 rows=199243 width=21)\n--    Hash Cond: (o.customer_id = c.id)\n--    ->  Seq Scan on orders o  (cost=0.00..3870.00 rows=200000 width=8)\n--    ->  Hash  (cost=184.00..184.00 rows=10000 width=21)\n--          ->  Seq Scan on customers c  (cost=0.00..184.00 rows=10000 width=21)\n```\n\n**Merge Join**: обе стороны отсортированы по ключу, их проходят параллельно, как застёжку-молнию. Выгоден, когда порядок уже даёт индекс или он нужен для ответа.\n```sql\nEXPLAIN SELECT o.id, c.name FROM customers c JOIN orders o ON o.customer_id = c.id\nORDER BY c.id LIMIT 100;\n--  Limit  (cost=0.58..7.66 rows=100 width=25)\n--    ->  Merge Join\n--          ->  Index Scan using customers_pkey on customers c\n--          ->  Index Scan using orders_customer_idx on orders o\n```\nЗапрос почти тот же, а план другой: из-за `LIMIT 100` выгоден путь, который быстро отдаёт первые строки.\n\n## Статистика и `ANALYZE`\nКоманда `ANALYZE orders;` читает случайную выборку строк и записывает для каждого столбца: сколько разных значений (`n_distinct`), самые частые значения и их доли, границы остальных, связь порядка значений с порядком на диске (`correlation`). Смотреть удобно в `pg_stats`:\n```sql\nSELECT n_distinct, most_common_vals, most_common_freqs FROM pg_stats\nWHERE tablename = 'orders' AND attname = 'status';\n--  n_distinct | most_common_vals | most_common_freqs\n-- ------------+------------------+-------------------\n--           2 | {done,new}       | {0.9899,0.0101}\n```\nОценка для `status = 'new'`: 200000 × 0.0101 = 2020 строк, а на деле их 2000 — хорошая точность. Если значения нет среди частых, оставшуюся долю делят поровну между остальными значениями.\n\nСтатистику обновляет фоновый процесс autovacuum, когда изменилось около 10% строк. Запускайте `ANALYZE` сами после массовой загрузки, после создания индекса по выражению и после обновления версии сервера.\n\n### Связанные столбцы\nПланировщик считает условия **независимыми** и перемножает доли. Если город однозначно определяет область, получится ошибка. В таблице из 10 000 адресов 100 городов и 10 областей:\n```sql\nCREATE TABLE addr (city TEXT NOT NULL, region TEXT NOT NULL);\nINSERT INTO addr SELECT 'c' || (n % 100), 'r' || (n % 100 / 10) FROM generate_series(1, 10000) AS n;\nANALYZE addr;\nEXPLAIN ANALYZE SELECT * FROM addr WHERE city = 'c55' AND region = 'r5';\n--  Seq Scan on addr  (cost=0.00..195.00 rows=10 width=6) (actual time=0.007..0.430 rows=100 loops=1)\n\nCREATE STATISTICS addr_city_region (dependencies) ON city, region FROM addr;\nANALYZE addr;\nEXPLAIN ANALYZE SELECT * FROM addr WHERE city = 'c55' AND region = 'r5';\n--  Seq Scan on addr  (cost=0.00..195.00 rows=100 width=6) (actual time=0.010..0.433 rows=100 loops=1)\n```\nБыло `rows=10`, стало `rows=100`. В одной таблице это мелочь, но в запросе с пятью соединениями ошибки перемножаются, и вместо Hash Join выбирается вложенный цикл на полчаса.\n\n## `pg_stat_statements`\nЧтобы оптимизировать, нужно знать **что**. Расширение `pg_stat_statements` копит статистику по всем запросам. Его подключают в настройках сервера и создают в базе:\n```sql\n-- в postgresql.conf, затем перезапуск сервера:\n-- shared_preload_libraries = 'pg_stat_statements'\nCREATE EXTENSION pg_stat_statements;\n\nSELECT calls,\n       round(total_exec_time::numeric, 1) AS total_ms,\n       round(mean_exec_time::numeric, 2)  AS mean_ms,\n       query\nFROM pg_stat_statements\nORDER BY total_exec_time DESC\nLIMIT 5;\n```\nЗначения в тексте заменены на `$1`, `$2`, поэтому одинаковые по форме запросы складываются в одну строку. Сортируйте по **суммарному** времени: запрос на 3 секунды раз в сутки безобиднее запроса на 20 мс, который вызывают миллион раз. Сбросить счётчики — `SELECT pg_stat_statements_reset();`.\n\nДва помощника рядом:\n- `log_min_duration_statement = '500ms'` — писать в журнал запросы дольше полсекунды;\n- `auto_explain` — модуль, который записывает в журнал **планы** медленных запросов.\n\nА что происходит прямо сейчас, показывает `pg_stat_activity`:\n```sql\nSELECT pid, now() - query_start AS running, state, left(query, 60) AS query\nFROM pg_stat_activity\nWHERE state <> 'idle' ORDER BY running DESC;\n```\nЗависший запрос отменяет `SELECT pg_cancel_backend(pid);`.\n\n## Как исправлять\n### Условие, понятное индексу\nСтолбец должен стоять один, без функций и вычислений: вместо `total / 100 > 50` пишите `total >= 5100`, вместо `date(created_at) = ...` — диапазон.\n\n### Пагинация без OFFSET\n`OFFSET 100000` заставляет прочитать и выбросить сто тысяч строк. Вместо номера страницы запоминают последнюю показанную строку. Если сортируем по дате, а даты повторяются, нужен второй столбец. PostgreSQL умеет сравнивать **пары** целиком:\n```sql\nSELECT id, created_at FROM orders\nWHERE (created_at, id) < (TIMESTAMP '2025-05-01 00:00', 172800)\nORDER BY created_at DESC, id DESC\nLIMIT 20;\n```\nПара меньше, если меньше первый элемент, а при равенстве — второй. Сюда идеально подходит индекс `(created_at, id)`.\n\n### Общий порядок действий\n- найти запрос по суммарному времени;\n- получить `EXPLAIN (ANALYZE, BUFFERS)` на **похожих на рабочие** объёмах данных;\n- найти самый дорогой узел и сравнить оценку с фактом;\n- изменить что-то одно: индекс, условие, статистику, память;\n- измерить снова.\n\n## Настройки памяти\n- `shared_buffers` — общий кэш страниц базы. По умолчанию 128 МБ, это мало; начинают с **четверти** памяти сервера. Нужен перезапуск.\n- `work_mem` — память на **одну** сортировку или хеш-таблицу (хешу можно вдвое больше). По умолчанию 4 МБ. В запросе таких операций несколько, а запросов много, поэтому общий расход умножается.\n- `maintenance_work_mem` — память для `CREATE INDEX` и `VACUUM`, по умолчанию 64 МБ.\n- `effective_cache_size` — не выделяет память, а подсказывает планировщику, сколько данных держит в кэше система. Обычно 50–75% памяти.\n- `random_page_cost` — для SSD ставят около `1.1`: случайное чтение там почти не дороже последовательного.\n\nКогда памяти не хватило, сортировка уходит на диск. Это видно в плане:\n```sql\nSET work_mem = '64kB';\nEXPLAIN (ANALYZE, COSTS OFF) SELECT * FROM orders ORDER BY total, id;   -- Sort Method: external merge  Disk: ...\nSET work_mem = '64MB';\nEXPLAIN (ANALYZE, COSTS OFF) SELECT * FROM orders ORDER BY total, id;   -- Sort Method: quicksort  Memory: ...\nRESET work_mem;\n```\n`SET` действует только в текущем соединении. Так и делают: общий `work_mem` держат небольшим, а для тяжёлого отчёта поднимают отдельно. Для всего сервера настройку меняет `ALTER SYSTEM SET work_mem = '16MB';`, после неё нужна `SELECT pg_reload_conf();`.\n\n> Настройки дают проценты, а правильный индекс — сотни раз. Начинайте с запроса, а не с конфигурации.\n\n## Итоги\n- План — дерево; ищите узел с самым большим собственным временем и расхождение `rows`.\n- Seq Scan не ошибка, если нужна большая часть таблицы.\n- Nested Loop — мало строк и индекс, Hash Join — много строк и равенство, Merge Join — готовый порядок.\n- Оценки берутся из статистики: `ANALYZE` после загрузки, `CREATE STATISTICS` для связанных столбцов.\n- `pg_stat_statements` показывает, что оптимизировать; смотрят на суммарное время.\n- `work_mem` считается на операцию, а не на сервер.",
  "tasks": [
   {
    "q": "Посчитайте стоимость последовательного чтения так, как это делает планировщик: каждая страница стоит 1, каждая строка — 0.01, каждая проверка условия на одной строке — 0.0025. Все условия проверяются на всех строках.\n\nВходные данные:\nТри строки — целые числа: число страниц (от 1 до 1000000), число строк (от 0 до 100000000), число условий (от 0 до 10).\n\nВыходные данные:\nОдно число — стоимость с двумя знаками после точки.",
    "lang": "python",
    "starter": "",
    "solution": "pages = int(input())\nrows = int(input())\nconditions = int(input())\ncost = pages * 1 + rows * 0.01 + rows * conditions * 0.0025\nprint(f\"{cost:.2f}\")",
    "method": "Первый пример — таблица из урока: вы получите те же 4370.00, что и в строке Seq Scan. Стоимость не зависит от числа найденных строк: читать всё равно придётся всю таблицу.",
    "tests": [
     {
      "input": "1870\n200000\n1",
      "expected": "4370.00"
     },
     {
      "input": "1870\n200000\n0",
      "expected": "3870.00"
     },
     {
      "input": "1\n4\n3",
      "expected": "1.07"
     }
    ]
   },
   {
    "q": "Нужно узнать настоящий план и число прочитанных страниц для изменяющего запроса, но данные менять нельзя.\n\nЧто нужно написать:\nТри команды по порядку, каждая с точкой с запятой: начать транзакцию; выполнить EXPLAIN с параметрами ANALYZE и BUFFERS для запроса UPDATE orders SET status = 'done' WHERE id = 7; отменить транзакцию.",
    "lang": "text",
    "starter": "",
    "solution": "BEGIN;\nEXPLAIN (ANALYZE, BUFFERS) UPDATE orders SET status = 'done' WHERE id = 7;\nROLLBACK;",
    "method": "ANALYZE по-настоящему выполняет запрос, поэтому изменение нужно откатить. Параметры в скобках пишут через запятую в любом порядке.",
    "tests": [
     {
      "check": "has(/^\\s*(begin(\\s+(transaction|work))?|start\\s+transaction)\\s*;/i)",
      "label": "Транзакция открыта первой командой"
     },
     {
      "check": "has(/;\\s*explain\\s*\\(\\s*(analyze(\\s+(on|true))?\\s*,\\s*buffers(\\s+(on|true))?|buffers(\\s+(on|true))?\\s*,\\s*analyze(\\s+(on|true))?)\\s*\\)\\s*update\\s+(public\\.)?orders\\s+set\\s+status\\s*=\\s*'done'\\s+where\\s+id\\s*=\\s*7\\s*;/i)",
      "label": "EXPLAIN с ANALYZE и BUFFERS для нужного UPDATE"
     },
     {
      "check": "has(/;\\s*(rollback|abort)(\\s+(transaction|work))?\\s*;?\\s*$/i)&&!has(/\\bcommit\\b/i)",
      "label": "Последняя команда отменяет изменения"
     }
    ]
   },
   {
    "q": "Перед вами копия статистики запросов. Найдите три запроса, которые суммарно отняли у сервера больше всего времени, и посчитайте долю каждого.\n\nТаблицы:\nstats — статистика: query (текст запроса, без повторов), calls (целое число вызовов, больше 0), total_ms (целое число, суммарное время в миллисекундах, больше 0).\n\nВыходные данные:\nСтолбцы: query, total_ms, среднее время одного вызова (целая часть от total_ms / calls), доля от суммарного времени всех запросов таблицы в процентах (целая часть). Не больше трёх строк. Порядок: по total_ms по убыванию, затем по query.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT query,\n       total_ms,\n       total_ms / calls AS mean_ms,\n       total_ms * 100 / (SELECT SUM(total_ms) FROM stats) AS share\nFROM stats\nORDER BY total_ms DESC, query\nLIMIT 3;",
    "method": "Главный столбец — суммарное время. Умножаем на 100 до деления, иначе целая часть доли всегда была бы нулём. Знаменатель считает отдельный подзапрос по всей таблице, поэтому LIMIT на него не влияет. В первом примере видно: отчёт медленнее всех в среднем, но сервер больше занят коротким частым запросом.",
    "tests": [
     {
      "setup": "CREATE TABLE stats (query TEXT, calls INTEGER, total_ms INTEGER);\nINSERT INTO stats VALUES ('report', 2, 6000), ('get user', 100000, 12000), ('insert log', 4000, 1000), ('find order', 500, 1000);",
      "expected": "get user|12000|0|60\nreport|6000|3000|30\nfind order|1000|2|5"
     },
     {
      "setup": "CREATE TABLE stats (query TEXT, calls INTEGER, total_ms INTEGER);\nINSERT INTO stats VALUES ('a', 3, 10);",
      "expected": "a|10|3|100"
     },
     {
      "setup": "CREATE TABLE stats (query TEXT, calls INTEGER, total_ms INTEGER);\nINSERT INTO stats VALUES ('q1', 1, 1), ('q2', 1, 1), ('q3', 2, 5);",
      "expected": "q3|5|2|71\nq1|1|1|14\nq2|1|1|14"
     }
    ]
   },
   {
    "q": "Проверьте, не исчерпает ли сервер память. Худший случай: каждое соединение одновременно выполняет несколько сортировок, и каждая занимает весь work_mem. К этому добавляется общий кэш shared_buffers.\n\nВходные данные:\nПять строк — целые числа: память сервера в мегабайтах, shared_buffers в мегабайтах, число соединений, число операций на соединение, work_mem в мегабайтах (все от 1 до 1000000).\n\nВыходные данные:\nПервая строка — расход в худшем случае в мегабайтах. Вторая строка — «Хватит», если расход не больше памяти сервера, иначе «Снизьте work_mem до X МБ», где X — наибольшее целое значение, при котором памяти хватит. Если X получился меньше 1, вторая строка — «Уменьшите число соединений».",
    "lang": "python",
    "starter": "",
    "solution": "memory = int(input())\nshared = int(input())\nconnections = int(input())\noperations = int(input())\nwork_mem = int(input())\n\nworst = shared + connections * operations * work_mem\nprint(worst)\nif worst <= memory:\n    print(\"Хватит\")\nelse:\n    best = (memory - shared) // (connections * operations)\n    if best < 1:\n        print(\"Уменьшите число соединений\")\n    else:\n        print(f\"Снизьте work_mem до {best} МБ\")",
    "method": "work_mem выделяется на операцию, поэтому умножаем на соединения и операции. Обратная задача решается делением нацело остатка памяти. Худший случай бывает редко, но именно он приводит к аварийному завершению процессов. Большое число соединений лучше убирать пулом.",
    "tests": [
     {
      "input": "16000\n4000\n100\n2\n64",
      "expected": "16800\nСнизьте work_mem до 60 МБ"
     },
     {
      "input": "8000\n2000\n50\n2\n16",
      "expected": "3600\nХватит"
     },
     {
      "input": "2000\n1500\n300\n2\n4",
      "expected": "3900\nУменьшите число соединений"
     }
    ]
   },
   {
    "q": "Оцените число строк по статистике, как это делает планировщик для условия «столбец = значение». Если значение есть среди частых, оценка равна числу строк, умноженному на его долю. Если нет, оставшаяся доля делится поровну между остальными различными значениями.\n\nВходные данные:\nПервая строка — целое число строк в таблице (от 1 до 1000000000). Вторая строка — целое число различных значений d. Третья строка — частые значения в виде «значение:доля» через пробел, доли заданы целым числом процентов, их сумма меньше 100, а самих значений меньше d. Четвёртая строка — искомое значение без пробелов.\n\nВыходные данные:\nОдно целое число — оценка количества строк, дробная часть отбрасывается.",
    "lang": "python",
    "starter": "",
    "solution": "rows = int(input())\ndistinct = int(input())\ncommon = {}\nfor part in input().split():\n    value, percent = part.split(\":\")\n    common[value] = int(percent)\nwanted = input()\n\nif wanted in common:\n    print(rows * common[wanted] // 100)\nelse:\n    rest = 100 - sum(common.values())\n    print(rows * rest // (100 * (distinct - len(common))))",
    "method": "Для редких значений точных данных нет, поэтому планировщик предполагает, что они распределены равномерно. Если это не так, оценка будет ошибочной. Умножаем до деления, чтобы считать в целых числах без потерь.",
    "tests": [
     {
      "input": "200000\n4\ndone:90 new:4\nnew",
      "expected": "8000"
     },
     {
      "input": "200000\n4\ndone:90 new:4\nlost",
      "expected": "6000"
     },
     {
      "input": "1000\n12\nАлматы:50 Астана:25\nСемей",
      "expected": "25"
     }
    ]
   },
   {
    "q": "Сделайте следующую страницу ленты без OFFSET. Лента отсортирована от новых сообщений к старым; у нескольких сообщений может быть одна дата. Последнее показанное сообщение записано в таблице cursor_pos.\n\nТаблицы:\nposts — сообщения: id (целое число), created_at (текст в виде ГГГГ-ММ-ДД), title (текст).\ncursor_pos — одна строка: last_date (текст ГГГГ-ММ-ДД), last_id (целое число).\n\nВыходные данные:\nСтолбцы: id, created_at, title. Три следующих сообщения (или меньше, если осталось меньше): дата раньше last_date или дата равна last_date и id меньше last_id. Порядок: created_at по убыванию, затем id по убыванию. Хотя бы одно сообщение в примерах найдётся.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT p.id, p.created_at, p.title\nFROM posts p\nJOIN cursor_pos c ON (p.created_at, p.id) < (c.last_date, c.last_id)\nORDER BY p.created_at DESC, p.id DESC\nLIMIT 3;",
    "method": "Пары сравниваются по первому элементу, а при равенстве — по второму. Это ровно то правило, по которому отсортирована лента. Длинная запись: created_at < last_date OR (created_at = last_date AND id < last_id). Если сравнивать только дату, сообщения с той же датой потеряются.",
    "tests": [
     {
      "setup": "CREATE TABLE posts (id INTEGER PRIMARY KEY, created_at TEXT, title TEXT);\nCREATE TABLE cursor_pos (last_date TEXT, last_id INTEGER);\nINSERT INTO posts VALUES (1, '2025-05-01', 'A'), (2, '2025-05-02', 'B'), (3, '2025-05-02', 'C'), (4, '2025-05-02', 'D'), (5, '2025-05-03', 'E'), (6, '2025-04-30', 'F');\nINSERT INTO cursor_pos VALUES ('2025-05-02', 4);",
      "expected": "3|2025-05-02|C\n2|2025-05-02|B\n1|2025-05-01|A"
     },
     {
      "setup": "CREATE TABLE posts (id INTEGER PRIMARY KEY, created_at TEXT, title TEXT);\nCREATE TABLE cursor_pos (last_date TEXT, last_id INTEGER);\nINSERT INTO posts VALUES (10, '2025-01-05', 'Новый'), (20, '2025-01-04', 'Старый');\nINSERT INTO cursor_pos VALUES ('2025-01-05', 10);",
      "expected": "20|2025-01-04|Старый"
     },
     {
      "setup": "CREATE TABLE posts (id INTEGER PRIMARY KEY, created_at TEXT, title TEXT);\nCREATE TABLE cursor_pos (last_date TEXT, last_id INTEGER);\nINSERT INTO posts VALUES (7, '2025-02-01', 'x'), (3, '2025-02-02', 'y'), (9, '2025-02-01', 'z'), (8, '2025-02-01', 'w'), (1, '2025-01-31', 'v');\nINSERT INTO cursor_pos VALUES ('2025-02-02', 3);",
      "expected": "9|2025-02-01|z\n8|2025-02-01|w\n7|2025-02-01|x"
     }
    ]
   },
   {
    "q": "В таблице cars модель однозначно определяет марку, и планировщик занижает число строк для условия по обоим столбцам. Помогите ему.\n\nЧто нужно написать:\nДве команды по порядку, каждая с точкой с запятой: создать расширенную статистику cars_brand_model вида dependencies по столбцам brand и model таблицы cars; затем собрать статистику таблицы cars.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE STATISTICS cars_brand_model (dependencies) ON brand, model FROM cars;\nANALYZE cars;",
    "method": "CREATE STATISTICS только объявляет, что нужно считать. Сами числа появятся после ANALYZE, поэтому вторая команда обязательна.",
    "tests": [
     {
      "check": "has(/^\\s*create\\s+statistics\\s+(if\\s+not\\s+exists\\s+)?cars_brand_model\\s*\\(\\s*dependencies\\s*\\)\\s*on\\s/i)",
      "label": "Создаётся статистика cars_brand_model вида dependencies"
     },
     {
      "check": "has(/\\son\\s+(brand\\s*,\\s*model|model\\s*,\\s*brand)\\s+from\\s+(public\\.)?cars\\s*;/i)",
      "label": "Столбцы brand и model таблицы cars"
     },
     {
      "check": "has(/;\\s*(vacuum\\s+)?analyze\\s+(public\\.)?cars\\s*;?\\s*$/i)",
      "label": "После неё собирается статистика таблицы"
     }
    ]
   },
   {
    "q": "Смоделируйте кэш страниц shared_buffers. В нём помещается k страниц. Если нужная страница в кэше, это hit. Если нет, это read: страница читается и попадает в кэш, а при нехватке места вытесняется та, к которой дольше всех не обращались.\n\nВходные данные:\nПервая строка — целое число k (от 1 до 100). Вторая строка — от 1 до 1000 целых чисел через пробел: номера страниц в порядке обращения.\n\nВыходные данные:\nПервая строка — «hit=X read=Y». Вторая строка — страницы, оставшиеся в кэше, через пробел: от самой давней по обращению к самой свежей.",
    "lang": "python",
    "starter": "",
    "solution": "k = int(input())\npages = list(map(int, input().split()))\ncache = []\nhit = 0\nread = 0\nfor page in pages:\n    if page in cache:\n        hit += 1\n        cache.remove(page)\n    else:\n        read += 1\n        if len(cache) == k:\n            cache.pop(0)\n    cache.append(page)\nprint(f\"hit={hit} read={read}\")\nprint(*cache)",
    "method": "Список хранит страницы по давности: самая старая слева, самая свежая справа. При попадании страницу переносим в конец. Обратите внимание на последний пример: если читать по кругу чуть больше страниц, чем помещается, попаданий не будет совсем. Настоящий PostgreSQL использует похожее, но более дешёвое правило со счётчиком обращений.",
    "tests": [
     {
      "input": "2\n1 2 1 3 1 2",
      "expected": "hit=2 read=4\n1 2"
     },
     {
      "input": "3\n5 5 5 5",
      "expected": "hit=3 read=1\n5"
     },
     {
      "input": "2\n1 2 3 1 2 3",
      "expected": "hit=0 read=6\n2 3"
     }
    ]
   },
   {
    "q": "Выполните соединение методом Hash Join. Сначала по таблице клиентов постройте хеш-таблицу (словарь), затем один раз пройдите по заказам и для каждого найдите клиента. Заказы без клиента пропускаются.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 1000). Далее n строк «id имя» — клиенты, id не повторяются, имя без пробелов. Затем целое число m (от 1 до 1000) и m строк «номер_заказа id_клиента».\n\nВыходные данные:\nСначала найденные пары в порядке заказов: «номер_заказа имя», каждая на своей строке. Затем строка «Сравнений: X вместо Y», где X — число поисков в словаре (по одному на заказ), а Y — число сравнений простого вложенного цикла без индекса (каждый заказ с каждым клиентом).",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nnames = {}\nfor _ in range(n):\n    client_id, name = input().split()\n    names[client_id] = name\n\nm = int(input())\nfor _ in range(m):\n    order_id, client_id = input().split()\n    if client_id in names:\n        print(order_id, names[client_id])\nprint(f\"Сравнений: {m} вместо {n * m}\")",
    "method": "Поиск в словаре не зависит от его размера, поэтому работа равна n + m, а не n * m. Словарь должен поместиться в work_mem — вот почему базу интересует размер меньшей таблицы. По условию «больше» или «меньше» словарём искать нельзя, поэтому Hash Join работает только для равенства.",
    "tests": [
     {
      "input": "2\n1 Анна\n2 Борис\n3\n101 2\n102 1\n103 2",
      "expected": "101 Борис\n102 Анна\n103 Борис\nСравнений: 3 вместо 6"
     },
     {
      "input": "3\n5 Вера\n6 Глеб\n7 Дина\n2\n1 8\n2 7",
      "expected": "2 Дина\nСравнений: 2 вместо 6"
     },
     {
      "input": "1\n1 Егор\n1\n50 2",
      "expected": "Сравнений: 1 вместо 1"
     }
    ]
   },
   {
    "q": "Найдите самый дорогой узел плана. Время узла дано за один запуск и включает время его детей. Полное время узла — время, умноженное на число запусков. Собственное время — полное время минус сумма полных времён прямых детей.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100). Далее n строк «уровень|название|время|запуски»: узлы в порядке вывода плана. Уровень корня 0, уровень ребёнка на 1 больше уровня родителя, дети идут после родителя. Время и число запусков — целые числа.\n\nВыходные данные:\nОдна строка: «название: собственное время» для узла с самым большим собственным временем. Если таких узлов несколько — первый по порядку ввода.",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nnames = []\nown = []\npath = []\nfor i in range(n):\n    level, name, time, loops = input().split(\"|\")\n    level = int(level)\n    total = int(time) * int(loops)\n    names.append(name)\n    own.append(total)\n    path = path[:level]\n    if path:\n        own[path[-1]] -= total\n    path.append(i)\n\nbest = own.index(max(own))\nprint(f\"{names[best]}: {own[best]}\")",
    "method": "Список path хранит путь от корня до текущего узла. Перед добавлением узла обрезаем путь до его уровня — последним остаётся родитель, из собственного времени которого вычитаем полное время ребёнка. В первом примере чтение индекса занимает всего 2 мс, но выполняется 500 раз — именно оно съедает почти всё время.",
    "tests": [
     {
      "input": "3\n0|Nested Loop|1050|1\n1|Seq Scan on customers|30|1\n1|Index Scan on orders|2|500",
      "expected": "Index Scan on orders: 1000"
     },
     {
      "input": "4\n0|Sort|900|1\n1|Hash Join|300|1\n2|Seq Scan on orders|200|1\n2|Hash|50|1",
      "expected": "Sort: 600"
     },
     {
      "input": "1\n0|Seq Scan on logs|77|1",
      "expected": "Seq Scan on logs: 77"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "В узле написано: actual time=0.010..0.020 rows=3 loops=1000. Сколько примерно времени он занял всего?",
    "o": [
     "0,02 мс",
     "20 мс",
     "0,01 мс",
     "60 мс"
    ],
    "a": 1,
    "e": "Время дано на один запуск: 0,020 мс умножаем на 1000 запусков."
   },
   {
    "q": "Запрос выбирает 90% строк таблицы, и план показывает Seq Scan, хотя индекс есть. Что это значит?",
    "o": [
     "Индекс повреждён и требует REINDEX",
     "Планировщик прав: прочитать всё подряд дешевле",
     "Статистика таблицы точно устарела",
     "Нужно запретить Seq Scan в настройках"
    ],
    "a": 1,
    "e": "При большой доле строк случайные чтения по индексу обходятся дороже последовательного чтения."
   },
   {
    "q": "В каком случае Nested Loop — лучший выбор?",
    "o": [
     "Обе таблицы огромные и индексов нет",
     "Слева мало строк, а справа есть подходящий индекс",
     "Обе таблицы уже отсортированы по ключу",
     "В условии соединения стоит только равенство"
    ],
    "a": 1,
    "e": "Для каждой из немногих строк слева выполняется быстрый поиск по индексу справа."
   },
   {
    "q": "Что делает команда ANALYZE orders (без EXPLAIN)?",
    "o": [
     "Собирает статистику о данных таблицы",
     "Показывает план всех запросов к таблице",
     "Удаляет старые версии строк с диска",
     "Перестраивает все индексы таблицы"
    ],
    "a": 0,
    "e": "По этой статистике планировщик оценивает число строк. План показывает EXPLAIN."
   },
   {
    "q": "По какому столбцу pg_stat_statements в первую очередь искать, что оптимизировать?",
    "o": [
     "По calls — числу вызовов",
     "По rows — числу строк",
     "По query — тексту запроса",
     "По total_exec_time — суммарному времени"
    ],
    "a": 3,
    "e": "Суммарное время учитывает и длительность, и частоту вызовов."
   },
   {
    "q": "В плане написано Sort Method: external merge Disk: 7656kB. О чём это говорит?",
    "o": [
     "Сортировке не хватило work_mem, и она ушла на диск",
     "Данные сортировал отдельный сервер",
     "Сортировку выполнил индекс на диске",
     "Таблица хранится на внешнем диске"
    ],
    "a": 0,
    "e": "Помогут больший work_mem для этого запроса или индекс с нужным порядком."
   },
   {
    "q": "Почему опасно поставить work_mem = 1GB для всего сервера?",
    "o": [
     "Сервер не запустится при значении больше 64 МБ",
     "Уменьшится общий кэш страниц shared_buffers",
     "Эта память выделяется на каждую операцию каждого запроса",
     "Перестанет работать сбор статистики таблиц"
    ],
    "a": 2,
    "e": "Сто соединений по две сортировки потребуют до двухсот гигабайт."
   },
   {
    "q": "Условие city = 'c55' AND region = 'r5' даёт заниженную оценку строк. Почему?",
    "o": [
     "Планировщик проверяет только первое условие",
     "Планировщик считает столбцы независимыми и перемножает доли",
     "Для текстовых столбцов статистика не собирается",
     "Оператор AND отключает использование статистики"
    ],
    "a": 1,
    "e": "Для связанных столбцов создают CREATE STATISTICS ... (dependencies) и выполняют ANALYZE."
   },
   {
    "q": "Чем полезен параметр BUFFERS в EXPLAIN?",
    "o": [
     "Увеличивает кэш на время выполнения запроса",
     "Запрещает запросу читать данные с диска",
     "Показывает число страниц из кэша и с диска",
     "Сохраняет результат запроса в памяти"
    ],
    "a": 2,
    "e": "Число страниц стабильно от запуска к запуску, поэтому по нему удобно сравнивать варианты."
   },
   {
    "q": "Чем Index Cond отличается от Filter в плане?",
    "o": [
     "По Index Cond ищут в индексе, а Filter проверяют после чтения",
     "Index Cond всегда медленнее, чем Filter",
     "Filter работает только для текстовых столбцов",
     "Это два названия одной и той же проверки"
    ],
    "a": 0,
    "e": "Большое число Rows Removed by Filter подсказывает, что условию не хватает индекса."
   }
  ]
 },
 {
  "id": "pg-5-1",
  "body": "## Когда с базой работают одновременно\nПока запросы идут по одному, всё просто. Но в магазине сотня покупателей одновременно смотрит и меняет одни и те же строки. Нужно, чтобы двое не купили последний товар, отчёт не увидел половину перевода, а читатели не ждали писателей. PostgreSQL решает это **многоверсионностью** и **блокировками**. В этом уроке разберём, как они устроены, какие ошибки возможны и что происходит с устаревшими данными.\n\nНапомним: транзакция начинается с `BEGIN`, завершается `COMMIT` (сохранить) или `ROLLBACK` (отменить). Отдельная команда без `BEGIN` — тоже транзакция из одной команды.\n\n```sql\nCREATE TABLE accounts (\n    id      INTEGER PRIMARY KEY,\n    owner   TEXT NOT NULL,\n    balance INTEGER NOT NULL CHECK (balance >= 0)\n);\nINSERT INTO accounts VALUES (1, 'Анна', 1000), (2, 'Борис', 500);\n```\n\n## MVCC\n**MVCC** (многоверсионное управление параллельным доступом) — главная идея PostgreSQL: `UPDATE` не переписывает строку, а создаёт её **новую версию**. Старая остаётся на месте, пока может быть кому-то нужна. `DELETE` тоже не стирает строку, а помечает её удалённой.\n\nКаждая версия хранит два служебных номера:\n- `xmin` — номер транзакции, которая версию **создала**;\n- `xmax` — номер транзакции, которая её **удалила или заменила** (0 — пока никто).\n\nИх можно увидеть (номера на вашем сервере будут другими):\n```sql\nSELECT ctid, xmin, xmax, balance FROM accounts WHERE id = 1;    -- (0,1) | 1000 |    0 |    1000\nUPDATE accounts SET balance = 900 WHERE id = 1;\nSELECT ctid, xmin, xmax, balance FROM accounts WHERE id = 1;    -- (0,3) | 1001 |    0 |     900\n```\nАдрес `ctid` изменился с `(0,1)` на `(0,3)`: это физически другая строка. Старая лежит рядом, но новым запросам не видна.\n\n### Снимок\nПеред чтением запрос получает **снимок** — список того, какие транзакции уже завершены. Упрощённое правило: версия видна, если её создатель (`xmin`) закоммичен до снимка, а удалитель (`xmax`) — нет. Отсюда три важных следствия:\n- **чтение не ждёт записи, а запись не ждёт чтения**: читатель спокойно видит старую версию;\n- незавершённые изменения чужих транзакций не видны никогда;\n- `ROLLBACK` мгновенный: ничего возвращать не нужно, версии отменённой транзакции просто никому не видны.\n\nЦена — «мусор» из старых версий. Им займёмся в конце урока.\n\n## Уровни изоляции\nУровень решает, **когда делается снимок** и что считать конфликтом.\n\n### READ COMMITTED — по умолчанию\nСнимок берётся заново для **каждой команды**. Два одинаковых `SELECT` в одной транзакции могут дать разные ответы, если между ними кто-то сделал `COMMIT`.\n\nОпасность этого уровня — **потерянное обновление**. Программа прочитала остаток, посчитала в памяти и записала:\n```text\nА: SELECT balance ... -> 1000\n                                  Б: SELECT balance ... -> 1000\nА: UPDATE ... SET balance = 900\n                                  Б: UPDATE ... SET balance = 800\nИтог: 800. Списание А потеряно, должно быть 700.\n```\nЛекарства, от простого к сложному:\n- считать **в самом запросе**: `UPDATE accounts SET balance = balance - 100 WHERE id = 1 AND balance >= 100;`. База сама возьмёт свежее значение, а число изменённых строк (1 или 0) скажет, хватило ли денег;\n- заблокировать строку перед чтением: `SELECT ... FOR UPDATE`;\n- **оптимистичная блокировка**: столбец `version`, запись с условием `WHERE id = 1 AND version = 7`. Если изменилось 0 строк, кто-то успел раньше — перечитать и повторить.\n\n### REPEATABLE READ\nОдин снимок на **всю транзакцию**. Идеален для отчётов: все запросы видят одно и то же мгновение. Если попытаться изменить строку, которую после снимка изменил другой, будет ошибка:\n```text\nА: BEGIN ISOLATION LEVEL REPEATABLE READ;\nА: SELECT balance FROM accounts WHERE id = 1;      -> 900\n                                  Б: UPDATE accounts SET balance = balance - 100 WHERE id = 1;\nА: SELECT balance FROM accounts WHERE id = 1;      -> 900   (снимок не изменился)\nА: UPDATE accounts SET balance = balance + 1 WHERE id = 1;\nERROR:  could not serialize access due to concurrent update\n```\n\n### SERIALIZABLE\nСамый строгий уровень: результат такой, как будто транзакции шли **по очереди**. Он ловит и хитрый случай, когда двое читают одно и то же, а меняют разные строки. Например, дежурят два врача, каждый видит «дежурных двое, я могу уйти» — и уходят оба. База отменит одну из транзакций:\n```text\nERROR:  could not serialize access due to read/write dependencies among transactions\nHINT:  The transaction might succeed if retried.\n```\nКод этих ошибок (SQLSTATE) — `40001`. На двух строгих уровнях программа **обязана** уметь повторять транзакцию целиком: с `BEGIN` и заново прочитанными данными.\n\n> Уровня READ UNCOMMITTED в PostgreSQL по сути нет: если его попросить, работает READ COMMITTED.\n\n## Блокировки\n### Блокировки строк\nДве транзакции не могут одновременно менять **одну** строку: вторая ждёт завершения первой. `UPDATE` и `DELETE` блокируют строки сами. Явно это делают окончания `SELECT`:\n- `FOR UPDATE` — «я собираюсь это менять», остальные писатели ждут;\n- `FOR SHARE` — «пусть не меняется, пока я смотрю»; таких читателей может быть несколько.\n\nОбычный `SELECT` без окончания не ждёт никого.\n```sql\nBEGIN;\nSELECT balance FROM accounts WHERE id = 1 FOR UPDATE;    -- строка занята до конца транзакции\nUPDATE accounts SET balance = balance - 100 WHERE id = 1;\nCOMMIT;                                                  -- блокировка снята\n```\nВместо ожидания можно сразу получить ошибку — `FOR UPDATE NOWAIT` — или пропустить занятое — `FOR UPDATE SKIP LOCKED`.\n\n### Блокировки таблиц\nКаждая команда берёт блокировку и на таблицу, просто обычно они совместимы. Важны три:\n- `SELECT` — самая слабая (ACCESS SHARE);\n- `INSERT`, `UPDATE`, `DELETE` — ROW EXCLUSIVE: не мешают чтению и друг другу;\n- большинство видов `ALTER TABLE`, `DROP`, `TRUNCATE`, `VACUUM FULL` — ACCESS EXCLUSIVE: **не совместима ни с чем**, даже с чтением.\n\nОчередь честная, и это ловушка. Долгий отчёт читает таблицу; `ALTER TABLE` ждёт его; а все новые `SELECT` встают **за** `ALTER TABLE`. Сайт стоит, хотя сама команда заняла бы миллисекунду. Поэтому перед изменением схемы ограничивают ожидание:\n```sql\nSET lock_timeout = '2s';\nALTER TABLE accounts ADD COLUMN note TEXT;    -- не дождались за 2 секунды — ошибка, повторим позже\nRESET lock_timeout;\n```\n\n### Кто кого держит\n```sql\nSELECT pid, pg_blocking_pids(pid) AS blocked_by, state, left(query, 50) AS query\nFROM pg_stat_activity\nWHERE cardinality(pg_blocking_pids(pid)) > 0;\n```\nЧастый виновник — соединение в состоянии `idle in transaction`: программа сделала `BEGIN` и `UPDATE`, а потом задумалась или ждёт чужой сервис. От этого защищает параметр `idle_in_transaction_session_timeout`.\n\n> Держите транзакции короткими. Не отправляйте письма и не вызывайте внешние сервисы между `BEGIN` и `COMMIT`.\n\n## Deadlock\n**Взаимная блокировка**: А держит строку 1 и ждёт строку 2, Б держит строку 2 и ждёт строку 1. Сами они не разойдутся.\n```text\nА: UPDATE ... WHERE id = 1\n                                  Б: UPDATE ... WHERE id = 2\nА: UPDATE ... WHERE id = 2  (ждёт Б)\n                                  Б: UPDATE ... WHERE id = 1  (ждёт А)\nERROR:  deadlock detected\n```\nPostgreSQL проверяет такие циклы, если ожидание длится дольше секунды (`deadlock_timeout`), и отменяет одну транзакцию с кодом `40P01`. Вторая продолжает работу. Отменённую нужно повторить.\n\nЛучше не допускать: все программы должны блокировать строки **в одном порядке**, например по возрастанию id. Для перевода сначала берут обе строки:\n```sql\nBEGIN;\nSELECT id FROM accounts WHERE id IN (1, 2) ORDER BY id FOR UPDATE;\nUPDATE accounts SET balance = balance - 100 WHERE id = 1;\nUPDATE accounts SET balance = balance + 100 WHERE id = 2;\nCOMMIT;\n```\n\n## `SKIP LOCKED`\nЧастая задача — очередь заданий в таблице, которую разбирают несколько обработчиков. Если все возьмут «первое новое», они выстроятся за одной строкой. С `SKIP LOCKED` каждый пропускает занятые и берёт следующую свободную:\n```sql\nCREATE TABLE jobs (\n    id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    payload TEXT NOT NULL,\n    status  TEXT NOT NULL DEFAULT 'new'\n);\nINSERT INTO jobs (payload) VALUES ('письмо 1'), ('письмо 2'), ('письмо 3');\n\nUPDATE jobs SET status = 'running'\nWHERE id = (\n    SELECT id FROM jobs\n    WHERE status = 'new'\n    ORDER BY id\n    LIMIT 1\n    FOR UPDATE SKIP LOCKED\n)\nRETURNING id, payload;                      -- 1 | письмо 1\n```\nОдна команда находит задание, помечает его и возвращает. Два обработчика никогда не получат одно и то же. Если обработчик упал **до** `COMMIT`, блокировка снимется и задание снова свободно. Если он успел пометить `running` и упал позже, нужен столбец со временем начала и уборка «зависших».\n\nДля отчётов `SKIP LOCKED` не годится: он показывает неполную картину.\n\n## VACUUM и раздувание таблиц\nСтарые версии занимают место. Посмотрим на цифры:\n```sql\nCREATE TABLE counters (id INTEGER PRIMARY KEY, value INTEGER NOT NULL);\nINSERT INTO counters SELECT n, 0 FROM generate_series(1, 100000) AS n;\nSELECT pg_size_pretty(pg_table_size('counters'));      -- 3568 kB\nUPDATE counters SET value = value + 1;\nUPDATE counters SET value = value + 1;\nSELECT pg_size_pretty(pg_table_size('counters'));      -- 10 MB\n```\nСтрок по-прежнему 100 000, но файл втрое больше: в нём ещё 200 000 мёртвых версий. Это и есть **раздувание** (bloat). Чтение замедляется, потому что Seq Scan листает и мусор.\n\n**VACUUM** находит версии, которые уже никому не видны, и помечает их место свободным. Файл обычно **не уменьшается**, но новые строки занимают освободившееся место, и рост останавливается:\n```sql\nVACUUM counters;\nSELECT pg_size_pretty(pg_table_size('counters'));      -- 10 MB\nUPDATE counters SET value = value + 1;\nSELECT pg_size_pretty(pg_table_size('counters'));      -- 10 MB   место использовано повторно\nVACUUM FULL counters;\nSELECT pg_size_pretty(pg_table_size('counters'));      -- 3544 kB\n```\n`VACUUM FULL` переписывает таблицу заново и возвращает место системе, но на это время полностью закрывает её даже для чтения. На рабочей базе его избегают; есть расширение `pg_repack`, которое делает то же почти без остановки.\n\n### Autovacuum\nФоновый процесс **autovacuum** приходит сам, когда мёртвых строк больше, чем `50 + 20%` таблицы. Для таблицы в миллиард строк это двести миллионов — слишком поздно, поэтому большим таблицам порог снижают:\n```sql\nALTER TABLE counters SET (autovacuum_vacuum_scale_factor = 0.01);\nSELECT relname, n_live_tup, n_dead_tup, last_autovacuum FROM pg_stat_user_tables;\n```\nВыключать autovacuum нельзя. Кроме уборки, он обновляет статистику и «замораживает» старые строки: номеров транзакций около четырёх миллиардов, они идут по кругу, и без заморозки база в конце концов перестанет принимать запись.\n\n### Почему VACUUM не помогает\nVACUUM удаляет только то, что не нужно **ни одному** открытому снимку. Одна забытая с утра транзакция держит весь мусор, появившийся с утра, причём во всех таблицах базы. Ищут её так:\n```sql\nSELECT pid, now() - xact_start AS age, state\nFROM pg_stat_activity\nWHERE xact_start IS NOT NULL ORDER BY age DESC;\n```\n\n## Итоги\n- UPDATE создаёт новую версию строки; `xmin` и `xmax` определяют, кому какая видна.\n- READ COMMITTED — снимок на команду, REPEATABLE READ — на транзакцию, SERIALIZABLE — как по очереди.\n- Потерянное обновление лечат атомарным UPDATE, `FOR UPDATE` или столбцом версии.\n- Ошибки `40001` и `40P01` — повод повторить транзакцию целиком.\n- Строки блокируют в одном порядке, чтобы не было deadlock; `lock_timeout` защищает при изменении схемы.\n- Очередь заданий — `FOR UPDATE SKIP LOCKED`.\n- VACUUM освобождает место мёртвых версий, если этому не мешают долгие транзакции.",
  "tasks": [
   {
    "q": "Спишите товары со склада так, чтобы остаток не стал отрицательным даже при одновременных покупках: проверка и вычитание должны быть в одной команде UPDATE.\n\nТаблицы:\nstock — склад: product_id (целое число, первичный ключ), qty (целое число, остаток).\npurchase — одна строка с покупкой: product_id (целое число), qty (целое число, больше 0).\n\nВыходные данные:\nУменьшите остаток нужного товара, только если его хватает; иначе ничего не меняйте. Последний запрос выводит все строки stock: product_id, qty. Порядок: по product_id.",
    "lang": "sql",
    "starter": "",
    "solution": "UPDATE stock\nSET qty = qty - (SELECT qty FROM purchase)\nWHERE product_id = (SELECT product_id FROM purchase)\n  AND qty >= (SELECT qty FROM purchase);\nSELECT product_id, qty FROM stock ORDER BY product_id;",
    "method": "База блокирует строку, берёт её свежее значение и сразу проверяет условие, поэтому между проверкой и списанием никто не вклинится. Программа узнаёт об успехе по числу изменённых строк: 1 или 0. Схема «сначала SELECT, потом UPDATE» без блокировки продала бы последний товар дважды.",
    "tests": [
     {
      "setup": "CREATE TABLE stock (product_id INTEGER PRIMARY KEY, qty INTEGER);\nCREATE TABLE purchase (product_id INTEGER, qty INTEGER);\nINSERT INTO stock VALUES (1, 10), (2, 3);\nINSERT INTO purchase VALUES (1, 4);",
      "expected": "1|6\n2|3"
     },
     {
      "setup": "CREATE TABLE stock (product_id INTEGER PRIMARY KEY, qty INTEGER);\nCREATE TABLE purchase (product_id INTEGER, qty INTEGER);\nINSERT INTO stock VALUES (1, 10), (2, 3);\nINSERT INTO purchase VALUES (2, 4);",
      "expected": "1|10\n2|3"
     },
     {
      "setup": "CREATE TABLE stock (product_id INTEGER PRIMARY KEY, qty INTEGER);\nCREATE TABLE purchase (product_id INTEGER, qty INTEGER);\nINSERT INTO stock VALUES (5, 7), (8, 1);\nINSERT INTO purchase VALUES (5, 7);",
      "expected": "5|0\n8|1"
     }
    ]
   },
   {
    "q": "Программе нужно прочитать остаток, принять сложное решение и только потом записать новое значение. Заблокируйте строку на время решения.\n\nЧто нужно написать:\nЧетыре команды по порядку, каждая с точкой с запятой: начать транзакцию; прочитать столбец qty таблицы stock для product_id = 5 с блокировкой для изменения; записать qty = 12 для product_id = 5; сохранить транзакцию.",
    "lang": "text",
    "starter": "",
    "solution": "BEGIN;\nSELECT qty FROM stock WHERE product_id = 5 FOR UPDATE;\nUPDATE stock SET qty = 12 WHERE product_id = 5;\nCOMMIT;",
    "method": "FOR UPDATE закрывает строку до конца транзакции: другой покупатель с таким же запросом подождёт и прочитает уже новое значение. Без BEGIN блокировка снялась бы сразу после SELECT и ничего бы не защитила.",
    "tests": [
     {
      "check": "has(/^\\s*(begin(\\s+(transaction|work))?|start\\s+transaction)\\s*;/i)&&has(/;\\s*(commit|end)(\\s+(transaction|work))?\\s*;?\\s*$/i)",
      "label": "Транзакция начата, а в конце сохранена"
     },
     {
      "check": "has(/;\\s*select\\s+qty\\s+from\\s+(public\\.)?stock\\s+where\\s+product_id\\s*=\\s*5\\s+for\\s+(no\\s+key\\s+)?update\\s*(of\\s+stock\\s*)?(nowait\\s*)?;/i)",
      "label": "Чтение qty с блокировкой строки"
     },
     {
      "check": "has(/for\\s+(no\\s+key\\s+)?update[^;]*;\\s*update\\s+(public\\.)?stock\\s+set\\s+qty\\s*=\\s*12\\s+where\\s+product_id\\s*=\\s*5\\s*;/i)",
      "label": "После чтения записывается qty = 12 для того же товара"
     }
    ]
   },
   {
    "q": "Найдите таблицы, к которым должен прийти autovacuum. Порог по умолчанию: мёртвых строк больше, чем 50 плюс 20% от числа живых.\n\nТаблицы:\ntable_stats — статистика: relname (текст, имя таблицы), n_live (целое число живых строк), n_dead (целое число мёртвых строк).\n\nВыходные данные:\nСтолбцы: relname, n_dead. Только таблицы, где порог превышен (ровно порог — ещё не превышен). Порядок: по n_dead по убыванию, затем по relname. Хотя бы одна таблица в примерах подходит.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT relname, n_dead\nFROM table_stats\nWHERE n_dead * 5 > 250 + n_live\nORDER BY n_dead DESC, relname;",
    "method": "Условие n_dead > 50 + n_live / 5 умножаем на 5: так не нужны дробные числа и не теряются остатки от деления. В первом примере видно, почему большие таблицы страдают: 150 тысяч мёртвых строк — это всё ещё меньше порога.",
    "tests": [
     {
      "setup": "CREATE TABLE table_stats (relname TEXT, n_live INTEGER, n_dead INTEGER);\nINSERT INTO table_stats VALUES ('events', 1000000, 150000), ('sessions', 1000, 300), ('users', 1000, 250), ('jobs', 0, 5000);",
      "expected": "jobs|5000\nsessions|300"
     },
     {
      "setup": "CREATE TABLE table_stats (relname TEXT, n_live INTEGER, n_dead INTEGER);\nINSERT INTO table_stats VALUES ('a', 4, 51), ('b', 5, 51), ('c', 0, 51);",
      "expected": "a|51\nc|51"
     },
     {
      "setup": "CREATE TABLE table_stats (relname TEXT, n_live INTEGER, n_dead INTEGER);\nINSERT INTO table_stats VALUES ('orders', 100, 71), ('carts', 100, 90);",
      "expected": "carts|90\norders|71"
     }
    ]
   },
   {
    "q": "Несколько обработчиков рассылают письма из таблицы-очереди. Напишите запрос, которым обработчик выбирает одно задание, не мешая другим.\n\nЧто нужно написать:\nОдин SELECT: столбец id из таблицы mails, только строки, где status равен new, порядок по id, одна строка, с блокировкой для изменения и пропуском уже заблокированных строк.",
    "lang": "text",
    "starter": "",
    "solution": "SELECT id FROM mails\nWHERE status = 'new'\nORDER BY id\nLIMIT 1\nFOR UPDATE SKIP LOCKED;",
    "method": "FOR UPDATE закрепляет письмо за обработчиком, а SKIP LOCKED заставляет остальных взять следующее. Блокирующее окончание пишут в самом конце запроса, после LIMIT. Дальше в той же транзакции письмо помечают отправленным.",
    "tests": [
     {
      "check": "has(/^\\s*select\\s+(mails\\.)?id\\s+from\\s+(public\\.)?mails\\s+where\\s+status\\s*=\\s*'new'\\s/i)&&has(/'new'/)",
      "label": "Выбирается id новых писем"
     },
     {
      "check": "has(/order\\s+by\\s+(mails\\.)?id\\s+(asc\\s+)?(limit\\s+1|fetch\\s+first\\s+(1\\s+)?row\\s+only)\\b/i)",
      "label": "Порядок по id, одна строка"
     },
     {
      "check": "has(/\\sfor\\s+(no\\s+key\\s+)?update\\s+(of\\s+mails\\s+)?skip\\s+locked\\s*;?\\s*$/i)",
      "label": "В конце FOR UPDATE SKIP LOCKED"
     }
    ]
   },
   {
    "q": "Научите программу повторять транзакции. Коды 40001 и 40P01 означают конфликт: нужно подождать и повторить всю транзакцию. Любой другой код ошибки повторять бессмысленно. Перед первым повтором ждут 100 мс, перед каждым следующим — вдвое дольше.\n\nВходные данные:\nПервая строка — целое число m (от 1 до 10): наибольшее число попыток. Вторая строка — результаты попыток через пробел: «ok» или код ошибки. Результатов не меньше, чем понадобится программе.\n\nВыходные данные:\nПервая строка — «Успех с попытки N», «Ошибка КОД» (для неповторяемой ошибки) или «Попытки закончились». Вторая строка — «Ожидание: X мс», суммарное время пауз между сделанными попытками.",
    "lang": "python",
    "starter": "",
    "solution": "limit = int(input())\nresults = input().split()\n\nwaited = 0\npause = 100\nanswer = \"Попытки закончились\"\nfor attempt in range(1, limit + 1):\n    result = results[attempt - 1]\n    if result == \"ok\":\n        answer = f\"Успех с попытки {attempt}\"\n        break\n    if result not in (\"40001\", \"40P01\"):\n        answer = f\"Ошибка {result}\"\n        break\n    if attempt < limit:\n        waited += pause\n        pause *= 2\nprint(answer)\nprint(f\"Ожидание: {waited} мс\")",
    "method": "После последней неудачной попытки ждать уже незачем, поэтому пауза добавляется, только если попытки ещё есть. Растущие паузы дают конкурентам время закончить. На практике к паузе прибавляют случайную добавку, чтобы транзакции не столкнулись снова одновременно. Код 23505 — нарушение уникальности: от повтора оно не исчезнет.",
    "tests": [
     {
      "input": "5\n40001 40P01 ok",
      "expected": "Успех с попытки 3\nОжидание: 300 мс"
     },
     {
      "input": "3\n40001 40001 40001 ok",
      "expected": "Попытки закончились\nОжидание: 300 мс"
     },
     {
      "input": "4\n40P01 23505",
      "expected": "Ошибка 23505\nОжидание: 100 мс"
     }
    ]
   },
   {
    "q": "Определите, какую версию строки видит запрос. Версия видна, если транзакция xmin закоммичена до снимка, а xmax равен 0 или эта транзакция не закоммичена до снимка.\n\nВходные данные:\nПервая строка — номера транзакций, закоммиченных до снимка, через пробел (хотя бы один). Вторая строка — целое число n (от 1 до 100), количество версий. Далее n строк «xmin xmax значение»: два целых числа и целое значение.\n\nВыходные данные:\nЗначения видимых версий через пробел в порядке ввода. Если не видна ни одна, выведите «строка не видна».",
    "lang": "python",
    "starter": "",
    "solution": "committed = set(input().split())\nn = int(input())\nvisible = []\nfor _ in range(n):\n    xmin, xmax, value = input().split()\n    created = xmin in committed\n    deleted = xmax != \"0\" and xmax in committed\n    if created and not deleted:\n        visible.append(value)\nprint(*visible if visible else [\"строка не видна\"])",
    "method": "В первом примере транзакция 102 заменила значение 900 на 700, но ещё не закоммичена. Поэтому новая версия не видна, а старая считается живой. Когда 102 сделает COMMIT, следующий снимок увидит 700. Читателю при этом не пришлось ждать.",
    "tests": [
     {
      "input": "100 101\n3\n100 101 1000\n101 102 900\n102 0 700",
      "expected": "900"
     },
     {
      "input": "100 101 102\n3\n100 101 1000\n101 102 900\n102 0 700",
      "expected": "700"
     },
     {
      "input": "50\n2\n50 50 10\n60 0 20",
      "expected": "строка не видна"
     }
    ]
   },
   {
    "q": "Смоделируйте уборку VACUUM. Известны мёртвые версии и номера транзакций, которые их удалили. Версию можно убрать, если её xmax меньше самой старой открытой транзакции. Если открытых транзакций нет, убрать можно всё.\n\nВходные данные:\nПервая строка — номера открытых транзакций через пробел или слово «нет». Вторая строка — от 1 до 1000 целых чисел через пробел: xmax мёртвых версий.\n\nВыходные данные:\nПервая строка — «Убрано: X, осталось: Y». Вторая строка — «Мешает транзакция N», где N — самая старая открытая транзакция, если из-за неё что-то осталось; иначе «Уборке ничего не мешает».",
    "lang": "python",
    "starter": "",
    "solution": "first = input()\ndead = list(map(int, input().split()))\n\nif first == \"нет\":\n    removed = len(dead)\n    oldest = None\nelse:\n    oldest = min(map(int, first.split()))\n    removed = len([x for x in dead if x < oldest])\n\nleft = len(dead) - removed\nprint(f\"Убрано: {removed}, осталось: {left}\")\nif left > 0:\n    print(f\"Мешает транзакция {oldest}\")\nelse:\n    print(\"Уборке ничего не мешает\")",
    "method": "Важна только самая старая открытая транзакция: её снимок ещё может видеть версии, удалённые после её начала. Поэтому одна забытая транзакция останавливает уборку. В настоящей базе граница считается аккуратнее, но смысл тот же.",
    "tests": [
     {
      "input": "150 105 170\n90 100 104 105 120 160",
      "expected": "Убрано: 3, осталось: 3\nМешает транзакция 105"
     },
     {
      "input": "нет\n90 100 104",
      "expected": "Убрано: 3, осталось: 0\nУборке ничего не мешает"
     },
     {
      "input": "200\n150 199",
      "expected": "Убрано: 2, осталось: 0\nУборке ничего не мешает"
     }
    ]
   },
   {
    "q": "Смоделируйте очередь с SKIP LOCKED. Обработчики по командам берут задания: каждый получает незанятое и невыполненное задание с наименьшим номером. При коммите задание выполнено, при сбое блокировка снимается и задание снова доступно.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 1000): задания имеют номера от 1 до n. Вторая строка — целое число k (от 1 до 1000), количество событий. Далее k строк: «take W», «commit W» или «crash W», где W — имя обработчика. У обработчика не бывает двух заданий сразу, а commit и crash приходят только от того, у кого задание есть.\n\nВыходные данные:\nДля каждого take — строка «W: номер» или «W: пусто». В конце строка «Выполнено: X из n».",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nk = int(input())\ndone = set()\nlocked = {}\nfor _ in range(k):\n    action, worker = input().split()\n    if action == \"take\":\n        busy = set(locked.values())\n        for job in range(1, n + 1):\n            if job not in done and job not in busy:\n                locked[worker] = job\n                print(f\"{worker}: {job}\")\n                break\n        else:\n            print(f\"{worker}: пусто\")\n    elif action == \"commit\":\n        done.add(locked.pop(worker))\n    else:\n        locked.pop(worker)\nprint(f\"Выполнено: {len(done)} из {n}\")",
    "method": "Словарь locked — это блокировки строк, множество done — задания с сохранённым статусом. Ветка else у цикла for выполняется, если цикл не прервали через break, то есть свободных заданий не нашлось. При сбое мы только снимаем блокировку: статус задания не сохранён, и его возьмёт другой.",
    "tests": [
     {
      "input": "3\n5\ntake A\ntake B\ncrash A\ntake C\ncommit B",
      "expected": "A: 1\nB: 2\nC: 1\nВыполнено: 1 из 3"
     },
     {
      "input": "1\n4\ntake A\ntake B\ncommit A\ntake B",
      "expected": "A: 1\nB: пусто\nB: пусто\nВыполнено: 1 из 1"
     },
     {
      "input": "2\n4\ntake X\ncommit X\ntake X\ncommit X",
      "expected": "X: 1\nX: 2\nВыполнено: 2 из 2"
     }
    ]
   },
   {
    "q": "Найдите взаимную блокировку. Каждая транзакция ждёт не больше одной другой. Если, идя по ожиданиям, можно вернуться к той же транзакции, это deadlock.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 1000), количество ожиданий. Далее n строк «A B»: транзакция A ждёт транзакцию B (целые числа, A не равно B, все A разные). Циклов в данных не больше одного.\n\nВыходные данные:\nЕсли цикл есть — «deadlock:» и номера его транзакций по возрастанию через пробел. Если нет — «Цикла нет».",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nwaits = {}\nfor _ in range(n):\n    a, b = map(int, input().split())\n    waits[a] = b\n\ncycle = []\nfor start in waits:\n    path = []\n    current = start\n    while current in waits and current not in path:\n        path.append(current)\n        current = waits[current]\n    if current in path:\n        cycle = path[path.index(current):]\n        break\n\nif cycle:\n    print(\"deadlock:\", *sorted(cycle))\nelse:\n    print(\"Цикла нет\")",
    "method": "Идём по цепочке, пока не упрёмся в свободную транзакцию или не вернёмся на уже пройденную. Во втором случае цикл начинается с места возврата: первые транзакции пути могли лишь ждать участников цикла. Именно такой поиск PostgreSQL запускает после секунды ожидания.",
    "tests": [
     {
      "input": "4\n1 2\n2 3\n3 2\n4 1",
      "expected": "deadlock: 2 3"
     },
     {
      "input": "3\n1 2\n2 3\n3 4",
      "expected": "Цикла нет"
     },
     {
      "input": "3\n7 5\n5 9\n9 7",
      "expected": "deadlock: 5 7 9"
     }
    ]
   },
   {
    "q": "Смоделируйте очередь блокировок таблицы. Блокировка read (SELECT) и write (INSERT, UPDATE) совместимы между собой и сами с собой, а alter (ALTER TABLE) не совместима ни с чем. Запрос получает блокировку, если он совместим со всеми, кто её держит, и перед ним никто не ждёт. Иначе он встаёт в конец очереди. Когда кто-то освобождает блокировку, очередь проверяется с начала: блокировки выдаются по порядку, пока первый в очереди совместим с держателями.\n\nВходные данные:\nПервая строка — целое число k (от 1 до 500), количество событий. Далее k строк: «lock T вид» (T — имя запроса, вид — read, write или alter) или «free T» (T держит блокировку). Имена не повторяются.\n\nВыходные данные:\nДля каждого запроса, получившего блокировку, — строка «T работает» в порядке получения. В конце — строка «Ждут:» и имена ожидающих в порядке очереди через пробел или «Ждут: никто».",
    "lang": "python",
    "starter": "",
    "solution": "k = int(input())\nholders = {}\nqueue = []\n\n\ndef compatible(kind):\n    if kind == \"alter\":\n        return len(holders) == 0\n    return \"alter\" not in holders.values()\n\n\ndef grant():\n    while queue and compatible(queue[0][1]):\n        name, kind = queue.pop(0)\n        holders[name] = kind\n        print(name, \"работает\")\n\n\nfor _ in range(k):\n    event = input().split()\n    if event[0] == \"lock\":\n        queue.append((event[1], event[2]))\n    else:\n        del holders[event[1]]\n    grant()\n\nnames = [name for name, kind in queue]\nprint(\"Ждут:\", *names if names else [\"никто\"])",
    "method": "Каждый новый запрос ставим в очередь и сразу пробуем раздать блокировки с начала. Если очередь была пуста, а запрос совместим, он тут же получит своё. В первом примере чтение r2 совместимо с r1, но стоит за командой alter и ждёт. Так одна «быстрая» миграция останавливает сайт, и поэтому перед ней ставят lock_timeout.",
    "tests": [
     {
      "input": "3\nlock r1 read\nlock a1 alter\nlock r2 read",
      "expected": "r1 работает\nЖдут: a1 r2"
     },
     {
      "input": "6\nlock r1 read\nlock a1 alter\nlock r2 read\nlock w1 write\nfree r1\nfree a1",
      "expected": "r1 работает\na1 работает\nr2 работает\nw1 работает\nЖдут: никто"
     },
     {
      "input": "3\nlock w1 write\nlock r1 read\nlock w2 write",
      "expected": "w1 работает\nr1 работает\nw2 работает\nЖдут: никто"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что физически делает UPDATE в PostgreSQL?",
    "o": [
     "Переписывает строку на том же месте",
     "Создаёт новую версию строки, а старую помечает",
     "Удаляет строку и сразу очищает её место",
     "Записывает изменение только в индекс"
    ],
    "a": 1,
    "e": "Это основа MVCC: старая версия нужна тем, чьи снимки сделаны раньше."
   },
   {
    "q": "На уровне READ COMMITTED два одинаковых SELECT в одной транзакции дали разный ответ. Почему?",
    "o": [
     "Это ошибка в настройках сервера",
     "Второй SELECT прочитал незавершённые данные",
     "Снимок берётся заново для каждой команды",
     "Между ними обязательно прошёл VACUUM"
    ],
    "a": 2,
    "e": "Другая транзакция успела сделать COMMIT. Один снимок на транзакцию даёт REPEATABLE READ."
   },
   {
    "q": "Программа получила ошибку с кодом 40001. Что делать?",
    "o": [
     "Повторить только последнюю команду",
     "Перезапустить сервер базы данных",
     "Отключить транзакции в этом месте",
     "Повторить всю транзакцию сначала"
    ],
    "a": 3,
    "e": "Это конфликт сериализации: данные нужно перечитать заново в новой транзакции."
   },
   {
    "q": "Чем закончится чтение строки обычным SELECT, если её прямо сейчас меняет другая транзакция?",
    "o": [
     "SELECT будет ждать её завершения",
     "SELECT сразу вернёт прежнюю версию",
     "SELECT вернёт новое, ещё не сохранённое значение",
     "SELECT закончится ошибкой блокировки"
    ],
    "a": 1,
    "e": "Читатели не ждут писателей: видна последняя закоммиченная версия."
   },
   {
    "q": "Как надёжнее всего избежать взаимных блокировок при переводах между счетами?",
    "o": [
     "Увеличить deadlock_timeout до минуты",
     "Выполнять переводы без транзакций",
     "Всегда блокировать счета в одном порядке, например по id",
     "Читать остатки командой SELECT без FOR UPDATE"
    ],
    "a": 2,
    "e": "Если все берут строки в одном порядке, цикл ожидания возникнуть не может."
   },
   {
    "q": "Для чего подходит FOR UPDATE SKIP LOCKED?",
    "o": [
     "Для точного финансового отчёта",
     "Для ускорения обычных SELECT",
     "Для очереди заданий с несколькими обработчиками",
     "Для удаления мёртвых версий строк"
    ],
    "a": 2,
    "e": "Занятые строки пропускаются, поэтому результат неполный: для очереди это хорошо, для отчёта — нет."
   },
   {
    "q": "После VACUUM размер файла таблицы не изменился. Что это значит?",
    "o": [
     "Уборка не сработала, нужно повторить",
     "Место помечено свободным и пойдёт под новые строки",
     "В таблице не было мёртвых строк",
     "Таблица заблокирована другим запросом"
    ],
    "a": 1,
    "e": "Обычный VACUUM редко возвращает место системе. Файл сжимает VACUUM FULL, но он закрывает таблицу."
   },
   {
    "q": "Мёртвых строк миллионы, autovacuum работает, но их число не падает. Самая вероятная причина?",
    "o": [
     "Слишком много индексов в таблице",
     "Мало памяти в параметре work_mem",
     "Давно открытая транзакция держит старый снимок",
     "Таблица создана без первичного ключа"
    ],
    "a": 2,
    "e": "VACUUM не может убрать версии, которые ещё видны какому-нибудь открытому снимку."
   },
   {
    "q": "Почему перед ALTER TABLE на рабочей базе ставят lock_timeout?",
    "o": [
     "Чтобы команда выполнялась быстрее",
     "Чтобы изменения можно было отменить",
     "Чтобы индексы перестроились автоматически",
     "Чтобы её ожидание не остановило все новые запросы к таблице"
    ],
    "a": 3,
    "e": "Новые запросы встают в очередь за ожидающим ALTER TABLE, даже если это простые SELECT."
   },
   {
    "q": "Что проверяет запрос UPDATE stock SET qty = qty - 1 WHERE id = 5 AND qty >= 1?",
    "o": [
     "Есть ли у таблицы индекс по столбцу qty",
     "Хватает ли товара, вместе со списанием, в одной команде",
     "Не меняет ли кто-нибудь другую строку",
     "Включён ли уровень SERIALIZABLE"
    ],
    "a": 1,
    "e": "Проверка и изменение атомарны. Ноль изменённых строк означает, что товара не хватило."
   }
  ]
 },
 {
  "id": "pg-5-2",
  "body": "## Код внутри базы\nДо сих пор логика жила в программе, а база хранила данные. Но PostgreSQL умеет выполнять код сам. Зачем это нужно:\n- правило действует **для всех**: сайта, скрипта, администратора в `psql`;\n- меньше переписки по сети: десять шагов выполняются одним вызовом;\n- изменение данных и запись в журнал происходят в одной транзакции.\n\nЕсть и минусы: такой код труднее тестировать, отлаживать и искать в проекте. Разумная граница: в базе — целостность, журнал и короткие операции рядом с данными, в программе — бизнес-логика, которая часто меняется.\n\nВ примерах работаем с двумя таблицами:\n```sql\nCREATE TABLE products (\n    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    name       TEXT NOT NULL,\n    price      INTEGER NOT NULL CHECK (price > 0),\n    stock      INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),\n    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);\nCREATE TABLE sales (\n    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    product_id INTEGER NOT NULL REFERENCES products,\n    qty        INTEGER NOT NULL\n);\nINSERT INTO products (name, price, stock) VALUES ('Чай', 1200, 10), ('Кофе', 3500, 4), ('Кружка', 2000, 0);\n```\n\n## Функции на SQL\nПростейшая функция — запрос с именем и параметрами:\n```sql\nCREATE FUNCTION price_with_discount(price INTEGER, percent INTEGER)\nRETURNS INTEGER\nLANGUAGE sql IMMUTABLE\nAS $$\n    SELECT price - price * percent / 100;\n$$;\n\nSELECT name, price_with_discount(price, 10) AS sale FROM products ORDER BY id;\n--   name  | sale\n-- --------+------\n--  Чай    | 1080\n--  Кофе   | 3150\n--  Кружка | 1800\nSELECT price_with_discount(percent => 50, price => 900);    -- 450   аргументы по именам\n```\nРазберём части:\n- `RETURNS` — тип результата; `RETURNS TABLE (...)` вернёт много строк, `RETURNS void` — ничего;\n- `LANGUAGE sql` — язык тела;\n- `$$ ... $$` — «долларовые кавычки»: обычная строка, внутри которой не нужно удваивать апострофы.\n\nДля одного выражения с версии 14 есть короткая запись: `... LANGUAGE sql IMMUTABLE RETURN price - price * percent / 100;`.\n\nФункция с таблицей в ответе используется как таблица:\n```sql\nCREATE FUNCTION cheap_products(max_price INTEGER)\nRETURNS TABLE (id INTEGER, name TEXT)\nLANGUAGE sql STABLE\nAS $$\n    SELECT p.id, p.name FROM products AS p WHERE p.price <= max_price ORDER BY p.id;\n$$;\nSELECT * FROM cheap_products(2000);     -- 1 | Чай   и   3 | Кружка\n```\n\n### Изменчивость функции\nОдно слово сообщает планировщику, чего ждать:\n- `IMMUTABLE` — результат зависит только от аргументов; можно использовать в индексе;\n- `STABLE` — читает таблицы, но в пределах одного запроса ответ постоянный;\n- `VOLATILE` — меняет данные или каждый раз разная, как `random()`. Это значение по умолчанию.\n\nОбманывать нельзя: если `IMMUTABLE`-функция читает таблицу, индекс по ней будет содержать неверные данные.\n\nИзменить функцию — `CREATE OR REPLACE FUNCTION`, удалить — `DROP FUNCTION price_with_discount(INTEGER, INTEGER)`. Функций с одним именем, но разными аргументами может быть несколько.\n\n## PL/pgSQL\n**PL/pgSQL** — язык программирования внутри PostgreSQL: обычный SQL плюс переменные, условия, циклы и обработка ошибок.\n```sql\nCREATE FUNCTION sell(p_product INTEGER, p_qty INTEGER)\nRETURNS INTEGER\nLANGUAGE plpgsql\nAS $$\nDECLARE\n    v_left products.stock%TYPE;          -- тот же тип, что у столбца stock\nBEGIN\n    UPDATE products SET stock = stock - p_qty\n    WHERE id = p_product AND stock >= p_qty\n    RETURNING stock INTO v_left;         -- результат запроса кладём в переменную\n\n    IF NOT FOUND THEN                    -- FOUND: затронул ли запрос хотя бы одну строку\n        RAISE EXCEPTION 'Товара % не хватает', p_product;\n    END IF;\n\n    INSERT INTO sales (product_id, qty) VALUES (p_product, p_qty);\n    RETURN v_left;\nEND;\n$$;\n\nSELECT sell(1, 3);      -- 7\nSELECT sell(3, 1);      -- ERROR:  Товара 3 не хватает\n```\nСтруктура всегда одна: `DECLARE` — переменные, `BEGIN` — действия, `END`. Здесь `BEGIN` — просто начало блока, а **не** начало транзакции. Присваивание пишут `:=`, каждая команда заканчивается точкой с запятой.\n\nПолезные мелочи:\n- `SELECT price INTO v_price FROM products WHERE id = 1;` записывает значение; если строки нет, в переменной окажется `NULL`. Вариант `INTO STRICT` потребует ровно одну строку, иначе ошибка;\n- если результат не нужен, вместо `SELECT` пишут `PERFORM`;\n- давайте параметрам и переменным приставки `p_` и `v_`: когда имя переменной совпало со столбцом, будет ошибка `column reference \"id\" is ambiguous`.\n\n> Ошибка внутри функции отменяет всё, что она успела сделать: функция выполняется целиком внутри транзакции вызвавшего.\n\nРазовый код без создания функции выполняет блок `DO`. Команда `RAISE NOTICE` печатает сообщение, `%` заменяется значением:\n```sql\nDO $$\nDECLARE\n    v_total INTEGER;\nBEGIN\n    SELECT sum(stock) INTO v_total FROM products;\n    RAISE NOTICE 'Всего на складе: %', v_total;     -- NOTICE:  Всего на складе: 11\nEND;\n$$;\n```\n\n## Условия и циклы\n```sql\nCREATE FUNCTION stock_level(p_stock INTEGER) RETURNS TEXT\nLANGUAGE plpgsql IMMUTABLE\nAS $$\nBEGIN\n    IF p_stock = 0 THEN\n        RETURN 'нет';\n    ELSIF p_stock < 5 THEN\n        RETURN 'мало';\n    ELSE\n        RETURN 'достаточно';\n    END IF;\nEND;\n$$;\nSELECT name, stock_level(stock) FROM products ORDER BY id;   -- Чай | достаточно,  Кофе | мало,  Кружка | нет\n```\nОбратите внимание на написание: `ELSIF`, а не `ELSE IF`, и `END IF` с точкой с запятой.\n\nЦиклы бывают трёх видов:\n```sql\nDO $$\nDECLARE\n    r RECORD;               -- переменная для целой строки\n    n INTEGER := 100;\nBEGIN\n    FOR i IN 1..3 LOOP                                   -- по числам, обе границы входят\n        RAISE NOTICE 'шаг %', i;\n    END LOOP;\n\n    FOR r IN SELECT name, price FROM products ORDER BY id LOOP    -- по строкам запроса\n        CONTINUE WHEN r.price > 3000;                    -- пропустить\n        RAISE NOTICE '% стоит %', r.name, r.price;\n    END LOOP;\n\n    WHILE n > 30 LOOP                                    -- пока верно условие\n        n := n / 2;\n    END LOOP;\n    RAISE NOTICE 'n = %', n;\nEND;\n$$;\n-- NOTICE:  шаг 1\n-- NOTICE:  шаг 2\n-- NOTICE:  шаг 3\n-- NOTICE:  Чай стоит 1200\n-- NOTICE:  Кружка стоит 2000\n-- NOTICE:  n = 25\n```\nВыйти из цикла — `EXIT;` или `EXIT WHEN условие;`.\n\n> Цикл по строкам с `UPDATE` внутри почти всегда можно заменить одной командой `UPDATE`, и она будет в десятки раз быстрее. Цикл — последнее средство.\n\n### Динамический запрос\nЕсли имя таблицы известно только при выполнении, запрос собирают строкой и запускают через `EXECUTE`. Правила те же, что в программе: имена — через `format` с `%I`, значения — отдельно через `USING`:\n```sql\nCREATE FUNCTION rows_in(p_table TEXT, p_min_id INTEGER) RETURNS BIGINT\nLANGUAGE plpgsql STABLE\nAS $$\nDECLARE v_count BIGINT;\nBEGIN\n    EXECUTE format('SELECT count(*) FROM %I WHERE id >= $1', p_table) INTO v_count USING p_min_id;\n    RETURN v_count;\nEND;\n$$;\nSELECT rows_in('products', 2);     -- 2\n```\nСклейка `'... FROM ' || p_table` — это та же SQL-инъекция, только внутри базы.\n\n## Исключения\nБлок может поймать ошибку, как `try/except` в Python:\n```sql\nCREATE FUNCTION try_sell(p_product INTEGER, p_qty INTEGER) RETURNS TEXT\nLANGUAGE plpgsql\nAS $$\nBEGIN\n    INSERT INTO sales (product_id, qty) VALUES (p_product, p_qty);\n    UPDATE products SET stock = stock - p_qty WHERE id = p_product;\n    RETURN 'продано';\nEXCEPTION\n    WHEN check_violation THEN\n        RETURN 'не хватает товара';\n    WHEN foreign_key_violation THEN\n        RETURN 'нет такого товара';\nEND;\n$$;\nSELECT try_sell(2, 1);      -- продано\nSELECT try_sell(2, 100);    -- не хватает товара\nSELECT try_sell(99, 1);     -- нет такого товара\nSELECT count(*) FROM sales; -- 2   (продажа чая и одного кофе)\n```\nПри ошибке отменяется **всё, что сделал этот блок** до раздела `EXCEPTION`: вставка в `sales` для неудачных попыток не сохранилась. Для этого база ставит скрытую точку сохранения, поэтому блоки с `EXCEPTION` дороже обычных.\n\nНе пишите `WHEN OTHERS THEN NULL;` — так ошибки исчезают бесследно. Если ловите всё, хотя бы сообщите о проблеме и бросьте ошибку дальше командой `RAISE;`.\n\nСвою ошибку снабжают кодом, чтобы программа узнала её по коду, а не по тексту:\n```sql\nDO $$\nBEGIN\n    RAISE EXCEPTION 'Лимит превышен' USING ERRCODE = 'P0001', HINT = 'Уменьшите количество';\nEND;\n$$;\n-- ERROR:  Лимит превышен\n-- HINT:  Уменьшите количество\n```\n\n## Процедуры\n**Процедура** ничего не возвращает через `RETURNS`, вызывается командой `CALL` и, в отличие от функции, может делать `COMMIT` внутри. Это нужно для больших работ по частям:\n```sql\nCREATE PROCEDURE delete_old_sales(p_max_id INTEGER, p_batch INTEGER)\nLANGUAGE plpgsql\nAS $$\nDECLARE v_deleted INTEGER;\nBEGIN\n    LOOP\n        DELETE FROM sales WHERE id IN (SELECT id FROM sales WHERE id <= p_max_id LIMIT p_batch);\n        GET DIAGNOSTICS v_deleted = ROW_COUNT;     -- сколько строк удалено\n        EXIT WHEN v_deleted = 0;\n        COMMIT;                                    -- блокировки сняты, мусор можно убирать\n    END LOOP;\nEND;\n$$;\nCALL delete_old_sales(1, 1000);\n```\nВызывать такую процедуру внутри своего `BEGIN ... COMMIT` нельзя.\n\n## Триггеры\n**Триггер** — функция, которую база запускает сама при `INSERT`, `UPDATE` или `DELETE`. Создают его в два шага: функция с типом `RETURNS trigger`, затем сам триггер.\n\nВнутри доступны особые переменные: `NEW` — новая строка, `OLD` — старая, `TG_OP` — вид операции (`'INSERT'`, `'UPDATE'`, `'DELETE'`), `TG_TABLE_NAME` — имя таблицы.\n\n### BEFORE: поправить или отклонить\n```sql\nCREATE FUNCTION touch_updated_at() RETURNS trigger\nLANGUAGE plpgsql\nAS $$\nBEGIN\n    NEW.name := trim(NEW.name);\n    NEW.updated_at := now();\n    RETURN NEW;               -- именно эта строка будет записана\nEND;\n$$;\n\nCREATE TRIGGER products_touch\nBEFORE INSERT OR UPDATE ON products\nFOR EACH ROW EXECUTE FUNCTION touch_updated_at();\n\nINSERT INTO products (name, price) VALUES ('  Сахар ', 800) RETURNING name;    -- Сахар\n```\nВ `BEFORE`-триггере важно, что он вернёт: `RETURN NEW` — записать, `RETURN NULL` — **молча пропустить** строку. Забыли `RETURN` — получите ошибку. Для `DELETE` возвращают `OLD`.\n\n### AFTER: отреагировать\n`AFTER`-триггер запускается, когда строка уже записана. Менять её поздно, зато можно вести журнал или обновлять другую таблицу. Возвращаемое значение не используется, пишут `RETURN NULL`.\n\nДругие свойства:\n- `FOR EACH ROW` — для каждой строки, `FOR EACH STATEMENT` — один раз на команду;\n- `WHEN (условие)` — запускать только при условии;\n- `UPDATE OF price` — только если в команде упомянут этот столбец;\n- несколько триггеров одного вида выполняются **по алфавиту** имён.\n\n## Журнал изменений\nСоберём всё вместе: запишем каждое изменение цены.\n```sql\nCREATE TABLE audit_log (\n    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    table_name TEXT NOT NULL,\n    op         TEXT NOT NULL,\n    old_row    JSONB,\n    new_row    JSONB,\n    changed_by TEXT NOT NULL DEFAULT current_user,\n    changed_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);\n\nCREATE FUNCTION write_audit() RETURNS trigger\nLANGUAGE plpgsql\nAS $$\nBEGIN\n    INSERT INTO audit_log (table_name, op, old_row, new_row)\n    VALUES (TG_TABLE_NAME, TG_OP, to_jsonb(OLD), to_jsonb(NEW));\n    RETURN NULL;\nEND;\n$$;\n\nCREATE TRIGGER products_audit\nAFTER INSERT OR UPDATE OR DELETE ON products\nFOR EACH ROW EXECUTE FUNCTION write_audit();\n\nUPDATE products SET price = 1300 WHERE id = 1;\nDELETE FROM products WHERE name = 'Сахар';\nSELECT op, old_row ->> 'price' AS old_price, new_row ->> 'price' AS new_price FROM audit_log ORDER BY id;\n--    op   | old_price | new_price\n-- --------+-----------+-----------\n--  UPDATE | 1200      | 1300\n--  DELETE | 800       |\n```\nФункция не знает имён столбцов, поэтому её можно повесить на любую таблицу. Функция `to_jsonb` превращает всю строку в документ; при вставке `OLD` пуст, при удалении пуст `NEW`.\n\nЧтобы не писать в журнал пустые изменения, для `UPDATE` делают отдельный триггер с условием `WHEN (OLD.* IS DISTINCT FROM NEW.*)`. Сравнение `IS DISTINCT FROM` похоже на `<>`, но правильно работает с `NULL`.\n\n### Осторожно с триггерами\n- Триггер невидим в коде программы: новый человек долго ищет, «кто меняет столбец». Документируйте.\n- `UPDATE` миллиона строк запустит миллион вызовов.\n- Триггер, который меняет свою же таблицу, может вызвать сам себя бесконечно. База остановит его ошибкой `stack depth limit exceeded`.\n\n## Итоги\n- SQL-функция — запрос с именем; `IMMUTABLE`, `STABLE`, `VOLATILE` описывают её поведение.\n- PL/pgSQL: `DECLARE`, `BEGIN`, `END`; `INTO` и `FOUND`; `ELSIF`; циклы `FOR`, `WHILE`.\n- Имена в динамическом SQL — `format('%I')`, значения — `USING`.\n- `EXCEPTION` отменяет сделанное в блоке; не глотайте `OTHERS`.\n- Процедуру вызывают через `CALL`, внутри можно `COMMIT`.\n- `BEFORE` меняет или отклоняет строку, `AFTER` ведёт журнал.",
  "tasks": [
   {
    "q": "Напишите функцию на языке SQL, которая добавляет к цене налог.\n\nЧто нужно написать:\nОдну команду CREATE FUNCTION (можно с OR REPLACE): имя add_tax, один параметр price типа INTEGER, результат INTEGER, язык sql, пометка IMMUTABLE. Тело вычисляет выражение price + price * 12 / 100 (запишите его именно так).",
    "lang": "text",
    "starter": "",
    "solution": "CREATE FUNCTION add_tax(price INTEGER)\nRETURNS INTEGER\nLANGUAGE sql IMMUTABLE\nAS $$\n    SELECT price + price * 12 / 100;\n$$;",
    "method": "Результат зависит только от аргумента, поэтому функция неизменяемая и подойдёт даже для индекса. Порядок слов LANGUAGE, IMMUTABLE и AS не важен. С версии 14 можно короче: ... IMMUTABLE RETURN price + price * 12 / 100;",
    "tests": [
     {
      "check": "has(/^\\s*create\\s+(or\\s+replace\\s+)?function\\s+(public\\.)?add_tax\\s*\\(\\s*(in\\s+)?price\\s+(integer|int4?)\\s*\\)\\s*returns\\s+(integer|int4?)\\s/i)",
      "label": "Функция add_tax с параметром price и результатом INTEGER"
     },
     {
      "check": "has(/\\slanguage\\s+'?sql'?(\\s|;|$)/i)&&has(/\\simmutable(\\s|;|$)/i)",
      "label": "Язык sql и пометка IMMUTABLE"
     },
     {
      "check": "has(/(\\$(\\w*)\\$\\s*select\\s+price\\s*\\+\\s*price\\s*\\*\\s*12\\s*\\/\\s*100\\s*;?\\s*\\$\\2\\$|'\\s*select\\s+price\\s*\\+\\s*price\\s*\\*\\s*12\\s*\\/\\s*100\\s*;?\\s*'|\\sreturn\\s+price\\s*\\+\\s*price\\s*\\*\\s*12\\s*\\/\\s*100)/i)",
      "label": "В теле вычисляется price + price * 12 / 100"
     }
    ]
   },
   {
    "q": "Смоделируйте триггер BEFORE INSERT. Он убирает пробелы по краям почты и переводит её в нижний регистр. Если почта пустая, триггер возвращает NULL и строка пропускается. Если в почте нет знака «@», он вызывает исключение, и отменяется вся вставка.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100). Далее n строк — почта в каждой вставляемой строке (может быть пустой или из одних пробелов).\n\nВыходные данные:\nЕсли исключения не было — записанные адреса по одному в строке, а затем строка «INSERT 0 X», где X — число записанных строк. Если было — только одна строка «ERROR: неверная почта АДРЕС» с первым неверным адресом (после обработки).",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nstored = []\nerror = None\nfor _ in range(n):\n    email = input().strip().lower()\n    if email == \"\":\n        continue\n    if \"@\" not in email:\n        if error is None:\n            error = email\n        continue\n    stored.append(email)\n\nif error is not None:\n    print(\"ERROR: неверная почта\", error)\nelse:\n    for email in stored:\n        print(email)\n    print(\"INSERT 0\", len(stored))",
    "method": "RETURN NULL пропускает одну строку, а RAISE EXCEPTION отменяет всю команду, даже строки, которые уже прошли проверку. Поэтому печатать адреса сразу нельзя: сначала нужно узнать, что ошибок нет.",
    "tests": [
     {
      "input": "3\n  Anna@Mail.kz\n\nboris@mail.kz",
      "expected": "anna@mail.kz\nboris@mail.kz\nINSERT 0 2"
     },
     {
      "input": "3\nanna@mail.kz\n Boris.mail.kz\nnobody",
      "expected": "ERROR: неверная почта boris.mail.kz"
     },
     {
      "input": "2\n\n A@B.kz",
      "expected": "a@b.kz\nINSERT 0 1"
     }
    ]
   },
   {
    "q": "Триггер записывал в журнал каждое изменение цены. Составьте отчёт по журналу: сколько раз менялась цена товара и какой она стала в итоге.\n\nТаблицы:\nprice_log — журнал: id (целое число, растёт со временем), product (текст), old_price (целое число), new_price (целое число).\n\nВыходные данные:\nСтолбцы: product, число изменений, первая старая цена, последняя новая цена. Одна строка на товар, порядок: по product.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT f.product, c.cnt, f.old_price, l.new_price\nFROM (SELECT product, COUNT(*) AS cnt, MIN(id) AS first_id, MAX(id) AS last_id\n      FROM price_log\n      GROUP BY product) AS c\nJOIN price_log AS f ON f.id = c.first_id\nJOIN price_log AS l ON l.id = c.last_id\nORDER BY f.product;",
    "method": "Подзапрос находит для каждого товара номера первой и последней записи. Затем журнал присоединяется дважды: один раз для старой цены, второй — для новой. Можно решить и оконными функциями FIRST_VALUE и ROW_NUMBER.",
    "tests": [
     {
      "setup": "CREATE TABLE price_log (id INTEGER PRIMARY KEY, product TEXT, old_price INTEGER, new_price INTEGER);\nINSERT INTO price_log VALUES (1, 'Чай', 100, 120), (2, 'Кофе', 300, 280), (3, 'Чай', 120, 110), (4, 'Чай', 110, 150);",
      "expected": "Кофе|1|300|280\nЧай|3|100|150"
     },
     {
      "setup": "CREATE TABLE price_log (id INTEGER PRIMARY KEY, product TEXT, old_price INTEGER, new_price INTEGER);\nINSERT INTO price_log VALUES (7, 'Мыло', 50, 55);",
      "expected": "Мыло|1|50|55"
     },
     {
      "setup": "CREATE TABLE price_log (id INTEGER PRIMARY KEY, product TEXT, old_price INTEGER, new_price INTEGER);\nINSERT INTO price_log VALUES (12, 'Сок', 90, 80), (10, 'Сок', 100, 95), (11, 'Сок', 95, 90);",
      "expected": "Сок|3|100|80"
     }
    ]
   },
   {
    "q": "Допишите функцию PL/pgSQL, которая по сумме заказа возвращает процент скидки.\n\nЧто нужно написать:\nФункцию целиком. Вместо комментария поставьте условие: если p_total не меньше 10000 — вернуть 10; иначе если не меньше 5000 — вернуть 5; иначе вернуть 0. Используйте одну конструкцию IF.",
    "lang": "text",
    "starter": "CREATE FUNCTION discount(p_total INTEGER) RETURNS INTEGER\nLANGUAGE plpgsql IMMUTABLE\nAS $$\nBEGIN\n    -- ваш код\nEND;\n$$;",
    "solution": "CREATE FUNCTION discount(p_total INTEGER) RETURNS INTEGER\nLANGUAGE plpgsql IMMUTABLE\nAS $$\nBEGIN\n    IF p_total >= 10000 THEN\n        RETURN 10;\n    ELSIF p_total >= 5000 THEN\n        RETURN 5;\n    ELSE\n        RETURN 0;\n    END IF;\nEND;\n$$;",
    "method": "Большая граница проверяется первой, иначе сумма 20000 получила бы 5%. Ветка «иначе если» пишется одним словом ELSIF (допустимо и ELSEIF), а конструкция закрывается END IF с точкой с запятой.",
    "tests": [
     {
      "check": "has(/begin\\s+(--[^\\n]*\\n\\s*)?if\\s*\\(?\\s*(p_total\\s*>=\\s*10000|p_total\\s*>\\s*9999|10000\\s*<=\\s*p_total)\\s*\\)?\\s*then\\s+return\\s*\\(?\\s*10\\s*\\)?\\s*;/i)",
      "label": "Первое условие: от 10000 возвращается 10"
     },
     {
      "check": "has(/;\\s*els(e)?if\\s*\\(?\\s*(p_total\\s*>=\\s*5000|p_total\\s*>\\s*4999|5000\\s*<=\\s*p_total)\\s*\\)?\\s*then\\s+return\\s*\\(?\\s*5\\s*\\)?\\s*;/i)",
      "label": "Второе условие через ELSIF: от 5000 возвращается 5"
     },
     {
      "check": "has(/;\\s*else\\s+return\\s*\\(?\\s*0\\s*\\)?\\s*;\\s*end\\s+if\\s*;\\s*end\\s*;?\\s*\\$\\$/i)",
      "label": "Иначе 0, условие и функция закрыты"
     }
    ]
   },
   {
    "q": "Смоделируйте загрузку с обработкой исключений. Каждая строка вставляется в своём блоке BEGIN ... EXCEPTION. Нарушение CHECK (остаток меньше 0) и нарушение уникальности (товар уже есть) записываются в отчёт, а остальные строки сохраняются. Сначала проверяется CHECK, потом уникальность.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100). Далее n строк «название остаток»: название без пробелов и целое число.\n\nВыходные данные:\nДля каждой плохой строки — «строка N: check_violation» или «строка N: unique_violation» (N с 1). Последняя строка — «Загружено: X, ошибок: Y».",
    "lang": "python",
    "starter": "",
    "solution": "class CheckViolation(Exception):\n    pass\n\n\nclass UniqueViolation(Exception):\n    pass\n\n\ntable = {}\n\n\ndef insert(name, stock):\n    if stock < 0:\n        raise CheckViolation\n    if name in table:\n        raise UniqueViolation\n    table[name] = stock\n\n\nn = int(input())\nerrors = 0\nfor number in range(1, n + 1):\n    name, stock = input().split()\n    try:\n        insert(name, int(stock))\n    except CheckViolation:\n        errors += 1\n        print(f\"строка {number}: check_violation\")\n    except UniqueViolation:\n        errors += 1\n        print(f\"строка {number}: unique_violation\")\nprint(f\"Загружено: {len(table)}, ошибок: {errors}\")",
    "method": "Каждый вид ошибки ловим отдельно, как ветками WHEN в PL/pgSQL. Общий except без имени скрыл бы и настоящие поломки. В базе у каждого такого блока своя точка сохранения, поэтому неудачная строка не портит удачные.",
    "tests": [
     {
      "input": "4\nчай 10\nкофе -1\nчай 5\nсахар 0",
      "expected": "строка 2: check_violation\nстрока 3: unique_violation\nЗагружено: 2, ошибок: 2"
     },
     {
      "input": "1\nмыло 3",
      "expected": "Загружено: 1, ошибок: 0"
     },
     {
      "input": "3\nсок 1\nсок -5\nсок 2",
      "expected": "строка 2: check_violation\nстрока 3: unique_violation\nЗагружено: 1, ошибок: 2"
     }
    ]
   },
   {
    "q": "Функция log_price() с типом RETURNS trigger уже создана. Подключите её так, чтобы журнал пополнялся только при настоящем изменении цены.\n\nЧто нужно написать:\nОдну команду CREATE TRIGGER: имя products_price_log, после UPDATE на таблице products, для каждой строки, с условием WHEN: старая цена price отличается от новой (сравнение через IS DISTINCT FROM), выполнить функцию log_price.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE TRIGGER products_price_log\nAFTER UPDATE ON products\nFOR EACH ROW\nWHEN (OLD.price IS DISTINCT FROM NEW.price)\nEXECUTE FUNCTION log_price();",
    "method": "Для журнала берут AFTER: в этот момент строка уже точно записана. Условие WHEN проверяется до вызова функции, поэтому обновления других столбцов почти ничего не стоят. IS DISTINCT FROM верно сравнивает и NULL.",
    "tests": [
     {
      "check": "has(/^\\s*create\\s+(or\\s+replace\\s+)?trigger\\s+products_price_log\\s+after\\s+update\\s+(of\\s+price\\s+)?on\\s+(public\\.)?products\\s/i)",
      "label": "Триггер products_price_log: после UPDATE на products"
     },
     {
      "check": "has(/\\sfor\\s+(each\\s+)?row\\s+when\\s*\\(+\\s*(old\\.price\\s+is\\s+distinct\\s+from\\s+new\\.price|new\\.price\\s+is\\s+distinct\\s+from\\s+old\\.price)\\s*\\)+/i)",
      "label": "Для каждой строки, при изменении цены"
     },
     {
      "check": "has(/\\)\\s*execute\\s+(function|procedure)\\s+(public\\.)?log_price\\s*\\(\\s*\\)\\s*;?\\s*$/i)",
      "label": "Выполняется функция log_price()"
     }
    ]
   },
   {
    "q": "Функция журнала хранит старую и новую строку в JSON. Для отчёта нужно показать только изменившиеся поля.\n\nВходные данные:\nДве строки: JSON-объект старой строки и JSON-объект новой строки. Наборы ключей могут отличаться. Значения — строки, целые числа или null.\n\nВыходные данные:\nПо одной строке на изменившееся поле, поля по алфавиту: «поле: старое -> новое», значения в формате JSON (json.dumps с ensure_ascii=False). Если поля в одной из строк нет, вместо значения — знак «-». Если изменений нет — «без изменений».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nold = json.loads(input())\nnew = json.loads(input())\n\n\ndef show(row, key):\n    if key not in row:\n        return \"-\"\n    return json.dumps(row[key], ensure_ascii=False)\n\n\nchanged = False\nfor key in sorted(set(old) | set(new)):\n    before = show(old, key)\n    after = show(new, key)\n    if before != after:\n        print(f\"{key}: {before} -> {after}\")\n        changed = True\nif not changed:\n    print(\"без изменений\")",
    "method": "Отсутствие ключа и значение null — разные вещи, поэтому сначала проверяем наличие ключа. Сравниваем уже готовые записи: так строка «5» и число 5 считаются разными, как и в базе. Знак «-» спутать со строкой нельзя: строка в JSON всегда в кавычках.",
    "tests": [
     {
      "input": "{\"id\": 1, \"name\": \"Чай\", \"price\": 1200}\n{\"id\": 1, \"name\": \"Чай\", \"price\": 1300}",
      "expected": "price: 1200 -> 1300"
     },
     {
      "input": "{\"id\": 2, \"note\": null}\n{\"id\": 2, \"note\": \"хит\", \"stock\": 5}",
      "expected": "note: null -> \"хит\"\nstock: - -> 5"
     },
     {
      "input": "{\"id\": 3}\n{\"id\": 3}",
      "expected": "без изменений"
     }
    ]
   },
   {
    "q": "Функция-триггер должна запрещать удаление оплаченных заказов.\n\nЧто нужно написать:\nФункцию целиком: CREATE FUNCTION protect_paid() с типом RETURNS trigger на языке plpgsql. В теле: если OLD.status равен paid — вызвать исключение с любым текстом; затем вернуть OLD, чтобы остальные заказы удалялись. Сам триггер создавать не нужно.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE FUNCTION protect_paid() RETURNS trigger\nLANGUAGE plpgsql\nAS $$\nBEGIN\n    IF OLD.status = 'paid' THEN\n        RAISE EXCEPTION 'Оплаченный заказ % удалять нельзя', OLD.id;\n    END IF;\n    RETURN OLD;\nEND;\n$$;",
    "method": "При DELETE новой строки нет, поэтому работаем с OLD и её же возвращаем. Если вернуть NEW, получится NULL, и BEFORE-триггер молча не удалит ни одного заказа. Исключение отменяет всю команду DELETE.",
    "tests": [
     {
      "check": "has(/^\\s*create\\s+(or\\s+replace\\s+)?function\\s+(public\\.)?protect_paid\\s*\\(\\s*\\)\\s*returns\\s+trigger\\s/i)&&has(/\\slanguage\\s+'?plpgsql'?(\\s|;|$)/i)",
      "label": "Функция protect_paid() RETURNS trigger на plpgsql"
     },
     {
      "check": "has(/begin\\s+if\\s*\\(?\\s*old\\.status\\s*=\\s*'paid'\\s*\\)?\\s*then\\s+raise\\s+(exception\\s+)?'[^']*'[^;]*;\\s*end\\s+if\\s*;/i)&&!has(/raise\\s+(notice|warning|info|log|debug)/i)&&has(/'paid'/)",
      "label": "Исключение, если OLD.status = 'paid'"
     },
     {
      "check": "has(/end\\s+if\\s*;\\s*return\\s+old\\s*;\\s*end\\s*;?\\s*\\$/i)",
      "label": "После проверки возвращается OLD"
     }
    ]
   },
   {
    "q": "На таблице несколько триггеров BEFORE UPDATE. Они выполняются по алфавиту имён, и каждый получает цену, которую вернул предыдущий. Триггер вида guard вместо изменения проверяет цену: если она меньше указанного числа, строка пропускается и остальные триггеры не запускаются.\n\nВходные данные:\nПервая строка — целое число: новая цена. Вторая строка — целое число n (от 0 до 20). Далее n строк «имя действие число»: действие — add (прибавить), sub (вычесть) или guard; имена разные, из строчных латинских букв и цифр.\n\nВыходные данные:\nОдна строка: «записано ЦЕНА» или «пропущено триггером ИМЯ».",
    "lang": "python",
    "starter": "",
    "solution": "price = int(input())\nn = int(input())\ntriggers = [input().split() for _ in range(n)]\ntriggers.sort()\n\nstopped = None\nfor name, action, number in triggers:\n    number = int(number)\n    if action == \"add\":\n        price += number\n    elif action == \"sub\":\n        price -= number\n    elif price < number:\n        stopped = name\n        break\n\nif stopped is None:\n    print(\"записано\", price)\nelse:\n    print(\"пропущено триггером\", stopped)",
    "method": "Сортировка списков сравнивает их по первому элементу, то есть по имени триггера; имена разные, поэтому до остальных элементов дело не дойдёт. Порядок создания не важен. Из-за этого правила имена часто начинают с чисел: a10, a20. Обратите внимание на первый и второй примеры: действия одинаковы, а результат разный.",
    "tests": [
     {
      "input": "100\n3\nc guard 90\nb sub 20\na add 5",
      "expected": "пропущено триггером c"
     },
     {
      "input": "100\n3\na guard 90\nb sub 20\nc add 5",
      "expected": "записано 85"
     },
     {
      "input": "50\n0",
      "expected": "записано 50"
     }
    ]
   },
   {
    "q": "Восстановите состояние таблицы на прошлый момент по журналу, который вёл триггер.\n\nТаблицы:\naudit — журнал: id (целое число, порядок событий), op (текст: INSERT, UPDATE или DELETE), product_id (целое число), new_price (целое число; для DELETE — NULL), day (текст в виде ГГГГ-ММ-ДД, не убывает с ростом id).\nmoment — одна строка: day (текст ГГГГ-ММ-ДД).\n\nВыходные данные:\nСтолбцы: product_id, цена. Товары, которые существовали в конце указанного дня, и их цена на тот момент. Порядок: по product_id. В каждом примере есть хотя бы один такой товар.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT product_id, new_price\nFROM (\n    SELECT product_id, op, new_price,\n           ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY id DESC) AS rn\n    FROM audit\n    WHERE day <= (SELECT day FROM moment)\n) AS last_events\nWHERE rn = 1 AND op <> 'DELETE'\nORDER BY product_id;",
    "method": "Сначала отбрасываем всё, что случилось позже, затем для каждого товара берём последнее событие. Если это удаление, товара на тот момент не было. Условие на op нельзя перенести внутрь подзапроса: тогда последним стало бы событие перед удалением, и товар «ожил» бы.",
    "tests": [
     {
      "setup": "CREATE TABLE audit (id INTEGER PRIMARY KEY, op TEXT, product_id INTEGER, new_price INTEGER, day TEXT);\nCREATE TABLE moment (day TEXT);\nINSERT INTO audit VALUES (1, 'INSERT', 1, 100, '2025-01-01'), (2, 'INSERT', 2, 200, '2025-01-02'), (3, 'UPDATE', 1, 150, '2025-01-03'), (4, 'DELETE', 2, NULL, '2025-01-04'), (5, 'UPDATE', 1, 170, '2025-01-05');\nINSERT INTO moment VALUES ('2025-01-03');",
      "expected": "1|150\n2|200"
     },
     {
      "setup": "CREATE TABLE audit (id INTEGER PRIMARY KEY, op TEXT, product_id INTEGER, new_price INTEGER, day TEXT);\nCREATE TABLE moment (day TEXT);\nINSERT INTO audit VALUES (1, 'INSERT', 1, 100, '2025-01-01'), (2, 'INSERT', 2, 200, '2025-01-02'), (3, 'UPDATE', 1, 150, '2025-01-03'), (4, 'DELETE', 2, NULL, '2025-01-04'), (5, 'UPDATE', 1, 170, '2025-01-05');\nINSERT INTO moment VALUES ('2025-01-10');",
      "expected": "1|170"
     },
     {
      "setup": "CREATE TABLE audit (id INTEGER PRIMARY KEY, op TEXT, product_id INTEGER, new_price INTEGER, day TEXT);\nCREATE TABLE moment (day TEXT);\nINSERT INTO audit VALUES (1, 'INSERT', 7, 10, '2025-02-01'), (2, 'DELETE', 7, NULL, '2025-02-01'), (3, 'INSERT', 7, 30, '2025-02-01'), (4, 'INSERT', 8, 5, '2025-02-02');\nINSERT INTO moment VALUES ('2025-02-01');",
      "expected": "7|30"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какую пометку дать функции, которая читает таблицу, но ничего не меняет?",
    "o": [
     "STABLE",
     "IMMUTABLE",
     "VOLATILE STRICT",
     "PARALLEL"
    ],
    "a": 0,
    "e": "Результат зависит от данных в таблице, но в пределах одного запроса постоянен. IMMUTABLE — только для чистых вычислений."
   },
   {
    "q": "Что означает BEGIN внутри тела функции PL/pgSQL?",
    "o": [
     "Начало блока с командами",
     "Начало новой транзакции",
     "Точку сохранения для отката",
     "Начало раздела с переменными"
    ],
    "a": 0,
    "e": "Транзакцией управляет тот, кто вызвал функцию. Переменные объявляют выше, в DECLARE."
   },
   {
    "q": "Как узнать внутри функции, затронул ли последний UPDATE хотя бы одну строку?",
    "o": [
     "По переменной TG_OP",
     "По результату функции now()",
     "По записи OLD.id",
     "По переменной FOUND"
    ],
    "a": 3,
    "e": "FOUND истинна, если команда нашла или изменила строки. Точное число даёт GET DIAGNOSTICS."
   },
   {
    "q": "Что произойдёт, если BEFORE INSERT триггер строки вернёт NULL?",
    "o": [
     "Во все столбцы запишется NULL",
     "Вся транзакция будет отменена",
     "Эта строка молча не будет вставлена",
     "База сообщит об ошибке в триггере"
    ],
    "a": 2,
    "e": "RETURN NULL пропускает строку без ошибки. Чтобы отказать явно, используют RAISE EXCEPTION."
   },
   {
    "q": "Какой триггер выбрать для журнала изменений?",
    "o": [
     "BEFORE UPDATE FOR EACH STATEMENT",
     "AFTER INSERT OR UPDATE OR DELETE FOR EACH ROW",
     "BEFORE SELECT FOR EACH ROW",
     "AFTER TRUNCATE FOR EACH ROW"
    ],
    "a": 1,
    "e": "AFTER запускается, когда строка точно записана, а FOR EACH ROW даёт доступ к OLD и NEW."
   },
   {
    "q": "Что доступно в триггере при удалении строки?",
    "o": [
     "OLD заполнена, NEW пуста",
     "NEW заполнена, OLD пуста",
     "Заполнены и OLD, и NEW",
     "Обе пусты, есть только TG_OP"
    ],
    "a": 0,
    "e": "При DELETE новой строки не бывает, поэтому работают с OLD и возвращают OLD."
   },
   {
    "q": "Чем процедура отличается от функции?",
    "o": [
     "Процедура может делать COMMIT и вызывается через CALL",
     "Процедуру можно вызвать в SELECT",
     "Процедура пишется только на языке SQL",
     "Процедура выполняется быстрее функции"
    ],
    "a": 0,
    "e": "Функция всегда работает внутри транзакции вызвавшего и завершить её не может."
   },
   {
    "q": "Как безопасно подставить имя таблицы в динамический запрос?",
    "o": [
     "Использовать format с меткой %I",
     "Склеить строки оператором ||",
     "Передать имя через USING как $1",
     "Взять имя в одинарные кавычки"
    ],
    "a": 0,
    "e": "%I правильно закрывает имя кавычками. USING подходит для значений, но не для имён."
   },
   {
    "q": "Почему опасна ветка WHEN OTHERS THEN NULL?",
    "o": [
     "Она останавливает работу всего сервера",
     "Она запускает функцию повторно",
     "Она отключает все триггеры таблицы",
     "Она скрывает любые ошибки, и о них никто не узнает"
    ],
    "a": 3,
    "e": "Данные молча не запишутся. Ловите конкретные ошибки или пробрасывайте их дальше через RAISE."
   },
   {
    "q": "На таблице два триггера BEFORE UPDATE: z_check и a_fix. Какой выполнится первым?",
    "o": [
     "a_fix, потому что порядок алфавитный",
     "z_check, если он создан раньше",
     "Порядок каждый раз случайный",
     "Они выполнятся одновременно"
    ],
    "a": 0,
    "e": "Триггеры одного вида запускаются по алфавиту имён, порядок создания не важен."
   }
  ]
 }
]);
