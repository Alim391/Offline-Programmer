addLessons("web", [
 {
  "id": "wb-4-4",
  "body": "## Когда обычного запроса мало\nВ HTTP разговор всегда начинает клиент: спросил — получил ответ. А что делать чату, где сообщение может прийти в любой момент? Сервер не может позвонить первым.\n\nСамый простой выход — спрашивать каждые две секунды: «есть новое?». Это называется **опрос** (polling). Он работает, но почти все ответы пустые, а новости приходят с опозданием. Чуть лучше **долгий опрос** (long polling): сервер не отвечает, пока новость не появится, а клиент после ответа сразу спрашивает снова.\n\nДля настоящей связи в реальном времени есть два готовых способа: WebSocket и Server-Sent Events. Ещё в этом уроке — GraphQL, другой способ спрашивать данные, и новые версии самого HTTP.\n\n## WebSockets: разговор в обе стороны\n**WebSocket** — это постоянное соединение, по которому и клиент, и сервер посылают сообщения когда захотят. Он подходит для чатов, игр, совместного редактирования.\n\nАдрес начинается с `ws://` или, с шифрованием, `wss://`. На сайте с HTTPS можно использовать только `wss://`.\n\n### Рукопожатие\nСоединение начинается как обычный запрос HTTP с просьбой сменить протокол:\n```text\nGET /chat HTTP/1.1\nHost: example.com\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\nSec-WebSocket-Version: 13\n\nHTTP/1.1 101 Switching Protocols\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=\n```\nПосле ответа `101` это уже не HTTP. Сервер доказывает, что понял просьбу: берёт ключ клиента, дописывает к нему постоянную строку из стандарта, считает SHA-1 и записывает в Base64:\n```python\nimport base64, hashlib\n\nMAGIC = \"258EAFA5-E914-47DA-95CA-C5AB0DC85B11\"\n\ndef accept(key):\n    return base64.b64encode(hashlib.sha1((key + MAGIC).encode()).digest()).decode()\n\nprint(accept(\"dGhlIHNhbXBsZSBub25jZQ==\"))      # s3pPLMBiTxaQ9kYGzzhZRbK+xOo=\n```\nЭто не защита и не пароль, а лишь проверка, что отвечает действительно сервер WebSocket, а не случайный кеш.\n\n### Кадры\nДальше идут **кадры** (frames). В отличие от голого TCP, границы сообщений здесь уже есть. Кадр начинается так:\n- первый байт: признак последнего куска и вид. Текст — `0x81`, двоичные данные — `0x82`, закрытие — `0x88`, ping — `0x89`, pong — `0x8A`;\n- второй байт: признак маски и длина. До 125 — сама длина; 126 значит «длина в следующих двух байтах», 127 — «в следующих восьми»;\n- от клиента к серверу — ещё четыре байта маски, и каждый байт данных сложен с ней операцией «исключающее или».\n\nОператор `^` в Python — то самое «исключающее или» (XOR). Он сравнивает биты двух чисел, и повтор с тем же числом возвращает исходное:\n```python\nmask = bytes([1, 2, 3, 4])\ndata = b\"hello\"\nhidden = bytes(b ^ mask[i % 4] for i, b in enumerate(data))\nprint(hidden.hex())                                            # 69676f686e\nprint(bytes(b ^ mask[i % 4] for i, b in enumerate(hidden)))    # b'hello'\n```\nМаска не скрывает данные: она передаётся рядом. Её придумали, чтобы старые прокси не приняли данные за запрос HTTP. Шифрует только `wss`.\n\nPing и pong — проверка, жив ли собеседник. Они же не дают посредникам закрыть «молчащее» соединение.\n\n### Сервер и клиент\nПисать кадры руками не нужно, есть библиотека `websockets` (`python -m pip install websockets`):\n```python\nimport asyncio\nfrom websockets.asyncio.client import connect\nfrom websockets.asyncio.server import broadcast, serve\n\nclients = set()\n\nasync def chat(ws):\n    clients.add(ws)\n    try:\n        async for message in ws:\n            broadcast(clients, message.upper())\n    finally:\n        clients.discard(ws)\n\nasync def main():\n    async with serve(chat, \"127.0.0.1\", 8765):\n        async with connect(\"ws://127.0.0.1:8765\") as first:\n            async with connect(\"ws://127.0.0.1:8765\") as second:\n                await first.send(\"hello\")\n                print(await first.recv(), await second.recv())      # HELLO HELLO\n\nasyncio.run(main())\n```\nЗдесь сервер и два клиента в одной программе, чтобы пример был целым. В настоящем сервере внутри `async with serve(...) as server` стоит `await server.serve_forever()`. В браузере клиент такой:\n```javascript\nconst ws = new WebSocket(\"wss://example.com/chat\");\nws.onopen = () => ws.send(\"hello\");\nws.onmessage = (event) => console.log(event.data);\nws.onclose = () => console.log(\"связь закрыта, нужно подключиться снова\");\n```\n\n### О чём помнить\n- Браузер **не** восстанавливает соединение сам. Повторяйте подключение с растущей паузой, как в уроке о повторах.\n- После обрыва сообщения теряются. Нумеруйте их и запрашивайте пропущенное.\n- Правила CORS на WebSocket не действуют: подключиться может страница любого сайта, и cookies уйдут вместе с запросом. Сервер обязан сам проверять `Origin` и права пользователя.\n- Если копий сервера несколько, участники чата окажутся на разных. Сообщения между копиями передают через Redis или очередь.\n- Nginx по умолчанию не пропускает `Upgrade`, эти заголовки добавляют в настройки вручную.\n\n## Server-Sent Events: поток от сервера\nЧасто нужна только одна сторона: сервер сообщает, клиент слушает. Лента новостей, курс валют, ход загрузки, ответ чат-бота по словам. Для этого есть **SSE** — обычный ответ HTTP, который не заканчивается.\n\nТип ответа — `text/event-stream`, внутри простой текст. События разделены **пустой строкой**:\n```text\nid: 41\nevent: price\ndata: {\"tea\": 120}\n\ndata: первая строка\ndata: вторая строка\n\n: это примечание, клиент его пропустит\nretry: 3000\n```\n- `data` — содержимое; несколько строк `data` соединяются переводом строки;\n- `event` — название события, по умолчанию `message`;\n- `id` — номер. После обрыва браузер сам подключится снова и пришлёт последний номер в заголовке `Last-Event-ID`, а сервер продолжит с нужного места;\n- `retry` — через сколько миллисекунд переподключаться;\n- строка с двоеточия — примечание. Его шлют изредка, чтобы соединение не закрыли.\n\nКлиент в браузере совсем короткий:\n```javascript\nconst source = new EventSource(\"/events\");\nsource.addEventListener(\"price\", (event) => console.log(event.lastEventId, event.data));\n```\nСервер на стандартной библиотеке:\n```python\nimport json, time\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\n\nclass Handler(BaseHTTPRequestHandler):\n    def do_GET(self):\n        self.send_response(200)\n        self.send_header(\"Content-Type\", \"text/event-stream\")\n        self.send_header(\"Cache-Control\", \"no-cache\")\n        self.end_headers()\n        start = int(self.headers.get(\"Last-Event-ID\", 0)) + 1\n        for number in range(start, 4):\n            data = json.dumps({\"tea\": 100 + number})\n            self.wfile.write(f\"id: {number}\\nevent: price\\ndata: {data}\\n\\n\".encode())\n            self.wfile.flush()\n            time.sleep(0.5)\n\nThreadingHTTPServer((\"127.0.0.1\", 8002), Handler).serve_forever()\n```\nПосмотреть поток можно через `curl`; флаг `-N` печатает данные сразу, не накапливая:\n```bash\ncurl -N -H 'Last-Event-ID: 2' http://127.0.0.1:8002/\n# id: 3\n# event: price\n# data: {\"tea\": 103}\n```\nОграничения: только текст, только от сервера, только запрос `GET`. Свои заголовки `EventSource` не отправляет, поэтому вход обычно держится на cookies. По HTTP/1.1 браузер открывает не больше шести соединений с одним сайтом, и несколько вкладок с SSE займут их все. В HTTP/2 этой беды нет.\n\n## GraphQL: клиент сам выбирает поля\nВ REST форму ответа задаёт сервер. Экрану нужны имя пользователя и названия его заказов, а приходится делать два запроса — к `/users/7` и `/users/7/orders` — и получать двадцать лишних полей.\n\nВ **GraphQL** есть один адрес, обычно `/graphql`, а клиент перечисляет в запросе ровно то, что ему нужно:\n```text\nquery {\n  user(id: 7) {\n    name\n    orders {\n      title\n    }\n  }\n}\n```\nОтвет повторяет форму запроса:\n```text\n{\"data\": {\"user\": {\"name\": \"Аня\", \"orders\": [{\"title\": \"Чай\"}]}}}\n```\nТри вида операций:\n- `query` — прочитать;\n- `mutation` — изменить;\n- `subscription` — получать обновления, обычно через WebSocket или SSE.\n\nНа сервере есть **схема**: какие бывают типы и поля. Восклицательный знак — поле не бывает пустым, квадратные скобки — список:\n```text\ntype User {\n  id: ID!\n  name: String!\n  orders: [Order!]!\n}\n```\nЗапрос отправляют методом `POST` в виде JSON. Значения передают отдельно, через **переменные**, а не вклеивают в текст — по той же причине, по какой в SQL нужны параметры:\n```python\nimport json\n\nquery = \"query ($id: ID!) { user(id: $id) { name } }\"\nprint(json.dumps({\"query\": query, \"variables\": {\"id\": 7}}))\n# {\"query\": \"query ($id: ID!) { user(id: $id) { name } }\", \"variables\": {\"id\": 7}}\n```\nИдея «отдать только выбранные поля» внутри проста:\n```python\ndef select(data, fields):\n    if isinstance(data, list):\n        return [select(item, fields) for item in data]\n    return {name: select(data[name], inner) if inner else data[name]\n            for name, inner in fields.items()}\n\nuser = {\"id\": 7, \"name\": \"Аня\", \"email\": \"a@example.com\",\n        \"orders\": [{\"id\": 1, \"title\": \"Чай\", \"price\": 120}]}\nprint(select(user, {\"name\": None, \"orders\": {\"title\": None}}))\n# {'name': 'Аня', 'orders': [{'title': 'Чай'}]}\n```\n\n### Чем за это платят\n- Ошибка может прийти с кодом `200`: смотрите поле `errors` в ответе, а не только код.\n- Обычный кеш по адресу не работает: адрес один, метод `POST`.\n- Легко получить **проблему N+1**: один запрос за списком из ста пользователей и ещё сто — за заказами каждого. Запросы к базе объединяют приёмом DataLoader.\n- Клиент способен прислать очень глубокий запрос и перегрузить сервер. Нужны пределы глубины и сложности.\n\nGraphQL хорош, когда клиентов много и всем нужны разные данные. Для небольшого API проще REST.\n\n## HTTP/2: много запросов в одном соединении\nМетоды, заголовки и коды в HTTP/2 те же. Изменился способ передачи.\n\nВ HTTP/1.1 по одному соединению ответы идут строго по очереди. Один медленный ответ задерживает остальные, поэтому браузер открывает до шести соединений сразу. HTTP/2 решает это иначе:\n- данные разбиты на двоичные **кадры**, и каждый кадр помечен номером **потока** (stream). Кадры разных ответов идут вперемешку по одному соединению — это **мультиплексирование**;\n- заголовки сжимаются: повторяющиеся не передаются заново;\n- имена заголовков пишутся маленькими буквами, а вместо первой строки запроса — поля `:method`, `:path`, `:scheme` и `:authority`.\n\nБраузеры используют HTTP/2 только вместе с HTTPS. О версии стороны договариваются прямо в рукопожатии TLS. Вашему приложению меняться не нужно: HTTP/2 обычно включают на обратном прокси. Проверить сайт можно так:\n```bash\ncurl -sI --http2 -o /dev/null -w '%{http_version}\\n' https://example.com/\n# 2\n```\nИз-за этого старые уловки — склеивать все скрипты в один файл или раздавать картинки с разных поддоменов — больше почти не нужны.\n\n## HTTP/3: то же поверх UDP\nУ HTTP/2 осталось слабое место — сам TCP. Он выдаёт байты строго по порядку. Потерялся один пакет — ждут **все** потоки, даже те, которых потеря не касается. Это называют блокировкой начала очереди (head-of-line blocking).\n\nHTTP/3 работает поверх протокола **QUIC**, а тот — поверх UDP. QUIC сам следит за потерями, но отдельно для каждого потока: потеря в картинке не задерживает стили. Кроме того:\n- рукопожатие соединения и шифрования объединено, начало быстрее;\n- шифрование обязательно;\n- соединение узнают по номеру, а не по адресу, поэтому при переходе с Wi-Fi на мобильную сеть оно не рвётся.\n\nБраузер узнаёт о поддержке из заголовка ответа, например `Alt-Svc: h3=\":443\"`, и дальше пробует HTTP/3. Если UDP закрыт фаерволом, он возвращается к HTTP/2. Поэтому серверу нужно открыть 443 и для TCP, и для UDP.\n\nБольше всего HTTP/3 помогает там, где пакеты теряются: в мобильной сети и на дальних расстояниях.\n\n## Что выбрать\n- Обычная страница или API — запрос и ответ, REST.\n- Сервер сообщает новости, клиент только слушает — SSE: проще и сам восстанавливает связь.\n- Пишут обе стороны и часто — WebSocket.\n- Обновления раз в несколько минут — обычный опрос, не усложняйте.\n- Много разных клиентов с разными экранами — подумайте о GraphQL.\n- HTTP/2 и HTTP/3 включают на прокси или CDN, на выбор выше они не влияют.\n\n> Начинайте с самого простого, что решает задачу. Постоянные соединения сложнее: их надо восстанавливать, считать и распределять между копиями сервера.\n\n## Итоги\n- WebSocket начинается с ответа `101` и даёт связь в обе стороны; переподключение пишете вы.\n- SSE — бесконечный ответ `text/event-stream`, браузер переподключается сам и шлёт `Last-Event-ID`.\n- В GraphQL клиент выбирает поля; ошибки ищут в `errors`, значения передают переменными.\n- HTTP/2 смешивает кадры многих потоков в одном соединении TCP.\n- HTTP/3 работает поверх QUIC и UDP, потеря пакета задерживает только свой поток.",
  "tasks": [
   {
    "q": "Страница сайта хочет открыть WebSocket на том же сервере. Постройте его адрес.\n\nВходные данные:\nПервая строка — адрес страницы (http или https, порт может быть указан). Вторая — путь для WebSocket, начинается с «/».\n\nВыходные данные:\nОдна строка — адрес: схема ws для http и wss для https, тот же узел и порт (если он был указан), новый путь. Параметры и часть после «#» из адреса страницы не переносятся.",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import urlsplit\n\npage = urlsplit(input())\npath = input()\nscheme = \"wss\" if page.scheme == \"https\" else \"ws\"\nprint(f\"{scheme}://{page.netloc}{path}\")",
    "method": "netloc уже содержит узел и порт в нужном виде. Схему важно сохранять по смыслу: со страницы https браузер не разрешит открыть незашифрованный ws.",
    "tests": [
     {
      "input": "https://example.com/room/5?user=7#end\n/chat",
      "expected": "wss://example.com/chat"
     },
     {
      "input": "http://localhost:3000/\n/live?token=1",
      "expected": "ws://localhost:3000/live?token=1"
     },
     {
      "input": "https://app.example.com:8443\n/",
      "expected": "wss://app.example.com:8443/"
     }
    ]
   },
   {
    "q": "Запишите событие в формате Server-Sent Events.\n\nВходные данные:\nПервая строка — номер события или «-», если его нет. Вторая — название события или «-». Третья — целое число n (от 1 до 10). Далее n строк содержимого (строка может быть пустой, но последняя не пустая).\n\nВыходные данные:\nСтроки события: «id: …» (если есть номер), «event: …» (если есть название), затем строка «data: …» для каждой строки содержимого. После события должна стоять пустая строка; чтобы её было видно, напечатайте вместо неё «(конец события)».",
    "lang": "python",
    "starter": "",
    "solution": "number = input()\nevent = input()\nif number != \"-\":\n    print(\"id:\", number)\nif event != \"-\":\n    print(\"event:\", event)\nfor _ in range(int(input())):\n    print(\"data:\", input())\nprint(\"(конец события)\")",
    "method": "Если записать многострочный текст в одно поле data, вторая строка потеряется: клиент не найдёт в ней названия поля. Поэтому data повторяют для каждой строки. Пустая строка в конце обязательна, без неё браузер не сообщит о событии.",
    "tests": [
     {
      "input": "41\nprice\n1\n{\"tea\": 120}",
      "expected": "id: 41\nevent: price\ndata: {\"tea\": 120}\n(конец события)"
     },
     {
      "input": "-\n-\n2\nПривет!\nКак дела?",
      "expected": "data: Привет!\ndata: Как дела?\n(конец события)"
     },
     {
      "input": "7\n-\n1\nok",
      "expected": "id: 7\ndata: ok\n(конец события)"
     }
    ]
   },
   {
    "q": "Проверьте запрос на открытие WebSocket и подготовьте ответ сервера.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк — заголовки запроса «Имя: значение». Имена могут быть в любом регистре.\n\nВыходные данные:\nЕсли Upgrade не равен websocket (без учёта регистра), Sec-WebSocket-Version не равен 13 или нет Sec-WebSocket-Key — одна строка «400». Иначе две строки: «101» и «Sec-WebSocket-Accept: …» со значением, вычисленным по ключу. Постоянная строка стандарта — 258EAFA5-E914-47DA-95CA-C5AB0DC85B11.",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport hashlib\n\nMAGIC = \"258EAFA5-E914-47DA-95CA-C5AB0DC85B11\"\nheaders = {}\nfor _ in range(int(input())):\n    name, _, value = input().partition(\":\")\n    headers[name.strip().lower()] = value.strip()\n\nkey = headers.get(\"sec-websocket-key\")\ngood = headers.get(\"upgrade\", \"\").lower() == \"websocket\" and headers.get(\"sec-websocket-version\") == \"13\"\nif good and key:\n    digest = hashlib.sha1((key + MAGIC).encode()).digest()\n    print(101)\n    print(\"Sec-WebSocket-Accept:\", base64.b64encode(digest).decode())\nelse:\n    print(400)",
    "method": "В Base64 переводят сами байты хеша (digest), а не их шестнадцатеричную запись (hexdigest) — это самая частая ошибка. Ключ берётся как строка, раскодировать его не нужно.",
    "tests": [
     {
      "input": "5\nHost: example.com\nupgrade: WebSocket\nConnection: Upgrade\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\nSec-WebSocket-Version: 13",
      "expected": "101\nSec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo="
     },
     {
      "input": "2\nHost: example.com\nAccept: text/html",
      "expected": "400"
     },
     {
      "input": "3\nUpgrade: websocket\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\nSec-WebSocket-Version: 8",
      "expected": "400"
     }
    ]
   },
   {
    "q": "Напишите запрос GraphQL для экрана профиля.\n\nЧто нужно написать:\nЗапрос на чтение. Нужен пользователь (поле user) с аргументом id, равным 7: его имя (name) и заказы (orders), а у каждого заказа — название (title) и цена (price). Других полей запрашивать не нужно. Слово query в начале можно не писать.",
    "lang": "text",
    "starter": "",
    "solution": "query {\n  user(id: 7) {\n    name\n    orders {\n      title\n      price\n    }\n  }\n}",
    "method": "Аргументы пишутся в круглых скобках после имени поля, а вложенные поля — в фигурных. У полей с простым значением фигурных скобок нет. Запятые между полями не нужны, хотя и разрешены.",
    "tests": [
     {
      "check": "/^(query(\\s+\\w+)?\\s*)?\\{\\s*user\\s*\\(\\s*id\\s*:\\s*\"?7\"?\\s*\\)\\s*\\{/.test(lines.join(\" \"))",
      "label": "Пользователь выбран по номеру 7"
     },
     {
      "check": "(t => /\\)\\s*\\{(?=[^{}]*(\\{[^{}]*\\})?[^{}]*\\})/.test(t) && /\\bname\\b/.test(t.replace(/orders\\s*\\{[^{}]*\\}/, \"\")) && /orders\\s*\\{/.test(t))(lines.join(\" \"))",
      "label": "Запрошены имя и заказы"
     },
     {
      "check": "(t => (m => !!m && m[1].split(/[\\s,]+/).filter(Boolean).sort().join(\" \") === \"price title\")(t.match(/orders\\s*\\{([^{}]*)\\}/)) && /\\{\\s*(name[\\s,]*orders|orders[\\s,]*name)[\\s,]*\\}\\s*\\}\\s*$/.test(t.replace(/orders\\s*\\{[^{}]*\\}/, \"orders\")))(lines.join(\" \"))",
      "label": "У заказов только название и цена, лишних полей нет"
     }
    ]
   },
   {
    "q": "Разберите поток Server-Sent Events, как это делает браузер.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 200). Далее n строк потока. Строка имеет вид «поле: значение» (пробел после двоеточия один или его нет). Строки, которые начинаются с двоеточия, и незнакомые поля пропускаются.\n\nВыходные данные:\nДля каждого события, законченного пустой строкой, строка «название [номер]: содержимое». Название по умолчанию — message. Номер — последний полученный id, он сохраняется и для следующих событий; пока его не было, скобки пустые. Строки data соединяются знаком «/». Событие без data пропускается. Незаконченное событие в конце потока не выводится.",
    "lang": "python",
    "starter": "",
    "solution": "last_id = \"\"\nevent, data = \"message\", []\nfor _ in range(int(input())):\n    line = input()\n    if line == \"\":\n        if data:\n            print(f\"{event} [{last_id}]: {'/'.join(data)}\")\n        event, data = \"message\", []\n        continue\n    field, _, value = line.partition(\":\")\n    value = value.removeprefix(\" \")\n    if field == \"data\":\n        data.append(value)\n    elif field == \"event\":\n        event = value\n    elif field == \"id\":\n        last_id = value",
    "method": "Строка-примечание начинается с двоеточия, поэтому имя поля у неё пустое, и она не подходит ни под одну ветку. Название события после пустой строки сбрасывается, а номер — нет: именно его браузер пришлёт в Last-Event-ID после обрыва.",
    "tests": [
     {
      "input": "9\nid: 1\nevent: price\ndata: 120\n\n: ping\ndata: one\ndata:two\n\ndata: lost",
      "expected": "price [1]: 120\nmessage [1]: one/two"
     },
     {
      "input": "5\ndata: hello\n\nevent: empty\n\n: ping",
      "expected": "message []: hello"
     },
     {
      "input": "6\nid: 5\n\ndata: a\nretry: 3000\n\ndata: b",
      "expected": "message [5]: a"
     }
    ]
   },
   {
    "q": "Соберите кадр WebSocket, который сервер отправит с текстом. Первый байт — 81 (в шестнадцатеричной записи). Второй — длина данных, если она не больше 125. Если длина от 126 до 65535, второй байт равен 126, а за ним идёт длина в двух байтах, старший первым. Потом идут сами данные в UTF-8.\n\nВходные данные:\nПервая строка — текст (от 1 до 100 символов). Вторая — целое число k (от 1 до 300): текст повторяется k раз подряд.\n\nВыходные данные:\nПервая строка — заголовок кадра (всё до данных) в шестнадцатеричной записи. Вторая — «кадр: N байтов» — размер всего кадра.",
    "lang": "python",
    "starter": "",
    "solution": "import struct\n\ndata = (input() * int(input())).encode(\"utf-8\")\nsize = len(data)\nif size <= 125:\n    header = struct.pack(\"!BB\", 0x81, size)\nelse:\n    header = struct.pack(\"!BBH\", 0x81, 126, size)\nprint(header.hex())\nprint(\"кадр:\", len(header) + size, \"байтов\")",
    "method": "Короткие сообщения экономят место: на них хватает двух байтов заголовка. Число 126 во втором байте — не длина, а знак, что длину надо читать дальше. Для ещё больших данных берут 127 и восемь байтов.",
    "tests": [
     {
      "input": "hello\n1",
      "expected": "8105\nкадр: 7 байтов"
     },
     {
      "input": "a\n126",
      "expected": "817e007e\nкадр: 130 байтов"
     },
     {
      "input": "привет\n50",
      "expected": "817e0258\nкадр: 604 байтов"
     }
    ]
   },
   {
    "q": "Прочитайте кадры, которые прислал клиент WebSocket. Все кадры короткие (до 125 байтов), с маской. Строение кадра: байт вида, байт «128 + длина», 4 байта маски, данные, где каждый байт сложен с маской операцией ^.\n\nВходные данные:\nОдна строка — кадры подряд в шестнадцатеричной записи.\n\nВыходные данные:\nДля каждого кадра одна строка. Вид 81 — «текст: …» (UTF-8); 82 — «байты: …» (данные шестнадцатеричными цифрами); 89 — «ping», в ответ на него сервер должен послать pong; 88 — «закрытие», после него разбор прекращается. Если маски нет (второй байт меньше 128) — «ошибка: нет маски», и разбор прекращается.",
    "lang": "python",
    "starter": "",
    "solution": "stream = bytes.fromhex(input())\npos = 0\nwhile pos < len(stream):\n    kind, size = stream[pos], stream[pos + 1]\n    if size < 128:\n        print(\"ошибка: нет маски\")\n        break\n    size -= 128\n    mask = stream[pos + 2:pos + 6]\n    body = stream[pos + 6:pos + 6 + size]\n    body = bytes(b ^ mask[i % 4] for i, b in enumerate(body))\n    pos += 6 + size\n    if kind == 0x81:\n        print(\"текст:\", body.decode(\"utf-8\"))\n    elif kind == 0x82:\n        print(\"байты:\", body.hex())\n    elif kind == 0x89:\n        print(\"ping\")\n    elif kind == 0x88:\n        print(\"закрытие\")\n        break",
    "method": "При обращении к одному байту Python даёт число, поэтому их можно сравнивать и складывать. Маска из четырёх байтов повторяется по кругу, отсюда i % 4. По стандарту сервер обязан закрыть соединение, если клиент прислал кадр без маски.",
    "tests": [
     {
      "input": "81850102030469676f686e890000000000",
      "expected": "текст: hello\nошибка: нет маски"
     },
     {
      "input": "8980000000008282ffffffff00fe888000000000818100000000ff",
      "expected": "ping\nбайты: ff01\nзакрытие"
     },
     {
      "input": "818600000000d187d0b0d0b9",
      "expected": "текст: чай"
     }
    ]
   },
   {
    "q": "Выполните запрос GraphQL над готовыми данными: оставьте только запрошенные поля.\n\nВходные данные:\nПервая строка — данные: объект JSON. Вторая — запрос в фигурных скобках, например { name orders { title } }. Имена полей и скобки разделены пробелами. Если значение поля — список объектов, выбор применяется к каждому. Аргументов нет.\n\nВыходные данные:\nОдна строка — ответ в формате JSON (json.dumps с ensure_ascii=False). Если всё найдено: {\"data\": …}, поля идут в порядке запроса. Если какого-то поля нет: {\"errors\": [\"нет поля ИМЯ\"]}, указывается первое ненайденное.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndata = json.loads(input())\ntokens = input().split()\n\ndef parse(pos):\n    fields = {}\n    while tokens[pos] != \"}\":\n        name = tokens[pos]\n        pos += 1\n        fields[name] = None\n        if tokens[pos] == \"{\":\n            fields[name], pos = parse(pos + 1)\n    return fields, pos + 1\n\ndef select(value, fields):\n    if fields is None:\n        return value\n    if isinstance(value, list):\n        return [select(item, fields) for item in value]\n    result = {}\n    for name, inner in fields.items():\n        if name not in value:\n            raise KeyError(name)\n        result[name] = select(value[name], inner)\n    return result\n\nfields, _ = parse(1)\ntry:\n    answer = {\"data\": select(data, fields)}\nexcept KeyError as e:\n    answer = {\"errors\": [f\"нет поля {e.args[0]}\"]}\nprint(json.dumps(answer, ensure_ascii=False))",
    "method": "Задача делится на две части. parse превращает текст во вложенный словарь и вызывает сама себя на каждой открывающей скобке, возвращая место, где остановилась. select так же рекурсивно идёт по данным. Ошибка сообщается внутри ответа, а код HTTP при этом обычно остаётся 200.",
    "tests": [
     {
      "input": "{\"id\": 7, \"name\": \"Аня\", \"orders\": [{\"id\": 1, \"title\": \"Чай\"}, {\"id\": 2, \"title\": \"Мёд\"}]}\n{ name orders { title } }",
      "expected": "{\"data\": {\"name\": \"Аня\", \"orders\": [{\"title\": \"Чай\"}, {\"title\": \"Мёд\"}]}}"
     },
     {
      "input": "{\"id\": 7, \"name\": \"Аня\"}\n{ name email }",
      "expected": "{\"errors\": [\"нет поля email\"]}"
     },
     {
      "input": "{\"shop\": {\"city\": {\"name\": \"Тверь\", \"code\": 69}, \"open\": true}}\n{ shop { open city { code } } }",
      "expected": "{\"data\": {\"shop\": {\"open\": true, \"city\": {\"code\": 69}}}}"
     }
    ]
   },
   {
    "q": "Соберите ответы из кадров HTTP/2. По одному соединению вперемешку идут кадры разных потоков.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100). Далее n строк «поток HEADERS код», «поток DATA текст» (текст без пробелов), «поток END» (поток закончен) или «поток RST» (ответ отменён, полученное выбрасывается). Поток — целое число.\n\nВыходные данные:\nДля каждого законченного потока в порядке окончания строка «поток: код текст», где куски текста соединены без пробелов; если текста нет — «поток: код (пусто)». Последняя строка: «не закончено: K» — сколько потоков начато, но не закончено и не отменено.",
    "lang": "python",
    "starter": "",
    "solution": "codes, texts = {}, {}\nfor _ in range(int(input())):\n    stream, kind, *rest = input().split()\n    if kind == \"HEADERS\":\n        codes[stream], texts[stream] = rest[0], []\n    elif kind == \"DATA\":\n        texts[stream].append(rest[0])\n    else:\n        code = codes.pop(stream)\n        text = \"\".join(texts.pop(stream))\n        if kind == \"END\":\n            print(f\"{stream}: {code} {text or '(пусто)'}\")\nprint(\"не закончено:\", len(codes))",
    "method": "Номер потока говорит, к какому ответу относится кадр, поэтому маленький ответ заканчивается раньше большого, который начался до него. В HTTP/1.1 он ждал бы своей очереди. RST отменяет один поток, не закрывая соединения.",
    "tests": [
     {
      "input": "8\n1 HEADERS 200\n3 HEADERS 200\n1 DATA big\n3 DATA small\n3 END\n1 DATA ger\n5 HEADERS 404\n1 END",
      "expected": "3: 200 small\n1: 200 bigger\nне закончено: 1"
     },
     {
      "input": "5\n1 HEADERS 200\n1 DATA abc\n1 RST\n3 HEADERS 304\n3 END",
      "expected": "3: 304 (пусто)\nне закончено: 0"
     },
     {
      "input": "2\n1 HEADERS 200\n1 DATA x",
      "expected": "не закончено: 1"
     }
    ]
   },
   {
    "q": "Сравните HTTP/2 и HTTP/3 при потере пакетов. Пакеты нескольких потоков отправлены один за другим. Программа-получатель может прочитать пакет, только когда пришли все предыдущие: в HTTP/2 (TCP) — все предыдущие пакеты соединения, в HTTP/3 (QUIC) — только предыдущие пакеты того же потока.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100). Далее n строк «поток время» в порядке отправки: имя потока без пробелов и момент, когда пакет в итоге пришёл, в миллисекундах (для потерянного и отправленного снова пакета он большой).\n\nВыходные данные:\nДля каждого потока в порядке первого появления строка «поток: HTTP/2 A мс, HTTP/3 B мс» — когда прочитан его последний пакет. Последняя строка — «блокировка задержала: » и имена потоков, у которых A больше B, через запятую с пробелом, или слово «никого».",
    "lang": "python",
    "starter": "",
    "solution": "tcp = 0\nhttp2, http3 = {}, {}\nfor _ in range(int(input())):\n    stream, time = input().split()\n    time = int(time)\n    tcp = max(tcp, time)\n    http2[stream] = tcp\n    http3[stream] = max(http3.get(stream, 0), time)\n\nfor stream in http2:\n    print(f\"{stream}: HTTP/2 {http2[stream]} мс, HTTP/3 {http3[stream]} мс\")\nlate = [s for s in http2 if http2[s] > http3[s]]\nprint(\"блокировка задержала:\", \", \".join(late) or \"никого\")",
    "method": "Момент чтения пакета — наибольшее время прихода среди всех, кого он обязан ждать. Для TCP это один общий максимум, для QUIC — свой у каждого потока. В первом примере потерялся только пакет css, но в HTTP/2 его ждёт и img.",
    "tests": [
     {
      "input": "5\nhtml 10\ncss 210\nimg 12\ncss 13\nimg 14",
      "expected": "html: HTTP/2 10 мс, HTTP/3 10 мс\ncss: HTTP/2 210 мс, HTTP/3 210 мс\nimg: HTTP/2 210 мс, HTTP/3 14 мс\nблокировка задержала: img"
     },
     {
      "input": "3\na 5\nb 6\na 7",
      "expected": "a: HTTP/2 7 мс, HTTP/3 7 мс\nb: HTTP/2 6 мс, HTTP/3 6 мс\nблокировка задержала: никого"
     },
     {
      "input": "4\nx 300\ny 20\nz 30\nz 25",
      "expected": "x: HTTP/2 300 мс, HTTP/3 300 мс\ny: HTTP/2 300 мс, HTTP/3 20 мс\nz: HTTP/2 300 мс, HTTP/3 30 мс\nблокировка задержала: y, z"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Каким кодом сервер соглашается перейти на WebSocket?",
    "o": [
     "200",
     "204",
     "101",
     "301"
    ],
    "a": 2,
    "e": "101 Switching Protocols означает смену протокола, дальше по соединению идут кадры."
   },
   {
    "q": "Чем SSE отличается от WebSocket?",
    "o": [
     "Сообщения посылает только сервер",
     "Он передаёт только двоичные данные",
     "Для него нужен отдельный порт",
     "Он не работает через HTTPS"
    ],
    "a": 0,
    "e": "SSE — обычный ответ HTTP с текстом, который просто не заканчивается."
   },
   {
    "q": "Что сделает браузер, если поток EventSource оборвался?",
    "o": [
     "Покажет ошибку, подключаться нужно вручную",
     "Сам подключится снова и пришлёт Last-Event-ID",
     "Перейдёт на WebSocket с тем же адресом",
     "Запросит весь поток заново с первого события"
    ],
    "a": 1,
    "e": "Это встроено в EventSource. У WebSocket переподключение пишет программист."
   },
   {
    "q": "Как в SSE отделяются события друг от друга?",
    "o": [
     "Знаком «;» в конце строки",
     "Длиной перед каждым событием",
     "Пустой строкой",
     "Закрытием соединения"
    ],
    "a": 2,
    "e": "Поэтому без последней пустой строки браузер о событии не сообщит."
   },
   {
    "q": "Почему сервер WebSocket должен сам проверять Origin?",
    "o": [
     "Браузер не отправляет Origin при рукопожатии",
     "Без этого не вычислить Sec-WebSocket-Accept",
     "Правила CORS на WebSocket не действуют",
     "Иначе соединение останется незашифрованным"
    ],
    "a": 2,
    "e": "Открыть соединение может страница любого сайта, и браузер приложит cookies пользователя."
   },
   {
    "q": "Какую проблему REST решает GraphQL?",
    "o": [
     "Ответы нельзя передавать в формате JSON",
     "Сервер не может ответить кодом ошибки",
     "Клиент получает лишние поля или делает много запросов",
     "Данные нельзя изменять, только читать"
    ],
    "a": 2,
    "e": "Клиент перечисляет ровно нужные поля, в том числе вложенные, в одном запросе."
   },
   {
    "q": "Сервер GraphQL ответил кодом 200. Значит ли это, что всё удалось?",
    "o": [
     "Да, при ошибке код всегда 400 или выше",
     "Нет, нужно проверить поле errors",
     "Да, но только для операций query",
     "Нет, нужно дождаться второго ответа"
    ],
    "a": 1,
    "e": "Ошибки отдельных полей обычно приходят внутри ответа вместе с частью данных."
   },
   {
    "q": "Что такое мультиплексирование в HTTP/2?",
    "o": [
     "Один ответ скачивается сразу через несколько соединений",
     "Кадры многих ответов идут вперемешку по одному соединению",
     "Один запрос отправляется сразу на несколько серверов",
     "Заголовки и тело ответа сжимаются одним алгоритмом"
    ],
    "a": 1,
    "e": "Номер потока в каждом кадре показывает, к какому ответу он относится."
   },
   {
    "q": "Поверх чего работает HTTP/3?",
    "o": [
     "TCP с обязательным шифрованием TLS",
     "WebSocket с двоичными кадрами",
     "HTTP/2 с другим сжатием заголовков",
     "QUIC, который использует UDP"
    ],
    "a": 3,
    "e": "Поэтому фаервол должен пропускать порт 443 и для UDP."
   },
   {
    "q": "Сайт показывает ход загрузки файла на сервере. Что проще всего взять?",
    "o": [
     "WebSocket",
     "Server-Sent Events",
     "GraphQL subscription",
     "Отдельный сервер UDP"
    ],
    "a": 1,
    "e": "Данные идут только от сервера, и SSE даёт готовое переподключение без лишних библиотек."
   }
  ]
 },
 {
  "id": "wb-5-1",
  "body": "## Что мы построим\nСоберём всё изученное в одну программу: настоящий веб-сервер на модуле `socket`, без фреймворков и даже без `http.server`. Он будет разбирать запросы, выбирать обработчик по адресу, отдавать файлы из папки, вести журнал и не отдавать лишнего.\n\nЗачем писать то, что уже есть готовым? Чтобы понимать, что делают за вас Flask, FastAPI и Nginx. Для настоящего сайта берите их: в них учтены тысячи мелочей.\n\nПуть запроса такой:\n- принять соединение и прочитать байты;\n- разобрать их в удобный объект;\n- найти маршрут или файл;\n- собрать ответ и отправить;\n- записать строку в журнал.\n\nКаждый шаг сделаем отдельной функцией. Почти все они получают обычные данные и возвращают обычные данные, поэтому их можно проверять без сети. Полный код собран в конце теории.\n\n## Разбор запроса\nВспомним, как выглядит запрос: первая строка, заголовки, пустая строка, тело. Между строками стоит `\\r\\n`.\n```python\nfrom dataclasses import dataclass\nfrom urllib.parse import parse_qs, unquote, urlsplit\n\nclass HttpError(Exception):\n    def __init__(self, status):\n        self.status = status\n\n@dataclass\nclass Request:\n    method: str\n    path: str\n    query: dict\n    headers: dict\n    body: bytes = b\"\"\n\ndef parse_head(head):\n    first, *lines = head.decode(\"latin-1\").split(\"\\r\\n\")\n    parts = first.split(\" \")\n    if len(parts) != 3 or not parts[1].startswith(\"/\"):\n        raise HttpError(400)\n    method, target, version = parts\n    if version not in (\"HTTP/1.0\", \"HTTP/1.1\"):\n        raise HttpError(505)\n    headers = {}\n    for line in lines:\n        name, colon, value = line.partition(\":\")\n        if not colon or not name or name != name.strip():\n            raise HttpError(400)\n        headers[name.lower()] = value.strip()\n    if version == \"HTTP/1.1\" and \"host\" not in headers:\n        raise HttpError(400)\n    url = urlsplit(target)\n    return Request(method, unquote(url.path), parse_qs(url.query), headers)\n\nhead = b\"GET /hello%20world?name=Vera HTTP/1.1\\r\\nHost: localhost\\r\\nAccept: */*\"\nrequest = parse_head(head)\nprint(request.method, request.path)        # GET /hello world\nprint(request.query, request.headers)\n# {'name': ['Vera']} {'host': 'localhost', 'accept': '*/*'}\n```\nПочему так:\n- кодировка `latin-1` превращает любой байт в символ, поэтому странный запрос не уронит `decode`;\n- исключение `HttpError` с кодом позволяет прервать обработку в любом месте. Одна общая ветка `except` превратит его в ответ;\n- имена заголовков храним маленькими буквами;\n- в HTTP/1.1 заголовок `Host` обязателен.\n\n### Прочитать из сокета\nЗапрос приходит кусками, как и всё в TCP. Читаем, пока не встретится пустая строка `\\r\\n\\r\\n`, затем добираем тело по `Content-Length`. У обеих частей есть предел, иначе любой желающий займёт всю память:\n```python\nimport socket\n\ndef read_until_blank(conn, limit=16_384):\n    data = b\"\"\n    while b\"\\r\\n\\r\\n\" not in data:\n        chunk = conn.recv(4096)\n        if not chunk or len(data) > limit:\n            return None\n        data += chunk\n    head, _, rest = data.partition(b\"\\r\\n\\r\\n\")\n    return head, rest                  # rest — начало тела, если оно уже пришло\n\na, b = socket.socketpair()\na.sendall(b\"POST / HTTP/1.1\\r\\nHost: x\\r\\nContent-Le\")\na.sendall(b\"ngth: 5\\r\\n\\r\\nhel\")\nhead, rest = read_until_blank(b)\nprint(head.split(b\"\\r\\n\")[-1], rest)       # b'Content-Length: 5' b'hel'\na.close(); b.close()\n```\nНачало тела часто приходит вместе с заголовками. Потерять этот остаток — классическая ошибка.\n\n## Коды ответов\nОтвет — это строка состояния, заголовки, пустая строка, тело. Пояснение к коду есть в стандартном модуле `http`:\n```python\nfrom http import HTTPStatus\n\ndef build_response(status, body=b\"\", kind=\"text/plain; charset=utf-8\", extra=()):\n    lines = [f\"HTTP/1.1 {status} {HTTPStatus(status).phrase}\"]\n    lines += [f\"Content-Type: {kind}\", f\"Content-Length: {len(body)}\", \"Connection: close\"]\n    lines += [f\"{name}: {value}\" for name, value in extra]\n    return \"\\r\\n\".join(lines).encode(\"latin-1\") + b\"\\r\\n\\r\\n\" + body\n\nprint(build_response(404, b\"no page\").decode())\n# HTTP/1.1 404 Not Found\n# Content-Type: text/plain; charset=utf-8\n# Content-Length: 7\n# Connection: close\n#\n# no page\n```\n`Connection: close` упрощает жизнь: один запрос — одно соединение. Коды, которые понадобятся нашему серверу:\n- `200` — всё хорошо, `201` — создано;\n- `400` — запрос непонятен, `404` — нет такого адреса;\n- `405` — адрес есть, но метод не подходит. К нему полагается заголовок `Allow` со списком разрешённых;\n- `413` — тело слишком большое, `431` — слишком большие заголовки, `505` — незнакомая версия HTTP;\n- `500` — ошибка в нашем коде. Клиенту отправляют только общие слова, а подробности пишут в журнал: в тексте ошибки бывают пути, запросы к базе и пароли.\n\nНа `HEAD` отвечают теми же заголовками, что и на `GET`, но без тела.\n\n## Маршруты\n**Маршрут** связывает метод и шаблон адреса с функцией. Декоратор записывает функцию в список, как это делают фреймворки. Часть в фигурных скобках — переменная:\n```python\nROUTES = []\n\ndef route(method, pattern):\n    def register(func):\n        ROUTES.append((method, pattern.split(\"/\"), func))\n        return func\n    return register\n\ndef match(pattern, path):\n    parts = path.split(\"/\")\n    if len(parts) != len(pattern):\n        return None\n    params = {}\n    for want, got in zip(pattern, parts):\n        if want.startswith(\"{\") and got:\n            params[want.strip(\"{}\")] = got\n        elif want != got:\n            return None\n    return params\n\ndef find(method, path):\n    allowed = []\n    for route_method, pattern, func in ROUTES:\n        params = match(pattern, path)\n        if params is not None:\n            if route_method == method:\n                return func, params\n            allowed.append(route_method)\n    return (405, allowed) if allowed else (404, [])\n\n@route(\"GET\", \"/users/{id}\")\ndef show_user(id):\n    return f\"user {id}\"\n\nfunc, params = find(\"GET\", \"/users/7\")\nprint(func(**params))                   # user 7\nprint(find(\"DELETE\", \"/users/7\"))       # (405, ['GET'])\nprint(find(\"GET\", \"/nope\"))             # (404, [])\n```\nРазличать `404` и `405` несложно: если шаблон подошёл, а метод нет — запоминаем метод для `Allow`.\n\n## Статические файлы\nКартинки, стили и страницы лежат в папке `public`. Сервер должен найти файл, назвать его тип и отдать **байты**: картинку нельзя открывать как текст. Тип по расширению подскажет модуль `mimetypes`:\n```python\nimport mimetypes\n\nfor name in [\"index.html\", \"logo.png\", \"data.unknown\"]:\n    print(name, mimetypes.guess_type(name)[0] or \"application/octet-stream\")\n# index.html text/html\n# logo.png image/png\n# data.unknown application/octet-stream\n```\n`application/octet-stream` означает «просто байты», браузер предложит сохранить такой файл. К тексту добавляем `; charset=utf-8`. Если запросили папку, отдаём из неё `index.html`.\n\n### Часть файла\nЧтобы перемотать видео или продолжить прерванное скачивание, клиент просит кусок: `Range: bytes=100-199`. Оба конца входят в диапазон, то есть это 100 байтов. Сервер отвечает кодом `206 Partial Content` и заголовком `Content-Range: bytes 100-199/5000`, где последнее число — полный размер. Запись `bytes=100-` означает «от сотого до конца», а `bytes=-50` — «последние 50». Если начало за пределами файла, ответ — `416 Range Not Satisfiable`. Поддерживать `Range` необязательно: сервер вправе отдать файл целиком с кодом `200`.\n\n## Безопасность путей\nСамая известная дыра самодельных серверов — **выход из папки** (path traversal). Посмотрите, что выходит, если просто склеить папку и адрес:\n```python\nimport posixpath\n\nroot = \"/srv/site/public\"\nprint(posixpath.normpath(root + \"/../../../etc/passwd\"))      # /etc/passwd\n```\nДве точки поднимают на папку выше, и сервер отдаёт чужой файл: пароли, ключи, исходный код. Искать в адресе `..` и удалять — плохая защита. Её обходят кодированием (`%2e%2e%2f`), обратной чертой в Windows и символическими ссылками. Причём `curl` и браузер сами убирают `..` из адреса, поэтому при обычной проверке дыра не видна.\n\nНадёжный способ: сначала построить **настоящий** путь, затем проверить, что он внутри папки.\n```python\nimport tempfile\nfrom pathlib import Path\n\ndef safe_file(root, url_path):\n    root = Path(root).resolve()\n    if \"\\0\" in url_path:\n        return None\n    path = (root / url_path.lstrip(\"/\")).resolve()\n    if not path.is_relative_to(root):\n        return None\n    if path.is_dir():\n        path = path / \"index.html\"\n    return path if path.is_file() else None\n\nwith tempfile.TemporaryDirectory() as folder:\n    public = Path(folder, \"public\")\n    public.mkdir()\n    (public / \"index.html\").write_text(\"hi\")\n    Path(folder, \"secret.txt\").write_text(\"password\")\n    print(safe_file(public, \"/\").name)              # index.html\n    print(safe_file(public, \"/../secret.txt\"))      # None\n```\nТри правила:\n- `resolve()` убирает `..` и проходит по ссылкам, поэтому сравниваем конечный путь;\n- `is_relative_to` сравнивает папки целиком. Проверка `startswith` пропустила бы соседнюю папку `/srv/site/public-old`;\n- адрес раскодируют **один раз** и до проверки. Если раскодировать после неё, `%2e%2e` пройдёт мимо.\n\nНа отказ отвечаем тем же `404`, что и на несуществующий файл. Ответ `403` подсказал бы, что такой файл есть.\n\nЕщё два замечания. Текст из адреса в HTML-странице пропускайте через `html.escape`, иначе получится XSS. И не запускайте сервер от имени администратора: тогда даже при ошибке чужие файлы останутся недоступны.\n\n## Журнал\nЖурнал (access log) — первое место, куда смотрят, когда что-то сломалось. Одна строка на запрос: когда, кто, что просил, какой код, сколько байтов и миллисекунд.\n\nПуть прислал посторонний. Если в нём есть перевод строки, в журнале появится поддельная запись. Поэтому опасные символы заменяют, это удобно делает `ascii()`:\n```python\npath = \"/a\\n10.0.0.1 GET /admin 200\"\nprint(ascii(path)[1:-1])      # /a\\n10.0.0.1 GET /admin 200\n```\nВместо настоящего перевода строки напечатаны два символа, и запись осталась одной строкой. Пароли, токены и cookies в журнал не пишут никогда.\n\n## Весь сервер\nСохраните как `myserver.py`. Рядом создайте папку `public` с файлом `index.html`. Функции `parse_head`, `match`, `find`, `route`, `safe_file`, `build_response` и классы `HttpError`, `Request` возьмите из примеров выше и положите в файл `webtools.py` (только определения, вместе с их `import` и списком `ROUTES`, без пробных вызовов).\n```python\nimport json, mimetypes, socket, sys, threading, time\nfrom webtools import HttpError, Request, build_response, find, parse_head, route, safe_file\n\nMAX_HEAD, MAX_BODY = 16_384, 1_000_000\n\n@route(\"GET\", \"/api/time\")\ndef now(request):\n    return 200, {\"time\": int(time.time())}\n\n@route(\"POST\", \"/api/echo/{name}\")\ndef echo(request, name):\n    return 201, {\"name\": name, \"size\": len(request.body)}\n\ndef read_request(conn):\n    data = b\"\"\n    while b\"\\r\\n\\r\\n\" not in data:\n        if len(data) > MAX_HEAD:\n            raise HttpError(431)\n        chunk = conn.recv(4096)\n        if not chunk:\n            return None\n        data += chunk\n    head, _, body = data.partition(b\"\\r\\n\\r\\n\")\n    if len(head) > MAX_HEAD:\n        raise HttpError(431)\n    request = parse_head(head)\n    length = request.headers.get(\"content-length\", \"0\")\n    if \"transfer-encoding\" in request.headers or not (length.isascii() and length.isdigit()):\n        raise HttpError(400)\n    if int(length) > MAX_BODY:\n        raise HttpError(413)\n    while len(body) < int(length):\n        chunk = conn.recv(4096)\n        if not chunk:\n            raise HttpError(400)\n        body += chunk\n    request.body = body[:int(length)]\n    return request\n\ndef respond(request):\n    method = \"GET\" if request.method == \"HEAD\" else request.method\n    found, info = find(method, request.path)\n    if callable(found):\n        status, data = found(request, **info)\n        body = json.dumps(data, ensure_ascii=False).encode(\"utf-8\")\n        return status, build_response(status, body, \"application/json\")\n    if found == 405:\n        return 405, build_response(405, extra=[(\"Allow\", \", \".join(info))])\n    file = safe_file(\"public\", request.path)\n    if file is None:\n        raise HttpError(404)\n    if method != \"GET\":\n        return 405, build_response(405, extra=[(\"Allow\", \"GET, HEAD\")])\n    kind = mimetypes.guess_type(file.name)[0] or \"application/octet-stream\"\n    if kind.startswith(\"text/\"):\n        kind += \"; charset=utf-8\"\n    return 200, build_response(200, file.read_bytes(), kind)\n\ndef serve(conn, address):\n    start, request, status = time.perf_counter(), None, 0\n    with conn:\n        conn.settimeout(10)\n        try:\n            try:\n                request = read_request(conn)\n                if request is None:\n                    return\n                status, answer = respond(request)\n            except HttpError as e:\n                status, answer = e.status, build_response(e.status, b\"error\\n\")\n            except OSError:\n                raise\n            except Exception as e:\n                print(\"ошибка:\", repr(e), file=sys.stderr)\n                status, answer = 500, build_response(500, b\"server error\\n\")\n            if request and request.method == \"HEAD\":\n                answer = answer.partition(b\"\\r\\n\\r\\n\")[0] + b\"\\r\\n\\r\\n\"\n            conn.sendall(answer)\n        except OSError:\n            return                  # клиент ушёл или время вышло\n    what = f\"{request.method} {request.path}\" if request else \"-\"\n    ms = (time.perf_counter() - start) * 1000\n    print(address[0], ascii(what)[1:-1], status, f\"{ms:.1f} мс\", flush=True)\n\nif __name__ == \"__main__\":\n    with socket.create_server((\"127.0.0.1\", 8000)) as server:\n        print(\"http://127.0.0.1:8000\", flush=True)\n        while True:\n            conn, address = server.accept()\n            threading.Thread(target=serve, args=(conn, address), daemon=True).start()\n```\nОбработчик возвращает код и данные, остальное делает сервер. Сначала ищем маршрут, затем файл. Ошибка в одном обработчике превращается в `500`, а сервер продолжает работать.\n\nПроверим. Флаг `--path-as-is` не даёт `curl` убрать две точки:\n```bash\ncurl http://127.0.0.1:8000/                                   # содержимое index.html\ncurl -d 'hello' http://127.0.0.1:8000/api/echo/vera           # {\"name\": \"vera\", \"size\": 5}\ncurl -i -X DELETE http://127.0.0.1:8000/api/time              # 405, Allow: GET\ncurl -i --path-as-is http://127.0.0.1:8000/../webtools.py     # 404\ncurl -i --path-as-is http://127.0.0.1:8000/%2e%2e/webtools.py # 404\n```\n\n### Чего здесь не хватает\nНастоящие серверы умеют держать соединение для нескольких запросов, принимать тело частями (`Transfer-Encoding: chunked`), сжимать ответы, отдавать большие файлы кусками, не читая их в память, и ограничивать число потоков. Наш сервер честно отвечает `400`, если тело прислано частями. Шифрование добавит обратный прокси, например Nginx.\n\n> Не показывайте учебный сервер интернету: пусть он слушает только `127.0.0.1`.\n\n## Типичные ошибки\n- Сравнение пути через `startswith` или удаление `..` вместо проверки настоящего пути.\n- `Content-Length` посчитан в символах: русский текст обрежется.\n- Нет пределов на размер и времени ожидания.\n- Текст исключения отправлен пользователю.\n- Ошибка одного запроса останавливает весь сервер.\n\n## Итоги\n- Сервер — это цепочка простых функций: прочитать, разобрать, выбрать, ответить, записать.\n- Байты читают до пустой строки, а тело — по `Content-Length`, и всегда с пределом.\n- Маршрут — это метод и шаблон; `404` и `405` различаются.\n- Путь к файлу строят через `resolve()` и проверяют `is_relative_to`.\n- Журнал пишут на каждый запрос, обезвреживая чужие символы.\n- Вы прошли весь путь от IP-адресов до своего сервера. Дальше — фреймворки, и теперь вы знаете, что у них внутри.",
  "tasks": [
   {
    "q": "Проверьте первую строку запроса HTTP.\n\nВходные данные:\nОдна строка — первая строка запроса. Правильная строка состоит ровно из трёх частей, между ними по одному пробелу: метод из больших латинских букв, адрес, который начинается с «/», и версия.\n\nВыходные данные:\nЕсли строка неправильная или версия не начинается с «HTTP/» — «400». Если версия не HTTP/1.0 и не HTTP/1.1 — «505». Иначе три строки: метод, путь без параметров, параметры после «?» (если их нет — «-»). Раскодировать ничего не нужно.",
    "lang": "python",
    "starter": "",
    "solution": "parts = input().split(\" \")\ngood = (\n    len(parts) == 3\n    and parts[0].isascii() and parts[0].isalpha() and parts[0].isupper()\n    and parts[1].startswith(\"/\")\n    and parts[2].startswith(\"HTTP/\")\n)\nif not good:\n    print(400)\nelif parts[2] not in (\"HTTP/1.0\", \"HTTP/1.1\"):\n    print(505)\nelse:\n    path, _, query = parts[1].partition(\"?\")\n    print(parts[0], path, query or \"-\", sep=\"\\n\")",
    "method": "split(\" \") с явным пробелом, в отличие от split(), не склеивает лишние пробелы, и строка с двумя пробелами подряд даст больше трёх частей. Строгая проверка в самом начале избавляет остальной код от сюрпризов.",
    "tests": [
     {
      "input": "GET /search?q=tea&page=2 HTTP/1.1",
      "expected": "GET\n/search\nq=tea&page=2"
     },
     {
      "input": "GET index.html HTTP/1.1",
      "expected": "400"
     },
     {
      "input": "POST /form HTTP/3.0",
      "expected": "505"
     }
    ]
   },
   {
    "q": "Соберите текст ответа сервера.\n\nВходные данные:\nПервая строка — код ответа (200, 201, 400, 404, 405 или 500). Вторая — метод запроса. Третья — тип содержимого. Четвёртая — тело, одна строка.\n\nВыходные данные:\nСтрока состояния «HTTP/1.1 код пояснение», строка «Content-Type: тип», строка «Content-Length: N» (размер тела в байтах UTF-8), затем пустая строка и тело. Если тип начинается с «text/», к нему добавляется «; charset=utf-8». Для метода HEAD тело не выводится, но остальное такое же, как для GET.",
    "lang": "python",
    "starter": "",
    "solution": "from http import HTTPStatus\n\nstatus = int(input())\nmethod = input()\nkind = input()\nbody = input()\nif kind.startswith(\"text/\"):\n    kind += \"; charset=utf-8\"\nprint(f\"HTTP/1.1 {status} {HTTPStatus(status).phrase}\")\nprint(f\"Content-Type: {kind}\")\nprint(f\"Content-Length: {len(body.encode('utf-8'))}\")\nif method != \"HEAD\":\n    print()\n    print(body)",
    "method": "Пояснения к кодам не нужно помнить: они есть в HTTPStatus. Content-Length у HEAD такой же, как у GET, хотя тела нет: так клиент узнаёт размер файла, не скачивая его.",
    "tests": [
     {
      "input": "200\nGET\ntext/html\n<h1>Привет</h1>",
      "expected": "HTTP/1.1 200 OK\nContent-Type: text/html; charset=utf-8\nContent-Length: 21\n\n<h1>Привет</h1>"
     },
     {
      "input": "404\nHEAD\ntext/plain\nнет",
      "expected": "HTTP/1.1 404 Not Found\nContent-Type: text/plain; charset=utf-8\nContent-Length: 6"
     },
     {
      "input": "405\nDELETE\napplication/json\n{\"error\": \"method\"}",
      "expected": "HTTP/1.1 405 Method Not Allowed\nContent-Type: application/json\nContent-Length: 19\n\n{\"error\": \"method\"}"
     }
    ]
   },
   {
    "q": "Сделайте строки журнала безопасными. Путь из запроса закодирован в виде %XX, и после раскодирования в нём могут оказаться управляющие символы.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк «адрес метод путь код микросекунды», всё через пробел; путь закодирован и пробелов не содержит.\n\nВыходные данные:\nДля каждого запроса строка «адрес метод \"путь\" код M мс», где путь раскодирован, но каждый символ с номером меньше 32, символ с номером 127 и двойная кавычка снова записаны в виде %XX (две большие шестнадцатеричные цифры). M — миллисекунды с одним знаком после точки.",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import unquote\n\ndef clean(text):\n    return \"\".join(\n        f\"%{ord(ch):02X}\" if ord(ch) < 32 or ord(ch) == 127 or ch == '\"' else ch\n        for ch in text\n    )\n\nfor _ in range(int(input())):\n    ip, method, path, status, micro = input().split()\n    print(f'{ip} {method} \"{clean(unquote(path))}\" {status} {int(micro) / 1000:.1f} мс')",
    "method": "Раскодированный путь удобно читать, но %0A превратился бы в настоящий перевод строки, и в журнале появилась бы поддельная запись. Кавычку тоже кодируем, ведь она обозначает границу пути. Функция ord даёт номер символа.",
    "tests": [
     {
      "input": "2\n127.0.0.1 GET /%D1%87%D0%B0%D0%B9 200 1500\n10.0.0.7 GET /a%0A10.0.0.1 404 90",
      "expected": "127.0.0.1 GET \"/чай\" 200 1.5 мс\n10.0.0.7 GET \"/a%0A10.0.0.1\" 404 0.1 мс"
     },
     {
      "input": "1\n::1 POST /x%22%20200%20%22 400 12345",
      "expected": "::1 POST \"/x%22 200 %22\" 400 12.3 мс"
     },
     {
      "input": "1\n127.0.0.1 HEAD / 200 1000000",
      "expected": "127.0.0.1 HEAD \"/\" 200 1000.0 мс"
     }
    ]
   },
   {
    "q": "Напишите безопасный поиск файла. Путь раскодируется один раз, затем из него убираются «.» и «..», и только потом проверяется, что результат остался внутри папки сайта. Символических ссылок нет.\n\nВходные данные:\nПервая строка — папка сайта, например /srv/public (без «/» на конце). Вторая — целое число n (от 1 до 30), далее n строк — пути из запросов, каждый начинается с «/».\n\nВыходные данные:\nДля каждого пути — полный путь к файлу или слово «404», если путь выходит из папки или содержит символ с номером 0. Если путь запроса кончается на «/» или указывает на саму папку сайта, в конец добавляется «/index.html».",
    "lang": "python",
    "starter": "",
    "solution": "import posixpath\nfrom urllib.parse import unquote\n\nroot = input()\nfor _ in range(int(input())):\n    path = unquote(input())\n    full = posixpath.normpath(root + \"/\" + path.lstrip(\"/\"))\n    if \"\\0\" in path or not (full == root or full.startswith(root + \"/\")):\n        print(404)\n    elif full == root or path.endswith(\"/\"):\n        print(full + \"/index.html\")\n    else:\n        print(full)",
    "method": "normpath убирает точки на уровне текста, не обращаясь к диску; в настоящем сервере нужен Path.resolve(), который учитывает и ссылки. При сравнении к папке добавлена косая черта, иначе соседняя папка /srv/public-old прошла бы проверку. Двойное кодирование %252e после одного раскодирования остаётся обычным именем и безопасно.",
    "tests": [
     {
      "input": "/srv/public\n4\n/css/style.css\n/../secret.txt\n/%2e%2e/public-old/a\n/img/../about.html",
      "expected": "/srv/public/css/style.css\n404\n404\n/srv/public/about.html"
     },
     {
      "input": "/srv/public\n3\n/\n/docs/\n/a/..",
      "expected": "/srv/public/index.html\n/srv/public/docs/index.html\n/srv/public/index.html"
     },
     {
      "input": "/www\n3\n/%252e%252e/x\n/a%00.png\n//etc/passwd",
      "expected": "/www/%2e%2e/x\n404\n/www/etc/passwd"
     }
    ]
   },
   {
    "q": "Напишите выбор маршрута. Шаблон состоит из частей, разделённых «/»; часть вида {имя} подходит к любой непустой части пути, остальные должны совпасть точно. Действует первый подходящий маршрут из списка.\n\nВходные данные:\nПервая строка — целое число r (от 1 до 20), далее r строк «МЕТОД шаблон обработчик». Затем целое число q (от 1 до 20) и q строк «МЕТОД путь».\n\nВыходные данные:\nДля каждого запроса: «обработчик имя=значение имя=значение» (переменные в порядке шаблона; если их нет — только обработчик). Если путь подошёл, а метод нет — «405 Allow: » и методы подходящих маршрутов через запятую с пробелом в порядке списка, без повторов. Если не подошло ничего — «404».",
    "lang": "python",
    "starter": "",
    "solution": "def match(pattern, path):\n    want, got = pattern.split(\"/\"), path.split(\"/\")\n    if len(want) != len(got):\n        return None\n    params = []\n    for w, g in zip(want, got):\n        if w.startswith(\"{\") and w.endswith(\"}\") and g:\n            params.append(f\"{w[1:-1]}={g}\")\n        elif w != g:\n            return None\n    return params\n\nroutes = [input().split() for _ in range(int(input()))]\nfor _ in range(int(input())):\n    method, path = input().split()\n    allowed = []\n    for route_method, pattern, name in routes:\n        params = match(pattern, path)\n        if params is None:\n            continue\n        if route_method == method:\n            print(name, *params)\n            break\n        if route_method not in allowed:\n            allowed.append(route_method)\n    else:\n        print(\"405 Allow: \" + \", \".join(allowed) if allowed else 404)",
    "method": "Функция match возвращает список переменных или None; пустой список — это успех, поэтому сравниваем именно с None. Точный маршрут /users/me нужно писать раньше /users/{id}, иначе «me» станет значением id.",
    "tests": [
     {
      "input": "4\nGET /users/me profile\nGET /users/{id} show_user\nDELETE /users/{id} delete_user\nGET /users/{id}/orders/{n} show_order\n5\nGET /users/me\nGET /users/7\nPOST /users/7\nGET /users/7/orders/2\nGET /users/",
      "expected": "profile\nshow_user id=7\n405 Allow: GET, DELETE\nshow_order id=7 n=2\n404"
     },
     {
      "input": "2\nGET / home\nPOST / save\n2\nDELETE /\nGET /home",
      "expected": "405 Allow: GET, POST\n404"
     },
     {
      "input": "1\nGET /{a}/{b} pair\n1\nGET /x/y",
      "expected": "pair a=x b=y"
     }
    ]
   },
   {
    "q": "Обработайте заголовок Range для файла известного размера.\n\nВходные данные:\nПервая строка — размер файла в байтах (от 1 до 10000000000). Вторая — значение Range: «bytes=начало-конец», «bytes=начало-», «bytes=-сколько» или «-», если заголовка нет. Числа целые неотрицательные.\n\nВыходные данные:\nБез заголовка или если начало больше конца (такой заголовок пропускают) — «200» и на второй строке размер файла. Если диапазон подходит — три строки: «206», «Content-Range: bytes начало-конец/размер» и число байтов в ответе; конец за пределами файла заменяется последним байтом, а если просят последних байтов больше, чем есть, отдаётся весь файл. Если начало не меньше размера или просят ноль последних байтов — «416» и строка «Content-Range: bytes */размер».",
    "lang": "python",
    "starter": "",
    "solution": "size = int(input())\nheader = input()\nif header == \"-\":\n    print(200, size, sep=\"\\n\")\nelse:\n    first, _, last = header.removeprefix(\"bytes=\").partition(\"-\")\n    if first == \"\":\n        start = max(0, size - int(last))\n        end = size - 1\n    else:\n        start = int(first)\n        end = int(last) if last else max(size - 1, start)\n    if start > end and first != \"\":\n        print(200, size, sep=\"\\n\")\n    elif start >= size:\n        print(416)\n        print(f\"Content-Range: bytes */{size}\")\n    else:\n        end = min(end, size - 1)\n        print(206)\n        print(f\"Content-Range: bytes {start}-{end}/{size}\")\n        print(end - start + 1)",
    "method": "Оба конца входят в диапазон, отсюда плюс один при подсчёте. Запись с пустым началом обозначает хвост файла. Если просят ноль последних байтов, start окажется равен size, и сработает общая проверка на 416.",
    "tests": [
     {
      "input": "5000\nbytes=100-199",
      "expected": "206\nContent-Range: bytes 100-199/5000\n100"
     },
     {
      "input": "5000\nbytes=-50",
      "expected": "206\nContent-Range: bytes 4950-4999/5000\n50"
     },
     {
      "input": "300\nbytes=300-",
      "expected": "416\nContent-Range: bytes */300"
     }
    ]
   },
   {
    "q": "Составьте отчёт по журналу сервера.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 1000). Далее n строк «адрес МЕТОД путь код байты мс»: код, байты и миллисекунды — целые числа, пробелов внутри частей нет.\n\nВыходные данные:\nПять строк:\n«запросов: N, байтов: B»;\n«коды: 2xx=A 3xx=B 4xx=C 5xx=D»;\n«ошибки сервера: P%» — доля кодов 5xx с одним знаком после точки;\n«самый медленный путь: ПУТЬ (M мс)» — путь с наибольшим средним временем, среднее с одним знаком после точки; при равенстве берётся тот, что по алфавиту раньше;\n«подозрительные: …» — адреса, у которых не меньше трёх ответов 404, по алфавиту через запятую с пробелом, или «нет».",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter, defaultdict\n\nn = int(input())\ntotal = 0\nclasses = Counter()\nmissing = Counter()\ntimes = defaultdict(list)\nfor _ in range(n):\n    ip, method, path, code, size, ms = input().split()\n    total += int(size)\n    classes[code[0]] += 1\n    missing[ip] += code == \"404\"\n    times[path].append(int(ms))\n\naverage = {path: sum(t) / len(t) for path, t in times.items()}\nslow = min(average, key=lambda path: (-average[path], path))\nbad = sorted(ip for ip, count in missing.items() if count >= 3)\nprint(f\"запросов: {n}, байтов: {total}\")\nprint(\"коды:\", *(f\"{c}xx={classes[c]}\" for c in \"2345\"))\nprint(f\"ошибки сервера: {classes['5'] / n:.1%}\")\nprint(f\"самый медленный путь: {slow} ({average[slow]:.1f} мс)\")\nprint(\"подозрительные:\", \", \".join(bad) or \"нет\")",
    "method": "Counter для отсутствующего ключа возвращает 0, поэтому строку с кодами можно печатать без проверок. Ключ сортировки из пары «минус среднее, путь» решает сразу обе задачи: наибольшее время и алфавит при равенстве. Много ответов 404 одному адресу часто означает, что кто-то перебирает страницы в поисках уязвимых.",
    "tests": [
     {
      "input": "6\n1.1.1.1 GET / 200 500 10\n1.1.1.1 GET /report 500 20 900\n2.2.2.2 GET /admin 404 10 1\n2.2.2.2 GET /.env 404 10 1\n2.2.2.2 GET /backup.zip 404 10 1\n3.3.3.3 GET / 304 0 5",
      "expected": "запросов: 6, байтов: 550\nкоды: 2xx=1 3xx=1 4xx=3 5xx=1\nошибки сервера: 16.7%\nсамый медленный путь: /report (900.0 мс)\nподозрительные: 2.2.2.2"
     },
     {
      "input": "3\n9.9.9.9 GET /b 200 1 4\n9.9.9.9 GET /a 200 1 3\n9.9.9.9 GET /a 200 1 5",
      "expected": "запросов: 3, байтов: 3\nкоды: 2xx=3 3xx=0 4xx=0 5xx=0\nошибки сервера: 0.0%\nсамый медленный путь: /a (4.0 мс)\nподозрительные: нет"
     },
     {
      "input": "1\n5.5.5.5 POST /pay 503 0 30000",
      "expected": "запросов: 1, байтов: 0\nкоды: 2xx=0 3xx=0 4xx=0 5xx=1\nошибки сервера: 100.0%\nсамый медленный путь: /pay (30000.0 мс)\nподозрительные: нет"
     }
    ]
   },
   {
    "q": "Прочитайте запрос из потока байтов с проверкой размеров.\n\nВходные данные:\nПервая строка — два целых числа: предел заголовков и предел тела в байтах. Вторая строка — куски запроса в шестнадцатеричной записи через пробел (от 1 до 100 штук), в том порядке, в каком их отдаёт recv. После последнего куска клиент закрыл соединение.\n\nВыходные данные:\nОдна строка: «431», если заголовки (всё до пустой строки, без неё самой) длиннее предела; «400», если соединение закрыто раньше, чем пришла пустая строка или всё тело, либо Content-Length — не целое неотрицательное число; «413», если Content-Length больше предела тела. Если всё в порядке — «первая строка запроса | тело», где тело раскодировано из UTF-8 (может быть пустым; тогда после черты и пробела ничего нет). Если Content-Length нет, он равен 0. Лишние байты после тела не учитываются. Проверка идёт в порядке: пустая строка, размер заголовков, Content-Length.",
    "lang": "python",
    "starter": "",
    "solution": "def read_request(data, max_head, max_body):\n    head, blank, body = data.partition(b\"\\r\\n\\r\\n\")\n    if not blank:\n        return \"431\" if len(head) > max_head else \"400\"\n    if len(head) > max_head:\n        return \"431\"\n    first, *lines = head.decode(\"latin-1\").split(\"\\r\\n\")\n    length = \"0\"\n    for line in lines:\n        name, _, value = line.partition(\":\")\n        if name.lower() == \"content-length\":\n            length = value.strip()\n    if not (length.isascii() and length.isdigit()):\n        return \"400\"\n    size = int(length)\n    if size > max_body:\n        return \"413\"\n    if len(body) < size:\n        return \"400\"\n    return f\"{first} | {body[:size].decode('utf-8')}\"\n\nmax_head, max_body = map(int, input().split())\ndata = b\"\".join(bytes.fromhex(chunk) for chunk in input().split())\nprint(read_request(data, max_head, max_body))",
    "method": "В задаче все куски известны, поэтому их можно склеить; в сервере пределы проверяют во время чтения, не дожидаясь конца. Размер тела сравнивают с пределом до его чтения. isdigit вместе с isascii отсеивает и минус, и необычные цифры.",
    "tests": [
     {
      "input": "1000 100\n504f5354202f20485454502f312e310d0a436f6e74656e74 2d4c656e6774683a20360d0a0d0ad187d0 b0d0b9",
      "expected": "POST / HTTP/1.1 | чай"
     },
     {
      "input": "1000 3\n504f5354202f20485454502f312e310d0a436f6e74656e742d4c656e6774683a20360d0a0d0a616263646566",
      "expected": "413"
     },
     {
      "input": "1000 100\n474554202f20485454502f312e310d0a",
      "expected": "400"
     }
    ]
   },
   {
    "q": "Соберите сервер из этого урока и добавьте к нему свою возможность.\n\nЧто сделать:\nСоздайте webtools.py и myserver.py по тексту урока, папку public со страницей index.html, которая подключает файл стилей, и картинкой. Добавьте маршрут POST /api/notes: он принимает JSON вида {\"text\": \"…\"}, сохраняет заметку в список и отвечает кодом 201 с её номером; на неправильный JSON или пустой текст отвечает кодом 400. Добавьте GET /api/notes/{id}: он возвращает заметку или код 404. Проверьте сервер браузером и curl, в том числе попыткой выйти из папки с флагом --path-as-is.\n\nРезультат:\nСтраница открывается в браузере со стилями и картинкой. curl создаёт заметку и получает её обратно. Запросы к несуществующей заметке, с неправильным JSON и за пределы папки получают 404, 400 и 404, сервер после них продолжает работать, а в окне сервера видна строка журнала на каждый запрос.",
    "lang": "python",
    "starter": "",
    "check": false,
    "solution": "# Добавьте в myserver.py рядом с другими маршрутами.\nNOTES = {}\nLOCK = threading.Lock()\n\n@route(\"POST\", \"/api/notes\")\ndef add_note(request):\n    try:\n        text = json.loads(request.body)[\"text\"]\n    except (ValueError, KeyError, TypeError):\n        raise HttpError(400)\n    if not isinstance(text, str) or not text.strip():\n        raise HttpError(400)\n    with LOCK:\n        number = len(NOTES) + 1\n        NOTES[number] = text\n    return 201, {\"id\": number}\n\n@route(\"GET\", \"/api/notes/{id}\")\ndef get_note(request, id):\n    if not id.isdecimal() or int(id) not in NOTES:\n        raise HttpError(404)\n    return 200, {\"id\": int(id), \"text\": NOTES[int(id)]}\n\n# Проверка:\n# curl -i -d '{\"text\": \"купить чай\"}' http://127.0.0.1:8000/api/notes\n# curl -i http://127.0.0.1:8000/api/notes/1\n# curl -i -d 'oops' http://127.0.0.1:8000/api/notes\n# curl -i --path-as-is http://127.0.0.1:8000/../webtools.py",
    "method": "Обработчики не знают о сокетах: они возвращают код и данные или вызывают HttpError. Запросы идут в разных потоках, поэтому номер выдаём под замком, иначе две заметки могли бы получить один номер. Неправильный JSON и байты не в UTF-8 дают ошибки, которые наследуют ValueError."
   },
   {
    "q": "Итоговая модель сервера. Программа получает список файлов и запросы и печатает ответ на каждый запрос.\nПравила: методы GET и HEAD отдают файл; другие методы на существующий файл — код 405, на остальное — 404. Путь раскодируется один раз, «.» и «..» в нём разрешаются; выход выше корня — код 404. Путь с «/» на конце означает index.html в этой папке. Если файла нет, но есть папка с таким именем и в ней index.html, сервер отвечает 301 и новым адресом с «/» на конце. ETag файла — его версия; если в запросе он совпал, ответ 304.\n\nВходные данные:\nПервая строка — целое число f (от 1 до 30), далее f строк «путь версия размер», например /docs/index.html v3 500. Затем целое число q (от 1 до 30) и q строк «МЕТОД путь версия», где версия — значение If-None-Match или «-».\n\nВыходные данные:\nДля каждого запроса строка «код размер_тела», к коду 301 добавляется «Location: адрес» (раскодированный путь после разрешения точек), к 200 и 304 — «ETag: версия». Размер тела у всех кодов, кроме 200 для GET, равен 0. Последняя строка: «отправлено байтов: S, успешно: K из q», где успешными считаются коды меньше 400.",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import unquote\n\nfiles = {}\nfor _ in range(int(input())):\n    path, version, size = input().split()\n    files[path] = (version, int(size))\n\ndef resolve(path):\n    parts = []\n    for part in path.split(\"/\"):\n        if part == \"..\":\n            if not parts:\n                return None\n            parts.pop()\n        elif part not in (\"\", \".\"):\n            parts.append(part)\n    result = \"/\" + \"/\".join(parts)\n    folder = path.endswith((\"/\", \"/.\", \"/..\"))\n    return result + \"/\" if folder and parts else result\n\ndef respond(method, path, tag):\n    path = resolve(unquote(path))\n    if path is None:\n        return 404, 0, \"\"\n    name = path + \"index.html\" if path.endswith(\"/\") else path\n    if name not in files:\n        if method in (\"GET\", \"HEAD\") and path + \"/index.html\" in files:\n            return 301, 0, f\" Location: {path}/\"\n        return 404, 0, \"\"\n    if method not in (\"GET\", \"HEAD\"):\n        return 405, 0, \"\"\n    version, size = files[name]\n    if tag == version:\n        return 304, 0, f\" ETag: {version}\"\n    return 200, size if method == \"GET\" else 0, f\" ETag: {version}\"\n\ncount = int(input())\nsent = good = 0\nfor _ in range(count):\n    status, size, extra = respond(*input().split())\n    print(f\"{status} {size}{extra}\")\n    sent += size\n    good += status < 400\nprint(f\"отправлено байтов: {sent}, успешно: {good} из {count}\")",
    "method": "Вся логика собрана в функции respond: она получает данные запроса и возвращает код, размер и дополнение, поэтому её легко проверить. Точки разбираем стеком, а попытка уйти выше корня сразу даёт отказ. Перенаправление на адрес с косой чертой нужно, чтобы относительные ссылки на странице работали верно — вспомните urljoin.",
    "tests": [
     {
      "input": "3\n/index.html v1 100\n/docs/index.html v3 500\n/css/style.css a7 40\n7\nGET / -\nGET /docs -\nGET /docs/ v3\nHEAD /css/style.css -\nPOST /css/style.css -\nGET /css/../docs/index.html v2\nGET /../etc/passwd -",
      "expected": "200 100 ETag: v1\n301 0 Location: /docs/\n304 0 ETag: v3\n200 0 ETag: a7\n405 0\n200 500 ETag: v3\n404 0\nотправлено байтов: 600, успешно: 5 из 7"
     },
     {
      "input": "1\n/чай.txt 1 12\n3\nGET /%D1%87%D0%B0%D0%B9.txt -\nGET /%2e%2e/чай.txt -\nDELETE /nope -",
      "expected": "200 12 ETag: 1\n404 0\n404 0\nотправлено байтов: 12, успешно: 1 из 3"
     },
     {
      "input": "2\n/a/b/index.html x 7\n/a/b x2 9\n3\nGET /a/b -\nGET /a/b/c/.. -\nGET /a -",
      "expected": "200 9 ETag: x2\n200 7 ETag: x\n404 0\nотправлено байтов: 16, успешно: 2 из 3"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Как сервер узнаёт, что заголовки запроса закончились?",
    "o": [
     "По закрытию соединения",
     "По пустой строке",
     "По заголовку Content-Length",
     "По знаку «;» в конце строки"
    ],
    "a": 1,
    "e": "Последовательность \\r\\n\\r\\n отделяет заголовки от тела. Content-Length сообщает размер самого тела."
   },
   {
    "q": "Почему начало тела нельзя потерять при чтении заголовков?",
    "o": [
     "Сервер обязан прочитать тело раньше заголовков",
     "Оно часто приходит в том же куске, что и заголовки",
     "Клиент отправляет тело только один раз в минуту",
     "Без него нельзя узнать метод запроса"
    ],
    "a": 1,
    "e": "recv отдаёт байты без границ, поэтому остаток после пустой строки сохраняют."
   },
   {
    "q": "Адрес есть, но метод для него не подходит. Какой код вернуть?",
    "o": [
     "404 и заголовок Location",
     "405 и заголовок Allow",
     "400 и заголовок Accept",
     "500 без заголовков"
    ],
    "a": 1,
    "e": "Allow перечисляет методы, которые можно использовать с этим адресом."
   },
   {
    "q": "Что такое path traversal?",
    "o": [
     "Выход за пределы папки сайта через «..» в адресе",
     "Переход по ссылкам со страницы на страницу",
     "Перебор паролей по списку частых слов",
     "Поиск самого короткого пути между серверами"
    ],
    "a": 0,
    "e": "Так можно прочитать чужие файлы, если склеить папку и адрес без проверки."
   },
   {
    "q": "Почему проверка path.startswith(\"/srv/public\") ненадёжна?",
    "o": [
     "Она работает только в Windows",
     "Она не различает большие и маленькие буквы",
     "Она запрещает файлы во вложенных папках",
     "Она пропустит соседнюю папку /srv/public-old"
    ],
    "a": 3,
    "e": "Path.is_relative_to сравнивает части пути целиком, а не начало строки."
   },
   {
    "q": "Когда нужно раскодировать %2e%2e в пути?",
    "o": [
     "До проверки и только один раз",
     "После проверки, перед открытием файла",
     "До проверки и ещё раз после неё",
     "Никогда, браузер это уже сделал"
    ],
    "a": 0,
    "e": "Иначе проверка увидит безобидный текст, а файл откроется по другому пути."
   },
   {
    "q": "В обработчике случилась неожиданная ошибка. Что отправить клиенту?",
    "o": [
     "Код 500 с полным текстом исключения и стеком",
     "Код 200 с пустым телом, чтобы не пугать человека",
     "Код 500 с общими словами, а подробности — в журнал",
     "Ничего, сервер должен сразу завершить работу"
    ],
    "a": 2,
    "e": "В тексте ошибки могут быть пути, запросы и пароли, посторонним их не показывают."
   },
   {
    "q": "Чем ответ на HEAD отличается от ответа на GET?",
    "o": [
     "У него нет заголовков, а тело то же",
     "У него нет тела, а заголовки те же",
     "Content-Length у него всегда равен нулю",
     "Он всегда приходит с кодом 204"
    ],
    "a": 1,
    "e": "Так узнают размер и тип файла, не скачивая его."
   },
   {
    "q": "Зачем ограничивать размер заголовков и тела?",
    "o": [
     "Иначе браузер не сможет показать страницу",
     "Иначе нельзя посчитать Content-Length",
     "Иначе один клиент займёт всю память сервера",
     "Иначе соединение TCP само закроется"
    ],
    "a": 2,
    "e": "Пределы и время ожидания — обязательная защита от злых и сломанных клиентов."
   },
   {
    "q": "Почему путь в журнале обезвреживают перед записью?",
    "o": [
     "Перевод строки в нём создаст поддельную запись",
     "Длинный путь не поместится в строку журнала",
     "Русские буквы нельзя сохранить в файле",
     "Путь всегда содержит пароль пользователя"
    ],
    "a": 0,
    "e": "Посторонний может прислать %0A и приписать в журнал что угодно."
   }
  ]
 }
]);
