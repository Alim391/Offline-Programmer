addLessons("django", [
 {
  "id": "dj-1-1",
  "body": "## Что такое Django\n**Django** — это большой веб-фреймворк на Python. Фреймворк — это готовый каркас программы: общую работу он берёт на себя, а вы дописываете то, что отличает ваш сайт от других.\n\nВы уже знакомы с Flask и FastAPI. Они маленькие: дают маршруты и ответы, а базу данных, формы, вход пользователей и миграции вы подключаете отдельно. Django устроен иначе, его девиз — «батарейки в комплекте». Сразу после установки у вас есть:\n- маршруты и представления (так в Django называют обработчики запросов);\n- язык шаблонов;\n- ORM — работа с базой данных через классы Python — и миграции;\n- готовая админ-панель для управления данными;\n- формы с проверкой;\n- пользователи, вход, права и сессии;\n- защита от многих распространённых атак.\n\nDjango удобен для магазинов, блогов, новостных сайтов, внутренних систем компании — везде, где много страниц, данных и пользователей. Для крошечного сервиса из двух адресов он может оказаться слишком большим: там проще Flask или FastAPI.\n\n## Установка Django\nКаждому проекту — своё **виртуальное окружение**. Вы делали это в курсе Flask, порядок тот же:\n```bash\nmkdir bookshop\ncd bookshop\npython -m venv .venv\nsource .venv/bin/activate\npython -m pip install Django\npython -m django --version\n```\nВ Windows окружение включают командой `.venv\\Scripts\\activate`. Последняя команда печатает версию, например `6.1.4`. Примеры курса проверены именно на ней.\n\n### Какую версию выбрать\nНомер версии состоит из трёх частей, например 6.1.4:\n- 6.1 — основная версия с новыми возможностями, она выходит примерно раз в восемь месяцев;\n- последняя цифра — исправления ошибок и уязвимостей, их ставят сразу;\n- версии с окончанием `.2` (4.2, 5.2) — это **LTS**, то есть версии с долгой поддержкой: около трёх лет. Их любят большие компании, которые редко обновляются.\n\nDjango 6 требует Python 3.12 или новее. Запишите версию в `requirements.txt`, чтобы у коллеги и на сервере стояла такая же:\n```text\nDjango~=6.1.4\n```\nЗнак `~=` разрешает 6.1.5 и 6.1.9, но не пустит 6.2.\n\n## Создаём проект\n**Проект** в Django — это папка с настройками и общими адресами сайта. Файлы вручную не пишут, их создаёт команда `django-admin startproject`:\n```bash\ndjango-admin startproject config .\n```\nЗдесь `config` — имя проекта, а точка означает «создай прямо в текущей папке». Имя `config` выбирают часто: внутри окажутся именно настройки.\n\n### Зачем нужна точка\nБез точки Django создаст ещё одну папку, и получится «матрёшка»:\n```text\nbookshop/\n  config/\n    manage.py\n    config/\n      settings.py\n```\nЭто не ошибка, но легко запутаться, в какой из двух папок `config` вы находитесь. С точкой файл `manage.py` лежит сразу в `bookshop`.\n\n### Какое имя можно дать\nИмя проекта станет именем пакета Python. Поэтому дефис и пробел запрещены:\n```text\n$ django-admin startproject my-shop\nCommandError: 'my-shop' is not a valid project name. Please make sure the name is a valid identifier.\n```\nИмя готового модуля, например `django` или `json`, тоже не подойдёт: команда откажется его принять, чтобы импорты не путались.\n\n## Структура файлов\nПосле команды с точкой папка выглядит так:\n```text\nbookshop/\n  manage.py\n  config/\n    __init__.py\n    settings.py\n    urls.py\n    asgi.py\n    wsgi.py\n```\nРазберём каждый файл:\n- `manage.py` — пульт управления: через него запускают все команды проекта;\n- `__init__.py` — пустой файл, который делает папку пакетом Python;\n- `settings.py` — настройки: база данных, язык, список приложений;\n- `urls.py` — главная карта адресов сайта;\n- `wsgi.py` — точка входа для обычных серверов, например Gunicorn;\n- `asgi.py` — точка входа для асинхронных серверов, например Uvicorn.\n\nWSGI и ASGI вы встречали в прошлых курсах: это договорённости о том, как сервер передаёт запрос программе. Пока вы разрабатываете сайт, оба файла можно не трогать.\n\n## Команды manage.py\nФайл `manage.py` короткий. Он делает две вещи: сообщает, где лежат настройки, и передаёт команду в Django. Вот его главная строка:\n```python\nimport os\n\nos.environ.setdefault(\"DJANGO_SETTINGS_MODULE\", \"config.settings\")\nprint(os.environ[\"DJANGO_SETTINGS_MODULE\"])\n# config.settings\n```\nПеременная окружения `DJANGO_SETTINGS_MODULE` хранит путь к настройкам в виде имени модуля: через точку и без `.py`. Метод `setdefault` записывает значение, только если переменной ещё нет. Поэтому на сервере можно заранее указать другие настройки, и `manage.py` их не перепишет.\n\nПолезные команды на каждый день:\n- `python manage.py help` — список всех команд;\n- `python manage.py check` — поиск ошибок в настройках и коде без запуска сайта;\n- `python manage.py runserver` — сервер разработки;\n- `python manage.py shell` — консоль Python, в которой проект уже загружен;\n- `python manage.py migrate` — подготовить таблицы в базе данных.\n\nЗдоровый проект отвечает так:\n```text\n$ python manage.py check\nSystem check identified no issues (0 silenced).\n```\nЕсли ошиблись в имени команды, Django подскажет:\n```text\n$ python manage.py runsever\nUnknown command: 'runsever'. Did you mean runserver?\nType 'manage.py help' for usage.\n```\nПочему не `django-admin`? Это та же программа, но она ничего не знает о вашем проекте. Правило простое: `django-admin` нужен один раз, чтобы создать проект, дальше работаем только через `manage.py`.\n\n## Сервер разработки\nЗапускаем сайт:\n```bash\npython manage.py runserver\n```\n```text\nWatching for file changes with StatReloader\nPerforming system checks...\n\nSystem check identified no issues (0 silenced).\n\nYou have 18 unapplied migration(s). Your project may not work properly until you apply the migrations for app(s): admin, auth, contenttypes, sessions.\nRun 'python manage.py migrate' to apply them.\nJanuary 01, 2027 - 12:00:00\nDjango version 6.1.4, using settings 'config.settings'\nStarting WSGI development server at http://127.0.0.1:8000/\nQuit the server with CONTROL-C.\n```\nОткройте `http://127.0.0.1:8000/` — вы увидите страницу с ракетой. Значит, всё установлено верно. Остановить сервер можно клавишами Ctrl+C.\n\n### Что за 18 миграций\nГотовые части Django (пользователи, сессии, админка) хранят данные в таблицах, а таблиц пока нет. Одна команда их создаст:\n```bash\npython manage.py migrate\n```\nРядом с `manage.py` появится файл `db.sqlite3` — это база SQLite. Подробно о миграциях будет отдельный урок.\n\n### Другой порт и адрес\n```bash\npython manage.py runserver 8080\npython manage.py runserver 0.0.0.0:8000\n```\nПервая команда меняет порт: это спасает, если 8000 занят. Вторая открывает сервер для других устройств вашей сети. Тогда адрес компьютера придётся добавить в `ALLOWED_HOSTS`, о нём чуть ниже.\n\nСервер сам перезапускается, когда вы сохраняете файл Python. Но он создан только для разработки: он медленный и не проверялся на безопасность. Для настоящего сайта берут Gunicorn или Uvicorn.\n\n## Первая страница\nЗаменим ракету своим текстом. Откройте `config/urls.py` и приведите его к такому виду:\n```python\nfrom django.contrib import admin\nfrom django.http import HttpResponse\nfrom django.urls import path\n\n\ndef home(request):\n    return HttpResponse(\"Привет, Django!\")\n\n\nurlpatterns = [\n    path(\"\", home),\n    path(\"admin/\", admin.site.urls),\n]\n```\nФункция `home` получает запрос и возвращает ответ. Список `urlpatterns` связывает адреса с функциями: пустая строка — это главная страница. В отличие от Flask здесь нет декоратора `@app.route`: все адреса собраны в одном месте.\n\nВесь путь запроса выглядит так:\n```text\nбраузер -> сервер -> middleware -> urls.py -> функция -> ответ\n```\nMiddleware («промежуточный слой») проверяет каждый запрос и ответ. В следующем уроке мы вынесем функции в отдельные файлы.\n\n## Настройки проекта\nФайл `settings.py` — обычный модуль Python. Настройкой считается переменная, имя которой написано ЗАГЛАВНЫМИ буквами. Главные из них:\n- `BASE_DIR` — папка проекта, от неё строят остальные пути;\n- `SECRET_KEY` — секрет для подписи сессий и ссылок сброса пароля;\n- `DEBUG` — режим отладки;\n- `ALLOWED_HOSTS` — имена сайта, на запросы к которым Django отвечает;\n- `INSTALLED_APPS` — подключённые приложения;\n- `MIDDLEWARE` — промежуточные слои, порядок важен;\n- `ROOT_URLCONF` — где лежит главная карта адресов;\n- `DATABASES` — подключение к базе данных.\n\n### Язык и время\nПо умолчанию Django говорит по-английски. Для русского сайта поменяйте две строки:\n```python\nLANGUAGE_CODE = \"ru\"\nTIME_ZONE = \"Europe/Moscow\"\n```\nИмя часового пояса пишут в виде «Регион/Город»: `Asia/Almaty`, `Europe/Minsk`. Настройка `USE_TZ = True` пусть останется: время в базе хранится в UTC, а показывается в вашем поясе.\n\n### BASE_DIR\n```python\nfrom pathlib import Path\n\nsettings_file = Path(\"/home/anna/bookshop/config/settings.py\")\nbase_dir = settings_file.parent.parent\nprint(base_dir)                 # /home/anna/bookshop\nprint(base_dir / \"db.sqlite3\")  # /home/anna/bookshop/db.sqlite3\n```\nВ настоящем файле вместо строки стоит `__file__` — путь к самому `settings.py`. Благодаря этому проект работает из любой папки.\n\n### DEBUG и ALLOWED_HOSTS\nПри `DEBUG = True` ошибка показывает подробную страницу с кодом и значениями переменных. Вам это помогает, но злоумышленнику поможет тоже. На настоящем сайте нужно `DEBUG = False`, и тогда Django требует перечислить имена сайта:\n```text\nCommandError: You must set settings.ALLOWED_HOSTS if DEBUG is False.\n```\n```python\nDEBUG = False\nALLOWED_HOSTS = [\"shop.example.com\", \".example.org\"]\n```\nТочка в начале означает «этот домен и все его поддомены». Пишут только имя, без `https://` и порта. Если имя в запросе не подходит, посетитель получит ответ 400.\n\nПока `DEBUG = True` и список пуст, разрешены `localhost`, его поддомены и `127.0.0.1`.\n\n### Секреты — в переменные окружения\nСгенерированный ключ начинается с `django-insecure-`: это напоминание, что он годится только для разработки. На сервере секрет берут из окружения, а не из кода:\n```python\nimport os\n\nSECRET_KEY = os.environ.get(\"SECRET_KEY\", \"dev-only-key\")\nDEBUG = os.environ.get(\"DEBUG\") == \"1\"\nprint(DEBUG)   # False\n```\nЗначение переменной окружения — всегда строка. Поэтому `bool(os.environ.get(\"DEBUG\"))` — ловушка: непустая строка `\"False\"` превратится в `True`. Сравнивайте с конкретным текстом.\n\nЗапасной ключ удобен дома. На сервере лучше писать `os.environ[\"SECRET_KEY\"]`: без переменной сайт сразу упадёт, а не заработает с известным всем ключом.\n\n### Как прочитать настройку в коде\nИмпортируйте не свой файл, а общий объект:\n```python\nfrom django.conf import settings\n```\nДальше пишут `settings.DEBUG` или `settings.BASE_DIR`. Этот объект объединяет ваши настройки со значениями по умолчанию. Команда `python manage.py diffsettings` покажет, что вы изменили.\n\n## Типичные ошибки\n- **Команду запускают не в той папке.** Сообщение `can't open file 'manage.py'` значит: перейдите в папку, где лежит этот файл.\n- **Не включено окружение.** Ошибка `Couldn't import Django` — активируйте `.venv`.\n- **Порт занят.** Сообщение `That port is already in use` — остановите старый сервер или укажите другой порт.\n- **Файл `settings.py` с настоящим ключом попал в Git.** Ключ придётся сменить: он остаётся в истории.\n- **Запятая забыта в `INSTALLED_APPS`.** Python склеит две соседние строки в одну, и приложение не найдётся.\n\n> Добавьте в .gitignore строки .venv/, db.sqlite3 и __pycache__/ ещё до первого коммита.\n\n## Итоги\n- Django — фреймворк, в котором почти всё нужное уже есть.\n- Проект создают командой `django-admin startproject config .`, точка избавляет от лишней папки.\n- Дальше все команды идут через `manage.py`.\n- `runserver` — только для разработки.\n- Настройки — это переменные заглавными буквами в `settings.py`.\n- На настоящем сайте: `DEBUG = False`, заполненный `ALLOWED_HOSTS`, секреты в окружении.",
  "tasks": [
   {
    "q": "Запишите команды, которые готовят новый проект. Виртуальное окружение уже создано и включено.\n\nЧто нужно написать:\nТри команды, каждая с новой строки: установите Django через pip; создайте проект «config» прямо в текущей папке, без лишней вложенной; запустите сервер разработки на порту 8080.",
    "lang": "bash",
    "starter": "# 1. установка\n# 2. проект\n# 3. сервер",
    "solution": "python -m pip install Django\ndjango-admin startproject config .\npython manage.py runserver 8080",
    "method": "Точка в конце второй команды создаёт manage.py в текущей папке. После создания проекта работаем уже через manage.py, а номер порта пишем сразу после runserver.",
    "tests": [
     {
      "check": "has(/^(?:(?:python3?|py)\\s+-m\\s+)?pip3?\\s+install\\s+(?:(?:-U|--upgrade)\\s+)?[\"']?django\\b/im)",
      "label": "Django установлен через pip"
     },
     {
      "check": "has(/^(?:django-admin|(?:python3?|py)\\s+-m\\s+django)\\s+startproject\\s+config\\s+\\.\\/?\\s*$/m)",
      "label": "Проект config создан в текущей папке"
     },
     {
      "check": "has(/^(?:(?:python3?|py)\\s+|\\.\\/)manage\\.py\\s+runserver\\s+(?:(?:127\\.0\\.0\\.1|localhost|0\\.0\\.0\\.0):)?8080\\s*$/m)",
      "label": "Сервер запущен на порту 8080"
     }
    ]
   },
   {
    "q": "Покажите, какие файлы создаст команда startproject. Список файлов одинаков для любого проекта, меняются только папки.\n\nВходные данные:\nВ первой строке — имя проекта (латинские буквы и подчёркивания). Во второй — слово «да», если в конце команды есть точка, или «нет», если точки нет.\n\nВыходные данные:\nШесть путей, по одному на строке, в таком порядке: manage.py, __init__.py, asgi.py, settings.py, urls.py, wsgi.py. Путь пишите от текущей папки через косую черту. С точкой manage.py лежит в текущей папке, а остальные файлы — в папке проекта. Без точки всё это дополнительно вложено в ещё одну папку с именем проекта.",
    "lang": "python",
    "starter": "",
    "solution": "name = input()\ndot = input() == \"да\"\nroot = \"\" if dot else name + \"/\"\nprint(root + \"manage.py\")\nfor file in [\"__init__.py\", \"asgi.py\", \"settings.py\", \"urls.py\", \"wsgi.py\"]:\n    print(f\"{root}{name}/{file}\")",
    "method": "Две формы команды отличаются только началом пути, поэтому достаточно один раз вычислить его и приписать ко всем файлам. Так видно, откуда берётся «матрёшка» из одинаковых имён.",
    "tests": [
     {
      "input": "config\nда",
      "expected": "manage.py\nconfig/__init__.py\nconfig/asgi.py\nconfig/settings.py\nconfig/urls.py\nconfig/wsgi.py"
     },
     {
      "input": "shop\nнет",
      "expected": "shop/manage.py\nshop/shop/__init__.py\nshop/shop/asgi.py\nshop/shop/settings.py\nshop/shop/urls.py\nshop/shop/wsgi.py"
     },
     {
      "input": "my_blog\nда",
      "expected": "manage.py\nmy_blog/__init__.py\nmy_blog/asgi.py\nmy_blog/settings.py\nmy_blog/urls.py\nmy_blog/wsgi.py"
     }
    ]
   },
   {
    "q": "Найдите папку проекта и файл базы данных по пути к файлу настроек — как это делает BASE_DIR.\n\nВходные данные:\nОдна строка — полный путь к файлу settings.py через косую черту, в пути не меньше двух папок.\n\nВыходные данные:\nТри строки: папка проекта (на два уровня выше файла настроек), путь к файлу db.sqlite3 в папке проекта и имя модуля настроек в виде «папка.settings», где папка — та, в которой лежит settings.py.",
    "lang": "python",
    "starter": "from pathlib import PurePosixPath\n\nsettings_file = PurePosixPath(input())",
    "solution": "from pathlib import PurePosixPath\n\nsettings_file = PurePosixPath(input())\nbase_dir = settings_file.parent.parent\nprint(base_dir)\nprint(base_dir / \"db.sqlite3\")\nprint(f\"{settings_file.parent.name}.{settings_file.stem}\")",
    "method": "Первый parent даёт папку с настройками, второй — папку с manage.py. Имя модуля пишут через точку и без расширения, поэтому берём stem, а не name. Класс PurePosixPath работает с текстом пути и не обращается к диску.",
    "tests": [
     {
      "input": "/home/anna/bookshop/config/settings.py",
      "expected": "/home/anna/bookshop\n/home/anna/bookshop/db.sqlite3\nconfig.settings"
     },
     {
      "input": "/srv/blog/blog/settings.py",
      "expected": "/srv/blog\n/srv/blog/db.sqlite3\nblog.settings"
     },
     {
      "input": "/app/core/settings.py",
      "expected": "/app\n/app/db.sqlite3\ncore.settings"
     }
    ]
   },
   {
    "q": "Настройте проект для сайта в Москве на русском языке.\n\nЧто нужно написать:\nЧетыре строки файла settings.py: язык сайта — русский; часовой пояс — Москва; режим отладки выключен; список разрешённых имён содержит ровно два имени: shop.example.com и www.shop.example.com.",
    "lang": "text",
    "starter": "LANGUAGE_CODE = \"en-us\"\nTIME_ZONE = \"UTC\"\nDEBUG = True\nALLOWED_HOSTS = []",
    "solution": "LANGUAGE_CODE = \"ru\"\nTIME_ZONE = \"Europe/Moscow\"\nDEBUG = False\nALLOWED_HOSTS = [\"shop.example.com\", \"www.shop.example.com\"]",
    "method": "Имена в ALLOWED_HOSTS пишут без протокола и порта. DEBUG — логическое значение, поэтому False без кавычек: строка \"False\" считалась бы истиной, и отладка осталась бы включённой.",
    "tests": [
     {
      "check": "has(/^LANGUAGE_CODE\\s*=\\s*([\"'])ru(?:-ru)?\\1/mi) && has(/^TIME_ZONE\\s*=\\s*([\"'])Europe\\/Moscow\\1/m)",
      "label": "Язык и часовой пояс указаны верно"
     },
     {
      "check": "has(/^DEBUG\\s*=\\s*False\\b/m) && !has(/^DEBUG\\s*=\\s*True/m)",
      "label": "Отладка выключена"
     },
     {
      "check": "(() => { const m = lines.join(\" \").match(/ALLOWED_HOSTS\\s*=\\s*[\\[(]([^\\])]*)[\\])]/); return !!m && m[1].replace(/[\"'\\s]/g, \"\").split(\",\").filter(Boolean).sort().join() === \"shop.example.com,www.shop.example.com\" && (m[1].match(/([\"'])[^\"']+\\1/g) || []).length === 2; })()",
      "label": "Разрешены ровно два имени сайта"
     }
    ]
   },
   {
    "q": "Разберите параметр команды runserver: определите, на каком адресе запустится сервер.\n\nВходные данные:\nОдна строка — то, что написано после runserver. Возможны варианты: слово «нет», если не написано ничего; номер порта, адрес и порт через двоеточие либо ошибочный текст.\n\nВыходные данные:\nСтрока «http://адрес:порт/». Если адреса нет, используйте 127.0.0.1, если нет порта — 8000. Порт должен состоять только из цифр, а адрес перед двоеточием не должен быть пустым; иначе выведите «неверный адрес».",
    "lang": "python",
    "starter": "",
    "solution": "text = input()\nif text == \"нет\":\n    text = \"\"\nhost, port = \"127.0.0.1\", \"8000\"\nif \":\" in text:\n    host, port = text.rsplit(\":\", 1)\nelif text:\n    port = text\nif host and port.isdigit():\n    print(f\"http://{host}:{port}/\")\nelse:\n    print(\"неверный адрес\")",
    "method": "Сначала записываем значения по умолчанию, затем меняем только то, что указал пользователь. Поэтому случай без параметра не требует отдельной ветки вывода. Одно слово без двоеточия Django считает портом, и слово «abc» отклоняется.",
    "tests": [
     {
      "input": "нет",
      "expected": "http://127.0.0.1:8000/"
     },
     {
      "input": "0.0.0.0:9000",
      "expected": "http://0.0.0.0:9000/"
     },
     {
      "input": "abc",
      "expected": "неверный адрес"
     }
    ]
   },
   {
    "q": "Безопасно прочитайте настройки из переменных окружения. Переменные уже превращены в строки «ИМЯ=значение».\n\nВходные данные:\nВ первой строке — целое число n (от 0 до 20). В каждой из следующих n строк — «ИМЯ=значение»; в значении тоже может быть знак равенства.\n\nВыходные данные:\nТри строки. «DEBUG=True», если переменная DEBUG равна 1, true или yes в любом регистре, иначе «DEBUG=False». «HOSTS=» и имена из переменной ALLOWED_HOSTS, которые там записаны через запятую: уберите пробелы вокруг имён и пустые имена, соедините через пробел. «KEY=есть», если SECRET_KEY задан и не пуст, иначе «KEY=нет».",
    "lang": "python",
    "starter": "",
    "solution": "env = {}\nfor _ in range(int(input())):\n    name, value = input().split(\"=\", 1)\n    env[name] = value\ndebug = env.get(\"DEBUG\", \"\").lower() in {\"1\", \"true\", \"yes\"}\nhosts = [h.strip() for h in env.get(\"ALLOWED_HOSTS\", \"\").split(\",\") if h.strip()]\nprint(f\"DEBUG={debug}\")\nprint(\"HOSTS=\" + \" \".join(hosts))\nprint(\"KEY=есть\" if env.get(\"SECRET_KEY\") else \"KEY=нет\")",
    "method": "Переменная окружения — это строка, поэтому bool не подходит: bool(\"False\") равно True. Сравнение с множеством разрешённых слов надёжнее, а любое непонятное значение оставляет отладку выключенной. Сам ключ не печатаем: секретам не место в журнале.",
    "tests": [
     {
      "input": "3\nDEBUG=False\nALLOWED_HOSTS=a.example.com, b.example.com\nSECRET_KEY=x=1=y",
      "expected": "DEBUG=False\nHOSTS=a.example.com b.example.com\nKEY=есть"
     },
     {
      "input": "2\nDEBUG=Yes\nALLOWED_HOSTS=,localhost,",
      "expected": "DEBUG=True\nHOSTS=localhost\nKEY=нет"
     },
     {
      "input": "0",
      "expected": "DEBUG=False\nHOSTS=\nKEY=нет"
     }
    ]
   },
   {
    "q": "Уберите секрет из кода. Сейчас ключ и режим отладки записаны прямо в файле настроек.\n\nЧто нужно написать:\nФрагмент settings.py: импорт модуля os; «SECRET_KEY» читается из переменной окружения SECRET_KEY так, чтобы без неё программа сразу упала с ошибкой; «DEBUG» становится True, только если переменная окружения DEBUG равна строке «1».",
    "lang": "text",
    "starter": "SECRET_KEY = \"qwerty-very-secret\"\nDEBUG = True",
    "solution": "import os\n\nSECRET_KEY = os.environ[\"SECRET_KEY\"]\nDEBUG = os.environ.get(\"DEBUG\") == \"1\"",
    "method": "Квадратные скобки выбрасывают KeyError, если переменной нет: на сервере это лучше, чем тихий запуск с запасным ключом. Для DEBUG нужен get, потому что отсутствие переменной — обычный случай, и он означает «отладка выключена».",
    "tests": [
     {
      "check": "has(/^import\\s+os\\b/m) || has(/^from\\s+os\\s+import\\s+.*\\benviron\\b/m)",
      "label": "Модуль os импортирован"
     },
     {
      "check": "has(/^SECRET_KEY\\s*=\\s*(?:os\\.)?environ\\[\\s*([\"'])SECRET_KEY\\1\\s*\\]/m) && !has(\"qwerty\")",
      "label": "SECRET_KEY обязателен и берётся из окружения"
     },
     {
      "check": "has(/^DEBUG\\s*=\\s*\\(?\\s*(?:(?:os\\.)?environ\\.get|os\\.getenv)\\(\\s*([\"'])DEBUG\\1\\s*(?:,\\s*([\"'])(?:0|)\\2\\s*)?\\)\\s*==\\s*([\"'])1\\3/m)",
      "label": "DEBUG сравнивается со строкой 1"
     }
    ]
   },
   {
    "q": "Определите, какие настройки загрузит manage.py. Путь к настройкам может прийти из трёх мест. Самый важный — параметр --settings в команде. Если его нет, берётся переменная окружения DJANGO_SETTINGS_MODULE. Если нет и её, используется значение по умолчанию config.settings.\n\nВходные данные:\nВ первой строке — значение переменной окружения или слово «нет». Во второй — целое число команд n (от 1 до 20). В каждой из следующих n строк — команда: слова через пробел. Параметр пишется «--settings=путь» или двумя словами «--settings путь».\n\nВыходные данные:\nДля каждой команды — строка «имя_команды -> путь к настройкам». Имя команды — слово сразу после manage.py.",
    "lang": "python",
    "starter": "",
    "solution": "env = input()\ndefault = \"config.settings\" if env == \"нет\" else env\nfor _ in range(int(input())):\n    words = input().split()\n    module = default\n    for i, word in enumerate(words):\n        if word.startswith(\"--settings=\"):\n            module = word.split(\"=\", 1)[1]\n        elif word == \"--settings\":\n            module = words[i + 1]\n    print(words[words.index(\"manage.py\") + 1], \"->\", module)",
    "method": "Порядок тот же, что в Django: параметр важнее окружения, окружение важнее значения по умолчанию. Последнее и делает setdefault. Это удобно: один проект запускают с разными настройками, не меняя код.",
    "tests": [
     {
      "input": "нет\n2\npython manage.py runserver\npython manage.py check --settings=config.prod",
      "expected": "runserver -> config.settings\ncheck -> config.prod"
     },
     {
      "input": "config.prod\n2\npython manage.py migrate\npython manage.py shell --settings config.test",
      "expected": "migrate -> config.prod\nshell -> config.test"
     },
     {
      "input": "нет\n1\nmanage.py test",
      "expected": "test -> config.settings"
     }
    ]
   },
   {
    "q": "Проверьте имя сайта по правилам ALLOWED_HOSTS. Запись «*» разрешает любое имя. Запись с точкой в начале, например «.example.com», разрешает сам домен example.com и все его поддомены. Обычная запись разрешает только точное совпадение. Регистр букв не важен.\n\nВходные данные:\nВ первой строке — записи ALLOWED_HOSTS через пробел или слово «нет», если список пуст. Во второй — целое число запросов n (от 1 до 30). В каждой из следующих n строк — имя из запроса, возможно с портом после двоеточия.\n\nВыходные данные:\nДля каждого запроса — «200», если имя разрешено, или «400», если нет. Порт при сравнении не учитывайте.",
    "lang": "python",
    "starter": "",
    "solution": "def allowed(host, patterns):\n    for p in patterns:\n        if p == \"*\" or p == host:\n            return True\n        if p.startswith(\".\") and (host.endswith(p) or host == p[1:]):\n            return True\n    return False\n\nline = input().lower()\npatterns = [] if line == \"нет\" else line.split()\nfor _ in range(int(input())):\n    host = input().split(\":\")[0].lower()\n    print(200 if allowed(host, patterns) else 400)",
    "method": "Для записи с точкой проверяем окончание вместе с точкой. Без неё имя evil-example.com прошло бы проверку для example.com, а это чужой домен. Имя в запросе присылает клиент, верить ему нельзя — для этого настройка и придумана.",
    "tests": [
     {
      "input": ".example.com\n4\nexample.com\napi.example.com:8000\nevil-example.com\nexample.com.evil.org",
      "expected": "200\n200\n400\n400"
     },
     {
      "input": "Shop.ru localhost\n3\nshop.ru\nwww.shop.ru\nLOCALHOST:8000",
      "expected": "200\n400\n200"
     },
     {
      "input": "нет\n1\nshop.ru",
      "expected": "400"
     }
    ]
   },
   {
    "q": "Напишите маленькую проверку настроек, похожую на команду check. Найдите четыре ошибки: приложение указано дважды; отладка выключена, а список имён сайта пуст; отладка выключена, а ключ начинается с «django-insecure-»; ключ пуст.\n\nВходные данные:\nЧетыре строки. Первая — DEBUG: True или False. Вторая — SECRET_KEY (возможно, пустая). Третья — имена ALLOWED_HOSTS через пробел (возможно, пустая). Четвёртая — приложения INSTALLED_APPS через пробел (от 1 до 30).\n\nВыходные данные:\nНайденные ошибки, каждая на своей строке, в таком порядке: «ключ пуст», «ключ только для разработки», «не заданы имена сайта», «приложение повторяется: имя» (для каждого повторённого приложения один раз, в порядке первого появления). Если ошибок нет — «ошибок нет».",
    "lang": "python",
    "starter": "",
    "solution": "debug = input() == \"True\"\nkey = input()\nhosts = input().split()\napps = input().split()\nerrors = []\nif not key:\n    errors.append(\"ключ пуст\")\nif not debug and key.startswith(\"django-insecure-\"):\n    errors.append(\"ключ только для разработки\")\nif not debug and not hosts:\n    errors.append(\"не заданы имена сайта\")\nfor app in dict.fromkeys(apps):\n    if apps.count(app) > 1:\n        errors.append(f\"приложение повторяется: {app}\")\nprint(\"\\n\".join(errors) if errors else \"ошибок нет\")",
    "method": "Ошибки собираем в список и показываем все сразу: так удобнее, чем исправлять по одной. Две проверки зависят от DEBUG, потому что дома учебный ключ и пустой список имён допустимы. dict.fromkeys убирает повторы и сохраняет порядок.",
    "tests": [
     {
      "input": "False\ndjango-insecure-abc\n\nadmin books books auth books",
      "expected": "ключ только для разработки\nне заданы имена сайта\nприложение повторяется: books"
     },
     {
      "input": "True\ndjango-insecure-abc\n\nadmin books",
      "expected": "ошибок нет"
     },
     {
      "input": "False\n\nshop.ru\nauth admin auth admin",
      "expected": "ключ пуст\nприложение повторяется: auth\nприложение повторяется: admin"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем Django в первую очередь отличается от Flask?",
    "o": [
     "Django написан на другом языке и не использует Python",
     "В Django нельзя создавать страницы с шаблонами HTML",
     "Многое уже встроено: ORM, админка, формы, пользователи",
     "Django работает только с базой данных SQLite"
    ],
    "a": 2,
    "e": "Django — фреймворк с «батарейками в комплекте», а во Flask эти части подключают отдельно."
   },
   {
    "q": "Что означает точка в команде django-admin startproject config . ?",
    "o": [
     "Создать файлы проекта прямо в текущей папке",
     "Создать проект со скрытыми файлами настроек",
     "Установить самую последнюю версию Django",
     "Сразу запустить сервер после создания файлов"
    ],
    "a": 0,
    "e": "Без точки Django создаёт ещё одну внешнюю папку с именем проекта."
   },
   {
    "q": "Для чего нужен файл manage.py?",
    "o": [
     "Для хранения списка зависимостей и версий",
     "Для запуска команд с настройками этого проекта",
     "Для описания таблиц базы данных проекта",
     "Для хранения паролей администраторов сайта"
    ],
    "a": 1,
    "e": "manage.py указывает Django, где лежат настройки, и передаёт ему команду."
   },
   {
    "q": "Какая команда ищет ошибки в проекте, не запуская сайт?",
    "o": [
     "python manage.py shell",
     "python manage.py migrate",
     "python manage.py check",
     "python manage.py startapp"
    ],
    "a": 2,
    "e": "check проверяет настройки, адреса и модели и сообщает о найденных проблемах."
   },
   {
    "q": "Почему runserver не используют на настоящем сайте?",
    "o": [
     "Он умеет отвечать только на один запрос в день",
     "Он не поддерживает русский язык на страницах",
     "Он медленный и не проверялся на безопасность",
     "Он удаляет базу данных при каждом запуске"
    ],
    "a": 2,
    "e": "Это сервер разработки; в работе его заменяют Gunicorn, Uvicorn и подобные серверы."
   },
   {
    "q": "Какие переменные файла settings.py Django считает настройками?",
    "o": [
     "Имена, которые начинаются с django_",
     "Только переменные, в которых лежат списки",
     "Имена, написанные заглавными буквами",
     "Все переменные, объявленные внутри функций"
    ],
    "a": 2,
    "e": "Django читает из модуля настроек только имена, написанные в верхнем регистре."
   },
   {
    "q": "Что произойдёт, если DEBUG = False, а ALLOWED_HOSTS пуст?",
    "o": [
     "Сайт будет отвечать на запросы к любым именам",
     "Команда runserver откажется запускать сайт",
     "Django сам включит режим отладки обратно",
     "Страницы откроются, но без оформления"
    ],
    "a": 1,
    "e": "При выключенной отладке Django требует явно перечислить имена сайта."
   },
   {
    "q": "В окружении задано DEBUG=False. Чему равно bool(os.environ.get(\"DEBUG\"))?",
    "o": [
     "False, потому что так написано в значении",
     "True, потому что это непустая строка",
     "None, потому что переменная не найдена",
     "Возникнет ошибка преобразования типов"
    ],
    "a": 1,
    "e": "Значения окружения — строки, а любая непустая строка истинна."
   },
   {
    "q": "Что разрешает запись \".example.com\" в ALLOWED_HOSTS?",
    "o": [
     "Только поддомены, но не сам example.com",
     "Любой домен, который содержит example",
     "Только адрес с портом 8000 на этом домене",
     "Домен example.com и все его поддомены"
    ],
    "a": 3,
    "e": "Точка в начале работает как шаблон для домена вместе с поддоменами."
   },
   {
    "q": "Как правильно прочитать настройку в коде приложения?",
    "o": [
     "Открыть settings.py функцией open",
     "Импортировать settings из django.conf",
     "Скопировать нужное значение в каждый файл",
     "Импортировать settings из django.urls"
    ],
    "a": 1,
    "e": "Объект django.conf.settings объединяет ваши настройки со значениями по умолчанию."
   }
  ]
 },
 {
  "id": "dj-1-2",
  "body": "## Проект и приложения\nВ прошлом уроке мы создали **проект**: настройки и главную карту адресов. Сам сайт собирают из **приложений**. Приложение (app) — это папка с кодом для одной части сайта: каталог книг, корзина, блог.\n\nЗачем делить:\n- код одной темы лежит вместе, его легко найти;\n- приложение можно перенести в другой проект;\n- разные люди работают над разными приложениями и не мешают друг другу.\n\nВо Flask для этого служили blueprints, в FastAPI — `APIRouter`. В Django приложение больше: кроме адресов в нём живут таблицы базы, админка и шаблоны.\n\n### Создаём приложение\n```bash\npython manage.py startapp books\n```\nПоявится папка:\n```text\nbooks/\n  __init__.py\n  admin.py          настройка админ-панели\n  apps.py           паспорт приложения\n  migrations/       история изменений таблиц\n  models.py         таблицы базы данных\n  tests.py          тесты\n  views.py          представления\n```\nИмя обычно пишут во множественном числе и латиницей: `books`, `orders`, `users`.\n\n### Подключаем приложение\nОдной папки мало: Django должен узнать о ней. Добавьте имя в список `INSTALLED_APPS` файла `config/settings.py`:\n```python\nINSTALLED_APPS = [\n    \"django.contrib.admin\",\n    \"django.contrib.auth\",\n    \"django.contrib.contenttypes\",\n    \"django.contrib.sessions\",\n    \"django.contrib.messages\",\n    \"django.contrib.staticfiles\",\n    \"books\",\n]\n```\nЕсли забыть этот шаг, Django не найдёт ни таблиц, ни шаблонов приложения. Полная запись `\"books.apps.BooksConfig\"` тоже верна: она прямо указывает на класс из `apps.py`.\n\n## Представления\n**Представление** (view) — это код, который получает запрос и возвращает ответ. Самый простой вид — **представление-функция** (Function-Based View, коротко FBV). Правил всего два:\n- первый параметр — объект запроса, его всегда называют `request`;\n- функция обязана вернуть объект ответа, а не строку.\n\nСоздадим каталог. База данных будет через два урока, поэтому пока храним книги в списке. Файл `books/views.py`:\n```python\nfrom django.http import Http404, HttpResponse\n\nBOOKS = [\n    {\"id\": 1, \"title\": \"Мастер и Маргарита\", \"genre\": \"roman\"},\n    {\"id\": 2, \"title\": \"Вий\", \"genre\": \"povest\"},\n    {\"id\": 3, \"title\": \"Идиот\", \"genre\": \"roman\"},\n]\n\n\ndef book_list(request):\n    return HttpResponse(f\"Книг в каталоге: {len(BOOKS)}\")\n\n\ndef book_detail(request, book_id):\n    for book in BOOKS:\n        if book[\"id\"] == book_id:\n            return HttpResponse(f\"<h1>{book['title']}</h1>\")\n    raise Http404(\"Нет такой книги\")\n```\nИсключение `Http404` Django превращает в страницу с кодом 404. Во Flask для этого была функция `abort(404)`.\n\nЕсли вернуть строку вместо `HttpResponse`, вы увидите странную ошибку `'str' object has no attribute 'get'`: Django ждал объект ответа. Если забыть `return`, сообщение понятнее: `The view books.views.book_list didn't return an HttpResponse object. It returned None instead.` Flask превращал строку в ответ сам, Django этого не делает.\n\n## Диспетчер URL\n**Диспетчер URL** (URL dispatcher) — часть Django, которая по адресу выбирает представление. Создайте файл `books/urls.py`, его в приложении изначально нет:\n```python\nfrom django.urls import path\n\nfrom . import views\n\napp_name = \"books\"\n\nurlpatterns = [\n    path(\"\", views.book_list, name=\"list\"),\n    path(\"books/<int:book_id>/\", views.book_detail, name=\"detail\"),\n]\n```\nУ функции `path` три главных аргумента:\n- **маршрут** — текст адреса без косой черты в начале;\n- **представление** — сама функция без скобок: вызывать её будет Django;\n- **имя** `name` — короткое название маршрута, оно пригодится для ссылок.\n\n### Подключаем адреса приложения\nГлавный файл `config/urls.py` теперь передаёт работу приложению через `include`:\n```python\nfrom django.contrib import admin\nfrom django.urls import include, path\n\nurlpatterns = [\n    path(\"admin/\", admin.site.urls),\n    path(\"\", include(\"books.urls\")),\n]\n```\n`include` работает как префикс. Если написать `path(\"catalog/\", include(\"books.urls\"))`, то все адреса приложения сдвинутся: `/catalog/` и `/catalog/books/2/`. Сам файл `books/urls.py` менять не придётся.\n\n### Как ищется адрес\nDjango берёт адрес без домена, без первой косой черты и без части после `?`. Затем он просматривает маршруты **сверху вниз** и останавливается на **первом** подходящем. Отсюда правило: точные адреса ставят выше общих.\n```python\nurlpatterns = [\n    path(\"books/<str:name>/\", views.by_name),\n    path(\"books/new/\", views.new_book),\n]\n```\nЗдесь страница `/books/new/` никогда не откроется: слово `new` подходит и к первому маршруту. Поменяйте строки местами.\n\n## Параметры пути\nЧасть адреса в угловых скобках — это параметр. Слева от двоеточия пишут **конвертер**, справа — имя:\n- `str` — любой непустой текст без косой черты, он же используется, если конвертер не указан;\n- `int` — целое число от нуля, в функцию приходит уже `int`;\n- `slug` — латинские буквы, цифры, дефис и подчёркивание, например `war-and-peace`;\n- `uuid` — длинный уникальный номер, приходит объектом `UUID`;\n- `path` — любой непустой текст вместе с косыми чертами.\n\nИмя в скобках должно совпасть с именем параметра функции: для `<int:book_id>` нужна функция `book_detail(request, book_id)`. Иначе возникнет `TypeError`.\n\nПроверим сайт:\n```text\n/books/2/      200   Вий\n/books/9/      404   книги нет: сработал Http404\n/books/abc/    404   abc не целое число: маршрут не подошёл\n/books/-1/     404   минус не цифра\n```\nВ последних двух случаях наша функция даже не вызвалась.\n\n### Свой конвертер\nИногда готовых конвертеров мало. Свой — это класс с тремя частями: регулярное выражение, перевод из текста и перевод обратно в текст. Например, год из четырёх цифр:\n```python\nclass YearConverter:\n    regex = \"[0-9]{4}\"\n\n    def to_python(self, value):\n        return int(value)\n\n    def to_url(self, value):\n        return f\"{value:04d}\"\n\n\nprint(YearConverter().to_python(\"1966\"))   # 1966\nprint(YearConverter().to_url(988))         # 0988\n```\nЕго регистрируют в `urls.py` до списка маршрутов: `register_converter(YearConverter, \"year\")`. Функцию импортируют из `django.urls`, после этого работает маршрут `\"years/<year:value>/\"`. Если `to_python` выбросит `ValueError`, Django посчитает, что маршрут не подошёл.\n\n### Косая черта в конце\nВ Django принято заканчивать адреса косой чертой. Если посетитель набрал `/books/2` без неё, встроенный слой `CommonMiddleware` найдёт адрес `/books/2/` и перенаправит на него с кодом 301. За это отвечает настройка `APPEND_SLASH`, она включена сама. Перенаправление выручает только обычный переход по ссылке: данные POST при нём теряются, поэтому адрес формы пишите сразу правильно.\n\n## Что внутри request\nОбъект запроса похож на `request` из Flask, но он приходит параметром, а не импортируется. Самое нужное:\n- `request.method` — метод заглавными буквами: `\"GET\"`, `\"POST\"`;\n- `request.GET` — параметры после знака `?`;\n- `request.POST` — данные отправленной формы;\n- `request.headers` — заголовки;\n- `request.body` — тело запроса в байтах, например JSON;\n- `request.path` — путь, например `/books/2/`.\n\n`request.GET` и `request.POST` похожи на словари. Читайте их через `get` с запасным значением:\n```python\ndef search(request):\n    word = request.GET.get(\"q\", \"\")\n    titles = [b[\"title\"] for b in BOOKS if word.lower() in b[\"title\"].lower()]\n    return HttpResponse(f\"Найдено: {len(titles)}\")\n```\nДобавим маршрут `path(\"search/\", views.search, name=\"search\")`. Обратите внимание: параметры после `?` в маршруте **не** пишут. Запрос `/search/?q=и` ответит «Найдено: 3».\n\nЕсли один параметр пришёл несколько раз (`?tag=a&tag=b`), `get` вернёт последний, а `getlist(\"tag\")` — список всех.\n\n### Какие бывают ответы\n- `HttpResponse(\"текст\", status=201)` — любой ответ с нужным кодом;\n- `JsonResponse({\"ok\": True})` — JSON; список на верхнем уровне разрешают параметром `safe=False`;\n- `redirect(\"books:list\")` — перенаправление, функция из `django.shortcuts`;\n- `HttpResponseNotAllowed([\"POST\"])` — код 405.\n\n### Ограничиваем методы\nПо умолчанию представление отвечает на **любой** метод. Во Flask маршрут сам принимал только GET, здесь об этом нужно позаботиться:\n```python\nfrom django.http import HttpResponse\nfrom django.views.decorators.http import require_POST\n\n\n@require_POST\ndef add_book(request):\n    return HttpResponse(\"Книга добавлена\", status=201)\n```\nОбычный переход на этот адрес вернёт 405 и заголовок `Allow: POST`. Есть и другие декораторы: `require_GET`, `require_safe` (GET и HEAD) и `require_http_methods([\"GET\", \"POST\"])`.\n\nЕщё одна особенность: POST без специального секретного кода Django отклонит с ответом 403. Это встроенная защита от CSRF. Как передать код, вы узнаете в уроке о формах.\n\n## reverse: ссылки по имени\nПисать адреса прямо в коде неудобно: изменится маршрут — придётся искать все ссылки. Функция `reverse` строит адрес по имени маршрута, как `url_for` во Flask:\n```python\nfrom django.urls import reverse\n\nreverse(\"books:list\")                          # '/'\nreverse(\"books:detail\", args=[5])              # '/books/5/'\nreverse(\"books:detail\", kwargs={\"book_id\": 5}) # '/books/5/'\nreverse(\"books:search\", query={\"page\": 2})     # '/search/?page=2'\n```\nИмя состоит из двух частей. До двоеточия стоит **пространство имён** — значение `app_name`, после — имя маршрута. Поэтому у приложений `books` и `users` могут быть свои маршруты `list` и `detail`. Параметр `query` появился в Django 5.2.\n\nФункция `redirect` принимает имя сразу, `reverse` внутри неё не нужен:\n```python\nfrom django.shortcuts import redirect\n\n\ndef old_page(request):\n    return redirect(\"books:detail\", book_id=1)\n```\n\n### Ошибка NoReverseMatch\nЕё увидит каждый. Читайте текст внимательно, причина в нём названа:\n```text\nReverse for 'nope' not found. 'nope' is not a valid view function or pattern name.\nReverse for 'detail' with no arguments not found. 1 pattern(s) tried: ['books/(?P<book_id>[0-9]+)/\\\\Z']\n```\nПервая строка: такого имени нет — проверьте опечатку и `app_name`. Вторая: имя есть, но не передан `book_id` или он не подходит конвертеру.\n\n## Типичные ошибки\n- **Приложение создано, но не добавлено в `INSTALLED_APPS`.**\n- **Косая черта в начале маршрута**: `path(\"/books/\", ...)`. Такой маршрут сработает только для адреса с двумя чертами, `check` предупредит об этом.\n- **Скобки после имени представления**: `views.book_list()` вызовет функцию сразу, при загрузке файла.\n- **Забыта запятая** между вызовами `path`.\n- **Имя параметра не совпало** с именем в маршруте.\n- **Данные пользователя вставляют в HTML через f-строку.** Это XSS, опасная дыра. Шаблоны из следующего урока экранируют текст сами.\n\n> Держите представления короткими: разобрать запрос, вызвать нужный код, вернуть ответ. Сложные расчёты выносите в отдельные функции.\n\n## Итоги\n- Проект состоит из приложений, каждое добавляют в `INSTALLED_APPS`.\n- Представление получает `request` и возвращает объект ответа.\n- Маршруты приложения лежат в его `urls.py` и подключаются через `include`.\n- Побеждает первый подходящий маршрут.\n- Конвертеры проверяют параметры пути и меняют их тип.\n- Ссылки строят по имени: `reverse(\"books:detail\", args=[5])`.",
  "tasks": [
   {
    "q": "Опишите маршрут страницы одного автора.\n\nЧто нужно написать:\nОдин вызов path: адрес authors/число/, где число — целый параметр с именем author_id; представление «author_detail» из модуля views; имя маршрута «author».",
    "lang": "text",
    "starter": "path(\"\", views.author_list, name=\"authors\"),",
    "solution": "path(\"authors/<int:author_id>/\", views.author_detail, name=\"author\"),",
    "method": "Косая черта стоит в конце маршрута, но не в начале. Функцию передаём без скобок. Конвертер int сам отклонит адрес со словом вместо числа.",
    "tests": [
     {
      "check": "has(/path\\(\\s*(?:route\\s*=\\s*)?([\"'])authors\\/<int:author_id>\\/\\1/)",
      "label": "Адрес с целым параметром author_id"
     },
     {
      "check": "has(/\\bviews\\.author_detail\\b(?!\\s*\\()/)",
      "label": "Указано представление без скобок"
     },
     {
      "check": "has(/name\\s*=\\s*([\"'])author\\1/)",
      "label": "У маршрута есть имя author"
     }
    ]
   },
   {
    "q": "Проверьте часть адреса конвертером. Конвертер int принимает одну или больше цифр от 0 до 9 и превращает их в число. Конвертер slug принимает латинские буквы, цифры, дефис и подчёркивание. Конвертер str принимает любой непустой текст без косой черты.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). В каждой из следующих n строк — имя конвертера (int, slug или str) и часть адреса через пробел.\n\nВыходные данные:\nДля каждой строки — значение, которое получит представление (для int без лишних нулей впереди), или «404», если текст не подходит.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nRULES = {\"int\": \"[0-9]+\", \"slug\": \"[-a-zA-Z0-9_]+\", \"str\": \"[^/]+\"}\nfor _ in range(int(input())):\n    name, text = input().split(maxsplit=1)\n    if re.fullmatch(RULES[name], text) is None:\n        print(404)\n    elif name == \"int\":\n        print(int(text))\n    else:\n        print(text)",
    "method": "Выражения те же, что внутри Django. Нужен именно fullmatch: весь кусок адреса должен подойти, а не только его начало. Метод isdigit здесь хуже, потому что принимает и цифры других алфавитов.",
    "tests": [
     {
      "input": "3\nint 007\nint -5\nstr Вий",
      "expected": "7\n404\nВий"
     },
     {
      "input": "3\nslug war-and-peace\nslug война\nstr a/b",
      "expected": "war-and-peace\n404\n404"
     },
     {
      "input": "2\nint 0\nint 12a",
      "expected": "0\n404"
     }
    ]
   },
   {
    "q": "Соберите полные адреса сайта. Главный файл подключает приложения через include с префиксом, а у приложения есть свои маршруты.\n\nВходные данные:\nВ первой строке — целое число приложений n (от 1 до 10). Далее для каждого приложения две строки: имя и префикс через пробел (префикс «-» означает пустую строку); затем маршруты приложения через пробел, каждый в виде «имя=маршрут», маршрут после знака равенства может быть пустым.\n\nВыходные данные:\nДля каждого маршрута в порядке ввода — строка «приложение:имя /полный_адрес».",
    "lang": "python",
    "starter": "",
    "solution": "for _ in range(int(input())):\n    app, prefix = input().split()\n    if prefix == \"-\":\n        prefix = \"\"\n    for item in input().split():\n        name, route = item.split(\"=\", 1)\n        print(f\"{app}:{name} /{prefix}{route}\")",
    "method": "include просто приклеивает префикс к каждому маршруту, косая черта сама не добавляется. Поэтому префикс catalog без черты в конце дал бы адрес /catalogbooks/ — частая ошибка в настоящих проектах.",
    "tests": [
     {
      "input": "1\nbooks -\nlist= detail=books/<int:book_id>/",
      "expected": "books:list /\nbooks:detail /books/<int:book_id>/"
     },
     {
      "input": "2\nbooks catalog/\nlist= search=search/\nusers users/\nlogin=login/",
      "expected": "books:list /catalog/\nbooks:search /catalog/search/\nusers:login /users/login/"
     },
     {
      "input": "1\nblog blog\nlist= new=new/",
      "expected": "blog:list /blog\nblog:new /blognew/"
     }
    ]
   },
   {
    "q": "Подключите готовое приложение «orders» к проекту. Файл orders/urls.py уже написан.\n\nЧто нужно написать:\nДва фрагмента. Первый — список INSTALLED_APPS, где после «books» добавлено приложение «orders». Второй — список urlpatterns из config/urls.py, в котором адреса приложения orders подключены с префиксом orders/ через include. Остальные строки сохраните.",
    "lang": "text",
    "starter": "INSTALLED_APPS = [\n    \"django.contrib.admin\",\n    \"books\",\n]\n\nurlpatterns = [\n    path(\"admin/\", admin.site.urls),\n    path(\"\", include(\"books.urls\")),\n]",
    "solution": "INSTALLED_APPS = [\n    \"django.contrib.admin\",\n    \"books\",\n    \"orders\",\n]\n\nurlpatterns = [\n    path(\"admin/\", admin.site.urls),\n    path(\"orders/\", include(\"orders.urls\")),\n    path(\"\", include(\"books.urls\")),\n]",
    "method": "Приложение подключают в двух местах: INSTALLED_APPS сообщает о нём Django, а include открывает его адреса. Общий маршрут с пустым префиксом лучше держать последним, чтобы он не перехватил чужой адрес.",
    "tests": [
     {
      "check": "/INSTALLED_APPS\\s*=\\s*\\[[^\\]]*([\"'])books(?:\\.apps\\.BooksConfig)?\\1\\s*,\\s*([\"'])orders(?:\\.apps\\.OrdersConfig)?\\2\\s*,?\\s*\\]/.test(code)",
      "label": "Приложение orders добавлено в INSTALLED_APPS после books"
     },
     {
      "check": "has(/^path\\(\\s*([\"'])orders\\/\\1\\s*,\\s*include\\(\\s*([\"'])orders\\.urls\\2\\s*\\)\\s*\\)\\s*,?\\s*$/m)",
      "label": "Адреса подключены с префиксом orders/"
     },
     {
      "check": "has(/path\\(\\s*([\"'])admin\\/\\1\\s*,\\s*admin\\.site\\.urls\\s*\\)\\s*,/) && has(/path\\(\\s*([\"'])\\1\\s*,\\s*include\\(\\s*([\"'])books\\.urls\\2\\s*\\)\\s*\\)/)",
      "label": "Прежние маршруты сохранены"
     }
    ]
   },
   {
    "q": "Напишите представление-функцию для страницы автора.\n\nЧто нужно написать:\nФункцию «author_detail» с параметрами request и author_id. Словарь AUTHORS уже есть: ключ — номер, значение — имя. Если номера в словаре нет, выбросите Http404. Иначе верните HttpResponse с именем автора. Импорты не пишите.",
    "lang": "text",
    "starter": "def author_detail(request):\n    return \"автор\"",
    "solution": "def author_detail(request, author_id):\n    if author_id not in AUTHORS:\n        raise Http404(\"Нет такого автора\")\n    return HttpResponse(AUTHORS[author_id])",
    "method": "Имя второго параметра совпадает с именем в маршруте. Http404 выбрасывают через raise, а не возвращают. Строку обязательно заворачиваем в HttpResponse: сам Django этого не сделает.",
    "tests": [
     {
      "check": "has(/^def\\s+author_detail\\(\\s*request(?:\\s*:\\s*\\w+)?\\s*,\\s*author_id(?:\\s*:\\s*int)?\\s*\\)/m)",
      "label": "Функция принимает request и author_id"
     },
     {
      "check": "has(/\\braise\\s+Http404\\b/) && (has(/\\bnot\\s+in\\s+AUTHORS\\b/) || has(/\\bin\\s+AUTHORS\\b/) || has(/AUTHORS\\.get\\(\\s*author_id\\s*\\)/) || has(/except\\s+KeyError/))",
      "label": "Для неизвестного номера выбрасывается Http404"
     },
     {
      "check": "has(/return\\s+HttpResponse\\(/) && !has(/return\\s+f?[\"']/)",
      "label": "Ответ возвращается через HttpResponse"
     }
    ]
   },
   {
    "q": "Напишите свою функцию reverse. Она получает маршрут и значения параметров и строит адрес.\n\nВходные данные:\nВ первой строке — маршрут, например books/<int:book_id>/. Параметры бывают вида <int:имя>, <str:имя> и <имя> (то же, что str). Во второй строке — значения в виде «имя=значение» через пробел или слово «нет».\n\nВыходные данные:\nАдрес с косой чертой в начале. Если набор имён не совпадает с параметрами маршрута, если для int дано не целое неотрицательное число или значение str содержит косую черту, выведите «NoReverseMatch».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nroute = input()\nline = input()\nvalues = {} if line == \"нет\" else dict(p.split(\"=\", 1) for p in line.split())\nparams = re.findall(r\"<(?:(\\w+):)?(\\w+)>\", route)\nok = {name for _, name in params} == set(values)\nurl = \"/\" + route\nfor kind, name in params:\n    value = values.get(name, \"\")\n    rule = \"[0-9]+\" if kind == \"int\" else \"[^/]+\"\n    if not re.fullmatch(rule, value):\n        ok = False\n    url = re.sub(rf\"<(?:\\w+:)?{name}>\", lambda m: value, url)\nprint(url if ok else \"NoReverseMatch\")",
    "method": "Настоящий reverse тоже проверяет значения конвертером: построить адрес, который потом не откроется, нельзя. Лишний параметр — такая же ошибка, как недостающий, поэтому сравниваем множества имён.",
    "tests": [
     {
      "input": "books/<int:book_id>/\nbook_id=5",
      "expected": "/books/5/"
     },
     {
      "input": "genres/<genre>/<int:page>/\npage=2 genre=roman",
      "expected": "/genres/roman/2/"
     },
     {
      "input": "books/<int:book_id>/\nbook_id=abc",
      "expected": "NoReverseMatch"
     }
    ]
   },
   {
    "q": "Повторите поведение APPEND_SLASH. Если адрес есть в списке маршрутов, сайт отвечает 200. Если его нет, но есть такой же адрес с косой чертой в конце, сайт отвечает 301 и перенаправляет туда. Иначе ответ 404. Часть адреса от знака «?» при поиске не учитывается, но при перенаправлении сохраняется.\n\nВходные данные:\nВ первой строке — существующие адреса через пробел. Во второй — целое число запросов n (от 1 до 30). В каждой из следующих n строк — запрошенный адрес.\n\nВыходные данные:\nДля каждого запроса — «200», «301 новый_адрес» или «404».",
    "lang": "python",
    "starter": "",
    "solution": "routes = set(input().split())\nfor _ in range(int(input())):\n    path, mark, query = input().partition(\"?\")\n    if path in routes:\n        print(200)\n    elif not path.endswith(\"/\") and path + \"/\" in routes:\n        print(301, path + \"/\" + mark + query)\n    else:\n        print(404)",
    "method": "Метод partition делит адрес на путь, знак вопроса и параметры, и всё это легко склеить обратно. Черту вставляем между путём и параметрами. Обратное не работает: лишнюю черту Django сам не убирает.",
    "tests": [
     {
      "input": "/ /books/ /about\n4\n/books/\n/books\n/books?page=2\n/about/",
      "expected": "200\n301 /books/\n301 /books/?page=2\n404"
     },
     {
      "input": "/search/\n2\n/search?q=a?b\n/find",
      "expected": "301 /search/?q=a?b\n404"
     },
     {
      "input": "/\n1\n/?x=1",
      "expected": "200"
     }
    ]
   },
   {
    "q": "Прочитайте параметры запроса так, как это делает представление. Страница показывает книги по частям.\n\nВходные данные:\nВ первой строке — целое число книг total (от 0 до 1000). Во второй — строка параметров после знака «?», например page=2&size=10, или слово «нет». Один параметр может встретиться несколько раз.\n\nВыходные данные:\nСтрока «страница P из K, книги A–B». Номер страницы page по умолчанию 1, размер size по умолчанию 10; если параметр повторён, берётся последний. Если значение не целое число или меньше 1, берётся значение по умолчанию; size больше 50 заменяется на 50. Если страница больше последней, показывается последняя. Страниц всегда не меньше одной. Если книг нет, вместо «книги A–B» выведите «книг нет».",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import parse_qs\n\ntotal = int(input())\nline = input()\nparams = {} if line == \"нет\" else parse_qs(line)\n\ndef number(name, default):\n    text = params.get(name, [\"\"])[-1]\n    try:\n        value = int(text)\n    except ValueError:\n        return default\n    return value if value >= 1 else default\n\nsize = min(number(\"size\", 10), 50)\npages = max((total + size - 1) // size, 1)\npage = min(number(\"page\", 1), pages)\nstart = (page - 1) * size + 1\nend = min(page * size, total)\nbooks = f\"книги {start}–{end}\" if total else \"книг нет\"\nprint(f\"страница {page} из {pages}, {books}\")",
    "method": "Всё, что пришло из адреса, — текст от незнакомого человека, поэтому каждое значение проверяем. Берём последний элемент списка, как request.GET.get. Предел для size защищает сайт от запроса миллиона строк.",
    "tests": [
     {
      "input": "25\npage=3",
      "expected": "страница 3 из 3, книги 21–25"
     },
     {
      "input": "120\nsize=500&page=1&page=2",
      "expected": "страница 2 из 3, книги 51–100"
     },
     {
      "input": "0\npage=abc",
      "expected": "страница 1 из 1, книг нет"
     }
    ]
   },
   {
    "q": "Напишите декоратор «allow», похожий на require_http_methods. Он получает список методов и не пускает остальные.\n\nВходные данные:\nВ первой строке — разрешённые методы через пробел, например GET POST. Во второй — целое число запросов n (от 1 до 20). В каждой из следующих n строк — метод заглавными буквами.\n\nВыходные данные:\nДля каждого запроса: «200 ок», если метод разрешён, иначе «405 Allow: » и разрешённые методы через запятую с пробелом в порядке ввода. В последней строке — «представление вызвано: k», где k — сколько раз запустилась функция view.",
    "lang": "python",
    "starter": "from functools import wraps\n\ncalls = 0\n\ndef view(method):\n    global calls\n    calls += 1\n    return \"200 ок\"",
    "solution": "from functools import wraps\n\ncalls = 0\n\ndef allow(methods):\n    def decorator(func):\n        @wraps(func)\n        def wrapper(method):\n            if method not in methods:\n                return \"405 Allow: \" + \", \".join(methods)\n            return func(method)\n        return wrapper\n    return decorator\n\nmethods = input().split()\n\n@allow(methods)\ndef view(method):\n    global calls\n    calls += 1\n    return \"200 ок\"\n\nfor _ in range(int(input())):\n    print(view(input()))\nprint(f\"представление вызвано: {calls}\")",
    "method": "Декоратор с параметром — это три вложенные функции: первая запоминает методы, вторая принимает представление, третья работает с запросом. Запрещённый запрос не доходит до кода представления, и это видно по счётчику.",
    "tests": [
     {
      "input": "GET POST\n3\nGET\nDELETE\nPOST",
      "expected": "200 ок\n405 Allow: GET, POST\n200 ок\nпредставление вызвано: 2"
     },
     {
      "input": "POST\n2\nGET\nGET",
      "expected": "405 Allow: POST\n405 Allow: POST\nпредставление вызвано: 0"
     },
     {
      "input": "GET\n1\nGET",
      "expected": "200 ок\nпредставление вызвано: 1"
     }
    ]
   },
   {
    "q": "Напишите диспетчер URL. Он просматривает маршруты сверху вниз и выбирает первый подходящий.\n\nВходные данные:\nВ первой строке — целое число маршрутов n (от 1 до 20). В каждой из следующих n строк — маршрут и имя представления через пробел; маршрут «-» означает пустой. Параметры: <int:имя>, <slug:имя>, <str:имя>, <path:имя>. Затем целое число запросов m (от 1 до 20) и m адресов, каждый начинается с косой черты.\n\nВыходные данные:\nДля каждого адреса — имя представления и параметры «имя=значение» в порядке маршрута через пробел; число для int выводите без нулей впереди. Если ничего не подошло — «404».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nRULES = {\"int\": \"[0-9]+\", \"slug\": \"[-a-zA-Z0-9_]+\", \"str\": \"[^/]+\", \"path\": \".+\"}\n\ndef compile_route(route):\n    pattern, kinds = \"\", {}\n    for part in re.split(r\"(<\\w+:\\w+>)\", route):\n        if part.startswith(\"<\"):\n            kind, name = part[1:-1].split(\":\")\n            kinds[name] = kind\n            pattern += f\"(?P<{name}>{RULES[kind]})\"\n        else:\n            pattern += re.escape(part)\n    return re.compile(pattern), kinds\n\nroutes = []\nfor _ in range(int(input())):\n    route, view = input().split()\n    routes.append((*compile_route(\"\" if route == \"-\" else route), view))\nfor _ in range(int(input())):\n    url = input()[1:]\n    for pattern, kinds, view in routes:\n        m = pattern.fullmatch(url)\n        if m:\n            found = [f\"{k}={int(v) if kinds[k] == 'int' else v}\" for k, v in m.groupdict().items()]\n            print(view, *found)\n            break\n    else:\n        print(404)",
    "method": "Маршрут превращаем в регулярное выражение с именованными группами, как делает сам Django. Обычный текст экранируем через re.escape, иначе точка в адресе подошла бы к любому символу. Ветка else у цикла for срабатывает, когда не было break, то есть маршрут не найден.",
    "tests": [
     {
      "input": "3\n- home\nbooks/new/ new_book\nbooks/<int:id>/ detail\n4\n/\n/books/new/\n/books/007/\n/books/abc/",
      "expected": "home\nnew_book\ndetail id=7\n404"
     },
     {
      "input": "2\nbooks/<str:name>/ by_name\nbooks/new/ new_book\n2\n/books/new/\n/books/new",
      "expected": "by_name name=new\n404"
     },
     {
      "input": "2\nfiles/<path:file> download\n<slug:section>/<int:page>/ section\n2\n/files/a/b.txt\n/news/3/",
      "expected": "download file=a/b.txt\nsection section=news page=3"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем приложение отличается от проекта в Django?",
    "o": [
     "Приложение работает на телефоне, а проект — на сервере",
     "Приложение — часть сайта, а проект объединяет части",
     "Приложение хранит настройки, а проект — только шаблоны",
     "Разницы нет, это два названия одной и той же папки"
    ],
    "a": 1,
    "e": "Проект содержит настройки и общие адреса, а функции сайта разложены по приложениям."
   },
   {
    "q": "Что нужно сделать после команды startapp books?",
    "o": [
     "Переименовать файл manage.py в books.py",
     "Добавить books в список INSTALLED_APPS",
     "Удалить и заново создать весь проект",
     "Записать books в список ALLOWED_HOSTS"
    ],
    "a": 1,
    "e": "Без записи в INSTALLED_APPS Django не увидит модели и шаблоны приложения."
   },
   {
    "q": "Что обязана вернуть функция-представление?",
    "o": [
     "Любую строку, Django сам сделает из неё ответ",
     "Объект ответа, например HttpResponse",
     "Словарь с кодом ответа и текстом страницы",
     "Имя маршрута, на который нужно перейти"
    ],
    "a": 1,
    "e": "В отличие от Flask, Django не превращает строку в ответ и сообщит об ошибке."
   },
   {
    "q": "Какой маршрут выберет Django, если подходят сразу два?",
    "o": [
     "Тот, который стоит в списке раньше",
     "Тот, у которого больше параметров",
     "Тот, у которого имя короче",
     "Никакой, возникнет ошибка выбора"
    ],
    "a": 0,
    "e": "Список просматривается сверху вниз до первого совпадения, поэтому точные адреса ставят выше."
   },
   {
    "q": "Что произойдёт при запросе /books/abc/ для маршрута books/<int:book_id>/?",
    "o": [
     "Функция вызовется со значением None",
     "Функция вызовется со строкой abc",
     "Сервер остановится с ошибкой ValueError",
     "Маршрут не подойдёт, и ответ будет 404"
    ],
    "a": 3,
    "e": "Конвертер int принимает только цифры, поэтому представление даже не вызывается."
   },
   {
    "q": "Какой конвертер подойдёт для части адреса war-and-peace?",
    "o": [
     "slug",
     "int",
     "uuid",
     "year"
    ],
    "a": 0,
    "e": "slug принимает латинские буквы, цифры, дефис и подчёркивание; конвертера year среди готовых нет."
   },
   {
    "q": "Что делает include(\"books.urls\") в главном файле адресов?",
    "o": [
     "Копирует файлы приложения в папку проекта",
     "Устанавливает приложение books через pip",
     "Подключает маршруты приложения после префикса",
     "Запускает все представления приложения books"
    ],
    "a": 2,
    "e": "Префикс из path приклеивается к каждому маршруту подключённого файла."
   },
   {
    "q": "Чему равно reverse(\"books:detail\", args=[5]) для маршрута books/<int:book_id>/?",
    "o": [
     "books:detail/5",
     "/books/5/",
     "/detail/?book_id=5",
     "http://books/5"
    ],
    "a": 1,
    "e": "reverse находит маршрут по имени и подставляет в него значения."
   },
   {
    "q": "Как прочитать слово из адреса /search/?q=лес без риска ошибки?",
    "o": [
     "request.path[\"q\"]",
     "request.POST[\"q\"]",
     "request.GET.get(\"q\", \"\")",
     "request.url.q"
    ],
    "a": 2,
    "e": "Параметры после знака вопроса лежат в request.GET, а get вернёт запасное значение, если их нет."
   },
   {
    "q": "Что вернёт представление с декоратором require_POST на обычный GET-запрос?",
    "o": [
     "Код 405 и заголовок Allow: POST",
     "Код 200 и пустую страницу",
     "Код 301 на главную страницу",
     "Код 404 и текст ошибки"
    ],
    "a": 0,
    "e": "Декоратор отклоняет остальные методы и сообщает, какой метод разрешён."
   }
  ]
 },
 {
  "id": "dj-1-3",
  "body": "## Зачем нужны шаблоны\nСобирать HTML в коде Python неудобно: строки склеиваются, кавычки путаются, а текст пользователя может превратиться в опасный код. Поэтому страницу выносят в отдельный файл — **шаблон** (template). В нём обычный HTML и места, куда Django подставит данные.\n\nВы работали с Jinja2 во Flask. Язык шаблонов Django очень похож: те же `{{ }}` и `{% %}`, те же блоки. Но есть отличия, и мы будем отмечать их по ходу урока.\n\nОбязанности делятся так:\n- представление добывает данные;\n- шаблон решает, как они выглядят.\n\n## Где лежат шаблоны\nШаблоны приложения кладут в папку `templates` внутри него. Общие для всего сайта — в папку `templates` рядом с `manage.py`:\n```text\nbookshop/\n  manage.py\n  templates/\n    base.html\n  books/\n    templates/\n      books/\n        book_list.html\n```\nПуть `books/templates/books/` выглядит странно, но вложенная папка нужна. Django складывает папки `templates` всех приложений вместе и берёт **первый** файл с подходящим именем. Если у `books` и `orders` будет по файлу `list.html`, один закроет другой. С вложенной папкой имена разные: `books/list.html` и `orders/list.html`.\n\nПапки приложений Django находит сам, за это отвечает `APP_DIRS: True`. О верхней папке нужно сообщить в `settings.py`, в списке `DIRS` настройки `TEMPLATES`:\n```python\n\"DIRS\": [BASE_DIR / \"templates\"],\n```\nСначала просматриваются папки из `DIRS`, затем приложения в порядке `INSTALLED_APPS`. Если файла нет нигде, вы увидите ошибку `TemplateDoesNotExist` с именем файла.\n\n## Функция render\n```python\nfrom django.shortcuts import render\n\nBOOKS = [\n    {\"id\": 1, \"title\": \"Мастер и Маргарита\", \"price\": 450},\n    {\"id\": 2, \"title\": \"Вий\", \"price\": 150},\n]\n\n\ndef book_list(request):\n    return render(request, \"books/book_list.html\", {\"books\": BOOKS})\n```\nФункция `render` находит шаблон, подставляет данные и возвращает `HttpResponse`. Её параметры: запрос, имя шаблона и словарь данных. Этот словарь называют **контекстом**: ключ становится именем переменной в шаблоне. Во Flask данные передавали именованными параметрами, здесь — словарём.\n\nКроме ваших данных в шаблоне сами появляются `request` и `user` — текущий посетитель.\n\n## Язык шаблонов: переменные\n```html\n<h1>{{ book.title }}</h1>\n<p>Цена: {{ book.price }} ₽</p>\n<p>Первый жанр: {{ book.genres.0 }}</p>\n```\nТочка работает сразу на все случаи. Увидев `book.title`, Django по очереди пробует:\n- ключ словаря: `book[\"title\"]`;\n- атрибут объекта: `book.title`;\n- номер в списке: для `genres.0` это `genres[0]`.\n\nЕсли нашлась функция или метод, Django вызовет его сам и **без скобок**: `{{ title.upper }}`. Скобки и параметры в шаблоне запрещены, `{{ title.replace(\"а\") }}` — ошибка. Квадратных скобок тоже нет. Это отличие от Jinja2 сделано нарочно: сложной логике место в Python.\n\n### Если переменной нет\nОшибки не будет, на её месте появится пустота. Это удобно для посетителя, но опечатку легко не заметить. Если на странице пусто — первым делом сверьте имя в шаблоне с ключом контекста.\n\n## Фильтры\n**Фильтр** меняет значение перед выводом. Его пишут после черты `|`, параметр — после двоеточия:\n```html\n{{ title|upper }}\n{{ text|truncatewords:20 }}\n{{ author|default:\"Автор неизвестен\" }}\n{{ created|date:\"d.m.Y\" }}\n```\nПосле двоеточия **нельзя** ставить пробел, а в Jinja2 на этом месте были скобки. Вот самые нужные фильтры и их результат для русского языка:\n```text\n{{ \"Вий\"|upper }}                       ВИЙ\n{{ \"один два три\"|truncatewords:2 }}    один два …\n{{ \"один два три\"|truncatechars:8 }}    один дв…\n{{ \"один два три\"|length }}             12\n{{ \"\"|default:\"нет\" }}                  нет\n{{ 0|default_if_none:\"нет\" }}           0\n{{ 1234.5|floatformat:2 }}              1234,50\n{{ день|date:\"d.m.Y\" }}                 08.03.2027\n{{ день|date:\"j E Y\" }}                 8 марта 2027\n{{ список|join:\", \" }}                  а, б, в\n```\nЗаметьте:\n- `default` заменяет любое «пустое» значение, в том числе 0, а `default_if_none` — только `None`;\n- буква `E` в дате даёт месяц в нужном падеже, а `F` — «Март»;\n- многоточие входит в длину, которую вы задали в `truncatechars`.\n\nФильтры можно соединять цепочкой, они работают слева направо: `{{ title|default:\"Без названия\"|upper }}`.\n\n### Свой фильтр\nГотового фильтра «1 книга, 2 книги, 5 книг» нет: `pluralize` знает только две формы. Напишем свой. Создайте папку `books/templatetags/` с пустым файлом `__init__.py` и файл `book_extras.py`:\n```python\nfrom django import template\n\nregister = template.Library()\n\n\n@register.filter\ndef rub(value):\n    return f\"{value:,} ₽\".replace(\",\", \" \")\n\n\nprint(rub(12500))   # 12 500 ₽\n```\nВ начале шаблона пишут `{% load book_extras %}`, после этого работает `{{ book.price|rub }}`. После создания папки перезапустите сервер.\n\n## Теги\n**Тег** пишут в `{% %}`. Он управляет выводом: условия, циклы, ссылки.\n\n### Условие\n```html\n{% if book.price > 1000 and book.stock %}\n  <b>Бесплатная доставка</b>\n{% elif not book.stock %}\n  <i>Нет в наличии</i>\n{% else %}\n  <span>Доставка 300 ₽</span>\n{% endif %}\n```\nВокруг знаков сравнения нужны пробелы: `{% if a>3 %}` — ошибка. Круглые скобки в условии тоже запрещены.\n\n### Цикл\n```html\n<ol>\n{% for book in books %}\n  <li>{{ forloop.counter }}. {{ book.title }}</li>\n{% empty %}\n  <li>Книг пока нет</li>\n{% endfor %}\n</ol>\n```\nЧасть после `{% empty %}` показывается, когда список пуст. Внутри цикла доступна переменная `forloop`:\n- `forloop.counter` — номер с единицы, `forloop.counter0` — с нуля;\n- `forloop.first` и `forloop.last` — первый ли это шаг и последний ли.\n\nСловарь перебирают так: `{% for key, value in prices.items %}` — снова без скобок.\n\n### Ссылки\n```html\n<a href=\"{% url 'books:detail' book.id %}\">{{ book.title }}</a>\n```\nТег `url` — это `reverse` для шаблонов. Значения параметров пишут через пробел, без скобок и запятых.\n\n### Ещё полезные теги\n- `{% include \"books/_card.html\" %}` — вставить другой шаблон, он видит те же переменные;\n- `{% with total=order.total %} ... {% endwith %}` — дать короткое имя значению;\n- `{# заметка #}` — комментарий, в HTML он не попадёт.\n\nСчитать в шаблоне нельзя: `{{ a + 1 }}` — ошибка. Посчитайте в представлении и передайте готовое число.\n\n## Наследование\nШапка, меню и подвал одинаковы на всех страницах. Их пишут один раз в **базовом шаблоне** и оставляют в нём **блоки** — места, которые заполнят другие страницы. Файл `templates/base.html`:\n```html\n{% load static %}\n<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>{% block title %}Книжный магазин{% endblock %}</title>\n  <link rel=\"stylesheet\" href=\"{% static 'books/style.css' %}\">\n</head>\n<body>\n  <nav><a href=\"{% url 'books:list' %}\">Каталог</a></nav>\n  {% block content %}{% endblock %}\n</body>\n</html>\n```\nФайл `books/templates/books/book_list.html`:\n```html\n{% extends \"base.html\" %}\n\n{% block title %}Каталог — {{ block.super }}{% endblock %}\n\n{% block content %}\n  <h1>Каталог</h1>\n  {% for book in books %}\n    <p>{{ book.title }}</p>\n  {% endfor %}\n{% endblock %}\n```\nПосетитель получит всю страницу из `base.html`, где заголовок стал «Каталог — Книжный магазин». Правила:\n- `{% extends %}` — самый первый тег в файле;\n- всё, что написано **вне** блоков дочернего шаблона, пропадёт;\n- незаполненный блок сохраняет текст из базового шаблона;\n- `{{ block.super }}` вставляет этот исходный текст внутрь нового.\n\n## Статические файлы\n**Статические файлы** — это CSS, JavaScript и картинки сайта. Они одинаковы для всех, вычислять их не нужно. Хранят их так же, как шаблоны, с вложенной папкой:\n```text\nbooks/\n  static/\n    books/\n      style.css\n      logo.png\n```\nВ шаблоне сначала загружают тег, потом используют его:\n```html\n{% load static %}\n<img src=\"{% static 'books/logo.png' %}\" alt=\"Логотип\">\n```\nПолучится `/static/books/logo.png`. Не пишите этот путь руками: на настоящем сайте адрес часто другой, а тег подставит верный. `{% load static %}` нужен в **каждом** файле, где есть тег, даже если базовый шаблон его уже загрузил. Без него появится `Invalid block tag on line 1: 'static'. Did you forget to register or load this tag?`.\n\nЗа статику отвечают настройки:\n```python\nSTATIC_URL = \"static/\"                      # начало адреса\nSTATICFILES_DIRS = [BASE_DIR / \"static\"]    # общие файлы проекта\nSTATIC_ROOT = BASE_DIR / \"staticfiles\"      # куда собрать файлы для сервера\n```\nВо время разработки файлы раздаёт `runserver`. При `DEBUG = False` он этого не делает. Для настоящего сайта все файлы собирают в папку `STATIC_ROOT`, а отдаёт их Nginx или другой сервер:\n```bash\npython manage.py collectstatic\n```\nЭту папку руками не меняют и в Git не добавляют. Если файл не находится, спросите Django, где он его видит: `python manage.py findstatic books/style.css`.\n\n## Экранирование\nПредставьте, что в названии книги кто-то написал `<script>...</script>`. Без защиты чужой код запустится у каждого посетителя. Это атака **XSS**. Django по умолчанию **экранирует** всё, что выводится через `{{ }}`: опасные знаки заменяются безопасными.\n```python\nfrom html import escape\n\nprint(escape(\"<b>Вий</b> & 'нечисть'\"))\n# &lt;b&gt;Вий&lt;/b&gt; &amp; &#x27;нечисть&#x27;\n```\nБраузер покажет эти знаки как текст, а не выполнит. Django заменяет те же пять символов: `<`, `>`, `&`, `\"` и `'`.\n\nЗащиту можно снять фильтром `safe` или тегом `{% autoescape off %}`. Делайте так, только если текст написали вы сами. Правило простое: **данные пользователя и `safe` не встречаются вместе**.\n\nЭкранирование не спасает, если забыть кавычки. В строке `<a href={{ link }}>` пробел внутри значения начнёт новый атрибут, и в тег попадёт чужой `onclick`. Всегда пишите `href=\"{{ link }}\"`.\n\nЧтобы передать данные в JavaScript, есть фильтр `json_script`: `{{ data|json_script:\"book-data\" }}` создаст безопасный тег с JSON, который скрипт прочитает по `id`.\n\n## Типичные ошибки\n- Забыли вложенную папку, и открывается шаблон другого приложения.\n- Написали текст вне блока, и он исчез.\n- Поставили пробел в фильтре: `default: \"нет\"`.\n- Написали скобки у метода: `{{ book.get_price() }}`.\n- Стили не обновились: браузер держит старый файл. Нажмите Ctrl+F5.\n\n> Если шаблон трудно читать, значит, в нём слишком много логики. Подготовьте данные в представлении.\n\n## Итоги\n- `render(request, шаблон, контекст)` соединяет данные и HTML.\n- `{{ }}` выводит значение, `{% %}` управляет, `|` меняет значение.\n- Точка достаёт ключ, атрибут или номер, методы вызываются без скобок.\n- `extends` и `block` избавляют от повторов.\n- Статику подключают тегом `static`, для сервера собирают через `collectstatic`.\n- Экранирование включено само, `safe` для чужих данных запрещён.",
  "tasks": [
   {
    "q": "Выведите карточку книги в шаблоне Django. В контексте есть словарь «book» с ключами id, title и price.\n\nЧто нужно написать:\nСсылку (тег a), адрес которой построен тегом url по имени маршрута «books:detail» с параметром book.id, а текст ссылки — название книги. Ниже — абзац (тег p) с ценой книги, выведенной через переменную шаблона.",
    "lang": "text",
    "starter": "<a href=\"/books/1/\">Вий</a>\n<p>150 ₽</p>",
    "solution": "<a href=\"{% url 'books:detail' book.id %}\">{{ book.title }}</a>\n<p>{{ book.price }} ₽</p>",
    "method": "Тег url подставит адрес по имени маршрута, поэтому ссылка не сломается, если маршрут изменится. Внутри атрибута в двойных кавычках удобно писать имя маршрута в одинарных.",
    "tests": [
     {
      "check": "has(/<a\\b[^>]*\\shref\\s*=\\s*([\"']?)\\{%\\s*url\\s+([\"'])books:detail\\2\\s+(?:book_id\\s*=\\s*)?book\\.id\\s*%\\}\\1/)",
      "label": "Адрес построен тегом url в кавычках"
     },
     {
      "check": "has(/>\\s*\\{\\{\\s*book\\.title\\s*\\}\\}\\s*<\\/a>/)",
      "label": "Текст ссылки — название книги"
     },
     {
      "check": "has(/<p\\b[^>]*>[^<]*\\{\\{\\s*book\\.price\\s*(?:\\|[^}]*)?\\}\\}[^<]*<\\/p>/)",
      "label": "Цена выведена в абзаце"
     }
    ]
   },
   {
    "q": "Найдите значение переменной шаблона. Точка в имени означает переход внутрь: для словаря это ключ, для списка — номер элемента с нуля.\n\nВходные данные:\nВ первой строке — контекст в формате JSON: объект, внутри могут быть объекты, списки, строки и целые числа. Во второй — целое число n (от 1 до 20). В каждой из следующих n строк — имя переменной, например book.genres.0.\n\nВыходные данные:\nДля каждой переменной — её значение (строка или число). Если какого-то шага нет, выведите слово «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ncontext = json.loads(input())\nfor _ in range(int(input())):\n    value = context\n    for step in input().split(\".\"):\n        if isinstance(value, dict) and step in value:\n            value = value[step]\n        elif isinstance(value, list) and step.isdigit() and int(step) < len(value):\n            value = value[int(step)]\n        else:\n            value = \"пусто\"\n            break\n    print(value)",
    "method": "Идём по шагам слева направо и каждый раз заменяем значение на вложенное. Для любого промаха выходим из цикла. Настоящий Django в этом месте выводит пустую строку, поэтому опечатка в имени не вызывает ошибки.",
    "tests": [
     {
      "input": "{\"book\": {\"title\": \"Вий\", \"genres\": [\"повесть\", \"мистика\"]}}\n3\nbook.title\nbook.genres.1\nbook.author",
      "expected": "Вий\nмистика\nпусто"
     },
     {
      "input": "{\"a\": {\"b\": {\"c\": 5}}, \"list\": [1, 2]}\n3\na.b.c\nlist.2\nlist.0",
      "expected": "5\nпусто\n1"
     },
     {
      "input": "{\"name\": \"Анна\"}\n2\nnmae\nname.first",
      "expected": "пусто\nпусто"
     }
    ]
   },
   {
    "q": "Подставьте значения в шаблон и защитите страницу от XSS.\n\nВходные данные:\nВ первой строке — шаблон, в нём встречаются записи {{ имя }} и {{ имя|safe }} с одним пробелом после открывающих и перед закрывающими скобками. Во второй — целое число n (от 0 до 10). В каждой из следующих n строк — «имя=значение».\n\nВыходные данные:\nОдна строка — готовый HTML. В обычных значениях символы &, <, >, \" и ' заменены на &amp;, &lt;, &gt;, &quot; и &#x27;. Значения с фильтром safe вставьте без изменений. Вместо неизвестной переменной не вставляйте ничего.",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom html import escape\n\ntemplate = input()\ncontext = dict(input().split(\"=\", 1) for _ in range(int(input())))\n\ndef put(match):\n    value = context.get(match[1], \"\")\n    return value if match[2] else escape(value)\n\nprint(re.sub(r\"\\{\\{ (\\w+)(\\|safe)? \\}\\}\", put, template))",
    "method": "Экранирование включено по умолчанию, а safe его отключает. Так безопаснее: забытый фильтр не создаёт дыру. Функция escape заменяет и кавычки, поэтому значение нельзя превратить в новый атрибут. Замена через функцию проходит по шаблону один раз и не трогает уже вставленный текст.",
    "tests": [
     {
      "input": "<p>{{ text }}</p>\n1\ntext=<script>alert('x')</script>",
      "expected": "<p>&lt;script&gt;alert(&#x27;x&#x27;)&lt;/script&gt;</p>"
     },
     {
      "input": "<div>{{ body|safe }}</div><i>{{ author }}</i>\n2\nbody=<b>Привет</b>\nauthor=Ann & \"Bob\"",
      "expected": "<div><b>Привет</b></div><i>Ann &amp; &quot;Bob&quot;</i>"
     },
     {
      "input": "Итого: {{ total }}{{ nope }}!\n1\ntotal={{ x }}",
      "expected": "Итого: {{ x }}!"
     }
    ]
   },
   {
    "q": "Покажите список заказов в шаблоне. В контексте есть список «orders», у каждого заказа есть number и total.\n\nЧто нужно написать:\nЦикл, который для каждого заказа выводит тег li: номер шага цикла начиная с 1, number и total. Если список пуст, выведите li с текстом «Заказов нет» — средствами самого цикла, без тега if.",
    "lang": "text",
    "starter": "<ul>\n  <li>{{ orders }}</li>\n</ul>",
    "solution": "<ul>\n{% for order in orders %}\n  <li>{{ forloop.counter }}. Заказ {{ order.number }}: {{ order.total }} ₽</li>\n{% empty %}\n  <li>Заказов нет</li>\n{% endfor %}\n</ul>",
    "method": "Тег empty — часть цикла for и срабатывает на пустом списке. Счётчик forloop.counter начинается с единицы, а counter0 — с нуля. Каждый блочный тег нужно закрыть, иначе Django сообщит Unclosed tag.",
    "tests": [
     {
      "check": "has(/\\{%\\s*for\\s+(\\w+)\\s+in\\s+orders\\s*%\\}[\\s\\S]*\\{%\\s*endfor\\s*%\\}/)",
      "label": "Есть цикл по orders, и он закрыт"
     },
     {
      "check": "(() => { const m = code.match(/\\{%\\s*for\\s+(\\w+)\\s+in\\s+orders\\s*%\\}([\\s\\S]*?)\\{%\\s*empty/); if (!m) return false; const v = m[1]; return /<li\\b/.test(m[2]) && /\\{\\{\\s*forloop\\.counter\\s*\\}\\}/.test(m[2]) && new RegExp(\"\\\\{\\\\{\\\\s*\" + v + \"\\\\.number\\\\b\").test(m[2]) && new RegExp(\"\\\\{\\\\{\\\\s*\" + v + \"\\\\.total\\\\b\").test(m[2]); })()",
      "label": "Внутри li выведены номер шага, number и total"
     },
     {
      "check": "has(/\\{%\\s*empty\\s*%\\}\\s*<li\\b[^>]*>\\s*Заказов нет\\.?\\s*<\\/li>\\s*\\{%\\s*endfor\\s*%\\}/i) && !has(/\\{%\\s*if\\b/)",
      "label": "Пустой список обработан тегом empty"
     }
    ]
   },
   {
    "q": "Примените цепочку фильтров к значению. Фильтры: upper — заглавные буквы; length — длина текста; default:слово — заменить пустой текст на слово; truncatechars:k — если текст длиннее k символов, оставить k-1 символ и добавить «…».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). В каждой из следующих n строк — значение и фильтры, соединённые чертой «|» без пробелов вокруг неё, например «Вий|default:нет|upper». Значение может быть пустым, фильтров от 1 до 5.\n\nВыходные данные:\nДля каждой строки — результат.",
    "lang": "python",
    "starter": "",
    "solution": "def apply(value, item):\n    name, _, arg = item.partition(\":\")\n    if name == \"upper\":\n        return value.upper()\n    if name == \"length\":\n        return str(len(value))\n    if name == \"default\":\n        return value or arg\n    limit = int(arg)\n    return value if len(value) <= limit else value[:limit - 1] + \"…\"\n\nfor _ in range(int(input())):\n    value, *filters = input().split(\"|\")\n    for item in filters:\n        value = apply(value, item)\n    print(value)",
    "method": "Фильтры работают слева направо, результат одного становится входом следующего. Поэтому порядок важен: сначала default, потом upper. Многоточие — один символ и входит в заданную длину.",
    "tests": [
     {
      "input": "3\nВий|upper\n|default:нет|upper\nМастер и Маргарита|truncatechars:10",
      "expected": "ВИЙ\nНЕТ\nМастер и …"
     },
     {
      "input": "2\nодин два три|length\nИдиот|truncatechars:5|length",
      "expected": "12\n5"
     },
     {
      "input": "2\nНос|default:пусто\nабвгд|truncatechars:3|upper",
      "expected": "Нос\nАБ…"
     }
    ]
   },
   {
    "q": "Напишите функцию для фильтра, который выбирает правильную форму слова: 1 книга, 2 книги, 5 книг. Готовый pluralize знает только две формы.\n\nВходные данные:\nВ первой строке — три формы слова через запятую без пробелов, например «книга,книги,книг». Во второй — целые неотрицательные числа через пробел (от 1 до 30 чисел).\n\nВыходные данные:\nДля каждого числа — строка «число форма».",
    "lang": "python",
    "starter": "def ru_plural(number, forms):\n    one, few, many = forms.split(\",\")\n    return one",
    "solution": "def ru_plural(number, forms):\n    one, few, many = forms.split(\",\")\n    if 11 <= number % 100 <= 14:\n        return many\n    if number % 10 == 1:\n        return one\n    if 2 <= number % 10 <= 4:\n        return few\n    return many\n\nforms = input()\nfor text in input().split():\n    print(text, ru_plural(int(text), forms))",
    "method": "Сначала проверяем исключение: числа, которые кончаются на 11–14, всегда берут третью форму. Затем смотрим на последнюю цифру. В проекте осталось бы добавить декоратор register.filter и писать в шаблоне n|ru_plural:\"книга,книги,книг\".",
    "tests": [
     {
      "input": "книга,книги,книг\n1 2 5 11 21 112",
      "expected": "1 книга\n2 книги\n5 книг\n11 книг\n21 книга\n112 книг"
     },
     {
      "input": "заказ,заказа,заказов\n0 4 14 101",
      "expected": "0 заказов\n4 заказа\n14 заказов\n101 заказ"
     },
     {
      "input": "рубль,рубля,рублей\n1000 23",
      "expected": "1000 рублей\n23 рубля"
     }
    ]
   },
   {
    "q": "Напишите дочерний шаблон страницы «О магазине». В базовом шаблоне base.html есть блоки title и content.\n\nЧто нужно написать:\nШаблон, который наследует base.html. В блоке title — текст «О магазине — » и затем исходный текст этого блока из базового шаблона. В блоке content — картинка books/shop.png, подключённая тегом static, с атрибутом alt. Не забудьте загрузить тег static.",
    "lang": "text",
    "starter": "<title>О магазине</title>\n<img src=\"/static/books/shop.png\">",
    "solution": "{% extends \"base.html\" %}\n{% load static %}\n\n{% block title %}О магазине — {{ block.super }}{% endblock %}\n\n{% block content %}\n  <img src=\"{% static 'books/shop.png' %}\" alt=\"Наш магазин\">\n{% endblock %}",
    "method": "Тег extends стоит первым, load — сразу после него: загрузка из базового шаблона не передаётся. Весь видимый текст лежит внутри блоков, иначе он пропадёт. Исходный текст блока вставляет block.super.",
    "tests": [
     {
      "check": "/^\\s*\\{%\\s*extends\\s+([\"'])base\\.html\\1\\s*%\\}[\\s\\S]*\\{%\\s*load\\s+(?:\\w+\\s+)*static\\b[^%]*%\\}[\\s\\S]*\\{%\\s*static\\s/.test(code)",
      "label": "Первым стоит extends, тег static загружен"
     },
     {
      "check": "has(/\\{%\\s*block\\s+title\\s*%\\}\\s*О магазине\\s*[—–-]\\s*\\{\\{\\s*block\\.super\\s*\\}\\}\\s*\\{%\\s*endblock(?:\\s+title)?\\s*%\\}/)",
      "label": "Заголовок дополняет исходный текст"
     },
     {
      "check": "(() => { const m = code.match(/\\{%\\s*block\\s+content\\s*%\\}([\\s\\S]*?)\\{%\\s*endblock/); if (!m) return false; const s = m[1]; return /<img\\b/.test(s) && /src\\s*=\\s*([\"']?)\\{%\\s*static\\s+([\"'])books\\/shop\\.png\\2\\s*%\\}\\1/.test(s) && /\\balt\\s*=/.test(s); })()",
      "label": "Картинка с alt внутри блока content"
     }
    ]
   },
   {
    "q": "Найдите файл шаблона так же, как Django: сначала в папках DIRS, затем в папках templates приложений в порядке INSTALLED_APPS.\n\nВходные данные:\nВ первой строке — папки DIRS через пробел или слово «нет». Во второй — приложения через пробел. В третьей — существующие файлы через пробел, например books/templates/books/list.html. В четвёртой — целое число запросов n (от 1 до 20). В каждой из следующих n строк — имя шаблона.\n\nВыходные данные:\nДля каждого запроса — путь найденного файла или «TemplateDoesNotExist: имя».",
    "lang": "python",
    "starter": "",
    "solution": "line = input()\ndirs = [] if line == \"нет\" else line.split()\ndirs += [f\"{app}/templates\" for app in input().split()]\nfiles = set(input().split())\nfor _ in range(int(input())):\n    name = input()\n    for folder in dirs:\n        if f\"{folder}/{name}\" in files:\n            print(f\"{folder}/{name}\")\n            break\n    else:\n        print(f\"TemplateDoesNotExist: {name}\")",
    "method": "Все папки складываем в один список в нужном порядке и берём первое совпадение. По второму примеру видно, зачем нужна вложенная папка с именем приложения: одинаковые имена закрывают друг друга.",
    "tests": [
     {
      "input": "templates\nbooks orders\ntemplates/base.html books/templates/books/list.html templates/books/list.html\n3\nbase.html\nbooks/list.html\norders/list.html",
      "expected": "templates/base.html\ntemplates/books/list.html\nTemplateDoesNotExist: orders/list.html"
     },
     {
      "input": "нет\norders books\nbooks/templates/list.html orders/templates/list.html\n1\nlist.html",
      "expected": "orders/templates/list.html"
     },
     {
      "input": "нет\nbooks\ntemplates/base.html\n1\nbase.html",
      "expected": "TemplateDoesNotExist: base.html"
     }
    ]
   },
   {
    "q": "Повторите наследование шаблонов. Базовый шаблон содержит блоки, дочерний заполняет некоторые из них.\n\nВходные данные:\nДве строки. Первая — базовый шаблон, вторая — дочерний. Блок записан так: {% block имя %}текст{% endblock %}, вложенных блоков нет. В дочернем блоке может встретиться {{ block.super }}.\n\nВыходные данные:\nОдна строка — базовый шаблон, в котором блоки заменены: если блок есть в дочернем шаблоне, берётся его текст, иначе остаётся исходный. Вместо {{ block.super }} вставьте исходный текст блока. Сами теги block и текст дочернего шаблона вне блоков в ответ не попадают.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nBLOCK = re.compile(r\"\\{% block (\\w+) %\\}(.*?)\\{% endblock %\\}\")\nbase, child = input(), input()\nfilled = dict(BLOCK.findall(child))\n\ndef fill(match):\n    name, original = match.groups()\n    return filled.get(name, original).replace(\"{{ block.super }}\", original)\n\nprint(BLOCK.sub(fill, base))",
    "method": "Дочерний шаблон превращаем в словарь «имя блока — текст», а затем один раз проходим по базовому. Знак вопроса в выражении делает поиск нежадным, иначе первый блок захватил бы всё до последнего endblock. Текст вне блоков в словарь не попал, поэтому он исчезает, как и в Django.",
    "tests": [
     {
      "input": "<title>{% block title %}Магазин{% endblock %}</title><main>{% block content %}{% endblock %}</main>\n{% extends \"base.html\" %}{% block content %}<h1>Книги</h1>{% endblock %}",
      "expected": "<title>Магазин</title><main><h1>Книги</h1></main>"
     },
     {
      "input": "<title>{% block title %}Магазин{% endblock %}</title>\n{% block title %}Каталог — {{ block.super }}{% endblock %}лишний текст",
      "expected": "<title>Каталог — Магазин</title>"
     },
     {
      "input": "<p>{% block a %}1{% endblock %}{% block b %}2{% endblock %}</p>\n{% block b %}{% endblock %}{% block c %}3{% endblock %}",
      "expected": "<p>1</p>"
     }
    ]
   },
   {
    "q": "Напишите маленький шаблонизатор с циклом for.\n\nВходные данные:\nВ первой строке — шаблон. В нём ровно один цикл {% for имя in список %}…{% empty %}…{% endfor %}, часть с {% empty %} может отсутствовать. Внутри цикла встречаются {{ имя }}, {{ forloop.counter }} и {% if not forloop.last %}…{% endif %}. Вне цикла переменных нет. Во второй строке — элементы списка через пробел или слово «нет», если список пуст.\n\nВыходные данные:\nОдна строка — готовый текст. Текст внутри if not forloop.last выводится для всех элементов, кроме последнего. Если список пуст, вместо цикла выводится часть после {% empty %}, а если её нет — ничего.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\ntemplate, line = input(), input()\nitems = [] if line == \"нет\" else line.split()\nm = re.search(r\"\\{% for (\\w+) in \\w+ %\\}(.*?)\\{% endfor %\\}\", template)\nname = m[1]\nbody, _, empty = m[2].partition(\"{% empty %}\")\n\ndef render(number, item):\n    last = number == len(items)\n    text = re.sub(r\"\\{% if not forloop\\.last %\\}(.*?)\\{% endif %\\}\", \"\" if last else r\"\\1\", body)\n    values = {\"forloop.counter\": str(number), name: item}\n    return re.sub(r\"\\{\\{ ([\\w.]+) \\}\\}\", lambda v: values.get(v[1], \"\"), text)\n\nresult = \"\".join(render(i, x) for i, x in enumerate(items, 1)) if items else empty\nprint(template[:m.start()] + result + template[m.end():])",
    "method": "Сначала отделяем цикл от остального текста, потом его тело — от части empty. Для каждого элемента решаем условие и только затем подставляем значения. Готовый текст вставляем между началом и концом шаблона срезами, чтобы специальные символы в данных ничего не сломали.",
    "tests": [
     {
      "input": "<ul>{% for b in books %}<li>{{ forloop.counter }}. {{ b }}</li>{% empty %}<li>Пусто</li>{% endfor %}</ul>\nВий Нос",
      "expected": "<ul><li>1. Вий</li><li>2. Нос</li></ul>"
     },
     {
      "input": "Жанры: {% for g in genres %}{{ g }}{% if not forloop.last %}, {% endif %}{% empty %}не указаны{% endfor %}.\nроман повесть драма",
      "expected": "Жанры: роман, повесть, драма."
     },
     {
      "input": "Жанры: {% for g in genres %}{{ g }}{% empty %}не указаны{% endfor %}.\nнет",
      "expected": "Жанры: не указаны."
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое контекст в функции render?",
    "o": [
     "Список всех шаблонов подключённых приложений",
     "Словарь с данными, которые увидит шаблон",
     "Папка, в которой лежат файлы шаблонов",
     "Заголовки ответа, которые получит браузер"
    ],
    "a": 1,
    "e": "Ключи словаря становятся именами переменных в шаблоне."
   },
   {
    "q": "Зачем шаблон кладут в books/templates/books/, а не просто в books/templates/?",
    "o": [
     "Чтобы шаблон не был виден посетителям сайта",
     "Чтобы Django быстрее загружал страницу",
     "Чтобы одинаковые имена из разных приложений не мешали друг другу",
     "Без этой папки команда runserver не запустится"
    ],
    "a": 2,
    "e": "Django берёт первый файл с подходящим именем, поэтому имя должно быть уникальным."
   },
   {
    "q": "Как вывести первый элемент списка genres в шаблоне Django?",
    "o": [
     "{{ genres[0] }}",
     "{{ genres(0) }}",
     "{{ genres->0 }}",
     "{{ genres.0 }}"
    ],
    "a": 3,
    "e": "Точка в шаблоне работает и для ключей, и для атрибутов, и для номеров."
   },
   {
    "q": "Что увидит посетитель, если переменной из шаблона нет в контексте?",
    "o": [
     "Страницу с ошибкой 500",
     "Пустое место вместо значения",
     "Слово None на месте значения",
     "Имя этой переменной в скобках"
    ],
    "a": 1,
    "e": "Django выводит пустую строку, поэтому опечатку в имени легко не заметить."
   },
   {
    "q": "Как правильно записан фильтр с параметром?",
    "o": [
     "{{ name|default(\"Гость\") }}",
     "{{ name|default: \"Гость\" }}",
     "{{ name|default:\"Гость\" }}",
     "{{ default:name|\"Гость\" }}"
    ],
    "a": 2,
    "e": "Параметр пишут сразу после двоеточия, без скобок и пробела."
   },
   {
    "q": "Что произойдёт с текстом дочернего шаблона, который написан вне блоков?",
    "o": [
     "Он появится в начале страницы",
     "Он появится в конце страницы",
     "Он не попадёт на страницу",
     "Он заменит весь базовый шаблон"
    ],
    "a": 2,
    "e": "При наследовании из дочернего шаблона берутся только блоки."
   },
   {
    "q": "Для чего служит {{ block.super }}?",
    "o": [
     "Даёт блоку самый высокий приоритет",
     "Вставляет исходный текст блока из базового шаблона",
     "Отключает экранирование внутри блока",
     "Открывает блок только администратору"
    ],
    "a": 1,
    "e": "Так можно дополнить текст родителя, а не заменить его полностью."
   },
   {
    "q": "Почему опасно писать {{ comment|safe }} для комментария посетителя?",
    "o": [
     "Комментарий сохранится в базе данных дважды",
     "Фильтр safe удалит из текста все буквы",
     "Чужой скрипт из комментария выполнится в браузере",
     "Страница станет доступна без пароля"
    ],
    "a": 2,
    "e": "safe снимает экранирование, и возникает уязвимость XSS."
   },
   {
    "q": "Что делает команда collectstatic?",
    "o": [
     "Сжимает базу данных перед копированием",
     "Удаляет неиспользуемые шаблоны проекта",
     "Проверяет стили на ошибки в записи",
     "Собирает статические файлы в папку STATIC_ROOT"
    ],
    "a": 3,
    "e": "Собранную папку на настоящем сайте раздаёт веб-сервер, например Nginx."
   },
   {
    "q": "В файле появилась ошибка Invalid block tag: 'static'. Чего не хватает?",
    "o": [
     "Установленного приложения django.contrib.admin",
     "Строки {% load static %} в этом шаблоне",
     "Файла style.css в папке проекта",
     "Настройки DEBUG = False"
    ],
    "a": 1,
    "e": "Тег static нужно загрузить в каждом шаблоне, где он используется."
   }
  ]
 },
 {
  "id": "dj-1-4",
  "body": "## Модель — это таблица на языке Python\nДо сих пор книги лежали в списке и исчезали бы после перезапуска. Пора хранить их в базе данных. В Django для этого описывают **модель** — класс, по которому Django сам создаст таблицу.\n\nВы знакомы с SQLAlchemy, идея та же:\n- класс модели — таблица;\n- атрибут класса — столбец;\n- объект класса — строка.\n\nОтличие в том, что ORM и миграции здесь встроены, отдельно ставить и настраивать ничего не нужно. Новый проект сразу работает с файлом SQLite. В настройке `DATABASES` его можно заменить на PostgreSQL или MySQL, а код моделей останется прежним.\n\n## Первая модель\nМодели пишут в файле `models.py` приложения:\n```python\nfrom django.db import models\n\n\nclass Book(models.Model):\n    title = models.CharField(max_length=200)\n    price = models.DecimalField(max_digits=8, decimal_places=2)\n    in_stock = models.BooleanField(default=True)\n    created_at = models.DateTimeField(auto_now_add=True)\n```\nИмя класса пишут в **единственном** числе: один объект — одна книга. Обратите внимание на три вещи:\n- столбец `id` мы не писали. Django добавит его сам: это первичный ключ с автоматической нумерацией;\n- таблица будет называться `books_book`: имя приложения и имя модели через подчёркивание;\n- пока создан только класс. Таблицы в базе ещё нет, её создадут миграции.\n\n## Типы полей\nТип поля решает сразу три вопроса: какой столбец создать, как проверить значение и какое поле показать в форме. Самые нужные:\n- `CharField(max_length=200)` — короткий текст, длина обязательна;\n- `TextField()` — длинный текст: описание, статья;\n- `IntegerField()` и `PositiveIntegerField()` — целые числа, второе — от нуля;\n- `DecimalField(max_digits=8, decimal_places=2)` — точное число: всего 8 цифр, из них 2 после запятой;\n- `FloatField()` — приближённое число: вес, температура;\n- `BooleanField(default=True)` — истина или ложь;\n- `DateField()` и `DateTimeField()` — дата; дата и время;\n- `EmailField()`, `URLField()`, `SlugField()` — текст с проверкой вида;\n- `JSONField()` — словарь или список.\n\nДеньги храните только в `DecimalField`. Тип `float` округляет: `0.1 + 0.2` даёт `0.30000000000000004`, и со временем касса не сойдётся.\n\n### Общие параметры полей\n- `default` — значение, если его не указали;\n- `unique=True` — повторы запрещены;\n- `null=True` — в базе можно хранить `NULL`, то есть «неизвестно»;\n- `blank=True` — поле разрешено оставить пустым при проверке и в форме;\n- `choices` — список допустимых вариантов;\n- `auto_now_add=True` — записать время создания, `auto_now=True` — обновлять при каждом сохранении.\n\nПараметры `null` и `blank` часто путают. `null` — про базу данных, `blank` — про проверку. Необязательному числу или дате нужны **оба**. Для текста хватает `blank=True`: пустое значение хранят как пустую строку, чтобы не было двух видов «пусто».\n\nПервым параметром поля можно дать понятное имя: `models.CharField(\"название\", max_length=200)`. Оно появится в админке и формах.\n\n### Осторожно с default\nВ `default` передают значение или функцию **без скобок**. Если написать `default=timezone.now()`, время вычислится один раз, при запуске сервера, и у всех записей будет одинаковым. Правильно — `default=timezone.now`. По той же причине для списка в `JSONField` пишут `default=list`, а не `default=[]`.\n\n### Выбор из вариантов\n```python\nclass Genre(models.TextChoices):\n    NOVEL = \"novel\", \"Роман\"\n    STORY = \"story\", \"Повесть\"\n    POEM = \"poem\", \"Поэма\"\n```\nСлева то, что хранится в базе, справа — надпись для человека. Поле описывают так: `genre = models.CharField(max_length=10, choices=Genre, default=Genre.NOVEL)`. Django сам добавит модели метод `get_genre_display()`, который возвращает надпись.\n\n## Миграции\nКод модели и таблица в базе живут отдельно. Добавили поле в класс — таблица об этом не знает. **Миграция** — это файл с описанием шага: что изменить в базе. Набор миграций — история таблиц, как коммиты в Git. Она хранится в репозитории, поэтому у каждого разработчика и на сервере база получится одинаковой.\n\nРабота всегда состоит из двух команд:\n- `makemigrations` сравнивает модели с прошлыми миграциями и **создаёт файл** с отличиями;\n- `migrate` **выполняет** новые файлы в базе данных.\n\n### makemigrations\n```text\n$ python manage.py makemigrations\nMigrations for 'books':\n  books/migrations/0001_initial.py\n    + Create model Book\n```\nБаза ещё не изменилась. Откройте файл и прочитайте его: там обычный Python с двумя списками. `dependencies` — какие миграции должны выполниться раньше, `operations` — сами действия.\n\nКакой SQL получится, покажет `sqlmigrate`:\n```text\n$ python manage.py sqlmigrate books 0001\nBEGIN;\n--\n-- Create model Book\n--\nCREATE TABLE \"books_book\" (\n  \"id\" integer NOT NULL PRIMARY KEY AUTOINCREMENT,\n  \"title\" varchar(200) NOT NULL,\n  \"price\" decimal NOT NULL,\n  \"in_stock\" bool NOT NULL,\n  \"created_at\" datetime NOT NULL\n);\nCOMMIT;\n```\nМы разбили длинную строку для удобства. Заметьте: значения по умолчанию в таблице нет. Параметр `default` подставляет Django, а не база.\n\n### migrate\n```text\n$ python manage.py migrate\nOperations to perform:\n  Apply all migrations: admin, auth, books, contenttypes, sessions\nRunning migrations:\n  Applying books.0001_initial... OK\n```\nDjango помнит выполненные миграции в таблице `django_migrations`, поэтому повторный запуск ничего не сломает. Список и отметки покажет `python manage.py showmigrations books`:\n```text\nbooks\n [X] 0001_initial\n```\n\n### Добавляем обязательное поле\nДопишем в модель строку `author = models.CharField(max_length=120)` и снова вызовем `makemigrations`. Django задаст вопрос:\n```text\nIt is impossible to add a non-nullable field 'author' to book without specifying a default.\nThis is because the database needs something to populate existing rows.\nPlease select a fix:\n 1) Provide a one-off default now\n 2) Quit and manually define a default value in models.py.\n```\nВ таблице уже есть книги, и Django спрашивает, что записать им в новый столбец. Вариант 1 — ввести разовое значение, например `\"Неизвестен\"` вместе с кавычками. Вариант 2 — выйти и поправить модель: указать `default` или `null=True`.\n\n### Возврат назад\nЧтобы отменить миграцию, назовите ту, **до которой** нужно вернуться:\n```text\n$ python manage.py migrate books 0001\n  Unapplying books.0002_book_author... OK\n```\nСтолбец удалится вместе с данными! Слово `zero` вместо номера отменяет все миграции приложения.\n\n### Правила работы с миграциями\n- Файлы миграций добавляйте в Git вместе с изменением модели.\n- Выполненную у других миграцию не правьте и не удаляйте, создайте новую.\n- Не меняйте таблицы руками: история разойдётся с базой.\n- Давайте понятные имена: `makemigrations books -n book_details`.\n- В CI полезна команда `makemigrations --check`: она завершится ошибкой, если кто-то забыл создать миграцию.\n\nЕсли двое одновременно создали по миграции `0003`, Django сообщит о конфликте. Обычно помогает `makemigrations --merge`: появится миграция, которая объединяет обе ветки.\n\n## Meta: настройки модели\nВнутри модели можно описать класс `Meta`. Он говорит не о столбцах, а о модели в целом. Соберём полную версию:\n```python\nclass Book(models.Model):\n    class Genre(models.TextChoices):\n        NOVEL = \"novel\", \"Роман\"\n        STORY = \"story\", \"Повесть\"\n        POEM = \"poem\", \"Поэма\"\n\n    title = models.CharField(\"название\", max_length=200)\n    author = models.CharField(\"автор\", max_length=120)\n    genre = models.CharField(\"жанр\", max_length=10, choices=Genre, default=Genre.NOVEL)\n    price = models.DecimalField(\"цена\", max_digits=8, decimal_places=2)\n    pages = models.PositiveIntegerField(\"страниц\", null=True, blank=True)\n    in_stock = models.BooleanField(\"в наличии\", default=True)\n    published = models.DateField(\"дата выхода\", null=True, blank=True)\n    created_at = models.DateTimeField(\"добавлена\", auto_now_add=True)\n\n    class Meta:\n        ordering = [\"title\"]\n        verbose_name = \"книга\"\n        verbose_name_plural = \"книги\"\n        constraints = [\n            models.UniqueConstraint(fields=[\"title\", \"author\"], name=\"unique_book\"),\n        ]\n\n    def __str__(self):\n        return f\"{self.title} ({self.author})\"\n```\nЧто здесь настроено:\n- `ordering` — порядок по умолчанию; минус перед именем, `\"-price\"`, означает по убыванию;\n- `verbose_name` и `verbose_name_plural` — название для людей в единственном и множественном числе;\n- `constraints` — ограничения базы: здесь нельзя дважды добавить книгу с тем же названием и автором;\n- `db_table` — своё имя таблицы, нужно редко, например для уже существующей базы.\n\nПосле изменения модели не забудьте `makemigrations` и `migrate`.\n\n## Метод __str__\nМетод `__str__` вы знаете по обычным классам. В Django он особенно важен: его результат показывают админка, формы и консоль. Без него вместо названия вы увидите `Book object (1)`.\n\nПопробуем в консоли. Команда `python manage.py shell` сама импортирует модели:\n```python\n>>> book = Book(title=\"Вий\", author=\"Н. Гоголь\", price=150)\n>>> book.pk is None\nTrue\n>>> book.save()\n>>> book\n<Book: Вий (Н. Гоголь)>\n>>> book.get_genre_display()\n'Роман'\n```\nПока не вызван `save()`, строки в таблице нет и номер `pk` пуст. `pk` — это первичный ключ, у нас то же самое, что `id`.\n\n## Проверка значений\nВажная неожиданность: `save()` **не проверяет** значения по правилам Python. Django отправит в базу и пустое название, и жанр `\"zzz\"`. Остановят его лишь ограничения самой базы, и тогда возникнет `IntegrityError`. Полную проверку запускает метод `full_clean()`:\n```python\n>>> from django.core.exceptions import ValidationError\n>>> bad = Book(title=\"\", author=\"Н. Гоголь\", price=150, genre=\"zzz\")\n>>> try:\n...     bad.full_clean()\n... except ValidationError as error:\n...     print(error.message_dict[\"title\"])\n['Это поле не может быть пустым.']\n```\nФормы и админка вызывают эту проверку сами. Если вы создаёте объекты в своём коде, вызывайте `full_clean()` перед `save()`.\n\n## Типичные ошибки\n- **`no such table: books_book`** — не выполнен `migrate`.\n- **`No changes detected`**, хотя модель написана, — приложение не добавлено в `INSTALLED_APPS` или файл не сохранён.\n- **`no such column`** — поле добавлено, но миграция не создана или не выполнена.\n- **Запятая после поля**: `title = models.CharField(...),` превращает поле в кортеж, и столбца не будет.\n- **Цена во `FloatField`** — копейки потеряются.\n\n> Запомните порядок: изменили models.py — makemigrations — прочитали файл — migrate.\n\n## Итоги\n- Модель — это класс, по которому создаётся таблица.\n- Тип поля задаёт и столбец, и проверку, и вид в форме.\n- `null` — про базу, `blank` — про проверку.\n- `makemigrations` пишет файл, `migrate` меняет базу.\n- `Meta` хранит порядок, названия и ограничения.\n- `__str__` даёт объекту понятный вид, `full_clean()` проверяет значения.",
  "tasks": [
   {
    "q": "Опишите модель автора.\n\nЧто нужно написать:\nКласс «Author» — модель Django с тремя полями. «name» — короткий текст до 100 символов. «birth_year» — целое число от нуля, которое может быть неизвестно: разрешите NULL в базе и пустое значение при проверке. «is_active» — логическое поле, по умолчанию True. Импорты не пишите.",
    "lang": "text",
    "starter": "class Author:\n    name = \"\"\n    birth_year = None\n    is_active = True",
    "solution": "class Author(models.Model):\n    name = models.CharField(max_length=100)\n    birth_year = models.PositiveIntegerField(null=True, blank=True)\n    is_active = models.BooleanField(default=True)",
    "method": "Класс наследует models.Model, иначе Django его не заметит. Для необязательного числа нужны оба параметра: null разрешает NULL в таблице, blank — пустое поле в форме. Запятых после полей нет.",
    "tests": [
     {
      "check": "has(/class\\s+Author\\(\\s*(?:models\\.)?Model\\s*\\)\\s*:/) && has(/^name\\s*=\\s*models\\.CharField\\((?=.*max_length\\s*=\\s*100\\b).*\\)$/m)",
      "label": "Это модель с полем name до 100 символов"
     },
     {
      "check": "has(/^birth_year\\s*=\\s*models\\.Positive(?:Small|Big)?IntegerField\\((?=.*null\\s*=\\s*True)(?=.*blank\\s*=\\s*True).*\\)$/m)",
      "label": "Год — целое от нуля, может быть пустым"
     },
     {
      "check": "has(/^is_active\\s*=\\s*models\\.BooleanField\\(.*default\\s*=\\s*True.*\\)$/m)",
      "label": "is_active по умолчанию True"
     }
    ]
   },
   {
    "q": "Переведите поля модели в столбцы таблицы, как это делает sqlmigrate для SQLite. Типы: CharField — varchar(длина), TextField — text, IntegerField — integer, BooleanField — bool, DateField — date, DecimalField — decimal.\n\nВходные данные:\nВ первой строке — имя приложения и имя модели через пробел, модель с заглавной буквы. Во второй — целое число полей n (от 1 до 20). В каждой из следующих n строк — имя поля и тип через пробел, для CharField после типа указана длина, в конце может стоять слово null.\n\nВыходные данные:\nВ первой строке — «TABLE приложение_модель», всё маленькими буквами. Затем строка «id integer NOT NULL PRIMARY KEY». Затем для каждого поля — «имя тип NULL», если есть слово null, или «имя тип NOT NULL».",
    "lang": "python",
    "starter": "",
    "solution": "TYPES = {\"TextField\": \"text\", \"IntegerField\": \"integer\", \"BooleanField\": \"bool\",\n         \"DateField\": \"date\", \"DecimalField\": \"decimal\"}\n\napp, model = input().split()\nprint(f\"TABLE {app}_{model.lower()}\")\nprint(\"id integer NOT NULL PRIMARY KEY\")\nfor _ in range(int(input())):\n    name, kind, *rest = input().split()\n    column = f\"varchar({rest[0]})\" if kind == \"CharField\" else TYPES[kind]\n    print(name, column, \"NULL\" if \"null\" in rest else \"NOT NULL\")",
    "method": "Остаток строки собираем в список через звёздочку: у CharField там длина, а слово null может быть у любого поля. По умолчанию столбец получается NOT NULL — именно поэтому Django спрашивает о значении для старых строк.",
    "tests": [
     {
      "input": "books Book\n3\ntitle CharField 200\nprice DecimalField\npublished DateField null",
      "expected": "TABLE books_book\nid integer NOT NULL PRIMARY KEY\ntitle varchar(200) NOT NULL\nprice decimal NOT NULL\npublished date NULL"
     },
     {
      "input": "blog Post\n2\nbody TextField\ncode CharField 8 null",
      "expected": "TABLE blog_post\nid integer NOT NULL PRIMARY KEY\nbody text NOT NULL\ncode varchar(8) NULL"
     },
     {
      "input": "shop OrderItem\n1\npaid BooleanField",
      "expected": "TABLE shop_orderitem\nid integer NOT NULL PRIMARY KEY\npaid bool NOT NULL"
     }
    ]
   },
   {
    "q": "Вы изменили модели приложения books. Проведите изменения до базы данных.\n\nЧто нужно написать:\nЧетыре команды manage.py по порядку: создать миграцию только для приложения books с именем book_details; показать SQL миграции 0003 этого приложения; выполнить миграции; показать список миграций приложения books.",
    "lang": "bash",
    "starter": "python manage.py runserver",
    "solution": "python manage.py makemigrations books -n book_details\npython manage.py sqlmigrate books 0003\npython manage.py migrate\npython manage.py showmigrations books",
    "method": "Порядок важен: сначала файл, потом его проверка, и только затем изменение базы. Команда sqlmigrate ничего не выполняет, она лишь печатает SQL. Имя миграции потом поможет понять историю без чтения файлов.",
    "tests": [
     {
      "check": "cmds.some(c => /manage\\.py makemigrations\\b/.test(c.text) && /\\sbooks(\\s|$)/.test(c.text) && /\\s(-n|--name)(\\s+|=)book_details(\\s|$)/.test(c.text))",
      "label": "Создана миграция book_details для books"
     },
     {
      "check": "(() => { const t = cmds.map(c => c.text), a = t.findIndex(x => /manage\\.py sqlmigrate books 0003(_book_details)?$/.test(x)), m = t.findIndex(x => /manage\\.py makemigrations/.test(x)), b = t.findIndex(x => /manage\\.py migrate(\\s+books(\\s+0003(_book_details)?)?)?$/.test(x)); return m >= 0 && m < a && a < b; })()",
      "label": "SQL показан до выполнения миграций"
     },
     {
      "check": "(() => { const t = cmds.map(c => c.text); return /manage\\.py showmigrations books$/.test(t[t.length - 1]) && t.some(x => /manage\\.py migrate\\b/.test(x)); })()",
      "label": "В конце показан список миграций books"
     }
    ]
   },
   {
    "q": "Сравните старую и новую версии модели, как это делает makemigrations.\n\nВходные данные:\nДве строки: поля старой модели и поля новой. Поля записаны через пробел в виде «имя:описание», например title:char200. Если полей нет, строка равна слову «нет».\n\nВыходные данные:\nСначала удалённые поля — «- Remove field имя», затем добавленные — «+ Add field имя», затем изменённые — «~ Alter field имя». Внутри каждой группы поля идут по алфавиту. Если отличий нет — «No changes detected».",
    "lang": "python",
    "starter": "",
    "solution": "def read():\n    line = input()\n    return {} if line == \"нет\" else dict(f.split(\":\") for f in line.split())\n\nold, new = read(), read()\nlines = [f\"- Remove field {n}\" for n in sorted(old.keys() - new.keys())]\nlines += [f\"+ Add field {n}\" for n in sorted(new.keys() - old.keys())]\nlines += [f\"~ Alter field {n}\" for n in sorted(old.keys() & new.keys()) if old[n] != new[n]]\nprint(\"\\n\".join(lines) if lines else \"No changes detected\")",
    "method": "Ключи словарей ведут себя как множества: разность даёт удалённые и новые поля, пересечение — общие. Заметьте, что переименование выглядит как удаление и добавление. Поэтому настоящий Django в таком случае спрашивает, не переименовали ли вы поле: иначе данные столбца пропали бы.",
    "tests": [
     {
      "input": "title:char200 price:float\ntitle:char200 price:decimal author:char120",
      "expected": "+ Add field author\n~ Alter field price"
     },
     {
      "input": "name:char50 age:int\ntitle:char50 age:int",
      "expected": "- Remove field name\n+ Add field title"
     },
     {
      "input": "title:char200\ntitle:char200",
      "expected": "No changes detected"
     }
    ]
   },
   {
    "q": "Найдите порядок выполнения миграций. Миграцию можно выполнить, только когда выполнены все, от которых она зависит. Если готовы сразу несколько, первой идёт та, чьё имя раньше по алфавиту.\n\nВходные данные:\nВ первой строке — целое число миграций n (от 1 до 50). В каждой из следующих n строк — имя миграции и имена тех, от которых она зависит, через пробел (зависимостей может не быть). Все зависимости есть в списке.\n\nВыходные данные:\nИмена миграций в порядке выполнения, по одному на строке. Если выполнить все нельзя из-за круговой зависимости, после выполненных выведите строку «круговая зависимость».",
    "lang": "python",
    "starter": "",
    "solution": "waiting = {}\nfor _ in range(int(input())):\n    name, *needs = input().split()\n    waiting[name] = set(needs)\ndone = set()\nwhile waiting:\n    ready = [name for name, needs in waiting.items() if needs <= done]\n    if not ready:\n        print(\"круговая зависимость\")\n        break\n    name = min(ready)\n    print(name)\n    done.add(name)\n    del waiting[name]",
    "method": "На каждом шаге берём готовые миграции и выбираем первую по алфавиту. Знак <= для множеств означает «все элементы слева есть справа». Список dependencies в файле миграции нужен именно для такого расчёта.",
    "tests": [
     {
      "input": "4\nbooks.0002 books.0001\nbooks.0001\norders.0001 books.0002 auth.0001\nauth.0001",
      "expected": "auth.0001\nbooks.0001\nbooks.0002\norders.0001"
     },
     {
      "input": "3\na.0001 b.0001\nb.0001 a.0001\nc.0001",
      "expected": "c.0001\nкруговая зависимость"
     },
     {
      "input": "1\nblog.0001",
      "expected": "blog.0001"
     }
    ]
   },
   {
    "q": "Напишите класс «Book», объект которого понятно выглядит при печати и умеет показывать жанр для человека.\n\nВходные данные:\nВ первой строке — варианты жанра через точку с запятой в виде «код=Надпись», например novel=Роман;story=Повесть. Во второй — целое число книг n (от 1 до 20). В каждой из следующих n строк — название, автор и код жанра через точку с запятой.\n\nВыходные данные:\nДля каждой книги — строка «Название (Автор) — Надпись». Название с автором даёт метод __str__, надпись — метод get_genre_display. Если кода нет среди вариантов, вместо надписи выводится сам код.",
    "lang": "python",
    "starter": "class Book:\n    def __init__(self, title, author, genre):\n        self.title = title\n        self.author = author\n        self.genre = genre\n\nchoices = dict(item.split(\"=\") for item in input().split(\";\"))\nfor _ in range(int(input())):\n    book = Book(*input().split(\";\"))\n    print(book)",
    "solution": "class Book:\n    def __init__(self, title, author, genre):\n        self.title = title\n        self.author = author\n        self.genre = genre\n\n    def __str__(self):\n        return f\"{self.title} ({self.author})\"\n\n    def get_genre_display(self):\n        return choices.get(self.genre, self.genre)\n\nchoices = dict(item.split(\"=\") for item in input().split(\";\"))\nfor _ in range(int(input())):\n    book = Book(*input().split(\";\"))\n    print(f\"{book} — {book.get_genre_display()}\")",
    "method": "f-строка сама вызывает __str__, как это делают админка и формы. В базе хранится короткий код, а надпись находится при показе, поэтому её можно переименовать, не меняя данные. Для неизвестного кода Django тоже возвращает само значение.",
    "tests": [
     {
      "input": "novel=Роман;story=Повесть\n2\nВий;Гоголь;story\nИдиот;Достоевский;novel",
      "expected": "Вий (Гоголь) — Повесть\nИдиот (Достоевский) — Роман"
     },
     {
      "input": "poem=Поэма\n1\nНос;Гоголь;story",
      "expected": "Нос (Гоголь) — story"
     },
     {
      "input": "a=Роман;b=Поэма\n1\nМцыри;Лермонтов;b",
      "expected": "Мцыри (Лермонтов) — Поэма"
     }
    ]
   },
   {
    "q": "Сделайте на SQL то, что делает миграция с новым обязательным полем: добавьте столбец и заполните старые строки.\n\nТаблицы:\nbooks_book — книги: id (целое число), title (текст), price (целое число, рубли).\n\nВыходные данные:\nДобавьте в таблицу столбец shelf (текст, NOT NULL, значение по умолчанию «общая»). Затем книгам дороже 1000 рублей запишите в shelf значение «дорогая». Последним запросом выведите id, title, shelf в порядке возрастания id.",
    "lang": "sql",
    "starter": "SELECT id, title FROM books_book ORDER BY id;",
    "solution": "ALTER TABLE books_book ADD COLUMN shelf varchar(20) NOT NULL DEFAULT 'общая';\nUPDATE books_book SET shelf = 'дорогая' WHERE price > 1000;\nSELECT id, title, shelf FROM books_book ORDER BY id;",
    "method": "Без DEFAULT база отказалась бы добавить столбец NOT NULL: ей нечего записать в готовые строки. Об этом и спрашивает makemigrations. Второй шаг меняет уже данные, в Django такие действия оформляют отдельной миграцией данных.",
    "tests": [
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title varchar(200) NOT NULL, price integer NOT NULL);\nINSERT INTO books_book VALUES (1, 'Вий', 150), (2, 'Атлас мира', 2500);",
      "expected": "1|Вий|общая\n2|Атлас мира|дорогая"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title varchar(200) NOT NULL, price integer NOT NULL);\nINSERT INTO books_book VALUES (5, 'Нос', 1000), (3, 'Идиот', 1001);",
      "expected": "3|Идиот|дорогая\n5|Нос|общая"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title varchar(200) NOT NULL, price integer NOT NULL);\nINSERT INTO books_book VALUES (1, 'Мцыри', 90);",
      "expected": "1|Мцыри|общая"
     }
    ]
   },
   {
    "q": "Допишите модель заказа: её настройки и вид при печати.\n\nЧто нужно написать:\nКласс «Order» с полем number (поле уже есть в начальном коде). Добавьте внутренний класс Meta: порядок по умолчанию — по убыванию поля number, название в единственном числе «заказ», во множественном — «заказы». Добавьте метод __str__, который возвращает строку «Заказ №» и номер.",
    "lang": "text",
    "starter": "class Order(models.Model):\n    number = models.PositiveIntegerField(unique=True)",
    "solution": "class Order(models.Model):\n    number = models.PositiveIntegerField(unique=True)\n\n    class Meta:\n        ordering = [\"-number\"]\n        verbose_name = \"заказ\"\n        verbose_name_plural = \"заказы\"\n\n    def __str__(self):\n        return f\"Заказ №{self.number}\"",
    "method": "Класс Meta вложен в модель, поэтому у него такой же отступ, как у полей. Минус в ordering задаёт обратный порядок. Без verbose_name_plural админка показала бы «заказs»: Django просто дописывает английскую s.",
    "tests": [
     {
      "check": "/^[ \\t]+class\\s+Meta(?:\\(\\s*\\))?\\s*:\\s*$/m.test(code) && has(/^ordering\\s*=\\s*[\\[(]\\s*([\"'])-number\\1\\s*,?\\s*[\\])]$/m)",
      "label": "Порядок — по убыванию номера"
     },
     {
      "check": "has(/^verbose_name\\s*=\\s*([\"'])заказ\\1$/mi) && has(/^verbose_name_plural\\s*=\\s*([\"'])заказы\\1$/mi)",
      "label": "Названия заданы в обоих числах"
     },
     {
      "check": "/^[ \\t]+def\\s+__str__\\(\\s*self\\s*\\)[^\\n]*:\\s*\\n\\s*return\\s+/m.test(code) && has(/return\\s+(?:f([\"'])Заказ №\\s?\\{\\s*self\\.number\\s*\\}\\1|([\"'])Заказ №\\s?\\2\\s*\\+\\s*str\\(\\s*self\\.number\\s*\\)|([\"'])Заказ №\\s?\\{\\}\\3\\.format\\(\\s*self\\.number\\s*\\)|([\"'])Заказ №\\s?%[sd]\\4\\s*%\\s*self\\.number)/)",
      "label": "Метод __str__ возвращает номер заказа"
     }
    ]
   },
   {
    "q": "Определите, что сделает команда migrate. Миграции одного приложения идут по порядку, первые k из них уже выполнены.\n\nВходные данные:\nВ первой строке — имена миграций через пробел, например 0001_initial 0002_author. Во второй — целое число k. В третьей — цель: слово «все», слово zero или начало имени миграции, например 0002.\n\nВыходные данные:\nДействия по порядку: «Applying имя» для выполнения или «Unapplying имя» для отмены. Отмена идёт с последней миграции к первой. Цель-миграция должна оказаться выполненной. Если делать нечего — «No migrations to apply.». Если цель не найдена — «нет такой миграции».",
    "lang": "python",
    "starter": "",
    "solution": "names = input().split()\ndone = int(input())\ntarget = input()\nif target == \"все\":\n    need = len(names)\nelif target == \"zero\":\n    need = 0\nelse:\n    need = next((i for i, n in enumerate(names, 1) if n.startswith(target)), None)\nif need is None:\n    print(\"нет такой миграции\")\nelif need > done:\n    for name in names[done:need]:\n        print(\"Applying\", name)\nelif need < done:\n    for name in reversed(names[need:done]):\n        print(\"Unapplying\", name)\nelse:\n    print(\"No migrations to apply.\")",
    "method": "Превращаем любую цель в число миграций, которые должны быть выполнены. Остаётся сравнить его с текущим. Отмена всегда идёт в обратном порядке, ведь поздние миграции опираются на ранние.",
    "tests": [
     {
      "input": "0001_initial 0002_author 0003_genre\n1\nвсе",
      "expected": "Applying 0002_author\nApplying 0003_genre"
     },
     {
      "input": "0001_initial 0002_author 0003_genre\n3\n0001",
      "expected": "Unapplying 0003_genre\nUnapplying 0002_author"
     },
     {
      "input": "0001_initial 0002_author\n2\n0002",
      "expected": "No migrations to apply."
     }
    ]
   },
   {
    "q": "Напишите проверку полей, похожую на full_clean. Для каждого поля заданы правила.\n\nВходные данные:\nВ первой строке — целое число полей n (от 1 до 10). В каждой из следующих n строк — имя поля и правила через пробел. Правила: max=k — не длиннее k символов; blank — может быть пустым; choices=a,b,c — значение только из списка; int — целое неотрицательное число. Затем целое число m (от 0 до 10) и m строк «имя=значение».\n\nВыходные данные:\nДля каждого поля с ошибкой, в порядке полей, — строка «имя: сообщение», только первая найденная ошибка. Порядок проверок: «обязательное поле» (пусто или не задано, а правила blank нет); «нужно целое число»; «слишком длинно»; «нет среди вариантов». Пустое значение с правилом blank дальше не проверяется. Если ошибок нет — «ок».",
    "lang": "python",
    "starter": "",
    "solution": "fields = {}\nfor _ in range(int(input())):\n    name, *rules = input().split()\n    fields[name] = dict(r.partition(\"=\")[::2] for r in rules)\ndata = dict(input().split(\"=\", 1) for _ in range(int(input())))\n\ndef check(value, rules):\n    if value == \"\":\n        return None if \"blank\" in rules else \"обязательное поле\"\n    if \"int\" in rules and not (value.isascii() and value.isdigit()):\n        return \"нужно целое число\"\n    if \"max\" in rules and len(value) > int(rules[\"max\"]):\n        return \"слишком длинно\"\n    if \"choices\" in rules and value not in rules[\"choices\"].split(\",\"):\n        return \"нет среди вариантов\"\n    return None\n\nerrors = {name: check(data.get(name, \"\"), rules) for name, rules in fields.items()}\nerrors = {name: text for name, text in errors.items() if text}\nfor name, text in errors.items():\n    print(f\"{name}: {text}\")\nif not errors:\n    print(\"ок\")",
    "method": "Функция проверяет одно значение и ничего не знает о вводе, поэтому её легко дополнять новыми правилами. Срез [::2] берёт из тройки partition первую и последнюю части: имя правила и его параметр. Ошибки собираем по всем полям сразу, чтобы человек исправил их за один раз.",
    "tests": [
     {
      "input": "3\ntitle max=5\ngenre choices=novel,story\npages int blank\n3\ntitle=Мастер\ngenre=zzz\npages=",
      "expected": "title: слишком длинно\ngenre: нет среди вариантов"
     },
     {
      "input": "2\ntitle max=10\npages int\n1\npages=-5",
      "expected": "title: обязательное поле\npages: нужно целое число"
     },
     {
      "input": "2\ntitle max=10\npages int blank\n2\ntitle=Вий\npages=96",
      "expected": "ок"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем модель Django является для базы данных?",
    "o": [
     "Описанием таблицы в виде класса Python",
     "Резервной копией всей базы данных",
     "Паролем для подключения к серверу",
     "Готовой страницей для просмотра таблицы"
    ],
    "a": 0,
    "e": "Атрибуты модели становятся столбцами, а объекты — строками."
   },
   {
    "q": "Что делает команда makemigrations?",
    "o": [
     "Создаёт файл с описанием изменений моделей",
     "Сразу меняет таблицы в базе данных",
     "Копирует данные на другой сервер",
     "Удаляет все прошлые миграции"
    ],
    "a": 0,
    "e": "Базу меняет следующая команда — migrate."
   },
   {
    "q": "Какое поле выбрать для цены товара?",
    "o": [
     "FloatField, потому что он занимает меньше места",
     "CharField, потому что цену только показывают",
     "BooleanField, потому что цена либо есть, либо нет",
     "DecimalField, потому что он хранит точное число"
    ],
    "a": 3,
    "e": "float хранит приближённое значение, и в расчётах теряются копейки."
   },
   {
    "q": "Чем blank отличается от null?",
    "o": [
     "blank — только для чисел, null — только для текста",
     "blank — для старых версий Django, null — для новых",
     "blank — про проверку значения, null — про столбец в базе",
     "Это два имени одного и того же параметра"
    ],
    "a": 2,
    "e": "Необязательной дате или числу обычно нужны оба параметра."
   },
   {
    "q": "Как будет называться таблица модели Book в приложении books?",
    "o": [
     "Book",
     "books_book",
     "book_books",
     "table_book"
    ],
    "a": 1,
    "e": "Django соединяет имя приложения и имя модели маленькими буквами."
   },
   {
    "q": "Почему Django спрашивает о значении при добавлении обязательного поля?",
    "o": [
     "Нужно заполнить новый столбец у существующих строк",
     "Нужно выбрать пароль для новой таблицы",
     "Без значения нельзя сохранить файл models.py",
     "Он проверяет, что команду запустил человек"
    ],
    "a": 0,
    "e": "Столбец NOT NULL не может остаться пустым в уже сохранённых записях."
   },
   {
    "q": "Что случится с данными столбца при отмене миграции, которая его добавила?",
    "o": [
     "Они удалятся вместе со столбцом",
     "Они перейдут в соседний столбец",
     "Они сохранятся в файле миграции",
     "Они останутся, но станут скрытыми"
    ],
    "a": 0,
    "e": "Отмена удаляет столбец, поэтому перед ней делают резервную копию."
   },
   {
    "q": "Что означает ordering = [\"-price\"] в классе Meta?",
    "o": [
     "По умолчанию сначала идут самые дорогие",
     "По умолчанию сначала идут самые дешёвые",
     "Поле price исключается из результатов",
     "Цена хранится как отрицательное число"
    ],
    "a": 0,
    "e": "Минус перед именем поля задаёт порядок по убыванию."
   },
   {
    "q": "Проверит ли метод save(), что жанр есть среди choices?",
    "o": [
     "Да, и выбросит ValidationError сам",
     "Да, но только в базе данных PostgreSQL",
     "Нет, проверить choices в Django невозможно",
     "Нет, для проверки вызывают full_clean()"
    ],
    "a": 3,
    "e": "Формы и админка вызывают проверку сами, а в своём коде её нужно вызвать явно."
   },
   {
    "q": "Почему default=timezone.now() в модели — ошибка?",
    "o": [
     "Время вычислится один раз, при запуске программы",
     "Функция timezone.now не существует в Django",
     "В параметр default можно передать только число",
     "Поле с параметром default нельзя сохранить"
    ],
    "a": 0,
    "e": "Нужно передать саму функцию без скобок, тогда Django вызовет её для каждой записи."
   }
  ]
 }
]);
