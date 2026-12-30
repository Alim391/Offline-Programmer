addLessons("docker", [
 {
  "id": "dk-6-1",
  "body": "## Зачем нужен Compose\nНастоящее приложение — это несколько контейнеров: сайт, сервер, база, кеш. Запускать их руками неудобно:\n```bash\ndocker network create shop\ndocker run -d --name db --network shop -e POSTGRES_PASSWORD=secret -v pgdata:/var/lib/postgresql/data postgres:16-alpine\ndocker run -d --name api --network shop -p 8000:8000 -e DATABASE_URL=... myapi:1.0\n```\nЭти команды нужно помнить, выполнять по порядку и передавать коллегам. **Docker Compose** решает задачу иначе: вы один раз описываете всё в файле `compose.yaml`, а потом запускаете одной командой `docker compose up`.\n\nCompose уже есть в Docker Desktop, а на Linux ставится пакетом `docker-compose-plugin`. Старая отдельная программа `docker-compose` (с дефисом) больше не развивается, пишите `docker compose` с пробелом.\n\n## YAML за пять минут\nФайл написан на языке **YAML**. Он описывает данные отступами:\n```yaml\n# комментарий\nname: Анна            # ключ: значение, после двоеточия пробел\nage: 30\naddress:              # вложенные данные сдвинуты вправо\n  city: Душанбе\n  street: Рудаки\nhobbies:              # список: каждый пункт с дефиса\n  - музыка\n  - шахматы\ncolors: [red, green]  # короткая запись списка\n```\nПравила, о которые спотыкаются новички:\n- отступы делают **пробелами**, обычно по два. Табуляция запрещена;\n- пункты одного уровня стоят на одной вертикали;\n- после двоеточия и после дефиса нужен пробел;\n- строки с особыми знаками берут в кавычки: `\"8080:80\"`, `\"yes\"`, `\"#1\"`.\n\n> Порты всегда пишите в кавычках. Без них YAML может прочитать запись вида 22:22 как число в шестидесятеричной системе.\n\n## Первый файл\nСоздайте папку `mysite`, в ней файл `compose.yaml`:\n```yaml\nservices:\n  web:\n    image: nginx:1.27-alpine\n    ports:\n      - \"8080:80\"\n    volumes:\n      - ./html:/usr/share/nginx/html:ro\n```\nЗапустите в этой папке:\n```bash\ndocker compose up -d\n```\nЭто то же самое, что `docker run -d -p 8080:80 -v ./html:... nginx:1.27-alpine`, только записано в файл.\n\n- `services` — список **сервисов**. Сервис — это описание контейнера;\n- `web` — имя сервиса, его придумываете вы;\n- остальное — знакомые параметры `docker run`.\n\nВ старых примерах первой строкой стоит `version: \"3.8\"`. Она больше не нужна, Compose её игнорирует и предупреждает об этом.\n\n## Соответствие с docker run\n```text\ndocker run               compose.yaml\nобраз                    image: nginx:1.27-alpine\n-p 8080:80               ports: [\"8080:80\"]\n-v data:/data            volumes: [\"data:/data\"]\n-e KEY=value             environment:  KEY: value\n--restart unless-stopped restart: unless-stopped\nкоманда после образа     command: [\"python\", \"app.py\"]\n--entrypoint             entrypoint:\n-u 1000                  user: \"1000\"\n-w /app                  working_dir: /app\n```\n\n### environment: две формы записи\n```yaml\nenvironment:\n  APP_ENV: production\n  DEBUG: \"false\"\n```\nили списком:\n```yaml\nenvironment:\n  - APP_ENV=production\n  - DEBUG=false\n```\nОбе верны, но смешивать их в одном сервисе нельзя. В первой форме слова `true`, `false`, `yes`, `no` берите в кавычки.\n\n## Приложение и база\n```yaml\nservices:\n  api:\n    build: .\n    ports:\n      - \"8000:8000\"\n    environment:\n      DATABASE_URL: postgresql://shop:secret@db:5432/shop\n    depends_on:\n      - db\n\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_USER: shop\n      POSTGRES_PASSWORD: secret\n      POSTGRES_DB: shop\n    volumes:\n      - pgdata:/var/lib/postgresql/data\n\nvolumes:\n  pgdata:\n```\nРазберём новое.\n\n**`build: .`** — собрать образ из `Dockerfile` в текущей папке. Если нужно подробнее:\n```yaml\nbuild:\n  context: ./api\n  dockerfile: Dockerfile.dev\n  target: dev\n  args:\n    APP_VERSION: \"1.0\"\n```\nМожно указать вместе `build` и `image`, тогда собранный образ получит это имя.\n\n**`depends_on`** — сначала запустить `db`, потом `api`. Это порядок запуска контейнеров, а не ожидание готовности. Как дождаться базы, разберём в следующем уроке.\n\n**`volumes` внизу файла** — список именованных томов проекта. Если сервис использует именованный том, его **обязательно** объявляют здесь. Пустое значение после двоеточия — это нормально, значит «настройки по умолчанию». Папки компьютера (`./html`) объявлять не нужно.\n\n## Сеть появляется сама\nОбратите внимание на адрес базы: `db:5432`. Мы нигде не создавали сеть! Compose сам создаёт общую сеть проекта, и сервисы видят друг друга **по именам сервисов**. Поэтому `ports` у базы не нужен.\n\nСвои сети описывают, когда нужна изоляция:\n```yaml\nservices:\n  web:\n    image: nginx:1.27-alpine\n    networks: [front]\n  api:\n    build: .\n    networks: [front, back]\n  db:\n    image: postgres:16-alpine\n    networks: [back]\n\nnetworks:\n  front:\n  back:\n    internal: true\n```\n\n## Главные команды\nВсе выполняются в папке с файлом:\n```bash\ndocker compose up -d            # создать и запустить всё в фоне\ndocker compose up -d --build    # то же, но сначала пересобрать образы\ndocker compose ps               # что запущено\ndocker compose logs -f api      # следить за журналом сервиса\ndocker compose exec api sh      # войти в работающий сервис\ndocker compose restart api      # перезапустить\ndocker compose stop             # остановить, контейнеры остаются\ndocker compose down             # остановить и удалить контейнеры и сеть\ndocker compose down -v          # то же и УДАЛИТЬ ТОМА с данными\n```\nБез `-d` журналы всех сервисов идут в терминал, `Ctrl+C` останавливает всё.\n\n> Флаг -v у down удаляет данные базы. На рабочем сервере эту команду не выполняйте никогда.\n\n### up достаточно умён\nИзменили файл — снова выполните `docker compose up -d`. Compose сравнит описание с тем, что работает, и пересоздаст только изменившиеся сервисы. Останавливать всё перед этим не нужно. А вот `restart` новые настройки **не** применяет: он перезапускает старый контейнер.\n\nПравка кода — другое дело: файл `compose.yaml` не изменился, поэтому нужен `up -d --build`.\n\n## Имена проекта и контейнеров\nCompose называет проект по имени папки. Контейнеры получают имена вида `mysite-web-1`, тома — `mysite_pgdata`. Имя задают явно первой строкой файла:\n```yaml\nname: shop\nservices:\n  ...\n```\nили флагом `docker compose -p shop up -d`. Так один и тот же проект можно запустить дважды под разными именами.\n\nКоманды `docker ps` и `docker logs` тоже работают: это обычные контейнеры.\n\n## Типичные ошибки\n- `yaml: ... did not find expected key` или `mapping values are not allowed` — сбились отступы или нет пробела после двоеточия.\n- `service \"api\" refers to undefined volume pgdata` — том не объявлен внизу файла.\n- `no configuration file provided: not found` — вы в другой папке.\n- `port is already allocated` — порт занят другим контейнером или программой.\n- Поменяли пароль базы, а он не подходит — том уже заполнен, пароль внутри него.\n\nПроверить файл, ничего не запуская: `docker compose config`. Команда покажет итоговый вид или укажет на ошибку.\n\n## Итоги\n- `compose.yaml` описывает всё приложение, `docker compose up -d` запускает его.\n- Сервисы находят друг друга по именам, сеть создаётся сама.\n- Именованные тома объявляют в конце файла.\n- `down` оставляет тома, `down -v` удаляет их.",
  "tasks": [
   {
    "q": "Перепишите команду docker run в файл Compose:\ndocker run -d -p 8080:80 -v ./html:/usr/share/nginx/html:ro nginx:1.27-alpine\n\nЧто нужно написать:\nФайл compose.yaml с одним сервисом web.",
    "lang": "yaml",
    "starter": "services:\n  web:",
    "solution": "services:\n  web:\n    image: nginx:1.27-alpine\n    ports:\n      - \"8080:80\"\n    volumes:\n      - ./html:/usr/share/nginx/html:ro",
    "method": "Каждому флагу соответствует ключ: -p — ports, -v — volumes. Фоновый режим задают не в файле, а командой up -d.",
    "tests": [
     {
      "check": "svc(\"web\").image === \"nginx:1.27-alpine\"",
      "label": "Сервис web с образом nginx:1.27-alpine"
     },
     {
      "check": "svc(\"web\").port(8080, 80)",
      "label": "Порт 8080 ведёт на 80"
     },
     {
      "check": "(svc(\"web\").vol(\"./html\", \"/usr/share/nginx/html\") || {}).ro === true",
      "label": "Папка html подключена только для чтения"
     }
    ]
   },
   {
    "q": "Опишите базу данных с томом.\n\nЧто нужно написать:\nФайл compose.yaml: сервис db, образ postgres:16-alpine, переменная POSTGRES_PASSWORD со значением secret, том pgdata в /var/lib/postgresql/data. Не забудьте объявить том.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD: secret\n    volumes:\n      - pgdata:/var/lib/postgresql/data\n\nvolumes:\n  pgdata:",
    "method": "Раздел volumes встречается дважды: у сервиса — куда подключить, внизу файла — объявление тома. Без объявления Compose сообщит об ошибке.",
    "tests": [
     {
      "check": "svc(\"db\").image === \"postgres:16-alpine\" && svc(\"db\").env(\"POSTGRES_PASSWORD\") === \"secret\"",
      "label": "Сервис db с образом и паролем"
     },
     {
      "check": "(svc(\"db\").vol(\"pgdata\", \"/var/lib/postgresql/data\") || {}).type === \"volume\"",
      "label": "Том подключён к папке данных"
     },
     {
      "check": "!!y.volumes && \"pgdata\" in y.volumes",
      "label": "Том объявлен внизу файла"
     }
    ]
   },
   {
    "q": "Соедините программу и базу в одном файле.\n\nЧто нужно написать:\nФайл compose.yaml с двумя сервисами. api: собирается из текущей папки, порт 8000 на 8000, переменная DATABASE_URL равна postgresql://postgres:secret@db:5432/postgres, запускается после db. db: образ postgres:16-alpine, пароль secret, без открытых портов.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  api:\n    build: .\n    ports:\n      - \"8000:8000\"\n    environment:\n      DATABASE_URL: postgresql://postgres:secret@db:5432/postgres\n    depends_on:\n      - db\n\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD: secret",
    "method": "Имя сервиса db служит адресом базы. Общую сеть Compose создаёт сам, поэтому порт базы открывать не нужно.",
    "tests": [
     {
      "check": "svc(\"api\").build && /^\\.\\/?$/.test(svc(\"api\").build.context) && svc(\"api\").port(8000, 8000)",
      "label": "api собирается из текущей папки и открыт на порту 8000"
     },
     {
      "check": "svc(\"api\").env(\"DATABASE_URL\") === \"postgresql://postgres:secret@db:5432/postgres\" && svc(\"api\").dep(\"db\") !== undefined",
      "label": "api знает адрес базы и запускается после неё"
     },
     {
      "check": "svc(\"db\").image === \"postgres:16-alpine\" && svc(\"db\").env(\"POSTGRES_PASSWORD\") === \"secret\" && svc(\"db\").ports.length === 0",
      "label": "db настроена, порт наружу не открыт"
     }
    ]
   },
   {
    "q": "Исправьте ошибки в файле: Compose отказывается его читать.\n\nЧто нужно написать:\nИсправленный compose.yaml: сервис cache с образом redis:7-alpine, портом 6379 на 6379 и объявленным томом redisdata в папке /data.",
    "lang": "yaml",
    "starter": "services:\n  cache:\n    image:redis:7-alpine\n    ports:\n    - \"6379:6379\"\n     volumes:\n      - redisdata:/data",
    "solution": "services:\n  cache:\n    image: redis:7-alpine\n    ports:\n      - \"6379:6379\"\n    volumes:\n      - redisdata:/data\n\nvolumes:\n  redisdata:",
    "method": "Ошибок три: нет пробела после image:, лишний пробел перед volumes и не объявлен том redisdata.",
    "tests": [
     {
      "check": "svc(\"cache\").image === \"redis:7-alpine\"",
      "label": "Файл читается, образ указан верно"
     },
     {
      "check": "svc(\"cache\").port(6379, 6379) && !!svc(\"cache\").vol(\"redisdata\", \"/data\")",
      "label": "Порт и том подключены"
     },
     {
      "check": "!!y.volumes && \"redisdata\" in y.volumes",
      "label": "Том redisdata объявлен"
     }
    ]
   },
   {
    "q": "Вы изменили код программы. Обновите работающий проект.\n\nЧто нужно написать:\nОдну команду Compose, которая пересобирает образы и запускает проект в фоне.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose up -d --build",
    "method": "Без --build Compose возьмёт уже собранный образ, и старый код останется. Останавливать проект заранее не нужно.",
    "tests": [
     {
      "check": "cmd(\"docker compose up\")",
      "label": "Используется docker compose up"
     },
     {
      "check": "cmd(\"docker compose up\", c => c.on(\"detach\"))",
      "label": "Проект работает в фоне"
     },
     {
      "check": "cmd(\"docker compose up\", c => c.on(\"build\"))",
      "label": "Образы пересобираются"
     }
    ]
   },
   {
    "q": "Найдите причину сбоя сервиса api в работающем проекте.\n\nЧто нужно написать:\nТри команды Compose: список сервисов; последние 50 строк журнала api; вход в оболочку sh внутри api.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose ps\ndocker compose logs --tail 50 api\ndocker compose exec api sh",
    "method": "В командах Compose пишут имя сервиса, а не контейнера. У exec терминал включён сразу, флаги -it не нужны.",
    "tests": [
     {
      "check": "cmd(\"docker compose ps\")",
      "label": "Показан список сервисов"
     },
     {
      "check": "cmd(\"docker compose logs\", c => c.is(\"tail\", 50) && c.pos.includes(\"api\"))",
      "label": "Показаны 50 строк журнала api"
     },
     {
      "check": "cmd(\"docker compose exec\", c => c.pos[0] === \"api\" && /^(\\/bin\\/)?sh$/.test(c.args))",
      "label": "Открыта оболочка внутри api"
     }
    ]
   },
   {
    "q": "Разделите сервисы на две сети.\n\nЧто нужно написать:\nФайл compose.yaml: web (образ nginx:1.27-alpine) в сети front; api (образ myapi:1.0) в сетях front и back; db (образ postgres:16-alpine) в сети back. Объявите обе сети, back сделайте внутренней.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  web:\n    image: nginx:1.27-alpine\n    networks: [front]\n  api:\n    image: myapi:1.0\n    networks: [front, back]\n  db:\n    image: postgres:16-alpine\n    networks: [back]\n\nnetworks:\n  front:\n  back:\n    internal: true",
    "method": "api служит посредником. Внутренняя сеть не имеет выхода в интернет, поэтому база закрыта с двух сторон.",
    "tests": [
     {
      "check": "svc(\"web\").nets.join() === \"front\" && svc(\"db\").nets.join() === \"back\"",
      "label": "web видит только front, db — только back"
     },
     {
      "check": "svc(\"web\").image === \"nginx:1.27-alpine\" && svc(\"api\").image === \"myapi:1.0\" && svc(\"db\").image === \"postgres:16-alpine\" && svc(\"api\").nets.slice().sort().join() === \"back,front\"",
      "label": "api состоит в обеих сетях, образы указаны верно"
     },
     {
      "check": "\"front\" in y.networks && y.networks.back.internal === true",
      "label": "Сети объявлены, back внутренняя"
     }
    ]
   },
   {
    "q": "Остановите учебный проект и начните с чистой базы.\n\nЧто нужно написать:\nДве команды Compose: удалить контейнеры, сеть и тома проекта; снова запустить проект в фоне.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose down -v\ndocker compose up -d",
    "method": "Флаг -v удаляет именованные тома проекта, и при следующем запуске база создастся заново. Только для учебных данных.",
    "tests": [
     {
      "check": "cmd(\"docker compose down\")",
      "label": "Проект удаляется"
     },
     {
      "check": "cmd(\"docker compose down\", c => c.on(\"volumes\"))",
      "label": "Удаляются и тома"
     },
     {
      "check": "order(at(\"docker compose down\"), at(\"docker compose up\", c => c.on(\"detach\")))",
      "label": "Затем проект запускается в фоне"
     }
    ]
   },
   {
    "q": "Запустите сайт блога WordPress с базой данных.\n\nЧто сделать:\n1. Создайте compose.yaml с сервисами wordpress (образ wordpress:6, порт 8080 на 80) и db (образ mysql:8.4).\n2. Для db задайте MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD, MYSQL_ROOT_PASSWORD и том.\n3. Для wordpress задайте WORDPRESS_DB_HOST: db и те же имя, пароль и базу (WORDPRESS_DB_USER, WORDPRESS_DB_PASSWORD, WORDPRESS_DB_NAME).\n4. Запустите проект и откройте http://localhost:8080.\n\nРезультат:\nЧерез минуту открывается мастер установки WordPress.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "services:\n  wordpress:\n    image: wordpress:6\n    ports: [\"8080:80\"]\n    environment:\n      WORDPRESS_DB_HOST: db\n      WORDPRESS_DB_USER: wp\n      WORDPRESS_DB_PASSWORD: secret\n      WORDPRESS_DB_NAME: wp\n    depends_on: [db]\n  db:\n    image: mysql:8.4\n    environment:\n      MYSQL_DATABASE: wp\n      MYSQL_USER: wp\n      MYSQL_PASSWORD: secret\n      MYSQL_ROOT_PASSWORD: root\n    volumes: [\"dbdata:/var/lib/mysql\"]\nvolumes:\n  dbdata:",
    "method": "При первом запуске база готовится около минуты, поэтому WordPress может сначала сообщать об ошибке подключения. Просто обновите страницу."
   },
   {
    "q": "Проверьте, что Compose пересоздаёт только изменённое.\n\nЧто сделать:\n1. Возьмите файл с сервисами web (nginx) и cache (redis) и выполните docker compose up -d.\n2. Поменяйте порт у web с 8080 на 8081.\n3. Снова выполните docker compose up -d и посмотрите вывод.\n4. Проверьте docker compose ps.\n5. Удалите проект: docker compose down.\n\nРезультат:\nСервис web помечен как Recreated, а cache остался Running.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker compose up -d\n# изменили порт web\ndocker compose up -d\ndocker compose ps\ndocker compose down",
    "method": "Compose сравнивает описание с работающими контейнерами и трогает только то, что отличается."
   }
  ],
  "quiz": [
   {
    "q": "Для чего нужен Docker Compose?",
    "o": [
     "Заменить Dockerfile",
     "Ускорить компьютер",
     "Описать и запустить несколько контейнеров одним файлом",
     "Рисовать схемы"
    ],
    "a": 2,
    "e": "Dockerfile описывает образ, а Compose — работу нескольких контейнеров вместе."
   },
   {
    "q": "Чем делают отступы в YAML?",
    "o": [
     "Пробелами",
     "Табуляцией",
     "Точками",
     "Чем угодно"
    ],
    "a": 0,
    "e": "Табуляция в отступах — ошибка."
   },
   {
    "q": "Как сервис api обратится к сервису db?",
    "o": [
     "По localhost",
     "По имени db",
     "По адресу, который надо узнать заранее",
     "Никак, нужна docker network create"
    ],
    "a": 1,
    "e": "Compose создаёт общую сеть, где имена сервисов работают как адреса."
   },
   {
    "q": "Где объявляют именованный том?",
    "o": [
     "Только у сервиса",
     "В Dockerfile",
     "В разделе volumes на верхнем уровне файла",
     "В .dockerignore"
    ],
    "a": 2,
    "e": "У сервиса его лишь подключают."
   },
   {
    "q": "Что удаляет docker compose down без флагов?",
    "o": [
     "Тома с данными",
     "Образы",
     "Контейнеры и сеть проекта",
     "Файл compose.yaml"
    ],
    "a": 2,
    "e": "Тома удаляются только с флагом -v."
   },
   {
    "q": "Вы изменили compose.yaml. Как применить изменения?",
    "o": [
     "docker compose restart",
     "docker restart",
     "docker compose up -d",
     "Перезагрузить компьютер"
    ],
    "a": 2,
    "e": "restart перезапускает старый контейнер с прежними настройками."
   },
   {
    "q": "Что значит build: . ?",
    "o": [
     "Скачать образ с точкой в имени",
     "Собрать образ из Dockerfile в текущей папке",
     "Не собирать образ",
     "Собрать всё на диске"
    ],
    "a": 1,
    "e": "Точка — это контекст сборки, как в docker build."
   },
   {
    "q": "Нужна ли строка version: \"3.8\" в начале файла?",
    "o": [
     "Да, обязательно",
     "Нет, она устарела",
     "Только для PostgreSQL",
     "Только на Windows"
    ],
    "a": 1,
    "e": "Современный Compose её игнорирует и показывает предупреждение."
   },
   {
    "q": "Почему порты пишут в кавычках?",
    "o": [
     "Для красоты",
     "Чтобы скрыть порт",
     "Иначе порт откроется для всех",
     "Чтобы YAML не прочитал их как число"
    ],
    "a": 3,
    "e": "Записи вида 22:22 без кавычек могут быть поняты неверно."
   },
   {
    "q": "Как проверить файл, ничего не запуская?",
    "o": [
     "docker compose up",
     "docker compose config",
     "docker inspect compose.yaml",
     "docker compose test"
    ],
    "a": 1,
    "e": "Команда показывает итоговый вид файла или сообщает об ошибке."
   }
  ]
 },
 {
  "id": "dk-6-2",
  "body": "## Настройки отдельно от файла\nПароль прямо в `compose.yaml` — плохая идея: файл попадёт в Git, и пароль увидят все. Кроме того, на вашем компьютере и на сервере настройки разные, а файл хочется иметь один. Поэтому меняющиеся значения выносят в переменные.\n\n## Файл .env и подстановка\nРядом с `compose.yaml` создают файл `.env`:\n```text\nDB_PASSWORD=s3cret\nWEB_PORT=8080\nAPP_VERSION=1.4\n```\nCompose читает его сам, а в `compose.yaml` значения подставляют записью `${ИМЯ}`:\n```yaml\nservices:\n  api:\n    image: myapi:${APP_VERSION}\n    ports:\n      - \"${WEB_PORT:-8000}:8000\"\n    environment:\n      DB_PASSWORD: ${DB_PASSWORD:?задайте DB_PASSWORD в файле .env}\n```\nВарианты записи:\n- `${NAME}` — значение; если его нет, будет пустая строка и предупреждение;\n- `${NAME:-8000}` — запасное значение;\n- `${NAME:?текст}` — без значения Compose остановится и покажет текст. Лучший вариант для паролей: ошибку видно сразу;\n- `$$` — обычный знак доллара, без подстановки.\n\nФайл `.env` добавляют в `.gitignore`. Для коллег кладут образец `.env.example` с пустыми или выдуманными значениями.\n\nЕсли переменная задана и в терминале, и в `.env`, побеждает терминал: `WEB_PORT=9000 docker compose up -d`.\n\n## env_file: переменные внутрь контейнера\nНе путайте две вещи. Файл `.env` нужен для **подстановки в compose.yaml**. Сам по себе он внутрь контейнера не попадает. Чтобы передать контейнеру сразу много переменных, используют `env_file`:\n```yaml\nservices:\n  api:\n    build: .\n    env_file:\n      - app.env\n    environment:\n      LOG_LEVEL: debug\n```\nВсе строки из `app.env` станут переменными окружения контейнера. Если имя есть и в `env_file`, и в `environment`, побеждает `environment`.\n\n## Порядок запуска: почему простого depends_on мало\n```yaml\ndepends_on:\n  - db\n```\nТакая запись ждёт лишь, пока контейнер базы **запустится**. Но PostgreSQL ещё несколько секунд готовится. Программа стартует, не может подключиться и падает.\n\nРешение из двух частей: база сообщает о готовности через **проверку здоровья**, а программа ждёт этого сообщения.\n\n### healthcheck\n```yaml\nservices:\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD: ${DB_PASSWORD}\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U postgres\"]\n      interval: 5s\n      timeout: 3s\n      retries: 5\n      start_period: 10s\n```\nСмысл параметров тот же, что у `HEALTHCHECK` в Dockerfile. Команда записывается двумя способами:\n- `[\"CMD-SHELL\", \"команда\"]` — через оболочку, работают `||` и переменные;\n- `[\"CMD\", \"redis-cli\", \"ping\"]` — без оболочки, каждое слово отдельно.\n\nГотовые проверки для частых сервисов:\n```yaml\n# MySQL\ntest: [\"CMD\", \"mysqladmin\", \"ping\", \"-h\", \"localhost\"]\n# Redis\ntest: [\"CMD\", \"redis-cli\", \"ping\"]\n# сайт, если в образе есть wget\ntest: [\"CMD-SHELL\", \"wget -q --spider http://localhost/ || exit 1\"]\n```\nПроверка из `compose.yaml` заменяет ту, что записана в образе.\n\n### depends_on с условием\n```yaml\nservices:\n  api:\n    build: .\n    depends_on:\n      db:\n        condition: service_healthy\n```\nТеперь `depends_on` — не список, а словарь с условиями:\n- `service_started` — контейнер запущен (как в простой записи);\n- `service_healthy` — проверка здоровья пройдена;\n- `service_completed_successfully` — контейнер **закончил работу** с кодом 0.\n\n### Одноразовая подготовка\nПоследнее условие нужно для подготовительных задач. Например, **миграции** — обновление таблиц базы перед запуском программы:\n```yaml\nservices:\n  migrate:\n    build: .\n    command: [\"python\", \"manage.py\", \"migrate\"]\n    depends_on:\n      db:\n        condition: service_healthy\n\n  api:\n    build: .\n    depends_on:\n      db:\n        condition: service_healthy\n      migrate:\n        condition: service_completed_successfully\n```\nЦепочка получается такой: база готова → миграции выполнены → программа запущена. Если миграция упадёт, `api` не стартует, и это правильно.\n\n> Даже с такими условиями программа должна уметь переподключаться к базе. База может перезапуститься и через неделю, а depends_on работает только при старте.\n\n## Политика перезапуска\n```yaml\nservices:\n  api:\n    build: .\n    restart: unless-stopped\n```\nЗначения те же, что у `docker run`: `\"no\"`, `always`, `on-failure`, `unless-stopped`. Слово `\"no\"` берите в кавычки: без них YAML понимает его как «ложь». На сервере политику ставят всем постоянным сервисам, а одноразовым задачам вроде `migrate` — нет.\n\n## Секреты: пароль файлом\nПеременные окружения видны в `docker inspect` и могут попасть в журналы. **Секрет** передаётся иначе: как файл внутри контейнера.\n```yaml\nservices:\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD_FILE: /run/secrets/db_password\n    secrets:\n      - db_password\n\nsecrets:\n  db_password:\n    file: ./secrets/db_password.txt\n```\nСодержимое файла появляется в `/run/secrets/db_password`. Официальные образы умеют читать пароль оттуда: к имени переменной добавляют `_FILE`. В своей программе просто прочитайте файл.\n\nСекрет получает только тот сервис, где он указан. Папку `secrets` тоже не кладут в Git.\n\n## Проверить итог\n```bash\ndocker compose config              # файл после всех подстановок\ndocker compose config --quiet      # только проверить, молчать если всё хорошо\ndocker compose config --services   # имена сервисов\ndocker compose --env-file prod.env config   # взять другой файл переменных\n```\nЭто первое, что нужно выполнить, если значения «почему-то не те». Осторожно: пароли в выводе видны.\n\nДождаться готовности всего проекта в сценарии поможет флаг `--wait`:\n```bash\ndocker compose up -d --wait     # вернётся, когда все сервисы здоровы\n```\n\n## Полный пример\n```yaml\nname: shop\n\nservices:\n  api:\n    build: .\n    ports:\n      - \"${WEB_PORT:-8000}:8000\"\n    environment:\n      DATABASE_URL: postgresql://shop:${DB_PASSWORD:?нет пароля}@db:5432/shop\n    depends_on:\n      db:\n        condition: service_healthy\n    restart: unless-stopped\n\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_USER: shop\n      POSTGRES_PASSWORD: ${DB_PASSWORD:?нет пароля}\n      POSTGRES_DB: shop\n    volumes:\n      - pgdata:/var/lib/postgresql/data\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U shop\"]\n      interval: 5s\n      timeout: 3s\n      retries: 10\n    restart: unless-stopped\n\nvolumes:\n  pgdata:\n```\nВозьмите его за основу для своих проектов.\n\n## Типичные ошибки\n- `dependency failed to start: container ... is unhealthy` — проверка здоровья не прошла. Смотрите `docker compose logs db` и саму команду проверки.\n- `depends_on` ждёт `service_healthy`, а `healthcheck` не описан: Compose сообщит, что у контейнера нет проверки.\n- Переменная пустая: файл называется `env.txt`, а не `.env`, или вы запускаете из другой папки.\n- В пароле есть знак `$`: в `.env` возьмите значение в одинарные кавычки.\n\n## Итоги\n- `.env` подставляет значения в файл, `env_file` передаёт переменные в контейнер.\n- `${NAME:?текст}` не даст запуститься без пароля.\n- `healthcheck` вместе с `condition: service_healthy` решает проблему порядка запуска.\n- Секреты безопаснее переменных: их передают файлом.",
  "tasks": [
   {
    "q": "Уберите пароль из файла Compose.\n\nЧто нужно написать:\nИсправленный compose.yaml, где значение POSTGRES_PASSWORD берётся из переменной DB_PASSWORD. Если переменная не задана, Compose должен остановиться с сообщением (текст любой).",
    "lang": "yaml",
    "starter": "services:\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD: secret123",
    "solution": "services:\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD: ${DB_PASSWORD:?задайте DB_PASSWORD}",
    "method": "Запись :? останавливает запуск с понятным текстом. Значение хранят в файле .env, который не попадает в Git.",
    "tests": [
     {
      "check": "!has(\"secret123\")",
      "label": "Пароля в файле больше нет"
     },
     {
      "check": "/^\\$\\{DB_PASSWORD/.test(svc(\"db\").env(\"POSTGRES_PASSWORD\") || \"\")",
      "label": "Значение берётся из DB_PASSWORD"
     },
     {
      "check": "/^\\$\\{DB_PASSWORD:?\\?.+\\}$/.test(svc(\"db\").env(\"POSTGRES_PASSWORD\") || \"\")",
      "label": "Без значения запуск остановится"
     }
    ]
   },
   {
    "q": "Программа падает при старте, потому что база ещё не готова.\n\nЧто нужно написать:\nИсправленный compose.yaml: у db есть проверка здоровья командой pg_isready раз в 5 секунд, а api ждёт, пока db станет здоровой.",
    "lang": "yaml",
    "starter": "services:\n  api:\n    build: .\n    depends_on:\n      - db\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD: ${DB_PASSWORD}",
    "solution": "services:\n  api:\n    build: .\n    depends_on:\n      db:\n        condition: service_healthy\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD: ${DB_PASSWORD}\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U postgres\"]\n      interval: 5s\n      timeout: 3s\n      retries: 5",
    "method": "Простой depends_on ждёт только запуска контейнера. Условие service_healthy ждёт успешной проверки, поэтому нужны обе части.",
    "tests": [
     {
      "check": "!!svc(\"db\").health && /^CMD(-SHELL)? .*pg_isready/.test(svc(\"db\").health.text) || !!svc(\"db\").health && /^pg_isready/.test(svc(\"db\").health.text)",
      "label": "У базы есть проверка pg_isready"
     },
     {
      "check": "svc(\"db\").health.interval === \"5s\"",
      "label": "Проверка идёт каждые 5 секунд"
     },
     {
      "check": "svc(\"api\").dep(\"db\") === \"service_healthy\"",
      "label": "api ждёт здоровую базу"
     }
    ]
   },
   {
    "q": "Сделайте порт сайта настраиваемым.\n\nЧто нужно написать:\nФайл compose.yaml: сервис web, образ nginx:1.27-alpine, порт компьютера берётся из переменной WEB_PORT, а если её нет — 8080. Порт контейнера 80.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  web:\n    image: nginx:1.27-alpine\n    ports:\n      - \"${WEB_PORT:-8080}:80\"",
    "method": "Запись :- задаёт запасное значение. Запуск на другом порту: WEB_PORT=9000 docker compose up -d.",
    "tests": [
     {
      "check": "svc(\"web\").image === \"nginx:1.27-alpine\"",
      "label": "Сервис web с образом nginx:1.27-alpine"
     },
     {
      "check": "svc(\"web\").ports.some(p => /^\\$\\{WEB_PORT/.test(String(p.published || p)))",
      "label": "Порт берётся из переменной WEB_PORT"
     },
     {
      "check": "svc(\"web\").ports.some(p => typeof p === \"object\" ? p.published === \"${WEB_PORT:-8080}\" && String(p.target) === \"80\" : /^\\$\\{WEB_PORT:?-8080\\}:80$/.test(p))",
      "label": "Запасное значение 8080, порт контейнера 80"
     }
    ]
   },
   {
    "q": "Напишите проверку здоровья для Redis.\n\nЧто нужно написать:\nФайл compose.yaml: сервис cache, образ redis:7-alpine, проверка здоровья командой redis-cli ping без оболочки (форма CMD), интервал 10 секунд, 3 попытки.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  cache:\n    image: redis:7-alpine\n    healthcheck:\n      test: [\"CMD\", \"redis-cli\", \"ping\"]\n      interval: 10s\n      retries: 3",
    "method": "В форме CMD каждое слово — отдельный элемент списка. Форма CMD-SHELL нужна, когда в команде есть || или переменные.",
    "tests": [
     {
      "check": "svc(\"cache\").image === \"redis:7-alpine\"",
      "label": "Сервис cache с образом redis:7-alpine"
     },
     {
      "check": "Array.isArray(svc(\"cache\").health.test) && svc(\"cache\").health.test.join(\" \") === \"CMD redis-cli ping\"",
      "label": "Проверка записана в форме CMD"
     },
     {
      "check": "svc(\"cache\").health.interval === \"10s\" && svc(\"cache\").health.retries === 3",
      "label": "Интервал 10 секунд, 3 попытки"
     }
    ]
   },
   {
    "q": "Перед запуском программы нужно один раз обновить таблицы базы.\n\nЧто нужно написать:\nФайл compose.yaml с тремя сервисами. db: образ postgres:16-alpine с проверкой pg_isready. migrate: сборка из текущей папки, команда python migrate.py, ждёт здоровую db. api: сборка из текущей папки, ждёт успешного завершения migrate.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD: ${DB_PASSWORD}\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U postgres\"]\n      interval: 5s\n  migrate:\n    build: .\n    command: [\"python\", \"migrate.py\"]\n    depends_on:\n      db:\n        condition: service_healthy\n  api:\n    build: .\n    depends_on:\n      migrate:\n        condition: service_completed_successfully",
    "method": "Условие service_completed_successfully ждёт, пока контейнер закончит работу с кодом 0. Если миграция упала, api не запустится.",
    "tests": [
     {
      "check": "svc(\"db\").image === \"postgres:16-alpine\" && !!svc(\"db\").health && /pg_isready/.test(svc(\"db\").health.text)",
      "label": "db проверяет готовность через pg_isready"
     },
     {
      "check": "!!svc(\"migrate\").build && /python3? migrate\\.py/.test(svc(\"migrate\").command) && svc(\"migrate\").dep(\"db\") === \"service_healthy\"",
      "label": "migrate выполняет миграцию после готовности базы"
     },
     {
      "check": "!!svc(\"api\").build && svc(\"api\").dep(\"migrate\") === \"service_completed_successfully\"",
      "label": "api ждёт успешного завершения migrate"
     }
    ]
   },
   {
    "q": "Передайте пароль базы секретом, а не переменной.\n\nЧто нужно написать:\nФайл compose.yaml: сервис db, образ postgres:16-alpine, секрет db_password из файла ./db_password.txt. PostgreSQL должен прочитать пароль из файла секрета.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD_FILE: /run/secrets/db_password\n    secrets:\n      - db_password\n\nsecrets:\n  db_password:\n    file: ./db_password.txt",
    "method": "Секрет появляется файлом в /run/secrets. Окончание _FILE у переменной говорит образу: читай пароль из файла по этому пути.",
    "tests": [
     {
      "check": "!!y.secrets && !!y.secrets.db_password && /^(\\.\\/)?db_password\\.txt$/.test(y.secrets.db_password.file)",
      "label": "Секрет объявлен и берётся из файла"
     },
     {
      "check": "svc(\"db\").secrets.includes(\"db_password\")",
      "label": "Секрет подключён к сервису db"
     },
     {
      "check": "svc(\"db\").env(\"POSTGRES_PASSWORD_FILE\") === \"/run/secrets/db_password\" && svc(\"db\").env(\"POSTGRES_PASSWORD\") === undefined",
      "label": "База читает пароль из файла секрета"
     }
    ]
   },
   {
    "q": "Проверьте настройки и дождитесь готовности проекта.\n\nЧто нужно написать:\nДве команды Compose: показать файл после всех подстановок; запустить проект в фоне и дождаться, пока все сервисы станут здоровыми.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose config\ndocker compose up -d --wait",
    "method": "config помогает увидеть, какие значения подставились. С --wait команда вернёт ошибку, если какой-то сервис не стал здоровым.",
    "tests": [
     {
      "check": "cmd(\"docker compose config\")",
      "label": "Показан итоговый файл"
     },
     {
      "check": "cmd(\"docker compose up\")",
      "label": "Проект запускается"
     },
     {
      "check": "cmd(\"docker compose up\", c => c.on(\"wait\"))",
      "label": "Команда ждёт готовности"
     }
    ]
   },
   {
    "q": "В .env написано: PORT=8000\nВ терминале выполнили: PORT=9000 docker compose up -d\nВ compose.yaml: ports: [\"${PORT:-7000}:80\"]\n\nЧто нужно написать:\nНомер порта компьютера, на котором откроется сайт.",
    "lang": "text",
    "starter": "",
    "solution": "9000",
    "method": "Порядок такой: сначала терминал, потом файл .env, и лишь потом запасное значение из файла Compose.",
    "tests": [
     {
      "check": "/^\\d+$/.test(code.trim())",
      "label": "Ответ — число"
     },
     {
      "check": "code.trim() !== \"7000\"",
      "label": "Запасное значение не использовано"
     },
     {
      "check": "ans(\"9000\")",
      "label": "Порт определён верно"
     }
    ]
   },
   {
    "q": "Посмотрите, как Compose ждёт базу.\n\nЧто сделать:\n1. Возьмите полный пример из урока, замените build: . на image: nginx:1.27-alpine, а порт 8000 внутри контейнера на 80.\n2. Выполните docker compose up -d без файла .env.\n3. Создайте .env с DB_PASSWORD=s3cret и повторите.\n4. Следите за выводом: в каком порядке запускаются сервисы.\n5. Выполните docker compose ps, затем docker compose down -v.\n\nРезультат:\nБез пароля Compose останавливается с сообщением «нет пароля». С паролем сначала db становится Healthy, потом запускается api.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker compose up -d\necho \"DB_PASSWORD=s3cret\" > .env\ndocker compose up -d\ndocker compose ps\ndocker compose down -v",
    "method": "В выводе видно состояние Waiting, затем Healthy у db. Только после этого запускается api."
   },
   {
    "q": "Сломайте проверку здоровья и разберитесь, что произошло.\n\nЧто сделать:\n1. В проекте из прошлой задачи замените в проверке pg_isready на pg_nosuch.\n2. Выполните docker compose up -d и дождитесь ошибки.\n3. Посмотрите журнал проверок: docker inspect -f \"{{json .State.Health}}\" имя_контейнера_db.\n4. Верните правильную команду и запустите снова.\n\nРезультат:\nCompose сообщает, что зависимость unhealthy, а в журнале проверок видно «pg_nosuch: not found».",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker compose up -d\ndocker compose ps -a\ndocker inspect -f \"{{json .State.Health}}\" shop-db-1\ndocker compose up -d",
    "method": "Поле State.Health хранит несколько последних проверок с кодом и выводом. Это первое место, куда смотрят при статусе unhealthy."
   }
  ],
  "quiz": [
   {
    "q": "Для чего Compose читает файл .env?",
    "o": [
     "Чтобы передать все строки в каждый контейнер",
     "Чтобы подставить значения в compose.yaml",
     "Чтобы собрать образ",
     "Чтобы хранить журналы"
    ],
    "a": 1,
    "e": "Внутрь контейнера переменные передают environment или env_file."
   },
   {
    "q": "Что делает ${PORT:-8000}?",
    "o": [
     "Вычитает 8000",
     "Берёт PORT, а если его нет — 8000",
     "Останавливает запуск без PORT",
     "Всегда даёт 8000"
    ],
    "a": 1,
    "e": "Останавливает запуск другая запись, со знаком вопроса."
   },
   {
    "q": "Чего ждёт простая запись depends_on: [db]?",
    "o": [
     "Готовности базы принимать запросы",
     "Только запуска контейнера db",
     "Завершения db",
     "Создания таблиц"
    ],
    "a": 1,
    "e": "Для готовности нужны healthcheck и условие service_healthy."
   },
   {
    "q": "Какое условие подходит для одноразовой миграции?",
    "o": [
     "service_completed_successfully",
     "service_healthy",
     "service_started",
     "service_stopped"
    ],
    "a": 0,
    "e": "Оно ждёт завершения контейнера с кодом 0."
   },
   {
    "q": "Что будет, если имя есть и в env_file, и в environment?",
    "o": [
     "Победит env_file",
     "Ошибка",
     "Значения сложатся",
     "Победит environment"
    ],
    "a": 3,
    "e": "То, что написано прямо в файле Compose, важнее."
   },
   {
    "q": "Чем секрет лучше переменной окружения?",
    "o": [
     "Он не виден в docker inspect и передаётся файлом",
     "Он короче",
     "Он ускоряет базу",
     "Его можно хранить в Git"
    ],
    "a": 0,
    "e": "Файл секрета тоже не кладут в Git."
   },
   {
    "q": "Чем CMD-SHELL отличается от CMD в healthcheck?",
    "o": [
     "Работает только в Windows",
     "Выполняется на компьютере, а не в контейнере",
     "Выполняется через оболочку, работают || и переменные",
     "Ничем"
    ],
    "a": 2,
    "e": "В форме CMD каждое слово — отдельный элемент списка."
   },
   {
    "q": "Почему restart: no лучше писать как \"no\"?",
    "o": [
     "Так короче",
     "Без кавычек YAML читает no как «ложь»",
     "Иначе контейнер не запустится никогда",
     "Это имя сервиса"
    ],
    "a": 1,
    "e": "Так же берут в кавычки yes, on и off."
   },
   {
    "q": "Нужно ли программе уметь переподключаться к базе, если есть depends_on?",
    "o": [
     "Нет, Compose всё сделает",
     "Только при первом запуске",
     "Да, база может перезапуститься позже",
     "Нет, базы не перезапускаются"
    ],
    "a": 2,
    "e": "depends_on работает только в момент старта."
   },
   {
    "q": "Как увидеть файл Compose после подстановки переменных?",
    "o": [
     "docker compose config",
     "docker compose ps",
     "cat .env",
     "docker history"
    ],
    "a": 0,
    "e": "С этой команды начинают, если значения оказались не теми."
   }
  ]
 },
 {
  "id": "dk-6-3",
  "body": "## Один проект, разные условия\nПри разработке нужны подключённая папка с кодом, отладка и открытый порт базы. На сервере всё наоборот: готовый образ, никаких лишних портов, перезапуск после сбоя. Держать два полных файла неудобно: они быстро разойдутся. Compose умеет **складывать** файлы.\n\n## Несколько файлов: override\nОбщее описание лежит в `compose.yaml`. Отличия для разработки — в `compose.override.yaml`. Второй файл Compose подхватывает **сам**.\n\n`compose.yaml`:\n```yaml\nservices:\n  api:\n    image: ghcr.io/anna/shop-api:${TAG:-latest}\n    environment:\n      APP_ENV: production\n  db:\n    image: postgres:16-alpine\n```\n`compose.override.yaml`:\n```yaml\nservices:\n  api:\n    build: .\n    environment:\n      APP_ENV: development\n    volumes:\n      - .:/app\n    ports:\n      - \"8000:8000\"\n  db:\n    ports:\n      - \"127.0.0.1:5432:5432\"\n```\nНа своём компьютере выполняем `docker compose up` — действуют оба файла. Для сервера готовят третий, `compose.prod.yaml`, и перечисляют файлы явно. Тогда override не участвует:\n```bash\ndocker compose -f compose.yaml -f compose.prod.yaml up -d\n```\n\n### Как складываются значения\n- одиночные значения (`image`, `command`) — побеждает последний файл;\n- словари (`environment`, `labels`) — объединяются, совпавшие имена берутся из последнего;\n- списки (`ports`, `volumes`) — **добавляются**, старые пункты остаются.\n\nОтсюда ловушка: убрать порт вторым файлом обычной записью нельзя, он лишь добавит новый. Поэтому в общем файле оставляют только общее. Если всё же нужно, есть метки `!reset` и `!override`:\n```yaml\nservices:\n  db:\n    ports: !reset []          # убрать все порты\n  api:\n    ports: !override          # заменить список целиком\n      - \"80:8000\"\n```\nРезультат сложения всегда проверяйте: `docker compose -f compose.yaml -f compose.prod.yaml config`.\n\nЧтобы не писать `-f` каждый раз, на сервере задают переменную: `COMPOSE_FILE=compose.yaml:compose.prod.yaml`. Её можно положить в `.env`.\n\n## Профили: необязательные сервисы\nНекоторые сервисы нужны не всегда: веб-интерфейс к базе, генератор тестовых данных. Пометьте их профилем:\n```yaml\nservices:\n  api:\n    build: .\n  adminer:\n    image: adminer:5\n    ports:\n      - \"8081:8080\"\n    profiles: [debug]\n```\n```bash\ndocker compose up -d                    # adminer не запускается\ndocker compose --profile debug up -d    # запускаются все, включая adminer\n```\nСервис без `profiles` запускается всегда. Можно назвать сервис прямо: `docker compose up -d adminer` тоже сработает.\n\n## Живая разработка: watch\nРаньше для разработки подключали папку через `volumes`. Современная замена — раздел `develop.watch`: Compose следит за файлами и сам реагирует.\n```yaml\nservices:\n  api:\n    build: .\n    develop:\n      watch:\n        - action: sync\n          path: ./src\n          target: /app/src\n          ignore:\n            - __pycache__/\n        - action: sync+restart\n          path: ./config.yaml\n          target: /app/config.yaml\n        - action: rebuild\n          path: requirements.txt\n```\n- `sync` — скопировать изменённый файл в контейнер. Подходит, если программа сама замечает правки;\n- `sync+restart` — скопировать и перезапустить;\n- `rebuild` — пересобрать образ. Для списка библиотек.\n\n```bash\ndocker compose up --watch       # запустить и следить\ndocker compose watch            # следить за уже описанным проектом\n```\nПреимущество перед `volumes`: установленные в образе библиотеки не перекрываются, а на Windows и macOS работает быстрее.\n\nСама программа должна уметь перечитывать код: у uvicorn это флаг `--reload`, у Node.js — `node --watch`, у Flask — `--debug`.\n\n## Повторения: якоря YAML\nЕсли у нескольких сервисов одинаковые настройки, их пишут один раз:\n```yaml\nx-common: &common\n  restart: unless-stopped\n  logging:\n    driver: json-file\n    options:\n      max-size: \"10m\"\n      max-file: \"3\"\n\nservices:\n  api:\n    <<: *common\n    image: shop-api:1.0\n  worker:\n    <<: *common\n    image: shop-api:1.0\n    command: [\"python\", \"worker.py\"]\n```\n- `&common` — **якорь**, имя для куска файла;\n- `*common` — ссылка на него;\n- `<<:` — «вставить всё содержимое сюда»;\n- ключи, начинающиеся с `x-`, Compose пропускает. Туда и кладут общие куски.\n\nПохожая возможность — `extends`. Она берёт сервис из другого файла:\n```yaml\nservices:\n  api:\n    extends:\n      file: common.yaml\n      service: base\n    command: [\"python\", \"app.py\"]\n```\n\n## include: собрать проект из частей\nВ большом проекте у каждой команды свой файл. Главный их объединяет:\n```yaml\ninclude:\n  - ./catalog/compose.yaml\n  - ./payments/compose.yaml\n\nservices:\n  gateway:\n    image: nginx:1.27-alpine\n```\nВ отличие от `-f`, пути внутри каждого файла считаются от **его** папки, поэтому части проекта независимы.\n\n## Одноразовые команды: run и exec\n```bash\ndocker compose exec api python manage.py shell       # в РАБОТАЮЩЕМ контейнере\ndocker compose run --rm api python manage.py test    # в НОВОМ контейнере\n```\n`run` создаёт отдельный контейнер по описанию сервиса и запускает нужные зависимости. Порты сервиса он не открывает, чтобы не мешать основному. Всегда добавляйте `--rm`, иначе контейнеры накопятся. Без зависимостей: `--no-deps`.\n\nВ автоматических сценариях, где нет терминала, добавляйте `-T`: `docker compose exec -T db pg_dump ...`.\n\n## Несколько копий сервиса\n```bash\ndocker compose up -d --scale worker=3\n```\nили в файле:\n```yaml\nservices:\n  worker:\n    image: shop-api:1.0\n    command: [\"python\", \"worker.py\"]\n    deploy:\n      replicas: 3\n```\nГодится для обработчиков задач. С портами сложнее: три копии не могут занять один порт компьютера. Поэтому у масштабируемого сервиса не пишут `ports` с постоянным портом, а перед ним ставят nginx. И не задают `container_name`: имя должно быть уникальным.\n\n## Ограничения ресурсов\n```yaml\nservices:\n  api:\n    image: shop-api:1.0\n    deploy:\n      resources:\n        limits:\n          cpus: \"0.50\"\n          memory: 256M\n```\nБез ограничений один сервис с утечкой памяти способен остановить весь сервер.\n\n## Полезные мелочи\n- `init: true` — то же, что `--init`;\n- `stop_grace_period: 30s` — сколько ждать при остановке;\n- `extra_hosts: [\"host.docker.internal:host-gateway\"]` — доступ к компьютеру на Linux;\n- `pull_policy: always` — всегда проверять новую версию образа;\n- `tmpfs: /tmp` — временная папка в памяти;\n- `docker compose up -d --remove-orphans` — удалить контейнеры сервисов, которых больше нет в файле;\n- `docker compose pull` — скачать свежие образы, не запуская.\n\n## Итоги\n- `compose.override.yaml` подхватывается сам, остальные файлы указывают через `-f`.\n- Списки при сложении файлов дополняются, словари объединяются.\n- `profiles` прячет необязательные сервисы, `develop.watch` обновляет код на лету.\n- `run --rm` — новый контейнер для разовой задачи, `exec` — команда в работающем.",
  "tasks": [
   {
    "q": "Запустите проект на сервере с двумя файлами.\n\nЧто нужно написать:\nКоманду, которая складывает compose.yaml и compose.prod.yaml (в этом порядке) и запускает проект в фоне.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose -f compose.yaml -f compose.prod.yaml up -d",
    "method": "Флаги -f пишут до слова up. Когда файлы указаны явно, compose.override.yaml не подхватывается.",
    "tests": [
     {
      "check": "cmd(\"docker compose up\", c => c.on(\"detach\"))",
      "label": "Используется docker compose up в фоне"
     },
     {
      "check": "cmd(\"docker compose up\", c => c.vals(\"file\").length === 2)",
      "label": "Указаны оба файла"
     },
     {
      "check": "cmd(\"docker compose up\", c => c.vals(\"file\").map(f => f.replace(/^\\.\\//, \"\")).join() === \"compose.yaml,compose.prod.yaml\")",
      "label": "Общий файл стоит первым"
     }
    ]
   },
   {
    "q": "Спрячьте вспомогательный сервис, чтобы он не запускался каждый раз.\n\nЧто нужно написать:\nФайл compose.yaml: сервис api собирается из текущей папки; сервис adminer (образ adminer:5, порт 8081 на 8080) запускается только с профилем debug.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  api:\n    build: .\n  adminer:\n    image: adminer:5\n    ports:\n      - \"8081:8080\"\n    profiles: [debug]",
    "method": "Обычный docker compose up пропустит adminer. С ним: docker compose --profile debug up -d.",
    "tests": [
     {
      "check": "!!svc(\"api\").build && svc(\"api\").profiles.length === 0",
      "label": "api собирается из текущей папки и запускается всегда"
     },
     {
      "check": "svc(\"adminer\").image === \"adminer:5\" && svc(\"adminer\").port(8081, 8080)",
      "label": "adminer описан с портом 8081"
     },
     {
      "check": "svc(\"adminer\").profiles.join() === \"debug\"",
      "label": "adminer относится к профилю debug"
     }
    ]
   },
   {
    "q": "Настройте обновление кода на лету.\n\nЧто нужно написать:\nФайл compose.yaml: сервис api собирается из текущей папки; в develop.watch два правила: файлы из ./src копируются в /app/src без пересборки, изменение requirements.txt пересобирает образ.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  api:\n    build: .\n    develop:\n      watch:\n        - action: sync\n          path: ./src\n          target: /app/src\n        - action: rebuild\n          path: requirements.txt",
    "method": "Код меняется часто, его достаточно скопировать. Новый список библиотек требует установки, а значит, пересборки.",
    "tests": [
     {
      "check": "Array.isArray(((svc(\"api\").raw.develop || {}).watch))",
      "label": "Правила записаны в develop.watch"
     },
     {
      "check": "svc(\"api\").raw.develop.watch.some(w => w.action === \"sync\" && /^(\\.\\/)?src\\/?$/.test(w.path) && /^\\/app\\/src\\/?$/.test(w.target))",
      "label": "Папка src копируется в /app/src"
     },
     {
      "check": "svc(\"api\").raw.develop.watch.some(w => w.action === \"rebuild\" && /^(\\.\\/)?requirements\\.txt$/.test(w.path))",
      "label": "requirements.txt вызывает пересборку"
     }
    ]
   },
   {
    "q": "Уберите повторение настроек с помощью якоря.\n\nЧто нужно написать:\nФайл compose.yaml, где общий кусок x-common с ключом restart: unless-stopped описан один раз и вставлен в сервисы api (образ shop:1.0) и worker (образ shop:1.0, команда python worker.py).",
    "lang": "yaml",
    "starter": "services:\n  api:\n    image: shop:1.0\n    restart: unless-stopped\n  worker:\n    image: shop:1.0\n    command: [\"python\", \"worker.py\"]\n    restart: unless-stopped",
    "solution": "x-common: &common\n  restart: unless-stopped\n\nservices:\n  api:\n    <<: *common\n    image: shop:1.0\n  worker:\n    <<: *common\n    image: shop:1.0\n    command: [\"python\", \"worker.py\"]",
    "method": "Знак & даёт куску имя, * ссылается на него, <<: вставляет содержимое. Ключи с приставкой x- Compose не считает сервисами.",
    "tests": [
     {
      "check": "(y[\"x-common\"] || {}).restart === \"unless-stopped\"",
      "label": "Общий кусок описан в x-common"
     },
     {
      "check": "(lines.join(\"\\n\").match(/<<:\\s*\\[?\\s*\\*/g) || []).length >= 2",
      "label": "Он вставлен в оба сервиса через якорь"
     },
     {
      "check": "[\"api\", \"worker\"].every(n => svc(n).raw.restart === \"unless-stopped\" && svc(n).image === \"shop:1.0\") && /python3? worker\\.py/.test(svc(\"worker\").command)",
      "label": "Оба сервиса получили нужные настройки"
     }
    ]
   },
   {
    "q": "Запустите тесты проекта в отдельном контейнере.\n\nЧто нужно написать:\nКоманду Compose, которая создаёт новый одноразовый контейнер сервиса api и выполняет в нём pytest. Контейнер должен удалиться после завершения.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose run --rm api pytest",
    "method": "run создаёт новый контейнер, а exec работает в уже запущенном. Без --rm контейнеры после тестов накапливаются.",
    "tests": [
     {
      "check": "cmd(\"docker compose run\")",
      "label": "Используется docker compose run"
     },
     {
      "check": "cmd(\"docker compose run\", c => c.on(\"rm\"))",
      "label": "Контейнер удаляется после завершения"
     },
     {
      "check": "cmd(\"docker compose run\", c => c.pos[0] === \"api\" && /^(python3? -m )?pytest/.test(c.args))",
      "label": "В сервисе api выполняется pytest"
     }
    ]
   },
   {
    "q": "Напишите файл отличий для разработки.\n\nЧто нужно написать:\nСодержимое compose.override.yaml: сервис api собирается из текущей папки, папка проекта подключена в /app, переменная APP_ENV равна development, порт 8000 на 8000.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  api:\n    build: .\n    environment:\n      APP_ENV: development\n    volumes:\n      - .:/app\n    ports:\n      - \"8000:8000\"",
    "method": "Файл содержит только отличия. Compose подхватит его сам, если имя точно compose.override.yaml.",
    "tests": [
     {
      "check": "!!svc(\"api\").build && /^\\.\\/?$/.test(svc(\"api\").build.context)",
      "label": "Образ собирается из текущей папки"
     },
     {
      "check": "(svc(\"api\").vol(\".\", \"/app\") || {}).type === \"bind\"",
      "label": "Код подключён в /app"
     },
     {
      "check": "svc(\"api\").env(\"APP_ENV\") === \"development\" && svc(\"api\").port(8000, 8000)",
      "label": "Заданы режим разработки и порт"
     }
    ]
   },
   {
    "q": "Увеличьте число обработчиков и ограничьте их аппетит.\n\nЧто нужно написать:\nФайл compose.yaml: сервис worker, образ shop:1.0, три копии (replicas), каждая не больше 256M памяти и 0.50 процессора.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  worker:\n    image: shop:1.0\n    deploy:\n      replicas: 3\n      resources:\n        limits:\n          cpus: \"0.50\"\n          memory: 256M",
    "method": "Оба параметра живут в разделе deploy. Имя container_name при нескольких копиях задавать нельзя.",
    "tests": [
     {
      "check": "svc(\"worker\").image === \"shop:1.0\"",
      "label": "Описан сервис worker с образом shop:1.0"
     },
     {
      "check": "svc(\"worker\").deploy.replicas === 3 && !svc(\"worker\").raw.container_name",
      "label": "Указаны три копии"
     },
     {
      "check": "(() => { const l = ((svc(\"worker\").deploy.resources || {}).limits) || {}; return /^256M(B)?$/i.test(String(l.memory)) && Number(l.cpus) === 0.5; })()",
      "label": "Память и процессор ограничены"
     }
    ]
   },
   {
    "q": "В compose.yaml у сервиса web указано ports: [\"8080:80\"]. В compose.prod.yaml у web указано ports: [\"80:80\"]. Файлы сложили через -f без особых меток.\n\nЧто нужно написать:\nНомера портов компьютера, которые откроются, через пробел по возрастанию.",
    "lang": "text",
    "starter": "",
    "solution": "80 8080",
    "method": "Списки при сложении файлов дополняются. Чтобы заменить список, пишут ports: !override, но лучше не держать порт в общем файле.",
    "tests": [
     {
      "check": "/^[\\d\\s,;и]+$/.test(code.trim())",
      "label": "Указаны только числа"
     },
     {
      "check": "(code.match(/\\d+/g) || []).includes(\"80\")",
      "label": "Порт из файла для сервера открыт"
     },
     {
      "check": "(code.match(/\\d+/g) || []).join(\" \") === \"80 8080\"",
      "label": "Учтено правило сложения списков"
     }
    ]
   },
   {
    "q": "Проверьте сложение файлов на практике.\n\nЧто сделать:\n1. Создайте compose.yaml с сервисом web: nginx:1.27-alpine и переменной MODE: prod.\n2. Создайте compose.override.yaml: порт 8080:80 и MODE: dev.\n3. Выполните docker compose config.\n4. Выполните docker compose -f compose.yaml config.\n5. Сравните вывод.\n\nРезультат:\nВ первом случае есть порт и MODE: dev, во втором порта нет, а MODE: prod.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker compose config\ndocker compose -f compose.yaml config",
    "method": "Команда config — лучший способ понять, что на самом деле получит Docker после всех сложений и подстановок."
   },
   {
    "q": "Попробуйте режим watch.\n\nЧто сделать:\n1. Создайте папку html с index.html и Dockerfile: FROM nginx:1.27-alpine, COPY html /usr/share/nginx/html.\n2. В compose.yaml опишите web: build: ., порт 8080:80 и правило watch: action: sync, path: ./html, target: /usr/share/nginx/html.\n3. Выполните docker compose up --watch.\n4. Измените index.html и обновите страницу в браузере.\n\nРезультат:\nВ терминале видно сообщение о синхронизации, а страница обновляется без пересборки.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "services:\n  web:\n    build: .\n    ports: [\"8080:80\"]\n    develop:\n      watch:\n        - action: sync\n          path: ./html\n          target: /usr/share/nginx/html",
    "method": "nginx читает файл при каждом запросе, поэтому перезапуск не нужен. Остановить слежение можно клавишами Ctrl+C."
   }
  ],
  "quiz": [
   {
    "q": "Какой файл Compose подхватывает сам вместе с compose.yaml?",
    "o": [
     "compose.prod.yaml",
     "compose.override.yaml",
     "compose.dev.yaml",
     "Dockerfile"
    ],
    "a": 1,
    "e": "Остальные файлы указывают флагом -f."
   },
   {
    "q": "Что происходит со списком ports при сложении двух файлов?",
    "o": [
     "Остаётся только последний список",
     "Остаётся только первый список",
     "Пункты добавляются друг к другу",
     "Ошибка"
    ],
    "a": 2,
    "e": "Заменить список можно меткой !override."
   },
   {
    "q": "Когда запускается сервис с profiles: [debug]?",
    "o": [
     "Всегда",
     "Никогда",
     "Только на сервере",
     "Когда указан --profile debug или назван сам сервис"
    ],
    "a": 3,
    "e": "Сервисы без профиля запускаются всегда."
   },
   {
    "q": "Что делает action: rebuild в develop.watch?",
    "o": [
     "Копирует файл в контейнер",
     "Пересобирает образ при изменении файла",
     "Удаляет файл",
     "Перезагружает компьютер"
    ],
    "a": 1,
    "e": "Нужно для списков библиотек, а для кода хватает sync."
   },
   {
    "q": "Чем run отличается от exec?",
    "o": [
     "Ничем",
     "exec собирает образ",
     "run создаёт новый контейнер, exec работает в запущенном",
     "run удаляет сервис"
    ],
    "a": 2,
    "e": "Для разовых задач берут run --rm."
   },
   {
    "q": "Что означает <<: *common?",
    "o": [
     "Удалить common",
     "Комментарий",
     "Вставить содержимое куска с якорем common",
     "Подключить сеть common"
    ],
    "a": 2,
    "e": "Якорь объявляют знаком &."
   },
   {
    "q": "Почему у сервиса с тремя копиями не пишут ports: [\"80:80\"]?",
    "o": [
     "Порты запрещены в Compose",
     "Один порт компьютера может занять только одна копия",
     "Копии не умеют работать с сетью",
     "Порт 80 платный"
    ],
    "a": 1,
    "e": "Перед копиями ставят обратный прокси, например nginx."
   },
   {
    "q": "Для чего нужен include?",
    "o": [
     "Подключить библиотеку Python",
     "Добавить файл в образ",
     "Собрать проект из нескольких независимых файлов",
     "Включить журнал"
    ],
    "a": 2,
    "e": "Пути внутри каждого файла считаются от его папки."
   },
   {
    "q": "Что удаляет флаг --remove-orphans?",
    "o": [
     "Тома с данными",
     "Все образы",
     "Сам файл",
     "Контейнеры сервисов, которых больше нет в файле"
    ],
    "a": 3,
    "e": "Такие контейнеры остаются после удаления сервиса из описания."
   },
   {
    "q": "Как увидеть итог сложения файлов?",
    "o": [
     "docker compose merge",
     "docker compose -f a.yaml -f b.yaml config",
     "cat a.yaml b.yaml",
     "docker inspect"
    ],
    "a": 1,
    "e": "Команда показывает точный результат, который получит Docker."
   }
  ]
 }
]);
