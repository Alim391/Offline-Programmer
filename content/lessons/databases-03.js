addLessons("databases", [
  {
    "id": "databases-91-1",
    "body": "Реляционные базы данных, которые мы изучали до сих пор, хранят данные в таблицах с жёсткой схемой. Но есть большой класс задач, где удобнее другие модели: документы JSON со вложенными полями, простые пары «ключ — значение» в памяти, графы, временные ряды. Такие СУБД называют **NoSQL** («not only SQL»). В этом уроке разберём самую популярную документную базу — **MongoDB**, работу с ней из Python (PyMongo и асинхронный Motor), CRUD-операции, конвейер агрегации, индексы и транзакции, а в конце познакомимся с **Redis** — хранилищем «ключ — значение» в оперативной памяти. Во втором уроке Redis разберём подробно.\n\nВсе автопроверяемые задачи урока решаются на чистом Python: мы моделируем идеи MongoDB словарями и списками. Настоящий код для MongoDB приведён в теории и в задачах без автопроверки — его можно запустить, установив сервер MongoDB и пакет `pymongo`.\n\n## Document Databases: документные базы данных\nДокументная база хранит не строки таблиц, а **документы** — самодостаточные записи в формате, похожем на JSON. Один документ может содержать вложенные объекты и массивы:\n\n```text\n{\n  \"_id\": 1,\n  \"name\": \"Анна\",\n  \"age\": 28,\n  \"address\": {\"city\": \"Москва\", \"street\": \"Тверская\"},\n  \"skills\": [\"python\", \"sql\", \"docker\"]\n}\n```\n\nВ реляционной базе для этих данных понадобились бы три таблицы (пользователи, адреса, навыки) и JOIN. В документной всё, что обычно читается вместе, лежит вместе — один запрос возвращает объект целиком.\n\nГлавные отличия от реляционной модели:\n- **гибкая схема** — документы одной коллекции могут иметь разный набор полей; новое поле добавляется без `ALTER TABLE`;\n- **вложенность** — объекты и массивы внутри документа вместо отдельных таблиц;\n- **денормализация** — данные часто дублируются ради скорости чтения (например, имя автора хранится прямо в статье);\n- **горизонтальное масштабирование** — коллекцию легко разделить между серверами (шардинг) по ключу;\n- JOIN есть (`$lookup`), но им пользуются реже, чем в SQL.\n\nКогда документная база подходит хорошо: каталоги товаров с разными характеристиками, профили пользователей, логи и события, контент CMS, данные мобильных приложений. Когда хуже: сложные отчёты с множеством связей, бухгалтерия, где важны строгие ограничения и транзакции между многими сущностями.\n\n> Гибкая схема не означает «никакой схемы». Структуру данных всё равно нужно продумать, просто проверяет её ваше приложение (или JSON Schema-валидатор коллекции), а не СУБД.\n\nДругие виды NoSQL коротко:\n- **ключ — значение** (Redis, Memcached) — словарь в памяти, очень быстрый;\n- **колоночные** (Cassandra, ClickHouse) — для огромных объёмов записей и аналитики;\n- **графовые** (Neo4j) — узлы и связи, запросы по путям в графе.\n\n## MongoDB\nMongoDB — документная СУБД с открытым исходным кодом. Документы хранятся в формате **BSON** (Binary JSON): это JSON плюс дополнительные типы — `ObjectId`, даты, 64-битные целые, `Decimal128`, двоичные данные.\n\nИерархия хранения: **сервер → базы данных → коллекции → документы**. Сравнение с SQL:\n- база данных — база данных;\n- коллекция — таблица;\n- документ — строка;\n- поле — столбец;\n- `_id` — первичный ключ;\n- встроенный документ или `$lookup` — JOIN.\n\nЗапуск и консоль `mongosh`:\n\n```bash\ndocker run -d --name mongo -p 27017:27017 mongo:7\nmongosh \"mongodb://localhost:27017\"\n```\n\n```javascript\nuse shop                                   // переключиться на базу (создаётся при первой записи)\ndb.users.insertOne({name: \"Анна\", age: 28})\ndb.users.find({age: {$gte: 18}})\nshow collections\n```\n\n### Поле _id и ObjectId\nУ каждого документа есть обязательное поле `_id`, уникальное в коллекции. Если его не передать, драйвер сгенерирует `ObjectId` — 12 байт: 4 байта времени создания, 5 случайных байт и 3 байта счётчика. Поэтому ObjectId примерно упорядочены по времени, и из них можно достать дату создания.\n\n```python\nfrom bson import ObjectId\noid = ObjectId()\nprint(oid)                    # 665f1c2e8a1b2c3d4e5f6a7b (каждый раз новый)\nprint(oid.generation_time)    # 2024-06-04 12:30:06+00:00\n```\n\n## Collections: коллекции\nКоллекция — набор документов, обычно однотипных (пользователи, заказы). Коллекция создаётся автоматически при первой вставке. Явно её создают, когда нужны параметры: валидация схемы, ограниченный размер (capped collection), временные ряды.\n\n```javascript\ndb.createCollection(\"users\", {\n  validator: {$jsonSchema: {\n    bsonType: \"object\",\n    required: [\"name\", \"email\"],\n    properties: {age: {bsonType: \"int\", minimum: 0}}\n  }}\n})\n```\n\nИмена коллекций принято писать во множественном числе и строчными буквами: `users`, `orders`, `order_items`.\n\n## Documents: документы\nДокумент — упорядоченный набор пар «поле: значение». Ограничения: максимальный размер документа 16 МБ, имена полей не должны начинаться с `$` и содержать точку (точка используется в запросах как разделитель вложенности).\n\nК вложенным полям обращаются через **точечную нотацию**: `\"address.city\"`, а к элементу массива — по номеру: `\"skills.0\"`.\n\n```javascript\ndb.users.find({\"address.city\": \"Москва\"})\n```\n\nТу же логику легко смоделировать на Python — пройти по частям пути:\n\n```python\ndef get_path(doc, path):\n    cur = doc\n    for part in path.split(\".\"):\n        if isinstance(cur, list) and part.isdigit():\n            idx = int(part)\n            cur = cur[idx] if idx < len(cur) else None\n        elif isinstance(cur, dict):\n            cur = cur.get(part)\n        else:\n            return None\n    return cur\n\nuser = {\"name\": \"Анна\", \"address\": {\"city\": \"Москва\"}, \"skills\": [\"python\", \"sql\"]}\nprint(get_path(user, \"address.city\"))   # Москва\nprint(get_path(user, \"skills.1\"))       # sql\nprint(get_path(user, \"phone.home\"))     # None\n```\n\n### Встраивание или ссылки\nГлавный вопрос проектирования — встроить связанные данные в документ или хранить их отдельно со ссылкой по `_id`:\n- **встраивать**, если данные читаются вместе и их немного: адрес пользователя, позиции заказа, комментарии к короткому посту;\n- **ссылаться**, если связанных данных неограниченно много (миллионы комментариев) или они часто меняются независимо (товар, на который ссылаются заказы).\n\n## PyMongo\n**PyMongo** — официальный синхронный драйвер MongoDB для Python (`pip install pymongo`). Документы в Python — это обычные словари.\n\n```python\nfrom pymongo import MongoClient\n\nclient = MongoClient(\"mongodb://localhost:27017\")\ndb = client[\"shop\"]           # или client.shop\nusers = db[\"users\"]           # коллекция\n\nresult = users.insert_one({\"name\": \"Анна\", \"age\": 28})\nprint(result.inserted_id)     # ObjectId('665f...')\n\ndoc = users.find_one({\"name\": \"Анна\"})\nprint(doc[\"age\"])             # 28\nclient.close()\n```\n\n`MongoClient` держит внутри пул соединений и потокобезопасен: создавайте его один раз на всё приложение, а не на каждый запрос.\n\n## Motor\n**Motor** — асинхронный драйвер для asyncio (`pip install motor`), нужен в асинхронных фреймворках вроде FastAPI. API почти такой же, как у PyMongo, только операции ввода-вывода нужно ждать через `await`. В новых версиях PyMongo есть и собственный асинхронный клиент `AsyncMongoClient` — он постепенно заменяет Motor.\n\n```python\nimport asyncio\nfrom motor.motor_asyncio import AsyncIOMotorClient\n\nasync def main():\n    client = AsyncIOMotorClient(\"mongodb://localhost:27017\")\n    users = client.shop.users\n    await users.insert_one({\"name\": \"Борис\", \"age\": 35})\n    async for doc in users.find({\"age\": {\"$gt\": 30}}):\n        print(doc[\"name\"])        # Борис\n    print(await users.count_documents({}))\n\nasyncio.run(main())\n```\n\n> Курсор `find()` в Motor не выполняет запрос сразу — данные приходят по мере итерации `async for` или вызова `await cursor.to_list(length=100)`.\n\n## CRUD: создание, чтение, изменение, удаление\n### Create: вставка\n```python\nusers.insert_one({\"name\": \"Вера\", \"age\": 22, \"city\": \"Казань\"})\nusers.insert_many([\n    {\"name\": \"Глеб\", \"age\": 17, \"city\": \"Москва\"},\n    {\"name\": \"Дина\", \"age\": 31, \"city\": \"Москва\"},\n])\n```\nВставка документа с уже существующим `_id` вызывает `DuplicateKeyError`.\n\n### Read: фильтры запросов\n`find(filter, projection)` возвращает курсор, `find_one` — один документ или `None`. Фильтр — тоже документ:\n\n```python\nusers.find({\"city\": \"Москва\"})                          # равенство\nusers.find({\"age\": {\"$gte\": 18, \"$lt\": 30}})            # диапазон\nusers.find({\"city\": {\"$in\": [\"Москва\", \"Казань\"]}})     # одно из значений\nusers.find({\"$or\": [{\"age\": {\"$lt\": 18}}, {\"city\": \"Казань\"}]})\nusers.find({\"phone\": {\"$exists\": False}})               # поля нет\nusers.find({\"skills\": \"python\"})                        # массив содержит элемент\n```\n\nОператоры сравнения: `$eq`, `$ne`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$nin`. Логические: `$and`, `$or`, `$nor`, `$not`. Несколько условий в одном документе-фильтре объединяются через И.\n\nВажная особенность: если поле — массив, условие на равенство срабатывает, когда **хотя бы один элемент** массива подходит.\n\nПроекция выбирает поля, а методы курсора сортируют и ограничивают выдачу:\n\n```python\ncursor = (users.find({\"city\": \"Москва\"}, {\"_id\": 0, \"name\": 1, \"age\": 1})\n               .sort(\"age\", -1)        # 1 — по возрастанию, -1 — по убыванию\n               .skip(10).limit(10))    # пагинация\nfor doc in cursor:\n    print(doc)                         # {'name': 'Дина', 'age': 31}\n```\n\nВот как фильтр с операторами сравнения можно смоделировать на Python — ровно это делают задачи урока:\n\n```python\nOPS = {\"$gt\": lambda a, b: a is not None and a > b,\n       \"$gte\": lambda a, b: a is not None and a >= b,\n       \"$lt\": lambda a, b: a is not None and a < b,\n       \"$in\": lambda a, b: a in b}\n\ndef matches(doc, flt):\n    for field, cond in flt.items():\n        value = doc.get(field)\n        if isinstance(cond, dict):\n            if not all(OPS[op](value, arg) for op, arg in cond.items()):\n                return False\n        elif value != cond:\n            return False\n    return True\n\ndocs = [{\"name\": \"Анна\", \"age\": 28}, {\"name\": \"Глеб\", \"age\": 17}]\nprint([d[\"name\"] for d in docs if matches(d, {\"age\": {\"$gte\": 18}})])   # ['Анна']\n```\n\n### Update: изменение\nОператоры обновления меняют часть документа, не перезаписывая его целиком:\n\n```python\nusers.update_one({\"name\": \"Анна\"}, {\"$set\": {\"city\": \"Сочи\"}, \"$inc\": {\"age\": 1}})\nres = users.update_many({\"city\": \"Москва\"}, {\"$push\": {\"tags\": \"msk\"}})\nprint(res.matched_count, res.modified_count)   # 2 2\nusers.update_one({\"name\": \"Ева\"}, {\"$set\": {\"age\": 40}}, upsert=True)  # вставит, если не найдено\nusers.replace_one({\"name\": \"Вера\"}, {\"name\": \"Вера\", \"age\": 23})          # замена целиком\n```\n\nОсновные операторы: `$set` (установить), `$unset` (удалить поле), `$inc` (прибавить число), `$push` (добавить в массив), `$addToSet` (добавить, если такого элемента ещё нет), `$pull` (удалить из массива), `$rename`.\n\n> Типичная ошибка — забыть оператор: `update_one(f, {\"age\": 30})`. PyMongo выдаст ошибку, потому что документ обновления должен состоять из операторов вида `$set`. Для полной замены есть `replace_one`.\n\n`matched_count` — сколько документов подошло под фильтр, `modified_count` — сколько реально изменилось (если значение уже было таким же, документ не считается изменённым).\n\n### Delete: удаление\n```python\nusers.delete_one({\"name\": \"Глеб\"})\nres = users.delete_many({\"age\": {\"$lt\": 18}})\nprint(res.deleted_count)\n```\n`delete_many({})` удалит все документы коллекции — будьте осторожны с пустым фильтром.\n\n## Aggregation Pipeline: конвейер агрегации\nДля отчётов и вычислений MongoDB использует **конвейер агрегации** — список стадий, каждая из которых получает поток документов, преобразует его и передаёт следующей. Это аналог `WHERE`, `GROUP BY`, `ORDER BY` и `JOIN` в SQL.\n\n```python\npipeline = [\n    {\"$match\": {\"status\": \"paid\"}},                          # WHERE\n    {\"$group\": {\"_id\": \"$city\",                              # GROUP BY city\n                \"orders\": {\"$sum\": 1},                       # COUNT(*)\n                \"revenue\": {\"$sum\": \"$amount\"}}},            # SUM(amount)\n    {\"$sort\": {\"revenue\": -1}},                              # ORDER BY revenue DESC\n    {\"$limit\": 3},\n]\nfor row in db.orders.aggregate(pipeline):\n    print(row)    # {'_id': 'Москва', 'orders': 5, 'revenue': 12500}\n```\n\nОсновные стадии:\n- `$match` — фильтр (тот же синтаксис, что у `find`); ставьте его как можно раньше, чтобы работать с меньшим числом документов и использовать индексы;\n- `$group` — группировка по `_id` с аккумуляторами `$sum`, `$avg`, `$min`, `$max`, `$push`, `$addToSet`, `$first`;\n- `$project` / `$addFields` — выбрать или вычислить поля;\n- `$sort`, `$skip`, `$limit` — порядок и пагинация;\n- `$unwind` — «развернуть» массив: один документ с массивом из трёх элементов превращается в три документа;\n- `$lookup` — левое соединение с другой коллекцией;\n- `$count` — посчитать документы.\n\nСтрока со знаком доллара в значении (`\"$amount\"`) — это **ссылка на поле** текущего документа, а не текст.\n\nПример с `$unwind`: какие теги самые популярные?\n\n```python\npipeline = [\n    {\"$unwind\": \"$tags\"},\n    {\"$group\": {\"_id\": \"$tags\", \"n\": {\"$sum\": 1}}},\n    {\"$sort\": {\"n\": -1, \"_id\": 1}},\n]\n```\n\nТот же конвейер на чистом Python для понимания — каждая стадия является функцией «список документов → список документов»:\n\n```python\nposts = [{\"tags\": [\"sql\", \"python\"]}, {\"tags\": [\"python\"]}, {\"tags\": []}]\nunwound = [{**p, \"tags\": t} for p in posts for t in p[\"tags\"]]\ncounts = {}\nfor d in unwound:\n    counts[d[\"tags\"]] = counts.get(d[\"tags\"], 0) + 1\nresult = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))\nprint(result)    # [('python', 2), ('sql', 1)]\n```\n\n`$lookup` соединяет коллекции:\n\n```python\ndb.orders.aggregate([\n    {\"$lookup\": {\"from\": \"users\", \"localField\": \"user_id\",\n                 \"foreignField\": \"_id\", \"as\": \"user\"}},\n    {\"$unwind\": \"$user\"},\n    {\"$project\": {\"amount\": 1, \"user.name\": 1}},\n])\n```\n\n## Indexes: индексы\nБез индекса MongoDB просматривает каждый документ коллекции (**COLLSCAN**). Индекс — отсортированная структура (B-дерево) по значениям поля со ссылками на документы; с ним поиск становится **IXSCAN** и просматривает только подходящие ключи. Индекс по `_id` создаётся автоматически.\n\n```python\nfrom pymongo import ASCENDING, DESCENDING\n\nusers.create_index(\"email\", unique=True)                     # уникальный индекс\nusers.create_index([(\"city\", ASCENDING), (\"age\", DESCENDING)])  # составной\ndb.sessions.create_index(\"created_at\", expireAfterSeconds=3600) # TTL-индекс\nprint(users.index_information())\n\nplan = users.find({\"email\": \"a@x.ru\"}).explain()\nprint(plan[\"queryPlanner\"][\"winningPlan\"])   # ... 'stage': 'IXSCAN' ...\n```\n\nЧто важно знать:\n- **уникальный индекс** запрещает два документа с одинаковым значением — вставка дубликата даёт `DuplicateKeyError`;\n- **составной индекс** `(city, age)` помогает запросам по `city` и по `city + age`, но не запросам только по `age` (правило левого префикса, как в SQL);\n- **TTL-индекс** автоматически удаляет документы через заданное время — удобно для сессий и временных кодов;\n- индекс по полю-массиву (multikey) индексирует каждый элемент массива;\n- индексы ускоряют чтение, но замедляют запись и занимают память — не создавайте их «на всякий случай».\n\n> Проверяйте запросы через `explain(\"executionStats\")`: поле `totalDocsExamined` показывает, сколько документов просмотрено. Если оно намного больше числа найденных — нужен индекс.\n\n## MongoDB Transactions: транзакции\nОперация над **одним документом** в MongoDB всегда атомарна — включая изменения вложенных полей и массивов. Поэтому при хорошем дизайне (всё связанное — в одном документе) транзакции часто не нужны.\n\nКогда нужно атомарно изменить несколько документов (перевод денег между двумя счетами), используют **многодокументные транзакции**. Они работают только в replica set или шардированном кластере (одиночный сервер для разработки запускают как replica set из одного узла).\n\n```python\nfrom pymongo import MongoClient\n\nclient = MongoClient(\"mongodb://localhost:27017/?replicaSet=rs0\")\naccounts = client.bank.accounts\n\ndef transfer(session, src, dst, amount):\n    acc = accounts.find_one({\"_id\": src}, session=session)\n    if acc[\"balance\"] < amount:\n        raise ValueError(\"недостаточно средств\")   # транзакция будет отменена\n    accounts.update_one({\"_id\": src}, {\"$inc\": {\"balance\": -amount}}, session=session)\n    accounts.update_one({\"_id\": dst}, {\"$inc\": {\"balance\": amount}}, session=session)\n\nwith client.start_session() as session:\n    session.with_transaction(lambda s: transfer(s, \"A\", \"B\", 100))\n```\n\n`with_transaction` сам вызывает `commit`, а при исключении — `abort`; при временных ошибках (конфликт записи) он повторяет функцию. Каждую операцию внутри транзакции нужно выполнять с параметром `session=session` — иначе она пройдёт вне транзакции. Транзакции дороже обычных операций и ограничены по времени (по умолчанию 60 секунд), поэтому держите их короткими.\n\n## Redis\n**Redis** (REmote DIctionary Server) — хранилище «ключ — значение», которое держит все данные в оперативной памяти. Поэтому операции занимают микросекунды. Данные при этом можно сохранять на диск (снимки RDB и журнал AOF).\n\nЗначение по ключу — не только строка, а одна из структур данных: строка, список, множество, хеш, упорядоченное множество, поток. Типичные применения:\n- **кеш** перед медленной базой или API;\n- хранение **сессий** и токенов с временем жизни;\n- **счётчики** и ограничение частоты запросов (rate limiting);\n- **очереди** задач (например, брокер для Celery);\n- **таблицы лидеров** на упорядоченных множествах;\n- **pub/sub** — рассылка сообщений между сервисами.\n\n```bash\ndocker run -d --name redis -p 6379:6379 redis:7\nredis-cli\n127.0.0.1:6379> SET greeting \"Привет\"\nOK\n127.0.0.1:6379> GET greeting\n\"Привет\"\n127.0.0.1:6379> INCR visits\n(integer) 1\n127.0.0.1:6379> EXPIRE greeting 60\n(integer) 1\n```\n\nИз Python Redis используют через пакет `redis` (`pip install redis`):\n\n```python\nimport redis\n\nr = redis.Redis(host=\"localhost\", port=6379, decode_responses=True)\nr.set(\"user:1:name\", \"Анна\", ex=3600)   # ключ живёт час\nprint(r.get(\"user:1:name\"))             # Анна\nprint(r.incr(\"page:views\"))             # 1\n```\n\nИмена ключей принято строить через двоеточие: `тип:id:поле` — `user:42:cart`, `session:abc123`.\n\nMongoDB и Redis часто работают вместе: MongoDB — основное хранилище, Redis — быстрый кеш и счётчики. Подробно все типы данных Redis, транзакции, pub/sub и кеширование разберём в следующем уроке.\n\n## Итоги\n- документная база хранит JSON-подобные документы с гибкой схемой; коллекция — аналог таблицы;\n- PyMongo — синхронный драйвер, Motor — асинхронный; документы в Python — словари;\n- CRUD: `insert_one/many`, `find/find_one` с операторами `$gt`, `$in`, `$or`, `update_one/many` с `$set`, `$inc`, `$push`, `delete_one/many`;\n- конвейер агрегации — цепочка стадий `$match`, `$group`, `$sort`, `$unwind`, `$lookup`;\n- индексы превращают COLLSCAN в IXSCAN; уникальные индексы защищают от дубликатов;\n- операции над одним документом атомарны, для нескольких документов есть транзакции через сессии;\n- Redis — быстрое хранилище «ключ — значение» в памяти для кеша, счётчиков и очередей.",
    "tasks": [
      {
        "q": "Точечная нотация, как в MongoDB: к вложенным полям документа обращаются через точку («address.city»), а к элементам массива — по номеру («skills.0»). Для каждого пути найдите значение в документе.\n\nВходные данные:\nВ первой строке — документ в формате JSON (объект; внутри могут быть вложенные объекты и массивы). Далее — пути, по одному в строке; последняя строка — слово END. Путь — имена полей через точку; часть пути из одних цифр означает номер элемента массива (нумерация с 0).\n\nВыходные данные:\nДля каждого пути одна строка «путь = значение», где значение напечатано через json.dumps(значение, ensure_ascii=False): строки — в двойных кавычках, null, числа, объекты и массивы — в формате JSON. Если такого пути нет (нет ключа, номер за пределами массива, или по пути встретились строка или число, внутрь которых спуститься нельзя), выведите «путь = нет поля».",
        "lang": "python",
        "starter": "",
        "solution": "import json\n\ndoc = json.loads(input())\nMISSING = object()\n\ndef get_path(cur, path):\n    for part in path.split(\".\"):\n        if isinstance(cur, dict):\n            if part not in cur:\n                return MISSING\n            cur = cur[part]\n        elif isinstance(cur, list) and part.isdigit():\n            idx = int(part)\n            if idx >= len(cur):\n                return MISSING\n            cur = cur[idx]\n        else:\n            return MISSING\n    return cur\n\nwhile True:\n    path = input()\n    if path == \"END\":\n        break\n    value = get_path(doc, path)\n    if value is MISSING:\n        print(f\"{path} = нет поля\")\n    else:\n        print(f\"{path} = {json.dumps(value, ensure_ascii=False)}\")",
        "method": "Путь делим по точкам и спускаемся по частям: в словаре берём ключ, в списке — элемент по индексу (только если часть пути состоит из цифр). Если текущее значение — строка или число, спускаться дальше некуда. Отдельный объект-маркер MISSING нужен, чтобы отличать «поля нет» от поля со значением null (None). Именно так MongoDB понимает запросы вида {\"address.city\": ...}.",
        "tests": [
          {
            "input": "{\"name\": \"Анна\", \"address\": {\"city\": \"Москва\", \"zip\": \"101000\"}, \"skills\": [\"python\", \"sql\"]}\naddress.city\nskills.1\nskills.5\nphone\nEND",
            "expected": "address.city = \"Москва\"\nskills.1 = \"sql\"\nskills.5 = нет поля\nphone = нет поля"
          },
          {
            "input": "{\"a\": {\"b\": {\"c\": [10, {\"d\": null}]}}}\na.b.c.1.d\na.b.c.0\na.b.c.0.x\na.b\nEND",
            "expected": "a.b.c.1.d = null\na.b.c.0 = 10\na.b.c.0.x = нет поля\na.b = {\"c\": [10, {\"d\": null}]}"
          },
          {
            "input": "{\"title\": \"Пост\", \"tags\": [], \"meta\": {\"likes\": 0}}\ntitle.0\ntags.0\nmeta.likes\nmeta\nEND",
            "expected": "title.0 = нет поля\ntags.0 = нет поля\nmeta.likes = 0\nmeta = {\"likes\": 0}"
          }
        ]
      },
      {
        "q": "Смоделируйте вставку документов в коллекцию MongoDB (insert_one) с проверкой уникальности поля _id.\n\nПравила: если в документе нет поля _id, ему присваивается следующее значение счётчика (счётчик начинается с 1 и увеличивается только тогда, когда _id назначается автоматически). Если документ с таким же _id уже есть, документ не вставляется. _id сравниваются с учётом типа: строка \"1\" и число 1 — разные значения.\n\nВходные данные:\nНесколько строк, в каждой — документ в формате JSON (объект). Последняя строка — слово END.\n\nВыходные данные:\nДля каждого документа одна строка: «inserted _id=значение», если он вставлен, или «DuplicateKeyError: _id=значение», если такой _id уже есть (значение печатается как есть, строки без кавычек). Затем — число документов в коллекции. Затем все вставленные документы в порядке вставки, каждый в своей строке через json.dumps(doc, ensure_ascii=False); поле _id стоит первым, остальные поля — в исходном порядке.",
        "lang": "python",
        "starter": "",
        "solution": "import json\n\ncollection = {}\ncounter = 0\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    doc = json.loads(line)\n    if \"_id\" not in doc:\n        counter += 1\n        doc = {\"_id\": counter, **doc}\n    else:\n        doc = {\"_id\": doc[\"_id\"], **{k: v for k, v in doc.items() if k != \"_id\"}}\n    key = json.dumps(doc[\"_id\"])\n    if key in collection:\n        print(f\"DuplicateKeyError: _id={doc['_id']}\")\n        continue\n    collection[key] = doc\n    print(f\"inserted _id={doc['_id']}\")\nprint(len(collection))\nfor doc in collection.values():\n    print(json.dumps(doc, ensure_ascii=False))",
        "method": "Как и драйвер MongoDB, мы добавляем _id, только если его нет, и ставим его первым полем. Коллекцию храним в словаре по ключу _id — так проверка дубликата занимает O(1), как поиск по уникальному индексу _id. Ключом словаря служит json.dumps(_id), чтобы строковый \"1\" и число 1 считались разными значениями. Словарь Python сохраняет порядок вставки.",
        "tests": [
          {
            "input": "{\"name\": \"Анна\"}\n{\"name\": \"Борис\"}\n{\"_id\": 1, \"name\": \"Вера\"}\n{\"_id\": \"x\", \"name\": \"Глеб\"}\nEND",
            "expected": "inserted _id=1\ninserted _id=2\nDuplicateKeyError: _id=1\ninserted _id=x\n3\n{\"_id\": 1, \"name\": \"Анна\"}\n{\"_id\": 2, \"name\": \"Борис\"}\n{\"_id\": \"x\", \"name\": \"Глеб\"}"
          },
          {
            "input": "{\"_id\": 5, \"v\": 1}\n{\"v\": 2}\n{\"_id\": 5, \"v\": 3}\nEND",
            "expected": "inserted _id=5\ninserted _id=1\nDuplicateKeyError: _id=5\n2\n{\"_id\": 5, \"v\": 1}\n{\"_id\": 1, \"v\": 2}"
          },
          {
            "input": "{\"_id\": \"1\"}\n{\"a\": [1, 2]}\n{\"_id\": 1}\n{\"_id\": \"1\", \"dup\": true}\nEND",
            "expected": "inserted _id=1\ninserted _id=1\nDuplicateKeyError: _id=1\nDuplicateKeyError: _id=1\n2\n{\"_id\": \"1\"}\n{\"_id\": 1, \"a\": [1, 2]}"
          }
        ]
      },
      {
        "q": "Реализуйте фильтр find с операторами сравнения, как в MongoDB.\n\nУсловие фильтра для поля — либо просто значение (равенство), либо объект с операторами: $eq, $ne, $gt, $gte, $lt, $lte, $in (значение из списка), $nin (значения нет в списке), $exists (true — поле есть, false — поля нет). Все условия фильтра должны выполняться одновременно (И). Правила:\n- если поля в документе нет, $eq, $gt, $gte, $lt, $lte и $in ложны, а $ne и $nin истинны;\n- $gt, $gte, $lt, $lte истинны, только если значение поля того же типа, что и аргумент (число с числом, строка со строкой);\n- если значение поля — список, равенство и $in выполняются, когда подходит хотя бы один элемент списка.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк — документы в формате JSON, у каждого есть строковое поле name. Последняя строка — фильтр в формате JSON (объект).\n\nВыходные данные:\nОдна строка — значения name подходящих документов через пробел в исходном порядке. Если не подошёл ни один документ, выведите «нет документов».",
        "lang": "python",
        "starter": "",
        "solution": "import json\n\nMISSING = object()\n\ndef as_values(v):\n    return v if isinstance(v, list) else [v]\n\ndef eq(v, x):\n    return v is not MISSING and (v == x or (isinstance(v, list) and x in v))\n\ndef cmp(v, x, fn):\n    return v is not MISSING and type(v) == type(x) and fn(v, x)\n\ndef check(v, op, arg):\n    if op == \"$eq\":\n        return eq(v, arg)\n    if op == \"$ne\":\n        return not eq(v, arg)\n    if op == \"$gt\":\n        return cmp(v, arg, lambda a, b: a > b)\n    if op == \"$gte\":\n        return cmp(v, arg, lambda a, b: a >= b)\n    if op == \"$lt\":\n        return cmp(v, arg, lambda a, b: a < b)\n    if op == \"$lte\":\n        return cmp(v, arg, lambda a, b: a <= b)\n    if op == \"$in\":\n        return any(eq(v, x) for x in arg)\n    if op == \"$nin\":\n        return not any(eq(v, x) for x in arg)\n    if op == \"$exists\":\n        return (v is not MISSING) == arg\n    raise ValueError(op)\n\ndef matches(doc, flt):\n    for field, cond in flt.items():\n        v = doc.get(field, MISSING)\n        if isinstance(cond, dict):\n            if not all(check(v, op, arg) for op, arg in cond.items()):\n                return False\n        elif not eq(v, cond):\n            return False\n    return True\n\ndocs = [json.loads(input()) for _ in range(int(input()))]\nflt = json.loads(input())\nnames = [d[\"name\"] for d in docs if matches(d, flt)]\nprint(\" \".join(names) if names else \"нет документов\")",
        "method": "Фильтр — словарь «поле → условие». Если условие — словарь, каждый его ключ — оператор, и все они должны выполниться; иначе это простое равенство. Отсутствующее поле отличаем маркером MISSING, а не None, потому что null в документе — это реальное значение. Для массивов MongoDB проверяет «хотя бы один элемент», поэтому eq смотрит и на сам список, и на вхождение в него. Сравнения $gt/$lt выполняются только для значений одного типа — так MongoDB не сравнивает строку с числом.",
        "tests": [
          {
            "input": "5\n{\"name\": \"Анна\", \"age\": 28, \"city\": \"Москва\"}\n{\"name\": \"Борис\", \"age\": 17, \"city\": \"Казань\"}\n{\"name\": \"Вера\", \"age\": 35, \"city\": \"Москва\"}\n{\"name\": \"Глеб\", \"city\": \"Москва\"}\n{\"name\": \"Дина\", \"age\": 22, \"city\": \"Сочи\"}\n{\"city\": \"Москва\", \"age\": {\"$gte\": 18, \"$lt\": 30}}",
            "expected": "Анна"
          },
          {
            "input": "4\n{\"name\": \"a\", \"tags\": [\"sql\", \"python\"]}\n{\"name\": \"b\", \"tags\": [\"go\"]}\n{\"name\": \"c\"}\n{\"name\": \"d\", \"tags\": \"python\", \"phone\": null}\n{\"tags\": {\"$in\": [\"python\", \"rust\"]}, \"phone\": {\"$exists\": false}}",
            "expected": "a"
          },
          {
            "input": "4\n{\"name\": \"x\", \"role\": \"admin\", \"score\": 10}\n{\"name\": \"y\", \"role\": \"user\", \"score\": 5}\n{\"name\": \"z\", \"score\": 7}\n{\"name\": \"w\", \"role\": \"guest\", \"score\": \"9\"}\n{\"role\": {\"$nin\": [\"admin\", \"guest\"]}, \"score\": {\"$gt\": 6}}",
            "expected": "z"
          }
        ]
      },
      {
        "q": "Реализуйте фильтр с логическими операторами и точечной нотацией.\n\nКлюч фильтра — либо путь к полю (например, «age» или «address.city»), либо логический оператор $and, $or, $nor, значение которого — список вложенных фильтров ($and — все подходят, $or — хотя бы один, $nor — ни один). Условие для поля — значение (равенство; отсутствующее поле не равно ничему) или объект с операторами $gt, $gte, $lt, $lte, $ne. Отсутствующее поле не проходит $gt, $gte, $lt, $lte, а $ne для него истинен. Все ключи фильтра должны выполняться одновременно.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк — документы в формате JSON, у каждого есть строковое поле name. Последняя строка — фильтр в формате JSON.\n\nВыходные данные:\nДве строки: в первой — значения name подходящих документов, отсортированные по алфавиту, через запятую с пробелом («, »); во второй — их количество. Если не подошёл ни один документ, первая строка пустая, а во второй — 0.",
        "lang": "python",
        "starter": "",
        "solution": "import json\n\nMISSING = object()\n\ndef get_path(doc, path):\n    cur = doc\n    for part in path.split(\".\"):\n        if isinstance(cur, dict) and part in cur:\n            cur = cur[part]\n        else:\n            return MISSING\n    return cur\n\nOPS = {\n    \"$gt\": lambda a, b: a > b,\n    \"$gte\": lambda a, b: a >= b,\n    \"$lt\": lambda a, b: a < b,\n    \"$lte\": lambda a, b: a <= b,\n}\n\ndef cond_ok(v, cond):\n    if not isinstance(cond, dict):\n        return v is not MISSING and v == cond\n    for op, arg in cond.items():\n        if op == \"$ne\":\n            if v is not MISSING and v == arg:\n                return False\n        elif v is MISSING or not OPS[op](v, arg):\n            return False\n    return True\n\ndef matches(doc, flt):\n    for key, cond in flt.items():\n        if key == \"$and\":\n            ok = all(matches(doc, f) for f in cond)\n        elif key == \"$or\":\n            ok = any(matches(doc, f) for f in cond)\n        elif key == \"$nor\":\n            ok = not any(matches(doc, f) for f in cond)\n        else:\n            ok = cond_ok(get_path(doc, key), cond)\n        if not ok:\n            return False\n    return True\n\ndocs = [json.loads(input()) for _ in range(int(input()))]\nflt = json.loads(input())\nnames = sorted(d[\"name\"] for d in docs if matches(d, flt))\nprint(\", \".join(names))\nprint(len(names))",
        "method": "Логические операторы рекурсивны: $and требует, чтобы подошли все вложенные фильтры, $or — хотя бы один, $nor — ни один. Поэтому matches вызывает сама себя для каждого элемента списка. Ключи без доллара — пути к полям: get_path спускается по вложенным словарям. Все ключи верхнего уровня фильтра объединяются через И, как в MongoDB.",
        "tests": [
          {
            "input": "4\n{\"name\": \"Анна\", \"age\": 28, \"address\": {\"city\": \"Москва\"}}\n{\"name\": \"Борис\", \"age\": 16, \"address\": {\"city\": \"Казань\"}}\n{\"name\": \"Вера\", \"age\": 40, \"address\": {\"city\": \"Сочи\"}}\n{\"name\": \"Глеб\", \"age\": 15}\n{\"$or\": [{\"address.city\": \"Москва\"}, {\"age\": {\"$lt\": 18}}]}",
            "expected": "Анна, Борис, Глеб\n3"
          },
          {
            "input": "4\n{\"name\": \"a\", \"price\": 100, \"stock\": {\"qty\": 0}}\n{\"name\": \"b\", \"price\": 50, \"stock\": {\"qty\": 5}}\n{\"name\": \"c\", \"price\": 500, \"stock\": {\"qty\": 2}}\n{\"name\": \"d\", \"price\": 70}\n{\"$and\": [{\"price\": {\"$gte\": 60}}, {\"stock.qty\": {\"$gt\": 0}}]}",
            "expected": "c\n1"
          },
          {
            "input": "3\n{\"name\": \"p\", \"status\": \"new\"}\n{\"name\": \"q\", \"status\": \"done\"}\n{\"name\": \"r\"}\n{\"$nor\": [{\"status\": \"done\"}], \"status\": {\"$ne\": \"archived\"}}",
            "expected": "p, r\n2"
          }
        ]
      },
      {
        "q": "Выполните update_many — изменение всех документов, подходящих под фильтр, операторами обновления MongoDB:\n- $set — установить значения полей;\n- $unset — удалить поля (значение в операторе не важно);\n- $inc — прибавить число к полю (если поля нет, оно создаётся со значением приращения);\n- $push — добавить значение в конец массива (если поля нет, создаётся массив из одного элемента);\n- $addToSet — добавить значение в массив, только если его там ещё нет (если поля нет, создаётся массив).\nОператоры применяются в том порядке, в каком записаны в документе обновления. Новые поля добавляются в конец документа.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк — документы в формате JSON. Следующая строка — фильтр в формате JSON: только равенство по полям верхнего уровня (поле должно быть в документе и равняться значению); пустой фильтр {} подходит всем документам. Последняя строка — документ обновления в формате JSON.\n\nВыходные данные:\nПервая строка — «matched=M modified=K», где M — число подошедших документов, K — число документов, которые после обновления действительно изменились. Затем все n документов (не только изменённые) в исходном порядке, каждый в своей строке через json.dumps(doc, ensure_ascii=False).",
        "lang": "python",
        "starter": "",
        "solution": "import json, copy\n\ndocs = [json.loads(input()) for _ in range(int(input()))]\nflt = json.loads(input())\nupdate = json.loads(input())\n\ndef apply(doc, update):\n    for op, fields in update.items():\n        for f, v in fields.items():\n            if op == \"$set\":\n                doc[f] = v\n            elif op == \"$unset\":\n                doc.pop(f, None)\n            elif op == \"$inc\":\n                doc[f] = doc.get(f, 0) + v\n            elif op == \"$push\":\n                doc.setdefault(f, []).append(v)\n            elif op == \"$addToSet\":\n                arr = doc.setdefault(f, [])\n                if v not in arr:\n                    arr.append(v)\n\nmatched = modified = 0\nfor doc in docs:\n    if all(doc.get(k) == v and k in doc for k, v in flt.items()):\n        matched += 1\n        before = copy.deepcopy(doc)\n        apply(doc, update)\n        if doc != before:\n            modified += 1\nprint(f\"matched={matched} modified={modified}\")\nfor doc in docs:\n    print(json.dumps(doc, ensure_ascii=False))",
        "method": "Документ обновления состоит из операторов, каждый применяется к перечисленным полям. Чтобы честно посчитать modified_count, перед изменением делаем глубокую копию документа (copy.deepcopy — иначе массивы останутся общими) и сравниваем результат с ней: $set того же значения или $addToSet существующего элемента документ не меняют. Новые поля, созданные $set или $inc, добавляются в конец документа — как в MongoDB.",
        "tests": [
          {
            "input": "3\n{\"name\": \"Анна\", \"city\": \"Москва\", \"visits\": 1}\n{\"name\": \"Борис\", \"city\": \"Казань\"}\n{\"name\": \"Вера\", \"city\": \"Москва\", \"visits\": 5, \"tmp\": true}\n{\"city\": \"Москва\"}\n{\"$inc\": {\"visits\": 1}, \"$unset\": {\"tmp\": \"\"}, \"$push\": {\"tags\": \"msk\"}}",
            "expected": "matched=2 modified=2\n{\"name\": \"Анна\", \"city\": \"Москва\", \"visits\": 2, \"tags\": [\"msk\"]}\n{\"name\": \"Борис\", \"city\": \"Казань\"}\n{\"name\": \"Вера\", \"city\": \"Москва\", \"visits\": 6, \"tags\": [\"msk\"]}"
          },
          {
            "input": "2\n{\"name\": \"a\", \"role\": \"user\"}\n{\"name\": \"b\", \"role\": \"admin\"}\n{}\n{\"$set\": {\"role\": \"user\"}}",
            "expected": "matched=2 modified=1\n{\"name\": \"a\", \"role\": \"user\"}\n{\"name\": \"b\", \"role\": \"user\"}"
          },
          {
            "input": "3\n{\"name\": \"x\", \"tags\": [\"sql\"]}\n{\"name\": \"y\"}\n{\"name\": \"z\", \"tags\": [\"go\", \"sql\"]}\n{}\n{\"$addToSet\": {\"tags\": \"sql\"}, \"$inc\": {\"score\": 10}}",
            "expected": "matched=3 modified=3\n{\"name\": \"x\", \"tags\": [\"sql\"], \"score\": 10}\n{\"name\": \"y\", \"tags\": [\"sql\"], \"score\": 10}\n{\"name\": \"z\", \"tags\": [\"go\", \"sql\"], \"score\": 10}"
          }
        ]
      },
      {
        "q": "Реализуйте проекцию, сортировку и постраничный вывод — как find(…, проекция).sort(…).skip(…).limit(…) в MongoDB.\n\nСортировка идёт по полям в указанном порядке: 1 — по возрастанию, -1 — по убыванию; при равенстве первого поля сравнивается второе и т. д. Документ без поля сортировки считается меньше любого значения (при 1 он идёт первым, при -1 — последним). Документы, равные по всем полям сортировки, остаются в исходном порядке.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк — документы в формате JSON. Затем строка проекции — имена полей через пробел. Затем строка сортировки — пары «поле направление» через пробел (направление 1 или -1). Последняя строка — два целых числа «skip limit» (от 0 до 100): сколько документов пропустить и сколько вывести.\n\nВыходные данные:\nДокументы выбранной страницы по одному в строке: json.dumps(проекция, ensure_ascii=False), где в проекции только поля из строки проекции, в её порядке (поля, которых нет в документе, пропускаются). Если на странице нет ни одного документа, выведите «[]».",
        "lang": "python",
        "starter": "",
        "solution": "import json\nfrom functools import cmp_to_key\n\ndocs = [json.loads(input()) for _ in range(int(input()))]\nfields = input().split()\nparts = input().split()\nsort_spec = [(parts[i], int(parts[i + 1])) for i in range(0, len(parts), 2)]\nskip, limit = map(int, input().split())\n\ndef compare(a, b):\n    for field, direction in sort_spec:\n        va, vb = a.get(field), b.get(field)\n        if va == vb:\n            continue\n        if va is None:\n            res = -1\n        elif vb is None:\n            res = 1\n        else:\n            res = -1 if va < vb else 1\n        return res * direction\n    return 0\n\nresult = sorted(docs, key=cmp_to_key(compare))[skip:skip + limit]\nif not result:\n    print(\"[]\")\nfor doc in result:\n    print(json.dumps({f: doc[f] for f in fields if f in doc}, ensure_ascii=False))",
        "method": "Это модель цепочки find(filter, projection).sort(...).skip(s).limit(l). Сортировка по нескольким полям: сравниваем по первому полю, при равенстве — по второму. В MongoDB отсутствующее поле ведёт себя как null — самое «маленькое» значение, поэтому при -1 такие документы оказываются в конце. Функция сравнения с cmp_to_key позволяет задать направление отдельно для каждого поля; sorted устойчив, поэтому при полном равенстве сохраняется исходный порядок. skip/limit — это обычный срез списка.",
        "tests": [
          {
            "input": "5\n{\"name\": \"Анна\", \"age\": 28, \"city\": \"Москва\"}\n{\"name\": \"Борис\", \"age\": 35, \"city\": \"Казань\"}\n{\"name\": \"Вера\", \"age\": 28, \"city\": \"Сочи\"}\n{\"name\": \"Глеб\", \"city\": \"Москва\"}\n{\"name\": \"Дина\", \"age\": 19, \"city\": \"Казань\"}\nname age\nage -1 name 1\n1 3",
            "expected": "{\"name\": \"Анна\", \"age\": 28}\n{\"name\": \"Вера\", \"age\": 28}\n{\"name\": \"Дина\", \"age\": 19}"
          },
          {
            "input": "3\n{\"title\": \"B\", \"price\": 10}\n{\"title\": \"A\", \"price\": 10}\n{\"title\": \"C\"}\ntitle price\nprice 1 title 1\n0 10",
            "expected": "{\"title\": \"C\"}\n{\"title\": \"A\", \"price\": 10}\n{\"title\": \"B\", \"price\": 10}"
          },
          {
            "input": "2\n{\"x\": 1}\n{\"x\": 2}\nx\nx 1\n5 2",
            "expected": "[]"
          }
        ]
      },
      {
        "q": "Смоделируйте конвейер агрегации MongoDB:\n[{\"$match\": {\"status\": S}}, {\"$group\": {\"_id\": \"$city\", \"orders\": {\"$sum\": 1}, \"revenue\": {\"$sum\": \"$amount\"}, \"max\": {\"$max\": \"$amount\"}}}, {\"$sort\": {\"revenue\": -1, \"_id\": 1}}]\nТо есть: оставьте заказы со статусом S, сгруппируйте их по городу и для каждого города посчитайте число заказов, сумму и максимальную сумму заказа.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк — заказы в формате JSON с полями city (строка), status (строка) и amount (целое число). Последняя строка — статус S (строка).\n\nВыходные данные:\nДля каждого города одна строка «город: orders=N, revenue=R, max=M». Города упорядочены по revenue по убыванию, при равенстве — по названию города по алфавиту. Последняя строка — «итого: T», где T — сумма revenue всех городов. Если заказов со статусом S нет, выведите только «итого: 0».",
        "lang": "python",
        "starter": "",
        "solution": "import json\n\norders = [json.loads(input()) for _ in range(int(input()))]\nstatus = input()\n\nmatched = [o for o in orders if o.get(\"status\") == status]\ngroups = {}\nfor o in matched:\n    g = groups.setdefault(o[\"city\"], {\"_id\": o[\"city\"], \"orders\": 0, \"revenue\": 0, \"max\": None})\n    g[\"orders\"] += 1\n    g[\"revenue\"] += o[\"amount\"]\n    g[\"max\"] = o[\"amount\"] if g[\"max\"] is None else max(g[\"max\"], o[\"amount\"])\nresult = sorted(groups.values(), key=lambda g: (-g[\"revenue\"], g[\"_id\"]))\nfor g in result:\n    print(f\"{g['_id']}: orders={g['orders']}, revenue={g['revenue']}, max={g['max']}\")\nprint(f\"итого: {sum(g['revenue'] for g in result)}\")",
        "method": "Каждая стадия — преобразование списка документов. $match — это фильтр списка. $group собирает словарь групп по ключу _id и обновляет аккумуляторы: {\"$sum\": 1} считает документы, {\"$sum\": \"$amount\"} суммирует поле, $max держит максимум. $sort по двум ключам: revenue по убыванию (минус в ключе), затем _id по возрастанию. Ставить $match первым выгодно: дальше обрабатывается меньше документов.",
        "tests": [
          {
            "input": "6\n{\"city\": \"Москва\", \"status\": \"paid\", \"amount\": 1500}\n{\"city\": \"Казань\", \"status\": \"paid\", \"amount\": 3000}\n{\"city\": \"Москва\", \"status\": \"new\", \"amount\": 900}\n{\"city\": \"Москва\", \"status\": \"paid\", \"amount\": 2000}\n{\"city\": \"Сочи\", \"status\": \"paid\", \"amount\": 3500}\n{\"city\": \"Казань\", \"status\": \"paid\", \"amount\": 400}\npaid",
            "expected": "Москва: orders=2, revenue=3500, max=2000\nСочи: orders=1, revenue=3500, max=3500\nКазань: orders=2, revenue=3400, max=3000\nитого: 10400"
          },
          {
            "input": "3\n{\"city\": \"A\", \"status\": \"new\", \"amount\": 5}\n{\"city\": \"B\", \"status\": \"new\", \"amount\": 5}\n{\"city\": \"A\", \"status\": \"paid\", \"amount\": 7}\nnew",
            "expected": "A: orders=1, revenue=5, max=5\nB: orders=1, revenue=5, max=5\nитого: 10"
          },
          {
            "input": "2\n{\"city\": \"X\", \"status\": \"paid\", \"amount\": 10}\n{\"city\": \"Y\", \"status\": \"paid\", \"amount\": 20}\ncancelled",
            "expected": "итого: 0"
          }
        ]
      },
      {
        "q": "Смоделируйте конвейер агрегации с $unwind:\n[{\"$unwind\": \"$tags\"}, {\"$group\": {\"_id\": \"$tags\", \"n\": {\"$sum\": 1}, \"titles\": {\"$addToSet\": \"$title\"}}}, {\"$sort\": {\"n\": -1, \"_id\": 1}}, {\"$limit\": K}]\n$unwind превращает статью с массивом из m тегов в m документов (по одному на тег); статьи без тегов он отбрасывает. Если тег повторяется в одной статье, она даст несколько документов с этим тегом.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк — статьи в формате JSON с полями title (строка) и tags (массив строк; поля может не быть, массив может быть пустым). Последняя строка — целое число K (от 1 до 100).\n\nВыходные данные:\nНе больше K строк вида «тег n: заголовки», где n — сколько документов с этим тегом получилось после $unwind, а заголовки — различные названия статей с этим тегом по алфавиту через запятую с пробелом. Строки упорядочены по n по убыванию, при равенстве — по тегу по алфавиту. Последняя строка — «статей без тегов: X», где X — число статей без поля tags или с пустым массивом.",
        "lang": "python",
        "starter": "",
        "solution": "import json\n\nposts = [json.loads(input()) for _ in range(int(input()))]\nk = int(input())\n\nunwound = []\nno_tags = 0\nfor p in posts:\n    tags = p.get(\"tags\") or []\n    if not tags:\n        no_tags += 1\n    for t in tags:\n        unwound.append({**p, \"tags\": t})\n\ngroups = {}\nfor d in unwound:\n    g = groups.setdefault(d[\"tags\"], {\"n\": 0, \"titles\": set()})\n    g[\"n\"] += 1\n    g[\"titles\"].add(d[\"title\"])\n\nfor tag, g in sorted(groups.items(), key=lambda kv: (-kv[1][\"n\"], kv[0]))[:k]:\n    print(f\"{tag} {g['n']}: {', '.join(sorted(g['titles']))}\")\nprint(f\"статей без тегов: {no_tags}\")",
        "method": "$unwind превращает документ с массивом из k элементов в k копий, где поле tags содержит один элемент. Документы с пустым массивом или без поля исчезают (если не указать preserveNullAndEmptyArrays). После этого группировка по тегу — обычный подсчёт. $addToSet собирает уникальные значения — в Python это множество. Если одна статья содержит тег дважды, n посчитает оба вхождения, а заголовок попадёт в множество один раз.",
        "tests": [
          {
            "input": "4\n{\"title\": \"SQL для всех\", \"tags\": [\"sql\", \"db\"]}\n{\"title\": \"MongoDB\", \"tags\": [\"nosql\", \"db\"]}\n{\"title\": \"Redis\", \"tags\": [\"nosql\", \"db\", \"cache\"]}\n{\"title\": \"О себе\", \"tags\": []}\n3",
            "expected": "db 3: MongoDB, Redis, SQL для всех\nnosql 2: MongoDB, Redis\ncache 1: Redis\nстатей без тегов: 1"
          },
          {
            "input": "3\n{\"title\": \"A\", \"tags\": [\"x\", \"x\"]}\n{\"title\": \"B\"}\n{\"title\": \"C\", \"tags\": [\"y\"]}\n5",
            "expected": "x 2: A\ny 1: C\nстатей без тегов: 1"
          },
          {
            "input": "2\n{\"title\": \"Один\", \"tags\": [\"b\", \"a\"]}\n{\"title\": \"Два\", \"tags\": [\"a\", \"b\"]}\n1",
            "expected": "a 2: Два, Один\nстатей без тегов: 0"
          }
        ]
      },
      {
        "q": "Сравните поиск без индекса (COLLSCAN — просмотр всей коллекции) и с уникальным индексом (IXSCAN). Коллекция users хранит документы с полями email и age.\n\nКоманды:\n- «create_index email» — создать уникальный индекс по email. Если в коллекции уже есть повторяющиеся email, индекс не создаётся;\n- «insert email age» — вставить документ. Если индекс есть и такой email уже занят, документ не вставляется;\n- «find email» — найти документ по email (если совпадений несколько, берётся вставленный раньше). Без индекса просматриваются все документы коллекции (план COLLSCAN); с индексом просматривается 1 документ, если он найден, и 0, если не найден (план IXSCAN).\n\nВходные данные:\nКоманды по одной в строке; последняя строка — слово END. email — слово без пробелов, age — целое число.\n\nВыходные данные:\nПо одной строке на каждую команду:\n- create_index — «index created» или «ошибка: дубликаты»;\n- insert — «ok» или «DuplicateKeyError»;\n- find — «найден age, просмотрено D, план P» или «не найден, просмотрено D, план P», где age — возраст найденного, D — число просмотренных документов, P — COLLSCAN или IXSCAN.",
        "lang": "python",
        "starter": "",
        "solution": "docs = []\nindex = None\nwhile True:\n    cmd = input().split()\n    if cmd[0] == \"END\":\n        break\n    if cmd[0] == \"create_index\":\n        emails = [d[\"email\"] for d in docs]\n        if len(set(emails)) != len(emails):\n            print(\"ошибка: дубликаты\")\n        else:\n            index = {d[\"email\"]: d for d in docs}\n            print(\"index created\")\n    elif cmd[0] == \"insert\":\n        doc = {\"email\": cmd[1], \"age\": int(cmd[2])}\n        if index is not None:\n            if doc[\"email\"] in index:\n                print(\"DuplicateKeyError\")\n                continue\n            index[doc[\"email\"]] = doc\n        docs.append(doc)\n        print(\"ok\")\n    elif cmd[0] == \"find\":\n        email = cmd[1]\n        if index is None:\n            found = None\n            for d in docs:\n                if d[\"email\"] == email and found is None:\n                    found = d\n            examined, plan = len(docs), \"COLLSCAN\"\n        else:\n            found = index.get(email)\n            examined, plan = (1 if found else 0), \"IXSCAN\"\n        head = f\"найден {found['age']}\" if found else \"не найден\"\n        print(f\"{head}, просмотрено {examined}, план {plan}\")",
        "method": "Без индекса MongoDB обходит всю коллекцию (COLLSCAN) — totalDocsExamined равен числу документов. Индекс — отдельная структура «значение → документ» (здесь словарь, в MongoDB — B-дерево), поэтому поиск сразу находит нужный документ (IXSCAN). Уникальный индекс нельзя построить, если в данных уже есть дубликаты, а после создания он отклоняет вставку повторного значения. Обратите внимание: индекс нужно поддерживать при каждой вставке — поэтому индексы замедляют запись.",
        "tests": [
          {
            "input": "insert a@x 20\ninsert b@x 30\nfind b@x\ncreate_index email\ninsert a@x 40\ninsert c@x 50\nfind c@x\nfind z@x\nEND",
            "expected": "ok\nok\nнайден 30, просмотрено 2, план COLLSCAN\nindex created\nDuplicateKeyError\nok\nнайден 50, просмотрено 1, план IXSCAN\nне найден, просмотрено 0, план IXSCAN"
          },
          {
            "input": "insert a@x 1\ninsert a@x 2\ninsert b@x 3\nfind a@x\ncreate_index email\nfind q@x\nEND",
            "expected": "ok\nok\nok\nнайден 1, просмотрено 3, план COLLSCAN\nошибка: дубликаты\nне найден, просмотрено 3, план COLLSCAN"
          },
          {
            "input": "create_index email\ninsert m@x 7\ninsert m@x 8\nfind m@x\nEND",
            "expected": "index created\nok\nDuplicateKeyError\nнайден 7, просмотрено 1, план IXSCAN"
          }
        ]
      },
      {
        "q": "Напишите на PyMongo программу для интернет-магазина, а затем перепишите поиск на Motor (асинхронный драйвер).\n\nЧто сделать:\n1) Подключитесь к mongodb://localhost:27017 и возьмите коллекцию products в базе shop.\n2) Создайте уникальный индекс по полю sku.\n3) Вставьте три товара одним вызовом insert_many (поля sku, name, category, price).\n4) Увеличьте цену всех товаров категории «книги» на 10% оператором $mul и выведите matched_count и modified_count.\n5) Выведите товары дороже 1000 — только поля name и price, отсортированные по цене по убыванию.\n6) Конвейером агрегации посчитайте число товаров и среднюю цену в каждой категории.\n7) Напишите асинхронную функцию, которая делает поиск из пункта 5 через AsyncIOMotorClient, и запустите её через asyncio.run.\n\nРезультат:\nПри запущенном MongoDB программа печатает два числа (matched и modified), список дорогих товаров по убыванию цены и строки «категория число средняя_цена», а асинхронная версия печатает тот же список дорогих товаров. Повторный запуск падает с DuplicateKeyError — так работает уникальный индекс. Задача проверяется вручную.",
        "lang": "python",
        "check": false,
        "solution": "from pymongo import MongoClient, DESCENDING\n\nclient = MongoClient(\"mongodb://localhost:27017\")\nproducts = client.shop.products\nproducts.create_index(\"sku\", unique=True)\n\nproducts.insert_many([\n    {\"sku\": \"B-1\", \"name\": \"Python для начинающих\", \"category\": \"книги\", \"price\": 950},\n    {\"sku\": \"E-1\", \"name\": \"Наушники\", \"category\": \"электроника\", \"price\": 4500},\n    {\"sku\": \"B-2\", \"name\": \"SQL и NoSQL\", \"category\": \"книги\", \"price\": 1200},\n])\n\nres = products.update_many({\"category\": \"книги\"}, {\"$mul\": {\"price\": 1.1}})\nprint(res.matched_count, res.modified_count)\n\nfor doc in products.find({\"price\": {\"$gt\": 1000}}, {\"_id\": 0, \"name\": 1, \"price\": 1}).sort(\"price\", DESCENDING):\n    print(doc)\n\npipeline = [\n    {\"$group\": {\"_id\": \"$category\", \"count\": {\"$sum\": 1}, \"avg_price\": {\"$avg\": \"$price\"}}},\n    {\"$sort\": {\"_id\": 1}},\n]\nfor row in products.aggregate(pipeline):\n    print(row[\"_id\"], row[\"count\"], round(row[\"avg_price\"], 2))\nclient.close()\n\n# --- то же чтение на Motor ---\nimport asyncio\nfrom motor.motor_asyncio import AsyncIOMotorClient\n\nasync def expensive():\n    client = AsyncIOMotorClient(\"mongodb://localhost:27017\")\n    cursor = client.shop.products.find({\"price\": {\"$gt\": 1000}}, {\"_id\": 0, \"name\": 1, \"price\": 1})\n    cursor = cursor.sort(\"price\", -1)\n    for doc in await cursor.to_list(length=100):\n        print(doc)\n\nasyncio.run(expensive())",
        "method": "Индекс создаётся один раз и идемпотентен: повторный create_index с теми же параметрами ничего не делает. $mul умножает поле на число — так меняют цену без чтения документа в Python и без гонок. Проекция {\"_id\": 0, \"name\": 1, \"price\": 1} убирает лишние поля, sort(\"price\", DESCENDING) сортирует на сервере. В конвейере $group с $avg считает среднее. В Motor те же методы, но курсор читается через await cursor.to_list(...) или async for. Для запуска нужен работающий сервер MongoDB (например, в Docker) и пакеты pymongo и motor."
      }
    ],
    "quiz": [
      {
        "q": "Какой аналог таблицы в MongoDB?",
        "o": [
          "Коллекция",
          "Документ",
          "Поле",
          "Индекс"
        ],
        "a": 0,
        "e": "Коллекция — набор документов, как таблица — набор строк."
      },
      {
        "q": "Что произойдёт, если вставить документ без поля _id?",
        "o": [
          "Ошибка вставки",
          "Документ сохранится без ключа",
          "Драйвер сгенерирует ObjectId",
          "MongoDB возьмёт номер строки"
        ],
        "a": 2,
        "e": "Драйвер добавляет _id типа ObjectId автоматически; поле _id обязательно и уникально."
      },
      {
        "q": "Какой фильтр найдёт пользователей старше 18 лет включительно?",
        "o": [
          "{\"age\": \">= 18\"}",
          "{\"$age\": {\"gte\": 18}}",
          "{\"age\": {\"$gt\": 18}}",
          "{\"age\": {\"$gte\": 18}}"
        ],
        "a": 3,
        "e": "Операторы сравнения пишутся внутри объекта-условия: $gte — «больше или равно»."
      },
      {
        "q": "Документ {\"tags\": [\"sql\", \"python\"]}. Подходит ли он под фильтр {\"tags\": \"python\"}?",
        "o": [
          "Нет, нужно точное равенство массива",
          "Да, достаточно одного совпавшего элемента",
          "Только с оператором $all",
          "Будет ошибка типа"
        ],
        "a": 1,
        "e": "Для полей-массивов равенство проверяется для каждого элемента: хватает одного совпадения."
      },
      {
        "q": "Чем update_one(f, {\"$set\": {\"age\": 30}}) отличается от replace_one(f, {\"age\": 30})?",
        "o": [
          "Ничем",
          "replace_one быстрее и меняет только age",
          "$set меняет одно поле, replace_one заменяет документ целиком",
          "$set удаляет остальные поля"
        ],
        "a": 2,
        "e": "Операторы обновления меняют часть документа, а replace_one оставляет только _id и новые поля."
      },
      {
        "q": "Зачем в конвейере агрегации ставить $match как можно раньше?",
        "o": [
          "Чтобы следующие стадии обрабатывали меньше документов и мог использоваться индекс",
          "Так требует синтаксис",
          "Чтобы отсортировать результат",
          "$match работает только первой стадией"
        ],
        "a": 0,
        "e": "Ранняя фильтрация уменьшает объём работы, а $match в начале конвейера может использовать индекс."
      },
      {
        "q": "Что делает стадия $unwind?",
        "o": [
          "Удаляет массивы",
          "Склеивает документы",
          "Сортирует массив",
          "Превращает документ с массивом из k элементов в k документов"
        ],
        "a": 3,
        "e": "$unwind «разворачивает» массив: по документу на каждый элемент."
      },
      {
        "q": "Что означает план COLLSCAN в explain()?",
        "o": [
          "Использован уникальный индекс",
          "Просмотрена вся коллекция",
          "Запрос кеширован",
          "Коллекция пуста"
        ],
        "a": 1,
        "e": "COLLSCAN — полный просмотр без индекса; с индексом план IXSCAN."
      },
      {
        "q": "Когда в MongoDB нужна многодокументная транзакция?",
        "o": [
          "При любом обновлении одного документа",
          "Когда нужно атомарно изменить несколько документов",
          "Для чтения",
          "Для создания индекса"
        ],
        "a": 1,
        "e": "Изменение одного документа атомарно всегда; транзакции нужны для согласованного изменения нескольких."
      },
      {
        "q": "Где Redis хранит рабочие данные?",
        "o": [
          "Только на диске",
          "В MongoDB",
          "В браузере",
          "В оперативной памяти (с возможным сохранением на диск)"
        ],
        "a": 3,
        "e": "Redis — in-memory хранилище; RDB-снимки и AOF-журнал позволяют восстановить данные после перезапуска."
      }
    ]
  },
  {
    "id": "databases-91-2",
    "body": "В прошлом уроке мы познакомились с Redis как с быстрым хранилищем «ключ — значение» в оперативной памяти. Теперь разберём его по-настоящему: все основные типы данных и их команды, потоки (streams), публикацию и подписку, транзакции, время жизни ключей и главный сценарий использования — кеширование.\n\nПримеры даны в двух видах: команды консоли `redis-cli` (с ответами сервера) и тот же код на Python с библиотекой `redis` (`pip install redis`). Автопроверяемые задачи урока — это маленькие модели Redis на чистом Python: вы реализуете команды сами и так лучше понимаете, как они работают.\n\nПодключение из Python, которое используется во всех примерах:\n\n```python\nimport redis\n\nr = redis.Redis(host=\"localhost\", port=6379, db=0, decode_responses=True)\nprint(r.ping())    # True\n```\n\nПараметр `decode_responses=True` заставляет клиент возвращать строки `str`, а не байты `bytes`.\n\n## Redis Data Types: типы данных\nКлюч в Redis — всегда строка, а **значение** может быть одной из структур:\n- **String** — строка (или число, или двоичные данные) до 512 МБ;\n- **List** — список строк в порядке вставки (двусвязный список);\n- **Set** — неупорядоченное множество уникальных строк;\n- **Hash** — словарь «поле → значение» внутри одного ключа;\n- **Sorted Set** (ZSET) — множество, где у каждого элемента есть числовой счёт (score), элементы упорядочены по нему;\n- **Stream** — журнал записей с идентификаторами, похожий на очередь сообщений;\n- а также специальные: битовые карты, HyperLogLog, геоиндексы.\n\nТип ключа фиксируется при создании. Если применить к ключу команду чужого типа, Redis вернёт ошибку:\n\n```text\n127.0.0.1:6379> SET name \"Анна\"\nOK\n127.0.0.1:6379> LPUSH name \"x\"\n(error) WRONGTYPE Operation against a key holding the wrong kind of value\n127.0.0.1:6379> TYPE name\nstring\n```\n\nОбщие команды для любых ключей: `DEL key` (удалить), `EXISTS key` (1 или 0), `TYPE key`, `KEYS pattern` (поиск по шаблону — не используйте на больших базах, он блокирует сервер; вместо него есть итератор `SCAN`), `RENAME`.\n\n> Ключи принято называть через двоеточие: `user:42`, `user:42:cart`, `cache:product:15`. Это просто соглашение, но оно помогает группировать данные и искать их по шаблону `user:*`.\n\n## Redis Strings: строки\nСтрока — самый простой тип: значение по ключу.\n\n```text\n127.0.0.1:6379> SET city \"Казань\"\nOK\n127.0.0.1:6379> GET city\n\"Казань\"\n127.0.0.1:6379> GET unknown\n(nil)\n127.0.0.1:6379> SET counter 10\nOK\n127.0.0.1:6379> INCR counter\n(integer) 11\n127.0.0.1:6379> INCRBY counter 5\n(integer) 16\n127.0.0.1:6379> DECR counter\n(integer) 15\n127.0.0.1:6379> APPEND city \"!\"\n(integer) 7\n```\n\nВажные варианты `SET`:\n- `SET key value NX` — записать, только если ключа **нет** (основа простых блокировок);\n- `SET key value XX` — записать, только если ключ **есть**;\n- `SET key value EX 60` — записать со временем жизни 60 секунд;\n- `MSET` / `MGET` — несколько ключей за один запрос.\n\nКоманды `INCR`/`DECR` атомарны: даже если тысяча клиентов одновременно увеличивает счётчик, ни одно увеличение не потеряется. Это отличие от подхода «прочитать в Python, прибавить, записать», где возможна гонка. Если значение не является целым числом, `INCR` вернёт ошибку `ERR value is not an integer or out of range`.\n\n```python\nr.set(\"page:home:views\", 0)\nr.incr(\"page:home:views\")            # 1\nr.incrby(\"page:home:views\", 10)      # 11\nprint(r.get(\"page:home:views\"))      # '11' — значения хранятся как строки\nprint(r.set(\"lock:report\", \"1\", nx=True, ex=30))   # True — блокировка взята\nprint(r.set(\"lock:report\", \"1\", nx=True, ex=30))   # None — уже занято\n```\n\n## Redis Lists: списки\nСписок — упорядоченная последовательность строк. Добавлять и удалять элементы с обоих концов быстро (O(1)), поэтому списки используют как **очереди** и **стеки**.\n\n```text\n127.0.0.1:6379> RPUSH queue \"task1\" \"task2\"\n(integer) 2\n127.0.0.1:6379> LPUSH queue \"urgent\"\n(integer) 3\n127.0.0.1:6379> LRANGE queue 0 -1\n1) \"urgent\"\n2) \"task1\"\n3) \"task2\"\n127.0.0.1:6379> LPOP queue\n\"urgent\"\n127.0.0.1:6379> LLEN queue\n(integer) 2\n```\n\n- `LPUSH`/`RPUSH` — добавить слева/справа (возвращают новую длину);\n- `LPOP`/`RPOP` — забрать слева/справа;\n- `LRANGE key start stop` — диапазон, **обе границы включительно**, отрицательные индексы считаются с конца (`-1` — последний элемент);\n- `LTRIM key start stop` — обрезать список (например, хранить только 100 последних событий);\n- `BLPOP key timeout` — блокирующее чтение: ждать, пока в очереди появится элемент.\n\nОчередь задач: производитель делает `RPUSH`, обработчик — `BLPOP` (FIFO). Стек: `LPUSH` + `LPOP` (LIFO). Когда из списка удалён последний элемент, ключ исчезает автоматически.\n\n```python\nr.rpush(\"tasks\", \"send_email:1\", \"send_email:2\")\nkey, task = r.blpop(\"tasks\", timeout=5)    # ждёт до 5 секунд\nprint(task)                                # send_email:1\nr.lpush(\"feed:42\", \"новый пост\")\nr.ltrim(\"feed:42\", 0, 99)                  # оставить 100 последних\n```\n\n> Типичная ошибка — думать, что `LRANGE key 0 3` вернёт 3 элемента. Вернёт 4: индексы 0, 1, 2 и 3.\n\n## Redis Sets: множества\nМножество хранит уникальные строки без порядка. Проверка принадлежности — O(1).\n\n```text\n127.0.0.1:6379> SADD tags:post:1 \"python\" \"redis\" \"python\"\n(integer) 2\n127.0.0.1:6379> SISMEMBER tags:post:1 \"redis\"\n(integer) 1\n127.0.0.1:6379> SADD tags:post:2 \"python\" \"sql\"\n(integer) 2\n127.0.0.1:6379> SINTER tags:post:1 tags:post:2\n1) \"python\"\n127.0.0.1:6379> SUNION tags:post:1 tags:post:2\n1) \"python\"\n2) \"redis\"\n3) \"sql\"\n127.0.0.1:6379> SCARD tags:post:1\n(integer) 2\n```\n\n`SADD` возвращает число **реально добавленных** элементов (дубликаты не считаются). Команды `SINTER`, `SUNION`, `SDIFF` — пересечение, объединение и разность нескольких множеств; это удобно для «общих друзей», «тегов, которые есть у обоих» и т. п. Применения: уникальные посетители за день, теги, списки «кто поставил лайк».\n\n```python\nr.sadd(\"online\", \"anna\", \"boris\")\nprint(r.sismember(\"online\", \"anna\"))     # True\nprint(r.smembers(\"online\"))              # {'anna', 'boris'} — порядок не гарантирован\n```\n\n## Redis Hashes: хеши\nХеш — словарь внутри одного ключа. Идеален для объектов: профиля пользователя, корзины, настроек.\n\n```text\n127.0.0.1:6379> HSET user:1 name \"Анна\" age 28 city \"Москва\"\n(integer) 3\n127.0.0.1:6379> HGET user:1 name\n\"Анна\"\n127.0.0.1:6379> HINCRBY user:1 age 1\n(integer) 29\n127.0.0.1:6379> HGETALL user:1\n1) \"name\"\n2) \"Анна\"\n3) \"age\"\n4) \"29\"\n5) \"city\"\n6) \"Москва\"\n127.0.0.1:6379> HDEL user:1 city\n(integer) 1\n```\n\n`HSET` возвращает число **новых** полей (обновление существующего поля не считается). Почему не хранить объект строкой JSON? С хешем можно прочитать или изменить одно поле, не передавая весь объект, а `HINCRBY` атомарно меняет число внутри объекта.\n\n```python\nr.hset(\"cart:42\", mapping={\"apple\": 3, \"milk\": 1})\nr.hincrby(\"cart:42\", \"apple\", 2)\nprint(r.hgetall(\"cart:42\"))     # {'apple': '5', 'milk': '1'}\n```\n\n## Redis Sorted Sets: упорядоченные множества\nУпорядоченное множество (ZSET) — уникальные элементы со счётом. Элементы всегда отсортированы по счёту (при равном счёте — по строке элемента). Это готовая **таблица лидеров**.\n\n```text\n127.0.0.1:6379> ZADD leaderboard 100 \"anna\" 80 \"boris\" 120 \"vera\"\n(integer) 3\n127.0.0.1:6379> ZINCRBY leaderboard 30 \"boris\"\n\"110\"\n127.0.0.1:6379> ZREVRANGE leaderboard 0 1 WITHSCORES\n1) \"vera\"\n2) \"120\"\n3) \"boris\"\n4) \"110\"\n127.0.0.1:6379> ZRANK leaderboard \"anna\"\n(integer) 0\n127.0.0.1:6379> ZSCORE leaderboard \"anna\"\n\"100\"\n```\n\n- `ZADD` добавляет или обновляет счёт;\n- `ZRANGE` — по возрастанию счёта, `ZREVRANGE` — по убыванию (в Redis 6.2+ это `ZRANGE ... REV`);\n- `ZRANK`/`ZREVRANK` — место элемента (с нуля);\n- `ZRANGEBYSCORE key min max` — элементы с счётом в диапазоне — так делают, например, отложенные задачи со счётом-временем запуска;\n- `ZREM` — удалить элемент.\n\n```python\nr.zadd(\"leaderboard\", {\"anna\": 100, \"boris\": 80})\nr.zincrby(\"leaderboard\", 30, \"boris\")\nprint(r.zrevrange(\"leaderboard\", 0, 2, withscores=True))\n# [('boris', 110.0), ('anna', 100.0)]\n```\n\n## Redis Streams: потоки\nПоток — журнал записей только для добавления. Каждая запись — небольшой словарь полей с уникальным ID вида `миллисекунды-номер` (например, `1718000000000-0`). Если передать `*`, Redis сгенерирует ID сам; ID всегда растут.\n\n```text\n127.0.0.1:6379> XADD orders * user anna amount 500\n\"1718000000000-0\"\n127.0.0.1:6379> XADD orders * user boris amount 300\n\"1718000000000-1\"\n127.0.0.1:6379> XLEN orders\n(integer) 2\n127.0.0.1:6379> XRANGE orders - +\n1) 1) \"1718000000000-0\"\n   2) 1) \"user\" 2) \"anna\" 3) \"amount\" 4) \"500\"\n2) ...\n127.0.0.1:6379> XREAD COUNT 10 STREAMS orders 1718000000000-0\n```\n\nЕсли две записи добавлены в одну миллисекунду, номер после дефиса увеличивается: `...-0`, `...-1`. `XREAD` читает записи с ID **строго больше** указанного — клиент запоминает последний обработанный ID и продолжает с него.\n\nЧем поток лучше списка-очереди: записи не удаляются при чтении, их могут читать несколько потребителей, а **группы потребителей** (`XGROUP CREATE`, `XREADGROUP`, `XACK`) распределяют записи между обработчиками и отслеживают подтверждения — если обработчик упал, неподтверждённую запись можно отдать другому.\n\n```python\nr.xadd(\"orders\", {\"user\": \"anna\", \"amount\": 500})\nr.xgroup_create(\"orders\", \"billing\", id=\"0\", mkstream=True)\nfor stream, entries in r.xreadgroup(\"billing\", \"worker-1\", {\"orders\": \">\"}, count=10):\n    for entry_id, fields in entries:\n        print(entry_id, fields)\n        r.xack(\"orders\", \"billing\", entry_id)\n```\n\n## Redis Pub/Sub: публикация и подписка\nPub/Sub — рассылка сообщений по **каналам**. Подписчики слушают каналы, издатель публикует сообщение, и Redis мгновенно доставляет его всем текущим подписчикам.\n\n```text\n# терминал 1\n127.0.0.1:6379> SUBSCRIBE news\n# терминал 2\n127.0.0.1:6379> PUBLISH news \"Вышел новый урок\"\n(integer) 1        <- число получателей\n```\n\n- `PSUBSCRIBE news.*` — подписка по шаблону (glob: `*`, `?`, `[abc]`);\n- `PUBLISH` возвращает число клиентов, получивших сообщение;\n- сообщения **не сохраняются**: кто не был подписан в момент публикации, тот сообщение не получит. Для надёжной доставки используйте потоки.\n\n```python\np = r.pubsub()\np.subscribe(\"news\")\np.psubscribe(\"orders.*\")\nr.publish(\"news\", \"привет\")\nfor message in p.listen():\n    if message[\"type\"] in (\"message\", \"pmessage\"):\n        print(message[\"channel\"], message[\"data\"])\n```\n\nPub/Sub применяют для уведомлений в реальном времени (чаты, WebSocket-рассылка между несколькими серверами), сброса локальных кешей на всех экземплярах приложения.\n\n## Redis Transactions: транзакции\nRedis выполняет команды в одном потоке, поэтому каждая отдельная команда атомарна. Чтобы выполнить **группу** команд без вмешательства других клиентов, используют `MULTI` / `EXEC`:\n\n```text\n127.0.0.1:6379> MULTI\nOK\n127.0.0.1:6379(TX)> DECRBY balance:anna 100\nQUEUED\n127.0.0.1:6379(TX)> INCRBY balance:boris 100\nQUEUED\n127.0.0.1:6379(TX)> EXEC\n1) (integer) 400\n2) (integer) 600\n```\n\nПосле `MULTI` команды не выполняются, а ставятся в очередь (`QUEUED`). `EXEC` выполняет их все подряд, `DISCARD` — отменяет очередь. Важные отличия от транзакций SQL:\n- **нет отката**: если одна команда в `EXEC` завершилась ошибкой (например, `INCR` для нечисловой строки), остальные всё равно выполняются;\n- значения нельзя прочитать внутри транзакции и принять решение — для этого есть **оптимистическая блокировка** `WATCH`.\n\n`WATCH key` запоминает ключ. Если до `EXEC` его изменил кто-то другой, `EXEC` вернёт `(nil)` и ничего не выполнит — клиент повторяет попытку.\n\n```python\nwith r.pipeline() as pipe:\n    while True:\n        try:\n            pipe.watch(\"balance:anna\")\n            balance = int(pipe.get(\"balance:anna\"))\n            if balance < 100:\n                pipe.unwatch()\n                raise ValueError(\"недостаточно средств\")\n            pipe.multi()\n            pipe.decrby(\"balance:anna\", 100)\n            pipe.incrby(\"balance:boris\", 100)\n            pipe.execute()\n            break\n        except redis.WatchError:\n            continue      # кто-то изменил баланс — повторяем\n```\n\nВ redis-py `pipeline()` по умолчанию оборачивает команды в `MULTI/EXEC` и отправляет их одним пакетом — это ещё и экономит сетевые запросы. Для сложной логики есть Lua-скрипты (`EVAL`), которые выполняются атомарно целиком.\n\n## Redis Expiration: время жизни ключей\nЛюбому ключу можно задать время жизни (TTL). Когда оно истекает, ключ удаляется автоматически.\n\n```text\n127.0.0.1:6379> SET code:anna 4821 EX 300\nOK\n127.0.0.1:6379> TTL code:anna\n(integer) 297\n127.0.0.1:6379> EXPIRE session:1 3600\n(integer) 1\n127.0.0.1:6379> PERSIST code:anna\n(integer) 1\n127.0.0.1:6379> TTL code:anna\n(integer) -1\n127.0.0.1:6379> TTL nothing\n(integer) -2\n```\n\n- `EXPIRE key seconds` / `PEXPIRE` (миллисекунды) / `EXPIREAT` (момент времени) — задать срок; возвращает 1, если ключ существует, иначе 0;\n- `TTL key` — сколько секунд осталось: `-1` — ключ вечный, `-2` — ключа нет;\n- `PERSIST key` — убрать срок;\n- обычный `SET` без `KEEPTTL` **сбрасывает** TTL — ключ становится вечным. Частая ошибка: перезаписали значение и потеряли срок жизни;\n- `INCR`, `HSET`, `LPUSH` и другие изменения значения TTL не трогают.\n\nRedis удаляет просроченные ключи двумя способами: лениво (при обращении к ключу) и периодической выборкой случайных ключей с TTL. Для клиента это незаметно: просроченный ключ выглядит несуществующим.\n\n```python\nr.set(\"otp:anna\", \"4821\", ex=300)\nprint(r.ttl(\"otp:anna\"))      # 300\nr.expire(\"otp:anna\", 60)\nr.persist(\"otp:anna\")\nprint(r.ttl(\"otp:anna\"))      # -1\n```\n\nПрименения: сессии, одноразовые коды, ограничение частоты запросов (счётчик `INCR` + `EXPIRE` на окно в минуту), кеш.\n\n## Redis Caching: кеширование\nСамое частое применение Redis — **кеш**: результат дорогой операции (запроса к базе, внешнего API, рендера страницы) сохраняется в Redis на время, и повторные запросы отвечают из памяти.\n\nСтратегия **cache-aside** (ленивое кеширование):\n- приложение ищет значение в кеше (`GET`);\n- **попадание** (hit) — возвращаем значение;\n- **промах** (miss) — читаем из базы, кладём в кеш с TTL (`SET ... EX`), возвращаем;\n- при изменении данных в базе удаляем ключ кеша (`DEL`) — **инвалидация**, чтобы не отдавать устаревшие данные.\n\n```python\nimport json\n\ndef get_product(product_id):\n    key = f\"cache:product:{product_id}\"\n    cached = r.get(key)\n    if cached is not None:\n        return json.loads(cached)                  # hit\n    product = db_load_product(product_id)          # miss: идём в базу\n    r.set(key, json.dumps(product), ex=600)        # кешируем на 10 минут\n    return product\n\ndef update_product(product_id, data):\n    db_save_product(product_id, data)\n    r.delete(f\"cache:product:{product_id}\")        # инвалидация\n```\n\nЧто ещё важно знать о кешах:\n- **TTL обязателен** — он ограничивает, насколько устаревшими могут быть данные, и не даёт кешу расти бесконечно;\n- **вытеснение** при нехватке памяти задаётся `maxmemory` и `maxmemory-policy`, например `allkeys-lru` — удалять давно неиспользуемые ключи (Least Recently Used);\n- **hit ratio** — доля попаданий; если она низкая, кеш бесполезен (неудачные ключи или слишком короткий TTL);\n- **cache stampede** — при истечении популярного ключа сотни запросов одновременно идут в базу; помогают блокировка `SET NX` на перестроение и случайный разброс TTL;\n- кешируйте то, что читают часто, а меняют редко.\n\nТот же принцип работает и без Redis: в Python есть `functools.lru_cache` — LRU-кеш в памяти одного процесса. Redis нужен, когда кеш должен быть общим для нескольких процессов и серверов.\n\n```python\nfrom functools import lru_cache\n\n@lru_cache(maxsize=2)\ndef square(n):\n    print(\"считаю\", n)\n    return n * n\n\nsquare(2); square(2); square(3)\nprint(square.cache_info())   # CacheInfo(hits=1, misses=2, maxsize=2, currsize=2)\n```\n\n## Итоги\n- значения Redis — структуры: строки, списки, множества, хеши, упорядоченные множества, потоки;\n- строки и `INCR` — счётчики и блокировки `SET NX`; списки — очереди; множества — уникальные значения и пересечения; хеши — объекты; ZSET — рейтинги;\n- потоки хранят журнал сообщений и поддерживают группы потребителей, pub/sub доставляет сообщения только подписанным сейчас;\n- `MULTI/EXEC` выполняет группу команд без вмешательства, но без отката; `WATCH` — оптимистическая блокировка;\n- `EXPIRE`/`TTL` управляют временем жизни, `SET` сбрасывает TTL;\n- cache-aside: GET → при промахе загрузить и SET с TTL → DEL при изменении данных.",
    "tasks": [
      {
        "q": "Реализуйте интерпретатор команд Redis для строк. Все значения хранятся как строки; база в начале пустая.\n\nКоманды:\n- SET key value — сохранить значение; ответ OK;\n- GET key — значение в двойных кавычках или (nil), если ключа нет;\n- INCR key и INCRBY key n — прибавить 1 или n (n может быть отрицательным). Отсутствующий ключ считается равным 0. Если значение не целое число, ответ «(error) ERR value is not an integer or out of range», значение не меняется; иначе «(integer) новое_значение»;\n- APPEND key value — дописать value в конец (если ключа нет — создать); ответ «(integer) новая_длина»;\n- STRLEN key — «(integer) длина» (0 для отсутствующего ключа);\n- DEL key — «(integer) 1», если ключ был удалён, или «(integer) 0»;\n- EXISTS key — «(integer) 1» или «(integer) 0».\n\nВходные данные:\nКоманды по одной в строке; последняя строка — слово END. Имя команды записано заглавными буквами, аргументы разделены пробелом, ключи и значения — слова без пробелов.\n\nВыходные данные:\nНа каждую команду одна строка ответа в указанном формате.",
        "lang": "python",
        "starter": "",
        "solution": "db = {}\n\ndef is_int(s):\n    return s.lstrip(\"-\").isdigit() and s not in (\"\", \"-\")\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    cmd, *args = line.split()\n    cmd = cmd.upper()\n    if cmd == \"SET\":\n        db[args[0]] = args[1]\n        print(\"OK\")\n    elif cmd == \"GET\":\n        print(f'\"{db[args[0]]}\"' if args[0] in db else \"(nil)\")\n    elif cmd in (\"INCR\", \"INCRBY\"):\n        cur = db.get(args[0], \"0\")\n        if not is_int(cur):\n            print(\"(error) ERR value is not an integer or out of range\")\n            continue\n        step = int(args[1]) if cmd == \"INCRBY\" else 1\n        db[args[0]] = str(int(cur) + step)\n        print(f\"(integer) {db[args[0]]}\")\n    elif cmd == \"APPEND\":\n        db[args[0]] = db.get(args[0], \"\") + args[1]\n        print(f\"(integer) {len(db[args[0]])}\")\n    elif cmd == \"STRLEN\":\n        print(f\"(integer) {len(db.get(args[0], ''))}\")\n    elif cmd == \"DEL\":\n        print(f\"(integer) {1 if db.pop(args[0], None) is not None else 0}\")\n    elif cmd == \"EXISTS\":\n        print(f\"(integer) {1 if args[0] in db else 0}\")",
        "method": "Redis хранит строки, даже когда в них число: INCR читает строку, проверяет, что это целое, прибавляет и записывает обратно строку. Отсутствующий ключ для INCR считается нулём — поэтому счётчики не нужно инициализировать. APPEND и STRLEN тоже работают с отсутствующим ключом как с пустой строкой. Модель — обычный словарь Python.",
        "tests": [
          {
            "input": "SET visits 10\nINCR visits\nINCRBY visits 5\nGET visits\nSET name Анна\nINCR name\nAPPEND name !\nGET name\nEND",
            "expected": "OK\n(integer) 11\n(integer) 16\n\"16\"\nOK\n(error) ERR value is not an integer or out of range\n(integer) 5\n\"Анна!\""
          },
          {
            "input": "INCR counter\nINCRBY counter -3\nEXISTS counter\nDEL counter\nDEL counter\nGET counter\nSTRLEN counter\nEND",
            "expected": "(integer) 1\n(integer) -2\n(integer) 1\n(integer) 1\n(integer) 0\n(nil)\n(integer) 0"
          },
          {
            "input": "APPEND log a\nAPPEND log bc\nSTRLEN log\nSET n -7\nINCRBY n 2\nEXISTS log\nGET nothing\nEND",
            "expected": "(integer) 1\n(integer) 3\n(integer) 3\nOK\n(integer) -5\n(integer) 1\n(nil)"
          }
        ]
      },
      {
        "q": "Реализуйте команды Redis для списков. База в начале пустая.\n\nКоманды:\n- LPUSH key v1 v2 … — добавить значения по одному в начало списка (поэтому «LPUSH k a b» даёт список [b, a]); RPUSH key v1 v2 … — добавить в конец. Ответ — «(integer) длина списка»;\n- LPOP key / RPOP key — снять элемент с начала / с конца; ответ — элемент в двойных кавычках или (nil), если списка нет. Если список стал пустым, ключ удаляется;\n- LLEN key — «(integer) длина» (0, если ключа нет);\n- LRANGE key start stop — элементы с номера start по stop включительно (нумерация с 0; отрицательный номер считается с конца: -1 — последний). Номера за границами списка обрезаются до границ; если start оказался больше stop, результат пуст.\n\nВходные данные:\nКоманды по одной в строке; последняя строка — слово END. Аргументы разделены пробелом, значения — слова без пробелов, start и stop — целые числа.\n\nВыходные данные:\nНа LPUSH, RPUSH, LPOP, RPOP, LLEN — одна строка ответа. На LRANGE — по строке на элемент в формате «N) \"элемент\"» (N — номер в результате, начиная с 1) или одна строка «(empty array)», если результат пуст.",
        "lang": "python",
        "starter": "",
        "solution": "db = {}\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    cmd, key, *args = line.split()\n    cmd = cmd.upper()\n    if cmd in (\"LPUSH\", \"RPUSH\"):\n        lst = db.setdefault(key, [])\n        for v in args:\n            if cmd == \"LPUSH\":\n                lst.insert(0, v)\n            else:\n                lst.append(v)\n        print(f\"(integer) {len(lst)}\")\n    elif cmd in (\"LPOP\", \"RPOP\"):\n        lst = db.get(key)\n        if not lst:\n            print(\"(nil)\")\n            continue\n        v = lst.pop(0) if cmd == \"LPOP\" else lst.pop()\n        if not lst:\n            del db[key]\n        print(f'\"{v}\"')\n    elif cmd == \"LLEN\":\n        print(f\"(integer) {len(db.get(key, []))}\")\n    elif cmd == \"LRANGE\":\n        lst = db.get(key, [])\n        n = len(lst)\n        start, stop = int(args[0]), int(args[1])\n        if start < 0:\n            start = max(n + start, 0)\n        if stop < 0:\n            stop = n + stop\n        stop = min(stop, n - 1)\n        items = lst[start:stop + 1] if start <= stop else []\n        if not items:\n            print(\"(empty array)\")\n        for i, v in enumerate(items, 1):\n            print(f'{i}) \"{v}\"')",
        "method": "Главная тонкость — LRANGE: в Redis обе границы включительные, а отрицательные индексы считаются от конца. Поэтому переводим их в обычные индексы (n + start), обрезаем stop по длине и берём срез lst[start:stop + 1]. LPUSH с несколькими значениями вставляет их по одному в начало, так что порядок переворачивается. В настоящем Redis список — двусвязный, поэтому операции на концах O(1); в нашей модели list.insert(0, ...) медленнее, но логика та же.",
        "tests": [
          {
            "input": "RPUSH queue t1 t2\nLPUSH queue urgent\nLRANGE queue 0 -1\nLPOP queue\nLLEN queue\nLRANGE queue -1 -1\nEND",
            "expected": "(integer) 2\n(integer) 3\n1) \"urgent\"\n2) \"t1\"\n3) \"t2\"\n\"urgent\"\n(integer) 2\n1) \"t2\""
          },
          {
            "input": "LPUSH stack a b c\nLRANGE stack 0 1\nRPOP stack\nRPOP stack\nRPOP stack\nRPOP stack\nLLEN stack\nLRANGE stack 0 -1\nEND",
            "expected": "(integer) 3\n1) \"c\"\n2) \"b\"\n\"a\"\n\"b\"\n\"c\"\n(nil)\n(integer) 0\n(empty array)"
          },
          {
            "input": "RPUSH x 1 2 3 4 5\nLRANGE x -3 100\nLRANGE x 3 1\nLRANGE x -100 0\nEND",
            "expected": "(integer) 5\n1) \"3\"\n2) \"4\"\n3) \"5\"\n(empty array)\n1) \"1\""
          }
        ]
      },
      {
        "q": "Реализуйте команды Redis для множеств и найдите общие интересы пользователей. Отсутствующий ключ считается пустым множеством.\n\nКоманды:\n- SADD key m1 m2 … — добавить элементы; ответ «(integer) число реально добавленных» (уже бывшие не считаются);\n- SREM key m1 … — удалить элементы; ответ «(integer) число удалённых». Если множество стало пустым, ключ удаляется;\n- SISMEMBER key m — «(integer) 1», если элемент есть, иначе «(integer) 0»;\n- SCARD key — «(integer) размер»;\n- SMEMBERS key — все элементы; SINTER k1 k2 … — пересечение; SUNION k1 k2 … — объединение; SDIFF k1 k2 … — элементы первого множества, которых нет в остальных.\n\nВходные данные:\nКоманды по одной в строке; последняя строка — слово END. Аргументы разделены пробелом, элементы — слова без пробелов.\n\nВыходные данные:\nНа каждую команду одна строка. Для SMEMBERS, SINTER, SUNION и SDIFF — элементы результата, отсортированные как строки по алфавиту, через пробел, или «(empty set)», если результат пуст.",
        "lang": "python",
        "starter": "",
        "solution": "db = {}\n\ndef show(s):\n    print(\" \".join(sorted(s)) if s else \"(empty set)\")\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    cmd, *args = line.split()\n    cmd = cmd.upper()\n    if cmd == \"SADD\":\n        s = db.setdefault(args[0], set())\n        before = len(s)\n        s.update(args[1:])\n        print(f\"(integer) {len(s) - before}\")\n    elif cmd == \"SREM\":\n        s = db.get(args[0], set())\n        removed = len(s & set(args[1:]))\n        s -= set(args[1:])\n        if not s:\n            db.pop(args[0], None)\n        print(f\"(integer) {removed}\")\n    elif cmd == \"SISMEMBER\":\n        print(f\"(integer) {int(args[1] in db.get(args[0], set()))}\")\n    elif cmd == \"SCARD\":\n        print(f\"(integer) {len(db.get(args[0], set()))}\")\n    elif cmd == \"SMEMBERS\":\n        show(db.get(args[0], set()))\n    else:\n        sets = [db.get(k, set()) for k in args]\n        res = set(sets[0])\n        for s in sets[1:]:\n            if cmd == \"SINTER\":\n                res &= s\n            elif cmd == \"SUNION\":\n                res |= s\n            else:\n                res -= s\n        show(res)",
        "method": "Множество Redis — это set Python: дубликаты игнорируются, поэтому SADD возвращает разницу размеров до и после. SINTER, SUNION, SDIFF — операции &, |, - над несколькими множествами по очереди; разность SDIFF берёт первое множество и вычитает остальные. Порядок элементов в Redis не гарантирован, поэтому для вывода сортируем.",
        "tests": [
          {
            "input": "SADD user:1:likes python redis sql\nSADD user:2:likes python go redis\nSADD user:1:likes python\nSINTER user:1:likes user:2:likes\nSDIFF user:1:likes user:2:likes\nSUNION user:1:likes user:2:likes\nSCARD user:2:likes\nEND",
            "expected": "(integer) 3\n(integer) 3\n(integer) 0\npython redis\nsql\ngo python redis sql\n(integer) 3"
          },
          {
            "input": "SADD s a b\nSREM s a x\nSISMEMBER s a\nSISMEMBER s b\nSREM s b\nSMEMBERS s\nSCARD s\nEND",
            "expected": "(integer) 2\n(integer) 1\n(integer) 0\n(integer) 1\n(integer) 1\n(empty set)\n(integer) 0"
          },
          {
            "input": "SADD a 1 2 3\nSADD b 2 3 4\nSADD c 3 4 5\nSINTER a b c\nSINTER a missing\nSDIFF c a\nEND",
            "expected": "(integer) 3\n(integer) 3\n(integer) 3\n3\n(empty set)\n4 5"
          }
        ]
      },
      {
        "q": "Реализуйте команды Redis для хешей (словарей) на примере корзины покупок.\n\nКоманды:\n- HSET key f1 v1 f2 v2 … — установить поля; ответ «(integer) число НОВЫХ полей» (изменённые существующие не считаются);\n- HGET key f — значение поля в двойных кавычках или (nil);\n- HINCRBY key f n — прибавить к полю целое n (отсутствующее поле считается 0); ответ «(integer) новое значение»;\n- HDEL key f1 … — удалить поля; ответ «(integer) число удалённых». Если хеш стал пустым, ключ удаляется;\n- HLEN key — «(integer) число полей»;\n- HGETALL key — все пары «поле=значение» через пробел в порядке первого добавления полей или «(empty hash)».\n\nВходные данные:\nКоманды по одной в строке; последняя строка — слово END. Аргументы разделены пробелом, имена и значения — слова без пробелов. У ключа cart все значения полей — целые числа.\n\nВыходные данные:\nНа каждую команду одна строка ответа. После всех команд — ещё одна строка «всего товаров: S», где S — сумма значений всех полей ключа cart (0, если ключа cart нет).",
        "lang": "python",
        "starter": "",
        "solution": "db = {}\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    cmd, key, *args = line.split()\n    cmd = cmd.upper()\n    if cmd == \"HSET\":\n        h = db.setdefault(key, {})\n        new = 0\n        for i in range(0, len(args), 2):\n            if args[i] not in h:\n                new += 1\n            h[args[i]] = args[i + 1]\n        print(f\"(integer) {new}\")\n    elif cmd == \"HGET\":\n        h = db.get(key, {})\n        print(f'\"{h[args[0]]}\"' if args[0] in h else \"(nil)\")\n    elif cmd == \"HINCRBY\":\n        h = db.setdefault(key, {})\n        h[args[0]] = str(int(h.get(args[0], \"0\")) + int(args[1]))\n        print(f\"(integer) {h[args[0]]}\")\n    elif cmd == \"HDEL\":\n        h = db.get(key, {})\n        removed = sum(1 for f in args if h.pop(f, None) is not None)\n        if not h:\n            db.pop(key, None)\n        print(f\"(integer) {removed}\")\n    elif cmd == \"HLEN\":\n        print(f\"(integer) {len(db.get(key, {}))}\")\n    elif cmd == \"HGETALL\":\n        h = db.get(key, {})\n        print(\" \".join(f\"{f}={v}\" for f, v in h.items()) if h else \"(empty hash)\")\nprint(f\"всего товаров: {sum(int(v) for v in db.get('cart', {}).values())}\")",
        "method": "Хеш — словарь внутри ключа. HSET принимает пары поле/значение и считает только новые поля: обновление существующего поля возвращает 0. HINCRBY атомарно меняет число в одном поле — идеально для количества товара в корзине: не нужно читать и перезаписывать весь объект. Значения хранятся строками, поэтому для суммы приводим их к int.",
        "tests": [
          {
            "input": "HSET cart apple 3 milk 1\nHINCRBY cart apple 2\nHSET cart milk 2 bread 1\nHGETALL cart\nHDEL cart bread tea\nHLEN cart\nEND",
            "expected": "(integer) 2\n(integer) 5\n(integer) 1\napple=5 milk=2 bread=1\n(integer) 1\n(integer) 2\nвсего товаров: 7"
          },
          {
            "input": "HSET user:1 name Анна age 28\nHGET user:1 name\nHGET user:1 city\nHDEL user:1 name age\nHGETALL user:1\nHINCRBY cart x 4\nEND",
            "expected": "(integer) 2\n\"Анна\"\n(nil)\n(integer) 2\n(empty hash)\n(integer) 4\nвсего товаров: 4"
          },
          {
            "input": "HGETALL cart\nHINCRBY cart a 10\nHINCRBY cart a -3\nHSET cart b 5\nHGET cart a\nEND",
            "expected": "(empty hash)\n(integer) 10\n(integer) 7\n(integer) 1\n\"7\"\nвсего товаров: 12"
          }
        ]
      },
      {
        "q": "Сделайте таблицу лидеров на упорядоченном множестве Redis (sorted set). Счёт — целое число.\n\nПорядок элементов: по возрастанию счёта, при равном счёте — по имени элемента по алфавиту. Обратный порядок (для ZREVRANK и ZREVRANGE) — ровно наоборот.\n\nКоманды:\n- ZADD key score member [score member …] — добавить элементы (у существующих обновить счёт); ответ «(integer) число новых элементов»;\n- ZINCRBY key n member — прибавить n к счёту (отсутствующий элемент начинает с 0); ответ — новый счёт в двойных кавычках;\n- ZSCORE key member — счёт в двойных кавычках или (nil);\n- ZRANK key member / ZREVRANK key member — «(integer) место» (с 0) в прямом / обратном порядке или (nil);\n- ZRANGE key start stop / ZREVRANGE key start stop — элементы с места start по stop включительно в прямом / обратном порядке (отрицательные номера считаются с конца, выход за границы обрезается).\n\nВходные данные:\nКоманды по одной в строке; последняя строка — слово END. Аргументы разделены пробелом, имена элементов — слова без пробелов, числа — целые.\n\nВыходные данные:\nНа ZADD, ZINCRBY, ZSCORE, ZRANK, ZREVRANK — одна строка ответа. На ZRANGE и ZREVRANGE — по строке на элемент в формате «N) элемент счёт» (N — с 1) или «(empty array)», если результат пуст.",
        "lang": "python",
        "starter": "",
        "solution": "db = {}\n\ndef ordered(key):\n    z = db.get(key, {})\n    return sorted(z.items(), key=lambda kv: (kv[1], kv[0]))\n\ndef slice_range(items, start, stop):\n    n = len(items)\n    if start < 0:\n        start = max(n + start, 0)\n    if stop < 0:\n        stop = n + stop\n    stop = min(stop, n - 1)\n    return items[start:stop + 1] if start <= stop else []\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    cmd, key, *args = line.split()\n    cmd = cmd.upper()\n    z = db.setdefault(key, {})\n    if cmd == \"ZADD\":\n        new = 0\n        for i in range(0, len(args), 2):\n            score, member = int(args[i]), args[i + 1]\n            if member not in z:\n                new += 1\n            z[member] = score\n        print(f\"(integer) {new}\")\n    elif cmd == \"ZINCRBY\":\n        z[args[1]] = z.get(args[1], 0) + int(args[0])\n        print(f'\"{z[args[1]]}\"')\n    elif cmd == \"ZSCORE\":\n        print(f'\"{z[args[0]]}\"' if args[0] in z else \"(nil)\")\n    elif cmd in (\"ZRANK\", \"ZREVRANK\"):\n        items = ordered(key)\n        if cmd == \"ZREVRANK\":\n            items.reverse()\n        names = [m for m, _ in items]\n        print(f\"(integer) {names.index(args[0])}\" if args[0] in z else \"(nil)\")\n    elif cmd in (\"ZRANGE\", \"ZREVRANGE\"):\n        items = ordered(key)\n        if cmd == \"ZREVRANGE\":\n            items.reverse()\n        part = slice_range(items, int(args[0]), int(args[1]))\n        if not part:\n            print(\"(empty array)\")\n        for i, (m, s) in enumerate(part, 1):\n            print(f\"{i}) {m} {s}\")",
        "method": "Упорядоченное множество — это словарь «элемент → счёт» плюс порядок по (счёт, элемент). В Redis порядок поддерживается структурой skiplist, и ранг считается за O(log n); в модели мы просто сортируем. ZREVRANGE и ZREVRANK используют обратный порядок, поэтому при равных счётах элементы идут в обратном алфавитном порядке — так ведёт себя и настоящий Redis. Индексы диапазона включительные, как в LRANGE.",
        "tests": [
          {
            "input": "ZADD board 100 anna 80 boris 120 vera\nZINCRBY board 30 boris\nZREVRANGE board 0 1\nZRANK board anna\nZREVRANK board anna\nZSCORE board gleb\nEND",
            "expected": "(integer) 3\n\"110\"\n1) vera 120\n2) boris 110\n(integer) 0\n(integer) 2\n(nil)"
          },
          {
            "input": "ZADD g 5 b 5 a 5 c\nZRANGE g 0 -1\nZREVRANGE g 0 -1\nZADD g 1 c 7 d\nZRANGE g -2 -1\nEND",
            "expected": "(integer) 3\n1) a 5\n2) b 5\n3) c 5\n1) c 5\n2) b 5\n3) a 5\n(integer) 1\n1) b 5\n2) d 7"
          },
          {
            "input": "ZINCRBY s 10 x\nZINCRBY s -15 x\nZADD s 0 y\nZRANGE s 0 0\nZRANK s y\nZRANGE s 5 9\nEND",
            "expected": "\"10\"\n\"-5\"\n(integer) 1\n1) x -5\n(integer) 1\n(empty array)"
          }
        ]
      },
      {
        "q": "Смоделируйте время жизни ключей в Redis. Часы в начале показывают 0; ключ со сроком истечения T считается удалённым начиная с момента T.\n\nКоманды:\n- TIME t — перевести часы на момент t (t не убывает); ничего не выводится;\n- SET key value [EX seconds] — сохранить значение; с EX ключ живёт seconds секунд от текущего момента. Обычный SET без EX снимает старый срок жизни. Ответ OK;\n- GET key — значение в двойных кавычках или (nil);\n- EXPIRE key seconds — задать срок жизни от текущего момента; ответ «(integer) 1», если ключ существует, иначе «(integer) 0»;\n- TTL key — «(integer) оставшиеся секунды»; «(integer) -1» для ключа без срока; «(integer) -2», если ключа нет;\n- PERSIST key — снять срок жизни; ответ «(integer) 1», если срок был снят, иначе «(integer) 0»;\n- KEYS — все живые ключи по алфавиту через пробел или «(empty)».\n\nВходные данные:\nКоманды по одной в строке; последняя строка — слово END. Аргументы разделены пробелом, ключи и значения — слова без пробелов, t и seconds — целые неотрицательные числа.\n\nВыходные данные:\nНа каждую команду, кроме TIME, одна строка ответа в указанном формате.",
        "lang": "python",
        "starter": "",
        "solution": "now = 0\ndata = {}\nexpires = {}\n\ndef alive(key):\n    if key in expires and now >= expires[key]:\n        del expires[key]\n        data.pop(key, None)\n    return key in data\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    cmd, *args = line.split()\n    cmd = cmd.upper()\n    if cmd == \"TIME\":\n        now = int(args[0])\n    elif cmd == \"SET\":\n        data[args[0]] = args[1]\n        expires.pop(args[0], None)\n        if len(args) == 4 and args[2].upper() == \"EX\":\n            expires[args[0]] = now + int(args[3])\n        print(\"OK\")\n    elif cmd == \"GET\":\n        print(f'\"{data[args[0]]}\"' if alive(args[0]) else \"(nil)\")\n    elif cmd == \"EXPIRE\":\n        if alive(args[0]):\n            expires[args[0]] = now + int(args[1])\n            print(\"(integer) 1\")\n        else:\n            print(\"(integer) 0\")\n    elif cmd == \"TTL\":\n        if not alive(args[0]):\n            print(\"(integer) -2\")\n        elif args[0] not in expires:\n            print(\"(integer) -1\")\n        else:\n            print(f\"(integer) {expires[args[0]] - now}\")\n    elif cmd == \"PERSIST\":\n        if alive(args[0]) and args[0] in expires:\n            del expires[args[0]]\n            print(\"(integer) 1\")\n        else:\n            print(\"(integer) 0\")\n    elif cmd == \"KEYS\":\n        keys = sorted(k for k in list(data) if alive(k))\n        print(\" \".join(keys) if keys else \"(empty)\")",
        "method": "Срок жизни хранится отдельно от значения: словарь expires «ключ → момент истечения». Удаление ленивое, как в Redis: функция alive при каждом обращении проверяет срок и удаляет просроченный ключ. TTL различает три случая: -2 (ключа нет), -1 (без срока) и остаток секунд. Обычный SET сбрасывает срок — это частая причина «вечных» ключей в кеше, поэтому срок лучше задавать прямо в SET ... EX.",
        "tests": [
          {
            "input": "SET code 4821 EX 300\nTIME 100\nTTL code\nGET code\nTIME 300\nGET code\nTTL code\nEND",
            "expected": "OK\n(integer) 200\n\"4821\"\n(nil)\n(integer) -2"
          },
          {
            "input": "SET session abc\nTTL session\nEXPIRE session 60\nTIME 30\nTTL session\nSET session xyz\nTTL session\nEXPIRE nothing 5\nKEYS\nEND",
            "expected": "OK\n(integer) -1\n(integer) 1\n(integer) 30\nOK\n(integer) -1\n(integer) 0\nsession"
          },
          {
            "input": "SET a 1 EX 10\nSET b 2 EX 20\nSET c 3\nTIME 15\nKEYS\nPERSIST b\nPERSIST c\nTIME 100\nKEYS\nTTL b\nTTL a\nEND",
            "expected": "OK\nOK\nOK\nb c\n(integer) 1\n(integer) 0\nb c\n(integer) -1\n(integer) -2"
          }
        ]
      },
      {
        "q": "Смоделируйте транзакции Redis MULTI / EXEC / DISCARD / WATCH для нескольких клиентов.\n\nКоманды данных:\n- SET key value — ответ OK;\n- GET key — значение в двойных кавычках или (nil);\n- INCRBY key n — «(integer) N» (отсутствующий ключ — 0); если значение не целое — «(error) ERR value is not an integer», значение не меняется.\nТранзакционные команды:\n- MULTI — ответ OK; дальше команды данных этого клиента не выполняются, а ставятся в очередь с ответом QUEUED;\n- EXEC — выполнить очередь: строка «EXEC:», затем ответы команд очереди по одному на строке (ошибка одной команды не отменяет остальные);\n- DISCARD — очистить очередь, ответ OK;\n- WATCH key — ответ OK; если до EXEC этого клиента ключ изменит успешная команда записи (SET, INCRBY) ДРУГОГО клиента, EXEC выводит «(nil)» и ничего из очереди не выполняет.\nПосле EXEC или DISCARD очередь и отслеживаемые ключи клиента сбрасываются.\n\nВходные данные:\nСтроки вида «клиент команда аргументы» (клиент — слово, например A или B); последняя строка — слово END. Аргументы — слова без пробелов.\n\nВыходные данные:\nКаждый ответ — в отдельной строке в формате «клиент: ответ»; строки результата EXEC (включая «EXEC:») тоже начинаются с «клиент: ».",
        "lang": "python",
        "starter": "",
        "solution": "db = {}\nqueues = {}\nwatched = {}\ndirty = {}\n\ndef touch(key, author):\n    for client, keys in watched.items():\n        if client != author and key in keys:\n            dirty[client] = True\n\ndef run(client, cmd, args):\n    if cmd == \"SET\":\n        db[args[0]] = args[1]\n        touch(args[0], client)\n        return \"OK\"\n    if cmd == \"GET\":\n        return f'\"{db[args[0]]}\"' if args[0] in db else \"(nil)\"\n    if cmd == \"INCRBY\":\n        cur = db.get(args[0], \"0\")\n        if not cur.lstrip(\"-\").isdigit():\n            return \"(error) ERR value is not an integer\"\n        db[args[0]] = str(int(cur) + int(args[1]))\n        touch(args[0], client)\n        return f\"(integer) {db[args[0]]}\"\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    client, cmd, *args = line.split()\n    cmd = cmd.upper()\n    if cmd == \"MULTI\":\n        queues[client] = []\n        print(f\"{client}: OK\")\n    elif cmd == \"WATCH\":\n        watched.setdefault(client, set()).update(args)\n        print(f\"{client}: OK\")\n    elif cmd == \"DISCARD\":\n        queues.pop(client, None)\n        watched.pop(client, None)\n        dirty.pop(client, None)\n        print(f\"{client}: OK\")\n    elif cmd == \"EXEC\":\n        queue = queues.pop(client, [])\n        failed = dirty.pop(client, False)\n        watched.pop(client, None)\n        if failed:\n            print(f\"{client}: (nil)\")\n            continue\n        print(f\"{client}: EXEC:\")\n        for c, a in queue:\n            print(f\"{client}: {run(client, c, a)}\")\n    elif client in queues:\n        queues[client].append((cmd, args))\n        print(f\"{client}: QUEUED\")\n    else:\n        print(f\"{client}: {run(client, cmd, args)}\")",
        "method": "Внутри MULTI команды не выполняются, а копятся в очереди клиента — EXEC выполняет их подряд, и никто не вклинится между ними. Отката нет: команда с ошибкой просто возвращает ошибку, остальные выполняются. WATCH — оптимистическая блокировка: мы помечаем клиента «грязным», если наблюдаемый ключ изменил кто-то другой, и тогда EXEC отказывается работать — клиент должен перечитать данные и повторить. Именно так redis-py выбрасывает WatchError в pipeline.",
        "tests": [
          {
            "input": "A SET balance 100\nA MULTI\nA INCRBY balance -30\nA SET note paid\nB GET balance\nA EXEC\nB GET note\nEND",
            "expected": "A: OK\nA: OK\nA: QUEUED\nA: QUEUED\nB: \"100\"\nA: EXEC:\nA: (integer) 70\nA: OK\nB: \"paid\""
          },
          {
            "input": "A SET stock 5\nA WATCH stock\nA GET stock\nB INCRBY stock -1\nA MULTI\nA INCRBY stock -5\nA EXEC\nA GET stock\nEND",
            "expected": "A: OK\nA: OK\nA: \"5\"\nB: (integer) 4\nA: OK\nA: QUEUED\nA: (nil)\nA: \"4\""
          },
          {
            "input": "A SET x abc\nA MULTI\nA INCRBY x 1\nA SET y 1\nA INCRBY y 10\nA EXEC\nB MULTI\nB SET y 0\nB DISCARD\nB GET y\nEND",
            "expected": "A: OK\nA: OK\nA: QUEUED\nA: QUEUED\nA: QUEUED\nA: EXEC:\nA: (error) ERR value is not an integer\nA: OK\nA: (integer) 11\nB: OK\nB: QUEUED\nB: OK\nB: \"11\""
          }
        ]
      },
      {
        "q": "Смоделируйте Pub/Sub в Redis: клиенты подписываются на каналы и на шаблоны каналов, а PUBLISH доставляет сообщение всем подходящим подписчикам.\n\nКоманды:\n- SUBSCRIBE клиент канал — подписать клиента на канал;\n- PSUBSCRIBE клиент шаблон — подписать на шаблон (glob: *, ?, [..]; проверяйте через fnmatch.fnmatchcase(канал, шаблон));\n- UNSUBSCRIBE клиент канал — снять обычную подписку на канал;\n- PUBLISH канал сообщение — отправить сообщение (это остаток строки, может содержать пробелы). Клиент получает сообщение один раз за подписку на канал и ещё по разу за каждый подходящий шаблон. Сообщения, опубликованные до подписки, клиент не получает.\n\nВходные данные:\nКоманды по одной в строке; последняя строка — слово END. Имена клиентов, каналов и шаблонов — слова без пробелов.\n\nВыходные данные:\nНа каждую PUBLISH — строка «(integer) N», где N — число доставок. После END для каждого клиента, который хоть раз подписывался (SUBSCRIBE или PSUBSCRIBE), в алфавитном порядке имён: строка «клиент: k сообщ.» (k — число полученных сообщений), затем его сообщения в порядке получения, каждое в строке «  канал: сообщение» (два пробела в начале).",
        "lang": "python",
        "starter": "",
        "solution": "from fnmatch import fnmatchcase\n\nchannels = {}\npatterns = {}\ninbox = {}\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    parts = line.split(\" \", 2)\n    cmd = parts[0].upper()\n    if cmd == \"SUBSCRIBE\":\n        channels.setdefault(parts[1], set()).add(parts[2])\n        inbox.setdefault(parts[1], [])\n    elif cmd == \"PSUBSCRIBE\":\n        patterns.setdefault(parts[1], set()).add(parts[2])\n        inbox.setdefault(parts[1], [])\n    elif cmd == \"UNSUBSCRIBE\":\n        channels.get(parts[1], set()).discard(parts[2])\n    elif cmd == \"PUBLISH\":\n        channel, message = parts[1], parts[2]\n        delivered = 0\n        for client in sorted(inbox):\n            if channel in channels.get(client, set()):\n                inbox[client].append(f\"{channel}: {message}\")\n                delivered += 1\n            for p in sorted(patterns.get(client, set())):\n                if fnmatchcase(channel, p):\n                    inbox[client].append(f\"{channel}: {message}\")\n                    delivered += 1\n        print(f\"(integer) {delivered}\")\nfor client in sorted(inbox):\n    print(f\"{client}: {len(inbox[client])} сообщ.\")\n    for m in inbox[client]:\n        print(f\"  {m}\")",
        "method": "Redis хранит для каждого клиента набор каналов и шаблонов и при PUBLISH сразу раздаёт сообщение всем подходящим подписчикам, возвращая число доставок. Сообщения нигде не сохраняются: кто подписался позже, их не увидит — в модели это получается само собой, потому что мы доставляем только текущим подписчикам. Подписка на канал и на шаблон независимы, поэтому возможна двойная доставка. fnmatchcase реализует glob-шаблоны с учётом регистра, как в Redis.",
        "tests": [
          {
            "input": "SUBSCRIBE anna news\nPUBLISH news Вышел урок\nSUBSCRIBE boris news\nPSUBSCRIBE boris news*\nPUBLISH news Обновление\nPUBLISH sport Гол\nEND",
            "expected": "(integer) 1\n(integer) 3\n(integer) 0\nanna: 2 сообщ.\n  news: Вышел урок\n  news: Обновление\nboris: 2 сообщ.\n  news: Обновление\n  news: Обновление"
          },
          {
            "input": "PSUBSCRIBE w orders.*\nPUBLISH orders.new заказ 1\nPUBLISH orders.paid заказ 1 оплачен\nPUBLISH orders 0\nEND",
            "expected": "(integer) 1\n(integer) 1\n(integer) 0\nw: 2 сообщ.\n  orders.new: заказ 1\n  orders.paid: заказ 1 оплачен"
          },
          {
            "input": "SUBSCRIBE a ch1\nSUBSCRIBE a ch2\nPUBLISH ch1 x\nUNSUBSCRIBE a ch1\nPUBLISH ch1 y\nPUBLISH ch2 z\nPUBLISH ch3 q\nEND",
            "expected": "(integer) 1\n(integer) 0\n(integer) 1\n(integer) 0\na: 2 сообщ.\n  ch1: x\n  ch2: z"
          }
        ]
      },
      {
        "q": "Смоделируйте потоки Redis (streams): журнал записей с возрастающими ID вида «ms-seq».\n\nКоманды:\n- XADD поток ms поле=значение … — добавить запись; ms — текущее время в миллисекундах. ID новой записи: «ms-0», если ms больше миллисекунд последней записи потока (или поток пуст); иначе «last_ms-(last_seq+1)», где last_ms и last_seq — части ID последней записи (так ID всегда растут, даже если часы пошли назад). Ответ — ID;\n- XLEN поток — «(integer) число записей»;\n- XRANGE поток — все записи потока;\n- XREAD поток id — записи с ID строго больше указанного. ID сравниваются как пары чисел (сначала ms, потом seq), а не как строки.\n\nВходные данные:\nКоманды по одной в строке; последняя строка — слово END. Части разделены пробелом; ms — целое неотрицательное число; пары поле=значение без пробелов.\n\nВыходные данные:\nНа XADD — строка с ID; на XLEN — «(integer) N». На XRANGE и XREAD — по строке на запись в формате «ID поле=значение …» (пары в исходном порядке через пробел) или «(empty)», если записей нет.",
        "lang": "python",
        "starter": "",
        "solution": "streams = {}\n\ndef parse(i):\n    ms, seq = i.split(\"-\")\n    return int(ms), int(seq)\n\ndef show(entries):\n    if not entries:\n        print(\"(empty)\")\n    for (ms, seq), fields in entries:\n        print(f\"{ms}-{seq} \" + \" \".join(fields))\n\nwhile True:\n    line = input()\n    if line == \"END\":\n        break\n    cmd, name, *args = line.split()\n    cmd = cmd.upper()\n    s = streams.setdefault(name, [])\n    if cmd == \"XADD\":\n        ms = int(args[0])\n        if s:\n            last_ms, last_seq = s[-1][0]\n            new_id = (last_ms, last_seq + 1) if ms <= last_ms else (ms, 0)\n        else:\n            new_id = (ms, 0)\n        s.append((new_id, args[1:]))\n        print(f\"{new_id[0]}-{new_id[1]}\")\n    elif cmd == \"XLEN\":\n        print(f\"(integer) {len(s)}\")\n    elif cmd == \"XRANGE\":\n        show(s)\n    elif cmd == \"XREAD\":\n        after = parse(args[0])\n        show([e for e in s if e[0] > after])",
        "method": "ID записи потока — пара (миллисекунды, номер). Redis гарантирует, что ID строго растут: в ту же миллисекунду увеличивается номер, а если часы «отстали», берётся время последней записи. Сравнение кортежей Python делает ровно то, что нужно: сначала по миллисекундам, потом по номеру. Строковое сравнение ошиблось бы: «999-0» > «1000-0» как строки. XREAD с последним обработанным ID — основа надёжного чтения: потребитель продолжает с того места, где остановился.",
        "tests": [
          {
            "input": "XADD orders 1000 user=anna amount=500\nXADD orders 1000 user=boris amount=300\nXADD orders 1005 user=vera amount=100\nXLEN orders\nXREAD orders 1000-0\nXREAD orders 1005-0\nEND",
            "expected": "1000-0\n1000-1\n1005-0\n(integer) 3\n1000-1 user=boris amount=300\n1005-0 user=vera amount=100\n(empty)"
          },
          {
            "input": "XADD log 999 msg=a\nXADD log 1000 msg=b\nXADD log 990 msg=c\nXRANGE log\nXREAD log 999-0\nEND",
            "expected": "999-0\n1000-0\n1000-1\n999-0 msg=a\n1000-0 msg=b\n1000-1 msg=c\n1000-0 msg=b\n1000-1 msg=c"
          },
          {
            "input": "XLEN empty\nXRANGE empty\nXADD e 5 k=v\nXREAD e 0-0\nEND",
            "expected": "(integer) 0\n(empty)\n5-0\n5-0 k=v"
          }
        ]
      },
      {
        "q": "Напишите на redis-py декоратор cached(ttl) для кеширования результатов функций в Redis по стратегии cache-aside.\n\nЧто сделать:\n1) Ключ кеша стройте из имени функции и аргументов, например «cache:get_user:42».\n2) При попадании верните значение из Redis (храните его в JSON), при промахе вызовите исходную функцию и сохраните результат со временем жизни ttl секунд (SET … EX ttl).\n3) Считайте попадания и промахи в хеше «cache:stats» командой HINCRBY.\n4) Напишите функцию invalidate(func_name, *args), которая удаляет ключ после изменения данных.\n5) Защитите популярный ключ от одновременного перестроения: перед вызовом исходной функции захватите блокировку SET lock:<ключ> 1 NX EX 10; кто не получил блокировку — немного подождите и снова прочитайте кеш.\n\nРезультат:\nПри запущенном Redis первый вызов функции с новыми аргументами выполняет её (промах), повторный в течение ttl секунд — возвращает значение из Redis (попадание); после invalidate функция снова выполняется; HGETALL cache:stats показывает число попаданий и промахов. Задача проверяется вручную.",
        "lang": "python",
        "check": false,
        "solution": "import functools\nimport json\nimport time\nimport redis\n\nr = redis.Redis(host=\"localhost\", port=6379, decode_responses=True)\n\n\ndef make_key(func_name, args):\n    return \"cache:\" + func_name + \":\" + \":\".join(map(str, args))\n\n\ndef cached(ttl):\n    def decorator(func):\n        @functools.wraps(func)\n        def wrapper(*args):\n            key = make_key(func.__name__, args)\n            value = r.get(key)\n            if value is not None:\n                r.hincrby(\"cache:stats\", \"hits\", 1)\n                return json.loads(value)\n            r.hincrby(\"cache:stats\", \"misses\", 1)\n            # только один процесс перестраивает значение\n            if not r.set(\"lock:\" + key, \"1\", nx=True, ex=10):\n                time.sleep(0.05)\n                value = r.get(key)\n                if value is not None:\n                    return json.loads(value)\n            try:\n                result = func(*args)\n                r.set(key, json.dumps(result, ensure_ascii=False), ex=ttl)\n                return result\n            finally:\n                r.delete(\"lock:\" + key)\n        return wrapper\n    return decorator\n\n\ndef invalidate(func_name, *args):\n    r.delete(make_key(func_name, args))\n\n\n@cached(ttl=600)\ndef get_user(user_id):\n    print(\"запрос к базе\", user_id)\n    return {\"id\": user_id, \"name\": \"Анна\"}\n\n\nprint(get_user(42))   # промах: запрос к базе\nprint(get_user(42))   # попадание: из Redis\ninvalidate(\"get_user\", 42)\nprint(r.hgetall(\"cache:stats\"))   # {'misses': '1', 'hits': '1'}",
        "method": "Декоратор оборачивает функцию: сначала GET по ключу, при попадании результат берётся из JSON, при промахе — вызов функции и SET с ex=ttl, чтобы кеш сам очищался. HINCRBY атомарно увеличивает счётчики в хеше — по ним считают hit ratio. SET lock NX EX — простая блокировка: перестраивать значение будет только один процесс, остальные коротко подождут и прочитают готовый результат (защита от cache stampede); EX на блокировке не даст ей «зависнуть», если процесс упадёт. invalidate удаляет ключ после изменения данных. Для запуска нужен сервер Redis и пакет redis."
      }
    ],
    "quiz": [
      {
        "q": "Что вернёт INCR для ключа, которого нет?",
        "o": [
          "(integer) 1",
          "(nil)",
          "Ошибку",
          "(integer) 0"
        ],
        "a": 0,
        "e": "Отсутствующий ключ считается равным 0, после увеличения — 1."
      },
      {
        "q": "Сколько элементов вернёт LRANGE key 0 3, если в списке 10 элементов?",
        "o": [
          "3",
          "10",
          "4",
          "0"
        ],
        "a": 2,
        "e": "Обе границы включительные: индексы 0, 1, 2, 3 — четыре элемента."
      },
      {
        "q": "Какой тип лучше всего подходит для таблицы лидеров?",
        "o": [
          "Sorted Set",
          "List",
          "Hash",
          "String"
        ],
        "a": 0,
        "e": "Sorted Set хранит элементы со счётом и сразу отдаёт их упорядоченными, умеет ZRANK и ZREVRANGE."
      },
      {
        "q": "Что вернёт SADD tags a b a, если множества не было?",
        "o": [
          "(integer) 3",
          "(integer) 1",
          "(integer) 2",
          "OK"
        ],
        "a": 2,
        "e": "SADD возвращает число реально добавленных уникальных элементов: a и b."
      },
      {
        "q": "Зачем хранить объект в хеше, а не строкой JSON?",
        "o": [
          "Хеш занимает меньше места всегда",
          "JSON в Redis запрещён",
          "Хеш автоматически индексируется",
          "Можно читать и менять отдельные поля, например HINCRBY"
        ],
        "a": 3,
        "e": "С хешем не нужно перечитывать и перезаписывать весь объект ради одного поля."
      },
      {
        "q": "Что вернёт TTL для ключа без срока жизни?",
        "o": [
          "-2",
          "-1",
          "0",
          "(nil)"
        ],
        "a": 1,
        "e": "-1 — ключ существует и вечный, -2 — ключа нет."
      },
      {
        "q": "Что произойдёт со сроком жизни ключа после обычного SET key value?",
        "o": [
          "Срок сохранится",
          "Срок удвоится",
          "Срок сбросится, ключ станет вечным",
          "Ключ удалится"
        ],
        "a": 2,
        "e": "SET без KEEPTTL перезаписывает ключ целиком, вместе со сроком жизни."
      },
      {
        "q": "Что верно про транзакцию MULTI/EXEC в Redis?",
        "o": [
          "Команды выполняются подряд без вмешательства других клиентов, но отката нет",
          "При ошибке одной команды все откатываются",
          "Команды выполняются сразу после ввода",
          "Транзакции работают только с хешами"
        ],
        "a": 0,
        "e": "EXEC выполняет очередь атомарно по отношению к другим клиентам, но ошибочная команда не отменяет остальные."
      },
      {
        "q": "Подписчик подключился к каналу через минуту после PUBLISH. Получит ли он сообщение?",
        "o": [
          "Да, Redis хранит сообщения час",
          "Да, при вызове XREAD",
          "Только при PSUBSCRIBE",
          "Нет, pub/sub доставляет только текущим подписчикам"
        ],
        "a": 3,
        "e": "Pub/Sub ничего не хранит; для сохранения сообщений используют Streams."
      },
      {
        "q": "Что делать с кешем при изменении данных в базе по стратегии cache-aside?",
        "o": [
          "Ничего, TTL всё исправит мгновенно",
          "Удалить ключ кеша (инвалидация)",
          "Перезапустить Redis",
          "Увеличить TTL"
        ],
        "a": 1,
        "e": "После записи в базу ключ удаляют, и следующий запрос загрузит свежие данные."
      }
    ]
  }
]);
