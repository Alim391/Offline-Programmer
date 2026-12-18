addLessons("mysql", [
 {
  "id": "my-1",
  "body": "## Что такое база данных\n**База данных (БД)** — это упорядоченное хранилище информации, в котором данные лежат по строгим правилам. Благодаря этим правилам данные можно быстро найти, изменить и не потерять при сбое. Список пользователей сайта, каталог товаров интернет-магазина, история заказов, расписание занятий — всё это обычно хранится в базах данных.\n\nПочему бы просто не хранить всё в текстовом файле или JSON? Пока данных мало — можно. Но когда записей становятся тысячи и миллионы, а с ними одновременно работают сотни пользователей, появляются проблемы: поиск по файлу медленный, две программы, пишущие одновременно, портят файл, нет проверки корректности (возраст «абв», email повторяется). База данных решает эти задачи за нас.\n\n## Реляционная модель: таблицы, строки, столбцы\n**Реляционная** БД хранит данные в **таблицах** (от англ. relation — отношение). Таблица похожа на лист Excel, но со строгой структурой:\n- **столбец** (поле, колонка) — одно свойство объекта: имя, возраст, email. У каждого столбца есть **тип данных**, и все значения в нём одного типа;\n- **строка** (запись) — один объект: один студент, один товар, один заказ;\n- **ячейка** — значение конкретного поля у конкретной записи.\n\nПример таблицы students в текстовом виде:\n\n```text\nid | name   | age | email\n---+--------+-----+--------------------\n 1 | Алим   |  20 | alim@example.com\n 2 | Мадина |  22 | madina@example.com\n 3 | Тимур  |  19 | NULL\n```\n\nЗдесь три строки и четыре столбца. `NULL` означает «значение отсутствует» (email не указан) — это не пустая строка и не ноль, а именно «ничего». У каждой строки есть уникальный номер `id`, по которому её можно однозначно найти. Таблиц в одной базе обычно много, и они связаны между собой: например, таблица orders хранит в столбце `student_id` номер студента из таблицы students.\n\n## СУБД и MySQL\n**СУБД** (система управления базами данных) — программа, которая хранит базы данных на диске, выполняет запросы, следит за правилами и разграничивает доступ. Популярные реляционные СУБД: MySQL, PostgreSQL, SQLite, Microsoft SQL Server, Oracle.\n\n**MySQL** — одна из самых распространённых бесплатных СУБД с открытым кодом. На ней работают WordPress, огромное число сайтов и веб-приложений. Существует также полностью совместимый «форк» **MariaDB** — почти всё в этом курсе работает и в нём.\n\n### Клиент-серверная архитектура\nMySQL работает как **сервер**: это отдельная программа (процесс `mysqld`), которая постоянно запущена и слушает сетевой порт — по умолчанию **3306**. Программы-**клиенты** подключаются к серверу, передают SQL-запросы и получают результаты. Клиентом может быть:\n- консольная программа `mysql`;\n- графическая программа (MySQL Workbench, DBeaver, phpMyAdmin);\n- ваше приложение на Python, PHP, Java и т. д.\n\n```bash\n# подключение консольным клиентом: пользователь root, запросить пароль\nmysql -u root -p\n# подключение к удалённому серверу и сразу к базе school\nmysql -h 192.168.1.10 -P 3306 -u app -p school\n```\n\nДля сравнения: **SQLite** — встраиваемая СУБД, никакого сервера нет, вся база — один файл. Именно SQLite встроена в браузерную песочницу этого курса, поэтому автопроверяемые задачи выполняются на ней. Язык SQL у них почти одинаковый, а различия мы будем явно отмечать.\n\n> Один сервер MySQL хранит много баз данных, в каждой базе — много таблиц.\n\n## Язык SQL\n**SQL** (Structured Query Language, «язык структурированных запросов») — стандартный язык общения с реляционными СУБД. Вы не пишете, **как** искать данные, а описываете, **что** нужно получить, — остальное СУБД сделает сама.\n\nКоманды SQL делят на группы:\n- **DDL** (Data Definition Language) — описание структуры: `CREATE`, `ALTER`, `DROP`;\n- **DML** (Data Manipulation Language) — работа с данными: `INSERT`, `UPDATE`, `DELETE`, `SELECT`;\n- **DCL** (Data Control Language) — права доступа: `GRANT`, `REVOKE`;\n- **TCL** — транзакции: `START TRANSACTION`, `COMMIT`, `ROLLBACK`.\n\nПравила записи:\n- ключевые слова принято писать ЗАГЛАВНЫМИ (`SELECT`, `FROM`), хотя регистр для них не важен;\n- каждая команда завершается точкой с запятой `;`;\n- строковые значения пишутся в **одинарных** кавычках: `'Алим'`;\n- переносы строк и пробелы не важны — длинный запрос удобно разбивать на строки.\n\n### Комментарии\n```sql\n-- однострочный комментарий (после двух дефисов обязателен пробел)\n# однострочный комментарий в стиле MySQL (в SQLite не работает)\n/* многострочный\n   комментарий */\nSELECT 1;  -- комментарий в конце строки\n```\n\n## Создание базы данных: CREATE DATABASE, USE, SHOW\nНа сервере MySQL сначала создают базу, затем выбирают её для работы:\n\n```sql\nCREATE DATABASE school;                 -- создать базу\nCREATE DATABASE IF NOT EXISTS school    -- не ошибаться, если уже есть\n  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;\nSHOW DATABASES;                         -- список всех баз на сервере\nUSE school;                             -- сделать school текущей базой\nSELECT DATABASE();                      -- какая база выбрана сейчас\n-- результат: school\n```\n\n`CHARACTER SET utf8mb4` — кодировка, которая хранит любой текст, включая кириллицу и эмодзи. В MySQL 8 она используется по умолчанию, но в старых установках встречается `latin1`, и тогда русский текст превращается в «????». Всегда указывайте `utf8mb4`.\n\n> В SQLite нет команд CREATE DATABASE, USE и SHOW: база — это файл, который открывается при подключении.\n\n## Создание таблицы: CREATE TABLE\n```sql\nCREATE TABLE students (\n    id INT AUTO_INCREMENT PRIMARY KEY,\n    name VARCHAR(100) NOT NULL,\n    age INT,\n    email VARCHAR(255) UNIQUE,\n    city VARCHAR(50) DEFAULT 'Душанбе',\n    created_at DATETIME DEFAULT CURRENT_TIMESTAMP\n);\n```\nПосле имени таблицы в скобках через запятую перечисляются столбцы: **имя, тип, ограничения**. После последнего столбца запятой нет — это частая ошибка новичков. Если таблица уже существует, команда завершится ошибкой; чтобы этого избежать, пишут `CREATE TABLE IF NOT EXISTS students (...)`.\n\n## Основные типы данных MySQL\n- `INT` — целое число (от −2 147 483 648 до 2 147 483 647); `BIGINT` — очень большие целые; `TINYINT` — от −128 до 127;\n- `DECIMAL(10, 2)` — точное число с дробной частью: всего 10 цифр, из них 2 после запятой. Для денег используйте именно его, а не `FLOAT`;\n- `FLOAT`, `DOUBLE` — приближённые дробные числа (для измерений, координат);\n- `VARCHAR(n)` — строка переменной длины, не больше n символов: имена, email, названия;\n- `CHAR(n)` — строка фиксированной длины (коды стран `'TJ'`, `'RU'`);\n- `TEXT` — длинный текст (статьи, описания);\n- `DATE` — дата `'2024-09-01'`, `TIME` — время, `DATETIME` — дата и время `'2024-09-01 08:30:00'`;\n- `BOOLEAN` — в MySQL это синоним `TINYINT(1)`: `TRUE` хранится как 1, `FALSE` — как 0.\n\nВ SQLite типизация гибкая: она принимает объявления `INT`, `VARCHAR(100)`, `DATE` и т. п., но не проверяет длину строки. MySQL же в строгом режиме откажется сохранить в `VARCHAR(5)` строку из 10 символов.\n\n## Ограничения (constraints)\nОграничения — правила, которые СУБД проверяет при каждой записи. Они защищают данные от ошибок программиста.\n\n### PRIMARY KEY — первичный ключ\nСтолбец (или набор столбцов), значение которого **уникально** и **не бывает NULL**. По нему однозначно находят строку. В таблице может быть только один первичный ключ. Обычно это числовой `id`.\n\n### AUTO_INCREMENT — автоматическая нумерация\nОсобенность MySQL: если при вставке не указать значение `id`, сервер сам возьмёт следующее число (1, 2, 3, ...). Удалённые номера повторно не используются. В SQLite то же поведение даёт объявление `id INTEGER PRIMARY KEY` (а слово `AUTO_INCREMENT` SQLite не понимает — у неё своё `AUTOINCREMENT`). Поэтому в автопроверяемых задачах мы будем либо указывать `id` явно, либо объявлять `id INTEGER PRIMARY KEY` — такой код корректен в обеих СУБД.\n\n### NOT NULL, UNIQUE, DEFAULT, CHECK\n- `NOT NULL` — поле обязательно, пустым (NULL) быть не может;\n- `UNIQUE` — значения в столбце не повторяются (два студента не могут иметь один email). При этом NULL может встречаться несколько раз;\n- `DEFAULT значение` — что записать, если при вставке столбец не указан;\n- `CHECK (age >= 0)` — произвольное условие; в MySQL проверяется начиная с версии 8.0.16.\n\n```sql\nINSERT INTO students (name, email) VALUES ('Алим', 'a@x.tj');\nINSERT INTO students (name, email) VALUES ('Тимур', 'a@x.tj');\n-- ERROR 1062 (23000): Duplicate entry 'a@x.tj' for key 'students.email'\nINSERT INTO students (email) VALUES ('t@x.tj');\n-- ERROR 1364 (HY000): Field 'name' doesn't have a default value\n```\n\n## Добавление данных: INSERT\n```sql\n-- одна строка, столбцы перечислены явно\nINSERT INTO students (name, age, email)\nVALUES ('Алим', 20, 'alim@example.com');\n\n-- несколько строк одной командой — быстрее, чем по одной\nINSERT INTO students (name, age, email) VALUES\n    ('Мадина', 22, 'madina@example.com'),\n    ('Тимур', 19, NULL);\n```\nПравила:\n- количество и порядок значений в `VALUES` должны совпадать со списком столбцов;\n- столбцы, которых нет в списке, получат `DEFAULT` или `NULL` (а `id` — следующий номер AUTO_INCREMENT);\n- порядок столбцов в списке может быть любым: `INSERT INTO students (email, name) VALUES ('z@x.tj', 'Зарина')` — тоже правильно;\n- можно не писать список столбцов (`INSERT INTO students VALUES (...)`), но тогда нужно перечислить значения **всех** столбцов строго по порядку. Это хрупко: после добавления нового столбца запрос сломается. Всегда перечисляйте столбцы.\n\n### Копирование строк: INSERT ... SELECT\nВместо `VALUES` можно подставить запрос `SELECT` — тогда в таблицу вставятся все найденные им строки. Так переносят данные из временной таблицы импорта в рабочую:\n```sql\nINSERT INTO students (id, name, age)\nSELECT id, name, age FROM import_students;\n```\n\n## Просмотр данных: SELECT\n```sql\nSELECT * FROM students;                  -- все столбцы, все строки\nSELECT name, age FROM students;          -- только нужные столбцы\nSELECT * FROM students ORDER BY id;      -- упорядочить по id\nSELECT COUNT(*) FROM students;           -- сколько строк в таблице\n-- результат: 3\n```\n`*` означает «все столбцы». Важно: без `ORDER BY` СУБД **не обещает** никакого порядка строк — сегодня они идут по id, а завтра, после обновления сервера, могут прийти иначе. Если порядок важен, всегда пишите `ORDER BY`. Подробнее о SELECT — в следующем уроке.\n\n## Изучение структуры: SHOW TABLES и DESCRIBE\n```sql\nSHOW TABLES;              -- таблицы текущей базы\nDESCRIBE students;        -- или DESC students: столбцы, типы, ключи\nSHOW CREATE TABLE students;  -- полный текст команды создания\n```\nПримерный результат `DESCRIBE students`:\n```text\nField      | Type         | Null | Key | Default           | Extra\nid         | int          | NO   | PRI | NULL              | auto_increment\nname       | varchar(100) | NO   |     | NULL              |\nage        | int          | YES  |     | NULL              |\nemail      | varchar(255) | YES  | UNI | NULL              |\n```\nЭто команды MySQL; в SQLite аналоги — `.tables` и `.schema` в консоли или запрос к служебной таблице `sqlite_master`.\n\n## Изменение и удаление таблицы: ALTER TABLE, DROP TABLE\n```sql\nALTER TABLE students ADD COLUMN phone VARCHAR(20);     -- добавить столбец\nALTER TABLE students DROP COLUMN phone;                 -- удалить столбец\nALTER TABLE students MODIFY age TINYINT;                -- сменить тип (MySQL)\nALTER TABLE students RENAME COLUMN name TO full_name;   -- переименовать столбец\nDROP TABLE IF EXISTS old_students;                      -- удалить таблицу целиком\nTRUNCATE TABLE logs;                                     -- очистить таблицу (MySQL)\n```\nУ уже существующих строк новый столбец получит значение `DEFAULT` или `NULL`. `DROP TABLE` удаляет таблицу вместе со всеми данными безвозвратно — в рабочей базе так делают только после резервной копии.\n\n## Типичные ошибки\n- Двойные кавычки для строк: `'Алим'` — строка, а `\"Алим\"` в стандартном SQL — имя столбца (MySQL по умолчанию примет и то и другое, но привыкайте к одинарным).\n- Запятая после последнего столбца в `CREATE TABLE` — синтаксическая ошибка.\n- Число значений в `VALUES` не совпадает с числом столбцов: `Column count doesn't match value count`.\n- Забыли `USE имя_базы` — ошибка `No database selected`.\n- Использование `FLOAT` для денег: `0.1 + 0.2` превращается в `0.30000000000000004`. Берите `DECIMAL`.\n- Неправильная кодировка базы (`latin1`) — кириллица превращается в вопросы.\n\n> Практический совет: держите команды создания таблиц в отдельном .sql-файле. Его можно выполнить заново на новом сервере: mysql -u root -p school < schema.sql.\n",
  "tasks": [
   {
    "q": "Выведите всё содержимое таблицы students: все строки и все столбцы. Используйте SELECT * и сортировку ORDER BY.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст (может быть NULL);\n- city — строка, город.\nТаблица уже создана и заполнена. Количество строк и сами значения в разных тестах разные.\n\nВыходные данные:\nВсе столбцы в порядке их создания: id, name, age, city — значения в одной строке через «|».\nСтроки отсортированы по id по возрастанию.",
    "lang": "sql",
    "solution": "SELECT * FROM students ORDER BY id;",
    "method": "«*» означает все столбцы. ORDER BY id нужен, чтобы порядок строк был гарантированным: без него СУБД может вернуть строки в любом порядке.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (1, 'Алим', 20, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Мадина', 22, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (3, 'Тимур', 19, 'Душанбе');\n",
      "expected": "1|Алим|20|Душанбе\n2|Мадина|22|Худжанд\n3|Тимур|19|Душанбе"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (5, 'Зарина', 25, 'Бохтар');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Фарход', 18, 'Душанбе');\n",
      "expected": "2|Фарход|18|Душанбе\n5|Зарина|25|Бохтар"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (10, 'Нигина', 30, 'Куляб');\nINSERT INTO students (id, name, age, city) VALUES (11, 'Рустам', 21, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (7, 'Саид', 17, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (12, 'Лола', 24, 'Бохтар');\n",
      "expected": "7|Саид|17|Душанбе\n10|Нигина|30|Куляб\n11|Рустам|21|Худжанд\n12|Лола|24|Бохтар"
     }
    ]
   },
   {
    "q": "Выведите для каждого студента только два столбца: сначала имя, потом возраст.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст (может быть NULL);\n- city — строка, город.\n\nВыходные данные:\nДва столбца: name, затем age (именно в таком порядке).\nПо одной строке на каждого студента, строки отсортированы по id по возрастанию.",
    "lang": "sql",
    "solution": "SELECT name, age FROM students ORDER BY id;",
    "method": "Вместо «*» перечисляем нужные столбцы через запятую. Порядок столбцов в результате совпадает с порядком в списке SELECT, а не с порядком в таблице.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (1, 'Алим', 20, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Мадина', 22, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (3, 'Тимур', 19, 'Душанбе');\n",
      "expected": "Алим|20\nМадина|22\nТимур|19"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (5, 'Зарина', 25, 'Бохтар');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Фарход', 18, 'Душанбе');\n",
      "expected": "Фарход|18\nЗарина|25"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (10, 'Нигина', 30, 'Куляб');\nINSERT INTO students (id, name, age, city) VALUES (11, 'Рустам', 21, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (7, 'Саид', 17, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (12, 'Лола', 24, 'Бохтар');\n",
      "expected": "Саид|17\nНигина|30\nРустам|21\nЛола|24"
     }
    ]
   },
   {
    "q": "Добавьте в таблицу students новую студентку командой INSERT, а затем выведите всю таблицу.\nДанные новой строки: id = 100, name = Зарина, age = 19, city = Душанбе.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст (может быть NULL);\n- city — строка, город.\n\nВыходные данные:\nВсе столбцы (id, name, age, city) всех строк, включая добавленную.\nСтроки отсортированы по id по возрастанию (новая строка с id 100 окажется последней).",
    "lang": "sql",
    "solution": "INSERT INTO students (id, name, age, city)\nVALUES (100, 'Зарина', 19, 'Душанбе');\nSELECT * FROM students ORDER BY id;",
    "method": "INSERT INTO таблица (список столбцов) VALUES (значения). Строковые значения — в одинарных кавычках, числа — без кавычек. После вставки обычный SELECT показывает таблицу вместе с новой строкой.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (1, 'Алим', 20, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Мадина', 22, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (3, 'Тимур', 19, 'Душанбе');\n",
      "expected": "1|Алим|20|Душанбе\n2|Мадина|22|Худжанд\n3|Тимур|19|Душанбе\n100|Зарина|19|Душанбе"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (5, 'Зарина', 25, 'Бохтар');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Фарход', 18, 'Душанбе');\n",
      "expected": "2|Фарход|18|Душанбе\n5|Зарина|25|Бохтар\n100|Зарина|19|Душанбе"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (10, 'Нигина', 30, 'Куляб');\nINSERT INTO students (id, name, age, city) VALUES (11, 'Рустам', 21, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (7, 'Саид', 17, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (12, 'Лола', 24, 'Бохтар');\n",
      "expected": "7|Саид|17|Душанбе\n10|Нигина|30|Куляб\n11|Рустам|21|Худжанд\n12|Лола|24|Бохтар\n100|Зарина|19|Душанбе"
     }
    ]
   },
   {
    "q": "Одной командой INSERT (с двумя наборами значений в VALUES) добавьте двух студентов:\n- id 50, name Бахром, age 23, city Худжанд;\n- id 51, name Сабина, age 20, city Куляб.\nЗатем выведите номера и имена всех студентов.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст (может быть NULL);\n- city — строка, город.\n\nВыходные данные:\nДва столбца: id, name.\nВсе строки таблицы (старые и две новые), отсортированные по id по возрастанию.",
    "lang": "sql",
    "solution": "INSERT INTO students (id, name, age, city) VALUES\n    (50, 'Бахром', 23, 'Худжанд'),\n    (51, 'Сабина', 20, 'Куляб');\nSELECT id, name FROM students ORDER BY id;",
    "method": "После VALUES можно перечислить несколько наборов значений в скобках через запятую — это одна команда, она выполняется быстрее, чем несколько отдельных INSERT.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (1, 'Алим', 20, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Мадина', 22, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (3, 'Тимур', 19, 'Душанбе');\n",
      "expected": "1|Алим\n2|Мадина\n3|Тимур\n50|Бахром\n51|Сабина"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (5, 'Зарина', 25, 'Бохтар');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Фарход', 18, 'Душанбе');\n",
      "expected": "2|Фарход\n5|Зарина\n50|Бахром\n51|Сабина"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (10, 'Нигина', 30, 'Куляб');\nINSERT INTO students (id, name, age, city) VALUES (11, 'Рустам', 21, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (7, 'Саид', 17, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (12, 'Лола', 24, 'Бохтар');\n",
      "expected": "7|Саид\n10|Нигина\n11|Рустам\n12|Лола\n50|Бахром\n51|Сабина"
     }
    ]
   },
   {
    "q": "Добавьте студента, перечислив в INSERT только три столбца и в непривычном порядке: city = Истаравшан, name = Комрон, id = 77. Столбец age не указывайте вовсе. Затем выведите всю таблицу.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст (может быть NULL);\n- city — строка, город.\nУ столбца age нет значения по умолчанию (DEFAULT).\n\nВыходные данные:\nВсе столбцы (id, name, age, city) всех строк, отсортированные по id по возрастанию.\nУ новой строки в столбце age будет NULL — так и выводится: «77|Комрон|NULL|Истаравшан».",
    "lang": "sql",
    "solution": "INSERT INTO students (city, name, id)\nVALUES ('Истаравшан', 'Комрон', 77);\nSELECT * FROM students ORDER BY id;",
    "method": "Порядок столбцов в INSERT может быть любым — важно, чтобы значения шли в том же порядке. Столбец, не упомянутый в списке и не имеющий DEFAULT, получает NULL (в выводе — NULL).",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (1, 'Алим', 20, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Мадина', 22, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (3, 'Тимур', 19, 'Душанбе');\n",
      "expected": "1|Алим|20|Душанбе\n2|Мадина|22|Худжанд\n3|Тимур|19|Душанбе\n77|Комрон|NULL|Истаравшан"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (5, 'Зарина', 25, 'Бохтар');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Фарход', 18, 'Душанбе');\n",
      "expected": "2|Фарход|18|Душанбе\n5|Зарина|25|Бохтар\n77|Комрон|NULL|Истаравшан"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (10, 'Нигина', 30, 'Куляб');\nINSERT INTO students (id, name, age, city) VALUES (11, 'Рустам', 21, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (7, 'Саид', 17, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (12, 'Лола', 24, 'Бохтар');\n",
      "expected": "7|Саид|17|Душанбе\n10|Нигина|30|Куляб\n11|Рустам|21|Худжанд\n12|Лола|24|Бохтар\n77|Комрон|NULL|Истаравшан"
     }
    ]
   },
   {
    "q": "Добавьте в таблицу students новый столбец email типа VARCHAR(100) командой ALTER TABLE ... ADD COLUMN. Затем выведите номер, имя и почту каждого студента.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст (может быть NULL);\n- city — строка, город.\n\nВыходные данные:\nТри столбца: id, name, email.\nВсе строки, отсортированные по id по возрастанию. У всех существующих строк email ещё не заполнен, поэтому в третьем столбце будет NULL.",
    "lang": "sql",
    "solution": "ALTER TABLE students ADD COLUMN email VARCHAR(100);\nSELECT id, name, email FROM students ORDER BY id;",
    "method": "ALTER TABLE ... ADD COLUMN добавляет столбец в существующую таблицу. У уже существующих строк новое поле заполняется значением по умолчанию, а если его нет — NULL. Синтаксис ADD COLUMN одинаков в MySQL и SQLite.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (1, 'Алим', 20, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Мадина', 22, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (3, 'Тимур', 19, 'Душанбе');\n",
      "expected": "1|Алим|NULL\n2|Мадина|NULL\n3|Тимур|NULL"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (5, 'Зарина', 25, 'Бохтар');\nINSERT INTO students (id, name, age, city) VALUES (2, 'Фарход', 18, 'Душанбе');\n",
      "expected": "2|Фарход|NULL\n5|Зарина|NULL"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, age INT, city VARCHAR(50));\nINSERT INTO students (id, name, age, city) VALUES (10, 'Нигина', 30, 'Куляб');\nINSERT INTO students (id, name, age, city) VALUES (11, 'Рустам', 21, 'Худжанд');\nINSERT INTO students (id, name, age, city) VALUES (7, 'Саид', 17, 'Душанбе');\nINSERT INTO students (id, name, age, city) VALUES (12, 'Лола', 24, 'Бохтар');\n",
      "expected": "7|Саид|NULL\n10|Нигина|NULL\n11|Рустам|NULL\n12|Лола|NULL"
     }
    ]
   },
   {
    "q": "Создайте рабочую таблицу books и перенесите в неё все строки из таблицы import_books одной командой INSERT ... SELECT. Затем выведите содержимое books.\nСтруктура books: id — INT, первичный ключ; title — VARCHAR(200), NOT NULL; year — INT.\n\nТаблицы:\nimport_books — временная таблица с загруженными книгами. Столбцы:\n- id — целое число, номер книги;\n- title — строка, название;\n- year — целое число, год издания.\nТаблицы books до вашего запроса нет — её нужно создать.\n\nВыходные данные:\nВсе столбцы таблицы books: id, title, year.\nВсе перенесённые строки, отсортированные по id по возрастанию.",
    "lang": "sql",
    "solution": "CREATE TABLE books (\n    id INT PRIMARY KEY,\n    title VARCHAR(200) NOT NULL,\n    year INT\n);\nINSERT INTO books (id, title, year)\nSELECT id, title, year FROM import_books;\nSELECT * FROM books ORDER BY id;",
    "method": "CREATE TABLE описывает столбцы: имя, тип, ограничения. INSERT INTO ... SELECT вставляет в таблицу все строки, которые вернул запрос, — так данные переносят из таблицы импорта. В MySQL для id обычно добавили бы AUTO_INCREMENT, но здесь id приходят готовыми.",
    "tests": [
     {
      "setup": "CREATE TABLE import_books (id INT, title VARCHAR(200), year INT);\nINSERT INTO import_books VALUES (1, 'Война и мир', 1869);\nINSERT INTO import_books VALUES (2, 'Мастер и Маргарита', 1967);\n",
      "expected": "1|Война и мир|1869\n2|Мастер и Маргарита|1967"
     },
     {
      "setup": "CREATE TABLE import_books (id INT, title VARCHAR(200), year INT);\nINSERT INTO import_books VALUES (3, 'Шахнаме', 1010);\nINSERT INTO import_books VALUES (1, 'Рубаи', 1120);\nINSERT INTO import_books VALUES (2, 'Гулистан', 1258);\n",
      "expected": "1|Рубаи|1120\n2|Гулистан|1258\n3|Шахнаме|1010"
     },
     {
      "setup": "CREATE TABLE import_books (id INT, title VARCHAR(200), year INT);\nINSERT INTO import_books VALUES (10, 'Анна Каренина', 1877);\n",
      "expected": "10|Анна Каренина|1877"
     }
    ]
   },
   {
    "q": "Создайте таблицу todo и перенесите в неё задачи из import_tasks командой INSERT ... SELECT, указав только столбцы id и title (status не указывайте). Затем выведите содержимое todo.\nСтруктура todo: id — INT, первичный ключ; title — VARCHAR(100), NOT NULL; status — VARCHAR(20) со значением по умолчанию 'new'.\n\nТаблицы:\nimport_tasks — задачи для импорта. Столбцы:\n- id — целое число, номер задачи;\n- title — строка, текст задачи.\nТаблицы todo до вашего запроса нет — её нужно создать.\n\nВыходные данные:\nВсе столбцы таблицы todo: id, title, status.\nСтроки отсортированы по id по возрастанию. У каждой строки status = new (сработало значение по умолчанию).",
    "lang": "sql",
    "solution": "CREATE TABLE todo (\n    id INT PRIMARY KEY,\n    title VARCHAR(100) NOT NULL,\n    status VARCHAR(20) DEFAULT 'new'\n);\nINSERT INTO todo (id, title)\nSELECT id, title FROM import_tasks;\nSELECT * FROM todo ORDER BY id;",
    "method": "DEFAULT задаёт значение, которое СУБД подставит сама, если столбец не указан при вставке. Поэтому все перенесённые задачи получают status = new.",
    "tests": [
     {
      "setup": "CREATE TABLE import_tasks (id INT, title VARCHAR(100));\nINSERT INTO import_tasks VALUES (1, 'Купить хлеб');\nINSERT INTO import_tasks VALUES (2, 'Сделать уроки');\n",
      "expected": "1|Купить хлеб|new\n2|Сделать уроки|new"
     },
     {
      "setup": "CREATE TABLE import_tasks (id INT, title VARCHAR(100));\nINSERT INTO import_tasks VALUES (5, 'Позвонить маме');\n",
      "expected": "5|Позвонить маме|new"
     },
     {
      "setup": "CREATE TABLE import_tasks (id INT, title VARCHAR(100));\nINSERT INTO import_tasks VALUES (3, 'Полить цветы');\nINSERT INTO import_tasks VALUES (1, 'Выучить SQL');\nINSERT INTO import_tasks VALUES (2, 'Погулять');\n",
      "expected": "1|Выучить SQL|new\n2|Погулять|new\n3|Полить цветы|new"
     }
    ]
   },
   {
    "q": "Напишите для MySQL команду создания таблицы пользователей. Это задача без автопроверки: SQLite не понимает AUTO_INCREMENT и CHARSET, поэтому проверьте себя по эталонному решению.\n\nЧто сделать:\nНапишите одну команду CREATE TABLE users со столбцами:\n- id — целое, AUTO_INCREMENT, первичный ключ;\n- login — VARCHAR(50), обязательный (NOT NULL) и уникальный (UNIQUE);\n- email — VARCHAR(255);\n- is_admin — BOOLEAN, по умолчанию FALSE;\n- created_at — DATETIME, по умолчанию текущий момент (CURRENT_TIMESTAMP).\nПосле закрывающей скобки укажите кодировку таблицы utf8mb4, чтобы хранились кириллица и эмодзи.\n\nРезультат:\nГотовая команда CREATE TABLE. Если выполнить её в консоли MySQL, а затем DESCRIBE users; — вы увидите 5 столбцов с указанными типами, ключом PRI у id и UNI у login.",
    "check": false,
    "lang": "sql",
    "solution": "CREATE TABLE users (\n    id INT AUTO_INCREMENT PRIMARY KEY,\n    login VARCHAR(50) NOT NULL UNIQUE,\n    email VARCHAR(255),\n    is_admin BOOLEAN DEFAULT FALSE,\n    created_at DATETIME DEFAULT CURRENT_TIMESTAMP\n) DEFAULT CHARSET = utf8mb4;",
    "method": "AUTO_INCREMENT — особенность MySQL: сервер сам выдаёт следующий номер. BOOLEAN в MySQL хранится как TINYINT(1). DEFAULT CURRENT_TIMESTAMP записывает момент вставки. Кодировка utf8mb4 нужна для любых символов Юникода."
   },
   {
    "q": "Вы впервые подключились к серверу MySQL консольным клиентом (mysql -u root -p). Запишите по порядку команды первого сеанса. Задача без автопроверки.\n\nЧто сделать:\nНапишите по одной команде на строку, в таком порядке:\n1) показать список баз данных;\n2) создать базу library, только если её ещё нет, в кодировке utf8mb4;\n3) выбрать базу library для работы;\n4) показать список таблиц в ней;\n5) (после того как вы создадите таблицу books) показать структуру таблицы books.\n\nРезультат:\nПять команд: SHOW DATABASES; CREATE DATABASE IF NOT EXISTS ... CHARACTER SET utf8mb4; USE library; SHOW TABLES; DESCRIBE books;. Сначала SHOW TABLES покажет пустой список, а DESCRIBE — столбцы таблицы books.",
    "check": false,
    "lang": "sql",
    "solution": "SHOW DATABASES;\nCREATE DATABASE IF NOT EXISTS library CHARACTER SET utf8mb4;\nUSE library;\nSHOW TABLES;\n-- ... CREATE TABLE books (...);\nDESCRIBE books;",
    "method": "SHOW DATABASES и SHOW TABLES — служебные команды MySQL для просмотра объектов. USE выбирает текущую базу, без неё запросы к таблицам выдадут ошибку No database selected. DESCRIBE (или DESC) показывает столбцы, типы, ключи и значения по умолчанию."
   }
  ],
  "quiz": [
   {
    "q": "Как хранятся данные в реляционной базе данных?",
    "o": [
     "В виде дерева папок",
     "В таблицах из строк и столбцов",
     "В одном большом JSON-файле",
     "В переменных программы"
    ],
    "a": 1,
    "e": "Реляционная модель хранит данные в таблицах (отношениях): строка — запись, столбец — поле."
   },
   {
    "q": "Что такое СУБД?",
    "o": [
     "Язык запросов",
     "Отдельная таблица",
     "Программа, которая управляет базами данных",
     "Тип данных"
    ],
    "a": 2,
    "e": "СУБД (MySQL, PostgreSQL, SQLite) хранит базы, выполняет запросы и следит за правилами. SQL — язык, на котором с ней общаются."
   },
   {
    "q": "Какой порт по умолчанию слушает сервер MySQL?",
    "o": [
     "3306",
     "5432",
     "8080",
     "27017"
    ],
    "a": 0,
    "e": "3306 — стандартный порт MySQL. 5432 — PostgreSQL, 27017 — MongoDB."
   },
   {
    "q": "Что делает AUTO_INCREMENT в MySQL?",
    "o": [
     "Шифрует значение",
     "Удаляет старые строки",
     "Автоматически выдаёт следующий номер, если значение не указано",
     "Проверяет формат email"
    ],
    "a": 2,
    "e": "При вставке без id сервер сам берёт следующее число. В SQLite похожее поведение даёт INTEGER PRIMARY KEY."
   },
   {
    "q": "Какое свойство есть у первичного ключа?",
    "o": [
     "Может повторяться",
     "Может быть NULL",
     "Обязательно строкового типа",
     "Уникален и не бывает NULL"
    ],
    "a": 3,
    "e": "PRIMARY KEY однозначно идентифицирует строку: значения уникальны и не пустые."
   },
   {
    "q": "Какой тип лучше всего подходит для хранения цены товара?",
    "o": [
     "FLOAT",
     "DECIMAL(10, 2)",
     "VARCHAR(10)",
     "TEXT"
    ],
    "a": 1,
    "e": "DECIMAL хранит дробные числа точно, без ошибок округления, как у FLOAT."
   },
   {
    "q": "Какая команда показывает структуру таблицы students в MySQL?",
    "o": [
     "SHOW students;",
     "SELECT TABLE students;",
     "DESCRIBE students;",
     "STRUCT students;"
    ],
    "a": 2,
    "e": "DESCRIBE (или DESC) выводит столбцы, их типы, NULL/NOT NULL, ключи и значения по умолчанию."
   },
   {
    "q": "Что получит столбец, не указанный в INSERT, если у него нет DEFAULT и он не NOT NULL?",
    "o": [
     "0",
     "Пустую строку",
     "NULL",
     "Ошибку всегда"
    ],
    "a": 2,
    "e": "Без значения по умолчанию в столбец записывается NULL — «значение отсутствует»."
   },
   {
    "q": "Какая группа команд SQL описывает структуру базы (CREATE, ALTER, DROP)?",
    "o": [
     "DDL",
     "DML",
     "DCL",
     "TCL"
    ],
    "a": 0,
    "e": "DDL — Data Definition Language. DML — работа с данными (INSERT, SELECT...), DCL — права, TCL — транзакции."
   },
   {
    "q": "Зачем указывать кодировку utf8mb4 при создании базы?",
    "o": [
     "Чтобы запросы работали быстрее",
     "Чтобы корректно хранить кириллицу, эмодзи и любые символы",
     "Чтобы включить AUTO_INCREMENT",
     "Чтобы разрешить NULL"
    ],
    "a": 1,
    "e": "utf8mb4 — полноценный UTF-8. В старой кодировке latin1 русский текст превращается в вопросительные знаки."
   }
  ]
 },
 {
  "id": "my-2",
  "body": "## Запрос SELECT: общая схема\n`SELECT` — самая частая команда SQL. Она ничего не меняет в базе, а только **читает** данные и возвращает результат в виде новой (временной) таблицы. В этом уроке разберём, как выбирать нужные столбцы, вычислять значения на лету и фильтровать строки.\n\nПолная схема запроса, который мы научимся писать:\n```sql\nSELECT [DISTINCT] столбцы_или_выражения\nFROM таблица\nWHERE условие\nORDER BY столбец [ASC|DESC]\nLIMIT количество;\n```\nПорядок частей строгий: SELECT → FROM → WHERE → ORDER BY → LIMIT. Переставить их нельзя — будет синтаксическая ошибка.\n\nВо всех примерах используем таблицу:\n```text\nid | name   | age | city     | email               | score\n 1 | Алим   |  20 | Душанбе  | alim@gmail.com      |    87\n 2 | Мадина |  22 | Худжанд  | madina@mail.ru      |    95\n 3 | Тимур  |  17 | Душанбе  | NULL                |    64\n 4 | Зарина |  25 | Бохтар   | zarina@gmail.com    |    78\n 5 | Фарход |  19 | Худжанд  | farhod@mail.ru      |  NULL\n```\n\n## Выбор столбцов\n```sql\nSELECT * FROM students;              -- все столбцы\nSELECT name, city FROM students;     -- только два столбца\nSELECT city, name FROM students;     -- порядок столбцов задаёте вы\n```\nВ рабочем коде лучше перечислять нужные столбцы, а не писать `*`: меньше данных передаётся по сети, а код не сломается, если в таблицу добавят столбец.\n\n## Выражения и вычисляемые столбцы\nВ списке SELECT можно писать не только имена столбцов, но и выражения: арифметику, функции, константы.\n```sql\nSELECT name, age + 1 FROM students;            -- возраст через год\nSELECT name, score * 2 FROM students;\nSELECT 2 + 3 * 4;                              -- 14, таблица не нужна\nSELECT UPPER(name), LENGTH(email) FROM students;\n```\nАрифметика: `+`, `-`, `*`, `/`, остаток `%` (в MySQL также `MOD`). Внимание к делению: в MySQL `7 / 2` даёт `3.5000`, а в SQLite деление целых — целое: `3`. Для целочисленного деления в MySQL есть `DIV`: `7 DIV 2` → 3.\n\nЛюбая арифметика с `NULL` даёт `NULL`: у Фархода `score + 10` будет NULL.\n\n### Склейка строк: отличие MySQL\nВ MySQL строки склеивают функцией `CONCAT`:\n```sql\nSELECT CONCAT(name, ' из города ', city) FROM students;\n-- Алим из города Душанбе\n```\nВ SQLite и стандартном SQL для этого служит оператор `||`. Ловушка: в MySQL по умолчанию `||` означает логическое ИЛИ, поэтому `'a' || 'b'` вернёт 0. Пишите `CONCAT` в MySQL и `||` в SQLite.\n\n## Псевдонимы: AS\nПсевдоним (alias) — новое имя столбца в результате. Он делает вывод понятнее и позволяет ссылаться на вычисленный столбец в `ORDER BY`.\n```sql\nSELECT name AS student, age + 1 AS next_age FROM students;\nSELECT name AS \"Имя студента\" FROM students;   -- с пробелами — в кавычках\nSELECT name student FROM students;             -- AS можно опустить, но лучше писать\n```\nПсевдонимы бывают и у таблиц: `SELECT s.name FROM students AS s` — это пригодится, когда в запросе несколько таблиц.\n\n> Псевдоним из SELECT нельзя использовать в WHERE: WHERE выполняется раньше, чем вычисляется список SELECT. В ORDER BY — можно.\n\n## Уникальные значения: DISTINCT\n`DISTINCT` убирает из результата повторяющиеся строки:\n```sql\nSELECT DISTINCT city FROM students ORDER BY city;\n-- Бохтар\n-- Душанбе\n-- Худжанд\nSELECT DISTINCT city, age FROM students;  -- уникальны ПАРЫ (city, age)\n```\nDISTINCT действует на всю строку результата целиком, а не на первый столбец. NULL считается одним значением: несколько NULL превратятся в один.\n\n## Фильтрация строк: WHERE\n`WHERE` оставляет только строки, для которых условие истинно.\n```sql\nSELECT name FROM students WHERE age >= 20;\nSELECT * FROM students WHERE city = 'Душанбе';\nSELECT * FROM students WHERE city <> 'Душанбе';   -- не равно, также !=\n```\nОператоры сравнения: `=`, `<>` или `!=`, `<`, `>`, `<=`, `>=`. Обратите внимание: сравнение — одиночное `=`, а не `==` как в Python.\n\nСтроки сравниваются в алфавитном порядке: `name < 'М'` — имена, идущие по алфавиту раньше «М». В MySQL сравнение строк по умолчанию **не чувствительно к регистру** (`'алим' = 'Алим'` истинно) — это определяет «сопоставление» (collation) столбца, например `utf8mb4_0900_ai_ci`, где `ci` — case insensitive. В SQLite `=` чувствительно к регистру. Поэтому в задачах пишите значения в том же регистре, что и в данных.\n\n## Логические операторы AND, OR, NOT\n```sql\n-- оба условия\nSELECT * FROM students WHERE city = 'Душанбе' AND age >= 18;\n-- хотя бы одно\nSELECT * FROM students WHERE city = 'Бохтар' OR score > 90;\n-- отрицание\nSELECT * FROM students WHERE NOT city = 'Душанбе';\n```\n\n### Приоритет: AND сильнее OR\n`AND` выполняется раньше `OR`, как умножение раньше сложения. Это источник частых ошибок:\n```sql\n-- Задумка: студенты из Душанбе или Худжанда младше 20 лет\nSELECT name FROM students\nWHERE city = 'Душанбе' OR city = 'Худжанд' AND age < 20;\n-- На деле: (все из Душанбе) ИЛИ (из Худжанда И младше 20)\n-- Результат: Алим, Тимур, Фарход — Алиму 20, он лишний!\n\nSELECT name FROM students\nWHERE (city = 'Душанбе' OR city = 'Худжанд') AND age < 20;\n-- Результат: Тимур, Фарход — правильно\n```\nПравило: смешиваете AND и OR — ставьте скобки, даже если уверены в приоритете.\n\n## Диапазон: BETWEEN\n```sql\nSELECT name, age FROM students WHERE age BETWEEN 18 AND 22;\n-- то же самое: age >= 18 AND age <= 22 (обе границы ВКЛЮЧЕНЫ)\nSELECT name FROM students WHERE age NOT BETWEEN 18 AND 22;\n```\nМеньшее значение пишется первым: `BETWEEN 22 AND 18` не найдёт ничего. BETWEEN работает и с датами: `WHERE created_at BETWEEN '2024-01-01' AND '2024-12-31'`.\n\n## Список значений: IN\n```sql\nSELECT * FROM students WHERE city IN ('Душанбе', 'Бохтар');\n-- то же, что city = 'Душанбе' OR city = 'Бохтар'\nSELECT * FROM students WHERE id NOT IN (1, 3, 5);\n```\nIN короче цепочки OR и легче читается. Ловушка: если в списке `NOT IN` окажется NULL, запрос не вернёт ни одной строки — сравнение с NULL даёт «неизвестно».\n\n## Поиск по шаблону: LIKE\n```sql\nSELECT name FROM students WHERE name LIKE 'М%';           -- начинается с М\nSELECT name FROM students WHERE email LIKE '%@gmail.com'; -- заканчивается\nSELECT name FROM students WHERE name LIKE '%ри%';         -- содержит «ри»\nSELECT name FROM students WHERE name LIKE '_лим';         -- 4 буквы, конец «лим»\nSELECT name FROM students WHERE email NOT LIKE '%@mail.ru';\n```\n- `%` — любое количество любых символов, в том числе ноль;\n- `_` — ровно один любой символ.\n\nЧтобы найти сам символ `%` или `_`, его экранируют: `LIKE '100!%' ESCAPE '!'`. Регистр: в MySQL LIKE обычно не чувствителен к регистру (зависит от collation), в SQLite не чувствителен только для латиницы. Для поиска с учётом регистра в MySQL пишут `LIKE BINARY 'А%'`.\n\n> Шаблон, начинающийся с %, не может использовать индекс — на больших таблицах такой поиск медленный.\n\n## Работа с NULL: IS NULL и IS NOT NULL\n`NULL` — не значение, а его отсутствие. Любое сравнение с NULL (`=`, `<>`, `>`) даёт не TRUE и не FALSE, а UNKNOWN, и строка в результат не попадает.\n```sql\nSELECT name FROM students WHERE email = NULL;      -- ничего! ошибка новичка\nSELECT name FROM students WHERE email IS NULL;     -- Тимур\nSELECT name FROM students WHERE email IS NOT NULL; -- остальные\nSELECT name FROM students WHERE score <> 100;      -- Фарход (score NULL) НЕ попадёт\n```\nЗамена NULL на значение при выводе: `IFNULL(score, 0)` в MySQL и SQLite, стандартная `COALESCE(score, 0)` — везде.\n\n## Сортировка: ORDER BY\n```sql\nSELECT name, score FROM students ORDER BY score;          -- по возрастанию (ASC)\nSELECT name, score FROM students ORDER BY score DESC;     -- по убыванию\nSELECT name, city FROM students ORDER BY city, name;      -- сначала по городу, при равенстве — по имени\nSELECT name, age * 12 AS months FROM students ORDER BY months DESC;\n```\nСортировать можно по нескольким столбцам; у каждого своё направление: `ORDER BY city ASC, score DESC`. NULL при сортировке по возрастанию идут первыми и в MySQL, и в SQLite.\n\n## Ограничение количества: LIMIT и OFFSET\n```sql\nSELECT name, score FROM students ORDER BY score DESC LIMIT 3;   -- топ-3\nSELECT name FROM students ORDER BY id LIMIT 2 OFFSET 2;         -- строки 3-4\nSELECT name FROM students ORDER BY id LIMIT 2, 2;               -- то же в форме MySQL: смещение, количество\n```\n`LIMIT` без `ORDER BY` возвращает «какие-то» строки — почти всегда это ошибка. LIMIT/OFFSET используют для постраничного вывода: страница n при размере 10 — `LIMIT 10 OFFSET (n - 1) * 10`.\n\n## Порядок выполнения запроса\nПишем запрос в одном порядке, а СУБД выполняет его в другом:\n- FROM — берётся таблица;\n- WHERE — отбрасываются лишние строки;\n- SELECT — вычисляются столбцы и псевдонимы;\n- DISTINCT — удаляются повторы;\n- ORDER BY — сортировка;\n- LIMIT — отрезается нужное количество.\n\nИменно поэтому псевдоним из SELECT неизвестен в WHERE, но доступен в ORDER BY.\n\n## Типичные ошибки и советы\n- `WHERE email = NULL` вместо `IS NULL`.\n- Смешали AND и OR без скобок.\n- Строка в двойных кавычках или без кавычек: `WHERE city = Душанбе` — СУБД решит, что это имя столбца.\n- `LIMIT` без `ORDER BY`.\n- `SELECT *` в коде приложения — выбирайте только нужные столбцы.\n- Использовали `||` для склейки строк в MySQL — нужен `CONCAT`.\n\n> Проверяйте запрос по частям: сначала SELECT * FROM таблица LIMIT 10, потом добавляйте WHERE по одному условию и смотрите, как меняется результат.\n",
  "tasks": [
   {
    "q": "Выведите имя и возраст студентов, которым больше 21 года (строго больше: студент ровно 21 года не подходит).\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст в годах;\n- city — строка, город;\n- email — строка, адрес почты (может быть NULL — почта не указана);\n- score — целое число, балл за тест (может быть NULL).\n\nВыходные данные:\nДва столбца: name, age.\nТолько строки с age > 21, отсортированные по id по возрастанию.",
    "lang": "sql",
    "solution": "SELECT name, age FROM students WHERE age > 21 ORDER BY id;",
    "method": "Нужные столбцы перечисляем после SELECT, условие пишем в WHERE. «Старше 21» — строгое сравнение >, поэтому 21-летние не попадут.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Алим', 20, 'Душанбе', 'alim@gmail.com', 87);\nINSERT INTO students VALUES (2, 'Мадина', 22, 'Худжанд', 'madina@mail.ru', 95);\nINSERT INTO students VALUES (3, 'Тимур', 17, 'Душанбе', NULL, 64);\nINSERT INTO students VALUES (4, 'Зарина', 25, 'Бохтар', 'zarina@gmail.com', 78);\nINSERT INTO students VALUES (5, 'Фарход', 19, 'Худжанд', 'farhod@mail.ru', NULL);\nINSERT INTO students VALUES (6, 'Нигина', 31, 'Алматы', 'nigina@mail.ru', 91);\n",
      "expected": "Мадина|22\nЗарина|25\nНигина|31"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Рустам', 18, 'Алматы', 'rustam@mail.ru', 70);\nINSERT INTO students VALUES (2, 'Лола', 23, 'Душанбе', NULL, 99);\nINSERT INTO students VALUES (3, 'Саид', 29, 'Ташкент', 'said@yandex.ru', 55);\nINSERT INTO students VALUES (4, 'Сабина', 21, 'Алматы', NULL, 82);\nINSERT INTO students VALUES (5, 'Бахром', 16, 'Худжанд', 'bahrom@gmail.com', 88);\n",
      "expected": "Лола|23\nСаид|29"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (10, 'Комрон', 30, 'Душанбе', 'komron@mail.ru', 60);\nINSERT INTO students VALUES (11, 'Дилноза', 35, 'Ташкент', 'dilnoza@gmail.com', 73);\nINSERT INTO students VALUES (12, 'Шахло', 18, 'Ташкент', NULL, NULL);\nINSERT INTO students VALUES (13, 'Умед', 22, 'Бохтар', 'umed@mail.ru', 91);\nINSERT INTO students VALUES (14, 'Парвина', 19, 'Душанбе', 'parvina@mail.ru', 45);\nINSERT INTO students VALUES (15, 'Икром', 24, 'Худжанд', NULL, 80);\n",
      "expected": "Комрон|30\nДилноза|35\nУмед|22\nИкром|24"
     }
    ]
   },
   {
    "q": "Найдите студентов, у которых почта на домене mail.ru, то есть email заканчивается на «@mail.ru». Используйте LIKE с символом %.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст в годах;\n- city — строка, город;\n- email — строка, адрес почты (может быть NULL — почта не указана);\n- score — целое число, балл за тест (может быть NULL).\n\nВыходные данные:\nДва столбца: name, email.\nТолько подходящие строки, отсортированные по id по возрастанию. Студенты без почты (NULL) не выводятся.",
    "lang": "sql",
    "solution": "SELECT name, email FROM students\nWHERE email LIKE '%@mail.ru'\nORDER BY id;",
    "method": "Знак % в начале шаблона означает «любые символы перед», значит строка должна оканчиваться на @mail.ru. Строки с email = NULL в результат не попадают: LIKE с NULL даёт UNKNOWN.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Алим', 20, 'Душанбе', 'alim@gmail.com', 87);\nINSERT INTO students VALUES (2, 'Мадина', 22, 'Худжанд', 'madina@mail.ru', 95);\nINSERT INTO students VALUES (3, 'Тимур', 17, 'Душанбе', NULL, 64);\nINSERT INTO students VALUES (4, 'Зарина', 25, 'Бохтар', 'zarina@gmail.com', 78);\nINSERT INTO students VALUES (5, 'Фарход', 19, 'Худжанд', 'farhod@mail.ru', NULL);\nINSERT INTO students VALUES (6, 'Нигина', 31, 'Алматы', 'nigina@mail.ru', 91);\n",
      "expected": "Мадина|madina@mail.ru\nФарход|farhod@mail.ru\nНигина|nigina@mail.ru"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Рустам', 18, 'Алматы', 'rustam@mail.ru', 70);\nINSERT INTO students VALUES (2, 'Лола', 23, 'Душанбе', NULL, 99);\nINSERT INTO students VALUES (3, 'Саид', 29, 'Ташкент', 'said@yandex.ru', 55);\nINSERT INTO students VALUES (4, 'Сабина', 21, 'Алматы', NULL, 82);\nINSERT INTO students VALUES (5, 'Бахром', 16, 'Худжанд', 'bahrom@gmail.com', 88);\n",
      "expected": "Рустам|rustam@mail.ru"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (10, 'Комрон', 30, 'Душанбе', 'komron@mail.ru', 60);\nINSERT INTO students VALUES (11, 'Дилноза', 35, 'Ташкент', 'dilnoza@gmail.com', 73);\nINSERT INTO students VALUES (12, 'Шахло', 18, 'Ташкент', NULL, NULL);\nINSERT INTO students VALUES (13, 'Умед', 22, 'Бохтар', 'umed@mail.ru', 91);\nINSERT INTO students VALUES (14, 'Парвина', 19, 'Душанбе', 'parvina@mail.ru', 45);\nINSERT INTO students VALUES (15, 'Икром', 24, 'Худжанд', NULL, 80);\n",
      "expected": "Комрон|komron@mail.ru\nУмед|umed@mail.ru\nПарвина|parvina@mail.ru"
     }
    ]
   },
   {
    "q": "Выведите имена студентов, которые живут в Душанбе или Алматы и при этом им от 18 до 30 лет включительно. Используйте IN для городов и BETWEEN для возраста.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст в годах;\n- city — строка, город;\n- email — строка, адрес почты (может быть NULL — почта не указана);\n- score — целое число, балл за тест (может быть NULL).\n\nВыходные данные:\nОдин столбец: name.\nТолько подходящие строки, отсортированные по id по возрастанию.",
    "lang": "sql",
    "solution": "SELECT name FROM students\nWHERE city IN ('Душанбе', 'Алматы')\n  AND age BETWEEN 18 AND 30\nORDER BY id;",
    "method": "IN заменяет цепочку city = ... OR city = ..., а BETWEEN — пару условий age >= 18 AND age <= 30 (границы включены).",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Алим', 20, 'Душанбе', 'alim@gmail.com', 87);\nINSERT INTO students VALUES (2, 'Мадина', 22, 'Худжанд', 'madina@mail.ru', 95);\nINSERT INTO students VALUES (3, 'Тимур', 17, 'Душанбе', NULL, 64);\nINSERT INTO students VALUES (4, 'Зарина', 25, 'Бохтар', 'zarina@gmail.com', 78);\nINSERT INTO students VALUES (5, 'Фарход', 19, 'Худжанд', 'farhod@mail.ru', NULL);\nINSERT INTO students VALUES (6, 'Нигина', 31, 'Алматы', 'nigina@mail.ru', 91);\n",
      "expected": "Алим"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Рустам', 18, 'Алматы', 'rustam@mail.ru', 70);\nINSERT INTO students VALUES (2, 'Лола', 23, 'Душанбе', NULL, 99);\nINSERT INTO students VALUES (3, 'Саид', 29, 'Ташкент', 'said@yandex.ru', 55);\nINSERT INTO students VALUES (4, 'Сабина', 21, 'Алматы', NULL, 82);\nINSERT INTO students VALUES (5, 'Бахром', 16, 'Худжанд', 'bahrom@gmail.com', 88);\n",
      "expected": "Рустам\nЛола\nСабина"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (10, 'Комрон', 30, 'Душанбе', 'komron@mail.ru', 60);\nINSERT INTO students VALUES (11, 'Дилноза', 35, 'Ташкент', 'dilnoza@gmail.com', 73);\nINSERT INTO students VALUES (12, 'Шахло', 18, 'Ташкент', NULL, NULL);\nINSERT INTO students VALUES (13, 'Умед', 22, 'Бохтар', 'umed@mail.ru', 91);\nINSERT INTO students VALUES (14, 'Парвина', 19, 'Душанбе', 'parvina@mail.ru', 45);\nINSERT INTO students VALUES (15, 'Икром', 24, 'Худжанд', NULL, 80);\n",
      "expected": "Комрон\nПарвина"
     }
    ]
   },
   {
    "q": "Найдите студентов, у которых не указана почта (email равен NULL). Помните: сравнение «= NULL» не работает, нужно IS NULL.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст в годах;\n- city — строка, город;\n- email — строка, адрес почты (может быть NULL — почта не указана);\n- score — целое число, балл за тест (может быть NULL).\n\nВыходные данные:\nДва столбца: id, name.\nТолько строки, где email — NULL, отсортированные по id по возрастанию.",
    "lang": "sql",
    "solution": "SELECT id, name FROM students WHERE email IS NULL ORDER BY id;",
    "method": "Сравнение email = NULL всегда даёт UNKNOWN и не находит ничего. Для проверки отсутствия значения служит IS NULL.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Алим', 20, 'Душанбе', 'alim@gmail.com', 87);\nINSERT INTO students VALUES (2, 'Мадина', 22, 'Худжанд', 'madina@mail.ru', 95);\nINSERT INTO students VALUES (3, 'Тимур', 17, 'Душанбе', NULL, 64);\nINSERT INTO students VALUES (4, 'Зарина', 25, 'Бохтар', 'zarina@gmail.com', 78);\nINSERT INTO students VALUES (5, 'Фарход', 19, 'Худжанд', 'farhod@mail.ru', NULL);\nINSERT INTO students VALUES (6, 'Нигина', 31, 'Алматы', 'nigina@mail.ru', 91);\n",
      "expected": "3|Тимур"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Рустам', 18, 'Алматы', 'rustam@mail.ru', 70);\nINSERT INTO students VALUES (2, 'Лола', 23, 'Душанбе', NULL, 99);\nINSERT INTO students VALUES (3, 'Саид', 29, 'Ташкент', 'said@yandex.ru', 55);\nINSERT INTO students VALUES (4, 'Сабина', 21, 'Алматы', NULL, 82);\nINSERT INTO students VALUES (5, 'Бахром', 16, 'Худжанд', 'bahrom@gmail.com', 88);\n",
      "expected": "2|Лола\n4|Сабина"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (10, 'Комрон', 30, 'Душанбе', 'komron@mail.ru', 60);\nINSERT INTO students VALUES (11, 'Дилноза', 35, 'Ташкент', 'dilnoza@gmail.com', 73);\nINSERT INTO students VALUES (12, 'Шахло', 18, 'Ташкент', NULL, NULL);\nINSERT INTO students VALUES (13, 'Умед', 22, 'Бохтар', 'umed@mail.ru', 91);\nINSERT INTO students VALUES (14, 'Парвина', 19, 'Душанбе', 'parvina@mail.ru', 45);\nINSERT INTO students VALUES (15, 'Икром', 24, 'Худжанд', NULL, 80);\n",
      "expected": "12|Шахло\n15|Икром"
     }
    ]
   },
   {
    "q": "Выведите список городов, в которых живут студенты, — каждый город только один раз (DISTINCT).\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст в годах;\n- city — строка, город;\n- email — строка, адрес почты (может быть NULL — почта не указана);\n- score — целое число, балл за тест (может быть NULL).\n\nВыходные данные:\nОдин столбец: city.\nКаждый город один раз, города отсортированы по алфавиту (ORDER BY city).",
    "lang": "sql",
    "solution": "SELECT DISTINCT city FROM students ORDER BY city;",
    "method": "DISTINCT убирает повторяющиеся строки результата, ORDER BY city сортирует по алфавиту.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Алим', 20, 'Душанбе', 'alim@gmail.com', 87);\nINSERT INTO students VALUES (2, 'Мадина', 22, 'Худжанд', 'madina@mail.ru', 95);\nINSERT INTO students VALUES (3, 'Тимур', 17, 'Душанбе', NULL, 64);\nINSERT INTO students VALUES (4, 'Зарина', 25, 'Бохтар', 'zarina@gmail.com', 78);\nINSERT INTO students VALUES (5, 'Фарход', 19, 'Худжанд', 'farhod@mail.ru', NULL);\nINSERT INTO students VALUES (6, 'Нигина', 31, 'Алматы', 'nigina@mail.ru', 91);\n",
      "expected": "Алматы\nБохтар\nДушанбе\nХуджанд"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Рустам', 18, 'Алматы', 'rustam@mail.ru', 70);\nINSERT INTO students VALUES (2, 'Лола', 23, 'Душанбе', NULL, 99);\nINSERT INTO students VALUES (3, 'Саид', 29, 'Ташкент', 'said@yandex.ru', 55);\nINSERT INTO students VALUES (4, 'Сабина', 21, 'Алматы', NULL, 82);\nINSERT INTO students VALUES (5, 'Бахром', 16, 'Худжанд', 'bahrom@gmail.com', 88);\n",
      "expected": "Алматы\nДушанбе\nТашкент\nХуджанд"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (10, 'Комрон', 30, 'Душанбе', 'komron@mail.ru', 60);\nINSERT INTO students VALUES (11, 'Дилноза', 35, 'Ташкент', 'dilnoza@gmail.com', 73);\nINSERT INTO students VALUES (12, 'Шахло', 18, 'Ташкент', NULL, NULL);\nINSERT INTO students VALUES (13, 'Умед', 22, 'Бохтар', 'umed@mail.ru', 91);\nINSERT INTO students VALUES (14, 'Парвина', 19, 'Душанбе', 'parvina@mail.ru', 45);\nINSERT INTO students VALUES (15, 'Икром', 24, 'Худжанд', NULL, 80);\n",
      "expected": "Бохтар\nДушанбе\nТашкент\nХуджанд"
     }
    ]
   },
   {
    "q": "Для каждого заказа посчитайте его сумму price * qty и дайте этому столбцу имя total. Выведите только заказы, сумма которых не меньше 1000.\n\nТаблицы:\norders — заказы. Столбцы:\n- id — целое число, номер заказа (первичный ключ);\n- product — строка, название товара;\n- price — целое число, цена одной штуки;\n- qty — целое число, количество штук.\n\nВыходные данные:\nДва столбца: product, total (total = price * qty).\nТолько строки, где total ≥ 1000.\nСортировка: по total по убыванию; при равных суммах — по product по алфавиту.",
    "lang": "sql",
    "solution": "SELECT product, price * qty AS total\nFROM orders\nWHERE price * qty >= 1000\nORDER BY total DESC, product;",
    "method": "Вычисляемый столбец получает имя через AS. В WHERE псевдоним использовать нельзя (WHERE выполняется до SELECT), поэтому выражение повторяем. В ORDER BY псевдоним доступен. Второй ключ сортировки решает порядок при равных суммах.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, product VARCHAR(100), price INT, qty INT);\nINSERT INTO orders VALUES (1, 'Ноутбук', 5000, 1);\nINSERT INTO orders VALUES (2, 'Мышь', 150, 4);\nINSERT INTO orders VALUES (3, 'Кабель', 30, 10);\nINSERT INTO orders VALUES (4, 'Монитор', 1200, 2);\nINSERT INTO orders VALUES (5, 'Флешка', 100, 10);\n",
      "expected": "Ноутбук|5000\nМонитор|2400\nФлешка|1000"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, product VARCHAR(100), price INT, qty INT);\nINSERT INTO orders VALUES (1, 'Чай', 25, 8);\nINSERT INTO orders VALUES (2, 'Кофе', 200, 5);\nINSERT INTO orders VALUES (3, 'Сахар', 12, 3);\n",
      "expected": "Кофе|1000"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER PRIMARY KEY, product VARCHAR(100), price INT, qty INT);\nINSERT INTO orders VALUES (1, 'Телефон', 3000, 1);\nINSERT INTO orders VALUES (2, 'Чехол', 80, 3);\nINSERT INTO orders VALUES (3, 'Наушники', 500, 2);\nINSERT INTO orders VALUES (4, 'Зарядка', 250, 4);\nINSERT INTO orders VALUES (5, 'Плёнка', 40, 30);\n",
      "expected": "Телефон|3000\nПлёнка|1200\nЗарядка|1000\nНаушники|1000"
     }
    ]
   },
   {
    "q": "Выведите имена студентов, которые живут в Душанбе или в Худжанде и при этом младше 20 лет (age < 20). Помните, что AND выполняется раньше OR, — поставьте скобки.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст в годах;\n- city — строка, город;\n- email — строка, адрес почты (может быть NULL — почта не указана);\n- score — целое число, балл за тест (может быть NULL).\n\nВыходные данные:\nОдин столбец: name.\nТолько подходящие строки, отсортированные по id по возрастанию.",
    "lang": "sql",
    "solution": "SELECT name FROM students\nWHERE (city = 'Душанбе' OR city = 'Худжанд') AND age < 20\nORDER BY id;",
    "method": "AND выполняется раньше OR. Без скобок условие означало бы «все из Душанбе ИЛИ (из Худжанда И младше 20)». Скобки задают нужный порядок проверки.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Алим', 20, 'Душанбе', 'alim@gmail.com', 87);\nINSERT INTO students VALUES (2, 'Мадина', 22, 'Худжанд', 'madina@mail.ru', 95);\nINSERT INTO students VALUES (3, 'Тимур', 17, 'Душанбе', NULL, 64);\nINSERT INTO students VALUES (4, 'Зарина', 25, 'Бохтар', 'zarina@gmail.com', 78);\nINSERT INTO students VALUES (5, 'Фарход', 19, 'Худжанд', 'farhod@mail.ru', NULL);\nINSERT INTO students VALUES (6, 'Нигина', 31, 'Алматы', 'nigina@mail.ru', 91);\n",
      "expected": "Тимур\nФарход"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Рустам', 18, 'Алматы', 'rustam@mail.ru', 70);\nINSERT INTO students VALUES (2, 'Лола', 23, 'Душанбе', NULL, 99);\nINSERT INTO students VALUES (3, 'Саид', 29, 'Ташкент', 'said@yandex.ru', 55);\nINSERT INTO students VALUES (4, 'Сабина', 21, 'Алматы', NULL, 82);\nINSERT INTO students VALUES (5, 'Бахром', 16, 'Худжанд', 'bahrom@gmail.com', 88);\n",
      "expected": "Бахром"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (10, 'Комрон', 30, 'Душанбе', 'komron@mail.ru', 60);\nINSERT INTO students VALUES (11, 'Дилноза', 35, 'Ташкент', 'dilnoza@gmail.com', 73);\nINSERT INTO students VALUES (12, 'Шахло', 18, 'Ташкент', NULL, NULL);\nINSERT INTO students VALUES (13, 'Умед', 22, 'Бохтар', 'umed@mail.ru', 91);\nINSERT INTO students VALUES (14, 'Парвина', 19, 'Душанбе', 'parvina@mail.ru', 45);\nINSERT INTO students VALUES (15, 'Икром', 24, 'Худжанд', NULL, 80);\n",
      "expected": "Парвина"
     }
    ]
   },
   {
    "q": "Выведите студентов, которые живут НЕ в Душанбе и НЕ в Худжанде, и при этом их почта НЕ на gmail.com (email не заканчивается на «@gmail.com»). Студенты без почты (NULL) в результат не попадают: условие NOT LIKE для NULL не выполняется.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст в годах;\n- city — строка, город;\n- email — строка, адрес почты (может быть NULL — почта не указана);\n- score — целое число, балл за тест (может быть NULL).\n\nВыходные данные:\nДва столбца: name, city.\nТолько подходящие строки, отсортированные по name по алфавиту.",
    "lang": "sql",
    "solution": "SELECT name, city FROM students\nWHERE city NOT IN ('Душанбе', 'Худжанд')\n  AND email NOT LIKE '%@gmail.com'\nORDER BY name;",
    "method": "NOT IN исключает значения из списка, NOT LIKE — строки, подходящие под шаблон. Для email = NULL выражение NOT LIKE даёт UNKNOWN, поэтому такие строки тоже отбрасываются.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Алим', 20, 'Душанбе', 'alim@gmail.com', 87);\nINSERT INTO students VALUES (2, 'Мадина', 22, 'Худжанд', 'madina@mail.ru', 95);\nINSERT INTO students VALUES (3, 'Тимур', 17, 'Душанбе', NULL, 64);\nINSERT INTO students VALUES (4, 'Зарина', 25, 'Бохтар', 'zarina@gmail.com', 78);\nINSERT INTO students VALUES (5, 'Фарход', 19, 'Худжанд', 'farhod@mail.ru', NULL);\nINSERT INTO students VALUES (6, 'Нигина', 31, 'Алматы', 'nigina@mail.ru', 91);\n",
      "expected": "Нигина|Алматы"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Рустам', 18, 'Алматы', 'rustam@mail.ru', 70);\nINSERT INTO students VALUES (2, 'Лола', 23, 'Душанбе', NULL, 99);\nINSERT INTO students VALUES (3, 'Саид', 29, 'Ташкент', 'said@yandex.ru', 55);\nINSERT INTO students VALUES (4, 'Сабина', 21, 'Алматы', NULL, 82);\nINSERT INTO students VALUES (5, 'Бахром', 16, 'Худжанд', 'bahrom@gmail.com', 88);\n",
      "expected": "Рустам|Алматы\nСаид|Ташкент"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (10, 'Комрон', 30, 'Душанбе', 'komron@mail.ru', 60);\nINSERT INTO students VALUES (11, 'Дилноза', 35, 'Ташкент', 'dilnoza@gmail.com', 73);\nINSERT INTO students VALUES (12, 'Шахло', 18, 'Ташкент', NULL, NULL);\nINSERT INTO students VALUES (13, 'Умед', 22, 'Бохтар', 'umed@mail.ru', 91);\nINSERT INTO students VALUES (14, 'Парвина', 19, 'Душанбе', 'parvina@mail.ru', 45);\nINSERT INTO students VALUES (15, 'Икром', 24, 'Худжанд', NULL, 80);\n",
      "expected": "Умед|Бохтар"
     }
    ]
   },
   {
    "q": "Выведите трёх лучших студентов по баллу score. Студентов без балла (score равен NULL) не учитывайте. Если подходящих студентов меньше трёх, выведите всех.\n\nТаблицы:\nstudents — студенты. Столбцы:\n- id — целое число, уникальный номер студента (первичный ключ);\n- name — строка, имя;\n- age — целое число, возраст в годах;\n- city — строка, город;\n- email — строка, адрес почты (может быть NULL — почта не указана);\n- score — целое число, балл за тест (может быть NULL).\n\nВыходные данные:\nДва столбца: name, score.\nНе больше 3 строк (LIMIT 3).\nСортировка: по score по убыванию; при равных баллах — по name по алфавиту.",
    "lang": "sql",
    "solution": "SELECT name, score FROM students\nWHERE score IS NOT NULL\nORDER BY score DESC, name\nLIMIT 3;",
    "method": "Сначала отфильтровываем NULL, затем сортируем по убыванию и отрезаем первые три строки LIMIT. LIMIT без ORDER BY вернул бы произвольные строки.",
    "tests": [
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Алим', 20, 'Душанбе', 'alim@gmail.com', 87);\nINSERT INTO students VALUES (2, 'Мадина', 22, 'Худжанд', 'madina@mail.ru', 95);\nINSERT INTO students VALUES (3, 'Тимур', 17, 'Душанбе', NULL, 64);\nINSERT INTO students VALUES (4, 'Зарина', 25, 'Бохтар', 'zarina@gmail.com', 78);\nINSERT INTO students VALUES (5, 'Фарход', 19, 'Худжанд', 'farhod@mail.ru', NULL);\nINSERT INTO students VALUES (6, 'Нигина', 31, 'Алматы', 'nigina@mail.ru', 91);\n",
      "expected": "Мадина|95\nНигина|91\nАлим|87"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (1, 'Рустам', 18, 'Алматы', 'rustam@mail.ru', 70);\nINSERT INTO students VALUES (2, 'Лола', 23, 'Душанбе', NULL, 99);\nINSERT INTO students VALUES (3, 'Саид', 29, 'Ташкент', 'said@yandex.ru', 55);\nINSERT INTO students VALUES (4, 'Сабина', 21, 'Алматы', NULL, 82);\nINSERT INTO students VALUES (5, 'Бахром', 16, 'Худжанд', 'bahrom@gmail.com', 88);\n",
      "expected": "Лола|99\nБахром|88\nСабина|82"
     },
     {
      "setup": "CREATE TABLE students (id INTEGER PRIMARY KEY, name VARCHAR(100), age INT, city VARCHAR(50), email VARCHAR(100), score INT);\nINSERT INTO students VALUES (10, 'Комрон', 30, 'Душанбе', 'komron@mail.ru', 60);\nINSERT INTO students VALUES (11, 'Дилноза', 35, 'Ташкент', 'dilnoza@gmail.com', 73);\nINSERT INTO students VALUES (12, 'Шахло', 18, 'Ташкент', NULL, NULL);\nINSERT INTO students VALUES (13, 'Умед', 22, 'Бохтар', 'umed@mail.ru', 91);\nINSERT INTO students VALUES (14, 'Парвина', 19, 'Душанбе', 'parvina@mail.ru', 45);\nINSERT INTO students VALUES (15, 'Икром', 24, 'Худжанд', NULL, 80);\n",
      "expected": "Умед|91\nИкром|80\nДилноза|73"
     }
    ]
   },
   {
    "q": "Запрос для настоящего MySQL (без автопроверки: SQLite не понимает CONCAT и LIKE BINARY). Таблица students та же: id, name, age, city, email, score.\n\nЧто сделать:\nНапишите один запрос SELECT, который:\n- выводит один столбец info — строку вида «Алим (Душанбе)», склеенную функцией CONCAT из name, « (», city и «)»;\n- берёт только студентов, чьё имя начинается с заглавной буквы «А» (с учётом регистра — LIKE BINARY 'А%');\n- сортирует по name;\n- показывает вторую страницу по 5 строк (строки с 6-й по 10-ю): LIMIT 5, 5 или LIMIT 5 OFFSET 5.\nОтдельно ответьте одной фразой: почему в MySQL нельзя склеивать строки оператором ||?\n\nРезультат:\nГотовый запрос и ответ: в MySQL по умолчанию || — это логическое ИЛИ, поэтому 'a' || 'b' вернёт 0, а не 'ab'.",
    "check": false,
    "lang": "sql",
    "solution": "SELECT CONCAT(name, ' (', city, ')') AS info\nFROM students\nWHERE name LIKE BINARY 'А%'\nORDER BY name\nLIMIT 5, 5;   -- то же: LIMIT 5 OFFSET 5",
    "method": "В MySQL строки склеивает CONCAT, а || по умолчанию — логическое ИЛИ (результат будет 0 или 1). LIKE BINARY сравнивает байты, то есть с учётом регистра. Форма LIMIT смещение, количество — особенность MySQL; переносимая запись — LIMIT 5 OFFSET 5."
   }
  ],
  "quiz": [
   {
    "q": "Какая часть запроса отбирает строки по условию?",
    "o": [
     "ORDER BY",
     "WHERE",
     "LIMIT",
     "DISTINCT"
    ],
    "a": 1,
    "e": "WHERE оставляет только строки, для которых условие истинно."
   },
   {
    "q": "Что делает DISTINCT?",
    "o": [
     "Сортирует строки",
     "Считает строки",
     "Убирает повторяющиеся строки результата",
     "Удаляет дубликаты из таблицы навсегда"
    ],
    "a": 2,
    "e": "DISTINCT влияет только на результат запроса, данные в таблице не меняются."
   },
   {
    "q": "Что означает символ _ в шаблоне LIKE?",
    "o": [
     "Ровно один любой символ",
     "Любое количество символов",
     "Пробел",
     "Цифру"
    ],
    "a": 0,
    "e": "_ — ровно один символ, % — любое количество (в том числе ноль)."
   },
   {
    "q": "Включает ли условие age BETWEEN 18 AND 25 значение 25?",
    "o": [
     "Нет",
     "Только для дат",
     "Да, обе границы включены",
     "Зависит от версии MySQL"
    ],
    "a": 2,
    "e": "BETWEEN a AND b равносильно >= a AND <= b."
   },
   {
    "q": "Как правильно найти строки, где email не указан?",
    "o": [
     "email = NULL",
     "email == NULL",
     "email = ''",
     "email IS NULL"
    ],
    "a": 3,
    "e": "Любое сравнение с NULL через = даёт UNKNOWN. Для NULL есть специальный оператор IS NULL."
   },
   {
    "q": "Что вернёт WHERE city = 'A' OR city = 'B' AND age < 20?",
    "o": [
     "Всех из A, а из B — только младше 20",
     "Только тех, кто младше 20, из A или B",
     "Ничего",
     "Ошибку"
    ],
    "a": 0,
    "e": "AND сильнее OR: условие читается как city = 'A' OR (city = 'B' AND age < 20). Нужны скобки."
   },
   {
    "q": "Как склеить строки name и city в MySQL?",
    "o": [
     "name || city",
     "name + city",
     "CONCAT(name, city)",
     "JOIN(name, city)"
    ],
    "a": 2,
    "e": "В MySQL || по умолчанию — логическое ИЛИ, а + выполняет числовое сложение. Для строк — CONCAT."
   },
   {
    "q": "Почему псевдоним из SELECT нельзя использовать в WHERE?",
    "o": [
     "Это запрещено только в SQLite",
     "WHERE выполняется раньше, чем вычисляется список SELECT",
     "Псевдонимы работают только с таблицами",
     "Можно, если взять в кавычки"
    ],
    "a": 1,
    "e": "Логический порядок: FROM → WHERE → SELECT → ORDER BY → LIMIT. В ORDER BY псевдоним уже известен."
   },
   {
    "q": "Что вернёт SELECT name FROM students ORDER BY id LIMIT 2 OFFSET 4?",
    "o": [
     "Строки 4 и 5",
     "Строки 2 и 4",
     "Первые 4 строки",
     "Строки 5 и 6 по порядку id"
    ],
    "a": 3,
    "e": "OFFSET 4 пропускает первые четыре строки, LIMIT 2 берёт две следующие — пятую и шестую."
   },
   {
    "q": "Какой оператор означает «не равно» в SQL?",
    "o": [
     "<>",
     "=!",
     "><",
     "NOT=="
    ],
    "a": 0,
    "e": "Стандартный оператор — <>, MySQL и SQLite также понимают !=."
   }
  ]
 },
 {
  "id": "mysql-89",
  "body": "## MySQL в реальных приложениях\nВ предыдущих уроках мы писали SQL-запросы руками. В настоящих программах запросы к MySQL отправляет код: веб-сервер на Django или FastAPI, бот, скрипт выгрузки отчётов. В этом уроке разберём, как работать с MySQL из Python: как подключиться, выполнять CRUD-операции безопасно, управлять транзакциями, ускорять запросы индексами, соединять таблицы, вызывать хранимые процедуры и переиспользовать соединения через пул.\n\nНемного о самой MySQL, что важно для программиста:\n- актуальные версии — 8.0 и 8.4 LTS; MariaDB — совместимый форк, те же драйверы работают и с ней;\n- данные таблиц хранит **движок** (storage engine). По умолчанию это **InnoDB**: он поддерживает транзакции, внешние ключи и блокировки на уровне строк. Старый движок MyISAM транзакций не умеет — не используйте его для новых таблиц;\n- уровень изоляции транзакций по умолчанию — `REPEATABLE READ`;\n- кодировка по умолчанию в MySQL 8 — `utf8mb4`.\n\n```sql\nSELECT VERSION();                       -- 8.0.36\nSHOW ENGINES;                           -- список движков, InnoDB — DEFAULT\nSHOW TABLE STATUS LIKE 'users';         -- движок и размер конкретной таблицы\n```\n\n### Стандарт DB-API 2.0\nВсе драйверы баз данных в Python следуют стандарту **PEP 249 (DB-API 2.0)**, поэтому код для MySQL, PostgreSQL и SQLite выглядит почти одинаково:\n- `connect(...)` возвращает объект **соединения** (connection);\n- `conn.cursor()` создаёт **курсор** — объект, через который выполняются запросы;\n- `cur.execute(sql, params)` выполняет запрос, `cur.executemany(sql, seq)` — один запрос для многих наборов параметров;\n- `cur.fetchone()`, `cur.fetchmany(n)`, `cur.fetchall()` — получение строк результата;\n- `conn.commit()` / `conn.rollback()` — подтверждение или отмена транзакции;\n- `cur.close()`, `conn.close()` — освобождение ресурсов.\n\nОтличается только **стиль параметров** (`paramstyle`): MySQL-драйверы используют `%s`, а встроенный `sqlite3` — `?`. В автопроверяемых задачах урока мы используем `sqlite3` из стандартной библиотеки как «тренажёр»: логика CRUD и транзакций та же, нужно лишь помнить про `?` вместо `%s`.\n\n## MySQL Connector/Python\n**MySQL Connector/Python** — официальный драйвер от Oracle, написан на чистом Python (есть и ускоренное C-расширение).\n\n```bash\npip install mysql-connector-python\n```\n\n```python\nimport mysql.connector\n\nconn = mysql.connector.connect(\n    host=\"localhost\",\n    port=3306,\n    user=\"app\",\n    password=\"secret\",\n    database=\"shop\",\n)\ncur = conn.cursor()\ncur.execute(\"SELECT id, name, price FROM products ORDER BY id LIMIT 3\")\nfor row in cur.fetchall():\n    print(row)\n# (1, 'Чай', Decimal('25.00'))\n# (2, 'Кофе', Decimal('200.00'))\n# (3, 'Сахар', Decimal('12.50'))\ncur.close()\nconn.close()\n```\nОбратите внимание: столбцы `DECIMAL` приходят в Python как `decimal.Decimal`, `DATETIME` — как `datetime.datetime`, `NULL` — как `None`.\n\nПолезные возможности курсора Connector:\n- `conn.cursor(dictionary=True)` — строки возвращаются словарями: `{'id': 1, 'name': 'Чай', ...}`;\n- `conn.cursor(buffered=True)` — результат сразу целиком загружается в память (без этого нельзя начать новый запрос, пока не прочитан предыдущий результат — ошибка `Unread result found`);\n- `cur.lastrowid` — id, присвоенный AUTO_INCREMENT при последнем INSERT;\n- `cur.rowcount` — сколько строк затронул UPDATE/DELETE.\n\n## PyMySQL\n**PyMySQL** — популярный драйвер, написанный полностью на Python, без зависимостей. Его используют SQLAlchemy (`mysql+pymysql://`), многие Django- и Flask-проекты, а асинхронный `aiomysql` построен на нём.\n\n```bash\npip install PyMySQL\n```\n\n```python\nimport pymysql\n\nconn = pymysql.connect(\n    host=\"localhost\",\n    user=\"app\",\n    password=\"secret\",\n    database=\"shop\",\n    charset=\"utf8mb4\",\n    cursorclass=pymysql.cursors.DictCursor,   # строки — словари\n)\nwith conn:\n    with conn.cursor() as cur:\n        cur.execute(\"SELECT id, name FROM products WHERE price < %s\", (100,))\n        print(cur.fetchall())\n# [{'id': 1, 'name': 'Чай'}, {'id': 3, 'name': 'Сахар'}]\n```\nКурсор PyMySQL — контекстный менеджер: `with conn.cursor() as cur` закроет его автоматически. Какой драйвер выбрать? Для большинства задач они взаимозаменяемы: Connector — официальный и поддерживает пул соединений «из коробки», PyMySQL — лёгкий и привычен в экосистеме SQLAlchemy.\n\n## Подключение\n### Параметры подключения\n- `host` и `port` (по умолчанию 3306) — где работает сервер; `unix_socket` — подключение через сокет на той же машине;\n- `user`, `password` — учётные данные; приложению создают отдельного пользователя только с нужными правами, а не используют root;\n- `database` — база по умолчанию (аналог `USE`);\n- `charset=\"utf8mb4\"` — кодировка соединения;\n- `connect_timeout`, `autocommit`, параметры SSL (`ssl_ca` и др.).\n\n### Пароли не хранят в коде\n```python\nimport os\nimport mysql.connector\n\nconfig = {\n    \"host\": os.environ.get(\"DB_HOST\", \"localhost\"),\n    \"port\": int(os.environ.get(\"DB_PORT\", \"3306\")),\n    \"user\": os.environ[\"DB_USER\"],\n    \"password\": os.environ[\"DB_PASSWORD\"],\n    \"database\": os.environ[\"DB_NAME\"],\n}\nconn = mysql.connector.connect(**config)\n```\nЧасто настройки собирают в одну строку подключения (DSN/URL) вида `mysql://app:secret@localhost:3306/shop` — так их принимают SQLAlchemy и многие фреймворки.\n\n### Обработка ошибок\n```python\nfrom mysql.connector import Error, errorcode\n\ntry:\n    conn = mysql.connector.connect(**config)\nexcept Error as e:\n    if e.errno == errorcode.ER_ACCESS_DENIED_ERROR:\n        print(\"Неверный логин или пароль\")\n    elif e.errno == errorcode.ER_BAD_DB_ERROR:\n        print(\"База не существует\")\n    else:\n        print(\"Ошибка:\", e)\n```\nВ PyMySQL ошибки — `pymysql.err.OperationalError`, `IntegrityError` (нарушение UNIQUE/внешнего ключа), `ProgrammingError` (ошибка в SQL). Закрывайте соединения всегда — лучше через `with` или `try/finally`: каждое открытое соединение занимает ресурсы сервера, а их число ограничено (`max_connections`, по умолчанию 151).\n\n## CRUD: создание, чтение, изменение, удаление\nCRUD — Create, Read, Update, Delete — четыре базовые операции с данными, им соответствуют `INSERT`, `SELECT`, `UPDATE`, `DELETE`.\n\n### Параметризованные запросы и SQL-инъекции\nГлавное правило: **никогда не вставляйте значения в SQL через f-строки или конкатенацию**.\n```python\nname = input()          # пользователь ввёл:  ' OR '1'='1\n# ОПАСНО:\ncur.execute(f\"SELECT * FROM users WHERE name = '{name}'\")\n# получится WHERE name = '' OR '1'='1' — вернутся ВСЕ пользователи\n# ПРАВИЛЬНО: значение передаётся отдельно, драйвер экранирует его сам\ncur.execute(\"SELECT * FROM users WHERE name = %s\", (name,))\n```\n`%s` здесь — не форматирование строк Python, а **заполнитель** драйвера; `%s` пишут для любых типов (числа, даты, строки) и без кавычек. Параметры передаются кортежем: для одного значения — `(name,)` с запятой. Есть и именованный стиль: `WHERE id = %(id)s` с параметром-словарём `{\"id\": 5}`.\n\nЗаполнители работают только для **значений**. Имена таблиц и столбцов подставить через `%s` нельзя — если они приходят извне, их проверяют по «белому списку» или регулярным выражением.\n\n### Все четыре операции\n```python\n# CREATE\ncur.execute(\n    \"INSERT INTO products (name, price) VALUES (%s, %s)\",\n    (\"Мёд\", 150),\n)\nprint(cur.lastrowid)                     # 4 — id новой строки\ncur.executemany(\n    \"INSERT INTO products (name, price) VALUES (%s, %s)\",\n    [(\"Хлеб\", 5), (\"Молоко\", 12)],\n)\n# READ\ncur.execute(\"SELECT id, name, price FROM products WHERE price > %s ORDER BY id\", (10,))\nrows = cur.fetchall()\ncur.execute(\"SELECT name FROM products WHERE id = %s\", (4,))\nrow = cur.fetchone()                     # ('Мёд',) или None, если не нашлось\n# UPDATE\ncur.execute(\"UPDATE products SET price = %s WHERE id = %s\", (160, 4))\nprint(cur.rowcount)                      # 1 — изменена одна строка\n# DELETE\ncur.execute(\"DELETE FROM products WHERE id = %s\", (4,))\nconn.commit()                            # без commit изменения пропадут!\n```\n`executemany` для INSERT драйверы MySQL превращают в один многострочный `INSERT ... VALUES (...), (...)`, что в десятки раз быстрее цикла с `execute`.\n\n### То же на sqlite3 (тренажёр)\n```python\nimport sqlite3\nconn = sqlite3.connect(\":memory:\")\ncur = conn.cursor()\ncur.execute(\"CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER)\")\ncur.execute(\"INSERT INTO products (name, price) VALUES (?, ?)\", (\"Мёд\", 150))\nprint(cur.lastrowid)                     # 1\ncur.execute(\"UPDATE products SET price = ? WHERE name = ?\", (160, \"Мёд\"))\nprint(cur.execute(\"SELECT * FROM products\").fetchall())   # [(1, 'Мёд', 160)]\nconn.commit()\n```\n\n## Транзакции\n**Транзакция** — группа операций, которая выполняется по принципу «всё или ничего». Классический пример — перевод денег: списать со счёта A и зачислить на счёт B. Если программа упадёт между двумя UPDATE, деньги не должны исчезнуть.\n\nСвойства **ACID**:\n- **Atomicity** (атомарность) — либо все изменения, либо ни одного;\n- **Consistency** (согласованность) — база переходит из одного корректного состояния в другое;\n- **Isolation** (изоляция) — параллельные транзакции не видят «полуготовых» изменений друг друга;\n- **Durability** (долговечность) — после COMMIT данные переживут сбой.\n\nВ SQL: `START TRANSACTION; ... COMMIT;` или `ROLLBACK;`. В Python-драйверах MySQL **autocommit по умолчанию выключен**: первая изменяющая команда неявно начинает транзакцию, и пока вы не вызовете `conn.commit()`, изменения видны только вашему соединению. Закрыли соединение без commit — изменения отменены.\n\n```python\ntry:\n    conn.start_transaction()             # в PyMySQL: conn.begin()\n    cur.execute(\"SELECT balance FROM accounts WHERE id = %s FOR UPDATE\", (1,))\n    (balance,) = cur.fetchone()\n    if balance < 100:\n        raise ValueError(\"Недостаточно средств\")\n    cur.execute(\"UPDATE accounts SET balance = balance - %s WHERE id = %s\", (100, 1))\n    cur.execute(\"UPDATE accounts SET balance = balance + %s WHERE id = %s\", (100, 2))\n    conn.commit()\nexcept Exception:\n    conn.rollback()                      # отменяем ВСЁ, что было после начала\n    raise\n```\n`SELECT ... FOR UPDATE` блокирует прочитанную строку до конца транзакции, чтобы параллельный перевод не прочитал тот же старый баланс. В `sqlite3` удобен контекстный менеджер: `with conn:` делает commit при успехе и rollback при исключении.\n\nУровни изоляции (от слабого к строгому): `READ UNCOMMITTED`, `READ COMMITTED`, `REPEATABLE READ` (по умолчанию в InnoDB), `SERIALIZABLE`. Меняются командой `SET TRANSACTION ISOLATION LEVEL READ COMMITTED`. Держите транзакции короткими: долгая транзакция держит блокировки и мешает другим.\n\n## Индексы\n**Индекс** — дополнительная структура (в InnoDB — B-дерево), которая позволяет найти строки без просмотра всей таблицы, как алфавитный указатель в книге. Без индекса поиск `WHERE email = ...` в таблице из миллиона строк читает миллион строк (full table scan), с индексом — несколько страниц.\n\n```sql\nCREATE INDEX idx_users_email ON users (email);\nCREATE UNIQUE INDEX uq_users_login ON users (login);      -- ещё и гарантирует уникальность\nCREATE INDEX idx_orders_user_date ON orders (user_id, created_at);  -- составной\nSHOW INDEX FROM orders;\nDROP INDEX idx_users_email ON users;\n```\nPRIMARY KEY и UNIQUE автоматически создают индекс. В InnoDB таблица физически упорядочена по первичному ключу (кластерный индекс).\n\n### Правило левого префикса\nСоставной индекс `(user_id, created_at, status)` отсортирован сначала по `user_id`, потом по `created_at`, потом по `status` — как телефонный справочник по фамилии, затем по имени. Поэтому он помогает, только если условие использует столбцы **с начала**:\n- `WHERE user_id = 5` — индекс используется (1 столбец);\n- `WHERE user_id = 5 AND created_at = '2024-05-01'` — используется (2 столбца);\n- `WHERE created_at = '2024-05-01'` — НЕ используется: нет первого столбца;\n- `WHERE user_id = 5 AND status = 'paid'` — используется только `user_id`, на `status` цепочка прерывается.\n\n### Когда индекс не помогает\n- функция над столбцом: `WHERE YEAR(created_at) = 2024` — пишите диапазон `created_at >= '2024-01-01' AND created_at < '2025-01-01'`;\n- шаблон с `%` в начале: `LIKE '%gmail.com'`;\n- столбец с малым числом разных значений (пол, логический флаг) — выигрыш мал.\n\nИндексы не бесплатны: они занимают место и замедляют INSERT/UPDATE/DELETE, ведь каждый индекс нужно обновлять. Создавайте их под реальные частые запросы.\n\n## Соединения таблиц (JOIN)\nДанные разнесены по таблицам (users, orders), а JOIN собирает их обратно в одном запросе.\n```sql\n-- INNER JOIN: только пользователи, у которых есть заказы\nSELECT u.name, o.amount\nFROM users AS u\nJOIN orders AS o ON o.user_id = u.id\nORDER BY u.name, o.amount;\n\n-- LEFT JOIN: все пользователи, даже без заказов (у них amount = NULL)\nSELECT u.name, COALESCE(SUM(o.amount), 0) AS total\nFROM users AS u\nLEFT JOIN orders AS o ON o.user_id = u.id\nGROUP BY u.id, u.name\nORDER BY total DESC, u.name;\n```\n`ON` задаёт условие сопоставления строк. `GROUP BY` собирает строки с одинаковым пользователем в группу, а `SUM` суммирует внутри группы; `COALESCE` заменяет NULL у пользователей без заказов на 0. Если нужно число заказов, пишут `COUNT(o.id)`: функция `COUNT(столбец)` считает только значения, которые не NULL, поэтому у пользователя без заказов получится 0, а `COUNT(*)` дал бы 1 (он считает саму строку группы). Столбцы в ON и WHERE для соединений (`orders.user_id`) обязательно индексируют — иначе JOIN больших таблиц становится очень медленным.\n\nИз Python JOIN выполняется как любой запрос; с курсором-словарём удобно сразу получать `{'name': ..., 'total': ...}`.\n\n### Проблема N+1\nЧастая ошибка: получить список пользователей, а затем в цикле для каждого делать отдельный запрос заказов. 100 пользователей — 101 запрос. Один JOIN (или запрос `WHERE user_id IN (...)`) решает задачу за один поход к серверу.\n\n## Хранимые процедуры\n**Хранимая процедура** — именованный набор SQL-команд, сохранённый на сервере. Её вызывают командой `CALL`. Плюсы: логика рядом с данными, меньше сетевых обменов, права можно выдавать на процедуру, а не на таблицы. Минусы: сложнее версионировать и тестировать, логика «размазывается» между кодом и базой.\n\n```sql\nDELIMITER //\nCREATE PROCEDURE user_orders(IN p_user_id INT, OUT p_total DECIMAL(10, 2))\nBEGIN\n    SELECT id, amount FROM orders WHERE user_id = p_user_id ORDER BY id;\n    SELECT COALESCE(SUM(amount), 0) INTO p_total FROM orders WHERE user_id = p_user_id;\nEND //\nDELIMITER ;\n\nCALL user_orders(5, @total);\nSELECT @total;\n```\n`DELIMITER //` нужен только в консольном клиенте: внутри тела процедуры есть точки с запятой, и клиент не должен считать их концом команды. Из Python (где запрос отправляется целиком) DELIMITER не пишут. Параметры бывают `IN` (входные), `OUT` (выходные) и `INOUT`.\n\nВызов из Python:\n```python\n# MySQL Connector\nresult_args = cur.callproc(\"user_orders\", (5, 0))\nprint(result_args[1])                 # значение OUT-параметра: Decimal('350.00')\nfor result in cur.stored_results():   # наборы строк, которые вернули SELECT внутри\n    print(result.fetchall())\n\n# PyMySQL\ncur.callproc(\"user_orders\", (5, 0))\nprint(cur.fetchall())                 # строки первого SELECT\ncur.execute(\"SELECT @_user_orders_1\") # OUT-параметр хранится в переменной @_имя_номер\nprint(cur.fetchone())\n```\n\n## Оптимизация запросов\n### EXPLAIN\n`EXPLAIN` показывает план выполнения: какие индексы будут использованы и сколько строк придётся прочитать.\n```sql\nEXPLAIN SELECT * FROM orders WHERE user_id = 5;\n-- type: ref   key: idx_orders_user_date   rows: 12\nEXPLAIN SELECT * FROM orders WHERE YEAR(created_at) = 2024;\n-- type: ALL   key: NULL   rows: 98000     <- полный просмотр таблицы\n```\n`type: ALL` и `key: NULL` — сигнал тревоги для частого запроса. В MySQL 8 есть `EXPLAIN ANALYZE` — он реально выполняет запрос и показывает фактическое время. Найти медленные запросы помогает **slow query log** (`long_query_time = 1`).\n\n### Практические правила\n- выбирайте только нужные столбцы вместо `SELECT *`;\n- не применяйте функции к индексированному столбцу в WHERE;\n- избегайте `LIKE '%...'` на больших таблицах (для поиска по тексту есть FULLTEXT-индексы);\n- ограничивайте выборку `LIMIT`; для глубокой пагинации вместо `LIMIT 10 OFFSET 100000` используйте «ключевую» пагинацию: `WHERE id > последний_id ORDER BY id LIMIT 10`;\n- вставляйте пачками (`executemany`), а не по одной строке с commit после каждой;\n- устраняйте N+1 запросов с помощью JOIN;\n- индексируйте столбцы из WHERE, JOIN и ORDER BY частых запросов.\n\n## Пул соединений (Connection Pooling)\nОткрыть соединение с MySQL — дорогая операция: TCP-рукопожатие, проверка пароля, настройка сессии. Веб-приложение, которое открывает новое соединение на каждый HTTP-запрос, тратит на это больше времени, чем на сам запрос, а при наплыве пользователей упирается в `max_connections`.\n\n**Пул** — заранее открытый набор соединений. Код берёт соединение из пула, работает и возвращает его обратно, а не закрывает. Если все соединения заняты, новый запрос ждёт (или получает ошибку).\n\n```python\nfrom mysql.connector import pooling\n\npool = pooling.MySQLConnectionPool(\n    pool_name=\"shop_pool\",\n    pool_size=5,             # не больше 32\n    **config,\n)\n\ndef get_product(product_id):\n    conn = pool.get_connection()       # взять из пула\n    try:\n        cur = conn.cursor(dictionary=True)\n        cur.execute(\"SELECT * FROM products WHERE id = %s\", (product_id,))\n        return cur.fetchone()\n    finally:\n        conn.close()                   # НЕ закрывает, а возвращает в пул\n```\nЕсли пул исчерпан, `get_connection()` выбрасывает `PoolError` — поэтому соединение обязательно возвращают в `finally`. У PyMySQL своего пула нет: используют пул SQLAlchemy (`create_engine(\"mysql+pymysql://...\", pool_size=5, max_overflow=10, pool_recycle=3600)`) или библиотеку DBUtils. `pool_recycle` переоткрывает старые соединения: сервер сам закрывает простаивающие дольше `wait_timeout` (по умолчанию 8 часов), и без этого приложение получит ошибку `MySQL server has gone away`.\n\n> Размер пула подбирают под нагрузку: обычно 5–20 соединений на процесс приложения. Слишком большой пул лишь перегружает сервер.\n\n## Типичные ошибки\n- Забыли `conn.commit()` — данные «пропали» после закрытия соединения.\n- Собирали SQL f-строкой — уязвимость к SQL-инъекции.\n- Писали `?` вместо `%s` в MySQL-драйвере (или наоборот в sqlite3).\n- Передали один параметр без запятой: `(5)` — это просто число, нужен кортеж `(5,)`.\n- Не закрыли соединение или не вернули его в пул.\n- Долгие транзакции и транзакции, внутри которых ждут ввода пользователя или ответа внешнего API.\n",
  "tasks": [
   {
    "q": "Соберите из настроек подключения к MySQL строку-URL, скрыв пароль.\nНастройки приходят одной строкой из пар «ключ=значение» через пробел. Возможные ключи: user, password, host, port, database. Обязательны user и database. Если нет host — используйте localhost, если нет port — 3306.\n\nВходные данные:\nОдна строка — пары «ключ=значение», разделённые одним пробелом, в любом порядке. Значения не содержат пробелов и знака «=».\nПример: user=app password=secret host=db.local database=shop\n\nВыходные данные:\nОдна строка:\n- если нет ключа user — «ERROR: missing user» (user проверяется первым);\n- иначе если нет ключа database — «ERROR: missing database»;\n- иначе URL вида mysql://user@host:port/database, а если задан password — mysql://user:***@host:port/database (вместо пароля ровно три звёздочки).",
    "lang": "python",
    "solution": "parts = dict(p.split(\"=\", 1) for p in input().split())\nif \"user\" not in parts:\n    print(\"ERROR: missing user\")\nelif \"database\" not in parts:\n    print(\"ERROR: missing database\")\nelse:\n    host = parts.get(\"host\", \"localhost\")\n    port = parts.get(\"port\", \"3306\")\n    auth = parts[\"user\"]\n    if \"password\" in parts:\n        auth += \":***\"\n    print(f\"mysql://{auth}@{host}:{port}/{parts['database']}\")",
    "method": "Разбиваем строку по пробелам, каждую пару — по первому знаку = (split с maxsplit=1, ведь в пароле тоже может встретиться =) и собираем словарь. dict.get с значением по умолчанию даёт localhost и 3306. Пароль никогда не печатают в логах — поэтому заменяем его на ***.",
    "tests": [
     {
      "input": "user=app password=secret host=db.local database=shop",
      "expected": "mysql://app:***@db.local:3306/shop"
     },
     {
      "input": "database=school user=root",
      "expected": "mysql://root@localhost:3306/school"
     },
     {
      "input": "host=10.0.0.5 port=3307 user=report",
      "expected": "ERROR: missing database"
     }
    ]
   },
   {
    "q": "Напишите генератор текста параметризованного запроса для MySQL-драйвера (заполнитель %s). Значения передаются через %s, а вот имена таблицы и столбцов так передать нельзя — поэтому программа должна проверить, что каждое имя допустимо: только латинские буквы, цифры и «_», и первый символ — не цифра.\n\nВходные данные:\n1-я строка — операция: insert или update.\n2-я строка — имя таблицы.\n3-я строка — имена столбцов через запятую (после запятой может стоять пробел).\n4-я строка — только для update: имя столбца-ключа для WHERE.\n\nВыходные данные:\nОдна строка.\nЕсли какое-то имя недопустимо — «ERROR: bad identifier <имя>» для первого недопустимого имени, проверяя в порядке: таблица, столбцы, ключ.\nИначе для insert: INSERT INTO <таблица> (<столбцы через «, »>) VALUES (%s, %s, ...) — столько %s, сколько столбцов.\nДля update: UPDATE <таблица> SET <столбец> = %s, <столбец> = %s WHERE <ключ> = %s.",
    "lang": "python",
    "solution": "import re\n\nop = input().strip()\ntable = input().strip()\ncols = [c.strip() for c in input().split(\",\")]\nkey = input().strip() if op == \"update\" else None\nok = re.compile(r\"[A-Za-z_][A-Za-z0-9_]*\")\nnames = [table] + cols + ([key] if key else [])\nbad = [n for n in names if not ok.fullmatch(n)]\nif bad:\n    print(\"ERROR: bad identifier\", bad[0])\nelif op == \"insert\":\n    marks = \", \".join([\"%s\"] * len(cols))\n    print(f\"INSERT INTO {table} ({', '.join(cols)}) VALUES ({marks})\")\nelse:\n    sets = \", \".join(f\"{c} = %s\" for c in cols)\n    print(f\"UPDATE {table} SET {sets} WHERE {key} = %s\")",
    "method": "Значения в запрос подставляет драйвер через заполнители %s, а имена таблиц и столбцов — часть текста SQL, поэтому их проверяют регулярным выражением (белый список символов), иначе через имя столбца можно внедрить код. fullmatch требует совпадения всей строки. Число %s равно числу столбцов, для UPDATE добавляется ещё один — для ключа.",
    "tests": [
     {
      "input": "insert\nusers\nname, email, age",
      "expected": "INSERT INTO users (name, email, age) VALUES (%s, %s, %s)"
     },
     {
      "input": "update\nproducts\nprice,qty\nid",
      "expected": "UPDATE products SET price = %s, qty = %s WHERE id = %s"
     },
     {
      "input": "update\norders\nstatus, total; DROP TABLE x\nid",
      "expected": "ERROR: bad identifier total; DROP TABLE x"
     }
    ]
   },
   {
    "q": "Тренажёр CRUD на sqlite3 (с драйвером MySQL код тот же, только заполнитель %s вместо ?). Создайте в памяти таблицу products (id INTEGER PRIMARY KEY, name TEXT UNIQUE, price INTEGER) и выполняйте команды по очереди. Все значения передавайте в запрос только параметрами.\n\nВходные данные:\nНесколько строк-команд, последняя строка — end:\n- «add <name> <price>» — добавить товар (name — одно слово, price — целое число);\n- «price <name> <price>» — изменить цену товара с этим именем;\n- «del <name>» — удалить товар с этим именем.\n\nВыходные данные:\nНа каждую команду — одна строка:\n- add → «added <id>», где id — номер новой строки (cursor.lastrowid);\n- price → «updated <k>», где k — число изменённых строк (cursor.rowcount, 0 если товара нет);\n- del → «deleted <k>», где k — число удалённых строк.\nПосле end — все оставшиеся товары по возрастанию id, по одному в строке: «id name price» через пробел. Если товаров не осталось — одна строка «empty».",
    "lang": "python",
    "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\ncur = conn.cursor()\ncur.execute(\"CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT UNIQUE, price INTEGER)\")\nwhile True:\n    parts = input().split()\n    if parts[0] == \"end\":\n        break\n    if parts[0] == \"add\":\n        cur.execute(\"INSERT INTO products (name, price) VALUES (?, ?)\", (parts[1], int(parts[2])))\n        print(\"added\", cur.lastrowid)\n    elif parts[0] == \"price\":\n        cur.execute(\"UPDATE products SET price = ? WHERE name = ?\", (int(parts[2]), parts[1]))\n        print(\"updated\", cur.rowcount)\n    elif parts[0] == \"del\":\n        cur.execute(\"DELETE FROM products WHERE name = ?\", (parts[1],))\n        print(\"deleted\", cur.rowcount)\nconn.commit()\nrows = cur.execute(\"SELECT id, name, price FROM products ORDER BY id\").fetchall()\nif not rows:\n    print(\"empty\")\nfor row in rows:\n    print(*row)\nconn.close()",
    "method": "Каждая команда превращается в один параметризованный запрос. lastrowid возвращает id, присвоенный новой строке (в MySQL — значение AUTO_INCREMENT), rowcount — сколько строк затронули UPDATE и DELETE (0, если товар не найден). commit фиксирует изменения: в MySQL без него они пропадут при закрытии соединения.",
    "tests": [
     {
      "input": "add tea 25\nadd coffee 200\nprice tea 30\nend",
      "expected": "added 1\nadded 2\nupdated 1\n1 tea 30\n2 coffee 200"
     },
     {
      "input": "add bread 5\nadd milk 12\nadd honey 150\ndel milk\nprice salt 3\nadd salt 2\nend",
      "expected": "added 1\nadded 2\nadded 3\ndeleted 1\nupdated 0\nadded 4\n1 bread 5\n3 honey 150\n4 salt 2"
     },
     {
      "input": "add apple 10\ndel apple\ndel apple\nend",
      "expected": "added 1\ndeleted 1\ndeleted 0\nempty"
     }
    ]
   },
   {
    "q": "Смоделируйте переводы денег между счетами с транзакциями на sqlite3. Каждый перевод выполняйте в отдельной транзакции: уменьшить баланс отправителя и увеличить баланс получателя. Если после списания баланс отправителя стал бы отрицательным, или отправителя нет, или получателя нет в базе — откатите транзакцию (rollback), иначе подтвердите (commit).\n\nВходные данные:\n1-я строка — целое n (от 1 до 10), число счетов.\nДалее n строк «имя баланс»: имя — одно латинское слово, баланс — целое число ≥ 0.\nЗатем строка с целым m (от 1 до 10) — число переводов.\nДалее m строк «откуда куда сумма»: два имени и целая положительная сумма.\n\nВыходные данные:\nДля каждого перевода по порядку одна строка: «OK откуда->куда сумма», если перевод прошёл, или «FAIL откуда->куда сумма», если транзакция откатилась.\nЗатем балансы всех счетов, по одному в строке, в формате «имя баланс», имена по алфавиту.",
    "lang": "python",
    "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER)\")\nn = int(input())\nfor _ in range(n):\n    name, bal = input().split()\n    conn.execute(\"INSERT INTO accounts VALUES (?, ?)\", (name, int(bal)))\nconn.commit()\n\nm = int(input())\nfor _ in range(m):\n    src, dst, amount = input().split()\n    amount = int(amount)\n    try:\n        with conn:  # commit при успехе, rollback при исключении\n            conn.execute(\"UPDATE accounts SET balance = balance - ? WHERE name = ?\", (amount, src))\n            row = conn.execute(\"SELECT balance FROM accounts WHERE name = ?\", (src,)).fetchone()\n            if row is None or row[0] < 0:\n                raise ValueError(\"insufficient funds\")\n            cur = conn.execute(\"UPDATE accounts SET balance = balance + ? WHERE name = ?\", (amount, dst))\n            if cur.rowcount == 0:\n                raise ValueError(\"no receiver\")\n        print(f\"OK {src}->{dst} {amount}\")\n    except ValueError:\n        print(f\"FAIL {src}->{dst} {amount}\")\n\nfor name, bal in conn.execute(\"SELECT name, balance FROM accounts ORDER BY name\"):\n    print(name, bal)",
    "method": "Контекстный менеджер with conn в sqlite3 делает commit, если блок завершился без ошибок, и rollback, если вылетело исключение. Поэтому даже если списание уже выполнено, а получатель не найден, rollback вернёт деньги отправителю — это и есть атомарность. В MySQL то же самое пишут через start_transaction(), commit() и rollback() в блоке try/except, а баланс читают с SELECT ... FOR UPDATE.",
    "tests": [
     {
      "input": "2\nali 100\nbek 50\n3\nali bek 30\nbek ali 200\nali bek 70",
      "expected": "OK ali->bek 30\nFAIL bek->ali 200\nOK ali->bek 70\nali 0\nbek 150"
     },
     {
      "input": "3\nanna 10\nboris 0\ncarl 5\n3\nanna dima 5\nanna boris 10\ncarl boris 6",
      "expected": "FAIL anna->dima 5\nOK anna->boris 10\nFAIL carl->boris 6\nanna 0\nboris 10\ncarl 5"
     },
     {
      "input": "1\nsolo 40\n2\nsolo solo 40\nsolo ghost 1",
      "expected": "OK solo->solo 40\nFAIL solo->ghost 1\nsolo 40"
     }
    ]
   },
   {
    "q": "Проверьте, сможет ли MySQL использовать составной индекс, по правилу левого префикса. Индекс использует самый длинный начальный отрезок своих столбцов, в котором у каждого столбца есть условие равенства в WHERE. Если для первого столбца индекса условия нет, индекс не используется.\n\nВходные данные:\n1-я строка — столбцы индекса через запятую (с пробелом после запятой), в порядке индекса.\n2-я строка — столбцы, по которым в WHERE стоят условия равенства, через пробел (порядок не важен).\n\nВыходные данные:\nЕсли индекс используется — две строки:\n«index used: k column(s)», где k — длина использованного префикса;\nзатем эти k столбцов через «, » в порядке индекса.\nЕсли не используется — одна строка «index not used».",
    "lang": "python",
    "solution": "index_cols = [c.strip() for c in input().split(\",\")]\nwhere_cols = set(input().split())\nused = []\nfor col in index_cols:\n    if col not in where_cols:\n        break\n    used.append(col)\nif used:\n    print(f\"index used: {len(used)} column(s)\")\n    print(\", \".join(used))\nelse:\n    print(\"index not used\")",
    "method": "Составной индекс отсортирован сначала по первому столбцу, внутри — по второму и т. д. Поэтому идём по столбцам индекса слева направо и останавливаемся на первом, которого нет в условии: всё дальше индекс использовать не может. Порядок условий в WHERE оптимизатору безразличен — поэтому столбцы запроса храним во множестве.",
    "tests": [
     {
      "input": "user_id, created_at, status\nstatus user_id",
      "expected": "index used: 1 column(s)\nuser_id"
     },
     {
      "input": "user_id,created_at,status\ncreated_at status user_id",
      "expected": "index used: 3 column(s)\nuser_id, created_at, status"
     },
     {
      "input": "last_name, first_name\nfirst_name",
      "expected": "index not used"
     }
    ]
   },
   {
    "q": "Постройте отчёт по заказам на sqlite3: одним SQL-запросом с LEFT JOIN и GROUP BY получите для каждого пользователя число его заказов и их общую сумму. Пользователи без заказов тоже должны попасть в отчёт (с 0 заказов и суммой 0).\n\nВходные данные:\n1-я строка — целое n, число пользователей.\nДалее n строк «id имя»: id — целое число, имя — одно слово.\nЗатем строка с целым m — число заказов (может быть 0).\nДалее m строк «user_id сумма»: два целых числа.\n\nВыходные данные:\nПо одной строке на каждого пользователя: «имя количество сумма» через пробел.\nСортировка: по сумме по убыванию; при равной сумме — по имени по алфавиту.",
    "lang": "python",
    "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)\")\nconn.execute(\"CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER, amount INTEGER)\")\nn = int(input())\nusers = [input().split() for _ in range(n)]\nconn.executemany(\"INSERT INTO users (id, name) VALUES (?, ?)\", [(int(i), name) for i, name in users])\nm = int(input())\norders = [input().split() for _ in range(m)]\nconn.executemany(\"INSERT INTO orders (user_id, amount) VALUES (?, ?)\", [(int(u), int(a)) for u, a in orders])\nquery = \"\"\"\n    SELECT u.name, COUNT(o.id) AS cnt, COALESCE(SUM(o.amount), 0) AS total\n    FROM users AS u\n    LEFT JOIN orders AS o ON o.user_id = u.id\n    GROUP BY u.id, u.name\n    ORDER BY total DESC, u.name\n\"\"\"\nfor name, cnt, total in conn.execute(query):\n    print(name, cnt, total)",
    "method": "LEFT JOIN сохраняет всех пользователей, даже без заказов: у них столбцы заказа равны NULL. COUNT(o.id) не считает NULL, поэтому даёт 0, а SUM от одних NULL — NULL, который COALESCE заменяет на 0. executemany вставляет все строки одним вызовом. Один запрос вместо цикла «запрос на каждого пользователя» — это и есть избавление от проблемы N+1.",
    "tests": [
     {
      "input": "3\n1 ali\n2 bek\n3 dina\n4\n1 100\n2 50\n1 20\n3 70",
      "expected": "ali 2 120\ndina 1 70\nbek 1 50"
     },
     {
      "input": "2\n1 zara\n2 adam\n0",
      "expected": "adam 0 0\nzara 0 0"
     },
     {
      "input": "4\n10 timur\n11 lola\n12 said\n13 nika\n5\n11 300\n13 300\n11 5\n10 1\n13 5",
      "expected": "lola 2 305\nnika 2 305\ntimur 1 1\nsaid 0 0"
     }
    ]
   },
   {
    "q": "Напишите мини-анализатор SQL-запроса, который ищет типичные причины медленной работы. Регистр букв в запросе может быть любым (select, SELECT, Select...).\n\nВходные данные:\nОдна строка — текст запроса SELECT.\n\nВыходные данные:\nПредупреждения, каждое на отдельной строке, строго в таком порядке (выводите только сработавшие):\n1) в запросе есть «SELECT *» — «avoid SELECT *»;\n2) есть LIKE с шаблоном, который начинается на % (LIKE '%...) — «leading wildcard in LIKE»;\n3) после слова WHERE столбец обёрнут в функцию YEAR, MONTH, DATE, LOWER или UPPER (например, YEAR(created_at)) — «function on column in WHERE»;\n4) в запросе нет ни WHERE, ни LIMIT — «full table scan».\nЕсли ни одно правило не сработало — одна строка «OK».",
    "lang": "python",
    "solution": "import re\n\nsql = input().strip()\nup = sql.upper()\nwarnings = []\nif re.search(r\"SELECT\\s+\\*\", up):\n    warnings.append(\"avoid SELECT *\")\nif re.search(r\"LIKE\\s+'%\", up):\n    warnings.append(\"leading wildcard in LIKE\")\nwhere_pos = up.find(\"WHERE\")\nif where_pos != -1 and re.search(r\"\\b(YEAR|MONTH|DATE|LOWER|UPPER)\\s*\\(\", up[where_pos:]):\n    warnings.append(\"function on column in WHERE\")\nif \"WHERE\" not in up and \"LIMIT\" not in up:\n    warnings.append(\"full table scan\")\nprint(\"\\n\".join(warnings) if warnings else \"OK\")",
    "method": "Приводим запрос к верхнему регистру и ищем шаблоны регулярными выражениями: \\s+ допускает любое число пробелов, \\b — граница слова, чтобы не сработать на части другого имени. Функцию ищем только после WHERE: в списке SELECT она индексу не мешает. Каждое правило соответствует совету из теории: лишние столбцы, % в начале шаблона и функция над столбцом мешают использовать индекс, а запрос без WHERE и LIMIT читает всю таблицу.",
    "tests": [
     {
      "input": "SELECT * FROM orders WHERE YEAR(created_at) = 2024",
      "expected": "avoid SELECT *\nfunction on column in WHERE"
     },
     {
      "input": "select id, email from users where email like '%@gmail.com' limit 10",
      "expected": "leading wildcard in LIKE"
     },
     {
      "input": "SELECT id, name FROM products WHERE price > 100 ORDER BY price LIMIT 20",
      "expected": "OK"
     }
    ]
   },
   {
    "q": "Смоделируйте пул соединений с базой. В пуле k соединений с номерами от 1 до k. Клиент, который просит соединение, получает свободное соединение с наименьшим номером; если свободных нет — встаёт в очередь. Когда клиент возвращает соединение, его сразу получает первый клиент из очереди.\n\nВходные данные:\n1-я строка — целое k (от 1 до 10), размер пула.\nДалее строки-события, последняя строка — end:\n- «get <клиент>» — клиент просит соединение;\n- «release <клиент>» — клиент возвращает своё соединение (гарантируется, что он его держит).\nИмя клиента — одно слово.\n\nВыходные данные:\nНа get: «<клиент> got conn <номер>», если соединение выдано, или «<клиент> waits», если клиент встал в очередь.\nНа release: «<клиент> released conn <номер>»; если очередь не пуста, следующей строкой «<клиент из очереди> got conn <тот же номер>».\nПосле end — одна строка «free: <число свободных соединений>, waiting: <число клиентов в очереди>».",
    "lang": "python",
    "solution": "from collections import deque\n\nk = int(input())\nfree = list(range(1, k + 1))\nbusy = {}\nqueue = deque()\nwhile True:\n    line = input().split()\n    if line[0] == \"end\":\n        break\n    cmd, client = line\n    if cmd == \"get\":\n        if free:\n            conn = min(free)\n            free.remove(conn)\n            busy[client] = conn\n            print(f\"{client} got conn {conn}\")\n        else:\n            queue.append(client)\n            print(f\"{client} waits\")\n    else:\n        conn = busy.pop(client)\n        print(f\"{client} released conn {conn}\")\n        if queue:\n            nxt = queue.popleft()\n            busy[nxt] = conn\n            print(f\"{nxt} got conn {conn}\")\n        else:\n            free.append(conn)\nprint(f\"free: {len(free)}, waiting: {len(queue)}\")",
    "method": "Пул хранит список свободных соединений и словарь «клиент → соединение». Когда свободных нет, запросы ждут в очереди FIFO (deque), и возвращённое соединение не закрывается, а сразу передаётся следующему. Так устроены пулы MySQL Connector и SQLAlchemy: соединение открывается один раз и переиспользуется много раз; в реальном пуле вместо очереди без ограничений есть тайм-аут ожидания или ошибка PoolError.",
    "tests": [
     {
      "input": "2\nget a\nget b\nget c\nrelease a\nget d\nrelease b\nend",
      "expected": "a got conn 1\nb got conn 2\nc waits\na released conn 1\nc got conn 1\nd waits\nb released conn 2\nd got conn 2\nfree: 0, waiting: 0"
     },
     {
      "input": "1\nget x\nrelease x\nget y\nend",
      "expected": "x got conn 1\nx released conn 1\ny got conn 1\nfree: 0, waiting: 0"
     },
     {
      "input": "3\nget p\nget q\nrelease p\nget r\nget s\nget t\nrelease q\nrelease r\nend",
      "expected": "p got conn 1\nq got conn 2\np released conn 1\nr got conn 1\ns got conn 3\nt waits\nq released conn 2\nt got conn 2\nr released conn 1\nfree: 1, waiting: 0"
     }
    ]
   },
   {
    "q": "Скрипт для настоящего сервера MySQL на mysql-connector-python (без автопроверки: в браузере нет сервера MySQL).\n\nЧто сделать:\nНапишите скрипт, который:\n1) создаёт пул из 3 соединений; настройки берёт из переменных окружения DB_HOST, DB_USER, DB_PASSWORD, DB_NAME;\n2) в функции create_order(user_id, total) берёт соединение из пула и в одной транзакции: проверяет баланс пользователя в таблице users (SELECT ... FOR UPDATE), добавляет строку в orders (user_id, total) и уменьшает баланс пользователя на total;\n3) при любой ошибке или нехватке денег откатывает транзакцию;\n4) в любом случае возвращает соединение в пул (conn.close() в finally);\n5) печатает id созданного заказа.\n\nРезультат:\nГотовый скрипт. При запуске на сервере с таблицами users(id, balance) и orders(id, user_id, total) он печатает одно число — id нового заказа, а баланс пользователя уменьшается на сумму заказа.",
    "check": false,
    "lang": "python",
    "solution": "import os\nimport mysql.connector\nfrom mysql.connector import pooling\n\nconfig = {\n    \"host\": os.environ.get(\"DB_HOST\", \"localhost\"),\n    \"user\": os.environ[\"DB_USER\"],\n    \"password\": os.environ[\"DB_PASSWORD\"],\n    \"database\": os.environ[\"DB_NAME\"],\n    \"charset\": \"utf8mb4\",\n}\npool = pooling.MySQLConnectionPool(pool_name=\"shop\", pool_size=3, **config)\n\n\ndef create_order(user_id, total):\n    conn = pool.get_connection()\n    try:\n        conn.start_transaction()\n        cur = conn.cursor()\n        cur.execute(\"SELECT balance FROM users WHERE id = %s FOR UPDATE\", (user_id,))\n        row = cur.fetchone()\n        if row is None or row[0] < total:\n            raise ValueError(\"Недостаточно средств\")\n        cur.execute(\"INSERT INTO orders (user_id, total) VALUES (%s, %s)\", (user_id, total))\n        order_id = cur.lastrowid\n        cur.execute(\"UPDATE users SET balance = balance - %s WHERE id = %s\", (total, user_id))\n        conn.commit()\n        return order_id\n    except (mysql.connector.Error, ValueError):\n        conn.rollback()\n        raise\n    finally:\n        conn.close()  # возвращает соединение в пул\n\n\nprint(create_order(1, 250))",
    "method": "Пул создаётся один раз при старте программы. start_transaction начинает транзакцию, SELECT ... FOR UPDATE блокирует строку пользователя, чтобы параллельный заказ не прочитал старый баланс. lastrowid даёт AUTO_INCREMENT-id заказа. При любой ошибке rollback отменяет и INSERT, и UPDATE. close() у соединения из пула не разрывает его, а возвращает в пул; finally гарантирует это даже при исключении."
   },
   {
    "q": "Хранимая процедура, индекс и вызов из Python через PyMySQL (без автопроверки).\n\nЧто сделать:\n1) Создайте индекс, ускоряющий поиск заказов пользователя: таблица orders(id, user_id, total), индекс по user_id. Проверьте его командой EXPLAIN для запроса по user_id.\n2) Создайте хранимую процедуру user_stats(IN p_user_id INT, OUT p_total DECIMAL(10,2)): она возвращает заказы пользователя (id, total, по id) и записывает их сумму в OUT-параметр (0, если заказов нет). Не забудьте DELIMITER.\n3) Вызовите процедуру из Python через PyMySQL (cur.callproc) и напечатайте заказы, а затем строку «Итого: <сумма>».\n\nРезультат:\nSQL-команды и Python-скрипт. В выводе EXPLAIN в столбце key виден ваш индекс; скрипт печатает строки «id total» для каждого заказа и последнюю строку «Итого: ...».",
    "check": false,
    "lang": "python",
    "solution": "# --- SQL (в консоли mysql) ---\n# CREATE INDEX idx_orders_user ON orders (user_id);\n# EXPLAIN SELECT id, total FROM orders WHERE user_id = 1;   -- key: idx_orders_user\n# DELIMITER //\n# CREATE PROCEDURE user_stats(IN p_user_id INT, OUT p_total DECIMAL(10,2))\n# BEGIN\n#     SELECT id, total FROM orders WHERE user_id = p_user_id ORDER BY id;\n#     SELECT COALESCE(SUM(total), 0) INTO p_total FROM orders WHERE user_id = p_user_id;\n# END //\n# DELIMITER ;\n\n# --- Python ---\nimport pymysql\n\nconn = pymysql.connect(host=\"localhost\", user=\"app\", password=\"secret\",\n                       database=\"shop\", charset=\"utf8mb4\",\n                       cursorclass=pymysql.cursors.DictCursor)\nwith conn:\n    with conn.cursor() as cur:\n        cur.callproc(\"user_stats\", (1, 0))\n        for order in cur.fetchall():\n            print(order[\"id\"], order[\"total\"])\n        cur.execute(\"SELECT @_user_stats_1 AS total\")\n        print(\"Итого:\", cur.fetchone()[\"total\"])",
    "method": "DELIMITER меняют только в консольном клиенте, чтобы точки с запятой внутри BEGIN ... END не завершали команду CREATE PROCEDURE. Индекс по user_id превращает полный просмотр orders в поиск по индексу — в EXPLAIN это видно по полю key. PyMySQL.callproc вызывает процедуру и делает первый набор строк доступным через fetchall, а OUT-параметр сохраняет в серверной переменной @_<имя процедуры>_<номер параметра> (нумерация с 0), откуда его читают обычным SELECT."
   }
  ],
  "quiz": [
   {
    "q": "Какой заполнитель параметров используют MySQL Connector и PyMySQL?",
    "o": [
     "?",
     "%s",
     "$1",
     ":param только"
    ],
    "a": 1,
    "e": "MySQL-драйверы используют стиль format/pyformat: %s или %(name)s. Знак ? — стиль sqlite3."
   },
   {
    "q": "Почему нельзя собирать SQL-запрос f-строкой из пользовательского ввода?",
    "o": [
     "Это медленнее",
     "f-строки не поддерживают кириллицу",
     "Возникает уязвимость SQL-инъекции",
     "MySQL не принимает длинные строки"
    ],
    "a": 2,
    "e": "Ввод вида ' OR '1'='1 меняет смысл запроса. Параметры передаются драйверу отдельно и экранируются им."
   },
   {
    "q": "Что произойдёт с INSERT, если закрыть соединение PyMySQL без commit()?",
    "o": [
     "Изменения сохранятся автоматически",
     "Будет ошибка синтаксиса",
     "Сохранится только первая строка",
     "Изменения будут отменены"
    ],
    "a": 3,
    "e": "Autocommit в драйверах по умолчанию выключен: незавершённая транзакция откатывается при закрытии соединения."
   },
   {
    "q": "Что возвращает cur.lastrowid после INSERT?",
    "o": [
     "id, присвоенный новой строке через AUTO_INCREMENT",
     "Количество строк в таблице",
     "Номер последнего столбца",
     "Время выполнения запроса"
    ],
    "a": 0,
    "e": "lastrowid — значение автоинкрементного ключа только что вставленной строки."
   },
   {
    "q": "Что означает буква A в ACID?",
    "o": [
     "Availability — доступность",
     "Atomicity — всё или ничего",
     "Authorization — права",
     "Asynchrony — асинхронность"
    ],
    "a": 1,
    "e": "Атомарность: транзакция выполняется целиком или не выполняется совсем."
   },
   {
    "q": "Есть индекс (user_id, created_at). Какой запрос НЕ сможет его использовать?",
    "o": [
     "WHERE user_id = 5",
     "WHERE user_id = 5 AND created_at > '2024-01-01'",
     "WHERE created_at > '2024-01-01'",
     "WHERE created_at = '2024-01-01' AND user_id = 5"
    ],
    "a": 2,
    "e": "Правило левого префикса: без первого столбца индекса (user_id) составной индекс неприменим."
   },
   {
    "q": "Чем LEFT JOIN отличается от INNER JOIN?",
    "o": [
     "LEFT JOIN сохраняет все строки левой таблицы, даже без пары",
     "LEFT JOIN работает быстрее",
     "LEFT JOIN сортирует результат",
     "Ничем, это синонимы"
    ],
    "a": 0,
    "e": "Строки левой таблицы без совпадений попадают в результат со значениями NULL в столбцах правой таблицы."
   },
   {
    "q": "Зачем в консоли mysql перед CREATE PROCEDURE пишут DELIMITER //?",
    "o": [
     "Чтобы включить хранимые процедуры",
     "Чтобы задать кодировку",
     "Чтобы ускорить процедуру",
     "Чтобы точки с запятой внутри тела не завершали команду"
    ],
    "a": 3,
    "e": "Клиент делит ввод на команды по разделителю. Временная смена его на // позволяет передать всё тело процедуры целиком."
   },
   {
    "q": "Что показывает type: ALL и key: NULL в выводе EXPLAIN?",
    "o": [
     "Запрос использует все индексы",
     "Будет полный просмотр таблицы без индекса",
     "Запрос вернёт все столбцы",
     "Таблица пуста"
    ],
    "a": 1,
    "e": "ALL — full table scan. Для частого запроса это повод добавить индекс или переписать условие."
   },
   {
    "q": "Что делает conn.close() у соединения, полученного из MySQLConnectionPool?",
    "o": [
     "Разрывает соединение с сервером",
     "Удаляет пул",
     "Возвращает соединение в пул для повторного использования",
     "Откатывает все транзакции пула"
    ],
    "a": 2,
    "e": "У соединений из пула close() не закрывает сокет, а отдаёт соединение обратно — открывать его заново не придётся."
   }
  ]
 }
]);
