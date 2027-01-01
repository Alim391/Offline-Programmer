addLessons("architecture", [
 {
  "id": "ar-3-4",
  "body": "## Когда один шаг тянет за собой десять\nПокупатель оплатил заказ. Нужно списать товар, отправить письмо, начислить бонусы, обновить отчёт. Если сервис заказов вызывает всех сам, он знает о складе, почте, бонусах и отчётах. Добавили пятое действие — снова меняем заказы. Упала почта — не прошла оплата.\n\nМожно иначе: заказ объявляет «меня оплатили», а кому это важно, тот реагирует. Так работает радио: ведущий говорит один раз и не ведёт список слушателей.\n\n## Событийная архитектура\n**Event-Driven Architecture** (EDA, событийная архитектура) — стиль, в котором части системы общаются через события.\n\n**Событие** — запись о том, что **уже произошло**. Его называют в прошедшем времени: `OrderPaid`, `GuestArrived`. Событие нельзя отклонить или изменить, ведь прошлое уже случилось.\n\nРядом живут ещё два вида сообщений, их важно не путать:\n- **команда** — просьба что-то сделать: `PayOrder`. У неё один исполнитель, и он может отказать;\n- **запрос** (query) — вопрос о данных: `GetOrder`. Он ничего не меняет.\n\nТот, кто сообщает о событии, — **издатель** (producer), кто реагирует — **подписчик** (consumer). Издатель подписчиков не знает. Внутри одного процесса хватит маленькой **шины событий**; это знакомый вам Observer, только с общим посредником:\n```python\nfrom collections import defaultdict\nfrom dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass OrderPaid:                            # событие: факт, он неизменяем\n    order_id: int\n    kopecks: int\n\nclass EventBus:\n    def __init__(self):\n        self.handlers = defaultdict(list)\n\n    def subscribe(self, event_type, handler):\n        self.handlers[event_type].append(handler)\n\n    def publish(self, event):\n        for handler in self.handlers[type(event)]:\n            try:\n                handler(event)\n            except Exception as error:      # сбой одного не мешает остальным\n                print(\"сбой обработчика:\", error)\n\ndef send_mail(event):\n    raise ConnectionError(\"почта недоступна\")\n\nbonuses = {}\ndef add_bonus(event):\n    bonuses[event.order_id] = event.kopecks // 100\n\nbus = EventBus()\nbus.subscribe(OrderPaid, send_mail)\nbus.subscribe(OrderPaid, add_bonus)\nbus.publish(OrderPaid(7, 50000))            # сбой обработчика: почта недоступна\nprint(bonuses)                              # {7: 500}\n```\nЧтобы добавить отчёт, достаточно новой подписки. Код оплаты не меняется.\n\nМежду разными приложениями события переносит **брокер сообщений** — отдельная программа, например RabbitMQ или Kafka. О них будут следующие уроки, а здесь нас интересует сама идея.\n\n### Что положить в событие\nМинимум: уникальный номер события, тип, время, номер объекта и данные о случившемся. Если положить только номер заказа, подписчику придётся спрашивать подробности по сети. Если положить всё, событие станет тяжёлым и раскроет лишнее. Обычно кладут то, что изменилось, и то, что почти всегда нужно подписчикам.\n\n### Цена событий\n- **Согласованность со временем** (eventual consistency): письмо и отчёт обновятся чуть позже. Страница может мгновение показывать старые данные.\n- **Повторы**: при сбое доставку повторяют, и одно событие может прийти дважды.\n- **Порядок**: события разных заказов могут обгонять друг друга.\n- **Цепочку труднее проследить**: в коде нет строки, где виден весь процесс. Помогает сквозной номер в журналах.\n\nОт повторов защищает **идемпотентный** обработчик: второй приход ничего не меняет. Простейший способ — помнить номера обработанных событий:\n```python\ndone, points = set(), 0\n\ndef on_paid(event_id, amount):\n    global points\n    if event_id in done:\n        return                              # уже видели\n    points += amount\n    done.add(event_id)\n\nfor event_id, amount in [(\"e1\", 50), (\"e2\", 30), (\"e1\", 50)]:\n    on_paid(event_id, amount)\nprint(points)                               # 80, а не 130\n```\nВ рабочей программе номер события и результат записывают в базу **одной транзакцией**.\n\n## Outbox: событие не потеряется\nСервис сохранил заказ и должен отправить событие брокеру. Это две разные системы, и общей транзакции у них нет:\n- сначала `commit`, потом отправка — программа упала между ними, событие потеряно;\n- сначала отправка, потом `commit` — база отказала, и все узнали о заказе, которого нет.\n\nЭту ловушку называют проблемой двойной записи. Приём **Outbox** («исходящие») решает её так: событие записывают **в таблицу той же базы, в той же транзакции**, что и заказ. Отдельный процесс-ретранслятор читает таблицу, отправляет события и помечает отправленные.\n```python\nimport json\nimport sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE orders (id INTEGER PRIMARY KEY, total INTEGER)\")\ndb.execute(\"CREATE TABLE outbox (id INTEGER PRIMARY KEY, body TEXT, sent INTEGER DEFAULT 0)\")\n\ndef create_order(total):\n    with db:                                # commit при успехе, rollback при ошибке\n        order_id = db.execute(\"INSERT INTO orders (total) VALUES (?)\", (total,)).lastrowid\n        body = json.dumps({\"type\": \"OrderCreated\", \"order\": order_id})\n        db.execute(\"INSERT INTO outbox (body) VALUES (?)\", (body,))\n\ndef relay(send):                            # его запускают снова и снова\n    for id, body in db.execute(\"SELECT id, body FROM outbox WHERE sent = 0 ORDER BY id\").fetchall():\n        send(body)\n        with db:\n            db.execute(\"UPDATE outbox SET sent = 1 WHERE id = ?\", (id,))\n\ndef broken(body):\n    raise ConnectionError\n\ncreate_order(900)\ntry:\n    relay(broken)\nexcept ConnectionError:\n    print(\"брокер молчит, событие ждёт\")    # брокер молчит, событие ждёт\nrelay(print)                                # {\"type\": \"OrderCreated\", \"order\": 1}\nrelay(print)                                # ничего: всё отправлено\n```\nЕсли процесс упадёт после `send`, но до пометки, событие уйдёт второй раз. Значит, Outbox даёт доставку **хотя бы один раз** (at least once), и подписчики обязаны быть идемпотентными.\n\n## CQRS: писать и читать по-разному\nДля записи заказа нужны правила и проверки. Для страницы «мои заказы» нужна готовая строка: номер, имя клиента, сумма, статус. Одна модель обслуживает оба случая плохо: запись обрастает полями для показа, а чтение собирает десять таблиц.\n\n**CQRS** (Command Query Responsibility Segregation) — разделение ответственности команд и запросов:\n- **модель записи** принимает команды, проверяет правила, сохраняет;\n- **модель чтения** (read model) хранит данные в виде, удобном для показа, и правил не содержит.\n\n```python\norders = {}                                 # модель записи\ncustomer_page = {}                          # модель чтения: готово к показу\n\ndef pay(order_id, customer, total):         # команда\n    if order_id in orders:\n        raise ValueError(\"уже оплачен\")\n    orders[order_id] = (customer, total)\n    update_page(customer, total)            # здесь могла быть отправка события\n\ndef update_page(customer, total):\n    page = customer_page.setdefault(customer, {\"count\": 0, \"sum\": 0})\n    page[\"count\"] += 1\n    page[\"sum\"] += total\n\ndef get_page(customer):                     # запрос: ничего не меняет\n    return customer_page.get(customer, {\"count\": 0, \"sum\": 0})\n\npay(1, \"Анна\", 500)\npay(2, \"Анна\", 300)\nprint(get_page(\"Анна\"))                     # {'count': 2, 'sum': 800}\n```\nCQRS имеет разные степени. Самая простая — отдельные функции для чтения и записи при одной базе. Самая сложная — разные базы, которые обновляются событиями. Во втором случае чтение **отстаёт**, и интерфейс должен это учитывать: например, показать «заказ обрабатывается».\n\n> CQRS не требует ни двух баз, ни Event Sourcing. Начните с отдельного запроса, который возвращает DTO для страницы.\n\n## Event Sourcing: хранить историю, а не итог\nОбычная таблица хранит последнее состояние: «баланс 700». Как он получился, неизвестно. Банковская выписка устроена иначе: в ней все операции, а баланс вычисляется.\n\n**Event Sourcing** (хранение событиями) — способ, при котором источник истины — журнал событий. Текущее состояние получают, применив их по порядку. В журнал только **добавляют**: ошибку исправляют новым событием, а не стиранием.\n\nОбъект делят на две части: **решение** проверяет правило и создаёт событие, **применение** меняет состояние без проверок.\n```python\nclass Account:\n    def __init__(self, history=()):\n        self.balance = 0\n        for event in history:\n            self.apply(event)               # восстановление из журнала\n\n    def apply(self, event):                 # применение: факт уже случился\n        kind, amount = event\n        self.balance += amount if kind == \"Deposited\" else -amount\n\n    def withdraw(self, amount):             # решение: здесь правила\n        if amount > self.balance:\n            raise ValueError(\"мало денег\")\n        event = (\"Withdrawn\", amount)\n        self.apply(event)\n        return event\n\njournal = [(\"Deposited\", 1000), (\"Withdrawn\", 300)]\naccount = Account(journal)\nprint(account.balance)                      # 700\njournal.append(account.withdraw(200))\nprint(journal[-1], Account(journal).balance)    # ('Withdrawn', 200) 500\nprint(Account(journal[:2]).balance)         # 700: состояние в прошлом\n```\nЧто это даёт: полная история для проверки, состояние на любой момент, новые отчёты по старым данным.\n\nЧем платят:\n- **Долгое восстановление** при тысячах событий. Помогает **снимок** (snapshot): сохраняют состояние на событии №1000 и применяют только следующие.\n- **Старые форматы**: события хранятся вечно, поэтому читать придётся и прошлогодний вид. Старую запись при чтении переводят в новую (upcasting).\n- **Одновременная запись**: событие добавляют с ожидаемым номером версии. Если такой номер уже есть, кто-то успел раньше.\n- **Удаление личных данных**: журнал не стирают, поэтому имена и адреса лучше хранить отдельно, а в событии держать номер.\n- **Поиск**: вопрос «у кого баланс больше 500» по журналу не задать. Нужны проекции.\n\nНе путайте: в событийной архитектуре события — способ **общения**, в Event Sourcing — способ **хранения**. Одно возможно без другого.\n\n## Проекции: удобный вид из событий\n**Проекция** — код, который читает события и строит из них модель чтения. Из одного журнала можно получить много проекций: список счетов, выручку по дням, самых активных клиентов.\n```python\njournal = [\n    (1, \"Deposited\", \"anna\", 1000),\n    (2, \"Deposited\", \"oleg\", 200),\n    (3, \"Withdrawn\", \"anna\", 300),\n]\n\nclass Balances:\n    def __init__(self):\n        self.position = 0                   # номер последнего учтённого события\n        self.rows = {}\n\n    def catch_up(self, journal):\n        for number, kind, name, amount in journal:\n            if number <= self.position:\n                continue                    # уже учтено\n            sign = 1 if kind == \"Deposited\" else -1\n            self.rows[name] = self.rows.get(name, 0) + sign * amount\n            self.position = number\n\nview = Balances()\nview.catch_up(journal)\nview.catch_up(journal)                      # повтор безопасен\nprint(view.rows, view.position)             # {'anna': 700, 'oleg': 200} 3\n```\nПозиция позволяет продолжить с места остановки и не учесть событие дважды. Если в проекции нашли ошибку, её исправляют, таблицу очищают и **перестраивают** с нулевой позиции: журнал цел, поэтому данные не потеряны.\n\nПри перестройке не должно быть внешних действий. Если обработчик шлёт письма, клиенты получат их за весь прошлый год. Письма отправляет отдельный подписчик.\n\n## Когда это нужно\nСобытия внутри одного приложения полезны почти всегда, когда у действия есть побочные последствия. Outbox нужен, как только событие уходит в другую систему и терять его нельзя. CQRS — когда чтение и запись сильно различаются. Event Sourcing — когда сама история важна: деньги, учёт, склад. Применяйте его к отдельной части, а не ко всей системе.\n\n## Частые ошибки\n- Называть событием команду: `SendEmail` — это просьба, событие — `OrderPaid`.\n- Отправлять событие до `commit` или совсем отдельно от него.\n- Рассчитывать, что событие придёт ровно один раз и по порядку.\n- Проверять правила в `apply`: старая история перестанет читаться после смены правил.\n- Исправлять или удалять записи журнала.\n\n## Итоги\n- Событие — неизменяемый факт в прошлом; команда просит, запрос спрашивает.\n- Издатель не знает подписчиков; платой становятся задержка, повторы и порядок.\n- Outbox сохраняет событие в одной транзакции с данными; доставка — хотя бы один раз.\n- CQRS разделяет модели записи и чтения.\n- Event Sourcing хранит журнал, состояние вычисляется; проекции строят из него удобный вид.",
  "tasks": [
   {
    "q": "Определите вид каждого сообщения: событие, команда или запрос.\nА: OrderShipped — заказ передан в доставку.\nБ: CancelOrder — отменить заказ номер 7.\nВ: GetDeliveryStatus — где сейчас посылка?\nГ: PaymentDeclined — банк отклонил платёж.\n\nЧто нужно написать:\nЧетыре строки в порядке А, Б, В, Г. В каждой строке — только одно слово: событие, команда или запрос.",
    "lang": "text",
    "starter": "А\nБ\nВ\nГ",
    "solution": "событие\nкоманда\nзапрос\nсобытие",
    "method": "Смотрите на смысл и форму глагола. «Случилось» — событие, даже если случилось неприятное: отказ банка тоже факт. «Сделай» — команда, её могут отклонить. «Скажи» — запрос, он ничего не меняет.",
    "tests": [
     {
      "check": "lines.length === 4 && [0, 3].every((i) => /(^|[^а-яё])событие$/i.test(lines[i].trim()))",
      "label": "А и Г определены верно"
     },
     {
      "check": "lines.length === 4 && /(^|[^а-яё])команда$/i.test(lines[1].trim())",
      "label": "Б определён верно"
     },
     {
      "check": "lines.length === 4 && /(^|[^а-яё])запрос$/i.test(lines[2].trim())",
      "label": "В определён верно"
     }
    ]
   },
   {
    "q": "Напишите шину событий. Подписчик указывает имя события и своё имя, а подписка на «*» получает все события. Подписчики вызываются в порядке подписки, общем для обычных подписок и «*». Подписчик, чьё имя начинается с «bad», всегда выбрасывает исключение, но остальные должны получить событие.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 100). В каждой из следующих n строк: «sub событие подписчик» или «pub событие».\n\nВыходные данные:\nНа каждый pub — одна строка: «событие: » и для каждого подписчика «имя», либо «имя(сбой)», через пробел. Если подписчиков нет, напечатайте «событие: никто не слушает».",
    "lang": "python",
    "starter": "",
    "solution": "class EventBus:\n    def __init__(self):\n        self.subscriptions = []\n\n    def subscribe(self, event, name, handler):\n        self.subscriptions.append((event, name, handler))\n\n    def publish(self, event):\n        report = []\n        for wanted, name, handler in self.subscriptions:\n            if wanted not in (event, \"*\"):\n                continue\n            try:\n                handler(event)\n                report.append(name)\n            except Exception:\n                report.append(f\"{name}(сбой)\")\n        return report\n\ndef make_handler(name):\n    def handler(event):\n        if name.startswith(\"bad\"):\n            raise RuntimeError(name)\n    return handler\n\nbus = EventBus()\nfor _ in range(int(input())):\n    command, event, *name = input().split()\n    if command == \"sub\":\n        bus.subscribe(event, name[0], make_handler(name[0]))\n    else:\n        print(f\"{event}:\", \" \".join(bus.publish(event)) or \"никто не слушает\")",
    "method": "Издатель называет только событие, а список подписчиков хранит шина. Блок try стоит внутри цикла: если обернуть весь цикл, сбой первого подписчика лишит события остальных. Один общий список сохраняет порядок подписки.",
    "tests": [
     {
      "input": "5\nsub paid mail\nsub * log\nsub paid bad_bonus\nsub paid stock\npub paid",
      "expected": "paid: mail log bad_bonus(сбой) stock"
     },
     {
      "input": "3\npub paid\nsub created a\npub paid",
      "expected": "paid: никто не слушает\npaid: никто не слушает"
     },
     {
      "input": "3\nsub * bad\npub x\npub y",
      "expected": "x: bad(сбой)\ny: bad(сбой)"
     }
    ]
   },
   {
    "q": "Восстановите состояние счёта на нужный момент. Журнал содержит события «Opened» (счёт открыт, сумма 0), «Deposited», «Withdrawn» и «Blocked». Ответьте, каким был счёт после первых v событий.\n\nВходные данные:\nВ первой строке — целое число событий n (от 1 до 100). В каждой из следующих n строк — событие: «Opened», «Deposited сумма», «Withdrawn сумма» или «Blocked» (суммы — целые от 1 до 100000). Первым всегда идёт Opened. В последней строке — версии через пробел (от 1 до 20 целых чисел от 0 до n).\n\nВыходные данные:\nДля каждой версии — строка «v: баланс сумма», а если счёт к этому моменту заблокирован — «v: баланс сумма, заблокирован». Для версии 0 — «0: счёта нет».",
    "lang": "python",
    "starter": "",
    "solution": "def restore(events):\n    state = None\n    for kind, *amount in events:\n        if kind == \"Opened\":\n            state = {\"balance\": 0, \"blocked\": False}\n        elif kind == \"Deposited\":\n            state[\"balance\"] += int(amount[0])\n        elif kind == \"Withdrawn\":\n            state[\"balance\"] -= int(amount[0])\n        elif kind == \"Blocked\":\n            state[\"blocked\"] = True\n    return state\n\njournal = [input().split() for _ in range(int(input()))]\nfor version in map(int, input().split()):\n    state = restore(journal[:version])\n    if state is None:\n        print(f\"{version}: счёта нет\")\n    else:\n        print(f\"{version}: баланс {state['balance']}\" + (\", заблокирован\" if state[\"blocked\"] else \"\"))",
    "method": "Обычная таблица с одним числом не смогла бы ответить о прошлом, а журнал может: берём первые v событий и применяем их заново. В restore нет проверок правил, потому что всё это уже случилось.",
    "tests": [
     {
      "input": "5\nOpened\nDeposited 1000\nWithdrawn 300\nBlocked\nDeposited 50\n3 5 0",
      "expected": "3: баланс 700\n5: баланс 750, заблокирован\n0: счёта нет"
     },
     {
      "input": "1\nOpened\n1",
      "expected": "1: баланс 0"
     },
     {
      "input": "3\nOpened\nDeposited 5\nWithdrawn 5\n2 3",
      "expected": "2: баланс 5\n3: баланс 0"
     }
    ]
   },
   {
    "q": "Сделайте подписчика устойчивым к повторам и нарушенному порядку. Каждое событие сообщает новую цену товара и номер версии этого товара. Повтор номера события нужно пропустить, а событие с версией не больше уже применённой — считать устаревшим.\n\nВходные данные:\nВ первой строке — целое число событий n (от 1 до 100). В каждой из следующих n строк через пробел: номер события (слово), товар, версия (целое от 1 до 1000) и цена (целое от 1 до 100000).\n\nВыходные данные:\nДля каждого события — «применено», «повтор» или «устарело» (повтор проверяется первым). Затем для каждого товара по алфавиту — строка «товар: цена».",
    "lang": "python",
    "starter": "",
    "solution": "seen = set()\nproducts = {}\nfor _ in range(int(input())):\n    event_id, sku, version, price = input().split()\n    version = int(version)\n    if event_id in seen:\n        print(\"повтор\")\n        continue\n    seen.add(event_id)\n    if sku in products and version <= products[sku][0]:\n        print(\"устарело\")\n        continue\n    products[sku] = (version, price)\n    print(\"применено\")\nfor sku in sorted(products):\n    print(f\"{sku}: {products[sku][1]}\")",
    "method": "Это две разные беды. Номер события ловит повторную доставку того же сообщения. Версия ловит опоздавшее сообщение: оно новое, но описывает прошлое. Версии сравнивают внутри одного товара, разные товары друг от друга не зависят.",
    "tests": [
     {
      "input": "4\ne1 чай 1 100\ne3 чай 3 130\ne1 чай 1 100\ne2 чай 2 120",
      "expected": "применено\nприменено\nповтор\nустарело\nчай: 130"
     },
     {
      "input": "2\na мёд 5 10\nb воск 1 20",
      "expected": "применено\nприменено\nвоск: 20\nмёд: 10"
     },
     {
      "input": "3\nq x 1 7\nq x 2 9\nr x 1 8",
      "expected": "применено\nповтор\nустарело\nx: 7"
     }
    ]
   },
   {
    "q": "Постройте проекцию «продажи по дням» из журнала. Событие OrderPaid увеличивает выручку и число заказов своего дня. Событие OrderRefunded возвращает деньги: выручка уменьшается в день возврата, а число заказов не меняется. Остальные события пропустите.\n\nВходные данные:\nВ первой строке — целое число событий n (от 1 до 100). В каждой из следующих n строк — объект JSON с полями type, day (строка вида ГГГГ-ММ-ДД) и, у оплат и возвратов, total (целое число от 1 до 1000000).\n\nВыходные данные:\nДля каждого дня, в который были оплаты или возвраты, по возрастанию даты — строка «день: заказов k, выручка s». Если таких дней нет, выведите «нет данных».",
    "lang": "python",
    "starter": "import json\n\nevents = [json.loads(input()) for _ in range(int(input()))]",
    "solution": "import json\n\nevents = [json.loads(input()) for _ in range(int(input()))]\n\nclass DailySales:\n    def __init__(self):\n        self.rows = {}\n\n    def row(self, day):\n        return self.rows.setdefault(day, {\"count\": 0, \"sum\": 0})\n\n    def on_OrderPaid(self, event):\n        row = self.row(event[\"day\"])\n        row[\"count\"] += 1\n        row[\"sum\"] += event[\"total\"]\n\n    def on_OrderRefunded(self, event):\n        self.row(event[\"day\"])[\"sum\"] -= event[\"total\"]\n\n    def handle(self, event):\n        handler = getattr(self, \"on_\" + event[\"type\"], None)\n        if handler:\n            handler(event)\n\nview = DailySales()\nfor event in events:\n    view.handle(event)\nfor day in sorted(view.rows):\n    row = view.rows[day]\n    print(f\"{day}: заказов {row['count']}, выручка {row['sum']}\")\nif not view.rows:\n    print(\"нет данных\")",
    "method": "Проекция берёт только нужные ей события и спокойно пропускает незнакомые: в журнал со временем добавят новые типы. Возврат записан отдельным событием, история оплаты при этом не стирается. Даты в виде ГГГГ-ММ-ДД правильно сортируются как строки.",
    "tests": [
     {
      "input": "4\n{\"type\": \"OrderPaid\", \"day\": \"2025-03-02\", \"total\": 500}\n{\"type\": \"OrderPaid\", \"day\": \"2025-03-01\", \"total\": 200}\n{\"type\": \"OrderShipped\", \"day\": \"2025-03-05\"}\n{\"type\": \"OrderPaid\", \"day\": \"2025-03-02\", \"total\": 100}",
      "expected": "2025-03-01: заказов 1, выручка 200\n2025-03-02: заказов 2, выручка 600"
     },
     {
      "input": "2\n{\"type\": \"OrderPaid\", \"day\": \"2025-01-31\", \"total\": 900}\n{\"type\": \"OrderRefunded\", \"day\": \"2025-02-01\", \"total\": 900}",
      "expected": "2025-01-31: заказов 1, выручка 900\n2025-02-01: заказов 0, выручка -900"
     },
     {
      "input": "1\n{\"type\": \"CartOpened\", \"day\": \"2025-01-01\"}",
      "expected": "нет данных"
     }
    ]
   },
   {
    "q": "Покажите отставание модели чтения в CQRS. Команда «put товар количество» меняет модель записи и кладёт событие в очередь. Запрос «get товар» читает только модель чтения. Команда «sync k» применяет к модели чтения до k самых старых событий из очереди.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 100). В каждой из следующих n строк — одна из команд: «put товар количество» (целое от -1000 до 1000, оно прибавляется к остатку), «get товар», «sync k» (целое от 1 до 100). Если put сделал бы остаток отрицательным, команда отклоняется.\n\nВыходные данные:\nДля put — «принято» или «отказ: останется x», где x — отрицательный остаток, который получился бы. Для get — «товар: количество, отстаёт на j», где j — число событий этого товара в очереди (неизвестный товар имеет количество 0). Для sync ничего не печатайте.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import deque\n\nwrite, read, queue = {}, {}, deque()\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"put\":\n        sku, delta = args[0], int(args[1])\n        left = write.get(sku, 0) + delta\n        if left < 0:\n            print(\"отказ: останется\", left)\n            continue\n        write[sku] = left\n        queue.append((sku, delta))\n        print(\"принято\")\n    elif command == \"get\":\n        sku = args[0]\n        lag = sum(name == sku for name, _ in queue)\n        print(f\"{sku}: {read.get(sku, 0)}, отстаёт на {lag}\")\n    else:\n        for _ in range(min(int(args[0]), len(queue))):\n            sku, delta = queue.popleft()\n            read[sku] = read.get(sku, 0) + delta",
    "method": "Правило проверяет модель записи: в ней всегда свежие данные. Если проверять остаток по модели чтения, отставание позволит продать лишнее. Модель чтения может показать старое число, и это нормально для страницы, но не для решения.",
    "tests": [
     {
      "input": "6\nput чай 10\nput чай -4\nget чай\nsync 1\nget чай\nput чай -7",
      "expected": "принято\nпринято\nчай: 0, отстаёт на 2\nчай: 10, отстаёт на 1\nотказ: останется -1"
     },
     {
      "input": "4\nput a 1\nput b 2\nsync 50\nget b",
      "expected": "принято\nпринято\nb: 2, отстаёт на 0"
     },
     {
      "input": "1\nget x",
      "expected": "x: 0, отстаёт на 0"
     }
    ]
   },
   {
    "q": "Соберите Outbox. Команда «order сумма» одной транзакцией сохраняет заказ и событие; сумма больше 1000 вызывает ошибку уже после обеих записей, и транзакция должна откатиться. Команда «relay k» запускает ретранслятор, у которого брокер принимает не больше k событий, а на следующем соединение рвётся.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 50). В каждой из следующих n строк: «order сумма» (целое от 1 до 100000) или «relay k» (целое от 0 до 100).\n\nВыходные данные:\nДля order — «заказ N» или «отмена». Для relay — строка «отправлено: » и номера заказов через пробел (или слово «ничего»). Если в таблице остались неотправленные события, добавьте в конец строки « (ждут: j)». После отмены номер достаётся следующему заказу.",
    "lang": "python",
    "starter": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE orders (id INTEGER PRIMARY KEY, total INTEGER)\")\ndb.execute(\"CREATE TABLE outbox (id INTEGER PRIMARY KEY, order_id INTEGER, sent INTEGER DEFAULT 0)\")",
    "solution": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE orders (id INTEGER PRIMARY KEY, total INTEGER)\")\ndb.execute(\"CREATE TABLE outbox (id INTEGER PRIMARY KEY, order_id INTEGER, sent INTEGER DEFAULT 0)\")\n\ndef create_order(total):\n    with db:\n        order_id = db.execute(\"INSERT INTO orders (total) VALUES (?)\", (total,)).lastrowid\n        db.execute(\"INSERT INTO outbox (order_id) VALUES (?)\", (order_id,))\n        if total > 1000:\n            raise ValueError(\"слишком дорого\")\n    return order_id\n\ndef waiting():\n    return db.execute(\"SELECT id, order_id FROM outbox WHERE sent = 0 ORDER BY id\").fetchall()\n\ndef relay(limit):\n    sent = []\n    for id, order_id in waiting():\n        if len(sent) == limit:\n            break\n        sent.append(order_id)\n        with db:\n            db.execute(\"UPDATE outbox SET sent = 1 WHERE id = ?\", (id,))\n    return sent\n\nfor _ in range(int(input())):\n    command, value = input().split()\n    if command == \"order\":\n        try:\n            print(\"заказ\", create_order(int(value)))\n        except ValueError:\n            print(\"отмена\")\n    else:\n        line = \"отправлено: \" + (\" \".join(map(str, relay(int(value)))) or \"ничего\")\n        left = len(waiting())\n        print(line + (f\" (ждут: {left})\" if left else \"\"))",
    "method": "Контекстный менеджер with db ставит границу: при исключении исчезают и заказ, и событие. Каждое событие помечается сразу после отправки, поэтому после обрыва ретранслятор продолжит с нужного места. Сбой между отправкой и пометкой привёл бы к повтору, а не к потере.",
    "tests": [
     {
      "input": "5\norder 500\norder 5000\norder 700\nrelay 1\nrelay 9",
      "expected": "заказ 1\nотмена\nзаказ 2\nотправлено: 1 (ждут: 1)\nотправлено: 2"
     },
     {
      "input": "2\nrelay 5\norder 1001",
      "expected": "отправлено: ничего\nотмена"
     },
     {
      "input": "4\norder 1000\nrelay 0\norder 1\nrelay 2",
      "expected": "заказ 1\nотправлено: ничего (ждут: 1)\nзаказ 2\nотправлено: 1 2"
     }
    ]
   },
   {
    "q": "Ускорьте восстановление снимками. Снимок сохраняется после каждого k-го события (k, 2k, 3k и так далее) и содержит остаток. Для каждой версии найдите ближайший снимок не позже неё и примените только оставшиеся события.\n\nВходные данные:\nВ первой строке — целое k (от 1 до 100). Во второй строке — изменения остатка через пробел (от 1 до 200 целых чисел от -1000 до 1000), события нумеруются с 1. В третьей строке — версии через пробел (от 1 до 20 целых чисел от 0 до числа событий).\n\nВыходные данные:\nДля каждой версии — строка «v: остаток x, снимок s, событий j», где s — номер события снимка (0, если снимка нет), j — сколько событий пришлось применить.",
    "lang": "python",
    "starter": "",
    "solution": "k = int(input())\nevents = list(map(int, input().split()))\n\nsnapshots = {0: 0}\nbalance = 0\nfor number, delta in enumerate(events, start=1):\n    balance += delta\n    if number % k == 0:\n        snapshots[number] = balance\n\nfor version in map(int, input().split()):\n    base = version // k * k\n    state = snapshots[base]\n    for delta in events[base:version]:\n        state += delta\n    print(f\"{version}: остаток {state}, снимок {base}, событий {version - base}\")",
    "method": "Номер ближайшего снимка — наибольшее кратное k, которое не больше версии. Срез events[base:version] содержит как раз события после снимка, потому что событие с номером i лежит по индексу i - 1. Снимок — лишь ускорение: его можно удалить и построить заново из журнала.",
    "tests": [
     {
      "input": "3\n10 -2 5 1 1 1 7\n7 6 2",
      "expected": "7: остаток 23, снимок 6, событий 1\n6: остаток 16, снимок 6, событий 0\n2: остаток 8, снимок 0, событий 2"
     },
     {
      "input": "100\n5 5\n2 0",
      "expected": "2: остаток 10, снимок 0, событий 2\n0: остаток 0, снимок 0, событий 0"
     },
     {
      "input": "1\n4 -4 9\n3",
      "expected": "3: остаток 9, снимок 3, событий 0"
     }
    ]
   },
   {
    "q": "Научите программу читать старые события. Первая версия события CustomerRegistered хранила поле name («Имя Фамилия» или только имя). Вторая хранит first и last. Третья добавила поле country; для старых записей считайте страну равной «RU». Напишите перевод по цепочке: из 1 во 2, из 2 в 3.\n\nВходные данные:\nВ первой строке — целое число событий n (от 1 до 50). В каждой из следующих n строк — объект JSON с полем v (1, 2 или 3) и полями своей версии.\n\nВыходные данные:\nДля каждого события — строка «Фамилия Имя (страна), переводов: k», где k — сколько шагов перевода понадобилось (0, 1 или 2). Если фамилия пустая, печатайте только имя: «Имя (страна), переводов: k».",
    "lang": "python",
    "starter": "import json\n\ndef v1_to_v2(event):\n    first, _, last = event[\"name\"].partition(\" \")\n    return {\"v\": 2, \"first\": first, \"last\": last}",
    "solution": "import json\n\ndef v1_to_v2(event):\n    first, _, last = event[\"name\"].partition(\" \")\n    return {\"v\": 2, \"first\": first, \"last\": last}\n\ndef v2_to_v3(event):\n    return {**event, \"v\": 3, \"country\": \"RU\"}\n\nupcasters = {1: v1_to_v2, 2: v2_to_v3}\n\nfor _ in range(int(input())):\n    event = json.loads(input())\n    steps = 0\n    while event[\"v\"] in upcasters:\n        event = upcasters[event[\"v\"]](event)\n        steps += 1\n    name = f\"{event['last']} {event['first']}\".strip()\n    print(f\"{name} ({event['country']}), переводов: {steps}\")",
    "method": "Каждая функция знает только соседнюю версию, поэтому для четвёртой понадобится одна новая функция, а не переделка всех. Остальной код видит только последний вид события. Сам журнал не меняется: перевод происходит при чтении.",
    "tests": [
     {
      "input": "3\n{\"v\": 1, \"name\": \"Анна Котова\"}\n{\"v\": 2, \"first\": \"Олег\", \"last\": \"Ли\"}\n{\"v\": 3, \"first\": \"Jan\", \"last\": \"Nowak\", \"country\": \"PL\"}",
      "expected": "Котова Анна (RU), переводов: 2\nЛи Олег (RU), переводов: 1\nNowak Jan (PL), переводов: 0"
     },
     {
      "input": "1\n{\"v\": 1, \"name\": \"Кира\"}",
      "expected": "Кира (RU), переводов: 2"
     },
     {
      "input": "1\n{\"v\": 2, \"first\": \"Мия\", \"last\": \"\"}",
      "expected": "Мия (RU), переводов: 1"
     }
    ]
   },
   {
    "q": "Соберите хранилище событий на SQLite для склада. Каждый товар — отдельный поток событий с версиями 1, 2, 3 и так далее. Команда записи называет версию, которую человек видел. Ограничение UNIQUE(sku, version) не даст двоим записать одну версию. Остаток вычисляйте из событий и не допускайте отрицательного.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 60). В каждой из следующих n строк: «add товар версия изменение» (версия — целое от 0, сколько событий товара человек видел, не больше их настоящего числа; изменение — целое от -1000 до 1000) или «show товар».\n\nВыходные данные:\nДля add по порядку проверок: «конфликт», если запись с версией на единицу больше увиденной уже есть; «отказ», если остаток по увиденным событиям стал бы отрицательным; иначе «записано v», где v — новая версия. Для show — «товар: остаток x, версия v». В последней строке — «событий: k», общее число записей.",
    "lang": "python",
    "starter": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE events (sku TEXT, version INTEGER, delta INTEGER, UNIQUE (sku, version))\")",
    "solution": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE events (sku TEXT, version INTEGER, delta INTEGER, UNIQUE (sku, version))\")\n\nclass Conflict(Exception): ...\n\ndef load(sku):\n    rows = db.execute(\"SELECT delta FROM events WHERE sku = ? ORDER BY version\", (sku,))\n    return [delta for (delta,) in rows]\n\ndef append(sku, version, delta):\n    try:\n        with db:\n            db.execute(\"INSERT INTO events VALUES (?, ?, ?)\", (sku, version, delta))\n    except sqlite3.IntegrityError as error:\n        raise Conflict(sku) from error\n\ndef change(sku, seen, delta):\n    history = load(sku)\n    if len(history) > seen:\n        raise Conflict(sku)\n    if sum(history) + delta < 0:\n        raise ValueError(\"отрицательный остаток\")\n    append(sku, seen + 1, delta)\n    return seen + 1\n\nfor _ in range(int(input())):\n    command, sku, *args = input().split()\n    if command == \"show\":\n        history = load(sku)\n        print(f\"{sku}: остаток {sum(history)}, версия {len(history)}\")\n        continue\n    try:\n        print(\"записано\", change(sku, int(args[0]), int(args[1])))\n    except Conflict:\n        print(\"конфликт\")\n    except ValueError:\n        print(\"отказ\")\nprint(\"событий:\", db.execute(\"SELECT COUNT(*) FROM events\").fetchone()[0])",
    "method": "Проверка длины истории даёт понятный ответ сразу, но между чтением и записью мог бы вклиниться другой процесс. Поэтому последнее слово остаётся за ограничением UNIQUE: вторая запись той же версии невозможна. Таблица только растёт, остаток нигде не хранится и всегда выводится из событий.",
    "tests": [
     {
      "input": "6\nadd чай 0 10\nadd чай 1 -4\nadd чай 1 -5\nshow чай\nadd чай 2 -7\nadd чай 2 -6",
      "expected": "записано 1\nзаписано 2\nконфликт\nчай: остаток 6, версия 2\nотказ\nзаписано 3\nсобытий: 3"
     },
     {
      "input": "2\nshow мёд\nadd мёд 0 -1",
      "expected": "мёд: остаток 0, версия 0\nотказ\nсобытий: 0"
     },
     {
      "input": "3\nadd a 0 1\nadd b 0 2\nadd a 0 5",
      "expected": "записано 1\nзаписано 1\nконфликт\nсобытий: 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какое имя подходит событию?",
    "o": [
     "PayOrder",
     "GetOrder",
     "OrderPaid",
     "OrderService"
    ],
    "a": 2,
    "e": "Событие сообщает о случившемся, поэтому стоит в прошедшем времени. PayOrder — команда, GetOrder — запрос."
   },
   {
    "q": "Что знает издатель события о подписчиках?",
    "o": [
     "Ничего: он только сообщает о факте",
     "Их адреса и порядок вызова",
     "Результат работы каждого из них",
     "Время, за которое они ответят"
    ],
    "a": 0,
    "e": "Поэтому нового подписчика добавляют без изменения издателя."
   },
   {
    "q": "Какую проблему решает Outbox?",
    "o": [
     "Медленный поиск по большой таблице",
     "Потерю события между записью в базу и отправкой",
     "Долгий запуск программы на сервере",
     "Слишком большой размер одного события"
    ],
    "a": 1,
    "e": "Событие сохраняется в одной транзакции с данными, а отправляется отдельным процессом."
   },
   {
    "q": "Почему подписчик должен быть идемпотентным?",
    "o": [
     "События всегда приходят без данных",
     "Издатель ждёт ответа от подписчика",
     "Одно событие может прийти больше одного раза",
     "Иначе событие нельзя превратить в JSON"
    ],
    "a": 2,
    "e": "Доставка «хотя бы один раз» допускает повторы, и второй приход не должен ничего менять."
   },
   {
    "q": "Что разделяет CQRS?",
    "o": [
     "Сервер и браузер пользователя",
     "Таблицы старых и новых заказов",
     "Модель для изменения данных и модель для чтения",
     "Код на Python и код на SQL"
    ],
    "a": 2,
    "e": "Командам нужны правила, запросам — готовый для показа вид."
   },
   {
    "q": "Обязательны ли для CQRS две разные базы?",
    "o": [
     "Да, без второй базы он невозможен",
     "Да, причём обе должны быть SQLite",
     "Нет, достаточно разных моделей или функций",
     "Нет, но обязателен Event Sourcing"
    ],
    "a": 2,
    "e": "Простая степень CQRS — отдельные запросы для чтения в той же базе."
   },
   {
    "q": "Что служит источником истины в Event Sourcing?",
    "o": [
     "Таблица с последним состоянием",
     "Журнал событий",
     "Модель чтения",
     "Последний снимок"
    ],
    "a": 1,
    "e": "Состояние, снимки и проекции можно построить заново, а журнал — нет."
   },
   {
    "q": "Как исправляют ошибочную запись в журнале событий?",
    "o": [
     "Меняют сумму в старой записи",
     "Добавляют новое событие, которое её компенсирует",
     "Удаляют запись и сдвигают версии",
     "Очищают журнал и начинают заново"
    ],
    "a": 1,
    "e": "В журнал только добавляют: история должна остаться полной."
   },
   {
    "q": "Зачем проекция хранит номер последнего события?",
    "o": [
     "Чтобы удалить это событие из журнала",
     "Чтобы отказаться от команд пользователя",
     "Чтобы выбрать язык интерфейса",
     "Чтобы продолжить с места и не учесть событие дважды"
    ],
    "a": 3,
    "e": "После остановки проекция догоняет журнал начиная со следующего номера."
   },
   {
    "q": "Почему в методе apply не проверяют бизнес-правила?",
    "o": [
     "Python не разрешает условия в этом методе",
     "Событие уже произошло, его нужно только учесть",
     "Проверка сделает журнал слишком большим",
     "Правила должны храниться в браузере"
    ],
    "a": 1,
    "e": "Правила проверяют до создания события. Если проверять их при чтении, старая история может перестать восстанавливаться."
   }
  ]
 },
 {
  "id": "ar-4-1",
  "body": "## Caching Fundamentals: зачем нужен кэш\n**Кэш** — это быстрое хранилище для готовых ответов. Первый раз ответ получают медленным путём: считают или читают из базы. Его копию кладут в кэш, и следующие запросы берут её оттуда.\n\nКэширование работает, потому что запросы **повторяются**. Главную страницу магазина открывают тысячи раз, а меняется она раз в час. Обычно малая часть данных получает большую часть обращений, такие данные называют «горячими».\n\nОсновные слова:\n- **попадание** (hit) — ответ нашёлся в кэше;\n- **промах** (miss) — ответа нет, идём в источник;\n- **доля попаданий** (hit ratio) — попадания, делённые на все запросы;\n- **источник истины** — место, где лежат настоящие данные, чаще всего база. Кэш можно потерять без беды, источник — нельзя.\n\n### Сколько это даёт\nПри промахе мы сначала зря смотрим в кэш, а потом идём в источник:\n```python\ndef average(hit_ratio, cache_ms, source_ms):\n    return cache_ms + (1 - hit_ratio) * source_ms\n\nfor ratio in (0, 0.5, 0.9, 0.99):\n    print(ratio, round(average(ratio, 1, 100), 1))\n# 0 101.0\n# 0.5 51.0\n# 0.9 11.0\n# 0.99 2.0\n```\nОбратите внимание: рост с 90% до 99% уменьшает нагрузку на базу **в десять раз**, ведь промахов становится не 10, а 1 на сотню. При нулевой доле попаданий кэш только мешает.\n\n### Цена кэша\nЗа скорость платят: копия может **устареть**, нужна память, в программе больше состояний и труднее искать ошибки. Поэтому сначала измерьте, что именно медленно, и попробуйте исправить причину. Часто достаточно добавить индекс в базу.\n\nКэшировать **стоит** то, что дорого получить, часто читают и редко меняют. **Не стоит** то, что меняется при каждом запросе, почти не повторяется или должно быть точным прямо сейчас, например остаток денег при списании.\n\n> Главный вопрос до первой строки кода: насколько старый ответ мы можем показать? Минута? Час? Ни секунды?\n\n## Уровни кэша\nПо дороге от пользователя к данным кэш может стоять в нескольких местах:\n```text\nбраузер -> CDN -> приложение (память процесса) -> общий кэш (Redis) -> база данных\n   HTTP Caching      In-Memory                    Application         Database\n```\nЧем левее попадание, тем быстрее ответ и тем труднее исправить устаревшую копию: из своей памяти её удалит одна команда, а в чужой браузер вы не попадёте. Пройдём по уровням.\n\n## In-Memory Caching: память процесса\nСамый простой кэш — словарь внутри программы:\n```python\ndef load_city(city):                        # медленный источник\n    print(\"иду в базу за\", city)\n    return {\"city\": city, \"delivery\": 300}\n\n_cache = {}\n\ndef get_city(city):\n    if city not in _cache:\n        _cache[city] = load_city(city)\n    return _cache[city]\n\nget_city(\"Казань\")\nprint(get_city(\"Казань\"))\n# иду в базу за Казань\n# {'city': 'Казань', 'delivery': 300}\n```\nЧтение занимает доли микросекунды, сеть не нужна. Но есть ограничения:\n- память **своя у каждого процесса**. Четыре процесса Gunicorn — это четыре кэша, каждый со своими промахами и своей версией данных;\n- после перезапуска кэш пуст;\n- словарь растёт без конца, если его не ограничить;\n- функция отдаёт **тот же самый** объект. Если получатель сделает `result[\"delivery\"] = 0`, испортится и кэш. Храните неизменяемые значения или отдавайте копию.\n\nПроверяйте именно `city not in _cache`, а не `if _cache.get(city)`: иначе сохранённые `0`, `None` и пустой список всегда будут считаться промахом.\n\n## `functools.lru_cache`: готовый кэш функции\nПисать словарь вручную обычно не нужно. Декоратор `lru_cache` запоминает результат по аргументам:\n```python\nfrom functools import lru_cache\n\n@lru_cache(maxsize=2)\ndef price(name):\n    print(\"считаю\", name)\n    return len(name) * 100\n\nprice(\"чай\")\nprice(\"кофе\")\nprice(\"чай\")                                # из кэша, ничего не печатает\nprice(\"вода\")                               # места нет: уходит «кофе»\nprice(\"кофе\")\nprint(price.cache_info())\n# считаю чай\n# считаю кофе\n# считаю вода\n# считаю кофе\n# CacheInfo(hits=1, misses=4, maxsize=2, currsize=2)\nprice.cache_clear()                         # забыть всё\n```\nКогда место кончилось, выбрасывается то, к чему **дольше всего не обращались**. Это и есть LRU, подробно о нём — в следующем уроке. Без скобок, просто `@lru_cache`, предел равен 128. Значение `maxsize=None` снимает предел.\n\nЧто важно знать:\n- аргументы становятся ключом словаря, поэтому должны быть **хешируемыми**. Список передать нельзя, нужен кортеж;\n- `f(1, 2)` и `f(a=1, b=2)` — это **разные** записи, хотя смысл один;\n- `f(3)` и `f(3.0)` — наоборот, **одна** запись, потому что `3 == 3.0`. Разделить их помогает `typed=True`;\n- исключения **не запоминаются**: после ошибки функция выполнится снова;\n- удалить одну запись нельзя, только все сразу;\n- **срока годности нет**: ответ живёт, пока его не вытеснят или не очистят кэш.\n\nКэшируйте так только функции, у которых ответ зависит **лишь от аргументов**. Функция с `datetime.now()` внутри навсегда запомнит первое время. Не подходит и `async def`: запомнится корутина, а второй `await` для неё вызовет `RuntimeError`.\n\nОсторожно с методами: `self` тоже попадает в ключ, и кэш не даёт удалить объект из памяти. Для значения без параметров используйте `cached_property`.\n\n## `functools.cache`: без ограничения\nДекоратор `cache` — короткая запись для `lru_cache(maxsize=None)`. Он быстрее, потому что не следит за порядком. Идеален для рекурсии и небольшого числа разных аргументов:\n```python\nfrom functools import cache\n\n@cache\ndef ways(steps):                            # подъём по 1 или 2 ступеньки\n    if steps < 2:\n        return 1\n    return ways(steps - 1) + ways(steps - 2)\n\nprint(ways(80))                             # 37889062373143906\nprint(ways.cache_info().currsize)           # 81\n```\nБез кэша вычисление длилось бы годами. Но в сервере, где аргумент присылает пользователь, `cache` опасен: миллион разных запросов — миллион записей навсегда. Там ставьте `lru_cache` с числом.\n\n## TTL: срок годности\n**TTL** (time to live) — сколько секунд копия считается годной. Это самый простой способ ограничить устаревание: даже если мы забыли о каком-то изменении, через минуту ответ обновится сам.\n```python\nclass TtlCache:\n    def __init__(self, ttl, clock):\n        self._ttl, self._clock = ttl, clock\n        self._data = {}                     # ключ: (когда истекает, значение)\n\n    def set(self, key, value):\n        self._data[key] = (self._clock() + self._ttl, value)\n\n    def get(self, key, default=None):\n        expires, value = self._data.get(key, (0, default))\n        if self._clock() >= expires:        # срок вышел\n            self._data.pop(key, None)\n            return default\n        return value\n\nnow = 1000\ncache = TtlCache(60, lambda: now)\ncache.set(\"курс\", 90)\nnow = 1059\nprint(cache.get(\"курс\"))                    # 90\nnow = 1060\nprint(cache.get(\"курс\"))                    # None\n```\nЧасы передаются параметром, поэтому проверка не ждёт минуту. В настоящей программе передают `time.monotonic`, а не `time.time`: обычные часы компьютер может перевести назад, а монотонные идут только вперёд.\n\nКак выбрать число? Отталкивайтесь от вреда: курс валют для справки — 10 минут, список городов — сутки, число мест в зале — несколько секунд. При частых запросах даже TTL в одну секунду сокращает тысячу чтений до одного.\n\n## Cache Expiration: как записи стареют\n**Абсолютный срок** отсчитывают от **записи**. Ответ точно не старше TTL.\n\n**Скользящий срок** продлевают при каждом **чтении**. Так живут сессии: пока человек пользуется сайтом, он не выйдет. Для данных из базы скользящий срок опасен: популярная запись не обновится **никогда**.\n\nОтдельный вопрос — когда освобождать память:\n- **лениво**: запись проверяют, только когда к ней обратились, как в примере выше. Просто, но забытые ключи лежат вечно;\n- **активно**: отдельная уборка время от времени удаляет просроченное;\n- **вместе**: так поступает Redis — проверяет при чтении и сам понемногу перебирает ключи со сроком.\n\nНе путайте два разных события. **Истечение** (expiration) — запись устарела. **Вытеснение** (eviction) — запись ещё годная, но кончилось место.\n\n## Application Caching: общий кэш приложения\nКогда серверов несколько, копии держат в отдельной программе, например в Redis. Её видят все процессы. Чтение идёт по сети, это примерно миллисекунда вместо долей микросекунды, зато один промах греет кэш для всех, и запись можно удалить сразу для всех.\n\nНа этом уровне хранят не только ответы базы, но и результаты работы: готовый кусок HTML, итог отчёта, ответ чужого API. Чем ближе к готовому ответу, тем больше экономия, но тем чаще придётся обновлять.\n\n### Ключ кэша\nВ ключ входит **всё**, от чего зависит ответ. Забыли язык — русский пользователь увидит английскую страницу. Забыли номер пользователя — покажете чужой заказ, а это уже утечка. Лишнее в ключе тоже вредит: метка рекламы в адресе превратит все запросы в промахи.\n```python\ndef page_key(user_id, lang, page):\n    return f\"shop:v2:orders:{user_id}:{lang}:{page}\"\n\nprint(page_key(7, \"ru\", 1))                 # shop:v2:orders:7:ru:1\n```\nЧасть `v2` — версия формата. Изменили устройство ответа — увеличили номер, и старые копии больше никто не прочитает.\n\n## Database Caching: кэш в базе\nУ базы есть **свой** кэш. PostgreSQL держит прочитанные страницы таблиц в памяти (`shared_buffers`), MySQL — в InnoDB Buffer Pool. Управлять им в коде не нужно: повторный запрос сам ускоряется. Поэтому первый запрос после запуска часто медленнее.\n\nНо **вычисления** база повторяет каждый раз. Чтобы не считать среднюю оценку по миллиону отзывов, итог хранят рядом:\n```python\nimport sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.executescript(\"\"\"\nCREATE TABLE reviews (product TEXT, stars INTEGER);\nCREATE TABLE ratings (product TEXT PRIMARY KEY, total INTEGER, count INTEGER);\n\"\"\")\n\ndef add_review(product, stars):\n    with db:                                # обе записи — одна транзакция\n        db.execute(\"INSERT INTO reviews VALUES (?, ?)\", (product, stars))\n        db.execute(\"\"\"INSERT INTO ratings VALUES (?, ?, 1)\n            ON CONFLICT (product) DO UPDATE\n            SET total = total + excluded.total, count = count + 1\"\"\", (product, stars))\n\nadd_review(\"чай\", 5)\nadd_review(\"чай\", 4)\nprint(db.execute(\"SELECT total, count FROM ratings\").fetchone())    # (9, 2)\n```\nТакой итог обновляется в одной транзакции с данными, поэтому **не устаревает**. Запись `ON CONFLICT ... DO UPDATE` означает «строка уже есть — измени её», а `excluded` — значения, которые мы пытались вставить.\n\nЕсли точность до секунды не нужна, в PostgreSQL используют **материализованное представление**: база хранит результат запроса и пересчитывает его по команде `REFRESH MATERIALIZED VIEW`.\n\n## HTTP Caching: кэш до вашего сервера\nСамый дешёвый запрос — тот, который не пришёл. Заголовками ответа вы управляете копиями в браузере и CDN. Вы уже изучали их в курсе про веб, вспомним главное:\n```text\nCache-Control: public, max-age=31536000, immutable    файл с хешем в имени\nCache-Control: public, max-age=0, s-maxage=60         страница: 60 секунд только в CDN\nCache-Control: private, no-cache                      личный кабинет: спрашивать каждый раз\nCache-Control: no-store                               не хранить нигде\n```\n`ETag` экономит передачу данных: если версия не изменилась, сервер отвечает `304` без тела. Но сам ответ сервер часто всё равно строит, чтобы посчитать отпечаток. Чтобы сберечь и работу сервера, берут готовую версию, например номер изменения из базы.\n\n## Типичные ошибки\n- Кэш добавили без измерений, а медленным было другое место.\n- В ключе нет пользователя или языка.\n- Кэш без предела размера и без TTL: память медленно заканчивается.\n- Изменение полученного из кэша списка портит копию для всех.\n- Тесты мешают друг другу: между ними нужен `cache_clear()`.\n- Запомнили ответ «не найдено» надолго, а товар появился через секунду.\n\n## Итоги\n- Кэш хранит копии готовых ответов, истина остаётся в источнике.\n- Польза зависит от доли попаданий и цены промаха.\n- Память процесса — самая быстрая, но у каждого процесса своя. Общий кэш видят все.\n- `lru_cache` ограничивает число записей, `cache` — нет. Срока годности нет у обоих.\n- TTL ограничивает устаревание. Срок бывает абсолютным и скользящим.\n- Ключ содержит всё, от чего зависит ответ, и ничего лишнего.",
  "tasks": [
   {
    "q": "Посчитайте пользу от кэша по журналу. При попадании запрос занимает время кэша. При промахе — время кэша плюс время базы.\n\nВходные данные:\nВ первой строке — два целых числа: время кэша и время базы в миллисекундах (от 1 до 10000).\nВо второй — журнал: слова hit и miss через пробел (от 1 до 1000 слов).\n\nВыходные данные:\nТри строки: «попаданий: » и доля в процентах с одним знаком после точки и знаком %; «среднее: » и среднее время запроса с одним знаком; «быстрее в » и во сколько раз среднее время меньше, чем без кэша (только время базы), с одним знаком.",
    "lang": "python",
    "starter": "",
    "solution": "cache_ms, source_ms = map(int, input().split())\nlog = input().split()\nratio = log.count(\"hit\") / len(log)\naverage = cache_ms + (1 - ratio) * source_ms\nprint(f\"попаданий: {ratio * 100:.1f}%\")\nprint(f\"среднее: {average:.1f}\")\nprint(f\"быстрее в {source_ms / average:.1f}\")",
    "method": "Кэш проверяют в каждом запросе, поэтому его время есть всегда, а время базы добавляется только для доли промахов. Третий тест показывает, что кэш без попаданий делает программу медленнее: число меньше единицы.",
    "tests": [
     {
      "input": "1 100\nhit hit miss hit",
      "expected": "попаданий: 75.0%\nсреднее: 26.0\nбыстрее в 3.8"
     },
     {
      "input": "2 50\nhit hit hit",
      "expected": "попаданий: 100.0%\nсреднее: 2.0\nбыстрее в 25.0"
     },
     {
      "input": "10 10\nmiss miss",
      "expected": "попаданий: 0.0%\nсреднее: 20.0\nбыстрее в 0.5"
     }
    ]
   },
   {
    "q": "Добавьте кэш-словарь к медленному переводчику. Запросы «Кот», « кот » и «КОТ» означают одно и то же, поэтому не должны обращаться к источнику трижды. Ответ «нет перевода» тоже нужно запоминать.\n\nВходные данные:\nВ первой строке — целое число k (от 0 до 50). Далее k строк: слово в нижнем регистре и перевод через пробел.\nЗатем целое число n (от 1 до 100) и n строк с запросами. В запросе одно слово, вокруг него могут быть пробелы, буквы любые.\n\nВыходные данные:\nДля каждого запроса — перевод или «нет перевода».\nВ последней строке — «обращений к источнику: » и их число.",
    "lang": "python",
    "starter": "",
    "solution": "words = {}\nfor _ in range(int(input())):\n    word, translation = input().split()\n    words[word] = translation\n\ncalls = 0\n\ndef load(word):\n    global calls\n    calls += 1\n    return words.get(word)\n\ncache = {}\n\ndef translate(text):\n    key = text.strip().lower()\n    if key not in cache:\n        cache[key] = load(key)\n    return cache[key]\n\nfor _ in range(int(input())):\n    answer = translate(input())\n    print(\"нет перевода\" if answer is None else answer)\nprint(\"обращений к источнику:\", calls)",
    "method": "Ключ приводят к одному виду до обращения к кэшу, иначе одинаковые по смыслу запросы займут разные записи. Проверка key not in cache отличает «запомнили, что перевода нет» от «ещё не спрашивали». С условием if cache.get(key) каждый запрос неизвестного слова шёл бы в источник.",
    "tests": [
     {
      "input": "2\nкот cat\nдом house\n5\nКот\n кот \nКОТ\nлес\nЛес",
      "expected": "cat\ncat\ncat\nнет перевода\nнет перевода\nобращений к источнику: 2"
     },
     {
      "input": "0\n1\nда",
      "expected": "нет перевода\nобращений к источнику: 1"
     },
     {
      "input": "1\nмир peace\n3\nмир\nМир\nМИР",
      "expected": "peace\npeace\npeace\nобращений к источнику: 1"
     }
    ]
   },
   {
    "q": "Добавьте кэш к функции, которая загружает настройки города, и сбросьте его при изменении.\n\nЧто нужно написать:\nИмпорт lru_cache из functools.\nДекоратор с пределом 500 записей над функцией get_city.\nВ функции update_city после вызова save_city(name, data) — очистка всего кэша get_city.\nФункции load_city и save_city уже есть, писать их не нужно.",
    "lang": "text",
    "starter": "def get_city(name):\n    return load_city(name)\n\ndef update_city(name, data):\n    save_city(name, data)",
    "solution": "from functools import lru_cache\n\n@lru_cache(maxsize=500)\ndef get_city(name):\n    return load_city(name)\n\ndef update_city(name, data):\n    save_city(name, data)\n    get_city.cache_clear()",
    "method": "Сначала сохраняем, потом очищаем. При обратном порядке другой поток успел бы между двумя строками прочитать старые данные и снова положить их в кэш. Метод cache_clear удаляет все города сразу: удалить один lru_cache не умеет. И помните, что в других процессах сервера останется старая копия.",
    "tests": [
     {
      "check": "has(/^from functools import [^\\n]*\\blru_cache\\b/m) || has(/^import functools\\b/m)",
      "label": "lru_cache импортирован"
     },
     {
      "check": "has(/^@(functools\\.)?lru_cache\\(\\s*(maxsize\\s*=\\s*)?500\\s*(,\\s*(typed\\s*=\\s*)?(True|False)\\s*)?\\)\\s*(#[^\\n]*)?\\n\\s*def get_city\\(/m)",
      "label": "Предел 500 задан над get_city"
     },
     {
      "check": "/def update_city\\([^)]*\\)[^:\\n]*:[\\s\\S]*save_city\\(\\s*name\\s*,\\s*data\\s*\\)[\\s\\S]*^[ \\t]+get_city\\.cache_clear\\(\\s*\\)/m.test(code)",
      "label": "Кэш очищается после сохранения"
     }
    ]
   },
   {
    "q": "Проследите за работой lru_cache. Функция factorize раскладывает число на простые множители и при настоящем вычислении печатает «считаю число». Оберните её в lru_cache с пределом, который задан на входе.\n\nВходные данные:\nВ первой строке — целое число m (от 0 до 100) — предел числа записей.\nВо второй — целые числа через пробел (от 1 до 50 чисел, каждое от 2 до 1000000).\n\nВыходные данные:\nДля каждого числа: если оно вычислялось — строка «считаю число», затем в любом случае строка «число = a*b*...» с множителями по возрастанию.\nВ последней строке — попадания, промахи и текущее число записей через пробел, взятые из cache_info().",
    "lang": "python",
    "starter": "",
    "solution": "from functools import lru_cache\n\nlimit = int(input())\n\n@lru_cache(maxsize=limit)\ndef factorize(number):\n    print(\"считаю\", number)\n    result = []\n    divisor = 2\n    while divisor * divisor <= number:\n        while number % divisor == 0:\n            result.append(divisor)\n            number //= divisor\n        divisor += 1\n    if number > 1:\n        result.append(number)\n    return tuple(result)\n\nfor number in map(int, input().split()):\n    print(number, \"=\", \"*\".join(map(str, factorize(number))))\ninfo = factorize.cache_info()\nprint(info.hits, info.misses, info.currsize)",
    "method": "Функция возвращает кортеж, а не список: его нельзя случайно изменить и испортить кэш. В первом тесте число 7 вытесняет 15, потому что к 12 обращались позже. При пределе 0 кэш выключен, и все запросы — промахи.",
    "tests": [
     {
      "input": "2\n12 15 12 7 15",
      "expected": "считаю 12\n12 = 2*2*3\nсчитаю 15\n15 = 3*5\n12 = 2*2*3\nсчитаю 7\n7 = 7\nсчитаю 15\n15 = 3*5\n1 4 2"
     },
     {
      "input": "0\n6 6",
      "expected": "считаю 6\n6 = 2*3\nсчитаю 6\n6 = 2*3\n0 2 0"
     },
     {
      "input": "5\n2 2 2 999983",
      "expected": "считаю 2\n2 = 2\n2 = 2\n2 = 2\nсчитаю 999983\n999983 = 999983\n2 2 2"
     }
    ]
   },
   {
    "q": "Сравните абсолютный и скользящий срок. Есть одна запись кэша, к ней обращаются в разные моменты. При промахе данные читают из базы в тот же миг и срок начинается заново. При скользящем сроке каждое попадание тоже начинает срок заново. Запись годна, пока с начала срока прошло меньше ttl секунд.\n\nВозраст ответа — сколько секунд назад данные прочитали из базы.\n\nВходные данные:\nВ первой строке — целое число ttl (от 1 до 10000).\nВо второй — моменты обращений, целые числа по неубыванию (от 1 до 100 чисел). Вначале кэш пуст.\n\nВыходные данные:\nДве строки: сначала «абсолютный: », затем «скользящий: ». В каждой — число обращений к базе и наибольший возраст ответа через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "def simulate(times, ttl, sliding):\n    loads = oldest = 0\n    started = loaded = None\n    for now in times:\n        if started is None or now - started >= ttl:\n            loads += 1\n            started = loaded = now\n        elif sliding:\n            started = now\n        oldest = max(oldest, now - loaded)\n    return loads, oldest\n\nttl = int(input())\ntimes = list(map(int, input().split()))\nprint(\"абсолютный:\", *simulate(times, ttl, False))\nprint(\"скользящий:\", *simulate(times, ttl, True))",
    "method": "Нужны два момента: когда начался срок и когда данные прочитали из базы. При абсолютном сроке они совпадают, и возраст всегда меньше ttl. При скользящем возраст растёт, пока к записи обращаются достаточно часто. Поэтому скользящий срок подходит сессиям, а не копиям данных.",
    "tests": [
     {
      "input": "10\n0 5 9 10 18 30",
      "expected": "абсолютный: 3 9\nскользящий: 2 18"
     },
     {
      "input": "60\n0 50 100 150 200",
      "expected": "абсолютный: 3 50\nскользящий: 1 200"
     },
     {
      "input": "5\n7",
      "expected": "абсолютный: 1 0\nскользящий: 1 0"
     }
    ]
   },
   {
    "q": "Напишите функцию, которая строит ключ кэша для страницы поиска. Одинаковые по смыслу адреса должны давать один ключ.\n\nПравила: имена параметров приводятся к нижнему регистру, значения не меняются; параметры, имя которых начинается с «utm_», отбрасываются; параметр с пустым значением отбрасывается; если нет параметра page, он равен 1; остальные параметры сортируются по имени. Если параметр повторился, действует последнее непустое значение. В ключ входит язык пользователя.\n\nВид ключа: search:язык:имя=значение&имя=значение.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк: язык и строка параметров через пробел, например «ru q=чай&page=2». В строке параметров всегда есть хотя бы один параметр, у каждого есть знак «=», внутри значений знаков «=» и «&» нет.\n\nВыходные данные:\nДля каждой строки — ключ и через пробел hit, если такой ключ уже встречался, иначе miss.",
    "lang": "python",
    "starter": "",
    "solution": "def make_key(lang, query):\n    params = {\"page\": \"1\"}\n    for pair in query.split(\"&\"):\n        name, value = pair.split(\"=\")\n        name = name.lower()\n        if value and not name.startswith(\"utm_\"):\n            params[name] = value\n    return f\"search:{lang}:\" + \"&\".join(f\"{name}={params[name]}\" for name in sorted(params))\n\nseen = set()\nfor _ in range(int(input())):\n    key = make_key(*input().split())\n    print(key, \"hit\" if key in seen else \"miss\")\n    seen.add(key)",
    "method": "Значение по умолчанию кладём в словарь заранее, а присланное его заменит. Сортировка делает порядок параметров неважным. Рекламные метки не влияют на ответ, поэтому из ключа их убирают. Язык влияет, значит, без него в ключе пользователи получили бы чужой перевод.",
    "tests": [
     {
      "input": "4\nru q=чай&page=1\nru Q=чай&utm_source=mail\nen q=чай\nru page=2&q=чай&sort=",
      "expected": "search:ru:page=1&q=чай miss\nsearch:ru:page=1&q=чай hit\nsearch:en:page=1&q=чай miss\nsearch:ru:page=2&q=чай miss"
     },
     {
      "input": "2\nru b=2&a=1\nru a=1&b=2&page=",
      "expected": "search:ru:a=1&b=2&page=1 miss\nsearch:ru:a=1&b=2&page=1 hit"
     },
     {
      "input": "1\nen UTM_X=5&q=Tea&q=Milk",
      "expected": "search:en:page=1&q=Milk miss"
     }
    ]
   },
   {
    "q": "Храните готовый итог в базе данных. При каждом отзыве в одной транзакции обновляйте таблицу ratings, чтобы не пересчитывать все отзывы заново.\n\nКоманды: add товар оценка — новый отзыв; del номер — удалить отзыв по номеру; top — показать рейтинг. Отзывы нумеруются с 1 в порядке добавления. При удалении существующего отзыва итог уменьшается; если у товара не осталось отзывов, его строка в ratings удаляется.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд. Оценка — целое число от 1 до 5. Номер может не существовать, тогда команда ничего не меняет.\n\nВыходные данные:\nДля каждой команды top — одна строка: «товар среднее(число)» через запятую с пробелом, среднее с одним знаком после точки. Порядок — по убыванию среднего, при равенстве по алфавиту. Если отзывов нет — «пусто».",
    "lang": "python",
    "starter": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.executescript(\"\"\"\nCREATE TABLE reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, product TEXT, stars INTEGER);\nCREATE TABLE ratings (product TEXT PRIMARY KEY, total INTEGER, count INTEGER);\n\"\"\")",
    "solution": "import sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.executescript(\"\"\"\nCREATE TABLE reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, product TEXT, stars INTEGER);\nCREATE TABLE ratings (product TEXT PRIMARY KEY, total INTEGER, count INTEGER);\n\"\"\")\n\ndef add(product, stars):\n    with db:\n        db.execute(\"INSERT INTO reviews (product, stars) VALUES (?, ?)\", (product, stars))\n        db.execute(\"\"\"INSERT INTO ratings VALUES (?, ?, 1)\n            ON CONFLICT (product) DO UPDATE\n            SET total = total + excluded.total, count = count + 1\"\"\", (product, stars))\n\ndef delete(number):\n    row = db.execute(\"SELECT product, stars FROM reviews WHERE id = ?\", (number,)).fetchone()\n    if row is None:\n        return\n    product, stars = row\n    with db:\n        db.execute(\"DELETE FROM reviews WHERE id = ?\", (number,))\n        db.execute(\"UPDATE ratings SET total = total - ?, count = count - 1 WHERE product = ?\",\n                   (stars, product))\n        db.execute(\"DELETE FROM ratings WHERE product = ? AND count = 0\", (product,))\n\ndef top():\n    rows = db.execute(\"\"\"SELECT product, total * 1.0 / count, count FROM ratings\n        ORDER BY 2 DESC, product\"\"\")\n    return \", \".join(f\"{product} {average:.1f}({count})\" for product, average, count in rows)\n\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"add\":\n        add(args[0], int(args[1]))\n    elif command == \"del\":\n        delete(int(args[0]))\n    else:\n        print(top() or \"пусто\")",
    "method": "В ratings лежат сумма и количество, а не само среднее: по ним новый итог считается без чтения старых отзывов. Обе таблицы меняются в одном блоке with db, поэтому не могут разойтись. Слово AUTOINCREMENT не даёт базе повторно выдать номер удалённого отзыва.",
    "tests": [
     {
      "input": "6\nadd чай 5\nadd чай 4\nadd мёд 5\ntop\ndel 2\ntop",
      "expected": "мёд 5.0(1), чай 4.5(2)\nмёд 5.0(1), чай 5.0(1)"
     },
     {
      "input": "5\ntop\nadd a 3\ndel 1\ndel 1\ntop",
      "expected": "пусто\nпусто"
     },
     {
      "input": "6\nadd b 1\ndel 1\nadd b 2\ndel 1\nadd a 2\ntop",
      "expected": "a 2.0(1), b 2.0(1)"
     }
    ]
   },
   {
    "q": "Напишите декоратор ttl_cache(seconds) для функции с одним аргументом. Часы берутся из глобальной функции clock. Ошибки не запоминаются.\n\nДекоратор проверяют на магазине: функция price(name) при настоящем вызове печатает «чтение имя», возвращает цену из словаря или выбрасывает KeyError.\n\nВходные данные:\nВ первой строке — срок в секундах, целое число от 1 до 10000.\nВо второй — целое число n (от 1 до 100). Далее n строк: момент времени (целые числа по неубыванию) и команда: «set имя цена» — изменить цену в словаре, не трогая кэш; «get имя» — вызвать price.\n\nВыходные данные:\nДля каждой команды get — строка «чтение имя», если функция вызывалась, и затем цена или «нет товара». Запись годна, пока с момента чтения прошло меньше заданного срока.",
    "lang": "python",
    "starter": "now = 0\n\ndef clock():\n    return now",
    "solution": "from functools import wraps\n\nnow = 0\n\ndef clock():\n    return now\n\ndef ttl_cache(seconds):\n    def decorator(func):\n        saved = {}\n\n        @wraps(func)\n        def wrapper(argument):\n            if argument in saved:\n                expires, value = saved[argument]\n                if clock() < expires:\n                    return value\n            value = func(argument)\n            saved[argument] = (clock() + seconds, value)\n            return value\n        return wrapper\n    return decorator\n\nprices = {}\n\n@ttl_cache(int(input()))\ndef price(name):\n    print(\"чтение\", name)\n    return prices[name]\n\nfor _ in range(int(input())):\n    moment, command, name, *rest = input().split()\n    now = int(moment)\n    if command == \"set\":\n        prices[name] = rest[0]\n    else:\n        try:\n            print(price(name))\n        except KeyError:\n            print(\"нет товара\")",
    "method": "Здесь три уровня функций: ttl_cache получает срок, decorator — функцию, wrapper — аргумент. Если func выбросит исключение, до строки с сохранением дело не дойдёт, поэтому ошибка не запоминается сама собой. Переменную now меняет главный модуль, а clock читает её в момент вызова.",
    "tests": [
     {
      "input": "10\n6\n0 set чай 90\n1 get чай\n5 set чай 120\n10 get чай\n11 get чай\n12 get чай",
      "expected": "чтение чай\n90\n90\nчтение чай\n120\n120"
     },
     {
      "input": "5\n4\n0 get x\n1 set x 7\n1 get x\n2 get x",
      "expected": "чтение x\nнет товара\nчтение x\n7\n7"
     },
     {
      "input": "1\n4\n3 set a 1\n3 get a\n3 get a\n4 get a",
      "expected": "чтение a\n1\n1\nчтение a\n1"
     }
    ]
   },
   {
    "q": "Выберите, где хранить копию. Варианты: http, memory, shared, database, none.\n\nА: неизменяемые картинки и стили с хешем в имени, нужно, чтобы повторный запрос вообще не приходил на сервер.\nБ: небольшая таблица налоговых ставок. Она меняется только с новым выпуском программы, нужна в каждом вычислении, сеть недопустима.\nВ: готовый ответ медленного чужого API. Его должны сразу видеть все двадцать процессов приложения.\nГ: проверка остатка на счёте в момент списания денег.\nД: сумма оценок товара, которая должна меняться в одной транзакции с новым отзывом.\n\nЧто нужно написать:\nПять строк — по одному слову для случаев А, Б, В, Г, Д. Слово none означает «не кэшировать».",
    "lang": "text",
    "starter": "А\nБ\nВ\nГ\nД",
    "solution": "http\nmemory\nshared\nnone\ndatabase",
    "method": "Не пускает запрос на сервер только кэш браузера и CDN. Маленькие постоянные данные удобно держать в памяти процесса: там им не грозит рассинхронизация, ведь обновление — это перезапуск. Общий для процессов результат кладут в общий кэш. Деньги проверяют по источнику истины. Итог в одной транзакции с данными может хранить только сама база.",
    "tests": [
     {
      "check": "lines.length === 5 && /(^|[^a-z])http$/i.test(lines[0].trim()) && /(^|[^a-z])memory$/i.test(lines[1].trim())",
      "label": "А и Б определены верно"
     },
     {
      "check": "lines.length === 5 && /(^|[^a-z])shared$/i.test(lines[2].trim()) && /(^|[^a-z])none$/i.test(lines[3].trim())",
      "label": "В и Г определены верно"
     },
     {
      "check": "lines.length === 5 && /(^|[^a-z])database$/i.test(lines[4].trim())",
      "label": "Д определено верно"
     }
    ]
   },
   {
    "q": "Проследите за двухуровневым кэшем. У каждого сервера есть своя память, а общий кэш один на всех. Запрос ищет ключ сначала в памяти своего сервера, потом в общем кэше, потом в базе. Найденное в базе кладут в оба кэша, найденное в общем — в память этого сервера.\n\nЗапись годна, пока с момента, когда её положили именно в этот кэш, прошло меньше срока этого кэша.\n\nВходные данные:\nВ первой строке — срок памяти и срок общего кэша, целые числа от 1 до 10000.\nВо второй — целое число n (от 1 до 100). Далее n строк: момент времени (целые числа по неубыванию) и команда: «write ключ значение» — изменить базу, не трогая кэши; «read сервер ключ» — прочитать. Значения — слова.\n\nВыходные данные:\nДля каждой команды read — «значение откуда», где откуда: память, общий или база. Если значение уже не совпадает с базой, в конце добавляется слово «устарело». Если ключа нет и в базе — «нет данных», в кэши ничего не кладут.\nВ последней строке — через пробел: сколько раз ответили память, общий кэш и база (случаи «нет данных» не считаются).",
    "lang": "python",
    "starter": "",
    "solution": "class Level:\n    def __init__(self, ttl):\n        self.ttl = ttl\n        self.data = {}\n\n    def get(self, key, now):\n        started, value = self.data.get(key, (None, None))\n        if started is None or now - started >= self.ttl:\n            return None\n        return value\n\n    def set(self, key, value, now):\n        self.data[key] = (now, value)\n\nlocal_ttl, shared_ttl = map(int, input().split())\nshared = Level(shared_ttl)\nservers = {}\nbase = {}\ncounts = {\"память\": 0, \"общий\": 0, \"база\": 0}\n\ndef read(server, key, now):\n    local = servers.setdefault(server, Level(local_ttl))\n    value = local.get(key, now)\n    if value is not None:\n        return value, \"память\"\n    value, place = shared.get(key, now), \"общий\"\n    if value is None:\n        value, place = base.get(key), \"база\"\n        if value is None:\n            return None, None\n        shared.set(key, value, now)\n    local.set(key, value, now)\n    return value, place\n\nfor _ in range(int(input())):\n    moment, command, first, second = input().split()\n    if command == \"write\":\n        base[first] = second\n        continue\n    value, place = read(first, second, int(moment))\n    if value is None:\n        print(\"нет данных\")\n        continue\n    counts[place] += 1\n    print(value, place + (\" устарело\" if value != base[second] else \"\"))\nprint(*counts.values())",
    "method": "Сроки складываются: запись могла почти весь срок пролежать в общем кэше, а потом начать новый срок в памяти сервера. Поэтому ответ бывает старше каждого из сроков по отдельности. Видно и другое неудобство: в один момент два сервера показывают разное. Срок памяти делают коротким именно поэтому.",
    "tests": [
     {
      "input": "10 30\n6\n0 write a x\n0 read s1 a\n5 write a y\n29 read s2 a\n38 read s2 a\n39 read s2 a",
      "expected": "x база\nx общий устарело\nx память устарело\ny база\n1 1 2"
     },
     {
      "input": "5 5\n3\n1 read s k\n2 write k v\n2 read s k",
      "expected": "нет данных\nv база\n0 0 1"
     },
     {
      "input": "10 20\n6\n0 write k 1\n0 read s1 k\n1 read s2 k\n2 write k 2\n9 read s1 k\n10 read s1 k",
      "expected": "1 база\n1 общий\n1 память устарело\n1 общий устарело\n1 2 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое доля попаданий?",
    "o": [
     "Число записей в кэше, делённое на его размер",
     "Число попаданий, делённое на число всех запросов",
     "Время ответа кэша, делённое на время базы",
     "Число промахов, делённое на число попаданий"
    ],
    "a": 1,
    "e": "Чем она выше, тем реже приходится обращаться к медленному источнику."
   },
   {
    "q": "Доля попаданий выросла с 90% до 99%. Как изменилась нагрузка на базу?",
    "o": [
     "Уменьшилась на 9%",
     "Уменьшилась в 10 раз",
     "Не изменилась",
     "Уменьшилась в 2 раза"
    ],
    "a": 1,
    "e": "Промахов было 10 из 100, стал 1 из 100."
   },
   {
    "q": "Почему кэш в памяти процесса неудобен при четырёх процессах сервера?",
    "o": [
     "Процессы мешают друг другу читать словарь",
     "У каждого процесса своя копия данных",
     "Python запрещает словари в таких программах",
     "Чтение из памяти медленнее чтения из базы"
    ],
    "a": 1,
    "e": "Копии наполняются и устаревают независимо, поэтому ответы могут различаться."
   },
   {
    "q": "Чем functools.cache отличается от lru_cache(maxsize=100)?",
    "o": [
     "Он хранит все записи без ограничения",
     "Он хранит записи только одну минуту",
     "Он принимает списки в качестве аргументов",
     "Он общий для всех процессов сервера"
    ],
    "a": 0,
    "e": "Это то же самое, что lru_cache(maxsize=None)."
   },
   {
    "q": "Какой срок годности у записей lru_cache?",
    "o": [
     "128 секунд, если не указан другой срок",
     "До первого изменения данных в базе",
     "До конца текущего дня",
     "Срока нет, есть только вытеснение и очистка"
    ],
    "a": 3,
    "e": "Для срока нужен отдельный кэш с TTL."
   },
   {
    "q": "Почему функцию со списком в аргументе нельзя вызвать под lru_cache?",
    "o": [
     "Список нельзя использовать как ключ словаря",
     "Список занимает слишком много памяти",
     "Декоратор принимает только числа",
     "Список всегда изменяет порядок вызовов"
    ],
    "a": 0,
    "e": "Аргументы должны быть хешируемыми, вместо списка передают кортеж."
   },
   {
    "q": "Чем опасен скользящий срок для данных из базы?",
    "o": [
     "Запись удаляется сразу после первого чтения",
     "Запись нельзя прочитать больше одного раза",
     "Популярная запись может не обновиться никогда",
     "База перестаёт принимать изменения"
    ],
    "a": 2,
    "e": "Каждое чтение продлевает срок, и старая копия живёт, пока её читают."
   },
   {
    "q": "Чем вытеснение отличается от истечения срока?",
    "o": [
     "Убирают запись, которая уже устарела",
     "Убирают годную запись, потому что нет места",
     "Записывают копию из памяти в базу",
     "Удаляют данные из источника истины"
    ],
    "a": 1,
    "e": "Вытеснение связано с размером кэша, а истечение — со временем."
   },
   {
    "q": "Что случится, если в ключ личной страницы не включить номер пользователя?",
    "o": [
     "Кэш перестанет сохранять страницы",
     "Страница всегда будет читаться из базы",
     "Один человек увидит данные другого",
     "Номер подставится автоматически"
    ],
    "a": 2,
    "e": "Ответ первого пользователя достанется всем, у кого получился такой же ключ."
   },
   {
    "q": "Почему итог, который обновляют в одной транзакции с данными, не устаревает?",
    "o": [
     "Обе записи сохраняются или отменяются вместе",
     "База пересчитывает его каждую секунду",
     "Его хранят в памяти браузера",
     "Его вообще нельзя прочитать до конца дня"
    ],
    "a": 0,
    "e": "Между данными и итогом нет момента, когда изменилось только одно из двух."
   }
  ]
 },
 {
  "id": "ar-4-2",
  "body": "## Две трудные задачи кэша\nПоложить ответ в кэш легко. Трудно решить, **что выбросить**, когда кончилось место, и **когда обновить**, если данные изменились. Первую задачу решают правила вытеснения, вторую — стратегии записи и сброса.\n\n## LRU Cache: выбросить давно забытое\n**LRU** (least recently used) удаляет запись, к которой **дольше всего не обращались**. Расчёт простой: если данные нужны сейчас, они скорее всего понадобятся и скоро.\n\nВ Python его удобно написать на `OrderedDict`. Метод `move_to_end` переставляет ключ в конец, а `popitem(last=False)` удаляет первый:\n```python\nfrom collections import OrderedDict\n\nclass LRU:\n    def __init__(self, size):\n        self._size, self._data = size, OrderedDict()\n\n    def get(self, key):\n        if key not in self._data:\n            return None\n        self._data.move_to_end(key)         # использован только что\n        return self._data[key]\n\n    def put(self, key, value):\n        self._data[key] = value\n        self._data.move_to_end(key)\n        if len(self._data) > self._size:\n            self._data.popitem(last=False)  # самый давний\n\ncache = LRU(2)\ncache.put(\"a\", 1)\ncache.put(\"b\", 2)\ncache.get(\"a\")\ncache.put(\"c\", 3)                           # места нет, уходит b\nprint(list(cache._data))                    # ['a', 'c']\n```\nОбе операции выполняются за O(1). Внутри `OrderedDict` — хеш-таблица и двусвязный список, это классический ответ на популярный вопрос собеседований.\n\n**Слабое место**: разовый обход. Ночной отчёт один раз прочитал сто тысяч товаров — и вытеснил всё, что было горячим.\n\n## LFU Cache: выбросить редкое\n**LFU** (least frequently used) удаляет запись с **наименьшим числом обращений**. Разовый обход ему не страшен: у случайных записей счётчик равен 1, они и уйдут первыми.\n```python\nclass LFU:\n    def __init__(self, size):\n        self._size, self._data, self._count = size, {}, {}\n\n    def get(self, key):\n        if key not in self._data:\n            return None\n        self._count[key] += 1\n        return self._data[key]\n\n    def put(self, key, value):\n        if key not in self._data and len(self._data) >= self._size:\n            victim = min(self._data, key=self._count.get)   # самый редкий\n            del self._data[victim], self._count[victim]\n        self._data[key] = value\n        self._count[key] = self._count.get(key, 0) + 1\n\ncache = LFU(2)\ncache.put(\"хит\", 1)\ncache.get(\"хит\")\ncache.put(\"раз\", 2)\ncache.put(\"два\", 3)                         # уходит «раз»\nprint(list(cache._data))                    # ['хит', 'два']\n```\nПри равных счётчиках `min` выбирает ключ, добавленный раньше. Поиск минимума здесь стоит O(n), для большого кэша держат списки ключей по частоте.\n\n**Слабое место** — память о прошлом. Новогодняя открытка набрала миллион просмотров и в марте всё ещё занимает место. Поэтому настоящие LFU постепенно **уменьшают** счётчики.\n\nНачинайте с LRU: он проще и обычно достаточно хорош. К LFU переходите, если измерения показали, что разовые обходы портят кэш.\n\n## Cache Invalidation: сброс копий\n**Инвалидация** — признать копию негодной, потому что источник изменился. Способов четыре:\n- **по времени**: TTL. Ничего не надо помнить, но до конца срока видно старое;\n- **по событию**: изменили товар — удалили его ключ. Почти сразу, но легко забыть одно из мест;\n- **по версии**: номер версии входит в ключ. Увеличили номер — старые ключи больше никто не читает;\n- **по метке**: вместе с ключом хранят, к каким темам он относится, и сбрасывают всю тему.\n\nВерсия хороша, когда ключей много и перечислить их нельзя. Товар встречается на ста страницах списка, а сбросить надо все:\n```python\ncache = {}\nversion = {\"каталог\": 1}\n\ndef key(page):\n    return f\"catalog:v{version['каталог']}:{page}\"\n\ncache[key(1)] = \"чай, мёд\"\nprint(cache.get(key(1)))                    # чай, мёд\nversion[\"каталог\"] += 1                     # товар изменился\nprint(cache.get(key(1)))                    # None\n```\nСтарые записи при этом остаются в памяти, их уберёт TTL или вытеснение.\n\n> Соединяйте способы: сброс по событию и TTL как страховка на случай, если событие потерялось.\n\n## Стратегии чтения и записи\nОсталось решить, кто ходит в базу и в каком порядке. Ниже `db` и `cache` — обычные словари вместо настоящих хранилищ.\n\n### Cache-Aside: приложение само\nСамая частая стратегия. Программа смотрит в кэш, при промахе читает базу и кладёт копию. При изменении пишет в базу и **удаляет** ключ:\n```python\ndb, cache = {\"чай\": 90}, {}\n\ndef read(name):\n    if name not in cache:\n        cache[name] = db[name]\n    return cache[name]\n\ndef write(name, value):\n    db[name] = value                        # сначала источник истины\n    cache.pop(name, None)                   # потом сброс\n\nread(\"чай\")\nwrite(\"чай\", 120)\nprint(cache, read(\"чай\"), cache)            # {'чай': 120} 120 {'чай': 120}\n```\nПочему напечатано `{'чай': 120}`, хотя ключ удалён? `print` сначала вычисляет все аргументы, и `read` успевает наполнить тот же словарь.\n\nПочему **удалить**, а не записать новое значение? Два процесса меняют цену одновременно. В базе последним оказался второй, а в кэш последним записал первый — и неверная цена осталась до конца TTL. Удаление безопаснее: следующий читатель возьмёт правду из базы.\n\nПочему **сначала база**? Если сначала удалить ключ, другой процесс успеет прочитать старую цену из базы и положить её обратно.\n\nРедкая гонка возможна и при верном порядке: читатель взял старое значение из базы, задержался, за это время другой записал новое и удалил ключ, а потом читатель положил старое. Поэтому TTL нужен всегда.\n\n### Read-Through: кэш читает сам\nПрограмма обращается только к кэшу, а он при промахе сам вызывает загрузчик:\n```python\nclass ReadThrough:\n    def __init__(self, loader):\n        self._loader, self._data = loader, {}\n\n    def get(self, key):\n        if key not in self._data:\n            self._data[key] = self._loader(key)\n        return self._data[key]\n\nprices = ReadThrough({\"чай\": 90}.get)\nprint(prices.get(\"чай\"))                    # 90\n```\nДанные движутся так же, как в Cache-Aside, разница в том, **кто** знает про базу. Плюс — правила чтения в одном месте. Вы уже видели такой кэш: `lru_cache` — это Read-Through для функции.\n\n### Write-Through: запись в оба места\nПри изменении кэш **сразу** пишет и в базу, и к себе. Ответ приходит, когда готово и то и другое.\n- Плюс: после записи чтение попадает в кэш и видит новое.\n- Минус: запись медленнее, и в кэш попадает то, что, может быть, никто не прочитает.\n- Две записи не атомарны: если база отказала, в кэш писать нельзя.\n\n### Write-Behind: база потом\nКэш принимает запись, сразу отвечает «готово», а в базу пишет позже, обычно пачкой:\n```python\nclass WriteBehind:\n    def __init__(self, db):\n        self._db, self._data, self._dirty = db, {}, set()\n\n    def put(self, key, value):\n        self._data[key] = value\n        self._dirty.add(key)                # надо сохранить позже\n\n    def flush(self):\n        for key in sorted(self._dirty):\n            self._db[key] = self._data[key]\n            print(\"пишу в базу\", key, self._data[key])\n        self._dirty.clear()\n\nviews = WriteBehind({})\nfor count in range(1, 1001):\n    views.put(\"страница\", count)\nviews.flush()                               # пишу в базу страница 1000\n```\nТысяча изменений превратилась в одну запись. Цена — **потеря данных**: если кэш упал до `flush`, всё несохранённое пропало. Годится для счётчиков просмотров, но не для денег.\n\n### Как выбрать\n```text\nCache-Aside     обычный выбор, много чтений\nRead-Through    то же, но загрузка спрятана внутри кэша\nWrite-Through   записанное сразу читают, запись может быть медленнее\nWrite-Behind    очень много записей, малую потерю можно простить\n```\n\n## Redis: общий кэш и не только\n**Redis** — отдельная программа, которая хранит данные в памяти и отвечает по сети. Основные команды для кэша:\n```text\nSET price:7 120 EX 60      записать на 60 секунд\nGET price:7                прочитать\nTTL price:7                сколько осталось: -1 — срока нет, -2 — ключа нет\nDEL price:7                удалить\nINCR views:7               увеличить счётчик на 1, неделимо\nSET lock:7 x NX EX 10      записать, только если ключа ещё нет\n```\nОбычный `SET` без `EX` **снимает** прежний срок: ключ станет вечным.\n\nВ Python используют библиотеку `redis`. Она хранит строки и байты, поэтому словарь превращают в JSON:\n```python\nimport json\n\ndef get_product(r, product_id, load):       # r = redis.Redis(decode_responses=True)\n    key = f\"product:{product_id}\"\n    saved = r.get(key)\n    if saved is not None:\n        return json.loads(saved)\n    product = load(product_id)\n    r.set(key, json.dumps(product), ex=300)\n    return product\n```\nКроме строк есть списки, множества, хеши (словари внутри ключа), сортированные множества для рейтингов и потоки.\n\nПамять ограничивают настройкой `maxmemory`, а правило вытеснения — `maxmemory-policy`. По умолчанию стоит `noeviction`: когда память кончилась, Redis отвечает **ошибкой** на запись. Для кэша выбирают `allkeys-lru` или `allkeys-lfu`. Вытеснение там приблизительное: Redis сравнивает несколько случайных ключей, а не все.\n\nRedis умеет сохранять данные на диск, но для кэша это не обязательно. Помните: кэш может исчезнуть в любую секунду. Программа должна пережить это, пусть и медленнее. Поэтому ставьте короткий таймаут и при ошибке Redis идите в базу.\n\n## Memcached: просто кэш\n**Memcached** старше и проще. Это большая хеш-таблица в памяти: ключ до 250 байт, значение — набор байтов, по умолчанию до 1 МБ. Ни списков, ни сохранения на диск.\n- Он использует **несколько потоков**, поэтому хорошо загружает многоядерный сервер.\n- Серверы ничего не знают друг о друге, ключи между ними распределяет **клиент**.\n- Вытеснение похоже на LRU, после перезапуска всё пусто.\n\nВыбирайте Memcached для простого большого кэша готовых кусков. Если нужны счётчики с рейтингом, блокировки, очереди или сохранение — берите Redis. Чаще выбирают его: одна программа решает больше задач.\n\n## Лавина запросов\nГлавная страница лежит в кэше и читается тысячу раз в секунду. Срок вышел. Тысяча запросов **одновременно** видит промах, и все идут в базу с одним и тем же тяжёлым запросом. База не справляется, ответы задерживаются, промахов ещё больше. Это **лавина запросов** (cache stampede).\n\nЗащита первая — **один за всех**. Загружает только тот, кто взял блокировку, остальные ждут и берут готовое:\n```python\nimport threading, time\n\ncache, lock, loads = {}, threading.Lock(), []\n\ndef get_page():\n    if \"page\" not in cache:\n        with lock:\n            if \"page\" not in cache:         # проверяем ещё раз\n                time.sleep(0.05)            # тяжёлый запрос\n                loads.append(1)\n                cache[\"page\"] = \"готово\"\n    return cache[\"page\"]\n\nthreads = [threading.Thread(target=get_page) for _ in range(20)]\nfor thread in threads:\n    thread.start()\nfor thread in threads:\n    thread.join()\nprint(\"загрузок:\", len(loads))              # загрузок: 1\n```\nВторая проверка обязательна: пока поток ждал блокировку, другой уже всё загрузил. Такая блокировка действует внутри одного процесса. Между серверами используют `SET ... NX EX` в Redis, срок нужен, чтобы упавший процесс не держал её вечно.\n\nЗащита вторая — **разброс сроков**. Если сто ключей записали вместе с TTL 300, они и истекут вместе. Добавьте случайность: `ttl = 300 + random.randint(0, 60)`.\n\nЗащита третья — **старое, пока готовится новое**. Устаревшую копию ещё немного отдают, а обновляет её один запрос или фоновая задача.\n\nПохожая беда — запросы к тому, чего **нет**. Кэш пуст, и каждый раз спрашивают базу. Запоминайте и ответ «не найдено», но на короткий срок.\n\n## Типичные ошибки\n- Ключ удаляют раньше записи в базу или до окончания транзакции.\n- Полагаются только на события и не ставят TTL.\n- У Redis оставили `noeviction` — однажды записи начинают падать с ошибкой.\n- Данные хранятся **только** в кэше.\n- Формат значения изменили, а версию в ключе — нет: новая программа читает старый JSON.\n\n## Итоги\n- LRU выбрасывает давно не использованное, LFU — редко используемое.\n- Сброс бывает по времени, событию, версии и метке, TTL нужен как страховка.\n- Cache-Aside: база, затем удаление ключа. Read-Through прячет загрузку.\n- Write-Through пишет сразу в оба места, Write-Behind — в базу позже и может потерять данные.\n- Redis умеет больше, Memcached проще.\n- От лавины спасают блокировка, разброс сроков и временная выдача старого.",
  "tasks": [
   {
    "q": "Напишите LRU-кэш и выполните команды.\n\nКоманды: put ключ значение — записать или заменить; get ключ — прочитать. Обе операции считаются обращением к ключу. Если после записи ключей стало больше предела, удаляется тот, к которому дольше всего не обращались.\n\nВходные данные:\nВ первой строке — предел, целое число от 1 до 100.\nВо второй — целое число n (от 1 до 200). Далее n команд. Ключи и значения — слова.\n\nВыходные данные:\nДля get — значение или «нет». Если команда put вытеснила ключ — строка «вытеснен ключ», иначе для put ничего не выводится.\nВ последней строке — ключи от самого давнего к самому свежему через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import OrderedDict\n\nclass LRU:\n    def __init__(self, size):\n        self.size = size\n        self.data = OrderedDict()\n\n    def get(self, key):\n        if key not in self.data:\n            return None\n        self.data.move_to_end(key)\n        return self.data[key]\n\n    def put(self, key, value):\n        self.data[key] = value\n        self.data.move_to_end(key)\n        if len(self.data) > self.size:\n            return self.data.popitem(last=False)[0]\n        return None\n\ncache = LRU(int(input()))\nfor _ in range(int(input())):\n    command, key, *value = input().split()\n    if command == \"get\":\n        print(cache.get(key) or \"нет\")\n    else:\n        victim = cache.put(key, value[0])\n        if victim is not None:\n            print(\"вытеснен\", victim)\nprint(*cache.data)",
    "method": "Порядок ключей в OrderedDict и есть порядок обращений: свежие в конце. При замене значения ключ сам не переместится, поэтому move_to_end нужен и в put. Второй тест проверяет именно это.",
    "tests": [
     {
      "input": "2\n5\nput a 1\nput b 2\nget a\nput c 3\nget b",
      "expected": "1\nвытеснен b\nнет\na c"
     },
     {
      "input": "2\n4\nput a 1\nput b 2\nput a 9\nput c 3",
      "expected": "вытеснен b\na c"
     },
     {
      "input": "1\n3\nget x\nput x 5\nget x",
      "expected": "нет\n5\nx"
     }
    ]
   },
   {
    "q": "Сравните LRU и LFU на одном журнале обращений. При промахе ключ загружают и кладут в кэш, при нехватке места один ключ вытесняют.\n\nLFU вытесняет ключ с наименьшим числом обращений, а при равенстве — тот из них, к которому дольше не обращались. Загрузка считается первым обращением. Счётчик вытесненного ключа забывается.\n\nВходные данные:\nВ первой строке — размер кэша, целое число от 1 до 100.\nВо второй — ключи обращений через пробел (от 1 до 1000 слов).\n\nВыходные данные:\nТри строки: «LRU: » и число попаданий; «LFU: » и число попаданий; название лучшего или слово «поровну».",
    "lang": "python",
    "starter": "",
    "solution": "def run(size, keys, victim_rule):\n    last, count, hits = {}, {}, 0\n    for moment, key in enumerate(keys):\n        if key in last:\n            hits += 1\n        elif len(last) >= size:\n            victim = min(last, key=lambda item: victim_rule(last[item], count[item]))\n            del last[victim], count[victim]\n        last[key] = moment\n        count[key] = count.get(key, 0) + 1\n    return hits\n\nsize = int(input())\nkeys = input().split()\nlru = run(size, keys, lambda last, count: last)\nlfu = run(size, keys, lambda last, count: (count, last))\nprint(\"LRU:\", lru)\nprint(\"LFU:\", lfu)\nprint(\"поровну\" if lru == lfu else \"LRU\" if lru > lfu else \"LFU\")",
    "method": "Кэши отличаются только правилом выбора жертвы, поэтому правило передано стратегией. Для LFU сравниваем кортеж: сначала частоту, затем давность. В первом тесте горячий ключ переживает разовый обход только при LFU. Во втором интерес сменился, и LFU держится за старое.",
    "tests": [
     {
      "input": "2\nh h h x y z h",
      "expected": "LRU: 2\nLFU: 3\nLFU"
     },
     {
      "input": "2\na a a b c b c b c",
      "expected": "LRU: 6\nLFU: 2\nLRU"
     },
     {
      "input": "3\na b c a b c",
      "expected": "LRU: 3\nLFU: 3\nпоровну"
     }
    ]
   },
   {
    "q": "Напишите сброс кэша после изменения товара по стратегии Cache-Aside.\n\nЧто нужно написать:\nФункцию rename(r, db, product_id, name), где r — клиент Redis, db — репозиторий.\nСначала вызов db.set_name(product_id, name), затем db.commit(), и только потом удаление ключа product:номер методом delete у r. Записывать новое значение в кэш не нужно.",
    "lang": "text",
    "starter": "def rename(r, db, product_id, name):\n    r.delete(f\"product:{product_id}\")\n    db.set_name(product_id, name)\n    db.commit()",
    "solution": "def rename(r, db, product_id, name):\n    db.set_name(product_id, name)\n    db.commit()\n    r.delete(f\"product:{product_id}\")",
    "method": "Если удалить ключ до commit, другой процесс прочитает из базы ещё старое имя и положит его в кэш уже после удаления. Тогда старое имя останется до конца TTL. Если commit выбросит исключение, до удаления дело не дойдёт, и это правильно: данные не изменились.",
    "tests": [
     {
      "check": "has(/def rename\\(\\s*r\\s*,\\s*db\\s*,\\s*product_id\\s*,\\s*name\\s*\\)/) && has(/db\\.set_name\\(\\s*product_id\\s*,\\s*name\\s*\\)[\\s\\S]*db\\.commit\\(\\s*\\)/)",
      "label": "Имя меняется и фиксируется в базе"
     },
     {
      "check": "has(/db\\.commit\\(\\s*\\)[\\s\\S]*\\br\\.delete\\(/) && !has(/\\br\\.delete\\([\\s\\S]*db\\.commit\\(/)",
      "label": "Ключ удаляется после commit, а не раньше"
     },
     {
      "check": "has(/f[\"']product:\\{\\s*product_id\\s*\\}[\"']|[\"']product:[\"']\\s*\\+\\s*str\\(\\s*product_id\\s*\\)|[\"']product:\\{\\}[\"']\\.format\\(\\s*product_id\\s*\\)/) && !has(/\\br\\.(set|setex|hset|mset)\\(/)",
      "label": "Ключ построен верно, новое значение в кэш не пишется"
     }
    ]
   },
   {
    "q": "Напишите сброс по меткам. Каждую страницу кладут в кэш вместе с метками, например «товар7» и «каталог». Команда сброса метки удаляет все страницы с этой меткой.\n\nКоманды: put страница метка1 метка2 ... — сохранить (повторная запись полностью заменяет прежние метки); drop метка — сбросить; get страница — проверить.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд. Меток у страницы от 1 до 10.\n\nВыходные данные:\nДля get — «есть» или «нет». Для drop — удалённые страницы по алфавиту через пробел или знак «-», если удалять нечего.",
    "lang": "python",
    "starter": "",
    "solution": "pages = {}\nby_tag = {}\n\ndef remove(page):\n    for tag in pages.pop(page, ()):\n        by_tag[tag].discard(page)\n\nfor _ in range(int(input())):\n    command, name, *tags = input().split()\n    if command == \"put\":\n        remove(name)\n        pages[name] = tags\n        for tag in tags:\n            by_tag.setdefault(tag, set()).add(name)\n    elif command == \"drop\":\n        victims = sorted(by_tag.get(name, ()))\n        for page in victims:\n            remove(page)\n        print(\" \".join(victims) or \"-\")\n    else:\n        print(\"есть\" if name in pages else \"нет\")",
    "method": "Обратный словарь «метка — страницы» позволяет не перебирать весь кэш. Самое трудное — держать обе стороны согласованными: при замене и удалении страницу убирают из всех её меток. Функция sorted создаёт новый список, поэтому множество можно менять во время цикла.",
    "tests": [
     {
      "input": "7\nput /чай товар7 каталог\nput /мёд товар8 каталог\ndrop товар7\nget /чай\nget /мёд\ndrop каталог\ndrop каталог",
      "expected": "/чай\nнет\nесть\n/мёд\n-"
     },
     {
      "input": "4\nput /a t1\nput /a t2\ndrop t1\nget /a",
      "expected": "-\nесть"
     },
     {
      "input": "3\nput /b x\nput /a x y\ndrop x",
      "expected": "/a /b"
     }
    ]
   },
   {
    "q": "Сравните стратегии записи по журналу. Посчитайте, сколько раз программа обратилась к базе, и какие данные пропадут при аварии.\n\nВсе стратегии читают одинаково: при промахе значение берут из базы (одно чтение) и кладут в кэш, даже если в базе ничего нет.\naside — запись идёт в базу, ключ удаляется из кэша.\nthrough — запись идёт в базу и в кэш.\nbehind — запись идёт только в кэш, ключ помечается несохранённым. По команде flush каждый помеченный ключ записывается в базу один раз. Для остальных стратегий flush ничего не делает.\nПосле последней команды происходит авария: кэш исчезает.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 200). Далее n команд: «read ключ», «write ключ» или «flush».\n\nВыходные данные:\nТри строки для aside, through и behind в этом порядке: название, число чтений из базы, число записей в базу, число ключей, последнее изменение которых потеряно, — через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "def simulate(strategy, commands):\n    reads = writes = 0\n    cache, dirty = set(), set()\n    for command, *key in commands:\n        if command == \"read\":\n            if key[0] not in cache:\n                reads += 1\n                cache.add(key[0])\n        elif command == \"flush\":\n            writes += len(dirty)\n            dirty.clear()\n        elif strategy == \"behind\":\n            cache.add(key[0])\n            dirty.add(key[0])\n        else:\n            writes += 1\n            if strategy == \"aside\":\n                cache.discard(key[0])\n            else:\n                cache.add(key[0])\n    return reads, writes, len(dirty)\n\ncommands = [input().split() for _ in range(int(input()))]\nfor strategy in (\"aside\", \"through\", \"behind\"):\n    print(strategy, *simulate(strategy, commands))",
    "method": "Значения здесь не важны, достаточно множеств ключей. Первый тест показывает суть: write-behind сократил четыре записи до двух, но последняя пропала вместе с кэшем. Записанные после flush ключи снова становятся несохранёнными.",
    "tests": [
     {
      "input": "8\nwrite a\nwrite a\nread a\nread a\nwrite b\nflush\nwrite a\nread a",
      "expected": "aside 2 4 0\nthrough 0 4 0\nbehind 0 2 1"
     },
     {
      "input": "3\nread x\nread x\nflush",
      "expected": "aside 1 0 0\nthrough 1 0 0\nbehind 1 0 0"
     },
     {
      "input": "4\nwrite a\nwrite b\nwrite c\nflush",
      "expected": "aside 0 3 0\nthrough 0 3 0\nbehind 0 3 0"
     }
    ]
   },
   {
    "q": "Напишите маленький Redis для кэша. Время передаётся в командах.\n\nКоманды:\nSET ключ значение — записать без срока (прежний срок снимается); SET ключ значение EX секунды — записать со сроком; SET ключ значение NX EX секунды — записать со сроком, только если ключа нет;\nGET ключ; DEL ключ; INCR ключ — увеличить число на 1 (нет ключа — считать нулём), срок сохраняется; TTL ключ.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк: момент времени (целые числа по неубыванию) и команда. Ключи и значения — слова, INCR применяют только к целым числам. Сроки — целые от 1 до 10000. Ключ со сроком s, записанный в момент t, существует до момента t + s, не включая его.\n\nВыходные данные:\nSET — «OK» или «(nil)», если NX не разрешил запись. GET — значение или «(nil)». DEL — 1, если ключ был, иначе 0. INCR — новое число. TTL — оставшиеся секунды, −1 (пишется -1), если срока нет, или -2, если ключа нет.",
    "lang": "python",
    "starter": "",
    "solution": "data = {}\nexpires = {}\n\ndef clean(key, now):\n    if key in expires and now >= expires[key]:\n        del data[key], expires[key]\n\ndef set_key(key, now, value, *options):\n    if \"NX\" in options and key in data:\n        return \"(nil)\"\n    data[key] = value\n    expires.pop(key, None)\n    if \"EX\" in options:\n        expires[key] = now + int(options[-1])\n    return \"OK\"\n\ndef get_key(key, now):\n    return data.get(key, \"(nil)\")\n\ndef delete(key, now):\n    expires.pop(key, None)\n    return 0 if data.pop(key, None) is None else 1\n\ndef incr(key, now):\n    data[key] = str(int(data.get(key, 0)) + 1)\n    return data[key]\n\ndef ttl(key, now):\n    if key not in data:\n        return -2\n    return expires[key] - now if key in expires else -1\n\nCOMMANDS = {\"SET\": set_key, \"GET\": get_key, \"DEL\": delete, \"INCR\": incr, \"TTL\": ttl}\nfor _ in range(int(input())):\n    moment, command, key, *args = input().split()\n    now = int(moment)\n    clean(key, now)\n    print(COMMANDS[command](key, now, *args))",
    "method": "Просроченный ключ удаляется лениво, перед каждой командой, которая его касается. Тогда остальной код о сроках почти не думает. Обратите внимание: обычный SET снимает срок, а INCR — нет. На этом построен счётчик запросов за минуту: первый INCR создаёт ключ, срок ему задают один раз.",
    "tests": [
     {
      "input": "8\n0 SET a 5 EX 10\n3 INCR a\n4 TTL a\n9 GET a\n10 GET a\n10 TTL a\n11 INCR a\n12 TTL a",
      "expected": "OK\n6\n6\n6\n(nil)\n-2\n1\n-1"
     },
     {
      "input": "6\n0 SET lock me NX EX 5\n1 SET lock you NX EX 5\n5 SET lock you NX EX 5\n6 TTL lock\n6 DEL lock\n6 DEL lock",
      "expected": "OK\n(nil)\nOK\n4\n1\n0"
     },
     {
      "input": "4\n0 SET k v EX 5\n1 SET k w\n100 GET k\n100 TTL k",
      "expected": "OK\nOK\nw\n-1"
     }
    ]
   },
   {
    "q": "Покажите, как блокировка спасает от лавины. Одна страница лежит в кэше ttl секунд с момента окончания загрузки, загрузка длится load секунд.\n\nБез защиты каждый запрос, который не нашёл годной копии, начинает свою загрузку. Каждая законченная загрузка кладёт в кэш новую копию.\nС блокировкой запрос, который не нашёл копии, начинает загрузку, только если она ещё не идёт; иначе он ждёт её окончания и получает готовое.\nЗагрузка, начатая в момент t, заканчивается в t + load; в этот момент копия уже доступна. Копия годна, пока с её появления прошло меньше ttl.\n\nВходные данные:\nВ первой строке — целые числа ttl и load (от 1 до 1000).\nВо второй — моменты запросов по неубыванию, целые числа (от 1 до 200 чисел). Вначале кэш пуст.\n\nВыходные данные:\nДве строки: «без защиты: » и число загрузок; «с блокировкой: » и число загрузок.\nВ третьей строке — «дольше всех ждали: » и наибольшее время ответа при блокировке (ответ из кэша занимает 0 секунд).",
    "lang": "python",
    "starter": "",
    "solution": "def without_lock(times, ttl, load):\n    finished = []\n    for now in times:\n        fresh = any(end <= now < end + ttl for end in finished)\n        if not fresh:\n            finished.append(now + load)\n    return len(finished)\n\ndef with_lock(times, ttl, load):\n    loads = longest = 0\n    ready = None\n    for now in times:\n        if ready is None or now >= ready + ttl:\n            loads += 1\n            ready = now + load\n        longest = max(longest, ready - now)\n    return loads, longest\n\nttl, load = map(int, input().split())\ntimes = list(map(int, input().split()))\nloads, longest = with_lock(times, ttl, load)\nprint(\"без защиты:\", without_lock(times, ttl, load))\nprint(\"с блокировкой:\", loads)\nprint(\"дольше всех ждали:\", longest)",
    "method": "При блокировке достаточно помнить момент готовности последней загрузки. Если он в будущем, запрос ждёт; если в прошлом и срок не вышел, отвечает сразу. Разность ready - now для готовой копии отрицательная или нулевая, поэтому начальный ноль в longest не портится.",
    "tests": [
     {
      "input": "10 3\n0 1 2 3 12 13 13 14 16",
      "expected": "без защиты: 4\nс блокировкой: 2\nдольше всех ждали: 3"
     },
     {
      "input": "5 1\n0 1 2 3",
      "expected": "без защиты: 1\nс блокировкой: 1\nдольше всех ждали: 1"
     },
     {
      "input": "100 50\n0 0 0 0 10",
      "expected": "без защиты: 5\nс блокировкой: 1\nдольше всех ждали: 50"
     }
    ]
   },
   {
    "q": "Запишите команды Redis для кэша курса валют и блокировки.\n\nЧто нужно написать:\nЧетыре команды, каждая на своей строке, в таком порядке.\nЗаписать в ключ rate:usd значение 90 на 300 секунд.\nУзнать, сколько секунд осталось ключу rate:usd.\nЗаписать в ключ lock:rate значение w1 на 10 секунд, но только если такого ключа ещё нет.\nУдалить ключ lock:rate.",
    "lang": "text",
    "starter": "",
    "solution": "SET rate:usd 90 EX 300\nTTL rate:usd\nSET lock:rate w1 NX EX 10\nDEL lock:rate",
    "method": "Команды Redis не зависят от регистра, а порядок NX и EX может быть любым. Запись со сроком делают одной командой. Если разделить её на SET и EXPIRE, программа может упасть между ними, и ключ останется навсегда. В настоящей блокировке перед удалением проверяют, что значение ключа своё: чужую блокировку снимать нельзя.",
    "tests": [
     {
      "check": "lines.length === 4 && /^(redis-cli\\s+)?(set\\s+[\"']?rate:usd[\"']?\\s+[\"']?90[\"']?\\s+(ex\\s+300|px\\s+300000)|setex\\s+[\"']?rate:usd[\"']?\\s+300\\s+[\"']?90[\"']?)$/i.test(lines[0].trim()) && /^(redis-cli\\s+)?ttl\\s+[\"']?rate:usd[\"']?$/i.test(lines[1].trim())",
      "label": "Курс записан на 300 секунд, срок запрошен"
     },
     {
      "check": "lines.length === 4 && /^(redis-cli\\s+)?set\\s+[\"']?lock:rate[\"']?\\s+[\"']?w1[\"']?\\s+(nx\\s+(ex\\s+10|px\\s+10000)|(ex\\s+10|px\\s+10000)\\s+nx)$/i.test(lines[2].trim())",
      "label": "Блокировка со сроком и условием NX"
     },
     {
      "check": "lines.length === 4 && /^(redis-cli\\s+)?(del|unlink)\\s+[\"']?lock:rate[\"']?$/i.test(lines[3].trim())",
      "label": "Блокировка удалена"
     }
    ]
   },
   {
    "q": "Проверьте сброс по версии. Страницы каталога хранятся под ключом, в который входит номер версии раздела. При изменении товара версия его раздела увеличивается на 1, а сами записи не удаляются. Когда записей становится больше предела, удаляется самая старая по времени добавления.\n\nВходные данные:\nВ первой строке — предел числа записей, целое от 1 до 100.\nВо второй — целое число n (от 1 до 200). Далее n команд: «page раздел номер» — открыть страницу (при промахе она загружается и добавляется в кэш), «edit раздел» — изменить товар. Версии начинаются с 1.\n\nВыходные данные:\nДля page — ключ вида раздел:v1:номер и слово hit или miss через пробел.\nВ последней строке — два числа через пробел: сколько записей в кэше и сколько из них мусор, то есть записи со старой версией.",
    "lang": "python",
    "starter": "",
    "solution": "limit = int(input())\nversions = {}\ncache = {}\nfor _ in range(int(input())):\n    command, section, *page = input().split()\n    version = versions.setdefault(section, 1)\n    if command == \"edit\":\n        versions[section] += 1\n        continue\n    key = f\"{section}:v{version}:{page[0]}\"\n    if key in cache:\n        print(key, \"hit\")\n        continue\n    print(key, \"miss\")\n    cache[key] = (section, version)\n    if len(cache) > limit:\n        del cache[next(iter(cache))]\ngarbage = sum(versions[section] != version for section, version in cache.values())\nprint(len(cache), garbage)",
    "method": "Сброс любого числа страниц стоит одно увеличение счётчика. Плата — мусор: старые записи занимают место, пока их не вытеснят, и могут вытеснить нужные. Обычный словарь помнит порядок добавления, поэтому next(iter(cache)) — самая старая запись. При попадании её место не меняется: это правило FIFO, а не LRU.",
    "tests": [
     {
      "input": "10\n6\npage чай 1\npage чай 2\npage чай 1\nedit чай\npage чай 1\npage мёд 1",
      "expected": "чай:v1:1 miss\nчай:v1:2 miss\nчай:v1:1 hit\nчай:v2:1 miss\nмёд:v1:1 miss\n4 2"
     },
     {
      "input": "2\n5\npage a 1\npage a 2\npage a 1\npage a 3\npage a 1",
      "expected": "a:v1:1 miss\na:v1:2 miss\na:v1:1 hit\na:v1:3 miss\na:v1:1 miss\n2 0"
     },
     {
      "input": "1\n3\nedit x\npage x 1\nedit x",
      "expected": "x:v2:1 miss\n1 1"
     }
    ]
   },
   {
    "q": "Найдите, при каком порядке действий в кэше остаётся старое значение. Два процесса работают одновременно, и их шаги перемешаны. В начале в базе лежит значение old, кэш пуст.\n\nПисатель меняет значение на new. Его шаги: DB — записать new в базу, DEL — удалить ключ из кэша. Забывчивый писатель делает только шаг DB.\nЧитатель выполняет: GET — посмотреть в кэш (если ключ есть, он запоминает значение, и следующие два шага ничего не делают); READ — прочитать базу; SET — положить прочитанное в кэш.\n\nВходные данные:\nВ первой строке — шаги писателя: «DB DEL», «DEL DB» или «DB».\nЧитатель всегда идёт в порядке GET READ SET.\n\nВыходные данные:\nПереберите все способы перемешать шаги, сохраняя порядок внутри каждого процесса. Выведите те, после которых в кэше лежит old, а в базе new: шаги через пробел, по одному способу на строке, по алфавиту строк.\nВ последней строке — «плохих: a из b», где b — число всех способов.\n\nЗатем программа повторяет то же самое для читателя, который начинает, когда в кэше уже лежит old, и печатает только строку «с копией: a из b».",
    "lang": "python",
    "starter": "",
    "solution": "from itertools import combinations\n\ndef orders(writer, reader):\n    total = len(writer) + len(reader)\n    for places in combinations(range(total), len(writer)):\n        left, right = iter(writer), iter(reader)\n        yield [next(left) if i in places else next(right) for i in range(total)]\n\ndef is_bad(steps, cached):\n    base, cache, value, hit = \"old\", cached, None, False\n    for step in steps:\n        if step == \"DB\":\n            base = \"new\"\n        elif step == \"DEL\":\n            cache = None\n        elif step == \"GET\":\n            hit = cache is not None\n        elif not hit and step == \"READ\":\n            value = base\n        elif not hit and step == \"SET\":\n            cache = value\n    return cache == \"old\"\n\nwriter = input().split()\nvariants = list(orders(writer, [\"GET\", \"READ\", \"SET\"]))\nbad = sorted(\" \".join(steps) for steps in variants if is_bad(steps, None))\nfor line in bad:\n    print(line)\nprint(f\"плохих: {len(bad)} из {len(variants)}\")\ncount = sum(is_bad(steps, \"old\") for steps in variants)\nprint(f\"с копией: {count} из {len(variants)}\")",
    "method": "Способ перемешать задаётся выбором мест для шагов писателя: для двух шагов это 2 места из 5, всего 10 вариантов. При верном порядке плох только один случай: читатель прочитал базу до записи, а сохранил копию после удаления. Он возможен лишь при медленном читателе, и от него страхует TTL. При обратном порядке плохих вариантов в несколько раз больше. А если ключ совсем не удалять, старая копия остаётся всегда.",
    "tests": [
     {
      "input": "DB DEL",
      "expected": "GET READ DB DEL SET\nплохих: 1 из 10\nс копией: 0 из 10"
     },
     {
      "input": "DEL DB",
      "expected": "DEL GET READ DB SET\nDEL GET READ SET DB\nGET DEL READ DB SET\nGET DEL READ SET DB\nGET READ DEL DB SET\nGET READ DEL SET DB\nплохих: 6 из 10\nс копией: 2 из 10"
     },
     {
      "input": "DB",
      "expected": "GET READ DB SET\nGET READ SET DB\nплохих: 2 из 4\nс копией: 4 из 4"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какую запись выбрасывает LRU?",
    "o": [
     "К которой обращались реже всего",
     "К которой дольше всего не обращались",
     "Которая занимает больше всего места",
     "Которую добавили самой последней"
    ],
    "a": 1,
    "e": "LRU смотрит на давность последнего обращения, а не на их число."
   },
   {
    "q": "В чём слабое место LFU?",
    "o": [
     "Разовый обход вытесняет все горячие записи",
     "Он не может хранить больше 128 записей",
     "Бывшие популярные записи долго не уходят",
     "Он требует отдельного сервера с базой"
    ],
    "a": 2,
    "e": "Большой старый счётчик защищает запись, которая уже никому не нужна. Поэтому счётчики постепенно уменьшают."
   },
   {
    "q": "Что делают при записи в стратегии Cache-Aside?",
    "o": [
     "Удаляют ключ из кэша, затем пишут в базу",
     "Пишут только в кэш, а базу обновляют позже",
     "Пишут в кэш, а базу не меняют совсем",
     "Пишут в базу, затем удаляют ключ из кэша"
    ],
    "a": 3,
    "e": "Обратный порядок даёт другому процессу время вернуть в кэш старое значение."
   },
   {
    "q": "Почему ключ удаляют, а не записывают новое значение?",
    "o": [
     "Удаление всегда быстрее записи в тысячу раз",
     "Две одновременные записи могут лечь в разном порядке",
     "Redis не умеет изменять существующие ключи",
     "Новое значение нельзя превратить в JSON"
    ],
    "a": 1,
    "e": "После удаления следующий читатель возьмёт настоящее значение из базы."
   },
   {
    "q": "Чем Read-Through отличается от Cache-Aside?",
    "o": [
     "При промахе программа сообщает об ошибке",
     "Данные никогда не попадают в кэш",
     "При промахе в источник идёт сам кэш",
     "Запись выполняется только ночью"
    ],
    "a": 2,
    "e": "Данные движутся одинаково, но загрузка спрятана внутри кэша."
   },
   {
    "q": "Чем рискует Write-Behind?",
    "o": [
     "Замедлить каждую запись вдвое",
     "Показать пользователю чужие данные",
     "Потерять записи, не попавшие в базу",
     "Увеличить число записей в базу"
    ],
    "a": 2,
    "e": "Кэш отвечает «готово» раньше, чем данные сохранены надёжно."
   },
   {
    "q": "Что делает Redis с политикой noeviction, когда память кончилась?",
    "o": [
     "Удаляет самые редкие ключи",
     "Отвечает ошибкой на команды записи",
     "Удаляет самые старые ключи",
     "Переносит все ключи на диск"
    ],
    "a": 1,
    "e": "Это значение по умолчанию, для кэша выбирают политику с вытеснением."
   },
   {
    "q": "Когда достаточно Memcached?",
    "o": [
     "Когда нужны рейтинги и сортировка",
     "Когда данные должны пережить перезапуск",
     "Когда нужен простой кэш готовых кусков",
     "Когда нужен поток событий с группами"
    ],
    "a": 2,
    "e": "Он хранит только байты по ключу, зато прост и использует несколько потоков."
   },
   {
    "q": "Что такое лавина запросов?",
    "o": [
     "Кэш отвечает быстрее, чем успевает база",
     "Программа пишет один ключ в два хранилища",
     "Сервер получает запросы в обратном порядке",
     "Многие запросы разом загружают один истёкший ключ"
    ],
    "a": 3,
    "e": "Помогают блокировка, разброс сроков и выдача старой копии на время обновления."
   },
   {
    "q": "Зачем к TTL прибавляют случайное число секунд?",
    "o": [
     "Чтобы ключи нельзя было угадать",
     "Чтобы ключи не истекали все одновременно",
     "Чтобы копии хранились как можно дольше",
     "Чтобы Redis быстрее находил ключи"
    ],
    "a": 1,
    "e": "Записанные вместе ключи с одинаковым сроком вместе и исчезнут, и база получит всю нагрузку сразу."
   }
  ]
 },
 {
  "id": "ar-4-3",
  "body": "## Зачем нужна очередь\nПокупатель нажал «Оформить заказ». Магазину надо сохранить заказ, отправить письмо, сообщить складу и начислить баллы. Если делать всё сразу, человек ждёт сумму всех времён. А если почтовый сервер не отвечает, падает и весь заказ, хотя письмо — дело второстепенное.\n\n**Очередь сообщений** разрывает эту связь. Магазин сохраняет заказ, кладёт в очередь записку «заказ 1058 создан» и сразу отвечает покупателю. Письмо отправит другая программа, когда дойдут руки. Это похоже на ресторан: официант вешает заказ на доску и идёт к следующему столику, а не стоит у плиты.\n\nЧто это даёт:\n- **быстрый ответ**: медленная работа ушла за кадр;\n- **независимость**: сервис писем упал — записки подождут;\n- **сглаживание**: пришла тысяча заказов за минуту, а обработчик берёт их в своём темпе;\n- **масштаб**: не успеваем — запускаем ещё обработчиков.\n\nЦена тоже есть. Результат появится не сразу, программ становится больше, сообщение может прийти дважды. Если ответ нужен немедленно (хватает ли денег на карте), очередь не подходит: спросите прямо.\n\n## Участники\n### Producers — отправители\n**Producer** (производитель) создаёт сообщение и отправляет его. Кто и когда его обработает, он не знает.\n\n### Consumers — получатели\n**Consumer** (потребитель) берёт сообщения и делает работу. Если у одной очереди несколько потребителей, они делят работу: каждое сообщение достаётся одному из них. Это называют **конкурирующими потребителями**.\n\n### Brokers — посредники\n**Broker** (брокер) — отдельная программа, которая принимает, хранит и раздаёт сообщения. Примеры: RabbitMQ, ActiveMQ, облачная Amazon SQS.\n\nСамо сообщение — это байты, обычно JSON. Кладите туда **номер** и нужные данные, а не огромный файл: файл сохраните в хранилище и передайте ссылку. Ещё полезны уникальный `id` и время создания.\n```python\nimport json\nfrom collections import deque\n\nqueue = deque()                       # пока брокер — просто очередь в памяти\n\ndef produce(event_id, order):\n    queue.append(json.dumps({\"id\": event_id, \"type\": \"order.created\", \"order\": order}))\n\ndef consume(worker):\n    message = json.loads(queue.popleft())\n    print(worker, \"взял заказ\", message[\"order\"])\n\nfor number in (1058, 1059, 1060):\n    produce(f\"e-{number}\", number)\nconsume(\"почта-1\")     # почта-1 взял заказ 1058\nconsume(\"почта-2\")     # почта-2 взял заказ 1059\nprint(len(queue))      # 1\n```\n\n## Message Queues: скорость и накопление\nОчередь живёт, пока вход в среднем медленнее выхода. Пришло 100 сообщений в секунду, один обработчик успевает 30 — нужно минимум 4. Иначе **накопление** (backlog) растёт без конца.\n```python\nimport math\n\nincoming, one_worker = 100, 30\nprint(math.ceil(incoming / one_worker))      # 4 — столько обработчиков нужно\n\nbacklog = 6000                               # скопилось за время аварии\nfree_speed = 4 * one_worker - incoming       # запас скорости\nprint(backlog // free_speed, \"секунд\")       # 300 секунд\n```\nОчередь не ускоряет работу, она лишь переносит её во времени. Поэтому следят за двумя числами: длиной очереди и **возрастом самого старого сообщения**. Второе честнее: оно прямо говорит, на сколько мы отстали.\n\n## Message Acknowledgment — подтверждение\nОбработчик взял сообщение и упал. Если брокер уже стёр его, работа потеряна. Поэтому стирают не при выдаче, а после **подтверждения** (ack, acknowledgment). У сообщения три положения:\n- **ready** — ждёт в очереди;\n- **unacked** — выдано, но не подтверждено;\n- удалено — пришёл ack.\n\nСоединение оборвалось до ack — брокер возвращает сообщение в очередь и отдаёт другому.\n```python\nfrom collections import deque\n\nclass Broker:\n    def __init__(self):\n        self.ready = deque()\n        self.unacked = {}\n\n    def send(self, message):\n        self.ready.append(message)\n\n    def get(self, worker):\n        self.unacked[worker] = self.ready.popleft()\n        return self.unacked[worker]\n\n    def ack(self, worker):\n        del self.unacked[worker]\n\n    def lost(self, worker):                       # соединение оборвалось\n        self.ready.appendleft(self.unacked.pop(worker))\n\nbroker = Broker()\nbroker.send(\"письмо 1058\")\nprint(broker.get(\"А\"))       # письмо 1058\nbroker.lost(\"А\")             # А упал, не подтвердив\nprint(broker.get(\"Б\"))       # письмо 1058\nbroker.ack(\"Б\")\nprint(len(broker.ready), len(broker.unacked))    # 0 0\n```\n\n### Три обещания доставки\n- **Не больше одного раза** (at-most-once): подтверждаем до работы. Повторов нет, но возможна потеря.\n- **Хотя бы один раз** (at-least-once): подтверждаем после работы. Потерь нет, но возможен повтор.\n- **Ровно один раз** (exactly-once): в общем случае через сеть недостижимо. Обработчик мог отправить письмо и упасть за миг до ack, и брокер об этом не узнает.\n\nНа деле берут второй вариант и делают обработчик **идемпотентным**: повтор того же сообщения ничего не меняет. Простейший способ — помнить обработанные `id`:\n```python\ndone = set()\npoints = 0\n\ndef add_points(message):\n    global points\n    if message[\"id\"] in done:\n        return \"повтор, пропускаю\"\n    points += message[\"points\"]\n    done.add(message[\"id\"])\n    return \"начислено\"\n\nmessage = {\"id\": \"e-7\", \"points\": 50}\nprint(add_points(message))    # начислено\nprint(add_points(message))    # повтор, пропускаю\nprint(points)                 # 50\n```\nВ настоящей программе `id` пишут в таблицу с ограничением UNIQUE **в той же транзакции**, что и баллы. Иначе сбой между двумя записями снова всё испортит.\n\n### Prefetch — сколько выдать вперёд\nЧтобы не гонять по сети каждое сообщение, брокер выдаёт сразу пачку. Её предел — **prefetch**. Без предела один обработчик заберёт тысячу сообщений, а сосед будет скучать. Для долгих задач ставят 1, для быстрых — десятки и сотни.\n\n## Message Persistence — сохранность\nБрокер перезапустили. Что уцелеет? Чтобы сообщение пережило это, нужны **все** звенья цепочки:\n- очередь **durable**: её описание хранится на диске;\n- сообщение **persistent**: его тело пишется на диск;\n- **publisher confirm**: брокер сообщил отправителю «принял и сохранил». Без этого вы не узнаете, что сообщение пропало по дороге.\n\nОт смерти целого диска спасает копия на других серверах. В RabbitMQ это **quorum queue**: очередь хранят, как правило, три узла, а запись считается принятой, когда её сохранило большинство.\n\nОстаётся дыра между базой и брокером: заказ записан, а программа упала до отправки. Её закрывает Outbox из урока про события.\n\n## Dead Letter Queues — куда деть безнадёжные\nБывает **ядовитое сообщение**: в нём ошибка, и обработчик падает каждый раз. Если возвращать его в очередь вечно, оно будет крутиться по кругу и тратить силы. Поэтому считают попытки, а после предела перекладывают сообщение в **очередь недоставленных** (Dead Letter Queue, DLQ).\n```python\nfrom collections import deque\n\nqueue = deque([(\"хорошее\", 0), (\"битое\", 0)])\ndead = []\nLIMIT = 3\n\nwhile queue:\n    text, failures = queue.popleft()\n    if text == \"хорошее\":\n        print(\"готово:\", text)        # готово: хорошее\n        continue\n    failures += 1\n    if failures == LIMIT:\n        dead.append(text)\n    else:\n        queue.append((text, failures))\nprint(\"в DLQ:\", dead)                 # в DLQ: ['битое']\n```\nПравила жизни с DLQ:\n- поставьте предупреждение: сообщение в DLQ — повод разобраться сегодня;\n- сохраняйте причину и время ошибки;\n- исправили код — верните сообщения в рабочую очередь (это называют redrive);\n- разделяйте ошибки: сеть моргнула — повторим с паузой, JSON сломан — сразу в DLQ.\n\n## RabbitMQ\n**RabbitMQ** — популярный брокер с открытым кодом. В начале 2027 года свежая ветка — 4.4. Отправитель не кладёт сообщение прямо в очередь. Он отдаёт его **обменнику** (exchange) с **ключом маршрутизации** (routing key), а обменник по **привязкам** (bindings) решает, в какие очереди положить копию.\n\nВиды обменников:\n- **direct** — ключ совпал точно;\n- **fanout** — копия во все привязанные очереди, ключ не важен;\n- **topic** — ключ из слов через точку сверяют с образцом: `*` — ровно одно слово, `#` — ноль или больше слов;\n- **headers** — выбор по заголовкам сообщения.\n\nОбразцы topic легко понять по короткой функции:\n```python\ndef match(pattern, key):\n    if not pattern:\n        return not key                       # слова кончились одновременно\n    if pattern[0] == \"#\":\n        return match(pattern[1:], key) or bool(key) and match(pattern, key[1:])\n    return bool(key) and pattern[0] in (\"*\", key[0]) and match(pattern[1:], key[1:])\n\nkey = \"order.eu.created\".split(\".\")\nprint(match(\"order.*.created\".split(\".\"), key))    # True\nprint(match(\"order.#\".split(\".\"), key))            # True\nprint(match(\"order.*\".split(\".\"), key))            # False\n```\n\n### Отправитель и получатель на Python\nНужны запущенный сервер и библиотека `pika`, поэтому здесь, в программе, эти два примера не запустятся.\n```python\nimport json\nimport pika\n\nconnection = pika.BlockingConnection(pika.ConnectionParameters(\"localhost\"))\nchannel = connection.channel()\nchannel.queue_declare(\n    \"mail\", durable=True,\n    arguments={\"x-queue-type\": \"quorum\",\n               \"x-dead-letter-exchange\": \"\",            # обменник по умолчанию\n               \"x-dead-letter-routing-key\": \"mail.dead\"})\nchannel.queue_declare(\"mail.dead\", durable=True)\nchannel.confirm_delivery()                              # ждать ответа брокера\nchannel.basic_publish(\n    exchange=\"\", routing_key=\"mail\",\n    body=json.dumps({\"id\": \"e-1058\", \"order\": 1058}),\n    properties=pika.BasicProperties(delivery_mode=2),   # 2 — persistent\n    mandatory=True)                                     # ошибка, если очереди нет\nconnection.close()\n```\nПустое имя обменника — это обменник по умолчанию: он кладёт сообщение в очередь, чьё имя равно ключу.\n```python\ndef handle(channel, method, properties, body):\n    try:\n        send_mail(json.loads(body))\n    except ValueError:                                  # данные сломаны\n        channel.basic_reject(method.delivery_tag, requeue=False)   # сразу в DLQ\n    else:\n        channel.basic_ack(method.delivery_tag)          # только после работы\n\nchannel.basic_qos(prefetch_count=10)\nchannel.basic_consume(\"mail\", handle)\nchannel.start_consuming()\n```\nЗдесь `send_mail` — ваша функция. Три детали RabbitMQ:\n- у quorum queue есть предел доставок, по умолчанию 20; дальше сообщение уходит в DLQ, а если она не настроена — **удаляется**;\n- с версии 4.3 возврат через `basic_nack` с `requeue=True` в этот предел не засчитывается, а через `basic_reject` — засчитывается;\n- обработчик, который молчит дольше 30 минут, теряет сообщение: брокер отдаст его другому. Долгую работу делите на части.\n\n## Порядок сообщений\nОчередь выдаёт сообщения по порядку, но **закончат** их обработчики как придётся: один быстрее, другой упал и вернул своё. Если важен порядок для одного заказа, добавляйте в сообщение номер версии и отбрасывайте устаревшие. Или направляйте все сообщения одного заказа одному обработчику — так устроены потоки из следующего урока.\n\n## Типичные ошибки\n- Ack до работы: упавший обработчик теряет сообщение.\n- Бесконечный возврат в очередь без счётчика попыток и паузы.\n- Есть DLQ, но в неё никто не смотрит.\n- Обработчик не готов к повтору и списывает деньги дважды.\n- Очередь durable, а сообщения нет: после перезапуска она пуста.\n- Нет предела длины: накопление съедает диск брокера.\n\n## Итоги\n- Очередь отделяет отправителя от получателя во времени и сглаживает пики.\n- Producer отправляет, broker хранит, consumer выполняет.\n- Ack ставят после работы; повторы неизбежны, поэтому обработчик идемпотентен.\n- Сохранность — это durable, persistent и подтверждение отправителю вместе.\n- Безнадёжные сообщения после предела попыток уходят в DLQ, и за ней следят.\n- В RabbitMQ путь такой: обменник, привязка, очередь.",
  "tasks": [
   {
    "q": "Узнайте участников обмена сообщениями по описанию.\n\nА. Программа, которая хранит сообщения и раздаёт их обработчикам.\nБ. Сервис заказов, который создаёт сообщение «заказ оплачен».\nВ. Сервис писем, который берёт сообщения и отправляет письма.\nГ. Место для сообщений, которые не удалось обработать после всех попыток.\n\nЧто нужно написать:\nЧетыре строки вида «А: слово». Слова для ответа: producer, consumer, broker, DLQ. Каждое используется один раз.",
    "lang": "text",
    "starter": "А: \nБ: \nВ: \nГ:",
    "solution": "А: broker\nБ: producer\nВ: consumer\nГ: DLQ",
    "method": "Producer создаёт сообщение и не знает, кто его прочтёт. Broker хранит и раздаёт. Consumer делает работу. DLQ — отдельная очередь для безнадёжных сообщений, чтобы они не мешали остальным.",
    "tests": [
     {
      "check": "has(/^А\\s*[:\\-—–.)]\\s*broker[.;,]?$/im)",
      "label": "Строка А верна"
     },
     {
      "check": "has(/^Б\\s*[:\\-—–.)]\\s*producer[.;,]?$/im) && has(/^В\\s*[:\\-—–.)]\\s*consumer[.;,]?$/im)",
      "label": "Строки Б и В верны"
     },
     {
      "check": "has(/^Г\\s*[:\\-—–.)]\\s*DLQ[.;,]?$/im)",
      "label": "Строка Г верна"
     }
    ]
   },
   {
    "q": "Сделайте простую очередь: кто раньше пришёл, того раньше и обработают.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100). Далее n команд: «send слово» кладёт сообщение в конец очереди, «take» забирает первое.\n\nВыходные данные:\nНа каждую команду take — строка с взятым сообщением или слово «пусто», если очередь пуста. В конце строка «осталось k», где k — длина очереди.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import deque\n\nqueue = deque()\nfor _ in range(int(input())):\n    command, *rest = input().split()\n    if command == \"send\":\n        queue.append(rest[0])\n    else:\n        print(queue.popleft() if queue else \"пусто\")\nprint(\"осталось\", len(queue))",
    "method": "deque добавляет в конец и забирает из начала за постоянное время. У обычного списка pop(0) сдвигает все элементы, и на длинной очереди это заметно. Пустую очередь проверяем до popleft, иначе будет IndexError.",
    "tests": [
     {
      "input": "5\nsend заказ1\nsend заказ2\ntake\nsend заказ3\ntake",
      "expected": "заказ1\nзаказ2\nосталось 1"
     },
     {
      "input": "3\ntake\nsend письмо\ntake",
      "expected": "пусто\nписьмо\nосталось 0"
     },
     {
      "input": "2\nsend а\nsend б",
      "expected": "осталось 2"
     }
    ]
   },
   {
    "q": "Рассчитайте, сколько обработчиков нужно очереди и как быстро они разберут накопившееся.\n\nВходные данные:\nОдна строка — четыре целых числа через пробел: скорость входа (сообщений в секунду, от 0 до 100000), скорость одного обработчика (от 1 до 10000), число обработчиков (от 1 до 1000), накоплено сообщений (от 0 до 10000000).\n\nВыходные данные:\nПервая строка: «нужно k» — наименьшее число обработчиков, при котором накопление не растёт (не меньше 1). Вторая строка: «разберут за t с» — через сколько секунд нынешние обработчики уберут накопление, с округлением вверх. Если накопления нет, t равно 0. Если оно есть, но не уменьшается, выведите «не разберут».",
    "lang": "python",
    "starter": "",
    "solution": "import math\n\nincoming, speed, workers, backlog = map(int, input().split())\nprint(\"нужно\", max(1, math.ceil(incoming / speed)))\nspare = workers * speed - incoming\nif backlog == 0:\n    print(\"разберут за 0 с\")\nelif spare <= 0:\n    print(\"не разберут\")\nelse:\n    print(\"разберут за\", math.ceil(backlog / spare), \"с\")",
    "method": "Накопление убирает не вся скорость, а только запас сверх входа. Если запас ноль, очередь перестаёт расти, но и не уменьшается. Поэтому обработчиков держат больше, чем получается по средней нагрузке.",
    "tests": [
     {
      "input": "100 30 4 6000",
      "expected": "нужно 4\nразберут за 300 с"
     },
     {
      "input": "100 50 2 10",
      "expected": "нужно 2\nне разберут"
     },
     {
      "input": "0 20 1 50",
      "expected": "нужно 1\nразберут за 3 с"
     }
    ]
   },
   {
    "q": "Смоделируйте брокер с подтверждениями. Сообщение удаляется только после ack, а при падении обработчика возвращается в начало очереди.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100). Далее n команд:\n«send сообщение» — положить в конец;\n«get обработчик» — выдать первое сообщение (у обработчика в этот момент ничего нет);\n«ack обработчик» — он закончил работу;\n«crash обработчик» — он упал.\nИмена и сообщения — по одному слову. Команды ack и crash приходят только от обработчика, у которого есть сообщение.\n\nВыходные данные:\nНа каждую команду get: «обработчик сообщение», а если сообщение уже выдавали раньше — «обработчик сообщение повтор». Если очередь пуста — «обработчик пусто». В конце: «ready a unacked b».",
    "lang": "python",
    "starter": "",
    "solution": "from collections import deque\n\nready = deque()\nunacked = {}\nfor _ in range(int(input())):\n    command, name = input().split()\n    if command == \"send\":\n        ready.append((name, False))\n    elif command == \"get\":\n        if not ready:\n            print(name, \"пусто\")\n            continue\n        message, again = ready.popleft()\n        unacked[name] = message\n        print(name, message, *([\"повтор\"] if again else []))\n    elif command == \"ack\":\n        del unacked[name]\n    else:\n        ready.appendleft((unacked.pop(name), True))\nprint(\"ready\", len(ready), \"unacked\", len(unacked))",
    "method": "Выданное сообщение живёт в словаре unacked, и падение обработчика лишь перекладывает его обратно. Отметка «повтор» есть и в настоящем RabbitMQ: поле redelivered. Она предупреждает, что работу могли уже частично сделать.",
    "tests": [
     {
      "input": "6\nsend m1\nsend m2\nget A\ncrash A\nget B\nack B",
      "expected": "A m1\nB m1 повтор\nready 1 unacked 0"
     },
     {
      "input": "5\nget A\nsend x\nget A\nget B\nack A",
      "expected": "A пусто\nA x\nB пусто\nready 0 unacked 0"
     },
     {
      "input": "7\nsend m1\nsend m2\nget A\nget B\ncrash A\nget C\ncrash C",
      "expected": "A m1\nB m2\nC m1 повтор\nready 1 unacked 1"
     }
    ]
   },
   {
    "q": "Повторите работу обменника topic в RabbitMQ. Образец и ключ состоят из слов через точку. Знак «*» заменяет ровно одно слово, знак «#» — ноль или больше слов.\n\nВходные данные:\nПервая строка — число привязок n (от 1 до 20). Далее n строк «очередь образец». Затем число ключей k (от 1 до 20) и k строк с ключами.\n\nВыходные данные:\nДля каждого ключа — имена очередей, куда попадёт копия, через пробел в алфавитном порядке. Если очередь подошла по нескольким привязкам, её имя выводят один раз. Если не подошла ни одна, выведите «никуда».",
    "lang": "python",
    "starter": "",
    "solution": "def match(pattern, key):\n    if not pattern:\n        return not key\n    if pattern[0] == \"#\":\n        return match(pattern[1:], key) or bool(key) and match(pattern, key[1:])\n    return bool(key) and pattern[0] in (\"*\", key[0]) and match(pattern[1:], key[1:])\n\nbindings = [input().split() for _ in range(int(input()))]\nfor _ in range(int(input())):\n    key = input().split(\".\")\n    queues = {name for name, pattern in bindings if match(pattern.split(\".\"), key)}\n    print(*(sorted(queues) or [\"никуда\"]))",
    "method": "Функция сравнивает первое слово и вызывает себя для остатка. У знака «#» два пути: считать, что он закончился, или съесть ещё одно слово. Множество убирает повторы: RabbitMQ тоже кладёт в очередь одну копию, даже если подошли две привязки.",
    "tests": [
     {
      "input": "3\nmail order.created\naudit #\nstock order.*\n3\norder.created\norder.eu.created\nuser",
      "expected": "audit mail stock\naudit\naudit"
     },
     {
      "input": "2\neu order.#.eu\nall order.#\n3\norder.eu\norder.paid.eu\norder",
      "expected": "all eu\nall eu\nall"
     },
     {
      "input": "2\na *.log\na app.*\n2\napp.log\napp",
      "expected": "a\nникуда"
     }
    ]
   },
   {
    "q": "Обработайте очередь с пределом попыток. Сообщение, которое не получилось обработать, уходит в конец очереди, а после последней разрешённой попытки — в DLQ.\n\nВходные данные:\nПервая строка — число сообщений n (от 1 до 50) и предел попыток limit (от 1 до 10) через пробел. Далее n строк «имя k»: k — сколько первых попыток закончатся ошибкой (от 0 до 100).\n\nВыходные данные:\nНа каждую попытку — строка «имя ok», «имя ошибка» или «имя DLQ» (ошибка на последней разрешённой попытке). Порядок строк — порядок обработки.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import deque\n\nn, limit = map(int, input().split())\nqueue = deque()\nfor _ in range(n):\n    name, bad = input().split()\n    queue.append((name, int(bad), 1))\nwhile queue:\n    name, bad, attempt = queue.popleft()\n    if attempt > bad:\n        print(name, \"ok\")\n    elif attempt == limit:\n        print(name, \"DLQ\")\n    else:\n        print(name, \"ошибка\")\n        queue.append((name, bad, attempt + 1))",
    "method": "Номер попытки едет вместе с сообщением, как счётчик доставок в брокере. Возврат в конец даёт дорогу остальным: одно ядовитое сообщение не держит всю очередь. Но порядок сообщений при этом меняется, и об этом надо помнить.",
    "tests": [
     {
      "input": "3 3\na 0\nb 1\nc 9",
      "expected": "a ok\nb ошибка\nc ошибка\nb ok\nc ошибка\nc DLQ"
     },
     {
      "input": "2 1\nx 0\ny 1",
      "expected": "x ok\ny DLQ"
     },
     {
      "input": "1 4\nписьмо 3",
      "expected": "письмо ошибка\nписьмо ошибка\nписьмо ошибка\nписьмо ok"
     }
    ]
   },
   {
    "q": "Брокер перезапустили. Определите, что стало с каждым сообщением.\n\nВходные данные:\nПервая строка — число очередей q (от 1 до 10), далее q строк «очередь вид», вид — durable или transient. Затем число сообщений m (от 1 до 20) и m строк «id очередь вид подтверждено»: вид — persistent или transient, подтверждено — yes или no (получил ли отправитель publisher confirm).\n\nВыходные данные:\nДля каждого сообщения «id ответ». Ответ: «цело», если очередь durable, сообщение persistent и подтверждение получено; «неизвестно», если очередь и сообщение сохраняются на диск, но подтверждения нет; «потеряно» в остальных случаях.",
    "lang": "python",
    "starter": "",
    "solution": "queues = dict(input().split() for _ in range(int(input())))\nfor _ in range(int(input())):\n    number, queue, kind, confirmed = input().split()\n    if queues[queue] != \"durable\" or kind != \"persistent\":\n        answer = \"потеряно\"\n    elif confirmed == \"yes\":\n        answer = \"цело\"\n    else:\n        answer = \"неизвестно\"\n    print(number, answer)",
    "method": "Сохранность — цепочка, и она рвётся в самом слабом звене. Без подтверждения отправитель не знает, дошло ли сообщение, поэтому честный ответ — «неизвестно». В таком случае сообщение отправляют ещё раз, а получатель умеет отбрасывать повторы.",
    "tests": [
     {
      "input": "2\nmail durable\ntemp transient\n4\n1 mail persistent yes\n2 mail persistent no\n3 mail transient yes\n4 temp persistent yes",
      "expected": "1 цело\n2 неизвестно\n3 потеряно\n4 потеряно"
     },
     {
      "input": "1\npay durable\n2\na pay persistent yes\nb pay persistent yes",
      "expected": "a цело\nb цело"
     },
     {
      "input": "1\nq transient\n1\nx q persistent no",
      "expected": "x потеряно"
     }
    ]
   },
   {
    "q": "Брокер обещает доставку «хотя бы один раз», поэтому сообщения повторяются. Сделайте идемпотентный обработчик, который ведёт счета.\n\nВходные данные:\nПервая строка — число доставок n (от 1 до 100). Далее n строк «id счёт сумма»: сумма — целое число от -10000 до 10000, не ноль. Одинаковый id означает одно и то же сообщение. Но отправитель может ошибиться и прислать под старым id другие данные.\n\nВыходные данные:\nНа каждую доставку — «применено», «повтор» (id уже был, данные те же) или «конфликт» (id уже был, данные другие; счёт не менять). Затем счета в алфавитном порядке: «счёт остаток». Начальный остаток — 0.",
    "lang": "python",
    "starter": "",
    "solution": "seen = {}\naccounts = {}\nfor _ in range(int(input())):\n    number, account, amount = input().split()\n    data = (account, int(amount))\n    if number not in seen:\n        seen[number] = data\n        accounts[account] = accounts.get(account, 0) + data[1]\n        print(\"применено\")\n    else:\n        print(\"повтор\" if seen[number] == data else \"конфликт\")\nfor account in sorted(accounts):\n    print(account, accounts[account])",
    "method": "Помнить один id мало: если под ним пришли другие данные, молча пропустить их нельзя, это ошибка отправителя. Поэтому рядом с id храним сами данные (в жизни — их хеш). Запись id и изменение счёта в настоящей базе делают одной транзакцией.",
    "tests": [
     {
      "input": "4\ne1 anna 100\ne2 boris 50\ne1 anna 100\ne3 anna -30",
      "expected": "применено\nприменено\nповтор\nприменено\nanna 70\nboris 50"
     },
     {
      "input": "3\ne1 anna 100\ne1 anna 200\ne1 boris 100",
      "expected": "применено\nконфликт\nконфликт\nanna 100"
     },
     {
      "input": "2\nz a 5\ny a -5",
      "expected": "применено\nприменено\na 0"
     }
    ]
   },
   {
    "q": "Покажите, зачем нужен prefetch. Сравните два способа раздать задачи.\n\nСпособ 1, без ограничения: задачи сразу раздаются обработчикам по кругу (первая — первому, вторая — второму и так далее), и каждый делает свои по порядку.\nСпособ 2, prefetch равен 1: следующую задачу получает тот, кто раньше освободился, а при равенстве — обработчик с меньшим номером.\n\nВходные данные:\nПервая строка — число обработчиков w (от 1 до 10). Вторая — длительности задач в секундах через пробел: от 1 до 100 целых чисел от 1 до 1000.\n\nВыходные данные:\nПервая строка «по кругу a», вторая «prefetch 1 b». Здесь a и b — секунда, когда закончена последняя задача. Все обработчики свободны в секунду 0.",
    "lang": "python",
    "starter": "",
    "solution": "import heapq\n\nworkers = int(input())\ntasks = list(map(int, input().split()))\n\nprint(\"по кругу\", max(sum(tasks[i::workers]) for i in range(workers)))\n\nfree = [(0, number) for number in range(workers)]\nfor task in tasks:\n    moment, number = heapq.heappop(free)\n    heapq.heappush(free, (moment + task, number))\nprint(\"prefetch 1\", max(free)[0])",
    "method": "Срез tasks[i::workers] берёт каждую w-ю задачу — это и есть раздача по кругу. Во втором способе куча хранит, когда освободится каждый обработчик, и наверху всегда самый ранний. При задачах разной длины второй способ обычно выигрывает: долгая задача не задерживает чужие.",
    "tests": [
     {
      "input": "2\n10 1 10 1",
      "expected": "по кругу 20\nprefetch 1 11"
     },
     {
      "input": "3\n5 5 5",
      "expected": "по кругу 5\nprefetch 1 5"
     },
     {
      "input": "2\n3 9 3 9 3",
      "expected": "по кругу 18\nprefetch 1 15"
     }
    ]
   },
   {
    "q": "Соберите обработчик с отложенными повторами. Время считается в программе, ждать по-настоящему не нужно. Обработчик один.\n\nПосле ошибки номер k сообщение снова становится готовым через base * 2^(k-1) секунд, считая от конца неудачной попытки. После limit неудач оно уходит в DLQ.\n\nВходные данные:\nПервая строка — целые числа n, base, limit и work через пробел: число сообщений (от 1 до 50), первая пауза (от 1 до 100), предел попыток (от 1 до 10), длительность одной попытки (от 1 до 100). Далее n строк «время имя ошибок»: когда сообщение пришло (от 0 до 10000), его уникальное имя и сколько первых попыток неудачны.\n\nВыходные данные:\nСтрока на каждую попытку: «начало имя итог», итог — ok, ошибка или DLQ. Освободившись, обработчик берёт готовое сообщение с наименьшим временем готовности, при равенстве — с меньшим именем по алфавиту. Если готовых нет, он ждёт ближайшего.",
    "lang": "python",
    "starter": "",
    "solution": "import heapq\n\nn, base, limit, work = map(int, input().split())\nheap = []\nfor _ in range(n):\n    moment, name, bad = input().split()\n    heapq.heappush(heap, (int(moment), name, int(bad), 1))\nnow = 0\nwhile heap:\n    ready, name, bad, attempt = heapq.heappop(heap)\n    now = max(now, ready)\n    start, now = now, now + work\n    if attempt > bad:\n        print(start, name, \"ok\")\n    elif attempt == limit:\n        print(start, name, \"DLQ\")\n    else:\n        print(start, name, \"ошибка\")\n        heapq.heappush(heap, (now + base * 2 ** (attempt - 1), name, bad, attempt + 1))",
    "method": "Куча упорядочена по времени готовности, поэтому сверху всегда следующее сообщение. Вместо сна сдвигаем переменную now: программа работает мгновенно, а результат всегда одинаков. Растущая пауза даёт сломанному сервису время подняться и не занимает обработчик.",
    "tests": [
     {
      "input": "2 10 3 1\n0 a 1\n0 b 0",
      "expected": "0 a ошибка\n1 b ok\n11 a ok"
     },
     {
      "input": "1 5 3 2\n4 x 9",
      "expected": "4 x ошибка\n11 x ошибка\n23 x DLQ"
     },
     {
      "input": "3 1 2 5\n0 a 1\n1 b 0\n7 c 0",
      "expected": "0 a ошибка\n5 b ok\n10 a ok\n15 c ok"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему письмо о заказе лучше отправлять через очередь?",
    "o": [
     "Сбой почты не помешает оформить заказ",
     "Письмо через очередь уходит быстрее",
     "Очередь сама составляет текст письма",
     "Без очереди почтовый сервер не отвечает"
    ],
    "a": 0,
    "e": "Заказ сохраняется сразу, а письмо отправляется отдельно. Если почта упала, сообщение подождёт в очереди."
   },
   {
    "q": "У одной очереди три обработчика. Кому достанется сообщение?",
    "o": [
     "Одному из трёх",
     "Каждому из трёх",
     "Всегда первому по имени",
     "Двум: основному и запасному"
    ],
    "a": 0,
    "e": "Это конкурирующие потребители: они делят работу. Чтобы копию получили все, каждому нужна своя очередь."
   },
   {
    "q": "Когда обработчик должен отправить ack?",
    "o": [
     "Сразу после получения сообщения",
     "Перед тем, как взять сообщение",
     "Раз в минуту по таймеру",
     "После того, как работа закончена"
    ],
    "a": 3,
    "e": "Подтверждение до работы означает, что при падении сообщение потеряется."
   },
   {
    "q": "Обработчик отправил письмо и упал перед ack. Что будет?",
    "o": [
     "Брокер поймёт, что письмо уже ушло",
     "Сообщение сразу попадёт в DLQ",
     "Сообщение выдадут снова, письмо уйдёт дважды",
     "Сообщение удалится вместе с обработчиком"
    ],
    "a": 2,
    "e": "Брокер знает только про ack. Поэтому обработчик должен спокойно переносить повторы."
   },
   {
    "q": "Что значит «идемпотентный обработчик»?",
    "o": [
     "Он обрабатывает сообщения строго по порядку",
     "Повтор того же сообщения ничего не меняет",
     "Он никогда не завершается с ошибкой",
     "Он берёт только по одному сообщению"
    ],
    "a": 1,
    "e": "Обычно он помнит id обработанных сообщений и пропускает знакомые."
   },
   {
    "q": "Очередь durable, но сообщения не persistent. Что останется после перезапуска брокера?",
    "o": [
     "Очередь без этих сообщений",
     "Очередь вместе с сообщениями",
     "Сообщения, но без очереди",
     "Только подтверждённые сообщения"
    ],
    "a": 0,
    "e": "Durable относится к описанию очереди. Тело сообщения пишется на диск, только если оно persistent."
   },
   {
    "q": "Для чего нужна Dead Letter Queue?",
    "o": [
     "Хранить сообщения, которые не удалось обработать",
     "Ускорять обработку самых важных сообщений",
     "Держать копию всех сообщений на случай аварии",
     "Удалять сообщения старше одного дня"
    ],
    "a": 0,
    "e": "После предела попыток сообщение откладывают туда, чтобы человек разобрался с причиной."
   },
   {
    "q": "Какой ключ подойдёт под образец «order.*.paid»?",
    "o": [
     "order.eu.paid",
     "order.paid",
     "order.eu.north.paid",
     "shop.order.paid"
    ],
    "a": 0,
    "e": "Звёздочка заменяет ровно одно слово. Для нуля и более слов нужен знак «#»."
   },
   {
    "q": "Что делает обменник fanout?",
    "o": [
     "Выбирает очередь с точно таким ключом",
     "Раздаёт сообщения очередям по кругу",
     "Сравнивает ключ с образцом из слов",
     "Кладёт копию во все привязанные очереди"
    ],
    "a": 3,
    "e": "Fanout не смотрит на ключ. Точное совпадение — у direct, образцы — у topic."
   },
   {
    "q": "Вход — 90 сообщений в секунду, выход — 90, накоплено 5000. Что произойдёт?",
    "o": [
     "Накопление останется около 5000",
     "Накопление исчезнет за минуту",
     "Накопление будет быстро расти",
     "Брокер удалит старые сообщения"
    ],
    "a": 0,
    "e": "Чтобы убрать накопление, нужен запас скорости сверх входа. Здесь он равен нулю."
   }
  ]
 }
]);
