addLessons("flask", [
 {
  "id": "fl-1-1",
  "body": "## Что такое Flask\n**Flask** — библиотека для создания сайтов и API на Python. Вы пишете обычные функции, а Flask вызывает их, когда приходит запрос из браузера, и превращает результат в ответ HTTP.\n\nВ курсе о сетях и Web вы писали сервер на сокетах: сами разбирали строку запроса, искали маршрут, собирали заголовки. Flask делает всё это за вас. Вам остаётся самое интересное — логика сайта.\n\nFlask называют **микрофреймворком**. «Микро» не значит «для маленьких сайтов»: ядро содержит только необходимое — маршруты, запрос, ответ, шаблоны. Базу данных, вход пользователей и проверку форм добавляют отдельными расширениями по мере надобности. Django, наоборот, сразу приносит всё в одной коробке.\n\nВместе с Flask устанавливаются несколько библиотек. Их имена встретятся в сообщениях об ошибках, поэтому познакомимся:\n- **Werkzeug** — разбор запросов и ответов, маршруты, сервер для разработки;\n- **Jinja2** — шаблоны HTML;\n- **Click** — команда `flask` в терминале;\n- **ItsDangerous** — подписи для защиты данных;\n- **MarkupSafe** — безопасная вставка текста в HTML;\n- **Blinker** — сигналы, то есть оповещения о событиях внутри приложения.\n\n## Виртуальное окружение\nРазным проектам нужны разные версии библиотек. **Виртуальное окружение** — это отдельная папка со своим Python и своими пакетами. То, что установлено в одном проекте, не мешает другому.\n\nСоздаём папку проекта и окружение в ней:\n```bash\nmkdir mysite\ncd mysite\npython3 -m venv .venv\n```\nЗдесь `-m venv` запускает стандартный модуль `venv`, а `.venv` — имя папки. Имя может быть любым, но это общепринятое: его понимают редакторы кода.\n\nОкружение нужно **активировать** в каждом новом терминале:\n```bash\nsource .venv/bin/activate          # Linux и macOS\n.venv\\Scripts\\activate             # Windows\n```\nПосле этого в начале строки терминала появится `(.venv)`. Теперь команды `python` и `pip` относятся к этому проекту. Выйти из окружения — команда `deactivate`.\n\n> Папку .venv не кладут в Git: добавьте её в .gitignore. Любой коллега создаст своё окружение сам.\n\n## Установка Flask\nОкружение активировано — ставим библиотеку и проверяем версию:\n```bash\npip install flask\nflask --version\n```\nОтвет будет примерно такой:\n```text\nPython 3.12.3\nFlask 3.1.3\nWerkzeug 3.1.9\n```\nЧтобы другой человек или сервер получили те же версии, список записывают в файл `requirements.txt`, а потом ставят по нему:\n```bash\npip freeze > requirements.txt\npip install -r requirements.txt\n```\nТипичная ошибка — установить Flask без активации окружения, а запускать внутри него. Тогда Python сообщит `ModuleNotFoundError: No module named 'flask'`. Лечится просто: активируйте окружение и повторите установку.\n\n## Первое приложение\nСоздайте файл `app.py`:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/\")\ndef index():\n    return \"Привет, Flask!\"\n\n@app.route(\"/about\")\ndef about():\n    return \"<h1>О сайте</h1>\"\n```\nРазберём каждую часть:\n- `Flask` — класс приложения. Объект `app` хранит все маршруты и настройки;\n- `__name__` — имя текущего модуля. По нему Flask находит папку проекта, а в ней шаблоны и картинки;\n- `@app.route(\"/\")` — декоратор. Он записывает: «когда просят адрес `/`, вызови эту функцию». Саму функцию он не меняет;\n- `index` — **функция представления** (view). Строка, которую она вернула, становится телом ответа. По умолчанию Flask считает её HTML.\n\nОбратите внимание: функции мы нигде не вызываем. Их вызывает Flask, когда приходит запрос.\n\n### Запуск\n```bash\nflask run\n```\nКоманда сама находит файл `wsgi.py` или `app.py` в текущей папке, а в нём — объект с именем `app` или `application`. В терминале появится адрес:\n```text\n * Running on http://127.0.0.1:5000\nPress CTRL+C to quit\n```\nОткройте его в браузере. Остановить сервер можно клавишами Ctrl+C.\n\nЕсли файл называется иначе, например `shop.py`, его указывают явно. Опция `--app` пишется **до** слова `run`, потому что относится к самой команде `flask`:\n```bash\nflask --app shop run\nflask --app shop run --port 8000\n```\nВторая команда меняет порт. Это пригодится, если порт 5000 занят: на macOS его нередко держит системная служба AirPlay.\n\n### Проверка без браузера\nУ приложения есть **тестовый клиент**. Он отправляет запрос прямо в `app`, без сервера и сети. В этом курсе мы будем показывать с его помощью, что получилось:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/\")\ndef index():\n    return \"Привет, Flask!\"\n\nclient = app.test_client()\nresponse = client.get(\"/\")\nprint(response.status)         # 200 OK\nprint(response.content_type)   # text/html; charset=utf-8\nprint(response.text)           # Привет, Flask!\n\nprint(client.get(\"/nope\").status)   # 404 NOT FOUND\n```\nПро `404` мы ничего не писали: если подходящего маршрута нет, Flask отвечает так сам.\n\n## Режим отладки\nВо время разработки сервер запускают с опцией `--debug`:\n```bash\nflask run --debug\n```\nОна включает две вещи:\n- **автоперезагрузку**: сохранили файл — сервер перезапустился, и новый код уже работает. Без неё сервер продолжает выполнять старый код, и новички долго ищут, почему ничего не меняется;\n- **отладчик**: если в коде случилась ошибка, браузер покажет страницу с полным ходом вызовов, а не сухое «Internal Server Error».\n\nБез отладки посетитель видит только код `500`, а подробности попадают в журнал сервера:\n```python\nimport logging\nfrom flask import Flask\n\nlogging.disable(logging.CRITICAL)   # не печатать журнал в этом примере\napp = Flask(__name__)\n\n@app.route(\"/boom\")\ndef boom():\n    return str(1 / 0)\n\nresponse = app.test_client().get(\"/boom\")\nprint(response.status)                            # 500 INTERNAL SERVER ERROR\nprint(\"ZeroDivisionError\" in response.text)       # False\n```\nЭто правильно: текст ошибки может содержать пути, запросы к базе и пароли.\n\n> Никогда не включайте --debug на настоящем сайте. На странице отладчика можно выполнять любой код Python на вашем сервере.\n\nОтладчик защищён кодом PIN, который печатается в терминале, но полагаться на него нельзя. Это помощь для разработки, а не защита.\n\n### Запуск через app.run\nВ старых статьях встречается другой способ:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/\")\ndef index():\n    return \"Привет!\"\n\nif __name__ == \"__main__\":\n    app.run(debug=True)\n```\nТакой файл запускают командой `python app.py`. Способ рабочий, но команда `flask run` удобнее: настройки запуска не попадают в код. Условие `if __name__ == \"__main__\"` здесь обязательно. Без него сервер стартует и тогда, когда файл просто импортируют, например в тестах.\n\nСервер, который запускает `flask run`, предназначен только для разработки: об этом он сам предупреждает при старте. Для настоящего сайта берут Gunicorn или похожую программу, это тема последних уроков курса.\n\n## Структура проекта\nМаленькому проекту хватает такой структуры:\n```text\nmysite/\n  .venv/              окружение, не кладём в Git\n  app.py              приложение и маршруты\n  templates/          шаблоны HTML\n    index.html\n  static/             стили, картинки, скрипты\n    style.css\n  requirements.txt    список библиотек\n  .gitignore\n```\nИмена `templates` и `static` не случайны: именно там Flask ищет шаблоны и файлы. Напишете `template` без «s» — получите ошибку `TemplateNotFound`.\n\nЕщё одна ловушка — назвать свой файл `flask.py`. Тогда строка `from flask import Flask` найдёт ваш файл вместо библиотеки и упадёт с ошибкой импорта.\n\nКогда `app.py` разрастётся, код делят на модули. Этому посвящён отдельный урок о Blueprints.\n\n## Как Flask обрабатывает запрос\nСервер и приложение написаны разными людьми, поэтому им нужен общий договор. В Python он называется **WSGI** (читается «виски»). Договор простой: приложение — это то, что можно вызвать с двумя аргументами:\n- `environ` — словарь с данными запроса: метод, путь, заголовки;\n- `start_response` — функция, которой приложение передаёт строку состояния и заголовки ответа.\n\nВозвращает приложение тело ответа — последовательность кусков байтов. Вот программа, которая подчиняется этому договору без всякого Flask:\n```python\ndef simple_app(environ, start_response):\n    text = \"Вы открыли \" + environ[\"PATH_INFO\"]\n    start_response(\"200 OK\", [(\"Content-Type\", \"text/plain; charset=utf-8\")])\n    return [text.encode(\"utf-8\")]\n\ndef show_start(status, headers):\n    print(status, headers)\n\nbody = simple_app({\"REQUEST_METHOD\": \"GET\", \"PATH_INFO\": \"/cats\"}, show_start)\nprint(b\"\".join(body).decode(\"utf-8\"))\n# 200 OK [('Content-Type', 'text/plain; charset=utf-8')]\n# Вы открыли /cats\n```\nОбъект `app` во Flask — точно такое же вызываемое приложение. Вызовем его вручную, как это делает сервер. Функция `create_environ` из Werkzeug собирает полный словарь запроса:\n```python\nfrom flask import Flask\nfrom werkzeug.test import create_environ\n\napp = Flask(__name__)\n\n@app.route(\"/\")\ndef index():\n    return \"Hello\"\n\ndef show_start(status, headers, exc_info=None):\n    print(status)\n    print(headers)\n\nenviron = create_environ(\"/\")\nprint(environ[\"REQUEST_METHOD\"], environ[\"PATH_INFO\"])\nbody = app(environ, show_start)\nprint(b\"\".join(body))\n# GET /\n# 200 OK\n# [('Content-Type', 'text/html; charset=utf-8'), ('Content-Length', '5')]\n# b'Hello'\n```\nТеперь весь путь запроса понятен:\n- сервер принимает соединение, разбирает HTTP и вызывает `app(environ, start_response)`;\n- Flask создаёт из `environ` удобный объект запроса;\n- карта маршрутов находит функцию по пути и методу. Не нашла путь — ответ `404`;\n- Flask вызывает вашу функцию;\n- результат превращается в объект ответа: строка становится телом, добавляются код `200` и заголовки;\n- если функция упала с ошибкой, посетитель получает `500`;\n- сервер отправляет ответ в сеть.\n\nФункция представления обязана что-то вернуть. Забыли `return` — функция вернёт `None`, и Flask ответит `500`, а в журнале будет `TypeError` с пояснением «The function either returned None or ended without a return statement».\n\n## Типичные ошибки\n- Запуск из другой папки: `Error: Could not locate a Flask application`. Перейдите в папку с `app.py` или укажите `--app`.\n- `print` вместо `return`. Текст появится в терминале, а браузер получит ошибку.\n- Две функции с одинаковым именем под разными маршрутами. Flask остановится с `AssertionError`: имя функции должно быть уникальным.\n- Скобки потерялись: `@app.route` без `(\"/\")`. Декоратор маршрута всегда вызывают с адресом.\n\n## Итоги\n- Flask превращает запрос HTTP в вызов вашей функции, а её результат — в ответ.\n- Каждому проекту — своё виртуальное окружение и `requirements.txt`.\n- Минимум: `app = Flask(__name__)`, декоратор `@app.route` и функция с `return`.\n- `flask run --debug` — для разработки, на настоящем сайте режим отладки выключен.\n- Шаблоны лежат в `templates`, файлы — в `static`.\n- Сервер и приложение общаются по договору WSGI: `app(environ, start_response)`.",
  "tasks": [
   {
    "q": "Подготовьте проект в терминале Linux. Папка проекта уже открыта. Создайте виртуальное окружение, активируйте его и установите Flask.\n\nЧто нужно написать:\nТри команды, каждая с новой строки:\n1) создать виртуальное окружение в папке .venv стандартным модулем venv;\n2) активировать его;\n3) установить flask через pip.",
    "lang": "bash",
    "starter": "# три команды",
    "solution": "python3 -m venv .venv\nsource .venv/bin/activate\npip install flask",
    "method": "Порядок важен: сначала окружение создают, затем активируют, и только потом ставят библиотеки. Если поставить flask до активации, он попадёт в системный Python, а внутри окружения его не будет. Слово source можно заменить точкой — это та же команда.",
    "tests": [
     {
      "check": "cmds.some(c => /^python(3(\\.\\d+)?)?$/.test(c.name) && c.pos[0] === \"-m\" && c.pos[1] === \"venv\" && /^(\\.\\/)?\\.venv\\/?$/.test(c.pos[c.pos.length - 1]))",
      "label": "Окружение создано в папке .venv модулем venv"
     },
     {
      "check": "cmds.some(c => /^(source|\\.)$/.test(c.name) && /^(\\.\\/)?\\.venv\\/bin\\/activate$/.test(c.pos[0] || \"\"))",
      "label": "Окружение активировано командой для Linux"
     },
     {
      "check": "order(cmds.findIndex(c => c.pos.includes(\"venv\")), cmds.findIndex(c => /^(source|\\.)$/.test(c.name)), cmds.findIndex(c => /(^| )install( | .* )flask([=~<>]=?[\\d.]+)?( |$)/i.test(c.text) && /^(pip3?|python3?|python3\\.\\d+)$/.test(c.name) && /(^| )pip3? install /.test(c.text)))",
      "label": "Flask установлен после создания и активации"
     }
    ]
   },
   {
    "q": "Напишите самое маленькое приложение Flask. На главной странице должен быть текст Привет, мир!\n\nЧто нужно написать:\nКод файла app.py: импорт класса Flask, объект app, функция index для адреса «/», которая возвращает строку Привет, мир!\nЗапускать сервер в коде не нужно.",
    "lang": "text",
    "starter": "# app.py",
    "solution": "from flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/\")\ndef index():\n    return \"Привет, мир!\"",
    "method": "Это каркас любого приложения Flask: импорт, объект app, маршрут и функция. Функция возвращает строку, а не печатает её: print написал бы текст в терминал сервера, и браузер получил бы ошибку.",
    "tests": [
     {
      "check": "has(/^from flask import .*\\bFlask\\b/m) && has(/^app\\s*=\\s*Flask\\(\\s*__name__\\s*\\)/m)",
      "label": "Импортирован Flask и создан объект app"
     },
     {
      "check": "has(/^@app\\.(route|get)\\(\\s*([\"'])\\/\\2[^\\n]*\\)\\s*\\n\\s*def index\\(\\s*\\)[^\\n]*:/m)",
      "label": "Адрес «/» связан с функцией index"
     },
     {
      "check": "has(/def index\\(\\s*\\)[^\\n]*:[\\s\\S]*\\breturn\\s+f?([\"'])(<(\\w+)>)?Привет, мир!(<\\/\\w+>)?\\1/) && !has(/\\bprint\\s*\\(/)",
      "label": "Функция возвращает строку Привет, мир!"
     }
    ]
   },
   {
    "q": "Приложение лежит в файле shop.py. Запустите сервер для разработки так, чтобы он перезагружался при изменении кода и работал на порту 8000.\n\nЧто нужно написать:\nОдну команду flask с указанием приложения shop, режимом отладки и портом 8000.",
    "lang": "bash",
    "starter": "flask run",
    "solution": "flask --app shop run --debug --port 8000",
    "method": "Опция --app относится ко всей программе flask, поэтому стоит до слова run. Порт относится к запуску сервера и стоит после run. Опцию --debug команда flask понимает в обоих местах. Автоперезагрузка — часть режима отладки, отдельно её включать не нужно.",
    "tests": [
     {
      "check": "has(/(^|\\s|\\/)flask\\s+(--debug\\s+)?(--app|-A)[=\\s]\\s*[\"']?shop(\\.py)?(:app)?[\"']?\\s+(--debug\\s+)?run\\b/m) || has(/FLASK_APP=[\"']?shop(\\.py)?[\"']?\\s*(\\n|&&|;)?[\\s\\S]*flask\\s+(--debug\\s+)?run\\b/)",
      "label": "Указано приложение shop до слова run"
     },
     {
      "check": "has(/\\bflask\\b.*\\s--debug(\\s|$)/m)",
      "label": "Включён режим отладки"
     },
     {
      "check": "has(/\\brun\\b.*\\s(--port|-p)[=\\s]\\s*8000(\\s|$)/m)",
      "label": "Порт 8000 указан после run"
     }
    ]
   },
   {
    "q": "Команда flask run ищет приложение сама: сначала смотрит, есть ли в папке файл wsgi.py, затем app.py. Напишите программу, которая делает такой же выбор.\n\nВходные данные:\nОдна строка — имена файлов в папке через пробел (от 1 до 50 имён, без пробелов внутри).\n\nВыходные данные:\nОдна строка. Если есть wsgi.py — слово wsgi, иначе если есть app.py — слово app. Если нет ни одного — строка «Приложение не найдено».",
    "lang": "python",
    "starter": "",
    "solution": "files = input().split()\nfor name in (\"wsgi.py\", \"app.py\"):\n    if name in files:\n        print(name.removesuffix(\".py\"))\n        break\nelse:\n    print(\"Приложение не найдено\")",
    "method": "Кандидатов перебираем в порядке важности и останавливаемся на первом найденном. Ветка else у цикла срабатывает, только если break не случился. Сравниваем имя целиком: файл myapp.py не подходит, хотя и заканчивается на app.py.",
    "tests": [
     {
      "input": "README.md app.py static templates",
      "expected": "app"
     },
     {
      "input": "app.py wsgi.py requirements.txt",
      "expected": "wsgi"
     },
     {
      "input": "myapp.py main.py",
      "expected": "Приложение не найдено"
     }
    ]
   },
   {
    "q": "Flask хранит маршруты в карте: адрес — функция. Напишите свою маленькую карту маршрутов с декоратором route и проверьте её на запросах.\n\nВ приложении три страницы: «/» возвращает Главная, «/about» возвращает О нас, «/contacts» возвращает Контакты.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк, в каждой адрес страницы.\n\nВыходные данные:\nn строк. Для известного адреса — «200» и текст страницы через пробел. Для неизвестного — «404 Not Found».",
    "lang": "python",
    "starter": "routes = {}\n\ndef route(path):\n    def register(func):\n        # запомните функцию в словаре routes\n        return func\n    return register\n\n@route(\"/\")\ndef index():\n    return \"Главная\"",
    "solution": "routes = {}\n\ndef route(path):\n    def register(func):\n        routes[path] = func\n        return func\n    return register\n\n@route(\"/\")\ndef index():\n    return \"Главная\"\n\n@route(\"/about\")\ndef about():\n    return \"О нас\"\n\n@route(\"/contacts\")\ndef contacts():\n    return \"Контакты\"\n\nfor _ in range(int(input())):\n    path = input()\n    if path in routes:\n        print(200, routes[path]())\n    else:\n        print(\"404 Not Found\")",
    "method": "Декоратор с аргументом — это функция, которая возвращает декоратор. Внутри он только записывает функцию в словарь и отдаёт её обратно без изменений. Так же работает app.route: код страницы выполняется не при запуске программы, а когда приходит запрос.",
    "tests": [
     {
      "input": "3\n/\n/about\n/blog",
      "expected": "200 Главная\n200 О нас\n404 Not Found"
     },
     {
      "input": "1\n/contacts",
      "expected": "200 Контакты"
     },
     {
      "input": "2\n/About\n/about/",
      "expected": "404 Not Found\n404 Not Found"
     }
    ]
   },
   {
    "q": "Перед отправкой проекта в Git нужно отобрать файлы. В репозиторий не кладут папку окружения .venv, служебные папки __pycache__ и файл с секретами .env.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 200). Далее n строк — пути к файлам, части пути разделены знаком «/».\n\nВыходные данные:\nПути, которые можно отправить в Git, по одному в строке, в том же порядке. Путь исключается, если хотя бы одна его часть точно равна .venv, __pycache__ или .env. Если не осталось ни одного пути, выведите слово «Пусто».",
    "lang": "python",
    "starter": "",
    "solution": "SKIP = {\".venv\", \"__pycache__\", \".env\"}\npaths = [input() for _ in range(int(input()))]\ngood = [p for p in paths if not SKIP & set(p.split(\"/\"))]\nprint(\"\\n\".join(good) or \"Пусто\")",
    "method": "Путь делим на части и смотрим, пересекается ли он со множеством запрещённых имён. Проверять вхождение подстроки нельзя: файл .env.example безвреден, его как раз кладут в Git как образец, а подстрока .env в нём есть.",
    "tests": [
     {
      "input": "5\napp.py\n.venv/bin/activate\ntemplates/index.html\n__pycache__/app.cpython-312.pyc\n.env",
      "expected": "app.py\ntemplates/index.html"
     },
     {
      "input": "3\n.env.example\nblog/__pycache__/views.pyc\nstatic/css/style.css",
      "expected": ".env.example\nstatic/css/style.css"
     },
     {
      "input": "2\n.env\n.venv/pyvenv.cfg",
      "expected": "Пусто"
     }
    ]
   },
   {
    "q": "Проверьте настройки запуска сайта. Режим отладки опасен, если сервер доступен другим людям: посетитель может выполнить на нём свой код.\n\nВходные данные:\nОдна строка: три слова через пробел — адрес (host), порт (целое число) и режим отладки (on или off).\n\nВыходные данные:\nОдна строка:\n«Опасно» — отладка включена, а адрес не 127.0.0.1 и не localhost;\n«Ошибка порта» — порт не входит в диапазон от 1 до 65535. Эту проверку делайте первой;\n«Хорошо» — во всех остальных случаях.",
    "lang": "python",
    "starter": "",
    "solution": "host, port, debug = input().split()\nif not 1 <= int(port) <= 65535:\n    print(\"Ошибка порта\")\nelif debug == \"on\" and host not in (\"127.0.0.1\", \"localhost\"):\n    print(\"Опасно\")\nelse:\n    print(\"Хорошо\")",
    "method": "Адреса 127.0.0.1 и localhost доступны только с этого же компьютера, там отладка уместна. Адрес 0.0.0.0 означает «принимать запросы отовсюду», и вместе с отладкой он открывает сервер посторонним. Порядок условий задан в задаче: сначала порт.",
    "tests": [
     {
      "input": "127.0.0.1 5000 on",
      "expected": "Хорошо"
     },
     {
      "input": "0.0.0.0 8000 on",
      "expected": "Опасно"
     },
     {
      "input": "0.0.0.0 70000 on",
      "expected": "Ошибка порта"
     }
    ]
   },
   {
    "q": "Напишите приложение WSGI без Flask — функцию application(environ, start_response) — и вызовите её так, как это делает сервер.\n\nПриложение отвечает на «/» кодом 200 OK и текстом Home, на «/ping» — кодом 200 OK и текстом pong, на остальные пути — кодом 404 Not Found и текстом No page. У каждого ответа один заголовок Content-Length с длиной тела в байтах.\n\nВходные данные:\nОдна строка — путь запроса.\n\nВыходные данные:\nТри строки: код с пояснением, заголовок в виде «Content-Length: число», тело ответа.",
    "lang": "python",
    "starter": "def application(environ, start_response):\n    # выберите ответ по environ[\"PATH_INFO\"]\n    start_response(\"200 OK\", [])\n    return [b\"\"]\n\ndef start_response(status, headers):\n    print(status)\n    for name, value in headers:\n        print(f\"{name}: {value}\")",
    "solution": "PAGES = {\"/\": \"Home\", \"/ping\": \"pong\"}\n\ndef application(environ, start_response):\n    path = environ[\"PATH_INFO\"]\n    status = \"200 OK\" if path in PAGES else \"404 Not Found\"\n    body = PAGES.get(path, \"No page\").encode(\"utf-8\")\n    start_response(status, [(\"Content-Length\", str(len(body)))])\n    return [body]\n\ndef start_response(status, headers):\n    print(status)\n    for name, value in headers:\n        print(f\"{name}: {value}\")\n\nbody = application({\"REQUEST_METHOD\": \"GET\", \"PATH_INFO\": input()}, start_response)\nprint(b\"\".join(body).decode(\"utf-8\"))",
    "method": "Здесь видны обе стороны договора WSGI. Сервер передаёт словарь и функцию, приложение вызывает start_response и возвращает куски байтов. Значения заголовков — всегда строки, поэтому длину оборачиваем в str. Длину считаем у байтов, а не у текста.",
    "tests": [
     {
      "input": "/",
      "expected": "200 OK\nContent-Length: 4\nHome"
     },
     {
      "input": "/ping",
      "expected": "200 OK\nContent-Length: 4\npong"
     },
     {
      "input": "/admin",
      "expected": "404 Not Found\nContent-Length: 7\nNo page"
     }
    ]
   },
   {
    "q": "Сервер разработки пишет в терминал журнал запросов. Посчитайте, сколько было ответов каждого вида.\n\nСтрока журнала выглядит так:\n127.0.0.1 - - [01/Jan/2027 10:15:00] \"GET /about HTTP/1.1\" 200 -\nКод ответа — предпоследнее слово строки.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 1000). Далее n строк журнала. Среди них бывают служебные строки, которые начинаются с « * » (пробел, звёздочка, пробел), их надо пропустить.\n\nВыходные данные:\nСтроки вида «код: количество» по возрастанию кода. В последней строке — «Ошибки сервера: » и число ответов с кодом 500 и больше.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\ncodes = Counter()\nfor _ in range(int(input())):\n    line = input()\n    if not line.startswith(\" * \"):\n        codes[int(line.split()[-2])] += 1\nfor code in sorted(codes):\n    print(f\"{code}: {codes[code]}\")\nprint(\"Ошибки сервера:\", sum(n for code, n in codes.items() if code >= 500))",
    "method": "Служебные строки отбрасываем по началу, у остальных берём предпоследнее слово. Counter считает коды. Строки журнала полезно уметь читать: код 500 говорит об ошибке в вашем коде, а 404 — об адресе, для которого нет маршрута.",
    "tests": [
     {
      "input": "4\n * Running on http://127.0.0.1:5000\n127.0.0.1 - - [01/Jan/2027 10:15:00] \"GET / HTTP/1.1\" 200 -\n127.0.0.1 - - [01/Jan/2027 10:15:01] \"GET /favicon.ico HTTP/1.1\" 404 -\n127.0.0.1 - - [01/Jan/2027 10:15:05] \"GET / HTTP/1.1\" 200 -",
      "expected": "200: 2\n404: 1\nОшибки сервера: 0"
     },
     {
      "input": "3\n127.0.0.1 - - [01/Jan/2027 11:00:00] \"GET /boom HTTP/1.1\" 500 -\n * Restarting with stat\n127.0.0.1 - - [01/Jan/2027 11:00:09] \"GET /boom HTTP/1.1\" 500 -",
      "expected": "500: 2\nОшибки сервера: 2"
     },
     {
      "input": "1\n127.0.0.1 - - [01/Jan/2027 12:00:00] \"POST /login HTTP/1.1\" 302 -",
      "expected": "302: 1\nОшибки сервера: 0"
     }
    ]
   },
   {
    "q": "Напишите класс MiniFlask — маленькую модель Flask. Метод route(path) — декоратор, который запоминает функцию. Метод handle(path) возвращает строку ответа.\n\nЗарегистрируйте четыре страницы: «/» возвращает строку Главная; «/boom» делит 1 на 0; «/empty» ничего не возвращает (забыли return); «/time» возвращает строку 12:00.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк — адреса запросов.\n\nВыходные данные:\nn строк. Успех — «200 текст». Нет маршрута — «404 Not Found». Функция упала с любой ошибкой или вернула не строку — «500 Internal Server Error».",
    "lang": "python",
    "starter": "class MiniFlask:\n    def __init__(self):\n        self.view_functions = {}\n\n    def route(self, path):\n        ...\n\n    def handle(self, path):\n        ...\n\napp = MiniFlask()",
    "solution": "class MiniFlask:\n    def __init__(self):\n        self.view_functions = {}\n\n    def route(self, path):\n        def register(func):\n            self.view_functions[path] = func\n            return func\n        return register\n\n    def handle(self, path):\n        func = self.view_functions.get(path)\n        if func is None:\n            return \"404 Not Found\"\n        try:\n            result = func()\n        except Exception:\n            return \"500 Internal Server Error\"\n        if not isinstance(result, str):\n            return \"500 Internal Server Error\"\n        return f\"200 {result}\"\n\napp = MiniFlask()\n\n@app.route(\"/\")\ndef index():\n    return \"Главная\"\n\n@app.route(\"/boom\")\ndef boom():\n    return str(1 / 0)\n\n@app.route(\"/empty\")\ndef empty():\n    pass\n\n@app.route(\"/time\")\ndef show_time():\n    return \"12:00\"\n\nfor _ in range(int(input())):\n    print(app.handle(input()))",
    "method": "Ошибка в одной странице не должна ронять весь сайт, поэтому вызов функции стоит внутри try. Посетителю сообщаем только код 500: подробности ошибки настоящий Flask пишет в журнал. Проверка результата ловит частую ошибку новичков — забытый return.",
    "tests": [
     {
      "input": "4\n/\n/boom\n/empty\n/nope",
      "expected": "200 Главная\n500 Internal Server Error\n500 Internal Server Error\n404 Not Found"
     },
     {
      "input": "1\n/time",
      "expected": "200 12:00"
     },
     {
      "input": "2\n/boom\n/",
      "expected": "500 Internal Server Error\n200 Главная"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему Flask называют микрофреймворком?",
    "o": [
     "На нём можно делать сайты не больше десяти страниц",
     "Он умещается в один файл и не требует установки",
     "В ядре только необходимое, остальное дают расширения",
     "Он обслуживает только одного посетителя за раз"
    ],
    "a": 2,
    "e": "«Микро» говорит о размере ядра: маршруты, запрос, ответ, шаблоны. Большие сайты на Flask тоже пишут."
   },
   {
    "q": "Зачем проекту виртуальное окружение?",
    "o": [
     "Чтобы его библиотеки не мешали другим проектам",
     "Чтобы Python выполнял код в несколько раз быстрее",
     "Чтобы сайт был доступен из интернета",
     "Чтобы скрыть исходный код от посетителей"
    ],
    "a": 0,
    "e": "У каждого окружения своя папка с пакетами, поэтому версии библиотек разных проектов не конфликтуют."
   },
   {
    "q": "Что делает декоратор @app.route(\"/about\")?",
    "o": [
     "Сразу вызывает функцию и сохраняет её результат",
     "Запоминает, что для /about нужно вызвать эту функцию",
     "Создаёт в папке templates файл about.html",
     "Отправляет браузеру перенаправление на /about"
    ],
    "a": 1,
    "e": "Декоратор только записывает связь «адрес — функция». Вызов произойдёт, когда придёт запрос."
   },
   {
    "q": "Зачем в Flask(__name__) передают __name__?",
    "o": [
     "Это название сайта во вкладке браузера",
     "Так задаётся имя пользователя базы данных",
     "По имени модуля Flask находит папку проекта",
     "Это пароль для входа в режим отладки"
    ],
    "a": 2,
    "e": "От положения модуля отсчитываются папки templates и static."
   },
   {
    "q": "Какая команда правильно запустит приложение из файла shop.py?",
    "o": [
     "flask run --app=shop.html",
     "flask shop run --start",
     "flask --app shop run",
     "python run flask shop"
    ],
    "a": 2,
    "e": "Опция --app относится к команде flask и пишется до слова run."
   },
   {
    "q": "Что даёт опция --debug?",
    "o": [
     "Ускорение сайта за счёт кеширования страниц",
     "Защиту сайта от подбора паролей",
     "Автоперезагрузку и подробную страницу ошибки",
     "Автоматическую проверку кода тестами"
    ],
    "a": 2,
    "e": "В режиме отладки сервер следит за файлами, а при ошибке показывает ход вызовов."
   },
   {
    "q": "Почему нельзя включать отладку на настоящем сайте?",
    "o": [
     "Отладка занимает порт, нужный браузеру",
     "Через отладчик можно выполнить код на сервере",
     "В этом режиме не работают картинки и стили",
     "Flask удаляет журнал при каждой ошибке"
    ],
    "a": 1,
    "e": "Страница отладчика содержит консоль Python. Код PIN не считается надёжной защитой."
   },
   {
    "q": "Функция представления закончилась без return. Что увидит посетитель?",
    "o": [
     "Пустую страницу с кодом 200",
     "Ответ с кодом 500",
     "Ответ с кодом 404",
     "Слово None на странице"
    ],
    "a": 1,
    "e": "Функция вернула None, из него нельзя сделать ответ. Flask поднимает TypeError, посетитель получает 500."
   },
   {
    "q": "Что такое WSGI?",
    "o": [
     "Библиотека для рисования кнопок и форм",
     "Формат файла со списком установленных пакетов",
     "Язык, на котором пишут шаблоны страниц",
     "Договор о том, как сервер вызывает приложение Python"
    ],
    "a": 3,
    "e": "По этому договору приложение вызывают как app(environ, start_response), поэтому любой сервер WSGI работает с любым таким приложением."
   },
   {
    "q": "В какой папке Flask по умолчанию ищет шаблоны HTML?",
    "o": [
     "template",
     "templates",
     "html",
     "views"
    ],
    "a": 1,
    "e": "Имя папки — templates, со «s» на конце. Для стилей и картинок предназначена папка static."
   }
  ]
 },
 {
  "id": "fl-1-2",
  "body": "## Маршруты Flask\n**Маршрут** (route) связывает адрес с функцией. Когда приходит запрос `GET /about`, Flask просматривает карту маршрутов, находит подходящий шаблон и вызывает его функцию.\n\nМаршрут сравнивается только с **путём** адреса. Домен и параметры после знака `?` в сравнении не участвуют: `/about` и `/about?lang=ru` ведут в одну функцию.\n\nОдной функции можно дать несколько адресов. Каждый декоратор добавляет ещё одну строку в карту:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/\")\n@app.route(\"/home\")\ndef index():\n    return \"Главная\"\n\nclient = app.test_client()\nprint(client.get(\"/\").text)                  # Главная\nprint(client.get(\"/home?from=mail\").text)    # Главная\nprint(client.get(\"/Home\").status_code)       # 404\n```\nПоследняя строка показывает важное правило: большие и маленькие буквы в пути — разные. Принято писать адреса маленькими буквами, а слова разделять дефисом: `/about-us`.\n\n### Какие маршруты есть\nВсе маршруты приложения печатает команда:\n```bash\nflask routes\n```\n```text\nEndpoint  Methods  Rule\n--------  -------  -----------------------\nindex     GET      /\nindex     GET      /home\nstatic    GET      /static/<path:filename>\n```\nКолонка Rule — шаблон адреса, Methods — разрешённые методы, Endpoint — **имя маршрута**. По умолчанию имя совпадает с именем функции. Маршрут `static` Flask добавил сам: он раздаёт файлы из папки `static`.\n\nЕсли страница упорно отвечает `404`, первым делом посмотрите в этот список: возможно, в шаблоне опечатка или файл с маршрутом не импортирован.\n\n## Переменные в пути\nПисать отдельную функцию для каждого товара невозможно. Меняющуюся часть адреса берут в угловые скобки, и Flask передаёт её в функцию как аргумент:\n```python\nfrom flask import Flask\nfrom markupsafe import escape\n\napp = Flask(__name__)\n\n@app.route(\"/hello/<name>\")\ndef hello(name):\n    return f\"Привет, {escape(name)}!\"\n\n@app.route(\"/<city>/weather/<day>\")\ndef weather(city, day):\n    return f\"{escape(city)}: {escape(day)}\"\n\nclient = app.test_client()\nprint(client.get(\"/hello/Вера\").text)            # Привет, Вера!\nprint(client.get(\"/omsk/weather/monday\").text)   # omsk: monday\nprint(client.get(\"/hello/\").status_code)         # 404\nprint(client.get(\"/hello/a/b\").status_code)      # 404\n```\nЗапомните:\n- имя в скобках и имя аргумента функции должны совпадать. Иначе вызов упадёт с `TypeError`, а посетитель увидит `500`;\n- обычная переменная забирает ровно одну часть пути: она не бывает пустой и не содержит `/`;\n- закодированные символы (`%D0%92`) Flask раскодирует сам.\n\n### Зачем здесь escape\nАдрес пишет посетитель, и он может вставить туда тег `<script>`. Ответ Flask считается HTML, поэтому такой текст выполнился бы в браузере. Это уязвимость XSS. Функция `escape` заменяет опасные знаки безопасными обозначениями: `<` превращается в `&lt;`. Правило простое: всё, что пришло снаружи, перед вставкой в HTML экранируют. В шаблонах Jinja2 это происходит само, о них будет отдельный урок.\n\n## Конвертеры\nПо умолчанию переменная — строка. **Конвертер** пишется перед именем через двоеточие. Он делает сразу два дела: проверяет вид значения и превращает его в нужный тип.\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/products/<int:product_id>\")\ndef product(product_id):\n    return f\"{product_id + 1} {type(product_id).__name__}\"\n\n@app.route(\"/files/<path:filename>\")\ndef file(filename):\n    return filename\n\nclient = app.test_client()\nprint(client.get(\"/products/41\").text)              # 42 int\nprint(client.get(\"/products/phone\").status_code)    # 404\nprint(client.get(\"/products/-5\").status_code)       # 404\nprint(client.get(\"/files/docs/2026/plan.txt\").text)   # docs/2026/plan.txt\n```\nЕсли значение не подошло, маршрут просто не совпал, и ответом будет `404`. Проверять число внутри функции уже не нужно.\n\nВстроенные конвертеры:\n- `string` — любой текст без `/`. Действует, если конвертер не указан. Можно ограничить длину: `<string(length=2):lang>`, `<string(minlength=3):login>`;\n- `int` — целое число без минуса. Можно задать границы: `<int(min=1, max=12):month>`;\n- `float` — число с точкой: подходит `2.5`, а `2` — нет;\n- `path` — как строка, но может содержать `/`;\n- `uuid` — идентификатор вида `123e4567-e89b-12d3-a456-426614174000`, функция получит объект `UUID`;\n- `any` — одно из перечисленных слов: `<any(news, blog):section>`.\n\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/archive/<int(min=1, max=12):month>\")\ndef archive(month):\n    return f\"Месяц {month}\"\n\n@app.route(\"/<any(news, blog):section>/last\")\ndef last(section):\n    return f\"Последнее в {section}\"\n\nclient = app.test_client()\nprint(client.get(\"/archive/12\").text)           # Месяц 12\nprint(client.get(\"/archive/13\").status_code)    # 404\nprint(client.get(\"/blog/last\").text)            # Последнее в blog\nprint(client.get(\"/shop/last\").status_code)     # 404\n```\n\n### Свой конвертер\nКогда встроенных мало, пишут класс. В `regex` указывают, как выглядит значение, метод `to_python` превращает текст в объект, а `to_url` — обратно в текст:\n```python\nfrom datetime import date\nfrom flask import Flask\nfrom werkzeug.routing import BaseConverter, ValidationError\n\nclass DateConverter(BaseConverter):\n    regex = r\"\\d{4}-\\d{2}-\\d{2}\"\n\n    def to_python(self, value):\n        try:\n            return date.fromisoformat(value)\n        except ValueError:\n            raise ValidationError()\n\n    def to_url(self, value):\n        return value.isoformat()\n\napp = Flask(__name__)\napp.url_map.converters[\"date\"] = DateConverter\n\n@app.route(\"/diary/<date:day>\")\ndef diary(day):\n    return f\"{day.day}.{day.month}.{day.year}\"\n\nclient = app.test_client()\nprint(client.get(\"/diary/2027-03-08\").text)           # 8.3.2027\nprint(client.get(\"/diary/2027-02-30\").status_code)    # 404\n```\nИсключение `ValidationError` означает «значение не подходит»: для несуществующей даты получился `404`, а не `500`. Конвертер регистрируют **до** маршрутов, которые его используют.\n\n## Как Flask выбирает маршрут\nОдному адресу могут подойти несколько шаблонов. Порядок строк в файле обычно не важен: точный текст важнее переменной, а более узкий конвертер важнее широкого.\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/users/<name>\")\ndef user(name):\n    return f\"Профиль {name}\"\n\n@app.route(\"/users/<int:user_id>\")\ndef user_by_id(user_id):\n    return f\"Номер {user_id}\"\n\n@app.route(\"/users/me\")\ndef me():\n    return \"Это вы\"\n\nclient = app.test_client()\nfor path in [\"/users/me\", \"/users/7\", \"/users/vera\"]:\n    print(path, \"->\", client.get(path).text)\n# /users/me -> Это вы\n# /users/7 -> Номер 7\n# /users/vera -> Профиль vera\n```\nОтсюда практический вывод: если имя пользователя стоит прямо в адресе, заранее запретите регистрировать имена вроде `me`, `new` и `admin`.\n\n### Косая черта в конце\nШаблоны `/about` и `/about/` ведут себя по-разному:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/projects/\")\ndef projects():\n    return \"Проекты\"\n\n@app.route(\"/about\")\ndef about():\n    return \"О нас\"\n\nclient = app.test_client()\nresponse = client.get(\"/projects\")\nprint(response.status_code, response.headers[\"Location\"])\n# 308 http://localhost/projects/\nprint(client.get(\"/about/\").status_code)    # 404\n```\nШаблон с чертой похож на папку: если черту забыли, Flask сам перенаправит на правильный адрес. Шаблон без черты похож на файл: с лишней чертой будет `404`. Выберите один стиль и держитесь его во всём проекте.\n\n## url_for\nПисать адреса в коде руками плохо: поменяли маршрут — и ссылки по всему сайту сломались. Функция `url_for` строит адрес по **имени маршрута**, то есть по имени функции:\n```python\nfrom flask import Flask, url_for\n\napp = Flask(__name__)\n\n@app.route(\"/\")\ndef index():\n    return \"Главная\"\n\n@app.route(\"/products/<int:product_id>\")\ndef product(product_id):\n    return f\"Товар {product_id}\"\n\nwith app.test_request_context():\n    print(url_for(\"index\"))                             # /\n    print(url_for(\"product\", product_id=5))             # /products/5\n    print(url_for(\"product\", product_id=5, sort=\"new\", page=2))\n    # /products/5?sort=new&page=2\n    print(url_for(\"index\", q=\"чай и кофе\"))\n    # /?q=%D1%87%D0%B0%D0%B9+%D0%B8+%D0%BA%D0%BE%D1%84%D0%B5\n    print(url_for(\"product\", product_id=5, _anchor=\"reviews\"))\n    # /products/5#reviews\n    print(url_for(\"index\", _external=True))             # http://localhost/\n```\nКак это работает:\n- аргументы, которые есть в шаблоне маршрута, встают на свои места;\n- лишние аргументы превращаются в параметры после `?`;\n- `_anchor` добавляет якорь, `_external=True` — полный адрес с доменом. Он нужен, например, для ссылок в письмах;\n- русские буквы и пробелы кодируются сами.\n\n`url_for` работает во время обработки запроса. В примере запроса нет, поэтому мы создали пробный с помощью `app.test_request_context()`. Внутри функций представления это не нужно.\n\nЕсли забыть обязательный аргумент или ошибиться в имени, будет исключение `BuildError`. Это хорошо: ошибка видна сразу, а не когда посетитель нажмёт на битую ссылку.\n\n> Запомните: в url_for пишут имя функции, а не адрес. url_for(\"product\"), а не url_for(\"/products\").\n\n### Своё имя маршрута\nИмя можно задать параметром `endpoint`: `@app.route(\"/p/<int:n>\", endpoint=\"short\")`. Тогда ссылку строят как `url_for(\"short\", n=5)`. Обычно достаточно имени функции.\n\n## Ошибка 404\nКод `404` получается двумя путями. Первый — ни один маршрут не подошёл. Второй — маршрут подошёл, но нужного товара нет. Во втором случае код возвращаете вы сами: вместе с текстом через запятую.\n\nЧтобы страница ошибки была в стиле сайта, её задают один раз декоратором `errorhandler`:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\nBOOKS = {1: \"Мастер и Маргарита\", 2: \"Мы\"}\n\n@app.route(\"/books/<int:book_id>\")\ndef book(book_id):\n    if book_id not in BOOKS:\n        return \"Такой книги нет\", 404\n    return BOOKS[book_id]\n\n@app.errorhandler(404)\ndef page_not_found(error):\n    return \"Страница не найдена. Вернитесь на главную.\", 404\n\nclient = app.test_client()\nfor path in [\"/books/2\", \"/books/99\", \"/bookz\"]:\n    response = client.get(path)\n    print(response.status_code, response.text)\n# 200 Мы\n# 404 Такой книги нет\n# 404 Страница не найдена. Вернитесь на главную.\n```\nСамая частая ошибка — забыть число `404` после запятой. Текст будет правильный, а код — `200`. Поисковик решит, что это обычная страница, и добавит её в выдачу.\n\nФункция обработчика принимает объект ошибки, даже если он не нужен. Без параметра вы получите `TypeError`.\n\n## Типичные ошибки\n- Адрес без начальной черты: `@app.route(\"about\")`. Flask остановится с ошибкой `ValueError: URL rule 'about' must start with a slash.`\n- Пробел внутри шаблона: `<int: id>`. Пишите слитно: `<int:id>`.\n- Разные имена: в шаблоне `<user_id>`, в функции `id`.\n- Две функции с одним именем, например `show`. Имена маршрутов совпали, и Flask сообщит `View function mapping is overwriting an existing endpoint function`.\n\n## Итоги\n- Маршрут сравнивается с путём, регистр букв важен, параметры после `?` не учитываются.\n- `<name>` — строка, `<int:id>` — число; не подошло — `404`.\n- Точный адрес важнее переменной, узкий конвертер важнее широкого.\n- `/page/` прощает забытую черту, `/page` лишнюю черту не прощает.\n- Ссылки стройте через `url_for` по имени функции.\n- Своя страница ошибки: `@app.errorhandler(404)` и обязательно код `404` в ответе.",
  "tasks": [
   {
    "q": "Допишите приложение Flask: нужна страница товара.\n\nЧто нужно написать:\nМаршрут /products/<номер>, где номер — целое число в переменной product_id. Функция product возвращает строку «Товар » и номер, например Товар 5.\nАдреса с текстом вместо числа должны сами давать 404, поэтому нужен конвертер.",
    "lang": "text",
    "starter": "from flask import Flask\n\napp = Flask(__name__)\n\n# ваш маршрут",
    "solution": "from flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/products/<int:product_id>\")\ndef product(product_id):\n    return f\"Товар {product_id}\"",
    "method": "Конвертер int пропускает только цифры и передаёт в функцию число. Имя переменной в шаблоне и имя аргумента совпадают — иначе вызов упадёт. Возвращать сам номер нельзя: функция представления должна вернуть строку, а не число.",
    "tests": [
     {
      "check": "has(/^@app\\.(route|get)\\(\\s*([\"'])\\/products\\/<int(\\([^)]*\\))?:product_id>\\/?\\2/m)",
      "label": "В маршруте есть конвертер int и имя product_id"
     },
     {
      "check": "has(/>\\/?[\"'][^\\n]*\\)\\s*\\n\\s*def product\\(\\s*product_id\\s*(:\\s*int\\s*)?\\)[^\\n]*:/)",
      "label": "Функция product принимает product_id"
     },
     {
      "check": "has(/return\\s+(f([\"'])Товар \\{\\s*product_id\\s*\\}\\2|([\"'])Товар \\3\\s*\\+\\s*str\\(\\s*product_id\\s*\\)|([\"'])Товар \\{\\}\\4\\.format\\(\\s*product_id\\s*\\)|([\"'])Товар %[sd]\\5\\s*%\\s*\\(?product_id,?\\)?)/)",
      "label": "Возвращается текст «Товар » с номером"
     }
    ]
   },
   {
    "q": "Постройте адрес так, как это делает url_for: замените переменные шаблона на значения.\n\nВходные данные:\nВ первой строке — шаблон маршрута, переменные записаны в угловых скобках без конвертера, например /users/<id>/posts/<post>.\nВо второй строке — целое число n (от 1 до 10). Далее n строк вида «имя=значение».\n\nВыходные данные:\nОдна строка — готовый адрес. Каждая переменная шаблона есть среди значений. Лишних значений нет.",
    "lang": "python",
    "starter": "",
    "solution": "rule = input()\nfor _ in range(int(input())):\n    name, value = input().split(\"=\", 1)\n    rule = rule.replace(f\"<{name}>\", value)\nprint(rule)",
    "method": "Ищем переменную вместе со скобками: просто replace(\"id\", ...) испортил бы адрес, в котором буквы id встречаются внутри слова. Ограничение split(\"=\", 1) оставляет знак равенства внутри значения.",
    "tests": [
     {
      "input": "/users/<id>/posts/<post>\n2\nid=7\npost=15",
      "expected": "/users/7/posts/15"
     },
     {
      "input": "/video/<id>\n1\nid=12",
      "expected": "/video/12"
     },
     {
      "input": "/<lang>/wiki/<title>\n2\ntitle=a=b\nlang=ru",
      "expected": "/ru/wiki/a=b"
     }
    ]
   },
   {
    "q": "Проверьте, подходит ли значение под конвертер Flask.\n\nПравила: string — любой непустой текст без знака «/»; int — одна или больше цифр, без минуса; float — цифры, точка, цифры, без минуса; path — любой непустой текст, который не начинается с «/».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк вида «конвертер значение», разделены одним пробелом. Цифры — только от 0 до 9, значение непустое и без пробелов.\n\nВыходные данные:\nn строк: «да», если значение подходит, иначе «404».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nPATTERNS = {\n    \"string\": r\"[^/]+\",\n    \"int\": r\"[0-9]+\",\n    \"float\": r\"[0-9]+\\.[0-9]+\",\n    \"path\": r\"[^/].*\",\n}\nfor _ in range(int(input())):\n    name, value = input().split(\" \", 1)\n    print(\"да\" if re.fullmatch(PATTERNS[name], value) else \"404\")",
    "method": "Внутри каждого конвертера Flask действительно лежит регулярное выражение. Нужен fullmatch: он требует совпадения всей строки, тогда как search нашёл бы цифры и внутри слова a1b.",
    "tests": [
     {
      "input": "4\nint 42\nint -5\nfloat 2\nfloat 2.5",
      "expected": "да\n404\n404\nда"
     },
     {
      "input": "4\nstring vera\nstring docs/a.txt\npath docs/a.txt\npath /a.txt",
      "expected": "да\n404\nда\n404"
     },
     {
      "input": "2\nint 12a\nstring 12a",
      "expected": "404\nда"
     }
    ]
   },
   {
    "q": "Напишите разбор адреса по шаблону маршрута: функция match(rule, path) возвращает словарь переменных или None.\n\nВходные данные:\nВ первой строке — шаблон. Его части разделены знаком «/», переменная выглядит как <имя> или <int:имя>.\nВо второй строке — путь запроса.\n\nВыходные данные:\nЕсли путь не подходит, выведите 404. Если подходит — по одной переменной в строке в порядке шаблона: «имя тип значение», где тип — int или str. Число выводите без ведущих нулей. Если переменных в шаблоне нет, выведите ok.\nОбычная переменная — непустая часть без «/». Переменная int — только цифры от 0 до 9.",
    "lang": "python",
    "starter": "def match(rule, path):\n    rule_parts = rule.split(\"/\")\n    path_parts = path.split(\"/\")\n    params = {}\n    # сравните части попарно\n    return params",
    "solution": "def match(rule, path):\n    rule_parts = rule.split(\"/\")\n    path_parts = path.split(\"/\")\n    if len(rule_parts) != len(path_parts):\n        return None\n    params = {}\n    for want, got in zip(rule_parts, path_parts):\n        if want.startswith(\"<\") and want.endswith(\">\"):\n            kind, _, name = want[1:-1].rpartition(\":\")\n            if kind == \"int\":\n                if not (got.isascii() and got.isdigit()):\n                    return None\n                params[name] = int(got)\n            elif got:\n                params[name] = got\n            else:\n                return None\n        elif want != got:\n            return None\n    return params\n\nparams = match(input(), input())\nif params is None:\n    print(404)\nelif not params:\n    print(\"ok\")\nelse:\n    for name, value in params.items():\n        print(name, type(value).__name__, value)",
    "method": "Сначала сравниваем число частей, потом части попарно. Метод rpartition(\":\") удобен тем, что для <name> без конвертера имя окажется в последней части, а тип будет пустым. Пустой словарь и None — разные ответы: первый значит «подошло, переменных нет», поэтому проверяем именно is None.",
    "tests": [
     {
      "input": "/users/<name>/posts/<int:post_id>\n/users/vera/posts/007",
      "expected": "name str vera\npost_id int 7"
     },
     {
      "input": "/about\n/about",
      "expected": "ok"
     },
     {
      "input": "/products/<int:id>\n/products/phone",
      "expected": "404"
     }
    ]
   },
   {
    "q": "Модель выбора маршрута. Одному адресу могут подойти несколько шаблонов, а Flask берёт самый точный.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк вида «шаблон имя», разделены пробелом. Каждый шаблон состоит из двух частей: «/раздел/вторая». Вторая часть — обычное слово, <int:x> или <x>.\nВ последней строке — путь запроса, тоже из двух частей.\n\nВыходные данные:\nИмя самого точного подходящего маршрута: точный текст важнее <int:x>, а <int:x> важнее <x>. Если ничего не подходит — 404. Двух одинаково точных подходящих маршрутов не бывает.",
    "lang": "python",
    "starter": "",
    "solution": "def score(rule, path):\n    section, last = rule.strip(\"/\").split(\"/\")\n    want_section, value = path.strip(\"/\").split(\"/\")\n    if section != want_section:\n        return None\n    if last == value:\n        return 0\n    if last == \"<int:x>\" and value.isascii() and value.isdigit():\n        return 1\n    if last == \"<x>\":\n        return 2\n    return None\n\nroutes = [input().split() for _ in range(int(input()))]\npath = input()\nfound = []\nfor rule, name in routes:\n    rank = score(rule, path)\n    if rank is not None:\n        found.append((rank, name))\nprint(min(found)[1] if found else 404)",
    "method": "Каждому совпадению даём оценку: чем меньше, тем точнее. Остаётся взять минимум. Порядок строк во входных данных не влияет на ответ, как и порядок функций в файле приложения Flask.",
    "tests": [
     {
      "input": "3\n/users/<x> profile\n/users/<int:x> by_id\n/users/me me\n/users/me",
      "expected": "me"
     },
     {
      "input": "3\n/users/<x> profile\n/users/<int:x> by_id\n/posts/<int:x> post\n/users/15",
      "expected": "by_id"
     },
     {
      "input": "1\n/posts/<int:x> post\n/posts/new",
      "expected": "404"
     }
    ]
   },
   {
    "q": "Смоделируйте поведение косой черты в конце адреса.\n\nЕсли шаблон заканчивается на «/», а в запросе черты нет — Flask отвечает 308 и перенаправляет на адрес с чертой. Если шаблон без черты, а в запросе она есть — 404.\n\nВходные данные:\nВ первой строке — шаблоны маршрутов через пробел (от 1 до 50), без переменных.\nВо второй строке — целое число n (от 1 до 50). Далее n строк — запрошенные адреса. У них могут быть параметры после знака «?».\n\nВыходные данные:\nn строк: «200» для точного совпадения, «308 адрес» для перенаправления, «404» в остальных случаях. Параметры при перенаправлении сохраняются.",
    "lang": "python",
    "starter": "",
    "solution": "rules = set(input().split())\nfor _ in range(int(input())):\n    path, mark, query = input().partition(\"?\")\n    if path in rules:\n        print(200)\n    elif path + \"/\" in rules:\n        print(308, path + \"/\" + mark + query)\n    else:\n        print(404)",
    "method": "Путь отделяем от параметров методом partition: он всегда возвращает три части, и если знака «?» нет, вторая и третья пусты. Поэтому адрес для перенаправления собирается одной формулой для обоих случаев.",
    "tests": [
     {
      "input": "/ /about /projects/\n4\n/about\n/about/\n/projects\n/projects/",
      "expected": "200\n404\n308 /projects/\n200"
     },
     {
      "input": "/news/\n1\n/news?page=2",
      "expected": "308 /news/?page=2"
     },
     {
      "input": "/ /contacts\n2\n/contacts?from=mail\n/blog",
      "expected": "200\n404"
     }
    ]
   },
   {
    "q": "Напишите упрощённый url_for: подставьте значения в шаблон, а лишние отправьте в параметры запроса.\n\nВходные данные:\nВ первой строке — шаблон с переменными вида <имя>.\nВо второй строке — целое число n (от 0 до 20). Далее n строк вида «имя=значение».\n\nВыходные данные:\nГотовый адрес. Лишние значения добавляются после «?» в порядке ввода, закодированные функцией urlencode из модуля urllib.parse. Если для переменной шаблона нет значения — строка «BuildError: » и имя первой такой переменной. Значения в пути кодировать не нужно.",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom urllib.parse import urlencode\n\nrule = input()\nvalues = dict(input().split(\"=\", 1) for _ in range(int(input())))\nnames = re.findall(r\"<(\\w+)>\", rule)\nmissing = [name for name in names if name not in values]\nif missing:\n    print(\"BuildError:\", missing[0])\nelse:\n    url = re.sub(r\"<(\\w+)>\", lambda m: values[m[1]], rule)\n    extra = {k: v for k, v in values.items() if k not in names}\n    print(url + (\"?\" + urlencode(extra) if extra else \"\"))",
    "method": "Имена переменных берём из шаблона регулярным выражением. Значения, которых в шаблоне нет, идут в параметры. Функция urlencode сама кодирует пробелы, русские буквы и знак &. Ошибка BuildError лучше неправильной ссылки: её видно сразу при разработке.",
    "tests": [
     {
      "input": "/products/<id>\n3\nid=5\nsort=new\npage=2",
      "expected": "/products/5?sort=new&page=2"
     },
     {
      "input": "/users/<name>/posts/<post>\n1\nname=vera",
      "expected": "BuildError: post"
     },
     {
      "input": "/search\n1\nq=tea & milk",
      "expected": "/search?q=tea+%26+milk"
     }
    ]
   },
   {
    "q": "В коде сайта адреса написаны руками. Замените их на url_for.\n\nЕсть такие маршруты:\n@app.route(\"/\") — функция index;\n@app.route(\"/users/<username>\") — функция profile;\n@app.route(\"/posts/<int:post_id>\") — функция post.\n\nЧто нужно написать:\nТри строки кода с присваиванием:\nhome = адрес главной страницы;\nuser = адрес профиля пользователя vera;\ncomments = адрес записи номер 7 с параметром page=2, то есть /posts/7?page=2.",
    "lang": "text",
    "starter": "home = \"/\"\nuser = \"/users/vera\"\ncomments = \"/posts/7?page=2\"",
    "solution": "home = url_for(\"index\")\nuser = url_for(\"profile\", username=\"vera\")\ncomments = url_for(\"post\", post_id=7, page=2)",
    "method": "В url_for пишут имя функции, а не путь. Аргумент username есть в шаблоне и встаёт в адрес. У маршрута post переменной page нет, поэтому она превращается в параметр после знака «?».",
    "tests": [
     {
      "check": "has(/^home\\s*=\\s*url_for\\(\\s*([\"'])index\\1\\s*,?\\s*\\)/m)",
      "label": "Главная страница строится по имени index"
     },
     {
      "check": "has(/^user\\s*=\\s*url_for\\(\\s*([\"'])profile\\1\\s*,\\s*username\\s*=\\s*([\"'])vera\\2\\s*,?\\s*\\)/m)",
      "label": "Профиль получает username"
     },
     {
      "check": "has(/^comments\\s*=\\s*url_for\\(\\s*([\"'])post\\1\\s*,\\s*(post_id\\s*=\\s*([\"']?)7\\3\\s*,\\s*page\\s*=\\s*([\"']?)2\\4|page\\s*=\\s*([\"']?)2\\5\\s*,\\s*post_id\\s*=\\s*([\"']?)7\\6)\\s*,?\\s*\\)/m)",
      "label": "Запись получает номер и страницу"
     }
    ]
   },
   {
    "q": "Добавьте сайту свою страницу ошибки 404.\n\nЧто нужно написать:\nФункцию page_not_found с декоратором обработчика ошибки 404. Она принимает один параметр с объектом ошибки и возвращает текст Страница не найдена вместе с правильным кодом ответа.\nОбъект app уже создан.",
    "lang": "text",
    "starter": "def page_not_found():\n    return \"Страница не найдена\"",
    "solution": "@app.errorhandler(404)\ndef page_not_found(error):\n    return \"Страница не найдена\", 404",
    "method": "Декоратор errorhandler связывает код с функцией. Объект ошибки передаётся всегда, поэтому параметр нужен, даже если вы им не пользуетесь. Число 404 после запятой обязательно: без него посетитель и поисковик получат код 200, будто страница есть.",
    "tests": [
     {
      "check": "has(/^@app\\.errorhandler\\(\\s*(404|(HTTPStatus\\.)?NOT_FOUND|NotFound)\\s*\\)\\s*\\n\\s*def page_not_found\\(/m)",
      "label": "Функция связана с ошибкой 404"
     },
     {
      "check": "has(/def page_not_found\\(\\s*\\w+\\s*(:\\s*\\w+\\s*)?\\)/)",
      "label": "Функция принимает объект ошибки"
     },
     {
      "check": "has(/return\\s+\\(?\\s*f?([\"'])(<(\\w+)>)?Страница не найдена[.!]?(<\\/\\w+>)?\\1\\s*,\\s*404\\s*\\)?/)",
      "label": "Вместе с текстом возвращается код 404"
     }
    ]
   },
   {
    "q": "Соберите маршрутизатор: он хранит шаблоны с методом, разбирает путь и отвечает на запросы.\n\nВходные данные:\nВ первой строке — целое число r (от 1 до 30). Далее r строк вида «МЕТОД шаблон имя». Переменные шаблона: <x> — непустая строка без «/», <int:x> — цифры.\nЗатем строка с целым числом n (от 1 до 30) и n строк вида «МЕТОД путь».\n\nВыходные данные:\nn строк. Если подошли и путь, и метод — имя маршрута и через пробел значения переменных по порядку (если они есть), значения выводите как в адресе. Если путь подошёл, но метод другой — «405» и разрешённые методы по алфавиту через запятую с пробелом. Если путь не подошёл никуда — «404». Если подошло несколько маршрутов с нужным методом, берите первый по порядку ввода.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\ndef compile_rule(rule):\n    parts = re.split(r\"(<[^>]+>)\", rule)\n    pattern = \"\"\n    for part in parts:\n        if part.startswith(\"<int:\"):\n            pattern += \"([0-9]+)\"\n        elif part.startswith(\"<\"):\n            pattern += \"([^/]+)\"\n        else:\n            pattern += re.escape(part)\n    return re.compile(pattern)\n\nroutes = []\nfor _ in range(int(input())):\n    method, rule, name = input().split()\n    routes.append((method, compile_rule(rule), name))\n\ndef handle(method, path):\n    allowed = set()\n    for route_method, pattern, name in routes:\n        m = pattern.fullmatch(path)\n        if m and route_method == method:\n            return \" \".join([name, *m.groups()])\n        if m:\n            allowed.add(route_method)\n    return \"405 \" + \", \".join(sorted(allowed)) if allowed else \"404\"\n\nfor _ in range(int(input())):\n    print(handle(*input().split()))",
    "method": "Шаблон один раз превращаем в регулярное выражение — так поступает и настоящий маршрутизатор. Функция re.split со скобками сохраняет и сами переменные, а обычный текст проходит через re.escape, чтобы точка не означала «любой символ». Методы копим по дороге: по ним отличают 405 от 404.",
    "tests": [
     {
      "input": "3\nGET /books list\nPOST /books create\nGET /books/<int:id> show\n4\nGET /books\nPOST /books\nDELETE /books\nGET /books/15",
      "expected": "list\ncreate\n405 GET, POST\nshow 15"
     },
     {
      "input": "2\nGET /u/<name>/p/<int:n> post\nGET /file.txt file\n3\nGET /u/vera/p/3\nGET /u/vera/p/x\nGET /fileXtxt",
      "expected": "post vera 3\n404\n404"
     },
     {
      "input": "2\nPUT /a/<x> put_a\nDELETE /a/<x> del_a\n2\nDELETE /a/7\nGET /a/7",
      "expected": "del_a 7\n405 DELETE, PUT"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какая часть адреса сравнивается с маршрутом?",
    "o": [
     "Весь адрес вместе с параметрами",
     "Только путь, без домена и параметров",
     "Домен и первая часть пути",
     "Только параметры после знака «?»"
    ],
    "a": 1,
    "e": "Параметры запроса функция читает отдельно, на выбор маршрута они не влияют."
   },
   {
    "q": "Маршрут \"/hello/<name>\". Какой запрос даст 404?",
    "o": [
     "/hello/vera",
     "/hello/a/b",
     "/hello/123",
     "/hello/a-b"
    ],
    "a": 1,
    "e": "Обычная переменная забирает одну часть пути и не содержит косой черты. Для нескольких частей есть конвертер path."
   },
   {
    "q": "Что получит функция для \"/posts/<int:n>\" при запросе /posts/12?",
    "o": [
     "Строку \"12\" типа str",
     "Число 12 типа int",
     "Объект запроса с полем n",
     "Список из цифр 1 и 2"
    ],
    "a": 1,
    "e": "Конвертер не только проверяет, но и превращает значение в нужный тип."
   },
   {
    "q": "Что ответит маршрут \"/posts/<int:n>\" на запрос /posts/abc?",
    "o": [
     "404: адрес не подошёл под шаблон",
     "500: функция упадёт с ошибкой типа",
     "200: функция получит строку abc",
     "200: функция получит число 0"
    ],
    "a": 0,
    "e": "Несовпадение конвертера означает, что маршрут не найден. Функция даже не вызывается."
   },
   {
    "q": "Есть маршруты /users/<name> и /users/me. Кто ответит на /users/me?",
    "o": [
     "Тот, что стоит выше в файле",
     "Тот, что стоит ниже в файле",
     "Никто, будет ошибка из-за конфликта",
     "Маршрут с точным адресом /users/me"
    ],
    "a": 3,
    "e": "Точный текст важнее переменной, порядок функций в файле здесь ни при чём."
   },
   {
    "q": "Маршрут \"/news/\". Что будет при запросе /news?",
    "o": [
     "Перенаправление на /news/",
     "Ошибка 404 без перенаправления",
     "Ошибка 500 из-за лишней черты",
     "Страница главного раздела сайта"
    ],
    "a": 0,
    "e": "Шаблон с чертой в конце прощает её отсутствие: Flask отвечает кодом 308."
   },
   {
    "q": "Что передают первым аргументом в url_for?",
    "o": [
     "Путь, например \"/products/5\"",
     "Полный адрес вместе с доменом",
     "Имя маршрута, обычно это имя функции",
     "Имя файла шаблона страницы"
    ],
    "a": 2,
    "e": "По имени Flask находит шаблон адреса и подставляет в него значения."
   },
   {
    "q": "Что вернёт url_for(\"index\", page=2), если маршрут index — \"/\"?",
    "o": [
     "/page/2",
     "/?page=2",
     "/index/2",
     "/#page=2"
    ],
    "a": 1,
    "e": "Аргументы, которых нет в шаблоне маршрута, становятся параметрами запроса."
   },
   {
    "q": "Почему ссылки строят через url_for, а не пишут руками?",
    "o": [
     "Такие ссылки открываются без интернета",
     "Иначе Flask отвечает ошибкой 405",
     "При смене маршрута ссылки останутся верными",
     "Это ускоряет поиск функции в карте маршрутов"
    ],
    "a": 2,
    "e": "Адрес хранится в одном месте — в маршруте. Ошибка в имени сразу даёт BuildError."
   },
   {
    "q": "Обработчик 404 вернул только текст, без числа. Какой код получит браузер?",
    "o": [
     "200",
     "404",
     "500",
     "302"
    ],
    "a": 0,
    "e": "По умолчанию код ответа 200. Поэтому пишут: return \"Страница не найдена\", 404."
   }
  ]
 },
 {
  "id": "fl-1-3",
  "body": "## Методы HTTP\nДо сих пор страницы только читали. Но сайт ещё принимает данные: заявки, комментарии, заказы. Для этого есть другие методы: `GET` — получить, `POST` — создать или отправить, `PUT` и `PATCH` — изменить, `DELETE` — удалить.\n\nПо умолчанию маршрут отвечает только на `GET`. Остальные методы разрешают параметром `methods`:\n```python\nfrom flask import Flask, request\n\napp = Flask(__name__)\n\n@app.route(\"/message\", methods=[\"GET\", \"POST\"])\ndef message():\n    if request.method == \"POST\":\n        return \"Сообщение принято\"\n    return \"Здесь будет форма\"\n\nclient = app.test_client()\nprint(client.get(\"/message\").text)          # Здесь будет форма\nprint(client.post(\"/message\").text)         # Сообщение принято\n\nresponse = client.delete(\"/message\")\nprint(response.status)                      # 405 METHOD NOT ALLOWED\nprint(sorted(response.headers[\"Allow\"].split(\", \")))\n# ['GET', 'HEAD', 'OPTIONS', 'POST']\n```\nАдрес есть, но метод не разрешён — Flask сам отвечает `405` и перечисляет разрешённые методы в заголовке `Allow`. Методы `HEAD` и `OPTIONS` он добавил без нашей помощи.\n\nЕсть короткие декораторы: `@app.get(\"/x\")`, `@app.post(\"/x\")`, `@app.put`, `@app.patch`, `@app.delete`. С ними удобно разнести методы по разным функциям с одним адресом:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.get(\"/notes\")\ndef list_notes():\n    return \"Список\"\n\n@app.post(\"/notes\")\ndef create_note():\n    return \"Создано\", 201\n\nclient = app.test_client()\nprint(client.get(\"/notes\").text, client.post(\"/notes\").status_code)   # Список 201\n```\n> GET не должен ничего менять. Ссылку на удаление может открыть поисковый робот или сам браузер заранее.\n\n## Объект request\nВсё, что прислал клиент, лежит в объекте `request`. Его импортируют один раз, но внутри каждого запроса он показывает данные именно этого запроса. Вне запроса обращаться к нему нельзя: будет `RuntimeError: Working outside of request context`.\n\nЧто в нём есть:\n- `request.method` — метод, `request.path` — путь, `request.url` — полный адрес;\n- `request.args` — параметры после знака `?`;\n- `request.form` — поля формы из тела запроса;\n- `request.get_json()` — тело в формате JSON;\n- `request.files` — загруженные файлы, о них речь через урок;\n- `request.headers` — заголовки, `request.cookies` — cookies;\n- `request.data` — тело запроса байтами;\n- `request.remote_addr` — адрес клиента.\n\n### Параметры запроса\n`request.args` похож на словарь строк. Берите значения методом `get`: он умеет подставить запасное значение и сменить тип.\n```python\nfrom flask import Flask, request\n\napp = Flask(__name__)\n\n@app.route(\"/search\")\ndef search():\n    q = request.args.get(\"q\", \"\")\n    page = request.args.get(\"page\", 1, type=int)\n    tags = request.args.getlist(\"tag\")\n    return f\"q={q} page={page} tags={tags}\", {\"Content-Type\": \"text/plain; charset=utf-8\"}\n\nclient = app.test_client()\nprint(client.get(\"/search?q=чай&page=3&tag=new&tag=sale\").text)\n# q=чай page=3 tags=['new', 'sale']\nprint(client.get(\"/search?page=abc\").text)\n# q= page=1 tags=[]\n```\nРазберём по частям:\n- `get(\"q\", \"\")` — если параметра нет, вернётся пустая строка;\n- `type=int` — значение превращается в число. Не получилось (`page=abc`) — подставится запасное значение, ошибки не будет;\n- `getlist` — все значения с одним именем. Обычный `get` вернул бы только первое.\n\nЗапись в квадратных скобках `request.args[\"q\"]` строже: если параметра нет, посетитель получит `400 Bad Request`. Это уместно, когда без параметра работать нельзя.\n\nПосле превращения в число проверьте границы. Запрос `?page=-5` пройдёт через `type=int`, но отрицательной страницы не бывает.\n\n### Поля формы\nОбычная форма HTML с методом `post` присылает поля в теле запроса. Они лежат в `request.form`, методы те же, что у `args`:\n```python\nfrom flask import Flask, request\nfrom markupsafe import escape\n\napp = Flask(__name__)\n\n@app.post(\"/hello\")\ndef hello():\n    name = request.form.get(\"name\", \"\").strip()\n    if not name:\n        return \"Введите имя\", 400\n    return f\"Привет, {escape(name)}!\"\n\nclient = app.test_client()\nprint(client.post(\"/hello\", data={\"name\": \" Вера \"}).text)    # Привет, Вера!\nresponse = client.post(\"/hello\", data={})\nprint(response.status_code, response.text)                    # 400 Введите имя\n```\nНе путайте: `args` — из адреса, `form` — из тела. Если `form` пуст, а данные точно отправлены, скорее всего, их прислали в другом виде, например в JSON.\n\n## Ответ\nФункция представления может вернуть разные вещи, и Flask сделает из них полноценный ответ:\n- строку — тело с типом `text/html`;\n- словарь или список — тело в формате JSON;\n- пару `тело, код`;\n- пару `тело, заголовки`, где заголовки — словарь;\n- тройку `тело, код, заголовки`;\n- готовый объект ответа.\n\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route(\"/text\")\ndef text():\n    return \"a;b\", 200, {\"Content-Type\": \"text/csv\"}\n\n@app.route(\"/data\")\ndef data():\n    return {\"id\": 1, \"ok\": True}\n\nclient = app.test_client()\nfor path in [\"/text\", \"/data\"]:\n    response = client.get(path)\n    print(response.status_code, response.content_type, response.text.strip())\n# 200 text/csv a;b\n# 200 application/json {\"id\":1,\"ok\":true}\n```\nЧисло вернуть нельзя: `return 5` закончится ошибкой `TypeError`. Превратите его в строку или положите в словарь.\n\n### make_response\nКогда ответ надо доработать — добавить заголовок, поставить cookie, — его создают явно функцией `make_response`. Она принимает то же самое, что можно вернуть из функции:\n```python\nfrom flask import Flask, make_response\n\napp = Flask(__name__)\n\n@app.route(\"/report\")\ndef report():\n    response = make_response(\"имя;сумма\", 200)\n    response.headers[\"Content-Type\"] = \"text/csv; charset=utf-8\"\n    response.headers[\"Content-Disposition\"] = \"attachment; filename=report.csv\"\n    return response\n\nresponse = app.test_client().get(\"/report\")\nprint(response.headers[\"Content-Disposition\"])   # attachment; filename=report.csv\n```\nЗаголовок `Content-Disposition: attachment` говорит браузеру: сохрани файл, а не показывай его.\n\n## Заголовки\nЗаголовки запроса читают из `request.headers`, регистр букв в имени не важен. Клиент может не прислать любой из них, поэтому снова используем `get`:\n```python\nfrom flask import Flask, request\n\napp = Flask(__name__)\n\n@app.route(\"/agent\")\ndef agent():\n    lang = request.headers.get(\"accept-language\", \"не указан\")\n    return {\"язык\": lang}, {\"X-Served-By\": \"flask-1\", \"Cache-Control\": \"no-store\"}\n\napp.json.ensure_ascii = False\nresponse = app.test_client().get(\"/agent\", headers={\"Accept-Language\": \"ru\"})\nprint(response.text.strip())              # {\"язык\":\"ru\"}\nprint(response.headers[\"x-served-by\"])    # flask-1\n```\nЗаголовки пишет клиент, и подделать их легко. Нельзя решать по ним, что перед вами администратор.\n\n## JSON\nAPI обменивается данными в JSON. Отдать его просто: верните словарь или список. Обычно Flask записывает русские буквы кодами вида `\\u041f`. Это правильный JSON, но читать его неудобно; настройка `app.json.ensure_ascii = False` оставляет буквы как есть.\n\nЕсли нужен ответ не из словаря, а, например, из нескольких аргументов, есть функция `jsonify`: `jsonify(id=1, name=\"Чай\")`. Она тоже возвращает объект ответа.\n\nПринять JSON помогает `request.get_json()`. Метод проверяет заголовок `Content-Type` и разбирает тело:\n```python\nfrom flask import Flask, request\n\napp = Flask(__name__)\napp.json.ensure_ascii = False\n\n@app.post(\"/api/products\")\ndef create_product():\n    data = request.get_json()\n    if not isinstance(data, dict) or not isinstance(data.get(\"name\"), str):\n        return {\"error\": \"нужно поле name\"}, 400\n    return {\"id\": 1, \"name\": data[\"name\"]}, 201\n\nclient = app.test_client()\nresponse = client.post(\"/api/products\", json={\"name\": \"Чай\"})\nprint(response.status_code, response.get_json())     # 201 {'id': 1, 'name': 'Чай'}\n\nprint(client.post(\"/api/products\", json=[1, 2]).status_code)       # 400\nprint(client.post(\"/api/products\", data=\"name=Чай\").status_code)   # 415\nprint(client.post(\"/api/products\", data=\"{плохо\",\n                  content_type=\"application/json\").status_code)    # 400\n```\nFlask сам отвечает:\n- `415 Unsupported Media Type` — заголовок `Content-Type` не говорит, что это JSON;\n- `400 Bad Request` — в теле испорченный JSON.\n\nА вот что внутри, проверяете вы. Правильный JSON может оказаться списком, числом или `null`, поэтому сначала проверяем, что это словарь, и только потом берём поля.\n\nЕсли ответы `400` и `415` не нужны, есть `request.get_json(silent=True)`: при любой неудаче он вернёт `None`.\n\nПроверить API из терминала можно так:\n```bash\ncurl -i -X POST http://127.0.0.1:5000/api/products -H \"Content-Type: application/json\" -d '{\"name\": \"Tea\"}'\n```\n\n## redirect и abort\n**Перенаправление** отправляет браузер на другой адрес. Функция `redirect` возвращает ответ с кодом `302` и заголовком `Location`. Адрес строим через `url_for`:\n```python\nfrom flask import Flask, abort, redirect, url_for\n\napp = Flask(__name__)\nBOOKS = {1: \"Мы\"}\n\n@app.route(\"/old-books/<int:book_id>\")\ndef old_book(book_id):\n    return redirect(url_for(\"book\", book_id=book_id), code=301)\n\n@app.route(\"/books/<int:book_id>\")\ndef book(book_id):\n    if book_id not in BOOKS:\n        abort(404)\n    return BOOKS[book_id]\n\nclient = app.test_client()\nresponse = client.get(\"/old-books/1\")\nprint(response.status_code, response.headers[\"Location\"])   # 301 /books/1\nprint(client.get(\"/old-books/1\", follow_redirects=True).text)   # Мы\nprint(client.get(\"/books/5\").status_code)                   # 404\n```\nКоды перенаправления: `301` — переехало навсегда, браузер это запомнит; `302` — временно; `303` — «теперь открой этот адрес методом GET», его используют после отправки формы.\n\nСамая частая ошибка — забыть `return` перед `redirect`. Функция только создаёт ответ, сама она никуда не отправляет.\n\n**abort** устроен иначе: он прерывает функцию исключением, поэтому `return` не нужен, и строки после него не выполнятся. Можно добавить пояснение: `abort(403, description=\"Нужны права редактора\")`. Если для кода есть обработчик `errorhandler`, Flask покажет вашу страницу, а текст пояснения лежит в `error.description`.\n\nПоэтому для HTML-страниц удобен `abort`, а для API обычно возвращают словарь с ошибкой и кодом.\n\n### Открытое перенаправление\nИногда адрес возврата приходит от посетителя: `/login?next=/cart`. Если подставить его в `redirect` без проверки, мошенник пришлёт жертве ссылку на ваш сайт с `next=https://evil.example`, и после входа человек окажется на поддельной странице. Разрешайте только адреса своего сайта: начинаются с одной черты `/`, а не с `//`, и не содержат домена. Такую проверку вы напишете в задачах.\n\n## Типичные ошибки\n- Форма отправляет `POST`, а в маршруте нет `methods` — ответ `405`.\n- `request.args` вместо `request.form` и наоборот: значение всегда пустое.\n- `int(request.args[\"page\"])` без защиты: запрос `?page=abc` даёт `500`.\n- Ошибка в API вернулась с кодом `200`. Клиент смотрит на код и решит, что всё удалось.\n\n## Итоги\n- Методы разрешают через `methods` или декораторами `app.get`, `app.post`.\n- `args` — из адреса, `form` — поля формы, `get_json()` — тело JSON.\n- `get(\"page\", 1, type=int)` защищает от пропусков и мусора.\n- Вернуть можно строку, словарь, `тело, код, заголовки` или объект от `make_response`.\n- `return redirect(url_for(...))` отправляет на другой адрес, `abort(404)` прерывает работу.\n- Данным клиента не доверяют: проверяют тип, границы и адреса возврата.",
  "tasks": [
   {
    "q": "Напишите страницу обратной связи, которая отвечает на два метода.\n\nЧто нужно написать:\nФункцию feedback для адреса /feedback. Разрешите методы GET и POST. При POST верните строку Спасибо, при GET — строку Форма.\nОбъекты app и request уже импортированы.",
    "lang": "text",
    "starter": "@app.route(\"/feedback\")\ndef feedback():\n    return \"Форма\"",
    "solution": "@app.route(\"/feedback\", methods=[\"GET\", \"POST\"])\ndef feedback():\n    if request.method == \"POST\":\n        return \"Спасибо\"\n    return \"Форма\"",
    "method": "Без параметра methods маршрут принимает только GET, и отправка формы закончилась бы ошибкой 405. Метод текущего запроса лежит в request.method и записан большими буквами.",
    "tests": [
     {
      "check": "has(/@app\\.route\\(\\s*([\"'])\\/feedback\\1\\s*,\\s*methods\\s*=\\s*[\\[\\(\\{]\\s*([\"'])(GET\\2\\s*,\\s*([\"'])POST\\4|POST\\2\\s*,\\s*([\"'])GET\\5)\\s*,?\\s*[\\]\\)\\}]\\s*\\)/i)",
      "label": "Маршрут /feedback разрешает GET и POST"
     },
     {
      "check": "has(/request\\.method\\s*(==|!=)\\s*([\"'])(POST|GET)\\2/)",
      "label": "Метод проверяется через request.method"
     },
     {
      "check": "(has(/(==\\s*[\"']POST[\"']|!=\\s*[\"']GET[\"'])\\s*:\\s*return\\s+[\"']Спасибо[.!]?[\"']/) && has(/return\\s+[\"']Форма[\"']/)) || (has(/(==\\s*[\"']GET[\"']|!=\\s*[\"']POST[\"'])\\s*:\\s*return\\s+[\"']Форма[\"']/) && has(/return\\s+[\"']Спасибо[.!]?[\"']/))",
      "label": "На POST ответ «Спасибо», на GET — «Форма»"
     }
    ]
   },
   {
    "q": "Смоделируйте, как Flask отвечает на разные методы.\n\nДля маршрута заданы разрешённые методы. Если среди них есть GET, Flask сам добавляет HEAD. Метод OPTIONS добавляется всегда.\n\nВходные данные:\nВ первой строке — разрешённые методы через пробел, большими буквами (от 1 до 5).\nВо второй строке — метод запроса, буквы могут быть любыми.\n\nВыходные данные:\nЕсли метод разрешён, выведите 200. Иначе — две строки: «405» и «Allow: » со всеми разрешёнными методами по алфавиту через запятую и пробел.",
    "lang": "python",
    "starter": "",
    "solution": "allowed = set(input().split()) | {\"OPTIONS\"}\nif \"GET\" in allowed:\n    allowed.add(\"HEAD\")\nmethod = input().upper()\nif method in allowed:\n    print(200)\nelse:\n    print(405)\n    print(\"Allow:\", \", \".join(sorted(allowed)))",
    "method": "Множество само убирает повторы, поэтому HEAD и OPTIONS можно добавлять без проверок. Код 405 честнее, чем 404: адрес существует, не подошёл только метод, и клиент видит, какие методы доступны.",
    "tests": [
     {
      "input": "GET POST\ndelete",
      "expected": "405\nAllow: GET, HEAD, OPTIONS, POST"
     },
     {
      "input": "GET\nHEAD",
      "expected": "200"
     },
     {
      "input": "POST\nget",
      "expected": "405\nAllow: OPTIONS, POST"
     }
    ]
   },
   {
    "q": "Напишите аналог request.args.get(имя, запасное, type=int) и используйте его для номера страницы.\n\nВходные данные:\nВ первой строке — строка параметров без знака «?», например q=tea&page=2. Она может быть пустой.\nВо второй строке — целое число m (от 1 до 1000), номер последней страницы.\n\nВыходные данные:\nОдно число — номер страницы, которую надо показать. Если параметра page нет или он не превращается в целое число — 1. Если число меньше 1 — тоже 1, если больше m — m. Если page встречается несколько раз, берите первое значение.",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import parse_qs\n\ndef get_int(args, name, default):\n    try:\n        return int(args[name][0])\n    except (KeyError, ValueError):\n        return default\n\nargs = parse_qs(input(), keep_blank_values=True)\nlast = int(input())\npage = get_int(args, \"page\", 1)\nprint(min(max(page, 1), last))",
    "method": "Функция parse_qs даёт словарь списков, потому что имя может повторяться. Параметр keep_blank_values сохраняет и пустые значения. Два исключения закрывают оба случая: параметра нет и параметр не число. Границы проверяем отдельно: type=int во Flask о них ничего не знает.",
    "tests": [
     {
      "input": "q=tea&page=2\n10",
      "expected": "2"
     },
     {
      "input": "page=abc\n10",
      "expected": "1"
     },
     {
      "input": "page=99&page=3\n7",
      "expected": "7"
     }
    ]
   },
   {
    "q": "Функция представления возвращает разные значения, а Flask превращает их в ответ. Напишите такое превращение.\n\nВходные данные:\nОдна строка — объект JSON с ключом body и необязательными ключами status (целое число) и headers (объект со строками).\n\nВыходные данные:\nСначала код ответа (по умолчанию 200). Затем заголовки, по одному в строке в виде «Имя: значение», по алфавиту имён. Затем тело.\nЕсли body — строка, добавьте заголовок Content-Type: text/html; charset=utf-8 и выведите её как есть. Если объект или список — Content-Type: application/json, а тело запишите в JSON без пробелов, русские буквы не кодируйте. Заголовок Content-Type из headers важнее автоматического. Если body другого вида (число, null, логическое значение), выведите только строку 500.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nresult = json.loads(input())\nbody = result[\"body\"]\nif isinstance(body, str):\n    kind = \"text/html; charset=utf-8\"\nelif isinstance(body, (dict, list)):\n    kind = \"application/json\"\n    body = json.dumps(body, ensure_ascii=False, separators=(\",\", \":\"))\nelse:\n    kind = None\n\nif kind is None:\n    print(500)\nelse:\n    headers = {\"Content-Type\": kind} | result.get(\"headers\", {})\n    print(result.get(\"status\", 200))\n    for name in sorted(headers):\n        print(f\"{name}: {headers[name]}\")\n    print(body)",
    "method": "Вид тела определяем через isinstance. Оператор | соединяет словари, и правый побеждает, поэтому заголовки пользователя важнее автоматических. Число и None превратить в ответ нельзя: настоящий Flask тоже отвечает кодом 500.",
    "tests": [
     {
      "input": "{\"body\": \"<h1>Привет</h1>\"}",
      "expected": "200\nContent-Type: text/html; charset=utf-8\n<h1>Привет</h1>"
     },
     {
      "input": "{\"body\": {\"id\": 7, \"name\": \"Чай\"}, \"status\": 201, \"headers\": {\"Location\": \"/products/7\"}}",
      "expected": "201\nContent-Type: application/json\nLocation: /products/7\n{\"id\":7,\"name\":\"Чай\"}"
     },
     {
      "input": "{\"body\": 5}",
      "expected": "500"
     }
    ]
   },
   {
    "q": "Напишите функцию API, которая создаёт задачу.\n\nЧто нужно написать:\nФункцию create_task для метода POST и адреса /api/tasks. Она читает тело запроса в формате JSON в переменную data и возвращает словарь с ключом title, значение — data[\"title\"], вместе с кодом 201.\nОбъекты app и request уже есть. Проверку полей в этой задаче делать не нужно.",
    "lang": "text",
    "starter": "@app.route(\"/api/tasks\")\ndef create_task():\n    data = request.form",
    "solution": "@app.post(\"/api/tasks\")\ndef create_task():\n    data = request.get_json()\n    return {\"title\": data[\"title\"]}, 201",
    "method": "Тело JSON читает get_json, в request.form его не будет. Словарь Flask сам превращает в JSON. Код 201 сообщает клиенту, что запись создана. В настоящем приложении перед этим проверяют, что data — словарь и в нём есть нужное поле.",
    "tests": [
     {
      "check": "has(/@app\\.post\\(\\s*([\"'])\\/api\\/tasks\\1\\s*\\)\\s*\\n\\s*def create_task\\(\\s*\\)/) || has(/@app\\.route\\(\\s*([\"'])\\/api\\/tasks\\1\\s*,\\s*methods\\s*=\\s*[\\[\\(\\{]\\s*([\"'])POST\\2\\s*,?\\s*[\\]\\)\\}]\\s*\\)\\s*\\n\\s*def create_task\\(\\s*\\)/i)",
      "label": "Маршрут /api/tasks принимает POST"
     },
     {
      "check": "has(/^data\\s*=\\s*request\\.(get_json\\([^\\n]*\\)|json)\\s*$/m)",
      "label": "Тело читается как JSON в переменную data"
     },
     {
      "check": "has(/return\\s+\\(?\\s*(jsonify\\(\\s*)?(\\{\\s*([\"'])title\\3\\s*:\\s*data(\\[\\s*([\"'])title\\5\\s*\\]|\\.get\\(\\s*([\"'])title\\6\\s*\\))\\s*,?\\s*\\}|title\\s*=\\s*data\\[\\s*([\"'])title\\7\\s*\\])\\s*\\)?\\s*,\\s*201\\s*\\)?/)",
      "label": "Возвращается словарь с title и код 201"
     }
    ]
   },
   {
    "q": "Проверьте тело запроса к API так, как это сделал бы аккуратный обработчик.\n\nВходные данные:\nВ первой строке — значение заголовка Content-Type.\nВо второй строке — тело запроса.\n\nВыходные данные:\nОдна строка — первая найденная проблема или успех:\n«415 нужен JSON» — тип без учёта регистра и части после «;» не равен application/json;\n«400 испорченный JSON» — тело не разбирается;\n«400 нужен объект» — в теле не объект JSON;\n«400 name» — поле name отсутствует, не строка или состоит из одних пробелов;\n«400 price» — поле price отсутствует, не целое число (логические значения тоже не подходят) или меньше 1;\n«201 имя цена» — всё верно, имя выводится без пробелов по краям.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef handle(kind, body):\n    if kind.partition(\";\")[0].strip().lower() != \"application/json\":\n        return \"415 нужен JSON\"\n    try:\n        data = json.loads(body)\n    except ValueError:\n        return \"400 испорченный JSON\"\n    if not isinstance(data, dict):\n        return \"400 нужен объект\"\n    name, price = data.get(\"name\"), data.get(\"price\")\n    if not isinstance(name, str) or not name.strip():\n        return \"400 name\"\n    if type(price) is not int or price < 1:\n        return \"400 price\"\n    return f\"201 {name.strip()} {price}\"\n\nprint(handle(input(), input()))",
    "method": "Проверки идут от внешних к внутренним: сначала вид данных, потом разбор, потом структура и только затем поля. Для цены сравниваем type(price) is not int, потому что True в Python тоже считается int и isinstance его пропустил бы. JSONDecodeError — потомок ValueError.",
    "tests": [
     {
      "input": "application/json; charset=utf-8\n{\"name\": \" Чай \", \"price\": 120}",
      "expected": "201 Чай 120"
     },
     {
      "input": "application/x-www-form-urlencoded\nname=Чай&price=120",
      "expected": "415 нужен JSON"
     },
     {
      "input": "application/json\n{\"name\": \"Чай\", \"price\": true}",
      "expected": "400 price"
     }
    ]
   },
   {
    "q": "Напишите класс Headers: он хранит заголовки и не обращает внимания на регистр букв в имени.\n\nНужны действия: записать (новое значение заменяет старое), добавить (старые значения сохраняются), прочитать, удалить.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 200). Далее n команд:\nset Имя: значение\nadd Имя: значение\nget Имя\ndel Имя\n\nВыходные данные:\nНа каждую команду get — строка: все значения заголовка через запятую и пробел в порядке добавления, или «нет», если заголовка нет. Удаление отсутствующего заголовка ничего не делает. Хотя бы одна команда get есть.",
    "lang": "python",
    "starter": "",
    "solution": "class Headers:\n    def __init__(self):\n        self._items = {}\n\n    def __setitem__(self, name, value):\n        self._items[name.lower()] = [value]\n\n    def add(self, name, value):\n        self._items.setdefault(name.lower(), []).append(value)\n\n    def get(self, name, default=None):\n        values = self._items.get(name.lower())\n        return \", \".join(values) if values else default\n\n    def remove(self, name):\n        self._items.pop(name.lower(), None)\n\nheaders = Headers()\nfor _ in range(int(input())):\n    action, rest = input().split(\" \", 1)\n    name, _, value = rest.partition(\":\")\n    value = value.strip()\n    if action == \"set\":\n        headers[name] = value\n    elif action == \"add\":\n        headers.add(name, value)\n    elif action == \"del\":\n        headers.remove(name)\n    else:\n        print(headers.get(name, \"нет\"))",
    "method": "Имя приводим к нижнему регистру в одном месте — внутри класса, поэтому снаружи об этом можно не думать. Храним список значений: один заголовок может прийти несколько раз. Метод partition режет только по первому двоеточию, и адрес вида http://... в значении не пострадает.",
    "tests": [
     {
      "input": "4\nset Content-Type: text/html\nget content-type\nset CONTENT-TYPE: application/json\nget Content-Type",
      "expected": "text/html\napplication/json"
     },
     {
      "input": "5\nadd Vary: Accept\nadd vary: Cookie\nget VARY\ndel Vary\nget Vary",
      "expected": "Accept, Cookie\nнет"
     },
     {
      "input": "3\nset Location: http://shop.example/cart\ndel X-Nope\nget location",
      "expected": "http://shop.example/cart"
     }
    ]
   },
   {
    "q": "Старый адрес статьи переехал. Напишите две функции.\n\nЧто нужно написать:\nФункция old_article для адреса /blog/<int:article_id> перенаправляет на функцию article с тем же номером. Адрес строится через url_for, код перенаправления — 301.\nФункция article для адреса /articles/<int:article_id>: если номера нет в словаре ARTICLES, прерывает работу ошибкой 404 с помощью abort, иначе возвращает ARTICLES[article_id].\nИмпорты, app и ARTICLES уже есть.",
    "lang": "text",
    "starter": "@app.route(\"/blog/<int:article_id>\")\ndef old_article(article_id):\n    redirect(\"/articles/\")",
    "solution": "@app.route(\"/blog/<int:article_id>\")\ndef old_article(article_id):\n    return redirect(url_for(\"article\", article_id=article_id), code=301)\n\n@app.route(\"/articles/<int:article_id>\")\ndef article(article_id):\n    if article_id not in ARTICLES:\n        abort(404)\n    return ARTICLES[article_id]",
    "method": "Перед redirect обязательно return: функция только создаёт ответ. Перед abort он не нужен, потому что abort поднимает исключение. Код 301 говорит браузеру и поисковику, что адрес сменился навсегда.",
    "tests": [
     {
      "check": "has(/def old_article\\(\\s*article_id\\s*(:\\s*int)?\\s*\\)[^\\n]*:\\s*return\\s+redirect\\(\\s*url_for\\(\\s*([\"'])article\\2\\s*,\\s*article_id\\s*=\\s*article_id\\s*,?\\s*\\)/)",
      "label": "Старый адрес возвращает redirect на url_for(\"article\")"
     },
     {
      "check": "has(/article_id\\s*=\\s*article_id\\s*,?\\s*\\)\\s*,\\s*(code\\s*=\\s*)?301\\s*,?\\s*\\)/)",
      "label": "Код перенаправления — 301"
     },
     {
      "check": "has(/@app\\.(route|get)\\(\\s*([\"'])\\/articles\\/<int:article_id>\\2[^\\n]*\\)\\s*\\n\\s*def article\\(/) && has(/article_id\\s+not\\s+in\\s+ARTICLES\\s*:\\s*abort\\(\\s*404\\s*[^\\n]*\\)/) && has(/return\\s+ARTICLES\\[\\s*article_id\\s*\\]/)",
      "label": "Страница статьи вызывает abort(404) и возвращает статью"
     }
    ]
   },
   {
    "q": "Защитите сайт от открытого перенаправления. После входа человека отправляют на адрес из параметра next, но годятся только страницы своего сайта.\n\nАдрес безопасен, если он начинается ровно с одной косой черты, не содержит обратной черты «\\» и управляющих символов (с кодом меньше 32).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк — параметры запроса страницы входа, например next=%2Fcart&lang=ru. Значения закодированы как в адресе.\n\nВыходные данные:\nn строк — адрес, куда отправить человека: раскодированное значение next, если оно безопасно. Если next нет, он пуст или опасен — «/».",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import parse_qs\n\ndef safe_next(query):\n    target = parse_qs(query).get(\"next\", [\"/\"])[0]\n    if not target.startswith(\"/\") or target.startswith(\"//\"):\n        return \"/\"\n    if \"\\\\\" in target or any(ord(ch) < 32 for ch in target):\n        return \"/\"\n    return target\n\nfor _ in range(int(input())):\n    print(safe_next(input()))",
    "method": "Адрес //evil.example браузер понимает как «другой домен, тот же протокол», поэтому одной проверки на начальную черту мало. Обратную черту многие браузеры превращают в обычную, а табуляцию и перевод строки внутри адреса выбрасывают. Проверяем раскодированное значение: в закодированном виде опасные символы не видны.",
    "tests": [
     {
      "input": "3\nnext=%2Fcart&lang=ru\nnext=https%3A%2F%2Fevil.example\nlang=ru",
      "expected": "/cart\n/\n/"
     },
     {
      "input": "3\nnext=//evil.example\nnext=/%5Cevil.example\nnext=/%09/evil.example",
      "expected": "/\n/\n/"
     },
     {
      "input": "1\nnext=/orders/5%3Ftab%3Dhistory",
      "expected": "/orders/5?tab=history"
     }
    ]
   },
   {
    "q": "Напишите модель API заметок. Заметки хранятся в памяти, номера идут с 1 и после удаления не используются повторно.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n запросов:\nGET /notes\nGET /notes/номер\nPOST /notes тело\nDELETE /notes/номер\nТело — JSON в той же строке после пробела. Номер состоит из цифр.\n\nВыходные данные:\nНа каждый запрос — одна строка: код, затем через пробел тело в JSON без лишних пробелов, русские буквы не кодируются.\nGET /notes — 200 и список заметок по порядку. GET с номером — 200 и заметка. POST — 201 и новая заметка, если тело — объект с непустой строкой text, иначе 400 и {\"error\":\"text\"}. DELETE — только код 204. Если номера нет — 404 и {\"error\":\"not found\"}. Любой другой метод для /notes и /notes/номер — только код 405.\nЗаметка выглядит так: {\"id\":1,\"text\":\"молоко\"}.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nnotes = {}\nlast_id = 0\n\ndef dump(data):\n    return json.dumps(data, ensure_ascii=False, separators=(\",\", \":\"))\n\ndef create(body):\n    global last_id\n    try:\n        data = json.loads(body)\n    except ValueError:\n        data = None\n    text = data.get(\"text\") if isinstance(data, dict) else None\n    if not isinstance(text, str) or not text:\n        return 400, {\"error\": \"text\"}\n    last_id += 1\n    notes[last_id] = {\"id\": last_id, \"text\": text}\n    return 201, notes[last_id]\n\ndef handle(method, path, body):\n    if path == \"/notes\":\n        if method == \"GET\":\n            return 200, list(notes.values())\n        return create(body) if method == \"POST\" else (405, None)\n    if method not in (\"GET\", \"DELETE\"):\n        return 405, None\n    number = int(path.rpartition(\"/\")[2])\n    if number not in notes:\n        return 404, {\"error\": \"not found\"}\n    if method == \"GET\":\n        return 200, notes[number]\n    del notes[number]\n    return 204, None\n\nfor _ in range(int(input())):\n    method, path, *rest = input().split(\" \", 2)\n    status, data = handle(method, path, rest[0] if rest else \"\")\n    print(status if data is None else f\"{status} {dump(data)}\")",
    "method": "Каждый обработчик возвращает пару «код, данные», а печать сделана в одном месте — так устроены и функции Flask. Счётчик номеров хранится отдельно от словаря: если брать длину словаря, после удаления номер повторился бы. Код 204 означает «готово, тела нет».",
    "tests": [
     {
      "input": "4\nPOST /notes {\"text\": \"молоко\"}\nPOST /notes {\"text\": \"хлеб\"}\nDELETE /notes/2\nPOST /notes {\"text\": \"сыр\"}",
      "expected": "201 {\"id\":1,\"text\":\"молоко\"}\n201 {\"id\":2,\"text\":\"хлеб\"}\n204\n201 {\"id\":3,\"text\":\"сыр\"}"
     },
     {
      "input": "4\nGET /notes\nPOST /notes {\"title\": \"x\"}\nPOST /notes [1, 2]\nGET /notes/1",
      "expected": "200 []\n400 {\"error\":\"text\"}\n400 {\"error\":\"text\"}\n404 {\"error\":\"not found\"}"
     },
     {
      "input": "4\nPOST /notes {\"text\": \"a\"}\nGET /notes/1\nPUT /notes/1 {\"text\": \"b\"}\nGET /notes",
      "expected": "201 {\"id\":1,\"text\":\"a\"}\n200 {\"id\":1,\"text\":\"a\"}\n405\n200 [{\"id\":1,\"text\":\"a\"}]"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Маршрут объявлен как @app.route(\"/form\"). Что будет при POST-запросе?",
    "o": [
     "Функция выполнится как обычно",
     "Ошибка 405: метод не разрешён",
     "Ошибка 404: адрес не найден",
     "Перенаправление на тот же адрес"
    ],
    "a": 1,
    "e": "По умолчанию разрешён GET (и с ним HEAD и OPTIONS). Остальные методы указывают в methods."
   },
   {
    "q": "Где лежат параметры адреса /search?q=tea?",
    "o": [
     "В request.form",
     "В request.data",
     "В request.args",
     "В request.path"
    ],
    "a": 2,
    "e": "args — это параметры после знака «?», form — поля из тела запроса."
   },
   {
    "q": "Что вернёт request.args.get(\"page\", 1, type=int) для ?page=abc?",
    "o": [
     "Строку \"abc\"",
     "Ответ 500 посетителю",
     "Значение None",
     "Число 1"
    ],
    "a": 3,
    "e": "Если превратить значение в число не удалось, подставляется запасное значение."
   },
   {
    "q": "Функция вернула словарь. Что сделает Flask?",
    "o": [
     "Поднимет TypeError",
     "Отправит его как JSON",
     "Найдёт шаблон с такими ключами",
     "Покажет словарь как текст Python"
    ],
    "a": 1,
    "e": "Словари и списки Flask превращает в JSON и ставит Content-Type: application/json."
   },
   {
    "q": "Как вернуть текст с кодом 201?",
    "o": [
     "return 201, \"Создано\"",
     "return \"Создано\" + 201",
     "return \"Создано\", 201",
     "return \"Создано\" if 201"
    ],
    "a": 2,
    "e": "Порядок такой: тело, код, заголовки."
   },
   {
    "q": "Клиент прислал JSON, но забыл Content-Type. Что сделает request.get_json()?",
    "o": [
     "Вернёт пустой словарь",
     "Разберёт тело, как обычно",
     "Flask ответит кодом 415",
     "Вернёт тело строкой"
    ],
    "a": 2,
    "e": "Метод проверяет заголовок. Без application/json он прерывает запрос ответом 415 Unsupported Media Type."
   },
   {
    "q": "В чём ошибка строки redirect(url_for(\"index\")) в конце функции?",
    "o": [
     "Внутри redirect нельзя вызывать url_for",
     "Нет return, ответ не будет отправлен",
     "Не указан обязательный код 302",
     "Вместо redirect нужен abort(302)"
    ],
    "a": 1,
    "e": "redirect только создаёт ответ. Без return функция вернёт None, и получится 500."
   },
   {
    "q": "Чем abort(404) отличается от return \"нет\", 404?",
    "o": [
     "Отправляет ответ, но код продолжает работать",
     "Работает только в режиме отладки",
     "Прерывает функцию исключением",
     "Останавливает сервер целиком"
    ],
    "a": 2,
    "e": "После abort строки функции не выполняются, а ответ берётся из обработчика ошибки."
   },
   {
    "q": "Почему опасно вызывать redirect(request.args[\"next\"]) без проверки?",
    "o": [
     "Браузер не понимает такие адреса",
     "Сервер потратит на это много памяти",
     "Такой адрес всегда приводит к циклу",
     "Человека можно увести на чужой сайт"
    ],
    "a": 3,
    "e": "Это открытое перенаправление: ссылка ведёт на ваш сайт, а человек оказывается на поддельной странице."
   },
   {
    "q": "Когда нужен make_response?",
    "o": [
     "Перед каждым возвратом строки",
     "Чтобы добавить к ответу заголовок",
     "Чтобы прочитать тело запроса",
     "Только при ответе с ошибкой 500"
    ],
    "a": 1,
    "e": "Функция даёт объект ответа, который можно доработать перед возвратом."
   }
  ]
 },
 {
  "id": "fl-1-4",
  "body": "## Зачем нужны шаблоны\nСобирать HTML строками в коде Python неудобно: кавычки путаются, дизайнер не найдёт нужное место, а забытое экранирование открывает дорогу взлому. **Шаблон** — это отдельный файл HTML с пометками, куда подставить данные. Функция готовит данные, шаблон отвечает за внешний вид.\n\nFlask использует шаблоны **Jinja2**. Файлы лежат в папке `templates` рядом с приложением. Страницу собирает функция `render_template`: первый аргумент — имя файла, остальные — данные.\n\nЧтобы пример можно было запустить целиком, файл шаблона здесь создаёт сама программа. В настоящем проекте вы просто создадите его в редакторе:\n```python\nfrom pathlib import Path\nfrom flask import Flask, render_template\n\nPath(\"templates\").mkdir(exist_ok=True)\nPath(\"templates/hello.html\").write_text(\n    \"<h1>Привет, {{ name }}!</h1>\\n<p>Товаров в корзине: {{ cart|length }}</p>\",\n    encoding=\"utf-8\")\n\napp = Flask(__name__)\n\n@app.route(\"/\")\ndef index():\n    return render_template(\"hello.html\", name=\"Вера\", cart=[\"чай\", \"хлеб\"])\n\nprint(app.test_client().get(\"/\").text)\n# <h1>Привет, Вера!</h1>\n# <p>Товаров в корзине: 2</p>\n```\nЕсли файл не найден, вы увидите ошибку `TemplateNotFound`. Проверьте имя папки (`templates`, с «s») и имя файла.\n\nВ шаблонах всего три вида пометок:\n- `{{ ... }}` — вывести значение;\n- `{% ... %}` — команда: условие, цикл, наследование;\n- `{# ... #}` — комментарий. В отличие от комментария HTML, посетитель его не увидит.\n\nДля коротких опытов есть функция `render_template_string`: она берёт шаблон из строки. Дальше в примерах мы будем пользоваться ею, чтобы всё помещалось в один блок. Ей нужно работающее приложение, поэтому вызов стоит внутри `app.test_request_context()`.\n\n## Переменные\nВнутри `{{ }}` можно брать поля объектов, ключи словарей и элементы списков. Точка работает и для атрибутов, и для словарей:\n```python\nfrom flask import Flask, render_template_string\n\napp = Flask(__name__)\nuser = {\"name\": \"Вера\", \"city\": {\"title\": \"Омск\"}, \"tags\": [\"admin\", \"editor\"]}\n\nwith app.test_request_context():\n    print(render_template_string(\"{{ user.name }} из города {{ user.city.title }}\", user=user))\n    print(render_template_string(\"{{ user.tags[0] }}, {{ user['name'] }}, {{ 2 + 3 }}\", user=user))\n    print(render_template_string(\"[{{ nobody }}]\"))\n# Вера из города Омск\n# admin, Вера, 5\n# []\n```\nТретья строка важна: **неизвестная переменная выводится пустотой**, ошибки нет. Увидели пустое место на странице — скорее всего, в шаблоне опечатка или вы забыли передать переменную. А вот взять поле у неизвестной переменной (`nobody.name`) уже нельзя: будет ошибка `UndefinedError`.\n\nНекоторые имена доступны в каждом шаблоне без передачи: `request`, `session`, `config`, функция `url_for`. Ссылки в шаблонах строят так: `<a href=\"{{ url_for('index') }}\">Главная</a>`. Внутри двойных кавычек HTML используйте одинарные кавычки Jinja2.\n\n## Фильтры\n**Фильтр** меняет значение перед выводом. Он пишется после вертикальной черты, фильтры можно ставить цепочкой:\n```python\nfrom flask import Flask, render_template_string\n\napp = Flask(__name__)\n\ndef show(template, **data):\n    with app.test_request_context():\n        print(render_template_string(template, **data))\n\nshow(\"{{ name|upper }} {{ name|length }}\", name=\"чай\")             # ЧАЙ 3\nshow(\"{{ phone|default('не указан') }}\")                           # не указан\nshow(\"{{ phone|default('не указан', true) }}\", phone=\"\")           # не указан\nshow(\"{{ tags|join(', ') }}\", tags=[\"новое\", \"скидка\"])            # новое, скидка\nshow(\"{{ price|round(1) }} {{ names|sort|first }}\", price=12.345, names=[\"б\", \"а\"])\n# 12.3 а\nshow(\"{{ text|truncate(12) }}\", text=\"Очень длинное описание товара\")   # Очень...\nshow(\"{{ '%.2f'|format(price) }}\", price=5)                        # 5.00\n```\nТонкость с `default`: он срабатывает, только если переменной **нет**. Чтобы замена работала и для пустой строки, нуля или `None`, вторым аргументом передают `true`.\n\nСвой фильтр — обычная функция с декоратором:\n```python\nfrom flask import Flask, render_template_string\n\napp = Flask(__name__)\n\n@app.template_filter(\"rub\")\ndef rub(value):\n    return f\"{value:,}\".replace(\",\", \" \") + \" руб.\"\n\nwith app.test_request_context():\n    print(render_template_string(\"{{ total|rub }}\", total=1250000))   # 1 250 000 руб.\n```\n\n## Условия\n```python\nfrom flask import Flask, render_template_string\n\napp = Flask(__name__)\ntemplate = \"\"\"{% if count == 0 %}Нет в наличии{% elif count < 5 %}Осталось мало{% else %}В наличии{% endif %}\"\"\"\n\nwith app.test_request_context():\n    for count in [0, 3, 20]:\n        print(render_template_string(template, count=count))\n# Нет в наличии\n# Осталось мало\n# В наличии\n```\nДвоеточий нет, зато обязателен `{% endif %}`: отступы в шаблоне ничего не значат. Работают `and`, `or`, `not`, `in`, сравнения и проверки через `is`: `{% if user is defined %}`, `{% if user is none %}`. Пустой список, как и в Python, считается ложью.\n\nДля коротких случаев есть запись в одну строку: `{{ \"Да\" if active else \"Нет\" }}`.\n\n## Циклы\nВнутри цикла доступен помощник `loop`: `loop.index` — номер с единицы, `loop.index0` — с нуля, `loop.first` и `loop.last` — первый и последний ли проход, `loop.length` — сколько всего. Ветка `{% else %}` сработает, если список пуст:\n```python\nfrom flask import Flask, render_template_string\n\napp = Flask(__name__)\ntemplate = \"\"\"<ul>\n{% for item in items -%}\n<li>{{ loop.index }}. {{ item.name }} - {{ item.price }}</li>\n{% else -%}\n<li>Корзина пуста</li>\n{% endfor -%}\n</ul>\"\"\"\n\nwith app.test_request_context():\n    print(render_template_string(template, items=[{\"name\": \"Tea\", \"price\": 90}, {\"name\": \"Milk\", \"price\": 70}]))\n    print(render_template_string(template, items=[]))\n# <ul>\n# <li>1. Tea - 90</li>\n# <li>2. Milk - 70</li>\n# </ul>\n# <ul>\n# <li>Корзина пуста</li>\n# </ul>\n```\nДефис в `-%}` убирает пробелы и переводы строк после команды. На вид страницы в браузере он не влияет, только делает исходный HTML аккуратнее.\n\nСловарь обходят так же, как в Python: `{% for key, value in prices.items() %}`.\n\n> Не переносите в шаблон расчёты и запросы к базе. Посчитайте всё в функции, а шаблон пусть только показывает.\n\n## Наследование\nШапка, меню и подвал одинаковы на всех страницах. Копировать их в каждый файл нельзя: поправить придётся везде. Общую часть выносят в базовый шаблон и отмечают в нём **блоки** — места, которые меняют дочерние страницы:\n```python\nfrom pathlib import Path\nfrom flask import Flask, render_template\n\nPath(\"templates\").mkdir(exist_ok=True)\nPath(\"templates/base.html\").write_text(\"\"\"<title>{% block title %}Мой сайт{% endblock %}</title>\n<nav>Меню</nav>\n<main>{% block content %}{% endblock %}</main>\n<footer>{% block footer %}2027{% endblock %}</footer>\"\"\", encoding=\"utf-8\")\nPath(\"templates/about.html\").write_text(\"\"\"{% extends \"base.html\" %}\n{% block title %}О нас - {{ super() }}{% endblock %}\n{% block content %}<h1>О нас</h1>{% endblock %}\"\"\", encoding=\"utf-8\")\n\napp = Flask(__name__)\n\n@app.route(\"/about\")\ndef about():\n    return render_template(\"about.html\")\n\nprint(app.test_client().get(\"/about\").text)\n# <title>О нас - Мой сайт</title>\n# <nav>Меню</nav>\n# <main><h1>О нас</h1></main>\n# <footer>2027</footer>\n```\nПравила:\n- `{% extends %}` стоит первой строкой дочернего шаблона;\n- блок, который дочерний шаблон не описал, берётся из базового. Так получился подвал;\n- `{{ super() }}` вставляет содержимое блока из базового шаблона;\n- текст вне блоков в дочернем шаблоне не попадёт на страницу. Это частая ловушка: «написал, а ничего не появилось».\n\n### Повторяющиеся кусочки\nГотовый фрагмент из другого файла вставляет `{% include \"menu.html\" %}`. А если у кусочка есть параметры, пишут **макрос** — функцию внутри шаблона:\n```python\nfrom flask import Flask, render_template_string\n\napp = Flask(__name__)\ntemplate = \"\"\"{% macro button(text, kind=\"main\") %}<button class=\"{{ kind }}\">{{ text }}</button>{% endmacro -%}\n{{ button(\"Купить\") }}\n{{ button(\"Отмена\", kind=\"grey\") }}\"\"\"\n\nwith app.test_request_context():\n    print(render_template_string(template))\n# <button class=\"main\">Купить</button>\n# <button class=\"grey\">Отмена</button>\n```\nМакросы из отдельного файла подключают строкой `{% from \"forms.html\" import button %}`.\n\n## Экранирование\nИмя, отзыв, адрес — всё это пишет посетитель. Если он введёт `<script>...</script>`, а сайт выведет текст как есть, чужой код выполнится у каждого, кто откроет страницу. Это **XSS**: так крадут данные и действуют от имени пользователя.\n\nFlask включает защиту сам: в шаблонах `.html` (а также `.htm`, `.xml`, `.xhtml`, `.svg`) и в `render_template_string` опасные знаки заменяются обозначениями. Фильтр `safe` эту защиту выключает:\n```python\nfrom flask import Flask, render_template_string\n\napp = Flask(__name__)\nreview = \"<script>steal()</script>\"\n\nwith app.test_request_context():\n    print(render_template_string(\"{{ text }}\", text=review))\n    print(render_template_string(\"{{ text|safe }}\", text=review))    # так нельзя!\n# &lt;script&gt;steal()&lt;/script&gt;\n# <script>steal()</script>\n```\nВ первом случае посетитель просто увидит на странице текст `<script>`, и ничего не случится.\n\nЧто ещё нужно помнить:\n- `safe` допустим только для HTML, который создали вы сами;\n- значения атрибутов берите в кавычки: `<input value=\"{{ name }}\">`. Без кавычек пробел в имени позволит дописать новый атрибут, например `onclick`;\n- ссылка от пользователя (`<a href=\"{{ url }}\">`) может начинаться с `javascript:`. Экранирование не поможет: проверьте, что адрес начинается с `https://` или `http://`;\n- данные для скрипта на странице передавайте фильтром `tojson`: `const user = {{ user|tojson }};`.\n\n### Шаблон нельзя собирать из чужого текста\nСамая опасная ошибка — вклеить данные в сам шаблон:\n```python\nfrom flask import Flask, render_template_string\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = \"my-secret\"\nname = \"{{ config.SECRET_KEY }}\"           # это прислал посетитель\n\nwith app.test_request_context():\n    print(render_template_string(f\"Привет, {name}!\"))             # уязвимо\n    print(render_template_string(\"Привет, {{ name }}!\", name=name))    # правильно\n# Привет, my-secret!\n# Привет, {{ config.SECRET_KEY }}!\n```\nВ первом случае чужой текст стал частью программы шаблона и прочитал секрет. Так можно добраться и до выполнения команд на сервере. Данные всегда передают **аргументами**, а текст шаблона пишет только программист.\n\n## Итоги\n- Шаблоны лежат в `templates`, страницу собирает `render_template(\"имя.html\", данные)`.\n- `{{ }}` выводит, `{% %}` управляет, `{# #}` — комментарий.\n- Фильтры пишут через `|`: `{{ name|default(\"гость\") }}`.\n- `{% if %}` и `{% for %}` обязательно закрывают; у цикла есть `loop` и ветка `else`.\n- Общий каркас — в базовом шаблоне, страницы используют `extends` и `block`.\n- Автоматическое экранирование защищает от XSS. Не выключайте его фильтром `safe` для чужих данных и не склеивайте шаблон с ними.",
  "tasks": [
   {
    "q": "Напишите шаблон приветствия.\n\nЧто нужно написать:\nЗаголовок h1 с текстом «Привет, » и именем из переменной name. Если переменной name нет, должно выводиться слово гость — используйте фильтр default.",
    "lang": "text",
    "starter": "<h1>Привет, name</h1>",
    "solution": "<h1>Привет, {{ name|default(\"гость\") }}</h1>",
    "method": "Значение выводят двойные фигурные скобки. Фильтр default подставит слово, если переменную не передали. Чтобы замена сработала и для пустой строки, пишут default(\"гость\", true).",
    "tests": [
     {
      "check": "has(/<h1[^>]*>[\\s\\S]*<\\/h1>/i)",
      "label": "Есть заголовок h1 с закрывающим тегом"
     },
     {
      "check": "has(/\\{\\{-?\\s*name\\b[^}]*\\}\\}/)",
      "label": "Переменная name выводится в двойных скобках"
     },
     {
      "check": "has(/<h1[^>]*>\\s*Привет,\\s*\\{\\{-?\\s*name\\s*\\|\\s*(default|d)\\(\\s*(default_value\\s*=\\s*)?([\"'])гость\\3\\s*(,\\s*(boolean\\s*=\\s*)?[Tt]rue\\s*)?\\)\\s*-?\\}\\}\\s*[!.]?\\s*<\\/h1>/i)",
      "label": "Использован фильтр default со словом «гость»"
     }
    ]
   },
   {
    "q": "Напишите простой шаблонизатор: он заменяет {{ имя }} на значение и экранирует его.\n\nВходные данные:\nВ первой строке — шаблон. Внутри двойных скобок — имя из букв, цифр и знака подчёркивания, вокруг него может быть любое число пробелов.\nВо второй строке — целое число n (от 0 до 20). Далее n строк вида «имя=значение».\n\nВыходные данные:\nГотовая строка. Значения пропустите через html.escape. Неизвестное имя заменяется пустотой.",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom html import escape\n\ntemplate = input()\ndata = dict(input().split(\"=\", 1) for _ in range(int(input())))\nprint(re.sub(r\"\\{\\{\\s*(\\w+)\\s*\\}\\}\", lambda m: escape(data.get(m[1], \"\")), template))",
    "method": "Функция вместо строки замены позволяет для каждого имени найти своё значение. Экранируем только значения: сам шаблон написал программист, и его теги должны остаться тегами. Если в значении окажутся скобки {{ }}, они не будут обработаны снова — и это правильно.",
    "tests": [
     {
      "input": "<p>{{ name }} - {{city}}</p>\n2\nname=Вера\ncity=Омск",
      "expected": "<p>Вера - Омск</p>"
     },
     {
      "input": "<b>{{ text }}</b>\n1\ntext=<script>alert(\"x\")</script>",
      "expected": "<b>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</b>"
     },
     {
      "input": "[{{ nobody }}]\n0",
      "expected": "[]"
     }
    ]
   },
   {
    "q": "Напишите разбор цепочки фильтров. Понадобятся фильтры: upper, lower, trim (убрать пробелы по краям), length (длина), first (первый символ), reverse (перевернуть строку).\n\nВходные данные:\nВ первой строке — значение (непустая строка).\nВо второй строке — выражение вида «value|фильтр|фильтр». Вокруг черты могут быть пробелы. Фильтров от 0 до 10. Фильтр length может стоять только последним.\n\nВыходные данные:\nОдна строка — результат. Если встретился неизвестный фильтр, выведите «Нет фильтра: » и его имя.",
    "lang": "python",
    "starter": "",
    "solution": "FILTERS = {\n    \"upper\": str.upper,\n    \"lower\": str.lower,\n    \"trim\": str.strip,\n    \"length\": len,\n    \"first\": lambda s: s[:1],\n    \"reverse\": lambda s: s[::-1],\n}\nvalue = input()\n_, *names = [part.strip() for part in input().split(\"|\")]\nunknown = [name for name in names if name not in FILTERS]\nif unknown:\n    print(\"Нет фильтра:\", unknown[0])\nelse:\n    for name in names:\n        value = FILTERS[name](value)\n    print(value)",
    "method": "Фильтр — обычная функция, а цепочка — последовательный вызов: результат одного попадает в следующий. Словарь «имя — функция» заменяет длинную лестницу условий. В Jinja2 фильтры хранятся точно так же, в словаре app.jinja_env.filters.",
    "tests": [
     {
      "input": "  чай  \nvalue|trim|upper",
      "expected": "ЧАЙ"
     },
     {
      "input": "Flask\nvalue | reverse | first | upper",
      "expected": "K"
     },
     {
      "input": "hello\nvalue|upper|bold",
      "expected": "Нет фильтра: bold"
     }
    ]
   },
   {
    "q": "Напишите шаблон списка задач с циклом.\n\nЧто нужно написать:\nСписок ul. Для каждого элемента task из переменной tasks — пункт li: номер по порядку с единицы, точка, пробел и поле task.title. Если задач нет, вместо пунктов выводится один пункт с текстом Дел нет — используйте ветку else цикла.",
    "lang": "text",
    "starter": "<ul>\n  <li>task</li>\n</ul>",
    "solution": "<ul>\n{% for task in tasks %}\n  <li>{{ loop.index }}. {{ task.title }}</li>\n{% else %}\n  <li>Дел нет</li>\n{% endfor %}\n</ul>",
    "method": "Номер даёт loop.index, он считает с единицы. Ветка else у цикла в шаблоне срабатывает, когда список пуст. Цикл обязательно закрывают командой endfor: отступы в шаблоне ничего не значат.",
    "tests": [
     {
      "check": "has(/\\{%-?\\s*for\\s+task\\s+in\\s+tasks\\s*-?%\\}[\\s\\S]*\\{%-?\\s*endfor\\s*-?%\\}/)",
      "label": "Цикл по tasks открыт и закрыт"
     },
     {
      "check": "has(/<li[^>]*>\\s*\\{\\{-?\\s*(loop\\.index|loop\\.index0\\s*\\+\\s*1)\\s*-?\\}\\}\\.\\s+\\{\\{-?\\s*task(\\.title|\\[\\s*[\"']title[\"']\\s*\\])\\s*(\\|\\s*e(scape)?\\s*)?-?\\}\\}\\s*<\\/li>/)",
      "label": "Пункт содержит номер и название"
     },
     {
      "check": "has(/\\{%-?\\s*else\\s*-?%\\}\\s*<li[^>]*>\\s*Дел нет\\.?\\s*<\\/li>\\s*\\{%-?\\s*endfor\\s*-?%\\}/)",
      "label": "Для пустого списка есть ветка else"
     }
    ]
   },
   {
    "q": "Представьте себя шаблонизатором. Вот шаблон:\n\n<h1>{{ shop }}</h1>\n<ul>{% for p in products if p.count > 0 %}<li>{{ p.name }}</li>{% endfor %}</ul>\n{% if products|length > 2 %}<p>Большой выбор</p>{% endif %}\n\nДанные: shop — строка Tea & Milk; products — три товара: Чай (count 5), Кофе (count 0), <b>Какао</b> (count 2). Теги b — часть названия товара.\n\nНапишите HTML, который отправит сервер. Автоматическое экранирование включено.\n\nЧто должно быть на странице:\n— заголовок h1, в котором посетитель видит текст Tea & Milk;\n— список ul ровно из двух пунктов: Чай и <b>Какао</b>. Теги b посетитель видит как текст, жирного текста на странице нет;\n— абзац p с нужным текстом, если условие шаблона выполнено.",
    "lang": "html",
    "starter": "<h1></h1>\n<ul></ul>",
    "solution": "<h1>Tea &amp; Milk</h1>\n<ul><li>Чай</li><li>&lt;b&gt;Какао&lt;/b&gt;</li></ul>\n<p>Большой выбор</p>",
    "method": "Кофе не попал в список из-за условия в цикле, но в products он остался, поэтому длина равна трём и абзац выводится. Знак & превратился в &amp;, а угловые скобки — в &lt; и &gt;: браузер покажет их как обычный текст.",
    "tests": [
     {
      "check": "doc.querySelectorAll(\"h1\").length === 1 && doc.querySelector(\"h1\").textContent.trim() === \"Tea & Milk\"",
      "label": "Заголовок показывает Tea & Milk"
     },
     {
      "check": "doc.querySelectorAll(\"ul li\").length === 2 && doc.querySelectorAll(\"ul li\")[0].textContent.trim() === \"Чай\" && doc.querySelectorAll(\"ul li\")[1].textContent.trim() === \"<b>Какао</b>\" && !doc.querySelector(\"b\")",
      "label": "Два пункта, теги b видны как текст"
     },
     {
      "check": "doc.querySelectorAll(\"p\").length === 1 && doc.querySelector(\"p\").textContent.trim() === \"Большой выбор\"",
      "label": "Абзац с текстом «Большой выбор»"
     }
    ]
   },
   {
    "q": "Напишите программу, которая делает то же, что цикл шаблона: строит строки таблицы с помощником loop.\n\nВходные данные:\nВ первой строке — целое число n (от 0 до 50). Далее n строк вида «название;цена», цена — целое число.\n\nВыходные данные:\nДля каждого товара — строка таблицы:\n<tr class=\"КЛАСС\"><td>НОМЕР</td><td>НАЗВАНИЕ</td><td>ЦЕНА</td></tr>\nНомер считается с 1. КЛАСС — odd для нечётных номеров и even для чётных; у последней строки через пробел добавляется last. Название экранируйте через html.escape.\nЕсли товаров нет — одна строка <tr><td>Пусто</td></tr>.",
    "lang": "python",
    "starter": "",
    "solution": "from html import escape\n\nitems = [input().rsplit(\";\", 1) for _ in range(int(input()))]\nfor index, (name, price) in enumerate(items, 1):\n    kind = \"odd\" if index % 2 else \"even\"\n    if index == len(items):\n        kind += \" last\"\n    print(f'<tr class=\"{kind}\"><td>{index}</td><td>{escape(name)}</td><td>{price}</td></tr>')\nif not items:\n    print(\"<tr><td>Пусто</td></tr>\")",
    "method": "Номер из enumerate соответствует loop.index, сравнение с длиной — loop.last. В шаблоне класс строки пишут короче: {{ loop.cycle(\"odd\", \"even\") }}. Делим справа через rsplit, потому что точка с запятой может встретиться в названии.",
    "tests": [
     {
      "input": "3\nЧай;90\nКофе & сахар;250\nМёд;400",
      "expected": "<tr class=\"odd\"><td>1</td><td>Чай</td><td>90</td></tr>\n<tr class=\"even\"><td>2</td><td>Кофе &amp; сахар</td><td>250</td></tr>\n<tr class=\"odd last\"><td>3</td><td>Мёд</td><td>400</td></tr>"
     },
     {
      "input": "1\nХлеб; белый;45",
      "expected": "<tr class=\"odd last\"><td>1</td><td>Хлеб; белый</td><td>45</td></tr>"
     },
     {
      "input": "0",
      "expected": "<tr><td>Пусто</td></tr>"
     }
    ]
   },
   {
    "q": "Есть базовый шаблон base.html с блоками title и content. Напишите дочерний шаблон страницы контактов.\n\nЧто нужно написать:\nШаблон, который наследует base.html. В блоке title — слово Контакты. В блоке content — заголовок h1 с тем же словом и ссылка на главную страницу: адрес строится через url_for с именем index, текст ссылки На главную.",
    "lang": "text",
    "starter": "<title>Контакты</title>\n<h1>Контакты</h1>\n<a href=\"/\">На главную</a>",
    "solution": "{% extends \"base.html\" %}\n{% block title %}Контакты{% endblock %}\n{% block content %}\n<h1>Контакты</h1>\n<a href=\"{{ url_for('index') }}\">На главную</a>\n{% endblock %}",
    "method": "Команда extends стоит первой. Всё содержимое страницы лежит внутри блоков: текст вне блоков дочернего шаблона на страницу не попадёт. Атрибут href взят в двойные кавычки, поэтому имя маршрута внутри — в одинарных.",
    "tests": [
     {
      "check": "/^\\s*(\\{#[\\s\\S]*?#\\}\\s*)?\\{%-?\\s*extends\\s+([\"'])base\\.html\\2\\s*-?%\\}/.test(code)",
      "label": "Первой строкой наследуется base.html"
     },
     {
      "check": "has(/\\{%-?\\s*block\\s+title\\s*-?%\\}\\s*Контакты\\s*(-\\s*\\{\\{\\s*super\\(\\)\\s*\\}\\}\\s*)?\\{%-?\\s*endblock(\\s+title)?\\s*-?%\\}/)",
      "label": "Блок title содержит слово Контакты"
     },
     {
      "check": "has(/\\{%-?\\s*block\\s+content\\s*-?%\\}(?:(?!\\{%-?\\s*endblock)[\\s\\S])*<h1[^>]*>\\s*Контакты\\s*<\\/h1>(?:(?!\\{%-?\\s*endblock)[\\s\\S])*<a\\s[^>]*href\\s*=\\s*(\"\\{\\{\\s*url_for\\(\\s*'index'\\s*\\)\\s*\\}\\}\"|'\\{\\{\\s*url_for\\(\\s*\"index\"\\s*\\)\\s*\\}\\}')[^>]*>\\s*На главную\\s*<\\/a>(?:(?!\\{%-?\\s*endblock)[\\s\\S])*\\{%-?\\s*endblock/)",
      "label": "В блоке content есть h1 и ссылка через url_for"
     }
    ]
   },
   {
    "q": "Смоделируйте наследование шаблонов.\n\nВходные данные:\nВ первой строке — базовый шаблон в одну строку. Блоки в нём записаны как {% block имя %}текст{% endblock %}, вложенных блоков нет.\nВо второй строке — целое число n (от 0 до 20). Далее n строк вида «имя=содержимое» — блоки дочернего шаблона. В содержимом может встретиться {{ super() }}.\n\nВыходные данные:\nОдна строка — готовая страница. Блок заменяется содержимым из дочернего шаблона, а если его там нет — остаётся текст базового. Запись {{ super() }} заменяется текстом базового блока. Блоки, которых нет в базовом шаблоне, не выводятся.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nbase = input()\nchild = dict(input().split(\"=\", 1) for _ in range(int(input())))\n\ndef fill(m):\n    name, default = m[1], m[2]\n    return child.get(name, default).replace(\"{{ super() }}\", default)\n\nprint(re.sub(r\"\\{% block (\\w+) %\\}(.*?)\\{% endblock %\\}\", fill, base))",
    "method": "Идём по блокам базового шаблона, а не по дочерним: структуру страницы задаёт именно база. Поэтому лишний блок дочернего шаблона просто не найдёт места — так и случается при опечатке в имени блока. Ленивый квантификатор .*? останавливается на ближайшем endblock.",
    "tests": [
     {
      "input": "<title>{% block title %}Сайт{% endblock %}</title><main>{% block content %}{% endblock %}</main>\n2\ntitle=О нас - {{ super() }}\ncontent=<h1>О нас</h1>",
      "expected": "<title>О нас - Сайт</title><main><h1>О нас</h1></main>"
     },
     {
      "input": "<footer>{% block footer %}2027{% endblock %}</footer>\n1\nfotter=Другой подвал",
      "expected": "<footer>2027</footer>"
     },
     {
      "input": "{% block a %}1{% endblock %}-{% block b %}2{% endblock %}\n1\nb=[{{ super() }}{{ super() }}]",
      "expected": "1-[22]"
     }
    ]
   },
   {
    "q": "Проверьте шаблоны на опасные места. Программа читает строки шаблона и сообщает о трёх видах проблем.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 200). Далее n строк шаблона.\n\nВыходные данные:\nДля каждой проблемы — строка «номер строки: вид». Если проблем нет, выведите «Чисто». Виды проблем в одной строке шаблона проверяйте в таком порядке, каждый выводите не больше одного раза:\nsafe — внутри {{ }} применён фильтр safe;\nкавычки — у атрибута значение {{ }} стоит сразу после знака «=» без кавычек, например value={{ name }};\nссылка — атрибут href в кавычках начинается сразу с {{ }}, и внутри скобок нет вызова url_for.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nCHECKS = {\n    \"safe\": re.compile(r\"\\{\\{[^}]*\\|\\s*safe\\b[^}]*\\}\\}\"),\n    \"кавычки\": re.compile(r\"[\\w-]+=\\{\\{\"),\n    \"ссылка\": re.compile(r\"\"\"href=[\"']\\{\\{(?![^}]*url_for\\()\"\"\"),\n}\nfound = False\nfor number in range(1, int(input()) + 1):\n    line = input()\n    for name, pattern in CHECKS.items():\n        if pattern.search(line):\n            print(f\"{number}: {name}\")\n            found = True\nif not found:\n    print(\"Чисто\")",
    "method": "Каждая проверка — отдельное регулярное выражение с именем, поэтому добавить четвёртую легко. Отрицательный просмотр вперёд (?!...) пропускает ссылки, построенные через url_for: они безопасны. Адрес из данных пользователя может начинаться с javascript:, экранирование от этого не спасает. Похожие проверки делают готовые анализаторы кода.",
    "tests": [
     {
      "input": "4\n<h1>{{ title }}</h1>\n<div>{{ review|safe }}</div>\n<input value={{ name }}>\n<a href=\"{{ user.site }}\">сайт</a>",
      "expected": "2: safe\n3: кавычки\n4: ссылка"
     },
     {
      "input": "2\n<a href=\"{{ url_for('index') }}\">Главная</a>\n<input value=\"{{ name }}\">",
      "expected": "Чисто"
     },
     {
      "input": "2\n<p>Это safe место</p>\n<img src={{ path | safe }} alt=\"\">",
      "expected": "2: safe\n2: кавычки"
     }
    ]
   },
   {
    "q": "Напишите мини-Jinja2 с переменными, условиями и циклами.\n\nВходные данные:\nВ первой строке — шаблон в одну строку. В нём могут быть:\n{{ имя }} — вывод значения;\n{% if имя %}...{% endif %} — часть выводится, если значение истинно;\n{% for имя in список %}...{% endfor %} — повтор для каждого элемента.\nПробелы внутри скобок стоят ровно так, как показано. Команды могут быть вложены друг в друга. Имя — слово или слова через точку, например item.price (ключ словаря).\nВо второй строке — данные, объект JSON.\n\nВыходные данные:\nГотовая строка. Значения экранируйте через html.escape. Отсутствующее значение выводится пустотой и считается ложью, а список, которого нет, — пустым.",
    "lang": "python",
    "starter": "import json, re\nfrom html import escape\n\n# разрежьте шаблон на куски: текст, {{ }} и {% %}\ntokens = re.split(r\"(\\{\\{ .*? \\}\\}|\\{% .*? %\\})\", input())\ndata = json.loads(input())",
    "solution": "import json, re\nfrom html import escape\n\ntokens = re.split(r\"(\\{\\{ .*? \\}\\}|\\{% .*? %\\})\", input())\ndata = json.loads(input())\n\ndef parse(pos):\n    nodes = []\n    while pos < len(tokens):\n        token = tokens[pos]\n        pos += 1\n        if token.startswith(\"{{ \"):\n            nodes.append((\"var\", token[3:-3]))\n        elif token.startswith(\"{% end\"):\n            break\n        elif token.startswith(\"{% \"):\n            words = token[3:-3].split()\n            inner, pos = parse(pos)\n            nodes.append((words[0], words[1:], inner))\n        else:\n            nodes.append((\"text\", token))\n    return nodes, pos\n\ndef lookup(name, scope):\n    value = scope\n    for key in name.split(\".\"):\n        value = value.get(key) if isinstance(value, dict) else None\n    return value\n\ndef render(nodes, scope):\n    out = []\n    for node in nodes:\n        match node:\n            case (\"text\", text):\n                out.append(text)\n            case (\"var\", name):\n                value = lookup(name, scope)\n                out.append(\"\" if value is None else escape(str(value)))\n            case (\"if\", [name], inner):\n                if lookup(name, scope):\n                    out.append(render(inner, scope))\n            case (\"for\", [item, _, name], inner):\n                for value in lookup(name, scope) or []:\n                    out.append(render(inner, scope | {item: value}))\n    return \"\".join(out)\n\nprint(render(parse(0)[0], data))",
    "method": "Работа делится на два шага: разобрать шаблон в дерево и обойти дерево с данными. Функция parse вызывает сама себя на каждой команде и возвращается на закрывающей — так получается вложенность. В цикле создаётся новый словарь через |, поэтому переменная цикла не портит внешние данные. Настоящий Jinja2 устроен похоже, только дерево он превращает в код Python.",
    "tests": [
     {
      "input": "<ul>{% for p in items %}<li>{{ p.name }}{% if p.sale %} (скидка){% endif %}</li>{% endfor %}</ul>\n{\"items\": [{\"name\": \"Чай\", \"sale\": true}, {\"name\": \"A&B\"}]}",
      "expected": "<ul><li>Чай (скидка)</li><li>A&amp;B</li></ul>"
     },
     {
      "input": "{% if user %}Привет, {{ user.name }}{% endif %}[{{ nobody.name }}]\n{\"user\": {\"name\": \"Вера\"}}",
      "expected": "Привет, Вера[]"
     },
     {
      "input": "{% for row in rows %}{% for x in row %}{{ x }} {% endfor %}/{% endfor %}{% for y in none %}{{ y }}{% endfor %}\n{\"rows\": [[1, 2], [0]]}",
      "expected": "1 2 /0 /"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "В какой папке Flask ищет файл для render_template(\"index.html\")?",
    "o": [
     "templates",
     "static",
     "pages",
     "В корне проекта"
    ],
    "a": 0,
    "e": "Это папка по умолчанию. Если имя другое, будет ошибка TemplateNotFound."
   },
   {
    "q": "Чем {{ }} отличается от {% %}?",
    "o": [
     "Первое выводит значение, второе — команда",
     "Первое — для чисел, второе — для строк",
     "Первое экранирует кавычки, второе — скобки",
     "Ничем, это две записи одного и того же"
    ],
    "a": 0,
    "e": "Команды if, for, block и extends пишут в {% %}, а вывод — в {{ }}."
   },
   {
    "q": "Что появится на странице, если переменную не передали?",
    "o": [
     "Слово None",
     "Имя переменной",
     "Код ошибки 404",
     "Пустое место"
    ],
    "a": 3,
    "e": "Неизвестная переменная выводится пустотой. Ошибка будет только при обращении к её полю."
   },
   {
    "q": "Что выведет {{ loop.index }} на первом проходе цикла?",
    "o": [
     "0",
     "True",
     "1",
     "Первый элемент"
    ],
    "a": 2,
    "e": "loop.index считает с единицы, с нуля считает loop.index0."
   },
   {
    "q": "Когда сработает {% else %} внутри цикла {% for %}?",
    "o": [
     "После каждого прохода",
     "Когда список пуст",
     "Когда случилась ошибка",
     "После последнего элемента"
    ],
    "a": 1,
    "e": "Ветка else удобна для сообщения вроде «Ничего не найдено»."
   },
   {
    "q": "Дочерний шаблон содержит текст вне блоков. Что с ним будет?",
    "o": [
     "Он не попадёт на страницу",
     "Он окажется в самом начале страницы",
     "Он заменит блок content",
     "Flask ответит ошибкой 400"
    ],
    "a": 0,
    "e": "Структуру задаёт базовый шаблон, из дочернего берутся только блоки."
   },
   {
    "q": "Что делает {{ super() }} внутри блока?",
    "o": [
     "Вставляет содержимое блока из базового шаблона",
     "Запускает функцию представления ещё раз",
     "Делает текст блока крупнее и жирнее",
     "Отключает экранирование внутри блока"
    ],
    "a": 0,
    "e": "Так можно дополнить блок, а не заменить его целиком."
   },
   {
    "q": "Почему опасно писать {{ review|safe }} для отзывов посетителей?",
    "o": [
     "Чужой HTML и скрипты выполнятся в браузере",
     "Отзыв сохранится в базе с ошибками",
     "Фильтр удаляет из текста русские буквы",
     "Страница станет загружаться медленнее"
    ],
    "a": 0,
    "e": "Фильтр safe выключает экранирование, и получается уязвимость XSS."
   },
   {
    "q": "Какая строка безопасно показывает имя посетителя?",
    "o": [
     "render_template_string(\"Привет, \" + name)",
     "render_template_string(f\"Привет, {name}\")",
     "render_template_string(\"Привет, %s\" % name)",
     "render_template_string(\"Привет, {{ n }}\", n=name)"
    ],
    "a": 3,
    "e": "Данные передают аргументом. Склеенный текст становится частью программы шаблона и может прочитать секреты."
   },
   {
    "q": "Что выведет {{ phone|default(\"нет\") }}, если phone — пустая строка?",
    "o": [
     "Пустую строку",
     "Слово «нет»",
     "Ошибку UndefinedError",
     "Слово phone"
    ],
    "a": 0,
    "e": "Без второго аргумента true фильтр default заменяет только отсутствующую переменную."
   }
  ]
 }
]);
