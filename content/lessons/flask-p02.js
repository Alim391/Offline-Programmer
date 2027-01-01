addLessons("flask", [
 {
  "id": "fl-1-5",
  "body": "## Статические файлы\n**Статические файлы** — это то, что отдаётся посетителю без изменений: стили CSS, скрипты, картинки, шрифты. Их кладут в папку `static`, и Flask сам раздаёт их по адресу `/static/имя`. Писать маршрут не нужно.\n\nАдрес файла, как и любой другой, строят через `url_for`. Имя маршрута — `static`, а путь внутри папки передают в `filename`:\n```python\nfrom pathlib import Path\nfrom flask import Flask, url_for\n\nPath(\"static/css\").mkdir(parents=True, exist_ok=True)\nPath(\"static/css/style.css\").write_text(\"h1 { color: teal; }\")\n\napp = Flask(__name__)\n\nwith app.test_request_context():\n    print(url_for(\"static\", filename=\"css/style.css\"))    # /static/css/style.css\n\nwith app.test_client().get(\"/static/css/style.css\") as response:\n    print(response.status_code, response.content_type)    # 200 text/css; charset=utf-8\n```\nВ шаблоне подключение выглядит так:\n```html\n<link rel=\"stylesheet\" href=\"{{ url_for('static', filename='css/style.css') }}\">\n<img src=\"{{ url_for('static', filename='logo.png') }}\" alt=\"Логотип\">\n```\nДва совета:\n- поменяли стиль, а страница прежняя — браузер взял файл из кеша. Обновите страницу клавишами Ctrl+F5;\n- всё, что лежит в `static`, может скачать любой. Не кладите туда резервные копии, базы данных и файлы с паролями.\n\nНа настоящем сайте статические файлы обычно отдаёт Nginx: он делает это быстрее. Код при этом не меняется.\n\n## Формы\nФорма HTML собирает данные и отправляет их на сервер. Вспомним главное:\n- `action` — куда отправить. Если его нет, форма уходит на тот же адрес;\n- `method` — `get` для поиска и фильтров, `post` для всего, что меняет данные;\n- у каждого поля нужен `name`: по нему сервер найдёт значение. Поле без `name` не отправится совсем;\n- `<label for=\"...\">` связывает подпись с полем.\n\n```html\n<form method=\"post\">\n  <label for=\"email\">Почта</label>\n  <input id=\"email\" type=\"email\" name=\"email\" required>\n  <button>Подписаться</button>\n</form>\n```\nОбычно один адрес показывает форму по `GET` и принимает её по `POST`. Значения читаем из `request.form`.\n\nОсобенности полей:\n- неотмеченный флажок (`checkbox`) **не отправляется**. Проверяют так: `\"agree\" in request.form`;\n- группа флажков с одним именем приходит списком: `request.form.getlist(\"color\")`;\n- всё приходит строками, даже `type=\"number\"`.\n\n## Проверка формы\nАтрибуты `required` и `minlength` удобны для посетителя, но это **не защита**. Их легко удалить в браузере, а запрос можно послать и без всякой формы. Поэтому сервер проверяет всё заново.\n\nХороший порядок: очистить значения, собрать **все** ошибки в словарь «поле — сообщение» и, если ошибки есть, показать форму снова с введёнными значениями. Никто не любит заполнять форму заново из-за одной опечатки.\n```python\nfrom flask import Flask, render_template_string, request\n\napp = Flask(__name__)\nPAGE = \"\"\"<form method=\"post\">\n<input name=\"name\" value=\"{{ form.name }}\">{% if errors.name %}<p>{{ errors.name }}</p>{% endif %}\n<input name=\"age\" value=\"{{ form.age }}\">{% if errors.age %}<p>{{ errors.age }}</p>{% endif %}\n</form>\"\"\"\n\ndef validate(form):\n    errors = {}\n    if not form.get(\"name\", \"\").strip():\n        errors[\"name\"] = \"Введите имя\"\n    age = form.get(\"age\", type=int)\n    if age is None:\n        errors[\"age\"] = \"Возраст - целое число\"\n    elif not 14 <= age <= 120:\n        errors[\"age\"] = \"Возраст от 14 до 120\"\n    return errors\n\n@app.route(\"/join\", methods=[\"GET\", \"POST\"])\ndef join():\n    errors = {}\n    if request.method == \"POST\":\n        errors = validate(request.form)\n        if not errors:\n            return \"Готово\"\n    return render_template_string(PAGE, form=request.form, errors=errors), 400 if errors else 200\n\nclient = app.test_client()\nprint(client.post(\"/join\", data={\"name\": \"Вера\", \"age\": \"20\"}).text)   # Готово\nresponse = client.post(\"/join\", data={\"name\": \"Вера\", \"age\": \"5\"})\nprint(response.status_code)   # 400\nprint(response.text)\n# <form method=\"post\">\n# <input name=\"name\" value=\"Вера\">\n# <input name=\"age\" value=\"5\"><p>Возраст от 14 до 120</p>\n# </form>\n```\nИмя осталось в поле благодаря `value=\"{{ form.name }}\"`. Экранирование включено, поэтому кавычка в имени не сломает страницу. Пароль обратно в форму не подставляют никогда.\n\n> Проверку вынесите в отдельную функцию, которая принимает данные и возвращает ошибки. Её легко проверить тестами.\n\n## POST — redirect — GET\nПредставьте: форма заказа отправлена, и функция сразу вернула страницу «Спасибо». Посетитель нажимает «Обновить», браузер повторяет последний запрос — а это `POST`. Появляется второй заказ.\n\nПравильный приём называется **POST — redirect — GET**: после успешной отправки сервер отвечает перенаправлением, и браузер открывает новую страницу обычным `GET`. Обновление теперь безопасно.\n```python\nfrom flask import Flask, redirect, request, url_for\n\napp = Flask(__name__)\norders = []\n\n@app.post(\"/order\")\ndef order():\n    orders.append(request.form[\"item\"])\n    return redirect(url_for(\"thanks\"), code=303)\n\n@app.get(\"/thanks\")\ndef thanks():\n    return f\"Заказов: {len(orders)}\"\n\nclient = app.test_client()\nresponse = client.post(\"/order\", data={\"item\": \"Чай\"})\nprint(response.status_code, response.headers[\"Location\"])   # 303 /thanks\nfor _ in range(3):                # посетитель трижды обновил страницу\n    page = client.get(\"/thanks\")\nprint(page.text)                  # Заказов: 1\n```\nКод `303` прямо говорит: «открой новый адрес методом GET». С обычным `redirect` без кода (`302`) браузеры после `POST` делают то же самое, поэтому вы встретите оба варианта.\n\nЕсли в форме ошибка, перенаправлять не нужно: показываем форму с сообщениями в ответ на тот же запрос.\n\n## Flash-сообщения\nПосле перенаправления хочется показать «Заказ принят». Но это уже другой запрос, и прежние переменные пропали. Функция `flash` запоминает сообщение до следующей страницы:\n```python\nfrom flask import Flask, flash, redirect, render_template_string, url_for\n\napp = Flask(__name__)\napp.secret_key = \"dev-only\"\nPAGE = \"\"\"{% for category, text in get_flashed_messages(with_categories=true) %}<p class=\"{{ category }}\">{{ text }}</p>\n{% else %}Сообщений нет\n{% endfor %}\"\"\"\n\n@app.post(\"/save\")\ndef save():\n    flash(\"Профиль сохранён\", \"success\")\n    return redirect(url_for(\"profile\"))\n\n@app.get(\"/profile\")\ndef profile():\n    return render_template_string(PAGE)\n\nclient = app.test_client()\nclient.post(\"/save\")\nprint(client.get(\"/profile\").text.strip())   # <p class=\"success\">Профиль сохранён</p>\nprint(client.get(\"/profile\").text.strip())   # Сообщений нет\n```\nВторой аргумент `flash` — категория. Её удобно использовать как класс CSS: успех — зелёный, ошибка — красный. Сообщение показывается **один раз**: чтение убирает его.\n\nСообщения хранятся в сессии, то есть в подписанной cookie браузера. Для подписи нужен секретный ключ `app.secret_key`, иначе получите `RuntimeError`: «The session is unavailable because no secret key was set». О сессиях и о том, как хранить ключ на настоящем сайте, расскажет отдельный урок.\n\nЦикл с `get_flashed_messages` ставят в базовый шаблон: тогда сообщения видны на любой странице.\n\n## Загрузка файлов\nЧтобы форма отправляла файлы, ей нужен атрибут `enctype`:\n```html\n<form method=\"post\" enctype=\"multipart/form-data\">\n  <input type=\"file\" name=\"photo\" accept=\"image/*\">\n  <button>Загрузить</button>\n</form>\n```\nБез `enctype` вместо файла придёт только его имя, и `request.files` окажется пустым. Это самая частая ошибка.\n\nФайл в `request.files[\"photo\"]` — объект с именем `filename` и методом `save`. Если посетитель ничего не выбрал, `filename` — пустая строка.\n\n### Опасности\nЗагрузка — одно из самых опасных мест сайта. Посторонний человек кладёт файл на ваш сервер. Правила такие:\n- **не доверяйте имени.** Имя `../../app.py` могло бы перезаписать код сайта. Функция `secure_filename` убирает опасные части;\n- **разрешайте список расширений**, а не запрещайте «плохие»: всё запретить невозможно;\n- **ограничьте размер** настройкой `MAX_CONTENT_LENGTH`. Слишком большой запрос получит `413`;\n- **давайте своё имя**: два посетителя пришлют `photo.jpg`, и второй файл сотрёт первый;\n- храните загруженное вне папки с кодом.\n\n```python\nfrom werkzeug.utils import secure_filename\n\nfor name in [\"my photo.png\", \"../../app.py\", \"отчёт.pdf\", \"отчёт\"]:\n    print(repr(secure_filename(name)))\n# 'my_photo.png'\n# 'app.py'\n# 'pdf'\n# ''\n```\nОбратите внимание на последние строки: русские буквы функция выбрасывает, и имя может стать пустым. Ещё одна причина придумывать имя самому. Удобен модуль `uuid`: `uuid4().hex` даёт случайную строку из 32 символов.\n```python\nfrom io import BytesIO\nfrom pathlib import Path\nfrom uuid import uuid4\nfrom flask import Flask, request\n\napp = Flask(__name__)\napp.config[\"MAX_CONTENT_LENGTH\"] = 1024 * 1024        # 1 мегабайт\nUPLOADS = Path(\"uploads\")\nUPLOADS.mkdir(exist_ok=True)\nALLOWED = {\".png\", \".jpg\", \".jpeg\"}\n\n@app.post(\"/photo\")\ndef upload():\n    file = request.files.get(\"photo\")\n    if file is None or not file.filename:\n        return \"Выберите файл\", 400\n    suffix = Path(file.filename).suffix.lower()\n    if suffix not in ALLOWED:\n        return \"Можно только PNG и JPEG\", 400\n    file.save(UPLOADS / (uuid4().hex + suffix))\n    return \"Загружено\", 201\n\nclient = app.test_client()\n\ndef send(name, data=b\"123\"):\n    response = client.post(\"/photo\", data={\"photo\": (BytesIO(data), name)})\n    return response.status_code\n\nprint(send(\"cat.PNG\"))                       # 201\nprint(send(\"virus.exe\"))                     # 400\nprint(send(\"\"))                              # 400\nprint(send(\"big.png\", b\"0\" * 2_000_000))     # 413\nprint(len(list(UPLOADS.iterdir())))          # 1\n```\nОт имени посетителя мы взяли только расширение, причём из разрешённого списка. Само имя придумали сами.\n\nРасширение легко подделать, поэтому серьёзные сайты ещё смотрят на содержимое: файл PNG, например, всегда начинается с байтов `89 50 4E 47`.\n\nОтдать загруженный файл помогает функция `send_from_directory(папка, имя)`. Она следит, чтобы путь не вышел за пределы папки. Чужие файлы отдавайте с параметром `as_attachment=True`: браузер сохранит их, а не откроет.\n\n## Типичные ошибки\n- Поле без `name` или другое имя в коде: `request.form[\"mail\"]` вместо `email` даёт `400`.\n- Страница успеха возвращается прямо из `POST` — повторная отправка при обновлении.\n- Надежда на `required` в HTML без проверки на сервере.\n- Нет `enctype` у формы с файлом.\n\n## Итоги\n- Файлы из `static` подключают через `url_for('static', filename=...)`.\n- Данные формы проверяет сервер, ошибки показывают рядом с полями, введённое сохраняют.\n- После успешного `POST` — перенаправление.\n- `flash` передаёт сообщение на следующую страницу, ему нужен `secret_key`.\n- При загрузке: разрешённые расширения, предел размера, своё имя файла.",
  "tasks": [
   {
    "q": "Сверстайте форму обратной связи.\n\nЧто должно быть на странице:\n— форма form, которая отправляет данные методом post;\n— поле input с типом email и именем email, обязательное для заполнения;\n— поле textarea с именем message;\n— у обоих полей есть подпись label, связанная с полем через for и id;\n— кнопка отправки button.",
    "lang": "html",
    "starter": "<form>\n  <input type=\"text\">\n  <textarea></textarea>\n</form>",
    "solution": "<form method=\"post\">\n  <label for=\"email\">Почта</label>\n  <input id=\"email\" type=\"email\" name=\"email\" required>\n  <label for=\"message\">Сообщение</label>\n  <textarea id=\"message\" name=\"message\"></textarea>\n  <button>Отправить</button>\n</form>",
    "method": "Атрибут name важнее всего: по нему Flask найдёт значение в request.form. Атрибут id нужен только для связи с подписью. Без method форма ушла бы методом get, и сообщение оказалось бы прямо в адресе.",
    "tests": [
     {
      "check": "doc.querySelector(\"form\") !== null && doc.querySelector(\"form\").method === \"post\" && doc.querySelector(\"form button:not([type=button]):not([type=reset]), form input[type=submit]\") !== null",
      "label": "Форма отправляется методом post и имеет кнопку"
     },
     {
      "check": "doc.querySelector(\"form input[type=email][name=email][required]\") !== null && doc.querySelector(\"form textarea[name=message]\") !== null",
      "label": "Поля email и message с правильными именами"
     },
     {
      "check": "[\"email\", \"message\"].every(n => { const f = doc.querySelector(\"form [name=\" + n + \"]\"); return !!f && !!f.id && [...doc.querySelectorAll(\"label\")].some(l => l.htmlFor === f.id && l.textContent.trim() !== \"\"); })",
      "label": "Подписи связаны с полями"
     }
    ]
   },
   {
    "q": "Подключите к шаблону файлы из папки static.\n\nЧто нужно написать:\nДве строки шаблона Jinja2. Первая — тег link, который подключает таблицу стилей css/main.css. Вторая — тег script с файлом js/app.js. Оба адреса постройте через url_for.",
    "lang": "text",
    "starter": "<link rel=\"stylesheet\" href=\"css/main.css\">\n<script src=\"js/app.js\"></script>",
    "solution": "<link rel=\"stylesheet\" href=\"{{ url_for('static', filename='css/main.css') }}\">\n<script src=\"{{ url_for('static', filename='js/app.js') }}\"></script>",
    "method": "Имя маршрута — static, путь внутри папки передают аргументом filename. Относительный адрес css/main.css из начального кода ломается на страницах вроде /users/5: браузер искал бы файл в /users/css/main.css. Тегу script нужен закрывающий тег, даже если внутри пусто.",
    "tests": [
     {
      "check": "has(/<link\\s[^>]*href\\s*=\\s*(\"\\{\\{-?\\s*url_for\\(\\s*'static'\\s*,\\s*filename\\s*=\\s*'css\\/main\\.css'\\s*\\)\\s*-?\\}\\}\"|'\\{\\{-?\\s*url_for\\(\\s*\"static\"\\s*,\\s*filename\\s*=\\s*\"css\\/main\\.css\"\\s*\\)\\s*-?\\}\\}')/)",
      "label": "Стили подключены через url_for"
     },
     {
      "check": "has(/<link\\s[^>]*rel\\s*=\\s*[\"']?stylesheet[\"']?/) && has(/url_for/)",
      "label": "У тега link указано, что это таблица стилей"
     },
     {
      "check": "has(/<script\\s[^>]*src\\s*=\\s*(\"\\{\\{-?\\s*url_for\\(\\s*'static'\\s*,\\s*filename\\s*=\\s*'js\\/app\\.js'\\s*\\)\\s*-?\\}\\}\"|'\\{\\{-?\\s*url_for\\(\\s*\"static\"\\s*,\\s*filename\\s*=\\s*\"js\\/app\\.js\"\\s*\\)\\s*-?\\}\\}')[^>]*>\\s*<\\/script>/)",
      "label": "Скрипт подключён через url_for, тег закрыт"
     }
    ]
   },
   {
    "q": "Напишите проверку формы регистрации. Функция validate получает словарь полей и возвращает словарь ошибок.\n\nПравила:\nlogin — после удаления пробелов по краям от 3 до 20 символов, только латинские буквы, цифры и подчёркивание;\nage — целое число от 14 до 120;\nagree — флажок согласия: если он не отмечен, поля в данных нет совсем.\n\nВходные данные:\nОдна строка — данные формы, закодированные как в запросе: login=vera&age=20&agree=on. Полей может не хватать. Строка может быть пустой.\n\nВыходные данные:\nОшибки по одной в строке в порядке login, age, agree: «login: неверный логин», «age: неверный возраст», «agree: нужно согласие». Если ошибок нет — «Готово: логин, возраст».",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom urllib.parse import parse_qsl\n\ndef validate(form):\n    errors = {}\n    if not re.fullmatch(r\"[A-Za-z0-9_]{3,20}\", form.get(\"login\", \"\").strip()):\n        errors[\"login\"] = \"неверный логин\"\n    try:\n        age = int(form.get(\"age\", \"\"))\n    except ValueError:\n        age = 0\n    if not 14 <= age <= 120:\n        errors[\"age\"] = \"неверный возраст\"\n    if \"agree\" not in form:\n        errors[\"agree\"] = \"нужно согласие\"\n    return errors\n\nform = dict(parse_qsl(input(), keep_blank_values=True))\nerrors = validate(form)\nfor name, text in errors.items():\n    print(f\"{name}: {text}\")\nif not errors:\n    print(f\"Готово: {form['login'].strip()}, {int(form['age'])}\")",
    "method": "Собираем все ошибки сразу, а не выходим на первой: посетитель исправит форму за один раз. Нечисловой возраст превращаем в ноль, он не пройдёт проверку границ — так оба случая дают одно сообщение. Для флажка важно само наличие поля.",
    "tests": [
     {
      "input": "login=+vera_1+&age=20&agree=on",
      "expected": "Готово: vera_1, 20"
     },
     {
      "input": "login=ve&age=abc",
      "expected": "login: неверный логин\nage: неверный возраст\nagree: нужно согласие"
     },
     {
      "input": "login=oleg&age=13&agree=on",
      "expected": "age: неверный возраст"
     }
    ]
   },
   {
    "q": "Посетитель заполнил форму: имя — Вера \"Кот\" Орлова, возраст — 5. Сервер нашёл ошибку в возрасте. Напишите HTML, который он должен вернуть.\n\nЧто должно быть на странице:\n— форма form с методом post;\n— поле input с именем name, в котором сохранилось введённое имя вместе с кавычками;\n— поле input с именем age и значением 5;\n— ровно один элемент с классом error и текстом Возраст от 14 до 120. Он стоит сразу после поля age.",
    "lang": "html",
    "starter": "<form method=\"post\">\n  <input name=\"name\" value=\"\">\n  <input name=\"age\" value=\"\">\n</form>",
    "solution": "<form method=\"post\">\n  <input name=\"name\" value=\"Вера &quot;Кот&quot; Орлова\">\n  <input name=\"age\" value=\"5\">\n  <p class=\"error\">Возраст от 14 до 120</p>\n  <button>Отправить</button>\n</form>",
    "method": "Кавычка внутри значения закончила бы атрибут раньше времени, поэтому её записывают как &quot;. Шаблон Jinja2 делает это сам, если значение стоит в кавычках: value=\"{{ form.name }}\". Сообщение об ошибке ставят рядом с полем, к которому оно относится.",
    "tests": [
     {
      "check": "doc.querySelector(\"form[method=post] input[name=name]\") !== null && doc.querySelector(\"input[name=name]\").getAttribute(\"value\") === 'Вера \"Кот\" Орлова'",
      "label": "Имя сохранилось вместе с кавычками"
     },
     {
      "check": "doc.querySelector(\"form input[name=age]\") !== null && doc.querySelector(\"input[name=age]\").getAttribute(\"value\") === \"5\"",
      "label": "Возраст сохранился"
     },
     {
      "check": "doc.querySelectorAll(\".error\").length === 1 && doc.querySelector(\"input[name=age] + .error\") !== null && /^Возраст от 14 до 120\\.?$/.test(doc.querySelector(\".error\").textContent.trim())",
      "label": "Сообщение стоит сразу после поля age"
     }
    ]
   },
   {
    "q": "Функция сохраняет заметку и сразу показывает страницу успеха. При обновлении страницы заметка сохраняется ещё раз. Исправьте функцию по приёму POST — redirect — GET и добавьте сообщение.\n\nЧто нужно написать:\nФункцию add_note для метода POST и адреса /notes: она вызывает save_note(request.form[\"text\"]), затем показывает через flash сообщение Заметка сохранена и перенаправляет на функцию list_notes.\nИмпорты, app, save_note и list_notes уже есть.",
    "lang": "text",
    "starter": "@app.post(\"/notes\")\ndef add_note():\n    save_note(request.form[\"text\"])\n    return \"Заметка сохранена\"",
    "solution": "@app.post(\"/notes\")\ndef add_note():\n    save_note(request.form[\"text\"])\n    flash(\"Заметка сохранена\")\n    return redirect(url_for(\"list_notes\"))",
    "method": "Перенаправление превращает последний запрос браузера в GET, и обновление страницы больше ничего не создаёт. Сообщение нельзя передать переменной: список откроется уже другим запросом. Поэтому flash хранит его в сессии. Вторым аргументом redirect можно поставить code=303.",
    "tests": [
     {
      "check": "has(/def add_note\\(\\s*\\)[^\\n]*:[\\s\\S]*save_note\\(\\s*request\\.form\\[\\s*([\"'])text\\1\\s*\\]\\s*\\)[\\s\\S]*return\\s+redirect\\(/) && has(/@app\\.(post\\(\\s*[\"']\\/notes[\"']\\s*\\)|route\\(\\s*[\"']\\/notes[\"']\\s*,\\s*methods\\s*=\\s*[\\[\\(]\\s*[\"']POST[\"'])/)",
      "label": "Заметка сохраняется до перенаправления"
     },
     {
      "check": "has(/^flash\\(\\s*([\"'])Заметка сохранена[.!]?\\1\\s*(,\\s*(category\\s*=\\s*)?[\"']\\w+[\"']\\s*)?\\)[\\s\\S]*return/m)",
      "label": "Сообщение передано через flash"
     },
     {
      "check": "has(/return\\s+redirect\\(\\s*url_for\\(\\s*([\"'])list_notes\\1\\s*\\)\\s*(,\\s*(code\\s*=\\s*)?30[23]\\s*)?,?\\s*\\)/)",
      "label": "Функция возвращает redirect на list_notes"
     }
    ]
   },
   {
    "q": "Покажите, зачем нужен приём POST — redirect — GET. Смоделируйте браузер: кнопка «Обновить» повторяет последний запрос.\n\nЕсли сервер отвечает на POST страницей, последним запросом остаётся POST. Если отвечает перенаправлением, браузер сам делает GET, и последним становится он. Каждый POST создаёт один заказ.\n\nВходные данные:\nВ первой строке — слово page (сервер отвечает страницей) или redirect (сервер перенаправляет).\nВо второй строке — действия посетителя через пробел (от 1 до 100): open — открыть страницу формы, send — отправить форму, refresh — обновить. Первое действие — open.\n\nВыходные данные:\nДве строки: «Заказов: » и их число, «Запросов: » и число всех запросов, которые получил сервер, включая запросы после перенаправления.",
    "lang": "python",
    "starter": "",
    "solution": "mode = input()\norders = requests = 0\nlast = \"GET\"\nfor action in input().split():\n    method = {\"open\": \"GET\", \"send\": \"POST\"}.get(action, last)\n    requests += 1\n    last = method\n    if method == \"POST\":\n        orders += 1\n        if mode == \"redirect\":\n            requests += 1\n            last = \"GET\"\nprint(\"Заказов:\", orders)\nprint(\"Запросов:\", requests)",
    "method": "Вся разница — в переменной last. Перенаправление добавляет один лишний запрос на каждую отправку, зато обновление страницы больше не создаёт заказ. Это небольшая цена за отсутствие двойных списаний.",
    "tests": [
     {
      "input": "page\nopen send refresh refresh",
      "expected": "Заказов: 3\nЗапросов: 4"
     },
     {
      "input": "redirect\nopen send refresh refresh",
      "expected": "Заказов: 1\nЗапросов: 5"
     },
     {
      "input": "redirect\nopen refresh send open send",
      "expected": "Заказов: 2\nЗапросов: 7"
     }
    ]
   },
   {
    "q": "Напишите модель flash-сообщений. Сообщения копятся в сессии и исчезают, когда их показали.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 200). Далее n команд:\nflash категория текст — запомнить сообщение (категория — одно слово);\nshow — показать все сообщения;\nshow категория — показать только сообщения этой категории.\nЛюбой показ убирает из сессии все накопленные сообщения, даже если часть не подошла под категорию. Так работает и Flask.\n\nВыходные данные:\nНа каждую команду show — одна строка: сообщения вида [категория] текст, через « | », в порядке добавления. Если показать нечего — «пусто». Хотя бы одна команда show есть.",
    "lang": "python",
    "starter": "",
    "solution": "session = {}\n\ndef flash(text, category):\n    session.setdefault(\"_flashes\", []).append((category, text))\n\ndef get_flashed_messages(category=None):\n    messages = session.pop(\"_flashes\", [])\n    return [m for m in messages if category in (None, m[0])]\n\nfor _ in range(int(input())):\n    words = input().split(\" \", 2)\n    if words[0] == \"flash\":\n        flash(words[2], words[1])\n    else:\n        found = get_flashed_messages(words[1] if len(words) > 1 else None)\n        print(\" | \".join(f\"[{c}] {t}\" for c, t in found) or \"пусто\")",
    "method": "Метод pop сразу и читает, и удаляет — поэтому сообщение появляется ровно один раз. Ограничение split(\" \", 2) сохраняет пробелы в тексте. Отбор по категории идёт после pop, так что неподходящие сообщения тоже теряются: во Flask на этом легко ошибиться.",
    "tests": [
     {
      "input": "4\nflash success Профиль сохранён\nflash error Фото не загружено\nshow\nshow",
      "expected": "[success] Профиль сохранён | [error] Фото не загружено\nпусто"
     },
     {
      "input": "4\nflash info Один два три\nflash error Ошибка\nshow error\nshow",
      "expected": "[error] Ошибка\nпусто"
     },
     {
      "input": "1\nshow",
      "expected": "пусто"
     }
    ]
   },
   {
    "q": "Подготовьте имена загруженных файлов к сохранению.\n\nПравила:\n— от имени берётся часть после последней косой черты «/» или обратной черты «\\»;\n— расширение — часть после последней точки, в нижнем регистре. Разрешены png, jpg, jpeg, pdf;\n— в имени без расширения каждая группа символов, кроме латинских букв, цифр, дефиса и подчёркивания, заменяется одним подчёркиванием, затем подчёркивания по краям убираются;\n— если имя стало пустым, берётся file;\n— если такое имя уже занято, добавляется номер: cat.png, cat-2.png, cat-3.png.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк — имена файлов, как их прислал браузер.\n\nВыходные данные:\nn строк — имя для сохранения или слово «отказ», если точки нет или расширение не разрешено.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nALLOWED = {\"png\", \"jpg\", \"jpeg\", \"pdf\"}\nused = set()\n\ndef save_name(raw):\n    base = re.split(r\"[/\\\\]\", raw)[-1]\n    stem, dot, suffix = base.rpartition(\".\")\n    suffix = suffix.lower()\n    if not dot or suffix not in ALLOWED:\n        return \"отказ\"\n    stem = re.sub(r\"[^A-Za-z0-9_-]+\", \"_\", stem).strip(\"_\") or \"file\"\n    name, number = f\"{stem}.{suffix}\", 1\n    while name in used:\n        number += 1\n        name = f\"{stem}-{number}.{suffix}\"\n    used.add(name)\n    return name\n\nfor _ in range(int(input())):\n    print(save_name(input()))",
    "method": "Расширение проверяем по списку разрешённых: перечислить все опасные невозможно. Папки отбрасываем, поэтому ../../app.py не выйдет за пределы каталога, а точка внутри имени превращается в подчёркивание. На настоящем сайте вместо номера надёжнее взять uuid4: два запроса могут выбрать один и тот же свободный номер одновременно.",
    "tests": [
     {
      "input": "4\ncat.PNG\ncat.png\nmy  photo (1).jpg\nvirus.exe",
      "expected": "cat.png\ncat-2.png\nmy_photo_1.jpg\nотказ"
     },
     {
      "input": "3\n../../etc/shell.php.pdf\nC:\\Users\\vera\\отчёт.pdf\nREADME",
      "expected": "shell_php.pdf\nfile.pdf\nотказ"
     },
     {
      "input": "3\na.pdf\na.pdf\na.pdf",
      "expected": "a.pdf\na-2.pdf\na-3.pdf"
     }
    ]
   },
   {
    "q": "Расширение файла легко подделать, поэтому проверьте содержимое. У многих форматов первые байты всегда одинаковы, это называют сигнатурой.\n\nСигнатуры: png — 89 50 4e 47 0d 0a 1a 0a; jpg и jpeg — ff d8 ff; gif — 47 49 46 38; pdf — 25 50 44 46 2d.\n\nВходные данные:\nВ первой строке — целое число m (от 1 до 1000000), наибольший размер файла в байтах.\nВо второй строке — целое число n (от 1 до 50). Далее n строк вида «имя размер байты»: имя без пробелов и с расширением, размер в байтах, первые байты файла в шестнадцатеричной записи без пробелов (чётное число знаков, буквы любые).\n\nВыходные данные:\nn строк: «413» — размер больше m; «400 тип» — расширение незнакомо; «400 содержимое» — первые байты не начинаются с нужной сигнатуры; «201» — всё хорошо. Проверки идут в этом порядке.",
    "lang": "python",
    "starter": "",
    "solution": "SIGNS = {\n    \"png\": bytes.fromhex(\"89504e470d0a1a0a\"),\n    \"jpg\": bytes.fromhex(\"ffd8ff\"),\n    \"jpeg\": bytes.fromhex(\"ffd8ff\"),\n    \"gif\": b\"GIF8\",\n    \"pdf\": b\"%PDF-\",\n}\nlimit = int(input())\nfor _ in range(int(input())):\n    name, size, head = input().split()\n    sign = SIGNS.get(name.rpartition(\".\")[2].lower())\n    if int(size) > limit:\n        print(413)\n    elif sign is None:\n        print(\"400 тип\")\n    elif not bytes.fromhex(head).startswith(sign):\n        print(\"400 содержимое\")\n    else:\n        print(201)",
    "method": "Метод bytes.fromhex превращает запись в байты, а startswith сравнивает начало. Размер проверяем первым: большой файл не стоит даже читать. Совпавшая сигнатура ещё не гарантирует безопасность, но отсекает программы, переименованные в картинку. Хорошая практика — заново сохранить картинку графической библиотекой.",
    "tests": [
     {
      "input": "5000\n3\ncat.png 1200 89504E470D0A1A0A0000\nrun.png 900 4d5a9000\nbig.jpg 9000 ffd8ffe0",
      "expected": "201\n400 содержимое\n413"
     },
     {
      "input": "100\n2\ndoc.PDF 100 255044462d312e37\npage.html 50 3c68746d6c3e",
      "expected": "201\n400 тип"
     },
     {
      "input": "10\n1\na.gif 11 4749463839",
      "expected": "413"
     }
    ]
   },
   {
    "q": "Соберите всё вместе: модель страницы подписки с проверкой, перенаправлением и сообщением.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n запросов:\nGET /subscribe\nPOST /subscribe данные формы (например email=a%40b.ru, могут отсутствовать)\n\nПравила. Почта: берётся поле email, убираются пробелы по краям, буквы приводятся к нижнему регистру. Она верна, если соответствует шаблону «непустая часть, знак @, непустая часть, точка, непустая часть», без пробелов и ровно с одним знаком @. Повторно подписать адрес нельзя.\n\nВыходные данные:\nНа каждый POST — одна строка: «400 неверная почта», «400 уже подписан» или «303 /subscribe». После успеха запоминается сообщение «Подписан: адрес».\nНа каждый GET — одна строка: «200 форма», а если есть непоказанное сообщение — «200 форма + текст сообщения». Если сообщений несколько, показываются все через « + ». После показа они исчезают.",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom urllib.parse import parse_qs\n\nemails = set()\nflashes = []\n\ndef subscribe(body):\n    email = parse_qs(body).get(\"email\", [\"\"])[0].strip().lower()\n    if not re.fullmatch(r\"[^@\\s]+@[^@\\s]+\\.[^@\\s]+\", email):\n        return \"400 неверная почта\"\n    if email in emails:\n        return \"400 уже подписан\"\n    emails.add(email)\n    flashes.append(f\"Подписан: {email}\")\n    return \"303 /subscribe\"\n\ndef show_form():\n    text = \" + \".join([\"200 форма\", *flashes])\n    flashes.clear()\n    return text\n\nfor _ in range(int(input())):\n    method, _, body = input().partition(\" /subscribe\")\n    print(show_form() if method == \"GET\" else subscribe(body.strip()))",
    "method": "Здесь весь путь формы: очистка, проверка, сохранение, сообщение, перенаправление. Адрес приводим к одному виду до поиска в множестве, иначе A@B.RU и a@b.ru окажутся разными людьми. Ошибка отвечает кодом 400 без перенаправления, а сообщение ждёт ближайшего GET.",
    "tests": [
     {
      "input": "4\nGET /subscribe\nPOST /subscribe email=Vera%40Mail.ru\nGET /subscribe\nGET /subscribe",
      "expected": "200 форма\n303 /subscribe\n200 форма + Подписан: vera@mail.ru\n200 форма"
     },
     {
      "input": "4\nPOST /subscribe email=a%40b.ru\nPOST /subscribe email=+A%40B.RU+\nPOST /subscribe email=c%40d.ru\nGET /subscribe",
      "expected": "303 /subscribe\n400 уже подписан\n303 /subscribe\n200 форма + Подписан: a@b.ru + Подписан: c@d.ru"
     },
     {
      "input": "3\nPOST /subscribe email=vera\nPOST /subscribe\nPOST /subscribe email=a%40%40b.ru",
      "expected": "400 неверная почта\n400 неверная почта\n400 неверная почта"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Как построить адрес файла static/css/site.css?",
    "o": [
     "url_for(\"css/site.css\", folder=\"static\")",
     "render_template(\"static/css/site.css\")",
     "url_for(\"static\", filename=\"css/site.css\")",
     "url_for(\"site.css\", type=\"stylesheet\")"
    ],
    "a": 2,
    "e": "Имя встроенного маршрута — static, путь внутри папки передают в filename."
   },
   {
    "q": "Поле формы заполнено, но его нет в request.form. Вероятная причина?",
    "o": [
     "У поля нет атрибута name",
     "У поля нет атрибута id",
     "У поля нет подписи label",
     "У поля слишком длинное значение"
    ],
    "a": 0,
    "e": "Браузер отправляет только поля с name. Атрибут id на отправку не влияет."
   },
   {
    "q": "Достаточно ли атрибута required, чтобы поле было заполнено?",
    "o": [
     "Да, браузер не отправит пустое поле",
     "Нет, сервер обязан проверить сам",
     "Да, если форма отправляется методом post",
     "Нет, нужен ещё атрибут checked"
    ],
    "a": 1,
    "e": "Атрибуты HTML можно удалить, а запрос — послать без формы. Это удобство, а не защита."
   },
   {
    "q": "Флажок agree не отмечен. Что придёт на сервер?",
    "o": [
     "Значение off",
     "Пустая строка",
     "Ничего, поля agree не будет",
     "Значение False"
    ],
    "a": 2,
    "e": "Поэтому проверяют наличие: \"agree\" in request.form."
   },
   {
    "q": "Зачем после успешного POST делают перенаправление?",
    "o": [
     "Чтобы скрыть адрес страницы от посетителя",
     "Чтобы браузер сохранил пароль пользователя",
     "Чтобы обновление страницы не отправило форму снова",
     "Чтобы ответ пришёл без заголовков"
    ],
    "a": 2,
    "e": "Последним запросом браузера становится GET, и его можно повторять сколько угодно."
   },
   {
    "q": "В форме нашлась ошибка. Что лучше ответить?",
    "o": [
     "Перенаправление на главную страницу",
     "Пустую форму без объяснений",
     "Ту же форму с сообщениями и введёнными значениями",
     "Страницу с кодом 500"
    ],
    "a": 2,
    "e": "Посетитель видит, что исправить, и не заполняет всё заново."
   },
   {
    "q": "Сколько раз покажется сообщение, созданное через flash?",
    "o": [
     "На каждой странице до закрытия браузера",
     "Один раз: чтение его удаляет",
     "Ровно три раза подряд",
     "Пока не истечёт одна минута"
    ],
    "a": 1,
    "e": "get_flashed_messages убирает сообщения из сессии."
   },
   {
    "q": "Форма с файлом отправлена, но request.files пуст. Чего не хватает форме?",
    "o": [
     "accept=\"image/*\"",
     "enctype=\"multipart/form-data\"",
     "method=\"get\"",
     "autocomplete=\"file\""
    ],
    "a": 1,
    "e": "Без этого атрибута браузер отправляет только имя файла, а не содержимое."
   },
   {
    "q": "Как правильно ограничить виды загружаемых файлов?",
    "o": [
     "Запретить только расширение .exe",
     "Проверить, что имя файла короткое",
     "Положиться на атрибут accept в форме",
     "Разрешить несколько нужных расширений"
    ],
    "a": 3,
    "e": "Список запретов всегда неполный, а accept работает только в браузере."
   },
   {
    "q": "Что сделает Flask, если запрос больше MAX_CONTENT_LENGTH?",
    "o": [
     "Обрежет файл до нужного размера",
     "Ответит кодом 413",
     "Сожмёт файл перед сохранением",
     "Сохранит файл и запишет предупреждение"
    ],
    "a": 1,
    "e": "Код 413 означает, что тело запроса слишком велико. Память и диск сервера остаются в безопасности."
   }
  ]
 },
 {
  "id": "fl-2-1",
  "body": "## Зачем нужна ещё одна библиотека\nВ прошлом уроке мы проверяли форму вручную: брали значения из `request.form`, собирали словарь ошибок, подставляли введённое обратно. Для двух полей это нормально. Но форм на сайте десять, в каждой по восемь полей, и код повторяется снова и снова. К тому же мы ещё не защитились от одной атаки, о которой поговорим ниже.\n\nРасширение **Flask-WTF** берёт это на себя:\n- форма описывается классом Python, поля — его атрибуты;\n- проверки уже готовы: длина, почта, диапазон, совпадение паролей;\n- введённое и ошибки хранятся в самой форме;\n- защита от поддельных запросов (CSRF) включена сразу.\n\nВнутри работает библиотека **WTForms**: поля и проверки берут из `wtforms`, а базовый класс `FlaskForm` — из `flask_wtf`. Установка:\n```bash\npip install Flask-WTF email-validator\n```\nВторой пакет нужен только для проверки почты.\n\n## Flask-WTF: первая форма\n```python\nfrom flask import Flask\nfrom flask_wtf import FlaskForm\nfrom wtforms import StringField, SubmitField\nfrom wtforms.validators import DataRequired\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = \"dev-only\"       # без ключа форма не создастся\n\nclass NameForm(FlaskForm):\n    name = StringField(\"Ваше имя\", validators=[DataRequired()])\n    submit = SubmitField(\"Отправить\")\n\nwith app.test_request_context():\n    form = NameForm()\n    print(form.name.label)\n    # <label for=\"name\">Ваше имя</label>\n    print(form.name(size=20))\n    # <input id=\"name\" name=\"name\" required size=\"20\" type=\"text\" value=\"\">\n    print(form.submit())\n    # <input id=\"submit\" name=\"submit\" type=\"submit\" value=\"Отправить\">\n```\nПоле умеет нарисовать себя само: `form.name.label` — это подпись, `form.name()` — тег `input`. Имя атрибута стало и `id`, и `name`. В скобках можно добавить любые атрибуты HTML. Слово `class` в Python занято, поэтому пишут `class_`: `form.name(class_=\"big\")`.\n\nВиды полей:\n- `StringField`, `TextAreaField`, `PasswordField`, `EmailField` — текст;\n- `IntegerField`, `DecimalField`, `DateField` — сразу превращают строку в число или дату;\n- `BooleanField` — флажок, значение `True` или `False`;\n- `SelectField` — список, варианты передают парами: `choices=[(\"ru\", \"Россия\"), (\"kz\", \"Казахстан\")]`;\n- `SubmitField` — кнопка.\n\n## Форма на странице\nГлавный метод — `validate_on_submit()`. Он отвечает `True`, только если форму **отправили** и все проверки **прошли**.\n```python\nfrom flask import Flask, redirect, render_template_string, url_for\nfrom flask_wtf import FlaskForm\nfrom wtforms import IntegerField, StringField, SubmitField\nfrom wtforms.validators import DataRequired, InputRequired, NumberRange\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = \"dev-only\"\napp.config[\"WTF_CSRF_ENABLED\"] = False      # только для примера, объясним ниже\n\nclass JoinForm(FlaskForm):\n    name = StringField(\"Имя\", validators=[DataRequired(\"Введите имя\")])\n    age = IntegerField(\"Возраст\", validators=[InputRequired(\"Введите возраст\"),\n                                              NumberRange(14, 120, \"Возраст от 14 до 120\")])\n    submit = SubmitField(\"Вступить\")\n\nPAGE = \"\"\"<form method=\"post\">\n{{ form.hidden_tag() }}\n{{ form.name.label }} {{ form.name() }}\n{{ form.age.label }} {{ form.age() }}\n{{ form.submit() }}\n</form>\"\"\"\nmembers = []\n\n@app.route(\"/join\", methods=[\"GET\", \"POST\"])\ndef join():\n    form = JoinForm()                       # данные запроса берёт сама\n    if form.validate_on_submit():\n        members.append((form.name.data, form.age.data))\n        return redirect(url_for(\"join\"))\n    return render_template_string(PAGE, form=form), 400 if form.errors else 200\n\nclient = app.test_client()\nprint(client.get(\"/join\").status_code)                                          # 200\nprint(client.post(\"/join\", data={\"name\": \"Вера\", \"age\": \"20\"}).status_code)     # 302\nprint(members)                                                                  # [('Вера', 20)]\nprint(client.post(\"/join\", data={\"name\": \"Вера\", \"age\": \"5\"}).status_code)      # 400\n```\nПосмотрите, что исчезло из кода: разбор `request.form`, перевод возраста в число, подстановка старых значений. Готовое значение лежит в `form.age.data`, и это уже число.\n\nПри первом открытии (`GET`) метод `validate_on_submit` возвращает `False`, ничего не проверяя. Поэтому одна функция и показывает форму, и принимает её.\n\n> В настоящем проекте формы складывают в отдельный файл `forms.py`, а страницу — в папку `templates`.\n\n## Валидаторы\n**Валидатор** — это проверка одного поля. Их передают списком и выполняют по порядку. Самые нужные:\n- `DataRequired()` — значение есть и не «пустое». Строка из одних пробелов не пройдёт;\n- `InputRequired()` — поле просто прислали непустым;\n- `Optional()` — пустое поле разрешено, и остальные проверки для него не нужны;\n- `Length(min=3, max=20)` — длина текста;\n- `NumberRange(min=1, max=10)` — диапазон числа;\n- `Email()` — похоже на адрес почты;\n- `EqualTo(\"password\")` — совпадает с другим полем;\n- `Regexp(r\"^[a-z]+$\")` — подходит под регулярное выражение;\n- `AnyOf([...])`, `NoneOf([...])` — есть в списке или нет в нём.\n\nПервые аргументы — правило, а последний, `message`, — текст ошибки. Без него сообщение будет на английском.\n```python\nfrom flask import Flask\nfrom flask_wtf import FlaskForm\nfrom wtforms import EmailField, PasswordField, StringField\nfrom wtforms.validators import DataRequired, Email, EqualTo, Length, Optional\n\napp = Flask(__name__)\napp.config.update(SECRET_KEY=\"dev-only\", WTF_CSRF_ENABLED=False)\n\nclass RegisterForm(FlaskForm):\n    login = StringField(\"Логин\", validators=[DataRequired(\"Введите логин\"), Length(3, 20, \"От 3 до 20 символов\")])\n    email = EmailField(\"Почта\", validators=[DataRequired(\"Введите почту\"), Email(\"Неверная почта\")])\n    city = StringField(\"Город\", validators=[Optional(), Length(min=2, message=\"Слишком коротко\")])\n    password = PasswordField(\"Пароль\", validators=[DataRequired(\"Введите пароль\"), Length(min=8, message=\"Не меньше 8 символов\")])\n    repeat = PasswordField(\"Ещё раз\", validators=[EqualTo(\"password\", \"Пароли не совпадают\")])\n\ndef check(**data):\n    with app.test_request_context(method=\"POST\", data=data):\n        form = RegisterForm()\n        form.validate_on_submit()\n        return form.errors\n\nprint(check(login=\"vera\", email=\"vera@mail.com\", password=\"longsecret\", repeat=\"longsecret\"))    # {}\nerrors = check(login=\"v\", email=\"vera\", password=\"123\", repeat=\"321\")\nfor name, texts in errors.items():\n    print(name, texts)\n# login ['От 3 до 20 символов']\n# email ['Неверная почта']\n# password ['Не меньше 8 символов']\n# repeat ['Пароли не совпадают']\nprint(check(login=\"  \", email=\"vera@mail.com\", password=\"longsecret\", repeat=\"longsecret\"))\n# {'login': ['Введите логин']}\n```\nКаждому полю соответствует **список** ошибок: проверок несколько, и не пройти могут сразу две. Но для логина из пробелов ошибка одна, хотя и длина неправильная. Валидатор `DataRequired` **останавливает цепочку**: если поля нет, проверять длину бессмысленно. Поэтому его ставят первым.\n\n### Ловушка с нулём\n`DataRequired` смотрит на готовое значение, а число `0` в Python ложно. Значит, количество «0» он посчитает пустым и выдаст ошибку! Для чисел берите `InputRequired`: он смотрит на то, что прислал посетитель, а там строка `\"0\"`.\n\nЕщё одна тонкость: `Length` и `NumberRange` добавляют в тег атрибуты `minlength` и `max`, а `DataRequired` — `required`. Браузер подскажет посетителю сразу. Но вы помните: настоящая проверка — на сервере.\n\n## Вывод ошибок\nОшибки поля лежат в `form.имя.errors`. Удобно показать их сразу под полем:\n```html\n<p>\n  {{ form.login.label }} {{ form.login() }}\n  {% for error in form.login.errors %}\n    <span class=\"error\">{{ error }}</span>\n  {% endfor %}\n</p>\n```\nЧтобы не повторять это для каждого поля, напишите макрос — функцию внутри шаблона, вы видели её в уроке о Jinja2:\n```html\n{% macro show(field) %}\n<p>{{ field.label }} {{ field() }}\n{% for error in field.errors %}<span class=\"error\">{{ error }}</span>{% endfor %}</p>\n{% endmacro %}\n\n{{ show(form.login) }}\n{{ show(form.email) }}\n```\nВведённые значения остаются в полях сами, ничего подставлять не нужно. Исключение — `PasswordField`: пароль обратно не показывается, и это правильно.\n\n## CSRF: чужая форма от вашего имени\nПредставьте: Вера вошла на сайт банка и в соседней вкладке открыла страницу с котиками. А на ней спрятано вот что:\n```html\n<form action=\"https://bank.example/transfer\" method=\"post\">\n  <input type=\"hidden\" name=\"to\" value=\"вор\">\n  <input type=\"hidden\" name=\"sum\" value=\"10000\">\n</form>\n<script>document.forms[0].submit()</script>\n```\nФорма отправится сама. Браузер может приложить к запросу cookie банка, и банк увидит: пришла Вера, она просит перевод. Это **CSRF** — Cross-Site Request Forgery, подделка межсайтового запроса. Пароль вору не понадобился.\n\nЗащита основана на одном факте: чужая страница может **отправить** запрос, но не может **прочитать** вашу. Поэтому сервер кладёт в каждую форму секрет — **CSRF-токен** — и требует его обратно. На странице с котиками этого секрета нет.\n\nFlask-WTF делает так:\n- придумывает случайную строку и запоминает её в сессии посетителя;\n- подписывает её ключом `SECRET_KEY` вместе со временем и кладёт в скрытое поле `csrf_token`;\n- при отправке проверяет подпись, срок (по умолчанию 3600 секунд) и совпадение с сессией.\n\nТокен печатает `{{ form.hidden_tag() }}`. Без этой строки форма перестанет отправляться с ошибкой «The CSRF token is missing.»\n```python\nimport re\nfrom flask import Flask, render_template_string\nfrom flask_wtf import FlaskForm\nfrom wtforms import IntegerField\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = \"dev-only\"\n\nclass TransferForm(FlaskForm):\n    amount = IntegerField(\"Сумма\")\n\n@app.route(\"/transfer\", methods=[\"GET\", \"POST\"])\ndef transfer():\n    form = TransferForm()\n    if form.validate_on_submit():\n        return \"Переведено\"\n    return render_template_string(\"{{ form.hidden_tag() }}\", form=form) + str(form.errors)\n\nclient = app.test_client()\npage = client.get(\"/transfer\").text\ntoken = re.search(r'value=\"(.+?)\"', page)[1]\nprint(client.post(\"/transfer\", data={\"amount\": 5, \"csrf_token\": token}).text)       # Переведено\nprint(\"The CSRF token is missing.\" in client.post(\"/transfer\", data={\"amount\": 5}).text)    # True\n```\n\n### Защита всего сайта\nФорма без `FlaskForm`, например одна кнопка «Удалить», остаётся без защиты. `CSRFProtect` проверяет **все** запросы `POST`, `PUT`, `PATCH` и `DELETE`:\n```python\nfrom flask import Flask\nfrom flask_wtf.csrf import CSRFError, CSRFProtect\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = \"dev-only\"\ncsrf = CSRFProtect(app)\n\n@app.post(\"/posts/<int:post_id>/delete\")\ndef delete_post(post_id):\n    return \"Удалено\"\n\n@app.post(\"/hook\")\n@csrf.exempt                                # исключение для этого адреса\ndef hook():\n    return \"Принято\"\n\n@app.errorhandler(CSRFError)\ndef csrf_error(error):\n    return f\"Форма устарела, обновите страницу: {error.description}\", 400\n\nclient = app.test_client()\nprint(client.post(\"/posts/1/delete\").text)\n# Форма устарела, обновите страницу: The CSRF token is missing.\nprint(client.post(\"/hook\").text)            # Принято\n```\nВ простой форме токен пишут сами:\n```html\n<form method=\"post\" action=\"{{ url_for('delete_post', post_id=post.id) }}\">\n  <input type=\"hidden\" name=\"csrf_token\" value=\"{{ csrf_token() }}\">\n  <button>Удалить</button>\n</form>\n```\nЗапросы из JavaScript передают токен в заголовке `X-CSRFToken`. Исключение `exempt` делают только там, где браузер и cookie ни при чём: например, адрес вызывает платёжная система, и запрос проверяется её подписью.\n\nВажное следствие: **запрос GET не должен ничего менять**. Его токеном не защищают. Если `/posts/1/delete` сработает по простой ссылке, вся защита бесполезна.\n\n## Свой валидатор\nГотовых проверок хватает не всегда. Свой валидатор сообщает о беде исключением `ValidationError`. Есть два способа.\n\n**Метод формы** с именем `validate_<поле>`. Flask-WTF находит его сам. Годится для проверки, которая нужна в одной форме.\n\n**Отдельная функция** с аргументами `form, field`. Её можно добавлять в любой список `validators`. А если нужна настройка, пишут функцию, которая возвращает валидатор:\n```python\nfrom flask import Flask\nfrom flask_wtf import FlaskForm\nfrom wtforms import StringField\nfrom wtforms.validators import DataRequired, ValidationError\n\napp = Flask(__name__)\napp.config.update(SECRET_KEY=\"dev-only\", WTF_CSRF_ENABLED=False)\ntaken = {\"admin\", \"vera\"}\n\ndef max_words(limit):\n    def check(form, field):\n        count = len(field.data.split())\n        if count > limit:\n            raise ValidationError(f\"Слов: {count}, можно не больше {limit}\")\n    return check\n\nclass ProfileForm(FlaskForm):\n    login = StringField(\"Логин\", filters=[lambda text: text.strip().lower() if text else text],\n                        validators=[DataRequired(\"Введите логин\")])\n    about = StringField(\"О себе\", validators=[max_words(3)])\n\n    def validate_login(self, field):\n        if field.data in taken:\n            raise ValidationError(\"Логин уже занят\")\n\nwith app.test_request_context(method=\"POST\", data={\"login\": \" Vera \", \"about\": \"люблю котов и чай\"}):\n    form = ProfileForm()\n    print(form.validate_on_submit())        # False\n    print(form.login.data)                  # vera\n    print(form.errors)\n    # {'login': ['Логин уже занят'], 'about': ['Слов: 4, можно не больше 3']}\n```\nПараметр `filters` — функции, которые чистят значение **до** проверок. Здесь они убрали пробелы и большие буквы, иначе ` Vera ` прошла бы как новый логин. При первом показе формы значение равно `None`, поэтому фильтр его не трогает.\n\nВ настоящем приложении `validate_login` ищет логин в базе. Но и в самой базе логин делают уникальным: два человека могут отправить форму одновременно.\n\n## Форма для изменения данных\nЧтобы открыть форму уже заполненной, передайте объект: `form = ProfileForm(obj=user)`. Поля возьмут значения из атрибутов с теми же именами. А `form.populate_obj(user)` после проверки запишет данные обратно. Записываются только поля формы, поэтому лишнее поле `is_admin` из поддельного запроса никуда не попадёт.\n\n## Типичные ошибки\n- Забыт `SECRET_KEY` — ошибка «A secret key is required to use CSRF.»\n- В шаблоне нет `form.hidden_tag()`: форма «не отправляется», а причина видна только в `form.errors`.\n- Написано `form.validate_on_submit` без скобок: метод не вызван, условие всегда истинно.\n- В маршруте забыли `methods=[\"GET\", \"POST\"]` — ответ 405.\n- Защиту CSRF выключили «чтобы заработало». Настройка `WTF_CSRF_ENABLED = False` допустима только в тестах.\n\n## Итоги\n- Форма — класс-наследник `FlaskForm`, значение поля лежит в `.data`, ошибки — в `.errors`.\n- `validate_on_submit()` верен, когда форма отправлена и правильна.\n- `DataRequired` ставят первым, для чисел берут `InputRequired`.\n- CSRF-токен доказывает, что форму открыли на вашем сайте. Его печатает `hidden_tag()`, а весь сайт защищает `CSRFProtect`.\n- Свой валидатор — метод `validate_поле` или функция с `ValidationError`.",
  "tasks": [
   {
    "q": "Повторите работу цепочки из двух валидаторов: DataRequired и Length(2, 10).\n\nDataRequired не пропускает пустую строку и строку из одних пробелов. Если он сработал, длина уже не проверяется. Length считает все символы, включая пробелы по краям.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк — значения поля, каждое может быть пустым.\n\nВыходные данные:\nДля каждого значения — одна строка: «пусто», «неверная длина» или «верно».",
    "lang": "python",
    "starter": "",
    "solution": "def check(value):\n    if not value.strip():\n        return \"пусто\"\n    if not 2 <= len(value) <= 10:\n        return \"неверная длина\"\n    return \"верно\"\n\nfor _ in range(int(input())):\n    print(check(input()))",
    "method": "Порядок проверок — это порядок в списке validators. Первая неудача заканчивает работу через return: так же DataRequired останавливает цепочку. Для проверки на пустоту пробелы убираем, а длину считаем у исходного значения.",
    "tests": [
     {
      "input": "4\nВера\n\nЯ\nКонстантинополь",
      "expected": "верно\nпусто\nневерная длина\nневерная длина"
     },
     {
      "input": "2\nЯн\nАлександра",
      "expected": "верно\nверно"
     },
     {
      "input": "2\n   \n Я",
      "expected": "пусто\nверно"
     }
    ]
   },
   {
    "q": "Опишите форму обратной связи классом Flask-WTF.\n\nЧто нужно написать:\nНужные строки импорта и класс FeedbackForm — наследник FlaskForm. Поля:\nemail — EmailField с подписью Почта, проверки DataRequired и Email;\nmessage — TextAreaField с подписью Сообщение, проверки DataRequired и Length с наибольшей длиной 500;\nsubmit — SubmitField с подписью Отправить.",
    "lang": "text",
    "starter": "from flask_wtf import FlaskForm\n\nclass FeedbackForm(FlaskForm):\n    pass",
    "solution": "from flask_wtf import FlaskForm\nfrom wtforms import EmailField, SubmitField, TextAreaField\nfrom wtforms.validators import DataRequired, Email, Length\n\nclass FeedbackForm(FlaskForm):\n    email = EmailField(\"Почта\", validators=[DataRequired(), Email()])\n    message = TextAreaField(\"Сообщение\", validators=[DataRequired(), Length(max=500)])\n    submit = SubmitField(\"Отправить\")",
    "method": "Базовый класс берут из flask_wtf, поля — из wtforms, проверки — из wtforms.validators. Валидаторы — это объекты, поэтому после имени стоят скобки. DataRequired идёт первым: он остановит цепочку для пустого поля.",
    "tests": [
     {
      "check": "(t => [\"EmailField\", \"TextAreaField\", \"SubmitField\"].every(n => new RegExp(\"from wtforms(\\\\.fields)? import [^#]*\\\\b\" + n + \"\\\\b\").test(t)) && [\"DataRequired\", \"Email\", \"Length\"].every(n => new RegExp(\"from wtforms\\\\.validators import [^#]*\\\\b\" + n + \"\\\\b\").test(t)))(code)",
      "label": "Импортированы поля и валидаторы"
     },
     {
      "check": "(t => /class FeedbackForm\\(\\s*FlaskForm\\s*\\)\\s*:/.test(t) && /\\bemail\\s*=\\s*EmailField\\(\\s*(label\\s*=\\s*)?[\"']Почта[\"']\\s*,\\s*(validators\\s*=\\s*)?[\\[(]\\s*DataRequired\\([^)]*\\)\\s*,\\s*Email\\([^)]*\\)\\s*,?\\s*[\\])]\\s*,?\\s*\\)/.test(t))(lines.join(\" \"))",
      "label": "Класс с полем email"
     },
     {
      "check": "(t => /\\bmessage\\s*=\\s*TextAreaField\\(\\s*(label\\s*=\\s*)?[\"']Сообщение[\"']\\s*,\\s*(validators\\s*=\\s*)?[\\[(]\\s*DataRequired\\([^)]*\\)\\s*,\\s*Length\\(\\s*((min\\s*=\\s*)?\\d\\s*,\\s*)?max\\s*=\\s*500\\b[^)]*\\)\\s*,?\\s*[\\])]\\s*,?\\s*\\)/.test(t) && /\\bsubmit\\s*=\\s*SubmitField\\(\\s*(label\\s*=\\s*)?[\"']Отправить[\"']\\s*\\)/.test(t))(lines.join(\" \"))",
      "label": "Поле message с пределом длины и кнопка"
     }
    ]
   },
   {
    "q": "Покажите разницу между DataRequired и InputRequired для числового поля.\n\nСначала поле превращает строку в целое число; если это не число, значение равно None. DataRequired проверяет готовое значение: None и 0 он считает пустыми. InputRequired проверяет присланную строку: она не должна быть пустой или состоять из пробелов.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк, каждая может быть пустой.\n\nВыходные данные:\nДля каждой строки — «DataRequired: да, InputRequired: нет», где «да» значит, что проверка пройдена.",
    "lang": "python",
    "starter": "",
    "solution": "def to_int(text):\n    try:\n        return int(text)\n    except ValueError:\n        return None\n\ndef word(ok):\n    return \"да\" if ok else \"нет\"\n\nfor _ in range(int(input())):\n    raw = input()\n    data = to_int(raw)\n    print(f\"DataRequired: {word(data)}, InputRequired: {word(raw.strip())}\")",
    "method": "Самый важный случай — ноль. Посетитель его ввёл, но готовое значение ложно. Поэтому для чисел выбирают InputRequired. Обратный случай — слово abc: его прислали, но числа не получилось; сообщение об этом даёт уже само поле IntegerField.",
    "tests": [
     {
      "input": "3\n5\n\n0",
      "expected": "DataRequired: да, InputRequired: да\nDataRequired: нет, InputRequired: нет\nDataRequired: нет, InputRequired: да"
     },
     {
      "input": "2\nabc\n-3",
      "expected": "DataRequired: нет, InputRequired: да\nDataRequired: да, InputRequired: да"
     },
     {
      "input": "2\n  \n12",
      "expected": "DataRequired: нет, InputRequired: нет\nDataRequired: да, InputRequired: да"
     }
    ]
   },
   {
    "q": "Напишите страницу, которая показывает форму и принимает её. Форма FeedbackForm, шаблон feedback.html, функции save_feedback и thanks уже есть, объект app и импорты тоже.\n\nЧто нужно написать:\nФункцию feedback для адреса /feedback и методов GET и POST. Она создаёт форму. Если форма отправлена и правильна, вызывает save_feedback(form.message.data) и перенаправляет на функцию thanks. Иначе возвращает шаблон feedback.html и передаёт в него форму под именем form.",
    "lang": "text",
    "starter": "@app.route(\"/feedback\")\ndef feedback():\n    form = FeedbackForm()\n    return render_template(\"feedback.html\")",
    "solution": "@app.route(\"/feedback\", methods=[\"GET\", \"POST\"])\ndef feedback():\n    form = FeedbackForm()\n    if form.validate_on_submit():\n        save_feedback(form.message.data)\n        return redirect(url_for(\"thanks\"))\n    return render_template(\"feedback.html\", form=form)",
    "method": "Метод validate_on_submit ложен и при первом открытии, и при ошибках. В обоих случаях функция доходит до последней строки и показывает форму: во второй раз уже с введёнными значениями и сообщениями. После успеха — перенаправление, чтобы обновление страницы не отправило сообщение ещё раз.",
    "tests": [
     {
      "check": "has(/@app\\.route\\(\\s*[\"']\\/feedback[\"']\\s*,\\s*methods\\s*=\\s*[\\[({]\\s*([\"']GET[\"']\\s*,\\s*[\"']POST[\"']|[\"']POST[\"']\\s*,\\s*[\"']GET[\"'])\\s*,?\\s*[\\])}]\\s*\\)\\s*\\n+def feedback\\(\\s*\\)/)",
      "label": "Маршрут принимает GET и POST"
     },
     {
      "check": "(t => /form\\s*=\\s*FeedbackForm\\(\\s*\\)\\s*if form\\.validate_on_submit\\(\\s*\\)\\s*:\\s*save_feedback\\(\\s*form\\.message\\.data\\s*\\)\\s*return redirect\\(\\s*url_for\\(\\s*[\"']thanks[\"']\\s*\\)\\s*(,\\s*(code\\s*=\\s*)?30[23]\\s*)?\\)/.test(t))(lines.join(\" \"))",
      "label": "Сохранение только после проверки"
     },
     {
      "check": "has(/^return render_template\\(\\s*[\"']feedback\\.html[\"']\\s*,\\s*form\\s*=\\s*form\\s*,?\\s*\\)/m) && has(/validate_on_submit\\(\\s*\\)[\\s\\S]*render_template/)",
      "label": "Форма передана в шаблон"
     }
    ]
   },
   {
    "q": "Напишите HTML, который должна вернуть страница удаления статьи номер 7. Форма защищена от CSRF.\n\nЧто должно быть на странице:\n— форма form с методом post и адресом action /posts/7/delete;\n— внутри неё скрытое поле input с именем csrf_token и значением abc.123;\n— внутри неё кнопка отправки button с текстом Удалить;\n— на странице нет ссылки a, которая ведёт на адрес удаления.",
    "lang": "html",
    "starter": "<a href=\"/posts/7/delete\">Удалить</a>",
    "solution": "<form method=\"post\" action=\"/posts/7/delete\">\n  <input type=\"hidden\" name=\"csrf_token\" value=\"abc.123\">\n  <button>Удалить</button>\n</form>",
    "method": "Ссылка отправляет запрос GET, а он не должен ничего менять: такую ссылку можно спрятать в картинке на чужом сайте. Поэтому удаление — это форма с методом post. В шаблоне вместо abc.123 стоит вызов csrf_token().",
    "tests": [
     {
      "check": "doc.querySelector(\"form\") !== null && doc.querySelector(\"form\").method === \"post\" && doc.querySelector(\"form\").getAttribute(\"action\") === \"/posts/7/delete\"",
      "label": "Форма POST на адрес удаления"
     },
     {
      "check": "doc.querySelector(\"form input[type=hidden][name=csrf_token]\") !== null && doc.querySelector(\"form input[name=csrf_token]\").getAttribute(\"value\") === \"abc.123\"",
      "label": "Внутри формы скрытый токен"
     },
     {
      "check": "doc.querySelector(\"form button:not([type=button]):not([type=reset])\") !== null && doc.querySelector(\"form button\").textContent.trim() === \"Удалить\" && doc.querySelector(\"a[href*=delete]\") === null",
      "label": "Кнопка внутри формы, ссылки на удаление нет"
     }
    ]
   },
   {
    "q": "Проверьте форму смены пароля. Правила:\nold — не пустое: «введите старый пароль»;\nnew — не короче 8 символов: «минимум 8 символов»; хотя бы одна цифра: «нужна цифра»; не равно old: «пароль не изменился»;\nrepeat — равно new: «пароли не совпадают».\nПроверяются все правила, одно поле может получить несколько ошибок.\n\nВходные данные:\nТри строки: old, new и repeat. Любая может быть пустой.\n\nВыходные данные:\nДля каждого поля с ошибками — строка «поле: ошибки», ошибки через «; » в порядке правил. Поля идут в порядке old, new, repeat. Если ошибок нет — «Пароль изменён».",
    "lang": "python",
    "starter": "",
    "solution": "old, new, repeat = input(), input(), input()\nrules = [\n    (\"old\", old != \"\", \"введите старый пароль\"),\n    (\"new\", len(new) >= 8, \"минимум 8 символов\"),\n    (\"new\", any(c.isdigit() for c in new), \"нужна цифра\"),\n    (\"new\", new != old, \"пароль не изменился\"),\n    (\"repeat\", repeat == new, \"пароли не совпадают\"),\n]\nerrors = {}\nfor field, ok, message in rules:\n    if not ok:\n        errors.setdefault(field, []).append(message)\nfor field, messages in errors.items():\n    print(f\"{field}: {'; '.join(messages)}\")\nif not errors:\n    print(\"Пароль изменён\")",
    "method": "Ошибки собираем в словарь списков: ровно так же устроен form.errors. Правила записаны таблицей, поэтому новое правило — это одна строка. Метод setdefault создаёт список при первой ошибке поля.",
    "tests": [
     {
      "input": "qwerty12\nlongpass77\nlongpass77",
      "expected": "Пароль изменён"
     },
     {
      "input": "cat\ncat\ndog",
      "expected": "new: минимум 8 символов; нужна цифра; пароль не изменился\nrepeat: пароли не совпадают"
     },
     {
      "input": "secret123\n\nsecret123",
      "expected": "new: минимум 8 символов; нужна цифра\nrepeat: пароли не совпадают"
     }
    ]
   },
   {
    "q": "Добавьте в форму свой валидатор. Логин admin запрещён в любом написании: Admin, ADMIN и так далее.\n\nЧто нужно написать:\nКласс LoginForm — наследник FlaskForm с полем login (StringField) и методом, который Flask-WTF вызовет для этого поля сам. Метод выбрасывает ValidationError с текстом Этот логин запрещён, если значение без учёта регистра равно admin.\nИмпорты уже есть.",
    "lang": "text",
    "starter": "class LoginForm(FlaskForm):\n    login = StringField(\"Логин\")",
    "solution": "class LoginForm(FlaskForm):\n    login = StringField(\"Логин\")\n\n    def validate_login(self, field):\n        if field.data.lower() == \"admin\":\n            raise ValidationError(\"Этот логин запрещён\")",
    "method": "Имя метода — не украшение: Flask-WTF ищет validate_ и имя поля. Опечатка в имени не вызовет ошибки, проверка просто не сработает. Исключение ValidationError превращается в сообщение поля, наружу оно не выйдет.",
    "tests": [
     {
      "check": "has(/^class LoginForm\\(\\s*FlaskForm\\s*\\)\\s*:/m) && has(/^login\\s*=\\s*StringField\\(/m)",
      "label": "Класс и поле login на месте"
     },
     {
      "check": "has(/^def validate_login\\(\\s*(?:self|form)\\s*,\\s*\\w+[^)]*\\)[^:\\n]*:/m)",
      "label": "Метод назван validate_login и принимает поле"
     },
     {
      "check": "(t => { const m = t.match(/def validate_login\\(\\s*(?:self|form)\\s*,\\s*(\\w+)/); if (!m) return false; const b = t.slice(m.index), f = \"(\" + m[1] + \"|(?:self|form)\\\\.login)\\\\.data\\\\b[^\\\\n]*\"; return (new RegExp(f + \"\\\\.(lower|casefold)\\\\(\\\\)\").test(b) && /[\"']admin[\"']/.test(b) || new RegExp(f + \"\\\\.upper\\\\(\\\\)\").test(b) && /[\"']ADMIN[\"']/.test(b)) && /raise (\\w+\\.)*ValidationError\\(\\s*(message\\s*=\\s*)?[\"']Этот логин запрещён[.!]?[\"']\\s*\\)/.test(b); })(lines.join(\"\\n\"))",
      "label": "Регистр не важен, выбрасывается ValidationError"
     }
    ]
   },
   {
    "q": "Создайте и проверьте подписанный CSRF-токен. Токен имеет вид «значение.подпись». Подпись — первые 12 символов шестнадцатеричной записи HMAC-SHA256 от значения с секретным ключом. Верный токен ещё и совпадает по значению с тем, что лежит в сессии.\n\nВходные данные:\nВ первой строке — секретный ключ. Во второй — значение из сессии (без точек). В третьей — целое число n (от 1 до 10). Далее n токенов, по одному в строке. Токен «свой» означает: подставьте правильный токен, который вы создали сами.\n\nВыходные данные:\nДля каждого токена одна строка:\n«неверный формат» — если в токене не ровно одна точка;\n«неверная подпись» — если подпись не подходит к значению;\n«чужая сессия» — подпись верна, но значение не из этой сессии;\n«верно» — всё сошлось.",
    "lang": "python",
    "starter": "import hashlib\nimport hmac\n\ndef sign(secret, value):\n    return hmac.new(secret.encode(), value.encode(), hashlib.sha256).hexdigest()[:12]",
    "solution": "import hashlib\nimport hmac\n\ndef sign(secret, value):\n    return hmac.new(secret.encode(), value.encode(), hashlib.sha256).hexdigest()[:12]\n\ndef check(token):\n    if token.count(\".\") != 1:\n        return \"неверный формат\"\n    value, signature = token.split(\".\")\n    if not hmac.compare_digest(signature.encode(), sign(secret, value).encode()):\n        return \"неверная подпись\"\n    return \"верно\" if value == session_value else \"чужая сессия\"\n\nsecret = input()\nsession_value = input()\nfor _ in range(int(input())):\n    token = input()\n    if token == \"свой\":\n        token = f\"{session_value}.{sign(secret, session_value)}\"\n    print(check(token))",
    "method": "Подпись доказывает, что токен выдал наш сервер. Но вор может открыть сайт сам и получить настоящий токен для своей сессии. Поэтому второе сравнение — с сессией — так же важно. Функция compare_digest сравнивает за одинаковое время и не подсказывает, сколько знаков угадано; строки переводим в байты, чтобы она приняла и русские буквы.",
    "tests": [
     {
      "input": "k1\naaa\n3\nсвой\naaa.000000000000\naaa",
      "expected": "верно\nневерная подпись\nневерный формат"
     },
     {
      "input": "k1\nbbb\n2\naaa.b73a01557ab4\nсвой",
      "expected": "чужая сессия\nверно"
     },
     {
      "input": "other\naaa\n2\naaa.b73a01557ab4\na.b.c",
      "expected": "неверная подпись\nневерный формат"
     }
    ]
   },
   {
    "q": "Напишите маленький аналог WTForms. Поле описано цепочкой валидаторов через пробел:\nrequired — после удаления пробелов значение не пустое, иначе «обязательное поле» и цепочка останавливается;\noptional — если значение пустое (после удаления пробелов), цепочка останавливается без ошибки;\nlen:a:b — длина от a до b, иначе «длина от a до b»;\nin:x,y,z — значение есть в списке, иначе «недопустимое значение»;\ndigits — только цифры 0–9 (хотя бы одна), иначе «только цифры».\nКроме required и optional, проверки цепочку не останавливают.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n пар строк: сначала цепочка, затем значение (может быть пустым).\n\nВыходные данные:\nДля каждого поля — строка с ошибками через «; » или «ок».",
    "lang": "python",
    "starter": "",
    "solution": "class StopValidation(Exception):\n    pass\n\ndef required(value):\n    if not value.strip():\n        raise StopValidation(\"обязательное поле\")\n\ndef optional(value):\n    if not value.strip():\n        raise StopValidation(\"\")\n\ndef length(low, high):\n    def check(value):\n        if not int(low) <= len(value) <= int(high):\n            raise ValueError(f\"длина от {low} до {high}\")\n    return check\n\ndef one_of(items):\n    def check(value):\n        if value not in items.split(\",\"):\n            raise ValueError(\"недопустимое значение\")\n    return check\n\ndef digits():\n    def check(value):\n        if not value or not set(value) <= set(\"0123456789\"):\n            raise ValueError(\"только цифры\")\n    return check\n\nFACTORIES = {\"required\": lambda: required, \"optional\": lambda: optional,\n             \"len\": length, \"in\": one_of, \"digits\": digits}\n\ndef validate(chain, value):\n    errors = []\n    for part in chain.split():\n        name, *args = part.split(\":\")\n        try:\n            FACTORIES[name](*args)(value)\n        except StopValidation as stop:\n            if str(stop):\n                errors.append(str(stop))\n            break\n        except ValueError as error:\n            errors.append(str(error))\n    return errors\n\nfor _ in range(int(input())):\n    chain, value = input(), input()\n    print(\"; \".join(validate(chain, value)) or \"ок\")",
    "method": "Каждый валидатор — функция, которая молчит или выбрасывает исключение. Проверки с настройками создаёт внешняя функция, внутренняя помнит её аргументы. Два вида исключений различают «запомнить ошибку и идти дальше» и «остановиться». В настоящей WTForms есть такой же класс StopValidation.",
    "tests": [
     {
      "input": "3\nrequired len:3:5\nВера\nrequired len:3:5\n  \ndigits len:5:5\n12a",
      "expected": "ок\nобязательное поле\nтолько цифры; длина от 5 до 5"
     },
     {
      "input": "2\noptional digits\n\noptional digits\nabc",
      "expected": "ок\nтолько цифры"
     },
     {
      "input": "3\nin:ru,kz required\n\ndigits\n\nrequired in:ru,kz\nus",
      "expected": "недопустимое значение; обязательное поле\nтолько цифры\nнедопустимое значение"
     }
    ]
   },
   {
    "q": "Напишите модель CSRFProtect. У каждой сессии один секрет, токены выдаются при запросах GET и действуют 3600 секунд включительно.\n\nПравила:\nзапрос GET всегда получает 200 и выдаёт токен с номером: первый токен — 1, следующий — 2 и так далее (нумерация общая для всех сессий);\nPOST и DELETE проверяются. Если токена нет — «400 нет токена»; если такого номера не выдавали — «400 неверный токен»; если его выдали другой сессии — «400 чужой токен»; если он старше 3600 секунд — «400 токен устарел»; иначе «200»;\nадреса, которые начинаются с /hooks/, не проверяются: всегда «200».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n запросов: время в секундах, сессия, метод, путь и номер токена или «-» через пробел. Время не убывает.\n\nВыходные данные:\nДля GET — «200 токен N», для остальных — строка по правилам.",
    "lang": "python",
    "starter": "",
    "solution": "LIMIT = 3600\ntokens = {}\n\ndef handle(time, session, method, path, token):\n    if method == \"GET\":\n        number = str(len(tokens) + 1)\n        tokens[number] = (session, time)\n        return f\"200 токен {number}\"\n    if path.startswith(\"/hooks/\"):\n        return \"200\"\n    if token == \"-\":\n        return \"400 нет токена\"\n    if token not in tokens:\n        return \"400 неверный токен\"\n    owner, created = tokens[token]\n    if owner != session:\n        return \"400 чужой токен\"\n    if time - created > LIMIT:\n        return \"400 токен устарел\"\n    return \"200\"\n\nfor _ in range(int(input())):\n    time, session, method, path, token = input().split()\n    print(handle(int(time), session, method, path, token))",
    "method": "Каждая проверка заканчивается return, поэтому вложенных условий нет, а порядок совпадает с условием. Сервер хранит, кому и когда выдан токен. Настоящий Flask-WTF обходится без такого словаря: время и значение лежат в самом токене под подписью, а владельца подтверждает сессия.",
    "tests": [
     {
      "input": "5\n0 anna GET /form -\n10 anna POST /form 1\n20 thief POST /form 1\n3600 anna POST /form 1\n3601 anna POST /form 1",
      "expected": "200 токен 1\n200\n400 чужой токен\n200\n400 токен устарел"
     },
     {
      "input": "4\n0 a POST /form -\n1 a DELETE /posts/7 9\n2 bank POST /hooks/pay -\n3 a POST /hooks -",
      "expected": "400 нет токена\n400 неверный токен\n200\n400 нет токена"
     },
     {
      "input": "3\n5 a GET /x -\n5 b GET /x -\n6 b DELETE /x 2",
      "expected": "200 токен 1\n200 токен 2\n200"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Когда `form.validate_on_submit()` возвращает `True`?",
    "o": [
     "Форма открыта по GET без ошибок",
     "Форма отправлена и все проверки прошли",
     "Форма отправлена, проверки не важны",
     "В форме есть хотя бы одно поле"
    ],
    "a": 1,
    "e": "Метод объединяет два условия: запрос отправляет данные, и все валидаторы довольны."
   },
   {
    "q": "Почему для количества товаров берут `InputRequired`, а не `DataRequired`?",
    "o": [
     "`DataRequired` работает только с паролями",
     "`DataRequired` считает число 0 пустым значением",
     "`InputRequired` сам переводит строку в число",
     "`InputRequired` разрешает пустое поле"
    ],
    "a": 1,
    "e": "DataRequired смотрит на готовое значение, а ноль в Python ложен."
   },
   {
    "q": "Что такое CSRF?",
    "o": [
     "Вор подбирает пароль большим числом попыток",
     "Чужая страница отправляет запрос от имени вошедшего пользователя",
     "Посетитель вставляет в комментарий вредный скрипт",
     "Сервер показывает посетителю текст SQL-запроса"
    ],
    "a": 1,
    "e": "Браузер сам прикладывает cookie, и сервер принимает чужой запрос за настоящий."
   },
   {
    "q": "Почему чужой сайт не может подставить верный CSRF-токен?",
    "o": [
     "Он не может прочитать страницу вашего сайта",
     "Он не умеет отправлять запросы POST",
     "Браузер удаляет скрытые поля чужих форм",
     "Токен зашит в код приложения"
    ],
    "a": 0,
    "e": "Отправить запрос чужая страница может, а прочитать ответ вашего сайта — нет."
   },
   {
    "q": "Форма не сохраняется, а ошибок на странице не видно. Что проверить первым?",
    "o": [
     "Установлен ли на сервере Nginx",
     "Есть ли у полей атрибут `class`",
     "Совпадает ли имя формы с именем шаблона",
     "Есть ли в шаблоне `{{ form.hidden_tag() }}`"
    ],
    "a": 3,
    "e": "Без токена проверка не проходит, а ошибка относится к скрытому полю, под которым сообщение не выводят."
   },
   {
    "q": "Как должен называться метод формы, который проверяет поле `phone`?",
    "o": [
     "`validate_phone`",
     "`check_phone`",
     "`phone_validator`",
     "`on_phone`"
    ],
    "a": 0,
    "e": "Flask-WTF находит методы по приставке validate_ и имени поля."
   },
   {
    "q": "Что делает собственный валидатор, если значение не подходит?",
    "o": [
     "Возвращает `False`",
     "Вызывает `abort(400)`",
     "Выбрасывает `ValidationError`",
     "Печатает сообщение через `print`"
    ],
    "a": 2,
    "e": "Исключение превращается в сообщение поля, а возвращаемое значение никто не читает."
   },
   {
    "q": "Какие запросы проверяет `CSRFProtect` по умолчанию?",
    "o": [
     "Только GET",
     "POST, PUT, PATCH и DELETE",
     "Вообще все, включая GET и HEAD",
     "Только те, где есть `FlaskForm`"
    ],
    "a": 1,
    "e": "Проверяются методы, которые меняют данные. Поэтому GET ничего менять не должен."
   },
   {
    "q": "Что лежит в `form.errors` после неудачной проверки?",
    "o": [
     "Одна строка с первой ошибкой",
     "Число ошибок в форме",
     "Словарь: имя поля и список сообщений",
     "Список значений, которые ввёл посетитель"
    ],
    "a": 2,
    "e": "Одно поле может не пройти сразу несколько проверок, поэтому значения словаря — списки."
   },
   {
    "q": "Где допустимо поставить `WTF_CSRF_ENABLED = False`?",
    "o": [
     "В настройках для автоматических тестов",
     "На рабочем сервере при большой нагрузке",
     "В любой форме с паролем",
     "На страницах, доступных только по HTTPS"
    ],
    "a": 0,
    "e": "Без защиты форму сможет отправить чужой сайт. HTTPS от этого не спасает."
   }
  ]
 },
 {
  "id": "fl-2-2",
  "body": "## Сервер ничего не помнит\nПротокол HTTP не помнит прошлое: каждый запрос для сервера — как первый. Посетитель выбрал тёмную тему, положил товар в корзину, вошёл под своим именем, открыл следующую страницу — и сервер снова его не узнаёт.\n\nВ курсе о Web вы уже видели решение — **cookie**. Это маленькая запись, которую сервер просит сохранить, а браузер потом прикладывает к каждому запросу. Теперь научимся работать с cookie во Flask, а поверх них построим **сессию** — память о конкретном посетителе.\n\n## Cookies: записать, прочитать, удалить\nПоставить cookie может только ответ. Поэтому сначала создают объект ответа, а затем зовут `set_cookie`. Читают cookie из запроса: `request.cookies` — это словарь строк.\n```python\nfrom flask import Flask, make_response, redirect, request, url_for\n\napp = Flask(__name__)\n\n@app.get(\"/\")\ndef index():\n    theme = request.cookies.get(\"theme\", \"light\")\n    return f\"Тема: {theme}\"\n\n@app.post(\"/theme/<name>\")\ndef set_theme(name):\n    response = make_response(redirect(url_for(\"index\")))\n    response.set_cookie(\"theme\", name, max_age=60 * 60 * 24 * 365)      # на год\n    return response\n\n@app.post(\"/reset\")\ndef reset():\n    response = make_response(\"Сброшено\")\n    response.delete_cookie(\"theme\")\n    return response\n\nclient = app.test_client()                          # клиент помнит cookie, как браузер\nprint(client.get(\"/\").text)                         # Тема: light\nclient.post(\"/theme/dark\")\nprint(client.get(\"/\").text)                         # Тема: dark\nclient.post(\"/reset\")\nprint(client.get(\"/\").text)                         # Тема: light\n```\nТри важные особенности:\n- cookie появится в `request.cookies` только в **следующем** запросе. В том же запросе, где вы её поставили, её ещё нет;\n- отдельной команды удаления в HTTP не существует. Метод `delete_cookie` ставит такую же cookie с истёкшим сроком. Если при создании указывали `path` или `domain`, при удалении нужны те же значения;\n- значение — короткая строка. Браузеры не обязаны хранить cookie больше 4096 байт, а слишком большую просто не сохранят.\n\n### Cookie нельзя верить\nПосетитель видит свои cookie в инструментах браузера (клавиша F12) и может написать туда что угодно:\n```python\nfrom flask import Flask, request\n\napp = Flask(__name__)\n\n@app.get(\"/admin\")\ndef admin():\n    if request.cookies.get(\"role\") == \"admin\":      # так нельзя!\n        return \"Все секреты\"\n    return \"Нет доступа\", 403\n\nclient = app.test_client()\nprint(client.get(\"/admin\").status_code)             # 403\nclient.set_cookie(\"role\", \"admin\")                  # посетитель поменял cookie сам\nprint(client.get(\"/admin\").text)                    # Все секреты\n```\nДля темы сайта обычная cookie годится: подделка никому не повредит. Для имени пользователя и прав нужна защита.\n\n## Sessions: память с подписью\n**Сессия** во Flask — словарь `session`. Вы кладёте в него данные, а Flask сам записывает их в cookie, **подписывает** и проверяет подпись при следующем запросе.\n```python\nfrom flask import Flask, redirect, request, session, url_for\n\napp = Flask(__name__)\napp.secret_key = \"dev-only\"\n\n@app.post(\"/login\")\ndef login():\n    session.clear()                         # старые данные не нужны\n    session[\"user\"] = request.form[\"name\"]\n    return redirect(url_for(\"profile\"))\n\n@app.get(\"/profile\")\ndef profile():\n    if \"user\" not in session:\n        return \"Войдите\", 401\n    session[\"views\"] = session.get(\"views\", 0) + 1\n    return f\"{session['user']}, просмотров: {session['views']}\"\n\n@app.post(\"/logout\")\ndef logout():\n    session.pop(\"user\", None)\n    return \"Вышли\"\n\nvera, oleg = app.test_client(), app.test_client()       # два разных браузера\nvera.post(\"/login\", data={\"name\": \"Вера\"})\noleg.post(\"/login\", data={\"name\": \"Олег\"})\nvera.get(\"/profile\")\nprint(vera.get(\"/profile\").text)            # Вера, просмотров: 2\nprint(oleg.get(\"/profile\").text)            # Олег, просмотров: 1\nvera.post(\"/logout\")\nprint(vera.get(\"/profile\").status_code)     # 401\n```\nУ каждого посетителя сессия своя, хотя в коде одна переменная `session`. Метод `pop` со вторым аргументом `None` не упадёт, даже если пользователь уже вышел. Пароль в этом примере не проверяется: настоящему входу посвящён отдельный урок.\n\n### Что лежит внутри\nCookie сессии состоит из трёх частей через точку: данные, время, подпись. Посмотрим на первую:\n```python\nimport base64\nfrom flask import Flask, session\n\napp = Flask(__name__)\napp.secret_key = \"dev-only\"\n\n@app.get(\"/\")\ndef index():\n    session[\"user\"] = \"anna\"\n    return \"ок\"\n\nclient = app.test_client()\nclient.get(\"/\")\nvalue = client.get_cookie(\"session\").value\ndata, time, signature = value.split(\".\")\nprint(data)                                 # eyJ1c2VyIjoiYW5uYSJ9\nprint(base64.urlsafe_b64decode(data))       # b'{\"user\":\"anna\"}'\n```\nМы прочитали сессию **без всякого ключа**! Запомните главное: сессия Flask **подписана, но не зашифрована**. Посетитель может её прочитать, но не может изменить: подпись перестанет сходиться, и Flask молча начнёт пустую сессию.\n\nОтсюда правила:\n- не кладите в сессию пароли, коды из SMS, правильные ответы теста;\n- кладите номер, а не весь объект: `session[\"user_id\"] = 7`. Остальное возьмите из базы;\n- храните мало: сессия ездит туда и обратно с каждым запросом, и предел те же 4 килобайта.\n\n### Ловушка с вложенными данными\nFlask сохраняет сессию, только если заметил изменение. Присваивание `session[\"ключ\"] = ...` он видит, а изменение списка внутри — нет:\n```python\nfrom flask import Flask, session\n\napp = Flask(__name__)\napp.secret_key = \"dev-only\"\n\n@app.post(\"/start\")\ndef start():\n    session[\"cart\"] = []\n    return \"\"\n\n@app.post(\"/bad\")\ndef bad():\n    session[\"cart\"].append(\"чай\")           # Flask не заметил\n    return \"\"\n\n@app.post(\"/good\")\ndef good():\n    session[\"cart\"] = session[\"cart\"] + [\"кофе\"]\n    return \"\"\n\n@app.get(\"/cart\")\ndef cart():\n    return str(session[\"cart\"])\n\nclient = app.test_client()\nclient.post(\"/start\")\nclient.post(\"/bad\")\nprint(client.get(\"/cart\").text)             # []\nclient.post(\"/good\")\nprint(client.get(\"/cart\").text)             # ['кофе']\n```\nВторой способ исправить — после `append` написать `session.modified = True`.\n\nВ сессию помещаются только данные, которые превращаются в JSON, плюс дата, `bytes`, `UUID` и кортеж. Числовые ключи словаря станут строками: после `session[\"cart\"] = {5: 2}` в следующем запросе ищите ключ `\"5\"`.\n\n## Секретный ключ\nПодпись считается из данных и `SECRET_KEY`. Кто знает ключ, тот подпишет любую сессию: например, `{\"user_id\": 1}` администратора. Поэтому ключ — самый важный секрет приложения.\n\nКлюч должен быть длинным и случайным. Придумывать его самому не нужно:\n```bash\npython -c \"import secrets; print(secrets.token_hex(32))\"\n```\nКоманда напечатает 64 случайных знака. На своём компьютере подойдёт и `\"dev-only\"`, а на сервере ключ передают через **переменную окружения** — именованную строку, которую система отдаёт программе при запуске:\n```python\nimport os\nfrom flask import Flask\n\nos.environ[\"SECRET_KEY\"] = \"4f1c...длинная случайная строка\"      # на сервере это задают снаружи\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = os.environ[\"SECRET_KEY\"]\nprint(len(app.config[\"SECRET_KEY\"]) > 20)       # True\n```\nЧего делать нельзя:\n- хранить рабочий ключ в коде и в Git. Если он туда попал, его нужно сменить: из истории он не исчезнет;\n- создавать ключ при каждом запуске: `app.secret_key = secrets.token_hex()`. После перезапуска все посетители «выйдут» из аккаунтов. А если сервер запустил четыре копии программы, у каждой будет свой ключ, и вход станет то появляться, то пропадать.\n\n### Смена ключа\nКлюч иногда меняют, например после ухода сотрудника. Просто заменить его — значит разлогинить всех. Начиная с Flask 3.1 есть настройка `SECRET_KEY_FALLBACKS` — список старых ключей. Новые сессии подписываются новым ключом, а старые ещё читаются:\n```python\nfrom flask import Flask, session\n\ndef make_app(**config):\n    app = Flask(__name__)\n    app.config.update(config)\n    app.add_url_rule(\"/set\", view_func=lambda: session.update(user=\"anna\") or \"ок\", endpoint=\"set\")\n    app.add_url_rule(\"/get\", view_func=lambda: session.get(\"user\", \"гость\"), endpoint=\"get\")\n    return app\n\nold = make_app(SECRET_KEY=\"old\").test_client()\nold.get(\"/set\")\ncookie = old.get_cookie(\"session\").value\n\nfor config in ({\"SECRET_KEY\": \"new\"}, {\"SECRET_KEY\": \"new\", \"SECRET_KEY_FALLBACKS\": [\"old\"]}):\n    client = make_app(**config).test_client()\n    client.set_cookie(\"session\", cookie)\n    print(client.get(\"/get\").text)\n# гость\n# anna\n```\nЧерез месяц старый ключ из списка убирают. Если ключ **украли**, запасной список не используйте: вор как раз и подписывает старым.\n\n## Срок жизни\nУ cookie есть два режима:\n- **без срока** — браузер забудет её, когда его закроют. Такие cookie называют сеансовыми. Правда, многие браузеры восстанавливают вкладки вместе с ними;\n- **со сроком** — `max_age` в секундах. Cookie переживёт закрытие браузера.\n\nСессия Flask по умолчанию без срока. Чтобы включить срок, отметьте её как постоянную:\n```python\nfrom datetime import timedelta\nfrom flask import Flask, session\n\napp = Flask(__name__)\napp.config.update(SECRET_KEY=\"dev-only\", PERMANENT_SESSION_LIFETIME=timedelta(days=7))\n\n@app.get(\"/short\")\ndef short():\n    session[\"user\"] = \"anna\"\n    return \"ок\"\n\n@app.get(\"/long\")\ndef long():\n    session.permanent = True\n    session[\"user\"] = \"anna\"\n    return \"ок\"\n\nclient = app.test_client()\nprint(\"Expires\" in client.get(\"/short\").headers[\"Set-Cookie\"])      # False\nprint(\"Expires\" in client.get(\"/long\").headers[\"Set-Cookie\"])       # True\n```\nЕсли срок не задать, постоянная сессия живёт 31 день. Срок проверяет и сервер: время записано в подписанной cookie, поэтому продлить её самому не получится.\n\nПо умолчанию срок **скользящий**: с каждым запросом постоянная сессия продлевается снова на 7 дней. Кто заходит каждый день, не выйдет никогда. Отключает это настройка `SESSION_REFRESH_EACH_REQUEST = False`.\n\nКакой срок выбрать? Для банка — минуты, для магазина — дни, для блога — недели.\n\n### Выход и украденная cookie\nСессия хранится у посетителя, на сервере её нет. Значит, `session.clear()` удаляет cookie только в этом браузере. Если вор заранее **скопировал** cookie, его копия действует до конца срока.\n\nЕсли нужна кнопка «Выйти на всех устройствах», данные переносят на сервер: в cookie лежит только случайный номер, а сама сессия — в базе или в Redis. Удалили запись — сессия закончилась везде. Готовое расширение называется Flask-Session, в коде останется тот же словарь `session`.\n\n## Безопасные cookie\nВор, который получил cookie сессии, входит без пароля. Поэтому у cookie есть защитные атрибуты:\n- **`HttpOnly`** — JavaScript на странице не увидит cookie. Вредный скрипт не сможет её унести;\n- **`Secure`** — браузер отправит её только по HTTPS, в открытой сети Wi-Fi её не подслушают;\n- **`SameSite`** — что делать с запросами с чужих сайтов. `Strict` — никогда не отправлять. `Lax` — отправлять только при обычном переходе по ссылке. `None` — всегда, но тогда обязателен `Secure`.\n\nДля сессии они задаются настройками:\n```python\nfrom flask import Flask, session\n\napp = Flask(__name__)\napp.config.update(\n    SECRET_KEY=\"dev-only\",\n    SESSION_COOKIE_SECURE=True,             # только HTTPS\n    SESSION_COOKIE_HTTPONLY=True,           # так и по умолчанию\n    SESSION_COOKIE_SAMESITE=\"Lax\",\n)\n\n@app.get(\"/\")\ndef index():\n    session[\"user_id\"] = 7\n    return \"ок\"\n\nheader = app.test_client().get(\"/\", base_url=\"https://localhost\").headers[\"Set-Cookie\"]\nprint(header.split(\"; \")[1:])       # ['Secure', 'HttpOnly', 'Path=/', 'SameSite=Lax']\n```\nПо умолчанию Flask включает только `HttpOnly`. `Secure` и `SameSite` нужно добавить самому. На своём компьютере без HTTPS настройка `Secure` может мешать: вход «не запоминается». Поэтому её включают только на сервере.\n\nДля обычных cookie то же пишут в вызове: `response.set_cookie(\"theme\", \"dark\", secure=True, httponly=True, samesite=\"Lax\")`. `HttpOnly` не ставят, если cookie должен читать ваш JavaScript.\n\n`SameSite=Lax` хорошо мешает CSRF, но не заменяет токен из прошлого урока: это две линии обороны.\n\n> Если cookie не нужна для работы сайта, а собирает статистику или рекламу, во многих странах сначала требуется согласие посетителя.\n\n## Типичные ошибки\n- Чтение только что поставленной cookie в том же запросе.\n- Секреты в `session`: посетитель их прочитает.\n- `append` к списку в сессии без `session.modified = True`.\n- Случайный `secret_key` при каждом запуске.\n- `RuntimeError: The session is unavailable because no secret key was set` — забыт ключ.\n\n## Итоги\n- Cookie ставят в ответе через `set_cookie`, читают из `request.cookies`, верить ей нельзя.\n- `session` — подписанный словарь в cookie: прочитать можно, подделать нельзя.\n- `SECRET_KEY` — длинный, случайный, вне кода. Меняют его через `SECRET_KEY_FALLBACKS`.\n- Срок задают `session.permanent` и `PERMANENT_SESSION_LIFETIME`.\n- Для сессии на сервере включают `Secure`, `HttpOnly` и `SameSite=Lax`.",
  "tasks": [
   {
    "q": "Браузер присылает все cookie одним заголовком вида «theme=dark; lang=ru». Найдите в нём нужную cookie, как это делает request.cookies.get.\n\nЕсли имя встретилось несколько раз, берите первое значение. В значении может быть знак «=».\n\nВходные данные:\nВ первой строке — заголовок Cookie (пары через «; »). Во второй — имя cookie. В третьей — запасное значение.\n\nВыходные данные:\nОдна строка — значение cookie или запасное значение, если такой cookie нет.",
    "lang": "python",
    "starter": "",
    "solution": "header = input()\nname = input()\ndefault = input()\ncookies = {}\nfor pair in header.split(\"; \"):\n    key, _, value = pair.partition(\"=\")\n    cookies.setdefault(key, value)\nprint(cookies.get(name, default))",
    "method": "Метод partition делит пару по первому знаку «=», поэтому значение с таким же знаком внутри не пострадает. Метод setdefault не перезаписывает уже найденное имя, и остаётся первое значение.",
    "tests": [
     {
      "input": "theme=dark; lang=ru\nlang\nen",
      "expected": "ru"
     },
     {
      "input": "token=abc==; theme=dark\ntoken\nнет",
      "expected": "abc=="
     },
     {
      "input": "theme=dark; theme=light\nsize\n14",
      "expected": "14"
     }
    ]
   },
   {
    "q": "Сохраните язык сайта в cookie. Объект app и нужные импорты уже есть.\n\nЧто нужно написать:\nФункцию set_lang для метода POST и адреса /lang. Она создаёт через make_response ответ с текстом Сохранено и ставит в нём cookie с именем lang и значением request.form[\"lang\"]. Cookie живёт 30 дней, недоступна для JavaScript и имеет SameSite Lax. Функция возвращает этот ответ.",
    "lang": "text",
    "starter": "@app.post(\"/lang\")\ndef set_lang():\n    request.cookies[\"lang\"] = request.form[\"lang\"]\n    return \"Сохранено\"",
    "solution": "@app.post(\"/lang\")\ndef set_lang():\n    response = make_response(\"Сохранено\")\n    response.set_cookie(\"lang\", request.form[\"lang\"], max_age=60 * 60 * 24 * 30, httponly=True, samesite=\"Lax\")\n    return response",
    "method": "Словарь request.cookies — это то, что прислал браузер, менять его бессмысленно. Cookie ставит ответ. Срок max_age считают в секундах: 60 * 60 * 24 — это сутки. Записать срок можно и числом 2592000, и объектом timedelta(days=30).",
    "tests": [
     {
      "check": "(t => { const m = t.match(/(\\w+)\\s*=\\s*make_response\\(\\s*[\"']Сохранено[.!]?[\"']/); return !!m && new RegExp(\"^return \" + m[1] + \"$\", \"m\").test(t) && t.search(new RegExp(m[1] + \"\\\\.set_cookie\\\\(\")) > m.index; })(lines.join(\"\\n\"))",
      "label": "Ответ создан и возвращается"
     },
     {
      "check": "(t => /\\.set_cookie\\(\\s*(key\\s*=\\s*)?[\"']lang[\"']\\s*,\\s*(value\\s*=\\s*)?request\\.form(\\[\\s*[\"']lang[\"']\\s*\\]|\\.get\\()/.test(t) && (() => { const m = t.match(/max_age\\s*=\\s*(timedelta\\(\\s*days\\s*=\\s*30\\s*\\)|[\\d_ *]+)/); return !!m && (/timedelta/.test(m[1]) || m[1].replace(/_/g, \"\").split(\"*\").reduce((a, b) => a * Number(b), 1) === 2592000); })())(lines.join(\" \"))",
      "label": "Cookie lang живёт 30 дней"
     },
     {
      "check": "has(/set_cookie\\([\\s\\S]*httponly\\s*=\\s*True/) && has(/set_cookie\\([\\s\\S]*samesite\\s*=\\s*[\"'][Ll]ax[\"']/)",
      "label": "Включены HttpOnly и SameSite Lax"
     }
    ]
   },
   {
    "q": "Прочитайте чужую сессию без ключа. Первая часть cookie сессии (до первой точки) — это JSON, записанный в кодировке base64 для адресов, у которой в конце убраны знаки «=».\n\nВходные данные:\nОдна строка — значение cookie сессии: данные, время и подпись через точку. Данные — словарь JSON со строковыми ключами.\n\nВыходные данные:\nДля каждого ключа в алфавитном порядке — строка «ключ: значение», где значение напечатано обычной функцией print.",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport json\n\ndata = input().split(\".\")[0]\ndata += \"=\" * (-len(data) % 4)\nsession = json.loads(base64.urlsafe_b64decode(data))\nfor key in sorted(session):\n    print(f\"{key}: {session[key]}\")",
    "method": "Длина записи base64 кратна четырём, недостающие знаки «=» нужно вернуть. Выражение -len % 4 как раз даёт их число. Ключ не понадобился: подпись защищает от изменений, а не от чтения. Поэтому секреты в сессию не кладут.",
    "tests": [
     {
      "input": "eyJ1c2VyIjoiYW5uYSJ9.aXdTaA.c2lnbg",
      "expected": "user: anna"
     },
     {
      "input": "eyJ1c2VyX2lkIjo0MiwiY2FydCI6WzUsN10sImFkbWluIjpmYWxzZX0.aXdTaA.c2lnbg",
      "expected": "admin: False\ncart: [5, 7]\nuser_id: 42"
     },
     {
      "input": "eyJjaXR5Ijoi0KLQvtC80YHQuiJ9.aXdTaA.c2lnbg",
      "expected": "city: Томск"
     }
    ]
   },
   {
    "q": "Проверьте ловушку с вложенными данными. Session — словарь, который замечает только присваивание ключа. В конце запроса данные попадают в cookie, если были замечены изменения; иначе cookie остаётся прежней.\n\nКоманды внутри запроса:\nset ключ — записать по ключу пустой список (замечается);\nadd ключ слово — добавить слово в список (не замечается);\nmark — выполнить session.modified = True.\nКоманда end заканчивает запрос. Следующий запрос начинается с чтения cookie.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд, последняя — end. Команда add всегда обращается к существующему списку.\n\nВыходные данные:\nПосле каждой команды end — содержимое cookie в виде JSON с русскими буквами без кодов: json.dumps(данные, ensure_ascii=False). Сначала cookie пуста, то есть {}.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ncookie = \"{}\"\nsession, modified = {}, False\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"set\":\n        session[args[0]] = []\n        modified = True\n    elif command == \"add\":\n        session[args[0]].append(args[1])\n    elif command == \"mark\":\n        modified = True\n    else:\n        if modified:\n            cookie = json.dumps(session, ensure_ascii=False)\n        print(cookie)\n        session, modified = json.loads(cookie), False",
    "method": "Cookie — это строка, поэтому между запросами живёт только то, что записали через dumps. Новый запрос разбирает строку заново, и незамеченные изменения исчезают. Обратите внимание: если в том же запросе что-то изменилось заметно, сохранится вся сессия целиком.",
    "tests": [
     {
      "input": "5\nset cart\nend\nadd cart чай\nend\nend",
      "expected": "{\"cart\": []}\n{\"cart\": []}\n{\"cart\": []}"
     },
     {
      "input": "4\nset cart\nadd cart чай\nadd cart кофе\nend",
      "expected": "{\"cart\": [\"чай\", \"кофе\"]}"
     },
     {
      "input": "6\nset a\nend\nadd a x\nmark\nend\nend",
      "expected": "{\"a\": []}\n{\"a\": [\"x\"]}\n{\"a\": [\"x\"]}"
     }
    ]
   },
   {
    "q": "Настройте cookie сессии для рабочего сервера. Объект app уже создан, модули os и timedelta импортированы.\n\nЧто нужно написать:\nНастройки app.config (по одной или через update): ключ SECRET_KEY берётся из переменной окружения SECRET_KEY; cookie сессии отправляется только по HTTPS; для неё действует SameSite Lax; постоянная сессия живёт 7 дней.",
    "lang": "text",
    "starter": "app.config[\"SECRET_KEY\"] = \"12345\"",
    "solution": "app.config.update(\n    SECRET_KEY=os.environ[\"SECRET_KEY\"],\n    SESSION_COOKIE_SECURE=True,\n    SESSION_COOKIE_SAMESITE=\"Lax\",\n    PERMANENT_SESSION_LIFETIME=timedelta(days=7),\n)",
    "method": "Квадратные скобки у os.environ хороши тем, что без ключа программа сразу остановится с ошибкой, а не начнёт работать с пустым. HttpOnly включён и так. Срок действует для тех сессий, где поставили session.permanent = True.",
    "tests": [
     {
      "check": "(t => /SECRET_KEY([\"']\\s*\\])?\\s*[\"']?\\s*[=:]\\s*os\\.(environ(\\[\\s*[\"']SECRET_KEY[\"']\\s*\\]|\\.get\\(\\s*[\"']SECRET_KEY[\"']\\s*\\))|getenv\\(\\s*[\"']SECRET_KEY[\"']\\s*\\))/.test(t))(lines.join(\" \")) && has(/app\\.config/)",
      "label": "Ключ берётся из окружения"
     },
     {
      "check": "has(/SESSION_COOKIE_SECURE([\"']\\s*\\]?)?\\s*[=:]\\s*True/) && has(/SESSION_COOKIE_SAMESITE([\"']\\s*\\]?)?\\s*[=:]\\s*[\"'][Ll]ax[\"']/)",
      "label": "Включены Secure и SameSite Lax"
     },
     {
      "check": "has(/PERMANENT_SESSION_LIFETIME([\"']\\s*\\]?)?\\s*[=:]\\s*(timedelta\\(\\s*(days\\s*=\\s*)?7\\s*\\)|timedelta\\(\\s*weeks\\s*=\\s*1\\s*\\)|604_?800\\b|(60\\s*\\*\\s*60\\s*\\*\\s*24\\s*\\*\\s*7|7\\s*\\*\\s*24\\s*\\*\\s*60\\s*\\*\\s*60)|timedelta\\(\\s*hours\\s*=\\s*168\\s*\\))/)",
      "label": "Срок постоянной сессии — 7 дней"
     }
    ]
   },
   {
    "q": "Смоделируйте браузер, который хранит cookie со сроком и без него.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n событий, время в секундах идёт первым и не убывает:\nвремя set имя max_age — сервер поставил cookie; max_age — целое число секунд или «-», если срока нет;\nвремя close — браузер закрыли и открыли снова: cookie без срока исчезли;\nвремя send — браузер отправляет запрос.\nПовторная установка заменяет прежнюю cookie. Значение max_age = 0 сразу удаляет её. Cookie действует, пока прошло меньше max_age секунд.\n\nВыходные данные:\nНа каждое событие send — имена действующих cookie в алфавитном порядке через пробел или «нет».",
    "lang": "python",
    "starter": "",
    "solution": "cookies = {}\nfor _ in range(int(input())):\n    time, command, *args = input().split()\n    time = int(time)\n    if command == \"set\":\n        name, age = args\n        cookies[name] = None if age == \"-\" else time + int(age)\n    elif command == \"close\":\n        cookies = {name: end for name, end in cookies.items() if end is not None}\n    else:\n        alive = [name for name, end in cookies.items() if end is None or time < end]\n        print(\" \".join(sorted(alive)) or \"нет\")",
    "method": "Сразу при установке вычисляем момент окончания, тогда проверка — одно сравнение. Отсутствие срока обозначаем None, и проверять его нужно раньше сравнения. Удаление cookie — это установка с нулевым сроком, так работает и delete_cookie.",
    "tests": [
     {
      "input": "5\n0 set theme 100\n0 set session -\n50 send\n60 close\n99 send",
      "expected": "session theme\ntheme"
     },
     {
      "input": "5\n0 set a 10\n10 send\n11 set a 10\n20 send\n21 send",
      "expected": "нет\na\nнет"
     },
     {
      "input": "4\n0 set user 1000\n5 set user 0\n6 set lang -\n6 send",
      "expected": "lang"
     }
    ]
   },
   {
    "q": "Проверьте заголовки Set-Cookie на безопасность. Атрибуты идут после первой пары и разделены «; », регистр букв в них не важен.\n\nЗамечания, в таком порядке:\n«нет HttpOnly»; «нет Secure»; «нет SameSite» — атрибута нет; «SameSite=None без Secure» — если SameSite равен None, а Secure не указан.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n заголовков вида «session=abc; HttpOnly; Path=/».\n\nВыходные данные:\nДля каждого заголовка — строка «имя: замечания через запятую и пробел» или «имя: в порядке».",
    "lang": "python",
    "starter": "",
    "solution": "for _ in range(int(input())):\n    first, *parts = input().split(\"; \")\n    name = first.split(\"=\")[0]\n    attrs = {}\n    for part in parts:\n        key, _, value = part.lower().partition(\"=\")\n        attrs[key] = value\n    notes = []\n    if \"httponly\" not in attrs:\n        notes.append(\"нет HttpOnly\")\n    if \"secure\" not in attrs:\n        notes.append(\"нет Secure\")\n    if \"samesite\" not in attrs:\n        notes.append(\"нет SameSite\")\n    elif attrs[\"samesite\"] == \"none\" and \"secure\" not in attrs:\n        notes.append(\"SameSite=None без Secure\")\n    print(f\"{name}: {', '.join(notes) or 'в порядке'}\")",
    "method": "Атрибуты приводим к нижнему регистру и складываем в словарь. Проверять слова поиском по всей строке опасно: значение самой cookie тоже может содержать слово secure. Поэтому первую пару отделяем сразу.",
    "tests": [
     {
      "input": "2\nsession=abc; Secure; HttpOnly; Path=/; SameSite=Lax\nsession=abc; HttpOnly; Path=/",
      "expected": "session: в порядке\nsession: нет Secure, нет SameSite"
     },
     {
      "input": "2\nid=secure; samesite=none\nid=1; SECURE; httponly; SameSite=None",
      "expected": "id: нет HttpOnly, нет Secure, SameSite=None без Secure\nid: в порядке"
     },
     {
      "input": "1\ntheme=dark",
      "expected": "theme: нет HttpOnly, нет Secure, нет SameSite"
     }
    ]
   },
   {
    "q": "Закройте страницу настроек от гостей и сделайте выход. Номер вошедшего пользователя лежит в session под ключом user_id. Объект app, импорты и функции login и index уже есть.\n\nЧто нужно написать:\nФункцию settings для GET /settings: если user_id нет в сессии, она перенаправляет на функцию login, иначе возвращает текст Настройки.\nФункцию logout для POST /logout: она полностью очищает сессию и перенаправляет на функцию index.",
    "lang": "text",
    "starter": "@app.get(\"/settings\")\ndef settings():\n    return \"Настройки\"\n\n@app.get(\"/logout\")\ndef logout():\n    return redirect(url_for(\"index\"))",
    "solution": "@app.get(\"/settings\")\ndef settings():\n    if \"user_id\" not in session:\n        return redirect(url_for(\"login\"))\n    return \"Настройки\"\n\n@app.post(\"/logout\")\ndef logout():\n    session.clear()\n    return redirect(url_for(\"index\"))",
    "method": "Проверка стоит первой строкой, и дальше функция работает только для вошедших. Выход меняет состояние, поэтому нужен метод POST: ссылку с GET можно подсунуть на чужом сайте. Метод clear убирает всё сразу, в том числе корзину и другие личные данные.",
    "tests": [
     {
      "check": "has(/def settings\\(\\s*\\)[^:\\n]*:\\n(if [\"']user_id[\"'] not in session(\\.keys\\(\\))?\\s*:|if not session\\.get\\(\\s*[\"']user_id[\"']\\s*\\)\\s*:|if session\\.get\\(\\s*[\"']user_id[\"']\\s*\\) is None\\s*:)\\s*return redirect\\(\\s*url_for\\(\\s*[\"']login[\"']\\s*\\)[\\s\\S]*return [\"']Настройки[\"']/)",
      "label": "Гость отправляется на login"
     },
     {
      "check": "has(/@app\\.(post\\(\\s*[\"']\\/logout[\"']\\s*\\)|route\\(\\s*[\"']\\/logout[\"']\\s*,\\s*methods\\s*=\\s*[\\[(]\\s*[\"']POST[\"']\\s*,?\\s*[\\])]\\s*\\))\\s*\\ndef logout\\(/) && !has(/@app\\.get\\(\\s*[\"']\\/logout/)",
      "label": "Выход принимает только POST"
     },
     {
      "check": "has(/def logout\\(\\s*\\)[^:\\n]*:\\nsession\\.clear\\(\\s*\\)\\s*\\n?;?\\s*return redirect\\(\\s*url_for\\(\\s*[\"']index[\"']\\s*\\)/)",
      "label": "Сессия очищена до перенаправления"
     }
    ]
   },
   {
    "q": "Напишите чтение подписанной сессии со сменой ключей. Cookie имеет вид «данные.подпись», подпись — первые 10 символов шестнадцатеричной записи HMAC-SHA256 от данных. Сначала пробуют текущий ключ, затем запасные по порядку. Если подошёл запасной ключ, cookie нужно выдать заново с подписью текущим ключом.\n\nВходные данные:\nВ первой строке — ключи через пробел: первый — текущий, остальные — запасные (всего от 1 до 5). Во второй — целое число n (от 1 до 20). Далее n строк «данные ключ»: данными подписали cookie с помощью этого ключа. Данные — слово без пробелов и точек.\n\nВыходные данные:\nДля каждой строки:\n«ок» — подошёл текущий ключ;\n«обновить: новая cookie» — подошёл запасной, дальше cookie, подписанная текущим ключом;\n«пустая сессия» — не подошёл ни один.",
    "lang": "python",
    "starter": "import hashlib\nimport hmac\n\ndef sign(data, key):\n    signature = hmac.new(key.encode(), data.encode(), hashlib.sha256).hexdigest()[:10]\n    return f\"{data}.{signature}\"",
    "solution": "import hashlib\nimport hmac\n\ndef sign(data, key):\n    signature = hmac.new(key.encode(), data.encode(), hashlib.sha256).hexdigest()[:10]\n    return f\"{data}.{signature}\"\n\ndef read(cookie, keys):\n    data = cookie.partition(\".\")[0]\n    for number, key in enumerate(keys):\n        if hmac.compare_digest(cookie.encode(), sign(data, key).encode()):\n            return \"ок\" if number == 0 else f\"обновить: {sign(data, keys[0])}\"\n    return \"пустая сессия\"\n\nkeys = input().split()\nfor _ in range(int(input())):\n    data, key = input().split()\n    print(read(sign(data, key), keys))",
    "method": "Чтобы проверить подпись, считаем её заново и сравниваем. Ключи перебираем по порядку, номер ключа подсказывает, текущий он или запасной. Переподписанная cookie уже не зависит от старого ключа, и через некоторое время его можно убрать из списка.",
    "tests": [
     {
      "input": "new old\n3\nanna new\nanna old\nanna evil",
      "expected": "ок\nобновить: anna.8e840c1e7d\nпустая сессия"
     },
     {
      "input": "k3 k2 k1\n2\nuser7 k1\nuser7 k3",
      "expected": "обновить: user7.621b0caf33\nок"
     },
     {
      "input": "new\n1\nanna old",
      "expected": "пустая сессия"
     }
    ]
   },
   {
    "q": "Напишите хранилище сессий на сервере. В cookie лежит только номер сессии, а данные — у вас. Срок скользящий: сессия живёт ttl секунд после последнего успешного обращения.\n\nКоманды (время идёт первым и не убывает):\nвремя login имя — создать сессию, ответ «sN», где N — номер по порядку с 1;\nвремя visit sN — ответ — имя, если сессия жива, и срок продлевается; иначе «гость». Сессия жива, если с последнего обращения прошло не больше ttl секунд;\nвремя logout sN — удалить эту сессию, ответ «вышел» или «гость», если она уже не жива;\nвремя logout_all sN — удалить все живые сессии этого же пользователя, ответ «закрыто: K»; если сессия sN не жива — «гость».\n\nВходные данные:\nВ первой строке — целые числа ttl и n (от 1 до 100) через пробел. Далее n команд.\n\nВыходные данные:\nОтвет на каждую команду в отдельной строке.",
    "lang": "python",
    "starter": "",
    "solution": "class Store:\n    def __init__(self, ttl):\n        self.ttl = ttl\n        self.data = {}\n        self.count = 0\n\n    def clean(self, now):\n        self.data = {sid: (name, seen) for sid, (name, seen) in self.data.items() if now - seen <= self.ttl}\n\n    def login(self, now, name):\n        self.count += 1\n        sid = f\"s{self.count}\"\n        self.data[sid] = (name, now)\n        return sid\n\n    def handle(self, now, command, arg):\n        self.clean(now)\n        if command == \"login\":\n            return self.login(now, arg)\n        if arg not in self.data:\n            return \"гость\"\n        name = self.data[arg][0]\n        if command == \"visit\":\n            self.data[arg] = (name, now)\n            return name\n        if command == \"logout\":\n            del self.data[arg]\n            return \"вышел\"\n        mine = [sid for sid, (owner, _) in self.data.items() if owner == name]\n        for sid in mine:\n            del self.data[sid]\n        return f\"закрыто: {len(mine)}\"\n\nttl, n = map(int, input().split())\nstore = Store(ttl)\nfor _ in range(n):\n    now, command, arg = input().split()\n    print(store.handle(int(now), command, arg))",
    "method": "Просроченные сессии удаляем в начале каждой команды, и дальше в словаре остаются только живые. Это упрощает все остальные проверки. Кнопка «выйти везде» возможна именно потому, что данные лежат на сервере. Настоящий номер сессии должен быть длинным и случайным, иначе его подберут.",
    "tests": [
     {
      "input": "10 5\n0 login anna\n10 visit s1\n20 visit s1\n31 visit s1\n32 logout s1",
      "expected": "s1\nanna\nanna\nгость\nгость"
     },
     {
      "input": "100 6\n0 login anna\n1 login anna\n2 login oleg\n3 logout_all s1\n4 visit s2\n5 visit s3",
      "expected": "s1\ns2\ns3\nзакрыто: 2\nгость\noleg"
     },
     {
      "input": "5 4\n0 login a\n1 logout s1\n2 visit s1\n3 logout_all s9",
      "expected": "s1\nвышел\nгость\nгость"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Страница поставила cookie `theme`. Когда она появится в `request.cookies`?",
    "o": [
     "Сразу после вызова `set_cookie`",
     "В следующем запросе этого браузера",
     "После перезапуска сервера",
     "Только после закрытия браузера"
    ],
    "a": 1,
    "e": "request.cookies — это то, что браузер прислал. Новая cookie уйдёт ему лишь вместе с ответом."
   },
   {
    "q": "Может ли посетитель прочитать данные в `session` Flask?",
    "o": [
     "Нет, они зашифрованы ключом `SECRET_KEY`",
     "Нет, они хранятся только на сервере",
     "Да, они подписаны, но не зашифрованы",
     "Да, но только если он администратор"
    ],
    "a": 2,
    "e": "Данные записаны в base64, прочитать их можно без ключа. Изменить — нельзя."
   },
   {
    "q": "Посетитель изменил cookie сессии вручную. Что сделает Flask?",
    "o": [
     "Примет изменённые данные",
     "Ответит ошибкой 500",
     "Восстановит прежние данные из базы",
     "Начнёт новую пустую сессию"
    ],
    "a": 3,
    "e": "Подпись не сойдётся, и данные просто не будут приняты."
   },
   {
    "q": "Почему `session[\"cart\"].append(\"чай\")` не сохраняется?",
    "o": [
     "В сессии нельзя хранить списки",
     "Flask не замечает изменений внутри списка",
     "Русские буквы в сессии запрещены",
     "Метод `append` работает только с базой"
    ],
    "a": 1,
    "e": "Замечается лишь присваивание ключу. Помогает session.modified = True."
   },
   {
    "q": "Чем плох код `app.secret_key = secrets.token_hex()` на сервере?",
    "o": [
     "Такой ключ слишком короткий",
     "Ключ нельзя делать из случайных знаков",
     "После каждого перезапуска все сессии пропадут",
     "Flask не принимает ключ такого вида"
    ],
    "a": 2,
    "e": "Ключ новый при каждом запуске, и старые подписи перестают сходиться."
   },
   {
    "q": "Для чего нужна настройка `SECRET_KEY_FALLBACKS`?",
    "o": [
     "Создавать новый ключ, если старый забыт",
     "Хранить копию ключа в базе данных",
     "Читать сессии, подписанные прежними ключами",
     "Шифровать сессию вторым ключом"
    ],
    "a": 2,
    "e": "Она позволяет сменить ключ и не разлогинить посетителей."
   },
   {
    "q": "Какой атрибут не даёт JavaScript прочитать cookie?",
    "o": [
     "`Secure`",
     "`HttpOnly`",
     "`SameSite`",
     "`Max-Age`"
    ],
    "a": 1,
    "e": "Secure требует HTTPS, а SameSite ограничивает запросы с чужих сайтов."
   },
   {
    "q": "Сколько живёт сессия Flask, если не менять настройки?",
    "o": [
     "Ровно один час",
     "31 день",
     "До закрытия браузера",
     "Пока работает сервер"
    ],
    "a": 2,
    "e": "Срок в 31 день действует только для постоянной сессии, где session.permanent равно True."
   },
   {
    "q": "Что нужно, чтобы сделать кнопку «Выйти на всех устройствах»?",
    "o": [
     "Вызвать `session.clear()` два раза",
     "Поставить cookie с `SameSite=Strict`",
     "Увеличить длину `SECRET_KEY`",
     "Хранить сессии на сервере"
    ],
    "a": 3,
    "e": "Сервер не может удалить cookie из чужого браузера, зато может удалить запись у себя."
   },
   {
    "q": "Какие данные разумно положить в `session`?",
    "o": [
     "Пароль пользователя",
     "Номер пользователя",
     "Каталог из тысячи товаров",
     "Номер банковской карты"
    ],
    "a": 1,
    "e": "Сессия видна посетителю и ограничена примерно 4 килобайтами, поэтому хранят короткий номер."
   }
  ]
 },
 {
  "id": "fl-2-3",
  "body": "## Зачем приложению база данных\nПока мы хранили данные в списках и словарях, они исчезали при каждом перезапуске. Настоящему сайту нужна база. Вы уже умеете писать SQL и знакомы с SQLAlchemy из курса о базах данных. Осталось подружить её с Flask.\n\nНапомним идею **ORM**: таблица описана классом, строка таблицы — это объект, столбец — его атрибут. Вы работаете с объектами Python, а SQL пишет библиотека.\n\n## Flask Extensions: что такое расширения\nFlask намеренно маленький. Всё остальное добавляют **расширения** — пакеты, написанные специально для него: Flask-WTF для форм, Flask-SQLAlchemy для базы, Flask-Login для входа. Устроены они похоже:\n- пакет ставят через `pip`, имя обычно начинается с `Flask-`;\n- создают объект расширения;\n- подключают его к приложению методом `init_app(app)` или сразу передают `app` при создании;\n- настройки расширение берёт из `app.config`.\n\nПрежде чем ставить расширение, посмотрите дату последней версии и документацию. Заброшенный пакет со временем перестанет работать с новым Flask.\n\n## Flask SQLAlchemy: подключение\n```bash\npip install Flask-SQLAlchemy\n```\n```python\nfrom flask import Flask\nfrom flask_sqlalchemy import SQLAlchemy\nfrom sqlalchemy import text\n\napp = Flask(__name__)\napp.config[\"SQLALCHEMY_DATABASE_URI\"] = \"sqlite:///:memory:\"\ndb = SQLAlchemy(app)\n\nwith app.app_context():\n    print(db.session.execute(text(\"SELECT 2 + 3\")).scalar())     # 5\n```\nАдрес базы состоит из вида базы, имени, пароля и места:\n- `sqlite:///shop.db` — файл `shop.db` в папке `instance` рядом с приложением. Папка создаётся сама, в Git её не добавляют;\n- `sqlite:///:memory:` — база в памяти, пропадает после завершения. Удобна для примеров и тестов;\n- `postgresql+psycopg://user:password@localhost/shop` — PostgreSQL, обычный выбор для сервера.\n\nРасширение даёт две главные вещи. `db.Model` — основа для ваших классов. `db.session` — сессия базы: рабочий стол, на котором копятся изменения до сохранения. Её легко спутать с `session` из прошлого урока, но это совершенно разные вещи: там данные посетителя, здесь разговор с базой.\n\nРасширение само открывает сессию базы для запроса и закрывает её после ответа. А вне запроса нужна строка `with app.app_context():`. Она говорит: «сейчас работает вот это приложение». Без неё получите `RuntimeError: Working outside of application context`.\n\n## Модели\n```python\nfrom datetime import datetime, timezone\nfrom flask import Flask\nfrom flask_sqlalchemy import SQLAlchemy\nfrom sqlalchemy import String\nfrom sqlalchemy.orm import Mapped, mapped_column\n\napp = Flask(__name__)\napp.config[\"SQLALCHEMY_DATABASE_URI\"] = \"sqlite:///:memory:\"\ndb = SQLAlchemy(app)\n\nclass BlogPost(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str] = mapped_column(String(120), unique=True)\n    body: Mapped[str | None]                            # может быть пустым\n    views: Mapped[int] = mapped_column(default=0)\n    created: Mapped[datetime] = mapped_column(default=lambda: datetime.now(timezone.utc))\n\n    def __repr__(self):\n        return f\"<BlogPost {self.id}: {self.title}>\"\n\nwith app.app_context():\n    db.create_all()                                     # создать таблицы\n    print(BlogPost.__tablename__)                       # blog_post\n    print([c.name for c in BlogPost.__table__.columns if c.nullable])       # ['body']\n```\nЧто здесь нового по сравнению с «чистой» SQLAlchemy:\n- базовый класс — `db.Model`, свой создавать не нужно;\n- имя таблицы придумывается само: `BlogPost` превращается в `blog_post`;\n- таблицы создаёт `db.create_all()`. Он делает только те, которых ещё нет, и **не меняет** существующие. Изменять таблицы будем миграциями в следующем уроке.\n\nОбратите внимание на `default=lambda: ...`. Если написать `default=datetime.now()` со скобками, время посчитается один раз, при запуске программы, и у всех статей будет одинаковым.\n\n### Короткая запись\nТо же самое можно записать через `db.Column`:\n```python\nfrom flask import Flask\nfrom flask_sqlalchemy import SQLAlchemy\n\napp = Flask(__name__)\napp.config[\"SQLALCHEMY_DATABASE_URI\"] = \"sqlite:///:memory:\"\ndb = SQLAlchemy(app)\n\nclass Tag(db.Model):\n    id = db.Column(db.Integer, primary_key=True)\n    name = db.Column(db.String(50), unique=True, nullable=False)\n    note = db.Column(db.Text)\n\nprint(Tag.__table__.c.name.nullable, Tag.__table__.c.note.nullable)     # False True\n```\nЭто более старый способ. Он по-прежнему работает, короче и не требует импортов, поэтому часто встречается в учебниках и проектах. В следующих уроках он тоже будет. Для новых проектов лучше `Mapped`: редактор понимает типы и подсказывает ошибки. Главное различие — в пустых значениях: `Mapped[str]` сразу обязателен, а у `db.Column` нужно писать `nullable=False`.\n\n## CRUD: создать, прочитать, изменить, удалить\nЧетыре действия собирают в слово **CRUD**: create, read, update, delete. Сделаем их на страницах. Чтобы не отвлекаться на шаблоны, отвечаем JSON:\n```python\nfrom flask import Flask, request\nfrom flask_sqlalchemy import SQLAlchemy\nfrom sqlalchemy import String\nfrom sqlalchemy.exc import IntegrityError\nfrom sqlalchemy.orm import Mapped, mapped_column\n\napp = Flask(__name__)\napp.config[\"SQLALCHEMY_DATABASE_URI\"] = \"sqlite:///:memory:\"\ndb = SQLAlchemy(app)\n\nclass City(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str] = mapped_column(String(80), unique=True)\n\n@app.post(\"/cities\")\ndef create():\n    city = City(name=request.form[\"name\"])\n    db.session.add(city)\n    try:\n        db.session.commit()\n    except IntegrityError:                  # такое имя уже есть\n        db.session.rollback()\n        return {\"error\": \"exists\"}, 409\n    return {\"id\": city.id}, 201             # номер появился после commit\n\n@app.get(\"/cities/<int:city_id>\")\ndef read(city_id):\n    city = db.get_or_404(City, city_id)\n    return {\"name\": city.name}\n\n@app.post(\"/cities/<int:city_id>/rename\")\ndef update(city_id):\n    city = db.get_or_404(City, city_id)\n    city.name = request.form[\"name\"]        # просто меняем атрибут\n    db.session.commit()\n    return {\"name\": city.name}\n\n@app.post(\"/cities/<int:city_id>/delete\")\ndef delete(city_id):\n    db.session.delete(db.get_or_404(City, city_id))\n    db.session.commit()\n    return \"\", 204\n\nwith app.app_context():\n    db.create_all()\n\nclient = app.test_client()\nprint(client.post(\"/cities\", data={\"name\": \"Omsk\"}).get_json())                 # {'id': 1}\nprint(client.post(\"/cities\", data={\"name\": \"Omsk\"}).status_code)                # 409\nprint(client.post(\"/cities/1/rename\", data={\"name\": \"Tomsk\"}).get_json())       # {'name': 'Tomsk'}\nprint(client.post(\"/cities/1/delete\").status_code)                              # 204\nprint(client.get(\"/cities/1\").status_code)                                      # 404\n```\nЗапомните порядок:\n- `add` кладёт новый объект в сессию, но в базе его ещё нет;\n- `commit` записывает все накопленные изменения разом — это транзакция: либо всё, либо ничего;\n- `rollback` отменяет несохранённое. После ошибки в `commit` он обязателен: без него следующие запросы к базе тоже упадут;\n- для изменения `add` не нужен: сессия сама следит за объектами, которые взяли из базы.\n\nЕсли забыть `commit`, ошибки не будет. Страница ответит «сохранено», а данные исчезнут.\n\n`db.get_or_404` — помощник расширения: вернёт объект или сразу ответит 404. Обычный вариант `db.session.get(City, 1)` вместо ошибки даёт `None`.\n\n> Уникальность проверяет сама база, через `unique=True`. Проверка «сначала поищу, потом добавлю» не спасёт от двух одновременных запросов.\n\n## Запросы\nЗапрос строят функцией `db.select`, а выполняет его сессия. Метод `scalars` даёт объекты:\n```python\nfrom flask import Flask\nfrom flask_sqlalchemy import SQLAlchemy\nfrom sqlalchemy import func, or_\nfrom sqlalchemy.orm import Mapped, mapped_column\n\napp = Flask(__name__)\napp.config[\"SQLALCHEMY_DATABASE_URI\"] = \"sqlite:///:memory:\"\ndb = SQLAlchemy(app)\n\nclass Book(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str]\n    genre: Mapped[str]\n    price: Mapped[int]\n\nwith app.app_context():\n    db.create_all()\n    db.session.add_all([\n        Book(title=\"Идиот\", genre=\"роман\", price=400),\n        Book(title=\"Нос\", genre=\"повесть\", price=150),\n        Book(title=\"Вий\", genre=\"повесть\", price=200),\n    ])\n    db.session.commit()\n\n    cheap = db.select(Book).where(Book.price < 300).order_by(Book.price.desc())\n    print([book.title for book in db.session.scalars(cheap)])           # ['Вий', 'Нос']\n\n    one = db.session.scalar(db.select(Book).where(Book.title == \"Нос\"))\n    print(one.price)                                                    # 150\n\n    wide = db.select(Book).where(or_(Book.genre == \"роман\", Book.title.contains(\"и\")))\n    print([book.title for book in db.session.scalars(wide)])            # ['Идиот', 'Вий']\n\n    stats = db.select(Book.genre, func.count()).group_by(Book.genre).order_by(Book.genre)\n    for genre, count in db.session.execute(stats):\n        print(genre, count)\n    # повесть 2\n    # роман 1\n```\nШпаргалка:\n- `where(a, b)` — условия через И, для ИЛИ есть `or_`;\n- `order_by`, `limit`, `offset` — порядок, количество, сколько пропустить;\n- `contains`, `startswith`, `in_([...])`, `is_(None)` — поиск в тексте, список значений, пустое значение;\n- `scalars(...)` — много объектов, `.all()` превращает их в список;\n- `scalar(...)` — первое значение или `None`;\n- `execute(...)` — строки из нескольких столбцов.\n\nПроверка на пустое значение — это `Book.note.is_(None)`, а не `Book.note is None`. Второе Python посчитает сам, ещё до запроса, и получится `False`.\n\nЗначения из запроса посетителя передаются в базу отдельно от текста SQL, поэтому **SQL-инъекция** невозможна. Защита пропадёт, если собрать SQL самому: `text(f\"... WHERE name = '{name}'\")`. Когда нужен свой SQL, пишите параметры: `db.session.execute(text(\"... WHERE name = :name\"), {\"name\": name})`.\n\nВ старом коде вы встретите `Book.query.filter_by(title=\"Нос\").first()`. Такой стиль считается устаревшим, в новом пишут `db.select`.\n\n## Связи\nУ автора много статей, у статьи один автор. Это связь «один ко многим». Номер автора хранит статья — в столбце с `ForeignKey`. А `relationship` добавляет удобные атрибуты:\n```python\nfrom flask import Flask\nfrom flask_sqlalchemy import SQLAlchemy\nfrom sqlalchemy import Column, ForeignKey, Table\nfrom sqlalchemy.orm import Mapped, mapped_column, relationship\n\napp = Flask(__name__)\napp.config[\"SQLALCHEMY_DATABASE_URI\"] = \"sqlite:///:memory:\"\ndb = SQLAlchemy(app)\n\npost_tag = Table(\n    \"post_tag\", db.metadata,\n    Column(\"post_id\", ForeignKey(\"post.id\"), primary_key=True),\n    Column(\"tag_id\", ForeignKey(\"tag.id\"), primary_key=True),\n)\n\nclass Author(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str]\n    posts: Mapped[list[\"Post\"]] = relationship(back_populates=\"author\", cascade=\"all, delete-orphan\")\n\nclass Post(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str]\n    author_id: Mapped[int] = mapped_column(ForeignKey(\"author.id\"), index=True)\n    author: Mapped[\"Author\"] = relationship(back_populates=\"posts\")\n    tags: Mapped[list[\"Tag\"]] = relationship(secondary=post_tag)\n\nclass Tag(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str]\n\nwith app.app_context():\n    db.create_all()\n    python = Tag(name=\"python\")\n    anna = Author(name=\"Анна\", posts=[Post(title=\"Flask\", tags=[python]), Post(title=\"SQL\")])\n    db.session.add(anna)                    # статьи и метка добавятся вместе с ней\n    db.session.commit()\n\n    post = db.session.scalar(db.select(Post).where(Post.title == \"Flask\"))\n    print(post.author.name, [tag.name for tag in post.tags])        # Анна ['python']\n\n    tagged = db.select(Post).join(Post.tags).where(Tag.name == \"python\")\n    print([post.title for post in db.session.scalars(tagged)])      # ['Flask']\n\n    db.session.delete(anna)\n    db.session.commit()\n    print(db.session.scalars(db.select(Post)).all())                # []\n```\nРазберём:\n- в `ForeignKey(\"author.id\")` пишут имя **таблицы**, с маленькой буквы, а в `relationship` — класс;\n- `back_populates` связывает две стороны: добавили статью в `anna.posts` — у неё сразу появился `author`;\n- `cascade=\"all, delete-orphan\"` удаляет статьи вместе с автором. Без него SQLAlchemy попробовала бы записать в `author_id` пустое значение, и обязательный столбец ответил бы ошибкой;\n- «многие ко многим» (у статьи много меток, у метки много статей) требует третьей таблицы из двух номеров. Её передают в `secondary`.\n\n## Проблема N+1\nСвязи удобны, но прячут запросы. Покажем список статей с именами авторов и посчитаем, сколько раз мы сходили в базу:\n```python\nfrom flask import Flask\nfrom flask_sqlalchemy import SQLAlchemy\nfrom flask_sqlalchemy.record_queries import get_recorded_queries\nfrom sqlalchemy import ForeignKey\nfrom sqlalchemy.orm import Mapped, joinedload, mapped_column, relationship, selectinload\n\napp = Flask(__name__)\napp.config.update(SQLALCHEMY_DATABASE_URI=\"sqlite:///:memory:\", SQLALCHEMY_RECORD_QUERIES=True)\ndb = SQLAlchemy(app)\n\nclass Author(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str]\n\nclass Post(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    author_id: Mapped[int] = mapped_column(ForeignKey(\"author.id\"))\n    author: Mapped[\"Author\"] = relationship()\n\ndef count_queries(query):\n    db.session.expunge_all()                            # забыть загруженные объекты\n    before = len(get_recorded_queries())\n    for post in db.session.scalars(query):\n        post.author.name                                # так делает шаблон\n    return len(get_recorded_queries()) - before\n\nwith app.app_context():\n    db.create_all()\n    db.session.add_all([Post(author=Author(name=f\"Автор {n}\")) for n in range(50)])\n    db.session.commit()\n    print(count_queries(db.select(Post)))                                       # 51\n    print(count_queries(db.select(Post).options(selectinload(Post.author))))    # 2\n    print(count_queries(db.select(Post).options(joinedload(Post.author))))      # 1\n```\nОдин запрос взял 50 статей. Потом для каждой статьи отдельным запросом загрузился автор. Итого 1 + 50. Это и есть **проблема N+1**. Дома на трёх статьях её не видно, а на сервере страница начинает открываться секундами.\n\nЛекарство — сказать заранее, что понадобится:\n- `selectinload` — второй запрос, который берёт всех авторов сразу: `WHERE id IN (...)`. Хорош для списков;\n- `joinedload` — один запрос с `JOIN`. Хорош для связи «к одному».\n\nА если нужно только **число** статей у автора, объекты вообще не загружают: достаточно `func.count` с `group_by`.\n\nЧтобы заметить проблему, включите настройку `SQLALCHEMY_ECHO = True`: каждый SQL-запрос появится в терминале. Увидели десятки одинаковых — это она.\n\n## Типичные ошибки\n- Забыт `db.session.commit()` — данные не сохранились, и никакой ошибки нет.\n- Нет `rollback()` после неудачного `commit`.\n- В `ForeignKey` написано имя класса вместо имени таблицы.\n- `db.create_all()` ждут как способ добавить столбец в готовую таблицу.\n- Отбор в Python: загрузили всю таблицу и проверяем в цикле. Фильтровать должна база, через `where`.\n\n## Итоги\n- Расширение подключают через `init_app` или передают `app`, настройки берутся из `app.config`.\n- Модель наследует `db.Model`, таблицы создаёт `db.create_all()`.\n- Изменения копятся в `db.session` и записываются `commit`; после ошибки нужен `rollback`.\n- Запрос: `db.select(...)` и `db.session.scalars(...)`.\n- Связь — это `ForeignKey` и `relationship`. Списки загружают с `selectinload` или `joinedload`, чтобы не получить N+1.",
  "tasks": [
   {
    "q": "Flask-SQLAlchemy сама придумывает имя таблицы по имени класса: перед каждой большой буквой, кроме первой, ставит подчёркивание и переводит всё в нижний регистр. Повторите это правило.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n имён классов из латинских букв. Первая буква большая, две большие буквы подряд не встречаются.\n\nВыходные данные:\nДля каждого класса — имя таблицы в отдельной строке.",
    "lang": "python",
    "starter": "",
    "solution": "def table_name(class_name):\n    result = \"\"\n    for letter in class_name:\n        if letter.isupper() and result:\n            result += \"_\"\n        result += letter.lower()\n    return result\n\nfor _ in range(int(input())):\n    print(table_name(input()))",
    "method": "Пока строка result пуста, мы стоим на первой букве, и подчёркивание не нужно. Это имя пишут в ForeignKey: для класса OrderItem нужна строка order_item.id. Если имя не нравится, его задают атрибутом __tablename__.",
    "tests": [
     {
      "input": "3\nUser\nBlogPost\nOrderItemNote",
      "expected": "user\nblog_post\norder_item_note"
     },
     {
      "input": "1\nTag",
      "expected": "tag"
     },
     {
      "input": "2\nAuthorB\nPostTag",
      "expected": "author_b\npost_tag"
     }
    ]
   },
   {
    "q": "Опишите модель товара. Объект db и все импорты уже есть.\n\nЧто нужно написать:\nКласс Product — наследник db.Model со столбцами:\nid — целое число, первичный ключ;\nname — строка не длиннее 100 символов, обязательная и уникальная;\nprice — целое число, обязательное;\nin_stock — логическое значение, по умолчанию True.\nПодойдёт и запись через Mapped, и запись через db.Column.",
    "lang": "text",
    "starter": "class Product:\n    id = 0\n    name = \"\"",
    "solution": "class Product(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str] = mapped_column(String(100), unique=True)\n    price: Mapped[int]\n    in_stock: Mapped[bool] = mapped_column(default=True)",
    "method": "Аннотация Mapped[str] сама делает столбец обязательным. В записи через db.Column это нужно сказать явно: nullable=False. Уникальность проверяет база, поэтому два одинаковых товара не появятся даже при одновременных запросах.",
    "tests": [
     {
      "check": "has(/^class Product\\(\\s*db\\.Model\\s*\\)\\s*:/m) && (has(/^id\\s*:\\s*Mapped\\[\\s*int\\s*\\]\\s*=\\s*(db\\.)?mapped_column\\([^\\n]*primary_key\\s*=\\s*True/m) || has(/^id\\s*=\\s*db\\.Column\\(\\s*db\\.Integer(\\(\\))?\\s*,[^\\n]*primary_key\\s*=\\s*True/m))",
      "label": "Класс и первичный ключ"
     },
     {
      "check": "has(/^name\\s*:\\s*Mapped\\[\\s*str\\s*\\]\\s*=\\s*(db\\.)?mapped_column\\((?![^\\n]*nullable\\s*=\\s*True)(?=[^\\n]*unique\\s*=\\s*True)[^\\n]*String\\(\\s*(length\\s*=\\s*)?100\\s*\\)/m) || has(/^name\\s*=\\s*db\\.Column\\((?=[^\\n]*unique\\s*=\\s*True)(?=[^\\n]*nullable\\s*=\\s*False)\\s*db\\.String\\(\\s*(length\\s*=\\s*)?100\\s*\\)/m)",
      "label": "Имя: не длиннее 100, обязательное и уникальное"
     },
     {
      "check": "(has(/^price\\s*:\\s*Mapped\\[\\s*int\\s*\\](?![^\\n]*nullable\\s*=\\s*True)/m) || has(/^price\\s*=\\s*db\\.Column\\(\\s*db\\.Integer(\\(\\))?\\s*,[^\\n]*nullable\\s*=\\s*False/m)) && (has(/^in_stock\\s*:\\s*Mapped\\[\\s*bool\\s*\\]\\s*=\\s*(db\\.)?mapped_column\\([^\\n]*default\\s*=\\s*True/m) || has(/^in_stock\\s*=\\s*db\\.Column\\(\\s*db\\.Boolean(\\(\\))?\\s*,[^\\n]*default\\s*=\\s*True/m))",
      "label": "Цена обязательна, in_stock по умолчанию True"
     }
    ]
   },
   {
    "q": "Какой SQL выполнит такой запрос?\ndb.select(Post.title, Post.views).where(Post.views >= 100, Post.published.is_(True)).order_by(Post.views.desc(), Post.title).limit(3)\nНапишите его сами.\n\nТаблицы:\npost — статьи: id (номер), title (заголовок), views (число просмотров), published (1 — опубликована, 0 — черновик).\n\nВыходные данные:\nСтолбцы title и views. Только опубликованные статьи, у которых не меньше 100 просмотров. Порядок: сначала самые просматриваемые, при равенстве — по заголовку. Не больше трёх строк.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT title, views\nFROM post\nWHERE views >= 100 AND published = 1\nORDER BY views DESC, title\nLIMIT 3;",
    "method": "Каждый метод запроса превращается в часть SQL: where — в WHERE, order_by — в ORDER BY. Два условия в where соединяются через AND. Полезно уметь представить SQL за строкой Python: тогда медленный запрос видно сразу.",
    "tests": [
     {
      "setup": "CREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT, views INTEGER, published INTEGER);\nINSERT INTO post VALUES (1, 'Flask', 500, 1), (2, 'SQL', 100, 1), (3, 'Git', 900, 0), (4, 'CSS', 99, 1), (5, 'HTML', 500, 1), (6, 'Linux', 300, 1);",
      "expected": "Flask|500\nHTML|500\nLinux|300"
     },
     {
      "setup": "CREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT, views INTEGER, published INTEGER);\nINSERT INTO post VALUES (1, 'B', 150, 1), (2, 'A', 150, 1), (3, 'C', 10, 1);",
      "expected": "A|150\nB|150"
     },
     {
      "setup": "CREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT, views INTEGER, published INTEGER);\nINSERT INTO post VALUES (1, 'Draft', 1000, 0), (2, 'One', 100, 1);",
      "expected": "One|100"
     }
    ]
   },
   {
    "q": "Функция должна добавить комментарий в базу, но данные не сохраняются. Напишите её правильно. Модель Comment с полями post_id и text, модель Post, объекты app и db и импорты уже есть.\n\nЧто нужно написать:\nФункцию add_comment(post_id) для POST /posts/<int:post_id>/comments. Она получает статью через db.get_or_404 и при её отсутствии отвечает 404. Затем создаёт Comment с post_id и text из request.form[\"text\"], сохраняет его в базу и перенаправляет на функцию show_post с параметром post_id.",
    "lang": "text",
    "starter": "@app.post(\"/posts/<int:post_id>/comments\")\ndef add_comment(post_id):\n    comment = Comment(post_id=post_id, text=request.form[\"text\"])\n    return redirect(url_for(\"show_post\", post_id=post_id))",
    "solution": "@app.post(\"/posts/<int:post_id>/comments\")\ndef add_comment(post_id):\n    post = db.get_or_404(Post, post_id)\n    comment = Comment(post_id=post.id, text=request.form[\"text\"])\n    db.session.add(comment)\n    db.session.commit()\n    return redirect(url_for(\"show_post\", post_id=post.id))",
    "method": "Создать объект — ещё не значит сохранить. Метод add кладёт его в сессию, commit записывает в базу. Проверка статьи нужна: комментарий к несуществующей статье либо останется сиротой, либо вызовет ошибку внешнего ключа.",
    "tests": [
     {
      "check": "(t => { const a = t.search(/db\\.get_or_404\\(\\s*Post\\s*,\\s*(ident\\s*=\\s*)?post_id\\s*[,)]/), b = t.search(/\\bComment\\(/); return a >= 0 && b > a; })(lines.join(\" \"))",
      "label": "Статья проверяется до создания комментария"
     },
     {
      "check": "(t => { const a = t.search(/\\bComment\\((?=[^#]*post_id\\s*=)(?=[^#]*text\\s*=\\s*request\\.form)|\\.comments\\.append\\(/), b = t.search(/db\\.session\\.(add\\(|add_all\\()/), c = t.search(/db\\.session\\.commit\\(\\s*\\)/), d = t.search(/return redirect/); return a >= 0 && b >= 0 && c > a && c > b && d > c; })(lines.join(\" \"))",
      "label": "Комментарий добавлен и сохранён"
     },
     {
      "check": "has(/return redirect\\(\\s*url_for\\(\\s*[\"']show_post[\"']\\s*,\\s*post_id\\s*=\\s*(post_id|post\\.id)\\s*\\)/)",
      "label": "После сохранения — перенаправление"
     }
    ]
   },
   {
    "q": "Покажите, как сессия базы копит изменения. База — словарь «имя: цена». Сессия хранит отложенные действия в порядке поступления.\n\nКоманды:\nadd имя цена — отложить добавление товара;\nset имя цена — отложить изменение цены;\ndelete имя — отложить удаление;\ncommit — выполнить все отложенные действия как одну транзакцию. Если добавляют имя, которое уже есть, либо меняют или удаляют то, чего нет, база не меняется совсем и ответ «ошибка: имя». Иначе ответ «сохранено: N», где N — число действий. В обоих случаях список отложенных действий становится пустым;\nrollback — забыть отложенные действия, ответ «отменено: N»;\nshow — ответ: содержимое базы (без отложенного) в виде имя=цена через пробел по алфавиту или «пусто».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд. Имена — слова без пробелов, цены — целые числа.\n\nВыходные данные:\nОтветы на команды commit, rollback и show, каждый в отдельной строке.",
    "lang": "python",
    "starter": "",
    "solution": "base = {}\npending = []\n\ndef commit():\n    global base\n    new = dict(base)\n    for action, name, *price in pending:\n        if (action == \"add\") == (name in new):\n            return f\"ошибка: {name}\"\n        if action == \"delete\":\n            del new[name]\n        else:\n            new[name] = int(price[0])\n    base = new\n    return f\"сохранено: {len(pending)}\"\n\nfor _ in range(int(input())):\n    words = input().split()\n    if words[0] == \"commit\":\n        print(commit())\n        pending.clear()\n    elif words[0] == \"rollback\":\n        print(f\"отменено: {len(pending)}\")\n        pending.clear()\n    elif words[0] == \"show\":\n        print(\" \".join(f\"{name}={base[name]}\" for name in sorted(base)) or \"пусто\")\n    else:\n        pending.append(words)",
    "method": "Действия выполняем на копии базы. Если всё удалось, копия становится базой, а при ошибке мы её просто бросаем: получилось «всё или ничего». Условие с двумя сравнениями короткое: для add наличие имени — ошибка, для остальных действий ошибка — его отсутствие.",
    "tests": [
     {
      "input": "6\nadd tea 100\nshow\ncommit\nshow\nset tea 120\nrollback",
      "expected": "пусто\nсохранено: 1\ntea=100\nотменено: 1"
     },
     {
      "input": "6\nadd tea 100\ncommit\nadd coffee 300\nadd tea 50\ncommit\nshow",
      "expected": "сохранено: 1\nошибка: tea\ntea=100"
     },
     {
      "input": "7\nadd a 1\nadd b 2\ndelete a\nset b 5\ncommit\nshow\ncommit",
      "expected": "сохранено: 4\nb=5\nсохранено: 0"
     }
    ]
   },
   {
    "q": "Страница авторов делает N+1 запросов: сначала берёт авторов, потом для каждого считает статьи. Замените всё одним запросом.\n\nТаблицы:\nauthor — авторы: id, name;\npost — статьи: id, title, author_id (номер автора).\n\nВыходные данные:\nСтолбцы: имя автора и число его статей. Авторы без статей тоже нужны, с числом 0. Порядок: сначала те, у кого статей больше, при равенстве — по имени.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT author.name, COUNT(post.id) AS posts\nFROM author\nLEFT JOIN post ON post.author_id = author.id\nGROUP BY author.id, author.name\nORDER BY posts DESC, author.name;",
    "method": "LEFT JOIN сохраняет авторов без статей. Считать нужно post.id, а не звёздочку: для автора без статей строка всё равно есть, и COUNT(*) дал бы 1. В SQLAlchemy это db.select(Author.name, func.count(Post.id)) с outerjoin и group_by.",
    "tests": [
     {
      "setup": "CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER);\nINSERT INTO author VALUES (1, 'Вера'), (2, 'Олег'), (3, 'Анна');\nINSERT INTO post VALUES (1, 'a', 2), (2, 'b', 2), (3, 'c', 1);",
      "expected": "Олег|2\nВера|1\nАнна|0"
     },
     {
      "setup": "CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER);\nINSERT INTO author VALUES (1, 'Яна'), (2, 'Ева');",
      "expected": "Ева|0\nЯна|0"
     },
     {
      "setup": "CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER);\nINSERT INTO author VALUES (1, 'Ян'), (2, 'Ян'), (3, 'Ия');\nINSERT INTO post VALUES (1, 'a', 1), (2, 'b', 2), (3, 'c', 2), (4, 'd', 3);",
      "expected": "Ян|2\nИя|1\nЯн|1"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько запросов к базе сделает страница со списком статей. Шаблон печатает имя автора у каждой статьи.\n\nРежимы загрузки:\nlazy — обычный: один запрос за статьями и по запросу на автора при первом обращении к нему. Уже загруженного автора сессия берёт из памяти;\nselectin — selectinload: один запрос за статьями и, если статьи есть, один за всеми авторами;\njoined — joinedload: один запрос.\n\nВходные данные:\nВ первой строке — номера авторов статей через пробел, по одному на каждую статью (от 1 до 500 номеров) или слово «нет», если статей нет. Во второй — целое число k (от 1 до 10). Далее k режимов, по одному в строке.\n\nВыходные данные:\nДля каждого режима — строка «режим: число запросов».",
    "lang": "python",
    "starter": "",
    "solution": "line = input()\nauthors = [] if line == \"нет\" else line.split()\ncounts = {\n    \"lazy\": 1 + len(set(authors)),\n    \"selectin\": 1 + bool(authors),\n    \"joined\": 1,\n}\nfor _ in range(int(input())):\n    mode = input()\n    print(f\"{mode}: {counts[mode]}\")",
    "method": "В обычном режиме лишних запросов столько, сколько разных авторов, поэтому помогает множество. Если всё написал один человек, проблема на тесте не видна — и проявится только на настоящих данных. При сложении True работает как 1, а False как 0.",
    "tests": [
     {
      "input": "1 2 3 2 1\n3\nlazy\nselectin\njoined",
      "expected": "lazy: 4\nselectin: 2\njoined: 1"
     },
     {
      "input": "нет\n2\nlazy\nselectin",
      "expected": "lazy: 1\nselectin: 1"
     },
     {
      "input": "7 7 7\n2\njoined\nlazy",
      "expected": "joined: 1\nlazy: 2"
     }
    ]
   },
   {
    "q": "Свяжите две модели: у одного клиента много заказов. Объект db и импорты уже есть, имена таблиц получаются сами: customer и order.\n\nЧто нужно написать:\nДобавьте в модели три атрибута.\nВ Customer: orders — связь с заказами.\nВ Order: customer_id — обязательный столбец с внешним ключом на номер клиента; customer — связь с клиентом.\nСвязи указывают друг на друга через back_populates. Подойдёт запись и через Mapped, и через db.Column с db.relationship.",
    "lang": "text",
    "starter": "class Customer(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n\nclass Order(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)",
    "solution": "class Customer(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    orders: Mapped[list[\"Order\"]] = relationship(back_populates=\"customer\")\n\nclass Order(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    customer_id: Mapped[int] = mapped_column(ForeignKey(\"customer.id\"))\n    customer: Mapped[\"Customer\"] = relationship(back_populates=\"orders\")",
    "method": "Внешний ключ стоит на стороне «многих»: у заказа один клиент, и его номер помещается в один столбец. В ForeignKey пишут имя таблицы и столбца, в связи — имя класса. В back_populates с каждой стороны стоит имя атрибута другой стороны.",
    "tests": [
     {
      "check": "(t => { const o = t.slice(t.search(/class Order\\(/)); return t.search(/class Order\\(/) >= 0 && /\\n(customer_id\\s*:\\s*Mapped\\[\\s*int\\s*\\]\\s*=\\s*(db\\.)?mapped_column\\(\\s*(?![^\\n]*nullable\\s*=\\s*True)[^\\n]*ForeignKey\\(\\s*[\"']customer\\.id[\"']|customer_id\\s*=\\s*db\\.Column\\((?=[^\\n]*nullable\\s*=\\s*False)[^\\n]*ForeignKey\\(\\s*[\"']customer\\.id[\"'])/.test(o.split(/class Customer\\(/)[0]); })(lines.join(\"\\n\"))",
      "label": "Внешний ключ лежит в заказе"
     },
     {
      "check": "(t => { const c = (t.split(/class Customer\\(/)[1] || \"\").split(/\\nclass /)[0]; return /\\norders\\s*(:\\s*Mapped\\[\\s*(list|List)\\[\\s*[\"']?Order[\"']?\\s*\\]\\s*\\]\\s*)?=\\s*(db\\.)?relationship\\([^\\n]*back_populates\\s*=\\s*[\"']customer[\"']/.test(c) && /Order/.test(c); })(lines.join(\"\\n\"))",
      "label": "Customer.orders связан с customer"
     },
     {
      "check": "(t => { const c = (t.split(/class Order\\(/)[1] || \"\").split(/\\nclass /)[0]; return /\\ncustomer\\s*(:\\s*Mapped\\[\\s*[\"']?Customer[\"']?\\s*\\]\\s*)?=\\s*(db\\.)?relationship\\([^\\n]*back_populates\\s*=\\s*[\"']orders[\"']/.test(c) && /Customer/.test(c); })(lines.join(\"\\n\"))",
      "label": "Order.customer связан с orders"
     }
    ]
   },
   {
    "q": "Исправьте медленную страницу. Шаблон posts.html печатает у каждой статьи имя автора (post.author.name). Сейчас на 20 статей уходит 21 запрос, а отбор опубликованных делает Python.\n\nЧто нужно написать:\nФункцию list_posts целиком. Запрос берёт только статьи с Post.published, сортирует их по Post.created от новых к старым, ограничивает 20 штуками и сразу загружает авторов через selectinload или joinedload. В шаблон posts.html передаётся список posts. Все импорты уже есть.",
    "lang": "text",
    "starter": "@app.get(\"/posts\")\ndef list_posts():\n    posts = [p for p in db.session.scalars(db.select(Post)) if p.published]\n    return render_template(\"posts.html\", posts=posts[:20])",
    "solution": "@app.get(\"/posts\")\ndef list_posts():\n    query = (\n        db.select(Post)\n        .where(Post.published)\n        .options(selectinload(Post.author))\n        .order_by(Post.created.desc())\n        .limit(20)\n    )\n    posts = db.session.scalars(query).all()\n    return render_template(\"posts.html\", posts=posts)",
    "method": "Всю работу делает база: она вернёт ровно 20 строк вместо целой таблицы. Загрузка авторов указана заранее, и обращение post.author.name в шаблоне берёт готовый объект. Порядок методов в запросе не важен, SQL всё равно соберётся правильно.",
    "tests": [
     {
      "check": "has(/\\.(where|filter)\\(\\s*Post\\.published\\b|\\.filter_by\\(\\s*published\\s*=\\s*True/) && !has(/\\bif p\\w*\\.published/)",
      "label": "Отбор делает база, а не цикл"
     },
     {
      "check": "has(/\\.options\\(\\s*(db\\.)?(selectinload|joinedload)\\(\\s*Post\\.author\\s*\\)/)",
      "label": "Авторы загружаются заранее"
     },
     {
      "check": "has(/\\.order_by\\(\\s*((db\\.)?desc\\(\\s*Post\\.created\\s*\\)|Post\\.created\\.desc\\(\\s*\\))/) && has(/\\.limit\\(\\s*20\\s*\\)/) && has(/render_template\\(\\s*[\"']posts\\.html[\"']\\s*,\\s*posts\\s*=/) && !has(/\\[:\\s*20\\s*\\]/)",
      "label": "Порядок, предел и список posts в шаблоне"
     }
    ]
   },
   {
    "q": "Напишите связь «многие ко многим» между статьями и метками. Её хранит отдельная таблица пар.\n\nКоманды:\ntag статья метка — добавить метку статье (повторное добавление ничего не меняет);\nuntag статья метка — убрать метку (если её не было, ничего не происходит);\ndrop метка — удалить метку у всех статей;\nposts метка1 метка2 ... — ответ: статьи, у которых есть все перечисленные метки, по алфавиту через пробел или «нет»;\ntags статья — ответ: метки статьи по алфавиту через пробел или «нет».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 200). Далее n команд. Названия — слова без пробелов. В команде posts от 1 до 5 меток.\n\nВыходные данные:\nОтветы на команды posts и tags, каждый в отдельной строке.",
    "lang": "python",
    "starter": "",
    "solution": "pairs = set()\n\ndef posts_with(tags):\n    groups = [{post for post, t in pairs if t == tag} for tag in tags]\n    return set.intersection(*groups)\n\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"tag\":\n        pairs.add(tuple(args))\n    elif command == \"untag\":\n        pairs.discard(tuple(args))\n    elif command == \"drop\":\n        pairs = {pair for pair in pairs if pair[1] != args[0]}\n    elif command == \"posts\":\n        print(\" \".join(sorted(posts_with(args))) or \"нет\")\n    else:\n        print(\" \".join(sorted(tag for post, tag in pairs if post == args[0])) or \"нет\")",
    "method": "Множество пар — это таблица, у которой оба столбца вместе составляют первичный ключ: одинаковых пар в ней быть не может. Поиск статей со всеми метками — пересечение множеств. В SQL для этого используют GROUP BY и HAVING COUNT.",
    "tests": [
     {
      "input": "7\ntag flask python\ntag flask web\ntag django python\ntag flask web\nposts python\nposts python web\ntags flask",
      "expected": "django flask\nflask\npython web"
     },
     {
      "input": "6\ntag a x\ntag b x\nuntag a y\ndrop x\nposts x\ntags b",
      "expected": "нет\nнет"
     },
     {
      "input": "5\ntag one t\nuntag one t\ntags one\ntag two t\nposts t t",
      "expected": "нет\ntwo"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Функция создала объект и вызвала `db.session.add`, но в базе ничего нет. Почему?",
    "o": [
     "Не вызван `db.session.commit()`",
     "Не вызван `db.create_all()` после `add`",
     "Объект нужно было добавить два раза",
     "База обновляется раз в минуту"
    ],
    "a": 0,
    "e": "До commit изменения лежат только в сессии и пропадают в конце запроса."
   },
   {
    "q": "Что делает `db.create_all()`, если таблица уже существует?",
    "o": [
     "Ничего с ней не делает",
     "Добавляет в неё новые столбцы",
     "Удаляет и создаёт заново",
     "Выбрасывает ошибку"
    ],
    "a": 0,
    "e": "Метод создаёт только недостающие таблицы. Для изменений нужны миграции."
   },
   {
    "q": "Что нужно сделать после ошибки `IntegrityError` в `commit`?",
    "o": [
     "Вызвать `commit` ещё раз",
     "Удалить файл базы данных",
     "Перезапустить приложение",
     "Вызвать `db.session.rollback()`"
    ],
    "a": 3,
    "e": "Пока неудачная транзакция не отменена, сессия не сможет выполнять новые запросы."
   },
   {
    "q": "Какой вызов вернёт объект или сразу ответит 404?",
    "o": [
     "`db.session.get(Post, 5)`",
     "`db.select(Post, 5)`",
     "`db.get_or_404(Post, 5)`",
     "`db.session.scalar(5)`"
    ],
    "a": 2,
    "e": "Метод session.get при отсутствии объекта вернёт None, и проверять его придётся самим."
   },
   {
    "q": "У автора много статей. Где хранится внешний ключ?",
    "o": [
     "В таблице авторов",
     "В таблице статей",
     "В обеих таблицах",
     "В третьей таблице"
    ],
    "a": 1,
    "e": "У статьи один автор, поэтому его номер помещается в один столбец статьи."
   },
   {
    "q": "На странице 30 заказов с именами клиентов, все клиенты разные. Сколько запросов при ленивой загрузке?",
    "o": [
     "31",
     "1",
     "2",
     "60"
    ],
    "a": 0,
    "e": "Один запрос за заказами и ещё 30 — по одному на каждого клиента."
   },
   {
    "q": "Как исправить проблему N+1?",
    "o": [
     "Загрузить связь заранее через `selectinload`",
     "Увеличить память сервера",
     "Убрать внешний ключ из модели",
     "Вызвать `commit` после каждой строки"
    ],
    "a": 0,
    "e": "Тогда все связанные объекты придут одним дополнительным запросом."
   },
   {
    "q": "Зачем пишут `default=lambda: datetime.now(timezone.utc)`, а не `default=datetime.now(timezone.utc)`?",
    "o": [
     "Чтобы время считалось для каждой новой строки",
     "Чтобы столбец стал обязательным",
     "Чтобы время хранилось как текст",
     "Чтобы ускорить запросы к таблице"
    ],
    "a": 0,
    "e": "Без функции время вычислится один раз, при запуске программы."
   },
   {
    "q": "Как правильно найти статьи, у которых поле `note` пустое (NULL)?",
    "o": [
     "`where(Post.note is None)`",
     "`where(None in Post.note)`",
     "`where(not Post.note.all())`",
     "`where(Post.note.is_(None))`"
    ],
    "a": 3,
    "e": "Выражение Post.note is None Python вычислит сам, и в запрос попадёт просто False."
   },
   {
    "q": "Какой код открывает дорогу SQL-инъекции?",
    "o": [
     "`text(f\"SELECT * FROM post WHERE title = '{title}'\")`",
     "`db.select(Post).where(Post.title == title)`",
     "`db.session.get(Post, post_id)`",
     "`execute(text(\"... WHERE title = :t\"), {\"t\": title})`"
    ],
    "a": 0,
    "e": "Здесь текст посетителя становится частью SQL. В остальных вариантах значения передаются отдельно."
   }
  ]
 }
]);
