// FastAPI: что такое API, параметры пути и запроса, FastAPI часть 1 и часть 2.
addLessons("fastapi", [
  {
    id: "fa-1",
    body: `## Что такое API
**API** (Application Programming Interface, программный интерфейс приложения) — это договорённость о том, как одна программа может пользоваться возможностями другой. Вы уже пользовались API, даже не задумываясь: когда вызываете \`len(s)\` или \`json.dumps(d)\`, вы обращаетесь к API стандартной библиотеки Python — знаете имя функции, какие аргументы она принимает и что возвращает, но не обязаны знать, как она устроена внутри.

**Веб-API** — то же самое, только программы общаются по сети. Одна программа (клиент) отправляет **HTTP-запрос** на адрес вроде \`https://shop.example/api/products/42\`, а другая (сервер) возвращает **ответ** — чаще всего данные в формате **JSON**. Клиентом может быть что угодно: сайт в браузере, мобильное приложение, другой сервер, скрипт на Python или даже холодильник с Wi-Fi.

Почему это важно:
- **разделение ответственности** — фронтенд (интерфейс) и бэкенд (данные и логика) разрабатываются отдельно и общаются только через API;
- **переиспользование** — один и тот же API обслуживает сайт, приложение для iOS, Android и партнёрские сервисы;
- **интеграции** — платёжные системы, карты, погода, нейросети доступны вам именно через веб-API.

## Клиент, сервер и HTTP
**HTTP** (HyperText Transfer Protocol) — текстовый протокол, по которому клиент и сервер обмениваются сообщениями. Работает он по схеме «запрос — ответ»: клиент всегда начинает разговор, сервер всегда отвечает ровно одним ответом.

### Из чего состоит запрос
HTTP-запрос — это обычный текст. Упрощённо он выглядит так:

\`\`\`text
GET /users/5?fields=name HTTP/1.1
Host: api.example.com
Accept: application/json
User-Agent: python-requests/2.32
\`\`\`

- **стартовая строка**: метод (\`GET\`), путь (\`/users/5\`), строка запроса (\`?fields=name\`) и версия протокола;
- **заголовки** — пары «Имя: значение» с дополнительной информацией (кто клиент, какой формат он ждёт, токен авторизации);
- **тело** (необязательно) — данные, которые клиент отправляет серверу, например JSON с новым пользователем. У \`GET\`-запросов тела обычно нет.

Стартовую строку легко разобрать обычным Python:

\`\`\`python
line = "GET /users/5 HTTP/1.1"
method, path, version = line.split()
print(method)   # GET
print(path)     # /users/5
print(version)  # HTTP/1.1
\`\`\`

### Из чего состоит ответ
\`\`\`text
HTTP/1.1 200 OK
Content-Type: application/json
Content-Length: 27

{"id": 5, "name": "Анна"}
\`\`\`

Ответ содержит **код состояния** (status code) с коротким текстом, заголовки и тело. Тип содержимого сервер сообщает заголовком \`Content-Type\`; для JSON это \`application/json\`.

### URL: адрес ресурса
Полный адрес выглядит так: \`http://127.0.0.1:8000/items/3?q=book\`. В нём:
- \`http\` — схема (протокол);
- \`127.0.0.1\` — хост (здесь — ваш собственный компьютер, его также называют \`localhost\`);
- \`8000\` — порт, на котором слушает сервер;
- \`/items/3\` — путь к ресурсу;
- \`q=book\` — параметры запроса (query string) после знака \`?\`.

В стандартной библиотеке есть модуль \`urllib.parse\`, который умеет разбирать адреса:

\`\`\`python
from urllib.parse import urlsplit

u = urlsplit("http://127.0.0.1:8000/items/3?q=book")
print(u.scheme)    # http
print(u.hostname)  # 127.0.0.1
print(u.port)      # 8000
print(u.path)      # /items/3
print(u.query)     # q=book
\`\`\`

## HTTP-методы и REST
Метод говорит серверу, **что** клиент хочет сделать с ресурсом. Основные методы:
- \`GET\` — получить данные (ничего не меняет на сервере);
- \`POST\` — создать новый ресурс;
- \`PUT\` — полностью заменить ресурс;
- \`PATCH\` — частично изменить ресурс;
- \`DELETE\` — удалить ресурс.

Эти пять операций хорошо ложатся на идею **CRUD** (Create, Read, Update, Delete). Стиль проектирования API, в котором адрес обозначает ресурс (существительное), а метод — действие (глагол), называют **REST**. Сравните:

\`\`\`text
Плохо (глагол в адресе):        Хорошо (REST):
GET  /getUsers                  GET    /users
POST /createUser                POST   /users
POST /deleteUser?id=5           DELETE /users/5
GET  /getUserById?id=5          GET    /users/5
\`\`\`

> Совет: называйте ресурсы существительными во множественном числе — /users, /orders, /products. Действие задаёт метод, а не адрес.

Важное свойство: \`GET\`, \`PUT\` и \`DELETE\` **идемпотентны** — повторный одинаковый запрос не меняет результат (дважды удалить пользователя 5 — то же, что удалить один раз). \`POST\` не идемпотентен: два одинаковых \`POST /orders\` создадут два заказа.

## Коды состояния
Код ответа — трёхзначное число, по первой цифре которого сразу понятен класс результата:
- \`1xx\` — информационные (редко встречаются в API);
- \`2xx\` — успех: \`200 OK\`, \`201 Created\` (создано), \`204 No Content\` (успех без тела);
- \`3xx\` — перенаправление: \`301\`, \`307\`;
- \`4xx\` — ошибка клиента: \`400 Bad Request\`, \`401 Unauthorized\`, \`403 Forbidden\`, \`404 Not Found\`, \`405 Method Not Allowed\`, \`422 Unprocessable Entity\` (данные не прошли проверку);
- \`5xx\` — ошибка сервера: \`500 Internal Server Error\`, \`503 Service Unavailable\`.

В Python все коды описаны в модуле \`http\`:

\`\`\`python
from http import HTTPStatus

print(HTTPStatus.NOT_FOUND.value)    # 404
print(HTTPStatus(201).phrase)        # Created
print(int(HTTPStatus.OK))            # 200
\`\`\`

Типичная ошибка новичков — всегда отвечать \`200\`, а ошибку класть в тело (\`{"error": "not found"}\`). Клиенты, прокси и браузеры ориентируются именно на код — используйте правильные коды.

## JSON — язык общения API
**JSON** (JavaScript Object Notation) — текстовый формат данных. Он очень похож на словари и списки Python:

\`\`\`text
{"id": 5, "name": "Анна", "active": true, "tags": ["admin", "dev"], "manager": null}
\`\`\`

Соответствие типов: объект JSON ↔ \`dict\`, массив ↔ \`list\`, строка ↔ \`str\`, число ↔ \`int\`/\`float\`, \`true\`/\`false\` ↔ \`True\`/\`False\`, \`null\` ↔ \`None\`. Ключи объекта в JSON — **всегда строки** в двойных кавычках.

Модуль \`json\` переводит данные туда и обратно:

\`\`\`python
import json

user = {"id": 5, "name": "Анна", "active": True, "manager": None}
text = json.dumps(user, ensure_ascii=False)
print(text)          # {"id": 5, "name": "Анна", "active": true, "manager": null}

data = json.loads('{"price": 9.5, "tags": ["a", "b"]}')
print(data["tags"])  # ['a', 'b']
print(type(data))    # <class 'dict'>
\`\`\`

Параметр \`ensure_ascii=False\` оставляет русские буквы как есть (иначе они превратятся в \`\\u0410\`-последовательности). Если строка не является корректным JSON, \`json.loads\` выбрасывает \`json.JSONDecodeError\` — именно так сервер понимает, что клиент прислал «битые» данные. Частые ошибки: одинарные кавычки (\`{'a': 1}\` — не JSON), запятая после последнего элемента, \`True\` вместо \`true\`.

## Что такое FastAPI
**FastAPI** — современный веб-фреймворк на Python для создания API. Фреймворк берёт на себя рутину: принимает HTTP-запросы, разбирает адрес и параметры, проверяет данные, превращает ваши словари в JSON и формирует правильные ответы. Вам остаётся написать обычные функции Python.

Чем FastAPI выделяется:
- **аннотации типов** — вы пишете \`item_id: int\`, и FastAPI сам преобразует и проверит параметр, а при ошибке вернёт понятный ответ \`422\`;
- **автоматическая документация** — по вашему коду строится интерактивная страница \`/docs\`;
- **скорость** — один из самых быстрых фреймворков на Python благодаря асинхронной основе;
- **асинхронность** — функции можно объявлять как \`async def\`;
- **меньше кода и ошибок** — проверка данных описывается типами, а не десятками \`if\`.

Под капотом FastAPI опирается на две библиотеки: **Starlette** (работа с HTTP, маршрутизация) и **Pydantic** (проверка и преобразование данных). Само приложение — это **ASGI**-приложение; чтобы оно принимало запросы из сети, его запускает отдельная программа-сервер, обычно **Uvicorn**.

## Установка
FastAPI — сторонний пакет, его ставят через \`pip\`. Хорошая привычка — отдельное виртуальное окружение для каждого проекта:

\`\`\`bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\\Scripts\\activate
pip install "fastapi[standard]"
\`\`\`

Вариант \`[standard]\` сразу ставит Uvicorn и консольную команду \`fastapi\`. Кавычки вокруг имени нужны, чтобы оболочка не пыталась интерпретировать квадратные скобки.

> Совет: в этом курсе браузерная песочница работает без интернета и без FastAPI, поэтому задачи с автопроверкой моделируют механику API на чистом Python. Код с FastAPI запускайте на своём компьютере.

## Первое приложение
Создайте файл \`main.py\`:

\`\`\`python
from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def read_root():
    return {"message": "Привет, FastAPI!"}

@app.get("/hello/{name}")
def say_hello(name: str):
    return {"message": f"Привет, {name}!"}
\`\`\`

Разберём построчно:
- \`app = FastAPI()\` — создаём объект приложения; именно его будет запускать сервер;
- \`@app.get("/")\` — **декоратор операции пути**: он регистрирует функцию как обработчик запросов \`GET\` на адрес \`/\`. Для других методов есть \`@app.post\`, \`@app.put\`, \`@app.patch\`, \`@app.delete\`;
- функция возвращает обычный словарь — FastAPI сам превратит его в JSON и добавит заголовок \`Content-Type: application/json\` и код \`200\`;
- \`{name}\` в адресе — параметр пути: его значение попадает в аргумент функции с тем же именем.

### Запуск
\`\`\`bash
fastapi dev main.py
# или напрямую через Uvicorn:
uvicorn main:app --reload
\`\`\`

\`main:app\` означает «в модуле \`main\` взять объект \`app\`». Флаг \`--reload\` (и режим \`dev\`) перезапускает сервер при каждом изменении кода — удобно при разработке, но не в продакшене. Откройте в браузере \`http://127.0.0.1:8000/\` — увидите \`{"message":"Привет, FastAPI!"}\`, а по адресу \`http://127.0.0.1:8000/hello/Оля\` — приветствие Оле.

Для запроса на несуществующий адрес FastAPI сам вернёт \`404\` с телом \`{"detail": "Not Found"}\`, а для существующего адреса с неподходящим методом — \`405\` и \`{"detail": "Method Not Allowed"}\`.

## Как работает декоратор маршрута
Декоратор — это функция, которая принимает другую функцию и что-то с ней делает. \`@app.get("/")\` просто **запоминает** вашу функцию в таблице маршрутов приложения. Упрощённая модель на чистом Python:

\`\`\`python
import json

routes = {}

def get(path):
    def decorator(func):
        routes[("GET", path)] = func
        return func
    return decorator

@get("/")
def root():
    return {"message": "hi"}

def handle(method, path):
    func = routes.get((method, path))
    if func is None:
        return 404, {"detail": "Not Found"}
    return 200, func()

print(handle("GET", "/"))       # (200, {'message': 'hi'})
print(handle("GET", "/nope"))   # (404, {'detail': 'Not Found'})
print(json.dumps(handle("GET", "/")[1]))  # {"message": "hi"}
\`\`\`

Именно так, только гораздо аккуратнее, устроена маршрутизация в FastAPI: при запросе фреймворк ищет подходящую пару «метод + путь», вызывает функцию, а результат сериализует в JSON.

## def или async def
Обработчик можно объявить двумя способами:

\`\`\`python
@app.get("/sync")
def sync_handler():
    return {"kind": "sync"}

@app.get("/async")
async def async_handler():
    return {"kind": "async"}
\`\`\`

\`async def\` нужен, когда внутри вы используете \`await\` — например, асинхронный HTTP-клиент или асинхронный драйвер базы данных. Обычные \`def\`-функции FastAPI запускает в отдельном пуле потоков, поэтому они тоже не блокируют сервер. Правило для начала: если не знаете, что такое \`await\`, пишите обычный \`def\` — это безопасно. Ошибка, которой стоит избегать: вызывать медленный блокирующий код (например, \`time.sleep\` или синхронный запрос к базе) внутри \`async def\` — это остановит весь сервер.

## Автоматическая документация
Запустив приложение, откройте:
- \`http://127.0.0.1:8000/docs\` — **Swagger UI**: список всех эндпоинтов, их параметров и ответов; кнопка «Try it out» отправляет настоящий запрос прямо из браузера;
- \`http://127.0.0.1:8000/redoc\` — **ReDoc**: та же информация в виде аккуратной справочной страницы;
- \`http://127.0.0.1:8000/openapi.json\` — машиночитаемое описание API в формате **OpenAPI**, из которого строятся обе страницы и по которому можно сгенерировать клиентов для других языков.

Документацию можно обогатить: \`FastAPI(title="Магазин", version="1.0")\` задаёт заголовок, а строка документации функции становится описанием эндпоинта.

## Типичные ошибки и советы
- Забыли создать \`app\` или назвали его иначе — команда \`uvicorn main:app\` не найдёт приложение. Имя после двоеточия должно совпадать с переменной.
- Два обработчика на одну и ту же пару «метод + путь» — сработает тот, что зарегистрирован первым; второй будет «мёртвым кодом».
- Возвращаете объект, который нельзя превратить в JSON (например, открытый файл), — получите ошибку сервера \`500\`.
- Файл назвали \`fastapi.py\` — тогда \`from fastapi import FastAPI\` импортирует ваш же файл. Не называйте свои модули именами библиотек.
- Порт уже занят другим процессом — запустите на другом: \`uvicorn main:app --port 8001\`.

> Совет: держите /docs открытым во время разработки — это самый быстрый способ проверить, что эндпоинт работает и принимает именно те параметры, которые вы задумали.`,
    tasks: [
      {
        "q": "Дана стартовая строка HTTP-запроса, например «GET /users/5 HTTP/1.1». Выведите в первой строке метод, во второй — путь, в третьей — версию протокола.\n\nПример ввода:\nGET /users/5 HTTP/1.1\nПример вывода:\nGET\n/users/5\nHTTP/1.1",
        "lang": "python",
        "solution": "method, path, version = input().split()\nprint(method)\nprint(path)\nprint(version)",
        "method": "Стартовая строка состоит из трёх частей, разделённых пробелами, поэтому достаточно split() и распаковки в три переменные. Так же поступает и настоящий веб-сервер, прежде чем решить, какой обработчик вызвать.",
        "tests": [
          {
            "input": "GET /users/5 HTTP/1.1",
            "expected": "GET\n/users/5\nHTTP/1.1"
          },
          {
            "input": "POST /orders HTTP/1.1",
            "expected": "POST\n/orders\nHTTP/1.1"
          },
          {
            "input": "DELETE /items/42 HTTP/2",
            "expected": "DELETE\n/items/42\nHTTP/2"
          }
        ]
      },
      {
        "q": "Сопоставьте HTTP-метод с операцией CRUD. На вход подаётся метод (регистр может быть любым). Выведите: GET → «чтение», POST → «создание», PUT и PATCH → «изменение», DELETE → «удаление». Для любого другого метода выведите «неизвестный метод».\n\nПример ввода: post\nПример вывода: создание",
        "lang": "python",
        "solution": "method = input().strip().upper()\nactions = {\n    \"GET\": \"чтение\",\n    \"POST\": \"создание\",\n    \"PUT\": \"изменение\",\n    \"PATCH\": \"изменение\",\n    \"DELETE\": \"удаление\",\n}\nprint(actions.get(method, \"неизвестный метод\"))",
        "method": "Методы в HTTP пишутся заглавными буквами, поэтому сначала приводим ввод к верхнему регистру через upper(). Таблица соответствий удобнее цепочки if: метод .get(key, default) сразу возвращает значение по умолчанию для неизвестного метода.",
        "tests": [
          {
            "input": "post",
            "expected": "создание"
          },
          {
            "input": "PATCH",
            "expected": "изменение"
          },
          {
            "input": "TRACE",
            "expected": "неизвестный метод"
          }
        ]
      },
      {
        "q": "Дан код состояния HTTP (целое число от 100 до 599). Выведите его класс: 1xx — «информация», 2xx — «успех», 3xx — «перенаправление», 4xx — «ошибка клиента», 5xx — «ошибка сервера».\n\nПример ввода: 404\nПример вывода: ошибка клиента",
        "lang": "python",
        "solution": "code = int(input())\nclasses = {1: \"информация\", 2: \"успех\", 3: \"перенаправление\",\n           4: \"ошибка клиента\", 5: \"ошибка сервера\"}\nprint(classes[code // 100])",
        "method": "Класс кода определяется первой цифрой. Целочисленное деление code // 100 даёт именно её (404 // 100 == 4), а дальше — поиск в словаре. Это тот же приём, которым клиенты API решают, успешен ли запрос.",
        "tests": [
          {
            "input": "404",
            "expected": "ошибка клиента"
          },
          {
            "input": "201",
            "expected": "успех"
          },
          {
            "input": "503",
            "expected": "ошибка сервера"
          }
        ]
      },
      {
        "q": "Соберите JSON-ответ из пар «ключ=значение». В первой строке — число n, далее n строк вида «ключ=значение». Если значение состоит только из цифр, сохраните его как целое число, иначе — как строку. Выведите JSON с ключами, отсортированными по алфавиту, используя json.dumps(..., ensure_ascii=False, sort_keys=True).\n\nПример ввода:\n2\nname=Анна\nage=30\nПример вывода:\n{\"age\": 30, \"name\": \"Анна\"}",
        "lang": "python",
        "solution": "import json\n\nn = int(input())\ndata = {}\nfor _ in range(n):\n    key, value = input().split(\"=\", 1)\n    data[key] = int(value) if value.isdigit() else value\nprint(json.dumps(data, ensure_ascii=False, sort_keys=True))",
        "method": "split(\"=\", 1) делит строку только по первому знаку «=», поэтому значение может само содержать «=». Строки из цифр превращаем в int — в JSON они станут числами без кавычек. ensure_ascii=False оставляет кириллицу читаемой, а sort_keys=True делает вывод предсказуемым.",
        "tests": [
          {
            "input": "2\nname=Анна\nage=30",
            "expected": "{\"age\": 30, \"name\": \"Анна\"}"
          },
          {
            "input": "3\ncity=Казань\nid=7\nrole=admin",
            "expected": "{\"city\": \"Казань\", \"id\": 7, \"role\": \"admin\"}"
          },
          {
            "input": "1\ntoken=a=b",
            "expected": "{\"token\": \"a=b\"}"
          }
        ]
      },
      {
        "q": "Клиент прислал тело запроса — одну строку, которая должна быть JSON-объектом. Выведите значение поля «name». Если строка не является корректным JSON, выведите «400 некорректный JSON». Если JSON корректен, но это не объект или поля «name» нет, выведите «422 нет поля name».\n\nПример ввода: {\"name\": \"Оля\", \"age\": 20}\nПример вывода: Оля",
        "lang": "python",
        "solution": "import json\n\nraw = input()\ntry:\n    data = json.loads(raw)\nexcept json.JSONDecodeError:\n    print(\"400 некорректный JSON\")\nelse:\n    if isinstance(data, dict) and \"name\" in data:\n        print(data[\"name\"])\n    else:\n        print(\"422 нет поля name\")",
        "method": "json.loads выбрасывает json.JSONDecodeError на «битом» тексте — ловим его в try/except. Блок else выполняется, только если исключения не было. Проверка isinstance(data, dict) нужна, потому что корректным JSON может быть и список, и число. Разделение 400 и 422 повторяет логику FastAPI: синтаксическая ошибка и ошибка содержимого — разные ситуации.",
        "tests": [
          {
            "input": "{\"name\": \"Оля\", \"age\": 20}",
            "expected": "Оля"
          },
          {
            "input": "{'name': 'Оля'}",
            "expected": "400 некорректный JSON"
          },
          {
            "input": "{\"age\": 20}",
            "expected": "422 нет поля name"
          }
        ]
      },
      {
        "q": "Разберите адрес запроса. На вход подаётся URL, например «http://127.0.0.1:8000/docs?lang=ru». Выведите четыре строки: схему, хост, порт и путь. Если порт в адресе не указан, выведите 80 для http и 443 для https.\n\nПример ввода: http://127.0.0.1:8000/docs?lang=ru\nПример вывода:\nhttp\n127.0.0.1\n8000\n/docs",
        "lang": "python",
        "solution": "from urllib.parse import urlsplit\n\nu = urlsplit(input().strip())\nport = u.port\nif port is None:\n    port = 443 if u.scheme == \"https\" else 80\nprint(u.scheme)\nprint(u.hostname)\nprint(port)\nprint(u.path or \"/\")",
        "method": "urlsplit из urllib.parse делит адрес на части: scheme, hostname, port, path, query. Если порт не указан, u.port равен None — тогда подставляем стандартный порт протокола. Пустой путь выводим как «/» — это корень сайта.",
        "tests": [
          {
            "input": "http://127.0.0.1:8000/docs?lang=ru",
            "expected": "http\n127.0.0.1\n8000\n/docs"
          },
          {
            "input": "https://api.example.com/v1/users",
            "expected": "https\napi.example.com\n443\n/v1/users"
          },
          {
            "input": "http://localhost/health",
            "expected": "http\nlocalhost\n80\n/health"
          }
        ]
      },
      {
        "q": "Реализуйте мини-маршрутизатор на декораторах. Создайте словарь routes и декоратор get(path), который регистрирует функцию для пути. Зарегистрируйте два обработчика: «/» возвращает {\"message\": \"Привет\"}, «/ping» возвращает {\"status\": \"ok\"}. Программа читает путь и печатает код ответа и JSON через пробел. Для неизвестного пути — «404 {\"detail\": \"Not Found\"}».\n\nПример ввода: /ping\nПример вывода: 200 {\"status\": \"ok\"}",
        "lang": "python",
        "solution": "import json\n\nroutes = {}\n\ndef get(path):\n    def decorator(func):\n        routes[path] = func\n        return func\n    return decorator\n\n@get(\"/\")\ndef root():\n    return {\"message\": \"Привет\"}\n\n@get(\"/ping\")\ndef ping():\n    return {\"status\": \"ok\"}\n\npath = input().strip()\nif path in routes:\n    print(200, json.dumps(routes[path](), ensure_ascii=False))\nelse:\n    print(404, json.dumps({\"detail\": \"Not Found\"}))",
        "method": "get(path) — фабрика декораторов: она возвращает функцию decorator, которая кладёт обработчик в словарь и возвращает его без изменений. Это та же идея, что у @app.get в FastAPI. При запросе ищем путь в словаре: нашли — вызываем функцию и сериализуем результат, не нашли — отвечаем 404 с телом в стиле FastAPI.",
        "tests": [
          {
            "input": "/ping",
            "expected": "200 {\"status\": \"ok\"}"
          },
          {
            "input": "/",
            "expected": "200 {\"message\": \"Привет\"}"
          },
          {
            "input": "/admin",
            "expected": "404 {\"detail\": \"Not Found\"}"
          }
        ]
      },
      {
        "q": "Учитывайте метод. Маршруты хранятся как пары (метод, путь): GET /items → {\"items\": [1, 2, 3]}, POST /items → {\"created\": true}, GET /health → {\"status\": \"ok\"}. На вход — строка «МЕТОД ПУТЬ». Выведите код и JSON через пробел. Если путь неизвестен — 404 {\"detail\": \"Not Found\"}. Если путь существует, но с другим методом — 405 {\"detail\": \"Method Not Allowed\"}.\n\nПример ввода: DELETE /items\nПример вывода: 405 {\"detail\": \"Method Not Allowed\"}",
        "lang": "python",
        "solution": "import json\n\nroutes = {\n    (\"GET\", \"/items\"): lambda: {\"items\": [1, 2, 3]},\n    (\"POST\", \"/items\"): lambda: {\"created\": True},\n    (\"GET\", \"/health\"): lambda: {\"status\": \"ok\"},\n}\n\nmethod, path = input().split()\nif (method, path) in routes:\n    print(200, json.dumps(routes[(method, path)]()))\nelif any(p == path for _, p in routes):\n    print(405, json.dumps({\"detail\": \"Method Not Allowed\"}))\nelse:\n    print(404, json.dumps({\"detail\": \"Not Found\"}))",
        "method": "Ключ словаря — кортеж (метод, путь). Сначала ищем точное совпадение. Если его нет, проверяем, есть ли такой путь хоть с каким-то методом: тогда ресурс существует, но метод не поддерживается — это 405, а не 404. Обратите внимание: json.dumps превращает True в true.",
        "tests": [
          {
            "input": "DELETE /items",
            "expected": "405 {\"detail\": \"Method Not Allowed\"}"
          },
          {
            "input": "POST /items",
            "expected": "200 {\"created\": true}"
          },
          {
            "input": "GET /users",
            "expected": "404 {\"detail\": \"Not Found\"}"
          }
        ]
      },
      {
        "q": "Напишите первое приложение FastAPI в файле main.py: эндпоинт GET / возвращает {\"message\": \"Hello\"}, эндпоинт GET /about возвращает {\"app\": \"demo\", \"version\": 1}. Укажите команду запуска в режиме разработки и адрес, по которому открыть документацию. (Проверяется самостоятельно: запустите на своём компьютере.)",
        "lang": "python",
        "check": false,
        "solution": "# main.py\nfrom fastapi import FastAPI\n\napp = FastAPI(title=\"Demo\")\n\n@app.get(\"/\")\ndef root():\n    return {\"message\": \"Hello\"}\n\n@app.get(\"/about\")\ndef about():\n    return {\"app\": \"demo\", \"version\": 1}\n\n# Запуск:  fastapi dev main.py     (или: uvicorn main:app --reload)\n# Документация: http://127.0.0.1:8000/docs",
        "method": "Создаём объект app = FastAPI(), а каждую функцию регистрируем декоратором @app.get с нужным путём. Возвращённые словари FastAPI сам превращает в JSON. Команда fastapi dev main.py запускает сервер с автоперезагрузкой; uvicorn main:app --reload делает то же самое, где main — имя модуля, app — имя переменной приложения. Swagger UI доступен по /docs."
      },
      {
        "q": "Добавьте в приложение асинхронный эндпоинт GET /items, который возвращает список из трёх товаров (словари с полями id и name), и обычный эндпоинт DELETE /items/{item_id}, возвращающий {\"deleted\": item_id}. Объясните в комментарии, когда стоит писать async def, а когда def. (Проверяется самостоятельно.)",
        "lang": "python",
        "check": false,
        "solution": "from fastapi import FastAPI\n\napp = FastAPI()\n\nITEMS = [\n    {\"id\": 1, \"name\": \"Книга\"},\n    {\"id\": 2, \"name\": \"Ручка\"},\n    {\"id\": 3, \"name\": \"Тетрадь\"},\n]\n\n@app.get(\"/items\")\nasync def list_items():\n    # async def — когда внутри есть await (асинхронная БД, HTTP-клиент).\n    return ITEMS\n\n@app.delete(\"/items/{item_id}\")\ndef delete_item(item_id: int):\n    # обычный def — для синхронного кода; FastAPI выполнит его в пуле потоков.\n    return {\"deleted\": item_id}",
        "method": "Для каждого HTTP-метода есть свой декоратор: @app.get, @app.delete и т. д. Список словарей FastAPI тоже превращает в JSON-массив. Аннотация item_id: int заставляет FastAPI преобразовать часть пути в число. async def нужен, если в функции используется await; блокирующий код внутри async def останавливает сервер, поэтому синхронный код лучше писать в обычном def."
      }
    ],
    quiz: [
      {
        "q": "Что такое веб-API?",
        "o": [
          "Графический интерфейс сайта",
          "Способ, которым программы обмениваются данными по сети через HTTP-запросы и ответы",
          "Язык программирования для серверов",
          "База данных в облаке"
        ],
        "a": 1,
        "e": "Веб-API — это договорённость о запросах и ответах, по которой одна программа пользуется возможностями другой по сети."
      },
      {
        "q": "Какой HTTP-метод в стиле REST используется для создания нового ресурса?",
        "o": [
          "GET",
          "DELETE",
          "POST",
          "HEAD"
        ],
        "a": 2,
        "e": "POST создаёт новый ресурс, GET читает, DELETE удаляет."
      },
      {
        "q": "Какой класс ошибок обозначают коды 4xx?",
        "o": [
          "Ошибки клиента",
          "Ошибки сервера",
          "Перенаправления",
          "Успешные ответы"
        ],
        "a": 0,
        "e": "4xx — клиент прислал что-то не то: неверные данные, нет доступа, несуществующий адрес."
      },
      {
        "q": "Какой код вернёт FastAPI, если путь существует, но вызван неподдерживаемым методом?",
        "o": [
          "404",
          "422",
          "500",
          "405"
        ],
        "a": 3,
        "e": "405 Method Not Allowed: ресурс есть, но этот метод для него не зарегистрирован."
      },
      {
        "q": "Какое значение JSON соответствует None в Python?",
        "o": [
          "none",
          "null",
          "undefined",
          "0"
        ],
        "a": 1,
        "e": "json.dumps(None) даёт null, а json.loads(\"null\") возвращает None."
      },
      {
        "q": "Что делает декоратор @app.get(\"/users\")?",
        "o": [
          "Сразу отправляет GET-запрос на /users",
          "Создаёт таблицу users в базе",
          "Регистрирует функцию как обработчик GET-запросов на путь /users",
          "Запускает сервер на пути /users"
        ],
        "a": 2,
        "e": "Декоратор операции пути запоминает функцию в таблице маршрутов приложения; вызывается она при каждом подходящем запросе."
      },
      {
        "q": "Что означает «main:app» в команде uvicorn main:app --reload?",
        "o": [
          "Модуль main и объект приложения app в нём",
          "Функция main и её аргумент app",
          "Папка main и файл app.py",
          "Пользователь main и пароль app"
        ],
        "a": 0,
        "e": "Слева от двоеточия — имя модуля (файл main.py), справа — имя переменной с приложением FastAPI."
      },
      {
        "q": "По какому адресу по умолчанию открывается интерактивная документация Swagger UI?",
        "o": [
          "/swagger",
          "/openapi",
          "/api",
          "/docs"
        ],
        "a": 3,
        "e": "Swagger UI находится на /docs, ReDoc — на /redoc, а описание схемы — на /openapi.json."
      },
      {
        "q": "На каких двух библиотеках построен FastAPI?",
        "o": [
          "Flask и SQLAlchemy",
          "Django и Celery",
          "Starlette и Pydantic",
          "requests и json"
        ],
        "a": 2,
        "e": "Starlette отвечает за HTTP и маршрутизацию, Pydantic — за проверку и преобразование данных."
      },
      {
        "q": "Почему опасно вызывать time.sleep(5) внутри async def обработчика?",
        "o": [
          "Это синтаксическая ошибка",
          "Блокирующий вызов остановит цикл событий, и сервер перестанет обрабатывать другие запросы",
          "FastAPI вернёт 404",
          "Ничего опасного, это нормальная практика"
        ],
        "a": 1,
        "e": "Внутри async def можно использовать только неблокирующие операции через await; блокирующий код лучше писать в обычном def — его FastAPI выполнит в пуле потоков."
      }
    ]
  },
  {
    id: "fa-2",
    body: `## Как клиент передаёт данные в GET-запросе
В прошлом уроке обработчики возвращали всегда одно и то же. Настоящему API нужно знать, **какой** товар показать, **сколько** записей вернуть, **по какому** слову искать. У \`GET\`-запроса нет тела, поэтому эти данные передаются прямо в адресе — двумя способами:

\`\`\`text
GET /users/42/orders?status=paid&limit=10
    └── путь ──────┘ └──── строка запроса ───┘
\`\`\`

- **параметры пути** (path parameters) — части самого пути: \`42\` в \`/users/42\`. Обычно они **идентифицируют ресурс**: какой пользователь, какой заказ;
- **параметры запроса** (query parameters) — пары \`ключ=значение\` после \`?\`, разделённые \`&\`. Обычно они **уточняют** выборку: фильтр, сортировку, пагинацию.

Правило выбора простое: если без значения ресурс не имеет смысла — это параметр пути (\`/users/42\`); если это настройка «как показать» — параметр запроса (\`/users?sort=name\`).

## Параметры пути
В FastAPI параметр пути объявляется фигурными скобками в шаблоне адреса и аргументом функции **с тем же именем**:

\`\`\`python
from fastapi import FastAPI

app = FastAPI()

@app.get("/items/{item_id}")
def read_item(item_id):
    return {"item_id": item_id}
\`\`\`

Запрос \`GET /items/foo\` вернёт \`{"item_id": "foo"}\`. Без аннотации типа значение — всегда строка, ведь адрес — это текст.

### Как устроено сопоставление с шаблоном
Чтобы понять, что делает фреймворк, смоделируем сопоставление на чистом Python: делим шаблон и путь на сегменты по \`/\` и сравниваем их попарно.

\`\`\`python
def match(template, path):
    t_parts = template.strip("/").split("/")
    p_parts = path.strip("/").split("/")
    if len(t_parts) != len(p_parts):
        return None
    params = {}
    for t, p in zip(t_parts, p_parts):
        if t.startswith("{") and t.endswith("}"):
            params[t[1:-1]] = p          # сегмент-переменная
        elif t != p:
            return None                  # обычный сегмент не совпал
    return params

print(match("/users/{user_id}", "/users/42"))        # {'user_id': '42'}
print(match("/users/{user_id}/orders/{oid}", "/users/7/orders/3"))
# {'user_id': '7', 'oid': '3'}
print(match("/users/{user_id}", "/items/42"))        # None
\`\`\`

Обратите внимание: один параметр пути занимает ровно **один сегмент** — символ \`/\` внутри значения не попадёт.

## Типы параметров и автоматическое преобразование
Добавим аннотацию типа:

\`\`\`python
@app.get("/items/{item_id}")
def read_item(item_id: int):
    return {"item_id": item_id}
\`\`\`

Теперь происходит сразу две вещи:
- **преобразование**: \`GET /items/3\` → в функцию придёт число \`3\`, и в JSON будет \`{"item_id": 3}\` без кавычек;
- **проверка**: \`GET /items/abc\` → функция даже не вызовется, FastAPI сам вернёт код **422 Unprocessable Entity** с подробным описанием ошибки:

\`\`\`text
{
  "detail": [
    {
      "type": "int_parsing",
      "loc": ["path", "item_id"],
      "msg": "Input should be a valid integer, unable to parse string as an integer",
      "input": "abc"
    }
  ]
}
\`\`\`

Поле \`loc\` показывает, **где** ошибка (в пути, параметр \`item_id\`), \`msg\` — что не так. Та же логика на чистом Python:

\`\`\`python
def to_int(name, raw):
    try:
        return int(raw), None
    except ValueError:
        return None, {"loc": ["path", name], "msg": "Input should be a valid integer"}

print(to_int("item_id", "15"))   # (15, None)
print(to_int("item_id", "1.5"))  # (None, {'loc': ['path', 'item_id'], 'msg': ...})
\`\`\`

Поддерживаются \`int\`, \`float\`, \`str\`, \`bool\`, \`uuid.UUID\`, \`datetime.date\` и другие типы. Типичная ошибка — забыть аннотацию и потом сравнивать строку с числом: \`item_id == 5\` для строки \`"5"\` всегда \`False\`.

## Порядок маршрутов имеет значение
Маршруты проверяются **в порядке объявления**, и побеждает первый подходящий. Представьте:

\`\`\`python
@app.get("/users/{user_id}")
def read_user(user_id: str):
    return {"user_id": user_id}

@app.get("/users/me")
def read_me():
    return {"user_id": "текущий пользователь"}
\`\`\`

Запрос \`/users/me\` совпадёт с первым шаблоном (\`user_id = "me"\`), и функция \`read_me\` не вызовется никогда. Решение — объявлять **фиксированные пути раньше параметризованных**:

\`\`\`python
@app.get("/users/me")          # сначала конкретный путь
def read_me(): ...

@app.get("/users/{user_id}")   # потом общий шаблон
def read_user(user_id: str): ...
\`\`\`

> Совет: если маршрут «не срабатывает», первым делом проверьте, не перехватывает ли его более общий шаблон, объявленный выше.

## Предопределённые значения: Enum
Если параметр может принимать только несколько значений, используйте перечисление \`Enum\` из стандартной библиотеки:

\`\`\`python
from enum import Enum

class ModelName(str, Enum):
    alexnet = "alexnet"
    resnet = "resnet"
    lenet = "lenet"

@app.get("/models/{model_name}")
def get_model(model_name: ModelName):
    if model_name is ModelName.alexnet:
        return {"model": model_name, "message": "Глубокое обучение!"}
    return {"model": model_name.value}
\`\`\`

Наследование от \`str\` важно: значения будут строками и корректно попадут в JSON и в документацию — на странице \`/docs\` появится выпадающий список. Для \`/models/vgg\` FastAPI вернёт \`422\` со списком допустимых значений. Как работает \`Enum\` сам по себе:

\`\`\`python
from enum import Enum

class Color(str, Enum):
    red = "red"
    green = "green"

print(Color("red"))            # Color.red
print(Color("red").value)      # red
print([c.value for c in Color])  # ['red', 'green']
# Color("blue") -> ValueError: 'blue' is not a valid Color
\`\`\`

## Параметр пути, содержащий путь
Иногда в параметре нужен целый путь к файлу с косыми чертами, например \`/files/home/user/a.txt\`. Для этого используется конвертер \`:path\`:

\`\`\`python
@app.get("/files/{file_path:path}")
def read_file(file_path: str):
    return {"file_path": file_path}
\`\`\`

Запрос \`/files/home/user/a.txt\` даст \`{"file_path": "home/user/a.txt"}\`.

## Параметры запроса
Любой аргумент функции, который **не** объявлен в пути, FastAPI считает параметром запроса:

\`\`\`python
fake_items = [{"name": "Foo"}, {"name": "Bar"}, {"name": "Baz"}]

@app.get("/items/")
def list_items(skip: int = 0, limit: int = 10):
    return fake_items[skip : skip + limit]
\`\`\`

- \`GET /items/\` → \`skip=0\`, \`limit=10\` (значения по умолчанию);
- \`GET /items/?skip=1&limit=1\` → \`[{"name": "Bar"}]\`;
- \`GET /items/?limit=abc\` → \`422\`, ведь \`limit\` объявлен как \`int\`.

Строку запроса в стандартной библиотеке разбирают функции \`parse_qs\` и \`parse_qsl\` из \`urllib.parse\`:

\`\`\`python
from urllib.parse import parse_qs, parse_qsl

print(parse_qs("skip=1&limit=5"))      # {'skip': ['1'], 'limit': ['5']}
print(dict(parse_qsl("q=кот&page=2"))) # {'q': 'кот', 'page': '2'}
print(parse_qs("name=%D0%90%D0%BD%D0%BD%D0%B0"))  # {'name': ['Анна']}
\`\`\`

\`parse_qs\` возвращает **списки** значений, потому что ключ может повторяться. Заодно он декодирует символы, закодированные в адресе (\`%D0%90\` — это «А», \`+\` — пробел).

### Обязательные и необязательные параметры
- есть значение по умолчанию (\`limit: int = 10\`) — параметр **необязательный**;
- значение по умолчанию \`None\` (\`q: str | None = None\`) — необязательный, и вы можете проверить, передан ли он;
- значения по умолчанию нет (\`needy: str\`) — параметр **обязательный**; без него FastAPI вернёт \`422\` с ошибкой \`"Field required"\`.

\`\`\`python
@app.get("/search")
def search(q: str, page: int = 1, category: str | None = None):
    result = {"q": q, "page": page}
    if category:
        result["category"] = category
    return result
\`\`\`

\`/search?q=book\` → \`{"q": "book", "page": 1}\`, \`/search\` без \`q\` → \`422\`.

### Логические параметры
Для \`bool\` FastAPI понимает несколько вариантов записи: \`true\`, \`1\`, \`on\`, \`yes\` (в любом регистре) превращаются в \`True\`, а \`false\`, \`0\`, \`off\`, \`no\` — в \`False\`. Любое другое значение — ошибка \`422\`. Поэтому \`/items?short=yes\` и \`/items?short=1\` работают одинаково. Внимание: обычный \`bool("false")\` в Python даёт \`True\` (непустая строка!) — именно поэтому фреймворк делает разбор сам.

### Списки в параметрах запроса
Один ключ можно передать несколько раз: \`/items?tag=red&tag=big\`. Чтобы получить список, нужно явно указать \`Query\`:

\`\`\`python
from fastapi import Query

@app.get("/items/")
def read_items(tag: list[str] = Query(default=[])):
    return {"tags": tag}
\`\`\`

Без \`Query\` FastAPI решил бы, что \`list[str]\` — это тело запроса.

## Параметры пути и запроса вместе
Их можно свободно смешивать; FastAPI различает их по именам, а порядок аргументов в функции не важен:

\`\`\`python
@app.get("/users/{user_id}/items/{item_id}")
def read_user_item(user_id: int, item_id: str, q: str | None = None, short: bool = False):
    item = {"item_id": item_id, "owner_id": user_id}
    if q:
        item["q"] = q
    if not short:
        item["description"] = "Подробное описание"
    return item
\`\`\`

## Дополнительная проверка: Path и Query
Типа бывает мало: \`limit\` должен быть от 1 до 100, строка поиска — не короче 3 символов. Для этого есть функции \`Path\` и \`Query\`. Современный рекомендуемый стиль — \`Annotated\`:

\`\`\`python
from typing import Annotated
from fastapi import FastAPI, Path, Query

app = FastAPI()

@app.get("/items/{item_id}")
def read_item(
    item_id: Annotated[int, Path(ge=1, title="ID товара")],
    q: Annotated[str | None, Query(min_length=3, max_length=50)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
):
    return {"item_id": item_id, "q": q, "limit": limit}
\`\`\`

Основные ограничения:
- для чисел: \`gt\` (больше), \`ge\` (больше или равно), \`lt\` (меньше), \`le\` (меньше или равно);
- для строк: \`min_length\`, \`max_length\`, \`pattern\` (регулярное выражение);
- для документации: \`title\`, \`description\`, \`deprecated=True\`;
- \`alias\` — другое имя параметра в адресе, например \`Query(alias="item-query")\`, если имя содержит дефис и не может быть именем переменной Python.

При нарушении ограничения клиент получит \`422\` с понятным сообщением, например \`"Input should be less than or equal to 100"\`. Ручная проверка на чистом Python выглядела бы так:

\`\`\`python
def check_limit(value):
    if value < 1:
        return "Input should be greater than or equal to 1"
    if value > 100:
        return "Input should be less than or equal to 100"
    return "ok"

print(check_limit(50))   # ok
print(check_limit(500))  # Input should be less than or equal to 100
\`\`\`

## Пагинация: skip и limit
Самый частый пример параметров запроса — постраничный вывод. Отдавать клиенту сразу миллион записей нельзя, поэтому API возвращает «страницу»: пропустить \`skip\` записей и вернуть не больше \`limit\`. Срезы Python делают это в одну строку, и они безопасны: \`items[100:110]\` для короткого списка вернёт \`[]\`, а не ошибку.

\`\`\`python
items = list(range(1, 26))   # 25 записей
skip, limit = 20, 10
print(items[skip:skip + limit])  # [21, 22, 23, 24, 25]
\`\`\`

## Типичные ошибки и советы
- Имя в шаблоне и имя аргумента не совпадают (\`/items/{id}\` и \`item_id: int\`) — FastAPI решит, что \`item_id\` — обязательный параметр запроса, и будет возвращать \`422\`.
- Конкретный путь объявлен после шаблона — он недостижим.
- Не ограничили \`limit\` — клиент может запросить \`limit=1000000\` и «положить» базу. Всегда ставьте \`le\`.
- Передают пароль или токен в параметрах запроса — адреса попадают в логи и историю браузера; для секретов используйте заголовки или тело.
- Ожидаете \`bool("false") == False\` — в чистом Python это не так; разбирайте логические значения явно.

> Совет: открывайте /docs после каждого нового параметра — там видно, какой параметр обязательный, его тип, ограничения и значение по умолчанию.`,
    tasks: [
      {
        "q": "Сопоставьте путь с шаблоном. В первой строке — шаблон (например «/users/{user_id}/orders/{order_id}»), во второй — путь. Если путь подходит, выведите параметры в порядке их появления в шаблоне, каждый на отдельной строке в формате «имя=значение». Если не подходит — выведите «нет совпадения».\n\nПример ввода:\n/users/{user_id}\n/users/42\nПример вывода:\nuser_id=42",
        "lang": "python",
        "solution": "template = input().strip()\npath = input().strip()\nt_parts = template.strip(\"/\").split(\"/\")\np_parts = path.strip(\"/\").split(\"/\")\nparams = []\nok = len(t_parts) == len(p_parts)\nif ok:\n    for t, p in zip(t_parts, p_parts):\n        if t.startswith(\"{\") and t.endswith(\"}\"):\n            params.append((t[1:-1], p))\n        elif t != p:\n            ok = False\n            break\nif ok:\n    for name, value in params:\n        print(f\"{name}={value}\")\nelse:\n    print(\"нет совпадения\")",
        "method": "Делим шаблон и путь на сегменты по «/». Количество сегментов должно совпадать. Затем сравниваем попарно: сегмент в фигурных скобках — переменная, запоминаем её значение; обычный сегмент должен совпасть буквально. Список пар сохраняет порядок параметров из шаблона.",
        "tests": [
          {
            "input": "/users/{user_id}\n/users/42",
            "expected": "user_id=42"
          },
          {
            "input": "/users/{user_id}/orders/{order_id}\n/users/7/orders/A15",
            "expected": "user_id=7\norder_id=A15"
          },
          {
            "input": "/users/{user_id}\n/items/42",
            "expected": "нет совпадения"
          }
        ]
      },
      {
        "q": "Смоделируйте параметр пути с аннотацией int. На вход — значение сегмента пути item_id. Если это целое число (возможно, со знаком минус), выведите JSON {\"item_id\": число}. Иначе выведите «422 item_id: Input should be a valid integer».\n\nПример ввода: 15\nПример вывода: {\"item_id\": 15}",
        "lang": "python",
        "solution": "import json\n\nraw = input().strip()\ntry:\n    value = int(raw)\nexcept ValueError:\n    print(\"422 item_id: Input should be a valid integer\")\nelse:\n    print(json.dumps({\"item_id\": value}))",
        "method": "int() сам справляется со знаком и выбрасывает ValueError для «abc» или «1.5». Так же поступает FastAPI: пытается преобразовать строку из адреса в объявленный тип и при неудаче возвращает 422, не вызывая обработчик. В JSON число выводится без кавычек.",
        "tests": [
          {
            "input": "15",
            "expected": "{\"item_id\": 15}"
          },
          {
            "input": "abc",
            "expected": "422 item_id: Input should be a valid integer"
          },
          {
            "input": "-3",
            "expected": "{\"item_id\": -3}"
          }
        ]
      },
      {
        "q": "Разберите параметры пагинации. На вход — строка запроса (часть адреса после «?», может быть пустой). Параметры skip (по умолчанию 0) и limit (по умолчанию 10) — целые числа. Выведите «skip=… limit=…». Остальные параметры игнорируйте.\n\nПример ввода: limit=5&q=book\nПример вывода: skip=0 limit=5",
        "lang": "python",
        "solution": "from urllib.parse import parse_qs\n\ntry:\n    qs = input().strip()\nexcept EOFError:\n    qs = \"\"\nparams = parse_qs(qs)\nskip = int(params.get(\"skip\", [\"0\"])[0])\nlimit = int(params.get(\"limit\", [\"10\"])[0])\nprint(f\"skip={skip} limit={limit}\")",
        "method": "parse_qs превращает строку запроса в словарь списков: {\"limit\": [\"5\"], \"q\": [\"book\"]}. Через .get с умолчанием берём значение или подставляем значение по умолчанию, затем преобразуем в int. Пустая строка даёт пустой словарь — останутся значения по умолчанию, как у необязательных параметров в FastAPI.",
        "tests": [
          {
            "input": "limit=5&q=book",
            "expected": "skip=0 limit=5"
          },
          {
            "input": "",
            "expected": "skip=0 limit=10"
          },
          {
            "input": "skip=20&limit=50",
            "expected": "skip=20 limit=50"
          }
        ]
      },
      {
        "q": "Преобразуйте значение логического параметра запроса так, как это делает FastAPI. Значения true, 1, on, yes (в любом регистре) → «True»; false, 0, off, no → «False»; всё остальное → «422 Input should be a valid boolean». На вход — несколько строк со значениями, обработайте каждую.\n\nПример ввода:\nYes\noff\nПример вывода:\nTrue\nFalse",
        "lang": "python",
        "solution": "import sys\n\nTRUE = {\"true\", \"1\", \"on\", \"yes\"}\nFALSE = {\"false\", \"0\", \"off\", \"no\"}\nfor line in sys.stdin.read().split(\"\\n\"):\n    value = line.strip().lower()\n    if not value:\n        continue\n    if value in TRUE:\n        print(True)\n    elif value in FALSE:\n        print(False)\n    else:\n        print(\"422 Input should be a valid boolean\")",
        "method": "Обычный bool(\"false\") в Python даёт True, потому что строка непустая, — поэтому нужен явный разбор. Приводим значение к нижнему регистру и ищем во множествах допустимых вариантов. Неизвестное значение — ошибка проверки, как 422 в FastAPI.",
        "tests": [
          {
            "input": "Yes\noff",
            "expected": "True\nFalse"
          },
          {
            "input": "TRUE\n0\nmaybe",
            "expected": "True\nFalse\n422 Input should be a valid boolean"
          },
          {
            "input": "no\nnope\nOn\n1",
            "expected": "False\n422 Input should be a valid boolean\nTrue\nTrue"
          }
        ]
      },
      {
        "q": "Получите список из повторяющегося параметра. На вход — строка запроса. Выведите все значения параметра tag через запятую в порядке появления, а на следующей строке — значение параметра q (или «нет», если q не передан). Если тегов нет, первая строка — «[]».\n\nПример ввода: tag=red&q=shirt&tag=big\nПример вывода:\nred,big\nshirt",
        "lang": "python",
        "solution": "from urllib.parse import parse_qs\n\nparams = parse_qs(input().strip())\ntags = params.get(\"tag\", [])\nprint(\",\".join(tags) if tags else \"[]\")\nprint(params.get(\"q\", [\"нет\"])[0])",
        "method": "parse_qs собирает все значения одного ключа в список, сохраняя порядок, — ровно это делает FastAPI для параметра tag: list[str] = Query(). Обычный параметр q берём как первый элемент списка. Заодно parse_qs декодирует %-последовательности и «+» как пробел.",
        "tests": [
          {
            "input": "tag=red&q=shirt&tag=big",
            "expected": "red,big\nshirt"
          },
          {
            "input": "q=hat",
            "expected": "[]\nhat"
          },
          {
            "input": "tag=%D0%BD%D0%BE%D0%B2%D0%BE%D0%B5&tag=sale&tag=xl",
            "expected": "новое,sale,xl\nнет"
          }
        ]
      },
      {
        "q": "Порядок маршрутов. Маршруты проверяются по порядку, побеждает первый подходящий:\n1) /users/me → обработчик read_me\n2) /users/{user_id} → обработчик read_user\n3) /users/{user_id}/items → обработчик read_user_items\nНа вход — путь. Выведите имя обработчика и, если есть, параметры в формате «read_user user_id=5». Если ничего не подошло — «404».\n\nПример ввода: /users/me\nПример вывода: read_me",
        "lang": "python",
        "solution": "ROUTES = [\n    (\"/users/me\", \"read_me\"),\n    (\"/users/{user_id}\", \"read_user\"),\n    (\"/users/{user_id}/items\", \"read_user_items\"),\n]\n\ndef match(template, path):\n    t = template.strip(\"/\").split(\"/\")\n    p = path.strip(\"/\").split(\"/\")\n    if len(t) != len(p):\n        return None\n    params = []\n    for a, b in zip(t, p):\n        if a.startswith(\"{\"):\n            params.append(f\"{a[1:-1]}={b}\")\n        elif a != b:\n            return None\n    return params\n\npath = input().strip()\nfor template, name in ROUTES:\n    params = match(template, path)\n    if params is not None:\n        print(\" \".join([name] + params))\n        break\nelse:\n    print(\"404\")",
        "method": "Перебираем маршруты в порядке объявления и останавливаемся на первом совпадении (break). Ветка else у цикла for выполняется, только если break не случился, — это и есть 404. Поскольку /users/me стоит раньше шаблона, путь «me» не превращается в user_id.",
        "tests": [
          {
            "input": "/users/me",
            "expected": "read_me"
          },
          {
            "input": "/users/5",
            "expected": "read_user user_id=5"
          },
          {
            "input": "/users/9/items",
            "expected": "read_user_items user_id=9"
          }
        ]
      },
      {
        "q": "Реализуйте пагинацию. В первой строке — число n (записей в базе, это числа от 1 до n), во второй — skip и limit через пробел. Выведите выбранные записи через пробел, а если страница пуста — «[]». Если skip отрицательный или limit не от 1 до 100 — выведите «422».\n\nПример ввода:\n25\n20 10\nПример вывода:\n21 22 23 24 25",
        "lang": "python",
        "solution": "n = int(input())\nskip, limit = map(int, input().split())\nif skip < 0 or not 1 <= limit <= 100:\n    print(\"422\")\nelse:\n    page = list(range(1, n + 1))[skip:skip + limit]\n    print(\" \".join(map(str, page)) if page else \"[]\")",
        "method": "Сначала проверяем ограничения (аналог Query(ge=0) и Query(ge=1, le=100)) — при нарушении данные даже не трогаем. Сама страница — срез items[skip:skip + limit]. Срез безопасен: при skip за пределами списка он вернёт пустой список, а не ошибку.",
        "tests": [
          {
            "input": "25\n20 10",
            "expected": "21 22 23 24 25"
          },
          {
            "input": "5\n10 3",
            "expected": "[]"
          },
          {
            "input": "100\n0 500",
            "expected": "422"
          }
        ]
      },
      {
        "q": "Проверьте параметры поиска, как это сделали бы Query(min_length=3, max_length=20) для q и Query(ge=1, le=100) для limit. На вход — две строки: значение q и значение limit. Выведите «ok q=… limit=…» или список ошибок, каждую на отдельной строке, в формате «422 имя: сообщение». Сообщения: «String should have at least 3 characters», «String should have at most 20 characters», «Input should be a valid integer», «Input should be greater than or equal to 1», «Input should be less than or equal to 100». Сначала ошибка q, потом limit.\n\nПример ввода:\nкот\n500\nПример вывода:\n422 limit: Input should be less than or equal to 100",
        "lang": "python",
        "solution": "q = input()\nraw_limit = input().strip()\nerrors = []\nif len(q) < 3:\n    errors.append(\"q: String should have at least 3 characters\")\nelif len(q) > 20:\n    errors.append(\"q: String should have at most 20 characters\")\ntry:\n    limit = int(raw_limit)\nexcept ValueError:\n    errors.append(\"limit: Input should be a valid integer\")\nelse:\n    if limit < 1:\n        errors.append(\"limit: Input should be greater than or equal to 1\")\n    elif limit > 100:\n        errors.append(\"limit: Input should be less than or equal to 100\")\nif errors:\n    for e in errors:\n        print(\"422\", e)\nelse:\n    print(f\"ok q={q} limit={limit}\")",
        "method": "Важно собрать все ошибки, а не остановиться на первой: FastAPI тоже возвращает в detail список всех нарушений, чтобы клиент исправил всё за один раз. Для limit сначала проверяем, что это вообще число, и только потом — диапазон.",
        "tests": [
          {
            "input": "кот\n500",
            "expected": "422 limit: Input should be less than or equal to 100"
          },
          {
            "input": "python fastapi\n25",
            "expected": "ok q=python fastapi limit=25"
          },
          {
            "input": "ab\nx",
            "expected": "422 q: String should have at least 3 characters\n422 limit: Input should be a valid integer"
          }
        ]
      },
      {
        "q": "Напишите на FastAPI эндпоинт GET /models/{model_name}, где model_name может принимать только значения «alexnet», «resnet», «lenet» (используйте Enum). Для alexnet возвращайте {\"model\": ..., \"message\": \"Deep Learning FTW!\"}, для остальных — {\"model\": ...}. Что вернёт сервер на запрос /models/vgg? (Проверяется самостоятельно.)",
        "lang": "python",
        "check": false,
        "solution": "from enum import Enum\nfrom fastapi import FastAPI\n\nclass ModelName(str, Enum):\n    alexnet = \"alexnet\"\n    resnet = \"resnet\"\n    lenet = \"lenet\"\n\napp = FastAPI()\n\n@app.get(\"/models/{model_name}\")\ndef get_model(model_name: ModelName):\n    if model_name is ModelName.alexnet:\n        return {\"model\": model_name, \"message\": \"Deep Learning FTW!\"}\n    return {\"model\": model_name}\n\n# /models/vgg -> 422: Input should be 'alexnet', 'resnet' or 'lenet'",
        "method": "Класс наследуется от str и Enum, поэтому значения — строки, корректно сериализуются в JSON и показываются в /docs выпадающим списком. Аннотация model_name: ModelName заставляет FastAPI проверить значение; недопустимое значение даёт 422 с перечнем разрешённых вариантов."
      },
      {
        "q": "Напишите на FastAPI эндпоинт GET /users/{user_id}/items с параметрами: user_id — целое число не меньше 1 (Path), q — необязательная строка длиной 3–50 символов (Query), tag — список строк (может повторяться), limit — целое от 1 до 100, по умолчанию 10. Используйте Annotated. Верните все параметры в JSON. (Проверяется самостоятельно.)",
        "lang": "python",
        "check": false,
        "solution": "from typing import Annotated\nfrom fastapi import FastAPI, Path, Query\n\napp = FastAPI()\n\n@app.get(\"/users/{user_id}/items\")\ndef user_items(\n    user_id: Annotated[int, Path(ge=1)],\n    q: Annotated[str | None, Query(min_length=3, max_length=50)] = None,\n    tag: Annotated[list[str], Query()] = [],\n    limit: Annotated[int, Query(ge=1, le=100)] = 10,\n):\n    return {\"user_id\": user_id, \"q\": q, \"tag\": tag, \"limit\": limit}\n\n# Пример: /users/3/items?tag=a&tag=b&limit=5",
        "method": "Annotated[тип, Path(...)] или Annotated[тип, Query(...)] добавляет к типу правила проверки. user_id есть в шаблоне пути — это параметр пути; остальные — параметры запроса. Для списка обязательно указать Query(), иначе FastAPI сочтёт list[str] телом запроса. Значение по умолчанию задаётся обычным «= ...»."
      }
    ],
    quiz: [
      {
        "q": "Какой способ передачи подходит для идентификатора конкретного заказа?",
        "o": [
          "Параметр пути: /orders/15",
          "Заголовок User-Agent",
          "Параметр запроса: /orders?sort=15",
          "Тело GET-запроса"
        ],
        "a": 0,
        "e": "Параметр пути идентифицирует ресурс; параметры запроса уточняют выборку (фильтр, сортировка, пагинация)."
      },
      {
        "q": "Что вернёт FastAPI на запрос /items/abc для обработчика read_item(item_id: int)?",
        "o": [
          "200 и {\"item_id\": \"abc\"}",
          "404 Not Found",
          "422 с описанием ошибки преобразования",
          "500 Internal Server Error"
        ],
        "a": 2,
        "e": "Значение не удалось преобразовать в int — это ошибка проверки данных, FastAPI отвечает 422 и не вызывает обработчик."
      },
      {
        "q": "Маршрут /users/{user_id} объявлен раньше /users/me. Что произойдёт при запросе /users/me?",
        "o": [
          "Вызовется обработчик /users/me",
          "Вызовется обработчик /users/{user_id} с user_id=\"me\"",
          "Ошибка 405",
          "FastAPI выберет случайный обработчик"
        ],
        "a": 1,
        "e": "Маршруты проверяются по порядку, побеждает первый подходящий. Фиксированные пути нужно объявлять раньше шаблонов."
      },
      {
        "q": "Как FastAPI отличает параметр запроса от параметра пути?",
        "o": [
          "По типу аргумента",
          "По положению аргумента в функции",
          "По наличию значения по умолчанию",
          "Параметр пути есть в шаблоне адреса, все остальные простые аргументы — параметры запроса"
        ],
        "a": 3,
        "e": "Если имя аргумента встречается в фигурных скобках шаблона — это параметр пути; иначе простой аргумент считается параметром запроса."
      },
      {
        "q": "Как сделать параметр запроса q необязательным?",
        "o": [
          "Задать значение по умолчанию, например q: str | None = None",
          "Написать q: str",
          "Добавить его в шаблон пути",
          "Это невозможно"
        ],
        "a": 0,
        "e": "Параметр без значения по умолчанию обязателен; любое значение по умолчанию, в том числе None, делает его необязательным."
      },
      {
        "q": "Что вернёт parse_qs(\"tag=a&tag=b\")?",
        "o": [
          "{'tag': 'b'}",
          "{'tag': ['a', 'b']}",
          "{'tag': 'a,b'}",
          "[('tag', 'a'), ('tag', 'b')]"
        ],
        "a": 1,
        "e": "parse_qs собирает все значения ключа в список, потому что ключ может повторяться."
      },
      {
        "q": "Какое ограничение Query задаёт «меньше или равно 100»?",
        "o": [
          "lt=100",
          "max=100",
          "le=100",
          "ge=100"
        ],
        "a": 2,
        "e": "le — less or equal (≤), lt — строго меньше, ge — больше или равно, gt — строго больше."
      },
      {
        "q": "Зачем наследовать класс перечисления от str: class ModelName(str, Enum)?",
        "o": [
          "Чтобы значения были строками и корректно попадали в JSON и документацию",
          "Без этого Enum не работает",
          "Чтобы значения можно было изменять",
          "Чтобы параметр стал необязательным"
        ],
        "a": 0,
        "e": "Смешивание со str делает члены перечисления строками: они сериализуются в JSON и отображаются в /docs как список допустимых значений."
      },
      {
        "q": "Как в FastAPI объявить параметр пути, который может содержать косые черты, например путь к файлу?",
        "o": [
          "{file_path*}",
          "{file_path:str}",
          "{file_path/}",
          "{file_path:path}"
        ],
        "a": 3,
        "e": "Конвертер :path позволяет параметру захватить остаток пути вместе с символами «/»."
      },
      {
        "q": "Чем опасен параметр limit без верхней границы?",
        "o": [
          "Ничем",
          "FastAPI его не примет",
          "Клиент может запросить огромное число записей и перегрузить сервер и базу",
          "Он станет обязательным"
        ],
        "a": 2,
        "e": "Всегда ограничивайте размер страницы, например Query(ge=1, le=100)."
      }
    ]
  },
  {
    id: "fastapi-113-1",
    body: `## О чём этот урок
В первых двух уроках вы узнали, что такое API и HTTP, написали первое приложение и научились принимать параметры пути и запроса. Теперь соберём полную картину того, **откуда** обработчик FastAPI может получить данные: путь, строка запроса, тело JSON, заголовки, cookie, HTML-формы и загружаемые файлы, и как описать то, что API **возвращает** (модели ответа). Попутно разберём, как разделить большое приложение на модули с помощью маршрутизаторов.

FastAPI не входит в стандартную библиотеку, поэтому в задачах мы моделируем его поведение на чистом Python: так лучше видно, что фреймворк делает «под капотом». Реальный код FastAPI в примерах можно запускать у себя на компьютере после установки.

## Установка FastAPI
FastAPI — это библиотека. Ставим её в виртуальное окружение проекта:

\`\`\`bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\\Scripts\\activate
pip install "fastapi[standard]"
\`\`\`

Вариант \`fastapi[standard]\` вместе с самим фреймворком ставит:
- **Starlette** — лёгкий ASGI-фреймворк, на котором FastAPI построен (маршрутизация, запросы, ответы);
- **Pydantic** — проверка и преобразование данных по аннотациям типов;
- **Uvicorn** — ASGI-сервер, который принимает сетевые соединения и вызывает ваше приложение;
- **python-multipart** — разбор форм и загружаемых файлов (без него \`Form\` и \`File\` не работают);
- утилиту командной строки \`fastapi\`.

Запуск в режиме разработки и в «боевом» режиме:

\`\`\`bash
fastapi dev main.py        # автоперезагрузка при изменении кода, http://127.0.0.1:8000
fastapi run main.py        # без автоперезагрузки, слушает 0.0.0.0
uvicorn main:app --reload  # то же через uvicorn напрямую: модуль main, объект app
\`\`\`

> Зафиксируйте версии зависимостей в requirements.txt (pip freeze > requirements.txt), чтобы проект одинаково работал у всех.

## Приложение (Application)
Центральный объект — экземпляр класса \`FastAPI\`. Это ASGI-приложение: сервер вызывает его для каждого запроса.

\`\`\`python
from fastapi import FastAPI

app = FastAPI(
    title="Shop API",
    description="Учебный API интернет-магазина",
    version="1.0.0",
    docs_url="/docs",        # Swagger UI; None — отключить
    redoc_url="/redoc",
)
\`\`\`

Параметры \`title\`, \`description\`, \`version\` попадают в схему OpenAPI и в автоматическую документацию. Объект \`app\` хранит таблицу маршрутов, обработчики исключений, middleware и зависимости. Имя переменной может быть любым, но команда запуска должна на него указывать: \`uvicorn main:app\`.

## Операции пути (Path Operations)
**Путь** (path) — часть адреса после домена: \`/items/5\`. **Операция** — HTTP-метод: GET, POST, PUT, PATCH, DELETE. Пара «метод + путь» в терминах FastAPI называется **операцией пути**, а функция под декоратором — **функцией операции пути** (обработчиком).

\`\`\`python
@app.get("/items")            # прочитать список
def list_items(): ...

@app.post("/items")           # создать
def create_item(): ...

@app.put("/items/{item_id}")  # заменить целиком
def replace_item(item_id: int): ...

@app.patch("/items/{item_id}")  # изменить частично
def update_item(item_id: int): ...

@app.delete("/items/{item_id}")  # удалить
def delete_item(item_id: int): ...
\`\`\`

Один и тот же путь может обслуживаться разными функциями для разных методов. Если путь существует, но метод не объявлен, клиент получит **405 Method Not Allowed**; если пути нет совсем — **404 Not Found**. Смоделируем таблицу маршрутов словарём:

\`\`\`python
routes = {("GET", "/items"): "list_items", ("POST", "/items"): "create_item"}

def dispatch(method, path):
    if (method, path) in routes:
        return routes[(method, path)]
    if any(p == path for m, p in routes):
        return "405 Method Not Allowed"
    return "404 Not Found"

print(dispatch("GET", "/items"))     # list_items
print(dispatch("DELETE", "/items"))  # 405 Method Not Allowed
print(dispatch("GET", "/users"))     # 404 Not Found
\`\`\`

У декоратора есть полезные параметры: \`status_code\` (код успешного ответа), \`tags\` (группа в документации), \`summary\` и \`description\`, \`response_model\`, \`deprecated=True\`.

## Маршруты и APIRouter (Routes)
Держать сотни обработчиков в одном \`main.py\` неудобно. \`APIRouter\` — это «мини-приложение» с теми же декораторами, которое потом подключают к главному:

\`\`\`python
# routers/users.py
from fastapi import APIRouter

router = APIRouter(prefix="/users", tags=["users"])

@router.get("/")              # итоговый путь: /api/v1/users/
def list_users():
    return []

@router.get("/{user_id}")     # итоговый путь: /api/v1/users/{user_id}
def get_user(user_id: int):
    return {"id": user_id}
\`\`\`

\`\`\`python
# main.py
from fastapi import FastAPI
from routers import users

app = FastAPI()
app.include_router(users.router, prefix="/api/v1")
\`\`\`

Итоговый путь = префикс из \`include_router\` + префикс роутера + путь в декораторе. Префикс пишется **с ведущей косой чертой и без завершающей**: \`"/users"\`, а не \`"users/"\`. Маршрутизатору можно задать общие \`tags\`, \`dependencies\` (например, проверку авторизации для всех его маршрутов) и \`responses\`.

Порядок регистрации важен: маршруты проверяются сверху вниз, побеждает **первый** подходящий. Поэтому \`/users/me\` объявляют раньше, чем \`/users/{user_id}\`.

## Параметры пути (Path Parameters) — повторение
Переменная в фигурных скобках шаблона становится аргументом функции с тем же именем. Аннотация типа включает преобразование и проверку:

\`\`\`python
from typing import Annotated
from fastapi import Path

@app.get("/items/{item_id}")
def read_item(item_id: Annotated[int, Path(ge=1, title="ID товара")]):
    return {"item_id": item_id}
\`\`\`

\`GET /items/abc\` → 422, \`GET /items/0\` → 422 (нарушено \`ge=1\`). Параметры пути **всегда обязательны**: без значения путь просто не совпадёт с шаблоном.

## Параметры запроса (Query Parameters) — повторение
Аргументы функции, которых нет в шаблоне пути и которые имеют простой тип (\`int\`, \`str\`, \`float\`, \`bool\`, списки), FastAPI берёт из строки запроса:

\`\`\`python
from fastapi import Query

@app.get("/items")
def list_items(
    q: Annotated[str | None, Query(max_length=50)] = None,
    skip: int = 0,
    limit: Annotated[int, Query(le=100)] = 10,
):
    return {"q": q, "skip": skip, "limit": limit}
\`\`\`

Есть значение по умолчанию — параметр необязательный; нет — обязательный, и его отсутствие даёт 422.

## Тело запроса (Request Body)
Для POST, PUT и PATCH данные передаются в **теле** запроса, обычно в формате JSON. В FastAPI тело описывают классом-наследником \`pydantic.BaseModel\`:

\`\`\`python
from pydantic import BaseModel

class ItemCreate(BaseModel):
    name: str
    price: float
    tax: float | None = None      # необязательное поле

@app.post("/items", status_code=201)
def create_item(item: ItemCreate):
    total = item.price + (item.tax or 0)
    return {"name": item.name, "total": total}
\`\`\`

Что делает FastAPI, получив запрос:
- читает тело и разбирает JSON (испорченный JSON → 422 с ошибкой \`json_invalid\`);
- проверяет, что есть все обязательные поля и что типы подходят, при необходимости преобразует (\`"9.5"\` → \`9.5\`);
- создаёт объект \`ItemCreate\` и передаёт его в функцию — дальше вы работаете с атрибутами \`item.name\`, \`item.price\`;
- при ошибках возвращает 422 со списком: где (\`loc\`), что не так (\`msg\`), какого типа ошибка (\`type\`).

Как FastAPI решает, откуда брать аргумент:
- имя есть в шаблоне пути → **параметр пути**;
- простой тип (\`int\`, \`str\`, \`float\`, \`bool\`, \`list[str]\`...) → **параметр запроса**;
- тип — модель Pydantic → **тело запроса**.

Смоделируем проверку тела на чистом Python:

\`\`\`python
import json

FIELDS = {"name": (str, True), "price": (float, True), "tax": (float, False)}

def validate(raw):
    data = json.loads(raw)
    errors = []
    for field, (typ, required) in FIELDS.items():
        if field not in data:
            if required:
                errors.append(f"body.{field}: Field required")
            continue
        try:
            data[field] = typ(data[field])
        except (TypeError, ValueError):
            errors.append(f"body.{field}: invalid {typ.__name__}")
    return errors or data

print(validate('{"name": "Pen", "price": "9.5"}'))  # {'name': 'Pen', 'price': 9.5}
print(validate('{"name": "Pen"}'))                  # ['body.price: Field required']
\`\`\`

Можно принимать несколько моделей сразу (\`item: Item, user: User\` — тогда тело ожидается в виде \`{"item": {...}, "user": {...}}\`) и смешивать тело с параметрами пути и запроса. Для одиночного значения в теле используют \`Body()\`: \`importance: Annotated[int, Body()]\`.

> У GET-запросов тела нет: данные для чтения передавайте через путь и строку запроса.

## Заголовки (Headers)
Заголовки HTTP — пары «имя: значение», которые сопровождают запрос: \`User-Agent\`, \`Accept-Language\`, \`Authorization\`, собственные вроде \`X-Request-ID\`. Чтобы получить заголовок, объявите параметр с \`Header()\`:

\`\`\`python
from fastapi import Header

@app.get("/whoami")
def whoami(
    user_agent: Annotated[str | None, Header()] = None,
    x_request_id: Annotated[str | None, Header()] = None,
):
    return {"ua": user_agent, "request_id": x_request_id}
\`\`\`

Важные детали:
- имена заголовков **не зависят от регистра**: \`user-agent\`, \`User-Agent\` и \`USER-AGENT\` — один заголовок;
- в Python в именах переменных нельзя использовать дефис, поэтому FastAPI автоматически заменяет \`_\` на \`-\`: параметр \`user_agent\` читает заголовок \`User-Agent\` (отключается через \`Header(convert_underscores=False)\`);
- повторяющийся заголовок можно получить списком: \`x_token: Annotated[list[str] | None, Header()] = None\`.

\`\`\`python
headers = {"User-Agent": "curl/8.0", "X-Request-ID": "abc-1"}

def get_header(param_name, headers):
    wanted = param_name.replace("_", "-").lower()
    for name, value in headers.items():
        if name.lower() == wanted:
            return value
    return None

print(get_header("user_agent", headers))    # curl/8.0
print(get_header("x_request_id", headers))  # abc-1
print(get_header("accept", headers))        # None
\`\`\`

## Cookies
Cookie — небольшие пары «имя=значение», которые сервер просит браузер сохранить (заголовок ответа \`Set-Cookie\`), а браузер потом отправляет обратно в каждом запросе одним заголовком \`Cookie: session=abc; theme=dark\`. Читаются через \`Cookie()\`:

\`\`\`python
from fastapi import Cookie, Response

@app.get("/prefs")
def prefs(theme: Annotated[str | None, Cookie()] = None):
    return {"theme": theme or "light"}

@app.post("/login")
def login(response: Response):
    response.set_cookie(key="session", value="abc123",
                        httponly=True, secure=True, samesite="lax", max_age=3600)
    return {"ok": True}
\`\`\`

Параметр \`response: Response\` в аргументах даёт доступ к объекту ответа, чтобы добавить заголовки и cookie. Флаги безопасности:
- \`httponly=True\` — JavaScript на странице не прочитает cookie (защита от кражи через XSS);
- \`secure=True\` — отправлять только по HTTPS;
- \`samesite="lax"\` — не отправлять при большинстве запросов с чужих сайтов (защита от CSRF);
- \`max_age\` — срок жизни в секундах.

Разобрать заголовок \`Cookie\` помогает стандартный модуль \`http.cookies\`:

\`\`\`python
from http.cookies import SimpleCookie

c = SimpleCookie()
c.load("session=abc123; theme=dark")
print(c["theme"].value)               # dark
print({k: m.value for k, m in c.items()})  # {'session': 'abc123', 'theme': 'dark'}
\`\`\`

> Никогда не храните в cookie пароли и важные данные открытым текстом: клиент может прочитать и подменить их.

## Формы (Forms)
HTML-форма \`<form method="post">\` по умолчанию отправляет данные не в JSON, а в формате \`application/x-www-form-urlencoded\` — так же, как строка запроса: \`username=ann&password=s%40cret\`. Для таких полей используют \`Form()\` (нужен пакет \`python-multipart\`):

\`\`\`python
from fastapi import Form

@app.post("/login")
def login(
    username: Annotated[str, Form()],
    password: Annotated[str, Form(min_length=8)],
):
    return {"username": username}
\`\`\`

Нельзя в одном обработчике принимать и JSON-модель, и \`Form\` — у запроса один формат тела (\`Content-Type\`). Формы — стандартный способ входа в OAuth2 (следующий урок): там логин и пароль приходят именно полями формы. Разбор такого тела на чистом Python:

\`\`\`python
from urllib.parse import parse_qs

body = "username=ann&password=s%40cret&remember=on"
fields = {k: v[0] for k, v in parse_qs(body).items()}
print(fields)  # {'username': 'ann', 'password': 's@cret', 'remember': 'on'}
\`\`\`

\`parse_qs\` сам декодирует \`%40\` → \`@\` и \`+\` → пробел.

## Загрузка файлов (File Uploads)
Файлы отправляются в формате \`multipart/form-data\`: тело делится на части, каждая со своими заголовками (имя поля, имя файла, тип содержимого). В FastAPI два способа принять файл:

\`\`\`python
from fastapi import File, UploadFile

@app.post("/files")
def upload_small(file: Annotated[bytes, File()]):
    return {"size": len(file)}             # весь файл в памяти

@app.post("/uploads")
async def upload(file: UploadFile):
    content = await file.read()            # байты
    return {
        "filename": file.filename,         # имя файла у клиента
        "content_type": file.content_type, # например image/png
        "size": len(content),
    }
\`\`\`

\`bytes\` подходит только для маленьких файлов — всё содержимое сразу в памяти. \`UploadFile\` хранит файл во временном «спулинге»: до определённого размера в памяти, дальше — на диске, и даёт асинхронные методы \`read\`, \`write\`, \`seek\`, \`close\`. Несколько файлов: \`files: list[UploadFile]\`. Файл можно сочетать с полями \`Form\` в одном запросе.

Проверки, которые нужно делать самому:
- **размер** — ограничьте максимальный размер (слишком большой → 413 Content Too Large);
- **тип** — проверяйте расширение и \`content_type\` по белому списку (неподходящий → 415 Unsupported Media Type);
- **имя** — не используйте \`filename\` клиента как путь на диске: в нём может быть \`../../etc/passwd\`. Генерируйте своё имя (например, \`uuid4().hex\`) и берите от исходного только проверенное расширение.

\`\`\`python
import mimetypes, os

name = "../../report.PDF"
safe = os.path.basename(name)                  # report.PDF
ext = os.path.splitext(safe)[1].lower()        # .pdf
print(safe, ext, mimetypes.guess_type(safe)[0])  # report.PDF .pdf application/pdf
\`\`\`

## Модели ответа (Response Models)
Модель ответа описывает, **что** API возвращает. Её задают аннотацией возвращаемого типа или параметром \`response_model\`:

\`\`\`python
class UserIn(BaseModel):
    username: str
    email: str
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    email: str

@app.post("/users", response_model=UserOut, status_code=201)
def create_user(user: UserIn):
    db_user = {"id": 1, **user.model_dump()}   # содержит password!
    return db_user                              # но клиент его не увидит
\`\`\`

Зачем это нужно:
- **фильтрация** — в ответ попадают только поля модели; пароль и служебные поля отбрасываются, даже если вы вернули их по ошибке;
- **проверка** — если обработчик вернул данные без обязательного поля, это ошибка сервера (500), а не тихо испорченный ответ;
- **документация** — схема ответа появляется в \`/docs\`, клиенты знают, чего ждать.

Отдельные модели для входа и выхода (\`UserIn\`, \`UserOut\`) — стандартная практика: у клиента при создании есть пароль, а наружу он не уходит никогда. Полезные параметры декоратора: \`response_model_exclude_unset=True\` (не выводить поля, которые не были заданы явно), \`response_model_exclude_none=True\` (убрать поля со значением \`None\`), \`response_model_include\` и \`response_model_exclude\` (наборы имён полей).

Модель ответа для списка: \`response_model=list[UserOut]\`. Фильтрацию легко смоделировать:

\`\`\`python
OUT_FIELDS = ["id", "username", "email"]
db_user = {"id": 1, "username": "ann", "email": "a@x.io", "password": "hash"}
print({f: db_user.get(f) for f in OUT_FIELDS})
# {'id': 1, 'username': 'ann', 'email': 'a@x.io'}
\`\`\`

## Типичные ошибки и советы
- Забыли установить \`python-multipart\` — \`Form\` и \`File\` падают с ошибкой при старте.
- Объявили модель Pydantic в аргументах GET-обработчика — FastAPI ждёт тело, которого у GET нет. Для фильтров используйте параметры запроса.
- Ожидали, что параметр \`user_agent: str\` прочитает заголовок, а забыли \`Header()\` — тогда это параметр запроса.
- Возвращают из обработчика объект пользователя без \`response_model\` — пароль утекает клиенту.
- Используют имя загруженного файла как путь на диске — уязвимость обхода каталогов.
- Ставят \`/users/{user_id}\` раньше \`/users/me\` — второй маршрут никогда не сработает.
- Делят приложение на роутеры по предметным областям (\`users\`, \`items\`, \`orders\`) и подключают их в \`main.py\` с общим префиксом версии \`/api/v1\`.`,
    tasks: [
      {
        "q": "Смоделируйте таблицу операций пути. В первой строке — число n, далее n строк вида «МЕТОД путь имя_функции». Последняя строка — запрос «МЕТОД путь». Выведите имя функции-обработчика; если путь есть, но метода для него нет — «405 Method Not Allowed»; если пути нет — «404 Not Found». Пути сравниваются буквально.\n\nПример ввода:\n2\nGET /items list_items\nPOST /items create_item\nDELETE /items\nПример вывода:\n405 Method Not Allowed",
        "lang": "python",
        "solution": "n = int(input())\nroutes = {}\nfor _ in range(n):\n    method, path, name = input().split()\n    routes[(method, path)] = name\nmethod, path = input().split()\nif (method, path) in routes:\n    print(routes[(method, path)])\nelif any(p == path for _, p in routes):\n    print(\"405 Method Not Allowed\")\nelse:\n    print(\"404 Not Found\")",
        "method": "Ключ словаря — кортеж (метод, путь). Сначала ищем точное совпадение. Если его нет, проверяем, известен ли путь хоть с каким-то методом: тогда это 405, иначе 404. Именно так различает ошибки Starlette, на котором построен FastAPI.",
        "tests": [
          {
            "input": "2\nGET /items list_items\nPOST /items create_item\nDELETE /items",
            "expected": "405 Method Not Allowed"
          },
          {
            "input": "2\nGET /items list_items\nPOST /items create_item\nPOST /items",
            "expected": "create_item"
          },
          {
            "input": "1\nGET /items list_items\nGET /users",
            "expected": "404 Not Found"
          }
        ]
      },
      {
        "q": "Вычислите итоговые пути маршрутов при подключении APIRouter. Первая строка — префикс из include_router (может быть пустой), вторая — префикс роутера, третья — число n, далее n путей из декораторов. Итоговый путь = склейка трёх частей; лишние косые черты на стыках убираются, путь начинается с «/». Путь «/» в декораторе даёт префикс без завершающей черты. Выведите итоговые пути по одному в строке.\n\nПример ввода:\n/api/v1\n/users\n2\n/\n/{user_id}\nПример вывода:\n/api/v1/users\n/api/v1/users/{user_id}",
        "lang": "python",
        "solution": "outer = input().strip()\ninner = input().strip()\nn = int(input())\nfor _ in range(n):\n    path = input().strip()\n    parts = [p.strip(\"/\") for p in (outer, inner, path)]\n    parts = [p for p in parts if p]\n    print(\"/\" + \"/\".join(parts))",
        "method": "Каждую часть очищаем от косых черт по краям методом strip(\"/\"), пустые части выбрасываем и соединяем через «/», добавляя ведущую черту. Так стыки вроде «/api/v1/» + «/users» не дают двойных черт. В реальном FastAPI префикс всегда пишут с ведущей и без завершающей косой черты.",
        "tests": [
          {
            "input": "/api/v1\n/users\n2\n/\n/{user_id}",
            "expected": "/api/v1/users\n/api/v1/users/{user_id}"
          },
          {
            "input": "\n/items/\n3\n/{item_id}\n/{item_id}/reviews\nsearch",
            "expected": "/items/{item_id}\n/items/{item_id}/reviews\n/items/search"
          },
          {
            "input": "/v2/\nadmin\n1\n/",
            "expected": "/v2/admin"
          }
        ]
      },
      {
        "q": "FastAPI читает заголовки без учёта регистра и превращает «_» в имени параметра в «-». Первая строка — имя параметра функции (например, user_agent). Далее — строки заголовков вида «Имя: значение» до конца ввода. Выведите значение нужного заголовка (без пробелов по краям). Если заголовок повторяется, выведите все значения через запятую с пробелом. Если его нет — «None».\n\nПример ввода:\nuser_agent\nHost: shop.local\nUser-Agent: curl/8.0\nПример вывода:\ncurl/8.0",
        "lang": "python",
        "solution": "import sys\n\nlines = sys.stdin.read().split(\"\\n\")\nparam = lines[0].strip()\nwanted = param.replace(\"_\", \"-\").lower()\nvalues = []\nfor line in lines[1:]:\n    if \":\" not in line:\n        continue\n    name, value = line.split(\":\", 1)\n    if name.strip().lower() == wanted:\n        values.append(value.strip())\nprint(\", \".join(values) if values else \"None\")",
        "method": "Имя параметра переводим в имя заголовка: заменяем подчёркивания на дефисы и приводим к нижнему регистру. Каждую строку делим по первому двоеточию (split(\":\", 1)) — в значении тоже может быть двоеточие, например во времени или адресе. Сравниваем имена в нижнем регистре.",
        "tests": [
          {
            "input": "user_agent\nHost: shop.local\nUser-Agent: curl/8.0",
            "expected": "curl/8.0"
          },
          {
            "input": "x_token\nX-TOKEN: aaa\nAccept: */*\nx-token: bbb",
            "expected": "aaa, bbb"
          },
          {
            "input": "accept_language\nHost: example.com\nDate: 12:00",
            "expected": "None"
          }
        ]
      },
      {
        "q": "Разберите заголовок Cookie. Первая строка — значение заголовка, например «session=abc123; theme=dark». Вторая строка — имена cookie через пробел, которые ожидает обработчик. Для каждого имени выведите «имя=значение» или «имя=None», если такой cookie нет. Используйте модуль http.cookies.\n\nПример ввода:\nsession=abc123; theme=dark\ntheme lang\nПример вывода:\ntheme=dark\nlang=None",
        "lang": "python",
        "solution": "from http.cookies import SimpleCookie\n\nheader = input().strip()\nnames = input().split()\njar = SimpleCookie()\njar.load(header)\nfor name in names:\n    value = jar[name].value if name in jar else None\n    print(f\"{name}={value}\")",
        "method": "SimpleCookie.load разбирает строку заголовка Cookie в словарь объектов Morsel; значение лежит в атрибуте .value. Отсутствующий cookie в FastAPI превращается в значение по умолчанию параметра — здесь None.",
        "tests": [
          {
            "input": "session=abc123; theme=dark\ntheme lang",
            "expected": "theme=dark\nlang=None"
          },
          {
            "input": "a=1; b=2; c=3\nc a",
            "expected": "c=3\na=1"
          },
          {
            "input": "uid=42\nsession uid",
            "expected": "session=None\nuid=42"
          }
        ]
      },
      {
        "q": "Обработайте тело HTML-формы (application/x-www-form-urlencoded) для входа. На вход — одна строка тела. Обязательные поля: username и password (password не короче 8 символов). Если всё в порядке, выведите «200 Welcome, <username>». Иначе выведите «422» и далее по одной строке на каждую ошибку в порядке username, password: «form.<поле>: Field required» или «form.password: String should have at least 8 characters».\n\nПример ввода:\nusername=ann&password=s%40cret123\nПример вывода:\n200 Welcome, ann",
        "lang": "python",
        "solution": "from urllib.parse import parse_qs\n\nbody = input().strip()\ndata = {k: v[0] for k, v in parse_qs(body).items()}\nerrors = []\nif \"username\" not in data:\n    errors.append(\"form.username: Field required\")\nif \"password\" not in data:\n    errors.append(\"form.password: Field required\")\nelif len(data[\"password\"]) < 8:\n    errors.append(\"form.password: String should have at least 8 characters\")\nif errors:\n    print(\"422\")\n    print(\"\\n\".join(errors))\nelse:\n    print(f\"200 Welcome, {data['username']}\")",
        "method": "Тело формы имеет тот же формат, что и строка запроса, поэтому подходит parse_qs: он декодирует %40 в «@» и «+» в пробел. Ошибки собираем в список, а не останавливаемся на первой — FastAPI тоже возвращает все ошибки проверки сразу.",
        "tests": [
          {
            "input": "username=ann&password=s%40cret123",
            "expected": "200 Welcome, ann"
          },
          {
            "input": "password=short",
            "expected": "422\nform.username: Field required\nform.password: String should have at least 8 characters"
          },
          {
            "input": "username=Bob+Smith&password=12345678",
            "expected": "200 Welcome, Bob Smith"
          }
        ]
      },
      {
        "q": "Проверьте тело запроса JSON по модели Item: name — строка (обязательное), price — число (обязательное, int или float, но не bool и не строка), tax — число или null (необязательное, по умолчанию null). Лишние поля игнорируются. На вход — строка JSON. Если тело корректно, выведите JSON вида {\"name\": ..., \"price\": ..., \"tax\": ...} (price и tax приведены к float, tax может быть null). Иначе выведите «422» и по строке на ошибку в порядке полей name, price, tax: «body.<поле>: Field required» или «body.<поле>: wrong type». Если JSON испорчен — «422 json_invalid».\n\nПример ввода:\n{\"name\": \"Pen\", \"price\": 3}\nПример вывода:\n{\"name\": \"Pen\", \"price\": 3.0, \"tax\": null}",
        "lang": "python",
        "solution": "import json\n\nraw = input()\ntry:\n    data = json.loads(raw)\nexcept json.JSONDecodeError:\n    print(\"422 json_invalid\")\nelse:\n    def is_number(v):\n        return isinstance(v, (int, float)) and not isinstance(v, bool)\n\n    errors = []\n    if \"name\" not in data:\n        errors.append(\"body.name: Field required\")\n    elif not isinstance(data[\"name\"], str):\n        errors.append(\"body.name: wrong type\")\n    if \"price\" not in data:\n        errors.append(\"body.price: Field required\")\n    elif not is_number(data[\"price\"]):\n        errors.append(\"body.price: wrong type\")\n    tax = data.get(\"tax\")\n    if tax is not None and not is_number(tax):\n        errors.append(\"body.tax: wrong type\")\n    if errors:\n        print(\"422\")\n        print(\"\\n\".join(errors))\n    else:\n        item = {\"name\": data[\"name\"], \"price\": float(data[\"price\"]),\n                \"tax\": None if tax is None else float(tax)}\n        print(json.dumps(item))",
        "method": "Сначала разбираем JSON — синтаксическая ошибка ловится отдельно. Затем проверяем каждое поле: наличие обязательных и тип. bool в Python — подкласс int, поэтому True пришлось бы считать числом; явно исключаем его. Необязательное tax по умолчанию None, который json.dumps выводит как null.",
        "tests": [
          {
            "input": "{\"name\": \"Pen\", \"price\": 3}",
            "expected": "{\"name\": \"Pen\", \"price\": 3.0, \"tax\": null}"
          },
          {
            "input": "{\"price\": \"10\", \"tax\": 1.5, \"color\": \"red\"}",
            "expected": "422\nbody.name: Field required\nbody.price: wrong type"
          },
          {
            "input": "{\"name\": \"Pen\", \"price\": 2.5",
            "expected": "422 json_invalid"
          }
        ]
      },
      {
        "q": "Отфильтруйте ответ по модели ответа. Первая строка — имена полей модели UserOut через пробел. Вторая строка — JSON-объект, который вернул обработчик (в нём могут быть лишние поля, например password). Выведите JSON только с полями модели в порядке их объявления; отсутствующее поле — null. Если в третьей строке стоит «exclude_none», уберите поля со значением null.\n\nПример ввода:\nid username email\n{\"id\": 1, \"username\": \"ann\", \"password\": \"x\"}\nПример вывода:\n{\"id\": 1, \"username\": \"ann\", \"email\": null}",
        "lang": "python",
        "solution": "import json\n\nfields = input().split()\ndata = json.loads(input())\ntry:\n    flag = input().strip()\nexcept EOFError:\n    flag = \"\"\nresult = {f: data.get(f) for f in fields}\nif flag == \"exclude_none\":\n    result = {k: v for k, v in result.items() if v is not None}\nprint(json.dumps(result, ensure_ascii=False))",
        "method": "Модель ответа работает как фильтр: в результат попадают только объявленные поля, всё остальное (пароль, служебные данные) отбрасывается. Генератор словаря с data.get(f) сохраняет порядок полей модели. Параметр response_model_exclude_none=True в FastAPI убирает поля со значением None.",
        "tests": [
          {
            "input": "id username email\n{\"id\": 1, \"username\": \"ann\", \"password\": \"x\"}",
            "expected": "{\"id\": 1, \"username\": \"ann\", \"email\": null}"
          },
          {
            "input": "id title\n{\"title\": \"Книга\", \"id\": 7, \"secret\": true}",
            "expected": "{\"id\": 7, \"title\": \"Книга\"}"
          },
          {
            "input": "id username email\n{\"id\": 2, \"username\": \"bob\", \"email\": null, \"password\": \"y\"}\nexclude_none",
            "expected": "{\"id\": 2, \"username\": \"bob\"}"
          }
        ]
      },
      {
        "q": "Проверьте загружаемый файл. Первая строка — имя файла от клиента (может содержать путь), вторая — размер в байтах. Разрешены расширения .png, .jpg, .jpeg, .pdf (без учёта регистра), максимум 1 048 576 байт. Выведите: «415 Unsupported Media Type», если расширение не разрешено; иначе «413 Content Too Large», если файл больше лимита; иначе «201 <безопасное имя> <тип>», где безопасное имя — имя без каталогов (os.path.basename, с учётом и «/», и «\\»), а тип — результат mimetypes.guess_type.\n\nПример ввода:\n../../photo.PNG\n2048\nПример вывода:\n201 photo.PNG image/png",
        "lang": "python",
        "solution": "import mimetypes\nimport os\n\nname = input().strip()\nsize = int(input())\nALLOWED = {\".png\", \".jpg\", \".jpeg\", \".pdf\"}\nLIMIT = 1_048_576\nsafe = os.path.basename(name.replace(\"\\\\\", \"/\"))\next = os.path.splitext(safe)[1].lower()\nif ext not in ALLOWED:\n    print(\"415 Unsupported Media Type\")\nelif size > LIMIT:\n    print(\"413 Content Too Large\")\nelse:\n    kind = mimetypes.guess_type(safe.lower())[0]\n    print(f\"201 {safe} {kind}\")",
        "method": "Имя от клиента нельзя использовать как путь: заменяем обратные косые черты на прямые и берём basename — так отрезаются «../» и каталоги. Расширение проверяем по белому списку в нижнем регистре. Сначала проверяем тип (415), затем размер (413). guess_type определяет MIME-тип по расширению.",
        "tests": [
          {
            "input": "../../photo.PNG\n2048",
            "expected": "201 photo.PNG image/png"
          },
          {
            "input": "C:\\Users\\ann\\scan.pdf\n2000000",
            "expected": "413 Content Too Large"
          },
          {
            "input": "report.exe\n10",
            "expected": "415 Unsupported Media Type"
          }
        ]
      },
      {
        "q": "Определите, откуда FastAPI возьмёт каждый аргумент обработчика. Первая строка — шаблон пути, например /items/{item_id}. Вторая строка — имена моделей Pydantic через пробел (может быть пустой). Далее до конца ввода — аргументы вида «имя: тип». Правило: имя есть в шаблоне пути → path; тип — одна из моделей → body; иначе → query. Выведите «имя -> источник» для каждого аргумента.\n\nПример ввода:\n/items/{item_id}\nItem\nitem_id: int\nitem: Item\nq: str\nПример вывода:\nitem_id -> path\nitem -> body\nq -> query",
        "lang": "python",
        "solution": "import re\nimport sys\n\ntemplate = input().strip()\nmodels = set(input().split())\npath_params = set(re.findall(r\"\\{(\\w+)(?::\\w+)?\\}\", template))\nfor line in sys.stdin.read().split(\"\\n\"):\n    if \":\" not in line:\n        continue\n    name, typ = (part.strip() for part in line.split(\":\", 1))\n    if name in path_params:\n        source = \"path\"\n    elif typ in models:\n        source = \"body\"\n    else:\n        source = \"query\"\n    print(f\"{name} -> {source}\")",
        "method": "Регулярное выражение \\{(\\w+)(?::\\w+)?\\} находит имена переменных в шаблоне, в том числе с конвертером вида {file_path:path}. Дальше порядок проверок повторяет правила FastAPI: сначала путь, затем модель Pydantic (тело), всё остальное с простым типом — строка запроса.",
        "tests": [
          {
            "input": "/items/{item_id}\nItem\nitem_id: int\nitem: Item\nq: str",
            "expected": "item_id -> path\nitem -> body\nq -> query"
          },
          {
            "input": "/users/{user_id}/orders/{order_id}\nOrder User\nuser_id: int\norder_id: str\norder: Order\nlimit: int",
            "expected": "user_id -> path\norder_id -> path\norder -> body\nlimit -> query"
          },
          {
            "input": "/files/{file_path:path}\n\nfile_path: str\ndownload: bool",
            "expected": "file_path -> path\ndownload -> query"
          }
        ]
      },
      {
        "q": "Напишите на настоящем FastAPI (у себя на компьютере) модуль routers/profile.py с APIRouter(prefix=\"/profile\", tags=[\"profile\"]) и подключите его в main.py с префиксом /api. Роутер содержит: POST /avatar — принимает поле формы username (Form) и файл avatar (UploadFile), проверяет тип image/png или image/jpeg (иначе HTTPException 415) и возвращает имя пользователя, имя файла и размер; GET /me — читает заголовок X-Request-ID и cookie theme и возвращает их; модель ответа для /avatar — AvatarOut(username, filename, size). Проверьте работу в /docs.",
        "lang": "python",
        "check": false,
        "solution": "# routers/profile.py\nfrom typing import Annotated\n\nfrom fastapi import APIRouter, Cookie, Form, Header, HTTPException, UploadFile\nfrom pydantic import BaseModel\n\nrouter = APIRouter(prefix=\"/profile\", tags=[\"profile\"])\n\n\nclass AvatarOut(BaseModel):\n    username: str\n    filename: str\n    size: int\n\n\n@router.post(\"/avatar\", response_model=AvatarOut, status_code=201)\nasync def upload_avatar(username: Annotated[str, Form()], avatar: UploadFile):\n    if avatar.content_type not in (\"image/png\", \"image/jpeg\"):\n        raise HTTPException(status_code=415, detail=\"Только PNG или JPEG\")\n    content = await avatar.read()\n    return {\"username\": username, \"filename\": avatar.filename, \"size\": len(content),\n            \"content_type\": avatar.content_type}   # лишнее поле отфильтрует модель\n\n\n@router.get(\"/me\")\ndef me(\n    x_request_id: Annotated[str | None, Header()] = None,\n    theme: Annotated[str | None, Cookie()] = None,\n):\n    return {\"request_id\": x_request_id, \"theme\": theme or \"light\"}\n\n\n# main.py\nfrom fastapi import FastAPI\nfrom routers import profile\n\napp = FastAPI(title=\"Profile API\")\napp.include_router(profile.router, prefix=\"/api\")\n# итоговые пути: POST /api/profile/avatar, GET /api/profile/me",
        "method": "Роутер собирает связанные маршруты в отдельном модуле; итоговый путь складывается из префикса include_router и префикса роутера. Form и UploadFile требуют пакет python-multipart (он входит в fastapi[standard]). Header сам переводит x_request_id в X-Request-ID. response_model отбрасывает поле content_type, которого нет в AvatarOut. Запуск: fastapi dev main.py, затем откройте http://127.0.0.1:8000/docs и попробуйте загрузить картинку."
      }
    ],
    quiz: [
      {
        "q": "Какой пакет нужен FastAPI для разбора форм и загружаемых файлов?",
        "o": [
          "requests",
          "python-multipart",
          "jinja2",
          "aiofiles"
        ],
        "a": 1,
        "e": "Form и File/UploadFile разбирают тело через python-multipart; он входит в набор fastapi[standard]."
      },
      {
        "q": "Что называют «операцией пути» в FastAPI?",
        "o": [
          "Функцию, изменяющую путь к файлу",
          "Middleware",
          "Пару «HTTP-метод + путь», например GET /items",
          "Префикс роутера"
        ],
        "a": 2,
        "e": "Операция — это метод (GET, POST…), путь — адрес; вместе они определяют, какой обработчик вызвать."
      },
      {
        "q": "Роутер создан с prefix=\"/users\", подключён через include_router(router, prefix=\"/api\"), а обработчик объявлен как @router.get(\"/{user_id}\"). Какой итоговый путь?",
        "o": [
          "/users/{user_id}",
          "/api/{user_id}",
          "/{user_id}/users/api",
          "/api/users/{user_id}"
        ],
        "a": 3,
        "e": "Префиксы складываются снаружи внутрь: префикс include_router, затем префикс роутера, затем путь декоратора."
      },
      {
        "q": "Путь /items существует только для GET. Что получит клиент на DELETE /items?",
        "o": [
          "405 Method Not Allowed",
          "404 Not Found",
          "422 Unprocessable Entity",
          "200 OK"
        ],
        "a": 0,
        "e": "Путь найден, но метод для него не объявлен — это 405, а не 404."
      },
      {
        "q": "Аргумент обработчика item: Item, где Item — модель Pydantic. Откуда FastAPI возьмёт его значение?",
        "o": [
          "Из строки запроса",
          "Из тела запроса (JSON)",
          "Из заголовков",
          "Из cookie"
        ],
        "a": 1,
        "e": "Модели Pydantic FastAPI читает из тела запроса; простые типы без Header/Cookie/Form — из строки запроса."
      },
      {
        "q": "Какой заголовок прочитает параметр x_request_id: Annotated[str | None, Header()] = None?",
        "o": [
          "x_request_id",
          "X_Request_Id",
          "X-Request-ID (без учёта регистра)",
          "Никакой: подчёркивания недопустимы"
        ],
        "a": 2,
        "e": "Header() заменяет подчёркивания на дефисы, а имена заголовков HTTP не зависят от регистра."
      },
      {
        "q": "Зачем ставить cookie флаг httponly=True?",
        "o": [
          "Чтобы cookie передавалась только по HTTP без S",
          "Чтобы ускорить загрузку",
          "Чтобы cookie жила дольше",
          "Чтобы JavaScript на странице не мог её прочитать"
        ],
        "a": 3,
        "e": "HttpOnly защищает, например, cookie сессии от кражи через XSS; передачу только по HTTPS задаёт флаг secure."
      },
      {
        "q": "Почему нельзя сохранять загруженный файл по пути из file.filename?",
        "o": [
          "Имя может содержать «../» и записать файл за пределами нужного каталога",
          "filename всегда пустой",
          "Это медленно",
          "FastAPI это запрещает"
        ],
        "a": 0,
        "e": "Имя приходит от клиента и может быть вредоносным. Генерируйте своё имя и берите только проверенное расширение."
      },
      {
        "q": "Чем UploadFile лучше аргумента типа bytes для больших файлов?",
        "o": [
          "Ничем, это одно и то же",
          "Он сжимает файл",
          "Большие файлы он держит во временном файле на диске, а не целиком в памяти",
          "Он автоматически проверяет тип"
        ],
        "a": 2,
        "e": "bytes читает всё в память сразу; UploadFile использует спулинг на диск и даёт асинхронные методы чтения."
      },
      {
        "q": "Обработчик вернул словарь с полем password, а response_model=UserOut, где пароля нет. Что увидит клиент?",
        "o": [
          "Ошибку 500",
          "Ответ без поля password",
          "Ответ с полем password",
          "Ошибку 422"
        ],
        "a": 1,
        "e": "Модель ответа фильтрует данные: наружу уходят только объявленные поля. Это главная защита от утечки лишних данных."
      }
    ]
  },
  {
    id: "fastapi-113-2",
    body: `## О чём этот урок
Вы уже умеете принимать данные из пути, строки запроса, тела, заголовков, cookie, форм и файлов и описывать ответ моделью. Теперь разберём, как сделать API надёжным и удобным в сопровождении: правильные коды состояния, глубокая работа с Pydantic, проверка запросов и ответов, система зависимостей (одна из главных особенностей FastAPI), фоновые задачи, middleware, обработчики исключений и аутентификация по схеме OAuth2.

Как и раньше, в задачах мы моделируем поведение фреймворка на чистом Python — это помогает понять механизм, а не просто запомнить декораторы.

## Коды состояния (Status Codes)
Код состояния — первое, что смотрит клиент. Повторим группы:
- **2xx — успех**: 200 OK (обычный ответ), 201 Created (ресурс создан), 204 No Content (успех без тела, например после удаления);
- **3xx — перенаправление**: 301, 307;
- **4xx — ошибка клиента**: 400 Bad Request, 401 Unauthorized (не аутентифицирован), 403 Forbidden (нет прав), 404 Not Found, 409 Conflict (например, такой логин уже занят), 422 Unprocessable Entity (данные не прошли проверку);
- **5xx — ошибка сервера**: 500 Internal Server Error, 503 Service Unavailable.

В FastAPI код успешного ответа задают в декораторе, а для ошибок выбрасывают \`HTTPException\`:

\`\`\`python
from fastapi import FastAPI, HTTPException, status

app = FastAPI()
items = {1: "Pen"}

@app.post("/items", status_code=status.HTTP_201_CREATED)
def create_item(name: str):
    new_id = max(items) + 1
    items[new_id] = name
    return {"id": new_id, "name": name}

@app.delete("/items/{item_id}", status_code=204)
def delete_item(item_id: int):
    if item_id not in items:
        raise HTTPException(status_code=404, detail="Item not found")
    del items[item_id]
\`\`\`

Константы \`status.HTTP_404_NOT_FOUND\` удобнее «магических чисел»: название говорит само за себя. В стандартной библиотеке есть похожее перечисление:

\`\`\`python
from http import HTTPStatus

s = HTTPStatus(404)
print(s.value, s.phrase)            # 404 Not Found
print(HTTPStatus.CREATED.value)      # 201
\`\`\`

Если нужно выбрать код динамически, добавьте в аргументы \`response: Response\` и присвойте \`response.status_code = 200\`.

## Pydantic
Pydantic — библиотека, которая по аннотациям типов проверяет и преобразует данные. FastAPI использует её для тел запросов, моделей ответа и настроек.

\`\`\`python
from pydantic import BaseModel, Field, EmailStr, field_validator

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=20, pattern=r"^[a-z0-9_]+$")
    email: EmailStr                      # нужен пакет email-validator
    age: int = Field(ge=0, le=150)
    tags: list[str] = []

    @field_validator("username")
    @classmethod
    def not_admin(cls, value: str) -> str:
        if value == "admin":
            raise ValueError("это имя зарезервировано")
        return value

u = UserCreate(username="ann", email="ann@x.io", age="30")
print(u.age, type(u.age))   # 30 <class 'int'>  — строка преобразована
print(u.model_dump())       # {'username': 'ann', 'email': 'ann@x.io', 'age': 30, 'tags': []}
\`\`\`

Главное, что нужно знать:
- \`Field(...)\` задаёт ограничения: \`gt/ge/lt/le\` для чисел, \`min_length/max_length/pattern\` для строк, \`default\`, \`description\`, \`examples\`;
- \`@field_validator\` — своя проверка одного поля, \`@model_validator\` — проверка нескольких полей вместе (например, «пароль и подтверждение совпадают»);
- по умолчанию режим **lax**: \`"30"\` станет \`30\`; строгий режим (\`Field(strict=True)\` или \`model_config = ConfigDict(strict=True)\`) запрещает такие преобразования;
- \`model_dump()\` — в словарь, \`model_dump_json()\` — в строку JSON, \`Model.model_validate(dict)\` — из словаря;
- изменяемые значения по умолчанию (\`[]\`) у Pydantic безопасны: он копирует их для каждого объекта;
- вложенные модели: поле может иметь тип другой модели или \`list[Model]\`.

## Проверка запросов (Request Validation)
Всё, что приходит от клиента, FastAPI проверяет **до** вызова обработчика: параметры пути и запроса, заголовки, тело. Если хоть что-то не так, функция не вызывается, а клиент получает **422** со списком всех ошибок:

\`\`\`text
{
  "detail": [
    {"type": "missing", "loc": ["body", "email"], "msg": "Field required", "input": {...}},
    {"type": "greater_than_equal", "loc": ["body", "age"],
     "msg": "Input should be greater than or equal to 0", "input": -5}
  ]
}
\`\`\`

\`loc\` показывает, где ошибка: источник (\`path\`, \`query\`, \`header\`, \`body\`) и имя поля, в том числе вложенное (\`["body", "address", "zip"]\`). Клиенту удобно сразу увидеть все проблемы, а не исправлять их по одной.

Формат ошибки можно поменять собственным обработчиком \`RequestValidationError\` (см. раздел про обработчики исключений). Смоделируем проверку с ограничениями:

\`\`\`python
def check_age(value):
    try:
        age = int(value)
    except (TypeError, ValueError):
        return "Input should be a valid integer"
    if age < 0:
        return "Input should be greater than or equal to 0"
    return None

print(check_age("30"))   # None
print(check_age("x"))    # Input should be a valid integer
print(check_age(-5))     # Input should be greater than or equal to 0
\`\`\`

## Проверка ответов (Response Validation)
Модель ответа проверяет и то, что **вы** возвращаете. Если обработчик вернул данные, не подходящие под \`response_model\` (нет обязательного поля, неверный тип), FastAPI выбрасывает \`ResponseValidationError\`, и клиент получает **500 Internal Server Error**. Логика такая: ошибка в данных ответа — это ошибка сервера, а не клиента.

\`\`\`python
from pydantic import BaseModel

class ItemOut(BaseModel):
    id: int
    name: str

@app.get("/items/{item_id}", response_model=ItemOut)
def get_item(item_id: int):
    return {"id": item_id}          # нет name → 500, в логе ResponseValidationError
\`\`\`

Это защищает от тихой порчи контракта: лучше явная ошибка, чем клиент, получивший неполные данные. Кроме того, проверка ответа приводит типы: если вы вернули \`"id": "5"\`, клиент получит число \`5\`. Для объектов ORM включают \`model_config = ConfigDict(from_attributes=True)\` — тогда Pydantic читает атрибуты объекта, а не ключи словаря.

## Зависимости (Dependencies)
Многим обработчикам нужно одно и то же: подключение к базе, текущий пользователь, общие параметры пагинации. Чтобы не повторять код, FastAPI предлагает **зависимости** — обычные функции, которые фреймворк вызывает сам и передаёт результат в обработчик через \`Depends\`:

\`\`\`python
from typing import Annotated
from fastapi import Depends

def pagination(skip: int = 0, limit: int = 10):
    return {"skip": skip, "limit": min(limit, 100)}

Page = Annotated[dict, Depends(pagination)]

@app.get("/items")
def list_items(page: Page):
    return {"page": page}

@app.get("/users")
def list_users(page: Page):
    return {"page": page}
\`\`\`

У зависимости могут быть свои параметры (здесь \`skip\` и \`limit\` из строки запроса) — FastAPI разберёт и проверит их так же, как параметры обработчика, и покажет в документации. Зависимостью может быть класс (вызов класса создаёт объект), а также функция-генератор с \`yield\` — для ресурсов, которые надо закрыть:

\`\`\`python
def get_db():
    db = SessionLocal()
    try:
        yield db          # значение для обработчика
    finally:
        db.close()        # выполнится после отправки ответа
\`\`\`

Зависимости, результат которых не нужен (например, проверка ключа), подключают списком: \`@app.get("/admin", dependencies=[Depends(verify_key)])\`, или сразу для роутера: \`APIRouter(dependencies=[...])\`, или для всего приложения: \`FastAPI(dependencies=[...])\`.

## Внедрение зависимостей (Dependency Injection)
**Внедрение зависимостей** (DI) — принцип: функция не создаёт нужные ей объекты сама, а получает их снаружи. Обработчик просто объявляет «мне нужен текущий пользователь», а как его получить, решает система зависимостей. Зависимости могут зависеть от других зависимостей, образуя граф:

\`\`\`python
def get_db(): ...
def get_current_user(token: str = Depends(oauth2_scheme), db=Depends(get_db)): ...
def get_admin(user=Depends(get_current_user)): ...

@app.delete("/users/{user_id}")
def delete_user(user_id: int, admin=Depends(get_admin), db=Depends(get_db)): ...
\`\`\`

Как FastAPI выполняет граф для одного запроса:
- обходит зависимости в глубину и вызывает каждую **раньше** тех, кто от неё зависит;
- **кэширует** результат в пределах запроса: \`get_db\` здесь нужна и \`get_current_user\`, и обработчику, но вызывается один раз (отключается \`Depends(get_db, use_cache=False)\`);
- если зависимость выбросила \`HTTPException\`, обработчик не вызывается.

Смоделируем обход с кэшем:

\`\`\`python
graph = {"handler": ["get_admin", "get_db"], "get_admin": ["get_user"],
         "get_user": ["get_db"], "get_db": []}
done = []

def resolve(name):
    if name in done:
        return                    # уже вычислено — берём из кэша
    for dep in graph[name]:
        resolve(dep)
    done.append(name)

resolve("handler")
print(done)   # ['get_db', 'get_user', 'get_admin', 'handler']
\`\`\`

Плюсы DI: меньше повторов, код обработчика короткий, а главное — зависимости легко **подменить** в тестах.

## Подмена зависимостей (Dependency Overrides)
\`app.dependency_overrides\` — словарь «исходная зависимость → замена». Пока запись есть, везде вместо оригинала вызывается замена. Это основной приём тестирования: вместо настоящей базы — тестовая, вместо проверки токена — готовый пользователь.

\`\`\`python
from fastapi.testclient import TestClient

def fake_user():
    return {"username": "tester", "is_admin": True}

app.dependency_overrides[get_current_user] = fake_user

client = TestClient(app)
response = client.delete("/users/5")
print(response.status_code)

app.dependency_overrides.clear()   # обязательно вернуть всё как было
\`\`\`

Ключ словаря — сама функция-оригинал (объект), а не её имя. Подмена действует и на вложенные зависимости: если заменить \`get_db\`, новая функция будет передана всем, кто её запрашивает.

## Фоновые задачи (Background Tasks)
Иногда после ответа нужно сделать что-то ещё: отправить письмо, записать лог, пересчитать статистику. Клиенту ждать этого незачем. \`BackgroundTasks\` выполняет функции **после отправки ответа**:

\`\`\`python
from fastapi import BackgroundTasks

def send_email(to: str, text: str):
    ...   # долгая операция

@app.post("/register", status_code=201)
def register(email: str, tasks: BackgroundTasks):
    tasks.add_task(send_email, email, "Добро пожаловать!")
    tasks.add_task(print, "зарегистрирован", email)
    return {"ok": True}       # клиент получает ответ сразу
\`\`\`

Задачи выполняются по порядку добавления, в том же процессе. Если фоновая задача упадёт, ответ уже отправлен — клиент об ошибке не узнает, поэтому логируйте исключения внутри задачи. Для тяжёлой или критичной работы (обработка видео, гарантированная доставка писем) используют очереди задач — Celery, RQ, arq.

## Middleware
**Middleware** — код, который оборачивает **каждый** запрос: выполняется до обработчика и после него. Подходит для сквозных задач: логирование, замер времени, заголовки безопасности, идентификатор запроса.

\`\`\`python
import time
from fastapi import Request

@app.middleware("http")
async def add_timing(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)      # дальше по цепочке и в обработчик
    response.headers["X-Process-Time"] = f"{time.perf_counter() - start:.4f}"
    return response
\`\`\`

Middleware вкладываются друг в друга, как слои луковицы. Важно: **добавленный последним оказывается внешним** — он первым видит запрос и последним видит ответ.

\`\`\`python
def make(name, inner):
    def layer(req):
        print("до", name)
        resp = inner(req)
        print("после", name)
        return resp
    return layer

app_call = lambda req: print("обработчик") or "ok"
for name in ["A", "B"]:          # A добавлен первым, B — последним
    app_call = make(name, app_call)
app_call("req")
# до B / до A / обработчик / после A / после B
\`\`\`

Встроенные middleware подключают через \`app.add_middleware(...)\`: \`CORSMiddleware\`, \`GZipMiddleware\`, \`TrustedHostMiddleware\`, \`HTTPSRedirectMiddleware\`. Middleware может и не вызывать \`call_next\`, а сразу вернуть ответ — например, 403 для запрещённого IP.

## Обработчики исключений (Exception Handlers)
\`HTTPException\` превращается в JSON \`{"detail": ...}\` с нужным кодом. Для своих исключений регистрируют обработчик:

\`\`\`python
from fastapi import Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError

class OutOfStock(Exception):
    def __init__(self, item: str):
        self.item = item

@app.exception_handler(OutOfStock)
async def out_of_stock_handler(request: Request, exc: OutOfStock):
    return JSONResponse(status_code=409, content={"error": f"{exc.item} закончился"})

@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"errors": exc.errors()})
\`\`\`

Теперь бизнес-логика просто пишет \`raise OutOfStock("Pen")\`, не думая об HTTP. Обработчик выбирается по классу исключения с учётом наследования: если для самого класса обработчика нет, ищется обработчик ближайшего родителя (по MRO). Необработанное исключение даёт 500, а детали попадают только в лог — клиенту не показывают трассировку стека.

## Аутентификация (Authentication)
**Аутентификация** — проверка, **кто** обращается (логин и пароль, токен). **Авторизация** — проверка, **что** ему разрешено (роль администратора, владелец ресурса). Неаутентифицированный запрос → **401** с заголовком \`WWW-Authenticate\`; аутентифицированный, но без прав → **403**.

Основные способы:
- **API-ключ** в заголовке (\`X-API-Key\`) — для сервисов;
- **HTTP Basic** — логин и пароль в заголовке \`Authorization: Basic base64(логин:пароль)\`, только по HTTPS;
- **Bearer-токен** — \`Authorization: Bearer <токен>\`; токен получают один раз при входе.

Пароли **никогда** не хранят открытым текстом — только медленный хэш с солью (bcrypt, argon2, в стандартной библиотеке — \`hashlib.pbkdf2_hmac\`), а сравнивают через \`secrets.compare_digest\`, чтобы время сравнения не выдавало, сколько символов совпало:

\`\`\`python
import hashlib, secrets

salt = b"random-salt-16b!"
stored = hashlib.pbkdf2_hmac("sha256", b"s3cret", salt, 100_000)

def check(password: str) -> bool:
    attempt = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 100_000)
    return secrets.compare_digest(attempt, stored)

print(check("s3cret"), check("guess"))   # True False
\`\`\`

## OAuth2
OAuth2 — стандарт выдачи доступа по токенам. В FastAPI есть готовые классы для самой простой схемы — **password flow**: клиент отправляет логин и пароль **полями формы** на адрес \`/token\` и получает токен доступа, который потом передаёт в заголовке \`Authorization: Bearer ...\`.

\`\`\`python
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

@app.post("/token")
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()]):
    user = authenticate(form.username, form.password)
    if not user:
        raise HTTPException(status_code=400, detail="Incorrect username or password")
    return {"access_token": create_token(user), "token_type": "bearer"}

def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]):
    user = find_user_by_token(token)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user

@app.get("/users/me")
def read_me(user: Annotated[dict, Depends(get_current_user)]):
    return user
\`\`\`

Как это работает:
- \`OAuth2PasswordBearer\` — зависимость: она читает заголовок \`Authorization\`, проверяет схему \`Bearer\` и возвращает сам токен; без заголовка сразу 401;
- \`tokenUrl="token"\` сообщает документации, куда отправлять логин и пароль — в \`/docs\` появляется кнопка **Authorize**;
- \`OAuth2PasswordRequestForm\` читает поля формы \`username\`, \`password\` и необязательный \`scope\`;
- ответ \`/token\` по стандарту содержит \`access_token\` и \`token_type: "bearer"\`;
- \`get_current_user\` — обычная зависимость, её подключают к любому защищённому маршруту.

В реальных проектах токен делают **JWT** (подписанный токен со сроком действия), а не случайной строкой из словаря — этому посвящена следующая часть курса. Области доступа (**scopes**, например \`items:read\`) позволяют выдавать токены с ограниченными правами через \`SecurityScopes\`.

## Типичные ошибки и советы
- Возвращают 200 на создание и 200 с текстом «ошибка» — используйте 201, 204, 4xx и \`HTTPException\`.
- Путают 401 и 403: 401 — «кто вы?», 403 — «знаю, кто вы, но нельзя».
- Забывают \`app.dependency_overrides.clear()\` после теста — подмена «протекает» в другие тесты.
- Делают долгую работу в обработчике — отправку писем выносят в \`BackgroundTasks\` или очередь.
- Ставят middleware в неправильном порядке: помните, что последний добавленный — внешний.
- Хранят пароли открытым текстом или сравнивают их через \`==\` — используйте медленный хэш с солью и \`compare_digest\`.
- Показывают клиенту текст внутренних исключений — регистрируйте обработчики и логируйте детали на сервере.`,
    tasks: [
      {
        "q": "По числовому коду состояния выведите строку «<код> <фраза> — <группа>», используя http.HTTPStatus. Группы: 1xx — informational, 2xx — success, 3xx — redirect, 4xx — client error, 5xx — server error. Если такого кода нет в HTTPStatus, выведите «unknown». На вход — несколько кодов, по одному в строке.\n\nПример ввода:\n201\n404\nПример вывода:\n201 Created — success\n404 Not Found — client error",
        "lang": "python",
        "solution": "import sys\nfrom http import HTTPStatus\n\nGROUPS = {1: \"informational\", 2: \"success\", 3: \"redirect\", 4: \"client error\", 5: \"server error\"}\nfor line in sys.stdin.read().split(\"\\n\"):\n    line = line.strip()\n    if not line:\n        continue\n    try:\n        status = HTTPStatus(int(line))\n    except ValueError:\n        print(\"unknown\")\n        continue\n    print(f\"{status.value} {status.phrase} — {GROUPS[status.value // 100]}\")",
        "method": "HTTPStatus(код) возвращает член перечисления, у которого есть value и phrase; для неизвестного кода выбрасывается ValueError. Группу определяет первая цифра: целочисленное деление на 100.",
        "tests": [
          {
            "input": "201\n404",
            "expected": "201 Created — success\n404 Not Found — client error"
          },
          {
            "input": "204\n500\n299",
            "expected": "204 No Content — success\n500 Internal Server Error — server error\nunknown"
          },
          {
            "input": "301\n429\n503",
            "expected": "301 Moved Permanently — redirect\n429 Too Many Requests — client error\n503 Service Unavailable — server error"
          }
        ]
      },
      {
        "q": "Проверьте данные модели UserCreate так, как это сделал бы Pydantic. На вход — строка JSON. Правила: username — строка длиной от 3 до 20; age — целое число от 0 до 150 (допускается строка из цифр, которая преобразуется в число, как в режиме lax; bool не допускается); email — строка, содержащая «@». Если ошибок нет, выведите JSON {\"username\": ..., \"age\": ..., \"email\": ...}. Иначе выведите «422» и для каждой ошибки строку «body.<поле>: <сообщение>» в порядке username, age, email. Сообщения: «Field required», «String should have at least 3 characters», «String should have at most 20 characters», «Input should be a valid integer», «Input should be greater than or equal to 0», «Input should be less than or equal to 150», «value is not a valid email address».\n\nПример ввода:\n{\"username\": \"ann\", \"age\": \"30\", \"email\": \"a@x.io\"}\nПример вывода:\n{\"username\": \"ann\", \"age\": 30, \"email\": \"a@x.io\"}",
        "lang": "python",
        "solution": "import json\n\ndata = json.loads(input())\nerrors = []\nresult = {}\n\nname = data.get(\"username\")\nif name is None:\n    errors.append(\"body.username: Field required\")\nelif len(name) < 3:\n    errors.append(\"body.username: String should have at least 3 characters\")\nelif len(name) > 20:\n    errors.append(\"body.username: String should have at most 20 characters\")\nelse:\n    result[\"username\"] = name\n\nif \"age\" not in data:\n    errors.append(\"body.age: Field required\")\nelse:\n    raw = data[\"age\"]\n    age = None\n    if isinstance(raw, int) and not isinstance(raw, bool):\n        age = raw\n    elif isinstance(raw, str) and raw.strip().lstrip(\"-\").isdigit():\n        age = int(raw)\n    if age is None:\n        errors.append(\"body.age: Input should be a valid integer\")\n    elif age < 0:\n        errors.append(\"body.age: Input should be greater than or equal to 0\")\n    elif age > 150:\n        errors.append(\"body.age: Input should be less than or equal to 150\")\n    else:\n        result[\"age\"] = age\n\nemail = data.get(\"email\")\nif email is None:\n    errors.append(\"body.email: Field required\")\nelif \"@\" not in email:\n    errors.append(\"body.email: value is not a valid email address\")\nelse:\n    result[\"email\"] = email\n\nif errors:\n    print(\"422\")\n    print(\"\\n\".join(errors))\nelse:\n    print(json.dumps(result, ensure_ascii=False))",
        "method": "Каждое поле проверяется независимо, ошибки копятся в списке — Pydantic тоже сообщает обо всех ошибках сразу. Сначала проверяем наличие, затем тип (строку из цифр преобразуем в int, как режим lax), затем ограничения ge/le. bool исключаем явно, потому что в Python это подкласс int.",
        "tests": [
          {
            "input": "{\"username\": \"ann\", \"age\": \"30\", \"email\": \"a@x.io\"}",
            "expected": "{\"username\": \"ann\", \"age\": 30, \"email\": \"a@x.io\"}"
          },
          {
            "input": "{\"username\": \"al\", \"age\": 200}",
            "expected": "422\nbody.username: String should have at least 3 characters\nbody.age: Input should be less than or equal to 150\nbody.email: Field required"
          },
          {
            "input": "{\"username\": \"very_long_username_123\", \"age\": \"abc\", \"email\": \"mail.ru\"}",
            "expected": "422\nbody.username: String should have at most 20 characters\nbody.age: Input should be a valid integer\nbody.email: value is not a valid email address"
          }
        ]
      },
      {
        "q": "Смоделируйте проверку ответа по response_model. Первая строка — поля модели в виде «имя:тип» через пробел (типы int, str, float). Вторая строка — JSON-объект, который вернул обработчик. Все поля модели обязательны. Если какого-то поля нет или значение не подходит по типу (int — целое число не bool или строка из цифр; float — int или float не bool; str — только строка), выведите «500 ResponseValidationError: <поле>» для первого такого поля. Иначе выведите «200 » и JSON только с полями модели, приведёнными к типам.\n\nПример ввода:\nid:int name:str\n{\"id\": \"5\", \"name\": \"Pen\", \"secret\": 1}\nПример вывода:\n200 {\"id\": 5, \"name\": \"Pen\"}",
        "lang": "python",
        "solution": "import json\n\nfields = [part.split(\":\") for part in input().split()]\ndata = json.loads(input())\n\n\ndef convert(value, typ):\n    if isinstance(value, bool):\n        return None\n    if typ == \"str\":\n        return value if isinstance(value, str) else None\n    if typ == \"int\":\n        if isinstance(value, int):\n            return value\n        if isinstance(value, str) and value.lstrip(\"-\").isdigit():\n            return int(value)\n        return None\n    if typ == \"float\":\n        return float(value) if isinstance(value, (int, float)) else None\n    return None\n\n\nresult = {}\nerror = None\nfor name, typ in fields:\n    value = convert(data[name], typ) if name in data else None\n    if value is None:\n        error = name\n        break\n    result[name] = value\nif error:\n    print(f\"500 ResponseValidationError: {error}\")\nelse:\n    print(\"200 \" + json.dumps(result, ensure_ascii=False))",
        "method": "Функция convert возвращает преобразованное значение или None, если тип не подходит. Перебираем поля модели по порядку: при первой проблеме — 500, ведь это ошибка сервера (обработчик вернул неверные данные), а не клиента. Иначе строим словарь только из полей модели — лишнее отфильтровано, типы приведены.",
        "tests": [
          {
            "input": "id:int name:str\n{\"id\": \"5\", \"name\": \"Pen\", \"secret\": 1}",
            "expected": "200 {\"id\": 5, \"name\": \"Pen\"}"
          },
          {
            "input": "id:int name:str price:float\n{\"id\": 1, \"price\": 9.5}",
            "expected": "500 ResponseValidationError: name"
          },
          {
            "input": "id:int price:float\n{\"id\": 3, \"price\": 10, \"owner\": \"ann\"}",
            "expected": "200 {\"id\": 3, \"price\": 10.0}"
          }
        ]
      },
      {
        "q": "Определите порядок вызова зависимостей для одного запроса. Первая строка — число n, далее n строк вида «имя: зав1 зав2 ...» (после двоеточия может быть пусто). Последняя строка — имя обработчика. Обходите зависимости в глубину в порядке их перечисления; каждая вызывается до тех, кто от неё зависит, и только один раз (кэш в пределах запроса). Выведите имена через « -> », обработчик последним.\n\nПример ввода:\n3\nhandler: get_user get_db\nget_user: get_db\nget_db:\nhandler\nПример вывода:\nget_db -> get_user -> handler",
        "lang": "python",
        "solution": "n = int(input())\ngraph = {}\nfor _ in range(n):\n    name, deps = input().split(\":\", 1)\n    graph[name.strip()] = deps.split()\nroot = input().strip()\norder = []\n\n\ndef resolve(name):\n    if name in order:\n        return\n    for dep in graph.get(name, []):\n        resolve(dep)\n    order.append(name)\n\n\nresolve(root)\nprint(\" -> \".join(order))",
        "method": "Рекурсивный обход в глубину: прежде чем «вызвать» зависимость, разрешаем все её зависимости. Проверка name in order и есть кэш — повторно запрошенная зависимость не вызывается снова. Так FastAPI гарантирует, что, например, get_db создаст одно подключение на запрос.",
        "tests": [
          {
            "input": "3\nhandler: get_user get_db\nget_user: get_db\nget_db:\nhandler",
            "expected": "get_db -> get_user -> handler"
          },
          {
            "input": "5\nhandler: get_admin settings\nget_admin: get_user\nget_user: get_token get_db\nget_token: settings\nget_db: settings\nhandler",
            "expected": "settings -> get_token -> get_db -> get_user -> get_admin -> handler"
          },
          {
            "input": "4\nlist_items: pagination get_db\npagination:\nget_db: settings\nsettings:\nlist_items",
            "expected": "pagination -> settings -> get_db -> list_items"
          }
        ]
      },
      {
        "q": "Смоделируйте app.dependency_overrides. Первая строка — зависимости обработчика через пробел. Далее до конца ввода — строки подмен вида «оригинал=замена». Для каждой зависимости выведите «оригинал -> вызывается функция»: замену, если подмена есть, иначе оригинал. Если для одной зависимости подмена указана несколько раз, действует последняя. Строка «clear» очищает все подмены, сделанные выше неё.\n\nПример ввода:\nget_db get_current_user\nget_db=fake_db\nПример вывода:\nget_db -> fake_db\nget_current_user -> get_current_user",
        "lang": "python",
        "solution": "import sys\n\ndeps = input().split()\noverrides = {}\nfor line in sys.stdin.read().split(\"\\n\"):\n    line = line.strip()\n    if line == \"clear\":\n        overrides.clear()\n    elif \"=\" in line:\n        original, replacement = line.split(\"=\", 1)\n        overrides[original.strip()] = replacement.strip()\nfor dep in deps:\n    print(f\"{dep} -> {overrides.get(dep, dep)}\")",
        "method": "dependency_overrides — обычный словарь: ключ — оригинал, значение — замена. Повторное присваивание перезаписывает ключ, clear() удаляет всё. При разрешении зависимости FastAPI делает то же, что overrides.get(dep, dep): берёт замену, если она есть.",
        "tests": [
          {
            "input": "get_db get_current_user\nget_db=fake_db",
            "expected": "get_db -> fake_db\nget_current_user -> get_current_user"
          },
          {
            "input": "get_db get_user settings\nget_user=admin_user\nclear\nsettings=test_settings\nsettings=prod_settings",
            "expected": "get_db -> get_db\nget_user -> get_user\nsettings -> prod_settings"
          },
          {
            "input": "get_db\nget_db=sqlite_memory\nget_db=fake_db\nclear",
            "expected": "get_db -> get_db"
          }
        ]
      },
      {
        "q": "Смоделируйте BackgroundTasks. На вход — строки-команды обработчика: «add <имя задачи>» (добавить фоновую задачу), «log <текст>» (обработчик печатает текст сразу), «fail <имя задачи>» (добавить задачу, которая упадёт). Выполните обработчик: печатайте «handler: <текст>» для log. Затем выведите «response sent». Затем выполните фоновые задачи по порядку: «task <имя> ok» или «task <имя> error» (ошибка не мешает следующим задачам). В конце выведите «done: X ok, Y failed».\n\nПример ввода:\nlog start\nadd send_email\nПример вывода:\nhandler: start\nresponse sent\ntask send_email ok\ndone: 1 ok, 0 failed",
        "lang": "python",
        "solution": "import sys\n\ntasks = []\nfor line in sys.stdin.read().split(\"\\n\"):\n    cmd, _, arg = line.strip().partition(\" \")\n    if cmd == \"log\":\n        print(f\"handler: {arg}\")\n    elif cmd in (\"add\", \"fail\"):\n        tasks.append((arg, cmd == \"fail\"))\nprint(\"response sent\")\nok = failed = 0\nfor name, broken in tasks:\n    try:\n        if broken:\n            raise RuntimeError(name)\n        print(f\"task {name} ok\")\n        ok += 1\n    except RuntimeError:\n        print(f\"task {name} error\")\n        failed += 1\nprint(f\"done: {ok} ok, {failed} failed\")",
        "method": "add_task лишь запоминает функцию в списке, а выполняются задачи после отправки ответа и строго по порядку. try/except вокруг каждой задачи показывает, что ошибка одной задачи не влияет ни на ответ (он уже ушёл), ни на остальные задачи — поэтому ошибки внутри фоновых задач нужно логировать.",
        "tests": [
          {
            "input": "log start\nadd send_email",
            "expected": "handler: start\nresponse sent\ntask send_email ok\ndone: 1 ok, 0 failed"
          },
          {
            "input": "add write_log\nfail send_sms\nlog user created\nadd update_stats",
            "expected": "handler: user created\nresponse sent\ntask write_log ok\ntask send_sms error\ntask update_stats ok\ndone: 2 ok, 1 failed"
          },
          {
            "input": "log nothing to do",
            "expected": "handler: nothing to do\nresponse sent\ndone: 0 ok, 0 failed"
          }
        ]
      },
      {
        "q": "Смоделируйте цепочку middleware. Первая строка — имена middleware в порядке добавления через app.add_middleware (через пробел). Вторая строка — «ok» или «block <имя>»: middleware с этим именем не вызывает call_next и сам возвращает ответ 403. Выведите трассировку: «-> имя» при входе в каждый слой, «handler» при вызове обработчика, «<- имя <код>» при выходе (код 200 от обработчика или 403 от блокирующего слоя). Помните: добавленный последним — внешний.\n\nПример ввода:\nA B\nok\nПример вывода:\n-> B\n-> A\nhandler\n<- A 200\n<- B 200",
        "lang": "python",
        "solution": "names = input().split()\nmode = input().split()\nblocked = mode[1] if mode[0] == \"block\" else None\n\n\ndef call(layers):\n    if not layers:\n        print(\"handler\")\n        return 200\n    name = layers[0]\n    print(f\"-> {name}\")\n    code = 403 if name == blocked else call(layers[1:])\n    print(f\"<- {name} {code}\")\n    return code\n\n\ncall(list(reversed(names)))",
        "method": "Каждый новый middleware оборачивает всё, что было до него, поэтому порядок от внешнего к внутреннему — обратный порядку добавления (reversed). Рекурсия повторяет устройство call_next: слой печатает вход, передаёт запрос дальше и печатает выход с кодом ответа. Блокирующий слой не зовёт следующий и сразу возвращает 403 — внутренние слои и обработчик не выполняются.",
        "tests": [
          {
            "input": "A B\nok",
            "expected": "-> B\n-> A\nhandler\n<- A 200\n<- B 200"
          },
          {
            "input": "Timing CORS Auth\nblock CORS",
            "expected": "-> Auth\n-> CORS\n<- CORS 403\n<- Auth 403"
          },
          {
            "input": "Log\nok",
            "expected": "-> Log\nhandler\n<- Log 200"
          }
        ]
      },
      {
        "q": "Выберите обработчик исключения с учётом наследования. Первая строка — число n, далее n строк «Класс:Родитель» (иерархия исключений; у Exception родителя нет, он не указывается). Следующая строка — классы, для которых зарегистрированы обработчики, через пробел. Последняя строка — класс выброшенного исключения. Поднимайтесь от класса к родителям и выведите «handled by <класс>» для первого класса с обработчиком, иначе «500 Internal Server Error».\n\nПример ввода:\n2\nAppError:Exception\nOutOfStock:AppError\nAppError\nOutOfStock\nПример вывода:\nhandled by AppError",
        "lang": "python",
        "solution": "n = int(input())\nparent = {}\nfor _ in range(n):\n    child, base = input().split(\":\")\n    parent[child.strip()] = base.strip()\nhandlers = set(input().split())\ncurrent = input().strip()\nanswer = \"500 Internal Server Error\"\nwhile current:\n    if current in handlers:\n        answer = f\"handled by {current}\"\n        break\n    current = parent.get(current)\nprint(answer)",
        "method": "Идём по цепочке родителей (упрощённый MRO для одиночного наследования): сначала сам класс, затем его родитель и так далее до Exception. Первый класс, для которого зарегистрирован обработчик, и обрабатывает исключение. Если до вершины ничего не нашлось — необработанное исключение превращается в 500.",
        "tests": [
          {
            "input": "2\nAppError:Exception\nOutOfStock:AppError\nAppError\nOutOfStock",
            "expected": "handled by AppError"
          },
          {
            "input": "3\nAppError:Exception\nNotFound:AppError\nUserNotFound:NotFound\nNotFound Exception\nAppError",
            "expected": "handled by Exception"
          },
          {
            "input": "2\nAppError:Exception\nPaymentError:AppError\nValueError\nPaymentError",
            "expected": "500 Internal Server Error"
          }
        ]
      },
      {
        "q": "Реализуйте проверку как в зависимости get_current_user с OAuth2PasswordBearer. Токены: «tok-ann» → пользователь ann (роль user), «tok-root» → root (роль admin). Первая строка — значение заголовка Authorization (может быть пустой — заголовка нет). Вторая строка — требуемая роль: user или admin. Выведите: «401 Not authenticated» и на следующей строке «WWW-Authenticate: Bearer», если заголовка нет или схема не Bearer (регистр схемы не важен); «401 Could not validate credentials» и «WWW-Authenticate: Bearer», если токен неизвестен; «403 Forbidden», если роль требуется admin, а у пользователя user; иначе «200 Hello, <имя>».\n\nПример ввода:\nBearer tok-ann\nuser\nПример вывода:\n200 Hello, ann",
        "lang": "python",
        "solution": "TOKENS = {\"tok-ann\": (\"ann\", \"user\"), \"tok-root\": (\"root\", \"admin\")}\n\nheader = input().strip()\nneed = input().strip()\nscheme, _, token = header.partition(\" \")\nif not header or scheme.lower() != \"bearer\" or not token.strip():\n    print(\"401 Not authenticated\")\n    print(\"WWW-Authenticate: Bearer\")\nelif token.strip() not in TOKENS:\n    print(\"401 Could not validate credentials\")\n    print(\"WWW-Authenticate: Bearer\")\nelse:\n    name, role = TOKENS[token.strip()]\n    if need == \"admin\" and role != \"admin\":\n        print(\"403 Forbidden\")\n    else:\n        print(f\"200 Hello, {name}\")",
        "method": "partition(\" \") делит заголовок на схему и токен. Проверки идут в том же порядке, что в FastAPI: сначала OAuth2PasswordBearer требует заголовок со схемой Bearer, затем наша зависимость ищет пользователя по токену (оба случая — 401 с WWW-Authenticate), и только потом проверяем права (403). 401 — «кто вы?», 403 — «вам нельзя».",
        "tests": [
          {
            "input": "Bearer tok-ann\nuser",
            "expected": "200 Hello, ann"
          },
          {
            "input": "bearer tok-ann\nadmin",
            "expected": "403 Forbidden"
          },
          {
            "input": "Basic dXNlcjpwYXNz\nuser",
            "expected": "401 Not authenticated\nWWW-Authenticate: Bearer"
          }
        ]
      },
      {
        "q": "Напишите на настоящем FastAPI (у себя на компьютере) приложение с OAuth2 password flow: POST /token принимает OAuth2PasswordRequestForm и проверяет логин и пароль по словарю пользователей с хэшами pbkdf2 (неверные данные → 400); возвращает {\"access_token\": ..., \"token_type\": \"bearer\"} со случайным токеном (secrets.token_urlsafe), который сохраняется в словаре токенов. Зависимость get_current_user на основе OAuth2PasswordBearer возвращает пользователя или 401 с заголовком WWW-Authenticate. Маршрут GET /users/me возвращает текущего пользователя по модели UserOut (без хэша пароля). Добавьте middleware, который пишет заголовок X-Process-Time, и фоновую задачу, которая при входе печатает в консоль «login <username>». Напишите тест с подменой get_current_user через dependency_overrides.",
        "lang": "python",
        "check": false,
        "solution": "# main.py\nimport hashlib\nimport secrets\nimport time\nfrom typing import Annotated\n\nfrom fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Request, status\nfrom fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm\nfrom pydantic import BaseModel\n\napp = FastAPI(title=\"Auth demo\")\noauth2_scheme = OAuth2PasswordBearer(tokenUrl=\"token\")\n\nSALT = b\"demo-salt\"\n\n\ndef hash_password(password: str) -> bytes:\n    return hashlib.pbkdf2_hmac(\"sha256\", password.encode(), SALT, 100_000)\n\n\nUSERS = {\"ann\": {\"username\": \"ann\", \"full_name\": \"Ann Lee\", \"hashed\": hash_password(\"s3cret\")}}\nTOKENS: dict[str, str] = {}\n\n\nclass UserOut(BaseModel):\n    username: str\n    full_name: str\n\n\n@app.middleware(\"http\")\nasync def timing(request: Request, call_next):\n    start = time.perf_counter()\n    response = await call_next(request)\n    response.headers[\"X-Process-Time\"] = f\"{time.perf_counter() - start:.4f}\"\n    return response\n\n\ndef log_login(username: str):\n    print(\"login\", username)\n\n\n@app.post(\"/token\")\ndef login(form: Annotated[OAuth2PasswordRequestForm, Depends()], tasks: BackgroundTasks):\n    user = USERS.get(form.username)\n    if not user or not secrets.compare_digest(hash_password(form.password), user[\"hashed\"]):\n        raise HTTPException(status_code=400, detail=\"Incorrect username or password\")\n    token = secrets.token_urlsafe(32)\n    TOKENS[token] = user[\"username\"]\n    tasks.add_task(log_login, user[\"username\"])\n    return {\"access_token\": token, \"token_type\": \"bearer\"}\n\n\ndef get_current_user(token: Annotated[str, Depends(oauth2_scheme)]) -> dict:\n    username = TOKENS.get(token)\n    if username is None:\n        raise HTTPException(\n            status_code=status.HTTP_401_UNAUTHORIZED,\n            detail=\"Could not validate credentials\",\n            headers={\"WWW-Authenticate\": \"Bearer\"},\n        )\n    return USERS[username]\n\n\n@app.get(\"/users/me\", response_model=UserOut)\ndef read_me(user: Annotated[dict, Depends(get_current_user)]):\n    return user\n\n\n# test_main.py  (pytest)\nfrom fastapi.testclient import TestClient\nfrom main import app, get_current_user\n\n\ndef test_me_with_override():\n    app.dependency_overrides[get_current_user] = lambda: {\"username\": \"t\", \"full_name\": \"Tester\"}\n    client = TestClient(app)\n    response = client.get(\"/users/me\")\n    assert response.status_code == 200\n    assert response.json() == {\"username\": \"t\", \"full_name\": \"Tester\"}\n    assert \"X-Process-Time\" in response.headers\n    app.dependency_overrides.clear()\n\n\ndef test_me_without_token():\n    response = TestClient(app).get(\"/users/me\")\n    assert response.status_code == 401",
        "method": "OAuth2PasswordRequestForm читает поля формы username и password (нужен python-multipart). Пароли хранятся только в виде хэша pbkdf2 и сравниваются через compare_digest. OAuth2PasswordBearer достаёт токен из заголовка Authorization: Bearer и сам отвечает 401, если заголовка нет. response_model=UserOut не выпускает наружу хэш. В тесте dependency_overrides подменяет get_current_user, поэтому токен не нужен; clear() возвращает всё назад. Запуск: fastapi dev main.py, в /docs нажмите Authorize; тесты — pytest."
      }
    ],
    quiz: [
      {
        "q": "Какой код состояния вернуть после успешного создания ресурса через POST?",
        "o": [
          "200 OK",
          "204 No Content",
          "201 Created",
          "202 Accepted"
        ],
        "a": 2,
        "e": "201 Created явно сообщает, что ресурс создан; в FastAPI его задают через status_code=201 в декораторе."
      },
      {
        "q": "Пользователь вошёл в систему, но пытается удалить чужой заказ. Какой код уместен?",
        "o": [
          "403 Forbidden",
          "401 Unauthorized",
          "404 Not Found",
          "422 Unprocessable Entity"
        ],
        "a": 0,
        "e": "Пользователь аутентифицирован (известно, кто он), но прав не хватает — это 403. 401 — когда личность не установлена."
      },
      {
        "q": "Модель имеет поле age: int. Что сделает Pydantic в режиме по умолчанию со значением \"30\"?",
        "o": [
          "Выдаст ошибку типа",
          "Оставит строку",
          "Заменит на None",
          "Преобразует в число 30"
        ],
        "a": 3,
        "e": "По умолчанию работает режим lax: строка из цифр преобразуется в int. Строгий режим (strict=True) такое запрещает."
      },
      {
        "q": "Обработчик вернул данные без обязательного поля модели ответа. Что получит клиент?",
        "o": [
          "422 Unprocessable Entity",
          "500 Internal Server Error",
          "200 с пропущенным полем",
          "204 No Content"
        ],
        "a": 1,
        "e": "Ошибка в ответе — ошибка сервера: FastAPI выбрасывает ResponseValidationError, клиент получает 500."
      },
      {
        "q": "Зависимость get_db нужна и обработчику, и зависимости get_current_user. Сколько раз она вызовется за один запрос по умолчанию?",
        "o": [
          "Один раз",
          "Два раза",
          "Столько, сколько маршрутов в приложении",
          "Ни разу, пока не вызвать вручную"
        ],
        "a": 0,
        "e": "FastAPI кэширует результат зависимости в пределах запроса; отключается это через Depends(get_db, use_cache=False)."
      },
      {
        "q": "Для чего чаще всего используют app.dependency_overrides?",
        "o": [
          "Для ускорения работы в продакшене",
          "Для смены порядка middleware",
          "Для подмены зависимостей в тестах, например тестовой базой или готовым пользователем",
          "Для переименования маршрутов"
        ],
        "a": 2,
        "e": "Подмена позволяет тестировать обработчики без настоящей базы и токенов. После теста словарь очищают через clear()."
      },
      {
        "q": "Когда выполняются задачи, добавленные через BackgroundTasks.add_task?",
        "o": [
          "До вызова обработчика",
          "Параллельно в отдельном сервере",
          "Только при ошибке",
          "После отправки ответа клиенту"
        ],
        "a": 3,
        "e": "Клиент получает ответ сразу, а задачи выполняются следом, по порядку добавления."
      },
      {
        "q": "Через add_middleware добавили сначала A, затем B. Какой из них первым увидит входящий запрос?",
        "o": [
          "A",
          "B",
          "Оба одновременно",
          "Зависит от метода запроса"
        ],
        "a": 1,
        "e": "Каждый новый middleware оборачивает предыдущие, поэтому последний добавленный — внешний: первым видит запрос и последним — ответ."
      },
      {
        "q": "Зарегистрирован обработчик для AppError, а выброшено OutOfStock(AppError). Что произойдёт?",
        "o": [
          "Сработает обработчик AppError",
          "Ответ 500, ведь для OutOfStock обработчика нет",
          "Ответ 422",
          "Исключение будет проигнорировано"
        ],
        "a": 0,
        "e": "Обработчик ищется с учётом наследования: если для самого класса его нет, берётся обработчик ближайшего родителя."
      },
      {
        "q": "Что делает зависимость OAuth2PasswordBearer(tokenUrl=\"token\")?",
        "o": [
          "Выдаёт новый токен по логину и паролю",
          "Хэширует пароль",
          "Достаёт токен из заголовка Authorization: Bearer и отвечает 401, если его нет",
          "Создаёт JWT"
        ],
        "a": 2,
        "e": "Она только извлекает токен; выдачу токена делает ваш маршрут /token, а проверку токена — ваша зависимость get_current_user."
      }
    ]
  }
]);
