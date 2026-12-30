addLessons("docker", [
 {
  "id": "dk-4-1",
  "body": "## Почему данные пропадают\nКаждый контейнер получает свой **записываемый слой** — тонкую плёнку поверх образа. Всё, что программа записала, лежит там. Удалили контейнер — слой исчез вместе с данными.\n\n```bash\ndocker run -d --name db -e POSTGRES_PASSWORD=secret postgres:16-alpine\n# создали таблицы, внесли заказы...\ndocker rm -f db\n# всё пропало\n```\nА контейнеры удаляют постоянно: при обновлении версии, смене портов, изменении настроек. Значит, важные данные должны жить **вне** контейнера. Для этого есть три способа:\n- **том** (volume) — хранилище, которым управляет сам Docker;\n- **bind mount** — обычная папка компьютера, видимая внутри контейнера;\n- **tmpfs** — временная папка в оперативной памяти.\n\n## Именованные тома\nТом — это отдельная «флешка», которую Docker подключает к контейнеру:\n```bash\ndocker volume create pgdata\ndocker run -d --name db -e POSTGRES_PASSWORD=secret \\\n  -v pgdata:/var/lib/postgresql/data postgres:16-alpine\n```\nЗапись `-v ИМЯ_ТОМА:ПУТЬ_В_КОНТЕЙНЕРЕ` читается так: подключи том `pgdata` в папку `/var/lib/postgresql/data`. PostgreSQL пишет данные именно туда. Теперь контейнер можно удалить и создать заново с тем же томом — данные на месте.\n\nСоздавать том заранее не обязательно: Docker сделает это сам при первом запуске.\n\nКоманды для работы с томами:\n```bash\ndocker volume ls                 # список\ndocker volume inspect pgdata     # подробности, в том числе где лежит на диске\ndocker volume rm pgdata          # удалить (только если он никому не нужен)\ndocker volume prune              # удалить неиспользуемые безымянные тома\ndocker volume prune -a           # удалить ВСЕ неиспользуемые тома, и именованные тоже\n```\n\n> Команды docker volume rm и prune -a удаляют данные безвозвратно, корзины нет. «Неиспользуемый» значит лишь «сейчас нет контейнера с этим томом», а данные там могут быть нужны.\n\n### Заполнение нового тома\nЕсли подключить **пустой** том к папке, где в образе уже есть файлы, Docker скопирует их в том. Поэтому `-v html:/usr/share/nginx/html` сразу покажет стандартную страницу nginx. Копирование происходит один раз: если вы потом обновите образ, в томе останутся старые файлы. Из-за этого не стоит держать в томе код программы.\n\n### Как узнать нужную папку\nУ каждой программы своё место для данных, оно указано на странице образа на Docker Hub:\n```text\npostgres (до версии 17)   /var/lib/postgresql/data\npostgres (с версии 18)    /var/lib/postgresql\nmysql, mariadb            /var/lib/mysql\nredis                     /data\nmongo                     /data/db\n```\nОшиблись папкой — том останется пустым, а данные снова потеряются вместе с контейнером. Проверьте себя: удалите контейнер, создайте заново и убедитесь, что данные на месте.\n\n## Bind mount: папка компьютера\nВместо имени тома пишут **путь к папке**:\n```bash\ndocker run -d --name site -p 8080:80 \\\n  -v \"$(pwd)/html:/usr/share/nginx/html\" nginx:1.27-alpine\n```\n`$(pwd)` подставляет путь текущей папки. Теперь файлы из `html` видны внутри контейнера сразу: поправили страницу, обновили браузер — изменения на месте, пересборка не нужна. Поэтому bind mount незаменим при разработке.\n\nКак Docker отличает одно от другого? Если слева есть знак `/` или начало `./` — это папка, если просто слово — том:\n```text\n-v data:/app/data         том с именем data\n-v ./data:/app/data       папка data рядом с вами\n-v /srv/data:/app/data    папка /srv/data\n```\n\nВ Windows пишите путь в PowerShell через `${PWD}`: `-v \"${PWD}/html:/usr/share/nginx/html\"`.\n\n### Подключение закрывает то, что было\nПапка компьютера **перекрывает** папку образа. Если `html` пустая, контейнер увидит пустоту, хотя в образе файлы были. Копирования, как у томов, здесь нет.\n\nИз-за этого возникает знаменитая проблема с Node.js: вы подключаете проект в `/app`, а установленная в образе папка `node_modules` пропадает. Решение — закрыть её отдельным томом:\n```bash\ndocker run -v \"$(pwd):/app\" -v /app/node_modules myapp:dev\n```\n\n## Только для чтения\nДобавьте в конце `:ro` (read-only), и контейнер не сможет менять файлы:\n```bash\ndocker run -d -p 8080:80 -v \"$(pwd)/html:/usr/share/nginx/html:ro\" nginx:1.27-alpine\n```\nПравило: если программе нужно только читать (настройки, сертификаты, страницы), всегда ставьте `:ro`.\n\n## Полная запись: --mount\nФлаг `--mount` длиннее, зато понятнее: каждый параметр назван.\n```bash\ndocker run -d --name db -e POSTGRES_PASSWORD=secret \\\n  --mount type=volume,source=pgdata,target=/var/lib/postgresql/data \\\n  postgres:16-alpine\n\ndocker run -d --name site -p 8080:80 \\\n  --mount type=bind,source=\"$(pwd)/html\",target=/usr/share/nginx/html,readonly \\\n  nginx:1.27-alpine\n```\nПараметры разделяют запятыми **без пробелов**. Есть важное отличие: если папки на компьютере нет, `-v` молча создаст пустую (и владельцем станет root), а `--mount` сообщит об ошибке. Опечатку в пути легче заметить с `--mount`.\n\n## tmpfs: временная папка в памяти\n```bash\ndocker run -d --tmpfs /tmp:size=64m myapp:1.0\n```\nДанные лежат в оперативной памяти и исчезают при остановке. Подходит для временных файлов и секретов, которые не должны попасть на диск. Работает только на Linux (и внутри Docker Desktop).\n\n## Анонимные тома\nЕсли написать только путь, без имени, Docker создаст том со случайным именем:\n```bash\ndocker run -d -v /data redis:7-alpine\ndocker volume ls\n# local   8f3a9c0d1e...\n```\nТакие же тома появляются из инструкции `VOLUME` в образах. Они копятся и занимают место, а понять, что в них, трудно. Всегда давайте томам имена. Команда `docker rm -v` удаляет контейнер вместе с его анонимными томами, а контейнеры с `--rm` убирают их сами.\n\n## Один том на несколько контейнеров\nТом можно подключить сразу к двум контейнерам. Например, один пишет отчёты, другой раздаёт их через сайт:\n```bash\ndocker run -d --name maker -v reports:/out report-maker:1.0\ndocker run -d --name web -p 8080:80 -v reports:/usr/share/nginx/html:ro nginx:1.27-alpine\n```\nНо **нельзя** подключать один том к двум базам данных: они испортят файлы друг друга.\n\n## Что выбрать\n- Данные базы, загруженные пользователями файлы — **именованный том**.\n- Исходный код при разработке — **bind mount**.\n- Файл настроек на сервере — **bind mount** с `:ro`.\n- Временные файлы и секреты — **tmpfs**.\n\nНа Windows и macOS тома заметно быстрее, чем папки компьютера, потому что лежат внутри виртуальной машины.\n\n## Итоги\n- Записываемый слой исчезает вместе с контейнером.\n- `-v имя:/путь` — том, `-v ./папка:/путь` — папка компьютера.\n- `:ro` запрещает запись, `--mount` не прощает опечаток в пути.\n- `docker volume prune -a` стирает данные навсегда.",
  "tasks": [
   {
    "q": "Сохраните данные PostgreSQL в томе.\n\nЧто нужно написать:\nКоманду docker run: фон, имя db, пароль POSTGRES_PASSWORD=secret, том pgdata в папке /var/lib/postgresql/data, образ postgres:16-alpine.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --name db -e POSTGRES_PASSWORD=secret -v pgdata:/var/lib/postgresql/data postgres:16-alpine",
    "method": "Слева от двоеточия имя тома, справа папка, куда пишет PostgreSQL. Создавать том отдельной командой не обязательно.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"db\") && c.pos[0] === \"postgres:16-alpine\")",
      "label": "Контейнер db из образа postgres:16-alpine в фоне"
     },
     {
      "check": "cmd(\"docker run\", c => c.env(\"POSTGRES_PASSWORD\") === \"secret\")",
      "label": "Задан пароль"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(\"pgdata\", \"/var/lib/postgresql/data\") || {}).type === \"volume\")",
      "label": "Подключён именованный том pgdata"
     }
    ]
   },
   {
    "q": "Разрабатывайте сайт без пересборки образа.\n\nЧто нужно написать:\nКоманду docker run: фон, порт 8080 на 80, папка html из текущей папки подключена в /usr/share/nginx/html только для чтения, образ nginx:1.27-alpine.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d -p 8080:80 -v \"$(pwd)/html:/usr/share/nginx/html:ro\" nginx:1.27-alpine",
    "method": "Знак / или ./ слева показывает, что это папка, а не том. С :ro контейнер не сможет испортить ваши файлы.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.port(8080, 80) && c.pos[0] === \"nginx:1.27-alpine\")",
      "label": "nginx работает в фоне на порту 8080"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(\"./html\", \"/usr/share/nginx/html\") || {}).type === \"bind\")",
      "label": "Подключена папка html, а не том"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(\"./html\", \"/usr/share/nginx/html\") || {}).ro)",
      "label": "Папка доступна только для чтения"
     }
    ]
   },
   {
    "q": "Обновите Redis с сохранением данных. Контейнер cache работает с томом redisdata в папке /data.\n\nЧто нужно написать:\nДве команды: принудительно удалить контейнер cache; запустить новый с тем же именем и томом из образа redis:7-alpine в фоне.",
    "lang": "bash",
    "starter": "",
    "solution": "docker rm -f cache\ndocker run -d --name cache -v redisdata:/data redis:7-alpine",
    "method": "Том живёт отдельно от контейнера, поэтому удаление контейнера его не трогает. Главное — подключить том в ту же папку.",
    "tests": [
     {
      "check": "order(at(\"docker rm\", c => c.on(\"force\") && c.pos[0] === \"cache\"), at(\"docker run\"))",
      "label": "Старый контейнер удалён до запуска нового"
     },
     {
      "check": "!cmd(\"docker volume rm\") && !cmd(\"docker volume prune\")",
      "label": "Том не удаляется"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"cache\") && c.mount(\"redisdata\", \"/data\") && c.pos[0] === \"redis:7-alpine\")",
      "label": "Новый контейнер использует тот же том"
     }
    ]
   },
   {
    "q": "Перепишите команду с флагом -v на полную запись --mount.\n\nЧто нужно написать:\nТу же команду, но с флагом --mount: тип bind, источник /srv/site, назначение /usr/share/nginx/html, только для чтения.",
    "lang": "bash",
    "starter": "docker run -d -p 80:80 -v /srv/site:/usr/share/nginx/html:ro nginx:1.27-alpine",
    "solution": "docker run -d -p 80:80 --mount type=bind,source=/srv/site,target=/usr/share/nginx/html,readonly nginx:1.27-alpine",
    "method": "В --mount параметры названы и разделены запятыми без пробелов. Если папки /srv/site нет, Docker сообщит об ошибке, а не создаст пустую.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"mount\") && !c.on(\"volume\"))",
      "label": "Используется --mount, флага -v нет"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(\"/srv/site\", \"/usr/share/nginx/html\") || {}).type === \"bind\")",
      "label": "Подключена папка /srv/site"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(\"/srv/site\", \"/usr/share/nginx/html\") || {}).ro)",
      "label": "Подключение только для чтения"
     }
    ]
   },
   {
    "q": "Определите тип каждого подключения:\n1) -v logs:/var/log\n2) -v ./logs:/var/log\n3) -v /data\n4) --tmpfs /tmp\n\nЧто нужно написать:\nЧетыре слова через пробел по порядку. Используйте слова: том, папка, анонимный, память.",
    "lang": "text",
    "starter": "",
    "solution": "том папка анонимный память",
    "method": "Просто слово — имя тома, знак ./ — папка компьютера, один путь без двоеточия — анонимный том, --tmpfs — оперативная память.",
    "tests": [
     {
      "check": "(code.toLowerCase().match(/[а-яё]+/g) || []).length === 4",
      "label": "Написаны четыре слова"
     },
     {
      "check": "/^том\\W+папка/.test(code.trim().toLowerCase())",
      "label": "Первые два типа верны"
     },
     {
      "check": "/анонимный\\W+память\\W*$/.test(code.trim().toLowerCase())",
      "label": "Последние два типа верны"
     }
    ]
   },
   {
    "q": "При разработке на Node.js проект подключён в /app, но библиотеки из образа пропали.\n\nЧто нужно написать:\nКоманду docker run с автоудалением для образа web:dev: текущая папка подключена в /app, а папка /app/node_modules закрыта отдельным томом (анонимным или с любым именем). Порт 3000 на 3000.",
    "lang": "bash",
    "starter": "docker run --rm -p 3000:3000 -v \"$(pwd):/app\" web:dev",
    "solution": "docker run --rm -p 3000:3000 -v \"$(pwd):/app\" -v /app/node_modules web:dev",
    "method": "Папка компьютера перекрывает /app целиком. Второй том подключается глубже и возвращает на место node_modules из образа: пустой том заполняется файлами образа.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => (c.mount(\".\", \"/app\") || {}).type === \"bind\")",
      "label": "Текущая папка подключена в /app"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(/^[^./~$]*$/, \"/app/node_modules\") || {}).type === \"volume\")",
      "label": "Для /app/node_modules есть отдельный том"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\") && c.port(3000, 3000) && c.pos[0] === \"web:dev\")",
      "label": "Образ, порт и автоудаление на месте"
     }
    ]
   },
   {
    "q": "Узнайте, где лежит том pgdata, и удалите ненужный том olddata.\n\nЧто нужно написать:\nТри команды: список томов, подробности о pgdata, удаление olddata.",
    "lang": "bash",
    "starter": "",
    "solution": "docker volume ls\ndocker volume inspect pgdata\ndocker volume rm olddata",
    "method": "В выводе inspect нужная строка — Mountpoint. Том нельзя удалить, пока есть контейнер с ним, даже остановленный.",
    "tests": [
     {
      "check": "cmd(\"docker volume ls\")",
      "label": "Показан список томов"
     },
     {
      "check": "cmd(\"docker volume inspect\", c => c.pos.includes(\"pgdata\")) || cmd(\"docker inspect\", c => c.pos.includes(\"pgdata\"))",
      "label": "Показаны подробности pgdata"
     },
     {
      "check": "cmd(\"docker volume rm\", c => c.pos.join() === \"olddata\") && !cmd(\"docker volume prune\")",
      "label": "Удалён только olddata"
     }
    ]
   },
   {
    "q": "Программа хранит временные файлы с секретами в /run/keys. Они не должны попадать на диск.\n\nЧто нужно написать:\nКоманду docker run в фоне для образа vault:1.0, где папка /run/keys находится в оперативной памяти.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --tmpfs /run/keys vault:1.0",
    "method": "tmpfs существует только в памяти и исчезает при остановке контейнера. Размер можно ограничить: --tmpfs /run/keys:size=16m.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.pos[0] === \"vault:1.0\")",
      "label": "Образ vault:1.0 запущен в фоне"
     },
     {
      "check": "cmd(\"docker run\", c => /^\\/run\\/keys(:|$)/.test(c.v(\"tmpfs\") || \"\") || (c.mount(\"\", \"/run/keys\") || {}).type === \"tmpfs\")",
      "label": "Папка /run/keys в памяти"
     },
     {
      "check": "cmd(\"docker run\", c => !c.on(\"volume\"))",
      "label": "Том или папка компьютера не используются"
     }
    ]
   },
   {
    "q": "Проверьте, что том переживает контейнер.\n\nЧто сделать:\n1. Запустите одноразовый контейнер: docker run --rm -v notes:/data alpine:3.20 sh -c \"echo привет > /data/a.txt\".\n2. Запустите второй: docker run --rm -v notes:/data alpine:3.20 cat /data/a.txt.\n3. Повторите второй шаг без флага -v.\n4. Удалите том notes.\n\nРезультат:\nВторой контейнер печатает «привет», без тома файл не находится.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run --rm -v notes:/data alpine:3.20 sh -c \"echo привет > /data/a.txt\"\ndocker run --rm -v notes:/data alpine:3.20 cat /data/a.txt\ndocker run --rm alpine:3.20 cat /data/a.txt\ndocker volume rm notes",
    "method": "Контейнеры разные, том один. Без -v контейнер видит только файлы своего образа."
   },
   {
    "q": "Правьте сайт без перезапуска контейнера.\n\nЧто сделать:\n1. Создайте папку html с файлом index.html.\n2. Запустите nginx с этой папкой, подключённой только для чтения.\n3. Откройте страницу, измените файл, обновите браузер.\n4. Попробуйте изменить файл изнутри: docker exec имя sh -c \"echo x > /usr/share/nginx/html/index.html\".\n\nРезультат:\nПравка с компьютера видна сразу, а запись изнутри завершается ошибкой Read-only file system.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run -d --name live -p 8080:80 -v \"$(pwd)/html:/usr/share/nginx/html:ro\" nginx:1.27-alpine\ndocker exec live sh -c \"echo x > /usr/share/nginx/html/index.html\"\ndocker rm -f live",
    "method": "Контейнер читает те же файлы, что лежат на компьютере, копий нет."
   }
  ],
  "quiz": [
   {
    "q": "Что происходит с файлами в записываемом слое при удалении контейнера?",
    "o": [
     "Попадают в образ",
     "Сохраняются в /tmp",
     "Они исчезают",
     "Переходят в следующий контейнер"
    ],
    "a": 2,
    "e": "Поэтому важные данные хранят в томах или папках компьютера."
   },
   {
    "q": "Чем отличаются -v data:/app и -v ./data:/app?",
    "o": [
     "Первое — том, второе — папка компьютера",
     "Ничем",
     "Первое только для чтения",
     "Второе работает лишь на Windows"
    ],
    "a": 0,
    "e": "Знак / или ./ слева означает путь, просто слово — имя тома."
   },
   {
    "q": "Что делает :ro в конце?",
    "o": [
     "Удаляет файлы при остановке",
     "Запрещает контейнеру менять файлы",
     "Ускоряет чтение",
     "Даёт права root"
    ],
    "a": 1,
    "e": "Это сокращение от read-only, «только чтение»."
   },
   {
    "q": "Что будет, если подключить пустую папку компьютера туда, где в образе есть файлы?",
    "o": [
     "Файлы скопируются в папку",
     "Docker выдаст ошибку",
     "Контейнер увидит пустую папку",
     "Файлы объединятся"
    ],
    "a": 2,
    "e": "Папка компьютера перекрывает папку образа. Копирование бывает только у пустых томов."
   },
   {
    "q": "Что удобнее при разработке для исходного кода?",
    "o": [
     "Анонимный том",
     "tmpfs",
     "Bind mount",
     "docker cp после каждой правки"
    ],
    "a": 2,
    "e": "Изменения видны в контейнере сразу, без пересборки."
   },
   {
    "q": "Чем --mount безопаснее, чем -v, для папок?",
    "o": [
     "Шифрует данные",
     "Делает копию",
     "Сообщает об ошибке, если папки нет",
     "Работает без sudo"
    ],
    "a": 2,
    "e": "-v молча создаст пустую папку, и опечатка останется незамеченной."
   },
   {
    "q": "Можно ли подключить один том к двум работающим PostgreSQL?",
    "o": [
     "Да, это ускорит базу",
     "Нет, они испортят данные",
     "Да, Docker всё согласует",
     "Только с флагом :ro у обеих"
    ],
    "a": 1,
    "e": "База рассчитывает, что файлы меняет только она."
   },
   {
    "q": "Что удалит docker volume prune -a?",
    "o": [
     "Только пустые тома",
     "Все тома, которые не подключены ни к одному контейнеру",
     "Все контейнеры",
     "Все образы"
    ],
    "a": 1,
    "e": "В них могут быть нужные данные, поэтому проверьте список заранее."
   },
   {
    "q": "Где живут данные tmpfs?",
    "o": [
     "В образе",
     "В облаке",
     "В папке /var/lib/docker",
     "В оперативной памяти"
    ],
    "a": 3,
    "e": "При остановке контейнера они исчезают."
   },
   {
    "q": "Откуда берутся тома с длинными случайными именами?",
    "o": [
     "Это вирус",
     "Из инструкции VOLUME в образе или -v без имени",
     "Их создаёт docker ps",
     "Из файла .dockerignore"
    ],
    "a": 1,
    "e": "Это анонимные тома. Лучше всегда давать томам имена."
   }
  ]
 },
 {
  "id": "dk-4-2",
  "body": "## Базы данных в контейнерах\nПоставить PostgreSQL на компьютер — это установщик, служба, настройки и сложное удаление. В контейнере нужна одна команда, а разные проекты спокойно используют разные версии. Для разработки это почти всегда лучший способ. На сервере тоже годится, если соблюдать три правила: **том, копии, точная версия**.\n\n### PostgreSQL\n```bash\ndocker run -d --name pg \\\n  -e POSTGRES_USER=shop -e POSTGRES_PASSWORD=secret -e POSTGRES_DB=shop \\\n  -v pgdata:/var/lib/postgresql/data \\\n  -p 127.0.0.1:5432:5432 postgres:16-alpine\ndocker exec -it pg psql -U shop shop     # консоль SQL\n```\nПеременные задают пользователя, пароль и имя базы. Обязателен только пароль. Без `POSTGRES_USER` пользователь будет `postgres`, без `POSTGRES_DB` база получит имя пользователя.\n\n### MySQL\n```bash\ndocker run -d --name my \\\n  -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=shop \\\n  -e MYSQL_USER=anna -e MYSQL_PASSWORD=secret \\\n  -v mydata:/var/lib/mysql mysql:8.4\ndocker exec -it my mysql -uanna -psecret shop\n```\nПосле `-p` в команде `mysql` пробела нет, это особенность программы.\n\n### Redis\nRedis хранит данные в памяти. Чтобы они пережили перезапуск, включите запись на диск:\n```bash\ndocker run -d --name cache -v redisdata:/data redis:7-alpine redis-server --appendonly yes\ndocker exec cache redis-cli set name Анна\ndocker exec cache redis-cli --raw get name\n```\n\n> Переменные POSTGRES_* и MYSQL_* действуют только при первом запуске с пустым томом. Если том уже заполнен, смена пароля в -e ничего не изменит. Это самая частая причина «правильный пароль не подходит».\n\n## Начальное заполнение базы\nОфициальные образы postgres и mysql при первом запуске выполняют файлы из папки `/docker-entrypoint-initdb.d`: сценарии `.sql`, `.sql.gz` и `.sh` в алфавитном порядке.\n```bash\n# папка initdb: 01-tables.sql, 02-data.sql\ndocker run -d --name pg -e POSTGRES_PASSWORD=secret \\\n  -v pgdata:/var/lib/postgresql/data \\\n  -v \"$(pwd)/initdb:/docker-entrypoint-initdb.d:ro\" postgres:16-alpine\n```\nНомера в начале имён задают порядок. Сценарии тоже выполняются **только на пустом томе**. Изменили файлы — для проверки удалите том и создайте заново (учебный, конечно, а не рабочий).\n\n## Готова ли база\nКонтейнер запущен — ещё не значит, что база принимает запросы. Ей нужно несколько секунд. Проверить готовность:\n```bash\ndocker exec pg pg_isready -U shop\n# /run/postgresql:5432 - accepting connections\n```\nДля MySQL есть `mysqladmin ping`, для Redis — `redis-cli ping`, ответ `PONG`.\n\n## Права на файлы\nLinux различает пользователей не по именам, а по номерам — **UID**. В контейнере и на компьютере номера общие, а имена разные. Отсюда две типичные неприятности.\n\n**Файлы принадлежат root.** Контейнер работал от root и создал файлы в вашей папке. Теперь вы не можете их удалить без `sudo`. Решение — запускать от своего номера:\n```bash\ndocker run --rm -u \"$(id -u):$(id -g)\" -v \"$(pwd):/work\" -w /work \\\n  python:3.12-slim python -c \"open('out.txt', 'w').write('ok')\"\n```\n`id -u` печатает номер вашего пользователя, `id -g` — номер группы.\n\n**Permission denied.** Программа работает от обычного пользователя, а папка принадлежит другому. Узнайте номер пользователя в образе и отдайте ему папку:\n```bash\ndocker run --rm myapp:1.0 id             # uid=1000(appuser) ...\nsudo chown -R 1000:1000 ./data\n```\nДля тома то же самое делают временным контейнером:\n```bash\ndocker run --rm -u root -v appdata:/data alpine:3.20 chown -R 1000:1000 /data\n```\nВ Docker Desktop на Windows и macOS таких проблем с папками почти нет: он сам подменяет владельца.\n\n## Резервная копия базы: правильный способ\nКопию базы делают **её собственной программой**. Для PostgreSQL это `pg_dump`: она печатает команды SQL, из которых база собирается заново.\n```bash\ndocker exec pg pg_dump -U shop shop > shop.sql                    # простая копия\ndocker exec pg pg_dump -U shop shop | gzip > shop-2026-01-15.sql.gz   # сжатая\n```\nЗнак `>` сохраняет вывод в файл на вашем компьютере. Обратите внимание: здесь **нет** флага `-t`. Терминал добавил бы в файл лишние символы.\n\nВосстановление:\n```bash\ndocker exec -i pg psql -U shop shop < shop.sql\ngunzip -c shop-2026-01-15.sql.gz | docker exec -i pg psql -U shop shop\n```\nЗдесь нужен флаг `-i`: данные идут **внутрь** контейнера.\n\nДля MySQL:\n```bash\ndocker exec my mysqldump -uroot -proot shop > shop.sql\ndocker exec -i my mysql -uroot -proot shop < shop.sql\n```\n\n> Копия, которую ни разу не восстанавливали, — не копия, а надежда. Раз в месяц разворачивайте её в отдельном контейнере и проверяйте данные.\n\n## Копия любого тома через tar\nДля обычных файлов (картинки пользователей, документы) подойдёт архив. Временный контейнер подключает и том, и папку компьютера:\n```bash\ndocker run --rm -v uploads:/data:ro -v \"$(pwd):/backup\" \\\n  alpine:3.20 tar czf /backup/uploads.tar.gz -C /data .\n```\n- том `uploads` подключён только для чтения;\n- текущая папка видна как `/backup`;\n- `tar czf` создаёт сжатый архив, `-C /data .` значит «всё из папки /data».\n\nВосстановление в новый том:\n```bash\ndocker volume create uploads2\ndocker run --rm -v uploads2:/data -v \"$(pwd):/backup:ro\" \\\n  alpine:3.20 tar xzf /backup/uploads.tar.gz -C /data\n```\nТак же переносят том на другой сервер: архив копируют командой `scp`.\n\nДля базы такой способ годится, только если её **остановить**: файлы работающей базы меняются на ходу, и копия выйдет испорченной.\n\n## Обновление версии базы\nВнутри одной главной версии (16.3 → 16.9) всё просто: новый образ, тот же том.\n\nСмена главной версии (16 → 17) сложнее: формат файлов другой, и новый PostgreSQL откажется работать со старым томом:\n```text\nFATAL: database files are incompatible with server\nDETAIL: The data directory was initialized by PostgreSQL version 16\n```\nНадёжный путь — копия и восстановление:\n```bash\ndocker exec old pg_dumpall -U postgres > all.sql        # всё содержимое старой базы\ndocker run -d --name new -e POSTGRES_PASSWORD=secret -v pg17:/var/lib/postgresql/data postgres:17-alpine\ndocker exec -i new psql -U postgres < all.sql           # когда новая база готова\n```\nСтарый том не трогайте, пока не убедитесь, что всё работает. Поэтому в образе всегда пишут номер версии: `postgres:latest` однажды перепрыгнет на новую главную версию, и база не запустится.\n\nЕщё одна тонкость: начиная с PostgreSQL 18 образ хранит данные в другом месте, и том подключают к `/var/lib/postgresql`, без `/data`.\n\n## Держать ли рабочую базу в контейнере\nДа, если проект небольшой и вы настроили копии. Для крупных проектов часто берут **управляемую базу** у облачного провайдера: он сам делает копии, обновления и следит за сбоями. Приложение остаётся в контейнерах.\n\n## Итоги\n- Переменные и папка `initdb.d` работают только на пустом томе.\n- Права зависят от номера пользователя: помогает `-u \"$(id -u):$(id -g)\"` или `chown`.\n- Базу копируют через `pg_dump` или `mysqldump`, файлы — через `tar`.\n- Главную версию базы меняют через копию и восстановление.",
  "tasks": [
   {
    "q": "Запустите MySQL для учебного проекта.\n\nЧто нужно написать:\nКоманду docker run: фон, имя my, образ mysql:8.4, пароль администратора MYSQL_ROOT_PASSWORD=root, база MYSQL_DATABASE=shop, том mydata в /var/lib/mysql.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --name my -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=shop -v mydata:/var/lib/mysql mysql:8.4",
    "method": "База shop создаётся при первом запуске на пустом томе. При повторных запусках эти переменные уже не действуют.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"my\") && c.pos[0] === \"mysql:8.4\")",
      "label": "Контейнер my из mysql:8.4 в фоне"
     },
     {
      "check": "cmd(\"docker run\", c => c.env(\"MYSQL_ROOT_PASSWORD\") === \"root\" && c.env(\"MYSQL_DATABASE\") === \"shop\")",
      "label": "Заданы пароль и имя базы"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(\"mydata\", \"/var/lib/mysql\") || {}).type === \"volume\")",
      "label": "Данные лежат в томе mydata"
     }
    ]
   },
   {
    "q": "Сделайте копию базы PostgreSQL.\n\nЧто нужно написать:\nКоманду, которая выполняет pg_dump в контейнере pg для базы shop от пользователя shop и сохраняет результат в файл shop.sql на компьютере.",
    "lang": "bash",
    "starter": "",
    "solution": "docker exec pg pg_dump -U shop shop > shop.sql",
    "method": "Знак > выполняет ваш терминал, поэтому файл появляется на компьютере, а не в контейнере. Флаг -t здесь испортил бы файл.",
    "tests": [
     {
      "check": "cmd(\"docker exec\", c => c.pos[0] === \"pg\" && c.pos[1] === \"pg_dump\")",
      "label": "pg_dump выполняется в контейнере pg"
     },
     {
      "check": "cmd(\"docker exec\", c => !c.on(\"tty\") && /(-U ?|--username[= ])shop\\b/.test(c.args) && /(^| )(-d |--dbname=)?shop( |$)/.test(c.args.replace(/(-U ?|--username[= ])shop/, \"\").replace(/>.*$/, \"\")))",
      "label": "Указаны пользователь и база shop, терминал не выделяется"
     },
     {
      "check": "has(/>\\s*(\\.\\/)?shop\\.sql\\s*$/m) && !/sh -c/.test(code)",
      "label": "Результат сохраняется в shop.sql на компьютере"
     }
    ]
   },
   {
    "q": "Восстановите базу из копии.\n\nЧто нужно написать:\nКоманду, которая передаёт файл shop.sql с компьютера в программу psql внутри контейнера pg (пользователь shop, база shop).",
    "lang": "bash",
    "starter": "",
    "solution": "docker exec -i pg psql -U shop shop < shop.sql",
    "method": "Флаг -i держит ввод открытым, иначе psql не получит данные. Флаг -t не нужен: данные приходят из файла, а не с клавиатуры.",
    "tests": [
     {
      "check": "cmd(\"docker exec\", c => c.pos[0] === \"pg\" && c.pos[1] === \"psql\")",
      "label": "psql запускается в контейнере pg"
     },
     {
      "check": "cmd(\"docker exec\", c => c.on(\"interactive\") && !c.on(\"tty\"))",
      "label": "Ввод открыт, терминал не выделен"
     },
     {
      "check": "has(/<\\s*(\\.\\/)?shop\\.sql/) || has(/cat\\s+(\\.\\/)?shop\\.sql\\s*\\|/)",
      "label": "Файл shop.sql передаётся на вход"
     }
    ]
   },
   {
    "q": "Заархивируйте том с картинками пользователей.\n\nЧто нужно написать:\nОдноразовый контейнер alpine:3.20: том uploads подключён в /data только для чтения, текущая папка — в /backup, команда tar создаёт архив /backup/uploads.tar.gz с содержимым /data.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run --rm -v uploads:/data:ro -v \"$(pwd):/backup\" alpine:3.20 tar czf /backup/uploads.tar.gz -C /data .",
    "method": "Контейнер служит мостиком между томом и папкой компьютера. Подключение тома с :ro защищает данные от случайной записи.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\") && c.pos[0] === \"alpine:3.20\")",
      "label": "Одноразовый контейнер alpine:3.20"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(\"uploads\", \"/data\") || {}).ro && (c.mount(\".\", \"/backup\") || {}).type === \"bind\")",
      "label": "Том только для чтения, папка компьютера для архива"
     },
     {
      "check": "cmd(\"docker run\", c => /^tar -?c\\w*z?\\w* .*\\/backup\\/uploads\\.tar\\.gz.*\\/data/.test(c.args) && /^tar -?\\w*z/.test(c.args))",
      "label": "tar создаёт сжатый архив из /data"
     }
    ]
   },
   {
    "q": "Контейнер создаёт файлы в вашей папке, но они принадлежат root, и вы не можете их удалить.\n\nЧто нужно написать:\nИсправленную команду, в которой программа работает от номера вашего пользователя и вашей группы. Номера подставьте командой id.",
    "lang": "bash",
    "starter": "docker run --rm -v \"$(pwd):/work\" -w /work python:3.12-slim python make_report.py",
    "solution": "docker run --rm -u \"$(id -u):$(id -g)\" -v \"$(pwd):/work\" -w /work python:3.12-slim python make_report.py",
    "method": "Linux сравнивает владельцев по номерам. С флагом -u новые файлы сразу принадлежат вам.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"user\"))",
      "label": "Задан пользователь"
     },
     {
      "check": "cmd(\"docker run\", c => /^\\$\\(id -u\\):\\$\\(id -g\\)$/.test(c.v(\"user\")))",
      "label": "Номера берутся из команды id"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\") && c.mount(\".\", \"/work\") && c.is(\"workdir\", \"/work\") && c.pos[0] === \"python:3.12-slim\" && /make_report\\.py$/.test(c.args))",
      "label": "Остальное не изменилось"
     }
    ]
   },
   {
    "q": "При первом запуске PostgreSQL должен сам создать таблицы из файлов папки initdb.\n\nЧто нужно написать:\nКоманду docker run: фон, имя pg, пароль secret, том pgdata в /var/lib/postgresql/data, папка ./initdb подключена в папку сценариев образа только для чтения, образ postgres:16-alpine.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --name pg -e POSTGRES_PASSWORD=secret -v pgdata:/var/lib/postgresql/data -v ./initdb:/docker-entrypoint-initdb.d:ro postgres:16-alpine",
    "method": "Сценарии выполняются по алфавиту и только на пустом томе. Если база уже создана, файлы будут проигнорированы.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"pg\") && c.env(\"POSTGRES_PASSWORD\") === \"secret\" && c.pos[0] === \"postgres:16-alpine\")",
      "label": "База запущена с паролем и именем"
     },
     {
      "check": "cmd(\"docker run\", c => c.mount(\"pgdata\", \"/var/lib/postgresql/data\"))",
      "label": "Данные лежат в томе pgdata"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(\"./initdb\", \"/docker-entrypoint-initdb.d\") || {}).ro)",
      "label": "Папка initdb подключена для чтения в нужное место"
     }
    ]
   },
   {
    "q": "Вы сменили POSTGRES_PASSWORD с old на new, пересоздали контейнер с тем же томом, но подходит только старый пароль.\n\nЧто нужно написать:\nОдну букву с причиной:\nА — Docker запомнил старый образ\nБ — переменная действует только при первом запуске на пустом томе\nВ — пароль слишком короткий\nГ — нужно открыть другой порт",
    "lang": "text",
    "starter": "",
    "solution": "Б",
    "method": "Пароль уже записан в базе внутри тома. Сменить его можно командой SQL: ALTER USER postgres PASSWORD 'new'.",
    "tests": [
     {
      "check": "/^[а-гa-d]$/.test(code.trim().toLowerCase())",
      "label": "Ответ — одна буква"
     },
     {
      "check": "!ans(\"в\", \"г\")",
      "label": "Причина не в порте и не в длине"
     },
     {
      "check": "ans(\"б\")",
      "label": "Причина названа верно"
     }
    ]
   },
   {
    "q": "Дождитесь готовности баз перед запуском программы.\n\nЧто нужно написать:\nДве команды: проверить готовность PostgreSQL в контейнере pg программой pg_isready и готовность Redis в контейнере cache командой redis-cli ping.",
    "lang": "bash",
    "starter": "",
    "solution": "docker exec pg pg_isready\ndocker exec cache redis-cli ping",
    "method": "Обе программы возвращают код 0, когда база отвечает. Эти же команды используют в проверках здоровья.",
    "tests": [
     {
      "check": "cmd(\"docker exec\", c => c.pos[0] === \"pg\" && c.pos[1] === \"pg_isready\")",
      "label": "Проверяется PostgreSQL"
     },
     {
      "check": "cmd(\"docker exec\", c => c.pos[0] === \"cache\" && /^redis-cli .*ping$/i.test(c.args))",
      "label": "Проверяется Redis"
     },
     {
      "check": "cmds.length === 2",
      "label": "Нет лишних команд"
     }
    ]
   },
   {
    "q": "Пройдите полный путь: база, копия, потеря, восстановление.\n\nЧто сделать:\n1. Запустите PostgreSQL с томом и создайте таблицу: docker exec pg psql -U postgres -c \"CREATE TABLE t(x int); INSERT INTO t VALUES (42);\".\n2. Сделайте копию командой pg_dump в файл.\n3. Удалите контейнер и том.\n4. Запустите новую базу с новым томом и восстановите копию.\n5. Проверьте: docker exec pg psql -U postgres -c \"SELECT * FROM t;\".\n\nРезультат:\nПоследняя команда показывает число 42.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run -d --name pg -e POSTGRES_PASSWORD=secret -v pgtest:/var/lib/postgresql/data postgres:16-alpine\ndocker exec pg psql -U postgres -c \"CREATE TABLE t(x int); INSERT INTO t VALUES (42);\"\ndocker exec pg pg_dump -U postgres postgres > copy.sql\ndocker rm -f pg\ndocker volume rm pgtest\ndocker run -d --name pg -e POSTGRES_PASSWORD=secret -v pgtest2:/var/lib/postgresql/data postgres:16-alpine\ndocker exec -i pg psql -U postgres postgres < copy.sql\ndocker exec pg psql -U postgres -c \"SELECT * FROM t;\"",
    "method": "Между запуском базы и командами подождите несколько секунд, пока pg_isready не ответит accepting connections."
   },
   {
    "q": "Разберитесь с номерами пользователей.\n\nЧто сделать:\n1. Выполните id на своём компьютере (в Windows — внутри WSL).\n2. Выполните docker run --rm python:3.12-slim id.\n3. Выполните docker run --rm -u 1234 python:3.12-slim id.\n4. Создайте файл из контейнера в текущей папке от root и от своего номера, сравните владельцев командой ls -ln.\n\nРезультат:\nПо умолчанию uid=0(root). С флагом -u номер другой, и новые файлы принадлежат ему.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "id\ndocker run --rm python:3.12-slim id\ndocker run --rm -u 1234 python:3.12-slim id\ndocker run --rm -v \"$(pwd):/w\" alpine:3.20 touch /w/root.txt\ndocker run --rm -u \"$(id -u):$(id -g)\" -v \"$(pwd):/w\" alpine:3.20 touch /w/mine.txt\nls -ln",
    "method": "Флаг -n показывает номера вместо имён. В Docker Desktop оба файла могут принадлежать вам, это нормально."
   }
  ],
  "quiz": [
   {
    "q": "Когда действует переменная POSTGRES_PASSWORD?",
    "o": [
     "При каждом запуске",
     "Только при первом запуске на пустом томе",
     "Только после docker restart",
     "Никогда"
    ],
    "a": 1,
    "e": "Дальше пароль хранится внутри базы, то есть в томе."
   },
   {
    "q": "Чем правильно копировать работающую базу PostgreSQL?",
    "o": [
     "Командой tar по файлам тома",
     "Программой pg_dump",
     "Командой docker commit",
     "Командой docker save"
    ],
    "a": 1,
    "e": "Файлы работающей базы меняются на ходу, копия через tar может быть испорчена."
   },
   {
    "q": "Почему при восстановлении нужен флаг -i?",
    "o": [
     "Он ускоряет базу",
     "Данные из файла передаются внутрь контейнера",
     "Он создаёт том",
     "Он показывает прогресс"
    ],
    "a": 1,
    "e": "Без него ввод закрыт, и psql ничего не получит."
   },
   {
    "q": "Почему при копировании не ставят -t?",
    "o": [
     "Терминал добавит в файл лишние символы",
     "Команда станет медленной",
     "pg_dump не работает без пароля",
     "Файл станет больше на 10 МБ"
    ],
    "a": 0,
    "e": "Терминал меняет окончания строк, и копия портится."
   },
   {
    "q": "Как Linux определяет владельца файла в общей папке?",
    "o": [
     "По имени пользователя",
     "По имени контейнера",
     "По паролю",
     "По номеру пользователя (UID)"
    ],
    "a": 3,
    "e": "Имена в контейнере и на компьютере могут отличаться, сравниваются номера."
   },
   {
    "q": "Что произойдёт, если запустить postgres:17 на томе от postgres:16?",
    "o": [
     "База откажется запускаться",
     "Данные обновятся сами",
     "Том очистится",
     "Ничего особенного"
    ],
    "a": 0,
    "e": "Формат файлов главных версий разный. Переносите через pg_dumpall."
   },
   {
    "q": "Когда выполняются файлы из /docker-entrypoint-initdb.d?",
    "o": [
     "При каждом старте",
     "По расписанию",
     "При первом запуске на пустом томе",
     "При остановке"
    ],
    "a": 2,
    "e": "Для повторной проверки нужен новый том."
   },
   {
    "q": "Почему опасен тег postgres:latest?",
    "o": [
     "Он не скачивается",
     "Однажды главная версия сменится, и база не запустится",
     "Он работает без пароля",
     "Он хранит данные в памяти"
    ],
    "a": 1,
    "e": "Указывайте хотя бы главную версию, например postgres:16-alpine."
   },
   {
    "q": "Как включить в Redis сохранение на диск?",
    "o": [
     "Добавить POSTGRES_DB",
     "Открыть порт 6379",
     "Запустить redis-server --appendonly yes и подключить том к /data",
     "Никак"
    ],
    "a": 2,
    "e": "Без этого после пересоздания контейнера данные пропадут."
   },
   {
    "q": "Что делать с резервной копией после создания?",
    "o": [
     "Проверить восстановление в отдельном контейнере",
     "Удалить через день",
     "Положить в образ",
     "Хранить в том же томе"
    ],
    "a": 0,
    "e": "Только пробное восстановление доказывает, что копия рабочая."
   }
  ]
 },
 {
  "id": "dk-5-1",
  "body": "## У каждого контейнера своя сеть\nКонтейнер похож на отдельный компьютер: у него свой сетевой адрес, свои порты и свой `localhost`. Поэтому десять контейнеров могут одновременно слушать порт 80 и не мешать друг другу.\n\nОтсюда главное правило, о которое спотыкаются все: **`localhost` внутри контейнера — это сам контейнер**. Не ваш компьютер и не соседний контейнер. Если программа в контейнере пишет «не могу подключиться к localhost:5432», она ищет базу внутри себя.\n\nЧтобы контейнеры видели друг друга, их помещают в одну **сеть Docker**.\n\n## Сеть по умолчанию\nПосле установки есть три сети:\n```bash\ndocker network ls\n# NAME      DRIVER\n# bridge    bridge\n# host      host\n# none      null\n```\nЕсли не указать сеть, контейнер попадает в `bridge`. Слово означает «мост»: Docker создаёт виртуальный коммутатор, к которому подключены контейнеры. Каждый получает адрес вида `172.17.0.2`.\n\nВ этой сети контейнеры могут общаться **только по адресу**. Но адрес меняется при каждом пересоздании, поэтому записывать его в настройки нельзя.\n\n## Своя сеть: общение по именам\nСоздайте собственную сеть, и в ней заработает **DNS** — служба, которая превращает имена в адреса. Именем служит имя контейнера.\n```bash\ndocker network create shop-net\ndocker run -d --name db --network shop-net -e POSTGRES_PASSWORD=secret postgres:16-alpine\ndocker run -d --name api --network shop-net \\\n  -e DATABASE_URL=postgresql://postgres:secret@db:5432/postgres myapi:1.0\n```\nПосмотрите на адрес базы: `db:5432`. Программа `api` обращается к базе просто по имени `db`. Какой бы адрес ни получил контейнер, имя останется прежним.\n\nПроверим связь:\n```bash\ndocker run --rm --network shop-net alpine:3.20 ping -c 2 db\n# 64 bytes from 172.18.0.2 ...\ndocker run --rm --network shop-net alpine:3.20 nslookup db\n```\n\nЗапомните две выгоды своей сети:\n- имена вместо адресов;\n- изоляция: контейнеры других проектов сюда не попадут.\n\n> В сети bridge по умолчанию имена не работают. Всегда создавайте свою сеть, даже для двух контейнеров.\n\n## Порты: внутри и снаружи\nФлаг `-p` нужен для доступа **с компьютера** или из интернета. Между контейнерами одной сети порты открыты и так.\n```bash\ndocker run -d --name web --network shop-net -p 8080:80 nginx:1.27-alpine\n```\n- с компьютера: `http://localhost:8080`;\n- из контейнера `api`: `http://web:80` — порт **внутренний**, а не 8080.\n\nЧастая ошибка — обращаться к соседнему контейнеру по внешнему порту `web:8080`. Там ничего нет.\n\nОтсюда совет по безопасности: базе данных `-p` не нужен. Программа найдёт её по имени внутри сети, а снаружи к ней никто не подключится.\n\n### Варианты записи -p\n```text\n-p 8080:80                порт 8080 компьютера ведёт на 80 контейнера\n-p 127.0.0.1:8080:80      то же, но доступно только с этого компьютера\n-p 80                     случайный свободный порт компьютера\n-p 53:53/udp              протокол UDP вместо TCP\n-p 8000-8002:8000-8002    сразу три порта\n```\nКакой порт выбран, покажет `docker port web`.\n\n## Подключить и отключить на ходу\nСеть можно менять у работающего контейнера:\n```bash\ndocker network connect shop-net old-app       # добавить в сеть\ndocker network disconnect bridge old-app      # убрать из сети\ndocker network inspect shop-net               # кто в сети и с какими адресами\n```\nКонтейнер может состоять сразу в нескольких сетях.\n\n## Псевдонимы\nКроме имени контейнеру дают дополнительные сетевые имена:\n```bash\ndocker run -d --name pg16 --network shop-net --network-alias database \\\n  -e POSTGRES_PASSWORD=secret postgres:16-alpine\n```\nТеперь он откликается и на `pg16`, и на `database`. Удобно при замене: новый контейнер получает тот же псевдоним, и программы не нужно перенастраивать.\n\nЕсли один псевдоним дать нескольким контейнерам, DNS вернёт все их адреса. Получается простейшее распределение нагрузки.\n\n## Изоляция: две сети\nПредставьте три части: сайт, сервер и база. Сайту незачем видеть базу. Разделим их:\n```bash\ndocker network create front\ndocker network create back\n\ndocker run -d --name db --network back -e POSTGRES_PASSWORD=secret postgres:16-alpine\ndocker run -d --name api --network back myapi:1.0\ndocker network connect front api\ndocker run -d --name web --network front -p 80:80 nginx:1.27-alpine\n```\n`api` состоит в обеих сетях и служит посредником. `web` видит `api`, но не видит `db`: даже имя `db` для него не существует. Если взломают сайт, до базы напрямую не добраться.\n\n## Обратиться к своему компьютеру\nИногда программа в контейнере должна обратиться к службе, запущенной прямо на вашем компьютере. Для этого есть специальное имя `host.docker.internal`:\n```bash\ndocker run --rm alpine:3.20 wget -qO- http://host.docker.internal:3000\n```\nВ Docker Desktop оно работает сразу. На Linux его нужно добавить:\n```bash\ndocker run --rm --add-host host.docker.internal:host-gateway \\\n  alpine:3.20 wget -qO- http://host.docker.internal:3000\n```\nСлужба на компьютере должна слушать `0.0.0.0`, а не только `127.0.0.1`.\n\nФлаг `--add-host имя:адрес` вообще полезен: он добавляет строку в файл `/etc/hosts` контейнера.\n\n## Общая сеть с другим контейнером\n```bash\ndocker run --rm -it --network container:web alpine:3.20 sh\n# здесь localhost:80 — это nginx из контейнера web\n```\nВторой контейнер использует сеть первого целиком. Так подключают инструменты для отладки.\n\n## Почему не подключается: порядок проверки\n- Оба контейнера работают? `docker ps`.\n- Они в одной сети? `docker network inspect shop-net`.\n- Обращаетесь по имени, а не через `localhost`?\n- Порт внутренний, а не внешний?\n- Программа слушает `0.0.0.0`, а не `127.0.0.1`?\n- Служба уже готова? Базе нужно несколько секунд.\n\nСообщения об ошибках подсказывают причину:\n- `could not translate host name` или `Name or service not known` — имя не найдено: разные сети или опечатка;\n- `Connection refused` — контейнер найден, но на этом порту никто не слушает;\n- `timeout` — ответа нет: не тот адрес или мешает фаервол.\n\n## Уборка\n```bash\ndocker network rm shop-net     # удалить, если в ней нет контейнеров\ndocker network prune           # удалить все неиспользуемые\n```\n\n## Итоги\n- `localhost` в контейнере — это сам контейнер.\n- В своей сети контейнеры находят друг друга по именам.\n- Между контейнерами используют внутренний порт, `-p` нужен только для доступа снаружи.\n- Базу прячут в отдельной сети и не публикуют её порт.",
  "tasks": [
   {
    "q": "Соедините программу и базу данных.\n\nЧто нужно написать:\nТри команды: создать сеть shop-net; запустить в ней базу (фон, имя db, пароль POSTGRES_PASSWORD=secret, образ postgres:16-alpine) без открытых портов; запустить в ней программу (фон, имя api, образ myapi:1.0).",
    "lang": "bash",
    "starter": "",
    "solution": "docker network create shop-net\ndocker run -d --name db --network shop-net -e POSTGRES_PASSWORD=secret postgres:16-alpine\ndocker run -d --name api --network shop-net myapi:1.0",
    "method": "В своей сети программа найдёт базу по имени db. Порт базы наружу не открываем: он нужен только внутри сети.",
    "tests": [
     {
      "check": "order(at(\"docker network create\", c => c.pos[0] === \"shop-net\"), at(\"docker run\"))",
      "label": "Сеть создана раньше контейнеров"
     },
     {
      "check": "cmd(\"docker run\", c => c.is(\"name\", \"db\") && c.vals(\"network\").includes(\"shop-net\") && c.env(\"POSTGRES_PASSWORD\") === \"secret\" && !c.on(\"publish\") && c.on(\"detach\"))",
      "label": "База в сети shop-net и без открытых портов"
     },
     {
      "check": "cmd(\"docker run\", c => c.is(\"name\", \"api\") && c.vals(\"network\").includes(\"shop-net\") && c.pos[0] === \"myapi:1.0\" && c.on(\"detach\"))",
      "label": "Программа в той же сети"
     }
    ]
   },
   {
    "q": "Программа в контейнере api не может подключиться к базе. База — контейнер db с PostgreSQL в той же сети. Сейчас в настройках: postgresql://shop:secret@localhost:5432/shop\n\nЧто нужно написать:\nИсправленную строку подключения.",
    "lang": "text",
    "starter": "postgresql://shop:secret@localhost:5432/shop",
    "solution": "postgresql://shop:secret@db:5432/shop",
    "method": "localhost внутри контейнера api — это сам api. Базу находят по имени её контейнера.",
    "tests": [
     {
      "check": "!/localhost|127\\.0\\.0\\.1/.test(code)",
      "label": "Адрес больше не localhost"
     },
     {
      "check": "/@db(:5432)?\\//.test(code)",
      "label": "База найдена по имени контейнера"
     },
     {
      "check": "/^postgresql:\\/\\/shop:secret@[^/]+\\/shop$/.test(code.trim())",
      "label": "Пользователь, пароль и имя базы не изменились"
     }
    ]
   },
   {
    "q": "Контейнер web запущен с флагом -p 8080:80. К нему обращается контейнер api из той же сети.\n\nЧто нужно написать:\nАдрес сайта для контейнера api, начиная с http:// и с указанием порта.",
    "lang": "text",
    "starter": "",
    "solution": "http://web:80",
    "method": "Порт 8080 существует только на компьютере. Между контейнерами используют внутренний порт 80. Для http его можно даже не писать.",
    "tests": [
     {
      "check": "/^http:\\/\\//.test(code.trim())",
      "label": "Адрес начинается с http://"
     },
     {
      "check": "/^http:\\/\\/web\\b/.test(code.trim())",
      "label": "Использовано имя контейнера"
     },
     {
      "check": "/^http:\\/\\/web(:80)?\\/?$/.test(code.trim())",
      "label": "Порт внутренний, а не внешний"
     }
    ]
   },
   {
    "q": "Подключите работающий контейнер к сети и проверьте, кто в ней есть.\n\nЧто нужно написать:\nДве команды: добавить контейнер old-app в сеть shop-net; показать подробности сети.",
    "lang": "bash",
    "starter": "",
    "solution": "docker network connect shop-net old-app\ndocker network inspect shop-net",
    "method": "Сначала имя сети, потом контейнера. В выводе inspect раздел Containers перечисляет участников и их адреса.",
    "tests": [
     {
      "check": "cmd(\"docker network connect\")",
      "label": "Контейнер подключается к сети"
     },
     {
      "check": "cmd(\"docker network connect\", c => c.pos.join(\" \") === \"shop-net old-app\")",
      "label": "Порядок имён верный: сеть, затем контейнер"
     },
     {
      "check": "cmd(\"docker network inspect\", c => c.pos.includes(\"shop-net\")) || cmd(\"docker inspect\", c => c.pos.includes(\"shop-net\"))",
      "label": "Показаны подробности сети"
     }
    ]
   },
   {
    "q": "Спрячьте базу от сайта, разделив их на две сети.\n\nЧто нужно написать:\nКоманды: создать сети front и back; запустить api (фон, образ myapi:1.0) в сети back; подключить api ещё и к сети front; запустить web (фон, образ nginx:1.27-alpine, порт 80 на 80) в сети front.",
    "lang": "bash",
    "starter": "",
    "solution": "docker network create front\ndocker network create back\ndocker run -d --name api --network back myapi:1.0\ndocker network connect front api\ndocker run -d --name web --network front -p 80:80 nginx:1.27-alpine",
    "method": "api состоит в обеих сетях, поэтому видит и сайт, и базу. web видит только api.",
    "tests": [
     {
      "check": "cmd(\"docker network create\", c => c.pos.includes(\"front\")) && cmd(\"docker network create\", c => c.pos.includes(\"back\"))",
      "label": "Созданы обе сети"
     },
     {
      "check": "cmd(\"docker run\", c => c.is(\"name\", \"api\") && c.vals(\"network\").includes(\"back\") && (c.vals(\"network\").includes(\"front\") || cmds.some(x => x.name === \"docker network connect\" && x.pos.join(\" \") === \"front api\")))",
      "label": "api состоит в обеих сетях"
     },
     {
      "check": "cmd(\"docker run\", c => c.is(\"name\", \"web\") && c.vals(\"network\").join() === \"front\" && c.port(80, 80)) && !cmd(\"docker network connect\", c => c.pos.join(\" \") === \"back web\")",
      "label": "web только в сети front и с портом 80"
     }
    ]
   },
   {
    "q": "На Linux программа в контейнере должна обратиться к службе на самом компьютере по имени host.docker.internal.\n\nЧто нужно написать:\nКоманду docker run в фоне для образа bot:1.0, которая добавляет это имя и направляет его на компьютер.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --add-host host.docker.internal:host-gateway bot:1.0",
    "method": "Слово host-gateway Docker заменяет адресом компьютера в сети контейнеров. В Docker Desktop это имя работает и без флага.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.pos[0] === \"bot:1.0\")",
      "label": "Образ bot:1.0 запущен в фоне"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"add-host\"))",
      "label": "Добавлено имя через --add-host"
     },
     {
      "check": "cmd(\"docker run\", c => /^host\\.docker\\.internal[:=]host-gateway$/.test(c.v(\"add-host\")))",
      "label": "Имя ведёт на компьютер"
     }
    ]
   },
   {
    "q": "Дайте базе второе сетевое имя, чтобы программы не зависели от имени контейнера.\n\nЧто нужно написать:\nКоманду docker run: фон, имя pg16, сеть shop-net, псевдоним database, пароль secret, образ postgres:16-alpine.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --name pg16 --network shop-net --network-alias database -e POSTGRES_PASSWORD=secret postgres:16-alpine",
    "method": "Когда придёт время перейти на новую версию, контейнер pg17 получит тот же псевдоним database, и настройки программ менять не придётся.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"pg16\") && c.vals(\"network\").includes(\"shop-net\"))",
      "label": "Контейнер pg16 в сети shop-net"
     },
     {
      "check": "cmd(\"docker run\", c => c.vals(\"network-alias\").includes(\"database\"))",
      "label": "Задан псевдоним database"
     },
     {
      "check": "cmd(\"docker run\", c => c.env(\"POSTGRES_PASSWORD\") === \"secret\" && c.pos[0] === \"postgres:16-alpine\")",
      "label": "Образ и пароль на месте"
     }
    ]
   },
   {
    "q": "Программа пишет: «Connection refused» при обращении к db:5433. Имя db находится, база PostgreSQL запущена с -p 5433:5432 и готова.\n\nЧто нужно написать:\nНомер порта, который нужно указать программе в той же сети.",
    "lang": "text",
    "starter": "",
    "solution": "5432",
    "method": "Имя найдено, значит сеть в порядке. Порт 5433 существует только на компьютере, внутри контейнера база слушает 5432.",
    "tests": [
     {
      "check": "/^\\d+$/.test(code.trim())",
      "label": "Ответ — число"
     },
     {
      "check": "code.trim() !== \"5433\"",
      "label": "Это не внешний порт"
     },
     {
      "check": "ans(\"5432\")",
      "label": "Указан внутренний порт базы"
     }
    ]
   },
   {
    "q": "Убедитесь, что имена работают только в своей сети.\n\nЧто сделать:\n1. Запустите docker run -d --name n1 nginx:1.27-alpine (сеть по умолчанию).\n2. Выполните docker run --rm alpine:3.20 ping -c 1 n1.\n3. Создайте сеть lab и запустите в ней nginx с именем n2.\n4. Выполните docker run --rm --network lab alpine:3.20 ping -c 1 n2.\n5. Удалите контейнеры и сеть.\n\nРезультат:\nВ первом случае ping отвечает bad address, во втором приходит ответ от n2.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run -d --name n1 nginx:1.27-alpine\ndocker run --rm alpine:3.20 ping -c 1 n1\ndocker network create lab\ndocker run -d --name n2 --network lab nginx:1.27-alpine\ndocker run --rm --network lab alpine:3.20 ping -c 1 n2\ndocker rm -f n1 n2\ndocker network rm lab",
    "method": "Служба имён Docker работает только в сетях, созданных вами. Поэтому сеть создают даже для двух контейнеров."
   },
   {
    "q": "Проверьте изоляцию двух сетей.\n\nЧто сделать:\n1. Создайте сети front и back.\n2. Запустите nginx с именем secret в сети back.\n3. Попробуйте обратиться к нему из сети front: docker run --rm --network front alpine:3.20 wget -qO- -T 3 http://secret.\n4. Повторите из сети back.\n5. Удалите контейнер и сети.\n\nРезультат:\nИз сети front имя secret не находится, из сети back приходит страница nginx.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker network create front\ndocker network create back\ndocker run -d --name secret --network back nginx:1.27-alpine\ndocker run --rm --network front alpine:3.20 wget -qO- -T 3 http://secret\ndocker run --rm --network back alpine:3.20 wget -qO- -T 3 http://secret\ndocker rm -f secret\ndocker network rm front back",
    "method": "Флаг -T 3 ограничивает ожидание тремя секундами. Разные сети Docker не пропускает друг к другу."
   }
  ],
  "quiz": [
   {
    "q": "Что означает localhost внутри контейнера?",
    "o": [
     "Ваш компьютер",
     "Сам этот контейнер",
     "Соседний контейнер",
     "Сервер Docker Hub"
    ],
    "a": 1,
    "e": "Поэтому до базы в другом контейнере по localhost не достучаться."
   },
   {
    "q": "Почему стоит создавать свою сеть, а не использовать bridge по умолчанию?",
    "o": [
     "Она быстрее интернета",
     "Она бесплатная",
     "В ней контейнеры находят друг друга по именам",
     "Без неё не работает docker build"
    ],
    "a": 2,
    "e": "Служба имён работает только в пользовательских сетях."
   },
   {
    "q": "Контейнер web запущен с -p 8080:80. По какому порту к нему обратится сосед по сети?",
    "o": [
     "8080",
     "По любому",
     "443",
     "80"
    ],
    "a": 3,
    "e": "Проброшенный порт существует только на компьютере."
   },
   {
    "q": "Нужен ли базе флаг -p, если к ней обращается только контейнер из той же сети?",
    "o": [
     "Да, обязательно",
     "Нет",
     "Да, но только 5432",
     "Только при первом запуске"
    ],
    "a": 1,
    "e": "Внутри сети порты доступны и так, а лишний открытый порт опасен."
   },
   {
    "q": "Почему нельзя записывать в настройки адрес 172.18.0.2?",
    "o": [
     "Он принадлежит другой стране",
     "Docker запрещает цифры",
     "Он может смениться после пересоздания контейнера",
     "Он всегда занят"
    ],
    "a": 2,
    "e": "Используйте имя контейнера, оно постоянное."
   },
   {
    "q": "Что означает ошибка «Connection refused»?",
    "o": [
     "Имя не найдено",
     "Нет интернета",
     "Адрес найден, но на этом порту никто не слушает",
     "Неверный пароль"
    ],
    "a": 2,
    "e": "Проверьте порт и адрес, на котором слушает программа."
   },
   {
    "q": "Как обратиться из контейнера к службе на своём компьютере?",
    "o": [
     "По localhost",
     "По имени host.docker.internal",
     "По имени my-computer",
     "Это невозможно"
    ],
    "a": 1,
    "e": "На Linux нужно добавить --add-host host.docker.internal:host-gateway."
   },
   {
    "q": "Может ли контейнер состоять в двух сетях?",
    "o": [
     "Нет",
     "Только если он остановлен",
     "Да",
     "Только nginx"
    ],
    "a": 2,
    "e": "Так контейнер-посредник соединяет сайт и закрытую базу."
   },
   {
    "q": "Что делает -p 127.0.0.1:8080:80?",
    "o": [
     "Открывает порт для всех",
     "Закрывает порт 80",
     "Меняет адрес контейнера",
     "Открывает порт только для этого компьютера"
    ],
    "a": 3,
    "e": "С других устройств сети подключиться не получится."
   },
   {
    "q": "Что даёт --network-alias database?",
    "o": [
     "Новую базу данных",
     "Дополнительное имя контейнера в сети",
     "Второй адрес компьютера",
     "Пароль для сети"
    ],
    "a": 1,
    "e": "При замене контейнера псевдоним можно передать новому."
   }
  ]
 },
 {
  "id": "dk-5-2",
  "body": "## Драйверы сетей\nЗа каждой сетью стоит **драйвер** — способ, которым Docker соединяет контейнеры. Вы уже знакомы с `bridge`. Вот все основные:\n- `bridge` — виртуальный коммутатор на одном компьютере. Выбор в 95 % случаев;\n- `host` — контейнер использует сеть компьютера напрямую;\n- `none` — сети нет совсем;\n- `overlay` — одна сеть на несколько серверов;\n- `macvlan` и `ipvlan` — контейнер выглядит как отдельное устройство в вашей домашней или офисной сети.\n\nДрайвер выбирают при создании: `docker network create -d bridge имя`. Без `-d` это `bridge`.\n\n## host: без изоляции сети\n```bash\ndocker run -d --network host nginx:1.27-alpine\n```\nnginx сразу занимает порт 80 компьютера. Флаг `-p` не нужен и не действует. Плюс — нет лишней прослойки, что важно при огромном потоке данных. Минусы:\n- два контейнера не могут занять один порт;\n- контейнер видит все сетевые службы компьютера, в том числе закрытые;\n- на Linux это работает напрямую, а в Docker Desktop режим нужно отдельно включить в настройках.\n\nБерите `host`, только когда точно знаете зачем: например, для программ, которые следят за сетью компьютера.\n\n## none: полная изоляция\n```bash\ndocker run --rm --network none -v \"$(pwd):/work\" -w /work python:3.12-slim python script.py\n```\nВ контейнере остаётся лишь `localhost`. Подходит, чтобы запустить непроверенный скрипт или обработать секретные данные: отправить их наружу он не сможет.\n\n## Внутренняя сеть: --internal\n```bash\ndocker network create --internal back\n```\nКонтейнеры такой сети видят друг друга, но **не имеют выхода в интернет**, и опубликовать их порт наружу нельзя. Идеально для баз данных. Если базу взломают, она не сможет отправить данные злоумышленнику.\n\nПрограмме, которой нужны и база, и интернет, дают две сети:\n```bash\ndocker network create --internal back\ndocker network create front\ndocker run -d --name db --network back -e POSTGRES_PASSWORD=secret postgres:16-alpine\ndocker run -d --name api --network front myapi:1.0\ndocker network connect back api\n```\n\n## Адреса и подсети\n**Подсеть** — диапазон адресов сети. Запись `172.18.0.0/16` значит: первые 16 бит (`172.18`) постоянны, остальное меняется, всего около 65 тысяч адресов. `/24` — 256 адресов.\n\nОбычно Docker выбирает подсеть сам. Но иногда она совпадает с офисной сетью или VPN, и тогда часть адресов становится недоступна: вы подключили VPN, а рабочий сайт не открывается. Решение — задать подсеть вручную:\n```bash\ndocker network create --subnet 10.50.0.0/24 --gateway 10.50.0.1 lab\ndocker run -d --name fixed --network lab --ip 10.50.0.10 nginx:1.27-alpine\n```\nПостоянный адрес `--ip` можно задать только в сети с указанной подсетью. Нужен он редко, имена удобнее.\n\nДиапазоны для всех будущих сетей меняют в `daemon.json`:\n```json\n{\n  \"default-address-pools\": [\n    { \"base\": \"10.200.0.0/16\", \"size\": 24 }\n  ]\n}\n```\nТеперь каждая новая сеть получит 256 адресов из диапазона `10.200.x.x`.\n\nЭта же настройка помогает при ошибке `all predefined address pools have been fully subnetted`: Docker исчерпал диапазоны. Сначала попробуйте `docker network prune`.\n\n## DNS внутри контейнера\nВ своих сетях контейнер спрашивает имена у встроенной службы Docker по адресу `127.0.0.11`. Она знает имена соседей, а остальные вопросы передаёт обычным DNS-серверам.\n```bash\ndocker exec web cat /etc/resolv.conf\n# nameserver 127.0.0.11\n```\nДругой DNS-сервер задают флагом `--dns 1.1.1.1` или ключом `dns` в `daemon.json`.\n\n## Публикация портов и фаервол\nКак работает `-p` на Linux? Docker добавляет правила в **iptables** — систему ядра, которая направляет сетевые пакеты. Пришёл пакет на порт 8080 — ядро переписывает адрес и отправляет его контейнеру.\n\nОтсюда опасная ловушка. Популярный фаервол **ufw** тоже пишет правила iptables, но правила Docker срабатывают **раньше**. Вы запретили порт 5432 в `ufw`, запустили базу с `-p 5432:5432` — и порт открыт всему интернету.\n\nКак защититься:\n- не публиковать порт без необходимости;\n- публиковать только для себя: `-p 127.0.0.1:5432:5432`;\n- использовать фаервол облачного провайдера: он стоит до сервера;\n- писать свои правила в цепочку `DOCKER-USER`, которую Docker не трогает.\n\nМожно поменять адрес публикации по умолчанию в `daemon.json`: `\"ip\": \"127.0.0.1\"`. Тогда `-p 8080:80` в стандартной сети откроет порт только для этого компьютера.\n\n> Проверяйте открытые порты снаружи, с другого компьютера. Проверка с самого сервера ничего не доказывает.\n\n## macvlan: контейнер как устройство в сети\n```bash\ndocker network create -d macvlan \\\n  --subnet 192.168.1.0/24 --gateway 192.168.1.1 \\\n  -o parent=eth0 homelan\ndocker run -d --network homelan --ip 192.168.1.50 pihole/pihole\n```\nКонтейнер получает собственный адрес в домашней сети, и роутер видит его как отдельный компьютер. Параметр `parent` — имя сетевой карты. Нужно для программ, которые обязаны стоять на стандартных портах со своим адресом: DNS-серверов, систем умного дома. Особенность: сам компьютер по умолчанию не видит такой контейнер. На Wi-Fi и в облаках `macvlan` обычно не работает.\n\n## overlay: сеть на несколько серверов\nКогда контейнеры стоят на разных серверах, `bridge` их не соединит. Драйвер `overlay` упаковывает пакеты и передаёт их между серверами, а контейнерам кажется, что они в одной сети. Он работает в режиме Swarm, о котором будет отдельный урок.\n\n## Инструменты диагностики\nВ маленьких образах нет сетевых программ. Удобен готовый образ `nicolaka/netshoot`, где есть всё:\n```bash\ndocker run --rm -it --network shop-net nicolaka/netshoot\n```\nВнутри доступны:\n```text\ndig db                    какой адрес у имени db\nping -c 3 db              отвечает ли контейнер\nnc -zv db 5432            открыт ли порт\ncurl -v http://api:8000   запрос с подробностями\nss -tlnp                  кто какие порты слушает\ntcpdump -i eth0 port 80   посмотреть сами пакеты\n```\nЧтобы увидеть сеть **изнутри** конкретного контейнера, подключитесь к его сети:\n```bash\ndocker run --rm -it --network container:api nicolaka/netshoot ss -tlnp\n# LISTEN 127.0.0.1:8000      программа слушает только себя — вот причина\n```\n\nПорядок поиска от простого к сложному:\n- **имя**: `dig db`. Нет адреса — разные сети;\n- **порт**: `nc -zv db 5432`. `refused` — программа не слушает;\n- **ответ**: `curl -v`. Ответ есть, но с ошибкой — дело в самой программе.\n\n## Медленная или рвущаяся сеть\nЕсли маленькие запросы проходят, а большие зависают, особенно через VPN, причина может быть в **MTU** — наибольшем размере пакета. У VPN он меньше обычных 1500 байт. Задайте его для сети:\n```bash\ndocker network create -o com.docker.network.driver.mtu=1400 vpn-net\n```\n\n## Итоги\n- `bridge` подходит почти всегда, `host` убирает изоляцию, `none` отключает сеть.\n- `--internal` закрывает выход в интернет, ставьте для баз.\n- Порты Docker обходят `ufw`: публикуйте на `127.0.0.1`.\n- Диагностика: сначала имя, потом порт, потом ответ программы.",
  "tasks": [
   {
    "q": "Запустите непроверенный скрипт так, чтобы он не мог ничего отправить в интернет.\n\nЧто нужно написать:\nКоманду docker run с автоудалением: образ python:3.12-slim, без сети, текущая папка подключена в /work только для чтения, команда python /work/script.py.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run --rm --network none -v \"$(pwd):/work:ro\" python:3.12-slim python /work/script.py",
    "method": "С сетью none в контейнере остаётся только localhost. Подключение :ro не даёт скрипту испортить ваши файлы.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.is(\"network\", \"none\"))",
      "label": "Сеть отключена"
     },
     {
      "check": "cmd(\"docker run\", c => (c.mount(\".\", \"/work\") || {}).ro)",
      "label": "Папка подключена только для чтения"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\") && c.pos[0] === \"python:3.12-slim\" && /python3? \\/work\\/script\\.py$/.test(c.args))",
      "label": "Скрипт запускается в одноразовом контейнере"
     }
    ]
   },
   {
    "q": "Создайте для баз данных сеть без выхода в интернет.\n\nЧто нужно написать:\nКоманду создания сети back, контейнеры которой видят друг друга, но не имеют доступа наружу.",
    "lang": "bash",
    "starter": "",
    "solution": "docker network create --internal back",
    "method": "Во внутренней сети нет маршрута наружу. Программу, которой нужен интернет, дополнительно подключают ко второй сети.",
    "tests": [
     {
      "check": "cmd(\"docker network create\")",
      "label": "Создаётся сеть"
     },
     {
      "check": "cmd(\"docker network create\", c => c.pos[0] === \"back\")",
      "label": "Сеть называется back"
     },
     {
      "check": "cmd(\"docker network create\", c => c.on(\"internal\"))",
      "label": "Сеть внутренняя"
     }
    ]
   },
   {
    "q": "Рабочий VPN использует адреса 172.18.x.x и конфликтует с сетью Docker.\n\nЧто нужно написать:\nКоманду создания сети lab с подсетью 10.50.0.0/24 и шлюзом 10.50.0.1.",
    "lang": "bash",
    "starter": "",
    "solution": "docker network create --subnet 10.50.0.0/24 --gateway 10.50.0.1 lab",
    "method": "Подсеть выбирают так, чтобы она не пересекалась с офисной сетью и VPN. Шлюз можно не указывать, Docker возьмёт первый адрес.",
    "tests": [
     {
      "check": "cmd(\"docker network create\", c => c.pos[0] === \"lab\")",
      "label": "Создаётся сеть lab"
     },
     {
      "check": "cmd(\"docker network create\", c => c.is(\"subnet\", \"10.50.0.0/24\"))",
      "label": "Подсеть 10.50.0.0/24"
     },
     {
      "check": "cmd(\"docker network create\", c => c.is(\"gateway\", \"10.50.0.1\"))",
      "label": "Шлюз 10.50.0.1"
     }
    ]
   },
   {
    "q": "Проверьте, открыт ли порт базы для других контейнеров.\n\nЧто нужно написать:\nКоманду, которая запускает одноразовый контейнер nicolaka/netshoot в сети shop-net и выполняет nc -zv db 5432.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run --rm --network shop-net nicolaka/netshoot nc -zv db 5432",
    "method": "nc пробует подключиться к порту и сразу отключается (-z), -v печатает результат. Ответ succeeded значит, что сеть в порядке.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\") && /^nicolaka\\/netshoot(:|$)/.test(c.pos[0]))",
      "label": "Контейнер одноразовый и из образа netshoot"
     },
     {
      "check": "cmd(\"docker run\", c => c.is(\"network\", \"shop-net\"))",
      "label": "Он подключён к сети shop-net"
     },
     {
      "check": "cmd(\"docker run\", c => /^nc -(zv|vz|z -v|v -z) db 5432$/.test(c.args))",
      "label": "Проверяется порт 5432 у db"
     }
    ]
   },
   {
    "q": "На сервере включён фаервол ufw, порт 5432 в нём запрещён. База запущена командой docker run -d -p 5432:5432 postgres:16-alpine.\n\nЧто нужно написать:\nОдно слово, да или нет: доступна ли база из интернета?",
    "lang": "text",
    "starter": "",
    "solution": "да",
    "method": "Правила Docker срабатывают раньше правил ufw, поэтому порт открыт. Публикуйте порт на 127.0.0.1 или не публикуйте вовсе.",
    "tests": [
     {
      "check": "code.trim().split(/\\s+/).length === 1",
      "label": "Ответ — одно слово"
     },
     {
      "check": "ans(\"да\", \"нет\")",
      "label": "Ответ — да или нет"
     },
     {
      "check": "ans(\"да\")",
      "label": "Ответ верный"
     }
    ]
   },
   {
    "q": "Измените диапазон адресов для всех новых сетей Docker.\n\nЧто нужно написать:\nСодержимое daemon.json с ключом default-address-pools: список из одного объекта, где base равен 10.200.0.0/16, а size равен 24 (число).",
    "lang": "text",
    "starter": "",
    "solution": "{\n  \"default-address-pools\": [\n    { \"base\": \"10.200.0.0/16\", \"size\": 24 }\n  ]\n}",
    "method": "Каждая новая сеть получит подсеть /24, то есть 256 адресов. Существующие сети не изменятся, их нужно пересоздать.",
    "tests": [
     {
      "check": "typeof JSON.parse(code) === \"object\"",
      "label": "Файл является правильным JSON"
     },
     {
      "check": "Array.isArray(JSON.parse(code)[\"default-address-pools\"]) && JSON.parse(code)[\"default-address-pools\"].length === 1",
      "label": "Задан список диапазонов"
     },
     {
      "check": "JSON.parse(code)[\"default-address-pools\"][0].base === \"10.200.0.0/16\" && JSON.parse(code)[\"default-address-pools\"][0].size === 24",
      "label": "Диапазон и размер верны"
     }
    ]
   },
   {
    "q": "Программа в контейнере api не отвечает соседям. Узнайте, на каком адресе она слушает.\n\nЧто нужно написать:\nКоманду, которая запускает одноразовый контейнер nicolaka/netshoot в сети контейнера api и выполняет ss -tlnp.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run --rm --network container:api nicolaka/netshoot ss -tlnp",
    "method": "Режим container:имя даёт второму контейнеру ту же сеть. Если в выводе 127.0.0.1:8000, программа слушает только себя, нужен адрес 0.0.0.0.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.is(\"network\", \"container:api\"))",
      "label": "Используется сеть контейнера api"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\") && /^nicolaka\\/netshoot(:|$)/.test(c.pos[0]))",
      "label": "Контейнер одноразовый, образ netshoot"
     },
     {
      "check": "cmd(\"docker run\", c => /^ss -\\w*l\\w*/.test(c.args))",
      "label": "Выполняется ss с показом слушающих портов"
     }
    ]
   },
   {
    "q": "Подберите драйвер сети для каждого случая:\n1) обычные контейнеры на одном сервере\n2) контейнеры на нескольких серверах\n3) контейнер должен получить свой адрес в домашней сети\n4) сеть контейнеру не нужна совсем\n\nЧто нужно написать:\nЧетыре названия через пробел: bridge, overlay, macvlan, none в правильном порядке.",
    "lang": "text",
    "starter": "none macvlan overlay bridge",
    "solution": "bridge overlay macvlan none",
    "method": "bridge — выбор по умолчанию, overlay соединяет серверы, macvlan делает контейнер отдельным устройством, none отключает сеть.",
    "tests": [
     {
      "check": "(code.toLowerCase().match(/[a-z]+/g) || []).sort().join() === \"bridge,macvlan,none,overlay\" && !/^none/.test(code.trim())",
      "label": "Перечислены четыре драйвера"
     },
     {
      "check": "/^bridge\\W+overlay/i.test(code.trim())",
      "label": "Первые два случая верны"
     },
     {
      "check": "/macvlan\\W+none\\W*$/i.test(code.trim())",
      "label": "Последние два случая верны"
     }
    ]
   },
   {
    "q": "Проверьте, что внутренняя сеть действительно закрыта.\n\nЧто сделать:\n1. Создайте сеть closed с флагом --internal.\n2. Выполните в ней: docker run --rm --network closed alpine:3.20 ping -c 1 -W 2 1.1.1.1.\n3. Запустите nginx с именем inner в этой сети и обратитесь к нему из второго контейнера той же сети.\n4. Удалите контейнер и сеть.\n\nРезультат:\nАдрес 1.1.1.1 недоступен, а сосед inner отвечает.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker network create --internal closed\ndocker run --rm --network closed alpine:3.20 ping -c 1 -W 2 1.1.1.1\ndocker run -d --name inner --network closed nginx:1.27-alpine\ndocker run --rm --network closed alpine:3.20 wget -qO- http://inner\ndocker rm -f inner\ndocker network rm closed",
    "method": "Сообщение Network unreachable означает, что маршрута наружу нет. Именно это и нужно базе данных."
   },
   {
    "q": "Исследуйте сеть работающего проекта.\n\nЧто сделать:\n1. Создайте сеть lab и запустите в ней nginx с именем web.\n2. Войдите в контейнер nicolaka/netshoot в этой же сети.\n3. Выполните dig web, nc -zv web 80, nc -zv web 81, curl -I http://web.\n4. Сравните ответы для портов 80 и 81.\n\nРезультат:\ndig показывает адрес web, порт 80 открыт, для порта 81 — Connection refused.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker network create lab\ndocker run -d --name web --network lab nginx:1.27-alpine\ndocker run --rm -it --network lab nicolaka/netshoot\n# внутри: dig web; nc -zv web 80; nc -zv web 81; curl -I http://web\ndocker rm -f web\ndocker network rm lab",
    "method": "Refused приходит сразу: контейнер есть, но порт никто не слушает. Долгое ожидание означало бы, что пакеты теряются."
   }
  ],
  "quiz": [
   {
    "q": "Какой драйвер сети используется по умолчанию?",
    "o": [
     "bridge",
     "host",
     "overlay",
     "macvlan"
    ],
    "a": 0,
    "e": "Он подходит почти для всех задач на одном сервере."
   },
   {
    "q": "Что происходит с флагом -p при --network host?",
    "o": [
     "Он не действует, программа сразу занимает порт компьютера",
     "Открывает два порта",
     "Шифрует порт",
     "Меняет порт на случайный"
    ],
    "a": 0,
    "e": "Контейнер использует сеть компьютера напрямую."
   },
   {
    "q": "Чем полезна сеть с флагом --internal?",
    "o": [
     "Она быстрее",
     "В ней больше адресов",
     "Она соединяет серверы",
     "Контейнеры в ней не имеют выхода в интернет"
    ],
    "a": 3,
    "e": "Взломанная база не сможет отправить данные наружу."
   },
   {
    "q": "Почему ufw не защищает порт, открытый через -p?",
    "o": [
     "ufw не работает на серверах",
     "Docker удаляет ufw",
     "Правила Docker срабатывают раньше правил ufw",
     "Порты Docker невидимы"
    ],
    "a": 2,
    "e": "Поэтому публикуйте порт на 127.0.0.1 или используйте фаервол провайдера."
   },
   {
    "q": "Что означает /24 в адресе 10.50.0.0/24?",
    "o": [
     "24 контейнера",
     "Сеть из 256 адресов",
     "Порт 24",
     "24 часа аренды"
    ],
    "a": 1,
    "e": "Первые 24 бита постоянны, меняется только последнее число."
   },
   {
    "q": "Какой адрес у встроенной службы имён Docker?",
    "o": [
     "127.0.0.11",
     "8.8.8.8",
     "172.17.0.1",
     "0.0.0.0"
    ],
    "a": 0,
    "e": "Она знает имена контейнеров и передаёт остальные запросы обычному DNS."
   },
   {
    "q": "dig db не находит адрес. Что проверить первым?",
    "o": [
     "Находятся ли контейнеры в одной сети",
     "Пароль базы",
     "Размер образа",
     "Версию PostgreSQL"
    ],
    "a": 0,
    "e": "Имена видны только внутри общей сети."
   },
   {
    "q": "Зачем нужен образ netshoot?",
    "o": [
     "В нём собраны сетевые инструменты для диагностики",
     "Он ускоряет сеть",
     "Это игра",
     "Он заменяет nginx"
    ],
    "a": 0,
    "e": "В маленьких образах нет ни curl, ни dig, ни nc."
   },
   {
    "q": "Для чего нужен драйвер overlay?",
    "o": [
     "Для работы без сети",
     "Для хранения файлов",
     "Для графического интерфейса",
     "Для общей сети между несколькими серверами"
    ],
    "a": 3,
    "e": "Используется в режиме Swarm."
   },
   {
    "q": "Маленькие запросы через VPN проходят, а большие зависают. Что подозревать?",
    "o": [
     "Слишком большой MTU",
     "Неверный пароль",
     "Старый образ",
     "Нехватку места на диске"
    ],
    "a": 0,
    "e": "У VPN размер пакета меньше обычного, его задают для сети Docker."
   }
  ]
 }
]);
