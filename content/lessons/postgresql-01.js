addLessons("postgresql", [
 {
  "id": "pg-1",
  "body": "Это первый урок курса PostgreSQL. Мы разберёмся, что такое PostgreSQL и чем он отличается от других СУБД, как он устроен (кластер, базы, схемы, роли), научимся подключаться через консольный клиент `psql`, пользоваться его мета-командами, создадим первую базу и таблицу и вставим данные с `RETURNING`.\n\nВ автопроверяемых задачах SQL выполняется в SQLite, поэтому в них используется SQL, который одинаково работает и в PostgreSQL, и в SQLite. Особенности PostgreSQL (`SERIAL`, мета-команды `psql`, правила имён) мы моделируем небольшими программами на Python, а настоящие команды для PostgreSQL приведены в теории и в задачах без автопроверки.\n\n## Что такое PostgreSQL\n**PostgreSQL** (произносится «пост-грес-кью-эль», коротко — «Postgres») — открытая объектно-реляционная система управления базами данных. Проект вырос из университетской разработки POSTGRES в Беркли (1986), с 1996 года развивается сообществом под свободной лицензией. Новая основная версия выходит раз в год (16, 17, 18…), каждая поддерживается пять лет.\n\nЗа что его выбирают:\n- **надёжность**: полная поддержка транзакций ACID, журнал предзаписи (WAL), восстановление после сбоев;\n- **строгость**: данные проверяются по типам и ограничениям, неверная дата или слишком длинная строка вызовут ошибку, а не будут молча «подправлены»;\n- **соответствие стандарту SQL**: оконные функции, CTE, `MERGE`, `FILTER`, `LATERAL`;\n- **богатые типы**: `JSONB`, массивы, `UUID`, диапазоны, сетевые адреса, геометрия;\n- **расширяемость**: свои типы, функции, индексы и расширения — PostGIS (карты), pg_trgm (нечёткий поиск), pgvector (векторы для ИИ), TimescaleDB (временные ряды);\n- **MVCC** — многоверсионность: читатели не блокируют писателей, и наоборот.\n\nЧем отличается от соседей:\n- **SQLite** — встраиваемая библиотека: база — один файл, нет сервера и пользователей. Отлично для приложений и тестов, но не для сотен одновременных пишущих клиентов;\n- **MySQL** — тоже клиент-серверная СУБД; исторически проще и быстрее на простых запросах, PostgreSQL строже и богаче возможностями;\n- **PostgreSQL** — универсальный выбор по умолчанию для веб-приложений, аналитики и сложных данных.\n\n## Клиент-серверная архитектура\nPostgreSQL работает как **сервер**: отдельный процесс `postgres` слушает сетевой порт **5432**. Клиенты (`psql`, программа на Python, графический клиент pgAdmin или DBeaver) подключаются к нему и отправляют SQL-запросы.\n\nДля каждого подключения сервер запускает отдельный процесс. Поэтому подключение — дорогая операция, и в приложениях используют **пулы соединений**.\n\nИерархия объектов:\n- **кластер** — один запущенный сервер со своим каталогом данных; в нём несколько баз;\n- **база данных** — изолированный набор данных; один запрос работает внутри одной базы;\n- **схема** — «папка» внутри базы для таблиц, функций, представлений; по умолчанию — `public`;\n- **таблица** и другие объекты — внутри схемы.\n\nПолное имя таблицы — `схема.таблица`, например `public.students` или `billing.invoices`. Если схема не указана, PostgreSQL ищет таблицу по списку `search_path` (обычно `\"$user\", public`).\n\n**Роли** — это пользователи и группы. Роль `postgres` создаётся при установке и является суперпользователем. Для приложений заводят отдельные роли с минимальными правами.\n\n## Установка и запуск\nСамый быстрый способ попробовать — Docker:\n\n```bash\ndocker run -d --name pg -e POSTGRES_PASSWORD=secret -p 5432:5432 postgres:17\ndocker exec -it pg psql -U postgres\n```\n\nНа Ubuntu: `sudo apt install postgresql`, затем `sudo -u postgres psql`. На Windows и macOS есть установщики с сайта проекта (в комплекте psql и pgAdmin).\n\n## Подключение через psql\n`psql` — консольный клиент PostgreSQL. Основные параметры:\n\n```bash\npsql -h localhost -p 5432 -U postgres -d school\n# -h  хост (по умолчанию локальный сокет или localhost)\n# -p  порт (по умолчанию 5432)\n# -U  имя роли (по умолчанию — имя пользователя ОС)\n# -d  база данных (по умолчанию — с тем же именем, что и роль)\n```\n\nТо же можно записать одной строкой подключения (URI) — такой формат используют и библиотеки Python:\n\n```bash\npsql \"postgresql://postgres:secret@localhost:5432/school\"\n```\n\nСхема URI: `postgresql://пользователь:пароль@хост:порт/база?параметры`. Любую часть можно опустить, тогда берётся значение по умолчанию. Пароль можно не писать в командной строке, а хранить в файле `~/.pgpass` или переменной `PGPASSWORD`; хост, порт, пользователя и базу — в переменных `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE`.\n\nПосле подключения появляется приглашение с именем базы:\n\n```text\nschool=#     -- # означает суперпользователя\nschool=>     -- > обычная роль\nschool-#     -- запрос не закончен, psql ждёт продолжения (нет точки с запятой)\n```\n\n> Самая частая ошибка новичка: ввести `SELECT 1` без точки с запятой и ждать результат. psql отправляет запрос на сервер только после `;`. Приглашение `school-#` подсказывает, что запрос не завершён.\n\nОшибка `FATAL: password authentication failed` означает неверный пароль, `could not connect to server` — сервер не запущен или указан не тот хост/порт, `database \"x\" does not exist` — нет такой базы.\n\n## Мета-команды psql\nКоманды, начинающиеся с обратной косой черты `\\`, выполняет сам `psql`, а не сервер. Они не требуют точки с запятой и заканчиваются концом строки.\n\n```text\n\\?            справка по мета-командам\n\\h SELECT     справка по SQL-команде\n\\l            список баз данных\n\\c school     подключиться к базе school\n\\conninfo     к чему я подключён\n\\dt           список таблиц\n\\dt+          таблицы с размером и описанием\n\\d students   структура таблицы: столбцы, типы, индексы, ограничения\n\\dn           список схем\n\\du           список ролей\n\\df           список функций\n\\x            расширенный вывод (каждый столбец на своей строке)\n\\timing       показывать время выполнения запросов\n\\i file.sql   выполнить SQL-скрипт из файла\n\\e            открыть последний запрос во внешнем редакторе\n\\q            выход\n```\n\nВывод `\\dt` выглядит так:\n\n```text\nschool=# \\dt\n          List of relations\n Schema |   Name   | Type  |  Owner\n--------+----------+-------+----------\n public | courses  | table | postgres\n public | students | table | postgres\n(2 rows)\n```\n\nЭто обычная текстовая таблица: столбцы разделены `|`, под заголовком линия из `-` и `+`, в конце — число строк. Её легко разобрать программой — так мы и сделаем в одной из задач.\n\nРасширенный режим `\\x` удобен для широких строк:\n\n```text\nschool=# \\x\nExpanded display is on.\nschool=# SELECT * FROM students WHERE id = 1;\n-[ RECORD 1 ]--------------------------\nid         | 1\nname       | Айгерим\ncreated_at | 2025-01-15 10:30:00+05\n```\n\n## Скрипты и неинтерактивный режим\npsql умеет выполнять SQL без интерактивного режима — это нужно в скриптах развёртывания и CI:\n\n```bash\npsql -d school -c \"SELECT count(*) FROM students\"     # одна команда\npsql -d school -f schema.sql                           # файл целиком\npsql -d school -v ON_ERROR_STOP=1 -f schema.sql        # остановиться на первой ошибке\npsql -d school -At -c \"SELECT name FROM students\"      # без заголовков и рамок\n```\n\nБез `ON_ERROR_STOP=1` psql при ошибке выводит сообщение и **продолжает** выполнять следующие команды файла — легко пропустить ошибку в середине длинного скрипта.\n\nВнутри файла SQL-команды разделяются точкой с запятой, а мета-команды занимают целую строку. psql сам делит текст на команды: точка с запятой внутри строки в одинарных кавычках (`'a;b'`) не завершает команду. Комментарии пишутся так: `-- до конца строки` и `/* многострочный */`.\n\n## Создаём базу данных\n```sql\nCREATE DATABASE school;\n-- CREATE DATABASE\n\\c school\n-- You are now connected to database \"school\" as user \"postgres\".\n```\n\n`CREATE DATABASE` нельзя выполнить внутри транзакции, а базу, к которой кто-то подключён, нельзя удалить (`DROP DATABASE`). Базы `template0` и `template1` — шаблоны, из которых копируются новые базы; база `postgres` создаётся при установке для служебных подключений.\n\n## Создаём таблицу\n```sql\nCREATE TABLE students (\n    id         SERIAL PRIMARY KEY,\n    name       TEXT NOT NULL,\n    age        INTEGER CHECK (age > 0),\n    email      TEXT UNIQUE,\n    created_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);\n```\n\nРазберём по столбцам:\n- `SERIAL` — целое число, которое заполняется автоматически из **последовательности** (sequence): 1, 2, 3…;\n- `PRIMARY KEY` — первичный ключ: уникален и не NULL;\n- `TEXT` — строка любой длины (в PostgreSQL это основной строковый тип);\n- `NOT NULL` — значение обязательно;\n- `CHECK (age > 0)` — проверка условия при каждой вставке и изменении;\n- `UNIQUE` — значения не повторяются (NULL может встречаться несколько раз);\n- `TIMESTAMPTZ` с `DEFAULT now()` — момент создания записи с часовым поясом.\n\nПосле создания посмотрите структуру командой `\\d students`.\n\n### SERIAL, последовательности и IDENTITY\n`SERIAL` — не настоящий тип, а сокращение. PostgreSQL создаёт последовательность `students_id_seq` и подставляет в столбец `DEFAULT nextval('students_id_seq')`. Функция `nextval` каждый раз возвращает следующее число.\n\nОсобенности последовательностей:\n- значение, выданное `nextval`, **не возвращается**, даже если транзакция откатилась или вставка упала с ошибкой — поэтому в id бывают «дыры», и это нормально;\n- если вставить строку с явным id (`INSERT ... VALUES (5, ...)`), последовательность об этом не знает: когда она дойдёт до 5, вставка упадёт с ошибкой `duplicate key value violates unique constraint`. Исправляют через `SELECT setval('students_id_seq', (SELECT max(id) FROM students));`.\n\nСовременная стандартная запись — столбец идентичности:\n\n```sql\nCREATE TABLE courses (\n    id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    title TEXT NOT NULL\n);\n```\n\n`GENERATED ALWAYS` запрещает вставлять id вручную (без специального `OVERRIDING SYSTEM VALUE`) и тем самым защищает от описанной выше ошибки. В новых проектах рекомендуют именно IDENTITY.\n\n> В SQLite похожую роль играет `INTEGER PRIMARY KEY`: если не указать id, SQLite выберет число на единицу больше максимального.\n\n## Чтение и изменение данных: SELECT, WHERE, ORDER BY, UPDATE, DELETE\nТаблица создана — теперь научимся главным командам работы с данными. Во всех примерах ниже таблица `students` со столбцами `id`, `name`, `age`, `email`, и в ней три строки:\n\n```sql\nINSERT INTO students (name, age, email) VALUES\n    ('Айгерим', 21, 'aigerim@example.com'),\n    ('Тимур', 17, NULL),\n    ('Дана', 19, 'dana@example.com');\n```\n\n### SELECT — прочитать строки\n`SELECT` («выбрать») читает данные и ничего в таблице не меняет. После него перечисляют нужные столбцы, после `FROM` — таблицу. Звёздочка `*` означает «все столбцы».\n\n```sql\nSELECT * FROM students;\n--  id |  name   | age |        email\n-- ----+---------+-----+---------------------\n--   1 | Айгерим |  21 | aigerim@example.com\n--   2 | Тимур   |  17 |\n--   3 | Дана    |  19 | dana@example.com\n\nSELECT name, age FROM students;   -- только два столбца, в указанном порядке\n```\n\nПустое место в столбце email у Тимура — это **NULL**, «значение отсутствует». Это не пустая строка и не ноль.\n\n### ORDER BY — порядок строк\nБез `ORDER BY` база **не обещает** никакого порядка: строки могут прийти как угодно. Если порядок важен, всегда пишите `ORDER BY`:\n\n```sql\nSELECT name, age FROM students ORDER BY age;          -- по возрастанию: Тимур, Дана, Айгерим\nSELECT name, age FROM students ORDER BY age DESC;     -- по убыванию: Айгерим, Дана, Тимур\nSELECT name, age FROM students ORDER BY age DESC, name;  -- при равном возрасте — по имени\n```\n\n`ASC` (по возрастанию) действует по умолчанию, `DESC` — по убыванию. Можно перечислить несколько столбцов через запятую: второй используется, когда значения первого равны.\n\n### WHERE — отбор строк\n`WHERE` оставляет только строки, для которых условие истинно. Операторы сравнения: `=`, `<>` (не равно), `<`, `>`, `<=`, `>=`. Условия объединяют словами `AND` (и) и `OR` (или). Строки пишут в одинарных кавычках.\n\n```sql\nSELECT name FROM students WHERE age >= 18 ORDER BY name;\n-- Айгерим\n-- Дана\n\nSELECT name FROM students WHERE age < 20 AND email IS NOT NULL;\n-- Дана\n```\n\nС NULL обычное сравнение не работает: `email = NULL` никогда не бывает истинным. Для проверки пишут `IS NULL` и `IS NOT NULL`:\n\n```sql\nSELECT name FROM students WHERE email IS NULL;   -- Тимур\n```\n\nПорядок частей запроса строгий: `SELECT ... FROM ... WHERE ... ORDER BY ...;`.\n\n### Псевдонимы столбцов: AS\n`AS` задаёт столбцу в результате другое имя — удобно для вычислений и красивых заголовков:\n\n```sql\nSELECT name, age + 1 AS next_age FROM students ORDER BY id;\n--   name   | next_age\n-- ---------+----------\n--  Айгерим |       22\n--  Тимур   |       18\n--  Дана    |       20\n```\n\n### UPDATE — изменить строки\n`UPDATE таблица SET столбец = новое_значение WHERE условие;` меняет значения в строках, подходящих под условие. Новое значение может вычисляться из старого:\n\n```sql\nUPDATE students SET age = age + 1 WHERE name = 'Тимур';\n-- UPDATE 1          ← psql сообщает, сколько строк изменено\nUPDATE students SET email = 'timur@example.com' WHERE id = 2;\n```\n\n### DELETE — удалить строки\n`DELETE FROM таблица WHERE условие;` удаляет подходящие строки:\n\n```sql\nDELETE FROM students WHERE age < 18;\n-- DELETE 0          ← никто не удалён: Тимуру уже 18\n```\n\n> Главная опасность: `UPDATE` или `DELETE` **без WHERE** затрагивает ВСЕ строки таблицы. Перед изменением полезно выполнить `SELECT` с тем же условием и посмотреть, какие строки попадут под удар.\n\n## Вставка данных и RETURNING\n```sql\nINSERT INTO students (name, age, email)\nVALUES ('Айгерим', 21, 'aigerim@example.com'),\n       ('Тимур', 19, 'timur@example.com')\nRETURNING id, name, created_at;\n--  id |  name   |          created_at\n-- ----+---------+-------------------------------\n--   1 | Айгерим | 2025-01-15 10:30:00.123+05\n--   2 | Тимур   | 2025-01-15 10:30:00.123+05\n-- (2 rows)\n```\n\nПредложение `RETURNING` возвращает данные вставленных строк, включая значения, сгенерированные сервером (`id`, `DEFAULT`). Не нужен отдельный `SELECT` — это и быстрее, и надёжнее (не перепутаете строку). `RETURNING` работает и с `UPDATE`, и с `DELETE`:\n\n```sql\nUPDATE students SET age = age + 1 WHERE name = 'Тимур' RETURNING id, age;\nDELETE FROM students WHERE age < 18 RETURNING name;\n```\n\n> SQLite с версии 3.35 тоже поддерживает `RETURNING`, поэтому такие запросы можно проверять в автозадачах. В MySQL его нет.\n\nПроверим результат обычной выборкой:\n\n```sql\nSELECT id, name, age FROM students ORDER BY id;\n--  id |  name   | age\n-- ----+---------+-----\n--   1 | Айгерим |  21\n--   2 | Тимур   |  19\n```\n\n## Кавычки и имена\nВ PostgreSQL строго различаются два вида кавычек:\n- **одинарные** `'...'` — строковые значения: `'Айгерим'`. Одинарная кавычка внутри строки удваивается: `'O''Brien'`;\n- **двойные** `\"...\"` — **имена** (идентификаторы) таблиц и столбцов: `\"Order Items\"`.\n\nОшибка `column \"Айгерим\" does not exist` почти всегда означает, что строку написали в двойных кавычках.\n\nПравило регистра имён: PostgreSQL **приводит имена без кавычек к нижнему регистру**. `CREATE TABLE Students` создаёт таблицу `students`, и запросы `SELECT * FROM STUDENTS` и `select * from students` обращаются к ней же. А имя в двойных кавычках сохраняет регистр: таблицу `\"Students\"` можно найти только как `\"Students\"`. Поэтому принято называть объекты в `snake_case` строчными буквами и не использовать кавычки вовсе.\n\n```sql\nCREATE TABLE \"UserData\" (id INTEGER);\nSELECT * FROM UserData;      -- ERROR: relation \"userdata\" does not exist\nSELECT * FROM \"UserData\";    -- работает\n```\n\nПсевдонимы столбцов в двойных кавычках позволяют получить красивые заголовки: `SELECT name AS \"Имя студента\" FROM students;`.\n\n## Комментарии к объектам и порядок работы\nPostgreSQL умеет хранить описания прямо в базе — их показывает `\\d+`:\n\n```sql\nCOMMENT ON TABLE students IS 'Студенты школы';\nCOMMENT ON COLUMN students.email IS 'Почта для уведомлений';\n```\n\nТипичный порядок работы с новой базой:\n- подключиться: `psql -U postgres`;\n- создать базу и роль приложения, переключиться на базу: `\\c school`;\n- выполнить скрипт со схемой: `\\i schema.sql` (или `psql -f`);\n- проверить структуру: `\\dt`, `\\d students`;\n- вставить тестовые данные с `RETURNING` и проверить выборкой.\n\n## Итоги\n- PostgreSQL — надёжная клиент-серверная СУБД со строгой проверкой данных и богатыми типами; порт по умолчанию 5432;\n- иерархия: кластер → база → схема (по умолчанию `public`) → таблица; пользователи — роли;\n- `psql -h -p -U -d` или URI `postgresql://user:pass@host:port/db`;\n- мета-команды начинаются с `\\`: `\\l`, `\\c`, `\\dt`, `\\d`, `\\x`, `\\i`, `\\q`; SQL заканчивается `;`;\n- `SERIAL` = последовательность + `DEFAULT nextval(...)`; лучше `GENERATED ALWAYS AS IDENTITY`;\n- `RETURNING` возвращает данные изменённых строк;\n- строки — в одинарных кавычках, имена — в двойных; имена без кавычек приводятся к нижнему регистру.",
  "tasks": [
   {
    "q": "Запишите сеанс работы в psql от подключения до выхода. Задача без автопроверки: в браузере нет сервера PostgreSQL, сверьтесь с эталоном.\n\nЧто сделать:\nНапишите по порядку команды:\n1) подключиться к серверу localhost, порт 5432, ролью postgres (команда терминала psql с ключами -h, -p, -U);\n2) создать базу library и переключиться на неё мета-командой \\c;\n3) создать таблицу books: id — INTEGER GENERATED ALWAYS AS IDENTITY, первичный ключ; title — TEXT NOT NULL; year — INTEGER, CHECK (year > 0); added_at — TIMESTAMPTZ NOT NULL, по умолчанию now();\n4) посмотреть структуру таблицы (\\d books);\n5) вставить две книги одной командой INSERT и сразу получить их id и added_at (RETURNING);\n6) вывести список таблиц (\\dt) и выйти (\\q).\n\nРезультат:\nПоследовательность команд. В настоящем psql \\d books покажет 4 столбца, INSERT ... RETURNING — таблицу из двух строк с id 1 и 2 и временем вставки, \\dt — одну таблицу books.",
    "lang": "sql",
    "check": false,
    "starter": "",
    "solution": "psql -h localhost -p 5432 -U postgres\n\nCREATE DATABASE library;\n\\c library\n\nCREATE TABLE books (\n    id       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    title    TEXT NOT NULL,\n    year     INTEGER CHECK (year > 0),\n    added_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);\n\n\\d books\n\nINSERT INTO books (title, year)\nVALUES ('Мастер и Маргарита', 1967),\n       ('Война и мир', 1869)\nRETURNING id, added_at;\n\n\\dt\n\\q",
    "method": "Подключение: -h хост, -p порт, -U роль. CREATE DATABASE создаёт базу, мета-команда \\c переключается на неё (мета-командам точка с запятой не нужна). GENERATED ALWAYS AS IDENTITY — стандартная замена SERIAL, не позволяющая случайно вставить id вручную. RETURNING возвращает сгенерированные сервером значения сразу из INSERT. \\d показывает столбцы, типы и ограничения, \\dt — список таблиц, \\q — выход."
   },
   {
    "q": "Выведите всё содержимое таблицы students: все столбцы всех строк. Это первый запрос SELECT — не забудьте ORDER BY и точку с запятой.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, номер студента (первичный ключ; если при вставке id не указать, база выдаст следующий номер сама);\n- name — строка, имя (обязательное);\n- age — целое число, возраст в годах;\n- email — строка, почта (может быть NULL — почта не указана).\nТаблица уже создана и заполнена; в разных тестах — разные студенты.\n\nВыходные данные:\nВсе столбцы в порядке создания: id, name, age, email (значения через «|», отсутствующая почта выводится как NULL).\nВсе строки, отсортированные по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT * FROM students ORDER BY id;",
    "method": "Звёздочка * выбирает все столбцы в том порядке, в каком они перечислены в CREATE TABLE. ORDER BY id нужен обязательно: без него ни PostgreSQL, ни SQLite не обещают порядок строк. Точка с запятой завершает команду — в psql без неё запрос не отправится на сервер.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Айгерим', 21, 'aigerim@example.com'), ('Тимур', 17, NULL), ('Дана', 19, 'dana@example.com'), ('Арман', 21, 'arman@example.com');",
      "expected": "1|Айгерим|21|aigerim@example.com\n2|Тимур|17|NULL\n3|Дана|19|dana@example.com\n4|Арман|21|arman@example.com"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Олжас', 18, 'o@example.com'), ('Виктор', 16, NULL);",
      "expected": "1|Олжас|18|o@example.com\n2|Виктор|16|NULL"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (id, name, age, email) VALUES (10, 'Ян', 30, NULL), (11, 'Ева', 25, 'eva@example.com'), (12, 'Лев', 25, 'lev@example.com');",
      "expected": "10|Ян|30|NULL\n11|Ева|25|eva@example.com\n12|Лев|25|lev@example.com"
     }
    ]
   },
   {
    "q": "Выведите имя и возраст совершеннолетних студентов (age не меньше 18).\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, номер студента (первичный ключ; если при вставке id не указать, база выдаст следующий номер сама);\n- name — строка, имя (обязательное);\n- age — целое число, возраст в годах;\n- email — строка, почта (может быть NULL — почта не указана).\n\nВыходные данные:\nДва столбца: name, age.\nТолько строки с age >= 18.\nСортировка: сначала самые старшие (age по убыванию), при равном возрасте — по имени по алфавиту.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name, age\nFROM students\nWHERE age >= 18\nORDER BY age DESC, name;",
    "method": "WHERE отбирает строки, ORDER BY age DESC, name сортирует по возрасту по убыванию, а при равенстве — по имени. Без ORDER BY ни PostgreSQL, ни SQLite не гарантируют порядок строк. Запрос завершаем точкой с запятой — в psql без неё он не отправится на сервер.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Айгерим', 21, 'aigerim@example.com'), ('Тимур', 17, NULL), ('Дана', 19, 'dana@example.com'), ('Арман', 21, 'arman@example.com');",
      "expected": "Айгерим|21\nАрман|21\nДана|19"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Олжас', 18, 'o@example.com'), ('Виктор', 16, NULL);",
      "expected": "Олжас|18"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (id, name, age, email) VALUES (10, 'Ян', 30, NULL), (11, 'Ева', 25, 'eva@example.com'), (12, 'Лев', 25, 'lev@example.com');",
      "expected": "Ян|30\nЕва|25\nЛев|25"
     }
    ]
   },
   {
    "q": "Найдите студентов, у которых не указана почта (email равен NULL). Помните: «email = NULL» не работает, нужно IS NULL.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, номер студента (первичный ключ; если при вставке id не указать, база выдаст следующий номер сама);\n- name — строка, имя (обязательное);\n- age — целое число, возраст в годах;\n- email — строка, почта (может быть NULL — почта не указана).\n\nВыходные данные:\nОдин столбец: name.\nТолько студенты без почты, отсортированные по имени по алфавиту.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name\nFROM students\nWHERE email IS NULL\nORDER BY name;",
    "method": "NULL означает «значение неизвестно», поэтому любое сравнение с ним через = даёт не «истину», а тоже неизвестность, и строка не проходит фильтр. Для проверки на отсутствие значения в SQL есть специальный оператор IS NULL (и обратный IS NOT NULL).",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Айгерим', 21, 'aigerim@example.com'), ('Тимур', 17, NULL), ('Дана', 19, 'dana@example.com'), ('Арман', 21, 'arman@example.com');",
      "expected": "Тимур"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Олжас', 18, 'o@example.com'), ('Виктор', 16, NULL);",
      "expected": "Виктор"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (id, name, age, email) VALUES (10, 'Ян', 30, NULL), (11, 'Ева', 25, 'eva@example.com'), (12, 'Лев', 25, 'lev@example.com');",
      "expected": "Ян"
     }
    ]
   },
   {
    "q": "Добавьте в таблицу студентку: имя Мадина, возраст 20, почта madina@example.com. Столбец id не указывайте — номер выдаст база (следующий после самого большого). Затем выведите всю таблицу.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, номер студента (первичный ключ; если при вставке id не указать, база выдаст следующий номер сама);\n- name — строка, имя (обязательное);\n- age — целое число, возраст в годах;\n- email — строка, почта (может быть NULL — почта не указана).\n\nВыходные данные:\nВсе столбцы: id, name, age, email.\nВсе строки, включая новую, отсортированные по id по возрастанию (Мадина будет последней).",
    "lang": "sql",
    "starter": "",
    "solution": "INSERT INTO students (name, age, email)\nVALUES ('Мадина', 20, 'madina@example.com');\nSELECT * FROM students ORDER BY id;",
    "method": "В INSERT перечисляем только те столбцы, которые заполняем сами; id пропускаем, и база выдаёт его автоматически (в PostgreSQL так работают SERIAL и IDENTITY, в SQLite — INTEGER PRIMARY KEY). Строки пишем в одинарных кавычках. Второй командой проверяем результат выборкой: автопроверка смотрит на результат последнего SELECT.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Айгерим', 21, 'aigerim@example.com'), ('Тимур', 17, NULL), ('Дана', 19, 'dana@example.com'), ('Арман', 21, 'arman@example.com');",
      "expected": "1|Айгерим|21|aigerim@example.com\n2|Тимур|17|NULL\n3|Дана|19|dana@example.com\n4|Арман|21|arman@example.com\n5|Мадина|20|madina@example.com"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Олжас', 18, 'o@example.com'), ('Виктор', 16, NULL);",
      "expected": "1|Олжас|18|o@example.com\n2|Виктор|16|NULL\n3|Мадина|20|madina@example.com"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (id, name, age, email) VALUES (10, 'Ян', 30, NULL), (11, 'Ева', 25, 'eva@example.com'), (12, 'Лев', 25, 'lev@example.com');",
      "expected": "10|Ян|30|NULL\n11|Ева|25|eva@example.com\n12|Лев|25|lev@example.com\n13|Мадина|20|madina@example.com"
     }
    ]
   },
   {
    "q": "Добавьте студентку Мадину, 20 лет, с почтой madina@example.com и в той же команде INSERT получите данные новой строки с помощью RETURNING. id не указывайте — его выдаст база.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, номер студента (первичный ключ; если при вставке id не указать, база выдаст следующий номер сама);\n- name — строка, имя (обязательное);\n- age — целое число, возраст в годах;\n- email — строка, почта (может быть NULL — почта не указана).\n\nВыходные данные:\nОдна строка — то, что вернул RETURNING: три столбца id, name, age новой строки (id — номер, который выдала база).",
    "lang": "sql",
    "starter": "",
    "solution": "INSERT INTO students (name, age, email)\nVALUES ('Мадина', 20, 'madina@example.com')\nRETURNING id, name, age;",
    "method": "RETURNING возвращает значения вставленной строки, включая сгенерированный id, — отдельный SELECT не нужен. В PostgreSQL id выдаёт SERIAL/IDENTITY (последовательность), в SQLite — INTEGER PRIMARY KEY (максимальный id + 1), поэтому в разных тестах id разный. RETURNING поддерживают PostgreSQL и SQLite 3.35+, но не MySQL.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Айгерим', 21, 'aigerim@example.com'), ('Тимур', 17, NULL), ('Дана', 19, 'dana@example.com'), ('Арман', 21, 'arman@example.com');",
      "expected": "5|Мадина|20"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Олжас', 18, 'o@example.com'), ('Виктор', 16, NULL);",
      "expected": "3|Мадина|20"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (id, name, age, email) VALUES (10, 'Ян', 30, NULL), (11, 'Ева', 25, 'eva@example.com'), (12, 'Лев', 25, 'lev@example.com');",
      "expected": "13|Мадина|20"
     }
    ]
   },
   {
    "q": "Добавьте студента с именем O'Brien (апостроф — часть имени), 22 года, без почты (email = NULL). Затем выведите имена всех студентов без почты, назвав столбец «Без почты».\nПодсказка: апостроф внутри строки удваивается: 'O''Brien'; псевдоним с пробелом и кириллицей пишется в двойных кавычках: AS \"Без почты\".\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, номер студента (первичный ключ; если при вставке id не указать, база выдаст следующий номер сама);\n- name — строка, имя (обязательное);\n- age — целое число, возраст в годах;\n- email — строка, почта (может быть NULL — почта не указана).\n\nВыходные данные:\nОдин столбец (с псевдонимом «Без почты»): name.\nТолько студенты с email IS NULL (включая O'Brien), отсортированные по имени (ORDER BY name). Латинские буквы при такой сортировке идут раньше кириллицы.",
    "lang": "sql",
    "starter": "",
    "solution": "INSERT INTO students (name, age, email) VALUES ('O''Brien', 22, NULL);\nSELECT name AS \"Без почты\"\nFROM students\nWHERE email IS NULL\nORDER BY name;",
    "method": "Строковые значения пишутся в одинарных кавычках, а одинарная кавычка внутри строки удваивается: 'O''Brien'. Двойные кавычки — для имён (идентификаторов), поэтому псевдоним с пробелом и кириллицей берём в \"…\". Если написать \"O'Brien\" в двойных кавычках, PostgreSQL будет искать столбец с таким именем. Отсутствие значения проверяется через IS NULL, а не = NULL.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Айгерим', 21, 'aigerim@example.com'), ('Тимур', 17, NULL), ('Дана', 19, 'dana@example.com'), ('Арман', 21, 'arman@example.com');",
      "expected": "O'Brien\nТимур"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Олжас', 18, 'o@example.com'), ('Виктор', 16, NULL);",
      "expected": "O'Brien\nВиктор"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (id, name, age, email) VALUES (10, 'Ян', 30, NULL), (11, 'Ева', 25, 'eva@example.com'), (12, 'Лев', 25, 'lev@example.com');",
      "expected": "O'Brien\nЯн"
     }
    ]
   },
   {
    "q": "Всем студентам младше 18 лет увеличьте возраст на 1 одной командой UPDATE (новое значение вычисляется из старого: age = age + 1). Затем выведите таблицу.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, номер студента (первичный ключ; если при вставке id не указать, база выдаст следующий номер сама);\n- name — строка, имя (обязательное);\n- age — целое число, возраст в годах;\n- email — строка, почта (может быть NULL — почта не указана).\n\nВыходные данные:\nТри столбца: id, name, age.\nВсе строки, отсортированные по id по возрастанию; у студентов, которым было меньше 18, возраст на 1 больше.",
    "lang": "sql",
    "starter": "",
    "solution": "UPDATE students\nSET age = age + 1\nWHERE age < 18;\nSELECT id, name, age FROM students ORDER BY id;",
    "method": "UPDATE ... SET меняет значения, WHERE ограничивает, какие строки затронуть. Выражение age + 1 вычисляется для каждой строки отдельно, из её старого значения. Без WHERE возраст увеличился бы у всех. Если подходящих строк нет, UPDATE просто ничего не меняет — это не ошибка.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Айгерим', 21, 'aigerim@example.com'), ('Тимур', 17, NULL), ('Дана', 19, 'dana@example.com'), ('Арман', 21, 'arman@example.com');",
      "expected": "1|Айгерим|21\n2|Тимур|18\n3|Дана|19\n4|Арман|21"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Тимур', 15, NULL), ('Мира', 16, NULL), ('Карина', 20, 'k@example.com');",
      "expected": "1|Тимур|16\n2|Мира|17\n3|Карина|20"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (id, name, age, email) VALUES (10, 'Ян', 30, NULL), (11, 'Ева', 25, 'eva@example.com'), (12, 'Лев', 25, 'lev@example.com');",
      "expected": "10|Ян|30\n11|Ева|25\n12|Лев|25"
     }
    ]
   },
   {
    "q": "Удалите из таблицы всех студентов младше 18 лет командой DELETE. Затем выведите, кто остался.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, номер студента (первичный ключ; если при вставке id не указать, база выдаст следующий номер сама);\n- name — строка, имя (обязательное);\n- age — целое число, возраст в годах;\n- email — строка, почта (может быть NULL — почта не указана).\n\nВыходные данные:\nДва столбца: id, name.\nОставшиеся строки, отсортированные по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "DELETE FROM students\nWHERE age < 18;\nSELECT id, name FROM students ORDER BY id;",
    "method": "DELETE FROM таблица WHERE условие удаляет только подходящие строки. Самая опасная ошибка — забыть WHERE: тогда удалится вся таблица. Полезная привычка — сначала выполнить SELECT с тем же условием и посмотреть, что попадёт под удаление.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Айгерим', 21, 'aigerim@example.com'), ('Тимур', 17, NULL), ('Дана', 19, 'dana@example.com'), ('Арман', 21, 'arman@example.com');",
      "expected": "1|Айгерим\n3|Дана\n4|Арман"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (name, age, email) VALUES ('Тимур', 15, NULL), ('Мира', 16, NULL), ('Карина', 20, 'k@example.com');",
      "expected": "3|Карина"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER, email TEXT);\nINSERT INTO students (id, name, age, email) VALUES (10, 'Ян', 30, NULL), (11, 'Ева', 25, 'eva@example.com'), (12, 'Лев', 25, 'lev@example.com');",
      "expected": "10|Ян\n11|Ева\n12|Лев"
     }
    ]
   },
   {
    "q": "Мета-команды psql. Задача без автопроверки: запишите команды и проверьте себя по эталону.\n\nЧто сделать:\nВы подключились к серверу через psql. Напишите по одной мета-команде на каждое действие:\n1) показать список баз данных;\n2) подключиться к базе school;\n3) показать список таблиц;\n4) показать структуру таблицы students;\n5) включить расширенный (вертикальный) вывод;\n6) включить замер времени выполнения запросов;\n7) выполнить SQL-скрипт из файла schema.sql;\n8) показать справку по команде SQL INSERT;\n9) выйти из psql.\n\nРезультат:\nДевять строк, каждая начинается с обратной косой черты: \\l, \\c school, \\dt, \\d students, \\x, \\timing, \\i schema.sql, \\h INSERT, \\q. Мета-команды выполняет сам psql, поэтому точка с запятой в конце им не нужна.",
    "lang": "bash",
    "check": false,
    "starter": "",
    "solution": "\\l\n\\c school\n\\dt\n\\d students\n\\x\n\\timing\n\\i schema.sql\n\\h INSERT\n\\q",
    "method": "Мета-команды начинаются с \\ и обрабатываются клиентом psql, а не сервером, поэтому они выполняются сразу по Enter, без точки с запятой. \\l — list (базы), \\c — connect, \\dt — tables, \\d имя — describe, \\x — expanded, \\i — include (файл), \\h — help по SQL, \\? — справка по самим мета-командам, \\q — quit."
   }
  ],
  "quiz": [
   {
    "q": "Какой порт PostgreSQL использует по умолчанию?",
    "o": [
     "3306",
     "5432",
     "1521",
     "27017"
    ],
    "a": 1,
    "e": "5432 — стандартный порт PostgreSQL; 3306 — MySQL, 27017 — MongoDB."
   },
   {
    "q": "Как в psql посмотреть структуру таблицы students?",
    "o": [
     "DESCRIBE students;",
     "\\dt students;",
     "SHOW students",
     "\\d students"
    ],
    "a": 3,
    "e": "\\d имя показывает столбцы, типы, индексы и ограничения; \\dt выводит список таблиц."
   },
   {
    "q": "Вы ввели SELECT 1 и нажали Enter, приглашение сменилось на school-#. Что случилось?",
    "o": [
     "psql ждёт окончания команды — нет точки с запятой",
     "Ошибка подключения",
     "Запрос выполняется",
     "Включён расширенный вывод"
    ],
    "a": 0,
    "e": "SQL отправляется на сервер только после ;, а «-#» означает продолжение незаконченной команды."
   },
   {
    "q": "Как называется схема по умолчанию для новых таблиц?",
    "o": [
     "main",
     "dbo",
     "public",
     "default"
    ],
    "a": 2,
    "e": "Если схема не указана, таблица создаётся в public (первая доступная схема из search_path)."
   },
   {
    "q": "Что на самом деле делает тип SERIAL?",
    "o": [
     "Создаёт последовательность и DEFAULT nextval(...)",
     "Хранит строку",
     "Шифрует id",
     "Запрещает дыры в нумерации"
    ],
    "a": 0,
    "e": "SERIAL — сокращение: целый столбец, последовательность и значение по умолчанию из nextval."
   },
   {
    "q": "Вставка упала с ошибкой после вызова nextval. Что будет с этим номером?",
    "o": [
     "Вернётся в последовательность",
     "Выдастся повторно",
     "Будет потрачен, в id появится дыра",
     "Последовательность сбросится"
    ],
    "a": 2,
    "e": "Последовательности не откатываются транзакциями — так они работают быстро и без блокировок."
   },
   {
    "q": "Что делает RETURNING в INSERT?",
    "o": [
     "Отменяет вставку",
     "Повторяет вставку",
     "Возвращает план запроса",
     "Возвращает данные вставленных строк"
    ],
    "a": 3,
    "e": "RETURNING выдаёт столбцы новых строк, включая id и DEFAULT-значения, без отдельного SELECT."
   },
   {
    "q": "Выполнили CREATE TABLE Students (...). Как к ней обратиться?",
    "o": [
     "Только \"Students\"",
     "students, Students или STUDENTS",
     "Только STUDENTS",
     "Только через public.\"Students\""
    ],
    "a": 1,
    "e": "Имя без кавычек приводится к нижнему регистру, таблица называется students."
   },
   {
    "q": "Как записать строку O'Brien в SQL?",
    "o": [
     "\"O'Brien\"",
     "'O\\'Brien' — единственный вариант",
     "'O''Brien'",
     "O'Brien без кавычек"
    ],
    "a": 2,
    "e": "По стандарту SQL одинарная кавычка внутри строки удваивается; двойные кавычки — для имён."
   },
   {
    "q": "Зачем запускать скрипт как psql -v ON_ERROR_STOP=1 -f schema.sql?",
    "o": [
     "Чтобы остановиться на первой ошибке",
     "Чтобы ускорить выполнение",
     "Чтобы скрыть вывод",
     "Чтобы выполнить в транзакции"
    ],
    "a": 0,
    "e": "Без ON_ERROR_STOP psql сообщает об ошибке и продолжает выполнять следующие команды."
   }
  ]
 },
 {
  "id": "pg-2",
  "body": "PostgreSQL славится богатой и строгой системой типов. Правильно выбранный тип защищает данные (в столбец даты нельзя записать «вчера-ка»), экономит место и ускоряет запросы. В этом уроке разберём числовые типы, строки, логический тип, дату и время, `UUID`, массивы, `JSONB` и приведение типов оператором `::`.\n\nВажное отличие от SQLite, которую вы, возможно, уже встречали: в SQLite тип столбца — лишь рекомендация, и в столбец `INTEGER` можно записать строку `'abc'`. PostgreSQL проверяет каждое значение: неверный тип — ошибка. Поэтому автопроверяемые задачи урока моделируют правила типов PostgreSQL на Python (модули `decimal`, `datetime`, `json`), а настоящий SQL для PostgreSQL показан в теории и в задаче без автопроверки.\n\n## Числовые типы\n### Целые числа\n- `SMALLINT` (`int2`) — 2 байта, от -32 768 до 32 767;\n- `INTEGER` (`int`, `int4`) — 4 байта, от -2 147 483 648 до 2 147 483 647;\n- `BIGINT` (`int8`) — 8 байт, примерно ±9,2·10¹⁸.\n\nВыход за диапазон — ошибка, а не «переполнение по кругу»:\n\n```sql\nSELECT 32767::SMALLINT + 1::SMALLINT;\n-- ERROR:  smallint out of range\nSELECT 2147483647 + 1;\n-- ERROR:  integer out of range\nSELECT 2147483647::BIGINT + 1;\n-- 2147483648\n```\n\n`INTEGER` — выбор по умолчанию. `BIGINT` берут для идентификаторов больших таблиц и счётчиков (лайки, просмотры, байты), потому что 2 миллиарда кончаются быстрее, чем кажется. `SMALLINT` экономит место, но обычно не стоит риска.\n\nДеление целых в PostgreSQL — **целочисленное**: `7 / 2` даёт `3`. Чтобы получить дробь, приведите одно из чисел: `7 / 2.0` или `7::NUMERIC / 2` → `3.5000000000000000`. Остаток — `7 % 2` → `1`.\n\n### NUMERIC — точные дробные числа\n`NUMERIC(p, s)` (синоним `DECIMAL`) хранит число **точно**, в десятичной системе:\n- `p` (precision) — всего значащих цифр;\n- `s` (scale) — цифр после запятой.\n\n`NUMERIC(10, 2)` хранит до 8 цифр до запятой и 2 после: максимум 99 999 999.99. Лишние цифры после запятой **округляются** (половина — от нуля), а если не помещается целая часть — ошибка:\n\n```sql\nSELECT 12.345::NUMERIC(5, 2);     -- 12.35\nSELECT 12.344::NUMERIC(5, 2);     -- 12.34\nSELECT -0.005::NUMERIC(5, 2);     -- -0.01\nSELECT 1234.5::NUMERIC(5, 2);     -- ERROR:  numeric field overflow\nSELECT 7::NUMERIC(5, 2);          -- 7.00\n```\n\n`NUMERIC` без параметров хранит числа любой точности. Он медленнее целых и чисел с плавающей точкой, но для **денег** и любых величин, где важна каждая копейка, — только он.\n\nВ Python то же поведение даёт модуль `decimal`:\n\n```python\nfrom decimal import Decimal, ROUND_HALF_UP\n\nprice = Decimal(\"12.345\").quantize(Decimal(\"0.01\"), rounding=ROUND_HALF_UP)\nprint(price)            # 12.35\nprint(Decimal(\"0.1\") + Decimal(\"0.2\"))   # 0.3\n```\n\n> Создавайте `Decimal` из строки, а не из float: `Decimal(0.1)` даст `0.1000000000000000055511151231257827...`, потому что неточность float уже внутри числа.\n\n### REAL и DOUBLE PRECISION\n`REAL` (4 байта, около 6 значащих цифр) и `DOUBLE PRECISION` (8 байт, около 15 цифр) — числа с плавающей точкой по стандарту IEEE 754. Они быстрые, но **приближённые**:\n\n```sql\nSELECT 0.1::DOUBLE PRECISION + 0.2::DOUBLE PRECISION;   -- 0.30000000000000004\nSELECT 0.1::NUMERIC + 0.2::NUMERIC;                     -- 0.3\n```\n\nИспользуйте их для научных измерений, координат, весов моделей — там, где небольшая погрешность допустима. Тип `MONEY` существует, но его не рекомендуют: он зависит от настроек локали.\n\n## Строковые типы\n- `TEXT` — строка любой длины. Основной строковый тип PostgreSQL;\n- `VARCHAR(n)` (`CHARACTER VARYING(n)`) — строка не длиннее `n` **символов** (не байт);\n- `CHAR(n)` (`CHARACTER(n)`) — строка ровно `n` символов, короткие значения дополняются пробелами.\n\n```sql\nSELECT 'Москва'::VARCHAR(3);\n-- Мос   (при явном приведении лишнее обрезается)\nINSERT INTO cities (name) VALUES ('Санкт-Петербург');   -- name VARCHAR(5)\n-- ERROR:  value too long for type character varying(5)\nSELECT 'ab'::CHAR(4) || '|';\n-- ab|   (хвостовые пробелы CHAR при операциях отбрасываются)\n```\n\nПравило для `VARCHAR(n)` и `CHAR(n)` при записи в столбец: если строка длиннее `n`, но лишние символы — **только пробелы**, они молча обрезаются; иначе — ошибка. Явное приведение `::VARCHAR(n)` обрезает без ошибки.\n\nВ PostgreSQL `TEXT` и `VARCHAR` хранятся одинаково и работают с одинаковой скоростью; ограничение длины — это просто проверка. Поэтому обычно пишут `TEXT`, а если нужна бизнес-проверка длины — `VARCHAR(n)` или `CHECK (length(name) <= 100)`. `CHAR(n)` почти никогда не нужен.\n\nПолезные функции: `length(s)`, `upper`, `lower`, `trim`, `substr(s, from, count)`, `position('a' in s)`, `replace`, конкатенация `||` (с NULL даёт NULL) и `concat(...)` (пропускает NULL).\n\n## Логический тип BOOLEAN\n`BOOLEAN` принимает три значения: `true`, `false` и `NULL` (неизвестно). psql выводит их как `t` и `f`.\n\nPostgreSQL принимает много записей логических значений (без учёта регистра и крайних пробелов):\n- истина: `'true'`, `'t'`, `'yes'`, `'y'`, `'on'`, `'1'`;\n- ложь: `'false'`, `'f'`, `'no'`, `'n'`, `'off'`, `'0'`.\n\nДопустимы и однозначные префиксы: `'tr'`, `'fa'`, `'ye'`. А вот `'o'` неоднозначно (on или off?) и вызывает ошибку.\n\n```sql\nSELECT 'yes'::BOOLEAN, 'Off'::BOOLEAN, ' t '::BOOLEAN;\n--  t | f | t\nSELECT 'maybe'::BOOLEAN;\n-- ERROR:  invalid input syntax for type boolean: \"maybe\"\n```\n\nВ условиях пишут просто `WHERE is_active` или `WHERE NOT is_active` — сравнивать с `= true` не нужно. Помните о трёхзначной логике: строки, где `is_active` равен NULL, не попадут ни в `WHERE is_active`, ни в `WHERE NOT is_active`; для них есть `IS NULL` и `IS NOT TRUE`.\n\n## Дата и время\n- `DATE` — дата без времени: `'2025-03-08'`;\n- `TIME` — время суток без даты;\n- `TIMESTAMP` — дата и время **без** часового пояса;\n- `TIMESTAMPTZ` (`TIMESTAMP WITH TIME ZONE`) — момент времени; хранится в UTC, при выводе переводится в пояс сеанса (`SET timezone = 'Asia/Almaty'`);\n- `INTERVAL` — промежуток: `'3 days'`, `'2 hours 30 minutes'`, `'1 month'`.\n\n```sql\nSELECT now();                                   -- 2025-03-08 14:05:31.123+05\nSELECT CURRENT_DATE;                            -- 2025-03-08\nSELECT DATE '2025-03-08' + 7;                   -- 2025-03-15 (DATE + целое = дни)\nSELECT DATE '2025-03-08' - DATE '2025-01-01';   -- 66 (разность дат — число дней)\nSELECT now() + INTERVAL '2 hours';\nSELECT DATE '2024-01-31' + INTERVAL '1 month';  -- 2024-02-29 00:00:00\nSELECT age(DATE '2000-05-15');                  -- например, 24 years 9 mons 24 days (зависит от сегодняшней даты)\nSELECT extract(year FROM DATE '2025-03-08');    -- 2025\nSELECT date_trunc('month', TIMESTAMP '2025-03-08 14:05'); -- 2025-03-01 00:00:00\n```\n\nОбратите внимание на прибавление месяцев: если в целевом месяце нет такого дня, PostgreSQL берёт **последний день месяца**: 31 января + 1 месяц = 29 февраля (в високосный год) или 28 февраля. Месяцы прибавляются как единица календаря, а не как 30 дней.\n\n> Для моментов событий (создан заказ, вошёл пользователь) используйте `TIMESTAMPTZ`. `TIMESTAMP` без пояса подходит для «настенного времени» — например, расписания «урок в 9:00 по местному времени».\n\nВвод дат строго проверяется: `'2025-02-30'::DATE` — ошибка `date/time field value out of range`. Рекомендуемый формат — ISO 8601: `ГГГГ-ММ-ДД`.\n\n## UUID\n`UUID` — 128-битный уникальный идентификатор вида `a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11`. Хранится в 16 байтах (а не строкой в 36 символов) и проверяется при вводе.\n\n```sql\nCREATE TABLE sessions (\n    id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n    user_id INTEGER NOT NULL\n);\nINSERT INTO sessions (user_id) VALUES (42) RETURNING id;\n-- 7c9e6679-7425-40de-944b-e07fc1f90ae7\n```\n\nПлюсы UUID: идентификатор можно сгенерировать на клиенте до вставки, его не угадать перебором (в отличие от 1, 2, 3), он уникален между базами и серверами. Минусы: занимает больше места, чем `INTEGER`, а случайные UUID v4 вставляются в индекс в случайные места. В PostgreSQL 18 появилась функция `uuidv7()` — UUID, упорядоченные по времени, которые лучше подходят для первичных ключей.\n\n## Массивы\nЛюбой тип может быть массивом: `INTEGER[]`, `TEXT[]`. Литерал массива — в фигурных скобках в строке или конструктор `ARRAY[...]`:\n\n```sql\nCREATE TABLE posts (id SERIAL PRIMARY KEY, title TEXT, tags TEXT[]);\nINSERT INTO posts (title, tags) VALUES\n    ('Типы данных', '{postgres,sql}'),\n    ('Привет', ARRAY['intro', 'hello world']);\n\nSELECT tags[1] FROM posts;                    -- postgres / intro (индексы с 1!)\nSELECT tags[5] FROM posts;                    -- NULL, а не ошибка\nSELECT array_length(tags, 1) FROM posts;      -- 2\nSELECT title FROM posts WHERE 'sql' = ANY(tags);\nSELECT title FROM posts WHERE tags @> ARRAY['postgres'];   -- содержит все элементы\nSELECT unnest(tags) FROM posts;               -- развернуть массив в строки\n```\n\nОсобенности:\n- нумерация элементов начинается с **1**;\n- обращение за пределы массива возвращает `NULL`;\n- в литерале `'{...}'` элементы с пробелами, запятыми или фигурными скобками берут в двойные кавычки: `'{\"hello world\",sql}'`; слово `NULL` без кавычек — это NULL-элемент;\n- `= ANY(массив)` — «равно хотя бы одному элементу», `@>` — «содержит все», `&&` — «есть общие элементы».\n\nМассивы удобны для небольших списков (теги, телефоны). Если по элементам нужно делать JOIN или хранить к ним дополнительные данные, лучше отдельная таблица.\n\n## JSONB\nPostgreSQL умеет хранить JSON двумя типами:\n- `JSON` — хранит **исходный текст** как есть (с пробелами, порядком и повторяющимися ключами), разбирает его при каждом обращении;\n- `JSONB` — хранит **разобранное двоичное** представление: пробелы удалены, у повторяющихся ключей остаётся **последнее** значение, ключи переупорядочены (короче — раньше, при равной длине — по алфавиту байтов). Обрабатывается быстрее и поддерживает индексы GIN.\n\n```sql\nSELECT '{\"b\": 1, \"a\": 2, \"a\": 3}'::JSON;    -- {\"b\": 1, \"a\": 2, \"a\": 3}\nSELECT '{\"b\": 1, \"a\": 2, \"a\": 3}'::JSONB;   -- {\"a\": 3, \"b\": 1}\n```\n\nПочти всегда выбирают `JSONB`.\n\n```sql\nCREATE TABLE users (id SERIAL PRIMARY KEY, info JSONB);\nINSERT INTO users (info) VALUES\n    ('{\"name\": \"Анна\", \"city\": \"Алматы\", \"langs\": [\"kk\", \"ru\"], \"address\": {\"zip\": \"050000\"}}');\n\nSELECT info -> 'name'  FROM users;           -- \"Анна\"  (JSONB, с кавычками)\nSELECT info ->> 'name' FROM users;           -- Анна    (TEXT)\nSELECT info -> 'langs' ->> 0 FROM users;     -- kk      (индекс массива JSON — с 0!)\nSELECT info #>> '{address,zip}' FROM users;  -- 050000  (путь)\nSELECT * FROM users WHERE info @> '{\"city\": \"Алматы\"}';   -- содержит\nSELECT * FROM users WHERE info ? 'langs';                  -- есть ключ\nUPDATE users SET info = info || '{\"age\": 30}';             -- добавить/заменить ключи\nUPDATE users SET info = info - 'age';                      -- удалить ключ\nCREATE INDEX ON users USING GIN (info);                    -- ускоряет @> и ?\n```\n\nГлавные операторы:\n- `->` — получить значение как JSONB (по ключу или индексу), `->>` — как TEXT;\n- `#>` / `#>>` — по пути;\n- `@>` — левый JSON **содержит** правый: все ключи правого есть в левом с теми же значениями, вложенные объекты проверяются рекурсивно, а массив справа содержится в массиве слева, если каждый его элемент есть слева;\n- `?` — есть ли ключ;\n- `||` — слияние, `-` — удаление ключа.\n\n> Не превращайте всю базу в один столбец JSONB. Поля, по которым фильтруют, соединяют и на которые ставят ограничения, лучше хранить обычными столбцами; JSONB — для гибких, редко используемых или заранее неизвестных атрибутов.\n\n## Приведение типов: CAST и ::\nЗначение одного типа превращают в другой функцией стандарта SQL `CAST(значение AS тип)` или короткой записью PostgreSQL `значение::тип`:\n\n```sql\nSELECT CAST('42' AS INTEGER) + 1;     -- 43\nSELECT '42'::INTEGER + 1;             -- 43\nSELECT '3.5'::NUMERIC * 2;            -- 7.0\nSELECT 3.7::INTEGER;                  -- 4 (округление, а не отбрасывание)\nSELECT '2025-03-08'::DATE + 1;        -- 2025-03-09\nSELECT 42::TEXT || ' попугая';        -- 42 попугая\nSELECT 'abc'::INTEGER;\n-- ERROR:  invalid input syntax for type integer: \"abc\"\n```\n\nСтроковая константа в кавычках сначала имеет «неизвестный» тип и получает тип из контекста. Поэтому `DATE '2025-03-08'`, `'2025-03-08'::DATE` и `CAST('2025-03-08' AS DATE)` — одно и то же.\n\nНеявные преобразования PostgreSQL делает осторожно: `SELECT 1 + '1'` сработает (литерал станет числом), а сравнение столбца `INTEGER` со столбцом `TEXT` — ошибка `operator does not exist: integer = text`. Это защищает от тонких ошибок, но требует явных `::`.\n\n> Синтаксис `::` есть только в PostgreSQL (и совместимых СУБД). Если код должен работать в разных базах, используйте стандартный `CAST(... AS ...)`.\n\n## Как выбрать тип: краткая шпаргалка\n- идентификатор — `INTEGER`/`BIGINT GENERATED ALWAYS AS IDENTITY` или `UUID`;\n- количество, возраст — `INTEGER`;\n- деньги — `NUMERIC(12, 2)` (или целое число копеек в `BIGINT`);\n- измерения с погрешностью — `DOUBLE PRECISION`;\n- текст — `TEXT`, с ограничением — `VARCHAR(n)` или `CHECK`;\n- флаг — `BOOLEAN NOT NULL DEFAULT false`;\n- момент события — `TIMESTAMPTZ`, дата рождения — `DATE`, длительность — `INTERVAL`;\n- небольшой список — массив, гибкие атрибуты — `JSONB`.\n\nПример таблицы со всеми типами:\n\n```sql\nCREATE TABLE products (\n    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    sku         UUID NOT NULL DEFAULT gen_random_uuid(),\n    name        VARCHAR(200) NOT NULL,\n    price       NUMERIC(12, 2) NOT NULL CHECK (price >= 0),\n    weight_kg   REAL,\n    in_stock    BOOLEAN NOT NULL DEFAULT true,\n    tags        TEXT[] NOT NULL DEFAULT '{}',\n    attrs       JSONB NOT NULL DEFAULT '{}',\n    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),\n    warranty    INTERVAL\n);\n```\n\n## Итоги\n- целые: `SMALLINT`, `INTEGER`, `BIGINT`; выход за диапазон — ошибка; `7 / 2 = 3`;\n- `NUMERIC(p, s)` — точные числа с округлением до `s` знаков; для денег; `REAL`/`DOUBLE PRECISION` — приближённые;\n- `TEXT` — основной строковый тип; `VARCHAR(n)` проверяет длину;\n- `BOOLEAN` — true/false/NULL, принимает `'yes'`, `'on'`, `'1'` и т. п.;\n- `DATE`, `TIMESTAMPTZ`, `INTERVAL`; +1 месяц к 31 января даёт последний день февраля;\n- `UUID` с `gen_random_uuid()`; массивы `TEXT[]` с индексами от 1;\n- `JSONB` с `->`, `->>`, `@>`, `?`; дубликаты ключей — последний побеждает;\n- приведение: `CAST(x AS тип)` или `x::тип`.",
  "tasks": [
   {
    "q": "Посчитайте для каждой пары чисел целочисленное частное a / b и остаток a % b. В PostgreSQL деление двух integer даёт integer: дробная часть отбрасывается (в сторону нуля, -7 / 2 = -3), а остаток имеет знак делимого (-7 % 2 = -1). Запрос должен работать и в PostgreSQL, и в SQLite.\n\nТаблицы:\nnums — пары чисел. Столбцы:\n- id — целое число, номер строки (первичный ключ);\n- a — целое число, делимое;\n- b — целое число, делитель (никогда не равен 0).\n\nВыходные данные:\nТри столбца: id, a / b, a % b.\nВсе строки, отсортированные по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT id, a / b, a % b\nFROM nums\nORDER BY id;",
    "method": "Оба операнда имеют тип integer, поэтому и результат integer: 7 / 2 = 3, а не 3.5. Чтобы получить дробный результат, один из операндов приводят к NUMERIC: a::NUMERIC / b. Остаток % в PostgreSQL берёт знак делимого: -7 % 2 = -1, 15 % -4 = 3.",
    "tests": [
     {
      "setup": "CREATE TABLE nums (id INTEGER PRIMARY KEY, a INTEGER, b INTEGER);\nINSERT INTO nums VALUES (1, 7, 2), (2, -7, 2), (3, 10, 5), (4, 1, 3);",
      "expected": "1|3|1\n2|-3|-1\n3|2|0\n4|0|1"
     },
     {
      "setup": "CREATE TABLE nums (id INTEGER PRIMARY KEY, a INTEGER, b INTEGER);\nINSERT INTO nums VALUES (1, 100, 7), (2, 9, 10);",
      "expected": "1|14|2\n2|0|9"
     },
     {
      "setup": "CREATE TABLE nums (id INTEGER PRIMARY KEY, a INTEGER, b INTEGER);\nINSERT INTO nums VALUES (5, -15, 4), (6, 15, -4), (7, 0, 9);",
      "expected": "5|-3|-3\n6|-3|3\n7|0|0"
     }
    ]
   },
   {
    "q": "Цены хранятся в целых копейках — так делают, чтобы не было ошибок округления дробных чисел. Выведите каждую цену в рублях и копейках отдельно: рубли — целочисленное деление на 100, копейки — остаток от деления на 100.\n\nТаблицы:\nproducts — товары. Столбцы:\n- id — целое число, номер товара (первичный ключ);\n- name — строка, название;\n- price_cents — целое число ≥ 0, цена в копейках (2550 означает 25 руб. 50 коп.).\n\nВыходные данные:\nТри столбца: name, рубли (price_cents / 100), копейки (price_cents % 100).\nВсе товары, отсортированные по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name, price_cents / 100 AS rub, price_cents % 100 AS kop\nFROM products\nORDER BY id;",
    "method": "Целые числа хранятся и складываются точно, поэтому деньги часто держат в копейках (или в NUMERIC(10, 2)). Деление integer на integer отбрасывает дробную часть — это и есть рубли; остаток % 100 — копейки. Никогда не храните деньги в REAL или DOUBLE PRECISION: 0.1 + 0.2 там не равно 0.3.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price_cents INTEGER);\nINSERT INTO products VALUES (1, 'Чай', 2550), (2, 'Кофе', 19900), (3, 'Сахар', 1205);",
      "expected": "Чай|25|50\nКофе|199|0\nСахар|12|5"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price_cents INTEGER);\nINSERT INTO products VALUES (1, 'Хлеб', 99), (2, 'Молоко', 100);",
      "expected": "Хлеб|0|99\nМолоко|1|0"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price_cents INTEGER);\nINSERT INTO products VALUES (10, 'Ноутбук', 4999999), (11, 'Мышь', 150005);",
      "expected": "Ноутбук|49999|99\nМышь|1500|5"
     }
    ]
   },
   {
    "q": "Количество товаров в заказах пришло из внешней системы текстом. Приведите текст к целому числу с помощью CAST(... AS INTEGER) и выведите удвоенное количество. (В PostgreSQL можно ещё писать qty_text::INTEGER, но SQLite такую запись не понимает, поэтому используйте CAST.)\n\nТаблицы:\nraw_orders — заказы. Столбцы:\n- id — целое число, номер заказа (первичный ключ);\n- qty_text — строка с записью целого числа, например '12' или '-3'.\n\nВыходные данные:\nДва столбца: id, удвоенное количество (CAST(qty_text AS INTEGER) * 2).\nВсе строки, отсортированные по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT id, CAST(qty_text AS INTEGER) * 2 AS doubled\nFROM raw_orders\nORDER BY id;",
    "method": "Строку '12' нельзя умножать как число — сначала её приводят к числовому типу. CAST(значение AS тип) — стандартная запись, она работает во всех СУБД; :: — сокращение PostgreSQL. В PostgreSQL некорректный текст (например, 'abc') вызовет ошибку invalid input syntax for type integer.",
    "tests": [
     {
      "setup": "CREATE TABLE raw_orders (id INTEGER PRIMARY KEY, qty_text TEXT);\nINSERT INTO raw_orders VALUES (1, '12'), (2, '5'), (3, '100');",
      "expected": "1|24\n2|10\n3|200"
     },
     {
      "setup": "CREATE TABLE raw_orders (id INTEGER PRIMARY KEY, qty_text TEXT);\nINSERT INTO raw_orders VALUES (1, '0'), (2, '7');",
      "expected": "1|0\n2|14"
     },
     {
      "setup": "CREATE TABLE raw_orders (id INTEGER PRIMARY KEY, qty_text TEXT);\nINSERT INTO raw_orders VALUES (4, '250'), (5, '-3'), (6, '9');",
      "expected": "4|500\n5|-6\n6|18"
     }
    ]
   },
   {
    "q": "Посчитайте длину каждого логина в символах функцией length(). Кириллица считается так же, как латиница: length('Ли') = 2.\n\nТаблицы:\nusers — пользователи. Столбцы:\n- id — целое число, номер пользователя (первичный ключ);\n- login — строка (VARCHAR(20)), логин.\n\nВыходные данные:\nДва столбца: login, length(login).\nСортировка: сначала самые длинные логины (длина по убыванию), при равной длине — по login по алфавиту.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT login, length(login) AS len\nFROM users\nORDER BY len DESC, login;",
    "method": "length() возвращает число символов, а не байтов: в UTF-8 русская буква занимает 2 байта, но считается одним символом (байты считает octet_length). В ORDER BY можно сослаться на псевдоним len из SELECT.",
    "tests": [
     {
      "setup": "CREATE TABLE users (id INTEGER PRIMARY KEY, login VARCHAR(20));\nINSERT INTO users VALUES (1, 'anna'), (2, 'Санкт-Петербург'), (3, 'bob'), (4, 'Ли');",
      "expected": "Санкт-Петербург|15\nanna|4\nbob|3\nЛи|2"
     },
     {
      "setup": "CREATE TABLE users (id INTEGER PRIMARY KEY, login VARCHAR(20));\nINSERT INTO users VALUES (1, 'admin'), (2, 'root');",
      "expected": "admin|5\nroot|4"
     },
     {
      "setup": "CREATE TABLE users (id INTEGER PRIMARY KEY, login VARCHAR(20));\nINSERT INTO users VALUES (1, 'x'), (2, 'Тимур'), (3, 'dana_2024');",
      "expected": "dana_2024|9\nТимур|5\nx|1"
     }
    ]
   },
   {
    "q": "Выведите задачи, которые ещё не выполнены. Столбец done имеет тип BOOLEAN; условие пишите как done = false (или NOT done).\n\nТаблицы:\ntasks — задачи. Столбцы:\n- id — целое число, номер задачи (первичный ключ);\n- title — строка, текст задачи;\n- done — BOOLEAN: true — выполнена, false — не выполнена.\n\nВыходные данные:\nОдин столбец: title.\nТолько задачи с done = false, отсортированные по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT title\nFROM tasks\nWHERE done = false\nORDER BY id;",
    "method": "BOOLEAN хранит true, false или NULL. Условие WHERE done = false (или WHERE NOT done) отбирает невыполненные задачи. Сам столбец done мы не выводим: PostgreSQL показал бы t/f, а SQLite — 1/0, а title выглядит одинаково в обеих СУБД.",
    "tests": [
     {
      "setup": "CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done BOOLEAN);\nINSERT INTO tasks VALUES (1, 'Купить хлеб', true), (2, 'Сделать уроки', false), (3, 'Позвонить маме', false);",
      "expected": "Сделать уроки\nПозвонить маме"
     },
     {
      "setup": "CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done BOOLEAN);\nINSERT INTO tasks VALUES (1, 'Выучить SQL', false), (2, 'Погулять', true);",
      "expected": "Выучить SQL"
     },
     {
      "setup": "CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done BOOLEAN);\nINSERT INTO tasks VALUES (5, 'Полить цветы', false), (6, 'Убраться', false), (7, 'Почитать', false), (8, 'Спорт', true);",
      "expected": "Полить цветы\nУбраться\nПочитать"
     }
    ]
   },
   {
    "q": "Выведите события, которые проходят 1 марта 2025 года или позже. Даты типа DATE сравниваются обычными операторами, литерал даты пишется строкой в формате ГГГГ-ММ-ДД: day >= '2025-03-01'.\n\nТаблицы:\nevents — события. Столбцы:\n- id — целое число, номер события (первичный ключ);\n- title — строка, название;\n- day — DATE, дата события в формате ГГГГ-ММ-ДД.\n\nВыходные данные:\nДва столбца: title, day (дата выводится как ГГГГ-ММ-ДД).\nТолько события с day >= '2025-03-01'.\nСортировка: по дате по возрастанию, в один день — по title по алфавиту.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT title, day\nFROM events\nWHERE day >= '2025-03-01'\nORDER BY day, title;",
    "method": "Тип DATE хранит календарную дату и сравнивается по времени: более поздняя дата «больше». Строка '2025-03-01' в сравнении с DATE приводится к дате автоматически. Формат ГГГГ-ММ-ДД (ISO 8601) понимают все СУБД, и такие строки ещё и сортируются правильно.",
    "tests": [
     {
      "setup": "CREATE TABLE events (id INTEGER PRIMARY KEY, title TEXT, day DATE);\nINSERT INTO events VALUES (1, 'Митап', '2025-03-08'), (2, 'Лекция', '2025-02-20'), (3, 'Хакатон', '2025-04-01'), (4, 'Вебинар', '2025-03-01');",
      "expected": "Вебинар|2025-03-01\nМитап|2025-03-08\nХакатон|2025-04-01"
     },
     {
      "setup": "CREATE TABLE events (id INTEGER PRIMARY KEY, title TEXT, day DATE);\nINSERT INTO events VALUES (1, 'Курс', '2025-12-31'), (2, 'Экзамен', '2024-12-31');",
      "expected": "Курс|2025-12-31"
     },
     {
      "setup": "CREATE TABLE events (id INTEGER PRIMARY KEY, title TEXT, day DATE);\nINSERT INTO events VALUES (1, 'Б-встреча', '2025-05-05'), (2, 'А-встреча', '2025-05-05'), (3, 'Старт', '2025-03-01');",
      "expected": "Старт|2025-03-01\nА-встреча|2025-05-05\nБ-встреча|2025-05-05"
     }
    ]
   },
   {
    "q": "Показания датчика сейчас хранятся в столбце INTEGER. Хотим сэкономить место и перевести столбец на SMALLINT (диапазон от -32768 до 32767 включительно). Найдите показания, которые в SMALLINT не поместятся — из-за них PostgreSQL выдал бы ошибку smallint out of range.\n\nТаблицы:\nreadings — показания. Столбцы:\n- id — целое число, номер показания (первичный ключ);\n- value — целое число (INTEGER), значение показания.\n\nВыходные данные:\nДва столбца: id, value.\nТолько строки, где value меньше -32768 или больше 32767 (сами границы -32768 и 32767 помещаются и в ответ не попадают).\nСтроки отсортированы по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT id, value\nFROM readings\nWHERE value < -32768 OR value > 32767\nORDER BY id;",
    "method": "Число не помещается в тип, если оно меньше нижней границы ИЛИ больше верхней, поэтому два условия соединяем через OR (с AND не подошла бы ни одна строка: число не может быть одновременно слишком маленьким и слишком большим). Границы включительные, поэтому используем строгие < и >.",
    "tests": [
     {
      "setup": "CREATE TABLE readings (id INTEGER PRIMARY KEY, value INTEGER);\nINSERT INTO readings VALUES (1, 100), (2, 40000), (3, -32768), (4, -32769), (5, 32767);",
      "expected": "2|40000\n4|-32769"
     },
     {
      "setup": "CREATE TABLE readings (id INTEGER PRIMARY KEY, value INTEGER);\nINSERT INTO readings VALUES (1, 0), (2, 1000000);",
      "expected": "2|1000000"
     },
     {
      "setup": "CREATE TABLE readings (id INTEGER PRIMARY KEY, value INTEGER);\nINSERT INTO readings VALUES (7, -50000), (8, 32768), (9, 12), (10, -100000);",
      "expected": "7|-50000\n8|32768\n10|-100000"
     }
    ]
   },
   {
    "q": "Составьте для каждого товара подпись вида «Чай: 25 руб. 50 коп.». Цена хранится в целых копейках. Строки склеиваются оператором ||, а число перед склейкой приводится к тексту: CAST(... AS TEXT).\n\nТаблицы:\nproducts — товары. Столбцы:\n- id — целое число, номер товара (первичный ключ);\n- name — строка, название;\n- price_cents — целое число ≥ 0, цена в копейках.\n\nВыходные данные:\nОдин столбец — строка-подпись в формате «<name>: <рубли> руб. <копейки> коп.», где рубли = price_cents / 100, копейки = price_cents % 100 (без ведущего нуля: 5 копеек пишутся как «5 коп.»).\nВсе товары, отсортированные по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name || ': ' || CAST(price_cents / 100 AS TEXT) || ' руб. ' || CAST(price_cents % 100 AS TEXT) || ' коп.' AS label\nFROM products\nORDER BY id;",
    "method": "Оператор || склеивает строки: 'a' || 'b' даёт 'ab'. Рубли и копейки считаем так же, как в задаче 2 (целочисленное деление и остаток), а затем приводим числа к тексту через CAST(... AS TEXT) — так запись работает в любой СУБД. Пробелы и слова «руб.»/«коп.» добавляем отдельными строковыми литералами в одинарных кавычках.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price_cents INTEGER);\nINSERT INTO products VALUES (1, 'Чай', 2550), (2, 'Кофе', 19900), (3, 'Сахар', 1205);",
      "expected": "Чай: 25 руб. 50 коп.\nКофе: 199 руб. 0 коп.\nСахар: 12 руб. 5 коп."
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price_cents INTEGER);\nINSERT INTO products VALUES (1, 'Хлеб', 99), (2, 'Молоко', 100);",
      "expected": "Хлеб: 0 руб. 99 коп.\nМолоко: 1 руб. 0 коп."
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price_cents INTEGER);\nINSERT INTO products VALUES (10, 'Ноутбук', 4999999), (11, 'Мышь', 150005);",
      "expected": "Ноутбук: 49999 руб. 99 коп.\nМышь: 1500 руб. 5 коп."
     }
    ]
   },
   {
    "q": "Выведите все задачи, которые НЕ отмечены как выполненные: и те, где done = false, и те, где статус неизвестен (done IS NULL). Помните о трёхзначной логике: условие done = false строки с NULL не находит.\n\nТаблицы:\ntasks — задачи. Столбцы:\n- id — целое число, номер задачи (первичный ключ);\n- title — строка, текст задачи;\n- done — BOOLEAN: true — выполнена, false — не выполнена, NULL — статус не указан.\n\nВыходные данные:\nОдин столбец: title.\nЗадачи, у которых done = false или done IS NULL, отсортированные по id по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT title\nFROM tasks\nWHERE done = false OR done IS NULL\nORDER BY id;",
    "method": "Сравнение NULL с чем угодно даёт не «истину», а «неизвестно», поэтому строки с done = NULL не проходят ни условие done = false, ни условие done = true. Чтобы их тоже получить, добавляем через OR проверку IS NULL. В PostgreSQL то же самое можно записать короче: WHERE done IS NOT TRUE.",
    "tests": [
     {
      "setup": "CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done BOOLEAN);\nINSERT INTO tasks VALUES (1, 'Купить хлеб', true), (2, 'Сделать уроки', NULL), (3, 'Позвонить маме', false), (4, 'Спорт', true);",
      "expected": "Сделать уроки\nПозвонить маме"
     },
     {
      "setup": "CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done BOOLEAN);\nINSERT INTO tasks VALUES (1, 'Выучить SQL', NULL), (2, 'Погулять', NULL);",
      "expected": "Выучить SQL\nПогулять"
     },
     {
      "setup": "CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done BOOLEAN);\nINSERT INTO tasks VALUES (5, 'Полить цветы', false), (6, 'Убраться', true), (7, 'Почитать', NULL);",
      "expected": "Полить цветы\nПочитать"
     }
    ]
   },
   {
    "q": "Таблица со всеми основными типами PostgreSQL (без автопроверки: UUID, массивы, JSONB и INTERVAL есть только в настоящем PostgreSQL).\n\nЧто сделать:\n1) Создайте таблицу events со столбцами: id — BIGINT GENERATED ALWAYS AS IDENTITY, первичный ключ; public_id — UUID, по умолчанию gen_random_uuid(); title — VARCHAR(150), NOT NULL; price — NUMERIC(10, 2), CHECK (price >= 0); is_online — BOOLEAN, по умолчанию false; tags — TEXT[], по умолчанию пустой массив '{}'; details — JSONB, по умолчанию пустой объект '{}'; starts_at — TIMESTAMPTZ; duration — INTERVAL.\n2) Вставьте одно событие и верните его id и public_id (RETURNING).\n3) Напишите запросы: события с тегом 'python' (= ANY(tags)); значение ключа speaker из details как текст (->>); события, у которых details содержит {\"level\": \"beginner\"} (@>); время окончания (starts_at + duration); цену, приведённую к целому двумя способами — через :: и через CAST.\n\nРезультат:\nГотовый скрипт. В psql \\d events покажет 9 столбцов с нужными типами, INSERT ... RETURNING вернёт id = 1 и случайный UUID, а каждый запрос — по одной строке для вставленного события.",
    "lang": "sql",
    "check": false,
    "solution": "CREATE TABLE events (\n    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    public_id  UUID NOT NULL DEFAULT gen_random_uuid(),\n    title      VARCHAR(150) NOT NULL,\n    price      NUMERIC(10, 2) NOT NULL CHECK (price >= 0),\n    is_online  BOOLEAN NOT NULL DEFAULT false,\n    tags       TEXT[] NOT NULL DEFAULT '{}',\n    details    JSONB NOT NULL DEFAULT '{}',\n    starts_at  TIMESTAMPTZ,\n    duration   INTERVAL\n);\n\nINSERT INTO events (title, price, is_online, tags, details, starts_at, duration)\nVALUES ('Митап по PostgreSQL', 1500.00, true,\n        ARRAY['postgres', 'python'],\n        '{\"speaker\": \"Анна\", \"level\": \"beginner\"}',\n        '2025-04-10 19:00+05', INTERVAL '2 hours 30 minutes')\nRETURNING id, public_id;\n\nSELECT title FROM events WHERE 'python' = ANY(tags);\nSELECT title, details ->> 'speaker' AS speaker FROM events;\nSELECT title FROM events WHERE details @> '{\"level\": \"beginner\"}';\nSELECT title, starts_at + duration AS ends_at FROM events;\nSELECT price::INTEGER, CAST(price AS INTEGER) FROM events;",
    "method": "GENERATED ALWAYS AS IDENTITY выдаёт id автоматически, а gen_random_uuid() — публичный идентификатор, который не стыдно показать в URL. NUMERIC(10, 2) с CHECK хранит цену точно. Пустой массив записывается как '{}', пустой JSON-объект — тоже '{}', но тип столбца определяет смысл. = ANY(tags) ищет элемент в массиве, ->> извлекает значение JSONB как текст, @> проверяет содержание (и может использовать GIN-индекс). TIMESTAMPTZ + INTERVAL даёт момент окончания. price::INTEGER и CAST(price AS INTEGER) — одно и то же, округление до целого."
   }
  ],
  "quiz": [
   {
    "q": "Какой тип выбрать для хранения цен?",
    "o": [
     "REAL",
     "DOUBLE PRECISION",
     "TEXT",
     "NUMERIC(12, 2)"
    ],
    "a": 3,
    "e": "NUMERIC хранит десятичные числа точно; float-типы дают ошибки округления вроде 0.30000000000000004."
   },
   {
    "q": "Что вернёт SELECT 7 / 2 в PostgreSQL?",
    "o": [
     "3.5",
     "3",
     "4",
     "Ошибку"
    ],
    "a": 1,
    "e": "Деление целых — целочисленное, дробная часть отбрасывается. Для 3.5 нужно 7 / 2.0 или 7::NUMERIC / 2."
   },
   {
    "q": "Что произойдёт при SELECT 1234.5::NUMERIC(5, 2)?",
    "o": [
     "1234.50",
     "ERROR: numeric field overflow",
     "234.50",
     "1234"
    ],
    "a": 1,
    "e": "NUMERIC(5, 2) оставляет только 3 цифры до точки, 1234 не помещается."
   },
   {
    "q": "Чем TEXT отличается от VARCHAR(n) в PostgreSQL?",
    "o": [
     "TEXT медленнее",
     "TEXT ограничен 255 символами",
     "VARCHAR хранит байты, а не символы",
     "VARCHAR(n) лишь добавляет проверку длины, хранятся одинаково"
    ],
    "a": 3,
    "e": "Оба типа хранятся одинаково и одинаково быстры; ограничение n — это проверка при записи."
   },
   {
    "q": "Какая строка НЕ приводится к BOOLEAN?",
    "o": [
     "'o'",
     "'yes'",
     "'off'",
     "'1'"
    ],
    "a": 0,
    "e": "'o' — неоднозначный префикс (on или off), поэтому ошибка."
   },
   {
    "q": "Что даст DATE '2024-01-31' + INTERVAL '1 month'?",
    "o": [
     "2024-03-02",
     "2024-02-28",
     "2024-02-29",
     "Ошибку"
    ],
    "a": 2,
    "e": "Если в целевом месяце нет 31-го числа, берётся последний день месяца; 2024 — високосный."
   },
   {
    "q": "С какого индекса нумеруются элементы массива PostgreSQL?",
    "o": [
     "1",
     "0",
     "-1",
     "Зависит от типа"
    ],
    "a": 0,
    "e": "Массивы SQL нумеруются с 1, а tags[100] за границей вернёт NULL."
   },
   {
    "q": "Чем ->> отличается от -> для JSONB?",
    "o": [
     "Ничем",
     "->> работает только с массивами",
     "->> возвращает TEXT, -> — JSONB",
     "-> возвращает TEXT, ->> — JSONB"
    ],
    "a": 2,
    "e": "info->'name' даёт JSONB \"Анна\" (с кавычками), info->>'name' — текст Анна."
   },
   {
    "q": "Что останется после '{\"a\": 1, \"a\": 2}'::JSONB?",
    "o": [
     "{\"a\": 1}",
     "{\"a\": [1, 2]}",
     "Ошибка",
     "{\"a\": 2}"
    ],
    "a": 3,
    "e": "JSONB хранит разобранный объект, и у повторяющихся ключей сохраняется последнее значение."
   },
   {
    "q": "Какая запись приведения типа — стандарт SQL и работает в разных СУБД?",
    "o": [
     "'42'::INTEGER",
     "CAST('42' AS INTEGER)",
     "INTEGER('42')",
     "TO_INT('42')"
    ],
    "a": 1,
    "e": ":: — сокращение PostgreSQL; CAST(... AS ...) — стандартный синтаксис."
   }
  ]
 }
]);
