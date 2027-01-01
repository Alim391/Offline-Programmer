addLessons("flask", [
 {
  "id": "fl-2-4",
  "body": "## Когда одного файла уже мало\nПока в приложении три страницы, всё помещается в один `app.py`. Но вот страниц сорок, моделей десять, есть отдельные настройки для тестов и для сервера. Файл растёт, в нём трудно что-то найти, а два программиста постоянно правят одни и те же строки.\n\nВ этом уроке мы наведём порядок:\n- **миграции** — меняют таблицы в базе, не теряя данных;\n- **blueprints** — делят сайт на разделы, каждый в своей папке;\n- **фабрика** — функция, которая собирает приложение;\n- **конфигурация** — настройки отдельно от кода.\n\nВот как будет выглядеть проект:\n```text\nshop/\n    config.py              настройки\n    migrations/            история изменений базы (создаёт Flask-Migrate)\n    app/\n        __init__.py        фабрика create_app\n        extensions.py      расширения: db, migrate\n        models.py          модели\n        blog/\n            __init__.py    blueprint раздела «Блог»\n            routes.py      страницы раздела\n```\n\n## Flask Configuration: настройки приложения\nНастройки живут в `app.config`. Это обычный словарь с несколькими дополнительными методами.\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\napp.config[\"PAGE_SIZE\"] = 20\napp.config.update(SECRET_KEY=\"dev\", TESTING=True)\n\nprint(app.config[\"PAGE_SIZE\"])          # 20\nprint(app.config.get(\"MAIL_SERVER\"))    # None\nprint(app.testing)                      # True\n```\nРасширения тоже берут настройки отсюда: Flask-SQLAlchemy читает `SQLALCHEMY_DATABASE_URI`, Flask-WTF — `SECRET_KEY`.\n\n### Классы настроек\nУдобно описать общие настройки в одном классе, а отличия — в наследниках. Метод `from_object` читает из класса атрибуты.\n```python\nfrom flask import Flask\n\nclass Config:\n    PAGE_SIZE = 20\n    SQLALCHEMY_DATABASE_URI = \"sqlite:///app.db\"\n    debug_note = \"это имя не в верхнем регистре\"\n\nclass TestConfig(Config):\n    TESTING = True\n    SQLALCHEMY_DATABASE_URI = \"sqlite:///:memory:\"\n\napp = Flask(__name__)\napp.config.from_object(TestConfig)\n\nprint(app.config[\"PAGE_SIZE\"])                  # 20\nprint(app.config[\"SQLALCHEMY_DATABASE_URI\"])    # sqlite:///:memory:\nprint(\"debug_note\" in app.config)               # False\n```\nЗапомните правило: `from_object` берёт **только имена, целиком написанные БОЛЬШИМИ буквами**. Настройка `page_size` молча пропадёт.\n\n### Переменные окружения\nПароли и ключи нельзя хранить в коде: код лежит в Git, и его видят многие. Их передают через **переменные окружения** — именованные строки, которые операционная система отдаёт программе при запуске. В Python они лежат в словаре `os.environ`.\n```python\nimport os\nfrom flask import Flask\n\nos.environ[\"FLASK_SECRET_KEY\"] = \"очень-длинный-ключ\"     # на сервере это задают снаружи\nos.environ[\"FLASK_PAGE_SIZE\"] = \"50\"\nos.environ[\"FLASK_MAIL__PORT\"] = \"587\"\n\napp = Flask(__name__)\napp.config[\"PAGE_SIZE\"] = 20            # значение по умолчанию\napp.config.from_prefixed_env()          # читает переменные, которые начинаются с FLASK_\n\nprint(app.config[\"SECRET_KEY\"])         # очень-длинный-ключ\nprint(app.config[\"PAGE_SIZE\"] + 1)      # 51\nprint(app.config[\"MAIL\"])               # {'PORT': 587}\n```\nМетод `from_prefixed_env` делает три вещи: убирает приставку `FLASK_`, пытается прочитать значение как JSON (поэтому `50` стало числом, а `true` станет `True`), а два подчёркивания превращает во вложенный словарь. Если значение — не JSON, оно остаётся строкой.\n\nБез этого метода помните: в `os.environ` **всегда строки**. Условие `if os.environ.get(\"DEBUG\")` будет верным и для `\"0\"`, и для `\"false\"`, потому что любая непустая строка истинна.\n\n### Порядок важен\nКаждый следующий источник перезаписывает предыдущий. Обычный порядок: сначала значения по умолчанию из класса, затем переменные окружения. Тогда сервер может поменять любую настройку, не трогая код.\n\n> Обязательный ключ читайте через `os.environ[\"SECRET_KEY\"]`, а не через `get`. Тогда без ключа программа сразу упадёт с `KeyError`, а не будет молча работать с небезопасным значением.\n\n## Flask Blueprints: сайт из разделов\n**Blueprint** (блюпринт, «чертёж») — набор маршрутов, шаблонов и обработчиков, который пока никуда не подключён. Сам по себе он не работает: его **регистрируют** в приложении.\n```python\nfrom flask import Blueprint, Flask, url_for\n\nblog = Blueprint(\"blog\", __name__, url_prefix=\"/blog\")\n\n@blog.get(\"/\")\ndef index():\n    return \"Список статей\"\n\n@blog.get(\"/<int:post_id>\")\ndef show(post_id):\n    return f\"Статья {post_id}, назад: {url_for('.index')}\"\n\napp = Flask(__name__)\napp.register_blueprint(blog)\n\nclient = app.test_client()                  # отправляет запросы без сервера и сети\nprint(client.get(\"/blog/\").text)            # Список статей\nprint(client.get(\"/blog/7\").text)           # Статья 7, назад: /blog/\n```\nРазберём по частям:\n- `\"blog\"` — имя блюпринта. Оно входит в имена маршрутов;\n- `__name__` — по нему Flask находит папку с шаблонами раздела;\n- `url_prefix=\"/blog\"` — начало всех адресов раздела. Его можно задать и при регистрации: `app.register_blueprint(blog, url_prefix=\"/news\")`.\n\n### Имена маршрутов\nФункция `index` из блюпринта `blog` получает имя `blog.index`. Поэтому в двух разделах могут быть функции с одинаковым названием. В `url_for` пишут полное имя `url_for(\"blog.index\")`, а внутри того же раздела можно короче: `url_for(\".index\")` с точкой в начале.\n\nЧастая ошибка — после переноса страниц в блюпринт оставить старое `url_for(\"index\")`. Flask ответит `BuildError: Could not build url for endpoint 'index'` и подскажет похожее имя.\n\n### Шаблоны раздела\nШаблоны раздела обычно кладут в `app/templates/blog/index.html` и пишут `render_template(\"blog/index.html\")`. Папка с именем раздела обязательна: если в двух разделах будет просто `index.html`, Flask найдёт только один из них.\n\n## Фабрика приложения\nРаньше мы создавали `app` прямо в файле. У этого способа два недостатка: настройки нельзя поменять до создания (тестам нужна другая база), а файлы начинают импортировать друг друга по кругу. **Фабрика** — это функция, которая создаёт и возвращает приложение.\n\nСначала расширения. Их создают **без приложения**, в отдельном файле:\n```python\n# app/extensions.py\nfrom flask_migrate import Migrate\nfrom flask_sqlalchemy import SQLAlchemy\n\ndb = SQLAlchemy()\nmigrate = Migrate()\n```\nФабрика подключает их методом `init_app`:\n```python\n# app/__init__.py\nfrom flask import Flask\nfrom config import Config\nfrom .extensions import db, migrate\n\ndef create_app(config=Config):\n    app = Flask(__name__)\n    app.config.from_object(config)          # 1. настройки\n\n    db.init_app(app)                        # 2. расширения\n    migrate.init_app(app, db)\n\n    from . import models                    # 3. модели, чтобы их увидела миграция\n    from .blog import bp as blog_bp\n    app.register_blueprint(blog_bp)         # 4. разделы\n    return app\n```\nПорядок важен: расширение читает настройки внутри `init_app`, поэтому настройки загружают раньше.\n\nРаздел состоит из двух файлов. Файл `app/blog/__init__.py`:\n```python\nfrom flask import Blueprint\n\nbp = Blueprint(\"blog\", __name__, url_prefix=\"/blog\")\n\nfrom . import routes        # внизу: routes.py сам импортирует bp\n```\nФайл `app/blog/routes.py`:\n```python\nfrom . import bp\nfrom ..extensions import db\nfrom ..models import Post\n\n@bp.get(\"/\")\ndef index():\n    posts = db.session.scalars(db.select(Post)).all()\n    return {\"posts\": [post.title for post in posts]}\n```\nДве точки в `..extensions` значат «папка уровнем выше». Обратите внимание: `routes.py` берёт `bp` и `db` из своих файлов и нигде не импортирует `app`. Поэтому круга нет.\n\n### Запуск\nОтдельный файл для запуска не нужен: команда `flask` сама находит функцию `create_app`.\n```bash\nflask --app app run --debug\nflask --app app routes\n```\nВторая команда показывает все маршруты:\n```text\nEndpoint    Methods  Rule\n----------  -------  -----------------------\nblog.index  GET      /blog/\nstatic      GET      /static/<path:filename>\n```\nЧтобы не писать `--app app` каждый раз, задайте переменную окружения `FLASK_APP=app`.\n\n> Каждый вызов `create_app()` даёт новое независимое приложение. Для тестов это главное удобство: `create_app(TestConfig)` никогда не тронет рабочую базу.\n\n## Контекст приложения\nЕсли в файле нет переменной `app`, как узнать настройку? Для этого есть `current_app` — «приложение, которое сейчас работает». Во время запроса оно известно. А вне запроса — нет:\n```python\nfrom flask import Flask, current_app\n\napp = Flask(__name__)\napp.config[\"PAGE_SIZE\"] = 20\n\ndef page_size():\n    return current_app.config[\"PAGE_SIZE\"]\n\ntry:\n    page_size()\nexcept RuntimeError as error:\n    print(str(error).splitlines()[0])       # Working outside of application context.\n\nwith app.app_context():\n    print(page_size())                      # 20\n```\n**Контекст приложения** — это промежуток, в течение которого Flask знает текущее приложение. При каждом запросе он открывается сам. Вручную, через `with app.app_context():`, его открывают в скриптах, например перед `db.create_all()`.\n\nВместе с `current_app` доступен объект `g` — место для данных одного запроса. Положили туда соединение или пользователя в начале, прочитали в другой функции, а после ответа всё исчезло.\n```python\nfrom flask import Flask, g\n\napp = Flask(__name__)\n\nwith app.app_context():\n    g.user = \"Аня\"\n    print(g.user)               # Аня\nwith app.app_context():\n    print(g.get(\"user\"))        # None\n```\nОшибка начинающих — хранить данные пользователя в обычной глобальной переменной. Она общая для всех посетителей, и Борис увидит данные Ани. Для одного запроса есть `g`, для одного посетителя — `session`.\n\nЕщё удобная вещь — свои команды. Flask сам открывает для них контекст:\n```python\nfrom flask import Flask, current_app\n\napp = Flask(__name__)\n\n@app.cli.command(\"hello\")\ndef hello():\n    print(\"Приложение:\", current_app.name)\n```\nТакая команда запускается как `flask --app app hello`.\n\n## Flask-Migrate: меняем базу без потери данных\nВы добавили в модель поле `views`. Но `db.create_all()` **не изменит существующую таблицу**: он создаёт только те, которых нет. Удалить базу и создать заново можно дома, но не на сервере с заказами.\n\n**Миграция** — файл с двумя функциями: `upgrade` меняет базу, `downgrade` возвращает всё назад. Миграции нумеруются и хранятся в Git вместе с кодом. Поэтому у всех программистов и на сервере база меняется одинаково.\n\nFlask-Migrate — обёртка над инструментом Alembic. Установка: `pip install Flask-Migrate`. Рабочий порядок:\n```bash\nflask --app app db init                        # один раз на проект: папка migrations\nflask --app app db migrate -m \"create post\"    # сравнить модели с базой, написать файл\nflask --app app db upgrade                     # выполнить новые миграции\n```\nДальше при каждом изменении моделей повторяются только `migrate` и `upgrade`. После добавления поля `views` программа напишет:\n```text\nINFO  [alembic.autogenerate.compare.tables] Detected added column 'post.views'\nGenerating .../migrations/versions/1b01b8e02a5c_add_views.py ...  done\n```\nВнутри файла (сокращённо):\n```python\nfrom alembic import op\nimport sqlalchemy as sa\n\nrevision = \"1b01b8e02a5c\"           # номер этой миграции\ndown_revision = \"2fd4157e3f36\"      # номер предыдущей\n\ndef upgrade():\n    with op.batch_alter_table(\"post\", schema=None) as batch_op:\n        batch_op.add_column(sa.Column(\"views\", sa.Integer(), server_default=\"0\", nullable=False))\n\ndef downgrade():\n    with op.batch_alter_table(\"post\", schema=None) as batch_op:\n        batch_op.drop_column(\"views\")\n```\nПоле `down_revision` связывает миграции в цепочку. Номер последней выполненной лежит в самой базе, в таблице `alembic_version`. По нему команда `upgrade` понимает, что осталось сделать.\n\nДругие полезные команды:\n- `flask db current` — какая миграция выполнена в этой базе;\n- `flask db history` — вся цепочка;\n- `flask db downgrade` — отменить последнюю миграцию;\n- `flask db upgrade --sql` — показать SQL, не выполняя его.\n\n### Всегда читайте файл миграции\nАвтоматика видит новые и удалённые таблицы и столбцы, но не читает мысли:\n- **переименование** она понимает как «удалить старый столбец и добавить новый». Данные пропадут! Исправьте файл на `batch_op.alter_column(\"title\", new_column_name=\"name\")`;\n- **обязательный столбец** нельзя добавить в таблицу со строками, если не сказать, чем их заполнить. Поэтому в модели пишут `server_default=\"0\"`;\n- **пустая миграция** обычно значит, что файл с моделями нигде не импортирован.\n\nУже выполненную на сервере миграцию не исправляют и не удаляют. Ошибку чинят новой миграцией.\n\n> Перед `upgrade` на рабочей базе сделайте резервную копию. `downgrade` вернёт удалённый столбец, но не данные в нём.\n\n## Итоги\n- Настройки держат в классах и переменных окружения. Имена — только БОЛЬШИМИ буквами, последний источник побеждает.\n- Blueprint — раздел сайта с приставкой адреса. Имена его маршрутов пишутся через точку: `blog.index`.\n- Фабрика `create_app(config)` по порядку подключает настройки, расширения, модели и разделы.\n- `current_app` и `g` работают только внутри контекста приложения.\n- `flask db migrate` пишет миграцию, `flask db upgrade` выполняет её. Между ними файл нужно прочитать.",
  "tasks": [
   {
    "q": "Метод «from_object» берёт из класса настроек только имена, написанные целиком большими буквами. Повторите это правило.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). В каждой из следующих n строк — имя и значение через знак «=». Пробелов нет, имя состоит из латинских букв, цифр и подчёркиваний и начинается с буквы.\n\nВыходные данные:\nПодходящие настройки в исходном порядке, по одной на строке, в виде «имя = значение». Если таких нет, выведите «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "found = False\nfor _ in range(int(input())):\n    name, value = input().split(\"=\", 1)\n    if name.isupper():\n        print(name, \"=\", value)\n        found = True\nif not found:\n    print(\"пусто\")",
    "method": "Метод isupper возвращает True, когда все буквы строки большие; цифры и подчёркивания ему не мешают. Так же проверяет имена сам Flask. Аргумент 1 в split нужен потому, что знак «=» может встретиться и внутри значения.",
    "tests": [
     {
      "input": "4\nPAGE_SIZE=20\ndebug=1\nSECRET_KEY=a=b\nTitle=Shop",
      "expected": "PAGE_SIZE = 20\nSECRET_KEY = a=b"
     },
     {
      "input": "2\npage_size=20\nSecret_Key=x",
      "expected": "пусто"
     },
     {
      "input": "1\nS3_URL=local",
      "expected": "S3_URL = local"
     }
    ]
   },
   {
    "q": "Проект с фабрикой лежит в пакете «app», модели готовы, Flask-Migrate установлен. Подготовьте миграции и создайте таблицы в базе.\n\nЧто нужно написать:\nТри команды, каждая с новой строки:\nпервая создаёт папку с миграциями;\nвторая создаёт миграцию с сообщением «create users»;\nтретья выполняет миграцию.\nПриложение указывайте параметром --app или переменной FLASK_APP.",
    "lang": "bash",
    "starter": "",
    "solution": "flask --app app db init\nflask --app app db migrate -m \"create users\"\nflask --app app db upgrade",
    "method": "Команда init нужна один раз на проект. Команда migrate только пишет файл, база при этом не меняется. Таблицы появляются после upgrade. Поэтому между второй и третьей командой файл миграции читают.",
    "tests": [
     {
      "check": "(/FLASK_APP=/.test(code) || /(--app|-A)/.test(code)) && cmds.some(c => /(^| )flask( (--app[= ]|-A ?)\\S+)? db init$/.test(c.text))",
      "label": "Создана папка миграций"
     },
     {
      "check": "cmds.some(c => /(^| )flask( (--app[= ]|-A ?)\\S+)? db (migrate|revision --autogenerate) (-m ?|--message[= ])create users$/.test(c.text))",
      "label": "Миграция с сообщением create users"
     },
     {
      "check": "(f => { const a = f(/ db init$/), b = f(/ db (migrate|revision) /), c = f(/(^| )flask( (--app[= ]|-A ?)\\S+)? db upgrade( heads?)?$/); return a >= 0 && a < b && b < c; })(re => cmds.findIndex(c => re.test(c.text)))",
      "label": "Команды идут в правильном порядке, последняя выполняет миграцию"
     }
    ]
   },
   {
    "q": "Настройки приходят из трёх источников: значения по умолчанию, файл и переменные окружения. Файл важнее значений по умолчанию, окружение важнее файла. Определите итоговые настройки и источник каждой. Порядок строк во входных данных может быть любым.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). В каждой из следующих n строк через пробел: источник (default, file или env), имя настройки и значение без пробелов. Одна настройка встречается в одном источнике не больше одного раза.\n\nВыходные данные:\nДля каждой настройки по алфавиту имён — строка «имя=значение (источник)».",
    "lang": "python",
    "starter": "",
    "solution": "sources = {\"default\": {}, \"file\": {}, \"env\": {}}\nfor _ in range(int(input())):\n    source, name, value = input().split()\n    sources[source][name] = value\n\nconfig = {}\nfor source in (\"default\", \"file\", \"env\"):\n    for name, value in sources[source].items():\n        config[name] = (value, source)\n\nfor name in sorted(config):\n    value, source = config[name]\n    print(f\"{name}={value} ({source})\")",
    "method": "Сначала раскладываем строки по источникам, потом накладываем источники друг на друга от слабого к сильному. Последняя запись побеждает — так же работает app.config, если сначала вызвать from_object, а затем from_prefixed_env.",
    "tests": [
     {
      "input": "4\nenv PAGE_SIZE 50\ndefault PAGE_SIZE 20\nfile PAGE_SIZE 30\ndefault LANG ru",
      "expected": "LANG=ru (default)\nPAGE_SIZE=50 (env)"
     },
     {
      "input": "3\nfile DB test.db\ndefault DB app.db\ndefault DEBUG 0",
      "expected": "DB=test.db (file)\nDEBUG=0 (default)"
     },
     {
      "input": "1\nenv SECRET_KEY abc",
      "expected": "SECRET_KEY=abc (env)"
     }
    ]
   },
   {
    "q": "Сделайте маленькую модель регистрации блюпринтов. Полное имя маршрута — имя блюпринта, точка и имя функции. Полный адрес — приставка блюпринта и адрес внутри него.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10) — число блюпринтов. Далее n строк: имя и приставка через пробел, приставка «-» означает, что её нет. Затем целое число m (от 1 до 30) и m строк: имя блюпринта, имя функции и адрес внутри блюпринта через пробел. Адрес начинается с «/». Блюпринт может быть не зарегистрирован, то есть его нет в первом списке.\n\nВыходные данные:\nДля каждого маршрута — строка «полное_имя полный_адрес». Если блюпринт не зарегистрирован, выведите «имя_блюпринта.имя_функции 404».",
    "lang": "python",
    "starter": "",
    "solution": "prefixes = {}\nfor _ in range(int(input())):\n    name, prefix = input().split()\n    prefixes[name] = \"\" if prefix == \"-\" else prefix\n\nfor _ in range(int(input())):\n    blueprint, function, rule = input().split()\n    endpoint = f\"{blueprint}.{function}\"\n    if blueprint in prefixes:\n        print(endpoint, prefixes[blueprint] + rule)\n    else:\n        print(endpoint, 404)",
    "method": "Flask тоже просто склеивает приставку и адрес, поэтому приставку пишут без косой черты в конце: /blog и /new дают /blog/new. Забытый register_blueprint — частая причина ответа 404 для всего раздела.",
    "tests": [
     {
      "input": "2\nblog /blog\nmain -\n3\nblog index /\nmain index /\nblog show /<int:id>",
      "expected": "blog.index /blog/\nmain.index /\nblog.show /blog/<int:id>"
     },
     {
      "input": "1\napi /api/v1\n2\napi users /users\nshop cart /cart",
      "expected": "api.users /api/v1/users\nshop.cart 404"
     },
     {
      "input": "1\nauth /auth\n1\nauth login /login",
      "expected": "auth.login /auth/login"
     }
    ]
   },
   {
    "q": "Создайте раздел «Магазин» как блюпринт.\n\nЧто нужно написать:\nКод на Python:\nимпорт Blueprint из flask;\nблюпринт с именем «shop» в переменной bp, все адреса которого начинаются с /shop;\nфункция cart, которая отвечает на GET-запрос по адресу /cart внутри блюпринта и возвращает любую строку.\nПриложение создавать не нужно.",
    "lang": "text",
    "starter": "# app/shop/routes.py",
    "solution": "from flask import Blueprint\n\nbp = Blueprint(\"shop\", __name__, url_prefix=\"/shop\")\n\n@bp.get(\"/cart\")\ndef cart():\n    return \"Корзина\"",
    "method": "Маршрут прикрепляется к bp, а не к app, поэтому файл ничего не знает о приложении. Полный адрес страницы — /shop/cart, имя для url_for — shop.cart. Если написать @bp.get(\"/shop/cart\"), получится адрес /shop/shop/cart.",
    "tests": [
     {
      "check": "has(/^from flask import [^\\n]*\\bBlueprint\\b/m) || (has(/^import flask\\b/m) && has(/flask\\.Blueprint\\(/))",
      "label": "Импортирован Blueprint"
     },
     {
      "check": "(t => /\\bbp\\s*=\\s*(flask\\.)?Blueprint\\(\\s*(name\\s*=\\s*)?[\"']shop[\"']\\s*,\\s*(import_name\\s*=\\s*)?__name__\\s*,[^)]*\\burl_prefix\\s*=\\s*[\"']\\/shop[\"'][^)]*\\)/.test(t))(lines.join(\" \"))",
      "label": "Блюпринт shop с приставкой /shop"
     },
     {
      "check": "(t => /@bp\\.(get\\(\\s*(rule\\s*=\\s*)?[\"']\\/cart[\"']\\s*\\)|route\\(\\s*(rule\\s*=\\s*)?[\"']\\/cart[\"']\\s*(,\\s*methods\\s*=\\s*[\\[(]\\s*[\"']GET[\"']\\s*,?\\s*[\\])]\\s*)?\\))\\s*def cart\\(\\s*\\)[^:]*:[\\s\\S]*\\breturn\\s+\\S/.test(t))(lines.join(\" \"))",
      "label": "Маршрут /cart принадлежит блюпринту"
     }
    ]
   },
   {
    "q": "Миграции перечислены в случайном порядке. У каждой есть номер и номер предыдущей. Восстановите порядок, в котором их выполнит команда upgrade.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). В каждой из следующих n строк — номер миграции и номер предыдущей через пробел. У самой первой миграции вместо предыдущей стоит «-». Цепочка одна, без разветвлений.\n\nВыходные данные:\nОдна строка — номера от первой миграции до последней через « -> ».",
    "lang": "python",
    "starter": "",
    "solution": "following = {}\nfor _ in range(int(input())):\n    revision, previous = input().split()\n    following[previous] = revision\n\nchain = []\ncurrent = \"-\"\nwhile current in following:\n    current = following[current]\n    chain.append(current)\nprint(\" -> \".join(chain))",
    "method": "Словарь хранит для каждой миграции следующую за ней. Начинаем с «-» и идём по ссылкам, пока есть куда. Имена файлов и даты не важны: порядок задаёт только поле down_revision.",
    "tests": [
     {
      "input": "3\nc3 b2\na1 -\nb2 a1",
      "expected": "a1 -> b2 -> c3"
     },
     {
      "input": "1\n2fd4 -",
      "expected": "2fd4"
     },
     {
      "input": "4\nx9 k5\nk5 m1\nz0 x9\nm1 -",
      "expected": "m1 -> k5 -> x9 -> z0"
     }
    ]
   },
   {
    "q": "Напишите упрощённый «from_prefixed_env». Из переменных окружения берутся только те, чьи имена начинаются с «FLASK_», приставка убирается. Значение читается как JSON, а если это не JSON, остаётся строкой. Имя с двумя подчёркиваниями, например MAIL__PORT, означает ключ PORT во вложенном словаре MAIL.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). В каждой из следующих n строк — «ИМЯ=значение». Двойное подчёркивание встречается в имени не больше одного раза. Одно имя не бывает одновременно и простым значением, и словарём.\n\nВыходные данные:\nОдна строка — словарь настроек в формате JSON с ключами по алфавиту, русские буквы без замены кодами.",
    "lang": "python",
    "starter": "import json",
    "solution": "import json\n\nconfig = {}\nfor _ in range(int(input())):\n    name, text = input().split(\"=\", 1)\n    if not name.startswith(\"FLASK_\"):\n        continue\n    name = name.removeprefix(\"FLASK_\")\n    try:\n        value = json.loads(text)\n    except json.JSONDecodeError:\n        value = text\n    if \"__\" in name:\n        outer, inner = name.split(\"__\")\n        config.setdefault(outer, {})[inner] = value\n    else:\n        config[name] = value\nprint(json.dumps(config, ensure_ascii=False, sort_keys=True))",
    "method": "Сначала пробуем json.loads: он превратит 50 в число, true в True, а список в список. Обычный текст не является JSON, и тогда остаётся исходная строка. Метод setdefault создаёт вложенный словарь при первом обращении. Аргумент sort_keys сортирует ключи на всех уровнях.",
    "tests": [
     {
      "input": "5\nFLASK_PAGE_SIZE=50\nHOME=/home/anna\nFLASK_DEBUG=true\nFLASK_MAIL__PORT=587\nFLASK_MAIL__HOST=mail.local",
      "expected": "{\"DEBUG\": true, \"MAIL\": {\"HOST\": \"mail.local\", \"PORT\": 587}, \"PAGE_SIZE\": 50}"
     },
     {
      "input": "2\nPATH=/usr/bin\nLANG=ru",
      "expected": "{}"
     },
     {
      "input": "2\nFLASK_TITLE=Мой магазин\nFLASK_LANGS=[\"ru\", \"en\"]",
      "expected": "{\"LANGS\": [\"ru\", \"en\"], \"TITLE\": \"Мой магазин\"}"
     }
    ]
   },
   {
    "q": "Напишите фабрику приложения. Объект db уже создан в файле extensions, блюпринт bp — в пакете blog, класс Config — в файле config.\n\nЧто нужно написать:\nФункцию create_app с параметром config, у которого значение по умолчанию Config. Внутри по порядку:\nсоздать приложение Flask в переменной app;\nзагрузить настройки из объекта config;\nподключить db к приложению;\nзарегистрировать блюпринт bp;\nвернуть приложение.",
    "lang": "text",
    "starter": "from flask import Flask\nfrom config import Config\nfrom .extensions import db",
    "solution": "from flask import Flask\nfrom config import Config\nfrom .extensions import db\n\ndef create_app(config=Config):\n    app = Flask(__name__)\n    app.config.from_object(config)\n    db.init_app(app)\n    from .blog import bp\n    app.register_blueprint(bp)\n    return app",
    "method": "Настройки загружают до init_app: расширение читает адрес базы именно в этот момент. Импорт блюпринта внутри функции защищает от круговых импортов, хотя при хорошем делении файлов его можно поставить и наверх. Без return app функция вернёт None, и команда flask сообщит, что приложение не найдено.",
    "tests": [
     {
      "check": "has(/def create_app\\(\\s*config\\s*(:\\s*[\\w\\[\\]. ]+)?=\\s*Config\\s*,?\\s*\\)[^:]*:/) && has(/\\bapp\\s*=\\s*Flask\\(\\s*__name__/)",
      "label": "Функция принимает config и создаёт приложение"
     },
     {
      "check": "(t => { const a = t.search(/app\\.config\\.from_object\\(\\s*config\\s*\\)/), b = t.search(/db\\.init_app\\(\\s*app\\s*\\)/), c = t.search(/app\\s*=\\s*Flask\\(/); return c >= 0 && c < a && a < b; })(lines.join(\"\\n\"))",
      "label": "Сначала настройки, потом база"
     },
     {
      "check": "(t => { const a = t.search(/app\\.register_blueprint\\(\\s*\\w+/), b = t.search(/^return app$/m), c = t.search(/from_object/); return c >= 0 && c < a && a < b; })(lines.map(l => l.replace(/\\s*#.*$/, \"\")).join(\"\\n\"))",
      "label": "Блюпринт зарегистрирован, приложение возвращается"
     }
    ]
   },
   {
    "q": "Команда «flask db migrate» сравнивает модели с таблицами базы. Сделайте такое сравнение для столбцов одной таблицы.\n\nВходные данные:\nПервая строка — столбцы таблицы в базе, вторая — столбцы в модели. Столбцы записаны через пробел в виде «имя:тип». В каждой строке от 1 до 30 столбцов, имена в строке не повторяются.\n\nВыходные данные:\nСначала новые столбцы в порядке модели: «add имя тип». Затем столбцы с другим типом в порядке модели: «alter имя старый -> новый». Затем лишние столбцы в порядке базы: «drop имя». Если отличий нет, выведите «изменений нет».",
    "lang": "python",
    "starter": "",
    "solution": "def read_columns():\n    return dict(part.split(\":\") for part in input().split())\n\nbase = read_columns()\nmodel = read_columns()\n\nchanges = []\nfor name, kind in model.items():\n    if name not in base:\n        changes.append(f\"add {name} {kind}\")\nfor name, kind in model.items():\n    if name in base and base[name] != kind:\n        changes.append(f\"alter {name} {base[name]} -> {kind}\")\nfor name in base:\n    if name not in model:\n        changes.append(f\"drop {name}\")\n\nprint(\"\\n\".join(changes) or \"изменений нет\")",
    "method": "Три прохода дают нужный порядок вывода. Посмотрите на пример с переименованием: программа видит только add и drop, то есть старые данные будут удалены. Настоящий Alembic ведёт себя так же, поэтому файл миграции читают и правят вручную.",
    "tests": [
     {
      "input": "id:int title:text\nid:int name:text",
      "expected": "add name text\ndrop title"
     },
     {
      "input": "id:int price:int old:text\nid:int price:float views:int",
      "expected": "add views int\nalter price int -> float\ndrop old"
     },
     {
      "input": "id:int\nid:int",
      "expected": "изменений нет"
     }
    ]
   },
   {
    "q": "Сделайте модель «current_app». Контексты складываются в стопку: последний открытый контекст — текущий. Обращение к настройке вне контекста — ошибка.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк с командами: «push приложение» — открыть контекст; «pop» — закрыть последний; «set ключ значение» — записать настройку текущего приложения; «get ключ» — прочитать её. Настройки приложения сохраняются и после закрытия контекста. Команда pop даётся, только когда есть открытый контекст.\n\nВыходные данные:\nДля каждой команды get — значение или «None», если такой настройки нет. Если контекст не открыт, для get и set выведите «RuntimeError». Остальные команды ничего не выводят.",
    "lang": "python",
    "starter": "",
    "solution": "stack = []\nconfigs = {}\n\ndef current_config():\n    if not stack:\n        raise RuntimeError(\"Working outside of application context.\")\n    return configs.setdefault(stack[-1], {})\n\nfor _ in range(int(input())):\n    command, *args = input().split()\n    try:\n        if command == \"push\":\n            stack.append(args[0])\n        elif command == \"pop\":\n            stack.pop()\n        elif command == \"set\":\n            current_config()[args[0]] = args[1]\n        else:\n            print(current_config().get(args[0]))\n    except RuntimeError:\n        print(\"RuntimeError\")",
    "method": "Функция current_config играет роль current_app.config: каждый раз она заново смотрит, какой контекст наверху стопки. Настройки лежат отдельно от стопки, поэтому pop их не удаляет. В настоящем Flask push и pop за вас делает строка with app.app_context().",
    "tests": [
     {
      "input": "6\nget PAGE\npush shop\nset PAGE 20\nget PAGE\npop\nget PAGE",
      "expected": "RuntimeError\n20\nRuntimeError"
     },
     {
      "input": "8\npush shop\nset DB a.db\npush tests\nget DB\nset DB b.db\nget DB\npop\nget DB",
      "expected": "None\nb.db\na.db"
     },
     {
      "input": "5\npush shop\nset X 1\npop\npush shop\nget X",
      "expected": "1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какую настройку пропустит `app.config.from_object(Config)`?",
    "o": [
     "`PAGE_SIZE = 20`",
     "`SECRET_KEY = \"dev\"`",
     "`page_size = 20`",
     "`MAIL_PORT = 587`"
    ],
    "a": 2,
    "e": "Метод берёт только имена, написанные целиком большими буквами."
   },
   {
    "q": "Какого типа значение `os.environ[\"PORT\"]`?",
    "o": [
     "Всегда строка",
     "Целое число",
     "Число или строка",
     "Значение JSON"
    ],
    "a": 0,
    "e": "Операционная система передаёт только текст. В число его превращает ваш код или from_prefixed_env."
   },
   {
    "q": "Какое имя для `url_for` получит функция `index` из блюпринта `blog`?",
    "o": [
     "`blog/index`",
     "`blog.index`",
     "`index`",
     "`blog_index`"
    ],
    "a": 1,
    "e": "Имя маршрута состоит из имени блюпринта, точки и имени функции."
   },
   {
    "q": "Весь раздел сайта отвечает 404, хотя маршруты в блюпринте написаны. Что забыли?",
    "o": [
     "Вызвать `db.init_app(app)`",
     "Открыть `app.app_context()`",
     "Вызвать `app.register_blueprint(bp)`",
     "Выполнить `flask db upgrade`"
    ],
    "a": 2,
    "e": "Блюпринт начинает работать только после регистрации в приложении."
   },
   {
    "q": "Зачем создавать `db = SQLAlchemy()` без приложения в отдельном файле?",
    "o": [
     "Чтобы база данных работала быстрее при первом запросе",
     "Чтобы не нужно было указывать адрес базы в настройках",
     "Чтобы модели и фабрика брали его без кругового импорта",
     "Чтобы таблицы создавались сами при запуске приложения"
    ],
    "a": 2,
    "e": "К приложению объект подключает фабрика вызовом db.init_app(app)."
   },
   {
    "q": "Почему настройки загружают раньше, чем вызывают `init_app`?",
    "o": [
     "Иначе Flask не сможет создать объект `app`",
     "Иначе блюпринт потеряет свою приставку",
     "Расширение читает настройки во время `init_app`",
     "Настройки нельзя менять после создания `app`"
    ],
    "a": 2,
    "e": "Например, Flask-SQLAlchemy в этот момент узнаёт адрес базы."
   },
   {
    "q": "Что сделает `db.create_all()`, если в модель существующей таблицы добавили поле?",
    "o": [
     "Добавит новый столбец и заполнит нулями",
     "Ничего: таблица уже есть, она не изменится",
     "Удалит таблицу и создаст её заново",
     "Создаст файл миграции с новым столбцом"
    ],
    "a": 1,
    "e": "create_all создаёт только отсутствующие таблицы. Для изменений нужны миграции."
   },
   {
    "q": "Какая команда действительно меняет таблицы в базе?",
    "o": [
     "`flask db migrate`",
     "`flask db upgrade`",
     "`flask db init`",
     "`flask db history`"
    ],
    "a": 1,
    "e": "migrate только пишет файл миграции, а upgrade его выполняет."
   },
   {
    "q": "Поле `title` в модели переименовали в `name`. Что напишет автоматическая миграция?",
    "o": [
     "Переименовать столбец `title` в столбец `name`",
     "Скопировать данные `title` в столбец `name`",
     "Ничего, потому что тип поля не изменился",
     "Добавить столбец `name` и удалить столбец `title`"
    ],
    "a": 3,
    "e": "Инструмент видит только разницу. Такой файл нужно исправить вручную, иначе данные пропадут."
   },
   {
    "q": "Код вне запроса обратился к `current_app` и получил `RuntimeError`. Как исправить?",
    "o": [
     "Зарегистрировать ещё один блюпринт",
     "Обернуть код в `with app.app_context():`",
     "Включить режим `--debug` при запуске",
     "Записать `current_app` в переменную `g`"
    ],
    "a": 1,
    "e": "Вне запроса Flask не знает текущее приложение, поэтому контекст открывают вручную."
   }
  ]
 },
 {
  "id": "fl-2-5",
  "body": "## Кто пришёл на сайт?\nВход на сайт отвечает на два разных вопроса:\n- **аутентификация** — кто вы? Пользователь доказывает это паролем;\n- **авторизация** — что вам можно? Обычный покупатель не должен удалять товары.\n\nВ уроке про сессии вы уже запоминали пользователя в `session`. Для настоящего сайта этого мало: нужно безопасно хранить пароли, закрывать страницы, помнить пользователя после закрытия браузера и помогать тем, кто забыл пароль. Часть работы возьмёт на себя расширение **Flask-Login**.\n\n## Хеширование пароля\nБазы данных иногда крадут. Если пароли лежат в них открытым текстом, вор сразу войдёт на сайт под любым именем. А ещё попробует те же пароли в почте, потому что люди их повторяют.\n\nПоэтому хранят не пароль, а его **хеш** — результат функции, которую легко посчитать вперёд и нельзя повернуть назад. При входе сервер считает хеш от введённого пароля и сравнивает с сохранённым.\n\nОбычный SHA-256 для паролей не подходит, у него два недостатка:\n- **он слишком быстрый**. Видеокарта перебирает миллиарды вариантов в секунду. Для паролей берут нарочно медленные функции: scrypt, bcrypt, Argon2, PBKDF2;\n- **одинаковые пароли дают одинаковый хеш**. Вор считает хеши популярных паролей заранее. От этого спасает **соль** — случайная строка, своя для каждого пользователя. Её добавляют к паролю и хранят рядом с хешем.\n\nВсё это уже сделано в пакете Werkzeug, который ставится вместе с Flask:\n```python\nfrom werkzeug.security import check_password_hash, generate_password_hash\n\nfirst = generate_password_hash(\"кот123\")\nsecond = generate_password_hash(\"кот123\")\n\nprint(first.split(\"$\")[0])                      # scrypt:32768:8:1\nprint(first == second)                          # False\nprint(check_password_hash(first, \"кот123\"))     # True\nprint(check_password_hash(first, \"Кот123\"))     # False\n```\nСтрока хеша состоит из трёх частей через `$`: способ с параметрами, соль, сам хеш. Из-за соли два хеша одного пароля различаются. Поэтому сравнивать их через `==` бессмысленно, нужна функция `check_password_hash`: она возьмёт соль из сохранённой строки.\n\nУдобно спрятать это в модель. Тогда пароль в открытом виде не попадёт в базу случайно:\n```python\nfrom flask import Flask\nfrom flask_sqlalchemy import SQLAlchemy\nfrom werkzeug.security import check_password_hash, generate_password_hash\n\ndb = SQLAlchemy()\n\nclass User(db.Model):\n    id = db.Column(db.Integer, primary_key=True)\n    email = db.Column(db.String(120), unique=True, nullable=False)\n    password_hash = db.Column(db.String(255), nullable=False)\n\n    def set_password(self, password):\n        self.password_hash = generate_password_hash(password)\n\n    def check_password(self, password):\n        return check_password_hash(self.password_hash, password)\n\napp = Flask(__name__)\napp.config[\"SQLALCHEMY_DATABASE_URI\"] = \"sqlite:///:memory:\"\ndb.init_app(app)\nwith app.app_context():\n    db.create_all()\n    user = User(email=\"anna@example.com\")\n    user.set_password(\"кот123\")\n    db.session.add(user)\n    db.session.commit()\n    print(user.check_password(\"кот123\"), user.check_password(\"пёс\"))    # True False\n```\nДля столбца берите длину 255: хеш scrypt занимает около 160 символов.\n\n> Не записывайте пароль в журнал и не отправляйте его письмом. Его не должен знать никто, даже администратор.\n\n## Flask Login\nУстановка: `pip install Flask-Login`. Расширение хранит в сессии номер пользователя и при каждом запросе превращает его в объект `current_user`.\n\nОт вас нужны три вещи:\n- **класс пользователя**, который наследует `UserMixin`. Этот миксин добавляет готовые свойства, например `is_authenticated`, и метод `get_id`;\n- **загрузчик** с декоратором `user_loader`: функция, которая по номеру находит пользователя;\n- **страница входа**: её имя записывают в `login_view`.\n\nВот целое приложение. Чтобы всё поместилось на экран, пользователь лежит в словаре, а страницы возвращают простой текст:\n```python\nfrom flask import Flask, redirect, request, url_for\nfrom flask_login import (LoginManager, UserMixin, current_user,\n                         login_required, login_user, logout_user)\nfrom werkzeug.security import check_password_hash, generate_password_hash\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = \"dev\"\nlogin_manager = LoginManager(app)\nlogin_manager.login_view = \"login\"              # куда отправить гостя\n\nclass User(UserMixin):\n    def __init__(self, id, email, password):\n        self.id = id\n        self.email = email\n        self.password_hash = generate_password_hash(password)\n\nusers = {1: User(1, \"anna@example.com\", \"кот123\")}\n\n@login_manager.user_loader\ndef load_user(user_id):\n    return users.get(int(user_id))              # user_id всегда приходит строкой\n\n@app.route(\"/login\", methods=[\"GET\", \"POST\"])\ndef login():\n    if request.method == \"GET\":\n        return \"Форма входа\"\n    user = next((u for u in users.values() if u.email == request.form[\"email\"]), None)\n    if user is None or not check_password_hash(user.password_hash, request.form[\"password\"]):\n        return \"Неверный логин или пароль\", 401\n    login_user(user)                            # запомнили в сессии\n    return redirect(url_for(\"profile\"))\n\n@app.get(\"/profile\")\n@login_required\ndef profile():\n    return f\"Здравствуйте, {current_user.email}\"\n\n@app.post(\"/logout\")\n@login_required\ndef logout():\n    logout_user()\n    return redirect(url_for(\"login\"))\n\nclient = app.test_client()\nprint(client.get(\"/profile\").location)          # /login?next=%2Fprofile\nbad = client.post(\"/login\", data={\"email\": \"anna@example.com\", \"password\": \"пёс\"})\nprint(bad.status_code, bad.text)                # 401 Неверный логин или пароль\nclient.post(\"/login\", data={\"email\": \"anna@example.com\", \"password\": \"кот123\"})\nprint(client.get(\"/profile\").text)              # Здравствуйте, anna@example.com\nclient.post(\"/logout\")\nprint(client.get(\"/profile\").status_code)       # 302\n```\nС базой данных загрузчик выглядит так: `return db.session.get(User, int(user_id))`. Если пользователя удалили, он вернёт `None`, и Flask-Login посчитает посетителя гостем. В проекте с фабрикой `login_manager = LoginManager()` создают в `extensions.py`, а в `create_app` пишут `login_manager.init_app(app)`.\n\nОбратите внимание на детали:\n- **одно сообщение** для неверного логина и неверного пароля. Фраза «такого пользователя нет» подсказывает вору, какие адреса проверять дальше;\n- **выход через POST**. Ссылку GET можно спрятать в картинке на чужом сайте, и пользователя «выкинет» без его желания;\n- на настоящей странице форма входа делается через Flask-WTF и защищена CSRF-токеном.\n\nВ шаблонах `current_user` доступен сразу:\n```html\n{% if current_user.is_authenticated %}\n  <p>Вы вошли как {{ current_user.email }}</p>\n{% else %}\n  <a href=\"{{ url_for('login') }}\">Войти</a>\n{% endif %}\n```\nЧтобы помнить пользователя после закрытия браузера, есть параметр: `login_user(user, remember=True)`. Он ставит отдельный cookie `remember_token`, который по умолчанию живёт 365 дней. Срок меняет настройка `REMEMBER_COOKIE_DURATION`, а для HTTPS включите `REMEMBER_COOKIE_SECURE = True`.\n\n## login_required\nДекоратор `login_required` пускает к странице только вошедших. Гостя он отправляет на страницу из `login_view`, а если она не указана, отвечает 401.\n\n**Порядок декораторов важен.** Маршрут всегда стоит сверху:\n```python\nfrom flask import Flask\nfrom flask_login import LoginManager, login_required\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = \"dev\"\nlogin_manager = LoginManager(app)\nlogin_manager.user_loader(lambda user_id: None)     # пользователей в примере нет\n\n@app.get(\"/good\")\n@login_required\ndef good():\n    return \"секрет\"\n\n@login_required             # ошибка: защита не работает\n@app.get(\"/bad\")\ndef bad():\n    return \"секрет\"\n\nclient = app.test_client()\nprint(client.get(\"/good\").status_code)      # 401\nprint(client.get(\"/bad\").status_code)       # 200\n```\nДекораторы применяются снизу вверх. Во втором случае Flask запомнил функцию раньше, чем её обернули, и отдаёт секрет всем. Никакой ошибки на экране нет, поэтому защиту проверяют тестом.\n\n### Возврат на нужную страницу\nГость открыл `/profile`, и его отправили на `/login?next=%2Fprofile`. После входа хорошо вернуть его обратно. Но адрес `next` приходит от пользователя. Злоумышленник пришлёт ссылку `/login?next=https://evil.example`: человек войдёт на настоящем сайте и окажется на поддельном. Это **открытое перенаправление** (open redirect). Разрешайте только адреса своего сайта:\n```python\nfrom urllib.parse import urlsplit\n\ndef safe_next(target, default=\"/\"):\n    if not target or not target.startswith(\"/\") or target.startswith(\"//\") or \"\\\\\" in target:\n        return default\n    parts = urlsplit(target)\n    return default if parts.scheme or parts.netloc else target\n\nprint(safe_next(\"/profile\"))                # /profile\nprint(safe_next(\"https://evil.example\"))    # /\nprint(safe_next(\"//evil.example\"))          # /\n```\nАдрес с двумя косыми чертами `//evil.example` браузер понимает как другой сайт, а обратную черту может заменить на обычную. Поэтому их проверяют отдельно.\n\n## Роли\nВойти мало: страницу управления должен видеть только администратор. Простой способ — поле `role` у пользователя и свой декоратор с аргументом:\n```python\nfrom functools import wraps\nfrom flask import Flask, abort\nfrom flask_login import LoginManager, UserMixin, current_user, login_user\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = \"dev\"\nlogin_manager = LoginManager(app)\n\nclass User(UserMixin):\n    def __init__(self, id, role):\n        self.id = id\n        self.role = role\n\nusers = {\"1\": User(\"1\", \"customer\"), \"2\": User(\"2\", \"admin\")}\nlogin_manager.user_loader(users.get)\n\ndef role_required(*roles):\n    def decorator(view):\n        @wraps(view)\n        def wrapper(*args, **kwargs):\n            if not current_user.is_authenticated:\n                return login_manager.unauthorized()     # гость: на страницу входа или 401\n            if current_user.role not in roles:\n                abort(403)                              # вошёл, но прав нет\n            return view(*args, **kwargs)\n        return wrapper\n    return decorator\n\n@app.get(\"/admin\")\n@role_required(\"admin\", \"manager\")\ndef admin():\n    return \"Панель управления\"\n\n@app.post(\"/enter/<user_id>\")           # только для примера: вход без пароля\ndef enter(user_id):\n    login_user(users[user_id])\n    return \"ок\"\n\nprint(app.test_client().get(\"/admin\").status_code)      # 401\nfor user_id in users:\n    client = app.test_client()\n    client.post(f\"/enter/{user_id}\")\n    print(user_id, client.get(\"/admin\").status_code)\n# 1 403\n# 2 200\n```\nКод **401** значит «сначала войдите», **403** — «вы вошли, но вам нельзя». Без `wraps` у всех защищённых функций было бы имя `wrapper`, и вторая из них вызвала бы ошибку `View function mapping is overwriting an existing endpoint function`.\n\nРоль не отвечает на вопрос «чей это заказ?». Если страница `/orders/17` проверяет только вход, любой покупатель переберёт номера и увидит чужие заказы. Поэтому проверяйте и владельца: `if order.user_id != current_user.id: abort(404)`. Код 404 не выдаёт, что такой заказ вообще есть.\n\nСкрыть кнопку в шаблоне недостаточно: запрос можно отправить и без кнопки. Права проверяет сервер.\n\n## Восстановление пароля\nСтарый пароль узнать нельзя, есть только хеш. Поэтому пользователю присылают письмо со ссылкой, по которой он задаёт новый. В ссылке лежит **токен** — подписанная строка: в ней номер пользователя и время. Подделать её без `SECRET_KEY` нельзя.\n\nТокены делает пакет `itsdangerous`, он тоже ставится вместе с Flask:\n```python\nfrom itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer\n\nserializer = URLSafeTimedSerializer(\"SECRET_KEY приложения\", salt=\"reset-password\")\n\ntoken = serializer.dumps({\"user_id\": 1, \"mark\": \"9f2c\"})\nprint(token.count(\".\"))                                 # 2\nprint(serializer.loads(token, max_age=3600))            # {'user_id': 1, 'mark': '9f2c'}\n\ndef read(token, max_age):\n    try:\n        return serializer.loads(token, max_age=max_age)\n    except SignatureExpired:\n        return \"ссылка устарела\"\n    except BadSignature:\n        return \"ссылка неверна\"\n\nprint(read(token + \"x\", 3600))                          # ссылка неверна\nprint(read(token, -1))                                  # ссылка устарела\n```\nПараметр `max_age` — срок в секундах. Обработка `SignatureExpired` стоит первой, потому что это частный случай `BadSignature`. Параметр `salt` разделяет назначения: токен для подтверждения почты не подойдёт для сброса пароля. Данные в токене **подписаны, но не зашифрованы**, секреты туда не кладут.\n\nПорядок работы:\n- пользователь вводит почту. Сайт **всегда** отвечает «если такой адрес есть, мы отправили письмо», иначе по ответу можно узнать, кто здесь зарегистрирован;\n- сервер отправляет ссылку `https://.../reset/<токен>` со сроком от 15 до 60 минут;\n- по ссылке открывается форма нового пароля. После сохранения ссылка больше не должна работать.\n\nКак сделать ссылку одноразовой? Положите в токен метку — кусочек хеша от текущего `password_hash`, в примере это поле `mark`. После смены пароля метка в базе станет другой, и старая ссылка не подойдёт.\n\nПосле смены пароля завершают и другие сеансы пользователя: вдруг пароль сменили именно из-за взлома.\n\n## Итоги\n- Пароль хранят только как медленный хеш с солью: `generate_password_hash` и `check_password_hash`.\n- Flask-Login помнит пользователя: `login_user`, `logout_user`, `current_user`, загрузчик `user_loader`.\n- `@login_required` стоит под маршрутом, а не над ним.\n- 401 — не вошёл, 403 — нет прав. Кроме роли проверяют владельца данных.\n- Ответы при входе и сбросе не выдают, есть ли такой пользователь.\n- Токен для сброса подписан, живёт недолго и работает один раз.",
  "tasks": [
   {
    "q": "Посмотрите, что делает соль. Для каждого пользователя посчитайте хеш SHA-256 от строки «соль + пароль» и выведите первые 8 символов шестнадцатеричной записи. Это учебная модель, для настоящих паролей SHA-256 слишком быстрый.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). В каждой из следующих n строк через пробел: имя, соль и пароль. Соль и пароль — без пробелов.\n\nВыходные данные:\nДля каждого пользователя — строка «имя хеш», где хеш — первые 8 символов. Строки переводите в байты в кодировке UTF-8.",
    "lang": "python",
    "starter": "import hashlib",
    "solution": "import hashlib\n\nfor _ in range(int(input())):\n    name, salt, password = input().split()\n    digest = hashlib.sha256((salt + password).encode()).hexdigest()\n    print(name, digest[:8])",
    "method": "В первом примере у Ани и Бориса одинаковый пароль, но хеши разные, потому что соль разная. Вору придётся подбирать пароль отдельно для каждого пользователя. Метод encode нужен, потому что хеш считается по байтам.",
    "tests": [
     {
      "input": "2\nanna x1 qwerty\nboris k9 qwerty",
      "expected": "anna ffa07a09\nboris 24b1315e"
     },
     {
      "input": "1\nivan s 123",
      "expected": "ivan a9dcdc71"
     },
     {
      "input": "2\nolga aa кот\noleg aa кот",
      "expected": "olga 98681bd4\noleg 98681bd4"
     }
    ]
   },
   {
    "q": "Страница профиля открыта всем, даже гостям. Закройте её средствами Flask-Login. Менеджер входа в приложении уже настроен.\n\nЧто нужно написать:\nИсправленный код целиком:\nдобавьте нужный импорт из flask_login;\nфункция profile должна отвечать на GET-запрос по адресу /profile только вошедшим пользователям;\nстраница «о сайте» остаётся открытой.",
    "lang": "text",
    "starter": "from flask import Blueprint\n\nbp = Blueprint(\"main\", __name__)\n\n@bp.get(\"/about\")\ndef about():\n    return \"О сайте\"\n\n@bp.get(\"/profile\")\ndef profile():\n    return \"Личные данные\"",
    "solution": "from flask import Blueprint\nfrom flask_login import login_required\n\nbp = Blueprint(\"main\", __name__)\n\n@bp.get(\"/about\")\ndef about():\n    return \"О сайте\"\n\n@bp.get(\"/profile\")\n@login_required\ndef profile():\n    return \"Личные данные\"",
    "method": "Декоратор login_required стоит ближе к функции, под маршрутом. Тогда Flask запоминает уже защищённую функцию. Если поменять строки местами, страница останется открытой, причём без всякого сообщения об ошибке.",
    "tests": [
     {
      "check": "has(/^from flask_login import [^\\n]*\\blogin_required\\b/m) || has(/^from flask_login import \\([^)]*\\blogin_required\\b/m) || (has(/^import flask_login\\b/m) && has(/@flask_login\\.login_required/))",
      "label": "Импортирован login_required"
     },
     {
      "check": "has(/@bp\\.(get|route)\\(\\s*[\"']\\/profile[\"'][^\\n]*\\n@(flask_login\\.)?login_required\\b(?!\\()[^\\n]*\\n(async )?def profile\\(/)",
      "label": "Защита стоит между маршрутом и функцией profile"
     },
     {
      "check": "has(/@bp\\.(get|route)\\(\\s*[\"']\\/about[\"'][^\\n]*\\ndef about\\(/) && (lines.join(\"\\n\").match(/^@(flask_login\\.)?login_required/gm) || []).length === 1",
      "label": "Страница /about осталась открытой"
     }
    ]
   },
   {
    "q": "Напишите свой декоратор «login_required». Если в словаре session есть ключ user_id, он вызывает функцию, иначе возвращает строку «302 /login». Имя исходной функции должно сохраниться.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). В каждой из следующих n строк — команда: «login номер», «logout», «open profile» или «open orders».\n\nВыходные данные:\nДля каждой команды open — результат вызова функции. Последней строкой выведите имена обеих функций через пробел.",
    "lang": "python",
    "starter": "from functools import wraps\n\nsession = {}\n\n# напишите декоратор login_required и поставьте его над функциями\n\ndef profile():\n    return f\"200 профиль {session['user_id']}\"\n\ndef orders():\n    return f\"200 заказы {session['user_id']}\"\n\nviews = {\"profile\": profile, \"orders\": orders}\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"login\":\n        session[\"user_id\"] = args[0]\n    elif command == \"logout\":\n        session.clear()\n    else:\n        print(views[args[0]]())\nprint(profile.__name__, orders.__name__)",
    "solution": "from functools import wraps\n\nsession = {}\n\ndef login_required(view):\n    @wraps(view)\n    def wrapper(*args, **kwargs):\n        if \"user_id\" not in session:\n            return \"302 /login\"\n        return view(*args, **kwargs)\n    return wrapper\n\n@login_required\ndef profile():\n    return f\"200 профиль {session['user_id']}\"\n\n@login_required\ndef orders():\n    return f\"200 заказы {session['user_id']}\"\n\nviews = {\"profile\": profile, \"orders\": orders}\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"login\":\n        session[\"user_id\"] = args[0]\n    elif command == \"logout\":\n        session.clear()\n    else:\n        print(views[args[0]]())\nprint(profile.__name__, orders.__name__)",
    "method": "Проверка стоит внутри wrapper, поэтому выполняется при каждом открытии страницы, а не один раз при запуске. Функция wraps сохраняет имя, по которому Flask различает маршруты. Параметры *args и **kwargs нужны, чтобы декоратор подходил и для страниц с переменными в адресе.",
    "tests": [
     {
      "input": "4\nopen profile\nlogin 7\nopen profile\nopen orders",
      "expected": "302 /login\n200 профиль 7\n200 заказы 7\nprofile orders"
     },
     {
      "input": "3\nlogin 1\nlogout\nopen orders",
      "expected": "302 /login\nprofile orders"
     },
     {
      "input": "1\nlogin 5",
      "expected": "profile orders"
     }
    ]
   },
   {
    "q": "Проверьте вход по медленному хешу. Запись в базе имеет вид «повторы$соль$хеш». Хеш медленный: SHA-256 повторяют много раз, каждый раз от результата прошлого шага. Функция make_hash уже готова. Чтобы ответ не выдавал, какие логины существуют, сообщение об ошибке всегда одно.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк: логин и запись через пробел. Затем целое число m (от 1 до 10) и m строк: логин и пароль через пробел.\n\nВыходные данные:\nДля каждой попытки — «вход выполнен» или «неверный логин или пароль».",
    "lang": "python",
    "starter": "import hashlib\nimport hmac\n\ndef make_hash(password, salt, rounds):\n    digest = (salt + password).encode()\n    for _ in range(rounds):\n        digest = hashlib.sha256(digest).digest()\n    return digest.hex()",
    "solution": "import hashlib\nimport hmac\n\ndef make_hash(password, salt, rounds):\n    digest = (salt + password).encode()\n    for _ in range(rounds):\n        digest = hashlib.sha256(digest).digest()\n    return digest.hex()\n\ndef check(record, password):\n    rounds, salt, saved = record.split(\"$\")\n    return hmac.compare_digest(saved, make_hash(password, salt, int(rounds)))\n\nrecords = {}\nfor _ in range(int(input())):\n    login, record = input().split()\n    records[login] = record\n\nfor _ in range(int(input())):\n    login, password = input().split()\n    if login in records and check(records[login], password):\n        print(\"вход выполнен\")\n    else:\n        print(\"неверный логин или пароль\")",
    "method": "Соль и число повторов лежат прямо в записи, поэтому старые хеши продолжат работать, даже если для новых увеличить число повторов. Функция hmac.compare_digest сравнивает строки за одинаковое время и не подсказывает, сколько символов совпало. Так же устроена check_password_hash, только параметры у неё серьёзнее.",
    "tests": [
     {
      "input": "1\nanna 1000$s1$0fe358e7dc4f41c046a1d1dfa68a5c8be827deb547710e41aae3866522110f1c\n3\nanna кот123\nanna пёс\nboris кот123",
      "expected": "вход выполнен\nневерный логин или пароль\nневерный логин или пароль"
     },
     {
      "input": "2\nivan 10$aa$21e6d4f882633a52ff6555b9ebfb45a3b86ee85627a9a15bd3285dfbb95ccb7f\nolga 500$bb$256b0413c5b03f93584713b2471b3b63a73ecf5d71755d14a3a9424a437fcd06\n2\nolga qwerty\nivan qwerty",
      "expected": "вход выполнен\nвход выполнен"
     },
     {
      "input": "1\nivan 10$aa$21e6d4f882633a52ff6555b9ebfb45a3b86ee85627a9a15bd3285dfbb95ccb7f\n1\nivan Qwerty",
      "expected": "неверный логин или пароль"
     }
    ]
   },
   {
    "q": "После входа пользователя возвращают на адрес из параметра next. Пропускайте только адреса своего сайта.\nАдрес безопасен, если он начинается с одной косой черты «/», вторая косая черта сразу за ней не стоит, и в адресе нет обратной черты «\\».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). В каждой из следующих n строк — значение next без пробелов. Значение «-» означает, что параметра нет.\n\nВыходные данные:\nДля каждого значения — адрес, на который нужно перейти: само значение, если оно безопасно, иначе «/».",
    "lang": "python",
    "starter": "",
    "solution": "def safe_next(target):\n    if not target.startswith(\"/\") or target.startswith(\"//\") or \"\\\\\" in target:\n        return \"/\"\n    return target\n\nfor _ in range(int(input())):\n    print(safe_next(input()))",
    "method": "Проверяем не список плохих адресов, а форму хорошего: всё непонятное уходит на главную. Знак «-» не начинается с косой черты и отдельной проверки не требует. Обратная черта внутри строки Python записывается как \"\\\\\".",
    "tests": [
     {
      "input": "4\n/profile\nhttps://evil.example/login\n//evil.example\n/orders?page=2",
      "expected": "/profile\n/\n/\n/orders?page=2"
     },
     {
      "input": "3\n-\n/\\evil.example\njavascript:alert(1)",
      "expected": "/\n/\n/"
     },
     {
      "input": "1\n/cart/https://ok",
      "expected": "/cart/https://ok"
     }
    ]
   },
   {
    "q": "Опишите пользователя для Flask-Login. Пароль не должен храниться в открытом виде.\n\nЧто нужно написать:\nКод на Python:\nимпорт UserMixin из flask_login и двух функций для паролей из werkzeug.security;\nкласс User, который наследует UserMixin;\nметод set_password с параметром password записывает хеш в self.password_hash;\nметод check_password с параметром password возвращает True, если пароль подходит.\nБазу данных и метод __init__ описывать не нужно.",
    "lang": "text",
    "starter": "",
    "solution": "from flask_login import UserMixin\nfrom werkzeug.security import check_password_hash, generate_password_hash\n\nclass User(UserMixin):\n    def set_password(self, password):\n        self.password_hash = generate_password_hash(password)\n\n    def check_password(self, password):\n        return check_password_hash(self.password_hash, password)",
    "method": "Порядок аргументов у check_password_hash: сначала сохранённый хеш, потом введённый пароль. Если их перепутать, проверка никогда не пройдёт. Сравнивать хеши через == нельзя: из-за случайной соли каждый новый хеш отличается.",
    "tests": [
     {
      "check": "has(/^from flask_login import [^\\n]*\\bUserMixin\\b/m) && has(/^from werkzeug\\.security import [^#]*\\bgenerate_password_hash\\b/m) && has(/^from werkzeug\\.security import [^#]*\\bcheck_password_hash\\b/m)",
      "label": "Импортированы UserMixin и функции для паролей"
     },
     {
      "check": "has(/^class User\\([^)]*\\bUserMixin\\b[^)]*\\)\\s*:/m) && has(/def set_password\\(\\s*self\\s*,\\s*password[^)]*\\)[^:]*:[\\s\\S]*?\\bself\\.password_hash\\s*=\\s*generate_password_hash\\(\\s*password\\b/) && !has(/self\\.\\w+\\s*=\\s*password\\b/)",
      "label": "Класс User сохраняет только хеш"
     },
     {
      "check": "has(/def check_password\\(\\s*self\\s*,\\s*password[^)]*\\)[^:]*:[\\s\\S]*?\\breturn\\s+check_password_hash\\(\\s*(pwhash\\s*=\\s*)?self\\.password_hash\\s*,\\s*(password\\s*=\\s*)?password\\s*,?\\s*\\)/)",
      "label": "Метод check_password сверяет пароль с хешем"
     }
    ]
   },
   {
    "q": "Определите код ответа для каждого запроса. Гость получает 401 на любой закрытой странице. Страницу администратора открывает только роль admin, остальным вошедшим — 403. Страницу заказа открывают его владелец и admin, остальные вошедшие получают 404, как и при обращении к несуществующему заказу.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк: имя и роль пользователя через пробел. Затем целое число k (от 0 до 20) и k строк: номер заказа и имя владельца. Затем целое число m (от 1 до 30) и m строк: имя и адрес через пробел. Имя гостя — «-». Адреса бывают трёх видов: «/», «/admin» и «/orders/номер». Страница «/» открыта всем.\n\nВыходные данные:\nДля каждого запроса — строка с кодом ответа: 200, 401, 403 или 404.",
    "lang": "python",
    "starter": "",
    "solution": "roles = dict(input().split() for _ in range(int(input())))\nowners = dict(input().split() for _ in range(int(input())))\n\ndef status(name, path):\n    if path == \"/\":\n        return 200\n    if name not in roles:\n        return 401\n    is_admin = roles[name] == \"admin\"\n    if path == \"/admin\":\n        return 200 if is_admin else 403\n    owner = owners.get(path.removeprefix(\"/orders/\"))\n    if owner is None:\n        return 404\n    return 200 if is_admin or owner == name else 404\n\nfor _ in range(int(input())):\n    name, path = input().split()\n    print(status(name, path))",
    "method": "Порядок проверок такой: открытая страница, вход, роль, владелец. Гость получает 401 раньше, чем сервер посмотрит, есть ли заказ. Чужой заказ отвечает 404, как и отсутствующий, поэтому перебором номеров ничего узнать нельзя.",
    "tests": [
     {
      "input": "2\nanna customer\nroot admin\n1\n17 anna\n4\n- /admin\nanna /admin\nanna /orders/17\nroot /orders/17",
      "expected": "401\n403\n200\n200"
     },
     {
      "input": "2\nanna customer\nboris customer\n1\n17 anna\n3\nboris /orders/17\nboris /orders/99\n- /orders/17",
      "expected": "404\n404\n401"
     },
     {
      "input": "1\nroot admin\n0\n3\n- /\nroot /admin\nroot /orders/1",
      "expected": "200\n200\n404"
     }
    ]
   },
   {
    "q": "Проверьте токены для сброса пароля. Токен имеет вид «имя.срок.подпись». Подпись — первые 10 символов шестнадцатеричной записи HMAC-SHA256 от строки «имя.срок» с секретным ключом. Срок — момент в секундах, до которого токен действует включительно.\n\nВходные данные:\nВ первой строке — секретный ключ и текущее время (целое число) через пробел. Во второй — целое число n (от 1 до 20). В каждой из следующих n строк — токен. В имени нет точек.\n\nВыходные данные:\nДля каждого токена — «ок имя», «ссылка устарела» или «ссылка неверна». Сначала проверяйте вид и подпись, потом срок. Токен другого вида считается неверным.",
    "lang": "python",
    "starter": "import hashlib\nimport hmac\n\ndef sign(secret, text):\n    return hmac.new(secret.encode(), text.encode(), hashlib.sha256).hexdigest()[:10]",
    "solution": "import hashlib\nimport hmac\n\ndef sign(secret, text):\n    return hmac.new(secret.encode(), text.encode(), hashlib.sha256).hexdigest()[:10]\n\ndef check(token, secret, now):\n    parts = token.split(\".\")\n    if len(parts) != 3:\n        return \"ссылка неверна\"\n    name, expires, signature = parts\n    good = sign(secret, f\"{name}.{expires}\")\n    if not hmac.compare_digest(signature.encode(), good.encode()):\n        return \"ссылка неверна\"\n    if now > int(expires):\n        return \"ссылка устарела\"\n    return f\"ок {name}\"\n\nsecret, now = input().split()\nfor _ in range(int(input())):\n    print(check(input(), secret, int(now)))",
    "method": "Подпись проверяют первой: данным без верной подписи доверять нельзя, даже полю со сроком. Поэтому и int(expires) безопасен только после проверки. Если злоумышленник увеличит срок, изменится подписанная строка, и подпись не совпадёт.",
    "tests": [
     {
      "input": "key 1000\n3\nanna.1500.895aee9b53\nanna.900.e2d23e25da\nanna.9999.e2d23e25da",
      "expected": "ок anna\nссылка устарела\nссылка неверна"
     },
     {
      "input": "key 1000\n3\nboris.1000.dc7e2148f6\nboris.1000.05b74c7d27\nboris.1000",
      "expected": "ок boris\nссылка неверна\nссылка неверна"
     },
     {
      "input": "s3cret 5\n1\nivan.4.de635cb401",
      "expected": "ссылка устарела"
     }
    ]
   },
   {
    "q": "Сделайте защиту от подбора пароля. После 3 неверных попыток подряд вход для этого логина закрывается на 60 секунд, считая от третьей ошибки. Пока вход закрыт, пароль не проверяется и ошибки не считаются. Верный пароль обнуляет счётчик. Когда блокировка кончилась, счёт тоже начинается с нуля.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). В каждой из следующих n строк через пробел: время в секундах (целое, не убывает), логин и результат проверки пароля: 1 — верный, 0 — неверный.\n\nВыходные данные:\nДля каждой попытки — «вход», «ошибка» или «подождите k», где k — сколько секунд осталось до конца блокировки. Если третья ошибка была в момент t, то в момент t + 60 вход уже открыт.",
    "lang": "python",
    "starter": "",
    "solution": "LIMIT = 3\nPAUSE = 60\nfailures = {}\nblocked_until = {}\n\nfor _ in range(int(input())):\n    time, login, correct = input().split()\n    time = int(time)\n    left = blocked_until.get(login, 0) - time\n    if left > 0:\n        print(\"подождите\", left)\n    elif correct == \"1\":\n        failures[login] = 0\n        print(\"вход\")\n    else:\n        failures[login] = failures.get(login, 0) + 1\n        if failures[login] == LIMIT:\n            blocked_until[login] = time + PAUSE\n            failures[login] = 0\n        print(\"ошибка\")",
    "method": "Для каждого логина храним счётчик ошибок и момент конца блокировки. Счётчик обнуляется сразу при блокировке, поэтому отдельно ловить её окончание не нужно. Слабое место такой защиты: злоумышленник может нарочно блокировать чужой логин, поэтому паузу делают короткой и ограничивают ещё и по IP-адресу.",
    "tests": [
     {
      "input": "6\n0 anna 0\n5 anna 0\n10 anna 0\n20 anna 1\n70 anna 1\n71 anna 0",
      "expected": "ошибка\nошибка\nошибка\nподождите 50\nвход\nошибка"
     },
     {
      "input": "5\n1 ivan 0\n2 ivan 0\n3 ivan 1\n4 ivan 0\n5 ivan 0",
      "expected": "ошибка\nошибка\nвход\nошибка\nошибка"
     },
     {
      "input": "5\n1 ivan 0\n1 ivan 0\n1 ivan 0\n1 olga 1\n60 ivan 1",
      "expected": "ошибка\nошибка\nошибка\nвход\nподождите 1"
     }
    ]
   },
   {
    "q": "Сделайте одноразовые ссылки для смены пароля. В ссылку кладут метку — версию пароля пользователя. Пароль сменили — версия выросла, и все старые ссылки перестают работать.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк с командами: «request имя» — запросить ссылку; «reset номер пароль» — сменить пароль по ссылке с этим номером; «login имя пароль» — войти. Сначала есть один пользователь anna с паролем start. Ссылки нумеруются с 1 только для существующих пользователей.\n\nВыходные данные:\nДля request — всегда «письмо отправлено». Для reset — «пароль изменён» или «ссылка не работает». Для login — «вход» или «отказ».",
    "lang": "python",
    "starter": "",
    "solution": "passwords = {\"anna\": \"start\"}\nversions = {\"anna\": 1}\nlinks = []\n\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"request\":\n        name = args[0]\n        if name in passwords:\n            links.append((name, versions[name]))\n        print(\"письмо отправлено\")\n    elif command == \"reset\":\n        number = int(args[0]) - 1\n        if 0 <= number < len(links) and versions[links[number][0]] == links[number][1]:\n            name = links[number][0]\n            passwords[name] = args[1]\n            versions[name] += 1\n            print(\"пароль изменён\")\n        else:\n            print(\"ссылка не работает\")\n    else:\n        name, password = args\n        print(\"вход\" if name in passwords and passwords[name] == password else \"отказ\")",
    "method": "Ссылка помнит версию пароля на момент запроса. После смены версия другая, поэтому не сработают ни эта ссылка, ни другие старые. Ответ на request одинаков для любого имени: чужой человек не узнает, кто зарегистрирован. Пароли открытым текстом здесь только ради краткости, в базе лежит хеш, а роль версии играет его кусочек.",
    "tests": [
     {
      "input": "5\nrequest anna\nreset 1 кот\nreset 1 пёс\nlogin anna кот\nlogin anna start",
      "expected": "письмо отправлено\nпароль изменён\nссылка не работает\nвход\nотказ"
     },
     {
      "input": "5\nrequest anna\nrequest anna\nreset 2 new\nreset 1 old\nlogin anna new",
      "expected": "письмо отправлено\nписьмо отправлено\nпароль изменён\nссылка не работает\nвход"
     },
     {
      "input": "3\nrequest boris\nreset 1 x\nlogin boris x",
      "expected": "письмо отправлено\nссылка не работает\nотказ"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему пароль хранят в виде хеша, а не открытым текстом?",
    "o": [
     "Хеш короче пароля и экономит место в базе",
     "По украденной базе нельзя сразу узнать пароли",
     "Хеш можно расшифровать, если пользователь забыл пароль",
     "Браузер умеет отправлять пароль только хешем"
    ],
    "a": 1,
    "e": "Хеш нельзя повернуть назад, вору придётся подбирать каждый пароль."
   },
   {
    "q": "Зачем к паролю добавляют соль?",
    "o": [
     "Чтобы хеш считался быстрее при каждом входе",
     "Чтобы одинаковые пароли давали разные хеши",
     "Чтобы пароль стал длиннее для самого пользователя",
     "Чтобы сервер мог восстановить исходный пароль"
    ],
    "a": 1,
    "e": "Своя соль у каждого пользователя делает бесполезными заранее посчитанные таблицы хешей."
   },
   {
    "q": "Почему обычный SHA-256 плохо подходит для паролей?",
    "o": [
     "Он даёт разный результат на разных компьютерах",
     "Он слишком быстрый, пароли легко перебирать",
     "Его результат можно превратить обратно в пароль",
     "Он не работает со строками на русском языке"
    ],
    "a": 1,
    "e": "Для паролей берут нарочно медленные функции, например scrypt или PBKDF2."
   },
   {
    "q": "Как проверить введённый пароль?",
    "o": [
     "`check_password_hash(user.password_hash, password)`",
     "`generate_password_hash(password) == user.password_hash`",
     "`check_password_hash(password, user.password_hash)`",
     "`user.password_hash == password`"
    ],
    "a": 0,
    "e": "Первый аргумент — сохранённый хеш. Новый хеш сравнивать нельзя, у него другая соль."
   },
   {
    "q": "Что делает функция с декоратором `user_loader`?",
    "o": [
     "Проверяет логин и пароль из формы входа",
     "Загружает фотографию пользователя на сервер",
     "Создаёт нового пользователя при регистрации",
     "По номеру из сессии находит пользователя"
    ],
    "a": 3,
    "e": "Flask-Login вызывает её при запросе, и результат становится current_user."
   },
   {
    "q": "Декоратор `@login_required` поставили над `@app.get(\"/admin\")`. Что будет?",
    "o": [
     "Страница откроется всем, защита не сработает",
     "Flask сразу сообщит об ошибке при запуске",
     "Страница не откроется даже после входа",
     "Всё будет работать, порядок значения не имеет"
    ],
    "a": 0,
    "e": "Flask запомнил функцию раньше, чем её обернули. Маршрут должен стоять сверху."
   },
   {
    "q": "Покупатель вошёл на сайт и открыл страницу администратора. Какой код ответа верен?",
    "o": [
     "401",
     "302",
     "403",
     "500"
    ],
    "a": 2,
    "e": "401 означает «нужно войти». Здесь вход есть, но нет прав."
   },
   {
    "q": "Почему сайт отвечает «неверный логин или пароль», а не уточняет, что именно неверно?",
    "o": [
     "Чтобы сервер не делал лишний запрос к базе данных",
     "Чтобы нельзя было узнать, какие логины существуют",
     "Потому что Flask-Login не умеет их различать",
     "Потому что коды HTTP не допускают подробностей"
    ],
    "a": 1,
    "e": "Подсказка «такого пользователя нет» помогает собирать список адресов для подбора."
   },
   {
    "q": "Чем опасен адрес `/login?next=//evil.example`?",
    "o": [
     "Сервер отправит на чужой сайт файл с базой",
     "Страница входа перестанет открываться у всех",
     "После входа пользователь попадёт на чужой сайт",
     "Пароль сохранится в базе открытым текстом"
    ],
    "a": 2,
    "e": "Это открытое перенаправление. Пропускать нужно только адреса своего сайта."
   },
   {
    "q": "Можно ли положить в токен `URLSafeTimedSerializer` секретные данные?",
    "o": [
     "Нет, токен подписан, но его содержимое можно прочитать",
     "Да, токен полностью зашифрован ключом приложения",
     "Да, если указать срок действия `max_age`",
     "Нет, в токен помещаются только целые числа"
    ],
    "a": 0,
    "e": "Подпись защищает от подделки, а не от чтения."
   }
  ]
 },
 {
  "id": "fl-3-1",
  "body": "## Сайт для программ\nДо сих пор Flask отдавал страницы для людей. Но мобильному приложению, программе на JavaScript или другому серверу красивая страница не нужна, им нужны данные. Для них делают **API** — набор адресов, которые принимают и возвращают JSON.\n\nС JSON API и REST вы познакомились в курсе о Web. Напомним главное: адрес называет предмет, а метод HTTP — действие. Теперь построим такой API по-настоящему: с проверкой данных, понятными ошибками, страницами и токенами.\n\n## Flask REST API: первые адреса\nFlask сам превращает словарь или список из функции в ответ JSON. Сделаем API для книг. Чтобы пример запускался одним файлом, книги лежат в словаре, а не в базе:\n```python\nfrom flask import Flask, request\n\napp = Flask(__name__)\napp.json.ensure_ascii = False           # русские буквы без кодов \\u041e\nbooks = {1: {\"id\": 1, \"title\": \"Мастер и Маргарита\", \"year\": 1967}}\n\n@app.get(\"/api/books\")\ndef list_books():\n    return list(books.values())\n\n@app.post(\"/api/books\")\ndef create_book():\n    data = request.get_json()\n    book_id = max(books, default=0) + 1\n    books[book_id] = {\"id\": book_id, \"title\": data[\"title\"], \"year\": data[\"year\"]}\n    return books[book_id], 201, {\"Location\": f\"/api/books/{book_id}\"}\n\n@app.delete(\"/api/books/<int:book_id>\")\ndef delete_book(book_id):\n    books.pop(book_id, None)\n    return \"\", 204\n\nclient = app.test_client()\nresponse = client.post(\"/api/books\", json={\"title\": \"Идиот\", \"year\": 1869})\nprint(response.status_code, response.headers[\"Location\"])       # 201 /api/books/2\nprint(response.get_json())      # {'id': 2, 'title': 'Идиот', 'year': 1869}\nprint(len(client.get(\"/api/books\").get_json()))                 # 2\nprint(client.delete(\"/api/books/2\").status_code)                # 204\n```\nКакие коды возвращать:\n- **200** — данные прочитаны или изменены;\n- **201** — создано. В заголовке `Location` сообщают адрес нового объекта;\n- **204** — сделано, тело пустое. Так отвечают на удаление;\n- **400** — запрос нельзя понять, например сломан JSON;\n- **401** — нет верного токена, **403** — токен есть, прав нет;\n- **404** — объекта нет, **409** — конфликт, например такая почта уже занята;\n- **422** — JSON правильный, но данные не подходят: год «кот».\n\nТот же запрос из терминала делают программой `curl`:\n```bash\ncurl -X POST http://127.0.0.1:5000/api/books \\\n  -H \"Content-Type: application/json\" \\\n  -d '{\"title\": \"Идиот\", \"year\": 1869}'\n```\nПараметр `-X` задаёт метод, `-H` — заголовок, `-d` — тело. Без заголовка `Content-Type: application/json` метод `get_json` ответит ошибкой **415 Unsupported Media Type**. Это самая частая проблема первых запросов.\n\n## Ресурсы\n**Ресурс** — предмет, с которым работает API: книги, одна книга, отзывы книги. Правила имён:\n- адрес — существительное во множественном числе: `/api/books`, а не `/api/getBooks`;\n- один объект — номер в адресе: `/api/books/7`;\n- вложенный ресурс — продолжение адреса: `/api/books/7/reviews`;\n- фильтры — в параметрах: `/api/books?year=1967`.\n\nДля каждого ресурса получается группа функций. Их можно собрать в класс `MethodView`, где имя метода класса совпадает с методом HTTP:\n```python\nfrom flask import Flask, abort\nfrom flask.views import MethodView\n\napp = Flask(__name__)\nbooks = {1: {\"id\": 1, \"title\": \"Идиот\"}}\n\nclass BookResource(MethodView):\n    def get(self, book_id):\n        return books.get(book_id) or abort(404)\n\n    def delete(self, book_id):\n        if books.pop(book_id, None) is None:\n            abort(404)\n        return \"\", 204\n\napp.add_url_rule(\"/api/books/<int:book_id>\", view_func=BookResource.as_view(\"book\"))\n\nclient = app.test_client()\nprint(client.get(\"/api/books/1\").status_code)       # 200\nprint(client.delete(\"/api/books/1\").status_code)    # 204\nprint(client.get(\"/api/books/1\").status_code)       # 404\nprint(client.put(\"/api/books/1\").status_code)       # 405\n```\nМетод `put` в классе не описан, поэтому Flask сам отвечает 405. Классы и функции равноправны, выбирайте, что понятнее.\n\n### Какие поля отдавать\nНикогда не превращайте модель в словарь целиком: вместе с именем уйдёт и `password_hash`. Перечислите поля явно:\n```python\nclass User:\n    def __init__(self, id, name, password_hash):\n        self.id = id\n        self.name = name\n        self.password_hash = password_hash\n\n    def to_dict(self):\n        return {\"id\": self.id, \"name\": self.name}\n\nprint(User(1, \"Аня\", \"scrypt:...\").to_dict())       # {'id': 1, 'name': 'Аня'}\n```\n\n### Версии\nЧужие программы зависят от вашего API. Поле можно добавить, но удаление или переименование их сломает. Поэтому API регистрируют блюпринтом с номером версии в адресе: `url_prefix=\"/api/v1\"`. Большие изменения выпускают как `/api/v2`, а старая версия ещё какое-то время работает.\n\n## Проверка JSON\nКлиент может прислать что угодно: список вместо объекта, строку вместо числа, пустое название. Если взять `data[\"title\"]` без проверки, сервер упадёт с `KeyError` и ответит 500, хотя ошибся клиент.\n\nПроверяем по шагам: это объект? поля на месте? типы верны? значения допустимы? И собираем **все** ошибки сразу, чтобы клиенту не пришлось исправлять их по одной.\n```python\ndef validate_book(data):\n    if not isinstance(data, dict):\n        return {\"body\": \"нужен объект JSON\"}\n    errors = {}\n    title = data.get(\"title\")\n    if not isinstance(title, str) or not title.strip():\n        errors[\"title\"] = \"нужна непустая строка\"\n    year = data.get(\"year\")\n    if type(year) is not int:\n        errors[\"year\"] = \"нужно целое число\"\n    elif not 1450 <= year <= 2100:\n        errors[\"year\"] = \"от 1450 до 2100\"\n    return errors\n\nprint(validate_book({\"title\": \"Идиот\", \"year\": 1869}))     # {}\nprint(validate_book({\"title\": \" \", \"year\": True}))\n# {'title': 'нужна непустая строка', 'year': 'нужно целое число'}\nprint(validate_book([1, 2]))                                # {'body': 'нужен объект JSON'}\n```\nЗдесь стоит `type(year) is not int`, а не `isinstance`: для Python значение `True` — тоже целое число.\n\nЕщё одно правило: берите из запроса **только известные поля**. Код `for key in data: setattr(user, key, data[key])` позволит прислать `{\"role\": \"admin\"}` и стать администратором. Эта уязвимость называется **mass assignment**.\n\nВ больших проектах проверку описывают схемами: библиотеками marshmallow или Pydantic. Идея та же, но правила пишутся короче.\n\n## Ошибки в JSON\nПо умолчанию Flask отвечает на ошибки страницей HTML. Программа, которая ждёт JSON, её не разберёт. Сделаем один обработчик для всех ошибок HTTP:\n```python\nfrom flask import Flask, abort, request\nfrom werkzeug.exceptions import HTTPException\n\napp = Flask(__name__)\napp.json.ensure_ascii = False\n\n@app.errorhandler(HTTPException)\ndef http_error(error):\n    return {\"error\": {\"code\": error.code, \"message\": error.description}}, error.code\n\n@app.post(\"/api/books\")\ndef create_book():\n    data = request.get_json()\n    if \"title\" not in data:\n        return {\"error\": {\"code\": 422, \"message\": \"Проверьте поля\",\n                          \"fields\": {\"title\": \"обязательное поле\"}}}, 422\n    return data, 201\n\n@app.get(\"/api/books/<int:book_id>\")\ndef get_book(book_id):\n    abort(404, description=f\"Книга {book_id} не найдена\")\n\nclient = app.test_client()\nprint(client.get(\"/api/books/9\").get_json())\n# {'error': {'code': 404, 'message': 'Книга 9 не найдена'}}\nprint(client.post(\"/api/books\", data=\"{плохо\", content_type=\"application/json\").status_code)    # 400\nprint(client.post(\"/api/books\", data=\"title=1\").status_code)                                    # 415\nprint(client.post(\"/api/books\", json={}).get_json()[\"error\"][\"fields\"])\n# {'title': 'обязательное поле'}\n```\nГлавное — **одинаковая форма** у всех ошибок. Тогда клиент пишет один разбор на весь API. Не отвечайте `200` с телом `{\"error\": ...}`: программы смотрят прежде всего на код.\n\n> Не показывайте клиенту текст внутренних ошибок и SQL. Подробности пишите в журнал, а клиенту верните короткое сообщение.\n\n## Пагинация\nЕсли книг сто тысяч, отдавать их одним ответом нельзя. **Пагинация** — выдача частями. Клиент просит: `/api/books?page=2&per_page=20`. Flask-SQLAlchemy умеет это сам:\n```python\nfrom flask import Flask, request\nfrom flask_sqlalchemy import SQLAlchemy\n\napp = Flask(__name__)\napp.config[\"SQLALCHEMY_DATABASE_URI\"] = \"sqlite:///:memory:\"\ndb = SQLAlchemy(app)\n\nclass Book(db.Model):\n    id = db.Column(db.Integer, primary_key=True)\n    title = db.Column(db.String(200), nullable=False)\n\n@app.get(\"/api/books\")\ndef list_books():\n    page = db.paginate(db.select(Book).order_by(Book.id),\n                       page=request.args.get(\"page\", 1, type=int),\n                       per_page=request.args.get(\"per_page\", 20, type=int),\n                       max_per_page=100, error_out=False)\n    return {\"items\": [{\"id\": b.id, \"title\": b.title} for b in page.items],\n            \"page\": page.page, \"pages\": page.pages, \"total\": page.total}\n\nwith app.app_context():\n    db.create_all()\n    db.session.add_all([Book(title=f\"Книга {n}\") for n in range(1, 8)])\n    db.session.commit()\n\n    data = app.test_client().get(\"/api/books?page=3&per_page=3\").get_json()\n    print(data[\"items\"])                    # [{'id': 7, 'title': 'Книга 7'}]\n    print(data[\"pages\"], data[\"total\"])     # 3 7\n```\nТри обязательные детали:\n- `order_by` — без порядка база вправе вернуть строки как угодно, и книги будут повторяться на разных страницах;\n- `max_per_page` — иначе кто-нибудь попросит миллион;\n- `error_out=False` — для страницы за концом списка вернуть пустой список, а не 404.\n\nУ номеров страниц есть слабое место: чтобы показать страницу 5000, база пролистывает всё предыдущее. А если во время чтения добавили строку, соседние страницы сдвинутся. Поэтому для лент и больших таблиц берут **курсор**: клиент присылает номер последнего увиденного объекта, а сервер отвечает тем, что идёт дальше: `WHERE id > 120 ORDER BY id LIMIT 20`. В ответе лежит `next_cursor` для следующего запроса.\n\n## Токены\nУ программ нет формы входа, и cookie им неудобны. Вместо них клиент передаёт **токен** — длинную случайную строку — в заголовке каждого запроса:\n```text\nAuthorization: Bearer 8sN2...\n```\nСлово Bearer значит «предъявитель»: кто показал токен, того и пускают. Поэтому API с токенами работает только по HTTPS.\n\nВ базе хранят не токен, а его хеш, как и с паролем. Но токен — длинная случайная строка, перебрать её невозможно, поэтому здесь достаточно быстрого SHA-256.\n```python\nimport hashlib\nimport secrets\nfrom functools import wraps\nfrom flask import Flask, g, request\n\napp = Flask(__name__)\ntokens = {}                                     # хеш токена -> имя пользователя\n\ndef hash_token(token):\n    return hashlib.sha256(token.encode()).hexdigest()\n\ndef create_token(user):\n    token = secrets.token_urlsafe(32)\n    tokens[hash_token(token)] = user\n    return token                                # показываем один раз и больше не храним\n\ndef token_required(view):\n    @wraps(view)\n    def wrapper(*args, **kwargs):\n        scheme, _, token = request.headers.get(\"Authorization\", \"\").partition(\" \")\n        user = tokens.get(hash_token(token)) if scheme == \"Bearer\" else None\n        if user is None:\n            return {\"error\": {\"code\": 401, \"message\": \"Нужен верный токен\"}}, 401, {\"WWW-Authenticate\": \"Bearer\"}\n        g.user = user\n        return view(*args, **kwargs)\n    return wrapper\n\n@app.get(\"/api/me\")\n@token_required\ndef me():\n    return {\"user\": g.user}\n\nclient = app.test_client()\ntoken = create_token(\"anna\")\nprint(client.get(\"/api/me\").status_code)                                                # 401\nprint(client.get(\"/api/me\", headers={\"Authorization\": f\"Bearer {token}\"}).get_json())   # {'user': 'anna'}\n```\nТакой токен легко отозвать: удалите строку из базы. Другой вид — **JWT**: в нём сами данные и подпись, база для проверки не нужна, зато отозвать его до конца срока трудно. Поэтому JWT делают короткоживущими, обычно на 5–15 минут.\n\nИ последнее. CSRF опасен там, где браузер сам прикладывает cookie. Заголовок `Authorization` браузер сам не добавит, поэтому API **только** с токенами CSRF-защита не нужна. Если же API пускает и по cookie, защита обязательна.\n\n## Итоги\n- Адрес — существительное, действие — метод HTTP, результат — код ответа.\n- JSON проверяют по шагам, собирают все ошибки и берут только известные поля.\n- Все ошибки API имеют одну форму, внутренние подробности уходят в журнал.\n- Списки отдают частями, с порядком и пределом размера страницы.\n- Токен передают в заголовке `Authorization: Bearer`, а в базе хранят его хеш.",
  "tasks": [
   {
    "q": "Определите, что делает запрос к REST API. Ресурс — книги, все адреса начинаются с «/api/books».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). В каждой из следующих n строк — метод и адрес через пробел. Адрес — это «/api/books» или «/api/books/номер».\n\nВыходные данные:\nДля каждого запроса — одно слово: «список» (GET всех книг), «создание» (POST к списку), «чтение» (GET одной книги), «изменение» (PATCH одной книги), «удаление» (DELETE одной книги). Для других сочетаний выведите 405.",
    "lang": "python",
    "starter": "",
    "solution": "ACTIONS = {\n    (\"GET\", False): \"список\",\n    (\"POST\", False): \"создание\",\n    (\"GET\", True): \"чтение\",\n    (\"PATCH\", True): \"изменение\",\n    (\"DELETE\", True): \"удаление\",\n}\nfor _ in range(int(input())):\n    method, path = input().split()\n    has_id = path != \"/api/books\"\n    print(ACTIONS.get((method, has_id), 405))",
    "method": "Действие определяют две вещи: метод и наличие номера в адресе. Такую пару удобно сделать ключом словаря. Всё, чего в таблице нет, получает 405 — «метод не разрешён». Поэтому в REST не нужны адреса вроде /api/deleteBook.",
    "tests": [
     {
      "input": "4\nGET /api/books\nPOST /api/books\nGET /api/books/7\nDELETE /api/books",
      "expected": "список\nсоздание\nчтение\n405"
     },
     {
      "input": "2\nPATCH /api/books/12\nPOST /api/books/12",
      "expected": "изменение\n405"
     },
     {
      "input": "1\nDELETE /api/books/3",
      "expected": "удаление"
     }
    ]
   },
   {
    "q": "Отправьте в API новую книгу из терминала.\n\nЧто нужно написать:\nОдну команду curl, которая отправляет запрос POST на адрес http://127.0.0.1:5000/api/books с заголовком Content-Type: application/json. Тело запроса — объект JSON с полем title, равным Dune, и полем year, равным числу 1965.",
    "lang": "bash",
    "starter": "",
    "solution": "curl -X POST http://127.0.0.1:5000/api/books -H \"Content-Type: application/json\" -d '{\"title\": \"Dune\", \"year\": 1965}'",
    "method": "Тело JSON берут в одинарные кавычки: внутри него свои двойные. Заголовок обязателен, без него curl отправит данные как форму, и get_json ответит кодом 415. Параметр -X POST можно и не писать: с параметром -d curl сам выбирает POST.",
    "tests": [
     {
      "check": "cmd(\"curl\", c => /(^| )(http:\\/\\/)?(127\\.0\\.0\\.1|localhost):5000\\/api\\/books( |$)/.test(c.text) && (/(^| )(-X ?|--request[ =])POST( |$)/.test(c.text) || (/ (-d|--data|--data-raw|--json)[ =]?/.test(c.text) && !/(^| )(-X|--request)/.test(c.text))))",
      "label": "Запрос POST на нужный адрес"
     },
     {
      "check": "cmd(\"curl\", c => / (-H ?|--header[ =])content-type: ?application\\/json( |;|$)/i.test(c.text) || / --json[ =]/.test(c.text))",
      "label": "Заголовок Content-Type: application/json"
     },
     {
      "check": "cmd(\"curl\", c => c.words.some((w, i) => { const m = w.match(/^(?:-d|--data|--data-raw|--json)=?(\\{[\\s\\S]*)$/), s = m ? m[1] : /^(-d|--data|--data-raw|--data-binary|--json)$/.test(c.words[i - 1] || \"\") ? w : \"\"; if (!s) return false; const o = JSON.parse(s); return o.title === \"Dune\" && o.year === 1965 && Object.keys(o).length === 2; }))",
      "label": "В теле title и year нужных типов"
     }
    ]
   },
   {
    "q": "Проверьте тело запроса на создание товара. Правила: тело — объект; поле name — строка, не пустая после удаления пробелов по краям; поле price — целое число больше нуля (true и false числами не считаются); поле tags необязательное, но если оно есть, это список строк.\n\nВходные данные:\nОдна строка — тело запроса. Это может быть и неправильный JSON.\n\nВыходные данные:\nЕсли это не JSON, выведите 400. Если данные не подходят, выведите 422, а затем на отдельных строках названия неверных полей в порядке name, price, tags; если тело — не объект, вместо полей выведите «body». Если всё верно, выведите 201.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef validate(data):\n    if not isinstance(data, dict):\n        return [\"body\"]\n    errors = []\n    name = data.get(\"name\")\n    if not isinstance(name, str) or not name.strip():\n        errors.append(\"name\")\n    price = data.get(\"price\")\n    if type(price) is not int or price <= 0:\n        errors.append(\"price\")\n    if \"tags\" in data:\n        tags = data[\"tags\"]\n        if not isinstance(tags, list) or not all(isinstance(tag, str) for tag in tags):\n            errors.append(\"tags\")\n    return errors\n\ntry:\n    data = json.loads(input())\nexcept json.JSONDecodeError:\n    print(400)\nelse:\n    errors = validate(data)\n    if errors:\n        print(422, *errors, sep=\"\\n\")\n    else:\n        print(201)",
    "method": "Коды разделяют два случая: 400 — текст вообще не разобрать, 422 — JSON правильный, но значения не подходят. Проверка собирает все ошибки за один раз. Метод get возвращает None для отсутствующего поля, и такая же проверка типа ловит оба случая.",
    "tests": [
     {
      "input": "{\"name\": \"Чай\", \"price\": 150, \"tags\": [\"еда\"]}",
      "expected": "201"
     },
     {
      "input": "{\"name\": \"  \", \"price\": true, \"tags\": [\"еда\", 5]}",
      "expected": "422\nname\nprice\ntags"
     },
     {
      "input": "{\"name\": \"Чай\", \"price\": 150",
      "expected": "400"
     }
    ]
   },
   {
    "q": "Сделайте так, чтобы на ошибку 404 приложение отвечало в формате JSON, а не страницей HTML. Объект app уже создан.\n\nЧто нужно написать:\nКод на Python:\nобработчик ошибки 404 с помощью декоратора приложения;\nфункция с именем not_found и одним параметром;\nона возвращает словарь с ключом «error» и любым текстом, а также код 404.",
    "lang": "text",
    "starter": "",
    "solution": "@app.errorhandler(404)\ndef not_found(error):\n    return {\"error\": \"Не найдено\"}, 404",
    "method": "Декоратор errorhandler говорит Flask, какую функцию вызвать при ошибке. Код 404 нужно вернуть вторым значением. Если его забыть, клиент получит код 200 и решит, что всё хорошо.",
    "tests": [
     {
      "check": "has(/^@app\\.errorhandler\\(\\s*(404|(werkzeug\\.exceptions\\.)?NotFound)\\s*\\)/m) || has(/^app\\.register_error_handler\\(\\s*404\\s*,\\s*not_found\\s*\\)/m)",
      "label": "Обработчик зарегистрирован для 404"
     },
     {
      "check": "has(/^def not_found\\(\\s*\\w+\\s*(:\\s*[\\w.]+\\s*)?\\)[^:\\n]*:/m)",
      "label": "Функция not_found принимает ошибку"
     },
     {
      "check": "(t => /return\\s*\\(?\\s*((flask\\.)?jsonify\\(|dict\\(|\\{)\\s*\\{?\\s*([\"']error[\"']\\s*:|error\\s*=)\\s*[^\\s})].*[)}]\\s*,\\s*404\\s*\\)?\\s*$/.test(t))(lines.join(\" \"))",
      "label": "Возвращаются JSON с ключом error и код 404"
     }
    ]
   },
   {
    "q": "Соберите ответ с одной страницей списка. Записи — числа от 1 до total по порядку. Если per_page больше 50, используйте 50, если меньше 1 — используйте 1. Если page меньше 1, используйте 1. Для страницы за концом списка items пустой.\n\nВходные данные:\nОдна строка — три целых числа через пробел: total (от 0 до 100000), page и per_page (от -1000 до 1000000).\n\nВыходные данные:\nОдна строка — объект JSON с ключами в таком порядке: items (список чисел), page, pages (число страниц), total, has_next (есть ли следующая страница).",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ntotal, page, per_page = map(int, input().split())\nper_page = min(max(per_page, 1), 50)\npage = max(page, 1)\n\npages = (total + per_page - 1) // per_page\nstart = (page - 1) * per_page\nitems = list(range(start + 1, min(start + per_page, total) + 1))\nprint(json.dumps({\"items\": items, \"page\": page, \"pages\": pages, \"total\": total, \"has_next\": page < pages}))",
    "method": "Число страниц — деление с округлением вверх: к total прибавляют per_page - 1 и делят нацело. Если страница за концом, начало диапазона больше конца, и range сам даёт пустой список. Предел 50 не позволяет одним запросом выкачать всю таблицу.",
    "tests": [
     {
      "input": "7 2 3",
      "expected": "{\"items\": [4, 5, 6], \"page\": 2, \"pages\": 3, \"total\": 7, \"has_next\": true}"
     },
     {
      "input": "3 1 0",
      "expected": "{\"items\": [1], \"page\": 1, \"pages\": 3, \"total\": 3, \"has_next\": true}"
     },
     {
      "input": "0 5 1000",
      "expected": "{\"items\": [], \"page\": 5, \"pages\": 0, \"total\": 0, \"has_next\": false}"
     }
    ]
   },
   {
    "q": "Проверьте заголовок Authorization. Он правильный, если состоит ровно из двух частей, разделённых одним пробелом: слова «Bearer» в любом регистре и токена. Токен должен быть в списке известных. У токена есть права: read разрешает только GET, write — любые методы.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк: токен, имя пользователя и права (read или write) через пробел. Затем целое число m (от 1 до 30) и m строк вида «МЕТОД|заголовок». После черты может ничего не быть — значит, заголовка нет.\n\nВыходные данные:\nДля каждого запроса — «200 имя», «401» или «403».",
    "lang": "python",
    "starter": "",
    "solution": "tokens = {}\nfor _ in range(int(input())):\n    token, name, scope = input().split()\n    tokens[token] = (name, scope)\n\ndef check(method, header):\n    parts = header.split(\" \")\n    if len(parts) != 2 or parts[0].lower() != \"bearer\" or parts[1] not in tokens:\n        return \"401\"\n    name, scope = tokens[parts[1]]\n    if scope == \"read\" and method != \"GET\":\n        return \"403\"\n    return f\"200 {name}\"\n\nfor _ in range(int(input())):\n    method, header = input().split(\"|\", 1)\n    print(check(method, header))",
    "method": "Сначала выясняем, кто пришёл (401), и только потом, что ему можно (403). Вызов split(\" \") с явным пробелом, в отличие от split(), не склеивает пробелы, поэтому лишние части заметны. Название схемы в HTTP не зависит от регистра, а токен — зависит.",
    "tests": [
     {
      "input": "2\nt1 anna write\nt2 bot read\n4\nGET|Bearer t2\nPOST|Bearer t2\nPOST|bearer t1\nGET|",
      "expected": "200 bot\n403\n200 anna\n401"
     },
     {
      "input": "1\nt1 anna read\n3\nGET|t1\nGET|Basic t1\nGET|Bearer T1",
      "expected": "401\n401\n401"
     },
     {
      "input": "1\nk9 olga write\n1\nDELETE|Bearer k9",
      "expected": "200 olga"
     }
    ]
   },
   {
    "q": "Сделайте маленький API книг в памяти. Запросы приходят строками, книги хранятся до конца программы.\nPOST /books с телом создаёт книгу: код 201. Номера выдаются с 1 и не используются повторно. GET /books/номер отвечает 200, DELETE /books/номер — 204. Если книги нет, ответ 404.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). В каждой из следующих n строк — метод, адрес и, только для POST, тело через пробел. Тело — правильный объект JSON.\n\nВыходные данные:\nДля каждого запроса — код ответа. Для 201 и 200 после кода через пробел — книга в формате JSON: сначала ключ id, затем остальные ключи в том порядке, в каком они пришли. Русские буквы не заменяйте кодами. Поле id из тела запроса не учитывайте.",
    "lang": "python",
    "starter": "import json\n\nbooks = {}\nlast_id = 0",
    "solution": "import json\n\nbooks = {}\nlast_id = 0\n\ndef show(code, book):\n    print(code, json.dumps(book, ensure_ascii=False))\n\nfor _ in range(int(input())):\n    method, path, *body = input().split(\" \", 2)\n    if method == \"POST\":\n        data = json.loads(body[0])\n        data.pop(\"id\", None)\n        last_id += 1\n        books[last_id] = {\"id\": last_id, **data}\n        show(201, books[last_id])\n        continue\n    book_id = int(path.removeprefix(\"/books/\"))\n    if book_id not in books:\n        print(404)\n    elif method == \"GET\":\n        show(200, books[book_id])\n    else:\n        del books[book_id]\n        print(204)",
    "method": "Ограничение 2 в split сохраняет пробелы внутри тела. Номер хранится в отдельной переменной: если брать max(books) + 1, после удаления последней книги её номер достанется новой, и старые ссылки приведут не туда. Поле id задаёт только сервер, поэтому присланное значение выбрасываем.",
    "tests": [
     {
      "input": "4\nPOST /books {\"title\": \"Идиот\", \"year\": 1869}\nGET /books/1\nDELETE /books/1\nGET /books/1",
      "expected": "201 {\"id\": 1, \"title\": \"Идиот\", \"year\": 1869}\n200 {\"id\": 1, \"title\": \"Идиот\", \"year\": 1869}\n204\n404"
     },
     {
      "input": "3\nPOST /books {\"title\": \"А\", \"id\": 99}\nDELETE /books/1\nPOST /books {\"title\": \"Б\"}",
      "expected": "201 {\"id\": 1, \"title\": \"А\"}\n204\n201 {\"id\": 2, \"title\": \"Б\"}"
     },
     {
      "input": "1\nDELETE /books/5",
      "expected": "404"
     }
    ]
   },
   {
    "q": "Обработайте запрос PATCH к профилю. Менять можно только поля name, city и age. Поля role и balance изменять нельзя, и неизвестные поля тоже. Если в запросе есть хотя бы одно запрещённое поле, профиль не меняется.\n\nВходные данные:\nПервая строка — текущий профиль, вторая — изменения. Обе строки — объекты JSON.\n\nВыходные данные:\nЕсли всё разрешено: первая строка «200», вторая — новый профиль в формате JSON с ключами по алфавиту, без замены русских букв кодами. Иначе: первая строка «422», вторая — запрещённые поля по алфавиту через запятую и пробел.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nALLOWED = {\"name\", \"city\", \"age\"}\n\nprofile = json.loads(input())\nchanges = json.loads(input())\n\nforbidden = sorted(changes.keys() - ALLOWED)\nif forbidden:\n    print(422)\n    print(\", \".join(forbidden))\nelse:\n    profile.update(changes)\n    print(200)\n    print(json.dumps(profile, ensure_ascii=False, sort_keys=True))",
    "method": "Список разрешённых полей надёжнее списка запрещённых: о новом секретном поле легко забыть. Ключи словаря ведут себя как множество, поэтому лишние поля находит вычитание. Без такой проверки любой пользователь прислал бы role и стал администратором.",
    "tests": [
     {
      "input": "{\"name\": \"Аня\", \"city\": \"Омск\", \"role\": \"user\"}\n{\"city\": \"Томск\", \"age\": 30}",
      "expected": "200\n{\"age\": 30, \"city\": \"Томск\", \"name\": \"Аня\", \"role\": \"user\"}"
     },
     {
      "input": "{\"name\": \"Аня\", \"role\": \"user\"}\n{\"role\": \"admin\", \"name\": \"Анна\", \"balance\": 1000}",
      "expected": "422\nbalance, role"
     },
     {
      "input": "{\"name\": \"Аня\"}\n{}",
      "expected": "200\n{\"name\": \"Аня\"}"
     }
    ]
   },
   {
    "q": "Выдавайте ленту записей по курсору. Курсор — номер последней записи, которую клиент уже видел. В ответ идут записи с номером больше курсора, по возрастанию, не больше limit штук.\n\nВходные данные:\nПервая строка — номера записей через пробел (от 1 до 1000 разных целых положительных чисел в любом порядке). Вторая строка — целое число limit (от 1 до 100).\n\nВыходные данные:\nПройдите всю ленту, как это сделал бы клиент, начиная с курсора 0. Для каждого ответа — строка «номера через пробел | next», где next — курсор для следующего запроса: номер последней выданной записи или «null», если записей больше нет.",
    "lang": "python",
    "starter": "",
    "solution": "ids = sorted(map(int, input().split()))\nlimit = int(input())\n\ndef read_feed(cursor):\n    found = [n for n in ids if n > cursor][:limit + 1]\n    items = found[:limit]\n    next_cursor = items[-1] if len(found) > limit else None\n    return items, next_cursor\n\ncursor = 0\nwhile cursor is not None:\n    items, cursor = read_feed(cursor)\n    print(*items, \"|\", \"null\" if cursor is None else cursor)",
    "method": "Сервер берёт на одну запись больше, чем просили. Если лишняя нашлась, значит, продолжение есть. Так обходятся без подсчёта всех строк. В базе это запрос WHERE id > курсор ORDER BY id LIMIT limit + 1, он работает быстро для любой части ленты.",
    "tests": [
     {
      "input": "5 3 9 1 12\n2",
      "expected": "1 3 | 3\n5 9 | 9\n12 | null"
     },
     {
      "input": "4 2\n2",
      "expected": "2 4 | null"
     },
     {
      "input": "10 30 20\n1",
      "expected": "10 | 10\n20 | 20\n30 | null"
     }
    ]
   },
   {
    "q": "Приведите ошибки сервиса к одной форме. Ошибки приходят кодом и текстом. Ошибки клиента (коды от 400 до 499) показывают как есть. Для ошибок сервера (500 и выше) настоящий текст уходит в журнал, а клиент видит «Внутренняя ошибка» и номер записи журнала.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). В каждой из следующих n строк — код ошибки (от 400 до 599) и её текст через пробел. Текст может содержать пробелы и кавычки.\n\nВыходные данные:\nДля каждой ошибки — объект JSON вида {\"error\": {\"code\": код, \"message\": текст}}, у ошибок сервера внутри error есть ещё ключ log_id — номер записи. Русские буквы не заменяйте кодами. После всех ответов выведите строку «Журнал:» и записи «номер: текст», номера идут с 1. Если записей нет, после «Журнал:» выведите «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nlog = []\nfor _ in range(int(input())):\n    code, text = input().split(\" \", 1)\n    error = {\"code\": int(code), \"message\": text}\n    if error[\"code\"] >= 500:\n        log.append(text)\n        error[\"message\"] = \"Внутренняя ошибка\"\n        error[\"log_id\"] = len(log)\n    print(json.dumps({\"error\": error}, ensure_ascii=False))\n\nprint(\"Журнал:\")\nfor number, text in enumerate(log, 1):\n    print(f\"{number}: {text}\")\nif not log:\n    print(\"пусто\")",
    "method": "Текст ошибки сервера может содержать SQL, пути и даже пароли, поэтому наружу он не уходит. Номер записи связывает жалобу пользователя с журналом. Кавычки внутри текста экранирует json.dumps, поэтому JSON собирают функцией, а не склейкой строк.",
    "tests": [
     {
      "input": "2\n404 Книга 9 не найдена\n500 no such table: book",
      "expected": "{\"error\": {\"code\": 404, \"message\": \"Книга 9 не найдена\"}}\n{\"error\": {\"code\": 500, \"message\": \"Внутренняя ошибка\", \"log_id\": 1}}\nЖурнал:\n1: no such table: book"
     },
     {
      "input": "1\n422 Поле \"title\" пустое",
      "expected": "{\"error\": {\"code\": 422, \"message\": \"Поле \\\"title\\\" пустое\"}}\nЖурнал:\nпусто"
     },
     {
      "input": "2\n503 db is down\n500 KeyError: 'id'",
      "expected": "{\"error\": {\"code\": 503, \"message\": \"Внутренняя ошибка\", \"log_id\": 1}}\n{\"error\": {\"code\": 500, \"message\": \"Внутренняя ошибка\", \"log_id\": 2}}\nЖурнал:\n1: db is down\n2: KeyError: 'id'"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какой адрес лучше подходит для удаления книги номер 7?",
    "o": [
     "`GET /api/books/7/delete`",
     "`DELETE /api/books/7`",
     "`POST /api/deleteBook/7`",
     "`DELETE /api/books?delete=7`"
    ],
    "a": 1,
    "e": "Предмет называет адрес, а действие — метод HTTP."
   },
   {
    "q": "Какой код вернуть после успешного создания объекта?",
    "o": [
     "200",
     "204",
     "201",
     "302"
    ],
    "a": 2,
    "e": "201 Created. В заголовке Location сообщают адрес нового объекта."
   },
   {
    "q": "Клиент отправил JSON без заголовка `Content-Type`, и `get_json()` ответил ошибкой. Какой это код?",
    "o": [
     "401",
     "404",
     "500",
     "415"
    ],
    "a": 3,
    "e": "415 Unsupported Media Type: Flask не видит, что в теле лежит JSON."
   },
   {
    "q": "Чем 422 отличается от 400?",
    "o": [
     "Сервер сломался при разборе запроса",
     "JSON разобран, но значения не подходят",
     "Клиент не прислал токен доступа",
     "Запрошенный объект не найден в базе"
    ],
    "a": 1,
    "e": "400 говорит, что сам запрос нельзя понять."
   },
   {
    "q": "Зачем проверять год через `type(year) is not int`, а не `isinstance(year, int)`?",
    "o": [
     "Потому что `isinstance` не работает с числами из JSON",
     "Потому что `type` умеет превращать строку в число",
     "Потому что `isinstance(True, int)` возвращает `True`",
     "Потому что `isinstance` выбросит ошибку для строки"
    ],
    "a": 2,
    "e": "bool — наследник int, и значение true из JSON прошло бы проверку."
   },
   {
    "q": "Код копирует в модель все поля из запроса. Чем это опасно?",
    "o": [
     "Ответ станет длиннее и будет передаваться дольше",
     "Flask не сможет превратить модель обратно в JSON",
     "Клиент сможет прислать поле `role` и получить чужие права",
     "База данных перестанет выдавать новым строкам номера"
    ],
    "a": 2,
    "e": "Это уязвимость mass assignment. Разрешённые поля перечисляют явно."
   },
   {
    "q": "Зачем при пагинации нужен `order_by`?",
    "o": [
     "Без порядка база данных вернёт ошибку синтаксиса",
     "Без порядка записи могут повторяться или теряться между страницами",
     "Он ограничивает размер одной страницы",
     "Он считает общее число записей в таблице"
    ],
    "a": 1,
    "e": "База не обещает никакого порядка строк, если его не попросить."
   },
   {
    "q": "В чём преимущество курсора перед номером страницы?",
    "o": [
     "Он позволяет сразу перейти на страницу с любым номером",
     "Он показывает клиенту общее число страниц",
     "Он быстр на любой глубине и не сбивается от новых записей",
     "Он не требует сортировки записей в запросе"
    ],
    "a": 2,
    "e": "Сервер просто ищет записи с номером больше курсора."
   },
   {
    "q": "Почему для хеша API-токена достаточно быстрого SHA-256?",
    "o": [
     "Токен действует только внутри одной сессии браузера",
     "Токен в базе можно хранить и без хеша",
     "SHA-256 сам добавляет соль к каждой строке",
     "Токен — длинная случайная строка, её нельзя перебрать"
    ],
    "a": 3,
    "e": "Медленные хеши нужны паролям: их придумывают люди, и вариантов мало."
   },
   {
    "q": "Нужна ли CSRF-защита API, который пускает только по заголовку `Authorization`?",
    "o": [
     "Да, любой запрос POST требует CSRF-токена",
     "Нет, браузер не добавляет этот заголовок сам",
     "Нет, потому что такой API работает без HTTPS",
     "Да, иначе токен увидят другие пользователи"
    ],
    "a": 1,
    "e": "CSRF использует cookie, которые браузер прикладывает автоматически."
   }
  ]
 },
 {
  "id": "fl-3-2",
  "body": "## Дела, общие для всех страниц\nПредставьте: на каждой странице нужно узнать пользователя, посчитать время ответа, добавить заголовок и записать строку в журнал. Страниц пятьдесят. Копировать один и тот же код пятьдесят раз нельзя: где-нибудь забудете, а исправлять придётся везде.\n\nТакой код выносят в **промежуточный слой** (middleware): он стоит между сервером и вашими функциями и обрабатывает каждый запрос по пути туда и обратно. В Flask для этого есть несколько инструментов, от простых к глубоким:\n- функции `before_request` и `after_request`;\n- обработчики ошибок;\n- журнал;\n- свой декоратор — для части страниц;\n- слой WSGI — снаружи всего приложения.\n\n## before_request и after_request\nФункция с декоратором `before_request` выполняется **перед** каждым запросом, с `after_request` — **после**. Вторая получает готовый ответ и обязана его вернуть.\n```python\nimport time\nfrom flask import Flask, g, request\n\napp = Flask(__name__)\n\n@app.before_request\ndef start_timer():\n    g.start = time.perf_counter()\n\n@app.before_request\ndef check_key():\n    if request.path.startswith(\"/api/\") and \"X-Api-Key\" not in request.headers:\n        return {\"error\": \"нужен ключ\"}, 401      # запрос дальше не пойдёт\n\n@app.after_request\ndef add_headers(response):\n    spent = (time.perf_counter() - g.start) * 1000\n    response.headers[\"X-Time-Ms\"] = f\"{spent:.1f}\"\n    return response                              # забыть нельзя\n\n@app.get(\"/api/books\")\ndef books():\n    return {\"books\": []}\n\nclient = app.test_client()\ndenied = client.get(\"/api/books\")\nprint(denied.status_code, \"X-Time-Ms\" in denied.headers)                        # 401 True\nprint(client.get(\"/api/books\", headers={\"X-Api-Key\": \"k1\"}).status_code)        # 200\n```\nПравила, которые нужно помнить:\n- если `before_request` **что-то вернула**, это и есть ответ. Сама страница не вызывается. Если не вернула ничего (`None`), запрос идёт дальше;\n- функции «до» выполняются в порядке записи, функции «после» — **в обратном**. Получаются слои, как у луковицы;\n- функции «после» выполняются и тогда, когда ответила функция «до»;\n- данные между ними передают через `g`, а не через глобальные переменные.\n\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\nsteps = []\napp.before_request(lambda: steps.append(\"до 1\"))\napp.before_request(lambda: steps.append(\"до 2\"))\n\n@app.after_request\ndef after_one(response):\n    steps.append(\"после 1\")\n    return response\n\n@app.after_request\ndef after_two(response):\n    steps.append(\"после 2\")\n    return response\n\n@app.get(\"/\")\ndef index():\n    steps.append(\"страница\")\n    return \"ок\"\n\napp.test_client().get(\"/\")\nprint(steps)        # ['до 1', 'до 2', 'страница', 'после 2', 'после 1']\n```\nМетод `append` возвращает `None`, поэтому запрос не прерывается.\n\nЕсть и третья функция — `teardown_request`. Она вызывается в самом конце, даже если страница упала, и получает ошибку или `None`. В ней закрывают файлы и соединения. Ответ она изменить не может.\n\nУ блюпринта есть свои такие же функции. `bp.before_request` работает только для страниц этого раздела. Это удобный способ закрыть всю панель управления одной проверкой.\n\n## errorhandler: что увидит человек при ошибке\nОбработчик ошибок превращает ошибку в ответ. Его можно повесить на код или на класс исключения — в том числе на свой:\n```python\nfrom flask import Flask, request\nfrom werkzeug.exceptions import HTTPException\n\nclass NotEnoughMoney(Exception):\n    def __init__(self, missing):\n        self.missing = missing\n\napp = Flask(__name__)\napp.json.ensure_ascii = False\n\n@app.errorhandler(NotEnoughMoney)\ndef handle_money(error):\n    return {\"error\": \"Не хватает денег\", \"missing\": error.missing}, 409\n\n@app.errorhandler(HTTPException)\ndef handle_http(error):\n    return {\"error\": error.name}, error.code\n\n@app.errorhandler(Exception)\ndef handle_unexpected(error):\n    return {\"error\": \"Внутренняя ошибка\"}, 500\n\n@app.get(\"/buy/<int:price>\")\ndef buy(price):\n    if price > 100:\n        raise NotEnoughMoney(price - 100)\n    return {\"ok\": True, \"part\": 100 // price}\n\nclient = app.test_client()\nfor path in (\"/buy/50\", \"/buy/130\", \"/buy/0\", \"/oops\"):\n    response = client.get(path)\n    print(response.status_code, response.get_json())\n# 200 {'ok': True, 'part': 2}\n# 409 {'error': 'Не хватает денег', 'missing': 30}\n# 500 {'error': 'Внутренняя ошибка'}\n# 404 {'error': 'Not Found'}\n```\nFlask выбирает **самый точный** обработчик: сначала ищет класс самой ошибки, потом её предков. Поэтому `NotEnoughMoney` не попала в общий `Exception`.\n\nОбработчик `Exception` без обработчика `HTTPException` — ловушка. Ошибка 404 тоже исключение, и вместо «не найдено» клиент получит 500. Вторая ловушка: общий обработчик прячет ошибку и от вас. Внутри него обязательно пишите её в журнал.\n\nСвои исключения разгружают код: функция, которая считает деньги, просто сообщает о беде и ничего не знает о HTTP. В ответ её превращает обработчик, один на всё приложение.\n\n## Logging: журнал\nНа сервере никто не смотрит в терминал. О том, что произошло ночью, расскажет только **журнал**. Flask использует стандартный модуль `logging`, а готовый журнал приложения — `app.logger`.\n\nУ записей есть уровни: `DEBUG` — мелочи для отладки, `INFO` — обычные события, `WARNING` — подозрительно, `ERROR` — ошибка, `CRITICAL` — всё сломалось. Журнал пропускает записи не ниже своего уровня. По умолчанию это `WARNING`, а в режиме отладки — `DEBUG`.\n\nНастройку делают **до** создания приложения:\n```python\nimport logging\nimport sys\n\nlogging.basicConfig(stream=sys.stdout, level=logging.INFO, format=\"%(levelname)s %(name)s: %(message)s\")\n\nfrom flask import Flask, request\n\napp = Flask(\"shop\")\n\n@app.after_request\ndef access_log(response):\n    app.logger.info(\"%s %s %s\", request.method, request.path, response.status_code)\n    return response\n\n@app.errorhandler(Exception)\ndef unexpected(error):\n    app.logger.error(\"Сбой на %s: %r\", request.path, error)\n    return \"Внутренняя ошибка\", 500\n\n@app.get(\"/\")\ndef index():\n    app.logger.debug(\"эта запись не видна: уровень ниже INFO\")\n    return \"ок\"\n\n@app.get(\"/fail\")\ndef fail():\n    return str(1 / 0)\n\nclient = app.test_client()\nclient.get(\"/\")\nclient.get(\"/fail\")\n# INFO shop: GET / 200\n# ERROR shop: Сбой на /fail: ZeroDivisionError('division by zero')\n# INFO shop: GET /fail 500\n```\nВ настоящей программе в формат добавляют время: `%(asctime)s`. А внутри `except` или обработчика вместо `error` зовут `app.logger.exception(\"Сбой\")`: он допишет полный путь ошибки по файлам (traceback).\n\nЧто важно:\n- аргументы передают через запятую: `info(\"%s\", path)`. Строка соберётся, только если запись нужна;\n- не пишите в журнал пароли, токены и номера карт;\n- на сервере журнал пишут в стандартный вывод, а собирает его система. Так работают и контейнеры, о них будет отдельный курс.\n\n### Номер запроса\nЕсли одновременно идут сто запросов, их записи перемешаны. Поэтому каждому запросу дают случайный номер, добавляют его во все записи и возвращают в заголовке. Пользователь сообщает номер, и вы сразу находите все строки:\n```python\nimport uuid\nfrom flask import Flask, g, request\n\napp = Flask(__name__)\n\n@app.before_request\ndef set_request_id():\n    g.request_id = request.headers.get(\"X-Request-ID\") or uuid.uuid4().hex[:8]\n\n@app.after_request\ndef send_request_id(response):\n    response.headers[\"X-Request-ID\"] = g.request_id\n    return response\n\n@app.get(\"/\")\ndef index():\n    return f\"запрос {g.request_id}\"\n\nresponse = app.test_client().get(\"/\", headers={\"X-Request-ID\": \"abc123\"})\nprint(response.text, response.headers[\"X-Request-ID\"])      # запрос abc123 abc123\n```\n\n## WSGI изнутри\nFlask сам не слушает порт. Этим занимается сервер: при разработке — встроенный, на настоящем сайте — Gunicorn. А разговаривают они по правилам **WSGI** (произносят «виски»). Это договор о том, как сервер вызывает приложение на Python.\n\nДоговор простой. Приложение — это то, что можно вызвать с двумя аргументами:\n- `environ` — словарь с запросом: метод, адрес, заголовки;\n- `start_response` — функция, которой сообщают код и заголовки.\n\nВернуть нужно набор кусков тела **в байтах**. Вот целое веб-приложение без Flask:\n```python\ndef simple_app(environ, start_response):\n    text = f\"{environ['REQUEST_METHOD']} {environ['PATH_INFO']}\"\n    start_response(\"200 OK\", [(\"Content-Type\", \"text/plain; charset=utf-8\")])\n    return [text.encode()]\n\ndef start_response(status, headers):\n    print(status, headers)\n\nbody = simple_app({\"REQUEST_METHOD\": \"GET\", \"PATH_INFO\": \"/hello\"}, start_response)\nprint(b\"\".join(body))\n# 200 OK [('Content-Type', 'text/plain; charset=utf-8')]\n# b'GET /hello'\n```\nОбъект `app` из Flask устроен так же: сервер вызывает `app(environ, start_response)`, а Flask собирает из `environ` удобный `request`. Заголовки лежат в `environ` под большими именами с приставкой: `X-Api-Key` превращается в `HTTP_X_API_KEY`.\n\n### Слой WSGI\nРаз приложение — просто вызываемый объект, его можно обернуть в другой такой же. Это и есть **WSGI middleware**. Внутрь Flask он не заглядывает и работает с любым фреймворком:\n```python\nfrom flask import Flask\n\nclass MaintenanceMiddleware:\n    \"\"\"Закрывает сайт на время работ.\"\"\"\n    def __init__(self, wsgi_app, enabled):\n        self.wsgi_app = wsgi_app\n        self.enabled = enabled\n\n    def __call__(self, environ, start_response):\n        if self.enabled and environ[\"PATH_INFO\"] != \"/health\":\n            start_response(\"503 Service Unavailable\", [(\"Content-Type\", \"text/plain; charset=utf-8\")])\n            return [\"Ведутся работы\".encode()]\n        return self.wsgi_app(environ, start_response)       # передаём дальше\n\napp = Flask(__name__)\napp.add_url_rule(\"/\", view_func=lambda: \"главная\", endpoint=\"index\")\napp.add_url_rule(\"/health\", view_func=lambda: \"ok\", endpoint=\"health\")\napp.wsgi_app = MaintenanceMiddleware(app.wsgi_app, enabled=True)\n\nclient = app.test_client()\nprint(client.get(\"/\").status_code, client.get(\"/\").text)        # 503 Ведутся работы\nprint(client.get(\"/health\").status_code)                        # 200\n```\nОборачивают `app.wsgi_app`, а не сам `app`: тогда `app` остаётся объектом Flask, и его методы работают.\n\n> Сначала берите `before_request` и `after_request`: там доступны `request`, `g` и сессия. Слой WSGI нужен, когда задача не связана с Flask.\n\n## Свой декоратор\n`before_request` действует на все страницы. Если правило нужно только некоторым, пишут декоратор. Вы уже делали `role_required`. Ещё пример — проверка обязательных полей:\n```python\nfrom functools import wraps\nfrom flask import Flask, request\n\ndef require_json(*fields):\n    def decorator(view):\n        @wraps(view)\n        def wrapper(*args, **kwargs):\n            data = request.get_json(silent=True)        # None вместо ошибки\n            missing = [f for f in fields if not isinstance(data, dict) or f not in data]\n            if missing:\n                return {\"missing\": missing}, 422\n            return view(data, *args, **kwargs)\n        return wrapper\n    return decorator\n\napp = Flask(__name__)\n\n@app.post(\"/orders\")\n@require_json(\"item\", \"count\")\ndef create_order(data):\n    return {\"item\": data[\"item\"]}, 201\n\nclient = app.test_client()\nprint(client.post(\"/orders\", json={\"item\": \"чай\"}).get_json())                      # {'missing': ['count']}\nprint(client.post(\"/orders\", json={\"item\": \"чай\", \"count\": 2}).status_code)         # 201\n```\nПравила те же, что и раньше: `wraps` сохраняет имя, `*args, **kwargs` передают переменные из адреса, маршрут стоит сверху. Если декораторов несколько, верхний выполняется первым. Поэтому проверку входа ставят выше проверки данных.\n\n## Итоги\n- `before_request` может остановить запрос, `after_request` обязана вернуть ответ; порядок «после» обратный.\n- Flask выбирает самый точный обработчик ошибки. Общий `Exception` не должен прятать 404 и молчать.\n- Журнал ведут через `app.logger`, с уровнями, номером запроса и без секретов.\n- WSGI — вызов `app(environ, start_response)`, поэтому приложение можно обернуть слоем.\n- Правило для части страниц — декоратор с `wraps`.",
  "tasks": [
   {
    "q": "Определите, что попадёт в журнал. Запись попадает туда, если её уровень не ниже уровня журнала. Порядок уровней: DEBUG, INFO, WARNING, ERROR, CRITICAL.\n\nВходные данные:\nВ первой строке — уровень журнала. Во второй — целое число n (от 1 до 50). В каждой из следующих n строк — уровень записи и текст через пробел. В тексте могут быть пробелы.\n\nВыходные данные:\nПодходящие записи в исходном порядке в виде «[уровень] текст». Последняя строка — «пропущено: k», где k — сколько записей не попало в журнал.",
    "lang": "python",
    "starter": "",
    "solution": "LEVELS = [\"DEBUG\", \"INFO\", \"WARNING\", \"ERROR\", \"CRITICAL\"]\n\nlimit = LEVELS.index(input())\nskipped = 0\nfor _ in range(int(input())):\n    level, text = input().split(\" \", 1)\n    if LEVELS.index(level) >= limit:\n        print(f\"[{level}] {text}\")\n    else:\n        skipped += 1\nprint(\"пропущено:\", skipped)",
    "method": "Положение в списке заменяет важность уровня. Модуль logging делает то же самое числами: DEBUG — 10, INFO — 20 и так до CRITICAL — 50. Поэтому уровень меняют одной настройкой, а вызовы в коде не трогают.",
    "tests": [
     {
      "input": "WARNING\n3\nINFO GET / 200\nERROR база недоступна\nWARNING мало места",
      "expected": "[ERROR] база недоступна\n[WARNING] мало места\nпропущено: 1"
     },
     {
      "input": "DEBUG\n2\nDEBUG старт\nCRITICAL конец",
      "expected": "[DEBUG] старт\n[CRITICAL] конец\nпропущено: 0"
     },
     {
      "input": "CRITICAL\n1\nERROR сбой",
      "expected": "пропущено: 1"
     }
    ]
   },
   {
    "q": "Каждый ответ сайта должен получать защитный заголовок. Объект app уже создан.\n\nЧто нужно написать:\nКод на Python:\nфункция add_header с одним параметром response, которая выполняется после каждого запроса;\nона записывает в ответ заголовок X-Content-Type-Options со значением nosniff;\nфункция работает без ошибок, то есть возвращает то, что нужно Flask.",
    "lang": "text",
    "starter": "",
    "solution": "@app.after_request\ndef add_header(response):\n    response.headers[\"X-Content-Type-Options\"] = \"nosniff\"\n    return response",
    "method": "Функция после запроса получает готовый ответ и обязана его вернуть. Без return response Flask получит None вместо ответа, и каждая страница сайта упадёт с ошибкой 500. Скобок после after_request нет: сам декоратор не принимает параметров.",
    "tests": [
     {
      "check": "has(/^@app\\.after_request\\s*(#.*)?\\ndef add_header\\(\\s*response\\s*(:\\s*[\\w.]+\\s*)?\\)[^:\\n]*:/m)",
      "label": "Функция выполняется после запроса"
     },
     {
      "check": "has(/\\bresponse\\.headers(\\[\\s*[\"']X-Content-Type-Options[\"']\\s*\\]\\s*=\\s*[\"']nosniff[\"']|\\.(set|add|setdefault)\\(\\s*[\"']X-Content-Type-Options[\"']\\s*,\\s*[\"']nosniff[\"']\\s*\\)|\\.update\\(\\s*\\{\\s*[\"']X-Content-Type-Options[\"']\\s*:\\s*[\"']nosniff[\"']\\s*,?\\s*\\}\\s*\\))/i)",
      "label": "Заголовок записан в ответ"
     },
     {
      "check": "/^return\\s+\\(?response\\)?\\s*(#.*)?$/.test(lines[lines.length - 1]) && !has(/@app\\.before_request/)",
      "label": "Ответ возвращается последней строкой"
     }
    ]
   },
   {
    "q": "Напишите функцию, которая проводит запрос через слои. Функции «до» выполняются по порядку, функции «после» — в обратном порядке. Если функция «до» останавливает запрос, остальные функции «до» и страница не вызываются, а все функции «после» вызываются всё равно.\n\nВходные данные:\nПервая строка — имена функций «до» через пробел. Вторая строка — имена функций «после» через пробел. В каждой строке от 1 до 10 имён. Третья строка — имя функции «до», которая остановит запрос, или «-».\n\nВыходные данные:\nИмена в порядке вызова, по одному на строке. На месте страницы выведите слово «страница».",
    "lang": "python",
    "starter": "",
    "solution": "before = input().split()\nafter = input().split()\nstopper = input()\n\nfor name in before:\n    print(name)\n    if name == stopper:\n        break\nelse:\n    print(\"страница\")\n\nfor name in reversed(after):\n    print(name)",
    "method": "Ветка else у цикла for выполняется, только если не было break — это ровно случай «никто не остановил запрос». Обратный порядок делает слои симметричными: кто первым увидел запрос, последним увидит ответ.",
    "tests": [
     {
      "input": "таймер вход\nзаголовки журнал\n-",
      "expected": "таймер\nвход\nстраница\nжурнал\nзаголовки"
     },
     {
      "input": "таймер вход права\nжурнал\nвход",
      "expected": "таймер\nвход\nжурнал"
     },
     {
      "input": "a\nb c\na",
      "expected": "a\nc\nb"
     }
    ]
   },
   {
    "q": "Выберите обработчик ошибки так, как это делает Flask: сначала ищется обработчик для класса самой ошибки, затем для её родителя и так далее. Классы заданы в стартовом коде.\n\nВходные данные:\nПервая строка — классы, для которых есть обработчики, через пробел (от 1 до 6 разных). Вторая строка — целое число n (от 1 до 20). В каждой из следующих n строк — имя класса возникшей ошибки.\n\nВыходные данные:\nДля каждой ошибки — имя класса выбранного обработчика или «нет обработчика».",
    "lang": "python",
    "starter": "class AppError(Exception): pass\nclass NotFound(AppError): pass\nclass BookNotFound(NotFound): pass\nclass PaymentError(AppError): pass\n\nclasses = {c.__name__: c for c in (Exception, AppError, NotFound, BookNotFound, PaymentError, ValueError)}",
    "solution": "class AppError(Exception): pass\nclass NotFound(AppError): pass\nclass BookNotFound(NotFound): pass\nclass PaymentError(AppError): pass\n\nclasses = {c.__name__: c for c in (Exception, AppError, NotFound, BookNotFound, PaymentError, ValueError)}\n\nhandlers = set(input().split())\nfor _ in range(int(input())):\n    error = classes[input()]\n    for cls in error.__mro__:\n        if cls.__name__ in handlers:\n            print(cls.__name__)\n            break\n    else:\n        print(\"нет обработчика\")",
    "method": "Атрибут __mro__ перечисляет класс и его предков от самого точного к самому общему. Первый класс, для которого есть обработчик, и будет нужным. Порядок записи обработчиков в коде значения не имеет — этим errorhandler отличается от цепочки except.",
    "tests": [
     {
      "input": "Exception NotFound\n3\nBookNotFound\nPaymentError\nValueError",
      "expected": "NotFound\nException\nException"
     },
     {
      "input": "BookNotFound AppError\n3\nNotFound\nBookNotFound\nValueError",
      "expected": "AppError\nBookNotFound\nнет обработчика"
     },
     {
      "input": "PaymentError\n1\nNotFound",
      "expected": "нет обработчика"
     }
    ]
   },
   {
    "q": "Превратите заголовки запроса в ключи словаря environ. По правилам WSGI имя пишут большими буквами, дефис заменяют подчёркиванием и добавляют приставку «HTTP_». Исключения: Content-Type и Content-Length пишутся без приставки.\n\nВходные данные:\nВ первой строке — метод и полный адрес через пробел. После знака «?» в адресе могут идти параметры, знак «?» встречается не больше одного раза. Во второй строке — целое число n (от 0 до 20). В каждой из следующих n строк — заголовок вида «Имя: значение».\n\nВыходные данные:\nСтроки вида «КЛЮЧ=значение»: сначала REQUEST_METHOD, PATH_INFO и QUERY_STRING (после знака равенства пусто, если параметров нет), затем заголовки в исходном порядке.",
    "lang": "python",
    "starter": "",
    "solution": "method, url = input().split()\npath, _, query = url.partition(\"?\")\nenviron = {\"REQUEST_METHOD\": method, \"PATH_INFO\": path, \"QUERY_STRING\": query}\n\nfor _ in range(int(input())):\n    name, value = input().split(\": \", 1)\n    key = name.upper().replace(\"-\", \"_\")\n    if key not in (\"CONTENT_TYPE\", \"CONTENT_LENGTH\"):\n        key = \"HTTP_\" + key\n    environ[key] = value\n\nfor key, value in environ.items():\n    print(f\"{key}={value}\")",
    "method": "Метод partition всегда возвращает три части, поэтому адрес без знака «?» не требует отдельной проверки. Большие буквы убирают разницу между X-Api-Key и x-api-key: имена заголовков не зависят от регистра. Из такого словаря Flask и собирает объект request.",
    "tests": [
     {
      "input": "GET /books?page=2\n2\nHost: example.com\nX-Api-Key: k1",
      "expected": "REQUEST_METHOD=GET\nPATH_INFO=/books\nQUERY_STRING=page=2\nHTTP_HOST=example.com\nHTTP_X_API_KEY=k1"
     },
     {
      "input": "POST /login\n2\ncontent-type: application/json\nContent-Length: 27",
      "expected": "REQUEST_METHOD=POST\nPATH_INFO=/login\nQUERY_STRING=\nCONTENT_TYPE=application/json\nCONTENT_LENGTH=27"
     },
     {
      "input": "GET /\n0",
      "expected": "REQUEST_METHOD=GET\nPATH_INFO=/\nQUERY_STRING="
     }
    ]
   },
   {
    "q": "Напишите WSGI-слой «PrefixMiddleware». Он убирает из PATH_INFO приставку и передаёт запрос приложению. Если путь не равен приставке и не начинается с неё и косой черты, слой сам отвечает «404 Not Found» с телом «нет такого адреса». Если после приставки ничего не осталось, путь становится «/».\n\nВходные данные:\nПервая строка — приставка, например /shop. Вторая строка — целое число n (от 1 до 20). В каждой из следующих n строк — путь запроса.\n\nВыходные данные:\nДля каждого запроса — строка «статус | тело».",
    "lang": "python",
    "starter": "def app(environ, start_response):\n    start_response(\"200 OK\", [(\"Content-Type\", \"text/plain; charset=utf-8\")])\n    return [f\"страница {environ['PATH_INFO']}\".encode()]\n\nclass PrefixMiddleware:\n    pass\n\ndef request(wsgi_app, path):\n    result = []\n    body = wsgi_app({\"REQUEST_METHOD\": \"GET\", \"PATH_INFO\": path}, lambda status, headers: result.append(status))\n    return f\"{result[0]} | {b''.join(body).decode()}\"",
    "solution": "def app(environ, start_response):\n    start_response(\"200 OK\", [(\"Content-Type\", \"text/plain; charset=utf-8\")])\n    return [f\"страница {environ['PATH_INFO']}\".encode()]\n\nclass PrefixMiddleware:\n    def __init__(self, wsgi_app, prefix):\n        self.wsgi_app = wsgi_app\n        self.prefix = prefix\n\n    def __call__(self, environ, start_response):\n        path = environ[\"PATH_INFO\"]\n        if path != self.prefix and not path.startswith(self.prefix + \"/\"):\n            start_response(\"404 Not Found\", [(\"Content-Type\", \"text/plain; charset=utf-8\")])\n            return [\"нет такого адреса\".encode()]\n        environ[\"PATH_INFO\"] = path.removeprefix(self.prefix) or \"/\"\n        return self.wsgi_app(environ, start_response)\n\ndef request(wsgi_app, path):\n    result = []\n    body = wsgi_app({\"REQUEST_METHOD\": \"GET\", \"PATH_INFO\": path}, lambda status, headers: result.append(status))\n    return f\"{result[0]} | {b''.join(body).decode()}\"\n\nwrapped = PrefixMiddleware(app, input())\nfor _ in range(int(input())):\n    print(request(wrapped, input()))",
    "method": "Слой сам вызывается как приложение: принимает environ и start_response. Если он отвечает сам, то обязан вызвать start_response и вернуть список байтов. Проверка с косой чертой нужна, чтобы адрес /shopping не приняли за раздел /shop.",
    "tests": [
     {
      "input": "/shop\n3\n/shop/cart\n/shop\n/shopping",
      "expected": "200 OK | страница /cart\n200 OK | страница /\n404 Not Found | нет такого адреса"
     },
     {
      "input": "/api/v1\n2\n/api/v1/books/7\n/",
      "expected": "200 OK | страница /books/7\n404 Not Found | нет такого адреса"
     },
     {
      "input": "/a\n1\n/a/a/b",
      "expected": "200 OK | страница /a/b"
     }
    ]
   },
   {
    "q": "Напишите декоратор «retry(times)». Он вызывает функцию и, если она выбросила ConnectionError, повторяет вызов. Всего попыток не больше times. Если не удалась и последняя, ошибка идёт дальше. Другие ошибки не перехватываются.\n\nВходные данные:\nПервая строка — целое число times (от 1 до 10). Вторая строка — результаты попыток через пробел: «ok» — успех, «conn» — ConnectionError, «bad» — ValueError. Их не меньше, чем times.\n\nВыходные данные:\nПервая строка — «готово», «ConnectionError» или «ValueError». Вторая строка — сколько раз функция была вызвана.",
    "lang": "python",
    "starter": "from functools import wraps\n\ntimes = int(input())\nresults = input().split()\ncalls = 0\n\n# напишите декоратор retry и поставьте его над функцией\n\ndef send():\n    global calls\n    result = results[calls]\n    calls += 1\n    if result == \"conn\":\n        raise ConnectionError\n    if result == \"bad\":\n        raise ValueError\n    return \"готово\"",
    "solution": "from functools import wraps\n\ntimes = int(input())\nresults = input().split()\ncalls = 0\n\ndef retry(times):\n    def decorator(function):\n        @wraps(function)\n        def wrapper(*args, **kwargs):\n            for attempt in range(1, times + 1):\n                try:\n                    return function(*args, **kwargs)\n                except ConnectionError:\n                    if attempt == times:\n                        raise\n        return wrapper\n    return decorator\n\n@retry(times)\ndef send():\n    global calls\n    result = results[calls]\n    calls += 1\n    if result == \"conn\":\n        raise ConnectionError\n    if result == \"bad\":\n        raise ValueError\n    return \"готово\"\n\ntry:\n    print(send())\nexcept (ConnectionError, ValueError) as error:\n    print(type(error).__name__)\nprint(calls)",
    "method": "У декоратора с параметром три уровня: retry получает число, decorator — функцию, wrapper — её аргументы. Ключевое слово raise без имени отправляет дальше ту же самую ошибку. Повторять стоит только временные сбои: неверные данные от повтора не исправятся.",
    "tests": [
     {
      "input": "3\nconn conn ok",
      "expected": "готово\n3"
     },
     {
      "input": "2\nconn conn ok",
      "expected": "ConnectionError\n2"
     },
     {
      "input": "5\nconn bad ok ok ok",
      "expected": "ValueError\n2"
     }
    ]
   },
   {
    "q": "Разберите журнал запросов и найдите медленные адреса.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). В каждой из следующих n строк через пробел: метод, путь, код ответа и время в миллисекундах (целое). В пути после знака «?» могут идти параметры, их нужно отбросить.\n\nВыходные данные:\nДля каждого пути — строка «путь запросов=a ошибок=b среднее=c», где ошибки — ответы с кодом 500 и больше, а среднее время округлено до одного знака после точки. Порядок: по убыванию среднего времени, при равенстве — по алфавиту пути.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import defaultdict\n\ntimes = defaultdict(list)\nerrors = defaultdict(int)\nfor _ in range(int(input())):\n    method, path, status, ms = input().split()\n    path = path.split(\"?\")[0]\n    times[path].append(int(ms))\n    if int(status) >= 500:\n        errors[path] += 1\n\ndef average(path):\n    return sum(times[path]) / len(times[path])\n\nfor path in sorted(times, key=lambda p: (-average(p), p)):\n    print(f\"{path} запросов={len(times[path])} ошибок={errors[path]} среднее={average(path):.1f}\")",
    "method": "Ключ сортировки — пара: минус перед средним даёт убывание, а путь решает спор при равенстве. Параметры отбрасывают, иначе каждая страница списка считалась бы отдельным адресом. Ответы 4xx ошибками сервера не считаем: там ошибся клиент.",
    "tests": [
     {
      "input": "4\nGET /books?page=1 200 10\nGET /books?page=2 500 31\nPOST /login 401 120\nGET / 200 5",
      "expected": "/login запросов=1 ошибок=0 среднее=120.0\n/books запросов=2 ошибок=1 среднее=20.5\n/ запросов=1 ошибок=0 среднее=5.0"
     },
     {
      "input": "2\nGET /b 200 7\nGET /a 200 7",
      "expected": "/a запросов=1 ошибок=0 среднее=7.0\n/b запросов=1 ошибок=0 среднее=7.0"
     },
     {
      "input": "3\nGET /x 503 1\nGET /x 502 1\nGET /x 200 2",
      "expected": "/x запросов=3 ошибок=2 среднее=1.3"
     }
    ]
   },
   {
    "q": "Перед записью в журнал спрячьте секреты. В данных запроса могут быть вложенные объекты и списки. Значение любого ключа password, token или card (в любом регистре) замените на «***».\n\nВходные данные:\nОдна строка — правильный JSON: объект или список. Глубина вложенности не больше 20.\n\nВыходные данные:\nОдна строка — те же данные в формате JSON с заменёнными значениями. Порядок ключей не меняйте, русские буквы не заменяйте кодами.",
    "lang": "python",
    "starter": "import json\n\nSECRET = {\"password\", \"token\", \"card\"}",
    "solution": "import json\n\nSECRET = {\"password\", \"token\", \"card\"}\n\ndef hide(data):\n    if isinstance(data, dict):\n        return {key: \"***\" if key.lower() in SECRET else hide(value) for key, value in data.items()}\n    if isinstance(data, list):\n        return [hide(item) for item in data]\n    return data\n\nprint(json.dumps(hide(json.loads(input())), ensure_ascii=False))",
    "method": "Функция вызывает сама себя для вложенных объектов и списков, а простые значения возвращает как есть. Секретное значение заменяют целиком, даже если это объект. Функция создаёт новые данные и не портит исходные: они ещё нужны странице.",
    "tests": [
     {
      "input": "{\"email\": \"a@b.c\", \"password\": \"кот123\"}",
      "expected": "{\"email\": \"a@b.c\", \"password\": \"***\"}"
     },
     {
      "input": "{\"user\": {\"name\": \"Аня\", \"Token\": \"t1\"}, \"cards\": [{\"card\": 1234}, 5]}",
      "expected": "{\"user\": {\"name\": \"Аня\", \"Token\": \"***\"}, \"cards\": [{\"card\": \"***\"}, 5]}"
     },
     {
      "input": "[1, \"password\", null]",
      "expected": "[1, \"password\", null]"
     }
    ]
   },
   {
    "q": "Соберите мини-Flask. Класс App хранит маршруты, функции «до» и «после» и обработчики ошибок. Метод handle проводит запрос через все шаги: функции «до» (первая, которая вернула не None, даёт ответ), страница, при ошибке — обработчик, затем функции «после» в обратном порядке. Ответ — список из кода и текста.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). В каждой из следующих n строк — путь запроса и имя пользователя через пробел.\n\nВыходные данные:\nДля каждого запроса — строка «код текст». Сами страницы и функции уже есть в стартовом коде. Для неизвестного пути код 404 и текст «нет страницы», для ошибки без обработчика — код 500 и текст «сбой»; функции «после» выполняются и для таких ответов. Классы обработчиков ищите точно по классу ошибки, без предков.",
    "lang": "python",
    "starter": "class App:\n    def __init__(self):\n        self.routes = {}\n        self.before = []\n        self.after = []\n        self.errors = {}\n\n    def handle(self, path, user):\n        pass                            # напишите этот метод\n\napp = App()\n\ndef block(path, user):\n    if user == \"bot\":\n        return [403, \"ботам нельзя\"]\n\ndef sign(response):\n    response[1] += \"!\"\n    return response\n\ndef brackets(response):\n    response[1] = f\"[{response[1]}]\"\n    return response\n\ndef divide(user):\n    return [200, str(10 // len(user.strip(\"x\")))]\n\napp.routes = {\"/\": lambda user: [200, f\"привет, {user}\"], \"/divide\": divide, \"/int\": lambda user: [200, str(int(user))]}\napp.before = [block]\napp.after = [sign, brackets]\napp.errors = {ZeroDivisionError: lambda error: [400, \"деление на ноль\"]}\n\nfor _ in range(int(input())):\n    code, text = app.handle(*input().split())\n    print(code, text)",
    "solution": "class App:\n    def __init__(self):\n        self.routes = {}\n        self.before = []\n        self.after = []\n        self.errors = {}\n\n    def dispatch(self, path, user):\n        for function in self.before:\n            response = function(path, user)\n            if response is not None:\n                return response\n        if path not in self.routes:\n            return [404, \"нет страницы\"]\n        try:\n            return self.routes[path](user)\n        except Exception as error:\n            handler = self.errors.get(type(error))\n            return handler(error) if handler else [500, \"сбой\"]\n\n    def handle(self, path, user):\n        response = self.dispatch(path, user)\n        for function in reversed(self.after):\n            response = function(response)\n        return response\n\napp = App()\n\ndef block(path, user):\n    if user == \"bot\":\n        return [403, \"ботам нельзя\"]\n\ndef sign(response):\n    response[1] += \"!\"\n    return response\n\ndef brackets(response):\n    response[1] = f\"[{response[1]}]\"\n    return response\n\ndef divide(user):\n    return [200, str(10 // len(user.strip(\"x\")))]\n\napp.routes = {\"/\": lambda user: [200, f\"привет, {user}\"], \"/divide\": divide, \"/int\": lambda user: [200, str(int(user))]}\napp.before = [block]\napp.after = [sign, brackets]\napp.errors = {ZeroDivisionError: lambda error: [400, \"деление на ноль\"]}\n\nfor _ in range(int(input())):\n    code, text = app.handle(*input().split())\n    print(code, text)",
    "method": "Отдельный метод dispatch получает ответ любым способом: от функции «до», от страницы или от обработчика. После него путь один — функции «после». Поэтому их не нужно вызывать в каждой ветке. Настоящий Flask устроен похоже: у него тоже есть внутренний метод с названием dispatch_request.",
    "tests": [
     {
      "input": "4\n/ anna\n/ bot\n/oops anna\n/divide xx",
      "expected": "200 [привет, anna]!\n403 [ботам нельзя]!\n404 [нет страницы]!\n400 [деление на ноль]!"
     },
     {
      "input": "2\n/int 42\n/int anna",
      "expected": "200 [42]!\n500 [сбой]!"
     },
     {
      "input": "1\n/divide xab",
      "expected": "200 [5]!"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Функция `before_request` вернула строку. Что произойдёт?",
    "o": [
     "Строка станет ответом, страница не вызовется",
     "Строка добавится в начало ответа страницы",
     "Flask сообщит об ошибке и ответит 500",
     "Строка попадёт в журнал, запрос пойдёт дальше"
    ],
    "a": 0,
    "e": "Любое значение, кроме None, считается готовым ответом."
   },
   {
    "q": "В `after_request` забыли написать `return response`. Что будет?",
    "o": [
     "Каждый запрос закончится ошибкой 500",
     "Ответ уйдёт без изменений",
     "Функция перестанет вызываться",
     "Клиент получит пустой ответ 204"
    ],
    "a": 0,
    "e": "Flask ждёт от функции объект ответа, а получает None."
   },
   {
    "q": "Записаны `after_request` A, затем B. В каком порядке они сработают?",
    "o": [
     "Сначала A, потом B",
     "Только последняя, B",
     "Порядок каждый раз случайный",
     "Сначала B, потом A"
    ],
    "a": 3,
    "e": "Функции «после» выполняются в обратном порядке, как слои луковицы."
   },
   {
    "q": "Где хранить данные одного запроса, чтобы передать их из `before_request` на страницу?",
    "o": [
     "В глобальной переменной",
     "В `app.config`",
     "В объекте `g`",
     "В переменных окружения"
    ],
    "a": 2,
    "e": "Глобальная переменная общая для всех запросов, и данные разных людей перемешаются."
   },
   {
    "q": "Есть обработчики для `Exception` и `NotFound`. Возникла ошибка `NotFound`. Какой сработает?",
    "o": [
     "`Exception`, потому что он общий",
     "`NotFound`, потому что он точнее",
     "Тот, который записан в коде раньше",
     "Сначала один, затем другой"
    ],
    "a": 1,
    "e": "Flask идёт от класса ошибки к предкам и берёт первый найденный обработчик."
   },
   {
    "q": "Почему общий обработчик `Exception` должен писать ошибку в журнал?",
    "o": [
     "Иначе о сбое никто не узнает",
     "Иначе Flask вернёт код 200",
     "Иначе сервер остановится",
     "Иначе обработчик вызовется повторно"
    ],
    "a": 0,
    "e": "Обработчик прячет ошибку от пользователя, но разработчику она нужна."
   },
   {
    "q": "Какие записи покажет журнал с уровнем `WARNING`?",
    "o": [
     "`WARNING`, `ERROR` и `CRITICAL`",
     "Только записи уровня `WARNING`",
     "`DEBUG`, `INFO` и `WARNING`",
     "Все записи, кроме `CRITICAL`"
    ],
    "a": 0,
    "e": "Журнал пропускает записи своего уровня и выше."
   },
   {
    "q": "Что по правилам WSGI возвращает приложение?",
    "o": [
     "Набор кусков тела в байтах",
     "Строку с кодом HTML",
     "Словарь с кодом и заголовками",
     "Объект `Response` из Flask"
    ],
    "a": 0,
    "e": "Код и заголовки передают отдельно, вызовом start_response."
   },
   {
    "q": "Как правильно подключить WSGI-слой `Layer` к приложению Flask?",
    "o": [
     "`app = Layer(app.config)`",
     "`app.before_request(Layer)`",
     "`app.register_blueprint(Layer)`",
     "`app.wsgi_app = Layer(app.wsgi_app)`"
    ],
    "a": 3,
    "e": "Так app остаётся объектом Flask, а запрос сначала проходит через слой."
   },
   {
    "q": "Когда свой декоратор лучше, чем `before_request`?",
    "o": [
     "Когда правило нужно только некоторым страницам",
     "Когда правило нужно сразу всем страницам",
     "Когда нужно изменить заголовки любого ответа",
     "Когда нужно обработать ошибку 404"
    ],
    "a": 0,
    "e": "before_request действует на все страницы приложения или блюпринта."
   }
  ]
 }
]);
