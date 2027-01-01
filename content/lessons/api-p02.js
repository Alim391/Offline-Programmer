addLessons("api", [
 {
  "id": "ap-2-1",
  "body": "## Почему список нельзя отдать целиком\nПока в лавке десять товаров, `GET /products` возвращает их все. А если их полмиллиона? База будет читать таблицу минуту, ответ займёт сотни мегабайтов, телефон покупателя зависнет. Поэтому у любого списка в API есть четыре инструмента:\n- **пагинация** — отдавать частями;\n- **фильтры** — отдавать только подходящее;\n- **сортировка** — отдавать в нужном порядке;\n- **поиск** — находить по словам.\n\nВсе они живут в параметрах запроса, а адрес остаётся прежним:\n```text\nGET /products?color=green&price_max=500&sort=-price&page=2&per_page=20\n```\nДальше мы разберём каждый. Порядок работы на сервере всегда такой: **отфильтровать, отсортировать, отрезать страницу**. Если сначала отрезать, а потом фильтровать, на страницах окажется разное число товаров, а часть потеряется.\n\n## Пагинация\n**Пагинация** — выдача списка по частям. Правило для сервера: ограничение есть **всегда**, даже если клиент о нём не попросил. Обычно по умолчанию отдают 20 штук, а больше 100 не разрешают. Иначе кто-нибудь пришлёт `per_page=1000000`.\n\nНа слишком большое число можно ответить ошибкой 422 или молча взять максимум. Оба способа встречаются. Выберите один и напишите о нём в документации.\n\nКлиенту нужно понять, есть ли что-то ещё. Поэтому рядом со списком отдают сведения о страницах:\n```json\n{\n  \"items\": [{\"id\": 21, \"name\": \"Улун\"}],\n  \"page\": 2,\n  \"per_page\": 20,\n  \"total\": 41,\n  \"pages\": 3\n}\n```\nЧисло страниц — это деление с округлением вверх:\n```python\ndef page_count(total, per_page):\n    return (total + per_page - 1) // per_page\n\nprint(page_count(41, 20), page_count(40, 20), page_count(0, 20))      # 3 2 0\n```\nЕщё один способ сообщить о соседних страницах — заголовок `Link`. Так делает, например, GitHub:\n```text\nLink: </products?page=3>; rel=\"next\", </products?page=1>; rel=\"prev\"\n```\nКлиент просто идёт по ссылке с пометкой `next`, пока она есть. Собирать адрес самому не нужно.\n\n## Смещение и курсор\nЕсть два способа отрезать страницу.\n\n### Смещение (offset)\nБаза пропускает столько-то строк и берёт следующие. Для страницы номер `page` пропускаем `(page - 1) * per_page` строк:\n```python\nimport sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INT)\")\ndb.executemany(\"INSERT INTO products (name, price) VALUES (?, ?)\",\n               [(f\"Чай {i}\", 100 + i * 10) for i in range(1, 8)])\n\ndef page_of(page, per_page):\n    sql = \"SELECT id FROM products ORDER BY id LIMIT ? OFFSET ?\"\n    return [row[0] for row in db.execute(sql, (per_page, (page - 1) * per_page))]\n\nprint(page_of(1, 3), page_of(2, 3), page_of(3, 3))      # [1, 2, 3] [4, 5, 6] [7]\ndb.execute(\"DELETE FROM products WHERE id = 2\")\nprint(page_of(2, 3))                                    # [5, 6, 7]\n```\nСпособ простой, и можно прыгнуть сразу на страницу 15. Но есть два недостатка:\n- **Данные сдвигаются.** В примере после удаления товара 2 вторая страница начинается с 5. Клиент, который уже прочитал первую страницу, никогда не увидит товар 4. А если товар добавят в начало, один товар покажется дважды.\n- **Дальние страницы медленные.** Чтобы пропустить 500 000 строк, база сначала должна их пройти.\n\n### Курсор (cursor)\nВместо «пропусти сорок» клиент говорит «дай те, что идут **после** вот этого». Курсор — это отметка, где мы остановились. База сразу переходит к нужному месту по индексу, а удаления и добавления ничего не сдвигают.\n```python\nimport base64, json, sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE products (id INTEGER PRIMARY KEY, price INT)\")\ndb.executemany(\"INSERT INTO products VALUES (?, ?)\", [(1, 300), (2, 200), (3, 300), (4, 100), (5, 300)])\n\ndef encode(data):\n    return base64.urlsafe_b64encode(json.dumps(data).encode()).decode()\n\ndef decode(cursor):\n    return json.loads(base64.urlsafe_b64decode(cursor))\n\ndef page_after(cursor, limit):\n    price, number = decode(cursor) if cursor else (-1, 0)\n    sql = \"\"\"SELECT id, price FROM products WHERE (price, id) > (?, ?)\n             ORDER BY price, id LIMIT ?\"\"\"\n    rows = db.execute(sql, (price, number, limit + 1)).fetchall()\n    more = len(rows) > limit\n    rows = rows[:limit]\n    return rows, encode([rows[-1][1], rows[-1][0]]) if more else None\n\nrows, cursor = page_after(None, 2)\nprint(rows, cursor)             # [(4, 100), (2, 200)] WzIwMCwgMl0=\nrows, cursor = page_after(cursor, 2)\nprint(rows, decode(cursor))     # [(1, 300), (3, 300)] [300, 3]\nprint(page_after(cursor, 2))    # ([(5, 300)], None)\n```\nРазберём важные места:\n- **В курсоре и цена, и номер.** Цена 300 у трёх товаров. Если запомнить только цену, непонятно, какие из них уже показаны. Номер единственный, он и разрешает спор.\n- **Сравнение пары** `(price, id) > (?, ?)` читается так: цена больше или цена равна, а номер больше.\n- **Просим на одну строку больше**, чем нужно. Пришла лишняя — значит, есть следующая страница. Считать всю таблицу не пришлось.\n- **Курсор непрозрачный.** Base64 — это не шифр, а способ показать клиенту: «не разбирай, просто верни обратно». Тогда внутренний формат можно менять. Чужой курсор проверяют, как любой ввод: не раскодировался — ответ 400.\n\nМинусы курсора: нельзя прыгнуть на страницу 15 и неудобно показать «страница 3 из 40».\n\nЧто выбрать? Для таблицы в панели администратора подойдёт смещение. Для ленты новостей, чата, больших таблиц и выгрузки всех данных программой — курсор.\n\n## Фильтры\nПростой фильтр — это имя поля и значение: `?color=green&status=new`. Несколько разных фильтров соединяются через «и». Для остального договариваются об именах:\n- границы: `price_min=100&price_max=500`, `created_from=2027-01-01`;\n- одно из нескольких: `status=new,paid` или повтор `status=new&status=paid`;\n- да или нет: `in_stock=true`.\n\nЗначения передают в базу **параметрами** `?`, а не склеивают в строку запроса: иначе получится SQL-инъекция. Имена полей берут только из **белого списка**, который написали вы:\n```python\nfrom urllib.parse import parse_qsl\n\nRULES = {\n    \"color\": \"color = ?\",\n    \"price_min\": \"price >= ?\",\n    \"price_max\": \"price <= ?\",\n}\n\ndef build_where(query):\n    parts, values = [], []\n    for name, value in parse_qsl(query):\n        if name not in RULES:\n            raise ValueError(f\"неизвестный фильтр: {name}\")\n        parts.append(RULES[name])\n        values.append(value if name == \"color\" else int(value))\n    return \" AND \".join(parts) or \"1 = 1\", values\n\nprint(build_where(\"color=green&price_max=500\"))\n# ('color = ? AND price <= ?', ['green', 500])\ntry:\n    build_where(\"colour=green\")\nexcept ValueError as error:\n    print(error)                    # неизвестный фильтр: colour\n```\nНезнакомый фильтр лучше отклонить. Если его молча пропустить, клиент с опечаткой получит весь каталог и решит, что весь он зелёный.\n\n> На поля, по которым часто фильтруют и сортируют, нужен индекс в базе. Без него каждый запрос читает всю таблицу.\n\n## Сортировка\nЧасто договариваются так: `sort=-price,name`. Минус означает «по убыванию», поля идут через запятую по важности. Здесь: сначала дорогие, а при равной цене — по алфавиту.\n\nИмя колонки нельзя передать в базу параметром `?`, поэтому белый список обязателен. И всегда добавляйте в конец `id`: без него товары с одинаковой ценой могут менять порядок от запроса к запросу, и страницы «поплывут».\n```python\nALLOWED = {\"price\", \"name\", \"created_at\"}\n\ndef build_order(sort):\n    parts = []\n    for item in filter(None, sort.split(\",\")):\n        name = item.removeprefix(\"-\")\n        if name not in ALLOWED:\n            raise ValueError(f\"нельзя сортировать по {name}\")\n        parts.append(f\"{name} {'DESC' if item.startswith('-') else 'ASC'}\")\n    return \", \".join(parts + [\"id ASC\"])\n\nprint(build_order(\"-price,name\"))      # price DESC, name ASC, id ASC\nprint(build_order(\"\"))                 # id ASC\n```\nВ Python сортировка **устойчивая**: равные элементы сохраняют порядок. Поэтому несколько ключей сортируют по очереди, начиная с **последнего**:\n```python\nrows = [(\"Улун\", 300), (\"Ассам\", 300), (\"Мята\", 500)]\nrows.sort(key=lambda row: row[0])                  # сначала имя\nrows.sort(key=lambda row: row[1], reverse=True)    # потом цена\nprint(rows)      # [('Мята', 500), ('Ассам', 300), ('Улун', 300)]\n```\n\n## Поиск\nПоиск отличается от фильтра: пользователь пишет слова, а сервер находит похожее. Обычно параметр называют `q`: `GET /products?q=зелёный чай`.\n\nСамый простой вариант — `LIKE '%слово%'` в базе. Помните о трёх вещах:\n- знаки `%` и `_` в `LIKE` особые. Если их ввёл пользователь, поставьте перед ними защитный знак и допишите `ESCAPE`;\n- регистр: в SQLite `LIKE` не различает регистр только у латинских букв. Русские «Чай» и «чай» для него разные;\n- буквы «ё» и «е» пользователи пишут как придётся.\n\nПоэтому рядом хранят подготовленную колонку и точно так же готовят слова запроса:\n```python\nimport sqlite3\n\ndef normalize(text):\n    return text.casefold().replace(\"ё\", \"е\")\n\ndef like(word):\n    for char in \"\\\\%_\":\n        word = word.replace(char, \"\\\\\" + char)\n    return f\"%{word}%\"\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE products (name TEXT, search TEXT)\")\nfor name in [\"Чай Зелёный\", \"Скидка 50% на чай\", \"Кофе 500 г\"]:\n    db.execute(\"INSERT INTO products VALUES (?, ?)\", (name, normalize(name)))\n\ndef search(q):\n    words = normalize(q).split()\n    where = \" AND \".join([r\"search LIKE ? ESCAPE '\\'\"] * len(words)) or \"1 = 1\"\n    return [row[0] for row in db.execute(f\"SELECT name FROM products WHERE {where}\", [like(w) for w in words])]\n\nprint(search(\"зеленый ЧАЙ\"))      # ['Чай Зелёный']\nprint(search(\"50%\"))              # ['Скидка 50% на чай']\n```\nЗдесь каждое слово ищется отдельно, поэтому порядок слов не важен. Для больших каталогов берут полнотекстовый поиск PostgreSQL или отдельные системы вроде Elasticsearch: они понимают формы слов и опечатки.\n\n## Выбор полей\nТелефону для списка нужны название и цена, а сервер шлёт описание на три экрана. Параметр `fields` позволяет попросить нужное: `GET /products?fields=id,name,price`.\n```python\nFIELDS = [\"id\", \"name\", \"price\", \"description\"]\n\ndef select(product, fields):\n    names = fields.split(\",\") if fields else FIELDS\n    unknown = set(names) - set(FIELDS)\n    if unknown:\n        raise ValueError(f\"нет полей: {', '.join(sorted(unknown))}\")\n    return {name: product[name] for name in names}\n\ntea = {\"id\": 1, \"name\": \"Улун\", \"price\": 450, \"description\": \"…\", \"cost\": 120}\nprint(select(tea, \"id,name\"))      # {'id': 1, 'name': 'Улун'}\ntry:\n    select(tea, \"name,cost\")\nexcept ValueError as error:\n    print(error)                   # нет полей: cost\n```\nЗакупочная цена `cost` не входит в белый список, поэтому её не выпросить. Похожий параметр `include=reviews` просит **добавить** связанные данные и избавляет от лишнего запроса.\n\nЗапросы с русскими буквами и пробелами удобно отправлять так: флаг `-G` велит curl дописать данные в адрес, а `--data-urlencode` кодирует их.\n```bash\ncurl -G http://127.0.0.1:8000/products \\\n  --data-urlencode \"q=зелёный чай\" \\\n  -d \"sort=-price\" -d \"per_page=10\"\n```\n\n## Типичные ошибки\n- Нет верхнего предела у размера страницы.\n- Сортировка без `id` в конце: товары повторяются и пропадают.\n- Имя колонки из запроса подставлено прямо в SQL.\n- Незнакомый фильтр молча пропущен.\n- Голый список `[...]` вместо объекта: некуда положить `total` или курсор.\n- Клиент разбирает курсор или собирает его сам.\n\n## Итоги\n- Порядок: фильтр, сортировка, страница.\n- Смещение простое, но сдвигается и медленное вдали; курсор точный и быстрый.\n- Курсор хранит все поля сортировки и единственный `id`.\n- Имена фильтров, сортировки и полей — только из белого списка.\n- Для поиска текст и запрос готовят одинаково.",
  "tasks": [
   {
    "q": "Посчитайте сведения о странице списка.\n\nВходные данные:\nТри целых числа, каждое на своей строке: total — сколько всего товаров (от 0 до 1000000), page — номер страницы (от 1), per_page — размер страницы (от 1).\n\nВыходные данные:\nОдна строка «страниц A, на странице B, дальше C», где A — число страниц, B — сколько товаров на запрошенной странице (0, если страница за концом списка), C — «да» или «нет»: есть ли страница после неё. Размер страницы больше 100 заменяется на 100.",
    "lang": "python",
    "starter": "",
    "solution": "total = int(input())\npage = int(input())\nper_page = min(int(input()), 100)\npages = (total + per_page - 1) // per_page\nstart = (page - 1) * per_page\ncount = max(0, min(per_page, total - start))\nprint(f\"страниц {pages}, на странице {count}, дальше {'да' if page < pages else 'нет'}\")",
    "method": "Деление с округлением вверх делаем без дробей: прибавляем per_page − 1 и делим нацело. На последней странице товаров меньше, поэтому берём минимум, а max с нулём нужен для страниц за концом списка.",
    "tests": [
     {
      "input": "41\n3\n20",
      "expected": "страниц 3, на странице 1, дальше нет"
     },
     {
      "input": "250\n1\n1000",
      "expected": "страниц 3, на странице 100, дальше да"
     },
     {
      "input": "0\n1\n20",
      "expected": "страниц 0, на странице 0, дальше нет"
     }
    ]
   },
   {
    "q": "Найдите на сервере http://127.0.0.1:8000 в коллекции /products товары по словам «зелёный чай», сначала дорогие, по 10 штук на странице.\n\nЧто нужно написать:\nОдну команду curl с методом GET, которая передаёт в адресе параметры q (зелёный чай), sort (-price) и per_page (10). Русский текст с пробелом должен закодировать сам curl: нужны флаг -G и флаг, который кодирует данные.",
    "lang": "bash",
    "starter": "curl http://127.0.0.1:8000/products",
    "solution": "curl -G http://127.0.0.1:8000/products \\\n  --data-urlencode \"q=зелёный чай\" \\\n  -d \"sort=-price\" -d \"per_page=10\"",
    "method": "Без -G команда с данными превратилась бы в POST. Флаг --data-urlencode кодирует значение после знака «=», а простые параметры можно передать через -d. Кавычки нужны из-за пробела.",
    "tests": [
     {
      "check": "cmd(\"curl\", c => c.words.some(w => /^-[sSikLgv]*G$/.test(w) || w === \"--get\") && c.words.some(w => /^(http:\\/\\/)?127\\.0\\.0\\.1:8000\\/products(\\?[^ ]*)?$/.test(w)) && !/(^| )(-[a-zA-Z]*X|--request) ?(?! )(?!GET\\b)/.test(c.text))",
      "label": "Запрос GET с флагом -G на /products"
     },
     {
      "check": "cmd(\"curl\", c => c.words.some((w, i) => w === \"--data-urlencode\" && c.words[i + 1] === \"q=зелёный чай\"))",
      "label": "Поисковые слова кодирует curl"
     },
     {
      "check": "cmd(\"curl\", c => [\"sort=-price\", \"per_page=10\"].every(p => c.words.some(w => w.replace(/^-d/, \"\").replace(/^[^ ]*\\?/, \"\").split(\"&\").includes(p))))",
      "label": "Переданы сортировка и размер страницы"
     }
    ]
   },
   {
    "q": "Отфильтруйте список товаров по параметрам запроса.\n\nВходные данные:\nПервая строка — список объектов JSON с полями id (целое), color (строка) и price (целое). Вторая — параметры запроса (может быть слово none, если их нет). Возможны параметры: color — одно или несколько значений через запятую; price_min и price_max — целые числа, границы входят.\n\nВыходные данные:\nНомера подходящих товаров через пробел в исходном порядке или «пусто», если таких нет. Если встретился параметр с другим именем, выведите «422 имя» для первого такого и больше ничего.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom urllib.parse import parse_qsl\n\nCHECKS = {\n    \"color\": lambda item, value: item[\"color\"] in value.split(\",\"),\n    \"price_min\": lambda item, value: item[\"price\"] >= int(value),\n    \"price_max\": lambda item, value: item[\"price\"] <= int(value),\n}\nitems = json.loads(input())\ntext = input()\nfilters = [] if text == \"none\" else parse_qsl(text)\nunknown = [name for name, _ in filters if name not in CHECKS]\nif unknown:\n    print(422, unknown[0])\nelse:\n    found = [str(item[\"id\"]) for item in items\n             if all(CHECKS[name](item, value) for name, value in filters)]\n    print(\" \".join(found) or \"пусто\")",
    "method": "Словарь CHECKS — это и белый список, и сами правила. Функция all соединяет фильтры через «и», а значения одного фильтра через запятую работают как «или». Опечатка в имени сразу видна клиенту.",
    "tests": [
     {
      "input": "[{\"id\": 1, \"color\": \"green\", \"price\": 450}, {\"id\": 2, \"color\": \"black\", \"price\": 300}, {\"id\": 3, \"color\": \"white\", \"price\": 700}]\ncolor=green,black&price_min=400",
      "expected": "1"
     },
     {
      "input": "[{\"id\": 1, \"color\": \"green\", \"price\": 450}, {\"id\": 2, \"color\": \"black\", \"price\": 300}]\ncolour=green&price_max=300",
      "expected": "422 colour"
     },
     {
      "input": "[{\"id\": 4, \"color\": \"green\", \"price\": 100}, {\"id\": 2, \"color\": \"black\", \"price\": 300}, {\"id\": 9, \"color\": \"red\", \"price\": 301}]\nprice_max=300",
      "expected": "4 2"
     }
    ]
   },
   {
    "q": "Отсортируйте товары по правилу вида -price,name. Минус означает порядок по убыванию.\n\nВходные данные:\nПервая строка — правило: имена полей через запятую, перед именем может стоять «-». Разрешены price, name и rating. Вторая — целое число n (от 1 до 100). Далее n строк «id name price rating» через пробел: id и price целые, rating дробное, name без пробелов.\n\nВыходные данные:\nНомера товаров через пробел в нужном порядке. Если всё остальное равно, товары идут по возрастанию id. Если в правиле есть запрещённое поле, выведите «400 имя» для первого такого.",
    "lang": "python",
    "starter": "",
    "solution": "rules = input().split(\",\")\nrows = []\nfor _ in range(int(input())):\n    number, name, price, rating = input().split()\n    rows.append({\"id\": int(number), \"name\": name, \"price\": int(price), \"rating\": float(rating)})\nbad = [r.removeprefix(\"-\") for r in rules if r.removeprefix(\"-\") not in (\"price\", \"name\", \"rating\")]\nif bad:\n    print(400, bad[0])\nelse:\n    rows.sort(key=lambda row: row[\"id\"])\n    for rule in reversed(rules):\n        name = rule.removeprefix(\"-\")\n        rows.sort(key=lambda row: row[name], reverse=rule.startswith(\"-\"))\n    print(*(row[\"id\"] for row in rows))",
    "method": "Сортировка в Python устойчивая, поэтому идём от самого неважного ключа к самому важному: сначала id, потом поля с конца правила. Параметр reverse тоже сохраняет порядок равных элементов. Так строки сортируются по убыванию, хотя поставить перед ними минус нельзя.",
    "tests": [
     {
      "input": "-price,name\n4\n1 улун 300 4.5\n2 ассам 300 4.9\n3 мята 500 4.1\n4 ассам 300 4.0",
      "expected": "3 2 4 1"
     },
     {
      "input": "-rating\n3\n9 a 10 4.5\n2 b 20 4.5\n5 c 30 4.8",
      "expected": "5 2 9"
     },
     {
      "input": "name,-cost,secret\n1\n1 a 10 5",
      "expected": "400 cost"
     }
    ]
   },
   {
    "q": "Напишите запрос, который выдаёт следующую страницу списка по курсору. Товары показывают от дорогих к дешёвым, а при равной цене — по возрастанию id. Последним на прошлой странице был товар с ценой 300 и id 3. Выберите 2 следующих товара.\n\nТаблицы:\nproducts: id — номер товара, name — название, price — цена, целое число.\n\nВыходные данные:\nКолонки id и price в том же порядке показа: цена по убыванию, затем id по возрастанию. Не больше двух строк.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT id, price\nFROM products\nWHERE price < 300 OR (price = 300 AND id > 3)\nORDER BY price DESC, id ASC\nLIMIT 2;",
    "method": "Направления у полей разные, поэтому сравнить пару одним знаком нельзя, и условие расписано: цена уже меньше или цена та же, а номер больше. OFFSET здесь не нужен, поэтому удалённые и новые товары ничего не сдвигают.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER);\nINSERT INTO products VALUES (1, 'Улун', 300), (2, 'Ассам', 500), (3, 'Мята', 300), (4, 'Пуэр', 300), (5, 'Чабрец', 200), (6, 'Каркаде', 100);",
      "expected": "4|300\n5|200"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER);\nINSERT INTO products VALUES (10, 'А', 300), (7, 'Б', 300), (8, 'В', 300), (2, 'Г', 300);",
      "expected": "7|300\n8|300"
     },
     {
      "setup": "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER);\nINSERT INTO products VALUES (1, 'А', 900), (5, 'Б', 50);",
      "expected": "5|50"
     }
    ]
   },
   {
    "q": "Соберите заголовок Link для страницы списка.\n\nВходные данные:\nТри строки: полный адрес запроса с параметрами, среди которых может быть page (если его нет, это страница 1); целое число — всего страниц (от 1); путь, который надо показать в ссылках, например /products.\n\nВыходные данные:\nОдна строка: ссылки через запятую и пробел в порядке first, prev, next, last. Каждая вида «<путь?параметры>; rel=\"имя\"». Все параметры запроса, кроме page, сохраняются в исходном порядке, а page стоит последним. Ссылок prev и next нет, если таких страниц нет; first и last есть всегда.",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import parse_qsl, urlencode, urlsplit\n\nurl = input()\npages = int(input())\npath = input()\nquery = parse_qsl(urlsplit(url).query)\npage = int(dict(query).get(\"page\", 1))\nrest = [(name, value) for name, value in query if name != \"page\"]\ntargets = [(\"first\", 1)]\nif page > 1:\n    targets.append((\"prev\", page - 1))\nif page < pages:\n    targets.append((\"next\", page + 1))\ntargets.append((\"last\", pages))\nprint(\", \".join(\n    f'<{path}?{urlencode(rest + [(\"page\", number)])}>; rel=\"{name}\"'\n    for name, number in targets\n))",
    "method": "Фильтры и сортировку обязательно переносим в ссылки, иначе вторая страница окажется страницей другого списка. Параметры храним списком пар, а не словарём: так сохраняются повторы вроде status=new&status=paid.",
    "tests": [
     {
      "input": "http://localhost/products?color=green&page=2&sort=-price\n5\n/products",
      "expected": "</products?color=green&sort=-price&page=1>; rel=\"first\", </products?color=green&sort=-price&page=1>; rel=\"prev\", </products?color=green&sort=-price&page=3>; rel=\"next\", </products?color=green&sort=-price&page=5>; rel=\"last\""
     },
     {
      "input": "http://localhost/orders?status=new&status=paid\n2\n/orders",
      "expected": "</orders?status=new&status=paid&page=1>; rel=\"first\", </orders?status=new&status=paid&page=2>; rel=\"next\", </orders?status=new&status=paid&page=2>; rel=\"last\""
     },
     {
      "input": "http://localhost/tags?page=1\n1\n/tags",
      "expected": "</tags?page=1>; rel=\"first\", </tags?page=1>; rel=\"last\""
     }
    ]
   },
   {
    "q": "Напишите поиск по названиям. Регистр не важен, буквы «ё» и «е» считаются одинаковыми, порядок слов запроса не важен.\n\nВходные данные:\nПервая строка — поисковый запрос, одно или несколько слов через пробелы. Вторая — целое число n (от 1 до 100). Далее n строк — названия товаров.\n\nВыходные данные:\nНазвания в исходном виде, в которых каждое слово запроса встречается хотя бы как часть. Сначала те, которые начинаются с первого слова запроса, затем остальные; внутри групп порядок исходный. Если ничего не найдено, выведите «ничего не найдено».",
    "lang": "python",
    "starter": "",
    "solution": "def normalize(text):\n    return text.casefold().replace(\"ё\", \"е\")\n\nwords = normalize(input()).split()\nnames = [input() for _ in range(int(input()))]\nfound = [name for name in names if all(word in normalize(name) for word in words)]\nfound.sort(key=lambda name: not normalize(name).startswith(words[0]))\nprint(\"\\n\".join(found) or \"ничего не найдено\")",
    "method": "Одна и та же функция готовит и запрос, и названия, иначе они не совпадут. Ключ сортировки — логическое значение: False идёт раньше True, поэтому «начинается со слова» оказывается впереди. Устойчивость сортировки сохраняет порядок внутри групп.",
    "tests": [
     {
      "input": "зеленый ЧАЙ\n4\nЧай Зелёный\nЗелёный чай с мятой\nЧайник зелёный\nЧёрный чай",
      "expected": "Зелёный чай с мятой\nЧай Зелёный\nЧайник зелёный"
     },
     {
      "input": "50%\n3\nСкидка 50% на чай\nКофе 500 г\n50% какао",
      "expected": "50% какао\nСкидка 50% на чай"
     },
     {
      "input": "кофе\n2\nЧай\nКакао",
      "expected": "ничего не найдено"
     }
    ]
   },
   {
    "q": "Пройдите весь список по курсору, как это делает программа-клиент. Курсор — это base64 (вариант для адресов, urlsafe) от JSON-объекта вида {\"after\": 7}: следующая страница начинается с первого номера больше 7.\n\nВходные данные:\nПервая строка — номера товаров по возрастанию через пробел (от 1 до 100 чисел). Вторая — размер страницы, целое число от 1 до 50. Третья — начальный курсор или «-», если начинаем сначала.\n\nВыходные данные:\nЕсли курсор не удалось раскодировать или в нём нет целого поля after, выведите 400. Иначе по строке на страницу: номера через пробел, затем « | » и курсор следующей страницы (JSON внутри записан со стандартными разделителями) или «конец», если страниц больше нет. Если после курсора товаров нет, выведите одну строку «пусто | конец».",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport json\n\ndef encode(number):\n    return base64.urlsafe_b64encode(json.dumps({\"after\": number}).encode()).decode()\n\ndef decode(cursor):\n    data = json.loads(base64.urlsafe_b64decode(cursor))\n    if not isinstance(data, dict) or type(data.get(\"after\")) is not int:\n        raise ValueError(\"плохой курсор\")\n    return data[\"after\"]\n\nids = [int(x) for x in input().split()]\nsize = int(input())\ncursor = input()\ntry:\n    after = decode(cursor) if cursor != \"-\" else ids[0] - 1\nexcept ValueError:\n    print(400)\nelse:\n    while True:\n        chunk = [x for x in ids if x > after][:size + 1]\n        more = len(chunk) > size\n        chunk = chunk[:size]\n        text = \" \".join(map(str, chunk)) or \"пусто\"\n        print(f\"{text} | {encode(chunk[-1]) if more else 'конец'}\")\n        if not more:\n            break\n        after = chunk[-1]",
    "method": "Берём на один номер больше, чем нужно: лишний говорит, что есть продолжение. Ошибки base64, кодировки и JSON — все разновидности ValueError, поэтому хватает одной ветки except. Курсор пришёл от клиента, значит, проверяем и его содержимое.",
    "tests": [
     {
      "input": "1 2 5 7 9\n2\n-",
      "expected": "1 2 | eyJhZnRlciI6IDJ9\n5 7 | eyJhZnRlciI6IDd9\n9 | конец"
     },
     {
      "input": "1 2 5 7 9\n3\neyJhZnRlciI6IDl9",
      "expected": "пусто | конец"
     },
     {
      "input": "1 2 3\n2\nпривет",
      "expected": "400"
     }
    ]
   },
   {
    "q": "Отдайте клиенту только те поля, которые он попросил, в том числе вложенные.\n\nВходные данные:\nДве строки: объект JSON (вложенность любая, списков нет) и список полей через запятую, например id,brand.name. Точка означает «поле внутри объекта».\n\nВыходные данные:\nОдна строка JSON только с этими полями, вложенность сохраняется, порядок ключей — как в запросе (вложенный объект появляется там, где его попросили впервые). Если какого-то поля нет, выведите «400 поле» для первого такого, как оно написано в запросе. Русские буквы — как есть.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nsource = json.loads(input())\nresult = {}\nfor field in input().split(\",\"):\n    value, target = source, result\n    *parents, last = field.split(\".\")\n    for name in parents:\n        value = value.get(name) if isinstance(value, dict) else None\n        target = target.setdefault(name, {})\n    if not isinstance(value, dict) or last not in value:\n        print(400, field)\n        break\n    target[last] = value[last]\nelse:\n    print(json.dumps(result, ensure_ascii=False))",
    "method": "Идём по исходному объекту и по результату одновременно: первый читаем, во втором создаём недостающие уровни через setdefault. Ветка else у цикла срабатывает, только если break не было, то есть все поля нашлись.",
    "tests": [
     {
      "input": "{\"id\": 1, \"name\": \"Улун\", \"brand\": {\"id\": 9, \"name\": \"Гора\", \"country\": \"Китай\"}, \"price\": 450}\nbrand.name,id,brand.country",
      "expected": "{\"brand\": {\"name\": \"Гора\", \"country\": \"Китай\"}, \"id\": 1}"
     },
     {
      "input": "{\"id\": 1, \"brand\": {\"id\": 9}}\nid,brand.name,cost",
      "expected": "400 brand.name"
     },
     {
      "input": "{\"id\": 1, \"maker\": {\"place\": {\"city\": \"Тула\"}}}\nmaker.place",
      "expected": "{\"maker\": {\"place\": {\"city\": \"Тула\"}}}"
     }
    ]
   },
   {
    "q": "Соберите всё вместе: сервер отвечает на запрос списка товаров.\n\nВходные данные:\nПервая строка — список объектов JSON с полями id (целое), name (строка), price (целое). Вторая — параметры запроса, среди них могут быть: q — часть названия без учёта регистра; price_max — целое число; sort — одно из price, -price, name, -name; page и per_page — целые числа. Имена не повторяются, строка непустая.\n\nВыходные данные:\nОдна строка JSON {\"items\": [номера], \"page\": P, \"total\": T}, где total — сколько товаров нашлось до разбивки на страницы. Без sort порядок по id; при равенстве — по возрастанию id. По умолчанию page 1, per_page 2. Если значение page, per_page или price_max не целое число, page меньше 1, per_page не от 1 до 100, sort другое или встретилось неизвестное имя, выведите {\"error\": \"имя\"} для первого такого параметра в порядке запроса.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom urllib.parse import parse_qsl\n\nLIMITS = {\"page\": (1, 10**9), \"per_page\": (1, 100), \"price_max\": (-10**9, 10**9)}\n\ndef parse(query):\n    params = {\"q\": \"\", \"sort\": \"id\", \"page\": 1, \"per_page\": 2, \"price_max\": 10**9}\n    for name, value in parse_qsl(query, keep_blank_values=True):\n        if name in LIMITS:\n            try:\n                value = int(value)\n            except ValueError:\n                return None, name\n            low, high = LIMITS[name]\n            if not low <= value <= high:\n                return None, name\n        elif name == \"sort\":\n            if value not in (\"price\", \"-price\", \"name\", \"-name\"):\n                return None, name\n        elif name != \"q\":\n            return None, name\n        params[name] = value\n    return params, None\n\nitems = json.loads(input())\nparams, error = parse(input())\nif error:\n    print(json.dumps({\"error\": error}))\nelse:\n    found = [item for item in items\n             if params[\"q\"].casefold() in item[\"name\"].casefold() and item[\"price\"] <= params[\"price_max\"]]\n    found.sort(key=lambda item: item[\"id\"])\n    field = params[\"sort\"].removeprefix(\"-\")\n    found.sort(key=lambda item: item[field], reverse=params[\"sort\"].startswith(\"-\"))\n    start = (params[\"page\"] - 1) * params[\"per_page\"]\n    ids = [item[\"id\"] for item in found[start:start + params[\"per_page\"]]]\n    print(json.dumps({\"items\": ids, \"page\": params[\"page\"], \"total\": len(found)}))",
    "method": "Сначала полностью проверяем параметры, потом работаем. Порядок работы строгий: фильтр, сортировка, срез. total считаем после фильтра, но до среза: клиенту нужно знать, сколько всего нашлось, а не сколько на странице.",
    "tests": [
     {
      "input": "[{\"id\": 3, \"name\": \"Чай улун\", \"price\": 450}, {\"id\": 1, \"name\": \"Чай ассам\", \"price\": 300}, {\"id\": 2, \"name\": \"Кофе\", \"price\": 300}, {\"id\": 4, \"name\": \"Чай пуэр\", \"price\": 300}]\nq=ЧАЙ&sort=-price&per_page=2&page=1",
      "expected": "{\"items\": [3, 1], \"page\": 1, \"total\": 3}"
     },
     {
      "input": "[{\"id\": 3, \"name\": \"Чай улун\", \"price\": 450}, {\"id\": 1, \"name\": \"Чай ассам\", \"price\": 300}, {\"id\": 2, \"name\": \"Кофе\", \"price\": 300}]\nprice_max=300&page=2&per_page=1",
      "expected": "{\"items\": [2], \"page\": 2, \"total\": 2}"
     },
     {
      "input": "[{\"id\": 1, \"name\": \"Чай\", \"price\": 300}]\npage=1&per_page=500&sort=cost",
      "expected": "{\"error\": \"per_page\"}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "В каком порядке сервер обрабатывает список?",
    "o": [
     "Страница, фильтр, сортировка",
     "Сортировка, страница, фильтр",
     "Фильтр, сортировка, страница",
     "Порядок не имеет значения"
    ],
    "a": 2,
    "e": "Если отрезать страницу раньше фильтра, на страницах окажется случайное число подходящих товаров."
   },
   {
    "q": "Чем опасна пагинация смещением, когда данные меняются?",
    "o": [
     "Часть записей пропадёт из выдачи или повторится",
     "Сервер вернёт ошибку 409",
     "Номера товаров поменяются",
     "База данных потеряет индекс"
    ],
    "a": 0,
    "e": "После удаления строки всё сдвигается, и клиент перескакивает через запись, которую ещё не видел."
   },
   {
    "q": "Почему далёкие страницы со смещением медленные?",
    "o": [
     "Ответ становится длиннее",
     "База проходит все пропускаемые строки",
     "Сервер шифрует номера страниц",
     "Браузер не хранит их в кеше"
    ],
    "a": 1,
    "e": "OFFSET 500000 означает прочитать и выбросить полмиллиона строк."
   },
   {
    "q": "Список отсортирован по цене. Что хранить в курсоре?",
    "o": [
     "Только номер страницы",
     "Только цену последнего товара",
     "Цену и id последнего товара",
     "Общее число товаров"
    ],
    "a": 2,
    "e": "Цены повторяются, поэтому нужен единственный id: он показывает, какие товары с этой ценой уже выданы."
   },
   {
    "q": "Зачем запрашивать в базе на одну строку больше, чем размер страницы?",
    "o": [
     "На случай, если одна строка удалится",
     "Чтобы заполнить заголовок Content-Length",
     "Чтобы узнать, есть ли следующая страница",
     "Чтобы база использовала индекс"
    ],
    "a": 2,
    "e": "Если лишняя строка нашлась, есть продолжение. Считать всю таблицу не нужно."
   },
   {
    "q": "Как защитить параметр sort от SQL-инъекции?",
    "o": [
     "Передать имя колонки через знак ?",
     "Заменить пробелы на %20",
     "Сверить имя с белым списком колонок",
     "Отправлять его методом POST"
    ],
    "a": 2,
    "e": "Параметр ? подставляет только значения, а не имена колонок. Имя берут из своего списка."
   },
   {
    "q": "Клиент прислал неизвестный фильтр colour. Как лучше поступить?",
    "o": [
     "Отдать весь каталог без фильтра",
     "Вернуть ошибку с именем параметра",
     "Отдать пустой список",
     "Угадать, что он имел в виду color"
    ],
    "a": 1,
    "e": "Если промолчать, клиент решит, что фильтр сработал, и покажет неверные данные."
   },
   {
    "q": "Зачем в конец любой сортировки добавляют id?",
    "o": [
     "Чтобы ответ был короче",
     "Чтобы порядок равных элементов не менялся",
     "Чтобы скрыть цену товара",
     "Чтобы запрос стал идемпотентным"
    ],
    "a": 1,
    "e": "Без единственного поля товары с одной ценой могут идти в разном порядке, и страницы «поплывут»."
   },
   {
    "q": "Что даёт base64 в курсоре?",
    "o": [
     "Шифрует номер товара от посторонних",
     "Сжимает курсор в несколько раз",
     "Проверяет, что курсор не подделан",
     "Показывает, что клиент не должен его разбирать"
    ],
    "a": 3,
    "e": "Base64 легко раскодировать. Это упаковка, а не защита, поэтому содержимое курсора проверяют."
   },
   {
    "q": "Для чего нужен верхний предел per_page?",
    "o": [
     "Чтобы числа в адресе были короче",
     "Чтобы один запрос не забрал всю таблицу",
     "Чтобы работала сортировка по цене",
     "Так требует стандарт JSON"
    ],
    "a": 1,
    "e": "Без предела кто угодно попросит миллион строк и займёт базу и сеть."
   }
  ]
 },
 {
  "id": "ap-2-2",
  "body": "## Три вопроса к каждому запросу\nКаталог чая может смотреть кто угодно. А менять цены? А читать чужие заказы? Прежде чем выполнить запрос, сервер отвечает на три вопроса:\n- **Кем ты назвался?** Это идентификация: логин, номер клиента, имя программы.\n- **Чем докажешь?** Это **аутентификация** (API Authentication): пароль, ключ, токен.\n- **Что тебе можно?** Это **авторизация** (Authorization): права на действие и на конкретный объект.\n\nСначала доказательство, потом права. От этого зависит код ответа:\n- доказательства нет или оно неверное — **401** и заголовок `WWW-Authenticate` с подсказкой, как войти;\n- личность известна, но прав не хватает — **403**;\n- объект чужой, и клиенту незачем знать, что он существует, — **404**.\n\nВ браузере личность обычно помнит cookie с сессией. Но к API обращаются программы: скрипт склада, мобильное приложение, сервер партнёра. У REST запросы независимы, поэтому доказательство едет **с каждым запросом**. Чаще всего — в заголовке `Authorization`:\n```text\nAuthorization: <схема> <данные>\n\nAuthorization: Basic YW5uYTpzZWNyZXQ=\nAuthorization: Bearer sh_live_Zx81kQ\n```\nПервое слово называет схему, остальное зависит от неё. Регистр букв в названии схемы не важен: `Bearer`, `bearer` и `BEARER` — одно и то же. А сам ключ сравнивают точно.\n\n> Все способы этого урока передают секрет почти открыто. Поэтому рабочий API доступен только по HTTPS: он шифрует и адрес, и заголовки, и тело.\n\n## API Keys: пропуск для программы\n**API-ключ** — длинная случайная строка, которую сервис выдаёт программе. Человек входит с паролем, а программа показывает ключ. Сервис по ключу узнаёт, чей это запрос, какие у него права и сколько запросов уже сделано.\n\nКлюч создают только криптографическим генератором. Модуль `random` не подходит: его числа можно предсказать.\n```python\nimport secrets\n\nkey = \"sh_live_\" + secrets.token_urlsafe(32)\nprint(len(key), key.startswith(\"sh_live_\"))     # 51 True\n```\nЧисло 32 — это количество случайных байтов. Перебрать все варианты невозможно.\n\nПриставка `sh_live_` полезна людям и программам. Видно, от какого сервиса ключ и рабочий он или тестовый. А сканеры вроде тех, что есть у GitHub, находят по приставке ключи, случайно попавшие в код.\n\n### Где передавать ключ\n- **В заголовке**: `X-API-Key: sh_live_…` или `Authorization: Bearer sh_live_…`. Это правильный способ. Имя заголовка смотрите в документации.\n- **В адресе**: `/products?api_key=sh_live_…`. Так делать не стоит: адрес целиком попадает в журналы серверов, в историю браузера и в отчёты. Старые сервисы иногда требуют именно так, тогда хотя бы прячьте адрес в своём журнале.\n\n```bash\nexport SHOP_API_KEY=\"sh_live_Zx81kQ\"\ncurl http://127.0.0.1:8000/orders -H \"X-API-Key: $SHOP_API_KEY\"\n```\nДвойные кавычки важны: в одинарных оболочка не подставит значение переменной, и серверу уйдёт слово `$SHOP_API_KEY`.\n\nКлюч обозначает **программу**, а не человека. И его нельзя встраивать в мобильное приложение или код страницы: любой скачает файл и прочитает ключ. Секрет живёт только на сервере.\n\n## Хранение ключей\n### На сервере, который выдаёт ключи\nБазу могут украсть. Если ключи лежат в ней как есть, вор сразу получит доступ ко всем клиентам. Поэтому хранят **хеш** — отпечаток, по которому ключ не восстановить. Сам ключ показывают один раз, при создании.\n```python\nimport hashlib, hmac\n\ndef fingerprint(key):\n    return hashlib.sha256(key.encode()).hexdigest()\n\nstored = {\"prefix\": \"sh_live_Zx81\", \"hash\": fingerprint(\"sh_live_Zx81kQ\"), \"owner\": \"склад\"}\n\ndef check(key):\n    return hmac.compare_digest(fingerprint(key), stored[\"hash\"])\n\nprint(check(\"sh_live_Zx81kQ\"), check(\"sh_live_Zx81kq\"))    # True False\nprint(len(stored[\"hash\"]))                                 # 64\n```\nЗдесь два важных места:\n- **compare_digest вместо `==`.** Обычное сравнение строк останавливается на первом различии. По времени ответа теоретически можно угадывать секрет по частям. `hmac.compare_digest` не выдаёт, где именно строки разошлись.\n- **Почему здесь годится SHA-256, а для паролей нет?** Ключ случайный и длинный, его не подобрать, даже проверяя миллиарды хешей в секунду. Пароль придумал человек, его подберут по словарю. Поэтому для паролей берут намеренно медленные функции с солью: Argon2, scrypt, bcrypt. Быстрый хеш пароля — ошибка.\n\nНачало ключа (`prefix`) хранят открыто. По нему владелец узнаёт нужный ключ в списке: «sh_live_Zx81…, создан в мае».\n\n### На стороне клиента\n- ключ лежит в переменной окружения или в хранилище секретов, а не в коде;\n- файл `.env` записан в `.gitignore`. В репозитории лежит `.env.example` без значений;\n- для разработки и для работы — разные ключи;\n- ключ не печатают в журнал. Если очень нужно, печатают начало: `sh_live_Zx81…`.\n\n```python\nimport os\n\nos.environ[\"SHOP_API_KEY\"] = \"sh_live_Zx81kQ\"      # обычно это делает система, а не программа\n\nkey = os.environ.get(\"SHOP_API_KEY\")\nif not key:\n    raise SystemExit(\"Не задана переменная SHOP_API_KEY\")\nprint(\"ключ:\", key[:12] + \"…\")      # ключ: sh_live_Zx81…\n```\nПрограмма без ключа должна остановиться сразу при запуске, а не через час на первом запросе.\n\n### Замена и отзыв\nКлюч, который попал в репозиторий, считается украденным, даже если вы удалили его следующим коммитом: он остался в истории. Чистить историю мало, нужно **отозвать** ключ и выпустить новый.\n\nЧтобы замена не останавливала работу, у клиента может быть **два действующих ключа** одновременно. Порядок такой: выпустить новый, переключить на него программы, убедиться по дате последнего использования, что старый никому не нужен, и отозвать старый. Плановую замену называют **ротацией**. Поэтому рядом с хешем полезно хранить `expires_at` (срок), `last_used_at` и `revoked_at`.\n\n## Basic Authentication\nСамая старая схема: логин и пароль через двоеточие, упакованные в base64.\n```python\nimport base64\n\ndef make_basic(login, password):\n    return \"Basic \" + base64.b64encode(f\"{login}:{password}\".encode()).decode()\n\ndef read_basic(header):\n    raw = base64.b64decode(header.split(\" \", 1)[1]).decode()\n    login, _, password = raw.partition(\":\")\n    return login, password\n\nheader = make_basic(\"anna\", \"чай:42\")\nprint(header)                 # Basic YW5uYTrRh9Cw0Lk6NDI=\nprint(read_basic(header))     # ('anna', 'чай:42')\n```\nДвоеточие делит строку **по первому вхождению**: в пароле двоеточия разрешены, в логине — нет. Отсюда `partition`, а не `split`.\n\nBase64 — не шифр: вторая функция раскодировала пароль без всякого секрета. Кто увидел заголовок, тот знает пароль.\n\nCurl собирает такой заголовок сам:\n```bash\ncurl -u anna:secret http://127.0.0.1:8000/orders\ncurl -u anna http://127.0.0.1:8000/orders\n```\nВо втором варианте curl спросит пароль, и он не останется в истории команд.\n\nЕсли ответить `401` с заголовком `WWW-Authenticate: Basic realm=\"shop\"`, браузер покажет своё окно входа. `realm` — название закрытой области.\n\nЧем Basic неудобен? Пароль едет с каждым запросом, его нельзя отозвать только у одной программы, и на каждый запрос серверу приходится медленно проверять пароль. Схема годится для внутренних инструментов. Многие сервисы используют её иначе: вместо логина и пароля передают номер клиента и ключ.\n\n## Bearer Authentication\n**Bearer** переводится как «предъявитель». Как билет в кино: пускают того, кто его показал, имя не спрашивают. Сервер выдаёт **токен** — строку-пропуск, а клиент прикладывает её к запросам:\n```text\nGET /orders HTTP/1.1\nHost: shop.example\nAuthorization: Bearer t_9fK2\n```\nОбычная жизнь токена: клиент один раз присылает логин и пароль на `POST /login`, получает токен на час и дальше пароль не показывает. Украденный токен скоро умрёт сам, и его можно отозвать, не меняя пароль.\n\nТокены бывают двух видов:\n- **непрозрачный** — случайная строка. Что она значит, знает только сервер: он ищет её хеш в базе, как ключ. Отозвать просто — удалить запись;\n- **самодостаточный** — внутри записано, кто это и до какого времени. В базу ходить не нужно. Такой формат называется JWT, он ждёт вас в следующем уроке.\n\n```python\nimport hashlib, secrets\n\nsessions = {}\n\ndef digest(token):\n    return hashlib.sha256(token.encode()).hexdigest()\n\ndef login(user, now):\n    token = \"t_\" + secrets.token_urlsafe(24)\n    sessions[digest(token)] = {\"user\": user, \"expires\": now + 3600}\n    return token\n\ndef who(header, now):\n    scheme, _, token = header.partition(\" \")\n    session = sessions.get(digest(token.strip()))\n    if scheme.lower() != \"bearer\" or session is None or now >= session[\"expires\"]:\n        return None\n    return session[\"user\"]\n\ntoken = login(\"anna\", now=1000)\nprint(who(f\"Bearer {token}\", now=1500))     # anna\nprint(who(f\"Bearer {token}\", now=4600))     # None\nprint(who(f\"Basic {token}\", now=1500))      # None\n```\nХеш здесь служит ключом словаря, поэтому сравнивать строки по частям не приходится.\n\n## Authorization: что можно этому клиенту\nЛичность известна. Теперь права. Их проверяют на двух уровнях.\n\n**Действие.** Ролям (`admin`, `seller`) или самим ключам выдают список разрешений: `orders:read`, `orders:write`. Ключ отчётов только читает и ничего не испортит, даже если его украдут. Это правило **наименьших прав**: выдавайте ровно столько, сколько нужно для работы.\n\n**Объект.** У Анны есть право читать заказы. Но заказ 7 — чужой. Проверка «есть ли право» пройдена, а проверку «её ли это заказ» часто забывают. Это самая частая дыра в API: достаточно поменять номер в адресе.\n```python\nORDERS = {1: \"anna\", 2: \"oleg\"}\nRIGHTS = {\"anna\": {\"orders:read\"}, \"oleg\": {\"orders:read\", \"orders:write\"}, \"boss\": {\"admin\"}}\n\ndef decide(user, action, order_id):\n    if user is None:\n        return 401\n    rights = RIGHTS.get(user, set())\n    if action not in rights and \"admin\" not in rights:\n        return 403\n    if order_id not in ORDERS:\n        return 404\n    if ORDERS[order_id] != user and \"admin\" not in rights:\n        return 404\n    return 200\n\nprint(decide(None, \"orders:read\", 1))        # 401\nprint(decide(\"anna\", \"orders:write\", 1))     # 403\nprint(decide(\"anna\", \"orders:read\", 2))      # 404\nprint(decide(\"boss\", \"orders:write\", 2))     # 200\n```\nЧужой и несуществующий заказ дают один и тот же ответ 404. По разным ответам посторонний узнал бы, какие номера заняты. В базе проверку удобно делать сразу в запросе: `WHERE id = ? AND owner = ?`.\n\nДействует правило **«всё запрещено, пока не разрешено»**: незнакомый пользователь получает пустой набор прав, а не ошибку и не доступ.\n\n## Всё вместе на FastAPI\n```python\nimport hashlib\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, HTTPException\nfrom fastapi.security import HTTPAuthorizationCredentials, HTTPBearer\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\nbearer = HTTPBearer()\n\ndef digest(key):\n    return hashlib.sha256(key.encode()).hexdigest()\n\nKEYS = {digest(\"sh_test_stock\"): {\"owner\": \"склад\", \"scopes\": {\"orders:read\"}}}\n\ndef client(cred: Annotated[HTTPAuthorizationCredentials, Depends(bearer)]):\n    found = KEYS.get(digest(cred.credentials))\n    if found is None:\n        raise HTTPException(401, \"Ключ не подошёл\", headers={\"WWW-Authenticate\": \"Bearer\"})\n    return found\n\ndef need(scope):\n    def check(who: Annotated[dict, Depends(client)]):\n        if scope not in who[\"scopes\"]:\n            raise HTTPException(403, f\"Нужно право {scope}\")\n        return who\n    return check\n\n@app.get(\"/orders\")\ndef orders(who: Annotated[dict, Depends(need(\"orders:read\"))]):\n    return {\"client\": who[\"owner\"]}\n\n@app.delete(\"/orders/{number}\")\ndef remove(number: int, who: Annotated[dict, Depends(need(\"orders:write\"))]):\n    return {\"deleted\": number}\n\napi = TestClient(app)\ngood = {\"Authorization\": \"Bearer sh_test_stock\"}\nprint(api.get(\"/orders\").status_code)                                            # 401\nprint(api.get(\"/orders\", headers={\"Authorization\": \"Bearer no\"}).json())         # {'detail': 'Ключ не подошёл'}\nprint(api.get(\"/orders\", headers=good).json())                                   # {'client': 'склад'}\nprint(api.delete(\"/orders/1\", headers=good).json())                              # {'detail': 'Нужно право orders:write'}\n```\n`HTTPBearer` сам достаёт токен из заголовка. Функция `client` отвечает за аутентификацию, `need` — за авторизацию. Обработчик получает уже проверенного клиента и занимается своим делом.\n\n## Типичные ошибки\n- Ключ в коде, в адресе или в журнале.\n- В ответе написано «неверный пароль» или «нет такого логина»: посторонний узнаёт, какие логины существуют. Пишите «неверный логин или пароль».\n- Нет лимита попыток: пароль спокойно подбирают.\n- Код 403 вместо 401 и наоборот.\n- Один ключ с полными правами на всех.\n- Проверено право на действие, но не проверен владелец объекта.\n\n## Итоги\n- 401 — не доказал, кто ты; 403 — доказал, но нельзя.\n- API-ключ случайный, в заголовке, на сервере хранится только хеш.\n- Basic — логин и пароль в base64, это не шифр.\n- Bearer — токен на предъявителя, у него есть срок.\n- Права проверяют и на действие, и на объект.",
  "tasks": [
   {
    "q": "Запросите список заказов у сервера http://127.0.0.1:8000 по пути /orders. Токен уже лежит в переменной окружения SHOP_TOKEN, писать его в команде нельзя.\n\nЧто нужно написать:\nОдну команду curl с методом GET, которая передаёт заголовок Authorization со схемой Bearer. Значение токена должна подставить оболочка из переменной SHOP_TOKEN.",
    "lang": "bash",
    "starter": "curl http://127.0.0.1:8000/orders",
    "solution": "curl http://127.0.0.1:8000/orders -H \"Authorization: Bearer $SHOP_TOKEN\"",
    "method": "Заголовок добавляет флаг -H. Кавычки нужны двойные: в них оболочка подставляет переменную. В одинарных кавычках серверу ушло бы само имя переменной, и он ответил бы 401.",
    "tests": [
     {
      "check": "cmd(\"curl\", c => c.words.some(w => /^(http:\\/\\/)?127\\.0\\.0\\.1:8000\\/orders\\/?$/.test(w))) && !/(^|\\s)(-X|--request)(?![\\s=]*['\"]?GET\\b)/.test(code) && !/\\s(-d|--data\\S*)\\s/.test(code)",
      "label": "Запрос идёт на /orders"
     },
     {
      "check": "cmd(\"curl\", c => c.words.some((w, i) => (/^-H./.test(w) ? /^-Hauthorization:\\s*bearer \\$\\{?SHOP_TOKEN\\}?$/i.test(w) : /^(-[a-zA-Z]*H|--header)$/.test(c.words[i - 1] || \"\") && /^authorization:\\s*bearer \\$\\{?SHOP_TOKEN\\}?$/i.test(w)) || /^--header=authorization:\\s*bearer \\$\\{?SHOP_TOKEN\\}?$/i.test(w)) || (c.words.includes(\"--oauth2-bearer\") && c.words.some(w => /^\\$\\{?SHOP_TOKEN\\}?$/.test(w))))",
      "label": "Заголовок со схемой Bearer и переменной"
     },
     {
      "check": "cmd(\"curl\") && /SHOP_TOKEN/.test(code) && !/'[^'\"]*\\$\\{?SHOP_TOKEN[^'\"]*'/.test(code)",
      "label": "Переменная не заперта в одинарных кавычках"
     }
    ]
   },
   {
    "q": "Соберите заголовок Authorization для схемы Basic.\n\nВходные данные:\nПервая строка — логин, вторая — пароль (может быть пустым, может содержать двоеточия, пробелы и русские буквы).\n\nВыходные данные:\nЕсли в логине есть двоеточие, выведите «ошибка: двоеточие в логине». Иначе одну строку «Authorization: Basic X», где X — логин и пароль через двоеточие в UTF-8, упакованные в base64.",
    "lang": "python",
    "starter": "",
    "solution": "import base64\n\nlogin = input()\npassword = input()\nif \":\" in login:\n    print(\"ошибка: двоеточие в логине\")\nelse:\n    pair = f\"{login}:{password}\".encode()\n    print(\"Authorization: Basic \" + base64.b64encode(pair).decode())",
    "method": "Base64 работает с байтами, поэтому строку сначала кодируем методом encode, а результат превращаем обратно в текст. Двоеточие в логине сломало бы разбор: сервер делит пару по первому двоеточию.",
    "tests": [
     {
      "input": "anna\nsecret",
      "expected": "Authorization: Basic YW5uYTpzZWNyZXQ="
     },
     {
      "input": "anna\nчай:42",
      "expected": "Authorization: Basic YW5uYTrRh9Cw0Lk6NDI="
     },
     {
      "input": "an:na\nsecret",
      "expected": "ошибка: двоеточие в логине"
     }
    ]
   },
   {
    "q": "Напишите ответ сервера на запрос без токена. Это сырой ответ HTTP, как его показывает curl с флагом -i.\n\nЧто нужно написать:\nПервая строка — версия HTTP/1.1, код и название кода для случая «клиент не доказал, кто он». Затем заголовок, который подсказывает схему Bearer, и заголовок Content-Type со значением application/json. После пустой строки — тело: объект JSON с полем detail и непустым текстом.",
    "lang": "text",
    "starter": "HTTP/1.1 403 Forbidden\nContent-Type: application/json\n\n{\"detail\": \"Нужен токен\"}",
    "solution": "HTTP/1.1 401 Unauthorized\nWWW-Authenticate: Bearer\nContent-Type: application/json\n\n{\"detail\": \"Нужен токен\"}",
    "method": "Код 401 означает «представьтесь», и к нему положен заголовок WWW-Authenticate с названием схемы. Код 403 здесь неверен: он говорит, что личность уже известна, но прав не хватает.",
    "tests": [
     {
      "check": "/^HTTP\\/1\\.1 401 Unauthorized$/i.test(lines[0])",
      "label": "Строка состояния с кодом 401"
     },
     {
      "check": "lines.some(l => /^www-authenticate:\\s*bearer\\b/i.test(l))",
      "label": "Заголовок подсказывает схему Bearer"
     },
     {
      "check": "(() => { const [h, ...b] = code.replace(/\\r/g, \"\").trim().split(/\\n[ \\t]*\\n/); const o = JSON.parse(b.join(\"\\n\")); return /^content-type:\\s*application\\/json/im.test(h) && /^www-authenticate:/im.test(h) && typeof o.detail === \"string\" && o.detail.trim() !== \"\"; })()",
      "label": "JSON с полем detail после пустой строки"
     }
    ]
   },
   {
    "q": "Разберите заголовки Authorization. Сервер понимает две схемы: Basic и Bearer. Регистр букв в названии схемы не важен.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Дальше n строк — значения заголовка. Слово none означает, что заголовка нет.\n\nВыходные данные:\nДля каждого заголовка одна строка:\n«логин X» — для Basic, где X — часть до первого двоеточия после раскодирования;\n«токен X» — для Bearer, где X — первые 4 символа токена и знак «…»;\n«401 причина» — в остальных случаях. Причины: «нет заголовка», «неизвестная схема», «плохие данные» (после схемы ничего нет, base64 или UTF-8 не читается либо в паре нет двоеточия).",
    "lang": "python",
    "starter": "",
    "solution": "import base64\n\ndef parse(header):\n    if header == \"none\":\n        return \"401 нет заголовка\"\n    scheme, _, data = header.partition(\" \")\n    scheme, data = scheme.lower(), data.strip()\n    if scheme not in (\"basic\", \"bearer\"):\n        return \"401 неизвестная схема\"\n    if not data:\n        return \"401 плохие данные\"\n    if scheme == \"bearer\":\n        return f\"токен {data[:4]}…\"\n    try:\n        text = base64.b64decode(data, validate=True).decode()\n    except ValueError:\n        return \"401 плохие данные\"\n    login, colon, _ = text.partition(\":\")\n    return f\"логин {login}\" if colon else \"401 плохие данные\"\n\nfor _ in range(int(input())):\n    print(parse(input()))",
    "method": "Ошибки base64 и UTF-8 — наследники ValueError, поэтому хватает одного except. Параметр validate=True запрещает посторонние символы, иначе они молча пропускаются. Токен целиком не печатаем: вывод может попасть в журнал.",
    "tests": [
     {
      "input": "3\nBasic YW5uYTpzZWNyZXQ=\nbearer t_9fK2xx\nnone",
      "expected": "логин anna\nтокен t_9f…\n401 нет заголовка"
     },
     {
      "input": "3\nDigest abc\nBasic\nBasic ###",
      "expected": "401 неизвестная схема\n401 плохие данные\n401 плохие данные"
     },
     {
      "input": "3\nBASIC YW5uYTrRh9Cw0Lk6NDI=\nBasic YW5uYQ==\nBearer abc",
      "expected": "логин anna\n401 плохие данные\nтокен abc…"
     }
    ]
   },
   {
    "q": "Проверьте API-ключи. В базе лежат только хеши SHA-256, записанные шестнадцатеричными цифрами.\n\nВходные данные:\nПервая строка — список объектов JSON с полями hash (строка), owner (строка), expires (целое число секунд или null, если срока нет) и revoked (true или false). Вторая — целое число now, текущее время в секундах. Третья — предъявленные ключи через пробел.\n\nВыходные данные:\nДля каждого ключа одна строка: имя владельца, если ключ годится; «401 неизвестен», «401 отозван» или «401 просрочен» — если нет. Отзыв проверяется раньше срока. Ключ просрочен, когда now больше или равно expires.",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport json\n\nrecords = {r[\"hash\"]: r for r in json.loads(input())}\nnow = int(input())\nfor key in input().split():\n    record = records.get(hashlib.sha256(key.encode()).hexdigest())\n    if record is None:\n        print(\"401 неизвестен\")\n    elif record[\"revoked\"]:\n        print(\"401 отозван\")\n    elif record[\"expires\"] is not None and now >= record[\"expires\"]:\n        print(\"401 просрочен\")\n    else:\n        print(record[\"owner\"])",
    "method": "Считаем хеш предъявленного ключа и ищем его в словаре. Сам ключ в базе не нужен. Причину отказа в настоящем сервисе пишут в журнал, а клиенту чаще отвечают одинаково.",
    "tests": [
     {
      "input": "[{\"hash\": \"a37fee7ebddfdc246182c4e44720f56562ef7cdc08b63c3b28bef3eefb568325\", \"owner\": \"Анна\", \"expires\": null, \"revoked\": false}, {\"hash\": \"47ea3be69d4ee85ad6ee21367d99645c8262c2fcefd58b4dd1eb3e1602203c67\", \"owner\": \"Олег\", \"expires\": 500, \"revoked\": false}]\n499\nsk_live_anna sk_live_oleg sk_live_ivan",
      "expected": "Анна\nОлег\n401 неизвестен"
     },
     {
      "input": "[{\"hash\": \"47ea3be69d4ee85ad6ee21367d99645c8262c2fcefd58b4dd1eb3e1602203c67\", \"owner\": \"Олег\", \"expires\": 500, \"revoked\": false}, {\"hash\": \"3cfd0f30960ba756bf5e7fbcf80f419455719a1814b12c7703b837a07ca0a741\", \"owner\": \"Иван\", \"expires\": 100, \"revoked\": true}]\n500\nsk_live_oleg sk_test_ivan",
      "expected": "401 просрочен\n401 отозван"
     },
     {
      "input": "[{\"hash\": \"ef3730d869e1045c3eb2df9f6e7f228374d57cb1037ed913f18dcbbf21ede0a1\", \"owner\": \"склад\", \"expires\": 1000, \"revoked\": false}, {\"hash\": \"b5dd0f967d55f295c735bccfc8dcbb039f047752b60a5897b778ce7dc9ad9b60\", \"owner\": \"склад\", \"expires\": null, \"revoked\": false}]\n1200\nsk_new sk_old SK_NEW",
      "expected": "склад\n401 просрочен\n401 неизвестен"
     }
    ]
   },
   {
    "q": "Очистите журнал от секретов, прежде чем его увидят другие.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Дальше n строк журнала. Секреты встречаются в двух видах: после слов «Bearer» или «Basic» и одного пробела (значение — символы до пробела или кавычки) и в адресе после «api_key=» (значение — символы до &, пробела или кавычки). Слова Bearer и Basic могут быть написаны в любом регистре.\n\nВыходные данные:\nТе же n строк, в которых каждое секретное значение заменено на «***». Остальной текст не меняется.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nfor _ in range(int(input())):\n    line = input()\n    line = re.sub(r'\\b(bearer|basic) [^\\s\"]+', r\"\\1 ***\", line, flags=re.I)\n    line = re.sub(r'(api_key=)[^&\\s\"]+', r\"\\1***\", line)\n    print(line)",
    "method": "Название схемы и имя параметра захватываем в группу и возвращаем через \\1, чтобы журнал остался понятным. Значение описываем как «всё, кроме границы». Лучше, конечно, вообще не писать секреты в журнал, но такой фильтр — вторая линия защиты.",
    "tests": [
     {
      "input": "2\nGET /orders Authorization: Bearer t_9fK2 200\nGET /products?api_key=sh_live_1&page=2 200",
      "expected": "GET /orders Authorization: Bearer *** 200\nGET /products?api_key=***&page=2 200"
     },
     {
      "input": "1\ncurl -H \"Authorization: basic YW5uYTpz=\" \"http://x/a?page=1&api_key=k1\"",
      "expected": "curl -H \"Authorization: basic ***\" \"http://x/a?page=1&api_key=***\""
     },
     {
      "input": "3\nGET /health 200\nPOST /login 401\nGET /a?api_key=1 GET /b?api_key=2",
      "expected": "GET /health 200\nPOST /login 401\nGET /a?api_key=*** GET /b?api_key=***"
     }
    ]
   },
   {
    "q": "Решите, что ответить на запрос к заказу. Права записаны строками: «orders:read», «orders:write» или «orders:*» (любое действие с заказами), а также «*» (всё).\n\nВходные данные:\nПервая строка — JSON-объект: имя пользователя и список его прав. Вторая — JSON-объект: номер заказа (строка) и имя владельца. Третья — целое число n (от 1 до 30). Дальше n строк вида «пользователь метод номер»; вместо имени может стоять «-», если вход не выполнен.\n\nВыходные данные:\nДля каждого запроса один код в отдельной строке. Вход не выполнен — 401. Метод GET требует право orders:read, остальные методы — orders:write; нет права или пользователь незнаком — 403. Заказа нет или он чужой — 404. Пользователь с правом «*» видит любые заказы. Иначе 200.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nrights = json.loads(input())\norders = json.loads(input())\n\ndef decide(user, method, number):\n    if user == \"-\":\n        return 401\n    mine = set(rights.get(user, []))\n    need = \"orders:read\" if method == \"GET\" else \"orders:write\"\n    if not mine & {need, \"orders:*\", \"*\"}:\n        return 403\n    if number not in orders:\n        return 404\n    if orders[number] != user and \"*\" not in mine:\n        return 404\n    return 200\n\nfor _ in range(int(input())):\n    print(decide(*input().split()))",
    "method": "Порядок проверок важен: личность, право на действие, объект. Знак & находит общую часть двух множеств: хватит любого подходящего права. Незнакомый пользователь получает пустой набор, то есть всё запрещено.",
    "tests": [
     {
      "input": "{\"anna\": [\"orders:read\"], \"boss\": [\"*\"]}\n{\"1\": \"anna\", \"2\": \"oleg\"}\n5\n- GET 1\nanna GET 1\nanna GET 2\nanna DELETE 1\nboss DELETE 2",
      "expected": "401\n200\n404\n403\n200"
     },
     {
      "input": "{\"oleg\": [\"orders:*\"], \"ivan\": []}\n{\"2\": \"oleg\"}\n4\noleg PATCH 2\noleg GET 9\nivan GET 2\npetr GET 2",
      "expected": "200\n404\n403\n403"
     },
     {
      "input": "{\"boss\": [\"*\"], \"anna\": [\"orders:write\"]}\n{\"1\": \"anna\"}\n3\nboss GET 5\nanna GET 1\nanna PUT 1",
      "expected": "404\n403\n200"
     }
    ]
   },
   {
    "q": "Найдите ключи, которые случайно попали в код. Ключ магазина устроен так: «sh_live_» или «sh_test_», затем 8 строчных латинских букв или цифр, затем 4 проверочных символа. Проверочные символы — первые 4 символа хеша SHA-256 (шестнадцатеричная запись) от всего, что стоит перед ними, вместе с приставкой.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100). Дальше n строк кода. Ключ не может быть частью более длинного слова из букв, цифр и знака «_».\n\nВыходные данные:\nДля каждого настоящего ключа, у которого проверочные символы сошлись, одна строка «строка N: sh_live_» или «строка N: sh_test_», где N — номер строки кода с единицы. Порядок — как в тексте. Если таких нет, выведите «чисто».",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport re\n\nPATTERN = re.compile(r\"\\b(sh_(?:live|test)_)([a-z0-9]{8})([0-9a-f]{4})\\b\")\nfound = False\nfor number in range(1, int(input()) + 1):\n    for prefix, body, control in PATTERN.findall(input()):\n        if hashlib.sha256((prefix + body).encode()).hexdigest()[:4] == control:\n            print(f\"строка {number}: {prefix}\")\n            found = True\nif not found:\n    print(\"чисто\")",
    "method": "Приставка помогает найти кандидатов регулярным выражением, а проверочные символы отсеивают похожие строки из примеров и документации. Сам ключ не печатаем: отчёт сканера тоже могут увидеть посторонние.",
    "tests": [
     {
      "input": "3\nKEY = \"sh_live_abcd12345037\"\nprint(\"привет\")\nt = \"sh_test_zzzz0000b8e3\"",
      "expected": "строка 1: sh_live_\nстрока 3: sh_test_"
     },
     {
      "input": "2\nEXAMPLE = \"sh_live_abcd1234beef\"\nname = \"sh_live_short\"",
      "expected": "чисто"
     },
     {
      "input": "2\na = \"sh_test_zzzz0000b8e3\"; b = \"sh_live_abcd12345037\"\nc = \"xsh_live_abcd12345037\"",
      "expected": "строка 1: sh_test_\nстрока 1: sh_live_"
     }
    ]
   },
   {
    "q": "Проследите за плановой заменой ключей. У клиента может быть не больше двух действующих ключей одновременно.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Дальше n команд:\n«new имя» — выпустить ключ с этим именем;\n«use имя день» — запрос с этим ключом в указанный день (дни — целые числа, не убывают);\n«revoke имя день» — отозвать ключ в указанный день.\n\nВыходные данные:\nДля каждой команды одна строка.\nnew: «выпущен», «лимит», если действующих ключей уже два, или «занято», если такое имя уже выдавали (проверяется первым).\nuse: «200», а для отозванного или неизвестного ключа «401».\nrevoke: «нет ключа», если ключ неизвестен или уже отозван; «подождите», если им пользовались в последние 7 дней (день отзыва минус день последнего запроса меньше 7); иначе «отозван».",
    "lang": "python",
    "starter": "",
    "solution": "last_used = {}\nactive = set()\nfor _ in range(int(input())):\n    command, name, *rest = input().split()\n    if command == \"new\":\n        if name in last_used:\n            print(\"занято\")\n        elif len(active) >= 2:\n            print(\"лимит\")\n        else:\n            last_used[name] = None\n            active.add(name)\n            print(\"выпущен\")\n    elif name not in active:\n        print(\"401\" if command == \"use\" else \"нет ключа\")\n    elif command == \"use\":\n        last_used[name] = int(rest[0])\n        print(\"200\")\n    elif last_used[name] is not None and int(rest[0]) - last_used[name] < 7:\n        print(\"подождите\")\n    else:\n        active.remove(name)\n        print(\"отозван\")",
    "method": "Словарь помнит все выданные имена и день последнего запроса, множество — только действующие ключи. Дата последнего использования показывает, что старый ключ ещё кому-то нужен. При утечке ждать 7 дней, конечно, нельзя: украденный ключ отзывают сразу.",
    "tests": [
     {
      "input": "7\nnew old\nuse old 1\nnew fresh\nuse fresh 2\nrevoke old 5\nrevoke old 8\nuse old 9",
      "expected": "выпущен\n200\nвыпущен\n200\nподождите\nотозван\n401"
     },
     {
      "input": "6\nnew a\nnew b\nnew c\nrevoke a 1\nnew c\nnew a",
      "expected": "выпущен\nвыпущен\nлимит\nотозван\nвыпущен\nзанято"
     },
     {
      "input": "3\nuse x 1\nrevoke x 2\nnew x",
      "expected": "401\nнет ключа\nвыпущен"
     }
    ]
   },
   {
    "q": "Соберите вход в API целиком: запрос принимается с ключом или с логином и паролем, а подбор пароля останавливается.\n\nВходные данные:\nПервая строка — JSON-объект «ключ: имя программы». Вторая — JSON-объект «логин: пароль» (для простоты пароли открытые). Третья — целое число n (от 1 до 50). Дальше n строк — значения заголовка Authorization или слово none.\n\nВыходные данные:\nДля каждого запроса одна строка.\nBearer с известным ключом — «200 имя программы».\nBasic: если для этого логина уже было 3 неудачи подряд, выведите «429» и пароль не проверяйте; верная пара — «200 логин», счётчик неудач этого логина обнуляется; неверный пароль — «401», счётчик растёт на 1. Неизвестный логин считается так же, как известный с неверным паролем.\nВсё остальное (нет заголовка, другая схема, неизвестный ключ, испорченный base64, нет двоеточия) — «401». Регистр названия схемы не важен.",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport json\n\nkeys = json.loads(input())\npasswords = json.loads(input())\nfails = {}\n\ndef enter(header):\n    scheme, _, data = header.partition(\" \")\n    if scheme.lower() == \"bearer\":\n        return f\"200 {keys[data]}\" if data in keys else \"401\"\n    if scheme.lower() != \"basic\":\n        return \"401\"\n    try:\n        text = base64.b64decode(data, validate=True).decode()\n    except ValueError:\n        return \"401\"\n    login, colon, password = text.partition(\":\")\n    if not colon:\n        return \"401\"\n    if fails.get(login, 0) >= 3:\n        return \"429\"\n    if passwords.get(login) == password:\n        fails[login] = 0\n        return f\"200 {login}\"\n    fails[login] = fails.get(login, 0) + 1\n    return \"401\"\n\nfor _ in range(int(input())):\n    print(enter(input()))",
    "method": "Счётчик хранится по логину и проверяется раньше пароля, иначе подбор продолжался бы. Неизвестный логин ведёт себя так же, как известный, и перебором имён ничего не узнать. В рабочем сервисе пароли хранят медленным хешем, а блокировка снимается через время.",
    "tests": [
     {
      "input": "{\"k1\": \"склад\"}\n{\"anna\": \"secret\"}\n4\nBearer k1\nBasic YW5uYTpzZWNyZXQ=\nnone\nBearer k2",
      "expected": "200 склад\n200 anna\n401\n401"
     },
     {
      "input": "{}\n{\"anna\": \"secret\"}\n5\nBasic YW5uYTpibw==\nbasic YW5uYTpibw==\nBasic YW5uYTpibw==\nBasic YW5uYTpzZWNyZXQ=\nBasic ###",
      "expected": "401\n401\n401\n429\n401"
     },
     {
      "input": "{\"k1\": \"касса\"}\n{\"anna\": \"secret\"}\n6\nBasic YW5uYTpibw==\nBasic YW5uYTpibw==\nBasic YW5uYTpzZWNyZXQ=\nBasic YW5uYTpibw==\nBasic YW5uYTpzZWNyZXQ=\nDigest k1",
      "expected": "401\n401\n200 anna\n401\n200 anna\n401"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Токен просрочен. Какой код вернуть?",
    "o": [
     "403",
     "401",
     "404",
     "422"
    ],
    "a": 1,
    "e": "Просроченный токен ничего не доказывает, клиенту нужно войти заново. Это 401."
   },
   {
    "q": "Клиент вошёл, но права orders:write у него нет. Какой код вернуть на DELETE?",
    "o": [
     "401",
     "403",
     "400",
     "429"
    ],
    "a": 1,
    "e": "Личность известна, прав не хватает: это 403. Повторный вход не поможет."
   },
   {
    "q": "Почему API-ключ не стоит передавать в адресе?",
    "o": [
     "Адрес не шифруется даже по HTTPS",
     "Адрес попадает в журналы и историю",
     "В адресе не бывает длинных строк",
     "Сервер не умеет читать ключ из адреса"
    ],
    "a": 1,
    "e": "HTTPS шифрует и адрес, но на обоих концах он записывается в журналы, историю и отчёты."
   },
   {
    "q": "Что хранит сервер вместо API-ключа?",
    "o": [
     "Хеш ключа и его начало",
     "Ключ, упакованный в base64",
     "Ключ, записанный задом наперёд",
     "Только имя владельца ключа"
    ],
    "a": 0,
    "e": "По хешу ключ не восстановить, а начало помогает владельцу узнать свой ключ в списке."
   },
   {
    "q": "Почему для пароля не подходит быстрый SHA-256?",
    "o": [
     "SHA-256 не принимает русские буквы",
     "Такой хеш можно расшифровать обратно",
     "У разных паролей хеши часто совпадают",
     "Пароль человека легко подобрать перебором"
    ],
    "a": 3,
    "e": "Пароли короткие и предсказуемые. Медленная функция с солью делает перебор очень долгим."
   },
   {
    "q": "Что такое base64 в схеме Basic?",
    "o": [
     "Способ записи, который раскодирует любой",
     "Шифр, ключ к которому знает сервер",
     "Хеш пароля с добавленной солью",
     "Подпись, которую нельзя подделать"
    ],
    "a": 0,
    "e": "Base64 не прячет пароль, а только записывает байты безопасными символами. Защищает HTTPS."
   },
   {
    "q": "Что значит Bearer?",
    "o": [
     "Токен привязан к адресу компьютера",
     "Токен действует только один запрос",
     "Доступ получает тот, кто предъявил токен",
     "Внутри токена лежит пароль клиента"
    ],
    "a": 2,
    "e": "Bearer — предъявитель. Поэтому токен берегут и дают ему короткий срок."
   },
   {
    "q": "Ключ попал в общий репозиторий, коммит уже удалили. Что делать?",
    "o": [
     "Ничего: коммита больше нет",
     "Отозвать ключ и выпустить новый",
     "Переименовать переменную с ключом",
     "Закрыть репозиторий от посторонних"
    ],
    "a": 1,
    "e": "Ключ мог быть скопирован в первую же минуту. Поможет только отзыв."
   },
   {
    "q": "Анна меняет в адресе номер заказа и видит чужой заказ. Какой проверки нет?",
    "o": [
     "Что у Анны есть токен",
     "Что номер заказа — число",
     "Что заказ принадлежит Анне",
     "Что у Анны есть право на чтение"
    ],
    "a": 2,
    "e": "Право на действие проверено, а право на конкретный объект — нет."
   },
   {
    "q": "Зачем клиенту два действующих ключа одновременно?",
    "o": [
     "Чтобы заменить ключ без остановки работы",
     "Чтобы удвоить лимит запросов",
     "Чтобы один ключ шифровал другой",
     "Чтобы сервер проверял их по очереди"
    ],
    "a": 0,
    "e": "Новый ключ раздают программам, пока старый ещё работает, затем старый отзывают."
   }
  ]
 },
 {
  "id": "ap-2-3",
  "body": "## Токен, который всё говорит сам\nВ прошлом уроке токен был случайной строкой: чтобы узнать, чей он, сервер искал хеш в базе. Это надёжно, но каждый запрос — лишний поход в базу. А если сервисов десять, всем нужен доступ к одной таблице токенов.\n\nДругая идея: записать сведения прямо в токен и **подписать**. Любой сервис прочитает, кто пришёл, и проверит подпись без базы. Так устроен **JWT** (JSON Web Token).\n\nВ уроке два больших вопроса. JWT отвечает, **как выглядит** токен. OAuth 2.0 отвечает, **как его получить**, не отдавая чужой программе свой пароль. Это разные вещи, хотя они часто встречаются вместе.\n\n## JWT: три части через точку\n```text\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwiZXhwIjoyMDAwfQ.<подпись>\n```\n- **Заголовок** (header): каким способом подписано, например `{\"alg\": \"HS256\", \"typ\": \"JWT\"}`.\n- **Содержимое** (payload): сведения о клиенте, например `{\"sub\": \"anna\", \"exp\": 2000}`.\n- **Подпись** (signature): доказательство, что первые две части никто не менял.\n\nКаждая часть записана в **base64url**. Это base64 для адресов: вместо `+` и `/` стоят `-` и `_`, а знаки `=` в конце убраны. При чтении знаки `=` нужно вернуть, чтобы длина делилась на 4:\n```python\nimport base64, json\n\ndef pack(data):\n    return base64.urlsafe_b64encode(data).rstrip(b\"=\").decode()\n\ndef unpack(text):\n    return base64.urlsafe_b64decode(text + \"=\" * (-len(text) % 4))\n\npart = pack(json.dumps({\"sub\": \"anna\", \"exp\": 2000}, separators=(\",\", \":\")).encode())\nprint(part)                         # eyJzdWIiOiJhbm5hIiwiZXhwIjoyMDAwfQ\nprint(json.loads(unpack(part)))     # {'sub': 'anna', 'exp': 2000}\n```\nВыражение `-len(text) % 4` говорит, сколько символов не хватает: для длины 34 это 2.\n\nОбратите внимание: содержимое прочитано **без всякого ключа**. Подпись защищает от изменений, но ничего не прячет. Пароль, номер карты или диагноз в JWT класть нельзя.\n\n### Поля содержимого\nПоля называют **claims** — утверждения. Часть имён закреплена стандартом:\n- `sub` (subject) — о ком токен, обычно номер пользователя;\n- `iss` (issuer) — кто выдал;\n- `aud` (audience) — для какого сервиса, строка или список строк;\n- `exp` (expires) — когда перестанет действовать;\n- `nbf` (not before) — раньше какого времени не действует;\n- `iat` (issued at) — когда выдан;\n- `jti` — номер самого токена.\n\nВремя везде записано целым числом секунд от начала 1970 года.\n\n## Подпись: сделаем JWT своими руками\nАлгоритм HS256 — это **HMAC** с хешем SHA-256. HMAC смешивает текст с секретом и даёт отпечаток. Не зная секрета, правильный отпечаток не получить. Изменился хотя бы один символ текста — отпечаток совсем другой.\n```python\nimport base64, hashlib, hmac, json\n\nSECRET = b\"ochen-dlinnyj-sluchajnyj-sekret-lavki\"\n\ndef pack(data):\n    return base64.urlsafe_b64encode(data).rstrip(b\"=\").decode()\n\ndef unpack(text):\n    return base64.urlsafe_b64decode(text + \"=\" * (-len(text) % 4))\n\ndef sign(text):\n    return pack(hmac.new(SECRET, text.encode(), hashlib.sha256).digest())\n\ndef create(claims):\n    parts = [{\"alg\": \"HS256\", \"typ\": \"JWT\"}, claims]\n    text = \".\".join(pack(json.dumps(p, separators=(\",\", \":\")).encode()) for p in parts)\n    return text + \".\" + sign(text)\n\ndef verify(token, now):\n    try:\n        head, body, signature = token.split(\".\")\n        header = json.loads(unpack(head))\n        good = hmac.compare_digest(sign(f\"{head}.{body}\"), signature)\n        if header[\"alg\"] != \"HS256\" or not good:\n            return \"подпись не подходит\"\n        claims = json.loads(unpack(body))\n    except (ValueError, KeyError, TypeError):\n        return \"это не наш токен\"\n    return claims[\"sub\"] if now < claims[\"exp\"] else \"срок вышел\"\n\ntoken = create({\"sub\": \"anna\", \"exp\": 2000})\nprint(verify(token, now=1500))       # anna\nprint(verify(token, now=2000))       # срок вышел\n\nhead, _, signature = token.split(\".\")\nforged = f\"{head}.{pack(json.dumps({'sub': 'boss', 'exp': 9999}).encode())}.{signature}\"\nprint(verify(forged, now=1500))      # подпись не подходит\n```\nПодписан текст «заголовок.содержимое» в том виде, как он записан. Поэтому подпись считаем от исходной строки, а не от заново собранного JSON: лишний пробел всё бы испортил.\n\n### Ошибки, из-за которых JWT взламывали\n- **Верить полю `alg` из токена.** Стандарт разрешает значение `none` — «без подписи». Сервер, который делает, что написано в заголовке, примет такую подделку. Список разрешённых алгоритмов задаёте **вы**, в коде.\n- **Прочитать и не проверить.** Раскодировать содержимое может каждый. Данным можно верить только после проверки подписи.\n- **Короткий секрет.** `secret123` подберут на обычном компьютере. Для HS256 нужно не меньше 32 случайных байтов.\n- **Не смотреть на `aud`.** Токен, выданный для форума, подойдёт и к банку, если оба верят одному издателю.\n\n### Готовая библиотека\nВ рабочем коде берут библиотеку, например PyJWT. Она проверяет и подпись, и сроки:\n```python\nimport jwt\n\nKEY = \"ochen-dlinnyj-sluchajnyj-sekret-lavki\"\ntoken = jwt.encode({\"sub\": \"anna\", \"aud\": \"shop\", \"exp\": 4000000000}, KEY, algorithm=\"HS256\")\nprint(jwt.decode(token, KEY, algorithms=[\"HS256\"], audience=\"shop\")[\"sub\"])     # anna\ntry:\n    jwt.decode(token, KEY, algorithms=[\"HS256\"], audience=\"bank\")\nexcept jwt.InvalidTokenError as error:\n    print(type(error).__name__)      # InvalidAudienceError\n```\nПараметр `algorithms` и есть тот самый список разрешённых.\n\n### HS256 или RS256\nУ HS256 один секрет: кто умеет проверять, тот умеет и подделывать. Внутри одного сервиса это нормально. Если же токен выдаёт один сервис, а проверяют многие, берут пару ключей: **RS256** или **ES256**. Закрытым ключом издатель подписывает, открытым любой проверяет. Открытые ключи издатель публикует по адресу в виде списка **JWKS**, а поле `kid` в заголовке токена говорит, какой из них взять.\n\n### Плата за удобство\nJWT нельзя просто отозвать: сервис не ходит в базу и не узнает, что Анну уволили. Поэтому токену доступа дают короткую жизнь, обычно 5–15 минут. Если отзыв нужен мгновенно, обычный непрозрачный токен проще.\n\n## OAuth 2.0: доступ без чужого пароля\nСервис «Отчёты» хочет читать ваши заказы в «Лавке». Плохой способ — дать ему логин и пароль от «Лавки»: он сможет всё и навсегда. **OAuth 2.0** — правила, по которым вы разрешаете часть действий, а пароль вводите только на сайте «Лавки».\n\nУчастников четверо:\n- **владелец данных** — вы;\n- **клиент** — программа, которая просит доступ («Отчёты»);\n- **сервер авторизации** — показывает вход, спрашивает согласие и выдаёт токены;\n- **сервер ресурсов** — API с заказами, принимает токены.\n\nКлиента заранее регистрируют: он получает `client_id` и записывает точный адрес возврата `redirect_uri`. Серверная программа получает ещё и `client_secret`. Приложению в телефоне или в браузере секрет не дают: его оттуда достанут. Такой клиент называют **публичным**.\n\n## Authorization Code и PKCE\nГлавный способ получить токен, когда участвует человек. По шагам:\n\n**Шаг первый.** Клиент отправляет браузер на страницу сервера авторизации:\n```text\nhttps://auth.shop.example/authorize?response_type=code&client_id=reports\n  &redirect_uri=https%3A%2F%2Freports.example%2Fcallback&scope=orders%3Aread\n  &state=x7Kq&code_challenge=E9Melhoa2Ow...&code_challenge_method=S256\n```\n**Шаг второй.** Человек входит и соглашается. Сервер возвращает браузер на `redirect_uri` с одноразовым **кодом**: `https://reports.example/callback?code=Sp1xl&state=x7Kq`.\n\n**Шаг третий.** Клиент меняет код на токены прямым запросом, мимо браузера:\n```bash\ncurl -X POST https://auth.shop.example/token \\\n  -d grant_type=authorization_code -d code=Sp1xl \\\n  -d client_id=reports -d code_verifier=dBjftJeZ4CVP... \\\n  --data-urlencode \"redirect_uri=https://reports.example/callback\"\n```\n```json\n{\"access_token\": \"eyJ...\", \"token_type\": \"Bearer\", \"expires_in\": 600,\n \"refresh_token\": \"r_81hd\", \"scope\": \"orders:read\"}\n```\n**Шаг четвёртый.** С `access_token` клиент ходит в API: `Authorization: Bearer eyJ...`.\n\nПочему не отдать токен сразу в адресе? Адрес видят история браузера и журналы. Код, попавший туда, живёт недолго (стандарт советует не больше 10 минут), годится один раз и бесполезен без доказательства из третьего шага.\n\n### Зачем state\n`state` — случайная строка, которую клиент запомнил в сессии. Вернулось другое значение — ответ не наш, его отбрасывают. Иначе злоумышленник подсунул бы вам ссылку со **своим** кодом, и вы работали бы в его учётной записи, не замечая этого.\n\n### Зачем PKCE\n**PKCE** (читается «пикси») защищает украденный код. Клиент придумывает случайный `code_verifier`, а на первом шаге показывает только его отпечаток, `code_challenge`. При обмене он предъявляет сам `code_verifier`. Вор кода знает отпечаток, но не исходную строку.\n```python\nimport base64, hashlib, secrets\n\ndef challenge(verifier):\n    digest = hashlib.sha256(verifier.encode()).digest()\n    return base64.urlsafe_b64encode(digest).rstrip(b\"=\").decode()\n\nverifier = secrets.token_urlsafe(32)\nprint(len(verifier), len(challenge(verifier)))      # 43 43\nprint(challenge(\"dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk\"))\n# E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM\n```\nСейчас PKCE рекомендуют всем клиентам, а публичным он обязателен.\n\nАдрес `redirect_uri` сервер сравнивает с записанным **целиком**, а не по началу. Иначе код уйдёт на `https://reports.example.evil.com`.\n\n### Другие способы\n- **Client Credentials** — человека нет, программа просит токен для себя: `grant_type=client_credentials` и её `client_id` с `client_secret`.\n- **Device Code** — для телевизора: он показывает короткий код, а вы вводите его на телефоне.\n- **Implicit** и **Password** встречаются в старых статьях. Использовать их больше не советуют: первый отдаёт токен в адресе, второй снова просит пароль.\n\n## Refresh Tokens: чтобы не входить каждые 10 минут\nТокен доступа короткий. Когда он умирает, API отвечает 401, и клиент меняет **токен обновления** на новую пару:\n```bash\ncurl -X POST https://auth.shop.example/token \\\n  -d grant_type=refresh_token -d refresh_token=r_81hd -d client_id=reports\n```\nТокен обновления живёт дни или недели, его показывают только серверу авторизации. Он лежит в базе сервера, поэтому его можно отозвать.\n\nТокен доступа ездит по сети постоянно, но быстро умирает. Токен обновления живёт долго, но почти не покидает хранилище.\n\nКак заметить кражу? При каждом обмене старый токен обновления гасят и выдают новый — это **ротация**. Если погашенный токен пришёл ещё раз, им владеют двое: клиент и вор. Кто из них кто, неизвестно, поэтому отзывают **всю цепочку**, и человек входит заново.\n```python\nfamilies, used = {\"r1\": \"вход-7\"}, set()\n\ndef refresh(token, new):\n    family = families.get(token)\n    if family is None:\n        return \"неизвестный токен\"\n    if token in used:\n        for name in [t for t, f in families.items() if f == family]:\n            del families[name]\n        return \"повтор: отозвана вся цепочка\"\n    used.add(token)\n    families[new] = family\n    return f\"выдан {new}\"\n\nprint(refresh(\"r1\", \"r2\"))      # выдан r2\nprint(refresh(\"r1\", \"r3\"))      # повтор: отозвана вся цепочка\nprint(refresh(\"r2\", \"r4\"))      # неизвестный токен\n```\n\n## Scopes: на что согласился человек\n**Scope** — область доступа, одно слово-разрешение: `orders:read`, `profile`. Клиент перечисляет их через пробел, сервер показывает человеку: «Отчёты хотят читать ваши заказы».\n\nТри правила:\n- просите минимум. Чем длиннее список, тем чаще отказывают;\n- человек или сервер может дать меньше, чем просили. Читайте поле `scope` в ответе;\n- scope **сужает** права, но не добавляет. Токен с `orders:write` от имени продавца, которому нельзя менять заказы, ничего ему не разрешит.\n\nAPI проверяет scope у каждого запроса. Не хватает — ответ 403 и подсказка:\n```text\nHTTP/1.1 403 Forbidden\nWWW-Authenticate: Bearer error=\"insufficient_scope\", scope=\"orders:write\"\n```\n\n## OpenID Connect: кнопка «Войти через…»\nOAuth 2.0 даёт **доступ**, но не сообщает, кто вошёл. Токен доступа предназначен для API, клиенту в него заглядывать не положено. Для входа поверх OAuth придумали **OpenID Connect** (OIDC).\n\nКлиент добавляет в `scope` слово `openid` и вместе с токеном доступа получает **ID Token**. Это всегда JWT:\n```json\n{\"iss\": \"https://auth.shop.example\", \"sub\": \"u-42\", \"aud\": \"reports\",\n \"exp\": 1700000600, \"iat\": 1700000000, \"nonce\": \"n-77\", \"email\": \"anna@shop.example\"}\n```\nКлиент проверяет подпись, `iss` (тот ли издатель), `aud` (свой ли `client_id`), `exp` и `nonce` — случайную строку, которую он послал на первом шаге. Совпавший `nonce` доказывает, что ответ относится к этому входу.\n\nПользователя узнают по паре `iss` и `sub`. Почта не подходит: её меняют, а иногда отдают другому человеку.\n\nВсе адреса издатель описывает в одном файле: `https://auth.shop.example/.well-known/openid-configuration`. Там есть адрес входа, адрес обмена кода и `jwks_uri` — открытые ключи.\n\nРазличие в одной строке: **ID Token — для клиента, токен доступа — для API**. Не отправляйте ID Token в API.\n\n## Типичные ошибки\n- Считать JWT зашифрованным и хранить в нём секреты.\n- Принимать алгоритм из самого токена.\n- Дать токену доступа жизнь в месяц «для удобства».\n- Не проверять `state` и `aud`.\n- Сравнивать `redirect_uri` по началу строки.\n- Писать сервер авторизации самому. Возьмите готовый: Keycloak, Auth0 или вход от Google.\n\n## Итоги\n- JWT — заголовок, содержимое и подпись; читать может каждый, подделать — нет.\n- Проверяют алгоритм, подпись, срок, издателя и получателя.\n- OAuth 2.0 даёт программе часть прав без пароля.\n- Код одноразовый, `state` защищает от чужого ответа, PKCE — от кражи кода.\n- Короткий токен доступа, долгий токен обновления с ротацией.\n- OpenID Connect добавляет ответ на вопрос «кто вошёл».",
  "tasks": [
   {
    "q": "Прочитайте содержимое JWT, не проверяя подпись. Так делают при отладке, чтобы увидеть, что внутри.\n\nВходные данные:\nОдна строка — JWT из трёх частей. Содержимое — объект JSON с полями sub (строка) и exp (целое число секунд), могут быть и другие.\n\nВыходные данные:\nДве строки: «sub: X» и «exp: Y».",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport json\n\nbody = input().split(\".\")[1]\nbody += \"=\" * (-len(body) % 4)\nclaims = json.loads(base64.urlsafe_b64decode(body))\nprint(\"sub:\", claims[\"sub\"])\nprint(\"exp:\", claims[\"exp\"])",
    "method": "Содержимое — вторая часть, её номер 1. Возвращаем недостающие знаки «=» и раскодируем вариант base64 для адресов. Ключ не понадобился, поэтому верить этим данным нельзя, пока не проверена подпись.",
    "tests": [
     {
      "input": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwiZXhwIjoyMDAwfQ.vC64CHsBvyBU2scLO3xOoRwhl4KbF7sc9-mW-uhUSvY",
      "expected": "sub: anna\nexp: 2000"
     },
     {
      "input": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGguc2hvcC5leGFtcGxlIiwic3ViIjoidS00MiIsImV4cCI6MTcwMDAwMDYwMH0.qfq5wlqDhpHSoLcETMHuf3dD7PlVaeVGMPqjj0bI0jM",
      "expected": "sub: u-42\nexp: 1700000600"
     },
     {
      "input": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJcdTA0MWVcdTA0M2JcdTA0MzVcdTA0MzMiLCJleHAiOjUsInJvbGUiOiJhZG1pbiJ9.3xGUd8b_6zIAgCdE5UyqLWKgWNWcVSGkVXKKXQ4U5J0",
      "expected": "sub: Олег\nexp: 5"
     }
    ]
   },
   {
    "q": "Посчитайте code_challenge для PKCE способом S256: SHA-256 от строки, затем байты хеша в base64url без знаков «=» в конце.\n\nВходные данные:\nОдна строка — code_verifier.\n\nВыходные данные:\nЕсли длина строки меньше 43 или больше 128 либо в ней есть символы кроме латинских букв, цифр и знаков «-», «.», «_», «~», выведите «плохой verifier». Иначе выведите code_challenge.",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport hashlib\nimport re\n\nverifier = input()\nif re.fullmatch(r\"[A-Za-z0-9._~-]{43,128}\", verifier):\n    digest = hashlib.sha256(verifier.encode()).digest()\n    print(base64.urlsafe_b64encode(digest).rstrip(b\"=\").decode())\nelse:\n    print(\"плохой verifier\")",
    "method": "Длину и набор символов проверяет одно регулярное выражение. Важно взять digest — сами байты, а не hexdigest: это частая ошибка, из-за которой сервер отвечает отказом.",
    "tests": [
     {
      "input": "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
      "expected": "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
     },
     {
      "input": "short-verifier",
      "expected": "плохой verifier"
     },
     {
      "input": "dBjftJeZ4CVP+mB92K27uhbUJU1p1r/wW1gFWFOEjXk",
      "expected": "плохой verifier"
     }
    ]
   },
   {
    "q": "Решите, какие области доступа получит программа.\n\nВходные данные:\nЧетыре строки, в каждой слова через пробел или слово none, если список пуст:\nчто программа просит;\nчто ей разрешено при регистрации;\nна что согласился человек;\nкакие права есть у самого человека.\n\nВыходные данные:\nПервая строка — «выдано: » и области, которые есть во всех четырёх списках, через пробел в порядке запроса без повторов. Если таких нет, выведите «отказ: access_denied».\nЕсли что-то выдано, но не всё из запрошенного, выведите вторую строку «не выдано: » и остальные запрошенные области по тому же правилу.",
    "lang": "python",
    "starter": "",
    "solution": "def read():\n    return [word for word in input().split() if word != \"none\"]\n\nasked = list(dict.fromkeys(read()))\nlimits = [set(read()) for _ in range(3)]\ngiven = [s for s in asked if all(s in limit for limit in limits)]\nif given:\n    print(\"выдано:\", \" \".join(given))\n    rest = [s for s in asked if s not in given]\n    if rest:\n        print(\"не выдано:\", \" \".join(rest))\nelse:\n    print(\"отказ: access_denied\")",
    "method": "dict.fromkeys убирает повторы и сохраняет порядок. Область должна пройти все ограничения сразу: scope только сужает права человека и никогда их не расширяет.",
    "tests": [
     {
      "input": "orders:read profile orders:write\norders:read orders:write profile\norders:read profile\norders:read orders:write profile",
      "expected": "выдано: orders:read profile\nне выдано: orders:write"
     },
     {
      "input": "orders:read orders:read\norders:read\norders:read\norders:read admin",
      "expected": "выдано: orders:read"
     },
     {
      "input": "admin\norders:read\nadmin\nadmin",
      "expected": "отказ: access_denied"
     }
    ]
   },
   {
    "q": "Выпустите JWT с подписью HS256.\n\nВходные данные:\nПервая строка — секрет. Вторая — имя пользователя. Третья — целое число now, текущее время в секундах. Четвёртая — срок жизни токена в минутах (целое число).\n\nВыходные данные:\nОдна строка — JWT. Заголовок: {\"alg\":\"HS256\",\"typ\":\"JWT\"}. Содержимое — поля строго в порядке sub, iat, exp, где iat равно now, а exp — время окончания в секундах. JSON записан без пробелов, русские буквы в виде \\u (как делает json.dumps по умолчанию).",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport hashlib\nimport hmac\nimport json\n\ndef pack(data):\n    return base64.urlsafe_b64encode(data).rstrip(b\"=\").decode()\n\ndef dump(obj):\n    return pack(json.dumps(obj, separators=(\",\", \":\")).encode())\n\nsecret = input().encode()\nuser = input()\nnow = int(input())\nminutes = int(input())\ntext = dump({\"alg\": \"HS256\", \"typ\": \"JWT\"}) + \".\" + dump({\"sub\": user, \"iat\": now, \"exp\": now + minutes * 60})\nprint(text + \".\" + pack(hmac.new(secret, text.encode(), hashlib.sha256).digest()))",
    "method": "Подписываем строку «заголовок.содержимое» и дописываем подпись третьей частью. Separators убирает пробелы. Подпись берём байтами через digest и тоже упаковываем в base64url.",
    "tests": [
     {
      "input": "ochen-dlinnyj-sluchajnyj-sekret-lavki\nanna\n1400\n10",
      "expected": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwiaWF0IjoxNDAwLCJleHAiOjIwMDB9.QwAFJUc7oItfC3mHRfbXMlWZjYtLJVO_KVwoO0YjBWI"
     },
     {
      "input": "drugoj-dlinnyj-sluchajnyj-sekret-sklada\nОлег\n1700000000\n15",
      "expected": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJcdTA0MWVcdTA0M2JcdTA0MzVcdTA0MzMiLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MTcwMDAwMDkwMH0.ZHPRBSqyKn--ciJO8gxoCFKAHqsVMbs5t_ls97M5OlE"
     },
     {
      "input": "ochen-dlinnyj-sluchajnyj-sekret-lavki\nanna\n1400\n11",
      "expected": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwiaWF0IjoxNDAwLCJleHAiOjIwNjB9.fT6zLOPncb8YRr3bmThaRRzpWxrqw_Q959LCCwu5_Dw"
     }
    ]
   },
   {
    "q": "Обменяйте код авторизации на токены. Сервер авторизации принимает запрос по адресу https://auth.shop.example/token.\n\nЧто нужно написать:\nОдну команду curl, которая отправляет методом POST данные формы:\ngrant_type — вид запроса для кода авторизации;\ncode — Sp1xl;\nclient_id — reports;\nredirect_uri — https://reports.example/callback;\ncode_verifier — значение из переменной оболочки VERIFIER.",
    "lang": "bash",
    "starter": "curl https://auth.shop.example/token -d grant_type=password",
    "solution": "curl -X POST https://auth.shop.example/token \\\n  -d grant_type=authorization_code \\\n  -d code=Sp1xl \\\n  -d client_id=reports \\\n  --data-urlencode \"redirect_uri=https://reports.example/callback\" \\\n  -d \"code_verifier=$VERIFIER\"",
    "method": "Данные передаются формой в теле, а не в адресе: адреса попадают в журналы. Флаг -d сам делает запрос методом POST. Сервер посчитает отпечаток от code_verifier и сравнит с code_challenge из первого шага.",
    "tests": [
     {
      "check": "cmd(\"curl\", c => c.words.includes(\"https://auth.shop.example/token\") && !/(^|\\s)(-X|--request)(?![\\s=]*['\"]?POST\\b)/.test(code) && !c.words.some(w => w === \"-G\" || w === \"--get\"))",
      "label": "POST на адрес обмена, данные не в адресе"
     },
     {
      "check": "cmd(\"curl\", c => { const f = c.words.filter((w, i) => /^(-d|--data(-urlencode|-raw|-binary|-ascii)?)$/.test(c.words[i - 1] || \"\") || /^(-d|--data[\\w-]*=)./.test(w)).map(w => w.replace(/^-d(?=.)|^--data[\\w-]*=/, \"\")).join(\"&\").split(\"&\"); return [\"grant_type=authorization_code\", \"code=Sp1xl\", \"client_id=reports\"].every(x => f.includes(x)); })",
      "label": "Код, вид запроса и клиент"
     },
     {
      "check": "cmd(\"curl\", c => /redirect_uri=https(:\\/\\/|%3A%2F%2F)reports\\.example(\\/|%2F)callback(?![\\w\\/%.-])/i.test(c.text) && /code_verifier=\\$\\{?VERIFIER\\b\\}?/.test(c.text)) && !/'[^'\"]*\\$\\{?VERIFIER[^'\"]*'/.test(code)",
      "label": "Адрес возврата и code_verifier из переменной"
     }
    ]
   },
   {
    "q": "Клиент начинает вход и потом разбирает ответ. Соберите адрес для первого шага и проверьте адрес, на который вернулся браузер.\n\nВходные данные:\nСтрока 1 — адрес страницы входа без параметров. Строка 2 — client_id. Строка 3 — redirect_uri. Строка 4 — области доступа через пробел. Строка 5 — state. Строка 6 — code_challenge. Строка 7 — полный адрес, на который вернулся браузер.\n\nВыходные данные:\nПервая строка — адрес первого шага: параметры строго в порядке response_type (всегда code), client_id, redirect_uri, scope, state, code_challenge, code_challenge_method (всегда S256), закодированные функцией urlencode.\nВторая строка — итог возврата, проверки по порядку: «чужой ответ», если state отсутствует или не совпал; «отказ: X», если есть параметр error со значением X; «код: X», если есть параметр code; иначе «плохой ответ».",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import parse_qs, urlencode, urlsplit\n\npage, client_id, redirect_uri, scope, state, challenge = [input() for _ in range(6)]\nparams = {\n    \"response_type\": \"code\",\n    \"client_id\": client_id,\n    \"redirect_uri\": redirect_uri,\n    \"scope\": scope,\n    \"state\": state,\n    \"code_challenge\": challenge,\n    \"code_challenge_method\": \"S256\",\n}\nprint(page + \"?\" + urlencode(params))\n\nback = {name: values[0] for name, values in parse_qs(urlsplit(input()).query).items()}\nif back.get(\"state\") != state:\n    print(\"чужой ответ\")\nelif \"error\" in back:\n    print(\"отказ:\", back[\"error\"])\nelif \"code\" in back:\n    print(\"код:\", back[\"code\"])\nelse:\n    print(\"плохой ответ\")",
    "method": "Функция urlencode кодирует двоеточия, косые черты и пробелы, вручную это делать не нужно. При возврате сначала сверяем state: пока он не совпал, верить остальным параметрам нельзя.",
    "tests": [
     {
      "input": "https://auth.shop.example/authorize\nreports\nhttps://reports.example/callback\norders:read profile\nx7Kq\nE9Mel\nhttps://reports.example/callback?code=Sp1xl&state=x7Kq",
      "expected": "https://auth.shop.example/authorize?response_type=code&client_id=reports&redirect_uri=https%3A%2F%2Freports.example%2Fcallback&scope=orders%3Aread+profile&state=x7Kq&code_challenge=E9Mel&code_challenge_method=S256\nкод: Sp1xl"
     },
     {
      "input": "https://a.example/login\napp\nhttps://app.example/cb\nopenid\ns1\nabc-_\nhttps://app.example/cb?code=evil&state=s2",
      "expected": "https://a.example/login?response_type=code&client_id=app&redirect_uri=https%3A%2F%2Fapp.example%2Fcb&scope=openid&state=s1&code_challenge=abc-_&code_challenge_method=S256\nчужой ответ"
     },
     {
      "input": "https://a.example/login\napp\nhttps://app.example/cb\nopenid\ns1\nabc\nhttps://app.example/cb?error=access_denied&state=s1",
      "expected": "https://a.example/login?response_type=code&client_id=app&redirect_uri=https%3A%2F%2Fapp.example%2Fcb&scope=openid&state=s1&code_challenge=abc&code_challenge_method=S256\nотказ: access_denied"
     }
    ]
   },
   {
    "q": "Проверьте JWT, которые пришли в API.\n\nВходные данные:\nПервая строка — секрет. Вторая — имя этого сервиса (ожидаемое значение aud). Третья — целое число now в секундах. Четвёртая — целое число n (от 1 до 10), дальше n строк с токенами. Если токен состоит из трёх частей, обе первые части — правильный JSON; поля sub, aud и exp есть всегда. aud — строка или список строк.\n\nВыходные данные:\nДля каждого токена одна строка, проверки по порядку: «не JWT», если частей не три; «алгоритм», если alg не HS256; «подпись», если подпись HMAC SHA-256 не сошлась; «срок», если now больше или равно exp; «получатель», если токен выдан не для этого сервиса; иначе «ок X», где X — поле sub.",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport hashlib\nimport hmac\nimport json\n\ndef unpack(text):\n    return json.loads(base64.urlsafe_b64decode(text + \"=\" * (-len(text) % 4)))\n\ndef check(token):\n    parts = token.split(\".\")\n    if len(parts) != 3:\n        return \"не JWT\"\n    head, body, signature = parts\n    if unpack(head).get(\"alg\") != \"HS256\":\n        return \"алгоритм\"\n    digest = hmac.new(secret, f\"{head}.{body}\".encode(), hashlib.sha256).digest()\n    good = base64.urlsafe_b64encode(digest).rstrip(b\"=\")\n    if not hmac.compare_digest(good, signature.encode()):\n        return \"подпись\"\n    claims = unpack(body)\n    if now >= claims[\"exp\"]:\n        return \"срок\"\n    aud = claims[\"aud\"]\n    if service not in ([aud] if isinstance(aud, str) else aud):\n        return \"получатель\"\n    return f\"ок {claims['sub']}\"\n\nsecret = input().encode()\nservice = input()\nnow = int(input())\nfor _ in range(int(input())):\n    print(check(input()))",
    "method": "Алгоритм сверяем со своим списком, а не выполняем то, что просит токен: так отсекается alg none. Содержимое читаем только после подписи. Строку aud превращаем в список, иначе оператор in нашёл бы «shop» внутри «workshop».",
    "tests": [
     {
      "input": "ochen-dlinnyj-sluchajnyj-sekret-lavki\nshop\n1500\n4\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwiYXVkIjoic2hvcCIsImV4cCI6MjAwMH0.PJ1GC9_fxWrQf6chqh2NROqgcH6NhVVD6pcLwdbELlM\neyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJib3NzIiwiYXVkIjoic2hvcCIsImV4cCI6OTk5OX0.\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJib3NzIiwiYXVkIjoic2hvcCIsImV4cCI6OTk5OX0.PJ1GC9_fxWrQf6chqh2NROqgcH6NhVVD6pcLwdbELlM\nabc.def",
      "expected": "ок anna\nалгоритм\nподпись\nне JWT"
     },
     {
      "input": "ochen-dlinnyj-sluchajnyj-sekret-lavki\nshop\n2000\n2\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwiYXVkIjoic2hvcCIsImV4cCI6MjAwMH0.PJ1GC9_fxWrQf6chqh2NROqgcH6NhVVD6pcLwdbELlM\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJvbGVnIiwiYXVkIjpbImZvcnVtIiwic2hvcCJdLCJleHAiOjMwMDB9.E1unLeMpVhbgzZmRgLNdQxc3CquymCkeUrYl2IboyCQ",
      "expected": "срок\nок oleg"
     },
     {
      "input": "ochen-dlinnyj-sluchajnyj-sekret-lavki\nshop\n10\n3\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwiYXVkIjoid29ya3Nob3AiLCJleHAiOjMwMDB9.g420PDqLuQTDaZ6nnkb5B87RAPdfBLZPMWS1PfG8jg0\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwiYXVkIjoic2hvcCIsImV4cCI6MzAwMH0.JSKGckdh1NlGT5gMnEXMbPawUgv0bp6OByQtOpWSnno\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJvbGVnIiwiYXVkIjpbImZvcnVtIiwic2hvcCJdLCJleHAiOjMwMDB9.E1unLeMpVhbgzZmRgLNdQxc3CquymCkeUrYl2IboyCQ",
      "expected": "получатель\nподпись\nок oleg"
     }
    ]
   },
   {
    "q": "Напишите часть сервера авторизации, которая меняет код на токен.\n\nВходные данные:\nПервая строка — список выданных кодов в JSON. У каждого поля: code, client (client_id), redirect (адрес возврата), challenge (code_challenge), expires (секунда, с которой код уже не действует).\nВторая — целое число n (от 1 до 20). Дальше n строк-запросов: «время code client redirect verifier» через пробел, время не убывает.\n\nВыходные данные:\nДля каждого запроса одна строка. «invalid_grant», если код неизвестен, уже обменян, просрочен, выдан другому клиенту, адрес возврата не совпал в точности или отпечаток SHA-256 от verifier (base64url без «=») не равен challenge. Иначе «token N», где N — номер выданного токена: 1, 2, 3…\nНеудачная попытка код не гасит. Но если успешно обменянный код прислали ещё раз, выведите «invalid_grant, отозван token N» — первый раз для этого токена, а дальше просто «invalid_grant».",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport hashlib\nimport json\n\ncodes = {c[\"code\"]: c for c in json.loads(input())}\ntokens = {}\nrevoked = set()\n\ndef challenge(verifier):\n    digest = hashlib.sha256(verifier.encode()).digest()\n    return base64.urlsafe_b64encode(digest).rstrip(b\"=\").decode()\n\ndef exchange(now, code, client, redirect, verifier):\n    if code in tokens:\n        if code in revoked:\n            return \"invalid_grant\"\n        revoked.add(code)\n        return f\"invalid_grant, отозван token {tokens[code]}\"\n    item = codes.get(code)\n    if (item is None or int(now) >= item[\"expires\"] or client != item[\"client\"]\n            or redirect != item[\"redirect\"] or challenge(verifier) != item[\"challenge\"]):\n        return \"invalid_grant\"\n    tokens[code] = len(tokens) + 1\n    return f\"token {tokens[code]}\"\n\nfor _ in range(int(input())):\n    print(exchange(*input().split()))",
    "method": "Клиенту всегда отвечаем одним и тем же invalid_grant, а подробности пишем в журнал. Повтор уже обменянного кода означает, что код видел кто-то ещё, поэтому выданный по нему токен отзывают. Адреса сравниваем целиком.",
    "tests": [
     {
      "input": "[{\"code\": \"c1\", \"client\": \"reports\", \"redirect\": \"https://r.example/cb\", \"challenge\": \"E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM\", \"expires\": 60}]\n4\n10 c1 reports https://r.example/cb guess\n12 c1 reports https://r.example/cb dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk\n13 c1 reports https://r.example/cb dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk\n14 c1 reports https://r.example/cb guess",
      "expected": "invalid_grant\ntoken 1\ninvalid_grant, отозван token 1\ninvalid_grant"
     },
     {
      "input": "[{\"code\": \"c1\", \"client\": \"app\", \"redirect\": \"https://a.example/cb\", \"challenge\": \"O_wmlZTvZJIo6adLqwDwQu_JHVrMb77jGjgugNQjiP4\", \"expires\": 60}, {\"code\": \"c2\", \"client\": \"app\", \"redirect\": \"https://a.example/cb\", \"challenge\": \"O_wmlZTvZJIo6adLqwDwQu_JHVrMb77jGjgugNQjiP4\", \"expires\": 60}]\n4\n5 c1 app https://a.example/cb.evil.com v1\n6 c2 other https://a.example/cb v1\n59 c2 app https://a.example/cb v1\n60 c1 app https://a.example/cb v1",
      "expected": "invalid_grant\ninvalid_grant\ntoken 1\ninvalid_grant"
     },
     {
      "input": "[{\"code\": \"a\", \"client\": \"x\", \"redirect\": \"https://x/cb\", \"challenge\": \"O_wmlZTvZJIo6adLqwDwQu_JHVrMb77jGjgugNQjiP4\", \"expires\": 9}, {\"code\": \"b\", \"client\": \"y\", \"redirect\": \"https://y/cb\", \"challenge\": \"-wTctpcOTD0Yc95R_VpQ17tGszgxE2AmZcNQ7EC1-ZA\", \"expires\": 9}]\n3\n1 b y https://y/cb v2\n2 a x https://x/cb v1\n3 zz x https://x/cb v1",
      "expected": "token 1\ntoken 2\ninvalid_grant"
     }
    ]
   },
   {
    "q": "Сделайте выдачу токенов обновления с ротацией и обнаружением кражи.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Дальше n команд:\n«login имя» — человек вошёл, начинается новая цепочка;\n«refresh токен» — обмен токена обновления;\n«logout токен» — выход: отзывается вся цепочка этого токена.\n\nВыходные данные:\nТокены называются r1, r2, r3… в порядке выдачи. Для каждой команды одна строка.\nlogin: «имя r1» — имя и новый токен.\nrefresh: неизвестный токен или цепочка отозвана — «401»; токен уже обменивали — «кража: имя», и вся цепочка отзывается; иначе «имя rN» с новым токеном, старый гаснет.\nlogout: «401», если токен неизвестен или цепочка уже отозвана, иначе «выход: имя».",
    "lang": "python",
    "starter": "",
    "solution": "chain_of = {}\nowners = []\nrevoked = set()\nused = set()\n\ndef issue(chain):\n    token = f\"r{len(chain_of) + 1}\"\n    chain_of[token] = chain\n    return f\"{owners[chain]} {token}\"\n\ndef run(command, value):\n    if command == \"login\":\n        owners.append(value)\n        return issue(len(owners) - 1)\n    chain = chain_of.get(value)\n    if chain is None or chain in revoked:\n        return \"401\"\n    if command == \"logout\":\n        revoked.add(chain)\n        return f\"выход: {owners[chain]}\"\n    if value in used:\n        revoked.add(chain)\n        return f\"кража: {owners[chain]}\"\n    used.add(value)\n    return issue(chain)\n\nfor _ in range(int(input())):\n    print(run(*input().split()))",
    "method": "У каждого входа своя цепочка, поэтому кража на одном устройстве не выбрасывает человека с другого. Погашенный токен не удаляем, а помечаем: иначе повтор был бы похож на неизвестный токен и кражу никто бы не заметил.",
    "tests": [
     {
      "input": "5\nlogin anna\nrefresh r1\nrefresh r2\nrefresh r1\nrefresh r3",
      "expected": "anna r1\nanna r2\nanna r3\nкража: anna\n401"
     },
     {
      "input": "5\nlogin anna\nlogin anna\nlogout r1\nrefresh r1\nrefresh r2",
      "expected": "anna r1\nanna r2\nвыход: anna\n401\nanna r3"
     },
     {
      "input": "4\nlogin oleg\nrefresh r9\nrefresh r1\nlogout r1",
      "expected": "oleg r1\n401\noleg r2\nвыход: oleg"
     }
    ]
   },
   {
    "q": "Проверьте содержимое ID Token при входе «через другой сайт» и найдите пользователя. Подпись уже проверена библиотекой.\n\nВходные данные:\nПервая строка — объект JSON с настройками клиента: issuer, client_id, nonce (какой послали) и now (секунды). Вторая — объект JSON «издатель|sub: местный логин» с уже известными пользователями. Третья — целое число n (от 1 до 10). Дальше n строк — содержимое ID Token, объекты JSON. В нём могут отсутствовать любые поля.\n\nВыходные данные:\nДля каждого токена одна строка, проверки по порядку: «нет поля X» для первого отсутствующего из iss, sub, aud, exp, iat; «издатель»; «получатель», если client_id нет в aud (строка или список); «срок», если now больше или равно exp + 60; «из будущего», если iat больше now + 60; «nonce», если поле отсутствует или не совпало. Затем «вход X» для известного пользователя или «новый», если пары издателя и sub в списке нет.\nЗапас в 60 секунд нужен из-за неточных часов.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nclient = json.loads(input())\nknown = json.loads(input())\nLEEWAY = 60\n\ndef enter(claims):\n    for name in (\"iss\", \"sub\", \"aud\", \"exp\", \"iat\"):\n        if name not in claims:\n            return f\"нет поля {name}\"\n    aud = claims[\"aud\"] if isinstance(claims[\"aud\"], list) else [claims[\"aud\"]]\n    if claims[\"iss\"] != client[\"issuer\"]:\n        return \"издатель\"\n    if client[\"client_id\"] not in aud:\n        return \"получатель\"\n    if client[\"now\"] >= claims[\"exp\"] + LEEWAY:\n        return \"срок\"\n    if claims[\"iat\"] > client[\"now\"] + LEEWAY:\n        return \"из будущего\"\n    if claims.get(\"nonce\") != client[\"nonce\"]:\n        return \"nonce\"\n    login = known.get(f\"{claims['iss']}|{claims['sub']}\")\n    return f\"вход {login}\" if login else \"новый\"\n\nfor _ in range(int(input())):\n    print(enter(json.loads(input())))",
    "method": "Пользователя ищем по паре из издателя и sub: одинаковый sub у разных издателей — это разные люди, а почта может смениться. Почту из токена здесь намеренно не используем, даже если она есть.",
    "tests": [
     {
      "input": "{\"issuer\": \"https://a.example\", \"client_id\": \"reports\", \"nonce\": \"n1\", \"now\": 1000}\n{\"https://a.example|u1\": \"anna\"}\n3\n{\"iss\": \"https://a.example\", \"sub\": \"u1\", \"aud\": \"reports\", \"exp\": 1500, \"iat\": 900, \"nonce\": \"n1\"}\n{\"iss\": \"https://a.example\", \"sub\": \"u2\", \"aud\": [\"x\", \"reports\"], \"exp\": 950, \"iat\": 1050, \"nonce\": \"n1\"}\n{\"iss\": \"https://b.example\", \"sub\": \"u1\", \"aud\": \"reports\", \"exp\": 1500, \"iat\": 900, \"nonce\": \"n1\"}",
      "expected": "вход anna\nновый\nиздатель"
     },
     {
      "input": "{\"issuer\": \"https://a.example\", \"client_id\": \"reports\", \"nonce\": \"n1\", \"now\": 1000}\n{}\n4\n{\"iss\": \"https://a.example\", \"sub\": \"u1\", \"aud\": \"reports-2\", \"exp\": 1500, \"iat\": 900, \"nonce\": \"n1\"}\n{\"iss\": \"https://a.example\", \"sub\": \"u1\", \"aud\": \"reports\", \"exp\": 940, \"iat\": 900, \"nonce\": \"n1\"}\n{\"iss\": \"https://a.example\", \"sub\": \"u1\", \"aud\": \"reports\", \"exp\": 1500, \"iat\": 900}\n{\"iss\": \"https://a.example\", \"aud\": \"reports\"}",
      "expected": "получатель\nсрок\nnonce\nнет поля sub"
     },
     {
      "input": "{\"issuer\": \"https://a.example\", \"client_id\": \"app\", \"nonce\": \"zz\", \"now\": 5000}\n{\"https://a.example|7\": \"oleg\"}\n2\n{\"iss\": \"https://a.example\", \"sub\": \"7\", \"aud\": \"app\", \"exp\": 9000, \"iat\": 5061, \"nonce\": \"zz\"}\n{\"iss\": \"https://a.example\", \"sub\": \"7\", \"aud\": \"app\", \"exp\": 9000, \"iat\": 5060, \"nonce\": \"zz\", \"email\": \"new@a.example\"}",
      "expected": "из будущего\nвход oleg"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Кто может прочитать содержимое JWT с подписью HS256?",
    "o": [
     "Только тот, кто знает секрет",
     "Любой, у кого есть токен",
     "Только сервер, который его выдал",
     "Никто: содержимое зашифровано"
    ],
    "a": 1,
    "e": "Части записаны в base64url, это не шифр. Подпись мешает изменить токен, а не прочитать его."
   },
   {
    "q": "В заголовке токена стоит \"alg\": \"none\". Что делает правильный сервер?",
    "o": [
     "Принимает: стандарт разрешает это значение",
     "Принимает, если срок ещё не вышел",
     "Отклоняет: такого алгоритма нет в его списке",
     "Проверяет его как HS256 с пустым секретом"
    ],
    "a": 2,
    "e": "Разрешённые алгоритмы задаёт сервер в коде. Просьбу из самого токена он не выполняет."
   },
   {
    "q": "Почему токену доступа в виде JWT дают короткий срок?",
    "o": [
     "Длинный срок не помещается в поле exp",
     "Подпись HMAC портится через час",
     "Иначе токен станет слишком длинным",
     "Его трудно отозвать до окончания срока"
    ],
    "a": 3,
    "e": "Сервис проверяет только подпись и не ходит в базу, поэтому об отзыве он не узнает."
   },
   {
    "q": "Токен выдаёт один сервис, а проверяют двадцать. Что выбрать?",
    "o": [
     "HS256: раздать всем один общий секрет",
     "RS256: у проверяющих только открытый ключ",
     "Без подписи: сеть между ними внутренняя",
     "Base64: его умеют читать все языки"
    ],
    "a": 1,
    "e": "При RS256 проверяющий сервис не может сам выпускать токены, даже если его взломали."
   },
   {
    "q": "Что защищает параметр state?",
    "o": [
     "От подбора пароля на странице входа",
     "От подделки подписи в токене",
     "От ответа, который начал кто-то другой",
     "От слишком частых запросов"
    ],
    "a": 2,
    "e": "Клиент сверяет state с сохранённым. Чужой код с другим state он отбросит."
   },
   {
    "q": "Вор перехватил код авторизации. Почему PKCE ему мешает?",
    "o": [
     "Он не знает адрес для обмена кода",
     "Код зашифрован отпечатком S256",
     "Он не знает исходный code_verifier",
     "Сервер проверяет его IP-адрес"
    ],
    "a": 2,
    "e": "По отпечатку code_challenge восстановить code_verifier нельзя, а без него код не обменять."
   },
   {
    "q": "Программа ночью сама выгружает данные, человека нет. Какой способ взять?",
    "o": [
     "Authorization Code",
     "Client Credentials",
     "Implicit",
     "Device Code"
    ],
    "a": 1,
    "e": "Согласие спрашивать не у кого: программа получает токен от своего имени."
   },
   {
    "q": "Уже погашенный токен обновления пришёл снова. Что делает сервер?",
    "o": [
     "Выдаёт тот же ответ, что и раньше",
     "Просит прислать его ещё раз",
     "Отзывает всю цепочку токенов",
     "Продлевает срок старого токена"
    ],
    "a": 2,
    "e": "Токеном владеют двое, и отличить вора нельзя. Поэтому все токены этого входа гасят."
   },
   {
    "q": "Что добавляет OpenID Connect к OAuth 2.0?",
    "o": [
     "Шифрование всех запросов к API",
     "Замену HTTPS на своё соединение",
     "Возможность не указывать client_id",
     "Сведения о том, кто вошёл"
    ],
    "a": 3,
    "e": "Клиент получает ID Token с полями iss, sub, aud и другими. Сам OAuth говорит только о доступе."
   },
   {
    "q": "По чему узнавать пользователя, вошедшего через другой сайт?",
    "o": [
     "По адресу почты",
     "По паре iss и sub",
     "По полю nonce",
     "По имени и фамилии"
    ],
    "a": 1,
    "e": "Почта и имя меняются, nonce новый при каждом входе, а пара iss и sub постоянна."
   }
  ]
 },
 {
  "id": "ap-2-4",
  "body": "## API живёт годами\nСайт вы можете переделать за ночь: утром все увидят новую версию. С API так нельзя. Его вызывают чужие программы, мобильные приложения на телефонах, скрипты партнёров. Их авторы не узнают о ваших планах сами и не обновятся по вашей команде.\n\nПоэтому у взрослого API есть три обещания:\n- **версии** — старые клиенты продолжают работать, когда API развивается;\n- **лимиты** — один шумный клиент не отнимет сервер у всех остальных;\n- **идемпотентность** — повтор запроса не спишет деньги дважды.\n\nВ курсе «Сети и основы Web» вы смотрели на лимиты и повторы глазами клиента. Теперь мы строим сторону сервера.\n\n## Какие изменения ломают клиентов\nИзменение называют **ломающим** (breaking change), если правильно написанный старый клиент после него перестаёт работать.\n\nОбычно безопасно:\n- добавить новый путь или новый метод;\n- добавить **необязательный** параметр запроса;\n- добавить новое поле в ответ;\n- принять то, что раньше считалось ошибкой, например более длинное имя.\n\nЛомает:\n- удалить или переименовать поле ответа;\n- поменять тип: было число `150`, стала строка `\"150\"`;\n- поменять смысл: цена была в рублях, стала в копейках;\n- сделать параметр обязательным;\n- поменять код ответа или адрес;\n- ужесточить проверку: вчера имя из одной буквы принимали, сегодня нет.\n\nЧасть этих правил может проверить программа. Сравним поля ответа до и после:\n```python\nold = {\"id\": \"int\", \"name\": \"str\", \"price\": \"int\"}\nnew = {\"id\": \"int\", \"title\": \"str\", \"price\": \"str\", \"stock\": \"int\"}\n\nfor field, kind in old.items():\n    if field not in new:\n        print(field, \"- поле пропало\")\n    elif new[field] != kind:\n        print(field, \"- тип изменился:\", kind, \"->\", new[field])\nprint(\"добавлены:\", sorted(new.keys() - old.keys()))\n# name - поле пропало\n# price - тип изменился: int -> str\n# добавлены: ['stock', 'title']\n```\nПереименование `name` в `title` для клиента выглядит как удаление. Изменение **смысла** при том же типе программа не заметит, и это самый коварный случай: ошибок нет, а суммы неверные.\n\nКлиент со своей стороны обязан быть терпимым: незнакомые поля ответа пропускать, а не падать. Иначе ломающим окажется любое добавление. Осторожно и с перечислениями: новое значение `status` формально лишь добавление, но клиент с проверкой «либо new, либо paid» на нём споткнётся.\n\n> Лучшая версия — та, которую не пришлось выпускать. Сначала подумайте, нельзя ли добавить новое поле рядом со старым.\n\n## API Versioning: где указать версию\nЕсли без ломающего изменения не обойтись, старое и новое поведение какое-то время живут рядом, и клиент выбирает. Способов указать версию четыре.\n\n**В пути**: `GET /v1/orders`, `GET /v2/orders`. Самый распространённый способ. Версия видна в журнале, в браузере и в примерах, по ней легко направлять запросы. Недостаток: у одного заказа появляются два адреса.\n\n**В заголовке**: `X-API-Version: 2`. Адрес один, но версию легко забыть, а в браузере так просто не проверить.\n\n**В типе данных**: `Accept: application/vnd.shop.v2+json`. Клиент просит представление ресурса определённого вида. Строго по правилам HTTP, но громоздко.\n\n**В параметре**: `GET /orders?version=2`. Просто, но параметр теряется при сборке адреса.\n\nНекоторые API вместо номера берут **дату**: `2026-11-01`. Клиент закрепляет дату, с которой он проверен, и получает поведение на тот день.\n\nГлавное — выбрать один способ для всего API. В адрес попадает только старший номер: `v1`, `v2`. Мелкие совместимые добавления новой версии не требуют.\n\n### Две версии в FastAPI\nРазложим версии по отдельным роутерам. Общая логика одна, различается только вид ответа:\n```python\nfrom fastapi import APIRouter, FastAPI\nfrom fastapi.testclient import TestClient\n\nORDER = {\"id\": 7, \"client\": \"Анна Ким\", \"total_kop\": 150050}\n\nv1 = APIRouter(prefix=\"/v1\")\nv2 = APIRouter(prefix=\"/v2\")\n\n@v1.get(\"/orders/{order_id}\")\ndef order_v1(order_id: int):\n    return {\"id\": ORDER[\"id\"], \"client\": ORDER[\"client\"], \"total\": ORDER[\"total_kop\"] / 100}\n\n@v2.get(\"/orders/{order_id}\")\ndef order_v2(order_id: int):\n    return {\"id\": ORDER[\"id\"], \"client\": {\"name\": ORDER[\"client\"]},\n            \"total\": {\"amount\": ORDER[\"total_kop\"], \"currency\": \"RUB\"}}\n\napp = FastAPI()\napp.include_router(v1)\napp.include_router(v2)\n\nclient = TestClient(app)\nprint(client.get(\"/v1/orders/7\").json())\nprint(client.get(\"/v2/orders/7\").json())\n# {'id': 7, 'client': 'Анна Ким', 'total': 1500.5}\n# {'id': 7, 'client': {'name': 'Анна Ким'}, 'total': {'amount': 150050, 'currency': 'RUB'}}\n```\nНе копируйте весь код в папку `v2`. Данные и расчёты должны быть общими, а версии — тонким слоем, который переводит их в нужный вид. Иначе каждую ошибку придётся чинить дважды.\n\n## Устаревание: как убрать старую версию\nДве версии — это двойные тесты и двойная поддержка. Старую со временем отключают, но предсказуемо:\n- объявляют версию **устаревшей** (deprecated): она работает, но новым клиентам не советуется;\n- называют дату отключения, обычно через 6–12 месяцев;\n- смотрят в журнале, кто ещё ходит по старому адресу, и пишут этим клиентам;\n- после даты отвечают `410 Gone` с подсказкой, куда перейти.\n\nЧтобы программа узнала об этом сама, в каждый ответ старой версии добавляют заголовки:\n```text\nHTTP/1.1 200 OK\nDeprecation: @1798761600\nSunset: Thu, 01 Jul 2027 00:00:00 GMT\nLink: <https://api.example.com/v2/orders>; rel=\"successor-version\"\n```\n`Deprecation` говорит, с какого момента версия устарела. Это число секунд от начала 1970 года со знаком `@` впереди. `Sunset` («закат») — момент отключения в обычном формате дат HTTP. `Link` ведёт на замену. Даты строит стандартная библиотека:\n```python\nfrom datetime import datetime, timezone\nfrom email.utils import format_datetime\n\ndeprecated = datetime(2027, 1, 1, tzinfo=timezone.utc)\nsunset = datetime(2027, 7, 1, tzinfo=timezone.utc)\nprint(f\"Deprecation: @{int(deprecated.timestamp())}\")\nprint(\"Sunset:\", format_datetime(sunset, usegmt=True))\n# Deprecation: @1798761600\n# Sunset: Thu, 01 Jul 2027 00:00:00 GMT\n```\n\n## Rate Limiting на сервере\n**Ограничение частоты** (rate limiting) решает, сколько запросов клиент может сделать за период. Оно спасает от перегрузки, от ошибочного бесконечного цикла у партнёра и замедляет перебор паролей.\n\nСначала решите, **кого** считать. Лучше всего ключ API или пользователь. IP-адрес берут для запросов без входа, но за одним адресом может сидеть целый офис. Можно ставить и несколько лимитов сразу: 10 в секунду и 10 000 в сутки.\n\nПри превышении отвечают `429 Too Many Requests` и говорят, когда вернуться:\n```text\nHTTP/1.1 429 Too Many Requests\nRetry-After: 12\nX-RateLimit-Limit: 100\nX-RateLimit-Remaining: 0\nContent-Type: application/problem+json\n```\n`Retry-After` — стандартный заголовок. Имена `X-RateLimit-…` сложились по привычке и у разных API отличаются, поэтому опишите их в документации. Готовится и общий стандарт с заголовками `RateLimit` и `RateLimit-Policy`.\n\n### Фиксированное окно\nСамый простой счёт: делим время на отрезки и считаем запросы в каждом. Номер окна — целая часть от деления:\n```python\ncounts = {}\n\ndef allow(client, now, limit=3, period=60):\n    window = (client, now // period)\n    counts[window] = counts.get(window, 0) + 1\n    return counts[window] <= limit\n\nprint([allow(\"anna\", t) for t in [57, 58, 59, 59, 60, 61, 62]])\n# [True, True, True, False, True, True, True]\n```\nВидите слабое место? С 57-й по 62-ю секунду прошло шесть запросов при лимите «три в минуту»: окно сменилось, и счётчик обнулился. На стыке окон проходит до двух лимитов. Часто это терпимо, зато хранится всего одно число на клиента.\n\n## Token Bucket: ведро с жетонами\nВедро с жетонами вы уже видели в курсе о сетях: жетоны капают с постоянной скоростью, запрос забирает один, пустое ведро означает отказ. Размер ведра — это допустимый всплеск, скорость — средняя нагрузка.\n\nСерверу нужно ещё две вещи. Первая — **цена** запроса: тяжёлый отчёт может стоить пять жетонов, а чтение одной записи — один. Вторая — ответ на вопрос «когда вернуться»: не хватает `cost - tokens` жетонов, делим на скорость и округляем вверх:\n```python\nimport math\n\nclass TokenBucket:\n    def __init__(self, size, rate):\n        self.size, self.rate = size, rate       # rate - жетонов в секунду\n        self.tokens, self.last = size, 0\n\n    def take(self, now, cost=1):\n        self.tokens = min(self.size, self.tokens + (now - self.last) * self.rate)\n        self.last = now\n        if self.tokens >= cost:\n            self.tokens -= cost\n            return 0                            # можно\n        return math.ceil((cost - self.tokens) / self.rate)\n\nbucket = TokenBucket(size=10, rate=0.5)\nprint(bucket.take(0, cost=8))      # 0\nprint(bucket.take(0, cost=5))      # 6\nprint(bucket.take(6, cost=5))      # 0\n```\nВо втором вызове осталось 2 жетона, не хватает трёх, по половинке в секунду это 6 секунд. На отказ жетоны не тратятся.\n\n### Лимит как зависимость FastAPI\n```python\nimport time\nfrom fastapi import Depends, FastAPI, Header, HTTPException\nfrom fastapi.testclient import TestClient\n\nbuckets = {}\n\ndef limit(x_api_key: str = Header()):\n    size, rate, now = 2, 0.1, time.monotonic()\n    tokens, last = buckets.get(x_api_key, (size, now))\n    tokens = min(size, tokens + (now - last) * rate)\n    if tokens < 1:\n        buckets[x_api_key] = (tokens, now)\n        wait = int((1 - tokens) / rate) + 1\n        raise HTTPException(429, \"Слишком много запросов\", headers={\"Retry-After\": str(wait)})\n    buckets[x_api_key] = (tokens - 1, now)\n\napp = FastAPI()\n\n@app.get(\"/v1/orders\", dependencies=[Depends(limit)])\ndef orders():\n    return []\n\nclient = TestClient(app)\nfor key in [\"anna\", \"anna\", \"anna\", \"boris\"]:\n    r = client.get(\"/v1/orders\", headers={\"X-API-Key\": key})\n    print(key, r.status_code, r.headers.get(\"Retry-After\"))\n# anna 200 None\n# anna 200 None\n# anna 429 10\n# boris 200 None\n```\nУ каждого ключа своё ведро, поэтому Борис не страдает от Анны. Часы взяты `time.monotonic()`: они не прыгают при переводе системного времени.\n\nЗдесь счётчики лежат в памяти процесса. Если приложение запущено в четырёх процессах, у каждого свой словарь, и настоящий лимит вчетверо больше. В рабочих системах счётчики держат в общем быстром хранилище, обычно в Redis, или ставят лимит раньше, на Nginx или шлюзе.\n\n## Idempotency: повтор без последствий\nОперация **идемпотентна**, если после повторного запроса состояние сервера такое же, как после первого. `GET`, `PUT` и `DELETE` такими задуманы. `POST /payments` — нет: два запроса, два платежа.\n\nА повторы будут. Пользователь дважды нажал кнопку, телефон потерял сеть после отправки, библиотека повторила запрос сама. Сервер не может отличить «клиент хочет второй платёж» от «клиент не получил ответ». Клиент должен сказать это сам.\n\n## Ключ идемпотентности\nКлиент создаёт случайный номер операции **до первой попытки** и шлёт его со всеми повторами:\n```text\nPOST /v1/payments\nIdempotency-Key: 5f0c2c1e-8f0b-4f0e-9a51-2b1d6a7c9e10\nContent-Type: application/json\n\n{\"order_id\": 7, \"amount\": 150050}\n```\nСервер хранит для каждого ключа отпечаток запроса и готовый ответ. Возможны пять случаев:\n- ключа нет, а он обязателен — `400`;\n- ключ новый — выполнить и запомнить ответ;\n- ключ знаком, тело то же — вернуть **сохранённый** ответ, ничего не выполняя;\n- ключ знаком, тело другое — `422`: клиент ошибся и использовал номер повторно;\n- первый запрос с этим ключом ещё выполняется — `409`, пусть клиент повторит позже.\n\nОтпечаток — это хеш тела. Чтобы порядок ключей JSON не мешал, тело сначала приводят к одному виду:\n```python\nimport hashlib\nimport json\n\nsaved = {}\npayments = []\n\ndef fingerprint(body):\n    text = json.dumps(body, sort_keys=True, separators=(\",\", \":\"))\n    return hashlib.sha256(text.encode()).hexdigest()\n\ndef pay(key, body):\n    if not key:\n        return 400, \"нужен Idempotency-Key\"\n    mark = fingerprint(body)\n    if key in saved:\n        old_mark, answer = saved[key]\n        return answer if old_mark == mark else (422, \"ключ уже использован\")\n    payments.append(body[\"amount\"])\n    answer = (201, f\"платёж {len(payments)}\")\n    saved[key] = (mark, answer)\n    return answer\n\nprint(pay(\"k1\", {\"order_id\": 7, \"amount\": 500}))     # (201, 'платёж 1')\nprint(pay(\"k1\", {\"amount\": 500, \"order_id\": 7}))     # (201, 'платёж 1')\nprint(pay(\"k1\", {\"order_id\": 7, \"amount\": 900}))     # (422, 'ключ уже использован')\nprint(pay(\"k2\", {\"order_id\": 7, \"amount\": 500}))     # (201, 'платёж 2')\nprint(payments)                                      # [500, 500]\n```\n\n### Что важно в настоящем сервисе\nМежду проверкой «ключа ещё нет» и записью ответа проходит время. Два одинаковых запроса, пришедших одновременно, оба увидят пустоту и оба заплатят. Поэтому сначала **занимают** ключ: вставляют строку в таблицу с уникальным столбцом. Кто вставил, тот и работает, второй получит ошибку уникальности:\n```python\nimport sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE keys (client TEXT, key TEXT, status TEXT, UNIQUE (client, key))\")\n\ndef reserve(client, key):\n    try:\n        with db:\n            db.execute(\"INSERT INTO keys VALUES (?, ?, 'в работе')\", (client, key))\n        return True\n    except sqlite3.IntegrityError:\n        return False\n\nprint(reserve(\"anna\", \"k1\"))      # True\nprint(reserve(\"anna\", \"k1\"))      # False\nprint(reserve(\"boris\", \"k1\"))     # True\n```\nКлюч хранят вместе с клиентом, иначе один клиент случайно или нарочно получит чужой ответ. Ключи не вечны: их держат, например, сутки. Ответ с ошибкой проверки можно не запоминать: ничего не выполнено, пусть клиент исправит данные.\n\n## Типичные ошибки\n- Переименовали поле в `v1`, потому что «так красивее», и сломали чужие приложения.\n- Новая версия ради каждого добавленного поля: через год их двенадцать.\n- Старую версию отключили без даты и без предупреждения.\n- Ответ `429` без `Retry-After`: клиенты угадывают и приходят слишком рано.\n- Лимит в памяти процесса при нескольких процессах.\n- Новый ключ идемпотентности на каждую попытку: сервер видит разные операции.\n- Сначала выполнили платёж, потом проверили ключ.\n\n## Итоги\n- Добавлять обычно безопасно; удалять, переименовывать и менять смысл — ломающее изменение.\n- Версию чаще всего пишут в пути, и способ один на весь API.\n- `Deprecation`, `Sunset` и `Link` предупреждают об отключении, `410` сообщает о нём.\n- Лимит считают на клиента; отказ — это `429` и `Retry-After`.\n- Фиксированное окно простое, но пропускает двойной всплеск на стыке; ведро с жетонами ровнее и умеет цену запроса.\n- Ключ идемпотентности создаёт клиент, а сервер хранит отпечаток тела и ответ.",
  "tasks": [
   {
    "q": "Определите версию API по пути запроса. Версия — это первая часть пути вида «v» и целое число: /v2/orders. Если первая часть пути выглядит иначе, версии нет.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк, в каждой путь запроса: начинается с «/», без пробелов.\n\nВыходные данные:\nДля каждого пути — номер версии (целое число) или слова «нет версии».",
    "lang": "python",
    "starter": "",
    "solution": "for _ in range(int(input())):\n    first = input().split(\"/\")[1]\n    if first[:1] == \"v\" and first[1:].isdigit():\n        print(int(first[1:]))\n    else:\n        print(\"нет версии\")",
    "method": "Путь начинается с косой черты, поэтому после split нулевая часть пустая, а нужная имеет индекс 1. Проверка isdigit отсекает слова вроде videos и запись v без числа. Срез first[:1] не падает и на пустой строке.",
    "tests": [
     {
      "input": "3\n/v1/orders\n/v12/clients/5\n/orders",
      "expected": "1\n12\nнет версии"
     },
     {
      "input": "4\n/videos/7\n/v/orders\n/v2\n/",
      "expected": "нет версии\nнет версии\n2\nнет версии"
     },
     {
      "input": "2\n/api/v3/orders\n/v03/orders",
      "expected": "нет версии\n3"
     }
    ]
   },
   {
    "q": "Найдите ломающие изменения в ответе API. Даны поля старого и нового ответа. Клиента ломают пропавшее поле и поле, у которого сменился тип. Новые поля безопасны.\n\nВходные данные:\nПервая строка — поля старого ответа через пробел, каждое в виде «имя:тип». Вторая строка — поля нового ответа в том же виде. В каждой строке от 1 до 20 полей.\n\nВыходные данные:\nПо одной строке на каждое ломающее изменение в порядке полей старого ответа: «имя: удалено» или «имя: старый_тип -> новый_тип». Если таких изменений нет, выведите «совместимо».",
    "lang": "python",
    "starter": "",
    "solution": "def read():\n    return dict(part.split(\":\") for part in input().split())\n\nold, new = read(), read()\nproblems = []\nfor name, kind in old.items():\n    if name not in new:\n        problems.append(f\"{name}: удалено\")\n    elif new[name] != kind:\n        problems.append(f\"{name}: {kind} -> {new[name]}\")\nprint(\"\\n\".join(problems) or \"совместимо\")",
    "method": "Перебираем именно старые поля: о них знают клиенты. Переименованное поле видно как удалённое. Список собираем целиком, чтобы в конце понять, был ли он пустым.",
    "tests": [
     {
      "input": "id:int name:str price:int\nid:int title:str price:str stock:int",
      "expected": "name: удалено\nprice: int -> str"
     },
     {
      "input": "id:int name:str\nname:str id:int phone:str",
      "expected": "совместимо"
     },
     {
      "input": "code:str\nid:int",
      "expected": "code: удалено"
     }
    ]
   },
   {
    "q": "Напишите заголовки ответа старой версии API, которую скоро отключат. Версия устарела в момент 1798761600 (секунды от начала 1970 года). Её отключат в четверг, 1 июля 2027 года, в 00:00:00 по Гринвичу. Замена находится по адресу https://api.example.com/v2/orders.\n\nЧто нужно написать:\nТри заголовка HTTP, каждый на своей строке: «Deprecation» с моментом устаревания, «Sunset» с датой отключения в формате дат HTTP и «Link» с адресом замены и отношением successor-version.",
    "lang": "text",
    "starter": "Deprecation: \nSunset: \nLink:",
    "solution": "Deprecation: @1798761600\nSunset: Thu, 01 Jul 2027 00:00:00 GMT\nLink: <https://api.example.com/v2/orders>; rel=\"successor-version\"",
    "method": "В Deprecation перед числом секунд стоит знак @. В Sunset другая запись: день недели, число из двух цифр, английское сокращение месяца, год, время и GMT. В Link адрес пишут в угловых скобках, а отношение — после точки с запятой.",
    "tests": [
     {
      "check": "has(/^deprecation:\\s*@1798761600\\s*$/im)",
      "label": "Deprecation: число секунд со знаком @"
     },
     {
      "check": "has(/^sunset:\\s*Thu, 01 Jul 2027 00:00:00 GMT\\s*$/im)",
      "label": "Sunset: дата отключения в формате HTTP"
     },
     {
      "check": "has(/^link:\\s*<https:\\/\\/api\\.example\\.com\\/v2\\/orders\\/?>\\s*;\\s*rel\\s*=\\s*\"?successor-version\"?\\s*$/im)",
      "label": "Link: адрес замены и successor-version"
     }
    ]
   },
   {
    "q": "Выберите, что ответить на запрос определённой версии. Сервер знает версии от 1 до last. Версии меньше first уже отключены. Клиент без версии получает последнюю.\n\nВходные данные:\nПервая строка — целые числа first и last через пробел (1 ≤ first ≤ last ≤ 50). Вторая строка — целое число n (от 1 до 20). Далее n строк: значение заголовка с версией или знак «-», если заголовка нет.\n\nВыходные данные:\nДля каждого запроса одна строка: «200 vN» (N — выбранная версия), «410» для отключённой версии или «400» для неизвестной версии и для значения, которое не является целым положительным числом.",
    "lang": "python",
    "starter": "",
    "solution": "first, last = map(int, input().split())\nfor _ in range(int(input())):\n    value = input().strip()\n    if value == \"-\":\n        print(f\"200 v{last}\")\n    elif not value.isdigit() or not 1 <= int(value) <= last:\n        print(\"400\")\n    elif int(value) < first:\n        print(\"410\")\n    else:\n        print(f\"200 v{int(value)}\")",
    "method": "Сначала отсутствие заголовка, затем неправильные значения и только потом отключённые версии. Код 410 честно говорит: такая версия была, но её больше нет. Версия, которой никогда не было, — ошибка клиента, то есть 400.",
    "tests": [
     {
      "input": "2 4\n5\n3\n-\n1\n5\nдва",
      "expected": "200 v3\n200 v4\n410\n400\n400"
     },
     {
      "input": "1 1\n3\n1\n0\n-",
      "expected": "200 v1\n400\n200 v1"
     },
     {
      "input": "3 3\n3\n2\n3\n-3",
      "expected": "410\n200 v3\n400"
     }
    ]
   },
   {
    "q": "Ограничьте частоту запросов фиксированным окном. Окно номер w включает секунды от w·period до (w+1)·period − 1. У каждого клиента в каждом окне свой счётчик, и первые limit запросов проходят.\n\nВходные данные:\nПервая строка — целые числа limit и period через пробел (от 1 до 1000). Вторая строка — целое число n (от 1 до 50). Далее n строк «секунда клиент» по возрастанию времени: целое число от 0 и имя без пробелов.\n\nВыходные данные:\nДля каждого запроса строка «200 R», где R — сколько запросов у клиента осталось в этом окне, или «429 S», где S — сколько секунд до начала следующего окна.",
    "lang": "python",
    "starter": "",
    "solution": "limit, period = map(int, input().split())\ncounts = {}\nfor _ in range(int(input())):\n    second, client = input().split()\n    second = int(second)\n    window = (client, second // period)\n    used = counts.get(window, 0)\n    if used < limit:\n        counts[window] = used + 1\n        print(\"200\", limit - used - 1)\n    else:\n        print(\"429\", period - second % period)",
    "method": "Номер окна даёт целочисленное деление, а остаток показывает, сколько секунд окна уже прошло. Ключ словаря — пара из клиента и номера окна, поэтому обнулять счётчики не нужно. Число S — это готовое значение заголовка Retry-After.",
    "tests": [
     {
      "input": "2 60\n5\n0 anna\n10 anna\n15 anna\n15 boris\n60 anna",
      "expected": "200 1\n200 0\n429 45\n200 1\n200 1"
     },
     {
      "input": "1 10\n4\n9 a\n10 a\n19 a\n20 a",
      "expected": "200 0\n200 0\n429 1\n200 0"
     },
     {
      "input": "3 5\n2\n7 x\n8 x",
      "expected": "200 2\n200 1"
     }
    ]
   },
   {
    "q": "Сделайте ведро с жетонами, в котором запросы стоят по-разному. В начале, в секунду 0, ведро полное. Каждую секунду добавляется rate жетонов, но не больше размера ведра. Запрос проходит, если жетонов не меньше его цены, и забирает их. При отказе жетоны не тратятся.\n\nВходные данные:\nПервая строка — целые числа size и rate через пробел (от 1 до 1000). Вторая строка — целое число n (от 1 до 50). Далее n строк «секунда цена» по возрастанию времени, целые числа; цена от 1 до size.\n\nВыходные данные:\nДля каждого запроса строка «ok T», где T — сколько жетонов осталось, или «wait S», где S — наименьшее целое число секунд, через которое жетонов хватит.",
    "lang": "python",
    "starter": "",
    "solution": "size, rate = map(int, input().split())\ntokens, last = size, 0\nfor _ in range(int(input())):\n    now, cost = map(int, input().split())\n    tokens = min(size, tokens + (now - last) * rate)\n    last = now\n    if tokens >= cost:\n        tokens -= cost\n        print(\"ok\", tokens)\n    else:\n        need = cost - tokens\n        print(\"wait\", (need + rate - 1) // rate)",
    "method": "Жетоны досчитываются в момент запроса, таймер не нужен. Время последнего пересчёта обновляется и при отказе, иначе одни и те же секунды учтутся дважды. Деление с округлением вверх для целых чисел — это прибавить делитель минус один и разделить нацело.",
    "tests": [
     {
      "input": "10 2\n4\n0 8\n0 5\n2 5\n20 10",
      "expected": "ok 2\nwait 2\nok 1\nok 0"
     },
     {
      "input": "5 3\n3\n0 5\n0 4\n1 4",
      "expected": "ok 0\nwait 2\nwait 1"
     },
     {
      "input": "3 1\n3\n100 1\n101 3\n101 1",
      "expected": "ok 2\nok 0\nwait 1"
     }
    ]
   },
   {
    "q": "Переведите заказ из внутреннего вида в ответы двух версий API. В версии 1 поле client — строка с именем, а total — сумма в рублях дробным числом. В версии 2 client — объект с полем name, а total — объект с полями amount (копейки) и currency (всегда RUB).\n\nВходные данные:\nПервая строка — версия: 1 или 2. Вторая строка — объект JSON с полями id (целое число), client (строка) и total_kop (целое число копеек от 0).\n\nВыходные данные:\nОдна строка — объект JSON с полями в порядке id, client, total. Формат такой, как у json.dumps с параметром ensure_ascii=False. Другие поля внутреннего объекта в ответ не попадают.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nversion = input().strip()\norder = json.loads(input())\nif version == \"1\":\n    answer = {\"id\": order[\"id\"], \"client\": order[\"client\"], \"total\": order[\"total_kop\"] / 100}\nelse:\n    answer = {\"id\": order[\"id\"], \"client\": {\"name\": order[\"client\"]},\n              \"total\": {\"amount\": order[\"total_kop\"], \"currency\": \"RUB\"}}\nprint(json.dumps(answer, ensure_ascii=False))",
    "method": "Данные хранятся один раз, а версия — только тонкий слой, который собирает ответ. Поля перечислены явно: служебные данные, например себестоимость, не утекут наружу.",
    "tests": [
     {
      "input": "1\n{\"id\": 7, \"client\": \"Анна\", \"total_kop\": 150050, \"margin\": 20}",
      "expected": "{\"id\": 7, \"client\": \"Анна\", \"total\": 1500.5}"
     },
     {
      "input": "2\n{\"id\": 7, \"client\": \"Анна\", \"total_kop\": 150050, \"margin\": 20}",
      "expected": "{\"id\": 7, \"client\": {\"name\": \"Анна\"}, \"total\": {\"amount\": 150050, \"currency\": \"RUB\"}}"
     },
     {
      "input": "1\n{\"total_kop\": 9900, \"client\": \"ООО Ромашка\", \"id\": 1}",
      "expected": "{\"id\": 1, \"client\": \"ООО Ромашка\", \"total\": 99.0}"
     }
    ]
   },
   {
    "q": "Обработайте платежи с ключом идемпотентности. Новый платёж получает следующий номер: 1, 2, 3 и так далее. Повтор с тем же ключом и тем же телом возвращает прежний номер. Тела JSON считаются одинаковыми, если равны как объекты, порядок полей не важен.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30). Далее n строк: ключ без пробелов или знак «-», если ключа нет, затем пробел и тело — объект JSON.\n\nВыходные данные:\nДля каждого запроса строка: «400» без ключа, «201 N» для нового платежа, «201 N повтор» для повтора, «422» для знакомого ключа с другим телом.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nsaved = {}\nfor _ in range(int(input())):\n    key, text = input().split(\" \", 1)\n    body = json.loads(text)\n    if key == \"-\":\n        print(\"400\")\n    elif key not in saved:\n        number = len(saved) + 1\n        saved[key] = (body, number)\n        print(\"201\", number)\n    elif saved[key][0] == body:\n        print(\"201\", saved[key][1], \"повтор\")\n    else:\n        print(\"422\")",
    "method": "Тело отделяем от ключа через split с ограничением 1, потому что внутри JSON есть пробелы. Словари Python сравниваются без учёта порядка ключей. В настоящем сервисе вместо самого тела хранят его хеш.",
    "tests": [
     {
      "input": "4\nk1 {\"order\": 7, \"amount\": 500}\nk1 {\"amount\": 500, \"order\": 7}\nk2 {\"order\": 7, \"amount\": 500}\nk1 {\"order\": 7, \"amount\": 900}",
      "expected": "201 1\n201 1 повтор\n201 2\n422"
     },
     {
      "input": "3\n- {\"amount\": 1}\na {\"amount\": 1}\n- {\"amount\": 1}",
      "expected": "400\n201 1\n400"
     },
     {
      "input": "3\na {\"amount\": 1}\na {\"amount\": \"1\"}\na {\"amount\": 1}",
      "expected": "201 1\n422\n201 1 повтор"
     }
    ]
   },
   {
    "q": "Учтите, что платёж выполняется не мгновенно, а ключи хранятся ограниченное время. Запрос занимает ключ на work секунд, затем ответ готов. Запись о ключе живёт ttl секунд от начала первого запроса, после этого ключ снова считается новым.\n\nВходные данные:\nПервая строка — целые числа work и ttl через пробел (1 ≤ work < ttl ≤ 100000). Вторая строка — целое число n (от 1 до 30). Далее n строк «секунда ключ» по возрастанию времени.\n\nВыходные данные:\nДля каждого запроса одно слово: «start» — началась новая операция, «409» — с начала операции прошло меньше work секунд, «saved» — возвращён сохранённый ответ.",
    "lang": "python",
    "starter": "",
    "solution": "work, ttl = map(int, input().split())\nstarted = {}\nfor _ in range(int(input())):\n    now, key = input().split()\n    now = int(now)\n    if key not in started or now - started[key] >= ttl:\n        started[key] = now\n        print(\"start\")\n    elif now - started[key] < work:\n        print(\"409\")\n    else:\n        print(\"saved\")",
    "method": "Всё решает возраст записи. Сначала проверяем, есть ли она и не истекла ли: тогда операция начинается заново и время обновляется. Затем отличаем незаконченную операцию от готовой. Время начала при повторах не меняется, иначе ключ не истечёт никогда.",
    "tests": [
     {
      "input": "5 100\n5\n0 a\n3 a\n5 a\n99 a\n100 a",
      "expected": "start\n409\nsaved\nsaved\nstart"
     },
     {
      "input": "2 10\n4\n1 x\n1 x\n2 y\n4 x",
      "expected": "start\n409\nstart\nsaved"
     },
     {
      "input": "10 20\n3\n0 k\n19 k\n25 k",
      "expected": "start\nsaved\nstart"
     }
    ]
   },
   {
    "q": "Соберите вход в платёжный API. Каждый запрос проходит проверки строго по порядку: версия, ключ идемпотентности, лимит. Версия v1 отключена, работает только v2. Знакомый ключ этого же клиента сразу даёт сохранённый ответ и лимит не тратит. Новая операция тратит одну единицу лимита клиента, всего их limit, они не восстанавливаются. При отказе по лимиту ключ не запоминается.\n\nВходные данные:\nПервая строка — целое число limit (от 1 до 100). Вторая строка — целое число n (от 1 до 50). Далее n строк «версия клиент ключ» через пробел: версия v1 или v2, имя и ключ без пробелов.\n\nВыходные данные:\nДля каждого запроса одно слово: «410», «replay», «429» или «201». В последней строке — «выполнено K», где K — число ответов 201.",
    "lang": "python",
    "starter": "",
    "solution": "limit = int(input())\nsaved = set()\nused = {}\nfor _ in range(int(input())):\n    version, client, key = input().split()\n    if version == \"v1\":\n        print(\"410\")\n    elif (client, key) in saved:\n        print(\"replay\")\n    elif used.get(client, 0) >= limit:\n        print(\"429\")\n    else:\n        used[client] = used.get(client, 0) + 1\n        saved.add((client, key))\n        print(\"201\")\nprint(\"выполнено\", len(saved))",
    "method": "Ключ хранится в паре с клиентом: одинаковый ключ у другого клиента — другая операция. Повтор проверяется раньше лимита, иначе клиент, у которого пропал ответ, не узнает судьбу платежа. Ключ запоминается только после выполнения, поэтому после отказа 429 с ним можно прийти снова.",
    "tests": [
     {
      "input": "1\n5\nv2 anna k1\nv2 anna k1\nv2 anna k2\nv2 boris k1\nv1 anna k3",
      "expected": "201\nreplay\n429\n201\n410\nвыполнено 2"
     },
     {
      "input": "2\n3\nv1 a x\nv1 a x\nv1 b y",
      "expected": "410\n410\n410\nвыполнено 0"
     },
     {
      "input": "2\n4\nv2 a x\nv2 a y\nv2 a z\nv2 a x",
      "expected": "201\n201\n429\nreplay\nвыполнено 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какое изменение API ломает существующих клиентов?",
    "o": [
     "Поле ответа name переименовали в title",
     "В ответ добавили новое поле stock",
     "Добавили новый путь /v1/reports",
     "Добавили необязательный параметр sort"
    ],
    "a": 0,
    "e": "Клиент читает поле name, а его больше нет. Добавления правильно написанный клиент просто не замечает."
   },
   {
    "q": "Цена была в рублях, стала в копейках, тип поля прежний. Чем это опасно?",
    "o": [
     "Ошибок не будет, но суммы станут неверными",
     "Клиенты сразу получат код ответа 422",
     "Ничем: тип остался тем же самым",
     "JSON с копейками нельзя разобрать"
    ],
    "a": 0,
    "e": "Изменение смысла при том же типе не заметит ни программа сравнения, ни клиент. Это ломающее изменение."
   },
   {
    "q": "Главное преимущество версии в пути, например /v2/orders?",
    "o": [
     "Она шифрует запрос от посторонних",
     "Сервер может не хранить старый код",
     "Клиенты обновляются автоматически",
     "Её видно в адресе, журнале и примерах"
    ],
    "a": 3,
    "e": "По адресу сразу понятно, какую версию вызвали, и запросы легко направлять. Поэтому способ самый распространённый."
   },
   {
    "q": "Что сообщает заголовок Sunset?",
    "o": [
     "Когда истекает срок кеша у браузера",
     "Когда обновится счётчик лимита",
     "Когда ресурс или версия будет отключена",
     "Когда версия была выпущена впервые"
    ],
    "a": 2,
    "e": "Sunset — дата отключения. О самом факте устаревания говорит Deprecation."
   },
   {
    "q": "Версию API отключили год назад. Какой ответ честнее всего?",
    "o": [
     "200 OK с пустым телом ответа",
     "410 Gone с адресом новой версии",
     "500 Internal Server Error",
     "429 Too Many Requests"
    ],
    "a": 1,
    "e": "Код 410 означает: ресурс был, но убран навсегда. Подсказка поможет клиенту перейти."
   },
   {
    "q": "В чём слабое место фиксированного окна?",
    "o": [
     "На стыке окон проходит почти двойной лимит",
     "Оно хранит время каждого запроса отдельно",
     "Оно не умеет различать разных клиентов",
     "После отказа клиент блокируется навсегда"
    ],
    "a": 0,
    "e": "Лимит можно истратить в конце одного окна и ещё раз в начале следующего."
   },
   {
    "q": "Что задают размер ведра и скорость в token bucket?",
    "o": [
     "Допустимый всплеск и среднюю нагрузку",
     "Число клиентов и срок действия ключа",
     "Длину ответа и время ожидания",
     "Размер очереди и число процессов"
    ],
    "a": 0,
    "e": "Полное ведро можно потратить разом, а дальше темп определяет скорость пополнения."
   },
   {
    "q": "Приложение запущено в четырёх процессах, лимит 100 хранится в словаре в памяти. Сколько запросов может пройти?",
    "o": [
     "До 400: у каждого процесса свой счётчик",
     "Ровно 100: словарь общий для процессов",
     "До 25: лимит делится на все процессы",
     "Ни одного: словарь не работает вместе с процессами"
    ],
    "a": 0,
    "e": "Память процессов раздельная. Общий счётчик держат, например, в Redis."
   },
   {
    "q": "Когда клиент должен создать ключ идемпотентности?",
    "o": [
     "Заново перед каждой новой попыткой",
     "После получения ответа от сервера",
     "Один раз на всё время работы программы",
     "Один раз до первой попытки операции"
    ],
    "a": 3,
    "e": "Все повторы одной операции должны нести один ключ. Новая операция получает новый."
   },
   {
    "q": "Пришёл знакомый ключ идемпотентности, но сумма в теле другая. Что делает сервер?",
    "o": [
     "Отвечает 422 и ничего не выполняет",
     "Возвращает ответ на первый запрос",
     "Выполняет платёж с новой суммой",
     "Удаляет ключ и ждёт третьей попытки"
    ],
    "a": 0,
    "e": "Один ключ — одна операция. Другое тело означает ошибку в клиенте, и молчать о ней нельзя."
   }
  ]
 }
]);
