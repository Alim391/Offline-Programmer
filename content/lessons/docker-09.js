addLessons("docker", [
 {
  "id": "dk-9-1",
  "body": "## От чего защищаемся\nКонтейнер — не непробиваемая стена. Все контейнеры используют **одно ядро** компьютера. Если программу внутри взломают, злоумышленник попробует выйти наружу, добраться до соседей или запустить свои вычисления за ваш счёт.\n\nЗащита строится слоями: ни один не идеален, но вместе они превращают взлом в мелкую неприятность. Общий принцип — **наименьшие права**: программа получает только то, без чего не может работать.\n\n## Слой 1. Не root\nПо умолчанию программа в контейнере работает от `root`, и это тот же номер 0, что у администратора компьютера. Если найдётся дыра в ядре или вы подключили лишнюю папку, последствия будут тяжёлыми.\n```dockerfile\nRUN useradd --create-home appuser\nUSER appuser\n```\nЕсли образ чужой, задайте пользователя при запуске: `docker run -u 1000:1000 ...`, в Compose — `user: \"1000:1000\"`.\n\nПроверить: `docker exec web id`.\n\nРаньше обычный пользователь не мог занять порт ниже 1024. Сейчас в контейнерах Docker это разрешено, но многие образы по привычке используют 8080.\n\n## Слой 2. Capabilities\nВ Linux права администратора разделены на десятки частей — **capabilities**: менять владельца файлов, управлять сетью, менять время. Контейнер получает около четырнадцати из них. Обычной программе не нужна ни одна, поэтому забираем все и возвращаем только нужное:\n```bash\ndocker run --cap-drop ALL myapp:1.0\ndocker run --cap-drop ALL --cap-add NET_BIND_SERVICE nginx-custom:1.0\n```\n`NET_BIND_SERVICE` разрешает занимать порты ниже 1024.\n\nВторой флаг запрещает программам внутри получать новые права, например через `sudo`:\n```bash\ndocker run --security-opt no-new-privileges=true myapp:1.0\n```\n\n### --privileged: почти никогда\nФлаг `--privileged` снимает все ограничения и открывает доступ к устройствам компьютера. Из такого контейнера выбраться наружу — дело минут. Если инструкция советует добавить `--privileged` «чтобы заработало», ищите, какая именно capability или устройство нужны: `--cap-add` и `--device` дают точечный доступ.\n\n## Слой 3. Файлы только для чтения\n```bash\ndocker run --read-only --tmpfs /tmp myapp:1.0\n```\nФайловая система контейнера становится неизменяемой. Взломщик не сможет подменить программу или скачать свою. Для временных файлов оставляем `/tmp` в памяти, для данных — том.\n\nЧтобы узнать, куда пишет программа, запустите её обычным образом и выполните `docker diff`.\n\n## Слой 4. docker.sock — ключ от всего\nЧерез файл `/var/run/docker.sock` программы управляют Docker. Иногда его подключают в контейнер:\n```bash\ndocker run -v /var/run/docker.sock:/var/run/docker.sock some-tool\n```\nПрограмма с таким доступом может создать привилегированный контейнер с диском компьютера, то есть получить **полные права администратора**. Приписка `:ro` не спасает: она запрещает менять сам файл, но не отправлять через него команды.\n\nБез него не обойтись некоторым инструментам (Traefik, Portainer). Тогда ставят посредника — `docker-socket-proxy`, который пропускает только чтение списка контейнеров.\n\nИ никогда не открывайте Docker API по сети без шифрования (`tcp://0.0.0.0:2375`). Такие серверы автоматические сканеры находят за часы и ставят на них майнеры. Для удалённого управления используйте контекст по SSH.\n\n## Слой 5. Секреты\n- Не в Dockerfile: `ENV` и `ARG` видны в истории.\n- Не в Git: `.env` добавляют в `.gitignore`.\n- При сборке — `RUN --mount=type=secret`.\n- При запуске — секреты Compose, Swarm или Kubernetes.\n\nПароль попал в образ, который уже опубликован? Удалить тег мало. Считайте пароль украденным и **смените его**.\n\n## Слой 6. Сеть\n- наружу открыт только прокси;\n- базы — в сети `internal: true`;\n- порты для себя — на `127.0.0.1`;\n- разные проекты — в разных сетях.\n\n## Слой 7. Ограничения ресурсов\nБез лимитов один взломанный или сломанный контейнер займёт весь сервер:\n```bash\ndocker run --memory 256m --cpus 0.5 --pids-limit 100 myapp:1.0\n```\n`--pids-limit` ограничивает число процессов и защищает от «форк-бомбы» — программы, которая бесконечно размножается.\n\n## Слой 8. Свежие и проверенные образы\nВ образе сотни чужих программ, и в них постоянно находят уязвимости. Каждой присваивают номер **CVE** и уровень опасности: LOW, MEDIUM, HIGH, CRITICAL.\n\nПроверить образ помогают сканеры:\n```bash\ndocker scout quickview myapp:1.0        # краткая сводка\ndocker scout cves myapp:1.0             # подробный список\ntrivy image myapp:1.0                   # бесплатный сканер Trivy\ntrivy image --severity HIGH,CRITICAL --exit-code 1 myapp:1.0\n```\nПоследняя команда завершится с ошибкой, если найдёт серьёзные проблемы. Её ставят в автоматическую проверку.\n\nНашлись уязвимости — что делать:\n- обновить базовый образ и пересобрать с `--pull`. Обычно исчезает большая часть;\n- обновить свои библиотеки;\n- взять образ поменьше: чего нет, то не уязвимо;\n- если исправления ещё нет, оценить, касается ли проблема вас.\n\nКому доверять: официальным образам Docker Hub, образам с пометкой Verified Publisher и своим собственным. Образ неизвестного автора может содержать что угодно.\n\n### Состав и подпись\n**SBOM** — список всего, что лежит внутри образа. **Provenance** — запись о том, где и из какого кода он собран:\n```bash\ndocker buildx build --sbom=true --provenance=true -t ghcr.io/anna/shop:1.0 --push .\n```\nПрограмма `cosign` **подписывает** образ, и на сервере можно проверить, что он действительно ваш.\n\n## Слой 9. Защита самого компьютера\nПо умолчанию Docker уже включает **seccomp** — фильтр, который запрещает контейнерам десятки опасных обращений к ядру. На Ubuntu дополнительно работает **AppArmor**, на Red Hat — **SELinux**. Не отключайте их.\n\n**Rootless-режим** идёт дальше: сам демон Docker работает от обычного пользователя. Даже выбравшись из контейнера, взломщик не станет администратором. Есть и промежуточный вариант — `userns-remap` в `daemon.json`: root внутри контейнера превращается в обычного пользователя снаружи.\n\nНе забывайте обновлять сам Docker и ядро системы. Проверить настройки сервера по списку рекомендаций поможет сценарий `docker-bench-security`.\n\n## Всё вместе в Compose\n```yaml\nservices:\n  api:\n    image: ghcr.io/anna/shop:1.4.2\n    user: \"1000:1000\"\n    read_only: true\n    tmpfs:\n      - /tmp\n    cap_drop:\n      - ALL\n    security_opt:\n      - no-new-privileges:true\n    pids_limit: 100\n    mem_limit: 256m\n    cpus: 0.5\n    networks: [front, back]\n    restart: unless-stopped\n```\nДобавляйте по одной строке и проверяйте, что программа работает.\n\n## Итоги\n- Обычный пользователь, `cap_drop: ALL`, `no-new-privileges` и `read_only` — четыре строки, которые закрывают большинство атак.\n- `--privileged` и `docker.sock` дают контейнеру власть над всем сервером.\n- Образы регулярно пересобирают и проверяют сканером.\n- Утёкший пароль меняют, а не прячут.",
  "tasks": [
   {
    "q": "Запустите программу с минимальными правами.\n\nЧто нужно написать:\nКоманду docker run в фоне для образа myapp:1.0: пользователь 1000:1000, забраны все capabilities, запрещено получение новых прав (no-new-privileges).",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d -u 1000:1000 --cap-drop ALL --security-opt no-new-privileges=true myapp:1.0",
    "method": "Обычной программе не нужна ни одна capability. Если что-то перестало работать, возвращайте права по одному через --cap-add.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && /^1000(:1000)?$/.test(c.v(\"user\")) && c.pos[0] === \"myapp:1.0\")",
      "label": "Программа работает не от root"
     },
     {
      "check": "cmd(\"docker run\", c => /^all$/i.test(c.v(\"cap-drop\") || \"\") && !c.on(\"privileged\"))",
      "label": "Забраны все capabilities"
     },
     {
      "check": "cmd(\"docker run\", c => c.vals(\"security-opt\").some(x => /^no-new-privileges([:=]true)?$/.test(x)))",
      "label": "Запрещены новые права"
     }
    ]
   },
   {
    "q": "Сделайте файлы контейнера неизменяемыми.\n\nЧто нужно написать:\nКоманду docker run в фоне для myapp:1.0: файловая система только для чтения, папка /tmp в оперативной памяти, том appdata в /data.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --read-only --tmpfs /tmp -v appdata:/data myapp:1.0",
    "method": "Писать можно лишь в /tmp и /data. Подменить программу внутри контейнера взломщик не сможет.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"read-only\") && c.on(\"detach\") && c.pos[0] === \"myapp:1.0\")",
      "label": "Файловая система только для чтения"
     },
     {
      "check": "cmd(\"docker run\", c => /^\\/tmp(:|$)/.test(c.v(\"tmpfs\") || \"\") || (c.mount(\"\", \"/tmp\") || {}).type === \"tmpfs\")",
      "label": "/tmp находится в памяти"
     },
     {
      "check": "cmd(\"docker run\", c => { const m = c.mount(\"appdata\", \"/data\"); return m && m.type === \"volume\" && !m.ro; })",
      "label": "Данные пишутся в том"
     }
    ]
   },
   {
    "q": "Усильте защиту сервиса в Compose.\n\nЧто нужно написать:\nФайл compose.yaml: сервис api, образ shop:1.0, пользователь 1000:1000, только чтение, забраны все capabilities, no-new-privileges, /tmp в памяти.",
    "lang": "yaml",
    "starter": "services:\n  api:\n    image: shop:1.0\n    privileged: true",
    "solution": "services:\n  api:\n    image: shop:1.0\n    user: \"1000:1000\"\n    read_only: true\n    tmpfs:\n      - /tmp\n    cap_drop:\n      - ALL\n    security_opt:\n      - no-new-privileges:true",
    "method": "privileged снимает все ограничения, поэтому его убираем. Остальные строки ограничивают программу, не мешая обычной работе.",
    "tests": [
     {
      "check": "svc(\"api\").image === \"shop:1.0\" && !svc(\"api\").raw.privileged && /^1000(:1000)?$/.test(String(svc(\"api\").raw.user))",
      "label": "Убран privileged, задан обычный пользователь"
     },
     {
      "check": "svc(\"api\").raw.read_only === true && [].concat(svc(\"api\").raw.tmpfs || []).some(t => /^\\/tmp(:|$)/.test(t))",
      "label": "Файлы только для чтения, /tmp в памяти"
     },
     {
      "check": "[].concat(svc(\"api\").raw.cap_drop || []).map(x => String(x).toUpperCase()).includes(\"ALL\") && [].concat(svc(\"api\").raw.security_opt || []).some(x => /^no-new-privileges([:=]true)?$/.test(x))",
      "label": "Забраны права и запрещены новые"
     }
    ]
   },
   {
    "q": "Проверьте образ на серьёзные уязвимости в автоматическом сценарии.\n\nЧто нужно написать:\nКоманду trivy для образа shop:1.0, которая показывает только уровни HIGH и CRITICAL и возвращает код 1, если что-то найдено.",
    "lang": "bash",
    "starter": "",
    "solution": "trivy image --severity HIGH,CRITICAL --exit-code 1 shop:1.0",
    "method": "Код 1 останавливает автоматическую сборку, и уязвимый образ не попадает на сервер.",
    "tests": [
     {
      "check": "has(/^trivy image .*\\bshop:1\\.0\\b/m)",
      "label": "Проверяется образ shop:1.0"
     },
     {
      "check": "has(/(--severity|-s)[ =](HIGH,CRITICAL|CRITICAL,HIGH)\\b/)",
      "label": "Выбраны уровни HIGH и CRITICAL"
     },
     {
      "check": "has(/--exit-code[ =]1\\b/)",
      "label": "При находке возвращается код 1"
     }
    ]
   },
   {
    "q": "Найдите самое опасное место в описании сервиса:\nimage: tool:1.0\nports: [\"127.0.0.1:9000:9000\"]\nvolumes:\n  - data:/data\n  - /var/run/docker.sock:/var/run/docker.sock:ro\nrestart: unless-stopped\n\nЧто нужно написать:\nИмя файла, доступ к которому даёт контейнеру почти полные права администратора (без пути).",
    "lang": "text",
    "starter": "",
    "solution": "docker.sock",
    "method": "Через этот файл можно приказать Docker создать привилегированный контейнер. Приписка :ro не мешает отправлять команды.",
    "tests": [
     {
      "check": "code.trim().split(/\\s+/).length === 1",
      "label": "Ответ — одно имя"
     },
     {
      "check": "!/^(data|9000)/.test(code.trim())",
      "label": "Это не том и не порт"
     },
     {
      "check": "ans(\"docker.sock\", \"/var/run/docker.sock\")",
      "label": "Опасное место найдено"
     }
    ]
   },
   {
    "q": "Пароль базы случайно попал в образ, который уже опубликован на Docker Hub.\n\nЧто нужно написать:\nОдну букву — что обязательно сделать первым:\nА — удалить тег и забыть\nБ — сменить пароль базы\nВ — переименовать образ\nГ — добавить в Dockerfile строку RUN, удаляющую пароль",
    "lang": "text",
    "starter": "",
    "solution": "Б",
    "method": "Образ уже могли скачать, поэтому пароль считается украденным. После смены пароля уберите его из Dockerfile и пересоберите образ.",
    "tests": [
     {
      "check": "/^[а-гa-d]$/.test(code.trim().toLowerCase())",
      "label": "Ответ — одна буква"
     },
     {
      "check": "!ans(\"а\", \"в\", \"г\")",
      "label": "Удаление и переименование не помогают"
     },
     {
      "check": "ans(\"б\")",
      "label": "Ответ верный"
     }
    ]
   },
   {
    "q": "Ограничьте аппетиты непроверенной программы.\n\nЧто нужно написать:\nКоманду docker run с автоудалением для образа untrusted:1.0: без сети, не больше 128m памяти, половина процессора, не больше 50 процессов.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run --rm --network none --memory 128m --cpus 0.5 --pids-limit 50 untrusted:1.0",
    "method": "Без сети программа ничего не отправит, а лимиты не дадут ей занять весь компьютер.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\") && c.is(\"network\", \"none\") && c.pos[0] === \"untrusted:1.0\")",
      "label": "Контейнер одноразовый и без сети"
     },
     {
      "check": "cmd(\"docker run\", c => /^128(m|mb)$/i.test(c.v(\"memory\")) && Number(c.v(\"cpus\")) === 0.5)",
      "label": "Ограничены память и процессор"
     },
     {
      "check": "cmd(\"docker run\", c => c.is(\"pids-limit\", 50))",
      "label": "Ограничено число процессов"
     }
    ]
   },
   {
    "q": "Соберите безопасный образ.\n\nЧто нужно написать:\nDockerfile: python:3.12-slim, папка /app, установка из requirements.txt без кеша, копирование кода, создание пользователя appuser и запуск python app.py от его имени. Пароль из исходного файла уберите.",
    "lang": "dockerfile",
    "starter": "FROM python:latest\nENV DB_PASSWORD=secret123\nWORKDIR /app\nCOPY . .\nRUN pip install -r requirements.txt\nCMD [\"python\", \"app.py\"]",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN useradd --create-home appuser\nUSER appuser\nCMD [\"python\", \"app.py\"]",
    "method": "Исправлены четыре проблемы: неизвестная версия основы, пароль в образе, работа от root и плохой порядок слоёв.",
    "tests": [
     {
      "check": "/^python:3\\.12(\\.\\d+)?-slim/.test(D.from[0].image) && !/PASSWORD/i.test(code)",
      "label": "Точная облегчённая основа, без пароля"
     },
     {
      "check": "D.copy(\"requirements.txt\") < D.at(\"RUN\", /pip3? install .*--no-cache-dir/) && D.at(\"RUN\", /pip/) < D.copy(\".\", \"/app\")",
      "label": "Библиотеки ставятся до копирования кода"
     },
     {
      "check": "D.has(\"RUN\", /(useradd|adduser).*appuser/) && D.user === \"appuser\" && D.words(\"CMD\") === \"python app.py\"",
      "label": "Программа работает от appuser"
     }
    ]
   },
   {
    "q": "Сравните права обычного и защищённого контейнера.\n\nЧто сделать:\n1. Выполните docker run --rm alpine:3.20 sh -c \"id; chown nobody /tmp && echo можно\".\n2. Повторите с флагами --cap-drop ALL.\n3. Выполните docker run --rm --read-only alpine:3.20 touch /x.\n4. Выполните docker run --rm -u 1000 alpine:3.20 id.\n\nРезультат:\nБез capabilities даже root не может сменить владельца, а в режиме read-only создать файл нельзя.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run --rm alpine:3.20 sh -c \"id; chown nobody /tmp && echo можно\"\ndocker run --rm --cap-drop ALL alpine:3.20 sh -c \"id; chown nobody /tmp && echo можно\"\ndocker run --rm --read-only alpine:3.20 touch /x\ndocker run --rm -u 1000 alpine:3.20 id",
    "method": "Смена владельца требует capability CHOWN. Видно, что root внутри контейнера всемогущ лишь настолько, насколько ему позволили."
   },
   {
    "q": "Просканируйте свои образы.\n\nЧто сделать:\n1. Проверьте полный образ: docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image python:3.12.\n2. Проверьте python:3.12-slim и python:3.12-alpine.\n3. Сравните число находок.\n4. Проверьте образ своего проекта и обновите основу, если нужно.\n\nРезультат:\nЧем меньше образ, тем меньше уязвимостей. В полном их сотни, в alpine — единицы.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image python:3.12\ndocker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image python:3.12-slim\ndocker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image python:3.12-alpine",
    "method": "Trivy здесь получает docker.sock, чтобы видеть ваши образы. Это известный проверенный инструмент, запущенный один раз; постоянно работающим программам такой доступ не давайте."
   }
  ],
  "quiz": [
   {
    "q": "Почему контейнер не равен полной изоляции?",
    "o": [
     "Контейнеры видят файлы друг друга",
     "Docker отключает защиту",
     "Все контейнеры используют одно ядро компьютера",
     "У контейнеров нет своей сети"
    ],
    "a": 2,
    "e": "Уязвимость в ядре может позволить выйти наружу."
   },
   {
    "q": "Что делает --cap-drop ALL?",
    "o": [
     "Забирает у контейнера все особые права администратора",
     "Удаляет все контейнеры",
     "Закрывает все порты",
     "Отключает журнал"
    ],
    "a": 0,
    "e": "Обычной программе эти права не нужны."
   },
   {
    "q": "Чем опасен --privileged?",
    "o": [
     "Замедляет контейнер",
     "Снимает почти все ограничения и открывает устройства компьютера",
     "Делает контейнер видимым в сети",
     "Удаляет данные"
    ],
    "a": 1,
    "e": "Вместо него дают точечный доступ через --cap-add и --device."
   },
   {
    "q": "Спасает ли :ro при подключении docker.sock?",
    "o": [
     "Да, полностью",
     "Да, если контейнер не root",
     "Нет, команды через него всё равно можно отправлять",
     "Да, но только на Linux"
    ],
    "a": 2,
    "e": "Доступ к сокету равен правам администратора."
   },
   {
    "q": "Что делать с паролем, попавшим в опубликованный образ?",
    "o": [
     "Удалить тег",
     "Ничего",
     "Сменить его",
     "Сделать образ меньше"
    ],
    "a": 2,
    "e": "Образ уже могли скачать."
   },
   {
    "q": "Что такое CVE?",
    "o": [
     "Версия Docker",
     "Вид сети",
     "Номер известной уязвимости",
     "Формат образа"
    ],
    "a": 2,
    "e": "По нему находят описание и исправление."
   },
   {
    "q": "Как проще всего убрать большинство уязвимостей из образа?",
    "o": [
     "Удалить .dockerignore",
     "Обновить базовый образ и пересобрать",
     "Добавить --privileged",
     "Сменить имя образа"
    ],
    "a": 1,
    "e": "Исправления приходят с новыми версиями основы."
   },
   {
    "q": "Для чего нужен флаг --read-only?",
    "o": [
     "Чтобы открыть образ в редакторе",
     "Чтобы нельзя было изменить файлы контейнера",
     "Чтобы запретить docker logs",
     "Чтобы закрыть сеть"
    ],
    "a": 1,
    "e": "Для временных файлов добавляют --tmpfs /tmp."
   },
   {
    "q": "Что такое rootless-режим?",
    "o": [
     "Контейнер без файлов",
     "Docker без установки",
     "Контейнер без имени",
     "Демон Docker работает от обычного пользователя"
    ],
    "a": 3,
    "e": "Даже выбравшись из контейнера, взломщик не получит прав администратора."
   },
   {
    "q": "Почему нельзя открывать tcp://0.0.0.0:2375?",
    "o": [
     "Порт занят nginx",
     "Любой в сети получит полное управление сервером",
     "Это медленно",
     "Docker не поддерживает TCP"
    ],
    "a": 1,
    "e": "Для удалённой работы используют контекст по SSH."
   }
  ]
 },
 {
  "id": "dk-9-2",
  "body": "## Зачем ограничивать ресурсы\nПо умолчанию контейнер может занять всю память и весь процессор сервера. Одна программа с ошибкой способна остановить все остальные. Ограничения задают через механизм ядра **cgroups**: он считает, сколько ресурсов тратит группа процессов, и не даёт превысить предел.\n\n## Память\n```bash\ndocker run -d --name api --memory 512m shop:1.0\ndocker stats --no-stream api\n# MEM USAGE / LIMIT    180MiB / 512MiB\n```\nЧто будет, если программа попросит больше? Ядро её убьёт. Это называется **OOM** (Out Of Memory). Признаки:\n```bash\ndocker inspect -f \"{{.State.OOMKilled}} {{.State.ExitCode}}\" api\n# true 137\n```\nПолезные флаги:\n- `--memory 512m` — жёсткий предел;\n- `--memory-reservation 256m` — желаемый объём, к которому контейнер прижимают при нехватке памяти на сервере;\n- `--memory-swap 512m` — если равно `--memory`, подкачка на диск запрещена. Без этого флага контейнер может взять в подкачке ещё столько же.\n\nКак выбрать число: понаблюдайте за `docker stats` под обычной нагрузкой и возьмите в полтора-два раза больше пика.\n\n> Некоторые программы сами решают, сколько памяти брать, глядя на объём компьютера. Современные Java и Node.js учитывают предел контейнера, а старые версии нет. Для Node.js предел можно задать явно: NODE_OPTIONS=--max-old-space-size=384.\n\n## Процессор\n```bash\ndocker run -d --cpus 1.5 shop:1.0          # не больше полутора ядер\ndocker run -d --cpuset-cpus 0,1 shop:1.0   # только на ядрах 0 и 1\ndocker run -d --cpu-shares 512 shop:1.0    # вес при дележе, обычный вес 1024\n```\nПревышение процессора программу **не убивает**, а замедляет. `--cpu-shares` действует, только когда ядер не хватает на всех.\n\nИзменить пределы можно на ходу: `docker update --memory 1g --memory-swap 1g --cpus 2 api`.\n\n## Ограничения в Compose\n```yaml\nservices:\n  api:\n    image: shop:1.0\n    deploy:\n      resources:\n        limits:\n          cpus: \"1.0\"\n          memory: 512M\n        reservations:\n          memory: 256M\n```\n\n## Журналы: ротация\nDocker хранит вывод контейнеров в файлах. По умолчанию они растут **без предела** и однажды занимают весь диск. Это одна из самых частых аварий. Настройте ротацию для всех сразу в `daemon.json`:\n```json\n{\n  \"log-driver\": \"local\",\n  \"log-opts\": { \"max-size\": \"20m\", \"max-file\": \"5\" }\n}\n```\nНастройка действует только на **новые** контейнеры, старые нужно пересоздать.\n\n**Драйвер** определяет, куда идут журналы:\n- `json-file` — файлы JSON, по умолчанию;\n- `local` — сжатые файлы, ротация уже включена. Хороший выбор;\n- `journald` — системный журнал Linux;\n- `syslog`, `fluentd`, `gelf`, `awslogs` — внешние системы;\n- `none` — не хранить.\n\nДля одного контейнера: `--log-opt max-size=10m --log-opt max-file=3`. В Compose:\n```yaml\nservices:\n  api:\n    image: shop:1.0\n    logging:\n      driver: local\n      options:\n        max-size: \"20m\"\n        max-file: \"5\"\n```\n\n### Какие журналы полезны\nПишите в формате JSON по одному событию в строке: время, уровень, сообщение. Такие журналы легко искать программами:\n```json\n{\"time\":\"2026-01-15T10:00:00Z\",\"level\":\"error\",\"msg\":\"payment failed\",\"order\":42}\n```\nНикогда не пишите в журнал пароли и номера карт.\n\nКогда серверов несколько, журналы собирают в одно место. Популярная связка — **Loki** (хранит) и **Grafana** (показывает).\n\n## Проверка здоровья в работе\n`HEALTHCHECK` вы уже знаете. Что с ним делать на сервере?\n```bash\ndocker ps --filter health=unhealthy\ndocker inspect -f \"{{.State.Health.Status}}\" api\n```\nОбычный Docker больной контейнер **не перезапускает**: политика `restart` реагирует только на завершение процесса. Варианты:\n- пусть программа сама завершается, если не может работать, — тогда сработает `restart`;\n- использовать Swarm или Kubernetes, которые заменяют больные копии;\n- поставить небольшой помощник вроде `autoheal`.\n\nПроверка должна быть лёгкой и отвечать на вопрос «жива ли эта программа». Не проверяйте в ней базу: упадёт база, и все программы разом станут «больными».\n\n## Мониторинг: Prometheus и Grafana\n`docker stats` показывает «сейчас». Чтобы понять, что было ночью, нужна история. Стандартный набор:\n- **cAdvisor** — собирает расход ресурсов каждого контейнера;\n- **node-exporter** — данные самого сервера: диск, память, процессор;\n- **Prometheus** — раз в несколько секунд опрашивает их и хранит числа;\n- **Grafana** — рисует графики и присылает предупреждения.\n\n```yaml\nservices:\n  prometheus:\n    image: prom/prometheus:v3.1.0\n    volumes:\n      - ./prometheus.yml:/etc/prometheus/prometheus.yml:ro\n      - promdata:/prometheus\n    ports: [\"127.0.0.1:9090:9090\"]\n\n  cadvisor:\n    image: gcr.io/cadvisor/cadvisor:v0.49.1\n    volumes:\n      - /:/rootfs:ro\n      - /var/run:/var/run:ro\n      - /sys:/sys:ro\n      - /var/lib/docker:/var/lib/docker:ro\n\n  grafana:\n    image: grafana/grafana:11.4.0\n    volumes: [\"grafana:/var/lib/grafana\"]\n    ports: [\"127.0.0.1:3000:3000\"]\n\nvolumes:\n  promdata:\n  grafana:\n```\nФайл `prometheus.yml` говорит, кого опрашивать:\n```yaml\nglobal:\n  scrape_interval: 15s\nscrape_configs:\n  - job_name: cadvisor\n    static_configs:\n      - targets: [\"cadvisor:8080\"]\n```\nПорты открыты только на `127.0.0.1`: графики не должны быть видны всему интернету.\n\nДля одного сервера этого бывает много. Простая замена — **Uptime Kuma**: проверяет, открываются ли сайты, и пишет в Telegram.\n\n### За чем следить\n- свободное место на диске (предупреждение при 80 %);\n- память каждого контейнера относительно предела;\n- число перезапусков;\n- доля ошибок и время ответа сайта.\n\n## Место на диске\n```bash\ndocker system df             # сводка\ndocker system df -v          # подробно по каждому образу и тому\ndocker system prune          # остановленные контейнеры, сети, образы без имени, кеш\ndocker system prune -a       # плюс все неиспользуемые образы\n```\nТома эта команда без флага `--volumes` не трогает, и хорошо: там данные.\n\nНа сервере уборку ставят на расписание с фильтром по возрасту:\n```bash\ndocker image prune -af --filter \"until=168h\"    # образы старше недели\n```\n`-f` отвечает «да» на вопрос. Образы работающих контейнеров не удаляются.\n\nПроверить, не разрослись ли журналы: `sudo du -sh /var/lib/docker/containers/*`.\n\n## Итоги\n- `--memory` и `--cpus` защищают соседей. Код 137 и `OOMKilled: true` — не хватило памяти.\n- Ротацию журналов включите в `daemon.json` в первый же день.\n- Docker показывает `unhealthy`, но сам не лечит.\n- История нагрузки — Prometheus и Grafana, доступность — Uptime Kuma.",
  "tasks": [
   {
    "q": "Ограничьте программу в ресурсах.\n\nЧто нужно написать:\nКоманду docker run в фоне для образа shop:1.0 с именем api: не больше 512m памяти, не больше полутора процессоров.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --name api --memory 512m --cpus 1.5 shop:1.0",
    "method": "При превышении памяти программу убьёт ядро, при нехватке процессора она лишь замедлится.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"api\") && c.pos[0] === \"shop:1.0\")",
      "label": "Контейнер api из shop:1.0 в фоне"
     },
     {
      "check": "cmd(\"docker run\", c => /^512(m|mb)$/i.test(c.v(\"memory\")))",
      "label": "Память не больше 512 МБ"
     },
     {
      "check": "cmd(\"docker run\", c => Number(c.v(\"cpus\")) === 1.5)",
      "label": "Процессор не больше 1.5"
     }
    ]
   },
   {
    "q": "Журналы контейнеров заняли весь диск. Настройте ротацию для всех новых контейнеров.\n\nЧто нужно написать:\nСодержимое daemon.json: драйвер local, размер файла 20m, не больше 5 файлов (значения log-opts — строки).",
    "lang": "text",
    "starter": "",
    "solution": "{\n  \"log-driver\": \"local\",\n  \"log-opts\": {\n    \"max-size\": \"20m\",\n    \"max-file\": \"5\"\n  }\n}",
    "method": "После правки проверьте файл, перезапустите Docker и пересоздайте контейнеры: на старые настройка не действует.",
    "tests": [
     {
      "check": "typeof JSON.parse(code) === \"object\"",
      "label": "Файл является правильным JSON"
     },
     {
      "check": "JSON.parse(code)[\"log-driver\"] === \"local\"",
      "label": "Выбран драйвер local"
     },
     {
      "check": "JSON.parse(code)[\"log-opts\"][\"max-size\"] === \"20m\" && JSON.parse(code)[\"log-opts\"][\"max-file\"] === \"5\"",
      "label": "Заданы размер и число файлов"
     }
    ]
   },
   {
    "q": "Задайте ограничения и ротацию журналов в Compose.\n\nЧто нужно написать:\nФайл compose.yaml: сервис api, образ shop:1.0, пределы cpus \"1.0\" и memory 512M в разделе deploy, журнал: драйвер json-file, max-size 10m, max-file 3 (строкой).",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  api:\n    image: shop:1.0\n    deploy:\n      resources:\n        limits:\n          cpus: \"1.0\"\n          memory: 512M\n    logging:\n      driver: json-file\n      options:\n        max-size: \"10m\"\n        max-file: \"3\"",
    "method": "Эти два раздела стоит добавлять каждому сервису на сервере. Повторение убирают якорем YAML.",
    "tests": [
     {
      "check": "svc(\"api\").image === \"shop:1.0\"",
      "label": "Сервис api с образом shop:1.0"
     },
     {
      "check": "(() => { const l = ((svc(\"api\").deploy.resources || {}).limits) || {}; return Number(l.cpus) === 1 && /^512MB?$/i.test(String(l.memory)); })()",
      "label": "Заданы пределы процессора и памяти"
     },
     {
      "check": "(() => { const g = svc(\"api\").raw.logging || {}; return g.driver === \"json-file\" && g.options[\"max-size\"] === \"10m\" && g.options[\"max-file\"] === \"3\"; })()",
      "label": "Включена ротация журналов"
     }
    ]
   },
   {
    "q": "Контейнер worker упал с кодом 137. Проверьте, виновата ли память, и увеличьте предел.\n\nЧто нужно написать:\nДве команды: вывести поле State.OOMKilled контейнера worker; изменить у него предел памяти на 1g вместе с подкачкой (--memory-swap тоже 1g).",
    "lang": "bash",
    "starter": "",
    "solution": "docker inspect -f \"{{.State.OOMKilled}}\" worker\ndocker update --memory 1g --memory-swap 1g worker",
    "method": "Если новый предел памяти больше старого предела подкачки, Docker откажет, поэтому их меняют вместе.",
    "tests": [
     {
      "check": "cmd(\"docker inspect\", c => /\\.State\\.OOMKilled/.test(c.v(\"format\") || \"\") && c.pos.includes(\"worker\"))",
      "label": "Проверяется OOMKilled"
     },
     {
      "check": "cmd(\"docker update\", c => /^(1g|1gb|1024m)$/i.test(c.v(\"memory\")) && c.pos.includes(\"worker\"))",
      "label": "Предел памяти изменён без пересоздания"
     },
     {
      "check": "cmd(\"docker update\", c => /^(1g|1gb|1024m)$/i.test(c.v(\"memory-swap\")))",
      "label": "Предел подкачки изменён вместе с памятью"
     }
    ]
   },
   {
    "q": "Почистите сервер от старых образов по расписанию.\n\nЧто нужно написать:\nКоманду, которая без вопросов удаляет все неиспользуемые образы старше 168 часов.",
    "lang": "bash",
    "starter": "",
    "solution": "docker image prune -af --filter \"until=168h\"",
    "method": "-a включает все неиспользуемые образы, -f отвечает «да», а фильтр оставляет свежие, чтобы было куда откатиться.",
    "tests": [
     {
      "check": "cmd(\"docker image prune\") && !has(\"--volumes\")",
      "label": "Удаляются образы, а не тома"
     },
     {
      "check": "cmd(\"docker image prune\", c => c.on(\"all\", \"force\"))",
      "label": "Все неиспользуемые и без вопросов"
     },
     {
      "check": "cmd(\"docker image prune\", c => c.is(\"filter\", \"until=168h\"))",
      "label": "Только старше недели"
     }
    ]
   },
   {
    "q": "Настройте Prometheus.\n\nЧто нужно написать:\nФайл prometheus.yml: опрос каждые 15 секунд (scrape_interval), одна задача с именем cadvisor и адресом cadvisor:8080.",
    "lang": "yaml",
    "starter": "",
    "solution": "global:\n  scrape_interval: 15s\nscrape_configs:\n  - job_name: cadvisor\n    static_configs:\n      - targets: [\"cadvisor:8080\"]",
    "method": "Имя cadvisor — это имя сервиса в той же сети Compose. Порт внутренний, открывать его наружу не нужно.",
    "tests": [
     {
      "check": "(y.global || {}).scrape_interval === \"15s\"",
      "label": "Задан интервал 15 секунд"
     },
     {
      "check": "(y.scrape_configs || []).some(j => j.job_name === \"cadvisor\")",
      "label": "Есть задача cadvisor"
     },
     {
      "check": "(y.scrape_configs || []).some(j => (j.static_configs || []).some(s => (s.targets || []).includes(\"cadvisor:8080\")))",
      "label": "Опрашивается адрес cadvisor:8080"
     }
    ]
   },
   {
    "q": "Программа зависла, проверка здоровья показывает unhealthy. У контейнера restart: always, обычный Docker без Swarm.\n\nЧто нужно написать:\nОдно слово, да или нет: перезапустит ли Docker этот контейнер сам?",
    "lang": "text",
    "starter": "",
    "solution": "нет",
    "method": "Политика restart реагирует только на завершение главного процесса. Зависший процесс не завершился, поэтому Docker лишь показывает статус.",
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
      "check": "ans(\"нет\")",
      "label": "Ответ верный"
     }
    ]
   },
   {
    "q": "Найдите все проблемные контейнеры и посмотрите расход места.\n\nЧто нужно написать:\nДве команды: показать контейнеры со здоровьем unhealthy; показать подробный отчёт о месте, занятом Docker.",
    "lang": "bash",
    "starter": "",
    "solution": "docker ps --filter health=unhealthy\ndocker system df -v",
    "method": "Флаг -v перечисляет каждый образ, контейнер и том с размером, поэтому сразу видно, кто занял место.",
    "tests": [
     {
      "check": "cmd(\"docker ps\", c => c.is(\"filter\", \"health=unhealthy\"))",
      "label": "Показаны только больные контейнеры"
     },
     {
      "check": "cmd(\"docker system df\")",
      "label": "Показано занятое место"
     },
     {
      "check": "cmd(\"docker system df\", c => c.on(\"verbose\"))",
      "label": "Отчёт подробный"
     }
    ]
   },
   {
    "q": "Увидьте OOM своими глазами.\n\nЧто сделать:\n1. Выполните docker run --name hungry --memory 50m --memory-swap 50m python:3.12-slim python -c \"x = 'a' * 200_000_000; print('ok')\".\n2. Проверьте код выхода: echo $?.\n3. Выполните docker inspect -f \"{{.State.OOMKilled}}\" hungry.\n4. Повторите с пределом 400m.\n5. Удалите контейнеры.\n\nРезультат:\nС 50 МБ код 137 и OOMKilled: true, с 400 МБ программа печатает ok.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run --name hungry --memory 50m --memory-swap 50m python:3.12-slim python -c \"x = 'a' * 200_000_000; print('ok')\"\ndocker inspect -f \"{{.State.OOMKilled}}\" hungry\ndocker rm hungry\ndocker run --rm --memory 400m --memory-swap 400m python:3.12-slim python -c \"x = 'a' * 200_000_000; print('ok')\"",
    "method": "Программа просит 200 МБ. Ядро не даёт превысить предел и завершает процесс сигналом KILL, отсюда 137."
   },
   {
    "q": "Поднимите мониторинг контейнеров.\n\nЧто сделать:\n1. Создайте compose.yaml с prometheus, cadvisor и grafana из урока и файл prometheus.yml.\n2. Запустите проект и откройте http://localhost:9090/targets.\n3. Откройте Grafana на http://localhost:3000 (вход admin / admin).\n4. Добавьте источник Prometheus с адресом http://prometheus:9090.\n5. Постройте график по запросу container_memory_usage_bytes.\n\nРезультат:\nЦель cadvisor в состоянии UP, а в Grafana видна память контейнеров за последние минуты.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker compose up -d\ndocker compose ps\ndocker compose logs prometheus",
    "method": "В адресе источника пишут prometheus, а не localhost: Grafana работает в контейнере и ищет соседа по имени."
   }
  ],
  "quiz": [
   {
    "q": "Что происходит, когда контейнер превышает предел памяти?",
    "o": [
     "Контейнер замедляется",
     "Ядро убивает процесс, код выхода 137",
     "Docker добавляет память",
     "Ничего"
    ],
    "a": 1,
    "e": "Это называется OOM, поле OOMKilled станет true."
   },
   {
    "q": "Что происходит при превышении предела процессора?",
    "o": [
     "Программа завершается",
     "Программа работает медленнее",
     "Контейнер удаляется",
     "Сервер перезагружается"
    ],
    "a": 1,
    "e": "Процессор не «кончается», его просто выдают порциями."
   },
   {
    "q": "Почему нужна ротация журналов?",
    "o": [
     "Без неё журналы не читаются",
     "Без неё файлы растут, пока не займут диск",
     "Она ускоряет сеть",
     "Этого требует закон"
    ],
    "a": 1,
    "e": "У json-file по умолчанию предела нет."
   },
   {
    "q": "На какие контейнеры действует новая настройка в daemon.json?",
    "o": [
     "На созданные после перезапуска Docker",
     "На все сразу",
     "Только на остановленные",
     "Только на nginx"
    ],
    "a": 0,
    "e": "Старые контейнеры нужно пересоздать."
   },
   {
    "q": "Перезапускает ли обычный Docker контейнер со статусом unhealthy?",
    "o": [
     "Да, сразу",
     "Да, через час",
     "Да, если есть том",
     "Нет"
    ],
    "a": 3,
    "e": "Политика restart смотрит только на завершение процесса."
   },
   {
    "q": "Что стоит проверять в /health?",
    "o": [
     "Что сама программа отвечает",
     "Базу, почту и все внешние сервисы",
     "Скорость интернета",
     "Свободное место на диске"
    ],
    "a": 0,
    "e": "Иначе сбой базы сделает «больными» все программы сразу."
   },
   {
    "q": "Какую роль играет Prometheus?",
    "o": [
     "Рисует графики",
     "Собирает образы",
     "Собирает и хранит числа о работе системы",
     "Хранит журналы"
    ],
    "a": 2,
    "e": "Графики строит Grafana."
   },
   {
    "q": "Удаляет ли docker system prune тома?",
    "o": [
     "Да, всегда",
     "Нет, если не указать --volumes",
     "Да, но только пустые",
     "Только в воскресенье"
    ],
    "a": 1,
    "e": "Тома содержат данные, поэтому по умолчанию их не трогают."
   },
   {
    "q": "Что делает фильтр until=168h?",
    "o": [
     "Удаляет через неделю",
     "Оставляет 168 образов",
     "Оставляет образы моложе недели",
     "Ждёт 168 секунд"
    ],
    "a": 2,
    "e": "Свежие образы нужны для отката."
   },
   {
    "q": "Почему порты Grafana и Prometheus открывают на 127.0.0.1?",
    "o": [
     "Чтобы данные о сервере не видел весь интернет",
     "Иначе они не запустятся",
     "Так быстрее",
     "Они не работают с другими адресами"
    ],
    "a": 0,
    "e": "Для доступа издалека используют SSH или прокси с паролем."
   }
  ]
 }
]);
