addLessons("docker", [
 {
  "id": "dk-7-1",
  "body": "## Что такое реестр\nВы собрали образ на своём компьютере. Как он попадёт на сервер или к коллеге? Через **реестр** — хранилище образов в сети. Работает как облако для файлов:\n- `docker push` — отправить образ в реестр;\n- `docker pull` — скачать.\n\nСамые известные реестры:\n- **Docker Hub** (`docker.io`) — используется по умолчанию;\n- **GitHub Container Registry**, GHCR (`ghcr.io`) — удобен, если код на GitHub;\n- **GitLab Container Registry** — встроен в GitLab;\n- реестры облаков: Amazon ECR, Google Artifact Registry, Azure ACR;\n- **свой собственный** — на вашем сервере.\n\nВнутри реестра лежат **репозитории**. Репозиторий — это набор версий одного образа.\n\n## Полное имя образа\n```text\nghcr.io/anna/shop-api:1.4.2\nреестр  владелец репозиторий тег\n```\nИмя говорит Docker, **куда** отправлять образ и **откуда** брать. Если части пропущены, Docker дописывает их сам:\n```text\nnginx              →  docker.io/library/nginx:latest\nanna/shop          →  docker.io/anna/shop:latest\nghcr.io/anna/shop  →  ghcr.io/anna/shop:latest\n```\n`library` — раздел официальных образов Docker Hub. Имена репозиториев пишут маленькими буквами.\n\n## Публикация на Docker Hub\nСначала войдите:\n```bash\ndocker login                 # откроет страницу входа в браузере\ndocker login -u anna         # спросит пароль или токен\n```\nВместо пароля создайте **токен доступа** в настройках профиля Docker Hub. Токен можно ограничить (только чтение) и отозвать, не меняя пароль.\n\nЗатем дайте образу полное имя и отправьте:\n```bash\ndocker tag shop-api:1.0 anna/shop-api:1.0\ndocker push anna/shop-api:1.0\n```\n`docker tag` не копирует образ, а добавляет ему второе имя. Можно и сразу собрать с нужным именем: `docker build -t anna/shop-api:1.0 .`\n\nНа другом компьютере:\n```bash\ndocker run -d anna/shop-api:1.0\n```\n\nПри отправке слои, которые в реестре уже есть, пропускаются (`Layer already exists`). Поэтому второй раз отправка занимает секунды.\n\n> Бесплатный репозиторий Docker Hub по умолчанию открыт всем. Перед push убедитесь, что в образе нет паролей и ключей, или сделайте репозиторий закрытым.\n\n## GHCR: реестр GitHub\n```bash\necho \"$GITHUB_TOKEN\" | docker login ghcr.io -u anna --password-stdin\ndocker tag shop-api:1.0 ghcr.io/anna/shop-api:1.0\ndocker push ghcr.io/anna/shop-api:1.0\n```\nТокен создают в настройках GitHub, ему нужно право `write:packages`.\n\nОбратите внимание на `--password-stdin`: пароль приходит через ввод. Если написать его прямо в команде (`-p секрет`), он останется в истории терминала.\n\nНовый образ в GHCR закрыт. Чтобы связать его с репозиторием кода, добавьте в Dockerfile метку:\n```dockerfile\nLABEL org.opencontainers.image.source=\"https://github.com/anna/shop\"\n```\n\n### Где хранится пароль\nПосле входа данные записываются в `~/.docker/config.json`. Docker Desktop прячет их в защищённое хранилище системы. На Linux без дополнительной настройки они лежат почти открыто, поэтому на серверах используйте токен **только для чтения**. Выйти: `docker logout ghcr.io`.\n\n## Как называть версии\nТег — это просто метка, её можно перевесить на другой образ. Хорошие правила:\n\n**Семантические версии** `ГЛАВНАЯ.ДОПОЛНИТЕЛЬНАЯ.ИСПРАВЛЕНИЕ`:\n- `1.4.2` → `1.4.3` — исправили ошибку;\n- `1.4.2` → `1.5.0` — добавили возможность;\n- `1.4.2` → `2.0.0` — изменили так, что старое перестанет работать.\n\nОдному образу дают сразу несколько тегов:\n```bash\ndocker build -t anna/shop:1.4.2 -t anna/shop:1.4 -t anna/shop:1 -t anna/shop:latest .\ndocker push --all-tags anna/shop\n```\nТогда пользователь выбирает сам: `1.4` получит все исправления, `1.4.2` останется неизменным.\n\n**Метка коммита** — первые символы номера версии в Git: `shop:3f9a1c2`. Всегда ясно, из какого кода собран образ:\n```bash\ndocker build -t anna/shop:$(git rev-parse --short HEAD) .\n```\n\n### Почему latest опасен\n`latest` — обычный тег, который подставляется, если другого нет. Он **не означает** «самый новый». Проблемы:\n- на двух серверах с `latest` могут работать разные версии;\n- непонятно, на что откатываться после ошибки;\n- `docker run` не проверяет обновления: если `latest` уже скачан, возьмёт старый.\n\nНа сервере всегда указывайте точную версию.\n\n## Дайджест\nТег можно перевесить, а **дайджест** — отпечаток содержимого — нельзя:\n```bash\ndocker pull nginx:1.27-alpine\n# Digest: sha256:65645c7bb6a0...\ndocker pull nginx@sha256:65645c7bb6a0...\n```\nРазвёртывание по дайджесту даёт гарантию: работает ровно тот образ, который вы проверили.\n\nПосмотреть, что есть в реестре, не скачивая:\n```bash\ndocker buildx imagetools inspect nginx:1.27-alpine\n```\n\n## Лимиты Docker Hub\nDocker Hub ограничивает число скачиваний: меньше всего — без входа, больше — для вошедших. Сообщение `toomanyrequests: You have reached your pull rate limit` значит, что лимит исчерпан. Точные числа меняются, смотрите их на сайте Docker.\n\nЧто делать: войти через `docker login`, использовать кеш сборки, поднять у себя зеркало.\n\n## Свой реестр\nРеестр сам является контейнером:\n```bash\ndocker run -d --name registry --restart unless-stopped \\\n  -p 127.0.0.1:5000:5000 -v registry:/var/lib/registry registry:2\n\ndocker tag shop-api:1.0 localhost:5000/shop-api:1.0\ndocker push localhost:5000/shop-api:1.0\ncurl http://localhost:5000/v2/_catalog\n# {\"repositories\":[\"shop-api\"]}\n```\nДля `localhost` Docker разрешает обычный HTTP. Для любого другого адреса нужен **HTTPS**, иначе увидите `server gave HTTP response to HTTPS client`. Кроме сертификата, настройте вход по паролю: открытым реестром быстро воспользуются чужие.\n\nДля компаний есть **Harbor**: свой реестр с веб-интерфейсом, правами и проверкой уязвимостей.\n\n### Зеркало Docker Hub\nРеестр умеет работать как кеш: первый раз скачивает из Docker Hub, дальше отдаёт сам. Запускают его с переменной `REGISTRY_PROXY_REMOTEURL=https://registry-1.docker.io`, а в `daemon.json` пишут:\n```json\n{ \"registry-mirrors\": [\"https://mirror.example.com\"] }\n```\n\n## Без реестра: save и load\nКогда сети нет, образ переносят файлом:\n```bash\ndocker save shop-api:1.0 | gzip > shop-api.tar.gz     # сохранить\ndocker load < shop-api.tar.gz                         # загрузить на другом компьютере\n```\nМожно сразу по SSH: `docker save shop-api:1.0 | ssh anna@server docker load`.\n\nНе путайте с `docker export`: она сохраняет файлы **контейнера** одним слоем, без истории и настроек запуска.\n\n## Уборка в реестре\nКаждая сборка добавляет образ, и место растёт. Настройте правило хранения: например, оставлять последние 20 сборок и все версии вида `1.2.3`. В GHCR, GitLab и облаках это настраивается в интерфейсе.\n\n## Итоги\n- Полное имя: реестр / владелец / репозиторий : тег.\n- `login` → `tag` → `push`, на сервере — `pull`.\n- Пароль передавайте через `--password-stdin`, лучше токеном.\n- На сервере используйте точную версию или дайджест, а не `latest`.",
  "tasks": [
   {
    "q": "Опубликуйте образ на Docker Hub.\n\nЧто нужно написать:\nДве команды: дать локальному образу shop:1.0 имя anna/shop:1.0 и отправить его в реестр.",
    "lang": "bash",
    "starter": "",
    "solution": "docker tag shop:1.0 anna/shop:1.0\ndocker push anna/shop:1.0",
    "method": "Имя без адреса реестра означает Docker Hub. Первая часть имени должна совпадать с вашим логином, иначе реестр откажет в доступе.",
    "tests": [
     {
      "check": "cmd(\"docker tag\", c => c.pos.join(\" \") === \"shop:1.0 anna/shop:1.0\")",
      "label": "Образ получает новое имя"
     },
     {
      "check": "cmd(\"docker push\", c => /^(docker\\.io\\/)?anna\\/shop:1\\.0$/.test(c.pos[0]))",
      "label": "Отправляется образ anna/shop:1.0"
     },
     {
      "check": "order(at(\"docker tag\"), at(\"docker push\"))",
      "label": "Имя даётся раньше отправки"
     }
    ]
   },
   {
    "q": "Войдите в реестр GitHub безопасно.\n\nЧто нужно написать:\nКоманду входа в ghcr.io для пользователя anna. Токен лежит в переменной GITHUB_TOKEN и должен прийти через ввод, а не остаться в истории терминала.",
    "lang": "bash",
    "starter": "",
    "solution": "echo \"$GITHUB_TOKEN\" | docker login ghcr.io -u anna --password-stdin",
    "method": "В истории терминала останется имя переменной, а не сам токен. Флаг --password-stdin читает пароль из ввода.",
    "tests": [
     {
      "check": "cmd(\"docker login\", c => c.pos[0] === \"ghcr.io\" && c.is(\"username\", \"anna\"))",
      "label": "Вход выполняется в ghcr.io от имени anna"
     },
     {
      "check": "cmd(\"docker login\", c => c.on(\"password-stdin\")) && has(/GITHUB_TOKEN[^|\\n]*\\||<+\\s*[\"']?\\$\\{?GITHUB_TOKEN/)",
      "label": "Токен передаётся через ввод"
     },
     {
      "check": "cmd(\"docker login\", c => !c.on(\"password\"))",
      "label": "Пароль не указан в команде"
     }
    ]
   },
   {
    "q": "Допишите имя образа целиком так, как это сделает Docker: nginx\n\nЧто нужно написать:\nПолное имя с реестром, разделом официальных образов, репозиторием и тегом.",
    "lang": "text",
    "starter": "",
    "solution": "docker.io/library/nginx:latest",
    "method": "Без реестра подставляется docker.io, без владельца — library, без тега — latest.",
    "tests": [
     {
      "check": "/^docker\\.io\\//.test(code.trim())",
      "label": "Указан реестр Docker Hub"
     },
     {
      "check": "/\\/library\\/nginx/.test(code)",
      "label": "Указан раздел официальных образов"
     },
     {
      "check": "code.trim() === \"docker.io/library/nginx:latest\"",
      "label": "Имя полностью верно"
     }
    ]
   },
   {
    "q": "Выпустите версию 2.3.1 со всеми полезными тегами.\n\nЧто нужно написать:\nОдну команду сборки из текущей папки, которая даёт образу anna/shop теги 2.3.1, 2.3, 2 и latest.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build -t anna/shop:2.3.1 -t anna/shop:2.3 -t anna/shop:2 -t anna/shop:latest .",
    "method": "Флаг -t можно повторять. Все четыре имени укажут на один образ, лишнего места они не займут.",
    "tests": [
     {
      "check": "cmds.length === 1 && cmd(\"docker build\", c => /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Собирается из текущей папки одной командой"
     },
     {
      "check": "cmd(\"docker build\", c => c.vals(\"tag\").includes(\"anna/shop:2.3.1\"))",
      "label": "Есть точная версия 2.3.1"
     },
     {
      "check": "cmd(\"docker build\", c => [\"2.3\", \"2\", \"latest\"].every(t => c.vals(\"tag\").includes(\"anna/shop:\" + t) || t === \"latest\" && c.vals(\"tag\").includes(\"anna/shop\")))",
      "label": "Есть теги 2.3, 2 и latest"
     }
    ]
   },
   {
    "q": "Поднимите свой реестр и отправьте в него образ.\n\nЧто нужно написать:\nТри команды: запустить реестр (фон, имя registry, порт 5000 на 5000, том registry в /var/lib/registry, образ registry:2); дать образу shop:1.0 имя для этого реестра на localhost; отправить его.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --name registry -p 5000:5000 -v registry:/var/lib/registry registry:2\ndocker tag shop:1.0 localhost:5000/shop:1.0\ndocker push localhost:5000/shop:1.0",
    "method": "Адрес реестра становится началом имени образа. Для localhost разрешён обычный HTTP, для других адресов нужен HTTPS.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"registry\") && (c.port(5000, 5000) || c.vals(\"publish\").includes(\"127.0.0.1:5000:5000\")) && c.mount(\"registry\", \"/var/lib/registry\") && c.pos[0] === \"registry:2\")",
      "label": "Реестр запущен с портом и томом"
     },
     {
      "check": "cmd(\"docker tag\", c => c.pos.join(\" \") === \"shop:1.0 localhost:5000/shop:1.0\")",
      "label": "Образ получил имя с адресом реестра"
     },
     {
      "check": "cmd(\"docker push\", c => c.pos[0] === \"localhost:5000/shop:1.0\")",
      "label": "Образ отправлен в свой реестр"
     }
    ]
   },
   {
    "q": "Перенесите образ на компьютер без интернета.\n\nЧто нужно написать:\nДве команды: сохранить образ shop:1.0 в файл shop.tar; загрузить образ из этого файла на другом компьютере.",
    "lang": "bash",
    "starter": "",
    "solution": "docker save -o shop.tar shop:1.0\ndocker load -i shop.tar",
    "method": "save сохраняет образ со слоями и настройками, load возвращает его с тем же именем. docker export для этого не подходит.",
    "tests": [
     {
      "check": "cmd(\"docker save\", c => c.pos.includes(\"shop:1.0\"))",
      "label": "Образ сохраняется командой save"
     },
     {
      "check": "cmd(\"docker save\", c => c.is(\"output\", \"shop.tar\")) || has(/docker (image )?save[^\\n]*>\\s*shop\\.tar/)",
      "label": "Файл называется shop.tar"
     },
     {
      "check": "cmd(\"docker load\", c => c.is(\"input\", \"shop.tar\")) || has(/docker (image )?load\\s*<\\s*shop\\.tar/)",
      "label": "Образ загружается из файла"
     }
    ]
   },
   {
    "q": "В программе исправили ошибку, ничего нового не добавили и ничего не сломали. Текущая версия 3.7.9.\n\nЧто нужно написать:\nНомер следующей версии по правилам семантических версий.",
    "lang": "text",
    "starter": "",
    "solution": "3.7.10",
    "method": "Исправление увеличивает последнее число. Это именно числа, поэтому после 9 идёт 10, а не 3.8.0.",
    "tests": [
     {
      "check": "/^\\d+\\.\\d+\\.\\d+$/.test(code.trim())",
      "label": "Записаны три числа через точку"
     },
     {
      "check": "/^3\\.7\\./.test(code.trim())",
      "label": "Первые два числа не изменились"
     },
     {
      "check": "ans(\"3.7.10\")",
      "label": "Номер верный"
     }
    ]
   },
   {
    "q": "Пометьте образ номером коммита.\n\nЧто нужно написать:\nКоманду сборки из текущей папки, где тег образа ghcr.io/anna/shop — короткий номер последнего коммита, полученный командой git rev-parse --short HEAD.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build -t ghcr.io/anna/shop:$(git rev-parse --short HEAD) .",
    "method": "Запись $(...) подставляет вывод команды. По такому тегу всегда можно найти код, из которого собран образ.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => String(c.v(\"tag\")).startsWith(\"ghcr.io/anna/shop:\"))",
      "label": "Собирается образ ghcr.io/anna/shop"
     },
     {
      "check": "cmd(\"docker build\", c => /:\\$\\(git rev-parse --short(=\\d+)? HEAD\\)$/.test(c.v(\"tag\")))",
      "label": "Тег получен из Git"
     },
     {
      "check": "cmd(\"docker build\", c => /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Указан контекст"
     }
    ]
   },
   {
    "q": "Опубликуйте свой первый образ.\n\nЧто сделать:\n1. Зарегистрируйтесь на hub.docker.com и создайте токен доступа.\n2. Войдите командой docker login.\n3. Соберите образ сайта с именем ВАШ_ЛОГИН/mysite:1.0 и отправьте его.\n4. Удалите локальную копию: docker rmi.\n5. Запустите образ снова, Docker скачает его из реестра.\n\nРезультат:\nСтраница репозитория видна на Docker Hub, а контейнер запускается из скачанного образа.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker login\ndocker build -t логин/mysite:1.0 .\ndocker push логин/mysite:1.0\ndocker rmi логин/mysite:1.0\ndocker run -d -p 8080:80 логин/mysite:1.0",
    "method": "Ошибка denied: requested access to the resource is denied означает, что вы не вошли или первая часть имени не совпадает с логином."
   },
   {
    "q": "Проверьте, что тег можно перевесить, а дайджест нет.\n\nЧто сделать:\n1. Запустите свой реестр на порту 5000.\n2. Соберите сайт с текстом «один», назовите localhost:5000/t:1 и отправьте. Запишите digest из вывода.\n3. Измените текст на «два», соберите с тем же именем и отправьте.\n4. Скачайте и запустите образ по тегу, затем по записанному дайджесту.\n\nРезультат:\nПо тегу открывается «два», по дайджесту — «один».",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker build -t localhost:5000/t:1 .\ndocker push localhost:5000/t:1\n# изменили текст\ndocker build -t localhost:5000/t:1 .\ndocker push localhost:5000/t:1\ndocker run -d -p 8081:80 localhost:5000/t:1\ndocker run -d -p 8082:80 localhost:5000/t@sha256:ЗАПИСАННЫЙ_ДАЙДЖЕСТ",
    "method": "Старый образ остался в реестре без имени, но по отпечатку его можно найти. Поэтому дайджест надёжнее тега."
   }
  ],
  "quiz": [
   {
    "q": "Что такое реестр образов?",
    "o": [
     "Список контейнеров",
     "Файл настроек Docker",
     "Хранилище образов, откуда их скачивают и куда отправляют",
     "Журнал ошибок"
    ],
    "a": 2,
    "e": "Docker Hub — самый известный пример."
   },
   {
    "q": "Куда отправит образ команда docker push anna/shop:1.0?",
    "o": [
     "На Docker Hub",
     "На GitHub",
     "На ваш рабочий стол",
     "В локальный реестр"
    ],
    "a": 0,
    "e": "Если адрес реестра не указан, подставляется docker.io."
   },
   {
    "q": "Что делает docker tag?",
    "o": [
     "Копирует слои",
     "Добавляет образу ещё одно имя",
     "Отправляет образ",
     "Удаляет старое имя"
    ],
    "a": 1,
    "e": "Места второе имя не занимает."
   },
   {
    "q": "Чем плохо писать docker login -p пароль?",
    "o": [
     "Команда не работает",
     "Пароль станет коротким",
     "Пароль останется в истории терминала",
     "Docker потребует новый пароль"
    ],
    "a": 2,
    "e": "Используйте --password-stdin."
   },
   {
    "q": "Что означает тег latest?",
    "o": [
     "Всегда самую новую версию",
     "Проверенную версию",
     "Просто тег по умолчанию, не обязательно самый новый",
     "Версию для разработки"
    ],
    "a": 2,
    "e": "Он не обновляется сам и может указывать на что угодно."
   },
   {
    "q": "В версии 2.5.1 изменили работу так, что старые программы сломаются. Какая будет следующая?",
    "o": [
     "2.5.2",
     "2.6.0",
     "3.0.0",
     "2.5.1-new"
    ],
    "a": 2,
    "e": "Несовместимые изменения увеличивают первое число."
   },
   {
    "q": "Чем дайджест отличается от тега?",
    "o": [
     "Он короче",
     "Его нельзя перевесить на другой образ",
     "Он бывает только у официальных образов",
     "Он меняется каждый день"
    ],
    "a": 1,
    "e": "Дайджест вычисляется из содержимого."
   },
   {
    "q": "Почему свой реестр не работает по адресу http://10.0.0.5:5000?",
    "o": [
     "Порт 5000 запрещён",
     "Docker требует HTTPS для всех адресов, кроме localhost",
     "Нужен Docker Hub",
     "Адрес слишком длинный"
    ],
    "a": 1,
    "e": "Увидите сообщение server gave HTTP response to HTTPS client."
   },
   {
    "q": "Чем docker save отличается от docker export?",
    "o": [
     "Ничем",
     "export отправляет в реестр",
     "save работает только в Windows",
     "save сохраняет образ со слоями, export — файлы контейнера"
    ],
    "a": 3,
    "e": "Для переноса образа нужен save, а потом load."
   },
   {
    "q": "Почему второй docker push почти мгновенный?",
    "o": [
     "Docker сжимает сильнее",
     "Отправляются только новые слои",
     "Реестр ничего не проверяет",
     "Отправляется только имя"
    ],
    "a": 1,
    "e": "Слои, которые уже есть в реестре, пропускаются."
   }
  ]
 },
 {
  "id": "dk-7-2",
  "body": "## BuildKit и buildx\n**BuildKit** — современный сборщик образов. Он работает внутри `docker build` и уже делал для вас много полезного: пропускал лишние этапы, собирал независимые этапы параллельно, показывал `CACHED`.\n\n**buildx** — дополнение, которое открывает остальные возможности: сборку для разных процессоров, внешний кеш, файл с описанием сборок. `docker build` — это короткая запись `docker buildx build`.\n\nЧтобы были доступны новые возможности Dockerfile, первой строкой файла пишут:\n```dockerfile\n# syntax=docker/dockerfile:1\n```\n\n## Кеш-монтирование: быстрые установки\nОбычный кеш работает по принципу «всё или ничего»: добавили одну библиотеку в `requirements.txt` — `pip` скачивает заново все. **Кеш-монтирование** подключает к команде папку, которая сохраняется между сборками, но **не попадает в образ**:\n```dockerfile\n# syntax=docker/dockerfile:1\nFROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN --mount=type=cache,target=/root/.cache/pip \\\n    pip install -r requirements.txt\nCOPY . .\nCMD [\"python\", \"app.py\"]\n```\nТеперь `pip` скачает только новую библиотеку, остальные возьмёт из папки `/root/.cache/pip`. Флаг `--no-cache-dir` здесь убирают: кеш нам нужен, а на размер образа он не влияет.\n\nПапки кеша у разных инструментов:\n```text\npip        /root/.cache/pip\nnpm        /root/.npm\nGo         /go/pkg/mod  и  /root/.cache/go-build\napt        /var/cache/apt  и  /var/lib/apt\nMaven      /root/.m2\n```\n\n## Секреты при сборке\nБывает, что библиотеки лежат в закрытом хранилище и для установки нужен токен. Передать его через `ARG` или `ENV` нельзя: он останется в истории образа. Правильный способ — **секрет сборки**:\n```dockerfile\n# syntax=docker/dockerfile:1\nFROM node:22-alpine\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci\nCOPY . .\nCMD [\"node\", \"server.js\"]\n```\n```bash\ndocker build --secret id=npmrc,src=$HOME/.npmrc -t shop .\n```\nФайл виден только во время этой команды `RUN`. Ни в слоях, ни в истории его не будет.\n\nБез `target` секрет появляется в `/run/secrets/ИМЯ`. Его можно передать и как переменную:\n```dockerfile\nRUN --mount=type=secret,id=token,env=TOKEN ./download.sh\n```\n```bash\ndocker build --secret id=token,env=MY_TOKEN .\n```\n\nДля закрытых репозиториев Git есть похожий способ с ключом SSH: `RUN --mount=type=ssh git clone git@github.com:anna/private.git` и сборка с флагом `--ssh default`.\n\n## Временно подключить файлы\n```dockerfile\nRUN --mount=type=bind,source=requirements.txt,target=/tmp/requirements.txt \\\n    pip install --no-cache-dir -r /tmp/requirements.txt\n```\nФайл доступен команде, но отдельного слоя `COPY` не создаётся.\n\n## Образы для разных процессоров\nПроцессоры бывают разных **архитектур**: `amd64` (Intel, AMD) и `arm64` (Apple M1 и новее, Raspberry Pi, серверы AWS Graviton). Программа для одной не работает на другой. Вы собрали образ на Mac с M-процессором, отправили на обычный сервер и видите:\n```text\nexec /usr/local/bin/python: exec format error\n```\nСобрать для конкретной архитектуры:\n```bash\ndocker build --platform linux/amd64 -t anna/shop:1.0 .\n```\nСобрать сразу для двух и отправить под одним именем:\n```bash\ndocker buildx build --platform linux/amd64,linux/arm64 -t anna/shop:1.0 --push .\n```\nПолучится **мультиплатформенный образ**: Docker на каждом компьютере сам скачает подходящий вариант. Так устроены все официальные образы. Проверить:\n```bash\ndocker buildx imagetools inspect anna/shop:1.0\n```\n\n### Если сборщик не умеет\nСтарый способ хранения образов не поддерживает несколько платформ сразу. Помогает отдельный сборщик:\n```bash\ndocker buildx create --name multi --driver docker-container --use --bootstrap\ndocker buildx ls\n```\nТакой сборщик работает в отдельном контейнере. Результат нужно либо отправить (`--push`), либо загрузить к себе (`--load`).\n\n### Эмуляция и кросс-компиляция\nЧужую архитектуру BuildKit **эмулирует** программой QEMU. Она есть в Docker Desktop, на Linux её ставят отдельно. Работает, но в разы медленнее.\n\nЯзыки вроде Go умеют собирать программу для другого процессора сами. Тогда этап сборки идёт на родной скорости:\n```dockerfile\nFROM --platform=$BUILDPLATFORM golang:1.23-alpine AS build\nARG TARGETOS TARGETARCH\nWORKDIR /src\nCOPY . .\nRUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -o /server .\n\nFROM alpine:3.20\nCOPY --from=build /server /server\nCMD [\"/server\"]\n```\n- `BUILDPLATFORM` — процессор, на котором идёт сборка;\n- `TARGETOS`, `TARGETARCH` — для чего собираем. BuildKit заполняет их сам, но объявить через `ARG` нужно.\n\n## Кеш в реестре\nНа сервере автоматической сборки каждый раз чистый компьютер, кеша нет. Его хранят в реестре:\n```bash\ndocker buildx build \\\n  --cache-from type=registry,ref=ghcr.io/anna/shop:cache \\\n  --cache-to type=registry,ref=ghcr.io/anna/shop:cache,mode=max \\\n  -t ghcr.io/anna/shop:1.0 --push .\n```\n`mode=max` сохраняет слои **всех** этапов, а не только последнего. Для многоэтапных сборок это важно.\n\n## bake: сборки в одном файле\nКогда образов несколько и у каждого десяток флагов, их описывают в файле `docker-bake.hcl`:\n```text\nvariable \"TAG\" { default = \"dev\" }\n\ngroup \"default\" {\n  targets = [\"api\", \"web\"]\n}\n\ntarget \"api\" {\n  context = \"./api\"\n  tags    = [\"ghcr.io/anna/api:${TAG}\"]\n}\n\ntarget \"web\" {\n  context   = \"./web\"\n  tags      = [\"ghcr.io/anna/web:${TAG}\"]\n  platforms = [\"linux/amd64\", \"linux/arm64\"]\n}\n```\n```bash\ndocker buildx bake               # собрать группу default, всё параллельно\ndocker buildx bake api           # только api\nTAG=1.4 docker buildx bake --push\ndocker buildx bake --print       # показать план, ничего не собирая\n```\n`bake` понимает и `compose.yaml`: возьмёт сервисы с разделом `build`.\n\n## Проверка Dockerfile\n```bash\ndocker build --check .\n```\nКоманда ничего не собирает, а ищет ошибки и плохие привычки: форму shell в `CMD`, секреты в `ARG`, неизвестные переменные. Более строгая сторонняя программа — **hadolint**:\n```bash\ndocker run --rm -i hadolint/hadolint < Dockerfile\n```\n\n## Подсказки по скорости\n- Порядок инструкций по-прежнему главное: зависимости выше кода.\n- `.dockerignore` уменьшает контекст.\n- `--mount=type=cache` ускоряет установку библиотек.\n- `--progress=plain` показывает, какой шаг занимает время.\n- Для медленной эмуляции — кросс-компиляция или сборка на двух разных компьютерах.\n\n## Итоги\n- `RUN --mount=type=cache` сохраняет скачанное между сборками и не увеличивает образ.\n- `RUN --mount=type=secret` передаёт токены безопасно.\n- `--platform` собирает для другого процессора, `exec format error` — признак неверной архитектуры.\n- `docker build --check` находит ошибки до сборки.",
  "tasks": [
   {
    "q": "Ускорьте установку библиотек Python.\n\nЧто нужно написать:\nDockerfile, в котором pip install использует кеш-монтирование папки /root/.cache/pip. Флаг --no-cache-dir уберите.",
    "lang": "dockerfile",
    "starter": "# syntax=docker/dockerfile:1\nFROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nCMD [\"python\", \"app.py\"]",
    "solution": "# syntax=docker/dockerfile:1\nFROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN --mount=type=cache,target=/root/.cache/pip pip install -r requirements.txt\nCOPY . .\nCMD [\"python\", \"app.py\"]",
    "method": "Папка кеша живёт у сборщика и подключается только на время команды. В образ она не попадает, поэтому размер не растёт.",
    "tests": [
     {
      "check": "D.all(\"RUN\").some(s => /type=cache/.test(s.flag(\"mount\") || \"\"))",
      "label": "Используется кеш-монтирование"
     },
     {
      "check": "D.all(\"RUN\").some(s => /(target|dst|destination)=\\/root\\/\\.cache\\/pip/.test(s.flag(\"mount\") || \"\") && /pip3? install/.test(s.arg))",
      "label": "Подключена папка кеша pip"
     },
     {
      "check": "!D.has(\"RUN\", /--no-cache-dir/)",
      "label": "Кеш pip не отключён"
     }
    ]
   },
   {
    "q": "Токен для закрытых библиотек передан через ARG и остался в истории образа. Исправьте.\n\nЧто нужно написать:\nDockerfile, где npm ci получает файл настроек как секрет сборки с id npmrc, подключённый в /root/.npmrc. ARG с токеном уберите.",
    "lang": "dockerfile",
    "starter": "# syntax=docker/dockerfile:1\nFROM node:22-alpine\nARG NPM_TOKEN\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN echo \"//registry.npmjs.org/:_authToken=$NPM_TOKEN\" > /root/.npmrc && npm ci\nCOPY . .\nCMD [\"node\", \"server.js\"]",
    "solution": "# syntax=docker/dockerfile:1\nFROM node:22-alpine\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci\nCOPY . .\nCMD [\"node\", \"server.js\"]",
    "method": "Секрет существует только во время одной команды RUN. При сборке его передают флагом --secret id=npmrc,src=$HOME/.npmrc.",
    "tests": [
     {
      "check": "!D.has(\"ARG\", /TOKEN/) && !D.has(\"ENV\", /TOKEN/) && !D.has(\"RUN\", /NPM_TOKEN/)",
      "label": "Токена в ARG и ENV больше нет"
     },
     {
      "check": "D.all(\"RUN\").some(s => /type=secret/.test(s.flag(\"mount\") || \"\") && /id=npmrc/.test(s.flag(\"mount\")))",
      "label": "Подключён секрет npmrc"
     },
     {
      "check": "D.all(\"RUN\").some(s => /(target|dst|destination)=\\/root\\/\\.npmrc/.test(s.flag(\"mount\") || \"\") && /npm ci/.test(s.arg))",
      "label": "npm ci видит секрет в /root/.npmrc"
     }
    ]
   },
   {
    "q": "Передайте секрет при сборке.\n\nЧто нужно написать:\nКоманду сборки образа shop:1.0 из текущей папки с секретом id=npmrc из файла .npmrc в текущей папке.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --secret id=npmrc,src=.npmrc -t shop:1.0 .",
    "method": "Идентификатор id должен совпадать с тем, что указан в RUN --mount=type=secret. Файл .npmrc не забудьте добавить в .dockerignore и .gitignore.",
    "tests": [
     {
      "check": "cmds.some(c => /^docker (buildx )?build$/.test(c.name) && c.is(\"tag\", \"shop:1.0\") && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Собирается shop:1.0 из текущей папки"
     },
     {
      "check": "cmds.some(c => /(^|,)id=npmrc(,|$)/.test(c.v(\"secret\") || \"\"))",
      "label": "Передан секрет с id npmrc"
     },
     {
      "check": "cmds.some(c => /(^|,)(src|source)=(\\.\\/)?\\.npmrc(,|$)/.test(c.v(\"secret\") || \"\"))",
      "label": "Секрет берётся из файла .npmrc"
     }
    ]
   },
   {
    "q": "Соберите образ для обычных серверов и для ARM.\n\nЧто нужно написать:\nКоманду buildx, которая собирает anna/shop:1.0 из текущей папки для linux/amd64 и linux/arm64 и сразу отправляет в реестр.",
    "lang": "bash",
    "starter": "",
    "solution": "docker buildx build --platform linux/amd64,linux/arm64 -t anna/shop:1.0 --push .",
    "method": "Оба варианта получают одно имя, и каждый компьютер скачивает свой. Платформы пишут через запятую без пробела.",
    "tests": [
     {
      "check": "cmds.some(c => /^docker (buildx )?build$/.test(c.name) && c.is(\"tag\", \"anna/shop:1.0\") && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Собирается anna/shop:1.0"
     },
     {
      "check": "cmds.some(c => c.vals(\"platform\").join(\",\").split(\",\").sort().join() === \"linux/amd64,linux/arm64\")",
      "label": "Указаны обе платформы"
     },
     {
      "check": "cmds.some(c => c.on(\"push\") || /type=registry|push=true/.test(c.v(\"output\") || \"\"))",
      "label": "Результат отправляется в реестр"
     }
    ]
   },
   {
    "q": "Образ собран на Mac с процессором M3, а на сервере Intel контейнер пишет «exec format error».\n\nЧто нужно написать:\nКоманду сборки shop:1.0 из текущей папки для процессоров Intel и AMD.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --platform linux/amd64 -t shop:1.0 .",
    "method": "Ошибка означает, что программа собрана для другого процессора. Intel и AMD — это linux/amd64, Apple M и Raspberry Pi — linux/arm64.",
    "tests": [
     {
      "check": "cmds.some(c => /^docker (buildx )?build$/.test(c.name))",
      "label": "Используется сборка docker build"
     },
     {
      "check": "cmds.some(c => c.is(\"platform\", \"linux/amd64\"))",
      "label": "Выбрана платформа linux/amd64"
     },
     {
      "check": "cmds.some(c => c.is(\"tag\", \"shop:1.0\") && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Имя и контекст указаны"
     }
    ]
   },
   {
    "q": "Сохраняйте кеш сборки в реестре, чтобы он был доступен на любом компьютере.\n\nЧто нужно написать:\nКоманду buildx для образа ghcr.io/anna/shop:1.0 с отправкой: кеш читается и записывается в ghcr.io/anna/shop:cache, сохраняются слои всех этапов.",
    "lang": "bash",
    "starter": "",
    "solution": "docker buildx build --cache-from type=registry,ref=ghcr.io/anna/shop:cache --cache-to type=registry,ref=ghcr.io/anna/shop:cache,mode=max -t ghcr.io/anna/shop:1.0 --push .",
    "method": "mode=max сохраняет и промежуточные этапы. Без него в кеш попадут только слои готового образа.",
    "tests": [
     {
      "check": "cmds.some(c => /ref=ghcr\\.io\\/anna\\/shop:cache/.test(c.v(\"cache-from\") || \"\") || c.v(\"cache-from\") === \"ghcr.io/anna/shop:cache\")",
      "label": "Кеш читается из реестра"
     },
     {
      "check": "cmds.some(c => /type=registry/.test(c.v(\"cache-to\") || \"\") && /ref=ghcr\\.io\\/anna\\/shop:cache/.test(c.v(\"cache-to\")) && /mode=max/.test(c.v(\"cache-to\")))",
      "label": "Кеш записывается со слоями всех этапов"
     },
     {
      "check": "cmds.some(c => c.is(\"tag\", \"ghcr.io/anna/shop:1.0\") && c.on(\"push\") && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Образ собирается и отправляется"
     }
    ]
   },
   {
    "q": "Напишите быструю сборку Go-программы для любого процессора.\n\nЧто нужно написать:\nDockerfile из двух этапов. Этап build работает на процессоре сборщика (переменная BUILDPLATFORM), образ golang:1.23-alpine, объявляет TARGETOS и TARGETARCH и собирает /server с GOOS и GOARCH из них. Второй этап: alpine:3.20 с файлом /server и его запуском.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM --platform=$BUILDPLATFORM golang:1.23-alpine AS build\nARG TARGETOS TARGETARCH\nWORKDIR /src\nCOPY . .\nRUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -o /server .\n\nFROM alpine:3.20\nCOPY --from=build /server /server\nCMD [\"/server\"]",
    "method": "Компилятор работает без эмуляции, на полной скорости, и сам создаёт файл для нужного процессора.",
    "tests": [
     {
      "check": "/^\\$\\{?BUILDPLATFORM\\}?$/.test(D.from[0].platform || \"\") && D.from[0].as === \"build\"",
      "label": "Этап сборки идёт на процессоре сборщика"
     },
     {
      "check": "\"TARGETOS\" in D.stage(0).args && \"TARGETARCH\" in D.stage(0).args && D.stage(0).has(\"RUN\", /GOOS=\\$\\{?TARGETOS\\}? .*go build/) && D.stage(0).has(\"RUN\", /GOARCH=\\$\\{?TARGETARCH\\}? .*go build/)",
      "label": "Объявлены и использованы TARGETOS и TARGETARCH"
     },
     {
      "check": "D.from.length === 2 && !D.from[1].platform && D.last.copy(\"/server\", undefined, \"build\") > 0 && /\\/server$/.test(D.last.words(\"CMD\") || D.last.words(\"ENTRYPOINT\"))",
      "label": "Второй этап без платформы сборщика запускает /server"
     }
    ]
   },
   {
    "q": "Проверьте Dockerfile до сборки и посмотрите план bake.\n\nЧто нужно написать:\nДве команды: проверить Dockerfile текущей папки без сборки; показать план docker buildx bake, ничего не собирая.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --check .\ndocker buildx bake --print",
    "method": "Обе команды безопасны и быстры, их удобно запускать перед отправкой изменений.",
    "tests": [
     {
      "check": "cmds.some(c => /^docker (buildx )?build$/.test(c.name) && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Проверяется Dockerfile"
     },
     {
      "check": "cmds.some(c => /^docker (buildx )?build$/.test(c.name) && (c.on(\"check\") || c.is(\"call\", \"check\")))",
      "label": "Сборка не выполняется"
     },
     {
      "check": "cmd(\"docker buildx bake\", c => c.on(\"print\"))",
      "label": "Показан план bake"
     }
    ]
   },
   {
    "q": "Измерьте пользу кеш-монтирования.\n\nЧто сделать:\n1. Возьмите проект с requirements.txt, где есть flask и requests.\n2. Соберите образ с обычным pip install --no-cache-dir.\n3. Добавьте в список rich и засеките время повторной сборки с --progress=plain.\n4. Перепишите RUN с --mount=type=cache, соберите, добавьте ещё одну библиотеку и снова засеките.\n\nРезультат:\nВо втором случае в выводе видно «Using cached» для старых библиотек, скачивается только новая.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "time docker build --progress=plain -t c:1 .\n# RUN --mount=type=cache,target=/root/.cache/pip pip install -r requirements.txt\ntime docker build --progress=plain -t c:2 .",
    "method": "На маленьком проекте разница — секунды, на большом с тяжёлыми библиотеками — минуты при каждой сборке."
   },
   {
    "q": "Убедитесь, что секрет не попадает в образ.\n\nЧто сделать:\n1. Создайте файл token.txt с любым текстом и добавьте его в .dockerignore.\n2. Напишите Dockerfile: FROM alpine:3.20, RUN --mount=type=secret,id=token wc -c /run/secrets/token, CMD [\"ls\", \"/run\"].\n3. Соберите: docker build --secret id=token,src=token.txt --progress=plain -t sec:1 .\n4. Выполните docker history --no-trunc sec:1 и docker run --rm sec:1 cat /run/secrets/token.\n\nРезультат:\nПри сборке размер секрета напечатан, но ни в истории, ни в готовом контейнере его нет.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker build --secret id=token,src=token.txt --progress=plain -t sec:1 .\ndocker history --no-trunc sec:1\ndocker run --rm sec:1 cat /run/secrets/token",
    "method": "Команда wc -c считает символы, не печатая сам секрет. Последняя команда сообщит, что файла нет или он пуст."
   }
  ],
  "quiz": [
   {
    "q": "Что даёт RUN --mount=type=cache?",
    "o": [
     "Образ становится зашифрованным",
     "Папка с кешем сохраняется между сборками и не попадает в образ",
     "Слой не создаётся",
     "Сборка идёт без интернета всегда"
    ],
    "a": 1,
    "e": "Менеджер пакетов скачивает только то, чего ещё нет в кеше."
   },
   {
    "q": "Почему нельзя передавать токен через ARG?",
    "o": [
     "ARG не принимает строки",
     "Он останется в истории образа",
     "Токен слишком длинный",
     "ARG работает только в Windows"
    ],
    "a": 1,
    "e": "Для этого есть RUN --mount=type=secret."
   },
   {
    "q": "Что означает «exec format error» при запуске?",
    "o": [
     "Файл не найден",
     "Образ собран для другого процессора",
     "Нет прав",
     "Закончилась память"
    ],
    "a": 1,
    "e": "Соберите образ с нужным --platform."
   },
   {
    "q": "Какая платформа у Mac с процессором M2?",
    "o": [
     "linux/arm64",
     "linux/amd64",
     "darwin/m2",
     "windows/amd64"
    ],
    "a": 0,
    "e": "Контейнеры на Mac работают в Linux, поэтому linux, а процессор — arm64."
   },
   {
    "q": "Как получить один тег для двух архитектур?",
    "o": [
     "Дважды выполнить docker tag",
     "Переименовать файл",
     "Это невозможно",
     "docker buildx build --platform linux/amd64,linux/arm64 --push"
    ],
    "a": 3,
    "e": "Каждый компьютер скачает подходящий вариант."
   },
   {
    "q": "Зачем нужен mode=max в --cache-to?",
    "o": [
     "Чтобы сохранить слои всех этапов",
     "Чтобы сжать образ сильнее",
     "Чтобы увеличить скорость сети",
     "Чтобы удалить старый кеш"
    ],
    "a": 0,
    "e": "По умолчанию сохраняются только слои готового образа."
   },
   {
    "q": "Что делает docker buildx bake?",
    "o": [
     "Удаляет кеш",
     "Запускает контейнеры",
     "Собирает несколько образов по описанию в файле",
     "Проверяет уязвимости"
    ],
    "a": 2,
    "e": "Независимые цели собираются параллельно."
   },
   {
    "q": "Что такое BUILDPLATFORM?",
    "o": [
     "Платформа готового образа",
     "Платформа компьютера, на котором идёт сборка",
     "Название реестра",
     "Версия Docker"
    ],
    "a": 1,
    "e": "Платформу результата хранят TARGETOS и TARGETARCH."
   },
   {
    "q": "Что делает docker build --check?",
    "o": [
     "Проверяет уязвимости",
     "Запускает тесты",
     "Ищет ошибки в Dockerfile, не собирая образ",
     "Проверяет скорость интернета"
    ],
    "a": 2,
    "e": "Удобно запускать перед каждой отправкой кода."
   },
   {
    "q": "Почему эмуляция чужого процессора — не лучший выбор для больших сборок?",
    "o": [
     "Она работает в разы медленнее",
     "Она платная",
     "Она портит образ",
     "Она требует Windows"
    ],
    "a": 0,
    "e": "Быстрее кросс-компиляция или сборка на подходящем компьютере."
   }
  ]
 }
]);
