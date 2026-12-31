addLessons("postgresql", [
 {
  "id": "pg-5-3",
  "body": "## От кого защищаем базу\nСамая частая ошибка начинающих — подключать приложение ролью `postgres`. Это суперпользователь: одна SQL-инъекция, и злоумышленник может удалить все таблицы или прочитать файлы сервера. Правильный принцип — **минимальные права**: каждый получает ровно столько, сколько нужно для работы.\n\nЗащита состоит из слоёв, и каждый отвечает на свой вопрос:\n- `pg_hba.conf` — кто и откуда вообще может подключиться;\n- шифрование — не подслушают ли по дороге;\n- роли и `GRANT` — какие таблицы и действия доступны;\n- Row Level Security — какие **строки** таблицы доступны.\n\n## Роли\nВ PostgreSQL пользователи и группы — одно и то же: **роль**. Роль с правом входа (`LOGIN`) похожа на пользователя, без него — на группу. Роли общие для всего сервера, а права на таблицы выдаются в каждой базе отдельно.\n```sql\nCREATE ROLE app_read NOLOGIN;                       -- группа: только чтение\nCREATE ROLE app_write NOLOGIN;                      -- группа: чтение и изменение\nGRANT app_read TO app_write;                        -- app_write получает и права app_read\nCREATE ROLE web LOGIN PASSWORD 'change-me' CONNECTION LIMIT 20;\nGRANT app_write TO web;                             -- веб-приложение входит в группу\n```\nПрава выдают **группам**, а людей и программы включают в группы. Новый аналитик получает доступ одной командой, а при увольнении достаточно отключить его роль.\n\nПолезные свойства роли:\n- `SUPERUSER` — может всё, проверки прав для него не действуют; приложению не давать никогда;\n- `CREATEDB`, `CREATEROLE` — создание баз и ролей;\n- `VALID UNTIL '2026-01-01'` — до какого момента действует пароль;\n- `CREATE USER` — то же, что `CREATE ROLE ... LOGIN`.\n\n```sql\nALTER ROLE web CONNECTION LIMIT 30;\nALTER ROLE web SET statement_timeout = '5s';        -- настройка для всех будущих подключений роли\n```\nСписок ролей показывает `\\du`. Пароль лучше менять командой `\\password web` в `psql`: она отправит уже хешированное значение, и пароль не попадёт в журнал сервера.\n\n> Группа `pg_read_all_data` уже есть в PostgreSQL 14 и новее: её члены читают все таблицы. Подходит для резервных копий и аналитики.\n\n### Владелец\nТот, кто создал объект, — его **владелец**. Он может делать с объектом всё, включая удаление. Поэтому заводят две роли: `migrator` владеет таблицами и меняет схему, а `web` только работает с данными. Даже взломанное приложение не сможет выполнить `DROP TABLE`.\n\n## GRANT\nЧтобы прочитать таблицу, нужна вся цепочка прав: подключение к базе (`CONNECT`), доступ к схеме (`USAGE`) и право на таблицу (`SELECT`).\n```sql\nCREATE TABLE notes (\n    id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    owner TEXT NOT NULL DEFAULT current_user,\n    body  TEXT NOT NULL\n);\n\nSET ROLE web;                   -- временно стать ролью web, чтобы проверить права\nSELECT * FROM notes;            -- ERROR:  permission denied for table notes\nRESET ROLE;                     -- вернуться обратно\n\nGRANT USAGE ON SCHEMA public TO app_read;\nGRANT SELECT ON ALL TABLES IN SCHEMA public TO app_read;\nGRANT INSERT, UPDATE, DELETE ON notes TO app_write;\n\nSET ROLE web;\nINSERT INTO notes (body) VALUES ('Привет') RETURNING id, owner;    -- 1 | web\nTRUNCATE notes;                 -- ERROR:  permission denied for table notes\nRESET ROLE;\n```\nПрочитать `notes` роль `web` смогла по цепочке: `web` входит в `app_write`, а та — в `app_read`.\n\nПрава для разных объектов:\n- таблица — `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, `TRIGGER`;\n- схема — `USAGE` (пользоваться) и `CREATE` (создавать объекты);\n- последовательность — `USAGE`; она нужна для вставки в таблицы с `SERIAL`, а для `IDENTITY` не требуется;\n- функция — `EXECUTE`; по умолчанию его имеют **все**.\n\nПрава бывают и на отдельные столбцы. Отбирает их команда `REVOKE`:\n```sql\nCREATE TABLE staff (id INTEGER PRIMARY KEY, name TEXT NOT NULL, salary INTEGER NOT NULL);\nGRANT SELECT (id, name) ON staff TO app_read;       -- зарплату не видно\nREVOKE DELETE ON notes FROM app_write;\nSET ROLE web;\nSELECT name FROM staff;                             -- работает\nSELECT * FROM staff;                                -- ERROR:  permission denied for table staff\nRESET ROLE;\n```\nПроверить права можно функцией: `SELECT has_table_privilege('web', 'notes', 'DELETE');` вернёт `f`. В `psql` права таблиц показывает `\\dp`: запись `app_read=r/postgres` читается «роль app_read может читать (r), выдал postgres». Буквы: `r` — SELECT, `a` — INSERT, `w` — UPDATE, `d` — DELETE.\n\nЕсть ещё псевдороль `PUBLIC` — «все роли сразу». Всё, что выдано ей, есть у каждого. До версии 15 она могла создавать таблицы в схеме `public`; на базах, перенесённых со старых версий, это право отбирают: `REVOKE CREATE ON SCHEMA public FROM PUBLIC;`.\n\n### Функции от имени владельца\nОбычная функция выполняется с правами **вызвавшего**. С пометкой `SECURITY DEFINER` — с правами **владельца**: так дают одно действие, не открывая таблицу. Для таких функций обязательно фиксируют `SET search_path = ...` и отбирают `EXECUTE` у `PUBLIC`: иначе вызвавший может подменить объекты или воспользоваться чужими правами.\n\n## Права по умолчанию\n`GRANT ... ON ALL TABLES` действует только на таблицы, которые **уже есть**. Следующая миграция создаст таблицу, и приложение получит `permission denied`. Для будущих объектов есть отдельная команда:\n```sql\nALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO app_read;\nALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT INSERT, UPDATE, DELETE ON TABLES TO app_write;\n\nCREATE TABLE tags (id INTEGER PRIMARY KEY, title TEXT NOT NULL);\nSELECT has_table_privilege('web', 'tags', 'INSERT');      -- t\n```\nВажная тонкость: настройка относится к объектам, которые создаст **та роль, что выполнила команду**. Если таблицы создаёт `migrator`, добавьте `FOR ROLE migrator`.\n\nУдалить роль, у которой есть права, просто так нельзя — будет ошибка `role cannot be dropped because some objects depend on it`. Сначала в каждой базе выполняют `REASSIGN OWNED BY роль TO другая;` и `DROP OWNED BY роль;`, потом `DROP ROLE`.\n\n## Row Level Security\n`GRANT` работает для таблицы целиком. А если в одной таблице лежат данные разных компаний и каждая должна видеть только своё? Можно писать `WHERE tenant_id = ...` в каждом запросе, но однажды условие забудут. **Row Level Security** (RLS) добавляет его сама база.\n```sql\nCREATE TABLE invoices (\n    id        INTEGER PRIMARY KEY,\n    tenant_id INTEGER NOT NULL,\n    total     INTEGER NOT NULL\n);\nINSERT INTO invoices VALUES (1, 10, 500), (2, 10, 700), (3, 20, 900);\n\nALTER TABLE invoices ENABLE ROW LEVEL SECURITY;\nCREATE POLICY tenant_isolation ON invoices\n    USING (tenant_id = current_setting('app.tenant_id')::int)\n    WITH CHECK (tenant_id = current_setting('app.tenant_id')::int);\n\nSET ROLE web;\nSET app.tenant_id = '10';\nSELECT id, total FROM invoices ORDER BY id;     -- 1 | 500   и   2 | 700\nUPDATE invoices SET total = 0 WHERE id = 3;     -- UPDATE 0   чужая строка не видна\nINSERT INTO invoices VALUES (4, 20, 100);\n-- ERROR:  new row violates row-level security policy for table \"invoices\"\nRESET ROLE;\n```\nДве части политики отвечают на разные вопросы:\n- `USING` — какие **существующие** строки видны (для чтения, изменения, удаления);\n- `WITH CHECK` — какие строки можно **записать** (для вставки и нового вида изменённой строки). Если её не указать, берётся условие из `USING`.\n\n`app.tenant_id` — наша собственная настройка: приложение устанавливает её после входа пользователя. С пулом соединений используйте `SET LOCAL` внутри транзакции: значение исчезнет при `COMMIT` и не достанется следующему клиенту.\n\nЧто нужно помнить:\n- включили RLS и не создали ни одной политики — не видно **ничего**;\n- политик может быть несколько, обычные объединяются через «или»;\n- политику можно ограничить: `FOR SELECT`, `TO app_read`;\n- на **владельца** таблицы RLS не действует, если не выполнить `ALTER TABLE ... FORCE ROW LEVEL SECURITY`; суперпользователь обходит её всегда. Ещё одна причина не подключать приложение такими ролями;\n- условие выполняется в каждом запросе, поэтому по `tenant_id` нужен индекс.\n\n## `pg_hba.conf`\nЭтот файл решает, кого пускать на сервер. Где он лежит, скажет `SHOW hba_file;`. Каждая строка — правило из пяти частей: тип соединения, база, роль, адрес, способ проверки.\n```text\n# TYPE   DATABASE  USER      ADDRESS         METHOD\nlocal    all       postgres                  peer\nhost     all       all       127.0.0.1/32    scram-sha-256\nhostssl  shop      web       10.0.5.0/24     scram-sha-256\nhost     all       all       0.0.0.0/0       reject\n```\nТипы: `local` — через файл-сокет на той же машине (адреса нет), `host` — по сети, `hostssl` — по сети только с шифрованием. Способы:\n- `scram-sha-256` — вход по паролю, современный способ;\n- `md5` — старый и слабый;\n- `peer` — имя пользователя системы должно совпасть с именем роли;\n- `reject` — отказать;\n- `trust` — пустить **без пароля**. Только для временных тестовых баз!\n\n**Срабатывает первое подходящее правило**, остальные не читаются. Если пароль не подошёл, база не пробует следующую строку. Поэтому узкие правила ставят выше широких.\n\nЗапись `10.0.5.0/24` означает «адреса, у которых совпадают первые 24 бита», то есть от `10.0.5.0` до `10.0.5.255`. `/32` — ровно один адрес, `0.0.0.0/0` — любой. В Python это проверяет стандартный модуль:\n```python\nimport ipaddress\n\nnetwork = ipaddress.ip_network(\"10.0.5.0/24\")\nprint(ipaddress.ip_address(\"10.0.5.77\") in network)    # True\nprint(ipaddress.ip_address(\"10.0.6.1\") in network)     # False\n```\nПосле правки нужен `SELECT pg_reload_conf();`, а представление `pg_hba_file_rules` покажет строки с ошибками. Кроме того, сервер слушает сеть, только если это разрешает `listen_addresses` в `postgresql.conf` (по умолчанию — `localhost`). Порт базы не открывают в интернет: доступ должен быть только из внутренней сети.\n\n## Шифрование соединения\nБез шифрования запросы и ответы идут по сети открытым текстом. Включить TLS на сервере:\n```text\n# postgresql.conf\nssl = on\nssl_cert_file = 'server.crt'\nssl_key_file = 'server.key'\n```\nКлиент выбирает строгость параметром `sslmode`:\n- `disable` — без шифрования;\n- `prefer` — по умолчанию: шифровать, если получится, иначе **молча** работать открыто;\n- `require` — только с шифрованием, но сертификат сервера не проверяется;\n- `verify-ca` — ещё и проверить, что сертификат выдан доверенным центром;\n- `verify-full` — и что имя сервера совпадает с сертификатом.\n\n`require` спасает от прослушивания, но не от подставного сервера. Для рабочей базы выбирают `verify-full`:\n```bash\npsql \"postgresql://web@db.example.com/shop?sslmode=verify-full&sslrootcert=/etc/ssl/db-ca.crt\"\n```\nШифруется ли текущее соединение, покажет запрос:\n```sql\nSELECT ssl, version FROM pg_stat_ssl WHERE pid = pg_backend_pid();\n```\n\n## Проверка готовой базы\n- Приложение работает отдельной ролью без `SUPERUSER` и не владеет таблицами.\n- Пароли лежат в переменных окружения или хранилище секретов, а не в коде.\n- В `pg_hba.conf` нет `trust` и `0.0.0.0/0` с разрешением.\n- По сети — только `hostssl` и `verify-full`.\n- Запросы с параметрами: роли уменьшают ущерб от инъекции, но не заменяют защиту от неё.\n\n## Итоги\n- Роль — это и пользователь, и группа; права выдают группам.\n- Нужны `CONNECT`, `USAGE` на схему и право на таблицу.\n- `ON ALL TABLES` — для существующих, `ALTER DEFAULT PRIVILEGES` — для будущих.\n- RLS ограничивает строки: `USING` — что видно, `WITH CHECK` — что можно записать.\n- В `pg_hba.conf` действует первое подходящее правило.\n- `sslmode=verify-full` проверяет и шифрование, и подлинность сервера.",
  "tasks": [
   {
    "q": "Аналитику нужен доступ только на чтение ко всем существующим таблицам схемы public.\n\nЧто нужно написать:\nТри команды по порядку, каждая с точкой с запятой: создать роль analyst с правом входа и любым паролем; разрешить ей пользоваться схемой public; разрешить чтение всех таблиц схемы public.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE ROLE analyst LOGIN PASSWORD 'change-me';\nGRANT USAGE ON SCHEMA public TO analyst;\nGRANT SELECT ON ALL TABLES IN SCHEMA public TO analyst;",
    "method": "Права идут цепочкой: войти, пользоваться схемой, читать таблицы. Кроме SELECT, ничего не выдаём. Для новых таблиц понадобится ещё ALTER DEFAULT PRIVILEGES.",
    "tests": [
     {
      "check": "has(/^\\s*create\\s+(role\\s+analyst\\s+(with\\s+)?(?=[^;]*\\blogin\\b)|user\\s+analyst\\s+(with\\s+)?)(?=[^;]*\\bpassword\\s+'[^']+')[^;]*;/i)&&!has(/\\b(superuser|createrole|createdb|nologin)\\b/i)",
      "label": "Роль analyst может входить и имеет пароль, без лишних привилегий"
     },
     {
      "check": "has(/;\\s*grant\\s+usage\\s+on\\s+schema\\s+public\\s+to\\s+analyst\\s*;/i)",
      "label": "Доступ к схеме public"
     },
     {
      "check": "has(/;\\s*grant\\s+select\\s+on\\s+all\\s+tables\\s+in\\s+schema\\s+public\\s+to\\s+analyst\\s*;?\\s*$/i)&&!has(/\\b(all\\s+privileges|insert|update|delete|grant\\s+all)\\b/i)",
      "label": "Только чтение всех таблиц"
     }
    ]
   },
   {
    "q": "После каждой миграции приложение получает ошибку «permission denied» на новых таблицах. Таблицы создаёт роль migrator.\n\nЧто нужно написать:\nОдну команду ALTER DEFAULT PRIVILEGES: для объектов, которые создаст роль migrator в схеме public, выдавать роли app_write права SELECT, INSERT, UPDATE и DELETE на таблицы.",
    "lang": "text",
    "starter": "",
    "solution": "ALTER DEFAULT PRIVILEGES FOR ROLE migrator IN SCHEMA public\nGRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_write;",
    "method": "Без FOR ROLE настройка касалась бы только объектов той роли, которая выполнила команду. На уже существующие таблицы она не влияет: для них нужен обычный GRANT.",
    "tests": [
     {
      "check": "has(/^\\s*alter\\s+default\\s+privileges\\s+(for\\s+(role|user)\\s+migrator\\s+in\\s+schema\\s+public|in\\s+schema\\s+public\\s+for\\s+(role|user)\\s+migrator)\\s+grant\\s/i)",
      "label": "Настройка для роли migrator в схеме public"
     },
     {
      "check": "has(/\\sgrant\\s+(?=[^;]*\\bselect\\b)(?=[^;]*\\binsert\\b)(?=[^;]*\\bupdate\\b)(?=[^;]*\\bdelete\\b)(select|insert|update|delete)(\\s*,\\s*(select|insert|update|delete)){3}\\s+on\\s/i)",
      "label": "Перечислены четыре нужных права и нет лишних"
     },
     {
      "check": "has(/\\son\\s+tables\\s+to\\s+(group\\s+)?app_write\\s*;?\\s*$/i)",
      "label": "Права на таблицы получает app_write"
     }
    ]
   },
   {
    "q": "Поддержке нельзя видеть полный телефон клиента. Создайте представление clients_masked, в котором от номера видны первые два и последние два знака, а между ними — три звёздочки. Затем выведите из него все строки.\n\nТаблицы:\nclients — клиенты: id (целое число), name (текст), phone (текст, от 6 до 15 знаков).\n\nВыходные данные:\nПоследний запрос читает представление: столбцы id, name и скрытый телефон, например «+7***45». Порядок: по id.",
    "lang": "sql",
    "starter": "",
    "solution": "CREATE VIEW clients_masked AS\nSELECT id, name,\n       substr(phone, 1, 2) || '***' || substr(phone, length(phone) - 1, 2) AS phone\nFROM clients;\nSELECT id, name, phone FROM clients_masked ORDER BY id;",
    "method": "Последние два знака начинаются с места length - 1. В PostgreSQL поддержке выдали бы GRANT SELECT только на представление, а на саму таблицу — ничего. Представление читает таблицу с правами своего владельца, поэтому оно будет работать.",
    "tests": [
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT, phone TEXT);\nINSERT INTO clients VALUES (1, 'Анна', '+77011234545'), (2, 'Борис', '87770001122');",
      "expected": "1|Анна|+7***45\n2|Борис|87***22"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT, phone TEXT);\nINSERT INTO clients VALUES (9, 'Вера', '123456');",
      "expected": "9|Вера|12***56"
     },
     {
      "setup": "CREATE TABLE clients (id INTEGER PRIMARY KEY, name TEXT, phone TEXT);\nINSERT INTO clients VALUES (4, 'Глеб', '+996555010203'), (3, 'Дина', '2505050');",
      "expected": "3|Дина|25***50\n4|Глеб|+9***03"
     }
    ]
   },
   {
    "q": "Проверьте, есть ли у роли право на таблицу с учётом членства в группах. Роль получает права всех групп, в которые входит, а те — права своих групп, и так далее. Группа PUBLIC включает всех.\n\nВходные данные:\nПервая строка — целое число m (от 0 до 100), затем m строк «группа роль»: роль входит в группу. Далее целое число g (от 0 до 100) и g строк «роль право таблица»: выданные права. Последняя строка — вопрос в том же виде «роль право таблица». Циклов в членстве нет.\n\nВыходные данные:\nЕсли право есть — «да, через X», где X — роль, которой оно выдано напрямую (если таких несколько — первая по алфавиту по обычному сравнению строк Python). Если нет — «permission denied for table ТАБЛИЦА».",
    "lang": "python",
    "starter": "",
    "solution": "m = int(input())\ngroups = {}\nfor _ in range(m):\n    group, role = input().split()\n    groups.setdefault(role, []).append(group)\n\ng = int(input())\ngranted = set()\nfor _ in range(g):\n    granted.add(tuple(input().split()))\n\nrole, right, table = input().split()\n\nknown = {role, \"PUBLIC\"}\nqueue = [role]\nwhile queue:\n    current = queue.pop()\n    for group in groups.get(current, []):\n        if group not in known:\n            known.add(group)\n            queue.append(group)\n\nfound = sorted(r for r in known if (r, right, table) in granted)\nif found:\n    print(\"да, через\", found[0])\nelse:\n    print(\"permission denied for table\", table)",
    "method": "Сначала собираем все роли, чьи права действуют: саму роль, её группы, группы групп и PUBLIC. Потом проверяем, выдано ли право хотя бы одной. В третьем примере право есть у web, но app_read не наследует права своих участников: наследование идёт только от группы к участнику.",
    "tests": [
     {
      "input": "2\napp_read app_write\napp_write web\n2\napp_read SELECT notes\napp_write INSERT notes\nweb SELECT notes",
      "expected": "да, через app_read"
     },
     {
      "input": "1\napp_read web\n1\napp_read SELECT notes\nweb DELETE notes",
      "expected": "permission denied for table notes"
     },
     {
      "input": "1\napp_read web\n1\nweb SELECT staff\napp_read SELECT staff",
      "expected": "permission denied for table staff"
     }
    ]
   },
   {
    "q": "Напишите правило для файла pg_hba.conf, которое пускает приложение только по шифрованному соединению.\n\nЧто нужно написать:\nОдну строку файла: соединения только с шифрованием, база shop, роль web, адреса сети 10.0.5.0/24, вход по паролю современным способом. Комментарии не нужны.",
    "lang": "text",
    "starter": "",
    "solution": "hostssl shop web 10.0.5.0/24 scram-sha-256",
    "method": "Тип hostssl не подходит для открытых соединений, в отличие от host. Поля разделяются любым количеством пробелов. Метод md5 устарел, а trust пустил бы без пароля.",
    "tests": [
     {
      "check": "has(/^\\s*hostssl\\s/)&&lines.length===1",
      "label": "Тип соединения — только с шифрованием"
     },
     {
      "check": "has(/^\\s*\\S+\\s+\"?shop\"?\\s+\"?web\"?\\s/)",
      "label": "База shop и роль web"
     },
     {
      "check": "has(/\\s(10\\.0\\.5\\.0\\/24|10\\.0\\.5\\.0\\s+255\\.255\\.255\\.0)\\s+scram-sha-256\\s*$/)",
      "label": "Сеть 10.0.5.0/24 и метод scram-sha-256"
     }
    ]
   },
   {
    "q": "Найдите правило pg_hba.conf, которое сработает для подключения. Правила проверяются сверху вниз, действует первое подходящее. Правило подходит, если совпали тип, база, роль и адрес. Слово all означает любую базу или роль. Правило host подходит и для шифрованных, и для обычных соединений, hostssl — только для шифрованных.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк «тип база роль сеть метод» через пробел, тип — host или hostssl, сеть в виде 10.0.5.0/24. Последняя строка — подключение: «база роль адрес шифрование», где шифрование — ssl или plain.\n\nВыходные данные:\n«правило N: МЕТОД» (N с 1) или «нет подходящего правила».",
    "lang": "python",
    "starter": "import ipaddress\n\n# проверка адреса: ipaddress.ip_address(\"10.0.5.7\") in ipaddress.ip_network(\"10.0.5.0/24\")",
    "solution": "import ipaddress\n\nn = int(input())\nrules = [input().split() for _ in range(n)]\ndatabase, role, address, crypt = input().split()\naddress = ipaddress.ip_address(address)\n\nanswer = \"нет подходящего правила\"\nfor number, (kind, db, user, network, method) in enumerate(rules, start=1):\n    if kind == \"hostssl\" and crypt != \"ssl\":\n        continue\n    if db not in (\"all\", database) or user not in (\"all\", role):\n        continue\n    if address not in ipaddress.ip_network(network):\n        continue\n    answer = f\"правило {number}: {method}\"\n    break\nprint(answer)",
    "method": "Каждая проверка отбрасывает неподходящее правило, а break обеспечивает закон первого совпадения. Во втором примере то же подключение без шифрования проходит мимо hostssl и натыкается на reject. Если не подошло ни одно правило, настоящий сервер тоже отказывает.",
    "tests": [
     {
      "input": "3\nhostssl shop web 10.0.5.0/24 scram-sha-256\nhost all all 0.0.0.0/0 reject\nhost shop web 10.0.5.0/24 trust\nshop web 10.0.5.77 ssl",
      "expected": "правило 1: scram-sha-256"
     },
     {
      "input": "3\nhostssl shop web 10.0.5.0/24 scram-sha-256\nhost all all 0.0.0.0/0 reject\nhost shop web 10.0.5.0/24 trust\nshop web 10.0.5.77 plain",
      "expected": "правило 2: reject"
     },
     {
      "input": "2\nhost shop all 127.0.0.1/32 scram-sha-256\nhost test all 10.0.0.0/8 scram-sha-256\nshop anna 10.1.2.3 ssl",
      "expected": "нет подходящего правила"
     }
    ]
   },
   {
    "q": "Оцените строку подключения к базе. Режим берётся из параметра sslmode в части после знака «?»; параметры разделены знаком «&». Если параметра нет, действует prefer.\n\nВходные данные:\nОдна строка — адрес вида postgresql://роль@сервер/база или с параметрами: postgresql://роль@сервер/база?имя=значение&имя=значение.\n\nВыходные данные:\nПервая строка — «sslmode: РЕЖИМ». Вторая строка: для disable, allow и prefer — «Опасно: возможна передача открытым текстом»; для require и verify-ca — «Частично: имя сервера не проверяется»; для verify-full — «Надёжно»; для остальных значений — «Неизвестный режим».",
    "lang": "python",
    "starter": "",
    "solution": "url = input()\nmode = \"prefer\"\nif \"?\" in url:\n    query = url.split(\"?\", 1)[1]\n    for part in query.split(\"&\"):\n        name, value = part.split(\"=\", 1)\n        if name == \"sslmode\":\n            mode = value\n\nprint(\"sslmode:\", mode)\nif mode in (\"disable\", \"allow\", \"prefer\"):\n    print(\"Опасно: возможна передача открытым текстом\")\nelif mode in (\"require\", \"verify-ca\"):\n    print(\"Частично: имя сервера не проверяется\")\nelif mode == \"verify-full\":\n    print(\"Надёжно\")\nelse:\n    print(\"Неизвестный режим\")",
    "method": "Самая коварная строка — без параметра: prefer выглядит безопасно, но при неудаче молча переходит на открытое соединение. Режим allow сначала пробует без шифрования. Такую проверку удобно запускать при старте программы.",
    "tests": [
     {
      "input": "postgresql://web@db.example.com/shop?connect_timeout=5&sslmode=verify-full",
      "expected": "sslmode: verify-full\nНадёжно"
     },
     {
      "input": "postgresql://web@db.example.com/shop",
      "expected": "sslmode: prefer\nОпасно: возможна передача открытым текстом"
     },
     {
      "input": "postgresql://web@db.example.com/shop?sslmode=require",
      "expected": "sslmode: require\nЧастично: имя сервера не проверяется"
     }
    ]
   },
   {
    "q": "В таблице docs лежат документы разных отделов. Сделайте так, чтобы роль видела только документы отдела, записанного в настройке app.dept.\n\nЧто нужно написать:\nДве команды по порядку, каждая с точкой с запятой: включить защиту строк для таблицы docs; создать политику dept_docs на таблице docs с условием USING: столбец dept (текст) равен current_setting('app.dept').",
    "lang": "text",
    "starter": "",
    "solution": "ALTER TABLE docs ENABLE ROW LEVEL SECURITY;\nCREATE POLICY dept_docs ON docs\n    USING (dept = current_setting('app.dept'));",
    "method": "Политика без включённой защиты ничего не делает, а защита без политики скрывает все строки, поэтому нужны обе команды. WITH CHECK можно не писать: для записи возьмётся то же условие. На владельца таблицы политика подействует только после FORCE ROW LEVEL SECURITY.",
    "tests": [
     {
      "check": "has(/^\\s*alter\\s+table\\s+(only\\s+)?(public\\.)?docs\\s+enable\\s+row\\s+level\\s+security\\s*;/i)",
      "label": "Для docs включена защита строк"
     },
     {
      "check": "has(/;\\s*create\\s+policy\\s+dept_docs\\s+on\\s+(public\\.)?docs\\s+(as\\s+permissive\\s+)?(for\\s+all\\s+)?(to\\s+\\w+\\s+)?using\\s*\\(/i)",
      "label": "Создана политика dept_docs на таблице docs"
     },
     {
      "check": "has(/using\\s*\\(+\\s*(dept\\s*=\\s*current_setting\\s*\\(\\s*'app\\.dept'\\s*(,\\s*(true|false)\\s*)?\\)|current_setting\\s*\\(\\s*'app\\.dept'\\s*(,\\s*(true|false)\\s*)?\\)\\s*=\\s*dept)(::text)?\\s*\\)+\\s*(with\\s+check\\s*\\([^;]*\\)\\s*)?;?\\s*$/i)",
      "label": "Условие сравнивает dept с настройкой app.dept"
     }
    ]
   },
   {
    "q": "Смоделируйте Row Level Security. Политика таблицы: строка видна и может быть записана, только если её арендатор равен текущему. Обработайте команды.\n\nВходные данные:\nПервая строка — целое число: текущий арендатор. Вторая строка — целое число k (от 1 до 100). Далее k команд:\n«insert id арендатор» — вставить строку (id не повторяются);\n«move id арендатор» — UPDATE, меняющий арендатора у строки с этим id;\n«delete id» — удалить строку;\n«as арендатор» — сменить текущего арендатора.\n\nВыходные данные:\nДля insert — «INSERT 0 1»; для move — «UPDATE 1» или «UPDATE 0»; для delete — «DELETE 1» или «DELETE 0» (0 — строки нет или она не видна). Если новую строку записать нельзя — «ERROR: policy». Для as ничего не печатается. В конце — строка «видно:» и id строк, видимых текущему арендатору, по возрастанию через пробел, или «видно: ничего».",
    "lang": "python",
    "starter": "",
    "solution": "tenant = input()\nk = int(input())\nrows = {}\nfor _ in range(k):\n    command = input().split()\n    action = command[0]\n    if action == \"as\":\n        tenant = command[1]\n        continue\n    row_id = int(command[1])\n    visible = rows.get(row_id) == tenant\n    if action == \"insert\":\n        if command[2] == tenant:\n            rows[row_id] = tenant\n            print(\"INSERT 0 1\")\n        else:\n            print(\"ERROR: policy\")\n    elif action == \"move\":\n        if not visible:\n            print(\"UPDATE 0\")\n        elif command[2] != tenant:\n            print(\"ERROR: policy\")\n        else:\n            print(\"UPDATE 1\")\n    else:\n        if visible:\n            del rows[row_id]\n            print(\"DELETE 1\")\n        else:\n            print(\"DELETE 0\")\n\nseen = sorted(row_id for row_id, owner in rows.items() if owner == tenant)\nprint(\"видно:\", *seen if seen else [\"ничего\"])",
    "method": "Чужая строка для арендатора не существует: изменение даёт «0 строк», а не ошибку. Так база не раскрывает сам факт её наличия. Ошибка возникает, только если пытаются записать строку, которую политика не разрешает: это работа WITH CHECK. При UPDATE проверяются обе части: старая строка через USING, новая — через WITH CHECK.",
    "tests": [
     {
      "input": "10\n6\ninsert 1 10\ninsert 2 20\nas 20\ninsert 3 20\ndelete 1\nmove 3 10",
      "expected": "INSERT 0 1\nERROR: policy\nINSERT 0 1\nDELETE 0\nERROR: policy\nвидно: 3"
     },
     {
      "input": "5\n3\ninsert 7 5\nmove 7 5\ndelete 7",
      "expected": "INSERT 0 1\nUPDATE 1\nDELETE 1\nвидно: ничего"
     },
     {
      "input": "1\n5\ninsert 4 1\ninsert 2 1\nas 2\nmove 4 2\nas 1",
      "expected": "INSERT 0 1\nINSERT 0 1\nUPDATE 0\nвидно: 2 4"
     }
    ]
   },
   {
    "q": "Проведите проверку прав: найдите всех людей и программы, которые могут удалять платежи, в том числе через вложенные группы.\n\nТаблицы:\nroles — роли: name (текст), can_login (целое число: 1 — может входить, 0 — группа).\nmembers — членство: group_name (текст), member_name (текст): участник получает права группы. Циклов нет.\ngrants — права: role_name (текст), privilege (текст), table_name (текст).\n\nВыходные данные:\nОдин столбец: имена ролей с can_login = 1, у которых есть право DELETE на таблицу payments напрямую или через группы любой вложенности. Без повторов, порядок: по имени. В каждом примере есть хотя бы одна такая роль.",
    "lang": "sql",
    "starter": "",
    "solution": "WITH RECURSIVE holders(name) AS (\n    SELECT role_name\n    FROM grants\n    WHERE privilege = 'DELETE' AND table_name = 'payments'\n    UNION\n    SELECT m.member_name\n    FROM holders AS h\n    JOIN members AS m ON m.group_name = h.name\n)\nSELECT r.name\nFROM roles AS r\nJOIN holders AS h ON h.name = r.name\nWHERE r.can_login = 1\nORDER BY r.name;",
    "method": "Начинаем с ролей, которым право выдано напрямую, и на каждом шаге добавляем их участников. UNION убирает повторы, если роль попала в список двумя путями. Такие проверки проводят регулярно: лишние права накапливаются незаметно.",
    "tests": [
     {
      "setup": "CREATE TABLE roles (name TEXT, can_login INTEGER);\nCREATE TABLE members (group_name TEXT, member_name TEXT);\nCREATE TABLE grants (role_name TEXT, privilege TEXT, table_name TEXT);\nINSERT INTO roles VALUES ('admin', 0), ('finance', 0), ('anna', 1), ('boris', 1), ('web', 1);\nINSERT INTO members VALUES ('admin', 'finance'), ('finance', 'anna'), ('admin', 'boris');\nINSERT INTO grants VALUES ('admin', 'DELETE', 'payments'), ('web', 'SELECT', 'payments'), ('web', 'DELETE', 'carts');",
      "expected": "anna\nboris"
     },
     {
      "setup": "CREATE TABLE roles (name TEXT, can_login INTEGER);\nCREATE TABLE members (group_name TEXT, member_name TEXT);\nCREATE TABLE grants (role_name TEXT, privilege TEXT, table_name TEXT);\nINSERT INTO roles VALUES ('web', 1), ('reports', 1);\nINSERT INTO members VALUES ('web', 'reports');\nINSERT INTO grants VALUES ('reports', 'DELETE', 'payments');",
      "expected": "reports"
     },
     {
      "setup": "CREATE TABLE roles (name TEXT, can_login INTEGER);\nCREATE TABLE members (group_name TEXT, member_name TEXT);\nCREATE TABLE grants (role_name TEXT, privilege TEXT, table_name TEXT);\nINSERT INTO roles VALUES ('g1', 0), ('g2', 0), ('igor', 1), ('dina', 1);\nINSERT INTO members VALUES ('g1', 'igor'), ('g2', 'igor'), ('g2', 'dina');\nINSERT INTO grants VALUES ('g1', 'DELETE', 'payments'), ('g2', 'DELETE', 'payments');",
      "expected": "dina\nigor"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему приложение не подключают ролью postgres?",
    "o": [
     "Эта роль работает медленнее обычных",
     "Эта роль не умеет изменять данные",
     "Это суперпользователь, и любой взлом даёт полный доступ",
     "У неё не бывает пароля"
    ],
    "a": 2,
    "e": "Для суперпользователя проверки прав не действуют, поэтому ущерб от ошибки максимальный."
   },
   {
    "q": "GRANT SELECT ON ALL TABLES выполнен вчера, а таблицу создали сегодня. Есть ли на неё право?",
    "o": [
     "Нет, команда касалась только существовавших таблиц",
     "Да, ALL TABLES включает и будущие таблицы",
     "Да, но только после перезапуска сервера",
     "Нет, право на чтение действует один день"
    ],
    "a": 0,
    "e": "Для будущих таблиц нужна команда ALTER DEFAULT PRIVILEGES."
   },
   {
    "q": "Роль имеет SELECT на таблицу, но не имеет USAGE на схему. Что будет при чтении?",
    "o": [
     "Таблица прочитается полностью",
     "База откажет в доступе",
     "Прочитаются только первые строки",
     "База выдаст право автоматически"
    ],
    "a": 1,
    "e": "Нужна вся цепочка: CONNECT к базе, USAGE на схему, SELECT на таблицу."
   },
   {
    "q": "Для чего в политике RLS нужна часть WITH CHECK?",
    "o": [
     "Она определяет, какие строки видны при чтении",
     "Она проверяет пароль текущей роли",
     "Она проверяет строки, которые записывают",
     "Она включает журнал изменений таблицы"
    ],
    "a": 2,
    "e": "USING отвечает за видимость существующих строк, WITH CHECK — за новые и изменённые."
   },
   {
    "q": "Для таблицы включили ROW LEVEL SECURITY, но не создали ни одной политики. Что увидит роль web?",
    "o": [
     "Все строки, как и раньше",
     "Только строки, которые она сама вставила",
     "Ни одной строки",
     "Ошибку при каждом запросе"
    ],
    "a": 2,
    "e": "Без политик действует запрет по умолчанию. Владельца и суперпользователя он не касается."
   },
   {
    "q": "Как PostgreSQL выбирает правило в pg_hba.conf?",
    "o": [
     "Берёт последнее подходящее",
     "Берёт самое строгое из подходящих",
     "Берёт первое подходящее сверху",
     "Пробует все подходящие по очереди"
    ],
    "a": 2,
    "e": "Если по первому подходящему правилу вход не удался, следующие не проверяются."
   },
   {
    "q": "Что означает метод trust в pg_hba.conf?",
    "o": [
     "Вход по сертификату доверенного центра",
     "Вход без какой-либо проверки",
     "Вход по паролю с шифрованием",
     "Вход только для суперпользователя"
    ],
    "a": 1,
    "e": "Метод trust допустим лишь на временной локальной базе."
   },
   {
    "q": "Чем sslmode=verify-full лучше require?",
    "o": [
     "Он шифрует данные более длинным ключом",
     "Он проверяет сертификат и имя сервера",
     "Он работает без настройки сервера",
     "Он не требует пароля от клиента"
    ],
    "a": 1,
    "e": "require шифрует, но не замечает подставной сервер."
   },
   {
    "q": "Почему миграции и приложение используют разные роли?",
    "o": [
     "Одна роль не может открыть два соединения",
     "Так запросы приложения выполняются быстрее",
     "Иначе не будут работать индексы",
     "Приложению не нужны права владельца на изменение схемы"
    ],
    "a": 3,
    "e": "Роль приложения работает только с данными и не сможет выполнить DROP TABLE."
   },
   {
    "q": "Как удобнее управлять правами десяти аналитиков?",
    "o": [
     "Выдать каждому права на каждую таблицу",
     "Выдать права группе и включить в неё аналитиков",
     "Дать всем одну общую роль с паролем",
     "Сделать аналитиков владельцами таблиц"
    ],
    "a": 1,
    "e": "Права меняются в одном месте, а у каждого остаётся свой вход, который можно отключить."
   }
  ]
 },
 {
  "id": "pg-5-4",
  "body": "## Забота о рабочей базе\nПрограмму можно заново скачать из репозитория, а данные клиентов — нет. Администрирование отвечает на вопросы, которые возникают не каждый день, но очень дорого стоят:\n- что делать, если кто-то удалил таблицу;\n- что делать, если сломался сервер;\n- что делать, если данных или пользователей стало в сто раз больше.\n\nРазберём по порядку: копии, журнал, репликацию, разделение больших таблиц, пул соединений и расширения.\n\n## `pg_dump` и `pg_restore`\n**Логическая копия** — это набор команд, которые заново создадут таблицы и данные. Её делает программа `pg_dump`, база при этом продолжает работать: копия соответствует одному снимку, сделанному в момент запуска.\n```bash\npg_dump -d shop -f shop.sql                 # обычный SQL-текст, восстанавливают через psql\npg_dump -d shop -Fc -f shop.dump            # свой сжатый формат (custom)\npg_dump -d shop -Fd -j 4 -f shop_dir        # каталог, выгрузка в 4 потока\npg_dump -d shop -Fc --schema-only -f schema.dump    # только структура\npg_dump -d shop -Fc -t orders -f orders.dump        # одна таблица\n```\nДля форматов custom и directory нужна программа `pg_restore`. Она умеет выбирать, что восстанавливать, и работать в несколько потоков:\n```bash\ncreatedb shop_copy\npg_restore -d shop_copy -j 4 --no-owner shop.dump   # в новую пустую базу\npg_restore -l shop.dump                             # оглавление: что лежит в копии\npg_restore -d shop_copy --data-only -t orders shop.dump    # только строки одной таблицы\n```\nКлюч `-t` у `pg_restore` берёт саму таблицу и её строки, но **не** индексы и ключи: помните об этом, если восстанавливаете одну таблицу.\n\nВажно знать:\n- `pg_dump` копирует **одну базу**, а роли общие для сервера; их сохраняет `pg_dumpall --globals-only -f roles.sql`;\n- восстанавливать можно в ту же или более новую версию PostgreSQL. Брать `pg_dump` нужно от **новой** версии;\n- после восстановления выполните `ANALYZE`: статистика в копию не входит (это изменится только в версии 18);\n- большая база восстанавливается часами: данные загружаются, а индексы строятся заново.\n\n> Копия, которую ни разу не восстанавливали, — это надежда, а не копия. Раз в месяц разворачивайте её на отдельной машине и проверяйте число строк и свежесть данных.\n\nНадёжное правило — **3-2-1**: три экземпляра данных, на двух разных носителях, один — в другом месте. И у `pg_dump` есть слабость: копия раз в сутки означает потерю до суток работы. Здесь нужен журнал.\n\n## WAL и PITR\n**WAL** (журнал предзаписи) — файлы, куда PostgreSQL записывает **каждое** изменение раньше, чем в сами таблицы. При `COMMIT` на диск обязательно попадает только журнал, это быстро. Если сервер внезапно выключился, при запуске он проиграет журнал и восстановит всё сохранённое.\n\nМесто в журнале задаёт **LSN** — номер вида `0/2B0154F8`: два шестнадцатеричных числа через косую черту. Разница LSN — это байты:\n```sql\nSELECT pg_current_wal_lsn();                              -- например, 0/2B0154F8\nSELECT pg_wal_lsn_diff('0/2B000000', '0/2A000000');       -- 16777216, ровно один файл журнала (16 МБ)\n```\n\nЕсли складывать файлы журнала в архив, можно вернуть базу **на любой момент** — это PITR (point-in-time recovery). Нужны две вещи:\n- **базовая копия** — физическая копия файлов сервера: `pg_basebackup -D /backup/base`;\n- **архив WAL** — всё, что произошло после неё.\n\n```text\n# postgresql.conf на рабочем сервере\narchive_mode = on\narchive_command = 'test ! -f /archive/%f && cp %p /archive/%f'\n```\nЗдесь `%p` — путь к файлу, `%f` — его имя. Чтобы вернуться, скажем, в 14:29, за минуту до случайного `DROP TABLE`, берут базовую копию, дописывают в настройки\n```text\nrestore_command = 'cp /archive/%f %p'\nrecovery_target_time = '2025-05-10 14:29:00+05'\nrecovery_target_action = 'promote'\n```\nсоздают в каталоге данных пустой файл `recovery.signal` и запускают сервер. Он проиграет журнал до указанного времени и остановится. Для настоящих проектов есть готовые инструменты: **pgBackRest**, **Barman**, **WAL-G**. Они следят за сроками хранения, сжатием и целостностью.\n\nДва слова из договоров: **RPO** — сколько данных можно потерять, **RTO** — за сколько времени нужно восстановиться. Копия раз в сутки даёт RPO до 24 часов, архив WAL — минуты.\n\n## Репликация\n### Физическая (потоковая)\n**Реплика** — второй сервер, который непрерывно получает WAL и повторяет изменения. Получается точная копия всего сервера, доступная для чтения.\n```bash\npg_basebackup -h primary.example.com -U replicator -D /var/lib/postgresql/data -R -C -S replica1\n```\nКлюч `-R` сам создаст файл `standby.signal` и запишет адрес главного сервера, `-C -S` создаст **слот** — отметку, до какого места реплика дочитала. После запуска:\n```sql\nSELECT pg_is_in_recovery();       -- на реплике: t\n-- INSERT на реплике -> ERROR:  cannot execute INSERT in a read-only transaction\nSELECT state, sync_state, pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS lag_bytes\nFROM pg_stat_replication;         -- на главном: streaming | async | 0\n```\nПо умолчанию репликация **асинхронная**: `COMMIT` не ждёт реплику. Отсюда **отставание**: пользователь сохранил профиль, страница прочитала с реплики и показала старое. Свежезаписанное читают с главного сервера. Синхронный режим ждёт подтверждения реплики: данные надёжнее, запись медленнее.\n\nЕсли главный сервер погиб, реплику делают главной: `SELECT pg_promote();`. Автоматически это делает, например, **Patroni**. Следите за слотами: если реплика отключилась навсегда, слот продолжит копить WAL, пока не кончится диск.\n\n> Реплика — не резервная копия. `DROP TABLE` повторится на ней через доли секунды.\n\n### Логическая\nПередаёт изменения выбранных **таблиц**, а не файлов. Подходит для переезда на новую версию почти без остановки и для передачи части данных:\n```sql\n-- на источнике (нужен wal_level = logical)\nCREATE PUBLICATION shop_pub FOR TABLE orders, customers;\n-- на получателе, где такие же таблицы уже созданы\nCREATE SUBSCRIPTION shop_sub CONNECTION 'host=primary.example.com dbname=shop user=replicator' PUBLICATION shop_pub;\n```\nИзменения структуры таблиц логическая репликация не переносит.\n\n## Партиционирование\nТаблица на миллиард событий неудобна: индексы не помещаются в память, а удаление старых строк длится часами и оставляет мусор. **Партиционирование** делит её на части по значению столбца. Для запросов это по-прежнему одна таблица.\n```sql\nCREATE TABLE events (\n    id          BIGINT NOT NULL,\n    happened_on DATE NOT NULL,\n    kind        TEXT NOT NULL,\n    PRIMARY KEY (id, happened_on)\n) PARTITION BY RANGE (happened_on);\n\nCREATE TABLE events_2025_01 PARTITION OF events FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');\nCREATE TABLE events_2025_02 PARTITION OF events FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');\n\nINSERT INTO events VALUES (1, '2025-01-31', 'login'), (2, '2025-02-01', 'buy');\nSELECT tableoid::regclass AS part, id FROM events ORDER BY id;     -- events_2025_01 | 1  и  events_2025_02 | 2\nINSERT INTO events VALUES (3, '2025-03-01', 'login');\n-- ERROR:  no partition of relation \"events\" found for row\n```\nНижняя граница входит, верхняя — нет. Поэтому 1 февраля попадает во вторую часть, а границы соседей совпадают.\n\nПланировщик пропускает ненужные части — это **отсечение партиций**:\n```sql\nEXPLAIN SELECT * FROM events WHERE happened_on >= '2025-02-10' AND happened_on < '2025-02-20';\n--  ... Scan on events_2025_02 events ...      январская часть даже не упомянута\n```\nА удалить старый месяц можно мгновенно:\n```sql\nALTER TABLE events DETACH PARTITION events_2025_01 CONCURRENTLY;\nDROP TABLE events_2025_01;\n```\nВиды деления: `RANGE` — по диапазонам (даты), `LIST` — по списку значений (страны), `HASH` — поровну.\n\nОграничения:\n- первичный ключ и `UNIQUE` обязаны включать столбец деления;\n- части на будущие месяцы нужно создавать заранее; это автоматизирует расширение `pg_partman`. Подстраховка — `PARTITION OF events DEFAULT`, но пока такая часть есть, `DETACH ... CONCURRENTLY` не работает;\n- если в условии нет столбца деления, просматриваются все части, и запрос может стать медленнее.\n\nДелить имеет смысл, когда таблица больше памяти сервера (десятки гигабайт) или нужно регулярно выбрасывать старое. Для миллиона строк хватит индекса.\n\n## PgBouncer\nКаждое соединение с PostgreSQL — отдельный процесс, занимающий мегабайты памяти. Пул внутри программы помогает, но если копий программы тридцать и у каждой пул на 20, получается 600 соединений, из которых работают единицы. **PgBouncer** — маленький посредник: программы подключаются к нему, а он раздаёт им немногие настоящие соединения.\n```text\n; pgbouncer.ini\n[databases]\nshop = host=127.0.0.1 port=5432 dbname=shop\n\n[pgbouncer]\nlisten_port = 6432\nauth_type = scram-sha-256\nauth_file = /etc/pgbouncer/userlist.txt\npool_mode = transaction\nmax_client_conn = 2000\ndefault_pool_size = 20\n```\nРежимы: `session` — соединение закреплено за клиентом до отключения; `transaction` — только на время транзакции, это самый полезный вариант; `statement` — на одну команду.\n\nВ режиме `transaction` следующая транзакция может попасть в **другое** соединение. Поэтому не работает то, что живёт дольше транзакции: `SET` без `LOCAL`, временные таблицы, `LISTEN`. Подготовленные запросы поддерживаются с версии 1.21, если включён `max_prepared_statements`.\n\nСколько настоящих соединений нужно? Начинают с двух-четырёх на ядро процессора. Тысяча одновременных запросов на восьми ядрах мешают друг другу, а очередь из двадцати работает быстрее.\n\n## Расширения: PostGIS, pgvector, pg_trgm\n**Расширение** добавляет типы, функции и индексы. Сначала пакет ставят на сервер (многие уже идут в комплекте), затем включают в базе: `CREATE EXTENSION имя;`. Что доступно, покажет представление `pg_available_extensions`, что включено — `\\dx`.\n\n### pg_trgm — поиск с опечатками\nСлово делится на **триграммы** — тройки соседних букв. К слову добавляют два пробела в начале и один в конце, поэтому `cat` даёт `\"  c\"`, `\" ca\"`, `\"cat\"`, `\"at \"`. Похожесть — доля общих троек среди всех разных.\n```sql\nCREATE EXTENSION pg_trgm;\nCREATE TABLE goods (name TEXT NOT NULL);\nINSERT INTO goods VALUES ('Кофеварка'), ('Кофемолка'), ('Чайник');\nCREATE INDEX goods_name_trgm ON goods USING GIN (name gin_trgm_ops);\n\nSELECT name, similarity(name, 'кофиварка') AS s FROM goods WHERE name % 'кофиварка';    -- Кофеварка | 0.53846157\nSELECT name FROM goods WHERE name ILIKE '%варк%';                                       -- Кофеварка\n```\nОператор `%` истинен, если похожесть не меньше `0.3`. И приятный подарок: такой индекс ускоряет `LIKE '%середина%'`, чего не умеет B-tree.\n\n### PostGIS — карты\nДобавляет точки, линии и области на поверхности Земли. Координаты пишут в порядке **долгота, широта**:\n```text\nCREATE EXTENSION postgis;\nCREATE TABLE shops (name TEXT, place GEOGRAPHY(Point, 4326));\nINSERT INTO shops VALUES ('Центр', ST_MakePoint(76.945, 43.238));\nCREATE INDEX ON shops USING GIST (place);\nSELECT name FROM shops WHERE ST_DWithin(place, ST_MakePoint(76.95, 43.24)::geography, 1000);\n```\nПоследний запрос ищет магазины не дальше 1000 метров; число `4326` — код обычной системы координат GPS.\n\n### pgvector — поиск по смыслу\nМодели ИИ превращают текст или картинку в вектор — список чисел. Близкие по смыслу тексты дают близкие векторы.\n```text\nCREATE EXTENSION vector;\nCREATE TABLE docs (id BIGINT PRIMARY KEY, body TEXT, embedding VECTOR(3));\nSELECT id FROM docs ORDER BY embedding <-> '[1, 0, 2]' LIMIT 5;\nCREATE INDEX ON docs USING hnsw (embedding vector_l2_ops);\n```\nОператоры расстояния: `<->` — обычное (евклидово), `<=>` — косинусное. Индекс `hnsw` ищет **приближённо**: очень быстро, но изредка пропускает соседа. В настоящих задачах чисел в векторе сотни или тысячи.\n\nPostGIS и pgvector в стандартную поставку не входят, их ставят отдельным пакетом или берут готовый образ Docker.\n\n## Итоги\n- `pg_dump -Fc` и `pg_restore -j` — логические копии; роли сохраняет `pg_dumpall --globals-only`.\n- Базовая копия и архив WAL позволяют вернуться на любой момент.\n- Реплика нужна для чтения и быстрой замены, но не заменяет резервную копию.\n- Партиции ускоряют удаление старого и запросы по столбцу деления; граница `TO` не входит.\n- PgBouncer в режиме `transaction` экономит соединения.\n- Расширения включают командой `CREATE EXTENSION`; они добавляют нечёткий поиск, карты и векторы.\n- Непроверенная копия — не копия.",
  "tasks": [
   {
    "q": "Сделайте сжатую резервную копию базы, которую потом можно восстановить программой pg_restore в несколько потоков.\n\nЧто нужно написать:\nОдну команду pg_dump: база shop, формат custom, файл shop.dump. Адрес сервера и роль указывать не нужно.",
    "lang": "bash",
    "starter": "",
    "solution": "pg_dump -d shop -Fc -f shop.dump",
    "method": "Формат custom сжат и содержит оглавление, поэтому pg_restore сможет выбрать отдельные таблицы и работать параллельно. Обычный SQL-файл так не умеет. Порядок ключей не важен, а вместо -f можно перенаправить вывод знаком «больше».",
    "tests": [
     {
      "check": "cmds.length===1&&/^\\s*pg_dump\\s/.test(code)&&(/\\s(-d\\s*|--dbname[= ])[\"']?shop[\"']?(\\s|$)/.test(code)||/\\s[\"']?shop[\"']?\\s*$/.test(code.replace(/\\s>\\s*\\S+/,\"\"))||/^\\s*pg_dump\\s+[\"']?shop[\"']?(\\s|$)/.test(code))",
      "label": "Одна команда pg_dump для базы shop"
     },
     {
      "check": "/\\s(-Fc|-F\\s*c(ustom)?|-F\\s*custom|--format[= ]c(ustom)?)(\\s|$)/.test(code)",
      "label": "Формат custom"
     },
     {
      "check": "/(\\s-f\\s*|\\s--file[= ]|\\s>\\s*)[\"']?(\\.\\/)?shop\\.dump[\"']?(\\s|$)/.test(code)",
      "label": "Результат в файле shop.dump"
     }
    ]
   },
   {
    "q": "Таблица logs разделена по диапазонам столбца day типа DATE. Добавьте часть для марта 2025 года.\n\nЧто нужно написать:\nОдну команду CREATE TABLE: часть logs_2025_03 таблицы logs, в которую попадут все дни марта 2025 года и никакие другие. Даты пишите в виде ГГГГ-ММ-ДД.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE TABLE logs_2025_03 PARTITION OF logs\nFOR VALUES FROM ('2025-03-01') TO ('2025-04-01');",
    "method": "Верхняя граница в часть не входит, поэтому пишем первое апреля. С границей '2025-03-31' последний день месяца остался бы без места, и вставка закончилась бы ошибкой.",
    "tests": [
     {
      "check": "has(/^\\s*create\\s+table\\s+(if\\s+not\\s+exists\\s+)?(public\\.)?logs_2025_03\\s+partition\\s+of\\s+(public\\.)?logs\\s+for\\s+values\\s/i)",
      "label": "Создаётся часть logs_2025_03 таблицы logs"
     },
     {
      "check": "has(/\\svalues\\s+from\\s*\\(\\s*(date\\s*)?'2025-03-01'(::date)?\\s*\\)/i)",
      "label": "Начало — 1 марта"
     },
     {
      "check": "has(/\\)\\s*to\\s*\\(\\s*(date\\s*)?'2025-04-01'(::date)?\\s*\\)\\s*;?\\s*$/i)",
      "label": "Конец — 1 апреля, оно уже не входит"
     }
    ]
   },
   {
    "q": "Части для будущих месяцев нужно создавать заранее. Напишите генератор команд.\n\nВходные данные:\nПервая строка — имя таблицы. Вторая строка — год и месяц первой части через пробел (год от 2000 до 2100, месяц от 1 до 12). Третья строка — целое число частей (от 1 до 24).\n\nВыходные данные:\nДля каждого месяца — одна строка:\nCREATE TABLE имя_ГГГГ_ММ PARTITION OF имя FOR VALUES FROM ('ГГГГ-ММ-01') TO ('ГГГГ-ММ-01');\nМесяц всегда из двух цифр.",
    "lang": "python",
    "starter": "",
    "solution": "table = input()\nyear, month = map(int, input().split())\ncount = int(input())\nfor _ in range(count):\n    next_year, next_month = year, month + 1\n    if next_month == 13:\n        next_year, next_month = year + 1, 1\n    print(f\"CREATE TABLE {table}_{year}_{month:02d} PARTITION OF {table} \"\n          f\"FOR VALUES FROM ('{year}-{month:02d}-01') TO ('{next_year}-{next_month:02d}-01');\")\n    year, month = next_year, next_month",
    "method": "Конец одной части — это начало следующей, поэтому между ними нет ни щелей, ни пересечений. Отдельно обрабатываем переход через декабрь. Имя таблицы здесь вписывает администратор; имя от пользователя подставлять так нельзя.",
    "tests": [
     {
      "input": "events\n2025 11\n3",
      "expected": "CREATE TABLE events_2025_11 PARTITION OF events FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');\nCREATE TABLE events_2025_12 PARTITION OF events FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');\nCREATE TABLE events_2026_01 PARTITION OF events FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');"
     },
     {
      "input": "logs\n2025 3\n1",
      "expected": "CREATE TABLE logs_2025_03 PARTITION OF logs FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');"
     },
     {
      "input": "visits\n2024 12\n1",
      "expected": "CREATE TABLE visits_2024_12 PARTITION OF visits FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');"
     }
    ]
   },
   {
    "q": "Проверьте резервную копию: разверните её в отдельной базе.\n\nЧто нужно написать:\nДве команды по порядку: создать пустую базу shop_check программой createdb; восстановить в неё файл shop.dump программой pg_restore в 4 потока, не пытаясь назначать исходных владельцев объектов.",
    "lang": "bash",
    "starter": "",
    "solution": "createdb shop_check\npg_restore -d shop_check -j 4 --no-owner shop.dump",
    "method": "Восстановление в отдельную базу не угрожает рабочей. Ключ --no-owner нужен, если на проверочном сервере нет исходных ролей. После восстановления сравнивают число строк в главных таблицах и дату последней записи.",
    "tests": [
     {
      "check": "/^\\s*createdb\\s+(\\S+\\s+)*[\"']?shop_check[\"']?\\s*(\\n|&&|;)/.test(code)",
      "label": "Сначала создаётся база shop_check"
     },
     {
      "check": "cmds.length===2&&cmds[1].name===\"pg_restore\"&&/\\s(-d\\s*|--dbname[= ])[\"']?shop_check[\"']?(\\s|$)/.test(cmds[1].text)&&/\\s(\\.\\/)?shop\\.dump(\\s|$)/.test(cmds[1].text)",
      "label": "Затем pg_restore восстанавливает shop.dump в эту базу"
     },
     {
      "check": "/\\spg_restore\\s|^pg_restore\\s/m.test(code)&&/\\s(-j\\s*4|--jobs[= ]4)(\\s|$)/.test(cmds[1].text)&&/\\s(--no-owner|-O)(\\s|$)/.test(cmds[1].text)",
      "label": "Четыре потока и без владельцев"
     }
    ]
   },
   {
    "q": "Старые записи переносят в архив. Перенесите из logs в logs_archive все строки, которые старше указанной даты, и покажите, что получилось.\n\nТаблицы:\nlogs — рабочая таблица: id (целое число), day (текст ГГГГ-ММ-ДД), message (текст).\nlogs_archive — архив с такими же столбцами, в нём уже могут быть строки.\nsettings — одна строка: keep_from (текст ГГГГ-ММ-ДД). Строки с этой датой и новее остаются в logs.\n\nВыходные данные:\nПоследний запрос выводит строки обеих таблиц: слово «архив» или «рабочая», id, day. Порядок: по day, затем по id.",
    "lang": "sql",
    "starter": "",
    "solution": "INSERT INTO logs_archive (id, day, message)\nSELECT id, day, message FROM logs\nWHERE day < (SELECT keep_from FROM settings);\nDELETE FROM logs\nWHERE day < (SELECT keep_from FROM settings);\nSELECT 'архив' AS place, id, day FROM logs_archive\nUNION ALL\nSELECT 'рабочая', id, day FROM logs\nORDER BY day, id;",
    "method": "Сначала копируем, потом удаляем, и условие в обеих командах одинаковое. В настоящей базе обе команды выполняют в одной транзакции. На больших таблицах удаление медленное и оставляет мусор, поэтому там вместо него отсоединяют целую часть: ALTER TABLE ... DETACH PARTITION.",
    "tests": [
     {
      "setup": "CREATE TABLE logs (id INTEGER PRIMARY KEY, day TEXT, message TEXT);\nCREATE TABLE logs_archive (id INTEGER PRIMARY KEY, day TEXT, message TEXT);\nCREATE TABLE settings (keep_from TEXT);\nINSERT INTO logs_archive VALUES (1, '2024-12-30', 'a');\nINSERT INTO logs VALUES (2, '2025-01-15', 'b'), (3, '2025-02-01', 'c'), (4, '2025-02-10', 'd');\nINSERT INTO settings VALUES ('2025-02-01');",
      "expected": "архив|1|2024-12-30\nархив|2|2025-01-15\nрабочая|3|2025-02-01\nрабочая|4|2025-02-10"
     },
     {
      "setup": "CREATE TABLE logs (id INTEGER PRIMARY KEY, day TEXT, message TEXT);\nCREATE TABLE logs_archive (id INTEGER PRIMARY KEY, day TEXT, message TEXT);\nCREATE TABLE settings (keep_from TEXT);\nINSERT INTO logs VALUES (5, '2025-01-01', 'x'), (6, '2025-01-01', 'y');\nINSERT INTO settings VALUES ('2025-06-01');",
      "expected": "архив|5|2025-01-01\nархив|6|2025-01-01"
     },
     {
      "setup": "CREATE TABLE logs (id INTEGER PRIMARY KEY, day TEXT, message TEXT);\nCREATE TABLE logs_archive (id INTEGER PRIMARY KEY, day TEXT, message TEXT);\nCREATE TABLE settings (keep_from TEXT);\nINSERT INTO logs VALUES (8, '2025-03-05', 'm'), (7, '2025-03-05', 'n');\nINSERT INTO settings VALUES ('2025-03-01');",
      "expected": "рабочая|7|2025-03-05\nрабочая|8|2025-03-05"
     }
    ]
   },
   {
    "q": "Посчитайте отставание реплики. Место в журнале WAL записано как LSN: два шестнадцатеричных числа через «/». Полный номер байта равен «первое число, умноженное на 2 в 32-й степени, плюс второе».\n\nВходные данные:\nПервая строка — LSN главного сервера. Вторая строка — LSN, до которого дошла реплика (не больше первого).\n\nВыходные данные:\nПервая строка — отставание в байтах. Вторая строка: «Реплика догнала», если оно равно 0; «Норма», если меньше 16777216 (один файл WAL); иначе «Отстаёт на X файлов», где X — число полных файлов по 16777216 байт.",
    "lang": "python",
    "starter": "",
    "solution": "def position(lsn):\n    high, low = lsn.split(\"/\")\n    return int(high, 16) * 2 ** 32 + int(low, 16)\n\n\nprimary = position(input())\nreplica = position(input())\nlag = primary - replica\nprint(lag)\nif lag == 0:\n    print(\"Реплика догнала\")\nelif lag < 16777216:\n    print(\"Норма\")\nelse:\n    print(f\"Отстаёт на {lag // 16777216} файлов\")",
    "method": "int(текст, 16) переводит шестнадцатеричную запись в число. Сравнивать LSN как строки нельзя: «0/9» по алфавиту больше, чем «0/10». В базе то же самое считает функция pg_wal_lsn_diff.",
    "tests": [
     {
      "input": "0/2B000000\n0/2A000000",
      "expected": "16777216\nОтстаёт на 1 файлов"
     },
     {
      "input": "1/0\n0/FFFFFF00",
      "expected": "256\nНорма"
     },
     {
      "input": "0/2B0154F8\n0/2B0154F8",
      "expected": "0\nРеплика догнала"
     }
    ]
   },
   {
    "q": "Составьте план восстановления на момент времени. Базовая копия годится, если она закончена не позже нужного момента; берут самую свежую из таких. Затем проигрывают файлы WAL, в которых есть изменения после конца копии и до нужного момента включительно.\n\nВходные данные:\nПервая строка — нужный момент: целое число минут от начала суток. Вторая строка — моменты окончания базовых копий через пробел (целые числа). Третья строка — моменты, когда были закончены файлы WAL, через пробел по возрастанию. Каждый файл содержит изменения после момента предыдущего файла и до своего момента включительно; первый файл начинается с момента 0.\n\nВыходные данные:\nПервая строка — «Копия: M» или «Восстановить нельзя: нет копии» (тогда больше ничего не выводится). Вторая строка — «Файлы:» и номера нужных файлов (с 1) через пробел либо «Файлы: не нужны», если момент совпал с концом копии. Если последний файл закончен раньше нужного момента, третья строка — «Внимание: журнала хватит только до M».",
    "lang": "python",
    "starter": "",
    "solution": "target = int(input())\nbackups = list(map(int, input().split()))\nwal = list(map(int, input().split()))\n\nsuitable = [b for b in backups if b <= target]\nif not suitable:\n    print(\"Восстановить нельзя: нет копии\")\nelse:\n    base = max(suitable)\n    print(\"Копия:\", base)\n    needed = []\n    start = 0\n    for number, end in enumerate(wal, start=1):\n        if end > base and start < target:\n            needed.append(number)\n        start = end\n    if base == target:\n        print(\"Файлы: не нужны\")\n    else:\n        print(\"Файлы:\", *needed)\n        if wal[-1] < target:\n            print(\"Внимание: журнала хватит только до\", wal[-1])",
    "method": "Копию, сделанную позже нужного момента, использовать нельзя: журнал проигрывается только вперёд. Файл нужен, если его промежуток пересекается с промежутком от копии до цели. Последний файл обычно проигрывают не целиком: для этого и служит recovery_target_time.",
    "tests": [
     {
      "input": "500\n60 300 700\n100 250 400 480 600 800",
      "expected": "Копия: 300\nФайлы: 3 4 5"
     },
     {
      "input": "50\n60 300\n100 200",
      "expected": "Восстановить нельзя: нет копии"
     },
     {
      "input": "900\n120 600\n300 590 650 800",
      "expected": "Копия: 600\nФайлы: 3 4\nВнимание: журнала хватит только до 800"
     }
    ]
   },
   {
    "q": "Смоделируйте PgBouncer в режиме transaction. Есть k настоящих соединений. Клиент занимает соединение командой begin и освобождает командой commit. Если свободных нет, клиент ждёт в очереди и получит первое же освободившееся.\n\nВходные данные:\nПервая строка — целое число k (от 1 до 100). Вторая строка — целое число m (от 1 до 1000). Далее m строк: «begin имя» или «commit имя». Клиент делает commit, только когда соединение у него уже есть, и begin — когда у него нет ни соединения, ни места в очереди.\n\nВыходные данные:\nДля каждого клиента, которому пришлось ждать, в порядке получения соединения — строка «имя дождался». В конце — строка «клиентов: A, соединений использовано: B, наибольшая очередь: C», где A — число разных клиентов, B — наибольшее число одновременно занятых соединений.",
    "lang": "python",
    "starter": "",
    "solution": "k = int(input())\nm = int(input())\nactive = set()\nqueue = []\nclients = set()\nmax_active = 0\nmax_queue = 0\nfor _ in range(m):\n    action, name = input().split()\n    clients.add(name)\n    if action == \"begin\":\n        if len(active) < k:\n            active.add(name)\n        else:\n            queue.append(name)\n    else:\n        active.remove(name)\n        if queue:\n            lucky = queue.pop(0)\n            active.add(lucky)\n            print(lucky, \"дождался\")\n    max_active = max(max_active, len(active))\n    max_queue = max(max_queue, len(queue))\nprint(f\"клиентов: {len(clients)}, соединений использовано: {max_active}, наибольшая очередь: {max_queue}\")",
    "method": "Соединение закреплено за клиентом только от begin до commit, поэтому двух хватает на трёх и более клиентов. Короткие транзакции — главное условие: клиент, который держит begin открытым, занимает место, как и в настоящей базе.",
    "tests": [
     {
      "input": "2\n6\nbegin a\nbegin b\nbegin c\ncommit a\ncommit b\ncommit c",
      "expected": "c дождался\nклиентов: 3, соединений использовано: 2, наибольшая очередь: 1"
     },
     {
      "input": "1\n4\nbegin a\ncommit a\nbegin b\ncommit b",
      "expected": "клиентов: 2, соединений использовано: 1, наибольшая очередь: 0"
     },
     {
      "input": "1\n5\nbegin x\nbegin y\nbegin z\ncommit x\ncommit y",
      "expected": "y дождался\nz дождался\nклиентов: 3, соединений использовано: 1, наибольшая очередь: 2"
     }
    ]
   },
   {
    "q": "Повторите функцию similarity из расширения pg_trgm для одного слова. Слово переводят в нижний регистр, добавляют два пробела в начало и один в конец и берут все тройки соседних символов без повторов. Похожесть — число общих троек, делённое на число всех разных троек обоих слов.\n\nВходные данные:\nПервая строка — искомое слово. Вторая строка — от 1 до 100 слов через пробел (все слова из букв).\n\nВыходные данные:\nСлова из второй строки с похожестью не меньше 30%, по одному в строке: «слово ПРОЦЕНТ», где процент — целая часть от похожести, умноженной на 100. Порядок: по проценту по убыванию, при равенстве — в порядке ввода. Если таких нет — «ничего не найдено».",
    "lang": "python",
    "starter": "",
    "solution": "def trigrams(word):\n    text = \"  \" + word.lower() + \" \"\n    return {text[i:i + 3] for i in range(len(text) - 2)}\n\n\nwanted = trigrams(input())\nfound = []\nfor word in input().split():\n    current = trigrams(word)\n    percent = 100 * len(wanted & current) // len(wanted | current)\n    if percent >= 30:\n        found.append((word, percent))\n\nfound.sort(key=lambda pair: -pair[1])\nfor word, percent in found:\n    print(word, percent)\nif not found:\n    print(\"ничего не найдено\")",
    "method": "Пробелы по краям делают начало слова важнее середины. Одна опечатка портит три тройки, остальные совпадают. Сортировка в Python сохраняет исходный порядок равных элементов. Первый пример совпадает с результатом настоящего PostgreSQL: 0.538.",
    "tests": [
     {
      "input": "кофиварка\nЧайник Кофемолка Кофеварка",
      "expected": "Кофеварка 53"
     },
     {
      "input": "cat\nCAT car cart dog",
      "expected": "CAT 100\ncar 33"
     },
     {
      "input": "чай\nстол окно",
      "expected": "ничего не найдено"
     }
    ]
   },
   {
    "q": "Найдите самые близкие по смыслу документы, как это делает pgvector без индекса. Расстояние между векторами считается по квадратам: сумма квадратов разностей соответствующих чисел (корень на порядок не влияет).\n\nВходные данные:\nПервая строка — вектор запроса: целые числа через пробел. Вторая строка — целые числа n и k через пробел (k не больше n, n не больше 1000). Далее n строк: название документа без пробелов, затем числа его вектора через пробел (столько же, сколько в запросе).\n\nВыходные данные:\nk самых близких документов, по одному в строке: «название расстояние», где расстояние — целая сумма квадратов. Порядок: по расстоянию по возрастанию, при равенстве — по названию по алфавиту.",
    "lang": "python",
    "starter": "",
    "solution": "query = list(map(int, input().split()))\nn, k = map(int, input().split())\ndocs = []\nfor _ in range(n):\n    parts = input().split()\n    vector = list(map(int, parts[1:]))\n    distance = 0\n    for a, b in zip(query, vector):\n        distance += (a - b) ** 2\n    docs.append((distance, parts[0]))\ndocs.sort()\nfor distance, name in docs[:k]:\n    print(name, distance)",
    "method": "Это точный поиск: сравниваем запрос со всеми документами. Пары (расстояние, название) сортируются сначала по расстоянию, потом по имени. На миллионах документов так медленно, поэтому индекс hnsw проверяет лишь малую часть кандидатов и иногда ошибается.",
    "tests": [
     {
      "input": "1 0 2\n3 2\nкошки 1 1 2\nналоги 9 0 0\nсобаки 2 0 3",
      "expected": "кошки 1\nсобаки 2"
     },
     {
      "input": "0 0\n3 3\nb 3 4\na 5 0\nc 1 1",
      "expected": "c 2\na 25\nb 25"
     },
     {
      "input": "5\n1 1\nодин 7",
      "expected": "один 4"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем формат custom (-Fc) удобнее обычного SQL-файла?",
    "o": [
     "Его можно открыть и править в редакторе",
     "Из него можно выбрать таблицы и восстанавливать параллельно",
     "Он сохраняет роли всех баз сервера",
     "Он восстанавливается в любую старую версию"
    ],
    "a": 1,
    "e": "pg_restore читает оглавление копии и умеет работать в несколько потоков."
   },
   {
    "q": "Почему реплика не заменяет резервную копию?",
    "o": [
     "На реплике хранится только половина данных",
     "Ошибочное удаление сразу повторится и на ней",
     "Реплика не хранит индексы таблиц",
     "С реплики нельзя читать данные"
    ],
    "a": 1,
    "e": "Реплика спасает от поломки сервера, а от DROP TABLE спасает копия с архивом WAL."
   },
   {
    "q": "Что нужно, чтобы вернуть базу на 14:29 вчерашнего дня?",
    "o": [
     "Только файл pg_dump, сделанный сегодня",
     "Базовая копия, сделанная раньше, и архив WAL после неё",
     "Только архив журнала WAL за вчера",
     "Работающая синхронная реплика"
    ],
    "a": 1,
    "e": "Журнал проигрывают поверх физической копии до указанного recovery_target_time."
   },
   {
    "q": "Часть создана FOR VALUES FROM ('2025-01-01') TO ('2025-02-01'). Попадёт ли в неё 1 февраля?",
    "o": [
     "Нет, верхняя граница не входит",
     "Да, обе границы входят в часть",
     "Да, если нет части для февраля",
     "Нет, обе границы не входят"
    ],
    "a": 0,
    "e": "Нижняя граница включается, верхняя — нет, поэтому соседние части стыкуются без щелей."
   },
   {
    "q": "Каким должен быть первичный ключ у таблицы, разделённой по столбцу day?",
    "o": [
     "Состоять только из столбца id",
     "Отсутствовать, он запрещён",
     "Создаваться отдельно в каждой части",
     "Включать столбец day"
    ],
    "a": 3,
    "e": "Уникальность проверяется внутри части, поэтому ключ обязан содержать столбец деления."
   },
   {
    "q": "Почему в режиме transaction PgBouncer нельзя полагаться на SET без LOCAL?",
    "o": [
     "Следующая транзакция может попасть в другое соединение",
     "PgBouncer запрещает любые настройки",
     "SET действует только на реплике",
     "Настройка сбрасывает пароль роли"
    ],
    "a": 0,
    "e": "Всё, что живёт дольше транзакции, может остаться в чужом соединении."
   },
   {
    "q": "Что даёт запись LSN 0/2B0154F8?",
    "o": [
     "Номер последней транзакции в базе",
     "Время последней резервной копии",
     "Место в журнале WAL",
     "Адрес строки внутри таблицы"
    ],
    "a": 2,
    "e": "Разница двух LSN — это число байт журнала между ними."
   },
   {
    "q": "Какой индекс ускорит поиск name ILIKE '%варк%'?",
    "o": [
     "Обычный B-tree по столбцу name",
     "GIN с классом gin_trgm_ops",
     "BRIN по столбцу name",
     "Уникальный индекс по lower(name)"
    ],
    "a": 1,
    "e": "Триграммный индекс из расширения pg_trgm умеет искать подстроку в середине."
   },
   {
    "q": "Какая команда сохранит роли сервера?",
    "o": [
     "pg_dump -Fc",
     "pg_restore -l",
     "pg_dumpall --globals-only",
     "pg_basebackup -R"
    ],
    "a": 2,
    "e": "pg_dump копирует одну базу, а роли общие для всего сервера."
   },
   {
    "q": "Архив журнала заполняет диск: слот репликации указывает на давно выключенную реплику. Что происходит?",
    "o": [
     "Сервер хранит WAL, пока реплика его не прочитает",
     "Сервер сам удалит слот через сутки",
     "Реплика продолжает писать в журнал",
     "Сервер перешёл в режим только для чтения"
    ],
    "a": 0,
    "e": "Ненужный слот удаляют вручную функцией pg_drop_replication_slot, иначе место закончится."
   }
  ]
 },
 {
  "id": "pg-6-1",
  "body": "## Что мы строим\nЭто последний урок курса: соберём базу небольшого сервиса бронирования номеров — от требований до проверки перед запуском. Здесь встретятся почти все темы: ограничения, диапазоны, функции, отчёты, индексы, права. Главное — увидеть, **как принимаются решения**, а не заучить готовый код.\n\nВсе команды урока — один цельный скрипт. Выполните его по порядку в новой базе: `createdb booking`, затем `psql -d booking`.\n\n## Требования\nПрежде чем писать `CREATE TABLE`, запишите правила словами. Мы договорились с заказчиком:\n- есть номера с названием, числом мест и ценой за ночь;\n- гость оставляет имя и почту, одна почта — один гость;\n- бронь — это номер, гость, дата заезда и дата выезда;\n- в день выезда номер можно сдать следующему гостю;\n- **один номер нельзя сдать двоим на одни и те же ночи** — главное правило;\n- бронь бывает новой, оплаченной или отменённой; отменённая не мешает другим;\n- цена фиксируется в момент брони и не меняется, если номер подорожал;\n- нужны отчёты: загрузка по дням и выручка по месяцам.\n\nРядом с каждым правилом запишите, **кто его обеспечит**. Чем ближе правило к данным, тем надёжнее:\n- «почта не повторяется» — уникальный индекс;\n- «даты не пересекаются» — ограничение `EXCLUDE`;\n- «цена фиксируется» — столбец в таблице брони;\n- «отправить письмо гостю» — уже программа, базе это не нужно.\n\n## Схема\n```sql\nCREATE EXTENSION IF NOT EXISTS btree_gist;       -- равенство внутри GiST\n\nCREATE TABLE rooms (\n    id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    name  TEXT NOT NULL UNIQUE,\n    seats INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 10),\n    price INTEGER NOT NULL CHECK (price > 0)     -- тенге за ночь, целое число\n);\n\nCREATE TABLE guests (\n    id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    name  TEXT NOT NULL CHECK (trim(name) <> ''),\n    email TEXT NOT NULL,\n    extra JSONB NOT NULL DEFAULT '{}'            -- пожелания: детская кровать, поздний заезд...\n);\nCREATE UNIQUE INDEX guests_email_key ON guests (lower(email));\n```\nПочему так:\n- деньги — целое число в самых мелких единицах, никаких `real`;\n- редкие и разные пожелания лежат в `JSONB`, а то, по чему ищут, — в столбцах;\n- уникальность считается по `lower(email)`, иначе `Anna@` и `anna@` станут двумя гостями.\n\n### Таблица броней\n```sql\nCREATE TABLE bookings (\n    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    room_id    INTEGER NOT NULL REFERENCES rooms,\n    guest_id   INTEGER NOT NULL REFERENCES guests,\n    stay       DATERANGE NOT NULL,\n    status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'paid', 'cancelled')),\n    night_price INTEGER NOT NULL CHECK (night_price > 0),\n    total      INTEGER GENERATED ALWAYS AS (night_price * (upper(stay) - lower(stay))) STORED,\n    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),\n    CONSTRAINT stay_is_valid CHECK (\n        NOT isempty(stay) AND NOT lower_inf(stay) AND NOT upper_inf(stay)\n    ),\n    CONSTRAINT no_double_booking\n        EXCLUDE USING GIST (room_id WITH =, stay WITH &&) WHERE (status <> 'cancelled')\n);\n```\nВместо двух столбцов с датами — один **диапазон**. `daterange('2025-06-01', '2025-06-04')` означает ночи 1, 2 и 3 июня: день выезда не входит. Функции `lower` и `upper` возвращают границы, их разность — число ночей. База сама посчитает `total` и не даст ему разойтись с датами.\n\n`CHECK` запрещает пустой диапазон (заезд и выезд в один день) и бесконечный: `daterange('2025-06-01', NULL)` занял бы номер навсегда.\n\n## Защита от двойной брони\nНаивная программа делает так: `SELECT` — свободно ли, затем `INSERT`. Между ними есть щель: двое одновременно видят «свободно» и оба вставляют. Проверка в программе полезна для вежливого сообщения, но **гарантию** даёт только база.\n\n`no_double_booking` читается так: не может быть двух строк с одним номером и пересекающимися датами среди неотменённых. Проверим:\n```sql\nINSERT INTO rooms (name, seats, price) VALUES ('Абай', 2, 20000), ('Шолпан', 4, 35000), ('Сырдария', 2, 18000);\nINSERT INTO guests (name, email) VALUES ('Анна', 'anna@mail.kz'), ('Борис', 'boris@mail.kz');\n\nINSERT INTO bookings (room_id, guest_id, stay, night_price)\nVALUES (1, 1, daterange('2025-06-01', '2025-06-04'), 20000) RETURNING id, total;      -- 1 | 60000\n\nINSERT INTO bookings (room_id, guest_id, stay, night_price)\nVALUES (1, 2, daterange('2025-06-03', '2025-06-05'), 20000);\n-- ERROR:  conflicting key value violates exclusion constraint \"no_double_booking\"\n\nINSERT INTO bookings (room_id, guest_id, stay, night_price)\nVALUES (1, 2, daterange('2025-06-04', '2025-06-06'), 20000) RETURNING total;           -- 40000   встык можно\n```\nЕсли две такие вставки идут одновременно, вторая **подождёт** первую: при `COMMIT` первой получит ошибку, при `ROLLBACK` — вставится. Изучать блокировки для этого не пришлось.\n\n### Одна функция для брони\nЦену нельзя брать у клиента: её подменят. Пусть бронь создаёт функция:\n```sql\nCREATE FUNCTION book_room(p_room INTEGER, p_guest INTEGER, p_from DATE, p_to DATE)\nRETURNS INTEGER\nLANGUAGE plpgsql\nSECURITY DEFINER\nSET search_path = public, pg_temp\nAS $$\nDECLARE\n    v_id INTEGER;\nBEGIN\n    IF p_from >= p_to THEN\n        RAISE EXCEPTION 'Выезд должен быть позже заезда' USING ERRCODE = 'BK001';\n    END IF;\n\n    INSERT INTO bookings (room_id, guest_id, stay, night_price)\n    SELECT id, p_guest, daterange(p_from, p_to), price FROM rooms WHERE id = p_room\n    RETURNING id INTO v_id;\n\n    IF v_id IS NULL THEN\n        RAISE EXCEPTION 'Нет номера %', p_room USING ERRCODE = 'BK002';\n    END IF;\n    RETURN v_id;\nEXCEPTION\n    WHEN exclusion_violation THEN\n        RAISE EXCEPTION 'Номер % занят на эти даты', p_room USING ERRCODE = 'BK003';\nEND;\n$$;\n\nSELECT book_room(2, 1, '2025-06-29', '2025-07-02') IS NOT NULL AS ok;     -- t\nSELECT book_room(2, 2, '2025-07-01', '2025-07-03');                       -- ERROR:  Номер 2 занят на эти даты\n```\nПрограмма различает ошибки по кодам `BK001`…`BK003` и показывает понятный текст. Коды придумали мы сами: пять знаков, цифры и заглавные латинские буквы.\n\n### Поиск свободных номеров\n```sql\nSELECT r.id, r.name, r.price\nFROM rooms AS r\nWHERE r.seats >= 2\n  AND NOT EXISTS (\n      SELECT 1 FROM bookings AS b\n      WHERE b.room_id = r.id AND b.status <> 'cancelled'\n        AND b.stay && daterange('2025-06-02', '2025-06-05')\n  )\nORDER BY r.price;\n--  id |   name   | price\n-- ----+----------+-------\n--   3 | Сырдария | 18000\n--   2 | Шолпан   | 35000\n```\n\n## Отчёты\n### Загрузка по дням\nДни без броней тоже должны попасть в отчёт, поэтому начинаем не с броней, а с **календаря**:\n```sql\nSELECT d::date AS day, count(b.id) AS busy, (SELECT count(*) FROM rooms) AS rooms\nFROM generate_series(DATE '2025-06-03', DATE '2025-06-06', INTERVAL '1 day') AS d\nLEFT JOIN bookings AS b ON b.stay @> d::date AND b.status <> 'cancelled'\nGROUP BY d ORDER BY d;\n--     day     | busy | rooms\n-- ------------+------+-------\n--  2025-06-03 |    1 |     3\n--  2025-06-04 |    1 |     3\n--  2025-06-05 |    1 |     3\n--  2025-06-06 |    0 |     3\n```\nУсловие на статус стоит в `ON`, а не в `WHERE`: иначе пустой день исчез бы. Считаем `count(b.id)`, а не `count(*)`: для пустого дня нужен ноль.\n\n### Выручка по месяцам\nБронь с 29 июня по 2 июля относится к двум месяцам. Оператор `*` даёт **пересечение** диапазонов — ночи, которые попали в месяц:\n```sql\nWITH months AS (\n    SELECT daterange(m::date, (m + INTERVAL '1 month')::date) AS month\n    FROM generate_series(DATE '2025-06-01', DATE '2025-07-01', INTERVAL '1 month') AS m\n)\nSELECT lower(month) AS month,\n       sum(b.night_price * (upper(b.stay * month) - lower(b.stay * month))) AS revenue\nFROM months JOIN bookings AS b ON b.stay && month AND b.status <> 'cancelled'\nGROUP BY month ORDER BY month;\n--    month    | revenue\n-- ------------+---------\n--  2025-06-01 |  170000\n--  2025-07-01 |   35000\n```\nПроверим рукой: июнь — 60000 + 40000 + две ночи по 35000 = 170000. Каждый отчёт сверяйте с ручным расчётом на маленьких данных.\n\n## Индексы\nНе добавляйте индексы «на всякий случай» — идите от запросов:\n- «занят ли номер» — уже есть: ограничение `EXCLUDE` создало индекс GiST по `(room_id, stay)`;\n- «мои брони, новые сверху» — нужен составной индекс;\n- «неоплаченные старше часа» для автоматической отмены — подойдёт маленький частичный;\n- вход по почте — уникальный индекс по `lower(email)` уже есть.\n\n```sql\nCREATE INDEX bookings_guest_idx ON bookings (guest_id, created_at DESC);\nCREATE INDEX bookings_unpaid_idx ON bookings (created_at) WHERE status = 'new';\n\nUPDATE bookings SET status = 'cancelled'\nWHERE status = 'new' AND created_at < now() - INTERVAL '1 hour';           -- UPDATE 0\n```\nНа трёх строках план всегда покажет Seq Scan, и это нормально. Наполните базу сотней тысяч броней через `generate_series` и только потом смотрите `EXPLAIN (ANALYZE, BUFFERS)`.\n\n## Права\nПриложение не должно ни менять структуру, ни писать в `bookings` напрямую — только через функцию.\n```sql\nCREATE ROLE booking_app LOGIN PASSWORD 'change-me';\nGRANT USAGE ON SCHEMA public TO booking_app;\nGRANT SELECT ON rooms, bookings TO booking_app;\nGRANT SELECT, INSERT ON guests TO booking_app;\nREVOKE EXECUTE ON FUNCTION book_room(INTEGER, INTEGER, DATE, DATE) FROM PUBLIC;\nGRANT EXECUTE ON FUNCTION book_room(INTEGER, INTEGER, DATE, DATE) TO booking_app;\n\nSET ROLE booking_app;\nSELECT book_room(3, 2, '2025-08-01', '2025-08-03') IS NOT NULL AS ok;      -- t\nDELETE FROM bookings;                -- ERROR:  permission denied for table bookings\nRESET ROLE;\n```\nВставка прошла, хотя права `INSERT` на `bookings` у роли нет: функция помечена `SECURITY DEFINER` и работает от имени владельца. Именно поэтому в ней закреплён `search_path`, а `EXECUTE` отобран у всех остальных.\n\nЕсли гости видят свои брони через общий сервис, добавьте Row Level Security с настройкой `app.guest_id`, как в уроке о правах.\n\n## Как всё это связать с программой\n- Скрипт схемы хранится в Git как первая миграция; дальше — только новые миграции.\n- Программа подключается ролью `booking_app`, строка подключения лежит в переменной окружения.\n- Вызов из Python — обычный запрос с параметрами: `SELECT book_room(%s, %s, %s, %s)`.\n- Ошибку `BK003` показывают гостю вместе со списком свободных номеров, `40001` и `40P01` — повторяют.\n- Тест на одновременность: два соединения бронируют одни даты, успешным должен быть ровно один.\n\n## Чек-лист\nПеред запуском пройдите по списку.\n\n**Данные**\n- у каждой таблицы есть первичный ключ, у ссылок — внешние ключи;\n- обязательные столбцы — `NOT NULL`, правила — `CHECK`, `UNIQUE`, `EXCLUDE`;\n- деньги — целые или `NUMERIC`, моменты времени — `TIMESTAMPTZ`.\n\n**Скорость**\n- индексы созданы под реальные запросы и проверены на большом объёме;\n- включён `pg_stat_statements`, медленные запросы пишутся в журнал;\n- настроены `shared_buffers`, `statement_timeout` и пул соединений.\n\n**Безопасность**\n- приложение не суперпользователь и не владелец таблиц;\n- соединение шифруется, порт базы закрыт от интернета;\n- все значения передаются параметрами.\n\n**Надёжность**\n- копии делаются автоматически и хранятся в другом месте;\n- восстановление **проверено**, время записано;\n- есть наблюдение: место на диске, отставание реплики, долгие транзакции.\n\n## Куда дальше\nВы прошли путь от `SELECT 1` до защищённой базы. Чтобы закрепить: добавьте сезонные цены, лист ожидания, несколько гостиниц. Читайте официальную документацию PostgreSQL — она одна из лучших — и заметки к каждой новой версии: они выходят раз в год.\n\n## Итоги\n- Начинают с правил словами и решают, кто каждое обеспечит.\n- Диапазон с `EXCLUDE` полностью закрывает двойную бронь, даже при одновременных запросах.\n- Цена копируется в бронь, а не берётся из номера задним числом.\n- Отчёт по дням строится от календаря через `LEFT JOIN`.\n- Индексы идут от запросов, права — от минимума.\n- Готовность — это ещё и проверенная копия, наблюдение и тест на одновременность.",
  "tasks": [
   {
    "q": "Заказчик передал старые брони из таблицы Excel. Перед созданием ограничения найдите пары броней, которые конфликтуют: один номер, обе не отменены, ночи пересекаются.\n\nТаблицы:\nbookings — брони: id (целое число), room_id (целое число), date_from (текст ГГГГ-ММ-ДД, заезд), date_to (текст ГГГГ-ММ-ДД, выезд, позже заезда), status (текст: new, paid или cancelled).\n\nВыходные данные:\nСтолбцы: room_id, id первой брони, id второй брони; первый id меньше второго. Каждая пара один раз. День выезда свободен: бронь до 5 числа и бронь с 5 числа не конфликтуют. Порядок: по room_id, первому id, второму id. В каждом примере есть хотя бы одна пара.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT a.room_id, a.id AS first_id, b.id AS second_id\nFROM bookings AS a\nJOIN bookings AS b\n  ON b.room_id = a.room_id\n AND a.id < b.id\n AND a.date_from < b.date_to\n AND b.date_from < a.date_to\nWHERE a.status <> 'cancelled' AND b.status <> 'cancelled'\nORDER BY a.room_id, a.id, b.id;",
    "method": "Два промежутка пересекаются, если каждый начинается раньше, чем заканчивается другой. Строгое сравнение разрешает брони встык. Условие a.id < b.id убирает повторы и сравнение брони с самой собой. Даты в виде ГГГГ-ММ-ДД правильно сравниваются и как текст.",
    "tests": [
     {
      "setup": "CREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, status TEXT);\nINSERT INTO bookings VALUES (1, 1, '2025-06-01', '2025-06-05', 'paid'), (2, 1, '2025-06-04', '2025-06-08', 'new'), (3, 1, '2025-06-08', '2025-06-10', 'new'), (4, 2, '2025-06-01', '2025-06-30', 'paid'), (5, 2, '2025-06-10', '2025-06-12', 'cancelled'), (6, 2, '2025-06-20', '2025-06-21', 'new');",
      "expected": "1|1|2\n2|4|6"
     },
     {
      "setup": "CREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, status TEXT);\nINSERT INTO bookings VALUES (10, 3, '2025-01-05', '2025-01-07', 'new'), (11, 3, '2025-01-01', '2025-01-06', 'new'), (12, 3, '2025-01-05', '2025-01-06', 'paid');",
      "expected": "3|10|11\n3|10|12\n3|11|12"
     },
     {
      "setup": "CREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, status TEXT);\nINSERT INTO bookings VALUES (1, 1, '2025-02-01', '2025-02-03', 'new'), (2, 2, '2025-02-01', '2025-02-03', 'new'), (3, 2, '2025-02-02', '2025-02-04', 'new');",
      "expected": "2|2|3"
     }
    ]
   },
   {
    "q": "Посчитайте стоимость проживания. Ночи с пятницы на субботу и с субботы на воскресенье стоят на 20% дороже обычных. Ночь относится к тому дню, когда она начинается.\n\nВходные данные:\nТри строки: дата заезда и дата выезда в виде ГГГГ-ММ-ДД и целое число — цена обычной ночи (кратна 5, от 5 до 1000000).\n\nВыходные данные:\nЕсли выезд не позже заезда — строка «Ошибка: неверные даты». Иначе строка «ночей: N, к оплате: X», где X — целое число.",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import date, timedelta\n\nstart = date.fromisoformat(input())\nend = date.fromisoformat(input())\nprice = int(input())\n\nif end <= start:\n    print(\"Ошибка: неверные даты\")\nelse:\n    total = 0\n    nights = 0\n    day = start\n    while day < end:\n        if day.weekday() in (4, 5):\n            total += price * 6 // 5\n        else:\n            total += price\n        nights += 1\n        day += timedelta(days=1)\n    print(f\"ночей: {nights}, к оплате: {total}\")",
    "method": "Метод weekday() считает с понедельника, поэтому пятница — 4, суббота — 5. День выезда в цикл не входит, как и в диапазон daterange. Цена кратна пяти, поэтому умножение на 6/5 даёт целое число и дробные деньги не нужны. Первый пример: 5 июня 2025 года — четверг.",
    "tests": [
     {
      "input": "2025-06-05\n2025-06-09\n10000",
      "expected": "ночей: 4, к оплате: 44000"
     },
     {
      "input": "2025-06-09\n2025-06-09\n10000",
      "expected": "Ошибка: неверные даты"
     },
     {
      "input": "2025-06-30\n2025-07-02\n5000",
      "expected": "ночей: 2, к оплате: 10000"
     }
    ]
   },
   {
    "q": "Найдите номера, свободные на весь период поездки и достаточно большие для компании.\n\nТаблицы:\nrooms — номера: id (целое число), name (текст), seats (целое число мест), price (целое число, цена за ночь).\nbookings — брони: id, room_id (целые числа), date_from и date_to (текст ГГГГ-ММ-ДД, день выезда свободен), status (текст: new, paid или cancelled).\ntrip — одна строка: date_from, date_to (текст ГГГГ-ММ-ДД), people (целое число).\n\nВыходные данные:\nСтолбцы: name, price. Только подходящие номера, на которые нет неотменённых броней, пересекающихся с поездкой. Порядок: по цене, затем по name. В каждом примере есть хотя бы один такой номер.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT r.name, r.price\nFROM rooms AS r\nJOIN trip AS t ON r.seats >= t.people\nWHERE NOT EXISTS (\n    SELECT 1\n    FROM bookings AS b\n    WHERE b.room_id = r.id\n      AND b.status <> 'cancelled'\n      AND b.date_from < t.date_to\n      AND t.date_from < b.date_to\n)\nORDER BY r.price, r.name;",
    "method": "Ищем не свободные даты, а отсутствие мешающей брони: NOT EXISTS точно выражает эту мысль. Номер вообще без броней тоже подходит. В настоящей базе пересечение запишут короче, через диапазоны и оператор &&, и сработает индекс GiST.",
    "tests": [
     {
      "setup": "CREATE TABLE rooms (id INTEGER PRIMARY KEY, name TEXT, seats INTEGER, price INTEGER);\nCREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, status TEXT);\nCREATE TABLE trip (date_from TEXT, date_to TEXT, people INTEGER);\nINSERT INTO rooms VALUES (1, 'Абай', 2, 20000), (2, 'Шолпан', 4, 35000), (3, 'Сырдария', 2, 18000), (4, 'Мини', 1, 9000);\nINSERT INTO bookings VALUES (1, 1, '2025-06-01', '2025-06-04', 'paid'), (2, 3, '2025-06-01', '2025-06-10', 'cancelled'), (3, 2, '2025-06-05', '2025-06-07', 'new');\nINSERT INTO trip VALUES ('2025-06-03', '2025-06-05', 2);",
      "expected": "Сырдария|18000\nШолпан|35000"
     },
     {
      "setup": "CREATE TABLE rooms (id INTEGER PRIMARY KEY, name TEXT, seats INTEGER, price INTEGER);\nCREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, status TEXT);\nCREATE TABLE trip (date_from TEXT, date_to TEXT, people INTEGER);\nINSERT INTO rooms VALUES (1, 'А', 3, 100), (2, 'Б', 3, 100);\nINSERT INTO trip VALUES ('2025-01-01', '2025-01-02', 3);",
      "expected": "А|100\nБ|100"
     },
     {
      "setup": "CREATE TABLE rooms (id INTEGER PRIMARY KEY, name TEXT, seats INTEGER, price INTEGER);\nCREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, status TEXT);\nCREATE TABLE trip (date_from TEXT, date_to TEXT, people INTEGER);\nINSERT INTO rooms VALUES (1, 'Луна', 2, 500), (2, 'Марс', 2, 300);\nINSERT INTO bookings VALUES (1, 2, '2025-03-01', '2025-03-31', 'paid'), (2, 1, '2025-03-01', '2025-03-10', 'paid'), (3, 1, '2025-03-12', '2025-03-15', 'paid');\nINSERT INTO trip VALUES ('2025-03-10', '2025-03-12', 1);",
      "expected": "Луна|500"
     }
    ]
   },
   {
    "q": "Таблица bookings уже создана, конфликтов в данных нет. Добавьте главное правило сервиса.\n\nЧто нужно написать:\nОдну команду ALTER TABLE: добавить таблице bookings ограничение no_double_booking типа EXCLUDE методом GiST — запрещены две строки с одинаковым room_id и пересекающимися диапазонами stay. Отменённые брони (status равен cancelled) учитываться не должны. Расширение btree_gist установлено.",
    "lang": "text",
    "starter": "",
    "solution": "ALTER TABLE bookings ADD CONSTRAINT no_double_booking\nEXCLUDE USING GIST (room_id WITH =, stay WITH &&) WHERE (status <> 'cancelled');",
    "method": "Это та же конструкция, что и в CREATE TABLE, только с ADD CONSTRAINT. Условие WHERE в скобках делает ограничение частичным: отменённая бронь освобождает даты. Если в таблице уже есть конфликты, команда закончится ошибкой, поэтому их ищут заранее.",
    "tests": [
     {
      "check": "has(/^\\s*alter\\s+table\\s+(only\\s+)?(public\\.)?bookings\\s+add\\s+constraint\\s+no_double_booking\\s+exclude\\s/i)",
      "label": "К bookings добавляется ограничение no_double_booking"
     },
     {
      "check": "has(/\\sexclude\\s+using\\s+gist\\s*\\(\\s*(room_id\\s+with\\s*=\\s*,\\s*stay\\s+with\\s*&&|stay\\s+with\\s*&&\\s*,\\s*room_id\\s+with\\s*=)\\s*\\)/i)",
      "label": "EXCLUDE USING GIST по номеру и диапазону"
     },
     {
      "check": "has(/\\)\\s*where\\s*\\(\\s*\\(?\\s*(status\\s*(<>|!=)\\s*'cancelled'(::text)?|status\\s+in\\s*\\(\\s*('new'\\s*,\\s*'paid'|'paid'\\s*,\\s*'new')\\s*\\)|not\\s*\\(?\\s*status\\s*=\\s*'cancelled'\\s*\\)?|status\\s+is\\s+distinct\\s+from\\s+'cancelled')\\s*\\)?\\s*\\)\\s*;?\\s*$/i)",
      "label": "Отменённые брони не учитываются"
     }
    ]
   },
   {
    "q": "Постройте отчёт о загрузке по дням. Дни без гостей тоже должны быть в отчёте.\n\nТаблицы:\ncalendar — дни отчёта: day (текст ГГГГ-ММ-ДД, без повторов).\nrooms — номера: id (целое число), name (текст); есть хотя бы один.\nbookings — брони: id, room_id (целые числа), date_from, date_to (текст ГГГГ-ММ-ДД, ночь выезда не занята), status (текст: new, paid или cancelled). Двойных броней нет.\n\nВыходные данные:\nСтолбцы: day, число занятых номеров, процент загрузки (целая часть от занятые * 100 / все номера). Отменённые брони не считаются. Порядок: по day.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT c.day,\n       COUNT(b.id) AS busy,\n       COUNT(b.id) * 100 / (SELECT COUNT(*) FROM rooms) AS percent\nFROM calendar AS c\nLEFT JOIN bookings AS b\n  ON b.date_from <= c.day\n AND b.date_to > c.day\n AND b.status <> 'cancelled'\nGROUP BY c.day\nORDER BY c.day;",
    "method": "Основа отчёта — календарь, к нему присоединяются брони. Условие на статус стоит в ON: в WHERE оно убрало бы пустые дни. COUNT(b.id) не считает NULL и для пустого дня даёт ноль. День заезда входит (<=), день выезда — нет (>).",
    "tests": [
     {
      "setup": "CREATE TABLE calendar (day TEXT);\nCREATE TABLE rooms (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, status TEXT);\nINSERT INTO calendar VALUES ('2025-06-01'), ('2025-06-02'), ('2025-06-03'), ('2025-06-04');\nINSERT INTO rooms VALUES (1, 'A'), (2, 'B'), (3, 'C');\nINSERT INTO bookings VALUES (1, 1, '2025-06-01', '2025-06-03', 'paid'), (2, 2, '2025-06-02', '2025-06-04', 'new'), (3, 3, '2025-06-01', '2025-06-10', 'cancelled');",
      "expected": "2025-06-01|1|33\n2025-06-02|2|66\n2025-06-03|1|33\n2025-06-04|0|0"
     },
     {
      "setup": "CREATE TABLE calendar (day TEXT);\nCREATE TABLE rooms (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, status TEXT);\nINSERT INTO calendar VALUES ('2025-01-02'), ('2025-01-01');\nINSERT INTO rooms VALUES (1, 'A');",
      "expected": "2025-01-01|0|0\n2025-01-02|0|0"
     },
     {
      "setup": "CREATE TABLE calendar (day TEXT);\nCREATE TABLE rooms (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, status TEXT);\nINSERT INTO calendar VALUES ('2025-05-31'), ('2025-06-01');\nINSERT INTO rooms VALUES (1, 'A'), (2, 'B');\nINSERT INTO bookings VALUES (1, 1, '2025-05-01', '2025-06-01', 'paid'), (2, 2, '2025-05-31', '2025-06-02', 'paid');",
      "expected": "2025-05-31|2|100\n2025-06-01|1|50"
     }
    ]
   },
   {
    "q": "Функция book_room работает с правами владельца (SECURITY DEFINER), а по умолчанию вызывать её может кто угодно. Закройте её для всех, кроме приложения.\n\nЧто нужно написать:\nДве команды по порядку, каждая с точкой с запятой: отобрать право EXECUTE на функцию book_room(INTEGER, INTEGER, DATE, DATE) у PUBLIC; выдать это право роли booking_app.",
    "lang": "text",
    "starter": "",
    "solution": "REVOKE EXECUTE ON FUNCTION book_room(INTEGER, INTEGER, DATE, DATE) FROM PUBLIC;\nGRANT EXECUTE ON FUNCTION book_room(INTEGER, INTEGER, DATE, DATE) TO booking_app;",
    "method": "У новых функций право EXECUTE есть у PUBLIC, то есть у всех ролей. Для функции с чужими правами это опасно. Типы аргументов указывают, потому что функций с одним именем может быть несколько. Лучше всего создавать функцию и менять права в одной транзакции.",
    "tests": [
     {
      "check": "has(/^\\s*revoke\\s+(execute|all(\\s+privileges)?)\\s+on\\s+function\\s+(public\\.)?book_room\\s*(\\(\\s*(integer|int4?)\\s*,\\s*(integer|int4?)\\s*,\\s*date\\s*,\\s*date\\s*\\)\\s*)?from\\s+public\\s*;/i)",
      "label": "Право отбирается у PUBLIC"
     },
     {
      "check": "has(/;\\s*grant\\s+(execute|all(\\s+privileges)?)\\s+on\\s+function\\s+(public\\.)?book_room\\s*(\\(\\s*(integer|int4?)\\s*,\\s*(integer|int4?)\\s*,\\s*date\\s*,\\s*date\\s*\\)\\s*)?to\\s+booking_app\\s*;?\\s*$/i)",
      "label": "Затем право выдаётся роли booking_app"
     },
     {
      "check": "has(/book_room/i)&&!has(/grant[^;]*\\sto\\s+[^;]*\\bpublic\\s*[,;]/i)",
      "label": "Больше никому право не выдаётся"
     }
    ]
   },
   {
    "q": "Создайте бронь одной командой: строка вставляется, только если номер существует и свободен. Цена за ночь копируется из номера.\n\nТаблицы:\nrooms — номера: id (целое число), price (целое число).\nbookings — брони: id (целое число, первичный ключ; если не указать, база выдаст следующий номер), room_id (целое число), date_from, date_to (текст ГГГГ-ММ-ДД, день выезда свободен), night_price (целое число), status (текст: new, paid или cancelled).\nrequest — одна строка: room_id (целое число), date_from, date_to (текст ГГГГ-ММ-ДД).\n\nВыходные данные:\nПоследний запрос выводит все брони: id, room_id, date_from, date_to, night_price, status. Порядок: по id. Новая бронь получает статус new.",
    "lang": "sql",
    "starter": "",
    "solution": "INSERT INTO bookings (room_id, date_from, date_to, night_price, status)\nSELECT r.id, q.date_from, q.date_to, r.price, 'new'\nFROM request AS q\nJOIN rooms AS r ON r.id = q.room_id\nWHERE NOT EXISTS (\n    SELECT 1\n    FROM bookings AS b\n    WHERE b.room_id = r.id\n      AND b.status <> 'cancelled'\n      AND b.date_from < q.date_to\n      AND q.date_from < b.date_to\n);\nSELECT id, room_id, date_from, date_to, night_price, status\nFROM bookings\nORDER BY id;",
    "method": "INSERT ... SELECT вставит ноль строк, если номера нет или даты заняты. Число вставленных строк подскажет программе результат. При одновременных запросах одной этой проверки в PostgreSQL мало: обе команды могут не увидеть друг друга. Поэтому гарантией остаётся EXCLUDE, а проверка даёт вежливый отказ без ошибки.",
    "tests": [
     {
      "setup": "CREATE TABLE rooms (id INTEGER PRIMARY KEY, price INTEGER);\nCREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, night_price INTEGER, status TEXT);\nCREATE TABLE request (room_id INTEGER, date_from TEXT, date_to TEXT);\nINSERT INTO rooms VALUES (1, 20000);\nINSERT INTO bookings VALUES (1, 1, '2025-06-01', '2025-06-04', 15000, 'paid');\nINSERT INTO request VALUES (1, '2025-06-04', '2025-06-06');",
      "expected": "1|1|2025-06-01|2025-06-04|15000|paid\n2|1|2025-06-04|2025-06-06|20000|new"
     },
     {
      "setup": "CREATE TABLE rooms (id INTEGER PRIMARY KEY, price INTEGER);\nCREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, night_price INTEGER, status TEXT);\nCREATE TABLE request (room_id INTEGER, date_from TEXT, date_to TEXT);\nINSERT INTO rooms VALUES (1, 20000);\nINSERT INTO bookings VALUES (1, 1, '2025-06-01', '2025-06-04', 15000, 'paid');\nINSERT INTO request VALUES (1, '2025-06-03', '2025-06-06');",
      "expected": "1|1|2025-06-01|2025-06-04|15000|paid"
     },
     {
      "setup": "CREATE TABLE rooms (id INTEGER PRIMARY KEY, price INTEGER);\nCREATE TABLE bookings (id INTEGER PRIMARY KEY, room_id INTEGER, date_from TEXT, date_to TEXT, night_price INTEGER, status TEXT);\nCREATE TABLE request (room_id INTEGER, date_from TEXT, date_to TEXT);\nINSERT INTO rooms VALUES (2, 9000);\nINSERT INTO bookings VALUES (5, 2, '2025-06-01', '2025-06-30', 9000, 'cancelled');\nINSERT INTO request VALUES (2, '2025-06-10', '2025-06-11');",
      "expected": "5|2|2025-06-01|2025-06-30|9000|cancelled\n6|2|2025-06-10|2025-06-11|9000|new"
     }
    ]
   },
   {
    "q": "Найдите свободные окна номера внутри периода, чтобы предложить гостю ближайшие даты.\n\nВходные данные:\nПервая строка — два целых числа через пробел: первый день периода и день, на котором период заканчивается (не входит). Вторая строка — целое число n (от 0 до 100). Далее n строк «заезд выезд» — целые номера дней, день выезда свободен. Брони могут идти в любом порядке, выходить за период и даже накладываться друг на друга.\n\nВыходные данные:\nСвободные окна по порядку, каждое на своей строке: «начало конец» (конец не входит). Если свободных дней нет — «нет мест».",
    "lang": "python",
    "starter": "",
    "solution": "start, end = map(int, input().split())\nn = int(input())\nbookings = []\nfor _ in range(n):\n    first, last = map(int, input().split())\n    bookings.append((first, last))\nbookings.sort()\n\nwindows = []\nfree_from = start\nfor first, last in bookings:\n    if first >= end:\n        break\n    if first > free_from:\n        windows.append((free_from, first))\n    free_from = max(free_from, last)\nif free_from < end:\n    windows.append((free_from, end))\n\nfor a, b in windows:\n    print(a, b)\nif not windows:\n    print(\"нет мест\")",
    "method": "После сортировки по заезду достаточно одного прохода: free_from — день, с которого номер точно свободен от уже просмотренных броней. Функция max нужна для вложенных броней: короткая внутри длинной не должна сдвигать границу назад.",
    "tests": [
     {
      "input": "1 31\n3\n10 15\n5 8\n15 20",
      "expected": "1 5\n8 10\n20 31"
     },
     {
      "input": "1 10\n2\n1 9\n3 5",
      "expected": "9 10"
     },
     {
      "input": "10 20\n2\n1 12\n12 25",
      "expected": "нет мест"
     }
    ]
   },
   {
    "q": "Смоделируйте работу сервиса с неоплаченными бронями. Новая бронь удерживает номер 60 минут; если её не оплатили, она отменяется сама. Оплаченная действует всегда.\n\nВходные данные:\nПервая строка — целое число k (от 1 до 500). Далее k событий по порядку времени, время — целые минуты:\n«время book имя номер заезд выезд» — попытка брони (заезд и выезд — целые номера дней, день выезда свободен; имена не повторяются);\n«время pay имя» — оплата.\nНеоплаченная бронь, созданная в минуту t, действует до минуты t + 60, не включая её.\n\nВыходные данные:\nДля каждого события одна строка. Для book: «имя: принято» или «имя: занято». Для pay: «имя: оплачено», если бронь ещё действует и не оплачена; иначе «имя: нельзя оплатить».",
    "lang": "python",
    "starter": "",
    "solution": "k = int(input())\nbookings = {}\n\n\ndef is_active(booking, now):\n    return booking[\"paid\"] or now < booking[\"created\"] + 60\n\n\nfor _ in range(k):\n    event = input().split()\n    now = int(event[0])\n    name = event[2]\n    if event[1] == \"book\":\n        room = event[3]\n        first, last = int(event[4]), int(event[5])\n        busy = False\n        for other in bookings.values():\n            if (other[\"room\"] == room and is_active(other, now)\n                    and other[\"first\"] < last and first < other[\"last\"]):\n                busy = True\n        if busy:\n            print(f\"{name}: занято\")\n        else:\n            bookings[name] = {\"room\": room, \"first\": first, \"last\": last,\n                              \"created\": now, \"paid\": False}\n            print(f\"{name}: принято\")\n    else:\n        booking = bookings.get(name)\n        if booking and is_active(booking, now) and not booking[\"paid\"]:\n            booking[\"paid\"] = True\n            print(f\"{name}: оплачено\")\n        else:\n            print(f\"{name}: нельзя оплатить\")",
    "method": "Бронь не нужно удалять ровно через час: достаточно при каждой проверке смотреть, действует ли она. В базе условие со временем нельзя положить в EXCLUDE, потому что now() меняется. Поэтому просроченные брони переводят в cancelled отдельной командой: перед новой бронью и по расписанию.",
    "tests": [
     {
      "input": "5\n0 book anna 1 5 8\n30 book boris 1 7 9\n59 pay anna\n70 book vera 1 7 9\n80 book gleb 1 8 9",
      "expected": "anna: принято\nboris: занято\nanna: оплачено\nvera: занято\ngleb: принято"
     },
     {
      "input": "3\n0 book anna 1 5 8\n60 book boris 1 5 8\n61 pay anna",
      "expected": "anna: принято\nboris: принято\nanna: нельзя оплатить"
     },
     {
      "input": "4\n10 book a 1 1 3\n11 book b 2 1 3\n12 pay b\n13 pay b",
      "expected": "a: принято\nb: принято\nb: оплачено\nb: нельзя оплатить"
     }
    ]
   },
   {
    "q": "Соберите проект целиком на настоящем PostgreSQL и проверьте его под нагрузкой. Задача без автопроверки: в браузере нет сервера.\n\nЧто сделать:\n1) Создайте базу и выполните скрипт из урока: схему, функцию book_room, индексы, роль booking_app.\n2) Добавьте функцию cancel_booking(p_id INTEGER): она переводит бронь в cancelled и вызывает исключение, если брони нет или она уже отменена.\n3) Проверьте одновременность: откройте два окна psql, в обоих выполните BEGIN и вызов book_room на одни и те же даты, затем COMMIT в первом.\n4) Вставьте 200 номеров и по 100 броней встык на каждый с помощью generate_series, выполните ANALYZE и посмотрите план поиска брони по номеру и датам.\n5) Сделайте копию pg_dump, восстановите её в другую базу и сравните число броней.\n\nРезультат:\nВторое окно ждёт первое и после COMMIT получает ошибку «Номер занят». После отмены брони даты снова можно занять. План показывает использование индекса no_double_booking. Число броней в копии совпадает с исходным.",
    "lang": "sql",
    "starter": "",
    "check": false,
    "solution": "-- 2) отмена брони\nCREATE FUNCTION cancel_booking(p_id INTEGER) RETURNS void\nLANGUAGE plpgsql\nSECURITY DEFINER\nSET search_path = public, pg_temp\nAS $$\nBEGIN\n    UPDATE bookings SET status = 'cancelled'\n    WHERE id = p_id AND status <> 'cancelled';\n    IF NOT FOUND THEN\n        RAISE EXCEPTION 'Бронь % не найдена или уже отменена', p_id USING ERRCODE = 'BK004';\n    END IF;\nEND;\n$$;\nREVOKE EXECUTE ON FUNCTION cancel_booking(INTEGER) FROM PUBLIC;\nGRANT EXECUTE ON FUNCTION cancel_booking(INTEGER) TO booking_app;\n\n-- 3) в двух окнах psql по очереди:\n-- BEGIN;\n-- SELECT book_room(3, 1, '2025-09-01', '2025-09-05');\n-- COMMIT;\n\n-- 4) тестовые данные: 200 номеров, по 100 броней на каждый\nINSERT INTO rooms (name, seats, price)\nSELECT 'Тест ' || n, 2, 10000 FROM generate_series(1, 200) AS n;\n\nINSERT INTO bookings (room_id, guest_id, stay, night_price, status)\nSELECT r.id, 1,\n       daterange(DATE '2026-01-01' + k * 3, DATE '2026-01-01' + k * 3 + 3),\n       r.price, 'paid'\nFROM rooms AS r CROSS JOIN generate_series(0, 99) AS k\nWHERE r.name LIKE 'Тест %';\nANALYZE bookings;\n\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT id FROM bookings\nWHERE room_id = 100 AND status <> 'cancelled'\n  AND stay && daterange('2026-02-01', '2026-02-05');\n\n-- 5) в терминале:\n-- pg_dump -d booking -Fc -f booking.dump\n-- createdb booking_check\n-- pg_restore -d booking_check --no-owner booking.dump\n-- psql -d booking_check -c \"SELECT count(*) FROM bookings\"",
    "method": "Функция отмены проверяет и меняет бронь одной командой, а FOUND сообщает, нашлась ли строка. Условие status <> 'cancelled' в запросе должно повторять условие ограничения, иначе частичный индекс не подойдёт. Ожидание во втором окне — это работа EXCLUDE: база не может ответить, пока не известна судьба первой транзакции. Сравнение копии с исходной базой — тот самый шаг, который чаще всего пропускают."
   }
  ],
  "quiz": [
   {
    "q": "Почему проверка SELECT «номер свободен?» перед INSERT не защищает от двойной брони?",
    "o": [
     "SELECT не умеет сравнивать даты",
     "Между SELECT и INSERT может вклиниться другой запрос",
     "INSERT отменяет результат предыдущего SELECT",
     "SELECT читает данные только с реплики"
    ],
    "a": 1,
    "e": "Двое одновременно увидят, что номер свободен. Гарантию даёт ограничение EXCLUDE."
   },
   {
    "q": "Зачем хранить night_price в брони, если цена есть в таблице номеров?",
    "o": [
     "Чтобы запросы не использовали индексы",
     "Потому что внешний ключ этого требует",
     "Чтобы старые брони не изменились при новой цене",
     "Чтобы гость мог сам назначить цену"
    ],
    "a": 2,
    "e": "Бронь фиксирует условия на момент заключения, это не лишнее дублирование."
   },
   {
    "q": "Что означает daterange('2025-06-01', '2025-06-04')?",
    "o": [
     "Четыре ночи, включая ночь на 5 июня",
     "Только 1 и 4 июня",
     "Дни между датами, без 1 июня",
     "Дни 1, 2 и 3 июня, 4 июня не входит"
    ],
    "a": 3,
    "e": "По умолчанию нижняя граница входит, верхняя — нет. Поэтому брони встык не конфликтуют."
   },
   {
    "q": "Зачем в EXCLUDE добавлено WHERE (status <> 'cancelled')?",
    "o": [
     "Чтобы ускорить вставку новых гостей",
     "Чтобы отменённая бронь освобождала даты",
     "Чтобы запретить отмену оплаченных броней",
     "Чтобы отчёты не видели отменённых броней"
    ],
    "a": 1,
    "e": "Ограничение проверяет только строки, подходящие под условие."
   },
   {
    "q": "Почему отчёт о загрузке начинается с календаря, а не с таблицы броней?",
    "o": [
     "Таблица броней не хранит даты",
     "По календарю быстрее работает GROUP BY",
     "Иначе дни без броней не попадут в результат",
     "Иначе нельзя применить COUNT"
    ],
    "a": 2,
    "e": "К полному списку дней брони присоединяют через LEFT JOIN, и пустые дни получают ноль."
   },
   {
    "q": "Как посчитать ночи брони, попавшие в июнь?",
    "o": [
     "Разделить все ночи брони поровну между месяцами",
     "Взять месяц даты заезда",
     "Пересечь диапазон брони с диапазоном июня оператором *",
     "Посчитать брони, у которых выезд в июне"
    ],
    "a": 2,
    "e": "Длина пересечения и есть число ночей в месяце."
   },
   {
    "q": "Почему book_room сама читает цену из таблицы rooms?",
    "o": [
     "Функция не может принимать числа",
     "Цену, присланную клиентом, можно подменить",
     "Так запрос выполняется без транзакции",
     "Иначе не сработает ограничение EXCLUDE"
    ],
    "a": 1,
    "e": "Значениям, от которых зависят деньги, нельзя доверять, если они пришли снаружи."
   },
   {
    "q": "Нужен ли отдельный индекс для проверки пересечений по номеру и датам?",
    "o": [
     "Да, обычный B-tree по stay",
     "Да, индекс BRIN по room_id",
     "Нет, ограничение EXCLUDE уже создало индекс GiST",
     "Нет, для диапазонов индексы не работают"
    ],
    "a": 2,
    "e": "EXCLUDE, как и UNIQUE, держится на индексе, и запросы могут им пользоваться."
   },
   {
    "q": "Что доказывает, что резервные копии действительно работают?",
    "o": [
     "Файл копии появляется каждую ночь",
     "Размер файла копии растёт",
     "Команда pg_dump завершилась быстро",
     "Копию восстановили и сверили данные"
    ],
    "a": 3,
    "e": "Повреждённую или неполную копию можно обнаружить только восстановлением."
   },
   {
    "q": "Какое правило лучше оставить программе, а не базе?",
    "o": [
     "Почта гостя не повторяется",
     "После оплаты гостю уходит письмо",
     "Цена номера больше нуля",
     "Бронь ссылается на существующий номер"
    ],
    "a": 1,
    "e": "База отвечает за целостность данных, а внешние действия — дело программы."
   }
  ]
 }
]);
