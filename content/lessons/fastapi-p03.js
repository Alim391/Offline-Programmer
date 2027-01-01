addLessons("fastapi", [
 {
  "id": "fa-4-1",
  "body": "## Почему один медленный запрос тормозит всех\nПредставьте кафе с одним официантом. Он принял заказ, отдал его на кухню и, пока блюдо готовится, обслуживает другие столы. Это и есть асинхронный сервер: один поток, который не стоит без дела. Но если официант сам встанет к плите на десять минут, весь зал будет ждать. Так выглядит **блокирующий код** внутри `async def`.\n\nРаботу делят на два вида:\n- **ожидание** (I/O) — ответ базы, чужого API, диска. Процессор в это время свободен, и асинхронность помогает;\n- **вычисления** (CPU) — обработка картинки, большой отчёт. Процессор занят, и `await` здесь ничего не ускорит.\n\nАсинхронность не делает отдельный запрос быстрее. Она позволяет одному процессу держать много ожидающих запросов сразу.\n\n## Async Endpoints: замер трёх вариантов\nСравним три обработчика, каждый «работает» 0,3 секунды. Чтобы послать пять запросов одновременно, возьмём `httpx.AsyncClient`. Параметр `ASGITransport` направляет запросы прямо в приложение, без сервера.\n```python\nimport asyncio\nimport time\nimport httpx\nfrom fastapi import FastAPI\n\napp = FastAPI()\n\n@app.get(\"/blocking\")\nasync def blocking():\n    time.sleep(0.3)              # плохо: держит цикл событий\n\n@app.get(\"/awaiting\")\nasync def awaiting():\n    await asyncio.sleep(0.3)     # хорошо: отпускает цикл событий\n\n@app.get(\"/threaded\")\ndef threaded():\n    time.sleep(0.3)              # хорошо: работает в отдельном потоке\n\nasync def main():\n    transport = httpx.ASGITransport(app=app)\n    async with httpx.AsyncClient(transport=transport, base_url=\"http://example\") as client:\n        for path in (\"/blocking\", \"/awaiting\", \"/threaded\"):\n            start = time.perf_counter()\n            await asyncio.gather(*[client.get(path) for _ in range(5)])\n            print(path, round(time.perf_counter() - start, 1))\n\nasyncio.run(main())\n# /blocking 1.5\n# /awaiting 0.3\n# /threaded 0.3\n```\nВ первом случае запросы встали в очередь: 5 × 0,3 = 1,5 секунды. Причём в очередь встают **все** адреса приложения, даже `/health`.\n\n## Блокирующий код: как узнать и исправить\nВнутри `async def` опасны:\n- `time.sleep` — замените на `await asyncio.sleep`;\n- `requests` и обычный `urllib` — замените на `httpx.AsyncClient`;\n- обычный движок SQLAlchemy — возьмите асинхронный или объявите обработчик через `def`;\n- чтение больших файлов, хеширование паролей, тяжёлые расчёты.\n\nЕсли асинхронной замены нет, отдельный вызов уводят в поток функцией `asyncio.to_thread`. Ей передают саму функцию и аргументы:\n```python\nimport asyncio\nimport time\n\ndef slow_report(name):\n    time.sleep(0.2)              # старая библиотека без await\n    return f\"отчёт {name}\"\n\nasync def heartbeat():\n    for _ in range(3):\n        print(\"сервер отвечает\")\n        await asyncio.sleep(0.05)\n\nasync def main():\n    report, _ = await asyncio.gather(asyncio.to_thread(slow_report, \"май\"), heartbeat())\n    print(report)\n\nasyncio.run(main())\n# сервер отвечает\n# сервер отвечает\n# сервер отвечает\n# отчёт май\n```\nНайти виновника помогает режим отладки asyncio. Он предупреждает, если один шаг занял цикл дольше 0,1 секунды. Включите его переменной окружения на время разработки:\n```bash\nPYTHONASYNCIODEBUG=1 fastapi dev main.py\n# Executing <Task ...> took 0.301 seconds\n```\n\n## Пул потоков и его предел\nПотоки для `def`-обработчиков берутся из **пула**. В нём не больше 40 потоков на процесс. Если 40 запросов ждут медленную базу, сорок первый встанет в очередь. Проверим на пуле из двух потоков:\n```python\nimport asyncio\nimport time\nimport anyio.to_thread\nimport httpx\nfrom fastapi import FastAPI\n\napp = FastAPI()\n\n@app.get(\"/slow\")\ndef slow():\n    time.sleep(0.2)\n\nasync def main():\n    limiter = anyio.to_thread.current_default_thread_limiter()\n    print(\"потоков:\", limiter.total_tokens)\n    limiter.total_tokens = 2\n    transport = httpx.ASGITransport(app=app)\n    async with httpx.AsyncClient(transport=transport, base_url=\"http://example\") as client:\n        start = time.perf_counter()\n        await asyncio.gather(*[client.get(\"/slow\") for _ in range(6)])\n        print(round(time.perf_counter() - start, 1))\n\nasyncio.run(main())\n# потоков: 40\n# 0.6\n```\nШесть запросов по два — три захода по 0,2 секунды. Увеличивать пул стоит осторожно: если у базы всего 10 соединений, остальные потоки будут просто ждать их.\n\nВычислениям потоки почти не помогают: обычный Python выполняет код одновременно только в одном потоке (вы помните GIL). Тяжёлый расчёт отдают процессам (`ProcessPoolExecutor`) или отдельному сервису с очередью — о нём урок 4.3.\n\n## asyncio.gather: несколько ожиданий сразу\nСтраница профиля собирает данные из трёх мест. Если ждать по очереди, времена складываются. Если вместе — ждём только самое долгое:\n```python\nimport asyncio\nimport time\n\nasync def fetch(name, seconds):\n    await asyncio.sleep(seconds)\n    return name\n\nasync def main():\n    start = time.perf_counter()\n    data = await asyncio.gather(fetch(\"профиль\", 0.1), fetch(\"заказы\", 0.3), fetch(\"бонусы\", 0.2))\n    print(data, round(time.perf_counter() - start, 1))\n\nasyncio.run(main())        # ['профиль', 'заказы', 'бонусы'] 0.3\n```\nРезультаты идут в порядке аргументов, а не в порядке готовности. Вместе можно запускать только **независимые** запросы: если для заказов нужен номер из профиля, сначала дождитесь профиля.\n\n### Ошибка в одном из запросов\nОбычно первая же ошибка вылетает из `gather`. С параметром `return_exceptions=True` она вернётся как значение, и страницу можно показать без бонусов. Добавим и предел ожидания:\n```python\nimport asyncio\n\nasync def fetch(name, seconds):\n    async with asyncio.timeout(0.1):\n        await asyncio.sleep(seconds)\n        return name\n\nasync def main():\n    results = await asyncio.gather(fetch(\"профиль\", 0), fetch(\"бонусы\", 5), return_exceptions=True)\n    print([None if isinstance(item, Exception) else item for item in results])\n\nasyncio.run(main())        # ['профиль', None]\n```\n\n### Не больше N сразу\n`gather` на тысячу адресов откроет тысячу соединений, и чужой сервер вас заблокирует. Число одновременных дел ограничивает `asyncio.Semaphore`. Это счётчик пропусков: вошёл — взял, вышел — вернул, пропусков нет — ждёшь.\n```python\nimport asyncio\n\nactive = peak = 0\n\nasync def load(number, gate):\n    global active, peak\n    async with gate:\n        active += 1\n        peak = max(peak, active)\n        await asyncio.sleep(0.01)\n        active -= 1\n\nasync def main():\n    gate = asyncio.Semaphore(3)\n    await asyncio.gather(*[load(n, gate) for n in range(10)])\n    print(\"одновременно не больше\", peak)\n\nasyncio.run(main())        # одновременно не больше 3\n```\n\n> Одна сессия AsyncSession не умеет выполнять два запроса сразу. Не передавайте её в gather: каждому делу нужна своя сессия.\n\n## Кеш Redis\nСамый быстрый запрос — тот, который не пришлось выполнять. **Кеш** хранит готовый ответ и отдаёт его снова. Обычный словарь для этого плох: у каждого процесса он свой и пропадает при перезапуске. **Redis** — отдельный сервер, который хранит пары «ключ — значение» в памяти и доступен всем процессам. Запускают его отдельно, библиотеку ставят командой `pip install redis`.\n\nНужны всего три команды:\n- `get(ключ)` — значение или `None`;\n- `set(ключ, значение, ex=60)` — записать на 60 секунд. Срок жизни называют **TTL**;\n- `delete(ключ)` — удалить.\n\nСхема работы: посмотреть в кеш → если пусто, сходить в базу → положить в кеш.\n```python\nimport asyncio\nimport json\nimport redis.asyncio as redis\n\ncache = redis.Redis(host=\"localhost\", port=6379, decode_responses=True)\n\nasync def load_from_db(book_id):\n    print(\"идём в базу\")\n    return {\"id\": book_id, \"title\": \"Дюна\"}\n\nasync def get_book(book_id):\n    key = f\"book:{book_id}\"\n    try:\n        saved = await cache.get(key)\n        if saved is not None:\n            return json.loads(saved)\n        book = await load_from_db(book_id)\n        await cache.set(key, json.dumps(book), ex=60)\n        return book\n    except redis.ConnectionError:            # Redis не запущен: работаем без него\n        return await load_from_db(book_id)\n\nasync def main():\n    print(await get_book(1))\n    print(await get_book(1))\n    await cache.aclose()\n\nasyncio.run(main())\n# идём в базу\n# {'id': 1, 'title': 'Дюна'}\n# {'id': 1, 'title': 'Дюна'}\n```\nВторой раз база не понадобилась. Если Redis не запущен, «идём в базу» напечатается дважды, но программа не упадёт: кеш ускоряет, и его поломка не должна ломать сайт.\n\nRedis хранит текст и байты, поэтому словарь превращаем в JSON. В приложении клиента создают один раз в lifespan, а обработчику передают через зависимость.\n\n### Когда кеш врёт\n- После изменения книги удалите ключ: `await cache.delete(\"book:1\")`. Иначе до конца TTL люди видят старое. TTL нужен всё равно — на случай, если удалить забыли.\n- В ключе должно быть всё, от чего зависит ответ: номер, страница, язык. Если ответ личный — и номер пользователя. Забыли его — один человек увидит заказы другого.\n- Когда популярный ключ протухает, сотня запросов разом бежит в базу. Это **лавина**. Помогает замок: первый считает, остальные ждут его результат.\n\nЗамок для корутин — `asyncio.Lock`. Он действует внутри одного процесса:\n```python\nimport asyncio\n\ncache = {}\nlock = asyncio.Lock()\nloads = 0\n\nasync def get_rate():\n    global loads\n    if \"rate\" not in cache:\n        async with lock:\n            if \"rate\" not in cache:          # пока ждали, другой мог успеть\n                loads += 1\n                await asyncio.sleep(0.05)\n                cache[\"rate\"] = 92\n    return cache[\"rate\"]\n\nasync def main():\n    await asyncio.gather(*[get_rate() for _ in range(100)])\n    print(\"обращений к базе:\", loads)\n\nasyncio.run(main())        # обращений к базе: 1\n```\n\n## Профилирование: сначала измерить\nНе ускоряйте наугад. Порядок такой: найти медленный адрес → найти медленное место в нём → исправить → измерить снова.\n\n### Какой адрес медленный\nMiddleware замеряет каждый запрос. Смотрят не среднее, а **процентили**: p95 = 300 мс значит, что 95% запросов уложились в 300 мс. Среднее прячет редкие, но очень долгие ответы.\n```python\nimport math\n\ntimes = [20] * 18 + [900, 1000]\n\ndef percentile(values, p):\n    ordered = sorted(values)\n    return ordered[math.ceil(len(ordered) * p / 100) - 1]\n\nprint(sum(times) / len(times))                        # 113.0\nprint(percentile(times, 50), percentile(times, 95))   # 20 900\n```\n\n### Какое место медленное\nЗнакомый вам `cProfile` показывает, где потрачено время внутри функции:\n```python\nimport cProfile\nimport io\nimport pstats\n\ndef find_slow(items):\n    return [item for item in items if item in items[::-1]]\n\nprofiler = cProfile.Profile()\nprofiler.runcall(find_slow, list(range(1500)))\nreport = io.StringIO()\npstats.Stats(profiler, stream=report).sort_stats(\"cumulative\").print_stats(3)\nprint(\"find_slow\" in report.getvalue())               # True\n```\nДля работающего сервера есть программа `py-spy`: она подключается к процессу снаружи и не требует менять код. В веб-приложениях виноват обычно не Python, а база: нет индекса или выполняется отдельный запрос на каждую строку списка (проблема N+1).\n\n## Типичные ошибки\n- Написали `async def` без единого `await` и вызвали внутри обычную библиотеку.\n- Забыли `await`: вместо данных получили объект корутины.\n- Кешируют всё подряд, не решив, когда ключ удалять.\n- Создают нового `httpx.AsyncClient` на каждый запрос: соединение каждый раз устанавливается заново.\n- Ускоряют код, который занимает 1% времени.\n\n## Итоги\n- `await` помогает при ожидании, вычислениям нужны процессы.\n- Блокирующий вызов внутри `async def` останавливает всех; спасают `def` или `asyncio.to_thread`.\n- В пуле 40 потоков на процесс, и это предел для `def`-обработчиков.\n- `gather` ждёт независимые дела вместе, `Semaphore` ограничивает их число.\n- В Redis кладут готовый ответ с TTL и удаляют его при изменении данных.\n- Сначала замер и p95, потом исправление.",
  "tasks": [
   {
    "q": "Посчитайте, сколько времени займёт сбор данных страницы: если ждать запросы по очереди и если запустить их через gather.\n\nВходные данные:\nОдна строка — от 1 до 50 целых чисел через пробел: время каждого запроса в миллисекундах (от 0 до 10000). Запросы независимы.\n\nВыходные данные:\nДве строки: «по очереди: A» и «вместе: B», где A и B — время в миллисекундах.",
    "lang": "python",
    "starter": "",
    "solution": "times = list(map(int, input().split()))\nprint(\"по очереди:\", sum(times))\nprint(\"вместе:\", max(times))",
    "method": "По очереди времена складываются, а при одновременном ожидании общий срок задаёт самый долгий запрос. Отсюда практический вывод: ускорять нужно именно его.",
    "tests": [
     {
      "input": "100 300 200",
      "expected": "по очереди: 600\nвместе: 300"
     },
     {
      "input": "50",
      "expected": "по очереди: 50\nвместе: 50"
     },
     {
      "input": "10 10 10 10",
      "expected": "по очереди: 40\nвместе: 10"
     }
    ]
   },
   {
    "q": "Запустите запросы одновременно и соберите ответ, в котором упавшие источники заменены на None. Функция fetch уже написана.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). Далее n строк вида «имя состояние», где состояние — «ok» или «fail».\n\nВыходные данные:\nСтрока со списком Python: для каждого источника по порядку его имя или None, если он упал. Затем строка «ошибок: k».",
    "lang": "python",
    "starter": "import asyncio\n\nasync def fetch(name, state):\n    await asyncio.sleep(0)\n    if state == \"fail\":\n        raise ConnectionError(name)\n    return name",
    "solution": "import asyncio\n\nasync def fetch(name, state):\n    await asyncio.sleep(0)\n    if state == \"fail\":\n        raise ConnectionError(name)\n    return name\n\nasync def main():\n    sources = [input().split() for _ in range(int(input()))]\n    results = await asyncio.gather(\n        *[fetch(name, state) for name, state in sources], return_exceptions=True\n    )\n    page = [None if isinstance(item, Exception) else item for item in results]\n    print(page)\n    print(\"ошибок:\", page.count(None))\n\nasyncio.run(main())",
    "method": "С return_exceptions=True исключение становится обычным элементом списка, и остальные данные не теряются. Порядок результатов совпадает с порядком запросов, даже если они завершились вразнобой.",
    "tests": [
     {
      "input": "3\nprofile ok\nbonus fail\norders ok",
      "expected": "['profile', None, 'orders']\nошибок: 1"
     },
     {
      "input": "1\nnews ok",
      "expected": "['news']\nошибок: 0"
     },
     {
      "input": "2\na fail\nb fail",
      "expected": "[None, None]\nошибок: 2"
     }
    ]
   },
   {
    "q": "Посчитайте, когда закончатся запросы в одном цикле событий. Все запросы приходят в момент 0 и начинают выполняться по порядку. Запрос «block T» занимает цикл на T миллисекунд. Запрос «await T» сразу отпускает цикл и ждёт T миллисекунд с того момента, когда до него дошла очередь.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Далее n строк вида «block T» или «await T», где T — целое число от 0 до 10000.\n\nВыходные данные:\nn строк — момент завершения каждого запроса в миллисекундах, в порядке ввода. Считайте, что ответ ожидавшего запроса может уйти, только когда цикл свободен: не раньше, чем закончатся все block-запросы.",
    "lang": "python",
    "starter": "",
    "solution": "requests = []\nnow = 0\nfor _ in range(int(input())):\n    kind, time = input().split()\n    now_end = now + int(time)\n    requests.append((kind, now_end))\n    if kind == \"block\":\n        now = now_end\nfor kind, end in requests:\n    print(end if kind == \"block\" else max(end, now))",
    "method": "Переменная now — момент, когда цикл доберётся до следующего запроса: её сдвигают только блокирующие. Ожидающий запрос готов в свой срок, но если цикл занят чужими вычислениями, ответить он не может. Поэтому берём максимум.",
    "tests": [
     {
      "input": "3\nawait 100\nblock 300\nawait 100",
      "expected": "300\n300\n400"
     },
     {
      "input": "3\nawait 100\nawait 200\nawait 50",
      "expected": "100\n200\n50"
     },
     {
      "input": "2\nblock 200\nblock 200",
      "expected": "200\n400"
     }
    ]
   },
   {
    "q": "Смоделируйте пул потоков. Запросы к def-обработчикам приходят одновременно и берутся по порядку. Каждый достаётся потоку, который освободится раньше всех.\n\nВходные данные:\nВ первой строке целое число k — размер пула (от 1 до 100). Во второй строке от 1 до 1000 целых чисел через пробел — длительность каждого запроса в миллисекундах (от 1 до 10000).\n\nВыходные данные:\nДве строки: «готово за T», где T — момент, когда завершится последний запрос, и «ждали очереди: W», где W — число запросов, начавшихся позже момента 0.",
    "lang": "python",
    "starter": "",
    "solution": "import heapq\n\nsize = int(input())\nthreads = [0] * size\nwaited = 0\nfor duration in map(int, input().split()):\n    start = heapq.heappop(threads)\n    if start > 0:\n        waited += 1\n    heapq.heappush(threads, start + duration)\nprint(\"готово за\", max(threads))\nprint(\"ждали очереди:\", waited)",
    "method": "В куче лежат моменты освобождения потоков, и heappop сразу отдаёт самый ранний. Если этот момент больше нуля, запрос ждал. Так виден предел: при пуле из 40 потоков и медленной базе сорок первый запрос ничего не делает, а время ответа растёт.",
    "tests": [
     {
      "input": "2\n200 200 200 200 200 200",
      "expected": "готово за 600\nждали очереди: 4"
     },
     {
      "input": "3\n100 50",
      "expected": "готово за 100\nждали очереди: 0"
     },
     {
      "input": "2\n300 100 100 50",
      "expected": "готово за 300\nждали очереди: 2"
     }
    ]
   },
   {
    "q": "Смоделируйте кеш со сроком жизни. В момент t запись действует, если с её сохранения прошло строго меньше TTL секунд.\n\nВходные данные:\nВ первой строке целое число TTL (от 1 до 3600). Во второй — целое число n (от 1 до 100). Далее n строк по неубыванию времени: «t get ключ» или «t delete ключ», где t — целое число секунд (от 0 до 100000), ключ — слово. При промахе get значение берут из базы и сохраняют в кеш в тот же момент.\n\nВыходные данные:\nДля каждого get одна строка: «HIT» или «MISS». В конце строка «попаданий: P%», где P — доля HIT среди всех get, целая часть процента. Хотя бы один get есть всегда.",
    "lang": "python",
    "starter": "",
    "solution": "ttl = int(input())\nsaved = {}\nhits = total = 0\nfor _ in range(int(input())):\n    moment, command, key = input().split()\n    moment = int(moment)\n    if command == \"delete\":\n        saved.pop(key, None)\n        continue\n    total += 1\n    if key in saved and moment - saved[key] < ttl:\n        hits += 1\n        print(\"HIT\")\n    else:\n        saved[key] = moment\n        print(\"MISS\")\nprint(f\"попаданий: {hits * 100 // total}%\")",
    "method": "Для модели хватает времени сохранения. При попадании его не обновляем: команда set с ex задаёт срок один раз, чтение его не продлевает. Удаление несуществующего ключа — не ошибка, поэтому у pop есть второй аргумент.",
    "tests": [
     {
      "input": "60\n4\n0 get book:1\n30 get book:1\n60 get book:1\n61 get book:1",
      "expected": "MISS\nHIT\nMISS\nHIT\nпопаданий: 50%"
     },
     {
      "input": "100\n4\n0 get a\n10 delete a\n20 get a\n30 get a",
      "expected": "MISS\nMISS\nHIT\nпопаданий: 33%"
     },
     {
      "input": "5\n3\n1 delete x\n2 get x\n2 get y",
      "expected": "MISS\nMISS\nпопаданий: 0%"
     }
    ]
   },
   {
    "q": "Напишите функцию cache_key, которая строит ключ кеша. Одинаковые запросы должны давать один ключ, даже если параметры пришли в другом порядке, а личные ответы — разные ключи для разных людей.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). Далее n строк вида «пользователь путь?параметры». Пользователь — число или «-», если ответ общий. Часть «?параметры» может отсутствовать. Параметры имеют вид «имя=значение» через «&», имена не повторяются.\n\nВыходные данные:\nДля каждого запроса строка «общий|путь|параметры» или «u5|путь|параметры» (5 — номер пользователя). Параметры отсортированы по имени и соединены знаком «&»; параметр page со значением 1 не пишется, потому что это страница по умолчанию. Если параметров нет, после последней черты пусто.",
    "lang": "python",
    "starter": "",
    "solution": "def cache_key(user, target):\n    path, _, query = target.partition(\"?\")\n    params = sorted(part for part in query.split(\"&\") if part and part != \"page=1\")\n    owner = \"общий\" if user == \"-\" else f\"u{user}\"\n    return f\"{owner}|{path}|{'&'.join(params)}\"\n\nfor _ in range(int(input())):\n    user, target = input().split()\n    print(cache_key(user, target))",
    "method": "Ключ должен содержать всё, от чего зависит ответ, и ничего лишнего. Сортировка объединяет одинаковые запросы, и попаданий становится больше. Номер владельца не даёт отдать чужие данные — это самая опасная ошибка кеширования.",
    "tests": [
     {
      "input": "2\n- /books?sort=title&lang=ru\n- /books?lang=ru&sort=title",
      "expected": "общий|/books|lang=ru&sort=title\nобщий|/books|lang=ru&sort=title"
     },
     {
      "input": "3\n5 /orders\n6 /orders?page=1\n6 /orders?page=2",
      "expected": "u5|/orders|\nu6|/orders|\nu6|/orders|page=2"
     },
     {
      "input": "1\n- /news?page=10&a=1",
      "expected": "общий|/news|a=1&page=10"
     }
    ]
   },
   {
    "q": "Загрузите страницы так, чтобы одновременно выполнялось не больше заданного числа загрузок. Покажите, что ограничение работает.\n\nВходные данные:\nДве строки: целое число n — сколько страниц загрузить (от 1 до 50), и целое число limit — сколько загрузок можно вести сразу (от 1 до 50).\n\nВыходные данные:\nДве строки: «загружено: n» и «одновременно: P», где P — наибольшее число загрузок, которые шли в один момент. Каждая загрузка — это ожидание await asyncio.sleep(0.01).",
    "lang": "python",
    "starter": "import asyncio\n\nactive = peak = 0\n\nasync def load(number, gate):\n    global active, peak\n    active += 1\n    peak = max(peak, active)\n    await asyncio.sleep(0.01)\n    active -= 1\n    return number",
    "solution": "import asyncio\n\nactive = peak = 0\n\nasync def load(number, gate):\n    global active, peak\n    async with gate:\n        active += 1\n        peak = max(peak, active)\n        await asyncio.sleep(0.01)\n        active -= 1\n    return number\n\nasync def main():\n    count = int(input())\n    gate = asyncio.Semaphore(int(input()))\n    pages = await asyncio.gather(*[load(n, gate) for n in range(count)])\n    print(\"загружено:\", len(pages))\n    print(\"одновременно:\", peak)\n\nasyncio.run(main())",
    "method": "Semaphore выдаёт limit пропусков, и лишние корутины ждут на async with. Семафор один на всех: если создать его внутри load, у каждой загрузки будет свой счётчик и ограничения не получится.",
    "tests": [
     {
      "input": "10\n3",
      "expected": "загружено: 10\nодновременно: 3"
     },
     {
      "input": "2\n5",
      "expected": "загружено: 2\nодновременно: 2"
     },
     {
      "input": "4\n1",
      "expected": "загружено: 4\nодновременно: 1"
     }
    ]
   },
   {
    "q": "Найдите самый медленный адрес по журналу. Для каждого пути посчитайте p95: отсортируйте времена и возьмите элемент с номером «количество × 95 / 100, округлить вверх» (нумерация с 1).\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Далее n строк вида «путь миллисекунды», где миллисекунды — целое число от 0 до 100000.\n\nВыходные данные:\nПо строке на путь: «путь p95=X среднее=Y», где Y — среднее с одним знаком после точки. Порядок — по убыванию p95, при равенстве по пути в алфавитном порядке.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import defaultdict\n\ntimes = defaultdict(list)\nfor _ in range(int(input())):\n    path, ms = input().split()\n    times[path].append(int(ms))\n\nrows = []\nfor path, values in times.items():\n    values.sort()\n    number = (len(values) * 95 + 99) // 100\n    rows.append((-values[number - 1], path, sum(values) / len(values)))\nfor p95, path, mean in sorted(rows):\n    print(f\"{path} p95={-p95} среднее={mean:.1f}\")",
    "method": "Округление вверх сделано целыми числами: прибавляем 99 и делим на 100 нацело, так нет погрешности дробей. Сортировка по отрицательному p95 ставит самые медленные пути первыми, а пути с равным p95 остаются в алфавитном порядке.",
    "tests": [
     {
      "input": "5\n/books 20\n/books 30\n/report 900\n/books 400\n/report 100",
      "expected": "/report p95=900 среднее=500.0\n/books p95=400 среднее=150.0"
     },
     {
      "input": "2\n/b 10\n/a 10",
      "expected": "/a p95=10 среднее=10.0\n/b p95=10 среднее=10.0"
     },
     {
      "input": "1\n/health 1",
      "expected": "/health p95=1 среднее=1.0"
     }
    ]
   },
   {
    "q": "Исправьте обработчик. Сейчас он объявлен через async def, но внутри вызывает обычную медленную функцию build_report(month), и весь сервер ждёт. Оставьте async def и уведите вызов в отдельный поток средствами asyncio.\n\nЧто нужно написать:\nКод на Python целиком: import asyncio, декоратор @app.get с путём «/report/{month}», асинхронную функцию report с параметром month типа int и возврат результата build_report. Приложение app и функция build_report уже есть, объявлять их не нужно.",
    "lang": "text",
    "starter": "@app.get(\"/report/{month}\")\nasync def report(month: int):\n    return build_report(month)",
    "solution": "import asyncio\n\n@app.get(\"/report/{month}\")\nasync def report(month: int):\n    return await asyncio.to_thread(build_report, month)",
    "method": "В to_thread передаём функцию без скобок и отдельно аргументы. Если написать build_report(month), она выполнится сразу в цикле событий, ещё до перехода в поток. Не забудьте await: без него вернётся корутина. Второй верный путь — убрать async, но здесь просили его оставить.",
    "tests": [
     {
      "check": "/@app\\.get\\(\\s*[\"']\\/report\\/\\{month\\}[\"']/.test(code) && /async\\s+def\\s+report\\(\\s*month\\s*:\\s*int\\s*\\)/.test(code)",
      "label": "Обработчик остался асинхронным, путь прежний"
     },
     {
      "check": "/await\\s+(asyncio\\.)?to_thread\\(\\s*build_report\\s*,\\s*(month\\s*=\\s*)?month\\s*,?\\s*\\)/.test(code) && !/build_report\\s*\\(/.test(code)",
      "label": "Функция передана в поток без вызова, с await"
     },
     {
      "check": "/^\\s*(import\\s+asyncio\\b|from\\s+asyncio\\s+import\\s+.*to_thread)/m.test(code) && /\\breturn\\b/.test(code)",
      "label": "Импортирован asyncio, результат возвращается"
     }
    ]
   },
   {
    "q": "Измерьте на своём компьютере, как блокирующий код мешает соседям.\n\nЧто сделать:\nСоздайте приложение с адресами /health (сразу отвечает), /bad (async def и time.sleep(5)) и /good (async def и await asyncio.sleep(5)). Запустите fastapi dev main.py. Откройте два терминала. В первом вызовите curl http://127.0.0.1:8000/bad, а во втором сразу же curl http://127.0.0.1:8000/health и засеките время. Повторите с /good. Затем уберите слово async у /bad и проверьте ещё раз.\n\nРезультат:\nПока выполняется /bad с async def, адрес /health молчит до 5 секунд. С /good и с /bad через def он отвечает сразу. Запишите три измеренных времени.",
    "lang": "python",
    "starter": "",
    "solution": "import asyncio\nimport time\nfrom fastapi import FastAPI\n\napp = FastAPI()\n\n@app.get(\"/health\")\nasync def health():\n    return {\"status\": \"ok\"}\n\n@app.get(\"/bad\")\nasync def bad():\n    time.sleep(5)\n    return \"готово\"\n\n@app.get(\"/good\")\nasync def good():\n    await asyncio.sleep(5)\n    return \"готово\"",
    "method": "В браузере опыт может обмануть: некоторые браузеры сами ставят в очередь одинаковые адреса. Поэтому берём два терминала и curl. Так же ведёт себя настоящий сервер, когда внутри async def оказывается requests или обычный драйвер базы.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "Что случится, если внутри async def вызвать time.sleep(3)?",
    "o": [
     "Три секунды подождёт только тот, кто прислал запрос",
     "FastAPI сам перенесёт такой вызов в отдельный поток",
     "Три секунды не будет отвечать ни один адрес этого процесса",
     "Python выдаст ошибку: в async def нельзя звать обычные функции"
    ],
    "a": 2,
    "e": "Цикл событий один на процесс, и обычный вызов держит его до конца."
   },
   {
    "q": "Обработчик десять секунд считает большую матрицу на чистом Python. Что действительно поможет?",
    "o": [
     "Вынести расчёт в отдельный процесс или очередь задач",
     "Объявить обработчик через async def вместо def",
     "Запустить расчёт через asyncio.gather",
     "Добавить await asyncio.sleep(0) в конец функции"
    ],
    "a": 0,
    "e": "Ожидания здесь нет, процессор занят. Из-за GIL и потоки почти не ускорят расчёт."
   },
   {
    "q": "Сколько def-обработчиков одного процесса могут выполняться одновременно по умолчанию?",
    "o": [
     "Не больше одного, остальные ждут в очереди",
     "Не больше 40 — таков размер пула потоков",
     "Сколько угодно, потоки создаются без предела",
     "Столько, сколько ядер у процессора"
    ],
    "a": 1,
    "e": "Пул можно увеличить, но чаще упираются в число соединений с базой."
   },
   {
    "q": "Запросы длятся 100, 400 и 200 мс и независимы. Сколько займёт gather?",
    "o": [
     "Около 700 мс",
     "Около 233 мс",
     "Около 400 мс",
     "Около 100 мс"
    ],
    "a": 2,
    "e": "Ждём самый долгий, остальные успевают за это же время."
   },
   {
    "q": "Какой вызов уводит функцию resize(path) в поток?",
    "o": [
     "await asyncio.to_thread(resize(path))",
     "await asyncio.gather(resize(path))",
     "await asyncio.to_thread(resize, path)",
     "await resize(path)"
    ],
    "a": 2,
    "e": "Передаём саму функцию и её аргументы. Запись со скобками вызовет функцию на месте."
   },
   {
    "q": "Зачем нужен asyncio.Semaphore(5)?",
    "o": [
     "Повторить неудачный запрос не больше пяти раз",
     "Остановить запрос, если он длится больше пяти секунд",
     "Не пускать в блок кода больше пяти корутин сразу",
     "Запустить пять процессов для тяжёлых вычислений"
    ],
    "a": 2,
    "e": "Пропуск берут на входе в async with и возвращают на выходе."
   },
   {
    "q": "Почему для кеша берут Redis, а не словарь в коде?",
    "o": [
     "Чтение из Redis быстрее чтения из словаря в памяти",
     "Его видят все процессы, и он не исчезает при перезапуске приложения",
     "Redis сам узнаёт, что данные в базе изменились",
     "В словаре нельзя хранить ответы длиннее одной строки"
    ],
    "a": 1,
    "e": "Словарь быстрее, но у каждого процесса он свой, поэтому ответы будут расходиться."
   },
   {
    "q": "Ответ /orders зависит от пользователя, а ключ кеша — просто «orders». Чем это грозит?",
    "o": [
     "Кеш никогда не сработает, и база будет перегружена",
     "Один человек увидит заказы другого",
     "Redis вернёт ошибку о повторяющемся ключе",
     "Запись пропадёт сразу после сохранения"
    ],
    "a": 1,
    "e": "В ключ входит всё, от чего зависит ответ, в том числе номер пользователя."
   },
   {
    "q": "Цену книги изменили в базе, а сайт ещё минуту показывает старую. Что забыли?",
    "o": [
     "Увеличить срок жизни ключа в кеше",
     "Объявить обработчик изменения через async def",
     "Запустить больше процессов приложения",
     "Удалить ключ из кеша при изменении книги"
    ],
    "a": 3,
    "e": "TTL лишь ограничивает, как долго живёт старое значение. Сразу его убирает удаление ключа."
   },
   {
    "q": "Что означает p95 = 300 мс?",
    "o": [
     "Средний запрос длится 95% от 300 мс",
     "95% запросов уложились в 300 мс",
     "95 запросов выполнились за 300 мс",
     "5% запросов уложились в 300 мс"
    ],
    "a": 1,
    "e": "Процентиль показывает и медленный «хвост», который среднее скрывает."
   }
  ]
 },
 {
  "id": "fa-4-2",
  "body": "## Когда обычного ответа мало\nОбычный запрос похож на письмо: спросил — получил ответ — разговор окончен. Сервер не может написать первым. Но чату, курсу валют или полосе загрузки нужны новости **сразу**. Есть три решения:\n- **WebSocket** — открытый разговор, пишут обе стороны. Чат, игра, совместное редактирование;\n- **Server-Sent Events** (SSE) — сервер говорит, клиент слушает. Уведомления, ход задачи, текст от нейросети по словам;\n- **потоковый ответ** — обычный ответ, который отдают по частям. Большая выгрузка, видео.\n\nБерите самое простое, чего хватает. Если клиент только слушает, WebSocket не нужен.\n\n## WebSockets: сообщения в JSON\nПростое эхо вы видели в прошлом обзоре. В жизни по соединению ходят сообщения разных видов, поэтому их отправляют в JSON с полем «тип». Данные из сокета FastAPI сам не проверяет, как тело запроса, — это делаем мы, моделью Pydantic:\n```python\nfrom typing import Literal\nfrom fastapi import FastAPI, WebSocket, WebSocketDisconnect\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel, Field, ValidationError\n\nclass Message(BaseModel):\n    type: Literal[\"say\", \"ping\"]\n    text: str = Field(default=\"\", max_length=200)\n\napp = FastAPI()\n\n@app.websocket(\"/ws\")\nasync def talk(socket: WebSocket):\n    await socket.accept()\n    try:\n        while True:\n            raw = await socket.receive_text()\n            try:\n                message = Message.model_validate_json(raw)\n            except ValidationError:\n                await socket.send_json({\"type\": \"error\", \"text\": \"непонятное сообщение\"})\n                continue\n            if message.type == \"ping\":\n                await socket.send_json({\"type\": \"pong\"})\n            else:\n                await socket.send_json({\"type\": \"said\", \"text\": message.text})\n    except WebSocketDisconnect as event:\n        print(\"ушёл, код\", event.code)\n\nwith TestClient(app).websocket_connect(\"/ws\") as socket:\n    for raw in ('{\"type\": \"ping\"}', '{\"type\": \"say\", \"text\": \"привет\"}', \"ой\"):\n        socket.send_text(raw)\n        print(socket.receive_json())\n# {'type': 'pong'}\n# {'type': 'said', 'text': 'привет'}\n# {'type': 'error', 'text': 'непонятное сообщение'}\n# ушёл, код 1000\n```\nПочему так:\n- плохое сообщение не рвёт соединение: отвечаем ошибкой и слушаем дальше;\n- `model_validate_json` ловит и испорченный JSON, и неверные поля — одним исключением;\n- `max_length` не даёт прислать мегабайт текста.\n\nМетоды соединения: `receive_text`, `receive_json`, `receive_bytes` и такие же `send_…`. Закрывает его `await socket.close(code=1000)`. Код закрытия объясняет причину: `1000` — всё хорошо, `1001` — сторона уходит, `1008` — нарушены правила, `1011` — ошибка сервера.\n\nВ браузере клиент выглядит так:\n```javascript\nconst socket = new WebSocket(\"wss://chat.example/ws\");\nsocket.onopen = () => socket.send(JSON.stringify({ type: \"say\", text: \"привет\" }));\nsocket.onmessage = (event) => console.log(JSON.parse(event.data));\nsocket.onclose = (event) => console.log(\"закрыто, код\", event.code);\n```\nСам он после обрыва не подключится: в `onclose` запускают новую попытку через паузу, и пауза растёт — 1, 2, 4 секунды.\n\n## Менеджер соединений\nКаждый обработчик знает только своего клиента. Чтобы отправить новость всем, нужен общий список. Его хранит **менеджер соединений** — обычный класс:\n```python\nimport asyncio\n\nclass Manager:\n    def __init__(self):\n        self.active = set()\n\n    async def connect(self, socket):\n        await socket.accept()\n        self.active.add(socket)\n\n    def disconnect(self, socket):\n        self.active.discard(socket)\n\n    async def broadcast(self, text):\n        for socket in list(self.active):          # копия: набор может измениться\n            try:\n                await socket.send_text(text)\n            except Exception:\n                self.disconnect(socket)           # один ушёл, остальные получат\n\nclass FakeSocket:\n    def __init__(self, name, alive=True):\n        self.name, self.alive = name, alive\n    async def accept(self):\n        pass\n    async def send_text(self, text):\n        if not self.alive:\n            raise RuntimeError(\"закрыт\")\n        print(self.name, \"получил:\", text)\n\nasync def main():\n    manager = Manager()\n    await manager.connect(FakeSocket(\"Аня\"))\n    await manager.connect(FakeSocket(\"Боря\", alive=False))\n    await manager.broadcast(\"всем привет\")\n    print(\"осталось:\", len(manager.active))\n\nasyncio.run(main())\n# Аня получил: всем привет\n# осталось: 1\n```\nДва места, где ошибаются чаще всего. Первое: перебирать `self.active` без копии. Пока идёт `await`, кто-то подключится, и цикл упадёт с `RuntimeError: Set changed size during iteration`. Второе: не обработать мёртвое соединение — тогда рассылка оборвётся на нём, и остальные ничего не получат.\n\n### Медленный клиент\nРассылка идёт по очереди, поэтому телефон в метро задержит всех. Решение — дать каждому клиенту свою очередь `asyncio.Queue` с пределом. Рассылка кладёт сообщение методом `put_nowait` и сразу идёт дальше, а отправляет из очереди отдельная задача. Переполнилась — клиент не успевает, его отключают:\n```python\nimport asyncio\n\nasync def main():\n    queue = asyncio.Queue(maxsize=2)\n    for text in (\"раз\", \"два\", \"три\"):\n        try:\n            queue.put_nowait(text)\n        except asyncio.QueueFull:\n            print(\"не успевает, отключаем\")\n    print(await queue.get(), queue.qsize())\n\nasyncio.run(main())\n# не успевает, отключаем\n# раз 1\n```\n\n## Комнаты\n**Комната** — это группа соединений с общим именем: чат по заказу, игра, документ. Вместо одного набора храним словарь «имя → набор». Вот полное приложение:\n```python\nfrom collections import defaultdict\nfrom fastapi import FastAPI, WebSocket, WebSocketDisconnect\nfrom fastapi.testclient import TestClient\n\nrooms = defaultdict(set)\napp = FastAPI()\n\nasync def send_to(room, text):\n    for socket in list(rooms[room]):\n        try:\n            await socket.send_text(text)\n        except Exception:\n            rooms[room].discard(socket)\n\n@app.websocket(\"/rooms/{room}\")\nasync def chat(socket: WebSocket, room: str, name: str):\n    await socket.accept()\n    rooms[room].add(socket)\n    try:\n        await send_to(room, f\"{name} вошёл\")\n        while True:\n            await send_to(room, f\"{name}: {await socket.receive_text()}\")\n    except WebSocketDisconnect:\n        pass\n    finally:\n        rooms[room].discard(socket)\n        if not rooms[room]:\n            del rooms[room]                  # пустая комната не занимает память\n\nwith TestClient(app) as client:\n    with client.websocket_connect(\"/rooms/cats?name=Аня\") as anya:\n        print(anya.receive_text())           # Аня вошёл\n        with client.websocket_connect(\"/rooms/dogs?name=Вова\") as vova:\n            print(vova.receive_text())       # Вова вошёл\n            anya.send_text(\"мяу\")\n            print(anya.receive_text())       # Аня: мяу\nprint(dict(rooms))                           # {}\n```\nВова в другой комнате и «мяу» не получил. Параметры пути и запроса у WebSocket работают как обычно. Уборка стоит в `finally`, чтобы соединение исчезло из комнаты при любом исходе.\n\n### Несколько процессов\nСловарь `rooms` живёт в памяти одного процесса. Если процессов четыре, Аня и Боря могут попасть в разные и не увидеть друг друга. Тогда сообщения передают через посредника — Redis. Его команда `publish` отправляет текст в канал, а `subscribe` подписывает на него каждый процесс:\n```text\nАня → процесс 1 → Redis, канал room:cats → процесс 1 → его сокеты\n                                         → процесс 2 → его сокеты → Боря\n```\n\n## Авторизация\nТут две особенности. Браузерный `WebSocket` **не умеет** отправлять заголовок `Authorization`. И CORS на WebSocket **не действует**: чужая страница может открыть соединение к вашему серверу, и браузер приложит cookie.\n\nПоэтому делают так:\n- проверяют заголовок `Origin` по списку своих сайтов;\n- клиент сначала обычным запросом с токеном получает **билет** — случайную одноразовую строку на 30 секунд — и подключается с ней: `/ws?ticket=...`.\n\nПочему не сам токен в адресе? Адреса попадают в журналы серверов, а токен живёт долго. Билет из журнала уже бесполезен.\n```python\nimport secrets\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, WebSocket, WebSocketException, status\nfrom fastapi.testclient import TestClient\nfrom starlette.websockets import WebSocketDisconnect\n\nORIGINS = {\"https://chat.example\"}\ntickets = {}\napp = FastAPI()\n\n@app.post(\"/tickets\")\ndef create_ticket():                 # в жизни здесь зависимость get_current_user\n    ticket = secrets.token_urlsafe(16)\n    tickets[ticket] = \"anya\"\n    return {\"ticket\": ticket}\n\nasync def socket_user(socket: WebSocket, ticket: str = \"\"):\n    user = tickets.pop(ticket, None)               # pop: второй раз не сработает\n    if user is None or socket.headers.get(\"origin\") not in ORIGINS:\n        raise WebSocketException(code=status.WS_1008_POLICY_VIOLATION)\n    return user\n\n@app.websocket(\"/ws\")\nasync def private(socket: WebSocket, user: Annotated[str, Depends(socket_user)]):\n    await socket.accept()\n    await socket.send_text(f\"привет, {user}\")\n\nclient = TestClient(app)\nurl = \"/ws?ticket=\" + client.post(\"/tickets\").json()[\"ticket\"]\nheaders = {\"Origin\": \"https://chat.example\"}\nwith client.websocket_connect(url, headers=headers) as socket:\n    print(socket.receive_text())                   # привет, anya\ntry:\n    with client.websocket_connect(url, headers=headers):\n        pass\nexcept WebSocketDisconnect as event:\n    print(\"отказ, код\", event.code)                # отказ, код 1008\n```\n`HTTPException` в WebSocket не годится, нужен `WebSocketException`. Проверка стоит **до** `accept()`: чужого не впускаем вовсе. В этом случае настоящий сервер отвечает на рукопожатие кодом `403`. Срок билета мы опустили, чтобы не удлинять пример, — он будет в задаче.\n\n> Токен проверили при входе, а соединение может жить часами. Закрывайте его, когда срок токена истёк или пользователя заблокировали.\n\n## StreamingResponse: ответ по частям\nВыгрузка на миллион строк не обязана целиком лежать в памяти. `StreamingResponse` принимает генератор и отправляет куски по мере готовности:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.responses import StreamingResponse\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\ndef rows():\n    yield \"id,title\\n\"\n    for number in range(1, 4):\n        yield f\"{number},Книга {number}\\n\"\n\n@app.get(\"/export\")\ndef export():\n    headers = {\"Content-Disposition\": 'attachment; filename=\"books.csv\"'}\n    return StreamingResponse(rows(), media_type=\"text/csv\", headers=headers)\n\nanswer = TestClient(app).get(\"/export\")\nprint(answer.headers[\"content-type\"], answer.headers.get(\"content-length\"))\nprint(answer.text)\n# text/csv; charset=utf-8 None\n# id,title\n# 1,Книга 1\n# 2,Книга 2\n# 3,Книга 3\n```\nДлина неизвестна заранее, поэтому `Content-Length` нет. Заголовок `Content-Disposition` предлагает браузеру сохранить файл. Код ответа уходит **до** первого куска: если база упадёт посередине, вернуть `500` уже нельзя, клиент получит обрезанный файл. Поэтому всё, что можно проверить, проверяйте до `return`.\n\nОбычный генератор FastAPI выполняет в потоках, асинхронный — в цикле событий. Готовый файл с диска отдаёт `FileResponse`, ему генератор не нужен.\n\n## Server-Sent Events\nSSE — это потоковый ответ особого вида. Тип содержимого `text/event-stream`, сообщения — простой текст, между ними пустая строка:\n```text\nid: 7\nevent: progress\ndata: {\"percent\": 40}\n\n```\n- `data` — содержимое. Если в нём несколько строк, у каждой свой `data:`;\n- `event` — имя события. Без него это `message`;\n- `id` — номер. При обрыве браузер **сам** подключится снова и пришлёт последний номер в заголовке `Last-Event-ID`;\n- строка с двоеточия `: ping` — комментарий. Его шлют раз в 15–30 секунд, чтобы прокси не закрыл молчащее соединение.\n\nТакой формат легко собрать самим, это работает в любой версии:\n```python\nimport json\nfrom fastapi import FastAPI\nfrom fastapi.responses import StreamingResponse\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\ndef sse(data, event, number):\n    return f\"id: {number}\\nevent: {event}\\ndata: {json.dumps(data)}\\n\\n\"\n\nasync def progress():\n    for number in range(1, 3):\n        yield sse({\"percent\": number * 50}, \"progress\", number)\n\n@app.get(\"/progress\")\nasync def show():\n    return StreamingResponse(progress(), media_type=\"text/event-stream\",\n                             headers={\"Cache-Control\": \"no-cache\"})\n\nprint(TestClient(app).get(\"/progress\").text)\n# id: 1\n# event: progress\n# data: {\"percent\": 50}\n#\n# id: 2\n# event: progress\n# data: {\"percent\": 100}\n```\nВ свежих версиях FastAPI есть готовые классы: обработчик сам становится генератором, а формат и заголовки берёт на себя `EventSourceResponse`:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.sse import EventSourceResponse, ServerSentEvent\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\n@app.get(\"/progress\", response_class=EventSourceResponse)\nasync def show():\n    yield ServerSentEvent(data={\"percent\": 100}, event=\"progress\", id=\"1\")\n\nprint(TestClient(app).get(\"/progress\").text)\n# event: progress\n# data: {\"percent\": 100}\n# id: 1\n```\nПорядок строк внутри сообщения не важен. В браузере поток читает встроенный `EventSource`:\n```javascript\nconst source = new EventSource(\"/progress\");\nsource.addEventListener(\"progress\", (event) => console.log(JSON.parse(event.data).percent));\n```\nКогда поток закончился, вызовите `source.close()`, иначе браузер решит, что связь оборвалась, и подключится снова.\n\n## Типичные ошибки\n- Нет пустой строки после события SSE — браузер ждёт продолжения и молчит.\n- Nginx копит ответ и отдаёт всё в конце. Помогает заголовок ответа `X-Accel-Buffering: no`.\n- Открыли сессию базы на всё время WebSocket. Тысяча клиентов займёт тысячу соединений; берите сессию на одно действие.\n- Не ограничили длину и частоту сообщений.\n- Забыли про уборку в `finally`, и память растёт с каждым ушедшим клиентом.\n\n## Итоги\n- WebSocket — для разговора, SSE — для новостей с сервера, `StreamingResponse` — для больших ответов.\n- Сообщения из сокета проверяйте моделью сами.\n- Менеджер хранит соединения, перебирает копию и выбрасывает мёртвые.\n- Проверяйте `Origin` и одноразовый билет до `accept()`.\n- Для нескольких процессов нужен посредник, например Redis.",
  "tasks": [
   {
    "q": "Подберите способ связи для каждой задачи.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). Далее n строк из трёх слов: «сервер клиент размер». Первое слово — «да», если сервер должен сам присылать новости, иначе «нет». Второе — «да», если клиент тоже постоянно шлёт сообщения по ходу дела, иначе «нет». Третье — «большой» или «малый» — размер ответа.\n\nВыходные данные:\nДля каждой строки одно из: «WebSocket» — если оба первых слова «да»; «SSE» — если новости шлёт только сервер; «StreamingResponse» — если новостей с сервера нет, а ответ большой; «обычный ответ» — в остальных случаях.",
    "lang": "python",
    "starter": "",
    "solution": "for _ in range(int(input())):\n    server, client, size = input().split()\n    if server == \"да\" and client == \"да\":\n        print(\"WebSocket\")\n    elif server == \"да\":\n        print(\"SSE\")\n    elif size == \"большой\":\n        print(\"StreamingResponse\")\n    else:\n        print(\"обычный ответ\")",
    "method": "Идём от самого требовательного случая к самому простому. Если клиенту нечего говорить, хватит SSE: он работает поверх обычного HTTP и сам переподключается. Если сервер не пишет первым, постоянное соединение вообще не нужно.",
    "tests": [
     {
      "input": "3\nда да малый\nда нет малый\nнет нет большой",
      "expected": "WebSocket\nSSE\nStreamingResponse"
     },
     {
      "input": "2\nнет да малый\nнет нет малый",
      "expected": "обычный ответ\nобычный ответ"
     },
     {
      "input": "1\nда да большой",
      "expected": "WebSocket"
     }
    ]
   },
   {
    "q": "Соберите текст одного события SSE.\n\nВходные данные:\nПервая строка — имя события или «-», если имени нет. Вторая — номер или «-», если номера нет. Дальше до конца ввода — от 1 до 20 непустых строк данных.\n\nВыходные данные:\nСтроки события в порядке: «id: …» (если есть), «event: …» (если есть), затем «data: …» для каждой строки данных. Последней выведите строку «(конец)» — она здесь изображает пустую строку, которой завершается событие.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\n\nevent = input()\nnumber = input()\nlines = [line for line in sys.stdin.read().splitlines() if line]\nif number != \"-\":\n    print(\"id:\", number)\nif event != \"-\":\n    print(\"event:\", event)\nfor line in lines:\n    print(\"data:\", line)\nprint(\"(конец)\")",
    "method": "Перенос строки в SSE — это граница поля, поэтому многострочный текст делят, и каждая строка получает своё data. Браузер склеит их обратно. Если отправить текст как есть, вторая строка без имени поля потеряется.",
    "tests": [
     {
      "input": "progress\n7\n{\"percent\": 40}",
      "expected": "id: 7\nevent: progress\ndata: {\"percent\": 40}\n(конец)"
     },
     {
      "input": "-\n-\nпривет\nмир",
      "expected": "data: привет\ndata: мир\n(конец)"
     },
     {
      "input": "news\n-\na",
      "expected": "event: news\ndata: a\n(конец)"
     }
    ]
   },
   {
    "q": "Напишите клиента SSE: разберите поток на события.\n\nВходные данные:\nДо конца ввода идут строки потока (от 1 до 200). Событие завершается пустой строкой; последнее тоже. Строки событий имеют вид «id: …», «event: …», «data: …». Строка, которая начинается с двоеточия, — комментарий, её пропускают. Если у события нет ни одной строки data, его не показывают, но номер запоминают.\n\nВыходные данные:\nДля каждого события строка «имя: данные». Имя по умолчанию — message. Если строк data несколько, соедините их знаком «/». В конце строка «последний id: N» или «последний id: нет», если номеров не было.",
    "lang": "python",
    "starter": "import sys\n\nlines = sys.stdin.read().split(\"\\n\")",
    "solution": "import sys\n\nlines = sys.stdin.read().split(\"\\n\")\nevent, data, last_id = \"message\", [], \"нет\"\nfor line in lines + [\"\"]:\n    if not line:\n        if data:\n            print(f\"{event}: {'/'.join(data)}\")\n        event, data = \"message\", []\n        continue\n    if line.startswith(\":\"):\n        continue\n    field, _, value = line.partition(\": \")\n    if field == \"data\":\n        data.append(value)\n    elif field == \"event\":\n        event = value\n    elif field == \"id\":\n        last_id = value\nprint(\"последний id:\", last_id)",
    "method": "Поля копим, а при пустой строке выпускаем событие и начинаем с чистого листа. Номер живёт дольше события: именно его браузер отправит в Last-Event-ID при новом подключении, чтобы сервер продолжил с нужного места.",
    "tests": [
     {
      "input": "id: 1\nevent: progress\ndata: 50\n\n: ping\n\ndata: привет\ndata: мир",
      "expected": "progress: 50\nmessage: привет/мир\nпоследний id: 1"
     },
     {
      "input": "data: a",
      "expected": "message: a\nпоследний id: нет"
     },
     {
      "input": "id: 4\nevent: tick\n\nid: 5\nevent: tick\ndata: x",
      "expected": "tick: x\nпоследний id: 5"
     }
    ]
   },
   {
    "q": "Напишите асинхронный метод broadcast для менеджера соединений. Один отключившийся клиент не должен помешать остальным.\n\nВходные данные:\nВ первой строке имена подключённых клиентов через пробел (от 1 до 20, без повторов). Во второй — имена тех, чьё соединение уже мертво, через пробел (строка может быть пустой). Далее до конца ввода — от 1 до 20 сообщений, по одному в строке.\n\nВыходные данные:\nДля каждого сообщения — строки «имя <- сообщение» для живых клиентов в порядке подключения, затем строка «активных: k» — сколько клиентов осталось в менеджере после рассылки.",
    "lang": "python",
    "starter": "import asyncio\nimport sys\n\nclass Socket:\n    def __init__(self, name, alive):\n        self.name, self.alive = name, alive\n\n    async def send_text(self, text):\n        await asyncio.sleep(0)\n        if not self.alive:\n            raise RuntimeError(\"закрыт\")\n        print(self.name, \"<-\", text)\n\nclass Manager:\n    def __init__(self):\n        self.active = []\n\n    async def broadcast(self, text):\n        pass",
    "solution": "import asyncio\nimport sys\n\nclass Socket:\n    def __init__(self, name, alive):\n        self.name, self.alive = name, alive\n\n    async def send_text(self, text):\n        await asyncio.sleep(0)\n        if not self.alive:\n            raise RuntimeError(\"закрыт\")\n        print(self.name, \"<-\", text)\n\nclass Manager:\n    def __init__(self):\n        self.active = []\n\n    async def broadcast(self, text):\n        for socket in list(self.active):\n            try:\n                await socket.send_text(text)\n            except RuntimeError:\n                self.active.remove(socket)\n\nasync def main():\n    names = input().split()\n    dead = input().split()\n    manager = Manager()\n    manager.active = [Socket(name, name not in dead) for name in names]\n    for text in sys.stdin.read().splitlines():\n        await manager.broadcast(text)\n        print(\"активных:\", len(manager.active))\n\nasyncio.run(main())",
    "method": "Перебираем копию списка: удаление из того же списка во время цикла заставило бы пропустить следующего клиента. Блок try стоит внутри цикла, вокруг одной отправки, поэтому ошибка касается только одного соединения.",
    "tests": [
     {
      "input": "anya borya vova\nborya\nпривет\nпока",
      "expected": "anya <- привет\nvova <- привет\nактивных: 2\nanya <- пока\nvova <- пока\nактивных: 2"
     },
     {
      "input": "a b c\na b\nраз",
      "expected": "c <- раз\nактивных: 1"
     },
     {
      "input": "one two\n\nhi all",
      "expected": "one <- hi all\ntwo <- hi all\nактивных: 2"
     }
    ]
   },
   {
    "q": "Смоделируйте сервер с комнатами. Пустые комнаты удаляйте.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Далее n строк-команд: «join имя комната», «leave имя», «say имя текст». Имена и комнаты — слова без пробелов, в тексте пробелы могут быть. Человек находится не больше чем в одной комнате: при join в другую он выходит из прежней. Команды leave и say дают только тем, кто в комнате.\n\nВыходные данные:\nДля каждой команды say — строка «[комната] имя: текст -> получатели», где получатели — остальные участники комнаты в алфавитном порядке через запятую с пробелом, или слово «никого». В конце строка «комнаты: » и имена непустых комнат по алфавиту через пробел, либо «комнаты: нет».",
    "lang": "python",
    "starter": "",
    "solution": "rooms = {}\nplace = {}\n\ndef leave(name):\n    room = place.pop(name, None)\n    if room is not None:\n        rooms[room].discard(name)\n        if not rooms[room]:\n            del rooms[room]\n\nfor _ in range(int(input())):\n    command, name, *rest = input().split(maxsplit=2)\n    if command == \"join\":\n        leave(name)\n        rooms.setdefault(rest[0], set()).add(name)\n        place[name] = rest[0]\n    elif command == \"leave\":\n        leave(name)\n    else:\n        room = place[name]\n        others = sorted(rooms[room] - {name})\n        print(f\"[{room}] {name}: {rest[0]} -> {', '.join(others) or 'никого'}\")\nprint(\"комнаты:\", \" \".join(sorted(rooms)) or \"нет\")",
    "method": "Два словаря дополняют друг друга: один отвечает, кто в комнате, другой — где человек. Выход вынесен в функцию, потому что он нужен и при leave, и при переходе. Удаление пустой комнаты не даёт словарю расти бесконечно.",
    "tests": [
     {
      "input": "6\njoin anya cats\njoin borya cats\nsay anya привет всем\njoin borya dogs\nsay borya есть кто\nleave anya",
      "expected": "[cats] anya: привет всем -> borya\n[dogs] borya: есть кто -> никого\nкомнаты: dogs"
     },
     {
      "input": "3\njoin a x\nsay a hi\nleave a",
      "expected": "[x] a: hi -> никого\nкомнаты: нет"
     },
     {
      "input": "5\njoin c r\njoin b r\njoin a r\nsay b 1 2 3\njoin a q",
      "expected": "[r] b: 1 2 3 -> a, c\nкомнаты: q r"
     }
    ]
   },
   {
    "q": "Проверьте подключения к WebSocket по одноразовым билетам. Билет действует строго меньше 30 секунд после выдачи и только один раз.\n\nВходные данные:\nВ первой строке разрешённые источники через пробел. Во второй целое число n (от 1 до 100). Далее n строк по неубыванию времени: «t issue билет имя» — выдан билет, или «t connect билет источник» — попытка подключения. Здесь t — целое число секунд от 0 до 100000. Билеты не повторяются.\n\nВыходные данные:\nДля каждой попытки connect строка: «accept имя» или «1008 причина». Причины проверяйте по порядку: «origin» — источник не разрешён, «ticket» — такого билета нет или он уже использован, «expired» — срок вышел. Отказ из-за origin билет не тратит, просроченный билет удаляется.",
    "lang": "python",
    "starter": "",
    "solution": "origins = input().split()\ntickets = {}\nfor _ in range(int(input())):\n    moment, command, ticket, value = input().split()\n    moment = int(moment)\n    if command == \"issue\":\n        tickets[ticket] = (value, moment)\n        continue\n    if value not in origins:\n        print(\"1008 origin\")\n    elif ticket not in tickets:\n        print(\"1008 ticket\")\n    else:\n        name, issued = tickets.pop(ticket)\n        print(f\"accept {name}\" if moment - issued < 30 else \"1008 expired\")",
    "method": "Метод pop сразу и читает билет, и делает его недействительным, поэтому повтор с тем же адресом из журнала не пройдёт. Источник проверяем первым: чужая страница не должна уметь сжечь билет пользователя. В настоящем ответе причину клиенту не сообщают, её пишут в журнал.",
    "tests": [
     {
      "input": "https://chat.example\n4\n0 issue t1 anya\n5 connect t1 https://evil.example\n10 connect t1 https://chat.example\n11 connect t1 https://chat.example",
      "expected": "1008 origin\naccept anya\n1008 ticket"
     },
     {
      "input": "https://a.example https://b.example\n4\n0 issue x vova\n30 connect x https://a.example\n31 connect x https://a.example\n40 connect y https://b.example",
      "expected": "1008 expired\n1008 ticket\n1008 ticket"
     },
     {
      "input": "https://a.example\n2\n100 issue q lena\n129 connect q https://a.example",
      "expected": "accept lena"
     }
    ]
   },
   {
    "q": "Напишите генератор export, который отдаёт CSV частями, не собирая весь файл в памяти.\n\nВходные данные:\nДве строки: целое число n — количество записей (от 0 до 1000), и целое число size — сколько записей помещать в один кусок (от 1 до 1000).\n\nВыходные данные:\nПервый кусок — заголовок «id,title» — и все куски по порядку. Каждый кусок выводите строкой «кусок k: » и его текст, где переводы строк заменены знаком «|». Запись номер i имеет вид «i,book-i». В каждом куске каждая строка CSV заканчивается переводом строки. Нумерация кусков с 1.",
    "lang": "python",
    "starter": "def export(count, size):\n    yield \"id,title\\n\"",
    "solution": "def export(count, size):\n    yield \"id,title\\n\"\n    chunk = []\n    for number in range(1, count + 1):\n        chunk.append(f\"{number},book-{number}\\n\")\n        if len(chunk) == size:\n            yield \"\".join(chunk)\n            chunk = []\n    if chunk:\n        yield \"\".join(chunk)\n\ncount = int(input())\nsize = int(input())\nfor index, text in enumerate(export(count, size), 1):\n    print(f\"кусок {index}: {text.replace(chr(10), '|')}\")",
    "method": "В памяти лежит не больше size строк. Последний неполный кусок легко забыть, поэтому после цикла есть ещё одна проверка. По одной строке отправлять невыгодно: у каждого куска есть накладные расходы на передачу.",
    "tests": [
     {
      "input": "3\n2",
      "expected": "кусок 1: id,title|\nкусок 2: 1,book-1|2,book-2|\nкусок 3: 3,book-3|"
     },
     {
      "input": "0\n5",
      "expected": "кусок 1: id,title|"
     },
     {
      "input": "2\n2",
      "expected": "кусок 1: id,title|\nкусок 2: 1,book-1|2,book-2|"
     }
    ]
   },
   {
    "q": "Защитите рассылку от медленных клиентов. У каждого своя очередь asyncio.Queue ограниченного размера. Если при рассылке очередь клиента полна, его отключают.\n\nВходные данные:\nВ первой строке размер очереди (целое число от 1 до 100). Во второй — имена клиентов через пробел (от 1 до 20). Далее до конца ввода команды (от 1 до 100): «send текст» — разослать всем подключённым; «read имя» — клиент забирает одно сообщение.\n\nВыходные данные:\nНа каждую команду read: «имя: текст», «имя: пусто», если сообщений нет, или «имя: отключён», если клиента уже отключили. Когда рассылка отключает клиента, строка «отключаем имя» (в порядке списка клиентов).",
    "lang": "python",
    "starter": "",
    "solution": "import asyncio\nimport sys\n\nasync def main():\n    size = int(input())\n    queues = {name: asyncio.Queue(maxsize=size) for name in input().split()}\n    for line in sys.stdin.read().splitlines():\n        command, value = line.split(maxsplit=1)\n        if command == \"send\":\n            for name, queue in list(queues.items()):\n                try:\n                    queue.put_nowait(value)\n                except asyncio.QueueFull:\n                    print(\"отключаем\", name)\n                    del queues[name]\n        elif value not in queues:\n            print(f\"{value}: отключён\")\n        elif queues[value].empty():\n            print(f\"{value}: пусто\")\n        else:\n            print(f\"{value}: {queues[value].get_nowait()}\")\n\nasyncio.run(main())",
    "method": "put_nowait не ждёт: либо место есть, либо сразу исключение QueueFull. Обычный await queue.put заставил бы рассылку ждать самого медленного. Без предела очередь отставшего клиента росла бы, пока не кончится память сервера.",
    "tests": [
     {
      "input": "2\nanya borya\nsend раз\nsend два\nread anya\nsend три\nread borya\nread anya",
      "expected": "anya: раз\nотключаем borya\nborya: отключён\nanya: два"
     },
     {
      "input": "1\na\nread a\nsend x y\nread a",
      "expected": "a: пусто\na: x y"
     },
     {
      "input": "1\na b\nsend 1\nsend 2\nread a",
      "expected": "отключаем a\nотключаем b\na: отключён"
     }
    ]
   },
   {
    "q": "Напишите обработчик WebSocket по адресу /upper: он принимает соединение и на каждый текст отвечает тем же текстом большими буквами. Уход клиента не должен давать ошибку в журнале.\n\nЧто нужно написать:\nКод на Python: импорт WebSocket и WebSocketDisconnect из fastapi, декоратор @app.websocket, асинхронная функция. Внутри — accept, цикл while True с receive_text и send_text и обработка WebSocketDisconnect. Приложение app уже создано.",
    "lang": "text",
    "starter": "",
    "solution": "from fastapi import WebSocket, WebSocketDisconnect\n\n@app.websocket(\"/upper\")\nasync def upper(socket: WebSocket):\n    await socket.accept()\n    try:\n        while True:\n            text = await socket.receive_text()\n            await socket.send_text(text.upper())\n    except WebSocketDisconnect:\n        pass",
    "method": "Все методы соединения асинхронные, и перед каждым нужен await: без него accept не выполнится, а клиент будет ждать. Блок try охватывает цикл целиком, поэтому уход клиента завершает функцию спокойно.",
    "tests": [
     {
      "check": "/@app\\.websocket\\(\\s*[\"']\\/upper[\"']\\s*\\)\\s*\\n\\s*async\\s+def\\s+\\w+\\(\\s*\\w+\\s*:\\s*WebSocket\\b/.test(code) && /from\\s+fastapi\\s+import[^\\n]*(\\([^)]*)?\\bWebSocket\\b/.test(code)",
      "label": "Адрес объявлен через @app.websocket, функция асинхронная с параметром типа WebSocket"
     },
     {
      "check": "(() => { const a = code.search(/await\\s+\\w+\\.accept\\(\\s*\\)/), w = code.search(/while\\s+True\\s*:/), r = code.search(/await\\s+\\w+\\.receive_text\\(\\s*\\)/), s = code.search(/await\\s+\\w+\\.send_text\\(/); return a >= 0 && w > a && r > w && s > w && /\\.upper\\(\\s*\\)/.test(code); })()",
      "label": "Соединение принято до цикла обмена, перед вызовами стоит await"
     },
     {
      "check": "/except\\s*\\(?\\s*WebSocketDisconnect\\b/.test(code) && /import[\\s\\S]*\\bWebSocketDisconnect\\b[\\s\\S]*@app/.test(code)",
      "label": "Уход клиента обработан"
     }
    ]
   },
   {
    "q": "Соберите на своём компьютере чат с комнатами и страницей в браузере.\n\nЧто сделать:\nВозьмите приложение с комнатами из урока. Добавьте адрес GET /, который возвращает HTMLResponse со страницей: поле ввода, кнопка «Отправить» и список сообщений. Скрипт страницы открывает WebSocket на /rooms/main с именем из адресной строки и дописывает каждое сообщение в список через textContent. Запустите fastapi dev main.py и откройте две вкладки: ?name=Anya и ?name=Borya. Потом закройте одну вкладку и напишите из другой. Добавьте сообщение «имя вышел» в блок finally.\n\nРезультат:\nСообщение из одной вкладки сразу видно в обеих. После закрытия вкладки вторая показывает «Anya вышел», а сервер продолжает работать без ошибок в терминале.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import defaultdict\nfrom fastapi import FastAPI, WebSocket, WebSocketDisconnect\nfrom fastapi.responses import HTMLResponse\n\napp = FastAPI()\nrooms = defaultdict(set)\n\nPAGE = \"\"\"<!doctype html>\n<meta charset=\"utf-8\">\n<input id=\"text\"><button id=\"send\">Отправить</button><ul id=\"list\"></ul>\n<script>\nconst name = new URLSearchParams(location.search).get(\"name\") || \"гость\";\nconst socket = new WebSocket(`ws://${location.host}/rooms/main?name=${encodeURIComponent(name)}`);\nsocket.onmessage = (event) => {\n  const item = document.createElement(\"li\");\n  item.textContent = event.data;\n  document.querySelector(\"#list\").append(item);\n};\ndocument.querySelector(\"#send\").onclick = () => socket.send(document.querySelector(\"#text\").value);\n</script>\"\"\"\n\n@app.get(\"/\", response_class=HTMLResponse)\ndef page():\n    return PAGE\n\nasync def send_to(room, text):\n    for socket in list(rooms[room]):\n        try:\n            await socket.send_text(text)\n        except Exception:\n            rooms[room].discard(socket)\n\n@app.websocket(\"/rooms/{room}\")\nasync def chat(socket: WebSocket, room: str, name: str):\n    await socket.accept()\n    rooms[room].add(socket)\n    try:\n        await send_to(room, f\"{name} вошёл\")\n        while True:\n            await send_to(room, f\"{name}: {await socket.receive_text()}\")\n    except WebSocketDisconnect:\n        pass\n    finally:\n        rooms[room].discard(socket)\n        await send_to(room, f\"{name} вышел\")",
    "method": "Текст добавляем через textContent, а не innerHTML: иначе сообщение с тегом script выполнится у всех участников. Из комнаты человека убираем до прощального сообщения, чтобы не писать в закрытое соединение.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "Сервер показывает ход загрузки файла, клиент только смотрит. Что проще всего взять?",
    "o": [
     "WebSocket: без него сервер не может прислать данные",
     "Server-Sent Events: нужен только поток от сервера",
     "BackgroundTasks: они сами передают данные клиенту",
     "Обычный ответ с большим заголовком Content-Length"
    ],
    "a": 1,
    "e": "SSE работает поверх обычного HTTP, и браузер сам восстанавливает связь."
   },
   {
    "q": "Почему рассылка перебирает list(self.active), а не сам набор?",
    "o": [
     "Набор нельзя перебирать циклом for в асинхронном коде",
     "Пока идёт await, набор может измениться, и цикл упадёт",
     "Список отправляет сообщения всем клиентам одновременно",
     "Так клиенты получат сообщения в алфавитном порядке"
    ],
    "a": 1,
    "e": "Во время ожидания работают другие корутины: кто-то подключается и уходит."
   },
   {
    "q": "Чужая страница открывает WebSocket к вашему серверу. Остановит ли её CORSMiddleware?",
    "o": [
     "Да, если источник не указан в allow_origins",
     "Нет, заголовок Origin нужно проверить самим",
     "Да, но только когда соединение идёт через wss",
     "Нет, но браузер сам не даст открыть такое соединение"
    ],
    "a": 1,
    "e": "Правила CORS на WebSocket не распространяются, поэтому источник сверяют в коде."
   },
   {
    "q": "Почему в адресе WebSocket передают одноразовый билет, а не токен доступа?",
    "o": [
     "Адрес попадает в журналы, а использованный билет бесполезен",
     "Токен слишком длинный и не помещается в адрес",
     "FastAPI не умеет читать параметры запроса у WebSocket",
     "Билет зашифрован, а токен передаётся открытым текстом"
    ],
    "a": 0,
    "e": "Токен живёт долго, и утечка журнала дала бы доступ. Билет короткий и на один раз."
   },
   {
    "q": "Чем отказать клиенту WebSocket в зависимости до accept()?",
    "o": [
     "raise HTTPException(status_code=403)",
     "return JSONResponse(status_code=401)",
     "raise WebSocketDisconnect(code=1000)",
     "raise WebSocketException(code=1008)"
    ],
    "a": 3,
    "e": "HTTPException рассчитана на обычные ответы. Код 1008 означает нарушение правил."
   },
   {
    "q": "StreamingResponse уже отправил половину файла, и генератор упал. Что увидит клиент?",
    "o": [
     "Код 200 и обрезанный ответ",
     "Код 500 с описанием ошибки",
     "Код 200 и полный файл из кеша",
     "Код 206 и предложение докачать"
    ],
    "a": 0,
    "e": "Код и заголовки ушли до первого куска, изменить их уже нельзя."
   },
   {
    "q": "Чем заканчивается каждое событие SSE?",
    "o": [
     "Точкой с запятой",
     "Словом end",
     "Пустой строкой",
     "Закрытием соединения"
    ],
    "a": 2,
    "e": "По пустой строке браузер понимает, что событие целиком пришло."
   },
   {
    "q": "Что делает EventSource в браузере после обрыва связи?",
    "o": [
     "Вызывает onclose и больше ничего не делает",
     "Сам подключается снова и присылает Last-Event-ID",
     "Переходит на WebSocket с тем же адресом",
     "Загружает страницу заново целиком"
    ],
    "a": 1,
    "e": "Если сервер ставил id, он узнает номер последнего события и продолжит с него. WebSocket так не умеет."
   },
   {
    "q": "Чат работает в четырёх процессах, и люди не видят часть сообщений. Почему?",
    "o": [
     "WebSocket разрешает не больше одного процесса на сервер",
     "Сообщения теряются, потому что не хватает потоков",
     "Словарь комнат у каждого процесса свой, нужен посредник",
     "Браузер ограничивает число соединений с одним адресом"
    ],
    "a": 2,
    "e": "Процессы не делят память. Сообщения передают между ними, например, через Redis."
   },
   {
    "q": "Клиент прислал в сокет неверный JSON. Как лучше поступить?",
    "o": [
     "Ответить сообщением об ошибке и слушать дальше",
     "Молча закрыть соединение без кода и причины",
     "Дать исключению завершить обработчик",
     "Отправить ответ 422 через HTTPException"
    ],
    "a": 0,
    "e": "Одна ошибка — не повод рвать связь. Но частые нарушения можно закрывать кодом 1008."
   }
  ]
 },
 {
  "id": "fa-4-3",
  "body": "## Что не должно держать клиента\nЧеловек нажал «Зарегистрироваться». Запись в базу занимает 20 миллисекунд, а отправка письма — три секунды. Ждать письма ему незачем. Такую работу выполняют **в фоне**: ответ уходит сразу, а дело доделывается потом.\n\nЕсть три уровня, от простого к надёжному:\n- **`BackgroundTasks`** — функция выполнится в том же процессе после ответа. Для мелочей, которые не жалко потерять;\n- **очередь задач** — задание записывают в отдельное хранилище, а выполняет его другая программа. Для отчётов, писем, обработки видео;\n- **планировщик** — запускает работу по расписанию, без запроса. Для ночных отчётов и уборки.\n\nГлавный вопрос при выборе: что будет, если сервер выключится посередине? Если «ничего страшного» — берите первое, если «клиент не получит купленное» — второе.\n\n## BackgroundTasks: внутри того же процесса\nОсновы вы уже знаете. Посмотрим на тонкости:\n```python\nfrom fastapi import BackgroundTasks, FastAPI, HTTPException\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\ndef write_log(text):\n    print(\"журнал:\", text)\n\ndef broken():\n    raise ValueError(\"почта недоступна\")\n\n@app.post(\"/orders\")\ndef create(tasks: BackgroundTasks):\n    tasks.add_task(write_log, \"заказ создан\")\n    tasks.add_task(broken)\n    tasks.add_task(write_log, \"письмо отправлено\")\n    return {\"ok\": True}\n\n@app.post(\"/wrong\")\ndef wrong(tasks: BackgroundTasks):\n    tasks.add_task(write_log, \"этого не будет\")\n    raise HTTPException(status_code=400)\n\nclient = TestClient(app, raise_server_exceptions=False)\nprint(client.post(\"/orders\").status_code)\nprint(client.post(\"/wrong\").status_code)\n# журнал: заказ создан\n# 200\n# 400\n```\nЧто отсюда видно:\n- задачи идут по порядку, и ошибка в одной **отменяет следующие**. Третья строка журнала не появилась;\n- клиент об ошибке не узнал, он получил `200`;\n- если обработчик завершился через `HTTPException`, фоновые задачи не запускаются.\n\nПараметр `raise_server_exceptions=False` просит тестовый клиент не поднимать ошибку сервера в нашей программе. Поэтому каждую задачу защищают сами:\n```python\nimport logging\n\nlogger = logging.getLogger(\"tasks\")\n\ndef safe(func, *args):\n    try:\n        func(*args)\n    except Exception:\n        logger.exception(\"фоновая задача %s упала\", func.__name__)\n\ndef broken():\n    raise ValueError(\"почта недоступна\")\n\nlogger.addHandler(logging.NullHandler())      # здесь журнал выключен, чтобы вывод был коротким\nsafe(broken)\nprint(\"остальные задачи продолжатся\")         # остальные задачи продолжатся\n```\n\nЕщё два правила:\n- не передавайте в задачу сессию базы из запроса. Передайте номер записи, а сессию задача откроет сама;\n- тяжёлые вычисления в фоне всё равно занимают ваш процесс, и соседние запросы станут медленнее.\n\nПри перезапуске сервера невыполненные задачи исчезают: они жили только в памяти.\n\n## Очередь: работу делает другая программа\nОчередь состоит из трёх частей:\n- **производитель** — ваше приложение. Кладёт задание: имя функции и аргументы;\n- **брокер** — хранилище заданий, обычно Redis или RabbitMQ;\n- **воркер** — отдельный процесс, который берёт задания и выполняет.\n\n```text\nклиент → FastAPI → [брокер: задание, задание, задание] → воркер 1\n                                                       → воркер 2\n```\nПриложение упало — задания целы. Работы много — запускаем ещё воркеров. Чтобы понять устройство, соберём очередь в памяти на `asyncio.Queue`. Метод `task_done` отмечает выполненное задание, а `join` ждёт, пока не будут отмечены все:\n```python\nimport asyncio\n\nasync def worker(name, queue, results):\n    while True:\n        number = await queue.get()\n        await asyncio.sleep(0.01)\n        results.append(number * number)\n        queue.task_done()\n\nasync def main():\n    queue, results = asyncio.Queue(), []\n    for number in range(1, 6):\n        queue.put_nowait(number)\n    workers = [asyncio.create_task(worker(n, queue, results)) for n in range(2)]\n    await queue.join()\n    for task in workers:\n        task.cancel()\n    print(sorted(results))\n\nasyncio.run(main())        # [1, 4, 9, 16, 25]\n```\nВоркеры крутятся вечно, поэтому в конце их останавливает `cancel`.\n\n## Celery\n**Celery** — самая известная очередь задач в Python. Ставится командой `pip install \"celery[redis]\"`. Сначала файл `tasks.py`:\n```python\nimport time\nfrom celery import Celery\n\ncelery_app = Celery(\"shop\", broker=\"redis://localhost:6379/0\", backend=\"redis://localhost:6379/1\")\ncelery_app.conf.update(task_track_started=True, result_expires=3600)\n\n@celery_app.task\ndef make_report(month):\n    time.sleep(0.1)\n    return {\"month\": month, \"rows\": 120}\n\nprint(make_report.name.endswith(\"make_report\"), make_report(5))\n# True {'month': 5, 'rows': 120}\n```\n`broker` — где лежат задания, `backend` — где хранятся результаты. Функция осталась обычной: её можно вызвать и без очереди, это удобно в тестах. А вот `make_report.delay(5)` не выполняет её, а кладёт задание в брокер и возвращает номер.\n\nПриложение `main.py` ставит задачу и показывает её состояние:\n```python\nfrom celery.result import AsyncResult\nfrom fastapi import FastAPI\nfrom tasks import celery_app, make_report\n\napp = FastAPI()\n\n@app.post(\"/reports/{month}\", status_code=202)\ndef start(month: int):\n    return {\"task_id\": make_report.delay(month).id}\n\n@app.get(\"/reports/status/{task_id}\")\ndef report_status(task_id: str):\n    task = AsyncResult(task_id, app=celery_app)\n    return {\"state\": task.state, \"result\": task.result if task.successful() else None}\n```\nЗапускаем в двух терминалах:\n```bash\ncelery -A tasks worker --loglevel=info\nfastapi dev main.py\n```\nКлиент отправляет `POST /reports/5`, сразу получает код `202 Accepted` («принято, но ещё не готово») и номер, а потом спрашивает состояние:\n```text\n202 {'task_id': 'bd193e58-f22b-438f-bfd5-b6026f239a6e'}\n{'state': 'PENDING', 'result': None}\n{'state': 'STARTED', 'result': None}\n{'state': 'SUCCESS', 'result': {'month': 5, 'rows': 120}}\n```\nАргументы и результат превращаются в JSON. Поэтому передавайте числа и строки, а не объекты SQLAlchemy.\n\n## ARQ: очередь для async\nФункции Celery обычные, `async def` он сам не выполняет. **ARQ** — маленькая библиотека, где задачи асинхронные, а брокер только Redis:\n```python\nfrom arq import create_pool\nfrom arq.connections import RedisSettings\n\nasync def make_report(ctx, month):           # ctx — словарь с данными воркера\n    return {\"month\": month}\n\nclass WorkerSettings:\n    functions = [make_report]\n    redis_settings = RedisSettings(host=\"localhost\")\n    max_tries = 5\n\nasync def enqueue(month):\n    pool = await create_pool(WorkerSettings.redis_settings)\n    await pool.enqueue_job(\"make_report\", month, _job_id=f\"report:{month}\")\n```\nВоркер запускает команда `arq tasks.WorkerSettings`. С параметром `_job_id` второе такое же задание не добавится, пока первое живо. Авторы ARQ сообщают, что библиотека только поддерживается и новых возможностей не получит. Для нового большого проекта надёжнее Celery, а ARQ вы встретите в уже написанных приложениях.\n\n## Состояния задач\nЗадача — это запись с состоянием. У Celery они такие:\n- `PENDING` — ждёт. Но то же самое Celery ответит и на **неизвестный** номер: он не помнит, что ставил;\n- `STARTED` — выполняется. Видно только с настройкой `task_track_started`;\n- `RETRY` — была ошибка, попробует снова;\n- `SUCCESS` — готово, `FAILURE` — попытки кончились.\n\nРезультат хранится ограниченное время (`result_expires`). Если состояние важно людям — например, «оплата обрабатывается», — заведите свою таблицу `jobs` с полями номер, владелец, состояние, ошибка, время. Тогда можно отличить «ещё ждёт» от «нет такой» и не показать чужую задачу. Переходы разрешайте не любые: из `done` обратно в `running` вернуться нельзя.\n\n## Повторы\nПочтовый сервер не ответил — это **временная** ошибка, стоит попробовать ещё. Неверный адрес письма — **постоянная**, повторять бессмысленно. Повторяют с растущей паузой, чтобы не добить больной сервис:\n```python\ndef delay(attempt, base=2, limit=60):\n    return min(limit, base * 2 ** (attempt - 1))\n\nprint([delay(n) for n in range(1, 8)])      # [2, 4, 8, 16, 32, 60, 60]\n```\nК паузе добавляют случайную добавку, чтобы тысяча задач не проснулась в одну секунду. В Celery это настройки декоратора:\n```python\nfrom celery import Celery\n\ncelery_app = Celery(\"shop\", broker=\"redis://localhost:6379/0\")\n\n@celery_app.task(autoretry_for=(ConnectionError,), retry_backoff=True, retry_jitter=True, max_retries=5)\ndef send_letter(user_id):\n    print(\"письмо для\", user_id)\n\nsend_letter(7)                              # письмо для 7\n```\nЗдесь повторяется только `ConnectionError`, остальные ошибки сразу дают `FAILURE`. Задачи, которые так и не удались, складывают отдельно — в **очередь недоставленных** (dead letter queue) — и разбирают вручную.\n\n### Задача может выполниться дважды\nВоркер отправил письмо и выключился, не успев сообщить «готово». Брокер решит, что задание пропало, и отдаст его другому. Поэтому задачи делают **идемпотентными**: повтор не меняет результат. Обычно хранят ключ сделанного и проверяют его перед работой:\n```python\nsent = set()\n\ndef send_receipt(order_id):\n    key = f\"receipt:{order_id}\"\n    if key in sent:\n        return \"уже отправлен\"\n    sent.add(key)\n    return \"отправлен\"\n\nprint(send_receipt(7), \"/\", send_receipt(7))      # отправлен / уже отправлен\n```\nВ жизни ключ лежит в базе с уникальным ограничением, а не в памяти.\n\nЕщё одна ловушка: задание поставили **до** `commit`. Воркер быстрее базы, он ищет заказ 7, а его ещё нет. Сначала фиксируем запись, потом ставим задачу.\n\n## Планировщик\nРасписание часто пишут в формате **cron** — пять полей: минута, час, день месяца, месяц, день недели. Звёздочка — «каждый», `*/15` — «через каждые 15»:\n```text\n0 3 * * *       каждый день в 03:00\n*/15 * * * *    каждые 15 минут\n30 9 * * 1      по понедельникам в 09:30\n```\nВ Celery расписание хранит настройка `beat_schedule`:\n```python\nfrom celery import Celery\nfrom celery.schedules import crontab\n\ncelery_app = Celery(\"shop\", broker=\"redis://localhost:6379/0\")\ncelery_app.conf.timezone = \"Europe/Moscow\"\ncelery_app.conf.beat_schedule = {\n    \"ночной отчёт\": {\"task\": \"tasks.make_report\", \"schedule\": crontab(hour=3, minute=0), \"args\": (5,)},\n}\nprint(list(celery_app.conf.beat_schedule))      # ['ночной отчёт']\n```\nЗапускает его отдельная программа `celery -A tasks beat`. Она только кладёт задания вовремя, выполняют их те же воркеры.\n\nПочему не сделать цикл с `asyncio.sleep` в lifespan? У четырёх процессов будет четыре таких цикла, и отчёт уйдёт четыре раза. Поэтому планировщик должен быть **один**. Для сброса локального кеша цикл в lifespan годится, для писем — нет.\n\n## Типичные ошибки\n- Передали в задачу объект базы, а не номер.\n- Повторяют всё подряд, в том числе ошибки в данных.\n- Забыли запустить воркер: задачи копятся, состояние вечно `PENDING`.\n- После изменения кода перезапустили приложение, а воркер работает со старым.\n- Запустили два `beat` и получили двойные письма.\n- Не следят за длиной очереди. Она растёт — значит, воркеры не успевают.\n\n## Итоги\n- `BackgroundTasks` — для мелочей: при перезапуске они теряются.\n- Очередь — это производитель, брокер и воркер. Ответ клиенту — `202` и номер задачи.\n- Повторяют временные ошибки, с растущей паузой и пределом.\n- Задача может прийти дважды, поэтому она должна быть идемпотентной.\n- Планировщик один, сколько бы ни было процессов.",
  "tasks": [
   {
    "q": "Посчитайте паузы перед повторами задачи. Пауза перед повтором номер k равна base × 2 в степени (k − 1), но не больше limit.\n\nВходные данные:\nОдна строка — три целых числа через пробел: base (от 1 до 60), limit (от 1 до 3600) и retries — число повторов (от 1 до 20).\n\nВыходные данные:\nДве строки. В первой паузы в секундах через пробел, во второй — «всего: S», где S — сумма пауз.",
    "lang": "python",
    "starter": "",
    "solution": "base, limit, retries = map(int, input().split())\ndelays = [min(limit, base * 2 ** (number - 1)) for number in range(1, retries + 1)]\nprint(*delays)\nprint(\"всего:\", sum(delays))",
    "method": "Первая пауза равна base, потому что два в нулевой степени — единица. Предел нужен, чтобы десятый повтор не ушёл на завтра. Сумма показывает, сколько всего сервис готов ждать восстановления.",
    "tests": [
     {
      "input": "2 60 7",
      "expected": "2 4 8 16 32 60 60\nвсего: 182"
     },
     {
      "input": "1 100 1",
      "expected": "1\nвсего: 1"
     },
     {
      "input": "10 15 3",
      "expected": "10 15 15\nвсего: 40"
     }
    ]
   },
   {
    "q": "Проверьте переходы между состояниями задачи. Разрешены только такие: queued → running, queued → cancelled, running → done, running → failed, running → retry, retry → running.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Далее n строк — новое состояние, одно слово. Задача начинает с состояния queued.\n\nВыходные данные:\nДля каждой строки: «старое -> новое», если переход разрешён, или «нельзя: старое -> новое» (состояние тогда не меняется). В конце строка «итог: состояние», а если из него нет ни одного перехода, добавьте « (конечное)».",
    "lang": "python",
    "starter": "",
    "solution": "allowed = {\n    \"queued\": {\"running\", \"cancelled\"},\n    \"running\": {\"done\", \"failed\", \"retry\"},\n    \"retry\": {\"running\"},\n}\nstate = \"queued\"\nfor _ in range(int(input())):\n    new = input().strip()\n    if new in allowed.get(state, set()):\n        print(f\"{state} -> {new}\")\n        state = new\n    else:\n        print(f\"нельзя: {state} -> {new}\")\nprint(f\"итог: {state}\" + (\"\" if state in allowed else \" (конечное)\"))",
    "method": "Правила удобно хранить данными, а не цепочкой условий: словарь читается как схема. У конечных состояний нет ключа, поэтому get с пустым множеством запрещает любой переход. Так опоздавшее сообщение воркера не «оживит» готовую задачу.",
    "tests": [
     {
      "input": "4\nrunning\nretry\nrunning\ndone",
      "expected": "queued -> running\nrunning -> retry\nretry -> running\nrunning -> done\nитог: done (конечное)"
     },
     {
      "input": "3\ndone\ncancelled\nrunning",
      "expected": "нельзя: queued -> done\nqueued -> cancelled\nнельзя: cancelled -> running\nитог: cancelled (конечное)"
     },
     {
      "input": "1\nrunning",
      "expected": "queued -> running\nитог: running"
     }
    ]
   },
   {
    "q": "Напишите воркер с повторами. Временные ошибки он повторяет, постоянные — нет.\n\nВходные данные:\nВ первой строке целое число max_tries — наибольшее число попыток (от 1 до 10). Во второй — целое число n (от 1 до 50). Далее n строк вида «имя план». План — буквы без пробелов, исход каждой попытки по порядку: «T» — временная ошибка, «P» — постоянная, «O» — успех. Плана всегда хватает: он содержит O или P либо не короче max_tries.\n\nВыходные данные:\nДля каждой задачи строка «имя: done, попыток k» или «имя: dead, попыток k». В конце строка «недоставленные: » и имена задач dead через пробел в порядке ввода, либо «недоставленные: нет».",
    "lang": "python",
    "starter": "",
    "solution": "max_tries = int(input())\ndead = []\nfor _ in range(int(input())):\n    name, plan = input().split()\n    state = \"dead\"\n    for attempt in range(1, max_tries + 1):\n        outcome = plan[attempt - 1]\n        if outcome == \"O\":\n            state = \"done\"\n        if outcome in \"OP\":\n            break\n    print(f\"{name}: {state}, попыток {attempt}\")\n    if state == \"dead\":\n        dead.append(name)\nprint(\"недоставленные:\", \" \".join(dead) or \"нет\")",
    "method": "Цикл кончается раньше предела в двух случаях: успех или ошибка, которую повтор не исправит. Переменная attempt после цикла хранит номер последней попытки. Неудавшиеся задачи не теряем, а собираем, чтобы человек разобрался.",
    "tests": [
     {
      "input": "3\n3\nmail TTO\nsms P\npush TTTT",
      "expected": "mail: done, попыток 3\nsms: dead, попыток 1\npush: dead, попыток 3\nнедоставленные: sms push"
     },
     {
      "input": "1\n2\na O\nb T",
      "expected": "a: done, попыток 1\nb: dead, попыток 1\nнедоставленные: b"
     },
     {
      "input": "5\n1\nreport TTP",
      "expected": "report: dead, попыток 3\nнедоставленные: report"
     }
    ]
   },
   {
    "q": "Запустите несколько воркеров на общей очереди asyncio.Queue. Каждый берёт число и складывает в список его квадрат. Программа ждёт, пока очередь опустеет, и останавливает воркеров.\n\nВходные данные:\nДве строки: целое число k — количество воркеров (от 1 до 10) и от 1 до 100 целых чисел через пробел (от −1000 до 1000).\n\nВыходные данные:\nДве строки: «квадраты: » и результаты по возрастанию через пробел, затем «остановлено воркеров: k».",
    "lang": "python",
    "starter": "import asyncio\n\nasync def worker(queue, results):\n    pass",
    "solution": "import asyncio\n\nasync def worker(queue, results):\n    while True:\n        number = await queue.get()\n        try:\n            await asyncio.sleep(0)\n            results.append(number * number)\n        finally:\n            queue.task_done()\n\nasync def main():\n    count = int(input())\n    queue, results = asyncio.Queue(), []\n    for number in map(int, input().split()):\n        queue.put_nowait(number)\n    workers = [asyncio.create_task(worker(queue, results)) for _ in range(count)]\n    await queue.join()\n    for task in workers:\n        task.cancel()\n    stopped = await asyncio.gather(*workers, return_exceptions=True)\n    print(\"квадраты:\", *sorted(results))\n    print(\"остановлено воркеров:\", len(stopped))\n\nasyncio.run(main())",
    "method": "join ждёт не пустой очереди, а столько вызовов task_done, сколько было заданий. Поэтому task_done стоит в finally: иначе одна ошибка навсегда подвесит программу. Порядок завершения у разных воркеров разный, и результат мы сортируем.",
    "tests": [
     {
      "input": "2\n3 1 2",
      "expected": "квадраты: 1 4 9\nостановлено воркеров: 2"
     },
     {
      "input": "5\n-4",
      "expected": "квадраты: 16\nостановлено воркеров: 5"
     },
     {
      "input": "1\n0 -2 2",
      "expected": "квадраты: 0 4 4\nостановлено воркеров: 1"
     }
    ]
   },
   {
    "q": "Не ставьте одинаковые задачи дважды. Пока задача с таким ключом ждёт или выполняется, новая не нужна: клиент получает номер уже существующей.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Далее n строк: «add ключ» — клиент просит задачу, «finish номер» — задача с этим номером завершилась. Номера выдаются по порядку с 1. Команда finish всегда относится к существующей незавершённой задаче.\n\nВыходные данные:\nДля каждой команды add строка «202 новая N» или «202 уже есть N», где N — номер задачи. Для finish ничего не выводится. В конце строка «в работе: k» — сколько задач не завершено.",
    "lang": "python",
    "starter": "",
    "solution": "active = {}\nkeys = {}\nlast = 0\nfor _ in range(int(input())):\n    command, value = input().split()\n    if command == \"finish\":\n        del active[keys.pop(int(value))]\n    elif value in active:\n        print(\"202 уже есть\", active[value])\n    else:\n        last += 1\n        active[value] = last\n        keys[last] = value\n        print(\"202 новая\", last)\nprint(\"в работе:\", len(active))",
    "method": "Ключ описывает саму работу, например «отчёт за май». Двойной щелчок по кнопке не создаёт вторую тяжёлую задачу, а клиент всё равно получает номер и может следить за ходом. После завершения ключ освобождается.",
    "tests": [
     {
      "input": "5\nadd report:5\nadd report:5\nadd report:6\nfinish 1\nadd report:5",
      "expected": "202 новая 1\n202 уже есть 1\n202 новая 2\n202 новая 3\nв работе: 2"
     },
     {
      "input": "2\nadd a\nfinish 1",
      "expected": "202 новая 1\nв работе: 0"
     },
     {
      "input": "3\nadd x\nadd x\nadd x",
      "expected": "202 новая 1\n202 уже есть 1\n202 уже есть 1\nв работе: 1"
     }
    ]
   },
   {
    "q": "Определите время запусков по расписанию cron в течение суток. Нужны только первые два поля: минута и час.\n\nВходные данные:\nОдна строка — два поля через пробел: минута и час. Каждое поле — «*» (любое значение), целое число или «*/k» (значения, которые делятся на k без остатка, k от 1 до 59).\n\nВыходные данные:\nДве строки. В первой «запусков: N» — сколько раз за сутки сработает расписание. Во второй — первые три времени через пробел в виде ЧЧ:ММ (или меньше, если запусков меньше трёх). Хотя бы один запуск есть всегда.",
    "lang": "python",
    "starter": "",
    "solution": "def match(field, value):\n    if field == \"*\":\n        return True\n    if field.startswith(\"*/\"):\n        return value % int(field[2:]) == 0\n    return value == int(field)\n\nminute, hour = input().split()\ntimes = [\n    f\"{h:02}:{m:02}\"\n    for h in range(24)\n    for m in range(60)\n    if match(hour, h) and match(minute, m)\n]\nprint(\"запусков:\", len(times))\nprint(*times[:3])",
    "method": "Функция проверяет одно поле и не знает, минута это или час, поэтому подходит обоим. В сутках всего 1440 минут, и перебрать их все проще, чем вычислять. Частая ошибка в cron — «* 3»: это не «в три часа», а шестьдесят запусков подряд.",
    "tests": [
     {
      "input": "0 3",
      "expected": "запусков: 1\n03:00"
     },
     {
      "input": "*/15 *",
      "expected": "запусков: 96\n00:00 00:15 00:30"
     },
     {
      "input": "* 3",
      "expected": "запусков: 60\n03:00 03:01 03:02"
     }
    ]
   },
   {
    "q": "Смоделируйте очередь с отложенными заданиями и одним воркером. Из заданий, чьё время наступило, воркер берёт то, которое должно было начаться раньше. Если таких нет, он ждёт ближайшего.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 200). Далее n строк «имя start length»: с какого момента задание можно выполнять и сколько секунд оно займёт (целые числа, start от 0 до 100000, length от 1 до 10000). Значения start не повторяются.\n\nВыходные данные:\nДля каждого задания в порядке выполнения строка «имя: начало B, опоздание L», где B — момент начала, L — на сколько секунд он позже start. В конце строка «готово в T» — момент окончания последнего задания.",
    "lang": "python",
    "starter": "",
    "solution": "import heapq\n\njobs = []\nfor _ in range(int(input())):\n    name, start, length = input().split()\n    heapq.heappush(jobs, (int(start), name, int(length)))\n\nnow = 0\nwhile jobs:\n    start, name, length = heapq.heappop(jobs)\n    begin = max(now, start)\n    print(f\"{name}: начало {begin}, опоздание {begin - start}\")\n    now = begin + length\nprint(\"готово в\", now)",
    "method": "Куча отдаёт задание с самым ранним start, и этого достаточно: если его время ещё не пришло, не пришло и ни у кого другого. Опоздание — главный показатель очереди. Когда оно растёт, пора добавлять воркеров.",
    "tests": [
     {
      "input": "3\nb 10 5\na 0 30\nc 50 1",
      "expected": "a: начало 0, опоздание 0\nb: начало 30, опоздание 20\nc: начало 50, опоздание 0\nготово в 51"
     },
     {
      "input": "1\nx 7 3",
      "expected": "x: начало 7, опоздание 0\nготово в 10"
     },
     {
      "input": "3\np 0 100\nq 2 10\nr 1 10",
      "expected": "p: начало 0, опоздание 0\nr: начало 100, опоздание 99\nq: начало 110, опоздание 108\nготово в 120"
     }
    ]
   },
   {
    "q": "Покажите, зачем задачам нужна идемпотентность. Воркер может упасть до работы или после неё, но не успев подтвердить. Неподтверждённое задание брокер отдаёт снова.\n\nВходные данные:\nВ первой строке слово «да» или «нет» — проверяет ли задача, что письмо уже отправлено. Далее до конца ввода строки (от 1 до 50) вида «заказ исходы». Исходы — слова через пробел для каждой попытки: «before» — упал до отправки, «after» — отправил и упал до подтверждения, «ok» — дошёл до конца. Последнее слово всегда ok.\n\nВыходные данные:\nДля каждого заказа строка «заказ: попыток A, писем M». В конце строка «лишних писем: E» — сколько писем ушло сверх одного на заказ.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\n\ncheck = input() == \"да\"\nextra = 0\nfor line in sys.stdin.read().splitlines():\n    order, *outcomes = line.split()\n    letters = 0\n    for outcome in outcomes:\n        if outcome == \"before\":\n            continue\n        if check and letters:\n            continue\n        letters += 1\n    extra += letters - 1\n    print(f\"{order}: попыток {len(outcomes)}, писем {letters}\")\nprint(\"лишних писем:\", extra)",
    "method": "Брокер обещает доставить задание хотя бы один раз, но не ровно один. Поэтому защита от повтора лежит на самой задаче: перед отправкой она смотрит, не сделано ли это раньше. С проверкой лишних писем не бывает при любом порядке падений.",
    "tests": [
     {
      "input": "нет\n7 after ok\n8 before ok",
      "expected": "7: попыток 2, писем 2\n8: попыток 2, писем 1\nлишних писем: 1"
     },
     {
      "input": "да\n7 after ok\n8 before ok",
      "expected": "7: попыток 2, писем 1\n8: попыток 2, писем 1\nлишних писем: 0"
     },
     {
      "input": "нет\n1 ok\n2 after after ok",
      "expected": "1: попыток 1, писем 1\n2: попыток 3, писем 3\nлишних писем: 2"
     }
    ]
   },
   {
    "q": "Напишите обработчик POST /users/{user_id}/welcome, который отвечает кодом 202 и словарём {\"status\": \"queued\"}, а письмо отправляет после ответа. Функция send_welcome(user_id) уже написана.\n\nЧто нужно написать:\nКод на Python: импорт BackgroundTasks из fastapi, декоратор @app.post с путём и status_code=202, функция с параметрами user_id типа int и tasks типа BackgroundTasks, добавление задачи через add_task и возврат словаря. Приложение app уже создано.",
    "lang": "text",
    "starter": "",
    "solution": "from fastapi import BackgroundTasks\n\n@app.post(\"/users/{user_id}/welcome\", status_code=202)\ndef welcome(user_id: int, tasks: BackgroundTasks):\n    tasks.add_task(send_welcome, user_id)\n    return {\"status\": \"queued\"}",
    "method": "В add_task передаём функцию без скобок и аргументы отдельно. Запись send_welcome(user_id) отправила бы письмо сразу, и клиент ждал бы. Код 202 честно говорит: принято, но ещё не сделано.",
    "tests": [
     {
      "check": "/@app\\.post\\(\\s*[\"']\\/users\\/\\{user_id\\}\\/welcome[\"'][^)]*status_code\\s*=\\s*(202|status\\.HTTP_202_ACCEPTED)/.test(code)",
      "label": "Маршрут с методом POST, верным путём и кодом 202"
     },
     {
      "check": "/def\\s+\\w+\\([^)]*user_id\\s*:\\s*int/.test(code) && /def\\s+\\w+\\([^)]*\\w+\\s*:\\s*BackgroundTasks/.test(code) && /from\\s+fastapi\\s+import[^@]*\\bBackgroundTasks\\b/.test(code)",
      "label": "Функция получает user_id: int и BackgroundTasks, класс импортирован"
     },
     {
      "check": "/\\.add_task\\(\\s*send_welcome\\s*,\\s*(user_id\\s*=\\s*)?user_id\\s*,?\\s*\\)/.test(code) && !/send_welcome\\s*\\(/.test(code) && /return\\s*(\\{\\s*[\"']status[\"']\\s*:\\s*[\"']queued[\"']\\s*,?\\s*\\}|dict\\(\\s*status\\s*=\\s*[\"']queued[\"']\\s*\\))/.test(code)",
      "label": "Задача добавлена без вызова функции, возвращён нужный словарь"
     }
    ]
   },
   {
    "q": "Сделайте на своём компьютере долгую задачу с отслеживанием хода — без Redis, на BackgroundTasks.\n\nЧто сделать:\nЗаведите словарь jobs. Адрес POST /jobs создаёт запись с номером uuid4, состоянием queued и ходом 0, добавляет фоновую функцию и отвечает 202 с номером. Функция ставит running, десять раз ждёт по секунде и увеличивает ход на 10, затем ставит done. Оберните работу в try, чтобы при ошибке состояние стало failed. Адрес GET /jobs/{job_id} возвращает запись или 404. Запустите сервер, создайте задачу в /docs и несколько раз спросите состояние. Затем создайте ещё одну и перезапустите сервер посередине.\n\nРезультат:\nОтвет на POST приходит сразу, ход растёт от 0 до 100, в конце состояние done. После перезапуска задача исчезла, и GET отвечает 404 — поэтому для важных дел нужна настоящая очередь.",
    "lang": "python",
    "starter": "",
    "solution": "import time\nfrom uuid import uuid4\nfrom fastapi import BackgroundTasks, FastAPI, HTTPException\n\napp = FastAPI()\njobs = {}\n\ndef work(job_id):\n    job = jobs[job_id]\n    job[\"state\"] = \"running\"\n    try:\n        for step in range(1, 11):\n            time.sleep(1)\n            job[\"progress\"] = step * 10\n        job[\"state\"] = \"done\"\n    except Exception:\n        job[\"state\"] = \"failed\"\n        raise\n\n@app.post(\"/jobs\", status_code=202)\ndef create_job(tasks: BackgroundTasks):\n    job_id = str(uuid4())\n    jobs[job_id] = {\"id\": job_id, \"state\": \"queued\", \"progress\": 0}\n    tasks.add_task(work, job_id)\n    return jobs[job_id]\n\n@app.get(\"/jobs/{job_id}\")\ndef read_job(job_id: str):\n    if job_id not in jobs:\n        raise HTTPException(status_code=404, detail=\"Нет такой задачи\")\n    return jobs[job_id]",
    "method": "Функция work объявлена через def, поэтому time.sleep идёт в потоке и не мешает запросам. Если объявить её через async def и оставить time.sleep, сервер замолчит на десять секунд. Случайный uuid нельзя угадать, в отличие от номеров 1, 2, 3.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "Сервер перезапустили, пока выполнялась задача из BackgroundTasks. Что с ней станет?",
    "o": [
     "Она продолжится с того же места после запуска",
     "Она пропадёт: задачи живут только в памяти процесса",
     "Она начнётся заново, потому что хранится в файле",
     "Клиент получит сообщение и отправит запрос ещё раз"
    ],
    "a": 1,
    "e": "Если задачу нельзя терять, её записывают в брокер или базу."
   },
   {
    "q": "Добавлены три фоновые задачи, вторая упала с ошибкой. Что с третьей?",
    "o": [
     "Она выполнится как обычно",
     "Она выполнится вместо второй ещё раз",
     "Она не выполнится",
     "Она выполнится при следующем запросе"
    ],
    "a": 2,
    "e": "Задачи идут подряд, и исключение обрывает цепочку. Ловите ошибки внутри каждой задачи."
   },
   {
    "q": "Какой код уместен, когда задача принята в очередь, но ещё не готова?",
    "o": [
     "204 No Content",
     "409 Conflict",
     "503 Service Unavailable",
     "202 Accepted"
    ],
    "a": 3,
    "e": "202 означает «принято». В теле отдают номер, по которому можно узнать состояние."
   },
   {
    "q": "Что делает воркер в очереди задач?",
    "o": [
     "Хранит задания, пока приложение выключено",
     "Берёт задания у брокера и выполняет их",
     "Принимает запросы клиентов и ставит задания",
     "Показывает состояние задач на странице документации"
    ],
    "a": 1,
    "e": "Хранит задания брокер, ставит их приложение, а выполняет отдельный процесс — воркер."
   },
   {
    "q": "AsyncResult для выдуманного номера возвращает состояние PENDING. Почему?",
    "o": [
     "Celery создаёт новую задачу, если номера ещё нет",
     "Произошла ошибка: для неизвестного номера должен быть FAILURE",
     "Celery не помнит поставленных задач и не отличает неизвестную от ждущей",
     "Redis на время хранит в ответе последнюю задачу"
    ],
    "a": 2,
    "e": "Поэтому для важных задач ведут свою таблицу с номерами и состояниями."
   },
   {
    "q": "Какую ошибку имеет смысл повторять?",
    "o": [
     "В адресе письма нет знака @",
     "В коде задачи деление на ноль",
     "Почтовый сервер не ответил за отведённое время",
     "Пользователя с таким номером не существует"
    ],
    "a": 2,
    "e": "Временная неполадка пройдёт сама. Неверные данные от повтора не исправятся."
   },
   {
    "q": "Зачем к паузе между повторами добавляют случайное время?",
    "o": [
     "Чтобы злоумышленник не угадал время отправки",
     "Чтобы множество задач не повторилось в один и тот же миг",
     "Чтобы задачи выполнялись в случайном порядке",
     "Чтобы пауза никогда не превышала заданный предел"
    ],
    "a": 1,
    "e": "Иначе восстановившийся сервис сразу получит удар от всех ждавших задач."
   },
   {
    "q": "Почему задача должна быть идемпотентной?",
    "o": [
     "Иначе её нельзя превратить в JSON для брокера",
     "Иначе Celery не сможет запускать её по расписанию",
     "Брокер может отдать её ещё раз, если не дождался подтверждения",
     "Так она использует меньше памяти воркера"
    ],
    "a": 2,
    "e": "Воркер мог сделать работу и упасть до подтверждения. Повтор не должен навредить."
   },
   {
    "q": "Задание поставили до commit нового заказа. Чем это опасно?",
    "o": [
     "База откажется фиксировать запись, пока есть задание",
     "Задание выполнится дважды: до и после commit",
     "Брокер отклонит задание без номера транзакции",
     "Воркер может начать раньше, чем заказ появится в базе"
    ],
    "a": 3,
    "e": "Сначала фиксируют запись, затем ставят задачу с её номером."
   },
   {
    "q": "Приложение запущено в четырёх процессах, рассылка — цикл внутри lifespan. Что получится?",
    "o": [
     "Письма разделятся между процессами поровну",
     "Каждое письмо уйдёт четыре раза",
     "Рассылка запустится только в первом процессе",
     "Приложение не запустится из-за бесконечного цикла"
    ],
    "a": 1,
    "e": "Lifespan выполняется в каждом процессе. Планировщик должен быть один, отдельной программой."
   }
  ]
 },
 {
  "id": "fa-4-4",
  "body": "## Что именно проверяют в API\nВы поправили одну строку в авторизации, и перестало создаваться что-то совсем в другом месте. Вручную такое заметят через неделю, тесты — через пять секунд. С `pytest` вы уже знакомы, теперь применим его к FastAPI.\n\nТест API смотрит на приложение глазами клиента: отправил запрос — проверил ответ. Для каждого адреса полезны такие проверки:\n- **обычный путь** — верные данные дают нужный код и тело;\n- **плохие данные** — код `422`, и ошибка указывает на нужное поле;\n- **нет такой записи** — `404`, а не `500`;\n- **нет прав** — `401` без токена и `403` с чужой ролью;\n- **последствия** — после `DELETE` запись действительно пропала.\n\nТестируйте правила своего приложения. Проверять, что FastAPI умеет превращать строку в число, не нужно: это уже проверили его авторы.\n\n## TestClient: приложение без сервера\nВозьмём маленький сервис заметок. Сохраним его в `main.py`:\n```python\nfrom contextlib import asynccontextmanager\nfrom typing import Annotated\n\nfrom fastapi import Depends, FastAPI, HTTPException, Request\nfrom pydantic import BaseModel, Field\n\n@asynccontextmanager\nasync def lifespan(app: FastAPI):\n    app.state.notes = {}\n    yield\n\napp = FastAPI(lifespan=lifespan)\n\nclass NoteIn(BaseModel):\n    text: str = Field(min_length=1, max_length=50)\n\ndef get_notes(request: Request) -> dict:\n    return request.app.state.notes\n\nNotes = Annotated[dict, Depends(get_notes)]\n\n@app.post(\"/notes\", status_code=201)\ndef create(data: NoteIn, notes: Notes):\n    number = len(notes) + 1\n    notes[number] = data.text\n    return {\"id\": number, \"text\": data.text}\n\n@app.get(\"/notes/{number}\")\ndef read(number: int, notes: Notes):\n    if number not in notes:\n        raise HTTPException(404, \"Заметки нет\")\n    return {\"id\": number, \"text\": notes[number]}\n```\nРядом создадим `test_notes.py`. Клиента отдаёт фикстура, чтобы каждый тест начинал с чистого листа:\n```python\nimport pytest\nfrom fastapi.testclient import TestClient\nfrom main import app\n\n@pytest.fixture\ndef client():\n    with TestClient(app) as test_client:      # with запускает lifespan\n        yield test_client\n\ndef test_create_and_read(client):\n    created = client.post(\"/notes\", json={\"text\": \"молоко\"})\n    assert created.status_code == 201\n    number = created.json()[\"id\"]\n    assert client.get(f\"/notes/{number}\").json() == {\"id\": number, \"text\": \"молоко\"}\n\ndef test_unknown_note(client):\n    response = client.get(\"/notes/1\")\n    assert response.status_code == 404\n    assert response.json() == {\"detail\": \"Заметки нет\"}\n\n@pytest.mark.parametrize(\"body\", [{}, {\"text\": \"\"}, {\"text\": \"я\" * 51}])\ndef test_bad_body(client, body):\n    response = client.post(\"/notes\", json=body)\n    assert response.status_code == 422\n    assert response.json()[\"detail\"][0][\"loc\"] == [\"body\", \"text\"]\n```\nЗапускаем и смотрим отчёт:\n```bash\npytest -q\n# .....                                                                    [100%]\n# 5 passed in 0.62s\n```\nНа что обратить внимание:\n- второй тест ищет заметку 1, хотя первый её создал. Он проходит, потому что lifespan при каждом `with` заводит новый словарь. Тесты не зависят от порядка;\n- в ошибке `422` сверяем `loc` — место ошибки. Текст `msg` может измениться с новой версией Pydantic, и тест сломался бы зря;\n- плохие тела собраны в таблицу `parametrize`. Особенно важны границы: 50 букв можно, 51 уже нельзя.\n\n### Что умеет клиент\n- `params={\"q\": \"дом\"}` — параметры запроса, `headers={...}` — заголовки;\n- `json=...` — тело JSON, `data={...}` — поля формы, например для `/login`;\n- `files={\"photo\": (\"cat.png\", b\"...\", \"image/png\")}` — загрузка файла;\n- cookies клиент запоминает сам, как браузер. Поэтому общий клиент на все тесты опасен: вход из одного теста останется в другом;\n- переадресации он проходит сам. Чтобы увидеть код `307`, создайте клиента с `follow_redirects=False`.\n\nЕсли обработчик упал с неожиданной ошибкой, клиент поднимет её прямо в тесте. Это удобно: видно место падения. А чтобы проверить сам ответ `500`, отключите это:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\n@app.get(\"/broken\")\ndef broken():\n    return 1 / 0\n\ntry:\n    TestClient(app).get(\"/broken\")\nexcept ZeroDivisionError:\n    print(\"тест увидел саму ошибку\")\n\nquiet = TestClient(app, raise_server_exceptions=False)\nprint(quiet.get(\"/broken\").status_code)\n# тест увидел саму ошибку\n# 500\n```\n\n## Подмена зависимостей\nНастоящий вход, оплата и почта в тестах мешают: они медленные, стоят денег и ломаются сами. Раз обработчик получает их через `Depends`, их можно заменить снаружи. Словарь `app.dependency_overrides` хранит пары «настоящая функция → замена»:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, Header, HTTPException\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\ndef get_user(authorization: Annotated[str | None, Header()] = None):\n    if authorization != \"Bearer secret\":\n        raise HTTPException(401, \"Нужен вход\")\n    return {\"name\": \"Оля\", \"role\": \"admin\"}\n\nUser = Annotated[dict, Depends(get_user)]\n\n@app.get(\"/me\")\ndef me(user: User):\n    return user[\"name\"]\n\n@app.get(\"/admin\")\ndef admin(user: User):\n    if user[\"role\"] != \"admin\":\n        raise HTTPException(403)\n    return \"ok\"\n\nclient = TestClient(app)\nprint(client.get(\"/me\").status_code)                                     # 401\napp.dependency_overrides[get_user] = lambda: {\"name\": \"Тест\", \"role\": \"guest\"}\nprint(client.get(\"/me\").json(), client.get(\"/admin\").status_code)        # Тест 403\napp.dependency_overrides.clear()\nprint(client.get(\"/me\").status_code)                                     # 401\n```\nПравила:\n- ключ — **сама функция** без скобок, а не её имя и не результат;\n- подмена действует на всё приложение, пока её не уберут. Поэтому `clear()` ставят в фикстуре после `yield`;\n- параметры замены FastAPI тоже разбирает. Если у неё написано `def fake(x)`, он начнёт искать `x` в запросе;\n- подмена срабатывает и тогда, когда функция нужна не обработчику, а другой зависимости.\n\nВот фикстура, которая «впускает» человека с любой ролью:\n```python\nimport pytest\nfrom fastapi.testclient import TestClient\nfrom main import app, get_user\n\n@pytest.fixture\ndef login_as():\n    def make(role):\n        app.dependency_overrides[get_user] = lambda: {\"name\": \"Тест\", \"role\": role}\n        return TestClient(app)\n    yield make\n    app.dependency_overrides.clear()\n\ndef test_guest_is_rejected(login_as):\n    assert login_as(\"guest\").get(\"/admin\").status_code == 403\n```\n\n> Не подменяйте вход во всех тестах. Оставьте несколько с настоящим токеном, просроченным и чужим: иначе сама защита останется непроверенной.\n\n## Тестовая база\nТесты никогда не работают с рабочей базой. Проще всего дать им SQLite в памяти, новую для каждого теста:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI\nfrom fastapi.testclient import TestClient\nfrom sqlalchemy import StaticPool, create_engine, select\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker\n\nclass Base(DeclarativeBase):\n    pass\n\nclass Book(Base):\n    __tablename__ = \"books\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str]\n\ndef get_db():\n    raise RuntimeError(\"тест пошёл в рабочую базу\")\n    yield\n\napp = FastAPI()\nDb = Annotated[Session, Depends(get_db)]\n\n@app.post(\"/books\", status_code=201)\ndef create(title: str, db: Db):\n    db.add(Book(title=title))\n    db.commit()\n\n@app.get(\"/books\")\ndef titles(db: Db):\n    return list(db.scalars(select(Book.title)))\n\ndef make_client():\n    engine = create_engine(\"sqlite://\", poolclass=StaticPool,\n                           connect_args={\"check_same_thread\": False})\n    Base.metadata.create_all(engine)\n    factory = sessionmaker(engine)\n\n    def test_db():\n        with factory() as session:\n            yield session\n\n    app.dependency_overrides[get_db] = test_db\n    return TestClient(app)\n\nfirst = make_client()\nfirst.post(\"/books\", params={\"title\": \"Дюна\"})\nprint(first.get(\"/books\").json())              # ['Дюна']\nsecond = make_client()\nprint(second.get(\"/books\").json())             # []\n```\nДве настройки здесь обязательны:\n- `StaticPool` держит одно соединение на всех. Без него другой поток получит **свою** пустую базу в памяти, и вы увидите «no such table»;\n- `check_same_thread=False` разрешает SQLite работать из разных потоков. Обработчики `def` выполняются в пуле потоков.\n\nВторой тест получил пустую базу, хотя первый вызывал `commit`.\n\n### Когда SQLite мало\nSQLite не всегда ведёт себя как PostgreSQL: иначе сравнивает типы, не знает части функций, по умолчанию не проверяет внешние ключи. Поэтому серьёзные проекты запускают тесты на такой же базе, как на сервере. Создавать таблицы для каждого теста там долго, и делают так: таблицы создают один раз, каждый тест работает внутри транзакции, а в конце её откатывают. База снова чистая, и это быстро.\n\nХотя бы раз за прогон проверьте и миграции: пусть тестовую базу создаст `alembic upgrade head`, а не `create_all`. Так вы заметите забытую миграцию.\n\n## Асинхронные тесты\n`TestClient` подходит и для обработчиков `async def`: он сам запускает цикл событий. Но если в самом тесте нужен `await` — например, чтобы заглянуть в базу через асинхронную сессию, — тест тоже становится асинхронным. Тогда берём знакомый `httpx.AsyncClient` и плагин `pytest-asyncio`:\n```python\nimport httpx\nimport pytest\nimport pytest_asyncio\nfrom main import app\n\n@pytest_asyncio.fixture\nasync def client():\n    async with app.router.lifespan_context(app):\n        transport = httpx.ASGITransport(app=app)\n        async with httpx.AsyncClient(transport=transport, base_url=\"http://test\") as async_client:\n            yield async_client\n\n@pytest.mark.asyncio\nasync def test_create(client):\n    response = await client.post(\"/notes\", json={\"text\": \"хлеб\"})\n    assert response.status_code == 201\n```\nЗдесь три частые ловушки:\n- `ASGITransport` **не запускает** lifespan. Мы делаем это сами через `lifespan_context`;\n- асинхронной фикстуре нужен декоратор `pytest_asyncio.fixture`, а не обычный;\n- без `await` в переменной окажется корутина, а не ответ, и у неё нет `status_code`.\n\nАсинхронный тест может и то, чего не может обычный: послать запросы одновременно. Проверим гонку за последний товар:\n```python\nimport asyncio\nimport httpx\nfrom fastapi import FastAPI, HTTPException\n\napp = FastAPI()\nstock = {\"left\": 1}\nlock = asyncio.Lock()\n\n@app.post(\"/buy\")\nasync def buy():\n    async with lock:\n        if stock[\"left\"] == 0:\n            raise HTTPException(409, \"Товар закончился\")\n        await asyncio.sleep(0.01)             # как будто идёт запрос к базе\n        stock[\"left\"] -= 1\n    return {\"ok\": True}\n\nasync def test_last_item():\n    transport = httpx.ASGITransport(app=app)\n    async with httpx.AsyncClient(transport=transport, base_url=\"http://test\") as client:\n        answers = await asyncio.gather(*[client.post(\"/buy\") for _ in range(5)])\n    print(sorted(a.status_code for a in answers), stock[\"left\"])\n\nasyncio.run(test_last_item())                 # [200, 409, 409, 409, 409] 0\n```\nУберите замок — и все пять покупателей получат `200`, а остаток станет −4. Последовательный тест такую ошибку не найдёт.\n\n## Проверка схемы\nОписание OpenAPI — это договор с клиентами. Его тоже можно проверять, причём сразу для **всех** адресов. Например, что никто не забыл про вход:\n```python\nfrom fastapi import Depends, FastAPI\nfrom fastapi.security import OAuth2PasswordBearer\nfrom pydantic import BaseModel\n\noauth2 = OAuth2PasswordBearer(tokenUrl=\"/login\")\napp = FastAPI()\n\nclass UserOut(BaseModel):\n    id: int\n    name: str\n\n@app.post(\"/login\")\ndef login():\n    return {}\n\n@app.get(\"/users/{user_id}\", dependencies=[Depends(oauth2)])\ndef read(user_id: int) -> UserOut:\n    return UserOut(id=user_id, name=\"Оля\")\n\n@app.delete(\"/users/{user_id}\")\ndef delete(user_id: int):\n    return {}\n\npublic = {(\"post\", \"/login\")}\nschema = app.openapi()\nfor path, methods in schema[\"paths\"].items():\n    for method, operation in methods.items():\n        if \"security\" not in operation and (method, path) not in public:\n            print(\"без защиты:\", method, path)\nprint(sorted(schema[\"components\"][\"schemas\"][\"UserOut\"][\"properties\"]))\n# без защиты: delete /users/{user_id}\n# ['id', 'name']\n```\nМетод `app.openapi()` возвращает тот же словарь, что и адрес `/openapi.json`. Ключ `security` появляется у операций, где есть зависимость из `fastapi.security`. Новый адрес без защиты попадёт в список сам, даже если автор забыл написать тест.\n\nДругой приём — **снимок**. Схему сохраняют в файл в репозитории, тест сравнивает с ней текущую. Изменили API — тест упал, вы смотрите разницу и либо исправляете ошибку, либо обновляете файл. Случайно пропавшее поле так не проскочит.\n\nЕсть и готовый инструмент: программа `schemathesis` читает OpenAPI, сама придумывает сотни запросов и ищет ответы `500` и тела, не похожие на описание. Идея та же, что у знакомой вам Hypothesis.\n\n## Типичные ошибки\n- Создают `TestClient(app)` без `with` и получают ошибку, что в `app.state` ничего нет.\n- Забывают очистить `dependency_overrides`: тесты проходят поодиночке и падают вместе.\n- Сравнивают код ответа и не смотрят на тело. Ответ `200` с чужими данными — тоже поломка.\n- Подменяют всё подряд и проверяют уже не приложение, а свои замены.\n- Пишут в тесте `time.sleep` вместо подмены времени.\n\n## Итоги\n- `TestClient` отправляет запросы без сервера, `with` включает lifespan.\n- `dependency_overrides` заменяет вход, базу и внешние сервисы; после теста его очищают.\n- Каждый тест получает чистую базу: новую SQLite в памяти или откат транзакции.\n- Если в тесте нужен `await`, берут `httpx.AsyncClient` с `ASGITransport`.\n- Одна проверка схемы охраняет сразу все адреса.",
  "tasks": [
   {
    "q": "Составьте отчёт о проверке кодов ответа. Для каждого теста известны ожидаемый и полученный код.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Далее n строк «имя ожидаемый полученный»: имя без пробелов и два целых кода от 100 до 599.\n\nВыходные данные:\nДля каждого теста, где коды разные, строка «FAIL имя: ждали A, пришёл B» в порядке ввода. В конце строка «пройдено P из N».",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\npassed = 0\nfor _ in range(n):\n    name, expected, actual = input().split()\n    if expected == actual:\n        passed += 1\n    else:\n        print(f\"FAIL {name}: ждали {expected}, пришёл {actual}\")\nprint(f\"пройдено {passed} из {n}\")",
    "method": "Тест сравнивает ожидание с действительностью и молчит, если всё хорошо. Печатают только то, что требует внимания: в отчёте на сотню тестов так сразу видны поломки. Коды здесь достаточно сравнить как строки.",
    "tests": [
     {
      "input": "3\ncreate 201 201\nunknown 404 500\nbad_body 422 422",
      "expected": "FAIL unknown: ждали 404, пришёл 500\nпройдено 2 из 3"
     },
     {
      "input": "1\nhealth 200 200",
      "expected": "пройдено 1 из 1"
     },
     {
      "input": "2\nno_token 401 200\nguest 403 200",
      "expected": "FAIL no_token: ждали 401, пришёл 200\nFAIL guest: ждали 403, пришёл 200\nпройдено 0 из 2"
     }
    ]
   },
   {
    "q": "Составьте граничные проверки для целого поля с ограничениями ge и le. Нужны четыре значения: на единицу меньше нижней границы, нижняя граница, верхняя граница, на единицу больше верхней.\n\nВходные данные:\nОдна строка — имя поля и два целых числа через пробел: low и high (от −1000000 до 1000000, low не больше high).\n\nВыходные данные:\nСтроки вида «{\"имя\": значение} -> код», где тело записано как JSON. Код 201, если значение допустимо, иначе 422. Порядок значений — как в условии. Если границы совпали, одинаковое значение выводится один раз.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nfield, low, high = input().split()\nlow, high = int(low), int(high)\nvalues = [low - 1, low, high, high + 1]\nfor value in dict.fromkeys(values):\n    code = 201 if low <= value <= high else 422\n    print(json.dumps({field: value}, ensure_ascii=False), \"->\", code)",
    "method": "Ошибки живут на границах: вместо «не больше» написали «меньше». Поэтому проверяют не случайные числа, а соседей границы с обеих сторон. dict.fromkeys убирает повторы и сохраняет порядок. Такую таблицу удобно отдать в parametrize.",
    "tests": [
     {
      "input": "price 1 100",
      "expected": "{\"price\": 0} -> 422\n{\"price\": 1} -> 201\n{\"price\": 100} -> 201\n{\"price\": 101} -> 422"
     },
     {
      "input": "count 5 5",
      "expected": "{\"count\": 4} -> 422\n{\"count\": 5} -> 201\n{\"count\": 6} -> 422"
     },
     {
      "input": "shift -3 0",
      "expected": "{\"shift\": -4} -> 422\n{\"shift\": -3} -> 201\n{\"shift\": 0} -> 201\n{\"shift\": 1} -> 422"
     }
    ]
   },
   {
    "q": "Смоделируйте app.dependency_overrides. Есть зависимости и их настоящие значения, тесты их подменяют, а потом очищают подмены.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Далее n строк «имя значение» — настоящие зависимости. Затем целое число m (от 1 до 100) и m команд:\n«override имя значение» — подменить;\n«clear» — убрать все подмены;\n«call имя» — вызвать обработчик, которому нужна эта зависимость.\nИмена и значения — слова без пробелов, имена в командах всегда известны.\n\nВыходные данные:\nДля каждой команды call строка со значением, которое получит обработчик. В конце строка «забыли очистить: имена» по алфавиту через пробел, если подмены остались, иначе «подмен нет».",
    "lang": "python",
    "starter": "",
    "solution": "real = dict(input().split() for _ in range(int(input())))\noverrides = {}\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"override\":\n        overrides[args[0]] = args[1]\n    elif command == \"clear\":\n        overrides.clear()\n    else:\n        print(overrides.get(args[0], real[args[0]]))\nif overrides:\n    print(\"забыли очистить:\", *sorted(overrides))\nelse:\n    print(\"подмен нет\")",
    "method": "Настоящие зависимости не меняются, подмены лежат в отдельном словаре. Значение ищут сначала там, потом среди настоящих. Поэтому clear возвращает всё как было. Последняя строка ловит самую частую ошибку: подмена пережила свой тест.",
    "tests": [
     {
      "input": "2\nget_user oauth\nget_db postgres\n5\ncall get_user\noverride get_user fake\ncall get_user\ncall get_db\nclear",
      "expected": "oauth\nfake\npostgres\nподмен нет"
     },
     {
      "input": "1\nget_clock real\n3\noverride get_clock noon\noverride get_clock night\ncall get_clock",
      "expected": "night\nзабыли очистить: get_clock"
     },
     {
      "input": "3\na 1\nb 2\nc 3\n4\noverride c 30\noverride a 10\ncall b\ncall c",
      "expected": "2\n30\nзабыли очистить: a c"
     }
    ]
   },
   {
    "q": "Разберите ответ 422 и покажите ошибки коротко. Тест должен сравнивать место и вид ошибки, а не её текст.\n\nВходные данные:\nОдна строка — тело ответа в JSON. В нём ключ detail со списком ошибок. У каждой есть loc (список строк и чисел, не меньше одного элемента), type и msg.\n\nВыходные данные:\nДля каждой ошибки строка «место: type», где место — части loc через точку. Строки идут по алфавиту. Если список пустой, выведите «ошибок нет».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nerrors = json.loads(input())[\"detail\"]\nlines = sorted(f\"{'.'.join(map(str, error['loc']))}: {error['type']}\" for error in errors)\nprint(\"\\n\".join(lines) or \"ошибок нет\")",
    "method": "В loc бывают числа — номера элементов списка, поэтому перед join всё превращаем в строки. Сортировка нужна, чтобы тест не зависел от порядка ошибок. Поле msg мы не трогаем: его текст меняется вместе с версией Pydantic.",
    "tests": [
     {
      "input": "{\"detail\": [{\"type\": \"string_too_short\", \"loc\": [\"body\", \"text\"], \"msg\": \"String should have at least 1 character\"}, {\"type\": \"missing\", \"loc\": [\"body\", \"author\"], \"msg\": \"Field required\"}]}",
      "expected": "body.author: missing\nbody.text: string_too_short"
     },
     {
      "input": "{\"detail\": [{\"type\": \"int_parsing\", \"loc\": [\"body\", \"items\", 2, \"count\"], \"msg\": \"Input should be a valid integer\"}]}",
      "expected": "body.items.2.count: int_parsing"
     },
     {
      "input": "{\"detail\": []}",
      "expected": "ошибок нет"
     }
    ]
   },
   {
    "q": "Изолируйте тесты с помощью отката транзакции. Таблица notes(text) в SQLite создаётся один раз. Каждый тест добавляет записи и сверяет их количество, а после него изменения надо откатить.\n\nВходные данные:\nВ первой строке целое число n — количество тестов (от 1 до 50). Далее n строк «имя ожидание слова»: имя теста, ожидаемое число записей (целое, от 0 до 100) и от нуля до 20 слов через пробел, которые тест добавляет в таблицу.\n\nВыходные данные:\nДля каждого теста строка «имя: ok» или «имя: ждали A, в базе B». В конце строка «после тестов записей: 0» с настоящим числом строк в таблице.",
    "lang": "python",
    "starter": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE notes (text TEXT)\")\ndb.commit()",
    "solution": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE notes (text TEXT)\")\ndb.commit()\n\ndef count():\n    return db.execute(\"SELECT COUNT(*) FROM notes\").fetchone()[0]\n\nfor _ in range(int(input())):\n    name, expected, *words = input().split()\n    db.executemany(\"INSERT INTO notes VALUES (?)\", [(word,) for word in words])\n    found = count()\n    print(f\"{name}: ok\" if found == int(expected) else f\"{name}: ждали {expected}, в базе {found}\")\n    db.rollback()\nprint(\"после тестов записей:\", count())",
    "method": "sqlite3 сам открывает транзакцию перед первой вставкой. Пока нет commit, внутри соединения записи видны, а rollback убирает их все разом. Без него второй тест увидел бы записи первого, и результат зависел бы от порядка запуска.",
    "tests": [
     {
      "input": "3\none 1 milk\ntwo 2 tea coffee\nempty 0",
      "expected": "one: ok\ntwo: ok\nempty: ok\nпосле тестов записей: 0"
     },
     {
      "input": "1\nwrong 3 a b",
      "expected": "wrong: ждали 3, в базе 2\nпосле тестов записей: 0"
     },
     {
      "input": "2\nfirst 2 x x\nsecond 2 x",
      "expected": "first: ok\nsecond: ждали 2, в базе 1\nпосле тестов записей: 0"
     }
    ]
   },
   {
    "q": "Запустите асинхронные проверки одновременно и соберите отчёт. Функция call уже написана: она отвечает кодом, падает или «зависает». Проверка, которая не уложилась в 0,1 секунды, считается зависшей.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 30). Далее n строк «имя поведение», где поведение — код ответа (целое от 200 до 599), слово error или слово hang.\n\nВыходные данные:\nДля каждой проверки в порядке ввода строка: «имя: код N», «имя: ошибка ValueError» или «имя: зависла». В конце строка «успешных: k» — сколько проверок вернули код меньше 400.",
    "lang": "python",
    "starter": "import asyncio\n\nasync def call(behavior):\n    if behavior == \"hang\":\n        await asyncio.sleep(60)\n    await asyncio.sleep(0)\n    if behavior == \"error\":\n        raise ValueError(\"сбой\")\n    return int(behavior)",
    "solution": "import asyncio\n\nasync def call(behavior):\n    if behavior == \"hang\":\n        await asyncio.sleep(60)\n    await asyncio.sleep(0)\n    if behavior == \"error\":\n        raise ValueError(\"сбой\")\n    return int(behavior)\n\nasync def main():\n    checks = [input().split() for _ in range(int(input()))]\n    tasks = [asyncio.wait_for(call(behavior), 0.1) for _, behavior in checks]\n    results = await asyncio.gather(*tasks, return_exceptions=True)\n    good = 0\n    for (name, _), result in zip(checks, results):\n        if isinstance(result, TimeoutError):\n            print(f\"{name}: зависла\")\n        elif isinstance(result, Exception):\n            print(f\"{name}: ошибка {type(result).__name__}\")\n        else:\n            print(f\"{name}: код {result}\")\n            good += result < 400\n    print(\"успешных:\", good)\n\nasyncio.run(main())",
    "method": "wait_for ограничивает каждую проверку, а gather запускает их вместе, поэтому десять зависших займут 0,1 секунды, а не секунду. С return_exceptions ошибка одной не отменяет остальные. TimeoutError проверяем раньше общего Exception: он тоже исключение.",
    "tests": [
     {
      "input": "4\nlist 200\ncreate 201\npay hang\nreport error",
      "expected": "list: код 200\ncreate: код 201\npay: зависла\nreport: ошибка ValueError\nуспешных: 2"
     },
     {
      "input": "1\nmissing 404",
      "expected": "missing: код 404\nуспешных: 0"
     },
     {
      "input": "3\na hang\nb hang\nc 204",
      "expected": "a: зависла\nb: зависла\nc: код 204\nуспешных: 1"
     }
    ]
   },
   {
    "q": "Найдите в описании OpenAPI операции без защиты. Операция защищена, если в ней есть непустой список security.\n\nВходные данные:\nДве строки. Первая — JSON с ключом paths: адрес → метод → операция. Вторая — открытые операции через запятую в виде «метод адрес», например «post /login,get /health». Если открытых нет, в строке стоит «-».\n\nВыходные данные:\nКаждая забытая операция на своей строке: «МЕТОД адрес», метод большими буквами. Порядок — как в описании. Если всё в порядке, выведите «все операции защищены».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\npaths = json.loads(input())[\"paths\"]\npublic = set(input().split(\",\"))\nfound = [\n    f\"{method.upper()} {path}\"\n    for path, methods in paths.items()\n    for method, operation in methods.items()\n    if not operation.get(\"security\") and f\"{method} {path}\" not in public\n]\nprint(\"\\n\".join(found) or \"все операции защищены\")",
    "method": "Тест идёт не от списка адресов, который надо помнить, а от самого приложения. Новый обработчик попадёт под проверку автоматически. Исключения перечислены явно, и каждое из них видно при просмотре кода.",
    "tests": [
     {
      "input": "{\"paths\": {\"/login\": {\"post\": {}}, \"/users\": {\"get\": {\"security\": [{\"oauth2\": []}]}, \"delete\": {}}}}\npost /login",
      "expected": "DELETE /users"
     },
     {
      "input": "{\"paths\": {\"/me\": {\"get\": {\"security\": [{\"oauth2\": []}]}}}}\n-",
      "expected": "все операции защищены"
     },
     {
      "input": "{\"paths\": {\"/a\": {\"get\": {\"security\": []}, \"put\": {}}, \"/health\": {\"get\": {}}}}\nget /health,post /login",
      "expected": "GET /a\nPUT /a"
     }
    ]
   },
   {
    "q": "Проверьте, не уходят ли наружу секретные поля. В описании OpenAPI схемы ссылаются друг на друга, и секрет может прятаться во вложенной.\n\nВходные данные:\nТри строки. Первая — JSON со схемами: имя → объект с ключом properties (поле → описание). Описание поля бывает обычным, со ссылкой {\"$ref\": \"#/components/schemas/Имя\"} или списком {\"type\": \"array\", \"items\": описание}. Вторая — имя схемы ответа. Третья — запрещённые поля через пробел.\n\nВыходные данные:\nПолные пути к запрещённым полям через точку, по одному на строке, по алфавиту. У поля-списка к имени добавляется «[]». Если таких нет, выведите «чисто». Схемы могут ссылаться по кругу: в схему, которая уже есть на текущем пути, второй раз заходить не нужно.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nschemas = json.loads(input())\nstart = input().strip()\nforbidden = set(input().split())\nfound = []\n\ndef walk(name, path, active):\n    if name in active:\n        return\n    for field, info in schemas[name][\"properties\"].items():\n        here = path + [field]\n        if field in forbidden:\n            found.append(\".\".join(here))\n        while info.get(\"type\") == \"array\":\n            info = info[\"items\"]\n            here = here[:-1] + [here[-1] + \"[]\"]\n        if \"$ref\" in info:\n            walk(info[\"$ref\"].split(\"/\")[-1], here, active | {name})\n\nwalk(start, [], set())\nprint(\"\\n\".join(sorted(found)) or \"чисто\")",
    "method": "Рекурсия повторяет устройство ответа: поле ведёт в схему, та — в свои поля. Множество active хранит схемы на текущем пути и останавливает круг. Мы передаём новое множество, а не меняем общее, поэтому одна схема может встретиться в двух разных ветках.",
    "tests": [
     {
      "input": "{\"Order\": {\"properties\": {\"id\": {\"type\": \"integer\"}, \"buyer\": {\"$ref\": \"#/components/schemas/User\"}}}, \"User\": {\"properties\": {\"name\": {\"type\": \"string\"}, \"password_hash\": {\"type\": \"string\"}}}}\nOrder\npassword_hash secret",
      "expected": "buyer.password_hash"
     },
     {
      "input": "{\"User\": {\"properties\": {\"name\": {\"type\": \"string\"}, \"friends\": {\"type\": \"array\", \"items\": {\"$ref\": \"#/components/schemas/User\"}}}}}\nUser\npassword",
      "expected": "чисто"
     },
     {
      "input": "{\"Team\": {\"properties\": {\"users\": {\"type\": \"array\", \"items\": {\"$ref\": \"#/components/schemas/User\"}}, \"owner\": {\"$ref\": \"#/components/schemas/User\"}}}, \"User\": {\"properties\": {\"token\": {\"type\": \"string\"}}}}\nTeam\ntoken",
      "expected": "owner.token\nusers[].token"
     }
    ]
   },
   {
    "q": "Напишите тест test_me для адреса GET /me. Вход надо подменить: зависимость get_current_user заменяется функцией, которая возвращает словарь {\"name\": \"Тест\"}. Обработчик отдаёт имя пользователя, то есть в ответе ожидается код 200 и JSON {\"name\": \"Тест\"}.\n\nЧто нужно написать:\nКод на Python. Приложение app и функцию get_current_user импортируйте из модуля main. Создайте TestClient, поставьте подмену, отправьте запрос, проверьте код и тело через assert. После проверки подмену уберите.",
    "lang": "text",
    "starter": "",
    "solution": "from fastapi.testclient import TestClient\nfrom main import app, get_current_user\n\nclient = TestClient(app)\n\ndef test_me():\n    app.dependency_overrides[get_current_user] = lambda: {\"name\": \"Тест\"}\n    try:\n        response = client.get(\"/me\")\n        assert response.status_code == 200\n        assert response.json() == {\"name\": \"Тест\"}\n    finally:\n        app.dependency_overrides.clear()",
    "method": "Ключ словаря подмен — сама функция, без кавычек и скобок. Блок finally сработает и при упавшем assert, так что подмена не испортит соседние тесты. В большом наборе тестов то же делает фикстура с yield.",
    "tests": [
     {
      "check": "/from\\s+(fastapi|starlette)\\.testclient\\s+import\\s+TestClient/.test(code) && /from\\s+main\\s+import[^\\n]*(\\([^)]*)?\\bapp\\b/.test(code) && /from\\s+main\\s+import[^\\n]*(\\([^)]*)?\\bget_current_user\\b/.test(code)",
      "label": "Импортированы TestClient, app и get_current_user"
     },
     {
      "check": "/app\\.dependency_overrides\\[\\s*get_current_user\\s*\\]\\s*=(?!=)|app\\.dependency_overrides\\s*(\\.update\\(|=)\\s*\\{\\s*get_current_user\\s*:/.test(code) && /dependency_overrides\\.(clear\\(\\s*\\)|pop\\(\\s*get_current_user\\b)|dependency_overrides\\s*=\\s*\\{\\s*\\}|del\\s+app\\.dependency_overrides\\[/.test(code)",
      "label": "Зависимость подменена самой функцией и потом возвращена"
     },
     {
      "check": "/def\\s+test_me\\s*\\(/.test(code) && /\\.get\\(\\s*(url\\s*=\\s*)?[\"']\\/me[\"']/.test(code) && /assert\\s+(\\w+\\.status_code\\s*==\\s*200|200\\s*==\\s*\\w+\\.status_code)/.test(code) && /assert\\s+[^\\n]*(\\.json\\(\\s*\\)|==)[^\\n]*[\"']Тест[\"']/.test(code)",
      "label": "Тест test_me шлёт GET /me и сверяет код и тело"
     }
    ]
   },
   {
    "q": "Покройте тестами API, который вы писали в уроке о CRUD.\n\nЧто сделать:\nСоздайте conftest.py с фикстурой client, которая даёт новую SQLite в памяти через подмену get_db (или чистый словарь, если базы ещё нет). Напишите тесты на создание, чтение, изменение, удаление, ответы 404 и 422, пагинацию. Таблицу плохих тел сделайте через parametrize. Добавьте тест схемы: у каждой операции есть summary или описание. Запустите pytest -q --cov, а потом нарочно испортите один обработчик.\n\nРезультат:\nВсе тесты проходят в любом порядке и по одному. Покрытие файла с роутером не меньше 90 %. После намеренной поломки падает хотя бы один тест, и по его имени понятно, что сломано.",
    "lang": "python",
    "starter": "",
    "solution": "import pytest\nfrom fastapi.testclient import TestClient\nfrom sqlalchemy import StaticPool, create_engine\nfrom sqlalchemy.orm import sessionmaker\nfrom main import Base, app, get_db\n\n@pytest.fixture\ndef client():\n    engine = create_engine(\"sqlite://\", poolclass=StaticPool,\n                           connect_args={\"check_same_thread\": False})\n    Base.metadata.create_all(engine)\n    factory = sessionmaker(engine)\n\n    def test_db():\n        with factory() as session:\n            yield session\n\n    app.dependency_overrides[get_db] = test_db\n    with TestClient(app) as test_client:\n        yield test_client\n    app.dependency_overrides.clear()",
    "method": "Фикстура из conftest.py видна всем тестам папки без импорта. Новый движок на каждый тест даёт независимость, а clear после yield убирает подмену. Намеренная поломка — проверка самих тестов: если они молчат, пользы от них нет.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "Зачем писать with TestClient(app) as client, а не просто client = TestClient(app)?",
    "o": [
     "Чтобы сработали старт и остановка из lifespan",
     "Чтобы запросы отправлялись быстрее и параллельно",
     "Чтобы приложение открыло настоящий сетевой порт",
     "Чтобы база данных очищалась после каждого запроса"
    ],
    "a": 0,
    "e": "Без with код lifespan не выполнится, и объектов из app.state не будет."
   },
   {
    "q": "Что служит ключом в app.dependency_overrides?",
    "o": [
     "Сама функция-зависимость без скобок",
     "Строка с именем функции-зависимости",
     "Результат вызова функции-зависимости",
     "Адрес обработчика, где она используется"
    ],
    "a": 0,
    "e": "Пишут app.dependency_overrides[get_user] = замена. FastAPI ищет подмену по объекту функции."
   },
   {
    "q": "Тесты проходят по одному, но падают при общем запуске. С чего начать поиск?",
    "o": [
     "С увеличения времени ожидания в каждом тесте",
     "С перехода всех тестов на асинхронный клиент",
     "С установки другой версии библиотеки pytest",
     "С общего состояния: неочищенных подмен и базы"
    ],
    "a": 3,
    "e": "Один тест оставил след и повлиял на другой. Чаще всего это dependency_overrides, общая база или cookies клиента."
   },
   {
    "q": "Зачем для SQLite в памяти указывают StaticPool?",
    "o": [
     "Чтобы база сохранялась в файл между тестами",
     "Чтобы SQLite начала проверять внешние ключи",
     "Чтобы все потоки видели одну и ту же базу",
     "Чтобы запросы к базе выполнялись в транзакции"
    ],
    "a": 2,
    "e": "У каждого нового соединения с памятью своя пустая база. StaticPool держит одно соединение на всех."
   },
   {
    "q": "Когда асинхронный тест действительно нужен?",
    "o": [
     "Когда обработчик объявлен через async def",
     "Когда в самом тесте есть await, например к базе",
     "Когда в приложении больше десяти адресов",
     "Когда проверяют ответы с кодом 422"
    ],
    "a": 1,
    "e": "TestClient справляется и с async def. Свой await в тесте или одновременные запросы требуют AsyncClient."
   },
   {
    "q": "Что делает ASGITransport с lifespan приложения?",
    "o": [
     "Ничего: lifespan нужно запускать отдельно",
     "Запускает его один раз перед первым запросом",
     "Запускает его заново перед каждым запросом",
     "Запускает только часть после yield"
    ],
    "a": 0,
    "e": "Транспорт передаёт приложению лишь запросы. Поэтому в фикстуре используют app.router.lifespan_context(app)."
   },
   {
    "q": "Что надёжнее сверять в ответе 422?",
    "o": [
     "Место ошибки loc и её вид type",
     "Полный текст сообщения msg",
     "Длину тела ответа в байтах",
     "Порядок заголовков ответа"
    ],
    "a": 0,
    "e": "Тексты меняются с версиями Pydantic, а место и вид ошибки — часть договора."
   },
   {
    "q": "Обработчик упал с ZeroDivisionError. Что по умолчанию сделает TestClient?",
    "o": [
     "Поднимет эту ошибку прямо в тесте",
     "Вернёт ответ с кодом 500 и пустым телом",
     "Повторит запрос ещё один раз",
     "Вернёт ответ с кодом 422 и описанием"
    ],
    "a": 0,
    "e": "Так видно место падения. Ответ 500 увидит клиент с raise_server_exceptions=False."
   },
   {
    "q": "Чем полезен тест, который обходит app.openapi()[\"paths\"]?",
    "o": [
     "Он измеряет скорость каждого обработчика",
     "Он заменяет тесты обычного пути и ошибок",
     "Он создаёт недостающие обработчики сам",
     "Он проверяет и те адреса, что добавят позже"
    ],
    "a": 3,
    "e": "Новый адрес попадает под правило автоматически, никто не должен помнить о нём."
   },
   {
    "q": "Почему не стоит подменять вход во всех тестах?",
    "o": [
     "Тогда настоящую проверку токена никто не проверит",
     "Подмена зависимостей работает очень медленно",
     "FastAPI разрешает не больше десяти подмен",
     "Подмена остаётся в коде рабочего сервера"
    ],
    "a": 0,
    "e": "Несколько тестов должны пройти весь путь: верный токен, просроченный, чужой и его отсутствие."
   }
  ]
 }
]);
