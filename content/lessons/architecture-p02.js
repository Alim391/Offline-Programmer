addLessons("architecture", [
 {
  "id": "ar-2-1",
  "body": "## Что такое паттерн и зачем он нужен\n**Паттерн проектирования** — это проверенное решение часто встречающейся задачи, у которого есть имя. Это не готовый код, а идея. Имя помогает разговаривать: вместо «сделай штуку, которая создаёт объекты по названию» говорят «сделай фабрику».\n\nКлассический набор из 23 паттернов описан в книге 1994 года, авторов которой прозвали «бандой четырёх». Примеры в ней на C++ и Smalltalk. Python гибче: функции и классы можно передавать как обычные значения. Поэтому многие паттерны здесь сжимаются до нескольких строк, а некоторые не нужны совсем.\n\nО каждом паттерне спрашивают:\n- какую **проблему** он решает;\n- как выглядит код **без** него и **с** ним;\n- когда он **лишний**.\n\nНачнём с **порождающих** паттернов: они отвечают на вопрос «как создавать объекты».\n\n> Сначала проблема, потом паттерн. Если проблемы нет, паттерн только добавит файлов.\n\n## Singleton: один объект на программу\n**Проблема.** Настройки читаются из файла. Каждая часть программы создаёт свой объект, и файл читается десять раз. Хуже того, в одном месте настройку изменили, а другие этого не видят.\n\nВ классическом варианте класс сам следит, чтобы объект был один:\n```python\nclass Settings:\n    _instance = None\n\n    def __new__(cls):\n        if cls._instance is None:\n            cls._instance = super().__new__(cls)\n            cls._instance.values = {\"lang\": \"ru\"}\n        return cls._instance\n\na = Settings()\nb = Settings()\na.values[\"lang\"] = \"en\"\nprint(a is b, b.values[\"lang\"])     # True en\n```\nРаботает, но вызов `Settings()` обманывает: выглядит как создание нового объекта, а возвращает старый. Ещё одна ловушка: если добавить `__init__`, он выполнится при **каждом** вызове и сбросит значения.\n\nВ Python есть способы проще. **Модуль** уже одиночка: при повторном импорте Python берёт готовый из `sys.modules`. А если объект надо создать при первом обращении, помогает функция с кэшем:\n```python\nfrom functools import lru_cache\n\nclass Settings:\n    def __init__(self):\n        print(\"читаю файл\")\n        self.lang = \"ru\"\n\n@lru_cache\ndef get_settings():\n    return Settings()\n\nprint(get_settings() is get_settings())\n# читаю файл\n# True\nget_settings.cache_clear()          # в тесте можно начать с чистого листа\n```\n\n**Когда лишний.** Почти всегда. Singleton — это глобальная переменная в красивой обёртке: зависимость спрятана, тесты влияют друг на друга, второй объект (например, вторая база) невозможен. Лучше создать **один** объект в точке сборки и передать его тем, кому он нужен. Ограничение «сейчас нужен один» не стоит зашивать в класс.\n\nВ программе с потоками есть и другая опасность: два потока могут одновременно увидеть `None` и создать два объекта. Функция с `lru_cache` тоже этого не исключает, поэтому там нужна блокировка `Lock` или создание заранее, при запуске.\n\n## Factory: создание по условию\n**Проблема.** Вид доставки приходит текстом, и по нему надо создать нужный объект. Этот `if` повторяется на сайте, в импорте и в отчёте:\n```text\nif kind == \"courier\":\n    delivery = Courier(speed=20)\nelif kind == \"drone\":\n    delivery = Drone(speed=60, max_weight=2)\n```\n\n**Фабрика** (Factory) собирает знание «какой класс и с какими параметрами» в одном месте. Вызывающий код получает готовый объект и не знает его класса:\n```python\nclass Courier:\n    def deliver(self):\n        return \"курьер едет\"\n\nclass Drone:\n    def __init__(self, max_weight):\n        self.max_weight = max_weight\n\n    def deliver(self):\n        return f\"дрон летит, до {self.max_weight} кг\"\n\nDELIVERIES = {\"courier\": Courier, \"drone\": lambda: Drone(max_weight=2)}\n\ndef make_delivery(kind):\n    if kind not in DELIVERIES:\n        raise ValueError(f\"неизвестная доставка: {kind}\")\n    return DELIVERIES[kind]()\n\nfor kind in (\"courier\", \"drone\"):\n    print(make_delivery(kind).deliver())\n# курьер едет\n# дрон летит, до 2 кг\n```\nКлассы — обычные объекты, поэтому их можно положить в словарь. Обратите внимание: в словаре лежит `Courier`, а не `Courier()`. Нам нужен способ создания, а не один готовый курьер на всех.\n\n### Другие конструкторы через classmethod\nУ Python один `__init__`, а способов создать объект бывает несколько. Для этого пишут **фабричные методы** класса:\n```python\nclass Color:\n    def __init__(self, red, green, blue):\n        self.red, self.green, self.blue = red, green, blue\n\n    @classmethod\n    def from_hex(cls, text):\n        text = text.lstrip(\"#\")\n        return cls(*(int(text[i:i + 2], 16) for i in (0, 2, 4)))\n\n    def __repr__(self):\n        return f\"Color({self.red}, {self.green}, {self.blue})\"\n\nprint(Color.from_hex(\"#ff8000\"))        # Color(255, 128, 0)\n```\nТак устроены `dict.fromkeys`, `datetime.fromisoformat` и `Path.cwd`. Используйте `cls`, а не имя класса: тогда метод правильно сработает у наследников.\n\nВ книге **Factory Method** описан через наследование: базовый класс вызывает `self.create_button()`, а наследник решает, какую кнопку создать. В Python чаще просто передают нужный класс или функцию параметром.\n\n**Когда лишняя.** Если класс один и создаётся одной строкой, функция `make_user(name)`, внутри которой только `return User(name)`, ничего не даёт.\n\n## Abstract Factory: семейство подходящих друг к другу объектов\n**Проблема.** Программа рисует интерфейс в светлой и тёмной теме. Кнопка, поле и меню должны быть из **одной** темы. Если создавать их по отдельности, легко получить тёмную кнопку на светлом меню.\n\n**Абстрактная фабрика** создаёт целое семейство. Код выбирает семейство один раз, а дальше просит у него детали:\n```python\nclass LightTheme:\n    def button(self, text):\n        return f\"[ {text} ]\"\n\n    def title(self, text):\n        return f\"== {text} ==\"\n\nclass DarkTheme:\n    def button(self, text):\n        return f\"#[{text}]#\"\n\n    def title(self, text):\n        return f\"## {text} ##\"\n\ndef login_page(theme):                  # не знает, какая тема\n    return theme.title(\"Вход\") + \" \" + theme.button(\"Войти\")\n\nprint(login_page(LightTheme()))         # == Вход == [ Войти ]\nprint(login_page(DarkTheme()))          # ## Вход ## #[Войти]#\n```\nСмешать темы теперь невозможно. Договорённость можно описать через `Protocol` с методами `button` и `title`.\n\nСравните: простая фабрика выбирает **один** объект, абстрактная — **набор согласованных**. Частый настоящий пример — набор «хранилище, почта, оплата» для рабочего режима и такой же поддельный набор для тестов.\n\n**Когда лишняя.** Если в семействе один вид объекта, достаточно обычной фабрики. Если методы фабрики отличаются только данными (цветами и размерами), хватит словаря настроек.\n\n## Builder: сборка по шагам\n**Проблема.** У объекта много необязательных частей, и собрать его одной строкой трудно. Длинный вызов с десятью аргументами нечитаем, а кусочки вроде SQL-запроса зависят друг от друга.\n\n**Строитель** (Builder) накапливает части по шагам и отдаёт готовый результат методом `build`:\n```python\nclass QueryBuilder:\n    def __init__(self, table):\n        self._table = table\n        self._where = []\n        self._params = []\n        self._limit = None\n\n    def where(self, condition, value):\n        self._where.append(f\"{condition} ?\")\n        self._params.append(value)\n        return self                         # чтобы вызывать цепочкой\n\n    def limit(self, count):\n        self._limit = count\n        return self\n\n    def build(self):\n        sql = f\"SELECT * FROM {self._table}\"\n        if self._where:\n            sql += \" WHERE \" + \" AND \".join(self._where)\n        if self._limit is not None:\n            sql += f\" LIMIT {self._limit}\"\n        return sql, self._params\n\nprint(QueryBuilder(\"goods\").where(\"price <\", 500).where(\"stock >\", 0).limit(10).build())\n# ('SELECT * FROM goods WHERE price < ? AND stock > ? LIMIT 10', [500, 0])\n```\nКаждый шаг возвращает `self`, поэтому вызовы пишутся цепочкой. Значения не вклеиваются в текст, а собираются отдельно: это защита от SQL-инъекций. Имена таблиц и условия при этом должен писать программист, а не пользователь.\n\nМетод `build` — хорошее место для проверки: «заголовок обязателен», «нельзя задать и файл, и текст». До вызова `build` объект может быть неполным, после — обязан быть верным.\n\n**Когда лишний.** В Python есть именованные аргументы со значениями по умолчанию и `dataclass`. Запись `Pizza(size=30, cheese=True)` понятнее, чем `PizzaBuilder().size(30).cheese().build()`. Строитель нужен, когда шаги **идут в разное время**, **повторяются** или **зависят от условий**. Так строят запросы Django ORM и SQLAlchemy.\n\n## Prototype: создание копированием\n**Проблема.** Настройка объекта долгая или сложная: персонаж игры с оружием и навыками, шаблон документа. Нужно много похожих с небольшими отличиями.\n\n**Прототип** — готовый образец, который копируют и правят. В Python для этого есть модуль `copy`:\n```python\nimport copy\n\nclass Monster:\n    def __init__(self, name, health, items):\n        self.name, self.health, self.items = name, health, items\n\n    def clone(self, **changes):\n        twin = copy.deepcopy(self)\n        for field, value in changes.items():\n            setattr(twin, field, value)\n        return twin\n\norc = Monster(\"Орк\", 100, [\"топор\"])\nchief = orc.clone(name=\"Вождь\", health=250)\nchief.items.append(\"щит\")\nprint(chief.name, chief.health, chief.items)    # Вождь 250 ['топор', 'щит']\nprint(orc.name, orc.health, orc.items)          # Орк 100 ['топор']\n```\nСамая частая ошибка — поверхностная копия. С `copy.copy` список `items` остался бы **общим**, и щит появился бы у всех орков сразу.\n\nДля dataclass готовый прототип уже есть — функция `replace`. Она тоже копирует поверхностно, но для неизменяемых полей это безопасно:\n```python\nfrom dataclasses import dataclass, replace\n\n@dataclass(frozen=True)\nclass Plan:\n    name: str\n    users: int = 5\n    tags: tuple = ()\n\nbase = Plan(\"Старт\")\nprint(replace(base, name=\"Команда\", users=50))\n# Plan(name='Команда', users=50, tags=())\n```\n\n**Когда лишний.** Если объект легко создать конструктором, создавайте конструктором. И не копируйте то, что нельзя размножить: открытый файл, соединение с базой, блокировку. Для них `deepcopy` выбросит `TypeError` или даст бессмысленный результат.\n\n## Как выбрать\n```text\nвыбрать класс по названию или условию      Factory\nсоздать набор согласованных объектов       Abstract Factory\nсобрать сложный объект по шагам            Builder\nполучить похожий объект из образца         Prototype\nодин объект на программу                   модуль или точка сборки\nничего из этого                            просто вызовите класс\n```\n\n## Типичные ошибки\n- Писать Singleton «чтобы удобно было достать отовсюду».\n- Положить в словарь фабрики готовый объект вместо класса: все получат один и тот же.\n- Забыть `return self` в строителе: цепочка упадёт с ошибкой про `None`.\n- Копировать через `copy.copy` объект со списками внутри.\n- Изменить строителя после `build` и удивиться, что изменился прежний результат: отдавайте наружу копию списка.\n\n## Итоги\n- Паттерн — именованное решение типовой задачи, начинайте с проблемы.\n- Singleton в Python почти всегда заменяют модуль, кэш или передача объекта параметром.\n- Фабрика — словарь классов или функция, `classmethod` — дополнительный конструктор.\n- Абстрактная фабрика хранит согласованное семейство.\n- Строитель нужен для пошаговой сборки, прототип — это `deepcopy` или `replace`.",
  "tasks": [
   {
    "q": "Напишите фабрику тарифов доставки. По названию она создаёт нужный объект, а цикл вызывает у любого объекта один и тот же метод price.\n\nТарифы: courier — 200 рублей плюс 20 за каждый километр; drone — 50 за километр, но не меньше 300; pickup — бесплатно.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк: название тарифа и расстояние — целое число от 0 до 1000.\n\nВыходные данные:\nДля каждой строки — цена целым числом или «неизвестная доставка: название».",
    "lang": "python",
    "starter": "",
    "solution": "class Courier:\n    def price(self, km):\n        return 200 + 20 * km\n\nclass Drone:\n    def price(self, km):\n        return max(300, 50 * km)\n\nclass Pickup:\n    def price(self, km):\n        return 0\n\nDELIVERIES = {\"courier\": Courier, \"drone\": Drone, \"pickup\": Pickup}\n\ndef make_delivery(kind):\n    if kind not in DELIVERIES:\n        raise ValueError(f\"неизвестная доставка: {kind}\")\n    return DELIVERIES[kind]()\n\nfor _ in range(int(input())):\n    kind, km = input().split()\n    try:\n        print(make_delivery(kind).price(int(km)))\n    except ValueError as error:\n        print(error)",
    "method": "В словаре лежат классы, а скобки после DELIVERIES[kind] создают новый объект. Цикл не знает ни одного класса: у всех есть метод price, этого достаточно. Честно говоря, раз у объектов нет данных, здесь хватило бы словаря функций. Классы пригодятся, когда у тарифа появится несколько методов или настройки.",
    "tests": [
     {
      "input": "4\ncourier 5\ndrone 4\npickup 100\ndrone 10",
      "expected": "300\n300\n0\n500"
     },
     {
      "input": "2\nship 5\ncourier 0",
      "expected": "неизвестная доставка: ship\n200"
     },
     {
      "input": "1\ndrone 0",
      "expected": "300"
     }
    ]
   },
   {
    "q": "Замените класс-одиночку функцией с кэшем.\n\nЧто нужно написать:\nИмпорт lru_cache или cache из functools.\nФункцию get_settings без параметров, которая создаёт и возвращает Settings(). Благодаря декоратору объект создаётся только при первом вызове. Сам класс Settings уже есть, его писать не нужно, global не используйте.",
    "lang": "text",
    "starter": "def get_settings():\n    return Settings()",
    "solution": "from functools import lru_cache\n\n@lru_cache\ndef get_settings():\n    return Settings()",
    "method": "У функции без параметров один возможный набор аргументов, поэтому кэш хранит один результат. В отличие от класса с переделанным __new__, обычный Settings() по-прежнему создаёт новый объект — удобно в тестах. Метод get_settings.cache_clear() сбрасывает кэш.",
    "tests": [
     {
      "check": "has(/^from functools import [^\\n]*\\b(lru_cache|cache)\\b/m) || has(/^import functools\\b/m)",
      "label": "Декоратор кэша импортирован"
     },
     {
      "check": "/^@(functools\\.)?(lru_cache(\\(\\s*((maxsize\\s*=\\s*)?(None|[1-9]\\d*))?\\s*\\))?|cache)\\s*(#[^\\n]*)?\\n\\s*def get_settings\\(\\s*\\)[^:\\n]*:/m.test(code)",
      "label": "Функция get_settings помечена этим декоратором"
     },
     {
      "check": "/def get_settings\\(\\s*\\)[^:\\n]*:[\\s\\S]*Settings\\(\\s*\\)/.test(code) && /def get_settings\\(\\s*\\)[^:\\n]*:\\s*[\\s\\S]*\\breturn\\b/.test(code) && /@/.test(code) && !has(/\\bglobal\\b/)",
      "label": "Функция возвращает новый объект Settings без global"
     }
    ]
   },
   {
    "q": "У отрезка времени несколько способов создания. Напишите класс Duration с обычным конструктором от секунд и двумя фабричными методами: from_clock для текста «часы:минуты:секунды» и from_words для текста вида «1h 20m 5s» (любая часть может отсутствовать, порядок любой).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк: слово seconds, clock или words, затем пробел и значение. Все числа целые и неотрицательные, минуты и секунды могут быть больше 59.\n\nВыходные данные:\nДля каждой строки — время в виде Ч:ММ:СС (часы без ведущих нулей, минуты и секунды двумя цифрами).\nВ последней строке — «всего: » и сумма всех отрезков в таком же виде.",
    "lang": "python",
    "starter": "",
    "solution": "class Duration:\n    def __init__(self, seconds):\n        self.seconds = seconds\n\n    @classmethod\n    def from_clock(cls, text):\n        hours, minutes, seconds = map(int, text.split(\":\"))\n        return cls(hours * 3600 + minutes * 60 + seconds)\n\n    @classmethod\n    def from_words(cls, text):\n        size = {\"h\": 3600, \"m\": 60, \"s\": 1}\n        return cls(sum(int(part[:-1]) * size[part[-1]] for part in text.split()))\n\n    def __add__(self, other):\n        return Duration(self.seconds + other.seconds)\n\n    def __str__(self):\n        minutes, seconds = divmod(self.seconds, 60)\n        hours, minutes = divmod(minutes, 60)\n        return f\"{hours}:{minutes:02}:{seconds:02}\"\n\nMAKERS = {\n    \"seconds\": lambda text: Duration(int(text)),\n    \"clock\": Duration.from_clock,\n    \"words\": Duration.from_words,\n}\ntotal = Duration(0)\nfor _ in range(int(input())):\n    kind, text = input().split(\" \", 1)\n    duration = MAKERS[kind](text)\n    print(duration)\n    total += duration\nprint(\"всего:\", total)",
    "method": "Внутри объекта всегда одно представление — секунды, а разбор разных форматов живёт в фабричных методах. Поэтому сложение и печать написаны один раз. Методы класса можно положить в словарь, как обычные функции. Параметр 1 у split важен: в тексте для words есть свои пробелы.",
    "tests": [
     {
      "input": "3\nseconds 75\nclock 1:2:3\nwords 1h 20m 5s",
      "expected": "0:01:15\n1:02:03\n1:20:05\nвсего: 2:23:23"
     },
     {
      "input": "2\nwords 5s 90m\nclock 0:59:60",
      "expected": "1:30:05\n1:00:00\nвсего: 2:30:05"
     },
     {
      "input": "1\nseconds 0",
      "expected": "0:00:00\nвсего: 0:00:00"
     }
    ]
   },
   {
    "q": "Напишите строителя запросов SELECT. Части приходят в любом порядке, а готовый запрос всегда собран правильно.\n\nКоманды: columns — имена столбцов; where — столбец, знак и значение; order — столбец; limit — число. Команда where может повторяться, условия соединяют через AND в порядке ввода. Если повторяется другая команда, действует последняя.\n\nВходные данные:\nВ первой строке — имя таблицы. Во второй — целое число n (от 0 до 20). Далее n команд: название и аргументы через пробел.\n\nВыходные данные:\nВ первой строке — запрос: SELECT столбцы FROM таблица WHERE условия ORDER BY столбец LIMIT число. Отсутствующие части пропускаются, столбцы соединяются запятой и пробелом, без команды columns пишут звёздочку. Вместо значений в условиях стоит знак ?.\nВо второй строке — значения условий через пробел или прочерк «-», если их нет.",
    "lang": "python",
    "starter": "",
    "solution": "class QueryBuilder:\n    def __init__(self, table):\n        self._table = table\n        self._columns = [\"*\"]\n        self._where = []\n        self._params = []\n        self._order = None\n        self._limit = None\n\n    def columns(self, *names):\n        self._columns = list(names)\n        return self\n\n    def where(self, column, sign, value):\n        self._where.append(f\"{column} {sign} ?\")\n        self._params.append(value)\n        return self\n\n    def order(self, column):\n        self._order = column\n        return self\n\n    def limit(self, count):\n        self._limit = int(count)\n        return self\n\n    def build(self):\n        parts = [f\"SELECT {', '.join(self._columns)} FROM {self._table}\"]\n        if self._where:\n            parts.append(\"WHERE \" + \" AND \".join(self._where))\n        if self._order:\n            parts.append(f\"ORDER BY {self._order}\")\n        if self._limit is not None:\n            parts.append(f\"LIMIT {self._limit}\")\n        return \" \".join(parts), list(self._params)\n\nbuilder = QueryBuilder(input())\nfor _ in range(int(input())):\n    command, *args = input().split()\n    steps = {\"columns\": builder.columns, \"where\": builder.where,\n             \"order\": builder.order, \"limit\": builder.limit}\n    steps[command](*args)\nsql, params = builder.build()\nprint(sql)\nprint(\" \".join(params) or \"-\")",
    "method": "Шаги только запоминают части, а порядок слов SQL знает один метод build. Поэтому limit можно задать раньше where. Вместо значений стоят знаки вопроса, а сами значения идут отдельным списком: так их и передают в execute. Наружу отдаём копию списка, чтобы строитель можно было использовать дальше.",
    "tests": [
     {
      "input": "goods\n5\nlimit 10\nwhere price < 500\ncolumns name price\nwhere stock > 0\norder price",
      "expected": "SELECT name, price FROM goods WHERE price < ? AND stock > ? ORDER BY price LIMIT 10\n500 0"
     },
     {
      "input": "users\n0",
      "expected": "SELECT * FROM users\n-"
     },
     {
      "input": "logs\n3\norder id\nlimit 5\norder date",
      "expected": "SELECT * FROM logs ORDER BY date LIMIT 5\n-"
     }
    ]
   },
   {
    "q": "Напишите реестр прототипов для игры. Новый персонаж — это глубокая копия образца, которую можно менять, не затрагивая образец.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд:\nnew имя здоровье — создать персонажа без предметов;\nclone имя образец — создать копию уже существующего персонажа;\ngive имя предмет — добавить предмет в конец списка;\nhealth имя число — установить здоровье;\nshow имя — показать персонажа.\nВсе упомянутые имена, кроме создаваемых, существуют.\n\nВыходные данные:\nДля каждой команды show — «имя: здоровье, предметы», где предметы — через пробел в порядке добавления или слово «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "import copy\n\nclass Hero:\n    def __init__(self, health):\n        self.health = health\n        self.items = []\n\n    def clone(self):\n        return copy.deepcopy(self)\n\nheroes = {}\nfor _ in range(int(input())):\n    command, name, *rest = input().split()\n    if command == \"new\":\n        heroes[name] = Hero(int(rest[0]))\n    elif command == \"clone\":\n        heroes[name] = heroes[rest[0]].clone()\n    elif command == \"give\":\n        heroes[name].items.append(rest[0])\n    elif command == \"health\":\n        heroes[name].health = int(rest[0])\n    else:\n        hero = heroes[name]\n        print(f\"{name}: {hero.health}, {' '.join(hero.items) or 'пусто'}\")",
    "method": "Здоровье — число, его хватило бы скопировать поверхностно. Но список предметов изменяемый: при copy.copy он был бы общим, и подарок одному герою получили бы все копии. Поэтому здесь нужен deepcopy. Второй тест проверяет именно это в обе стороны.",
    "tests": [
     {
      "input": "6\nnew orc 100\ngive orc топор\nclone chief orc\nhealth chief 250\nshow chief\nshow orc",
      "expected": "chief: 250, топор\norc: 100, топор"
     },
     {
      "input": "6\nnew a 10\nclone b a\ngive b лук\ngive a меч\nshow a\nshow b",
      "expected": "a: 10, меч\nb: 10, лук"
     },
     {
      "input": "2\nnew x 1\nshow x",
      "expected": "x: 1, пусто"
     }
    ]
   },
   {
    "q": "Реализуйте абстрактную фабрику для отчётов. Семейство md (Markdown) и семейство html умеют создавать три детали: заголовок, пункт списка и ссылку на файл. Функция построения отчёта не должна знать, какое семейство ей передали.\n\nФормат md: «# текст», «- текст», «[текст](адрес)».\nФормат html: «<h1>текст</h1>», «<li>текст</li>», «<a href=\"адрес\">текст</a>».\n\nВходные данные:\nВ первой строке — md или html. Во второй — целое число n (от 1 до 50). Далее n строк: title и текст, item и текст или link, адрес (одно слово) и текст. Тексты могут содержать пробелы.\n\nВыходные данные:\nn строк — детали в нужном формате в порядке ввода.",
    "lang": "python",
    "starter": "",
    "solution": "class MarkdownFactory:\n    def title(self, text):\n        return f\"# {text}\"\n\n    def item(self, text):\n        return f\"- {text}\"\n\n    def link(self, url, text):\n        return f\"[{text}]({url})\"\n\nclass HtmlFactory:\n    def title(self, text):\n        return f\"<h1>{text}</h1>\"\n\n    def item(self, text):\n        return f\"<li>{text}</li>\"\n\n    def link(self, url, text):\n        return f'<a href=\"{url}\">{text}</a>'\n\ndef build_report(factory, lines):\n    result = []\n    for line in lines:\n        kind, text = line.split(\" \", 1)\n        if kind == \"title\":\n            result.append(factory.title(text))\n        elif kind == \"item\":\n            result.append(factory.item(text))\n        else:\n            result.append(factory.link(*text.split(\" \", 1)))\n    return result\n\nfactory = {\"md\": MarkdownFactory, \"html\": HtmlFactory}[input()]()\nlines = [input() for _ in range(int(input()))]\nprint(\"\\n\".join(build_report(factory, lines)))",
    "method": "Семейство выбирают один раз, и смешать форматы уже нельзя. Обе фабрики имеют одинаковые методы, поэтому build_report работает с любой. Чтобы добавить формат, пишут третий класс и одну строку в словаре. В настоящем HTML текст ещё нужно пропустить через html.escape, чтобы защититься от чужих тегов.",
    "tests": [
     {
      "input": "md\n3\ntitle Итоги недели\nitem продано 30\nlink a.csv Полная таблица",
      "expected": "# Итоги недели\n- продано 30\n[Полная таблица](a.csv)"
     },
     {
      "input": "html\n3\ntitle Итоги недели\nitem продано 30\nlink a.csv Полная таблица",
      "expected": "<h1>Итоги недели</h1>\n<li>продано 30</li>\n<a href=\"a.csv\">Полная таблица</a>"
     },
     {
      "input": "html\n1\nitem один",
      "expected": "<li>один</li>"
     }
    ]
   },
   {
    "q": "Напишите строителя писем, который проверяет результат в методе build. Сначала собирают части, потом просят готовое письмо, и только тогда выясняется, всё ли на месте.\n\nОбязательные части: получатель и тема. Кроме того, письмо не может быть совсем без содержимого: нужен текст или хотя бы одно вложение.\n\nВходные данные:\nСтроки команд (от 1 до 100) до строки end: «to адрес» (можно несколько раз), «subject тема», «text строка» (несколько строк соединяются), «attach файл», «build» — построить письмо из накопленного, «reset» — начать сначала.\n\nВыходные данные:\nНа каждую команду build — одна строка. При ошибках: «нет: » и недостающие части через запятую и пробел в порядке «получатель», «тема», «содержимое». Если всё есть: «письмо для A; тема: B; строк: C; файлов: D», где A — адреса через запятую без пробела.",
    "lang": "python",
    "starter": "",
    "solution": "class MailBuilder:\n    def __init__(self):\n        self.reset()\n\n    def reset(self, _=\"\"):\n        self.parts = {\"to\": [], \"text\": [], \"attach\": []}\n        self.subject = \"\"\n\n    def add(self, kind, value):\n        if kind == \"subject\":\n            self.subject = value\n        else:\n            self.parts[kind].append(value)\n\n    def build(self):\n        to, text, files = self.parts[\"to\"], self.parts[\"text\"], self.parts[\"attach\"]\n        missing = []\n        if not to:\n            missing.append(\"получатель\")\n        if not self.subject:\n            missing.append(\"тема\")\n        if not text and not files:\n            missing.append(\"содержимое\")\n        if missing:\n            raise ValueError(\"нет: \" + \", \".join(missing))\n        return (f\"письмо для {','.join(to)}; тема: {self.subject}; \"\n                f\"строк: {len(text)}; файлов: {len(files)}\")\n\nbuilder = MailBuilder()\nwhile (line := input()) != \"end\":\n    command, _, value = line.partition(\" \")\n    if command == \"build\":\n        try:\n            print(builder.build())\n        except ValueError as error:\n            print(error)\n    elif command == \"reset\":\n        builder.reset()\n    else:\n        builder.add(command, value)",
    "method": "Пока письмо собирают, неполное состояние — это нормально. Проверка стоит в build: дальше по программе идёт только правильное письмо. Ошибка перечисляет всё недостающее сразу. После неудачной сборки накопленные части сохраняются, поэтому недостающее можно добавить и попробовать снова.",
    "tests": [
     {
      "input": "to vera@a.ru\nbuild\nsubject Привет\ntext Как дела?\nbuild\nend",
      "expected": "нет: тема, содержимое\nписьмо для vera@a.ru; тема: Привет; строк: 1; файлов: 0"
     },
     {
      "input": "subject Отчёт за май\nto a@a.ru\nto b@b.ru\nattach may.csv\nbuild\nreset\nbuild\nend",
      "expected": "письмо для a@a.ru,b@b.ru; тема: Отчёт за май; строк: 0; файлов: 1\nнет: получатель, тема, содержимое"
     },
     {
      "input": "text раз\ntext два\nsubject x\nbuild\nend",
      "expected": "нет: получатель"
     }
    ]
   },
   {
    "q": "Склад соединений выдаёт готовые объекты вместо создания новых: соединение с базой открывать долго. Напишите класс Pool, который создаёт не больше заданного числа соединений и раздаёт их повторно.\n\nСоединения получают номера 1, 2, 3 и так далее при создании. При выдаче сначала берут свободное соединение с наименьшим номером. Если свободных нет, создают новое, а если и создать уже нельзя — отказывают.\n\nВходные данные:\nВ первой строке — предел (целое число от 1 до 20). Во второй — целое число n (от 1 до 100). Далее n команд: «take имя» — клиент берёт соединение, «free имя» — возвращает. Клиент держит не больше одного соединения и возвращает только то, что взял.\n\nВыходные данные:\nДля каждой команды take — «имя: соединение N» или «имя: нет свободных».\nВ последней строке — «создано: K, занято: M».",
    "lang": "python",
    "starter": "",
    "solution": "import heapq\n\nclass Pool:\n    def __init__(self, limit, factory):\n        self.limit = limit\n        self.factory = factory\n        self.free = []\n        self.created = 0\n\n    def take(self):\n        if self.free:\n            return heapq.heappop(self.free)\n        if self.created == self.limit:\n            return None\n        self.created += 1\n        return self.factory(self.created)\n\n    def give_back(self, item):\n        heapq.heappush(self.free, item)\n\npool = Pool(int(input()), factory=lambda number: number)\nowners = {}\nfor _ in range(int(input())):\n    command, name = input().split()\n    if command == \"free\":\n        pool.give_back(owners.pop(name))\n        continue\n    item = pool.take()\n    if item is None:\n        print(f\"{name}: нет свободных\")\n    else:\n        owners[name] = item\n        print(f\"{name}: соединение {item}\")\nprint(f\"создано: {pool.created}, занято: {len(owners)}\")",
    "method": "Это родственник порождающих паттернов — пул объектов. Он управляет созданием: лениво, повторно и с пределом. Способ создания передан функцией factory, поэтому пулу всё равно, что хранить. Куча быстро отдаёт наименьший свободный номер. Такой пул стоит внутри SQLAlchemy и драйверов баз данных.",
    "tests": [
     {
      "input": "2\n7\ntake a\ntake b\ntake c\nfree a\ntake c\nfree b\ntake d",
      "expected": "a: соединение 1\nb: соединение 2\nc: нет свободных\nc: соединение 1\nd: соединение 2\nсоздано: 2, занято: 2"
     },
     {
      "input": "5\n3\ntake x\nfree x\ntake y",
      "expected": "x: соединение 1\ny: соединение 1\nсоздано: 1, занято: 1"
     },
     {
      "input": "3\n6\ntake a\ntake b\ntake c\nfree c\nfree a\ntake z",
      "expected": "a: соединение 1\nb: соединение 2\nc: соединение 3\nz: соединение 1\nсоздано: 3, занято: 2"
     }
    ]
   },
   {
    "q": "Найдите в описаниях подходящее решение. В Python паттерн нужен не всегда, поэтому среди ответов есть «класс» — просто вызвать конструктор.\n\nСитуации:\n1. Тип уведомления приходит строкой из настроек, по ней нужно создать один из пяти классов.\n2. Отчёт собирают по частям в цикле: разделы добавляются при разных условиях, в конце нужна проверка.\n3. Для тестов и рабочего режима нужны согласованные наборы: база, почта и оплата.\n4. Игровой уровень настраивают вручную, а потом делают двадцать похожих с мелкими отличиями.\n5. Нужно создать точку с двумя координатами.\n\nЧто нужно написать:\nПять строк в порядке ситуаций, по одному ответу в строке из списка: фабрика, абстрактная фабрика, строитель, прототип, класс. Каждый ответ используется один раз.",
    "lang": "text",
    "starter": "класс\nкласс\nкласс\nкласс\nкласс",
    "solution": "фабрика\nстроитель\nабстрактная фабрика\nпрототип\nкласс",
    "method": "Ищем слова-подсказки. «Один из пяти по строке» — выбор, то есть фабрика. «По частям при разных условиях» — строитель. «Согласованные наборы» — абстрактная фабрика. «Похожие на готовый» — прототип. А для точки паттерн не нужен: Point(1, 2) понятнее любой обёртки.",
    "tests": [
     {
      "check": "lines.length === 5 && /^(1[.):\\s-]*)?(фабрика|factory)\\.?$/i.test(lines[0]) && /^(3[.):\\s-]*)?(абстрактная фабрика|abstract factory)\\.?$/i.test(lines[2])",
      "label": "Ситуации 1 и 3: выбор одного объекта и набора"
     },
     {
      "check": "lines.length === 5 && /^(2[.):\\s-]*)?(строитель|builder)\\.?$/i.test(lines[1]) && /^(4[.):\\s-]*)?(прототип|prototype)\\.?$/i.test(lines[3])",
      "label": "Ситуации 2 и 4: пошаговая сборка и образец"
     },
     {
      "check": "lines.length === 5 && /^(5[.):\\s-]*)?(просто )?класс\\.?$/i.test(lines[4]) && lines.filter(x => /класс/i.test(x)).length === 1",
      "label": "Ситуация 5: паттерн не нужен, ответы не повторяются"
     }
    ]
   },
   {
    "q": "Напишите фабрику с регистрацией и наследованием настроек. Описание вида может ссылаться на другой вид и менять часть его свойств — как образец с поправками.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n описаний: имя вида, затем либо прочерк «-», либо имя вида-образца, затем свойства «ключ=значение» через пробел (их может не быть). Образец может быть описан и позже. Кругов из ссылок нет.\nЗатем целое число m (от 1 до 50) и m запросов: имя вида и, возможно, свойства «ключ=значение» только для этого объекта.\n\nВыходные данные:\nДля каждого запроса — «имя: ключ=значение ...» со свойствами по алфавиту ключей через пробел, или «имя: без свойств», если их нет. Если вид или какой-то образец в цепочке не описан — «имя: нет вида X», где X — неописанное имя.",
    "lang": "python",
    "starter": "",
    "solution": "def parse(pairs):\n    return dict(pair.split(\"=\", 1) for pair in pairs)\n\nclass Registry:\n    def __init__(self):\n        self.kinds = {}\n\n    def register(self, name, base, props):\n        self.kinds[name] = (base, props)\n\n    def props(self, name):\n        if name not in self.kinds:\n            raise LookupError(f\"нет вида {name}\")\n        base, own = self.kinds[name]\n        inherited = self.props(base) if base != \"-\" else {}\n        return inherited | own\n\n    def create(self, name, changes):\n        return self.props(name) | changes\n\nregistry = Registry()\nfor _ in range(int(input())):\n    name, base, *pairs = input().split()\n    registry.register(name, base, parse(pairs))\n\nfor _ in range(int(input())):\n    name, *pairs = input().split()\n    try:\n        result = registry.create(name, parse(pairs))\n        text = \" \".join(f\"{k}={v}\" for k, v in sorted(result.items()))\n        print(f\"{name}: {text or 'без свойств'}\")\n    except LookupError as error:\n        print(f\"{name}: {error}\")",
    "method": "Операция | для словарей создаёт новый словарь, в котором правый побеждает. Поэтому описания никогда не портятся, и один образец служит многим. Цепочку образцов раскрываем рекурсией в момент запроса: порядок описаний становится неважен. Так устроены шаблоны персонажей в играх и наследование настроек во многих программах.",
    "tests": [
     {
      "input": "3\nunit - hp=10 speed=5\norc unit hp=30\nchief orc hat=yes\n3\nchief\norc speed=9\nunit",
      "expected": "chief: hat=yes hp=30 speed=5\norc: hp=30 speed=9\nunit: hp=10 speed=5"
     },
     {
      "input": "2\na b x=1\nempty -\n3\na\nempty\nzzz",
      "expected": "a: нет вида b\nempty: без свойств\nzzz: нет вида zzz"
     },
     {
      "input": "2\nlate base y=2\nbase - y=1 z=0\n2\nlate z=7\nlate",
      "expected": "late: y=2 z=7\nlate: y=2 z=0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "С чего начинают выбор паттерна?",
    "o": [
     "С паттерна, который давно хотели попробовать",
     "С числа классов в программе",
     "С проблемы, которая есть в коде",
     "С диаграммы из книги"
    ],
    "a": 2,
    "e": "Если проблемы нет, паттерн только усложнит программу."
   },
   {
    "q": "Чем на практике чаще заменяют Singleton в Python?",
    "o": [
     "Одним объектом из точки сборки или модулем",
     "Абстрактным классом с наследниками",
     "Глубокой копией готового объекта",
     "Строителем с методом build"
    ],
    "a": 0,
    "e": "Объект создают один раз и передают, а модуль и так существует в одном экземпляре."
   },
   {
    "q": "Почему Singleton мешает тестам?",
    "o": [
     "Объект-одиночку нельзя создать в тесте",
     "Состояние из одного теста попадает в другой",
     "Он выполняется дольше обычного класса",
     "pytest запрещает такие классы"
    ],
    "a": 1,
    "e": "Это глобальное состояние: его приходится сбрасывать вручную."
   },
   {
    "q": "Почему в словаре фабрики лежит Courier, а не Courier()?",
    "o": [
     "Потому что в словарь нельзя класть объекты",
     "Чтобы не писать метод __init__",
     "Чтобы каждый раз создавать новый объект",
     "Чтобы класс стал одиночкой"
    ],
    "a": 2,
    "e": "Courier() создал бы один объект, общий для всех вызовов."
   },
   {
    "q": "Зачем в фабричном методе используют cls вместо имени класса?",
    "o": [
     "Чтобы метод вызывался быстрее",
     "Чтобы метод был доступен без скобок",
     "Чтобы метод создавал объекты наследника",
     "Чтобы запретить наследование"
    ],
    "a": 2,
    "e": "При вызове у наследника cls — это сам наследник."
   },
   {
    "q": "Чем абстрактная фабрика отличается от обычной?",
    "o": [
     "Создаёт объекты без конструктора",
     "Всегда возвращает один и тот же объект",
     "Создаёт набор согласованных объектов",
     "Работает только с классами ABC"
    ],
    "a": 2,
    "e": "Например, кнопка и меню гарантированно из одной темы."
   },
   {
    "q": "Зачем методы строителя возвращают self?",
    "o": [
     "Чтобы объект стал неизменяемым",
     "Чтобы вызывать шаги цепочкой",
     "Чтобы результат проверялся на каждом шаге",
     "Чтобы работал метод __init__"
    ],
    "a": 1,
    "e": "Запись builder.where(...).limit(10) возможна, потому что каждый шаг возвращает строителя."
   },
   {
    "q": "Когда в Python можно обойтись без строителя?",
    "o": [
     "Части добавляются в цикле",
     "Хватает именованных аргументов",
     "Шаги зависят от условий",
     "В конце нужна проверка всех частей"
    ],
    "a": 1,
    "e": "Запись Pizza(size=30, cheese=True) понятна и без дополнительного класса."
   },
   {
    "q": "Прототип скопировали через copy.copy, а внутри список. Что случится?",
    "o": [
     "Список в копии станет пустым",
     "Возникнет ошибка TypeError",
     "Список превратится в кортеж",
     "Список останется общим для копии и образца"
    ],
    "a": 3,
    "e": "Поверхностная копия копирует ссылку. Для независимых списков нужен deepcopy."
   },
   {
    "q": "Какой объект не стоит создавать копированием?",
    "o": [
     "Настройки игрового персонажа",
     "Открытое соединение с базой",
     "Неизменяемый dataclass с тарифом",
     "Шаблон документа из словарей"
    ],
    "a": 1,
    "e": "Соединение связано с внешним ресурсом, его нужно открывать заново."
   }
  ]
 },
 {
  "id": "ar-2-2",
  "body": "## О чём структурные паттерны\nПорождающие паттерны отвечали на вопрос «как создать объект». **Структурные** отвечают на другой: «как **соединить** объекты, чтобы получилось удобно». Почти все они устроены одинаково: один объект хранит внутри другой и передаёт ему часть работы. Различается **цель**, на неё и смотрите.\n\n> Одинаковый код может быть разными паттернами. Имя паттерна говорит, зачем написана обёртка, а не как она устроена.\n\n## Adapter: переходник\n**Проблема.** Ваш код рассылает сообщения вызовом `send(to, text)`. Купили новую библиотеку для SMS, а у неё метод называется иначе и ждёт другие данные. Без паттерна в каждом месте появляется `if`:\n```text\nif isinstance(sender, SmsLib):\n    sender.push({\"phone\": to, \"body\": text})\nelse:\n    sender.send(to, text)\n```\n**Адаптер** — обёртка, которая переводит чужой интерфейс в тот, который ждёт наш код:\n```python\nclass SmsLib:                               # чужой код, менять нельзя\n    def push(self, message):\n        return f\"SMS на {message['phone']}: {message['body']}\"\n\nclass SmsSender:                            # адаптер\n    def __init__(self, lib):\n        self._lib = lib\n\n    def send(self, to, text):\n        return self._lib.push({\"phone\": to, \"body\": text})\n\ndef notify(sender, people, text):           # ничего не знает про SmsLib\n    for person in people:\n        print(sender.send(person, text))\n\nnotify(SmsSender(SmsLib()), [\"+7900\"], \"Заказ готов\")\n# SMS на +7900: Заказ готов\n```\nАдаптер переводит не только имена, но и единицы измерения, форматы дат и **исключения**: ошибку чужой библиотеки он превращает в вашу. Когда библиотеку сменят, изменится один класс.\n\n**Когда лишний.** Если ваш код может сразу вызвать библиотеку в одном месте. А если отличается только имя функции, хватит `lambda` или маленькой функции.\n\n## Bridge: две независимые оси\n**Проблема.** Есть виды уведомлений (обычное, срочное) и каналы (почта, чат). Через наследование нужен класс на каждую пару: `UrgentEmail`, `UrgentChat`, `SimpleEmail`, `SimpleChat`. Три вида и пять каналов — это уже 15 классов.\n\n**Мост** разделяет оси. Вид уведомления **хранит** канал, а не наследует его. Классов становится 3 + 5 = 8:\n```python\nclass Email:\n    def deliver(self, text):\n        return f\"письмо «{text}»\"\n\nclass Chat:\n    def deliver(self, text):\n        return f\"чат «{text}»\"\n\nclass Notice:\n    def __init__(self, channel):\n        self.channel = channel              # это и есть мост\n\n    def show(self, text):\n        return self.channel.deliver(text)\n\nclass UrgentNotice(Notice):\n    def show(self, text):\n        return self.channel.deliver(\"СРОЧНО: \" + text)\n\nprint(Notice(Chat()).show(\"обед\"))          # чат «обед»\nprint(UrgentNotice(Email()).show(\"пожар\"))  # письмо «СРОЧНО: пожар»\n```\n**Отличие от адаптера.** Адаптер пишут **после**, чтобы подружить готовые несовместимые вещи. Мост закладывают **заранее**, чтобы две части менялись отдельно.\n\n**Когда лишний.** Если меняется только одна ось. В Python мост часто выглядит как обычное внедрение зависимости, и специальное имя ему не нужно.\n\n## Composite: дерево, с которым работают как с одним объектом\n**Проблема.** В папке лежат файлы и другие папки. Чтобы узнать размер, код повсюду спрашивает: «это файл или папка?»\n\n**Компоновщик** даёт листу и группе **одинаковый метод**. Группа выполняет его, спрашивая своих детей:\n```python\nclass File:\n    def __init__(self, name, size):\n        self.name, self._size = name, size\n\n    def size(self):\n        return self._size\n\nclass Folder:\n    def __init__(self, name, *children):\n        self.name, self.children = name, children\n\n    def size(self):\n        return sum(child.size() for child in self.children)\n\nphotos = Folder(\"фото\", File(\"кот.jpg\", 300), File(\"море.jpg\", 500))\nhome = Folder(\"дом\", photos, File(\"план.txt\", 10))\nprint(home.size(), photos.size())           # 810 800\n```\nВызывающему коду всё равно, что перед ним. Так устроены меню с подменю, заказ с наборами товаров, дерево HTML.\n\nСледите, чтобы папка не попала сама в себя: рекурсия станет бесконечной и закончится ошибкой `RecursionError`.\n\n**Когда лишний.** Если вложенности нет, достаточно списка. Если дерево — просто данные из JSON, проще одна рекурсивная функция по словарям.\n\n## Decorator: добавить поведение снаружи\n**Проблема.** К чтению данных нужно добавить журнал, потом кэш, потом сжатие. Через наследование получатся `LoggedCachedSource`, `CachedZippedSource` и так далее.\n\n**Декоратор** имеет **тот же интерфейс**, что и обёрнутый объект, и добавляет что-то до или после вызова. Обёртки надевают друг на друга, как матрёшку:\n```python\nclass Price:\n    def total(self):\n        return 1000\n\nclass Discount:\n    def __init__(self, inner, percent):\n        self.inner, self.percent = inner, percent\n\n    def total(self):\n        return self.inner.total() * (100 - self.percent) // 100\n\nclass Delivery:\n    def __init__(self, inner, cost):\n        self.inner, self.cost = inner, cost\n\n    def total(self):\n        return self.inner.total() + self.cost\n\nprint(Delivery(Discount(Price(), 10), 200).total())     # 1100\nprint(Discount(Delivery(Price(), 200), 10).total())     # 1080\n```\n**Порядок важен**: во втором случае скидка действует и на доставку.\n\nЗапись `@имя` в Python — та же идея для функций. Она меняет функцию один раз, при определении. Объектный декоратор собирают во время работы, например по настройкам:\n```python\nfrom functools import wraps\n\ndef loud(func):\n    @wraps(func)                            # сохраняет имя и описание функции\n    def wrapper(*args, **kwargs):\n        return func(*args, **kwargs).upper()\n    return wrapper\n\n@loud\ndef hello(name):\n    return f\"привет, {name}\"\n\nprint(hello(\"Аня\"), hello.__name__)         # ПРИВЕТ, АНЯ hello\n```\n\n**Когда лишний.** Если добавка нужна всегда и всем, напишите её внутри. Если методов у объекта двадцать, обёртка должна передавать все двадцать. Для функции хватит обычного `@`.\n\n## Facade: одна простая дверь\n**Проблема.** Чтобы оформить заказ, страница обращается к складу, оплате, доставке и почте в правильном порядке. Мобильное приложение повторяет то же самое и однажды забывает вернуть товар на склад.\n\n**Фасад** — простой вход в сложную подсистему:\n```python\nclass Stock:\n    def reserve(self, item):\n        return f\"отложен {item}\"\n\nclass Payment:\n    def charge(self, amount):\n        return f\"списано {amount}\"\n\nclass Shop:                                 # фасад\n    def __init__(self, stock, payment):\n        self._stock, self._payment = stock, payment\n\n    def buy(self, item, amount):\n        return [self._stock.reserve(item), self._payment.charge(amount)]\n\nprint(Shop(Stock(), Payment()).buy(\"чай\", 300))\n# ['отложен чай', 'списано 300']\n```\nВы уже знаете двух родственников: сервисный слой и файл `__init__.py`, который открывает наружу несколько функций пакета. Фасадом бывает и одна функция: `subprocess.run` скрывает работу с классом `Popen`.\n\n**Отличие от адаптера.** Адаптер меняет форму **одного** интерфейса, фасад **упрощает** работу с несколькими объектами.\n\n**Когда лишний.** Если за ним один объект и методы просто повторяются. Опасен и обратный случай: фасад, в который сложили все функции программы, превращается в «бога».\n\n## Flyweight: общие данные хранятся один раз\n**Проблема.** На карте миллион деревьев. У каждого свои координаты, но вид, цвет и картинка повторяются. Если каждый объект хранит свою копию картинки, память закончится.\n\n**Приспособленец** делит состояние на две части. **Внутреннее** — общее и неизменяемое (вид). **Внешнее** — своё у каждого (координаты). Общую часть выдаёт хранилище, которое не создаёт дубликаты:\n```python\nfrom functools import lru_cache\n\nclass Kind:\n    def __init__(self, name, color):\n        self.name, self.color = name, color\n\n@lru_cache(maxsize=None)                    # None — хранить без ограничения\ndef get_kind(name, color):\n    return Kind(name, color)\n\ntrees = [(x, 0, get_kind(\"дуб\", \"зелёный\")) for x in range(1000)]\nprint(len({id(kind) for _, _, kind in trees}))          # 1\nprint(get_kind(\"клён\", \"красный\") is trees[0][2])       # False\n```\nТысяча деревьев ссылается на один объект вида. Главное правило: общий объект **нельзя менять**, иначе «перекрасятся» все деревья сразу. Удобно взять `@dataclass(frozen=True)`.\n\nPython сам так делает с маленькими целыми числами, а функция `sys.intern` — со строками.\n\n**Когда лишний.** Пока объектов тысячи, а не миллионы. Сначала измерьте память. Часто помогает более простое средство: строка `__slots__` в классе.\n\n## Proxy: заместитель с тем же лицом\n**Проблема.** Большой отчёт загружается долго, а откроют его, может быть, никогда. Или к объекту надо пускать не всех. Добавлять эти проверки в сам отчёт неправильно: это не его дело.\n\n**Заместитель** имеет тот же интерфейс и **управляет доступом** к настоящему объекту:\n```python\nclass Report:\n    def __init__(self):\n        print(\"загружаю отчёт\")\n\n    def text(self):\n        return \"прибыль 500\"\n\nclass LazyReport:                           # создаёт отчёт при первом обращении\n    def __init__(self, role):\n        self._role, self._real = role, None\n\n    def text(self):\n        if self._role != \"boss\":\n            raise PermissionError(\"нет доступа\")\n        if self._real is None:\n            self._real = Report()\n        return self._real.text()\n\nreport = LazyReport(\"boss\")\nprint(\"окно открыто\")\nprint(report.text())\nprint(report.text())\n# окно открыто\n# загружаю отчёт\n# прибыль 500\n# прибыль 500\n```\nВиды заместителей: **ленивый** (создаёт позже), **защитный** (проверяет права), **кэширующий** (помнит ответы), **удалённый** (выглядит как обычный объект, а сам ходит по сети). С удалённым осторожно: вызов метода кажется мгновенным, а на деле может ждать и падать.\n\nЧтобы не переписывать все методы, в Python используют `__getattr__`. Его вызывают, только когда атрибут не найден обычным путём:\n```python\nclass Counting:\n    def __init__(self, target):\n        self._target, self.calls = target, 0\n\n    def __getattr__(self, name):\n        self.calls += 1\n        return getattr(self._target, name)\n\nnames = Counting([\"б\", \"а\"])\nnames.sort()\nnames.append(\"в\")\nprint(names._target, names.calls)           # ['а', 'б', 'в'] 2\n```\nМагические методы так не передаются: `len(names)` выбросит `TypeError`, потому что Python ищет `__len__` в классе, а не в объекте.\n\n**Когда лишний.** Для одного ленивого поля хватит `functools.cached_property`: он считает значение при первом обращении и запоминает его в объекте.\n\n## Как не перепутать обёртки\n```text\nAdapter     интерфейс ДРУГОЙ        чтобы подошло\nDecorator   интерфейс тот же        чтобы добавить поведение, можно слоями\nProxy       интерфейс тот же        чтобы управлять доступом к объекту\nFacade      интерфейс НОВЫЙ, проще  чтобы скрыть несколько объектов\nBridge      объект хранит вторую часть, обе меняются независимо\nComposite   объект хранит много себе подобных: дерево\nFlyweight   много объектов хранят один общий\n```\n\n## Типичные ошибки\n- Адаптер, в котором поселились скидки и проверки. Его дело — только перевод.\n- Декоратор забыл вернуть результат внутреннего вызова: наружу приходит `None`.\n- Декораторы надеты не в том порядке: сначала журнал, потом кэш — или наоборот.\n- Изменяемое состояние внутри приспособленца.\n- Пять обёрток там, где хватило бы одной функции: ошибку приходится искать сквозь все слои.\n\n## Итоги\n- Структурные паттерны соединяют объекты, чаще всего хранением одного внутри другого.\n- Адаптер переводит, декоратор добавляет, заместитель управляет доступом, фасад упрощает.\n- Мост заменяет умножение классов сложением.\n- Компоновщик даёт листу и группе один метод.\n- Приспособленец экономит память на общих неизменяемых данных.\n- В Python часть паттернов уже встроена: `@`, `__getattr__`, `lru_cache`, `cached_property`.",
  "tasks": [
   {
    "q": "Магазин работает с датчиками через метод celsius(). Старые датчики другие: у FahrenheitSensor есть метод read_f(), который возвращает градусы Фаренгейта, а у KelvinSensor — метод kelvin(). Напишите для них адаптеры и найдите среднюю температуру, не проверяя в цикле вид датчика.\n\nФормулы: C = (F − 32) · 5 / 9; C = K − 273.15.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк: вид датчика (c, f или k) и показание — дробное число.\n\nВыходные данные:\nn строк — температура каждого датчика в градусах Цельсия с одним знаком после точки.\nВ последней строке — «среднее: » и среднее значение с одним знаком.",
    "lang": "python",
    "starter": "class CelsiusSensor:\n    def __init__(self, value):\n        self.value = value\n\n    def celsius(self):\n        return self.value\n\nclass FahrenheitSensor:\n    def __init__(self, value):\n        self.value = value\n\n    def read_f(self):\n        return self.value\n\nclass KelvinSensor:\n    def __init__(self, value):\n        self.value = value\n\n    def kelvin(self):\n        return self.value\n\n# напишите адаптеры с методом celsius()",
    "solution": "class CelsiusSensor:\n    def __init__(self, value):\n        self.value = value\n\n    def celsius(self):\n        return self.value\n\nclass FahrenheitSensor:\n    def __init__(self, value):\n        self.value = value\n\n    def read_f(self):\n        return self.value\n\nclass KelvinSensor:\n    def __init__(self, value):\n        self.value = value\n\n    def kelvin(self):\n        return self.value\n\nclass FahrenheitAdapter:\n    def __init__(self, sensor):\n        self._sensor = sensor\n\n    def celsius(self):\n        return (self._sensor.read_f() - 32) * 5 / 9\n\nclass KelvinAdapter:\n    def __init__(self, sensor):\n        self._sensor = sensor\n\n    def celsius(self):\n        return self._sensor.kelvin() - 273.15\n\nMAKERS = {\n    \"c\": CelsiusSensor,\n    \"f\": lambda value: FahrenheitAdapter(FahrenheitSensor(value)),\n    \"k\": lambda value: KelvinAdapter(KelvinSensor(value)),\n}\nsensors = []\nfor _ in range(int(input())):\n    kind, value = input().split()\n    sensors.append(MAKERS[kind](float(value)))\ntemperatures = [sensor.celsius() for sensor in sensors]\nfor value in temperatures:\n    print(f\"{value:.1f}\")\nprint(f\"среднее: {sum(temperatures) / len(temperatures):.1f}\")",
    "method": "Адаптер хранит чужой датчик и переводит и имя метода, и единицы измерения. После этого у всех объектов есть celsius(), поэтому подсчёт среднего — одна строка без условий. Знание о видах датчиков осталось только в словаре, то есть в фабрике.",
    "tests": [
     {
      "input": "3\nc 20\nf 212\nk 300.15",
      "expected": "20.0\n100.0\n27.0\nсреднее: 49.0"
     },
     {
      "input": "1\nf 32",
      "expected": "0.0\nсреднее: 0.0"
     },
     {
      "input": "2\nk 263.15\nc -30",
      "expected": "-10.0\n-30.0\nсреднее: -20.0"
     }
    ]
   },
   {
    "q": "Определите паттерн по описанию. Варианты: adapter, bridge, composite, decorator, facade, flyweight, proxy.\n\nА: класс VideoConverter с одним методом convert скрывает работу с десятью классами кодеков.\nБ: меню содержит пункты и другие меню, метод draw есть у всех.\nВ: объект ImageStub выглядит как картинка, но загружает файл только при первом показе.\nГ: класс превращает вызовы нашего метода pay в вызовы makeTransaction чужой библиотеки.\nД: сто тысяч символов на экране ссылаются на несколько общих неизменяемых объектов шрифта.\n\nЧто нужно написать:\nПять строк — название паттерна для каждого описания в порядке А, Б, В, Г, Д. Можно по-английски или по-русски.",
    "lang": "text",
    "starter": "А\nБ\nВ\nГ\nД",
    "solution": "facade\ncomposite\nproxy\nadapter\nflyweight",
    "method": "Ищите цель. Упростить работу с многими классами — фасад. Одинаковый метод у листа и группы — компоновщик. Тот же интерфейс, но управление моментом загрузки — заместитель. Перевод чужого интерфейса — адаптер. Общие неизменяемые данные для множества объектов — приспособленец.",
    "tests": [
     {
      "check": "lines.length === 5 && /(facade|фасад)$/i.test(lines[0].trim()) && /(composite|компоновщик)$/i.test(lines[1].trim())",
      "label": "А и Б определены верно"
     },
     {
      "check": "lines.length === 5 && /(proxy|заместитель|прокси)$/i.test(lines[2].trim()) && /(adapter|адаптер)$/i.test(lines[3].trim())",
      "label": "В и Г определены верно"
     },
     {
      "check": "lines.length === 5 && /(flyweight|приспособленец|легковес)$/i.test(lines[4].trim())",
      "label": "Д определено верно"
     }
    ]
   },
   {
    "q": "Напишите компоновщик для состава компании. У сотрудника и у отдела есть метод cost(): у сотрудника это зарплата, у отдела — сумма по всем, кто в него входит, включая вложенные отделы.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк одного из двух видов:\ndept имя родитель — создать отдел;\nemp имя родитель зарплата — добавить сотрудника.\nРодитель — имя созданного раньше отдела или знак «-» для самого верхнего отдела. Первая строка всегда создаёт верхний отдел, он один. Зарплата — целое число.\n\nВыходные данные:\nДерево компании: каждый узел на своей строке в виде «имя стоимость». Дети идут после родителя в порядке добавления, на каждый уровень вложенности — два пробела слева.",
    "lang": "python",
    "starter": "",
    "solution": "class Employee:\n    def __init__(self, name, salary):\n        self.name = name\n        self.salary = salary\n\n    def cost(self):\n        return self.salary\n\n    def show(self, level=0):\n        print(\"  \" * level + f\"{self.name} {self.cost()}\")\n\nclass Department:\n    def __init__(self, name):\n        self.name = name\n        self.children = []\n\n    def cost(self):\n        return sum(child.cost() for child in self.children)\n\n    def show(self, level=0):\n        print(\"  \" * level + f\"{self.name} {self.cost()}\")\n        for child in self.children:\n            child.show(level + 1)\n\ndepartments = {}\nroot = None\nfor _ in range(int(input())):\n    kind, name, parent, *rest = input().split()\n    if kind == \"dept\":\n        node = departments[name] = Department(name)\n    else:\n        node = Employee(name, int(rest[0]))\n    if parent == \"-\":\n        root = node\n    else:\n        departments[parent].children.append(node)\nroot.show()",
    "method": "Оба класса умеют cost и show, поэтому отдел обходит детей, не спрашивая, кто они. Рекурсия спрятана в структуре: отдел просит детей, а те — своих. Стоимость считается заново при каждом показе. Для большого дерева её лучше вычислить один раз и запомнить.",
    "tests": [
     {
      "input": "5\ndept компания -\ndept разработка компания\nemp Аня разработка 200\nemp Олег разработка 150\nemp Ира компания 300",
      "expected": "компания 650\n  разработка 350\n    Аня 200\n    Олег 150\n  Ира 300"
     },
     {
      "input": "1\ndept пусто -",
      "expected": "пусто 0"
     },
     {
      "input": "4\ndept a -\ndept b a\ndept c b\nemp x c 7",
      "expected": "a 7\n  b 7\n    c 7\n      x 7"
     }
    ]
   },
   {
    "q": "Соберите обработку текста из объектов-декораторов. У источника и у каждой обёртки один метод read(). Обёртки надеваются в порядке, заданном на входе: первая — ближе всего к источнику.\n\nОбёртки: upper — заглавные буквы; reverse — текст наоборот; frame символ — добавить символ в начало и в конец; cut число — оставить не больше указанного числа первых символов.\n\nВходные данные:\nВ первой строке — исходный текст. Во второй — целое число n (от 0 до 20). Далее n строк с обёртками.\n\nВыходные данные:\nВ первой строке — результат read() самой внешней обёртки.\nВо второй строке — названия от внешней к внутренней через « > », последним идёт слово source.",
    "lang": "python",
    "starter": "",
    "solution": "class Source:\n    name = \"source\"\n\n    def __init__(self, text):\n        self.text = text\n\n    def read(self):\n        return self.text\n\n    def path(self):\n        return [self.name]\n\nclass Wrapper:\n    def __init__(self, inner, argument=None):\n        self.inner = inner\n        self.argument = argument\n\n    def path(self):\n        return [self.name] + self.inner.path()\n\nclass Upper(Wrapper):\n    name = \"upper\"\n\n    def read(self):\n        return self.inner.read().upper()\n\nclass Reverse(Wrapper):\n    name = \"reverse\"\n\n    def read(self):\n        return self.inner.read()[::-1]\n\nclass Frame(Wrapper):\n    name = \"frame\"\n\n    def read(self):\n        return self.argument + self.inner.read() + self.argument\n\nclass Cut(Wrapper):\n    name = \"cut\"\n\n    def read(self):\n        return self.inner.read()[:int(self.argument)]\n\nWRAPPERS = {cls.name: cls for cls in (Upper, Reverse, Frame, Cut)}\nreader = Source(input())\nfor _ in range(int(input())):\n    name, *args = input().split()\n    reader = WRAPPERS[name](reader, *args)\nprint(reader.read())\nprint(\" > \".join(reader.path()))",
    "method": "Каждая обёртка хранит предыдущий объект и вызывает его read(). В цикле переменная reader заменяется новой обёрткой — так растёт матрёшка. Снаружи она неотличима от источника. Порядок важен: cut до frame и после frame дают разный текст.",
    "tests": [
     {
      "input": "привет\n3\nupper\nframe *\ncut 4",
      "expected": "*ПРИ\ncut > frame > upper > source"
     },
     {
      "input": "abc def\n0",
      "expected": "abc def\nsource"
     },
     {
      "input": "кот\n3\ncut 2\nreverse\nframe |",
      "expected": "|ок|\nframe > reverse > cut > source"
     }
    ]
   },
   {
    "q": "Напишите фасад для домашнего кинотеатра. Классы устройств готовы. Класс Cinema должен иметь два метода: start(film) и stop(). Клиент не трогает устройства сам.\n\nПри start по порядку: свет приглушить, проектор включить, плеер запустить фильм. При stop — в обратном порядке: плеер остановить, проектор выключить, свет вернуть. Если фильм уже идёт, повторный start сначала останавливает плеер и запускает новый фильм, не трогая свет и проектор. Если кино не идёт, stop ничего не делает и печатает «нечего останавливать».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк: «start название» или «stop». В названии могут быть пробелы.\n\nВыходные данные:\nСообщения устройств, каждое на своей строке, в порядке работы.",
    "lang": "python",
    "starter": "class Light:\n    def dim(self):\n        print(\"свет: приглушён\")\n\n    def full(self):\n        print(\"свет: включён\")\n\nclass Projector:\n    def on(self):\n        print(\"проектор: включён\")\n\n    def off(self):\n        print(\"проектор: выключен\")\n\nclass Player:\n    def play(self, film):\n        print(f\"плеер: {film}\")\n\n    def stop(self):\n        print(\"плеер: стоп\")\n\nclass Cinema:\n    pass    # ваш код",
    "solution": "class Light:\n    def dim(self):\n        print(\"свет: приглушён\")\n\n    def full(self):\n        print(\"свет: включён\")\n\nclass Projector:\n    def on(self):\n        print(\"проектор: включён\")\n\n    def off(self):\n        print(\"проектор: выключен\")\n\nclass Player:\n    def play(self, film):\n        print(f\"плеер: {film}\")\n\n    def stop(self):\n        print(\"плеер: стоп\")\n\nclass Cinema:\n    def __init__(self, light, projector, player):\n        self._light = light\n        self._projector = projector\n        self._player = player\n        self._running = False\n\n    def start(self, film):\n        if self._running:\n            self._player.stop()\n        else:\n            self._light.dim()\n            self._projector.on()\n        self._player.play(film)\n        self._running = True\n\n    def stop(self):\n        if not self._running:\n            print(\"нечего останавливать\")\n            return\n        self._player.stop()\n        self._projector.off()\n        self._light.full()\n        self._running = False\n\ncinema = Cinema(Light(), Projector(), Player())\nfor _ in range(int(input())):\n    command, *film = input().split(\" \", 1)\n    if command == \"start\":\n        cinema.start(film[0])\n    else:\n        cinema.stop()",
    "method": "Порядок действий записан в одном месте, и клиент не может его перепутать. Устройства переданы в конструктор, поэтому в тесте их легко заменить. Фасад помнит только одно: идёт ли кино. Сами устройства о нём ничего не знают.",
    "tests": [
     {
      "input": "2\nstart Остров сокровищ\nstop",
      "expected": "свет: приглушён\nпроектор: включён\nплеер: Остров сокровищ\nплеер: стоп\nпроектор: выключен\nсвет: включён"
     },
     {
      "input": "3\nstop\nstart А\nstart Б",
      "expected": "нечего останавливать\nсвет: приглушён\nпроектор: включён\nплеер: А\nплеер: стоп\nплеер: Б"
     },
     {
      "input": "3\nstart X\nstop\nstop",
      "expected": "свет: приглушён\nпроектор: включён\nплеер: X\nплеер: стоп\nпроектор: выключен\nсвет: включён\nнечего останавливать"
     }
    ]
   },
   {
    "q": "Посчитайте пользу от приспособленца. В документе много символов, у каждого своя буква и место, а стиль (шрифт, размер, цвет) общий. Функция get_style должна возвращать один и тот же объект для одинаковых стилей.\n\nБез паттерна каждый символ занимает own + style байт. С паттерном — own + 8 байт (8 байт на ссылку), и ещё по style байт на каждый разный стиль.\n\nВходные данные:\nВ первой строке — два целых числа: own и style (от 1 до 10000).\nВо второй — целое число n (от 1 до 1000). Далее n строк: шрифт, размер, цвет и количество символов подряд с этим стилем (целое от 1 до 1000000).\n\nВыходные данные:\nТри строки: «стилей: » и число разных объектов стиля; «без паттерна: » и байты; «с паттерном: » и байты.\nЧетвёртая строка: «выгодно» — если с паттерном памяти нужно строго меньше, иначе «не нужно».",
    "lang": "python",
    "starter": "",
    "solution": "from functools import lru_cache\n\nclass Style:\n    def __init__(self, font, size, color):\n        self.font, self.size, self.color = font, size, color\n\n@lru_cache(maxsize=None)\ndef get_style(font, size, color):\n    return Style(font, size, color)\n\nown, style = map(int, input().split())\nsymbols = 0\nused = []\nfor _ in range(int(input())):\n    font, size, color, count = input().split()\n    used.append(get_style(font, size, color))\n    symbols += int(count)\ndifferent = len({id(item) for item in used})\nplain = symbols * (own + style)\nshared = symbols * (own + 8) + different * style\nprint(\"стилей:\", different)\nprint(\"без паттерна:\", plain)\nprint(\"с паттерном:\", shared)\nprint(\"выгодно\" if shared < plain else \"не нужно\")",
    "method": "Число разных объектов проверяем по id, поэтому объекты надо хранить в списке: иначе освобождённый адрес мог бы повториться. Выигрыш зависит от повторов. Если общая часть меньше ссылки или все стили разные, паттерн только усложнит код — это видно в тестах.",
    "tests": [
     {
      "input": "10 100\n3\nArial 12 black 1000\nArial 20 red 50\nArial 12 black 2000",
      "expected": "стилей: 2\nбез паттерна: 335500\nс паттерном: 55100\nвыгодно"
     },
     {
      "input": "10 8\n1\nArial 12 black 5",
      "expected": "стилей: 1\nбез паттерна: 90\nс паттерном: 98\nне нужно"
     },
     {
      "input": "20 50\n2\nA 1 x 1\nB 1 x 1",
      "expected": "стилей: 2\nбез паттерна: 140\nс паттерном: 156\nне нужно"
     }
    ]
   },
   {
    "q": "Напишите ленивый заместитель с помощью метода __getattr__.\n\nЧто нужно написать:\nКласс Lazy. Конструктор принимает функцию factory, сохраняет её в self._factory, а в self._real кладёт None.\nМетод __getattr__ с параметром name: если self._real равен None, создаёт настоящий объект вызовом сохранённой функции, затем возвращает атрибут настоящего объекта функцией getattr.",
    "lang": "text",
    "starter": "class Lazy:\n    def __init__(self, factory):\n        pass",
    "solution": "class Lazy:\n    def __init__(self, factory):\n        self._factory = factory\n        self._real = None\n\n    def __getattr__(self, name):\n        if self._real is None:\n            self._real = self._factory()\n        return getattr(self._real, name)",
    "method": "Python вызывает __getattr__, только если обычный поиск ничего не нашёл. Поля _factory и _real есть у самого заместителя, поэтому бесконечной рекурсии нет. Если забыть задать _real в конструкторе, обращение к нему снова попадёт в __getattr__, и будет RecursionError.",
    "tests": [
     {
      "check": "has(/def __init__\\(\\s*self\\s*,\\s*factory\\b[^)]*\\)/) && has(/self\\._factory\\s*(:[^=\\n]+)?=\\s*factory\\b/) && has(/self\\._real\\s*(:[^=\\n]+)?=\\s*None\\b/) || has(/self\\._factory\\s*,\\s*self\\._real\\s*=\\s*factory\\s*,\\s*None\\b/)",
      "label": "Конструктор сохраняет функцию и None"
     },
     {
      "check": "has(/def __getattr__\\(\\s*self\\s*,\\s*name\\b[^)]*\\)/) && has(/if\\s+(self\\._real\\s+is\\s+None|not\\s+self\\._real)\\s*:\\s*(#[^\\n]*)?\\s*self\\._real\\s*=\\s*self\\._factory\\(\\s*\\)/)",
      "label": "Настоящий объект создаётся только при первом обращении"
     },
     {
      "check": "has(/return\\s+getattr\\(\\s*self\\._real\\s*,\\s*name\\s*\\)/)",
      "label": "Атрибут берётся у настоящего объекта"
     }
    ]
   },
   {
    "q": "Напишите мост между фигурами и способами рисования. Фигура знает, какие отрезки её составляют, а способ рисования знает, как показать один отрезок. Фигуры и способы сочетаются как угодно.\n\nФигуры: line длина — один отрезок; rect ширина высота — четыре отрезка: ширина, высота, ширина, высота; square сторона — прямоугольник с равными сторонами.\nСпособы: stars — столько звёздочек, какова длина; digits — длина числом в скобках, например (5); dashes — длина в виде знаков «-».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк: способ, фигура и её размеры — целые числа от 1 до 30.\n\nВыходные данные:\nДля каждой строки — отрезки фигуры через пробел.\nВ последней строке — два числа через пробел: сколько классов понадобилось бы без моста для всех пар из трёх фигур и трёх способов и сколько отрезков нарисовано всего.",
    "lang": "python",
    "starter": "",
    "solution": "class Stars:\n    def segment(self, length):\n        return \"*\" * length\n\nclass Digits:\n    def segment(self, length):\n        return f\"({length})\"\n\nclass Dashes:\n    def segment(self, length):\n        return \"-\" * length\n\nclass Shape:\n    def __init__(self, pen):\n        self.pen = pen\n\n    def draw(self):\n        return [self.pen.segment(length) for length in self.lengths()]\n\nclass Line(Shape):\n    def __init__(self, pen, length):\n        super().__init__(pen)\n        self.length = length\n\n    def lengths(self):\n        return [self.length]\n\nclass Rect(Shape):\n    def __init__(self, pen, width, height):\n        super().__init__(pen)\n        self.width, self.height = width, height\n\n    def lengths(self):\n        return [self.width, self.height] * 2\n\nclass Square(Rect):\n    def __init__(self, pen, side):\n        super().__init__(pen, side, side)\n\nPENS = {\"stars\": Stars, \"digits\": Digits, \"dashes\": Dashes}\nSHAPES = {\"line\": Line, \"rect\": Rect, \"square\": Square}\ntotal = 0\nfor _ in range(int(input())):\n    pen, shape, *sizes = input().split()\n    parts = SHAPES[shape](PENS[pen](), *map(int, sizes)).draw()\n    total += len(parts)\n    print(\" \".join(parts))\nprint(len(PENS) * len(SHAPES), total)",
    "method": "Ось фигур и ось способов соединяет одно поле pen. Чтобы добавить новый способ, нужен один класс, и он сразу работает со всеми фигурами. При наследовании пришлось бы писать класс на каждую пару: 3 · 3 = 9. Здесь их 3 + 3, не считая общего предка.",
    "tests": [
     {
      "input": "3\nstars line 5\ndigits rect 4 2\ndashes square 3",
      "expected": "*****\n(4) (2) (4) (2)\n--- --- --- ---\n9 9"
     },
     {
      "input": "1\ndigits line 30",
      "expected": "(30)\n9 1"
     },
     {
      "input": "2\nstars rect 1 2\nstars square 1",
      "expected": "* ** * **\n* * * *\n9 8"
     }
    ]
   },
   {
    "q": "Напишите защитный и кэширующий заместитель для хранилища документов. Настоящее хранилище Storage готово, его менять нельзя. Оно печатает строку при каждом настоящем чтении.\n\nПравила заместителя: роль guest не читает документы, имя которых начинается с «secret»; запись разрешена только роли admin. Прочитанный текст запоминается, и повторное чтение не обращается к хранилищу. После записи запомненный текст этого документа забывают. Права проверяют раньше кэша.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк: роль (guest, user или admin), затем «read имя» или «write имя текст». Текст — одно слово. Сначала хранилище пустое.\n\nВыходные данные:\nСтроки хранилища и ответы заместителя по порядку: для чтения — текст документа или «нет документа», для записи — «сохранено», при нарушении прав — «нет доступа». Отсутствующий документ не запоминают.",
    "lang": "python",
    "starter": "class Storage:\n    def __init__(self):\n        self.docs = {}\n\n    def read(self, name):\n        print(f\"[чтение {name}]\")\n        return self.docs.get(name)\n\n    def write(self, name, text):\n        self.docs[name] = text",
    "solution": "class Storage:\n    def __init__(self):\n        self.docs = {}\n\n    def read(self, name):\n        print(f\"[чтение {name}]\")\n        return self.docs.get(name)\n\n    def write(self, name, text):\n        self.docs[name] = text\n\nclass StorageProxy:\n    def __init__(self, real):\n        self._real = real\n        self._cache = {}\n\n    def read(self, role, name):\n        if role == \"guest\" and name.startswith(\"secret\"):\n            raise PermissionError(\"нет доступа\")\n        if name not in self._cache:\n            text = self._real.read(name)\n            if text is None:\n                return \"нет документа\"\n            self._cache[name] = text\n        return self._cache[name]\n\n    def write(self, role, name, text):\n        if role != \"admin\":\n            raise PermissionError(\"нет доступа\")\n        self._real.write(name, text)\n        self._cache.pop(name, None)\n        return \"сохранено\"\n\nproxy = StorageProxy(Storage())\nfor _ in range(int(input())):\n    role, command, *args = input().split()\n    method = proxy.read if command == \"read\" else proxy.write\n    try:\n        print(method(role, *args))\n    except PermissionError as error:\n        print(error)",
    "method": "Хранилище осталось простым: права и кэш живут в заместителе. Порядок проверок — вопрос безопасности. Если сначала посмотреть в кэш, гость получит секретный документ, который до него прочитал администратор. Второй аргумент None у pop нужен, чтобы не было ошибки, если текста в кэше нет.",
    "tests": [
     {
      "input": "5\nadmin write план текст1\nuser read план\nguest read план\nadmin write план текст2\nguest read план",
      "expected": "сохранено\n[чтение план]\nтекст1\nтекст1\nсохранено\n[чтение план]\nтекст2"
     },
     {
      "input": "4\nadmin write secret1 код\nadmin read secret1\nguest read secret1\nuser read secret1",
      "expected": "сохранено\n[чтение secret1]\nкод\nнет доступа\nкод"
     },
     {
      "input": "3\nuser write a b\nuser read a\nuser read a",
      "expected": "нет доступа\n[чтение a]\nнет документа\n[чтение a]\nнет документа"
     }
    ]
   },
   {
    "q": "Соедините несколько паттернов в расчёте цены заказа. Товар и набор имеют метод price() (компоновщик). Набор стоит как сумма его частей. На любой товар или набор можно надеть обёртку с тем же методом (декоратор): sale процент — скидка с отбрасыванием копеек вниз, gift цена — добавить стоимость упаковки.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд:\nitem имя цена — создать товар;\nset имя часть1 часть2 ... — создать набор из созданных раньше товаров и наборов;\nsale имя процент — заменить объект с этим именем на обёрнутый скидкой (процент от 0 до 100);\ngift имя цена — заменить объект обёрнутым в упаковку;\nprice имя — показать цену.\nВсе числа целые. Набор хранит те объекты, которые были у имён в момент его создания: обёртка, надетая позже, на него не влияет.\n\nВыходные данные:\nДля каждой команды price — строка «имя: цена».",
    "lang": "python",
    "starter": "",
    "solution": "class Item:\n    def __init__(self, cost):\n        self.cost = cost\n\n    def price(self):\n        return self.cost\n\nclass Bundle:\n    def __init__(self, parts):\n        self.parts = parts\n\n    def price(self):\n        return sum(part.price() for part in self.parts)\n\nclass Sale:\n    def __init__(self, inner, percent):\n        self.inner, self.percent = inner, percent\n\n    def price(self):\n        return self.inner.price() * (100 - self.percent) // 100\n\nclass Gift:\n    def __init__(self, inner, cost):\n        self.inner, self.cost = inner, cost\n\n    def price(self):\n        return self.inner.price() + self.cost\n\ngoods = {}\nfor _ in range(int(input())):\n    command, name, *args = input().split()\n    if command == \"item\":\n        goods[name] = Item(int(args[0]))\n    elif command == \"set\":\n        goods[name] = Bundle([goods[part] for part in args])\n    elif command == \"sale\":\n        goods[name] = Sale(goods[name], int(args[0]))\n    elif command == \"gift\":\n        goods[name] = Gift(goods[name], int(args[0]))\n    else:\n        print(f\"{name}: {goods[name].price()}\")",
    "method": "У четырёх классов один метод price, поэтому их можно вкладывать друг в друга в любом порядке: набор из обёрнутых товаров, скидка на набор наборов. Обёртка не меняет товар, а создаёт новый объект и кладёт его под тем же именем. Поэтому прежние наборы продолжают хранить объект без обёртки.",
    "tests": [
     {
      "input": "7\nitem чай 300\nitem мёд 205\nsale мёд 10\nset подарок чай мёд\ngift подарок 50\nprice мёд\nprice подарок",
      "expected": "мёд: 184\nподарок: 534"
     },
     {
      "input": "6\nitem a 100\nset b a a\nsale a 50\nprice b\nprice a\nprice b",
      "expected": "b: 200\na: 50\nb: 200"
     },
     {
      "input": "6\nitem x 99\ngift x 1\nsale x 50\nset y x x\nset z y x\nprice z",
      "expected": "z: 150"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает адаптер?",
    "o": [
     "Добавляет объекту кэш, сохраняя его методы",
     "Переводит чужой интерфейс в тот, который ждёт наш код",
     "Хранит общие данные для множества объектов",
     "Собирает листья и группы в одно дерево"
    ],
    "a": 1,
    "e": "Обёртка меняет форму вызова: имена, параметры, единицы измерения, исключения."
   },
   {
    "q": "Какую проблему решает мост?",
    "o": [
     "Слишком долгую загрузку большого объекта",
     "Рост числа классов из-за двух независимых осей",
     "Отсутствие прав у части пользователей",
     "Повторное чтение файла с настройками"
    ],
    "a": 1,
    "e": "Вместо класса на каждую пару одна часть хранит другую, и классы складываются, а не умножаются."
   },
   {
    "q": "Что общего у файла и папки в компоновщике?",
    "o": [
     "Одинаковый список детей внутри",
     "Одинаковый метод, например size()",
     "Один и тот же объект в памяти",
     "Общий родительский каталог на диске"
    ],
    "a": 1,
    "e": "Благодаря общему методу код не спрашивает, лист перед ним или группа."
   },
   {
    "q": "Чем декоратор отличается от адаптера?",
    "o": [
     "Сохраняет интерфейс и добавляет поведение",
     "Меняет интерфейс и ничего не добавляет",
     "Работает только с функциями, а не с объектами",
     "Всегда создаёт настоящий объект позже"
    ],
    "a": 0,
    "e": "Поэтому декораторы можно надевать слоями, а код снаружи их не замечает."
   },
   {
    "q": "Товар стоит 1000, скидка 10%, доставка 200. Сколько выйдет, если скидка надета снаружи доставки?",
    "o": [
     "1100",
     "1200",
     "900",
     "1080"
    ],
    "a": 3,
    "e": "Сначала 1000 + 200 = 1200, затем скидка на всё: 1080."
   },
   {
    "q": "Зачем нужен фасад?",
    "o": [
     "Дать простой вход в сложную подсистему",
     "Запретить создание второго объекта",
     "Сократить память на одинаковые данные",
     "Сделать копию объекта с изменениями"
    ],
    "a": 0,
    "e": "Фасад знает правильный порядок работы с несколькими объектами."
   },
   {
    "q": "Каким должно быть общее состояние в приспособленце?",
    "o": [
     "Случайным",
     "Разным у каждого объекта",
     "Неизменяемым",
     "Записанным в базу данных"
    ],
    "a": 2,
    "e": "Один объект видят многие: изменение затронуло бы всех сразу."
   },
   {
    "q": "Чем занимается заместитель (Proxy)?",
    "o": [
     "Соединяет две независимые оси изменений",
     "Управляет доступом к настоящему объекту",
     "Разбивает объект на общую и свою части",
     "Упрощает работу с десятком разных классов"
    ],
    "a": 1,
    "e": "Он может создать объект позже, проверить права или вернуть запомненный ответ."
   },
   {
    "q": "Когда Python вызывает метод __getattr__?",
    "o": [
     "При каждом обращении к любому атрибуту",
     "При создании объекта перед __init__",
     "Когда атрибут не найден обычным путём",
     "Только при вызове функции len"
    ],
    "a": 2,
    "e": "Свои поля обёртки находятся обычным поиском, а остальные запросы попадают в __getattr__."
   },
   {
    "q": "Почему защитный заместитель проверяет права раньше, чем смотрит в кэш?",
    "o": [
     "Иначе запомненный секрет получит любой",
     "Иначе кэш займёт слишком много памяти",
     "Иначе настоящий объект создастся дважды",
     "Иначе Python выбросит RecursionError"
    ],
    "a": 0,
    "e": "В кэше может лежать ответ, который запросил человек с правами."
   }
  ]
 },
 {
  "id": "ar-2-3",
  "body": "## О чём поведенческие паттерны\nПорождающие паттерны создают объекты, структурные соединяют. **Поведенческие** отвечают на вопрос «кто что делает и кто кого вызывает». Они распределяют работу так, чтобы новый шаг, новую кнопку или новую команду можно было добавить, не переписывая остальное.\n\nВ этом уроке шесть паттернов. Три из них в Python почти незаметны, потому что язык даёт готовые средства: функции как объекты и генераторы.\n\n> Прежде чем писать класс с одним методом, спросите себя: может быть, это просто функция?\n\n## Chain of Responsibility: цепочка обязанностей\n**Проблема.** Запрос проверяют по очереди: вошёл ли пользователь, не слишком ли часто он обращается, верны ли данные. Всё это в одной функции:\n```text\ndef handle(request):\n    if not request.get(\"user\"): return \"войдите\"\n    if request[\"count\"] > 3: return \"слишком часто\"\n    if not request.get(\"text\"): return \"пустой текст\"\n    return \"принято\"\n```\nДля другой страницы нужны те же проверки, но без первой и в другом порядке. Функцию копируют и правят.\n\n**Цепочка** превращает каждую проверку в отдельное звено. Звено либо отвечает само, либо передаёт запрос дальше. В классическом виде каждое звено — объект, который хранит следующее. В Python хватает списка функций:\n```python\ndef need_login(request):\n    if not request.get(\"user\"):\n        return \"войдите\"\n\ndef limit(request):\n    if request[\"count\"] > 3:\n        return \"слишком часто\"\n\ndef run_chain(handlers, request):\n    for handler in handlers:\n        answer = handler(request)\n        if answer is not None:              # звено ответило, дальше не идём\n            return answer\n    return \"принято\"\n\npublic = [limit]\nprivate = [need_login, limit]\nprint(run_chain(private, {\"count\": 1}))                 # войдите\nprint(run_chain(private, {\"user\": \"Аня\", \"count\": 9}))  # слишком часто\nprint(run_chain(public, {\"count\": 1}))                  # принято\n```\nФункция без `return` возвращает `None`, здесь это значит «не моё дело».\n\nИногда звену нужно поработать **и до, и после** остальных: измерить время, записать ответ в журнал. Тогда звено получает функцию `next_step` и само решает, вызывать ли её. Это уже знакомые вам middleware:\n```python\ndef journal(request, next_step):\n    answer = next_step(request)\n    return f\"[{request}] {answer}\"\n\ndef polite(request, next_step):\n    return next_step(request) + \", спасибо\"\n\ndef page(request):\n    return \"готово\"\n\ndef build(steps, final):\n    for step in reversed(steps):\n        final = (lambda request, step=step, rest=final: step(request, rest))\n    return final\n\nprint(build([journal, polite], page)(\"/home\"))          # [/home] готово, спасибо\n```\nПараметры `step=step` и `rest=final` запоминают текущие значения. Без них все `lambda` увидели бы последние.\n\n**Когда лишняя.** Если проверок две и они нигде не повторяются, обычный `if` понятнее. И решите заранее, что делать с запросом, за который не взялся никто: молча терять его нельзя.\n\n## Command: действие как объект\n**Проблема.** В редакторе нужна отмена. Но вызов `text.insert(\"кот\")` прошёл и исчез: неизвестно, что отменять. Его не положить в очередь и не записать в журнал.\n\n**Команда** превращает действие в объект, который знает, как **выполнить** себя и как **отменить**:\n```python\nclass Insert:\n    def __init__(self, doc, text):\n        self.doc, self.text = doc, text\n\n    def do(self):\n        self.doc.append(self.text)\n\n    def undo(self):\n        self.doc.pop()\n\nclass History:\n    def __init__(self):\n        self.done, self.undone = [], []\n\n    def run(self, command):\n        command.do()\n        self.done.append(command)\n        self.undone.clear()                 # новое действие отменяет «вернуть»\n\n    def undo(self):\n        if self.done:\n            command = self.done.pop()\n            command.undo()\n            self.undone.append(command)\n\n    def redo(self):\n        if self.undone:\n            command = self.undone.pop()\n            command.do()\n            self.done.append(command)\n\ndoc, history = [], History()\nhistory.run(Insert(doc, \"кот\"))\nhistory.run(Insert(doc, \"спит\"))\nhistory.undo()\nprint(doc)                                  # ['кот']\nhistory.redo()\nprint(doc)                                  # ['кот', 'спит']\n```\n`History` ничего не знает о тексте, ей нужны только `do` и `undo`. Отмена должна возвращать **прежнее** состояние. Команда удаления обязана запомнить, что именно удалила.\n\nКоманда-объект полезна и без отмены: её можно выполнить позже, повторить при сбое, отправить на другой компьютер.\n\n**Когда лишняя.** Если нужно только «выполнить позже», достаточно функции. Кнопке передают функцию, а параметры заранее подставляет `functools.partial`:\n```python\nfrom functools import partial\n\ndef light(room, state):\n    print(f\"{room}: {state}\")\n\nbuttons = {\"1\": partial(light, \"кухня\", \"свет\"), \"2\": partial(light, \"зал\", \"темно\")}\nbuttons[\"2\"]()                              # зал: темно\n```\n\n## Interpreter: маленький язык\n**Проблема.** Менеджер сам хочет писать правила скидок: «сумма больше 1000 и город Москва». Каждое новое правило в коде — это новый выпуск программы. А выполнить текст через `eval` нельзя: вместе с правилом можно прислать и вредоносный код.\n\n**Интерпретатор** представляет выражение деревом объектов. У каждого узла есть метод вычисления, а сложные узлы вычисляют свои части:\n```python\nclass More:\n    def __init__(self, field, limit):\n        self.field, self.limit = field, limit\n\n    def test(self, order):\n        return order[self.field] > self.limit\n\nclass Is:\n    def __init__(self, field, value):\n        self.field, self.value = field, value\n\n    def test(self, order):\n        return order[self.field] == self.value\n\nclass And:\n    def __init__(self, left, right):\n        self.left, self.right = left, right\n\n    def test(self, order):\n        return self.left.test(order) and self.right.test(order)\n\nrule = And(More(\"sum\", 1000), Is(\"city\", \"Москва\"))\nprint(rule.test({\"sum\": 1500, \"city\": \"Москва\"}))       # True\nprint(rule.test({\"sum\": 1500, \"city\": \"Казань\"}))       # False\n```\nФорма вам знакома: это компоновщик. Отдельная часть работы — **разбор** текста в такое дерево. Его пишут сами для простой записи или берут готовую библиотеку.\n\nЧасто правила удобнее хранить данными, а не текстом: `[\"and\", [\"more\", \"sum\", 1000], [\"is\", \"city\", \"Москва\"]]`. Такой список легко сохранить в JSON, а вычисляет его одна рекурсивная функция:\n```python\ndef test(rule, order):\n    match rule:\n        case [\"and\", left, right]:\n            return test(left, order) and test(right, order)\n        case [\"more\", field, limit]:\n            return order[field] > limit\n        case _:\n            raise ValueError(f\"непонятное правило: {rule}\")\n\nprint(test([\"more\", \"sum\", 1000], {\"sum\": 999}))        # False\n```\n\n**Когда лишний.** Почти всегда. Свой язык надо описывать, проверять и поддерживать. Сначала попробуйте настройки, готовый формат или регулярное выражение.\n\n## Iterator: обход без знания устройства\n**Проблема.** Данные лежат в дереве, на страницах API или в большом файле. Каждый, кому они нужны, вынужден знать, как туда ходить.\n\n**Итератор** отдаёт элементы по одному и прячет устройство хранилища. В Python этот паттерн встроен в язык: цикл `for`, методы `__iter__` и `__next__`, генераторы. Обычно достаточно `yield`:\n```python\nclass Menu:\n    def __init__(self, title, *children):\n        self.title, self.children = title, children\n\n    def __iter__(self):\n        yield self.title\n        for child in self.children:\n            yield from child                # обход вложенного меню\n\nmenu = Menu(\"главная\", Menu(\"товары\", Menu(\"чай\")), Menu(\"о нас\"))\nprint(list(menu))                   # ['главная', 'товары', 'чай', 'о нас']\n```\nГенератор **ленив**: он не готовит всё сразу. Поэтому постраничная загрузка останавливается, как только данных хватило:\n```python\ndef pages(load):\n    number = 1\n    while part := load(number):\n        yield from part\n        number += 1\n\ndef load(number):                           # вместо запроса к API\n    print(\"загружаю страницу\", number)\n    return {1: [10, 20], 2: [30, 40]}.get(number, [])\n\nfor value in pages(load):\n    print(value)\n    if value == 20:\n        break\n# загружаю страницу 1\n# 10\n# 20\n```\nПомните: генератор проходят **один раз**. Объект с методом `__iter__`, как `Menu`, можно обходить сколько угодно, потому что каждый раз создаётся новый генератор.\n\n**Когда лишний.** Отдельный класс с `__next__` нужен редко, генератор короче. Если данных мало, просто верните список.\n\n## Mediator: посредник вместо паутины\n**Проблема.** В окне есть галочка «доставка», поле адреса и кнопка. Галочка включает поле, поле включает кнопку, кнопка снимает галочку. Каждый элемент знает остальных. Для десяти элементов это до 45 пар связей, и ни один нельзя взять в другое окно.\n\n**Посредник** забирает связи себе. Участники сообщают о событии только ему, а он решает, что делать другим:\n```python\nclass Box:\n    def __init__(self, name, form):\n        self.name, self.form, self.value, self.enabled = name, form, \"\", True\n\n    def set(self, value):\n        self.value = value\n        self.form.changed(self)             # только сообщаем\n\nclass OrderForm:                            # посредник: все правила здесь\n    def __init__(self):\n        self.delivery = Box(\"доставка\", self)\n        self.address = Box(\"адрес\", self)\n        self.address.enabled = False\n\n    def changed(self, box):\n        if box is self.delivery:\n            self.address.enabled = box.value == \"да\"\n\nform = OrderForm()\nform.delivery.set(\"да\")\nprint(form.address.enabled)                 # True\n```\nПравила видны в одном месте, а `Box` подходит для любой формы. Так же устроен чат: люди пишут в комнату, а не друг другу лично.\n\n**Чем отличается от фасада.** Фасад упрощает вход **снаружи**, подсистема о нём не знает. Посредник управляет общением **внутри**, и участники к нему обращаются.\n\n**Когда лишний.** Если связей две-три. Опасность — посредник, который вырос в огромный класс и знает всё обо всех. Тогда его делят по темам.\n\n## Memento: снимок состояния\n**Проблема.** Игру нужно сохранить и вернуть. Если код сохранения сам читает поля героя, он зависит от внутреннего устройства. Добавили поле — забыли сохранить.\n\n**Хранитель** (Memento) — непрозрачный снимок. Его создаёт и читает **только сам объект**, а остальные лишь хранят:\n```python\nimport copy\n\nclass Hero:\n    def __init__(self):\n        self.health, self.items = 100, []\n\n    def save(self):\n        return copy.deepcopy(self.__dict__)         # снимок\n\n    def restore(self, snapshot):\n        self.__dict__ = copy.deepcopy(snapshot)\n\nhero = Hero()\nhero.items.append(\"меч\")\nsaved = hero.save()\nhero.health = 0\nhero.items.clear()\nhero.restore(saved)\nprint(hero.health, hero.items)              # 100 ['меч']\n```\nКопия нужна **глубокая** в обе стороны. Без неё `items.clear()` очистил бы список и внутри снимка.\n\n**Команда или хранитель?** Команда запоминает, как отменить **одно действие**: памяти мало, но для каждого действия пишут обратное. Хранитель запоминает **всё состояние**: просто и надёжно, но большой документ с тысячей снимков займёт много памяти. Поэтому число снимков ограничивают, например через `deque(maxlen=50)`.\n\n**Когда лишний.** Если объект неизменяемый. Тогда прежний объект сам служит снимком: просто сохраните на него ссылку.\n\n## Типичные ошибки\n- Звено цепочки забыло передать запрос дальше, и он исчез.\n- После новой команды не очищен список для «вернуть»: возвращается то, чего уже не должно быть.\n- Отмена, которая не помнит прежнее значение, а угадывает его.\n- `eval` для пользовательских правил вместо своего вычислителя.\n- Повторный обход уже пройденного генератора: цикл молча не выполнится ни разу.\n- Снимок хранит ссылку на изменяемый список, а не копию.\n\n## Итоги\n- Цепочка передаёт запрос по звеньям, в Python это чаще всего список функций.\n- Команда — действие-объект: его можно отменить, повторить, отложить.\n- Интерпретатор вычисляет выражение-дерево и безопаснее `eval`.\n- Итератор уже встроен в Python: используйте `yield`.\n- Посредник собирает связи участников в одном месте.\n- Хранитель — глубокая копия состояния, которую читает только сам объект.",
  "tasks": [
   {
    "q": "Напишите цепочку поддержки. Обращение получает первый сотрудник. Если его уровень не меньше сложности обращения и он сегодня ещё может принять обращение, он отвечает. Иначе обращение идёт к следующему.\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 10). Далее k строк: имя, уровень и сколько обращений сотрудник может принять — целые числа от 0 до 100. Порядок строк — порядок цепочки.\nЗатем целое число n (от 1 до 100) и n строк со сложностью обращения — целые числа от 0 до 100.\n\nВыходные данные:\nДля каждого обращения — имя сотрудника и через пробел, сколько звеньев прошло обращение, включая ответившего. Если не ответил никто — «без ответа».",
    "lang": "python",
    "starter": "",
    "solution": "class Agent:\n    def __init__(self, name, level, free):\n        self.name, self.level, self.free = name, level, free\n        self.next = None\n\n    def handle(self, difficulty, step=1):\n        if self.level >= difficulty and self.free > 0:\n            self.free -= 1\n            return f\"{self.name} {step}\"\n        if self.next is None:\n            return \"без ответа\"\n        return self.next.handle(difficulty, step + 1)\n\nagents = []\nfor _ in range(int(input())):\n    name, level, free = input().split()\n    agents.append(Agent(name, int(level), int(free)))\nfor left, right in zip(agents, agents[1:]):\n    left.next = right\nfor _ in range(int(input())):\n    print(agents[0].handle(int(input())))",
    "method": "Это классический вид цепочки: каждое звено хранит ссылку на следующее и ничего не знает об остальных. Тот же результат даст цикл по списку сотрудников, и в Python он обычно удобнее. Не забудьте случай, когда обращение никто не взял.",
    "tests": [
     {
      "input": "3\nАня 1 2\nОлег 5 1\nИра 9 5\n5\n1\n3\n3\n1\n1",
      "expected": "Аня 1\nОлег 2\nИра 3\nАня 1\nИра 3"
     },
     {
      "input": "1\nБот 2 10\n2\n2\n3",
      "expected": "Бот 1\nбез ответа"
     },
     {
      "input": "2\nА 5 0\nБ 5 1\n2\n0\n0",
      "expected": "Б 2\nбез ответа"
     }
    ]
   },
   {
    "q": "Напишите текстовый редактор с отменой и возвратом на командах. Каждая команда — объект с методами do и undo.\n\nКоманды: add текст — дописать текст в конец; del число — удалить столько последних символов (если их меньше, удаляются все); undo — отменить последнее действие; redo — вернуть отменённое. Новое действие add или del очищает список возврата. Если отменять или возвращать нечего, ничего не происходит.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд. Текст — одно слово, число целое от 0 до 1000.\n\nВыходные данные:\nПосле каждой команды — текущий текст в квадратных скобках, например [кот].",
    "lang": "python",
    "starter": "",
    "solution": "class Document:\n    def __init__(self):\n        self.text = \"\"\n\nclass Add:\n    def __init__(self, doc, text):\n        self.doc, self.text = doc, text\n\n    def do(self):\n        self.doc.text += self.text\n\n    def undo(self):\n        self.doc.text = self.doc.text[:len(self.doc.text) - len(self.text)]\n\nclass Delete:\n    def __init__(self, doc, count):\n        self.doc, self.count = doc, int(count)\n        self.removed = \"\"\n\n    def do(self):\n        keep = max(0, len(self.doc.text) - self.count)\n        self.removed = self.doc.text[keep:]\n        self.doc.text = self.doc.text[:keep]\n\n    def undo(self):\n        self.doc.text += self.removed\n\ndoc = Document()\ndone, undone = [], []\nCOMMANDS = {\"add\": Add, \"del\": Delete}\nfor _ in range(int(input())):\n    name, *args = input().split()\n    if name in COMMANDS:\n        command = COMMANDS[name](doc, *args)\n        command.do()\n        done.append(command)\n        undone.clear()\n    elif name == \"undo\" and done:\n        command = done.pop()\n        command.undo()\n        undone.append(command)\n    elif name == \"redo\" and undone:\n        command = undone.pop()\n        command.do()\n        done.append(command)\n    print(f\"[{doc.text}]\")",
    "method": "Команда удаления запоминает удалённый кусок, иначе отменить её нельзя. Срез text[:-count] здесь опасен: при count равном 0 он вернёт пустую строку, поэтому границу считаем явно. Два стека, done и undone, — стандартное устройство отмены и возврата.",
    "tests": [
     {
      "input": "7\nadd кот\nadd ик\nundo\nredo\ndel 3\nundo\nundo",
      "expected": "[кот]\n[котик]\n[кот]\n[котик]\n[ко]\n[котик]\n[кот]"
     },
     {
      "input": "6\nadd ab\ndel 0\nundo\nundo\nadd x\nredo",
      "expected": "[ab]\n[ab]\n[ab]\n[]\n[x]\n[x]"
     },
     {
      "input": "4\nundo\nadd я\ndel 50\nundo",
      "expected": "[]\n[я]\n[]\n[я]"
     }
    ]
   },
   {
    "q": "Вычислите выражения маленького языка правил. Правило записано в обратном порядке: сначала данные, потом действие. Каждое слово либо кладёт значение на стек, либо снимает два верхних значения и кладёт результат.\n\nСлова: целое число — положить число; имя поля — положить его значение; gt — True, если первое из двух значений больше второго (первое положено раньше); eq — равны ли они; and, or — логические действия; not — снять одно значение и положить обратное.\nФункцию eval использовать нельзя.\n\nВходные данные:\nВ первой строке — целое число k (от 0 до 20). Далее k строк: имя поля и целое значение. Имена полей не совпадают со словами языка.\nЗатем целое число n (от 1 до 50) и n правил, слова разделены пробелами.\n\nВыходные данные:\nДля каждого правила — «да» или «нет». Если слов для действия не хватило, имя неизвестно или в конце на стеке осталось не одно значение — «ошибка».",
    "lang": "python",
    "starter": "",
    "solution": "TWO = {\n    \"gt\": lambda a, b: a > b,\n    \"eq\": lambda a, b: a == b,\n    \"and\": lambda a, b: a and b,\n    \"or\": lambda a, b: a or b,\n}\n\ndef evaluate(rule, fields):\n    stack = []\n    for word in rule.split():\n        if word in TWO:\n            right, left = stack.pop(), stack.pop()\n            stack.append(TWO[word](left, right))\n        elif word == \"not\":\n            stack.append(not stack.pop())\n        elif word.lstrip(\"-\").isdigit():\n            stack.append(int(word))\n        else:\n            stack.append(fields[word])\n    (result,) = stack\n    return result\n\nfields = {}\nfor _ in range(int(input())):\n    name, value = input().split()\n    fields[name] = int(value)\nfor _ in range(int(input())):\n    try:\n        print(\"да\" if evaluate(input(), fields) else \"нет\")\n    except (IndexError, KeyError, ValueError):\n        print(\"ошибка\")",
    "method": "Обратная запись не требует скобок и дерева: его роль играет стек. Верхнее значение снимается первым, поэтому это правый операнд. Запись (result,) = stack проверяет, что остался ровно один элемент, иначе будет ValueError. Слова выбираются из словаря, и никакой чужой код выполниться не может.",
    "tests": [
     {
      "input": "2\nsum 1500\nage 17\n3\nsum 1000 gt\nsum 1000 gt age 18 gt and\nage 18 gt not",
      "expected": "да\nнет\nда"
     },
     {
      "input": "1\nx 5\n4\nx 5 eq\nx gt\ny 1 gt\nx 5",
      "expected": "да\nошибка\nошибка\nошибка"
     },
     {
      "input": "0\n2\n1 2 gt 3 2 gt or\n-5 -6 gt",
      "expected": "да\nда"
     }
    ]
   },
   {
    "q": "Напишите ленивый обход данных, которые приходят страницами. Функция load(number) печатает сообщение о загрузке и возвращает список чисел страницы. Генератор должен загружать следующую страницу, только когда она действительно нужна. Пустая страница означает конец данных.\n\nНужно вывести первые k чисел, которые больше порога.\n\nВходные данные:\nВ первой строке — целые числа k (от 1 до 100) и порог.\nВо второй — целое число p (от 0 до 20) — количество страниц. Далее p непустых строк с целыми числами через пробел. Страницы нумеруются с 1, после последней load возвращает пустой список.\n\nВыходные данные:\nСтроки «загрузка номер» и найденные числа вперемешку — в том порядке, в котором это происходит. Каждое число — на своей строке. Как только найдено k чисел, программа заканчивает работу.",
    "lang": "python",
    "starter": "",
    "solution": "from itertools import islice\n\ndef make_loader(pages):\n    def load(number):\n        print(\"загрузка\", number)\n        return pages[number - 1] if number <= len(pages) else []\n    return load\n\ndef items(load):\n    number = 1\n    while page := load(number):\n        yield from page\n        number += 1\n\nk, limit = map(int, input().split())\npages = [list(map(int, input().split())) for _ in range(int(input()))]\nfound = (value for value in items(make_loader(pages)) if value > limit)\nfor value in islice(found, k):\n    print(value)",
    "method": "Генератор items прячет страницы: снаружи виден просто поток чисел. Функция islice берёт из него не больше k значений и не просит лишнего, поэтому ненужные страницы не загружаются. Если собрать всё в список заранее, сообщения о загрузке напечатаются раньше чисел.",
    "tests": [
     {
      "input": "2 10\n3\n5 20\n30 40\n50",
      "expected": "загрузка 1\n20\nзагрузка 2\n30"
     },
     {
      "input": "5 0\n2\n1\n-1 2",
      "expected": "загрузка 1\n1\nзагрузка 2\n2\nзагрузка 3"
     },
     {
      "input": "1 0\n0",
      "expected": "загрузка 1"
     }
    ]
   },
   {
    "q": "Напишите чат с посредником. Участники не знают друг о друге, они обращаются только к комнате, а комната решает, кому доставить сообщение.\n\nКоманды: join имя — войти; leave имя — выйти; say имя текст — сообщение всем остальным; to имя получатель текст — личное сообщение; mute имя кого — перестать получать сообщения этого человека (и общие, и личные).\nЕсли отправитель или получатель не в комнате, сообщение никому не доставляется. При выходе настройки mute этого участника забываются. Команды join, leave и mute всегда верны.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд. Имена — одно слово, в тексте могут быть пробелы.\n\nВыходные данные:\nДля каждой доставки — строка «получатель < отправитель: текст». Общее сообщение доставляют в порядке входа в комнату. Если команда say или to не привела ни к одной доставке — строка «не доставлено».",
    "lang": "python",
    "starter": "",
    "solution": "class User:\n    def __init__(self, name, room):\n        self.name, self.room = name, room\n        self.muted = set()\n\n    def receive(self, sender, text):\n        print(f\"{self.name} < {sender}: {text}\")\n\nclass Room:\n    def __init__(self):\n        self.users = {}\n\n    def join(self, name):\n        self.users[name] = User(name, self)\n\n    def leave(self, name):\n        del self.users[name]\n\n    def mute(self, name, whom):\n        self.users[name].muted.add(whom)\n\n    def send(self, sender, names, text):\n        count = 0\n        if sender in self.users:\n            for name in names:\n                user = self.users.get(name)\n                if user and name != sender and sender not in user.muted:\n                    user.receive(sender, text)\n                    count += 1\n        if count == 0:\n            print(\"не доставлено\")\n\nroom = Room()\nfor _ in range(int(input())):\n    command, rest = input().split(\" \", 1)\n    if command == \"say\":\n        sender, text = rest.split(\" \", 1)\n        room.send(sender, list(room.users), text)\n    elif command == \"to\":\n        sender, name, text = rest.split(\" \", 2)\n        room.send(sender, [name], text)\n    elif command == \"mute\":\n        room.mute(*rest.split())\n    elif command == \"join\":\n        room.join(rest)\n    else:\n        room.leave(rest)",
    "method": "Все правила доставки лежат в одном методе send, и личное сообщение отличается от общего только списком получателей. Участник хранит лишь свои настройки. Словарь помнит порядок добавления, поэтому порядок входа хранить отдельно не нужно.",
    "tests": [
     {
      "input": "7\njoin Аня\njoin Олег\njoin Ира\nsay Аня всем привет\nmute Ира Аня\nsay Аня кто тут\nto Аня Ира ау",
      "expected": "Олег < Аня: всем привет\nИра < Аня: всем привет\nОлег < Аня: кто тут\nне доставлено"
     },
     {
      "input": "6\njoin a\nsay a один\nto b a я снаружи\njoin b\nto b a теперь внутри\nsay a ок",
      "expected": "не доставлено\nне доставлено\na < b: теперь внутри\nb < a: ок"
     },
     {
      "input": "7\njoin a\njoin b\nmute b a\nleave b\njoin b\nsay a x y\nto a c z",
      "expected": "b < a: x y\nне доставлено"
     }
    ]
   },
   {
    "q": "Определите паттерн по описанию. Варианты: chain, command, interpreter, iterator, mediator, memento.\n\nА: middleware по очереди получает запрос и либо отвечает, либо передаёт его дальше.\nБ: диспетчер аэропорта принимает сообщения самолётов и сам раздаёт указания, самолёты друг с другом не говорят.\nВ: программа хранит копии состояния документа и возвращает нужную, не заглядывая внутрь.\nГ: каждое действие пользователя — объект с методами выполнения и отмены.\nД: функция с yield отдаёт строки огромного файла по одной.\n\nЧто нужно написать:\nПять строк — название паттерна для каждого описания в порядке А, Б, В, Г, Д. Можно по-английски или по-русски.",
    "lang": "text",
    "starter": "А\nБ\nВ\nГ\nД",
    "solution": "chain\nmediator\nmemento\ncommand\niterator",
    "method": "Передать дальше по очереди — цепочка. Общение через центр — посредник. Непрозрачный снимок — хранитель. Действие с отменой, оформленное объектом, — команда. Элементы по одному без знания устройства — итератор.",
    "tests": [
     {
      "check": "lines.length === 5 && /(chain|chain of responsibility|цепочка|цепочка обязанностей)$/i.test(lines[0].trim()) && /(mediator|посредник)$/i.test(lines[1].trim())",
      "label": "А и Б определены верно"
     },
     {
      "check": "lines.length === 5 && /(memento|хранитель|снимок)$/i.test(lines[2].trim()) && /(command|команда)$/i.test(lines[3].trim())",
      "label": "В и Г определены верно"
     },
     {
      "check": "lines.length === 5 && /(iterator|итератор)$/i.test(lines[4].trim())",
      "label": "Д определено верно"
     }
    ]
   },
   {
    "q": "Добавьте в игру сохранения по паттерну Memento. Класс Game сам создаёт и восстанавливает снимок, а хранилище помнит не больше трёх последних сохранений: при четвёртом самое старое забывается.\n\nКоманды: take предмет — взять предмет; hit число — потерять здоровье (ниже нуля оно не опускается); save — сохранить; load — вернуться к последнему сохранению и убрать его из хранилища.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд. Вначале здоровье 100, предметов нет, сохранений нет.\n\nВыходные данные:\nПосле каждой команды load — строка «здоровье: предметы через запятую» без пробелов после запятых, например 80: меч,лук. Если предметов нет, после двоеточия стоит пробел и знак «-». Если сохранений нет — «нет сохранений», состояние не меняется.\nВ последней строке — итоговое состояние в том же виде.",
    "lang": "python",
    "starter": "",
    "solution": "import copy\nfrom collections import deque\n\nclass Game:\n    def __init__(self):\n        self.health = 100\n        self.items = []\n\n    def save(self):\n        return copy.deepcopy(self.__dict__)\n\n    def restore(self, snapshot):\n        self.__dict__ = copy.deepcopy(snapshot)\n\n    def __str__(self):\n        return f\"{self.health}: {','.join(self.items) or '-'}\"\n\ngame = Game()\nsaves = deque(maxlen=3)\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"take\":\n        game.items.append(args[0])\n    elif command == \"hit\":\n        game.health = max(0, game.health - int(args[0]))\n    elif command == \"save\":\n        saves.append(game.save())\n    elif saves:\n        game.restore(saves.pop())\n        print(game)\n    else:\n        print(\"нет сохранений\")\nprint(game)",
    "method": "Хранилище не знает, из чего состоит игра: для него снимок — просто объект. Если в Game появится новое поле, сохранение менять не придётся. Очередь deque с maxlen сама выбрасывает самое старое. Без глубокой копии взятый после сохранения предмет попал бы и в снимок.",
    "tests": [
     {
      "input": "7\ntake меч\nsave\ntake лук\nhit 30\nload\nhit 200\nload",
      "expected": "100: меч\nнет сохранений\n0: меч"
     },
     {
      "input": "9\nsave\nhit 10\nsave\nhit 10\nsave\nhit 10\nsave\nload\nload",
      "expected": "70: -\n80: -\n80: -"
     },
     {
      "input": "1\ntake щит",
      "expected": "100: щит"
     }
    ]
   },
   {
    "q": "Напишите цепочку middleware с работой до и после. Звено «время» прибавляет свои миллисекунды до и после вызова следующего. Звено «кэш» отвечает само, если адрес уже встречался, и не вызывает следующих. Звено «доступ» отвечает само, если адрес начинается с «/admin».\n\nКаждое звено при входе печатает «> имя», а при выходе «< имя». Последней стоит страница: она печатает «страница адрес» и возвращает «200 адрес». Звено «доступ» при отказе возвращает «403». Звено «кэш» запоминает только ответы, начинающиеся с «200».\n\nВходные данные:\nВ первой строке — названия звеньев через пробел (от 1 до 3 разных: log, access, cache). Звено log только печатает вход и выход.\nВо второй — целое число n (от 1 до 20). Далее n строк с адресами.\n\nВыходные данные:\nДля каждого адреса — строки входов, выходов и страницы в порядке выполнения, затем строка «= ответ».",
    "lang": "python",
    "starter": "",
    "solution": "saved = {}\n\ndef log(path, next_step):\n    return next_step(path)\n\ndef access(path, next_step):\n    if path.startswith(\"/admin\"):\n        return \"403\"\n    return next_step(path)\n\ndef cache(path, next_step):\n    if path not in saved:\n        answer = next_step(path)\n        if not answer.startswith(\"200\"):\n            return answer\n        saved[path] = answer\n    return saved[path]\n\ndef page(path):\n    print(\"страница\", path)\n    return f\"200 {path}\"\n\ndef link(step, next_step):\n    def run(path):\n        print(\">\", step.__name__)\n        answer = step(path, next_step)\n        print(\"<\", step.__name__)\n        return answer\n    return run\n\nSTEPS = {\"log\": log, \"access\": access, \"cache\": cache}\napp = page\nfor name in reversed(input().split()):\n    app = link(STEPS[name], app)\nfor _ in range(int(input())):\n    print(\"=\", app(input()))",
    "method": "Цепочку собирают с конца: последнее звено получает страницу, предыдущее — его, и так далее. Функция link создаёт новое замыкание для каждого звена, поэтому ошибки с общей переменной цикла нет. Вход и выход печатаются даже тогда, когда звено ответило само, но следующие звенья уже не запускаются.",
    "tests": [
     {
      "input": "log cache\n2\n/a\n/a",
      "expected": "> log\n> cache\nстраница /a\n< cache\n< log\n= 200 /a\n> log\n> cache\n< cache\n< log\n= 200 /a"
     },
     {
      "input": "cache access\n2\n/admin\n/admin",
      "expected": "> cache\n> access\n< access\n< cache\n= 403\n> cache\n> access\n< access\n< cache\n= 403"
     },
     {
      "input": "access\n1\n/b",
      "expected": "> access\nстраница /b\n< access\n= 200 /b"
     }
    ]
   },
   {
    "q": "Замените опасный eval безопасным вычислителем. Правило хранится вложенным списком, например [\"and\", [\"more\", \"sum\", 1000], [\"is\", \"city\", \"Москва\"]].\n\nЧто нужно написать:\nФункцию test с параметрами rule и order на основе match rule. Три случая: [\"and\", left, right] — оба вложенных правила верны (рекурсивный вызов test для каждого); [\"more\", field, limit] — значение order[field] больше limit; [\"is\", field, value] — значение order[field] равно value.\nДля любого другого правила — исключение ValueError. Слово eval в ответе быть не должно.",
    "lang": "text",
    "starter": "def test(rule, order):\n    return eval(rule)",
    "solution": "def test(rule, order):\n    match rule:\n        case [\"and\", left, right]:\n            return test(left, order) and test(right, order)\n        case [\"more\", field, limit]:\n            return order[field] > limit\n        case [\"is\", field, value]:\n            return order[field] == value\n        case _:\n            raise ValueError(f\"непонятное правило: {rule}\")",
    "method": "Вычислитель умеет только то, что в нём написано, поэтому прислать в правиле вредоносный код невозможно. Ветка case _ обязательна: без неё неизвестное правило вернуло бы None, а это похоже на «нет», и ошибку никто бы не заметил.",
    "tests": [
     {
      "check": "!has(/\\beval\\b/) && has(/def test\\(\\s*rule\\b[^,]*,\\s*order\\b[^)]*\\)/) && has(/match\\s+\\(?rule\\)?\\s*:/) && has(/case\\s*[\\[(]\\s*[\"']and[\"']\\s*,\\s*left\\s*,\\s*right\\s*[\\])]\\s*:\\s*return\\s+\\(?(bool\\()?(test\\(\\s*left\\s*,\\s*order\\s*\\)\\s+and\\s+test\\(\\s*right\\s*,\\s*order\\s*\\)|test\\(\\s*right\\s*,\\s*order\\s*\\)\\s+and\\s+test\\(\\s*left\\s*,\\s*order\\s*\\))/)",
      "label": "Есть match и рекурсивный случай and, eval нет"
     },
     {
      "check": "has(/case\\s*[\\[(]\\s*[\"']more[\"']\\s*,\\s*field\\s*,\\s*limit\\s*[\\])]\\s*:\\s*return\\s+\\(?(order\\[\\s*field\\s*\\]\\s*>\\s*limit\\b|limit\\s*<\\s*order\\[\\s*field\\s*\\])/) && has(/case\\s*[\\[(]\\s*[\"']is[\"']\\s*,\\s*field\\s*,\\s*value\\s*[\\])]\\s*:\\s*return\\s+\\(?(order\\[\\s*field\\s*\\]\\s*==\\s*value\\b|value\\s*==\\s*order\\[\\s*field\\s*\\])/)",
      "label": "Случаи more и is сравнивают поле заказа"
     },
     {
      "check": "has(/raise\\s+ValueError\\b/)",
      "label": "Неизвестное правило вызывает ValueError"
     }
    ]
   },
   {
    "q": "Напишите редактор таблицы с командами, макросами и отменой. Макрос — это команда, которая состоит из других команд (здесь встречаются паттерны Command и Composite). Макрос отменяется целиком, одной командой undo.\n\nКоманды: set ячейка число — записать значение; clear ячейка — удалить ячейку; begin — начать запись макроса; end — закончить макрос. Команды внутри begin и end выполняются сразу, но в историю попадают вместе. undo — отменить последнюю запись истории. Вложенных макросов нет, undo внутри макроса не бывает. Пустой макрос в историю не попадает.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд. Вначале таблица пустая, числа целые.\n\nВыходные данные:\nПосле каждой команды undo — таблица: пары «ячейка=число» через пробел по алфавиту ячеек или слово «пусто». Если отменять нечего — «нечего отменять».\nВ последней строке — итоговая таблица в том же виде.",
    "lang": "python",
    "starter": "",
    "solution": "class SetCell:\n    def __init__(self, table, cell, value):\n        self.table, self.cell, self.value = table, cell, value\n\n    def do(self):\n        self.before = self.table.get(self.cell)\n        if self.value is None:\n            self.table.pop(self.cell, None)\n        else:\n            self.table[self.cell] = self.value\n\n    def undo(self):\n        if self.before is None:\n            self.table.pop(self.cell, None)\n        else:\n            self.table[self.cell] = self.before\n\nclass Macro:\n    def __init__(self):\n        self.commands = []\n\n    def undo(self):\n        for command in reversed(self.commands):\n            command.undo()\n\ndef show(table):\n    return \" \".join(f\"{cell}={table[cell]}\" for cell in sorted(table)) or \"пусто\"\n\ntable, history, macro = {}, [], None\nfor _ in range(int(input())):\n    name, *args = input().split()\n    if name == \"begin\":\n        macro = Macro()\n    elif name == \"end\":\n        if macro.commands:\n            history.append(macro)\n        macro = None\n    elif name == \"undo\":\n        if history:\n            history.pop().undo()\n            print(show(table))\n        else:\n            print(\"нечего отменять\")\n    else:\n        command = SetCell(table, args[0], int(args[1]) if name == \"set\" else None)\n        command.do()\n        (history if macro is None else macro.commands).append(command)\nprint(show(table))",
    "method": "История не различает команду и макрос: у обоих есть undo. Внутри макроса отменять нужно в обратном порядке. Если сначала вернуть первое действие, второе затем восстановит промежуточное значение, и результат будет неверным. Команда запоминает прежнее значение в момент выполнения, а не создания.",
    "tests": [
     {
      "input": "8\nset a 1\nbegin\nset a 2\nset a 3\nset b 9\nend\nundo\nundo",
      "expected": "a=1\nпусто\nпусто"
     },
     {
      "input": "5\nset b 5\nset a 0\nclear b\nundo\nset c -1",
      "expected": "a=0 b=5\na=0 b=5 c=-1"
     },
     {
      "input": "4\nbegin\nend\nundo\nclear x",
      "expected": "нечего отменять\nпусто"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что может сделать звено цепочки обязанностей?",
    "o": [
     "Только передать запрос дальше",
     "Ответить само или передать запрос дальше",
     "Только изменить порядок звеньев",
     "Удалить остальные звенья из программы"
    ],
    "a": 1,
    "e": "Звено само решает, его ли это запрос и нужно ли звать следующее."
   },
   {
    "q": "Чем команда-объект полезнее обычного вызова метода?",
    "o": [
     "Она всегда выполняется быстрее метода",
     "Она занимает меньше памяти, чем вызов",
     "Её можно хранить, отложить и отменить",
     "Она не может закончиться ошибкой"
    ],
    "a": 2,
    "e": "Вызов сразу исчезает, а объект попадает в историю, очередь или журнал."
   },
   {
    "q": "Что нужно сделать со списком «вернуть», когда пользователь выполнил новое действие?",
    "o": [
     "Перевернуть его",
     "Добавить в него новое действие",
     "Ничего не менять",
     "Очистить его"
    ],
    "a": 3,
    "e": "Отменённые действия относились к прежнему состоянию, возвращать их поверх нового нельзя."
   },
   {
    "q": "Почему правила пользователя не вычисляют через eval?",
    "o": [
     "Функция eval не умеет сравнивать числа",
     "В правиле можно прислать любой код Python",
     "Функция eval удалена из Python 3.12",
     "Результат eval нельзя сохранить в переменную"
    ],
    "a": 1,
    "e": "Свой вычислитель понимает только разрешённые слова."
   },
   {
    "q": "Как чаще всего пишут итератор в Python?",
    "o": [
     "Классом с методом get_next_item",
     "Списком индексов в отдельном файле",
     "Функцией или методом с yield",
     "Глобальной переменной с номером элемента"
    ],
    "a": 2,
    "e": "Генератор сам получает методы __iter__ и __next__."
   },
   {
    "q": "Что будет при втором обходе уже пройденного генератора?",
    "o": [
     "Элементы пойдут в обратном порядке",
     "Обход начнётся с первого элемента",
     "Цикл не выполнится ни разу",
     "Python выбросит исключение TypeError"
    ],
    "a": 2,
    "e": "Генератор проходят один раз, сигнала об ошибке при этом нет."
   },
   {
    "q": "Какую проблему решает посредник?",
    "o": [
     "Долгое создание сложного объекта",
     "Много прямых связей между участниками",
     "Слишком большое число потомков класса",
     "Чужой неудобный интерфейс библиотеки"
    ],
    "a": 1,
    "e": "Участники знают только посредника, а правила их общения лежат в нём."
   },
   {
    "q": "Кто читает содержимое снимка в паттерне Memento?",
    "o": [
     "Хранилище снимков при каждом сохранении",
     "Любой код, которому нужны поля объекта",
     "Только объект, который его создал",
     "Пользователь через файл с настройками"
    ],
    "a": 2,
    "e": "Остальные лишь хранят снимок, поэтому не зависят от устройства объекта."
   },
   {
    "q": "Почему снимок со списком внутри делают через deepcopy?",
    "o": [
     "Иначе список нельзя положить в словарь",
     "Иначе снимок займёт больше памяти",
     "Иначе у списка изменится порядок элементов",
     "Иначе изменение списка испортит и снимок"
    ],
    "a": 3,
    "e": "Поверхностная копия хранит ссылку на тот же список."
   },
   {
    "q": "Когда для кнопки достаточно функции вместо класса-команды?",
    "o": [
     "Когда действие нужно отменять",
     "Когда нужно только выполнить действие",
     "Когда действие сохраняют в журнал на диске",
     "Когда команда состоит из других команд"
    ],
    "a": 1,
    "e": "Функция — тоже объект, её можно передать и вызвать позже. Класс нужен для отмены и хранения данных."
   }
  ]
 },
 {
  "id": "ar-2-4",
  "body": "## Ещё пять способов распределить работу\nВ прошлом уроке объекты передавали друг другу запросы и команды. Остались пять поведенческих паттернов. Они отвечают на очень частые вопросы:\n- как сообщить о событии всем, кому интересно (**Observer**);\n- как менять поведение вместе с состоянием (**State**);\n- как подставить другой алгоритм (**Strategy**);\n- как сохранить общий порядок шагов, но изменить один шаг (**Template Method**);\n- как добавить операцию к набору классов, не меняя их (**Visitor**).\n\n## Observer: подписка на события\n**Проблема.** После оплаты заказа надо отправить письмо, начислить бонусы и обновить отчёт. Класс заказа вызывает всех сам:\n```text\ndef pay(self):\n    self.paid = True\n    self.mailer.send(...)\n    self.bonus.add(...)\n    self.report.update(...)\n```\nЗаказ зависит от трёх модулей, хотя они его не касаются. Каждое новое желание отдела рекламы меняет класс `Order`.\n\n**Наблюдатель** переворачивает связь. Издатель хранит список подписчиков и сообщает им о событии, не зная, кто они:\n```python\nclass Event:\n    def __init__(self):\n        self._subscribers = []\n\n    def subscribe(self, func):\n        self._subscribers.append(func)\n        return lambda: self._subscribers.remove(func)   # функция отписки\n\n    def emit(self, *args):\n        for func in list(self._subscribers):            # копия списка\n            func(*args)\n\nclass Order:\n    def __init__(self, number):\n        self.number, self.paid = number, Event()\n\n    def pay(self):\n        self.paid.emit(self.number)\n\norder = Order(7)\norder.paid.subscribe(lambda number: print(\"письмо о заказе\", number))\nstop_bonus = order.paid.subscribe(lambda number: print(\"бонус за\", number))\norder.pay()\n# письмо о заказе 7\n# бонус за 7\nstop_bonus()\norder.pay()                                 # письмо о заказе 7\n```\nВ книге у подписчика есть метод `update`, но в Python хватает функции.\n\nЧетыре важные детали:\n- **Копия списка** при обходе. Подписчик может отписаться прямо во время события. Если список меняется во время обхода, следующий подписчик будет пропущен.\n- **Ошибки.** Исключение одного подписчика остановит остальных. Решите, что правильно: остановиться или записать ошибку в журнал и продолжить.\n- **Отписка.** Издатель хранит ссылку на подписчика, поэтому забытая подписка не даёт удалить объект из памяти.\n- **Порядок.** Не стройте логику на том, кто подписался раньше. Если порядок важен, вызовите шаги явно.\n\nЧто передавать? Можно сами данные, а можно только сигнал «изменилось», после которого подписчик сам спросит нужное. Первое проще и надёжнее: данные соответствуют моменту события.\n\n**Когда лишний.** Если получатель один и всегда нужен, обычный вызов понятнее. С подписками труднее увидеть, что произойдёт после `pay()`.\n\n## State: поведение зависит от состояния\n**Проблема.** Заказ бывает новым, оплаченным, отправленным, отменённым. В каждом методе появляется проверка:\n```text\ndef cancel(self):\n    if self.state == \"new\": ...\n    elif self.state == \"paid\": вернуть деньги ...\n    elif self.state == \"sent\": ошибка ...\n```\nТакие `if` повторяются в `pay`, `ship`, `cancel`. Добавили состояние — ищите все места.\n\n**Состояние** — это отдельный класс на каждое состояние. Объект хранит текущее и передаёт ему вызовы:\n```python\nclass State:\n    def pay(self, order):\n        raise ValueError(f\"нельзя оплатить: {self.name}\")\n\n    def cancel(self, order):\n        raise ValueError(f\"нельзя отменить: {self.name}\")\n\nclass New(State):\n    name = \"новый\"\n\n    def pay(self, order):\n        order.state = Paid()                # переход\n\n    def cancel(self, order):\n        order.state = Cancelled()\n\nclass Paid(State):\n    name = \"оплачен\"\n\n    def cancel(self, order):\n        print(\"возвращаю деньги\")\n        order.state = Cancelled()\n\nclass Cancelled(State):\n    name = \"отменён\"\n\nclass Order:\n    def __init__(self):\n        self.state = New()\n\n    def pay(self):\n        self.state.pay(self)\n\n    def cancel(self):\n        self.state.cancel(self)\n\norder = Order()\norder.pay()\norder.cancel()                              # возвращаю деньги\ntry:\n    order.pay()\nexcept ValueError as error:\n    print(error)                            # нельзя оплатить: отменён\n```\nЗапрещённые действия описаны один раз в общем предке. Каждый класс рассказывает о своём состоянии целиком.\n\n### Таблица переходов\nЕсли состояния различаются только разрешёнными переходами, классы не нужны. Хватит словаря, где ключ — пара из состояния и события:\n```python\nMOVES = {\n    (\"новый\", \"оплатить\"): \"оплачен\",\n    (\"новый\", \"отменить\"): \"отменён\",\n    (\"оплачен\", \"отправить\"): \"отправлен\",\n}\n\ndef move(state, event):\n    if (state, event) not in MOVES:\n        raise ValueError(f\"{event}: нельзя из состояния «{state}»\")\n    return MOVES[state, event]\n\nprint(move(\"новый\", \"оплатить\"))            # оплачен\n```\nЭто называют **конечным автоматом**. Таблицу легко прочитать, проверить и даже нарисовать. Классы берите, когда в состояниях разный **код**, а не только разные стрелки.\n\n**Когда лишний.** Для двух состояний достаточно поля `is_open` и одного `if`.\n\n## Strategy: сменный алгоритм\n**Проблема.** Цена доставки считается по-разному: по весу, по расстоянию, бесплатно. Все формулы лежат в одной функции с длинным `if`, и каждую трудно проверить отдельно.\n\n**Стратегия** выносит каждый вариант отдельно и передаёт нужный параметром. В Python стратегия — это чаще всего **функция**:\n```python\ndef by_weight(order):\n    return 50 * order[\"kg\"]\n\ndef by_distance(order):\n    return 10 * order[\"km\"]\n\ndef checkout(order, delivery_price):        # стратегия — параметр\n    return order[\"sum\"] + delivery_price(order)\n\norder = {\"sum\": 1000, \"kg\": 3, \"km\": 7}\nprint(checkout(order, by_weight))           # 1150\nprint(checkout(order, by_distance))         # 1070\nprint(checkout(order, lambda order: 0))     # 1000\n```\nВы давно этим пользуетесь: параметр `key` у `sorted` — стратегия сравнения.\n\nЕсли стратегии нужны настройки, подойдёт замыкание или dataclass с методом `__call__`:\n```python\nfrom dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass FreeFrom:\n    limit: int\n    price: int\n\n    def __call__(self, order):\n        return 0 if order[\"sum\"] >= self.limit else self.price\n\nprint(FreeFrom(500, 90)({\"sum\": 499}), FreeFrom(500, 90)({\"sum\": 500}))    # 90 0\n```\nТакую стратегию видно в журнале: `print` покажет `FreeFrom(limit=500, price=90)`, а не «function».\n\n**State или Strategy?** Внешне они похожи: объект хранит другой объект. Стратегию выбирают **снаружи**, и стратегии не знают друг о друге. Состояния **сами** переключаются одно на другое.\n\n**Когда лишняя.** Если вариант один. Не готовьте место для алгоритмов, которых никто не просил.\n\n## Template Method: общий порядок, разные шаги\n**Проблема.** Отчёты в трёх форматах строятся одинаково: открыть, вывести строки, закрыть. Код скопирован трижды, и ошибку в порядке шагов исправили только в двух копиях.\n\n**Шаблонный метод** записывает порядок один раз в предке, а наследники заполняют отдельные шаги:\n```python\nfrom abc import ABC, abstractmethod\n\nclass Report(ABC):\n    def build(self, rows):                  # шаблонный метод\n        lines = [self.header()]\n        lines += [self.row(row) for row in rows]\n        return \"\\n\".join(lines + self.footer(rows))\n\n    def header(self):\n        return \"ОТЧЁТ\"\n\n    @abstractmethod\n    def row(self, row):\n        \"\"\"Обязательный шаг.\"\"\"\n\n    def footer(self, rows):                 # необязательный шаг (hook)\n        return []\n\nclass Plain(Report):\n    def row(self, row):\n        return f\"{row[0]}: {row[1]}\"\n\nclass Counted(Plain):\n    def footer(self, rows):\n        return [f\"строк: {len(rows)}\"]\n\nprint(Counted().build([(\"чай\", 90), (\"мёд\", 300)]))\n# ОТЧЁТ\n# чай: 90\n# мёд: 300\n# строк: 2\n```\nОбязательный шаг помечают `@abstractmethod`: без него объект не создать. Необязательный шаг имеет пустую или простую реализацию, его называют **hook** (крючок). Сам метод `build` наследники менять не должны.\n\nВы встречали этот паттерн в `unittest`: `setUp`, тест, `tearDown`. И в классах-представлениях Django: метод `get_queryset` — один из шагов готового порядка.\n\n**Template Method или Strategy?** Первый меняет шаги через **наследование**, вторая — через **передачу** функции. Передача гибче: можно менять шаги по отдельности и во время работы. Если шагов один-два, лучше написать `build(rows, format_row)`.\n\n**Когда лишний.** Если наследник один или если он отменяет половину шагов. Значит, общего порядка на самом деле нет.\n\n## Visitor: новая операция над готовыми классами\n**Проблема.** Есть дерево документа: заголовки, абзацы, картинки. Нужен вывод в HTML, потом подсчёт слов, потом проверка ссылок. Если добавлять метод в каждый класс, классы растут и узнают о вещах, которые их не касаются.\n\n**Посетитель** собирает одну операцию для всех классов в одном месте. В классическом варианте у каждого класса есть метод `accept`, который вызывает нужный метод посетителя:\n```python\nclass Title:\n    def __init__(self, text):\n        self.text = text\n\n    def accept(self, visitor):\n        return visitor.visit_title(self)\n\nclass Image:\n    def __init__(self, path):\n        self.path = path\n\n    def accept(self, visitor):\n        return visitor.visit_image(self)\n\nclass ToHtml:\n    def visit_title(self, node):\n        return f\"<h1>{node.text}</h1>\"\n\n    def visit_image(self, node):\n        return f'<img src=\"{node.path}\">'\n\nclass CountWords:\n    def visit_title(self, node):\n        return len(node.text.split())\n\n    def visit_image(self, node):\n        return 0\n\npage = [Title(\"Мой кот\"), Image(\"cat.png\")]\nprint([node.accept(ToHtml()) for node in page])\n# ['<h1>Мой кот</h1>', '<img src=\"cat.png\">']\nprint(sum(node.accept(CountWords()) for node in page))      # 2\n```\nНовая операция — новый класс, `Title` и `Image` не меняются. В настоящей программе текст перед вставкой в HTML ещё нужно экранировать функцией `html.escape`.\n\n### Вариант Python: singledispatch\nДекоратор `functools.singledispatch` выбирает функцию по типу **первого аргумента**. Метод `accept` не нужен, поэтому способ работает и с чужими классами:\n```python\nfrom functools import singledispatch\n\n@singledispatch\ndef describe(value):                        # для всех остальных типов\n    raise TypeError(f\"не умею: {type(value).__name__}\")\n\n@describe.register\ndef _(value: int):                          # тип берётся из аннотации\n    return f\"число {value}\"\n\n@describe.register\ndef _(value: list):\n    return \"список: \" + \", \".join(describe(item) for item in value)\n\nprint(describe([1, [2, 3]]))        # список: число 1, список: число 2, число 3\nprint(describe(True))               # число True\n```\nПоследняя строка не ошибка: `bool` — потомок `int`, а выбор учитывает наследование.\n\nПохожим образом работает `ast.NodeVisitor` из стандартной библиотеки, который обходит код Python. Он ищет метод по имени класса узла:\n```python\nimport ast\n\nclass Calls(ast.NodeVisitor):\n    def visit_Call(self, node):\n        print(\"вызов:\", ast.unparse(node.func))\n        self.generic_visit(node)            # пройти внутрь узла\n\nCalls().visit(ast.parse(\"print(len('кот'))\"))\n# вызов: print\n# вызов: len\n```\n\n**Когда лишний.** Если классы часто **добавляются**, посетитель неудобен: новый класс требует правки каждой операции. Тогда лучше обычный метод в классах. Посетитель хорош, когда набор классов постоянный, а операций всё больше.\n\n## Типичные ошибки\n- Издатель обходит сам список подписчиков, а не его копию.\n- Подписчик меняет издателя, тот снова сообщает о событии — и так бесконечно.\n- Состояние хранят строкой и сравнивают с ней в десяти местах.\n- Предок знает о наследнике и проверяет `isinstance(self, Counted)`.\n- Операция посетителя молча пропускает неизвестный класс вместо ошибки.\n- Класс с одним методом там, где хватило бы функции.\n\n## Итоги\n- Observer: издатель сообщает, подписчики решают сами.\n- State: поведение переключается вместе с состоянием, для простых случаев хватит таблицы переходов.\n- Strategy: алгоритм передают параметром, в Python это обычно функция.\n- Template Method: предок задаёт порядок, наследники — шаги.\n- Visitor: операция отдельно от классов, в Python помогает `singledispatch`.",
  "tasks": [
   {
    "q": "Напишите термометр-издатель. Подписчики получают новую температуру только тогда, когда она действительно изменилась. Подписка и отписка возможны в любой момент.\n\nКоманды: sub имя — подписать в конец списка; unsub имя — отписать; temp число — показание датчика. Все команды верны: повторных подписок нет, отписывают только подписанных.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд. Температура — целое число от −100 до 100. До первого показания температура неизвестна, поэтому первое показание всегда считается изменением.\n\nВыходные данные:\nДля каждого уведомления — строка «имя: было -> стало», где вместо неизвестной температуры стоит знак «?». Порядок — порядок подписки.\nВ последней строке — «уведомлений: » и их общее число.",
    "lang": "python",
    "starter": "",
    "solution": "class Thermometer:\n    def __init__(self):\n        self._value = None\n        self._subscribers = {}\n\n    def subscribe(self, name, func):\n        self._subscribers[name] = func\n\n    def unsubscribe(self, name):\n        del self._subscribers[name]\n\n    def set(self, value):\n        if value == self._value:\n            return\n        old, self._value = self._value, value\n        for func in list(self._subscribers.values()):\n            func(old, value)\n\nlog = []\n\ndef make_printer(name):\n    def notify(old, new):\n        log.append(name)\n        print(f\"{name}: {'?' if old is None else old} -> {new}\")\n    return notify\n\nsensor = Thermometer()\nfor _ in range(int(input())):\n    command, value = input().split()\n    if command == \"sub\":\n        sensor.subscribe(value, make_printer(value))\n    elif command == \"unsub\":\n        sensor.unsubscribe(value)\n    else:\n        sensor.set(int(value))\nprint(\"уведомлений:\", len(log))",
    "method": "Издатель не печатает сам, он вызывает переданные функции. Проверка «значение то же» избавляет подписчиков от лишней работы. Сравнивать old нужно именно с None: температура 0 — настоящее значение, хотя в условии if она ведёт себя как ложь.",
    "tests": [
     {
      "input": "6\nsub окно\ntemp 20\ntemp 20\nsub котёл\ntemp 0\ntemp 5",
      "expected": "окно: ? -> 20\nокно: 20 -> 0\nкотёл: 20 -> 0\nокно: 0 -> 5\nкотёл: 0 -> 5\nуведомлений: 5"
     },
     {
      "input": "4\ntemp 7\nsub a\nunsub a\ntemp 8",
      "expected": "уведомлений: 0"
     },
     {
      "input": "5\ntemp -1\nsub a\ntemp 3\nunsub a\ntemp 4",
      "expected": "a: -1 -> 3\nуведомлений: 1"
     }
    ]
   },
   {
    "q": "Напишите автомат для турникета с помощью таблицы переходов. Переходы заданы на входе.\n\nВходные данные:\nВ первой строке — начальное состояние.\nВо второй — целое число k (от 1 до 50). Далее k строк: состояние, событие, новое состояние. Это слова без пробелов, пары «состояние и событие» не повторяются.\nЗатем целое число n (от 1 до 50) и n строк с событиями.\n\nВыходные данные:\nДля каждого события — строка «было -> стало» или «нельзя: событие из состояния», если такого перехода нет (состояние не меняется).\nВ последней строке — через пробел по алфавиту все состояния из таблицы (в том числе начальное), из которых нет ни одного перехода, или знак «-», если таких нет.",
    "lang": "python",
    "starter": "",
    "solution": "state = input()\nmoves = {}\nstates = {state}\nfor _ in range(int(input())):\n    source, event, target = input().split()\n    moves[source, event] = target\n    states |= {source, target}\nfor _ in range(int(input())):\n    event = input()\n    if (state, event) in moves:\n        new = moves[state, event]\n        print(f\"{state} -> {new}\")\n        state = new\n    else:\n        print(f\"нельзя: {event} из {state}\")\nfinal = states - {source for source, _ in moves}\nprint(\" \".join(sorted(final)) or \"-\")",
    "method": "Вся логика лежит в словаре, и код не меняется при добавлении состояний. Раз таблица — данные, её можно проверить заранее. Здесь мы нашли конечные состояния. Так же ищут и недостижимые, то есть забытые.",
    "tests": [
     {
      "input": "закрыт\n4\nзакрыт монета открыт\nоткрыт проход закрыт\nзакрыт ключ сломан\nоткрыт монета открыт\n5\nпроход\nмонета\nмонета\nпроход\nключ",
      "expected": "нельзя: проход из закрыт\nзакрыт -> открыт\nоткрыт -> открыт\nоткрыт -> закрыт\nзакрыт -> сломан\nсломан"
     },
     {
      "input": "a\n2\na x b\nb x a\n2\nx\nx",
      "expected": "a -> b\nb -> a\n-"
     },
     {
      "input": "новый\n1\nстарый чинить новый\n1\nчинить",
      "expected": "нельзя: чинить из новый\nновый"
     }
    ]
   },
   {
    "q": "Замените длинный if в расчёте скидки стратегиями-функциями. Функция best получает список стратегий и сама выбирает самую выгодную для покупателя, не зная их формул.\n\nСтратегии (на входе они заданы строкой): percent p — скидка p процентов от суммы с отбрасыванием копеек вниз; fixed a — скидка a рублей, но не больше суммы; third — самый дешёвый товар бесплатно, если товаров не меньше трёх, иначе скидки нет.\n\nВходные данные:\nВ первой строке — цены товаров, целые числа через пробел (от 1 до 100 чисел).\nВо второй — целое число k (от 1 до 20). Далее k строк со стратегиями. Числа p — от 0 до 100, a — от 0 до 1000000.\n\nВыходные данные:\nДля каждой стратегии — строка «стратегия: скидка», где стратегия повторена так, как на входе.\nВ последней строке — «к оплате: » и сумма после самой большой скидки.",
    "lang": "python",
    "starter": "",
    "solution": "def percent(p):\n    return lambda prices: sum(prices) * p // 100\n\ndef fixed(amount):\n    return lambda prices: min(amount, sum(prices))\n\ndef third():\n    return lambda prices: min(prices) if len(prices) >= 3 else 0\n\nMAKERS = {\"percent\": percent, \"fixed\": fixed, \"third\": third}\n\ndef best(prices, strategies):\n    return max(strategy(prices) for strategy in strategies)\n\nprices = list(map(int, input().split()))\nstrategies = []\nfor _ in range(int(input())):\n    line = input()\n    name, *args = line.split()\n    strategy = MAKERS[name](*map(int, args))\n    strategies.append(strategy)\n    print(f\"{line}: {strategy(prices)}\")\nprint(\"к оплате:\", sum(prices) - best(prices, strategies))",
    "method": "Функции percent и fixed — это фабрики стратегий: они запоминают настройку в замыкании. Все готовые стратегии вызываются одинаково, поэтому best — одна строка. Новая акция — это новая функция и запись в словаре. Каждую формулу можно проверить отдельным тестом.",
    "tests": [
     {
      "input": "100 250 400\n3\npercent 10\nfixed 90\nthird",
      "expected": "percent 10: 75\nfixed 90: 90\nthird: 100\nк оплате: 650"
     },
     {
      "input": "50 50\n2\nthird\nfixed 500",
      "expected": "third: 0\nfixed 500: 100\nк оплате: 0"
     },
     {
      "input": "99\n1\npercent 50",
      "expected": "percent 50: 49\nк оплате: 50"
     }
    ]
   },
   {
    "q": "Напишите шаблонный метод для вывода таблицы. Класс Exporter готов: его метод export задаёт порядок шагов, менять его нельзя. Напишите три наследника: CsvExporter, MdExporter и TotalExporter.\n\ncsv: ячейки соединяются запятой, заголовок — такая же строка.\nmd: строка имеет вид «| a | b |», после заголовка идёт строка из трёх дефисов на каждый столбец, например «| --- | --- |».\ntotal: как csv, но в конце есть строка «итого,сумма» — сумма последнего столбца.\n\nВходные данные:\nВ первой строке — формат: csv, md или total. Во второй — названия столбцов через пробел (от 2 до 10). В третьей — целое число n (от 0 до 50). Далее n строк с ячейками через пробел; последний столбец — целые числа.\n\nВыходные данные:\nГотовая таблица.",
    "lang": "python",
    "starter": "class Exporter:\n    def export(self, columns, rows):\n        for line in self.head(columns):\n            print(line)\n        for row in rows:\n            print(self.line(row))\n        for line in self.tail(rows):\n            print(line)\n\n    def head(self, columns):\n        return [self.line(columns)]\n\n    def line(self, cells):\n        raise NotImplementedError\n\n    def tail(self, rows):\n        return []\n\n# напишите наследников",
    "solution": "class Exporter:\n    def export(self, columns, rows):\n        for line in self.head(columns):\n            print(line)\n        for row in rows:\n            print(self.line(row))\n        for line in self.tail(rows):\n            print(line)\n\n    def head(self, columns):\n        return [self.line(columns)]\n\n    def line(self, cells):\n        raise NotImplementedError\n\n    def tail(self, rows):\n        return []\n\nclass CsvExporter(Exporter):\n    def line(self, cells):\n        return \",\".join(cells)\n\nclass MdExporter(Exporter):\n    def head(self, columns):\n        return [self.line(columns), self.line([\"---\"] * len(columns))]\n\n    def line(self, cells):\n        return f\"| {' | '.join(cells)} |\"\n\nclass TotalExporter(CsvExporter):\n    def tail(self, rows):\n        return [f\"итого,{sum(int(row[-1]) for row in rows)}\"]\n\nEXPORTERS = {\"csv\": CsvExporter, \"md\": MdExporter, \"total\": TotalExporter}\nexporter = EXPORTERS[input()]()\ncolumns = input().split()\nrows = [input().split() for _ in range(int(input()))]\nexporter.export(columns, rows)",
    "method": "Обязательный шаг один — line. Шаги head и tail имеют поведение по умолчанию, и их меняют только те, кому нужно. Формат total наследует csv и добавляет одну строку. Порядок вывода записан в предке, поэтому перепутать его в наследнике нельзя.",
    "tests": [
     {
      "input": "md\nтовар цена\n2\nчай 90\nмёд 300",
      "expected": "| товар | цена |\n| --- | --- |\n| чай | 90 |\n| мёд | 300 |"
     },
     {
      "input": "total\na b c\n2\nx y 5\nz w -7",
      "expected": "a,b,c\nx,y,5\nz,w,-7\nитого,-2"
     },
     {
      "input": "csv\nимя возраст\n0",
      "expected": "имя,возраст"
     }
    ]
   },
   {
    "q": "Напишите операции над деревом выражения с помощью singledispatch. Классы узлов готовы, менять их нельзя. Нужны две функции: show — запись со скобками, calc — значение.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк — выражения в префиксной записи: знак действия стоит перед двумя своими частями, всё через пробел. Например, «+ 2 * 3 4» — это 2 + 3 · 4. Числа целые, могут быть отрицательными. Действия: + - *.\n\nВыходные данные:\nДля каждого выражения — строка «запись = значение». Каждое действие в записи окружено скобками: (2 + (3 * 4)) = 14. Одиночное число пишется без скобок.",
    "lang": "python",
    "starter": "class Number:\n    def __init__(self, value):\n        self.value = value\n\nclass Binary:\n    def __init__(self, sign, left, right):\n        self.sign, self.left, self.right = sign, left, right\n\ndef parse(words):\n    # words — итератор слов\n    word = next(words)\n    if word in \"+-*\":\n        return Binary(word, parse(words), parse(words))\n    return Number(int(word))\n\n# напишите show и calc",
    "solution": "from functools import singledispatch\n\nclass Number:\n    def __init__(self, value):\n        self.value = value\n\nclass Binary:\n    def __init__(self, sign, left, right):\n        self.sign, self.left, self.right = sign, left, right\n\ndef parse(words):\n    word = next(words)\n    if word in \"+-*\":\n        return Binary(word, parse(words), parse(words))\n    return Number(int(word))\n\n@singledispatch\ndef show(node):\n    raise TypeError(type(node).__name__)\n\n@show.register\ndef _(node: Number):\n    return str(node.value)\n\n@show.register\ndef _(node: Binary):\n    return f\"({show(node.left)} {node.sign} {show(node.right)})\"\n\n@singledispatch\ndef calc(node):\n    raise TypeError(type(node).__name__)\n\n@calc.register\ndef _(node: Number):\n    return node.value\n\n@calc.register\ndef _(node: Binary):\n    left, right = calc(node.left), calc(node.right)\n    if node.sign == \"+\":\n        return left + right\n    if node.sign == \"-\":\n        return left - right\n    return left * right\n\nfor _ in range(int(input())):\n    tree = parse(iter(input().split()))\n    print(show(tree), \"=\", calc(tree))",
    "method": "Каждая операция собрана в одном месте, а классы узлов о ней не знают. Добавить, например, подсчёт глубины можно третьей функцией. Имя _ у вариантов годится, потому что вызывают их только через show и calc. Аннотация типа здесь обязательна: по ней singledispatch выбирает вариант.",
    "tests": [
     {
      "input": "3\n+ 2 * 3 4\n- -5 1\n7",
      "expected": "(2 + (3 * 4)) = 14\n(-5 - 1) = -6\n7 = 7"
     },
     {
      "input": "1\n* - 10 4 + 1 1",
      "expected": "((10 - 4) * (1 + 1)) = 12"
     },
     {
      "input": "2\n- 1 - 2 3\n-9",
      "expected": "(1 - (2 - 3)) = 2\n-9 = -9"
     }
    ]
   },
   {
    "q": "Определите паттерн по описанию. Варианты: observer, state, strategy, template, visitor.\n\nА: функции сортировки передают параметр key, который решает, как сравнивать элементы.\nБ: плеер по кнопке «пуск» ведёт себя по-разному в зависимости от того, играет он, на паузе или остановлен, и сам переключается дальше.\nВ: класс проверки кода обходит дерево программы и имеет отдельный метод для каждого вида узла.\nГ: предок задаёт порядок «подключиться, скачать, разобрать, закрыть», наследник описывает только «разобрать».\nД: таблица сообщает об изменении ячейки всем графикам, которые на неё подписаны.\n\nЧто нужно написать:\nПять строк — название паттерна для каждого описания в порядке А, Б, В, Г, Д. Можно по-английски или по-русски.",
    "lang": "text",
    "starter": "А\nБ\nВ\nГ\nД",
    "solution": "strategy\nstate\nvisitor\ntemplate\nobserver",
    "method": "Алгоритм передают снаружи — стратегия. Поведение меняется вместе с внутренним состоянием — состояние. Отдельная операция с методом на каждый вид узла — посетитель. Общий порядок в предке — шаблонный метод. Подписка на изменения — наблюдатель.",
    "tests": [
     {
      "check": "lines.length === 5 && /(strategy|стратегия)$/i.test(lines[0].trim()) && /(state|состояние)$/i.test(lines[1].trim())",
      "label": "А и Б определены верно"
     },
     {
      "check": "lines.length === 5 && /(visitor|посетитель)$/i.test(lines[2].trim()) && /(template|template method|шаблонный метод|шаблон)$/i.test(lines[3].trim())",
      "label": "В и Г определены верно"
     },
     {
      "check": "lines.length === 5 && /(observer|наблюдатель)$/i.test(lines[4].trim())",
      "label": "Д определено верно"
     }
    ]
   },
   {
    "q": "Исправьте издателя событий. В нём две ошибки: он обходит сам список подписчиков, который может измениться во время обхода, а исключение одного подписчика не даёт остальным узнать о событии.\n\nЧто нужно написать:\nМетод emit(self, value), который обходит копию списка self.subscribers и вызывает каждого подписчика с аргументом value. Исключение Exception перехватывается отдельно для каждого вызова и записывается через logging.exception с любым сообщением. Импорт logging уже есть, остальной класс писать не нужно.",
    "lang": "text",
    "starter": "def emit(self, value):\n    for func in self.subscribers:\n        func(value)",
    "solution": "def emit(self, value):\n    for func in list(self.subscribers):\n        try:\n            func(value)\n        except Exception:\n            logging.exception(\"подписчик не справился\")",
    "method": "Копию можно сделать через list, срез [:], copy или tuple. Блок try стоит внутри цикла: если поставить его снаружи, первая же ошибка закончит обход. Функция logging.exception записывает и сообщение, и место ошибки, поэтому сбой не потеряется. Ловить всё подряд здесь уместно, потому что это граница между издателем и чужим кодом.",
    "tests": [
     {
      "check": "has(/for\\s+(\\w+)\\s+in\\s+(list\\(\\s*self\\.subscribers\\s*\\)|tuple\\(\\s*self\\.subscribers\\s*\\)|self\\.subscribers\\[\\s*:\\s*\\]|self\\.subscribers\\.copy\\(\\s*\\)|copy\\.copy\\(\\s*self\\.subscribers\\s*\\)|\\[\\s*\\*\\s*self\\.subscribers\\s*\\])\\s*:/)",
      "label": "Обходится копия списка"
     },
     {
      "check": "has(/for\\s+(\\w+)\\s+in\\s+[^\\n]+:[^\\n]*\\n(\\s*#[^\\n]*\\n)*\\s*try\\s*:[^\\n]*\\n\\s*\\1\\(\\s*value\\s*\\)[^\\n]*\\n\\s*except\\b/)",
      "label": "Вызов подписчика стоит в try внутри цикла"
     },
     {
      "check": "has(/except\\s+\\(?Exception\\)?(\\s+as\\s+\\w+)?\\s*:\\s*(#[^\\n]*)?\\s*(logging|logger|log)\\.exception\\(\\s*\\S/) && !has(/^\\s*(raise|break|return)\\b/m)",
      "label": "Ошибка попадает в журнал"
     }
    ]
   },
   {
    "q": "Напишите банкомат по паттерну State: поведение описано в классах состояний, а сам банкомат только передаёт им команды.\n\nСостояния: «ждёт карту», «ждёт код», «готов», «заблокирован».\nКоманды: card — вставить карту («ждёт карту» -> «ждёт код»); pin код — верный код переводит в «готов», а третий неверный подряд — в «заблокирован»; take сумма — выдать деньги в состоянии «готов»; eject — вернуть карту из состояний «ждёт код» и «готов» в «ждёт карту», счётчик ошибок при этом сбрасывается.\nОстальные сочетания запрещены. Заблокированный банкомат не принимает ничего.\n\nВходные данные:\nВ первой строке — верный код и остаток на счёте (целое число от 0 до 1000000).\nВо второй — целое число n (от 1 до 100). Далее n команд. Сумма — целое число от 1 до 1000000.\n\nВыходные данные:\nПосле каждой команды одна строка: для запрещённой — «нельзя: команда»; для неверного кода без блокировки — «неверный код, осталось k», где k — число попыток; для успешной выдачи — «выдано сумма, остаток r»; если денег мало — «мало денег»; во всех других случаях — новое состояние.",
    "lang": "python",
    "starter": "",
    "solution": "class State:\n    name = \"\"\n\n    def card(self, atm):\n        return \"нельзя: card\"\n\n    def pin(self, atm, code):\n        return \"нельзя: pin\"\n\n    def take(self, atm, amount):\n        return \"нельзя: take\"\n\n    def eject(self, atm):\n        return \"нельзя: eject\"\n\nclass Waiting(State):\n    name = \"ждёт карту\"\n\n    def card(self, atm):\n        return atm.switch(NeedPin())\n\nclass NeedPin(State):\n    name = \"ждёт код\"\n\n    def __init__(self):\n        self.tries = 3\n\n    def pin(self, atm, code):\n        if code == atm.code:\n            return atm.switch(Ready())\n        self.tries -= 1\n        if self.tries == 0:\n            return atm.switch(Blocked())\n        return f\"неверный код, осталось {self.tries}\"\n\n    def eject(self, atm):\n        return atm.switch(Waiting())\n\nclass Ready(State):\n    name = \"готов\"\n\n    def take(self, atm, amount):\n        if int(amount) > atm.balance:\n            return \"мало денег\"\n        atm.balance -= int(amount)\n        return f\"выдано {amount}, остаток {atm.balance}\"\n\n    def eject(self, atm):\n        return atm.switch(Waiting())\n\nclass Blocked(State):\n    name = \"заблокирован\"\n\nclass Atm:\n    def __init__(self, code, balance):\n        self.code, self.balance = code, balance\n        self.state = Waiting()\n\n    def switch(self, state):\n        self.state = state\n        return state.name\n\n    def run(self, command, *args):\n        return getattr(self.state, command)(self, *args)\n\ncode, balance = input().split()\natm = Atm(code, int(balance))\nfor _ in range(int(input())):\n    print(atm.run(*input().split()))",
    "method": "Счётчик попыток живёт внутри состояния NeedPin. При каждом входе в него создаётся новый объект, поэтому сбрасывать счётчик вручную не нужно. Общий предок запрещает всё, а наследники разрешают только своё. В настоящей программе getattr с текстом пользователя опасен: сначала нужно проверить, что команда входит в список разрешённых.",
    "tests": [
     {
      "input": "1234 500\n7\ntake 100\ncard\npin 1111\npin 1234\ntake 200\ntake 400\neject",
      "expected": "нельзя: take\nждёт код\nневерный код, осталось 2\nготов\nвыдано 200, остаток 300\nмало денег\nждёт карту"
     },
     {
      "input": "0000 10\n7\ncard\npin 1\npin 2\npin 3\neject\ncard\npin 0000",
      "expected": "ждёт код\nневерный код, осталось 2\nневерный код, осталось 1\nзаблокирован\nнельзя: eject\nнельзя: card\nнельзя: pin"
     },
     {
      "input": "7 7\n7\ncard\npin 1\neject\ncard\npin 2\npin 7\ntake 7",
      "expected": "ждёт код\nневерный код, осталось 2\nждёт карту\nждёт код\nневерный код, осталось 2\nготов\nвыдано 7, остаток 0"
     }
    ]
   },
   {
    "q": "Напишите таблицу с формулами по паттерну Observer. Ячейка-формула равна сумме других ячеек и подписана на них. Когда меняется число, все зависящие формулы пересчитываются по цепочке.\n\nКоманды: num ячейка число — создать ячейку с числом или изменить её значение; sum ячейка a b ... — создать формулу из уже существующих разных ячеек (позже она не меняется).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд. Числа целые. Ячейка с числом не становится формулой, и наоборот.\n\nВыходные данные:\nДля каждой команды — одна строка со всеми изменениями, которые она вызвала: «ячейка=значение» через пробел. Сначала сама ячейка, затем формулы в порядке их создания. Каждая ячейка указывается не больше одного раза и с окончательным значением. Ячейки, у которых значение не изменилось, не выводят. Только что созданная ячейка всегда считается изменившейся. Если не изменилось ничего — «без изменений».",
    "lang": "python",
    "starter": "",
    "solution": "values = {}\nformulas = {}\n\ndef changes(cell, value):\n    result = []\n    if values.get(cell) != value:\n        values[cell] = value\n        result.append(cell)\n    touched = set(result)\n    for name, parts in formulas.items():\n        if touched & set(parts):\n            total = sum(values[part] for part in parts)\n            if total != values[name]:\n                values[name] = total\n                touched.add(name)\n                result.append(name)\n    return result\n\nfor _ in range(int(input())):\n    command, cell, *args = input().split()\n    if command == \"num\":\n        changed = changes(cell, int(args[0]))\n    else:\n        changed = changes(cell, sum(values[part] for part in args))\n        formulas[cell] = args\n    print(\" \".join(f\"{name}={values[name]}\" for name in changed) or \"без изменений\")",
    "method": "Если каждая ячейка сразу сообщает подписчикам, формула с двумя путями к одному числу пересчитается дважды и на мгновение покажет неверную сумму. Поэтому сначала отмечаем изменившиеся ячейки, а формулы проходим в порядке создания. Формула ссылается только на старые ячейки, значит, к её очереди все части уже верны. Если сумма не изменилась, дальше сообщать не о чем.",
    "tests": [
     {
      "input": "6\nnum a 1\nnum b 2\nsum c a b\nsum d c a\nnum a 5\nnum a 5",
      "expected": "a=1\nb=2\nc=3\nd=4\na=5 c=7 d=12\nбез изменений"
     },
     {
      "input": "4\nnum x 0\nsum y x\nnum z 3\nnum x 4",
      "expected": "x=0\ny=0\nz=3\nx=4 y=4"
     },
     {
      "input": "7\nnum a 1\nnum b 1\nsum s b\nsum t a s\nsum u t\nnum b -1\nnum a 3",
      "expected": "a=1\nb=1\ns=1\nt=2\nu=2\nb=-1 s=-1 t=0 u=0\na=3 t=2 u=2"
     }
    ]
   },
   {
    "q": "Соберите обработку платежей из нескольких паттернов. Способ расчёта комиссии — стратегия, порядок проведения платежа — шаблонный метод, отчёт и бонусы — наблюдатели.\n\nПорядок для всех платежей один: проверить сумму, посчитать комиссию, сообщить наблюдателям.\nВиды: card — сумма от 1 до 100000, комиссия 2% с отбрасыванием копеек вниз; cash — сумма от 1 до 5000, комиссии нет; crypto — сумма от 1000, комиссия 1%, но не меньше 50.\nНаблюдатели: отчёт складывает суммы и комиссии проведённых платежей; бонусы начисляют покупателю 1 балл за каждые полные 100 рублей суммы, но только за card и cash.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк: покупатель, вид платежа, сумма — целое число от 0 до 10000000.\n\nВыходные данные:\nДля каждого платежа — «ok комиссия» или «отказ».\nЗатем строка «отчёт: » с суммой всех проведённых платежей и суммой комиссий через пробел.\nЗатем покупатели, у которых больше нуля баллов: «имя баллы», по алфавиту имён. Если таких нет — строка «бонусов нет».",
    "lang": "python",
    "starter": "",
    "solution": "class Payment:\n    def __init__(self, low, high, fee, observers):\n        self.low, self.high, self.fee = low, high, fee\n        self.observers = observers\n\n    def process(self, buyer, kind, amount):\n        if amount < self.low or (self.high is not None and amount > self.high):\n            return \"отказ\"\n        fee = self.fee(amount)\n        for notify in self.observers:\n            notify(buyer, kind, amount, fee)\n        return f\"ok {fee}\"\n\nclass Report:\n    def __init__(self):\n        self.total = self.fees = 0\n\n    def __call__(self, buyer, kind, amount, fee):\n        self.total += amount\n        self.fees += fee\n\nclass Bonus:\n    def __init__(self):\n        self.points = {}\n\n    def __call__(self, buyer, kind, amount, fee):\n        if kind != \"crypto\":\n            self.points[buyer] = self.points.get(buyer, 0) + amount // 100\n\nreport, bonus = Report(), Bonus()\nobservers = [report, bonus]\npayments = {\n    \"card\": Payment(1, 100000, lambda amount: amount * 2 // 100, observers),\n    \"cash\": Payment(1, 5000, lambda amount: 0, observers),\n    \"crypto\": Payment(1000, None, lambda amount: max(50, amount // 100), observers),\n}\nfor _ in range(int(input())):\n    buyer, kind, amount = input().split()\n    print(payments[kind].process(buyer, kind, int(amount)))\nprint(\"отчёт:\", report.total, report.fees)\nwinners = [(name, points) for name, points in sorted(bonus.points.items()) if points > 0]\nfor name, points in winners:\n    print(name, points)\nif not winners:\n    print(\"бонусов нет\")",
    "method": "Порядок шагов записан один раз в process. Классические наследники здесь не понадобились: виды платежей отличаются границами и формулой, а их удобнее передать параметрами. Наблюдатели ничего не знают друг о друге, и третий, например письмо, добавляется в список без правки платежей.",
    "tests": [
     {
      "input": "5\nАня card 1250\nОлег crypto 3000\nАня cash 6000\nОлег cash 99\nАня cash 100",
      "expected": "ok 25\nok 50\nотказ\nok 0\nok 0\nотчёт: 4449 75\nАня 13"
     },
     {
      "input": "2\nИра crypto 999\nИра card 0",
      "expected": "отказ\nотказ\nотчёт: 0 0\nбонусов нет"
     },
     {
      "input": "3\nb card 100000\na cash 5000\nc crypto 20000",
      "expected": "ok 2000\nok 0\nok 200\nотчёт: 125000 2200\na 50\nb 1000"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что издатель знает о своих подписчиках?",
    "o": [
     "Только то, что их можно вызвать",
     "Имена их классов и порядок работы",
     "Содержимое всех их полей",
     "Базу данных, в которой они лежат"
    ],
    "a": 0,
    "e": "Поэтому новый подписчик не требует правки издателя."
   },
   {
    "q": "Зачем при рассылке события обходят копию списка подписчиков?",
    "o": [
     "Подписчик может отписаться во время обхода",
     "Копия списка обходится заметно быстрее",
     "Иначе подписчики не получат аргументы",
     "Иначе Python запретит вызов функций"
    ],
    "a": 0,
    "e": "Если список меняется во время обхода, следующий элемент пропускается."
   },
   {
    "q": "Чем опасна забытая подписка?",
    "o": [
     "Издатель перестаёт принимать данные",
     "Подписчик теряет свои методы",
     "Событие приходит раньше времени",
     "Издатель удерживает объект в памяти"
    ],
    "a": 3,
    "e": "Ссылка в списке подписчиков не даёт сборщику мусора удалить объект."
   },
   {
    "q": "Когда вместо классов состояний хватит таблицы переходов?",
    "o": [
     "Когда в каждом состоянии много своего кода",
     "Когда состояний больше десяти",
     "Когда состояния отличаются только переходами",
     "Когда объект нельзя хранить в переменной"
    ],
    "a": 2,
    "e": "Классы нужны, если в состояниях разный код, а не только разные стрелки."
   },
   {
    "q": "Чем State отличается от Strategy?",
    "o": [
     "Стратегии всегда пишут классами, а состояния функциями",
     "Состояния сами переключаются одно на другое",
     "Состояние можно выбрать только один раз",
     "Стратегия обязана хранить ссылку на все другие"
    ],
    "a": 1,
    "e": "Стратегию выбирают снаружи, и о других стратегиях она не знает."
   },
   {
    "q": "Что такое стратегия в sorted(words, key=len)?",
    "o": [
     "Функция len",
     "Список words",
     "Функция sorted",
     "Результат сортировки"
    ],
    "a": 0,
    "e": "Параметр key определяет, по чему сравнивать, а сам порядок действий сортировки не меняется."
   },
   {
    "q": "Что хранится в предке при Template Method?",
    "o": [
     "Порядок шагов алгоритма",
     "Список всех возможных наследников",
     "Данные последнего запуска программы",
     "Подписчики на каждое событие"
    ],
    "a": 0,
    "e": "Наследники меняют отдельные шаги, а порядок остаётся общим."
   },
   {
    "q": "Что такое hook в шаблонном методе?",
    "o": [
     "Необязательный шаг с готовым поведением",
     "Обязательный шаг с @abstractmethod",
     "Метод, который вызывает предка",
     "Исключение при неверном порядке шагов"
    ],
    "a": 0,
    "e": "Наследник может заменить такой шаг, а может оставить как есть."
   },
   {
    "q": "Когда Visitor удобен?",
    "o": [
     "Операция одна, а классы добавляются каждый день",
     "В программе ровно один класс с одним методом",
     "Нужно запретить создание второго объекта",
     "Классов постоянное число, а операций всё больше"
    ],
    "a": 3,
    "e": "Новая операция — одно новое место, а вот новый класс требует правки всех посетителей."
   },
   {
    "q": "По чему singledispatch выбирает вариант функции?",
    "o": [
     "По типу первого аргумента",
     "По числу переданных аргументов",
     "По имени переменной в вызове",
     "По значению последнего аргумента"
    ],
    "a": 0,
    "e": "Наследование учитывается: bool без своего варианта попадёт в вариант для int."
   }
  ]
 }
]);
