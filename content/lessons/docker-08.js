addLessons("docker", [
 {
  "id": "dk-8-1",
  "body": "## Общий порядок\nВ этом уроке мы упакуем четыре разных приложения. Знать сами языки не нужно: важен порядок действий, он всегда один. Перед тем как писать Dockerfile, ответьте на шесть вопросов:\n- какой **базовый образ** нужен;\n- где **список зависимостей** и как их ставить;\n- нужна ли **сборка** (тогда берём несколько этапов);\n- какой **командой** запускать;\n- какой **порт** слушает программа и на каком адресе;\n- какие **настройки и данные** приходят снаружи.\n\n## Python и FastAPI\n**FastAPI** — библиотека для создания серверов на Python. Запускает её программа `uvicorn`.\n```text\nshop-api/\n  app/\n    __init__.py\n    main.py\n  requirements.txt\n  Dockerfile\n  .dockerignore\n```\n```dockerfile\n# syntax=docker/dockerfile:1\nFROM python:3.12-slim\nENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1\nWORKDIR /code\n\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\n\nCOPY app ./app\nRUN useradd --create-home appuser\nUSER appuser\n\nEXPOSE 8000\nCMD [\"uvicorn\", \"app.main:app\", \"--host\", \"0.0.0.0\", \"--port\", \"8000\"]\n```\nЗапись `app.main:app` значит: в папке `app` файл `main.py`, а в нём объект `app`.\n\nЕсли сервер стоит за nginx, добавьте флаг `--proxy-headers`, чтобы программа видела настоящий адрес посетителя. Число процессов задаёт `--workers 4`. Но если контейнерами управляет Kubernetes, оставляют один процесс и увеличивают число контейнеров.\n\n## Node.js\n```dockerfile\nFROM node:22-alpine\nENV NODE_ENV=production\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci --omit=dev\nCOPY . .\nUSER node\nEXPOSE 3000\nCMD [\"node\", \"server.js\"]\n```\nВажные детали:\n- `NODE_ENV=production` включает в библиотеках рабочий режим;\n- запускайте `node server.js`, а не `npm start`: `npm` становится лишним процессом и может не передать сигнал остановки;\n- пользователь `node` уже есть в образе;\n- в `.dockerignore` обязательно добавьте `node_modules`: библиотеки с Mac или Windows не подойдут для Linux.\n\nЕсли проект написан на TypeScript, его сначала превращают в JavaScript. Тогда нужны два этапа:\n```dockerfile\nFROM node:22-alpine AS build\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build && npm prune --omit=dev\n\nFROM node:22-alpine\nENV NODE_ENV=production\nWORKDIR /app\nCOPY --from=build /app/node_modules ./node_modules\nCOPY --from=build /app/dist ./dist\nCOPY package.json .\nUSER node\nCMD [\"node\", \"dist/server.js\"]\n```\nКоманда `npm prune --omit=dev` удаляет библиотеки, нужные только для сборки.\n\n## Сайт на React и nginx\nГотовый сайт — набор файлов. Соберём его в первом этапе и отдадим nginx:\n```dockerfile\nFROM node:22-alpine AS build\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:1.27-alpine\nCOPY nginx.conf /etc/nginx/conf.d/default.conf\nCOPY --from=build /app/dist /usr/share/nginx/html\n```\nУ таких сайтов есть особенность. Адреса вида `/profile` существуют только внутри программы в браузере, файла `profile` на сервере нет. Если обновить страницу, nginx ответит 404. Поэтому ему говорят: нет файла — отдай `index.html`:\n```text\nserver {\n    listen 80;\n    root /usr/share/nginx/html;\n\n    location / {\n        try_files $uri $uri/ /index.html;\n    }\n    location /assets/ {\n        expires 1y;\n    }\n}\n```\nСтрока `try_files` перечисляет, что пробовать по порядку. Раздел `/assets/` разрешает браузеру хранить картинки и стили целый год: при новой сборке их имена меняются.\n\n### Настройки сайта\nАдрес сервера попадает в файлы **во время сборки**: переменная вроде `VITE_API_URL` записывается прямо в JavaScript. Поменять её при запуске контейнера уже нельзя. Простой выход — обращаться к серверу по относительному адресу `/api`, а nginx направит запрос куда нужно. Тогда один образ подходит для всех серверов. И запомните: никаких секретов в таких переменных, их увидит любой посетитель.\n\n## Django\n**Django** — большой набор инструментов для сайтов на Python. Здесь появляются две дополнительные задачи: собрать файлы оформления и обновить таблицы базы.\n```dockerfile\nFROM python:3.12-slim\nENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN SECRET_KEY=build-only python manage.py collectstatic --noinput\nRUN useradd --create-home appuser\nUSER appuser\nEXPOSE 8000\nCMD [\"gunicorn\", \"shop.wsgi:application\", \"--bind\", \"0.0.0.0:8000\", \"--workers\", \"3\"]\n```\n- `collectstatic` собирает файлы оформления в одну папку. Это делают **при сборке**, поэтому ей передают временный ключ только на одну команду;\n- `gunicorn` — рабочий сервер. Команда `manage.py runserver` годится только для разработки;\n- **миграции** (обновление таблиц) при сборке делать нельзя: базы в этот момент нет.\n\nКогда же выполнять миграции? Отдельной задачей перед запуском:\n```bash\ndocker compose run --rm web python manage.py migrate\n```\nИли сервисом с условием `service_completed_successfully`, как в уроке про Compose. Не прячьте их в скрипт запуска, если копий программы несколько: все начнут менять базу одновременно.\n\n## Настройки только снаружи\nХорошее правило называется «один образ — много окружений». Образ, который вы проверили на тестовом сервере, должен **без пересборки** попасть на рабочий. Всё, что отличается, приходит через переменные окружения:\n```python\nimport os\n\nDATABASE_URL = os.environ[\"DATABASE_URL\"]           # без неё программа не запустится\nDEBUG = os.environ.get(\"DEBUG\", \"false\") == \"true\"  # с запасным значением\n```\nФайлы `config.prod.py` и `config.test.py` внутри образа — признак ошибки.\n\n## Данные и загруженные файлы\nКонтейнер в любой момент могут пересоздать, поэтому:\n- база — в отдельном контейнере с томом или управляемая облаком;\n- картинки пользователей — в томе или в хранилище объектов (Amazon S3, MinIO);\n- посещения и корзина — в Redis или базе, а не в памяти программы.\n\nПрограмму, которая ничего важного не хранит внутри себя, называют **stateless**. Её можно запустить в десяти копиях.\n\n## Адрес для проверки\nДобавьте в программу простой адрес `/health`, который отвечает `200 OK`. По нему проверяют здоровье Docker, nginx и Kubernetes. Не делайте в нём тяжёлых запросов.\n```python\n@app.get(\"/health\")\ndef health():\n    return {\"status\": \"ok\"}\n```\n\n## Чек-лист упаковки\n- базовый образ с точной версией, slim или alpine;\n- `.dockerignore` с `.git`, `.env`, `node_modules`;\n- зависимости копируются раньше кода;\n- только рабочие библиотеки, инструменты сборки в отдельном этапе;\n- `CMD` в форме exec, без `npm start` и `runserver`;\n- программа слушает `0.0.0.0`;\n- обычный пользователь, а не root;\n- настройки из переменных, секретов в образе нет;\n- логи идут на экран, а не в файл;\n- есть адрес `/health`.\n\nБыстрый старт даёт команда `docker init`: она задаёт вопросы о проекте и создаёт `Dockerfile`, `compose.yaml` и `.dockerignore`. Результат всё равно проверьте по списку.\n\n## Итоги\n- Для любого языка порядок один: основа, зависимости, код, пользователь, команда.\n- Сборка и миграции — разные вещи: миграции выполняют при запуске, когда есть база.\n- Один и тот же образ работает везде, меняются только переменные.",
  "tasks": [
   {
    "q": "Упакуйте сервер на FastAPI.\n\nЧто нужно написать:\nDockerfile: python:3.12-slim, папка /code, установка из requirements.txt, папка app скопирована в /code/app, запуск uvicorn с объектом app.main:app на адресе 0.0.0.0 и порту 8000.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM python:3.12-slim\nWORKDIR /code\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY app ./app\nCMD [\"uvicorn\", \"app.main:app\", \"--host\", \"0.0.0.0\", \"--port\", \"8000\"]",
    "method": "По умолчанию uvicorn слушает 127.0.0.1, и снаружи контейнера он недоступен. Поэтому --host 0.0.0.0 обязателен.",
    "tests": [
     {
      "check": "D.from[0].image === \"python:3.12-slim\" && D.copy(\"requirements.txt\") < D.at(\"RUN\", /pip3? install/) && D.at(\"RUN\", /pip3? install/) < D.steps.findIndex(s => s.op === \"COPY\" && /\\bapp\\b|^\\.\\/? /.test(s.arg))",
      "label": "Библиотеки ставятся до копирования кода"
     },
     {
      "check": "D.workdir === \"/code\" && (D.copy(\"app\", \"/code/app\") > 0 || D.copy(\".\", \"/code\") > 0)",
      "label": "Папка app попадает в /code/app"
     },
     {
      "check": "Array.isArray(D.exec(\"CMD\")) && /uvicorn app\\.main:app/.test(D.words(\"CMD\")) && /--host[ =]0\\.0\\.0\\.0/.test(D.words(\"CMD\")) && /--port[ =]8000/.test(D.words(\"CMD\"))",
      "label": "uvicorn слушает 0.0.0.0:8000"
     }
    ]
   },
   {
    "q": "Исправьте упаковку сервера Node.js: сигнал остановки не доходит, на сервер попадают лишние библиотеки, программа работает от root.\n\nЧто нужно написать:\nИсправленный Dockerfile: переменная NODE_ENV=production, только рабочие библиотеки, пользователь node, прямой запуск node server.js.",
    "lang": "dockerfile",
    "starter": "FROM node:22-alpine\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nCMD [\"npm\", \"start\"]",
    "solution": "FROM node:22-alpine\nENV NODE_ENV=production\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci --omit=dev\nCOPY . .\nUSER node\nCMD [\"node\", \"server.js\"]",
    "method": "npm становится лишним процессом между Docker и программой. При прямом запуске node получает сигнал сам.",
    "tests": [
     {
      "check": "D.env.NODE_ENV === \"production\" && D.has(\"RUN\", /npm ci .*--omit[= ]dev/)",
      "label": "Включён рабочий режим и только рабочие библиотеки"
     },
     {
      "check": "D.user === \"node\"",
      "label": "Программа работает от пользователя node"
     },
     {
      "check": "(D.exec(\"CMD\") || []).join(\" \") === \"node server.js\"",
      "label": "Запускается node напрямую"
     }
    ]
   },
   {
    "q": "Сайт на React отвечает 404 при обновлении страницы /profile.\n\nЧто нужно написать:\nНастройку nginx: блок server с портом 80, папкой /usr/share/nginx/html и правилом для location /, по которому при отсутствии файла отдаётся /index.html.",
    "lang": "text",
    "starter": "",
    "solution": "server {\n    listen 80;\n    root /usr/share/nginx/html;\n\n    location / {\n        try_files $uri $uri/ /index.html;\n    }\n}",
    "method": "try_files по очереди ищет файл, папку, а затем отдаёт index.html. Дальше страницу по адресу выберет программа в браузере.",
    "tests": [
     {
      "check": "has(/server\\s*\\{/) && has(/listen\\s+80;/) && has(/root\\s+\\/usr\\/share\\/nginx\\/html\\/?;/)",
      "label": "Описан сервер на порту 80 с папкой сайта"
     },
     {
      "check": "has(/location\\s+\\/\\s*\\{/)",
      "label": "Есть правило для всех адресов"
     },
     {
      "check": "has(/try_files\\s+\\$uri(\\s+\\$uri\\/)?\\s+\\/index\\.html;/)",
      "label": "Если файла нет, отдаётся index.html"
     }
    ]
   },
   {
    "q": "Соберите сайт React и положите его в nginx вместе с настройкой.\n\nЧто нужно написать:\nDockerfile из двух этапов: сборка на node:22-alpine (этап build, папка /app, npm ci, npm run build, результат в dist), затем nginx:1.27-alpine с файлом nginx.conf на месте /etc/nginx/conf.d/default.conf и готовым сайтом.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM node:22-alpine AS build\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:1.27-alpine\nCOPY nginx.conf /etc/nginx/conf.d/default.conf\nCOPY --from=build /app/dist /usr/share/nginx/html",
    "method": "nginx читает все файлы из conf.d, а default.conf заменяет стандартную настройку. Файл nginx.conf берётся с компьютера, сайт — из первого этапа.",
    "tests": [
     {
      "check": "D.from[0].as === \"build\" && D.from[0].image === \"node:22-alpine\" && D.stage(\"build\").has(\"RUN\", /npm ci/) && D.stage(\"build\").has(\"RUN\", /npm run build/)",
      "label": "Сайт собирается в этапе build"
     },
     {
      "check": "D.from[1].image === \"nginx:1.27-alpine\" && D.last.copy(\"nginx.conf\", \"/etc/nginx/conf.d/default.conf\") > 0",
      "label": "Настройка nginx заменена"
     },
     {
      "check": "D.last.copy(\"/app/dist\", \"/usr/share/nginx/html\", \"build\") > 0",
      "label": "Готовый сайт взят из первого этапа"
     }
    ]
   },
   {
    "q": "Разработчик запускает Django командой runserver и выполняет миграции при сборке. Исправьте.\n\nЧто нужно написать:\nDockerfile без миграций при сборке, с запуском gunicorn: объект shop.wsgi:application, адрес 0.0.0.0:8000.",
    "lang": "dockerfile",
    "starter": "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN python manage.py migrate\nCMD python manage.py runserver",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nCMD [\"gunicorn\", \"shop.wsgi:application\", \"--bind\", \"0.0.0.0:8000\"]",
    "method": "Во время сборки базы нет, поэтому миграции выполняют отдельной командой перед запуском. runserver предназначен только для разработки.",
    "tests": [
     {
      "check": "!D.has(\"RUN\", /migrate/)",
      "label": "Миграции не выполняются при сборке"
     },
     {
      "check": "Array.isArray(D.exec(\"CMD\")) && /gunicorn/.test(D.words(\"CMD\")) && /shop\\.wsgi(:application)?/.test(D.words(\"CMD\"))",
      "label": "Используется рабочий сервер gunicorn"
     },
     {
      "check": "/(--bind|-b)[ =]0\\.0\\.0\\.0:8000/.test(D.words(\"CMD\"))",
      "label": "Сервер слушает 0.0.0.0:8000"
     }
    ]
   },
   {
    "q": "Выполните миграции базы в проекте Compose.\n\nЧто нужно написать:\nКоманду, которая запускает python manage.py migrate в новом одноразовом контейнере сервиса web.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose run --rm web python manage.py migrate",
    "method": "Одноразовый контейнер берёт те же настройки и ту же сеть, что и сервис. После завершения он удаляется.",
    "tests": [
     {
      "check": "cmd(\"docker compose run\", c => c.pos[0] === \"web\")",
      "label": "Создаётся новый контейнер сервиса web"
     },
     {
      "check": "cmd(\"docker compose run\", c => c.on(\"rm\"))",
      "label": "Контейнер удаляется после работы"
     },
     {
      "check": "cmd(\"docker compose run\", c => /^python3? manage\\.py migrate/.test(c.args))",
      "label": "Выполняются миграции"
     }
    ]
   },
   {
    "q": "Напишите .dockerignore для проекта на Node.js.\n\nЧто нужно написать:\nФайл, который пропускает node_modules, .git, .env, готовую папку dist и все файлы с окончанием .log в корне.",
    "lang": "text",
    "starter": "",
    "solution": "node_modules\n.git\n.env\ndist\n*.log",
    "method": "node_modules с вашего компьютера может содержать файлы для другой системы. Папку dist создаст сама сборка.",
    "tests": [
     {
      "check": "lines.some(l => /^(\\*\\*\\/)?\\/?node_modules\\/?$/.test(l)) && lines.some(l => /^\\/?\\.git\\/?$/.test(l))",
      "label": "Пропущены node_modules и .git"
     },
     {
      "check": "lines.some(l => /^(\\*\\*\\/)?\\/?\\.env\\*?$/.test(l))",
      "label": "Пропущен файл с секретами"
     },
     {
      "check": "lines.some(l => /^\\/?dist\\/?$/.test(l)) && lines.some(l => /^(\\*\\*\\/)?\\*\\.log$/.test(l))",
      "label": "Пропущены dist и журналы"
     }
    ]
   },
   {
    "q": "Образ сайта проверили на тестовом сервере. На рабочем сервере другая база. Что делать?\n\nЧто нужно написать:\nОдну букву:\nА — собрать новый образ с адресом рабочей базы\nБ — запустить тот же образ с другим значением DATABASE_URL\nВ — войти в контейнер и поправить файл настроек\nГ — положить оба адреса в образ и выбирать",
    "lang": "text",
    "starter": "",
    "solution": "Б",
    "method": "Проверенный образ не меняют. Всё, что отличается между серверами, приходит через переменные окружения или секреты.",
    "tests": [
     {
      "check": "/^[а-гa-d]$/.test(code.trim().toLowerCase())",
      "label": "Ответ — одна буква"
     },
     {
      "check": "!ans(\"а\", \"в\")",
      "label": "Не требуется новая сборка или правка внутри"
     },
     {
      "check": "ans(\"б\")",
      "label": "Ответ верный"
     }
    ]
   },
   {
    "q": "Упакуйте программу FastAPI целиком.\n\nЧто сделать:\n1. Создайте requirements.txt с fastapi и uvicorn, папку app с пустым __init__.py и main.py с адресами / и /health.\n2. Напишите Dockerfile из урока и .dockerignore.\n3. Соберите образ и запустите на порту 8000.\n4. Откройте http://localhost:8000/health и http://localhost:8000/docs.\n5. Проверьте пользователя: docker exec имя id.\n\nРезультат:\n/health отвечает status: ok, а id показывает appuser, не root.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "# app/main.py\n# from fastapi import FastAPI\n# app = FastAPI()\n# @app.get(\"/\")\n# def home(): return {\"hello\": \"docker\"}\n# @app.get(\"/health\")\n# def health(): return {\"status\": \"ok\"}\ndocker build -t fa:1.0 .\ndocker run -d --name fa -p 8000:8000 fa:1.0\ncurl http://localhost:8000/health\ndocker exec fa id",
    "method": "Страница /docs создаётся FastAPI автоматически: на ней можно отправлять запросы к серверу прямо из браузера."
   },
   {
    "q": "Проверьте свой проект по чек-листу.\n\nЧто сделать:\n1. Возьмите любой свой Dockerfile.\n2. Пройдите по десяти пунктам чек-листа и отметьте невыполненные.\n3. Выполните docker build --check .\n4. Исправьте замечания и сравните размер образа до и после.\n\nРезультат:\nВсе пункты выполнены, проверка не выдаёт предупреждений.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker build --check .\ndocker images myapp\ndocker run --rm myapp:new id",
    "method": "Чаще всего не хватает трёх пунктов: обычного пользователя, .dockerignore и формы exec у CMD."
   }
  ],
  "quiz": [
   {
    "q": "Почему в CMD пишут node server.js, а не npm start?",
    "o": [
     "npm нет в образе node",
     "npm работает медленнее в сто раз",
     "npm — лишний процесс, который может не передать сигнал остановки",
     "npm start запрещён в Docker"
    ],
    "a": 2,
    "e": "Программа должна быть главным процессом и получать сигналы сама."
   },
   {
    "q": "Когда выполняют миграции базы?",
    "o": [
     "Перед запуском новой версии, когда база доступна",
     "Во время docker build",
     "Никогда",
     "После удаления контейнера"
    ],
    "a": 0,
    "e": "При сборке базы ещё нет."
   },
   {
    "q": "Что нужно для работы готового сайта React?",
    "o": [
     "Node.js",
     "Веб-сервер, который отдаёт файлы",
     "База данных",
     "Компилятор TypeScript"
    ],
    "a": 1,
    "e": "После сборки это обычные файлы."
   },
   {
    "q": "Зачем нужно try_files ... /index.html?",
    "o": [
     "Чтобы ускорить nginx",
     "Чтобы закрыть сайт паролем",
     "Чтобы адреса внутри сайта не давали 404 при обновлении страницы",
     "Чтобы сжать файлы"
    ],
    "a": 2,
    "e": "Страницу по адресу выбирает программа в браузере."
   },
   {
    "q": "Почему секрет нельзя класть в переменную VITE_...?",
    "o": [
     "Она слишком короткая",
     "Vite её удалит",
     "Она попадает в JavaScript, который видит каждый посетитель",
     "Это замедлит сайт"
    ],
    "a": 2,
    "e": "Все такие значения записываются в файлы сайта при сборке."
   },
   {
    "q": "Что означает «один образ — много окружений»?",
    "o": [
     "Нужен один контейнер на все программы",
     "Нужно хранить все настройки в образе",
     "Настройки приходят снаружи, образ не пересобирают",
     "Образ подходит для любого процессора"
    ],
    "a": 2,
    "e": "На рабочий сервер попадает ровно то, что проверили."
   },
   {
    "q": "Где хранить картинки, которые загрузили пользователи?",
    "o": [
     "В записываемом слое контейнера",
     "В томе или хранилище объектов",
     "В образе",
     "В памяти программы"
    ],
    "a": 1,
    "e": "Контейнер могут пересоздать в любой момент."
   },
   {
    "q": "Чем runserver в Django не подходит для сервера?",
    "o": [
     "Он не умеет показывать страницы",
     "Он предназначен только для разработки",
     "Он платный",
     "Он работает только на Windows"
    ],
    "a": 1,
    "e": "Для работы используют gunicorn или uvicorn."
   },
   {
    "q": "Какая команда поможет создать Dockerfile по вопросам о проекте?",
    "o": [
     "docker create",
     "docker new",
     "docker start",
     "docker init"
    ],
    "a": 3,
    "e": "Она создаёт Dockerfile, compose.yaml и .dockerignore."
   },
   {
    "q": "Почему node_modules добавляют в .dockerignore?",
    "o": [
     "Они секретные",
     "Библиотеки с вашей системы могут не работать в Linux",
     "Они пустые",
     "Docker не умеет копировать папки"
    ],
    "a": 1,
    "e": "Библиотеки устанавливает сама сборка."
   }
  ]
 },
 {
  "id": "dk-8-2",
  "body": "## Проблема: один сервер, много сайтов\nУ вас один сервер, а на нём магазин, блог и сервер API. Все хотят порт 80 (HTTP) и 443 (HTTPS), но занять порт может только один контейнер. Писать посетителям «зайдите на shop.ru:8081» нельзя.\n\nРешение — **обратный прокси**: один контейнер принимает все запросы и по адресу сайта решает, кому их передать.\n```text\nпосетитель → прокси :80/:443 → shop:8000\n                             → blog:2368\n                             → api:8000\n```\nПохоже на секретаря в офисе: все звонят на один номер, а он соединяет с нужным сотрудником.\n\nЧто ещё даёт прокси:\n- HTTPS настраивается в одном месте;\n- остальные контейнеры не открывают порты наружу;\n- можно распределять нагрузку между копиями;\n- можно обновлять программы без смены адреса.\n\n## nginx как прокси\n```text\nserver {\n    listen 80;\n    server_name shop.example.com;\n\n    location / {\n        proxy_pass http://shop:8000;\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n}\n```\n- `server_name` — для какого адреса это правило;\n- `proxy_pass` — куда передать запрос. `shop` — имя контейнера в общей сети;\n- строки `proxy_set_header` передают программе сведения о посетителе. Без них она увидит адрес прокси вместо настоящего.\n\nФайл Compose:\n```yaml\nservices:\n  proxy:\n    image: nginx:1.27-alpine\n    ports:\n      - \"80:80\"\n    volumes:\n      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro\n    depends_on: [shop, blog]\n    restart: unless-stopped\n\n  shop:\n    image: anna/shop:1.0\n    restart: unless-stopped\n\n  blog:\n    image: ghost:5\n    environment:\n      url: http://blog.example.com\n      NODE_ENV: development\n    restart: unless-stopped\n```\nПорты есть только у `proxy`. Остальные доступны лишь внутри сети.\n\n### Несколько сайтов\nНа каждый адрес пишут свой блок `server` в том же файле:\n```text\nserver {\n    listen 80;\n    server_name shop.example.com;\n    location / { proxy_pass http://shop:8000; }\n}\nserver {\n    listen 80;\n    server_name blog.example.com;\n    location / { proxy_pass http://blog:2368; }\n}\n```\n\n### Сайт и API на одном адресе\n```text\nserver {\n    listen 80;\n    location /api/ {\n        proxy_pass http://api:8000/;\n    }\n    location / {\n        proxy_pass http://web:80;\n    }\n}\n```\nВнимание на знак `/` в конце `proxy_pass`. С ним nginx **отрезает** часть `/api/`: запрос `/api/users` придёт в программу как `/users`. Без него придёт целиком `/api/users`. Об эту мелочь спотыкаются все.\n\n### Применить изменения\n```bash\ndocker compose exec proxy nginx -t          # проверить настройку\ndocker compose exec proxy nginx -s reload   # применить без остановки\n```\nСначала всегда `-t`: с ошибкой в файле nginx после перезапуска не поднимется.\n\n> Если редактор сохраняет файл заменой, контейнер может продолжать видеть старую версию: подключён был старый файл. Тогда поможет docker compose restart proxy. Надёжнее подключать целую папку, а не один файл.\n\n## Балансировка нагрузки\nТри копии программы, запросы поровну:\n```text\nupstream shop_pool {\n    least_conn;\n    server shop1:8000;\n    server shop2:8000;\n    server shop3:8000;\n}\nserver {\n    listen 80;\n    location / { proxy_pass http://shop_pool; }\n}\n```\nПо умолчанию nginx раздаёт запросы по кругу. `least_conn` выбирает копию, где меньше всего открытых соединений. Если копия не отвечает, nginx временно её пропускает.\n\n### Ошибка 502\n`502 Bad Gateway` означает: прокси работает, а программа за ним не отвечает. Проверьте:\n- запущен ли её контейнер;\n- в одной ли они сети;\n- верный ли порт (внутренний!);\n- слушает ли программа `0.0.0.0`;\n- не пересоздавали ли её: nginx запоминает адрес при старте. Помогает `nginx -s reload`.\n\n## Большие файлы, WebSocket, время ожидания\n```text\nclient_max_body_size 20m;              # разрешить загрузку файлов до 20 МБ\nproxy_read_timeout 120s;               # ждать долгих ответов до двух минут\n\nlocation /ws/ {\n    proxy_pass http://api:8000;\n    proxy_http_version 1.1;\n    proxy_set_header Upgrade $http_upgrade;\n    proxy_set_header Connection \"upgrade\";\n}\n```\nБез первой строки файлы больше 1 МБ вернут ошибку 413. Последний блок нужен для **WebSocket** — постоянного соединения, на котором работают чаты.\n\n## HTTPS и сертификаты\n**HTTPS** шифрует обмен между браузером и сервером. Для него нужен **сертификат** — подтверждение, что сайт принадлежит вам. Бесплатно их выдаёт **Let's Encrypt** на 90 дней, продление автоматизируют.\n\nУсловия: домен указывает на ваш сервер, порты 80 и 443 открыты.\n\nПроще всего поручить всё прокси, который умеет получать сертификаты сам.\n\n### Caddy: самый простой путь\n**Caddy** — веб-сервер с автоматическим HTTPS. Настройка магазина и блога целиком:\n```text\nshop.example.com {\n    reverse_proxy shop:8000\n}\nblog.example.com {\n    reverse_proxy blog:2368\n}\n```\n```yaml\nservices:\n  caddy:\n    image: caddy:2-alpine\n    ports:\n      - \"80:80\"\n      - \"443:443\"\n    volumes:\n      - ./Caddyfile:/etc/caddy/Caddyfile:ro\n      - caddy_data:/data\n    restart: unless-stopped\n\nvolumes:\n  caddy_data:\n```\nСертификаты Caddy получит и продлит сам, заголовки о посетителе тоже добавит. Том `caddy_data` обязателен: без него сертификаты запрашиваются при каждом пересоздании, и Let's Encrypt вас временно заблокирует за частые запросы.\n\n### Traefik: настройка метками\n**Traefik** читает настройки прямо из меток контейнеров. Добавили новый сервис — прокси узнал о нём сам:\n```yaml\nservices:\n  traefik:\n    image: traefik:v3\n    command:\n      - --providers.docker=true\n      - --providers.docker.exposedbydefault=false\n      - --entrypoints.web.address=:80\n    ports: [\"80:80\"]\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock:ro\n  shop:\n    image: anna/shop:1.0\n    labels:\n      - traefik.enable=true\n      - traefik.http.routers.shop.rule=Host(`shop.example.com`)\n      - traefik.http.services.shop.loadbalancer.server.port=8000\n```\nУдобно, когда сервисов много и они часто меняются. Цена — доступ к `docker.sock`, а это почти права администратора. О рисках поговорим в уроке про безопасность.\n\n### Что выбрать\n- один-два сайта, хочется HTTPS без забот — **Caddy**;\n- много сервисов, которые часто меняются — **Traefik**;\n- нужна тонкая настройка или уже есть опыт — **nginx**.\n\n## Проверка без домена\nЧтобы испытать настройку на своём компьютере, передайте нужный адрес в заголовке:\n```bash\ncurl -H \"Host: shop.example.com\" http://localhost\n```\nnginx выберет сайт по заголовку `Host`, как если бы вы открыли настоящий домен. Для браузера можно использовать адреса вида `shop.localhost`: они всегда ведут на ваш компьютер.\n\n## Общий прокси для разных проектов\nЕсли магазин и блог — отдельные проекты Compose, им нужна общая сеть. Создайте её один раз и объявите внешней:\n```bash\ndocker network create proxy-net\n```\n```yaml\nservices:\n  shop:\n    image: anna/shop:1.0\n    networks: [proxy-net, default]\n\nnetworks:\n  proxy-net:\n    external: true\n```\n`external: true` говорит Compose: сеть уже есть, не создавай и не удаляй её. `default` — обычная сеть проекта, в ней остаётся база.\n\n## Итоги\n- Обратный прокси принимает все запросы и раздаёт их контейнерам по имени.\n- Порты 80 и 443 открывает только прокси.\n- `502` — программа за прокси не отвечает.\n- Caddy сам получает сертификаты HTTPS, их обязательно хранят в томе.",
  "tasks": [
   {
    "q": "Направьте запросы сайта в контейнер программы.\n\nЧто нужно написать:\nНастройку nginx: блок server, порт 80, адрес shop.example.com, все запросы передаются контейнеру shop на порт 8000. Передайте программе заголовок Host.",
    "lang": "text",
    "starter": "",
    "solution": "server {\n    listen 80;\n    server_name shop.example.com;\n\n    location / {\n        proxy_pass http://shop:8000;\n        proxy_set_header Host $host;\n    }\n}",
    "method": "Имя shop работает, если nginx и программа в одной сети Docker. Без заголовка Host программа увидит имя shop вместо настоящего адреса сайта.",
    "tests": [
     {
      "check": "has(/listen\\s+80;/) && has(/server_name\\s+shop\\.example\\.com;/)",
      "label": "Описан сайт shop.example.com на порту 80"
     },
     {
      "check": "has(/location\\s+\\/\\s*\\{[\\s\\S]*proxy_pass\\s+http:\\/\\/shop:8000\\/?;/)",
      "label": "Запросы идут в контейнер shop на порт 8000"
     },
     {
      "check": "has(/proxy_set_header\\s+Host\\s+\\$(host|http_host);/)",
      "label": "Передаётся заголовок Host"
     }
    ]
   },
   {
    "q": "Опишите прокси и программу в Compose.\n\nЧто нужно написать:\nФайл compose.yaml: сервис proxy (nginx:1.27-alpine, порт 80 на 80, файл ./nginx.conf подключён в /etc/nginx/conf.d/default.conf только для чтения) и сервис shop (образ anna/shop:1.0) без открытых портов.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  proxy:\n    image: nginx:1.27-alpine\n    ports:\n      - \"80:80\"\n    volumes:\n      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro\n    depends_on:\n      - shop\n  shop:\n    image: anna/shop:1.0",
    "method": "Наружу открыт только прокси. К программе он обращается по имени сервиса внутри сети проекта.",
    "tests": [
     {
      "check": "svc(\"proxy\").image === \"nginx:1.27-alpine\" && svc(\"proxy\").port(80, 80)",
      "label": "proxy открыт на порту 80"
     },
     {
      "check": "(svc(\"proxy\").vol(\"./nginx.conf\", \"/etc/nginx/conf.d/default.conf\") || {}).ro === true",
      "label": "Настройка подключена только для чтения"
     },
     {
      "check": "svc(\"shop\").image === \"anna/shop:1.0\" && svc(\"shop\").ports.length === 0",
      "label": "shop не открывает порты"
     }
    ]
   },
   {
    "q": "В настройке написано:\nlocation /api/ { proxy_pass http://api:8000/; }\nПосетитель открыл /api/users/5.\n\nЧто нужно написать:\nАдрес, который увидит программа api (начиная со знака /).",
    "lang": "text",
    "starter": "",
    "solution": "/users/5",
    "method": "Знак / в конце proxy_pass заменяет совпавшую часть /api/ на /. Без него программа получила бы /api/users/5.",
    "tests": [
     {
      "check": "code.trim().startsWith(\"/\")",
      "label": "Адрес начинается со знака /"
     },
     {
      "check": "!/^\\/api/.test(code.trim())",
      "label": "Часть /api/ отрезана"
     },
     {
      "check": "code.trim() === \"/users/5\"",
      "label": "Адрес определён верно"
     }
    ]
   },
   {
    "q": "Вы изменили настройку nginx в сервисе proxy. Примените её без остановки сайта.\n\nЧто нужно написать:\nДве команды Compose: проверить настройку внутри proxy, затем применить её.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose exec proxy nginx -t\ndocker compose exec proxy nginx -s reload",
    "method": "reload запускает новые процессы с новой настройкой, а старые дослуживают текущих посетителей. Проверка заранее защищает от опечатки.",
    "tests": [
     {
      "check": "cmd(\"docker compose exec\", c => c.pos.join(\" \") === \"proxy nginx -t\")",
      "label": "Настройка проверяется"
     },
     {
      "check": "cmd(\"docker compose exec\", c => c.pos.join(\" \") === \"proxy nginx -s reload\")",
      "label": "Настройка применяется без остановки"
     },
     {
      "check": "order(at(\"docker compose exec\", c => /-t$/.test(c.args)), at(\"docker compose exec\", c => /reload/.test(c.args)))",
      "label": "Проверка идёт первой"
     }
    ]
   },
   {
    "q": "Настройте сайт с автоматическим HTTPS.\n\nЧто нужно написать:\nФайл compose.yaml: сервис caddy (образ caddy:2-alpine), порты 80 и 443, файл ./Caddyfile в /etc/caddy/Caddyfile только для чтения, том caddy_data в /data (объявите его).",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  caddy:\n    image: caddy:2-alpine\n    ports:\n      - \"80:80\"\n      - \"443:443\"\n    volumes:\n      - ./Caddyfile:/etc/caddy/Caddyfile:ro\n      - caddy_data:/data\n\nvolumes:\n  caddy_data:",
    "method": "Порт 80 нужен для получения сертификата и перехода на HTTPS. В томе хранятся сертификаты, без него их пришлось бы запрашивать заново.",
    "tests": [
     {
      "check": "svc(\"caddy\").image === \"caddy:2-alpine\" && svc(\"caddy\").port(80, 80) && svc(\"caddy\").port(443, 443)",
      "label": "Открыты порты 80 и 443"
     },
     {
      "check": "(svc(\"caddy\").vol(\"./Caddyfile\", \"/etc/caddy/Caddyfile\") || {}).ro === true",
      "label": "Подключён Caddyfile"
     },
     {
      "check": "!!svc(\"caddy\").vol(\"caddy_data\", \"/data\") && !!y.volumes && \"caddy_data\" in y.volumes",
      "label": "Сертификаты хранятся в объявленном томе"
     }
    ]
   },
   {
    "q": "Напишите Caddyfile для двух сайтов.\n\nЧто нужно написать:\nНастройку Caddy: shop.example.com ведёт в контейнер shop на порт 8000, blog.example.com — в контейнер blog на порт 2368.",
    "lang": "text",
    "starter": "",
    "solution": "shop.example.com {\n    reverse_proxy shop:8000\n}\nblog.example.com {\n    reverse_proxy blog:2368\n}",
    "method": "Больше ничего не нужно: сертификаты и заголовки о посетителе Caddy добавит сам.",
    "tests": [
     {
      "check": "has(/shop\\.example\\.com\\s*\\{/) && has(/blog\\.example\\.com\\s*\\{/)",
      "label": "Описаны оба сайта"
     },
     {
      "check": "has(/shop\\.example\\.com\\s*\\{[^}]*reverse_proxy\\s+(http:\\/\\/)?shop:8000/)",
      "label": "Магазин ведёт в shop:8000"
     },
     {
      "check": "has(/blog\\.example\\.com\\s*\\{[^}]*reverse_proxy\\s+(http:\\/\\/)?blog:2368/)",
      "label": "Блог ведёт в blog:2368"
     }
    ]
   },
   {
    "q": "Распределите нагрузку между двумя копиями программы.\n\nЧто нужно написать:\nНастройку nginx: группа upstream с именем pool из серверов app1:8000 и app2:8000 с выбором наименее занятого; блок server на порту 80, который передаёт все запросы в эту группу.",
    "lang": "text",
    "starter": "",
    "solution": "upstream pool {\n    least_conn;\n    server app1:8000;\n    server app2:8000;\n}\nserver {\n    listen 80;\n    location / {\n        proxy_pass http://pool;\n    }\n}",
    "method": "В proxy_pass вместо имени контейнера пишут имя группы. Если одна копия не ответит, nginx отправит запрос другой.",
    "tests": [
     {
      "check": "has(/upstream\\s+pool\\s*\\{[^}]*server\\s+app1:8000;[^}]*server\\s+app2:8000;/) || has(/upstream\\s+pool\\s*\\{[^}]*server\\s+app2:8000;[^}]*server\\s+app1:8000;/)",
      "label": "Группа pool содержит обе копии"
     },
     {
      "check": "has(/upstream\\s+pool\\s*\\{[^}]*least_conn;/)",
      "label": "Выбирается наименее занятая копия"
     },
     {
      "check": "has(/listen\\s+80;/) && has(/proxy_pass\\s+http:\\/\\/pool\\/?;/)",
      "label": "Запросы передаются в группу"
     }
    ]
   },
   {
    "q": "Прокси общий для нескольких проектов и живёт в готовой сети proxy-net.\n\nЧто нужно написать:\nФайл compose.yaml проекта: сервис shop (образ anna/shop:1.0) в сетях proxy-net и default; сервис db (образ postgres:16-alpine) только в обычной сети проекта. Сеть proxy-net объявите внешней.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  shop:\n    image: anna/shop:1.0\n    networks: [proxy-net, default]\n  db:\n    image: postgres:16-alpine\n\nnetworks:\n  proxy-net:\n    external: true",
    "method": "Если у сервиса есть раздел networks, обычную сеть нужно назвать явно: default. База в proxy-net не входит, поэтому другие проекты её не видят.",
    "tests": [
     {
      "check": "svc(\"shop\").image === \"anna/shop:1.0\" && svc(\"shop\").nets.slice().sort().join() === \"default,proxy-net\"",
      "label": "shop состоит в обеих сетях"
     },
     {
      "check": "svc(\"db\").image === \"postgres:16-alpine\" && !svc(\"db\").nets.includes(\"proxy-net\")",
      "label": "db не видна в общей сети"
     },
     {
      "check": "!!y.networks && !!y.networks[\"proxy-net\"] && y.networks[\"proxy-net\"].external === true",
      "label": "Сеть proxy-net объявлена внешней"
     }
    ]
   },
   {
    "q": "Поднимите два сайта за одним nginx.\n\nЧто сделать:\n1. В compose.yaml опишите proxy (nginx с портом 8080:80 и своей настройкой), site1 и site2 (образ nginx:1.27-alpine, у каждого своя папка со страницей).\n2. В nginx.conf сделайте два блока server: one.localhost ведёт в site1, two.localhost — в site2.\n3. Запустите проект.\n4. Проверьте: curl -H \"Host: one.localhost\" http://localhost:8080 и то же для two.localhost.\n\nРезультат:\nОдин и тот же порт отдаёт разные страницы в зависимости от адреса.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "# nginx.conf\n# server { listen 80; server_name one.localhost; location / { proxy_pass http://site1; } }\n# server { listen 80; server_name two.localhost; location / { proxy_pass http://site2; } }\ndocker compose up -d\ncurl -H \"Host: one.localhost\" http://localhost:8080\ncurl -H \"Host: two.localhost\" http://localhost:8080",
    "method": "Если адрес не подошёл ни к одному server_name, nginx выберет первый блок. Поэтому порядок блоков имеет значение."
   },
   {
    "q": "Вызовите ошибку 502 и устраните её.\n\nЧто сделать:\n1. В проекте из прошлой задачи остановите site1: docker compose stop site1.\n2. Откройте первый сайт и посмотрите код ответа: curl -I.\n3. Прочитайте журнал: docker compose logs proxy.\n4. Запустите site1 снова и повторите запрос.\n\nРезультат:\nБез site1 приходит 502 Bad Gateway (или 504 после ожидания), в журнале видно причину. После запуска всё работает.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker compose stop site1\ncurl -I -H \"Host: one.localhost\" http://localhost:8080\ndocker compose logs proxy\ndocker compose start site1\ncurl -I -H \"Host: one.localhost\" http://localhost:8080",
    "method": "Код 5xx от прокси означает проблему за ним. Начинайте с docker compose ps и журнала прокси."
   }
  ],
  "quiz": [
   {
    "q": "Что делает обратный прокси?",
    "o": [
     "Хранит резервные копии",
     "Принимает запросы и передаёт их нужному контейнеру",
     "Собирает образы",
     "Удаляет старые контейнеры"
    ],
    "a": 1,
    "e": "Посетитель видит один адрес, а внутри работает много программ."
   },
   {
    "q": "Каким контейнерам за прокси нужны открытые порты?",
    "o": [
     "Всем",
     "Никаким, порты открывает только прокси",
     "Только базе данных",
     "Только первому"
    ],
    "a": 1,
    "e": "Внутри сети Docker порты доступны и так."
   },
   {
    "q": "Что означает ошибка 502 от nginx?",
    "o": [
     "Страница не найдена",
     "Программа за прокси не отвечает",
     "Неверный пароль",
     "Сертификат просрочен"
    ],
    "a": 1,
    "e": "Проверьте контейнер программы, сеть и порт."
   },
   {
    "q": "Чем отличается proxy_pass http://api:8000/; от записи без знака / в конце?",
    "o": [
     "Со знаком / часть location отрезается от адреса",
     "Ничем",
     "Со знаком / работает HTTPS",
     "Без знака / запрос не дойдёт"
    ],
    "a": 0,
    "e": "Для location /api/ запрос /api/users станет /users."
   },
   {
    "q": "Зачем передавать X-Forwarded-For?",
    "o": [
     "Чтобы ускорить сайт",
     "Чтобы включить HTTPS",
     "Чтобы сжать ответ",
     "Чтобы программа знала настоящий адрес посетителя"
    ],
    "a": 3,
    "e": "Иначе она видит только адрес прокси."
   },
   {
    "q": "Почему данные Caddy хранят в томе?",
    "o": [
     "Там лежат сертификаты, их нельзя запрашивать слишком часто",
     "Caddy не работает без базы",
     "Там лежит код сайта",
     "Чтобы ускорить запуск"
    ],
    "a": 0,
    "e": "Let's Encrypt ограничивает число запросов."
   },
   {
    "q": "Как Traefik узнаёт о новых сервисах?",
    "o": [
     "Сканирует интернет",
     "Из Dockerfile",
     "Читает метки контейнеров",
     "Их вносят вручную в nginx.conf"
    ],
    "a": 2,
    "e": "Для этого ему нужен доступ к docker.sock."
   },
   {
    "q": "Какой командой проверить настройку nginx перед применением?",
    "o": [
     "nginx -s reload",
     "nginx -t",
     "nginx --version",
     "docker inspect"
    ],
    "a": 1,
    "e": "С ошибкой в файле nginx может не подняться после перезапуска."
   },
   {
    "q": "Файл на 5 МБ не загружается, ошибка 413. Что изменить?",
    "o": [
     "proxy_read_timeout",
     "server_name",
     "client_max_body_size",
     "listen"
    ],
    "a": 2,
    "e": "По умолчанию nginx принимает не больше 1 МБ."
   },
   {
    "q": "Что означает external: true у сети в Compose?",
    "o": [
     "Сеть уже создана, Compose её не создаёт и не удаляет",
     "Сеть открыта в интернет",
     "Сеть находится на другом сервере",
     "Сеть работает только снаружи"
    ],
    "a": 0,
    "e": "Так несколько проектов подключаются к общему прокси."
   }
  ]
 }
]);
