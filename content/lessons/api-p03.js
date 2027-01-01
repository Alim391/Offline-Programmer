addLessons("api", [
 {
  "id": "ap-2-5",
  "body": "## Документация — половина API\nЧужой программист не видит ваш код. Всё, что у него есть, — адрес и описание. Если в описании нет обязательного поля, он потратит час на догадки и напишет вам. Если описание врёт, будет ещё хуже: он напишет программу, которая не работает.\n\nХорошая документация API отвечает на вопросы:\n- зачем этот API и как получить доступ;\n- какие есть пути и методы, какие у них параметры;\n- как выглядят запрос и ответ — с живым примером, который можно скопировать;\n- какие бывают ошибки и что с ними делать;\n- какие лимиты, что с версиями, что изменилось.\n\nВводную часть и примеры пишет человек. А точный перечень путей, полей и типов лучше хранить в виде, который понимает и человек, и программа. Для этого придумали OpenAPI.\n\n## OpenAPI: описание для людей и программ\n**OpenAPI** — стандарт описания HTTP API в одном файле YAML или JSON. Из одного такого файла получают страницу документации, проверки, заготовки клиентов и учебный сервер.\n\nВот полное описание маленького API:\n```yaml\nopenapi: 3.1.0\ninfo:\n  title: Магазин\n  version: 1.2.0\nservers:\n  - url: https://api.example.com/v1\npaths:\n  /orders/{order_id}:\n    get:\n      summary: Получить заказ\n      operationId: getOrder\n      parameters:\n        - name: order_id\n          in: path\n          required: true\n          schema:\n            type: integer\n      responses:\n        \"200\":\n          description: Заказ найден\n          content:\n            application/json:\n              schema:\n                $ref: \"#/components/schemas/Order\"\n        \"404\":\n          description: Такого заказа нет\ncomponents:\n  schemas:\n    Order:\n      type: object\n      required: [id, product, count]\n      properties:\n        id:\n          type: integer\n        product:\n          type: string\n        count:\n          type: integer\n          minimum: 1\n        comment:\n          type: string\n```\nРазберём сверху вниз:\n- `openapi` — версия самого стандарта, а не вашего API;\n- `info` — название и версия вашего API, оба поля обязательны;\n- `servers` — основной адрес, к нему добавляются пути;\n- `paths` — пути, внутри каждого методы маленькими буквами. Такая пара «метод и путь» называется **операцией**;\n- `operationId` — уникальное имя операции, по нему называют функции в готовых клиентах;\n- `components` — общие части, на которые ссылаются из разных мест.\n\n### Параметры\nУ параметра есть имя, место `in` и схема. Мест четыре: `path`, `query`, `header`, `cookie`. Параметр пути обязан иметь `required: true`, и его имя должно совпадать с именем в фигурных скобках. Для `query` по умолчанию параметр необязательный:\n```yaml\nparameters:\n  - name: limit\n    in: query\n    description: Сколько заказов вернуть\n    schema:\n      type: integer\n      minimum: 1\n      maximum: 100\n      default: 20\n```\n\n### Тело запроса и ответы\nТело описывают в `requestBody`, ответы — в `responses`. Ключ ответа — код состояния, его пишут в кавычках, чтобы он был строкой. У каждого ответа обязательно поле `description`. Сама схема лежит внутри типа содержимого:\n```yaml\npost:\n  summary: Создать заказ\n  requestBody:\n    required: true\n    content:\n      application/json:\n        schema:\n          $ref: \"#/components/schemas/OrderIn\"\n  responses:\n    \"201\":\n      description: Заказ создан\n```\n\n### Схемы и ссылки\nСхема описывает форму данных на языке JSON Schema: `type`, `properties`, `required`, ограничения `minimum`, `maxLength`, `enum`. Список описывают так: `type: array` и `items` со схемой элемента.\n\nПоле попадает в обязательные, только если названо в списке `required` рядом с `properties`. Забыть его — частая ошибка: тогда все поля необязательны, и пустой объект `{}` считается правильным заказом.\n\n`$ref` — ссылка «возьми описание оттуда». Запись `#/components/schemas/Order` читается как путь: от начала файла в `components`, затем в `schemas`, затем `Order`. Найти его легко и программой:\n```python\nspec = {\"components\": {\"schemas\": {\"Order\": {\"type\": \"object\", \"required\": [\"id\"]}}}}\n\ndef resolve(spec, ref):\n    node = spec\n    for key in ref.removeprefix(\"#/\").split(\"/\"):\n        node = node[key]\n    return node\n\nprint(resolve(spec, \"#/components/schemas/Order\"))\n# {'type': 'object', 'required': ['id']}\n```\n\n## Swagger: инструменты вокруг описания\nРаньше сам стандарт назывался Swagger. Теперь стандарт называется OpenAPI, а **Swagger** — это семейство инструментов. Самый известный — **Swagger UI**: страница, которая рисует описание и позволяет отправить запрос кнопкой «Try it out». **ReDoc** показывает то же описание как аккуратный справочник.\n\nFastAPI строит описание сам из аннотаций и моделей, а страницы отдаёт по адресам `/docs` и `/redoc`. Само описание лежит в `/openapi.json`. Ваше дело — дополнить то, чего не видно из кода:\n```python\nfrom fastapi import FastAPI\nfrom pydantic import BaseModel, Field\n\nclass OrderIn(BaseModel):\n    product: str = Field(min_length=1, examples=[\"Чай\"])\n    count: int = Field(gt=0, examples=[2])\n\nclass Order(OrderIn):\n    id: int\n\napp = FastAPI(title=\"Магазин\", version=\"1.2.0\")\n\n@app.post(\"/orders\", status_code=201, response_model=Order, summary=\"Создать заказ\",\n          responses={409: {\"description\": \"Товара не хватает\"}})\ndef create_order(order: OrderIn):\n    return {\"id\": 1, **order.model_dump()}\n\nspec = app.openapi()\noperation = spec[\"paths\"][\"/orders\"][\"post\"]\nprint(spec[\"openapi\"], spec[\"info\"][\"version\"])            # 3.1.0 1.2.0\nprint(operation[\"summary\"], sorted(operation[\"responses\"]))\n# Создать заказ ['201', '409', '422']\nprint(spec[\"components\"][\"schemas\"][\"OrderIn\"][\"required\"])\n# ['product', 'count']\n```\nОтвет `422` фреймворк добавил сам, а про `409` он не узнал бы без нас. Ошибки, которые вы бросаете через `HTTPException`, в описание автоматически **не попадают**.\n\n## Контракт: сначала код или описание\nОписание API — это **контракт**: стороны договорились, что посылает клиент и что вернёт сервер. Прийти к нему можно двумя путями.\n\n**Code first** — сначала код, описание строится из него. Быстро, и описание трудно забыть обновить. Минус: посторонняя правка модели тихо меняет контракт.\n\n**Design first** — сначала описание, его обсуждают, потом пишут код. Команды сервера и приложения работают одновременно: пока сервера нет, вместо него отвечает учебный. Минус: нужно проверять, что код не разошёлся с описанием.\n\nВ обоих случаях полезно хранить файл описания в Git. Тогда в каждом изменении видно, что стало с контрактом, и тест может остановить случайную поломку. Простое сравнение двух описаний:\n```python\ndef operations(spec):\n    return {(method.upper(), path) for path, item in spec[\"paths\"].items() for method in item}\n\nold = {\"paths\": {\"/orders\": {\"get\": {}, \"post\": {}}, \"/clients\": {\"get\": {}}}}\nnew = {\"paths\": {\"/orders\": {\"get\": {}, \"post\": {}, \"delete\": {}}}}\n\nprint(\"пропали:\", sorted(operations(old) - operations(new)))\nprint(\"появились:\", sorted(operations(new) - operations(old)))\n# пропали: [('GET', '/clients')]\n# появились: [('DELETE', '/orders')]\n```\n\n## API Testing: что проверять\nТест API отправляет запрос и смотрит на ответ снаружи, как это сделал бы клиент. Внутренности его не касаются, поэтому код можно переписать, а тесты останутся.\n\nДля каждой операции проверьте:\n- **счастливый путь**: правильный код, нужные поля, правильные типы;\n- **плохие данные**: нет поля, не тот тип, число на границе и за ней;\n- **доступ**: без ключа `401`, чужая запись `403` или `404`;\n- **нет ресурса**: `404`;\n- **последствия**: после `POST` запись видна через `GET`, после `DELETE` её нет;\n- **повтор**: второй `POST` с тем же ключом не создаёт копию.\n\nВ курсе о тестировании вы писали такие тесты с pytest. Здесь важен приём: случаи удобно сложить в таблицу:\n```python\nfrom fastapi import FastAPI, HTTPException\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel, Field\n\nclass OrderIn(BaseModel):\n    product: str\n    count: int = Field(ge=1, le=100)\n\napp = FastAPI()\norders = {}\n\n@app.post(\"/orders\", status_code=201)\ndef create(order: OrderIn):\n    orders[len(orders) + 1] = order\n    return {\"id\": len(orders), **order.model_dump()}\n\n@app.get(\"/orders/{order_id}\")\ndef read(order_id: int):\n    if order_id not in orders:\n        raise HTTPException(404, \"Нет такого заказа\")\n    return orders[order_id]\n\nclient = TestClient(app)\ncases = [\n    (\"обычный заказ\", {\"product\": \"Чай\", \"count\": 1}, 201),\n    (\"верхняя граница\", {\"product\": \"Чай\", \"count\": 100}, 201),\n    (\"за границей\", {\"product\": \"Чай\", \"count\": 101}, 422),\n    (\"нет поля\", {\"product\": \"Чай\"}, 422),\n]\nfor name, body, want in cases:\n    got = client.post(\"/orders\", json=body).status_code\n    print(name, \"ok\" if got == want else f\"ОШИБКА: {got}\")\n# обычный заказ ok\n# верхняя граница ok\n# за границей ok\n# нет поля ok\nprint(client.get(\"/orders/2\").json())        # {'product': 'Чай', 'count': 100}\nprint(client.get(\"/orders/9\").status_code)   # 404\n```\n\n### Проверка ответа по схеме\nКод `200` ещё не значит, что ответ верный: поле могло пропасть или стать строкой. Поэтому тело сверяют с контрактом. Для Python есть библиотека `jsonschema`:\n```python\nfrom jsonschema import Draft202012Validator\n\nschema = {\"type\": \"object\", \"required\": [\"id\", \"count\"],\n          \"properties\": {\"id\": {\"type\": \"integer\"}, \"count\": {\"type\": \"integer\", \"minimum\": 1}}}\n\nanswer = {\"id\": \"7\", \"count\": 0}\nfor error in Draft202012Validator(schema).iter_errors(answer):\n    print(list(error.path), error.message)\n# ['id'] '7' is not of type 'integer'\n# ['count'] 0 is less than the minimum of 1\n```\nЕсть и программы, которые читают описание и сами придумывают сотни запросов, в том числе странных: например, Schemathesis. Они хорошо находят ответы `500` там, где должен быть `422`.\n\n## Mock-сервер: сервер понарошку\n**Mock-сервер** отвечает заготовленными данными вместо настоящего API. Он нужен, когда сервер ещё не готов, когда чужой API платный или когда надо вызвать редкую ошибку. Готовые программы, например Prism, берут ответы прямо из файла OpenAPI.\n\nПростой учебный сервер легко написать на стандартной библиотеке. Он берёт готовый ответ из словаря, а мы проверяем настоящим запросом:\n```python\nimport json\nimport threading\nfrom http.server import BaseHTTPRequestHandler, HTTPServer\nfrom urllib.request import urlopen\n\nANSWERS = {(\"GET\", \"/orders/7\"): (200, {\"id\": 7, \"product\": \"Чай\"})}\n\nclass Mock(BaseHTTPRequestHandler):\n    def do_GET(self):\n        status, body = ANSWERS.get((\"GET\", self.path), (404, {\"title\": \"нет примера\"}))\n        data = json.dumps(body).encode()\n        self.send_response(status)\n        self.send_header(\"Content-Type\", \"application/json\")\n        self.send_header(\"Content-Length\", str(len(data)))\n        self.end_headers()\n        self.wfile.write(data)\n\n    def log_message(self, *args):\n        pass\n\nserver = HTTPServer((\"127.0.0.1\", 0), Mock)\nthreading.Thread(target=server.serve_forever, daemon=True).start()\nwith urlopen(f\"http://127.0.0.1:{server.server_port}/orders/7\") as response:\n    print(response.status, json.load(response))      # 200 {'id': 7, 'product': 'Чай'}\nserver.shutdown()\n```\nПорт `0` просит систему выбрать любой свободный. Если же клиент написан на `httpx`, сервер вообще не нужен: класс `httpx.MockTransport` подменяет сеть функцией.\n\nПомните об опасности: учебный сервер может отстать от настоящего. Тесты зелёные, а работать не будет. Поэтому заготовки проверяют по тому же контракту и хотя бы иногда запускают тесты с настоящим API.\n\n## Типичные ошибки\n- Описание написали один раз и забыли: через полгода оно врёт.\n- В `responses` только `200`, про ошибки ни слова.\n- Забыт список `required`, и все поля выглядят необязательными.\n- В примерах документации настоящий ключ или данные настоящих клиентов.\n- Тест проверяет только код ответа и не смотрит в тело.\n- Тесты зависят от порядка: второй ждёт запись, созданную первым.\n\n## Итоги\n- OpenAPI — стандарт описания, Swagger UI и ReDoc — страницы, которые его показывают.\n- Обязательны `openapi`, `info` с `title` и `version`; операции лежат в `paths`, общие схемы — в `components`.\n- `$ref` избавляет от повторов, `required` перечисляет обязательные поля.\n- Контракт хранят в Git и сравнивают при каждом изменении.\n- Тест API проверяет код, тело, ошибки, доступ и последствия.\n- Mock-сервер заменяет API, которого ещё нет, но должен следовать контракту.",
  "tasks": [
   {
    "q": "Опишите в OpenAPI проверку здоровья сервиса: одна операция GET по пути /health.\n\nЧто нужно написать:\nФайл YAML. Версия стандарта «openapi» — 3.1.0. В «info» название Магазин и версия 1.0.0. В «paths» путь /health с методом get, у него «summary» со словами Проверка сервиса и ответ с кодом 200, в поле «description» которого написано Сервис работает.",
    "lang": "yaml",
    "starter": "openapi: 3.1.0\ninfo:\n  title:",
    "solution": "openapi: 3.1.0\ninfo:\n  title: Магазин\n  version: 1.0.0\npaths:\n  /health:\n    get:\n      summary: Проверка сервиса\n      responses:\n        \"200\":\n          description: Сервис работает",
    "method": "Это самый маленький полезный файл: версия стандарта, сведения об API и одна операция. Метод пишут маленькими буквами внутри пути. Код ответа берут в кавычки, чтобы он был строкой, а поле description у ответа обязательно.",
    "tests": [
     {
      "check": "y.openapi === \"3.1.0\" && y.info.title === \"Магазин\" && y.info.version === \"1.0.0\"",
      "label": "Версия стандарта 3.1.0 и заполненный info"
     },
     {
      "check": "y.paths[\"/health\"].get.summary === \"Проверка сервиса\"",
      "label": "Операция GET /health с описанием"
     },
     {
      "check": "y.paths[\"/health\"].get.responses[\"200\"].description === \"Сервис работает\"",
      "label": "Ответ 200 с полем description"
     }
    ]
   },
   {
    "q": "Опишите параметры операции GET /clients/{client_id}/orders: список заказов клиента с ограничением длины.\n\nЧто нужно написать:\nФрагмент YAML с одним ключом верхнего уровня «parameters». В нём список из двух параметров. Первый: client_id в пути, обязательный, целое число. Второй: limit в строке запроса, необязательный, целое число от 1 до 100, по умолчанию 20.",
    "lang": "yaml",
    "starter": "parameters:\n  - name: client_id",
    "solution": "parameters:\n  - name: client_id\n    in: path\n    required: true\n    schema:\n      type: integer\n  - name: limit\n    in: query\n    required: false\n    schema:\n      type: integer\n      minimum: 1\n      maximum: 100\n      default: 20",
    "method": "Место параметра задаёт поле in: path или query. Для параметра пути required: true обязательно по стандарту, для query строку required можно опустить, потому что по умолчанию там false. Тип и границы пишут внутри schema, а не рядом с именем.",
    "tests": [
     {
      "check": "(p => p.in === \"path\" && p.required === true && p.schema.type === \"integer\")(y.parameters.find(p => p.name === \"client_id\"))",
      "label": "client_id: обязательный параметр пути, целое число"
     },
     {
      "check": "(p => p.in === \"query\" && !p.required && p.schema.type === \"integer\")(y.parameters.find(p => p.name === \"limit\"))",
      "label": "limit: необязательный параметр строки запроса"
     },
     {
      "check": "(s => s.minimum === 1 && s.maximum === 100 && s.default === 20)(y.parameters.find(p => p.name === \"limit\").schema)",
      "label": "limit: границы 1 и 100, по умолчанию 20"
     }
    ]
   },
   {
    "q": "Опишите создание заказа: схему тела и операцию, которая на неё ссылается.\n\nЧто нужно написать:\nФрагмент YAML с ключами «paths» и «components». Схема OrderIn: объект с обязательными полями product (строка) и count (целое число не меньше 1) и необязательной строкой comment. Операция POST /orders: обязательное тело application/json со ссылкой на схему OrderIn, ответы 201 и 422, у каждого своё поле «description» с любым текстом.",
    "lang": "yaml",
    "starter": "paths:\n  /orders:\n    post:\n      summary: Создать заказ",
    "solution": "paths:\n  /orders:\n    post:\n      summary: Создать заказ\n      requestBody:\n        required: true\n        content:\n          application/json:\n            schema:\n              $ref: \"#/components/schemas/OrderIn\"\n      responses:\n        \"201\":\n          description: Заказ создан\n        \"422\":\n          description: Данные не прошли проверку\ncomponents:\n  schemas:\n    OrderIn:\n      type: object\n      required: [product, count]\n      properties:\n        product:\n          type: string\n        count:\n          type: integer\n          minimum: 1\n        comment:\n          type: string",
    "method": "Ссылку обязательно берут в кавычки: без них решётка после пробела начинает комментарий YAML. Поле comment описано в properties, но не названо в required, поэтому оно необязательное. Схема тела лежит внутри типа содержимого, так как один адрес может принимать разные форматы.",
    "tests": [
     {
      "check": "(s => s.type === \"object\" && [...s.required].sort().join() === \"count,product\" && s.properties.product.type === \"string\" && s.properties.comment.type === \"string\" && s.properties.count.type === \"integer\" && (s.properties.count.minimum === 1 || s.properties.count.exclusiveMinimum === 0))(y.components.schemas.OrderIn)",
      "label": "Схема OrderIn: поля, типы и обязательность"
     },
     {
      "check": "(b => b.required === true && b.content[\"application/json\"].schema.$ref === \"#/components/schemas/OrderIn\")(y.paths[\"/orders\"].post.requestBody)",
      "label": "Обязательное тело ссылается на схему"
     },
     {
      "check": "(r => !!r[\"201\"].description && !!r[\"422\"].description)(y.paths[\"/orders\"].post.responses)",
      "label": "Ответы 201 и 422 с описанием"
     }
    ]
   },
   {
    "q": "Составьте оглавление документации: выведите все операции из описания OpenAPI.\n\nВходные данные:\nОдна строка — объект JSON с полем paths. В нём ключи — пути, значения — объекты, где ключи — методы маленькими буквами, а значения — объекты операций. Поле summary у операции может отсутствовать.\n\nВыходные данные:\nПо одной строке на операцию в порядке из описания: «МЕТОД путь - описание», метод большими буквами. Если summary нет, вместо описания выведите «(без описания)». В последней строке — «операций: N».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nspec = json.loads(input())\ncount = 0\nfor path, item in spec[\"paths\"].items():\n    for method, operation in item.items():\n        print(f\"{method.upper()} {path} - {operation.get('summary', '(без описания)')}\")\n        count += 1\nprint(\"операций:\", count)",
    "method": "Два вложенных цикла: снаружи пути, внутри методы. Метод get со вторым аргументом даёт запасной текст. Примерно так Swagger UI строит свой список.",
    "tests": [
     {
      "input": "{\"paths\": {\"/orders\": {\"get\": {\"summary\": \"Список заказов\"}, \"post\": {}}}}",
      "expected": "GET /orders - Список заказов\nPOST /orders - (без описания)\nопераций: 2"
     },
     {
      "input": "{\"paths\": {}}",
      "expected": "операций: 0"
     },
     {
      "input": "{\"paths\": {\"/a\": {\"delete\": {\"summary\": \"Удалить\"}}, \"/b/{id}\": {\"get\": {\"summary\": \"Взять\"}}}}",
      "expected": "DELETE /a - Удалить\nGET /b/{id} - Взять\nопераций: 2"
     }
    ]
   },
   {
    "q": "Напишите проверку качества описания. У каждой операции ищут три ошибки: имя в фигурных скобках пути не описано в parameters с местом path; нет ни одного ответа об ошибке (код, начинающийся с 4); нет operationId.\n\nВходные данные:\nОдна строка — объект JSON с полем paths: путь, затем метод, затем операция. Поля parameters (список объектов с name и in), responses (объект с кодами) и operationId у операции могут отсутствовать.\n\nВыходные данные:\nДля каждой операции в порядке из описания — строки с ошибками вида «get /путь: текст». Тексты в таком порядке: «параметр ИМЯ не описан» (для каждого имени слева направо), «нет ответа 4xx», «нет operationId». Если ошибок нет во всём описании, выведите «замечаний нет».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport re\n\nspec = json.loads(input())\nfound = []\nfor path, item in spec[\"paths\"].items():\n    for method, op in item.items():\n        where = f\"{method} {path}: \"\n        known = {p[\"name\"] for p in op.get(\"parameters\", []) if p[\"in\"] == \"path\"}\n        for name in re.findall(r\"\\{(\\w+)\\}\", path):\n            if name not in known:\n                found.append(where + f\"параметр {name} не описан\")\n        if not any(code.startswith(\"4\") for code in op.get(\"responses\", {})):\n            found.append(where + \"нет ответа 4xx\")\n        if \"operationId\" not in op:\n            found.append(where + \"нет operationId\")\nprint(\"\\n\".join(found) or \"замечаний нет\")",
    "method": "Имена параметров достаёт регулярное выражение. Сравнивать нужно именно с параметрами, у которых in равно path: одноимённый параметр строки запроса не считается. Такие проверки запускают в CI, и плохое описание просто не попадает в главную ветку.",
    "tests": [
     {
      "input": "{\"paths\": {\"/orders/{id}\": {\"get\": {\"operationId\": \"getOrder\", \"parameters\": [{\"name\": \"id\", \"in\": \"path\"}], \"responses\": {\"200\": {}, \"404\": {}}}}}}",
      "expected": "замечаний нет"
     },
     {
      "input": "{\"paths\": {\"/c/{cid}/orders/{id}\": {\"get\": {\"parameters\": [{\"name\": \"cid\", \"in\": \"path\"}, {\"name\": \"id\", \"in\": \"query\"}], \"responses\": {\"200\": {}}}}}}",
      "expected": "get /c/{cid}/orders/{id}: параметр id не описан\nget /c/{cid}/orders/{id}: нет ответа 4xx\nget /c/{cid}/orders/{id}: нет operationId"
     },
     {
      "input": "{\"paths\": {\"/orders\": {\"get\": {\"operationId\": \"list\", \"responses\": {\"200\": {}}}, \"post\": {\"responses\": {\"201\": {}, \"422\": {}}}}}}",
      "expected": "get /orders: нет ответа 4xx\npost /orders: нет operationId"
     }
    ]
   },
   {
    "q": "Проверьте ответ сервера по схеме объекта. Типы в схеме: integer (целое число), string (строка), boolean (true или false). Логическое значение не считается целым числом. Лишние поля ответа ошибкой не считаются.\n\nВходные данные:\nПервая строка — схема: объект JSON с полями properties (имя поля и объект с полем type) и required (список имён). Вторая строка — ответ: объект JSON.\n\nВыходные данные:\nСтроки с ошибками: сначала «нет поля ИМЯ» для каждого пропавшего обязательного поля в порядке списка required, затем «ИМЯ: нужен ТИП» для каждого поля неверного типа в порядке properties. Если ошибок нет, выведите «соответствует».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nTYPES = {\"integer\": int, \"string\": str, \"boolean\": bool}\n\nschema = json.loads(input())\nanswer = json.loads(input())\nerrors = [f\"нет поля {name}\" for name in schema[\"required\"] if name not in answer]\nfor name, rule in schema[\"properties\"].items():\n    if name in answer and type(answer[name]) is not TYPES[rule[\"type\"]]:\n        errors.append(f\"{name}: нужен {rule['type']}\")\nprint(\"\\n\".join(errors) or \"соответствует\")",
    "method": "В Python значение True проходит проверку isinstance с int, потому что bool — его подкласс. Поэтому тип сравнивается точно, через type и is. Отсутствие поля и неверный тип — разные ошибки, и сообщать о них надо отдельно.",
    "tests": [
     {
      "input": "{\"properties\": {\"id\": {\"type\": \"integer\"}, \"name\": {\"type\": \"string\"}, \"paid\": {\"type\": \"boolean\"}}, \"required\": [\"id\", \"name\"]}\n{\"id\": 7, \"name\": \"Чай\", \"extra\": 1}",
      "expected": "соответствует"
     },
     {
      "input": "{\"properties\": {\"id\": {\"type\": \"integer\"}, \"name\": {\"type\": \"string\"}, \"paid\": {\"type\": \"boolean\"}}, \"required\": [\"id\", \"name\"]}\n{\"id\": \"7\", \"paid\": 1}",
      "expected": "нет поля name\nid: нужен integer\npaid: нужен boolean"
     },
     {
      "input": "{\"properties\": {\"count\": {\"type\": \"integer\"}}, \"required\": [\"count\"]}\n{\"count\": true}",
      "expected": "count: нужен integer"
     }
    ]
   },
   {
    "q": "Найдите, какие ответы из контракта не проверены тестами, а какие встретились в тестах, но не описаны.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк контракта: метод, путь и один или несколько кодов ответа через пробел. Затем целое число m (от 0 до 50) и m строк журнала тестов: метод, путь и полученный код. Пути в журнале записаны так же, как в контракте.\n\nВыходные данные:\nСначала строки «не проверено: МЕТОД путь код» в порядке контракта, затем «не описано: МЕТОД путь код» в порядке журнала, каждая тройка один раз. Если нет ни тех, ни других, выведите «полное покрытие».",
    "lang": "python",
    "starter": "",
    "solution": "contract = []\nfor _ in range(int(input())):\n    method, path, *codes = input().split()\n    contract += [f\"{method} {path} {code}\" for code in codes]\nseen = [input().strip() for _ in range(int(input()))]\n\nlines = [f\"не проверено: {x}\" for x in contract if x not in seen]\nlines += [f\"не описано: {x}\" for x in dict.fromkeys(seen) if x not in contract]\nprint(\"\\n\".join(lines) or \"полное покрытие\")",
    "method": "Приводим контракт и журнал к одному виду — строке «метод путь код», тогда остаётся сравнить два списка. Конструкция dict.fromkeys убирает повторы и сохраняет порядок. Неописанный код 500 в таком отчёте — почти всегда найденная ошибка сервера.",
    "tests": [
     {
      "input": "2\nGET /orders 200 401\nPOST /orders 201 422\n4\nGET /orders 200\nPOST /orders 201\nPOST /orders 500\nPOST /orders 500",
      "expected": "не проверено: GET /orders 401\nне проверено: POST /orders 422\nне описано: POST /orders 500"
     },
     {
      "input": "1\nGET /health 200\n1\nGET /health 200",
      "expected": "полное покрытие"
     },
     {
      "input": "1\nDELETE /orders/{id} 204 404\n0",
      "expected": "не проверено: DELETE /orders/{id} 204\nне проверено: DELETE /orders/{id} 404"
     }
    ]
   },
   {
    "q": "Сделайте ядро mock-сервера: найдите по запросу заготовленный ответ. Часть шаблона пути в фигурных скобках подходит под любую непустую часть запроса. Если подходят несколько шаблонов, важнее шаблон без фигурных скобок.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк «МЕТОД шаблон код тело»: тело — остаток строки, оно не пустое. Затем целое число m (от 1 до 20) и m строк «МЕТОД путь».\n\nВыходные данные:\nДля каждого запроса — «код тело». Если путь подходит под какой-нибудь шаблон, но метода для него нет, выведите «405». Если путь не подходит ни под один шаблон — «404».",
    "lang": "python",
    "starter": "",
    "solution": "def fits(template, path):\n    left, right = template.split(\"/\"), path.split(\"/\")\n    return len(left) == len(right) and all(\n        a == b or (a.startswith(\"{\") and b != \"\") for a, b in zip(left, right))\n\nroutes = []\nfor _ in range(int(input())):\n    method, template, code, body = input().split(\" \", 3)\n    routes.append((method, template, code, body))\nroutes.sort(key=lambda route: \"{\" in route[1])\n\nfor _ in range(int(input())):\n    method, path = input().split()\n    found = [route for route in routes if fits(route[1], path)]\n    exact = [route for route in found if route[0] == method]\n    if exact:\n        print(exact[0][2], exact[0][3])\n    else:\n        print(\"405\" if found else \"404\")",
    "method": "Путь и шаблон сравниваются по частям: либо части равны, либо в шаблоне стоит имя в скобках. Сортировка ставит шаблоны без скобок вперёд, а порядок остальных не меняет. Разница между 404 и 405 помогает клиенту понять, ошибся он в адресе или в методе.",
    "tests": [
     {
      "input": "3\nGET /orders/{id} 200 {\"id\": 7}\nGET /orders/last 200 {\"id\": 99}\nPOST /orders 201 {\"id\": 8}\n4\nGET /orders/15\nGET /orders/last\nGET /orders\nGET /clients",
      "expected": "200 {\"id\": 7}\n200 {\"id\": 99}\n405\n404"
     },
     {
      "input": "1\nGET /a/{x}/b 204 пусто\n3\nGET /a/1/b\nGET /a//b\nDELETE /a/1/b",
      "expected": "204 пусто\n404\n405"
     },
     {
      "input": "2\nGET / 200 главная страница\nDELETE /{any} 403 нельзя\n2\nGET /\nGET /x",
      "expected": "200 главная страница\n405"
     }
    ]
   },
   {
    "q": "Сравните две версии описания API и найдите, что сломает клиентов: пропавшие операции и новые обязательные параметры у прежних операций.\n\nВходные данные:\nДве строки — два объекта JSON, старый и новый. Ключ — операция вида «GET /orders», значение — объект, в котором ключи — имена параметров, а значения true (обязательный) или false.\n\nВыходные данные:\nПо операциям старого описания в его порядке: «удалено: ОПЕРАЦИЯ» или, для каждого параметра, который стал обязательным или появился сразу обязательным, «обязателен: ОПЕРАЦИЯ имя» в порядке нового описания. В конце строка «вердикт: ломает» или «вердикт: совместимо».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nold = json.loads(input())\nnew = json.loads(input())\nbroken = False\nfor operation, params in old.items():\n    if operation not in new:\n        print(\"удалено:\", operation)\n        broken = True\n        continue\n    for name, required in new[operation].items():\n        if required and not params.get(name, False):\n            print(\"обязателен:\", operation, name)\n            broken = True\nprint(\"вердикт:\", \"ломает\" if broken else \"совместимо\")",
    "method": "Выражение params.get(name, False) объединяет два случая: параметра раньше не было или он был необязательным. Исчезнувший параметр и новая операция старым клиентам обычно не мешают. Такую проверку ставят в CI, чтобы случайная правка модели не изменила контракт незаметно.",
    "tests": [
     {
      "input": "{\"GET /orders\": {\"limit\": false}, \"GET /clients\": {}}\n{\"GET /orders\": {\"limit\": true, \"shop\": true, \"sort\": false}}",
      "expected": "обязателен: GET /orders limit\nобязателен: GET /orders shop\nудалено: GET /clients\nвердикт: ломает"
     },
     {
      "input": "{\"GET /orders\": {\"limit\": false}}\n{\"GET /orders\": {\"limit\": false, \"sort\": false}, \"POST /orders\": {\"shop\": true}}",
      "expected": "вердикт: совместимо"
     },
     {
      "input": "{\"POST /pay\": {\"key\": true}}\n{\"POST /pay\": {\"key\": true, \"amount\": true}}",
      "expected": "обязателен: POST /pay amount\nвердикт: ломает"
     }
    ]
   },
   {
    "q": "Постройте пример тела запроса по схеме с ссылками. Правила для схемы: если есть «$ref», берётся схема по ссылке; если есть «example», берётся его значение; объект собирается из всех полей properties; массив — список из одного примера items; integer даёт 0, string даёт «string», boolean даёт true.\n\nВходные данные:\nПервая строка — объект JSON со схемами: имя и схема. Вторая строка — имя схемы, для которой нужен пример. Ссылки имеют вид «#/components/schemas/ИМЯ» и не образуют кругов.\n\nВыходные данные:\nОдна строка — пример в формате JSON, как у json.dumps с параметром ensure_ascii=False. Поля идут в порядке properties.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nschemas = json.loads(input())\nSIMPLE = {\"integer\": 0, \"string\": \"string\", \"boolean\": True}\n\ndef example(schema):\n    if \"$ref\" in schema:\n        return example(schemas[schema[\"$ref\"].split(\"/\")[-1]])\n    if \"example\" in schema:\n        return schema[\"example\"]\n    if schema[\"type\"] == \"object\":\n        return {name: example(part) for name, part in schema[\"properties\"].items()}\n    if schema[\"type\"] == \"array\":\n        return [example(schema[\"items\"])]\n    return SIMPLE[schema[\"type\"]]\n\nprint(json.dumps(example(schemas[input().strip()]), ensure_ascii=False))",
    "method": "Схемы вложены друг в друга, поэтому естественно решение с рекурсией: пример объекта складывается из примеров его полей. Имя схемы — последняя часть ссылки. Так mock-серверы отвечают правдоподобными данными, когда готового примера в описании нет.",
    "tests": [
     {
      "input": "{\"Item\": {\"type\": \"object\", \"properties\": {\"name\": {\"type\": \"string\", \"example\": \"Чай\"}, \"count\": {\"type\": \"integer\"}}}, \"Order\": {\"type\": \"object\", \"properties\": {\"id\": {\"type\": \"integer\", \"example\": 7}, \"items\": {\"type\": \"array\", \"items\": {\"$ref\": \"#/components/schemas/Item\"}}}}}\nOrder",
      "expected": "{\"id\": 7, \"items\": [{\"name\": \"Чай\", \"count\": 0}]}"
     },
     {
      "input": "{\"Tags\": {\"type\": \"array\", \"items\": {\"type\": \"string\"}}}\nTags",
      "expected": "[\"string\"]"
     },
     {
      "input": "{\"A\": {\"type\": \"object\", \"properties\": {\"ok\": {\"type\": \"boolean\"}, \"b\": {\"$ref\": \"#/components/schemas/B\"}}}, \"B\": {\"type\": \"string\", \"example\": \"да\"}}\nA",
      "expected": "{\"ok\": true, \"b\": \"да\"}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем OpenAPI отличается от Swagger UI?",
    "o": [
     "OpenAPI — платная версия, Swagger UI — бесплатная",
     "OpenAPI описывает только XML, Swagger UI — только JSON",
     "OpenAPI — стандарт описания, Swagger UI показывает его на странице",
     "Это два разных имени одного и того же сервера"
    ],
    "a": 2,
    "e": "Файл описания один, а показать его могут разные программы: Swagger UI, ReDoc и другие."
   },
   {
    "q": "Что означает поле openapi: 3.1.0 в начале файла?",
    "o": [
     "Версию стандарта, по которому написан файл",
     "Версию вашего API для клиентов",
     "Наименьшую версию Python для сервера",
     "Число операций в этом описании"
    ],
    "a": 0,
    "e": "Версия самого API пишется в info.version, и эти два числа никак не связаны."
   },
   {
    "q": "В схеме есть properties, но нет списка required. Что это значит?",
    "o": [
     "Все описанные поля обязательны",
     "Все описанные поля необязательны",
     "Схема ошибочна и не читается",
     "Обязательно только первое поле"
    ],
    "a": 1,
    "e": "Обязательность задаёт только список required. Без него пустой объект проходит проверку."
   },
   {
    "q": "Какой параметр в OpenAPI всегда должен иметь required: true?",
    "o": [
     "Параметр строки запроса",
     "Параметр заголовка",
     "Параметр пути",
     "Параметр cookie"
    ],
    "a": 2,
    "e": "Без части пути получится другой адрес, поэтому параметр пути не может быть необязательным."
   },
   {
    "q": "Вы бросаете HTTPException(409) внутри функции FastAPI. Появится ли 409 в документации?",
    "o": [
     "Да, фреймворк читает тело функции",
     "Да, но только в ReDoc, а не в Swagger UI",
     "Нет, его нужно указать в аргументе responses",
     "Нет, ошибки в OpenAPI описывать запрещено"
    ],
    "a": 2,
    "e": "Описание строится из аннотаций и параметров декоратора, внутрь функции FastAPI не заглядывает."
   },
   {
    "q": "Что такое подход design first?",
    "o": [
     "Сначала рисуют экран, затем базу данных",
     "Сначала пишут код, описание строится из него",
     "Сначала согласуют описание, затем пишут код",
     "Сначала пишут тесты, описание не нужно вовсе"
    ],
    "a": 2,
    "e": "Команды договариваются о контракте и работают одновременно, а сервер на время заменяет mock."
   },
   {
    "q": "Почему в тесте API мало проверить код ответа?",
    "o": [
     "Код ответа приходит позже самого тела",
     "При коде 200 тело может быть неверным",
     "Клиенты не видят код ответа сервера",
     "Код 200 бывает только у метода GET"
    ],
    "a": 1,
    "e": "Поле могло пропасть или сменить тип. Поэтому тело сверяют со схемой."
   },
   {
    "q": "Зачем нужен mock-сервер?",
    "o": [
     "Ускорять настоящий API за счёт кеша",
     "Отвечать заготовленными данными вместо настоящего API",
     "Хранить ключи доступа к чужим API",
     "Переводить описание из YAML в JSON"
    ],
    "a": 1,
    "e": "Он помогает, когда сервер не готов, платный или когда нужно вызвать редкую ошибку."
   },
   {
    "q": "Чем опасен mock-сервер?",
    "o": [
     "Он открывает доступ к рабочей базе",
     "Он всегда медленнее настоящего API",
     "Он удаляет файл с описанием контракта",
     "Он может разойтись с настоящим API"
    ],
    "a": 3,
    "e": "Тесты с устаревшими заготовками проходят, а настоящий сервер отвечает иначе."
   },
   {
    "q": "Зачем хранить файл OpenAPI в Git?",
    "o": [
     "Git сам исправит ошибки в описании",
     "Видно, как каждое изменение меняет контракт",
     "Без этого не откроется страница /docs",
     "Git отправит описание всем клиентам"
    ],
    "a": 1,
    "e": "Разница в файле сразу показывает поломку контракта, а тест в CI может её остановить."
   }
  ]
 },
 {
  "id": "ap-3-1",
  "body": "## Чужой API: вы зависите от того, чем не управляете\nПочти любой сервис опирается на другие: курс валют, доставка, карты, оплата. Подключить чужой API — это **интеграция** (third-party integration). Сервер на той стороне может замедлиться, сломаться, поменять ответ, ограничить вас или закрыться. Предупредят не всегда.\n\nПоэтому интеграцию строят по двум правилам:\n- чужой API виден только в **одном месте** вашей программы;\n- любой его сбой **ожидаем**: программа знает, что делать.\n\nТаймауты, паузы и ключ идемпотентности вы изучали в курсе о сетях. Здесь соберём из них настоящего клиента.\n\n## REST API Integration: с чего начать\nДо первой строчки кода прочитайте документацию и выпишите:\n- основной адрес и отдельный адрес для проб. Учебный стенд называют **sandbox** («песочница»);\n- способ входа: ключ, токен, срок его жизни;\n- лимиты: сколько запросов и за какой период;\n- как устроены страницы, фильтры, ошибки;\n- какие единицы: рубли или копейки, какой часовой пояс у дат.\n\nПотом сделайте пробный запрос руками и сохраните настоящий ответ в файл: он пригодится в тестах. Удобен `curl`:\n```bash\ncurl --connect-timeout 3 --max-time 10 --retry 2 \\\n  -H \"Authorization: Bearer $DELIVERY_TOKEN\" \\\n  \"https://api.example.com/v1/parcels?status=sent&limit=50\"\n```\n`--connect-timeout` ограничивает соединение, `--max-time` — всю операцию, `--retry` повторяет временные ошибки. Адрес взят в кавычки, потому что знак `&` без них оболочка поймёт по-своему. Заголовок — в **двойных** кавычках: в одинарных переменная `$DELIVERY_TOKEN` не подставится.\n\n## Класс клиента\nВся работа с чужим API прячется в один класс. Остальной код вызывает понятные методы и не знает ни адресов, ни заголовков. Возьмём `httpx`: один объект `httpx.Client` держит соединения открытыми и хранит общие настройки.\n\nЧтобы примеры работали без сети, подменим сеть функцией. Для этого в `httpx` есть `MockTransport`, он же пригодится в тестах:\n```python\nimport httpx\n\ndef fake_api(request):\n    print(request.method, request.url, request.headers[\"Authorization\"])\n    return httpx.Response(200, json={\"id\": 7, \"state\": \"SENT\"})\n\nclass DeliveryClient:\n    def __init__(self, token, transport=None):\n        self.http = httpx.Client(\n            base_url=\"https://api.example.com/v1\",\n            headers={\"Authorization\": f\"Bearer {token}\"},\n            timeout=httpx.Timeout(10, connect=3),\n            transport=transport,\n        )\n\n    def parcel(self, number):\n        return self.http.get(f\"/parcels/{number}\").json()\n\nclient = DeliveryClient(\"test-token\", transport=httpx.MockTransport(fake_api))\nprint(client.parcel(7))\n# GET https://api.example.com/v1/parcels/7 Bearer test-token\n# {'id': 7, 'state': 'SENT'}\n```\nБез аргумента `transport` этот же класс пойдёт в настоящую сеть. Токен приходит снаружи: его берут из переменной окружения, а не пишут в код.\n\n### Свой вид данных\nНе раздавайте чужой JSON по всей программе. Переведите его в свою модель сразу на входе:\n```python\nfrom dataclasses import dataclass\n\nSTATES = {\"NEW\": \"новая\", \"SENT\": \"в пути\", \"DONE\": \"доставлена\"}\n\n@dataclass\nclass Parcel:\n    number: int\n    state: str\n    price_kop: int\n\ndef to_parcel(raw):\n    return Parcel(number=int(raw[\"id\"]), state=STATES.get(raw[\"state\"], \"неизвестно\"),\n                  price_kop=round(float(raw[\"price\"]) * 100))\n\nprint(to_parcel({\"id\": \"7\", \"state\": \"SENT\", \"price\": \"349.90\", \"debug\": \"x\"}))\n# Parcel(number=7, state='в пути', price_kop=34990)\nprint(to_parcel({\"id\": 8, \"state\": \"LOST\", \"price\": \"0\"}).state)      # неизвестно\n```\nЕсли завтра поставщик переименует поле, вы поправите одну функцию. Незнакомый статус не роняет программу, лишние поля пропускаются.\n\n## API Error Handling: понятные ошибки\nУ `httpx` есть свои исключения, но остальной код не должен о них знать: завтра вы смените библиотеку. Сделайте небольшое семейство своих ошибок. Делите их по тому, **что делать дальше**:\n```python\nimport httpx\n\nclass ApiError(Exception):\n    \"\"\"Общий предок: его ловят, когда причина не важна.\"\"\"\n\nclass NotFound(ApiError): pass         # ничего нет, повторять незачем\nclass BadRequest(ApiError): pass       # мы послали не то, чинить код\nclass AuthError(ApiError): pass        # ключ неверный или истёк\nclass Temporary(ApiError): pass        # сбой пройдёт, можно повторить\n\nKINDS = {401: AuthError, 403: AuthError, 404: NotFound}\n\ndef check(response):\n    code = response.status_code\n    if code < 400:\n        return response\n    try:\n        detail = response.json().get(\"detail\", \"\")\n    except ValueError:\n        detail = response.text[:100]\n    if code == 429 or code >= 500:\n        raise Temporary(f\"{code} {detail}\")\n    raise KINDS.get(code, BadRequest)(f\"{code} {detail}\")\n\nfor answer in [httpx.Response(404, json={\"detail\": \"нет посылки 9\"}),\n               httpx.Response(502, text=\"<html>Bad Gateway</html>\"),\n               httpx.Response(422, json={\"detail\": \"вес меньше нуля\"})]:\n    try:\n        check(answer)\n    except ApiError as error:\n        print(type(error).__name__, \"|\", error)\n# NotFound | 404 нет посылки 9\n# Temporary | 502 <html>Bad Gateway</html>\n# BadRequest | 422 вес меньше нуля\n```\nОбратите внимание на `502`: тело там не JSON, а страница посредника. Код, который сразу зовёт `.json()`, упадёт с непонятной ошибкой разбора и скроет настоящую причину.\n\nВ журнал пишите метод, путь, код и идентификатор запроса, если поставщик его присылает: с ним поддержка быстро найдёт ваш случай. Ключи и токены в журнал не попадают никогда.\n\n## API Timeouts и API Retries вместе\nТаймаут без повтора превращает каждую мелкую помеху в ошибку. Повтор без общего предела заставит пользователя ждать минуты. Поэтому ограничивают три числа: время одной попытки, число попыток и **общий срок** (deadline):\n```python\nclass Temporary(Exception):\n    def __init__(self, text, retry_after=None):\n        super().__init__(text)\n        self.retry_after = retry_after\n\ndef with_retries(action, clock, sleep, attempts=4, base=1, deadline=20):\n    start = clock()\n    for number in range(attempts):\n        try:\n            return action()\n        except Temporary as error:\n            pause = error.retry_after or base * 2 ** number\n            if number == attempts - 1 or clock() - start + pause > deadline:\n                raise\n            print(f\"{error}: пауза {pause} с\")\n            sleep(pause)\n\nnow = [0]                                     # часы понарошку\ndef sleep(seconds):\n    now[0] += seconds\n\nanswers = [Temporary(\"503\"), Temporary(\"429\", retry_after=7), \"готово\"]\ndef action():\n    answer = answers.pop(0)\n    if isinstance(answer, Exception):\n        raise answer\n    return answer\n\nprint(with_retries(action, clock=lambda: now[0], sleep=sleep), \"через\", now[0], \"с\")\n# 503: пауза 1 с\n# 429: пауза 7 с\n# готово через 8 с\n```\nЧасы и сон приходят параметрами. В рабочей программе это `time.monotonic` и `time.sleep`, а в примере и в тестах — подделка, которая не тратит время. В настоящем коде к паузе добавьте случайность, как в курсе о сетях.\n\nПовторять можно `GET`, `PUT`, `DELETE`. Для `POST` нужен ключ идемпотентности, один на все попытки.\n\n### Предохранитель\nЕсли поставщик лежит уже десять минут, повторы только тормозят вас. **Предохранитель** (circuit breaker) считает неудачи подряд. Набралось несколько — он **размыкается**: запросы сразу получают отказ, в сеть никто не идёт. Через заданное время пропускает один **пробный** запрос. Удался — всё как раньше, нет — ждём ещё.\n\nА пользователю в это время показывают запасной вариант: вчерашний курс с пометкой, сообщение «стоимость доставки уточним позже». Хуже всего, если из-за неработающей доставки не открывается весь магазин.\n\n## API Rate Limits: не дожидаться отказа\nЕсли известно, что разрешено 5 запросов в секунду, проще самому идти не чаще одного раза в 200 мс, чем собирать ответы `429`:\n```python\nclass Pace:\n    def __init__(self, per_second):\n        self.step, self.next_at = 1 / per_second, 0\n\n    def wait(self, now):\n        pause = max(0, self.next_at - now)\n        self.next_at = now + pause + self.step\n        return pause\n\npace = Pace(per_second=5)\nprint([round(pace.wait(t), 2) for t in [0, 0, 0, 1.0]])      # [0, 0.2, 0.4, 0]\n```\nПомните и о заголовках с остатком: многие API в каждом ответе сообщают, сколько запросов ещё можно сделать. Ещё три способа тратить меньше: кешировать то, что меняется редко, брать пачкой вместо запроса на каждую запись и просить большую страницу.\n\n## API Filtering: просите только нужное\nФильтровать должен сервер. Скачать миллион записей и выбрать десять у себя — плохая идея. Параметры собирает библиотека, она же кодирует пробелы и кириллицу. Пустые значения уберите, иначе уйдёт странное `city=None`:\n```python\nfrom urllib.parse import urlencode\n\ndef query(**filters):\n    return urlencode({k: v for k, v in filters.items() if v is not None}, doseq=True)\n\nprint(query(status=[\"new\", \"sent\"], city=\"Тверь\", limit=50, courier=None))\n# status=new&status=sent&city=%D0%A2%D0%B2%D0%B5%D1%80%D1%8C&limit=50\n```\nПараметр `doseq=True` превращает список в повторяющееся имя. Но это соглашение не общее: другой API ждёт `status=new,sent`. Смотрите документацию. Незнакомый фильтр многие API молча пропускают и возвращают всё, поэтому проверьте, что ответ действительно отфильтрован.\n\n### Только изменения\nДля регулярной загрузки важен фильтр «изменено после», например `updated_since`. Запомните самое позднее время из полученных записей и в следующий раз просите с него. Берите с небольшим **нахлёстом**, например на минуту раньше: часы серверов немного расходятся. Повторно пришедшие записи не страшны, если вы обновляете их по `id`, а не добавляете новой строкой.\n\n## API Pagination: обойти все страницы\nСписок чужой API отдаёт частями. Удобно спрятать страницы в генератор: вызывающий видит просто поток записей.\n```python\nimport httpx\n\nPAGES = {None: {\"items\": [1, 2], \"next\": \"abc\"}, \"abc\": {\"items\": [3, 4], \"next\": \"xyz\"},\n         \"xyz\": {\"items\": [5], \"next\": None}}\n\ndef fake_api(request):\n    return httpx.Response(200, json=PAGES[request.url.params.get(\"cursor\")])\n\ndef parcels(http, max_pages=1000):\n    cursor, seen = None, set()\n    for _ in range(max_pages):\n        params = {\"limit\": 2} if cursor is None else {\"limit\": 2, \"cursor\": cursor}\n        page = http.get(\"/parcels\", params=params).json()\n        yield from page[\"items\"]\n        cursor = page[\"next\"]\n        if cursor is None:\n            return\n        if cursor in seen:\n            raise RuntimeError(\"курсор повторился\")\n        seen.add(cursor)\n    raise RuntimeError(\"слишком много страниц\")\n\nhttp = httpx.Client(base_url=\"https://api.example.com\", transport=httpx.MockTransport(fake_api))\nprint(list(parcels(http)))      # [1, 2, 3, 4, 5]\n```\nЗдесь две защиты от бесконечного цикла: предел страниц и проверка повтора курсора. Предел **не** молчит: неполные данные без предупреждения опаснее ошибки. Курсор не разбирайте и не собирайте сами, это непрозрачная строка.\n\n### Ссылка в заголовке Link\nНекоторые API, например GitHub, отдают адрес следующей страницы в заголовке:\n```python\nimport httpx\n\nresponse = httpx.Response(200, headers={\n    \"Link\": '<https://api.example.com/p?page=3>; rel=\"next\", <https://api.example.com/p?page=9>; rel=\"last\"'})\nprint(response.links[\"next\"][\"url\"])       # https://api.example.com/p?page=3\nprint(\"prev\" in response.links)            # False\n```\nСтраницы идут, пока есть ссылка `next`. Прежде чем отправить по ней токен, убедитесь, что адрес ведёт на тот же сервер.\n\n## Типичные ошибки\n- Вызовы чужого API разбросаны по всему коду.\n- Ответ `200` с телом `{\"error\": …}` принят за успех: есть API, которые отвечают и так.\n- Поле `next` проверяют по пустому списку записей: после фильтра страница бывает пустой, а следующая — нет.\n- Тесты ходят в настоящий API: они медленные и ломаются без вашей вины.\n- Повтор ошибки `401`: ключ не станет верным, а вас могут заблокировать.\n\n## Итоги\n- Чужой API живёт в одном классе, наружу выходят ваши модели и ваши ошибки.\n- Ошибки делят по действию: чинить запрос, менять ключ, повторить.\n- Повторы ограничены числом попыток и общим сроком, `Retry-After` важнее своей паузы.\n- Предохранитель бережёт вас от лежащего поставщика, запасной вариант — пользователя.\n- Фильтрует сервер, страницы обходит генератор с защитой от бесконечного цикла.\n- `MockTransport` позволяет проверить клиента без сети.",
  "tasks": [
   {
    "q": "Соберите строку параметров для фильтра. Значение null пропускается. Список превращается в несколько параметров с одним именем, пустой список пропускается. Логические значения пишутся словами true и false.\n\nВходные данные:\nОдна строка — объект JSON: имя фильтра и значение. Значение — строка, целое число, true, false, null или список строк.\n\nВыходные данные:\nОдна строка — параметры в порядке из объекта, закодированные для адреса, например «status=new&limit=50». Пробел записывается знаком плюс. Если параметров нет, выведите «без фильтра».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom urllib.parse import urlencode\n\npairs = []\nfor name, value in json.loads(input()).items():\n    if value is None:\n        continue\n    if isinstance(value, bool):\n        value = str(value).lower()\n    for item in value if isinstance(value, list) else [value]:\n        pairs.append((name, item))\nprint(urlencode(pairs) or \"без фильтра\")",
    "method": "Функция urlencode принимает список пар, так одно имя может встретиться несколько раз. Без отдельной обработки логических значений в адрес попало бы True с большой буквы, а многие серверы его не поймут. Пустой список просто не даёт ни одной пары.",
    "tests": [
     {
      "input": "{\"status\": [\"new\", \"sent\"], \"city\": null, \"limit\": 50}",
      "expected": "status=new&status=sent&limit=50"
     },
     {
      "input": "{\"q\": \"red tea\", \"paid\": true, \"tags\": []}",
      "expected": "q=red+tea&paid=true"
     },
     {
      "input": "{\"courier\": null}",
      "expected": "без фильтра"
     }
    ]
   },
   {
    "q": "Сделайте пробный запрос к чужому API из командной строки.\n\nЧто нужно написать:\nОдну команду curl. Адрес https://api.example.com/v1/parcels с параметрами status=sent и limit=50. Не больше 3 секунд на соединение и 10 секунд на всю операцию, 2 повтора при временной ошибке. Заголовок Authorization со словом Bearer и токеном из переменной окружения DELIVERY_TOKEN.",
    "lang": "bash",
    "starter": "curl https://api.example.com/v1/parcels",
    "solution": "curl --connect-timeout 3 --max-time 10 --retry 2 \\\n  -H \"Authorization: Bearer $DELIVERY_TOKEN\" \\\n  \"https://api.example.com/v1/parcels?status=sent&limit=50\"",
    "method": "Кавычки здесь важны дважды. Адрес со знаком & без кавычек оболочка разорвёт на две команды. Заголовок пишут в двойных кавычках: в одинарных на сервер уйдёт буквально $DELIVERY_TOKEN. Порядок ключей curl значения не имеет.",
    "tests": [
     {
      "check": "cmds.length === 1 && (w => w[0] === \"curl\" && w[w.indexOf(\"--connect-timeout\") + 1] === \"3\" && (w[w.indexOf(\"--max-time\") + 1] === \"10\" || w[w.indexOf(\"-m\") + 1] === \"10\" || w.includes(\"-m10\")) && w[w.indexOf(\"--retry\") + 1] === \"2\")(cmds[0].words)",
      "label": "Ограничения времени и число повторов"
     },
     {
      "check": "(w => w.some((x, i) => /^authorization:\\s*Bearer \\$(DELIVERY_TOKEN|\\{DELIVERY_TOKEN\\})$/i.test(x.replace(/^(-H|--header=)/, \"\")) && (/^(-H|--header)$/.test(w[i - 1]) || x.startsWith(\"-H\"))))(cmds[0].words) && !/'[^'\"]*DELIVERY_TOKEN/.test(code)",
      "label": "Токен из переменной, заголовок в двойных кавычках"
     },
     {
      "check": "(w => { const t = w.join(\" \"), u = w.some(x => /^https:\\/\\/api\\.example\\.com\\/v1\\/parcels\\/?(\\?|$)/.test(x)); const inUrl = w.some(x => /^https:[^?]*\\?(status=sent&limit=50|limit=50&status=sent)$/.test(x)) && /([\"'])https:[^\"']*&[^\"']*\\1|\\\\&/.test(code); const byG = (w.includes(\"-G\") || w.includes(\"--get\")) && /(-d|--data|--data-urlencode) ?\\S*status=sent/.test(t) && /limit=50/.test(t) && (!/status=sent&|limit=50&/.test(t) || /[\"'][^\"']*&[^\"']*[\"']/.test(code)); return u && (inUrl || byG); })(cmds[0].words)",
      "label": "Адрес и оба параметра, знак & под защитой кавычек"
     }
    ]
   },
   {
    "q": "Превратите ответ чужого API в понятную ошибку. Вид ошибки: 401 и 403 — AuthError, 404 — NotFound, 429 и все коды от 500 — Temporary, остальные коды от 400 — BadRequest.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк: код ответа (от 200 до 599), пробел и тело ответа до конца строки. Тело не пустое, но может не быть правильным JSON.\n\nВыходные данные:\nДля кода меньше 400 — «ok». Для остальных — «Вид: текст». Текст — значение поля detail, если тело — объект JSON с таким полем, иначе первые 20 символов тела.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef kind(code):\n    if code in (401, 403):\n        return \"AuthError\"\n    if code == 404:\n        return \"NotFound\"\n    return \"Temporary\" if code == 429 or code >= 500 else \"BadRequest\"\n\nfor _ in range(int(input())):\n    code, body = input().split(\" \", 1)\n    if int(code) < 400:\n        print(\"ok\")\n        continue\n    try:\n        data = json.loads(body)\n    except ValueError:\n        data = None\n    if isinstance(data, dict) and \"detail\" in data:\n        text = data[\"detail\"]\n    else:\n        text = body[:20]\n    print(f\"{kind(int(code))}: {text}\")",
    "method": "Ошибочный ответ часто приходит не от самого API, а от посредника, и тело там — страница HTML. Поэтому разбор JSON обёрнут в try. Проверка isinstance нужна, потому что правильным JSON может быть и список, и просто строка.",
    "tests": [
     {
      "input": "3\n200 {\"id\": 7}\n404 {\"detail\": \"нет посылки 9\"}\n502 <html><body>Bad Gateway</body></html>",
      "expected": "ok\nNotFound: нет посылки 9\nTemporary: <html><body>Bad Gate"
     },
     {
      "input": "3\n401 {\"detail\": \"ключ истёк\"}\n422 {\"error\": \"вес\"}\n429 [\"too many\"]",
      "expected": "AuthError: ключ истёк\nBadRequest: {\"error\": \"вес\"}\nTemporary: [\"too many\"]"
     },
     {
      "input": "2\n204 -\n409 \"занято\"",
      "expected": "ok\nBadRequest: \"занято\""
     }
    ]
   },
   {
    "q": "Найдите в заголовке Link адрес следующей страницы. Токен можно отправлять только на свой сервер, поэтому проверьте имя сервера в найденном адресе.\n\nВходные данные:\nПервая строка — имя сервера, например api.example.com. Вторая строка — значение заголовка Link: одна или несколько частей через запятую и пробел, каждая вида «<адрес>; rel=\"имя\"». В адресах нет запятых.\n\nВыходные данные:\nАдрес с именем next, или «чужой сервер», если он ведёт на другой сервер, или «последняя страница», если части с именем next нет.",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom urllib.parse import urlsplit\n\nhost = input().strip()\nlinks = {rel: url for url, rel in re.findall(r'<([^>]+)>;\\s*rel=\"(\\w+)\"', input())}\nif \"next\" not in links:\n    print(\"последняя страница\")\nelif urlsplit(links[\"next\"]).hostname != host:\n    print(\"чужой сервер\")\nelse:\n    print(links[\"next\"])",
    "method": "Регулярное выражение достаёт пары «адрес и имя», из них получается словарь. Сравнивать нужно имя сервера из urlsplit, а не искать подстроку: адрес https://api.example.com.evil.example содержит нужное имя, но ведёт совсем в другое место.",
    "tests": [
     {
      "input": "api.example.com\n<https://api.example.com/p?page=3>; rel=\"next\", <https://api.example.com/p?page=9>; rel=\"last\"",
      "expected": "https://api.example.com/p?page=3"
     },
     {
      "input": "api.example.com\n<https://api.example.com/p?page=1>; rel=\"first\", <https://api.example.com/p?page=8>; rel=\"prev\"",
      "expected": "последняя страница"
     },
     {
      "input": "api.example.com\n<https://api.example.com.evil.example/p?page=2>; rel=\"next\"",
      "expected": "чужой сервер"
     }
    ]
   },
   {
    "q": "Обойдите страницы с курсором и соберите все записи. Начните со страницы start. Остановитесь с ошибкой, если курсор привёл на уже пройденную страницу или если прочитано max_pages страниц, а следующая ещё есть.\n\nВходные данные:\nПервая строка — целое число max_pages (от 1 до 100). Вторая строка — объект JSON: имя страницы и объект с полями items (список целых чисел) и next (имя следующей страницы или null). Страница start есть всегда.\n\nВыходные данные:\nПервая строка — все собранные числа через пробел или слово «пусто», если их нет. Вторая строка — «готово», «цикл» или «предел».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nmax_pages = int(input())\npages = json.loads(input())\nitems, seen, cursor, result = [], set(), \"start\", \"готово\"\nwhile cursor is not None:\n    if cursor in seen:\n        result = \"цикл\"\n        break\n    if len(seen) == max_pages:\n        result = \"предел\"\n        break\n    seen.add(cursor)\n    items += pages[cursor][\"items\"]\n    cursor = pages[cursor][\"next\"]\nprint(*items or [\"пусто\"])\nprint(result)",
    "method": "Цикл продолжается, пока есть курсор, а не пока страницы непустые: пустая страница посередине — обычное дело. Множество пройденных курсоров ловит цикл и заодно считает страницы. Причину остановки сообщаем явно, чтобы неполный список не приняли за полный.",
    "tests": [
     {
      "input": "10\n{\"start\": {\"items\": [1, 2], \"next\": \"a\"}, \"a\": {\"items\": [], \"next\": \"b\"}, \"b\": {\"items\": [3], \"next\": null}}",
      "expected": "1 2 3\nготово"
     },
     {
      "input": "10\n{\"start\": {\"items\": [5], \"next\": \"a\"}, \"a\": {\"items\": [6], \"next\": \"start\"}}",
      "expected": "5 6\nцикл"
     },
     {
      "input": "1\n{\"start\": {\"items\": [], \"next\": \"a\"}, \"a\": {\"items\": [1], \"next\": null}}",
      "expected": "пусто\nпредел"
     }
    ]
   },
   {
    "q": "Переведите чужие записи о посылках в свою модель и отделите испорченные. Статусы NEW, SENT, DONE означают «новая», «в пути», «доставлена», любой другой — «неизвестно». Цена приходит строкой в рублях, а нам нужны целые копейки.\n\nВходные данные:\nОдна строка — список JSON из объектов. Правильная запись имеет поле id (целое число или строка из цифр), state (строка) и price (строка с числом, например «349.90»). Остальные поля не нужны.\n\nВыходные данные:\nДля каждой правильной записи — «id|статус|копейки». Запись без нужного поля или с неправильным числом пропускается. Последняя строка — «пропущено: N».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom decimal import Decimal, InvalidOperation\n\nSTATES = {\"NEW\": \"новая\", \"SENT\": \"в пути\", \"DONE\": \"доставлена\"}\n\nskipped = 0\nfor raw in json.loads(input()):\n    try:\n        number = int(raw[\"id\"])\n        state = STATES.get(raw[\"state\"], \"неизвестно\")\n        price = int(Decimal(raw[\"price\"]) * 100)\n    except (KeyError, ValueError, InvalidOperation):\n        skipped += 1\n        continue\n    print(f\"{number}|{state}|{price}\")\nprint(\"пропущено:\", skipped)",
    "method": "Весь перевод стоит внутри одного try: запись либо годится целиком, либо пропускается. Деньги разбираем через Decimal, чтобы 19.99 не стало 1998 копейками из-за дробных чисел. Число пропущенных выводим всегда: если оно вдруг выросло, поставщик что-то поменял.",
    "tests": [
     {
      "input": "[{\"id\": \"7\", \"state\": \"SENT\", \"price\": \"349.90\", \"x\": 1}, {\"id\": 8, \"state\": \"LOST\", \"price\": \"0\"}]",
      "expected": "7|в пути|34990\n8|неизвестно|0\nпропущено: 0"
     },
     {
      "input": "[{\"id\": 1, \"state\": \"NEW\"}, {\"id\": \"a\", \"state\": \"NEW\", \"price\": \"1\"}, {\"id\": 2, \"state\": \"DONE\", \"price\": \"19.99\"}, {\"id\": 3, \"state\": \"NEW\", \"price\": \"бесплатно\"}]",
      "expected": "2|доставлена|1999\nпропущено: 3"
     },
     {
      "input": "[]",
      "expected": "пропущено: 0"
     }
    ]
   },
   {
    "q": "Рассчитайте, в какие моменты клиент отправит попытки. Первая попытка — в секунду 0, ответы приходят мгновенно. После временной ошибки пауза равна 1, 2, 4, 8… секунд по номеру попытки, но если сервер назвал своё время, берётся оно. Новая попытка не делается, если исчерпано число попыток или если она началась бы позже срока deadline.\n\nВходные данные:\nПервая строка — целые числа attempts (от 1 до 10) и deadline (от 0 до 1000) через пробел. Вторая строка — ответы сервера по порядку через пробел, их не меньше attempts: «ok», «503» или «429:S», где S — секунды из Retry-After.\n\nВыходные данные:\nПервая строка — моменты всех сделанных попыток через пробел. Вторая строка — «успех» или «отказ».",
    "lang": "python",
    "starter": "",
    "solution": "attempts, deadline = map(int, input().split())\nanswers = input().split()\nnow, moments, result = 0, [], \"отказ\"\nfor number in range(attempts):\n    moments.append(now)\n    if answers[number] == \"ok\":\n        result = \"успех\"\n        break\n    code, _, after = answers[number].partition(\":\")\n    now += int(after) if after else 2 ** number\n    if now > deadline:\n        break\nprint(*moments)\nprint(result)",
    "method": "Метод partition делит ответ на код и необязательную добавку: если двоеточия нет, последняя часть пустая. Срок проверяют до паузы, а не после: незачем ждать, если попытка всё равно запрещена. Время считается числами, без настоящего sleep, поэтому расчёт мгновенный.",
    "tests": [
     {
      "input": "4 20\n503 429:7 ok ok",
      "expected": "0 1 8\nуспех"
     },
     {
      "input": "5 10\n503 503 503 503 ok",
      "expected": "0 1 3 7\nотказ"
     },
     {
      "input": "2 100\n429:30 503 ok",
      "expected": "0 30\nотказ"
     }
    ]
   },
   {
    "q": "Сделайте предохранитель. Сначала он замкнут, запросы идут в сеть. После limit неудач подряд он размыкается на pause секунд: запросы получают отказ сразу. Когда с момента размыкания прошло не меньше pause секунд, следующий запрос идёт в сеть как пробный. Удачный пробный замыкает предохранитель и обнуляет счёт, неудачный размыкает снова с этого момента.\n\nВходные данные:\nПервая строка — целые числа limit и pause через пробел (от 1 до 100). Вторая строка — целое число n (от 1 до 50). Далее n строк «секунда исход» по возрастанию времени; исход ok или fail показывает, чем закончился бы запрос в сеть.\n\nВыходные данные:\nДля каждого запроса — «ok», «fail» или «отказ» (запрос в сеть не пошёл). Последняя строка — число запросов, которые дошли до сети.",
    "lang": "python",
    "starter": "",
    "solution": "limit, pause = map(int, input().split())\nfails, opened, sent = 0, None, 0\nfor _ in range(int(input())):\n    now, outcome = input().split()\n    now = int(now)\n    if opened is not None and now - opened < pause:\n        print(\"отказ\")\n        continue\n    sent += 1\n    print(outcome)\n    if outcome == \"ok\":\n        fails, opened = 0, None\n    else:\n        fails += 1\n        if opened is not None or fails >= limit:\n            opened = now\nprint(sent)",
    "method": "Состояние хранят две переменные: счёт неудач подряд и время размыкания. Если время размыкания задано, но пауза уже прошла, запрос пробный, и одной неудачи достаточно, чтобы разомкнуть снова. Любой успех обнуляет счёт: важны неудачи именно подряд.",
    "tests": [
     {
      "input": "2 10\n7\n0 fail\n1 fail\n5 ok\n11 fail\n12 ok\n21 ok\n22 fail",
      "expected": "fail\nfail\nотказ\nfail\nотказ\nok\nfail\n5"
     },
     {
      "input": "3 5\n4\n0 fail\n1 fail\n2 ok\n3 fail",
      "expected": "fail\nfail\nok\nfail\n4"
     },
     {
      "input": "1 100\n3\n0 fail\n99 ok\n100 ok",
      "expected": "fail\nотказ\nok\n2"
     }
    ]
   },
   {
    "q": "Загрузите изменения из чужого API в своё хранилище. Каждая пачка запрашивается с момента «последнее известное время минус overlap», но не меньше 0. В первый раз последнее известное время равно 0. Сервер отдаёт записи, у которых время изменения не меньше запрошенного. Запись обновляется по id, но только если пришедшая новее той, что уже есть.\n\nВходные данные:\nПервая строка — целое число overlap (от 0 до 1000). Вторая строка — целое число k (от 1 до 10), число загрузок. Далее k строк — список JSON со всеми записями на сервере в этот момент: объекты с полями id (целое), updated (целое от 0) и name (строка).\n\nВыходные данные:\nДля каждой загрузки — строка «с T: получено G, изменено C», где T — запрошенный момент, G — сколько записей отдал сервер, C — сколько записей добавлено или обновлено. Затем содержимое хранилища по возрастанию id: «id name».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\noverlap = int(input())\nstore, last = {}, 0\nfor _ in range(int(input())):\n    since = max(0, last - overlap)\n    got = [row for row in json.loads(input()) if row[\"updated\"] >= since]\n    changed = 0\n    for row in got:\n        old = store.get(row[\"id\"])\n        if old is None or row[\"updated\"] > old[\"updated\"]:\n            store[row[\"id\"]] = row\n            changed += 1\n        last = max(last, row[\"updated\"])\n    print(f\"с {since}: получено {len(got)}, изменено {changed}\")\nfor number in sorted(store):\n    print(number, store[number][\"name\"])",
    "method": "Нахлёст заставляет часть записей приходить повторно, и это нормально: сравнение времени не даёт посчитать их изменёнными. Границу берём из самих записей, а не из своих часов: часы двух серверов расходятся. Словарь по id не создаёт копий.",
    "tests": [
     {
      "input": "5\n2\n[{\"id\": 1, \"updated\": 10, \"name\": \"чай\"}, {\"id\": 2, \"updated\": 20, \"name\": \"кофе\"}]\n[{\"id\": 1, \"updated\": 10, \"name\": \"чай\"}, {\"id\": 2, \"updated\": 20, \"name\": \"кофе\"}, {\"id\": 3, \"updated\": 17, \"name\": \"сок\"}]",
      "expected": "с 0: получено 2, изменено 2\nс 15: получено 2, изменено 1\n1 чай\n2 кофе\n3 сок"
     },
     {
      "input": "0\n2\n[{\"id\": 1, \"updated\": 10, \"name\": \"чай\"}]\n[{\"id\": 1, \"updated\": 30, \"name\": \"зелёный чай\"}]",
      "expected": "с 0: получено 1, изменено 1\nс 10: получено 1, изменено 1\n1 зелёный чай"
     },
     {
      "input": "100\n1\n[]",
      "expected": "с 0: получено 0, изменено 0"
     }
    ]
   },
   {
    "q": "Соберите клиента целиком: он обходит страницы списка и переживает временные сбои. Вместо сети — готовый список ответов: каждый запрос получает следующий. На каждую страницу даётся не больше 3 попыток.\n\nВходные данные:\nОдна строка — список JSON с ответами: объекты с полем status (код) и, для кода 200, полями items (список чисел) и next (строка или null). Ответов достаточно для любой правильной программы.\n\nВыходные данные:\nДля каждого запроса строка «GET курсор -> код», у первой страницы курсор записывается как «-». Временные коды 429, 502, 503, 504 повторяют с тем же курсором. Если попытки кончились или код другой, вывод завершает строка «ошибка КОД». Если страницы закончились — строка «сумма S», где S — сумма всех чисел.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nclass ApiError(Exception):\n    pass\n\nclass Client:\n    TEMPORARY = {429, 502, 503, 504}\n\n    def __init__(self, answers, attempts=3):\n        self.answers = iter(answers)\n        self.attempts = attempts\n\n    def send(self, cursor):\n        answer = next(self.answers)\n        print(\"GET\", cursor or \"-\", \"->\", answer[\"status\"])\n        return answer\n\n    def page(self, cursor):\n        for _ in range(self.attempts):\n            answer = self.send(cursor)\n            if answer[\"status\"] == 200:\n                return answer\n            if answer[\"status\"] not in self.TEMPORARY:\n                break\n        raise ApiError(answer[\"status\"])\n\n    def items(self):\n        cursor = None\n        while True:\n            answer = self.page(cursor)\n            yield from answer[\"items\"]\n            cursor = answer[\"next\"]\n            if cursor is None:\n                return\n\ntry:\n    print(\"сумма\", sum(Client(json.loads(input())).items()))\nexcept ApiError as error:\n    print(\"ошибка\", error)",
    "method": "У каждого метода одна забота: send ходит в «сеть», page повторяет, items перелистывает. Заменить список ответов на настоящие запросы можно в одном месте. Счёт попыток начинается заново для каждой страницы. Ошибка проходит через генератор наружу, поэтому неполная сумма не печатается.",
    "tests": [
     {
      "input": "[{\"status\": 200, \"items\": [1, 2], \"next\": \"a\"}, {\"status\": 503}, {\"status\": 200, \"items\": [10], \"next\": null}]",
      "expected": "GET - -> 200\nGET a -> 503\nGET a -> 200\nсумма 13"
     },
     {
      "input": "[{\"status\": 429}, {\"status\": 502}, {\"status\": 503}, {\"status\": 200, \"items\": [1], \"next\": null}]",
      "expected": "GET - -> 429\nGET - -> 502\nGET - -> 503\nошибка 503"
     },
     {
      "input": "[{\"status\": 200, \"items\": [], \"next\": \"b\"}, {\"status\": 401}]",
      "expected": "GET - -> 200\nGET b -> 401\nошибка 401"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Зачем прятать чужой API в один класс?",
    "o": [
     "Один класс отправляет запросы быстрее",
     "Изменения поставщика затронут одно место в коде",
     "Иначе библиотека не сможет открыть соединение",
     "Поставщик требует этого в документации"
    ],
    "a": 1,
    "e": "Остальная программа работает с вашими моделями и ошибками и не знает чужих адресов и полей."
   },
   {
    "q": "На запрос пришёл код 502, а в теле страница HTML. Что произойдёт, если сразу вызвать разбор JSON?",
    "o": [
     "HTML автоматически превратится в словарь",
     "Ошибка разбора скроет настоящую причину",
     "Вернётся пустой словарь без ошибки",
     "Библиотека сама повторит этот запрос"
    ],
    "a": 1,
    "e": "Сначала смотрят на код ответа, и только потом аккуратно пробуют прочитать тело."
   },
   {
    "q": "По какому признаку удобнее делить свои классы ошибок?",
    "o": [
     "По длине текста ошибки",
     "По тому, что делать дальше",
     "По времени суток",
     "По имени библиотеки HTTP"
    ],
    "a": 1,
    "e": "Одни ошибки исправляют в коде, другие требуют нового ключа, третьи можно повторить."
   },
   {
    "q": "Зачем нужен общий срок, если число попыток уже ограничено?",
    "o": [
     "Паузы вместе могут затянуться слишком надолго",
     "Без него нельзя прочитать Retry-After",
     "Он увеличивает число попыток",
     "Он заменяет время ожидания одной попытки"
    ],
    "a": 0,
    "e": "Четыре попытки с большими паузами легко растянутся на минуты, а пользователь ждёт."
   },
   {
    "q": "Что делает разомкнутый предохранитель?",
    "o": [
     "Отправляет запросы в два раза чаще",
     "Переключает клиента на другой ключ API",
     "Складывает запросы и отправляет их ночью",
     "Сразу возвращает отказ, не обращаясь к сети"
    ],
    "a": 3,
    "e": "Поставщик отдыхает, а вы не тратите время на ожидание. Позже проверит дело пробный запрос."
   },
   {
    "q": "Пришла страница без записей, но с курсором next. Что делать?",
    "o": [
     "Запросить следующую страницу по курсору",
     "Остановиться: записи закончились",
     "Начать обход с первой страницы",
     "Сообщить об ошибке сервера"
    ],
    "a": 0,
    "e": "После фильтра страница бывает пустой. Конец обхода определяет только отсутствие курсора."
   },
   {
    "q": "Как правильно обращаться с курсором?",
    "o": [
     "Прибавить к нему единицу",
     "Раскодировать и взять номер записи",
     "Передать обратно без изменений",
     "Построить его из времени запроса"
    ],
    "a": 2,
    "e": "Курсор — непрозрачная строка. Его устройство может измениться без предупреждения."
   },
   {
    "q": "Зачем при загрузке изменений брать время с небольшим нахлёстом?",
    "o": [
     "Чтобы сервер отвечал быстрее",
     "Чтобы не потерять записи на границе",
     "Чтобы обойти ограничение частоты",
     "Чтобы удалить устаревшие записи"
    ],
    "a": 1,
    "e": "Часы серверов расходятся, и запись может появиться с чуть более ранним временем. Повторы не страшны при обновлении по id."
   },
   {
    "q": "Для чего нужен httpx.MockTransport?",
    "o": [
     "Ускорить настоящие запросы",
     "Шифровать токен в заголовке",
     "Подменить сеть функцией в тестах",
     "Записывать ответы в базу данных"
    ],
    "a": 2,
    "e": "Клиент работает как обычно, но вместо сервера отвечает ваша функция."
   },
   {
    "q": "Фильтр с опечаткой: statuss=new. Что часто делает чужой API?",
    "o": [
     "Молча пропускает его и возвращает всё",
     "Исправляет опечатку по словарю",
     "Возвращает только первую запись",
     "Блокирует ключ до конца дня"
    ],
    "a": 0,
    "e": "Поэтому стоит проверить, что в ответе действительно только нужные записи."
   }
  ]
 },
 {
  "id": "ap-3-2",
  "body": "## Webhooks: не спрашивай, тебе скажут\nПокупатель ушёл на страницу банка. Как магазин узнает, что платёж прошёл? Можно раз в пять секунд спрашивать банк: «Уже? А теперь?» Это **опрос** (polling). Почти все ответы будут «ещё нет», а новость придёт с опозданием.\n\n**Вебхук** (webhook) работает наоборот. Вы заранее сообщаете банку свой адрес, и банк сам присылает туда `POST`, как только что-то случилось. Обычный API — это вы звоните в магазин и спрашиваете о заказе. Вебхук — это курьер, который звонит вам.\n\nРоли меняются: теперь **ваш** сервер принимает запросы, а чужая программа — клиент. У отправителя это обычно выглядит так:\n```text\nPOST /webhooks/bank HTTP/1.1\nHost: shop.example.com\nContent-Type: application/json\nX-Webhook-Timestamp: 1798761600\nX-Webhook-Signature: 5d1c…\n\n{\"id\": \"evt_81\", \"type\": \"payment.paid\", \"data\": {\"order_id\": 7, \"amount\": 150050}}\n```\nВ событии есть три важные вещи: собственный номер `id`, вид `type` и данные. Имена заголовков у каждого сервиса свои.\n\n## Приёмник: принять быстро, работать потом\nОтправитель ждёт ответа несколько секунд. Не дождался или получил код не `2xx` — считает доставку неудачной и пришлёт снова. Поэтому приёмник делает минимум:\n- проверяет подпись;\n- записывает событие в базу или очередь;\n- отвечает `200` или `204`.\n\nПисьма, отчёты и запросы в другие сервисы выполняются потом, отдельно. Вот полный приёмник на FastAPI:\n```python\nimport hashlib\nimport hmac\nimport json\nfrom fastapi import FastAPI, HTTPException, Request\nfrom fastapi.testclient import TestClient\n\nSECRET = b\"test-secret\"          # в рабочем коде - из переменной окружения\ninbox = {}\n\napp = FastAPI()\n\n@app.post(\"/webhooks/bank\", status_code=204)\nasync def bank_webhook(request: Request):\n    body = await request.body()                       # байты, как они пришли\n    good = hmac.new(SECRET, body, hashlib.sha256).hexdigest()\n    got = request.headers.get(\"X-Webhook-Signature\", \"\")\n    if not hmac.compare_digest(good.encode(), got.encode()):\n        raise HTTPException(401, \"Подпись не сошлась\")\n    event = json.loads(body)\n    inbox.setdefault(event[\"id\"], event)              # повтор ничего не изменит\n\nclient = TestClient(app)\nbody = b'{\"id\": \"evt_81\", \"type\": \"payment.paid\"}'\nsign = hmac.new(SECRET, body, hashlib.sha256).hexdigest()\nfor signature in [sign, sign, \"123\"]:\n    r = client.post(\"/webhooks/bank\", content=body, headers={\"X-Webhook-Signature\": signature})\n    print(r.status_code, len(inbox))\n# 204 1\n# 204 1\n# 401 1\n```\nСловарь `inbox` здесь заменяет таблицу. В рабочем сервисе событие обязательно сохраняют в базу **до** ответа. Ответили `204` и упали — отправитель второй раз не пришлёт.\n\n## Webhook Verification: кто на самом деле пишет\nАдрес приёмника открыт всему интернету. Узнает его посторонний — и пришлёт своё «заказ 7 оплачен». Поэтому первое правило: **событию без проверки не верят**.\n\nПроверка IP-адреса отправителя слаба: адреса меняются. Секрет прямо в адресе попадает в журналы. Надёжный способ — подпись.\n\n## Подпись HMAC\nПри подключении обе стороны получают общий **секрет**. Отправитель считает от тела и секрета короткий отпечаток — **HMAC** — и кладёт его в заголовок. Получатель считает то же самое и сравнивает. Кто не знает секрета, правильную подпись не сделает. Кто изменит хоть один байт, тоже будет пойман:\n```python\nimport hashlib\nimport hmac\n\ndef sign(secret, body):\n    return hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()\n\nprint(sign(\"secret\", b'{\"id\": 1}')[:16])       # 1e6682e01c3ca0a6\nprint(sign(\"secret\", b'{\"id\": 2}') == sign(\"secret\", b'{\"id\": 1}'))    # False\nprint(len(sign(\"secret\", b\"\")))                # 64\n```\nФункции `hmac.new` нужны байты: секрет, сообщение и вид хеша. Подпись не шифрует тело, прочитать его может каждый, кто его получил. Скрывает данные по дороге HTTPS.\n\n### Две ошибки, которые делают все\n**Подписывают не те байты.** Нельзя разобрать JSON, собрать его заново и проверять результат: пробелы и порядок полей изменятся, а с ними и подпись:\n```python\nimport json\n\nraw = b'{\"id\":1,\"sum\":10.50}'\nprint(json.dumps(json.loads(raw)))       # {\"id\": 1, \"sum\": 10.5}\n```\nПоэтому в FastAPI берут `await request.body()`, а не готовую модель Pydantic.\n\n**Сравнивают через `==`.** Обычное сравнение останавливается на первом различии, и по времени ответа теоретически можно подбирать подпись по символу. Функция `hmac.compare_digest` всегда работает одинаково долго. Ей дают две строки ASCII или два набора байтов. Чужой заголовок может содержать любые символы, поэтому безопаснее сначала превратить обе строки в байты.\n\nУ разных сервисов подпись записана по-разному: с приставкой `sha256=`, в base64 вместо шестнадцатеричного вида, с номером версии. Точный рецепт всегда смотрите в документации.\n\n## Webhook Security: что ещё проверить\n### Повтор старого сообщения\nПосторонний мог подсмотреть настоящее событие, например в чужом журнале. Подпись верная, и он отправит его ещё раз через месяц. Защита — **время внутри подписи**: подписывают не одно тело, а «время, точка, тело». Получатель проверяет и подпись, и возраст:\n```python\nimport hashlib\nimport hmac\n\ndef verify(secret, timestamp, body, signature, now, tolerance=300):\n    message = timestamp.encode() + b\".\" + body\n    good = hmac.new(secret, message, hashlib.sha256).hexdigest()\n    if not hmac.compare_digest(good.encode(), signature.encode()):\n        return \"подпись неверна\"\n    if abs(now - int(timestamp)) > tolerance:\n        return \"слишком старое\"\n    return \"принято\"\n\nbody = b'{\"id\":1}'\nsignature = hmac.new(b\"whsec\", b\"1000.\" + body, hashlib.sha256).hexdigest()\nprint(verify(b\"whsec\", \"1000\", body, signature, now=1100))     # принято\nprint(verify(b\"whsec\", \"1000\", body, signature, now=9000))     # слишком старое\nprint(verify(b\"whsec\", \"8999\", body, signature, now=9000))     # подпись неверна\n```\nВ последней строке обманщик подставил свежее время, но оно входит в подпись, и обман виден. Пять минут — обычный запас на расхождение часов.\n\n### Смена секрета\nСекрет меняют, если он мог утечь. Чтобы ничего не потерять, какое-то время действуют оба: отправитель присылает две подписи или получатель пробует два секрета. Потом старый убирают.\n\n### Если вебхуки отправляете вы\nАдрес задаёт клиент, а запрос делает ваш сервер из внутренней сети. Злоумышленник укажет `http://127.0.0.1:6379` или адрес внутренней панели, и ваш сервер сам постучится туда. Такая атака называется **SSRF**. Разрешайте только `https`, а полученный из DNS адрес проверяйте модулем `ipaddress`:\n```python\nimport ipaddress\n\nfor text in [\"8.8.8.8\", \"127.0.0.1\", \"10.0.0.5\", \"169.254.169.254\"]:\n    print(text, ipaddress.ip_address(text).is_global)\n# 8.8.8.8 True\n# 127.0.0.1 False\n# 10.0.0.5 False\n# 169.254.169.254 False\n```\nСвойство `is_global` истинно только у адресов обычного интернета. Последний адрес в примере — служебный адрес облаков, через него утекают ключи доступа. Соединяться нужно именно с проверенным адресом, а перенаправлениям не следовать.\n\n## Повторная доставка\nОбычно отправитель обещает доставку **хотя бы один раз** (at least once). Это значит: событие может прийти дважды, трижды, иногда одновременно. Например, вы всё записали, но ответ потерялся.\n\nПоэтому обработка должна быть идемпотентной. Номер события кладут в таблицу с уникальным столбцом, в одной транзакции с изменениями:\n```python\nimport sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.executescript(\"\"\"\nCREATE TABLE events (id TEXT PRIMARY KEY);\nCREATE TABLE balance (total INTEGER);\nINSERT INTO balance VALUES (0);\n\"\"\")\n\ndef handle(event_id, amount):\n    try:\n        with db:                       # всё или ничего\n            db.execute(\"INSERT INTO events VALUES (?)\", (event_id,))\n            db.execute(\"UPDATE balance SET total = total + ?\", (amount,))\n        return \"обработано\"\n    except sqlite3.IntegrityError:\n        return \"уже было\"\n\nprint(handle(\"evt_1\", 500))      # обработано\nprint(handle(\"evt_1\", 500))      # уже было\nprint(db.execute(\"SELECT total FROM balance\").fetchone()[0])     # 500\n```\nЕсли обработка упадёт посередине, откатится и запись о номере, и следующая доставка попробует снова.\n\nНа повтор отвечайте `2xx`, а не ошибкой: иначе отправитель будет слать его дальше. Что ещё важно в ответах: `401` на плохую подпись, `2xx` на незнакомый вид события — он вам просто не нужен.\n\nПовторяет отправитель с растущими паузами: через минуту, пять, полчаса, часы. После нескольких дней неудач он сдаётся и может отключить адрес. Поэтому раз в сутки делайте **сверку**: запрашивайте через обычный API список платежей и сравнивайте со своей базой.\n\n## Порядок событий\nПорядок доставки обычно **не гарантирован**. «Создан» пришлось повторять, а «оплачен» дошёл сразу — и события поменялись местами. Если просто записывать статус из последнего пришедшего, оплаченный заказ снова станет новым.\n\nСпособов справиться три. Первый — сравнивать версию или время из самого события и пропускать старые:\n```python\norders = {}\n\ndef apply(order_id, version, status):\n    if version <= orders.get(order_id, (0, \"\"))[0]:\n        return \"устарело\"\n    orders[order_id] = (version, status)\n    return \"принято\"\n\nprint(apply(7, 2, \"оплачен\"))      # принято\nprint(apply(7, 1, \"создан\"))       # устарело\nprint(orders[7])                   # (2, 'оплачен')\n```\nВторой — считать событие только **сигналом**: получили номер заказа и сами спросили свежее состояние через API. Это лишний запрос, зато данные всегда текущие. Третий — разрешить только допустимые переходы: из «возвращён» в «оплачен» пути нет.\n\n## Вебхуки в документации и на своём компьютере\nВ OpenAPI 3.1 есть раздел `webhooks` рядом с `paths`. В нём вместо пути стоит имя события, а операция описывает запрос, который придёт получателю:\n```yaml\nwebhooks:\n  paymentPaid:\n    post:\n      summary: Платёж прошёл\n      requestBody:\n        content:\n          application/json:\n            schema:\n              $ref: \"#/components/schemas/PaymentEvent\"\n      responses:\n        \"204\":\n          description: Событие принято\n```\nЧужой сервер не достучится до `localhost`. Для проб берут программу-туннель: она даёт временный публичный адрес и передаёт запросы на ваш компьютер. У многих сервисов есть и своя команда, которая пересылает учебные события. А в тестах достаточно подписать тело самому, как в примере с FastAPI.\n\n## Типичные ошибки\n- Долгая работа до ответа: отправитель не дождался и прислал ещё раз.\n- Подпись проверяют по заново собранному JSON.\n- На повтор отвечают `409`, и событие приходит снова и снова.\n- Сумму из события не сверяют с заказом.\n- Приёмник закрыт защитой от CSRF и отвечает `403`: для этого пути её отключают, проверкой служит подпись.\n- Надеются только на вебхуки, без сверки.\n\n## Итоги\n- Вебхук — запрос от чужого сервиса к вам в момент события.\n- Подпись HMAC считают от исходных байтов и сравнивают через `compare_digest`.\n- Время внутри подписи защищает от повтора старого сообщения.\n- Принять, сохранить, ответить `2xx`, а работать потом.\n- Событие придёт хотя бы один раз: уникальный `id` защищает от двойной обработки.\n- Порядок не обещан: сравнивайте версии или спрашивайте свежее состояние.",
  "tasks": [
   {
    "q": "Проверьте подписи входящих вебхуков. Подпись — это HMAC с хешем SHA-256 от тела в кодировке UTF-8, записанный шестнадцатеричными цифрами, с приставкой «sha256=».\n\nВходные данные:\nПервая строка — секрет. Вторая строка — целое число n (от 1 до 20). Далее n строк: значение заголовка с подписью без пробелов, один пробел и тело до конца строки.\n\nВыходные данные:\nДля каждого запроса — «200», если подпись верна, иначе «401». Подпись без приставки считается неверной.",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport hmac\n\nsecret = input().encode()\nfor _ in range(int(input())):\n    got, body = input().split(\" \", 1)\n    good = \"sha256=\" + hmac.new(secret, body.encode(), hashlib.sha256).hexdigest()\n    print(\"200\" if hmac.compare_digest(good.encode(), got.encode()) else \"401\")",
    "method": "Приставку добавляем к своей подписи и сравниваем строки целиком: тогда запись без приставки не пройдёт. Обе строки переводим в байты, потому что compare_digest не принимает строки с символами вне ASCII, а в чужом заголовке может быть что угодно.",
    "tests": [
     {
      "input": "secret\n3\nsha256=1e6682e01c3ca0a6befc0e969b7a132c4caa266bfeb4323372a3cd3bb352dc3a {\"id\": 1}\nsha256=1e6682e01c3ca0a6befc0e969b7a132c4caa266bfeb4323372a3cd3bb352dc3a {\"id\": 2}\n1e6682e01c3ca0a6befc0e969b7a132c4caa266bfeb4323372a3cd3bb352dc3a {\"id\": 1}",
      "expected": "200\n401\n401"
     },
     {
      "input": "ключ\n1\nsha256=895bfd1ea84757a5042da82ad97c6e7073210b19e5240141140934d90430d682 привет мир",
      "expected": "200"
     },
     {
      "input": "s3cret\n2\nподпись {\"event\": \"paid\", \"order\": 7}\nsha256=b2ecbd79b1a18a99409af6eea15c70c57a25c6531ff54377491191fceaaad94d {\"event\": \"paid\", \"order\": 7}",
      "expected": "401\n200"
     }
    ]
   },
   {
    "q": "Зачислите деньги по событиям так, чтобы повторная доставка ничего не испортила. Событие с уже обработанным номером не меняет баланс.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк «номер сумма»: номер события без пробелов и целое число (может быть отрицательным — это возврат).\n\nВыходные данные:\nДля каждой доставки — «обработано» или «уже было». Последняя строка — «баланс S».",
    "lang": "python",
    "starter": "",
    "solution": "done = set()\nbalance = 0\nfor _ in range(int(input())):\n    event_id, amount = input().split()\n    if event_id in done:\n        print(\"уже было\")\n    else:\n        done.add(event_id)\n        balance += int(amount)\n        print(\"обработано\")\nprint(\"баланс\", balance)",
    "method": "Событие узнают только по номеру. Сравнивать суммы нельзя: два разных платежа на одинаковую сумму — обычное дело. В настоящем сервисе вместо множества берут таблицу с уникальным столбцом, а номер и баланс меняют в одной транзакции.",
    "tests": [
     {
      "input": "4\nevt_1 500\nevt_2 500\nevt_1 500\nevt_3 -200",
      "expected": "обработано\nобработано\nуже было\nобработано\nбаланс 800"
     },
     {
      "input": "3\na 10\na 10\na 10",
      "expected": "обработано\nуже было\nуже было\nбаланс 10"
     },
     {
      "input": "1\nx 0",
      "expected": "обработано\nбаланс 0"
     }
    ]
   },
   {
    "q": "Приведите заказы к верному состоянию, хотя события приходят не по порядку. У события есть версия заказа. Применяется только событие, версия которого больше уже известной.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк «заказ версия статус»: два целых положительных числа и слово.\n\nВыходные данные:\nСначала по строке на каждый заказ по возрастанию номера: «заказ статус». Затем строка «пропущено K», где K — число событий, которые не применились.",
    "lang": "python",
    "starter": "",
    "solution": "orders = {}\nskipped = 0\nfor _ in range(int(input())):\n    number, version, status = input().split()\n    number, version = int(number), int(version)\n    if number in orders and version <= orders[number][0]:\n        skipped += 1\n    else:\n        orders[number] = (version, status)\nfor number in sorted(orders):\n    print(number, orders[number][1])\nprint(\"пропущено\", skipped)",
    "method": "Рядом со статусом хранится версия, с которой он пришёл. Знак «не больше» отсекает сразу и опоздавшие события, и повторы. Пропуск версии не мешает: из версии 1 можно сразу перейти к версии 3.",
    "tests": [
     {
      "input": "4\n7 2 оплачен\n7 1 создан\n8 1 создан\n7 3 отправлен",
      "expected": "7 отправлен\n8 создан\nпропущено 1"
     },
     {
      "input": "3\n5 3 возвращён\n5 2 оплачен\n5 3 возвращён",
      "expected": "5 возвращён\nпропущено 2"
     },
     {
      "input": "2\n10 1 создан\n9 1 создан",
      "expected": "9 создан\n10 создан\nпропущено 0"
     }
    ]
   },
   {
    "q": "Опишите вебхук о прошедшем платеже в разделе «webhooks» стандарта OpenAPI 3.1.\n\nЧто нужно написать:\nФрагмент YAML с ключами «webhooks» и «components». Вебхук paymentPaid приходит методом POST, тело application/json ссылается на схему PaymentEvent, ответ 204 имеет «description» с любым текстом. Схема PaymentEvent: объект с обязательными полями id (строка), type (строка) и order_id (целое число).",
    "lang": "yaml",
    "starter": "webhooks:\n  paymentPaid:",
    "solution": "webhooks:\n  paymentPaid:\n    post:\n      summary: Платёж прошёл\n      requestBody:\n        content:\n          application/json:\n            schema:\n              $ref: \"#/components/schemas/PaymentEvent\"\n      responses:\n        \"204\":\n          description: Событие принято\ncomponents:\n  schemas:\n    PaymentEvent:\n      type: object\n      required: [id, type, order_id]\n      properties:\n        id:\n          type: string\n        type:\n          type: string\n        order_id:\n          type: integer",
    "method": "Раздел webhooks похож на paths, только вместо пути стоит имя события: адрес у каждого получателя свой. Операция описана с точки зрения получателя: что ему придёт и что он должен ответить. Поле по имени type внутри properties — обычное поле данных, его не путают с типом самой схемы.",
    "tests": [
     {
      "check": "y.webhooks.paymentPaid.post.requestBody.content[\"application/json\"].schema.$ref === \"#/components/schemas/PaymentEvent\"",
      "label": "Вебхук paymentPaid методом POST ссылается на схему"
     },
     {
      "check": "!!y.webhooks.paymentPaid.post.responses[\"204\"].description",
      "label": "Ответ 204 с описанием"
     },
     {
      "check": "(s => s.type === \"object\" && [...s.required].sort().join() === \"id,order_id,type\" && s.properties.id.type === \"string\" && s.properties.type.type === \"string\" && s.properties.order_id.type === \"integer\")(y.components.schemas.PaymentEvent)",
      "label": "Схема PaymentEvent: поля, типы, обязательность"
     }
    ]
   },
   {
    "q": "Проверьте подпись вместе со временем. Подписана строка «время.тело» (между ними точка), подпись — HMAC с SHA-256 в шестнадцатеричном виде. Сообщение принимается, если его время отличается от текущего не больше чем на 300 секунд в любую сторону.\n\nВходные данные:\nПервая строка — секрет. Вторая строка — текущее время, целое число секунд. Третья строка — целое число n (от 1 до 20). Далее n строк: время, подпись и тело через пробел; тело может содержать пробелы.\n\nВыходные данные:\nДля каждого сообщения — «принято», «подпись» (подпись неверна) или «время» (подпись верна, но время не подходит).",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport hmac\n\nsecret = input().encode()\nnow = int(input())\nfor _ in range(int(input())):\n    moment, got, body = input().split(\" \", 2)\n    good = hmac.new(secret, f\"{moment}.{body}\".encode(), hashlib.sha256).hexdigest()\n    if not hmac.compare_digest(good.encode(), got.encode()):\n        print(\"подпись\")\n    elif abs(now - int(moment)) > 300:\n        print(\"время\")\n    else:\n        print(\"принято\")",
    "method": "Сначала подпись, потом время: пока подпись не проверена, времени тоже нельзя верить. Подменить время обманщик не может, потому что оно входит в подписанную строку. Разницу берём по модулю: часы отправителя могут и спешить.",
    "tests": [
     {
      "input": "whsec\n1300\n3\n1000 541ed8878be4b3c8cfac3449dc8c02f2216e08406ecd91b0dc04f51064cc3ae4 {\"id\":1}\n1200 541ed8878be4b3c8cfac3449dc8c02f2216e08406ecd91b0dc04f51064cc3ae4 {\"id\":1}\n1000 2d067ec3e43b7d846e5823b24adfe30fb7d982ce39a1637580577b95c5a0f46b {\"id\": 2}",
      "expected": "принято\nподпись\nпринято"
     },
     {
      "input": "whsec\n1301\n1\n1000 541ed8878be4b3c8cfac3449dc8c02f2216e08406ecd91b0dc04f51064cc3ae4 {\"id\":1}",
      "expected": "время"
     },
     {
      "input": "whsec\n600\n2\n1000 541ed8878be4b3c8cfac3449dc8c02f2216e08406ecd91b0dc04f51064cc3ae4 {\"id\":1}\n1000 541ed8878be4b3c8cfac3449dc8c02f2216e08406ecd91b0dc04f51064cc3ae4 {\"id\":9}",
      "expected": "время\nподпись"
     }
    ]
   },
   {
    "q": "Помогите отправителю вебхуков решить, можно ли слать запрос на адрес клиента. Разрешён только адрес со схемой https, портом 443 (или без порта) и только общедоступный IP.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк «адрес IP»: адрес вебхука без пробелов и IP, который вернул для него DNS.\n\nВыходные данные:\nДля каждой строки одно сообщение, причины проверяются в таком порядке: «нужен https», «порт запрещён», «внутренний адрес» или «можно».",
    "lang": "python",
    "starter": "",
    "solution": "import ipaddress\nfrom urllib.parse import urlsplit\n\nfor _ in range(int(input())):\n    url, ip = input().split()\n    parts = urlsplit(url)\n    if parts.scheme != \"https\":\n        print(\"нужен https\")\n    elif parts.port not in (None, 443):\n        print(\"порт запрещён\")\n    elif not ipaddress.ip_address(ip).is_global:\n        print(\"внутренний адрес\")\n    else:\n        print(\"можно\")",
    "method": "Проверять имя сервера бесполезно: безобидное имя в DNS может указывать на 127.0.0.1. Поэтому смотрим на сам IP. Свойство is_global отсекает сразу все частные и служебные диапазоны, в том числе 169.254.169.254 — адрес с ключами облака. Список запретов руками писать не нужно.",
    "tests": [
     {
      "input": "4\nhttps://shop.example.com/hook 8.8.8.8\nhttp://shop.example.com/hook 8.8.8.8\nhttps://good.example.com/hook 169.254.169.254\nhttps://shop.example.com:6379/ 8.8.8.8",
      "expected": "можно\nнужен https\nвнутренний адрес\nпорт запрещён"
     },
     {
      "input": "2\nhttps://a.example.com:443/x 10.1.2.3\nhttps://b.example.com/x ::1",
      "expected": "внутренний адрес\nвнутренний адрес"
     },
     {
      "input": "2\nftp://a.example.com/x 127.0.0.1\nhttps://a.example.com:443/x 1.1.1.1",
      "expected": "нужен https\nможно"
     }
    ]
   },
   {
    "q": "Рассчитайте доставку вебхука с повторами. Первая попытка — в минуту 0. После каждой неудачи отправитель ждёт следующую паузу из списка и пробует снова; когда паузы кончились, он сдаётся. Удача — любой код от 200 до 299. Код 410 означает, что адрес больше не нужен: доставка прекращается сразу.\n\nВходные данные:\nПервая строка — паузы в минутах, целые числа через пробел (от 1 до 10 чисел). Вторая строка — ответы получателя по порядку через пробел: код или слово timeout. Ответов хватит на все попытки.\n\nВыходные данные:\nДля каждой попытки строка «минута M: ответ». Последняя строка — «доставлено», «отписка» или «сдаёмся».",
    "lang": "python",
    "starter": "",
    "solution": "pauses = list(map(int, input().split()))\nanswers = input().split()\nminute, result = 0, \"сдаёмся\"\nfor number, answer in enumerate(answers[:len(pauses) + 1]):\n    print(f\"минута {minute}: {answer}\")\n    if answer.startswith(\"2\"):\n        result = \"доставлено\"\n        break\n    if answer == \"410\":\n        result = \"отписка\"\n        break\n    if number < len(pauses):\n        minute += pauses[number]\nprint(result)",
    "method": "Попыток на одну больше, чем пауз. Перенаправление 301 тоже считается неудачей: следовать за ним опасно, новый адрес никто не проверял. Паузы в списке растут, чтобы пережить и короткий сбой, и долгую поломку получателя.",
    "tests": [
     {
      "input": "1 5 30\n500 timeout 204",
      "expected": "минута 0: 500\nминута 1: timeout\nминута 6: 204\nдоставлено"
     },
     {
      "input": "1 5\n503 301 500 200",
      "expected": "минута 0: 503\nминута 1: 301\nминута 6: 500\nсдаёмся"
     },
     {
      "input": "10\n410 200",
      "expected": "минута 0: 410\nотписка"
     }
    ]
   },
   {
    "q": "Проверьте подпись во время смены секрета. Отправитель может прислать несколько подписей через запятую, а у получателя несколько действующих секретов. Сообщение принимается, если хотя бы одна подпись подходит хотя бы к одному секрету. Подпись — HMAC с SHA-256 от тела, шестнадцатеричная, с номером версии: «v1=…». Подписи других версий не учитываются.\n\nВходные данные:\nПервая строка — действующие секреты через пробел (от 1 до 3). Вторая строка — целое число n (от 1 до 20). Далее n строк: значение заголовка без пробелов, один пробел и тело.\n\nВыходные данные:\nДля каждого сообщения — секрет, который подошёл (первый по порядку из списка), или слово «отказ».",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport hmac\n\nsecrets = input().split()\nfor _ in range(int(input())):\n    header, body = input().split(\" \", 1)\n    given = [part[3:].encode() for part in header.split(\",\") if part.startswith(\"v1=\")]\n    found = \"отказ\"\n    for secret in secrets:\n        good = hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest().encode()\n        if any(hmac.compare_digest(good, one) for one in given):\n            found = secret\n            break\n    print(found)",
    "method": "Пока действуют оба секрета, ни одно сообщение не теряется. Когда в ответах программы старый секрет перестанет встречаться, его можно убрать. Чужие версии пропускаются намеренно: если принять слабую старую версию, обманщик выберет именно её. В настоящей программе вместо самого секрета выводят только его номер.",
    "tests": [
     {
      "input": "new old\n3\nv1=e7e4e8c989de4a3665995d23dc40447b87185d2abe4f6206fc5a34848cec1a73 5.a\nv1=e7e4e8c989de4a3665995d23dc40447b87185d2abe4f6206fc5a34848cec1a73,v1=d4e1931889143afa2d8ac01a2f4cc622acb006e1fe77c539d79b678c9155c008 5.a\nv0=d4e1931889143afa2d8ac01a2f4cc622acb006e1fe77c539d79b678c9155c008 5.a",
      "expected": "old\nnew\nотказ"
     },
     {
      "input": "new\n2\nv1=de959d488e67108e6a66903ef794604df735eb8a41feff11d553229014048db8 9.b\nv1=574c047a4865effa355355a846c373dbd5347a5bf962c81bb306d6999df72eeb 9.b",
      "expected": "отказ\nnew"
     },
     {
      "input": "old\n1\nv2=abc,v1=de959d488e67108e6a66903ef794604df735eb8a41feff11d553229014048db8 9.b",
      "expected": "old"
     }
    ]
   },
   {
    "q": "Сделайте ежедневную сверку: сравните платежи у банка со своей базой, чтобы найти потерянные вебхуки.\n\nВходные данные:\nДве строки — два объекта JSON, сначала банк, затем своя база. Ключ — номер платежа, значение — статус: paid, refunded или failed.\n\nВыходные данные:\nПо возрастанию номера (номера сравниваются как строки) — по строке на каждое расхождение: «номер: потерян, у банка СТАТУС» — в своей базе платежа нет; «номер: СВОЙ -> СТАТУС_БАНКА» — статусы разные; «номер: неизвестен банку» — есть только у нас. Если расхождений нет, выведите «сошлось».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nbank = json.loads(input())\nours = json.loads(input())\nfound = []\nfor number in sorted(bank.keys() | ours.keys()):\n    if number not in ours:\n        found.append(f\"{number}: потерян, у банка {bank[number]}\")\n    elif number not in bank:\n        found.append(f\"{number}: неизвестен банку\")\n    elif bank[number] != ours[number]:\n        found.append(f\"{number}: {ours[number]} -> {bank[number]}\")\nprint(\"\\n\".join(found) or \"сошлось\")",
    "method": "Объединение ключей двух словарей даёт все номера без повторов. Источник истины здесь банк: потерянный платёж добавляют, статус исправляют. А платёж, неизвестный банку, — повод для расследования: возможно, приёмник поверил поддельному событию.",
    "tests": [
     {
      "input": "{\"p1\": \"paid\", \"p2\": \"refunded\", \"p3\": \"paid\"}\n{\"p1\": \"paid\", \"p2\": \"paid\", \"p9\": \"paid\"}",
      "expected": "p2: paid -> refunded\np3: потерян, у банка paid\np9: неизвестен банку"
     },
     {
      "input": "{\"p1\": \"paid\"}\n{\"p1\": \"paid\"}",
      "expected": "сошлось"
     },
     {
      "input": "{\"a\": \"failed\"}\n{}",
      "expected": "a: потерян, у банка failed"
     }
    ]
   },
   {
    "q": "Соберите приёмник вебхуков целиком. Порядок проверок: подпись (HMAC с SHA-256 от тела, шестнадцатеричная), разбор JSON, повтор по полю id, вид события. Событие order.paid делает заказ оплаченным, order.refunded — возвращённым. Другие виды принимаются, но ничего не меняют.\n\nВходные данные:\nПервая строка — секрет. Вторая строка — целое число n (от 1 до 30). Далее n строк: подпись, один пробел и тело. Тело — объект JSON с полями id, type и order (целое число) или испорченный текст.\n\nВыходные данные:\nДля каждого запроса: «401», «400» (не JSON), «200 повтор», «200 пропущено» (вид не нужен) или «200 готово». Затем заказы по возрастанию номера: «номер paid» или «номер refunded».",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport hmac\nimport json\n\nSTATES = {\"order.paid\": \"paid\", \"order.refunded\": \"refunded\"}\n\nsecret = input().encode()\nseen, orders = set(), {}\n\ndef handle(signature, body):\n    good = hmac.new(secret, body.encode(), hashlib.sha256).hexdigest()\n    if not hmac.compare_digest(good.encode(), signature.encode()):\n        return \"401\"\n    try:\n        event = json.loads(body)\n    except ValueError:\n        return \"400\"\n    if event[\"id\"] in seen:\n        return \"200 повтор\"\n    seen.add(event[\"id\"])\n    if event[\"type\"] not in STATES:\n        return \"200 пропущено\"\n    orders[event[\"order\"]] = STATES[event[\"type\"]]\n    return \"200 готово\"\n\nfor _ in range(int(input())):\n    print(handle(*input().split(\" \", 1)))\nfor number in sorted(orders):\n    print(number, orders[number])",
    "method": "Подпись стоит первой: разбирать тело от неизвестного отправителя незачем. На повтор и на ненужное событие отвечаем кодом 200, иначе отправитель будет присылать их снова. Функция с ранними выходами читается как список проверок, и каждую легко проверить отдельно.",
    "tests": [
     {
      "input": "k1\n4\n945d4461f7871937a344a5a6329ebd83780e426ab41e99b8b656af4927e65777 {\"id\": \"e1\", \"type\": \"order.paid\", \"order\": 7}\n945d4461f7871937a344a5a6329ebd83780e426ab41e99b8b656af4927e65777 {\"id\": \"e1\", \"type\": \"order.paid\", \"order\": 7}\n945d4461f7871937a344a5a6329ebd83780e426ab41e99b8b656af4927e65777 {\"id\": \"e1\", \"type\": \"order.paid\", \"order\": 8}\n8db8e68f195f264b9690952760c3f451634ce83833154dcc39dcc6161c55fbbb {\"id\": \"e2\", \"type\": \"order.refunded\", \"order\": 7}",
      "expected": "200 готово\n200 повтор\n401\n200 готово\n7 refunded"
     },
     {
      "input": "k1\n2\nb1ef06f3e5acde6927bd6a91d8d7582550764403280b4068b4ef76f742f4c0ca oops\n57ea36a3c7239c89f93711eaa4b3821b886860900cfa700d83fbc44a1becffc8 {\"id\": \"e3\", \"type\": \"order.viewed\", \"order\": 7}",
      "expected": "400\n200 пропущено"
     },
     {
      "input": "k2\n1\n945d4461f7871937a344a5a6329ebd83780e426ab41e99b8b656af4927e65777 {\"id\": \"e1\", \"type\": \"order.paid\", \"order\": 7}",
      "expected": "401"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем вебхук отличается от опроса?",
    "o": [
     "Ваша программа чаще спрашивает о новостях",
     "Чужой сервис сам присылает запрос при событии",
     "Запрос идёт без протокола HTTP",
     "Ответ приходит сразу на два адреса"
    ],
    "a": 1,
    "e": "При опросе спрашиваете вы, при вебхуке сообщает отправитель, и роль сервера достаётся вам."
   },
   {
    "q": "От чего нужно считать HMAC при проверке вебхука?",
    "o": [
     "От словаря после разбора JSON",
     "От заново собранной строки JSON",
     "От исходных байтов тела запроса",
     "От адреса и имени сервера"
    ],
    "a": 2,
    "e": "После разбора и сборки меняются пробелы и запись чисел, и подпись перестаёт сходиться."
   },
   {
    "q": "Почему подписи сравнивают через hmac.compare_digest?",
    "o": [
     "Она умеет расшифровать подпись",
     "Обычное сравнение не работает со строками",
     "Она пропускает лишние пробелы в подписи",
     "Время сравнения не выдаёт место различия"
    ],
    "a": 3,
    "e": "Обычное сравнение останавливается на первом различии, и по времени ответа можно подбирать подпись."
   },
   {
    "q": "Что защищает HMAC-подпись?",
    "o": [
     "Тайну содержимого сообщения",
     "Подлинность и неизменность сообщения",
     "Порядок доставки сообщений",
     "Скорость доставки сообщений"
    ],
    "a": 1,
    "e": "Тело остаётся открытым текстом. От чтения по дороге его защищает HTTPS."
   },
   {
    "q": "Зачем в подпись включают время?",
    "o": [
     "Чтобы подпись получалась короче",
     "Чтобы события приходили строго по порядку",
     "Чтобы старое сообщение нельзя было прислать снова",
     "Чтобы получатель знал свой часовой пояс"
    ],
    "a": 2,
    "e": "Подписанное время не подделать, а слишком старое сообщение получатель отклонит."
   },
   {
    "q": "Отчёт по событию строится минуту. Как поступить приёмнику?",
    "o": [
     "Построить отчёт и только затем ответить",
     "Ответить 503, чтобы событие пришло позже",
     "Сохранить событие, ответить 2xx, отчёт делать потом",
     "Ответить 2xx и забыть о событии"
    ],
    "a": 2,
    "e": "Отправитель ждёт секунды. Сначала надёжно записываем событие, затем отвечаем."
   },
   {
    "q": "Пришло событие, которое уже обработано. Что ответить?",
    "o": [
     "Код 409, чтобы сообщить о повторе",
     "Код 2xx, ничего не меняя",
     "Код 500, чтобы его прислали снова",
     "Ничего: закрыть соединение"
    ],
    "a": 1,
    "e": "Любой другой ответ отправитель сочтёт неудачей и продолжит присылать событие."
   },
   {
    "q": "Сначала пришло «оплачен», потом «создан». Как не испортить заказ?",
    "o": [
     "Записать статус из последнего события",
     "Удалить заказ и создать его заново",
     "Сравнить версию события с уже известной",
     "Ответить ошибкой на оба события"
    ],
    "a": 2,
    "e": "Порядок доставки не обещан. Версия или время внутри события покажет, что «создан» устарел."
   },
   {
    "q": "Ваш сервис шлёт вебхуки на адреса клиентов. Какой адрес опасен?",
    "o": [
     "Со схемой https и портом 443",
     "С длинным путём после имени сервера",
     "С кириллицей в параметрах запроса",
     "Указывающий на 169.254.169.254"
    ],
    "a": 3,
    "e": "Это служебный адрес облака. Запрос к внутренним адресам от имени вашего сервера — атака SSRF."
   },
   {
    "q": "Вебхуки настроены и проверены. Зачем ещё сверка раз в сутки?",
    "o": [
     "Обновить секрет для подписи",
     "Найти события, которые так и не дошли",
     "Ускорить доставку новых событий",
     "Проверить скорость базы данных"
    ],
    "a": 1,
    "e": "Отправитель сдаётся после нескольких неудач. Сверка через обычный API находит потерянное."
   }
  ]
 },
 {
  "id": "ap-4-1",
  "body": "## Зачем понадобился GraphQL\nЭкран телефона показывает заказ: номер, имя покупателя и названия трёх товаров. С REST клиент делает `GET /orders/7`, потом `GET /users/3`, потом по запросу на каждый товар. Пять походов к серверу, и в каждом ответе полсотни полей, из которых нужны одно-два.\n\nУ этих неудобств есть названия:\n- **недополучение** (underfetching) — одного ответа мало, нужны ещё запросы;\n- **переполучение** (overfetching) — пришло много лишнего.\n\n**GraphQL** — язык запросов к API. Клиент сам описывает, какие поля ему нужны, и получает ровно их за один раз:\n```graphql\n{\n  order(id: 7) {\n    number\n    customer { name }\n    items { title }\n  }\n}\n```\n```json\n{\"data\": {\"order\": {\"number\": \"A-7\", \"customer\": {\"name\": \"Анна\"}, \"items\": [{\"title\": \"Улун\"}]}}}\n```\nФорма ответа повторяет форму запроса. Это главное, что нужно запомнить.\n\nЧем GraphQL отличается от REST снаружи:\n- адрес **один**, обычно `/graphql`, а что сделать, написано в теле запроса;\n- вместо набора адресов — **схема** со всеми типами и полями;\n- операции трёх видов: `query` (чтение), `mutation` (изменение) и `subscription` (поток событий). Сегодня займёмся чтением, остальное — в следующем уроке.\n\nGraphQL — не база данных и не замена SQL. Это договор между клиентом и сервером. Откуда сервер берёт данные, клиент не знает.\n\n## Schema: договор о данных\n**Схема** описывает всё, что можно спросить. Её пишут на языке SDL:\n```graphql\ntype Product {\n  id: ID!\n  name: String!\n  price: Int\n}\n\ntype Query {\n  product(id: ID!): Product\n  products: [Product!]!\n}\n```\nТип `Query` особенный: его поля — это входы, с которых начинается любой запрос. Здесь их два: один товар и список.\n\nПопробуем по-настоящему. Библиотека `graphql-core` ставится командой `pip install graphql-core` и выполняет запросы прямо в программе:\n```python\nfrom graphql import build_schema, graphql_sync\n\nschema = build_schema(\"\"\"\ntype Product { id: ID!  name: String!  price: Int }\ntype Query { product(id: ID!): Product  products: [Product!]! }\n\"\"\")\nSHOP = [{\"id\": \"1\", \"name\": \"Улун\", \"price\": 450}, {\"id\": \"2\", \"name\": \"Ассам\", \"price\": None}]\nroot = {\n    \"products\": SHOP,\n    \"product\": lambda info, id: next((p for p in SHOP if p[\"id\"] == id), None),\n}\n\ndef run(text):\n    print(graphql_sync(schema, text, root).data)\n\nrun(\"{ products { name } }\")               # {'products': [{'name': 'Улун'}, {'name': 'Ассам'}]}\nrun('{ product(id: \"1\") { name price } }')  # {'product': {'name': 'Улун', 'price': 450}}\nrun('{ product(id: \"9\") { name } }')        # {'product': None}\n```\nТовара с номером 9 нет, и сервер вернул `null`. Кода 404 здесь не бывает: отсутствие — обычное значение.\n\n## Types: типы\n### Скаляры\nПростые значения, внутри которых больше нет полей: `Int` (целое, 32 бита), `Float`, `String`, `Boolean` и `ID` (идентификатор; в ответе всегда строка). Даты и деньги в набор не входят, но сервер может объявить свой скаляр: `scalar DateTime`.\n\n### Знаки ! и [ ]\nПо умолчанию любое поле может быть `null`. Восклицательный знак обещает: **здесь всегда есть значение**. Квадратные скобки — список.\n- `String` — строка или null;\n- `String!` — обязательно строка;\n- `[String]` — список или null, внутри тоже бывают null;\n- `[String!]` — список или null, но внутри только строки;\n- `[String!]!` — всегда список, и внутри только строки. Пустой список `[]` подходит.\n\nВосклицательный знак — серьёзное обещание. Если сервер не смог получить значение обязательного поля, `null` **поднимается выше**: пропадает весь объект, в котором оно лежит. Если и он обязателен, пропадает его родитель, и так до самого верха.\n```python\nfrom graphql import build_schema, graphql_sync\n\nschema = build_schema(\"\"\"\ntype Product { name: String!  price: Int! }\ntype Query { product: Product  products: [Product!]! }\n\"\"\")\nbroken = {\"name\": \"Ассам\", \"price\": None}\nroot = {\"product\": broken, \"products\": [broken]}\n\nfor text in [\"{ product { name price } }\", \"{ products { name price } }\"]:\n    result = graphql_sync(schema, text, root)\n    print(result.data, result.errors[0].message)\n# {'product': None} Cannot return null for non-nullable field Product.price.\n# None Cannot return null for non-nullable field Product.price.\n```\nВ первом запросе `null` остановился на поле `product`: ему разрешено быть пустым. Во втором останавливаться негде, и пропал весь ответ. Поэтому поля, которые берут из чужого сервиса, лучше оставлять без `!`.\n\n### Перечисления, интерфейсы, объединения\n```graphql\nenum OrderStatus { NEW PAID SENT }\n\ninterface Node { id: ID! }\n\ntype Tea implements Node { id: ID!  name: String!  leaf: String }\ntype Mug implements Node { id: ID!  name: String!  volume: Int }\n\nunion SearchItem = Tea | Mug\n```\n- **enum** — одно из перечисленных значений. В запросе пишется без кавычек: `status: PAID`.\n- **interface** — общие поля, которые есть у всех типов, его реализующих.\n- **union** — «один из этих типов», общих полей может не быть.\n\nСтрока в кавычках перед типом или полем — это описание, его показывают инструменты: `\"Цена в копейках\"`.\n\n## Queries: запросы\nПравила простые:\n- у объекта **обязательно** перечисляют нужные поля. Написать `{ product(id: 1) }` нельзя;\n- у скаляра фигурных скобок не бывает;\n- аргументы есть у любого поля, не только у верхнего: `reviews(first: 3)`;\n- запятые не обязательны, пробелы и переносы не важны, комментарий начинается с `#`.\n\n**Псевдоним** (alias) меняет имя поля в ответе. Он нужен, если одно поле спрашивают дважды:\n```graphql\nquery Compare {\n  first: product(id: 1) { name }\n  second: product(id: 2) { name }\n}\n```\nВ ответе будут ключи `first` и `second`. Без псевдонимов сервер отклонил бы такой запрос: два разных значения не поместятся под одним именем.\n\n`Compare` — **имя операции**. Оно необязательно, но с ним понятнее журнал сервера.\n\nСхему можно спросить у самого сервера — это **интроспекция**: `{ __type(name: \"Product\") { fields { name } } }`. На ней работают подсказки в редакторах вроде GraphiQL. Ещё одно служебное поле, `__typename`, есть у каждого объекта и возвращает имя его типа.\n\n## Фрагменты и переменные\n### Переменные\nВклеивать значение в текст запроса так же плохо, как в SQL: кавычка в слове сломает запрос, а злоумышленник допишет свои поля. Значения передают отдельно:\n```graphql\nquery GetProduct($id: ID!, $withNote: Boolean = false) {\n  product(id: $id) {\n    name\n    note @include(if: $withNote)\n  }\n}\n```\nПеременную объявляют в скобках после имени операции: знак `$`, имя, тип и, если нужно, значение по умолчанию. `@include(if: …)` — **директива**: поле попадёт в ответ, только если условие истинно. Обратная к ней — `@skip(if: …)`.\n\nПо сети всё это едет обычным JSON:\n```bash\ncurl http://127.0.0.1:8000/graphql \\\n  -H \"Content-Type: application/json\" \\\n  -d '{\"query\": \"query GetProduct($id: ID!) { product(id: $id) { name } }\",\n       \"operationName\": \"GetProduct\",\n       \"variables\": {\"id\": 1}}'\n```\nКлюч `query` содержит текст **любой** операции, даже изменения. `variables` — объект со значениями, имена в нём без знака `$`. `operationName` нужен, если в тексте несколько операций.\n\n### Фрагменты\n**Фрагмент** — набор полей с именем, чтобы не повторяться. Три точки вставляют его:\n```graphql\nquery Compare {\n  first: product(id: 1) { ...Card }\n  second: product(id: 2) { ...Card }\n}\n\nfragment Card on Product {\n  name\n  price\n}\n```\nПосле `on` стоит тип, к которому относятся поля. Фрагмент прямо на месте, без имени, нужен для интерфейсов и объединений: у чая и кружки поля разные.\n```python\nfrom graphql import build_schema, graphql_sync\n\nschema = build_schema(\"\"\"\ntype Tea { leaf: String }\ntype Mug { volume: Int }\nunion Item = Tea | Mug\ntype Query { search: [Item!]! }\n\"\"\")\nroot = {\"search\": [{\"__typename\": \"Tea\", \"leaf\": \"зелёный\"}, {\"__typename\": \"Mug\", \"volume\": 350}]}\ntext = \"\"\"\n{ search { __typename ... on Tea { leaf } ... on Mug { volume } } }\n\"\"\"\nfor item in graphql_sync(schema, text, root).data[\"search\"]:\n    print(item)\n# {'__typename': 'Tea', 'leaf': 'зелёный'}\n# {'__typename': 'Mug', 'volume': 350}\n```\n\n## Input Types: сложные аргументы\nАргументов становится много: цвет, цена от, цена до, слово. Их собирают во **входной тип** со словом `input`:\n```graphql\nenum Color { GREEN BLACK }\n\ninput ProductFilter {\n  color: Color\n  priceMax: Int = 1000\n  words: [String!]\n}\n\ntype Query {\n  products(filter: ProductFilter, first: Int = 20): [Product!]!\n}\n```\nЗапрос: `products(filter: {color: GREEN, priceMax: 500}) { name }`. Или целиком через переменную `$filter: ProductFilter`.\n\nВходной тип похож на обычный, но это разные вещи. У полей `input` нет аргументов, внутри могут быть только скаляры, перечисления и другие `input`. Использовать `type` как аргумент нельзя: у него могут быть вычисляемые поля и круговые ссылки.\n\nПравило обязательности: поле с `!` и без значения по умолчанию нужно прислать всегда. Поле без `!` можно не присылать или прислать `null`.\n\n### Списки по частям\nСписок без ограничения опасен так же, как в REST. В GraphQL чаще всего берут курсор:\n```graphql\n{\n  products(first: 2, after: \"abc\") {\n    edges { cursor node { name } }\n    pageInfo { hasNextPage endCursor }\n  }\n}\n```\nЭта форма называется **connection**. Поле `endCursor` передают в `after`, чтобы получить следующую часть.\n\n## GraphQL Validation: ошибка до выполнения\nСервер обрабатывает запрос в три приёма: **разобрать** текст, **проверить** по схеме, **выполнить**. Если не прошли первые два, ни одна функция сервера не запустится.\n```python\nfrom graphql import build_schema, graphql_sync\n\nschema = build_schema(\"\"\"\nenum Color { GREEN BLACK }\ntype Category { name: String! }\ntype Product { name: String!  category: Category }\ntype Query { product(id: ID!): Product  count(color: Color): Int }\n\"\"\")\n\ndef errors(text, variables=None):\n    for error in graphql_sync(schema, text, {\"count\": 5}, variable_values=variables).errors or []:\n        print(error.message)\n\nerrors('{ product(id: 1) { nme } }')\n# Cannot query field 'nme' on type 'Product'. Did you mean 'name'?\nerrors('{ product(id: 1) { category } }')\n# Field 'category' of type 'Category' must have a selection of subfields. Did you mean 'category { ... }'?\nerrors('{ product { name } }')\n# Argument 'Query.product(id:)' of type 'ID!' is required, but it was not provided.\nerrors('query Q($c: Color) { count(color: $c) }', {\"c\": \"RED\"})\n# Variable '$c' has invalid value: Value 'RED' does not exist in 'Color' enum.\n```\nСхема проверяет форму: имена, типы, обязательность. Правила вашего дела («количество от 1 до 99», «дата не в прошлом») она не знает, их проверяет код.\n\n### Ошибки в ответе\nОтвет — объект с ключами `data` и `errors`. Бывают три случая:\n- только `data` — всё хорошо;\n- `errors`, а `data` пуст или отсутствует — запрос отклонён целиком;\n- **и то и другое** — часть полей получена, часть нет. Поле `path` показывает, где сломалось.\n\n```json\n{\"data\": {\"product\": {\"name\": \"Улун\", \"rating\": null}},\n \"errors\": [{\"message\": \"Сервис оценок не отвечает\", \"path\": [\"product\", \"rating\"]}]}\n```\nКод HTTP при этом обычно **200**. Поэтому проверка `status == 200` для GraphQL ничего не доказывает: всегда смотрите в `errors`.\n\n## Типичные ошибки\n- Считать код 200 успехом и не читать `errors`.\n- Вклеивать значения в текст запроса вместо переменных.\n- Ставить `!` везде: одна поломка уничтожит весь ответ.\n- Писать значение enum в кавычках.\n- Использовать обычный `type` как аргумент.\n- Отдавать список без `first`.\n\n## Итоги\n- Клиент перечисляет поля, ответ повторяет форму запроса.\n- Схема — договор; запрос начинается с полей типа `Query`.\n- `!` обещает значение, `null` обязательного поля поднимается выше.\n- Переменные едут отдельно от текста, фрагменты убирают повторы.\n- Для сложных аргументов есть `input`.\n- Запрос проверяют по схеме до выполнения, а ошибки ищут в `errors`.",
  "tasks": [
   {
    "q": "Напишите запрос GraphQL: получите товар с id 7, а у него — название, цену и название категории.\n\nСхема: в Query есть поле product(id: ID!): Product. У Product есть поля id, name, price, category и reviews. У Category — id и name.\n\nЧто нужно написать:\nОдин запрос на чтение. В ответе у товара должны быть только поля name, price и category, а внутри category — только name.",
    "lang": "text",
    "starter": "{\n  product(id: 7)\n}",
    "solution": "{\n  product(id: 7) {\n    name\n    price\n    category {\n      name\n    }\n  }\n}",
    "method": "Повторяем в запросе форму ответа, который хотим получить. Category — объект, поэтому у него обязательно перечисляют поля. У скаляров name и price фигурных скобок нет.",
    "tests": [
     {
      "check": "(() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })().length === 1 && /^(query\\b.*)?$/.test((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].h) && Object.keys((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].s).length === 1 && Object.values((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].s)[0].n === \"product\" && /^\\( id : \"?7\"? \\)$/.test(Object.values((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].s)[0].a)",
      "label": "Один запрос к полю product с id 7"
     },
     {
      "check": "Object.values(Object.values((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].s)[0].s).map(f => f.n).sort().join() === \"category,name,price\"",
      "label": "У товара ровно name, price и category"
     },
     {
      "check": "(c => c.s && Object.values(c.s).map(f => f.n).join() === \"name\" && Object.values(Object.values((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].s)[0].s).filter(f => f.n !== \"category\").every(f => !f.s))(Object.values(Object.values((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].s)[0].s).find(f => f.n === \"category\"))",
      "label": "Внутри category только name"
     }
    ]
   },
   {
    "q": "Опишите схему библиотеки на языке SDL.\n\nЧто нужно написать:\nТип Author: поле name — обязательная строка.\nТип Book: id — обязательный идентификатор; title — обязательная строка; year — целое число, которого может не быть; author — обязательный автор; tags — обязательный список обязательных строк.\nТип Query: поле book с обязательным аргументом id типа ID, возвращает книгу или null; поле books без аргументов, возвращает обязательный список обязательных книг.",
    "lang": "text",
    "starter": "type Author {\n  name: String\n}",
    "solution": "type Author {\n  name: String!\n}\n\ntype Book {\n  id: ID!\n  title: String!\n  year: Int\n  author: Author!\n  tags: [String!]!\n}\n\ntype Query {\n  book(id: ID!): Book\n  books: [Book!]!\n}",
    "method": "Восклицательный знак ставим там, где значение есть всегда. В списке их два: внутренний запрещает пустые элементы, внешний — отсутствие самого списка. Поле book без знака: книги с таким номером может не быть.",
    "tests": [
     {
      "check": "((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type Author\", \"name : String !\") && ((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type Book\", \"id : ID !\", \"title : String !\", \"year : Int\")",
      "label": "Типы Author и Book, простые поля"
     },
     {
      "check": "((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type Book\", \"author : Author !\", \"tags : [ String ! ] !\")",
      "label": "Автор и список меток"
     },
     {
      "check": "((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type Query\", \"book ( id : ID ! ) : Book\", \"books : [ Book ! ] !\")",
      "label": "Входы book и books"
     }
    ]
   },
   {
    "q": "Напишите тело запроса, которое клиент отправит на адрес /graphql.\n\nЧто нужно написать:\nОбъект JSON с тремя ключами.\nquery — текст операции чтения с именем FindTea и переменной id типа ID!; операция спрашивает у поля product(id: …) поле name и берёт значение из переменной.\noperationName — имя этой операции.\nvariables — объект, где id равен 42 (числом или строкой).",
    "lang": "text",
    "starter": "{\n  \"query\": \"{ product(id: 42) { name } }\"\n}",
    "solution": "{\n  \"query\": \"query FindTea($id: ID!) { product(id: $id) { name } }\",\n  \"operationName\": \"FindTea\",\n  \"variables\": {\"id\": 42}\n}",
    "method": "Текст операции остаётся постоянным, меняются только значения в variables. Имя переменной там пишется без знака $. Тип в объявлении должен подходить к типу аргумента: обоим нужен ID!.",
    "tests": [
     {
      "check": "/^query FindTea \\( \\$id : ID ! \\) \\{/.test((JSON.parse(code).query.match(/[$@]?\\w+|[^\\s,]/g) || []).join(\" \"))",
      "label": "Правильный JSON, операция FindTea с переменной id"
     },
     {
      "check": "/\\{ product \\( id : \\$id \\) \\{ name \\} \\}$/.test((JSON.parse(code).query.match(/[$@]?\\w+|[^\\s,]/g) || []).join(\" \"))",
      "label": "Поле product берёт значение из переменной"
     },
     {
      "check": "JSON.parse(code).operationName === \"FindTea\" && Object.keys(JSON.parse(code).variables).join() === \"id\" && String(JSON.parse(code).variables.id) === \"42\"",
      "label": "Имя операции и значения переменных"
     }
    ]
   },
   {
    "q": "Проверьте, подходит ли значение к типу GraphQL.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Дальше n строк вида «тип значение»: тип записан без пробелов, например [String!]!, после пробела — значение в JSON. Скаляры бывают такие: Int (целое число от −2147483648 до 2147483647), String, Boolean.\n\nВыходные данные:\nДля каждой строки «да», если значение подходит, или «нет».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef fits(kind, value):\n    if kind.endswith(\"!\"):\n        return value is not None and fits(kind[:-1], value)\n    if value is None:\n        return True\n    if kind.startswith(\"[\"):\n        return isinstance(value, list) and all(fits(kind[1:-1], item) for item in value)\n    if kind == \"Int\":\n        return type(value) is int and -2**31 <= value < 2**31\n    if kind == \"String\":\n        return isinstance(value, str)\n    return isinstance(value, bool)\n\nfor _ in range(int(input())):\n    kind, _, text = input().partition(\" \")\n    print(\"да\" if fits(kind, json.loads(text)) else \"нет\")",
    "method": "Тип разбираем снаружи внутрь: сначала восклицательный знак, затем скобки, затем имя скаляра. Функция вызывает сама себя для элементов списка. В Python True считается и целым числом, поэтому для Int сравниваем type, а не используем isinstance.",
    "tests": [
     {
      "input": "5\nString null\nString! null\n[String!]! []\n[String!] [\"a\", null]\n[String] [\"a\", null]",
      "expected": "да\nнет\nда\nнет\nда"
     },
     {
      "input": "4\nInt 2147483648\nInt true\nBoolean false\nString 5",
      "expected": "нет\nнет\nда\nнет"
     },
     {
      "input": "3\n[[Int!]!] [[1, 2], []]\n[[Int!]!] [null]\n[Int!]! 7",
      "expected": "да\nнет\nнет"
     }
    ]
   },
   {
    "q": "Сравните два товара одним запросом и не повторяйте список полей.\n\nСхема та же: product(id: ID!): Product, у Product есть name, price и color.\n\nЧто нужно написать:\nОперацию чтения с именем Compare и двумя переменными: a и b, обе типа ID!. Товар с номером из a должен прийти под именем left, товар из b — под именем right. Поля name и price опишите один раз во фрагменте Card для типа Product и используйте его в обоих местах.",
    "lang": "text",
    "starter": "query Compare {\n  product(id: 1) { name price }\n}",
    "solution": "query Compare($a: ID!, $b: ID!) {\n  left: product(id: $a) { ...Card }\n  right: product(id: $b) { ...Card }\n}\n\nfragment Card on Product {\n  name\n  price\n}",
    "method": "Псевдонимы нужны, потому что поле product спрашивают дважды с разными аргументами. Фрагмент хранит список полей в одном месте: понадобится ещё одно поле — допишете его один раз.",
    "tests": [
     {
      "check": "(() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })().some(d => /^query Compare \\( (\\$a : ID ! \\$b : ID !|\\$b : ID ! \\$a : ID !) \\)$/.test(d.h))",
      "label": "Операция Compare с двумя переменными"
     },
     {
      "check": "(q => Object.keys(q).sort().join() === \"left,right\" && [[\"left\", \"$a\"], [\"right\", \"$b\"]].every(([k, v]) => q[k].n === \"product\" && q[k].a === \"( id : \" + v + \" )\" && Object.keys(q[k].s).join() === \"...Card\"))((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })().find(d => /^query/.test(d.h)).s)",
      "label": "Псевдонимы left и right, в каждом только фрагмент"
     },
     {
      "check": "(() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })().length === 2 && Object.values((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })().find(d => d.h === \"fragment Card on Product\").s).map(f => f.n).sort().join() === \"name,price\"",
      "label": "Фрагмент Card для Product с полями name и price"
     }
    ]
   },
   {
    "q": "Выполните запрос над готовыми данными: оставьте в ответе только то, что просили.\n\nВходные данные:\nПервая строка — объект JSON с данными (внутри числа, строки, null, объекты и списки). Вторая — запрос в фигурных скобках. В нём есть только имена полей, псевдонимы вида «имя: поле» и вложенные фигурные скобки; все знаки и имена разделены пробелами, двоеточие стоит сразу после псевдонима. Запрос правильный, все поля в данных есть.\n\nВыходные данные:\nОдна строка JSON в обычном виде json.dumps с русскими буквами (ensure_ascii=False). Порядок ключей — как в запросе. Для списка выбор полей применяется к каждому элементу, null остаётся null.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndata = json.loads(input())\ntokens = input().split()\n\ndef parse(i):\n    fields = []\n    while tokens[i] != \"}\":\n        name = alias = tokens[i]\n        i += 1\n        if alias.endswith(\":\"):\n            alias, name = alias[:-1], tokens[i]\n            i += 1\n        inner = None\n        if tokens[i] == \"{\":\n            inner, i = parse(i + 1)\n        fields.append((alias, name, inner))\n    return fields, i + 1\n\ndef select(value, fields):\n    if fields is None or value is None:\n        return value\n    if isinstance(value, list):\n        return [select(item, fields) for item in value]\n    return {alias: select(value[name], inner) for alias, name, inner in fields}\n\nprint(json.dumps(select(data, parse(1)[0]), ensure_ascii=False))",
    "method": "Сначала превращаем текст в дерево: функция parse возвращает и найденные поля, и место, где остановилась. Затем обходим данные вместе с деревом. Именно так работает исполнитель GraphQL, только вместо готового словаря он вызывает функции.",
    "tests": [
     {
      "input": "{\"product\": {\"id\": 1, \"name\": \"Улун\", \"price\": 450, \"category\": {\"id\": 3, \"name\": \"Зелёный\"}}}\n{ product { price name category { name } } }",
      "expected": "{\"product\": {\"price\": 450, \"name\": \"Улун\", \"category\": {\"name\": \"Зелёный\"}}}"
     },
     {
      "input": "{\"shop\": \"Лавка\", \"items\": [{\"id\": 1, \"maker\": null}, {\"id\": 2, \"maker\": {\"city\": \"Сочи\", \"zip\": 5}}]}\n{ items { code: id maker { city } } }",
      "expected": "{\"items\": [{\"code\": 1, \"maker\": null}, {\"code\": 2, \"maker\": {\"city\": \"Сочи\"}}]}"
     },
     {
      "input": "{\"a\": {\"x\": 1, \"y\": 2}, \"b\": 5}\n{ one: a { x } two: a { y } b }",
      "expected": "{\"one\": {\"x\": 1}, \"two\": {\"y\": 2}, \"b\": 5}"
     }
    ]
   },
   {
    "q": "Опишите поиск заказов: перечисление, входной тип и поле в Query.\n\nЧто нужно написать:\nПеречисление OrderStatus со значениями NEW, PAID и SENT.\nВходной тип OrderFilter: status — значение OrderStatus, необязательное; priceMin — целое число, по умолчанию 0; customerIds — необязательный список обязательных ID.\nТип Order: id — обязательный ID, status — обязательный OrderStatus.\nТип Query с одним полем orders. Аргументы: filter типа OrderFilter (необязательный) и first — целое число, по умолчанию 20. Возвращает обязательный список обязательных заказов.",
    "lang": "text",
    "starter": "type OrderFilter {\n  status: String\n}",
    "solution": "enum OrderStatus { NEW PAID SENT }\n\ninput OrderFilter {\n  status: OrderStatus\n  priceMin: Int = 0\n  customerIds: [ID!]\n}\n\ntype Order {\n  id: ID!\n  status: OrderStatus!\n}\n\ntype Query {\n  orders(filter: OrderFilter, first: Int = 20): [Order!]!\n}",
    "method": "Для аргументов нужно слово input: обычный type сервер в этом месте не примет. Значение по умолчанию у first не даёт случайно запросить весь список. Верхнюю границу для first проверит уже код.",
    "tests": [
     {
      "check": "/(^| )enum OrderStatus \\{ (?=[^}]*\\bNEW\\b)(?=[^}]*\\bPAID\\b)(?=[^}]*\\bSENT\\b)\\w+ \\w+ \\w+ \\}/.test((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \")) && ((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type Order\", \"id : ID !\", \"status : OrderStatus !\")",
      "label": "Перечисление и тип Order"
     },
     {
      "check": "((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"input OrderFilter\", \"status : OrderStatus\", \"priceMin : Int = 0\", \"customerIds : [ ID ! ]\")",
      "label": "Входной тип с полями"
     },
     {
      "check": "((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type Query\", \"orders ( filter : OrderFilter first : Int = 20 ) : [ Order ! ] !\") || ((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type Query\", \"orders ( first : Int = 20 filter : OrderFilter ) : [ Order ! ] !\")",
      "label": "Поле orders с аргументами"
     }
    ]
   },
   {
    "q": "Подготовьте переменные запроса так, как это делает сервер до выполнения.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10). Дальше n объявлений вида «имя тип» или «имя тип = значение», где тип — Int, String или Boolean, возможно со знаком «!» в конце, а значение записано в JSON. Последняя строка — объект JSON с присланными переменными.\n\nВыходные данные:\nСначала ошибки, каждая в своей строке, в порядке объявлений:\n«имя: нужно значение» — тип с «!», а значения нет (и умолчания нет) или прислан null;\n«имя: не тип» — например «first: не Int», если значение другого типа.\nЗатем для каждой присланной, но не объявленной переменной (в порядке JSON) — «лишняя: имя».\nЕсли ничего из этого не выведено, напечатайте одну строку — объект JSON (ensure_ascii=False) со значениями в порядке объявлений. Необязательная переменная, которую не прислали и у которой нет умолчания, в объект не попадает.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nTYPES = {\"Int\": int, \"String\": str, \"Boolean\": bool}\ndeclared = [input().split(\" \", 3) for _ in range(int(input()))]\ngiven = json.loads(input())\nproblems, values = [], {}\nfor name, kind, *default in declared:\n    base = kind.rstrip(\"!\")\n    if name in given:\n        value = given[name]\n    elif default:\n        value = json.loads(default[1])\n    elif kind.endswith(\"!\"):\n        problems.append(f\"{name}: нужно значение\")\n        continue\n    else:\n        continue\n    if value is None and kind.endswith(\"!\"):\n        problems.append(f\"{name}: нужно значение\")\n    elif value is not None and type(value) is not TYPES[base]:\n        problems.append(f\"{name}: не {base}\")\n    else:\n        values[name] = value\nnames = {item[0] for item in declared}\nproblems += [f\"лишняя: {name}\" for name in given if name not in names]\nprint(\"\\n\".join(problems) if problems else json.dumps(values, ensure_ascii=False))",
    "method": "Различаем три случая: значение прислали, значения нет, прислали null. Умолчание заменяет только отсутствие, но не null. Ошибки собираем все сразу, чтобы клиент исправил их за один раз. Настоящие серверы лишние переменные обычно молча пропускают, но строгая проверка помогает найти опечатку.",
    "tests": [
     {
      "input": "3\nid Int!\nfirst Int = 20\nword String\n{\"id\": 7}",
      "expected": "{\"id\": 7, \"first\": 20}"
     },
     {
      "input": "4\nid Int!\nfirst Int! = 20\nword String\nfull Boolean\n{\"first\": null, \"word\": 5, \"ful\": true}",
      "expected": "id: нужно значение\nfirst: нужно значение\nword: не String\nлишняя: ful"
     },
     {
      "input": "3\nfirst Int = 20\nword String = \"чай улун\"\nfull Boolean!\n{\"first\": null, \"full\": false}",
      "expected": "{\"first\": null, \"word\": \"чай улун\", \"full\": false}"
     }
    ]
   },
   {
    "q": "Проверьте запрос по схеме, не выполняя его.\n\nВходные данные:\nПервая строка — схема в JSON: имя типа, а внутри «поле: тип». Типы записаны как в SDL: со скобками и знаками «!». Тип, которого нет среди ключей схемы, — скаляр. Вторая строка — запрос: фигурные скобки и имена полей через пробел, скобки расставлены верно, но выбор полей может быть пустым: «{ }».\n\nВыходные данные:\nОшибки в порядке чтения запроса, каждая в своей строке:\n«нет поля Тип.поле» — такого поля нет (его внутренность не проверяется);\n«нужны поля: Тип.поле» — поле возвращает объект, но фигурных скобок после него нет или они пустые;\n«лишние скобки: Тип.поле» — скобки стоят у скаляра (внутренность не проверяется).\nЕсли ошибок нет, выведите «запрос верный».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nschema = json.loads(input())\ntokens = input().split()\nerrors = []\n\ndef parse(i):\n    fields = []\n    while tokens[i] != \"}\":\n        name, inner = tokens[i], None\n        i += 1\n        if tokens[i] == \"{\":\n            inner, i = parse(i + 1)\n        fields.append((name, inner))\n    return fields, i + 1\n\ndef check(kind, fields):\n    for name, inner in fields:\n        place = f\"{kind}.{name}\"\n        if name not in schema[kind]:\n            errors.append(f\"нет поля {place}\")\n            continue\n        target = schema[kind][name].strip(\"[]!\")\n        if target not in schema:\n            if inner is not None:\n                errors.append(f\"лишние скобки: {place}\")\n        elif not inner:\n            errors.append(f\"нужны поля: {place}\")\n        else:\n            check(target, inner)\n\ncheck(\"Query\", parse(1)[0])\nprint(\"\\n\".join(errors) or \"запрос верный\")",
    "method": "Идём по запросу и схеме одновременно и помним, в каком типе находимся. Метод strip снимает с типа скобки и восклицательные знаки: для проверки полей важно только имя. Данные при этом не нужны, поэтому ошибка находится до обращения к базе.",
    "tests": [
     {
      "input": "{\"Query\": {\"products\": \"[Product!]!\"}, \"Product\": {\"name\": \"String!\", \"maker\": \"Maker\"}, \"Maker\": {\"city\": \"String\"}}\n{ products { name maker { city } } }",
      "expected": "запрос верный"
     },
     {
      "input": "{\"Query\": {\"products\": \"[Product!]!\"}, \"Product\": {\"name\": \"String!\", \"maker\": \"Maker\"}, \"Maker\": {\"city\": \"String\"}}\n{ products { nme maker name { first } } product { name } }",
      "expected": "нет поля Product.nme\nнужны поля: Product.maker\nлишние скобки: Product.name\nнет поля Query.product"
     },
     {
      "input": "{\"Query\": {\"user\": \"User\", \"count\": \"Int!\"}, \"User\": {\"friends\": \"[User]\", \"name\": \"String\"}}\n{ count user { friends { friends { age } } friends { } } }",
      "expected": "нет поля User.age\nнужны поля: User.friends"
     }
    ]
   },
   {
    "q": "Поднимите null так, как требует GraphQL: пустое обязательное поле убирает весь объект, в котором оно лежит.\n\nВходные данные:\nПервая строка — схема в JSON: имя типа, а внутри «поле: тип». Типы записаны как в SDL: имя, знак «!» и не больше одной пары скобок списка. Тип, которого нет среди ключей схемы, — скаляр. Вторая строка — данные для типа Query в JSON; значения скаляров всегда нужного типа или null.\n\nВыходные данные:\nПервая строка — ключ data готового ответа в JSON (ensure_ascii=False) или null. Вторая — число ошибок: сколько раз null встретился в данных на обязательном месте. Поднявшийся null новой ошибкой не считается.\nПравила: null на обязательном месте делает null то, что его содержит, — объект или список. Если и это место обязательное, null идёт ещё выше. Объекты всегда обходятся полностью, даже если уже ясно, что они пропадут.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nschema = json.loads(input())\ndata = json.loads(input())\nerrors = 0\n\nclass Bubble(Exception):\n    pass\n\ndef complete(kind, value):\n    global errors\n    if kind.endswith(\"!\"):\n        if value is None:\n            errors += 1\n            raise Bubble\n        result = complete(kind[:-1], value)\n        if result is None:\n            raise Bubble\n        return result\n    if value is None:\n        return None\n    if kind.startswith(\"[\"):\n        return gather([(None, kind[1:-1], item) for item in value], list)\n    if kind in schema:\n        return gather([(name, schema[kind][name], item) for name, item in value.items()], dict)\n    return value\n\ndef gather(parts, shape):\n    result, lost = [], False\n    for name, kind, item in parts:\n        try:\n            done = complete(kind, item)\n            result.append(done if shape is list else (name, done))\n        except Bubble:\n            lost = True\n    return None if lost else shape(result)\n\nprint(json.dumps(complete(\"Query\", data), ensure_ascii=False))\nprint(errors)",
    "method": "Функция complete отвечает за одно значение: знак «!» превращает null в исключение, а ближайший объект или список его ловит и сам становится null. Если у этого места тоже есть «!», исключение летит выше. Видно, почему лишний восклицательный знак опасен: одна пустая цена стирает весь список.",
    "tests": [
     {
      "input": "{\"Query\": {\"product\": \"Product\"}, \"Product\": {\"name\": \"String!\", \"price\": \"Int!\", \"note\": \"String\"}}\n{\"product\": {\"name\": \"Улун\", \"price\": null, \"note\": null}}",
      "expected": "{\"product\": null}\n1"
     },
     {
      "input": "{\"Query\": {\"products\": \"[Product]!\"}, \"Product\": {\"name\": \"String!\", \"price\": \"Int\"}}\n{\"products\": [{\"name\": \"Улун\", \"price\": null}, {\"name\": null, \"price\": 5}]}",
      "expected": "{\"products\": [{\"name\": \"Улун\", \"price\": null}, null]}\n1"
     },
     {
      "input": "{\"Query\": {\"shop\": \"String\", \"products\": \"[Product!]!\"}, \"Product\": {\"name\": \"String!\", \"price\": \"Int!\"}}\n{\"shop\": \"Лавка\", \"products\": [{\"name\": null, \"price\": null}, {\"name\": \"Ассам\", \"price\": 300}]}",
      "expected": "null\n2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что определяет, какие поля придут в ответе GraphQL?",
    "o": [
     "Список полей в запросе клиента",
     "Адрес, на который ушёл запрос",
     "Метод HTTP и его заголовки",
     "Порядок полей в базе данных"
    ],
    "a": 0,
    "e": "Клиент перечисляет поля, и ответ повторяет форму запроса."
   },
   {
    "q": "Что означает тип [String!]!",
    "o": [
     "Всегда список, внутри только строки",
     "Список, в котором есть хотя бы одна строка",
     "Список или null, внутри только строки",
     "Всегда список, внутри бывают null"
    ],
    "a": 0,
    "e": "Внешний знак относится к списку, внутренний — к элементам. Пустой список подходит."
   },
   {
    "q": "Сервер GraphQL ответил кодом 200. Значит ли это, что всё хорошо?",
    "o": [
     "Да, при ошибке код всегда 4xx или 5xx",
     "Да, если тело ответа — правильный JSON",
     "Нет, успех обозначается кодом 201",
     "Нет, нужно посмотреть ключ errors"
    ],
    "a": 3,
    "e": "Ошибки GraphQL обычно приходят в теле с кодом 200, иногда вместе с частью данных."
   },
   {
    "q": "Зачем нужен псевдоним поля?",
    "o": [
     "Чтобы скрыть настоящее имя поля от сервера",
     "Чтобы переименовать поле в схеме",
     "Чтобы спросить одно поле с разными аргументами",
     "Чтобы сервер вернул поле быстрее"
    ],
    "a": 2,
    "e": "Без псевдонимов два результата попали бы под один ключ, и сервер отклонил бы запрос."
   },
   {
    "q": "Почему значения передают через variables, а не вклеивают в текст?",
    "o": [
     "Сервер не принимает чисел в тексте запроса",
     "Текст не сломать и не дополнить чужими полями",
     "Переменные передаются в зашифрованном виде",
     "Так ответ приходит в нужном порядке"
    ],
    "a": 1,
    "e": "Это та же защита, что параметры в SQL. К тому же тип переменной проверяется по схеме."
   },
   {
    "q": "Каким словом объявляют сложный аргумент?",
    "o": [
     "input",
     "type",
     "interface",
     "union"
    ],
    "a": 0,
    "e": "Обычный type описывает ответ сервера, аргументом он быть не может."
   },
   {
    "q": "Обязательное поле price получилось null, а объект product может быть null. Что в ответе?",
    "o": [
     "product равен null, ошибка в errors",
     "price равен null, остальные поля на месте",
     "data отсутствует, код ответа 500",
     "price равен 0, ошибки нет"
    ],
    "a": 0,
    "e": "Null поднимается до ближайшего места, где он разрешён."
   },
   {
    "q": "Что вернёт запрос { product(id: 1) }, если product — объект?",
    "o": [
     "Ошибку проверки: не выбраны поля",
     "Все поля товара сразу",
     "Только идентификатор товара",
     "Пустой объект без полей"
    ],
    "a": 0,
    "e": "У объекта всегда перечисляют нужные поля. Аналога звёздочки из SQL в GraphQL нет."
   },
   {
    "q": "Когда сервер находит опечатку в имени поля?",
    "o": [
     "Когда база вернёт ошибку",
     "После того, как соберёт остальные поля",
     "Никогда: поле придёт равным null",
     "До выполнения, при проверке по схеме"
    ],
    "a": 3,
    "e": "Запрос разбирают, проверяют по схеме и только потом выполняют."
   },
   {
    "q": "Как взять поле volume, которое есть только у типа Mug из объединения Tea | Mug?",
    "o": [
     "... on Mug { volume }",
     "Mug.volume",
     "volume @include(if: Mug)",
     "volume as Mug"
    ],
    "a": 0,
    "e": "Фрагмент на месте применится только к объектам указанного типа."
   }
  ]
 }
]);
