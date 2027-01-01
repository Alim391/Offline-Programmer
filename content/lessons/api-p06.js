addLessons("api", [
 {
  "id": "ap-6-1",
  "body": "## Что мы строим\nИтоговый проект — API магазина, которому можно доверить деньги. Покупатель смотрит товары, оформляет заказ, платит, а банк сообщает об оплате вебхуком. Кода немного, но в нём собрано всё главное из курса.\n\nОшибки в таком API дорогие, поэтому заранее запишем обещания, которые он обязан выполнить:\n- деньги за заказ списываются не больше одного раза, сколько бы раз ни повторили запрос;\n- товара не продаётся больше, чем есть на складе;\n- чужой заказ не виден;\n- заказ становится оплаченным только после подписанного сообщения банка на верную сумму.\n\nКаждое обещание потом станет тестом. Файлов пять: `db.py`, `errors.py`, `bank.py`, `main.py` и `test_api.py`. Создавайте их в одной папке по ходу урока.\n\n## Контракт: сначала договор\nДо кода решают, какие будут адреса, тела и коды ответов. Черновик умещается на одной странице:\n```text\nGET  /v1/products?after=0&limit=20     200  список товаров, курсор next\nPOST /v1/orders                        201  заказ, заголовок Location\n                                       409  товара не хватает\nGET  /v1/orders/{id}                   200  | 404 нет или чужой\nPOST /v1/orders/{id}/payments          201  ссылка на оплату\n     Idempotency-Key обязателен        409  уже оплачен | 422 ключ от другого заказа\nPOST /v1/webhooks/bank                 204  | 401 подпись неверна\n```\nОбщие правила записывают один раз. Суммы — целые числа в мельчайших единицах. Время — UTC. Ошибки — Problem Details. Вход — `Authorization: Bearer`, кроме вебхука: там пропуском служит подпись.\n\nДоговор проверяют историей: «покупатель нажал „Оплатить“, связь пропала, он нажал ещё раз». Если по черновику непонятно, что ответит сервер, черновик не готов.\n\n## Ресурсы и база\nРесурсов три: товар, заказ и платёж. Платёж — отдельный ресурс внутри заказа, а не поле в нём. У него свой номер в банке и своя судьба: он может не пройти, а заказ останется.\n```python\n# файл db.py\nimport os\nimport sqlite3\nfrom contextlib import contextmanager\n\nSCHEMA = \"\"\"\nCREATE TABLE IF NOT EXISTS products (\n    id INTEGER PRIMARY KEY, name TEXT NOT NULL,\n    price INTEGER NOT NULL, stock INTEGER NOT NULL CHECK (stock >= 0));\nCREATE TABLE IF NOT EXISTS orders (\n    id INTEGER PRIMARY KEY, owner TEXT NOT NULL,\n    total INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'new');\nCREATE TABLE IF NOT EXISTS order_items (\n    order_id INTEGER NOT NULL REFERENCES orders(id),\n    product_id INTEGER NOT NULL, quantity INTEGER NOT NULL, price INTEGER NOT NULL);\nCREATE TABLE IF NOT EXISTS payments (\n    id TEXT PRIMARY KEY, order_id INTEGER NOT NULL UNIQUE, url TEXT NOT NULL);\nCREATE TABLE IF NOT EXISTS keys (\n    owner TEXT, key TEXT, order_id INTEGER NOT NULL, UNIQUE (owner, key));\nCREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY);\n\"\"\"\n\n@contextmanager\ndef transaction():\n    db = sqlite3.connect(os.environ.get(\"SHOP_DB\", \"shop.db\"), isolation_level=None)\n    db.row_factory = sqlite3.Row\n    try:\n        db.execute(\"BEGIN IMMEDIATE\")\n        yield db\n        db.execute(\"COMMIT\")\n    except BaseException:\n        if db.in_transaction:\n            db.execute(\"ROLLBACK\")\n        raise\n    finally:\n        db.close()\n```\nЗдесь важны четыре решения.\n\n**База сама держит обещания.** `CHECK (stock >= 0)` не даст продать лишнее, `UNIQUE` у `payments.order_id` не даст завести второй платёж. Даже если в коде ошибка, база откажет.\n\n**Цена копируется в `order_items`.** Завтра товар подорожает, а старый заказ измениться не должен.\n\n**`BEGIN IMMEDIATE` сразу занимает базу для записи.** Два покупателя не смогут одновременно прочесть «остался один».\n\n**Любая ошибка внутри `with` откатывает всё.** Поэтому `Problem`, брошенный посередине, не оставит половину заказа.\n\nSQLite хватит для учёбы и небольшого магазина. Потом её заменяют на PostgreSQL, и устройство кода останется прежним.\n\n## Ошибки: один вид на все случаи\n```python\n# файл errors.py\nfrom fastapi.exceptions import RequestValidationError\nfrom fastapi.responses import JSONResponse\n\nclass Problem(Exception):\n    def __init__(self, status, code, title, **extra):\n        self.status = status\n        self.body = {\"type\": f\"/errors/{code}\", \"title\": title, \"status\": status, **extra}\n\ndef reply(status, body):\n    headers = {\"WWW-Authenticate\": \"Bearer\"} if status == 401 else None\n    return JSONResponse(body, status, headers, media_type=\"application/problem+json\")\n\ndef install(app):\n    @app.exception_handler(Problem)\n    def on_problem(request, error):\n        return reply(error.status, error.body)\n\n    @app.exception_handler(RequestValidationError)\n    def on_invalid(request, error):\n        errors = [{\"field\": \".\".join(map(str, e[\"loc\"][1:])), \"code\": e[\"type\"]}\n                  for e in error.errors()]\n        return reply(422, {\"type\": \"/errors/validation\", \"title\": \"Проверьте поля\",\n                           \"status\": 422, \"errors\": errors})\n```\nКлиент узнаёт ошибку по `type`, а человеку показывает `title`. Неожиданную ошибку FastAPI превратит в `500` с короткой общей фразой, а трассировка останется в журнале сервера.\n\n## Банк: чужой сервис за тонкой стеной\nВсё, что знает о банке, живёт в одном файле. Захотите другой сервис — поменяете только его. Адрес здесь выдуманный:\n```python\n# файл bank.py\nimport hashlib\nimport hmac\nimport os\nimport time\n\nimport httpx\n\ndef create_payment(order_id, amount):\n    answer = httpx.post(\n        os.environ.get(\"BANK_URL\", \"https://pay.example.com\") + \"/payments\",\n        json={\"reference\": str(order_id), \"amount\": amount},\n        headers={\"Authorization\": f\"Bearer {os.environ['BANK_TOKEN']}\",\n                 \"Idempotency-Key\": f\"order-{order_id}\"},\n        timeout=10)\n    answer.raise_for_status()\n    return answer.json()                       # {\"id\": \"...\", \"url\": \"...\"}\n\ndef sign(body, moment):\n    secret = os.environ[\"BANK_SECRET\"].encode()\n    return hmac.new(secret, f\"{moment}.\".encode() + body, hashlib.sha256).hexdigest()\n\ndef verify(header, body, now=None):\n    parts = [item.partition(\"=\")[::2] for item in header.split(\",\")]\n    moment = next((value for name, value in parts if name == \"t\"), \"\")\n    if not moment.isdecimal():\n        return False\n    good = sign(body, moment).encode()\n    fits = any(hmac.compare_digest(good, value.encode()) for name, value in parts if name == \"v1\")\n    return fits and abs((now or time.time()) - int(moment)) <= 300\n```\nКлюч для банка постоянный: `order-1058`. Сколько бы раз мы ни позвали банк по этому заказу, он вернёт один и тот же платёж. На этом держится вся надёжность оплаты.\n\n## Главный файл: товары и заказы\n```python\n# файл main.py\nimport json\nimport os\nimport sqlite3\n\nimport httpx\nfrom fastapi import Depends, FastAPI, Header, Query, Request, Response\nfrom pydantic import BaseModel, ConfigDict, Field\n\nimport bank\nimport errors\nfrom db import transaction\nfrom errors import Problem\n\napp = FastAPI(title=\"Магазин\", version=\"1.0.0\",\n              description=\"Суммы — целые числа в мельчайших единицах валюты.\")\nerrors.install(app)\n\ndef current_user(authorization: str = Header(\"\")):\n    pairs = (pair.split(\":\") for pair in os.environ.get(\"SHOP_TOKENS\", \"\").split(\",\") if pair)\n    user = {token: name for name, token in pairs}.get(authorization.removeprefix(\"Bearer \"))\n    if user is None:\n        raise Problem(401, \"unauthorized\", \"Нужен вход\")\n    return user\n\nclass Item(BaseModel):\n    model_config = ConfigDict(extra=\"forbid\")\n    product_id: int\n    quantity: int = Field(ge=1, le=100)\n\nclass NewOrder(BaseModel):\n    model_config = ConfigDict(extra=\"forbid\")\n    items: list[Item] = Field(min_length=1, max_length=50)\n\nclass Order(BaseModel):\n    id: int\n    total: int\n    status: str\n\nclass Payment(BaseModel):\n    id: str\n    url: str\n\n@app.get(\"/v1/products\", tags=[\"Товары\"])\ndef products(after: int = 0, limit: int = Query(20, ge=1, le=100)):\n    with transaction() as db:\n        rows = db.execute(\"SELECT id, name, price FROM products WHERE id > ? ORDER BY id LIMIT ?\",\n                          (after, limit + 1)).fetchall()\n    items = [dict(row) for row in rows[:limit]]\n    return {\"items\": items, \"next\": items[-1][\"id\"] if len(rows) > limit else None}\n\ndef find_order(db, number, user):\n    row = db.execute(\"SELECT id, total, status FROM orders WHERE id = ? AND owner = ?\",\n                     (number, user)).fetchone()\n    if row is None:\n        raise Problem(404, \"not-found\", \"Заказ не найден\")\n    return dict(row)\n\n@app.get(\"/v1/orders/{number}\", response_model=Order, tags=[\"Заказы\"])\ndef show_order(number: int, user: str = Depends(current_user)):\n    with transaction() as db:\n        return find_order(db, number, user)\n\n@app.post(\"/v1/orders\", status_code=201, response_model=Order, tags=[\"Заказы\"])\ndef create_order(data: NewOrder, response: Response, user: str = Depends(current_user)):\n    with transaction() as db:\n        total = 0\n        number = db.execute(\"INSERT INTO orders (owner, total) VALUES (?, 0)\", (user,)).lastrowid\n        for item in data.items:\n            row = db.execute(\n                \"UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ? RETURNING price\",\n                (item.quantity, item.product_id, item.quantity)).fetchone()\n            if row is None:\n                raise Problem(409, \"out-of-stock\", \"Товара не хватает\", product_id=item.product_id)\n            total += row[\"price\"] * item.quantity\n            db.execute(\"INSERT INTO order_items VALUES (?, ?, ?, ?)\",\n                       (number, item.product_id, item.quantity, row[\"price\"]))\n        db.execute(\"UPDATE orders SET total = ? WHERE id = ?\", (total, number))\n    response.headers[\"Location\"] = f\"/v1/orders/{number}\"\n    return {\"id\": number, \"total\": total, \"status\": \"new\"}\n```\nПокупатель присылает только номера и количество. Цену и сумму считает сервер, а `extra=\"forbid\"` отклонит попытку прислать свою.\n\nПроверка остатка и списание — **один** запрос `UPDATE … WHERE stock >= ?`. Если сначала прочитать остаток, а потом записать, между ними успеет вклиниться другой покупатель. Слово `RETURNING` возвращает значение из изменённой строки. Если строка не вернулась, товара нет или не хватило.\n\n## Идемпотентный платёж\nДобавим в конец `main.py` самое ответственное место. Сам по себе этот кусок не запускается, ему нужны `app` и функции выше:\n```python\n# продолжение main.py\n@app.post(\"/v1/orders/{number}/payments\", status_code=201, response_model=Payment,\n          tags=[\"Оплата\"], responses={409: {\"description\": \"Заказ уже оплачен\"}})\ndef pay(number: int, user: str = Depends(current_user),\n        idempotency_key: str = Header(min_length=8, max_length=100)):\n    with transaction() as db:\n        order = find_order(db, number, user)\n        db.execute(\"INSERT OR IGNORE INTO keys VALUES (?, ?, ?)\", (user, idempotency_key, number))\n        used_for = db.execute(\"SELECT order_id FROM keys WHERE owner = ? AND key = ?\",\n                              (user, idempotency_key)).fetchone()[\"order_id\"]\n        if used_for != number:\n            raise Problem(422, \"key-reused\", \"Ключ уже использован для другого заказа\")\n        saved = db.execute(\"SELECT id, url FROM payments WHERE order_id = ?\", (number,)).fetchone()\n        if order[\"status\"] != \"new\":\n            raise Problem(409, \"not-payable\", \"Заказ уже оплачен\")\n        if saved:\n            return dict(saved)\n    try:\n        payment = bank.create_payment(number, order[\"total\"])\n    except httpx.HTTPError:\n        raise Problem(503, \"bank-unavailable\", \"Банк не отвечает, повторите позже\") from None\n    with transaction() as db:\n        db.execute(\"INSERT OR IGNORE INTO payments VALUES (?, ?, ?)\",\n                   (payment[\"id\"], number, payment[\"url\"]))\n    return payment\n```\nБанк вызывается **между** транзакциями, а не внутри. Он может отвечать десять секунд, и всё это время база была бы закрыта для остальных.\n\nПосмотрим, что будет при сбоях:\n- Клиент не дождался ответа и повторил. Платёж уже записан, вернётся он же.\n- Сервер упал после ответа банка, но до записи. При повторе банк узнает ключ `order-1058` и вернёт тот же платёж.\n- Два запроса пришли одновременно. Оба позовут банк, оба получат один платёж, вторую запись отбросит `INSERT OR IGNORE`.\n\nПоэтому здесь не нужен ответ «запрос ещё выполняется». Он понадобился бы, если бы у банка не было своих ключей.\n\n## Вебхук банка\nПоследний кусок того же файла:\n```python\n# продолжение main.py\nasync def raw_body(request: Request):\n    return await request.body()\n\n@app.post(\"/v1/webhooks/bank\", status_code=204, tags=[\"Вебхуки\"])\ndef bank_webhook(body: bytes = Depends(raw_body), bank_signature: str = Header(\"\")):\n    if not bank.verify(bank_signature, body):\n        raise Problem(401, \"bad-signature\", \"Подпись неверна\")\n    event = json.loads(body)\n    with transaction() as db:\n        try:\n            db.execute(\"INSERT INTO events VALUES (?)\", (event[\"id\"],))\n        except sqlite3.IntegrityError:\n            return                                          # повтор\n        if event[\"type\"] != \"payment.paid\":\n            return                                          # другие события не нужны\n        order = db.execute(\"\"\"SELECT o.id, o.total FROM orders o JOIN payments p\n                              ON p.order_id = o.id WHERE p.id = ?\"\"\",\n                           (event[\"data\"][\"payment_id\"],)).fetchone()\n        if order is None:\n            raise Problem(404, \"unknown-payment\", \"Платёж неизвестен\")\n        status = \"paid\" if event[\"data\"][\"amount\"] == order[\"total\"] else \"review\"\n        db.execute(\"UPDATE orders SET status = ? WHERE id = ? AND status = 'new'\",\n                   (status, order[\"id\"]))\n```\nТело берётся байтами до всякого разбора: подпись считали именно от них.\n\nНа неизвестный платёж ответ — `404`, и это не ошибка в логике. Банк может прислать событие раньше, чем мы успели записать платёж. Получив `404`, он повторит доставку через минуту. Номер события при этом не сохранится: исключение откатит транзакцию. Если бы сохранился, повтор посчитали бы обработанным, и оплата пропала бы.\n\nСумма не совпала — заказ получает состояние `review`, и с ним разбирается человек.\n\n## Тесты: обещания, которые проверяет компьютер\nНастоящий банк в тестах не нужен. Функцию `create_payment` заменяют поддельной, а вебхук подписывают сами:\n```python\n# файл test_api.py\nimport json\nimport time\n\nimport httpx\nimport pytest\nfrom fastapi.testclient import TestClient\n\nimport bank\nimport db\nfrom main import app\n\nANNA = {\"Authorization\": \"Bearer t-anna\"}\nOLEG = {\"Authorization\": \"Bearer t-oleg\"}\n\n@pytest.fixture\ndef client(tmp_path, monkeypatch):\n    monkeypatch.setenv(\"SHOP_DB\", str(tmp_path / \"test.db\"))\n    monkeypatch.setenv(\"SHOP_TOKENS\", \"anna:t-anna,oleg:t-oleg\")\n    monkeypatch.setenv(\"BANK_SECRET\", \"test-secret\")\n    monkeypatch.setattr(bank, \"create_payment\", lambda number, amount: {\n        \"id\": f\"pay_{number}\", \"url\": f\"https://pay.example.com/{number}\"})\n    with db.transaction() as base:\n        for command in db.SCHEMA.split(\";\"):\n            base.execute(command)\n        base.execute(\"INSERT INTO products VALUES (1, 'Чай', 500, 3)\")\n    return TestClient(app)\n\ndef order(client, quantity=2):\n    return client.post(\"/v1/orders\", headers=ANNA,\n                       json={\"items\": [{\"product_id\": 1, \"quantity\": quantity}]})\n\ndef pay(client, key=\"key-00001\", number=1):\n    return client.post(f\"/v1/orders/{number}/payments\", headers={**ANNA, \"Idempotency-Key\": key})\n\ndef send(client, event_id=\"evt_1\", amount=1000, signature=None):\n    body = json.dumps({\"id\": event_id, \"type\": \"payment.paid\",\n                       \"data\": {\"payment_id\": \"pay_1\", \"amount\": amount}}).encode()\n    now = int(time.time())\n    header = signature or f\"t={now},v1={bank.sign(body, now)}\"\n    return client.post(\"/v1/webhooks/bank\", content=body, headers={\"Bank-Signature\": header})\n\ndef status(client):\n    return client.get(\"/v1/orders/1\", headers=ANNA).json()[\"status\"]\n\ndef test_paid_order(client):\n    assert order(client).json() == {\"id\": 1, \"total\": 1000, \"status\": \"new\"}\n    assert pay(client).json()[\"id\"] == \"pay_1\"\n    assert send(client).status_code == 204\n    assert send(client).status_code == 204                  # повтор события\n    assert status(client) == \"paid\"\n    assert pay(client).status_code == 409\n\ndef test_no_oversell(client):\n    assert order(client, 2).status_code == 201\n    answer = order(client, 2)\n    assert (answer.status_code, answer.json()[\"type\"]) == (409, \"/errors/out-of-stock\")\n    assert order(client, 1).status_code == 201              # отказ ничего не испортил\n\ndef test_stranger_sees_nothing(client):\n    order(client)\n    assert client.get(\"/v1/orders/1\", headers=OLEG).status_code == 404\n    assert client.get(\"/v1/orders/1\").status_code == 401\n\ndef test_bank_is_down(client, monkeypatch):\n    order(client)\n    good = bank.create_payment\n    def down(number, amount):\n        raise httpx.ConnectTimeout(\"нет связи\")\n    monkeypatch.setattr(bank, \"create_payment\", down)\n    assert pay(client).status_code == 503\n    monkeypatch.setattr(bank, \"create_payment\", good)\n    assert pay(client).status_code == 201                   # тот же ключ работает дальше\n\n@pytest.mark.parametrize(\"signature\", [\"t=1,v1=00\", \"garbage\", \"v1=00\"])\ndef test_fake_webhook(client, signature):\n    order(client)\n    pay(client)\n    assert send(client, signature=signature).status_code == 401\n    assert status(client) == \"new\"\n\ndef test_early_and_wrong_webhook(client):\n    order(client)\n    assert send(client).status_code == 404                  # платежа ещё нет\n    pay(client)\n    assert send(client, amount=1).status_code == 204        # то же событие пришло снова\n    assert status(client) == \"review\"\n```\nЗапуск командой `pytest -q` должен показать `8 passed`. Найдите в тестах каждое обещание из начала урока. Потом испортьте код: замените в `find_order` условие `AND owner = ?` на `OR owner = ?` и посмотрите, какой тест упадёт. Тест, который не падает ни от какой поломки, ничего не проверяет.\n\n## Документация\nFastAPI сам строит описание OpenAPI и страницу `/docs`. Но он знает только то, что записано в коде. Имена операций, коды ошибок и примеры дописывают руками, как `responses` у оплаты. Рядом кладут короткую страницу для человека, который видит ваш API впервые:\n- как получить токен и сделать первый запрос, с готовой командой;\n- путь покупки целиком: заказ, оплата, ожидание;\n- таблица ошибок: `type`, причина, что делать клиенту;\n- вебхук: состав заголовка, пример тела, правила повтора;\n- журнал изменений с датами.\n\n```bash\nexport SHOP_TOKENS=\"anna:t-anna\" BANK_TOKEN=test BANK_SECRET=test\npython -c \"import db; db.sqlite3.connect('shop.db').executescript(db.SCHEMA + \\\"INSERT INTO products VALUES (1, 'Чай', 500, 3)\\\")\"\nuvicorn main:app --reload\n# в другом окне терминала\ncurl -i http://127.0.0.1:8000/v1/products\n```\nКоманды из документации выполните сами на чистой папке. Это самый честный её тест.\n\n## Что дальше\nПроект работает, но до настоящего магазина ему не хватает нескольких вещей. Каждая — хорошее упражнение:\n- **Отмена и срок.** Сейчас неоплаченный заказ держит товар вечно. Нужна отмена и возврат товара на склад через 15 минут.\n- **Повтор заказа.** У `POST /v1/orders` тоже нужен ключ идемпотентности.\n- **Сверка.** Раз в сутки сравнивать платежи с банком.\n- **Лимиты и журнал.** Ограничить частоту, записывать отказы и смену состояний.\n- **Токены.** Вместо строки из переменной — настоящий вход с коротким сроком.\n- **Сервер.** HTTPS, несколько процессов, резервная копия базы, секреты в хранилище.\n\nОпоздавшая оплата — любимый вопрос на собеседовании: «Заказ отменён, товар вернулся, и тут банк присылает `payment.paid`. Что делать?» В нашем коде такой заказ не станет оплаченным, ведь условие требует `status = 'new'`. Но деньги взяты, поэтому надо вернуть их и записать случай для человека.\n\n## Итоги\n- Сначала обещания и контракт, потом код, и каждое обещание — тест.\n- Инварианты держит база: `CHECK`, `UNIQUE`, транзакции, одно условие в `UPDATE`.\n- Чужой сервис вызывают вне транзакции и с постоянным ключом на заказ.\n- Вебхук: байты, подпись, номер события и изменения в одной транзакции.\n- Ошибки одного вида, а ответ `404` на ранний вебхук помогает не потерять оплату.\n- Документацию проверяют, выполняя её команды.",
  "tasks": [
   {
    "q": "Опишите в OpenAPI операцию оплаты заказа.\n\nЧто нужно написать:\nФрагмент YAML с ключом «paths». Путь /orders/{order_id}/payments, метод POST. Параметры: order_id в пути, обязательный, целое число; Idempotency-Key в заголовке, обязательный, строка. Ответы 201, 409 и 422, у каждого есть «description» с любым текстом.",
    "lang": "yaml",
    "starter": "paths:\n  /orders/{order_id}/payments:",
    "solution": "paths:\n  /orders/{order_id}/payments:\n    post:\n      summary: Начать оплату заказа\n      parameters:\n        - name: order_id\n          in: path\n          required: true\n          schema:\n            type: integer\n        - name: Idempotency-Key\n          in: header\n          required: true\n          schema:\n            type: string\n      responses:\n        \"201\":\n          description: Ссылка на оплату\n        \"409\":\n          description: Заказ уже оплачен\n        \"422\":\n          description: Ключ использован для другого заказа",
    "method": "Тела запроса здесь нет: сумму знает сервер, и просить её у клиента опасно. Ключ обязателен, поэтому забыть его клиент не сможет. Ответы 409 и 422 описаны отдельно: в первом случае повторять бесполезно, во втором нужен новый ключ.",
    "tests": [
     {
      "check": "(p => p.some(x => x.name === \"order_id\" && x.in === \"path\" && x.required === true && x.schema.type === \"integer\"))(y.paths[\"/orders/{order_id}/payments\"].post.parameters)",
      "label": "Операция POST и параметр пути"
     },
     {
      "check": "y.paths[\"/orders/{order_id}/payments\"].post.parameters.some(x => /^idempotency-key$/i.test(x.name) && x.in === \"header\" && x.required === true && x.schema.type === \"string\")",
      "label": "Обязательный заголовок Idempotency-Key"
     },
     {
      "check": "(r => [201, 409, 422].every(c => r[c] && typeof r[c].description === \"string\" && r[c].description.trim()))(y.paths[\"/orders/{order_id}/payments\"].post.responses)",
      "label": "Ответы 201, 409 и 422 с описанием"
     }
    ]
   },
   {
    "q": "Оформите заказы со склада. Заказ выполняется целиком или не выполняется совсем.\n\nВходные данные:\nПервая строка — объект JSON: номер товара и список из цены и остатка. Вторая — целое число n (от 1 до 20). Далее n строк — заказы: «товар:количество» через пробел; один товар может встретиться в заказе несколько раз.\n\nВыходные данные:\nДля каждого заказа: «201 сумма» или «409 товар», где товар — первый по порядку строки, которого нет в каталоге или которого не хватило с учётом предыдущих частей этого заказа. Последняя строка — остатки «товар=остаток» через пробел в порядке каталога.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ncatalog = json.loads(input())\nstock = {number: left for number, (price, left) in catalog.items()}\nfor _ in range(int(input())):\n    draft = dict(stock)\n    total = 0\n    for part in input().split():\n        number, quantity = part.split(\":\")\n        quantity = int(quantity)\n        if draft.get(number, 0) < quantity:\n            print(409, number)\n            break\n        draft[number] -= quantity\n        total += catalog[number][0] * quantity\n    else:\n        stock = draft\n        print(201, total)\nprint(*(f\"{number}={left}\" for number, left in stock.items()))",
    "method": "Списание идёт в черновик, а склад заменяется только после успеха всего заказа. Это маленькая транзакция: при отказе черновик выбрасывают. Остаток черновика уменьшается сразу, поэтому товар, указанный дважды, не продадут сверх наличия.",
    "tests": [
     {
      "input": "{\"1\": [500, 3], \"2\": [200, 1]}\n3\n1:2 2:1\n1:1 2:1\n1:1",
      "expected": "201 1200\n409 2\n201 500\n1=0 2=0"
     },
     {
      "input": "{\"1\": [500, 3]}\n2\n1:2 1:2\n1:3",
      "expected": "409 1\n201 1500\n1=0"
     },
     {
      "input": "{\"7\": [10, 5]}\n2\n9:1\n7:5",
      "expected": "409 9\n201 50\n7=0"
     }
    ]
   },
   {
    "q": "Проведите заказ по состояниям. Запрещённые переходы заказ не меняют.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк «заказ событие». Новый заказ появляется событием create. Остальные события: pay (из new в paid), ship (из paid в sent), cancel (из new в cancelled), refund (из paid или cancelled_paid в refunded). Если pay пришёл в состоянии cancelled, заказ переходит в cancelled_paid: деньги взяты, а товара уже нет.\n\nВыходные данные:\nДля каждого события строка: новое состояние или «нельзя: событие в СОСТОЯНИЕ». Для неизвестного заказа — «нет заказа». Повторный create — «нельзя». Последняя строка — «вернуть деньги: » и номера заказов в состоянии cancelled_paid в порядке создания через пробел, или «вернуть деньги: -».",
    "lang": "python",
    "starter": "",
    "solution": "MOVES = {(\"new\", \"pay\"): \"paid\", (\"paid\", \"ship\"): \"sent\", (\"new\", \"cancel\"): \"cancelled\",\n         (\"paid\", \"refund\"): \"refunded\", (\"cancelled_paid\", \"refund\"): \"refunded\",\n         (\"cancelled\", \"pay\"): \"cancelled_paid\"}\norders = {}\nfor _ in range(int(input())):\n    number, event = input().split()\n    if event == \"create\" and number not in orders:\n        orders[number] = \"new\"\n        print(\"new\")\n    elif number not in orders:\n        print(\"нет заказа\")\n    elif (orders[number], event) in MOVES:\n        orders[number] = MOVES[orders[number], event]\n        print(orders[number])\n    else:\n        print(f\"нельзя: {event} в {orders[number]}\")\nwaiting = [number for number, state in orders.items() if state == \"cancelled_paid\"]\nprint(\"вернуть деньги:\", \" \".join(waiting) or \"-\")",
    "method": "Правила лежат в словаре, и всё, чего в нём нет, запрещено само собой. Опоздавшую оплату нельзя отбросить: деньги покупателя у банка. Отдельное состояние cancelled_paid не даст о них забыть. Повторный create выводит «нельзя: create в …» той же веткой, что и другие запреты.",
    "tests": [
     {
      "input": "6\n1 create\n1 pay\n1 ship\n1 cancel\n2 pay\n1 create",
      "expected": "new\npaid\nsent\nнельзя: cancel в sent\nнет заказа\nнельзя: create в sent\nвернуть деньги: -"
     },
     {
      "input": "6\n5 create\n5 cancel\n5 pay\n6 create\n6 cancel\n6 pay",
      "expected": "new\ncancelled\ncancelled_paid\nnew\ncancelled\ncancelled_paid\nвернуть деньги: 5 6"
     },
     {
      "input": "5\n9 create\n9 cancel\n9 pay\n9 refund\n9 refund",
      "expected": "new\ncancelled\ncancelled_paid\nrefunded\nнельзя: refund в refunded\nвернуть деньги: -"
     }
    ]
   },
   {
    "q": "Напишите проверку базы магазина: найдите заказы, у которых сумма не совпадает с товарами внутри.\n\nТаблицы:\norders — заказы: id, total (сумма), status.\norder_items — товары в заказах: order_id, product_id, quantity (количество), price (цена за штуку).\n\nВыходные данные:\nСтолбцы: id заказа, total и сумма quantity * price по его товарам (0, если товаров нет). Только заказы, где эти суммы различаются. Порядок — по id.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT o.id, o.total, COALESCE(SUM(i.quantity * i.price), 0) AS real_total\nFROM orders o\nLEFT JOIN order_items i ON i.order_id = o.id\nGROUP BY o.id, o.total\nHAVING o.total <> COALESCE(SUM(i.quantity * i.price), 0)\nORDER BY o.id;",
    "method": "Нужен LEFT JOIN: обычный JOIN потерял бы заказ без единого товара, а это самая подозрительная запись. Для него SUM даёт NULL, и COALESCE превращает его в ноль. Такой запрос запускают каждую ночь: пустой ответ значит, что всё в порядке.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INTEGER, total INTEGER, status TEXT);\nCREATE TABLE order_items (order_id INTEGER, product_id INTEGER, quantity INTEGER, price INTEGER);\nINSERT INTO orders VALUES (1, 1000, 'paid'), (2, 700, 'new'), (3, 50, 'new');\nINSERT INTO order_items VALUES (1, 1, 2, 500), (2, 1, 1, 500), (2, 2, 1, 100);",
      "expected": "2|700|600\n3|50|0"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER, total INTEGER, status TEXT);\nCREATE TABLE order_items (order_id INTEGER, product_id INTEGER, quantity INTEGER, price INTEGER);\nINSERT INTO orders VALUES (1, 0, 'new'), (2, 300, 'paid');\nINSERT INTO order_items VALUES (2, 5, 4, 100);",
      "expected": "2|300|400"
     },
     {
      "setup": "CREATE TABLE orders (id INTEGER, total INTEGER, status TEXT);\nCREATE TABLE order_items (order_id INTEGER, product_id INTEGER, quantity INTEGER, price INTEGER);\nINSERT INTO orders VALUES (10, 90, 'new'), (9, 90, 'new'), (8, 90, 'new');\nINSERT INTO order_items VALUES (8, 1, 3, 30), (9, 1, 1, 30), (10, 1, 2, 30);",
      "expected": "9|90|30\n10|90|60"
     }
    ]
   },
   {
    "q": "Смоделируйте оплату при плохой связи с банком и посчитайте, сколько раз списаны деньги.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30). Далее n строк «ключ заказ связь»: ключ идемпотентности клиента, номер заказа и исход обращения к банку — ok, before (запрос не дошёл до банка) или after (банк создал платёж, но ответ потерялся).\n\nВыходные данные:\nДля каждого запроса по правилам урока: «422» — ключ уже использован с другим заказом; «201 платёж» — платёж по заказу у магазина записан или банк только что ответил; «503» — ответа от банка нет. Банк нумерует платежи p1, p2 и так далее, но на заказ создаёт только один и при повторе возвращает его же. Если платёж у магазина уже записан, банк не вызывается. Последняя строка — «платежей в банке K».",
    "lang": "python",
    "starter": "",
    "solution": "keys = {}\nsaved = {}\nbank = {}\nfor _ in range(int(input())):\n    key, order, network = input().split()\n    if keys.setdefault(key, order) != order:\n        print(422)\n        continue\n    if order not in saved:\n        if network != \"before\":\n            bank.setdefault(order, f\"p{len(bank) + 1}\")\n        if network != \"ok\":\n            print(503)\n            continue\n        saved[order] = bank[order]\n    print(201, saved[order])\nprint(\"платежей в банке\", len(bank))",
    "method": "Ключей два, и защищают они разное. Ключ клиента ловит его собственную путаницу с заказами. А от второго списания после потерянного ответа спасает постоянный ключ на стороне банка: в коде это setdefault по номеру заказа. Исход after — причина, по которой 503 не значит «деньги не взяты».",
    "tests": [
     {
      "input": "4\nk1 10 after\nk1 10 ok\nk2 10 before\nk1 11 ok",
      "expected": "503\n201 p1\n201 p1\n422\nплатежей в банке 1"
     },
     {
      "input": "3\na 1 before\nb 2 ok\na 1 ok",
      "expected": "503\n201 p1\n201 p2\nплатежей в банке 2"
     },
     {
      "input": "2\nx 5 after\ny 5 after",
      "expected": "503\n503\nплатежей в банке 1"
     }
    ]
   },
   {
    "q": "Обработайте вебхуки банка по правилам проекта.\n\nВходные данные:\nПервая строка — секрет. Вторая — объект JSON: номер платежа и список из номера заказа и его суммы. Третья — целое число n (от 1 до 20). Далее n строк «время сейчас подпись тело»: время из подписи и текущее время в секундах, подпись и JSON до конца строки. Подпись — HMAC-SHA256 от «время.тело», шестнадцатеричная. В теле поля id, type и data с payment_id и amount.\n\nВыходные данные:\nДля каждой доставки: «401» — подпись неверна или времена различаются больше чем на 300 секунд; «204 повтор» — событие с таким номером уже принято; «204 пропущено» — type не равен payment.paid; «404» — платежа нет (номер события не запоминается); «204 N paid» или «204 N review», где N — номер заказа, а review значит, что сумма не та; если заказ уже получил состояние раньше — «204 N без изменений».",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport hmac\nimport json\n\nsecret = input().encode()\npayments = json.loads(input())\nevents = set()\nstatus = {}\nfor _ in range(int(input())):\n    moment, now, signature, body = input().split(\" \", 3)\n    good = hmac.new(secret, f\"{moment}.{body}\".encode(), hashlib.sha256).hexdigest()\n    fits = hmac.compare_digest(good.encode(), signature.encode())\n    if not fits or abs(int(now) - int(moment)) > 300:\n        print(401)\n        continue\n    event = json.loads(body)\n    if event[\"id\"] in events:\n        print(204, \"повтор\")\n    elif event[\"type\"] != \"payment.paid\":\n        events.add(event[\"id\"])\n        print(204, \"пропущено\")\n    elif event[\"data\"][\"payment_id\"] not in payments:\n        print(404)\n    else:\n        events.add(event[\"id\"])\n        order, total = payments[event[\"data\"][\"payment_id\"]]\n        if order in status:\n            print(204, order, \"без изменений\")\n        else:\n            status[order] = \"paid\" if event[\"data\"][\"amount\"] == total else \"review\"\n            print(204, order, status[order])",
    "method": "Главная тонкость — ветка 404: номер события в ней не запоминают. Иначе банк пришлёт событие повторно, а программа сочтёт его обработанным, и оплаченный заказ так и останется новым. В проекте за этим следит откат транзакции.",
    "tests": [
     {
      "input": "test-secret\n{\"p1\": [10, 500], \"p2\": [11, 900]}\n4\n1000 1005 04fbb9c839a5a087193b9ff9904d88ae6dec3571e0ba1e29fc03b62a23facffc {\"id\": \"e1\", \"type\": \"payment.paid\", \"data\": {\"payment_id\": \"p1\", \"amount\": 500}}\n1000 1200 04fbb9c839a5a087193b9ff9904d88ae6dec3571e0ba1e29fc03b62a23facffc {\"id\": \"e1\", \"type\": \"payment.paid\", \"data\": {\"payment_id\": \"p1\", \"amount\": 500}}\n1000 1000 00ff {\"id\": \"e2\", \"type\": \"payment.paid\", \"data\": {\"payment_id\": \"p2\", \"amount\": 900}}\n1000 1000 f0f36e023b1e0b471b557f4c66bdb670a1180a3046586bcc7e24ed3fdcd24b17 {\"id\": \"e2\", \"type\": \"payment.paid\", \"data\": {\"payment_id\": \"p2\", \"amount\": 1}}",
      "expected": "204 10 paid\n204 повтор\n401\n204 11 review"
     },
     {
      "input": "test-secret\n{\"p1\": [10, 500]}\n3\n1000 1000 1bb82f7e12fd131114138c658bd343c1a1bc50afd792d74399d01c2490e3dec9 {\"id\": \"e3\", \"type\": \"payment.paid\", \"data\": {\"payment_id\": \"p9\", \"amount\": 5}}\n1000 1100 1bb82f7e12fd131114138c658bd343c1a1bc50afd792d74399d01c2490e3dec9 {\"id\": \"e3\", \"type\": \"payment.paid\", \"data\": {\"payment_id\": \"p9\", \"amount\": 5}}\n1000 1301 04fbb9c839a5a087193b9ff9904d88ae6dec3571e0ba1e29fc03b62a23facffc {\"id\": \"e1\", \"type\": \"payment.paid\", \"data\": {\"payment_id\": \"p1\", \"amount\": 500}}",
      "expected": "404\n404\n401"
     },
     {
      "input": "test-secret\n{\"p1\": [10, 500]}\n3\n1000 1300 04fbb9c839a5a087193b9ff9904d88ae6dec3571e0ba1e29fc03b62a23facffc {\"id\": \"e1\", \"type\": \"payment.paid\", \"data\": {\"payment_id\": \"p1\", \"amount\": 500}}\n1000 1300 a1b48e4b3c6eaea7b4c3c2f5be489c067cfa5b7e9054bce001ac4b68a2239c63 {\"id\": \"e4\", \"type\": \"payment.failed\", \"data\": {\"payment_id\": \"p1\", \"amount\": 500}}\n1000 1300 7195486a702eefec2ef8ff165573d1f25a18f26f78fa22cea0e9b035e109bf6c {\"id\": \"e5\", \"type\": \"payment.paid\", \"data\": {\"payment_id\": \"p1\", \"amount\": 500}}",
      "expected": "204 10 paid\n204 пропущено\n204 10 без изменений"
     }
    ]
   },
   {
    "q": "Освободите товар по истёкшим заказам. Неоплаченный заказ держит товар ровно 15 минут: в минуту «создание плюс 15» он уже отменён.\n\nВходные данные:\nПервая строка — остаток товара на складе. Вторая — целое число n (от 1 до 50). Далее n строк «минута действие заказ количество» по возрастанию минут; количество есть только у order. Действия: order — создать заказ, pay — пришла оплата. Номера заказов не повторяются.\n\nВыходные данные:\nПеред каждым действием истёкшие заказы отменяются и возвращают товар. Для order: «принят» или «нет товара» (такой заказ не создаётся). Для pay: «оплачен», «возврат денег», если заказ уже отменён, или «нет заказа», если он не был создан. Повторных оплат нет. Последняя строка — «остаток R» сразу после последнего действия.",
    "lang": "python",
    "starter": "",
    "solution": "stock = int(input())\nwaiting = {}\ncancelled = set()\nfor _ in range(int(input())):\n    minute, action, order, *rest = input().split()\n    minute = int(minute)\n    for number, (created, quantity) in list(waiting.items()):\n        if minute >= created + 15:\n            stock += quantity\n            cancelled.add(number)\n            del waiting[number]\n    if action == \"order\":\n        quantity = int(rest[0])\n        if quantity > stock:\n            print(\"нет товара\")\n        else:\n            stock -= quantity\n            waiting[order] = (minute, quantity)\n            print(\"принят\")\n    elif order in waiting:\n        del waiting[order]\n        print(\"оплачен\")\n    else:\n        print(\"возврат денег\" if order in cancelled else \"нет заказа\")\nprint(\"остаток\", stock)",
    "method": "Отдельный будильник не нужен: истёкшие заказы убирают перед каждым действием. Список list(...) обязателен, потому что словарь нельзя менять во время обхода. Оплаченный заказ исчезает из ожидающих, и его товар на склад уже не вернётся.",
    "tests": [
     {
      "input": "5\n5\n0 order a 4\n10 order b 2\n15 order c 2\n16 pay a\n20 pay c",
      "expected": "принят\nнет товара\nпринят\nвозврат денег\nоплачен\nостаток 3"
     },
     {
      "input": "2\n4\n0 order a 2\n14 pay a\n40 order b 1\n41 pay z",
      "expected": "принят\nоплачен\nнет товара\nнет заказа\nостаток 0"
     },
     {
      "input": "3\n2\n0 order a 1\n100 order b 3",
      "expected": "принят\nпринят\nостаток 0"
     }
    ]
   },
   {
    "q": "Напишите для документации команду, которая начинает оплату заказа 1058.\n\nЧто нужно написать:\nОдну команду curl, которая отправляет POST на http://127.0.0.1:8000/v1/orders/1058/payments и показывает заголовки ответа вместе с телом (ключ -i). Токен взять из переменной окружения SHOP_TOKEN и передать как Bearer. Ключ идемпотентности — pay-order-1058. Тела у запроса нет.",
    "lang": "bash",
    "starter": "curl http://127.0.0.1:8000/v1/orders/1058/payments",
    "solution": "curl -i -X POST http://127.0.0.1:8000/v1/orders/1058/payments \\\n  -H \"Authorization: Bearer $SHOP_TOKEN\" \\\n  -H \"Idempotency-Key: pay-order-1058\"",
    "method": "Данных в команде нет, поэтому curl сам бы отправил GET, и метод POST указан явно. Ключ -i покажет код 201 или 409: без него по одному телу трудно понять, что произошло. Токена в тексте команды нет, и документацию можно спокойно опубликовать.",
    "tests": [
     {
      "check": "cmds.length === 1 && cmd(\"curl\", c => c.words.some(w => /^(--url=)?(http:\\/\\/)?127\\.0\\.0\\.1:8000\\/v1\\/orders\\/1058\\/payments$/.test(w)) && (/(^| )(-[sSkLfiv]*X ?|--request[ =])POST\\b/.test(c.text) || /(^| )(-d|--data) /.test(c.text + \" \")) && c.words.some(w => /^-[sSkLfvX]*i[sSkLfvX]*$/.test(w) || w === \"--include\" || w === \"--show-headers\"))",
      "label": "POST на нужный адрес, заголовки ответа видны"
     },
     {
      "check": "cmd(\"curl\", c => c.words.some((w, i) => /^(-H|--header=)?\\s*authorization:\\s*Bearer \\$(SHOP_TOKEN|\\{SHOP_TOKEN\\})$/i.test(w) && (/^(-H|--header)/.test(w) || /^(-H|--header)$/.test(c.words[i - 1])))) && !/'[^'\"]*SHOP_TOKEN/.test(code)",
      "label": "Токен из переменной SHOP_TOKEN"
     },
     {
      "check": "cmd(\"curl\", c => c.words.some((w, i) => /^(-H|--header=)?\\s*idempotency-key:\\s*pay-order-1058$/i.test(w) && (/^(-H|--header)/.test(w) || /^(-H|--header)$/.test(c.words[i - 1]))))",
      "label": "Ключ идемпотентности"
     }
    ]
   },
   {
    "q": "Соберите маленькую модель всего API: заказ, просмотр, оплата и вебхук.\n\nВходные данные:\nПервая строка — цена товара и остаток. Вторая — целое число n (от 1 до 40). Далее n запросов, по одному в строке, кто — имя или «-» без входа:\n«POST /orders кто количество», «GET /orders/N кто», «POST /orders/N/payments кто», «POST /webhook событие N сумма» (подпись уже проверена).\n\nВыходные данные:\nДля каждого запроса одна строка.\nЗаказ: «401», «409 мало товара» или «201 N сумма» (номера с 1). Просмотр: «401», «404» (нет или чужой) или «200 сумма состояние». Оплата: «401», «404», «409 состояние», если состояние не new, или «201 pay_N». Вебхук: «204 повтор» для уже принятого события; «404», если оплату по заказу N не начинали (событие не запоминается); иначе «204», и заказ в состоянии new становится paid, если сумма верна, или review, если нет.",
    "lang": "python",
    "starter": "",
    "solution": "price, stock = map(int, input().split())\norders = []\nevents = set()\n\ndef find(number, user):\n    index = int(number) - 1\n    if 0 <= index < len(orders) and orders[index][\"owner\"] == user:\n        return orders[index]\n    return None\n\ndef handle(method, path, *rest):\n    global stock\n    if path == \"/webhook\":\n        event, number, amount = rest[0], int(rest[1]), int(rest[2])\n        if event in events:\n            return \"204 повтор\"\n        if not 1 <= number <= len(orders) or not orders[number - 1][\"started\"]:\n            return \"404\"\n        events.add(event)\n        order = orders[number - 1]\n        if order[\"status\"] == \"new\":\n            order[\"status\"] = \"paid\" if amount == order[\"total\"] else \"review\"\n        return \"204\"\n    user = rest[0]\n    if user == \"-\":\n        return \"401\"\n    if method == \"POST\" and path == \"/orders\":\n        quantity = int(rest[1])\n        if quantity > stock:\n            return \"409 мало товара\"\n        stock -= quantity\n        orders.append({\"owner\": user, \"total\": price * quantity, \"status\": \"new\", \"started\": False})\n        return f\"201 {len(orders)} {price * quantity}\"\n    parts = path.split(\"/\")\n    order = find(parts[2], user)\n    if order is None:\n        return \"404\"\n    if method == \"GET\":\n        return f\"200 {order['total']} {order['status']}\"\n    if order[\"status\"] != \"new\":\n        return f\"409 {order['status']}\"\n    order[\"started\"] = True\n    return f\"201 pay_{parts[2]}\"\n\nfor _ in range(int(input())):\n    print(handle(*input().split()))",
    "method": "Порядок проверок везде одинаковый: вход, существование и владелец, состояние, действие. Повторная оплата до прихода денег возвращает тот же pay_N, потому что номер платежа выводится из заказа. Владельца заказа проверяет одна функция find, и забыть об этом в новом запросе труднее.",
    "tests": [
     {
      "input": "500 3\n7\nPOST /orders anna 2\nGET /orders/1 oleg\nPOST /orders/1/payments anna\nPOST /orders/1/payments anna\nPOST /webhook e1 1 1000\nPOST /webhook e1 1 1000\nGET /orders/1 anna",
      "expected": "201 1 1000\n404\n201 pay_1\n201 pay_1\n204\n204 повтор\n200 1000 paid"
     },
     {
      "input": "100 1\n8\nPOST /orders - 1\nPOST /orders anna 2\nPOST /orders anna 1\nPOST /webhook e1 1 100\nPOST /orders/1/payments anna\nPOST /webhook e1 1 50\nGET /orders/1 anna\nPOST /orders/1/payments anna",
      "expected": "401\n409 мало товара\n201 1 100\n404\n201 pay_1\n204\n200 100 review\n409 review"
     },
     {
      "input": "10 10\n5\nGET /orders/1 anna\nPOST /orders/5/payments anna\nPOST /orders oleg 10\nGET /orders/1 oleg\nGET /orders/1 -",
      "expected": "404\n404\n201 1 100\n200 100 new\n401"
     }
    ]
   },
   {
    "q": "Соберите проект из урока у себя на компьютере и добавьте отмену заказа.\n\nЧто сделать:\nУстановите fastapi, uvicorn, httpx и pytest в виртуальное окружение. Создайте пять файлов из урока и добейтесь, чтобы все тесты прошли. Затем добавьте в main.py операцию POST /v1/orders/{number}/cancellation: свой новый заказ получает состояние cancelled, а товар возвращается на склад; чужой или несуществующий заказ даёт 404, а заказ в другом состоянии — 409. Напишите для неё два теста: отмена вернула товар, повторная отмена не вернула его второй раз.\n\nРезультат:\nКоманда pytest -q показывает 10 пройденных тестов и ни одной ошибки, а на странице /docs появилась новая операция.",
    "lang": "python",
    "starter": "",
    "check": false,
    "solution": "# добавка к main.py\n@app.post(\"/v1/orders/{number}/cancellation\", response_model=Order, tags=[\"Заказы\"])\ndef cancel_order(number: int, user: str = Depends(current_user)):\n    with transaction() as db:\n        order = find_order(db, number, user)\n        if order[\"status\"] != \"new\":\n            raise Problem(409, \"not-cancellable\", \"Этот заказ уже нельзя отменить\")\n        db.execute(\"UPDATE orders SET status = 'cancelled' WHERE id = ?\", (number,))\n        items = db.execute(\"SELECT product_id, quantity FROM order_items WHERE order_id = ?\",\n                           (number,)).fetchall()\n        for item in items:\n            db.execute(\"UPDATE products SET stock = stock + ? WHERE id = ?\",\n                       (item[\"quantity\"], item[\"product_id\"]))\n    return {**order, \"status\": \"cancelled\"}\n\n# добавка к test_api.py\ndef cancel(client):\n    return client.post(\"/v1/orders/1/cancellation\", headers=ANNA)\n\ndef test_cancel_returns_stock(client):\n    order(client, 3)\n    assert cancel(client).json()[\"status\"] == \"cancelled\"\n    assert order(client, 3).status_code == 201\n\ndef test_cancel_twice(client):\n    order(client, 3)\n    cancel(client)\n    assert cancel(client).status_code == 409\n    assert order(client, 4).status_code == 409",
    "method": "Состояние и склад меняются в одной транзакции: либо оба, либо ни одного. Повторная отмена получает 409 раньше, чем дойдёт до склада, поэтому товар вернётся один раз. Слово cancellation в адресе — существительное: мы создаём отмену, а не вызываем действие."
   }
  ],
  "quiz": [
   {
    "q": "Почему цена товара копируется в строку заказа?",
    "o": [
     "Чтобы покупатель мог прислать свою цену",
     "Иначе база данных не посчитает остаток",
     "Старый заказ не должен меняться вместе с ценой",
     "Чтобы не хранить таблицу с товарами"
    ],
    "a": 2,
    "e": "Покупатель согласился на цену в день заказа. Изменение каталога не должно переписывать прошлое."
   },
   {
    "q": "Зачем остаток проверяют прямо в условии UPDATE?",
    "o": [
     "Между чтением и записью не вклинится другой",
     "Такой запрос проще показать в документации",
     "Иначе нельзя узнать название товара",
     "Чтобы остаток мог стать отрицательным"
    ],
    "a": 0,
    "e": "Отдельные чтение и запись оставляют щель: два покупателя увидят последний товар и оба его купят."
   },
   {
    "q": "Почему банк вызывают вне транзакции?",
    "o": [
     "Внутри транзакции нельзя открыть сеть",
     "Долгий ответ не должен запирать базу",
     "Банк должен увидеть незаписанные данные",
     "Иначе ключ идемпотентности не сработает"
    ],
    "a": 1,
    "e": "Чужой сервис может отвечать секунды. Всё это время остальные покупатели ждали бы освобождения базы."
   },
   {
    "q": "Какой ключ идемпотентности магазин отправляет банку?",
    "o": [
     "Новый случайный при каждой попытке",
     "Текущее время с точностью до секунды",
     "Постоянный, построенный из номера заказа",
     "Токен покупателя из заголовка запроса"
    ],
    "a": 2,
    "e": "По одному и тому же ключу банк вернёт прежний платёж, даже если сервер магазина упал посередине."
   },
   {
    "q": "Магазин ответил покупателю 503 при оплате. Что известно о деньгах?",
    "o": [
     "Деньги точно не взяты, можно забыть",
     "Деньги точно взяты, заказ оплачен",
     "Ничего: платёж мог быть создан в банке",
     "Банк отменил платёж автоматически"
    ],
    "a": 2,
    "e": "Ответ мог потеряться уже после создания платежа. Поэтому повтор идёт с тем же ключом."
   },
   {
    "q": "Почему на вебхук о неизвестном платеже отвечают 404?",
    "o": [
     "Так банк удалит этот платёж у себя",
     "Так покупатель узнает об ошибке",
     "Банк повторит доставку, когда платёж запишут",
     "Чтобы банк сменил секрет для подписи"
    ],
    "a": 2,
    "e": "Событие могло обогнать запись платежа. Неуспешный код попросит банк прислать его ещё раз."
   },
   {
    "q": "Номер события и состояние заказа пишут в одной транзакции. Зачем?",
    "o": [
     "Иначе подпись вебхука не сойдётся",
     "Иначе сбой между ними потеряет оплату",
     "Чтобы вебхук работал без подписи",
     "Чтобы номер события стал короче"
    ],
    "a": 1,
    "e": "Если номер записан, а заказ не обновлён, повтор сочтут обработанным. Вместе они либо есть, либо нет."
   },
   {
    "q": "Что делать, если сумма в событии меньше суммы заказа?",
    "o": [
     "Отметить заказ оплаченным полностью",
     "Передать заказ на проверку человеку",
     "Ответить 401 и удалить заказ",
     "Исправить сумму заказа под событие"
    ],
    "a": 1,
    "e": "Подпись верна, значит, событие настоящее, но что-то не так. Автоматически такой заказ не выдают."
   },
   {
    "q": "Чем в тестах заменяют настоящий банк?",
    "o": [
     "Рабочим ключом с маленькой суммой",
     "Копией базы данных самого банка",
     "Ничем, оплату в тестах пропускают",
     "Поддельной функцией с готовым ответом"
    ],
    "a": 3,
    "e": "Поддельная функция работает быстро и без сети, а ещё умеет изображать сбои."
   },
   {
    "q": "Как проверить, что тест на доступ действительно полезен?",
    "o": [
     "Запустить его несколько раз подряд",
     "Сломать проверку и увидеть, что он упал",
     "Убедиться, что он работает быстро",
     "Дать ему длинное понятное название"
    ],
    "a": 1,
    "e": "Если тест проходит и при сломанном коде, он ничего не охраняет."
   }
  ]
 }
]);
