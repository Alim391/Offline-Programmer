addLessons("fastapi", [
 {
  "id": "fa-2-1",
  "body": "## О чём этот урок\nПервое приложение вы уже запустили, параметры принимать умеете. Теперь разберёмся, что происходит вокруг вашего кода: что именно ставит `pip`, как сервер находит приложение, зачем фреймворку аннотации типов, когда писать `async def` и как разложить проект по файлам, чтобы через месяц в нём не заблудиться.\n\n## Установка без сюрпризов\nСама библиотека `fastapi` сервера не содержит. Поэтому есть два способа установки:\n- `pip install fastapi` — только фреймворк со Starlette и Pydantic. Запустить приложение нечем, сервер ставят отдельно: `pip install uvicorn`;\n- `pip install \"fastapi[standard]\"` — то же плюс Uvicorn, команда `fastapi`, разбор форм и файлов (`python-multipart`), проверка адресов почты (`email-validator`), чтение настроек (`pydantic-settings`) и HTTP-клиент для тестов.\n\nДля обучения и большинства проектов берите второй вариант. Часть в квадратных скобках называется **extra** — набор необязательных зависимостей.\n\nКаждому проекту нужно своё виртуальное окружение: разные проекты могут требовать разные версии.\n```bash\nmkdir shop && cd shop\npython -m venv .venv\nsource .venv/bin/activate          # Windows: .venv\\Scripts\\activate\npip install \"fastapi[standard]\"\npip freeze > requirements.txt      # записали точные версии\n```\nПапку `.venv` добавьте в `.gitignore`: в репозитории хранят список пакетов, а не сами пакеты. Коллега восстановит окружение командой `pip install -r requirements.txt`.\n\nПочему важны точные версии? Номер версии FastAPI начинается с нуля (`0.…`). По договорённости авторов изменения, ломающие старый код, могут появиться при росте среднего числа. Поэтому обновляйте библиотеку осознанно: подняли версию, прогнали тесты, сохранили новый список.\n\nПроверить, что установлено в **текущем** окружении, можно из самого Python:\n```python\nfrom importlib.metadata import PackageNotFoundError, version\n\nfor name in [\"fastapi\", \"такого-пакета-нет\"]:\n    try:\n        print(name, \"есть, версия начинается с\", version(name).split(\".\")[0])\n    except PackageNotFoundError:\n        print(name, \"не установлен\")\n# fastapi есть, версия начинается с 0\n# такого-пакета-нет не установлен\n```\n\n> Ошибка ModuleNotFoundError: No module named 'fastapi' почти всегда значит одно: окружение не активировано.\n\n## Кто принимает запросы: Uvicorn и ASGI\nВаш файл `main.py` не умеет слушать сеть. Это делает **сервер**, а приложение лишь отвечает на вопросы сервера. Чтобы любой сервер подходил к любому фреймворку, придумали общий договор — **ASGI** (Asynchronous Server Gateway Interface). Вы знаете Flask: там похожий договор называется WSGI, только он синхронный.\n\nПо договору приложение — это асинхронная функция (или объект, который можно вызвать) с тремя аргументами:\n- `scope` — словарь со сведениями о запросе: метод, путь, заголовки;\n- `receive` — функция, которой приложение читает тело запроса;\n- `send` — функция, которой приложение отправляет ответ по частям.\n\nВот целое приложение без всякого фреймворка. Сервер здесь изображает функция `main`:\n```python\nimport asyncio\n\nasync def app(scope, receive, send):\n    text = f\"{scope['method']} {scope['path']}\"\n    await send({\"type\": \"http.response.start\", \"status\": 200,\n                \"headers\": [(b\"content-type\", b\"text/plain\")]})\n    await send({\"type\": \"http.response.body\", \"body\": text.encode()})\n\nasync def main():\n    async def receive():\n        return {\"type\": \"http.request\", \"body\": b\"\", \"more_body\": False}\n\n    async def send(message):\n        print(message[\"type\"], message.get(\"status\", message.get(\"body\")))\n\n    await app({\"type\": \"http\", \"method\": \"GET\", \"path\": \"/ping\", \"headers\": []}, receive, send)\n\nasyncio.run(main())\n# http.response.start 200\n# http.response.body b'GET /ping'\n```\nОбъект `app = FastAPI()` вызывается точно так же. Всё остальное — маршруты, проверка, JSON — фреймворк делает между получением `scope` и двумя вызовами `send`.\n\n### Две команды запуска\nКоманда `fastapi` — удобная обёртка над Uvicorn:\n- `fastapi dev` — для разработки: следит за файлами и перезапускается, слушает `127.0.0.1`, то есть сервер виден только вам;\n- `fastapi run` — для настоящей работы: без перезапуска, слушает `0.0.0.0`, то есть доступен всей сети.\n\nЕсли не указать файл, команда ищет его сама в таком порядке: `main.py`, `app.py`, `api.py`, затем те же имена в папке `app`. Внутри она ищет объект с именем `app` или `api`. В начале вывода видно, что нашлось:\n```text\nUsing import string: app.main:app\nServer started at http://127.0.0.1:8000\nDocumentation at http://127.0.0.1:8000/docs\n```\n**Строка импорта** `app.main:app` читается так: слева от двоеточия — модуль (файл `app/main.py`, вместо косой черты точка), справа — имя переменной. Напрямую Uvicorn запускают с той же строкой:\n```bash\nuvicorn app.main:app --reload --host 127.0.0.1 --port 8001\nuvicorn app.main:app --workers 4        # четыре процесса; вместе с --reload нельзя\n```\nЗапускайте команду из **корня проекта** — папки, в которой лежит `app`, а не изнутри неё.\n\n### Читаем ошибки запуска\n- `Could not import module \"main\"` — нет такого файла или вы не в той папке;\n- `Attribute \"app\" not found in module \"main\"` — файл найден, но переменная названа иначе;\n- `address already in use` — порт занят, чаще всего вашим же забытым сервером. Остановите его (Ctrl+C) или возьмите другой порт.\n\n## Проверяем без браузера: TestClient\nОткрывать страницу после каждой правки утомительно. `TestClient` вызывает приложение прямо из Python: сервер и сеть не нужны. В этом курсе мы будем показывать ответы именно так.\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\n@app.get(\"/square/{n}\")\ndef square(n: int):\n    return {\"n\": n, \"square\": n * n}\n\nclient = TestClient(app)\nresponse = client.get(\"/square/7\")\nprint(response.status_code, response.json())    # 200 {'n': 7, 'square': 49}\nprint(client.get(\"/square/x\").status_code)      # 422\n```\nУ ответа есть `status_code`, `json()`, `text` и `headers`. Такой код можно положить в тест для pytest.\n\n## Аннотации типов: как FastAPI их читает\nОбычный Python аннотации не проверяет: `def f(n: int)` спокойно примет строку. Но он их **сохраняет**, и любая программа может их прочитать. На этом построен весь FastAPI. Функция `inspect.signature` показывает параметры другой функции:\n```python\nimport inspect\nfrom typing import Annotated\n\ndef search(q: str, limit: int = 10, note: Annotated[str, \"до 50 букв\"] = \"\"):\n    pass\n\nfor name, p in inspect.signature(search).parameters.items():\n    required = p.default is inspect.Parameter.empty\n    print(name, p.annotation, \"обязательный\" if required else repr(p.default))\n# q <class 'str'> обязательный\n# limit <class 'int'> 10\n# note typing.Annotated[str, 'до 50 букв'] ''\n```\nВидите? Имя, тип и значение по умолчанию — это всё, что нужно для разбора запроса. При запуске приложения FastAPI один раз изучает каждый обработчик и составляет план: что откуда взять и во что превратить.\n\n`Annotated[str, X]` означает «тип `str`, а рядом заметка X». Проверяющие программы видят обычную строку, а FastAPI читает заметку: в ней лежат `Query(...)` или `Path(...)`.\n\nСделаем крошечную модель: вызовем функцию, преобразовав строки по аннотациям.\n```python\nimport inspect\n\ndef call(func, raw):\n    args = {}\n    for name, p in inspect.signature(func).parameters.items():\n        if name in raw:\n            args[name] = p.annotation(raw[name])\n        elif p.default is p.empty:\n            return f\"нет обязательного параметра {name}\"\n    return func(**args)\n\ndef total(price: float, count: int = 1):\n    return price * count\n\nprint(call(total, {\"price\": \"2.5\", \"count\": \"4\"}))   # 10.0\nprint(call(total, {\"price\": \"2.5\"}))                 # 2.5\nprint(call(total, {\"count\": \"4\"}))                   # нет обязательного параметра price\n```\nОтсюда практический вывод: аннотация в FastAPI — не украшение, а часть программы. Поменяли `int` на `str` — изменилось поведение, ответ `422` и документация.\n\n## async и await в обработчиках\nСервер работает в одном потоке с **циклом событий**. Пока один запрос ждёт базу или чужой API, цикл занимается другими. Но переключиться он может только там, где стоит `await`. Отсюда три вида обработчиков:\n- `async def` с `await` внутри — ожидание отдано циклу, сервер свободен;\n- обычный `def` — FastAPI сам уводит его в **пул потоков**, поэтому медленный код не мешает остальным;\n- `async def` с медленным кодом без `await` — ошибка: цикл стоит, **все** клиенты ждут.\n\nОтправим по четыре одновременных запроса обработчикам, каждый из которых ждёт полсекунды:\n```text\nasync def + await asyncio.sleep(0.5)    все четыре ответа через 0.5 с\ndef       + time.sleep(0.5)             все четыре ответа через 0.5 с\nasync def + time.sleep(0.5)             все четыре ответа через 2.0 с\n```\nТретья строка — очередь: пока спит первый запрос, остальные даже не начались. На `/ping` сервер в это время тоже не отвечает.\n\nКак выбирать:\n- библиотека асинхронная, её вызывают через `await` (`httpx.AsyncClient`, асинхронный драйвер базы) — пишите `async def`;\n- библиотека обычная (`requests`, `sqlite3`, `time.sleep`) — пишите `def`;\n- ждать нечего, только вернуть словарь — подойдёт и то и другое.\n\nПул потоков не бесконечный: по умолчанию в нём 40 мест. Сорок первый медленный запрос подождёт, пока кто-то закончит.\n\nНесколько независимых ожиданий внутри обработчика запускайте вместе:\n```python\nimport asyncio\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\nasync def load_price(item_id):\n    await asyncio.sleep(0.1)        # как будто ждём чужой сервис\n    return item_id * 100\n\nasync def load_stock(item_id):\n    await asyncio.sleep(0.1)\n    return item_id + 2\n\n@app.get(\"/items/{item_id}\")\nasync def item(item_id: int):\n    price, stock = await asyncio.gather(load_price(item_id), load_stock(item_id))\n    return {\"price\": price, \"stock\": stock}\n\nprint(TestClient(app).get(\"/items/3\").json())    # {'price': 300, 'stock': 5}\n```\nОба ожидания займут 0.1 секунды, а не 0.2.\n\n### Забытый await\nВызов `load_price(3)` без `await` ничего не загружает, а возвращает объект-корутину. Если вернуть его из обработчика, клиент получит `500`, а в журнале появится подсказка: `RuntimeWarning: coroutine 'load_price' was never awaited`. Запомните её в лицо.\n\n## APIRouter: делим приложение на части\nКогда обработчиков становится больше десятка, один файл превращается в свалку. `APIRouter` — это набор маршрутов без собственного сервера. Вы объявляете их теми же декораторами, а потом подключаете к приложению через `include_router`.\n```python\nfrom fastapi import APIRouter, FastAPI\nfrom fastapi.testclient import TestClient\n\nrouter = APIRouter(prefix=\"/books\", tags=[\"Книги\"])\n\n@router.get(\"\")\ndef list_books():\n    return [\"Дюна\", \"Мы\"]\n\n@router.get(\"/popular\")\ndef popular():\n    return [\"Дюна\"]\n\n@router.get(\"/{book_id}\")\ndef get_book(book_id: int):\n    return {\"id\": book_id}\n\napp = FastAPI()\napp.include_router(router, prefix=\"/api/v1\")\n\nclient = TestClient(app)\nprint(client.get(\"/api/v1/books\").json())            # ['Дюна', 'Мы']\nprint(client.get(\"/api/v1/books/popular\").json())    # ['Дюна']\nprint(client.get(\"/books\").status_code)              # 404\nprint(list(app.openapi()[\"paths\"]))\n# ['/api/v1/books', '/api/v1/books/popular', '/api/v1/books/{book_id}']\n```\nЧто здесь важно:\n- `prefix` начинается с `/` и не заканчивается на `/`, иначе роутер не создастся. Путь складывается из трёх частей: префикс подключения, префикс роутера, путь в декораторе;\n- `tags` собирают маршруты в одну группу на странице `/docs`;\n- пустой путь `\"\"` даёт адрес `/books`, а `\"/\"` — адрес `/books/`. Это разные адреса. Если клиент ошибся косой чертой, сервер ответит `307` и перенаправит на правильный. Выберите один вид для всего проекта;\n- внутри роутера действует прежнее правило: конкретный путь `/popular` стоит выше шаблона `/{book_id}`;\n- `app.openapi()` возвращает описание API. По нему удобно проверить, какие адреса получились.\n\nОдин роутер можно подключить дважды с разными префиксами, например `/v1` и `/latest`. Роутер может подключать другие роутеры — тем же методом `include_router`.\n\n## Структура проекта\nСтрогих требований у FastAPI нет, но удачная схема давно сложилась:\n```text\nshop/\n  app/\n    __init__.py\n    main.py            создаёт app и подключает роутеры\n    config.py          настройки\n    routers/\n      __init__.py\n      books.py         обработчики /books\n      users.py         обработчики /users\n    schemas/           описания входных и выходных данных\n    services/          логика: расчёты, правила, обращения к базе\n  tests/\n    test_books.py\n  requirements.txt\n  .gitignore\n```\nФайл `app/main.py` остаётся коротким:\n```text\nfrom fastapi import FastAPI\n\nfrom app.routers import books, users\n\napp = FastAPI(title=\"Магазин\")\napp.include_router(books.router, prefix=\"/api/v1\")\napp.include_router(users.router, prefix=\"/api/v1\")\n```\nКаждый слой знает только о нижнем: роутер разбирает запрос и вызывает службу, служба считает и ничего не знает о HTTP. Тогда расчёт скидки можно проверить обычным тестом, без запросов.\n\nВ большом проекте удобнее делить **по темам**: папка `books` со своими `router.py`, `schemas.py`, `service.py`, рядом папка `users` с тем же набором. Всё о книгах лежит в одном месте. Начинайте с первой схемы и переходите ко второй, когда роутеров станет больше десяти.\n\n### Круговой импорт\nСамая частая беда новичка: `books.py` пишет `from app.main import app`, а `main.py` импортирует `books.py`. Файлы ждут друг друга, и Python сообщает: `cannot import name 'app' from partially initialized module`. Решение — импорт идёт только в одну сторону: `main` знает о роутерах, роутеры о `main` не знают. Ради этого и придуман `APIRouter`. Общие вещи выносите в третий файл, например `config.py`.\n\n### Фабрика приложения\nЗнакомый по Flask приём работает и здесь: приложение создаёт функция. Тестам удобно получать каждый раз новое приложение с другими настройками.\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\n\ndef create_app(debug: bool = False) -> FastAPI:\n    app = FastAPI(docs_url=\"/docs\" if debug else None)\n\n    @app.get(\"/ping\")\n    def ping():\n        return {\"ok\": True}\n\n    return app\n\nprint(TestClient(create_app(debug=True)).get(\"/docs\").status_code)    # 200\nprint(TestClient(create_app()).get(\"/docs\").status_code)              # 404\n```\nЗапуск такой функции через Uvicorn: `uvicorn app.main:create_app --factory`.\n\n## Типичные ошибки\n- Установили `fastapi` без `[standard]` и удивляетесь, что команда `fastapi dev` не работает.\n- Запустили `fastapi dev` на настоящем сервере. Он следит за файлами, работает в один процесс и предназначен только для разработки.\n- Написали `async def` «для скорости», а внутри вызываете `requests` или `time.sleep`.\n- Назвали свой файл `fastapi.py` или `typing.py` — он заслонит библиотеку.\n- Создали роутер и забыли `include_router`: все его адреса отвечают `404`.\n\n## Итоги\n- `fastapi[standard]` ставит всё нужное, точные версии хранят в `requirements.txt`.\n- Uvicorn принимает соединения и вызывает приложение по договору ASGI.\n- `fastapi dev` — для разработки, `fastapi run` — для работы; `модуль:объект` указывает на приложение.\n- Аннотации читаются через `inspect` и управляют разбором запроса.\n- С `await` — `async def`, с обычными библиотеками — `def`, медленный код в `async def` останавливает сервер.\n- Роутеры лежат в отдельных файлах, а импорт идёт в одну сторону.",
  "tasks": [
   {
    "q": "Uvicorn получает строку импорта вида «модуль:объект». Определите, какой файл он откроет и какую переменную возьмёт.\n\nВходные данные:\nОдна строка — строка импорта. Модуль — имена через точку, например app.main.\n\nВыходные данные:\nДве строки: «файл: ПУТЬ» (папки через «/», в конце .py) и «объект: ИМЯ». Если в строке нет двоеточия или одна из частей пустая, выведите одну строку «нужен вид модуль:объект».",
    "lang": "python",
    "starter": "",
    "solution": "module, colon, name = input().strip().partition(\":\")\nif module and name:\n    print(\"файл: \" + module.replace(\".\", \"/\") + \".py\")\n    print(\"объект: \" + name)\nelse:\n    print(\"нужен вид модуль:объект\")",
    "method": "partition делит строку по первому двоеточию и не падает, если его нет: тогда две последние части пустые. Точки в имени модуля соответствуют папкам, поэтому app.main — это файл app/main.py.",
    "tests": [
     {
      "input": "app.main:app",
      "expected": "файл: app/main.py\nобъект: app"
     },
     {
      "input": "main.py",
      "expected": "нужен вид модуль:объект"
     },
     {
      "input": "shop.web.server:api",
      "expected": "файл: shop/web/server.py\nобъект: api"
     }
    ]
   },
   {
    "q": "Подготовьте новый проект FastAPI из терминала Linux или macOS.\n\nЧто нужно написать:\nЧетыре команды по порядку, каждая с новой строки: создать виртуальное окружение в папке .venv; активировать его; установить FastAPI вместе со стандартным набором дополнений (сервер, команда fastapi и остальное); запустить файл main.py в режиме разработки с автоматическим перезапуском на порту 8001.",
    "lang": "bash",
    "starter": "",
    "solution": "python -m venv .venv\nsource .venv/bin/activate\npip install \"fastapi[standard]\"\nfastapi dev main.py --port 8001",
    "method": "Сначала окружение, потом установка: иначе пакеты попадут в общий Python. Квадратные скобки берут в кавычки, потому что некоторые оболочки считают их шаблоном имён файлов. Режим dev включает перезапуск сам. То же самое делает uvicorn main:app --reload --port 8001.",
    "tests": [
     {
      "check": "(t => { const a = t.findIndex(x => /^python(3(\\.\\d+)?)? -m venv (\\.\\/)?\\.venv\\/?$/.test(x)), b = t.findIndex(x => /^(source|\\.) (\\.\\/)?\\.venv\\/bin\\/activate$/.test(x)); return a >= 0 && b > a; })(cmds.map(c => c.text))",
      "label": "Окружение создано и затем активировано"
     },
     {
      "check": "(t => { const a = t.findIndex(x => /\\.venv\\/bin\\/activate$/.test(x)), b = t.findIndex(x => /^(python(3(\\.\\d+)?)? -m )?pip3? install (-U |--upgrade )?fastapi\\[standard\\]([=<>~!]=?[\\d.]+)?$/.test(x)); return a >= 0 && b > a; })(cmds.map(c => c.text))",
      "label": "Стандартный набор установлен после активации"
     },
     {
      "check": "(x => (/^fastapi dev\\b/.test(x) && / (\\.\\/)?main\\.py( |$)/.test(x) && !/--no-reload/.test(x) || /^(python3? -m )?uvicorn\\b/.test(x) && / main:app( |$)/.test(x) && / --reload( |$)/.test(x)) && / --port[ =]8001( |$)/.test(x))(cmds.length ? cmds[cmds.length - 1].text : \"\")",
      "label": "Последней запускается разработка на порту 8001"
     }
    ]
   },
   {
    "q": "Команда fastapi dev без аргументов сама ищет файл приложения. Порядок такой: main.py, app.py, api.py, app/main.py, app/app.py, app/api.py. Повторите этот поиск.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк — пути файлов проекта.\n\nВыходные данные:\nСтрока импорта вида «модуль:app» для первого найденного файла. Если файл лежит в папке app и в проекте есть app/__init__.py, имя модуля начинается с «app.», а если app/__init__.py нет, модуль — просто имя файла без .py. Если ничего не найдено, выведите «укажите файл».",
    "lang": "python",
    "starter": "",
    "solution": "files = {input().strip() for _ in range(int(input()))}\norder = [\"main.py\", \"app.py\", \"api.py\", \"app/main.py\", \"app/app.py\", \"app/api.py\"]\nfor path in order:\n    if path in files:\n        folder, _, name = path.rpartition(\"/\")\n        module = name.removesuffix(\".py\")\n        if folder and \"app/__init__.py\" in files:\n            module = folder + \".\" + module\n        print(module + \":app\")\n        break\nelse:\n    print(\"укажите файл\")",
    "method": "Перебираем не файлы проекта, а список кандидатов: он задаёт порядок. Множество позволяет быстро проверить, есть ли файл. Файл __init__.py превращает папку в пакет, поэтому от него зависит имя модуля. Ветка else у цикла выполняется, если не было break.",
    "tests": [
     {
      "input": "4\napp/__init__.py\napp/main.py\napp/routers/books.py\nrequirements.txt",
      "expected": "app.main:app"
     },
     {
      "input": "3\nREADME.md\napp/api.py\napp/main.py",
      "expected": "main:app"
     },
     {
      "input": "2\nserver.py\ntests/test_api.py",
      "expected": "укажите файл"
     }
    ]
   },
   {
    "q": "Одновременно пришло n запросов к одному адресу. Каждый обработчик ждёт t миллисекунд. Посчитайте, через сколько миллисекунд будет готов последний ответ при трёх способах написать обработчик.\n\nВходные данные:\nОдна строка с тремя целыми числами через пробел: n (от 1 до 10000), t (от 1 до 60000) и p (от 1 до 1000) — число мест в пуле потоков.\n\nВыходные данные:\nТри строки: «async с await: X», «async с блокировкой: X», «def в пуле: X», где X — время в миллисекундах. Остальными затратами пренебрегите.",
    "lang": "python",
    "starter": "",
    "solution": "n, t, p = map(int, input().split())\nprint(\"async с await:\", t)\nprint(\"async с блокировкой:\", n * t)\nprint(\"def в пуле:\", (n + p - 1) // p * t)",
    "method": "С await все запросы ждут одновременно, поэтому нужно t. При блокировке они идут строго друг за другом: n·t. Пул берёт запросы партиями по p штук, число партий — деление с округлением вверх. Видно, что def прекрасно работает, пока запросов не больше, чем мест.",
    "tests": [
     {
      "input": "4 500 40",
      "expected": "async с await: 500\nasync с блокировкой: 2000\ndef в пуле: 500"
     },
     {
      "input": "100 200 40",
      "expected": "async с await: 200\nasync с блокировкой: 20000\ndef в пуле: 600"
     },
     {
      "input": "1 30 1",
      "expected": "async с await: 30\nasync с блокировкой: 30\ndef в пуле: 30"
     }
    ]
   },
   {
    "q": "В коде две ошибки. Обработчик report останавливает весь сервер на две секунды, а price возвращает корутину вместо данных. Функция load_price объявлена в другом файле как async def, она без аргументов. Исправьте оба обработчика, сохранив адреса, имена функций, ожидание в две секунды и ответ report.\n\nЧто нужно написать:\nИсправленный код целиком (импорты и оба обработчика).",
    "lang": "text",
    "starter": "import time\nfrom fastapi import FastAPI\nfrom app.prices import load_price\n\napp = FastAPI()\n\n@app.get(\"/report\")\nasync def report():\n    time.sleep(2)\n    return {\"ready\": True}\n\n@app.get(\"/price\")\nasync def price():\n    return load_price()",
    "solution": "import asyncio\nfrom fastapi import FastAPI\nfrom app.prices import load_price\n\napp = FastAPI()\n\n@app.get(\"/report\")\nasync def report():\n    await asyncio.sleep(2)\n    return {\"ready\": True}\n\n@app.get(\"/price\")\nasync def price():\n    return await load_price()",
    "method": "У report два верных исправления: асинхронное ожидание через await asyncio.sleep(2) или обычный def, который FastAPI отправит в пул потоков. Второй способ нужен, когда асинхронного варианта библиотеки нет. Вызов load_price() только создаёт корутину, а выполняет её await; await разрешён лишь внутри async def.",
    "tests": [
     {
      "check": "(b => !!b && /return\\s*\\{\\s*[\"']ready[\"']\\s*:\\s*True\\s*,?\\s*\\}/.test(b[2]) && (b[1] ? /await\\s+(asyncio\\.)?sleep\\(\\s*2(\\.0)?\\s*\\)/.test(b[2]) && !/time\\.sleep/.test(b[2]) : /(time\\.)?\\bsleep\\(\\s*2(\\.0)?\\s*\\)/.test(b[2]) && !/await|asyncio/.test(b[2])))(code.replace(/#.*$/gm, \"\").match(/@app\\.get\\(\\s*[\"']\\/report[\"']\\s*\\)\\s*\\n(async\\s+)?def\\s+report\\s*\\(\\s*\\)[^:\\n]*:([\\s\\S]*?)(?=\\n@|$(?![\\s\\S]))/))",
      "label": "Обработчик report не останавливает сервер"
     },
     {
      "check": "(b => !!b && /await\\s+load_price\\(\\s*\\)/.test(b[1]) && /\\breturn\\b/.test(b[1]))(code.replace(/#.*$/gm, \"\").match(/@app\\.get\\(\\s*[\"']\\/price[\"']\\s*\\)\\s*\\nasync\\s+def\\s+price\\s*\\(\\s*\\)[^:\\n]*:([\\s\\S]*?)(?=\\n@|$(?![\\s\\S]))/))",
      "label": "Обработчик price дожидается данных"
     },
     {
      "check": "(t => /from\\s+fastapi\\s+import[^\\n]*\\bFastAPI\\b/.test(t) && /from\\s+app\\.prices\\s+import\\s+load_price/.test(t) && (!/asyncio\\.sleep/.test(t) || /^import\\s[^\\n]*\\basyncio\\b/m.test(t)) && (!/time\\.sleep/.test(t) || /^import\\s[^\\n]*\\btime\\b/m.test(t)) && (/(asyncio|time)\\.sleep/.test(t) || /from\\s+(asyncio|time)\\s+import\\s+sleep/.test(t)) && !/return\\s+load_price/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Нужные импорты на месте"
     }
    ]
   },
   {
    "q": "Вызовите функцию так, как это делает FastAPI: возьмите строки из запроса и преобразуйте их по аннотациям. Функции уже написаны в заготовке, допишите call. Значение типа bool пишется как true или false. Параметры, которых у функции нет, пропускаются.\n\nВходные данные:\nПервая строка — имя функции: area, repeat или ticket. Вторая — параметры вида «имя=значение» через пробел (строка может быть пустой). Значения без пробелов.\n\nВыходные данные:\nЕсли всё в порядке — результат функции, напечатанный через print. Иначе по строке на каждую ошибку в порядке параметров функции: «имя: обязателен» или «имя: неверное значение».",
    "lang": "python",
    "starter": "import inspect\n\ndef area(width: float, height: float):\n    return width * height\n\ndef repeat(text: str, times: int = 2):\n    return text * times\n\ndef ticket(age: int, student: bool = False):\n    return 100 if age < 7 or student else 300\n\ndef call(func, raw):\n    ...   # допишите\n\nname = input().strip()\nraw = dict(part.split(\"=\", 1) for part in input().split())\ncall({\"area\": area, \"repeat\": repeat, \"ticket\": ticket}[name], raw)",
    "solution": "import inspect\n\ndef area(width: float, height: float):\n    return width * height\n\ndef repeat(text: str, times: int = 2):\n    return text * times\n\ndef ticket(age: int, student: bool = False):\n    return 100 if age < 7 or student else 300\n\ndef convert(kind, text):\n    if kind is bool:\n        return {\"true\": True, \"false\": False}[text]\n    return kind(text)\n\ndef call(func, raw):\n    args, errors = {}, []\n    for name, p in inspect.signature(func).parameters.items():\n        if name not in raw:\n            if p.default is p.empty:\n                errors.append(f\"{name}: обязателен\")\n            continue\n        try:\n            args[name] = convert(p.annotation, raw[name])\n        except (ValueError, KeyError):\n            errors.append(f\"{name}: неверное значение\")\n    if errors:\n        print(\"\\n\".join(errors))\n    else:\n        print(func(**args))\n\nname = input().strip()\nraw = dict(part.split(\"=\", 1) for part in input().split())\ncall({\"area\": area, \"repeat\": repeat, \"ticket\": ticket}[name], raw)",
    "method": "Функция call ничего не знает о конкретных обработчиках: всё берёт из подписи. Логическое значение нельзя получить через bool(\"false\") — это True, поэтому нужен словарь. Ошибки собираются все сразу, как в настоящем ответе 422, и функция вызывается только при их отсутствии.",
    "tests": [
     {
      "input": "area\nwidth=2.5 height=4 color=red",
      "expected": "10.0"
     },
     {
      "input": "ticket\nstudent=maybe",
      "expected": "age: обязателен\nstudent: неверное значение"
     },
     {
      "input": "ticket\nage=20 student=true",
      "expected": "100"
     }
    ]
   },
   {
    "q": "Напишите файл app/routers/films.py с роутером для фильмов.\n\nЧто нужно написать:\nИмпорт APIRouter; объект router с префиксом /films и меткой «films» в tags; три обработчика GET, возвращающие любые данные: new_films для /films/new, get_film для /films/{film_id}, где film_id — целое число, и list_films для самого адреса /films (без косой черты в конце). Расположите их так, чтобы адрес /films/new работал.",
    "lang": "text",
    "starter": "",
    "solution": "from fastapi import APIRouter\n\nrouter = APIRouter(prefix=\"/films\", tags=[\"films\"])\n\n\n@router.get(\"\")\ndef list_films():\n    return []\n\n\n@router.get(\"/new\")\ndef new_films():\n    return []\n\n\n@router.get(\"/{film_id}\")\ndef get_film(film_id: int):\n    return {\"id\": film_id}",
    "method": "Префикс уже содержит /films, поэтому в декораторах пишут только остаток пути. Пустая строка даёт адрес без косой черты. Путь /new стоит раньше шаблона: иначе слово new попало бы в film_id и клиент получил бы 422.",
    "tests": [
     {
      "check": "(t => /from\\s+fastapi\\s+import[^\\n]*\\bAPIRouter\\b/.test(t) && (m => !!m && /prefix\\s*=\\s*([\"'])\\/films\\1/.test(m[1]) && /tags\\s*=\\s*\\[\\s*([\"'])films\\1\\s*,?\\s*\\]/.test(m[1]))(t.match(/^router\\s*=\\s*APIRouter\\(([\\s\\S]*?)\\)\\s*$/m)))(code.replace(/#.*$/gm, \"\"))",
      "label": "Роутер создан с префиксом и меткой"
     },
     {
      "check": "(t => /@router\\.get\\(\\s*([\"'])\\1\\s*[,)][^\\n]*\\n(async\\s+)?def\\s+list_films\\s*\\(\\s*\\)/.test(t) && /@router\\.get\\(\\s*[\"']\\/\\{film_id\\}[\"'][^\\n]*\\n(async\\s+)?def\\s+get_film\\s*\\(\\s*film_id\\s*:\\s*int\\s*\\)/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Список и один фильм объявлены верно"
     },
     {
      "check": "(t => (a => a >= 0 && a < t.search(/@router\\.get\\(\\s*[\"']\\/\\{film_id\\}[\"']/))(t.search(/@router\\.get\\(\\s*[\"']\\/new[\"'][^\\n]*\\n(async\\s+)?def\\s+new_films\\s*\\(\\s*\\)/)))(code.replace(/#.*$/gm, \"\"))",
      "label": "Адрес /films/new стоит раньше шаблона"
     }
    ]
   },
   {
    "q": "Напишите свой класс Router, похожий на APIRouter. У него есть декоратор get(path), метод include_router(other, prefix=\"\") и метод find(path), который возвращает функцию или None. Поиск идёт в порядке добавления. Часть шаблона в фигурных скобках подходит к любой непустой части пути. Роутеры могут быть вложены, при этом префиксы складываются. Использование класса есть в заготовке, менять его не нужно.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30). Далее n строк — пути запросов.\n\nВыходные данные:\nДля каждого пути — имя найденной функции или «404».",
    "lang": "python",
    "starter": "class Router:\n    def __init__(self, prefix=\"\"):\n        self.prefix = prefix\n        self.routes = []\n    # допишите get, include_router и find\n\nbooks = Router(\"/books\")\nadmin = Router(\"/admin\")\napp = Router()\n\n@books.get(\"\")\ndef list_books(): ...\n\n@books.get(\"/new\")\ndef new_books(): ...\n\n@books.get(\"/{book_id}\")\ndef get_book(): ...\n\n@admin.get(\"/stats\")\ndef stats(): ...\n\nadmin.include_router(books, prefix=\"/library\")\napp.include_router(books, prefix=\"/v1\")\napp.include_router(admin)\n\nfor _ in range(int(input())):\n    func = app.find(input().strip())\n    print(func.__name__ if func else 404)",
    "solution": "class Router:\n    def __init__(self, prefix=\"\"):\n        self.prefix = prefix\n        self.routes = []\n\n    def get(self, path):\n        def register(func):\n            self.routes.append((self.prefix + path, func))\n            return func\n        return register\n\n    def include_router(self, other, prefix=\"\"):\n        for path, func in other.routes:\n            self.routes.append((self.prefix + prefix + path, func))\n\n    def find(self, path):\n        parts = path.split(\"/\")\n        for template, func in self.routes:\n            want = template.split(\"/\")\n            if len(want) == len(parts) and all(\n                w == p or (w.startswith(\"{\") and p) for w, p in zip(want, parts)\n            ):\n                return func\n        return None\n\nbooks = Router(\"/books\")\nadmin = Router(\"/admin\")\napp = Router()\n\n@books.get(\"\")\ndef list_books(): ...\n\n@books.get(\"/new\")\ndef new_books(): ...\n\n@books.get(\"/{book_id}\")\ndef get_book(): ...\n\n@admin.get(\"/stats\")\ndef stats(): ...\n\nadmin.include_router(books, prefix=\"/library\")\napp.include_router(books, prefix=\"/v1\")\napp.include_router(admin)\n\nfor _ in range(int(input())):\n    func = app.find(input().strip())\n    print(func.__name__ if func else 404)",
    "method": "Роутер хранит готовые пары «полный путь, функция». При подключении чужие пары копируются с добавкой префикса, поэтому вложенность любой глубины получается сама собой. В этой простой модели маршруты, объявленные после include_router, уже не попали бы в приложение, так что порядок строк важен.",
    "tests": [
     {
      "input": "4\n/v1/books\n/v1/books/new\n/v1/books/15\n/books",
      "expected": "list_books\nnew_books\nget_book\n404"
     },
     {
      "input": "3\n/admin/library/books/7\n/admin/stats\n/admin/books",
      "expected": "get_book\nstats\n404"
     },
     {
      "input": "3\n/v1/books/\n/v1/books/1/2\n/admin/library/books",
      "expected": "404\n404\nlist_books"
     }
    ]
   },
   {
    "q": "Найдите в проекте модули, попавшие в круговой импорт. Модуль входит в круг, если, идя по импортам, можно вернуться в него же.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50) — число модулей. Далее n строк вида «модуль: список», где после двоеточия через пробел перечислены импортируемые модули (список может быть пустым). Импорты модулей, которых нет среди n строк (например, fastapi), ни на что не влияют.\n\nВыходные данные:\nИмена модулей, входящих в круги, в порядке ввода, по одному в строке. Если таких нет — «кругов нет».",
    "lang": "python",
    "starter": "",
    "solution": "imports = {}\nfor _ in range(int(input())):\n    name, _, rest = input().partition(\":\")\n    imports[name.strip()] = rest.split()\n\ndef reachable(start):\n    seen, stack = set(), list(imports[start])\n    while stack:\n        module = stack.pop()\n        if module not in seen and module in imports:\n            seen.add(module)\n            stack.extend(imports[module])\n    return seen\n\nbad = [name for name in imports if name in reachable(name)]\nprint(\"\\n\".join(bad) or \"кругов нет\")",
    "method": "Для каждого модуля собираем всё, до чего можно дойти по импортам, и смотрим, есть ли там он сам. Множество seen не даёт ходить по кругу бесконечно. Модуль, который лишь импортирует участника круга, сам в круг не входит. Исправляют такую ошибку, вынося общий код в третий модуль.",
    "tests": [
     {
      "input": "3\napp.main: fastapi app.routers.books\napp.routers.books: app.main app.config\napp.config:",
      "expected": "app.main\napp.routers.books"
     },
     {
      "input": "4\nmain: a b\na: config\nb: config a\nconfig: os",
      "expected": "кругов нет"
     },
     {
      "input": "5\nrun: a\na: b\nb: c\nc: a\nutil: util",
      "expected": "a\nb\nc\nutil"
     }
    ]
   },
   {
    "q": "Напишите приложение по договору ASGI без фреймворка. Роль сервера играет заготовка: она вызывает app(scope, receive, send) для каждого запроса и печатает то, что пришло в send. Приложение понимает адреса GET /ping с ответом {\"message\": \"pong\"} и GET /hello/ИМЯ с ответом {\"hello\": \"ИМЯ\"} (имя — одна непустая часть пути).\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк «МЕТОД путь».\n\nВыходные данные:\nДля каждого запроса строка «код тело», где тело — JSON от json.dumps с ensure_ascii=False. Незнакомый адрес: код 404 и {\"detail\": \"Not Found\"}. Знакомый адрес с другим методом: код 405 и {\"detail\": \"Method Not Allowed\"}. Ответ отправляется двумя сообщениями: http.response.start с ключом status и http.response.body с ключом body (байты UTF-8).",
    "lang": "python",
    "starter": "import asyncio\nimport json\n\nasync def app(scope, receive, send):\n    ...   # допишите\n\nasync def call(method, path):\n    sent = []\n\n    async def receive():\n        return {\"type\": \"http.request\", \"body\": b\"\", \"more_body\": False}\n\n    async def send(message):\n        sent.append(message)\n\n    await app({\"type\": \"http\", \"method\": method, \"path\": path, \"headers\": []}, receive, send)\n    start, body = sent\n    assert start[\"type\"] == \"http.response.start\" and body[\"type\"] == \"http.response.body\"\n    print(start[\"status\"], body[\"body\"].decode())\n\nasync def main():\n    for _ in range(int(input())):\n        await call(*input().split())\n\nasyncio.run(main())",
    "solution": "import asyncio\nimport json\n\ndef answer(method, path):\n    parts = path.split(\"/\")\n    if path == \"/ping\":\n        data = {\"message\": \"pong\"}\n    elif len(parts) == 3 and parts[1] == \"hello\" and parts[2]:\n        data = {\"hello\": parts[2]}\n    else:\n        return 404, {\"detail\": \"Not Found\"}\n    if method != \"GET\":\n        return 405, {\"detail\": \"Method Not Allowed\"}\n    return 200, data\n\nasync def app(scope, receive, send):\n    status, data = answer(scope[\"method\"], scope[\"path\"])\n    body = json.dumps(data, ensure_ascii=False).encode(\"utf-8\")\n    await send({\n        \"type\": \"http.response.start\",\n        \"status\": status,\n        \"headers\": [(b\"content-type\", b\"application/json\")],\n    })\n    await send({\"type\": \"http.response.body\", \"body\": body})\n\nasync def call(method, path):\n    sent = []\n\n    async def receive():\n        return {\"type\": \"http.request\", \"body\": b\"\", \"more_body\": False}\n\n    async def send(message):\n        sent.append(message)\n\n    await app({\"type\": \"http\", \"method\": method, \"path\": path, \"headers\": []}, receive, send)\n    start, body = sent\n    assert start[\"type\"] == \"http.response.start\" and body[\"type\"] == \"http.response.body\"\n    print(start[\"status\"], body[\"body\"].decode())\n\nasync def main():\n    for _ in range(int(input())):\n        await call(*input().split())\n\nasyncio.run(main())",
    "method": "Обычная функция answer решает, что ответить, а app только отправляет — такую логику легко проверить отдельно. Сначала проверяем адрес, потом метод: иначе нельзя отличить 404 от 405. Перед каждым send нужен await, без него сообщение не уйдёт. Это приложение можно запустить и настоящим Uvicorn.",
    "tests": [
     {
      "input": "2\nGET /ping\nGET /hello/Вера",
      "expected": "200 {\"message\": \"pong\"}\n200 {\"hello\": \"Вера\"}"
     },
     {
      "input": "3\nPOST /ping\nDELETE /nope\nGET /hello/",
      "expected": "405 {\"detail\": \"Method Not Allowed\"}\n404 {\"detail\": \"Not Found\"}\n404 {\"detail\": \"Not Found\"}"
     },
     {
      "input": "2\nPUT /hello/Ann\nGET /hello/a/b",
      "expected": "405 {\"detail\": \"Method Not Allowed\"}\n404 {\"detail\": \"Not Found\"}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем fastapi[standard] отличается от просто fastapi?",
    "o": [
     "Это более старая версия с долгой поддержкой",
     "Это платная версия с технической поддержкой",
     "Вместе с фреймворком ставятся сервер и дополнения",
     "Он устанавливается сразу во все окружения"
    ],
    "a": 2,
    "e": "Сам пакет fastapi сервера не содержит; набор standard добавляет Uvicorn, команду fastapi и другие полезные пакеты."
   },
   {
    "q": "Что означает строка импорта app.main:api?",
    "o": [
     "В файле app/main.py взять переменную api",
     "В файле api/main.py взять переменную app",
     "В папке app запустить файл api.py",
     "Открыть адрес /api приложения main"
    ],
    "a": 0,
    "e": "Слева от двоеточия — модуль с точками вместо косых черт, справа — имя объекта внутри него."
   },
   {
    "q": "Чем fastapi run отличается от fastapi dev?",
    "o": [
     "Следит за файлами и слушает только 127.0.0.1",
     "Не следит за файлами и слушает 0.0.0.0",
     "Запускает только тесты и сразу завершается",
     "Отключает проверку типов ради скорости"
    ],
    "a": 1,
    "e": "Режим run предназначен для настоящей работы: без перезапуска при правках и с доступом из сети."
   },
   {
    "q": "Что такое ASGI?",
    "o": [
     "Библиотека для проверки данных по аннотациям",
     "Формат файла с настройками веб-сервера",
     "Договор о том, как сервер вызывает приложение",
     "Ускоренная версия интерпретатора Python"
    ],
    "a": 2,
    "e": "ASGI описывает вызов app(scope, receive, send), поэтому любой такой сервер подходит к любому такому фреймворку."
   },
   {
    "q": "Откуда FastAPI узнаёт, что limit — целое число со значением 10 по умолчанию?",
    "o": [
     "Угадывает тип по первому пришедшему запросу",
     "Берёт сведения из файла requirements.txt",
     "Читает подпись функции с помощью inspect",
     "Python сам проверяет аннотации при вызове"
    ],
    "a": 2,
    "e": "Python сохраняет аннотации и значения по умолчанию, а FastAPI читает их при запуске приложения."
   },
   {
    "q": "Внутри обработчика нужно вызвать обычную медленную библиотеку requests. Как его объявить?",
    "o": [
     "Через async def: он всегда работает быстрее",
     "Через async def с await перед requests.get",
     "Через def: он выполнится в пуле потоков",
     "Никак: такие библиотеки в FastAPI запрещены"
    ],
    "a": 2,
    "e": "Обычный def уходит в отдельный поток и не мешает циклу событий, а await перед обычным вызовом даст ошибку."
   },
   {
    "q": "Обработчик async def вызывает time.sleep(3). Что почувствуют другие клиенты?",
    "o": [
     "Ничего: их обслужит свободный поток из пула",
     "Их запросы будут ждать, пока сон закончится",
     "Получат ответ 422 на каждый свой запрос",
     "Сервер сам заменит sleep на асинхронный"
    ],
    "a": 1,
    "e": "Без await цикл событий не может переключиться, поэтому стоит весь процесс сервера."
   },
   {
    "q": "Роутер создан как APIRouter(prefix=\"/books\"), а его функция объявлена с путём \"\". Какой адрес получится?",
    "o": [
     "/books/",
     "/books",
     "/",
     "/books/{id}"
    ],
    "a": 1,
    "e": "Пути складываются как строки; косая черта в конце появилась бы при пути \"/\"."
   },
   {
    "q": "Почему роутеры не должны импортировать app из main.py?",
    "o": [
     "Объект app нельзя импортировать ни в каком файле",
     "Тогда сервер будет запускаться в два раза дольше",
     "Из-за этого в документации пропадут описания",
     "Получится круговой импорт: main уже импортирует роутеры"
    ],
    "a": 3,
    "e": "Импорт должен идти в одну сторону; роутер объявляет маршруты на APIRouter и о приложении не знает."
   },
   {
    "q": "В журнале появилось «coroutine 'load' was never awaited». Что случилось?",
    "o": [
     "Обработчик работал дольше разрешённого",
     "Асинхронную функцию вызвали без await",
     "В функции load использован обычный def",
     "Клиент закрыл соединение раньше времени"
    ],
    "a": 1,
    "e": "Вызов async-функции лишь создаёт корутину; чтобы она выполнилась, нужен await."
   }
  ]
 },
 {
  "id": "fa-2-2",
  "body": "## Зачем нужен Pydantic\nДанные снаружи ненадёжны. Клиент забудет поле, пришлёт текст вместо числа или цену минус сто. Можно проверять всё вручную десятком `if`, но код разрастётся, а что-то всё равно забудется.\n\n**Pydantic** предлагает другой путь: вы описываете, **какими данные должны быть**, а библиотека сама проверяет, преобразует и сообщает обо всех ошибках сразу. FastAPI построен на ней: параметры из прошлых уроков тоже проверял Pydantic. Он ставится вместе с FastAPI, но работает и сам по себе, в любой программе.\n\nВы знакомы с `dataclass`. Он тоже описывает поля, но ничего не проверяет:\n```python\nfrom dataclasses import dataclass\n\n@dataclass\nclass Point:\n    x: int\n\nprint(Point(\"текст\"))      # Point(x='текст')\n```\n\n## BaseModel: первая модель\n**Модель** — класс, унаследованный от `BaseModel`. Поля записывают аннотациями.\n```python\nfrom pydantic import BaseModel, ValidationError\n\nclass Product(BaseModel):\n    name: str\n    price: float\n    qty: int = 1\n\np = Product(name=\"Чай\", price=\"2.5\")\nprint(p)                         # name='Чай' price=2.5 qty=1\nprint(p.price * p.qty)           # 2.5\n\ntry:\n    Product(price=\"дорого\")\nexcept ValidationError as e:\n    for error in e.errors():\n        print(error[\"loc\"], error[\"type\"], \"|\", error[\"msg\"])\n# ('name',) missing | Field required\n# ('price',) float_parsing | Input should be a valid number, unable to parse string as a number\n```\nЧто мы увидели:\n- поле без значения по умолчанию обязательно, поле `qty` — нет;\n- строка `\"2.5\"` превратилась в число `2.5`;\n- при ошибке объект не создаётся, возникает `ValidationError`. В `errors()` лежит список **всех** проблем: `loc` — где, `type` — короткий код, `msg` — пояснение, `input` — что прислали.\n\nЕсли объект создан, его данным можно верить. Это главная идея: проверяем один раз на входе, дальше работаем спокойно.\n\n### Данные из словаря и из JSON\n```python\nfrom pydantic import BaseModel\n\nclass Product(BaseModel):\n    name: str\n    price: float\n\ndata = {\"name\": \"Чай\", \"price\": 3, \"color\": \"green\"}\nprint(Product(**data))                                       # name='Чай' price=3.0\nprint(Product.model_validate(data))                          # name='Чай' price=3.0\nprint(Product.model_validate_json('{\"name\": \"Сок\", \"price\": 1}'))   # name='Сок' price=1.0\n```\nЛишнее поле `color` молча отброшено. Чтобы это было ошибкой, напишите в классе `model_config = ConfigDict(extra=\"forbid\")`. Так ловят опечатки: клиент прислал `prise`, и вместо тишины получил понятный отказ.\n\n### Что во что превращается\nПо умолчанию действует **мягкий режим**: преобразуем, если смысл не теряется.\n- `int`: подходят `5`, `\"5\"`, `5.0`, но не `5.5` и не `\"пять\"`;\n- `float`: подходят `3`, `\"3.5\"`, но не `\"3,5\"`;\n- `bool`: `true`, `\"yes\"`, `\"on\"`, `1` и их противоположности;\n- `str`: подходит **только строка**. Число `5` не станет `\"5\"`, это ошибка;\n- `date`, `datetime`: строка вида `\"2027-01-05\"`;\n- `list[int]`, `dict[str, float]`: проверяется каждый элемент;\n- `Literal[\"new\", \"paid\"]`: одно из перечисленных значений.\n\nСтрогий режим `ConfigDict(strict=True)` запрещает и `\"5\"` для `int`.\n\n> Присваивание уже созданному объекту по умолчанию не проверяется: p.price = \"x\" пройдёт молча. Проверку включает ConfigDict(validate_assignment=True).\n\n## Field: ограничения и описание\nТипа мало: цена не бывает отрицательной, а название — пустым. Ограничения задаёт функция `Field`. Имена те же, что у `Query` и `Path`:\n- числа: `gt` (больше), `ge` (не меньше), `lt`, `le`, `multiple_of` (кратно);\n- строки и списки: `min_length`, `max_length`; для строк ещё `pattern`;\n- для документации: `description`, `examples`;\n- `default` и `default_factory` — значение по умолчанию и функция, которая его создаёт.\n\n```python\nfrom typing import Annotated\nfrom uuid import UUID, uuid4\nfrom pydantic import BaseModel, ConfigDict, Field, ValidationError\n\nPrice = Annotated[float, Field(gt=0, le=1_000_000)]\n\nclass Product(BaseModel):\n    model_config = ConfigDict(str_strip_whitespace=True)\n\n    id: UUID = Field(default_factory=uuid4)\n    name: str = Field(min_length=1, max_length=50)\n    code: str = Field(pattern=r\"^[A-Z]{2}-\\d{3}$\")\n    price: Price\n    old_price: Price | None = None\n    tags: list[str] = Field(default=[], max_length=3)\n\np = Product(name=\"  Чай \", code=\"AB-123\", price=2)\nprint(p.name, p.code, p.tags)          # Чай AB-123 []\n\ntry:\n    Product(name=\"   \", code=\"ab1\", price=0)\nexcept ValidationError as e:\n    for error in e.errors():\n        print(error[\"loc\"][0], \"|\", error[\"msg\"])\n# name | String should have at least 1 character\n# code | String should match pattern '^[A-Z]{2}-\\d{3}$'\n# price | Input should be greater than 0\n```\nТип `Price` описан один раз и использован дважды: удобный приём против повторов. Настройка `str_strip_whitespace` обрезает пробелы по краям **до** проверки длины, поэтому имя из одних пробелов не прошло.\n\nПочему `default_factory`, а не `default=uuid4()`? Второй вариант вызвал бы функцию один раз при описании класса, и у всех товаров был бы один номер.\n\n## Необязательные поля\nЗдесь часто путаются, потому что «необязательное» и «может быть `None`» — разные вещи:\n- `a: str` — обязательно, `None` нельзя;\n- `a: str | None` — **обязательно**, но можно прислать `null`;\n- `a: str = \"x\"` — можно не присылать, но `null` нельзя;\n- `a: str | None = None` — можно не присылать, можно прислать `null`.\n\nМодель помнит, что прислали на самом деле. Поле `model_fields_set` — множество имён, заданных явно:\n```python\nfrom pydantic import BaseModel\n\nclass Profile(BaseModel):\n    name: str\n    phone: str | None = None\n    city: str | None = None\n\np = Profile(name=\"Вера\", phone=None)\nprint(p.phone, p.city)                     # None None\nprint(sorted(p.model_fields_set))          # ['name', 'phone']\nprint(p.model_dump(exclude_unset=True))    # {'name': 'Вера', 'phone': None}\n```\nОба поля равны `None`, но телефон клиент **стёр**, а про город не сказал ничего. Это различие понадобится при частичном обновлении записи.\n\n## Вложенные модели\nПолем модели может быть другая модель или список моделей. Проверка идёт вглубь, а `loc` показывает весь путь до ошибки.\n```python\nfrom pydantic import BaseModel, Field, ValidationError\n\nclass Address(BaseModel):\n    city: str\n    street: str\n\nclass Line(BaseModel):\n    product: str\n    qty: int = Field(ge=1)\n\nclass Order(BaseModel):\n    address: Address\n    lines: list[Line] = Field(min_length=1)\n\ndata = {\n    \"address\": {\"city\": \"Томск\", \"street\": \"Мира\"},\n    \"lines\": [{\"product\": \"Чай\", \"qty\": 2}, {\"product\": \"Сок\", \"qty\": 1}],\n}\norder = Order.model_validate(data)\nprint(order.address.city, sum(line.qty for line in order.lines))   # Томск 3\n\ndata[\"lines\"][1][\"qty\"] = 0\ndel data[\"address\"][\"street\"]\ntry:\n    Order.model_validate(data)\nexcept ValidationError as e:\n    print([error[\"loc\"] for error in e.errors()])\n# [('address', 'street'), ('lines', 1, 'qty')]\n```\nПуть `('lines', 1, 'qty')` читается так: список `lines`, элемент с индексом 1, поле `qty`. По нему сайт подсветит нужную ячейку формы.\n\n## Валидаторы: свои правила\nЕсли ограничений не хватает, напишите функцию. Для одного поля служит `@field_validator`, для связи нескольких полей — `@model_validator`.\n```python\nfrom datetime import date\nfrom pydantic import BaseModel, ValidationError, field_validator, model_validator\n\nclass Booking(BaseModel):\n    email: str\n    start: date\n    end: date\n\n    @field_validator(\"email\")\n    @classmethod\n    def normalize_email(cls, value: str) -> str:\n        if \"@\" not in value:\n            raise ValueError(\"нужен адрес со знаком @\")\n        return value.strip().lower()\n\n    @model_validator(mode=\"after\")\n    def check_dates(self):\n        if self.end <= self.start:\n            raise ValueError(\"выезд должен быть позже заезда\")\n        return self\n\nok = Booking(email=\"Vera@Mail.ru\", start=\"2027-03-01\", end=\"2027-03-05\")\nprint(ok.email, (ok.end - ok.start).days)        # vera@mail.ru 4\n\nfor email, end in [(\"vera\", \"2027-03-05\"), (\"a@b.ru\", \"2027-03-01\")]:\n    try:\n        Booking(email=email, start=\"2027-03-01\", end=end)\n    except ValidationError as e:\n        print(e.errors()[0][\"loc\"], e.errors()[0][\"msg\"])\n# ('email',) Value error, нужен адрес со знаком @\n# () Value error, выезд должен быть позже заезда\n```\nПравила:\n- об ошибке сообщают через `raise ValueError(...)`, текст попадёт в `msg`;\n- валидатор обязан **вернуть** значение (а проверка модели — `self`). Забыли `return` — поле станет `None`;\n- обычный валидатор (`mode=\"after\"`) получает уже преобразованное значение. С `mode=\"before\"` он получит сырые данные: удобно, чтобы разбить строку `\"a,b\"` на список до проверки типа;\n- проверка модели запускается, только если все поля по отдельности верны. Поэтому у первого клиента ошибка одна — про адрес;\n- у ошибки модели `loc` пустой: виновато не одно поле, а их сочетание.\n\nДля почты есть готовый тип `EmailStr`. Он надёжнее самодельной проверки и входит в набор `standard`.\n\nНе ходите из валидатора в базу данных: проверка «такой логин уже занят» относится к логике приложения, а не к форме данных.\n\n## model_dump: обратно в словарь\nГотовый объект нужно отправить клиенту или сохранить. Для этого есть два метода:\n```python\nfrom datetime import date\nfrom pydantic import BaseModel, Field, computed_field\n\nclass User(BaseModel):\n    name: str\n    born: date\n    password: str\n    nick: str | None = None\n    first_login: bool = Field(default=True, alias=\"firstLogin\")\n\n    @computed_field\n    @property\n    def initial(self) -> str:\n        return self.name[0]\n\nu = User(name=\"Вера\", born=\"2000-05-01\", password=\"x1\")\nprint(u.model_dump(include={\"name\", \"born\"}))\n# {'name': 'Вера', 'born': datetime.date(2000, 5, 1)}\nprint(u.model_dump(mode=\"json\", include={\"name\", \"born\"}))\n# {'name': 'Вера', 'born': '2000-05-01'}\nprint(u.model_dump_json(exclude={\"password\"}, exclude_none=True, by_alias=True))\n# {\"name\":\"Вера\",\"born\":\"2000-05-01\",\"firstLogin\":true,\"initial\":\"В\"}\n```\n- `model_dump()` даёт словарь с объектами Python, `mode=\"json\"` — только то, что понимает JSON, `model_dump_json()` — сразу строку;\n- `include` и `exclude` выбирают поля, `exclude_none` убирает пустые, `exclude_unset` — не присланные, `exclude_defaults` — равные значению по умолчанию;\n- `alias` — имя поля снаружи. В JavaScript принят стиль `firstLogin`, в Python — `first_login`, и псевдоним примиряет обоих;\n- `computed_field` добавляет в вывод вычисляемое свойство.\n\nКопию с изменениями делает `u.model_copy(update={\"nick\": \"vv\"})`. Внимание: значения в `update` **не проверяются**.\n\n### Схема модели\nМетод `model_json_schema()` описывает модель на языке **JSON Schema**: какие есть поля, каких типов, что обязательно. Из этих описаний FastAPI и собирает страницу `/docs`.\n```python\nfrom pydantic import BaseModel, Field\n\nclass Item(BaseModel):\n    name: str\n    qty: int = Field(default=1, ge=1)\n\nschema = Item.model_json_schema()\nprint(schema[\"properties\"][\"qty\"])\n# {'default': 1, 'minimum': 1, 'title': 'Qty', 'type': 'integer'}\nprint(schema[\"required\"])            # ['name']\n```\n\n## Модель в обработчике\nЕсли параметр обработчика — модель, FastAPI берёт данные из тела запроса. Подробно тело разберём в следующем уроке, а пока посмотрите, как мало нужно написать:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel, Field\n\nclass Product(BaseModel):\n    name: str\n    price: float = Field(gt=0)\n\napp = FastAPI()\n\n@app.post(\"/products\")\ndef create(product: Product):\n    return {\"saved\": product.name, \"with_tax\": product.price * 1.5}\n\nclient = TestClient(app)\nprint(client.post(\"/products\", json={\"name\": \"Чай\", \"price\": 2}).json())\n# {'saved': 'Чай', 'with_tax': 3.0}\nbad = client.post(\"/products\", json={\"price\": 2})\nprint(bad.status_code, bad.json()[\"detail\"][0][\"loc\"])      # 422 ['body', 'name']\n```\nТот же список ошибок, только к пути добавилось слово `body`. Функция `create` при ошибке даже не вызвалась.\n\n## Настройки приложения\nАдрес базы, секретный ключ и режим отладки не пишут в коде: на вашем компьютере они одни, на сервере другие. Их хранят в **переменных окружения**, а для разработки — в файле `.env`. Пакет `pydantic-settings` читает их в модель и сразу проверяет:\n```python\nimport os\nfrom functools import lru_cache\nfrom pydantic import SecretStr\nfrom pydantic_settings import BaseSettings, SettingsConfigDict\n\nclass Settings(BaseSettings):\n    model_config = SettingsConfigDict(env_file=\".env\", env_prefix=\"SHOP_\")\n\n    debug: bool = False\n    port: int = 8000\n    secret_key: SecretStr\n\n@lru_cache\ndef get_settings() -> Settings:\n    return Settings()\n\nos.environ[\"SHOP_PORT\"] = \"9000\"             # обычно это делает сервер\nos.environ[\"SHOP_SECRET_KEY\"] = \"k-123\"\nsettings = get_settings()\nprint(settings.port + 1, settings.debug)     # 9001 False\nprint(settings.secret_key)                   # **********\nprint(settings.secret_key.get_secret_value())    # k-123\n```\n- поле `secret_key` с префиксом `SHOP_` читается из переменной `SHOP_SECRET_KEY`, регистр не важен;\n- переменная окружения важнее файла `.env`, а файл важнее значения по умолчанию;\n- если обязательной переменной нет, приложение не запустится и назовёт её. Это лучше, чем поломка ночью;\n- `SecretStr` печатается звёздочками, поэтому ключ не попадёт в журнал случайно;\n- `lru_cache` создаёт объект один раз, дальше возвращает готовый.\n\nФайл `.env` добавляют в `.gitignore`, а в репозиторий кладут `.env.example` с теми же именами и выдуманными значениями.\n\n## Типичные ошибки\n- Одна модель на все случаи. Делайте отдельные: для создания (без `id`), для ответа (без пароля), для изменения (все поля необязательные).\n- Поле `a: str | None` без `= None`: его придётся присылать всегда.\n- Валидатор ничего не возвращает.\n- Код из старых статей: `.dict()`, `.json()`, `@validator`, `class Config`. Это Pydantic первой версии. Сейчас — `model_dump`, `model_dump_json`, `field_validator`, `model_config`.\n- Деньги в `float`. Для точных сумм подходит тип `Decimal`, Pydantic его понимает.\n\n## Итоги\n- Модель описывает форму данных; созданному объекту можно верить.\n- `Field` задаёт границы, валидаторы — свои правила, `ValueError` сообщает об ошибке.\n- «Можно не присылать» и «можно `None`» — разные свойства поля.\n- Вложенные модели проверяются вглубь, `loc` показывает путь.\n- `model_dump` превращает объект в словарь, `exclude_unset` оставляет только присланное.\n- Настройки читает `BaseSettings`, секреты живут вне кода.",
  "tasks": [
   {
    "q": "Сделайте класс данных, который проверяет себя при создании. В dataclass для этого есть метод __post_init__: он вызывается сразу после заполнения полей.\n\nВходные данные:\nДве строки: название товара и цена (целое число, может быть отрицательным).\n\nВыходные данные:\nЕсли всё верно — «ЦЕНА руб. за НАЗВАНИЕ», где название без пробелов по краям. Если название пустое или из одних пробелов — «Ошибка: пустое название». Если цена меньше 1 — «Ошибка: цена должна быть больше нуля». Сначала проверяется название.",
    "lang": "python",
    "starter": "from dataclasses import dataclass\n\n@dataclass\nclass Product:\n    name: str\n    price: int\n\n    def __post_init__(self):\n        ...   # допишите проверку\n\ntry:\n    p = Product(input(), int(input()))\n    print(f\"{p.price} руб. за {p.name}\")\nexcept ValueError as e:\n    print(\"Ошибка:\", e)",
    "solution": "from dataclasses import dataclass\n\n@dataclass\nclass Product:\n    name: str\n    price: int\n\n    def __post_init__(self):\n        self.name = self.name.strip()\n        if not self.name:\n            raise ValueError(\"пустое название\")\n        if self.price < 1:\n            raise ValueError(\"цена должна быть больше нуля\")\n\ntry:\n    p = Product(input(), int(input()))\n    print(f\"{p.price} руб. за {p.name}\")\nexcept ValueError as e:\n    print(\"Ошибка:\", e)",
    "method": "Исключение внутри __post_init__ не даёт создать неправильный объект — так же поступает Pydantic. Сначала обрезаем пробелы, потом проверяем: иначе строка из пробелов прошла бы. В Pydantic то же самое записали бы как Field(min_length=1) и Field(gt=0).",
    "tests": [
     {
      "input": "  Чай \n120",
      "expected": "120 руб. за Чай"
     },
     {
      "input": "   \n5",
      "expected": "Ошибка: пустое название"
     },
     {
      "input": "Сок\n0",
      "expected": "Ошибка: цена должна быть больше нуля"
     }
    ]
   },
   {
    "q": "Повторите мягкое преобразование к int в упрощённом виде. Подходят: целое число; дробное без дробной части (5.0 даёт 5); строка, которую понимает int(); логические true и false (дают 1 и 0). Всё остальное — ошибка.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30). Далее n строк, в каждой одно значение JSON: число, строка в кавычках, true, false, null, список или объект.\n\nВыходные данные:\nДля каждого значения — получившееся целое число или слово «ошибка».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef to_int(value):\n    if isinstance(value, (bool, int)):\n        return int(value)\n    if isinstance(value, float) and value.is_integer():\n        return int(value)\n    if isinstance(value, str):\n        return int(value)\n    raise ValueError(\"не целое число\")\n\nfor _ in range(int(input())):\n    try:\n        print(to_int(json.loads(input())))\n    except ValueError:\n        print(\"ошибка\")",
    "method": "Преобразование разрешено, только если смысл не теряется: 5.0 и 5 — одно и то же, а 5.5 пришлось бы обрезать. Просто вызвать int(value) нельзя: int(5.5) молча вернёт 5, а int(None) даст TypeError. Логический тип — потомок int, поэтому его хватает проверить вместе с числом.",
    "tests": [
     {
      "input": "4\n5\n5.0\n5.5\n\"42\"",
      "expected": "5\n5\nошибка\n42"
     },
     {
      "input": "4\ntrue\nnull\n\"пять\"\n[1]",
      "expected": "1\nошибка\nошибка\nошибка"
     },
     {
      "input": "2\n\"-7\"\nfalse",
      "expected": "-7\n0"
     }
    ]
   },
   {
    "q": "Опишите модель Pydantic для нового пользователя.\n\nЧто нужно написать:\nКод с импортом и классом UserCreate. Поля по порядку: login — строка от 3 до 20 символов; age — целое число не меньше 14 и не больше 120; about — строка или None, которую можно не присылать (по умолчанию None); tags — список строк, по умолчанию пустой.",
    "lang": "text",
    "starter": "",
    "solution": "from pydantic import BaseModel, Field\n\n\nclass UserCreate(BaseModel):\n    login: str = Field(min_length=3, max_length=20)\n    age: int = Field(ge=14, le=120)\n    about: str | None = None\n    tags: list[str] = []",
    "method": "Границы «не меньше» и «не больше» — это ge и le, а gt и lt исключали бы сами числа. Чтобы поле можно было не присылать, нужно значение по умолчанию: одного «| None» недостаточно. Пустой список по умолчанию в Pydantic безопасен, он копируется для каждого объекта; default_factory=list тоже верно.",
    "tests": [
     {
      "check": "(t => /(from\\s+pydantic\\s+import[^\\n]*\\bBaseModel\\b|import\\s+pydantic)/.test(t) && /^class\\s+UserCreate\\(\\s*(pydantic\\.)?BaseModel\\s*\\)\\s*:/m.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Класс UserCreate унаследован от BaseModel"
     },
     {
      "check": "(t => { const f = n => (t.match(new RegExp(\"^\\\\s+\" + n + \"\\\\s*:\\\\s*([\\\\s\\\\S]*?)(?=\\\\n\\\\s*\\\\w+\\\\s*:|\\\\n\\\\S|$(?![\\\\s\\\\S]))\", \"m\")) || [])[1] || \"\"; const a = f(\"login\").replace(/\\s+/g, \"\"), b = f(\"age\").replace(/\\s+/g, \"\"); return /^(Annotated\\[)?str\\b/.test(a) && /\\bmin_length=3\\b/.test(a) && /\\bmax_length=20\\b/.test(a) && /^(Annotated\\[)?int\\b/.test(b) && /(\\bge=14\\b|\\bgt=13\\b)/.test(b) && /(\\ble=120\\b|\\blt=121\\b)/.test(b) && !/default|\\]=|=None|\\((\\d|\")/.test(a + b); })(code.replace(/#.*$/gm, \"\"))",
      "label": "Поля login и age обязательны и ограничены"
     },
     {
      "check": "(t => /^about:(str\\|None|None\\|str|Optional\\[str\\])=(None|Field\\((default=)?None\\b.*\\))$/m.test(t) && /^tags:(list|List)\\[str\\]=(\\[\\]|Field\\((default=)?\\[\\].*\\)|Field\\(default_factory=(list|lambda:\\[\\]).*\\))$/m.test(t))(code.replace(/#.*$/gm, \"\").replace(/[ \\t]+/g, \"\"))",
      "label": "Поля about и tags можно не присылать"
     }
    ]
   },
   {
    "q": "Повторите работу model_dump с настройками. Модель Profile имеет поля: name (обязательное), city (по умолчанию null), age (по умолчанию 18), phone (по умолчанию null).\n\nВходные данные:\nПервая строка — JSON-объект, который прислал клиент; name в нём есть всегда, лишних полей нет, типы верны. Вторая строка — настройка: all, exclude_unset, exclude_none или exclude_defaults.\n\nВыходные данные:\nОдна строка — JSON-объект с полями в порядке модели (json.dumps с ensure_ascii=False). all — все поля; exclude_unset — только присланные; exclude_none — кроме равных null; exclude_defaults — кроме равных значению по умолчанию (поле name выводится всегда).",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nFIELDS = [\"name\", \"city\", \"age\", \"phone\"]\nDEFAULTS = {\"city\": None, \"age\": 18, \"phone\": None}\n\nsent = json.loads(input())\nmode = input().strip()\nfull = {name: sent.get(name, DEFAULTS.get(name)) for name in FIELDS}\n\nkeep = {\n    \"all\": lambda name: True,\n    \"exclude_unset\": lambda name: name in sent,\n    \"exclude_none\": lambda name: full[name] is not None,\n    \"exclude_defaults\": lambda name: name not in DEFAULTS or full[name] != DEFAULTS[name],\n}[mode]\nprint(json.dumps({name: full[name] for name in FIELDS if keep(name)}, ensure_ascii=False))",
    "method": "Три настройки похожи, но отвечают на разные вопросы: прислали ли поле, пустое ли оно, отличается ли от обычного. Если клиент явно прислал city: null, то exclude_unset его оставит, а две другие уберут. Поэтому для частичного обновления годится только exclude_unset.",
    "tests": [
     {
      "input": "{\"age\": 18, \"name\": \"Вера\", \"city\": null}\nexclude_unset",
      "expected": "{\"name\": \"Вера\", \"city\": null, \"age\": 18}"
     },
     {
      "input": "{\"name\": \"Ян\", \"age\": 30, \"phone\": null}\nexclude_none",
      "expected": "{\"name\": \"Ян\", \"age\": 30}"
     },
     {
      "input": "{\"name\": \"Ада\", \"city\": \"Омск\", \"age\": 18}\nexclude_defaults",
      "expected": "{\"name\": \"Ада\", \"city\": \"Омск\"}"
     }
    ]
   },
   {
    "q": "Проверьте заказ с вложенными данными и найдите все ошибки. Заказ — объект с полями city (строка) и lines (список). Каждый элемент lines — объект с полями product (строка) и qty (целое число не меньше 1). Преобразования типов не выполняются.\n\nВходные данные:\nОдна строка — JSON-объект. Если lines есть, это всегда список объектов. Значений true и false нет.\n\nВыходные данные:\nПо строке на каждую ошибку в порядке: city, lines, затем элементы списка по порядку (product, потом qty). Вид строки: «путь: причина», части пути через точку, индексы с нуля, например lines.1.qty. Причины: «нет поля», «неверный тип», «меньше 1». Если ошибок нет — «заказ верный».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nerrors = []\n\ndef check(obj, name, kind, prefix=\"\"):\n    path = prefix + name\n    if name not in obj:\n        errors.append(f\"{path}: нет поля\")\n    elif not isinstance(obj[name], kind):\n        errors.append(f\"{path}: неверный тип\")\n    else:\n        return True\n    return False\n\norder = json.loads(input())\ncheck(order, \"city\", str)\nif check(order, \"lines\", list):\n    for i, line in enumerate(order[\"lines\"]):\n        prefix = f\"lines.{i}.\"\n        check(line, \"product\", str, prefix)\n        if check(line, \"qty\", int, prefix) and line[\"qty\"] < 1:\n            errors.append(prefix + \"qty: меньше 1\")\nprint(\"\\n\".join(errors) or \"заказ верный\")",
    "method": "Функция check получает начало пути, поэтому годится для любой глубины. Границу проверяем, только если тип верен: сравнивать строку с числом нельзя. Ошибки накапливаются, а не прерывают проверку, и клиент исправит всё за один раз.",
    "tests": [
     {
      "input": "{\"city\": \"Томск\", \"lines\": [{\"product\": \"Чай\", \"qty\": 2}]}",
      "expected": "заказ верный"
     },
     {
      "input": "{\"lines\": [{\"product\": \"Чай\", \"qty\": 0}, {\"qty\": \"3\"}]}",
      "expected": "city: нет поля\nlines.0.qty: меньше 1\nlines.1.product: нет поля\nlines.1.qty: неверный тип"
     },
     {
      "input": "{\"city\": 5}",
      "expected": "city: неверный тип\nlines: нет поля"
     }
    ]
   },
   {
    "q": "Добавьте в модель два своих правила.\n\nЧто нужно написать:\nКод целиком, начиная с импортов. В классе SignUp метод clean_login — валидатор поля login: возвращает логин маленькими буквами (для логина admin он должен вызвать ValueError с любым текстом). Метод check_passwords — валидатор модели в режиме after: если password и password_repeat различаются, вызывает ValueError.",
    "lang": "text",
    "starter": "from pydantic import BaseModel\n\nclass SignUp(BaseModel):\n    login: str\n    password: str\n    password_repeat: str",
    "solution": "from pydantic import BaseModel, field_validator, model_validator\n\n\nclass SignUp(BaseModel):\n    login: str\n    password: str\n    password_repeat: str\n\n    @field_validator(\"login\")\n    @classmethod\n    def clean_login(cls, value: str) -> str:\n        value = value.lower()\n        if value == \"admin\":\n            raise ValueError(\"это имя занято\")\n        return value\n\n    @model_validator(mode=\"after\")\n    def check_passwords(self):\n        if self.password != self.password_repeat:\n            raise ValueError(\"пароли не совпадают\")\n        return self",
    "method": "Правило одного поля пишут через field_validator, он получает класс и значение. Сравнение двух полей возможно только тогда, когда оба уже проверены, — это model_validator в режиме after, обычный метод с self. Оба обязаны вернуть результат, иначе данные потеряются. Сначала lower, потом сравнение: так не пройдёт и Admin.",
    "tests": [
     {
      "check": "(t => /from\\s+pydantic\\s+import[^)]*\\bfield_validator\\b/.test(t) && /from\\s+pydantic\\s+import[^)]*\\bmodel_validator\\b/.test(t) && /class\\s+SignUp\\(\\s*BaseModel\\s*\\)/.test(t))(code.replace(/#.*$/gm, \"\").split(/^class\\s/m)[0] + \"\\n\" + (code.match(/^class\\s[^\\n]*/m) || [\"\"])[0])",
      "label": "Импортированы оба декоратора"
     },
     {
      "check": "(m => !!m && /\\.(lower|casefold)\\(\\)/.test(m[2]) && /[\"']admin[\"']/.test(m[2]) && /raise\\s+ValueError\\(/.test(m[2]) && /\\breturn\\s+\\S/.test(m[2]))(code.replace(/#.*$/gm, \"\").match(/@field_validator\\(\\s*[\"']login[\"']\\s*(?:,\\s*mode\\s*=\\s*[\"']after[\"']\\s*)?\\)\\s*\\n\\s*@classmethod\\s*\\n\\s*def\\s+clean_login\\(\\s*cls\\s*,\\s*(\\w+)[^)]*\\)[^:\\n]*:([\\s\\S]*?)(?=\\n\\s*@|$(?![\\s\\S]))/))",
      "label": "Валидатор clean_login проверяет и возвращает логин"
     },
     {
      "check": "(m => !!m && /self\\.password(_repeat)?\\s*(!=|==)\\s*self\\.password(_repeat)?\\b/.test(m[1]) && /self\\.password\\b/.test(m[1]) && /self\\.password_repeat\\b/.test(m[1]) && /raise\\s+ValueError\\(/.test(m[1]) && /\\breturn\\s+self\\b/.test(m[1]))(code.replace(/#.*$/gm, \"\").match(/@model_validator\\(\\s*mode\\s*=\\s*[\"']after[\"']\\s*,?\\s*\\)\\s*\\n\\s*def\\s+check_passwords\\(\\s*self\\s*\\)[^:\\n]*:([\\s\\S]*?)(?=\\n\\s*@|$(?![\\s\\S]))/))",
      "label": "Валидатор check_passwords сравнивает пароли и возвращает self"
     }
    ]
   },
   {
    "q": "Соберите настройки приложения, как это делает BaseSettings с префиксом SHOP_. Поля: debug (bool, по умолчанию false), port (int, по умолчанию 8000), secret_key (str, обязательное). Имена переменных сравниваются без учёта регистра. Переменные окружения важнее файла .env, а он важнее значений по умолчанию.\n\nВходные данные:\nПервая строка — целое число e (от 0 до 20), далее e строк файла .env. Затем целое число v (от 0 до 20), далее v строк с переменными окружения. Строки имеют вид «ИМЯ=значение»; в файле .env встречаются также пустые строки и строки, начинающиеся с «#», их пропускают. Значения debug — true, false, 1 или 0, но порт может оказаться не числом.\n\nВыходные данные:\nЕсли ошибок нет — три строки: «debug=True» или «debug=False», «port=ЧИСЛО», «secret_key=ЗВЁЗДОЧКИ» (ровно 10 знаков *). Иначе по строке на ошибку: «port: неверное число», «secret_key: не задан» (в этом порядке).",
    "lang": "python",
    "starter": "",
    "solution": "def read(skip_comments):\n    found = {}\n    for _ in range(int(input())):\n        line = input().strip()\n        if skip_comments and (not line or line.startswith(\"#\")):\n            continue\n        name, _, value = line.partition(\"=\")\n        found[name.strip().lower()] = value.strip()\n    return found\n\nvalues = {\"shop_debug\": \"false\", \"shop_port\": \"8000\"}\nvalues |= read(True)\nvalues |= read(False)\n\nerrors = []\ntry:\n    port = int(values[\"shop_port\"])\nexcept ValueError:\n    errors.append(\"port: неверное число\")\nif \"shop_secret_key\" not in values:\n    errors.append(\"secret_key: не задан\")\n\nif errors:\n    print(\"\\n\".join(errors))\nelse:\n    print(f\"debug={values['shop_debug'].lower() in ('true', '1')}\")\n    print(f\"port={port}\")\n    print(\"secret_key=\" + \"*\" * 10)",
    "method": "Три словаря накладываются друг на друга от наименее важного к самому важному: следующий перекрывает предыдущий. Partition режет по первому знаку «=», поэтому ключ с этим знаком внутри не пострадает. Секрет не печатают даже при успешном запуске, а число звёздочек не должно выдавать его длину.",
    "tests": [
     {
      "input": "3\n# для разработки\nSHOP_DEBUG=true\nSHOP_SECRET_KEY=dev=1\n1\nSHOP_PORT=9000",
      "expected": "debug=True\nport=9000\nsecret_key=**********"
     },
     {
      "input": "1\nSHOP_PORT=80a\n1\nPORT=5000",
      "expected": "port: неверное число\nsecret_key: не задан"
     },
     {
      "input": "2\nSHOP_SECRET_KEY=a\nshop_port=7000\n2\nSHOP_PORT=7001\nShop_Secret_Key=b",
      "expected": "debug=False\nport=7001\nsecret_key=**********"
     }
    ]
   },
   {
    "q": "Переведите имена полей из стиля Python в стиль JavaScript на всех уровнях вложенности, как это делают псевдонимы моделей при выводе. Имя first_login становится firstLogin.\n\nВходные данные:\nОдна строка — JSON-объект. Внутри могут быть вложенные объекты и списки. Имена состоят из маленьких латинских букв, цифр и одиночных «_» в середине.\n\nВыходные данные:\nОдна строка — JSON с новыми именами (json.dumps с ensure_ascii=False). Порядок полей и значения не меняются.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef camel(name):\n    first, *rest = name.split(\"_\")\n    return first + \"\".join(word.capitalize() for word in rest)\n\ndef convert(value):\n    if isinstance(value, dict):\n        return {camel(key): convert(item) for key, item in value.items()}\n    if isinstance(value, list):\n        return [convert(item) for item in value]\n    return value\n\nprint(json.dumps(convert(json.loads(input())), ensure_ascii=False))",
    "method": "Данные вложены друг в друга, поэтому подходит рекурсия: словарь и список обходим, остальное возвращаем как есть. Меняются только ключи: строка-значение \"a_b\" должна остаться прежней. В Pydantic то же делает готовый генератор псевдонимов: ConfigDict(alias_generator=to_camel).",
    "tests": [
     {
      "input": "{\"first_login\": true, \"name\": \"a_b\"}",
      "expected": "{\"firstLogin\": true, \"name\": \"a_b\"}"
     },
     {
      "input": "{\"order_id\": 7, \"order_lines\": [{\"unit_price\": 2.5}, {\"unit_price\": 1}]}",
      "expected": "{\"orderId\": 7, \"orderLines\": [{\"unitPrice\": 2.5}, {\"unitPrice\": 1}]}"
     },
     {
      "input": "{\"home_address\": {\"zip_code_2\": null}, \"tags\": [\"x_y\"]}",
      "expected": "{\"homeAddress\": {\"zipCode2\": null}, \"tags\": [\"x_y\"]}"
     }
    ]
   },
   {
    "q": "Постройте описание модели в духе JSON Schema по полям класса данных. Сами классы даны в заготовке.\n\nВходные данные:\nОдна строка — имя класса: Item, User или Page.\n\nВыходные данные:\nОдна строка — JSON-объект с ключами по порядку: «title» — имя класса; «type» — \"object\"; «properties» — объект «поле: описание» в порядке полей; «required» — список полей без значения по умолчанию. Описание поля — {\"type\": T}, где T: string, integer, number, boolean для str, int, float, bool. Для списка — {\"type\": \"array\", \"items\": описание элемента}. Если есть значение по умолчанию, в конец описания добавляется ключ «default». Списков по умолчанию в классах нет.",
    "lang": "python",
    "starter": "import json\nfrom dataclasses import MISSING, dataclass, fields\nfrom typing import get_args, get_origin\n\n@dataclass\nclass Item:\n    name: str\n    price: float\n    qty: int = 1\n\n@dataclass\nclass User:\n    id: int\n    roles: list[str]\n    active: bool = True\n\n@dataclass\nclass Page:\n    rows: list[list[int]]\n\ndef schema(cls):\n    ...   # fields(cls) даёт поля с атрибутами name, type и default (MISSING, если его нет)\n\nprint(json.dumps(schema({\"Item\": Item, \"User\": User, \"Page\": Page}[input().strip()])))",
    "solution": "import json\nfrom dataclasses import MISSING, dataclass, fields\nfrom typing import get_args, get_origin\n\n@dataclass\nclass Item:\n    name: str\n    price: float\n    qty: int = 1\n\n@dataclass\nclass User:\n    id: int\n    roles: list[str]\n    active: bool = True\n\n@dataclass\nclass Page:\n    rows: list[list[int]]\n\nNAMES = {str: \"string\", int: \"integer\", float: \"number\", bool: \"boolean\"}\n\ndef describe(kind):\n    if get_origin(kind) is list:\n        return {\"type\": \"array\", \"items\": describe(get_args(kind)[0])}\n    return {\"type\": NAMES[kind]}\n\ndef schema(cls):\n    properties, required = {}, []\n    for field in fields(cls):\n        properties[field.name] = describe(field.type)\n        if field.default is MISSING:\n            required.append(field.name)\n        else:\n            properties[field.name][\"default\"] = field.default\n    return {\"title\": cls.__name__, \"type\": \"object\", \"properties\": properties, \"required\": required}\n\nprint(json.dumps(schema({\"Item\": Item, \"User\": User, \"Page\": Page}[input().strip()])))",
    "method": "Функция get_origin(list[int]) возвращает list, а get_args — кортеж с типом элемента, поэтому вложенные списки описываются рекурсией. MISSING — особый знак «значения нет»: сравнивать с None нельзя, ведь None может быть настоящим значением. Так FastAPI и получает данные для страницы /docs.",
    "tests": [
     {
      "input": "Item",
      "expected": "{\"title\": \"Item\", \"type\": \"object\", \"properties\": {\"name\": {\"type\": \"string\"}, \"price\": {\"type\": \"number\"}, \"qty\": {\"type\": \"integer\", \"default\": 1}}, \"required\": [\"name\", \"price\"]}"
     },
     {
      "input": "User",
      "expected": "{\"title\": \"User\", \"type\": \"object\", \"properties\": {\"id\": {\"type\": \"integer\"}, \"roles\": {\"type\": \"array\", \"items\": {\"type\": \"string\"}}, \"active\": {\"type\": \"boolean\", \"default\": true}}, \"required\": [\"id\", \"roles\"]}"
     },
     {
      "input": "Page",
      "expected": "{\"title\": \"Page\", \"type\": \"object\", \"properties\": {\"rows\": {\"type\": \"array\", \"items\": {\"type\": \"array\", \"items\": {\"type\": \"integer\"}}}}, \"required\": [\"rows\"]}"
     }
    ]
   },
   {
    "q": "Напишите свой маленький BaseModel. Класс Model должен сам читать аннотации наследника, проверять обязательные поля и типы (без преобразований) и запускать проверки — методы с именами check_ИМЯПОЛЯ, которые получают значение и возвращают новое или вызывают ValueError. Модели User и Book в заготовке менять не нужно.\n\nВходные данные:\nПервая строка — имя модели: User или Book. Вторая — JSON-объект с данными. Логических значений в данных нет, лишние поля отбрасываются.\n\nВыходные данные:\nЕсли всё верно — словарь полей в порядке объявления, как его печатает print. Иначе по строке на ошибку в порядке полей: «поле: обязательно», «поле: нужен ТИП» (имя типа Python) или «поле: текст из ValueError». На каждое поле — не больше одной ошибки.",
    "lang": "python",
    "starter": "import json\n\nclass Model:\n    def __init__(self, **data):\n        ...   # допишите: заполните self.__dict__ или вызовите ValueError со всеми ошибками через \\n\n\nclass User(Model):\n    login: str\n    age: int = 18\n\n    def check_login(self, value):\n        if value == \"admin\":\n            raise ValueError(\"имя занято\")\n        return value.lower()\n\nclass Book(Model):\n    title: str\n    pages: int\n\n    def check_pages(self, value):\n        if value < 1:\n            raise ValueError(\"мало страниц\")\n        return value\n\nkind = {\"User\": User, \"Book\": Book}[input().strip()]\ntry:\n    print(vars(kind(**json.loads(input()))))\nexcept ValueError as e:\n    print(e)",
    "solution": "import json\n\nclass Model:\n    def __init__(self, **data):\n        cls, errors = type(self), []\n        for name, kind in cls.__annotations__.items():\n            if name not in data:\n                if hasattr(cls, name):\n                    setattr(self, name, getattr(cls, name))\n                else:\n                    errors.append(f\"{name}: обязательно\")\n                continue\n            value = data[name]\n            if not isinstance(value, kind):\n                errors.append(f\"{name}: нужен {kind.__name__}\")\n                continue\n            check = getattr(self, \"check_\" + name, None)\n            try:\n                setattr(self, name, check(value) if check else value)\n            except ValueError as e:\n                errors.append(f\"{name}: {e}\")\n        if errors:\n            raise ValueError(\"\\n\".join(errors))\n\nclass User(Model):\n    login: str\n    age: int = 18\n\n    def check_login(self, value):\n        if value == \"admin\":\n            raise ValueError(\"имя занято\")\n        return value.lower()\n\nclass Book(Model):\n    title: str\n    pages: int\n\n    def check_pages(self, value):\n        if value < 1:\n            raise ValueError(\"мало страниц\")\n        return value\n\nkind = {\"User\": User, \"Book\": Book}[input().strip()]\ntry:\n    print(vars(kind(**json.loads(input()))))\nexcept ValueError as e:\n    print(e)",
    "method": "Имена и типы лежат в __annotations__ класса, а значения по умолчанию — обычные атрибуты класса, их видно через hasattr. Своя проверка запускается только после проверки типа, поэтому внутри check_pages можно смело сравнивать числа. Все ошибки собираются в одно исключение — ровно так ведёт себя настоящий Pydantic.",
    "tests": [
     {
      "input": "User\n{\"login\": \"Vera\", \"extra\": 1}",
      "expected": "{'login': 'vera', 'age': 18}"
     },
     {
      "input": "Book\n{\"pages\": 0}",
      "expected": "title: обязательно\npages: мало страниц"
     },
     {
      "input": "User\n{\"age\": \"20\", \"login\": \"admin\"}",
      "expected": "login: имя занято\nage: нужен int"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем модель Pydantic отличается от обычного dataclass?",
    "o": [
     "Занимает меньше памяти и не имеет методов",
     "Проверяет и преобразует данные при создании",
     "Может хранить только строки и целые числа",
     "Автоматически сохраняет объект в базу данных"
    ],
    "a": 1,
    "e": "Dataclass лишь раскладывает значения по полям, а модель проверяет типы и ограничения и сообщает обо всех ошибках."
   },
   {
    "q": "Поле объявлено как phone: str | None, без значения по умолчанию. Что верно?",
    "o": [
     "Поле можно не присылать, станет None",
     "Поле обязательно прислать, но можно null",
     "Поле нельзя прислать со значением null",
     "Такую запись Pydantic не принимает"
    ],
    "a": 1,
    "e": "Запись «| None» разрешает значение null, а необязательным поле делает только значение по умолчанию."
   },
   {
    "q": "Клиент прислал \"5\" для поля int и 5 для поля str. Что произойдёт в обычном режиме?",
    "o": [
     "Оба значения преобразуются без ошибок",
     "Первое станет числом 5, второе — ошибка",
     "Оба значения будут признаны ошибочными",
     "Первое — ошибка, второе станет строкой"
    ],
    "a": 1,
    "e": "Строка с целым числом преобразуется без потери смысла, а числа в строки Pydantic сам не превращает."
   },
   {
    "q": "Что означает loc со значением ('lines', 1, 'qty')?",
    "o": [
     "Ошибка в поле qty второго элемента списка lines",
     "Ошибка в первой строке файла lines в колонке qty",
     "В списке lines найдена ровно одна ошибка qty",
     "Поле lines должно стоять раньше поля qty"
    ],
    "a": 0,
    "e": "Путь ведёт от внешнего поля к внутреннему, число — индекс элемента, а индексы считаются с нуля."
   },
   {
    "q": "В валидаторе поля забыли написать return. Что получится?",
    "o": [
     "Поле сохранит исходное значение",
     "Класс не удастся создать",
     "Валидатор будет пропущен",
     "Поле получит значение None"
    ],
    "a": 3,
    "e": "Результат валидатора становится значением поля, а функция без return возвращает None."
   },
   {
    "q": "Какой инструмент подходит для правила «дата конца позже даты начала»?",
    "o": [
     "model_validator в режиме after",
     "Field с параметром gt для конца",
     "field_validator в режиме before",
     "Отдельный тип Literal с датами"
    ],
    "a": 0,
    "e": "Правило связывает два поля, поэтому его проверяют, когда вся модель уже собрана."
   },
   {
    "q": "Зачем писать id: UUID = Field(default_factory=uuid4), а не Field(default=uuid4())?",
    "o": [
     "Чтобы номер проверялся строже обычного",
     "Чтобы номер не попадал в документацию",
     "Чтобы у каждого объекта был свой номер",
     "Чтобы поле id стало обязательным"
    ],
    "a": 2,
    "e": "default=uuid4() вычислится один раз при описании класса, а фабрика вызывается для каждого нового объекта."
   },
   {
    "q": "Что вернёт model_dump(exclude_unset=True)?",
    "o": [
     "Только поля, значение которых не None",
     "Только поля, которые были переданы явно",
     "Только обязательные поля этой модели",
     "Все поля, кроме вложенных моделей"
    ],
    "a": 1,
    "e": "Модель помнит присланные поля, даже если их значение совпало со значением по умолчанию или равно None."
   },
   {
    "q": "Переменная SHOP_PORT задана и в окружении, и в файле .env. Какое значение возьмёт BaseSettings?",
    "o": [
     "Из файла .env",
     "Значение по умолчанию",
     "Из окружения",
     "Возникнет ошибка"
    ],
    "a": 2,
    "e": "Порядок важности такой: переменная окружения, затем файл .env, затем значение по умолчанию."
   },
   {
    "q": "В статье встретился метод .dict() и декоратор @validator. Что это значит?",
    "o": [
     "Пример написан для старой версии Pydantic",
     "Пример использует строгий режим проверки",
     "Это возможности платной версии библиотеки",
     "Так пишут модели только для базы данных"
    ],
    "a": 0,
    "e": "В современном Pydantic их заменили model_dump и field_validator."
   }
  ]
 },
 {
  "id": "fa-3-1",
  "body": "## Что такое CRUD\nПочти любое приложение делает с данными четыре вещи: создаёт (Create), читает (Read), изменяет (Update) и удаляет (Delete). Первые буквы дают слово **CRUD**. Вы умеете принимать тело, описывать ответ моделью и возвращать ошибки. Пора собрать из этого законченный API: каталог книг, которым сможет пользоваться сайт или мобильное приложение.\n\nХранить книги пока будем в словаре. Это честное упрощение: данные пропадут при перезапуске, а у нескольких процессов сервера словари будут разные. Зато видна вся логика, а базу мы подключим через два урока.\n\n## Ресурсы и пути\n**Ресурс** — то, чем управляет API: книга, заказ, пользователь. У ресурса два вида адресов:\n- **коллекция** `/books` — все книги сразу;\n- **элемент** `/books/7` — одна книга.\n\nДействие задаёт метод, поэтому глаголов в адресе нет. Весь набор операций помещается в пять строк:\n```text\nPOST   /books        создать книгу\nGET    /books        список: фильтры, сортировка, страницы\nGET    /books/7      одна книга\nPUT    /books/7      заменить целиком\nPATCH  /books/7      изменить часть полей\nDELETE /books/7      удалить\n```\n\n### Вложенные ресурсы\nЕсли одно принадлежит другому, это видно из адреса: `GET /books/7/reviews` — отзывы о книге 7. Глубже двух уровней не уходите. Адрес `/authors/3/books/7/reviews/12` неудобен: отзыв и так имеет свой номер, хватит `/reviews/12`.\n\n### Действия, которые не похожи на CRUD\nОплатить заказ, опубликовать статью, отправить повторно письмо… Есть два хороших способа:\n- изменить состояние: `PATCH /orders/5` с телом `{\"status\": \"paid\"}`, если это простая смена поля;\n- отдельный адрес действия: `POST /orders/5/payment`, если за ним стоит целый процесс.\n\n## Три модели вместо одной\nНовичок описывает одну модель `Book` и мучается: при создании нет `id`, при изменении не все поля нужны. Опишите каждую ситуацию отдельно:\n```python\nfrom pydantic import BaseModel, Field\n\nclass BookIn(BaseModel):                 # что присылают при создании и замене\n    title: str = Field(min_length=1, max_length=100)\n    author: str\n    year: int = Field(ge=1450, le=2100)\n    price: float | None = Field(default=None, gt=0)\n\nclass BookPatch(BaseModel):              # что можно изменить, всё необязательно\n    title: str = Field(default=\"\", min_length=1, max_length=100)\n    author: str = \"\"\n    year: int = Field(default=0, ge=1450, le=2100)\n    price: float | None = Field(default=None, gt=0)\n\nclass BookOut(BookIn):                   # что видит клиент\n    id: int\n\nbook = BookOut(id=1, **BookIn(title=\"Мы\", author=\"Замятин\", year=1924).model_dump())\nprint(book)     # title='Мы' author='Замятин' year=1924 price=None id=1\n```\nНомер назначает сервер. Если принимать `id` от клиента, он перезапишет чужую книгу. По той же причине в модели создания нет полей вроде `is_admin` или `created_at`: клиент с радостью пришлёт их сам. Такая дыра называется **mass assignment** — массовое присваивание.\n\n## Создание: POST и 201\nПосле создания сервер отвечает кодом `201 Created`, возвращает готовый объект (с номером!) и сообщает его адрес в заголовке `Location`:\n```python\nfrom itertools import count\nfrom fastapi import FastAPI, Response\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel\n\nclass BookIn(BaseModel):\n    title: str\n\nclass BookOut(BookIn):\n    id: int\n\napp = FastAPI()\nbooks: dict[int, BookOut] = {}\nnew_id = count(1)                       # 1, 2, 3, ...\n\n@app.post(\"/books\", status_code=201)\ndef create(data: BookIn, response: Response) -> BookOut:\n    book = BookOut(id=next(new_id), **data.model_dump())\n    books[book.id] = book\n    response.headers[\"Location\"] = f\"/books/{book.id}\"\n    return book\n\nr = TestClient(app).post(\"/books\", json={\"title\": \"Мы\"})\nprint(r.status_code, r.headers[\"location\"], r.json())\n# 201 /books/1 {'title': 'Мы', 'id': 1}\n```\nПочему `count`, а не `len(books) + 1`? После удаления длина уменьшится, и новый номер совпадёт с уже занятым.\n\nЕсли объект с таким же уникальным полем (скажем, артикулом) уже есть, отвечайте `409 Conflict`.\n\n## Чтение: 200 и 404\nПоиск книги понадобится чтению, замене, изменению и удалению. Вынесите его в одну функцию:\n```python\nfrom fastapi import HTTPException\n\nbooks = {1: \"Мы\"}\n\ndef get_or_404(book_id: int):\n    book = books.get(book_id)\n    if book is None:\n        raise HTTPException(404, \"Книга не найдена\")\n    return book\n\nprint(get_or_404(1))        # Мы\ntry:\n    get_or_404(9)\nexcept HTTPException as e:\n    print(e.status_code, e.detail)      # 404 Книга не найдена\n```\nРазличайте два случая. Нет **элемента** — это `404`. Список **пуст** — это `200` и `[]`: коллекция существует, просто в ней ничего не нашлось.\n\n## Изменение: PUT и PATCH\nОба метода меняют книгу, но по-разному:\n- `PUT` — «вот книга целиком, поставь вместо старой». Нужны все обязательные поля. Непереданное необязательное поле вернётся к значению по умолчанию;\n- `PATCH` — «поменяй только это». Остальное не трогаем.\n\n### Частичное обновление без ошибок\nГлавный вопрос: как отличить «цену не прислали» от «цену прислали равной `null`»? Ответ вы уже знаете — `exclude_unset=True`.\n```python\nfrom pydantic import BaseModel, Field, ValidationError\n\nclass Book(BaseModel):\n    title: str\n    year: int\n    price: float | None = None\n\nclass BookPatch(BaseModel):\n    title: str = Field(default=\"\", min_length=1)\n    year: int = Field(default=0, ge=1450)\n    price: float | None = None\n\nbook = Book(title=\"Мы\", year=1924, price=300)\n\nfor body in [{\"year\": 1925}, {\"price\": None}, {}]:\n    changes = BookPatch(**body).model_dump(exclude_unset=True)\n    print(changes, \"->\", book.model_copy(update=changes))\n# {'year': 1925} -> title='Мы' year=1925 price=300.0\n# {'price': None} -> title='Мы' year=1924 price=None\n# {} -> title='Мы' year=1924 price=300.0\n\ntry:\n    BookPatch(year=None)\nexcept ValidationError as e:\n    print(e.errors()[0][\"msg\"])      # Input should be a valid integer\n```\nПосмотрите на модель `BookPatch`. Поле `year: int = 0` можно не присылать, но `null` запрещён: у книги не бывает пустого года. Ноль здесь лишь заглушка, `exclude_unset` её отбросит. Если написать `int | None = None`, клиент сможет прислать `null` и испортить запись: `model_copy` значения не проверяет.\n\nДве частые ошибки:\n- `exclude_none` вместо `exclude_unset`: тогда цену невозможно стереть;\n- `model_dump()` без настроек: непереданные поля затрут данные заглушками.\n\n## Удаление: 204\nУспешное удаление — `204 No Content`: всё хорошо, сказать нечего. Тела у такого ответа нет, поэтому функция ничего не возвращает.\n\nЧто отвечать на повторное удаление? Чаще всего — `404`. Метод при этом остаётся **идемпотентным**: это свойство говорит о состоянии сервера, а не о коде ответа. После одного и после пяти `DELETE` книги нет.\n\nВ настоящих магазинах записи редко стирают. Заказ нужен бухгалтерии, поэтому ставят отметку `deleted_at` и прячут запись из списков. Это **мягкое удаление**.\n\n## Какой код когда\n- `200` — прочитали или изменили, в ответе есть тело;\n- `201` — создали, `204` — сделали, тела нет;\n- `404` — нет такого элемента;\n- `405` — адрес есть, а метода нет. Отвечает сам фреймворк;\n- `409` — запрос понятен, но противоречит текущему состоянию;\n- `422` — данные не прошли проверку. Отвечает сам фреймворк.\n\n## Фильтры и сортировка\nФильтры передают в строке запроса: `GET /books?author=Герберт&year_from=1960&sort=-year`. Минус перед именем поля означает обратный порядок. Когда параметров много, соберите их в модель и пометьте `Query()`:\n```python\nfrom typing import Annotated, Literal\nfrom fastapi import FastAPI, Query\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel, ConfigDict, Field\n\nclass Filters(BaseModel):\n    model_config = ConfigDict(extra=\"forbid\")\n    q: str | None = Field(default=None, min_length=2)\n    year_from: int | None = None\n    sort: Literal[\"id\", \"-id\", \"year\", \"-year\"] = \"id\"\n    limit: int = Field(default=20, ge=1, le=100)\n    offset: int = Field(default=0, ge=0)\n\napp = FastAPI()\n\n@app.get(\"/books\")\ndef search(filters: Annotated[Filters, Query()]):\n    return filters.model_dump(exclude_none=True)\n\nclient = TestClient(app)\nprint(client.get(\"/books?year_from=1960&sort=-year\").json())\n# {'year_from': 1960, 'sort': '-year', 'limit': 20, 'offset': 0}\nprint(client.get(\"/books?srot=year\").json()[\"detail\"][0][\"msg\"])\n# Extra inputs are not permitted\nprint(client.get(\"/books?sort=password\").status_code)        # 422\n```\nДве вещи делают этот поиск надёжным:\n- `Literal` — **белый список** полей для сортировки. Подставлять имя поля от клиента напрямую нельзя: он узнает порядок скрытых данных, а в запросе к базе это путь к SQL-инъекции;\n- `extra=\"forbid\"` ловит опечатки. Без него запрос с `srot` молча вернул бы неотсортированный список.\n\n## Пагинация\nОтдавать миллион книг сразу нельзя: медленно и бесполезно. Список режут на страницы. Клиенту нужны не только строки, но и общее количество — чтобы нарисовать номера страниц. Поэтому ответ делают объектом, а не голым списком:\n```python\nbooks = [f\"книга {n}\" for n in range(1, 8)]\n\ndef page(items, limit, offset):\n    return {\"items\": items[offset:offset + limit], \"total\": len(items),\n            \"limit\": limit, \"offset\": offset}\n\nprint(page(books, 3, 6))\n# {'items': ['книга 7'], 'total': 7, 'limit': 3, 'offset': 6}\nprint(page(books, 3, 30)[\"items\"])       # []\n```\nК объекту легко добавить новые поля, а список `[...]` пришлось бы менять, ломая клиентов.\n\nПорядок строк должен быть **однозначным**. Если сортировать только по году, книги одного года могут меняться местами между запросами, и одна из них попадёт на две страницы, а другая — ни на одну. Добавьте в конец сортировки `id`.\n\n### Курсор вместо смещения\nУ `offset` две слабости. Чтобы пропустить миллион строк, база их всё равно перебирает. А если между запросами добавили книгу в начало, страницы сдвинутся и строка повторится.\n\n**Курсор** решает обе: клиент передаёт номер последней увиденной записи, и сервер отдаёт следующие.\n```python\nids = [1, 2, 4, 7, 8, 11]\n\ndef after(ids, cursor, limit):\n    rows = [i for i in ids if i > cursor][:limit + 1]\n    more = len(rows) > limit\n    rows = rows[:limit]\n    return rows, rows[-1] if more else None\n\nprint(after(ids, 0, 4))      # ([1, 2, 4, 7], 7)\nprint(after(ids, 7, 4))      # ([8, 11], None)\n```\nХитрость — взять на одну строку больше: если она нашлась, продолжение есть. Минус курсора: нельзя прыгнуть на страницу 50. Поэтому ленту новостей листают курсором, а таблицу в админке — смещением.\n\n## Одновременные изменения\nВера и Олег открыли одну книгу. Вера исправила год и сохранила. Олег исправил название и отправил `PUT` со старым годом. Правка Веры исчезла, и никто этого не заметил. Это **потерянное обновление**.\n\nЗащита — номер версии. Клиент получает `version: 3` вместе с книгой и присылает его обратно. Если на сервере уже версия 4, сервер отвечает `409`, а клиент перечитывает данные. При каждом успешном изменении версия растёт на единицу.\n\n## Всё вместе\nПолный роутер. Сохраните как `books.py` и запустите `fastapi dev books.py`:\n```python\nfrom itertools import count\nfrom typing import Annotated, Literal\nfrom fastapi import APIRouter, FastAPI, HTTPException, Query, Response\nfrom pydantic import BaseModel, Field\n\nclass BookIn(BaseModel):\n    title: str = Field(min_length=1, max_length=100)\n    year: int = Field(ge=1450, le=2100)\n    price: float | None = Field(default=None, gt=0)\n\nclass BookPatch(BaseModel):\n    title: str = Field(default=\"\", min_length=1, max_length=100)\n    year: int = Field(default=0, ge=1450, le=2100)\n    price: float | None = Field(default=None, gt=0)\n\nclass BookOut(BookIn):\n    id: int\n\nclass Page(BaseModel):\n    items: list[BookOut]\n    total: int\n\nrouter = APIRouter(prefix=\"/books\", tags=[\"Книги\"])\nbooks: dict[int, BookOut] = {}\nnew_id = count(1)\n\ndef get_or_404(book_id: int) -> BookOut:\n    if book_id not in books:\n        raise HTTPException(404, \"Книга не найдена\")\n    return books[book_id]\n\n@router.post(\"\", status_code=201)\ndef create(data: BookIn, response: Response) -> BookOut:\n    book = BookOut(id=next(new_id), **data.model_dump())\n    books[book.id] = book\n    response.headers[\"Location\"] = f\"/books/{book.id}\"\n    return book\n\n@router.get(\"\")\ndef search(\n    q: str = \"\",\n    sort: Literal[\"id\", \"-id\", \"title\", \"-title\", \"year\", \"-year\"] = \"id\",\n    limit: Annotated[int, Query(ge=1, le=100)] = 20,\n    offset: Annotated[int, Query(ge=0)] = 0,\n) -> Page:\n    found = [b for b in books.values() if q.lower() in b.title.lower()]\n    key = sort.removeprefix(\"-\")\n    found.sort(key=lambda b: (getattr(b, key), b.id), reverse=sort.startswith(\"-\"))\n    return Page(items=found[offset:offset + limit], total=len(found))\n\n@router.get(\"/{book_id}\")\ndef read(book_id: int) -> BookOut:\n    return get_or_404(book_id)\n\n@router.put(\"/{book_id}\")\ndef replace(book_id: int, data: BookIn) -> BookOut:\n    get_or_404(book_id)\n    books[book_id] = BookOut(id=book_id, **data.model_dump())\n    return books[book_id]\n\n@router.patch(\"/{book_id}\")\ndef update(book_id: int, data: BookPatch) -> BookOut:\n    changes = data.model_dump(exclude_unset=True)\n    books[book_id] = get_or_404(book_id).model_copy(update=changes)\n    return books[book_id]\n\n@router.delete(\"/{book_id}\", status_code=204)\ndef delete(book_id: int) -> None:\n    get_or_404(book_id)\n    del books[book_id]\n\napp = FastAPI(title=\"Каталог книг\")\napp.include_router(router)\n```\nПроверим весь путь книги через `curl`:\n```bash\ncurl -i -X POST localhost:8000/books -H 'Content-Type: application/json' -d '{\"title\":\"Dune\",\"year\":1965}'\n# HTTP/1.1 201 Created ... location: /books/1\ncurl -X PATCH localhost:8000/books/1 -H 'Content-Type: application/json' -d '{\"price\":450}'\n# {\"title\":\"Dune\",\"year\":1965,\"price\":450.0,\"id\":1}\ncurl 'localhost:8000/books?q=du&sort=-year'\n# {\"items\":[{\"title\":\"Dune\",\"year\":1965,\"price\":450.0,\"id\":1}],\"total\":1}\ncurl -i -X DELETE localhost:8000/books/1          # 204\ncurl localhost:8000/books/1                       # {\"detail\":\"Книга не найдена\"}\n```\n\n> Заголовок Content-Type обязателен: без него FastAPI не станет разбирать тело как JSON и ответит 422.\n\n## Типичные ошибки\n- Глаголы в адресах: `/books/create`, `/deleteBook`.\n- `200` на всё подряд, в том числе на создание и на ошибку.\n- Одна модель для входа и выхода, клиент управляет полем `id`.\n- `PATCH` затирает непереданные поля.\n- Список без предела `limit` и без общего количества.\n\n## Итоги\n- Адрес называет ресурс, метод — действие.\n- Создание отвечает `201` и `Location`, удаление — `204`, отсутствие элемента — `404`.\n- `PUT` заменяет всё, `PATCH` меняет присланное: `exclude_unset=True` и `model_copy`.\n- Фильтры проверяет модель с `Query()`, поля сортировки — только из белого списка.\n- Страница — это объект со строками и общим числом; для лент лучше курсор.\n- Номер версии спасает от потерянных изменений.",
  "tasks": [
   {
    "q": "Определите код ответа для запроса к каталогу.\n\nВходные данные:\nОдна строка из трёх слов через пробел: метод (POST, GET, PUT, PATCH или DELETE), цель (list — коллекция, item — элемент) и состояние: ok (всё в порядке), missing (элемента с таким номером нет) или invalid (тело не прошло проверку). Состояние missing бывает только у item, invalid — только у POST, PUT и PATCH.\n\nВыходные данные:\nОдно число. Для коллекции разрешены только POST и GET, для элемента — только GET, PUT, PATCH и DELETE; остальное — 405. Если тело неверно — 422, если элемента нет — 404, иначе код успеха: 201 для создания, 204 для удаления, 200 для остального.",
    "lang": "python",
    "starter": "",
    "solution": "method, target, state = input().split()\nallowed = {\"list\": {\"POST\", \"GET\"}, \"item\": {\"GET\", \"PUT\", \"PATCH\", \"DELETE\"}}\nif method not in allowed[target]:\n    print(405)\nelif state == \"invalid\":\n    print(422)\nelif state == \"missing\":\n    print(404)\nelse:\n    print({\"POST\": 201, \"DELETE\": 204}.get(method, 200))",
    "method": "Порядок проверок такой же, как в FastAPI: сначала маршрут и метод, потом данные, и лишь затем ваш код ищет элемент. Словарь разрешённых методов заменяет длинную цепочку условий, а get с запасным значением 200 покрывает все обычные успехи.",
    "tests": [
     {
      "input": "POST list ok",
      "expected": "201"
     },
     {
      "input": "DELETE list ok",
      "expected": "405"
     },
     {
      "input": "PATCH item missing",
      "expected": "404"
     }
    ]
   },
   {
    "q": "Разработчик придумал адреса с глаголами. Запишите те же шесть операций в стиле REST. Ресурсы назовите словами books и reviews, номер в примерах — 7.\n\nЧто нужно написать:\nШесть строк вида «МЕТОД /адрес» в таком порядке: было GET /getAllBooks; было POST /createBook; было GET /showBook?id=7; было POST /changeBookPrice?id=7 (меняется только цена, она в теле); было GET /removeBook?id=7; было GET /getReviewsOfBook?id=7 (отзывы о книге 7).",
    "lang": "text",
    "starter": "",
    "solution": "GET /books\nPOST /books\nGET /books/7\nPATCH /books/7\nDELETE /books/7\nGET /books/7/reviews",
    "method": "Действие переезжает из адреса в метод, номер — из параметра в путь. Для изменения одного поля подходит PATCH, ведь PUT потребовал бы прислать книгу целиком. Удаление через GET особенно опасно: такой адрес может открыть поисковый робот или предзагрузка браузера.",
    "tests": [
     {
      "check": "lines.length === 6 && /^GET\\s+\\/books$/i.test(lines[0]) && /^POST\\s+\\/books$/i.test(lines[1])",
      "label": "Список и создание"
     },
     {
      "check": "/^GET\\s+\\/books\\/7$/i.test(lines[2]) && /^PATCH\\s+\\/books\\/7$/i.test(lines[3]) && /^DELETE\\s+\\/books\\/7$/i.test(lines[4])",
      "label": "Чтение, изменение цены и удаление одной книги"
     },
     {
      "check": "lines.length === 6 && /^GET\\s+(\\/books\\/7\\/reviews|\\/reviews\\?book(_id)?=7)$/i.test(lines[5])",
      "label": "Отзывы о книге"
     }
    ]
   },
   {
    "q": "Примените PUT или PATCH к книге. Поля книги: title и year (обязательные), price (по умолчанию null).\n\nВходные данные:\nТри строки: книга — JSON-объект со всеми тремя полями; метод PUT или PATCH; тело запроса — JSON-объект, в котором могут быть только эти поля.\n\nВыходные данные:\nДля PUT: если нет обязательного поля, строка «422: » и имена недостающих полей через запятую с пробелом (порядок title, year). Для PATCH: если title или year присланы со значением null — строка «422: » и их имена так же. Иначе — новая книга в JSON с полями в порядке title, year, price (json.dumps с ensure_ascii=False). Остальные проверки не нужны; в теле PUT null у title и year не встречается.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nbook = json.loads(input())\nmethod = input().strip()\nbody = json.loads(input())\nrequired = [\"title\", \"year\"]\n\nif method == \"PUT\":\n    bad = [name for name in required if name not in body]\n    base = {\"price\": None}\nelse:\n    bad = [name for name in required if name in body and body[name] is None]\n    base = book\n\nif bad:\n    print(\"422:\", \", \".join(bad))\nelse:\n    merged = base | body\n    print(json.dumps({name: merged[name] for name in [\"title\", \"year\", \"price\"]}, ensure_ascii=False))",
    "method": "Разница методов — только в основе, на которую накладывается тело: у PUT это значения по умолчанию, у PATCH — прежняя книга. Поэтому после PUT без цены цена пропадёт, а после PATCH сохранится. Присланный null у цены — законный способ её стереть.",
    "tests": [
     {
      "input": "{\"title\": \"Мы\", \"year\": 1924, \"price\": 300}\nPATCH\n{\"price\": null}",
      "expected": "{\"title\": \"Мы\", \"year\": 1924, \"price\": null}"
     },
     {
      "input": "{\"title\": \"Мы\", \"year\": 1924, \"price\": 300}\nPUT\n{\"title\": \"Мы\", \"year\": 1925}",
      "expected": "{\"title\": \"Мы\", \"year\": 1925, \"price\": null}"
     },
     {
      "input": "{\"title\": \"Мы\", \"year\": 1924, \"price\": 300}\nPUT\n{\"price\": 10}",
      "expected": "422: title, year"
     }
    ]
   },
   {
    "q": "Посчитайте сведения о странице списка: смещение, число страниц и ссылки.\n\nВходные данные:\nОдна строка с тремя целыми числами через пробел: total — всего записей (от 0 до 1000000), page — номер страницы (от 1), size — размер страницы (от 1 до 100).\n\nВыходные данные:\nЧетыре строки: «offset=N»; «pages=N» — сколько всего страниц (для пустого списка 0); «prev=ССЫЛКА»; «next=ССЫЛКА». Ссылка имеет вид /books?page=P&size=S. Если соседней страницы нет, вместо ссылки «-». Предыдущая страница есть, если page больше 1; если page больше числа страниц, предыдущая — последняя существующая, а когда страниц нет совсем — «-».",
    "lang": "python",
    "starter": "",
    "solution": "total, page, size = map(int, input().split())\npages = (total + size - 1) // size\n\ndef link(number):\n    return f\"/books?page={number}&size={size}\" if 1 <= number <= pages else \"-\"\n\nprint(f\"offset={(page - 1) * size}\")\nprint(f\"pages={pages}\")\nprint(\"prev=\" + link(min(page - 1, pages)))\nprint(\"next=\" + link(page + 1))",
    "method": "Страницы для людей считают с единицы, а смещение — с нуля, отсюда page − 1. Число страниц — деление с округлением вверх. Функция link сама проверяет, существует ли страница, поэтому особых случаев не остаётся.",
    "tests": [
     {
      "input": "25 2 10",
      "expected": "offset=10\npages=3\nprev=/books?page=1&size=10\nnext=/books?page=3&size=10"
     },
     {
      "input": "0 1 20",
      "expected": "offset=0\npages=0\nprev=-\nnext=-"
     },
     {
      "input": "40 9 20",
      "expected": "offset=160\npages=2\nprev=/books?page=2&size=20\nnext=-"
     }
    ]
   },
   {
    "q": "Напишите хранилище книг в памяти, которое выполняет команды как настоящий API.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n команд: «POST название», «GET» (список), «GET номер», «PATCH номер название», «DELETE номер». Название — одно или несколько слов. Номера книг начинаются с 1 и никогда не используются повторно.\n\nВыходные данные:\nДля каждой команды одна строка: код ответа, а после него через пробел тело, если оно есть. POST — «201 номер:название»; GET номер и PATCH — «200 номер:название»; GET списка — «200» и книги «номер:название» через «; » (для пустого списка «200 []»); DELETE — «204». Если книги нет — «404».",
    "lang": "python",
    "starter": "",
    "solution": "from itertools import count\n\nbooks = {}\nnew_id = count(1)\n\ndef handle(line):\n    method, _, rest = line.strip().partition(\" \")\n    if method == \"POST\":\n        number = next(new_id)\n        books[number] = rest\n        return f\"201 {number}:{rest}\"\n    if method == \"GET\" and not rest:\n        return \"200 \" + (\"; \".join(f\"{k}:{v}\" for k, v in books.items()) or \"[]\")\n    number, _, title = rest.partition(\" \")\n    number = int(number)\n    if number not in books:\n        return \"404\"\n    if method == \"DELETE\":\n        del books[number]\n        return \"204\"\n    if method == \"PATCH\":\n        books[number] = title\n    return f\"200 {number}:{books[number]}\"\n\nfor _ in range(int(input())):\n    print(handle(input()))",
    "method": "Проверка «есть ли книга» стоит один раз перед всеми действиями с элементом, как функция get_or_404. Номер берётся из счётчика: вариант len(books) + 1 после удаления выдал бы занятый номер. Пустой список — это успех, а не 404.",
    "tests": [
     {
      "input": "5\nPOST Мы\nPOST Мастер и Маргарита\nDELETE 1\nPOST Дюна\nGET",
      "expected": "201 1:Мы\n201 2:Мастер и Маргарита\n204\n201 3:Дюна\n200 2:Мастер и Маргарита; 3:Дюна"
     },
     {
      "input": "4\nGET\nGET 1\nDELETE 1\nPATCH 2 Новое имя",
      "expected": "200 []\n404\n404\n404"
     },
     {
      "input": "4\nPOST Ночь\nPATCH 1 Белая ночь\nGET 1\nDELETE 1",
      "expected": "201 1:Ночь\n200 1:Белая ночь\n200 1:Белая ночь\n204"
     }
    ]
   },
   {
    "q": "Отсортируйте книги по параметру sort. Он содержит имена полей через запятую, минус перед именем означает обратный порядок. Разрешены только поля title, year и price. Чтобы порядок был однозначным, при полном равенстве книги идут по возрастанию id.\n\nВходные данные:\nПервая строка — значение sort, например -year,title. Вторая — целое число n (от 1 до 100). Далее n строк «id;title;year;price», все числа целые, в названии нет точки с запятой.\n\nВыходные данные:\nЕсли встретилось неразрешённое поле — «422 ПОЛЕ» (первое такое поле без минуса). Иначе одна строка — id книг в нужном порядке через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "order = input().strip().split(\",\")\nbooks = []\nfor _ in range(int(input())):\n    number, title, year, price = input().split(\";\")\n    books.append({\"id\": int(number), \"title\": title, \"year\": int(year), \"price\": int(price)})\n\nwrong = [f.removeprefix(\"-\") for f in order if f.removeprefix(\"-\") not in (\"title\", \"year\", \"price\")]\nif wrong:\n    print(422, wrong[0])\nelse:\n    books.sort(key=lambda b: b[\"id\"])\n    for field in reversed(order):\n        name = field.removeprefix(\"-\")\n        books.sort(key=lambda b: b[name], reverse=field.startswith(\"-\"))\n    print(*[b[\"id\"] for b in books])",
    "method": "Сортировка в Python устойчива: равные элементы сохраняют прежний порядок. Поэтому сортируем от наименее важного признака к самому важному, начиная с id. Так не нужно придумывать, как перевернуть строку для обратного порядка. Белый список защищает от сортировки по скрытым полям.",
    "tests": [
     {
      "input": "-year,title\n4\n1;Дюна;1965;450\n2;Мы;1924;300\n3;Анна;1965;200\n4;Яма;1965;100",
      "expected": "3 1 4 2"
     },
     {
      "input": "year\n3\n5;Б;2000;1\n2;А;2000;2\n9;В;1999;3",
      "expected": "9 2 5"
     },
     {
      "input": "title,-password\n1\n1;А;1;1",
      "expected": "422 password"
     }
    ]
   },
   {
    "q": "Напишите обработчик частичного изменения книги на FastAPI. Уже существуют: объект router, модели BookPatch и BookOut (обе из Pydantic), функция get_or_404(book_id), которая возвращает объект BookOut или вызывает ошибку 404, и словарь books.\n\nЧто нужно написать:\nФункцию update_book с декоратором для метода PATCH и пути \"/{book_id}\". Параметры: book_id — целое число, data — BookPatch. Функция берёт только присланные поля, создаёт изменённую копию книги, сохраняет её в books[book_id] и возвращает.",
    "lang": "text",
    "starter": "",
    "solution": "@router.patch(\"/{book_id}\")\ndef update_book(book_id: int, data: BookPatch) -> BookOut:\n    book = get_or_404(book_id)\n    changes = data.model_dump(exclude_unset=True)\n    books[book_id] = book.model_copy(update=changes)\n    return books[book_id]",
    "method": "Сначала находим книгу: если её нет, дальше код не пойдёт. Настройка exclude_unset=True оставляет только то, что прислал клиент, включая явный null. Метод model_copy создаёт новый объект, его нужно сохранить: сама по себе копия в словарь не попадёт.",
    "tests": [
     {
      "check": "(t => /@router\\.patch\\(\\s*[\"']\\/\\{book_id\\}[\"'][\\s\\S]*?\\)\\s*\\n(async\\s+)?def\\s+update_book\\(\\s*book_id\\s*:\\s*int\\s*,\\s*data\\s*:\\s*BookPatch\\s*,?\\s*\\)/.test(t) || /@router\\.patch\\(\\s*[\"']\\/\\{book_id\\}[\"'][\\s\\S]*?\\)\\s*\\n(async\\s+)?def\\s+update_book\\(\\s*data\\s*:\\s*BookPatch\\s*,\\s*book_id\\s*:\\s*int\\s*,?\\s*\\)/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Обработчик PATCH с нужными параметрами"
     },
     {
      "check": "(t => /data\\.model_dump\\([^)]*exclude_unset\\s*=\\s*True[^)]*\\)/.test(t) && /get_or_404\\(\\s*(book_id\\s*=\\s*)?book_id\\s*\\)/.test(t) && !/exclude_none/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Берутся только присланные поля"
     },
     {
      "check": "(t => /\\.model_copy\\(\\s*update\\s*=/.test(t) && /books\\[\\s*book_id\\s*\\]\\s*=/.test(t) && /\\breturn\\s+(books\\[\\s*book_id\\s*\\]|(\\w+))/.test(t) && (m => m[1].startsWith(\"books[\") || new RegExp(\"\\\\b\" + m[1] + \"\\\\s*=[^\\\\n]*model_copy\").test(t))(t.match(/\\breturn\\s+(books\\[\\s*book_id\\s*\\]|\\w+)/)))(code.replace(/#.*$/gm, \"\"))",
      "label": "Изменённая копия сохранена и возвращена"
     }
    ]
   },
   {
    "q": "Сделайте листание курсором. Курсор — это id последней увиденной записи. Клиенту его передают в закодированном виде: строка «id:ЧИСЛО» в base64 (функции b64encode и b64decode из модуля base64 работают с байтами), чтобы никто не строил курсоры вручную.\n\nВходные данные:\nПервая строка — id записей по возрастанию через пробел (от 1 до 1000 чисел). Вторая — limit (от 1 до 100). Третья — курсор или знак «-» для первой страницы.\n\nВыходные данные:\nПервая строка — id записей страницы через пробел (если их нет — «пусто»). Вторая — «next=КУРСОР», а если продолжения нет — «next=-». Если курсор испорчен (не раскодируется или внутри не «id:ЧИСЛО»), выведите одну строку «422».",
    "lang": "python",
    "starter": "",
    "solution": "from base64 import b64decode, b64encode\n\nids = list(map(int, input().split()))\nlimit = int(input())\ncursor = input().strip()\n\ndef decode(text):\n    if text == \"-\":\n        return 0\n    name, colon, number = b64decode(text, validate=True).decode().partition(\":\")\n    if name != \"id\" or not colon:\n        raise ValueError(\"не курсор\")\n    return int(number)\n\ntry:\n    last = decode(cursor)\nexcept ValueError:\n    print(422)\nelse:\n    rows = [i for i in ids if i > last][:limit + 1]\n    page = rows[:limit]\n    print(*page if page else [\"пусто\"])\n    more = len(rows) > limit\n    print(\"next=\" + (b64encode(f\"id:{page[-1]}\".encode()).decode() if more else \"-\"))",
    "method": "Берём на одну запись больше: её наличие означает, что продолжение есть, и лишний запрос на подсчёт не нужен. Ошибки base64, декодирования и int — всё это потомки ValueError, поэтому хватает одной ветки. Кодирование не защищает данные, а лишь показывает: строку не нужно разбирать на стороне клиента.",
    "tests": [
     {
      "input": "1 2 4 7 8 11\n4\n-",
      "expected": "1 2 4 7\nnext=aWQ6Nw=="
     },
     {
      "input": "1 2 4 7 8 11\n4\naWQ6Nw==",
      "expected": "8 11\nnext=-"
     },
     {
      "input": "5 6\n2\nid:5",
      "expected": "422"
     }
    ]
   },
   {
    "q": "Защитите записи от потерянных изменений. У каждой записи есть версия: при создании она равна 1 и растёт на 1 при каждом успешном изменении.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n команд: «create имя значение», «read имя», «update имя версия значение», где версия — та, которую клиент видел последней. Имена и значения — одно слово.\n\nВыходные данные:\nДля каждой команды одна строка. create: «201 v1», если имя занято — «409 уже есть». read: «200 значение vВЕРСИЯ». update: «200 vНОВАЯ» или «409 сейчас vВЕРСИЯ», если версия не совпала (запись не меняется). Для неизвестного имени в read и update — «404».",
    "lang": "python",
    "starter": "",
    "solution": "data = {}\nfor _ in range(int(input())):\n    command, name, *rest = input().split()\n    if command == \"create\":\n        if name in data:\n            print(\"409 уже есть\")\n        else:\n            data[name] = (rest[0], 1)\n            print(\"201 v1\")\n    elif name not in data:\n        print(404)\n    elif command == \"read\":\n        print(f\"200 {data[name][0]} v{data[name][1]}\")\n    else:\n        version = data[name][1]\n        if int(rest[0]) != version:\n            print(f\"409 сейчас v{version}\")\n        else:\n            data[name] = (rest[1], version + 1)\n            print(f\"200 v{version + 1}\")",
    "method": "Клиент доказывает, что видел последнее состояние. Второй из двух одновременных писателей получит 409, перечитает запись и решит, что делать. Никаких блокировок не нужно, поэтому способ называют оптимистичным. В HTTP ту же роль играют заголовки ETag и If-Match.",
    "tests": [
     {
      "input": "5\ncreate book Мы\nread book\nupdate book 1 Дюна\nupdate book 1 Яма\nread book",
      "expected": "201 v1\n200 Мы v1\n200 v2\n409 сейчас v2\n200 Дюна v2"
     },
     {
      "input": "3\nread x\ncreate x 1\ncreate x 2",
      "expected": "404\n201 v1\n409 уже есть"
     },
     {
      "input": "4\ncreate a 5\nupdate a 1 6\nupdate a 2 7\nupdate b 1 1",
      "expected": "201 v1\n200 v2\n200 v3\n404"
     }
    ]
   },
   {
    "q": "Сделайте поиск по каталогу с условиями из строки запроса. Параметр имеет вид «поле=значение» или «поле_условие=значение». Условия: gte — не меньше, lte — не больше, contains — содержит подстроку без учёта регистра; без условия — точное равенство. Поля: title (строка), year и price (целые числа). Для title разрешены только равенство и contains, для чисел — равенство, gte и lte.\n\nВходные данные:\nПервая строка — строка запроса, например year_gte=1960&title_contains=%D0%B4%D1%8E (может быть пустой; имена не повторяются). Вторая — целое число n (от 1 до 100). Далее n строк «id;title;year;price».\n\nВыходные данные:\nЕсли параметр неизвестен — «422 ИМЯ: неизвестный параметр», если для числа прислано не целое число — «422 ИМЯ: нужно число» (сообщается о первой ошибке по порядку параметров). Иначе первая строка «total=N», вторая — id подошедших книг через пробел в порядке ввода, а если их нет — «[]».",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import parse_qsl\n\nTESTS = {\n    \"\": lambda have, want: have == want,\n    \"gte\": lambda have, want: have >= want,\n    \"lte\": lambda have, want: have <= want,\n    \"contains\": lambda have, want: want.lower() in have.lower(),\n}\nALLOWED = {\"title\": (\"\", \"contains\"), \"year\": (\"\", \"gte\", \"lte\"), \"price\": (\"\", \"gte\", \"lte\")}\n\ndef parse(query):\n    conditions = []\n    for name, value in parse_qsl(query, keep_blank_values=True):\n        field, _, test = name.partition(\"_\")\n        if test not in ALLOWED.get(field, ()) or name.endswith(\"_\"):\n            raise ValueError(f\"{name}: неизвестный параметр\")\n        if field != \"title\":\n            try:\n                value = int(value)\n            except ValueError:\n                raise ValueError(f\"{name}: нужно число\") from None\n        conditions.append((field, TESTS[test], value))\n    return conditions\n\nquery = input().strip()\nbooks = []\nfor _ in range(int(input())):\n    number, title, year, price = input().split(\";\")\n    books.append({\"id\": number, \"title\": title, \"year\": int(year), \"price\": int(price)})\n\ntry:\n    conditions = parse(query)\nexcept ValueError as e:\n    print(422, e)\nelse:\n    found = [b[\"id\"] for b in books if all(test(b[f], want) for f, test, want in conditions)]\n    print(f\"total={len(found)}\")\n    print(*found or [\"[]\"])",
    "method": "Сначала вся строка запроса превращается в список проверенных условий, и только потом идёт поиск — так ошибка обнаружится раньше, чем начнётся работа. Таблица ALLOWED служит белым списком. Функция all для пустого списка условий вернёт True, поэтому без фильтров находятся все книги.",
    "tests": [
     {
      "input": "year_gte=1960&title_contains=%D0%B4%D1%8E\n3\n1;Дюна;1965;450\n2;Мы;1924;300\n3;Мессия Дюны;1969;500",
      "expected": "total=2\n1 3"
     },
     {
      "input": "price_lte=дорого\n1\n1;А;1;1",
      "expected": "422 price_lte: нужно число"
     },
     {
      "input": "year=2000&price_lte=10\n2\n1;А;2000;11\n2;Б;2001;5",
      "expected": "total=0\n[]"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Как по правилам REST выглядит удаление книги 7?",
    "o": [
     "POST /books/delete/7",
     "DELETE /books/7",
     "GET /deleteBook?id=7",
     "DELETE /books?action=remove"
    ],
    "a": 1,
    "e": "Адрес называет ресурс, а действие задаёт метод запроса."
   },
   {
    "q": "Что должен вернуть сервер после создания записи?",
    "o": [
     "Код 200 и слово «создано» вместо объекта",
     "Код 204 без тела, чтобы ответ был короче",
     "Код 201, созданный объект и заголовок Location",
     "Код 302 с переходом на список записей"
    ],
    "a": 2,
    "e": "Клиенту нужен номер, который назначил сервер, а Location сообщает адрес новой записи."
   },
   {
    "q": "Поиск по каталогу ничего не нашёл. Какой ответ правильный?",
    "o": [
     "404 с текстом ошибки",
     "204 без тела ответа",
     "422 со списком фильтров",
     "200 с пустым списком"
    ],
    "a": 3,
    "e": "Коллекция существует, просто под условия ничего не подошло; 404 нужен, когда нет конкретного элемента."
   },
   {
    "q": "Клиент отправил PUT без необязательного поля price. Что станет с ценой?",
    "o": [
     "Останется такой, какой была раньше",
     "Вернётся к значению по умолчанию",
     "Сервер обязательно ответит 404",
     "Запись будет удалена и создана снова"
    ],
    "a": 1,
    "e": "PUT заменяет объект целиком, поэтому непереданное поле не сохраняет прежнее значение."
   },
   {
    "q": "Почему для PATCH берут exclude_unset, а не exclude_none?",
    "o": [
     "Потому что exclude_none удалён из Pydantic",
     "Иначе сервер не сможет проверить типы",
     "Иначе нельзя стереть поле, прислав null",
     "Потому что exclude_unset работает быстрее"
    ],
    "a": 2,
    "e": "exclude_none выбросит и явно присланный null, а он означает «очисти это поле»."
   },
   {
    "q": "Чем плох номер новой записи, посчитанный как len(books) + 1?",
    "o": [
     "Он всегда будет на единицу меньше нужного",
     "Функция len не работает со словарями",
     "После удаления он может совпасть с занятым",
     "Клиент не сможет прочитать такой номер"
    ],
    "a": 2,
    "e": "Записей стало меньше, а старые номера остались, поэтому нужен счётчик, который только растёт."
   },
   {
    "q": "Зачем в конец сортировки добавляют id?",
    "o": [
     "Чтобы база данных проверила права на просмотр",
     "Чтобы порядок был однозначным и страницы не путались",
     "Чтобы клиент видел номера записей в ответе",
     "Чтобы отключить сортировку по остальным полям"
    ],
    "a": 1,
    "e": "При равных значениях порядок строк не определён, и запись может попасть на две страницы или ни на одну."
   },
   {
    "q": "В чём преимущество курсора перед offset?",
    "o": [
     "Можно сразу перейти на любую страницу",
     "Не нужно сортировать записи вообще",
     "Вставка новых записей не сдвигает страницы",
     "Клиент видит общее количество страниц"
    ],
    "a": 2,
    "e": "Курсор помнит последнюю увиденную запись; зато прыгнуть сразу на страницу 50 с ним нельзя."
   },
   {
    "q": "Почему поле сортировки проверяют по белому списку?",
    "o": [
     "Иначе сортировка всегда будет по убыванию",
     "Python не умеет сортировать по имени поля",
     "Без списка ответ не превратится в JSON",
     "Клиент мог бы сортировать по скрытым полям"
    ],
    "a": 3,
    "e": "По порядку строк можно узнать закрытые данные, а подстановка имени в SQL открывает путь к инъекции."
   },
   {
    "q": "Клиент прислал изменение с версией 3, а на сервере уже версия 4. Что делать?",
    "o": [
     "Сохранить изменения поверх новых",
     "Ответить 409, не меняя запись",
     "Ответить 404, будто записи нет",
     "Уменьшить версию на сервере до 3"
    ],
    "a": 1,
    "e": "Запись изменил кто-то другой; клиент должен перечитать её, иначе чужая правка потеряется."
   }
  ]
 },
 {
  "id": "fa-3-2",
  "body": "## Ошибка — тоже часть API\nУдачный ответ программист клиента видит в документации. А что придёт, если книги нет, цена отрицательная или упала база? Вот три ответа одного и того же приложения FastAPI без дополнительной настройки:\n```text\n404  {\"detail\": \"Not Found\"}\n422  {\"detail\": [{\"type\": \"missing\", \"loc\": [\"body\", \"title\"], \"msg\": \"Field required\", ...}]}\n500  Internal Server Error\n```\nВ первом `detail` — строка, во втором — список, а третий и вовсе не JSON. Клиенту придётся писать три разбора. Если авторы добавят ещё `{\"error\": \"...\"}` и `{\"message\": \"...\"}`, их станет пять.\n\nЦель урока — **единый формат**: любая ошибка приходит в одинаковой упаковке. Клиент один раз пишет функцию разбора и больше о ней не думает. По дороге мы отделим правила магазина от правил HTTP.\n\n## HTTPException: что умеет кроме кода\nВы уже писали `raise HTTPException(404, \"Книга не найдена\")`. Посмотрим на исключение внимательнее:\n```python\nfrom fastapi import FastAPI, HTTPException\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\n@app.get(\"/short\")\ndef short():\n    raise HTTPException(404)                        # detail подставится сам\n\n@app.get(\"/rich\")\ndef rich():\n    raise HTTPException(\n        status_code=409,\n        detail={\"code\": \"out_of_stock\", \"left\": 2},     # не только строка\n        headers={\"Retry-After\": \"60\"},                  # свои заголовки\n    )\n\nclient = TestClient(app)\nprint(client.get(\"/short\").json())       # {'detail': 'Not Found'}\nr = client.get(\"/rich\")\nprint(r.status_code, r.json())           # 409 {'detail': {'code': 'out_of_stock', 'left': 2}}\nprint(r.headers[\"retry-after\"])          # 60\n```\nЧто важно знать:\n- `detail` может быть строкой, словарём или списком, лишь бы он превращался в JSON;\n- если `detail` не указан, берётся стандартная фраза кода;\n- `raise` прерывает обработчик в любом месте, в том числе внутри вызванной функции или зависимости;\n- `headers` нужны не для красоты: к `401` добавляют `WWW-Authenticate`, к `429` и `503` — `Retry-After`.\n\n### Самая коварная опечатка\nНапишите `return` вместо `raise` — и программа не сломается, а соврёт:\n```python\nfrom fastapi import FastAPI, HTTPException\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\n@app.get(\"/books/{book_id}\")\ndef read(book_id: int):\n    return HTTPException(404, \"Книга не найдена\")      # ошибка: нужен raise\n\nr = TestClient(app).get(\"/books/1\")\nprint(r.status_code, r.json())\n# 200 {'status_code': 404, 'detail': 'Книга не найдена', 'headers': None}\n```\nКод ответа — `200`. Клиент решит, что всё хорошо. Такую ошибку ловит тест, который проверяет именно код.\n\n## Свои исключения: правила отдельно, HTTP отдельно\nПредставьте функцию «списать товар со склада». Её вызывает обработчик, а завтра вызовет ночной скрипт или команда в терминале. Если она бросает `HTTPException`, скрипт получит ошибку веб-сервера, хотя никакого запроса не было.\n\nПоэтому код с правилами магазина бросает **свои** исключения. Они говорят о деле, а не о протоколе. Удобно завести общего предка:\n```python\nclass AppError(Exception):\n    status = 400\n    code = \"app_error\"\n    title = \"Ошибка запроса\"\n\n    def __init__(self, detail: str, **extra):\n        super().__init__(detail)\n        self.detail = detail\n        self.extra = extra           # любые дополнительные данные\n\nclass NotFound(AppError):\n    status, code, title = 404, \"not_found\", \"Не найдено\"\n\nclass OutOfStock(AppError):\n    status, code, title = 409, \"out_of_stock\", \"Товара не хватает\"\n\nstock = {\"чай\": 2}\n\ndef take(name: str, count: int) -> int:\n    if name not in stock:\n        raise NotFound(f\"Товар «{name}» не найден\")\n    if stock[name] < count:\n        raise OutOfStock(\"На складе меньше, чем нужно\", left=stock[name])\n    stock[name] -= count\n    return stock[name]\n\ntry:\n    take(\"чай\", 5)\nexcept AppError as e:\n    print(e.code, e.detail, e.extra)\n# out_of_stock На складе меньше, чем нужно {'left': 2}\n```\nПоля `status`, `code` и `title` записаны прямо в классе: они одинаковы для всех таких ошибок. Функция `take` ничего не знает о FastAPI, и её легко проверить обычным тестом.\n\nЗачем нужен `code`, если есть код HTTP? Кодов HTTP мало: `409` может значить и «товар кончился», и «почта занята». По строке `out_of_stock` клиент решит, что показать. Сравнивать с ней надёжнее, чем с русской фразой: фразу завтра исправит редактор.\n\n## Обработчики исключений\nКто-то должен превратить `OutOfStock` в ответ. Это делает **обработчик исключений** — функция, которую FastAPI вызовет, когда исключение дойдёт до фреймворка. Достаточно одного обработчика на предка, он поймает всех наследников:\n```python\nfrom fastapi import FastAPI, Request\nfrom fastapi.responses import JSONResponse\nfrom fastapi.testclient import TestClient\n\nclass AppError(Exception):\n    status, code = 400, \"app_error\"\n\nclass EmailTaken(AppError):\n    status, code = 409, \"email_taken\"\n\napp = FastAPI()\n\n@app.exception_handler(AppError)\ndef on_app_error(request: Request, exc: AppError):\n    return JSONResponse({\"code\": exc.code, \"detail\": str(exc)}, exc.status)\n\n@app.post(\"/users\")\ndef register():\n    raise EmailTaken(\"Почта уже занята\")\n\nr = TestClient(app).post(\"/users\")\nprint(r.status_code, r.json())      # 409 {'code': 'email_taken', 'detail': 'Почта уже занята'}\n```\nОбработчик получает запрос и исключение, а вернуть должен готовый ответ: модель или словарь здесь не подойдут.\n\n### Кто кого ловит\nОбработчик можно зарегистрировать для класса или для кода: `@app.exception_handler(404)`. Порядок поиска такой:\n- для `HTTPException` сначала ищут обработчик её кода;\n- потом — обработчик самого класса;\n- потом — обработчик ближайшего родителя.\n\nОбработчик кода `409` на своё исключение `EmailTaken` не сработает: у обычного исключения нет кода HTTP, число в поле `status` — наше личное дело.\n\n### Ловушка с двумя HTTPException\nКлассов с таким именем два. FastAPI стоит на библиотеке Starlette, и `fastapi.HTTPException` — наследник `starlette.exceptions.HTTPException`. Ошибки «нет такого адреса» и «нет такого метода» бросает сама Starlette, то есть **родителя**. Обработчик наследника их не увидит:\n```python\nfrom fastapi import FastAPI, HTTPException\nfrom fastapi.responses import JSONResponse\nfrom fastapi.testclient import TestClient\nfrom starlette.exceptions import HTTPException as StarletteHTTPException\n\nprint(issubclass(HTTPException, StarletteHTTPException))     # True\n\ndef on_http_error(request, exc):\n    return JSONResponse({\"code\": \"http\", \"detail\": exc.detail}, exc.status_code, exc.headers)\n\nfor cls in (HTTPException, StarletteHTTPException):\n    app = FastAPI()\n    app.add_exception_handler(cls, on_http_error)\n    print(TestClient(app).get(\"/no-such-page\").json())\n# {'detail': 'Not Found'}\n# {'code': 'http', 'detail': 'Not Found'}\n```\nВывод: регистрируйте обработчик для класса из Starlette, а бросайте `HTTPException` из FastAPI. Метод `add_exception_handler` делает то же, что декоратор. И не забудьте передать `exc.headers`, иначе пропадут `Allow` и `WWW-Authenticate`.\n\n## Ошибка 422 подробно\nКогда данные не подошли под модель, FastAPI бросает `RequestValidationError`. В ней список: по одной записи на каждую ошибку.\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel\n\nclass Item(BaseModel):\n    name: str\n    price: int\n\nclass Order(BaseModel):\n    items: list[Item]\n\napp = FastAPI()\n\n@app.post(\"/orders\")\ndef create(order: Order):\n    return order\n\nr = TestClient(app).post(\"/orders\", json={\"items\": [{\"name\": \"чай\", \"price\": \"дорого\"}]})\nerror = r.json()[\"detail\"][0]\nprint(error[\"type\"])      # int_parsing\nprint(error[\"loc\"])       # ['body', 'items', 0, 'price']\nprint(error[\"msg\"])       # Input should be a valid integer, unable to parse string as an integer\nprint(error[\"input\"])     # дорого\n```\nПоля записи:\n- `loc` — путь к месту ошибки. Первый элемент говорит, где искать: `body`, `query`, `path`, `header` или `cookie`. Число — номер элемента в списке;\n- `type` — постоянное имя ошибки, на него можно опираться в программе;\n- `msg` — фраза для человека, по-английски;\n- `input` — присланное значение;\n- `ctx` — подробности, например граница `{\"ge\": 1}`. Есть не всегда.\n\nЕсли тело вообще не разобралось как JSON, придёт тот же `422` с типом `json_invalid`.\n\n### Две опасности стандартного ответа\nПервая: в `input` возвращается то, что прислал клиент. Если не прошёл проверку пароль, он окажется в ответе, а потом и в чьём-нибудь журнале. Вторая видна, только когда пишешь свой обработчик:\n```python\nimport json\nfrom pydantic import BaseModel, ValidationError, field_validator\n\nclass User(BaseModel):\n    password: str\n\n    @field_validator(\"password\")\n    @classmethod\n    def long_enough(cls, value):\n        if len(value) < 8:\n            raise ValueError(\"слишком короткий\")\n        return value\n\ntry:\n    User(password=\"12345\")\nexcept ValidationError as e:\n    error = e.errors()[0]\n    print(error[\"input\"])                       # 12345\n    print(error[\"ctx\"])                         # {'error': ValueError('слишком короткий')}\n    try:\n        json.dumps(error)\n    except TypeError as problem:\n        print(problem)      # Object of type ValueError is not JSON serializable\n```\nВ `ctx` лежит само исключение, и в JSON оно не превращается. Обработчик, который отдаёт `exc.errors()` как есть, долго работает, а на первом своём валидаторе падает с `500`. Решение одно для обеих бед: берите из записи только нужные поля.\n\n## Формат Problem Details\nСвой формат можно придумать, но есть готовый стандарт — **RFC 9457, Problem Details**. Его понимают многие библиотеки и шлюзы. Это объект JSON с пятью известными полями:\n```text\nHTTP/1.1 409 Conflict\nContent-Type: application/problem+json\n\n{\n  \"type\": \"https://shop.example/errors/out_of_stock\",\n  \"title\": \"Товара не хватает\",\n  \"status\": 409,\n  \"detail\": \"На складе меньше, чем нужно\",\n  \"instance\": \"/orders\",\n  \"left\": 2\n}\n```\n- `type` — адрес, который однозначно называет **вид** ошибки. Хорошо, если по нему открывается страница с объяснением. Нет своего вида — пишут `about:blank`, это и значение по умолчанию;\n- `title` — короткое название вида. У одинакового `type` оно не меняется;\n- `status` — тот же код HTTP, что и в ответе;\n- `detail` — что случилось именно сейчас;\n- `instance` — где случилось: адрес запроса или номер происшествия.\n\nВсе поля необязательные. Рядом можно добавлять свои: здесь это `left`. Тип содержимого — `application/problem+json`, по нему клиент узнаёт формат ещё до разбора.\n\n## Неожиданная ошибка: 500\nДеление на ноль, упавшая база — таких исключений вы не бросали. FastAPI ответит голым текстом `Internal Server Error`. Чтобы сохранить формат, зарегистрируйте обработчик для `Exception`.\n\nЗдесь два правила. Клиенту — никаких подробностей: текст исключения выдаст имена таблиц, пути и чужие данные. Себе — всё, в журнал. А чтобы связать жалобу клиента с записью журнала, обеим сторонам дают один случайный номер.\n```python\nfrom uuid import uuid4\nfrom fastapi import FastAPI\nfrom fastapi.responses import JSONResponse\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\njournal = []                         # в настоящем проекте — logging\n\n@app.exception_handler(Exception)\ndef on_crash(request, exc):\n    error_id = uuid4().hex[:8]\n    journal.append((error_id, repr(exc)))\n    return JSONResponse({\"title\": \"Внутренняя ошибка\", \"status\": 500, \"error_id\": error_id}, 500)\n\n@app.get(\"/report\")\ndef report():\n    return 1 / 0\n\nclient = TestClient(app, raise_server_exceptions=False)\nbody = client.get(\"/report\").json()\nprint(body[\"title\"], body[\"error_id\"] == journal[0][0])      # Внутренняя ошибка True\nprint(journal[0][1])                                         # ZeroDivisionError('division by zero')\n```\nПосле обработчика `Exception` сервер всё равно передаёт исключение дальше, чтобы Uvicorn записал его в журнал целиком. Поэтому `TestClient` по умолчанию роняет тест. Настройка `raise_server_exceptions=False` просит отдать ответ, как увидел бы его клиент.\n\n> Не ловите все ошибки через try/except Exception в каждом обработчике. Так вы превратите HTTPException с кодом 404 в ответ 500 и спрячете настоящие поломки.\n\n## Всё вместе\nФайл `errors.py` подключается к любому приложению одной строкой `setup_errors(app)`:\n```python\nimport logging\nfrom uuid import uuid4\nfrom fastapi import FastAPI, HTTPException\nfrom fastapi.exceptions import RequestValidationError\nfrom fastapi.responses import JSONResponse\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel, Field\nfrom starlette.exceptions import HTTPException as StarletteHTTPException\n\nlog = logging.getLogger(\"shop\")\nlog.addHandler(logging.NullHandler())        # пример без вывода; настройте свой\n\nclass AppError(Exception):\n    status, code, title = 400, \"app_error\", \"Ошибка запроса\"\n\n    def __init__(self, detail: str, **extra):\n        super().__init__(detail)\n        self.detail, self.extra = detail, extra\n\nclass OutOfStock(AppError):\n    status, code, title = 409, \"out_of_stock\", \"Товара не хватает\"\n\nclass Problem(BaseModel):                    # только для документации\n    type: str\n    title: str\n    status: int\n    detail: str | None = None\n    instance: str\n\ndef problem(request, status, title, detail=None, type=\"about:blank\", headers=None, **extra):\n    body = {**extra, \"type\": type, \"title\": title, \"status\": status, \"instance\": request.url.path}\n    if detail is not None:\n        body[\"detail\"] = detail\n    return JSONResponse(body, status, headers, media_type=\"application/problem+json\")\n\ndef setup_errors(app: FastAPI):\n    @app.exception_handler(AppError)\n    def on_app_error(request, exc):\n        kind = f\"https://shop.example/errors/{exc.code}\"\n        return problem(request, exc.status, exc.title, exc.detail, kind, **exc.extra)\n\n    @app.exception_handler(StarletteHTTPException)\n    def on_http_error(request, exc):\n        return problem(request, exc.status_code, str(exc.detail), headers=exc.headers)\n\n    @app.exception_handler(RequestValidationError)\n    def on_invalid(request, exc):\n        errors = [{\"field\": \".\".join(str(part) for part in e[\"loc\"][1:]),\n                   \"in\": e[\"loc\"][0], \"code\": e[\"type\"], \"message\": e[\"msg\"]}\n                  for e in exc.errors()]\n        return problem(request, 422, \"Данные не прошли проверку\", errors=errors)\n\n    @app.exception_handler(Exception)\n    def on_crash(request, exc):\n        error_id = uuid4().hex\n        log.error(\"ошибка %s\", error_id, exc_info=exc)\n        return problem(request, 500, \"Внутренняя ошибка\", error_id=error_id)\n\nclass OrderIn(BaseModel):\n    name: str\n    count: int = Field(ge=1)\n\napp = FastAPI(responses={422: {\"model\": Problem, \"description\": \"Данные не прошли проверку\"}})\nsetup_errors(app)\n\n@app.post(\"/orders\", responses={409: {\"model\": Problem, \"description\": \"Не хватает товара\"}})\ndef create_order(order: OrderIn):\n    raise OutOfStock(\"На складе меньше, чем нужно\", left=2)\n\nclient = TestClient(app)\nr = client.post(\"/orders\", json={\"name\": \"чай\", \"count\": 5})\nprint(r.status_code, r.headers[\"content-type\"])        # 409 application/problem+json\nprint(r.json()[\"type\"], r.json()[\"left\"])              # https://shop.example/errors/out_of_stock 2\nprint(client.post(\"/orders\", json={\"name\": \"чай\", \"count\": 0}).json()[\"errors\"])\n# [{'field': 'count', 'in': 'body', 'code': 'greater_than_equal', 'message': 'Input should be greater than or equal to 1'}]\nr = client.get(\"/orders\")\nprint(r.status_code, r.json()[\"title\"], r.headers[\"allow\"])       # 405 Method Not Allowed POST\ncodes = client.get(\"/openapi.json\").json()[\"paths\"][\"/orders\"][\"post\"][\"responses\"]\nprint(sorted(codes))                                   # ['200', '409', '422']\n```\nПараметр `responses` не меняет поведение, он только описывает ответы в документации. Без него клиент не узнает о `409`: FastAPI не умеет угадывать, какие исключения бросает ваш код. А для `422` он показывал бы свою старую схему, которой мы больше не следуем.\n\nОбратите внимание на порядок в `problem`: сначала `**extra`, потом основные поля. Случайный `extra` с именем `status` не испортит ответ.\n\n## Типичные ошибки\n- `return HTTPException(...)` вместо `raise`: клиент получает `200`.\n- Код `200` с телом `{\"error\": ...}`: программы смотрят прежде всего на код.\n- `HTTPException` глубоко в правилах магазина: этот код нельзя использовать вне сайта.\n- Обработчик только для `fastapi.HTTPException`: ошибки 404 и 405 самого фреймворка уходят в старом виде.\n- `str(exc)` в ответе с кодом 500: наружу утекают внутренности.\n- `exc.errors()` целиком в ответе: возвращаются пароли, а свои валидаторы роняют сервер.\n\n## Итоги\n- Ошибка — часть договора с клиентом, у всех ошибок одна форма.\n- Правила бросают свои исключения с общим предком, обработчик переводит их в HTTP.\n- Обработчик ищут по коду, затем по классу и его родителям. Для 404 и 405 нужен класс из Starlette.\n- В ответе 422 важны `loc` и `type`; `input` и `ctx` наружу не отдавайте.\n- Problem Details: `type`, `title`, `status`, `detail`, `instance` и `application/problem+json`.\n- При ошибке 500 клиенту — номер, в журнал — подробности.",
  "tasks": [
   {
    "q": "Повторите поведение HTTPException без своих обработчиков: по коду и тексту составьте ответ сервера.\n\nВходные данные:\nДве строки. В первой — код: 400, 401, 403, 404, 405 или 409. Во второй — текст detail или знак «-», если detail не указали.\n\nВыходные данные:\nОдна строка: код, пробел и тело ответа в JSON с единственным полем detail (json.dumps с ensure_ascii=False). Если текст не указан, берётся стандартная английская фраза этого кода: Bad Request, Unauthorized, Forbidden, Not Found, Method Not Allowed или Conflict.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom http import HTTPStatus\n\ncode = int(input())\ndetail = input()\nif detail == \"-\":\n    detail = HTTPStatus(code).phrase\nprint(code, json.dumps({\"detail\": detail}, ensure_ascii=False))",
    "method": "Стандартные фразы не нужно набирать руками: они есть в http.HTTPStatus, там же их берёт и Starlette. Знак «-» в задаче играет роль None: в настоящем классе detail по умолчанию равен None. Ответ собирает json.dumps, а не склейка строк: иначе кавычка в тексте сломала бы JSON.",
    "tests": [
     {
      "input": "404\nКнига «Мы» не найдена",
      "expected": "404 {\"detail\": \"Книга «Мы» не найдена\"}"
     },
     {
      "input": "405\n-",
      "expected": "405 {\"detail\": \"Method Not Allowed\"}"
     },
     {
      "input": "409\nАртикул \"A-1\" занят",
      "expected": "409 {\"detail\": \"Артикул \\\"A-1\\\" занят\"}"
     }
    ]
   },
   {
    "q": "В обработчике две ошибки: для неизвестной книги клиент получает код 200, а ответ на обращение без ключа не говорит, как представиться. Исправьте код. Адрес, параметры, условия, коды и тексты не меняйте.\n\nЧто нужно написать:\nИсправленную функцию read вместе с декоратором. В ответе 401 должен появиться заголовок WWW-Authenticate со значением ApiKey.",
    "lang": "text",
    "starter": "@app.get(\"/books/{book_id}\")\ndef read(book_id: int, x_key: Annotated[str, Header()] = \"\"):\n    if x_key != settings.key:\n        raise HTTPException(401, \"Нужен ключ\")\n    if book_id not in books:\n        return HTTPException(404, \"Книга не найдена\")\n    return books[book_id]",
    "solution": "@app.get(\"/books/{book_id}\")\ndef read(book_id: int, x_key: Annotated[str, Header()] = \"\"):\n    if x_key != settings.key:\n        raise HTTPException(401, \"Нужен ключ\", headers={\"WWW-Authenticate\": \"ApiKey\"})\n    if book_id not in books:\n        raise HTTPException(404, \"Книга не найдена\")\n    return books[book_id]",
    "method": "HTTPException — исключение, а не ответ. Если его вернуть, FastAPI превратит объект в JSON и отправит с кодом 200. Заголовок WWW-Authenticate стандарт требует при каждом ответе 401: он сообщает, каким способом войти. У параметра headers имена и значения — строки.",
    "tests": [
     {
      "check": "(t => !/return\\s+HTTPException/.test(t) && /raise\\s+HTTPException\\(\\s*(status_code\\s*=\\s*)?(404|status\\.HTTP_404_NOT_FOUND)\\s*,\\s*(detail\\s*=\\s*)?[\"']Книга не найдена[\"'],?\\s*\\)/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Исключение 404 бросается, а не возвращается"
     },
     {
      "check": "(t => /raise\\s+HTTPException\\((?=[^}]*(401|HTTP_401_UNAUTHORIZED))(?=[^}]*Нужен ключ)[^}]*headers\\s*=\\s*\\{\\s*[\"']WWW-Authenticate[\"']\\s*:\\s*[\"']ApiKey[\"'],?\\s*\\}/i.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "В ответе 401 есть заголовок WWW-Authenticate"
     },
     {
      "check": "(t => /@app\\.get\\([\"']\\/books\\/\\{book_id\\}[\"']\\)/.test(t) && /if\\s+x_key\\s*!=\\s*settings\\.key\\s*:/.test(t) && /if\\s+book_id\\s+not\\s+in\\s+books\\s*:/.test(t) && /return\\s+books\\[book_id\\]/.test(t) && /!=\\s*settings\\.key\\s*:\\s*\\n\\s*raise/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Условия и обычный ответ сохранились"
     }
    ]
   },
   {
    "q": "Переведите список ошибок 422 в понятный вид для формы на сайте.\n\nВходные данные:\nОдна строка — тело ответа FastAPI в JSON: объект с полем detail, в нём список от 1 до 20 объектов. У каждого есть loc (список из строк и целых чисел, первый элемент — body, query или path) и msg (строка).\n\nВыходные данные:\nПо строке на ошибку в том же порядке: «МЕСТО ПУТЬ: сообщение». Место — первый элемент loc. Имена в пути соединяются точкой, а числа пишутся в квадратных скобках без точки: items[0].price. Если после места ничего нет, вместо пути ставится «-».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nfor error in json.loads(input())[\"detail\"]:\n    place, *path = error[\"loc\"]\n    text = \"\"\n    for part in path:\n        if isinstance(part, int):\n            text += f\"[{part}]\"\n        else:\n            text += f\".{part}\"\n    print(f\"{place} {text.lstrip('.') or '-'}: {error['msg']}\")",
    "method": "Распаковка «place, *path» отделяет место от пути. Проверяем тип каждой части: число — это номер в списке, строка — имя поля. Точку ставим перед каждым именем, а лишнюю в начале убираем один раз в конце. Путь бывает пустым, когда не подошло всё тело сразу.",
    "tests": [
     {
      "input": "{\"detail\": [{\"loc\": [\"body\", \"items\", 0, \"price\"], \"msg\": \"Field required\"}, {\"loc\": [\"query\", \"limit\"], \"msg\": \"Input should be a valid integer\"}]}",
      "expected": "body items[0].price: Field required\nquery limit: Input should be a valid integer"
     },
     {
      "input": "{\"detail\": [{\"loc\": [\"body\"], \"msg\": \"Field required\"}]}",
      "expected": "body -: Field required"
     },
     {
      "input": "{\"detail\": [{\"loc\": [\"body\", \"matrix\", 2, 10], \"msg\": \"Input should be a valid number\"}, {\"loc\": [\"body\", 3, \"name\"], \"msg\": \"Field required\"}]}",
      "expected": "body matrix[2][10]: Input should be a valid number\nbody [3].name: Field required"
     }
    ]
   },
   {
    "q": "Магазин отклонил оплату: на карте не хватило денег. Составьте тело ответа в формате Problem Details.\n\nЧто нужно написать:\nОдин объект JSON. Вид ошибки — адрес https://shop.example/errors/no-money, название «Недостаточно денег», код 402, пояснение «Нужно 500, на карте 120», место — /orders/7/payment. Своё дополнительное поле balance — число 120. Для остальных данных используйте пять стандартных полей.",
    "lang": "text",
    "starter": "",
    "solution": "{\n  \"type\": \"https://shop.example/errors/no-money\",\n  \"title\": \"Недостаточно денег\",\n  \"status\": 402,\n  \"detail\": \"Нужно 500, на карте 120\",\n  \"instance\": \"/orders/7/payment\",\n  \"balance\": 120\n}",
    "method": "Поля type и title описывают вид ошибки и одинаковы для всех таких отказов, а detail и instance — этот случай. Число баланса вынесено отдельно: программа клиента не должна искать его внутри фразы. Код пишут числом, а не строкой.",
    "tests": [
     {
      "check": "(o => o.type === \"https://shop.example/errors/no-money\" && o.title === \"Недостаточно денег\")(JSON.parse(code))",
      "label": "Это верный JSON с видом и названием ошибки"
     },
     {
      "check": "(o => o.status === 402 && o.detail.replace(/\\.$/, \"\") === \"Нужно 500, на карте 120\" && o.instance === \"/orders/7/payment\")(JSON.parse(code))",
      "label": "Код, пояснение и место"
     },
     {
      "check": "(o => o.balance === 120 && Object.keys(o).length === 6)(JSON.parse(code))",
      "label": "Добавлено своё поле balance и нет лишних"
     }
    ]
   },
   {
    "q": "Напишите кошелёк, который ничего не знает об HTTP, и тонкую прослойку, переводящую его исключения в ответы.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30), далее n команд: «open ИМЯ» (открыть счёт с нулём), «add ИМЯ СУММА», «pay ИМЯ СУММА». Имена — слова, суммы — целые числа, возможно нулевые и отрицательные.\n\nВыходные данные:\nПо строке на команду. Успех open — «201 0», остальных — «200 БАЛАНС» (новый баланс). Ошибки: «409 account_exists» — счёт уже есть; «404 no_account» — счёта нет; «400 bad_amount» — сумма меньше 1; «402 no_money not_enough=СКОЛЬКО» — не хватает денег. Если подходят две ошибки, сначала проверяется счёт, потом сумма.",
    "lang": "python",
    "starter": "class WalletError(Exception):\n    status, code = 400, \"wallet_error\"\n\n    def __init__(self, **extra):\n        super().__init__(self.code)\n        self.extra = extra\n\n# объявите четыре наследника и класс Wallet с методами open, add, pay\n\nwallet = Wallet()\nfor _ in range(int(input())):\n    command, name, *rest = input().split()\n    try:\n        result = getattr(wallet, command)(name, *map(int, rest))\n        print(201 if command == \"open\" else 200, result)\n    except WalletError as e:\n        print(e.status, e.code, *(f\"{k}={v}\" for k, v in e.extra.items()))",
    "solution": "class WalletError(Exception):\n    status, code = 400, \"wallet_error\"\n\n    def __init__(self, **extra):\n        super().__init__(self.code)\n        self.extra = extra\n\nclass AccountExists(WalletError):\n    status, code = 409, \"account_exists\"\n\nclass NoAccount(WalletError):\n    status, code = 404, \"no_account\"\n\nclass BadAmount(WalletError):\n    status, code = 400, \"bad_amount\"\n\nclass NoMoney(WalletError):\n    status, code = 402, \"no_money\"\n\nclass Wallet:\n    def __init__(self):\n        self.accounts = {}\n\n    def open(self, name):\n        if name in self.accounts:\n            raise AccountExists\n        self.accounts[name] = 0\n        return 0\n\n    def check(self, name, amount):\n        if name not in self.accounts:\n            raise NoAccount\n        if amount < 1:\n            raise BadAmount\n\n    def add(self, name, amount):\n        self.check(name, amount)\n        self.accounts[name] += amount\n        return self.accounts[name]\n\n    def pay(self, name, amount):\n        self.check(name, amount)\n        left = self.accounts[name] - amount\n        if left < 0:\n            raise NoMoney(not_enough=-left)\n        self.accounts[name] = left\n        return left\n\nwallet = Wallet()\nfor _ in range(int(input())):\n    command, name, *rest = input().split()\n    try:\n        result = getattr(wallet, command)(name, *map(int, rest))\n        print(201 if command == \"open\" else 200, result)\n    except WalletError as e:\n        print(e.status, e.code, *(f\"{k}={v}\" for k, v in e.extra.items()))",
    "method": "Методы кошелька бросают исключения с именами из жизни, а код HTTP лежит в классе и используется только в одном месте — в except, который играет роль обработчика. Ловим предка, поэтому новая ошибка потребует лишь нового класса. Запись «raise AccountExists» без скобок создаёт объект сама.",
    "tests": [
     {
      "input": "5\nopen anna\nadd anna 100\npay anna 130\npay anna 30\nopen anna",
      "expected": "201 0\n200 100\n402 no_money not_enough=30\n200 70\n409 account_exists"
     },
     {
      "input": "3\nadd oleg -5\nopen oleg\nadd oleg 0",
      "expected": "404 no_account\n201 0\n400 bad_amount"
     },
     {
      "input": "4\nopen a\nopen b\npay a 1\npay b -1",
      "expected": "201 0\n201 0\n402 no_money not_enough=1\n400 bad_amount"
     }
    ]
   },
   {
    "q": "Напишите обработчик для своих исключений. Класс AppError уже объявлен, у его объектов есть поля status, code и detail. Приложение называется app, JSONResponse и Request импортированы.\n\nЧто нужно написать:\nФункцию on_app_error с декоратором, которая регистрирует её для AppError. Она возвращает JSONResponse с телом {\"code\": ..., \"detail\": ...} из полей исключения, кодом из поля status и типом содержимого application/problem+json. Параметры назовите request и exc.",
    "lang": "text",
    "starter": "",
    "solution": "@app.exception_handler(AppError)\ndef on_app_error(request: Request, exc: AppError):\n    return JSONResponse(\n        status_code=exc.status,\n        content={\"code\": exc.code, \"detail\": exc.detail},\n        media_type=\"application/problem+json\",\n    )",
    "method": "Обработчик регистрируется один раз на предка и ловит всех наследников. Вернуть надо именно объект ответа: словарь здесь не превратится в JSON сам. Без status_code ответ ушёл бы с кодом 200, и клиент не заметил бы ошибки.",
    "tests": [
     {
      "check": "(t => /@app\\.exception_handler\\(\\s*AppError\\s*\\)\\s*\\n\\s*(async\\s+)?def\\s+on_app_error\\(\\s*request\\b[^,]*,\\s*exc\\b[^)]*\\)/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Обработчик зарегистрирован для AppError"
     },
     {
      "check": "(t => /return\\s+JSONResponse\\(/.test(t) && /[\"']code[\"']\\s*:\\s*exc\\.code\\b/.test(t) && /[\"']detail[\"']\\s*:\\s*(exc\\.detail\\b|str\\(exc\\))/.test(t) && (/status_code\\s*=\\s*exc\\.status\\b(?!_)/.test(t) || /\\}\\s*,\\s*exc\\.status\\b(?!_)/.test(t)))(code.replace(/#.*$/gm, \"\"))",
      "label": "Тело и код взяты из исключения"
     },
     {
      "check": "(t => /media_type\\s*=\\s*[\"']application\\/problem\\+json[\"']|headers\\s*=\\s*\\{\\s*[\"']content-type[\"']\\s*:\\s*[\"']application\\/problem\\+json[\"']/i.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Указан тип содержимого Problem Details"
     }
    ]
   },
   {
    "q": "Подготовьте тело отклонённого запроса к записи в журнал: скройте секреты на любой глубине.\n\nВходные данные:\nДве строки: через пробел имена секретных полей (от 1 до 5) и тело запроса — любое значение JSON (вложенность до 20 уровней).\n\nВыходные данные:\nОдна строка — то же значение в JSON (json.dumps с ensure_ascii=False), где значение каждого секретного поля заменено строкой «***», чем бы оно ни было. Имена полей сравниваются без учёта регистра, порядок полей сохраняется.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nsecret = set(input().lower().split())\n\ndef hide(value):\n    if isinstance(value, dict):\n        return {key: \"***\" if key.lower() in secret else hide(item) for key, item in value.items()}\n    if isinstance(value, list):\n        return [hide(item) for item in value]\n    return value\n\nprint(json.dumps(hide(json.loads(input())), ensure_ascii=False))",
    "method": "Тело запроса — дерево, поэтому функция вызывает сама себя для словарей и списков, а простые значения возвращает как есть. Секрет заменяем целиком, не заглядывая внутрь: под именем card может лежать целый объект. Такой же приём пригодится для exc.body в обработчике ошибки 422.",
    "tests": [
     {
      "input": "password token\n{\"login\": \"анна\", \"Password\": \"12345\", \"age\": 20}",
      "expected": "{\"login\": \"анна\", \"Password\": \"***\", \"age\": 20}"
     },
     {
      "input": "card cvv\n[{\"card\": {\"number\": \"4000\", \"cvv\": 123}, \"sum\": 5}, {\"items\": [{\"CVV\": null}]}]",
      "expected": "[{\"card\": \"***\", \"sum\": 5}, {\"items\": [{\"CVV\": \"***\"}]}]"
     },
     {
      "input": "token\n\"token\"",
      "expected": "\"token\""
     }
    ]
   },
   {
    "q": "Вы пишете клиент к чужим сервисам, и каждый сообщает об ошибках по-своему. Сведите ответы к одной короткой фразе.\n\nВходные данные:\nДве строки: код ответа (целое число от 400 до 599) и тело ответа — строка, которая может быть пустой или не быть JSON.\n\nВыходные данные:\nОдна строка «КОД: ФРАЗА». Фразу ищут так. Тело — объект JSON: если detail — непустая строка, она и есть фраза; если detail — непустой список объектов, фраза — их поля msg через «; »; иначе подходит первое непустое строковое значение из полей title, message, error. Если ничего не нашлось или тело — не объект JSON, фраза — «ошибка клиента» для кодов 4xx и «ошибка сервера» для 5xx.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef phrase(status, body):\n    try:\n        data = json.loads(body)\n    except ValueError:\n        data = None\n    if isinstance(data, dict):\n        detail = data.get(\"detail\")\n        if isinstance(detail, list) and detail:\n            return \"; \".join(item[\"msg\"] for item in detail)\n        for value in [detail] + [data.get(name) for name in (\"title\", \"message\", \"error\")]:\n            if isinstance(value, str) and value:\n                return value\n    return \"ошибка клиента\" if status < 500 else \"ошибка сервера\"\n\nstatus = int(input())\nprint(f\"{status}: {phrase(status, input())}\")",
    "method": "Клиент не должен падать от чужого ответа, поэтому проверяем всё: разбирается ли JSON, объект ли это, строка ли в поле. JSONDecodeError — наследник ValueError. Длина этой функции показывает цену разнобоя: при едином формате хватило бы одной строчки.",
    "tests": [
     {
      "input": "422\n{\"detail\": [{\"loc\": [\"body\", \"age\"], \"msg\": \"Field required\"}, {\"loc\": [\"body\", \"name\"], \"msg\": \"String too short\"}]}",
      "expected": "422: Field required; String too short"
     },
     {
      "input": "502\n<html><h1>Bad Gateway</h1></html>",
      "expected": "502: ошибка сервера"
     },
     {
      "input": "409\n{\"detail\": {\"n\": 1}, \"title\": \"\", \"message\": null, \"error\": \"Почта занята\"}",
      "expected": "409: Почта занята"
     }
    ]
   },
   {
    "q": "Напишите функцию problem, которая превращает любое исключение в Problem Details. Классы исключений и их использование есть в заготовке.\n\nВходные данные:\nДве строки: адрес запроса и одна из команд, которую разбирает заготовка: «stock ЧИСЛО», «http КОД текст», «crash текст».\n\nВыходные данные:\nОдна строка JSON (json.dumps с ensure_ascii=False). Порядок полей: type, title, status, detail, instance, затем дополнительные поля. Для AppError: type — «/errors/» и code, остальное из полей исключения, дополнительные поля — из extra, но они не могут заменить пять основных. Для HTTPError: type — «about:blank», title — стандартная фраза кода из http.HTTPStatus, detail — текст. Для любого другого исключения: type — «about:blank», title — «Internal Server Error», status — 500, detail — «Сообщите номер ошибки», дополнительное поле error_id со значением «e-1»; текст исключения показывать нельзя.",
    "lang": "python",
    "starter": "import json\nfrom http import HTTPStatus\n\nclass AppError(Exception):\n    status, code, title = 400, \"app_error\", \"Ошибка запроса\"\n\n    def __init__(self, detail, **extra):\n        super().__init__(detail)\n        self.detail, self.extra = detail, extra\n\nclass OutOfStock(AppError):\n    status, code, title = 409, \"out_of_stock\", \"Товара не хватает\"\n\nclass HTTPError(Exception):\n    def __init__(self, status, detail):\n        self.status, self.detail = status, detail\n\ndef problem(exc, path):\n    ...   # верните словарь\n\npath = input()\ncommand, _, rest = input().partition(\" \")\ntry:\n    if command == \"stock\":\n        raise OutOfStock(\"Мало товара\", left=int(rest), status=\"wait\")\n    if command == \"http\":\n        code, _, text = rest.partition(\" \")\n        raise HTTPError(int(code), text)\n    raise RuntimeError(rest)\nexcept Exception as e:\n    print(json.dumps(problem(e, path), ensure_ascii=False))",
    "solution": "import json\nfrom http import HTTPStatus\n\nclass AppError(Exception):\n    status, code, title = 400, \"app_error\", \"Ошибка запроса\"\n\n    def __init__(self, detail, **extra):\n        super().__init__(detail)\n        self.detail, self.extra = detail, extra\n\nclass OutOfStock(AppError):\n    status, code, title = 409, \"out_of_stock\", \"Товара не хватает\"\n\nclass HTTPError(Exception):\n    def __init__(self, status, detail):\n        self.status, self.detail = status, detail\n\ndef problem(exc, path):\n    kind, extra = \"about:blank\", {}\n    if isinstance(exc, AppError):\n        kind = f\"/errors/{exc.code}\"\n        title, status, detail, extra = exc.title, exc.status, exc.detail, exc.extra\n    elif isinstance(exc, HTTPError):\n        title, status, detail = HTTPStatus(exc.status).phrase, exc.status, exc.detail\n    else:\n        title, status = \"Internal Server Error\", 500\n        detail, extra = \"Сообщите номер ошибки\", {\"error_id\": \"e-1\"}\n    main = {\"type\": kind, \"title\": title, \"status\": status, \"detail\": detail, \"instance\": path}\n    return main | extra | main\n\npath = input()\ncommand, _, rest = input().partition(\" \")\ntry:\n    if command == \"stock\":\n        raise OutOfStock(\"Мало товара\", left=int(rest), status=\"wait\")\n    if command == \"http\":\n        code, _, text = rest.partition(\" \")\n        raise HTTPError(int(code), text)\n    raise RuntimeError(rest)\nexcept Exception as e:\n    print(json.dumps(problem(e, path), ensure_ascii=False))",
    "method": "Исключения делятся на три группы: свои, ошибки HTTP и неожиданные. Выражение «main | extra | main» решает две задачи: первый main задаёт порядок полей, второй возвращает основным полям их значения, если extra их затёр. Текст неожиданной ошибки клиент не видит: вместо него номер, по которому вы найдёте запись в журнале.",
    "tests": [
     {
      "input": "/orders\nstock 2",
      "expected": "{\"type\": \"/errors/out_of_stock\", \"title\": \"Товара не хватает\", \"status\": 409, \"detail\": \"Мало товара\", \"instance\": \"/orders\", \"left\": 2}"
     },
     {
      "input": "/books/9\nhttp 404 Книга не найдена",
      "expected": "{\"type\": \"about:blank\", \"title\": \"Not Found\", \"status\": 404, \"detail\": \"Книга не найдена\", \"instance\": \"/books/9\"}"
     },
     {
      "input": "/report\ncrash password=qwerty",
      "expected": "{\"type\": \"about:blank\", \"title\": \"Internal Server Error\", \"status\": 500, \"detail\": \"Сообщите номер ошибки\", \"instance\": \"/report\", \"error_id\": \"e-1\"}"
     }
    ]
   },
   {
    "q": "Напишите класс App, который вызывает обработчики и ловит исключения так же, как FastAPI. Исключения и сценарий есть в заготовке, менять их не нужно.\n\nВходные данные:\nПервая строка — через пробел ключи, для которых зарегистрированы обработчики: целые числа (коды) и имена классов HTTPError, FastError, ShopError, Exception; строка может быть пустой. Вторая строка — целое число n (от 1 до 10), далее n строк с тем, что бросает обработчик адреса: «FastError КОД», «HTTPError КОД», «NoBook» или «KeyError».\n\nВыходные данные:\nПо строке на каждое исключение. Если обработчик нашёлся — «handler КЛЮЧ», где ключ — код или имя класса, для которого он зарегистрирован. Поиск: для HTTPError и наследников сначала обработчик кода, затем для любого исключения — его класса и ближайших родителей по порядку. Если обработчика нет: для HTTPError и наследников — «default КОД», для остальных — «500».",
    "lang": "python",
    "starter": "class HTTPError(Exception):            # как класс из Starlette\n    def __init__(self, status):\n        self.status = status\n\nclass FastError(HTTPError):            # как класс из FastAPI\n    pass\n\nclass ShopError(Exception):\n    pass\n\nclass NoBook(ShopError):\n    pass\n\nclass App:\n    # допишите __init__, декоратор exception_handler(key) и метод call(func):\n    # call вызывает func() и возвращает её результат или ответ на исключение\n    ...\n\nnames = {c.__name__: c for c in (HTTPError, FastError, ShopError, NoBook, KeyError, Exception)}\napp = App()\nfor key in input().split():\n    @app.exception_handler(int(key) if key.isdigit() else names[key])\n    def handle(exc, key=key):\n        return f\"handler {key}\"\n\nfor _ in range(int(input())):\n    name, *args = input().split()\n    def endpoint():\n        raise names[name](*map(int, args))\n    print(app.call(endpoint))",
    "solution": "class HTTPError(Exception):            # как класс из Starlette\n    def __init__(self, status):\n        self.status = status\n\nclass FastError(HTTPError):            # как класс из FastAPI\n    pass\n\nclass ShopError(Exception):\n    pass\n\nclass NoBook(ShopError):\n    pass\n\nclass App:\n    def __init__(self):\n        self.handlers = {}\n\n    def exception_handler(self, key):\n        def decorator(func):\n            self.handlers[key] = func\n            return func\n        return decorator\n\n    def find(self, exc):\n        if isinstance(exc, HTTPError) and exc.status in self.handlers:\n            return self.handlers[exc.status]\n        for cls in type(exc).__mro__:\n            if cls in self.handlers:\n                return self.handlers[cls]\n        return None\n\n    def call(self, func):\n        try:\n            return func()\n        except Exception as exc:\n            handler = self.find(exc)\n            if handler:\n                return handler(exc)\n            return f\"default {exc.status}\" if isinstance(exc, HTTPError) else \"500\"\n\nnames = {c.__name__: c for c in (HTTPError, FastError, ShopError, NoBook, KeyError, Exception)}\napp = App()\nfor key in input().split():\n    @app.exception_handler(int(key) if key.isdigit() else names[key])\n    def handle(exc, key=key):\n        return f\"handler {key}\"\n\nfor _ in range(int(input())):\n    name, *args = input().split()\n    def endpoint():\n        raise names[name](*map(int, args))\n    print(app.call(endpoint))",
    "method": "Обработчики лежат в одном словаре, где ключ — код или сам класс. Атрибут __mro__ перечисляет класс и его предков от ближнего к дальнему, поэтому первый найденный и есть самый точный. Попробуйте зарегистрировать только FastError и бросить HTTPError: сработает ответ по умолчанию — та самая ловушка с двумя HTTPException.",
    "tests": [
     {
      "input": "404 HTTPError ShopError\n4\nFastError 404\nFastError 409\nNoBook\nKeyError",
      "expected": "handler 404\nhandler HTTPError\nhandler ShopError\n500"
     },
     {
      "input": "FastError\n3\nHTTPError 404\nFastError 404\nNoBook",
      "expected": "default 404\nhandler FastError\n500"
     },
     {
      "input": "Exception 409\n4\nNoBook\nHTTPError 409\nHTTPError 405\nKeyError",
      "expected": "handler Exception\nhandler 409\nhandler Exception\nhandler Exception"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Зачем у всех ошибок API делают одинаковую форму?",
    "o": [
     "Клиент пишет один разбор на все ошибки",
     "Одинаковые ответы быстрее идут по сети",
     "Без этого не сработает проверка Pydantic",
     "Тогда не нужно указывать код ответа"
    ],
    "a": 0,
    "e": "Форма едина, а коды и тексты разные. Клиенту не приходится угадывать, где искать сообщение."
   },
   {
    "q": "Что увидит клиент, если написать return HTTPException(404, \"Нет книги\")?",
    "o": [
     "Ответ с кодом 200 и полями исключения",
     "Ответ с кодом 404 и полем detail",
     "Ответ с кодом 500 и текстом ошибки",
     "Ответ с кодом 204 без всякого тела"
    ],
    "a": 0,
    "e": "Возвращённый объект FastAPI считает обычными данными. Чтобы получить 404, нужен raise."
   },
   {
    "q": "Почему функция списания товара не должна бросать HTTPException?",
    "o": [
     "Потому что HTTPException работает медленно",
     "Потому что в ней нельзя указать текст",
     "Потому что FastAPI её не перехватит там",
     "Потому что её вызывают и вне веб-запроса"
    ],
    "a": 3,
    "e": "Ночному скрипту или команде терминала коды HTTP ни к чему. Перевод в HTTP делает обработчик исключений."
   },
   {
    "q": "Обработчик зарегистрирован для fastapi.HTTPException. Какая ошибка пройдёт мимо него?",
    "o": [
     "Ошибка 404, брошенная в вашем обработчике",
     "Ошибка 403, брошенная внутри зависимости",
     "Ошибка 404 для адреса, которого нет совсем",
     "Ошибка 409 с заголовком и словарём detail"
    ],
    "a": 2,
    "e": "Её бросает Starlette своим классом-родителем. Поэтому обработчик регистрируют для класса из Starlette."
   },
   {
    "q": "Что означает loc со значением [\"body\", \"items\", 2, \"price\"]?",
    "o": [
     "Поле price у второго элемента списка items",
     "Поле price у третьего элемента списка items",
     "В поле items не хватает двух полей price",
     "Поле price должно содержать не меньше двух"
    ],
    "a": 1,
    "e": "Число — индекс, а счёт идёт с нуля. Первый элемент loc говорит, что ошибка в теле запроса."
   },
   {
    "q": "Почему нельзя просто вернуть exc.errors() из обработчика ошибки 422?",
    "o": [
     "Там бывают пароли и несериализуемые объекты",
     "Этот метод есть только в режиме отладки",
     "Он возвращает текст на русском языке",
     "Он содержит лишь первую найденную ошибку"
    ],
    "a": 0,
    "e": "В input лежит присланное значение, а в ctx — объект исключения вашего валидатора: json.dumps на нём падает."
   },
   {
    "q": "Чем в Problem Details отличаются title и detail?",
    "o": [
     "title называет вид ошибки, detail — этот случай",
     "title — для программы, detail — для журнала",
     "title нужен всегда, detail запрещён стандартом",
     "title пишут по-английски, detail — по-русски"
    ],
    "a": 0,
    "e": "Название одинаково у всех ошибок одного type, а пояснение меняется от запроса к запросу."
   },
   {
    "q": "Что должен увидеть клиент при неожиданной ошибке сервера?",
    "o": [
     "Код 500 и номер, по которому найдут запись",
     "Текст исключения и имя файла с ошибкой",
     "Полную трассировку, чтобы помочь с поиском",
     "Код 200 и просьбу зайти немного позже"
    ],
    "a": 0,
    "e": "Подробности выдают устройство системы. Они остаются в журнале, а номер связывает жалобу с записью."
   },
   {
    "q": "Зачем в декораторе пути указывать responses={409: ...}?",
    "o": [
     "Чтобы FastAPI сам ловил исключения",
     "Чтобы разрешить серверу отвечать 409",
     "Чтобы превратить ошибку 409 в успех",
     "Чтобы ошибка появилась в документации"
    ],
    "a": 3,
    "e": "Параметр описывает ответ в схеме OpenAPI и не меняет поведение: бросать исключение всё равно нужно самим."
   },
   {
    "q": "Зачем TestClient создают с raise_server_exceptions=False?",
    "o": [
     "Чтобы увидеть ответ 500 глазами клиента",
     "Чтобы отключить проверку входных данных",
     "Чтобы тест не замечал ответы с кодом 404",
     "Чтобы обработчики исключений не работали"
    ],
    "a": 0,
    "e": "По умолчанию неожиданное исключение роняет тест. С этой настройкой приходит обычный ответ, и его можно проверить."
   }
  ]
 }
]);
