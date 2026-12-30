addLessons("docker", [
 {
  "id": "dk-3-1",
  "body": "## Зачем нужен свой образ\nДо сих пор вы запускали готовые образы: nginx, python, postgres. Но ваша собственная программа на Docker Hub не лежит. Чтобы запустить её в контейнере, нужно собрать **свой образ**.\n\nРецепт сборки пишут в текстовом файле с именем `Dockerfile` (без расширения, с большой буквы D). Docker читает его сверху вниз и выполняет строку за строкой. Каждая строка — это **инструкция** и её аргументы:\n```dockerfile\n# это комментарий\nИНСТРУКЦИЯ аргументы\n```\nИнструкции принято писать заглавными буквами, чтобы они выделялись.\n\nПуть всегда один: **Dockerfile → docker build → образ → docker run → контейнер**.\n\n## Первый пример: свой сайт\nСоздайте папку `mysite` и в ней два файла. Первый — `index.html`:\n```html\n<h1>Привет из моего контейнера!</h1>\n```\nВторой — `Dockerfile`:\n```dockerfile\nFROM nginx:1.27-alpine\nCOPY index.html /usr/share/nginx/html/index.html\n```\nОткройте терминал в папке `mysite` и выполните:\n```bash\ndocker build -t mysite:1.0 .          # собрать образ\ndocker run -d --name site -p 8080:80 mysite:1.0\n```\nНа `http://localhost:8080` откроется ваша страница. Всего две строки рецепта: «возьми готовый nginx» и «положи в него мой файл».\n\n## FROM: с чего начинаем\n`FROM` задаёт **базовый образ**. С него начинается любой Dockerfile. Собирать систему с нуля не нужно: берём образ, где уже есть всё необходимое.\n```dockerfile\nFROM python:3.12-slim\n```\n- для программы на Python — `python:3.12-slim`;\n- для JavaScript на сервере — `node:22-alpine`;\n- для сайта из готовых файлов — `nginx:1.27-alpine`.\n\nВсегда указывайте тег. Запись `FROM python` означает `python:latest`: сегодня это одна версия, через год другая, и сборка неожиданно сломается.\n\n## WORKDIR: рабочая папка\n`WORKDIR` создаёт папку внутри образа и переходит в неё. Все следующие инструкции работают из этой папки, и программа запустится тоже в ней.\n```dockerfile\nWORKDIR /app\n```\nБез `WORKDIR` файлы попадут в корень системы `/` и смешаются с системными. Принято использовать `/app`.\n\n> Не пишите RUN cd /app: каждая инструкция RUN начинается заново, и переход не сохранится. Используйте WORKDIR.\n\n## COPY: файлы внутрь\n`COPY откуда куда` копирует файлы с вашего компьютера в образ:\n```dockerfile\nCOPY app.py .                    # один файл в рабочую папку\nCOPY app.py config.json ./       # несколько файлов, в конце папка со знаком /\nCOPY templates/ ./templates/     # содержимое папки\nCOPY . .                         # всё из папки проекта\n```\nПервая часть — путь на компьютере относительно папки сборки. Вторая — путь в образе. Точка во второй части означает «текущая рабочая папка», то есть `/app` после `WORKDIR /app`.\n\nВажная тонкость: при копировании папки копируется её **содержимое**, а не сама папка. Поэтому `COPY templates/ ./` рассыплет файлы прямо в `/app`.\n\n## RUN: выполнить команду при сборке\n`RUN` запускает команду **во время сборки** и сохраняет результат в образе. Так устанавливают программы и библиотеки:\n```dockerfile\nRUN pip install --no-cache-dir flask\nRUN apt-get update && apt-get install -y curl\n```\nКоманда `pip install` ставит библиотеки Python. Флаг `--no-cache-dir` просит не хранить скачанные архивы, чтобы образ был меньше. Флаг `-y` отвечает «да» на вопросы установщика: при сборке отвечать некому.\n\n## CMD: что запустить\n`CMD` записывает команду, которая выполнится **при запуске контейнера**:\n```dockerfile\nCMD [\"python\", \"app.py\"]\n```\nКоманду пишут списком в квадратных скобках: каждое слово отдельно, в двойных кавычках, через запятую. Одинарные кавычки здесь не работают.\n\nРазница между `RUN` и `CMD` — главный вопрос новичков:\n- `RUN` работает один раз, при **сборке**, на вашем компьютере;\n- `CMD` работает каждый раз при **запуске** контейнера.\n\n`CMD` в файле действует только одна. Если написать несколько, сработает последняя.\n\n## Полный пример: программа на Python\nПапка `hello` с тремя файлами. `app.py`:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.get(\"/\")\ndef home():\n    return \"Привет из контейнера!\"\n\napp.run(host=\"0.0.0.0\", port=5000)\n```\n`requirements.txt` — список библиотек:\n```text\nflask==3.1.0\n```\n`Dockerfile`:\n```dockerfile\nFROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nCMD [\"python\", \"app.py\"]\n```\nРазберём по строкам:\n- взяли образ с Python;\n- создали папку `/app` и перешли в неё;\n- скопировали только список библиотек;\n- установили библиотеки;\n- скопировали остальные файлы;\n- записали команду запуска.\n\nПочему файлы копируются в два приёма? Библиотеки меняются редко, а код часто. При таком порядке Docker не переустанавливает библиотеки после каждой правки кода. Подробно об этом — в уроке про кеш.\n\nОбратите внимание на `host=\"0.0.0.0\"`. С адресом `127.0.0.1` программа приняла бы запросы только изнутри контейнера.\n\n## docker build: сборка\n```bash\ndocker build -t hello:1.0 .\n```\n- `-t hello:1.0` — имя и тег будущего образа;\n- `.` в конце — **контекст сборки**, папка, файлы которой доступны инструкции `COPY`. Точка означает текущую папку.\n\nТочку в конце забывают чаще всего. Без неё Docker отвечает, что команде нужен один аргумент.\n\nДругие полезные варианты:\n```bash\ndocker build -t hello:1.0 -t hello:latest .        # сразу два тега\ndocker build -f docker/Dockerfile.dev -t hello:dev .   # файл рецепта с другим именем\ndocker build --no-cache -t hello:1.0 .             # собрать заново, без кеша\ndocker build --progress=plain -t hello:1.0 .       # показать весь вывод команд\n```\n\n### Контекст сборки\n`COPY` видит только файлы внутри контекста. Строка `COPY ../secret.txt .` не сработает: выйти за пределы папки нельзя. Поэтому `Dockerfile` обычно кладут в корень проекта и собирают оттуда.\n\n## Обновление программы\nОбраз неизменяем. Поправили код — собрали новый образ и пересоздали контейнер:\n```bash\ndocker build -t hello:1.1 .\ndocker rm -f hello\ndocker run -d --name hello -p 5000:5000 hello:1.1\n```\nСтарый образ `hello:1.0` остался, и к нему можно вернуться в любой момент.\n\n## Типичные ошибки\n- `failed to read dockerfile: open Dockerfile: no such file` — вы не в той папке или файл назван `Dockerfile.txt`. Windows часто скрывает расширение.\n- `\"/app.py\": not found` — файла нет в контексте сборки, проверьте имя и папку.\n- `pip: command not found` — базовый образ без Python.\n- Правка кода не видна — забыли пересобрать образ или пересоздать контейнер.\n- Программа работает, но сайт не открывается — она слушает `127.0.0.1` или забыт флаг `-p`.\n\n## Итоги\n- `FROM` — основа, `WORKDIR` — папка, `COPY` — файлы, `RUN` — команда при сборке, `CMD` — команда при запуске.\n- `docker build -t имя:тег .` собирает образ, точка в конце обязательна.\n- После правки кода нужны новая сборка и новый контейнер.",
  "tasks": [
   {
    "q": "Соберите рецепт для сайта из одной страницы.\n\nЧто нужно написать:\nDockerfile на основе nginx:1.27-alpine, который копирует файл index.html в папку сайта /usr/share/nginx/html/.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM nginx:1.27-alpine\nCOPY index.html /usr/share/nginx/html/",
    "method": "Базовый образ уже умеет запускать nginx, поэтому CMD писать не нужно: команда запуска достаётся от него.",
    "tests": [
     {
      "check": "D.from[0].image === \"nginx:1.27-alpine\"",
      "label": "Взят образ nginx:1.27-alpine"
     },
     {
      "check": "D.has(\"COPY\", /index\\.html|^\\.\\/? /)",
      "label": "Файл index.html копируется"
     },
     {
      "check": "D.copy(\"index.html\", \"/usr/share/nginx/html/index.html\") > 0",
      "label": "Файл попадает в папку сайта nginx"
     }
    ]
   },
   {
    "q": "Напишите рецепт для программы, которая состоит из одного файла main.py и не использует библиотек.\n\nЧто нужно написать:\nDockerfile: образ python:3.12-slim, рабочая папка /app, копирование main.py в неё, запуск python main.py. Команду запуска запишите списком в квадратных скобках.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY main.py .\nCMD [\"python\", \"main.py\"]",
    "method": "Четыре инструкции — минимум для своей программы. Точка в COPY означает рабочую папку /app.",
    "tests": [
     {
      "check": "D.from[0].image === \"python:3.12-slim\" && D.workdir === \"/app\"",
      "label": "Образ python:3.12-slim и рабочая папка /app"
     },
     {
      "check": "D.copy(\"main.py\", \"/app/main.py\") > 0 || D.copy(\".\", \"/app\") > 0",
      "label": "Файл main.py копируется в /app"
     },
     {
      "check": "(D.exec(\"CMD\") || []).join(\" \").replace(\"python3\", \"python\").replace(\"/app/\", \"\") === \"python main.py\"",
      "label": "Контейнер запускает python main.py"
     }
    ]
   },
   {
    "q": "Соберите образ из текущей папки.\n\nЧто нужно написать:\nКоманду, которая собирает образ с именем shop и тегом 1.0. Файл Dockerfile лежит в текущей папке.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build -t shop:1.0 .",
    "method": "Флаг -t задаёт имя и тег. Точка в конце — контекст сборки, без неё команда не выполнится.",
    "tests": [
     {
      "check": "cmd(\"docker build\") || cmd(\"docker buildx build\")",
      "label": "Используется docker build"
     },
     {
      "check": "cmds.some(c => c.vals(\"tag\").includes(\"shop:1.0\"))",
      "label": "Образ назван shop:1.0"
     },
     {
      "check": "cmds.some(c => c.pos.length === 1 && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Указан контекст — текущая папка"
     }
    ]
   },
   {
    "q": "Программа использует библиотеки из файла requirements.txt. Дополните рецепт.\n\nЧто нужно написать:\nDockerfile, где между WORKDIR и копированием остальных файлов добавлены две инструкции: скопировать requirements.txt и установить библиотеки командой pip install --no-cache-dir -r requirements.txt.",
    "lang": "dockerfile",
    "starter": "FROM python:3.12-slim\nWORKDIR /app\n\nCOPY . .\nCMD [\"python\", \"app.py\"]",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nCMD [\"python\", \"app.py\"]",
    "method": "Сначала копируем только список библиотек и ставим их, потом весь код. Так после правки кода библиотеки не ставятся заново.",
    "tests": [
     {
      "check": "D.copy(\"requirements.txt\", \"/app/requirements.txt\") > 0",
      "label": "requirements.txt копируется отдельно"
     },
     {
      "check": "D.has(\"RUN\", /pip3? install .*--no-cache-dir.*-r \\S*requirements\\.txt|pip3? install .*-r \\S*requirements\\.txt.*--no-cache-dir/)",
      "label": "Библиотеки ставятся через pip без лишнего кеша"
     },
     {
      "check": "D.copy(\"requirements.txt\") < D.at(\"RUN\", /pip/) && D.at(\"RUN\", /pip/) < D.copy(\".\", \"/app\")",
      "label": "Порядок: список, установка, остальной код"
     }
    ]
   },
   {
    "q": "Найдите и исправьте ошибки в рецепте.\n\nЧто нужно написать:\nИсправленный Dockerfile. Папка /app должна стать рабочей для всех инструкций, а сервер должен запускаться при старте контейнера, а не во время сборки.",
    "lang": "dockerfile",
    "starter": "FROM python:3.12-slim\nRUN mkdir /app\nRUN cd /app\nCOPY server.py .\nRUN python server.py",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY server.py .\nCMD [\"python\", \"server.py\"]",
    "method": "RUN cd не сохраняется между инструкциями, для этого есть WORKDIR. RUN python server.py запустил бы сервер во время сборки, и она бы никогда не закончилась.",
    "tests": [
     {
      "check": "D.workdir === \"/app\" && !D.has(\"RUN\", /cd \\/app\\s*$/)",
      "label": "Рабочая папка задана инструкцией WORKDIR"
     },
     {
      "check": "!D.has(\"RUN\", /server\\.py/)",
      "label": "Сервер не запускается во время сборки"
     },
     {
      "check": "/python3? (\\/app\\/)?server\\.py$/.test(D.words(\"CMD\")) && D.at(\"WORKDIR\") < D.copy(\"server.py\")",
      "label": "Сервер запускается при старте контейнера"
     }
    ]
   },
   {
    "q": "Поставьте программу curl в образ Alpine и сделайте её командой по умолчанию.\n\nЧто нужно написать:\nDockerfile на основе alpine:3.20: установите curl командой apk add --no-cache curl, а при запуске контейнера выполняйте curl --version.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM alpine:3.20\nRUN apk add --no-cache curl\nCMD [\"curl\", \"--version\"]",
    "method": "В Alpine программы ставит менеджер пакетов apk. Флаг --no-cache не оставляет в образе список пакетов.",
    "tests": [
     {
      "check": "D.from[0].image === \"alpine:3.20\"",
      "label": "Взят образ alpine:3.20"
     },
     {
      "check": "D.has(\"RUN\", /apk add .*curl/) && D.has(\"RUN\", /--no-cache/)",
      "label": "curl ставится при сборке"
     },
     {
      "check": "D.words(\"CMD\") === \"curl --version\"",
      "label": "При запуске выполняется curl --version"
     }
    ]
   },
   {
    "q": "Вы исправили код. Выпустите новую версию и замените работающий контейнер.\n\nЧто нужно написать:\nТри команды: собрать образ hello:1.1 из текущей папки; принудительно удалить контейнер hello; запустить новый контейнер hello в фоне, порт 5000 на 5000, из образа hello:1.1.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build -t hello:1.1 .\ndocker rm -f hello\ndocker run -d --name hello -p 5000:5000 hello:1.1",
    "method": "Контейнер не обновляется сам: он создан из старого образа. Сборку делаем первой, чтобы сайт простаивал как можно меньше.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.vals(\"tag\").includes(\"hello:1.1\") && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Собран образ hello:1.1"
     },
     {
      "check": "order(at(\"docker build\"), Math.max(at(\"docker rm\", c => c.pos.includes(\"hello\")), -1), at(\"docker run\"))",
      "label": "Старый контейнер удалён перед запуском нового"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"hello\") && c.port(5000, 5000) && c.pos[0] === \"hello:1.1\")",
      "label": "Новый контейнер запущен правильно"
     }
    ]
   },
   {
    "q": "Рецепт для разработки лежит в отдельном файле docker/Dockerfile.dev, а контекст — текущая папка.\n\nЧто нужно написать:\nКоманду сборки образа hello:dev с этим файлом, без использования кеша.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --no-cache -f docker/Dockerfile.dev -t hello:dev .",
    "method": "Флаг -f указывает файл рецепта, а точка по-прежнему задаёт папку, из которой COPY берёт файлы.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => /^(\\.\\/)?docker\\/Dockerfile\\.dev$/.test(c.v(\"file\")))",
      "label": "Указан файл docker/Dockerfile.dev"
     },
     {
      "check": "cmd(\"docker build\", c => c.is(\"tag\", \"hello:dev\") && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Образ назван hello:dev, контекст — текущая папка"
     },
     {
      "check": "cmd(\"docker build\", c => c.on(\"no-cache\"))",
      "label": "Кеш отключён"
     }
    ]
   },
   {
    "q": "Соберите и запустите свой первый образ с сайтом.\n\nЧто сделать:\n1. Создайте папку mysite с файлом index.html.\n2. Создайте Dockerfile из двух строк: FROM и COPY.\n3. Соберите образ mysite:1.0.\n4. Запустите контейнер на порту 8080 и откройте страницу.\n5. Измените текст, соберите mysite:1.1 и замените контейнер.\n\nРезультат:\nВ браузере виден новый текст, а docker images показывает оба образа.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker build -t mysite:1.0 .\ndocker run -d --name site -p 8080:80 mysite:1.0\n# изменили index.html\ndocker build -t mysite:1.1 .\ndocker rm -f site\ndocker run -d --name site -p 8080:80 mysite:1.1\ndocker images mysite",
    "method": "Если видите старый текст, обновите страницу сочетанием Ctrl+F5: браузер мог запомнить прежнюю версию."
   },
   {
    "q": "Соберите образ программы на Python с библиотекой Flask.\n\nЧто сделать:\n1. Создайте app.py, requirements.txt и Dockerfile из примера в уроке.\n2. Соберите образ hello:1.0.\n3. Запустите контейнер с портом 5000 и откройте http://localhost:5000.\n4. Поменяйте host на 127.0.0.1, пересоберите и проверьте ещё раз.\n\nРезультат:\nС адресом 0.0.0.0 страница открывается, с 127.0.0.1 — нет, хотя контейнер работает.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker build -t hello:1.0 .\ndocker run -d --name hello -p 5000:5000 hello:1.0\ndocker logs hello",
    "method": "Адрес 127.0.0.1 внутри контейнера виден только самому контейнеру. Это одна из самых частых ошибок при упаковке программ."
   }
  ],
  "quiz": [
   {
    "q": "Какая инструкция задаёт базовый образ?",
    "o": [
     "BASE",
     "IMAGE",
     "FROM",
     "START"
    ],
    "a": 2,
    "e": "С FROM начинается любой Dockerfile."
   },
   {
    "q": "Чем RUN отличается от CMD?",
    "o": [
     "RUN работает при сборке, CMD — при запуске контейнера",
     "Ничем",
     "RUN работает при запуске, CMD — при сборке",
     "CMD ставит библиотеки"
    ],
    "a": 0,
    "e": "Результат RUN сохраняется в образе, а CMD только записывает команду на будущее."
   },
   {
    "q": "Что означает точка в docker build -t app .?",
    "o": [
     "Конец предложения",
     "Папку, файлы которой доступны сборке",
     "Имя образа",
     "Все образы сразу"
    ],
    "a": 1,
    "e": "Это контекст сборки, в данном случае текущая папка."
   },
   {
    "q": "Почему RUN cd /app не помогает?",
    "o": [
     "cd нет в Linux",
     "Папка всегда называется иначе",
     "Переход не сохраняется до следующей инструкции",
     "Нужен пробел"
    ],
    "a": 2,
    "e": "Каждая инструкция RUN начинается заново. Папку задаёт WORKDIR."
   },
   {
    "q": "Что сделает COPY app.py . после WORKDIR /app?",
    "o": [
     "Положит файл в корень /",
     "Скопирует файл из образа на компьютер",
     "Положит файл в /app/app.py",
     "Удалит файл"
    ],
    "a": 2,
    "e": "Точка во второй части — это рабочая папка в образе."
   },
   {
    "q": "Вы изменили код, но в контейнере старая версия. Что нужно?",
    "o": [
     "Нажать Ctrl+C",
     "docker restart",
     "Пересобрать образ и создать новый контейнер",
     "docker pull"
    ],
    "a": 2,
    "e": "Перезапуск запускает тот же контейнер из того же старого образа."
   },
   {
    "q": "Сколько инструкций CMD действует в файле?",
    "o": [
     "Все по очереди",
     "Только последняя",
     "Только первая",
     "Ни одной"
    ],
    "a": 1,
    "e": "Предыдущие CMD просто перекрываются."
   },
   {
    "q": "Почему плохо писать FROM python без тега?",
    "o": [
     "Docker выдаст ошибку",
     "Версия может неожиданно измениться",
     "Образ будет платным",
     "Не будет работать COPY"
    ],
    "a": 1,
    "e": "Без тега берётся latest, а он со временем указывает на другую версию."
   },
   {
    "q": "Как правильно записать команду запуска?",
    "o": [
     "CMD ['python', 'app.py']",
     "CMD {python app.py}",
     "CMD [\"python\" \"app.py\"]",
     "CMD [\"python\", \"app.py\"]"
    ],
    "a": 3,
    "e": "Это список JSON: двойные кавычки и запятые обязательны."
   },
   {
    "q": "Можно ли написать COPY ../data.txt . ?",
    "o": [
     "Да, всегда",
     "Нет, файл вне контекста сборки недоступен",
     "Да, если добавить sudo",
     "Да, но только в Windows"
    ],
    "a": 1,
    "e": "COPY видит только файлы внутри папки контекста."
   }
  ]
 },
 {
  "id": "dk-3-2",
  "body": "## Что вы уже умеете\nПяти инструкций из прошлого урока хватает, чтобы собрать рабочий образ. Остальные делают его удобным и безопасным: задают настройки, описывают порты, убирают права администратора, проверяют здоровье программы.\n\n## ENV: переменные окружения\n`ENV` записывает переменную, которая видна и при сборке, и в работающем контейнере:\n```dockerfile\nENV PYTHONUNBUFFERED=1\nENV APP_PORT=8000 APP_ENV=production     # несколько в одной строке\nENV GREETING=\"Привет, мир\"               # с пробелами — в кавычках\n```\nПри запуске значение можно заменить флагом `-e`:\n```bash\ndocker run -e APP_ENV=test myapp:1.0\n```\nТо есть `ENV` задаёт **значение по умолчанию**.\n\nДля Python-программ полезны две переменные: `PYTHONUNBUFFERED=1` (логи появляются сразу) и `PYTHONDONTWRITEBYTECODE=1` (не создавать файлы `.pyc`).\n\n> Никогда не пишите в ENV пароли и ключи. Их увидит любой, у кого есть образ: достаточно выполнить docker history или docker inspect.\n\n## ARG: параметры сборки\n`ARG` — переменная, которая существует **только во время сборки**:\n```dockerfile\nARG APP_VERSION=dev\nRUN echo \"Сборка версии $APP_VERSION\" > /version.txt\n```\n```bash\ndocker build --build-arg APP_VERSION=1.4 -t myapp:1.4 .\n```\nВ работающем контейнере `APP_VERSION` уже нет. Если значение нужно и там, передайте его в `ENV`:\n```dockerfile\nARG APP_VERSION=dev\nENV APP_VERSION=$APP_VERSION\n```\n\n### ARG перед FROM\nТолько `ARG` может стоять до `FROM`. Так версию базового образа делают параметром:\n```dockerfile\nARG PYTHON_VERSION=3.12\nFROM python:${PYTHON_VERSION}-slim\n```\n```bash\ndocker build --build-arg PYTHON_VERSION=3.13 -t myapp:py313 .\n```\nТакой `ARG` виден только в строке `FROM`. Чтобы использовать его ниже, повторите `ARG PYTHON_VERSION` после `FROM`.\n\nПароли в `ARG` передавать тоже нельзя, они остаются в истории образа. Для секретов есть особый способ, о нём урок про BuildKit.\n\n## EXPOSE: документация порта\n```dockerfile\nEXPOSE 8000\n```\n`EXPOSE` сообщает: программа внутри слушает порт 8000. Сам порт он **не открывает**, для этого по-прежнему нужен `-p`. Это подсказка для людей и инструментов. Есть и практическая польза: `docker run -P` (большая буква) откроет все описанные порты на случайных портах компьютера.\n\n## LABEL: метки образа\n```dockerfile\nLABEL org.opencontainers.image.title=\"Магазин\"\nLABEL org.opencontainers.image.version=\"1.4\"\nLABEL org.opencontainers.image.source=\"https://github.com/anna/shop\"\n```\nМетки — это справочные пары «ключ=значение». Имена, начинающиеся с `org.opencontainers.image`, общеприняты. Прочитать метки: `docker inspect -f \"{{json .Config.Labels}}\" shop:1.4`.\n\n## USER: не работать администратором\nПо умолчанию программа в контейнере работает от `root`. Если злоумышленник взломает её, он получит права администратора внутри контейнера. Создайте обычного пользователя и переключитесь на него:\n```dockerfile\nFROM python:3.12-slim\nWORKDIR /app\nCOPY . .\nRUN useradd --create-home appuser\nUSER appuser\nCMD [\"python\", \"app.py\"]\n```\nВсе инструкции после `USER` и сама программа работают от этого пользователя. Поэтому установку программ (`apt-get install`) делают **до** `USER`.\n\nВ Alpine команда другая:\n```dockerfile\nRUN adduser -D appuser\nUSER appuser\n```\nВ некоторых образах пользователь уже есть: в `node` — `node`, в `nginx` — `nginx`.\n\n### Права на файлы\nФайлы после `COPY` принадлежат `root`, даже если выше стоит `USER`. Программа сможет их читать, но не менять. Если ей нужно писать в папку, передайте владельца:\n```dockerfile\nCOPY --chown=appuser:appuser . .\nRUN mkdir /app/data && chown appuser /app/data\n```\nЕщё полезен флаг `--chmod`, он сразу задаёт права: `COPY --chmod=755 start.sh /start.sh`.\n\n## COPY и ADD\n`ADD` похож на `COPY`, но умеет больше: распаковывает архивы `.tar.gz` с компьютера и скачивает файлы по ссылке.\n```dockerfile\nADD app.tar.gz /app/                     # распакует архив\nADD https://example.com/data.json /app/  # скачает файл\n```\nПравило простое: для обычных файлов всегда `COPY`. Он предсказуем: что написали, то и скопировалось. `ADD` берите, только когда нужна распаковка или загрузка. Для загрузки можно проверить контрольную сумму: `ADD --checksum=sha256:... ссылка путь`.\n\n## VOLUME: папка для данных\n```dockerfile\nVOLUME /data\n```\nИнструкция говорит: в `/data` лежат данные, которые должны жить дольше контейнера. Если при запуске не указать том, Docker создаст безымянный. На практике в своих образах `VOLUME` пишут редко: удобнее явно подключать том при запуске. Но в образах баз данных он встречается всегда.\n\nОсторожно: всё, что вы запишете в эту папку инструкциями **после** `VOLUME`, может не попасть в образ.\n\n## HEALTHCHECK: программа жива?\nПроцесс может работать, но не отвечать на запросы. `HEALTHCHECK` учит Docker проверять это:\n```dockerfile\nHEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \\\n  CMD curl -f http://localhost:8000/health || exit 1\n```\n- `--interval` — как часто проверять;\n- `--timeout` — сколько ждать ответа;\n- `--start-period` — сколько времени дать на запуск, неудачи в это время не считаются;\n- `--retries` — после скольких неудач подряд считать программу больной.\n\nКоманда должна вернуть 0 (здоров) или 1 (болен). Флаг `-f` у `curl` превращает ошибку сервера в ненулевой код. В `docker ps` появится `(healthy)` или `(unhealthy)`.\n\nПроверка выполняется **внутри** контейнера, поэтому `curl` должен быть в образе. В `python:3.12-slim` его нет, можно обойтись самим Python:\n```dockerfile\nHEALTHCHECK CMD [\"python\", \"-c\", \"import urllib.request; urllib.request.urlopen('http://localhost:8000/health')\"]\n```\nВ Alpine есть `wget`: `CMD wget -q --spider http://localhost/ || exit 1`.\n\n> Сам Docker не перезапускает больной контейнер, он только показывает статус. Статус используют Compose и системы оркестрации.\n\n## Редкие инструкции\n- `STOPSIGNAL SIGQUIT` — каким сигналом останавливать контейнер. Так делает образ nginx, чтобы дослушать текущих посетителей.\n- `SHELL [\"/bin/bash\", \"-c\"]` — какой оболочкой выполнять `RUN`. Нужна, когда не хватает возможностей `sh`.\n- `ONBUILD COPY . /app` — отложенная инструкция: сработает, когда кто-то возьмёт ваш образ в свой `FROM`. Путает людей, поэтому встречается редко.\n\n## Несколько команд сразу: heredoc\nДлинные цепочки `RUN` раньше писали через `&&` и `\\`. Сейчас можно короче:\n```dockerfile\n# syntax=docker/dockerfile:1\nFROM debian:12-slim\nRUN <<EOF\nset -e\napt-get update\napt-get install -y --no-install-recommends curl\nrm -rf /var/lib/apt/lists/*\nEOF\n```\nВсё между `<<EOF` и `EOF` — один скрипт. Строка `set -e` обязательна: без неё сборка продолжится, даже если команда в середине упала.\n\nПервая строка `# syntax=docker/dockerfile:1` просит Docker взять свежую версию языка Dockerfile. Она должна быть самой первой в файле.\n\nТак же создают небольшие файлы:\n```dockerfile\nCOPY <<EOF /etc/motd\nДобро пожаловать!\nEOF\n```\n\n## Собираем вместе\n```dockerfile\n# syntax=docker/dockerfile:1\nARG PYTHON_VERSION=3.12\nFROM python:${PYTHON_VERSION}-slim\nLABEL org.opencontainers.image.title=\"hello\"\nENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN useradd --create-home appuser\nUSER appuser\nEXPOSE 5000\nHEALTHCHECK --interval=30s --timeout=3s CMD [\"python\", \"-c\", \"import urllib.request; urllib.request.urlopen('http://localhost:5000/')\"]\nCMD [\"python\", \"app.py\"]\n```\n\n## Итоги\n- `ENV` живёт в контейнере, `ARG` — только при сборке. Секретам не место ни там, ни там.\n- `EXPOSE` описывает порт, открывает его `-p`.\n- `USER` снижает права, ставьте его после установки программ.\n- `HEALTHCHECK` показывает, отвечает ли программа.",
  "tasks": [
   {
    "q": "Задайте программе настройки по умолчанию.\n\nЧто нужно написать:\nDockerfile: образ python:3.12-slim, переменные окружения PYTHONUNBUFFERED со значением 1 и APP_ENV со значением production, рабочая папка /app, копирование всех файлов, запуск python app.py.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM python:3.12-slim\nENV PYTHONUNBUFFERED=1 APP_ENV=production\nWORKDIR /app\nCOPY . .\nCMD [\"python\", \"app.py\"]",
    "method": "Обе переменные будут в контейнере по умолчанию, а при запуске их можно заменить флагом -e.",
    "tests": [
     {
      "check": "D.env.PYTHONUNBUFFERED === \"1\"",
      "label": "Задана PYTHONUNBUFFERED=1"
     },
     {
      "check": "D.env.APP_ENV === \"production\"",
      "label": "Задана APP_ENV=production"
     },
     {
      "check": "D.from[0].image === \"python:3.12-slim\" && D.workdir === \"/app\" && D.copy(\".\", \"/app\") > 0 && /python3? app\\.py/.test(D.words(\"CMD\"))",
      "label": "Остальной рецепт на месте"
     }
    ]
   },
   {
    "q": "Сделайте версию Node.js параметром сборки.\n\nЧто нужно написать:\nНачало Dockerfile из двух строк: параметр NODE_VERSION со значением по умолчанию 22 и базовый образ node с этой версией и окончанием -alpine.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "ARG NODE_VERSION=22\nFROM node:${NODE_VERSION}-alpine",
    "method": "ARG — единственная инструкция, которой разрешено стоять до FROM. Другую версию подставит docker build --build-arg NODE_VERSION=20.",
    "tests": [
     {
      "check": "D.args.NODE_VERSION === \"22\"",
      "label": "Параметр NODE_VERSION равен 22"
     },
     {
      "check": "D.at(\"ARG\", /NODE_VERSION/) < D.at(\"FROM\")",
      "label": "Параметр объявлен до FROM"
     },
     {
      "check": "/^node:(\\$\\{NODE_VERSION\\}|\\$NODE_VERSION)-alpine$/.test(D.from[0].image)",
      "label": "Образ собирается из параметра"
     }
    ]
   },
   {
    "q": "Программа не должна работать с правами администратора.\n\nЧто нужно написать:\nИсправленный Dockerfile: создайте пользователя appuser командой useradd и запускайте программу от его имени. Установка curl должна по-прежнему выполняться от root.",
    "lang": "dockerfile",
    "starter": "FROM python:3.12-slim\nRUN apt-get update && apt-get install -y curl\nWORKDIR /app\nCOPY . .\nCMD [\"python\", \"app.py\"]",
    "solution": "FROM python:3.12-slim\nRUN apt-get update && apt-get install -y curl\nWORKDIR /app\nCOPY . .\nRUN useradd --create-home appuser\nUSER appuser\nCMD [\"python\", \"app.py\"]",
    "method": "Инструкция USER действует на всё, что ниже. Если поставить её до apt-get, установка сломается: обычному пользователю нельзя ставить пакеты.",
    "tests": [
     {
      "check": "D.has(\"RUN\", /(useradd|adduser)\\b.*\\bappuser/)",
      "label": "Пользователь appuser создаётся"
     },
     {
      "check": "D.user === \"appuser\"",
      "label": "Программа работает от appuser"
     },
     {
      "check": "D.at(\"RUN\", /apt-get install/) < D.at(\"USER\", \"appuser\") && D.at(\"RUN\", /(useradd|adduser)/) < D.at(\"USER\", \"appuser\")",
      "label": "Порядок: установка, создание, переключение"
     }
    ]
   },
   {
    "q": "Передайте номер версии при сборке.\n\nЧто нужно написать:\nКоманду сборки образа shop:2.0 из текущей папки, которая передаёт параметр APP_VERSION со значением 2.0.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --build-arg APP_VERSION=2.0 -t shop:2.0 .",
    "method": "Флаг --build-arg заменяет значение инструкции ARG. Если в Dockerfile нет такого ARG, Docker предупредит, что параметр не использован.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.is(\"tag\", \"shop:2.0\") && /^\\.\\/?$/.test(c.pos[0]))",
      "label": "Собирается shop:2.0 из текущей папки"
     },
     {
      "check": "cmd(\"docker build\", c => c.on(\"build-arg\"))",
      "label": "Используется параметр сборки"
     },
     {
      "check": "cmd(\"docker build\", c => c.vals(\"build-arg\").includes(\"APP_VERSION=2.0\"))",
      "label": "APP_VERSION равен 2.0"
     }
    ]
   },
   {
    "q": "Добавьте проверку здоровья сайту на nginx в Alpine.\n\nЧто нужно написать:\nDockerfile на основе nginx:1.27-alpine с одной инструкцией HEALTHCHECK: проверять раз в 15 секунд, ждать ответа 3 секунды, команда проверки — wget -q --spider http://localhost/ || exit 1.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM nginx:1.27-alpine\nHEALTHCHECK --interval=15s --timeout=3s CMD wget -q --spider http://localhost/ || exit 1",
    "method": "Флаг --spider просит wget только проверить адрес, не сохраняя страницу. Код 1 сообщает Docker, что проверка не прошла.",
    "tests": [
     {
      "check": "D.has(\"HEALTHCHECK\", /^CMD /)",
      "label": "Есть инструкция HEALTHCHECK с командой"
     },
     {
      "check": "D.all(\"HEALTHCHECK\").some(s => s.flag(\"interval\") === \"15s\" && s.flag(\"timeout\") === \"3s\")",
      "label": "Интервал 15 секунд, ожидание 3 секунды"
     },
     {
      "check": "D.has(\"HEALTHCHECK\", /wget .*--spider.* http:\\/\\/(localhost|127\\.0\\.0\\.1)(:80)?\\/?/)",
      "label": "Проверяется адрес сайта через wget"
     }
    ]
   },
   {
    "q": "Программа от имени appuser должна писать файлы в свою папку, но получает «Permission denied».\n\nЧто нужно написать:\nИсправленный Dockerfile, в котором файлы проекта при копировании сразу принадлежат пользователю appuser и группе appuser.",
    "lang": "dockerfile",
    "starter": "FROM python:3.12-slim\nRUN useradd --create-home appuser\nWORKDIR /app\nCOPY . .\nUSER appuser\nCMD [\"python\", \"app.py\"]",
    "solution": "FROM python:3.12-slim\nRUN useradd --create-home appuser\nWORKDIR /app\nCOPY --chown=appuser:appuser . .\nUSER appuser\nCMD [\"python\", \"app.py\"]",
    "method": "Без --chown файлы принадлежат root. Пользователь должен быть создан раньше COPY, иначе Docker не узнает его имя.",
    "tests": [
     {
      "check": "D.all(\"COPY\").some(s => /^appuser(:appuser)?$/.test(s.flag(\"chown\")))",
      "label": "Владелец задан при копировании"
     },
     {
      "check": "D.at(\"RUN\", /(useradd|adduser)/) < D.at(\"COPY\")",
      "label": "Пользователь создан до копирования"
     },
     {
      "check": "D.user === \"appuser\"",
      "label": "Программа работает от appuser"
     }
    ]
   },
   {
    "q": "Перепишите длинную команду установки в виде heredoc.\n\nЧто нужно написать:\nDockerfile на основе debian:12-slim с одной инструкцией RUN вида <<EOF, внутри которой по строкам: set -e, apt-get update, apt-get install -y curl, rm -rf /var/lib/apt/lists/*.",
    "lang": "dockerfile",
    "starter": "FROM debian:12-slim\nRUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*",
    "solution": "FROM debian:12-slim\nRUN <<EOF\nset -e\napt-get update\napt-get install -y curl\nrm -rf /var/lib/apt/lists/*\nEOF",
    "method": "set -e останавливает сборку на первой ошибке. Без него упавшая установка осталась бы незамеченной.",
    "tests": [
     {
      "check": "D.all(\"RUN\").length === 1 && D.all(\"RUN\")[0].body.length > 0",
      "label": "Команды записаны блоком heredoc"
     },
     {
      "check": "/^set -e/.test(D.all(\"RUN\")[0].body.trim())",
      "label": "Сборка остановится при ошибке"
     },
     {
      "check": "/apt-get update[\\s\\S]*apt-get install .*curl[\\s\\S]*rm -rf \\/var\\/lib\\/apt\\/lists/.test(D.all(\"RUN\")[0].body)",
      "label": "Все три команды на месте и по порядку"
     }
    ]
   },
   {
    "q": "В Dockerfile есть EXPOSE 8000, но сайт с компьютера не открывается. Образ называется api:1.0.\n\nЧто нужно написать:\nКоманду запуска контейнера в фоне, после которой сайт откроется на http://localhost:8000.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d -p 8000:8000 api:1.0",
    "method": "EXPOSE только описывает порт. Открывает его флаг -p при запуске.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.pos[0] === \"api:1.0\")",
      "label": "Запускается api:1.0"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\"))",
      "label": "Контейнер работает в фоне"
     },
     {
      "check": "cmd(\"docker run\", c => c.port(8000, 8000))",
      "label": "Порт 8000 открыт"
     }
    ]
   },
   {
    "q": "Убедитесь, что пароль в ENV виден всем.\n\nЧто сделать:\n1. Создайте Dockerfile: FROM alpine:3.20 и ENV DB_PASSWORD=secret123.\n2. Соберите образ leak:1.0.\n3. Выполните docker history leak:1.0.\n4. Выполните docker inspect -f \"{{json .Config.Env}}\" leak:1.0.\n5. Удалите образ.\n\nРезультат:\nПароль виден в обеих командах без всякого взлома.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker build -t leak:1.0 .\ndocker history leak:1.0\ndocker inspect -f \"{{json .Config.Env}}\" leak:1.0\ndocker rmi leak:1.0",
    "method": "Всё, что записано в Dockerfile, остаётся в образе навсегда. Пароли передают при запуске: через -e, файл окружения или секреты."
   },
   {
    "q": "Понаблюдайте за проверкой здоровья.\n\nЧто сделать:\n1. Соберите образ из задачи про HEALTHCHECK и назовите его health:1.0, интервал поставьте 5s.\n2. Запустите docker run -d --name h1 health:1.0.\n3. Несколько раз выполните docker ps и следите за столбцом STATUS.\n4. Сломайте сайт: docker exec h1 rm /usr/share/nginx/html/index.html.\n5. Подождите около 20 секунд и снова выполните docker ps.\n\nРезультат:\nСтатус меняется: health: starting, затем healthy, затем unhealthy. Контейнер при этом продолжает работать.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker build -t health:1.0 .\ndocker run -d --name h1 health:1.0\ndocker ps\ndocker exec h1 rm /usr/share/nginx/html/index.html\ndocker ps\ndocker rm -f h1",
    "method": "Без index.html nginx отвечает ошибкой 403, wget возвращает ненулевой код. После трёх неудач подряд контейнер помечается больным."
   }
  ],
  "quiz": [
   {
    "q": "Чем ARG отличается от ENV?",
    "o": [
     "ARG безопасен для паролей",
     "ARG существует только во время сборки",
     "ENV существует только во время сборки",
     "Ничем"
    ],
    "a": 1,
    "e": "ENV остаётся в контейнере, ARG — нет."
   },
   {
    "q": "Что делает EXPOSE 8000?",
    "o": [
     "Открывает порт для всего интернета",
     "Описывает порт, но не открывает его",
     "Закрывает порт",
     "Меняет порт программы"
    ],
    "a": 1,
    "e": "Открывает порт флаг -p при запуске."
   },
   {
    "q": "Зачем нужна инструкция USER?",
    "o": [
     "Чтобы задать имя автора",
     "Чтобы программа не работала с правами root",
     "Чтобы войти на Docker Hub",
     "Чтобы создать пользователя"
    ],
    "a": 1,
    "e": "USER переключает на пользователя, но не создаёт его: для этого есть useradd или adduser."
   },
   {
    "q": "Где должна стоять установка пакетов через apt-get?",
    "o": [
     "До USER appuser",
     "После USER appuser",
     "После CMD",
     "До FROM"
    ],
    "a": 0,
    "e": "Обычный пользователь не может ставить системные пакеты."
   },
   {
    "q": "Можно ли хранить пароль в ENV Dockerfile?",
    "o": [
     "Да, он зашифрован",
     "Да, если образ маленький",
     "Да, но только в кавычках",
     "Нет, его увидит любой, у кого есть образ"
    ],
    "a": 3,
    "e": "docker history и docker inspect показывают значения открыто."
   },
   {
    "q": "Когда использовать ADD вместо COPY?",
    "o": [
     "Когда нужно распаковать архив или скачать файл",
     "Всегда",
     "Для файлов Python",
     "Никогда, его удалили"
    ],
    "a": 0,
    "e": "Для обычных файлов COPY понятнее и предсказуемее."
   },
   {
    "q": "Что произойдёт, когда HEALTHCHECK три раза подряд не пройдёт?",
    "o": [
     "Docker удалит контейнер",
     "Docker сразу перезапустит контейнер",
     "Статус станет unhealthy",
     "Компьютер перезагрузится"
    ],
    "a": 2,
    "e": "Сам Docker только меняет статус, решения принимают другие инструменты."
   },
   {
    "q": "Какая инструкция может стоять до FROM?",
    "o": [
     "RUN",
     "ARG",
     "COPY",
     "CMD"
    ],
    "a": 1,
    "e": "Так версию базового образа делают параметром."
   },
   {
    "q": "Кому принадлежат файлы после COPY . . ?",
    "o": [
     "Последнему USER",
     "Тому, кто запустил сборку",
     "Пользователю root",
     "Никому"
    ],
    "a": 2,
    "e": "Другого владельца задаёт флаг --chown."
   },
   {
    "q": "Зачем в блоке RUN <<EOF писать set -e?",
    "o": [
     "Чтобы сборка остановилась при первой ошибке",
     "Чтобы ускорить сборку",
     "Чтобы скрыть вывод",
     "Чтобы задать переменную"
    ],
    "a": 0,
    "e": "Без него сборка продолжится после упавшей команды."
   }
  ]
 },
 {
  "id": "dk-3-3",
  "body": "## Два способа записать команду\nИнструкции `CMD`, `ENTRYPOINT` и `RUN` можно записать двумя способами.\n\n**Форма exec** — список в квадратных скобках:\n```dockerfile\nCMD [\"python\", \"app.py\"]\n```\n**Форма shell** — обычная строка:\n```dockerfile\nCMD python app.py\n```\nВыглядят похоже, а работают по-разному. Форму shell Docker превращает в `/bin/sh -c \"python app.py\"`. Появляется лишняя программа — оболочка `sh`, и главным процессом (PID 1) становится она.\n\n### Почему это важно: сигналы\nКогда вы выполняете `docker stop`, сигнал TERM получает только PID 1.\n- В форме exec PID 1 — ваша программа. Она получает сигнал и спокойно завершается.\n- В форме shell PID 1 может оказаться `sh`. Сигнал она дальше не передаёт. Программа ничего не знает, и через 10 секунд её убивают.\n\nДля базы данных или обработки платежа это потеря данных. Поэтому правило: **CMD и ENTRYPOINT пишите в форме exec**.\n\n### Что умеет только shell\nФорма exec не подставляет переменные и не понимает `&&`, `|`, `>`:\n```dockerfile\nENV NAME=Анна\nCMD [\"echo\", \"Привет, $NAME\"]     # напечатает: Привет, $NAME\nCMD echo \"Привет, $NAME\"          # напечатает: Привет, Анна\n```\nЕсли переменная нужна, вызовите оболочку явно, а программу запустите через `exec`:\n```dockerfile\nCMD [\"sh\", \"-c\", \"exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}\"]\n```\nСлово `exec` в оболочке означает «замени себя этой программой». Оболочка исчезает, PID 1 становится `uvicorn`, и сигналы доходят. Запись `${PORT:-8000}` читается так: значение `PORT`, а если его нет — 8000.\n\n## ENTRYPOINT: контейнер как программа\n`CMD` легко заменить: достаточно дописать команду после имени образа. `ENTRYPOINT` задаёт **постоянную** часть команды, а `CMD` — её аргументы по умолчанию.\n```dockerfile\nFROM alpine:3.20\nRUN apk add --no-cache curl\nENTRYPOINT [\"curl\"]\nCMD [\"--help\"]\n```\n```bash\ndocker build -t mycurl .\ndocker run --rm mycurl                          # curl --help\ndocker run --rm mycurl -I https://example.com   # curl -I https://example.com\n```\nТо, что написано после имени образа, заменило `CMD`, но `ENTRYPOINT` остался. Контейнер ведёт себя как обычная программа.\n\n### Как они складываются\nИтоговая команда — это `ENTRYPOINT`, а за ним `CMD` или ваши аргументы:\n- есть только `CMD [\"a\"]` — выполнится `a`; при запуске с `b` выполнится `b`;\n- есть только `ENTRYPOINT [\"a\"]` — выполнится `a`; при запуске с `b` выполнится `a b`;\n- есть `ENTRYPOINT [\"a\"]` и `CMD [\"b\"]` — выполнится `a b`; при запуске с `c` выполнится `a c`.\n\nЕсли `ENTRYPOINT` записан в форме shell, `CMD` и аргументы **игнорируются**. Ещё одна причина писать в форме exec.\n\nЗаменить и сам `ENTRYPOINT` можно флагом `--entrypoint`:\n```bash\ndocker run --rm -it --entrypoint sh mycurl\n```\n\n### Что выбрать\n- Обычное приложение или сайт — только `CMD`. Легко заменить на `sh` для отладки.\n- Инструмент командной строки — `ENTRYPOINT` плюс `CMD` с аргументами.\n- Перед стартом нужна подготовка — `ENTRYPOINT` со скриптом, а `CMD` с программой.\n\n## Скрипт подготовки: docker-entrypoint.sh\nЧасто перед запуском нужно что-то сделать: проверить настройки, обновить таблицы в базе. Для этого пишут небольшой скрипт. Так устроены образы postgres, mysql, redis.\n```bash\n#!/bin/sh\nset -e\n\nif [ -z \"$DATABASE_URL\" ]; then\n    echo \"Ошибка: не задана переменная DATABASE_URL\" >&2\n    exit 1\nfi\n\necho \"Обновляем базу...\"\npython migrate.py\n\nexec \"$@\"\n```\nРазберём незнакомое:\n- `#!/bin/sh` — первая строка говорит системе, какой программой выполнять файл;\n- `set -e` — остановиться при первой ошибке;\n- `[ -z \"$ИМЯ\" ]` — проверка «переменная пустая»; `if`, `then`, `fi` — условие в оболочке;\n- `>&2` — напечатать в поток ошибок;\n- `exit 1` — завершиться с кодом ошибки;\n- `\"$@\"` — все аргументы, которые получил скрипт. Сюда попадёт содержимое `CMD`;\n- `exec \"$@\"` — заменить скрипт этой командой. Программа станет PID 1.\n\nDockerfile к нему:\n```dockerfile\nFROM python:3.12-slim\nWORKDIR /app\nCOPY . .\nCOPY --chmod=755 docker-entrypoint.sh /usr/local/bin/\nENTRYPOINT [\"docker-entrypoint.sh\"]\nCMD [\"python\", \"app.py\"]\n```\nПри запуске выполнится `docker-entrypoint.sh python app.py`. Скрипт сделает подготовку, а строка `exec \"$@\"` запустит `python app.py`.\n\nУдобно, что замена команды работает, а подготовка остаётся: `docker run myapp python manage.py shell` тоже пройдёт через скрипт.\n\n> Забыли exec перед \"$@\"? Скрипт останется PID 1, сигналы не дойдут, и контейнер будет останавливаться 10 секунд.\n\n## Частые ошибки\n- `exec: \"docker-entrypoint.sh\": permission denied` — у файла нет права на выполнение. Поможет `COPY --chmod=755` или `RUN chmod +x`.\n- `exec /usr/local/bin/docker-entrypoint.sh: no such file or directory`, хотя файл есть — почти всегда это окончания строк Windows (CRLF). Система ищет программу `/bin/sh` с невидимым символом в конце. Сохраните файл с окончаниями LF: в VS Code это переключатель CRLF/LF в правом нижнем углу.\n- В образе Alpine скрипт начинается с `#!/bin/bash`, а `bash` там нет. Пишите `#!/bin/sh`.\n- `CMD ['python', 'app.py']` с одинарными кавычками — это не список, а строка для оболочки. Получите ошибку `[python,: not found`.\n\n## Как проверить, кто PID 1\n```bash\ndocker exec web ps -o pid,args          # в Alpine\ndocker top web                          # снаружи, работает всегда\ndocker inspect -f \"{{json .Config.Entrypoint}} {{json .Config.Cmd}}\" web\n```\nЕсли первая строка показывает `sh -c ...`, вы используете форму shell.\n\nА если программа не умеет обрабатывать TERM? Есть три выхода: добавить обработчик в код, запускать с `--init` или задать другой сигнал через `STOPSIGNAL`.\n\n## Несколько программ в одном контейнере\nНовички часто хотят запустить в одном контейнере и сайт, и базу. Не нужно: тогда их нельзя обновлять, перезапускать и проверять отдельно, а если одна упадёт, Docker этого не заметит. Правило: **один контейнер — одна задача**. Несколько контейнеров вместе запускает Docker Compose.\n\n## Итоги\n- Форма exec `[\"a\", \"b\"]` доставляет сигналы программе, форма shell — не всегда.\n- `ENTRYPOINT` — постоянная часть, `CMD` — аргументы по умолчанию.\n- Скрипт подготовки заканчивают строкой `exec \"$@\"`.\n- Один контейнер — одна главная программа.",
  "tasks": [
   {
    "q": "Контейнер останавливается ровно 10 секунд, потому что сигнал не доходит до программы.\n\nЧто нужно написать:\nИсправленный Dockerfile, в котором команда запуска записана в форме exec.",
    "lang": "dockerfile",
    "starter": "FROM python:3.12-slim\nWORKDIR /app\nCOPY . .\nCMD python server.py --port 8000",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY . .\nCMD [\"python\", \"server.py\", \"--port\", \"8000\"]",
    "method": "В форме shell главным процессом может стать оболочка sh. В форме exec PID 1 — сама программа, и она получает TERM.",
    "tests": [
     {
      "check": "Array.isArray(D.exec(\"CMD\"))",
      "label": "CMD записан списком"
     },
     {
      "check": "(D.exec(\"CMD\") || []).length === 4",
      "label": "Каждое слово — отдельный элемент"
     },
     {
      "check": "D.words(\"CMD\") === \"python server.py --port 8000\"",
      "label": "Команда осталась прежней"
     }
    ]
   },
   {
    "q": "Сделайте из контейнера программу ping, которой передают только адрес.\n\nЧто нужно написать:\nDockerfile на основе alpine:3.20. Постоянная часть команды — ping -c 3, а адрес по умолчанию — localhost. При запуске адрес можно заменить.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM alpine:3.20\nENTRYPOINT [\"ping\", \"-c\", \"3\"]\nCMD [\"localhost\"]",
    "method": "docker run образ выполнит ping -c 3 localhost, а docker run образ 8.8.8.8 — ping -c 3 8.8.8.8. Аргументы заменяют только CMD.",
    "tests": [
     {
      "check": "(D.exec(\"ENTRYPOINT\") || []).join(\" \") === \"ping -c 3\"",
      "label": "Постоянная часть в ENTRYPOINT"
     },
     {
      "check": "(D.exec(\"CMD\") || []).join(\" \") === \"localhost\"",
      "label": "Адрес по умолчанию в CMD"
     },
     {
      "check": "D.from[0].image === \"alpine:3.20\"",
      "label": "Взят образ alpine:3.20"
     }
    ]
   },
   {
    "q": "В Dockerfile написано:\nENTRYPOINT [\"python\"]\nCMD [\"app.py\"]\nОбраз запустили так: docker run demo test.py -v\n\nЧто нужно написать:\nПолную команду, которая выполнится внутри контейнера, в одну строку.",
    "lang": "text",
    "starter": "",
    "solution": "python test.py -v",
    "method": "ENTRYPOINT остаётся, а всё после имени образа заменяет CMD целиком. Поэтому app.py исчезает.",
    "tests": [
     {
      "check": "/^python\\b/.test(code.trim())",
      "label": "Команда начинается с python"
     },
     {
      "check": "!has(\"app.py\")",
      "label": "app.py заменён аргументами"
     },
     {
      "check": "ans(\"python test.py -v\")",
      "label": "Команда определена верно"
     }
    ]
   },
   {
    "q": "Напишите скрипт подготовки контейнера.\n\nЧто нужно написать:\nСкрипт для sh: первая строка #!/bin/sh, затем set -e, затем печать текста «Старт» командой echo, а в конце — запуск команды из аргументов так, чтобы она заменила собой скрипт.",
    "lang": "bash",
    "starter": "",
    "solution": "#!/bin/sh\nset -e\necho \"Старт\"\nexec \"$@\"",
    "method": "Строка exec \"$@\" заменяет скрипт командой из CMD, и она становится главным процессом. Кавычки вокруг $@ сохраняют аргументы с пробелами.",
    "tests": [
     {
      "check": "/^#!\\s*\\/bin\\/sh/.test(code.trim()) && has(/^set -e/m)",
      "label": "Первая строка указывает на /bin/sh, есть set -e"
     },
     {
      "check": "has(/echo\\s+[\"']?Старт/i)",
      "label": "Скрипт печатает «Старт»"
     },
     {
      "check": "lines[lines.length - 1] === 'exec \"$@\"'",
      "label": "Последняя строка запускает аргументы через exec"
     }
    ]
   },
   {
    "q": "Подключите готовый скрипт подготовки к образу.\n\nЧто нужно написать:\nDockerfile: образ python:3.12-slim, рабочая папка /app, копирование всех файлов, скрипт docker-entrypoint.sh скопирован в /usr/local/bin/ с правами 755, точка входа — этот скрипт, команда по умолчанию — python app.py.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY . .\nCOPY --chmod=755 docker-entrypoint.sh /usr/local/bin/\nENTRYPOINT [\"docker-entrypoint.sh\"]\nCMD [\"python\", \"app.py\"]",
    "method": "Папка /usr/local/bin входит в PATH, поэтому полный путь в ENTRYPOINT не обязателен. Права 755 разрешают запуск файла.",
    "tests": [
     {
      "check": "D.copy(\"docker-entrypoint.sh\", \"/usr/local/bin/docker-entrypoint.sh\") > 0 && (D.all(\"COPY\").some(s => /^0?755$|\\+x/.test(s.flag(\"chmod\"))) || D.has(\"RUN\", /chmod (\\+x|0?755)/))",
      "label": "Скрипт скопирован и разрешён к запуску"
     },
     {
      "check": "/^(\\/usr\\/local\\/bin\\/)?docker-entrypoint\\.sh$/.test((D.exec(\"ENTRYPOINT\") || []).join(\" \"))",
      "label": "Точка входа — скрипт в форме exec"
     },
     {
      "check": "(D.exec(\"CMD\") || []).join(\" \") === \"python app.py\"",
      "label": "Команда по умолчанию — python app.py"
     }
    ]
   },
   {
    "q": "Порт программы должен браться из переменной PORT, но в форме exec переменные не подставляются.\n\nЧто нужно написать:\nОдну инструкцию CMD (можно вместе с FROM python:3.12-slim), которая вызывает sh -c, а внутри через exec запускает python -m http.server с портом из переменной PORT. Если переменной нет, используйте 8000.",
    "lang": "dockerfile",
    "starter": "FROM python:3.12-slim\nCMD [\"python\", \"-m\", \"http.server\", \"$PORT\"]",
    "solution": "FROM python:3.12-slim\nCMD [\"sh\", \"-c\", \"exec python -m http.server ${PORT:-8000}\"]",
    "method": "Оболочка подставит переменную, а exec заменит её программой, поэтому сигналы продолжат работать.",
    "tests": [
     {
      "check": "(D.exec(\"CMD\") || []).slice(0, 2).join(\" \").replace(\"/bin/\", \"\") === \"sh -c\"",
      "label": "Команда запускается через sh -c"
     },
     {
      "check": "/\\$\\{PORT:-8000\\}/.test(D.words(\"CMD\"))",
      "label": "Порт берётся из PORT, запасной вариант 8000"
     },
     {
      "check": "/^exec python3? -m http\\.server/.test((D.exec(\"CMD\") || [])[2] || \"\")",
      "label": "Программа заменяет оболочку через exec"
     }
    ]
   },
   {
    "q": "Образ tool:1.0 имеет ENTRYPOINT и сразу завершается с ошибкой. Загляните внутрь.\n\nЧто нужно написать:\nКоманду запуска, которая открывает интерактивную оболочку sh вместо точки входа и удаляет контейнер после выхода.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run --rm -it --entrypoint sh tool:1.0",
    "method": "Просто дописать sh после имени образа нельзя: слово sh станет аргументом для ENTRYPOINT.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => /^(\\/bin\\/)?sh$/.test(c.v(\"entrypoint\")))",
      "label": "Точка входа заменена на sh"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"interactive\", \"tty\", \"rm\"))",
      "label": "Интерактивный режим и автоудаление"
     },
     {
      "check": "cmd(\"docker run\", c => c.pos.length === 1 && c.pos[0] === \"tool:1.0\")",
      "label": "Указан образ tool:1.0 без лишних аргументов"
     }
    ]
   },
   {
    "q": "Контейнер пишет: «exec /docker-entrypoint.sh: no such file or directory». Файл в образе точно есть, первая строка #!/bin/sh, права на запуск даны. Скрипт редактировали в Windows.\n\nЧто нужно написать:\nОдну букву с причиной:\nА — закончилось место на диске\nБ — у файла окончания строк Windows (CRLF)\nВ — не открыт порт\nГ — нужен флаг --privileged",
    "lang": "text",
    "starter": "",
    "solution": "Б",
    "method": "Из-за CRLF система ищет программу /bin/sh с невидимым символом на конце и не находит её. Сохраните файл с окончаниями LF и пересоберите образ.",
    "tests": [
     {
      "check": "/^[а-гa-d]$/.test(code.trim().toLowerCase())",
      "label": "Ответ — одна буква"
     },
     {
      "check": "!ans(\"в\", \"г\")",
      "label": "Причина не в портах и правах"
     },
     {
      "check": "ans(\"б\")",
      "label": "Причина названа верно"
     }
    ]
   },
   {
    "q": "Измерьте разницу между формами shell и exec.\n\nЧто сделать:\n1. Соберите образ sig:shell с двумя строками: FROM python:3.12-slim и CMD python -m http.server 8000; echo конец.\n2. Соберите образ sig:exec: FROM python:3.12-slim, STOPSIGNAL SIGINT и CMD [\"python\", \"-m\", \"http.server\", \"8000\"].\n3. Запустите оба в фоне с именами s1 и s2.\n4. Выполните docker top s1 и docker top s2.\n5. Засеките время: time docker stop s1, затем time docker stop s2.\n\nРезультат:\nУ s1 первым идёт sh -c, остановка занимает 10 секунд. У s2 главный процесс — python, остановка мгновенная.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run -d --name s1 sig:shell\ndocker run -d --name s2 sig:exec\ndocker top s1\ndocker top s2\ntime docker stop s1\ntime docker stop s2\ndocker rm s1 s2",
    "method": "STOPSIGNAL SIGINT нужен потому, что http.server умеет завершаться по сигналу INT (как от Ctrl+C), а TERM в роли PID 1 игнорирует."
   },
   {
    "q": "Напишите контейнер, который отказывается работать без настройки.\n\nЧто сделать:\n1. Создайте docker-entrypoint.sh, который проверяет переменную NAME: если она пустая, печатает ошибку и завершается с кодом 1, иначе выполняет exec \"$@\".\n2. Соберите образ greet на основе alpine:3.20 с этим скриптом и командой по умолчанию sh -c \"echo Привет, $NAME\".\n3. Запустите без переменной и проверьте код выхода через echo $?.\n4. Запустите с -e NAME=Анна.\n\nРезультат:\nПервый запуск печатает ошибку и код 1, второй — «Привет, Анна».",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "#!/bin/sh\nset -e\nif [ -z \"$NAME\" ]; then\n    echo \"Ошибка: задайте NAME\" >&2\n    exit 1\nfi\nexec \"$@\"\n\n# Dockerfile\n# FROM alpine:3.20\n# COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/\n# ENTRYPOINT [\"docker-entrypoint.sh\"]\n# CMD [\"sh\", \"-c\", \"echo Привет, $NAME\"]",
    "method": "Ранняя проверка настроек экономит время: ошибка видна сразу, а не через час работы программы."
   }
  ],
  "quiz": [
   {
    "q": "Во что Docker превращает CMD python app.py?",
    "o": [
     "В [\"python\", \"app.py\"]",
     "В /bin/sh -c \"python app.py\"",
     "В RUN python app.py",
     "Ни во что, это ошибка"
    ],
    "a": 1,
    "e": "Это форма shell: появляется лишний процесс — оболочка."
   },
   {
    "q": "Почему форма exec лучше для CMD?",
    "o": [
     "Она короче",
     "Она подставляет переменные",
     "Программа сама становится PID 1 и получает сигналы",
     "Она сжимает образ"
    ],
    "a": 2,
    "e": "Благодаря этому docker stop завершает программу корректно."
   },
   {
    "q": "ENTRYPOINT [\"a\"], CMD [\"b\"], запуск docker run образ c. Что выполнится?",
    "o": [
     "a b c",
     "c",
     "b c",
     "a c"
    ],
    "a": 3,
    "e": "Аргументы запуска заменяют CMD, а ENTRYPOINT остаётся."
   },
   {
    "q": "Что напечатает CMD [\"echo\", \"$HOME\"]?",
    "o": [
     "Путь к домашней папке",
     "Текст $HOME",
     "Ошибку",
     "Пустую строку"
    ],
    "a": 1,
    "e": "В форме exec нет оболочки, и подставить переменную некому."
   },
   {
    "q": "Что делает exec \"$@\" в конце скрипта?",
    "o": [
     "Запускает скрипт второй раз",
     "Печатает аргументы",
     "Заменяет скрипт командой из аргументов",
     "Удаляет скрипт"
    ],
    "a": 2,
    "e": "Команда становится PID 1 и получает сигналы напрямую."
   },
   {
    "q": "Как заменить ENTRYPOINT при запуске?",
    "o": [
     "Дописать команду после имени образа",
     "Флагом -e",
     "Флагом --entrypoint",
     "Никак"
    ],
    "a": 2,
    "e": "Слова после имени образа заменяют только CMD."
   },
   {
    "q": "Скрипт в образе есть, но появляется «permission denied». Что делать?",
    "o": [
     "Переименовать скрипт",
     "Дать право на запуск: COPY --chmod=755",
     "Добавить EXPOSE",
     "Запустить ещё раз"
    ],
    "a": 1,
    "e": "У файла нет разрешения на выполнение."
   },
   {
    "q": "Можно ли держать сайт и базу в одном контейнере?",
    "o": [
     "Нет, Docker запретит",
     "Да, это лучший способ",
     "Технически да, но так не делают",
     "Только на Windows"
    ],
    "a": 2,
    "e": "Их нельзя будет обновлять и перезапускать отдельно, а сбой одной программы останется незамеченным."
   },
   {
    "q": "Что означает ${PORT:-8000}?",
    "o": [
     "PORT минус 8000",
     "Порты от PORT до 8000",
     "Ошибка записи",
     "Значение PORT, а если его нет — 8000"
    ],
    "a": 3,
    "e": "Это запасное значение в оболочке."
   },
   {
    "q": "Когда удобен ENTRYPOINT вместе с CMD?",
    "o": [
     "Когда нет базового образа",
     "Когда контейнер работает как инструмент командной строки",
     "Когда нужно открыть порт",
     "Когда сборка медленная"
    ],
    "a": 1,
    "e": "Постоянная часть — программа, а аргументы по умолчанию легко заменить."
   }
  ]
 }
]);
