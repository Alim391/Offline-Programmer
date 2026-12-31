addLessons("mysql", [
 {
  "id": "my-5-3",
  "body": "## Кто и что может делать в базе\nПока вы учились, то заходили в MySQL под `root` — главным пользователем, которому можно всё. Для работающего сайта это опасно: если злоумышленник найдёт ошибку в программе, он получит те же права, что и программа. От `root` он сможет прочитать и удалить все базы сервера.\n\nЗащита состоит из нескольких слоёв, и каждый останавливает свою беду:\n- **пользователи и права** — кому что разрешено;\n- **параметры в запросах** — чужой текст не превращается в команду;\n- **шифрование TLS** — данные нельзя подслушать в сети;\n- **сеть** — к порту 3306 не может подключиться весь интернет.\n\nДля примеров создадим базу:\n```sql\nCREATE DATABASE IF NOT EXISTS shop;\nUSE shop;\nCREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), price INT);\nCREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50), phone VARCHAR(20));\n```\n\n## CREATE USER: создаём пользователя\n```sql\nCREATE USER 'app'@'localhost' IDENTIFIED BY 'Long-Random-Pass-42';\n```\nИмя пользователя в MySQL всегда состоит из **двух частей**: `'имя'@'хост'`. Хост говорит, **откуда** разрешено подключаться:\n- `'app'@'localhost'` — только с самого сервера;\n- `'app'@'10.0.0.5'` — с одного адреса;\n- `'app'@'10.0.0.%'` — с любого адреса, который начинается с `10.0.0.`; знак `%` значит «что угодно»;\n- `'app'@'%'` — отовсюду. Так же сервер поймёт запись `'app'` без хоста.\n\nЭто разные учётные записи, у каждой свой пароль и свои права. Поэтому ошибка `Access denied for user 'app'@'10.0.0.7'` часто означает не плохой пароль, а то, что для этого адреса пользователя нет. Узнать, под какой записью вас впустили, поможет `SELECT CURRENT_USER();`.\n\nУправление записью:\n```sql\nALTER USER 'app'@'localhost' IDENTIFIED BY 'New-Random-Pass-77';     -- новый пароль\nALTER USER 'app'@'localhost' ACCOUNT LOCK;                           -- запретить вход\nALTER USER 'app'@'localhost' ACCOUNT UNLOCK;\nALTER USER 'app'@'localhost' FAILED_LOGIN_ATTEMPTS 5 PASSWORD_LOCK_TIME 1;\nSELECT user, host, account_locked FROM mysql.user WHERE user = 'app';\n-- app | localhost | N\n```\nПредпоследняя команда на один день закрывает вход после пяти неверных паролей подряд.\n\nПароли хранятся не в открытом виде, а как хеш. С версии 8.0 за это отвечает способ `caching_sha2_password`. Старый `mysql_native_password` в 8.4 отключён, поэтому очень старые программы могут не подключиться: им нужно обновить драйвер, а не ослаблять защиту.\n\n> Настоящие пароли не пишут в коде и не передают в командной строке: `mysql -p` без пароля спросит его сам.\n\n## GRANT и REVOKE: права\nНовый пользователь умеет только войти. Права выдаёт команда `GRANT`:\n```sql\nGRANT SELECT, INSERT, UPDATE ON shop.* TO 'app'@'localhost';\nSHOW GRANTS FOR 'app'@'localhost';\n-- GRANT USAGE ON *.* TO `app`@`localhost`\n-- GRANT SELECT, INSERT, UPDATE ON `shop`.* TO `app`@`localhost`\n```\n`USAGE` означает «прав нет, только вход». После `ON` указывают уровень:\n- `*.*` — все базы сервера;\n- `shop.*` — все таблицы одной базы;\n- `shop.products` — одна таблица.\n\nМожно дать право даже на отдельные столбцы: `GRANT SELECT (id, name) ON shop.customers TO ...`. Права складываются: если действие разрешено хотя бы на одном уровне, оно разрешено.\n\nЧасто встречающиеся права:\n- `SELECT`, `INSERT`, `UPDATE`, `DELETE` — работа с данными;\n- `CREATE`, `ALTER`, `DROP`, `INDEX`, `REFERENCES` — изменение схемы;\n- `EXECUTE` — запуск процедур, `CREATE VIEW`, `TRIGGER`, `EVENT` — создание этих объектов;\n- `ALL PRIVILEGES` — всё сразу на указанном уровне;\n- `WITH GRANT OPTION` в конце `GRANT` — право раздавать свои права другим.\n\nЗабирает права команда `REVOKE`, у неё вместо `TO` пишут `FROM`:\n```sql\nREVOKE UPDATE ON shop.* FROM 'app'@'localhost';\nSHOW GRANTS FOR 'app'@'localhost';\n-- GRANT USAGE ON *.* TO `app`@`localhost`\n-- GRANT SELECT, INSERT ON `shop`.* TO `app`@`localhost`\n```\nЗабирать нужно на том же уровне, на котором выдавали. Из права на `shop.*` нельзя вычесть одну таблицу: сервер ответит, что такого разрешения не было. Полностью удаляет запись `DROP USER 'app'@'localhost';`.\n\nЕсли права не хватает, запрос заканчивается так:\n```text\nERROR 1142 (42000): DELETE command denied to user 'app'@'localhost' for table 'products'\n```\nПосле `GRANT` и `REVOKE` команда `FLUSH PRIVILEGES` **не нужна**. Она понадобилась бы, только если кто-то правил таблицы базы `mysql` напрямую, а так делать не стоит.\n\n## Роли\nЕсли в отделе десять человек, выдавать каждому пять прав неудобно. **Роль** — именованный набор прав, который можно назначить многим:\n```sql\nCREATE ROLE 'shop_read', 'shop_write';\nGRANT SELECT ON shop.* TO 'shop_read';\nGRANT INSERT, UPDATE, DELETE ON shop.* TO 'shop_write';\n\nCREATE USER 'anna'@'localhost' IDENTIFIED BY 'Anna-Random-Pass-5';\nGRANT 'shop_read', 'shop_write' TO 'anna'@'localhost';\nSET DEFAULT ROLE ALL TO 'anna'@'localhost';\n```\nПоследняя строка — частый источник недоумения. Назначенная роль сама по себе **не включается**: без `SET DEFAULT ROLE` Анна войдёт, выполнит `SELECT` и получит отказ. Включить роль на время сеанса можно и вручную командой `SET ROLE 'shop_read';`, а проверить — `SELECT CURRENT_ROLE();`.\n\nПрава роли видны так: `SHOW GRANTS FOR 'anna'@'localhost' USING 'shop_read';`. Изменили права роли — они сразу изменились у всех, кому она назначена. Забирают роль так: `REVOKE 'shop_write' FROM 'anna'@'localhost';`.\n\n## SQL-инъекции\n**SQL-инъекция** — атака, при которой текст пользователя становится частью команды. Правило вы уже знаете: значения передают параметрами. Посмотрим, что именно случается без него. Пример на `sqlite3`, с MySQL всё так же:\n```python\nimport sqlite3\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE users (id INTEGER, login TEXT, password TEXT)\")\nconn.execute(\"INSERT INTO users VALUES (1, 'admin', 'x1'), (2, 'anna', 'x2')\")\n\nlogin = \"admin' -- \"\npassword = \"не знаю\"\nquery = f\"SELECT id FROM users WHERE login = '{login}' AND password = '{password}'\"\nprint(query)\n# SELECT id FROM users WHERE login = 'admin' -- ' AND password = 'не знаю'\nprint(conn.execute(query).fetchall())     # [(1,)] — вошли без пароля!\n\nsafe = \"SELECT id FROM users WHERE login = ? AND password = ?\"\nprint(conn.execute(safe, (login, password)).fetchall())     # []\n```\nКавычка закрыла строку, а `--` превратил остаток запроса в комментарий. Проверка пароля исчезла. С параметрами текст остаётся текстом: база ищет пользователя с логином `admin' -- `, и такого нет. В драйверах MySQL вместо `?` пишут `%s`. (Хранить пароли открыто, как в этом примере, тоже нельзя, хранят только хеши.)\n\n### Чего параметры не умеют\nПараметром передают **значение**, но не имя столбца и не слово `DESC`. Для них нужен список разрешённых вариантов:\n```python\nALLOWED = {\"price\": \"price\", \"name\": \"name\", \"new\": \"created_at DESC\"}\n\ndef order_clause(user_choice):\n    return \"ORDER BY \" + ALLOWED.get(user_choice, \"name\")\n\nprint(order_clause(\"new\"))                       # ORDER BY created_at DESC\nprint(order_clause(\"price; DROP TABLE users\"))   # ORDER BY name\n```\nВ запрос попадает только то, что написал программист, а не пользователь.\n\nТри ошибочных «лекарства»: удалять кавычки из текста (ломает имя О'Нил и обходится другими способами), проверять данные только в браузере (запрос можно послать и без него), запрещать слово `SELECT` (его легко замаскировать). Ещё одна ловушка — `LIKE`: знак `%` внутри параметра останется шаблоном, поэтому поиск по одному символу `%` вернёт всё. Это не взлом, но нагрузка на сервер лишняя.\n\nПрава — вторая линия защиты: если инъекция всё же нашлась, пользователь без `DROP` и `FILE` ограничит ущерб.\n\n## TLS: шифруем соединение\nБез шифрования запросы и ответы идут по сети открытым текстом. **TLS** — тот же протокол, что защищает сайты с `https`. MySQL 8.4 при первом запуске сам создаёт сертификаты, а клиент `mysql` по умолчанию включает шифрование, если сервер его поддерживает (режим `PREFERRED`).\n```sql\nSHOW STATUS LIKE 'Ssl_cipher';      -- пустое значение: соединение не зашифровано\nCREATE USER 'report'@'10.0.0.%' IDENTIFIED BY 'Report-Pass-9' REQUIRE SSL;\n```\n`REQUIRE SSL` не пустит этого пользователя без шифрования. Потребовать его от всех сетевых подключений можно в `my.cnf`: `require_secure_transport = ON`.\n\nНо зашифровать мало — нужно убедиться, что на другом конце **ваш** сервер, а не подставной. Для этого клиент проверяет сертификат:\n```bash\nmysql -h db.example.com -u report -p --ssl-mode=VERIFY_IDENTITY --ssl-ca=/etc/mysql/ca.pem\n```\n- `REQUIRED` — шифровать обязательно, но сервер не проверять;\n- `VERIFY_CA` — проверить, что сертификат выдан нашим центром;\n- `VERIFY_IDENTITY` — проверить ещё и имя сервера. Самый надёжный режим.\n\nВ MySQL Connector то же задают параметрами `ssl_ca`, `ssl_verify_cert=True`, `ssl_verify_identity=True`.\n\n## Принцип наименьших прав\n**Принцип наименьших прав**: каждому даём ровно столько, сколько нужно для его работы, и не больше. Обычно хватает четырёх видов учётных записей:\n- **приложение** — `SELECT, INSERT, UPDATE, DELETE` на свою базу, без права менять схему;\n- **миграции** — отдельный пользователь с `CREATE, ALTER, DROP, INDEX, REFERENCES`, его пароль есть только у программы выкладки;\n- **отчёты** — только `SELECT`, лучше через представления без личных данных;\n- **администратор** — личная запись у каждого, а не общий `root`.\n\nПредставление помогает спрятать лишнее: даём доступ к нему, а к самой таблице — нет.\n```sql\nCREATE VIEW customers_public AS\nSELECT id, name, RIGHT(phone, 4) AS phone_end FROM customers;\nGRANT SELECT ON shop.customers_public TO 'report'@'10.0.0.%';\n```\nПредставление по умолчанию работает с правами того, кто его создал (`SQL SECURITY DEFINER`), поэтому доступа к `customers` пользователю `report` не требуется.\n\n### Защита сервера\n- После установки запустите `mysql_secure_installation`: программа задаст пароль `root`, удалит анонимных пользователей и тестовую базу.\n- Не открывайте порт 3306 в интернет. В `my.cnf` параметр `bind-address = 127.0.0.1` оставит подключения только с самого сервера; на разных машинах используйте закрытую сеть и брандмауэр.\n- Обновляйте сервер: в выпусках исправляют и уязвимости.\n- Резервные копии защищайте так же, как саму базу: в них те же данные.\n- Раз в несколько месяцев просматривайте `mysql.user` и `SHOW GRANTS`, удаляйте записи уволившихся и старых программ.\n\n## Итоги\n- Учётная запись — это имя **и** хост; `'%'` значит «отовсюду».\n- `GRANT ... TO` даёт права, `REVOKE ... FROM` забирает на том же уровне.\n- Роль нужно не только назначить, но и включить: `SET DEFAULT ROLE`.\n- Значения — через параметры, имена столбцов — через список разрешённых.\n- `VERIFY_IDENTITY` проверяет сервер, а `REQUIRED` только шифрует.\n- Программа никогда не работает под `root`.",
  "tasks": [
   {
    "q": "Напишите для MySQL команду, которая создаёт пользователя для отчётов.\n\nЧто нужно написать:\nОдну команду CREATE USER: имя reports, подключение разрешено только с адресов, которые начинаются с 10.0.5. (последнее число адреса любое), пароль Night-Owl-731.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE USER 'reports'@'10.0.5.%' IDENTIFIED BY 'Night-Owl-731';",
    "method": "Имя и хост берут в кавычки отдельно: 'reports'@'10.0.5.%'. Если заключить всё в одни кавычки, получится пользователь со странным именем, которому разрешён вход отовсюду. Знак % заменяет последнее число адреса.",
    "tests": [
     {
      "check": "/^create user (if not exists )?(['\"`]reports['\"`]|reports) ?@/i.test(code.replace(/\\s+/g, \" \").trim())",
      "label": "Имя пользователя"
     },
     {
      "check": "/@ ?(['\"`])10\\.0\\.5\\.(%|0\\/24|0\\/255\\.255\\.255\\.0)\\1 /i.test(code.replace(/\\s+/g, \" \"))",
      "label": "Разрешённые адреса"
     },
     {
      "check": "/identified (with ['\"]?caching_sha2_password['\"]? )?by (['\"])Night-Owl-731\\2/.test(code.replace(/\\s+/g, \" \").replace(/identified/i, \"identified\").replace(/\\bby\\b/i, \"by\").replace(/\\bwith\\b/i, \"with\"))",
      "label": "Пароль"
     }
    ]
   },
   {
    "q": "Напишите команду, которая выдаёт права приложению по принципу наименьших прав.\n\nЧто нужно написать:\nОдну команду GRANT: разрешить пользователю 'app'@'localhost' читать, добавлять и изменять строки во всех таблицах базы shop. Удалять строки и менять схему он не должен.",
    "lang": "text",
    "starter": "",
    "solution": "GRANT SELECT, INSERT, UPDATE ON shop.* TO 'app'@'localhost';",
    "method": "Чтение — SELECT, добавление — INSERT, изменение — UPDATE. Запись shop.* означает все таблицы одной базы. ALL PRIVILEGES дал бы и DROP, а *.* открыл бы чужие базы.",
    "tests": [
     {
      "check": "(m => !!m && m[1].toLowerCase().split(\",\").map(x => x.trim()).sort().join() === \"insert,select,update\")(code.replace(/\\s+/g, \" \").trim().match(/^grant (.+?) on /i))",
      "label": "Ровно три нужных права"
     },
     {
      "check": "/ on (table )?shop ?\\. ?\\* to /i.test(code.replace(/`/g, \"\").replace(/\\s+/g, \" \"))",
      "label": "Уровень — база shop"
     },
     {
      "check": "/ to ['\"`]?app['\"`]? ?@ ?['\"`]?localhost['\"`]? ?;?$/i.test(code.replace(/\\s+/g, \" \").trim())",
      "label": "Получатель без права передавать"
     }
    ]
   },
   {
    "q": "Проверьте, разрешено ли действие. Права выдаются на трёх уровнях: *.* (весь сервер), база.* (одна база), база.таблица. Действие разрешено, если право есть хотя бы на одном подходящем уровне.\n\nВходные данные:\nВ первой строке целое число n (от 0 до 50). Затем n строк: право и уровень через пробел, например «SELECT shop.*». Право ALL заменяет любое. В последней строке проверяемое действие: право и таблица через пробел, например «DELETE shop.orders».\n\nВыходные данные:\nОдна строка: «разрешено» и через пробел первый по списку подходящий уровень, или слово «отказ».",
    "lang": "python",
    "starter": "",
    "solution": "grants = []\nfor _ in range(int(input())):\n    right, level = input().split()\n    grants.append((right, level))\naction, table = input().split()\nbase = table.split(\".\")[0]\nanswer = \"отказ\"\nfor right, level in grants:\n    if right in (action, \"ALL\") and level in (\"*.*\", base + \".*\", table):\n        answer = \"разрешено \" + level\n        break\nprint(answer)",
    "method": "Для одной таблицы подходят ровно три уровня, их удобно проверить через in. Права складываются, запрещающих строк в этой модели нет, поэтому достаточно первого совпадения.",
    "tests": [
     {
      "input": "3\nSELECT shop.*\nINSERT shop.orders\nALL blog.*\nINSERT shop.orders",
      "expected": "разрешено shop.orders"
     },
     {
      "input": "2\nSELECT *.*\nALL blog.*\nDELETE shop.orders",
      "expected": "отказ"
     },
     {
      "input": "3\nUPDATE shop.users\nALL shop.*\nSELECT *.*\nSELECT shop.orders",
      "expected": "разрешено shop.*"
     }
    ]
   },
   {
    "q": "Коллега написал поиск товаров с уязвимостью: название подставляется в запрос через f-строку. Исправьте программу, чтобы значение передавалось параметром. Больше ничего менять не нужно.\n\nВходные данные:\nДве строки. В первой названия товаров через запятую без пробелов после запятой (от 1 до 20). Во второй — текст, который ввёл покупатель. В нём могут быть кавычки.\n\nВыходные данные:\nОдно целое число — сколько товаров имеют точно такое название.",
    "lang": "python",
    "starter": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (name TEXT)\")\nfor name in input().split(\",\"):\n    conn.execute(\"INSERT INTO products VALUES (?)\", (name,))\nsearch = input()\ncur = conn.execute(f\"SELECT COUNT(*) FROM products WHERE name = '{search}'\")\nprint(cur.fetchone()[0])",
    "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (name TEXT)\")\nfor name in input().split(\",\"):\n    conn.execute(\"INSERT INTO products VALUES (?)\", (name,))\nsearch = input()\ncur = conn.execute(\"SELECT COUNT(*) FROM products WHERE name = ?\", (search,))\nprint(cur.fetchone()[0])",
    "method": "Знак ? стоит без кавычек, а значение передаётся вторым аргументом — кортежем из одного элемента. Теперь текст вроде ' OR '1'='1 ищется буквально. В драйвере MySQL вместо ? был бы %s.",
    "tests": [
     {
      "input": "Чай,Кофе,Чай\nЧай",
      "expected": "2"
     },
     {
      "input": "Чай,Кофе,Мёд\n' OR '1'='1",
      "expected": "0"
     },
     {
      "input": "Кофе,О'Кей\nО'Кей",
      "expected": "1"
     }
    ]
   },
   {
    "q": "Создайте представление customers_public, в котором нет полного телефона: столбцы id, name и phone_end — последние четыре цифры телефона. Затем выберите из него все строки.\n\nТаблицы:\ncustomers — покупатели. Столбцы: id (целое число, ключ), name (строка), phone (строка, не короче четырёх символов), email (строка).\n\nВыходные данные:\nПоследним запросом выведите из представления id, name и phone_end, сортировка по id. Функция RIGHT в тренажёре не работает, используйте SUBSTR(phone, -4).",
    "lang": "sql",
    "starter": "",
    "solution": "CREATE VIEW customers_public AS\nSELECT id, name, SUBSTR(phone, -4) AS phone_end\nFROM customers;\nSELECT id, name, phone_end FROM customers_public ORDER BY id;",
    "method": "SUBSTR с отрицательным началом отсчитывает символы с конца, это работает и в MySQL. Отделу отчётов дают SELECT только на представление, поэтому почту и полный номер он не увидит.",
    "tests": [
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50), phone VARCHAR(20), email VARCHAR(50));\nINSERT INTO customers VALUES (1, 'Алим', '992900111222', 'alim@example.com'), (2, 'Зарина', '992900333444', 'z@example.com');",
      "expected": "1|Алим|1222\n2|Зарина|3444"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50), phone VARCHAR(20), email VARCHAR(50));\nINSERT INTO customers VALUES (5, 'Тимур', '0042', NULL);",
      "expected": "5|Тимур|0042"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50), phone VARCHAR(20), email VARCHAR(50));\nINSERT INTO customers VALUES (3, 'Анна', '900-55-66', 'a@example.com'), (1, 'Фарход', '12345', 'f@example.com');",
      "expected": "1|Фарход|2345\n3|Анна|5-66"
     }
    ]
   },
   {
    "q": "Настройте доступ через роль. Пользователь 'olim'@'localhost' уже создан, роли ещё нет.\n\nЧто нужно написать:\nЧетыре команды по порядку: создать роль analyst; дать роли право читать все таблицы базы shop; назначить роль пользователю 'olim'@'localhost'; сделать так, чтобы эта роль включалась у него сама при входе.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE ROLE 'analyst';\nGRANT SELECT ON shop.* TO 'analyst';\nGRANT 'analyst' TO 'olim'@'localhost';\nSET DEFAULT ROLE 'analyst' TO 'olim'@'localhost';",
    "method": "Права выдаём роли, а роль — человеку. У команды назначения роли нет слова ON. Без последней строки роль назначена, но не включена, и любой запрос закончится отказом.",
    "tests": [
     {
      "check": "/create role (if not exists )?analyst ?(@%)? ?;.*grant select on shop ?\\. ?\\* to analyst ?(@%)? ?;/i.test(code.replace(/['\"`]/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Роль создана и получила право чтения"
     },
     {
      "check": "/; ?grant analyst ?(@%)? to olim ?@ ?localhost ?;/i.test(code.replace(/['\"`]/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Роль назначена пользователю"
     },
     {
      "check": "/; ?(set default role (analyst(@%)?|all) to olim ?@ ?localhost|alter user olim ?@ ?localhost default role (analyst(@%)?|all)) ?;?$/i.test(code.replace(/['\"`]/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Роль включается при входе"
     }
    ]
   },
   {
    "q": "Соберите безопасный запрос с сортировкой. Имя столбца нельзя передать параметром, поэтому проверяйте его по списку: разрешены только id, name и price. Знак «-» перед именем означает сортировку по убыванию.\n\nВходные данные:\nОдна строка — выбор пользователя, например «price» или «-name» (от 1 до 100 символов, может быть любым текстом).\n\nВыходные данные:\nОдна строка: «SELECT * FROM products ORDER BY » и сортировка: имя столбца, а для убывания ещё « DESC». Если выбор не разрешён, сортировка по id по возрастанию.",
    "lang": "python",
    "starter": "",
    "solution": "allowed = (\"id\", \"name\", \"price\")\nchoice = input()\ndesc = choice.startswith(\"-\")\ncolumn = choice[1:] if desc else choice\nif column not in allowed:\n    column = \"id\"\n    desc = False\nprint(\"SELECT * FROM products ORDER BY \" + column + (\" DESC\" if desc else \"\"))",
    "method": "Проверяем полное совпадение с разрешённым именем, а не ищем «плохие» символы: список хорошего короче и надёжнее списка плохого. Направление тоже пишет программа, от пользователя берётся только признак «минус».",
    "tests": [
     {
      "input": "price",
      "expected": "SELECT * FROM products ORDER BY price"
     },
     {
      "input": "-name",
      "expected": "SELECT * FROM products ORDER BY name DESC"
     },
     {
      "input": "-price; DROP TABLE products",
      "expected": "SELECT * FROM products ORDER BY id"
     }
    ]
   },
   {
    "q": "Сотрудник перешёл в другой отдел. Нужно сократить его права и временно закрыть вход.\n\nЧто нужно написать:\nТри команды по порядку для пользователя 'karim'@'%': забрать права DELETE и UPDATE на все таблицы базы shop; заблокировать учётную запись, не удаляя её; показать его оставшиеся права.",
    "lang": "text",
    "starter": "",
    "solution": "REVOKE DELETE, UPDATE ON shop.* FROM 'karim'@'%';\nALTER USER 'karim'@'%' ACCOUNT LOCK;\nSHOW GRANTS FOR 'karim'@'%';",
    "method": "REVOKE работает с тем же уровнем, что и GRANT, и вместо TO использует FROM. ACCOUNT LOCK запрещает новые подключения, но сохраняет запись и права: доступ легко вернуть командой ACCOUNT UNLOCK. Уже открытые сеансы блокировка не разрывает.",
    "tests": [
     {
      "check": "/revoke (if exists )?(delete ?, ?update|update ?, ?delete) on shop ?\\. ?\\* from karim( ?@ ?%)? ?;/i.test(code.replace(/['\"`]/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Права забраны"
     },
     {
      "check": "/; ?alter user (if exists )?karim( ?@ ?%)? account lock ?;/i.test(code.replace(/['\"`]/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Запись заблокирована"
     },
     {
      "check": "/; ?show grants for karim( ?@ ?%)? ?;?$/i.test(code.replace(/['\"`]/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Показаны оставшиеся права"
     }
    ]
   },
   {
    "q": "Смоделируйте выбор учётной записи при подключении. Среди записей с нужным именем подходят те, чей хост совпал с адресом клиента. Знак % бывает только последним и заменяет любое окончание. Точное совпадение важнее шаблона, а из шаблонов важнее самый длинный.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Затем n строк — записи вида имя@хост, все разные. В последней строке подключение в виде имя@адрес, знака % в нём нет.\n\nВыходные данные:\nОдна строка — выбранная запись или «Access denied», если ни одна не подошла.",
    "lang": "python",
    "starter": "",
    "solution": "accounts = [input().split(\"@\") for _ in range(int(input()))]\nuser, address = input().split(\"@\")\nbest = None\nbest_rank = -1\nfor name, host in accounts:\n    if name != user:\n        continue\n    if host == address:\n        rank = 1000\n    elif host.endswith(\"%\") and address.startswith(host[:-1]):\n        rank = len(host)\n    else:\n        continue\n    if rank > best_rank:\n        best, best_rank = host, rank\nif best is None:\n    print(\"Access denied\")\nelse:\n    print(f\"{user}@{best}\")",
    "method": "Каждой подходящей записи даём оценку: точному адресу очень большую, шаблону — его длину. Для хоста % остаётся пустое начало, с него начинается любой адрес. Поэтому app@% и app@10.0.0.% — разные записи с разными паролями, и важно знать, какая сработала.",
    "tests": [
     {
      "input": "3\napp@%\napp@10.0.0.%\napp@localhost\napp@10.0.0.7",
      "expected": "app@10.0.0.%"
     },
     {
      "input": "2\napp@localhost\nroot@%\napp@10.0.0.7",
      "expected": "Access denied"
     },
     {
      "input": "3\nanna@192.168.%\nanna@192.168.1.5\nanna@%\nanna@192.168.1.5",
      "expected": "anna@192.168.1.5"
     }
    ]
   },
   {
    "q": "Напишите проверку прав для аудита. Программа читает строки команды SHOW GRANTS и находит опасные.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Затем n строк вида: GRANT права ON уровень TO имя@хост, в конце может стоять WITH GRANT OPTION. Права перечислены через запятую с пробелом. Кавычек нет.\n\nВыходные данные:\nДля каждой опасной строки, в порядке ввода: имя@хост, двоеточие, пробел и причины через запятую с пробелом в таком порядке: «все права», если среди прав есть ALL PRIVILEGES; «весь сервер», если уровень *.* и права не равны USAGE; «может раздавать», если есть WITH GRANT OPTION. Если опасных строк нет, выведите «порядок».",
    "lang": "python",
    "starter": "",
    "solution": "clean = True\nfor _ in range(int(input())):\n    line = input().strip()\n    share = line.endswith(\" WITH GRANT OPTION\")\n    line = line.removesuffix(\" WITH GRANT OPTION\")\n    rights, rest = line.removeprefix(\"GRANT \").split(\" ON \")\n    level, account = rest.split(\" TO \")\n    reasons = []\n    if \"ALL PRIVILEGES\" in rights.split(\", \"):\n        reasons.append(\"все права\")\n    if level == \"*.*\" and rights != \"USAGE\":\n        reasons.append(\"весь сервер\")\n    if share:\n        reasons.append(\"может раздавать\")\n    if reasons:\n        clean = False\n        print(f\"{account}: {', '.join(reasons)}\")\nif clean:\n    print(\"порядок\")",
    "method": "Строку разбираем по словам ON и TO с пробелами вокруг. USAGE ON *.* есть у каждого пользователя и означает только право войти, поэтому это не повод для тревоги. Такой список полезно просматривать регулярно.",
    "tests": [
     {
      "input": "4\nGRANT USAGE ON *.* TO app@localhost\nGRANT SELECT, INSERT ON shop.* TO app@localhost\nGRANT ALL PRIVILEGES ON *.* TO boss@% WITH GRANT OPTION\nGRANT ALL PRIVILEGES ON blog.* TO blog@localhost",
      "expected": "boss@%: все права, весь сервер, может раздавать\nblog@localhost: все права"
     },
     {
      "input": "2\nGRANT USAGE ON *.* TO anna@10.0.0.%\nGRANT SELECT ON shop.* TO anna@10.0.0.%",
      "expected": "порядок"
     },
     {
      "input": "2\nGRANT SELECT, PROCESS ON *.* TO monitor@localhost\nGRANT SELECT ON shop.* TO lead@localhost WITH GRANT OPTION",
      "expected": "monitor@localhost: весь сервер\nlead@localhost: может раздавать"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что означает хост % в записи 'app'@'%'?",
    "o": [
     "Подключение только с самого сервера",
     "Подключение только по TLS",
     "Подключение с любого адреса",
     "Подключение запрещено"
    ],
    "a": 2,
    "e": "Знак % заменяет любой адрес. Для безопасности хост лучше сужать."
   },
   {
    "q": "Есть записи 'app'@'localhost' и 'app'@'%'. Как они связаны?",
    "o": [
     "Это две разные записи со своими паролями и правами",
     "Это один пользователь с двумя адресами",
     "Вторая запись удаляет первую",
     "Такое сочетание MySQL запрещает"
    ],
    "a": 0,
    "e": "Учётная запись определяется именем и хостом вместе."
   },
   {
    "q": "Какая команда даёт право читать только таблицу products базы shop?",
    "o": [
     "GRANT SELECT ON shop.* TO 'r'@'localhost';",
     "GRANT SELECT ON shop.products TO 'r'@'localhost';",
     "GRANT READ ON shop.products TO 'r'@'localhost';",
     "GRANT ALL ON shop.products TO 'r'@'localhost';"
    ],
    "a": 1,
    "e": "Чтение — это право SELECT, а уровень «база.таблица» ограничивает его одной таблицей."
   },
   {
    "q": "Что означает USAGE в выводе SHOW GRANTS?",
    "o": [
     "Право пользоваться всеми базами",
     "Право на команду USE",
     "Прав нет, можно только подключиться",
     "Срок действия пароля"
    ],
    "a": 2,
    "e": "С USAGE начинает каждый новый пользователь."
   },
   {
    "q": "Роль назначена, но SELECT заканчивается отказом. Какая причина вероятнее всего?",
    "o": [
     "Не выполнена команда FLUSH PRIVILEGES",
     "Роли действуют только для root",
     "Роль не включена: не задан SET DEFAULT ROLE",
     "Нужно перезапустить сервер"
    ],
    "a": 2,
    "e": "Назначенная роль не активна, пока её не включат командой SET ROLE или по умолчанию при входе."
   },
   {
    "q": "Как правильно защититься от SQL-инъекции в значении?",
    "o": [
     "Удалить из текста все кавычки",
     "Проверить текст в браузере",
     "Передать значение параметром запроса",
     "Запретить слово SELECT в тексте"
    ],
    "a": 2,
    "e": "С параметром текст пользователя никогда не становится частью команды."
   },
   {
    "q": "Пользователь выбирает столбец для сортировки. Как подставить его в запрос?",
    "o": [
     "Через параметр %s",
     "Сверить с заранее заданным списком разрешённых имён",
     "Через f-строку, если текст короткий",
     "Через f-строку в обратных кавычках"
    ],
    "a": 1,
    "e": "Параметры работают только для значений, имена столбцов проверяют по списку."
   },
   {
    "q": "Чем режим VERIFY_IDENTITY надёжнее, чем REQUIRED?",
    "o": [
     "Он шифрует данные два раза",
     "Он проверяет, что сервер настоящий, а не подставной",
     "Он не требует пароля",
     "Он работает без сертификатов"
    ],
    "a": 1,
    "e": "REQUIRED только шифрует. Без проверки сертификата можно зашифрованно говорить с чужим сервером."
   },
   {
    "q": "Какие права нужны приложению для обычной работы с данными?",
    "o": [
     "ALL PRIVILEGES на весь сервер",
     "Права root, но с длинным паролем",
     "Только DROP и CREATE",
     "SELECT, INSERT, UPDATE, DELETE на свою базу"
    ],
    "a": 3,
    "e": "Это принцип наименьших прав. Схему меняет отдельный пользователь для миграций."
   },
   {
    "q": "Нужно ли выполнять FLUSH PRIVILEGES после команды GRANT?",
    "o": [
     "Да, иначе права не появятся",
     "Нет, права обновляются сами",
     "Да, но только для ролей",
     "Да, но только на Windows"
    ],
    "a": 1,
    "e": "Команда нужна, только если таблицы базы mysql правили напрямую, а этого делать не стоит."
   }
  ]
 },
 {
  "id": "my-5-4",
  "body": "## Что может случиться с базой\nДиск сломался. Программист выполнил `DELETE` без `WHERE`. Сервер не справляется с нагрузкой. От каждой беды своё средство, и важно их не путать:\n- **резервная копия** возвращает данные на момент, когда её сделали;\n- **двоичный журнал** позволяет дойти от копии почти до самой аварии;\n- **репликация** держит живую копию на другом сервере и помогает с нагрузкой;\n- **мониторинг** предупреждает о беде заранее.\n\nРеплика **не заменяет** резервную копию: ошибочный `DELETE` через мгновение повторится и на ней.\n\nПеред настройкой отвечают на два вопроса. Сколько данных можно потерять — минуту или сутки (этот показатель называют **RPO**)? За сколько времени нужно восстановиться (**RTO**)?\n\n## mysqldump: логическая копия\n`mysqldump` превращает базу в текстовый файл с командами `CREATE TABLE` и `INSERT`. Файл понятен любому серверу MySQL, в том числе более новой версии.\n```bash\nmysqldump -u backup -p --single-transaction --routines --events --source-data=2 shop > shop.sql\n```\nЧто означают ключи:\n- `--single-transaction` — копия делается внутри одной транзакции, из одного снимка. Сайт продолжает работать, а копия получается согласованной. Действует только для таблиц InnoDB;\n- `--routines` и `--events` — добавить процедуры, функции и события; триггеры попадают в копию и так;\n- `--source-data=2` — записать в файл комментарием позицию двоичного журнала на момент копии. Она пригодится чуть позже;\n- `--databases shop blog` — несколько баз сразу, с командами `CREATE DATABASE`; `--all-databases` — все.\n\nБольшие копии сжимают на лету: `mysqldump ... shop | gzip > shop.sql.gz`.\n\nВосстановление — это выполнение файла клиентом `mysql`:\n```bash\nmysql -u root -p -e \"CREATE DATABASE shop_restored\"\nmysql -u root -p shop_restored < shop.sql\ngunzip < shop.sql.gz | mysql -u root -p shop_restored\n```\nОбратите внимание: дамп начинается с `DROP TABLE IF EXISTS`. Если восстановить его прямо в рабочую базу, таблицы сначала **удалятся**. Сначала восстанавливайте в отдельную базу и проверяйте.\n\n### Физические копии\nДамп базы на сотни гигабайт восстанавливается часами: сервер заново выполняет вставки и строит индексы. Для больших баз делают **физическую копию** — копируют сами файлы данных специальной программой: Percona XtraBackup, MySQL Enterprise Backup или встроенным плагином Clone. Просто скопировать папку работающего сервера нельзя: файлы меняются на ходу, и копия будет испорчена. Ещё быстрее, чем mysqldump, работает логическое копирование из MySQL Shell — `util.dumpInstance()`, оно идёт в несколько потоков.\n\n### Правила хороших копий\n- **3–2–1**: три копии данных, на двух разных носителях, одна — в другом месте.\n- Копия делается автоматически по расписанию, а об ошибке приходит сообщение.\n- Старые копии удаляются по правилу: например, 7 дневных, 4 недельных, 12 месячных.\n- Файлы зашифрованы и закрыты: внутри те же личные данные.\n- **Копия, которую не пробовали восстановить, — не копия.** Раз в месяц разворачивайте её на тестовом сервере и сверяйте число строк.\n\n## Binary log: двоичный журнал\n**Binary log** (binlog) — файлы, куда сервер по порядку записывает все изменения данных и схемы. Запросы `SELECT` туда не попадают. Журнал нужен для двух дел: восстановления и репликации.\n\nВ MySQL 8.4 он включён по умолчанию, хранится 30 дней (`binlog_expire_logs_seconds = 2592000`) и пишется в формате `ROW`: не текст команды, а какие строки стали какими. Поэтому повтор даёт в точности те же данные.\n```sql\nSHOW BINARY LOGS;              -- список файлов: binlog.000001, binlog.000002 ...\nSHOW BINARY LOG STATUS;        -- текущий файл и позиция\nFLUSH BINARY LOGS;             -- начать новый файл\n```\nВ старых статьях вторая команда называется `SHOW MASTER STATUS`, в 8.4 такой записи уже нет.\n\nЧитает журнал программа `mysqlbinlog`. С ключами `-v --base64-output=DECODE-ROWS` изменения строк видны в понятном виде:\n```text\n### INSERT INTO `shop`.`orders`\n### SET\n###   @1=4\n###   @2=40\n```\n\n> Не удаляйте файлы журнала вручную: сервер потеряет им счёт. Есть команда `PURGE BINARY LOGS BEFORE '2026-05-01 00:00:00';`.\n\n## Восстановление на момент времени\nПо-английски — **point-in-time recovery**, PITR. Идея: берём последнюю копию и повторяем из журнала всё, что случилось после неё, **до** ошибки.\n\nПусть копия сделана ночью в 03:00, а в 14:30 кто-то выполнил `DROP TABLE orders`. Порядок действий:\n- остановить запись в базу и сохранить файлы журнала в надёжное место;\n- найти в начале дампа позицию журнала;\n- восстановить дамп;\n- найти в журнале момент аварии;\n- повторить события от позиции дампа до аварии.\n\n```bash\ngrep \"CHANGE REPLICATION SOURCE\" shop.sql\n# -- CHANGE REPLICATION SOURCE TO SOURCE_LOG_FILE='binlog.000001', SOURCE_LOG_POS=849;\n\nmysql -u root -p shop < shop.sql\n\nmysqlbinlog --base64-output=DECODE-ROWS -v binlog.000002 | grep -B 10 \"DROP TABLE\"\n# at 480          начало события, до него и остановимся\n# ...\n# DROP TABLE `orders`\n\nmysqlbinlog --start-position=849 --stop-position=480 binlog.000001 binlog.000002 | mysql -u root -p\n```\nНачальная позиция относится к первому файлу, конечная — к последнему. Событие на конечной позиции **не выполняется**. Вместо позиций можно указать время: `--start-datetime` и `--stop-datetime=\"2026-05-10 14:29:59\"`. Но за одну секунду бывает много событий, поэтому позиция точнее.\n\nНесколько файлов передавайте **одной** командой, как в примере. Если запускать их по отдельности, временные таблицы одного сеанса потеряются.\n\nЕсли на сервере включены GTID (о них ниже), события с уже знакомыми номерами будут пропущены. При повторе на том же сервере добавляют ключ `--skip-gtids`.\n\n## Репликация\n**Репликация** — постоянное копирование изменений с одного сервера (**источник**, source) на другие (**реплики**, replica). В старых материалах их называют master и slave.\n```text\nпрограмма ── запись ──> источник ── binlog ──> реплика 1 <── чтение ── программа\n                             └────── binlog ──> реплика 2 <── чтение ── отчёты\n```\nРеплика забирает двоичный журнал источника, складывает к себе в **журнал ретрансляции** (relay log) и выполняет события. Настройка в общих чертах:\n```sql\n-- на источнике (в my.cnf: server-id = 1)\nCREATE USER 'repl'@'10.0.0.%' IDENTIFIED BY 'Repl-Random-Pass-3' REQUIRE SSL;\nGRANT REPLICATION SLAVE ON *.* TO 'repl'@'10.0.0.%';\n```\n```text\n-- на реплике (server-id = 2), после загрузки свежей копии\nCHANGE REPLICATION SOURCE TO\n    SOURCE_HOST = '10.0.0.1', SOURCE_USER = 'repl',\n    SOURCE_PASSWORD = 'Repl-Random-Pass-3', SOURCE_SSL = 1,\n    SOURCE_AUTO_POSITION = 1;\nSTART REPLICA;\nSHOW REPLICA STATUS\\G\n```\n`server-id` у всех серверов должен быть разным. **GTID** — это уникальный номер каждой транзакции. С ним реплика сама понимает, чего ей не хватает (`SOURCE_AUTO_POSITION = 1`), и не нужно высчитывать файл и позицию. Включают его в `my.cnf`: `gtid_mode = ON` и `enforce_gtid_consistency = ON`.\n\nВ состоянии реплики смотрят на три строки:\n- `Replica_IO_Running: Yes` — журнал забирается;\n- `Replica_SQL_Running: Yes` — события выполняются;\n- `Seconds_Behind_Source: 0` — отставание в секундах; `NULL` означает, что репликация стоит.\n\n### Отставание\nОбычная репликация **асинхронная**: источник отвечает программе, не дожидаясь реплик. Поэтому пользователь может сохранить профиль, обновить страницу и увидеть старые данные — чтение попало на отставшую реплику. Простое решение: некоторое время после записи читать его данные с источника. Есть и **полусинхронный** режим: источник ждёт, пока хотя бы одна реплика получит событие.\n\nНа репликах включают `super_read_only = ON`, чтобы никто случайно не изменил данные. Если источник погиб, одну из реплик повышают до источника. Делать это автоматически умеет **InnoDB Cluster** — набор из групповой репликации, MySQL Shell и маршрутизатора MySQL Router.\n\n## Масштабирование и партиционирование\nКогда сервер не справляется, идут от простого к сложному:\n- исправить запросы и индексы — чаще всего этого достаточно;\n- добавить памяти и увеличить `innodb_buffer_pool_size`: это кеш данных InnoDB, на отдельном сервере базы ему отдают 50–75 процентов памяти. По умолчанию там всего 128 МБ;\n- кешировать готовые ответы в приложении;\n- перенести чтение на реплики;\n- разделить данные по разным серверам (**шардинг**) — мощно, но сильно усложняет программу.\n\n**Партиционирование** — другое: одна таблица делится на части *внутри одного сервера*. Для запросов она остаётся единой.\n```sql\nCREATE TABLE logs (\n    id         BIGINT NOT NULL AUTO_INCREMENT,\n    created_at DATE NOT NULL,\n    message    VARCHAR(200),\n    PRIMARY KEY (id, created_at)\n)\nPARTITION BY RANGE COLUMNS (created_at) (\n    PARTITION p2026_01 VALUES LESS THAN ('2026-02-01'),\n    PARTITION p2026_02 VALUES LESS THAN ('2026-03-01'),\n    PARTITION p_max    VALUES LESS THAN (MAXVALUE)\n);\nEXPLAIN SELECT * FROM logs\nWHERE created_at >= '2026-02-01' AND created_at < '2026-03-01';\n-- partitions: p2026_02       прочитана только одна часть\nALTER TABLE logs DROP PARTITION p2026_01;      -- удалить целый месяц мгновенно\n```\nГлавная польза именно в последней строке: `DELETE` миллионов старых строк идёт долго и нагружает журнал, а удаление части почти мгновенно.\n\nОграничения: столбец деления обязан входить в первичный ключ и в каждый уникальный; внешние ключи с партиционированием не работают. Если таблица меньше десятков миллионов строк, чаще хватает хорошего индекса.\n\n## Мониторинг\n```sql\nSHOW GLOBAL STATUS LIKE 'Threads_connected';      -- сколько подключений сейчас\nSHOW GLOBAL STATUS LIKE 'Slow_queries';           -- сколько было медленных запросов\nSHOW PROCESSLIST;                                 -- кто и что выполняет прямо сейчас\nSELECT @@max_connections, @@innodb_buffer_pool_size;\n-- 151 | 134217728\n```\nЗависший запрос из списка прерывает команда `KILL 57;`, где 57 — номер из столбца `Id`.\n\nЗа чем следить постоянно:\n- **свободное место на диске** — самая частая причина остановки базы;\n- число подключений по сравнению с `max_connections`;\n- доля чтений из памяти: `Innodb_buffer_pool_reads` (пришлось идти на диск) по сравнению с `Innodb_buffer_pool_read_requests` (всего обращений);\n- медленные запросы, взаимные блокировки, отставание реплик;\n- время последней **успешной** резервной копии.\n\nГрафики обычно строят связкой Prometheus, `mysqld_exporter` и Grafana. Подробные готовые отчёты есть в базе `sys`.\n\n## Обновление версии\nВыпуски MySQL бывают двух видов. **LTS** — ветки с долгой поддержкой: 8.4 и 9.7. **Innovation** — промежуточные выпуски с новинками, они живут несколько месяцев. Для работы берут LTS. Версия 8.0 поддерживалась до апреля 2026 года, и с неё пора уходить.\n\nПерепрыгивать через ветку LTS нельзя: с 5.7 сначала переходят на 8.0, потом на 8.4, и только потом на 9.7. Порядок работ:\n- прочитать список изменений: что удалено и что теперь по-другому;\n- запустить проверку в MySQL Shell: `util.checkForServerUpgrade()`;\n- сделать копию и **проверить** её;\n- пройти обновление на тестовом сервере и прогнать тесты программы;\n- при репликации обновить сначала реплики, источник — последним;\n- запустить новую версию: системные таблицы она обновит сама.\n\nВернуться на прежнюю ветку на месте нельзя: файлы данных уже переделаны. Единственный путь назад — резервная копия.\n\n## Итоги\n- `mysqldump --single-transaction` делает согласованную копию без остановки сайта.\n- Копия плюс двоичный журнал дают восстановление до самой аварии.\n- Реплика помогает с нагрузкой и отказами, но не заменяет копию.\n- Партиционирование ценно быстрым удалением старых данных.\n- Проверяйте восстановление заранее, а не в день аварии.",
  "tasks": [
   {
    "q": "Напишите команду резервного копирования базы shop.\n\nЧто нужно написать:\nОдну команду mysqldump: пользователь backup, пароль спрашивается при запуске, копия делается из одного снимка внутри транзакции, в неё входят процедуры и функции. Базу shop сохраните в файл shop.sql в текущей папке.",
    "lang": "bash",
    "starter": "",
    "solution": "mysqldump -u backup -p --single-transaction --routines shop > shop.sql",
    "method": "Ключ -p без значения заставит программу спросить пароль, и он не останется в истории команд. Без --single-transaction таблицы копировались бы в разные моменты времени или с блокировкой записи. Знак > направляет вывод в файл.",
    "tests": [
     {
      "check": "cmd(\"mysqldump\", c => /( -u ?| --user[= ])backup( |$)/.test(\" \" + c.text) && /(^| )(-p|--password)( |$)/.test(c.text))",
      "label": "Пользователь и запрос пароля"
     },
     {
      "check": "cmd(\"mysqldump\", c => / --single-transaction( |$)/.test(\" \" + c.text) && /( --routines| -R)( |$)/.test(\" \" + c.text))",
      "label": "Снимок и процедуры"
     },
     {
      "check": "cmds.length === 1 && cmd(\"mysqldump\", c => /(( |^)shop( .*)? ?> ?(\\.\\/)?shop\\.sql( |$))|((-r ?|--result-file[= ])(\\.\\/)?shop\\.sql .*\\bshop$)|( shop (-r ?|--result-file[= ])(\\.\\/)?shop\\.sql)/.test(c.text))",
      "label": "База shop и файл shop.sql"
     }
    ]
   },
   {
    "q": "Восстановите копию в отдельную базу, чтобы не повредить рабочую.\n\nЧто нужно написать:\nДве команды для терминала, обе от пользователя root с запросом пароля. Первая через клиент mysql с ключом -e создаёт базу shop_test. Вторая загружает в эту базу файл shop.sql.",
    "lang": "bash",
    "starter": "",
    "solution": "mysql -u root -p -e \"CREATE DATABASE shop_test\"\nmysql -u root -p shop_test < shop.sql",
    "method": "Дамп одной базы не содержит команды CREATE DATABASE, поэтому базу создаём заранее. Знак < подаёт файл на вход клиенту, и тот выполняет все команды из него. Программа mysqldump для загрузки не подходит: она только создаёт копии.",
    "tests": [
     {
      "check": "cmds.length >= 2 && cmds[0].name === \"mysql\" && /(-e ?|--execute[= ])create database (if not exists )?`?shop_test`?/i.test(cmds[0].text) && /( |^)-p( |$)|--password( |$)/.test(cmds[0].text) && /(-u ?|--user[= ])root( |$)/.test(cmds[0].text)",
      "label": "Создана база shop_test"
     },
     {
      "check": "cmds.slice(1).some(c => c.name === \"mysql\" && /( |^)(-D ?|--database[= ])?shop_test\\b/.test(c.text) && /< ?(\\.\\/)?shop\\.sql/.test(c.text)) || (cmds.length === 3 && cmds[1].name === \"cat\" && /shop\\.sql/.test(cmds[1].text) && cmds[2].name === \"mysql\" && /shop_test/.test(cmds[2].text))",
      "label": "Файл загружен в эту базу"
     },
     {
      "check": "cmds.filter(c => c.name === \"mysql\").length === 2 && cmds.filter(c => c.name === \"mysql\").every(c => /(-u ?|--user[= ])root( |$)/.test(c.text) && /( |^)(-p|--password)( |$)/.test(c.text))",
      "label": "Вход от имени root с запросом пароля"
     }
    ]
   },
   {
    "q": "Составьте путь обновления MySQL. Долгоживущие ветки по порядку: 5.7, 8.0, 8.4, 9.7. Переходить можно только на следующую ветку, пропускать нельзя, назад вернуться тоже нельзя.\n\nВходные данные:\nДве строки: текущая ветка и нужная ветка. Обе из списка 5.7, 8.0, 8.4, 9.7.\n\nВыходные данные:\nОдна строка. Если обновление возможно — все ветки пути, включая начальную и конечную, через « -> ». Если ветки одинаковы — «уже установлена». Если нужная ветка старше текущей по возрасту, то есть стоит в списке раньше, — «только из резервной копии».",
    "lang": "python",
    "starter": "",
    "solution": "branches = [\"5.7\", \"8.0\", \"8.4\", \"9.7\"]\nstart = branches.index(input().strip())\nend = branches.index(input().strip())\nif start == end:\n    print(\"уже установлена\")\nelif start > end:\n    print(\"только из резервной копии\")\nelse:\n    print(\" -> \".join(branches[start:end + 1]))",
    "method": "Работаем не с числами, а с местом в списке: так видно, какие ветки лежат между двумя. Срез берёт все промежуточные шаги, конец среза увеличиваем на 1, чтобы последняя ветка вошла.",
    "tests": [
     {
      "input": "5.7\n8.4",
      "expected": "5.7 -> 8.0 -> 8.4"
     },
     {
      "input": "8.4\n8.0",
      "expected": "только из резервной копии"
     },
     {
      "input": "8.4\n8.4",
      "expected": "уже установлена"
     }
    ]
   },
   {
    "q": "Решите, какие резервные копии оставить. Правило: оставляем копии за последние 7 дней, включая сегодняшний, а из более старых — только сделанные в воскресенье и не старше 28 дней.\n\nВходные данные:\nВ первой строке сегодняшняя дата в виде ГГГГ-ММ-ДД. Во второй — даты копий в том же виде через пробел (от 1 до 100), не позже сегодняшней, без повторов.\n\nВыходные данные:\nДве строки. В первой слово «оставить:» и даты через пробел по возрастанию. Во второй «удалить:» и остальные даты так же. Если дат нет, после двоеточия через пробел напишите «нет».",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import date\n\ntoday = date.fromisoformat(input().strip())\nkeep, drop = [], []\nfor text in sorted(input().split()):\n    day = date.fromisoformat(text)\n    age = (today - day).days\n    if age < 7 or (day.isoweekday() == 7 and age <= 28):\n        keep.append(text)\n    else:\n        drop.append(text)\nprint(\"оставить:\", *(keep or [\"нет\"]))\nprint(\"удалить:\", *(drop or [\"нет\"]))",
    "method": "Возраст копии — разность дат в днях. Сегодняшняя копия имеет возраст 0, поэтому «последние 7 дней» — это возраст от 0 до 6. Даты в виде ГГГГ-ММ-ДД можно сортировать как строки. Метод isoweekday возвращает 7 для воскресенья.",
    "tests": [
     {
      "input": "2026-05-20\n2026-05-20 2026-05-14 2026-05-13 2026-05-10 2026-04-19",
      "expected": "оставить: 2026-05-10 2026-05-14 2026-05-20\nудалить: 2026-04-19 2026-05-13"
     },
     {
      "input": "2026-05-20\n2026-05-18 2026-05-19",
      "expected": "оставить: 2026-05-18 2026-05-19\nудалить: нет"
     },
     {
      "input": "2026-05-31\n2026-05-03 2026-05-02 2026-04-26",
      "expected": "оставить: 2026-05-03\nудалить: 2026-04-26 2026-05-02"
     }
    ]
   },
   {
    "q": "Перенесите старые записи журнала в архив. В одной транзакции скопируйте из logs в logs_archive все строки с датой раньше 2026-01-01, затем удалите их из logs. Подтвердите транзакцию.\n\nТаблицы:\nlogs — рабочий журнал. Столбцы: id (целое число, ключ), created_at (дата в виде ГГГГ-ММ-ДД), message (строка).\nlogs_archive — архив с теми же столбцами.\n\nВыходные данные:\nПоследним запросом выведите одну строку из двух чисел: сколько строк осталось в logs и сколько теперь в logs_archive.",
    "lang": "sql",
    "starter": "",
    "solution": "BEGIN;\nINSERT INTO logs_archive (id, created_at, message)\nSELECT id, created_at, message FROM logs WHERE created_at < '2026-01-01';\nDELETE FROM logs WHERE created_at < '2026-01-01';\nCOMMIT;\nSELECT (SELECT COUNT(*) FROM logs) AS in_logs,\n       (SELECT COUNT(*) FROM logs_archive) AS in_archive;",
    "method": "Условие в копировании и удалении должно быть одинаковым. Транзакция гарантирует, что строка не потеряется и не окажется в двух таблицах. В партиционированной таблице вместо медленного DELETE удалили бы целую часть командой DROP PARTITION.",
    "tests": [
     {
      "setup": "CREATE TABLE logs (id INT PRIMARY KEY, created_at DATE, message VARCHAR(50));\nCREATE TABLE logs_archive (id INT PRIMARY KEY, created_at DATE, message VARCHAR(50));\nINSERT INTO logs VALUES (1, '2025-11-01', 'вход'), (2, '2025-12-31', 'выход'), (3, '2026-01-01', 'вход');",
      "expected": "1|2"
     },
     {
      "setup": "CREATE TABLE logs (id INT PRIMARY KEY, created_at DATE, message VARCHAR(50));\nCREATE TABLE logs_archive (id INT PRIMARY KEY, created_at DATE, message VARCHAR(50));\nINSERT INTO logs VALUES (10, '2026-02-01', 'вход'), (11, '2026-02-02', 'вход');\nINSERT INTO logs_archive VALUES (1, '2024-01-01', 'старая');",
      "expected": "2|1"
     },
     {
      "setup": "CREATE TABLE logs (id INT PRIMARY KEY, created_at DATE, message VARCHAR(50));\nCREATE TABLE logs_archive (id INT PRIMARY KEY, created_at DATE, message VARCHAR(50));\nINSERT INTO logs VALUES (5, '2025-01-01', 'вход');\nINSERT INTO logs_archive VALUES (3, '2024-05-05', 'старая'), (4, '2024-06-06', 'старая');",
      "expected": "0|3"
     }
    ]
   },
   {
    "q": "Напишите проверку реплики по выводу SHOW REPLICA STATUS.\n\nВходные данные:\nВ первой строке допустимое отставание в секундах (целое число от 0 до 100000). Затем строки вида «Имя: значение», перед именем могут быть пробелы, до конца ввода не больше 60 строк. После них стоит строка КОНЕЦ. Среди них всегда есть Replica_IO_Running, Replica_SQL_Running (Yes или No) и Seconds_Behind_Source (целое число или NULL).\n\nВыходные данные:\nОдна строка: «стоит: IO», «стоит: SQL» или «стоит: IO, SQL», если какой-то из потоков не равен Yes; иначе «отстаёт на N с», если отставание больше допустимого; иначе «в порядке».",
    "lang": "python",
    "starter": "",
    "solution": "limit = int(input())\nstatus = {}\nwhile True:\n    line = input()\n    if line == \"КОНЕЦ\":\n        break\n    name, value = line.split(\":\", 1)\n    status[name.strip()] = value.strip()\nstopped = [p for p in (\"IO\", \"SQL\") if status[f\"Replica_{p}_Running\"] != \"Yes\"]\nif stopped:\n    print(\"стоит:\", \", \".join(stopped))\nelif int(status[\"Seconds_Behind_Source\"]) > limit:\n    print(f\"отстаёт на {status['Seconds_Behind_Source']} с\")\nelse:\n    print(\"в порядке\")",
    "method": "Складываем строки в словарь, тогда порядок и лишние строки не мешают. Сначала проверяем потоки: если репликация стоит, отставание равно NULL и превращать его в число нельзя. Делим только по первому двоеточию, потому что в значении они тоже бывают.",
    "tests": [
     {
      "input": "30\n  Source_Host: 10.0.0.1\n  Replica_IO_Running: Yes\n  Replica_SQL_Running: Yes\n  Seconds_Behind_Source: 45\nКОНЕЦ",
      "expected": "отстаёт на 45 с"
     },
     {
      "input": "30\n  Replica_IO_Running: Yes\n  Replica_SQL_Running: No\n  Last_SQL_Error: Error: Duplicate entry\n  Seconds_Behind_Source: NULL\nКОНЕЦ",
      "expected": "стоит: SQL"
     },
     {
      "input": "10\nSeconds_Behind_Source: 10\nReplica_SQL_Running: Yes\nReplica_IO_Running: Yes\nКОНЕЦ",
      "expected": "в порядке"
     }
    ]
   },
   {
    "q": "Напишите для MySQL таблицу посещений, разделённую на части по годам.\n\nЧто нужно написать:\nОдну команду CREATE TABLE visits. Столбцы: id типа BIGINT NOT NULL AUTO_INCREMENT, visited_at типа DATE NOT NULL. Составной первичный ключ из id и visited_at. Деление PARTITION BY RANGE COLUMNS по столбцу visited_at на три части: p2025 — даты раньше 2026-01-01, p2026 — раньше 2027-01-01, p_max — всё остальное (MAXVALUE).",
    "lang": "text",
    "starter": "",
    "solution": "CREATE TABLE visits (\n    id         BIGINT NOT NULL AUTO_INCREMENT,\n    visited_at DATE NOT NULL,\n    PRIMARY KEY (id, visited_at)\n)\nPARTITION BY RANGE COLUMNS (visited_at) (\n    PARTITION p2025 VALUES LESS THAN ('2026-01-01'),\n    PARTITION p2026 VALUES LESS THAN ('2027-01-01'),\n    PARTITION p_max VALUES LESS THAN (MAXVALUE)\n);",
    "method": "Столбец деления обязан входить в первичный ключ, иначе сервер вернёт ошибку 1503. Граница LESS THAN не включается, поэтому для 2025 года пишем первое января следующего. Части перечисляют по возрастанию, последняя с MAXVALUE ловит все поздние даты.",
    "tests": [
     {
      "check": "(c => /create table (if not exists )?visits ?\\(/i.test(c) && /[(,] ?id bigint not null auto_increment/i.test(c) && /, ?visited_at date not null/i.test(c) && /primary key ?\\( ?id ?, ?visited_at ?\\)/i.test(c))(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Столбцы и первичный ключ"
     },
     {
      "check": "/\\) ?(engine ?=? ?innodb )?partition by range columns ?\\( ?visited_at ?\\)( partitions 3)? ?\\(/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Деление по visited_at"
     },
     {
      "check": "/\\( ?partition p2025 values less than ?\\( ?['\"]2026-01-01['\"] ?\\) ?, ?partition p2026 values less than ?\\( ?['\"]2027-01-01['\"] ?\\) ?, ?partition p_max values less than ?(\\( ?maxvalue ?\\)|maxvalue) ?\\) ?;?$/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Три части с верными границами"
     }
    ]
   },
   {
    "q": "Смоделируйте восстановление на момент времени. Есть состояние таблицы из резервной копии и журнал событий после неё. Повторите события, но остановитесь перед заданной позицией: событие на этой позиции и все последующие не выполняются.\n\nВходные данные:\nВ первой строке остатки из копии: пары ключ=значение через пробел. Во второй позиция остановки (целое число). В третьей целое число n (от 0 до 100). Затем n событий по возрастанию позиции: «позиция SET ключ значение» — добавить или изменить строку, «позиция DELETE ключ» — удалить строку, «позиция DROP» — удалить все строки.\n\nВыходные данные:\nОдна строка: пары ключ=значение через пробел, отсортированные по ключу, или слово «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "data = dict(pair.split(\"=\") for pair in input().split())\nstop = int(input())\nfor _ in range(int(input())):\n    event = input().split()\n    if int(event[0]) >= stop:\n        continue\n    if event[1] == \"SET\":\n        data[event[2]] = event[3]\n    elif event[1] == \"DELETE\":\n        data.pop(event[2], None)\n    else:\n        data.clear()\nif data:\n    print(*[f\"{k}={data[k]}\" for k in sorted(data)])\nelse:\n    print(\"пусто\")",
    "method": "Копия — это начальное состояние, журнал — список изменений по порядку. Условие int(event[0]) >= stop повторяет поведение --stop-position: событие на самой позиции не выполняется. Поэтому, чтобы пропустить DROP TABLE, указывают позицию его начала.",
    "tests": [
     {
      "input": "чай=40 кофе=5\n480\n4\n198 SET мёд 7\n310 SET чай 38\n480 DROP\n690 SET рис 1",
      "expected": "кофе=5 мёд=7 чай=38"
     },
     {
      "input": "чай=40\n999\n2\n100 SET чай 1\n200 DELETE чай",
      "expected": "пусто"
     },
     {
      "input": "b=2 a=1\n100\n1\n100 DELETE a",
      "expected": "a=1 b=2"
     }
    ]
   },
   {
    "q": "Дамп уже загружен. Теперь повторите из двоичного журнала события после копии и остановитесь перед аварией.\n\nЧто нужно написать:\nОдну строку: программа mysqlbinlog читает файлы binlog.000007 и binlog.000008 (одной командой, в этом порядке) с позиции 849 первого файла и до времени 2026-05-10 14:29:59, а её вывод передаётся клиенту mysql, который работает от пользователя root с запросом пароля.",
    "lang": "bash",
    "starter": "",
    "solution": "mysqlbinlog --start-position=849 --stop-datetime=\"2026-05-10 14:29:59\" binlog.000007 binlog.000008 | mysql -u root -p",
    "method": "Начальную позицию берём из дампа, она относится к первому файлу. Время содержит пробел, поэтому нужны кавычки. Программа mysqlbinlog только превращает журнал в команды SQL, а выполняет их клиент mysql, которому вывод передаёт вертикальная черта.",
    "tests": [
     {
      "check": "cmd(\"mysqlbinlog\", c => /(--start-position[= ]|-j ?)849( |$)/.test(c.text) && /--stop-datetime[= ]2026-05-10[ T]14:29:59( |$)/.test(c.text))",
      "label": "Начальная позиция и время остановки"
     },
     {
      "check": "cmds.filter(c => c.name === \"mysqlbinlog\").length === 1 && cmd(\"mysqlbinlog\", c => /binlog\\.000007 (.* )?(\\S*\\/)?binlog\\.000008/.test(c.text))",
      "label": "Оба файла в нужном порядке"
     },
     {
      "check": "cmds.length === 2 && cmds[0].sep === \"|\" && cmds[1].name === \"mysql\" && /(-u ?|--user[= ])root( |$)/.test(cmds[1].text) && /( |^)(-p|--password)( |$)/.test(cmds[1].text)",
      "label": "Передача клиенту mysql"
     }
    ]
   },
   {
    "q": "Распределите запросы между источником и репликами. Запись всегда идёт на источник. Чтение идёт на реплики по кругу: первое на replica1, второе на replica2 и так далее, после последней снова первая. Но если этот пользователь писал меньше чем hold секунд назад, его чтение отправляется на источник, а очередь реплик не сдвигается.\n\nВходные данные:\nВ первой строке два целых числа: число реплик (от 1 до 10) и hold (от 0 до 1000). Во второй целое число n (от 1 до 100). Затем n строк по возрастанию времени: время в секундах, имя пользователя и действие read или write через пробел.\n\nВыходные данные:\nДля каждого запроса строка: source или имя реплики.",
    "lang": "python",
    "starter": "",
    "solution": "replicas, hold = [int(x) for x in input().split()]\nlast_write = {}\nturn = 0\nfor _ in range(int(input())):\n    time, user, action = input().split()\n    time = int(time)\n    if action == \"write\":\n        last_write[user] = time\n        print(\"source\")\n    elif user in last_write and time - last_write[user] < hold:\n        print(\"source\")\n    else:\n        print(f\"replica{turn % replicas + 1}\")\n        turn += 1",
    "method": "Словарь помнит время последней записи каждого пользователя. Пока оно свежее, реплика могла ещё не получить изменения, и человек увидел бы старые данные. Остальных это не касается: они спокойно читают с реплик. Остаток от деления водит очередь по кругу.",
    "tests": [
     {
      "input": "2 5\n5\n1 anna read\n2 anna write\n4 anna read\n5 oleg read\n7 anna read",
      "expected": "replica1\nsource\nsource\nreplica2\nreplica1"
     },
     {
      "input": "1 0\n2\n1 a write\n1 a read",
      "expected": "source\nreplica1"
     },
     {
      "input": "3 10\n4\n1 a read\n2 b read\n3 c read\n4 a read",
      "expected": "replica1\nreplica2\nreplica3\nreplica1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему реплика не заменяет резервную копию?",
    "o": [
     "Реплика хранит только часть таблиц",
     "Ошибочный DELETE повторится и на реплике",
     "Реплика работает медленнее источника",
     "С реплики нельзя читать данные"
    ],
    "a": 1,
    "e": "Реплика повторяет все изменения, в том числе ошибочные. Копия хранит состояние на прошлый момент."
   },
   {
    "q": "Что даёт ключ --single-transaction у mysqldump?",
    "o": [
     "Копирование только одной таблицы",
     "Согласованную копию таблиц InnoDB без остановки записи",
     "Сжатие файла копии",
     "Автоматическое восстановление после сбоя"
    ],
    "a": 1,
    "e": "Все таблицы читаются из одного снимка внутри транзакции, а сайт продолжает работать."
   },
   {
    "q": "Что записывается в двоичный журнал?",
    "o": [
     "Все запросы, включая SELECT",
     "Изменения данных и схемы",
     "Только ошибки сервера",
     "Только медленные запросы"
    ],
    "a": 1,
    "e": "Запросы на чтение ничего не меняют, поэтому в двоичный журнал не попадают."
   },
   {
    "q": "Что нужно для восстановления до минуты перед аварией?",
    "o": [
     "Дамп и двоичный журнал после него",
     "Только последний дамп",
     "Только двоичный журнал за сегодня",
     "Журнал медленных запросов"
    ],
    "a": 0,
    "e": "Дамп даёт основу, журнал повторяет изменения от копии до аварии."
   },
   {
    "q": "В состоянии реплики Seconds_Behind_Source равно NULL. Что это значит?",
    "o": [
     "Реплика полностью догнала источник",
     "Отставание меньше секунды",
     "На источнике нет таблиц",
     "Репликация не работает"
    ],
    "a": 3,
    "e": "При нормальной работе там число. NULL появляется, когда поток репликации остановлен."
   },
   {
    "q": "Пользователь сохранил профиль и сразу увидел старые данные. Почему?",
    "o": [
     "Чтение попало на отстающую реплику",
     "Транзакция была отменена",
     "Сломался индекс таблицы",
     "Двоичный журнал выключен"
    ],
    "a": 0,
    "e": "Обычная репликация асинхронная. Вскоре после записи данные этого пользователя лучше читать с источника."
   },
   {
    "q": "Чем особенно полезно партиционирование журнала по месяцам?",
    "o": [
     "Можно хранить части на разных серверах",
     "Не нужен первичный ключ",
     "Старый месяц удаляется почти мгновенно",
     "Начинают работать внешние ключи"
    ],
    "a": 2,
    "e": "DROP PARTITION убирает часть целиком, не удаляя строки по одной."
   },
   {
    "q": "Какое требование есть к столбцу, по которому делят таблицу на части?",
    "o": [
     "Он должен быть строкой",
     "Он должен входить в первичный ключ",
     "Он должен называться id",
     "Он должен допускать NULL"
    ],
    "a": 1,
    "e": "Столбец деления входит в первичный и в каждый уникальный ключ, иначе будет ошибка 1503."
   },
   {
    "q": "Как перейти с MySQL 5.7 на 8.4?",
    "o": [
     "Сразу, это разрешено",
     "Только удалив все индексы",
     "Сначала на 8.0, затем на 8.4",
     "Сначала на 9.7, затем на 8.4"
    ],
    "a": 2,
    "e": "Между ветками с долгой поддержкой переходят по порядку, не пропуская ни одной."
   },
   {
    "q": "Когда можно считать, что резервная копия надёжна?",
    "o": [
     "Когда её успешно восстановили на тестовом сервере",
     "Когда файл больше прошлого",
     "Когда mysqldump закончил работу",
     "Когда копия лежит на том же диске"
    ],
    "a": 0,
    "e": "Повреждённый или неполный файл часто обнаруживают только при попытке восстановления."
   }
  ]
 },
 {
  "id": "my-6-1",
  "body": "## Что будем строить\nЭто последний урок курса. Соберём базу небольшого интернет-магазина целиком: от требований до проверки перед запуском. Все приёмы вам уже знакомы, новое здесь — как они работают вместе. Повторяйте шаги на своём сервере MySQL 8.4: команды урока можно выполнять подряд.\n\n## Требования\nЛюбой проект начинается с вопросов, а не с `CREATE TABLE`. Запишем, что умеет магазин:\n- товары разложены по категориям, у каждого есть цена и остаток на складе;\n- покупатель регистрируется с почтой, почта не повторяется;\n- покупатель складывает товары в корзину и оформляет заказ;\n- в заказе несколько товаров, цена фиксируется на момент покупки;\n- у заказа есть состояние: новый, оплачен, отправлен, отменён;\n- продать больше, чем есть на складе, нельзя;\n- директору нужны отчёты: выручка по месяцам, лучшие товары, лучшие покупатели.\n\nИз этого видны **сущности**: категория, товар, покупатель, заказ. **Связи**: категория — товары и покупатель — заказы «один ко многим», заказы — товары «многие ко многим» через строки заказа. Корзина — такая же связь покупателя и товара.\n\nПолезно сразу записать и **частые запросы**: список товаров категории, заказы одного покупателя от новых к старым, заказы в состоянии «новый». По ним потом выберем индексы.\n\n## Схема\n```sql\nCREATE DATABASE IF NOT EXISTS shop CHARACTER SET utf8mb4;\nUSE shop;\n\nCREATE TABLE categories (\n    id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,\n    name VARCHAR(100) NOT NULL UNIQUE\n);\nCREATE TABLE products (\n    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,\n    category_id INT UNSIGNED NOT NULL,\n    name        VARCHAR(200) NOT NULL,\n    price       DECIMAL(10,2) NOT NULL,\n    stock       INT NOT NULL DEFAULT 0,\n    is_active   BOOLEAN NOT NULL DEFAULT TRUE,\n    CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories (id),\n    CONSTRAINT chk_products_price CHECK (price >= 0),\n    CONSTRAINT chk_products_stock CHECK (stock >= 0)\n);\nCREATE TABLE customers (\n    id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,\n    email      VARCHAR(255) NOT NULL UNIQUE,\n    name       VARCHAR(100) NOT NULL,\n    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP\n);\nCREATE TABLE cart_items (\n    customer_id INT UNSIGNED NOT NULL,\n    product_id  INT UNSIGNED NOT NULL,\n    qty         INT NOT NULL,\n    PRIMARY KEY (customer_id, product_id),\n    CONSTRAINT fk_cart_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,\n    CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,\n    CONSTRAINT chk_cart_qty CHECK (qty > 0)\n);\nCREATE TABLE orders (\n    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,\n    customer_id INT UNSIGNED NOT NULL,\n    status      ENUM('new', 'paid', 'sent', 'cancelled') NOT NULL DEFAULT 'new',\n    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers (id)\n);\nCREATE TABLE order_items (\n    order_id   INT UNSIGNED NOT NULL,\n    product_id INT UNSIGNED NOT NULL,\n    qty        INT NOT NULL,\n    price      DECIMAL(10,2) NOT NULL,\n    PRIMARY KEY (order_id, product_id),\n    CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,\n    CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products (id),\n    CONSTRAINT chk_items_qty CHECK (qty > 0)\n);\n```\n### Почему так\n- **Деньги — `DECIMAL`**, не `FLOAT`: копейки не теряются из-за округления.\n- **`stock` без `UNSIGNED`, но с `CHECK`**: если запретить минус типом `UNSIGNED`, вычитание вида `stock - 5` может закончиться невнятной ошибкой «значение вне диапазона» даже в обычном `SELECT`. Имя ограничения `chk_products_stock` говорит понятнее.\n- **`is_active` вместо удаления**: товар, который уже покупали, удалить нельзя — его держит внешний ключ. Снятый с продажи товар просто скрывают.\n- **Нет каскада у `orders`**: удаление покупателя с заказами запрещено, история продаж важна. У корзины каскад есть, её не жалко.\n- **Итог заказа не храним**: его всегда можно посчитать. Когда отчёты станут медленными, добавим столбец осознанно.\n\nТаблицы создают в порядке зависимостей: сначала те, на которые ссылаются.\n\n## Наполнение\nДля разработки нужны тестовые данные. Держите их в отдельном файле `seed.sql`, чтобы за секунды поднять базу заново.\n```sql\nINSERT INTO categories (id, name) VALUES (1, 'Напитки'), (2, 'Сладости');\nINSERT INTO products (id, category_id, name, price, stock) VALUES\n    (1, 1, 'Чай', 25.00, 40), (2, 1, 'Кофе', 200.00, 5),\n    (3, 2, 'Мёд', 150.00, 10), (4, 2, 'Халва', 40.00, 0);\nINSERT INTO customers (id, email, name) VALUES\n    (1, 'alim@example.com', 'Алим'), (2, 'zarina@example.com', 'Зарина'),\n    (3, 'timur@example.com', 'Тимур');\nINSERT INTO orders (id, customer_id, status, created_at) VALUES\n    (1, 1, 'paid', '2026-01-10 12:00:00'), (2, 2, 'paid', '2026-02-03 09:30:00'),\n    (3, 1, 'sent', '2026-02-20 18:00:00'), (4, 2, 'cancelled', '2026-02-21 10:00:00');\nINSERT INTO order_items (order_id, product_id, qty, price) VALUES\n    (1, 1, 2, 20.00), (1, 3, 1, 150.00), (2, 2, 1, 200.00),\n    (3, 1, 4, 25.00), (4, 3, 5, 150.00);\n```\nПервый чай продан по 20, хотя сейчас стоит 25: цена в заказе живёт отдельно. Для проверки скорости понадобится много строк, их можно сгенерировать рекурсивным `WITH`, как в уроке про индексы. **Настоящие** данные покупателей в тестовую базу не копируют.\n\n## Отчёты\nВо всех отчётах есть общее условие: отменённые заказы не считаются. Чтобы никто его не забыл, спрячем расчёт в представление:\n```sql\nCREATE VIEW order_totals AS\nSELECT o.id, o.customer_id, o.status, o.created_at, SUM(i.qty * i.price) AS total\nFROM orders AS o\nJOIN order_items AS i ON i.order_id = o.id\nWHERE o.status <> 'cancelled'\nGROUP BY o.id, o.customer_id, o.status, o.created_at;\n```\n### Выручка по месяцам\n```sql\nSELECT DATE_FORMAT(created_at, '%Y-%m') AS month,\n       COUNT(*) AS orders_count, SUM(total) AS revenue\nFROM order_totals\nGROUP BY month\nORDER BY month;\n-- 2026-01 | 1 | 190.00\n-- 2026-02 | 2 | 300.00\n```\n### Самый продаваемый товар в каждой категории\n```sql\nWITH sold AS (\n    SELECT p.category_id, p.name, SUM(i.qty) AS qty,\n           RANK() OVER (PARTITION BY p.category_id ORDER BY SUM(i.qty) DESC) AS place\n    FROM order_items AS i\n    JOIN orders AS o ON o.id = i.order_id AND o.status <> 'cancelled'\n    JOIN products AS p ON p.id = i.product_id\n    GROUP BY p.id, p.category_id, p.name\n)\nSELECT c.name AS category, sold.name AS product, sold.qty\nFROM sold\nJOIN categories AS c ON c.id = sold.category_id\nWHERE place = 1\nORDER BY c.name;\n-- Напитки  | Чай | 6\n-- Сладости | Мёд | 1\n```\n`RANK` считается после группировки, поэтому внутри `OVER` можно писать `SUM`. При равенстве `RANK` вернёт оба товара, а `ROW_NUMBER` выбрал бы один случайный.\n### Покупатели и их траты\n```sql\nSELECT c.name, COUNT(t.id) AS orders_count, COALESCE(SUM(t.total), 0) AS spent\nFROM customers AS c\nLEFT JOIN order_totals AS t ON t.customer_id = c.id\nGROUP BY c.id, c.name\nORDER BY spent DESC, c.name;\n-- Алим   | 2 | 290.00\n-- Зарина | 1 | 200.00\n-- Тимур  | 0 | 0.00\n```\nТипичная ошибка в таких отчётах — соединить покупателя сразу с двумя таблицами «многих», например с заказами и корзиной. Строки перемножатся, и суммы вырастут в несколько раз. Сначала сворачивайте каждую таблицу до одной строки на покупателя, как делает `order_totals`.\n\n## Индексы\nInnoDB уже создал индексы для первичных, уникальных и внешних ключей. Смотрим на частые запросы и добавляем недостающие:\n```sql\n-- заказы покупателя от новых к старым\nCREATE INDEX idx_orders_customer_date ON orders (customer_id, created_at);\n-- очередь новых заказов по порядку\nCREATE INDEX idx_orders_status_date ON orders (status, created_at);\n\nEXPLAIN SELECT id, created_at FROM orders\nWHERE customer_id = 1\nORDER BY created_at DESC LIMIT 10;\n-- key: idx_orders_customer_date    Extra: Backward index scan; Using index\n```\nИндекс по `(customer_id, created_at)` подходит и внешнему ключу, поэтому отдельный индекс по одному `customer_id`, который MySQL создал сам, он уберёт как лишний. Для списка товаров категории хватает индекса внешнего ключа. Не добавляйте индексы «на всякий случай»: каждый замедляет запись.\n\n## Транзакция заказа\nСамое ответственное место магазина. Оформление заказа — пять шагов, и все должны выполниться вместе: заблокировать товары, проверить остатки, создать заказ со строками, списать остатки, очистить корзину. Оформим это процедурой:\n```sql\nDELIMITER //\nCREATE PROCEDURE place_order(IN p_customer INT UNSIGNED, OUT p_order INT UNSIGNED)\nBEGIN\n    DECLARE v_items INT;\n    DECLARE v_short INT;\n    DECLARE EXIT HANDLER FOR SQLEXCEPTION\n    BEGIN\n        ROLLBACK;\n        RESIGNAL;\n    END;\n\n    START TRANSACTION;\n\n    SELECT COUNT(*), COALESCE(SUM(locked.stock < locked.qty), 0) INTO v_items, v_short\n    FROM (\n        SELECT p.stock, c.qty\n        FROM cart_items AS c\n        JOIN products AS p ON p.id = c.product_id\n        WHERE c.customer_id = p_customer\n        ORDER BY p.id\n        FOR UPDATE\n    ) AS locked;\n\n    IF v_items = 0 THEN\n        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Корзина пуста';\n    ELSEIF v_short > 0 THEN\n        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Не хватает товара';\n    END IF;\n\n    INSERT INTO orders (customer_id) VALUES (p_customer);\n    SET p_order = LAST_INSERT_ID();\n\n    INSERT INTO order_items (order_id, product_id, qty, price)\n    SELECT p_order, c.product_id, c.qty, p.price\n    FROM cart_items AS c\n    JOIN products AS p ON p.id = c.product_id\n    WHERE c.customer_id = p_customer;\n\n    UPDATE products AS p\n    JOIN cart_items AS c ON c.product_id = p.id AND c.customer_id = p_customer\n    SET p.stock = p.stock - c.qty;\n\n    DELETE FROM cart_items WHERE customer_id = p_customer;\n    COMMIT;\nEND//\nDELIMITER ;\n```\nЧто здесь нового:\n- `DECLARE EXIT HANDLER FOR SQLEXCEPTION` — **обработчик ошибок**. При любой ошибке выполнится его блок: отмена транзакции, а затем `RESIGNAL` передаст ту же ошибку дальше, программе;\n- `LAST_INSERT_ID()` — номер, который `AUTO_INCREMENT` только что выдал в этом сеансе;\n- `UPDATE ... JOIN` изменяет строки одной таблицы по данным другой;\n- `SUM(условие)` считает истинные строки, ведь в MySQL истина равна 1.\n\n`FOR UPDATE` блокирует товары, и два покупателя не продадут себе последнюю пачку. Проверим:\n```sql\nINSERT INTO cart_items VALUES (3, 1, 3), (3, 2, 5);\nCALL place_order(3, @order_id);\nSELECT @order_id;                                          -- 5\nSELECT id, stock FROM products WHERE id IN (1, 2) ORDER BY id;\n-- 1 | 37\n-- 2 | 0\n\nINSERT INTO cart_items VALUES (1, 1, 1), (1, 2, 1);        -- кофе уже кончился\nCALL place_order(1, @order_id);\n-- ERROR 1644 (45000): Не хватает товара\nSELECT stock FROM products WHERE id = 1;                   -- 37, чай не списан\n```\nТа же логика может жить и в приложении на Python: те же команды между `START TRANSACTION` и `COMMIT`. Главное, чтобы она была в **одном** месте. Оплату картой внутрь транзакции не помещают: ответа банка можно ждать минуту, и всё это время товары будут заблокированы. Сначала создают заказ «новый», затем принимают оплату и меняют состояние.\n\n## Чек-лист перед запуском\n**Схема.** У всех таблиц InnoDB, `utf8mb4` и первичный ключ. Деньги в `DECIMAL`. Правила записаны ограничениями. Изменения схемы лежат в Git пронумерованными файлами — **миграциями** — и выполняются по порядку.\n\n**Запросы.** Значения передаются параметрами. Частые запросы проверены через `EXPLAIN` на большом объёме. Списки выводятся по страницам.\n\n**Права.** Приложение работает не под `root`. Для миграций и отчётов есть отдельные пользователи. Порт 3306 закрыт снаружи, соединение шифруется.\n\n**Надёжность.** Копия делается каждую ночь, восстановление проверено. Двоичный журнал сохраняется отдельно от сервера. Программа повторяет транзакцию при ошибках 1213 и 1205.\n\n**Наблюдение.** Включён журнал медленных запросов. Есть предупреждения о месте на диске, числе подключений и неудачной копии.\n\nБыструю проверку таблиц можно сделать запросом:\n```sql\nSELECT TABLE_NAME, ENGINE, TABLE_COLLATION\nFROM information_schema.TABLES\nWHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'\nORDER BY TABLE_NAME;\n-- cart_items | InnoDB | utf8mb4_0900_ai_ci\n-- ... и так для каждой таблицы\n```\n\n## Что развивать дальше\nПопробуйте добавить к магазину скидочные купоны, отзывы (один отзыв покупателя на товар), историю изменения состояний заказа, возврат части товаров. Каждое дополнение проходит тот же путь: требования, сущности, ограничения, запросы, индексы. А потом подключите базу к своему сайту на Python.\n\n## Итоги\n- Сначала требования и частые запросы, потом таблицы.\n- Ограничения защищают данные даже от ошибок самой программы.\n- Общий расчёт прячут в представление, чтобы отчёты не расходились.\n- Индексы создают под реальные запросы и проверяют через `EXPLAIN`.\n- Заказ — одна транзакция: блокировка, проверка, запись, списание.\n- Проект готов, когда проверено восстановление, а не когда написан код.",
  "tasks": [
   {
    "q": "Первый отчёт для сайта: сколько товаров можно купить в каждой категории.\n\nТаблицы:\ncategories — категории. Столбцы: id (целое число, ключ), name (строка).\nproducts — товары. Столбцы: id (целое число, ключ), category_id (целое число), name (строка), price (целое число), stock (целое число, остаток).\n\nВыходные данные:\nДва столбца: название категории и число товаров с остатком больше нуля. Категории без таких товаров тоже нужны, для них выведите 0. Сортировка по названию категории.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT c.name, COUNT(p.id) AS available\nFROM categories AS c\nLEFT JOIN products AS p ON p.category_id = c.id AND p.stock > 0\nGROUP BY c.id, c.name\nORDER BY c.name;",
    "method": "Условие на остаток стоит в ON, а не в WHERE. В WHERE оно отбросило бы строки с NULL, и пустые категории пропали бы из отчёта. Считаем p.id: для пустой категории это NULL, и COUNT даёт 0.",
    "tests": [
     {
      "setup": "CREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE products (id INT PRIMARY KEY, category_id INT, name VARCHAR(50), price INT, stock INT);\nINSERT INTO categories VALUES (1, 'Напитки'), (2, 'Сладости');\nINSERT INTO products VALUES (1, 1, 'Чай', 25, 40), (2, 1, 'Кофе', 200, 5), (3, 2, 'Халва', 40, 0);",
      "expected": "Напитки|2\nСладости|0"
     },
     {
      "setup": "CREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE products (id INT PRIMARY KEY, category_id INT, name VARCHAR(50), price INT, stock INT);\nINSERT INTO categories VALUES (1, 'Сладости'), (2, 'Бакалея'), (3, 'Напитки');\nINSERT INTO products VALUES (1, 1, 'Мёд', 150, 3), (2, 2, 'Рис', 18, 100), (3, 2, 'Соль', 5, 0), (4, 2, 'Мука', 9, 7);",
      "expected": "Бакалея|2\nНапитки|0\nСладости|1"
     },
     {
      "setup": "CREATE TABLE categories (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE products (id INT PRIMARY KEY, category_id INT, name VARCHAR(50), price INT, stock INT);\nINSERT INTO categories VALUES (4, 'Овощи');",
      "expected": "Овощи|0"
     }
    ]
   },
   {
    "q": "Посчитайте сумму каждого заказа. Отменённые заказы в отчёт не входят.\n\nТаблицы:\norders — заказы. Столбцы: id (целое число, ключ), customer_id (целое число), status (строка: new, paid, sent или cancelled).\norder_items — строки заказов. Столбцы: order_id, product_id, qty (количество), price (цена в момент покупки); все — целые числа.\n\nВыходные данные:\nДва столбца: номер заказа и его сумма. Сортировка по сумме по убыванию, при равенстве — по номеру. У каждого заказа есть хотя бы одна строка; хотя бы один неотменённый заказ есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT o.id, SUM(i.qty * i.price) AS total\nFROM orders AS o\nJOIN order_items AS i ON i.order_id = o.id\nWHERE o.status <> 'cancelled'\nGROUP BY o.id\nORDER BY total DESC, o.id;",
    "method": "Цену берём из order_items: в products она могла измениться после покупки. Сначала умножаем в каждой строке, потом складываем по заказу. Здесь WHERE подходит, потому что отменённые заказы не нужны совсем.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, status VARCHAR(20));\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT, price INT);\nINSERT INTO orders VALUES (1, 1, 'paid'), (2, 2, 'new'), (3, 1, 'cancelled');\nINSERT INTO order_items VALUES (1, 1, 2, 20), (1, 3, 1, 150), (2, 2, 1, 200), (3, 1, 9, 100);",
      "expected": "2|200\n1|190"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, status VARCHAR(20));\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT, price INT);\nINSERT INTO orders VALUES (7, 1, 'sent'), (5, 1, 'new');\nINSERT INTO order_items VALUES (7, 1, 2, 50), (5, 2, 1, 60), (5, 3, 4, 10);",
      "expected": "5|100\n7|100"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, status VARCHAR(20));\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT, price INT);\nINSERT INTO orders VALUES (1, 4, 'cancelled'), (2, 4, 'paid');\nINSERT INTO order_items VALUES (1, 1, 1, 10), (2, 1, 3, 12);",
      "expected": "2|36"
     }
    ]
   },
   {
    "q": "Добавьте в схему магазина отзывы. Один покупатель может оставить на один товар только один отзыв.\n\nЧто нужно написать:\nОдну команду CREATE TABLE reviews для MySQL. Столбцы: customer_id и product_id типа INT UNSIGNED NOT NULL; rating типа TINYINT NOT NULL. Составной первичный ключ из customer_id и product_id. Два внешних ключа: на customers (id) и на products (id), правила ON DELETE — на ваш выбор. Проверка CHECK, что rating от 1 до 5.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE TABLE reviews (\n    customer_id INT UNSIGNED NOT NULL,\n    product_id  INT UNSIGNED NOT NULL,\n    rating      TINYINT NOT NULL,\n    PRIMARY KEY (customer_id, product_id),\n    FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,\n    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,\n    CHECK (rating BETWEEN 1 AND 5)\n);",
    "method": "Правило «один отзыв на товар» выражает составной ключ: пара покупатель и товар не может повториться. Типы столбцов совпадают с типами ключей, на которые они ссылаются. Допустимую оценку проверяет база, поэтому ошибка в программе не испортит средний балл.",
    "tests": [
     {
      "check": "(c => /create table (if not exists )?reviews ?\\(/i.test(c) && /[(,] ?customer_id int unsigned not null/i.test(c) && /[(,] ?product_id int unsigned not null/i.test(c) && /[(,] ?rating tinyint( unsigned)? not null/i.test(c))(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Столбцы нужных типов"
     },
     {
      "check": "(c => /primary key ?\\( ?(customer_id ?, ?product_id|product_id ?, ?customer_id) ?\\)/i.test(c) && /foreign key ?\\w* ?\\( ?customer_id ?\\) references customers ?\\( ?id ?\\)/i.test(c) && /foreign key ?\\w* ?\\( ?product_id ?\\) references products ?\\( ?id ?\\)/i.test(c))(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Составной ключ и внешние ключи"
     },
     {
      "check": "/check ?\\( ?(rating between 1 and 5|\\(?rating ?>= ?1\\)? and \\(?rating ?<= ?5\\)?|\\(?rating ?<= ?5\\)? and \\(?rating ?>= ?1\\)?|rating ?> ?0 and rating ?< ?6|rating in ?\\( ?1 ?, ?2 ?, ?3 ?, ?4 ?, ?5 ?\\)) ?\\)/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Оценка от 1 до 5"
     }
    ]
   },
   {
    "q": "Разделите покупателей на группы по сумме покупок: от 1000 — «золото», от 300 до 999 — «серебро», меньше 300 — «обычный», а у кого нет ни одного заказа — «новичок».\n\nТаблицы:\ncustomers — покупатели. Столбцы: id (целое число, ключ), name (строка).\norders — заказы. Столбцы: id (целое число, ключ), customer_id (целое число), total (целое число больше нуля, сумма заказа).\n\nВыходные данные:\nДва столбца: имя покупателя и группа. Сортировка по id покупателя.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT c.name,\n       CASE\n           WHEN SUM(o.total) IS NULL THEN 'новичок'\n           WHEN SUM(o.total) >= 1000 THEN 'золото'\n           WHEN SUM(o.total) >= 300 THEN 'серебро'\n           ELSE 'обычный'\n       END AS segment\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.id\nGROUP BY c.id, c.name\nORDER BY c.id;",
    "method": "У покупателя без заказов LEFT JOIN даёт одну строку с NULL, и SUM от неё равен NULL. Этот случай проверяем первым. Дальше условия идут от большего к меньшему: CASE берёт первое подходящее.",
    "tests": [
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, total INT);\nINSERT INTO customers VALUES (1, 'Алим'), (2, 'Зарина'), (3, 'Тимур'), (4, 'Анна');\nINSERT INTO orders VALUES (1, 1, 600), (2, 1, 400), (3, 2, 299), (4, 4, 300);",
      "expected": "Алим|золото\nЗарина|обычный\nТимур|новичок\nАнна|серебро"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, total INT);\nINSERT INTO customers VALUES (8, 'Мадина'), (5, 'Фарход');\nINSERT INTO orders VALUES (1, 8, 999), (2, 5, 5000);",
      "expected": "Фарход|золото\nМадина|серебро"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, total INT);\nINSERT INTO customers VALUES (1, 'Зоя');",
      "expected": "Зоя|новичок"
     }
    ]
   },
   {
    "q": "Подготовьте базу к запуску: добавьте индекс и ограничьте права приложения.\n\nЧто нужно написать:\nДве команды для MySQL по порядку. Первая создаёт индекс idx_orders_customer_date на таблице orders для запроса WHERE customer_id = 5 ORDER BY created_at DESC. Вторая даёт пользователю 'shop_app'@'10.0.0.%' права читать, добавлять, изменять и удалять строки во всех таблицах базы shop и ничего больше.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE INDEX idx_orders_customer_date ON orders (customer_id, created_at);\nGRANT SELECT, INSERT, UPDATE, DELETE ON shop.* TO 'shop_app'@'10.0.0.%';",
    "method": "Сначала столбец с равенством, потом столбец сортировки. Обычный индекс по возрастанию сервер читает и с конца, поэтому DESC указывать не обязательно. Права на изменение схемы приложению не нужны: миграции выполняет другой пользователь.",
    "tests": [
     {
      "check": "/^(create index idx_orders_customer_date on orders ?\\(|alter table orders add (index|key) idx_orders_customer_date ?\\() ?customer_id( asc)? ?, ?created_at( asc| desc)? ?\\) ?;/i.test(code.replace(/['\"`]/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Индекс с верным порядком столбцов"
     },
     {
      "check": "(m => !!m && m[1].toLowerCase().split(\",\").map(x => x.trim()).sort().join() === \"delete,insert,select,update\")(code.replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").match(/; ?grant (.+?) on /i))",
      "label": "Ровно четыре права"
     },
     {
      "check": "/ on (table )?shop ?\\. ?\\* to shop_app ?@ ?10\\.0\\.0\\.% ?;?$/i.test(code.replace(/['\"`]/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Уровень и получатель"
     }
    ]
   },
   {
    "q": "Найдите самый продаваемый товар в каждой категории. Если несколько товаров проданы в одинаковом наибольшем количестве, выведите их все.\n\nТаблицы:\nproducts — товары. Столбцы: id (целое число, ключ), category (строка, категория), name (строка, название).\norder_items — строки заказов. Столбцы: order_id, product_id, qty (все — целые числа).\n\nВыходные данные:\nТри столбца: категория, название товара, продано штук. Сортировка по категории, затем по названию. Категории, где ничего не продали, не выводите.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH sold AS (\n    SELECT p.category, p.name, SUM(i.qty) AS qty,\n           RANK() OVER (PARTITION BY p.category ORDER BY SUM(i.qty) DESC) AS place\n    FROM products AS p\n    JOIN order_items AS i ON i.product_id = p.id\n    GROUP BY p.id, p.category, p.name\n)\nSELECT category, name, qty\nFROM sold\nWHERE place = 1\nORDER BY category, name;",
    "method": "Сначала группировка считает продажи каждого товара, затем окно расставляет места внутри категории. RANK даёт равным товарам одно место, поэтому выводятся оба. Условие place = 1 нельзя поставить в тот же запрос: окно считается позже WHERE.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, category VARCHAR(50), name VARCHAR(50));\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Напитки', 'Чай'), (2, 'Напитки', 'Кофе'), (3, 'Сладости', 'Мёд');\nINSERT INTO order_items VALUES (1, 1, 2), (1, 2, 5), (2, 1, 4), (2, 3, 1);",
      "expected": "Напитки|Чай|6\nСладости|Мёд|1"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, category VARCHAR(50), name VARCHAR(50));\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Бакалея', 'Рис'), (2, 'Бакалея', 'Мука'), (3, 'Овощи', 'Лук');\nINSERT INTO order_items VALUES (1, 1, 3), (2, 2, 1), (3, 2, 2);",
      "expected": "Бакалея|Мука|3\nБакалея|Рис|3"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, category VARCHAR(50), name VARCHAR(50));\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT);\nINSERT INTO products VALUES (5, 'Овощи', 'Перец'), (6, 'Овощи', 'Морковь');\nINSERT INTO order_items VALUES (9, 6, 10), (9, 5, 9);",
      "expected": "Овощи|Морковь|10"
     }
    ]
   },
   {
    "q": "Сделайте отчёт о выручке по месяцам с накопительным итогом.\n\nТаблицы:\norders — заказы. Столбцы: id (целое число, ключ), created_at (дата и время в виде ГГГГ-ММ-ДД ЧЧ:ММ:СС), status (строка), total (целое число, сумма).\n\nВыходные данные:\nТри столбца: месяц в виде ГГГГ-ММ, выручка за месяц, выручка с начала данных до этого месяца включительно. Заказы со статусом cancelled не учитывайте. Сортировка по месяцу. Функции DATE_FORMAT в тренажёре нет, месяц получите так: SUBSTR(created_at, 1, 7). Хотя бы один неотменённый заказ есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH monthly AS (\n    SELECT SUBSTR(created_at, 1, 7) AS month, SUM(total) AS revenue\n    FROM orders\n    WHERE status <> 'cancelled'\n    GROUP BY SUBSTR(created_at, 1, 7)\n)\nSELECT month, revenue, SUM(revenue) OVER (ORDER BY month) AS running_total\nFROM monthly\nORDER BY month;",
    "method": "Первый шаг сворачивает заказы в месяцы, второй складывает их нарастающим итогом: SUM с ORDER BY внутри OVER берёт все строки от начала до текущей. Разделение на два шага через WITH делает запрос читаемым.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, created_at DATETIME, status VARCHAR(20), total INT);\nINSERT INTO orders VALUES (1, '2026-01-10 12:00:00', 'paid', 190), (2, '2026-02-03 09:30:00', 'paid', 200), (3, '2026-02-20 18:00:00', 'sent', 100), (4, '2026-02-21 10:00:00', 'cancelled', 750);",
      "expected": "2026-01|190|190\n2026-02|300|490"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, created_at DATETIME, status VARCHAR(20), total INT);\nINSERT INTO orders VALUES (1, '2026-03-01 00:00:00', 'new', 10), (2, '2025-12-31 23:59:59', 'paid', 5), (3, '2026-01-15 10:00:00', 'cancelled', 99);",
      "expected": "2025-12|5|5\n2026-03|10|15"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, created_at DATETIME, status VARCHAR(20), total INT);\nINSERT INTO orders VALUES (1, '2026-07-07 07:07:07', 'paid', 70);",
      "expected": "2026-07|70|70"
     }
    ]
   },
   {
    "q": "Напишите на Python программу оформления заказов с транзакцией. Используйте sqlite3 и базу в памяти. Каждый заказ — это несколько товаров; если хотя бы одного не хватает или товара нет, отменяется весь заказ.\n\nВходные данные:\nВ первой строке склад: пары товар=остаток через пробел. Во второй целое число n (от 1 до 50). Затем n строк — заказы: пары товар=количество через пробел. Количество — целое число от 1 до 1000, товары в одном заказе не повторяются.\n\nВыходные данные:\nДля каждого заказа строка «заказ N: принят» или «заказ N: отказ», где N — номер по порядку с 1. В последней строке остатки: пары товар=остаток через пробел, отсортированные по названию товара.",
    "lang": "python",
    "starter": "",
    "solution": "import sqlite3\n\nconn = sqlite3.connect(\":memory:\")\nconn.execute(\"CREATE TABLE products (name TEXT PRIMARY KEY, stock INTEGER)\")\nfor pair in input().split():\n    name, stock = pair.split(\"=\")\n    conn.execute(\"INSERT INTO products VALUES (?, ?)\", (name, int(stock)))\nconn.commit()\n\nfor number in range(1, int(input()) + 1):\n    ok = True\n    for pair in input().split():\n        name, qty = pair.split(\"=\")\n        cur = conn.execute(\n            \"UPDATE products SET stock = stock - ? WHERE name = ? AND stock >= ?\",\n            (int(qty), name, int(qty)),\n        )\n        if cur.rowcount == 0:\n            ok = False\n            break\n    if ok:\n        conn.commit()\n        print(f\"заказ {number}: принят\")\n    else:\n        conn.rollback()\n        print(f\"заказ {number}: отказ\")\nrows = conn.execute(\"SELECT name, stock FROM products ORDER BY name\").fetchall()\nprint(*[f\"{name}={stock}\" for name, stock in rows])",
    "method": "Команда UPDATE с условием stock >= ? сама проверяет остаток. Если rowcount равен 0, товара нет или его мало. Тогда rollback возвращает и те товары этого заказа, что уже успели списать. Склад подтверждаем commit до первого заказа, иначе отмена стёрла бы и его.",
    "tests": [
     {
      "input": "чай=10 кофе=2\n3\nчай=3 кофе=1\nчай=5 кофе=2\nчай=7",
      "expected": "заказ 1: принят\nзаказ 2: отказ\nзаказ 3: принят\nкофе=1 чай=0"
     },
     {
      "input": "мёд=5\n2\nмёд=1 рис=1\nмёд=5",
      "expected": "заказ 1: отказ\nзаказ 2: принят\nмёд=0"
     },
     {
      "input": "b=1 a=1\n1\na=2",
      "expected": "заказ 1: отказ\na=1 b=1"
     }
    ]
   },
   {
    "q": "Найдите покупателей, которые вернулись за второй покупкой. Для каждого выведите, сколько дней прошло между первым и вторым заказом.\n\nТаблицы:\norders — заказы. Столбцы: id (целое число, ключ), customer (строка, имя), day_number (целое число, номер дня от открытия магазина). У одного покупателя номера дней разные.\n\nВыходные данные:\nДва столбца: имя и число дней между первым и вторым заказом. Только покупатели, у которых заказов не меньше двух. Сортировка по числу дней, при равенстве — по имени. Хотя бы один такой покупатель есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH ranked AS (\n    SELECT customer, day_number,\n           LAG(day_number) OVER (PARTITION BY customer ORDER BY day_number) AS prev_day,\n           ROW_NUMBER() OVER (PARTITION BY customer ORDER BY day_number) AS n\n    FROM orders\n)\nSELECT customer, day_number - prev_day AS days\nFROM ranked\nWHERE n = 2\nORDER BY days, customer;",
    "method": "ROW_NUMBER нумерует заказы покупателя, LAG подносит к строке день предыдущего заказа. Оставляем только второй заказ: у него предыдущий — первый. У кого заказ один, строки с номером 2 нет, и он не попадает в отчёт.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer VARCHAR(50), day_number INT);\nINSERT INTO orders VALUES (1, 'Алим', 3), (2, 'Зарина', 4), (3, 'Алим', 10), (4, 'Алим', 11), (5, 'Тимур', 12), (6, 'Зарина', 6);",
      "expected": "Зарина|2\nАлим|7"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer VARCHAR(50), day_number INT);\nINSERT INTO orders VALUES (1, 'Мадина', 50), (2, 'Мадина', 20), (3, 'Анна', 1), (4, 'Анна', 31);",
      "expected": "Анна|30\nМадина|30"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer VARCHAR(50), day_number INT);\nINSERT INTO orders VALUES (1, 'Фарход', 1), (2, 'Фарход', 2), (3, 'Фарход', 100), (4, 'Зоя', 5);",
      "expected": "Фарход|1"
     }
    ]
   },
   {
    "q": "Оформите заказ из корзины одной транзакцией. Заказ с номером 100 создаётся, только если корзина не пуста и каждого товара хватает на складе. Если условия выполнены: добавьте строку в orders, перенесите корзину в order_items с текущими ценами, спишите остатки и очистите корзину. Если нет — ни одна таблица не должна измениться. Подтвердите транзакцию.\n\nТаблицы:\nproducts — товары. Столбцы: id (целое число, ключ), price (целое число), stock (целое число, остаток).\ncart — корзина одного покупателя. Столбцы: product_id (целое число, ключ), qty (целое число). Все товары корзины есть в products.\norders — заказы. Столбец: id (целое число, ключ). Вначале заказа 100 нет.\norder_items — строки заказов. Столбцы: order_id, product_id, qty, price (все — целые числа).\n\nВыходные данные:\nПоследним запросом выведите одну строку из трёх чисел: сумма заказа 100 (0, если его нет), сумма остатков всех товаров, число строк в корзине.",
    "lang": "sql",
    "starter": "",
    "solution": "BEGIN;\nINSERT INTO orders (id)\nSELECT 100\nWHERE EXISTS (SELECT 1 FROM cart)\n  AND NOT EXISTS (\n      SELECT 1 FROM cart AS c\n      JOIN products AS p ON p.id = c.product_id\n      WHERE p.stock < c.qty\n  );\nINSERT INTO order_items (order_id, product_id, qty, price)\nSELECT o.id, c.product_id, c.qty, p.price\nFROM cart AS c\nJOIN products AS p ON p.id = c.product_id\nJOIN orders AS o ON o.id = 100;\nUPDATE products\nSET stock = stock - (SELECT i.qty FROM order_items AS i\n                     WHERE i.order_id = 100 AND i.product_id = products.id)\nWHERE id IN (SELECT product_id FROM order_items WHERE order_id = 100);\nDELETE FROM cart WHERE EXISTS (SELECT 1 FROM orders WHERE id = 100);\nCOMMIT;\nSELECT (SELECT COALESCE(SUM(qty * price), 0) FROM order_items WHERE order_id = 100) AS total,\n       (SELECT SUM(stock) FROM products) AS stock_left,\n       (SELECT COUNT(*) FROM cart) AS cart_rows;",
    "method": "Всё решает первая вставка: она создаёт заказ, только если нет ни одного товара с нехваткой. Остальные шаги опираются на заказ 100: нет его — нет и строк для переноса и списания. В MySQL вначале добавили бы SELECT ... FOR UPDATE по товарам, чтобы между проверкой и списанием никто не вмешался.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, price INT, stock INT);\nCREATE TABLE cart (product_id INT PRIMARY KEY, qty INT);\nCREATE TABLE orders (id INT PRIMARY KEY);\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT, price INT);\nINSERT INTO products VALUES (1, 25, 40), (2, 200, 5), (3, 150, 10);\nINSERT INTO cart VALUES (1, 3), (2, 5);",
      "expected": "1075|47|0"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, price INT, stock INT);\nCREATE TABLE cart (product_id INT PRIMARY KEY, qty INT);\nCREATE TABLE orders (id INT PRIMARY KEY);\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT, price INT);\nINSERT INTO products VALUES (1, 25, 40), (2, 200, 5);\nINSERT INTO cart VALUES (1, 1), (2, 6);",
      "expected": "0|45|2"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, price INT, stock INT);\nCREATE TABLE cart (product_id INT PRIMARY KEY, qty INT);\nCREATE TABLE orders (id INT PRIMARY KEY);\nCREATE TABLE order_items (order_id INT, product_id INT, qty INT, price INT);\nINSERT INTO products VALUES (7, 10, 8);\nINSERT INTO orders VALUES (99);\nINSERT INTO order_items VALUES (99, 7, 1, 9);",
      "expected": "0|8|0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "С чего начинают проектирование базы магазина?",
    "o": [
     "С выбора индексов",
     "С требований: что магазин должен уметь",
     "С настройки репликации",
     "С написания отчётов на SQL"
    ],
    "a": 1,
    "e": "Из требований видны сущности, связи и частые запросы. Таблицы и индексы появляются после."
   },
   {
    "q": "Почему цену хранят в DECIMAL, а не во FLOAT?",
    "o": [
     "DECIMAL занимает всегда меньше места",
     "FLOAT не умеет хранить дробные числа",
     "DECIMAL хранит копейки точно",
     "По FLOAT нельзя построить индекс"
    ],
    "a": 2,
    "e": "FLOAT хранит приближённые значения, и при сложении денег накапливается ошибка."
   },
   {
    "q": "Товар больше не продаётся, но есть в старых заказах. Что делать?",
    "o": [
     "Удалить его вместе с заказами",
     "Отключить внешние ключи и удалить",
     "Переименовать его в «удалено»",
     "Скрыть его с помощью столбца is_active"
    ],
    "a": 3,
    "e": "История продаж сохраняется, а на сайте товар не показывается."
   },
   {
    "q": "Зачем расчёт суммы заказа вынесли в представление order_totals?",
    "o": [
     "Чтобы запросы всегда работали быстрее",
     "Чтобы все отчёты считали одинаково",
     "Чтобы суммы хранились на диске",
     "Чтобы не создавать таблицу order_items"
    ],
    "a": 1,
    "e": "Условие про отменённые заказы написано один раз, и отчёты не расходятся."
   },
   {
    "q": "Почему в процедуре place_order товары читают с FOR UPDATE?",
    "o": [
     "Чтобы прочитать неподтверждённые остатки",
     "Чтобы ускорить запрос с JOIN",
     "Чтобы между проверкой и списанием остаток не изменил другой покупатель",
     "Чтобы процедуру можно было вызвать только один раз"
    ],
    "a": 2,
    "e": "Строки товаров заблокированы до конца транзакции, второй покупатель подождёт."
   },
   {
    "q": "Что делает обработчик EXIT HANDLER с командами ROLLBACK и RESIGNAL?",
    "o": [
     "Скрывает ошибку от программы",
     "Повторяет процедуру с начала",
     "Отменяет транзакцию и передаёт ошибку дальше",
     "Подтверждает всё, что успело выполниться"
    ],
    "a": 2,
    "e": "Без RESIGNAL программа решила бы, что заказ оформлен успешно."
   },
   {
    "q": "Почему оплату картой не ждут внутри транзакции?",
    "o": [
     "MySQL не разрешает дробные суммы в транзакции",
     "Всё это время строки товаров были бы заблокированы",
     "Банк требует отдельную базу данных",
     "Транзакция не может длиться дольше секунды"
    ],
    "a": 1,
    "e": "Транзакции держат короткими: сначала создают заказ, затем принимают оплату и меняют состояние."
   },
   {
    "q": "Какой индекс лучше для «заказы покупателя от новых к старым»?",
    "o": [
     "(created_at, customer_id)",
     "Только (created_at)",
     "(customer_id, created_at)",
     "(status, customer_id)"
    ],
    "a": 2,
    "e": "Сначала столбец с равенством, затем столбец сортировки: отдельная сортировка не понадобится."
   },
   {
    "q": "Отчёт соединил покупателя сразу с заказами и с корзиной, и суммы выросли. Почему?",
    "o": [
     "Не хватает индекса на корзине",
     "SUM нельзя использовать с JOIN",
     "Корзина хранится в другом движке",
     "Строки двух таблиц «многих» перемножились"
    ],
    "a": 3,
    "e": "Каждую таблицу «многих» нужно сначала свернуть до одной строки на покупателя."
   },
   {
    "q": "Какой пункт чек-листа означает, что база готова к аварии?",
    "o": [
     "Скрипт копирования написан",
     "Восстановление из копии проверено на деле",
     "Все запросы работают быстро",
     "Приложение подключается под root"
    ],
    "a": 1,
    "e": "Пока копию не восстановили хотя бы раз, неизвестно, работает ли она."
   }
  ]
 }
]);
