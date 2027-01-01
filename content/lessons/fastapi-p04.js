addLessons("fastapi", [
 {
  "id": "fa-4-5",
  "body": "## Две задачи: не пустить лишнее и всё видеть\nAPI открыт в интернет — и уже через час в него стучатся чужие программы: подбирают пароли, ищут забытые адреса, шлют тысячи запросов. А однажды ночью сервис замолчит, и вам понадобится понять почему.\n\nУрок состоит из двух половин:\n- **защита на границе**: CORS, ограничение запросов, заголовки;\n- **наблюдение**: журнал, идентификатор запроса, метрики.\n\nВход по токену и права вы уже умеете делать. Это главная защита, и всё из этого урока её дополняет, а не заменяет. Почти все средства здесь — middleware, поэтому начнём с их порядка.\n\n### Порядок middleware\nКаждый новый `add_middleware` оборачивает предыдущие, как слои луковицы. Тот, кто добавлен **последним**, увидит запрос первым, а ответ — последним:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\n@app.middleware(\"http\")\nasync def inner(request, call_next):\n    print(\"внутренний: запрос\")\n    response = await call_next(request)\n    print(\"внутренний: ответ\")\n    return response\n\n@app.middleware(\"http\")\nasync def outer(request, call_next):\n    print(\"внешний: запрос\")\n    response = await call_next(request)\n    print(\"внешний: ответ\")\n    return response\n\nTestClient(app).get(\"/\")\n# внешний: запрос\n# внутренний: запрос\n# внутренний: ответ\n# внешний: ответ\n```\nЕсли слой сам вернул ответ, внутренние слои и обработчик не работают. Поэтому CORS добавляют одним из последних. Иначе отказ, который вернул внешний слой, уйдёт без нужных заголовков, и браузер покажет «ошибка CORS» вместо настоящей причины.\n\n## CORS: настройка для жизни\nГлавное вы знаете: браузер не даёт чужой странице прочитать ответ, пока сервер не разрешит. Теперь подробная настройка:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.middleware.cors import CORSMiddleware\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\napp.add_middleware(\n    CORSMiddleware,\n    allow_origins=[\"https://app.example\"],\n    allow_origin_regex=r\"https://pr-\\d+\\.app\\.example\",\n    allow_credentials=True,\n    allow_methods=[\"GET\", \"DELETE\"],\n    allow_headers=[\"Authorization\"],\n    expose_headers=[\"X-Total-Count\"],\n    max_age=600,\n)\n\nclient = TestClient(app)\n\ndef ask(origin, method):\n    headers = {\"Origin\": origin, \"Access-Control-Request-Method\": method}\n    answer = client.options(\"/items\", headers=headers)\n    print(answer.status_code, answer.text)\n\nask(\"https://app.example\", \"DELETE\")          # 200 OK\nask(\"https://pr-17.app.example\", \"GET\")       # 200 OK\nask(\"https://app.example\", \"PUT\")             # 400 Disallowed CORS method\nask(\"https://evil.example\", \"GET\")            # 400 Disallowed CORS origin\n```\n- `allow_origin_regex` — шаблон для адресов, которые появляются сами, например пробных версий сайта. Строка должна подойти целиком. Точку обязательно пишут как `\\.`;\n- `allow_credentials=True` разрешает браузеру посылать cookies. Для токена в заголовке он не нужен;\n- `expose_headers` — какие ваши заголовки увидит скрипт страницы. Без этого `X-Total-Count` от него скрыт;\n- `max_age` — сколько секунд браузер помнит разрешение и не посылает `OPTIONS` снова.\n\n**Опасное сочетание** — `allow_origins=[\"*\"]` вместе с `allow_credentials=True`. В этом случае middleware подставляет в ответ любой присланный источник. Любой сайт сможет читать данные вошедшего человека с его cookies. Перечисляйте свои адреса явно.\n\nИ ещё одна загадка из практики. Обработчик упал, ответ `500` формирует самый внешний слой FastAPI, снаружи CORS. Заголовка разрешения в нём нет. Браузер пишет про CORS, а искать надо ошибку в журнале сервера.\n\n## Ограничение запросов\nОграничение частоты (rate limiting) защищает от подбора пароля и от одного клиента, который занял весь сервер. Лишним отвечают `429 Too Many Requests` и заголовком `Retry-After` — через сколько секунд повторить.\n\nСамый простой способ — **фиксированное окно**: считаем запросы клиента в текущей минуте. Сделаем его зависимостью, чтобы ставить на отдельные адреса:\n```python\nimport math\nimport time\nfrom fastapi import Depends, FastAPI, HTTPException, Request\nfrom fastapi.testclient import TestClient\n\nLIMIT, PERIOD = 3, 60\nwindows = {}\n\ndef rate_limit(request: Request):\n    client, now = request.client.host, time.time()\n    window = int(now // PERIOD)                       # номер текущей минуты\n    saved, count = windows.get(client, (window, 0))\n    count = count + 1 if saved == window else 1\n    windows[client] = (window, count)\n    if count > LIMIT:\n        wait = math.ceil((window + 1) * PERIOD - now)\n        raise HTTPException(429, \"Слишком часто\", headers={\"Retry-After\": str(wait)})\n\napp = FastAPI()\n\n@app.post(\"/login\", dependencies=[Depends(rate_limit)])\ndef login():\n    return {\"ok\": True}\n\nclient = TestClient(app)\nanswers = [client.post(\"/login\") for _ in range(5)]\nprint([a.status_code for a in answers])               # [200, 200, 200, 429, 429]\nprint(\"retry-after\" in answers[-1].headers)           # True\n```\nУ окна есть слабость: три запроса в конце минуты и три в начале следующей пройдут подряд. Скользящее окно и ведро с жетонами, знакомые вам по курсу о вебе, сглаживают это.\n\nСловарь живёт в одном процессе. Запустили четыре — лимит вырос вчетверо. Поэтому счётчик держат в Redis. Команда `incr` увеличивает число и возвращает новое, `expire` удалит ключ сам:\n```python\nimport time\n\nasync def allow(cache, client, limit=3, period=60):\n    key = f\"limit:{client}:{int(time.time() // period)}\"\n    async with cache.pipeline(transaction=True) as pipe:\n        pipe.incr(key)\n        pipe.expire(key, period)\n        count, _ = await pipe.execute()\n    return count <= limit\n```\n`pipeline` отправляет обе команды вместе, одной транзакцией. Пять вызовов подряд с настоящим Redis дали `[True, True, True, False, False]`.\n\n### Кто этот клиент\nЗа Nginx у всех запросов один адрес — адрес самого Nginx. Настоящий он пишет в заголовок `X-Forwarded-For`. Но заголовок может прислать кто угодно, и верить ему можно, только если запрос пришёл от **вашего** прокси. Uvicorn по умолчанию верит лишь прокси на том же компьютере. Другие адреса перечисляют явно:\n```bash\nfastapi run main.py --forwarded-allow-ips 10.0.0.2\n```\nЗначение `*` означает «верить всем». Если приложение доступно снаружи напрямую, злоумышленник подставит любой адрес и обойдёт лимит.\n\nЧто ограничивать строже всего: вход, восстановление пароля, отправку писем и СМС, тяжёлые отчёты. Для входа считайте попытки и по адресу, и по логину: подбирать один пароль могут с тысячи адресов.\n\n## Заголовки\nНесколько заголовков ответа просят браузер вести себя осторожнее. Добавим их все одним middleware, а заодно проверим, для какого имени пришёл запрос:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.middleware.trustedhost import TrustedHostMiddleware\nfrom fastapi.testclient import TestClient\n\nSECURITY_HEADERS = {\n    \"X-Content-Type-Options\": \"nosniff\",\n    \"X-Frame-Options\": \"DENY\",\n    \"Referrer-Policy\": \"no-referrer\",\n    \"Strict-Transport-Security\": \"max-age=31536000\",\n}\n\napp = FastAPI()\napp.add_middleware(TrustedHostMiddleware, allowed_hosts=[\"api.example\"])\n\n@app.middleware(\"http\")\nasync def security_headers(request, call_next):\n    response = await call_next(request)\n    response.headers.update(SECURITY_HEADERS)\n    return response\n\n@app.get(\"/\")\ndef home():\n    return \"ok\"\n\nclient = TestClient(app, base_url=\"https://api.example\")\ngood = client.get(\"/\")\nbad = client.get(\"/\", headers={\"Host\": \"evil.example\"})\nprint(good.status_code, good.headers[\"x-frame-options\"])      # 200 DENY\nprint(bad.status_code, bad.text)                              # 400 Invalid host header\n```\n- `X-Content-Type-Options: nosniff` — не угадывать тип файла по содержимому;\n- `X-Frame-Options: DENY` — не показывать страницу внутри чужой рамки;\n- `Referrer-Policy` — не сообщать другим сайтам, откуда пришёл человек;\n- `Strict-Transport-Security` — год ходить сюда только по HTTPS. Включайте, когда HTTPS точно работает: отменить быстро нельзя;\n- `Content-Security-Policy` — откуда странице можно брать скрипты. Самый сильный заголовок, но строгая политика сломает `/docs`: его скрипты загружаются с другого сайта.\n\n`TrustedHostMiddleware` отвергает чужой `Host`. Без него ссылка «восстановить пароль», собранная из этого заголовка, может увести человека на поддельный сайт. Ответам с личными данными добавляют `Cache-Control: no-store`, чтобы их не сохранил общий кеш.\n\n## Структурный журнал\nСтрока «заказ 7 не найден» понятна человеку, но попробуйте найти по миллиону таких строк все ошибки одного клиента. В **структурном журнале** каждая запись — JSON с полями. Программы вроде Loki или Elasticsearch собирают их и ищут по любому полю.\n\nСтандартному `logging` достаточно дать свой форматтер:\n```python\nimport json\nimport logging\nimport sys\n\nclass JsonFormatter(logging.Formatter):\n    def format(self, record):\n        data = {\"level\": record.levelname, \"message\": record.getMessage()}\n        data.update(getattr(record, \"data\", {}))\n        if record.exc_info:\n            data[\"error\"] = self.formatException(record.exc_info)\n        return json.dumps(data, ensure_ascii=False)\n\nhandler = logging.StreamHandler(sys.stdout)\nhandler.setFormatter(JsonFormatter())\nlog = logging.getLogger(\"shop\")\nlog.addHandler(handler)\nlog.setLevel(logging.INFO)\n\nlog.info(\"заказ создан\", extra={\"data\": {\"order_id\": 7, \"total\": 450}})\nlog.warning(\"плохое имя: %s\", \"Оля\\nlevel=ERROR всё пропало\")\n# {\"level\": \"INFO\", \"message\": \"заказ создан\", \"order_id\": 7, \"total\": 450}\n# {\"level\": \"WARNING\", \"message\": \"плохое имя: Оля\\nlevel=ERROR всё пропало\"}\n```\nСловарь из `extra` становится атрибутами записи, мы кладём туда одно поле `data`. Вторая запись показывает ещё одну пользу JSON: перевод строки остался внутри кавычек, и подделать отдельную запись не выйдет. В настоящем форматтере добавьте и время. Готовая библиотека для такого журнала — `structlog`.\n\nПравила хорошего журнала:\n- пишите в стандартный вывод. Собирать и хранить записи — забота сервера;\n- **никогда** не пишите пароли, токены, номера карт и тело запроса целиком;\n- `log.exception` внутри `except` добавляет путь ошибки;\n- уровень `ERROR` — только для того, что требует вмешательства. Ошибка `404` клиента — это не она.\n\n## Идентификатор запроса\nСервер обрабатывает сотню запросов сразу, и записи перемешаны. Чтобы собрать историю одного запроса, ему дают номер и ставят его в каждую запись. Передавать номер параметром во все функции неудобно. Поможет `ContextVar` из модуля `contextvars` — переменная, у которой **в каждой задаче asyncio своё значение**:\n```python\nimport re\nimport uuid\nfrom contextvars import ContextVar\nfrom fastapi import FastAPI, Request\nfrom fastapi.testclient import TestClient\n\nrequest_id = ContextVar(\"request_id\", default=\"-\")\n\ndef write(text):\n    print(f\"[{request_id.get()}] {text}\")\n\napp = FastAPI()\n\n@app.middleware(\"http\")\nasync def add_request_id(request: Request, call_next):\n    given = request.headers.get(\"X-Request-ID\", \"\")\n    number = given if re.fullmatch(r\"[A-Za-z0-9-]{8,64}\", given) else uuid.uuid4().hex\n    token = request_id.set(number)\n    try:\n        response = await call_next(request)\n    finally:\n        request_id.reset(token)\n    response.headers[\"X-Request-ID\"] = number\n    return response\n\n@app.get(\"/orders/{order_id}\")\ndef read_order(order_id: int):\n    write(\"ищем заказ\")\n    return order_id\n\nclient = TestClient(app)\nanswer = client.get(\"/orders/7\", headers={\"X-Request-ID\": \"front-0001\"})\nprint(answer.headers[\"x-request-id\"])\nprint(len(client.get(\"/health\", headers={\"X-Request-ID\": \"x\\ty\"}).headers[\"x-request-id\"]))\n# [front-0001] ищем заказ\n# front-0001\n# 32\n```\nМетод `set` возвращает метку, по которой `reset` вернёт прежнее значение. Номер виден и в обработчике `def`, хотя тот работает в другом потоке: FastAPI копирует туда контекст. В настоящем журнале `request_id.get()` вызывают внутри `JsonFormatter`.\n\nПрисланный номер проверяем: чужой текст не должен попасть в журнал без разбора. При вызове другого сервиса номер передают дальше тем же заголовком, и тогда историю видно через всю систему. Клиенту в ответе `500` тоже полезно показать номер: он назовёт его поддержке.\n\n## Метрики\nЖурнал отвечает «что случилось с этим запросом», а **метрики** — «как дела у сервиса в целом». Это числа, которые регулярно собирает программа **Prometheus**: раз в несколько секунд она читает адрес `/metrics`. Графики потом рисует Grafana. Библиотека ставится командой `pip install prometheus-client`:\n```python\nimport time\nfrom fastapi import FastAPI, Request\nfrom fastapi.testclient import TestClient\nfrom prometheus_client import Counter, Histogram, make_asgi_app\n\nREQUESTS = Counter(\"http_requests_total\", \"Запросы\", [\"method\", \"route\", \"status\"])\nSECONDS = Histogram(\"http_request_seconds\", \"Время ответа\", [\"route\"], buckets=[0.1, 0.5, 1])\napp = FastAPI()\n\n@app.middleware(\"http\")\nasync def measure(request: Request, call_next):\n    start, status = time.perf_counter(), 500\n    try:\n        response = await call_next(request)\n        status = response.status_code\n        return response\n    finally:\n        route = getattr(request.scope.get(\"route\"), \"path\", \"other\")\n        REQUESTS.labels(request.method, route, status).inc()\n        SECONDS.labels(route).observe(time.perf_counter() - start)\n\n@app.get(\"/books/{book_id}\")\ndef read_book(book_id: int):\n    return book_id\n\napp.mount(\"/metrics\", make_asgi_app())\nclient = TestClient(app)\nfor value in (1, 2, \"x\"):\n    client.get(f\"/books/{value}\")\nfor line in client.get(\"/metrics/\").text.splitlines():\n    if line.startswith((\"http_requests_total{\", \"http_request_seconds_bucket{\")):\n        print(line)\n# http_requests_total{method=\"GET\",route=\"/books/{book_id}\",status=\"200\"} 2.0\n# http_requests_total{method=\"GET\",route=\"/books/{book_id}\",status=\"422\"} 1.0\n# http_request_seconds_bucket{le=\"0.1\",route=\"/books/{book_id}\"} 3.0\n# http_request_seconds_bucket{le=\"0.5\",route=\"/books/{book_id}\"} 3.0\n# http_request_seconds_bucket{le=\"1.0\",route=\"/books/{book_id}\"} 3.0\n# http_request_seconds_bucket{le=\"+Inf\",route=\"/books/{book_id}\"} 3.0\n```\n- `Counter` только растёт: запросы, ошибки. `Gauge` ходит вверх и вниз: длина очереди, открытые соединения;\n- `Histogram` раскладывает времена по корзинам. Корзина `le=\"0.5\"` считает все ответы **не дольше** 0,5 секунды, в том числе те, что уложились в 0,1. По ним вычисляют p95.\n\nСамая частая ошибка — взять меткой настоящий путь: `/books/1`, `/books/2`… Каждое сочетание меток — отдельный ряд чисел, и миллион книг переполнит память. Поэтому мы берём **шаблон** маршрута. По той же причине метками не делают номер пользователя и запроса.\n\nСледите прежде всего за тремя числами: сколько запросов, какая доля ошибок `5xx`, сколько длится ответ. На них ставят **оповещения**: «ошибок больше 2 % пять минут подряд». Адрес `/metrics` закройте от посторонних, например в Nginx. При нескольких процессах у каждого свои счётчики, и `prometheus_client` нужно включить многопроцессный режим.\n\n## Типичные ошибки\n- Считают CORS защитой от чужих программ: `curl` его не замечает.\n- Верят `X-Forwarded-For` от любого клиента.\n- Хранят счётчики лимита в памяти и запускают несколько процессов.\n- Пишут в журнал заголовок `Authorization` целиком.\n- Возвращают клиенту текст внутренней ошибки вместе с путями файлов.\n\n## Итоги\n- Последний добавленный middleware — самый внешний.\n- CORS перечисляет свои источники явно, `*` с cookies опасен.\n- Лимит отвечает `429` и `Retry-After`, общий счётчик живёт в Redis.\n- Журнал — JSON без секретов, у каждой записи есть номер запроса.\n- Метрики показывают количество, ошибки и время; метка — шаблон маршрута, а не путь.",
  "tasks": [
   {
    "q": "Напишите ограничитель с фиксированным окном. Время делится на окна по period секунд: от 0 до period − 1, от period до 2·period − 1 и так далее. В каждом окне клиенту разрешено не больше limit запросов.\n\nВходные данные:\nВ первой строке два целых числа: limit (от 1 до 1000) и period (от 1 до 3600). Во второй — целое число n (от 1 до 200). Далее n строк «время клиент»: целое время от 0 до 1000000 по неубыванию и имя без пробелов.\n\nВыходные данные:\nДля каждого запроса строка: «200 осталось K», где K — сколько ещё запросов можно в этом окне, или «429 через S», где S — сколько секунд до начала следующего окна.",
    "lang": "python",
    "starter": "",
    "solution": "limit, period = map(int, input().split())\ncounts = {}\nfor _ in range(int(input())):\n    now, client = input().split()\n    now = int(now)\n    key = (client, now // period)\n    counts[key] = counts.get(key, 0) + 1\n    if counts[key] <= limit:\n        print(\"200 осталось\", limit - counts[key])\n    else:\n        print(\"429 через\", period - now % period)",
    "method": "Номер окна — целая часть от деления времени на период. Он входит в ключ, поэтому с новым окном счёт начинается сам. Так же устроен ключ в Redis, только старые ключи там удаляет expire.",
    "tests": [
     {
      "input": "2 60\n5\n0 anna\n10 anna\n15 anna\n15 oleg\n60 anna",
      "expected": "200 осталось 1\n200 осталось 0\n429 через 45\n200 осталось 1\n200 осталось 1"
     },
     {
      "input": "1 10\n2\n9 bot\n10 bot",
      "expected": "200 осталось 0\n200 осталось 0"
     },
     {
      "input": "1 30\n3\n31 a\n31 a\n59 a",
      "expected": "200 осталось 0\n429 через 29\n429 через 1"
     }
    ]
   },
   {
    "q": "Покажите, через какие слои пройдёт запрос. Слои перечислены в порядке вызовов add_middleware. Некоторые сами отвечают на запрос и внутрь его не пускают.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). Далее n строк «имя решение»: имя слоя без пробелов и слово pass (пропускает) или код ответа — целое число от 400 до 503.\n\nВыходные данные:\nПуть по одному шагу на строке: «-> имя», когда слой получил запрос, «обработчик 200», если запрос дошёл, «стоп имя код», если слой ответил сам, и «<- имя», когда ответ прошёл через слой обратно. Слой, который ответил сам, строку «<-» не печатает.",
    "lang": "python",
    "starter": "",
    "solution": "layers = [input().split() for _ in range(int(input()))]\npassed = []\nfor name, decision in reversed(layers):\n    print(\"->\", name)\n    if decision != \"pass\":\n        print(\"стоп\", name, decision)\n        break\n    passed.append(name)\nelse:\n    print(\"обработчик 200\")\nfor name in reversed(passed):\n    print(\"<-\", name)",
    "method": "Последний добавленный слой внешний, поэтому список читаем с конца. Ответ возвращается только через те слои, которые запрос уже прошёл, и в обратном порядке. Ветка else у цикла срабатывает, если break не было, то есть запрос дошёл до обработчика.",
    "tests": [
     {
      "input": "3\nmetrics pass\nauth pass\ncors pass",
      "expected": "-> cors\n-> auth\n-> metrics\nобработчик 200\n<- metrics\n<- auth\n<- cors"
     },
     {
      "input": "3\nmetrics pass\nlimit 429\ncors pass",
      "expected": "-> cors\n-> limit\nстоп limit 429\n<- cors"
     },
     {
      "input": "1\nhost 400",
      "expected": "-> host\nстоп host 400"
     }
    ]
   },
   {
    "q": "Определите настоящий адрес клиента. Каждый прокси дописывает в конец X-Forwarded-For адрес того, от кого получил запрос. Верить можно только записям своих прокси. Идите от конца цепочки к началу: первый адрес, который не принадлежит своим прокси, и есть клиент.\n\nВходные данные:\nТри строки. Первая — адреса своих прокси через пробел. Вторая — адрес того, кто подключился к приложению. Третья — значение X-Forwarded-For: адреса через запятую, возможно с пробелами, или «-», если заголовка нет.\n\nВыходные данные:\nОдна строка «клиент: АДРЕС». Если подключился не свой прокси, заголовку верить нельзя, клиент — сам подключившийся. Если все адреса цепочки свои, выведите самый первый из них.",
    "lang": "python",
    "starter": "",
    "solution": "trusted = set(input().split())\npeer = input().strip()\nheader = input().strip()\n\nchain = [] if header == \"-\" else [part.strip() for part in header.split(\",\")]\nchain.append(peer)\nclient = chain[0]\nfor address in reversed(chain):\n    if address not in trusted:\n        client = address\n        break\nprint(\"клиент:\", client)",
    "method": "Подключившийся адрес известен точно, его не подделать. Дальше доверие передаётся по цепочке: свой прокси записал честно, а чужой мог написать что угодно. Поэтому первый слева адрес брать нельзя: его легко прислать самому и обойти лимит.",
    "tests": [
     {
      "input": "10.0.0.2 10.0.0.3\n10.0.0.2\n1.1.1.1, 203.0.113.7, 10.0.0.3",
      "expected": "клиент: 203.0.113.7"
     },
     {
      "input": "10.0.0.2\n198.51.100.9\n1.1.1.1",
      "expected": "клиент: 198.51.100.9"
     },
     {
      "input": "10.0.0.2\n10.0.0.2\n-",
      "expected": "клиент: 10.0.0.2"
     }
    ]
   },
   {
    "q": "Постройте гистограмму времени ответа в виде корзин Prometheus и оцените долю быстрых ответов.\n\nВходные данные:\nДве строки. В первой от 1 до 10 границ корзин через пробел — целые миллисекунды по возрастанию. Во второй от 1 до 1000 времён ответа через пробел — целые миллисекунды от 0 до 100000.\n\nВыходные данные:\nДля каждой границы строка «le=ГРАНИЦА: K», где K — сколько ответов не дольше неё. Затем «le=+Inf: N» — число всех ответов. Последняя строка — «быстрых: P%» — доля ответов из первой корзины, с одним знаком после точки.",
    "lang": "python",
    "starter": "",
    "solution": "from bisect import bisect_right\n\nbounds = list(map(int, input().split()))\ntimes = sorted(map(int, input().split()))\ncounts = [bisect_right(times, bound) for bound in bounds]\nfor bound, count in zip(bounds, counts):\n    print(f\"le={bound}: {count}\")\nprint(f\"le=+Inf: {len(times)}\")\nprint(f\"быстрых: {counts[0] / len(times) * 100:.1f}%\")",
    "method": "Корзины накопительные: в каждую входят и все более быстрые ответы. В отсортированном списке число значений не больше границы сразу даёт bisect_right. Можно обойтись и обычным подсчётом с суммой — ответ тот же.",
    "tests": [
     {
      "input": "100 500 1000\n20 90 100 300 1500",
      "expected": "le=100: 3\nle=500: 4\nle=1000: 4\nle=+Inf: 5\nбыстрых: 60.0%"
     },
     {
      "input": "50\n51",
      "expected": "le=50: 0\nle=+Inf: 1\nбыстрых: 0.0%"
     },
     {
      "input": "10 20\n5 6 7",
      "expected": "le=10: 3\nle=20: 3\nle=+Inf: 3\nбыстрых: 100.0%"
     }
    ]
   },
   {
    "q": "Уберите секреты перед записью в журнал. Запись приходит как JSON, секрет может лежать на любой глубине.\n\nВходные данные:\nДве строки. Первая — секретные ключи через пробел, маленькими буквами. Вторая — JSON-объект, внутри могут быть объекты, списки, строки, числа, true, false и null.\n\nВыходные данные:\nТот же JSON одной строкой (json.dumps с ensure_ascii=False). Значение любого секретного ключа заменено строкой \"***\", каким бы оно ни было. Регистр букв в ключах не важен.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nsecret = set(input().split())\n\ndef clean(value):\n    if isinstance(value, dict):\n        return {\n            key: \"***\" if key.lower() in secret else clean(item)\n            for key, item in value.items()\n        }\n    if isinstance(value, list):\n        return [clean(item) for item in value]\n    return value\n\nprint(json.dumps(clean(json.loads(input())), ensure_ascii=False))",
    "method": "Функция повторяет устройство JSON: словарь, список или простое значение. Она строит новый объект и не портит исходный: он ещё нужен программе. Такую чистку ставят в форматтер, в одно место, а не надеются на память каждого автора.",
    "tests": [
     {
      "input": "password token\n{\"user\": \"anna\", \"password\": \"qwerty\", \"age\": 30}",
      "expected": "{\"user\": \"anna\", \"password\": \"***\", \"age\": 30}"
     },
     {
      "input": "authorization card\n{\"headers\": {\"Authorization\": \"Bearer abc\", \"Accept\": \"*/*\"}, \"orders\": [{\"card\": {\"number\": \"4111\"}}, {\"id\": 2}]}",
      "expected": "{\"headers\": {\"Authorization\": \"***\", \"Accept\": \"*/*\"}, \"orders\": [{\"card\": \"***\"}, {\"id\": 2}]}"
     },
     {
      "input": "token\n{\"ok\": true, \"note\": \"token потерян\", \"next\": null}",
      "expected": "{\"ok\": true, \"note\": \"token потерян\", \"next\": null}"
     }
    ]
   },
   {
    "q": "Сделайте журнал с идентификатором запроса на ContextVar. Запросы выполняются одновременно, и каждая запись должна получить номер своего запроса. Присланный номер годится, если в нём от 4 до 12 символов и все они — латинские буквы, цифры или дефис. Иначе сервер выдаёт свой: gen-1, gen-2 и так далее по порядку запросов.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Далее n строк «путь номер»: путь без пробелов и присланный номер без пробелов.\n\nВыходные данные:\nСначала для каждого запроса по порядку строка «[номер] начало путь», затем для каждого по порядку строка «[номер] конец путь». Функция handle уже написана, менять её не нужно.",
    "lang": "python",
    "starter": "import asyncio\nimport re\nfrom contextvars import ContextVar\n\nrequest_id = ContextVar(\"request_id\", default=\"-\")\n\ndef log(text):\n    print(text)\n\nasync def handle(path):\n    log(f\"начало {path}\")\n    await asyncio.sleep(0)\n    log(f\"конец {path}\")",
    "solution": "import asyncio\nimport re\nfrom contextvars import ContextVar\n\nrequest_id = ContextVar(\"request_id\", default=\"-\")\n\ndef log(text):\n    print(f\"[{request_id.get()}] {text}\")\n\nasync def handle(path):\n    log(f\"начало {path}\")\n    await asyncio.sleep(0)\n    log(f\"конец {path}\")\n\nasync def middleware(path, number):\n    token = request_id.set(number)\n    try:\n        await handle(path)\n    finally:\n        request_id.reset(token)\n\nasync def main():\n    created = 0\n    requests = []\n    for _ in range(int(input())):\n        path, number = input().split()\n        if not re.fullmatch(r\"[A-Za-z0-9-]{4,12}\", number):\n            created += 1\n            number = f\"gen-{created}\"\n        requests.append(middleware(path, number))\n    await asyncio.gather(*requests)\n\nasyncio.run(main())",
    "method": "gather превращает каждую корутину в задачу со своей копией контекста, поэтому set в одной не виден другим. С обычной глобальной переменной все строки «конец» получили бы номер последнего запроса. fullmatch проверяет строку целиком, в отличие от match.",
    "tests": [
     {
      "input": "2\n/books front-01\n/orders front-02",
      "expected": "[front-01] начало /books\n[front-02] начало /orders\n[front-01] конец /books\n[front-02] конец /orders"
     },
     {
      "input": "3\n/a x\n/b good-1\n/c плохой",
      "expected": "[gen-1] начало /a\n[good-1] начало /b\n[gen-2] начало /c\n[gen-1] конец /a\n[good-1] конец /b\n[gen-2] конец /c"
     },
     {
      "input": "1\n/health abcdefghijklm",
      "expected": "[gen-1] начало /health\n[gen-1] конец /health"
     }
    ]
   },
   {
    "q": "Соберите счётчик http_requests_total из журнала. Меткой служит не сам путь, а шаблон маршрута. Если подходят несколько шаблонов, берётся тот, что раньше в списке.\n\nВходные данные:\nВ первой строке целое число r (от 1 до 30), далее r строк — шаблоны, например /books/{id}. Часть в фигурных скобках означает любой непустой кусок пути без косой черты. Затем целое число n (от 1 до 500) и n строк «МЕТОД путь код».\n\nВыходные данные:\nСтроки вида «МЕТОД шаблон код: количество», отсортированные по алфавиту. Если ни один шаблон не подошёл, вместо него стоит other. Последняя строка — «ошибок 5xx: P%», доля ответов с кодом от 500 до 599 с одним знаком после точки.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\ndef match(template, path):\n    left, right = template.split(\"/\"), path.split(\"/\")\n    return len(left) == len(right) and all(\n        b if a.startswith(\"{\") and a.endswith(\"}\") else a == b\n        for a, b in zip(left, right)\n    )\n\ntemplates = [input().strip() for _ in range(int(input()))]\ncounter = Counter()\nfailed = 0\nn = int(input())\nfor _ in range(n):\n    method, path, status = input().split()\n    route = next((t for t in templates if match(t, path)), \"other\")\n    counter[f\"{method} {route} {status}\"] += 1\n    failed += status.startswith(\"5\")\nfor key in sorted(counter):\n    print(f\"{key}: {counter[key]}\")\nprint(f\"ошибок 5xx: {failed / n * 100:.1f}%\")",
    "method": "Сравниваем пути по кускам: число кусков должно совпасть, а обычные куски быть равны. Метка other защищает от сканеров, которые перебирают тысячи случайных адресов. Без неё каждый такой адрес завёл бы в Prometheus свой ряд.",
    "tests": [
     {
      "input": "2\n/books\n/books/{id}\n5\nGET /books/1 200\nGET /books/2 200\nGET /books/99 404\nPOST /books 500\nGET /wp-admin 404",
      "expected": "GET /books/{id} 200: 2\nGET /books/{id} 404: 1\nGET other 404: 1\nPOST /books 500: 1\nошибок 5xx: 20.0%"
     },
     {
      "input": "2\n/users/me\n/users/{id}\n3\nGET /users/me 200\nGET /users/7 200\nGET /users/ 404",
      "expected": "GET /users/me 200: 1\nGET /users/{id} 200: 1\nGET other 404: 1\nошибок 5xx: 0.0%"
     },
     {
      "input": "1\n/a/{x}/b\n2\nGET /a/1/b 502\nGET /a/2/b 503",
      "expected": "GET /a/{x}/b 502: 1\nGET /a/{x}/b 503: 1\nошибок 5xx: 100.0%"
     }
    ]
   },
   {
    "q": "Расследуйте сбой по структурному журналу. Записи разных запросов перемешаны. Найдите запросы, в которых была ошибка, и покажите их историю.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 300). Далее n строк. Строка — JSON с полями request_id, level, message или испорченный текст (не JSON), который надо пропустить.\n\nВыходные данные:\nДля каждого запроса, где есть запись с уровнем ERROR, в порядке его первой записи: строка «request_id: k записей», затем все его сообщения по порядку в виде «  LEVEL message» (два пробела в начале). Если ошибок нет, выведите «ошибок нет». В конце строка «пропущено: s» — число испорченных строк.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nhistory = {}\nskipped = 0\nfor _ in range(int(input())):\n    try:\n        record = json.loads(input())\n    except json.JSONDecodeError:\n        skipped += 1\n        continue\n    history.setdefault(record[\"request_id\"], []).append((record[\"level\"], record[\"message\"]))\n\nfound = False\nfor number, records in history.items():\n    if any(level == \"ERROR\" for level, _ in records):\n        found = True\n        print(f\"{number}: {len(records)} записей\")\n        for level, message in records:\n            print(f\"  {level} {message}\")\nif not found:\n    print(\"ошибок нет\")\nprint(\"пропущено:\", skipped)",
    "method": "Сначала раскладываем записи по запросам, потом отбираем запросы с ошибкой. Важны и записи до неё: они показывают, что к ней привело. Испорченная строка не останавливает разбор, но её считаем, чтобы потеря не прошла незаметно.",
    "tests": [
     {
      "input": "5\n{\"request_id\": \"a1\", \"level\": \"INFO\", \"message\": \"ищем заказ\"}\n{\"request_id\": \"b2\", \"level\": \"INFO\", \"message\": \"вход\"}\n{\"request_id\": \"a1\", \"level\": \"WARNING\", \"message\": \"база отвечает медленно\"}\n{\"request_id\": \"b2\", \"level\": \"INFO\", \"message\": \"готово\"}\n{\"request_id\": \"a1\", \"level\": \"ERROR\", \"message\": \"таймаут\"}",
      "expected": "a1: 3 записей\n  INFO ищем заказ\n  WARNING база отвечает медленно\n  ERROR таймаут\nпропущено: 0"
     },
     {
      "input": "2\nKilled\n{\"request_id\": \"c3\", \"level\": \"INFO\", \"message\": \"ok\"}",
      "expected": "ошибок нет\nпропущено: 1"
     },
     {
      "input": "3\n{\"request_id\": \"x\", \"level\": \"ERROR\", \"message\": \"первая\"}\n{\"request_id\": \"y\", \"level\": \"ERROR\", \"message\": \"вторая\"}\n{\"request_id\": \"x\"",
      "expected": "x: 1 записей\n  ERROR первая\ny: 1 записей\n  ERROR вторая\nпропущено: 1"
     }
    ]
   },
   {
    "q": "Напишите middleware, который добавляет к каждому ответу два заголовка: X-Content-Type-Options со значением nosniff и Cache-Control со значением no-store.\n\nЧто нужно написать:\nКод на Python. Приложение app уже создано, его объявлять не нужно. Используйте декоратор @app.middleware(\"http\") и асинхронную функцию с параметрами request и call_next. Функция дожидается ответа, добавляет заголовки и возвращает ответ.",
    "lang": "text",
    "starter": "",
    "solution": "@app.middleware(\"http\")\nasync def security_headers(request, call_next):\n    response = await call_next(request)\n    response.headers[\"X-Content-Type-Options\"] = \"nosniff\"\n    response.headers[\"Cache-Control\"] = \"no-store\"\n    return response",
    "method": "Сначала нужен готовый ответ, поэтому await call_next стоит до заголовков. Забытый return оставит клиента без ответа: middleware вернёт None, и сервер сообщит об ошибке. Имена заголовков не зависят от регистра.",
    "tests": [
     {
      "check": "/@app\\.middleware\\(\\s*[\"']http[\"']\\s*\\)\\s*\\n\\s*async\\s+def\\s+\\w+\\(\\s*request\\b[^,)]*,\\s*call_next\\b[^)]*\\)/.test(code)",
      "label": "Асинхронная функция зарегистрирована через @app.middleware(\"http\")"
     },
     {
      "check": "(() => { const m = code.match(/(\\w+)\\s*=\\s*await\\s+call_next\\(\\s*request\\s*\\)/); return !!m && new RegExp(\"return\\\\s+\" + m[1] + \"\\\\b\").test(code) && code.search(/\\.headers\\b/) > m.index; })()",
      "label": "Ответ получен через await и возвращён"
     },
     {
      "check": "/[\"']x-content-type-options[\"']\\s*(\\]\\s*=|:|,)\\s*[\"']nosniff[\"']/i.test(code) && /[\"']cache-control[\"']\\s*(\\]\\s*=|:|,)\\s*[\"']no-store[\"']/i.test(code) && /\\.headers(\\[|\\.update\\(|\\.setdefault\\()/.test(code)",
      "label": "Оба заголовка поставлены с верными значениями"
     }
    ]
   },
   {
    "q": "Добавьте наблюдение и защиту в своё приложение FastAPI.\n\nЧто сделать:\nПодключите CORS со своим источником, JSON-журнал в стандартный вывод, middleware с X-Request-ID, зависимость rate_limit на адрес входа (не больше пяти попыток в минуту) и счётчик запросов на /metrics. Сделайте обработчик, который падает с ошибкой, и обработчик исключений, который отвечает 500 с номером запроса, но без текста ошибки. Отправьте с помощью curl -i обычный запрос, шесть попыток входа подряд и запрос к сломанному адресу.\n\nРезультат:\nШестая попытка входа получает 429 и Retry-After. В ответе 500 есть номер, и по нему в журнале находится запись с путём ошибки. В журнале нет паролей и токенов, а на /metrics видны счётчики с шаблонами маршрутов.",
    "lang": "python",
    "starter": "",
    "solution": "@app.exception_handler(Exception)\nasync def unexpected(request, error):\n    number = getattr(request.state, \"request_id\", \"-\")\n    log.error(\"неожиданная ошибка\", exc_info=error, extra={\"data\": {\"request_id\": number}})\n    return JSONResponse(\n        {\"detail\": \"Внутренняя ошибка\", \"request_id\": number},\n        status_code=500,\n    )",
    "method": "Обработчик для Exception работает в самом внешнем слое, когда middleware уже завершился и ContextVar сброшен. Поэтому middleware кладёт номер ещё и в request.state.request_id. Клиент видит только номер, а подробности остаются в журнале.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "Middleware A добавлен первым, B — вторым. Кто первым увидит запрос?",
    "o": [
     "A, потому что он добавлен раньше",
     "Оба одновременно, порядок не определён",
     "B, потому что последний добавленный — внешний",
     "Тот, чьё имя раньше по алфавиту"
    ],
    "a": 2,
    "e": "Каждый новый слой оборачивает предыдущие. Ответ идёт обратно: сначала A, потом B."
   },
   {
    "q": "Чем опасны allow_origins=[\"*\"] вместе с allow_credentials=True?",
    "o": [
     "Любой сайт сможет читать ответы с cookies человека",
     "Приложение не запустится с такой настройкой",
     "Браузер перестанет отправлять запросы OPTIONS",
     "Запросы из программы curl будут отклонены"
    ],
    "a": 0,
    "e": "Middleware вернёт в разрешении любой присланный источник. Перечисляйте свои адреса явно."
   },
   {
    "q": "Браузер сообщает об ошибке CORS только тогда, когда обработчик падает. Почему?",
    "o": [
     "CORS запрещает серверу отвечать кодом 500",
     "Ответ 500 создан снаружи CORS и не имеет его заголовков",
     "Браузер сам заменяет любую ошибку на ошибку CORS",
     "Упавший обработчик удаляет настройки middleware"
    ],
    "a": 1,
    "e": "Настоящую причину ищите в журнале сервера, а не в настройках CORS."
   },
   {
    "q": "Какой ответ получает клиент, превысивший частоту запросов?",
    "o": [
     "403 и заголовок WWW-Authenticate",
     "503 и заголовок Location",
     "429 и заголовок Retry-After",
     "400 и заголовок Cache-Control"
    ],
    "a": 2,
    "e": "429 Too Many Requests говорит о частоте, а Retry-After — сколько секунд подождать."
   },
   {
    "q": "Лимит 100 запросов хранится в словаре, запущено 4 процесса. Сколько пройдёт на деле?",
    "o": [
     "Ровно 100: процессы делят словарь",
     "Не больше 25: лимит делится поровну",
     "До 400: у каждого процесса свой счётчик",
     "Ни одного: словарь будет заблокирован"
    ],
    "a": 2,
    "e": "Память у процессов раздельная. Общий счётчик держат в Redis."
   },
   {
    "q": "Когда можно верить заголовку X-Forwarded-For?",
    "o": [
     "Всегда: его ставит сам браузер",
     "Если в нём ровно один адрес",
     "Если запрос пришёл от своего прокси",
     "Если запрос пришёл по HTTPS"
    ],
    "a": 2,
    "e": "Заголовок может прислать кто угодно. Доверенные прокси перечисляют в --forwarded-allow-ips."
   },
   {
    "q": "Чем структурный журнал лучше обычных строк?",
    "o": [
     "Он занимает меньше места, чем обычный текст",
     "По его полям программа легко ищет и отбирает записи",
     "Он сам скрывает пароли и токены",
     "Он не требует выбирать уровень записи"
    ],
    "a": 1,
    "e": "Поля request_id, status, level можно искать точно. Секреты же убирать приходится самим."
   },
   {
    "q": "Почему номер запроса хранят в ContextVar, а не в глобальной переменной?",
    "o": [
     "ContextVar работает быстрее глобальной переменной",
     "У каждой одновременной задачи будет своё значение",
     "Глобальную переменную не видно внутри middleware",
     "ContextVar сохраняется после перезапуска сервера"
    ],
    "a": 1,
    "e": "Запросы перемежаются на await, и глобальную переменную перезаписал бы соседний запрос."
   },
   {
    "q": "Какую метку нельзя ставить на счётчик запросов?",
    "o": [
     "Метод запроса, например GET",
     "Код ответа, например 404",
     "Шаблон маршрута из FastAPI",
     "Полный путь с номером записи"
    ],
    "a": 3,
    "e": "Каждое новое значение метки создаёт отдельный ряд. Миллион номеров переполнит память."
   },
   {
    "q": "Что означает корзина гистограммы le=\"0.5\" со значением 40?",
    "o": [
     "40 ответов длились ровно 0,5 секунды",
     "40 ответов уложились в 0,5 секунды",
     "40 ответов длились дольше 0,5 секунды",
     "40% ответов уложились в 0,5 секунды"
    ],
    "a": 1,
    "e": "Корзины накопительные: le значит «меньше или равно»."
   }
  ]
 },
 {
  "id": "fa-4-6",
  "body": "## От «у меня работает» к «работает у всех»\n**Развёртывание** (deployment) — это путь программы с вашего компьютера на сервер, где ею пользуются люди. На ноутбуке вы запускаете `fastapi dev`, видите ошибку и перезапускаете. На сервере никто не сидит у терминала, поэтому нужно заранее решить:\n- кто запустит приложение после сбоя и перезагрузки;\n- сколько процессов нужно и что будет, если один упадёт;\n- откуда возьмутся пароли и адрес базы;\n- кто отвечает за HTTPS;\n- как выложить новую версию и как вернуть старую.\n\nСоберём ответы в такую схему:\n```text\nинтернет → Nginx (HTTPS) → приложение: процесс 1, процесс 2 → PostgreSQL\n                                                            → Redis\n```\nКаждая часть работает отдельно, и наружу открыт только Nginx.\n\n## Workers: сколько процессов запускать\nОдин процесс Python использует одно ядро процессора. На сервере с четырьмя ядрами три простаивают. Поэтому запускают несколько одинаковых процессов — **воркеров**. Возьмём такой `app/main.py`:\n```python\nimport os\nfrom contextlib import asynccontextmanager\nfrom fastapi import FastAPI\n\n@asynccontextmanager\nasync def lifespan(app: FastAPI):\n    print(\"старт процесса\", os.getpid())      # getpid — номер процесса\n    yield\n    print(\"стоп процесса\", os.getpid())\n\napp = FastAPI(lifespan=lifespan)\nhits = 0\n\n@app.get(\"/hits\")\nasync def count():\n    global hits\n    hits += 1\n    return {\"pid\": os.getpid(), \"hits\": hits}\n```\nЗапустим два воркера и отправим три запроса:\n```bash\nfastapi run app/main.py --workers 2\n# INFO:     Started parent process [17273]\n# INFO:     Started server process [17276]\n# INFO:     Started server process [17277]\n# старт процесса 17277\n# старт процесса 17276\ncurl localhost:8000/hits      # {\"pid\":17276,\"hits\":1}\ncurl localhost:8000/hits      # {\"pid\":17277,\"hits\":1}\ncurl localhost:8000/hits      # {\"pid\":17277,\"hits\":2}\n```\nИз этого опыта следует почти всё важное:\n- у каждого воркера **своя память**. Счётчик разошёлся сразу. Общие данные держат в базе или Redis;\n- lifespan сработал **дважды**. Рассылать письма или менять таблицы в нём нельзя, миграции запускают отдельно и один раз;\n- родительский процесс следит за детьми и заменит упавшего.\n\nНачните с числа ядер и измерьте. Ограничивает и память: если воркеру нужно 200 МБ, в один гигабайт с запасом войдут четыре. Посчитайте и соединения с базой: 4 воркера × 15 соединений в пуле — это 60, а PostgreSQL по умолчанию принимает 100.\n\n### Вежливая остановка\nПри обновлении сервер получает сигнал `SIGTERM` — «заканчивай». Uvicorn перестаёт принимать новые соединения, **доделывает начатые запросы**, выполняет код lifespan после `yield` и выходит. Мы послали сигнал во время запроса на две секунды, и клиент всё равно получил ответ:\n```text\nINFO:     Received SIGTERM, exiting.\nINFO:     Waiting for connections to close. (CTRL+C to force quit)\nINFO:     127.0.0.1:42182 - \"GET /slow HTTP/1.1\" 200 OK\nстоп процесса 17277\nINFO:     Finished server process [17277]\n```\nНо ждать вечно никто не будет. Docker через 10 секунд убивает процесс сигналом `SIGKILL`, и тогда запрос оборвётся.\n\n## Переменные окружения\nОдин и тот же код работает у вас, на пробном сервере и на боевом. Отличаются только настройки, и приходят они из окружения. Класс `Settings` из `pydantic-settings` вам знаком. Добавим проверку, которая не пустит на сервер учебные значения:\n```python\nimport os\nfrom typing import Literal\nfrom pydantic import SecretStr, ValidationError, model_validator\nfrom pydantic_settings import BaseSettings\n\nclass Settings(BaseSettings):\n    environment: Literal[\"dev\", \"prod\"] = \"dev\"\n    database_url: str\n    secret_key: SecretStr = SecretStr(\"dev-key\")\n\n    @model_validator(mode=\"after\")\n    def check_production(self):\n        if self.environment == \"prod\" and len(self.secret_key.get_secret_value()) < 32:\n            raise ValueError(\"для prod нужен SECRET_KEY от 32 символов\")\n        return self\n\nos.environ[\"ENVIRONMENT\"] = \"prod\"\nos.environ[\"DATABASE_URL\"] = \"postgresql+psycopg://shop@db/shop\"\ntry:\n    Settings()\nexcept ValidationError as error:\n    print(error.errors()[0][\"msg\"])\n# Value error, для prod нужен SECRET_KEY от 32 символов\n```\nПриложение упадёт **при запуске**, а не через день на первом входе. Упавшую новую версию просто не пустят к людям, старая продолжит работать.\n\nНадёжный ключ создаёт команда `openssl rand -hex 32`. Секреты не кладут в Git и не записывают в образ Docker: их передают в момент запуска.\n\n## Проверка здоровья\nПрограммам вокруг приложения нужен простой вопрос «ты жив?». Отвечают на него два разных адреса:\n- **живость** (liveness) — процесс отвечает. Базу здесь не трогаем;\n- **готовность** (readiness) — можно присылать запросы: база доступна.\n\n```python\nfrom fastapi import FastAPI, Response\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\ndatabase = {\"alive\": True}\n\ndef ping_database():\n    if not database[\"alive\"]:                  # здесь был бы запрос SELECT 1\n        raise ConnectionError\n\n@app.get(\"/health/live\")\ndef live():\n    return {\"status\": \"ok\"}\n\n@app.get(\"/health/ready\")\ndef ready(response: Response):\n    try:\n        ping_database()\n    except ConnectionError:\n        response.status_code = 503\n        return {\"status\": \"error\", \"database\": \"down\"}\n    return {\"status\": \"ok\", \"database\": \"up\"}\n\nclient = TestClient(app)\nprint(client.get(\"/health/ready\").status_code)           # 200\ndatabase[\"alive\"] = False\nprint(client.get(\"/health/ready\").status_code, client.get(\"/health/live\").status_code)\n# 503 200\n```\nЗачем два? Не готов — запросы временно направляют другим копиям. Не жив — процесс перезапускают. Если проверять базу в живости, то при её сбое все копии начнут бесконечно перезапускаться, хотя это не поможет. У настоящей проверки базы ставьте короткий предел ожидания, секунду-две. Подробности сбоя пишите в журнал, а не в ответ.\n\n## Docker: приложение вместе с окружением\nНа сервере может не быть Python 3.12 или нужной библиотеки. **Docker** решает это так: приложение упаковывают вместе со всем нужным. Отдельный курс о нём впереди, а сейчас хватит пяти слов:\n- **образ** (image) — готовая упаковка: система, Python, библиотеки, ваш код. Он не меняется;\n- **контейнер** — запущенный образ. Внутри своя файловая система и своя сеть;\n- **Dockerfile** — рецепт, по которому собирают образ;\n- **реестр** — хранилище образов, откуда их скачивает сервер;\n- **порт** контейнера снаружи не виден, пока его не открыли.\n\n### Рецепт\nФайл `Dockerfile` лежит в корне проекта:\n```dockerfile\nFROM python:3.12-slim\nENV PYTHONUNBUFFERED=1\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY app ./app\nRUN useradd --create-home appuser\nUSER appuser\nEXPOSE 8000\nCMD [\"fastapi\", \"run\", \"app/main.py\", \"--port\", \"8000\"]\n```\n- `FROM` — с какого готового образа начать, `WORKDIR` — рабочая папка внутри;\n- `COPY откуда куда` переносит файлы с вашего компьютера, `RUN` выполняет команду во время сборки;\n- `ENV` задаёт переменную. Здесь она велит Python печатать сразу, не копить вывод;\n- `useradd` и `USER` — приложение работает не от администратора. Взломают его — получат меньше;\n- `EXPOSE` лишь подсказывает, какой порт слушает программа;\n- `CMD` — что запустить в контейнере.\n\nПочему `requirements.txt` копируют отдельно? Docker запоминает результат каждой строки. Если файл не изменился, он возьмёт готовые библиотеки и не будет ставить их заново. Поменяли только код — сборка займёт секунды.\n\nПишите `CMD` списком в квадратных скобках. При записи обычной строкой приложение запускает оболочка, и `SIGTERM` может до него не дойти.\n\nРядом кладут файл `.dockerignore` со списком лишнего: `.git`, `.venv`, `__pycache__`, `.env`, `tests`. Так секреты не попадут в образ.\n\n### Сборка и запуск\n```bash\ndocker build -t shop-api:1.4.0 .\ndocker run -d --name api -p 8000:8000 --env-file .env --restart unless-stopped shop-api:1.4.0\ndocker logs -f api\ndocker stop api\n```\nКлюч `-t` даёт образу имя и метку версии, точка — папка проекта. У `run` ключ `-d` запускает в фоне, `-p 8000:8000` связывает порт компьютера с портом контейнера (сначала внешний), `--env-file` передаёт переменные, а `--restart unless-stopped` поднимет контейнер после сбоя и перезагрузки.\n\nМетку `latest` на сервер не ставьте: по ней нельзя понять, что именно работает, и не к чему вернуться.\n\n### Несколько контейнеров сразу\nПриложению нужна база. Все части описывают в `compose.yaml`:\n```yaml\nservices:\n  db:\n    image: postgres:17\n    environment:\n      POSTGRES_USER: shop\n      POSTGRES_DB: shop\n      POSTGRES_PASSWORD: ${DB_PASSWORD}\n    volumes:\n      - db-data:/var/lib/postgresql/data\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U shop\"]\n      interval: 5s\n      retries: 10\n  migrate:\n    image: shop-api:1.4.0\n    command: [\"alembic\", \"upgrade\", \"head\"]\n    env_file: .env\n    depends_on:\n      db:\n        condition: service_healthy\n  api:\n    image: shop-api:1.4.0\n    env_file: .env\n    restart: unless-stopped\n    ports:\n      - \"127.0.0.1:8000:8000\"\n    depends_on:\n      migrate:\n        condition: service_completed_successfully\nvolumes:\n  db-data:\n```\nВсё поднимает команда `docker compose up -d`. Внутри общей сети части зовут друг друга по именам, поэтому в адресе базы стоит хост `db`, а не `localhost`. Том `db-data` хранит данные вне контейнера: его удалят, а записи останутся. Сначала станет здоровой база, потом один раз пройдут миграции, и только затем запустится приложение. Для этого в образе должны лежать и файлы Alembic: добавьте в Dockerfile строки `COPY alembic.ini .` и `COPY migrations ./migrations` (папка может называться иначе).\n\nПорт открыт только на `127.0.0.1`: снаружи к приложению не подойти в обход Nginx.\n\n## Nginx: вход снаружи\nВы знакомы с Nginx по курсу о вебе. Для FastAPI ему поручают HTTPS, ограничение размера тела и связь с приложением:\n```text\nserver {\n    listen 443 ssl;\n    server_name api.example;\n    ssl_certificate     /etc/letsencrypt/live/api.example/fullchain.pem;\n    ssl_certificate_key /etc/letsencrypt/live/api.example/privkey.pem;\n    client_max_body_size 10m;\n\n    location / {\n        proxy_pass http://127.0.0.1:8000;\n        proxy_set_header Host $host;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n\n    location /ws/ {\n        proxy_pass http://127.0.0.1:8000;\n        proxy_http_version 1.1;\n        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection \"upgrade\";\n        proxy_read_timeout 1h;\n    }\n\n    location /metrics {\n        return 404;\n    }\n}\n```\n- сертификат бесплатно выдаёт Let's Encrypt, его получает и обновляет программа `certbot`;\n- без `X-Forwarded-Proto` приложение думает, что его открыли по `http`, и строит неверные ссылки;\n- для WebSocket нужны заголовки `Upgrade` и `Connection`, иначе соединение не откроется. Большой `proxy_read_timeout` не даст закрыть молчащий чат через минуту;\n- для Server-Sent Events добавьте `proxy_buffering off;`, иначе события придут пачкой.\n\nВспомните прошлый урок: заголовкам прокси Uvicorn верит только от известных адресов. Если Nginx стучится в контейнер, его адрес для приложения — не `127.0.0.1`. Укажите его в переменной `FORWARDED_ALLOW_IPS`.\n\nОтвет `502` означает, что приложение не запущено или упало, `504` — что оно не успело ответить, `413` — тело больше разрешённого.\n\n## CI/CD: выкладка без ручной работы\nВручную легко забыть тесты или собрать не ту ветку. Workflow для GitHub Actions делает всё одинаково:\n```yaml\nname: release\non:\n  push:\n    branches: [main]\npermissions:\n  contents: read\n  packages: write\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: \"3.12\"\n      - run: pip install -r requirements.txt -r requirements-dev.txt\n      - run: pytest -q\n  image:\n    needs: test\n    runs-on: ubuntu-latest\n    env:\n      IMAGE: ghcr.io/example/shop-api:${{ github.sha }}\n    steps:\n      - uses: actions/checkout@v7\n      - run: echo \"$TOKEN\" | docker login ghcr.io -u \"$GITHUB_ACTOR\" --password-stdin\n        env:\n          TOKEN: ${{ secrets.GITHUB_TOKEN }}\n      - run: docker build -t \"$IMAGE\" .\n      - run: docker push \"$IMAGE\"\n```\nКлюч `needs` не даст собрать образ, пока не прошли тесты. Меткой служит номер коммита `github.sha`: всегда ясно, какой код работает. Последний шаг — на сервере скачать новый образ и перезапустить: `docker compose pull` и `docker compose up -d`. Это делает либо ещё одна задача, либо сам сервер.\n\n### Обновить и не сломать\nКогда копий приложения несколько, их меняют **по одной**: запустили новую, дождались готовности, выключили старую. Люди ничего не замечают. Если новая не готова, обновление останавливают, а сервис работает на старых копиях.\n\nИз этого следует правило: какое-то время **обе версии работают с одной базой**. Переименовать столбец за один раз нельзя. Делают так:\n- добавить новый столбец, старый оставить;\n- выложить код, который пишет в оба, и перенести данные;\n- выложить код, который читает только новый;\n- удалить старый столбец отдельной миграцией.\n\nВозврат к прежней версии — это запуск образа с прошлой меткой. Попробуйте его заранее, а не в день аварии.\n\n## Типичные ошибки\n- Запустили на сервере `fastapi dev`.\n- Приложение в контейнере слушает `127.0.0.1` и снаружи недоступно. Внутри контейнера нужен адрес `0.0.0.0`, его `fastapi run` ставит сам.\n- Меняют таблицы при старте приложения, и четыре воркера делают это одновременно.\n- Записали пароль в Dockerfile: он останется в образе навсегда.\n- Нет резервных копий базы, или их ни разу не пробовали восстановить.\n\n## Итоги\n- Воркеров примерно столько, сколько ядер; память у них раздельная.\n- Настройки приходят из окружения и проверяются при запуске.\n- Живость и готовность — разные вопросы, разные адреса.\n- Образ Docker содержит код и библиотеки, но не секреты. Его метка — версия.\n- Наружу открыт только Nginx, он держит HTTPS.\n- CI запускает тесты, собирает образ, а копии обновляют по одной.",
  "tasks": [
   {
    "q": "Рассчитайте число воркеров и соединений с базой для сервера.\n\nВходные данные:\nДве строки. В первой три целых числа: ядра процессора (от 1 до 128), свободная память в мегабайтах (от 100 до 1000000), память одного воркера в мегабайтах (от 10 до 100000, но не больше свободной). Во второй два целых числа: соединений в пуле одного воркера (от 1 до 100) и сколько соединений принимает база (от 1 до 10000).\n\nВыходные данные:\nТри строки: «воркеров: W» — меньшее из числа ядер и числа воркеров, которые помещаются в память; «соединений: C» — сколько их откроют все воркеры; «базе хватает» либо «лишних соединений: K».",
    "lang": "python",
    "starter": "",
    "solution": "cores, memory, per_worker = map(int, input().split())\npool, limit = map(int, input().split())\nworkers = min(cores, memory // per_worker)\nconnections = workers * pool\nprint(\"воркеров:\", workers)\nprint(\"соединений:\", connections)\nif connections <= limit:\n    print(\"базе хватает\")\nelse:\n    print(\"лишних соединений:\", connections - limit)",
    "method": "Сервер упирается в то, что кончится первым: ядра или память. Пул у каждого воркера свой, поэтому соединения умножаются. Если их слишком много, уменьшают пул или ставят перед базой посредника, который их переиспользует.",
    "tests": [
     {
      "input": "4 8000 200\n15 100",
      "expected": "воркеров: 4\nсоединений: 60\nбазе хватает"
     },
     {
      "input": "8 1000 300\n5 100",
      "expected": "воркеров: 3\nсоединений: 15\nбазе хватает"
     },
     {
      "input": "16 64000 250\n10 100",
      "expected": "воркеров: 16\nсоединений: 160\nлишних соединений: 60"
     }
    ]
   },
   {
    "q": "Проверьте переменные окружения перед запуском, как это делает Settings.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 30). Далее n строк с требованиями «ИМЯ тип» или «ИМЯ тип=значение», где тип — int, bool или str, а значение — значение по умолчанию без пробелов. Без него переменная обязательна. Затем целое число m (от 0 до 30) и m строк окружения «ИМЯ=значение» (значение может содержать знак равенства).\n\nВыходные данные:\nДля каждой ошибки строка в порядке требований: «ИМЯ: не задана» или «ИМЯ: не тип» (например, «PORT: не int»). Для int годится целое число, возможно с минусом; для bool — true, false, 1 или 0 в любом регистре. Если ошибок нет, выведите «можно запускать», иначе в конце «ошибок: k».",
    "lang": "python",
    "starter": "",
    "solution": "rules = [input().split() for _ in range(int(input()))]\nenv = {}\nfor _ in range(int(input())):\n    name, _, value = input().partition(\"=\")\n    env[name] = value\n\ndef suits(kind, value):\n    if kind == \"int\":\n        digits = value.removeprefix(\"-\")\n        return digits.isascii() and digits.isdigit()\n    if kind == \"bool\":\n        return value.lower() in {\"true\", \"false\", \"1\", \"0\"}\n    return True\n\nerrors = 0\nfor name, rule in rules:\n    kind, has_default, default = rule.partition(\"=\")\n    if name not in env and not has_default:\n        print(f\"{name}: не задана\")\n        errors += 1\n    elif not suits(kind, env.get(name, default)):\n        print(f\"{name}: не {kind}\")\n        errors += 1\nprint(f\"ошибок: {errors}\" if errors else \"можно запускать\")",
    "method": "Показываем все ошибки сразу, а не только первую: так настройку чинят за один раз. partition режет строку по первому знаку равенства, и адрес базы с параметрами остаётся целым. Лишние переменные не мешают: их в окружении всегда много.",
    "tests": [
     {
      "input": "3\nDATABASE_URL str\nPORT int=8000\nDEBUG bool=false\n2\nDATABASE_URL=postgresql://db/shop?sslmode=require\nPORT=80",
      "expected": "можно запускать"
     },
     {
      "input": "3\nDATABASE_URL str\nPORT int=8000\nDEBUG bool=false\n2\nPORT=восемь\nDEBUG=yes",
      "expected": "DATABASE_URL: не задана\nPORT: не int\nDEBUG: не bool\nошибок: 3"
     },
     {
      "input": "1\nSECRET_KEY str\n0",
      "expected": "SECRET_KEY: не задана\nошибок: 1"
     }
    ]
   },
   {
    "q": "Соберите ответ адреса готовности /health/ready из проверок. Некритичные части, например кеш, не мешают работать, но в ответе их видно.\n\nВходные данные:\nВ первой строке целое число timeout — предел ожидания в миллисекундах (от 1 до 10000). Во второй — целое число n (от 1 до 20). Далее n строк «имя важность результат время»: важность — critical или optional, результат — ok или fail, время — целые миллисекунды от 0 до 100000.\n\nВыходные данные:\nДве строки. В первой код: 503, если сломана хотя бы одна критичная часть, иначе 200. Во второй JSON (json.dumps): сначала status — \"error\" при коде 503, \"degraded\" при сломанной некритичной части, иначе \"ok\"; потом для каждой части её имя со значением \"up\", \"down\" или \"timeout\". Timeout — время больше предела, он важнее результата, и такая часть считается сломанной.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ntimeout = int(input())\nparts = {}\ncritical_down = any_down = False\nfor _ in range(int(input())):\n    name, importance, result, spent = input().split()\n    if int(spent) > timeout:\n        state = \"timeout\"\n    else:\n        state = \"up\" if result == \"ok\" else \"down\"\n    parts[name] = state\n    if state != \"up\":\n        any_down = True\n        critical_down = critical_down or importance == \"critical\"\nstatus = \"error\" if critical_down else \"degraded\" if any_down else \"ok\"\nprint(503 if critical_down else 200)\nprint(json.dumps({\"status\": status, **parts}))",
    "method": "Код нужен программам: по нему балансировщик решает, слать ли запросы. Поэтому при сломанном кеше он остаётся 200: без кеша приложение работает, только медленнее. Долгий ответ считаем сбоем, иначе сама проверка повиснет вместе с базой.",
    "tests": [
     {
      "input": "1000\n2\ndatabase critical ok 12\nredis optional fail 3",
      "expected": "200\n{\"status\": \"degraded\", \"database\": \"up\", \"redis\": \"down\"}"
     },
     {
      "input": "500\n2\ndatabase critical ok 501\nredis optional ok 1",
      "expected": "503\n{\"status\": \"error\", \"database\": \"timeout\", \"redis\": \"up\"}"
     },
     {
      "input": "100\n1\ndatabase critical ok 100",
      "expected": "200\n{\"status\": \"ok\", \"database\": \"up\"}"
     }
    ]
   },
   {
    "q": "Напишите Dockerfile для приложения FastAPI. В папке проекта лежат requirements.txt и папка app с файлом main.py, где объявлено приложение app.\n\nЧто нужно написать:\nDockerfile на основе python:3.12-slim с рабочей папкой /app. Сначала скопируйте requirements.txt и установите библиотеки, потом скопируйте папку app в /app/app. Создайте обычного пользователя appuser и переключитесь на него. Запустите приложение на порту 8000 командой CMD в виде списка.",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY app ./app\nRUN useradd --create-home appuser\nUSER appuser\nEXPOSE 8000\nCMD [\"fastapi\", \"run\", \"app/main.py\", \"--port\", \"8000\"]",
    "method": "Порядок строк важен для скорости: библиотеки меняются редко, а код часто. Пока requirements.txt прежний, установка берётся из готового слоя. USER стоит после установки, иначе на неё не хватит прав. Вместо fastapi run подойдёт uvicorn app.main:app с адресом 0.0.0.0.",
    "tests": [
     {
      "check": "D.from.length === 1 && D.from[0].image === \"python:3.12-slim\" && D.workdir === \"/app\"",
      "label": "Основа python:3.12-slim, рабочая папка /app"
     },
     {
      "check": "(() => { const r = D.copy(\"requirements.txt\", \"/app/requirements.txt\"), a = D.copy(\"app\", \"/app/app\") >= 0 ? D.copy(\"app\", \"/app/app\") : D.copy(\".\", \"/app\"), p = D.at(\"RUN\", /pip3? install .*(-r|--requirement)[ =]?\\S*requirements\\.txt/); return r >= 0 && p > r && a > p; })()",
      "label": "Сначала requirements.txt и установка, потом код"
     },
     {
      "check": "(() => { const e = D.exec(\"CMD\"); if (D.user !== \"appuser\" || !e || !D.has(\"RUN\", /(useradd|adduser)\\b.*\\bappuser\\b/)) return false; const s = e.join(\" \"); const port = !/--port/.test(s) || /--port[ =]8000\\b/.test(s); return port && (/^(python -m )?fastapi run\\b/.test(s) && !/--host[ =](127|localhost)/.test(s) && (/app\\/main\\.py|app\\.main:app/.test(s) || /run( --port[ =]8000| --workers[ =]\\d+)*$/.test(s)) || /^(python -m )?uvicorn app\\.main:app\\b.*--host[ =]0\\.0\\.0\\.0/.test(s) || /^(python -m )?uvicorn .*--host[ =]0\\.0\\.0\\.0.* app\\.main:app\\b/.test(s)); })()",
      "label": "Пользователь appuser и запуск списком на 0.0.0.0:8000"
     }
    ]
   },
   {
    "q": "Соберите образ и запустите контейнер.\n\nЧто нужно написать:\nДве команды. Первая собирает образ shop-api с меткой 2.0.0 из текущей папки. Вторая запускает из него контейнер в фоне: имя api, порт 80 компьютера ведёт на порт 8000 контейнера, переменные берутся из файла .env, после сбоя контейнер поднимается сам (unless-stopped).",
    "lang": "bash",
    "starter": "",
    "solution": "docker build -t shop-api:2.0.0 .\ndocker run -d --name api -p 80:8000 --env-file .env --restart unless-stopped shop-api:2.0.0",
    "method": "В ключе -p сначала пишут внешний порт, потом внутренний. Имя образа стоит последним: всё, что написано после него, станет командой внутри контейнера. Секреты приходят из файла при запуске, поэтому в самом образе их нет.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.is(\"tag\", \"shop-api:2.0.0\") && /^(\\.|\\.\\/|\\$\\(pwd\\)|\\$PWD)$/.test(c.pos[0] || \"\"))",
      "label": "Образ shop-api:2.0.0 собран из текущей папки"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"api\") && c.port(80, 8000) && c.pos[0] === \"shop-api:2.0.0\" && c.pos.length === 1)",
      "label": "Контейнер api запущен в фоне, порт 80 ведёт на 8000"
     },
     {
      "check": "cmd(\"docker run\", c => /^(\\.\\/)?\\.env$/.test(String(c.v(\"env-file\"))) && c.is(\"restart\", \"unless-stopped\")) && order(at(\"docker build\"), at(\"docker run\"))",
      "label": "Переменные из .env и автоматический перезапуск"
     }
    ]
   },
   {
    "q": "Смоделируйте вежливую остановку. Сервер получает SIGTERM: новые запросы он не принимает, а начатым даёт время закончиться.\n\nВходные данные:\nВ первой строке два целых числа: момент сигнала stop (от 0 до 100000) и grace — сколько секунд ждать (от 0 до 1000). Во второй — целое число n (от 1 до 100). Далее n строк «имя начало длительность»: целые числа, начало от 0 до 100000, длительность от 1 до 10000.\n\nВыходные данные:\nДля каждого запроса в порядке ввода строка «имя: исход». Исход: «отказ», если начало не раньше stop; «готов», если запрос закончился не позже stop + grace; «оборван» в остальных случаях. В конце строка «процесс вышел в T» — момент выхода: когда закончился последний принятый запрос, но не раньше stop и не позже stop + grace.",
    "lang": "python",
    "starter": "",
    "solution": "stop, grace = map(int, input().split())\ndeadline = stop + grace\nfinish = stop\nfor _ in range(int(input())):\n    name, start, length = input().split()\n    end = int(start) + int(length)\n    if int(start) >= stop:\n        print(f\"{name}: отказ\")\n        continue\n    print(f\"{name}: \" + (\"готов\" if end <= deadline else \"оборван\"))\n    finish = max(finish, min(end, deadline))\nprint(\"процесс вышел в\", finish)",
    "method": "Предел ожидания один на всех и отсчитывается от сигнала, а не от начала запроса. Если принятых запросов уже нет, процесс выходит сразу. Отказ новым запросам безвреден, когда рядом есть другая копия: балансировщик отправит их туда.",
    "tests": [
     {
      "input": "100 10\n4\na 50 20\nb 95 10\nc 99 60\nd 100 1",
      "expected": "a: готов\nb: готов\nc: оборван\nd: отказ\nпроцесс вышел в 110"
     },
     {
      "input": "30 30\n2\nx 20 15\ny 10 5",
      "expected": "x: готов\ny: готов\nпроцесс вышел в 35"
     },
     {
      "input": "5 0\n1\nz 0 6",
      "expected": "z: оборван\nпроцесс вышел в 5"
     }
    ]
   },
   {
    "q": "Напишите для Nginx блок location, который передаёт соединения WebSocket приложению.\n\nЧто нужно написать:\nОдин блок location для путей, начинающихся с /ws/. Запросы идут на http://127.0.0.1:8000, версия HTTP 1.1. Передайте приложению заголовки Host, Upgrade (из переменной http_upgrade) и Connection со значением upgrade.",
    "lang": "text",
    "starter": "",
    "solution": "location /ws/ {\n    proxy_pass http://127.0.0.1:8000;\n    proxy_http_version 1.1;\n    proxy_set_header Host $host;\n    proxy_set_header Upgrade $http_upgrade;\n    proxy_set_header Connection \"upgrade\";\n}",
    "method": "Браузер просит сменить протокол заголовками Upgrade и Connection, но прокси по умолчанию дальше их не передаёт. Поэтому ставим их сами. Каждая директива кончается точкой с запятой: без неё Nginx не примет файл.",
    "tests": [
     {
      "check": "/^location\\s+(\\^~\\s+)?\\/ws\\/\\s*\\{[\\s\\S]*\\}$/.test(lines.join(\"\\n\")) && /^proxy_pass\\s+http:\\/\\/127\\.0\\.0\\.1:8000;/m.test(lines.join(\"\\n\"))",
      "label": "Блок location /ws/ ведёт на приложение"
     },
     {
      "check": "/^proxy_http_version\\s+1\\.1\\s*;/m.test(lines.join(\"\\n\")) && /^proxy_set_header\\s+Host\\s+[\"']?\\$(host|http_host)[\"']?\\s*;/mi.test(lines.join(\"\\n\"))",
      "label": "Указан HTTP 1.1 и передан Host"
     },
     {
      "check": "/^proxy_set_header\\s+Upgrade\\s+[\"']?\\$http_upgrade[\"']?\\s*;/mi.test(lines.join(\"\\n\")) && /^proxy_set_header\\s+Connection\\s+[\"']?upgrade[\"']?\\s*;/mi.test(lines.join(\"\\n\"))",
      "label": "Переданы Upgrade и Connection"
     }
    ]
   },
   {
    "q": "Напишите workflow GitHub Actions: сначала тесты, потом сборка образа.\n\nЧто нужно написать:\nФайл YAML, который запускается при push в ветку main. В нём две задачи на ubuntu-latest. Задача test скачивает код действием actions/checkout, ставит библиотеки из requirements.txt через pip и запускает pytest. Задача image начинается только после успеха test, скачивает код и выполняет docker build с меткой shop-api:КОММИТ, где вместо КОММИТ стоит выражение с github.sha.",
    "lang": "yaml",
    "starter": "",
    "solution": "name: release\non:\n  push:\n    branches: [main]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: pip install -r requirements.txt\n      - run: pytest -q\n  image:\n    needs: test\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: docker build -t shop-api:${{ github.sha }} .",
    "method": "Без needs задачи пошли бы одновременно, и образ собрался бы даже со сломанным кодом. Каждая задача получает чистый компьютер, поэтому код скачиваем дважды. Номер коммита в метке связывает образ с точной версией программы.",
    "tests": [
     {
      "check": "[].concat(((y.on || {}).push || {}).branches || []).join() === \"main\"",
      "label": "Запуск при push в main"
     },
     {
      "check": "(() => { const j = (y.jobs || {}).test || {}, s = (j.steps || []).map((x) => (x.uses || \"\") + \"\\n\" + (x.run || \"\")).join(\"\\n\"); const a = s.search(/actions\\/checkout@/), b = s.search(/pip3? install .*-r\\s*requirements\\.txt/), c = s.search(/(^|\\n|&&|-m )\\s*pytest\\b/); return j[\"runs-on\"] === \"ubuntu-latest\" && a >= 0 && b > a && c > b; })()",
      "label": "В test по порядку: код, библиотеки, pytest"
     },
     {
      "check": "(() => { const j = (y.jobs || {}).image || {}, s = (j.steps || []).map((x) => (x.uses || \"\") + \"\\n\" + (x.run || \"\")).join(\"\\n\"); const a = s.search(/actions\\/checkout@/), b = s.search(/docker (buildx )?build\\b[^\\n]*(-t|--tag)[ =][\"']?shop-api:(\\$\\{\\{\\s*github\\.sha\\s*\\}\\}|\\$\\{?GITHUB_SHA\\}?)[\"']?[^\\n]* \\.\\/?(\\s|$)/); const b2 = s.search(/docker (buildx )?build\\b[^\\n]* \\.\\/?\\s[^\\n]*(-t|--tag)[ =][\"']?shop-api:(\\$\\{\\{\\s*github\\.sha\\s*\\}\\}|\\$\\{?GITHUB_SHA\\}?)/); return j[\"runs-on\"] === \"ubuntu-latest\" && [].concat(j.needs || []).join() === \"test\" && a >= 0 && (b > a || b2 > a); })()",
      "label": "image ждёт test и собирает образ с github.sha"
     }
    ]
   },
   {
    "q": "Смоделируйте обновление копий приложения по одной. Сервер меняет копии по порядку: новая запускается, её готовность проверяют несколько раз. Если ни одна проверка не удалась, обновление прекращают и возвращают старую версию всем уже обновлённым копиям.\n\nВходные данные:\nВ первой строке старая и новая версии — два слова через пробел. Во второй — целое число checks, наибольшее число проверок одной копии (от 1 до 10). В третьей — целое число n копий (от 1 до 20). Далее n строк вида FFT: результаты проверок копии по порядку, F — не готова, T — готова. Длина строки не меньше checks.\n\nВыходные данные:\nДля каждой обновляемой копии строка «копия i: готова с проверки k» или «копия i: не готова». После неудачи других копий не трогают и выводят «откат копий: m» — сколько копий, включая неудачную, вернули назад. В конце строка «версии: » и версии всех копий через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "old, new = input().split()\nchecks = int(input())\nn = int(input())\nplans = [input().strip()[:checks] for _ in range(n)]\nversions = [old] * n\nfor number, plan in enumerate(plans, 1):\n    versions[number - 1] = new\n    if \"T\" not in plan:\n        print(f\"копия {number}: не готова\")\n        print(\"откат копий:\", number)\n        versions = [old] * n\n        break\n    print(f\"копия {number}: готова с проверки {plan.index('T') + 1}\")\nprint(\"версии:\", *versions)",
    "method": "Копиям дают несколько попыток, потому что приложению нужно время на запуск. Неудача одной останавливает всё: остальные копии ещё старые и продолжают работать с людьми. Поэтому плохая версия портит жизнь лишь малой части запросов.",
    "tests": [
     {
      "input": "1.0 1.1\n3\n3\nT\nFT\nFFT",
      "expected": "копия 1: готова с проверки 1\nкопия 2: готова с проверки 2\nкопия 3: готова с проверки 3\nверсии: 1.1 1.1 1.1"
     },
     {
      "input": "a b\n2\n3\nFT\nFFT\nTT",
      "expected": "копия 1: готова с проверки 2\nкопия 2: не готова\nоткат копий: 2\nверсии: a a a"
     },
     {
      "input": "v7 v8\n1\n1\nF",
      "expected": "копия 1: не готова\nоткат копий: 1\nверсии: v7"
     }
    ]
   },
   {
    "q": "Разверните своё приложение у себя на компьютере так, как оно работало бы на сервере.\n\nЧто сделать:\nУстановите Docker. Напишите Dockerfile, .dockerignore и compose.yaml с PostgreSQL, миграциями и приложением. Добавьте /health/live и /health/ready. Запустите docker compose up -d --build и проверьте оба адреса. Потом остановите только базу командой docker compose stop db, снова проверьте адреса и верните её командой docker compose start db. В конце выполните docker compose down и поднимите всё заново.\n\nРезультат:\nПри работающей базе оба адреса отвечают 200, без базы /health/ready отвечает 503, а /health/live — 200. После down и нового запуска записи в базе на месте, потому что они лежат в томе. В образе нет файла .env.",
    "lang": "python",
    "starter": "",
    "solution": "docker compose up -d --build\ncurl -i localhost:8000/health/ready\ndocker compose stop db\ncurl -i localhost:8000/health/ready\ncurl -i localhost:8000/health/live\ndocker compose start db\ndocker compose down\ndocker compose up -d\ndocker compose exec api ls -a",
    "method": "Остановка базы — репетиция настоящего сбоя: приложение должно честно сказать «не готово» и не упасть. Команда down удаляет контейнеры, но не том. Осторожно с ключом -v: down -v сотрёт и данные. Последняя команда показывает файлы внутри контейнера.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "Приложение запущено с четырьмя воркерами. Сколько раз выполнится lifespan при старте?",
    "o": [
     "Один раз в родительском процессе",
     "Четыре раза: по разу в каждом воркере",
     "Ни разу: он работает лишь с одним воркером",
     "При каждом запросе к любому воркеру"
    ],
    "a": 1,
    "e": "Поэтому миграции и рассылки в lifespan не ставят, они повторились бы в каждом процессе."
   },
   {
    "q": "Почему счётчик в глобальной переменной показывает разные числа при двух воркерах?",
    "o": [
     "Запросы теряются между воркерами",
     "У каждого процесса своя память",
     "Переменные обнуляются после ответа",
     "Воркеры считают запросы в разные стороны"
    ],
    "a": 1,
    "e": "Общие данные хранят снаружи: в базе или Redis."
   },
   {
    "q": "База временно недоступна. Что должны ответить адреса живости и готовности?",
    "o": [
     "Оба ответят 503",
     "Живость 200, готовность 503",
     "Оба ответят 200",
     "Живость 503, готовность 200"
    ],
    "a": 1,
    "e": "Перезапуск приложения базу не вылечит, поэтому процесс считается живым. Но запросы ему пока не шлют."
   },
   {
    "q": "Зачем в Dockerfile копировать requirements.txt раньше кода?",
    "o": [
     "Так установка библиотек берётся из кеша сборки",
     "Иначе pip не найдёт папку с кодом",
     "Иначе библиотеки попадут в папку app",
     "Так образ получится вдвое меньше"
    ],
    "a": 0,
    "e": "Пока файл не изменился, Docker использует готовый слой и не ставит библиотеки заново."
   },
   {
    "q": "Где должен лежать пароль от базы для контейнера на сервере?",
    "o": [
     "В строке ENV внутри Dockerfile",
     "В файле settings.py внутри репозитория",
     "В метке образа рядом с номером версии",
     "В окружении, которое передают при запуске"
    ],
    "a": 3,
    "e": "Всё, что записано в образ или Git, прочтёт каждый, у кого есть к ним доступ."
   },
   {
    "q": "Что делает Uvicorn, получив SIGTERM?",
    "o": [
     "Доделывает начатые запросы и завершается",
     "Сразу обрывает все открытые запросы",
     "Перезапускает воркеров с новым кодом",
     "Записывает сигнал в журнал и работает дальше"
    ],
    "a": 0,
    "e": "Новые соединения он не принимает. Если ждать слишком долго, Docker пошлёт SIGKILL."
   },
   {
    "q": "Что означает -p 80:8000 в команде docker run?",
    "o": [
     "Порт 8000 компьютера ведёт на порт 80 контейнера",
     "Контейнеру открыты все порты с 80 по 8000",
     "Порт 80 компьютера ведёт на порт 8000 контейнера",
     "Контейнер получит 80 процессов и порт 8000"
    ],
    "a": 2,
    "e": "Сначала пишут внешний порт, затем внутренний."
   },
   {
    "q": "Nginx отвечает 502 на все запросы. Что проверить первым?",
    "o": [
     "Истёк ли срок сертификата HTTPS",
     "Запущено ли приложение и тот ли у него порт",
     "Не слишком ли велико тело запроса",
     "Правильно ли настроены источники CORS"
    ],
    "a": 1,
    "e": "502 значит, что Nginx не смог получить нормальный ответ от приложения за ним."
   },
   {
    "q": "Почему столбец нельзя переименовать одной миграцией при обновлении копий по одной?",
    "o": [
     "Alembic не умеет переименовывать столбцы",
     "PostgreSQL удалит данные этого столбца",
     "Старые копии ещё обращаются к прежнему имени",
     "Миграция запустится в каждом воркере сразу"
    ],
    "a": 2,
    "e": "Какое-то время работают обе версии кода. Поэтому сначала добавляют новый столбец, а старый удаляют позже."
   },
   {
    "q": "Чем плоха метка latest для образа на сервере?",
    "o": [
     "По ней не видно версию и не к чему вернуться",
     "Образы с ней скачиваются заметно медленнее",
     "Docker запрещает запускать её в фоне",
     "Она удаляет предыдущие образы из реестра"
    ],
    "a": 0,
    "e": "Метка с номером версии или коммита всегда указывает на один и тот же код."
   }
  ]
 },
 {
  "id": "fa-5-1",
  "body": "## Что мы построим\nВы прошли весь путь: параметры и модели, база, вход, тесты, выкладка. Соберём всё в одно приложение — API менеджера задач. Люди регистрируются, входят и ведут свои списки дел. Чужих списков никто не видит.\n\nКод ниже полный: его можно набрать, запустить и проверить. Читайте по одному файлу и отвечайте себе на вопрос «почему так?». Ответы — рядом.\n\n## Требования\nПеред кодом записывают, что должно получиться. Хорошее требование можно проверить:\n- R1: человек регистрируется по почте и паролю от 8 символов; вторая регистрация с той же почтой даёт `409`;\n- R2: вход выдаёт токен на 30 минут;\n- R3: задачу можно создать, прочитать, изменить и удалить. Есть название, статус, важность от 1 до 3 и срок;\n- R4: список можно отбирать по статусу и тексту, он отдаётся страницами;\n- R5: без токена — `401`, чужая задача — `404`;\n- R6: сервис сообщает о своём здоровье, настройки берёт из окружения.\n\nПочему на чужую задачу `404`, а не `403`? Ответ «запрещено» подтвердил бы, что задача с таким номером есть.\n\nНе менее полезно записать, чего **не** делаем: общих списков, вложений, напоминаний. Иначе проект не кончится никогда.\n\n### Структура проекта\n```text\napp/\n  config.py      настройки            schemas.py    модели запросов и ответов\n  db.py          движок и сессия      security.py   пароли и токены\n  models.py      таблицы              main.py       сборка приложения\n  routers/users.py, routers/tasks.py  обработчики\nmigrations/      миграции Alembic\ntests/conftest.py, tests/test_tasks.py\n```\nВ папках `app` и `app/routers` нужен пустой файл `__init__.py`. Импорты идут в одну сторону: `routers` знают о `security`, тот — о `db`, а `db` — о `config`. Обратных стрелок нет, поэтому нет и кругового импорта.\n\nФайл `requirements.txt`:\n```text\nfastapi[standard]\nsqlalchemy\nalembic\npydantic-settings\npyjwt\nargon2-cffi\npsycopg[binary]\n```\nВ настоящем проекте запишите и точные версии.\n\n## База\nНастройки — `app/config.py`. Ключ обязателен, без него приложение не запустится:\n```python\nfrom functools import lru_cache\nfrom pydantic import Field, SecretStr\nfrom pydantic_settings import BaseSettings, SettingsConfigDict\n\nclass Settings(BaseSettings):\n    model_config = SettingsConfigDict(env_file=\".env\", extra=\"ignore\")\n\n    database_url: str = \"sqlite:///tasks.db\"\n    secret_key: SecretStr = Field(min_length=32)\n    token_minutes: int = 30\n\n@lru_cache\ndef get_settings() -> Settings:\n    return Settings()\n```\nСоединение — `app/db.py`:\n```python\nfrom collections.abc import Iterator\nfrom typing import Annotated\nfrom fastapi import Depends\nfrom sqlalchemy import create_engine\nfrom sqlalchemy.orm import Session, sessionmaker\nfrom app.config import get_settings\n\nurl = get_settings().database_url\noptions = {\"check_same_thread\": False} if url.startswith(\"sqlite\") else {}\nengine = create_engine(url, connect_args=options, pool_pre_ping=True)\nSessionLocal = sessionmaker(engine, expire_on_commit=False)\n\ndef get_db() -> Iterator[Session]:\n    with SessionLocal() as session:\n        yield session\n\nDb = Annotated[Session, Depends(get_db)]\n```\nДвижок один на процесс, сессия — на каждый запрос. Параметр `pool_pre_ping` проверяет соединение перед использованием: после перезапуска базы старые соединения мертвы. `expire_on_commit=False` оставляет данные объекта доступными после `commit`.\n\nТаблицы — `app/models.py`:\n```python\nfrom datetime import date, datetime\nfrom sqlalchemy import ForeignKey, String, func\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column\n\nclass Base(DeclarativeBase):\n    pass\n\nclass User(Base):\n    __tablename__ = \"users\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    email: Mapped[str] = mapped_column(String(254), unique=True)\n    password_hash: Mapped[str] = mapped_column(String(200))\n\nclass Task(Base):\n    __tablename__ = \"tasks\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str] = mapped_column(String(100))\n    status: Mapped[str] = mapped_column(String(10), default=\"todo\", index=True)\n    priority: Mapped[int] = mapped_column(default=2)\n    due: Mapped[date | None]\n    created_at: Mapped[datetime] = mapped_column(server_default=func.now())\n    owner_id: Mapped[int] = mapped_column(ForeignKey(\"users.id\", ondelete=\"CASCADE\"), index=True)\n```\n- `unique=True` у почты — последняя защита от двух одновременных регистраций. Проверка в коде тут не спасла бы: оба запроса увидят, что почта свободна;\n- индексы стоят на столбцах, по которым отбираем;\n- вместе с человеком база удалит его задачи. SQLite для этого нужно отдельно включить проверку внешних ключей, PostgreSQL делает это сразу.\n\n## Схемы\nТаблицы описывают, что хранится, а схемы — что можно прислать и получить. Файл `app/schemas.py`:\n```python\nfrom datetime import date, datetime\nfrom typing import Annotated, Literal\nfrom pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints\n\nTitle = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]\nStatus = Literal[\"todo\", \"doing\", \"done\"]\nPriority = Annotated[int, Field(ge=1, le=3, description=\"1 — срочно, 3 — подождёт\")]\n\nclass UserIn(BaseModel):\n    email: EmailStr\n    password: str = Field(min_length=8, max_length=100)\n\nclass UserOut(BaseModel):\n    model_config = ConfigDict(from_attributes=True)\n    id: int\n    email: EmailStr\n\nclass Token(BaseModel):\n    access_token: str\n    token_type: str = \"bearer\"\n\nclass TaskIn(BaseModel):\n    title: Title\n    priority: Priority = 2\n    due: date | None = None\n\nclass TaskPatch(BaseModel):\n    title: Title = \"\"\n    status: Status = \"todo\"\n    priority: Priority = 2\n    due: date | None = None\n\nclass TaskOut(TaskIn):\n    model_config = ConfigDict(from_attributes=True)\n    id: int\n    status: Status\n    created_at: datetime\n\nclass TaskPage(BaseModel):\n    items: list[TaskOut]\n    total: int\n```\n`StringConstraints` — набор ограничений строки. Вместе с `Annotated` он превращается в свой тип `Title`, и правило написано один раз. Пробелы по краям обрезаются до проверки, поэтому название из одних пробелов не пройдёт.\n\nВ `UserOut` нет пароля, а в `TaskIn` нет `owner_id`. Владельца берём из токена: если принимать его от клиента, любой создаст задачу от чужого имени.\n\nВ `TaskPatch` значения по умолчанию нужны только для того, чтобы поле можно было не присылать. В базу они не попадут: мы возьмём `exclude_unset=True`. Зато явный `null` вместо названия даст `422`, а для срока `null` разрешён и означает «убрать срок».\n\n## Авторизация\nФайл `app/security.py`. Библиотека `argon2-cffi` хеширует пароли алгоритмом Argon2: `hash` создаёт хеш вместе со случайной солью, `verify` сверяет пароль или поднимает исключение.\n```python\nfrom datetime import datetime, timedelta, timezone\nfrom typing import Annotated\nimport jwt\nfrom argon2 import PasswordHasher\nfrom argon2.exceptions import VerifyMismatchError\nfrom fastapi import Depends, HTTPException\nfrom fastapi.security import OAuth2PasswordBearer\nfrom app.config import get_settings\nfrom app.db import Db\nfrom app.models import User\n\nhasher = PasswordHasher()\nFAKE_HASH = hasher.hash(\"никто-так-не-войдёт\")\noauth2 = OAuth2PasswordBearer(tokenUrl=\"/login\")\n\ndef password_matches(user: User | None, password: str) -> bool:\n    try:\n        hasher.verify(user.password_hash if user else FAKE_HASH, password)\n    except VerifyMismatchError:\n        return False\n    return user is not None\n\ndef create_token(user_id: int) -> str:\n    settings = get_settings()\n    expires = datetime.now(timezone.utc) + timedelta(minutes=settings.token_minutes)\n    payload = {\"sub\": str(user_id), \"exp\": expires}\n    return jwt.encode(payload, settings.secret_key.get_secret_value(), algorithm=\"HS256\")\n\ndef get_current_user(token: Annotated[str, Depends(oauth2)], db: Db) -> User:\n    error = HTTPException(401, \"Войдите заново\", headers={\"WWW-Authenticate\": \"Bearer\"})\n    key = get_settings().secret_key.get_secret_value()\n    try:\n        payload = jwt.decode(token, key, algorithms=[\"HS256\"], options={\"require\": [\"exp\", \"sub\"]})\n    except jwt.InvalidTokenError:\n        raise error\n    user = db.get(User, int(payload[\"sub\"]))\n    if user is None:\n        raise error\n    return user\n\nCurrentUser = Annotated[User, Depends(get_current_user)]\n```\nЗдесь три неочевидных места:\n- `FAKE_HASH`. Если почты нет, мы всё равно тратим время на проверку. Иначе быстрый ответ выдавал бы, какие почты зарегистрированы;\n- `algorithms=[\"HS256\"]` указан явно: алгоритм из самого токена брать нельзя;\n- человека ищем в базе при каждом запросе. Удалённый пользователь не войдёт по старому токену.\n\nОбработчики входа — `app/routers/users.py`:\n```python\nfrom typing import Annotated\nfrom fastapi import APIRouter, Depends, HTTPException\nfrom fastapi.security import OAuth2PasswordRequestForm\nfrom sqlalchemy import select\nfrom sqlalchemy.exc import IntegrityError\nfrom app.db import Db\nfrom app.models import User\nfrom app.schemas import Token, UserIn, UserOut\nfrom app.security import create_token, hasher, password_matches\n\nrouter = APIRouter(tags=[\"Пользователи\"])\n\n@router.post(\"/users\", status_code=201, summary=\"Зарегистрироваться\")\ndef register(data: UserIn, db: Db) -> UserOut:\n    user = User(email=data.email.lower(), password_hash=hasher.hash(data.password))\n    db.add(user)\n    try:\n        db.commit()\n    except IntegrityError:\n        raise HTTPException(409, \"Такая почта уже есть\")\n    return user\n\n@router.post(\"/login\", summary=\"Получить токен\")\ndef login(form: Annotated[OAuth2PasswordRequestForm, Depends()], db: Db) -> Token:\n    user = db.scalar(select(User).where(User.email == form.username.lower()))\n    if not password_matches(user, form.password):\n        raise HTTPException(401, \"Неверная почта или пароль\")\n    return Token(access_token=create_token(user.id))\n```\nСообщение об ошибке одинаковое для неверной почты и неверного пароля. Форму входа требует стандарт OAuth2, поэтому поле называется `username`, хотя мы кладём туда почту. Благодаря этому работает кнопка «Authorize» на странице `/docs`.\n\n## Задачи\nГлавный файл — `app/routers/tasks.py`:\n```python\nfrom typing import Annotated\nfrom fastapi import APIRouter, Depends, HTTPException, Query\nfrom sqlalchemy import func, select\nfrom app.db import Db\nfrom app.models import Task\nfrom app.schemas import Status, TaskIn, TaskOut, TaskPage, TaskPatch\nfrom app.security import CurrentUser\n\nrouter = APIRouter(prefix=\"/tasks\", tags=[\"Задачи\"])\n\ndef get_own_task(task_id: int, user: CurrentUser, db: Db) -> Task:\n    task = db.get(Task, task_id)\n    if task is None or task.owner_id != user.id:\n        raise HTTPException(404, \"Задача не найдена\")\n    return task\n\nOwnTask = Annotated[Task, Depends(get_own_task)]\n\n@router.post(\"\", status_code=201, summary=\"Создать задачу\")\ndef create_task(data: TaskIn, user: CurrentUser, db: Db) -> TaskOut:\n    task = Task(**data.model_dump(), owner_id=user.id)\n    db.add(task)\n    db.commit()\n    db.refresh(task)\n    return task\n\n@router.get(\"\", summary=\"Свои задачи\")\ndef list_tasks(\n    user: CurrentUser,\n    db: Db,\n    status: Status | None = None,\n    q: Annotated[str, Query(max_length=100)] = \"\",\n    limit: Annotated[int, Query(ge=1, le=100)] = 20,\n    offset: Annotated[int, Query(ge=0)] = 0,\n) -> TaskPage:\n    query = select(Task).where(Task.owner_id == user.id)\n    if status:\n        query = query.where(Task.status == status)\n    if q:\n        query = query.where(Task.title.icontains(q, autoescape=True))\n    total = db.scalar(select(func.count()).select_from(query.subquery()))\n    page = query.order_by(Task.priority, Task.id).limit(limit).offset(offset)\n    return TaskPage(items=list(db.scalars(page)), total=total)\n\n@router.get(\"/{task_id}\", summary=\"Одна задача\")\ndef read_task(task: OwnTask) -> TaskOut:\n    return task\n\n@router.patch(\"/{task_id}\", summary=\"Изменить часть полей\")\ndef update_task(data: TaskPatch, task: OwnTask, db: Db) -> TaskOut:\n    for name, value in data.model_dump(exclude_unset=True).items():\n        setattr(task, name, value)\n    db.commit()\n    return task\n\n@router.delete(\"/{task_id}\", status_code=204, summary=\"Удалить задачу\")\ndef delete_task(task: OwnTask, db: Db) -> None:\n    db.delete(task)\n    db.commit()\n```\nВся защита от чужих глаз собрана в `get_own_task`. Обработчик, который просит `OwnTask`, **не может** забыть о проверке. В списке ту же роль играет условие `owner_id == user.id`, с него начинается запрос.\n\n`icontains` ищет без учёта регистра, а `autoescape=True` не даёт знаку `%` из поиска означать «что угодно». SQLite сравнивает без учёта регистра только латинские буквы, с русскими верно сработает PostgreSQL. Сортировка кончается на `Task.id`, чтобы порядок был однозначным и задачи не прыгали между страницами.\n\nСборка — `app/main.py`:\n```python\nfrom fastapi import FastAPI, HTTPException\nfrom sqlalchemy import text\nfrom sqlalchemy.exc import SQLAlchemyError\nfrom app.db import Db\nfrom app.routers import tasks, users\n\napp = FastAPI(title=\"Менеджер задач\", version=\"1.0.0\")\napp.include_router(users.router)\napp.include_router(tasks.router)\n\n@app.get(\"/health/live\", tags=[\"Служебное\"])\ndef live():\n    return {\"status\": \"ok\"}\n\n@app.get(\"/health/ready\", tags=[\"Служебное\"])\ndef ready(db: Db):\n    try:\n        db.execute(text(\"SELECT 1\"))\n    except SQLAlchemyError:\n        raise HTTPException(503, \"База недоступна\")\n    return {\"status\": \"ok\"}\n```\n\n## Документация\nМного писать не пришлось: типы, `summary` и `tags` уже превратились в страницу `/docs`. Добавьте то, чего из кода не видно:\n- описание полей через `Field(description=...)`, как у важности;\n- возможные ошибки: `responses={404: {\"description\": \"Задача не найдена\"}}`;\n- файл `README.md`: что это, как запустить, какие нужны переменные, как прогнать тесты. Проверьте его на чистой папке: повторите команды слово в слово;\n- файл `.env.example` с именами переменных и выдуманными значениями.\n\n## Тесты\nВ `tests/conftest.py` окружение задаётся **до** импорта приложения, потому что настройки читаются при импорте:\n```python\nimport os\nos.environ[\"SECRET_KEY\"] = \"test-key-\" + \"x\" * 32\nos.environ[\"DATABASE_URL\"] = \"sqlite://\"\n\nimport pytest\nfrom fastapi.testclient import TestClient\nfrom sqlalchemy import StaticPool, create_engine\nfrom sqlalchemy.orm import sessionmaker\nfrom app.db import get_db\nfrom app.main import app\nfrom app.models import Base\n\n@pytest.fixture\ndef client():\n    engine = create_engine(\"sqlite://\", poolclass=StaticPool,\n                           connect_args={\"check_same_thread\": False})\n    Base.metadata.create_all(engine)\n    factory = sessionmaker(engine, expire_on_commit=False)\n\n    def test_db():\n        with factory() as session:\n            yield session\n\n    app.dependency_overrides[get_db] = test_db\n    with TestClient(app) as test_client:\n        yield test_client\n    app.dependency_overrides.clear()\n\n@pytest.fixture\ndef login(client):\n    def make(name):\n        email, password = f\"{name}@example.com\", \"long-password\"\n        client.post(\"/users\", json={\"email\": email, \"password\": password})\n        answer = client.post(\"/login\", data={\"username\": email, \"password\": password})\n        return {\"Authorization\": \"Bearer \" + answer.json()[\"access_token\"]}\n    return make\n```\nФикстура `login` регистрирует человека и возвращает готовый заголовок. Вход здесь настоящий, без подмены. Файл `tests/test_tasks.py`:\n```python\nimport pytest\n\ndef test_task_life(client, login):\n    anna = login(\"anna\")\n    created = client.post(\"/tasks\", json={\"title\": \"  Купить хлеб \"}, headers=anna)\n    assert created.status_code == 201\n    assert created.json()[\"title\"] == \"Купить хлеб\"\n    url = f\"/tasks/{created.json()['id']}\"\n    changed = client.patch(url, json={\"status\": \"done\"}, headers=anna)\n    assert (changed.json()[\"status\"], changed.json()[\"title\"]) == (\"done\", \"Купить хлеб\")\n    assert client.delete(url, headers=anna).status_code == 204\n    assert client.get(url, headers=anna).status_code == 404\n\n@pytest.mark.parametrize(\"method\", [\"GET\", \"PATCH\", \"DELETE\"])\ndef test_other_user_sees_nothing(client, login, method):\n    anna, oleg = login(\"anna\"), login(\"oleg\")\n    number = client.post(\"/tasks\", json={\"title\": \"Секрет\"}, headers=anna).json()[\"id\"]\n    body = {\"title\": \"Взлом\"} if method == \"PATCH\" else None\n    assert client.request(method, f\"/tasks/{number}\", json=body, headers=oleg).status_code == 404\n    assert client.get(\"/tasks\", headers=oleg).json() == {\"items\": [], \"total\": 0}\n\ndef test_every_task_route_needs_token(client):\n    for path, methods in client.get(\"/openapi.json\").json()[\"paths\"].items():\n        for method in methods:\n            if path.startswith(\"/tasks\"):\n                url = path.replace(\"{task_id}\", \"1\")\n                assert client.request(method, url).status_code == 401, (method, path)\n\n@pytest.mark.parametrize(\"body\", [{}, {\"title\": \"   \"}, {\"title\": \"a\", \"priority\": 4}])\ndef test_bad_task(client, login, body):\n    assert client.post(\"/tasks\", json=body, headers=login(\"anna\")).status_code == 422\n\ndef test_filter_and_page(client, login):\n    anna = login(\"anna\")\n    for title, priority in ((\"Отчёт\", 3), (\"Письмо\", 1), (\"отчёт за май\", 2)):\n        client.post(\"/tasks\", json={\"title\": title, \"priority\": priority}, headers=anna)\n    page = client.get(\"/tasks\", params={\"limit\": 2}, headers=anna).json()\n    assert [t[\"title\"] for t in page[\"items\"]] == [\"Письмо\", \"отчёт за май\"]\n    assert page[\"total\"] == 3\n```\n```bash\npython -m pytest -q --cov=app\n# 9 passed\n# TOTAL                       200     19    90%\n```\nКаждый тест отвечает какому-то требованию. Самый ценный — про чужого пользователя: он проверяет чтение, изменение и удаление. Тест по схеме сам заметит новый адрес, в котором забыли вход.\n\nКоманда `python -m pytest` добавляет текущую папку в пути поиска, и `import app` находит наш пакет.\n\n## Запуск\nСначала миграции. Создаём папку Alembic:\n```bash\nexport SECRET_KEY=$(openssl rand -hex 32)\nalembic init migrations\n```\nВ файле `migrations/env.py` строку `target_metadata = None` заменяем на такие:\n```text\nfrom app.config import get_settings\nfrom app.models import Base\n\nconfig.set_main_option(\"sqlalchemy.url\", get_settings().database_url.replace(\"%\", \"%%\"))\ntarget_metadata = Base.metadata\n```\nЗнак процента удваивают, потому что в файле настроек Alembic он имеет особый смысл. Дальше создаём таблицы и запускаем приложение:\n```bash\nalembic revision --autogenerate -m \"users and tasks\"\nalembic upgrade head\nfastapi run app/main.py\n```\nПроверяем весь путь человека из другого терминала:\n```bash\ncurl -X POST localhost:8000/users -H 'Content-Type: application/json' -d '{\"email\":\"anna@example.com\",\"password\":\"long-password\"}'\n# {\"id\":1,\"email\":\"anna@example.com\"}\ncurl -X POST localhost:8000/login -d 'username=anna@example.com&password=long-password'\n# {\"access_token\":\"eyJ...\",\"token_type\":\"bearer\"}\nTOKEN=eyJ...\ncurl -X POST localhost:8000/tasks -H \"Authorization: Bearer $TOKEN\" -H 'Content-Type: application/json' -d '{\"title\":\"Buy milk\",\"priority\":1}'\n# {\"title\":\"Buy milk\",\"priority\":1,\"due\":null,\"id\":1,\"status\":\"todo\",\"created_at\":\"2027-01-01T07:22:49\"}\ncurl localhost:8000/tasks\n# {\"detail\":\"Not authenticated\"}\n```\nДля сервера возьмите `Dockerfile`, `compose.yaml` и workflow из прошлого урока, а в `DATABASE_URL` укажите PostgreSQL: `postgresql+psycopg://shop:пароль@db/shop`. Код менять не нужно, в этом и смысл настроек из окружения.\n\n### Что добавить перед настоящими людьми\nОграничение попыток входа, идентификатор запроса и журнал, подтверждение почты, восстановление пароля, резервные копии базы. И одну новую возможность за раз: требование → схема → миграция → обработчик → тест.\n\n## Типичные ошибки\n- Начинают с кода, а требования придумывают по дороге.\n- Проверяют владельца в каждом обработчике вручную и в одном забывают.\n- Отдают объект таблицы без схемы ответа, и наружу уходит `password_hash`.\n- Меняют модели и забывают создать миграцию: тесты зелёные, а сервер падает.\n\n## Итоги\n- Проект начинается со списка проверяемых требований.\n- Таблицы, схемы и обработчики лежат отдельно, импорты идут в одну сторону.\n- Владелец берётся из токена, проверка доступа — одна общая зависимость.\n- Тесты повторяют требования, в том числе «чужой ничего не видит».\n- Одинаковый код работает с SQLite у вас и с PostgreSQL на сервере.",
  "tasks": [
   {
    "q": "Проверьте, все ли требования покрыты тестами. У каждого теста указано, какие требования он проверяет.\n\nВходные данные:\nВ первой строке номера требований через пробел, например R1 R2 R3. Во второй целое число n (от 0 до 100). Далее n строк: имя теста без пробелов и от одного до десяти номеров через пробел. Номер может быть ошибочным — его нет в первой строке.\n\nВыходные данные:\nДля каждого требования по порядку строка «R1: k» — сколько тестов его проверяют. Затем «без тестов: » и номера через пробел или «без тестов: нет». Если встретились ошибочные номера, последняя строка — «неизвестные: » и эти номера без повторов по алфавиту.",
    "lang": "python",
    "starter": "",
    "solution": "requirements = input().split()\ncounts = dict.fromkeys(requirements, 0)\nunknown = set()\nfor _ in range(int(input())):\n    name, *numbers = input().split()\n    for number in set(numbers):\n        if number in counts:\n            counts[number] += 1\n        else:\n            unknown.add(number)\nfor number in requirements:\n    print(f\"{number}: {counts[number]}\")\nmissing = [number for number in requirements if counts[number] == 0]\nprint(\"без тестов:\", \" \".join(missing) or \"нет\")\nif unknown:\n    print(\"неизвестные:\", *sorted(unknown))",
    "method": "Словарь заранее заполняем нулями, чтобы требования без тестов не потерялись: именно они нам и нужны. set убирает повтор номера внутри одного теста. Процент покрытия кода такого не покажет: он не знает, чего в коде не хватает.",
    "tests": [
     {
      "input": "R1 R2 R3\n3\ntest_register R1\ntest_life R1 R3\ntest_page R3",
      "expected": "R1: 2\nR2: 0\nR3: 2\nбез тестов: R2"
     },
     {
      "input": "R1\n1\ntest_all R1 R1",
      "expected": "R1: 1\nбез тестов: нет"
     },
     {
      "input": "R1 R2\n1\ntest_old R9 R2",
      "expected": "R1: 0\nR2: 1\nбез тестов: R1\nнеизвестные: R9"
     }
    ]
   },
   {
    "q": "Проверьте тело новой задачи по правилам схемы TaskIn.\n\nВходные данные:\nОдна строка — JSON-объект. Поля: title — обязательная строка, после обрезки пробелов по краям от 1 до 100 символов; priority — целое число от 1 до 3, по умолчанию 2; due — дата ГГГГ-ММ-ДД или null, по умолчанию null. Остальные поля игнорируются.\n\nВыходные данные:\nЕсли всё верно — строка «201» и на следующей строке JSON (json.dumps с ensure_ascii=False) с полями title, priority, due по порядку; title уже обрезан. Иначе строка «422» и имена полей с ошибками через пробел в том же порядке. Значения true и false числом не считаются.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom datetime import date\n\ndata = json.loads(input())\ntitle = data.get(\"title\")\npriority = data.get(\"priority\", 2)\ndue = data.get(\"due\")\nerrors = []\n\nif isinstance(title, str) and 1 <= len(title.strip()) <= 100:\n    title = title.strip()\nelse:\n    errors.append(\"title\")\nif type(priority) is not int or not 1 <= priority <= 3:\n    errors.append(\"priority\")\nif due is not None:\n    try:\n        if date.fromisoformat(due).isoformat() != due:\n            raise ValueError\n    except (TypeError, ValueError):\n        errors.append(\"due\")\n\nif errors:\n    print(422)\n    print(*errors)\nelse:\n    print(201)\n    print(json.dumps({\"title\": title, \"priority\": priority, \"due\": due}, ensure_ascii=False))",
    "method": "Pydantic делает ровно это: обрезает, сверяет тип и границы, собирает все ошибки сразу. bool в Python — разновидность int, поэтому здесь нужен type, а не isinstance. Дату проверяет сам класс date: он знает, что 30 февраля не бывает. fromisoformat понимает и запись 20300501, поэтому сверяем дату с её обычным видом.",
    "tests": [
     {
      "input": "{\"title\": \"  Купить хлеб \", \"due\": \"2030-05-01\", \"owner_id\": 7}",
      "expected": "201\n{\"title\": \"Купить хлеб\", \"priority\": 2, \"due\": \"2030-05-01\"}"
     },
     {
      "input": "{\"title\": \"   \", \"priority\": true, \"due\": \"2030-02-30\"}",
      "expected": "422\ntitle priority due"
     },
     {
      "input": "{\"priority\": 4}",
      "expected": "422\ntitle priority"
     }
    ]
   },
   {
    "q": "Напишите запрос для сводки по людям: сколько у каждого незавершённых задач и сколько из них просрочено на 1 мая 2030 года.\n\nТаблицы:\nusers — id (номер) и email (почта).\ntasks — id, owner_id (номер владельца), title, status ('todo', 'doing' или 'done') и due (срок в виде 'ГГГГ-ММ-ДД' или NULL).\n\nВыходные данные:\nСтолбцы: email, число задач со статусом не 'done', число из них со сроком раньше '2030-05-01'. В списке должны быть все люди, в том числе без задач (тогда нули). Порядок: сначала у кого больше просроченных, при равенстве — по email.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT u.email,\n       COUNT(t.id) AS open_tasks,\n       COUNT(CASE WHEN t.due < '2030-05-01' THEN 1 END) AS overdue\nFROM users AS u\nLEFT JOIN tasks AS t ON t.owner_id = u.id AND t.status <> 'done'\nGROUP BY u.id, u.email\nORDER BY overdue DESC, u.email;",
    "method": "Условие на статус стоит в ON, а не в WHERE: иначе люди без открытых задач исчезли бы из результата. COUNT считает только не NULL, поэтому CASE без ELSE отбирает просроченные. Сравнение с NULL не бывает истинным, и задачи без срока не попадут в просроченные.",
    "tests": [
     {
      "setup": "CREATE TABLE users (id INTEGER, email TEXT);\nCREATE TABLE tasks (id INTEGER, owner_id INTEGER, title TEXT, status TEXT, due TEXT);\nINSERT INTO users VALUES (1, 'anna@example.com'), (2, 'oleg@example.com'), (3, 'vera@example.com');\nINSERT INTO tasks VALUES (1, 1, 'a', 'todo', '2030-04-30'), (2, 1, 'b', 'done', '2030-01-01'), (3, 2, 'c', 'doing', '2030-04-01'), (4, 2, 'd', 'todo', '2030-03-01'), (5, 1, 'e', 'todo', NULL);",
      "expected": "oleg@example.com|2|2\nanna@example.com|2|1\nvera@example.com|0|0"
     },
     {
      "setup": "CREATE TABLE users (id INTEGER, email TEXT);\nCREATE TABLE tasks (id INTEGER, owner_id INTEGER, title TEXT, status TEXT, due TEXT);\nINSERT INTO users VALUES (1, 'b@example.com'), (2, 'a@example.com');\nINSERT INTO tasks VALUES (1, 1, 'x', 'done', '2029-01-01');",
      "expected": "a@example.com|0|0\nb@example.com|0|0"
     },
     {
      "setup": "CREATE TABLE users (id INTEGER, email TEXT);\nCREATE TABLE tasks (id INTEGER, owner_id INTEGER, title TEXT, status TEXT, due TEXT);\nINSERT INTO users VALUES (1, 'a@example.com');\nINSERT INTO tasks VALUES (1, 1, 'x', 'todo', '2030-05-01'), (2, 1, 'y', 'todo', '2030-06-01');",
      "expected": "a@example.com|2|0"
     }
    ]
   },
   {
    "q": "Примените частичное изменение задачи, как обработчик PATCH. Поле, которого нет в запросе, не меняется. Поле со значением null меняется на null, но это разрешено только для due.\n\nВходные данные:\nДве строки. Первая — задача в JSON с полями title, status, priority, due. Вторая — запрос: JSON-объект с любыми из этих полей. Значения верных типов, кроме возможного null. Других полей нет.\n\nВыходные данные:\nЕсли null прислан не для due — строка «422: » и имена таких полей через пробел в порядке запроса. Если ничего не изменилось — «без изменений». Иначе для каждого изменённого поля в порядке запроса строка «поле: старое -> новое», оба значения записаны как JSON.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ntask = json.loads(input())\npatch = json.loads(input())\nwrong = [name for name, value in patch.items() if value is None and name != \"due\"]\nif wrong:\n    print(\"422:\", *wrong)\nelse:\n    changed = False\n    for name, value in patch.items():\n        if task[name] != value:\n            changed = True\n            before = json.dumps(task[name], ensure_ascii=False)\n            after = json.dumps(value, ensure_ascii=False)\n            print(f\"{name}: {before} -> {after}\")\n    if not changed:\n        print(\"без изменений\")",
    "method": "«Не прислали» и «прислали null» — разные просьбы. Первую видно по отсутствию ключа, как в exclude_unset. Сначала проверяем весь запрос и только потом меняем: нельзя применить половину и вернуть ошибку.",
    "tests": [
     {
      "input": "{\"title\": \"Отчёт\", \"status\": \"todo\", \"priority\": 2, \"due\": \"2030-05-01\"}\n{\"status\": \"doing\", \"due\": null}",
      "expected": "status: \"todo\" -> \"doing\"\ndue: \"2030-05-01\" -> null"
     },
     {
      "input": "{\"title\": \"Отчёт\", \"status\": \"todo\", \"priority\": 2, \"due\": null}\n{\"priority\": 2, \"due\": null}",
      "expected": "без изменений"
     },
     {
      "input": "{\"title\": \"Отчёт\", \"status\": \"todo\", \"priority\": 2, \"due\": null}\n{\"title\": null, \"status\": \"done\", \"priority\": null}",
      "expected": "422: title priority"
     }
    ]
   },
   {
    "q": "Подготовьте письма-напоминания. Каждому человеку — одно письмо о незавершённых задачах, которые просрочены или заканчиваются сегодня либо завтра.\n\nВходные данные:\nВ первой строке сегодняшняя дата ГГГГ-ММ-ДД. Во второй целое число n (от 1 до 100). Далее n строк «почта;статус;срок;название»: статус — todo, doing или done, срок — дата или «-», если срока нет. В названии нет точки с запятой.\n\nВыходные данные:\nДля каждого человека, которому есть о чём напомнить, по алфавиту почты: строка «почта: k», затем k строк «  слово: название» (два пробела в начале). Слово — «просрочено», «сегодня» или «завтра». Задачи идут по сроку, при равном сроке — в порядке ввода. Если писем нет, выведите «писем нет».",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import date\n\ntoday = date.fromisoformat(input().strip())\nletters = {}\nfor _ in range(int(input())):\n    email, status, due, title = input().split(\";\")\n    if status == \"done\" or due == \"-\":\n        continue\n    days = (date.fromisoformat(due) - today).days\n    if days <= 1:\n        letters.setdefault(email, []).append((days, title))\n\nfor email in sorted(letters):\n    print(f\"{email}: {len(letters[email])}\")\n    for days, title in sorted(letters[email], key=lambda item: item[0]):\n        word = \"просрочено\" if days < 0 else (\"сегодня\", \"завтра\")[days]\n        print(f\"  {word}: {title}\")\nif not letters:\n    print(\"писем нет\")",
    "method": "Разность дат даёт число дней, и конец месяца считать не приходится. Сортировка Python устойчивая: с ключом по сроку равные задачи остаются в порядке ввода. В проекте эту функцию раз в сутки запускал бы планировщик, а письма отправляла очередь.",
    "tests": [
     {
      "input": "2030-04-30\n5\noleg@example.com;todo;2030-05-01;Сдать отчёт\nanna@example.com;done;2030-04-01;Старое\noleg@example.com;doing;2030-04-28;Ответить на письмо\nanna@example.com;todo;2030-04-30;Купить билеты\nanna@example.com;todo;-;Когда-нибудь",
      "expected": "anna@example.com: 1\n  сегодня: Купить билеты\noleg@example.com: 2\n  просрочено: Ответить на письмо\n  завтра: Сдать отчёт"
     },
     {
      "input": "2030-01-01\n1\na@example.com;todo;2030-01-03;Позже",
      "expected": "писем нет"
     },
     {
      "input": "2029-12-31\n2\na@example.com;todo;2030-01-01;Второе\na@example.com;todo;2030-01-01;Первое",
      "expected": "a@example.com: 2\n  завтра: Второе\n  завтра: Первое"
     }
    ]
   },
   {
    "q": "Постройте страницу списка задач: отбор, поиск, сортировка, счёт и срез.\n\nВходные данные:\nВ первой строке JSON-список задач: у каждой id, owner, title, status, priority. Во второй — имя вошедшего человека. В третьей — JSON-объект с параметрами, любой можно пропустить: status (строка), q (строка поиска в названии без учёта регистра, по умолчанию пустая), limit (по умолчанию 20), offset (по умолчанию 0).\n\nВыходные данные:\nСтроки «id. название» для задач этой страницы. Берутся только задачи вошедшего, порядок — по priority, затем по id. Затем строка «показано A из B», где B — число всех подходящих задач. Если после этой страницы есть ещё, добавьте строку «дальше: offset=N».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ntasks = json.loads(input())\nuser = input().strip()\nparams = json.loads(input())\nstatus = params.get(\"status\")\ntext = params.get(\"q\", \"\").lower()\nlimit = params.get(\"limit\", 20)\noffset = params.get(\"offset\", 0)\n\nfound = [\n    task for task in tasks\n    if task[\"owner\"] == user\n    and (status is None or task[\"status\"] == status)\n    and text in task[\"title\"].lower()\n]\nfound.sort(key=lambda task: (task[\"priority\"], task[\"id\"]))\npage = found[offset:offset + limit]\nfor task in page:\n    print(f\"{task['id']}. {task['title']}\")\nprint(f\"показано {len(page)} из {len(found)}\")\nif offset + limit < len(found):\n    print(f\"дальше: offset={offset + limit}\")",
    "method": "Порядок шагов важен: сначала отбор, потом счёт, и только затем срез. Если посчитать после среза, клиент никогда не узнает, что есть ещё страницы. Отбор по владельцу стоит первым: это защита, а не украшение.",
    "tests": [
     {
      "input": "[{\"id\": 1, \"owner\": \"anna\", \"title\": \"Отчёт за май\", \"status\": \"todo\", \"priority\": 3}, {\"id\": 2, \"owner\": \"oleg\", \"title\": \"Отчёт\", \"status\": \"todo\", \"priority\": 1}, {\"id\": 3, \"owner\": \"anna\", \"title\": \"Письмо\", \"status\": \"done\", \"priority\": 1}, {\"id\": 4, \"owner\": \"anna\", \"title\": \"Проверить отчёт\", \"status\": \"todo\", \"priority\": 2}]\nanna\n{\"q\": \"ОТЧЁТ\"}",
      "expected": "4. Проверить отчёт\n1. Отчёт за май\nпоказано 2 из 2"
     },
     {
      "input": "[{\"id\": 5, \"owner\": \"a\", \"title\": \"x\", \"status\": \"todo\", \"priority\": 2}, {\"id\": 4, \"owner\": \"a\", \"title\": \"y\", \"status\": \"todo\", \"priority\": 2}, {\"id\": 6, \"owner\": \"a\", \"title\": \"z\", \"status\": \"todo\", \"priority\": 2}]\na\n{\"limit\": 2}",
      "expected": "4. y\n5. x\nпоказано 2 из 3\nдальше: offset=2"
     },
     {
      "input": "[{\"id\": 1, \"owner\": \"a\", \"title\": \"x\", \"status\": \"todo\", \"priority\": 1}]\na\n{\"status\": \"done\", \"offset\": 5}",
      "expected": "показано 0 из 0"
     }
    ]
   },
   {
    "q": "Решите, что ответит защищённый адрес GET /tasks/{id}. Проверки идут в таком порядке: токен, человек, номер, владелец.\n\nВходные данные:\nТри строки и список запросов. Первая — целое число now, текущее время. Вторая — номера существующих пользователей через пробел. Третья — JSON-объект задач: номер задачи (строка) → номер владельца (число). Затем целое число n (от 1 до 100) и n строк «токен номер». Токен — «-», если его нет, иначе «sub:exp:подпись», где sub — номер человека, exp — время окончания, подпись — слово ok или bad. Номер — слово из пути.\n\nВыходные данные:\nДля каждого запроса код: 401 — нет токена, подпись bad, срок вышел (now не меньше exp) или человека нет; 422 — номер не состоит из одних цифр; 404 — задачи нет или она чужая; 200 — всё верно. В конце строка «отказов: k» — сколько кодов не равны 200.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nnow = int(input())\nusers = set(input().split())\ntasks = json.loads(input())\n\ndef current_user(token):\n    if token == \"-\":\n        return None\n    sub, exp, signature = token.split(\":\")\n    if signature != \"ok\" or now >= int(exp) or sub not in users:\n        return None\n    return sub\n\ndef answer(token, number):\n    user = current_user(token)\n    if user is None:\n        return 401\n    if not (number.isascii() and number.isdigit()):\n        return 422\n    owner = tasks.get(str(int(number)))\n    return 200 if owner is not None and str(owner) == user else 404\n\ncodes = [answer(*input().split()) for _ in range(int(input()))]\nprint(*codes, sep=\"\\n\")\nprint(\"отказов:\", sum(code != 200 for code in codes))",
    "method": "Функция current_user отвечает на вопрос «кто это», answer — «можно ли». Так же разделены зависимости в проекте. Чужая и несуществующая задачи дают один и тот же код, и по ответам нельзя узнать, какие номера заняты.",
    "tests": [
     {
      "input": "1000\n1 2\n{\"10\": 1, \"11\": 2}\n6\n- 10\n1:2000:ok 10\n1:2000:ok 11\n1:1000:ok 10\n1:2000:bad 10\n2:2000:ok abc",
      "expected": "401\n200\n404\n401\n401\n422\nотказов: 5"
     },
     {
      "input": "5\n7\n{\"1\": 7}\n2\n7:6:ok 1\n7:6:ok 2",
      "expected": "200\n404\nотказов: 1"
     },
     {
      "input": "5\n7\n{\"1\": 8}\n2\n8:6:ok 1\n- abc",
      "expected": "401\n401\nотказов: 2"
     }
    ]
   },
   {
    "q": "Напишите обработчик удаления задачи для роутера из урока.\n\nЧто нужно написать:\nФункцию delete_task на Python. Она подключена к router по методу DELETE и пути \"/{task_id}\", отвечает кодом 204. Параметры: task с готовым типом OwnTask и db с типом Db. Функция удаляет задачу через сессию и фиксирует изменения. Импорты и сам router уже есть, писать их не нужно.",
    "lang": "text",
    "starter": "",
    "solution": "@router.delete(\"/{task_id}\", status_code=204)\ndef delete_task(task: OwnTask, db: Db) -> None:\n    db.delete(task)\n    db.commit()",
    "method": "Обработчик такой короткий, потому что вход, поиск и проверку владельца сделала зависимость OwnTask. Она же прочтёт task_id из пути. Без commit сессия закроется, и удаление откатится, хотя клиент получит 204.",
    "tests": [
     {
      "check": "/@router\\.delete\\(\\s*(path\\s*=\\s*)?[\"']\\/\\{task_id\\}[\"'][^)]*status_code\\s*=\\s*(204|status\\.HTTP_204_NO_CONTENT)/.test(code)",
      "label": "Метод DELETE, путь и код 204"
     },
     {
      "check": "/def\\s+delete_task\\(/.test(code) && /def\\s+delete_task\\([^)]*\\btask\\s*:\\s*OwnTask\\b/.test(code) && /def\\s+delete_task\\([^)]*\\bdb\\s*:\\s*Db\\b/.test(code)",
      "label": "Параметры task: OwnTask и db: Db"
     },
     {
      "check": "(() => { const d = code.search(/\\bdb\\.delete\\(\\s*task\\s*\\)/), c = code.search(/\\bdb\\.commit\\(\\s*\\)/); return d >= 0 && c > d && !/return\\s+[^N\\s]/.test(code); })()",
      "label": "Задача удалена и изменения зафиксированы"
     }
    ]
   },
   {
    "q": "Соберите маленькую модель всего API в памяти. Она принимает команды и отвечает кодами, как настоящее приложение.\n\nВходные данные:\nВ первой строке пары «токен=имя» через пробел. Во второй целое число n (от 1 до 100). Далее n команд:\n«POST токен JSON» — создать задачу (поля title и priority, priority можно пропустить, тогда 2);\n«GET токен id», «DELETE токен id»;\n«PATCH токен id JSON» — изменить любые из полей title, priority, status;\n«LIST токен».\nid — целое число. Title верен, если это непустая строка, priority — если это целое число от 1 до 3, status — если это todo, doing или done. Новые задачи получают номера с 1 и статус todo, номера не повторяются.\n\nВыходные данные:\nДля каждой команды одна строка. Неизвестный токен — 401. Задачи нет или она чужая — 404. Неверное поле или нет title при создании — 422. Проверки идут в этом порядке. Создание — «201 id», чтение и изменение — «200 id title status priority», удаление — «204». Список — «200 [номера через пробел]», только свои задачи по priority, затем по id; пустой список — «200 []».",
    "lang": "python",
    "starter": "import json\n\ntokens = dict(pair.split(\"=\") for pair in input().split())\ntasks = {}",
    "solution": "import json\n\ntokens = dict(pair.split(\"=\") for pair in input().split())\ntasks = {}\nlast_id = 0\n\nCHECKS = {\n    \"title\": lambda value: isinstance(value, str) and value != \"\",\n    \"priority\": lambda value: type(value) is int and 1 <= value <= 3,\n    \"status\": lambda value: value in (\"todo\", \"doing\", \"done\"),\n}\n\ndef valid(data, allowed):\n    return all(CHECKS[name](data[name]) for name in allowed if name in data)\n\ndef show(number):\n    task = tasks[number]\n    return f\"200 {number} {task['title']} {task['status']} {task['priority']}\"\n\ndef handle(line):\n    global last_id\n    method, token, *rest = line.split(maxsplit=2)\n    user = tokens.get(token)\n    if user is None:\n        return \"401\"\n    if method == \"LIST\":\n        own = [number for number, task in tasks.items() if task[\"owner\"] == user]\n        own.sort(key=lambda number: (tasks[number][\"priority\"], number))\n        return f\"200 [{' '.join(map(str, own))}]\"\n    if method == \"POST\":\n        data = json.loads(rest[0])\n        if \"title\" not in data or not valid(data, (\"title\", \"priority\")):\n            return \"422\"\n        last_id += 1\n        tasks[last_id] = {\"owner\": user, \"title\": data[\"title\"], \"status\": \"todo\",\n                          \"priority\": data.get(\"priority\", 2)}\n        return f\"201 {last_id}\"\n    number, _, body = rest[0].partition(\" \")\n    number = int(number)\n    if number not in tasks or tasks[number][\"owner\"] != user:\n        return \"404\"\n    if method == \"DELETE\":\n        del tasks[number]\n        return \"204\"\n    if method == \"PATCH\":\n        data = json.loads(body)\n        if not valid(data, CHECKS):\n            return \"422\"\n        tasks[number].update({name: data[name] for name in CHECKS if name in data})\n    return show(number)\n\nfor _ in range(int(input())):\n    print(handle(input()))",
    "method": "Один split с maxsplit отделяет JSON, в котором есть свои пробелы. Проверки полей лежат в словаре и служат и созданию, и изменению. Из тела берём только известные поля: иначе запрос с \"owner\" передал бы задачу другому человеку. Номер растёт отдельно от числа задач, поэтому после удаления номера не повторяются.",
    "tests": [
     {
      "input": "t1=anna t2=oleg\n8\nPOST t1 {\"title\": \"Buy milk\", \"priority\": 3}\nPOST t1 {\"title\": \"Call mom\"}\nGET t2 1\nPATCH t1 1 {\"status\": \"done\", \"owner\": \"oleg\"}\nLIST t1\nDELETE t1 2\nLIST t1\nLIST t2",
      "expected": "201 1\n201 2\n404\n200 1 Buy milk done 3\n200 [2 1]\n204\n200 [1]\n200 []"
     },
     {
      "input": "a=anna\n5\nPOST b {\"title\": \"x\"}\nPOST a {\"title\": \"\"}\nPOST a {\"priority\": 1}\nPOST a {\"title\": \"x\", \"priority\": 5}\nGET a 1",
      "expected": "401\n422\n422\n422\n404"
     },
     {
      "input": "a=anna\n5\nPOST a {\"title\": \"one\"}\nDELETE a 1\nPOST a {\"title\": \"two\"}\nPATCH a 2 {\"priority\": 0}\nGET a 2",
      "expected": "201 1\n204\n201 2\n422\n200 2 two todo 2"
     }
    ]
   },
   {
    "q": "Завершите проект и добавьте в него свою возможность.\n\nЧто сделать:\nСоберите приложение из урока, создайте миграцию и добейтесь прохождения всех тестов. Затем добавьте метки задач: таблицу tags, связь «многие ко многим» с задачами, поле tags в ответе и отбор списка по метке. Идите по порядку: требование, модель, миграция, схема, обработчик, тест. Напишите README.md и .env.example, запустите всё через docker compose с PostgreSQL. Попросите знакомого запустить проект только по README.\n\nРезультат:\nТесты проходят, среди них есть проверка, что чужие метки не видны. Миграции применяются к пустой базе командой alembic upgrade head. Проект запускается по README без ваших подсказок, а страница /docs понятна без объяснений.",
    "lang": "python",
    "starter": "",
    "solution": "from sqlalchemy import Column, ForeignKey, String, Table, UniqueConstraint\nfrom sqlalchemy.orm import Mapped, mapped_column, relationship\n\ntask_tags = Table(\n    \"task_tags\",\n    Base.metadata,\n    Column(\"task_id\", ForeignKey(\"tasks.id\", ondelete=\"CASCADE\"), primary_key=True),\n    Column(\"tag_id\", ForeignKey(\"tags.id\", ondelete=\"CASCADE\"), primary_key=True),\n)\n\nclass Tag(Base):\n    __tablename__ = \"tags\"\n    __table_args__ = (UniqueConstraint(\"owner_id\", \"name\"),)\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str] = mapped_column(String(30))\n    owner_id: Mapped[int] = mapped_column(ForeignKey(\"users.id\", ondelete=\"CASCADE\"))\n\n# в класс Task добавляется поле:\n# tags: Mapped[list[Tag]] = relationship(secondary=task_tags)",
    "method": "Метка принадлежит человеку, поэтому у неё есть owner_id, а имя уникально только внутри одного владельца. Связь хранится в отдельной таблице из двух номеров. Загружайте метки вместе со списком, например через selectinload, чтобы не делать отдельный запрос на каждую задачу.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "Почему на чужую задачу API отвечает 404, а не 403?",
    "o": [
     "Код 403 запрещён стандартом для GET",
     "Код 403 выдал бы, что такая задача есть",
     "FastAPI не умеет возвращать код 403",
     "Код 404 клиент обрабатывает быстрее"
    ],
    "a": 1,
    "e": "По одинаковым ответам нельзя узнать, какие номера заняты."
   },
   {
    "q": "Откуда обработчик создания берёт владельца новой задачи?",
    "o": [
     "Из поля owner_id в теле запроса",
     "Из параметра пути с номером человека",
     "Из пользователя, определённого по токену",
     "Из последней записи в таблице users"
    ],
    "a": 2,
    "e": "Данным клиента о самом себе верить нельзя: любой назвался бы другим человеком."
   },
   {
    "q": "Зачем при неизвестной почте всё равно проверять пароль по FAKE_HASH?",
    "o": [
     "Чтобы записать попытку входа в таблицу",
     "Чтобы заранее прогреть библиотеку Argon2",
     "Чтобы пользователь создался автоматически",
     "Чтобы время ответа не выдавало, есть ли почта"
    ],
    "a": 3,
    "e": "Хеширование занимает заметное время. Быстрый отказ показал бы, что такой почты нет."
   },
   {
    "q": "Что защитит от двух одновременных регистраций с одной почтой?",
    "o": [
     "Проверка в коде перед вставкой записи",
     "Ограничение unique в самой базе данных",
     "Повторный запрос клиента через секунду",
     "Пометка async у функции регистрации"
    ],
    "a": 1,
    "e": "Между проверкой и вставкой успевает вклиниться второй запрос. Базу обойти нельзя, её ошибку превращаем в 409."
   },
   {
    "q": "Чем полезна зависимость get_own_task?",
    "o": [
     "Она ускоряет запросы к таблице задач",
     "Она создаёт задачу, если её ещё нет",
     "Проверка владельца написана один раз для всех",
     "Она скрывает адреса из документации"
    ],
    "a": 2,
    "e": "Обработчик с параметром OwnTask не может забыть о проверке доступа."
   },
   {
    "q": "Почему в conftest.py переменные окружения заданы до импорта приложения?",
    "o": [
     "pytest запрещает менять их внутри фикстур",
     "Иначе фикстура client выполнится дважды",
     "Настройки читаются уже во время импорта",
     "Так тесты видны команде pytest --cov"
    ],
    "a": 2,
    "e": "Модуль db.py создаёт движок при импорте, и к этому моменту настройки должны быть готовы."
   },
   {
    "q": "Клиент прислал PATCH с телом {\"status\": \"done\"}. Почему title не стал пустым?",
    "o": [
     "Pydantic запрещает пустые строки по умолчанию",
     "exclude_unset=True оставляет только присланные поля",
     "SQLAlchemy не записывает пустые значения в базу",
     "База хранит прежнее значение в отдельной колонке"
    ],
    "a": 1,
    "e": "Значения по умолчанию из TaskPatch в базу не попадают."
   },
   {
    "q": "Зачем к сортировке по важности добавлен Task.id?",
    "o": [
     "Чтобы база использовала первичный ключ",
     "Чтобы скрыть чужие задачи из списка",
     "Чтобы порядок равных задач был однозначным",
     "Чтобы новые задачи всегда были первыми"
    ],
    "a": 2,
    "e": "Без этого порядок равных строк не определён, и задача может попасть на две страницы или ни на одну."
   },
   {
    "q": "Вы изменили models.py, тесты зелёные, а сервер падает. Что забыли?",
    "o": [
     "Обновить версию в настройках FastAPI",
     "Добавить новые поля в README.md",
     "Перезапустить страницу /docs в браузере",
     "Создать и применить миграцию Alembic"
    ],
    "a": 3,
    "e": "Тесты создают таблицы через create_all, а база на сервере меняется только миграциями."
   },
   {
    "q": "С чего начинать новую возможность в таком проекте?",
    "o": [
     "С нового обработчика в роутере",
     "С требования, которое можно проверить",
     "С обновления всех библиотек проекта",
     "С подбора названия для таблицы"
    ],
    "a": 1,
    "e": "От требования зависят модель, схема, обработчик и тест. Без него неясно, когда работа закончена."
   }
  ]
 }
]);
