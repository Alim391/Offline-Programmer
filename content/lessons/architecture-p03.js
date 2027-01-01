addLessons("architecture", [
 {
  "id": "ar-2-5",
  "body": "## Когда SQL расползается по программе\nПредставьте функцию оформления заказа. Она читает запрос, проверяет остаток, считает скидку, пишет в две таблицы и отправляет письмо. Сначала это удобно: всё в одном месте. Через полгода одинаковый `SELECT` повторяется в десяти функциях, правило скидки нельзя проверить без базы, а при ошибке посередине деньги списаны, но заказа нет.\n\nВ этом уроке мы разделим такую функцию на части. Каждая отвечает за своё:\n- **Repository** хранит и достаёт объекты;\n- **Unit of Work** следит, чтобы изменения сохранились все вместе или не сохранились совсем;\n- **сервисный слой** описывает сценарий: что делает программа по просьбе пользователя;\n- **DTO** переносит данные через границу, например в ответ API.\n\n## Repository: хранилище, похожее на коллекцию\n**Repository** (репозиторий) — объект, который выглядит как коллекция: в него можно положить заказ и взять заказ по номеру. Где данные лежат на самом деле, вызывающий код не знает. SQL остаётся внутри репозитория.\n\nСначала опишем интерфейс через `Protocol`, затем две реализации:\n```python\nimport sqlite3\nfrom dataclasses import dataclass\nfrom typing import Protocol\n\n@dataclass\nclass Product:\n    sku: str                    # артикул, по нему товар ищут\n    title: str\n    stock: int\n\nclass ProductRepository(Protocol):\n    def add(self, product: Product) -> None: ...\n    def get(self, sku: str) -> Product | None: ...\n\nclass MemoryProducts:\n    def __init__(self):\n        self.items = {}\n\n    def add(self, product):\n        self.items[product.sku] = product\n\n    def get(self, sku):\n        return self.items.get(sku)\n\nclass SqliteProducts:\n    def __init__(self, db):\n        self.db = db\n\n    def add(self, product):\n        self.db.execute(\"INSERT INTO products VALUES (?, ?, ?)\", (product.sku, product.title, product.stock))\n\n    def get(self, sku):\n        row = self.db.execute(\"SELECT sku, title, stock FROM products WHERE sku = ?\", (sku,)).fetchone()\n        return Product(*row) if row else None\n\ndef describe(repo: ProductRepository, sku):\n    product = repo.get(sku)\n    return f\"{product.title}: {product.stock} шт.\" if product else \"нет такого товара\"\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE products (sku TEXT PRIMARY KEY, title TEXT, stock INTEGER)\")\nfor repo in (MemoryProducts(), SqliteProducts(db)):\n    repo.add(Product(\"A1\", \"Чайник\", 3))\n    print(describe(repo, \"A1\"), \"|\", describe(repo, \"B2\"))\n# Чайник: 3 шт. | нет такого товара\n# Чайник: 3 шт. | нет такого товара\n```\nФункция `describe` работает с обоими хранилищами. Репозиторий возвращает **объект предметной области** `Product`, а не кортеж: превращение строки таблицы в объект — тоже его работа.\n\n### Какие методы нужны репозиторию\nМетоды называют словами задачи, а не базы. Вместо общего `execute_query(sql)` пишут `unpaid_orders()` или `by_customer(customer_id)`. Если наружу торчит SQL, репозиторий ничего не скрывает.\n\nНе делайте репозиторий для каждой таблицы. Строки заказа не живут без заказа, поэтому отдельный `OrderLineRepository` не нужен: `OrderRepository` сохраняет и читает заказ целиком.\n\n> Репозиторий не принимает бизнес-решений. Метод «взять неоплаченные заказы» ему подходит, а «отменить просроченные и вернуть деньги» — уже нет.\n\n## Транзакционная граница\nПокупка меняет две таблицы: уменьшает остаток и создаёт заказ. Если между ними случится сбой, данные разойдутся. Вы уже знаете средство: **транзакция**. Остаётся архитектурный вопрос: **кто её начинает и заканчивает?**\n\nМесто, где транзакция открывается и закрывается, называют **транзакционной границей**. Частая ошибка — `commit` внутри каждого метода репозитория:\n```python\nimport sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE stock (sku TEXT, qty INTEGER)\")\ndb.execute(\"INSERT INTO stock VALUES ('A1', 3)\")\ndb.commit()\n\ndef take(sku, qty):\n    db.execute(\"UPDATE stock SET qty = qty - ? WHERE sku = ?\", (qty, sku))\n    db.commit()                                 # рано: сценарий ещё не закончен\n\ndef create_order(customer):\n    raise ValueError(\"клиент заблокирован\")\n\ntry:\n    take(\"A1\", 2)\n    create_order(\"Аня\")\nexcept ValueError as error:\n    db.rollback()                               # откатывать уже нечего\n    print(\"Ошибка:\", error)                     # Ошибка: клиент заблокирован\nprint(db.execute(\"SELECT qty FROM stock\").fetchone()[0])        # 1\n```\nТовар списан, заказа нет. Отсюда правило: **один сценарий — одна транзакция**, а границу ставит тот, кто видит весь сценарий целиком. Репозиторий видит только один шаг, поэтому `commit` ему не доверяют.\n\n## Unit of Work: всё или ничего\n**Unit of Work** (единица работы) — объект, который собирает изменения одного сценария и сохраняет их вместе. В Python он естественно становится контекстным менеджером: вход в `with` начинает работу, выход без `commit` отменяет её.\n```python\nimport sqlite3\n\nclass Stock:\n    def __init__(self, db):\n        self.db = db\n\n    def take(self, sku, qty):\n        self.db.execute(\"UPDATE stock SET qty = qty - ? WHERE sku = ?\", (qty, sku))\n\n    def qty(self, sku):\n        return self.db.execute(\"SELECT qty FROM stock WHERE sku = ?\", (sku,)).fetchone()[0]\n\nclass Orders:\n    def __init__(self, db):\n        self.db = db\n\n    def add(self, customer, sku, qty):\n        self.db.execute(\"INSERT INTO orders VALUES (?, ?, ?)\", (customer, sku, qty))\n\nclass UnitOfWork:\n    def __init__(self, db):\n        self.db = db\n\n    def __enter__(self):\n        self.stock = Stock(self.db)             # все репозитории делят одно соединение\n        self.orders = Orders(self.db)\n        return self\n\n    def __exit__(self, kind, error, trace):\n        self.db.rollback()                      # после commit() откатывать нечего\n\n    def commit(self):\n        self.db.commit()\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE stock (sku TEXT, qty INTEGER)\")\ndb.execute(\"CREATE TABLE orders (customer TEXT, sku TEXT, qty INTEGER)\")\ndb.execute(\"INSERT INTO stock VALUES ('A1', 3)\")\ndb.commit()\n\nwith UnitOfWork(db) as uow:\n    uow.stock.take(\"A1\", 2)\n    uow.orders.add(\"Аня\", \"A1\", 2)\n    uow.commit()\n\ntry:\n    with UnitOfWork(db) as uow:\n        uow.stock.take(\"A1\", 1)\n        raise RuntimeError(\"сбой до commit\")\nexcept RuntimeError as error:\n    print(error)                                # сбой до commit\n\nprint(Stock(db).qty(\"A1\"))                                              # 1\nprint(db.execute(\"SELECT COUNT(*) FROM orders\").fetchone()[0])          # 1\n```\nОстаток равен 1, а не 0: второе списание отменено. Обратите внимание на три решения:\n- репозитории внутри одного UoW работают через **одно соединение**, иначе это были бы разные транзакции;\n- `commit()` вызывают **явно**, а забытый `commit` безопасно превращается в откат;\n- `__exit__` возвращает `None`, поэтому исключение идёт дальше и не теряется.\n\nПолный вариант паттерна запоминает новые, изменённые и удалённые объекты, а при `commit` сам выполняет `INSERT`, `UPDATE` и `DELETE`. Так устроена `Session` из SQLAlchemy — готовый Unit of Work. В Django границу ставит `transaction.atomic()`.\n\n## Сервисный слой: сценарии программы\n**Сервисный слой** — функции или классы, каждая из которых выполняет один сценарий: «оформить заказ», «сменить пароль», «вернуть товар». Он получает простые данные, берёт объекты из репозиториев, просит их выполнить правила, ставит транзакционную границу и возвращает результат.\n\nСервис **не знает**, откуда пришла просьба: из веб-запроса, консоли или фоновой задачи. Поэтому в нём нет `request`, кодов HTTP и `print`.\n```python\nfrom dataclasses import dataclass\n\nclass NotFound(Exception): ...\nclass OutOfStock(Exception): ...\n\n@dataclass\nclass Product:\n    sku: str\n    stock: int\n\n    def reserve(self, qty):                     # правило живёт в объекте\n        if qty > self.stock:\n            raise OutOfStock(f\"есть только {self.stock}\")\n        self.stock -= qty\n\nclass FakeUow:                                  # замена базы для проверки\n    def __init__(self, products):\n        self.products = {p.sku: p for p in products}\n        self.committed = False\n    def __enter__(self):\n        return self\n    def __exit__(self, *args):\n        pass\n    def commit(self):\n        self.committed = True\n\ndef buy(uow, sku, qty):                         # сервис: один сценарий\n    with uow:\n        product = uow.products.get(sku)\n        if product is None:\n            raise NotFound(sku)\n        product.reserve(qty)\n        uow.commit()\n        return product.stock\n\ndef http_handler(uow, data):                    # граница: перевод в коды HTTP\n    try:\n        return 200, {\"left\": buy(uow, data[\"sku\"], data[\"qty\"])}\n    except NotFound as error:\n        return 404, {\"error\": f\"нет товара {error}\"}\n    except OutOfStock as error:\n        return 409, {\"error\": str(error)}\n\nuow = FakeUow([Product(\"A1\", 5)])\nprint(http_handler(uow, {\"sku\": \"A1\", \"qty\": 2}))   # (200, {'left': 3})\nprint(http_handler(uow, {\"sku\": \"A1\", \"qty\": 9}))   # (409, {'error': 'есть только 3'})\nprint(http_handler(uow, {\"sku\": \"Z9\", \"qty\": 1}))   # (404, {'error': 'нет товара Z9'})\nprint(uow.committed)                                # True\n```\nВся программа проверена без базы и сервера. `FakeUow` — поддельная единица работы: она ведёт себя как настоящая, но хранит всё в словаре и запоминает, был ли `commit`. По-настоящему откатывать она не умеет, поэтому сам откат проверяют интеграционным тестом с базой.\n\n### Где писать правило\n- «Нельзя зарезервировать больше, чем есть» — правило одного объекта, место ему в `Product`.\n- «Найти товар, зарезервировать, сохранить, послать письмо» — порядок шагов, это сервис.\n- «Поле `qty` должно быть числом» — проверка формата, это граница (Pydantic, форма).\n\nЕсли в сервисах собрались все правила, а объекты только хранят поля, получается **анемичная модель**: одно и то же условие начинает повторяться в разных сервисах.\n\n## DTO: объект для перевозки данных\n**DTO** (data transfer object, объект передачи данных) — простой набор полей без логики. Он пересекает границу: от сервиса к API, между программами. Удобно писать его как неизменяемый `dataclass`.\n\nЗачем, если есть сам объект `User`? Внутренний объект содержит лишнее и меняется вместе с базой. Отдавая его наружу, вы раскрываете внутренности, а переименование колонки ломает чужие программы.\n```python\nfrom dataclasses import asdict, dataclass\n\n@dataclass\nclass User:                     # внутренний объект\n    id: int\n    first_name: str\n    last_name: str\n    password_hash: str\n\n@dataclass(frozen=True)\nclass UserDto:                  # то, что видно снаружи\n    id: int\n    name: str\n\ndef to_dto(user):\n    return UserDto(id=user.id, name=f\"{user.first_name} {user.last_name}\")\n\nuser = User(7, \"Анна\", \"Котова\", \"$argon2id$...\")\nprint(asdict(to_dto(user)))     # {'id': 7, 'name': 'Анна Котова'}\n```\nХеш пароля физически не может утечь: в `UserDto` нет такого поля. Модели Pydantic в FastAPI и сериализаторы DRF играют ту же роль на входе и выходе.\n\n## Письма и другие действия вне базы\nБаза умеет отменить `UPDATE`, но не умеет отозвать письмо. Поэтому внутри транзакции письма только складывают в список, а отправляют **после** успешного `commit`.\nОстаётся редкий случай: `commit` прошёл, а программа упала до отправки. Его решает приём Outbox, он ждёт вас в уроке о событиях. Ещё одно правило: не держите транзакцию открытой, пока ждёте чужой сервер. Она может удерживать блокировки и мешать остальным.\n\n## Нужно ли это всегда\nДля программы из трёх форм хватит обычных запросов через ORM. Репозиторий и UoW окупаются, когда:\n- правил много, и их хочется проверять без базы;\n- один сценарий меняет несколько таблиц;\n- один сценарий вызывают из разных мест: сайта, API, консоли.\n\nНе стоит оборачивать ORM репозиторием, который просто повторяет её методы один к одному: это слой без пользы.\n\n## Частые ошибки\n- Репозиторий возвращает строки таблицы или объект запроса, и SQL снова протекает наружу.\n\n- Сервис возвращает коды HTTP или читает `request`: из консоли его уже не вызвать.\n- `__exit__` возвращает `True` и молча глотает ошибки.\n\n## Итоги\n- Repository прячет хранение и выглядит как коллекция объектов.\n- Транзакционную границу ставит сценарий, а не отдельный шаг.\n- Unit of Work сохраняет все изменения сценария вместе; без `commit` он откатывает их.\n- Сервисный слой описывает сценарии и не знает про HTTP и SQL.\n- DTO переносит через границу только разрешённые поля.\n- Письма и запросы к чужим сервисам делают после `commit`.",
  "tasks": [
   {
    "q": "Напишите репозиторий в памяти. Класс «MemoryTasks» хранит задачи по номеру и умеет добавлять, находить и удалять. Повторное добавление с тем же номером запрещено.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 100). В каждой из следующих n строк — команда: «add номер название» (название — одно слово), «get номер» или «remove номер». Номер — целое число от 1 до 1000.\n\nВыходные данные:\nДля каждой команды — одна строка. Для add: «добавлено» или «уже есть». Для get: название или «не найдено». Для remove: «удалено» или «не найдено».",
    "lang": "python",
    "starter": "class MemoryTasks:\n    def __init__(self):\n        self.items = {}",
    "solution": "class MemoryTasks:\n    def __init__(self):\n        self.items = {}\n\n    def add(self, number, title):\n        if number in self.items:\n            return False\n        self.items[number] = title\n        return True\n\n    def get(self, number):\n        return self.items.get(number)\n\n    def remove(self, number):\n        return self.items.pop(number, None) is not None\n\nrepo = MemoryTasks()\nfor _ in range(int(input())):\n    command, number, *rest = input().split()\n    if command == \"add\":\n        print(\"добавлено\" if repo.add(number, rest[0]) else \"уже есть\")\n    elif command == \"get\":\n        print(repo.get(number) or \"не найдено\")\n    else:\n        print(\"удалено\" if repo.remove(number) else \"не найдено\")",
    "method": "Репозиторий сам ничего не печатает: он возвращает результат, а слова для пользователя выбирает внешний код. Благодаря этому тот же класс можно использовать в сайте или в тесте. Метод pop с запасным значением None удаляет запись и сразу говорит, была ли она.",
    "tests": [
     {
      "input": "4\nadd 1 отчёт\nget 1\nremove 1\nget 1",
      "expected": "добавлено\nотчёт\nудалено\nне найдено"
     },
     {
      "input": "3\nadd 5 письмо\nadd 5 звонок\nget 5",
      "expected": "добавлено\nуже есть\nписьмо"
     },
     {
      "input": "1\nremove 7",
      "expected": "не найдено"
     }
    ]
   },
   {
    "q": "Спрячьте SQL в репозиторий. Допишите класс «SqliteOrders»: метод «add» сохраняет заказ, а метод «unpaid» возвращает список неоплаченных объектов «Order» от самого дорогого к самому дешёвому (при равной сумме — по возрастанию номера). Код вне класса не должен содержать SQL.\n\nВходные данные:\nВ первой строке — целое число заказов n (от 1 до 50). В каждой из следующих n строк через пробел: номер (целое число, без повторов), сумма (целое число от 1 до 100000) и признак оплаты (0 или 1).\n\nВыходные данные:\nДля каждого неоплаченного заказа — строка «№номер: сумма руб.». Если таких нет, выведите «всё оплачено».",
    "lang": "python",
    "starter": "import sqlite3\nfrom dataclasses import dataclass\n\n@dataclass\nclass Order:\n    id: int\n    total: int\n    paid: bool\n\nclass SqliteOrders:\n    def __init__(self, db):\n        self.db = db\n        db.execute(\"CREATE TABLE orders (id INTEGER PRIMARY KEY, total INTEGER, paid INTEGER)\")",
    "solution": "import sqlite3\nfrom dataclasses import dataclass\n\n@dataclass\nclass Order:\n    id: int\n    total: int\n    paid: bool\n\nclass SqliteOrders:\n    def __init__(self, db):\n        self.db = db\n        db.execute(\"CREATE TABLE orders (id INTEGER PRIMARY KEY, total INTEGER, paid INTEGER)\")\n\n    def add(self, order):\n        self.db.execute(\"INSERT INTO orders VALUES (?, ?, ?)\", (order.id, order.total, int(order.paid)))\n\n    def unpaid(self):\n        rows = self.db.execute(\"SELECT id, total, paid FROM orders WHERE paid = 0 ORDER BY total DESC, id\")\n        return [Order(id, total, bool(paid)) for id, total, paid in rows]\n\nrepo = SqliteOrders(sqlite3.connect(\":memory:\"))\nfor _ in range(int(input())):\n    number, total, paid = map(int, input().split())\n    repo.add(Order(number, total, bool(paid)))\norders = repo.unpaid()\nfor order in orders:\n    print(f\"№{order.id}: {order.total} руб.\")\nif not orders:\n    print(\"всё оплачено\")",
    "method": "Метод назван словами задачи — unpaid, а фильтр и сортировка скрыты внутри. Наружу выходят объекты Order, а не кортежи. Если завтра признак оплаты переедет в другую таблицу, изменится только этот класс.",
    "tests": [
     {
      "input": "3\n1 500 0\n2 900 1\n3 1200 0",
      "expected": "№3: 1200 руб.\n№1: 500 руб."
     },
     {
      "input": "1\n7 100 1",
      "expected": "всё оплачено"
     },
     {
      "input": "3\n9 300 0\n4 300 0\n5 50 0",
      "expected": "№4: 300 руб.\n№9: 300 руб.\n№5: 50 руб."
     }
    ]
   },
   {
    "q": "Превратите внутренний объект в DTO для ответа API. Наружу можно отдать только четыре поля: «id», «name» (имя и фамилия через пробел), «email_hint» (первая буква почты, затем «***» и часть начиная с @) и «adult» (true, если возраст не меньше 18).\n\nВходные данные:\nОдна строка — объект пользователя в формате JSON с полями id (целое число), first_name, last_name, email, password_hash (строки) и age (целое число от 0 до 120). Могут быть и другие поля.\n\nВыходные данные:\nОдна строка — объект JSON с полями id, name, email_hint, adult именно в этом порядке. Печатайте его через json.dumps с параметром ensure_ascii=False.",
    "lang": "python",
    "starter": "import json\nfrom dataclasses import asdict, dataclass\n\n@dataclass(frozen=True)\nclass UserDto:\n    id: int\n    name: str\n    email_hint: str\n    adult: bool\n\nuser = json.loads(input())",
    "solution": "import json\nfrom dataclasses import asdict, dataclass\n\n@dataclass(frozen=True)\nclass UserDto:\n    id: int\n    name: str\n    email_hint: str\n    adult: bool\n\ndef to_dto(user):\n    email = user[\"email\"]\n    return UserDto(\n        id=user[\"id\"],\n        name=f\"{user['first_name']} {user['last_name']}\",\n        email_hint=email[0] + \"***\" + email[email.index(\"@\"):],\n        adult=user[\"age\"] >= 18,\n    )\n\nuser = json.loads(input())\nprint(json.dumps(asdict(to_dto(user)), ensure_ascii=False))",
    "method": "DTO перечисляет разрешённые поля, поэтому хеш пароля и любые новые внутренние поля не попадут в ответ. Было бы хуже скопировать весь словарь и удалить из него секреты: забытое поле сразу утекло бы.",
    "tests": [
     {
      "input": "{\"id\": 1, \"first_name\": \"Анна\", \"last_name\": \"Котова\", \"email\": \"anna@mail.ru\", \"password_hash\": \"x1\", \"age\": 30}",
      "expected": "{\"id\": 1, \"name\": \"Анна Котова\", \"email_hint\": \"a***@mail.ru\", \"adult\": true}"
     },
     {
      "input": "{\"id\": 22, \"first_name\": \"Олег\", \"last_name\": \"Ли\", \"email\": \"o@site.org\", \"password_hash\": \"zz\", \"age\": 17, \"is_admin\": true}",
      "expected": "{\"id\": 22, \"name\": \"Олег Ли\", \"email_hint\": \"o***@site.org\", \"adult\": false}"
     },
     {
      "input": "{\"age\": 18, \"email\": \"kira.b@post.com\", \"last_name\": \"Белая\", \"first_name\": \"Кира\", \"id\": 3, \"password_hash\": \"q\", \"salary\": 900}",
      "expected": "{\"id\": 3, \"name\": \"Кира Белая\", \"email_hint\": \"k***@post.com\", \"adult\": true}"
     }
    ]
   },
   {
    "q": "Допишите Unit of Work для переводов между счетами. Деньги сначала снимаются, затем зачисляются. Если денег не хватает или счёта-получателя нет, весь перевод отменяется. Методы «__exit__» и «commit» нужно написать самостоятельно.\n\nВходные данные:\nВ первой строке — счета через пробел в виде имя:баланс (от 1 до 10 счетов, баланс — целое число от 0 до 100000). Во второй строке — целое число переводов n (от 1 до 50). В каждой из следующих n строк: откуда, куда и сумма через пробел. Счёт «откуда» всегда существует, счета «откуда» и «куда» разные.\n\nВыходные данные:\nДля каждого перевода — строка «готово» или «отмена». В последней строке — балансы в виде имя:баланс через пробел, в порядке первой строки.",
    "lang": "python",
    "starter": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER CHECK (balance >= 0))\")\n\nclass UnitOfWork:\n    def __init__(self, db):\n        self.db = db\n\n    def __enter__(self):\n        return self\n\ndef transfer(uow, source, target, amount):\n    with uow:\n        uow.db.execute(\"UPDATE accounts SET balance = balance - ? WHERE name = ?\", (amount, source))\n        cursor = uow.db.execute(\"UPDATE accounts SET balance = balance + ? WHERE name = ?\", (amount, target))\n        if cursor.rowcount == 0:\n            raise ValueError(\"нет получателя\")\n        uow.commit()",
    "solution": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER CHECK (balance >= 0))\")\n\nclass UnitOfWork:\n    def __init__(self, db):\n        self.db = db\n\n    def __enter__(self):\n        return self\n\n    def __exit__(self, kind, error, trace):\n        self.db.rollback()\n\n    def commit(self):\n        self.db.commit()\n\ndef transfer(uow, source, target, amount):\n    with uow:\n        uow.db.execute(\"UPDATE accounts SET balance = balance - ? WHERE name = ?\", (amount, source))\n        cursor = uow.db.execute(\"UPDATE accounts SET balance = balance + ? WHERE name = ?\", (amount, target))\n        if cursor.rowcount == 0:\n            raise ValueError(\"нет получателя\")\n        uow.commit()\n\nfor part in input().split():\n    name, balance = part.split(\":\")\n    db.execute(\"INSERT INTO accounts VALUES (?, ?)\", (name, int(balance)))\ndb.commit()\nfor _ in range(int(input())):\n    source, target, amount = input().split()\n    try:\n        transfer(UnitOfWork(db), source, target, int(amount))\n        print(\"готово\")\n    except (ValueError, sqlite3.IntegrityError):\n        print(\"отмена\")\nprint(*(f\"{name}:{balance}\" for name, balance in db.execute(\"SELECT name, balance FROM accounts ORDER BY rowid\")))",
    "method": "Выход из with всегда вызывает rollback. После commit откатывать нечего, а при исключении отменяется уже выполненное снятие денег. Нехватку денег замечает ограничение CHECK: база выбрасывает IntegrityError. Не забудьте commit после заполнения счетов, иначе первый откат сотрёт и их.",
    "tests": [
     {
      "input": "anna:100 oleg:50\n2\nanna oleg 30\noleg anna 500",
      "expected": "готово\nотмена\nanna:70 oleg:80"
     },
     {
      "input": "a:10 b:0\n2\na ghost 5\na b 10",
      "expected": "отмена\nготово\na:0 b:10"
     },
     {
      "input": "one:100 two:0 three:5\n3\none two 100\ntwo three 101\ntwo three 1",
      "expected": "готово\nотмена\nготово\none:0 two:99 three:6"
     }
    ]
   },
   {
    "q": "Напишите сервис «register» и проверьте его с поддельным репозиторием. Сервис получает почту, приводит её к нижнему регистру и проверяет по порядку: есть ли символ «@» (иначе ошибка «BadEmail») и свободна ли почта (иначе «Busy»). Если всё хорошо, он сохраняет пользователя и возвращает его номер: 1, 2, 3 и так далее. Граница переводит результат в код HTTP.\n\nВходные данные:\nВ первой строке — целое число запросов n (от 1 до 50). В каждой из следующих n строк — почта, одно слово.\n\nВыходные данные:\nДля каждого запроса — строка «201 номер», «422» для BadEmail или «409» для Busy. В последней строке — «всего: k», где k — число сохранённых пользователей.",
    "lang": "python",
    "starter": "class BadEmail(Exception): ...\nclass Busy(Exception): ...\n\nclass FakeUsers:\n    def __init__(self):\n        self.emails = []\n\n    def exists(self, email):\n        return email in self.emails\n\n    def add(self, email):\n        self.emails.append(email)\n        return len(self.emails)",
    "solution": "class BadEmail(Exception): ...\nclass Busy(Exception): ...\n\nclass FakeUsers:\n    def __init__(self):\n        self.emails = []\n\n    def exists(self, email):\n        return email in self.emails\n\n    def add(self, email):\n        self.emails.append(email)\n        return len(self.emails)\n\ndef register(users, email):\n    email = email.lower()\n    if \"@\" not in email:\n        raise BadEmail(email)\n    if users.exists(email):\n        raise Busy(email)\n    return users.add(email)\n\ndef handler(users, email):\n    try:\n        return f\"201 {register(users, email)}\"\n    except BadEmail:\n        return \"422\"\n    except Busy:\n        return \"409\"\n\nusers = FakeUsers()\nfor _ in range(int(input())):\n    print(handler(users, input()))\nprint(\"всего:\", len(users.emails))",
    "method": "Сервис говорит на языке задачи: «почта занята». О коде 409 знает только граница handler. Если завтра регистрацию понадобится запустить из консоли, register не изменится. Почту приводят к одному виду до проверки, иначе Anna@x.ru и anna@x.ru станут двумя пользователями.",
    "tests": [
     {
      "input": "3\nanna@x.ru\nAnna@X.ru\noleg@x.ru",
      "expected": "201 1\n409\n201 2\nвсего: 2"
     },
     {
      "input": "2\nanna.x.ru\nANNA.X.RU",
      "expected": "422\n422\nвсего: 0"
     },
     {
      "input": "1\nk@k.k",
      "expected": "201 1\nвсего: 1"
     }
    ]
   },
   {
    "q": "Найдите сценарии с неверной транзакционной границей. Журнал содержит операции нескольких сценариев вперемешку. Сценарий верный, если в нём ровно один commit и после commit нет операций записи (write). Операция mail до commit — тоже ошибка.\n\nВходные данные:\nВ первой строке — целое число строк журнала n (от 1 до 200). В каждой из следующих n строк: имя сценария и операция через пробел. Операции: read, write, commit, mail.\n\nВыходные данные:\nДля каждого сценария в порядке появления — строка «имя: ок» или «имя: причина». Причина — первая подходящая из списка: «нет commit», «несколько commit», «запись после commit», «письмо до commit».",
    "lang": "python",
    "starter": "",
    "solution": "scenarios = {}\nfor _ in range(int(input())):\n    name, operation = input().split()\n    scenarios.setdefault(name, []).append(operation)\n\ndef check(operations):\n    commits = operations.count(\"commit\")\n    if commits == 0:\n        return \"нет commit\"\n    if commits > 1:\n        return \"несколько commit\"\n    border = operations.index(\"commit\")\n    if \"write\" in operations[border:]:\n        return \"запись после commit\"\n    if \"mail\" in operations[:border]:\n        return \"письмо до commit\"\n    return \"ок\"\n\nfor name, operations in scenarios.items():\n    print(f\"{name}: {check(operations)}\")",
    "method": "Сначала операции раскладывают по сценариям, словарь сохраняет порядок появления. Затем список делят точкой commit на «до» и «после». Запись после commit останется несохранённой, а письмо до commit уйдёт, даже если сохранение сорвётся.",
    "tests": [
     {
      "input": "7\nbuy read\nbuy write\npay write\nbuy commit\npay mail\npay commit\nbuy mail",
      "expected": "buy: ок\npay: письмо до commit"
     },
     {
      "input": "7\na write\na commit\na write\na commit\nb write\nc commit\nc write",
      "expected": "a: несколько commit\nb: нет commit\nc: запись после commit"
     },
     {
      "input": "2\nview read\nview commit",
      "expected": "view: ок"
     }
    ]
   },
   {
    "q": "Напишите Unit of Work, который запоминает изменения и выполняет их только при commit. Он ведёт три списка: новые, изменённые и удалённые объекты. Правила: изменение нового объекта ничего не добавляет (он и так будет вставлен целиком); удаление нового объекта просто убирает его из новых; удаление изменённого убирает его из изменённых; повторное изменение не даёт второй команды. После commit все списки пустые, команда rollback тоже их очищает.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 100). В каждой из следующих n строк: «new имя», «dirty имя», «delete имя», «commit» или «rollback». Имя удалённого объекта до следующего commit или rollback больше не встречается.\n\nВыходные данные:\nНа каждый commit — одна строка: команды через «; » в порядке: все INSERT, все UPDATE, все DELETE, внутри группы — в порядке регистрации. Вид команды — «INSERT имя». Если изменений нет, выведите «нечего сохранять». На rollback выведите «откат».",
    "lang": "python",
    "starter": "class UnitOfWork:\n    def __init__(self):\n        self.new, self.dirty, self.deleted = [], [], []",
    "solution": "class UnitOfWork:\n    def __init__(self):\n        self.clear()\n\n    def clear(self):\n        self.new, self.dirty, self.deleted = [], [], []\n\n    def register_new(self, name):\n        self.new.append(name)\n\n    def register_dirty(self, name):\n        if name not in self.new and name not in self.dirty:\n            self.dirty.append(name)\n\n    def register_deleted(self, name):\n        if name in self.new:\n            self.new.remove(name)\n            return\n        if name in self.dirty:\n            self.dirty.remove(name)\n        self.deleted.append(name)\n\n    def commit(self):\n        plan = [f\"INSERT {x}\" for x in self.new]\n        plan += [f\"UPDATE {x}\" for x in self.dirty]\n        plan += [f\"DELETE {x}\" for x in self.deleted]\n        self.clear()\n        return plan\n\nuow = UnitOfWork()\nactions = {\"new\": uow.register_new, \"dirty\": uow.register_dirty, \"delete\": uow.register_deleted}\nfor _ in range(int(input())):\n    command, *name = input().split()\n    if command == \"commit\":\n        print(\"; \".join(uow.commit()) or \"нечего сохранять\")\n    elif command == \"rollback\":\n        uow.clear()\n        print(\"откат\")\n    else:\n        actions[command](name[0])",
    "method": "Так внутри работает Session в SQLAlchemy: до commit изменения только записываются, а потом превращаются в минимальный набор команд. Главная тонкость — пересечения состояний: объект, созданный и удалённый в одной единице работы, вообще не должен дойти до базы.",
    "tests": [
     {
      "input": "5\nnew чай\ndirty чай\ndirty кофе\ndirty кофе\ncommit",
      "expected": "INSERT чай; UPDATE кофе"
     },
     {
      "input": "6\nnew чай\ndelete чай\ncommit\ndirty сок\nrollback\ncommit",
      "expected": "нечего сохранять\nоткат\nнечего сохранять"
     },
     {
      "input": "5\ndelete суп\ndirty сок\ndelete сок\nnew вода\ncommit",
      "expected": "INSERT вода; DELETE суп; DELETE сок"
     }
    ]
   },
   {
    "q": "Определите, какой части программы принадлежит каждый кусок кода. Варианты: репозиторий, uow, сервис, dto.\nКод А: класс с полями id и name без методов, его превращают в JSON для ответа.\nКод Б: метод выполняет SELECT и возвращает объект Order.\nКод В: функция берёт заказ и склад, вызывает их методы, затем commit.\nКод Г: менеджер контекста отменяет изменения, если commit не вызвали.\n\nЧто нужно написать:\nЧетыре строки, по одной на каждый код, в порядке А, Б, В, Г. В каждой строке — только один вариант из списка.",
    "lang": "text",
    "starter": "А\nБ\nВ\nГ",
    "solution": "dto\nрепозиторий\nсервис\nuow",
    "method": "Подсказка — вопрос «за что отвечает?». Перевозит данные — DTO. Достаёт объекты из хранилища — репозиторий. Ведёт сценарий по шагам — сервис. Держит транзакционную границу — Unit of Work.",
    "tests": [
     {
      "check": "lines.length === 4 && /(^|[^a-zа-яё])dto$/i.test(lines[0].trim())",
      "label": "Ответов четыре, А определён верно"
     },
     {
      "check": "lines.length === 4 && /(репозиторий|repository)$/i.test(lines[1].trim())",
      "label": "Б определён верно"
     },
     {
      "check": "lines.length === 4 && /(сервис|сервисный слой)$/i.test(lines[2].trim()) && /(uow|unit of work)$/i.test(lines[3].trim())",
      "label": "В и Г определены верно"
     }
    ]
   },
   {
    "q": "Замените хранилище, не трогая сервис. Сервис «rename» готов и работает с любым репозиторием, у которого есть методы «get» и «save». Напишите класс «JsonNotes»: он хранит все заметки одной строкой JSON в поле «self.text» и при каждом save записывает её заново. Ключи должны идти по алфавиту.\n\nВходные данные:\nВ первой строке — начальное хранилище: объект JSON, где ключ — имя заметки, а значение — текст. Во второй строке — целое число команд n (от 1 до 30). В каждой из следующих n строк: имя заметки и новый текст через пробел (в тексте могут быть пробелы).\n\nВыходные данные:\nДля каждой команды — строка «старый текст -> новый текст» или «нет заметки имя». В последней строке — содержимое «repo.text».",
    "lang": "python",
    "starter": "import json\n\ndef rename(repo, name, text):\n    old = repo.get(name)\n    if old is None:\n        return f\"нет заметки {name}\"\n    repo.save(name, text)\n    return f\"{old} -> {text}\"\n\nclass JsonNotes:\n    def __init__(self, text):\n        self.text = text",
    "solution": "import json\n\ndef rename(repo, name, text):\n    old = repo.get(name)\n    if old is None:\n        return f\"нет заметки {name}\"\n    repo.save(name, text)\n    return f\"{old} -> {text}\"\n\nclass JsonNotes:\n    def __init__(self, text):\n        self.text = text\n\n    def get(self, name):\n        return json.loads(self.text).get(name)\n\n    def save(self, name, value):\n        data = json.loads(self.text)\n        data[name] = value\n        self.text = json.dumps(data, ensure_ascii=False, sort_keys=True)\n\nrepo = JsonNotes(input())\nfor _ in range(int(input())):\n    name, text = input().split(maxsplit=1)\n    print(rename(repo, name, text))\nprint(repo.text)",
    "method": "Сервис зависит только от двух методов, поэтому ему всё равно, словарь это, файл или база. Превращение в JSON и обратно — внутренняя забота репозитория. Здесь каждое чтение разбирает весь текст: это медленно на больших данных, зато интерфейс позволит заменить способ хранения позже.",
    "tests": [
     {
      "input": "{\"b\": \"купить хлеб\", \"a\": \"позвонить\"}\n2\nb купить молоко\nc спать",
      "expected": "купить хлеб -> купить молоко\nнет заметки c\n{\"a\": \"позвонить\", \"b\": \"купить молоко\"}"
     },
     {
      "input": "{}\n1\nx y",
      "expected": "нет заметки x\n{}"
     },
     {
      "input": "{\"план\": \"один\"}\n2\nплан два\nплан три",
      "expected": "один -> два\nдва -> три\n{\"план\": \"три\"}"
     }
    ]
   },
   {
    "q": "Соберите оформление заказа целиком: сервис, Unit of Work и письма после commit. Заказ содержит несколько товаров. Если хотя бы одного товара не хватает или его нет на складе, не меняется ничего. Письмо отправляется только после успешного commit. Остатки храните в SQLite и отменяйте изменения через rollback.\n\nВходные данные:\nВ первой строке — склад: пары товар:количество через пробел (от 1 до 10 товаров, количество от 0 до 1000). Во второй строке — целое число заказов n (от 1 до 30). В каждой из следующих n строк: имя клиента и один или несколько товаров в виде товар:количество через пробел (количество от 1 до 100, товар в заказе не повторяется).\n\nВыходные данные:\nДля каждого заказа: если он оформлен — две строки: «заказ k сохранён» и «письмо: имя», где k — порядковый номер среди сохранённых заказов. Если нет — одна строка «отказ имя: товар», где товар — первый, которого не хватило. В последней строке — остатки в виде товар:количество через пробел, в порядке первой строки.",
    "lang": "python",
    "starter": "import sqlite3\n\nclass OutOfStock(Exception): ...\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE stock (sku TEXT PRIMARY KEY, qty INTEGER)\")\ndb.execute(\"CREATE TABLE orders (id INTEGER PRIMARY KEY, customer TEXT)\")",
    "solution": "import sqlite3\n\nclass OutOfStock(Exception): ...\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE stock (sku TEXT PRIMARY KEY, qty INTEGER)\")\ndb.execute(\"CREATE TABLE orders (id INTEGER PRIMARY KEY, customer TEXT)\")\n\nclass UnitOfWork:\n    def __init__(self, db):\n        self.db = db\n        self.mails = []\n\n    def __enter__(self):\n        return self\n\n    def __exit__(self, kind, error, trace):\n        self.db.rollback()\n\n    def take(self, sku, qty):\n        cursor = self.db.execute(\"UPDATE stock SET qty = qty - ? WHERE sku = ? AND qty >= ?\", (qty, sku, qty))\n        if cursor.rowcount == 0:\n            raise OutOfStock(sku)\n\n    def add_order(self, customer):\n        return self.db.execute(\"INSERT INTO orders (customer) VALUES (?)\", (customer,)).lastrowid\n\n    def commit(self):\n        self.db.commit()\n\ndef place_order(uow, customer, items):\n    with uow:\n        number = uow.add_order(customer)\n        for sku, qty in items:\n            uow.take(sku, qty)\n        uow.mails.append(f\"письмо: {customer}\")\n        uow.commit()\n    return number\n\nfor part in input().split():\n    sku, qty = part.split(\":\")\n    db.execute(\"INSERT INTO stock VALUES (?, ?)\", (sku, int(qty)))\ndb.commit()\nfor _ in range(int(input())):\n    customer, *parts = input().split()\n    items = [(sku, int(qty)) for sku, qty in (part.split(\":\") for part in parts)]\n    uow = UnitOfWork(db)\n    try:\n        print(f\"заказ {place_order(uow, customer, items)} сохранён\")\n        print(*uow.mails, sep=\"\\n\")\n    except OutOfStock as error:\n        print(f\"отказ {customer}: {error}\")\nprint(*(f\"{sku}:{qty}\" for sku, qty in db.execute(\"SELECT sku, qty FROM stock ORDER BY rowid\")))",
    "method": "Условие qty >= ? прямо в UPDATE совмещает проверку и списание: если строка не изменилась, товара не хватило. Исключение выходит из with, и rollback возвращает и товары, и заказ. Номер отменённого заказа освобождается, поэтому следующий успешный получает его. Письма лежат в списке и печатаются, когда commit уже прошёл.",
    "tests": [
     {
      "input": "чай:5 сахар:1\n3\nАня чай:2 сахар:1\nОлег чай:1 сахар:1\nИра чай:3",
      "expected": "заказ 1 сохранён\nписьмо: Аня\nотказ Олег: сахар\nзаказ 2 сохранён\nписьмо: Ира\nчай:0 сахар:0"
     },
     {
      "input": "чай:5\n1\nАня мёд:1 чай:9",
      "expected": "отказ Аня: мёд\nчай:5"
     },
     {
      "input": "a:1 b:1\n2\nX a:1 b:2\nY a:1 b:1",
      "expected": "отказ X: b\nзаказ 1 сохранён\nписьмо: Y\na:0 b:0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что скрывает от остальной программы паттерн Repository?",
    "o": [
     "Порядок шагов пользовательского сценария",
     "Формат ответа, который получает браузер",
     "Способ хранения и загрузки объектов",
     "Способ отправки писем пользователям"
    ],
    "a": 2,
    "e": "Репозиторий выглядит как коллекция объектов, а SQL или файл остаются внутри него."
   },
   {
    "q": "Что произойдёт при выходе из with UnitOfWork, если commit() не вызвали?",
    "o": [
     "Изменения будут отменены",
     "Изменения сохранятся автоматически",
     "Программа остановится с SyntaxError",
     "Сохранится только первое изменение"
    ],
    "a": 0,
    "e": "Безопасное поведение по умолчанию — откат: сохраняется только то, что подтвердили явно."
   },
   {
    "q": "Почему commit внутри каждого метода репозитория — плохая идея?",
    "o": [
     "База не разрешает больше одного commit в день",
     "Сценарий распадается на отдельные транзакции",
     "Методы репозитория перестают возвращать объекты",
     "Запросы SELECT после commit становятся невозможны"
    ],
    "a": 1,
    "e": "Если второй шаг упадёт, первый уже сохранён и откату не поддаётся."
   },
   {
    "q": "Кто должен ставить транзакционную границу?",
    "o": [
     "Каждый метод репозитория самостоятельно",
     "Шаблон страницы после вывода данных",
     "Тот, кто видит весь сценарий: сервисный слой",
     "Объект DTO при превращении в JSON"
    ],
    "a": 2,
    "e": "Только сценарий знает, какие шаги обязаны сохраниться вместе."
   },
   {
    "q": "Почему репозитории одной единицы работы делят одно соединение с базой?",
    "o": [
     "Иначе Python не создаст второй объект",
     "Иначе таблицы получат одинаковые имена",
     "Транзакция принадлежит соединению",
     "Второе соединение умеет только читать"
    ],
    "a": 2,
    "e": "Разные соединения — это разные транзакции: сохранить или отменить их вместе не получится."
   },
   {
    "q": "Чего НЕ должно быть в функции сервисного слоя?",
    "o": [
     "Вызова методов репозитория",
     "Вызова правил предметного объекта",
     "Кодов ответа HTTP и чтения request",
     "Исключений вроде OutOfStock"
    ],
    "a": 2,
    "e": "Сервис не знает, кто его вызвал: сайт, консоль или фоновая задача. Коды HTTP выбирает граница."
   },
   {
    "q": "Чем полезен отдельный UserDto вместо объекта User в ответе API?",
    "o": [
     "Он сам сохраняет пользователя в базу",
     "Наружу попадают только перечисленные поля",
     "Он шифрует все поля перед отправкой",
     "Он проверяет пароль при входе на сайт"
    ],
    "a": 1,
    "e": "DTO — список разрешённых полей, поэтому хеш пароля и внутренние данные не утекут."
   },
   {
    "q": "Когда отправлять письмо о заказе?",
    "o": [
     "Сразу после первого INSERT",
     "После успешного commit",
     "До начала транзакции",
     "Внутри __exit__ при ошибке"
    ],
    "a": 1,
    "e": "Письмо нельзя откатить, поэтому сначала убеждаются, что заказ сохранён."
   },
   {
    "q": "Какой готовый объект SQLAlchemy реализует Unit of Work?",
    "o": [
     "Column",
     "Engine",
     "select",
     "Session"
    ],
    "a": 3,
    "e": "Session отслеживает новые, изменённые и удалённые объекты и отправляет их в базу в одной транзакции."
   },
   {
    "q": "Что такое анемичная модель?",
    "o": [
     "Таблица базы данных без первичного ключа",
     "Объекты только хранят поля, а правила — в сервисах",
     "Репозиторий, который хранит данные в памяти",
     "Класс, у которого слишком много методов"
    ],
    "a": 1,
    "e": "Без правил в самих объектах одно условие начинает повторяться в разных сервисах."
   }
  ]
 },
 {
  "id": "ar-3-1",
  "body": "## Архитектурные стили: форма всей программы\nПаттерны прошлых уроков решали задачи внутри кода: как создать объект, как спрятать базу. **Архитектурный паттерн**, или архитектурный стиль, отвечает на вопрос крупнее: из каких частей состоит вся система, где они запускаются и как общаются.\n\nПредставьте ресторан. Можно готовить всё на одной кухне. Можно поделить кухню на цеха с понятными границами. А можно открыть отдельные заведения: пекарню, мясной цех, доставку, и возить продукты машинами. Третий вариант даёт свободу каждому, но теперь всё зависит от дорог.\n\nТак же устроены три главных стиля этого урока: **монолит**, **модульный монолит** и **микросервисы**. Ещё мы разберём их старшего родственника SOA и бессерверный подход.\n\nНи один стиль не лучше остальных всегда. Выбирают по размеру команды, частоте изменений, нагрузке и требованиям к надёжности.\n\n## Монолит\n**Монолит** — приложение, которое собирают, запускают и обновляют как одно целое. Весь код работает в одном процессе (или в нескольких одинаковых копиях), данные обычно лежат в одной базе. Типичный проект на Django — монолит.\n\nСильные стороны:\n- части вызывают друг друга обычными функциями: быстро и без сетевых сбоев;\n- одна транзакция может охватить заказ, склад и оплату;\n- проект запускается одной командой, ошибку видно в одном журнале;\n- переименовать функцию во всём коде помогает редактор.\n\nСлабые стороны:\n- маленькая правка требует выпустить всё приложение;\n- утечка памяти в отчётах может уронить и оформление заказов;\n- нагружена одна функция, а копировать приходится всё приложение;\n- без дисциплины код превращается в «большой ком грязи», где всё зависит от всего.\n\nСлово «монолит» не ругательство. Это разумное начало почти любого проекта. Плох не монолит, а монолит без внутренних границ.\n\n## Модульный монолит\n**Модульный монолит** тоже запускается одним процессом, но внутри поделён на модули по областям бизнеса: каталог, заказы, оплата. Каждый модуль показывает наружу небольшой набор функций, а остальное считается его личным делом.\n\nПравила простые:\n- модуль вызывают только через его **публичный интерфейс**;\n- чужие таблицы напрямую не читают и не меняют;\n- модули не зависят друг от друга по кругу.\n\n```python\nclass Catalog:                              # модуль «каталог»\n    def __init__(self):\n        self._rows = {\"A1\": {\"title\": \"Чайник\", \"cents\": 250000, \"supplier\": 7}}\n\n    def price(self, sku):                   # публичный интерфейс\n        row = self._rows.get(sku)\n        return row[\"cents\"] if row else None\n\nclass Orders:                               # модуль «заказы»\n    def __init__(self, catalog):\n        self._catalog = catalog\n\n    def total(self, sku, qty):\n        price = self._catalog.price(sku)    # просим, а не лезем в _rows\n        if price is None:\n            raise LookupError(f\"нет товара {sku}\")\n        return price * qty\n\norders = Orders(Catalog())\nprint(orders.total(\"A1\", 2))                # 500000\n```\nКаталог может поменять хранение, и заказы этого не заметят.\n\nГраницы держатся, пока их кто-то проверяет. Человек на ревью устанет, поэтому проверку поручают программе. Модуль `ast` из стандартной библиотеки разбирает код Python в дерево, и в нём легко найти импорты:\n```python\nimport ast\n\nsource = \"\"\"\nfrom catalog.api import price\nfrom billing.models import Invoice\n\"\"\"\nfor node in ast.walk(ast.parse(source)):\n    if isinstance(node, ast.ImportFrom):\n        package, part = node.module.split(\".\")\n        print(node.module, \"— можно\" if part == \"api\" else \"— нарушение границы\")\n# catalog.api — можно\n# billing.models — нарушение границы\n```\nТакую проверку добавляют в тесты. Есть и готовый инструмент `import-linter`.\n\n> Модульный монолит часто оказывается лучшим выбором: границы уже есть, а сети между частями ещё нет. Хорошо отделённый модуль при необходимости можно вынести в сервис.\n\n## Микросервисы\n**Микросервисы** — система из небольших самостоятельных приложений. Каждый сервис отвечает за одну область бизнеса, запускается и **обновляется отдельно**, владеет **своими данными** и общается с другими по сети: через HTTP, gRPC или сообщения.\n\nЧто это даёт:\n- команды выпускают изменения независимо;\n- сервис поиска можно запустить в двадцати копиях, а сервис отчётов — в одной;\n- сбой отчётов не обязан ронять заказы;\n- сервисы могут использовать разные языки и базы.\n\nСлово «микро» не про число строк. Размер выбирают так, чтобы за сервис отвечала одна команда и чтобы типичная задача меняла один сервис, а не пять.\n\n### Цена сети\nВызов функции занимает доли микросекунды и почти всегда успешен. Сетевой вызов занимает миллисекунды, может потеряться или зависнуть. Если запрос проходит через цепочку сервисов и каждый обязателен, их надёжности перемножаются:\n```python\ndef chain(availability, count):\n    return availability ** count\n\nfor count in (1, 5, 20):\n    share = chain(0.999, count)\n    print(f\"{count:2} сервисов: {share:.2%}, простой {(1 - share) * 30 * 24:.1f} ч в месяц\")\n#  1 сервисов: 99.90%, простой 0.7 ч в месяц\n#  5 сервисов: 99.50%, простой 3.6 ч в месяц\n# 20 сервисов: 98.02%, простой 14.3 ч в месяц\n```\nКаждый сервис по отдельности хорош, а вся цепочка из двадцати не работает больше половины суток в месяц. Поэтому нужны тайм-ауты, повторы, запасные ответы и общение через сообщения. Этому посвящены отдельные уроки.\n\n### Свои данные у каждого\nЕсли два сервиса пишут в одну таблицу, её нельзя изменить, не сломав соседа. Поэтому у каждого сервиса своя база или хотя бы своя схема, а чужие данные просят через API. Но теперь нет ни общего `JOIN`, ни общей транзакции. Данные соединяет код:\n```python\norders = [{\"id\": 1, \"user_id\": 7}, {\"id\": 2, \"user_id\": 9}]     # ответ сервиса заказов\nusers = {7: \"Анна\"}                                             # ответ сервиса пользователей\n\nfor order in orders:\n    name = users.get(order[\"user_id\"], \"имя недоступно\")\n    print(order[\"id\"], name)\n# 1 Анна\n# 2 имя недоступно\n```\nСборку ответа из нескольких сервисов называют **API composition**. Её часто выполняет **API gateway** — единый вход, который принимает запросы клиентов, проверяет доступ и направляет к нужному сервису.\n\nКроме того, нужны автоматическая сборка и выпуск, сбор журналов со всех сервисов, сквозной номер запроса для поиска ошибок. Для команды из трёх человек эта работа может оказаться тяжелее самого продукта.\n\n### Распределённый монолит\nХудший вариант — сервисы разделены, но независимости нет: выпускать их можно только вместе, они делят одну базу, а каждый запрос проходит через всех. Это **распределённый монолит**: сложность сети есть, а свободы микросервисов нет. Обычно он появляется, когда режут по техническим слоям («сервис базы», «сервис логики») вместо областей бизнеса.\n\n## SOA: сервисы большого предприятия\n**SOA** (Service-Oriented Architecture, сервис-ориентированная архитектура) появилась раньше микросервисов, в крупных компаниях. У банка есть система кредитов, система клиентов и бухгалтерия, купленные в разные годы. SOA предлагает оформить их возможности как сервисы с описанными контрактами и использовать повторно.\n\nКлассическая SOA часто соединяла системы через **ESB** (enterprise service bus, корпоративную шину). Шина направляла сообщения, переводила форматы и нередко хранила правила процессов.\n\nОтличия от микросервисов:\n- цель SOA — связать и повторно использовать большие системы предприятия, цель микросервисов — независимо развивать части одного продукта;\n- в SOA много логики попадало в общую шину, в микросервисах каналы связи простые, а логика живёт в сервисах;\n- в SOA сервисы нередко делили общую базу и общую модель данных, микросервисы этого избегают.\n\nУрок SOA: общая «умная» шина становится местом, через которое проходит каждое изменение, и тормозит всех.\n\n## Serverless: без своих серверов\n**Serverless** (бессерверная архитектура) не значит, что серверов нет. Они есть, но ими управляет облачный провайдер. Вы загружаете функцию, а платформа запускает её в ответ на событие: HTTP-запрос, новый файл, сообщение в очереди или время по расписанию. Это называют FaaS (function as a service). Примеры: AWS Lambda, Google Cloud Functions, Azure Functions.\n\nФункция для AWS Lambda на Python выглядит так:\n```python\nimport json\n\ndef handler(event, context):                # event — данные события, context — сведения о запуске\n    name = (event.get(\"queryStringParameters\") or {}).get(\"name\", \"гость\")\n    return {\"statusCode\": 200, \"body\": json.dumps({\"hello\": name}, ensure_ascii=False)}\n\nprint(handler({\"queryStringParameters\": {\"name\": \"Анна\"}}, None))\n# {'statusCode': 200, 'body': '{\"hello\": \"Анна\"}'}\nprint(handler({\"queryStringParameters\": None}, None)[\"body\"])       # {\"hello\": \"гость\"}\n```\nПреимущества: платите за запуски и время работы, а не за простаивающий сервер; копии добавляются сами.\n\nОграничения:\n- **холодный старт**: если готового экземпляра нет, платформа сначала создаёт его, и первый ответ медленнее;\n- время работы ограничено: у AWS Lambda — не больше 15 минут;\n- функция **без состояния**: память между вызовами может исчезнуть, поэтому данные хранят в базе или файловом хранилище;\n- при постоянной большой нагрузке обычный сервер часто дешевле;\n- код сильнее привязан к одному провайдеру.\n\nХорошие задачи для serverless: сделать уменьшенную копию загруженной картинки, ночной отчёт, приём редких вебхуков.\n\n## Как выбрать и как перейти\nВопросы перед выбором:\n- Сколько команд работает над продуктом? Одной команде микросервисы обычно не нужны.\n- Понятны ли границы областей? Ошибочную границу внутри монолита исправить намного легче.\n- Отличается ли нагрузка частей в десятки раз?\n- Умеет ли команда автоматически выпускать и наблюдать много приложений?\n\nРазумный путь: монолит с модулями, затем вынос одного модуля, когда есть измеримая причина. Большую систему не переписывают за раз. Применяют **Strangler Fig** («фикус-душитель»): перед старым приложением ставят маршрутизатор и по одному адресу переводят запросы на новый сервис.\n```python\nroutes = {\"/reports\": \"сервис отчётов\"}     # уже вынесено\n\ndef target(path):\n    for prefix, service in routes.items():\n        if path == prefix or path.startswith(prefix + \"/\"):\n            return service\n    return \"монолит\"\n\nprint(target(\"/reports/2025\"))              # сервис отчётов\nprint(target(\"/orders/7\"))                  # монолит\n```\nЕсли новый сервис подведёт, строку убирают из словаря, и запросы снова идут в монолит.\n\nРешение запишите в ADR: какой стиль выбран, почему и при каком условии его пересмотрят.\n\n## Частые ошибки\n- Начинать с микросервисов «на вырост», когда границы ещё неизвестны.\n- Дать нескольким сервисам одну общую таблицу.\n- Делить систему по слоям, а не по областям бизнеса.\n- Считать сетевой вызов обычной функцией и не ставить тайм-аут.\n- Хранить важные данные в памяти бессерверной функции.\n\n## Итоги\n- Монолит выпускается целиком; он прост и хорош для начала.\n- Модульный монолит добавляет границы: публичный интерфейс и свои данные у модуля.\n- Микросервисы дают независимый выпуск, но приносят сбои сети и раздельные данные.\n- SOA связывала большие системы предприятия, часто через общую шину ESB.\n- Serverless запускает функции по событию; серверами управляет провайдер.\n- Дробить систему стоит по областям бизнеса, постепенно и по измеримой причине.",
  "tasks": [
   {
    "q": "Посчитайте надёжность цепочки микросервисов. Запрос проходит через все сервисы по очереди, и каждый обязателен, поэтому доли рабочего времени перемножаются. Сравните результат с целью.\n\nВходные данные:\nВ первой строке — цель в процентах, дробное число от 0 до 100. Во второй строке — надёжность каждого сервиса в процентах через пробел (от 1 до 20 дробных чисел от 1 до 100).\n\nВыходные данные:\nДве строки: надёжность цепочки в процентах с двумя знаками после точки и знаком %, затем «цель достигнута», если она не меньше цели, иначе «цель не достигнута».",
    "lang": "python",
    "starter": "",
    "solution": "goal = float(input())\nshare = 1.0\nfor value in map(float, input().split()):\n    share *= value / 100\nprint(f\"{share * 100:.2f}%\")\nprint(\"цель достигнута\" if share * 100 >= goal else \"цель не достигнута\")",
    "method": "Проценты сначала переводят в доли, иначе произведение станет огромным. Цепочка всегда не надёжнее самого слабого звена. Сравнивать нужно точное значение, а не округлённое для печати.",
    "tests": [
     {
      "input": "99\n99.5 99 98",
      "expected": "96.53%\nцель не достигнута"
     },
     {
      "input": "70\n90 80",
      "expected": "72.00%\nцель достигнута"
     },
     {
      "input": "99.5\n99.9",
      "expected": "99.90%\nцель достигнута"
     }
    ]
   },
   {
    "q": "Проверьте границы модульного монолита. Модуль может импортировать что угодно из самого себя, а из других модулей — только часть «api».\n\nВходные данные:\nВ первой строке — целое число импортов n (от 1 до 100). В каждой из следующих n строк через пробел: кто импортирует и что импортирует. Оба имени записаны как модуль.часть, например «orders.service billing.api».\n\nВыходные данные:\nДля каждого нарушения — строка «кто -> что» в порядке ввода. В последней строке — «нарушений: k».",
    "lang": "python",
    "starter": "",
    "solution": "count = 0\nfor _ in range(int(input())):\n    source, target = input().split()\n    module, part = target.split(\".\")\n    if module != source.split(\".\")[0] and part != \"api\":\n        print(source, \"->\", target)\n        count += 1\nprint(\"нарушений:\", count)",
    "method": "Сравниваются первые части имён: внутри своего модуля разрешено всё. Такую проверку запускают вместе с тестами, чтобы границы не размылись незаметно. Настоящая программа взяла бы список импортов из кода через модуль ast.",
    "tests": [
     {
      "input": "3\norders.service billing.api\norders.service billing.models\norders.service orders.models",
      "expected": "orders.service -> billing.models\nнарушений: 1"
     },
     {
      "input": "1\ncatalog.views catalog.models",
      "expected": "нарушений: 0"
     },
     {
      "input": "2\na.x b.y\nb.y a.x",
      "expected": "a.x -> b.y\nb.y -> a.x\nнарушений: 2"
     }
    ]
   },
   {
    "q": "Определите архитектурный стиль по описанию. Варианты: монолит, модульный монолит, микросервисы, serverless.\nА: один процесс, внутри части «заказы» и «склад» общаются только через публичные функции и не читают чужие таблицы.\nБ: функция запускается при загрузке файла, серверами управляет провайдер, оплата за время работы.\nВ: двенадцать приложений, каждое со своей базой и своим графиком выпуска.\nГ: одно приложение без внутренних границ, любая правка выпускает его целиком.\n\nЧто нужно написать:\nЧетыре строки с ответами в порядке А, Б, В, Г. В каждой строке — только один вариант из списка.",
    "lang": "text",
    "starter": "А\nБ\nВ\nГ",
    "solution": "модульный монолит\nserverless\nмикросервисы\nмонолит",
    "method": "Задайте два вопроса. Сколько частей выпускается отдельно? Одна — это монолит, а наличие строгих границ внутри делает его модульным. Много независимых приложений со своими данными — микросервисы. Если запуском функций управляет платформа, это serverless.",
    "tests": [
     {
      "check": "lines.length === 4 && /(^|[^а-я])модульный монолит$/i.test(lines[0].trim()) && /(^|[^а-яё ]\\s*)монолит$/i.test(lines[3].trim()) && !/модульн/i.test(lines[3])",
      "label": "А и Г различаются верно"
     },
     {
      "check": "lines.length === 4 && /(serverless|бессерверн[а-я]+( архитектура)?)$/i.test(lines[1].trim())",
      "label": "Б определён верно"
     },
     {
      "check": "lines.length === 4 && /микросервис[а-я]*$/i.test(lines[2].trim())",
      "label": "В определён верно"
     }
    ]
   },
   {
    "q": "Найдите, какие сервисы перестанут отвечать при сбое одного. Сервис не отвечает, если сломан он сам или любой сервис, который он вызывает, — в том числе через цепочку вызовов. Вызовы могут образовывать круг.\n\nВходные данные:\nВ первой строке — имя сломанного сервиса. Во второй строке — целое число вызовов n (от 0 до 100). В каждой из следующих n строк через пробел: кто вызывает и кого вызывает.\n\nВыходные данные:\nОдна строка — имена всех неотвечающих сервисов по алфавиту через пробел, включая сломанный.",
    "lang": "python",
    "starter": "",
    "solution": "broken = input()\ncallers = {}\nfor _ in range(int(input())):\n    source, target = input().split()\n    callers.setdefault(target, []).append(source)\nfailed = {broken}\nstack = [broken]\nwhile stack:\n    for caller in callers.get(stack.pop(), []):\n        if caller not in failed:\n            failed.add(caller)\n            stack.append(caller)\nprint(*sorted(failed))",
    "method": "Вызовы — это граф. Сбой распространяется против стрелок, поэтому удобно хранить для каждого сервиса тех, кто его вызывает, и обойти граф от сломанного. Множество failed защищает от бесконечного хождения по кругу.",
    "tests": [
     {
      "input": "stock\n4\nweb orders\norders stock\nweb search\nreports orders",
      "expected": "orders reports stock web"
     },
     {
      "input": "mail\n1\norders stock",
      "expected": "mail"
     },
     {
      "input": "a\n3\na b\nb c\nc a",
      "expected": "a b c"
     }
    ]
   },
   {
    "q": "Соберите ответ из двух сервисов (API composition). Сервис заказов вернул заказы, сервис пользователей — имена. Сервис пользователей мог не ответить совсем или не знать какого-то пользователя.\n\nВходные данные:\nВ первой строке — JSON-список заказов с полями id, user_id и total (целые числа). Во второй строке — JSON-объект, где ключ — номер пользователя строкой, а значение — имя, либо null, если сервис не ответил.\n\nВыходные данные:\nДля каждого заказа в исходном порядке — строка «№id имя: total». Если сервис не ответил, вместо имени печатайте «имя недоступно»; если сервис ответил, но пользователя в ответе нет, — «пользователь удалён».",
    "lang": "python",
    "starter": "import json\n\norders = json.loads(input())\nusers = json.loads(input())",
    "solution": "import json\n\norders = json.loads(input())\nusers = json.loads(input())\nfor order in orders:\n    if users is None:\n        name = \"имя недоступно\"\n    else:\n        name = users.get(str(order[\"user_id\"]), \"пользователь удалён\")\n    print(f\"№{order['id']} {name}: {order['total']}\")",
    "method": "Заказы показываются и без имён: необязательная часть не должна ронять весь ответ. Важно различать «не ответил» и «ответил, что такого нет». Ключи объекта JSON всегда строки, поэтому номер пользователя переводится через str.",
    "tests": [
     {
      "input": "[{\"id\": 1, \"user_id\": 7, \"total\": 500}, {\"id\": 2, \"user_id\": 9, \"total\": 90}]\n{\"7\": \"Анна\"}",
      "expected": "№1 Анна: 500\n№2 пользователь удалён: 90"
     },
     {
      "input": "[{\"id\": 5, \"user_id\": 7, \"total\": 10}]\nnull",
      "expected": "№5 имя недоступно: 10"
     },
     {
      "input": "[{\"id\": 3, \"user_id\": 1, \"total\": 1}, {\"id\": 4, \"user_id\": 1, \"total\": 2}]\n{\"1\": \"Олег\", \"2\": \"Ира\"}",
      "expected": "№3 Олег: 1\n№4 Олег: 2"
     }
    ]
   },
   {
    "q": "Напишите маршрутизатор для постепенного переезда (Strangler Fig). Запрос уходит в сервис с самым длинным подходящим началом адреса, а если подходящего нет — в монолит. Начало подходит, если адрес равен ему или продолжается после него знаком «/».\n\nВходные данные:\nВ первой строке — целое число правил k (от 0 до 20). В каждой из следующих k строк через пробел: начало адреса и имя сервиса. Затем строка с целым числом запросов n (от 1 до 50) и n строк с адресами.\n\nВыходные данные:\nДля каждого запроса — строка с именем сервиса или словом «монолит».",
    "lang": "python",
    "starter": "",
    "solution": "rules = [input().split() for _ in range(int(input()))]\nrules.sort(key=lambda rule: -len(rule[0]))\n\ndef target(path):\n    for prefix, service in rules:\n        if path == prefix or path.startswith(prefix + \"/\"):\n            return service\n    return \"монолит\"\n\nfor _ in range(int(input())):\n    print(target(input()))",
    "method": "Правила сортируют от длинных к коротким, поэтому первое подходящее и есть самое точное. Знак «/» в проверке нужен, чтобы правило /order не поймало адрес /orders. Пустой список правил означает, что всё ещё обслуживает монолит.",
    "tests": [
     {
      "input": "2\n/orders orders\n/orders/export reports\n4\n/orders/7\n/orders/export/2025\n/ordersold\n/orders",
      "expected": "orders\nreports\nмонолит\norders"
     },
     {
      "input": "0\n1\n/any",
      "expected": "монолит"
     },
     {
      "input": "1\n/api/v2 new\n2\n/api/v1\n/api/v2",
      "expected": "монолит\nnew"
     }
    ]
   },
   {
    "q": "Смоделируйте холодный старт бессерверной функции. У функции один экземпляр. Если его ещё нет или с конца прошлого выполнения прошло больше idle секунд, платформа создаёт новый: выполнение начинается на 2 секунды позже. Само выполнение длится 1 секунду. Запросы приходят так редко, что не накладываются друг на друга.\n\nВходные данные:\nВ первой строке — целое число idle (от 1 до 1000). Во второй строке — моменты прихода запросов в секундах через пробел (от 1 до 50 целых чисел по возрастанию, каждое следующее больше предыдущего хотя бы на 3).\n\nВыходные данные:\nДля каждого запроса — строка «время: холодный, ответ через 3 с» или «время: тёплый, ответ через 1 с». В последней строке — «холодных: k».",
    "lang": "python",
    "starter": "",
    "solution": "idle = int(input())\nfinished = None\ncold = 0\nfor moment in map(int, input().split()):\n    if finished is None or moment - finished > idle:\n        duration, kind = 3, \"холодный\"\n        cold += 1\n    else:\n        duration, kind = 1, \"тёплый\"\n    finished = moment + duration\n    print(f\"{moment}: {kind}, ответ через {duration} с\")\nprint(\"холодных:\", cold)",
    "method": "Нужно помнить конец прошлого выполнения, а не время прихода запроса. На границе, когда прошло ровно idle секунд, экземпляр ещё жив. Чем реже запросы, тем больше доля холодных: поэтому для редких, но срочных ответов serverless подходит хуже.",
    "tests": [
     {
      "input": "10\n0 5 30",
      "expected": "0: холодный, ответ через 3 с\n5: тёплый, ответ через 1 с\n30: холодный, ответ через 3 с\nхолодных: 2"
     },
     {
      "input": "4\n1 8 14",
      "expected": "1: холодный, ответ через 3 с\n8: тёплый, ответ через 1 с\n14: холодный, ответ через 3 с\nхолодных: 2"
     },
     {
      "input": "5\n100",
      "expected": "100: холодный, ответ через 3 с\nхолодных: 1"
     }
    ]
   },
   {
    "q": "Сравните цену сервера и бессерверной функции. Сервер стоит одинаково при любой нагрузке. За функцию платят за каждую миллисекунду всех запусков. Все цены даны в целых условных единицах: цена функции указана за 1000 миллисекунд работы.\n\nВходные данные:\nВ первой строке два целых числа через пробел: цена сервера за месяц (от 1 до 1000000) и цена 1000 мс работы функции (от 1 до 1000). Во второй строке — длительность одного запуска в миллисекундах (целое от 1 до 10000). В третьей строке — варианты числа запусков в месяц через пробел (от 1 до 20 целых чисел от 0 до 10000000).\n\nВыходные данные:\nДля каждого варианта — строка «число: цена, выгоднее X», где цена — стоимость функции с одним знаком после точки, а X — «serverless», «сервер» или «одинаково».",
    "lang": "python",
    "starter": "",
    "solution": "server, rate = map(int, input().split())\nduration = int(input())\nfor runs in map(int, input().split()):\n    cost = runs * duration * rate / 1000\n    if cost < server:\n        best = \"serverless\"\n    elif cost > server:\n        best = \"сервер\"\n    else:\n        best = \"одинаково\"\n    print(f\"{runs}: {cost:.1f}, выгоднее {best}\")",
    "method": "Стоимость функции растёт вместе с числом запусков, а сервер стоит постоянно. Поэтому при редкой работе выигрывает serverless, а при плотной нагрузке — сервер. Все множители целые, деление выполняется последним, и на границе сравнение остаётся точным.",
    "tests": [
     {
      "input": "1000 2\n500\n100 1000 5000",
      "expected": "100: 100.0, выгоднее serverless\n1000: 1000.0, выгоднее одинаково\n5000: 5000.0, выгоднее сервер"
     },
     {
      "input": "50 1\n100\n0 501",
      "expected": "0: 0.0, выгоднее serverless\n501: 50.1, выгоднее сервер"
     },
     {
      "input": "7 7\n1\n3",
      "expected": "3: 0.0, выгоднее serverless"
     }
    ]
   },
   {
    "q": "Найдите признаки распределённого монолита. Проверьте две вещи: пишут ли в одну таблицу несколько разных сервисов и всегда ли какие-то два сервиса выпускаются вместе.\n\nВходные данные:\nВ первой строке — целое число записей n (от 1 до 100). В каждой из следующих n строк через пробел: сервис и таблица, в которую он пишет (пары могут повторяться). Затем строка с целым числом выпусков m (от 1 до 50) и m строк: в каждой — имена сервисов одного выпуска через пробел.\n\nВыходные данные:\nСначала для каждой общей таблицы по алфавиту — строка «таблица: сервис1 сервис2 …» (сервисы по алфавиту). Затем для каждой пары сервисов, у которых списки выпусков полностью совпадают и содержат не меньше двух выпусков, — строка «всегда вместе: a b» (в паре и между парами — порядок по алфавиту). Если строк нет, выведите «признаков нет».",
    "lang": "python",
    "starter": "",
    "solution": "from itertools import combinations\n\nwriters, releases = {}, {}\nfor _ in range(int(input())):\n    service, table = input().split()\n    writers.setdefault(table, set()).add(service)\nfor number in range(int(input())):\n    for service in input().split():\n        releases.setdefault(service, set()).add(number)\n\nsigns = []\nfor table in sorted(writers):\n    if len(writers[table]) > 1:\n        signs.append(f\"{table}: {' '.join(sorted(writers[table]))}\")\nfor a, b in combinations(sorted(releases), 2):\n    if releases[a] == releases[b] and len(releases[a]) > 1:\n        signs.append(f\"всегда вместе: {a} {b}\")\nprint(*(signs or [\"признаков нет\"]), sep=\"\\n\")",
    "method": "Множество убирает повторы: один сервис может писать в таблицу много раз, и это нормально. Сравнение множеств выпусков показывает, что сервисы ни разу не вышли порознь. Один общий выпуск может быть совпадением, поэтому нужны хотя бы два.",
    "tests": [
     {
      "input": "3\norders orders\nbilling orders\nbilling bills\n3\norders billing\nsearch\nbilling orders",
      "expected": "orders: billing orders\nвсегда вместе: billing orders"
     },
     {
      "input": "2\na t1\nb t2\n2\na b\na",
      "expected": "признаков нет"
     },
     {
      "input": "4\nc logs\na logs\na logs\nb items\n1\na b",
      "expected": "logs: a c"
     }
    ]
   },
   {
    "q": "Выберите границы сервисов. Функции системы часто вызывают друг друга. Если функции окажутся в разных сервисах, вызов пойдёт по сети. Для каждого варианта разделения посчитайте сетевые вызовы и найдите лучший вариант.\n\nВходные данные:\nВ первой строке — целое число связей n (от 1 до 50). В каждой из следующих n строк через пробел: две функции и число вызовов между ними в минуту (целое от 1 до 100000). Затем строка с целым числом вариантов k (от 1 до 10) и k строк. Вариант записан группами через пробел, функции внутри группы — через запятую, например «cart,pay search». Каждая функция из связей есть в каждом варианте ровно один раз.\n\nВыходные данные:\nДля каждого варианта — строка «вариант i: x сетевых вызовов» (нумерация с 1). В последней строке — «лучший: i». При равенстве лучше вариант, в котором больше сервисов, а если и их поровну — с меньшим номером.",
    "lang": "python",
    "starter": "",
    "solution": "links = []\nfor _ in range(int(input())):\n    a, b, calls = input().split()\n    links.append((a, b, int(calls)))\n\nbest = None\nfor number in range(1, int(input()) + 1):\n    groups = input().split()\n    home = {name: i for i, group in enumerate(groups) for name in group.split(\",\")}\n    network = sum(calls for a, b, calls in links if home[a] != home[b])\n    print(f\"вариант {number}: {network} сетевых вызовов\")\n    key = (network, -len(groups), number)\n    if best is None or key < best:\n        best = key\nprint(\"лучший:\", best[2])",
    "method": "Это измерение зацепления: чем меньше вызовов пересекает границу, тем независимее сервисы. Ключ-кортеж сразу выражает все правила сравнения, знак минус переворачивает порядок для числа сервисов. В жизни к вызовам добавляют и другие признаки: кто владеет данными и как часто функции меняются вместе.",
    "tests": [
     {
      "input": "3\ncart pay 100\ncart search 5\npay mail 20\n2\ncart,pay search,mail\ncart,pay,mail search",
      "expected": "вариант 1: 25 сетевых вызовов\nвариант 2: 5 сетевых вызовов\nлучший: 2"
     },
     {
      "input": "1\na b 10\n3\na,b\na b\nb,a",
      "expected": "вариант 1: 0 сетевых вызовов\nвариант 2: 10 сетевых вызовов\nвариант 3: 0 сетевых вызовов\nлучший: 1"
     },
     {
      "input": "2\na b 3\nc d 3\n3\na,b,c,d\na,b c,d\na,c b,d",
      "expected": "вариант 1: 0 сетевых вызовов\nвариант 2: 0 сетевых вызовов\nвариант 3: 6 сетевых вызовов\nлучший: 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что главное отличает монолит?",
    "o": [
     "Он всегда написан без классов и модулей",
     "Он собирается и выпускается как одно целое",
     "Он не может работать в нескольких копиях",
     "Он не использует базу данных"
    ],
    "a": 1,
    "e": "Монолит можно запускать в нескольких копиях и делить на модули, но выпускается он целиком."
   },
   {
    "q": "Чем модульный монолит отличается от обычного?",
    "o": [
     "Каждый модуль запускается на своём сервере",
     "Внутри есть строгие границы между модулями",
     "У каждого модуля свой язык программирования",
     "В нём нельзя использовать транзакции"
    ],
    "a": 1,
    "e": "Процесс по-прежнему один, но модули общаются только через публичные интерфейсы."
   },
   {
    "q": "Какое свойство обязательно для микросервиса?",
    "o": [
     "В нём не больше ста строк кода",
     "Его можно обновить отдельно от остальных",
     "Он хранит данные в общей таблице",
     "Он написан на отдельном языке"
    ],
    "a": 1,
    "e": "Независимый выпуск — главная цель. Размер в строках и язык значения не имеют."
   },
   {
    "q": "Пять обязательных сервисов в цепочке доступны по 99,9% времени. Какова доступность цепочки?",
    "o": [
     "Примерно 99,5%",
     "Ровно 99,9%",
     "Примерно 99,98%",
     "Примерно 95%"
    ],
    "a": 0,
    "e": "Доли перемножаются: 0,999 в пятой степени — около 0,995."
   },
   {
    "q": "Почему микросервисы не должны писать в одну таблицу?",
    "o": [
     "База запрещает два соединения сразу",
     "Запросы SELECT станут возвращать NULL",
     "Таблица перестанет помещаться в память",
     "Её нельзя изменить, не задев соседей"
    ],
    "a": 3,
    "e": "Общая таблица связывает сервисы сильнее любого вызова и отнимает независимость."
   },
   {
    "q": "Что такое распределённый монолит?",
    "o": [
     "Сервисы разделены, но выпускать их можно только вместе",
     "Монолит, запущенный в нескольких копиях",
     "Монолит, разделённый на чистые модули",
     "Набор функций, которыми управляет провайдер"
    ],
    "a": 0,
    "e": "У такой системы сложность сети уже есть, а свободы микросервисов нет."
   },
   {
    "q": "Какую роль часто играла ESB в классической SOA?",
    "o": [
     "Хранила пароли пользователей сайта",
     "Заменяла базу данных в микросервисах",
     "Передавала сообщения и переводила форматы между системами",
     "Создавала уменьшенные копии картинок"
    ],
    "a": 2,
    "e": "Корпоративная шина связывала системы, но из-за логики внутри становилась узким местом изменений."
   },
   {
    "q": "Что такое холодный старт в serverless?",
    "o": [
     "Запуск функции без входных данных",
     "Задержка на создание нового экземпляра функции",
     "Остановка функции из-за ошибки в коде",
     "Выпуск новой версии ночью"
    ],
    "a": 1,
    "e": "Если готового экземпляра нет, платформа сначала подготавливает его, и ответ приходит позже."
   },
   {
    "q": "Какая задача лучше всего подходит для serverless?",
    "o": [
     "Держать вычисление на трое суток",
     "Хранить сессии в памяти процесса",
     "Уменьшить картинку после её загрузки",
     "Обслуживать ровную огромную нагрузку дёшево"
    ],
    "a": 2,
    "e": "Короткая работа по событию — сильная сторона подхода. Долгие задачи упираются в лимит времени."
   },
   {
    "q": "В чём идея приёма Strangler Fig?",
    "o": [
     "Постепенно переводить адреса со старой системы на новую",
     "Сразу переписать всё приложение с нуля",
     "Запретить изменения в старой системе навсегда",
     "Объединить все базы данных в одну"
    ],
    "a": 0,
    "e": "Маршрутизатор переключает части по одной, поэтому всегда можно вернуться назад."
   }
  ]
 },
 {
  "id": "ar-3-2",
  "body": "## Одна идея, три названия\nВ слоистой архитектуре веб-часть вызывает сервис, сервис вызывает базу. Вроде бы порядок есть, но зависимости тоже идут вниз: бизнес-правила импортируют модуль базы. Сменить базу или проверить правило без неё трудно.\n\nГексагональная, луковая и чистая архитектуры переворачивают эту картину. Их общая мысль: **в центре — правила бизнеса, снаружи — техника; зависимости направлены только внутрь**. База, веб-фреймворк и почта — это подробности, которые подключаются к центру, а не фундамент, на котором он стоит.\n\nСравните с розеткой. Чайник не знает, как устроена электростанция, он знает форму вилки. Станцию можно заменить, чайник не заметит. Форма розетки — это договор, и в программе его роль играет интерфейс.\n\nТри подхода появились в разные годы и рисуют разные картинки:\n- **Hexagonal Architecture** (Алистер Кокберн, 2005), она же **Ports and Adapters**;\n- **Onion Architecture** (Джеффри Палермо, 2008);\n- **Clean Architecture** (Роберт Мартин, 2012).\n\n## Правило зависимостей\n**Правило зависимостей**: код внутреннего круга не знает ничего о внешнем. В нём нет импортов внешних модулей, имён таблиц, классов фреймворка и кодов HTTP.\n\nВозникает вопрос: сценарию нужно сохранить заказ, то есть **вызвать** базу. Как вызвать то, о чём нельзя знать? Помогает инверсия зависимостей, знакомая вам по урокам о SOLID и внедрении зависимостей: внутренний круг сам объявляет интерфейс, а внешний его выполняет.\n```python\nfrom typing import Protocol\n\n# ---- внутри: правила и интерфейс, который им нужен ----\nclass RateSource(Protocol):\n    def rate(self, currency: str) -> int: ...       # сколько копеек стоит единица валюты\n\ndef to_rubles(amount, currency, source: RateSource):\n    return amount * source.rate(currency) / 100\n\n# ---- снаружи: конкретная техника ----\nclass FixedRates:\n    def rate(self, currency):\n        return {\"USD\": 9050, \"EUR\": 9800}[currency]\n\nprint(to_rubles(10, \"USD\", FixedRates()))           # 905.0\n```\nЗдесь полезно различать два направления:\n- **вызов во время работы**: правило → `FixedRates`, изнутри наружу;\n- **зависимость в коде**: `FixedRates` подстраивается под форму `RateSource`, снаружи внутрь.\n\nИнтерфейс принадлежит тому, кто им **пользуется**. Поэтому `RateSource` лежит рядом с правилами, а не рядом с классом, который ходит в банк.\n\n## Гексагональная архитектура: порты и адаптеры\nПрограмму рисуют многоугольником. Внутри — **ядро** с правилами и сценариями. Стороны — места, где оно соприкасается с внешним миром. Число шесть ничего не значит: автору просто нужно было место для нескольких подключений.\n\n**Порт** — договор ядра с внешним миром: интерфейс или функция. Порт описан словами задачи: «сохранить бронь», а не «выполнить INSERT».\n\n**Адаптер** — код, который соединяет порт с конкретной техникой: SQLite, HTTP, консолью.\n\nПорты бывают двух видов:\n- **входные** (driving, primary): через них мир просит ядро что-то сделать. Веб-обработчик, консоль и тест — входные адаптеры, они **вызывают** порт;\n- **выходные** (driven, secondary): через них ядро просит мир о помощи. База, почта и часы — выходные адаптеры, они **реализуют** порт.\n\nПолный пример — бронирование переговорной:\n```python\nimport json\nimport sqlite3\nfrom typing import Protocol\n\n# ---- ядро ----\nclass RoomBusy(Exception): ...\n\nclass BookingStore(Protocol):                       # выходной порт\n    def is_free(self, room: str, hour: int) -> bool: ...\n    def save(self, room: str, hour: int, who: str) -> None: ...\n\nclass BookingService:                               # входной порт: метод book\n    def __init__(self, store: BookingStore):\n        self.store = store\n\n    def book(self, room, hour, who):\n        if not 9 <= hour < 18:\n            raise ValueError(\"офис закрыт\")\n        if not self.store.is_free(room, hour):\n            raise RoomBusy(room)\n        self.store.save(room, hour, who)\n\n# ---- выходные адаптеры ----\nclass MemoryStore:\n    def __init__(self):\n        self.data = {}\n    def is_free(self, room, hour):\n        return (room, hour) not in self.data\n    def save(self, room, hour, who):\n        self.data[room, hour] = who\n\nclass SqliteStore:\n    def __init__(self, db):\n        self.db = db\n        db.execute(\"CREATE TABLE booking (room TEXT, hour INTEGER, who TEXT)\")\n    def is_free(self, room, hour):\n        query = \"SELECT 1 FROM booking WHERE room = ? AND hour = ?\"\n        return self.db.execute(query, (room, hour)).fetchone() is None\n    def save(self, room, hour, who):\n        self.db.execute(\"INSERT INTO booking VALUES (?, ?, ?)\", (room, hour, who))\n\n# ---- входные адаптеры ----\ndef console(service, line):\n    room, hour, who = line.split()\n    try:\n        service.book(room, int(hour), who)\n        return \"Забронировано\"\n    except (RoomBusy, ValueError) as error:\n        return f\"Отказ: {error}\"\n\ndef http(service, body):\n    data = json.loads(body)\n    try:\n        service.book(data[\"room\"], data[\"hour\"], data[\"who\"])\n        return 201\n    except RoomBusy:\n        return 409\n    except ValueError:\n        return 422\n\n# ---- точка сборки ----\nfor store in (MemoryStore(), SqliteStore(sqlite3.connect(\":memory:\"))):\n    service = BookingService(store)\n    print(console(service, \"Альфа 10 Аня\"), http(service, '{\"room\": \"Альфа\", \"hour\": 10, \"who\": \"Олег\"}'))\n    print(console(service, \"Альфа 20 Аня\"))\n# Забронировано 409\n# Отказ: офис закрыт\n# Забронировано 409\n# Отказ: офис закрыт\n```\nЯдро не менялось, хотя мы сменили и хранилище, и способ вызова. Входные адаптеры **переводят**: строку или JSON — в аргументы, исключение ядра — в текст или код HTTP. Выходные переводят вызов порта в SQL.\n\n> Часы, генератор случайных чисел и номеров — тоже внешний мир. Если правило зависит от времени, сделайте часы портом: тест подставит нужный момент.\n\n### Адаптер переводит и ошибки\nЕсли база выбросит `sqlite3.IntegrityError`, а ядро начнёт его ловить, техника просочится внутрь. Поэтому адаптер превращает чужую ошибку в ошибку ядра:\n```python\nimport sqlite3\n\nclass NameTaken(Exception): ...                     # ошибка ядра\n\nclass SqliteUsers:\n    def __init__(self, db):\n        self.db = db\n        db.execute(\"CREATE TABLE users (name TEXT UNIQUE)\")\n\n    def add(self, name):\n        try:\n            self.db.execute(\"INSERT INTO users VALUES (?)\", (name,))\n        except sqlite3.IntegrityError as error:\n            raise NameTaken(name) from error        # причина сохранится в журнале\n\nusers = SqliteUsers(sqlite3.connect(\":memory:\"))\nusers.add(\"anna\")\ntry:\n    users.add(\"anna\")\nexcept NameTaken as error:\n    print(\"занято:\", error)                         # занято: anna\n```\n\n### Один договор — одни тесты\nПоддельное хранилище полезно, пока ведёт себя как настоящее. Напишите один набор проверок порта и запускайте его для всех адаптеров:\n```python\nclass GoodStore:\n    def __init__(self):\n        self.data = {}\n    def get(self, key):\n        return self.data.get(key)\n    def put(self, key, value):\n        self.data[key] = value\n\nclass BadStore(GoodStore):\n    def get(self, key):\n        return self.data[key]                       # нет ключа — KeyError, а договор требует None\n\ndef follows_contract(make_store):\n    store = make_store()\n    try:\n        store.put(\"a\", 1)\n        return store.get(\"a\") == 1 and store.get(\"нет\") is None\n    except Exception:\n        return False\n\nprint(follows_contract(GoodStore), follows_contract(BadStore))      # True False\n```\n\n## Луковая архитектура\n**Onion Architecture** рисует круги, как слои луковицы. Изнутри наружу:\n- **модель предметной области**: объекты и их правила (`Booking`, `Money`);\n- **доменные сервисы**: правила, которые не помещаются в один объект, и интерфейсы хранилищ;\n- **сервисы приложения**: сценарии — «забронировать», «отменить»;\n- **внешний круг**: база, интерфейс пользователя, тесты.\n\nЛюбой круг может пользоваться всеми кругами внутри себя, не только соседним, но никогда — внешними. Главное отличие от обычных слоёв: база данных не внизу, а снаружи, рядом с веб-интерфейсом.\n\n## Чистая архитектура\n**Clean Architecture** обобщает те же идеи и даёт кругам свои имена:\n- **Entities** (сущности) — самые общие правила бизнеса;\n- **Use Cases** (сценарии) — действия конкретного приложения;\n- **Interface Adapters** — контроллеры, презентеры, реализации репозиториев; они переводят данные;\n- **Frameworks & Drivers** — веб-фреймворк, база, внешние сервисы.\n\nОтдельный акцент — на данных, которые пересекают границу. Сценарий принимает и возвращает простые структуры (DTO), а не `request` и не строку базы. **Презентер** превращает результат сценария в вид для экрана:\n```python\nfrom dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass TransferResult:                               # данные на границе сценария\n    target: str\n    kopecks: int\n\ndef transfer(balance, target, kopecks):             # сценарий\n    if kopecks > balance:\n        raise ValueError(\"мало денег\")\n    return TransferResult(target, kopecks)\n\ndef html_view(result):                              # презентеры: два вида одного результата\n    return f\"<p>{result.target} получит {result.kopecks / 100:.2f} ₽</p>\"\n\ndef json_view(result):\n    return {\"to\": result.target, \"amount\": result.kopecks}\n\ndone = transfer(10000, \"Олег\", 2550)\nprint(html_view(done))                              # <p>Олег получит 25.50 ₽</p>\nprint(json_view(done))                              # {'to': 'Олег', 'amount': 2550}\n```\n\n## Как это выглядит в папках\nТипичная раскладка Python-проекта:\n```text\nbooking/\n  domain/         объекты и правила, ничего внешнего не импортируют\n  application/    сценарии и порты (Protocol)\n  adapters/       sqlite_store.py, http_api.py, console.py\n  main.py         точка сборки: создаёт адаптеры и передаёт их сценариям\ntests/\n```\nТолько `main.py` знает всех: он и выбирает, какие адаптеры соединить. Названия папок свои в каждой команде, важны не они, а направление импортов.\n\nНаправление проверяет программа. Импорт бывает двух видов, и модуль `ast` представляет их разными узлами: `import x` — это `ast.Import` со списком `names`, а `from x import y` — `ast.ImportFrom` с полем `module`:\n```python\nimport ast\n\ncode = \"import sqlite3\\nfrom dataclasses import dataclass\\nfrom adapters.http import app\\n\"\nfound = []\nfor node in ast.parse(code).body:\n    if isinstance(node, ast.Import):\n        found += [alias.name for alias in node.names]\n    elif isinstance(node, ast.ImportFrom):\n        found.append(node.module)\nprint(found)            # ['sqlite3', 'dataclasses', 'adapters.http']\n```\nТест сравнивает такой список с запрещёнными именами и краснеет, если в `domain` появилась база.\n\n## Сколько это стоит\nВы платите интерфейсами, дополнительными файлами и переводом данных на границах. Это оправдано, когда правил много, программа живёт годами, а внешние системы меняются. Для справочника, который только показывает и сохраняет формы, обычный Django с моделями проще и лучше.\n\nМожно применять идею частично: сначала отделить одно важное правило от базы, а остальное оставить как есть.\n\n## Частые ошибки\n- Порт повторяет технику: метод `execute(sql)` вместо `find_free_rooms(hour)`.\n- Интерфейс лежит рядом с базой, и ядро импортирует внешний пакет.\n- Модель Django или SQLAlchemy используется как объект ядра: правила снова привязаны к базе.\n- Адаптер принимает решения бизнеса. Он должен только переводить.\n- Для каждой мелочи создают порт с единственным адаптером, который никогда не изменится.\n\n## Итоги\n- Все три архитектуры ставят правила в центр и направляют зависимости внутрь.\n- Порт — договор на языке ядра, адаптер — его связь с конкретной техникой.\n- Входные адаптеры вызывают ядро, выходные реализуют нужные ему интерфейсы.\n- Луковая архитектура описывает круги, чистая добавляет сценарии, презентеры и данные границ.\n- Адаптеры переводят данные и ошибки; время и случайность тоже внешний мир.\n- Направление импортов проверяют тестом, а сами адаптеры — общим набором проверок.",
  "tasks": [
   {
    "q": "Разберите программу доставки по ролям. Варианты: ядро, входной адаптер, выходной порт, выходной адаптер.\nА: класс SmtpMailer отправляет письмо через почтовый сервер.\nБ: Protocol с методом notify(user, text), который объявили рядом со сценариями.\nВ: функция читает JSON из запроса и вызывает сценарий «принять заказ».\nГ: правило «доставка бесплатна от 3000 рублей».\n\nЧто нужно написать:\nЧетыре строки с ответами в порядке А, Б, В, Г. В каждой строке — только один вариант из списка.",
    "lang": "text",
    "starter": "А\nБ\nВ\nГ",
    "solution": "выходной адаптер\nвыходной порт\nвходной адаптер\nядро",
    "method": "Спросите, кто кого вызывает. Запрос приходит снаружи и вызывает ядро — это вход. Почту вызывает ядро — это выход. Договор без техники — порт, код с конкретной техникой — адаптер. Чистое правило живёт в ядре.",
    "tests": [
     {
      "check": "lines.length === 4 && /(^|[^а-яё])выходной адаптер$/i.test(lines[0].trim())",
      "label": "А — связь с почтовым сервером"
     },
     {
      "check": "lines.length === 4 && /(^|[^а-яё])выходной порт$/i.test(lines[1].trim()) && /(^|[^а-яё])входной адаптер$/i.test(lines[2].trim())",
      "label": "Б и В определены верно"
     },
     {
      "check": "lines.length === 4 && /(^|[^а-яё])ядро$/i.test(lines[3].trim())",
      "label": "Г определён верно"
     }
    ]
   },
   {
    "q": "Проверьте правило зависимостей. Круги изнутри наружу: domain, application, adapters, main. Часть программы может зависеть от своего круга и от любых внутренних, но не от внешних.\n\nВходные данные:\nВ первой строке — целое число зависимостей n (от 1 до 100). В каждой из следующих n строк через пробел: круг, который импортирует, и круг, который импортируют.\n\nВыходные данные:\nДля каждой зависимости — строка «ок» или «нарушение: a знает о b».",
    "lang": "python",
    "starter": "",
    "solution": "rings = [\"domain\", \"application\", \"adapters\", \"main\"]\nfor _ in range(int(input())):\n    source, target = input().split()\n    if rings.index(target) <= rings.index(source):\n        print(\"ок\")\n    else:\n        print(f\"нарушение: {source} знает о {target}\")",
    "method": "Место в списке — это расстояние от центра. Зависимость разрешена, если цель не дальше от центра, чем источник. Пропускать круги можно: adapters вправе использовать domain напрямую.",
    "tests": [
     {
      "input": "3\nadapters domain\ndomain adapters\nmain adapters",
      "expected": "ок\nнарушение: domain знает о adapters\nок"
     },
     {
      "input": "2\napplication application\napplication main",
      "expected": "ок\nнарушение: application знает о main"
     },
     {
      "input": "1\napplication domain",
      "expected": "ок"
     }
    ]
   },
   {
    "q": "Напишите три адаптера для одного выходного порта «Notifier» с методом «send(user, text)», который возвращает строку. Сценарий «notify_all» менять нельзя. EmailNotifier возвращает «email user@site.ru: text». SmsNotifier возвращает «sms user: text», но текст длиннее 10 символов обрезает до первых 9 и добавляет «…». LogNotifier возвращает «log user (k)», где k — длина текста.\n\nВходные данные:\nВ первой строке — вид адаптера: email, sms или log. Во второй строке — имена пользователей через пробел (от 1 до 20). В третьей строке — текст сообщения.\n\nВыходные данные:\nДля каждого пользователя — строка, которую вернул адаптер.",
    "lang": "python",
    "starter": "from typing import Protocol\n\nclass Notifier(Protocol):\n    def send(self, user: str, text: str) -> str: ...\n\ndef notify_all(notifier: Notifier, users, text):\n    for user in users:\n        print(notifier.send(user, text))",
    "solution": "from typing import Protocol\n\nclass Notifier(Protocol):\n    def send(self, user: str, text: str) -> str: ...\n\ndef notify_all(notifier: Notifier, users, text):\n    for user in users:\n        print(notifier.send(user, text))\n\nclass EmailNotifier:\n    def send(self, user, text):\n        return f\"email {user}@site.ru: {text}\"\n\nclass SmsNotifier:\n    def send(self, user, text):\n        if len(text) > 10:\n            text = text[:9] + \"…\"\n        return f\"sms {user}: {text}\"\n\nclass LogNotifier:\n    def send(self, user, text):\n        return f\"log {user} ({len(text)})\"\n\nadapters = {\"email\": EmailNotifier, \"sms\": SmsNotifier, \"log\": LogNotifier}\nnotifier = adapters[input()]()\nnotify_all(notifier, input().split(), input())",
    "method": "Длина SMS и вид почтового адреса — подробности канала, поэтому они спрятаны в адаптерах. Сценарий знает только метод send. Выбор адаптера происходит в одном месте — в точке сборки, здесь это словарь.",
    "tests": [
     {
      "input": "sms\nanna oleg\nЗаказ уже в пути",
      "expected": "sms anna: Заказ уже…\nsms oleg: Заказ уже…"
     },
     {
      "input": "email\nkira\nГотово",
      "expected": "email kira@site.ru: Готово"
     },
     {
      "input": "log\na b\n0123456789",
      "expected": "log a (10)\nlog b (10)"
     }
    ]
   },
   {
    "q": "Подключите к ядру два входных адаптера. Сценарий «add_expense(category, kopecks)» копит расходы в копейках и возвращает новую сумму по категории; при сумме не больше нуля он выбрасывает ValueError. Консольный адаптер получает строку вида «еда 12.50» (рубли). HTTP-адаптер получает JSON с полями category и kopecks.\n\nВходные данные:\nВ первой строке — целое число запросов n (от 1 до 50). В каждой из следующих n строк — запрос: «cli категория рубли» (рубли — число ровно с двумя знаками после точки, может быть отрицательным) или «http объект JSON».\n\nВыходные данные:\nДля cli: «категория: сумма руб.» с двумя знаками после точки или «ошибка: сумма». Для http: «200 сумма в копейках» или «422».",
    "lang": "python",
    "starter": "import json\n\nclass Expenses:\n    def __init__(self):\n        self.totals = {}\n\n    def add_expense(self, category, kopecks):\n        if kopecks <= 0:\n            raise ValueError(\"сумма\")\n        self.totals[category] = self.totals.get(category, 0) + kopecks\n        return self.totals[category]",
    "solution": "import json\n\nclass Expenses:\n    def __init__(self):\n        self.totals = {}\n\n    def add_expense(self, category, kopecks):\n        if kopecks <= 0:\n            raise ValueError(\"сумма\")\n        self.totals[category] = self.totals.get(category, 0) + kopecks\n        return self.totals[category]\n\ndef cli(core, line):\n    category, rubles = line.split()\n    try:\n        total = core.add_expense(category, int(rubles.replace(\".\", \"\")))\n    except ValueError as error:\n        return f\"ошибка: {error}\"\n    return f\"{category}: {total / 100:.2f} руб.\"\n\ndef http(core, line):\n    data = json.loads(line)\n    try:\n        return f\"200 {core.add_expense(data['category'], data['kopecks'])}\"\n    except ValueError:\n        return \"422\"\n\ncore = Expenses()\nhandlers = {\"cli\": cli, \"http\": http}\nfor _ in range(int(input())):\n    kind, line = input().split(maxsplit=1)\n    print(handlers[kind](core, line))",
    "method": "Оба адаптера переводят свой формат в одни и те же аргументы и не повторяют проверку суммы: она живёт в ядре. Рубли превращаются в копейки удалением точки, так не возникает погрешность дробных чисел. Ядро одно, поэтому расходы из консоли и HTTP складываются.",
    "tests": [
     {
      "input": "3\ncli еда 12.50\nhttp {\"category\": \"еда\", \"kopecks\": 250}\ncli еда 0.05",
      "expected": "еда: 12.50 руб.\n200 1500\nеда: 15.05 руб."
     },
     {
      "input": "2\nhttp {\"category\": \"дом\", \"kopecks\": 0}\ncli дом -5.00",
      "expected": "422\nошибка: сумма"
     },
     {
      "input": "1\ncli такси 300.00",
      "expected": "такси: 300.00 руб."
     }
    ]
   },
   {
    "q": "Сделайте часы портом. Сейчас класс «Coupon» сам спрашивает время, и проверить его нельзя. Передайте ему объект часов с методом «today()» и напишите поддельные часы «FakeClock», которые возвращают дату из входных данных.\n\nВходные данные:\nВ первой строке — срок купона в формате ГГГГ-ММ-ДД. Во второй строке — целое число проверок n (от 1 до 30). В каждой из следующих n строк — «сегодняшняя» дата в том же формате.\n\nВыходные данные:\nДля каждой даты: «действует ещё k дн.», если до срока k дней (k больше нуля), «последний день», если даты равны, или «истёк k дн. назад».",
    "lang": "python",
    "starter": "from datetime import date\n\nclass Coupon:\n    def __init__(self, until):\n        self.until = until\n\n    def state(self):\n        days = (self.until - date.today()).days",
    "solution": "from datetime import date\n\nclass Coupon:\n    def __init__(self, until, clock):\n        self.until = until\n        self.clock = clock\n\n    def state(self):\n        days = (self.until - self.clock.today()).days\n        if days > 0:\n            return f\"действует ещё {days} дн.\"\n        if days == 0:\n            return \"последний день\"\n        return f\"истёк {-days} дн. назад\"\n\nclass FakeClock:\n    def __init__(self):\n        self.now = None\n\n    def today(self):\n        return self.now\n\nclock = FakeClock()\ncoupon = Coupon(date.fromisoformat(input()), clock)\nfor _ in range(int(input())):\n    clock.now = date.fromisoformat(input())\n    print(coupon.state())",
    "method": "Текущее время — внешний мир, как и база. Когда часы передают снаружи, тест ставит любой день, включая границу срока. В рабочей программе точка сборки передаст объект, у которого today возвращает date.today().",
    "tests": [
     {
      "input": "2025-03-10\n3\n2025-03-08\n2025-03-10\n2025-03-11",
      "expected": "действует ещё 2 дн.\nпоследний день\nистёк 1 дн. назад"
     },
     {
      "input": "2024-03-01\n1\n2024-02-28",
      "expected": "действует ещё 2 дн."
     },
     {
      "input": "2025-01-01\n1\n2025-12-31",
      "expected": "истёк 364 дн. назад"
     }
    ]
   },
   {
    "q": "Проверьте адаптеры общим набором тестов порта. Договор хранилища: «get» для неизвестного ключа возвращает None; «put» сохраняет значение, повторный put заменяет его; «keys» возвращает список ключей по алфавиту. В стартовом коде четыре адаптера, часть из них нарушает договор. Напишите функцию «broken_rules(store)», которая возвращает номера нарушенных правил.\n\nВходные данные:\nОдна строка — имена адаптеров через пробел (из списка A, B, C, D; от 1 до 4).\n\nВыходные данные:\nДля каждого адаптера — строка «имя: ок» или «имя: нарушены …» с номерами правил через пробел по возрастанию. Правила: 1 — неизвестный ключ даёт None; 2 — повторный put заменяет значение; 3 — ключи идут по алфавиту. Исключение при проверке правила считается его нарушением.",
    "lang": "python",
    "starter": "class A:\n    def __init__(self):\n        self.data = {}\n    def get(self, key):\n        return self.data.get(key)\n    def put(self, key, value):\n        self.data[key] = value\n    def keys(self):\n        return sorted(self.data)\n\nclass B(A):\n    def get(self, key):\n        return self.data[key]\n\nclass C(A):\n    def put(self, key, value):\n        self.data.setdefault(key, value)\n\nclass D(B):\n    def keys(self):\n        return list(self.data)",
    "solution": "class A:\n    def __init__(self):\n        self.data = {}\n    def get(self, key):\n        return self.data.get(key)\n    def put(self, key, value):\n        self.data[key] = value\n    def keys(self):\n        return sorted(self.data)\n\nclass B(A):\n    def get(self, key):\n        return self.data[key]\n\nclass C(A):\n    def put(self, key, value):\n        self.data.setdefault(key, value)\n\nclass D(B):\n    def keys(self):\n        return list(self.data)\n\ndef unknown_is_none(store):\n    return store.get(\"?\") is None\n\ndef put_replaces(store):\n    store.put(\"x\", 1)\n    store.put(\"x\", 2)\n    return store.get(\"x\") == 2\n\ndef keys_sorted(store):\n    store.put(\"b\", 1)\n    store.put(\"a\", 1)\n    return store.keys() == [\"a\", \"b\"]\n\ndef broken_rules(make_store):\n    broken = []\n    for number, rule in enumerate([unknown_is_none, put_replaces, keys_sorted], start=1):\n        try:\n            good = rule(make_store())\n        except Exception:\n            good = False\n        if not good:\n            broken.append(number)\n    return broken\n\nfor name in input().split():\n    broken = broken_rules({\"A\": A, \"B\": B, \"C\": C, \"D\": D}[name])\n    print(f\"{name}: нарушены {' '.join(map(str, broken))}\" if broken else f\"{name}: ок\")",
    "method": "Проверки написаны для порта, а не для конкретного класса, поэтому годятся любому адаптеру. Каждое правило получает новое хранилище: тесты не мешают друг другу. Для проверки порядка ключи кладут не по алфавиту, иначе ошибка класса D осталась бы незаметной.",
    "tests": [
     {
      "input": "A B",
      "expected": "A: ок\nB: нарушены 1"
     },
     {
      "input": "C D",
      "expected": "C: нарушены 2\nD: нарушены 1 3"
     },
     {
      "input": "A",
      "expected": "A: ок"
     }
    ]
   },
   {
    "q": "Переведите ошибки техники в ошибки ядра. Таблица «rooms» имеет два ограничения: имя уникально, а число мест больше нуля. Адаптер «SqliteRooms» должен выбрасывать «NameTaken», если имя занято, и «BadSeats», если мест не больше нуля. Ядро и граница не должны упоминать sqlite3.\n\nВходные данные:\nВ первой строке — целое число комнат n (от 1 до 50). В каждой из следующих n строк через пробел: имя комнаты (одно слово) и число мест (целое от -100 до 100).\n\nВыходные данные:\nДля каждой комнаты: «добавлена», «занято: имя» или «неверно мест: число». Тестовые данные не нарушают оба ограничения сразу. В последней строке — общее число мест в добавленных комнатах.",
    "lang": "python",
    "starter": "import sqlite3\n\nclass NameTaken(Exception): ...\nclass BadSeats(Exception): ...\n\nclass SqliteRooms:\n    def __init__(self, db):\n        self.db = db\n        db.execute(\"CREATE TABLE rooms (name TEXT UNIQUE, seats INTEGER CHECK (seats > 0))\")\n\n    def add(self, name, seats):\n        self.db.execute(\"INSERT INTO rooms VALUES (?, ?)\", (name, seats))",
    "solution": "import sqlite3\n\nclass NameTaken(Exception): ...\nclass BadSeats(Exception): ...\n\nclass SqliteRooms:\n    def __init__(self, db):\n        self.db = db\n        db.execute(\"CREATE TABLE rooms (name TEXT UNIQUE, seats INTEGER CHECK (seats > 0))\")\n\n    def add(self, name, seats):\n        try:\n            self.db.execute(\"INSERT INTO rooms VALUES (?, ?)\", (name, seats))\n        except sqlite3.IntegrityError as error:\n            if \"UNIQUE\" in str(error):\n                raise NameTaken(name) from error\n            raise BadSeats(seats) from error\n\n    def seats(self):\n        return self.db.execute(\"SELECT COALESCE(SUM(seats), 0) FROM rooms\").fetchone()[0]\n\nrooms = SqliteRooms(sqlite3.connect(\":memory:\"))\nfor _ in range(int(input())):\n    name, seats = input().split()\n    try:\n        rooms.add(name, int(seats))\n        print(\"добавлена\")\n    except NameTaken as error:\n        print(\"занято:\", error)\n    except BadSeats as error:\n        print(\"неверно мест:\", error)\nprint(rooms.seats())",
    "method": "SQLite сообщает о двух разных нарушениях одним классом IntegrityError, но текст начинается с UNIQUE или CHECK. Разбирать такой текст некрасиво, зато это спрятано в одном адаптере. Запись from error сохраняет исходную причину для журнала. Функция COALESCE заменяет NULL нулём, когда комнат нет.",
    "tests": [
     {
      "input": "3\nАльфа 10\nАльфа 5\nБета 0",
      "expected": "добавлена\nзанято: Альфа\nневерно мест: 0\n10"
     },
     {
      "input": "1\nГамма -3",
      "expected": "неверно мест: -3\n0"
     },
     {
      "input": "2\nАльфа 4\nБета 6",
      "expected": "добавлена\nдобавлена\n10"
     }
    ]
   },
   {
    "q": "Найдите номер круга для каждого модуля. Модуль без зависимостей лежит в центре, его круг 0. Круг остальных на единицу больше самого большого круга среди модулей, от которых они зависят. Если зависимости образуют цикл, правильных кругов не существует.\n\nВходные данные:\nВ первой строке — целое число модулей n (от 1 до 50). В каждой из следующих n строк — имя модуля и имена модулей, от которых он зависит, через пробел (зависимостей может не быть; все они есть среди модулей).\n\nВыходные данные:\nСтроки «номер: модули» от круга 0 наружу, модули внутри круга — по алфавиту через пробел. Если есть цикл, выведите одну строку «цикл».",
    "lang": "python",
    "starter": "",
    "solution": "needs = {}\nfor _ in range(int(input())):\n    name, *targets = input().split()\n    needs[name] = targets\n\nring = {}\nwhile len(ring) < len(needs):\n    ready = [name for name in needs if name not in ring and all(t in ring for t in needs[name])]\n    if not ready:\n        break\n    for name in ready:\n        ring[name] = max((ring[t] for t in needs[name]), default=-1) + 1\n\nif len(ring) < len(needs):\n    print(\"цикл\")\nelse:\n    for number in range(max(ring.values()) + 1):\n        print(f\"{number}:\", *sorted(name for name in ring if ring[name] == number))",
    "method": "Это послойная топологическая сортировка: на каждом шаге берут модули, все зависимости которых уже размещены. Если таких не нашлось, а модули остались, значит они ждут друг друга по кругу. Если в центре вдруг оказалась база данных, архитектуру стоит пересмотреть.",
    "tests": [
     {
      "input": "4\nmain sqlite service\nsqlite ports\nservice ports\nports",
      "expected": "0: ports\n1: service sqlite\n2: main"
     },
     {
      "input": "2\na b\nb a",
      "expected": "цикл"
     },
     {
      "input": "3\nrules\nweb rules\nclock",
      "expected": "0: clock rules\n1: web"
     }
    ]
   },
   {
    "q": "Напишите сторожа для ядра. Программа получает исходный код модуля и находит импорты, которых в ядре быть не должно. Разрешены только корневые имена dataclasses, typing, datetime, enum, decimal и domain. Корневое имя — часть до первой точки.\n\nВходные данные:\nВ первой строке — целое число строк кода n (от 1 до 100). Затем n строк правильного кода на Python. Импорты могут стоять и внутри функций, относительных импортов с точкой в начале нет.\n\nВыходные данные:\nВсе запрещённые корневые имена без повторов по алфавиту через пробел. Если запрещённых нет, выведите «ядро чистое».",
    "lang": "python",
    "starter": "import ast\n\nallowed = {\"dataclasses\", \"typing\", \"datetime\", \"enum\", \"decimal\", \"domain\"}\ncode = \"\\n\".join(input() for _ in range(int(input())))",
    "solution": "import ast\n\nallowed = {\"dataclasses\", \"typing\", \"datetime\", \"enum\", \"decimal\", \"domain\"}\ncode = \"\\n\".join(input() for _ in range(int(input())))\n\nroots = set()\nfor node in ast.walk(ast.parse(code)):\n    if isinstance(node, ast.Import):\n        roots.update(alias.name.split(\".\")[0] for alias in node.names)\n    elif isinstance(node, ast.ImportFrom):\n        roots.add(node.module.split(\".\")[0])\nprint(*(sorted(roots - allowed) or [\"ядро чистое\"]))",
    "method": "Функция ast.walk обходит всё дерево, поэтому импорт внутри функции тоже будет найден. Поиск слова import в тексте ошибся бы на комментариях и строках. Список разрешённого надёжнее списка запрещённого: новая библиотека не проскользнёт.",
    "tests": [
     {
      "input": "4\nimport sqlite3, json\nfrom dataclasses import dataclass\ndef f():\n    from flask.views import View",
      "expected": "flask json sqlite3"
     },
     {
      "input": "3\nfrom domain.money import Money\n# import requests\ntext = \"import os\"",
      "expected": "ядро чистое"
     },
     {
      "input": "2\nimport os.path\nimport os",
      "expected": "os"
     }
    ]
   },
   {
    "q": "Соберите гексагон целиком: сервис проката вещей с двумя хранилищами. Сценарии: выдать вещь («take») можно, только если она свободна и у человека меньше двух вещей; вернуть («back») может только тот, кто брал. Сервис работает через порт с методами «owner(item)», «count(user)», «put(item, user)» и «delete(item)». Хранилище выбирает первая строка.\n\nВходные данные:\nВ первой строке — memory или sqlite. Во второй строке — целое число команд n (от 1 до 50). В каждой из следующих n строк: «take вещь человек» или «back вещь человек».\n\nВыходные данные:\nВ первой строке — имя класса выбранного хранилища: MemoryLoans или SqliteLoans. Затем для каждой команды: «ок», «занято», «лимит» или «не ваша вещь». Занятость проверяется раньше лимита.",
    "lang": "python",
    "starter": "import sqlite3\n\nclass LoanError(Exception): ...\n\nclass LoanService:\n    def __init__(self, loans):\n        self.loans = loans",
    "solution": "import sqlite3\n\nclass LoanError(Exception): ...\n\nclass LoanService:\n    def __init__(self, loans):\n        self.loans = loans\n\n    def take(self, item, user):\n        if self.loans.owner(item) is not None:\n            raise LoanError(\"занято\")\n        if self.loans.count(user) >= 2:\n            raise LoanError(\"лимит\")\n        self.loans.put(item, user)\n\n    def back(self, item, user):\n        if self.loans.owner(item) != user:\n            raise LoanError(\"не ваша вещь\")\n        self.loans.delete(item)\n\nclass MemoryLoans:\n    def __init__(self):\n        self.data = {}\n\n    def owner(self, item):\n        return self.data.get(item)\n\n    def count(self, user):\n        return sum(owner == user for owner in self.data.values())\n\n    def put(self, item, user):\n        self.data[item] = user\n\n    def delete(self, item):\n        del self.data[item]\n\nclass SqliteLoans:\n    def __init__(self):\n        self.db = sqlite3.connect(\":memory:\")\n        self.db.execute(\"CREATE TABLE loans (item TEXT PRIMARY KEY, user TEXT)\")\n\n    def owner(self, item):\n        row = self.db.execute(\"SELECT user FROM loans WHERE item = ?\", (item,)).fetchone()\n        return row[0] if row else None\n\n    def count(self, user):\n        return self.db.execute(\"SELECT COUNT(*) FROM loans WHERE user = ?\", (user,)).fetchone()[0]\n\n    def put(self, item, user):\n        self.db.execute(\"INSERT INTO loans VALUES (?, ?)\", (item, user))\n\n    def delete(self, item):\n        self.db.execute(\"DELETE FROM loans WHERE item = ?\", (item,))\n\nloans = {\"memory\": MemoryLoans, \"sqlite\": SqliteLoans}[input()]()\nprint(type(loans).__name__)\nservice = LoanService(loans)\nfor _ in range(int(input())):\n    command, item, user = input().split()\n    try:\n        getattr(service, command)(item, user)\n        print(\"ок\")\n    except LoanError as error:\n        print(error)",
    "method": "Правила проката написаны один раз в LoanService, а хранилища отвечают только на простые вопросы. Поэтому оба варианта дают одинаковые ответы. Функция getattr выбирает метод по имени команды; имена здесь известны заранее, а в настоящей программе список разрешённых команд нужно ограничить.",
    "tests": [
     {
      "input": "memory\n5\ntake дрель Аня\ntake дрель Олег\nback дрель Олег\nback дрель Аня\ntake дрель Олег",
      "expected": "MemoryLoans\nок\nзанято\nне ваша вещь\nок\nок"
     },
     {
      "input": "sqlite\n4\ntake a X\ntake b X\ntake c X\ntake a X",
      "expected": "SqliteLoans\nок\nок\nлимит\nзанято"
     },
     {
      "input": "sqlite\n1\nback пила Ира",
      "expected": "SqliteLoans\nне ваша вещь"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Куда направлены зависимости в чистой архитектуре?",
    "o": [
     "От внутренних кругов к внешним",
     "От внешних кругов к внутренним",
     "В обе стороны между соседними кругами",
     "Все круги зависят от базы данных"
    ],
    "a": 1,
    "e": "Правила в центре не знают о технике, а внешние части подстраиваются под них."
   },
   {
    "q": "Что такое порт в гексагональной архитектуре?",
    "o": [
     "Номер, на котором слушает сервер",
     "Класс для работы с конкретной базой",
     "Договор ядра с внешним миром",
     "Файл с настройками программы"
    ],
    "a": 2,
    "e": "Порт — интерфейс на языке задачи. Конкретную технику подключает адаптер."
   },
   {
    "q": "Какой из этих объектов — выходной адаптер?",
    "o": [
     "Обработчик HTTP-запроса «создать заказ»",
     "Консольная команда «показать заказы»",
     "Правило расчёта скидки в заказе",
     "Класс, который сохраняет заказы в SQLite"
    ],
    "a": 3,
    "e": "Ядро вызывает хранилище, значит это выход. HTTP и консоль сами вызывают ядро — это вход."
   },
   {
    "q": "Где должен лежать интерфейс хранилища OrderStore?",
    "o": [
     "Рядом с классом, который пишет в SQLite",
     "Рядом со сценариями, которые им пользуются",
     "В папке с шаблонами страниц",
     "В настройках веб-фреймворка"
    ],
    "a": 1,
    "e": "Интерфейс принадлежит потребителю, иначе ядро начнёт импортировать внешний пакет."
   },
   {
    "q": "Сценарий вызывает базу. Почему правило зависимостей не нарушено?",
    "o": [
     "Во время работы программы правило отключено",
     "База данных считается внутренним кругом",
     "Сценарий знает только свой интерфейс, а не базу",
     "Вызовы разрешены, если они очень быстрые"
    ],
    "a": 2,
    "e": "Вызов идёт наружу, но зависимость в коде направлена внутрь: адаптер выполняет интерфейс ядра."
   },
   {
    "q": "Что делает адаптер, если база выбросила IntegrityError?",
    "o": [
     "Передаёт её сценарию без изменений",
     "Молча продолжает работу",
     "Превращает её в понятную ядру ошибку",
     "Печатает её пользователю целиком"
    ],
    "a": 2,
    "e": "Классы ошибок базы — это техника. Ядро должно видеть свои ошибки, например NameTaken."
   },
   {
    "q": "Чем луковая архитектура отличается от обычных слоёв?",
    "o": [
     "В ней запрещены классы и протоколы",
     "База данных находится снаружи, а не в основании",
     "В ней всегда ровно шесть частей",
     "Внутренний круг содержит веб-фреймворк"
    ],
    "a": 1,
    "e": "В центре лежит модель предметной области, а база стоит снаружи рядом с интерфейсом пользователя."
   },
   {
    "q": "Чем занимается презентер в чистой архитектуре?",
    "o": [
     "Сохраняет результат сценария в базу",
     "Проверяет права пользователя",
     "Готовит результат сценария для показа",
     "Создаёт и соединяет все адаптеры"
    ],
    "a": 2,
    "e": "Один результат можно показать как HTML или JSON, а сценарий об этом не знает."
   },
   {
    "q": "Зачем прогонять один набор тестов на всех адаптерах порта?",
    "o": [
     "Измерить скорость каждого адаптера",
     "Не писать тесты для самого ядра",
     "Сократить число портов в программе",
     "Убедиться, что все соблюдают один договор"
    ],
    "a": 3,
    "e": "Если поддельное хранилище ведёт себя иначе, чем настоящее, тесты ядра дают ложную уверенность."
   },
   {
    "q": "Когда такая архитектура, скорее всего, лишняя?",
    "o": [
     "В программе много сложных правил расчёта",
     "Программа только сохраняет и показывает формы",
     "Внешние системы часто меняются",
     "Программа будет развиваться много лет"
    ],
    "a": 1,
    "e": "Интерфейсы и перевод данных стоят времени. Без сложных правил они не окупаются."
   }
  ]
 },
 {
  "id": "ar-3-3",
  "body": "## Код, который говорит на языке дела\nЗаказчик просит: «Отмените бронь, если гость не подтвердил её за сутки». Разработчик открывает код и видит `rec.flag2 = 3`. Кто из них прав, понять нельзя: они описывают одно и то же разными словами. Ошибки рождаются именно в этом переводе.\n\n**Domain-Driven Design** (DDD, предметно-ориентированное проектирование) — подход, в котором программу строят вокруг **предметной области**: того дела, которому она помогает. Его описал Эрик Эванс в 2003 году. Основная мысль проста: разработчики вместе со знатоками дела создают общую **модель**, и код выражает её прямо.\n\nВ DDD две половины:\n- **стратегическая**: как поделить большую область на части — единый язык, ограниченные контексты;\n- **тактическая**: из каких объектов собрать модель — сущности, объекты-значения, агрегаты.\n\nМодель — это не копия мира. Карта метро не показывает дома, зато по ней удобно ехать. Модель тоже хранит только нужное для задачи.\n\n## Единый язык\n**Единый язык** (ubiquitous language) — словарь, которым одинаково пользуются все: менеджер в разговоре, аналитик в требованиях, разработчик в названиях классов и методов. Если склад говорит «отгрузка», в коде будет `Shipment`, а не `Transfer` или `Proc2`.\n\nКак его собрать:\n- слушайте знатоков дела и записывайте слова с определениями;\n- найдите **синонимы**: «клиент», «покупатель», «заказчик» — это один человек? Выберите одно слово;\n- найдите слова с **двумя значениями**: «заказ» для кухни и «заказ» для бухгалтерии;\n- когда слово в разговоре меняется, переименуйте и код.\n\n```python\nclass Booking:                              # было: rec.flag2 = 3\n    def __init__(self, guest):\n        self.guest = guest\n        self.status = \"ждёт подтверждения\"\n\n    def expire(self, hours_passed):\n        \"\"\"Бронь сгорает, если гость не подтвердил её за сутки.\"\"\"\n        if self.status == \"ждёт подтверждения\" and hours_passed > 24:\n            self.status = \"сгорела\"\n\nbooking = Booking(\"Анна\")\nbooking.expire(hours_passed=25)\nprint(booking.status)                       # сгорела\n```\nТакой код можно прочитать заказчику вслух, и он заметит ошибку в правиле. Методы названы действиями дела: `expire`, `confirm`, а не `set_status(3)`.\n\n> Имена в коде обычно английские. Тогда в словаре держите пару: «бронь сгорела — booking expired», чтобы перевод тоже был единым.\n\n## Сущности и объекты-значения\nУ двух людей может быть одинаковое имя, но это разные люди. А две купюры по сто рублей для покупки хлеба равноценны. Отсюда два вида объектов.\n\n**Сущность** (entity) имеет **личность**: её узнают по идентификатору. Её свойства меняются, а она остаётся собой. Примеры: клиент, заказ, посылка.\n\n**Объект-значение** (value object) личности не имеет: он целиком определяется своими данными. Два объекта с одинаковыми данными равны. Примеры: сумма денег, адрес, промежуток дат.\n```python\nfrom dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass Money:                                # объект-значение\n    kopecks: int\n    currency: str = \"RUB\"\n\n    def __post_init__(self):                # проверка сразу при создании\n        if self.kopecks < 0:\n            raise ValueError(\"сумма не бывает отрицательной\")\n\n    def __add__(self, other):\n        if self.currency != other.currency:\n            raise ValueError(\"разные валюты\")\n        return Money(self.kopecks + other.kopecks, self.currency)\n\nclass Customer:                             # сущность\n    def __init__(self, id, name):\n        self.id = id\n        self.name = name\n\n    def __eq__(self, other):\n        return isinstance(other, Customer) and self.id == other.id\n\n    def __hash__(self):\n        return hash(self.id)\n\nprint(Money(500) == Money(500))             # True: равны по данным\nprint(Money(500) + Money(250))              # Money(kopecks=750, currency='RUB')\nprint(Customer(1, \"Анна\") == Customer(1, \"Анна Котова\"))    # True: тот же человек сменил фамилию\nprint(Customer(1, \"Анна\") == Customer(2, \"Анна\"))           # False: тёзки\n```\nПравила для объекта-значения:\n- он **неизменяемый** (`frozen=True`): вместо изменения создают новый;\n- он проверяет себя при создании, поэтому неверная `Money` существовать не может;\n- он хранит связанные правила: сложение денег, пересечение дат.\n\nЭти объекты лечат «одержимость простыми типами», когда деньги — `int`, а почта — `str`. Функция `pay(100, 7)` не подскажет, где сумма, а где номер клиента.\n\nВид объекта зависит от задачи. Для магазина купюра — значение, а для банка, который следит за номерами купюр, — сущность.\n\n## Агрегаты\nУ заказа есть строки, у строк — количество, а у всего заказа правило: «не больше 5 штук». Если любой код может изменить строку напрямую, правило легко обойти.\n\n**Агрегат** — группа объектов, которую меняют как одно целое. У неё есть **корень** (aggregate root) — единственный вход снаружи. Корень охраняет **инварианты**: условия, верные всегда, например «сумма заказа равна сумме его строк».\n```python\nclass Order:                                # корень агрегата\n    MAX_ITEMS = 5\n\n    def __init__(self, id, customer_id):\n        self.id = id\n        self.customer_id = customer_id      # другой агрегат — только по номеру\n        self.status = \"черновик\"\n        self._lines = {}                    # внутренность агрегата\n\n    def add(self, sku, qty):\n        if self.status != \"черновик\":\n            raise ValueError(\"заказ уже оформлен\")\n        if self.count() + qty > self.MAX_ITEMS:\n            raise ValueError(\"не больше 5 штук в заказе\")\n        self._lines[sku] = self._lines.get(sku, 0) + qty\n\n    def place(self):\n        if not self._lines:\n            raise ValueError(\"заказ пуст\")\n        self.status = \"оформлен\"\n\n    def count(self):\n        return sum(self._lines.values())\n\norder = Order(1, customer_id=7)\norder.add(\"чай\", 3)\nfor action in (lambda: order.add(\"мёд\", 4), order.place, lambda: order.add(\"мёд\", 1)):\n    try:\n        action()\n        print(order.status)\n    except ValueError as error:\n        print(\"Отказ:\", error)\n# Отказ: не больше 5 штук в заказе\n# оформлен\n# Отказ: заказ уже оформлен\n```\nПравила работы с агрегатами:\n- снаружи обращаются только к корню. Не `order.lines[0].qty = 100`, а `order.add(...)`;\n- репозиторий сохраняет и загружает агрегат **целиком**, один репозиторий на один корень;\n- на другой агрегат ссылаются **по идентификатору**, а не хранят сам объект;\n- одна транзакция меняет **один агрегат**. Остальные обновляются следом, обычно через события — о них следующий урок.\n\n### Какого размера делать агрегат\nВключайте в агрегат только то, что обязано быть согласовано **в ту же секунду**. Клиент и все его заказы вместе — плохой агрегат: чтобы добавить один заказ, придётся загрузить тысячу, а два менеджера будут мешать друг другу.\n\nСпросите знатока дела: «Что случится, если это обновится через минуту?» Если ничего страшного, это разные агрегаты.\n\n### Одновременные изменения\nДва человека открыли один заказ и оба сохраняют. Без защиты второй молча затрёт первого. Корню добавляют номер версии: сохранить можно, только если версия в базе та же, что при чтении. Это **оптимистичная блокировка**.\n```python\nimport sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE orders (id INTEGER, note TEXT, version INTEGER)\")\ndb.execute(\"INSERT INTO orders VALUES (1, '', 1)\")\n\ndef save(id, note, seen_version):\n    cursor = db.execute(\n        \"UPDATE orders SET note = ?, version = version + 1 WHERE id = ? AND version = ?\",\n        (note, id, seen_version))\n    return cursor.rowcount == 1             # 0 строк — кто-то успел раньше\n\nprint(save(1, \"позвонить\", seen_version=1))         # True\nprint(save(1, \"не звонить\", seen_version=1))        # False\n```\nВторой человек получает отказ, перечитывает заказ и решает заново.\n\n## Доменный сервис\nИногда правило не принадлежит одному объекту: перевод между счетами, выбор склада для отгрузки. Тогда пишут **доменный сервис** — функцию или класс без состояния, названный словом из единого языка.\n\nНе путайте его с сервисным слоем. Доменный сервис **решает** («какой склад лучше»), а сервис приложения **ведёт сценарий**: загрузил, попросил решить, сохранил.\n```python\ndef choose_warehouse(warehouses, sku, qty):\n    \"\"\"Ближайший склад, где товара достаточно.\"\"\"\n    suitable = [w for w in warehouses if w[\"stock\"].get(sku, 0) >= qty]\n    return min(suitable, key=lambda w: w[\"km\"])[\"name\"] if suitable else None\n\nwarehouses = [\n    {\"name\": \"Север\", \"km\": 5, \"stock\": {\"чай\": 1}},\n    {\"name\": \"Юг\", \"km\": 12, \"stock\": {\"чай\": 50}},\n]\nprint(choose_warehouse(warehouses, \"чай\", 3))       # Юг\n```\n\n## Ограниченный контекст\nЧто такое «товар»? Для каталога — описание и фото. Для склада — вес и полка. Для бухгалтерии — цена и налог. Попытка сделать один общий класс даёт объект на сто полей, который боятся трогать все.\n\n**Ограниченный контекст** (bounded context) — граница, внутри которой каждое слово имеет одно точное значение, а модель едина. В каждом контексте своя модель товара, и связывает их только номер:\n```python\nfrom dataclasses import dataclass\n\n@dataclass\nclass CatalogProduct:                       # контекст «Каталог»\n    sku: str\n    title: str\n\n@dataclass\nclass StockItem:                            # контекст «Склад»\n    sku: str\n    shelf: str\n    grams: int\n\nprint(CatalogProduct(\"A1\", \"Чайник\"))       # CatalogProduct(sku='A1', title='Чайник')\nprint(StockItem(\"A1\", \"B-7\", 1200))         # StockItem(sku='A1', shelf='B-7', grams=1200)\n```\nЭто не вредное повторение: классы меняются по разным причинам. Признак границы — одно слово начинает значить разное, или им занимаются разные отделы.\n\nКонтекст — хороший кандидат в модуль модульного монолита, а позже и в микросервис.\n\n### Связь контекстов\nСхему «какой контекст от кого зависит» называют **картой контекстов** (context map). Если сосед говорит на чужом или неудобном языке, на границе ставят **предохранительный слой** (anticorruption layer, ACL): переводчик, который не пускает чужие слова внутрь.\n```python\ndef from_legacy(row):                       # ответ старой системы доставки\n    statuses = {\"07\": \"в пути\", \"09\": \"вручено\"}\n    return {\"order_id\": int(row[\"ORD_NO\"]), \"status\": statuses.get(row[\"ST\"], \"неизвестно\")}\n\nprint(from_legacy({\"ORD_NO\": \"0042\", \"ST\": \"07\"}))  # {'order_id': 42, 'status': 'в пути'}\n```\nЕсли коды изменятся, исправить придётся одну функцию.\n\n### Где стараться сильнее\nЧасти области делят на три вида:\n- **основная** (core): то, чем бизнес отличается от других, например подбор маршрута у службы доставки;\n- **поддерживающая** (supporting): нужна, но преимуществ не даёт, например справочник складов;\n- **общая** (generic): одинакова у всех, например отправка почты и бухгалтерия.\n\nПодробная модель и лучшие силы нужны основной части. Общую проще взять готовой.\n\n## Частые ошибки\n- Начинать с агрегатов и репозиториев, не поговорив со знатоками дела. Без языка DDD превращается в набор папок.\n- Делать сущность из всего. Если по идентификатору объект никто не ищет, это, скорее всего, значение.\n- Отдавать наружу изменяемый внутренний список: правило корня обойдут через `append`.\n- Строить один агрегат на полбазы.\n- Применять DDD к простой программе с тремя формами.\n\n## Итоги\n- DDD строит код вокруг модели дела, созданной вместе со знатоками.\n- Единый язык: одно слово — одно понятие, и в разговоре, и в коде.\n- Сущность узнают по идентификатору, объект-значение — по данным; значения неизменяемы.\n- Агрегат меняют только через корень, он охраняет инварианты; одна транзакция — один агрегат.\n- Ограниченный контекст задаёт границу модели, а на стыке с чужим языком помогает ACL.",
  "tasks": [
   {
    "q": "Определите вид каждого понятия в интернет-магазине: сущность или объект-значение.\nА: покупатель с номером 501, который может сменить имя и телефон.\nБ: цена «990 рублей».\nВ: посылка с номером для отслеживания, её статус меняется.\nГ: размеры коробки «30 на 20 на 10 см».\n\nЧто нужно написать:\nЧетыре строки в порядке А, Б, В, Г. В каждой строке — «сущность» или «объект-значение».",
    "lang": "text",
    "starter": "А\nБ\nВ\nГ",
    "solution": "сущность\nобъект-значение\nсущность\nобъект-значение",
    "method": "Спросите: если все данные совпали, это один и тот же объект? Две цены по 990 рублей взаимозаменяемы, две посылки — нет. Второй признак: сущность меняется и остаётся собой, а значение просто заменяют другим.",
    "tests": [
     {
      "check": "lines.length === 4 && /(^|[^а-яё])сущность$/i.test(lines[0].trim())",
      "label": "Покупатель определён верно"
     },
     {
      "check": "lines.length === 4 && [1, 3].every((i) => /(^|[^а-яё])(объект[ -]значение|значение)$/i.test(lines[i].trim()))",
      "label": "Цена и размеры определены верно"
     },
     {
      "check": "lines.length === 4 && /(^|[^а-яё])сущность$/i.test(lines[2].trim())",
      "label": "Посылка определена верно"
     }
    ]
   },
   {
    "q": "Напишите объект-значение «Money» с полями «kopecks» и «currency». Он неизменяемый, не допускает отрицательной суммы и складывается только с той же валютой. Сложите все суммы по порядку.\n\nВходные данные:\nВ первой строке — целое число сумм n (от 1 до 50). В каждой из следующих n строк через пробел: целое число копеек (от -1000000 до 1000000) и код валюты из трёх букв.\n\nВыходные данные:\nОдна строка: «сумма валюта», где сумма дана в рублях (основных единицах) с двумя знаками после точки. Если встретилась отрицательная сумма — «ошибка: отрицательная сумма», если другая валюта — «ошибка: разные валюты». Печатается только первая по порядку ошибка; в одной строке сначала проверяется знак.",
    "lang": "python",
    "starter": "from dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass Money:\n    kopecks: int\n    currency: str",
    "solution": "from dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass Money:\n    kopecks: int\n    currency: str\n\n    def __post_init__(self):\n        if self.kopecks < 0:\n            raise ValueError(\"отрицательная сумма\")\n\n    def __add__(self, other):\n        if self.currency != other.currency:\n            raise ValueError(\"разные валюты\")\n        return Money(self.kopecks + other.kopecks, self.currency)\n\n    def __str__(self):\n        return f\"{self.kopecks / 100:.2f} {self.currency}\"\n\ntotal = None\ntry:\n    for _ in range(int(input())):\n        kopecks, currency = input().split()\n        money = Money(int(kopecks), currency)\n        total = money if total is None else total + money\n    print(total)\nexcept ValueError as error:\n    print(\"ошибка:\", error)",
    "method": "Проверка стоит в __post_init__, поэтому неверный объект нельзя создать ни в одном месте программы. Сложение возвращает новый объект и не меняет старые. Деньги хранятся целым числом копеек, а деление нужно только для показа.",
    "tests": [
     {
      "input": "3\n10050 RUB\n50 RUB\n900 RUB",
      "expected": "110.00 RUB"
     },
     {
      "input": "3\n100 USD\n100 RUB\n-5 USD",
      "expected": "ошибка: разные валюты"
     },
     {
      "input": "2\n5 EUR\n-1 RUB",
      "expected": "ошибка: отрицательная сумма"
     }
    ]
   },
   {
    "q": "Приведите имена к единому языку. В словаре команды для каждого понятия выбран один термин и перечислены запрещённые синонимы. Имена в коде записаны словами через подчёркивание. Замените в них каждое слово-синоним на термин.\n\nВходные данные:\nВ первой строке — целое число понятий k (от 1 до 20). В каждой из следующих k строк: термин и его синонимы через пробел. Затем строка с именами из кода через пробел (от 1 до 50).\n\nВыходные данные:\nДля каждого имени, которое изменилось, — строка «старое -> новое» в порядке ввода. Если менять нечего, выведите «язык единый».",
    "lang": "python",
    "starter": "",
    "solution": "terms = {}\nfor _ in range(int(input())):\n    term, *synonyms = input().split()\n    for word in synonyms:\n        terms[word] = term\n\nchanged = False\nfor name in input().split():\n    fixed = \"_\".join(terms.get(word, word) for word in name.split(\"_\"))\n    if fixed != name:\n        print(name, \"->\", fixed)\n        changed = True\nif not changed:\n    print(\"язык единый\")",
    "method": "Имя делят на слова, чтобы не испортить похожие: замена через replace превратила бы clientele в customerele. Словарь перевёрнут: от синонима к термину, так поиск занимает один шаг. В жизни имена меняет редактор, но список расхождений полезно получать автоматически.",
    "tests": [
     {
      "input": "2\ncustomer client buyer\norder purchase\nclient_id find_purchase_by_buyer order_total",
      "expected": "client_id -> customer_id\nfind_purchase_by_buyer -> find_order_by_customer"
     },
     {
      "input": "1\ncustomer client\nclientele customer_name",
      "expected": "язык единый"
     },
     {
      "input": "1\nbooking rec reservation\nrec rec_reservation",
      "expected": "rec -> booking\nrec_reservation -> booking_booking"
     }
    ]
   },
   {
    "q": "Напишите сущность «Person» и объект-значение «Address» так, чтобы множества Python считали их правильно. Люди равны, если равны номера. Адреса равны, если совпадают город и улица.\n\nВходные данные:\nВ первой строке — целое число записей n (от 1 до 100). В каждой из следующих n строк через пробел: номер человека, имя, город, улица (всё без пробелов внутри).\n\nВыходные данные:\nДве строки: «людей: a» и «адресов: b» — число разных людей и разных адресов. Посчитайте их длиной множеств из объектов, а не из чисел и строк.",
    "lang": "python",
    "starter": "from dataclasses import dataclass\n\nclass Person:\n    def __init__(self, id, name):\n        self.id = id\n        self.name = name",
    "solution": "from dataclasses import dataclass\n\nclass Person:\n    def __init__(self, id, name):\n        self.id = id\n        self.name = name\n\n    def __eq__(self, other):\n        return isinstance(other, Person) and self.id == other.id\n\n    def __hash__(self):\n        return hash(self.id)\n\n@dataclass(frozen=True)\nclass Address:\n    city: str\n    street: str\n\npeople, addresses = set(), set()\nfor _ in range(int(input())):\n    id, name, city, street = input().split()\n    people.add(Person(id, name))\n    addresses.add(Address(city, street))\nprint(\"людей:\", len(people))\nprint(\"адресов:\", len(addresses))",
    "method": "Сущность сравнивается только по номеру, поэтому смена имени не создаёт нового человека. Если задан __eq__, нужен и __hash__ по тем же данным, иначе объект нельзя положить во множество. Для значения оба метода создаёт dataclass с frozen=True.",
    "tests": [
     {
      "input": "3\n1 Анна Москва Тверская\n1 Анна_Котова Москва Тверская\n2 Анна Москва Арбат",
      "expected": "людей: 2\nадресов: 2"
     },
     {
      "input": "2\n5 Олег Омск Мира\n6 Ира Омск Мира",
      "expected": "людей: 2\nадресов: 1"
     },
     {
      "input": "3\n7 A X Y\n7 B X Z\n7 C Q Y",
      "expected": "людей: 1\nадресов: 3"
     }
    ]
   },
   {
    "q": "Напишите корень агрегата «Order», который защищает свои правила. Добавить товар можно только в черновик; сумма заказа не должна превысить лимит; оформить пустой заказ нельзя; оформить второй раз нельзя.\n\nВходные данные:\nВ первой строке — лимит суммы (целое от 1 до 1000000). Во второй строке — целое число команд n (от 1 до 100). В каждой из следующих n строк: «add товар цена количество» (целые числа от 1 до 10000), «remove товар» или «place». Повторный add того же товара увеличивает его количество, цена при этом та же.\n\nВыходные данные:\nДля каждой команды — строка «ок сумма» с новой суммой заказа или «отказ: причина». Причины: «заказ оформлен» (проверяется первой для любой команды), «лимит», «нет товара», «заказ пуст». Команда remove убирает товар целиком.",
    "lang": "python",
    "starter": "class Order:\n    def __init__(self, limit):\n        self.limit = limit\n        self.placed = False\n        self._lines = {}",
    "solution": "class Order:\n    def __init__(self, limit):\n        self.limit = limit\n        self.placed = False\n        self._lines = {}\n\n    def total(self):\n        return sum(price * qty for price, qty in self._lines.values())\n\n    def _check_draft(self):\n        if self.placed:\n            raise ValueError(\"заказ оформлен\")\n\n    def add(self, sku, price, qty):\n        self._check_draft()\n        if self.total() + price * qty > self.limit:\n            raise ValueError(\"лимит\")\n        _, old = self._lines.get(sku, (price, 0))\n        self._lines[sku] = (price, old + qty)\n\n    def remove(self, sku):\n        self._check_draft()\n        if sku not in self._lines:\n            raise ValueError(\"нет товара\")\n        del self._lines[sku]\n\n    def place(self):\n        self._check_draft()\n        if not self._lines:\n            raise ValueError(\"заказ пуст\")\n        self.placed = True\n\norder = Order(int(input()))\nfor _ in range(int(input())):\n    command, *args = input().split()\n    try:\n        if command == \"add\":\n            order.add(args[0], int(args[1]), int(args[2]))\n        elif command == \"remove\":\n            order.remove(args[0])\n        else:\n            order.place()\n        print(\"ок\", order.total())\n    except ValueError as error:\n        print(\"отказ:\", error)",
    "method": "Все изменения проходят через методы корня, и каждый сначала проверяет правило, а потом меняет данные. Поэтому отказ не оставляет заказ наполовину изменённым. Сумма вычисляется из строк и не может с ними разойтись.",
    "tests": [
     {
      "input": "1000\n5\nplace\nadd чай 300 2\nadd мёд 500 1\nadd чай 300 1\nplace",
      "expected": "отказ: заказ пуст\nок 600\nотказ: лимит\nок 900\nок 900"
     },
     {
      "input": "50\n4\nadd a 50 1\nremove b\nremove a\nplace",
      "expected": "ок 50\nотказ: нет товара\nок 0\nотказ: заказ пуст"
     },
     {
      "input": "10\n3\nadd a 1 1\nplace\nremove a",
      "expected": "ок 1\nок 1\nотказ: заказ оформлен"
     }
    ]
   },
   {
    "q": "Создайте объект-значение «Period» для брони номера: день заезда и день выезда. Выезд должен быть позже заезда. В день выезда номер уже свободен, поэтому новая бронь может начаться в этот день. Принимайте брони по очереди и отказывайте пересекающимся.\n\nВходные данные:\nВ первой строке — целое число заявок n (от 1 до 100). В каждой из следующих n строк — два целых числа через пробел: заезд и выезд (номера дней от 1 до 365).\n\nВыходные данные:\nДля каждой заявки: «принята, ночей: k», «неверный период» или «занято с a по b», где a и b — заезд и выезд самой ранней по заезду мешающей брони.",
    "lang": "python",
    "starter": "from dataclasses import dataclass\n\n@dataclass(frozen=True, order=True)\nclass Period:\n    start: int\n    end: int",
    "solution": "from dataclasses import dataclass\n\n@dataclass(frozen=True, order=True)\nclass Period:\n    start: int\n    end: int\n\n    def __post_init__(self):\n        if self.end <= self.start:\n            raise ValueError(\"неверный период\")\n\n    @property\n    def nights(self):\n        return self.end - self.start\n\n    def overlaps(self, other):\n        return self.start < other.end and other.start < self.end\n\naccepted = []\nfor _ in range(int(input())):\n    try:\n        period = Period(*map(int, input().split()))\n    except ValueError as error:\n        print(error)\n        continue\n    conflicts = [p for p in accepted if p.overlaps(period)]\n    if conflicts:\n        first = min(conflicts)\n        print(f\"занято с {first.start} по {first.end}\")\n    else:\n        accepted.append(period)\n        print(\"принята, ночей:\", period.nights)",
    "method": "Правило пересечения живёт в самом периоде, и его не придётся повторять в каждом месте. Строгие знаки «меньше» разрешают заезд в день чужого выезда. Параметр order=True сравнивает периоды по заезду, поэтому min находит самый ранний.",
    "tests": [
     {
      "input": "4\n10 15\n15 17\n14 16\n20 20",
      "expected": "принята, ночей: 5\nпринята, ночей: 2\nзанято с 10 по 15\nневерный период"
     },
     {
      "input": "3\n5 6\n1 2\n1 9",
      "expected": "принята, ночей: 1\nпринята, ночей: 1\nзанято с 1 по 2"
     },
     {
      "input": "1\n9 3",
      "expected": "неверный период"
     }
    ]
   },
   {
    "q": "Проверьте правило «одна транзакция меняет один агрегат». Каждый класс принадлежит агрегату. Найдите сценарии, в которых меняются объекты разных агрегатов. Два объекта одного агрегата с разными номерами корня — тоже разные агрегаты.\n\nВходные данные:\nВ первой строке — пары класс:корень через пробел (от 1 до 30), например «OrderLine:Order». Корни тоже указаны: «Order:Order». Во второй строке — целое число изменений n (от 1 до 100). В каждой из следующих n строк через пробел: сценарий, изменённый класс и номер корня.\n\nВыходные данные:\nДля каждого сценария в порядке появления — строка «сценарий: ок» или «сценарий: » и список агрегатов через запятую и пробел в виде Корень#номер. Порядок — по первому появлению в сценарии, без повторов.",
    "lang": "python",
    "starter": "",
    "solution": "root_of = dict(pair.split(\":\") for pair in input().split())\nchanges = {}\nfor _ in range(int(input())):\n    scenario, kind, number = input().split()\n    name = f\"{root_of[kind]}#{number}\"\n    touched = changes.setdefault(scenario, [])\n    if name not in touched:\n        touched.append(name)\nfor scenario, touched in changes.items():\n    print(f\"{scenario}:\", \"ок\" if len(touched) == 1 else \", \".join(touched))",
    "method": "Строка заказа и сам заказ с одним номером — один агрегат, поэтому сначала класс переводят в корень. Сценарий с двумя агрегатами не всегда ошибка, но это повод спросить: можно ли обновить второй чуть позже, по событию.",
    "tests": [
     {
      "input": "Order:Order OrderLine:Order Stock:Stock\n5\nedit Order 1\nedit OrderLine 1\nbuy Order 2\nbuy Stock 7\nbuy OrderLine 2",
      "expected": "edit: ок\nbuy: Order#2, Stock#7"
     },
     {
      "input": "Account:Account\n2\ntransfer Account 1\ntransfer Account 2",
      "expected": "transfer: Account#1, Account#2"
     },
     {
      "input": "User:User Phone:User\n2\nb Phone 3\na User 3",
      "expected": "b: ок\na: ок"
     }
    ]
   },
   {
    "q": "Напишите предохранительный слой между старой системой доставки и контекстом «Заказы». Старая система присылает строки из четырёх полей через точку с запятой: номер с ведущими нулями, код статуса, вес в граммах и дата в виде ГГГГММДД. Переведите их на язык своего контекста.\n\nВходные данные:\nВ первой строке — целое число записей n (от 1 до 50). В каждой из следующих n строк — запись, например «000042;07;1500;20250314». Коды статусов: 01 — «собирается», 07 — «в пути», 09 — «вручено». Полей всегда четыре, вес — целое число.\n\nВыходные данные:\nДля каждой записи — строка «заказ 42: в пути, 1.5 кг, 2025-03-14» (вес с одним знаком после точки, дата в формате ГГГГ-ММ-ДД). Если код статуса неизвестен, печатайте «заказ 42: неизвестный статус X», где X — код.",
    "lang": "python",
    "starter": "",
    "solution": "from dataclasses import dataclass\nfrom datetime import date, datetime\n\n@dataclass(frozen=True)\nclass Delivery:\n    order_id: int\n    status: str\n    kg: float\n    day: date\n\nclass UnknownStatus(Exception): ...\n\nSTATUSES = {\"01\": \"собирается\", \"07\": \"в пути\", \"09\": \"вручено\"}\n\ndef translate(row):\n    number, code, grams, day = row.split(\";\")\n    if code not in STATUSES:\n        raise UnknownStatus(f\"заказ {int(number)}: неизвестный статус {code}\")\n    return Delivery(int(number), STATUSES[code], int(grams) / 1000, datetime.strptime(day, \"%Y%m%d\").date())\n\nfor _ in range(int(input())):\n    try:\n        d = translate(input())\n        print(f\"заказ {d.order_id}: {d.status}, {d.kg:.1f} кг, {d.day}\")\n    except UnknownStatus as error:\n        print(error)",
    "method": "Чужие коды, граммы и формат даты заканчиваются внутри translate, дальше по программе идёт только свой объект Delivery. Неизвестный код не превращают в «вручено» или пустую строку: о нём лучше узнать сразу.",
    "tests": [
     {
      "input": "2\n000042;07;1500;20250314\n000043;55;100;20250314",
      "expected": "заказ 42: в пути, 1.5 кг, 2025-03-14\nзаказ 43: неизвестный статус 55"
     },
     {
      "input": "1\n7;09;300;20241231",
      "expected": "заказ 7: вручено, 0.3 кг, 2024-12-31"
     },
     {
      "input": "1\n000100;01;12000;20250101",
      "expected": "заказ 100: собирается, 12.0 кг, 2025-01-01"
     }
    ]
   },
   {
    "q": "Добавьте агрегату оптимистичную блокировку. Таблица «docs» хранит имя, текст и версию. Сохранение проходит, только если версия в базе совпадает с той, которую человек видел при чтении; после этого версия растёт на единицу. Всё сохраняйте одним запросом UPDATE с проверкой версии.\n\nВходные данные:\nВ первой строке — имя документа. Он уже создан: текст «пусто», версия 1. Во второй строке — целое число команд n (от 1 до 50). В каждой из следующих n строк: «read кто» или «save кто текст» (кто и текст — по одному слову). Человек сохраняет ту версию, которую читал последней; перед первым save он обязательно читал. После успешного save он знает новую версию.\n\nВыходные данные:\nДля read — строка «кто видит: текст (v)», где v — версия. Для save — «сохранено: версия v» с новой версией или «конфликт: в базе версия v».",
    "lang": "python",
    "starter": "import sqlite3\n\nname = input()\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE docs (name TEXT PRIMARY KEY, text TEXT, version INTEGER)\")\ndb.execute(\"INSERT INTO docs VALUES (?, 'пусто', 1)\", (name,))",
    "solution": "import sqlite3\n\nname = input()\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE docs (name TEXT PRIMARY KEY, text TEXT, version INTEGER)\")\ndb.execute(\"INSERT INTO docs VALUES (?, 'пусто', 1)\", (name,))\n\ndef load():\n    return db.execute(\"SELECT text, version FROM docs WHERE name = ?\", (name,)).fetchone()\n\ndef save(text, seen):\n    query = \"UPDATE docs SET text = ?, version = version + 1 WHERE name = ? AND version = ?\"\n    return db.execute(query, (text, name, seen)).rowcount == 1\n\nseen = {}\nfor _ in range(int(input())):\n    command, who, *rest = input().split()\n    if command == \"read\":\n        text, seen[who] = load()\n        print(f\"{who} видит: {text} ({seen[who]})\")\n    elif save(rest[0], seen[who]):\n        seen[who] += 1\n        print(\"сохранено: версия\", seen[who])\n    else:\n        print(\"конфликт: в базе версия\", load()[1])",
    "method": "Проверка и запись выполняются одним UPDATE: между ними никто не успеет вклиниться. Если сначала прочитать версию, а потом отдельно записать, останется щель для чужого изменения. После конфликта человек перечитывает документ, и его следующее сохранение проходит.",
    "tests": [
     {
      "input": "план\n6\nread Аня\nread Олег\nsave Аня отдых\nsave Олег работа\nread Олег\nsave Олег работа",
      "expected": "Аня видит: пусто (1)\nОлег видит: пусто (1)\nсохранено: версия 2\nконфликт: в базе версия 2\nОлег видит: отдых (2)\nсохранено: версия 3"
     },
     {
      "input": "x\n3\nread A\nsave A один\nsave A два",
      "expected": "A видит: пусто (1)\nсохранено: версия 2\nсохранено: версия 3"
     },
     {
      "input": "doc\n1\nread B",
      "expected": "B видит: пусто (1)"
     }
    ]
   },
   {
    "q": "Соберите модель склада. Партия («Batch») — сущность с номером, товаром, количеством и днём прихода. Строка заказа («OrderLine») — объект-значение. Доменный сервис «allocate» выбирает для строки подходящую партию: тот же товар и достаточный остаток, среди них — с самым ранним днём прихода, при равенстве — с меньшим номером. Одна и та же строка, пришедшая повторно, не резервируется второй раз, а возвращает прежнюю партию.\n\nВходные данные:\nВ первой строке — целое число партий n (от 1 до 30). В каждой из следующих n строк: номер партии (целое), товар, количество (от 1 до 1000) и день прихода (целое от 0 до 365). Затем строка с целым числом строк заказа m (от 1 до 50) и m строк: номер заказа, товар и количество (от 1 до 1000). Строки одинаковы, если совпали все три поля.\n\nВыходные данные:\nДля каждой строки заказа — «партия N» или «нет в наличии». В последней строке — остатки партий в порядке ввода через пробел.",
    "lang": "python",
    "starter": "from dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass OrderLine:\n    order: str\n    sku: str\n    qty: int\n\nclass Batch:\n    def __init__(self, id, sku, qty, day):\n        self.id = id\n        self.sku = sku\n        self.day = day\n        self._qty = qty\n        self._lines = set()",
    "solution": "from dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass OrderLine:\n    order: str\n    sku: str\n    qty: int\n\nclass Batch:\n    def __init__(self, id, sku, qty, day):\n        self.id = id\n        self.sku = sku\n        self.day = day\n        self._qty = qty\n        self._lines = set()\n\n    @property\n    def available(self):\n        return self._qty - sum(line.qty for line in self._lines)\n\n    def has(self, line):\n        return line in self._lines\n\n    def can_take(self, line):\n        return self.sku == line.sku and self.available >= line.qty\n\n    def take(self, line):\n        if not self.can_take(line):\n            raise ValueError(\"партия не подходит\")\n        self._lines.add(line)\n\ndef allocate(line, batches):\n    for batch in batches:\n        if batch.has(line):\n            return batch\n    suitable = [batch for batch in batches if batch.can_take(line)]\n    if not suitable:\n        return None\n    best = min(suitable, key=lambda batch: (batch.day, batch.id))\n    best.take(line)\n    return best\n\nbatches = []\nfor _ in range(int(input())):\n    id, sku, qty, day = input().split()\n    batches.append(Batch(int(id), sku, int(qty), int(day)))\nfor _ in range(int(input())):\n    order, sku, qty = input().split()\n    batch = allocate(OrderLine(order, sku, int(qty)), batches)\n    print(f\"партия {batch.id}\" if batch else \"нет в наличии\")\nprint(*(batch.available for batch in batches))",
    "method": "Партия сама охраняет остаток, а выбор между партиями не принадлежит ни одной из них, поэтому он вынесен в доменный сервис. Строка заказа — значение, и множество узнаёт повтор по равенству полей. Остаток вычисляется из резервов, так он не может с ними разойтись.",
    "tests": [
     {
      "input": "2\n1 чай 10 5\n2 чай 20 0\n3\nz1 чай 15\nz2 чай 8\nz1 чай 15",
      "expected": "партия 2\nпартия 1\nпартия 2\n2 5"
     },
     {
      "input": "1\n7 мёд 3 1\n3\na мёд 4\nb чай 1\nc мёд 3",
      "expected": "нет в наличии\nнет в наличии\nпартия 7\n0"
     },
     {
      "input": "2\n9 x 5 3\n4 x 5 3\n2\na x 1\na x 2",
      "expected": "партия 4\nпартия 4\n5 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое единый язык в DDD?",
    "o": [
     "Общий словарь команды и знатоков дела, который виден и в коде",
     "Один язык программирования для всех сервисов",
     "Правило писать комментарии только на английском",
     "Набор стандартных имён для таблиц базы"
    ],
    "a": 0,
    "e": "Одни и те же слова звучат в разговоре, требованиях и именах классов, поэтому ничего не теряется в переводе."
   },
   {
    "q": "По какому признаку узнают сущность?",
    "o": [
     "По идентификатору, даже если свойства изменились",
     "По полному совпадению всех её полей",
     "По месту в списке или таблице",
     "По времени создания объекта"
    ],
    "a": 0,
    "e": "Клиент, сменивший фамилию, остаётся тем же клиентом."
   },
   {
    "q": "Почему объекты-значения делают неизменяемыми?",
    "o": [
     "Python запрещает менять классы данных",
     "Неизменяемые объекты нельзя сравнивать",
     "Так они получают собственный идентификатор",
     "Их безопасно использовать сразу в нескольких местах"
    ],
    "a": 3,
    "e": "Если сумму «изменить», создаётся новый объект, и другие владельцы старого не пострадают."
   },
   {
    "q": "Что такое корень агрегата?",
    "o": [
     "Первая таблица, созданная в базе данных",
     "Класс, от которого наследуются все сущности",
     "Единственный объект, через который меняют всю группу",
     "Самый большой объект в программе"
    ],
    "a": 2,
    "e": "Корень проверяет инварианты, поэтому обойти правила изнутри группы нельзя."
   },
   {
    "q": "Как агрегат «Заказ» должен ссылаться на клиента?",
    "o": [
     "Хранить полную копию клиента со всеми заказами",
     "Хранить идентификатор клиента",
     "Наследоваться от класса клиента",
     "Держать открытое соединение с базой клиентов"
    ],
    "a": 1,
    "e": "Ссылка по номеру не даёт случайно изменить другой агрегат и не тянет за собой лишние данные."
   },
   {
    "q": "Сколько агрегатов обычно меняет одна транзакция?",
    "o": [
     "Один",
     "Все, что есть в контексте",
     "Не меньше двух",
     "Столько, сколько таблиц в базе"
    ],
    "a": 0,
    "e": "Остальные агрегаты обновляют следом, часто по событию."
   },
   {
    "q": "Что такое ограниченный контекст?",
    "o": [
     "Граница, внутри которой слова и модель имеют один смысл",
     "Ограничение на размер класса в строках",
     "Область видимости переменной в функции",
     "Предел числа запросов к сервису"
    ],
    "a": 0,
    "e": "Товар в каталоге и товар на складе — разные модели из разных контекстов."
   },
   {
    "q": "Зачем нужен предохранительный слой (ACL)?",
    "o": [
     "Переводить чужую модель на язык своего контекста",
     "Ускорять запросы с помощью памяти",
     "Проверять пароли пользователей при входе",
     "Хранить резервную копию базы данных"
    ],
    "a": 0,
    "e": "Чужие коды и названия останавливаются на границе и не расползаются по программе."
   },
   {
    "q": "Два менеджера сохраняют один заказ. Что делает оптимистичная блокировка?",
    "o": [
     "Закрывает заказ для чтения на целый день",
     "Объединяет оба изменения случайным образом",
     "Сохраняет оба варианта как разные заказы",
     "Отклоняет запись, если версия уже изменилась"
    ],
    "a": 3,
    "e": "Версия при записи должна совпасть с прочитанной, иначе человек получает конфликт и перечитывает данные."
   },
   {
    "q": "Какое правило подходит для доменного сервиса?",
    "o": [
     "Выбрать склад, с которого выгоднее отправить заказ",
     "Превратить JSON запроса в аргументы",
     "Открыть транзакцию и вызвать commit",
     "Отправить ответ с кодом 404"
    ],
    "a": 0,
    "e": "Решение затрагивает несколько складов и не принадлежит одному объекту. Остальное — работа границы и сервиса приложения."
   }
  ]
 }
]);
