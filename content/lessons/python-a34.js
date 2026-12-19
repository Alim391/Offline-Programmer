// Продвинутый Python — блок 18: архитектура приложений и модульность; паттерны проектирования и Dependency Injection.
addLessons("python-pro", [
  {
    "id": "pya-18-1",
    "body": "## Зачем думать об архитектуре\nПока программа помещается в один экран, её устройство не важно: всё видно сразу. Но реальные проекты растут: через полгода в них десятки файлов, несколько разработчиков, база данных, веб-интерфейс, консольные команды, тесты. Если с самого начала всё было свалено в одну кучу — чтение ввода, расчёты, запись в базу, печать, — то любое изменение превращается в раскопки: «поменял формат отчёта — сломался расчёт скидки».\n\n**Архитектура приложения** — это ответ на вопросы «из каких частей состоит программа, за что отвечает каждая часть и кто от кого зависит». Хорошая архитектура не делает программу быстрее, она делает её **понятной, тестируемой и изменяемой**. В этом уроке разберём три темы:\n\n- архитектура приложений: слои, направление зависимостей, «чистая» и гексагональная архитектура;\n- разделение ответственности: как разрезать код на части с одной задачей;\n- модульная архитектура: модули, пакеты, публичный интерфейс пакета, связи и циклы между модулями.\n\n> Все задачи урока — маленькие программы в одном файле, но устроенные так, как устроены большие: слои, интерфейсы, сборка зависимостей в одной точке.\n\n## Архитектура приложений\n### Типичная «каша» и что с ней не так\nПосмотрим на программу, которая считает средний балл студентов:\n\n```python\nn = int(input())\ntotal = 0\nfor _ in range(n):\n    name, score = input().split()\n    score = int(score)\n    if score < 0 or score > 100:\n        print(\"Плохой балл у\", name)\n        continue\n    total += score\nprint(f\"Средний балл: {total / n:.1f}\")\n```\n\nОна работает, но в ней перемешаны четыре разные заботы: откуда берутся данные (клавиатура), как они разбираются (split), какие правила действуют (балл от 0 до 100, как считать среднее) и как выглядит результат. Чтобы взять данные из файла, отдать результат в JSON или проверить расчёт тестом, придётся переписывать всё. Кстати, здесь есть и ошибка: среднее делится на `n`, хотя плохие строки пропущены, — в каше такие ошибки прячутся легко.\n\n### Слои\nКлассическое решение — разложить код по **слоям**. У каждого слоя своя роль:\n\n- **представление** (presentation, UI): ввод от пользователя и вывод ему — консоль, веб-страница, HTTP API; здесь нет бизнес-правил, только «прочитать — вызвать — показать»;\n- **прикладной слой / сервисы** (application, service layer): сценарии использования — «зарегистрировать пользователя», «оформить заказ»; сервис координирует работу: достаёт данные, вызывает правила, сохраняет результат;\n- **предметная область** (domain): сущности и правила бизнеса — «баланс не может быть отрицательным», «скидка 10% от 1000 рублей»; это сердце программы, оно не знает ни о консоли, ни о базе;\n- **инфраструктура** (infrastructure): всё техническое — база данных, файлы, сеть, отправка писем, системное время.\n\nТа же программа, разложенная по слоям:\n\n```python\n# --- domain: правила ---\nclass InvalidScore(Exception):\n    pass\n\ndef check_score(score):\n    if not 0 <= score <= 100:\n        raise InvalidScore(f\"балл {score} вне диапазона 0..100\")\n    return score\n\ndef average(scores):\n    return sum(scores) / len(scores) if scores else 0.0\n\n# --- infrastructure: откуда данные ---\ndef read_lines():\n    n = int(input())\n    return [input() for _ in range(n)]\n\n# --- application: сценарий ---\ndef compute_report(lines):\n    good, errors = [], []\n    for line in lines:\n        name, raw = line.split()\n        try:\n            good.append(check_score(int(raw)))\n        except InvalidScore as e:\n            errors.append(f\"{name}: {e}\")\n    return average(good), errors\n\n# --- presentation: вывод ---\ndef show(avg, errors):\n    for err in errors:\n        print(\"Ошибка:\", err)\n    print(f\"Средний балл: {avg:.1f}\")\n\nshow(*compute_report(read_lines()))\n```\n\nТеперь каждую часть можно заменить отдельно: читать из файла — меняется только `read_lines`; выводить JSON — только `show`. А `compute_report` можно проверить тестом, передав готовый список строк, без всякого `input()`.\n\n### Правило зависимостей\nСамое важное правило слоистой архитектуры: **зависимости направлены в одну сторону — от внешних слоёв к внутренним**. Представление вызывает сервисы, сервисы используют домен. Домен не импортирует сервисы, сервисы не печатают на экран.\n\n```text\npresentation  ->  application  ->  domain\n                       |\ninfrastructure --------+  (реализует то, что нужно приложению)\n```\n\nПочему так? Домен — самая стабильная и ценная часть: правила бизнеса меняются редко, а интерфейсы и базы — часто. Если домен зависит от базы данных, то смена базы ломает правила. Если же база зависит от домена (реализует нужный ему интерфейс), то её можно заменить, не трогая ничего внутри.\n\nТипичные нарушения правила:\n\n- функция расчёта вызывает `print()` или `input()` — домен знает о консоли;\n- класс `Order` сам сохраняет себя в SQLite — сущность знает о базе;\n- сервис возвращает готовую HTML-строку — прикладной слой знает о представлении.\n\n### Чистая архитектура\n**Чистая архитектура** (Clean Architecture, Роберт Мартин) — та же идея, нарисованная концентрическими кругами: в центре **сущности** (entities), вокруг — **сценарии использования** (use cases), дальше — **адаптеры интерфейсов** (контроллеры, презентеры, репозитории), снаружи — **фреймворки и драйверы** (веб-фреймворк, база, UI). Правило одно: код внутреннего круга ничего не знает о внешних. Данные через границу передаются простыми объектами (DTO — Data Transfer Object), например `dataclass`.\n\nНо как сценарию сохранить заказ, если он не знает о базе? Ответ — **инверсия зависимостей**: внутренний слой объявляет *интерфейс* (что ему нужно), а внешний слой его *реализует*.\n\n```python\nfrom abc import ABC, abstractmethod\nfrom dataclasses import dataclass\n\n@dataclass\nclass Order:                      # сущность\n    id: int\n    total: int\n\nclass OrderRepository(ABC):       # интерфейс объявлен ВНУТРИ\n    @abstractmethod\n    def save(self, order): ...\n    @abstractmethod\n    def get(self, order_id): ...\n\nclass PlaceOrder:                 # сценарий использования\n    def __init__(self, repo):\n        self.repo = repo          # получает реализацию снаружи\n    def execute(self, order_id, total):\n        if total <= 0:\n            raise ValueError(\"сумма должна быть положительной\")\n        order = Order(order_id, total)\n        self.repo.save(order)\n        return order\n\nclass InMemoryOrderRepository(OrderRepository):   # реализация СНАРУЖИ\n    def __init__(self):\n        self.data = {}\n    def save(self, order):\n        self.data[order.id] = order\n    def get(self, order_id):\n        return self.data.get(order_id)\n\nrepo = InMemoryOrderRepository()\nuse_case = PlaceOrder(repo)\nprint(use_case.execute(1, 500))   # Order(id=1, total=500)\nprint(repo.get(1).total)          # 500\n```\n\n`PlaceOrder` зависит только от абстракции `OrderRepository`. Завтра появится `SqliteOrderRepository` — сценарий не изменится ни на строчку.\n\n### Гексагональная архитектура: порты и адаптеры\n**Гексагональная архитектура** (Ports and Adapters, Алистер Кокберн) описывает то же самое другими словами. В центре — **ядро** приложения. Ядро общается с внешним миром только через **порты** — интерфейсы, которые оно само определяет. Снаружи к портам подключаются **адаптеры** — конкретные реализации.\n\n- **входящие (driving) порты** — через них внешний мир управляет ядром: «оформить заказ», «показать отчёт»; адаптеры к ним — консольная команда, HTTP-обработчик, тест;\n- **исходящие (driven) порты** — через них ядро обращается наружу: «сохранить», «отправить уведомление», «узнать текущее время»; адаптеры — база, почта, системные часы или их подделки для тестов.\n\n```python\nfrom abc import ABC, abstractmethod\n\nclass Notifier(ABC):                       # исходящий порт\n    @abstractmethod\n    def send(self, user, text): ...\n\nclass ConsoleNotifier(Notifier):           # адаптер для «боевого» режима\n    def send(self, user, text):\n        print(f\"[{user}] {text}\")\n\nclass FakeNotifier(Notifier):              # адаптер для тестов\n    def __init__(self):\n        self.sent = []\n    def send(self, user, text):\n        self.sent.append((user, text))\n\nclass Greeter:                             # ядро\n    def __init__(self, notifier):\n        self.notifier = notifier\n    def welcome(self, user):\n        self.notifier.send(user, \"Добро пожаловать!\")\n\nGreeter(ConsoleNotifier()).welcome(\"anna\")   # [anna] Добро пожаловать!\nfake = FakeNotifier()\nGreeter(fake).welcome(\"boris\")\nprint(fake.sent)    # [('boris', 'Добро пожаловать!')]\n```\n\nНазвание «гексагон» условное: у шестиугольника много сторон — к ядру можно подключить много разных адаптеров. Главная выгода: ядро тестируется без базы, сети и консоли, а технологии меняются заменой адаптера.\n\n### Точка сборки (composition root)\nЕсли каждый слой получает зависимости снаружи, кто-то должен всё создать и соединить. Это делается в одном месте — **точке сборки**, обычно в функции `main()` или в файле `main.py`:\n\n```python\ndef main():\n    repo = InMemoryOrderRepository()       # инфраструктура\n    place = PlaceOrder(repo)               # прикладной слой\n    order = place.execute(7, 1200)         # вызов из «представления»\n    print(f\"Заказ {order.id} на {order.total} руб. принят\")\n\nif __name__ == \"__main__\":\n    main()\n```\n\nТолько `main` знает о конкретных классах; все остальные части знают лишь интерфейсы. Подробнее о внедрении зависимостей — в следующем уроке.\n\n### Не переусердствуйте\nСлои и порты — инструмент, а не самоцель. Скрипту на 50 строк не нужны четыре слоя и абстрактные классы. Разумный путь: начинать просто, но с первых строк **отделять ввод/вывод от логики** (это ничего не стоит), а слои и интерфейсы вводить, когда появляется второй источник данных, второй интерфейс или потребность в тестах.\n\n## Разделение ответственности\n### Принцип\n**Разделение ответственности** (separation of concerns) — каждая часть программы занимается одной заботой и знает о других как можно меньше. Проверочный вопрос: «по какой причине может измениться этот код?». Если причин несколько (поменяется формат отчёта *или* правило скидки *или* база), кусок стоит разрезать.\n\nПризнаки смешанной ответственности:\n\n- в функции встречаются и `input()`/`print()`, и вычисления;\n- имя функции содержит «и»: `load_and_validate_and_save`;\n- класс на 500 строк с полями «обо всём»;\n- чтобы протестировать расчёт, нужно поднять базу или подменять `input`.\n\n### Типичное разрезание\nНа практике почти любая программа раскладывается на несколько типовых обязанностей:\n\n- **разбор (parsing)**: превратить внешний формат (строку, JSON, CSV) во внутренние объекты;\n- **проверка (validation)**: убедиться, что данные допустимы;\n- **бизнес-логика**: вычисления и правила над готовыми объектами;\n- **хранение (persistence)**: сохранить и загрузить;\n- **представление (formatting)**: превратить результат в текст для человека.\n\n```python\nfrom dataclasses import dataclass\n\n@dataclass\nclass Item:\n    name: str\n    price: int\n    qty: int\n\ndef parse_item(line):                    # разбор\n    name, price, qty = line.split(\";\")\n    return Item(name, int(price), int(qty))\n\ndef validate(item):                      # проверка\n    if item.price < 0 or item.qty <= 0:\n        raise ValueError(f\"некорректная позиция {item.name}\")\n\ndef order_total(items, discount_from=1000):   # бизнес-логика\n    total = sum(i.price * i.qty for i in items)\n    return total * 9 // 10 if total >= discount_from else total\n\ndef render(items, total):               # представление\n    lines = [f\"{i.name} x{i.qty}\" for i in items]\n    lines.append(f\"Итого: {total}\")\n    return \"\\n\".join(lines)\n\nitems = [parse_item(s) for s in [\"чай;300;2\", \"мёд;500;1\"]]\nfor it in items:\n    validate(it)\nprint(render(items, order_total(items)))\n# чай x2\n# мёд x1\n# Итого: 990\n```\n\nОбратите внимание: `render` **возвращает** строку, а не печатает. Тогда её можно проверить в тесте, записать в файл или отправить по сети. Печатает только самый внешний код.\n\n### Ошибки — тоже по слоям\nДомен сообщает о нарушении правил **своими исключениями** (`InsufficientFunds`, `InvalidScore`), а не печатью и не кодами возврата. Представление ловит их и решает, как показать человеку:\n\n```python\nclass DomainError(Exception):\n    pass\n\nclass Account:\n    def __init__(self, balance=0):\n        self.balance = balance\n    def withdraw(self, amount):\n        if amount > self.balance:\n            raise DomainError(\"недостаточно средств\")\n        self.balance -= amount\n\nacc = Account(100)\nfor amount in [30, 200]:\n    try:\n        acc.withdraw(amount)\n        print(\"OK, остаток\", acc.balance)\n    except DomainError as e:\n        print(\"Ошибка:\", e)\n# OK, остаток 70\n# Ошибка: недостаточно средств\n```\n\nТот же домен в веб-приложении превратил бы `DomainError` в ответ с кодом 400, а в консоли — в строку «Ошибка: ...». Правило одно, представления разные.\n\n### Сущности, сервисы, DTO\nПолезная терминология, которая встречается почти во всех проектах:\n\n- **сущность (entity)** — объект предметной области с идентичностью: пользователь, заказ, счёт; два заказа с одинаковыми суммами — всё равно разные заказы;\n- **объект-значение (value object)** — объект без идентичности, определяемый значением: сумма денег, адрес, интервал дат; удобно делать неизменяемым (`@dataclass(frozen=True)`);\n- **сервис** — операция, которая не принадлежит естественно одной сущности: «перевести деньги между двумя счетами»;\n- **DTO** — простой контейнер данных для передачи через границу слоя: запрос к сценарию и его результат.\n\n```python\nfrom dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass Money:                 # объект-значение\n    amount: int\n    currency: str = \"RUB\"\n\n@dataclass\nclass TransferResult:        # DTO — результат сценария\n    ok: bool\n    message: str\n\nprint(Money(100) == Money(100))   # True — равны по значению\n```\n\n## Модульная архитектура\n### Модули и пакеты\nВ реальном проекте слои живут в разных **модулях** (файлах `.py`) и **пакетах** (папках с модулями). Механику `import`, `sys.modules` и `__name__` вы уже знаете; теперь посмотрим, как раскладывать по ним код. Типичная структура небольшого приложения:\n\n```text\nshop/\n    __init__.py          # публичный интерфейс пакета\n    domain/\n        __init__.py\n        models.py        # сущности: Product, Order\n        rules.py         # правила: скидки, ограничения\n    services/\n        __init__.py\n        orders.py        # сценарии: place_order, cancel_order\n    adapters/\n        __init__.py\n        sqlite_repo.py   # хранение в SQLite\n        memory_repo.py   # хранение в памяти (для тестов)\n    cli.py               # консольный интерфейс\nmain.py                  # точка сборки\ntests/\n    test_rules.py\n    test_orders.py\n```\n\nЕсть два популярных способа группировки:\n\n- **по слоям** (как выше): `domain/`, `services/`, `adapters/`; удобно в небольших проектах;\n- **по функциональности** (feature-based): `orders/`, `users/`, `payments/`, а внутри каждого — свои модели, сервисы, адаптеры; удобно в больших проектах, где команды отвечают за разные области.\n\n### Связность и зацепление\nКачество модульного деления оценивают двумя понятиями:\n\n- **связность (cohesion)** — насколько части *одного* модуля связаны общей задачей; хочется **высокой**: в `rules.py` только правила, а не «правила плюс отправка писем»;\n- **зацепление (coupling)** — насколько модули зависят *друг от друга*; хочется **низкого**: модуль пользуется небольшим публичным интерфейсом соседа, а не лезет в его внутренности.\n\nПрактические правила:\n\n- имена с подчёркиванием (`_helper`, `_cache`) — внутренние, другие модули их не трогают;\n- в `__init__.py` пакета импортируют и перечисляют в `__all__` то, что считается публичным API; пользователи пишут `from shop import place_order`, не зная внутренней раскладки;\n- модуль импортирует только то, что ему действительно нужно.\n\n```python\n# shop/__init__.py\nfrom .services.orders import place_order, cancel_order\nfrom .domain.models import Order\n\n__all__ = [\"place_order\", \"cancel_order\", \"Order\"]\n```\n\nОтносительный импорт `from .services.orders import ...` означает «из модуля `services/orders.py` внутри *этого же* пакета». Он работает только внутри пакетов, не в запускаемом напрямую скрипте.\n\n### Метрики зависимостей\nДля модуля можно посчитать, сколько модулей зависит от него (**входящие** связи, fan-in, Ca) и от скольких зависит он (**исходящие**, fan-out, Ce). Отсюда **нестабильность** I = Ce / (Ca + Ce):\n\n- I близко к 0 — от модуля многие зависят, а он ни от кого: его трудно менять, он должен быть стабильным и абстрактным (домен, интерфейсы);\n- I близко к 1 — модуль зависит от многих, а от него никто: его легко менять (UI, точка сборки).\n\nПравило стабильных зависимостей: зависеть стоит в сторону **более стабильных** модулей. Это та же стрелка «снаружи внутрь», только измеренная числами.\n\n### Циклические импорты\nЕсли `a.py` импортирует `b.py`, а `b.py` — `a.py`, получается **цикл**. В Python это часто приводит к ошибке вида `ImportError: cannot import name ... (most likely due to a circular import)`: на момент второго импорта первый модуль выполнен лишь наполовину. Но даже когда цикл «работает», он сигнализирует о плохом делении: два модуля фактически стали одним.\n\nКак разрывать циклы:\n\n- вынести общий код в третий модуль, от которого зависят оба;\n- развернуть зависимость через интерфейс: нижний модуль объявляет абстракцию, верхний её реализует;\n- передавать зависимость параметром (внедрение зависимостей) вместо импорта;\n- в крайнем случае — импорт внутри функции (откладывает импорт до вызова, но маскирует проблему).\n\nПорядок, в котором модули без циклов можно загрузить «сначала зависимости, потом зависящие», — это **топологическая сортировка** графа импортов. Если такого порядка нет, в графе есть цикл. Это пригодится в задачах.\n\n### Пакет своими руками\nЧтобы увидеть пакет вживую, его можно создать во временной папке и импортировать. Так делают в тестах инструментов, а нам это поможет почувствовать, как слои раскладываются по файлам:\n\n```python\nimport sys, tempfile, shutil, importlib\nfrom pathlib import Path\n\nroot = Path(tempfile.mkdtemp())\npkg = root / \"calc_pkg\"\npkg.mkdir()\n(pkg / \"domain.py\").write_text(\"def vat(x):\\n    return x * 20 // 100\\n\")\n(pkg / \"service.py\").write_text(\n    \"from .domain import vat\\n\"\n    \"def price_with_vat(x):\\n    return x + vat(x)\\n\")\n(pkg / \"__init__.py\").write_text(\n    \"from .service import price_with_vat\\n__all__ = ['price_with_vat']\\n\")\n\nsys.path.insert(0, str(root))\nimportlib.invalidate_caches()\ntry:\n    import calc_pkg\n    print(calc_pkg.price_with_vat(1000))   # 1200\nfinally:\n    sys.path.remove(str(root))\n    for name in list(sys.modules):\n        if name == \"calc_pkg\" or name.startswith(\"calc_pkg.\"):\n            del sys.modules[name]\n    shutil.rmtree(root)\n```\n\nБлок `finally` убирает за собой: путь из `sys.path`, модули из `sys.modules` и временную папку. В общей среде (например, в одном интерпретаторе, где запускаются все задачи курса) это обязательно, иначе следующий запуск увидит старый модуль из кэша.\n\n### Как это выглядит в итоге\nСлои, разделение ответственности и модули — это один и тот же принцип на разных уровнях: функция делает одно, модуль собирает родственные функции, пакет — родственные модули, слой — пакеты одной роли. Зависимости идут от изменчивого к стабильному, от деталей к правилам, а соединяется всё в одной точке сборки.\n\n> Проверка на здоровье архитектуры: можно ли протестировать бизнес-правило, не трогая консоль, файлы, сеть и базу? Если да — ответственность разделена правильно.\n\n## Типичные ошибки\n- `print()` и `input()` внутри бизнес-логики: функцию нельзя переиспользовать и трудно тестировать.\n- Домен импортирует инфраструктуру (`import sqlite3` в модуле с правилами) — стрелка зависимости смотрит не туда.\n- «Модуль utils» на 2000 строк, куда складывают всё подряд: низкая связность.\n- Другие модули пользуются «приватными» именами с подчёркиванием — высокое зацепление.\n- Циклические импорты, которые «лечат» импортом внутри функции вместо пересмотра деления.\n- Слишком много слоёв для маленькой задачи: класс-интерфейс с одной реализацией «на всякий случай» и пять файлов ради десяти строк логики.",
    "tasks": [
      {
        "q": "Перепишите подсчёт среднего балла «по слоям»: отдельная функция разбирает строку, отдельная проверяет балл (бросает своё исключение InvalidScore), отдельная считает среднее, отдельная формирует текст отчёта. Печатает только основной код. Строки с недопустимым баллом в среднее не входят.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк: имя (одно слово) и целый балл через пробел. Допустимый балл — от 0 до 100 включительно.\n\nВыходные данные:\nСначала для каждой строки с недопустимым баллом (в порядке ввода) строка «Ошибка: ИМЯ: балл Б вне диапазона 0..100». Затем строка «Принято: K» — сколько баллов вошло в расчёт. Последняя строка — «Средний балл: X», где X — среднее принятых баллов с одним знаком после запятой (0.0, если принятых нет).",
        "lang": "python",
        "solution": "class InvalidScore(Exception):\n    pass\n\n\n# domain\ndef check_score(score):\n    if not 0 <= score <= 100:\n        raise InvalidScore(f\"балл {score} вне диапазона 0..100\")\n    return score\n\n\ndef average(scores):\n    return sum(scores) / len(scores) if scores else 0.0\n\n\n# parsing\ndef parse_line(line):\n    name, raw = line.split()\n    return name, int(raw)\n\n\n# application\ndef compute_report(lines):\n    good, errors = [], []\n    for line in lines:\n        name, score = parse_line(line)\n        try:\n            good.append(check_score(score))\n        except InvalidScore as e:\n            errors.append(f\"{name}: {e}\")\n    return good, errors\n\n\n# presentation\ndef render(good, errors):\n    out = [f\"Ошибка: {err}\" for err in errors]\n    out.append(f\"Принято: {len(good)}\")\n    out.append(f\"Средний балл: {average(good):.1f}\")\n    return \"\\n\".join(out)\n\n\nn = int(input())\nlines = [input() for _ in range(n)]\nprint(render(*compute_report(lines)))",
        "method": "Каждая функция отвечает за одно: parse_line знает формат строки, check_score — правило диапазона, average — формулу, render — вид отчёта. Ошибка домена — исключение, а превращает её в текст сценарий/представление. Обратите внимание, что среднее делится на число принятых баллов, а не на n, и что пустой список не приводит к делению на ноль.",
        "tests": [
          {
            "input": "4\nanna 90\nboris 101\nvera 75\ngleb -5",
            "expected": "Ошибка: boris: балл 101 вне диапазона 0..100\nОшибка: gleb: балл -5 вне диапазона 0..100\nПринято: 2\nСредний балл: 82.5"
          },
          {
            "input": "3\nx 100\ny 0\nz 50",
            "expected": "Принято: 3\nСредний балл: 50.0"
          },
          {
            "input": "2\na 200\nb 300",
            "expected": "Ошибка: a: балл 200 вне диапазона 0..100\nОшибка: b: балл 300 вне диапазона 0..100\nПринято: 0\nСредний балл: 0.0"
          }
        ]
      },
      {
        "q": "Сделайте список дел из трёх слоёв: репозиторий TaskRepository хранит задачи в словаре (id → задача), сервис TaskService реализует сценарии «добавить», «отметить выполненной», «список», а представление разбирает команды и печатает ответы. Номера задач выдаются по порядку с 1.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк-команд:\n«add ТЕКСТ» — добавить задачу (текст может содержать пробелы);\n«done N» — отметить задачу N выполненной;\n«list» — показать все задачи.\n\nВыходные данные:\nНа add — строка «Добавлена задача N». На done — «Задача N выполнена»; если задачи нет — «Нет задачи N»; если уже выполнена — «Задача N уже выполнена». На list — по строке на задачу в порядке номеров: «N. [x] ТЕКСТ» для выполненной и «N. [ ] ТЕКСТ» для невыполненной; если задач нет — «Список пуст».",
        "lang": "python",
        "solution": "class TaskNotFound(Exception):\n    pass\n\n\nclass AlreadyDone(Exception):\n    pass\n\n\nclass Task:\n    def __init__(self, task_id, text):\n        self.id = task_id\n        self.text = text\n        self.done = False\n\n\n# infrastructure\nclass TaskRepository:\n    def __init__(self):\n        self._data = {}\n        self._next_id = 1\n\n    def next_id(self):\n        value = self._next_id\n        self._next_id += 1\n        return value\n\n    def save(self, task):\n        self._data[task.id] = task\n\n    def get(self, task_id):\n        return self._data.get(task_id)\n\n    def all(self):\n        return [self._data[k] for k in sorted(self._data)]\n\n\n# application\nclass TaskService:\n    def __init__(self, repo):\n        self.repo = repo\n\n    def add(self, text):\n        task = Task(self.repo.next_id(), text)\n        self.repo.save(task)\n        return task.id\n\n    def complete(self, task_id):\n        task = self.repo.get(task_id)\n        if task is None:\n            raise TaskNotFound(task_id)\n        if task.done:\n            raise AlreadyDone(task_id)\n        task.done = True\n        self.repo.save(task)\n\n    def list_tasks(self):\n        return self.repo.all()\n\n\n# presentation\ndef handle(service, line):\n    cmd, _, arg = line.partition(\" \")\n    if cmd == \"add\":\n        return [f\"Добавлена задача {service.add(arg)}\"]\n    if cmd == \"done\":\n        n = int(arg)\n        try:\n            service.complete(n)\n            return [f\"Задача {n} выполнена\"]\n        except TaskNotFound:\n            return [f\"Нет задачи {n}\"]\n        except AlreadyDone:\n            return [f\"Задача {n} уже выполнена\"]\n    tasks = service.list_tasks()\n    if not tasks:\n        return [\"Список пуст\"]\n    return [f\"{t.id}. [{'x' if t.done else ' '}] {t.text}\" for t in tasks]\n\n\nservice = TaskService(TaskRepository())\nfor _ in range(int(input())):\n    for out in handle(service, input()):\n        print(out)",
        "method": "Репозиторий знает только, как хранить и выдавать задачи. Сервис содержит правила (нельзя завершить несуществующую или уже завершённую задачу) и сообщает о нарушениях исключениями. Представление переводит команды в вызовы сервиса и исключения — в текст. Сервис получает репозиторий через конструктор, поэтому хранение можно заменить, не трогая правила.",
        "tests": [
          {
            "input": "6\nadd купить хлеб\nadd позвонить маме\ndone 1\ndone 1\ndone 5\nlist",
            "expected": "Добавлена задача 1\nДобавлена задача 2\nЗадача 1 выполнена\nЗадача 1 уже выполнена\nНет задачи 5\n1. [x] купить хлеб\n2. [ ] позвонить маме"
          },
          {
            "input": "2\nlist\nadd учить Python",
            "expected": "Список пуст\nДобавлена задача 1"
          },
          {
            "input": "5\nadd a\nadd b\nadd c\ndone 3\nlist",
            "expected": "Добавлена задача 1\nДобавлена задача 2\nДобавлена задача 3\nЗадача 3 выполнена\n1. [ ] a\n2. [ ] b\n3. [x] c"
          }
        ]
      },
      {
        "q": "Банковский счёт с доменными ошибками. Класс Account (домен) поддерживает пополнение и снятие и бросает DomainError с текстом причины: сумма должна быть положительной; на счёте недостаточно средств; снятие больше лимита на одну операцию. Представление выполняет команды и превращает ошибки в строки.\n\nВходные данные:\nПервая строка — два целых числа через пробел: начальный баланс (от 0 до 10^6) и лимит на одно снятие (от 1 до 10^6). Вторая строка — целое число n (от 1 до 20). Далее n строк: «deposit СУММА» или «withdraw СУММА» (сумма — целое число, может быть 0 или отрицательной).\n\nВыходные данные:\nНа каждую команду одна строка: «OK: баланс Б» при успехе, иначе «Ошибка: ТЕКСТ», где ТЕКСТ — «сумма должна быть положительной», «превышен лимит Л» или «недостаточно средств (баланс Б)». Проверки выполняются именно в таком порядке. В конце строка «Итог: Б».",
        "lang": "python",
        "solution": "class DomainError(Exception):\n    pass\n\n\nclass Account:\n    def __init__(self, balance, limit):\n        self.balance = balance\n        self.limit = limit\n\n    @staticmethod\n    def _check_positive(amount):\n        if amount <= 0:\n            raise DomainError(\"сумма должна быть положительной\")\n\n    def deposit(self, amount):\n        self._check_positive(amount)\n        self.balance += amount\n\n    def withdraw(self, amount):\n        self._check_positive(amount)\n        if amount > self.limit:\n            raise DomainError(f\"превышен лимит {self.limit}\")\n        if amount > self.balance:\n            raise DomainError(f\"недостаточно средств (баланс {self.balance})\")\n        self.balance -= amount\n\n\ndef run_command(account, line):\n    cmd, raw = line.split()\n    action = account.deposit if cmd == \"deposit\" else account.withdraw\n    try:\n        action(int(raw))\n        return f\"OK: баланс {account.balance}\"\n    except DomainError as e:\n        return f\"Ошибка: {e}\"\n\n\nbalance, limit = map(int, input().split())\nacc = Account(balance, limit)\nfor _ in range(int(input())):\n    print(run_command(acc, input()))\nprint(f\"Итог: {acc.balance}\")",
        "method": "Правила живут в домене и сообщают о нарушениях исключением DomainError — без print. Представление (run_command) ловит только доменные ошибки и превращает их в текст. Порядок проверок задан правилом: сначала положительность, потом лимит, потом баланс. Выбор метода через переменную action избавляет от дублирования try/except.",
        "tests": [
          {
            "input": "100 500\n4\nwithdraw 30\nwithdraw 200\ndeposit 0\ndeposit 1000",
            "expected": "OK: баланс 70\nОшибка: недостаточно средств (баланс 70)\nОшибка: сумма должна быть положительной\nOK: баланс 1070\nИтог: 1070"
          },
          {
            "input": "0 50\n3\nwithdraw 60\ndeposit 40\nwithdraw 45",
            "expected": "Ошибка: превышен лимит 50\nOK: баланс 40\nОшибка: недостаточно средств (баланс 40)\nИтог: 40"
          },
          {
            "input": "1000 1000\n2\nwithdraw -1\nwithdraw 1000",
            "expected": "Ошибка: сумма должна быть положительной\nOK: баланс 0\nИтог: 0"
          }
        ]
      },
      {
        "q": "Проверьте, соблюдено ли правило зависимостей между слоями. Каждому модулю назначен слой с уровнем: domain — 1, application — 2, infrastructure — 3, presentation — 3. Модуль может импортировать модули своего уровня или ниже (более внутренние). Импорт модуля с более высоким уровнем — нарушение.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк: имя модуля и его слой через пробел (слой — одно из слов domain, application, infrastructure, presentation). Затем строка с целым числом m (от 0 до 50) и m строк «A B» — модуль A импортирует модуль B (оба есть в списке).\n\nВыходные данные:\nЕсли нарушений нет — одна строка «Нарушений нет». Иначе по строке на нарушение, отсортированные по A, затем по B: «A (слой) -> B (слой)», и последней строкой — «Всего нарушений: K».",
        "lang": "python",
        "solution": "LEVEL = {\"domain\": 1, \"application\": 2, \"infrastructure\": 3, \"presentation\": 3}\n\n\ndef find_violations(layers, imports):\n    bad = []\n    for a, b in imports:\n        if LEVEL[layers[b]] > LEVEL[layers[a]]:\n            bad.append((a, b))\n    return sorted(bad)\n\n\nlayers = {}\nfor _ in range(int(input())):\n    name, layer = input().split()\n    layers[name] = layer\nimports = []\nfor _ in range(int(input())):\n    a, b = input().split()\n    imports.append((a, b))\n\nviolations = find_violations(layers, imports)\nif not violations:\n    print(\"Нарушений нет\")\nelse:\n    for a, b in violations:\n        print(f\"{a} ({layers[a]}) -> {b} ({layers[b]})\")\n    print(f\"Всего нарушений: {len(violations)}\")",
        "method": "Уровень слоя — число, и правило «зависеть только внутрь» превращается в сравнение чисел: если уровень импортируемого модуля выше уровня импортирующего, стрелка смотрит наружу. Инфраструктура и представление — внешние слои одного уровня, им можно зависеть от прикладного слоя и домена. Сортировка кортежей (A, B) даёт нужный порядок.",
        "tests": [
          {
            "input": "5\nmodels domain\nrules domain\norders application\nsqlite_repo infrastructure\ncli presentation\n5\ncli orders\norders models\nrules orders\nmodels sqlite_repo\nsqlite_repo models",
            "expected": "models (domain) -> sqlite_repo (infrastructure)\nrules (domain) -> orders (application)\nВсего нарушений: 2"
          },
          {
            "input": "3\nmodels domain\nservice application\nmain presentation\n2\nmain service\nservice models",
            "expected": "Нарушений нет"
          },
          {
            "input": "4\nweb presentation\ndb infrastructure\nuse application\ncore domain\n4\nuse web\ncore db\nweb db\ncore use",
            "expected": "core (domain) -> db (infrastructure)\ncore (domain) -> use (application)\nuse (application) -> web (presentation)\nВсего нарушений: 3"
          }
        ]
      },
      {
        "q": "Определите порядок загрузки модулей: модуль можно загрузить, только когда загружены все модули, которые он импортирует. Если есть несколько модулей, готовых к загрузке, первым берите минимальный по алфавиту. Если из-за циклических импортов загрузить все модули нельзя, сообщите, какие остались.\n\nВходные данные:\nВ первой строке — целое число m (от 1 до 50). Далее m строк «A B» — модуль A импортирует модуль B. Множество модулей — все имена, встретившиеся в этих строках. Модуль не импортирует сам себя.\n\nВыходные данные:\nЕсли циклов нет — одна строка «Порядок: » и имена через пробел. Иначе две строки: «Загружены: » и имена в порядке загрузки через пробел (после двоеточия ничего, если не загружен ни один), затем «Цикл среди: » и оставшиеся модули по алфавиту через пробел.",
        "lang": "python",
        "solution": "import heapq\n\n\ndef load_order(edges):\n    deps = {}\n    users = {}\n    for a, b in edges:\n        deps.setdefault(a, set()).add(b)\n        deps.setdefault(b, set())\n        users.setdefault(b, []).append(a)\n    remaining = {m: len(d) for m, d in deps.items()}\n    ready = [m for m, k in remaining.items() if k == 0]\n    heapq.heapify(ready)\n    order = []\n    while ready:\n        m = heapq.heappop(ready)\n        order.append(m)\n        for u in users.get(m, []):\n            remaining[u] -= 1\n            if remaining[u] == 0:\n                heapq.heappush(ready, u)\n    stuck = sorted(m for m in deps if m not in set(order))\n    return order, stuck\n\n\nedges = []\nfor _ in range(int(input())):\n    a, b = input().split()\n    edges.append((a, b))\norder, stuck = load_order(edges)\nif not stuck:\n    print(\"Порядок:\", \" \".join(order))\nelse:\n    print((\"Загружены: \" + \" \".join(order)).rstrip())\n    print(\"Цикл среди:\", \" \".join(stuck))",
        "method": "Это топологическая сортировка (алгоритм Кана): у каждого модуля считаем число ещё не загруженных зависимостей; модули с нулём готовы. Загружая модуль, уменьшаем счётчики тех, кто его импортирует. heapq даёт минимальный по алфавиту из готовых. Модули, счётчик которых так и не дошёл до нуля, участвуют в цикле или зависят от цикла — их загрузить нельзя. Так линтеры и сборщики находят циклические импорты.",
        "tests": [
          {
            "input": "5\nmain cli\ncli services\nservices models\nservices repo\nrepo models",
            "expected": "Порядок: models repo services cli main"
          },
          {
            "input": "4\na b\nb c\nc a\nd a",
            "expected": "Загружены:\nЦикл среди: a b c d"
          },
          {
            "input": "4\nui core\ndb core\nconfig utils\ncore utils",
            "expected": "Порядок: utils config core db ui"
          }
        ]
      },
      {
        "q": "Порты и адаптеры. Ядро — сервис OrderService — оформляет заказ и уведомляет клиента через порт Notifier (абстрактный класс с методом send). Есть два адаптера: ConsoleNotifier сразу печатает «-> КЛИЕНТ: ТЕКСТ», а BufferNotifier копит сообщения и по команде flush печатает их пачкой. Какой адаптер подключить, решает точка сборки по первой строке ввода; ядро одинаково для обоих.\n\nВходные данные:\nПервая строка — «console» или «buffer». Вторая — целое число n (от 1 до 20). Далее n строк: «order КЛИЕНТ СУММА» (сумма — целое число) или «flush».\n\nВыходные данные:\nНа каждую команду order сервис печатает «Заказ N: КЛИЕНТ, СУММА» (N — номер заказа с 1), если сумма положительна, и отправляет уведомление «заказ N принят»; иначе печатает «Отклонён: КЛИЕНТ» и уведомляет «заказ отклонён». Уведомления выводятся адаптером: console — сразу после строки заказа; buffer — только по команде flush (все накопленные по порядку, после чего буфер очищается) и в самом конце программы, если что-то осталось. Команда flush в режиме console ничего не печатает.",
        "lang": "python",
        "solution": "from abc import ABC, abstractmethod\n\n\nclass Notifier(ABC):\n    @abstractmethod\n    def send(self, client, text): ...\n\n    def flush(self):\n        pass\n\n\nclass ConsoleNotifier(Notifier):\n    def send(self, client, text):\n        print(f\"-> {client}: {text}\")\n\n\nclass BufferNotifier(Notifier):\n    def __init__(self):\n        self.buffer = []\n\n    def send(self, client, text):\n        self.buffer.append(f\"-> {client}: {text}\")\n\n    def flush(self):\n        for line in self.buffer:\n            print(line)\n        self.buffer.clear()\n\n\nclass OrderService:\n    def __init__(self, notifier):\n        self.notifier = notifier\n        self.count = 0\n\n    def place(self, client, amount):\n        if amount <= 0:\n            print(f\"Отклонён: {client}\")\n            self.notifier.send(client, \"заказ отклонён\")\n            return\n        self.count += 1\n        print(f\"Заказ {self.count}: {client}, {amount}\")\n        self.notifier.send(client, f\"заказ {self.count} принят\")\n\n\ndef main():\n    kind = input().strip()\n    notifier = ConsoleNotifier() if kind == \"console\" else BufferNotifier()\n    service = OrderService(notifier)\n    for _ in range(int(input())):\n        parts = input().split()\n        if parts[0] == \"flush\":\n            notifier.flush()\n        else:\n            service.place(parts[1], int(parts[2]))\n    notifier.flush()\n\n\nmain()",
        "method": "Порт Notifier описывает, что нужно ядру, и ничего не говорит о способе доставки. Адаптеры реализуют порт по-разному. У flush есть реализация по умолчанию «ничего не делать», поэтому сервис и main не проверяют тип адаптера. Вся конкретика — в main (точке сборки): только там написаны имена ConsoleNotifier и BufferNotifier.",
        "tests": [
          {
            "input": "console\n3\norder anna 500\nflush\norder boris 0",
            "expected": "Заказ 1: anna, 500\n-> anna: заказ 1 принят\nОтклонён: boris\n-> boris: заказ отклонён"
          },
          {
            "input": "buffer\n4\norder anna 500\norder boris 0\nflush\norder vera 70",
            "expected": "Заказ 1: anna, 500\nОтклонён: boris\n-> anna: заказ 1 принят\n-> boris: заказ отклонён\nЗаказ 2: vera, 70\n-> vera: заказ 2 принят"
          },
          {
            "input": "buffer\n2\norder gleb 10\norder dina 20",
            "expected": "Заказ 1: gleb, 10\nЗаказ 2: dina, 20\n-> gleb: заказ 1 принят\n-> dina: заказ 2 принят"
          }
        ]
      },
      {
        "q": "Разложите программу по настоящему пакету. Создайте во временной папке пакет price_app_a34 с модулями domain.py (функция discount(total): 10% скидки, целочисленно, если total не меньше 1000, иначе 0), service.py (функция checkout(prices), которая относительным импортом берёт discount из domain и возвращает пару (сумма, сумма со скидкой)) и __init__.py, который экспортирует только checkout. Импортируйте пакет, посчитайте результат и обязательно уберите за собой: путь из sys.path, модули пакета из sys.modules, временную папку.\n\nВходные данные:\nОдна строка — цены товаров, целые числа через пробел (от 1 до 10 000, от 1 до 20 чисел).\n\nВыходные данные:\nЧетыре строки: «Сумма: S», «К оплате: P», «Публичное API: ИМЕНА» (содержимое __all__ пакета через запятую с пробелом) и «Модулей пакета в sys.modules после очистки: K».",
        "lang": "python",
        "solution": "import importlib\nimport shutil\nimport sys\nimport tempfile\nfrom pathlib import Path\n\nNAME = \"price_app_a34\"\n\nroot = Path(tempfile.mkdtemp())\npkg = root / NAME\npkg.mkdir()\n(pkg / \"domain.py\").write_text(\n    \"def discount(total):\\n\"\n    \"    return total // 10 if total >= 1000 else 0\\n\")\n(pkg / \"service.py\").write_text(\n    \"from .domain import discount\\n\"\n    \"def checkout(prices):\\n\"\n    \"    total = sum(prices)\\n\"\n    \"    return total, total - discount(total)\\n\")\n(pkg / \"__init__.py\").write_text(\n    \"from .service import checkout\\n\"\n    \"__all__ = ['checkout']\\n\")\n\nprices = [int(x) for x in input().split()]\nsys.path.insert(0, str(root))\nimportlib.invalidate_caches()\ntry:\n    app = importlib.import_module(NAME)\n    total, to_pay = app.checkout(prices)\n    api = \", \".join(app.__all__)\nfinally:\n    sys.path.remove(str(root))\n    for mod in list(sys.modules):\n        if mod == NAME or mod.startswith(NAME + \".\"):\n            del sys.modules[mod]\n    shutil.rmtree(root)\n\nleft = 0\nfor mod in sys.modules:\n    if mod == NAME or mod.startswith(NAME + \".\"):\n        left += 1\nprint(f\"Сумма: {total}\")\nprint(f\"К оплате: {to_pay}\")\nprint(f\"Публичное API: {api}\")\nprint(f\"Модулей пакета в sys.modules после очистки: {left}\")",
        "method": "Пакет — папка с __init__.py. Внутри пакета service.py импортирует domain относительным импортом «from .domain import discount», а __init__.py формирует публичный интерфейс и список __all__. importlib.import_module импортирует пакет по имени-строке; invalidate_caches нужен, потому что папка появилась уже во время работы программы. Блок finally гарантирует уборку, даже если что-то упало: иначе пакет остался бы в кэше sys.modules и мешал бы следующим запускам.",
        "tests": [
          {
            "input": "500 600",
            "expected": "Сумма: 1100\nК оплате: 990\nПубличное API: checkout\nМодулей пакета в sys.modules после очистки: 0"
          },
          {
            "input": "100 200 300",
            "expected": "Сумма: 600\nК оплате: 600\nПубличное API: checkout\nМодулей пакета в sys.modules после очистки: 0"
          },
          {
            "input": "1000 999 1",
            "expected": "Сумма: 2000\nК оплате: 1800\nПубличное API: checkout\nМодулей пакета в sys.modules после очистки: 0"
          }
        ]
      },
      {
        "q": "Посчитайте метрики зависимостей модулей. Для каждого модуля найдите Ca — сколько разных модулей импортируют его, Ce — сколько разных модулей импортирует он, и нестабильность I = Ce / (Ca + Ce) (для модуля без связей I = 0). Укажите самый стабильный и самый нестабильный модуль.\n\nВходные данные:\nВ первой строке — целое число m (от 1 до 50). Далее m строк «A B» — модуль A импортирует модуль B (A не равен B; одна и та же пара может повторяться — считайте её один раз). Модули — все имена из этих строк.\n\nВыходные данные:\nПо строке на модуль в алфавитном порядке: «ИМЯ Ca=X Ce=Y I=Z», где Z — с двумя знаками после запятой. Затем «Самый стабильный: ИМЯ» (минимальный I, при равенстве — первый по алфавиту) и «Самый нестабильный: ИМЯ» (максимальный I, при равенстве — первый по алфавиту).",
        "lang": "python",
        "solution": "def metrics(edges):\n    out_deps = {}\n    in_deps = {}\n    for a, b in edges:\n        out_deps.setdefault(a, set()).add(b)\n        in_deps.setdefault(b, set()).add(a)\n        out_deps.setdefault(b, set())\n        in_deps.setdefault(a, set())\n    result = {}\n    for m in out_deps:\n        ca, ce = len(in_deps[m]), len(out_deps[m])\n        result[m] = (ca, ce, ce / (ca + ce) if ca + ce else 0.0)\n    return result\n\n\nedges = []\nfor _ in range(int(input())):\n    a, b = input().split()\n    edges.append((a, b))\nres = metrics(edges)\nnames = sorted(res)\nfor m in names:\n    ca, ce, i = res[m]\n    print(f\"{m} Ca={ca} Ce={ce} I={i:.2f}\")\nprint(\"Самый стабильный:\", min(names, key=lambda m: res[m][2]))\nprint(\"Самый нестабильный:\", max(names, key=lambda m: res[m][2]))",
        "method": "Входящие и исходящие связи храним множествами — так повторы считаются один раз. min и max с ключом I при равенстве возвращают первый подходящий элемент, а список имён уже отсортирован — значит, первого по алфавиту. Модуль, который никто не импортирует (main, ui), получает I = 1 — его легко менять; модуль, от которого все зависят (models, log), — I = 0, он должен быть стабильным.",
        "tests": [
          {
            "input": "5\nmain service\nservice models\nrepo models\nmain repo\nservice repo",
            "expected": "main Ca=0 Ce=2 I=1.00\nmodels Ca=2 Ce=0 I=0.00\nrepo Ca=2 Ce=1 I=0.33\nservice Ca=1 Ce=2 I=0.67\nСамый стабильный: models\nСамый нестабильный: main"
          },
          {
            "input": "3\na b\na b\nb c",
            "expected": "a Ca=0 Ce=1 I=1.00\nb Ca=1 Ce=1 I=0.50\nc Ca=1 Ce=0 I=0.00\nСамый стабильный: c\nСамый нестабильный: a"
          },
          {
            "input": "6\nui core\napi core\ncore utils\ncli core\nutils log\napi log",
            "expected": "api Ca=0 Ce=2 I=1.00\ncli Ca=0 Ce=1 I=1.00\ncore Ca=3 Ce=1 I=0.25\nlog Ca=2 Ce=0 I=0.00\nui Ca=0 Ce=1 I=1.00\nutils Ca=1 Ce=1 I=0.50\nСамый стабильный: log\nСамый нестабильный: api"
          }
        ]
      },
      {
        "q": "Мини-конвейер «чистой архитектуры» для журнала операций. Инфраструктура разбирает строки «счёт;тип;сумма» в объект-значение Operation (frozen dataclass), сценарий применяет операции к балансам, презентер печатает отчёт. Ошибки разбора и правил не останавливают обработку: о каждой сообщается с номером строки.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк формата «счёт;тип;сумма»: счёт — слово, тип — in (поступление) или out (списание), сумма — целое положительное число. Строки могут быть повреждены: неверное число полей, неизвестный тип, сумма — не целое положительное число.\n\nВыходные данные:\nСначала для каждой проблемной строки по порядку: «строка K: неверный формат» (не три поля, сумма не число или не положительна), «строка K: неизвестный тип ТИП» или «строка K: недостаточно средств на СЧЁТ» (списание больше текущего баланса, баланс нового счёта — 0; такая операция не применяется). Затем «Балансы:» и по строке «СЧЁТ: СУММА» для всех счетов, у которых была хотя бы одна корректно разобранная строка, в алфавитном порядке.",
        "lang": "python",
        "solution": "from dataclasses import dataclass\n\n\nclass ParseError(Exception):\n    pass\n\n\nclass RuleError(Exception):\n    pass\n\n\n@dataclass(frozen=True)\nclass Operation:\n    account: str\n    kind: str\n    amount: int\n\n\n# infrastructure: parsing\ndef parse(line):\n    parts = line.split(\";\")\n    if len(parts) != 3 or not parts[2].isdigit() or int(parts[2]) <= 0:\n        raise ParseError(\"неверный формат\")\n    account, kind, raw = parts\n    if kind not in (\"in\", \"out\"):\n        raise ParseError(f\"неизвестный тип {kind}\")\n    return Operation(account, kind, int(raw))\n\n\n# domain + use case\nclass Ledger:\n    def __init__(self):\n        self.balances = {}\n\n    def apply(self, op):\n        current = self.balances.setdefault(op.account, 0)\n        if op.kind == \"out\":\n            if op.amount > current:\n                raise RuleError(f\"недостаточно средств на {op.account}\")\n            self.balances[op.account] = current - op.amount\n        else:\n            self.balances[op.account] = current + op.amount\n\n\ndef process(lines):\n    ledger = Ledger()\n    problems = []\n    for k, line in enumerate(lines, 1):\n        try:\n            ledger.apply(parse(line))\n        except (ParseError, RuleError) as e:\n            problems.append(f\"строка {k}: {e}\")\n    return ledger.balances, problems\n\n\n# presentation\ndef present(balances, problems):\n    out = list(problems)\n    out.append(\"Балансы:\")\n    for acc in sorted(balances):\n        out.append(f\"{acc}: {balances[acc]}\")\n    return \"\\n\".join(out)\n\n\nlines = [input() for _ in range(int(input()))]\nprint(present(*process(lines)))",
        "method": "Каждый слой бросает свои исключения: разбор — ParseError, правила — RuleError; сценарий process ловит оба, записывает проблему с номером строки и продолжает. Operation — неизменяемый объект-значение, его нельзя случайно испортить по дороге. Обратите внимание: счёт появляется в балансах, как только для него разобрана строка, даже если операция отклонена правилом (setdefault в apply), а строки с ошибкой формата счёт не создают.",
        "tests": [
          {
            "input": "6\nanna;in;500\nanna;out;200\nboris;out;10\nvera;gift;5\nanna;in\nboris;in;-3",
            "expected": "строка 3: недостаточно средств на boris\nстрока 4: неизвестный тип gift\nстрока 5: неверный формат\nстрока 6: неверный формат\nБалансы:\nanna: 300\nboris: 0"
          },
          {
            "input": "3\nx;in;1\ny;in;2\nx;out;1",
            "expected": "Балансы:\nx: 0\ny: 2"
          },
          {
            "input": "4\nbad line\nq;out;5\nq;in;7\nq;out;8",
            "expected": "строка 1: неверный формат\nстрока 2: недостаточно средств на q\nстрока 4: недостаточно средств на q\nБалансы:\nq: 7"
          }
        ]
      },
      {
        "q": "Библиотека из слоёв: домен (книги, читатели, правило «не больше двух книг на руках»), репозиторий в памяти, сервис со сценариями и консольное представление. Все бизнес-ошибки — исключения домена/сервиса с текстом.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 40). Далее n команд:\n«book КОД НАЗВАНИЕ» — добавить книгу (название может содержать пробелы; код уникален);\n«reader ИМЯ» — зарегистрировать читателя;\n«take ИМЯ КОД» — выдать книгу;\n«return ИМЯ КОД» — вернуть книгу;\n«report» — отчёт.\n\nВыходные данные:\nНа book и reader — «OK». На take и return — «OK» или «Ошибка: ТЕКСТ», где ТЕКСТ (проверки в таком порядке): «нет читателя ИМЯ», «нет книги КОД», для take — «книга КОД уже выдана», «у ИМЯ уже 2 книги»; для return — «книга КОД не у ИМЯ». На report — по строке на книгу в порядке кодов (сравнение строк): «КОД НАЗВАНИЕ: свободна» или «КОД НАЗВАНИЕ: у ИМЯ».",
        "lang": "python",
        "solution": "class LibraryError(Exception):\n    pass\n\n\nclass Book:\n    def __init__(self, code, title):\n        self.code = code\n        self.title = title\n        self.holder = None\n\n\nclass Reader:\n    LIMIT = 2\n\n    def __init__(self, name):\n        self.name = name\n        self.books = []\n\n    def can_take(self):\n        return len(self.books) < self.LIMIT\n\n\nclass MemoryRepo:\n    def __init__(self):\n        self.books = {}\n        self.readers = {}\n\n    def book(self, code):\n        if code not in self.books:\n            raise LibraryError(f\"нет книги {code}\")\n        return self.books[code]\n\n    def reader(self, name):\n        if name not in self.readers:\n            raise LibraryError(f\"нет читателя {name}\")\n        return self.readers[name]\n\n\nclass LibraryService:\n    def __init__(self, repo):\n        self.repo = repo\n\n    def add_book(self, code, title):\n        self.repo.books[code] = Book(code, title)\n\n    def add_reader(self, name):\n        self.repo.readers[name] = Reader(name)\n\n    def take(self, name, code):\n        reader = self.repo.reader(name)\n        book = self.repo.book(code)\n        if book.holder is not None:\n            raise LibraryError(f\"книга {code} уже выдана\")\n        if not reader.can_take():\n            raise LibraryError(f\"у {name} уже {Reader.LIMIT} книги\")\n        book.holder = name\n        reader.books.append(code)\n\n    def give_back(self, name, code):\n        reader = self.repo.reader(name)\n        book = self.repo.book(code)\n        if book.holder != name:\n            raise LibraryError(f\"книга {code} не у {name}\")\n        book.holder = None\n        reader.books.remove(code)\n\n    def report(self):\n        return [self.repo.books[c] for c in sorted(self.repo.books)]\n\n\ndef handle(service, line):\n    parts = line.split()\n    cmd = parts[0]\n    try:\n        if cmd == \"book\":\n            service.add_book(parts[1], \" \".join(parts[2:]))\n        elif cmd == \"reader\":\n            service.add_reader(parts[1])\n        elif cmd == \"take\":\n            service.take(parts[1], parts[2])\n        elif cmd == \"return\":\n            service.give_back(parts[1], parts[2])\n        else:\n            return [f\"{b.code} {b.title}: \" + (f\"у {b.holder}\" if b.holder else \"свободна\")\n                    for b in service.report()]\n        return [\"OK\"]\n    except LibraryError as e:\n        return [f\"Ошибка: {e}\"]\n\n\nservice = LibraryService(MemoryRepo())\nfor _ in range(int(input())):\n    for out in handle(service, input()):\n        print(out)",
        "method": "Правило лимита живёт в сущности Reader (can_take), поиск с ошибкой «нет …» — в репозитории, порядок проверок и изменение состояния — в сервисе, а текст ответов — только в handle. Порядок проверок задаётся порядком вызовов: сначала reader(), потом book(), потом правила. Представление ловит только LibraryError; любая другая ошибка была бы багом и не должна маскироваться.",
        "tests": [
          {
            "input": "11\nbook B1 Война и мир\nbook B2 Мастер и Маргарита\nbook B3 Идиот\nreader anna\nreader boris\ntake anna B1\ntake boris B1\ntake anna B2\ntake anna B3\nreturn boris B2\nreport",
            "expected": "OK\nOK\nOK\nOK\nOK\nOK\nОшибка: книга B1 уже выдана\nOK\nОшибка: у anna уже 2 книги\nОшибка: книга B2 не у boris\nB1 Война и мир: у anna\nB2 Мастер и Маргарита: у anna\nB3 Идиот: свободна"
          },
          {
            "input": "6\nreader anna\ntake anna X\ntake gleb X\nbook X Книга\nreturn anna X\nreport",
            "expected": "OK\nОшибка: нет книги X\nОшибка: нет читателя gleb\nOK\nОшибка: книга X не у anna\nX Книга: свободна"
          },
          {
            "input": "8\nbook A1 Азбука\nreader vera\ntake vera A1\nreturn vera A1\ntake vera A1\nreader dina\nreturn dina A1\nreport",
            "expected": "OK\nOK\nOK\nOK\nOK\nOK\nОшибка: книга A1 не у dina\nA1 Азбука: у vera"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "В каком направлении должны идти зависимости в слоистой архитектуре?",
        "o": [
          "От домена к представлению",
          "От внешних слоёв (UI, инфраструктура) к внутренним (сценарии, домен)",
          "В обе стороны, как удобнее",
          "Только от инфраструктуры к представлению"
        ],
        "a": 1,
        "e": "Внешние, часто меняющиеся слои зависят от стабильного ядра. Домен ничего не знает о консоли, базе и вебе."
      },
      {
        "q": "Какой фрагмент нарушает разделение ответственности сильнее всего?",
        "o": [
          "Функция calc_discount(total) возвращает число",
          "Функция render(report) возвращает строку",
          "Репозиторий возвращает список объектов",
          "Метод Order.total() вызывает input() и сохраняет заказ в SQLite"
        ],
        "a": 3,
        "e": "Сущность домена одновременно читает ввод и пишет в базу — в ней смешаны три слоя."
      },
      {
        "q": "Как в чистой архитектуре сценарий сохраняет данные, не зная о базе?",
        "o": [
          "Объявляет интерфейс (порт) репозитория, а реализация с базой передаётся ему снаружи",
          "Импортирует sqlite3 напрямую",
          "Сохраняет данные в глобальную переменную",
          "Никак: сценарии не сохраняют данные"
        ],
        "a": 0,
        "e": "Это инверсия зависимостей: интерфейс принадлежит внутреннему слою, реализация — внешнему."
      },
      {
        "q": "Что такое «адаптер» в гексагональной архитектуре?",
        "o": [
          "Ядро приложения",
          "Модуль с бизнес-правилами",
          "Конкретная реализация порта: консоль, HTTP-обработчик, база, почта",
          "Синоним слова «пакет»"
        ],
        "a": 2,
        "e": "Порты — интерфейсы, которые объявляет ядро; адаптеры подключают к ним внешний мир."
      },
      {
        "q": "Где обычно создаются конкретные объекты и соединяются друг с другом?",
        "o": [
          "В каждом классе, где они нужны",
          "В доменном слое",
          "В __init__.py каждого пакета",
          "В точке сборки (composition root), например в main()"
        ],
        "a": 3,
        "e": "Точка сборки — единственное место, знающее конкретные классы; остальные части видят интерфейсы."
      },
      {
        "q": "Модуль, от которого зависят многие, а сам он ни от кого не зависит, имеет нестабильность I = Ce/(Ca+Ce)…",
        "o": [
          "близкую к 1",
          "близкую к 0",
          "ровно 0.5",
          "отрицательную"
        ],
        "a": 1,
        "e": "Ce = 0, поэтому I = 0: модуль стабилен, его трудно менять, и он должен быть абстрактным (например, домен)."
      },
      {
        "q": "Что означает строка «from .domain import discount» внутри пакета?",
        "o": [
          "Импорт из модуля domain.py этого же пакета (относительный импорт)",
          "Импорт скрытого файла .domain",
          "Импорт из текущей рабочей папки",
          "Синтаксическую ошибку"
        ],
        "a": 0,
        "e": "Точка означает «текущий пакет». Такой импорт работает только в модулях, входящих в пакет."
      },
      {
        "q": "Что лучше всего описывает высокую связность (cohesion) модуля?",
        "o": [
          "Модуль импортирует много других модулей",
          "Модуль очень большой",
          "Части модуля объединены одной общей задачей",
          "Модуль используют все остальные"
        ],
        "a": 2,
        "e": "Высокая связность — всё в модуле про одно. Её стремятся повышать, а зацепление (coupling) между модулями — понижать."
      },
      {
        "q": "Модули a и b импортируют друг друга. Какой способ разрыва цикла считается правильным в первую очередь?",
        "o": [
          "Вынести общее в третий модуль или развернуть зависимость через интерфейс",
          "Переименовать один из модулей",
          "Объединить все модули проекта в один файл",
          "Удалить __init__.py"
        ],
        "a": 0,
        "e": "Цикл говорит о неудачном делении. Импорт внутри функции лишь прячет проблему."
      },
      {
        "q": "Зачем в __init__.py пакета задают __all__ и импортируют туда основные имена?",
        "o": [
          "Чтобы ускорить Python",
          "Без этого пакет не импортируется",
          "Чтобы запретить импорт пакета",
          "Чтобы описать публичный интерфейс пакета и скрыть внутреннюю раскладку модулей"
        ],
        "a": 3,
        "e": "Пользователи пишут from shop import place_order и не зависят от того, в каком внутреннем модуле лежит функция."
      }
    ]
  },
  {
    "id": "pya-18-2",
    "body": "## Что такое паттерны проектирования\nВ прошлом уроке вы разложили программу по слоям и научились прятать детали за интерфейсами. Внутри слоёв постоянно встречаются одни и те же задачи: выбрать алгоритм по настройке, создать объект по имени, оповестить нескольких подписчиков, отменить действие, подключить чужой класс с неудобным интерфейсом. У этих задач есть проверенные решения с общепринятыми названиями — **паттерны проектирования** (design patterns).\n\nПаттерн — не библиотека и не готовый код, а **схема решения**: какие роли есть у объектов и как они взаимодействуют. Классический каталог — книга «банды четырёх» (Gang of Four, 1994) с 23 паттернами в трёх группах:\n\n- **порождающие** — как создавать объекты: фабрика, абстрактная фабрика, строитель, одиночка (singleton), прототип;\n- **структурные** — как составлять объекты: адаптер, декоратор, фасад, компоновщик, заместитель (proxy);\n- **поведенческие** — как объекты взаимодействуют: стратегия, наблюдатель, команда, итератор, шаблонный метод, состояние.\n\nЗачем знать паттерны:\n\n- **общий словарь**: фраза «здесь стратегия, а уведомления через наблюдателя» объясняет устройство кода за секунду;\n- **готовые ответы** на типовые вопросы дизайна с известными плюсами и минусами;\n- **чтение чужого кода**: библиотеки Python полны паттернов (`logging.Handler` — наблюдатель и стратегия, `functools.wraps` — часть декоратора, `sqlite3.connect` — фабрика).\n\n> В Python многие паттерны проще, чем в Java или C++: функции — объекты первого класса, есть модули, декораторы, утиная типизация. Часто вместо иерархии классов хватает словаря функций. Пишите идиоматично, а не «как в книге».\n\n## Паттерны проектирования\n### Стратегия (Strategy)\n**Задача**: есть несколько взаимозаменяемых алгоритмов (способы доставки, скидки, сортировки), и нужно выбирать их во время работы, не обвешивая код цепочками `if/elif`.\n\n**Решение**: каждый алгоритм — отдельный объект с одинаковым интерфейсом; код-клиент получает стратегию и просто вызывает её.\n\n```python\nfrom abc import ABC, abstractmethod\n\nclass Shipping(ABC):\n    @abstractmethod\n    def cost(self, weight): ...\n\nclass Courier(Shipping):\n    def cost(self, weight):\n        return 300 + 50 * weight\n\nclass Pickup(Shipping):\n    def cost(self, weight):\n        return 0\n\nclass Checkout:\n    def __init__(self, shipping):\n        self.shipping = shipping          # стратегия приходит снаружи\n    def total(self, price, weight):\n        return price + self.shipping.cost(weight)\n\nprint(Checkout(Courier()).total(1000, 2))   # 1400\nprint(Checkout(Pickup()).total(1000, 2))    # 1000\n```\n\nВ Python стратегией часто бывает **обычная функция**: `sorted(items, key=...)` — классическая стратегия сравнения.\n\n```python\nSTRATEGIES = {\n    \"courier\": lambda w: 300 + 50 * w,\n    \"pickup\": lambda w: 0,\n}\nprint(STRATEGIES[\"courier\"](3))   # 450\n```\n\nНовый способ доставки — новый класс или новая запись в словаре; код `Checkout` не меняется.\n\n### Фабрика (Factory)\n**Задача**: создавать объекты нужного класса по входным данным (имени из конфига, типу из JSON), не разбрасывая `if kind == ...` по всей программе.\n\n**Решение**: одна функция или класс знает, как по описанию построить объект. Идиоматичный вариант — **реестр**: словарь «имя → класс», который заполняется декоратором регистрации.\n\n```python\nimport math\n\nSHAPES = {}\n\ndef register(name):\n    def deco(cls):\n        SHAPES[name] = cls\n        return cls\n    return deco\n\n@register(\"circle\")\nclass Circle:\n    def __init__(self, r):\n        self.r = r\n    def area(self):\n        return math.pi * self.r ** 2\n\n@register(\"rect\")\nclass Rect:\n    def __init__(self, w, h):\n        self.w, self.h = w, h\n    def area(self):\n        return self.w * self.h\n\ndef create_shape(kind, *args):              # фабрика\n    if kind not in SHAPES:\n        raise ValueError(f\"Неизвестная фигура: {kind}\")\n    return SHAPES[kind](*args)\n\nprint(round(create_shape(\"circle\", 1).area(), 2))   # 3.14\nprint(create_shape(\"rect\", 2, 3).area())            # 6\n```\n\nВарианты: **фабричный метод** — метод класса-создателя, который переопределяют наследники; **альтернативные конструкторы** — `@classmethod`, например `date.fromisoformat()` или `dict.fromkeys()`; **абстрактная фабрика** — объект, создающий целое семейство согласованных объектов (кнопки и окна одной темы оформления).\n\n### Наблюдатель (Observer)\n**Задача**: когда в объекте что-то происходит, нужно оповестить заранее неизвестный набор заинтересованных: записать в журнал, отправить письмо, обновить статистику. Сам объект не должен знать, кто именно слушает.\n\n**Решение**: объект-**издатель** хранит список **подписчиков** (обычно функций) и вызывает их при событии.\n\n```python\nclass EventBus:\n    def __init__(self):\n        self._subs = {}\n    def subscribe(self, event, handler):\n        self._subs.setdefault(event, []).append(handler)\n    def unsubscribe(self, event, handler):\n        self._subs.get(event, []).remove(handler)\n    def publish(self, event, data):\n        for handler in list(self._subs.get(event, [])):\n            handler(data)\n\nbus = EventBus()\nbus.subscribe(\"order\", lambda d: print(\"лог:\", d))\nbus.subscribe(\"order\", lambda d: print(\"письмо клиенту о заказе\", d))\nbus.publish(\"order\", 42)\n# лог: 42\n# письмо клиенту о заказе 42\n```\n\n`list(...)` в `publish` делает копию: подписчик может отписаться прямо во время рассылки, и цикл не сломается. Наблюдатель ослабляет связи между модулями: модуль заказов публикует событие, а модули писем и статистики подписываются на него, не будучи импортированными в заказы. Минус — сложнее проследить, что произойдёт при событии.\n\n### Декоратор (Decorator) как паттерн\n**Задача**: добавлять объекту обязанности (логирование, кэш, надбавку к цене) динамически и в любых комбинациях, не плодя подклассы `CoffeeWithMilkAndSyrup`.\n\n**Решение**: объект-**обёртка** реализует тот же интерфейс, что и оборачиваемый, хранит его внутри и добавляет своё поведение до или после делегирования.\n\n```python\nclass Coffee:\n    def price(self):\n        return 100\n    def name(self):\n        return \"кофе\"\n\nclass Addon:                      # базовая обёртка\n    def __init__(self, inner):\n        self.inner = inner\n\nclass Milk(Addon):\n    def price(self):\n        return self.inner.price() + 30\n    def name(self):\n        return self.inner.name() + \" + молоко\"\n\nclass Syrup(Addon):\n    def price(self):\n        return self.inner.price() + 20\n    def name(self):\n        return self.inner.name() + \" + сироп\"\n\ndrink = Syrup(Milk(Milk(Coffee())))\nprint(drink.name(), drink.price())\n# кофе + молоко + молоко + сироп 180\n```\n\nНе путайте с синтаксисом `@decorator` из второго блока: функция-декоратор — это тот же паттерн, применённый к функциям (обёртка с тем же «интерфейсом вызова»). Паттерн шире: он оборачивает объекты во время работы программы, и обёртки можно сочетать в любом порядке.\n\n### Адаптер (Adapter)\n**Задача**: есть готовый класс (старый модуль, сторонняя библиотека) с неподходящим интерфейсом, а код ждёт другой интерфейс. Менять чужой класс нельзя.\n\n**Решение**: класс-**адаптер** реализует нужный интерфейс и внутри переводит вызовы к старому объекту.\n\n```python\nclass OldThermometer:              # чужой код: Фаренгейты, свой метод\n    def read_f(self):\n        return 212.0\n\nclass CelsiusSensor:               # интерфейс, который ждёт наш код\n    def celsius(self):\n        raise NotImplementedError\n\nclass ThermometerAdapter(CelsiusSensor):\n    def __init__(self, old):\n        self.old = old\n    def celsius(self):\n        return round((self.old.read_f() - 32) * 5 / 9, 1)\n\ndef report(sensor):\n    print(f\"Температура: {sensor.celsius()} °C\")\n\nreport(ThermometerAdapter(OldThermometer()))   # Температура: 100.0 °C\n```\n\nАдаптеры из гексагональной архитектуры прошлого урока — ровно этот паттерн: они подключают базу или почтовый сервис к порту, который объявило ядро.\n\n### Одиночка (Singleton)\n**Задача**: у класса должен быть ровно один экземпляр на всю программу (конфигурация, пул соединений), доступный из разных мест.\n\nКлассическая реализация переопределяет `__new__`:\n\n```python\nclass Config:\n    _instance = None\n    def __new__(cls):\n        if cls._instance is None:\n            cls._instance = super().__new__(cls)\n            cls._instance.values = {}\n        return cls._instance\n\na = Config()\nb = Config()\na.values[\"debug\"] = True\nprint(a is b, b.values)   # True {'debug': True}\n```\n\nОбратите внимание: данные создаются в `__new__` только один раз. Если бы `values = {}` стояло в `__init__`, оно обнулялось бы при каждом вызове `Config()`.\n\nВ Python одиночку чаще всего заменяет **модуль**: модуль импортируется один раз и кэшируется в `sys.modules`, поэтому объект `settings = Settings()` в модуле `config.py` и так единственный. Ещё вариант — функция с `functools.cache`, которая создаёт объект при первом вызове.\n\nОсторожно: одиночка — это **глобальное состояние**. Его трудно подменить в тестах, и он скрывает зависимости (по сигнатуре функции не видно, что она читает конфиг). Многие считают его антипаттерном; лучше создать объект один раз в точке сборки и передавать его явно.\n\n### Команда (Command)\n**Задача**: действия нужно хранить, ставить в очередь, логировать, **отменять и повторять** (undo/redo), выполнять позже.\n\n**Решение**: каждое действие — объект с методами `execute()` и `undo()`. Объект-**вызывающий** (invoker) выполняет команды и хранит историю.\n\n```python\nclass AppendText:\n    def __init__(self, doc, text):\n        self.doc, self.text = doc, text\n    def execute(self):\n        self.doc.append(self.text)\n    def undo(self):\n        self.doc.pop()\n\nclass History:\n    def __init__(self):\n        self.done = []\n    def run(self, cmd):\n        cmd.execute()\n        self.done.append(cmd)\n    def undo(self):\n        if self.done:\n            self.done.pop().undo()\n\ndoc = []\nh = History()\nh.run(AppendText(doc, \"Привет\"))\nh.run(AppendText(doc, \"мир\"))\nh.undo()\nprint(doc)   # ['Привет']\n```\n\nДля повтора (redo) хранят второй стек отменённых команд; любая новая команда этот стек очищает. Команды встречаются в редакторах, очередях задач, миграциях баз данных и транзакциях.\n\n### Репозиторий (Repository)\n**Задача**: бизнес-логика не должна знать, как хранятся данные — SQL, файл, словарь, внешний API.\n\n**Решение**: **репозиторий** — объект с интерфейсом «коллекции»: `add`, `get`, `list`, `remove`. Сервис работает с ним, не видя SQL. Реализаций может быть несколько, и они взаимозаменяемы.\n\n```python\nimport sqlite3\n\nclass MemoryUserRepo:\n    def __init__(self):\n        self.rows = {}\n    def add(self, name, city):\n        self.rows[name] = city\n    def by_city(self, city):\n        return sorted(n for n, c in self.rows.items() if c == city)\n\nclass SqliteUserRepo:\n    def __init__(self):\n        self.db = sqlite3.connect(\":memory:\")\n        self.db.execute(\"CREATE TABLE users (name TEXT PRIMARY KEY, city TEXT)\")\n    def add(self, name, city):\n        self.db.execute(\"INSERT OR REPLACE INTO users VALUES (?, ?)\", (name, city))\n    def by_city(self, city):\n        cur = self.db.execute(\n            \"SELECT name FROM users WHERE city = ? ORDER BY name\", (city,))\n        return [row[0] for row in cur]\n\nfor repo in (MemoryUserRepo(), SqliteUserRepo()):\n    repo.add(\"anna\", \"Казань\")\n    repo.add(\"boris\", \"Омск\")\n    print(repo.by_city(\"Казань\"))\n# ['anna']\n# ['anna']\n```\n\nРепозиторий — главный исходящий порт в «чистой» архитектуре. В тестах используют репозиторий в памяти, в работе — с базой.\n\n### Как не злоупотреблять паттернами\n- Применяйте паттерн, когда появилась проблема, которую он решает, а не «на будущее».\n- Если стратегия — одна функция, не нужен абстрактный класс с одной реализацией: хватит параметра-функции.\n- Название паттерна в имени класса (`OrderFactory`, `PriceStrategy`) помогает читателю, но только если это действительно он.\n\n## Dependency Injection\n### Проблема скрытых зависимостей\nПосмотрим на сервис, который сам создаёт всё, что ему нужно:\n\n```python\nimport datetime\n\nclass ReportService:\n    def __init__(self):\n        self.repo = SqliteRepo(\"prod.db\")       # жёстко зашита база\n    def daily(self):\n        today = datetime.date.today()           # жёстко зашито время\n        return self.repo.orders_for(today)\n```\n\nКак проверить такой сервис тестом? Он всегда лезет в боевую базу, а результат зависит от сегодняшней даты. Зависимости **спрятаны внутри** и не заменяются.\n\n### Внедрение зависимостей\n**Dependency Injection (DI, внедрение зависимостей)** — объект не создаёт свои зависимости сам, а **получает их снаружи**. Это прямое продолжение принципа инверсии зависимостей: класс зависит от абстракции, а конкретную реализацию ему передают.\n\n```python\nclass ReportService:\n    def __init__(self, repo, clock):\n        self.repo = repo\n        self.clock = clock          # функция, возвращающая текущую дату\n    def daily(self):\n        return self.repo.orders_for(self.clock())\n\n# в работе\n# service = ReportService(SqliteRepo(\"prod.db\"), datetime.date.today)\n# в тесте\nclass FakeRepo:\n    def orders_for(self, day):\n        return [f\"заказ за {day}\"]\n\nservice = ReportService(FakeRepo(), lambda: \"2024-01-15\")\nprint(service.daily())   # ['заказ за 2024-01-15']\n```\n\n### Способы внедрения\n- **через конструктор** — зависимость передаётся в `__init__`; самый распространённый и честный способ: по сигнатуре сразу видно, что нужно объекту, а объект без зависимостей просто не создать;\n- **через параметр метода** — зависимость нужна только одной операции: `export(report, writer)`;\n- **через атрибут (setter)** — зависимость задают после создания: `service.logger = ...`; гибко, но объект может оказаться недонастроенным;\n- **значение по умолчанию** — удобный компромисс: `def __init__(self, clock=time.time)`; в работе ничего передавать не нужно, в тесте подставляют подделку.\n\n```python\nimport time\n\nclass Timer:\n    def __init__(self, clock=time.monotonic):   # по умолчанию — настоящие часы\n        self.clock = clock\n        self.start = clock()\n    def elapsed(self):\n        return self.clock() - self.start\n\nticks = iter([10, 13])              # подделка часов для теста\nt = Timer(clock=lambda: next(ticks))\nprint(t.elapsed())   # 3\n```\n\n### Точка сборки и контейнеры\nВсе зависимости соединяются в **точке сборки** — в `main()`. Там создаются конкретные классы и передаются друг другу:\n\n```python\ndef main():\n    repo = MemoryUserRepo()\n    bus = EventBus()\n    service = UserService(repo, bus)     # всё внедрено явно\n    cli = Cli(service)\n    cli.run()\n```\n\nВ больших приложениях ручная сборка становится громоздкой, и используют **DI-контейнер**: в нём регистрируют, как создавать каждый тип, а контейнер сам строит граф объектов. Контейнер определяет зависимости по аннотациям параметров `__init__` и управляет **временем жизни**: **singleton** — один экземпляр на весь контейнер, **transient** — новый экземпляр при каждом запросе. В Python есть библиотеки `dependency-injector`, `injector`, `punq`, а веб-фреймворк FastAPI имеет встроенную систему `Depends`. Простейший контейнер легко написать самому:\n\n```python\nimport inspect\n\nclass Container:\n    def __init__(self):\n        self.providers = {}\n        self.singletons = {}\n    def register(self, cls, singleton=False):\n        self.providers[cls] = singleton\n    def resolve(self, cls):\n        if cls in self.singletons:\n            return self.singletons[cls]\n        params = inspect.signature(cls.__init__).parameters\n        kwargs = {}\n        for name, p in params.items():\n            if name == \"self\" or p.kind in (p.VAR_POSITIONAL, p.VAR_KEYWORD):\n                continue          # у object.__init__ есть *args и **kwargs\n            kwargs[name] = self.resolve(p.annotation)\n        obj = cls(**kwargs)\n        if self.providers[cls]:\n            self.singletons[cls] = obj\n        return obj\n\nclass Db:\n    pass\n\nclass Repo:\n    def __init__(self, db: Db):\n        self.db = db\n\nc = Container()\nc.register(Db, singleton=True)\nc.register(Repo)\nr1, r2 = c.resolve(Repo), c.resolve(Repo)\nprint(r1 is r2, r1.db is r2.db)   # False True\n```\n\n### DI и тестирование\nГлавный практический выигрыш DI — тесты. Если сервис получает репозиторий, часы, генератор идентификаторов и отправщик писем через конструктор, тест подставляет предсказуемые подделки: репозиторий в памяти, часы, которые всегда возвращают одну дату, счётчик вместо случайных UUID, список вместо отправки писем. Тест становится быстрым, детерминированным и не трогает внешний мир. С `unittest.mock` из блока о тестировании это делается ещё короче.\n\n### Частые ошибки\n- **Service locator** вместо DI: объект сам лезет в глобальный реестр `registry.get(\"db\")` — зависимость снова спрятана.\n- Слишком много зависимостей у одного класса (шесть-семь параметров конструктора) — признак, что класс делает слишком много.\n- Внедрение ради внедрения: передавать снаружи то, что никогда не меняется (`math.sqrt`), незачем.\n- Одиночки и глобальные переменные вместо явной передачи — их трудно подменить в тестах, и состояние «протекает» между тестами.\n\n> Короткое правило: создавайте объекты в одном месте (точке сборки), а используйте — во многих; всё, что связано с внешним миром или временем, принимайте параметром.",
    "tasks": [
      {
        "q": "Стратегия доставки. Класс Checkout получает стратегию расчёта доставки и считает итог заказа. Стратегии: courier — 300 + 50 за каждый килограмм; post — 150 + 30 за килограмм, но не меньше 200; pickup — 0; express — двойная стоимость курьера. Выберите стратегию по имени через словарь, без цепочки if/elif.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10). Далее n строк: имя стратегии, цена товаров и вес в килограммах — через пробел (цена и вес — целые неотрицательные числа). Имя может быть неизвестным.\n\nВыходные данные:\nНа каждую строку: «ИМЯ: доставка D, итого T» или «Неизвестная доставка: ИМЯ».",
        "lang": "python",
        "solution": "class Courier:\n    def cost(self, weight):\n        return 300 + 50 * weight\n\n\nclass Post:\n    def cost(self, weight):\n        return max(200, 150 + 30 * weight)\n\n\nclass Pickup:\n    def cost(self, weight):\n        return 0\n\n\nclass Express:\n    def __init__(self):\n        self.base = Courier()\n\n    def cost(self, weight):\n        return 2 * self.base.cost(weight)\n\n\nSTRATEGIES = {\"courier\": Courier, \"post\": Post, \"pickup\": Pickup, \"express\": Express}\n\n\nclass Checkout:\n    def __init__(self, shipping):\n        self.shipping = shipping\n\n    def total(self, price, weight):\n        delivery = self.shipping.cost(weight)\n        return delivery, price + delivery\n\n\nfor _ in range(int(input())):\n    name, price, weight = input().split()\n    if name not in STRATEGIES:\n        print(f\"Неизвестная доставка: {name}\")\n        continue\n    delivery, total = Checkout(STRATEGIES[name]()).total(int(price), int(weight))\n    print(f\"{name}: доставка {delivery}, итого {total}\")",
        "method": "Все стратегии имеют один метод cost(weight), поэтому Checkout не знает, какая именно ему досталась. Словарь «имя → класс» заменяет if/elif: новая доставка — новая запись. Express переиспользует Courier композицией, а не копированием формулы.",
        "tests": [
          {
            "input": "4\ncourier 1000 2\npost 500 1\npickup 700 10\ndrone 100 1",
            "expected": "courier: доставка 400, итого 1400\npost: доставка 200, итого 700\npickup: доставка 0, итого 700\nНеизвестная доставка: drone"
          },
          {
            "input": "2\nexpress 1000 3\npost 0 5",
            "expected": "express: доставка 900, итого 1900\npost: доставка 300, итого 300"
          },
          {
            "input": "1\npickup 0 0",
            "expected": "pickup: доставка 0, итого 0"
          }
        ]
      },
      {
        "q": "Фабрика фигур с реестром. Классы фигур регистрируются в словаре декоратором register(имя); функция create(строка) по первому слову создаёт фигуру с числовыми параметрами. Фигуры: circle R (площадь π·R², периметр 2·π·R), rect W H, square A, triangle A B C (площадь по формуле Герона).\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10). Далее n строк: имя фигуры и её параметры через пробел (дробные положительные числа; треугольник всегда существует). Имя может быть неизвестным.\n\nВыходные данные:\nНа каждую строку: «ИМЯ: площадь S, периметр P» (S и P с двумя знаками после запятой) или «Неизвестная фигура: ИМЯ». Последняя строка — «Зарегистрировано: ИМЕНА» — имена из реестра по алфавиту через запятую с пробелом.",
        "lang": "python",
        "solution": "import math\n\nREGISTRY = {}\n\n\ndef register(name):\n    def deco(cls):\n        REGISTRY[name] = cls\n        return cls\n    return deco\n\n\n@register(\"circle\")\nclass Circle:\n    def __init__(self, r):\n        self.r = r\n\n    def area(self):\n        return math.pi * self.r ** 2\n\n    def perimeter(self):\n        return 2 * math.pi * self.r\n\n\n@register(\"rect\")\nclass Rect:\n    def __init__(self, w, h):\n        self.w, self.h = w, h\n\n    def area(self):\n        return self.w * self.h\n\n    def perimeter(self):\n        return 2 * (self.w + self.h)\n\n\n@register(\"square\")\nclass Square(Rect):\n    def __init__(self, a):\n        super().__init__(a, a)\n\n\n@register(\"triangle\")\nclass Triangle:\n    def __init__(self, a, b, c):\n        self.sides = (a, b, c)\n\n    def perimeter(self):\n        return sum(self.sides)\n\n    def area(self):\n        p = self.perimeter() / 2\n        a, b, c = self.sides\n        return math.sqrt(p * (p - a) * (p - b) * (p - c))\n\n\ndef create(line):\n    kind, *params = line.split()\n    if kind not in REGISTRY:\n        raise KeyError(kind)\n    return kind, REGISTRY[kind](*map(float, params))\n\n\nfor _ in range(int(input())):\n    try:\n        kind, shape = create(input())\n        print(f\"{kind}: площадь {shape.area():.2f}, периметр {shape.perimeter():.2f}\")\n    except KeyError as e:\n        print(f\"Неизвестная фигура: {e.args[0]}\")\nprint(\"Зарегистрировано:\", \", \".join(sorted(REGISTRY)))",
        "method": "Декоратор с аргументом register(name) кладёт класс в реестр и возвращает его без изменений. Фабрика create ничего не знает о конкретных классах — она ищет конструктор в словаре и передаёт ему параметры через распаковку. Чтобы добавить фигуру, достаточно написать класс с @register — фабрику менять не нужно.",
        "tests": [
          {
            "input": "3\ncircle 1\nrect 2 3.5\nhexagon 4",
            "expected": "circle: площадь 3.14, периметр 6.28\nrect: площадь 7.00, периметр 11.00\nНеизвестная фигура: hexagon\nЗарегистрировано: circle, rect, square, triangle"
          },
          {
            "input": "2\nsquare 2.5\ntriangle 3 4 5",
            "expected": "square: площадь 6.25, периметр 10.00\ntriangle: площадь 6.00, периметр 12.00\nЗарегистрировано: circle, rect, square, triangle"
          },
          {
            "input": "1\ncircle 0.5",
            "expected": "circle: площадь 0.79, периметр 3.14\nЗарегистрировано: circle, rect, square, triangle"
          }
        ]
      },
      {
        "q": "Наблюдатель: шина событий. Подписчики — это именованные обработчики, которые печатают «ИМЯ получил СОБЫТИЕ: ДАННЫЕ». Шина вызывает подписчиков события в порядке подписки; повторная подписка того же имени на то же событие игнорируется.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30). Далее n команд:\n«sub ИМЯ СОБЫТИЕ» — подписать;\n«unsub ИМЯ СОБЫТИЕ» — отписать (если подписки нет — ничего не делать);\n«emit СОБЫТИЕ ДАННЫЕ» — опубликовать событие (данные — строка, может содержать пробелы).\n\nВыходные данные:\nНа каждую emit — строки подписчиков, а если подписчиков нет — «СОБЫТИЕ: нет подписчиков». Команды sub и unsub ничего не печатают. В конце строка «Подписок: K» — общее число активных подписок.",
        "lang": "python",
        "solution": "class EventBus:\n    def __init__(self):\n        self._subs = {}\n\n    def subscribe(self, event, name, handler):\n        handlers = self._subs.setdefault(event, {})\n        if name not in handlers:\n            handlers[name] = handler\n\n    def unsubscribe(self, event, name):\n        self._subs.get(event, {}).pop(name, None)\n\n    def publish(self, event, data):\n        handlers = list(self._subs.get(event, {}).values())\n        for handler in handlers:\n            handler(event, data)\n        return len(handlers)\n\n    def count(self):\n        return sum(len(h) for h in self._subs.values())\n\n\ndef make_handler(name):\n    def handler(event, data):\n        print(f\"{name} получил {event}: {data}\")\n    return handler\n\n\nbus = EventBus()\nfor _ in range(int(input())):\n    cmd, rest = input().split(\" \", 1)\n    if cmd == \"sub\":\n        name, event = rest.split()\n        bus.subscribe(event, name, make_handler(name))\n    elif cmd == \"unsub\":\n        name, event = rest.split()\n        bus.unsubscribe(event, name)\n    else:\n        event, _, data = rest.partition(\" \")\n        if bus.publish(event, data) == 0:\n            print(f\"{event}: нет подписчиков\")\nprint(f\"Подписок: {bus.count()}\")",
        "method": "Издатель хранит подписчиков в словаре «событие → {имя: обработчик}»; словарь сохраняет порядок вставки, поэтому вызовы идут в порядке подписки, а проверка имени отсекает повтор. Обработчики создаёт фабрика-замыкание make_handler. publish копирует список, чтобы подписчик мог отписаться во время рассылки. Издатель не знает, что делают подписчики, — в этом смысл паттерна.",
        "tests": [
          {
            "input": "6\nsub log order\nsub mail order\nemit order заказ 42\nunsub log order\nemit order заказ 43\nemit pay 100",
            "expected": "log получил order: заказ 42\nmail получил order: заказ 42\nmail получил order: заказ 43\npay: нет подписчиков\nПодписок: 1"
          },
          {
            "input": "4\nsub a x\nsub a x\nsub b y\nemit x hello world",
            "expected": "a получил x: hello world\nПодписок: 2"
          },
          {
            "input": "3\nemit start go\nsub stats start\nunsub ghost start",
            "expected": "start: нет подписчиков\nПодписок: 1"
          }
        ]
      },
      {
        "q": "Декоратор как паттерн: напиток и добавки. Базовые напитки: coffee (100, «кофе») и tea (60, «чай»). Добавки-обёртки: milk (+30, «молоко»), syrup (+20, «сироп»), double (удваивает текущую цену, «двойной»). Каждая обёртка хранит внутренний напиток и реализует те же методы price() и name(). Имя строится так: обёртки milk и syrup дописывают « + ДОБАВКА» справа, а double добавляет «двойной » слева.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10). Далее n строк: базовый напиток и затем ноль или больше добавок через пробел, в порядке оборачивания.\n\nВыходные данные:\nНа каждую строку — «НАЗВАНИЕ: ЦЕНА».",
        "lang": "python",
        "solution": "class Coffee:\n    def price(self):\n        return 100\n\n    def name(self):\n        return \"кофе\"\n\n\nclass Tea:\n    def price(self):\n        return 60\n\n    def name(self):\n        return \"чай\"\n\n\nclass Addon:\n    def __init__(self, inner):\n        self.inner = inner\n\n\nclass Milk(Addon):\n    def price(self):\n        return self.inner.price() + 30\n\n    def name(self):\n        return self.inner.name() + \" + молоко\"\n\n\nclass Syrup(Addon):\n    def price(self):\n        return self.inner.price() + 20\n\n    def name(self):\n        return self.inner.name() + \" + сироп\"\n\n\nclass Double(Addon):\n    def price(self):\n        return self.inner.price() * 2\n\n    def name(self):\n        return \"двойной \" + self.inner.name()\n\n\nBASES = {\"coffee\": Coffee, \"tea\": Tea}\nADDONS = {\"milk\": Milk, \"syrup\": Syrup, \"double\": Double}\n\nfor _ in range(int(input())):\n    base, *addons = input().split()\n    drink = BASES[base]()\n    for a in addons:\n        drink = ADDONS[a](drink)\n    print(f\"{drink.name()}: {drink.price()}\")",
        "method": "Каждая обёртка сама по себе — тоже напиток (методы price и name), поэтому обёртки складываются в любом порядке и количестве: цикл просто заворачивает текущий объект в следующий. От порядка зависит результат: «double, затем milk» и «milk, затем double» дают разные цены. Наследованием пришлось бы заводить класс на каждую комбинацию.",
        "tests": [
          {
            "input": "3\ncoffee\ncoffee milk syrup\ntea milk milk",
            "expected": "кофе: 100\nкофе + молоко + сироп: 150\nчай + молоко + молоко: 120"
          },
          {
            "input": "2\ncoffee double milk\ncoffee milk double",
            "expected": "двойной кофе + молоко: 230\nдвойной кофе + молоко: 260"
          },
          {
            "input": "1\ntea syrup double double",
            "expected": "двойной двойной чай + сироп: 320"
          }
        ]
      },
      {
        "q": "Адаптер для старых датчиков. Код отчёта работает с интерфейсом «датчик»: метод celsius() возвращает температуру в °C. Есть два старых класса с другим интерфейсом: FahrenheitProbe (метод read_f() — °F) и KelvinMeter (метод kelvin() — K). Напишите адаптеры и функцию отчёта, которая принимает только датчики.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10). Далее n строк: тип и показание через пробел. Тип — c (уже нужный интерфейс, класс CelsiusSensor), f (FahrenheitProbe) или k (KelvinMeter); показание — дробное число.\n\nВыходные данные:\nНа каждую строку — «Датчик N: T °C» (N — номер с 1, T — с одним знаком после запятой). Затем «Средняя: A °C» и «Максимум: датчик N» (номер первого датчика с максимальной температурой; сравнивайте округлённые до одного знака значения).",
        "lang": "python",
        "solution": "class CelsiusSensor:\n    def __init__(self, value):\n        self.value = value\n\n    def celsius(self):\n        return self.value\n\n\nclass FahrenheitProbe:           # старый класс, менять нельзя\n    def __init__(self, f):\n        self._f = f\n\n    def read_f(self):\n        return self._f\n\n\nclass KelvinMeter:               # старый класс, менять нельзя\n    def __init__(self, k):\n        self._k = k\n\n    def kelvin(self):\n        return self._k\n\n\nclass FahrenheitAdapter:\n    def __init__(self, probe):\n        self.probe = probe\n\n    def celsius(self):\n        return (self.probe.read_f() - 32) * 5 / 9\n\n\nclass KelvinAdapter:\n    def __init__(self, meter):\n        self.meter = meter\n\n    def celsius(self):\n        return self.meter.kelvin() - 273.15\n\n\ndef build(kind, value):\n    if kind == \"f\":\n        return FahrenheitAdapter(FahrenheitProbe(value))\n    if kind == \"k\":\n        return KelvinAdapter(KelvinMeter(value))\n    return CelsiusSensor(value)\n\n\ndef report(sensors):\n    temps = [round(s.celsius(), 1) for s in sensors]\n    for i, t in enumerate(temps, 1):\n        print(f\"Датчик {i}: {t:.1f} °C\")\n    print(f\"Средняя: {sum(temps) / len(temps):.1f} °C\")\n    print(f\"Максимум: датчик {temps.index(max(temps)) + 1}\")\n\n\nsensors = []\nfor _ in range(int(input())):\n    kind, value = input().split()\n    sensors.append(build(kind, float(value)))\nreport(sensors)",
        "method": "Отчёт знает только метод celsius(). Адаптеры оборачивают старые объекты и переводят вызов: FahrenheitAdapter.celsius() вызывает read_f() и пересчитывает. Старые классы не изменились. Функция build — маленькая фабрика, которая решает, какой адаптер нужен. Округление до сравнения делает результат «максимума» таким же, как в выведенных числах.",
        "tests": [
          {
            "input": "3\nc 20\nf 212\nk 273.15",
            "expected": "Датчик 1: 20.0 °C\nДатчик 2: 100.0 °C\nДатчик 3: 0.0 °C\nСредняя: 40.0 °C\nМаксимум: датчик 2"
          },
          {
            "input": "2\nf 32\nk 300",
            "expected": "Датчик 1: 0.0 °C\nДатчик 2: 26.9 °C\nСредняя: 13.4 °C\nМаксимум: датчик 2"
          },
          {
            "input": "3\nc -5.5\nf 0\nc 1",
            "expected": "Датчик 1: -5.5 °C\nДатчик 2: -17.8 °C\nДатчик 3: 1.0 °C\nСредняя: -7.4 °C\nМаксимум: датчик 3"
          }
        ]
      },
      {
        "q": "Одиночка для настроек. Класс Settings через __new__ всегда возвращает один и тот же экземпляр; словарь значений создаётся только при первом создании. Две «части программы» — функции module_a(команда) и module_b(команда) — каждая вызывает Settings() заново и выполняет команду над полученным объектом.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк: «a КОМАНДА» или «b КОМАНДА» — какой функции передать команду. Команда — «set КЛЮЧ ЗНАЧЕНИЕ» или «get КЛЮЧ».\n\nВыходные данные:\nНа set — ничего. На get — «ЧАСТЬ: КЛЮЧ = ЗНАЧЕНИЕ» или «ЧАСТЬ: КЛЮЧ не задан» (ЧАСТЬ — a или b). В конце две строки: «Один объект: True» (результат проверки Settings() is Settings()) и «Создано экземпляров: K» — сколько раз реально создавался новый объект (счётчик в __new__).",
        "lang": "python",
        "solution": "class Settings:\n    _instance = None\n    created = 0\n\n    def __new__(cls):\n        if cls._instance is None:\n            cls._instance = super().__new__(cls)\n            cls._instance.values = {}\n            cls.created += 1\n        return cls._instance\n\n\ndef execute(part, command):\n    s = Settings()\n    parts = command.split()\n    if parts[0] == \"set\":\n        s.values[parts[1]] = parts[2]\n        return None\n    key = parts[1]\n    if key in s.values:\n        return f\"{part}: {key} = {s.values[key]}\"\n    return f\"{part}: {key} не задан\"\n\n\ndef module_a(command):\n    return execute(\"a\", command)\n\n\ndef module_b(command):\n    return execute(\"b\", command)\n\n\nPARTS = {\"a\": module_a, \"b\": module_b}\nfor _ in range(int(input())):\n    part, command = input().split(\" \", 1)\n    result = PARTS[part](command)\n    if result is not None:\n        print(result)\nprint(f\"Один объект: {Settings() is Settings()}\")\nprint(f\"Создано экземпляров: {Settings.created}\")",
        "method": "__new__ создаёт объект только при первом вызове и сохраняет его в атрибуте класса _instance; последующие вызовы возвращают тот же объект. Словарь values инициализируется там же, а не в __init__, иначе каждый вызов Settings() стирал бы настройки. Поэтому значение, записанное «частью a», видит «часть b». Минус одиночки виден здесь же: состояние глобальное, и в тестах его пришлось бы сбрасывать вручную.",
        "tests": [
          {
            "input": "4\na set debug on\nb get debug\nb set level 3\na get level",
            "expected": "b: debug = on\na: level = 3\nОдин объект: True\nСоздано экземпляров: 1"
          },
          {
            "input": "2\nb get mode\na get mode",
            "expected": "b: mode не задан\na: mode не задан\nОдин объект: True\nСоздано экземпляров: 1"
          },
          {
            "input": "3\na set x 1\na set x 2\nb get x",
            "expected": "b: x = 2\nОдин объект: True\nСоздано экземпляров: 1"
          }
        ]
      },
      {
        "q": "Команда с отменой и повтором. Документ — список строк. Команды-объекты: AddLine (добавить строку в конец), DeleteLine (удалить строку с номером K, нумерация с 1), Upper (перевести строку K в верхний регистр). У каждой — execute() и undo(). Объект History выполняет команды, хранит стек выполненных и стек отменённых; новая команда очищает стек отменённых.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30). Далее n строк: «add ТЕКСТ» (текст может содержать пробелы), «del K», «upper K», «undo», «redo» или «show».\n\nВыходные данные:\nНа del и upper с несуществующим номером — «Нет строки K» (команда не выполняется и в историю не попадает). На undo и redo, когда нечего отменять/повторять, — «Нечего отменять» / «Нечего повторять». На show — «[строка1 | строка2 | ...]» (строки через « | » в квадратных скобках; пустой документ — «[]»). Остальные команды ничего не печатают.",
        "lang": "python",
        "solution": "class AddLine:\n    def __init__(self, doc, text):\n        self.doc, self.text = doc, text\n\n    def execute(self):\n        self.doc.append(self.text)\n\n    def undo(self):\n        self.doc.pop()\n\n\nclass DeleteLine:\n    def __init__(self, doc, index):\n        self.doc, self.index = doc, index\n        self.removed = None\n\n    def execute(self):\n        self.removed = self.doc.pop(self.index)\n\n    def undo(self):\n        self.doc.insert(self.index, self.removed)\n\n\nclass Upper:\n    def __init__(self, doc, index):\n        self.doc, self.index = doc, index\n        self.old = None\n\n    def execute(self):\n        self.old = self.doc[self.index]\n        self.doc[self.index] = self.old.upper()\n\n    def undo(self):\n        self.doc[self.index] = self.old\n\n\nclass History:\n    def __init__(self):\n        self.done = []\n        self.undone = []\n\n    def run(self, cmd):\n        cmd.execute()\n        self.done.append(cmd)\n        self.undone.clear()\n\n    def undo(self):\n        if not self.done:\n            return False\n        cmd = self.done.pop()\n        cmd.undo()\n        self.undone.append(cmd)\n        return True\n\n    def redo(self):\n        if not self.undone:\n            return False\n        cmd = self.undone.pop()\n        cmd.execute()\n        self.done.append(cmd)\n        return True\n\n\ndoc = []\nhistory = History()\nfor _ in range(int(input())):\n    cmd, _, arg = input().partition(\" \")\n    if cmd == \"add\":\n        history.run(AddLine(doc, arg))\n    elif cmd in (\"del\", \"upper\"):\n        k = int(arg)\n        if not 1 <= k <= len(doc):\n            print(f\"Нет строки {k}\")\n            continue\n        cls = DeleteLine if cmd == \"del\" else Upper\n        history.run(cls(doc, k - 1))\n    elif cmd == \"undo\":\n        if not history.undo():\n            print(\"Нечего отменять\")\n    elif cmd == \"redo\":\n        if not history.redo():\n            print(\"Нечего повторять\")\n    else:\n        print(\"[\" + \" | \".join(doc) + \"]\")",
        "method": "Каждая команда запоминает всё, что нужно для отмены: DeleteLine — удалённую строку, Upper — старый текст. History не знает, что делают команды, — только вызывает execute и undo и перекладывает их между двумя стеками. Новая команда очищает стек отменённых, иначе redo вернул бы действие, которое уже не согласуется с документом. Проверка номера строки — до создания команды, чтобы ошибочное действие не попало в историю.",
        "tests": [
          {
            "input": "9\nadd привет\nadd мир\nupper 2\nshow\nundo\nshow\nredo\ndel 5\nshow",
            "expected": "[привет | МИР]\n[привет | мир]\nНет строки 5\n[привет | МИР]"
          },
          {
            "input": "8\nundo\nadd a\nadd b\ndel 1\nundo\nundo\nadd c\nredo",
            "expected": "Нечего отменять\nНечего повторять"
          },
          {
            "input": "7\nadd one two\nshow\nundo\nshow\nredo\nredo\nshow",
            "expected": "[one two]\n[]\nНечего повторять\n[one two]"
          }
        ]
      },
      {
        "q": "Репозиторий с двумя реализациями. Сервис ProductService работает с хранилищем только через методы add(name, price), get(name), cheaper_than(limit) (имена по алфавиту) и count(). Реализации: MemoryRepo (словарь) и SqliteRepo (sqlite3 в памяти). Первая строка выбирает реализацию; вывод не должен зависеть от выбора.\n\nВходные данные:\nПервая строка — «memory» или «sqlite». Вторая — целое число n (от 1 до 20). Далее n команд: «add ИМЯ ЦЕНА» (цена — целое положительное число; добавление существующего имени обновляет цену), «get ИМЯ», «cheaper ЛИМИТ».\n\nВыходные данные:\nНа add — «Сохранено: ИМЯ». На get — «ИМЯ: ЦЕНА» или «Нет товара ИМЯ». На cheaper — имена товаров с ценой строго меньше лимита по алфавиту через запятую с пробелом, или «Ничего». В конце — «Хранилище: ТИП, товаров K», где ТИП — memory или sqlite.",
        "lang": "python",
        "solution": "import sqlite3\n\n\nclass MemoryRepo:\n    kind = \"memory\"\n\n    def __init__(self):\n        self.items = {}\n\n    def add(self, name, price):\n        self.items[name] = price\n\n    def get(self, name):\n        return self.items.get(name)\n\n    def cheaper_than(self, limit):\n        return sorted(n for n, p in self.items.items() if p < limit)\n\n    def count(self):\n        return len(self.items)\n\n\nclass SqliteRepo:\n    kind = \"sqlite\"\n\n    def __init__(self):\n        self.db = sqlite3.connect(\":memory:\")\n        self.db.execute(\"CREATE TABLE products (name TEXT PRIMARY KEY, price INTEGER)\")\n\n    def add(self, name, price):\n        self.db.execute(\"INSERT OR REPLACE INTO products VALUES (?, ?)\", (name, price))\n\n    def get(self, name):\n        row = self.db.execute(\"SELECT price FROM products WHERE name = ?\", (name,)).fetchone()\n        return row[0] if row else None\n\n    def cheaper_than(self, limit):\n        cur = self.db.execute(\n            \"SELECT name FROM products WHERE price < ? ORDER BY name\", (limit,))\n        return [r[0] for r in cur]\n\n    def count(self):\n        return self.db.execute(\"SELECT COUNT(*) FROM products\").fetchone()[0]\n\n\nclass ProductService:\n    def __init__(self, repo):\n        self.repo = repo\n\n    def handle(self, line):\n        parts = line.split()\n        if parts[0] == \"add\":\n            self.repo.add(parts[1], int(parts[2]))\n            return f\"Сохранено: {parts[1]}\"\n        if parts[0] == \"get\":\n            price = self.repo.get(parts[1])\n            return f\"Нет товара {parts[1]}\" if price is None else f\"{parts[1]}: {price}\"\n        names = self.repo.cheaper_than(int(parts[1]))\n        return \", \".join(names) if names else \"Ничего\"\n\n\nrepo = SqliteRepo() if input().strip() == \"sqlite\" else MemoryRepo()\nservice = ProductService(repo)\nfor _ in range(int(input())):\n    print(service.handle(input()))\nprint(f\"Хранилище: {repo.kind}, товаров {repo.count()}\")",
        "method": "Сервис зависит только от набора методов репозитория — это утиная типизация в роли интерфейса. Обе реализации одинаково ведут себя снаружи: «добавить или обновить», «найти или None», «отсортированные имена». В SQL это INSERT OR REPLACE, ORDER BY и fetchone, в словаре — присваивание, get и sorted. Именно так в тестах подменяют базу репозиторием в памяти.",
        "tests": [
          {
            "input": "sqlite\n5\nadd milk 80\nadd bread 50\nadd cheese 400\ncheaper 100\nget tea",
            "expected": "Сохранено: milk\nСохранено: bread\nСохранено: cheese\nbread, milk\nНет товара tea\nХранилище: sqlite, товаров 3"
          },
          {
            "input": "memory\n5\nadd milk 80\nadd milk 120\nget milk\ncheaper 100\nadd apple 30",
            "expected": "Сохранено: milk\nСохранено: milk\nmilk: 120\nНичего\nСохранено: apple\nХранилище: memory, товаров 2"
          },
          {
            "input": "sqlite\n3\ncheaper 1000\nadd x 5\nget x",
            "expected": "Ничего\nСохранено: x\nx: 5\nХранилище: sqlite, товаров 1"
          }
        ]
      },
      {
        "q": "Внедрение зависимостей. Сервис OrderService получает через конструктор три зависимости: часы clock (функция, возвращающая текущее время в минутах), генератор номеров ids (функция, возвращающая следующий номер) и отправщик notify (функция с аргументом-строкой). Сам сервис ничего не создаёт и не печатает. В точке сборки подставьте детерминированные реализации: часы начинают с заданной минуты и на каждый вызов прибавляют шаг; номера — «ORD-1», «ORD-2», …; notify складывает сообщения в список. Заказ, оформленный позже чем через 60 минут после предыдущего успешного, получает отметку «после паузы».\n\nВходные данные:\nПервая строка — два целых числа: стартовая минута и шаг часов (от 0 до 1000). Вторая — целое число n (от 1 до 20). Далее n строк: имя клиента и сумма (целое число).\n\nВыходные данные:\nСначала все уведомления по порядку: для суммы больше 0 — «ORD-K для КЛИЕНТ в ЧЧ:ММ» (время = минута часов, переведённая в часы и минуты по модулю суток, с ведущими нулями) и, если нужно, « (после паузы)» в конце; для суммы не больше 0 — «отказ КЛИЕНТ: пустой заказ» (номер не тратится, часы всё равно вызываются). Затем строка «Вызовов часов: C».",
        "lang": "python",
        "solution": "class OrderService:\n    def __init__(self, clock, ids, notify):\n        self.clock = clock\n        self.ids = ids\n        self.notify = notify\n        self.last = None\n\n    def place(self, client, amount):\n        now = self.clock()\n        if amount <= 0:\n            self.notify(f\"отказ {client}: пустой заказ\")\n            return\n        order_id = self.ids()\n        h, m = divmod(now % (24 * 60), 60)\n        text = f\"{order_id} для {client} в {h:02d}:{m:02d}\"\n        if self.last is not None and now - self.last > 60:\n            text += \" (после паузы)\"\n        self.last = now\n        self.notify(text)\n\n\ndef make_clock(start, step):\n    state = {\"now\": start - step, \"calls\": 0}\n\n    def clock():\n        state[\"now\"] += step\n        state[\"calls\"] += 1\n        return state[\"now\"]\n    return clock, state\n\n\ndef make_ids(prefix):\n    counter = [0]\n\n    def next_id():\n        counter[0] += 1\n        return f\"{prefix}-{counter[0]}\"\n    return next_id\n\n\ndef main():\n    start, step = map(int, input().split())\n    clock, clock_state = make_clock(start, step)\n    sent = []\n    service = OrderService(clock, make_ids(\"ORD\"), sent.append)\n    for _ in range(int(input())):\n        client, amount = input().split()\n        service.place(client, int(amount))\n    for line in sent:\n        print(line)\n    print(f\"Вызовов часов: {clock_state['calls']}\")\n\n\nmain()",
        "method": "Сервис не знает, откуда берётся время, номера и куда уходят сообщения, — всё внедрено через конструктор. Поэтому вместо системных часов и настоящей рассылки в main подставлены предсказуемые замыкания и метод списка sent.append; результат полностью детерминирован, как в хорошем тесте. Обратите внимание: «после паузы» сравнивается с последним успешным заказом, а отказ время last не меняет.",
        "tests": [
          {
            "input": "600 30\n4\nanna 100\nboris 0\nvera 50\ngleb 70",
            "expected": "ORD-1 для anna в 10:00\nотказ boris: пустой заказ\nORD-2 для vera в 11:00\nORD-3 для gleb в 11:30\nВызовов часов: 4"
          },
          {
            "input": "1430 15\n2\nx 1\ny 2",
            "expected": "ORD-1 для x в 23:50\nORD-2 для y в 00:05\nВызовов часов: 2"
          },
          {
            "input": "0 61\n3\na 5\nb 0\nc 7",
            "expected": "ORD-1 для a в 00:00\nотказ b: пустой заказ\nORD-2 для c в 02:02 (после паузы)\nВызовов часов: 3"
          }
        ]
      },
      {
        "q": "Мини DI-контейнер. Контейнер хранит регистрации «класс → время жизни» (singleton или transient) и при resolve(имя) создаёт объект, сам находя зависимости по аннотациям параметров __init__ (через inspect.signature). Singleton создаётся один раз на контейнер, transient — при каждом запросе. Есть классы: Config (без зависимостей), Database(config: Config), Cache(config: Config), UserRepo(db: Database, cache: Cache), UserService(repo: UserRepo). Каждый класс при создании получает порядковый номер своего класса (счётчик по классу, с 1).\n\nВходные данные:\nПервая строка — число 5. Далее 5 строк «ИМЯ_КЛАССА singleton» или «ИМЯ_КЛАССА transient» — регистрации всех пяти классов (в любом порядке). Затем строка с целым числом m (от 1 до 10) и m строк — имена классов для resolve.\n\nВыходные данные:\nНа каждый resolve одна строка — дерево созданного объекта в виде «Имя#номер(зависимость1, зависимость2)», где зависимости записываются так же рекурсивно, в порядке параметров __init__; у объекта без зависимостей скобок нет. В конце — «Создано: Имя=K, ...» для всех пяти классов в порядке Config, Database, Cache, UserRepo, UserService.",
        "lang": "python",
        "solution": "import inspect\n\nCOUNTS = {}\n\n\nclass Component:\n    def __init__(self):\n        name = type(self).__name__\n        COUNTS[name] = COUNTS.get(name, 0) + 1\n        self.number = COUNTS[name]\n        self.deps = []\n\n    def tree(self):\n        head = f\"{type(self).__name__}#{self.number}\"\n        if not self.deps:\n            return head\n        return head + \"(\" + \", \".join(d.tree() for d in self.deps) + \")\"\n\n\nclass Config(Component):\n    pass\n\n\nclass Database(Component):\n    def __init__(self, config: Config):\n        super().__init__()\n        self.deps = [config]\n\n\nclass Cache(Component):\n    def __init__(self, config: Config):\n        super().__init__()\n        self.deps = [config]\n\n\nclass UserRepo(Component):\n    def __init__(self, db: Database, cache: Cache):\n        super().__init__()\n        self.deps = [db, cache]\n\n\nclass UserService(Component):\n    def __init__(self, repo: UserRepo):\n        super().__init__()\n        self.deps = [repo]\n\n\nCLASSES = {c.__name__: c for c in (Config, Database, Cache, UserRepo, UserService)}\n\n\nclass Container:\n    def __init__(self):\n        self.lifetimes = {}\n        self.instances = {}\n\n    def register(self, cls, lifetime):\n        self.lifetimes[cls] = lifetime\n\n    def resolve(self, cls):\n        if cls in self.instances:\n            return self.instances[cls]\n        kwargs = {}\n        for name, p in inspect.signature(cls.__init__).parameters.items():\n            if name == \"self\" or p.kind in (p.VAR_POSITIONAL, p.VAR_KEYWORD):\n                continue\n            kwargs[name] = self.resolve(p.annotation)\n        obj = cls(**kwargs)\n        if self.lifetimes[cls] == \"singleton\":\n            self.instances[cls] = obj\n        return obj\n\n\ncontainer = Container()\nfor _ in range(int(input())):\n    name, lifetime = input().split()\n    container.register(CLASSES[name], lifetime)\nfor _ in range(int(input())):\n    print(container.resolve(CLASSES[input().strip()]).tree())\nprint(\"Создано: \" + \", \".join(f\"{n}={COUNTS.get(n, 0)}\" for n in CLASSES))",
        "method": "inspect.signature(cls.__init__) перечисляет параметры конструктора, а аннотация каждого параметра — это класс, который нужно создать; resolve вызывает себя рекурсивно и строит весь граф объектов. Время жизни решает, класть ли готовый объект в instances: singleton-объект возвращается из словаря при следующих запросах, transient создаётся каждый раз. Параметры *args/**kwargs пропускаются — они есть у object.__init__ (у Config свой __init__ от Component, но проверка делает контейнер устойчивым). Классы при этом не знают о контейнере — им просто передают зависимости.",
        "tests": [
          {
            "input": "5\nConfig singleton\nDatabase singleton\nCache transient\nUserRepo transient\nUserService transient\n2\nUserService\nUserService",
            "expected": "UserService#1(UserRepo#1(Database#1(Config#1), Cache#1(Config#1)))\nUserService#2(UserRepo#2(Database#1(Config#1), Cache#2(Config#1)))\nСоздано: Config=1, Database=1, Cache=2, UserRepo=2, UserService=2"
          },
          {
            "input": "5\nConfig transient\nDatabase transient\nCache transient\nUserRepo singleton\nUserService transient\n3\nUserRepo\nUserService\nCache",
            "expected": "UserRepo#1(Database#1(Config#1), Cache#1(Config#2))\nUserService#1(UserRepo#1(Database#1(Config#1), Cache#1(Config#2)))\nCache#2(Config#3)\nСоздано: Config=3, Database=1, Cache=2, UserRepo=1, UserService=1"
          },
          {
            "input": "5\nConfig singleton\nDatabase transient\nCache singleton\nUserRepo transient\nUserService singleton\n3\nDatabase\nUserService\nUserService",
            "expected": "Database#1(Config#1)\nUserService#1(UserRepo#1(Database#2(Config#1), Cache#1(Config#1)))\nUserService#1(UserRepo#1(Database#2(Config#1), Cache#1(Config#1)))\nСоздано: Config=1, Database=2, Cache=1, UserRepo=1, UserService=1"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Какой паттерн позволяет выбирать один из взаимозаменяемых алгоритмов во время работы программы?",
        "o": [
          "Одиночка",
          "Адаптер",
          "Стратегия",
          "Репозиторий"
        ],
        "a": 2,
        "e": "Стратегия — объект или функция с общим интерфейсом; клиент получает её и вызывает, не зная конкретики. key в sorted — тоже стратегия."
      },
      {
        "q": "Какая группа паттернов отвечает за создание объектов?",
        "o": [
          "Порождающие",
          "Структурные",
          "Поведенческие",
          "Архитектурные"
        ],
        "a": 0,
        "e": "Порождающие: фабрика, абстрактная фабрика, строитель, одиночка, прототип."
      },
      {
        "q": "Что делает издатель в паттерне «Наблюдатель»?",
        "o": [
          "Создаёт объекты по имени",
          "Переводит один интерфейс в другой",
          "Хранит историю команд",
          "Хранит список подписчиков и вызывает их при событии, не зная, что они делают"
        ],
        "a": 3,
        "e": "Подписчики регистрируются сами; издатель только рассылает событие, поэтому модули слабо связаны."
      },
      {
        "q": "Чем паттерн «Декоратор» отличается от наследования при добавлении поведения?",
        "o": [
          "Ничем",
          "Обёртки с тем же интерфейсом можно комбинировать во время работы в любом порядке, не создавая класс на каждую комбинацию",
          "Декоратор работает только с функциями",
          "Декоратор меняет исходный класс"
        ],
        "a": 1,
        "e": "Syrup(Milk(Coffee())) — комбинация собрана из объектов, а не из подклассов."
      },
      {
        "q": "Есть сторонний класс с методом read_f(), а код ожидает метод celsius(). Какой паттерн нужен?",
        "o": [
          "Адаптер",
          "Команда",
          "Наблюдатель",
          "Фабрика"
        ],
        "a": 0,
        "e": "Адаптер реализует нужный интерфейс и внутри вызывает методы старого объекта."
      },
      {
        "q": "Что выведет код?\n\nclass S:\n    _i = None\n    def __new__(cls):\n        if cls._i is None:\n            cls._i = super().__new__(cls)\n        return cls._i\n    def __init__(self):\n        self.items = []\n\na = S(); a.items.append(1)\nb = S()\nprint(a is b, a.items)",
        "o": [
          "True [1]",
          "False [1]",
          "True []",
          "False []"
        ],
        "a": 2,
        "e": "Объект один, но __init__ вызывается при каждом S() и обнуляет items. Поэтому данные одиночки создают в __new__ или защищают от повторной инициализации."
      },
      {
        "q": "Что обязательно должно быть у объекта-команды, чтобы поддержать отмену?",
        "o": [
          "Метод __str__",
          "Наследование от list",
          "Глобальная переменная history",
          "Методы execute() и undo() и сохранённые данные для отмены"
        ],
        "a": 3,
        "e": "Команда помнит, что нужно для отката (удалённую строку, старое значение), а History хранит стеки команд."
      },
      {
        "q": "Для чего нужен паттерн «Репозиторий»?",
        "o": [
          "Для хранения кода в git",
          "Чтобы бизнес-логика работала с хранилищем через интерфейс коллекции, не зная SQL и формата хранения",
          "Для ускорения запросов",
          "Для создания одиночек"
        ],
        "a": 1,
        "e": "Сервис вызывает add/get/list; реализация может быть в памяти, в SQLite или во внешнем API."
      },
      {
        "q": "Какой способ внедрения зависимостей считается основным и самым явным?",
        "o": [
          "Через конструктор (__init__)",
          "Через глобальную переменную",
          "Через поиск в глобальном реестре (service locator)",
          "Через import внутри метода"
        ],
        "a": 0,
        "e": "Зависимости видны в сигнатуре, а объект нельзя создать недонастроенным. Service locator, наоборот, прячет зависимости."
      },
      {
        "q": "Почему сервис, принимающий clock как параметр, удобнее сервиса, вызывающего datetime.now() внутри?",
        "o": [
          "Он быстрее работает",
          "datetime.now() запрещён в классах",
          "Так меньше строк кода",
          "В тесте можно подставить часы с фиксированным временем, и результат станет детерминированным"
        ],
        "a": 3,
        "e": "Внедрённая зависимость заменяется подделкой; спрятанная внутри — нет."
      }
    ]
  }
]);
