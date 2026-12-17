registerCourse({
  id: "fastapi",
  title: "FastAPI",
  icon: "⚡",
  color: "#2ec4b6",
  description: "Современный быстрый фреймворк Python для создания API.",
  roadmap: [
    "Что такое API и FastAPI. Первое приложение",
    "Параметры пути и запроса",
    "Тело запроса и модели Pydantic",
    "Ответы, статус-коды и ошибки",
    "Зависимости (Depends)",
    "Работа с базой данных (SQLAlchemy)",
    "Аутентификация: OAuth2 и JWT",
    "Фоновые задачи и middleware",
    "Тестирование API",
    "Деплой FastAPI в Docker"
  ],
  lessons: [
    {
      id: "fa-1",
      title: "Что такое API и FastAPI. Первое приложение",
      level: "beginner",
      body: `
## Что такое API
API (Application Programming Interface) — это способ, которым программы общаются друг с другом. Веб-API принимает **HTTP-запросы** и возвращает ответы, обычно в формате **JSON**. Например, мобильное приложение запрашивает \`GET /users/5\` и получает данные пользователя.

Основные HTTP-методы:
- \`GET\` — получить данные;
- \`POST\` — создать;
- \`PUT\` / \`PATCH\` — изменить;
- \`DELETE\` — удалить.

## Почему FastAPI
FastAPI — фреймворк на Python для создания API:
- очень быстрый (один из самых быстрых на Python);
- использует **аннотации типов** для проверки данных;
- автоматически создаёт интерактивную документацию;
- поддерживает асинхронность (\`async\`).

## Установка
\`\`\`bash
pip install "fastapi[standard]"
\`\`\`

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
Запуск в режиме разработки:
\`\`\`bash
fastapi dev main.py
\`\`\`
Откройте \`http://127.0.0.1:8000\` — вы увидите JSON. Как это работает:
- \`app = FastAPI()\` — создаёт приложение;
- \`@app.get("/")\` — **декоратор**, связывающий функцию с адресом и методом GET;
- функция возвращает словарь, а FastAPI сам превращает его в JSON.

## Автоматическая документация
FastAPI сам генерирует документацию по вашему коду:
- \`/docs\` — Swagger UI, где можно отправлять запросы прямо из браузера;
- \`/redoc\` — альтернативный вид документации.
> Совет: держите /docs открытым во время разработки — это самый быстрый способ проверить, что эндпоинт работает.
`,
      tasks: [
        { q: "Создайте эндпоинт GET /ping, который возвращает {\"status\": \"ok\"}.", solution: `from fastapi import FastAPI\n\napp = FastAPI()\n\n@app.get("/ping")\ndef ping():\n    return {"status": "ok"}`, method: "Декоратор @app.get связывает адрес /ping с функцией; словарь автоматически становится JSON." },
        { q: "Создайте эндпоинт GET /square/{n}, возвращающий квадрат целого числа n.", solution: `@app.get("/square/{n}")\ndef square(n: int):\n    return {"n": n, "square": n * n}`, method: "Аннотация n: int заставляет FastAPI преобразовать и проверить параметр; при вводе букв будет ошибка 422." },
        { q: "Какую команду нужно выполнить, чтобы запустить приложение из файла main.py в режиме разработки?", solution: `fastapi dev main.py`, method: "fastapi dev запускает сервер с автоперезагрузкой при изменении кода." }
      ],
      quiz: [
        { q: "Что такое API?", o: ["База данных", "Интерфейс взаимодействия программ", "Язык программирования", "Браузер"], a: 1 },
        { q: "В каком формате обычно отвечают веб-API?", o: ["CSV", "JSON", "DOCX", "PNG"], a: 1 },
        { q: "Какой метод HTTP получает данные?", o: ["POST", "GET", "DELETE", "PUT"], a: 1 },
        { q: "Какой метод создаёт новые данные?", o: ["GET", "POST", "HEAD", "OPTIONS"], a: 1 },
        { q: "На каком языке пишут на FastAPI?", o: ["JavaScript", "Go", "Python", "Java"], a: 2 },
        { q: "Как создать приложение?", o: ["app = FastAPI()", "app = new FastAPI", "FastAPI.create()", "import app"], a: 0 },
        { q: "Где находится Swagger-документация?", o: ["/swagger", "/docs", "/api", "/help"], a: 1 },
        { q: "Что делает @app.get(\"/\")?", o: ["Удаляет маршрут", "Связывает функцию с GET-запросом на /", "Запускает сервер", "Импортирует модуль"], a: 1 },
        { q: "Во что FastAPI превращает возвращённый словарь?", o: ["HTML", "JSON", "XML", "Текст"], a: 1 },
        { q: "Какой код ошибки вернёт FastAPI при неверном типе параметра?", o: ["404", "500", "422", "301"], a: 2 }
      ]
    },
    {
      id: "fa-2",
      title: "Параметры пути и запроса",
      level: "beginner",
      body: `
## Параметры пути (path parameters)
Часть адреса может быть переменной. Её пишут в фигурных скобках и принимают аргументом функции с тем же именем:
\`\`\`python
@app.get("/users/{user_id}")
def get_user(user_id: int):
    return {"user_id": user_id}
\`\`\`
Запрос \`/users/7\` вернёт \`{"user_id": 7}\`, а \`/users/abc\` — ошибку **422**, потому что \`abc\` нельзя превратить в \`int\`.

### Порядок маршрутов
Маршруты проверяются по порядку. Фиксированный путь нужно объявлять **раньше**, чем путь с параметром:
\`\`\`python
@app.get("/users/me")
def me():
    return {"user": "текущий"}

@app.get("/users/{user_id}")
def get_user(user_id: int):
    return {"user_id": user_id}
\`\`\`

## Параметры запроса (query parameters)
Аргументы функции, которых нет в пути, становятся параметрами после \`?\` в адресе:
\`\`\`python
@app.get("/items")
def list_items(skip: int = 0, limit: int = 10, q: str | None = None):
    return {"skip": skip, "limit": limit, "q": q}
\`\`\`
- \`/items\` → значения по умолчанию;
- \`/items?skip=20&limit=5&q=phone\` → переданные значения.

Если у параметра нет значения по умолчанию, он **обязательный**. \`None\` по умолчанию делает его необязательным.

## Проверка значений
Функции \`Path\` и \`Query\` добавляют ограничения:
\`\`\`python
from fastapi import Query, Path

@app.get("/products/{pid}")
def product(
    pid: int = Path(gt=0),
    q: str | None = Query(default=None, min_length=3, max_length=50),
):
    return {"pid": pid, "q": q}
\`\`\`
- \`gt\`, \`ge\`, \`lt\`, \`le\` — больше, больше-или-равно, меньше, меньше-или-равно;
- \`min_length\`, \`max_length\`, \`pattern\` — для строк.

## Перечисления (Enum)
Чтобы разрешить только определённые значения:
\`\`\`python
from enum import Enum

class Lang(str, Enum):
    python = "python"
    js = "js"

@app.get("/courses/{lang}")
def course(lang: Lang):
    return {"lang": lang}
\`\`\`
> В /docs FastAPI покажет выпадающий список допустимых значений Enum — документация строится сама.
`,
      tasks: [
        { q: "Сделайте эндпоинт GET /sum?a=1&b=2, возвращающий сумму двух обязательных целых чисел.", solution: `@app.get("/sum")\ndef sum_numbers(a: int, b: int):\n    return {"result": a + b}`, method: "a и b не входят в путь и не имеют значений по умолчанию, поэтому это обязательные query-параметры." },
        { q: "Сделайте GET /books/{book_id}, где book_id должен быть больше 0 и не больше 1000.", solution: `from fastapi import Path\n\n@app.get("/books/{book_id}")\ndef book(book_id: int = Path(gt=0, le=1000)):\n    return {"book_id": book_id}`, method: "Path(gt=0, le=1000) добавляет проверку: значения вне диапазона вернут 422." },
        { q: "Сделайте GET /search с необязательным параметром q длиной от 2 символов.", solution: `from fastapi import Query\n\n@app.get("/search")\ndef search(q: str | None = Query(default=None, min_length=2)):\n    return {"q": q}`, method: "default=None делает параметр необязательным, min_length проверяет длину, если параметр передан." }
      ],
      quiz: [
        { q: "Как объявить параметр пути?", o: ["/users/<id>", "/users/{id}", "/users/:id", "/users/$id"], a: 1 },
        { q: "Что вернёт /users/abc при user_id: int?", o: ["200", "404", "422", "500"], a: 2 },
        { q: "Где находятся query-параметры в URL?", o: ["До домена", "После ?", "После #", "В заголовках"], a: 1 },
        { q: "Как разделяются несколько query-параметров?", o: [",", ";", "&", "|"], a: 2 },
        { q: "Когда query-параметр обязательный?", o: ["Всегда", "Если нет значения по умолчанию", "Если тип str", "Никогда"], a: 1 },
        { q: "Что означает gt=0?", o: ["Больше или равно 0", "Больше 0", "Меньше 0", "Равно 0"], a: 1 },
        { q: "Какой маршрут объявить первым?", o: ["/users/{id}", "/users/me", "Порядок не важен", "Любой"], a: 1 },
        { q: "Что ограничивает длину строки?", o: ["gt", "max_length", "size", "len"], a: 1 },
        { q: "Для чего Enum в параметрах?", o: ["Для скорости", "Чтобы разрешить только заданные значения", "Для шифрования", "Для сортировки"], a: 1 },
        { q: "Какой параметр не обязательный?", o: ["q: str", "q: int", "q: str | None = None", "q: float"], a: 2 }
      ]
    }
  ]
});
