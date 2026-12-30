addLessons("docker", [
 {
  "id": "dk-3-4",
  "body": "## Образ — это стопка слоёв\nПредставьте стопку прозрачных плёнок. На нижней нарисована система, на следующей добавлен Python, на следующей ваши библиотеки, сверху ваш код. Если посмотреть на стопку сверху, видна общая картина. Так устроен образ: каждая плёнка — **слой**, набор изменений в файлах.\n\nНовый слой с файлами создают инструкции `RUN`, `COPY` и `ADD`, а также `WORKDIR`, если папки ещё нет. Остальные (`ENV`, `CMD`, `EXPOSE`, `USER`, `LABEL`) меняют только настройки образа и места почти не занимают.\n\nУ слоёв три важных свойства:\n- слой **неизменяем**: после сборки его нельзя исправить, можно только положить новый сверху;\n- слои **общие**: если десять образов начинаются с `python:3.12-slim`, на диске эти слои лежат один раз;\n- слои **кешируются**: Docker запоминает результат и не делает ту же работу дважды.\n\n## Почему удаление не уменьшает образ\nИз неизменяемости следует неожиданный вывод. Посмотрите:\n```dockerfile\nFROM alpine:3.20\nRUN dd if=/dev/zero of=/big.bin bs=1M count=100\nRUN rm /big.bin\n```\nПервый `RUN` создаёт файл на 100 МБ, второй его удаляет. Но образ всё равно больше на 100 МБ! Второй слой лишь ставит пометку «файла больше нет», а сам файл остался в слое ниже.\n\nЧтобы временный файл не попал в образ, создавать и удалять его нужно в **одной** инструкции:\n```dockerfile\nRUN dd if=/dev/zero of=/big.bin bs=1M count=100 && rm /big.bin\n```\nПоэтому установка пакетов в Debian и Ubuntu всегда выглядит так:\n```dockerfile\nRUN apt-get update \\\n && apt-get install -y --no-install-recommends curl git \\\n && rm -rf /var/lib/apt/lists/*\n```\nФлаг `--no-install-recommends` просит не ставить необязательные пакеты, а последняя строка удаляет скачанные списки.\n\n> По той же причине нельзя «удалить» пароль следующей инструкцией. Он останется в нижнем слое, и его легко достать.\n\n## Как работает кеш\nПри сборке Docker идёт сверху вниз и для каждой инструкции спрашивает: «я уже делал это?» Если да, берёт готовый слой и пишет `CACHED`.\n\nПравила сравнения:\n- для `RUN` сравнивается **текст команды**. Изменился хоть один символ — слой строится заново;\n- для `COPY` и `ADD` сравнивается **содержимое файлов**. Время изменения файла не важно;\n- **главное правило**: как только один слой пришлось пересобрать, все слои ниже него пересобираются тоже.\n\n```text\n=> CACHED [2/5] WORKDIR /app\n=> CACHED [3/5] COPY requirements.txt .\n=> CACHED [4/5] RUN pip install --no-cache-dir -r requirements.txt\n=> [5/5] COPY . .\n```\nЗдесь поменялся только код, и библиотеки не переустанавливались.\n\n### Порядок решает всё\nИз главного правила следует приём: **редко меняющееся — выше, часто меняющееся — ниже**.\n\nПлохо:\n```dockerfile\nFROM node:22-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD [\"node\", \"server.js\"]\n```\nЛюбая правка в коде меняет `COPY . .`, и `npm ci` (установка библиотек Node.js) выполняется заново.\n\nХорошо:\n```dockerfile\nFROM node:22-alpine\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nCMD [\"node\", \"server.js\"]\n```\nТеперь библиотеки ставятся, только когда изменился их список. Файлы со списками у разных языков:\n- Python — `requirements.txt` или `pyproject.toml`;\n- Node.js — `package.json` и `package-lock.json`;\n- Go — `go.mod` и `go.sum`.\n\n### Ловушка с apt-get update\n```dockerfile\nRUN apt-get update\nRUN apt-get install -y curl\n```\nЧерез месяц вы допишете во вторую строку `git`. Первая строка не изменилась, её слой возьмётся из кеша — со старыми списками пакетов. Установка может упасть с ошибкой 404. Поэтому `update` и `install` всегда пишут в одной инструкции.\n\n### Когда кеш мешает\nТекст `RUN curl -o data.json https://example.com/data.json` не меняется, поэтому Docker не узнает, что файл на сайте обновился. Пересобрать всё заново: `docker build --no-cache`. Обновить базовый образ: `docker build --pull`.\n\n## .dockerignore: что не брать в сборку\nПеред сборкой Docker передаёт сборщику файлы контекста. В проекте много лишнего: папка `.git`, установленные библиотеки, файлы с паролями. Файл `.dockerignore` рядом с `Dockerfile` перечисляет, что пропустить:\n```text\n# система контроля версий\n.git\n# библиотеки и временные файлы\nnode_modules\n__pycache__\n.venv\n*.log\n# секреты\n.env\n# само описание сборки\nDockerfile\n.dockerignore\n```\nЗачем это нужно:\n- сборка быстрее: не копируются сотни мегабайт;\n- в образ не попадут пароли из `.env`;\n- кеш не сбрасывается из-за файлов, которые не влияют на программу;\n- библиотеки с вашего компьютера не затрут установленные в образе.\n\n### Правила записи\n- `*.log` — все файлы с таким окончанием **в корне** контекста;\n- `**/*.log` — в любой вложенной папке;\n- `docs` или `docs/` — папка целиком;\n- `temp?` — знак вопроса заменяет один символ;\n- `!README.md` — исключение: этот файл всё-таки взять;\n- `#` — комментарий.\n\nПорядок важен: побеждает последнее подходящее правило. Чтобы взять только нужное, пишут наоборот:\n```text\n*\n!src\n!requirements.txt\n```\nТо есть «пропустить всё, кроме папки `src` и файла `requirements.txt`».\n\n> В .gitignore запись *.log действует во всех папках, а в .dockerignore только в корне. Для вложенных папок пишите **/*.log.\n\n## Посмотреть слои\n```bash\ndocker history myapp:1.0            # слои, команды и размеры\ndocker history --no-trunc myapp:1.0 # команды целиком\n```\n```text\nIMAGE          CREATED BY                                 SIZE\n3f1b2c...      CMD [\"python\" \"app.py\"]                    0B\n<missing>      COPY . . # buildkit                        48kB\n<missing>      RUN pip install --no-cache-dir -r ...      21MB\n<missing>      COPY requirements.txt . # buildkit         12kB\n```\nЧитают снизу вверх. Слово `<missing>` — не ошибка: у промежуточных слоёв просто нет собственного имени. Ищите строки с большим размером: с них начинают уменьшать образ.\n\nУдобная сторонняя программа `dive` показывает файлы каждого слоя: `dive myapp:1.0`.\n\n## Размер кеша\nКеш занимает место на диске, иногда десятки гигабайт:\n```bash\ndocker system df            # сколько занимают образы, контейнеры, тома, кеш\ndocker builder prune        # удалить неиспользуемый кеш сборки\ndocker builder prune -a     # удалить весь кеш\ndocker image prune          # удалить образы без имени (dangling)\ndocker image prune -a       # удалить все образы, которыми никто не пользуется\n```\nОбразы без имени появляются, когда вы собрали новый образ с тем же тегом: имя перешло к новому, старый остался как `<none>`.\n\n## Одинаковый результат сборки\nКеш ускоряет, но не гарантирует, что через год получится тот же образ. Для повторяемости:\n- указывайте точный тег базового образа;\n- закрепляйте версии библиотек: `flask==3.1.0`, а не `flask`;\n- для Node.js используйте `npm ci`: он ставит ровно то, что записано в `package-lock.json`.\n\n## Итоги\n- Каждый `RUN`, `COPY`, `ADD` — новый неизменяемый слой.\n- Удалять временные файлы нужно в той же инструкции, где они появились.\n- Изменился слой — пересобираются все слои ниже. Сначала зависимости, потом код.\n- `.dockerignore` ускоряет сборку и защищает секреты.",
  "tasks": [
   {
    "q": "После каждой правки кода npm ci выполняется заново. Исправьте порядок.\n\nЧто нужно написать:\nDockerfile, в котором сначала копируются только package.json и package-lock.json, затем выполняется npm ci, и лишь потом копируется остальной код.",
    "lang": "dockerfile",
    "starter": "FROM node:22-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD [\"node\", \"server.js\"]",
    "solution": "FROM node:22-alpine\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nCMD [\"node\", \"server.js\"]",
    "method": "Списки библиотек меняются редко, поэтому слой с npm ci почти всегда возьмётся из кеша.",
    "tests": [
     {
      "check": "(() => { const i = D.at(\"COPY\", /package/); return i > 0 && i < D.at(\"RUN\", /npm ci/) && (/package\\*\\.json/.test(D.steps[i].arg) || /package\\.json/.test(D.steps[i].arg) && /package-lock\\.json/.test(D.steps[i].arg)); })()",
      "label": "Списки библиотек копируются до установки"
     },
     {
      "check": "D.at(\"RUN\", /npm ci/) < D.copy(\".\", \"/app\")",
      "label": "Остальной код копируется после установки"
     },
     {
      "check": "D.copy(\".\") > D.at(\"RUN\", /npm ci/)",
      "label": "До установки не копируется весь проект"
     }
    ]
   },
   {
    "q": "Уменьшите образ: временный архив не должен остаться в слоях.\n\nЧто нужно написать:\nDockerfile на основе alpine:3.20, где скачивание архива командой wget, распаковка и удаление архива выполняются одной инструкцией RUN.",
    "lang": "dockerfile",
    "starter": "FROM alpine:3.20\nRUN wget https://example.com/tool.tar.gz\nRUN tar -xzf tool.tar.gz -C /usr/local/bin\nRUN rm tool.tar.gz",
    "solution": "FROM alpine:3.20\nRUN wget https://example.com/tool.tar.gz \\\n && tar -xzf tool.tar.gz -C /usr/local/bin \\\n && rm tool.tar.gz",
    "method": "Файл, удалённый в отдельном слое, всё равно лежит в предыдущем. Знаки && останавливают цепочку при первой ошибке.",
    "tests": [
     {
      "check": "D.count(\"RUN\") === 1",
      "label": "Осталась одна инструкция RUN"
     },
     {
      "check": "D.has(\"RUN\", /wget [\\s\\S]*tool\\.tar\\.gz[\\s\\S]*tar -?\\w*x/)",
      "label": "Архив скачивается и распаковывается"
     },
     {
      "check": "D.has(\"RUN\", /tar -?\\w*x[\\s\\S]*rm (-\\w+ )?\\S*tool\\.tar\\.gz/)",
      "label": "Архив удаляется в той же инструкции"
     }
    ]
   },
   {
    "q": "Напишите .dockerignore для проекта на Python.\n\nЧто нужно написать:\nСодержимое файла .dockerignore: пропустить папку .git, папку .venv, файл .env, папки __pycache__ на любой глубине. Каждое правило с новой строки.",
    "lang": "text",
    "starter": "",
    "solution": ".git\n.venv\n.env\n**/__pycache__",
    "method": "Знаки ** означают любую вложенность, включая корень. Файл .env не должен попасть в образ, потому что в нём обычно лежат пароли.",
    "tests": [
     {
      "check": "lines.some(l => /^\\/?\\.git\\/?$/.test(l)) && lines.some(l => /^\\/?\\.venv\\/?$/.test(l))",
      "label": "Пропущены .git и .venv"
     },
     {
      "check": "lines.some(l => /^\\/?\\.env\\*?$/.test(l)) && !lines.includes(\"!.env\")",
      "label": "Пропущен файл с секретами .env"
     },
     {
      "check": "lines.some(l => /^\\*\\*\\/__pycache__(\\/|\\/\\*\\*)?$/.test(l))",
      "label": "Папки __pycache__ пропущены на любой глубине"
     }
    ]
   },
   {
    "q": "Возьмите в сборку только нужное, а всё остальное пропустите.\n\nЧто нужно написать:\nФайл .dockerignore, который пропускает всё, кроме папки src и файлов package.json и package-lock.json.",
    "lang": "text",
    "starter": "",
    "solution": "*\n!src\n!package.json\n!package-lock.json",
    "method": "Побеждает последнее подходящее правило. Поэтому сначала запрещаем всё, потом восклицательным знаком возвращаем нужное.",
    "tests": [
     {
      "check": "lines[0] === \"*\" || lines[0] === \"**\"",
      "label": "Первое правило пропускает всё"
     },
     {
      "check": "lines.some(l => /^!\\/?src(\\/|\\/\\*\\*)?$/.test(l))",
      "label": "Возвращена папка src"
     },
     {
      "check": "lines.includes(\"!package*.json\") || lines.includes(\"!package.json\") && lines.includes(\"!package-lock.json\")",
      "label": "Возвращены оба файла со списками библиотек"
     }
    ]
   },
   {
    "q": "Исправьте установку пакетов: через месяц сборка начала падать с ошибкой 404, потому что список пакетов взят из старого кеша.\n\nЧто нужно написать:\nDockerfile на основе debian:12-slim, где обновление списка, установка curl и git без рекомендуемых пакетов и удаление /var/lib/apt/lists/* выполняются в одной инструкции RUN.",
    "lang": "dockerfile",
    "starter": "FROM debian:12-slim\nRUN apt-get update\nRUN apt-get install -y curl git",
    "solution": "FROM debian:12-slim\nRUN apt-get update \\\n && apt-get install -y --no-install-recommends curl git \\\n && rm -rf /var/lib/apt/lists/*",
    "method": "Когда update и install в одной инструкции, изменение списка пакетов заново выполняет обе команды. Удаление списков уменьшает слой.",
    "tests": [
     {
      "check": "D.count(\"RUN\") === 1 && D.has(\"RUN\", /apt-get update[\\s\\S]*apt-get install/)",
      "label": "Обновление и установка в одной инструкции"
     },
     {
      "check": "D.has(\"RUN\", /--no-install-recommends/) && D.has(\"RUN\", /\\bcurl\\b/) && D.has(\"RUN\", /\\bgit\\b/)",
      "label": "Ставятся curl и git без рекомендуемых пакетов"
     },
     {
      "check": "D.has(\"RUN\", /install[\\s\\S]*rm -rf \\/var\\/lib\\/apt\\/lists/)",
      "label": "Списки пакетов удаляются"
     }
    ]
   },
   {
    "q": "Dockerfile состоит из шагов:\n1. FROM python:3.12-slim\n2. WORKDIR /app\n3. COPY requirements.txt .\n4. RUN pip install -r requirements.txt\n5. COPY . .\n6. RUN python build_assets.py\nВы изменили файл app.py и собираете образ снова.\n\nЧто нужно написать:\nНомера шагов, которые выполнятся заново, через пробел.",
    "lang": "text",
    "starter": "",
    "solution": "5 6",
    "method": "app.py копируется на шаге 5, его содержимое изменилось. Шаг 6 идёт ниже, поэтому тоже выполняется заново. Шаги 1–4 берутся из кеша.",
    "tests": [
     {
      "check": "/^[\\d\\s,;и.]+$/.test(code.trim())",
      "label": "Указаны только номера шагов"
     },
     {
      "check": "!/[1-4]/.test(code)",
      "label": "Установка библиотек взята из кеша"
     },
     {
      "check": "(code.match(/\\d+/g) || []).join(\" \") === \"5 6\"",
      "label": "Найдены все пересобираемые шаги"
     }
    ]
   },
   {
    "q": "Соберите образ с самым свежим базовым образом и полностью без кеша.\n\nЧто нужно написать:\nКоманду сборки образа report:1.0 из текущей папки с двумя флагами: не использовать кеш и проверить новую версию базового образа.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --no-cache --pull -t report:1.0 .",
    "method": "--no-cache заново выполняет инструкции, но базовый образ может взять с диска. --pull проверяет, не обновился ли он в реестре.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.is(\"tag\", \"report:1.0\") && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Собирается report:1.0 из текущей папки"
     },
     {
      "check": "cmd(\"docker build\", c => c.on(\"no-cache\"))",
      "label": "Кеш отключён"
     },
     {
      "check": "cmd(\"docker build\", c => c.on(\"pull\"))",
      "label": "Базовый образ проверяется в реестре"
     }
    ]
   },
   {
    "q": "На диске кончается место. Выясните причину и очистите кеш.\n\nЧто нужно написать:\nДве команды: сначала показать, сколько места занимают образы, контейнеры, тома и кеш; затем удалить весь кеш сборки, включая используемый образами.",
    "lang": "bash",
    "starter": "",
    "solution": "docker system df\ndocker builder prune -a",
    "method": "Очистка кеша безопасна: образы, контейнеры и тома останутся. Только следующая сборка будет дольше.",
    "tests": [
     {
      "check": "cmd(\"docker system df\")",
      "label": "Показано занятое место"
     },
     {
      "check": "cmd(\"docker builder prune\") || cmd(\"docker buildx prune\")",
      "label": "Очищается кеш сборки"
     },
     {
      "check": "cmd(\"docker builder prune\", c => c.on(\"all\")) || cmd(\"docker buildx prune\", c => c.on(\"all\"))",
      "label": "Удаляется весь кеш"
     }
    ]
   },
   {
    "q": "Посмотрите кеш в работе.\n\nЧто сделать:\n1. Возьмите проект hello с Flask из урока про первый Dockerfile.\n2. Соберите образ два раза подряд и засеките время обеих сборок.\n3. Измените текст в app.py и соберите снова.\n4. Добавьте строку в requirements.txt и соберите ещё раз.\n\nРезультат:\nВторая сборка почти мгновенная. После правки кода pip install остаётся CACHED, после правки requirements.txt выполняется заново.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "time docker build -t hello:1 .\ntime docker build -t hello:2 .\n# изменили app.py\ndocker build -t hello:3 .\n# изменили requirements.txt\ndocker build -t hello:4 .",
    "method": "Слово CACHED в выводе показывает, какие шаги взяты готовыми. Первый шаг без этого слова и есть тот, который изменился."
   },
   {
    "q": "Докажите, что удаление файла в отдельном слое не уменьшает образ.\n\nЧто сделать:\n1. Соберите образ big:two с двумя инструкциями RUN: создание файла на 100 МБ командой dd и удаление его командой rm.\n2. Соберите образ big:one, где обе команды в одной инструкции через &&.\n3. Сравните размеры командой docker images big.\n4. Посмотрите docker history big:two.\n\nРезультат:\nbig:two больше примерно на 100 МБ, и в истории виден слой такого размера.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "# Dockerfile.two\n# FROM alpine:3.20\n# RUN dd if=/dev/zero of=/big.bin bs=1M count=100\n# RUN rm /big.bin\ndocker build -f Dockerfile.two -t big:two .\ndocker build -f Dockerfile.one -t big:one .\ndocker images big\ndocker history big:two",
    "method": "Второй слой хранит только пометку об удалении. Сам файл остаётся в слое ниже и занимает место на диске."
   }
  ],
  "quiz": [
   {
    "q": "Какие инструкции создают слои с файлами?",
    "o": [
     "ENV и CMD",
     "Только FROM",
     "RUN, COPY и ADD",
     "LABEL и EXPOSE"
    ],
    "a": 2,
    "e": "Остальные инструкции меняют настройки образа."
   },
   {
    "q": "Файл создан одним RUN и удалён следующим. Что с размером образа?",
    "o": [
     "Файл остаётся в нижнем слое, образ не уменьшится",
     "Образ станет меньше",
     "Сборка завершится ошибкой",
     "Файл перенесётся в том"
    ],
    "a": 0,
    "e": "Слои неизменяемы, удаление лишь добавляет пометку сверху."
   },
   {
    "q": "Изменился слой 3 из 7. Какие слои пересоберутся?",
    "o": [
     "Только 3-й",
     "С 3-го по 7-й",
     "С 1-го по 3-й",
     "Все семь"
    ],
    "a": 1,
    "e": "Все слои ниже изменённого строятся заново."
   },
   {
    "q": "По чему Docker решает, менялась ли инструкция COPY?",
    "o": [
     "По времени изменения файлов",
     "По названию образа",
     "По содержимому файлов",
     "По размеру экрана"
    ],
    "a": 2,
    "e": "Если содержимое прежнее, слой берётся из кеша."
   },
   {
    "q": "Почему сначала копируют package.json, а потом остальной код?",
    "o": [
     "Так требует npm",
     "Чтобы файлы были по алфавиту",
     "Чтобы не ставить библиотеки заново при правке кода",
     "Чтобы скрыть код"
    ],
    "a": 2,
    "e": "Список библиотек меняется редко, код часто."
   },
   {
    "q": "Зачем писать apt-get update и install в одной инструкции?",
    "o": [
     "Чтобы Dockerfile был короче",
     "Иначе Docker выдаст ошибку",
     "Чтобы не использовать устаревший список пакетов из кеша",
     "Чтобы пакеты ставились параллельно"
    ],
    "a": 2,
    "e": "Отдельный слой с update может остаться в кеше на месяцы."
   },
   {
    "q": "Что даёт файл .dockerignore?",
    "o": [
     "Скрывает контейнер из docker ps",
     "Лишние файлы и секреты не попадают в сборку",
     "Запрещает запуск образа",
     "Удаляет файлы с диска"
    ],
    "a": 1,
    "e": "Кроме того, сборка идёт быстрее, а кеш реже сбрасывается."
   },
   {
    "q": "Что значит !README.md в .dockerignore?",
    "o": [
     "Удалить этот файл",
     "Этот файл всё-таки взять",
     "Пропустить этот файл",
     "Это комментарий"
    ],
    "a": 1,
    "e": "Восклицательный знак отменяет предыдущее правило для этого файла."
   },
   {
    "q": "Что показывает docker history?",
    "o": [
     "Список запусков контейнера",
     "Историю терминала",
     "Логи демона",
     "Слои образа, их команды и размеры"
    ],
    "a": 3,
    "e": "С самых больших слоёв начинают уменьшать образ."
   },
   {
    "q": "Что такое образ с именем <none>?",
    "o": [
     "Сломанный образ",
     "Старый образ, чьё имя перешло к новой сборке",
     "Образ с вирусом",
     "Базовый образ"
    ],
    "a": 1,
    "e": "Их удаляет команда docker image prune."
   }
  ]
 },
 {
  "id": "dk-3-5",
  "body": "## Проблема: инструменты попадают в образ\nЧтобы собрать программу, нужны инструменты: компилятор, менеджер пакетов, исходный код. Чтобы **запустить** её, нужен только результат сборки. Но при обычном Dockerfile всё остаётся в образе.\n\nПример на языке Go. Это язык, где исходный код превращают в один готовый файл командой `go build`:\n```dockerfile\nFROM golang:1.23-alpine\nWORKDIR /src\nCOPY . .\nRUN go build -o /server .\nCMD [\"/server\"]\n```\nГотовый файл весит около 10 МБ, а образ — почти 400 МБ, потому что внутри остался весь компилятор. Такой образ долго скачивать, и в нём больше программ, через которые можно взломать контейнер.\n\n## Решение: несколько этапов\n**Многоэтапная сборка** (multi-stage) — это Dockerfile с несколькими `FROM`. Каждый `FROM` начинает новый **этап** с чистого листа. Из предыдущего этапа берут только нужные файлы:\n```dockerfile\nFROM golang:1.23-alpine AS build\nWORKDIR /src\nCOPY go.mod ./\nRUN go mod download\nCOPY . .\nRUN CGO_ENABLED=0 go build -o /server .\n\nFROM alpine:3.20\nCOPY --from=build /server /server\nCMD [\"/server\"]\n```\n- `AS build` даёт этапу имя;\n- `COPY --from=build` копирует файл **из этапа build**, а не с компьютера;\n- в итоговый образ попадает только **последний** этап.\n\nОбраз уменьшается с 400 МБ до 15–20 МБ. Компилятор остался в первом этапе и в итог не вошёл.\n\nПохоже на кухню и зал ресторана: на кухне ножи, кастрюли и очистки, а в зал выносят только готовое блюдо.\n\n> CGO_ENABLED=0 просит Go собрать полностью самостоятельный файл. Тогда он работает в любом Linux, даже в пустом образе.\n\n## Сайт на JavaScript\nСайты на React, Vue и подобных инструментах собирают командой `npm run build`. Она создаёт папку `dist` с обычными файлами HTML, CSS и JS. Чтобы их раздавать, Node.js уже не нужен, достаточно nginx:\n```dockerfile\nFROM node:22-alpine AS build\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:1.27-alpine\nCOPY --from=build /app/dist /usr/share/nginx/html\n```\nОбратите внимание: оба этапа начинаются с **разных** образов. Второй ничего не знает о Node.js, он получил только готовые файлы. Команду запуска писать не нужно, она есть в образе nginx.\n\n## Программа на Python\nPython не превращается в один файл, но и здесь этапы полезны. Некоторым библиотекам для установки нужен компилятор, а для работы он не нужен. Приём — поставить библиотеки в отдельную папку и скопировать её:\n```dockerfile\nFROM python:3.12 AS build\nWORKDIR /app\nRUN python -m venv /venv\nCOPY requirements.txt .\nRUN /venv/bin/pip install --no-cache-dir -r requirements.txt\n\nFROM python:3.12-slim\nWORKDIR /app\nCOPY --from=build /venv /venv\nENV PATH=\"/venv/bin:$PATH\"\nCOPY . .\nCMD [\"python\", \"app.py\"]\n```\n`python -m venv /venv` создаёт **виртуальное окружение** — папку с отдельным набором библиотек. Строка `ENV PATH=...` ставит эту папку первой в списке поиска программ, поэтому команда `python` возьмёт версию оттуда.\n\nПервый этап использует полный образ `python:3.12`, где компилятор есть. Второй — лёгкий `slim`. Версии Python в обоих этапах должны совпадать.\n\n## Откуда ещё можно копировать\nВо `--from` можно указать не только этап, но и любой готовый образ:\n```dockerfile\nCOPY --from=nginx:1.27-alpine /etc/nginx/nginx.conf /nginx.conf\nCOPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv\n```\nВторая строка берёт программу `uv` (быстрый установщик библиотек Python) из её официального образа. Удобно: не нужно ничего скачивать вручную.\n\nВместо имени можно писать номер этапа, начиная с нуля: `--from=0`. Но имена понятнее и не ломаются, когда вы добавите новый этап.\n\n## Этапы для разных задач: --target\nМожно собрать не последний этап, а любой указанный:\n```dockerfile\nFROM python:3.12-slim AS base\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\n\nFROM base AS dev\nRUN pip install --no-cache-dir pytest\nCMD [\"python\", \"app.py\", \"--debug\"]\n\nFROM base AS test\nRUN pip install --no-cache-dir pytest\nCOPY . .\nRUN pytest\n\nFROM base AS prod\nCOPY . .\nUSER nobody\nCMD [\"python\", \"app.py\"]\n```\n```bash\ndocker build --target dev -t app:dev .     # образ для разработки\ndocker build --target test -t app:test .   # запустить тесты\ndocker build --target prod -t app:1.0 .    # образ для сервера\ndocker build -t app:1.0 .                  # без target — последний этап\n```\nЗдесь есть полезный приём: `FROM base AS dev`. Новый этап продолжает **предыдущий этап**, а не образ из реестра. Общая часть написана один раз.\n\nЭтап `test` выполняет `RUN pytest`. Если тесты упадут, команда вернёт ошибку и сборка остановится.\n\n### Лишние этапы пропускаются\nСборщик BuildKit строит только то, что нужно для цели. При сборке `prod` этапы `dev` и `test` **не выполнятся**, ведь `prod` их не использует. Это экономит время, но означает, что тесты нужно запускать отдельной командой.\n\nНезависимые этапы собираются **параллельно**. Например, этапы сайта и сервера:\n```dockerfile\nFROM node:22-alpine AS web\nWORKDIR /web\nCOPY web/ .\nRUN npm ci && npm run build\n\nFROM python:3.12-slim\nWORKDIR /app\nCOPY api/ .\nCOPY --from=web /web/dist ./static\nCMD [\"python\", \"app.py\"]\n```\n\n## Получить файлы, а не образ\nИногда нужен не образ, а сам собранный файл. Флаг `--output` выгружает содержимое этапа в папку компьютера:\n```dockerfile\nFROM scratch AS files\nCOPY --from=build /server /\n```\n```bash\ndocker build --target files --output ./bin .\n# в папке bin появится файл server\n```\n`scratch` — специальное имя пустого образа, в котором нет ничего.\n\n## Чем опасен один этап\nКроме размера, есть безопасность. В одноэтапном образе остаются исходный код, файлы настройки сборки и ключи доступа к закрытым библиотекам. В многоэтапном всё это остаётся в промежуточных этапах и не попадает к тем, кто скачает образ.\n\n## Типичные ошибки\n- Забыли `--from`: `COPY /app/dist ...` ищет файл на компьютере и не находит.\n- Собрали программу в Debian, а запускают в Alpine: `no such file or directory` при запуске. Системные библиотеки разные. Для Go поможет `CGO_ENABLED=0`, для остальных берите одинаковую основу.\n- `ENV` и `WORKDIR` первого этапа не действуют во втором, повторите их. Наследует их только этап вида `FROM base`.\n- Опечатка в имени: Docker решит, что `--from=biuld` — образ из реестра, и сообщит, что не смог его скачать.\n\n## Итоги\n- Каждый `FROM` начинает новый этап, в образ попадает последний.\n- `COPY --from=имя` переносит только нужное.\n- `--target` собирает выбранный этап: для разработки, тестов или сервера.\n- Меньше лишнего в образе — быстрее загрузка и меньше уязвимостей.",
  "tasks": [
   {
    "q": "Уберите компилятор из готового образа.\n\nЧто нужно написать:\nDockerfile из двух этапов. Первый: golang:1.23-alpine с именем build, папка /src, копирование проекта, команда CGO_ENABLED=0 go build -o /server . Второй: alpine:3.20, куда копируется только файл /server, и его запуск.",
    "lang": "dockerfile",
    "starter": "FROM golang:1.23-alpine\nWORKDIR /src\nCOPY . .\nRUN CGO_ENABLED=0 go build -o /server .\nCMD [\"/server\"]",
    "solution": "FROM golang:1.23-alpine AS build\nWORKDIR /src\nCOPY . .\nRUN CGO_ENABLED=0 go build -o /server .\n\nFROM alpine:3.20\nCOPY --from=build /server /server\nCMD [\"/server\"]",
    "method": "В итоговый образ попадает только второй этап: маленький Alpine и один файл. Компилятор остаётся в этапе build.",
    "tests": [
     {
      "check": "D.from.length === 2 && D.from[0].as === \"build\" && /^golang:1\\.23/.test(D.from[0].image)",
      "label": "Два этапа, первый называется build"
     },
     {
      "check": "D.from[1].image === \"alpine:3.20\" && D.last.copy(\"/server\", undefined, \"build\") > 0",
      "label": "Второй этап — alpine:3.20 с файлом из первого"
     },
     {
      "check": "D.stage(\"build\").has(\"RUN\", /go build/) && /\\/server$/.test(D.last.words(\"CMD\") || D.last.words(\"ENTRYPOINT\"))",
      "label": "Программа собирается в первом этапе и запускается во втором"
     }
    ]
   },
   {
    "q": "Упакуйте сайт, который собирается командой npm run build в папку dist.\n\nЧто нужно написать:\nDockerfile из двух этапов. Этап build на node:22-alpine: папка /app, списки библиотек, npm ci, остальной код, npm run build. Второй этап на nginx:1.27-alpine получает папку /app/dist в /usr/share/nginx/html.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM node:22-alpine AS build\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:1.27-alpine\nCOPY --from=build /app/dist /usr/share/nginx/html",
    "method": "Для раздачи готовых файлов Node.js не нужен. Порядок «списки, npm ci, код» сохраняет кеш библиотек.",
    "tests": [
     {
      "check": "D.from[0].image === \"node:22-alpine\" && D.from[0].as === \"build\" && D.stage(0).has(\"RUN\", /npm run build/)",
      "label": "Первый этап собирает сайт"
     },
     {
      "check": "D.stage(0).at(\"COPY\", /package/) < D.stage(0).at(\"RUN\", /npm ci/) && D.stage(0).at(\"RUN\", /npm ci/) < D.stage(0).copy(\".\", \"/app\")",
      "label": "Библиотеки ставятся до копирования кода"
     },
     {
      "check": "D.last.steps[0].arg.startsWith(\"nginx:1.27-alpine\") && D.last.copy(\"/app/dist\", \"/usr/share/nginx/html\", \"build\") > 0",
      "label": "nginx получает готовую папку dist"
     }
    ]
   },
   {
    "q": "Dockerfile содержит этапы dev, test и prod. Соберите образ для разработки.\n\nЧто нужно написать:\nКоманду, которая собирает только этап dev и называет образ app:dev. Контекст — текущая папка.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --target dev -t app:dev .",
    "method": "Флаг --target останавливает сборку на указанном этапе. Без него собирается последний.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.is(\"target\", \"dev\"))",
      "label": "Выбран этап dev"
     },
     {
      "check": "cmd(\"docker build\", c => c.is(\"tag\", \"app:dev\"))",
      "label": "Образ назван app:dev"
     },
     {
      "check": "cmd(\"docker build\", c => c.pos.length === 1 && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Указан контекст"
     }
    ]
   },
   {
    "q": "Сборка падает: \"/app/dist\": not found, хотя первый этап создаёт эту папку.\n\nЧто нужно написать:\nИсправленный Dockerfile, во втором этапе которого папка берётся из этапа build.",
    "lang": "dockerfile",
    "starter": "FROM node:22-alpine AS build\nWORKDIR /app\nCOPY . .\nRUN npm ci && npm run build\n\nFROM nginx:1.27-alpine\nCOPY /app/dist /usr/share/nginx/html",
    "solution": "FROM node:22-alpine AS build\nWORKDIR /app\nCOPY . .\nRUN npm ci && npm run build\n\nFROM nginx:1.27-alpine\nCOPY --from=build /app/dist /usr/share/nginx/html",
    "method": "Без --from инструкция COPY ищет файлы на компьютере, в контексте сборки. А папка dist существует только внутри первого этапа.",
    "tests": [
     {
      "check": "D.from.length === 2",
      "label": "Остались два этапа"
     },
     {
      "check": "D.last.copy(\"/app/dist\", undefined, \"build\") > 0 || D.last.copy(\"/app/dist\", undefined, \"0\") > 0",
      "label": "Файлы берутся из первого этапа"
     },
     {
      "check": "D.last.copy(\"/app/dist\", \"/usr/share/nginx/html\") > 0",
      "label": "Папка назначения не изменилась"
     }
    ]
   },
   {
    "q": "Сделайте общий этап и два его продолжения.\n\nЧто нужно написать:\nDockerfile с тремя этапами. base: python:3.12-slim, папка /app, копирование requirements.txt и установка библиотек. test: продолжает base, копирует код и выполняет pytest во время сборки. prod: продолжает base, копирует код и запускает python app.py. Этап prod — последний.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM python:3.12-slim AS base\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\n\nFROM base AS test\nCOPY . .\nRUN pytest\n\nFROM base AS prod\nCOPY . .\nCMD [\"python\", \"app.py\"]",
    "method": "FROM base продолжает этап из этого же файла: библиотеки и рабочая папка уже на месте. Сборка prod не выполняет test, потому что не зависит от него.",
    "tests": [
     {
      "check": "D.from[0].as === \"base\" && D.stage(\"base\").has(\"RUN\", /pip3? install .*requirements\\.txt/)",
      "label": "Этап base ставит библиотеки"
     },
     {
      "check": "D.from.some(f => f.as === \"test\" && f.image === \"base\") && D.stage(\"test\").copy(\".\", \".\") >= 0 && D.stage(\"test\").has(\"RUN\", /pytest/)",
      "label": "Этап test продолжает base и запускает pytest при сборке"
     },
     {
      "check": "D.from[D.from.length - 1].as === \"prod\" && D.from[D.from.length - 1].image === \"base\" && D.last.copy(\".\", \".\") >= 0 && /python3? app\\.py$/.test(D.last.words(\"CMD\"))",
      "label": "Последний этап prod продолжает base и запускает программу"
     }
    ]
   },
   {
    "q": "Возьмите программу из чужого готового образа.\n\nЧто нужно написать:\nDockerfile на основе python:3.12-slim, который копирует файл /uv из образа ghcr.io/astral-sh/uv:0.9 в /usr/local/bin/uv.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM python:3.12-slim\nCOPY --from=ghcr.io/astral-sh/uv:0.9 /uv /usr/local/bin/uv",
    "method": "Во --from можно указать любой образ из реестра. Docker скачает его и возьмёт только один файл.",
    "tests": [
     {
      "check": "D.from.length === 1 && D.from[0].image === \"python:3.12-slim\"",
      "label": "Основа — python:3.12-slim, этап один"
     },
     {
      "check": "D.copy(\"/uv\", undefined, \"ghcr.io/astral-sh/uv:0.9\") > 0",
      "label": "Файл берётся из образа uv"
     },
     {
      "check": "D.copy(\"/uv\", \"/usr/local/bin/uv\") > 0",
      "label": "Файл попадает в /usr/local/bin/uv"
     }
    ]
   },
   {
    "q": "Выгрузите собранную программу на свой компьютер, не создавая образ.\n\nЧто нужно написать:\nКоманду сборки этапа files из текущей папки, которая сохраняет его содержимое в папку ./bin.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --target files --output ./bin .",
    "method": "Флаг --output (или -o) сохраняет файлы этапа вместо создания образа. Обычно такой этап начинают с FROM scratch, чтобы выгрузились только нужные файлы.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.is(\"target\", \"files\"))",
      "label": "Выбран этап files"
     },
     {
      "check": "cmd(\"docker build\", c => /^(type=local,dest=)?(\\.\\/)?bin\\/?$/.test(c.v(\"output\")))",
      "label": "Результат сохраняется в папку bin"
     },
     {
      "check": "cmd(\"docker build\", c => /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Указан контекст"
     }
    ]
   },
   {
    "q": "Dockerfile содержит этапы: base, test (FROM base), docs (FROM base), prod (FROM base, последний). Вы выполняете docker build -t app . без других флагов.\n\nЧто нужно написать:\nИмена этапов, которые BuildKit действительно выполнит, через пробел.",
    "lang": "text",
    "starter": "",
    "solution": "base prod",
    "method": "Цель по умолчанию — последний этап prod. Он зависит только от base, поэтому test и docs пропускаются.",
    "tests": [
     {
      "check": "/prod/i.test(code)",
      "label": "Последний этап выполняется"
     },
     {
      "check": "!/test|docs/i.test(code)",
      "label": "Этапы test и docs пропущены"
     },
     {
      "check": "(code.toLowerCase().match(/[a-z]+/g) || []).sort().join(\" \") === \"base prod\"",
      "label": "Перечислены все нужные этапы"
     }
    ]
   },
   {
    "q": "Сравните размеры одноэтапного и двухэтапного образов.\n\nЧто сделать:\n1. Создайте файл go.mod со строками «module hello» и «go 1.23».\n2. Создайте main.go с программой, печатающей «Привет»: package main, import \"fmt\", func main() { fmt.Println(\"Привет\") }.\n3. Соберите образ go:big по одноэтапному Dockerfile и go:small по двухэтапному.\n4. Запустите оба и сравните docker images go.\n\nРезультат:\nОба образа печатают «Привет», но go:small меньше в десятки раз.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker build -f Dockerfile.big -t go:big .\ndocker build -f Dockerfile.small -t go:small .\ndocker run --rm go:big\ndocker run --rm go:small\ndocker images go",
    "method": "Компилятор Go занимает сотни мегабайт, а готовая программа всего несколько. Язык Go знать не нужно, программа взята только для сравнения."
   },
   {
    "q": "Запустите тесты во время сборки.\n\nЧто сделать:\n1. Создайте test_math.py с функцией def test_sum(): assert 1 + 1 == 2.\n2. Напишите Dockerfile с этапом test: python:3.12-slim, установка pytest, копирование файлов, RUN pytest.\n3. Соберите этап: docker build --target test --progress=plain .\n4. Испортите тест (напишите == 3) и соберите снова.\n\nРезультат:\nПервая сборка проходит, вторая останавливается на шаге pytest с ошибкой.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "# FROM python:3.12-slim AS test\n# WORKDIR /app\n# RUN pip install --no-cache-dir pytest\n# COPY . .\n# RUN pytest\ndocker build --target test --progress=plain .",
    "method": "pytest возвращает ненулевой код при упавшем тесте, а RUN с ненулевым кодом останавливает сборку. Так не даёт выпустить сломанную версию."
   }
  ],
  "quiz": [
   {
    "q": "Сколько этапов попадает в готовый образ?",
    "o": [
     "Все",
     "Только последний (или выбранный через --target)",
     "Только первый",
     "Два последних"
    ],
    "a": 1,
    "e": "Из остальных берут лишь файлы, указанные в COPY --from."
   },
   {
    "q": "Что начинает новый этап?",
    "o": [
     "Инструкция RUN",
     "Инструкция FROM",
     "Пустая строка",
     "Инструкция STAGE"
    ],
    "a": 1,
    "e": "Каждый FROM начинает сборку с чистого листа."
   },
   {
    "q": "Что делает COPY --from=build /app/dist /site?",
    "o": [
     "Копирует папку с компьютера",
     "Копирует папку из этапа build",
     "Скачивает папку из интернета",
     "Копирует из образа на компьютер"
    ],
    "a": 1,
    "e": "Без --from файлы берутся из контекста сборки."
   },
   {
    "q": "Зачем нужна многоэтапная сборка?",
    "o": [
     "Чтобы инструменты сборки не попадали в готовый образ",
     "Чтобы запускать несколько программ",
     "Чтобы обойтись без FROM",
     "Чтобы хранить данные"
    ],
    "a": 0,
    "e": "Образ становится меньше и безопаснее."
   },
   {
    "q": "Что нужно для раздачи готового сайта React?",
    "o": [
     "Node.js и npm",
     "Компилятор",
     "База данных",
     "Веб-сервер, например nginx"
    ],
    "a": 3,
    "e": "После npm run build остаются обычные файлы HTML, CSS и JS."
   },
   {
    "q": "Что означает FROM base AS dev, если base — имя этапа выше?",
    "o": [
     "Этап dev продолжает этап base",
     "Скачать образ base с Docker Hub",
     "Переименовать base в dev",
     "Ошибка"
    ],
    "a": 0,
    "e": "Так общую часть пишут один раз."
   },
   {
    "q": "Выполнится ли этап test при обычной сборке, если последний этап от него не зависит?",
    "o": [
     "Да, всегда",
     "Да, но после prod",
     "Нет, BuildKit его пропустит",
     "Только в Windows"
    ],
    "a": 2,
    "e": "Тесты запускают отдельно: docker build --target test."
   },
   {
    "q": "Можно ли написать COPY --from=nginx:1.27-alpine?",
    "o": [
     "Нет, только имена этапов",
     "Да, подходит любой образ из реестра",
     "Только если nginx запущен",
     "Только с номером"
    ],
    "a": 1,
    "e": "Docker скачает образ и возьмёт указанный файл."
   },
   {
    "q": "Действует ли ENV первого этапа во втором, если второй начинается с другого образа?",
    "o": [
     "Да",
     "Только для PATH",
     "Нет, нужно повторить",
     "Только если есть --target"
    ],
    "a": 2,
    "e": "Настройки наследует лишь этап, который продолжает другой."
   },
   {
    "q": "Что такое scratch?",
    "o": [
     "Пустой образ, в котором ничего нет",
     "Временная папка",
     "Команда удаления",
     "Версия Ubuntu"
    ],
    "a": 0,
    "e": "С него начинают самые маленькие образы."
   }
  ]
 },
 {
  "id": "dk-3-6",
  "body": "## Почему размер важен\nОбраз скачивают на каждый сервер, при каждом обновлении и в каждой автоматической проверке. Маленький образ:\n- быстрее скачивается и запускается на новом сервере;\n- занимает меньше места в реестре;\n- содержит меньше программ, а значит, меньше уязвимостей.\n\nГлавный выбор — **базовый образ**. Он задаёт нижнюю границу размера.\n\n## Варианты одного образа\nОфициальные образы выпускают в нескольких вариантах. Вот размеры на диске для Python 3.12 (примерные, у вас могут немного отличаться):\n```text\npython:3.12          1.6 ГБ    полный Debian с компилятором\npython:3.12-slim     180 МБ    Debian только с нужным для Python\npython:3.12-alpine    75 МБ    Alpine Linux\n```\nКак выбирать:\n- **полный** — для первого этапа сборки, где нужен компилятор;\n- **slim** — лучший выбор по умолчанию для готового образа;\n- **alpine** — самый маленький, но с особенностями.\n\nВ тегах встречаются и названия версий Debian: `bookworm` — это Debian 12, `trixie` — Debian 13. Тег `python:3.12-slim-bookworm` означает «Python 3.12, облегчённый Debian 12».\n\n## Alpine и его особенности\n**Alpine** — крошечный Linux, около 8 МБ. Он устроен иначе, чем Debian:\n- пакеты ставит `apk`, а не `apt-get`;\n- оболочка `sh`, а `bash` нет;\n- вместо системной библиотеки **glibc** используется **musl**.\n\nПоследнее и создаёт сложности. Системная библиотека — набор базовых функций, которыми пользуются почти все программы. Файл, собранный для glibc, в Alpine не запустится: вы увидите `no such file or directory`, хотя файл на месте.\n\nДля Python многие библиотеки (numpy, psycopg) выпускаются в готовом виде и для glibc, и для musl. Но если готового варианта для musl нет, `pip` начнёт собирать её из исходников: нужен компилятор, а сборка длится минуты. Поэтому для Python чаще берут `slim`.\n\nAlpine хорош для nginx, redis, Go-программ и простых инструментов.\n\n```dockerfile\nFROM alpine:3.20\nRUN apk add --no-cache curl jq\n```\nЕсли компилятор нужен только для установки, в Alpine его ставят временно:\n```dockerfile\nRUN apk add --no-cache --virtual .build-deps gcc musl-dev \\\n && pip install --no-cache-dir somelib \\\n && apk del .build-deps\n```\n`--virtual .build-deps` объединяет пакеты под одним именем, чтобы удалить их разом в той же инструкции.\n\n## Ещё меньше: distroless и scratch\n**Distroless** — образы от Google, в которых есть только нужное для запуска: нет ни оболочки, ни менеджера пакетов.\n```dockerfile\nFROM gcr.io/distroless/static-debian12\nCOPY --from=build /server /server\nUSER nonroot\nENTRYPOINT [\"/server\"]\n```\nВзломщику в таком контейнере нечем воспользоваться. Но и вам не войти внутрь через `sh`: отлаживают вторым контейнером с инструментами.\n\n**scratch** — совсем пустой образ, ноль байт. Подходит для программ из одного самостоятельного файла:\n```dockerfile\nFROM scratch\nCOPY --from=build /server /server\nENTRYPOINT [\"/server\"]\n```\nЧего не хватает в `scratch`: сертификатов для HTTPS, часовых поясов, папки `/tmp`. Сертификаты можно скопировать из этапа сборки:\n```dockerfile\nCOPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/\n```\nВ distroless `static` сертификаты и часовые пояса уже есть, поэтому он удобнее.\n\n## Закрепляем версию\nЧем точнее тег, тем предсказуемее сборка:\n```text\npython                    любая версия когда-нибудь\npython:3                  любая 3.x\npython:3.12-slim          исправления безопасности приходят, версия 3.12 остаётся\npython:3.12.8-slim        ровно эта версия\npython:3.12-slim@sha256:… ровно эти байты\n```\nПоследний вариант — **дайджест**, отпечаток содержимого. Даже если автор перевесит тег, вы получите тот же образ. Узнать дайджест:\n```bash\ndocker images --digests python\ndocker buildx imagetools inspect python:3.12-slim\n```\nХорошая середина — `python:3.12-slim`. Дайджесты берут там, где важна полная повторяемость, и обновляют их автоматически программами вроде Dependabot или Renovate.\n\n> Закрепить версию и забыть — тоже ошибка. Уязвимости находят каждую неделю, поэтому образы нужно регулярно пересобирать с флагом --pull.\n\n## Ищем лишнее\nШаг первый — найти большие слои:\n```bash\ndocker history myapp:1.0\n```\nШаг второй — посмотреть, что занимает место внутри:\n```bash\ndocker run --rm myapp:1.0 du -xh -d 2 / | sort -h | tail\n```\n`du` считает размер папок, `sort -h` сортирует, `tail` оставляет десять самых больших.\n\nЧастые находки:\n- кеш менеджеров пакетов: `pip`, `npm`, `apt`;\n- папка `.git` и тестовые данные, если нет `.dockerignore`;\n- библиотеки для разработки. Для Node.js их пропускает `npm ci --omit=dev`;\n- `chmod -R` или `chown -R` отдельной инструкцией: она создаёт **копию** всех файлов в новом слое. Используйте `COPY --chown`.\n\n## Уменьшаем по шагам\nБыло:\n```dockerfile\nFROM python:3.12\nCOPY . /app\nWORKDIR /app\nRUN apt-get update\nRUN apt-get install -y curl\nRUN pip install -r requirements.txt\nRUN chown -R nobody /app\nUSER nobody\nCMD python app.py\n```\nСтало:\n```dockerfile\nFROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY --chown=nobody . .\nUSER nobody\nCMD [\"python\", \"app.py\"]\n```\nЧто изменилось: облегчённая основа, библиотеки до кода, нет кеша `pip`, нет ненужного `curl`, владелец задан при копировании, команда в форме exec. Образ стал меньше почти в восемь раз.\n\n## Размер на диске и размер загрузки\n`docker images` в новых версиях показывает два числа: `DISK USAGE` — сколько образ занимает у вас, и `CONTENT SIZE` — сколько весят сжатые слои, то есть примерный объём скачивания. Второе обычно в 3–4 раза меньше. В старых версиях столбец один, `SIZE`.\n\nПомните и про общие слои: если пять ваших образов начинаются с одного `python:3.12-slim`, эти 180 МБ хранятся один раз. Поэтому полезно использовать **одну и ту же основу** во всех проектах.\n\n## Когда остановиться\nНе гонитесь за каждым мегабайтом. Разница между 1,6 ГБ и 200 МБ важна. Между 80 и 60 МБ — почти нет, а неудобств Alpine или scratch может добавить много. Разумный порядок:\n- `slim` вместо полного образа;\n- `.dockerignore` и `--no-cache-dir`;\n- многоэтапная сборка, если есть компиляция;\n- и только потом — distroless или scratch, если они подходят.\n\n## Итоги\n- По умолчанию берите `slim`, для сборки — полный образ.\n- Alpine мал, но использует musl: готовые программы для glibc в нём не работают.\n- distroless и scratch — для самостоятельных программ, без оболочки внутри.\n- Точный тег даёт повторяемость, регулярная пересборка — безопасность.",
  "tasks": [
   {
    "q": "Замените тяжёлую основу и уберите лишний кеш.\n\nЧто нужно написать:\nDockerfile, в котором основа — облегчённый Debian-вариант Python 3.12, а pip не сохраняет скачанные архивы. Остальное не меняйте.",
    "lang": "dockerfile",
    "starter": "FROM python:3.12\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .\nCMD [\"python\", \"app.py\"]",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nCMD [\"python\", \"app.py\"]",
    "method": "Вариант slim меньше полного почти в девять раз и при этом использует тот же Debian, поэтому библиотеки работают как прежде.",
    "tests": [
     {
      "check": "/^python:3\\.12(\\.\\d+)?-slim(-\\w+)?$/.test(D.from[0].image)",
      "label": "Основа — python:3.12-slim"
     },
     {
      "check": "D.has(\"RUN\", /pip3? install .*--no-cache-dir/)",
      "label": "pip работает без кеша"
     },
     {
      "check": "D.copy(\"requirements.txt\") < D.at(\"RUN\", /pip/) && D.copy(\".\", \"/app\") > D.at(\"RUN\", /pip/) && D.words(\"CMD\") === \"python app.py\"",
      "label": "Остальные шаги на месте"
     }
    ]
   },
   {
    "q": "Соберите самый маленький образ для самостоятельной программы.\n\nЧто нужно написать:\nDockerfile из двух этапов. Первый: golang:1.23-alpine с именем build, папка /src, копирование проекта, CGO_ENABLED=0 go build -o /server . Второй: пустой образ, файл /server из первого этапа и точка входа /server в форме exec.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM golang:1.23-alpine AS build\nWORKDIR /src\nCOPY . .\nRUN CGO_ENABLED=0 go build -o /server .\n\nFROM scratch\nCOPY --from=build /server /server\nENTRYPOINT [\"/server\"]",
    "method": "В scratch нет оболочки, поэтому форма shell не сработает: выполнять её некому. Нужна форма exec.",
    "tests": [
     {
      "check": "D.stage(0).has(\"RUN\", /CGO_ENABLED=0.*go build/) || D.stage(0).env.CGO_ENABLED === \"0\" && D.stage(0).has(\"RUN\", /go build/)",
      "label": "Программа собирается без внешних библиотек"
     },
     {
      "check": "D.from[1].image === \"scratch\" && D.last.copy(\"/server\", \"/server\", \"build\") > 0",
      "label": "Второй этап — пустой образ с одним файлом"
     },
     {
      "check": "(D.last.exec(\"ENTRYPOINT\") || D.last.exec(\"CMD\") || [])[0] === \"/server\"",
      "label": "Запуск записан в форме exec"
     }
    ]
   },
   {
    "q": "Установите в Alpine две программы без лишних файлов.\n\nЧто нужно написать:\nDockerfile на основе alpine:3.20 с одной инструкцией RUN, которая ставит curl и jq менеджером пакетов Alpine и не сохраняет его кеш.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM alpine:3.20\nRUN apk add --no-cache curl jq",
    "method": "В Alpine нет apt-get, пакеты ставит apk. С флагом --no-cache не нужно ни обновлять список, ни удалять его потом.",
    "tests": [
     {
      "check": "D.from[0].image === \"alpine:3.20\" && D.count(\"RUN\") === 1",
      "label": "Основа alpine:3.20 и одна инструкция RUN"
     },
     {
      "check": "D.has(\"RUN\", /apk add/) && D.has(\"RUN\", /--no-cache/)",
      "label": "Пакеты ставит apk без кеша"
     },
     {
      "check": "D.has(\"RUN\", /\\bcurl\\b/) && D.has(\"RUN\", /\\bjq\\b/)",
      "label": "Ставятся curl и jq"
     }
    ]
   },
   {
    "q": "Файл собран в Debian. В контейнере на Alpine он выдаёт «no such file or directory», хотя команда ls его показывает.\n\nЧто нужно написать:\nНазвание системной библиотеки, которой нет в Alpine, но которая нужна этому файлу.",
    "lang": "text",
    "starter": "",
    "solution": "glibc",
    "method": "В Alpine используется musl. Файл ищет загрузчик от glibc, не находит, и система сообщает «нет такого файла» именно о загрузчике.",
    "tests": [
     {
      "check": "code.trim().split(/\\s+/).length === 1",
      "label": "Ответ — одно слово"
     },
     {
      "check": "!ans(\"musl\")",
      "label": "Это не библиотека самого Alpine"
     },
     {
      "check": "ans(\"glibc\", \"libc6\", \"gnu libc\", \"glib-c\")",
      "label": "Библиотека названа верно"
     }
    ]
   },
   {
    "q": "Инструкция chown -R удваивает размер слоя. Избавьтесь от неё.\n\nЧто нужно написать:\nDockerfile, где файлы сразу копируются с владельцем node, а отдельной инструкции chown нет.",
    "lang": "dockerfile",
    "starter": "FROM node:22-alpine\nWORKDIR /app\nCOPY . .\nRUN chown -R node:node /app\nUSER node\nCMD [\"node\", \"server.js\"]",
    "solution": "FROM node:22-alpine\nWORKDIR /app\nCOPY --chown=node:node . .\nUSER node\nCMD [\"node\", \"server.js\"]",
    "method": "Слой неизменяем, поэтому смена владельца создаёт полную копию файлов в новом слое. COPY --chown сразу кладёт их с нужным владельцем.",
    "tests": [
     {
      "check": "!D.has(\"RUN\", /chown/)",
      "label": "Нет отдельной инструкции chown"
     },
     {
      "check": "D.all(\"COPY\").some(s => /^node(:node)?$/.test(s.flag(\"chown\")))",
      "label": "Владелец задан при копировании"
     },
     {
      "check": "D.user === \"node\"",
      "label": "Программа работает от пользователя node"
     }
    ]
   },
   {
    "q": "Закрепите базовый образ так, чтобы сборка через год использовала ровно те же байты.\n\nЧто нужно написать:\nИнструкцию FROM для python:3.12-slim с дайджестом sha256:abc123 (в жизни он длиннее).",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM python:3.12-slim@sha256:abc123",
    "method": "Дайджест указывает на точное содержимое. Тег при этом оставляют для людей: он показывает, какая это версия.",
    "tests": [
     {
      "check": "D.from[0].image.startsWith(\"python\")",
      "label": "Используется образ python"
     },
     {
      "check": "D.from[0].image.includes(\":3.12-slim\")",
      "label": "Тег сохранён для людей"
     },
     {
      "check": "/@sha256:abc123$/.test(D.from[0].image)",
      "label": "Добавлен дайджест"
     }
    ]
   },
   {
    "q": "Для сервера не нужны библиотеки, которые используются только при разработке.\n\nЧто нужно написать:\nDockerfile на node:22-alpine: папка /app, копирование package.json и package-lock.json, установка npm ci без библиотек для разработки, копирование кода, пользователь node, запуск node server.js.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM node:22-alpine\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci --omit=dev\nCOPY . .\nUSER node\nCMD [\"node\", \"server.js\"]",
    "method": "Флаг --omit=dev пропускает раздел devDependencies: сборщики, тесты, проверку кода. Часто это больше половины папки node_modules.",
    "tests": [
     {
      "check": "D.has(\"RUN\", /npm ci .*--omit[= ]dev/) || D.has(\"RUN\", /npm ci .*--production/)",
      "label": "Ставятся только рабочие библиотеки"
     },
     {
      "check": "D.at(\"COPY\", /package/) < D.at(\"RUN\", /npm ci/) && D.at(\"RUN\", /npm ci/) < D.copy(\".\", \"/app\")",
      "label": "Списки копируются до установки, код — после"
     },
     {
      "check": "D.user === \"node\" && D.words(\"CMD\") === \"node server.js\"",
      "label": "Запуск от пользователя node"
     }
    ]
   },
   {
    "q": "Найдите, что занимает место в образе shop:1.0.\n\nЧто нужно написать:\nДве команды: показать слои образа с размерами; запустить одноразовый контейнер из образа с командой du -sh /app.",
    "lang": "bash",
    "starter": "",
    "solution": "docker history shop:1.0\ndocker run --rm shop:1.0 du -sh /app",
    "method": "history показывает, какая инструкция добавила объём, а du — какая папка его занимает.",
    "tests": [
     {
      "check": "cmd(\"docker history\", c => c.pos[0] === \"shop:1.0\")",
      "label": "Показаны слои образа"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\") && c.pos[0] === \"shop:1.0\")",
      "label": "Контейнер одноразовый"
     },
     {
      "check": "cmd(\"docker run\", c => /^du (-sh|-hs|-s -h|-h -s) \\/app\\/?$/.test(c.args))",
      "label": "Считается размер папки /app"
     }
    ]
   },
   {
    "q": "Сравните варианты образа Python своими глазами.\n\nЧто сделать:\n1. Скачайте python:3.12-slim и python:3.12-alpine (полный образ — по желанию, он больше гигабайта).\n2. Выполните docker images python.\n3. Запустите в каждом cat /etc/os-release.\n4. Попробуйте запустить bash в обоих.\n\nРезультат:\nslim основан на Debian, и bash в нём есть. Alpine меньше, но bash не находит.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker pull python:3.12-slim\ndocker pull python:3.12-alpine\ndocker images python\ndocker run --rm python:3.12-slim cat /etc/os-release\ndocker run --rm python:3.12-alpine cat /etc/os-release\ndocker run --rm -it python:3.12-alpine bash",
    "method": "Последняя команда завершится с кодом 127: такой программы в образе нет. Используйте sh."
   },
   {
    "q": "Уменьшите образ своего проекта.\n\nЧто сделать:\n1. Возьмите любой свой образ и запишите его размер.\n2. Замените основу на slim, добавьте .dockerignore и --no-cache-dir.\n3. Расположите зависимости до кода.\n4. Пересоберите и сравните размер и время повторной сборки.\n\nРезультат:\nОбраз стал меньше в несколько раз, а сборка после правки кода занимает секунды.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker images myapp\ndocker history myapp:old\ndocker build -t myapp:new .\ndocker images myapp",
    "method": "Меняйте по одному пункту и сравнивайте размер после каждого, так видно, что дало наибольший эффект."
   }
  ],
  "quiz": [
   {
    "q": "Какой вариант образа Python разумен по умолчанию?",
    "o": [
     "Полный",
     "slim",
     "latest без уточнений",
     "windowsservercore"
    ],
    "a": 1,
    "e": "Он в несколько раз меньше полного и совместим с готовыми библиотеками."
   },
   {
    "q": "Чем Alpine отличается от Debian?",
    "o": [
     "Только логотипом",
     "Он платный",
     "Системной библиотекой musl и менеджером пакетов apk",
     "В нём нет сети"
    ],
    "a": 2,
    "e": "Из-за musl программы, собранные для glibc, не запускаются."
   },
   {
    "q": "Чего нет в distroless-образах?",
    "o": [
     "Файлов программы",
     "Возможности запуска",
     "Пользователей",
     "Оболочки и менеджера пакетов"
    ],
    "a": 3,
    "e": "Это повышает безопасность, но усложняет отладку."
   },
   {
    "q": "Почему RUN chown -R увеличивает образ?",
    "o": [
     "Скачивает программы",
     "Создаёт копию файлов в новом слое",
     "Отключает сжатие",
     "Это неправда, не увеличивает"
    ],
    "a": 1,
    "e": "Изменение владельца считается изменением файла, а нижний слой неизменяем."
   },
   {
    "q": "Что даёт дайджест @sha256:... в FROM?",
    "o": [
     "Более быструю сеть",
     "Автоматические обновления",
     "Всегда ровно одно и то же содержимое образа",
     "Шифрование образа"
    ],
    "a": 2,
    "e": "Тег автор может перевесить, дайджест — нет."
   },
   {
    "q": "Какая программа ставит пакеты в Alpine?",
    "o": [
     "apt-get",
     "yum",
     "apk",
     "pip"
    ],
    "a": 2,
    "e": "Обычная запись: apk add --no-cache имя."
   },
   {
    "q": "Что пропускает npm ci --omit=dev?",
    "o": [
     "Все библиотеки",
     "Библиотеки, нужные только при разработке",
     "Файл package.json",
     "Проверку версий"
    ],
    "a": 1,
    "e": "На сервере сборщики и тесты не нужны."
   },
   {
    "q": "Почему полезно использовать одну основу во всех проектах?",
    "o": [
     "Так требует лицензия",
     "Иначе контейнеры не видят друг друга",
     "Общие слои хранятся и скачиваются один раз",
     "Это ускоряет процессор"
    ],
    "a": 2,
    "e": "Десять образов на одной основе делят её между собой."
   },
   {
    "q": "Чего не хватает в scratch для запросов по HTTPS?",
    "o": [
     "Порта 443",
     "Браузера",
     "Переменной PATH",
     "Корневых сертификатов"
    ],
    "a": 3,
    "e": "Их копируют из этапа сборки или берут distroless static."
   },
   {
    "q": "Почему закреплённую версию всё равно нужно обновлять?",
    "o": [
     "Она перестанет скачиваться",
     "В старых версиях находят уязвимости",
     "Docker её заблокирует",
     "Она станет больше"
    ],
    "a": 1,
    "e": "Регулярно пересобирайте образы и меняйте версии осознанно."
   }
  ]
 }
]);
