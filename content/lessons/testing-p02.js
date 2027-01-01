addLessons("testing", [
 {
  "id": "ts-2-2",
  "body": "## Что умеет unittest кроме сравнения\nМы умеем проверить, что функция вернула нужное значение. Но программа должна ещё и правильно отказывать: не принять отрицательный возраст, не снять лишние деньги. Кроме того, тестам часто нужна подготовка: создать файл, открыть базу, а потом всё убрать. В этом уроке разберём оба умения и научимся проверять много данных одним тестом.\n\n## assertRaises: ждём исключение\nФункция ниже обязана выбросить `ValueError`, если возраст неверный. Тест должен **проходить**, когда исключение появилось, и **падать**, когда его нет. Для этого есть `assertRaises`. Его пишут вместе с `with`:\n```python\nimport unittest\n\ndef check_age(age):\n    if age < 0:\n        raise ValueError(\"возраст не может быть отрицательным\")\n    return age\n\nclass AgeTest(unittest.TestCase):\n    def test_negative_age_is_rejected(self):\n        with self.assertRaises(ValueError):\n            check_age(-1)\n\n    def test_zero_is_accepted(self):\n        self.assertEqual(check_age(0), 0)\n\nunittest.main(argv=[\"tests\"], exit=False)     # Ran 2 tests, OK\n```\nАргумент `argv` заменяет ключи командной строки, а `exit=False` просит не завершать программу после тестов. Это удобно для коротких примеров.\n\nЕсли исключения не было, тест упадёт с сообщением:\n```python\nimport unittest\n\nt = unittest.TestCase()\ntry:\n    with t.assertRaises(ValueError):\n        int(\"5\")\nexcept AssertionError as error:\n    print(error)                 # ValueError not raised\n```\nА если вылетело **другое** исключение, `assertRaises` его не трогает. Оно пойдёт дальше, и тест получит отметку `E`.\n\n### Проверяем текст ошибки\nПеременная после `as` хранит пойманное исключение в атрибуте `exception`. Изучать его нужно **после** блока `with`:\n```python\nimport unittest\n\nt = unittest.TestCase()\nwith t.assertRaises(ValueError) as caught:\n    int(\"пять\")\nprint(type(caught.exception).__name__)            # ValueError\nt.assertIn(\"пять\", str(caught.exception))\n\nwith t.assertRaisesRegex(ValueError, \"invalid literal\"):\n    int(\"семь\")\nprint(\"ок\")                                       # ок\n```\nМетод `assertRaisesRegex` делает то же короче: второй аргумент — регулярное выражение, которое ищут в тексте ошибки.\n\n### Три ловушки assertRaises\n**Слишком широкий класс.** `assertRaises(Exception)` поймает и опечатку в имени метода, ведь `AttributeError` тоже наследник `Exception`. Тест будет зелёным, хотя нужный код не выполнялся. Указывайте точный класс.\n\n**Лишние строки внутри with.** Как только вылетает исключение, остальные строки блока пропускаются. Внутри оставляйте одно действие, подготовку пишите до `with`, проверки — после:\n```python\nimport unittest\n\nt = unittest.TestCase()\nwith t.assertRaises(ZeroDivisionError):\n    1 / 0\n    t.assertEqual(2 + 2, 5)      # сюда мы никогда не дойдём\nprint(\"ложная проверка не сработала\")     # ложная проверка не сработала\n```\n\n**Вызов вместо функции.** Есть короткая запись без `with`: `assertRaises(ValueError, int, \"пять\")`. Функцию и её аргументы передают отдельно. Если написать `assertRaises(ValueError, int(\"пять\"))`, ошибка случится раньше, чем начнётся проверка.\n\n## Числа: почти равно, больше, меньше\n### assertAlmostEqual\nКомпьютер хранит дробные числа приближённо, поэтому `0.1 + 0.2` даёт `0.30000000000000004`. Сравнивать такие числа нужно с допуском:\n```python\nimport unittest\n\nt = unittest.TestCase()\nprint(0.1 + 0.2 == 0.3)                    # False\nt.assertAlmostEqual(0.1 + 0.2, 0.3)        # проходит\nt.assertAlmostEqual(3.14, 3.15, places=1)  # проходит\nt.assertAlmostEqual(100, 103, delta=5)     # проходит: разница не больше 5\ntry:\n    t.assertAlmostEqual(100, 110, delta=5)\nexcept AssertionError as error:\n    print(error)                           # 100 != 110 within 5 delta (10 difference)\n```\nПо умолчанию метод округляет разницу до 7 знаков после запятой и требует, чтобы вышел ноль. Число знаков меняет `places`, а `delta` прямо задаёт наибольшую разницу. Указать сразу оба нельзя. Деньги лучше вообще не хранить в дробных числах: считайте в копейках или берите `Decimal`, и тогда подойдёт обычный `assertEqual`.\n\n### assertGreater и assertLess\nИногда точное значение неизвестно, но известны границы: случайное число, время работы, размер файла.\n- `assertGreater(a, b)` требует `a > b`;\n- `assertLess(a, b)` требует `a < b`;\n- `assertGreaterEqual` и `assertLessEqual` разрешают ещё и равенство.\n```python\nimport random\nimport unittest\n\nt = unittest.TestCase()\ndice = random.randint(1, 6)\nt.assertGreaterEqual(dice, 1)\nt.assertLessEqual(dice, 6)\ntry:\n    t.assertGreater(3, 5)\nexcept AssertionError as error:\n    print(error)                 # 3 not greater than 5\n```\nСообщение показывает оба числа, в отличие от `assertTrue(3 > 5)`.\n\n## Test Fixtures: подготовка и уборка\n**Фикстура** (test fixture) — это всё, что должно быть готово до теста, и порядок, в котором это потом убирают. Например: пустая корзина, временный файл, база с двумя пользователями. Если готовить это в начале каждого метода, код повторяется. У `TestCase` для подготовки есть особые методы.\n\n### setUp и tearDown\n`setUp` выполняется **перед каждым** тестом, `tearDown` — **после каждого**. Всё, что нужно тестам, кладут в `self`:\n```python\nimport sqlite3\nimport unittest\n\nclass UsersTest(unittest.TestCase):\n    def setUp(self):\n        self.db = sqlite3.connect(\":memory:\")       # новая пустая база в памяти\n        self.db.execute(\"CREATE TABLE users (name TEXT)\")\n        self.db.execute(\"INSERT INTO users VALUES ('Аня')\")\n\n    def tearDown(self):\n        self.db.close()\n\n    def count(self):\n        return self.db.execute(\"SELECT COUNT(*) FROM users\").fetchone()[0]\n\n    def test_insert_adds_row(self):\n        self.db.execute(\"INSERT INTO users VALUES ('Боря')\")\n        self.assertEqual(self.count(), 2)\n\n    def test_delete_removes_row(self):\n        self.db.execute(\"DELETE FROM users\")\n        self.assertEqual(self.count(), 0)\n\nunittest.main(argv=[\"tests\"], exit=False)           # Ran 2 tests, OK\n```\nОба теста начинают с одной строки в таблице, хотя каждый её меняет. Вспомогательный метод `count` тестом не считается: его имя не начинается с `test`.\n\nВажное правило: `tearDown` выполнится, **даже если тест упал**. Но если сломался сам `setUp`, ни тест, ни `tearDown` не запустятся. Для таких случаев есть `addCleanup`.\n\n### addCleanup\nМетод `addCleanup(функция, аргументы)` записывает действие уборки сразу после подготовки. Уборка выполнится в любом случае, даже если следующая строка `setUp` сломается. Действия идут в обратном порядке: что создали последним, убирают первым.\n```python\nimport os\nimport tempfile\nimport unittest\n\nclass FileTest(unittest.TestCase):\n    def setUp(self):\n        folder = tempfile.TemporaryDirectory()      # временная папка\n        self.addCleanup(folder.cleanup)             # удалить её после теста\n        self.path = os.path.join(folder.name, \"a.txt\")\n\n    def test_written_text_is_read_back(self):\n        with open(self.path, \"w\", encoding=\"utf-8\") as file:\n            file.write(\"привет\")\n        self.assertEqual(os.path.getsize(self.path), 12)   # 6 букв по 2 байта\n\nunittest.main(argv=[\"tests\"], exit=False)           # Ran 1 test, OK\n```\n\n### setUpClass и tearDownClass\nБывает подготовка дорогая: большой файл читается две секунды. Повторять её для каждого из пятидесяти тестов жалко. `setUpClass` выполняется **один раз** перед всеми тестами класса, `tearDownClass` — один раз после. Это методы класса: нужен декоратор `@classmethod`, а данные кладут в `cls`.\n```python\nimport unittest\n\nclass OrderTest(unittest.TestCase):\n    @classmethod\n    def setUpClass(cls):\n        print(\"setUpClass\")\n        cls.cities = (\"Минск\", \"Гомель\")\n\n    @classmethod\n    def tearDownClass(cls):\n        print(\"tearDownClass\")\n\n    def setUp(self):\n        print(\"  setUp\")\n\n    def tearDown(self):\n        print(\"  tearDown\")\n\n    def test_a(self):\n        print(\"    test_a\")\n        self.assertIn(\"Минск\", self.cities)\n\n    def test_b(self):\n        print(\"    test_b\")\n        self.assertEqual(len(self.cities), 2)\n\nunittest.main(argv=[\"tests\"], exit=False)\n# setUpClass\n#   setUp\n#     test_a\n#   tearDown\n#   setUp\n#     test_b\n#   tearDown\n# tearDownClass\n```\nЦена скорости — общие данные. Если один тест их изменит, другой это увидит. Поэтому в `setUpClass` кладут только то, что тесты **читают**, но не меняют. Здесь мы взяли кортеж: изменить его нельзя.\n\n> Правило простое: по умолчанию `setUp`. К `setUpClass` переходите, когда подготовка действительно долгая, а данные неизменны.\n\nЕсли сломается `setUpClass`, ни один тест класса не запустится, а в отчёте появится одна ошибка `E`.\n\n## subTest: много данных в одном тесте\nЧасто одну проверку нужно повторить для разных данных. Простой цикл останавливается на первой неудаче, и про остальные мы не узнаем. `subTest` решает это: каждый проход цикла становится отдельной частью теста.\n```python\nimport io\nimport unittest\n\ndef is_even(number):\n    return number in (2, 4, 6)        # испорченная функция\n\nclass EvenTest(unittest.TestCase):\n    def test_even_numbers(self):\n        for number in (0, 2, 4, 8):\n            with self.subTest(number=number):\n                self.assertTrue(is_even(number))\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(EvenTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(result.testsRun, len(result.failures))     # 1 2\nfor test, text in result.failures:\n    print(test.id().split(\".\")[-1])\n# test_even_numbers (number=0)\n# test_even_numbers (number=8)\n```\nТест один, а неудач две, и сразу видно, для каких данных. Всё, что передано в `subTest(...)`, печатается в скобках рядом с именем теста:\n```text\nFAIL: test_even_numbers (__main__.EvenTest.test_even_numbers) (number=0)\n```\nКогда данных два и больше, удобна таблица: список кортежей «вход, ответ».\n```python\nimport unittest\n\nCASES = [(\"\", 0), (\"чай\", 1), (\"чай и мёд\", 3)]\n\nclass WordsTest(unittest.TestCase):\n    def test_word_count(self):\n        for text, expected in CASES:\n            with self.subTest(text=text):\n                self.assertEqual(len(text.split()), expected)\n\nunittest.main(argv=[\"tests\"], exit=False)        # Ran 1 test, OK\n```\nПомните: `setUp` для частей `subTest` заново **не** вызывается. Если проход меняет данные, создавайте их внутри цикла.\n\n## Частые ошибки\n- **Ждать `Exception` вместо точного класса.** Тест пройдёт даже из-за опечатки.\n- **Забыть `@classmethod`** у `setUpClass`. Получится ошибка `TypeError`, и тесты не запустятся.\n- **Написать `setup` маленькими буквами.** Метод не вызовется, а тесты упадут с `AttributeError`.\n- **Делать всё в setUp.** Если половине тестов подготовка не нужна, разделите класс на два.\n- **Сравнивать дробные числа через assertEqual.** Берите `assertAlmostEqual`.\n\n## Итоги\n- `assertRaises` проходит, только если внутри `with` вылетело исключение указанного класса.\n- Дробные числа сравнивают через `assertAlmostEqual`, границы проверяют через `assertGreater` и `assertLess`.\n- `setUp` и `tearDown` работают вокруг каждого теста, `setUpClass` и `tearDownClass` — вокруг всего класса.\n- `tearDown` не выполнится, если упал `setUp`, а `addCleanup` выполнится.\n- `subTest` проверяет все данные таблицы и называет каждую неудачу отдельно.",
  "tasks": [
   {
    "q": "Напишите функцию parse_age(text), которая превращает строку в возраст. Если в строке не целое число или оно не от 0 до 120 включительно, функция выбрасывает ValueError. Все тесты из заготовки должны пройти, менять их нельзя.\n\nВходные данные:\nОдна строка — то, что ввёл пользователь.\n\nВыходные данные:\nПервая строка — «Тесты: OK» или «Тесты: есть неудачи». Вторая строка — возраст числом или «Неверный возраст».",
    "lang": "python",
    "starter": "import io\nimport unittest\n\ndef parse_age(text):\n    ...\n\nclass ParseAgeTest(unittest.TestCase):\n    def test_borders_are_accepted(self):\n        self.assertEqual(parse_age(\"0\"), 0)\n        self.assertEqual(parse_age(\"120\"), 120)\n\n    def test_wrong_values_are_rejected(self):\n        for text in (\"-1\", \"121\", \"десять\", \"\"):\n            with self.subTest(text=text):\n                with self.assertRaises(ValueError):\n                    parse_age(text)\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(ParseAgeTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(\"Тесты:\", \"OK\" if result.wasSuccessful() else \"есть неудачи\")\n# прочитайте строку и напечатайте возраст или «Неверный возраст»",
    "solution": "import io\nimport unittest\n\ndef parse_age(text):\n    age = int(text)\n    if not 0 <= age <= 120:\n        raise ValueError(\"возраст должен быть от 0 до 120\")\n    return age\n\nclass ParseAgeTest(unittest.TestCase):\n    def test_borders_are_accepted(self):\n        self.assertEqual(parse_age(\"0\"), 0)\n        self.assertEqual(parse_age(\"120\"), 120)\n\n    def test_wrong_values_are_rejected(self):\n        for text in (\"-1\", \"121\", \"десять\", \"\"):\n            with self.subTest(text=text):\n                with self.assertRaises(ValueError):\n                    parse_age(text)\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(ParseAgeTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(\"Тесты:\", \"OK\" if result.wasSuccessful() else \"есть неудачи\")\ntry:\n    print(parse_age(input()))\nexcept ValueError:\n    print(\"Неверный возраст\")",
    "method": "Функция int сама выбрасывает ValueError для «десять» и пустой строки, поэтому отдельная проверка не нужна. Остаётся проверить границы. Исключение ловим снаружи функции: она только сообщает о проблеме.",
    "tests": [
     {
      "input": "35",
      "expected": "Тесты: OK\n35"
     },
     {
      "input": "121",
      "expected": "Тесты: OK\nНеверный возраст"
     },
     {
      "input": "12.5",
      "expected": "Тесты: OK\nНеверный возраст"
     }
    ]
   },
   {
    "q": "В классе есть методы setUpClass, tearDownClass, setUp, tearDown и два теста: test_add и test_clear. Запишите, в каком порядке unittest вызовет методы, если всё проходит успешно.\n\nЧто нужно написать:\nИмена вызванных методов по порядку, по одному в строке. Если метод вызывается несколько раз, напишите его столько же раз.",
    "lang": "text",
    "starter": "",
    "solution": "setUpClass\nsetUp\ntest_add\ntearDown\nsetUp\ntest_clear\ntearDown\ntearDownClass",
    "method": "Методы уровня класса обрамляют всё, а setUp и tearDown — каждый тест по отдельности. Тесты идут по алфавиту: test_add раньше, чем test_clear.",
    "tests": [
     {
      "check": "lines[0] === \"setUpClass\" && lines[lines.length-1] === \"tearDownClass\" && lines.filter(l => /Class$/.test(l)).length === 2",
      "label": "Методы класса вызваны по одному разу, в начале и в конце"
     },
     {
      "check": "lines.filter(l => l === \"setUp\").length === 2 && lines.filter(l => l === \"tearDown\").length === 2",
      "label": "Подготовка и уборка стоят вокруг каждого теста"
     },
     {
      "check": "lines.join(\" \") === \"setUpClass setUp test_add tearDown setUp test_clear tearDown tearDownClass\"",
      "label": "Полный порядок верный"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько времени сэкономит перенос подготовки из setUp в setUpClass. Перенести можно, только если тесты не меняют общие данные.\n\nВходные данные:\nТри строки: целое число тестов n (от 1 до 1000); время подготовки в миллисекундах (целое, от 0 до 10000); слово «да» или «нет» — меняют ли тесты подготовленные данные. Сами тесты считаем мгновенными.\n\nВыходные данные:\nЕсли тесты меняют данные — одна строка «Оставить setUp: T мс», где T — общее время подготовки перед каждым тестом. Иначе — «setUpClass: A мс вместо B мс», где A — время при одной подготовке на класс, B — при подготовке перед каждым тестом.",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nprepare = int(input())\nchanges = input()\nif changes == \"да\":\n    print(f\"Оставить setUp: {n * prepare} мс\")\nelse:\n    print(f\"setUpClass: {prepare} мс вместо {n * prepare} мс\")",
    "method": "Метод setUp работает n раз, setUpClass — один. Но скорость не стоит зависимых тестов: если данные меняются, каждому тесту нужна свежая копия.",
    "tests": [
     {
      "input": "50\n2000\nнет",
      "expected": "setUpClass: 2000 мс вместо 100000 мс"
     },
     {
      "input": "20\n15\nда",
      "expected": "Оставить setUp: 300 мс"
     },
     {
      "input": "1\n700\nнет",
      "expected": "setUpClass: 700 мс вместо 700 мс"
     }
    ]
   },
   {
    "q": "Напишите функцию almost_equal(a, b, places, delta) по правилам assertAlmostEqual. Если задана delta, числа почти равны, когда модуль их разницы не больше delta. Иначе модуль разницы округляют до places знаков функцией round и сравнивают с нулём. Если places не задано, берут 7. Если заданы и places, и delta, функция выбрасывает TypeError.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках через пробел: числа a и b (дробные), затем, возможно, places=ЦЕЛОЕ и (или) delta=ДРОБНОЕ.\n\nВыходные данные:\nДля каждой строки: «почти равны», «различаются» или «нельзя задать оба».",
    "lang": "python",
    "starter": "",
    "solution": "def almost_equal(a, b, places=None, delta=None):\n    if places is not None and delta is not None:\n        raise TypeError(\"нельзя задать оба\")\n    difference = abs(a - b)\n    if delta is not None:\n        return difference <= delta\n    return round(difference, 7 if places is None else places) == 0\n\nfor _ in range(int(input())):\n    a, b, *options = input().split()\n    settings = dict(option.split(\"=\") for option in options)\n    places = int(settings[\"places\"]) if \"places\" in settings else None\n    delta = float(settings[\"delta\"]) if \"delta\" in settings else None\n    try:\n        print(\"почти равны\" if almost_equal(float(a), float(b), places, delta) else \"различаются\")\n    except TypeError as error:\n        print(error)",
    "method": "Значение 0 для places допустимо, поэтому сравниваем с None, а не пишем places or 7. Округляют именно разницу, а не сами числа: 3.14 и 3.15 при places=1 почти равны, потому что 0.01 округляется до 0.0.",
    "tests": [
     {
      "input": "3\n0.3 0.30000000000000004\n3.14 3.15 places=1\n3.14 3.15",
      "expected": "почти равны\nпочти равны\nразличаются"
     },
     {
      "input": "3\n100 103 delta=5\n100 110 delta=5\n1 1 places=2 delta=1",
      "expected": "почти равны\nразличаются\nнельзя задать оба"
     },
     {
      "input": "2\n10 10.4 places=0\n10 10.6 places=0",
      "expected": "почти равны\nразличаются"
     }
    ]
   },
   {
    "q": "Напишите тесты для функции withdraw(balance, amount). По требованиям она возвращает остаток, а если сумма больше остатка или не больше нуля, выбрасывает ValueError. Снять все деньги до нуля можно. Допишите класс WithdrawTest: верный вариант должен пройти все тесты, каждый испорченный — провалить хотя бы один.\n\nВходные данные:\nОдна строка — название варианта: good, no_limit, no_zero_check, strict или silent.\n\nВыходные данные:\nОдна строка: «Все тесты прошли» или «Ошибка найдена».",
    "lang": "python",
    "starter": "import io\nimport unittest\n\ndef make(limit=True, zero=True, strict=False, silent=False):\n    def withdraw(balance, amount):\n        bad = (limit and amount > balance) or (zero and amount <= 0) or (strict and amount == balance)\n        if bad:\n            if silent:\n                return balance\n            raise ValueError(\"неверная сумма\")\n        return balance - amount\n    return withdraw\n\nwithdraw = {\"good\": make(), \"no_limit\": make(limit=False), \"no_zero_check\": make(zero=False),\n            \"strict\": make(strict=True), \"silent\": make(silent=True)}[input()]\n\nclass WithdrawTest(unittest.TestCase):\n    def test_part_of_money(self):\n        self.assertEqual(withdraw(100, 30), 70)\n\n    # допишите тесты\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(WithdrawTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(\"Все тесты прошли\" if result.wasSuccessful() else \"Ошибка найдена\")",
    "solution": "import io\nimport unittest\n\ndef make(limit=True, zero=True, strict=False, silent=False):\n    def withdraw(balance, amount):\n        bad = (limit and amount > balance) or (zero and amount <= 0) or (strict and amount == balance)\n        if bad:\n            if silent:\n                return balance\n            raise ValueError(\"неверная сумма\")\n        return balance - amount\n    return withdraw\n\nwithdraw = {\"good\": make(), \"no_limit\": make(limit=False), \"no_zero_check\": make(zero=False),\n            \"strict\": make(strict=True), \"silent\": make(silent=True)}[input()]\n\nclass WithdrawTest(unittest.TestCase):\n    def test_part_of_money(self):\n        self.assertEqual(withdraw(100, 30), 70)\n\n    def test_all_money_can_be_taken(self):\n        self.assertEqual(withdraw(100, 100), 0)\n\n    def test_wrong_amount_is_rejected(self):\n        for amount in (101, 0, -5):\n            with self.subTest(amount=amount):\n                with self.assertRaises(ValueError):\n                    withdraw(100, amount)\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(WithdrawTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(\"Все тесты прошли\" if result.wasSuccessful() else \"Ошибка найдена\")",
    "method": "Каждый испорченный вариант нарушает одно требование, значит, нужна проверка на каждое: больше остатка, ноль или меньше, ровно весь остаток. Вариант silent молча возвращает прежний остаток, его ловит только assertRaises.",
    "tests": [
     {
      "input": "good",
      "expected": "Все тесты прошли"
     },
     {
      "input": "strict",
      "expected": "Ошибка найдена"
     },
     {
      "input": "silent",
      "expected": "Ошибка найдена"
     }
    ]
   },
   {
    "q": "Проверьте функцию по таблице из ввода одним тестом с subTest. Функция plural(n) должна выбирать форму слова: 1 файл, 2 файла, 5 файлов. В заготовке она испорчена, исправлять её не нужно: ваш тест должен показать все неверные случаи сразу.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках — целое число (от 0 до 1000) и правильная форма слова через пробел.\n\nВыходные данные:\nПервая строка — «Тестов: 1, неудач: K». Затем для каждой неудачи строка «ЧИСЛО: ждали X, получили Y» в порядке таблицы.",
    "lang": "python",
    "starter": "import io\nimport unittest\n\ndef plural(n):\n    if n % 10 == 1:\n        return \"файл\"\n    if n % 10 in (2, 3, 4):\n        return \"файла\"\n    return \"файлов\"\n\ntable = [input().split() for _ in range(int(input()))]\n\nclass PluralTest(unittest.TestCase):\n    def test_table(self):\n        ...\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(PluralTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)",
    "solution": "import io\nimport unittest\n\ndef plural(n):\n    if n % 10 == 1:\n        return \"файл\"\n    if n % 10 in (2, 3, 4):\n        return \"файла\"\n    return \"файлов\"\n\ntable = [input().split() for _ in range(int(input()))]\nreport = []\n\nclass PluralTest(unittest.TestCase):\n    def test_table(self):\n        for number, expected in table:\n            with self.subTest(number=number):\n                actual = plural(int(number))\n                if actual != expected:\n                    report.append(f\"{number}: ждали {expected}, получили {actual}\")\n                self.assertEqual(actual, expected)\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(PluralTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(f\"Тестов: {result.testsRun}, неудач: {len(result.failures)}\")\nfor line in report:\n    print(line)",
    "method": "Без subTest цикл остановился бы на первой неверной строке. Отдельный список report нужен только для нашего вывода: обычно хватает отчёта unittest. Ошибка функции — в числах 11–14: для них всегда «файлов».",
    "tests": [
     {
      "input": "4\n1 файл\n11 файлов\n12 файлов\n22 файла",
      "expected": "Тестов: 1, неудач: 2\n11: ждали файлов, получили файл\n12: ждали файлов, получили файла"
     },
     {
      "input": "3\n0 файлов\n5 файлов\n101 файл",
      "expected": "Тестов: 1, неудач: 0"
     },
     {
      "input": "1\n114 файлов",
      "expected": "Тестов: 1, неудач: 1\n114: ждали файлов, получили файла"
     }
    ]
   },
   {
    "q": "Тесты в заготовке мешают друг другу: база одна на всех, и никто её не закрывает. Перенесите подготовку в setUp, а закрытие в tearDown. Открывайте базу функцией open_db, закрывайте функцией close_db: они ведут счёт. Числа в проверках не меняйте.\n\nВходные данные:\nОдна строка — имена тестов через пробел (от 1 до 10, повторы возможны): test_add, test_done, test_empty_after_clear.\n\nВыходные данные:\nПервая строка — «Прошло: A, неудач: B» для тестов, запущенных в заданном порядке. Вторая строка — «Открыто: X, закрыто: Y».",
    "lang": "python",
    "starter": "import io\nimport sqlite3\nimport unittest\n\nopened = closed = 0\n\ndef open_db():\n    global opened\n    opened += 1\n    db = sqlite3.connect(\":memory:\")\n    db.execute(\"CREATE TABLE todo (title TEXT, done INTEGER)\")\n    db.execute(\"INSERT INTO todo VALUES ('купить чай', 0)\")\n    return db\n\ndef close_db(db):\n    global closed\n    closed += 1\n    db.close()\n\ndb = open_db()\n\nclass TodoTest(unittest.TestCase):\n    def count(self, where=\"1 = 1\"):\n        return db.execute(f\"SELECT COUNT(*) FROM todo WHERE {where}\").fetchone()[0]\n\n    def test_add(self):\n        db.execute(\"INSERT INTO todo VALUES ('помыть пол', 0)\")\n        self.assertEqual(self.count(), 2)\n\n    def test_done(self):\n        db.execute(\"UPDATE todo SET done = 1\")\n        self.assertEqual(self.count(\"done = 1\"), 1)\n\n    def test_empty_after_clear(self):\n        db.execute(\"DELETE FROM todo\")\n        self.assertEqual(self.count(), 0)\n\nsuite = unittest.TestSuite(TodoTest(name) for name in input().split())\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nbad = len(result.failures) + len(result.errors)\nprint(f\"Прошло: {result.testsRun - bad}, неудач: {bad}\")\nprint(f\"Открыто: {opened}, закрыто: {closed}\")",
    "solution": "import io\nimport sqlite3\nimport unittest\n\nopened = closed = 0\n\ndef open_db():\n    global opened\n    opened += 1\n    db = sqlite3.connect(\":memory:\")\n    db.execute(\"CREATE TABLE todo (title TEXT, done INTEGER)\")\n    db.execute(\"INSERT INTO todo VALUES ('купить чай', 0)\")\n    return db\n\ndef close_db(db):\n    global closed\n    closed += 1\n    db.close()\n\nclass TodoTest(unittest.TestCase):\n    def setUp(self):\n        self.db = open_db()\n\n    def tearDown(self):\n        close_db(self.db)\n\n    def count(self, where=\"1 = 1\"):\n        return self.db.execute(f\"SELECT COUNT(*) FROM todo WHERE {where}\").fetchone()[0]\n\n    def test_add(self):\n        self.db.execute(\"INSERT INTO todo VALUES ('помыть пол', 0)\")\n        self.assertEqual(self.count(), 2)\n\n    def test_done(self):\n        self.db.execute(\"UPDATE todo SET done = 1\")\n        self.assertEqual(self.count(\"done = 1\"), 1)\n\n    def test_empty_after_clear(self):\n        self.db.execute(\"DELETE FROM todo\")\n        self.assertEqual(self.count(), 0)\n\nsuite = unittest.TestSuite(TodoTest(name) for name in input().split())\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nbad = len(result.failures) + len(result.errors)\nprint(f\"Прошло: {result.testsRun - bad}, неудач: {bad}\")\nprint(f\"Открыто: {opened}, закрыто: {closed}\")",
    "method": "Теперь у каждого теста своя база в self.db, и повторный запуск test_add снова видит ровно одну строку. Число открытий совпадает с числом закрытий, значит, уборка не забыта. Запись TodoTest(имя) создаёт объект для одного теста, а TestSuite собирает их в набор в нужном порядке.",
    "tests": [
     {
      "input": "test_add",
      "expected": "Прошло: 1, неудач: 0\nОткрыто: 1, закрыто: 1"
     },
     {
      "input": "test_empty_after_clear test_done test_add",
      "expected": "Прошло: 3, неудач: 0\nОткрыто: 3, закрыто: 3"
     },
     {
      "input": "test_add test_add",
      "expected": "Прошло: 2, неудач: 0\nОткрыто: 2, закрыто: 2"
     }
    ]
   },
   {
    "q": "Тест в заготовке проходит всегда, потому что ловит не ту ошибку. Исправьте его. По требованиям Playlist.add выбрасывает ValueError с текстом, в котором есть название песни, если песня уже добавлена, и список при этом не меняется. Классы плейлистов не трогайте.\n\nВходные данные:\nОдна строка — вариант класса: Good, NoCheck, BadText или AddsAnyway.\n\nВыходные данные:\nОдна строка: «OK», если тест прошёл, иначе «неудача».",
    "lang": "python",
    "starter": "import io\nimport unittest\n\nclass Good:\n    def __init__(self):\n        self.songs = []\n\n    def add(self, song):\n        if song in self.songs:\n            raise ValueError(f\"песня уже есть: {song}\")\n        self.songs.append(song)\n\nclass NoCheck(Good):\n    def add(self, song):\n        self.songs.append(song)\n\nclass BadText(Good):\n    def add(self, song):\n        if song in self.songs:\n            raise ValueError(\"ошибка\")\n        self.songs.append(song)\n\nclass AddsAnyway(Good):\n    def add(self, song):\n        self.songs.append(song)\n        if self.songs.count(song) > 1:\n            raise ValueError(f\"песня уже есть: {song}\")\n\nPlaylist = {\"Good\": Good, \"NoCheck\": NoCheck, \"BadText\": BadText, \"AddsAnyway\": AddsAnyway}[input()]\n\nclass PlaylistTest(unittest.TestCase):\n    def test_duplicate_is_rejected(self):\n        with self.assertRaises(Exception) as caught:\n            playlist = Playlist()\n            playlist.add_song(\"Катюша\")\n            playlist.add_song(\"Катюша\")\n            self.assertIn(\"Катюша\", str(caught.exception))\n            self.assertEqual(playlist.songs, [\"Катюша\"])\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(PlaylistTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(\"OK\" if result.wasSuccessful() else \"неудача\")",
    "solution": "import io\nimport unittest\n\nclass Good:\n    def __init__(self):\n        self.songs = []\n\n    def add(self, song):\n        if song in self.songs:\n            raise ValueError(f\"песня уже есть: {song}\")\n        self.songs.append(song)\n\nclass NoCheck(Good):\n    def add(self, song):\n        self.songs.append(song)\n\nclass BadText(Good):\n    def add(self, song):\n        if song in self.songs:\n            raise ValueError(\"ошибка\")\n        self.songs.append(song)\n\nclass AddsAnyway(Good):\n    def add(self, song):\n        self.songs.append(song)\n        if self.songs.count(song) > 1:\n            raise ValueError(f\"песня уже есть: {song}\")\n\nPlaylist = {\"Good\": Good, \"NoCheck\": NoCheck, \"BadText\": BadText, \"AddsAnyway\": AddsAnyway}[input()]\n\nclass PlaylistTest(unittest.TestCase):\n    def test_duplicate_is_rejected(self):\n        playlist = Playlist()\n        playlist.add(\"Катюша\")\n        with self.assertRaises(ValueError) as caught:\n            playlist.add(\"Катюша\")\n        self.assertIn(\"Катюша\", str(caught.exception))\n        self.assertEqual(playlist.songs, [\"Катюша\"])\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(PlaylistTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(\"OK\" if result.wasSuccessful() else \"неудача\")",
    "method": "Метода add_song нет, и широкий Exception принял AttributeError за нужную ошибку. Точный класс ValueError сразу показал бы опечатку. Подготовку выносим до with, внутри оставляем одно действие, а проверки пишем после: внутри блока они не выполнились бы.",
    "tests": [
     {
      "input": "Good",
      "expected": "OK"
     },
     {
      "input": "BadText",
      "expected": "неудача"
     },
     {
      "input": "AddsAnyway",
      "expected": "неудача"
     }
    ]
   },
   {
    "q": "Напишите свой assertRaises. Создайте класс Raises(expected) для оператора with. Если внутри блока вылетело исключение класса expected или его наследника, оно гасится и сохраняется в атрибуте exception. Если исключения не было, нужно выбросить AssertionError с текстом «ИМЯ not raised». Другое исключение должно пойти дальше.\n\nВходные данные:\nДве строки: название ожидаемого класса (ValueError, LookupError, ZeroDivisionError или TypeError) и выражение Python, которое нужно вычислить функцией eval.\n\nВыходные данные:\nОдна строка: «ok: ИМЯ», где ИМЯ — класс пойманного исключения; или «FAIL: ИМЯ not raised»; или «ERROR: ИМЯ», где ИМЯ — класс другого исключения.",
    "lang": "python",
    "starter": "import builtins\n\nclass Raises:\n    def __init__(self, expected):\n        self.expected = expected\n        self.exception = None\n\n    # допишите методы __enter__ и __exit__\n\nexpected = getattr(builtins, input())     # класс исключения по имени\nexpression = input()",
    "solution": "import builtins\n\nclass Raises:\n    def __init__(self, expected):\n        self.expected = expected\n        self.exception = None\n\n    def __enter__(self):\n        return self\n\n    def __exit__(self, kind, error, trace):\n        if kind is None:\n            raise AssertionError(f\"{self.expected.__name__} not raised\")\n        if issubclass(kind, self.expected):\n            self.exception = error\n            return True\n        return False\n\nexpected = getattr(builtins, input())     # класс исключения по имени\nexpression = input()\ntry:\n    with Raises(expected) as caught:\n        eval(expression)\n    print(\"ok:\", type(caught.exception).__name__)\nexcept AssertionError as error:\n    print(\"FAIL:\", error)\nexcept Exception as error:\n    print(\"ERROR:\", type(error).__name__)",
    "method": "Метод __exit__ получает класс исключения или None. Если вернуть True, исключение считается обработанным, если False — идёт дальше. Проверка issubclass принимает наследников: IndexError и KeyError подходят под LookupError, как и в настоящем unittest.",
    "tests": [
     {
      "input": "LookupError\n[1, 2][9]",
      "expected": "ok: IndexError"
     },
     {
      "input": "ValueError\nint(\"7\")",
      "expected": "FAIL: ValueError not raised"
     },
     {
      "input": "ZeroDivisionError\nint(\"семь\")",
      "expected": "ERROR: ValueError"
     }
    ]
   },
   {
    "q": "Смоделируйте прогон класса тестов с подготовкой, уборкой и addCleanup. Напишите, какие шаги выполнятся и чем закончится каждый тест.\n\nПравила: перед каждым тестом идёт setUp, внутри него регистрируется уборка cleanup. Если setUp сломался после регистрации, тест и tearDown пропускаются. Если тест упал, tearDown всё равно выполняется. Уборка cleanup выполняется всегда, последней.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). В следующих n строках — имя теста и место поломки через пробел: none (поломки нет), setUp, test или tearDown. Тесты могут идти в любом порядке.\n\nВыходные данные:\nДля каждого теста в алфавитном порядке имён строка «имя: шаги -> итог». Шаги — выполненные методы через запятую и пробел (сломавшийся метод тоже считается выполненным): setUp, имя теста, tearDown, cleanup. Итог: «ok», «FAIL» при поломке в тесте, «ERROR» при поломке в setUp или tearDown.",
    "lang": "python",
    "starter": "",
    "solution": "def run(name, broken):\n    steps = [\"setUp\"]\n    if broken != \"setUp\":\n        steps += [name, \"tearDown\"]\n    steps.append(\"cleanup\")\n    outcome = {\"none\": \"ok\", \"test\": \"FAIL\"}.get(broken, \"ERROR\")\n    return steps, outcome\n\ntests = sorted(input().split() for _ in range(int(input())))\nfor name, broken in tests:\n    steps, outcome = run(name, broken)\n    print(f\"{name}: {', '.join(steps)} -> {outcome}\")",
    "method": "Единственная поломка, которая меняет список шагов, — это setUp. Поэтому открытые ресурсы надёжнее закрывать через addCleanup: до tearDown дело может не дойти. Сортировка нужна, потому что unittest запускает методы по алфавиту.",
    "tests": [
     {
      "input": "2\ntest_save none\ntest_load setUp",
      "expected": "test_load: setUp, cleanup -> ERROR\ntest_save: setUp, test_save, tearDown, cleanup -> ok"
     },
     {
      "input": "1\ntest_total test",
      "expected": "test_total: setUp, test_total, tearDown, cleanup -> FAIL"
     },
     {
      "input": "3\ntest_c tearDown\ntest_b none\ntest_a test",
      "expected": "test_a: setUp, test_a, tearDown, cleanup -> FAIL\ntest_b: setUp, test_b, tearDown, cleanup -> ok\ntest_c: setUp, test_c, tearDown, cleanup -> ERROR"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Когда тест с assertRaises(ValueError) проходит?",
    "o": [
     "Когда внутри with не было исключений",
     "Когда вылетело любое исключение",
     "Когда внутри with вылетел ValueError",
     "Когда функция вернула ValueError"
    ],
    "a": 2,
    "e": "Нужен именно указанный класс или его наследник. Если исключения нет, тест падает."
   },
   {
    "q": "Внутри with self.assertRaises(KeyError) вылетел TypeError. Что будет?",
    "o": [
     "Исключение пойдёт дальше, в отчёте будет E",
     "Тест пройдёт успешно",
     "Тест будет пропущен",
     "Исключение молча исчезнет"
    ],
    "a": 0,
    "e": "Чужое исключение метод не гасит, поэтому тест завершается ошибкой, а не неудачной проверкой."
   },
   {
    "q": "Чем плох assertRaises(Exception)?",
    "o": [
     "Такой записи нет в unittest",
     "Тест пройдёт даже из-за опечатки в коде",
     "Он работает намного медленнее",
     "Он ловит только системные ошибки"
    ],
    "a": 1,
    "e": "Почти все исключения наследуют Exception, в том числе AttributeError и NameError."
   },
   {
    "q": "Как правильно сравнить 0.1 + 0.2 и 0.3?",
    "o": [
     "assertEqual(0.1 + 0.2, 0.3)",
     "assertIs(0.1 + 0.2, 0.3)",
     "assertAlmostEqual(0.1 + 0.2, 0.3)",
     "assertIn(0.1 + 0.2, 0.3)"
    ],
    "a": 2,
    "e": "Дробные числа хранятся приближённо, поэтому нужно сравнение с допуском."
   },
   {
    "q": "Сколько раз выполнится setUp в классе с пятью тестами?",
    "o": [
     "Один раз",
     "Десять раз",
     "Пять раз",
     "Ни одного, пока не вызвать"
    ],
    "a": 2,
    "e": "Метод setUp работает перед каждым тестом, а setUpClass — один раз на класс."
   },
   {
    "q": "setUp сломался. Что произойдёт с tearDown?",
    "o": [
     "Выполнится как обычно",
     "Выполнится два раза",
     "Не выполнится вместе с самим тестом",
     "Выполнится вместо теста"
    ],
    "a": 2,
    "e": "Если подготовка не удалась, тест и tearDown пропускаются. Зато выполнятся действия addCleanup."
   },
   {
    "q": "Что лучше класть в setUpClass?",
    "o": [
     "Список, который меняет каждый тест",
     "Долго создаваемые данные, которые тесты только читают",
     "Проверки assertEqual",
     "Имена всех тестов класса"
    ],
    "a": 1,
    "e": "Данные класса общие. Если их менять, тесты начнут зависеть друг от друга."
   },
   {
    "q": "Что даёт subTest внутри цикла?",
    "o": [
     "Ускоряет выполнение проверок",
     "Показывает все неудачные случаи, а не только первый",
     "Запускает setUp перед каждым проходом",
     "Пропускает неверные данные"
    ],
    "a": 1,
    "e": "Каждая неудача записывается отдельно вместе с параметрами, а цикл продолжается."
   },
   {
    "q": "В тесте один метод с subTest на 4 значения, 2 из них неверны. Что покажет отчёт?",
    "o": [
     "Ran 4 tests, failures=2",
     "Ran 1 test, failures=1",
     "Ran 2 tests, failures=2",
     "Ran 1 test, failures=2"
    ],
    "a": 3,
    "e": "Части subTest не считаются отдельными тестами, но каждая неудача попадает в счётчик."
   },
   {
    "q": "Какой декоратор нужен методу setUpClass?",
    "o": [
     "@staticmethod",
     "@classmethod",
     "@property",
     "@unittest.setup"
    ],
    "a": 1,
    "e": "Метод получает класс, а не объект, и сохраняет данные в cls."
   }
  ]
 },
 {
  "id": "ts-3-1",
  "body": "## Почему pytest\nМодуль unittest надёжен, но многословен: нужен класс, нужен `self`, нужно помнить названия десятков методов. Библиотека **pytest** оставляет только суть: обычная функция и обычное слово `assert`. При этом сообщения об ошибках у неё подробнее. Сегодня это самый популярный инструмент тестирования в Python.\n```text\nunittest                                         pytest\nclass PriceTest(unittest.TestCase):              def test_total():\n    def test_total(self):                            assert total(10, 3) == 30\n        self.assertEqual(total(10, 3), 30)\n```\nПереписывать старые тесты не придётся: pytest умеет запускать и классы `unittest.TestCase`.\n\n## Установка pytest\npytest не входит в стандартную библиотеку, его ставят через `pip`. Правильное место — виртуальное окружение проекта, чтобы версии разных проектов не смешивались:\n```bash\npython -m venv .venv             # создать окружение\nsource .venv/bin/activate        # включить: Linux и macOS\n.venv\\Scripts\\activate           # включить: Windows\npython -m pip install pytest     # установить\npython -m pytest --version       # проверить\n```\nПоследняя команда напечатает номер версии, например `pytest 9.2.0`. Пользователям программы pytest не нужен, поэтому его записывают в отдельный файл зависимостей для разработчиков, обычно `requirements-dev.txt`.\n\n> В приложении с уроками pytest не установлен, поэтому в задачах мы будем моделировать его идеи на обычном Python и писать команды. Примеры теории запускайте на своём компьютере.\n\n## Тестовые функции\nВозьмём проект с функцией скидки в файле `shop/prices.py`:\n```python\ndef discount(total):\n    if total < 0:\n        raise ValueError(\"сумма не может быть отрицательной\")\n    if total > 1000:\n        return total * 90 // 100\n    return total\n```\nТест — обычная функция без параметров, имя которой начинается с `test_`. Файл `tests/test_prices.py`:\n```text\nfrom shop.prices import discount\n\n\ndef test_small_order_has_no_discount():\n    assert discount(500) == 500\n\n\ndef test_limit_gets_discount():\n    assert discount(1000) == 900\n```\nНи импорта pytest, ни класса, ни вызова тестов внизу файла. Схема «подготовить, выполнить, проверить» и правило независимости остаются прежними.\n\n### Запуск и отчёт\nИз корня проекта выполним `python -m pytest`. Вот настоящий отчёт (шапка сокращена):\n```text\n============================= test session starts ==============================\ncollected 2 items\n\ntests/test_prices.py .F                                                  [100%]\n\n=================================== FAILURES ===================================\n___________________________ test_limit_gets_discount ___________________________\n\n    def test_limit_gets_discount():\n>       assert discount(1000) == 900\nE       assert 1000 == 900\nE        +  where 1000 = discount(1000)\n\ntests/test_prices.py:9: AssertionError\n=========================== short test summary info ============================\nFAILED tests/test_prices.py::test_limit_gets_discount - assert 1000 == 900\n========================= 1 failed, 1 passed in 0.02s ==========================\n```\nКак это читать:\n- `collected 2 items` — найдено два теста. Сначала всегда смотрите сюда;\n- `.F` — первый прошёл, второй упал;\n- знак `>` показывает строку, где тест остановился;\n- строки с `E` объясняют причину: слева получили 1000, справа ждали 900, и 1000 вернул вызов `discount(1000)`;\n- внизу — краткий список неудач и итог.\n\nЕсли команда `pytest` не находит ваш пакет (`ModuleNotFoundError: No module named 'shop'`), запускайте `python -m pytest` из корня проекта: такая форма добавляет текущую папку в путь импорта. Другой способ — создать в корне файл `pytest.ini`:\n```text\n[pytest]\npythonpath = .\ntestpaths = tests\n```\nСтрока `testpaths` говорит, где искать тесты, если путь не указан.\n\n### Почему хватает обычного assert\nОбычный `assert` не рассказывает, что сравнивали. Но pytest перед запуском переписывает проверки в файлах с тестами и добавляет в них сбор подробностей. Поэтому для списков он покажет место различия, а для словарей — разные ключи:\n```text\nE   assert [1, 2, 3] == [1, 5, 3]\nE     At index 1 diff: 2 != 5\n\nE   AssertionError: assert {'a': 1, 'b': 2} == {'a': 1, 'b': 3}\nE     Omitting 1 identical items, use -vv to show\nE     Differing items:\nE     {'b': 2} != {'b': 3}\n```\nВсе методы unittest заменяются привычными операторами: `==`, `!=`, `is None`, `in`, `<`, `not`.\n\n## Имена и поиск тестов\nПоиск тестов (**test discovery**) у pytest работает по таким правилам:\n- **файлы**: `test_*.py` или `*_test.py`;\n- **функции**: имя начинается с `test`;\n- **классы**: имя начинается с `Test`, и в классе нет метода `__init__`; внутри берутся методы с именем на `test`;\n- **папки**: просматриваются все вложенные, кроме служебных вроде `.git` и папок виртуального окружения. Файл `__init__.py` для поиска не обязателен.\n\nСравните с unittest: там подходил файл `tests.py`, здесь он не подойдёт, нужен знак подчёркивания.\n\nБез `__init__.py` есть одно ограничение: два файла с одинаковым именем в разных папках (`api/test_users.py` и `web/test_users.py`) вызовут ошибку `import file mismatch`. Либо называйте файлы по-разному, либо добавьте `__init__.py` в папки с тестами.\n\nКласс в pytest нужен только для группировки, наследовать ничего не надо:\n```text\nclass TestDiscount:\n    def test_small_order(self):\n        assert discount(500) == 500\n```\nПосмотреть, что найдено, не запуская тесты, можно ключом `--collect-only`. Полезное сочетание — `pytest --collect-only -q`:\n```text\ntests/test_prices.py::test_small_order_has_no_discount\ntests/test_prices.py::test_limit_gets_discount\n\n2 tests collected in 0.00s\n```\nКаждая строка — **адрес теста** (node id): файл, два двоеточия, имя функции. Для метода в середине стоит класс: `tests/test_prices.py::TestDiscount::test_small_order`.\n\n## pytest.raises: ждём исключение\nАналог `assertRaises` — `pytest.raises`. Параметр `match` проверяет текст ошибки регулярным выражением:\n```python\nimport pytest\n\ndef discount(total):\n    if total < 0:\n        raise ValueError(\"сумма не может быть отрицательной\")\n    return total\n\ndef test_negative_total_is_rejected():\n    with pytest.raises(ValueError, match=\"отрицательной\"):\n        discount(-1)\n\ndef test_error_object_can_be_checked():\n    with pytest.raises(ValueError) as caught:\n        discount(-1)\n    assert \"сумма\" in str(caught.value)      # само исключение лежит в value\n\ntest_negative_total_is_rejected()\ntest_error_object_can_be_checked()\nprint(\"ок\")                                  # ок\n```\nЕсли исключения не было, в отчёте появится `Failed: DID NOT RAISE ValueError`. Текст ищут функцией `re.search`, то есть в любом месте строки. Знаки `.`, `(`, `?` имеют в шаблоне особый смысл, поэтому готовый текст лучше пропустить через `re.escape`.\n\nПравила из прошлого урока действуют и здесь: точный класс исключения и только одно действие внутри `with`.\n\n## approx: дробные числа\n`0.1 + 0.2` не равно `0.3` точно. Функция `pytest.approx` оборачивает ожидаемое число и разрешает небольшую разницу:\n```python\nimport pytest\n\nprint(0.1 + 0.2 == 0.3)                             # False\nprint(0.1 + 0.2 == pytest.approx(0.3))              # True\nprint(3.14 == pytest.approx(3.2))                   # False\nprint(103 == pytest.approx(100, abs=5))             # True\nprint(103 == pytest.approx(100, rel=0.01))          # False\nprint([0.1 + 0.2, 1.0] == pytest.approx([0.3, 1]))  # True\n```\nДопуск бывает двух видов:\n- `abs` — в тех же единицах, что и число: не больше 5;\n- `rel` — доля от ожидаемого значения: `rel=0.01` значит один процент.\n\nЕсли ничего не указать, допуск равен одной миллионной доле ожидаемого числа, но не меньше `1e-12`. Если указаны оба, берётся больший. В одном выражении можно сравнить целый список или словарь, чего не умеет `assertAlmostEqual`.\n\n## Запуск части тестов\nКогда тестов сотни, при работе над одной функцией нужны не все. Можно указать адрес:\n```bash\npytest tests/test_prices.py                                   # один файл\npytest tests/test_prices.py::test_limit_gets_discount         # один тест\npytest tests/test_prices.py::TestDiscount                     # один класс\n```\nИли отобрать по имени ключом `-k`. Он понимает слова `and`, `or`, `not` и скобки, а большие и маленькие буквы не различает:\n```bash\npytest -k limit                          # в имени есть limit\npytest -k \"limit or negative\"            # есть хотя бы одно слово\npytest -k \"discount and not limit\"       # есть первое и нет второго\n```\nОтобранные тесты видны в итоге: `1 failed, 1 passed, 1 deselected`. Слово `deselected` — число тестов, которые не подошли.\n\nСамые полезные ключи на каждый день:\n- `-v` — имя каждого теста, `-q` — короткий отчёт;\n- `-x` — остановиться на первой неудаче, `--maxfail=3` — на третьей;\n- `--lf` (last failed) — только те, что упали в прошлый раз;\n- `--ff` (failed first) — сначала упавшие, потом остальные;\n- `--tb=short` — короткие подробности ошибки, `--tb=no` — без них;\n- `-s` — показывать `print` сразу. Обычно pytest прячет его и показывает только для упавших тестов.\n\nКод завершения тоже важен для автоматики: `0` — всё прошло, `1` — есть неудачи, `2` — прогон прерван, например из-за ошибки импорта при сборе тестов, `4` — неверная команда, `5` — тестов не найдено.\n\n## Частые ошибки\n- **Запуск `python test_prices.py`.** Функции будут объявлены, но не вызваны: ни ошибки, ни отчёта. Нужна команда `pytest`.\n- **Класс `TestCart` с методом `__init__`.** pytest пропустит его с предупреждением.\n- **`return` вместо `assert`.** Строка `return total == 30` ничего не проверяет.\n- **Проверка в скобках с запятой.** `assert (a == b, \"текст\")` — это кортеж, он всегда истинен. pytest предупредит об этом, но тест останется зелёным.\n- **Имя `tests.py`.** Такой файл pytest сам не найдёт.\n\n## Итоги\n- Тест в pytest — функция `test_...` с обычным `assert`.\n- Ищутся файлы `test_*.py` и `*_test.py`, функции `test...`, классы `Test...`.\n- `pytest.raises(Класс, match=\"текст\")` ждёт исключение, `pytest.approx` сравнивает дробные числа.\n- Адрес теста: `файл::Класс::функция`. Отбор по имени — ключ `-k`.\n- Ключи `-x`, `--lf`, `-v` и `--tb=short` ускоряют поиск ошибки.",
  "tasks": [
   {
    "q": "Перепишите проверки unittest в стиле pytest: с помощью слова assert и обычных операторов.\n\nself.assertEqual(total, 500)\nself.assertIsNone(user)\nself.assertIn(\"чай\", cart)\nself.assertNotIn(\"сыр\", cart)\nself.assertGreater(speed, 0)\n\nЧто нужно написать:\nПять строк в том же порядке, в каждой один assert.",
    "lang": "text",
    "starter": "",
    "solution": "assert total == 500\nassert user is None\nassert \"чай\" in cart\nassert \"сыр\" not in cart\nassert speed > 0",
    "method": "В pytest не нужны отдельные методы: он сам разбирает выражение после assert и показывает значения. С None сравнивают через is, а «не содержит» пишут как not in.",
    "tests": [
     {
      "check": "/^assert\\s+(total\\s*==\\s*500|500\\s*==\\s*total)$/.test(lines[0]||\"\") && /^assert\\s+user\\s+is\\s+None$/.test(lines[1]||\"\")",
      "label": "Равенство и None"
     },
     {
      "check": "/^assert\\s+[\"']чай[\"']\\s+in\\s+cart$/.test(lines[2]||\"\") && /^assert\\s+([\"']сыр[\"']\\s+not\\s+in\\s+cart|not\\s+[\"']сыр[\"']\\s+in\\s+cart)$/.test(lines[3]||\"\")",
      "label": "Есть и нет в корзине"
     },
     {
      "check": "/^assert\\s+(speed\\s*>\\s*0|0\\s*<\\s*speed)$/.test(lines[4]||\"\") && lines.length === 5",
      "label": "Сравнение с нулём, всего пять строк"
     }
    ]
   },
   {
    "q": "Подготовьте проект к тестированию на Linux или macOS. Нужно создать виртуальное окружение в папке .venv, включить его и установить pytest.\n\nЧто нужно написать:\nТри команды по порядку: создание окружения, его включение, установка pytest.",
    "lang": "bash",
    "starter": "",
    "solution": "python -m venv .venv\nsource .venv/bin/activate\npython -m pip install pytest",
    "method": "Порядок важен: если установить pytest до включения окружения, он попадёт в общий Python. Команда source выполняет сценарий в текущей оболочке, короткая форма — точка.",
    "tests": [
     {
      "check": "/^python[\\d.]* -m venv \\.venv\\/?$/.test((cmds[0]||{}).text||\"\")",
      "label": "Создано окружение .venv"
     },
     {
      "check": "/^(source|\\.) (\\.\\/)?\\.venv\\/bin\\/activate$/.test((cmds[1]||{}).text||\"\")",
      "label": "Окружение включено"
     },
     {
      "check": "/^((python[\\d.]* -m )?pip3?) install (-U |--upgrade )?pytest$/.test((cmds[2]||{}).text||\"\") && cmds.length === 3",
      "label": "Установлен pytest"
     }
    ]
   },
   {
    "q": "Подведите итог подробного отчёта pytest -v.\n\nВходные данные:\nВ первой строке целое число n (от 0 до 200). В следующих n строках — адрес теста и его исход через пробел: PASSED, FAILED или ERROR. Пробелов внутри адреса нет.\n\nВыходные данные:\nСначала для каждого теста FAILED и ERROR строка «ИСХОД адрес» в порядке отчёта. Затем итог: непустые части через запятую и пробел в порядке «X failed», «Y passed», «Z error»; при Z больше 1 пишут «Z errors». Если тестов нет, итог — «no tests ran». Последняя строка — «код K»: 0, если все прошли, 1, если есть неудачи или ошибки, 5, если тестов нет.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\ncounts = Counter()\nfor _ in range(int(input())):\n    address, outcome = input().split()\n    counts[outcome] += 1\n    if outcome != \"PASSED\":\n        print(outcome, address)\n\nparts = []\nif counts[\"FAILED\"]:\n    parts.append(f\"{counts['FAILED']} failed\")\nif counts[\"PASSED\"]:\n    parts.append(f\"{counts['PASSED']} passed\")\nif counts[\"ERROR\"]:\n    parts.append(f\"{counts['ERROR']} error{'s' if counts['ERROR'] > 1 else ''}\")\nprint(\", \".join(parts) or \"no tests ran\")\nprint(\"код\", 5 if not counts else int(bool(counts[\"FAILED\"] or counts[\"ERROR\"])))",
    "method": "Счётчик Counter возвращает 0 для исходов, которых не было. Важно отличать код 5 от 0: сервер сборки не должен считать прогон без тестов успешным.",
    "tests": [
     {
      "input": "3\ntests/test_prices.py::test_small PASSED\ntests/test_prices.py::test_limit FAILED\ntests/test_prices.py::test_negative PASSED",
      "expected": "FAILED tests/test_prices.py::test_limit\n1 failed, 2 passed\nкод 1"
     },
     {
      "input": "0",
      "expected": "no tests ran\nкод 5"
     },
     {
      "input": "2\ntest_a.py::test_one PASSED\ntest_a.py::TestB::test_two PASSED",
      "expected": "2 passed\nкод 0"
     }
    ]
   },
   {
    "q": "Объясните, почему pytest не видит некоторые тесты. Правила: имя файла подходит под test_*.py или *_test.py; имя класса начинается с Test, и в нём нет __init__; имя функции начинается с test.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках — адрес вида путь::функция или путь::Класс::метод. Если у класса есть метод __init__, после адреса через пробел стоит слово init.\n\nВыходные данные:\nДля каждого адреса строка «собран» или первая подходящая причина в таком порядке: «имя файла», «имя класса», «есть __init__», «имя функции».",
    "lang": "python",
    "starter": "",
    "solution": "from fnmatch import fnmatchcase\n\ndef verdict(line):\n    address, *mark = line.split()\n    path, *classes, function = address.split(\"::\")\n    name = path.split(\"/\")[-1]\n    if not (fnmatchcase(name, \"test_*.py\") or fnmatchcase(name, \"*_test.py\")):\n        return \"имя файла\"\n    if classes and not classes[0].startswith(\"Test\"):\n        return \"имя класса\"\n    if mark:\n        return \"есть __init__\"\n    if not function.startswith(\"test\"):\n        return \"имя функции\"\n    return \"собран\"\n\nfor _ in range(int(input())):\n    print(verdict(input()))",
    "method": "Запись path, *classes, function разбирает оба вида адреса: без класса список classes пуст. Функция fnmatchcase из модуля fnmatch сравнивает имя с шаблоном, где звёздочка означает любой текст; то же самое можно написать через startswith и endswith.",
    "tests": [
     {
      "input": "4\ntests/test_cart.py::test_add\ntests/cart_test.py::TestCart::test_add\ntests/tests.py::test_add\ntests/test_cart.py::CartTests::test_add",
      "expected": "собран\nсобран\nимя файла\nимя класса"
     },
     {
      "input": "3\ntests/test_user.py::TestUser::test_name init\ntests/test_user.py::check_name\ntest_user.py::TestUser::check_name",
      "expected": "есть __init__\nимя функции\nимя функции"
     },
     {
      "input": "2\nshop/cart.py::test_total\nshop/testcart.py::CartCase::total",
      "expected": "имя файла\nимя файла"
     }
    ]
   },
   {
    "q": "Вы меняете скидки. Нужно запустить только тесты, в имени которых есть discount, но нет слова slow. Прогон должен остановиться на первой неудаче и показать короткие подробности ошибки.\n\nЧто нужно написать:\nОдну команду pytest с отбором по имени, остановкой на первой неудаче и коротким видом ошибки.",
    "lang": "bash",
    "starter": "",
    "solution": "pytest -k \"discount and not slow\" -x --tb=short",
    "method": "Выражение для -k содержит пробелы, поэтому его берут в кавычки. Слово and обязательно: два слова подряд без него — ошибка. Ключ -x экономит время, пока вы чините одну поломку.",
    "tests": [
     {
      "check": "cmds.length === 1 && /^(python[\\d.]* -m )?pytest( |$)/.test(cmds[0].text) && /-k[ =]?\\(?(discount and \\(?not slow|not slow and discount)\\)*( |$)/i.test(cmds[0].text)",
      "label": "Верное условие отбора"
     },
     {
      "check": "cmds[0].words.some((w, i, a) => w === \"-x\" || w === \"--exitfirst\" || w === \"--maxfail=1\" || (w === \"--maxfail\" && a[i+1] === \"1\"))",
      "label": "Остановка на первой неудаче"
     },
     {
      "check": "/--tb[ =]short( |$)/.test(cmds[0].text)",
      "label": "Короткий вид ошибки"
     }
    ]
   },
   {
    "q": "Напишите тесты в стиле pytest. Функция parse_price(\"1 250 руб\") возвращает число 1250: пробелы внутри числа не важны, слово «руб» может быть или не быть. Если цифр нет, функция выбрасывает ValueError. Допишите функции test_... : верный вариант должен пройти, испорченные — нет. Тесты запускает код внизу заготовки, pytest не нужен.\n\nВходные данные:\nОдна строка — вариант функции: good, no_spaces, needs_word или returns_zero.\n\nВыходные данные:\nОдна строка: «passed», если все тесты прошли, или «failed», если хотя бы один упал. Если тестов меньше трёх, заготовка напишет «мало тестов».",
    "lang": "python",
    "starter": "def make(spaces=True, needs_word=False, returns_zero=False):\n    def parse_price(text):\n        if needs_word and not text.endswith(\"руб\"):\n            raise ValueError(\"нет слова руб\")\n        text = text.removesuffix(\"руб\").strip()\n        if spaces:\n            text = text.replace(\" \", \"\")\n        else:\n            text = text.split(\" \")[0]\n        if not text.isdigit():\n            if returns_zero:\n                return 0\n            raise ValueError(\"нет числа\")\n        return int(text)\n    return parse_price\n\nparse_price = {\"good\": make(), \"no_spaces\": make(spaces=False),\n               \"needs_word\": make(needs_word=True), \"returns_zero\": make(returns_zero=True)}[input()]\n\ndef test_simple_price():\n    assert parse_price(\"90 руб\") == 90\n\n# допишите ещё тесты\n\ntests = [func for name, func in list(globals().items()) if name.startswith(\"test_\")]\ntry:\n    for test in tests:\n        test()\n    print(\"passed\" if len(tests) >= 3 else \"мало тестов\")\nexcept (AssertionError, ValueError):\n    print(\"failed\")",
    "solution": "def make(spaces=True, needs_word=False, returns_zero=False):\n    def parse_price(text):\n        if needs_word and not text.endswith(\"руб\"):\n            raise ValueError(\"нет слова руб\")\n        text = text.removesuffix(\"руб\").strip()\n        if spaces:\n            text = text.replace(\" \", \"\")\n        else:\n            text = text.split(\" \")[0]\n        if not text.isdigit():\n            if returns_zero:\n                return 0\n            raise ValueError(\"нет числа\")\n        return int(text)\n    return parse_price\n\nparse_price = {\"good\": make(), \"no_spaces\": make(spaces=False),\n               \"needs_word\": make(needs_word=True), \"returns_zero\": make(returns_zero=True)}[input()]\n\ndef test_simple_price():\n    assert parse_price(\"90 руб\") == 90\n\ndef test_spaces_inside_number():\n    assert parse_price(\"1 250 руб\") == 1250\n\ndef test_word_is_optional():\n    assert parse_price(\"300\") == 300\n\ndef test_text_without_digits_is_rejected():\n    try:\n        parse_price(\"бесплатно\")\n    except ValueError:\n        return\n    assert False, \"ValueError не появился\"\n\ntests = [func for name, func in list(globals().items()) if name.startswith(\"test_\")]\ntry:\n    for test in tests:\n        test()\n    print(\"passed\" if len(tests) >= 3 else \"мало тестов\")\nexcept (AssertionError, ValueError):\n    print(\"failed\")",
    "method": "На каждое требование нужен свой тест: пробелы, необязательное слово, отказ без цифр. Ожидание исключения здесь записано вручную: если ошибки не было, выполняется assert False. В настоящем pytest эти пять строк заменяет with pytest.raises(ValueError).",
    "tests": [
     {
      "input": "good",
      "expected": "passed"
     },
     {
      "input": "no_spaces",
      "expected": "failed"
     },
     {
      "input": "returns_zero",
      "expected": "failed"
     }
    ]
   },
   {
    "q": "Напишите настоящий тест для pytest. Функция login(name, password) при неверном пароле выбрасывает PermissionError, в тексте ошибки есть слова «неверный пароль». Функцию login импортировать не нужно.\n\nЧто нужно написать:\nСтроку import pytest и тестовую функцию без параметров, имя которой начинается с test_. Внутри — блок with, который ждёт PermissionError и проверяет текст через match, а в блоке один вызов login(\"anna\", \"123\").",
    "lang": "text",
    "starter": "import pytest\n\ndef test_wrong_password_is_rejected():\n    ...",
    "solution": "import pytest\n\ndef test_wrong_password_is_rejected():\n    with pytest.raises(PermissionError, match=\"неверный пароль\"):\n        login(\"anna\", \"123\")",
    "method": "Точный класс защищает от случайных ошибок, match — от PermissionError по другой причине. В блоке только один вызов: всё, что стоит после исключения, не выполнится.",
    "tests": [
     {
      "check": "/^import pytest$/m.test(code) && /^def test_\\w+\\(\\s*\\)(\\s*->\\s*None)?\\s*:/m.test(code)",
      "label": "Есть импорт и тестовая функция"
     },
     {
      "check": "/^[ \\t]+with\\s+pytest\\.raises\\(\\s*PermissionError\\s*,\\s*match\\s*=\\s*r?([\"'])[^\"'\\n]*неверный пароль[^\"'\\n]*\\1\\s*,?\\s*\\)(\\s+as\\s+\\w+)?\\s*:/m.test(code)",
      "label": "Ждём PermissionError с нужным текстом"
     },
     {
      "check": "/pytest\\.raises\\([^\\n]*:[ \\t]*\\n[ \\t]+(\\w+\\s*=\\s*)?login\\(\\s*[\"']anna[\"']\\s*,\\s*[\"']123[\"']\\s*\\)/.test(code)",
      "label": "Внутри блока вызов login"
     }
    ]
   },
   {
    "q": "Сделайте свой approx. Класс Approx(expected, rel, abs) хранит ожидаемое число и допуск. Сравнение actual == Approx(...) истинно, если разница не больше допуска. Допуск — это большее из двух чисел: rel, умноженное на модуль expected, и abs. Если rel не задан, он равен 0.000001, если abs не задан — 1e-12. Исключение: если задан только abs, берётся только он.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках — actual и expected, затем, возможно, rel=ЧИСЛО и (или) abs=ЧИСЛО, всё через пробел.\n\nВыходные данные:\nДля каждой строки True или False — результат сравнения.",
    "lang": "python",
    "starter": "class Approx:\n    def __init__(self, expected, rel=None, abs=None):\n        self.expected = expected\n        # вычислите self.tolerance\n\n    def __eq__(self, actual):\n        ...",
    "solution": "import builtins\n\nclass Approx:\n    def __init__(self, expected, rel=None, abs=None):\n        self.expected = expected\n        if rel is None and abs is not None:\n            self.tolerance = abs\n        else:\n            share = 1e-6 if rel is None else rel\n            least = 1e-12 if abs is None else abs\n            self.tolerance = max(share * builtins.abs(expected), least)\n\n    def __eq__(self, actual):\n        return builtins.abs(actual - self.expected) <= self.tolerance\n\nfor _ in range(int(input())):\n    actual, expected, *options = input().split()\n    settings = {}\n    for option in options:\n        name, value = option.split(\"=\")\n        settings[name] = float(value)\n    print(float(actual) == Approx(float(expected), **settings))",
    "method": "Слева стоит обычное число, оно не умеет сравниваться с Approx, поэтому Python вызывает метод __eq__ правого объекта. Параметр abs закрывает собой встроенную функцию, поэтому внутри берём её из модуля builtins.",
    "tests": [
     {
      "input": "3\n0.30000000000000004 0.3\n3.14 3.2\n0 0",
      "expected": "True\nFalse\nTrue"
     },
     {
      "input": "3\n103 100 abs=5\n103 100 rel=0.01\n103 100 rel=0.01 abs=5",
      "expected": "True\nFalse\nTrue"
     },
     {
      "input": "2\n1000000.5 1000000\n1000002 1000000",
      "expected": "True\nFalse"
     }
    ]
   },
   {
    "q": "Смоделируйте ключи --lf и --ff. Известно, какие тесты упали в прошлый раз. Ключ --lf запускает только упавшие, а если таких нет среди текущих тестов — все. Ключ --ff запускает сначала упавшие, потом остальные. Без ключа порядок обычный. Ключ -x останавливает прогон после первого теста, который упал сейчас.\n\nВходные данные:\nСтрока 1 — имена всех тестов через пробел в обычном порядке (от 1 до 50).\nСтрока 2 — имена упавших в прошлый раз через пробел или знак «-», если таких нет. Возможны уже удалённые тесты.\nСтрока 3 — имена тестов, которые сломаны сейчас, через пробел или знак «-», если таких нет.\nСтрока 4 — ключи через пробел: любые из --lf, --ff, -x, или знак «-», если ключей нет. Ключи --lf и --ff вместе не встречаются.\n\nВыходные данные:\nПервая строка — имена выполненных тестов через пробел в порядке запуска. Вторая строка — «failed: X, passed: Y».",
    "lang": "python",
    "starter": "",
    "solution": "tests = input().split()\nlast_failed = set(input().split())\nbroken = set(input().split())\noptions = input().split()\n\nbefore = [name for name in tests if name in last_failed]\nothers = [name for name in tests if name not in last_failed]\nif \"--lf\" in options and before:\n    order = before\nelif \"--ff\" in options:\n    order = before + others\nelse:\n    order = tests\n\ndone = []\nfor name in order:\n    done.append(name)\n    if name in broken and \"-x\" in options:\n        break\nfailed = sum(name in broken for name in done)\nprint(\" \".join(done))\nprint(f\"failed: {failed}, passed: {len(done) - failed}\")",
    "method": "Список before строим по порядку текущих тестов, тогда удалённые тесты исчезают сами. Сочетание --ff -x удобно при починке: если старая ошибка жива, вы узнаете об этом сразу.",
    "tests": [
     {
      "input": "a b c d\nc gone\nc d\n-",
      "expected": "a b c d\nfailed: 2, passed: 2"
     },
     {
      "input": "a b c d\nc d\nd\n--ff -x",
      "expected": "c d\nfailed: 1, passed: 1"
     },
     {
      "input": "a b c\ngone\n-\n--lf",
      "expected": "a b c\nfailed: 0, passed: 3"
     }
    ]
   },
   {
    "q": "Напишите отбор тестов по выражению, как ключ -k. Выражение состоит из слов (буквы, цифры, подчёркивания), слов and, or, not и круглых скобок. Слово истинно, если оно встречается внутри имени теста без учёта регистра. Сначала выполняется not, потом and, потом or.\n\nВходные данные:\nСтрока 1 — выражение, в нём нет ошибок. Строка 2 — целое число n (от 1 до 100). Дальше n строк — имена тестов.\n\nВыходные данные:\nПодходящие имена в исходном порядке, по одному в строке. Последняя строка — «N selected, M deselected».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nexpression = input()\ntests = [input() for _ in range(int(input()))]\n\ndef matches(name):\n    def value(found):\n        word = found.group()\n        if word in (\"and\", \"or\", \"not\"):\n            return word\n        return str(word.lower() in name.lower())\n    return eval(re.sub(r\"\\w+\", value, expression))\n\nselected = [name for name in tests if matches(name)]\nfor name in selected:\n    print(name)\nprint(f\"{len(selected)} selected, {len(tests) - len(selected)} deselected\")",
    "method": "Каждое слово выражения заменяем на True или False, а слова and, or, not оставляем. Получается обычное выражение Python, которое вычисляет eval. Это безопасно, потому что после замены в строке остаются только наши слова и скобки.",
    "tests": [
     {
      "input": "limit or negative\n3\ntest_small_order\ntest_limit_gets_discount\ntest_negative_total",
      "expected": "test_limit_gets_discount\ntest_negative_total\n2 selected, 1 deselected"
     },
     {
      "input": "cart and not (slow or db)\n4\nTestCart::test_add\nTestCart::test_save_db\ntest_slow_cart\ntest_user",
      "expected": "TestCart::test_add\n1 selected, 3 deselected"
     },
     {
      "input": "not test\n2\ntest_a\nTestB::test_b",
      "expected": "0 selected, 2 deselected"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Как выглядит простой тест в pytest?",
    "o": [
     "Класс, который наследует pytest.Test",
     "Функция test_... с обычным assert",
     "Функция main с вызовом pytest.run",
     "Метод check с декоратором"
    ],
    "a": 1,
    "e": "Классы и особые методы не нужны: pytest находит функции по имени и сам объясняет assert."
   },
   {
    "q": "Какой файл pytest найдёт сам?",
    "o": [
     "tests.py",
     "cart_test.py",
     "testcart.py",
     "cart_tests.py"
    ],
    "a": 1,
    "e": "Подходят шаблоны test_*.py и *_test.py."
   },
   {
    "q": "В отчёте строка «E + where 1000 = discount(1000)». О чём она?",
    "o": [
     "Тест ждал число 1000",
     "Вызов discount(1000) вернул 1000",
     "Функция вызвана тысячу раз",
     "Ошибка в строке номер 1000"
    ],
    "a": 1,
    "e": "pytest показывает, откуда взялось значение в выражении: его вернул указанный вызов."
   },
   {
    "q": "Как проверить, что функция выбрасывает KeyError?",
    "o": [
     "with pytest.raises(KeyError): function()",
     "assert function() == KeyError",
     "assert KeyError in function()",
     "pytest.error(KeyError, function())"
    ],
    "a": 0,
    "e": "Вызов ставят внутрь блока with pytest.raises с точным классом исключения."
   },
   {
    "q": "Какое сравнение вернёт True?",
    "o": [
     "0.1 + 0.2 == 0.3",
     "3.14 == pytest.approx(3.2)",
     "103 == pytest.approx(100, rel=0.01)",
     "103 == pytest.approx(100, abs=5)"
    ],
    "a": 3,
    "e": "Разница 3 не превышает abs=5. При rel=0.01 допуск равен одному, этого мало."
   },
   {
    "q": "Что делает pytest -k \"cart and not slow\"?",
    "o": [
     "Берёт тесты, в имени которых есть cart и нет slow",
     "Запускает файл cart и пропускает файл slow",
     "Ищет тесты с метками cart и slow",
     "Сортирует тесты от быстрых к медленным"
    ],
    "a": 0,
    "e": "Ключ -k отбирает по кускам имени и понимает and, or, not."
   },
   {
    "q": "Как запустить один метод класса TestCart?",
    "o": [
     "pytest test_cart.TestCart.test_add",
     "pytest test_cart.py/TestCart/test_add",
     "pytest test_cart.py::TestCart::test_add",
     "pytest --only TestCart.test_add"
    ],
    "a": 2,
    "e": "Части адреса в pytest разделяют двумя двоеточиями."
   },
   {
    "q": "Почему класс TestUser с методом __init__ не попал в отчёт?",
    "o": [
     "Имя класса должно заканчиваться на Test",
     "pytest пропускает тестовые классы с __init__",
     "Класс должен наследовать TestCase",
     "В классе может быть только один метод"
    ],
    "a": 1,
    "e": "Тестовый класс нужен лишь для группировки. Подготовку данных делают иначе, её изучим в уроке о фикстурах."
   },
   {
    "q": "Тесты проверяют пакет shop, и pytest пишет No module named 'shop'. Что попробовать?",
    "o": [
     "Переименовать shop в test_shop",
     "Удалить файл pytest.ini",
     "Запустить python -m pytest из корня проекта",
     "Добавить ключ -x"
    ],
    "a": 2,
    "e": "Форма python -m добавляет текущую папку в путь импорта, и пакет находится."
   },
   {
    "q": "Какой код завершения будет, если не найдено ни одного теста?",
    "o": [
     "5",
     "0",
     "1",
     "4"
    ],
    "a": 0,
    "e": "Ноль означает успех, а прогон без тестов успехом не считается, поэтому для него есть отдельный код 5."
   }
  ]
 },
 {
  "id": "ts-3-2",
  "body": "## Один тест — много данных\nФункцию оценки нужно проверить на границах: 0, 59, 60, 89, 90. Писать пять почти одинаковых тестов скучно, а цикл внутри одного теста остановится на первой неудаче. В unittest эту задачу решает `subTest`. В pytest есть более сильное средство — **параметризация**: одна функция превращается в несколько настоящих тестов, каждый со своим именем и своим результатом.\n\nТакой подход называют **Parametric Testing**: логика проверки написана один раз, а меняются только данные. Новый случай — это новая строка в таблице, а не новый тест.\n\n## pytest.mark.parametrize\nНад функцией ставят декоратор `@pytest.mark.parametrize`. Первый аргумент — строка с именами параметров, второй — список значений. Функция принимает параметры с такими же именами.\n```python\nimport pytest\n\ndef grade(points):\n    if points >= 90:\n        return \"excellent\"\n    if points >= 60:\n        return \"pass\"\n    return \"fail\"\n\n@pytest.mark.parametrize(\"points, expected\", [\n    (0, \"fail\"),\n    (59, \"fail\"),\n    (60, \"pass\"),\n    (89, \"pass\"),\n    (90, \"excellent\"),\n])\ndef test_grade(points, expected):\n    assert grade(points) == expected\n```\nЗапуск `pytest -v` покажет пять отдельных тестов:\n```text\ntest_grade.py::test_grade[0-fail] PASSED                                 [ 20%]\ntest_grade.py::test_grade[59-fail] PASSED                                [ 40%]\ntest_grade.py::test_grade[60-pass] PASSED                                [ 60%]\ntest_grade.py::test_grade[89-pass] PASSED                                [ 80%]\ntest_grade.py::test_grade[90-excellent] PASSED                           [100%]\n```\nЕсли один случай упадёт, остальные всё равно выполнятся. В отчёте будут видны значения параметров, например `points = 90, expected = 'excellent'`.\n\nКогда параметр один, скобки вокруг значений не нужны:\n```python\nimport pytest\n\n@pytest.mark.parametrize(\"text\", [\"\", \"abc\", \"12a\", \"-\"])\ndef test_wrong_number_is_rejected(text):\n    with pytest.raises(ValueError):\n        int(text)\n```\nЕсли число имён и число значений в строке не совпадает, pytest сообщит об этом ещё до запуска: `the number of names (2) ... must be equal to the number of values (3)`.\n\n### Что выносить в таблицу\nВ таблице хорошо смотрятся случаи с **одинаковой** проверкой: вход и ожидаемый ответ. Если для половины строк нужен `assert`, а для другой `pytest.raises`, сделайте два теста. Условие `if` внутри параметризованного теста — знак, что в нём смешаны разные проверки.\n\nТаблицу удобно составлять по правилам из второго урока: один пример на каждый класс эквивалентности и обе стороны каждой границы.\n\n### Сочетания параметров\nДва декоратора друг над другом дают **все сочетания** значений:\n```python\nimport pytest\n\n@pytest.mark.parametrize(\"size\", [\"S\", \"M\"])\n@pytest.mark.parametrize(\"color\", [\"red\", \"blue\", \"green\"])\ndef test_label(size, color):\n    label = f\"{color}-{size}\"\n    assert label.startswith(color) and label.endswith(size)\n```\nПолучится 2 * 3 = 6 тестов: `test_label[red-S]`, `test_label[red-M]`, `test_label[blue-S]`, `test_label[blue-M]`, `test_label[green-S]`, `test_label[green-M]`. Имя начинается с нижнего декоратора, а быстрее всего меняется верхний. Будьте осторожны: три списка по десять значений — это уже тысяча тестов.\n\n## Идентификаторы\nТекст в квадратных скобках — **идентификатор** случая (id). Для чисел, строк, `True`, `False` и `None` pytest берёт само значение, а части соединяет дефисом. Для списков, словарей и объектов он пишет имя параметра и номер, например `user0`, `user1`. По такому имени ничего не понять.\n\nПонятные имена задают двумя способами. Первый — параметр `ids` со списком имён. Второй — обёртка `pytest.param(..., id=\"имя\")` вокруг одного случая:\n```python\nimport pytest\n\n@pytest.mark.parametrize(\"cart, expected\", [\n    pytest.param([], 0, id=\"empty\"),\n    pytest.param([100], 100, id=\"one-item\"),\n    pytest.param([100, 250], 350, id=\"two-items\"),\n])\ndef test_total(cart, expected):\n    assert sum(cart) == expected\n```\nВ отчёте будут имена `test_total[empty]`, `test_total[one-item]`, `test_total[two-items]`. По полному адресу можно запустить один случай. Кавычки обязательны: квадратные скобки имеют для оболочки особый смысл.\n```bash\npytest \"test_cart.py::test_total[two-items]\"\npytest -k empty\n```\nКириллицу в идентификаторах pytest печатает кодами вида `\\u043f`, поэтому имена случаев пишите латиницей.\n\n## Markers: метки тестов\n**Маркер** (метка) — это ярлык на тесте. Его ставят декоратором `@pytest.mark.имя`. Одни метки встроены и меняют поведение: `parametrize`, `skip`, `skipif`, `xfail`. Другие вы придумываете сами, чтобы отбирать тесты.\n\n### Skip: пропустить\nМетка `skip` говорит: этот тест сейчас не запускать. Метка `skipif` пропускает по условию. Причину `reason` пишите всегда: через месяц никто не вспомнит, почему тест выключен.\n```python\nimport sys\nimport pytest\n\n@pytest.mark.skip(reason=\"ждём новую версию API\")\ndef test_new_api():\n    assert False\n\n@pytest.mark.skipif(sys.platform != \"win32\", reason=\"только для Windows\")\ndef test_windows_path():\n    assert \"\\\\\" in r\"C:\\data\"\n```\nИногда причина выясняется только во время работы. Тогда внутри теста вызывают `pytest.skip(\"нет сети\")`.\n\nВ отчёте `-v` появится слово `SKIPPED`, в коротком — буква `s`. Ключ `-rs` добавляет список причин:\n```text\nSKIPPED [1] test_api.py:4: ждём новую версию API\nSKIPPED [1] test_api.py:8: только для Windows\n```\n\n### Xfail: ожидаемая неудача\nМетка `xfail` (expected failure) означает: мы знаем, что тест падает, и это пока нормально. Пример — найденная, но ещё не исправленная ошибка. В отличие от `skip`, тест **запускается**.\n```python\nimport pytest\n\ndef count_words(text):\n    return len(text.split(\" \"))\n\n@pytest.mark.xfail(reason=\"ошибка 17: двойные пробелы\")\ndef test_double_space():\n    assert count_words(\"a  b\") == 2\n\nprint(count_words(\"a  b\"))      # 3 — ошибка действительно есть\n```\nВозможны два исхода:\n- тест упал, как и ждали: `XFAIL`, буква `x`, прогон остаётся зелёным;\n- тест неожиданно прошёл: `XPASS`, буква `X`. Значит, ошибку исправили, и метку пора убрать.\n\nЧтобы про это не забыть, добавьте `strict=True`: тогда неожиданный успех станет неудачей `FAILED` с пояснением `[XPASS(strict)]`. Включить строгость для всех тестов сразу можно строкой `xfail_strict = true` в настройках. Параметр `raises=ZeroDivisionError` уточняет, какого исключения ждём: при любом другом тест упадёт по-настоящему.\n\nМетку можно поставить и на один случай таблицы:\n```python\nimport pytest\n\n@pytest.mark.parametrize(\"text, expected\", [\n    (\"a b\", 2),\n    pytest.param(\"a  b\", 2, id=\"double-space\",\n                 marks=pytest.mark.xfail(reason=\"ошибка 17\")),\n])\ndef test_count_words(text, expected):\n    assert len(text.split(\" \")) == expected\n```\n\n> `skip` — «запускать бессмысленно», `xfail` — «запускаем и знаем, что сломано». Не прячьте под ними тесты, которые просто лень чинить.\n\n## Custom Markers: свои метки\nДопустим, часть тестов работает долго. Пометим их словом `slow`:\n```python\nimport time\nimport pytest\n\n@pytest.mark.slow\ndef test_big_report():\n    time.sleep(0.1)\n    assert sum(range(1000)) == 499500\n```\nОтбирают по меткам ключом `-m`. Он понимает `and`, `or`, `not`, как и `-k`, но смотрит на метки, а не на имя:\n```bash\npytest -m slow                       # только медленные\npytest -m \"not slow\"                 # всё, кроме медленных\npytest -m \"db and not slow\"          # с меткой db, но без slow\n```\nТак делают быстрый прогон перед каждой отправкой кода и полный — раз в день.\n\n### Регистрация меток\nЕсли метка нигде не описана, pytest предупредит: `Unknown pytest.mark.slow - is this a typo?` Метки перечисляют в файле `pytest.ini` в корне проекта:\n```text\n[pytest]\naddopts = --strict-markers\nmarkers =\n    slow: медленные тесты\n    db: нужна база данных\n```\nПосле двоеточия идёт пояснение. Строка `addopts` содержит ключи, которые добавляются к каждому запуску. С ключом `--strict-markers` незнакомая метка становится ошибкой. Это защищает от опечаток: тест с меткой `slwo` без такой проверки тихо попал бы в быстрый прогон. Список известных меток печатает `pytest --markers`.\n\n### Метка на класс и на файл\nМетка над классом действует на все его методы. Чтобы пометить весь файл, создают переменную `pytestmark`:\n```python\nimport pytest\n\npytestmark = pytest.mark.db              # на все тесты файла\n\n@pytest.mark.slow                        # на все методы класса\nclass TestReport:\n    def test_rows(self):                 # метки: db и slow\n        assert len([1, 2]) == 2\n\n    @pytest.mark.skip(reason=\"переделываем\")\n    def test_header(self):               # метки: db, slow и skip\n        assert False\n```\nМетки складываются: у теста есть свои, метки класса и метки файла.\n\n## Как это работает внутри\nДекоратор с параметрами — это функция, которая возвращает декоратор. Здесь он просто запоминает таблицу в атрибуте тестовой функции, а запускатель потом читает её:\n```python\ndef parametrize(rows):\n    def decorator(func):\n        func.rows = rows              # запомнить данные\n        return func                   # саму функцию не менять\n    return decorator\n\n@parametrize([(2, 4), (3, 9), (4, 15)])\ndef test_square(number, expected):\n    assert number ** 2 == expected\n\nfor row in test_square.rows:\n    try:\n        test_square(*row)\n        print(\"ok  \", row)\n    except AssertionError:\n        print(\"FAIL\", row)\n# ok   (2, 4)\n# ok   (3, 9)\n# FAIL (4, 15)\n```\nНастоящий pytest устроен сложнее, но идея та же: метки только хранят сведения, а решения принимает тот, кто запускает тесты.\n\n## Частые ошибки\n- **Имена в декораторе и в функции различаются.** Будет ошибка `function uses no argument 'b'`.\n- **Список имён вместо строки значений.** Для одного параметра пишут `[1, 2]`, для двух — `[(1, 2), (3, 4)]`.\n- **Ожидаемый ответ вычисляется в таблице** той же формулой, что в программе. Пишите готовые значения.\n- **Метка без скобок с причиной.** `@pytest.mark.skip` работает, но причину в отчёте никто не увидит.\n- **Изменяемые данные в таблице.** Список из таблицы создаётся один раз. Если тест его меняет, берите копию.\n\n## Итоги\n- `@pytest.mark.parametrize(\"a, b\", [(..., ...)])` превращает строки таблицы в отдельные тесты.\n- Два декоратора дают все сочетания значений.\n- Идентификаторы задают через `pytest.param(..., id=\"имя\")` или `ids=[...]`.\n- `skip` не запускает тест, `xfail` запускает и ждёт неудачи, `strict=True` не даёт забыть о починке.\n- Свои метки описывают в `pytest.ini`, а отбирают ключом `-m`.",
  "tasks": [
   {
    "q": "В проекте есть метки slow и network. Перед отправкой кода нужен быстрый прогон: без тестов с меткой slow и без тестов с меткой network. В конце отчёта должны быть причины пропущенных (skip) тестов.\n\nЧто нужно написать:\nОдну команду pytest с отбором по меткам и показом причин пропуска.",
    "lang": "bash",
    "starter": "",
    "solution": "pytest -m \"not slow and not network\" -rs",
    "method": "Ключ -m смотрит на метки, а -k смотрел бы на имена. Выражение с пробелами берут в кавычки. Ключ -rs просит добавить в конец отчёта список пропущенных тестов с причинами.",
    "tests": [
     {
      "check": "cmds.length === 1 && /^(python[\\d.]* -m )?pytest( |$)/.test(cmds[0].text) && /pytest .*-m/.test(cmds[0].text)",
      "label": "Запуск pytest с отбором по меткам"
     },
     {
      "check": "/-m ?\\(?(not slow and not network|not network and not slow|not \\((slow or network|network or slow)\\))\\)?( |$)/.test(cmds[0].text)",
      "label": "Исключены обе метки"
     },
     {
      "check": "/(^| )-r ?[a-zA-Z]*[sAa][a-zA-Z]*( |$)/.test(cmds[0].text)",
      "label": "Показаны причины пропуска"
     }
    ]
   },
   {
    "q": "Напишите файл pytest.ini для проекта. В нём нужно описать две свои метки: slow и db, каждую с любым пояснением. Незнакомая метка должна быть ошибкой.\n\nЧто нужно написать:\nСодержимое pytest.ini: раздел [pytest], строку addopts с ключом --strict-markers и список markers из двух меток, по одной в строке с отступом.",
    "lang": "text",
    "starter": "[pytest]",
    "solution": "[pytest]\naddopts = --strict-markers\nmarkers =\n    slow: медленные тесты\n    db: нужна база данных",
    "method": "Значение markers занимает несколько строк, поэтому каждая метка пишется с отступом. После имени идут двоеточие и пояснение. Ключ --strict-markers превращает опечатку в ошибку ещё до запуска тестов.",
    "tests": [
     {
      "check": "lines[0] === \"[pytest]\" && /^(addopts\\s*=.*--strict-markers.*|strict_markers\\s*=\\s*true)$/im.test(code)",
      "label": "Раздел и строгая проверка меток"
     },
     {
      "check": "/^markers\\s*=(?:[^\\n]*\\n(?:[ \\t]+\\S[^\\n]*\\n)*[ \\t]+|[ \\t]*)slow\\s*:\\s*\\S/m.test(code)",
      "label": "Описана метка slow"
     },
     {
      "check": "/^markers\\s*=(?:[^\\n]*\\n(?:[ \\t]+\\S[^\\n]*\\n)*[ \\t]+|[ \\t]*)db\\s*:\\s*\\S/m.test(code)",
      "label": "Описана метка db"
     }
    ]
   },
   {
    "q": "Замените три одинаковых теста одним параметризованным. Названия параметров: text и expected.\n\ndef test_a():\n    assert slug(\"Hello\") == \"hello\"\ndef test_b():\n    assert slug(\"My Cat\") == \"my-cat\"\ndef test_c():\n    assert slug(\"\") == \"\"\n\nЧто нужно написать:\nДекоратор @pytest.mark.parametrize с тремя строками таблицы и функцию test_slug(text, expected) с одной проверкой. Строку import pytest и функцию slug писать не нужно.",
    "lang": "text",
    "starter": "",
    "solution": "@pytest.mark.parametrize(\"text, expected\", [\n    (\"Hello\", \"hello\"),\n    (\"My Cat\", \"my-cat\"),\n    (\"\", \"\"),\n])\ndef test_slug(text, expected):\n    assert slug(text) == expected",
    "method": "Повторялась сама проверка, менялись только данные — их и выносим в таблицу. Имена в строке декоратора должны точно совпадать с параметрами функции.",
    "tests": [
     {
      "check": "/^@pytest\\.mark\\.parametrize\\(\\s*([\"']text\\s*,\\s*expected[\"']|[\\[(]\\s*[\"']text[\"']\\s*,\\s*[\"']expected[\"']\\s*[\\])])\\s*,/m.test(code)",
      "label": "Декоратор с именами параметров"
     },
     {
      "check": "/[\"']Hello[\"']\\s*,\\s*[\"']hello[\"']/.test(code) && /[\"']My Cat[\"']\\s*,\\s*[\"']my-cat[\"']/.test(code) && /(\"\"|'')\\s*,\\s*(\"\"|'')/.test(code)",
      "label": "В таблице все три случая"
     },
     {
      "check": "/\\]\\s*,?\\s*\\)\\s*\\ndef test_slug\\(\\s*(text\\s*,\\s*expected|expected\\s*,\\s*text)\\s*\\)\\s*:\\s*assert\\s+(slug\\(\\s*text\\s*\\)\\s*==\\s*expected|expected\\s*==\\s*slug\\(\\s*text\\s*\\))\\s*$/.test(code.trim())",
      "label": "Функция с одной проверкой"
     }
    ]
   },
   {
    "q": "Поставьте метки двум тестам. Тест test_export проверяет ещё не исправленную ошибку: он должен запускаться, ожидаемо падать, а если вдруг пройдёт — стать неудачей. Тест test_mail запускать сейчас нельзя: почтовый сервер отключён.\n\ndef test_export():\n    assert export([]) == \"\"\n\ndef test_mail():\n    assert send(\"anna\")\n\nЧто нужно написать:\nОбе функции без изменений, над каждой — подходящий декоратор pytest с параметром reason (текст любой). Строку import pytest писать не нужно.",
    "lang": "text",
    "starter": "def test_export():\n    assert export([]) == \"\"\n\ndef test_mail():\n    assert send(\"anna\")",
    "solution": "@pytest.mark.xfail(reason=\"ошибка 21: пустой список\", strict=True)\ndef test_export():\n    assert export([]) == \"\"\n\n@pytest.mark.skip(reason=\"почтовый сервер отключён\")\ndef test_mail():\n    assert send(\"anna\")",
    "method": "Известная ошибка — это xfail: тест продолжает работать и сообщит, когда её исправят. Параметр strict=True превращает неожиданный успех в неудачу. Тест без сервера бессмысленно запускать, поэтому ему нужен skip.",
    "tests": [
     {
      "check": "/@pytest\\.mark\\.xfail\\([^\\n]*reason\\s*=\\s*[\"'][^\"'\\n]+[\"'][^\\n]*\\)\\s*\\ndef test_export\\(\\):/.test(code)",
      "label": "Над test_export стоит xfail с причиной"
     },
     {
      "check": "/@pytest\\.mark\\.xfail\\([^\\n]*strict\\s*=\\s*True[^\\n]*\\)\\s*\\ndef test_export\\(\\):/.test(code)",
      "label": "Неожиданный успех станет неудачей"
     },
     {
      "check": "/@pytest\\.mark\\.skip\\(\\s*(reason\\s*=\\s*)?[\"'][^\"'\\n]+[\"']\\s*\\)\\s*\\ndef test_mail\\(\\):/.test(code)",
      "label": "Над test_mail стоит skip с причиной"
     }
    ]
   },
   {
    "q": "Составьте таблицу случаев. Билет в музей стоит: до 7 лет — 0, от 7 до 17 включительно — 150, от 18 до 64 — 300, от 65 — 200. Допишите CASES: верная функция должна пройти все случаи, каждая испорченная — провалить хотя бы один.\n\nВходные данные:\nОдна строка — вариант функции: good, child7, teen17, adult64 или flat.\n\nВыходные данные:\nОдна строка: «passed», если прошли все случаи, иначе «failed». Если случаев меньше шести, заготовка напишет «мало случаев».",
    "lang": "python",
    "starter": "def make(a, b, c, senior=200):\n    def price(age):\n        if age < a:\n            return 0\n        if age < b:\n            return 150\n        if age < c:\n            return 300\n        return senior\n    return price\n\nprice = {\"good\": make(7, 18, 65), \"child7\": make(8, 18, 65), \"teen17\": make(7, 17, 65),\n         \"adult64\": make(7, 18, 64), \"flat\": make(7, 18, 65, 300)}[input()]\n\nCASES = [\n    (0, 0),\n    (30, 300),\n    # допишите строки (возраст, цена)\n]\n\ndef test_price(age, expected):\n    assert price(age) == expected\n\nif len(CASES) < 6:\n    print(\"мало случаев\")\nelse:\n    failed = 0\n    for row in CASES:\n        try:\n            test_price(*row)\n        except AssertionError:\n            failed += 1\n    print(\"failed\" if failed else \"passed\")",
    "solution": "def make(a, b, c, senior=200):\n    def price(age):\n        if age < a:\n            return 0\n        if age < b:\n            return 150\n        if age < c:\n            return 300\n        return senior\n    return price\n\nprice = {\"good\": make(7, 18, 65), \"child7\": make(8, 18, 65), \"teen17\": make(7, 17, 65),\n         \"adult64\": make(7, 18, 64), \"flat\": make(7, 18, 65, 300)}[input()]\n\nCASES = [\n    (0, 0),\n    (6, 0),\n    (7, 150),\n    (17, 150),\n    (18, 300),\n    (30, 300),\n    (64, 300),\n    (65, 200),\n]\n\ndef test_price(age, expected):\n    assert price(age) == expected\n\nif len(CASES) < 6:\n    print(\"мало случаев\")\nelse:\n    failed = 0\n    for row in CASES:\n        try:\n            test_price(*row)\n        except AssertionError:\n            failed += 1\n    print(\"failed\" if failed else \"passed\")",
    "method": "Ошибки живут на границах, поэтому для каждой границы берём две соседние точки: 6 и 7, 17 и 18, 64 и 65. Случай из середины, например 30, ни одного испорченного варианта не ловит.",
    "tests": [
     {
      "input": "good",
      "expected": "passed"
     },
     {
      "input": "adult64",
      "expected": "failed"
     },
     {
      "input": "teen17",
      "expected": "failed"
     }
    ]
   },
   {
    "q": "Постройте имена параметризованных тестов, как это делает pytest. Числа, строки, True, False и None пишутся как есть (через str), для остальных значений пишется имя параметра и номер строки таблицы, начиная с 0. Части соединяются дефисом.\n\nВходные данные:\nСтрока 1 — имя тестовой функции. Строка 2 — имена параметров через пробел (от 1 до 5). Строка 3 — целое число n (от 1 до 20). Дальше n строк — кортеж или список значений в записи Python, например (5, \"abc\", [1]). Превратить текст в значения помогает ast.literal_eval.\n\nВыходные данные:\nn строк вида имя[id]. Если число значений в строке таблицы не равно числу имён, выведите только одну строку: «ошибка: имён X, значений Y» для первой такой строки.",
    "lang": "python",
    "starter": "",
    "solution": "import ast\n\ntest = input()\nnames = input().split()\nrows = [ast.literal_eval(input()) for _ in range(int(input()))]\n\ndef part(name, value, index):\n    if value is None or isinstance(value, (int, float, str)):\n        return str(value)\n    return f\"{name}{index}\"\n\nwrong = [row for row in rows if len(row) != len(names)]\nif wrong:\n    print(f\"ошибка: имён {len(names)}, значений {len(wrong[0])}\")\nelse:\n    for index, row in enumerate(rows):\n        parts = [part(name, value, index) for name, value in zip(names, row)]\n        print(f\"{test}[{'-'.join(parts)}]\")",
    "method": "Тип bool — наследник int, поэтому отдельно перечислять его не нужно. Проверку длины делаем до печати: настоящий pytest тоже останавливается на этапе сбора и не запускает ни одного теста. Имена вида cart0 показывают, зачем нужен pytest.param с id.",
    "tests": [
     {
      "input": "test_total\ncart expected\n3\n([], 0)\n([100], 100)\n({\"a\": 1}, None)",
      "expected": "test_total[cart0-0]\ntest_total[cart1-100]\ntest_total[cart2-None]"
     },
     {
      "input": "test_grade\npoints expected\n2\n(59, \"fail\")\n(60, \"pass\", 1)",
      "expected": "ошибка: имён 2, значений 3"
     },
     {
      "input": "test_flag\nvalue\n2\n[True]\n[1.5]",
      "expected": "test_flag[True]\ntest_flag[1.5]"
     }
    ]
   },
   {
    "q": "Определите исход каждого теста по его метке. Возможны метки: none (нет метки), skip, xfail, strict (xfail с strict=True). Действительный результат: pass (тест прошёл бы) или fail (упал бы).\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). В следующих n строках — имя теста, метка и результат через пробел.\n\nВыходные данные:\nДля каждого теста строка «имя ИСХОД», где исход — PASSED, FAILED, SKIPPED, XFAIL или XPASS. Последняя строка — «прогон зелёный», если нет ни одного FAILED, иначе «прогон красный».",
    "lang": "python",
    "starter": "",
    "solution": "OUTCOMES = {\n    (\"none\", \"pass\"): \"PASSED\", (\"none\", \"fail\"): \"FAILED\",\n    (\"skip\", \"pass\"): \"SKIPPED\", (\"skip\", \"fail\"): \"SKIPPED\",\n    (\"xfail\", \"pass\"): \"XPASS\", (\"xfail\", \"fail\"): \"XFAIL\",\n    (\"strict\", \"pass\"): \"FAILED\", (\"strict\", \"fail\"): \"XFAIL\",\n}\n\ngreen = True\nfor _ in range(int(input())):\n    name, mark, result = input().split()\n    outcome = OUTCOMES[mark, result]\n    green = green and outcome != \"FAILED\"\n    print(name, outcome)\nprint(\"прогон зелёный\" if green else \"прогон красный\")",
    "method": "Таблица в словаре нагляднее цепочки if. Обратите внимание на строку strict и pass: исправленная ошибка делает прогон красным, и это напоминание убрать метку.",
    "tests": [
     {
      "input": "4\ntest_a none pass\ntest_b skip fail\ntest_c xfail fail\ntest_d xfail pass",
      "expected": "test_a PASSED\ntest_b SKIPPED\ntest_c XFAIL\ntest_d XPASS\nпрогон зелёный"
     },
     {
      "input": "2\ntest_a strict pass\ntest_b strict fail",
      "expected": "test_a FAILED\ntest_b XFAIL\nпрогон красный"
     },
     {
      "input": "1\ntest_a none fail",
      "expected": "test_a FAILED\nпрогон красный"
     }
    ]
   },
   {
    "q": "Постройте все сочетания для нескольких декораторов parametrize, стоящих друг над другом. Имя случая начинается со значения нижнего декоратора, дальше идут значения вверх по порядку. Быстрее всего меняется верхний декоратор.\n\nВходные данные:\nСтрока 1 — имя теста. Строка 2 — целое число k (от 1 до 5), число декораторов. Дальше k строк сверху вниз: значения декоратора через пробел (от 1 до 10 слов).\n\nВыходные данные:\nПервая строка — число тестов. Затем имена вида test[a-b] в порядке запуска, но не больше 8 первых. Если тестов больше 8, последней строкой выведите три точки.",
    "lang": "python",
    "starter": "",
    "solution": "from itertools import product\n\ntest = input()\ndecorators = [input().split() for _ in range(int(input()))]\nrows = list(product(*reversed(decorators)))\nprint(len(rows))\nfor row in rows[:8]:\n    print(f\"{test}[{'-'.join(row)}]\")\nif len(rows) > 8:\n    print(\"...\")",
    "method": "Функция product перебирает сочетания так, что быстрее всего меняется последний список. Поэтому декораторы разворачиваем: нижний становится первым, верхний последним. Число тестов — произведение длин, оно растёт очень быстро.",
    "tests": [
     {
      "input": "test_label\n2\nS M\nred blue green",
      "expected": "6\ntest_label[red-S]\ntest_label[red-M]\ntest_label[blue-S]\ntest_label[blue-M]\ntest_label[green-S]\ntest_label[green-M]"
     },
     {
      "input": "test_one\n1\na b",
      "expected": "2\ntest_one[a]\ntest_one[b]"
     },
     {
      "input": "test_big\n3\n1 2 3\nx y\np q",
      "expected": "12\ntest_big[p-x-1]\ntest_big[p-x-2]\ntest_big[p-x-3]\ntest_big[p-y-1]\ntest_big[p-y-2]\ntest_big[p-y-3]\ntest_big[q-x-1]\ntest_big[q-x-2]\n..."
     }
    ]
   },
   {
    "q": "Напишите свой декоратор parametrize. Запись parametrize(names, rows) получает строку имён через запятую и список кортежей. Декорированная функция при вызове без аргументов должна выполнить исходный тест для каждой строки, передавая значения по именам, и напечатать результаты. Сама таблица и тест уже есть в заготовке.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). В следующих n строках — текст и ожидаемое число слов через точку с запятой. Текст может быть пустым.\n\nВыходные данные:\nДля каждой строки таблицы «имя[номер] ok» или «имя[номер] FAIL: text=..., expected=...», где номер идёт с 0, а значения показаны через repr. Последняя строка — «X passed, Y failed».",
    "lang": "python",
    "starter": "def parametrize(names, rows):\n    ...\n\ntable = []\nfor _ in range(int(input())):\n    text, expected = input().split(\";\")\n    table.append((text, int(expected)))\n\n@parametrize(\"text, expected\", table)\ndef test_count_words(expected, text):\n    assert len(text.split(\" \")) == expected\n\ntest_count_words()",
    "solution": "import functools\n\ndef parametrize(names, rows):\n    keys = [name.strip() for name in names.split(\",\")]\n\n    def decorator(func):\n        @functools.wraps(func)\n        def run():\n            failed = 0\n            for index, row in enumerate(rows):\n                values = dict(zip(keys, row))\n                label = f\"{func.__name__}[{index}]\"\n                try:\n                    func(**values)\n                    print(label, \"ok\")\n                except AssertionError:\n                    failed += 1\n                    shown = \", \".join(f\"{key}={value!r}\" for key, value in values.items())\n                    print(f\"{label} FAIL: {shown}\")\n            print(f\"{len(rows) - failed} passed, {failed} failed\")\n        return run\n    return decorator\n\ntable = []\nfor _ in range(int(input())):\n    text, expected = input().split(\";\")\n    table.append((text, int(expected)))\n\n@parametrize(\"text, expected\", table)\ndef test_count_words(expected, text):\n    assert len(text.split(\" \")) == expected\n\ntest_count_words()",
    "method": "Параметры в функции стоят в другом порядке, поэтому распаковка по месту дала бы неверный результат. Словарь из имён и значений передаём через две звёздочки. Внешняя функция принимает настройки, средняя — тест, внутренняя запускает его для всех строк.",
    "tests": [
     {
      "input": "2\na b;2\na  b;2",
      "expected": "test_count_words[0] ok\ntest_count_words[1] FAIL: text='a  b', expected=2\n1 passed, 1 failed"
     },
     {
      "input": "1\n;0",
      "expected": "test_count_words[0] FAIL: text='', expected=0\n0 passed, 1 failed"
     },
     {
      "input": "3\nчай;1\nчай и мёд;3\nодин два;2",
      "expected": "test_count_words[0] ok\ntest_count_words[1] ok\ntest_count_words[2] ok\n3 passed, 0 failed"
     }
    ]
   },
   {
    "q": "Соберите метки тестов и отберите нужные. Метки складываются: у теста есть свои, метки его класса и метки файла. Незнакомая метка — ошибка, как при ключе --strict-markers.\n\nВходные данные:\nСтрока 1 — описанные метки через пробел. Строка 2 — целое число m (от 1 до 30) — число описаний. Дальше m строк вида «адрес: метки через пробел», где адрес — файл, файл::Класс, файл::функция или файл::Класс::метод. Тест — это адрес, у которого последняя часть начинается с test_ и перед ней есть файл. Меток после двоеточия может не быть. Последняя строка — метка для отбора или «not метка».\n\nВыходные данные:\nЕсли встретилась неописанная метка, выведите одну строку «неизвестная метка: ИМЯ» (первую по порядку ввода). Иначе для каждого подходящего теста строку «адрес: метки» в порядке ввода, метки через пробел по алфавиту. Если подходящих тестов нет, выведите «ничего не выбрано».",
    "lang": "python",
    "starter": "",
    "solution": "known = set(input().split())\nmarks = {}\nunknown = []\nfor _ in range(int(input())):\n    address, _, text = input().rpartition(\":\")\n    marks[address] = text.split()\n    unknown += [mark for mark in marks[address] if mark not in known]\n*negative, wanted = input().split()\n\ndef all_marks(address):\n    parts = address.split(\"::\")\n    found = set()\n    for size in range(1, len(parts) + 1):\n        found |= set(marks.get(\"::\".join(parts[:size]), []))\n    return sorted(found)\n\nif unknown:\n    print(\"неизвестная метка:\", unknown[0])\nelse:\n    lines = []\n    for address in marks:\n        if \"::\" not in address or not address.split(\"::\")[-1].startswith(\"test_\"):\n            continue\n        found = all_marks(address)\n        if (wanted in found) != bool(negative):\n            lines.append(f\"{address}: {' '.join(found)}\".rstrip())\n    print(\"\\n\".join(lines) or \"ничего не выбрано\")",
    "method": "Для адреса a.py::TestB::test_c проверяем три уровня: a.py, a.py::TestB и полный адрес. Метод rpartition режет по последнему двоеточию, поэтому двоеточия внутри адреса не мешают. Сравнение с bool(negative) обрабатывает обычный и обратный отбор одной строкой.",
    "tests": [
     {
      "input": "slow db\n5\ntest_a.py: db\ntest_a.py::TestReport: slow\ntest_a.py::TestReport::test_rows:\ntest_a.py::test_fast:\ntest_b.py::test_sum:\nslow",
      "expected": "test_a.py::TestReport::test_rows: db slow"
     },
     {
      "input": "slow db\n4\ntest_a.py: db\ntest_a.py::test_one: slow\ntest_a.py::test_two:\ntest_b.py::test_three:\nnot slow",
      "expected": "test_a.py::test_two: db\ntest_b.py::test_three:"
     },
     {
      "input": "slow\n2\ntest_a.py::test_one: slwo\ntest_a.py::test_two: slow\nslow",
      "expected": "неизвестная метка: slwo"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Сколько тестов создаст parametrize с таблицей из пяти строк?",
    "o": [
     "Один тест с пятью проверками",
     "Пять отдельных тестов",
     "Десять тестов",
     "Столько, сколько параметров"
    ],
    "a": 1,
    "e": "Каждая строка таблицы — самостоятельный тест со своим именем и результатом."
   },
   {
    "q": "Чем параметризация лучше цикла внутри теста?",
    "o": [
     "Работает без функции assert",
     "Не требует ожидаемых значений",
     "Падение одного случая не скрывает остальные",
     "Сама придумывает данные"
    ],
    "a": 2,
    "e": "Цикл остановится на первой неудаче, а параметризованные случаи независимы."
   },
   {
    "q": "Что получится из двух декораторов: 3 значения и 4 значения?",
    "o": [
     "4 теста",
     "7 тестов",
     "34 теста",
     "12 тестов"
    ],
    "a": 3,
    "e": "Декораторы дают все сочетания, то есть 3 * 4."
   },
   {
    "q": "Как задать понятное имя одному случаю?",
    "o": [
     "pytest.name(\"small\", 1, 2)",
     "pytest.param(1, 2, id=\"small\")",
     "(1, 2, \"small\")",
     "pytest.id(\"small\")(1, 2)"
    ],
    "a": 1,
    "e": "Обёртка pytest.param принимает значения случая и его идентификатор."
   },
   {
    "q": "Чем xfail отличается от skip?",
    "o": [
     "Ничем, это синонимы",
     "xfail нельзя поставить на класс",
     "xfail запускает тест, а skip нет",
     "skip делает прогон красным"
    ],
    "a": 2,
    "e": "Тест с xfail выполняется и ожидаемо падает. Поэтому pytest заметит, если его починили."
   },
   {
    "q": "Тест с xfail(strict=True) неожиданно прошёл. Что будет?",
    "o": [
     "XPASS, прогон зелёный",
     "SKIPPED, прогон зелёный",
     "FAILED, прогон красный",
     "Ничего, метку уберут сами"
    ],
    "a": 2,
    "e": "Строгий режим заставляет обратить внимание: ошибка исправлена, метка больше не нужна."
   },
   {
    "q": "Чем -m отличается от -k?",
    "o": [
     "-m отбирает по файлам, -k по классам",
     "-m отбирает по меткам, -k по именам",
     "-m работает только с unittest",
     "-k понимает not, а -m нет"
    ],
    "a": 1,
    "e": "Оба ключа понимают and, or, not, но смотрят на разные вещи."
   },
   {
    "q": "Зачем нужен ключ --strict-markers?",
    "o": [
     "Запрещает использовать skip",
     "Ускоряет запуск помеченных тестов",
     "Делает незнакомую метку ошибкой",
     "Ставит метку всем тестам"
    ],
    "a": 2,
    "e": "Опечатка в имени метки иначе осталась бы только предупреждением."
   },
   {
    "q": "Где описывают свои метки?",
    "o": [
     "В файле markers.py",
     "В каждом тесте отдельно",
     "В переменной окружения",
     "В pytest.ini, в списке markers"
    ],
    "a": 3,
    "e": "В разделе [pytest] перечисляют метки с пояснениями, по одной в строке."
   },
   {
    "q": "Как запустить один случай test_total[empty]?",
    "o": [
     "pytest test_total(empty)",
     "pytest \"test_cart.py::test_total[empty]\"",
     "pytest -m \"test_total[empty]\"",
     "pytest test_cart.py --row empty"
    ],
    "a": 1,
    "e": "Идентификатор входит в адрес теста. Кавычки нужны из-за квадратных скобок."
   }
  ]
 },
 {
  "id": "ts-3-3",
  "body": "## Подготовка без setUp\nПочти каждому тесту что-то нужно: корзина с товарами, пользователь, открытая база. В unittest для этого есть `setUp`, но он один на весь класс и готовит сразу всё, даже если тесту нужна только часть. В pytest подготовку оформляют отдельными функциями — **фикстурами**. Тест сам перечисляет, какие фикстуры ему нужны, и получает только их.\n\n## Fixtures: первая фикстура\nФикстура — это функция с декоратором `@pytest.fixture`. Чтобы её получить, тест объявляет параметр **с таким же именем**:\n```python\nimport pytest\n\n@pytest.fixture\ndef cart():\n    return {\"чай\": 120, \"мёд\": 380}\n\ndef test_total(cart):\n    assert sum(cart.values()) == 500\n\ndef test_remove(cart):\n    del cart[\"мёд\"]\n    assert cart == {\"чай\": 120}\n```\nЧто делает pytest: видит параметр `cart`, ищет фикстуру с таким именем, вызывает её и передаёт результат в тест. Для каждого теста фикстура выполняется **заново**, поэтому удаление мёда во втором тесте никак не влияет на первый.\n\nВызывать фикстуру самому, как обычную функцию `cart()`, нельзя: pytest ответит `Fixture \"cart\" called directly`. Если ошибиться в имени параметра, в отчёте будет `fixture 'card' not found` и список доступных фикстур.\n\nТест может попросить сразу несколько фикстур: `def test_order(cart, user):`. По списку параметров видно, от чего он зависит. Это главное удобство по сравнению с `setUp`.\n\n### Фикстура, которая возвращает функцию\nИногда тесту нужно несколько похожих объектов. Тогда фикстура возвращает функцию-создатель:\n```python\nimport pytest\n\n@pytest.fixture\ndef make_user():\n    def create(name, role=\"client\"):\n        return {\"name\": name, \"role\": role}\n    return create\n\ndef test_admin_is_not_client(make_user):\n    admin = make_user(\"Аня\", role=\"admin\")\n    client = make_user(\"Боря\")\n    assert admin[\"role\"] != client[\"role\"]\n```\n\n## Yield Fixtures: подготовка и уборка\nЕсли после теста нужно прибраться, вместо `return` пишут `yield`. Всё до `yield` — подготовка, значение после слова `yield` получает тест, всё ниже — уборка:\n```python\nimport sqlite3\nimport pytest\n\n@pytest.fixture\ndef db():\n    connection = sqlite3.connect(\":memory:\")       # подготовка\n    connection.execute(\"CREATE TABLE users (name TEXT)\")\n    yield connection                               # здесь работает тест\n    connection.close()                             # уборка\n\ndef test_insert(db):\n    db.execute(\"INSERT INTO users VALUES ('Аня')\")\n    assert db.execute(\"SELECT COUNT(*) FROM users\").fetchone() == (1,)\n```\nВы уже знаете генераторы: функция с `yield` останавливается и потом продолжает с того же места. На этом всё и построено. Вот упрощённая схема работы pytest:\n```python\ndef db():\n    print(\"открыть\")\n    yield \"соединение\"\n    print(\"закрыть\")\n\nsteps = db()                 # создать генератор\nvalue = next(steps)          # выполнить подготовку: напечатает «открыть»\ntry:\n    print(\"тест получил\", value)\nfinally:\n    next(steps, None)        # доделать уборку: напечатает «закрыть»\n# открыть\n# тест получил соединение\n# закрыть\n```\nУборка выполняется, **даже если тест упал**. Если же сломалась подготовка, до `yield` дело не дошло, и убирать нечего: тест получит отметку `ERROR`, а не `FAILED`. Слово `yield` в фикстуре должно сработать ровно один раз.\n\n## Fixture Dependencies: фикстуры из фикстур\nФикстура может попросить другую фикстуру точно так же — параметром:\n```python\nimport pytest\n\n@pytest.fixture\ndef user():\n    return {\"name\": \"Аня\", \"balance\": 1000}\n\n@pytest.fixture\ndef cart(user):\n    return {\"owner\": user[\"name\"], \"items\": [\"чай\"]}\n\ndef test_cart_belongs_to_user(cart, user):\n    assert cart[\"owner\"] == user[\"name\"]\n```\npytest строит цепочку: сначала `user`, потом `cart`, затем тест. Внутри одного теста каждая фикстура создаётся **один раз**: `cart` и сам тест получили один и тот же объект `user`. Убираются фикстуры в обратном порядке: что создано последним, закрывается первым. Поэтому соединение с базой не закроется раньше таблицы, которая от него зависит.\n\nПорядок видно с ключом `--setup-show`:\n```text\n        SETUP    F user\n        SETUP    F cart (fixtures used: user)\n        test_cart.py::test_cart_belongs_to_user (fixtures used: cart, user) .\n        TEARDOWN F cart\n        TEARDOWN F user\n```\n\n## Fixture Scope: сколько живёт фикстура\nПо умолчанию фикстура создаётся для каждого теста. Если подготовка долгая, её можно выполнять реже. За это отвечает параметр `scope` — **область действия**:\n```python\nimport pytest\n\n@pytest.fixture(scope=\"module\")\ndef cities():\n    return (\"Минск\", \"Гомель\", \"Брест\")      # читаем один раз на файл\n\ndef test_count(cities):\n    assert len(cities) == 3\n```\nРазберём все значения.\n\n### Function Scope\n`scope=\"function\"` — значение по умолчанию. Новая фикстура на каждый тест. Самый безопасный вариант: тесты ничего не делят.\n\n### Class Scope\n`scope=\"class\"` — одна на класс с тестами. Все методы `TestCart` получат один объект. Для функции вне класса такая фикстура ведёт себя как обычная, `function`.\n\n### Module Scope\n`scope=\"module\"` — одна на файл. Подходит для данных, которые файл только читает.\n\n### Session Scope\n`scope=\"session\"` — одна на весь запуск pytest. Так поднимают то, что стартует долго: тестовый сервер, контейнер с базой. Есть ещё редкое значение `package` — на папку с тестами.\n\nПосмотрим на жизнь фикстур разных областей. Каждая печатает плюс при создании и минус при уборке:\n```text\ndef test_1(f, m, s): ...        S+ M+ F+  test_1  F-\ndef test_2(f, m, s): ...              F+  test_2  F- M- S-\n```\nПравила простые:\n- первыми создаются фикстуры с самой широкой областью;\n- уборка идёт в обратном порядке, когда закончился последний тест области;\n- широкая фикстура **не может** зависеть от узкой. Если `scope=\"module\"` просит фикстуру `function`, pytest сообщит `ScopeMismatch`. Иначе долгоживущий объект хранил бы то, что уже убрано.\n\n> Расширяйте область, только когда подготовка действительно медленная, а данные не меняются. Общий изменяемый объект возвращает нас к зависимым тестам.\n\nРаспространённый приём — разделить работу на две фикстуры. Широкая один раз создаёт дорогое, узкая перед каждым тестом приводит его в чистое состояние:\n```python\nimport sqlite3\nimport pytest\n\n@pytest.fixture(scope=\"session\")\ndef connection():\n    db = sqlite3.connect(\":memory:\")\n    db.execute(\"CREATE TABLE users (name TEXT)\")\n    yield db\n    db.close()\n\n@pytest.fixture\ndef db(connection):\n    yield connection\n    connection.execute(\"DELETE FROM users\")     # чистим после каждого теста\n\ndef test_table_is_empty(db):\n    assert db.execute(\"SELECT COUNT(*) FROM users\").fetchone() == (0,)\n```\n\n## Autouse Fixtures: для всех сразу\nФикстура с `autouse=True` включается сама, даже если тест её не просит:\n```python\nimport os\nimport pytest\n\n@pytest.fixture(autouse=True)\ndef clean_environment():\n    saved = os.environ.pop(\"SHOP_MODE\", None)    # убрать переменную\n    yield\n    if saved is not None:\n        os.environ[\"SHOP_MODE\"] = saved          # вернуть как было\n\ndef test_mode_is_not_set():\n    assert \"SHOP_MODE\" not in os.environ\n```\nЗдесь `yield` ничего не отдаёт: важны только действия до и после. Такая фикстура действует на тесты того файла или класса, где объявлена. Внутри своей области она выполняется раньше обычных.\n\nНе злоупотребляйте этим: по тесту не видно, что на него влияет. `autouse` хорош для защиты (запретить сеть, очистить настройки), но не для данных.\n\nЕсли значение фикстуры тесту не нужно, а её действие нужно, есть метка: `@pytest.mark.usefixtures(\"db\")`.\n\n## Conftest.py: общие фикстуры\nФикстура из одного файла не видна в другом. Чтобы поделиться ею, положите её в файл с особым именем `conftest.py`. Импортировать его **не нужно**: pytest находит его сам.\n```text\ntests/\n    conftest.py              # фикстуры user и db видны всем тестам\n    test_cart.py\n    admin/\n        conftest.py          # своя фикстура user только для этой папки\n        test_rights.py\n```\nФикстуры из `conftest.py` видят тесты его папки и всех вложенных. Ищет pytest от близкого к далёкому: класс, файл теста, `conftest.py` рядом, `conftest.py` выше, плагины. Побеждает первая найденная. Поэтому в `admin` можно **переопределить** фикстуру, причём новая может опираться на старую с тем же именем:\n```text\n# tests/admin/conftest.py\n@pytest.fixture\ndef user(user):                       # параметр — это user из папки выше\n    return user | {\"role\": \"admin\"}\n```\nСписок всех доступных фикстур, включая встроенные, печатает `pytest --fixtures`. Текст описания берётся из строки документации функции, поэтому не ленитесь её писать.\n\n## Фикстура с вариантами\nТаблицу данных можно дать не только тесту, но и фикстуре. Тогда каждый тест, который её просит, выполнится для каждого значения. Текущее значение лежит в `request.param`:\n```python\nimport pytest\n\n@pytest.fixture(params=[\"list\", \"tuple\"])\ndef box(request):\n    kinds = {\"list\": [1, 2], \"tuple\": (1, 2)}\n    return kinds[request.param]\n\ndef test_length(box):\n    assert len(box) == 2\n```\nПолучатся два теста: `test_length[list]` и `test_length[tuple]`. Так проверяют, что код одинаково работает с разными хранилищами.\n\n## Частые ошибки\n- **Импорт фикстуры** из `conftest.py`. Он не нужен и может привести к повторному созданию.\n- **Вызов фикстуры со скобками** внутри теста. Её имя пишут в параметрах.\n- **Широкая область у изменяемого объекта.** Тесты начинают зависеть от порядка.\n- **`return` там, где нужна уборка.** Код после `return` никогда не выполнится.\n- **Одна огромная фикстура на всё.** Лучше несколько маленьких, которые складываются друг из друга.\n\n## Итоги\n- Фикстура — функция с `@pytest.fixture`. Тест получает её результат через параметр с тем же именем.\n- До `yield` — подготовка, после — уборка. Уборка выполнится и при падении теста.\n- Фикстуры зависят друг от друга через параметры и убираются в обратном порядке.\n- Области: `function`, `class`, `module`, `session`. Широкая не может зависеть от узкой.\n- `autouse=True` включает фикстуру для всех, `conftest.py` делится ею с папкой.",
  "tasks": [
   {
    "q": "Напишите фикстуру и тест. Фикстура cart возвращает новый пустой список. Тест test_add добавляет в корзину строку \"чай\" и проверяет, что в корзине один элемент.\n\nЧто нужно написать:\nСтроку import pytest, фикстуру cart с декоратором и тест test_add, который получает её параметром.",
    "lang": "text",
    "starter": "import pytest",
    "solution": "import pytest\n\n@pytest.fixture\ndef cart():\n    return []\n\ndef test_add(cart):\n    cart.append(\"чай\")\n    assert len(cart) == 1",
    "method": "Имя параметра совпадает с именем фикстуры, по нему pytest и находит её. Список создаётся внутри функции, поэтому у каждого теста он свой.",
    "tests": [
     {
      "check": "/^import pytest$/m.test(code) && /^@pytest\\.fixture(\\(\\s*\\))?[ \\t]*\\ndef cart\\(\\s*\\)\\s*:\\s*(return|yield)\\s+(\\[\\s*\\]|list\\(\\s*\\))[ \\t]*$/m.test(code)",
      "label": "Фикстура cart возвращает новый список"
     },
     {
      "check": "/^def test_add\\(\\s*cart\\s*\\)\\s*:/m.test(code) && /^[ \\t]+cart\\.append\\(\\s*[\"']чай[\"']\\s*\\)/m.test(code) && !/cart\\(\\s*\\)(?!\\s*:)/.test(code)",
      "label": "Тест получает фикстуру параметром"
     },
     {
      "check": "/^[ \\t]+assert\\s+(len\\(\\s*cart\\s*\\)\\s*==\\s*1|1\\s*==\\s*len\\(\\s*cart\\s*\\)|cart\\s*==\\s*\\[\\s*[\"']чай[\"']\\s*\\])/m.test(code)",
      "label": "Есть проверка размера или содержимого"
     }
    ]
   },
   {
    "q": "Исправьте фикстуру: соединение никогда не закрывается, потому что код после return не выполняется. Кроме того, соединение должно создаваться один раз на файл с тестами.\n\n@pytest.fixture\ndef db():\n    connection = connect()\n    return connection\n    connection.close()\n\nЧто нужно написать:\nИсправленную фикстуру db целиком, вместе с декоратором. Строку import pytest писать не нужно.",
    "lang": "text",
    "starter": "@pytest.fixture\ndef db():\n    connection = connect()\n    return connection\n    connection.close()",
    "solution": "@pytest.fixture(scope=\"module\")\ndef db():\n    connection = connect()\n    yield connection\n    connection.close()",
    "method": "Слово yield отдаёт соединение тесту и приостанавливает функцию, а уборка идёт после. Область module означает один файл, поэтому закрытие случится после последнего теста файла.",
    "tests": [
     {
      "check": "/^@pytest\\.fixture\\(\\s*scope\\s*=\\s*[\"']module[\"']\\s*\\)\\s*\\ndef db\\(\\s*\\)\\s*:/m.test(code)",
      "label": "Область действия — файл"
     },
     {
      "check": "/^[ \\t]+connection\\s*=\\s*connect\\(\\s*\\)[\\s\\S]*^[ \\t]+yield\\s+connection[ \\t]*$/m.test(code) && !/\\breturn\\b/.test(code)",
      "label": "Соединение отдаётся через yield"
     },
     {
      "check": "/yield\\s+connection[ \\t]*\\n(\\s*finally:\\s*\\n)?[ \\t]+connection\\.close\\(\\s*\\)/.test(code)",
      "label": "После теста соединение закрывается"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько раз создастся фикстура при каждой области действия. Все перечисленные тесты её просят. Для теста вне класса область class работает как function.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). В следующих n строках — адреса тестов вида файл::функция или файл::Класс::метод.\n\nВыходные данные:\nЧетыре строки: «function: A», «class: B», «module: C», «session: D» с числом созданий.",
    "lang": "python",
    "starter": "",
    "solution": "tests = [input().split(\"::\") for _ in range(int(input()))]\nclasses = {tuple(parts[:2]) for parts in tests}\nmodules = {parts[0] for parts in tests}\nprint(\"function:\", len(tests))\nprint(\"class:\", len(classes))\nprint(\"module:\", len(modules))\nprint(\"session: 1\")",
    "method": "Первые две части адреса — это файл и класс, а у теста вне класса — файл и сама функция. Поэтому одно множество считает сразу оба случая. Файл входит в ключ, ведь в разных файлах могут быть классы с одинаковым именем.",
    "tests": [
     {
      "input": "4\ntest_a.py::TestCart::test_add\ntest_a.py::TestCart::test_clear\ntest_a.py::test_total\ntest_b.py::TestCart::test_add",
      "expected": "function: 4\nclass: 3\nmodule: 2\nsession: 1"
     },
     {
      "input": "1\ntest_a.py::test_one",
      "expected": "function: 1\nclass: 1\nmodule: 1\nsession: 1"
     },
     {
      "input": "3\ntest_a.py::test_one\ntest_a.py::test_two\ntest_a.py::test_three",
      "expected": "function: 3\nclass: 3\nmodule: 1\nsession: 1"
     }
    ]
   },
   {
    "q": "Напишите фикстуру-генератор changed(settings, changes), которая на время теста меняет настройки, а потом возвращает всё как было. До yield она записывает новые значения в словарь settings, после yield восстанавливает прежние значения и удаляет ключи, которых раньше не было. Запуск уже есть в заготовке.\n\nВходные данные:\nСтрока 1 — настройки через пробел в виде ключ=значение. Строка 2 — изменения в таком же виде. В каждой строке от 1 до 10 пар.\n\nВыходные данные:\nДве строки «в тесте: ...» и «после: ...» — настройки по алфавиту ключей в том же виде.",
    "lang": "python",
    "starter": "def changed(settings, changes):\n    ...\n\ndef show(settings):\n    return \" \".join(f\"{key}={settings[key]}\" for key in sorted(settings))\n\nsettings = dict(pair.split(\"=\") for pair in input().split())\nchanges = dict(pair.split(\"=\") for pair in input().split())\n\nsteps = changed(settings, changes)\nvalue = next(steps)\nprint(\"в тесте:\", show(value))\nvalue[\"temp\"] = \"1\"              # тест оставил мусор: его тоже нужно убрать\nnext(steps, None)\nprint(\"после:\", show(settings))",
    "solution": "def changed(settings, changes):\n    saved = dict(settings)\n    settings.update(changes)\n    yield settings\n    settings.clear()\n    settings.update(saved)\n\ndef show(settings):\n    return \" \".join(f\"{key}={settings[key]}\" for key in sorted(settings))\n\nsettings = dict(pair.split(\"=\") for pair in input().split())\nchanges = dict(pair.split(\"=\") for pair in input().split())\n\nsteps = changed(settings, changes)\nvalue = next(steps)\nprint(\"в тесте:\", show(value))\nvalue[\"temp\"] = \"1\"              # тест оставил мусор: его тоже нужно убрать\nnext(steps, None)\nprint(\"после:\", show(settings))",
    "method": "Нужна копия словаря: запись saved = settings дала бы второе имя тому же объекту, и восстанавливать было бы нечего. Словарь очищаем и наполняем на месте, потому что остальной код держит ссылку именно на него.",
    "tests": [
     {
      "input": "mode=prod lang=ru\nmode=test",
      "expected": "в тесте: lang=ru mode=test\nпосле: lang=ru mode=prod"
     },
     {
      "input": "a=1\nb=2 c=3",
      "expected": "в тесте: a=1 b=2 c=3\nпосле: a=1"
     },
     {
      "input": "debug=0\ndebug=1",
      "expected": "в тесте: debug=1\nпосле: debug=0"
     }
    ]
   },
   {
    "q": "Напишите функцию run(fixture, test), которая запускает тест с фикстурой-генератором, как это делает pytest. Она выполняет подготовку, передаёт значение в тест, затем в любом случае выполняет уборку и возвращает исход: \"PASSED\", \"FAILED\" (в тесте вылетело любое исключение) или \"ERROR\" (сломалась подготовка или уборка).\n\nВходные данные:\nОдна строка — где поломка: none, setup, test или teardown.\n\nВыходные данные:\nСообщения фикстуры и теста в порядке выполнения (их печатает заготовка), затем последняя строка — исход.",
    "lang": "python",
    "starter": "broken = input()\n\ndef db():\n    print(\"открыть\")\n    if broken == \"setup\":\n        raise OSError(\"база недоступна\")\n    yield [1, 2]\n    print(\"закрыть\")\n    if broken == \"teardown\":\n        raise OSError(\"база не отвечает\")\n\ndef test_rows(rows):\n    print(\"тест\")\n    assert len(rows) == (3 if broken == \"test\" else 2)\n\ndef run(fixture, test):\n    ...\n\nprint(run(db, test_rows))",
    "solution": "broken = input()\n\ndef db():\n    print(\"открыть\")\n    if broken == \"setup\":\n        raise OSError(\"база недоступна\")\n    yield [1, 2]\n    print(\"закрыть\")\n    if broken == \"teardown\":\n        raise OSError(\"база не отвечает\")\n\ndef test_rows(rows):\n    print(\"тест\")\n    assert len(rows) == (3 if broken == \"test\" else 2)\n\ndef run(fixture, test):\n    steps = fixture()\n    try:\n        value = next(steps)\n    except Exception:\n        return \"ERROR\"\n    outcome = \"PASSED\"\n    try:\n        test(value)\n    except Exception:\n        outcome = \"FAILED\"\n    try:\n        next(steps, None)\n    except Exception:\n        return \"ERROR\"\n    return outcome\n\nprint(run(db, test_rows))",
    "method": "Три этапа ловим отдельно, потому что у них разный исход. Второй вызов next продолжает функцию после yield; значение None по умолчанию не даёт вылететь StopIteration, когда генератор закончился. Если сломалась подготовка, уборки нет.",
    "tests": [
     {
      "input": "test",
      "expected": "открыть\nтест\nзакрыть\nFAILED"
     },
     {
      "input": "setup",
      "expected": "открыть\nERROR"
     },
     {
      "input": "teardown",
      "expected": "открыть\nтест\nзакрыть\nERROR"
     }
    ]
   },
   {
    "q": "Найдите ошибки ScopeMismatch. Фикстура не может просить другую фикстуру с более узкой областью действия. Порядок областей от узкой к широкой: function, class, module, session.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках: имя фикстуры, её область и имена фикстур, которые она просит (может не быть), всё через пробел. Все упомянутые фикстуры описаны, порядок строк любой.\n\nВыходные данные:\nДля каждой неверной связи строка «A (область) не может просить B (область)» в порядке ввода. Если ошибок нет, выведите «области согласованы».",
    "lang": "python",
    "starter": "",
    "solution": "ORDER = [\"function\", \"class\", \"module\", \"session\"]\n\nfixtures = [input().split() for _ in range(int(input()))]\nscope = {name: kind for name, kind, *_ in fixtures}\nerrors = []\nfor name, kind, *needs in fixtures:\n    for other in needs:\n        if ORDER.index(scope[other]) < ORDER.index(kind):\n            errors.append(f\"{name} ({kind}) не может просить {other} ({scope[other]})\")\nprint(\"\\n\".join(errors) or \"области согласованы\")",
    "method": "Сначала собираем области всех фикстур, потому что просить можно и ту, что описана ниже. Одинаковые области разрешены. Запрет понятен, если представить фикстуру на весь запуск, которая хранит объект, убранный после первого же теста.",
    "tests": [
     {
      "input": "3\nconnection session\ndb function connection\nreport module db",
      "expected": "report (module) не может просить db (function)"
     },
     {
      "input": "2\ncart function user\nuser function",
      "expected": "области согласованы"
     },
     {
      "input": "4\na session b c\nb class\nc module b\nd function a b",
      "expected": "a (session) не может просить b (class)\na (session) не может просить c (module)\nc (module) не может просить b (class)"
     }
    ]
   },
   {
    "q": "Определите, откуда тест возьмёт фикстуру. pytest ищет имя сначала в файле самого теста, потом в conftest.py в его папке, затем в conftest.py каждой папки выше до корня проекта. Берётся первая найденная.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках — путь к файлу и имена его фикстур через пробел. Затем целое число q (от 1 до 50) и q строк: путь к файлу теста и имя фикстуры.\n\nВыходные данные:\nДля каждого запроса строка с путём файла, из которого берётся фикстура, или «fixture 'ИМЯ' not found».",
    "lang": "python",
    "starter": "",
    "solution": "defined = {}\nfor _ in range(int(input())):\n    path, *names = input().split()\n    defined[path] = names\n\ndef places(path):\n    yield path\n    folders = path.split(\"/\")[:-1]\n    while folders:\n        yield \"/\".join(folders) + \"/conftest.py\"\n        folders.pop()\n    yield \"conftest.py\"\n\nfor _ in range(int(input())):\n    path, name = input().split()\n    for place in places(path):\n        if name in defined.get(place, []):\n            print(place)\n            break\n    else:\n        print(f\"fixture '{name}' not found\")",
    "method": "Генератор places перечисляет места поиска от близкого к далёкому. Ветка else у цикла for выполняется, только если не было break, то есть фикстура не нашлась. Фикстура из другого файла с тестами не видна, и это частая причина ошибки «not found».",
    "tests": [
     {
      "input": "3\ntests/conftest.py user db\ntests/admin/conftest.py user\ntests/test_cart.py cart\n4\ntests/test_cart.py cart\ntests/test_cart.py user\ntests/admin/test_rights.py user\ntests/admin/test_rights.py cart",
      "expected": "tests/test_cart.py\ntests/conftest.py\ntests/admin/conftest.py\nfixture 'cart' not found"
     },
     {
      "input": "2\nconftest.py settings\ntests/api/conftest.py client\n2\ntests/api/v1/test_a.py client\ntests/api/v1/test_a.py settings",
      "expected": "tests/api/conftest.py\nconftest.py"
     },
     {
      "input": "1\ntests/conftest.py db\n1\ntest_root.py db",
      "expected": "fixture 'db' not found"
     }
    ]
   },
   {
    "q": "Определите порядок создания и уборки фикстур для одного теста. Перед фикстурой создаются все, которые она просит, в указанном порядке. Каждая создаётся один раз. Уборка идёт в обратном порядке. Область у всех function.\n\nВходные данные:\nВ первой строке целое число n (от 0 до 50). В следующих n строках — имя фикстуры и имена тех, которые она просит, через пробел. Последняя строка — имена, которые просит тест, через пробел (не меньше одного).\n\nВыходные данные:\nДве строки: «создание: ...» и «уборка: ...» с именами через пробел. Если какой-то фикстуры нет, одна строка «fixture 'ИМЯ' not found». Если фикстура прямо или через другие просит саму себя, одна строка «замкнутый круг: ИМЯ», где ИМЯ — фикстура, которую попросили повторно.",
    "lang": "python",
    "starter": "",
    "solution": "needs = {}\nfor _ in range(int(input())):\n    name, *others = input().split()\n    needs[name] = others\n\ncreated = []\nactive = []\n\ndef create(name):\n    if name in created:\n        return\n    if name not in needs:\n        raise LookupError(f\"fixture '{name}' not found\")\n    if name in active:\n        raise LookupError(f\"замкнутый круг: {name}\")\n    active.append(name)\n    for other in needs[name]:\n        create(other)\n    active.pop()\n    created.append(name)\n\ntry:\n    for name in input().split():\n        create(name)\n    print(\"создание:\", *created)\n    print(\"уборка:\", *reversed(created))\nexcept LookupError as error:\n    print(error)",
    "method": "Функция вызывает сама себя для каждой зависимости и добавляет имя в список только после них. Список active хранит цепочку текущих запросов: если имя в нём уже есть, получился круг. Это обход графа в глубину, как в задачах на зависимости.",
    "tests": [
     {
      "input": "4\nconnection\ndb connection\nuser db\ncart user db\ncart user",
      "expected": "создание: connection db user cart\nуборка: cart user db connection"
     },
     {
      "input": "2\ncart user\nuser card\ncart",
      "expected": "fixture 'card' not found"
     },
     {
      "input": "2\na b\nb a\na",
      "expected": "замкнутый круг: a"
     }
    ]
   },
   {
    "q": "Смоделируйте жизнь фикстур с разными областями. Каждый тест просит все фикстуры. Сначала создаются фикстуры с более широкой областью (session, module, class, function), при равной области — в порядке ввода. Фикстура живёт, пока идут тесты её области, уборка идёт в порядке, обратном созданию. Для теста вне класса область class работает как function.\n\nВходные данные:\nВ первой строке целое число k (от 1 до 10), затем k строк: имя фикстуры и область. Потом целое число n (от 1 до 30) и n адресов тестов вида файл::функция или файл::Класс::метод. Тесты одного файла и одного класса идут подряд.\n\nВыходные данные:\nПо одному событию в строке: «+ имя» — создание, «адрес теста» — выполнение, «- имя» — уборка. Уборка выполняется после последнего теста области.",
    "lang": "python",
    "starter": "",
    "solution": "ORDER = [\"session\", \"module\", \"class\", \"function\"]\n\nfixtures = [input().split() for _ in range(int(input()))]\nfixtures.sort(key=lambda item: ORDER.index(item[1]))\ntests = [input() for _ in range(int(input()))]\n\ndef area(scope, address):\n    parts = address.split(\"::\")\n    return {\"session\": \"\", \"module\": parts[0], \"class\": tuple(parts[:2]), \"function\": address}[scope]\n\nalive = []\nfor index, address in enumerate(tests):\n    for name, scope in fixtures:\n        if (name, scope) not in alive:\n            print(\"+\", name)\n            alive.append((name, scope))\n    print(address)\n    following = tests[index + 1] if index + 1 < len(tests) else None\n    for name, scope in reversed(alive.copy()):\n        if following is None or area(scope, address) != area(scope, following):\n            print(\"-\", name)\n            alive.remove((name, scope))",
    "method": "После каждого теста смотрим на следующий: если область фикстуры для него другая, фикстуру пора убрать. Сортировка в Python сохраняет порядок равных элементов, поэтому при одинаковой области остаётся порядок ввода. Так же рассуждает и настоящий pytest.",
    "tests": [
     {
      "input": "3\nf function\ns session\nm module\n3\ntest_a.py::test_1\ntest_a.py::test_2\ntest_b.py::test_3",
      "expected": "+ s\n+ m\n+ f\ntest_a.py::test_1\n- f\n+ f\ntest_a.py::test_2\n- f\n- m\n+ m\n+ f\ntest_b.py::test_3\n- f\n- m\n- s"
     },
     {
      "input": "1\nc class\n3\ntest_a.py::TestA::test_1\ntest_a.py::TestA::test_2\ntest_a.py::test_3",
      "expected": "+ c\ntest_a.py::TestA::test_1\ntest_a.py::TestA::test_2\n- c\n+ c\ntest_a.py::test_3\n- c"
     },
     {
      "input": "2\none module\ntwo module\n1\ntest_a.py::test_1",
      "expected": "+ one\n+ two\ntest_a.py::test_1\n- two\n- one"
     }
    ]
   },
   {
    "q": "Соберите мини-pytest. Декоратор fixture запоминает функцию-генератор по имени. Функция run_test(test) узнаёт имена параметров теста, создаёт нужные фикстуры (вместе с теми, которые они просят сами, каждую один раз), запускает тест и убирает фикстуры в обратном порядке. Имена параметров функции возвращает tuple(inspect.signature(func).parameters).\n\nВходные данные:\nОдна строка — имена тестов из заготовки через пробел: test_total, test_bad, test_plain, test_lost.\n\nВыходные данные:\nДля каждого теста: строки, которые печатают фикстуры, затем «имя PASSED», «имя FAILED» при AssertionError или «имя ERROR: fixture 'X' not found», если фикстуры нет. Строка с исходом печатается после уборки.",
    "lang": "python",
    "starter": "import inspect\n\ndef fixture(func):\n    ...\n\ndef run_test(test):\n    ...\n\n@fixture\ndef user():\n    print(\"+ user\")\n    yield {\"name\": \"Аня\"}\n    print(\"- user\")\n\n@fixture\ndef cart(user):\n    print(\"+ cart\")\n    yield {\"owner\": user[\"name\"], \"sum\": 500}\n    print(\"- cart\")\n\ndef test_total(cart, user):\n    assert cart[\"sum\"] == 500 and cart[\"owner\"] == user[\"name\"]\n\ndef test_bad(user):\n    assert user[\"name\"] == \"Боря\"\n\ndef test_plain():\n    assert 2 + 2 == 4\n\ndef test_lost(user, card):\n    assert card\n\nfor name in input().split():\n    run_test(globals()[name])",
    "solution": "import inspect\n\nregistry = {}\n\ndef fixture(func):\n    registry[func.__name__] = func\n    return func\n\ndef parameters(func):\n    return tuple(inspect.signature(func).parameters)\n\ndef run_test(test):\n    values = {}\n    steps = []\n\n    def get(name):\n        if name not in values:\n            if name not in registry:\n                raise LookupError(f\"fixture '{name}' not found\")\n            func = registry[name]\n            generator = func(*[get(other) for other in parameters(func)])\n            values[name] = next(generator)\n            steps.append(generator)\n        return values[name]\n\n    try:\n        test(*[get(name) for name in parameters(test)])\n        outcome = \"PASSED\"\n    except AssertionError:\n        outcome = \"FAILED\"\n    except LookupError as error:\n        outcome = f\"ERROR: {error}\"\n    for generator in reversed(steps):\n        next(generator, None)\n    print(test.__name__, outcome)\n\n@fixture\ndef user():\n    print(\"+ user\")\n    yield {\"name\": \"Аня\"}\n    print(\"- user\")\n\n@fixture\ndef cart(user):\n    print(\"+ cart\")\n    yield {\"owner\": user[\"name\"], \"sum\": 500}\n    print(\"- cart\")\n\ndef test_total(cart, user):\n    assert cart[\"sum\"] == 500 and cart[\"owner\"] == user[\"name\"]\n\ndef test_bad(user):\n    assert user[\"name\"] == \"Боря\"\n\ndef test_plain():\n    assert 2 + 2 == 4\n\ndef test_lost(user, card):\n    assert card\n\nfor name in input().split():\n    run_test(globals()[name])",
    "method": "Словарь values гарантирует, что в пределах одного теста фикстура создаётся один раз. Список steps хранит генераторы в порядке создания, поэтому для уборки его достаточно развернуть. В test_lost фикстура user уже создана, когда не находится card, и её всё равно нужно убрать.",
    "tests": [
     {
      "input": "test_total",
      "expected": "+ user\n+ cart\n- cart\n- user\ntest_total PASSED"
     },
     {
      "input": "test_bad test_plain",
      "expected": "+ user\n- user\ntest_bad FAILED\ntest_plain PASSED"
     },
     {
      "input": "test_lost",
      "expected": "+ user\n- user\ntest_lost ERROR: fixture 'card' not found"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Как тест получает значение фикстуры cart?",
    "o": [
     "Объявляет параметр с именем cart",
     "Вызывает cart() в первой строке",
     "Импортирует cart из pytest",
     "Читает self.cart"
    ],
    "a": 0,
    "e": "pytest сопоставляет имена параметров с именами фикстур и сам передаёт результат."
   },
   {
    "q": "Где в фикстуре с yield пишут уборку?",
    "o": [
     "После слова yield",
     "До слова yield",
     "В отдельной функции teardown",
     "В самом тесте"
    ],
    "a": 0,
    "e": "Функция продолжается с места остановки, когда тест закончился."
   },
   {
    "q": "Тест с фикстурой db упал. Выполнится ли код после yield?",
    "o": [
     "Нет, прогон остановится",
     "Только с ключом -x",
     "Только при области session",
     "Да, уборка выполняется всегда"
    ],
    "a": 3,
    "e": "Падение теста не мешает уборке. Уборки не будет, лишь если сломалась сама подготовка."
   },
   {
    "q": "Какая область действия используется по умолчанию?",
    "o": [
     "session",
     "module",
     "function",
     "class"
    ],
    "a": 2,
    "e": "Без параметра scope фикстура создаётся заново для каждого теста."
   },
   {
    "q": "Фикстура с scope=\"module\" просит фикстуру с областью function. Что будет?",
    "o": [
     "Обе станут function",
     "Ошибка ScopeMismatch",
     "Обе станут module",
     "Ничего, так можно"
    ],
    "a": 1,
    "e": "Широкая фикстура не может зависеть от узкой: та будет убрана раньше."
   },
   {
    "q": "Тест просит cart и user, а cart тоже просит user. Сколько раз создастся user?",
    "o": [
     "Один раз",
     "Ни одного",
     "Два раза",
     "Зависит от порядка параметров"
    ],
    "a": 0,
    "e": "В пределах одного теста фикстура создаётся один раз, и все получают тот же объект."
   },
   {
    "q": "Зачем нужен файл conftest.py?",
    "o": [
     "Делиться фикстурами с тестами папки",
     "Хранить пароли от базы",
     "Перечислять тесты для запуска",
     "Задавать порядок файлов"
    ],
    "a": 0,
    "e": "Его фикстуры видны всем тестам этой папки и вложенных папок, импорт не нужен."
   },
   {
    "q": "Что делает autouse=True?",
    "o": [
     "Включает фикстуру для тестов, которые её не просят",
     "Создаёт фикстуру один раз за запуск",
     "Автоматически импортирует pytest",
     "Запускает тесты параллельно"
    ],
    "a": 0,
    "e": "Такая фикстура действует сама, поэтому её используют для защиты и общих правил."
   },
   {
    "q": "Когда оправдана область session?",
    "o": [
     "Для списка, который меняют тесты",
     "Для любого словаря с данными",
     "Всегда, так быстрее",
     "Для долгого запуска того, что тесты не портят"
    ],
    "a": 3,
    "e": "Широкая область экономит время, но общие изменяемые данные делают тесты зависимыми."
   },
   {
    "q": "В tests/conftest.py и tests/admin/conftest.py есть фикстура user. Какую получит тест из tests/admin?",
    "o": [
     "Ту, что ближе, из tests/admin",
     "Ту, что выше, из tests",
     "Обе сразу списком",
     "Ни одной, будет ошибка имён"
    ],
    "a": 0,
    "e": "Поиск идёт от близкого к далёкому, и ближняя фикстура переопределяет дальнюю."
   }
  ]
 }
]);
