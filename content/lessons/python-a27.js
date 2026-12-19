// Продвинутый Python — блок 16: pytest, фикстуры и параметризация; Mock, исключения, интеграционные тесты и покрытие.
addLessons("python-pro", [
  {
    "id": "pya-16-2",
    "body": "## pytest: зачем ещё один инструмент для тестов\nВ прошлом уроке вы писали тесты на `unittest`: класс-наследник `TestCase`, методы `test_...`, проверки `self.assertEqual(...)`, `self.assertTrue(...)` и запуск через `unittest.main()`. Это стандартная библиотека, она есть везде — и это её главный плюс.\n\nНо в реальных проектах на Python чаще всего используют **pytest** — сторонний фреймворк тестирования. Он решает те же задачи, но с заметно меньшим количеством «церемоний»:\n\n- тест — это **обычная функция**, класс не обязателен;\n- проверка — это **обычный `assert`**, а не десятки методов `assertEqual`, `assertIn`, `assertIsNone`…;\n- при падении pytest **сам показывает**, какие значения сравнивались и чем они отличаются;\n- подготовка данных делается **фикстурами** — маленькими функциями, которые pytest вызывает автоматически;\n- один тест легко прогнать на десятке наборов данных — **параметризация**;\n- огромная экосистема плагинов: `pytest-cov` (покрытие), `pytest-mock`, `pytest-asyncio`, `pytest-xdist` (параллельный запуск) и сотни других.\n\nПри этом pytest умеет запускать и старые тесты на `unittest`, так что переходить можно постепенно.\n\n> Важно: pytest — сторонний пакет, в приложении (в браузере) его нет. Всё, что касается настоящего pytest, вы запускаете на своём компьютере. Автоматически проверяемые задачи этого урока воспроизводят те же идеи средствами стандартной библиотеки: обычные функции с assert, маленький самописный «запускатель» тестов, самодельные фикстуры и параметризация. Так вы поймёте, как pytest устроен внутри.\n\n## Модуль pytest\n\n### Установка и первый тест\npytest ставится через `pip` (лучше в виртуальное окружение проекта):\n\n```bash\npip install pytest\npytest --version\n```\n\nСоздайте два файла в одной папке. Код, который будем тестировать, — `calc.py`:\n\n```python\n# calc.py\ndef add(a, b):\n    return a + b\n\ndef divide(a, b):\n    if b == 0:\n        raise ZeroDivisionError(\"делить на ноль нельзя\")\n    return a / b\n```\n\nИ файл с тестами `test_calc.py`:\n\n```python\n# test_calc.py\nfrom calc import add, divide\n\ndef test_add_positive():\n    assert add(2, 3) == 5\n\ndef test_add_negative():\n    assert add(-2, -3) == -5\n\ndef test_divide():\n    assert divide(10, 4) == 2.5\n```\n\nЗапуск из этой папки — просто команда `pytest`:\n\n```bash\npytest\n```\n\n```text\n============================= test session starts ==============================\ncollected 3 items\n\ntest_calc.py ...                                                         [100%]\n\n============================== 3 passed in 0.01s ===============================\n```\n\nКаждая точка — один прошедший тест. Если тест падает, вместо точки появляется `F`, пропущенный — `s`, ожидаемо упавший — `x`, ошибка в подготовке — `E`. В конце — итоговая строка со счётчиками: `1 failed, 2 passed in 0.03s`.\n\n### Как pytest находит тесты\npytest сам ищет тесты — этот процесс называется **сбором** (collection). Правила по умолчанию:\n\n- обходятся текущая папка и все вложенные (кроме служебных вроде `.git`, `venv`);\n- тестовыми считаются файлы `test_*.py` и `*_test.py`;\n- в них собираются функции, имена которых начинаются с `test`;\n- и методы, начинающиеся с `test`, внутри классов, чьи имена начинаются с `Test` (у такого класса **не должно** быть `__init__`).\n\n```python\n# test_strings.py\ndef test_upper():            # соберётся\n    assert \"abc\".upper() == \"ABC\"\n\ndef helper():                # НЕ соберётся: имя не начинается с test\n    return 42\n\nclass TestSplit:             # класс-группа, наследовать ничего не нужно\n    def test_spaces(self):   # соберётся\n        assert \"a b\".split() == [\"a\", \"b\"]\n```\n\nСамая частая причина «pytest не видит мой тест» — неправильное имя файла (`tests_calc.py`, `calc_tests.py`) или функции (`check_add`).\n\n### Обычный assert и подробные сообщения\nВ `unittest` для каждого вида сравнения свой метод. В pytest достаточно `assert` с любым выражением. При этом pytest **переписывает** (rewrites) assert в тестовых файлах во время импорта, чтобы при падении показать все промежуточные значения:\n\n```python\ndef test_list():\n    assert [1, 2, 3] == [1, 2, 4]\n```\n\n```text\n    def test_list():\n>       assert [1, 2, 3] == [1, 2, 4]\nE       assert [1, 2, 3] == [1, 2, 4]\nE         At index 2 diff: 3 != 4\n\ntest_lists.py:2: AssertionError\n```\n\nДля строк, словарей и множеств pytest тоже показывает подробную разницу. Можно добавить своё пояснение через запятую: `assert total == 10, \"сумма корзины посчитана неверно\"`.\n\nБез pytest обычный `assert` тоже работает: если условие ложно, выбрасывается `AssertionError`. Только сообщение будет пустым, если вы его не написали:\n\n```python\ndef test_add():\n    assert 2 + 2 == 5, f\"ожидали 5, получили {2 + 2}\"\n\ntry:\n    test_add()\n    print(\"PASSED\")\nexcept AssertionError as e:\n    print(\"FAILED:\", e)\n# FAILED: ожидали 5, получили 4\n```\n\n### Минимальный запускатель тестов своими руками\nЧтобы понять, что делает pytest, напишем крошечный аналог. Он перебирает все глобальные имена программы, находит функции на `test`, вызывает их и считает результаты. `AssertionError` — тест упал (`FAILED`), любое другое исключение — ошибка в самом тесте (pytest тоже отличает их в отчёте):\n\n```python\ndef add(a, b):\n    return a + b\n\ndef test_ok():\n    assert add(1, 1) == 2\n\ndef test_bad():\n    assert add(1, 1) == 3\n\ndef test_crash():\n    assert add(1, \"x\") == 2\n\ndef run_tests(namespace):\n    passed = failed = 0\n    for name, obj in list(namespace.items()):\n        if name.startswith(\"test\") and callable(obj):\n            try:\n                obj()\n                print(name, \"PASSED\")\n                passed += 1\n            except AssertionError:\n                print(name, \"FAILED\")\n                failed += 1\n            except Exception as e:\n                print(name, \"ERROR\", type(e).__name__)\n                failed += 1\n    print(f\"{passed} passed, {failed} failed\")\n\nrun_tests(globals())\n# test_ok PASSED\n# test_bad FAILED\n# test_crash ERROR TypeError\n# 1 passed, 2 failed\n```\n\n`globals()` (вы знаете её из урока об интроспекции) возвращает словарь имён модуля в порядке их создания, поэтому тесты идут в порядке объявления — как и в pytest.\n\n### Пропуск тестов и ожидаемые падения: маркеры\n**Маркер** — это метка на тесте, которую ставят декоратором `@pytest.mark.<имя>`. Встроенные маркеры:\n\n```python\nimport sys\nimport pytest\n\n@pytest.mark.skip(reason=\"функция ещё не готова\")\ndef test_future():\n    ...\n\n@pytest.mark.skipif(sys.platform == \"win32\", reason=\"не работает в Windows\")\ndef test_unix_paths():\n    ...\n\n@pytest.mark.xfail(reason=\"известный баг #123\")\ndef test_known_bug():\n    assert round(2.675, 2) == 2.68   # падает из-за двоичных дробей\n```\n\n- `skip` — тест не запускается, в отчёте `s`;\n- `skipif(условие, reason=...)` — пропуск по условию;\n- `xfail` — тест запускается, но падение ожидаемо: в отчёте `x`. Если он вдруг прошёл — `X` (xpassed), повод разобраться.\n\nМожно придумать **свои** маркеры, например `@pytest.mark.slow`, и запускать выборочно: `pytest -m \"not slow\"`. Свои маркеры регистрируют в настройках, иначе pytest выдаст предупреждение:\n\n```text\n# pytest.ini\n[pytest]\nmarkers =\n    slow: медленные тесты\n    integration: тесты с настоящей базой данных\n```\n\nТо же можно записать в `pyproject.toml` в разделе `[tool.pytest.ini_options]`.\n\n### Полезные ключи командной строки\n```bash\npytest -v                    # подробно: каждое имя теста и PASSED/FAILED\npytest -q                    # кратко\npytest test_calc.py          # только один файл\npytest test_calc.py::test_add_positive   # один конкретный тест\npytest -k \"add and not negative\"         # по подстроке в имени\npytest -x                    # остановиться на первом падении\npytest --maxfail=3           # остановиться после трёх падений\npytest --lf                  # перезапустить только упавшие в прошлый раз\npytest -s                    # не перехватывать print (видеть вывод)\npytest -m slow               # только тесты с маркером slow\n```\n\nС ключом `-v` вывод выглядит так:\n\n```text\ntest_calc.py::test_add_positive PASSED                                   [ 33%]\ntest_calc.py::test_add_negative PASSED                                   [ 66%]\ntest_calc.py::test_divide FAILED                                         [100%]\n```\n\n### Сравнение дробных чисел: pytest.approx\n`0.1 + 0.2 == 0.3` — ложь из-за двоичного представления дробей. Для дробных результатов в pytest есть `approx`:\n\n```python\nfrom pytest import approx\n\ndef test_float():\n    assert 0.1 + 0.2 == approx(0.3)\n    assert [0.1 + 0.2, 0.2 + 0.4] == approx([0.3, 0.6])\n```\n\nПо умолчанию допускается относительная погрешность `1e-6` (одна миллионная от ожидаемого значения) или абсолютная `1e-12` — берётся бо́льшая из двух. Её можно задать: `approx(3.14, rel=1e-2)` или `approx(0, abs=1e-9)`. В стандартной библиотеке похожую работу делает `math.isclose(a, b, rel_tol=..., abs_tol=...)`.\n\n## Фикстуры\n\n### Что такое фикстура\nПочти каждому тесту нужна подготовка: создать объект, наполнить список, открыть временный файл, подключиться к базе. В `unittest` для этого есть `setUp`/`tearDown`. В pytest — **фикстуры**: функции, помеченные декоратором `@pytest.fixture`. Тест получает фикстуру, просто **назвав параметр её именем**:\n\n```python\nimport pytest\n\nclass Cart:\n    def __init__(self):\n        self.items = []\n\n    def add(self, name, price):\n        self.items.append((name, price))\n\n    def total(self):\n        return sum(price for _, price in self.items)\n\n@pytest.fixture\ndef cart():\n    c = Cart()\n    c.add(\"хлеб\", 50)\n    c.add(\"молоко\", 90)\n    return c\n\ndef test_total(cart):            # pytest видит параметр cart и вызывает фикстуру cart()\n    assert cart.total() == 140\n\ndef test_add(cart):              # здесь будет НОВАЯ корзина, не та, что в test_total\n    cart.add(\"сыр\", 300)\n    assert len(cart.items) == 3\n```\n\nКлючевые свойства:\n\n- фикстура вызывается **заново для каждого теста** (по умолчанию), поэтому тесты не влияют друг на друга;\n- тест объявляет, что ему нужно, а не создаёт это сам — это называется **внедрение зависимостей** (dependency injection);\n- одну фикстуру используют много тестов — подготовка не копируется.\n\n### Подготовка и уборка: yield\nЕсли после теста нужно что-то убрать (закрыть файл, удалить запись, отключиться), фикстуру пишут **генератором**: всё до `yield` — подготовка, значение после `yield` получает тест, всё после `yield` выполнится, когда тест закончится, даже если он упал:\n\n```python\n@pytest.fixture\ndef db():\n    print(\"подключаемся\")\n    conn = {\"users\": []}       # представим, что это соединение с базой\n    yield conn                 # тест работает здесь\n    conn.clear()\n    print(\"отключаемся\")\n```\n\nВы уже знаете генераторы: pytest вызывает `next()`, чтобы дойти до `yield` и получить значение, а после теста ещё раз `next()`, чтобы выполнить уборку (и ожидает `StopIteration`). Так устроена и наша самодельная версия:\n\n```python\ndef db():\n    print(\"подключаемся\")\n    yield {\"users\": []}\n    print(\"отключаемся\")\n\ndef run_with_fixture(test, fixture):\n    gen = fixture()\n    value = next(gen)           # подготовка\n    try:\n        test(value)\n    finally:\n        try:\n            next(gen)           # уборка\n        except StopIteration:\n            pass\n\ndef test_users(conn):\n    conn[\"users\"].append(\"ann\")\n    print(\"в базе:\", conn[\"users\"])\n\nrun_with_fixture(test_users, db)\n# подключаемся\n# в базе: ['ann']\n# отключаемся\n```\n\n### Фикстуры, которые используют другие фикстуры\nФикстура тоже может принимать параметры-фикстуры. pytest сам построит цепочку и вызовет всё в правильном порядке, а уборку сделает в обратном:\n\n```python\n@pytest.fixture\ndef db():\n    yield {\"users\": []}\n\n@pytest.fixture\ndef user(db):                   # фикстура user зависит от db\n    db[\"users\"].append(\"ann\")\n    return \"ann\"\n\ndef test_user_in_db(db, user):  # db здесь — тот же объект, что получила фикстура user\n    assert user in db[\"users\"]\n```\n\nВ пределах одного теста каждая фикстура создаётся **один раз** и кэшируется: `test_user_in_db` и `user` получают одну и ту же базу.\n\n### Область действия: scope\nПо умолчанию фикстура живёт один тест (`scope=\"function\"`). Если подготовка дорогая (например, запуск тестового сервера), её можно разделить между тестами:\n\n- `scope=\"function\"` — новая для каждого теста (по умолчанию);\n- `scope=\"class\"` — одна на класс с тестами;\n- `scope=\"module\"` — одна на файл с тестами;\n- `scope=\"package\"` — одна на пакет;\n- `scope=\"session\"` — одна на весь запуск pytest.\n\n```python\n@pytest.fixture(scope=\"module\")\ndef big_data():\n    print(\"загружаем данные (один раз на файл)\")\n    yield list(range(1_000_000))\n    print(\"освобождаем\")\n```\n\nУборка фикстуры с широкой областью выполняется, когда закончилась её область: для `module` — после последнего теста файла. Осторожно: общие изменяемые объекты — источник зависимостей между тестами. Если один тест изменил данные модульной фикстуры, другой увидит изменения. Широкие области используйте для того, что тесты только читают.\n\n### conftest.py: общие фикстуры\nФикстуры, нужные многим файлам, кладут в файл `conftest.py` в папке с тестами. pytest загружает его автоматически, импортировать ничего не нужно:\n\n```text\nproject/\n    shop/\n        cart.py\n    tests/\n        conftest.py        # фикстуры cart, db — видны во всех тестах папки tests\n        test_cart.py\n        test_orders.py\n```\n\n### Встроенные фикстуры\npytest поставляет полезные фикстуры «из коробки», их тоже получают по имени параметра:\n\n- `tmp_path` — новая временная папка для каждого теста. Это объект `pathlib.Path` (модуль `pathlib` подробно разберём позже): путь к файлу внутри неё строится оператором `/`, а методы `write_text`/`read_text` записывают и читают текст файла;\n- `capsys` — перехват вывода: `capsys.readouterr().out` — всё, что напечатано;\n- `monkeypatch` — временная подмена атрибутов, переменных окружения и элементов словарей, всё откатывается после теста;\n- `request` — информация о текущем тесте (нужна для параметризованных фикстур).\n\n```python\ndef save_report(path, lines):\n    path.write_text(\"\\n\".join(lines), encoding=\"utf-8\")\n\ndef test_save(tmp_path):\n    file = tmp_path / \"report.txt\"\n    save_report(file, [\"a\", \"b\"])\n    assert file.read_text(encoding=\"utf-8\") == \"a\\nb\"\n\ndef greet(name):\n    print(f\"Привет, {name}!\")\n\ndef test_greet(capsys):\n    greet(\"Аня\")\n    assert capsys.readouterr().out == \"Привет, Аня!\\n\"\n\nimport os   # os.environ — словарь переменных окружения программы\n\ndef test_env(monkeypatch):\n    monkeypatch.setenv(\"APP_MODE\", \"test\")\n    assert os.environ[\"APP_MODE\"] == \"test\"\n```\n\n### autouse и фабрики\n`@pytest.fixture(autouse=True)` — фикстура применяется ко всем тестам своей области без упоминания в параметрах (например, сброс глобального кэша перед каждым тестом).\n\n**Фикстура-фабрика** возвращает функцию, которая создаёт объекты с нужными настройками, — удобно, когда тесту нужно несколько разных объектов:\n\n```python\n@pytest.fixture\ndef make_user():\n    created = []\n    def make(name, age=18):\n        user = {\"name\": name, \"age\": age}\n        created.append(user)\n        return user\n    yield make\n    created.clear()            # уборка всего, что тест насоздавал\n\ndef test_two_users(make_user):\n    a = make_user(\"Аня\")\n    b = make_user(\"Боря\", age=30)\n    assert a[\"age\"] < b[\"age\"]\n```\n\n### Как pytest подставляет фикстуры: заглянем внутрь\nОткуда pytest знает, что тесту нужен `cart`? Он читает **имена параметров** функции. Это делает модуль `inspect` стандартной библиотеки (модуль для «осмотра» живых объектов программы, подробно — в уроке об abc, contextlib и inspect). Нам нужна одна его функция: `inspect.signature(func).parameters` — упорядоченный словарь параметров функции, ключи которого — имена параметров. Например, для `def f(a, b=1)` перебор `for name in inspect.signature(f).parameters` даст `a` и `b`. Соберём упрощённый механизм фикстур: декоратор регистрирует фикстуру в словаре, а запускатель по именам параметров теста находит и вызывает нужные:\n\n```python\nimport inspect\n\nFIXTURES = {}\n\ndef fixture(func):\n    FIXTURES[func.__name__] = func\n    return func\n\n@fixture\ndef numbers():\n    return [3, 1, 2]\n\n@fixture\ndef limit():\n    return 2\n\ndef run(test):\n    kwargs = {}\n    for name in inspect.signature(test).parameters:\n        kwargs[name] = FIXTURES[name]()\n    test(**kwargs)\n    print(test.__name__, \"PASSED\")\n\ndef test_sorted(numbers):\n    assert sorted(numbers) == [1, 2, 3]\n\ndef test_limit(numbers, limit):\n    assert len(numbers) > limit\n\nrun(test_sorted)   # test_sorted PASSED\nrun(test_limit)    # test_limit PASSED\n```\n\nНастоящий pytest делает то же самое, плюс кэширует фикстуры по областям, разрешает цепочки зависимостей и обрабатывает `yield`.\n\n## Параметризованные тесты\n\n### Проблема: один тест — много данных\nДопустим, нужно проверить функцию на десяти парах «вход — ожидаемый результат». Десять одинаковых функций — копипаста. Цикл внутри одного теста — плохо: при первом падении остальные случаи не проверятся, а в отчёте будет один тест вместо десяти.\n\n### @pytest.mark.parametrize\nМаркер `parametrize` превращает одну функцию в набор отдельных тестов:\n\n```python\nimport pytest\n\ndef is_even(n):\n    return n % 2 == 0\n\n@pytest.mark.parametrize(\"n, expected\", [\n    (0, True),\n    (1, False),\n    (10, True),\n    (-3, False),\n])\ndef test_is_even(n, expected):\n    assert is_even(n) == expected\n```\n\nПервый аргумент — имена параметров через запятую (строкой), второй — список наборов значений. pytest создаёт четыре теста с **идентификаторами** из значений:\n\n```text\ntest_even.py::test_is_even[0-True] PASSED\ntest_even.py::test_is_even[1-False] PASSED\ntest_even.py::test_is_even[10-True] PASSED\ntest_even.py::test_is_even[-3-False] PASSED\n```\n\nКаждый набор — независимый тест: падение одного не мешает остальным, а в отчёте сразу видно, какой именно случай сломался. Запустить один случай можно по его id: `pytest \"test_even.py::test_is_even[10-True]\"`.\n\n### Свои имена случаев: ids и pytest.param\nЕсли значения длинные или неговорящие, задайте имена:\n\n```python\n@pytest.mark.parametrize(\"text, expected\", [\n    (\"\", 0),\n    (\"one\", 1),\n    (\"a  b   c\", 3),\n], ids=[\"пусто\", \"одно-слово\", \"много-пробелов\"])\ndef test_words(text, expected):\n    assert len(text.split()) == expected\n```\n\n`pytest.param` позволяет задать id и маркеры отдельному случаю:\n\n```python\n@pytest.mark.parametrize(\"a, b, expected\", [\n    (1, 2, 3),\n    pytest.param(0.1, 0.2, 0.3, id=\"floats\", marks=pytest.mark.xfail),\n])\ndef test_add(a, b, expected):\n    assert a + b == expected\n```\n\n### Несколько декораторов: все сочетания\nЕсли поставить два `parametrize`, pytest переберёт **все сочетания** (декартово произведение):\n\n```python\n@pytest.mark.parametrize(\"x\", [0, 1])\n@pytest.mark.parametrize(\"y\", [2, 3])\ndef test_pairs(x, y):\n    assert x < y\n```\n\nПолучится 4 теста: `test_pairs[2-0]`, `test_pairs[2-1]`, `test_pairs[3-0]`, `test_pairs[3-1]`. Декоратор, стоящий ближе к функции (здесь `y`), применяется первым, поэтому его значение идёт первым в id, и он меняется медленнее.\n\n### Параметризованные фикстуры\nФикстуру тоже можно параметризовать — тогда **каждый** использующий её тест запустится для каждого значения. Текущее значение лежит в `request.param`:\n\n```python\n@pytest.fixture(params=[\"sqlite\", \"memory\"])\ndef storage(request):\n    if request.param == \"sqlite\":\n        return SqliteStorage(\":memory:\")\n    return MemoryStorage()\n\ndef test_save_and_load(storage):      # запустится дважды: [sqlite] и [memory]\n    storage.save(\"k\", 1)\n    assert storage.load(\"k\") == 1\n```\n\nТак одним набором тестов проверяют несколько реализаций одного интерфейса.\n\n### Параметризация своими руками\nРазберём, как это работает. Декоратор с аргументами (вы писали такие в уроке о декораторах) не меняет функцию, а **прикрепляет к ней** список наборов — так поступает и pytest (он хранит метки в атрибуте `pytestmark`). Запускатель разворачивает список в отдельные тесты и строит id:\n\n```python\ndef parametrize(names, cases):\n    def decorator(func):\n        func.cases = cases          # просто запоминаем наборы на функции\n        func.arg_names = names.replace(\" \", \"\").split(\",\")\n        return func\n    return decorator\n\ndef square(x):\n    return x * x\n\n@parametrize(\"x, expected\", [(2, 4), (3, 9), (-1, 2)])\ndef test_square(x, expected):\n    assert square(x) == expected\n\ndef run(test):\n    for case in test.cases:\n        kwargs = dict(zip(test.arg_names, case))\n        case_id = \"-\".join(str(v) for v in case)\n        try:\n            test(**kwargs)\n            print(f\"{test.__name__}[{case_id}] PASSED\")\n        except AssertionError:\n            print(f\"{test.__name__}[{case_id}] FAILED\")\n\nrun(test_square)\n# test_square[2-4] PASSED\n# test_square[3-9] PASSED\n# test_square[-1-2] FAILED\n```\n\n## Типичные ошибки\n- **Тест не находится.** Проверьте имя файла (`test_*.py`), имя функции (`test...`), что у класса `Test...` нет `__init__`.\n- **Тесты зависят друг от друга.** Один тест меняет глобальный список или общую фикстуру с `scope=\"module\"`, другой на это рассчитывает. Тесты должны проходить в любом порядке и по одному.\n- **Фикстуру вызвали напрямую.** `cart()` внутри теста — ошибка; фикстуру получают только параметром.\n- **Опечатка в имени параметра.** `def test_x(crat)` — pytest сообщит `fixture 'crat' not found` и покажет список доступных фикстур.\n- **Сравнение дробных через ==.** Используйте `pytest.approx` или `math.isclose`.\n- **Цикл вместо параметризации.** Падение на первом наборе скрывает остальные; используйте `parametrize`.\n- **assert с кортежем.** `assert (x == 1, \"сообщение\")` всегда истинен: непустой кортеж — это True. Правильно: `assert x == 1, \"сообщение\"`.\n\n## Итоги\n- pytest — самый популярный фреймворк тестов: функции вместо классов, обычный `assert` с подробными отчётами, плагины.\n- Тесты собираются по именам: файлы `test_*.py`/`*_test.py`, функции `test*`, классы `Test*`.\n- Маркеры `skip`, `skipif`, `xfail`, свои маркеры и ключи `-k`, `-m`, `-x`, `--lf` помогают управлять запуском.\n- Фикстуры — подготовка и уборка, внедряемые по имени параметра; `yield` разделяет подготовку и уборку; `scope` задаёт время жизни; общие фикстуры живут в `conftest.py`.\n- `@pytest.mark.parametrize` превращает один тест в набор независимых случаев с понятными id; несколько декораторов дают все сочетания; фикстуры тоже параметризуются через `params`.\n",
    "tasks": [
      {
        "q": "Напишите проверку в стиле pytest на обычном assert. Дана функция скидки (перепишите её без изменений):\n\ndef discount(price, percent):\n    return price - price * percent // 100\n\nНапишите функцию check(price, percent, expected), которая вычисляет result = discount(price, percent) и проверяет его оператором assert с сообщением вида «discount(100, 10) = 90, ожидали 91». Программа читает наборы данных, вызывает check для каждого и перехватывает AssertionError.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк, в каждой три целых числа через пробел: цена (от 0 до 10000), процент скидки (от 0 до 100) и ожидаемый результат.\n\nВыходные данные:\nДля каждого набора одна строка: «OK», если проверка прошла, иначе «ошибка: » и текст сообщения assert (формат «discount(цена, процент) = результат, ожидали ожидаемое»). Последняя строка: «итого: X из n», где X — число прошедших проверок.",
        "lang": "python",
        "solution": "def discount(price, percent):\n    return price - price * percent // 100\n\n\ndef check(price, percent, expected):\n    result = discount(price, percent)\n    assert result == expected, f\"discount({price}, {percent}) = {result}, ожидали {expected}\"\n\n\nn = int(input())\nok = 0\nfor _ in range(n):\n    price, percent, expected = map(int, input().split())\n    try:\n        check(price, percent, expected)\n        print(\"OK\")\n        ok += 1\n    except AssertionError as e:\n        print(\"ошибка:\", e)\nprint(f\"итого: {ok} из {n}\")\n",
        "method": "Сообщение после запятой в assert становится текстом AssertionError, его и печатаем через «except AssertionError as e». Именно так pytest показывает пояснение к упавшей проверке. Важно: assert пишется без скобок вокруг условия и сообщения — «assert (условие, \"текст\")» всегда истинен, потому что непустой кортеж считается True.",
        "tests": [
          {
            "input": "3\n100 10 90\n250 20 200\n99 50 50",
            "expected": "OK\nOK\nOK\nитого: 3 из 3"
          },
          {
            "input": "2\n1000 15 850\n7 0 6",
            "expected": "OK\nошибка: discount(7, 0) = 7, ожидали 6\nитого: 1 из 2"
          },
          {
            "input": "4\n0 50 0\n101 1 100\n55 100 0\n10 33 7",
            "expected": "OK\nOK\nOK\nOK\nитого: 4 из 4"
          }
        ]
      },
      {
        "q": "Соберите маленький запускатель тестов, похожий на pytest. Тесты регистрируются декоратором @test (добавляет функцию в список TESTS и возвращает её без изменений), а декоратор с аргументом @skip(причина) помечает тест как пропущенный (сохраняет причину в атрибуте функции skip_reason). Тесты проверяют список целых чисел data, прочитанный из ввода.\n\nОбъявите тесты именно в таком порядке (у test_all_positive над def сначала @test, потом @skip(\"ещё не готово\")):\ntest_sorted — assert data == sorted(data)\ntest_unique — assert len(set(data)) == len(data)\ntest_all_positive — assert all(x > 0 for x in data), помечен skip с причиной «ещё не готово»\ntest_ratio — assert data[0] / data[-1] <= 10\ntest_small — assert max(data) < 100\n\nЗапускатель перебирает TESTS по порядку. Пропущенный тест не вызывается. AssertionError означает FAILED, любое другое исключение — ERROR с именем типа исключения.\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 10 чисел, каждое от 0 до 1000).\n\nВыходные данные:\nПо строке на каждый тест: «имя PASSED», «имя FAILED», «имя ERROR ИмяИсключения» или «имя SKIPPED (причина)». Последняя строка: «P passed, F failed, E errors, S skipped».",
        "lang": "python",
        "solution": "TESTS = []\n\n\ndef test(func):\n    TESTS.append(func)\n    return func\n\n\ndef skip(reason):\n    def decorator(func):\n        func.skip_reason = reason\n        return func\n    return decorator\n\n\ndata = list(map(int, input().split()))\n\n\n@test\ndef test_sorted():\n    assert data == sorted(data)\n\n\n@test\ndef test_unique():\n    assert len(set(data)) == len(data)\n\n\n@test\n@skip(\"ещё не готово\")\ndef test_all_positive():\n    assert all(x > 0 for x in data)\n\n\n@test\ndef test_ratio():\n    assert data[0] / data[-1] <= 10\n\n\n@test\ndef test_small():\n    assert max(data) < 100\n\n\npassed = failed = errors = skipped = 0\nfor t in TESTS:\n    name = t.__name__\n    if hasattr(t, \"skip_reason\"):\n        print(f\"{name} SKIPPED ({t.skip_reason})\")\n        skipped += 1\n        continue\n    try:\n        t()\n    except AssertionError:\n        print(name, \"FAILED\")\n        failed += 1\n    except Exception as e:\n        print(name, \"ERROR\", type(e).__name__)\n        errors += 1\n    else:\n        print(name, \"PASSED\")\n        passed += 1\nprint(f\"{passed} passed, {failed} failed, {errors} errors, {skipped} skipped\")\n",
        "method": "Список TESTS играет роль сбора тестов (collection): декоратор не меняет функцию, а только запоминает её — как pytest запоминает маркеры на функции. Декораторы применяются снизу вверх, поэтому @skip успевает поставить атрибут до регистрации. В запускателе порядок except важен: сначала AssertionError (провал проверки), потом Exception (ошибка в самом тесте — например, ZeroDivisionError при делении на ноль). Блок else выполняется, только если исключения не было.",
        "tests": [
          {
            "input": "1 2 3",
            "expected": "test_sorted PASSED\ntest_unique PASSED\ntest_all_positive SKIPPED (ещё не готово)\ntest_ratio PASSED\ntest_small PASSED\n4 passed, 0 failed, 0 errors, 1 skipped"
          },
          {
            "input": "5 3 5 120",
            "expected": "test_sorted FAILED\ntest_unique FAILED\ntest_all_positive SKIPPED (ещё не готово)\ntest_ratio PASSED\ntest_small FAILED\n1 passed, 3 failed, 0 errors, 1 skipped"
          },
          {
            "input": "40 0",
            "expected": "test_sorted FAILED\ntest_unique PASSED\ntest_all_positive SKIPPED (ещё не готово)\ntest_ratio ERROR ZeroDivisionError\ntest_small PASSED\n2 passed, 1 failed, 1 errors, 1 skipped"
          }
        ]
      },
      {
        "q": "Смоделируйте фикстуру pytest с подготовкой и уборкой через yield. Фикстура account — генератор: печатает «  setup: открываем счёт», создаёт словарь {\"balance\": start}, отдаёт его через yield, а после yield печатает «  teardown: баланс X» (X — текущий баланс). Каждый тест снимает со счёта свою сумму и проверяет assert, что баланс не ушёл в минус (сообщение «уход в минус»).\n\nНапишите функцию run(test, fixture), которая получает значение фикстуры через next(), вызывает тест, печатает результат и в блоке finally выполняет уборку вторым next() (перехватывая StopIteration). Каждый тест получает новый счёт.\n\nВходные данные:\nВ первой строке — целое число start (от 0 до 1000), начальный баланс. Во второй — суммы списаний через пробел (от 1 до 5 целых чисел от 1 до 2000), по одной на тест.\n\nВыходные данные:\nДля каждого теста по порядку четыре строки: «тест i: снять S» (i с 1), строка setup, «  PASSED» или «  FAILED: уход в минус», строка teardown.",
        "lang": "python",
        "solution": "start = int(input())\namounts = list(map(int, input().split()))\n\n\ndef account():\n    print(\"  setup: открываем счёт\")\n    acc = {\"balance\": start}\n    yield acc\n    print(f\"  teardown: баланс {acc['balance']}\")\n\n\ndef make_test(amount):\n    def test_withdraw(acc):\n        acc[\"balance\"] -= amount\n        assert acc[\"balance\"] >= 0, \"уход в минус\"\n    return test_withdraw\n\n\ndef run(test, fixture):\n    gen = fixture()\n    value = next(gen)\n    try:\n        test(value)\n        print(\"  PASSED\")\n    except AssertionError as e:\n        print(\"  FAILED:\", e)\n    finally:\n        try:\n            next(gen)\n        except StopIteration:\n            pass\n\n\nfor i, amount in enumerate(amounts, 1):\n    print(f\"тест {i}: снять {amount}\")\n    run(make_test(amount), account)\n",
        "method": "Первый next() выполняет код фикстуры до yield и возвращает подготовленный объект. Второй next() продолжает генератор после yield — это уборка; генератор заканчивается и выбрасывает StopIteration, который мы глушим. Уборка стоит в finally, поэтому выполняется и после упавшего теста — так же ведёт себя pytest. Фикстура вызывается заново для каждого теста, поэтому каждый тест начинает с баланса start.",
        "tests": [
          {
            "input": "100\n30 150",
            "expected": "тест 1: снять 30\n  setup: открываем счёт\n  PASSED\n  teardown: баланс 70\nтест 2: снять 150\n  setup: открываем счёт\n  FAILED: уход в минус\n  teardown: баланс -50"
          },
          {
            "input": "50\n50 10 60",
            "expected": "тест 1: снять 50\n  setup: открываем счёт\n  PASSED\n  teardown: баланс 0\nтест 2: снять 10\n  setup: открываем счёт\n  PASSED\n  teardown: баланс 40\nтест 3: снять 60\n  setup: открываем счёт\n  FAILED: уход в минус\n  teardown: баланс -10"
          },
          {
            "input": "0\n1",
            "expected": "тест 1: снять 1\n  setup: открываем счёт\n  FAILED: уход в минус\n  teardown: баланс -1"
          }
        ]
      },
      {
        "q": "Смоделируйте, как pytest подставляет фикстуры по именам параметров. Зарегистрируйте декоратором @fixture (кладёт функцию в словарь FIXTURES по её имени) две фикстуры: numbers возвращает список чисел из первой строки ввода, factor — число из второй строки. Каждый вызов фикстуры увеличивает её счётчик в словаре calls.\n\nТесты (объявите в этом порядке и сложите в список):\ntest_sum(numbers) — assert sum(numbers) > 0\ntest_scaled(numbers, factor) — assert max(numbers) * factor <= 100\ntest_factor(factor) — assert factor > 0\ntest_plain() — assert 1 + 2 == 3\ntest_typo(nubmers) — assert nubmers (опечатка в имени параметра)\n\nЗапускатель берёт имена параметров теста через inspect.signature(test).parameters, вызывает для каждого свою фикстуру (заново для каждого теста) и передаёт значения именованными аргументами. Если фикстуры с таким именем нет, тест не запускается.\n\nВходные данные:\nПервая строка — целые числа через пробел (от 1 до 10 чисел от -100 до 100). Вторая строка — целое число factor (от -10 до 10).\n\nВыходные данные:\nПо строке на тест: «имя(параметры через запятую и пробел) PASSED» или «... FAILED»; для отсутствующей фикстуры — «имя(параметры) ERROR: fixture 'имя_параметра' not found». Последняя строка: «вызовы фикстур: numbers=A, factor=B».",
        "lang": "python",
        "solution": "import inspect\n\nFIXTURES = {}\ncalls = {\"numbers\": 0, \"factor\": 0}\nline_numbers = list(map(int, input().split()))\nline_factor = int(input())\n\n\ndef fixture(func):\n    FIXTURES[func.__name__] = func\n    return func\n\n\n@fixture\ndef numbers():\n    calls[\"numbers\"] += 1\n    return list(line_numbers)\n\n\n@fixture\ndef factor():\n    calls[\"factor\"] += 1\n    return line_factor\n\n\ndef test_sum(numbers):\n    assert sum(numbers) > 0\n\n\ndef test_scaled(numbers, factor):\n    assert max(numbers) * factor <= 100\n\n\ndef test_factor(factor):\n    assert factor > 0\n\n\ndef test_plain():\n    assert 1 + 2 == 3\n\n\ndef test_typo(nubmers):\n    assert nubmers\n\n\ndef run(test):\n    names = list(inspect.signature(test).parameters)\n    title = f\"{test.__name__}({', '.join(names)})\"\n    for name in names:\n        if name not in FIXTURES:\n            print(f\"{title} ERROR: fixture '{name}' not found\")\n            return\n    kwargs = {}\n    for name in names:\n        kwargs[name] = FIXTURES[name]()\n    try:\n        test(**kwargs)\n        print(title, \"PASSED\")\n    except AssertionError:\n        print(title, \"FAILED\")\n\n\nfor t in [test_sum, test_scaled, test_factor, test_plain, test_typo]:\n    run(t)\nprint(f\"вызовы фикстур: numbers={calls['numbers']}, factor={calls['factor']}\")\n",
        "method": "inspect.signature(test).parameters — упорядоченный словарь параметров, перебор даёт их имена. По имени находим фикстуру в FIXTURES, вызываем её и собираем словарь kwargs, который передаём тесту через **kwargs. Сначала проверяем, что все фикстуры существуют, — тогда для теста с опечаткой ни одна фикстура не вызывается зря, а сообщение повторяет настоящее «fixture 'nubmers' not found» из pytest. numbers вызывается дважды (test_sum и test_scaled), factor — дважды: фикстуры по умолчанию создаются заново для каждого теста.",
        "tests": [
          {
            "input": "1 2 3\n5",
            "expected": "test_sum(numbers) PASSED\ntest_scaled(numbers, factor) PASSED\ntest_factor(factor) PASSED\ntest_plain() PASSED\ntest_typo(nubmers) ERROR: fixture 'nubmers' not found\nвызовы фикстур: numbers=2, factor=2"
          },
          {
            "input": "-5 2\n-3",
            "expected": "test_sum(numbers) FAILED\ntest_scaled(numbers, factor) PASSED\ntest_factor(factor) FAILED\ntest_plain() PASSED\ntest_typo(nubmers) ERROR: fixture 'nubmers' not found\nвызовы фикстур: numbers=2, factor=2"
          },
          {
            "input": "50 10\n3",
            "expected": "test_sum(numbers) PASSED\ntest_scaled(numbers, factor) FAILED\ntest_factor(factor) PASSED\ntest_plain() PASSED\ntest_typo(nubmers) ERROR: fixture 'nubmers' not found\nвызовы фикстур: numbers=2, factor=2"
          }
        ]
      },
      {
        "q": "Смоделируйте область действия фикстуры (scope). Фикстура items — генератор: печатает «setup items», отдаёт новый список [1, 2, 3], после yield печатает «teardown items». Тесты:\ntest_append(items) — добавляет 4 в список и проверяет assert len(items) == 4\ntest_len(items) — assert len(items) == 3\ntest_first(items) — assert items[0] == 1\n\nПри scope «function» фикстура создаётся перед каждым тестом и убирается сразу после него. При scope «module» она создаётся перед первым тестом, общая для всех тестов, а убирается после последнего. Программа запускает тесты в заданном порядке (один тест может встречаться несколько раз).\n\nВходные данные:\nВ первой строке — слово function или module. Во второй — имена тестов через пробел (от 1 до 6 имён из перечисленных трёх).\n\nВыходные данные:\nСтроки setup/teardown в моменты создания и уборки фикстуры и по строке на каждый тест: «имя PASSED» или «имя FAILED». Последняя строка: «создано фикстур: K».",
        "lang": "python",
        "solution": "scope = input().strip()\norder = input().split()\ncreated = 0\n\n\ndef items():\n    global created\n    created += 1\n    print(\"setup items\")\n    yield [1, 2, 3]\n    print(\"teardown items\")\n\n\ndef test_append(items):\n    items.append(4)\n    assert len(items) == 4\n\n\ndef test_len(items):\n    assert len(items) == 3\n\n\ndef test_first(items):\n    assert items[0] == 1\n\n\nTESTS = {\"test_append\": test_append, \"test_len\": test_len, \"test_first\": test_first}\n\n\ndef finish(gen):\n    try:\n        next(gen)\n    except StopIteration:\n        pass\n\n\ndef run_one(name, value):\n    try:\n        TESTS[name](value)\n        print(name, \"PASSED\")\n    except AssertionError:\n        print(name, \"FAILED\")\n\n\nif scope == \"module\":\n    gen = items()\n    value = next(gen)\n    for name in order:\n        run_one(name, value)\n    finish(gen)\nelse:\n    for name in order:\n        gen = items()\n        value = next(gen)\n        run_one(name, value)\n        finish(gen)\nprint(\"создано фикстур:\", created)\n",
        "method": "Разница только в том, где стоят создание и уборка: для function — внутри цикла по тестам, для module — вокруг всего цикла. С общим списком test_append меняет данные, и следующий test_len падает: так широкая область фикстуры создаёт зависимость между тестами. Поэтому scope=\"module\" и \"session\" используют для того, что тесты только читают.",
        "tests": [
          {
            "input": "function\ntest_append test_len test_first",
            "expected": "setup items\ntest_append PASSED\nteardown items\nsetup items\ntest_len PASSED\nteardown items\nsetup items\ntest_first PASSED\nteardown items\nсоздано фикстур: 3"
          },
          {
            "input": "module\ntest_append test_len test_first",
            "expected": "setup items\ntest_append PASSED\ntest_len FAILED\ntest_first PASSED\nteardown items\nсоздано фикстур: 1"
          },
          {
            "input": "module\ntest_len test_first test_append test_append",
            "expected": "setup items\ntest_len PASSED\ntest_first PASSED\ntest_append PASSED\ntest_append FAILED\nteardown items\nсоздано фикстур: 1"
          }
        ]
      },
      {
        "q": "Напишите свою версию @pytest.mark.parametrize. Декоратор parametrize(names, cases) получает строку имён параметров через запятую и список наборов (кортежей), сохраняет на функции атрибуты arg_names (список имён без пробелов) и cases и возвращает функцию. Запускатель для каждого набора вызывает тест с именованными аргументами и печатает id в стиле pytest: значения набора через дефис в квадратных скобках.\n\nТестируемая функция дана (перепишите её без изменений — в ней есть ошибка, которую должны поймать тесты):\n\ndef digit_sum(n):\n    total = 0\n    while n > 0:\n        total += n % 10\n        n //= 10\n    return total\n\nТест: @parametrize(\"n, expected\", CASES), def test_digit_sum(n, expected): assert digit_sum(n) == expected. Список CASES прочитайте из ввода до объявления теста.\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 6). Далее k строк, в каждой два целых числа через пробел: n (от -10000 до 10000) и ожидаемая сумма цифр числа n (для отрицательного числа — сумма цифр его модуля).\n\nВыходные данные:\nПо строке на набор: «test_digit_sum[n-expected] PASSED» или «... FAILED». Последняя строка: «P passed, F failed».",
        "lang": "python",
        "solution": "def digit_sum(n):\n    total = 0\n    while n > 0:\n        total += n % 10\n        n //= 10\n    return total\n\n\ndef parametrize(names, cases):\n    def decorator(func):\n        func.arg_names = names.replace(\" \", \"\").split(\",\")\n        func.cases = cases\n        return func\n    return decorator\n\n\nk = int(input())\nCASES = []\nfor _ in range(k):\n    n, expected = map(int, input().split())\n    CASES.append((n, expected))\n\n\n@parametrize(\"n, expected\", CASES)\ndef test_digit_sum(n, expected):\n    assert digit_sum(n) == expected\n\n\ndef run(test):\n    passed = failed = 0\n    for case in test.cases:\n        kwargs = dict(zip(test.arg_names, case))\n        case_id = \"-\".join(str(v) for v in case)\n        try:\n            test(**kwargs)\n            print(f\"{test.__name__}[{case_id}] PASSED\")\n            passed += 1\n        except AssertionError:\n            print(f\"{test.__name__}[{case_id}] FAILED\")\n            failed += 1\n    print(f\"{passed} passed, {failed} failed\")\n\n\nrun(test_digit_sum)\n",
        "method": "Декоратор с аргументами — это функция, возвращающая декоратор. Он ничего не запускает, а лишь прикрепляет наборы к функции (pytest тоже хранит метки на функции). zip(arg_names, case) склеивает имена с значениями, dict превращает пары в kwargs. Каждый набор — отдельный тест с отдельным результатом: отрицательные числа выявляют ошибку digit_sum (цикл while n > 0 сразу заканчивается), а остальные случаи всё равно проверяются.",
        "tests": [
          {
            "input": "3\n123 6\n0 0\n9999 36",
            "expected": "test_digit_sum[123-6] PASSED\ntest_digit_sum[0-0] PASSED\ntest_digit_sum[9999-36] PASSED\n3 passed, 0 failed"
          },
          {
            "input": "2\n-12 3\n505 10",
            "expected": "test_digit_sum[-12-3] FAILED\ntest_digit_sum[505-10] PASSED\n1 passed, 1 failed"
          },
          {
            "input": "4\n7 7\n-5 5\n1000 1\n38 11",
            "expected": "test_digit_sum[7-7] PASSED\ntest_digit_sum[-5-5] FAILED\ntest_digit_sum[1000-1] PASSED\ntest_digit_sum[38-11] PASSED\n3 passed, 1 failed"
          }
        ]
      },
      {
        "q": "Два декоратора @pytest.mark.parametrize над одним тестом дают все сочетания значений. Повторите это. Декоратор parametrize(name, values) добавляет пару (name, values) в конец списка func.params (создайте список, если атрибута ещё нет). Тест объявлен так:\n\n@parametrize(\"x\", XS)\n@parametrize(\"y\", YS)\ndef test_less(x, y):\n    assert x < y\n\nДекораторы применяются снизу вверх, поэтому первым в params окажется y. Запускатель строит все сочетания: первый параметр списка меняется медленнее всех, последний — быстрее. id теста — значения в порядке params через дефис, как в pytest: test_less[2-0], test_less[2-1], ...\n\nВходные данные:\nПервая строка — значения x (от 1 до 4 целых чисел через пробел). Вторая строка — значения y (от 1 до 4 целых чисел через пробел).\n\nВыходные данные:\nПо строке на сочетание: «test_less[id] PASSED» или «test_less[id] FAILED». Последняя строка: «всего N: P passed, F failed».",
        "lang": "python",
        "solution": "XS = list(map(int, input().split()))\nYS = list(map(int, input().split()))\n\n\ndef parametrize(name, values):\n    def decorator(func):\n        if not hasattr(func, \"params\"):\n            func.params = []\n        func.params.append((name, values))\n        return func\n    return decorator\n\n\n@parametrize(\"x\", XS)\n@parametrize(\"y\", YS)\ndef test_less(x, y):\n    assert x < y\n\n\ndef run(test):\n    combos = [{}]\n    for name, values in test.params:\n        new = []\n        for combo in combos:\n            for v in values:\n                d = dict(combo)\n                d[name] = v\n                new.append(d)\n        combos = new\n    passed = failed = 0\n    for combo in combos:\n        case_id = \"-\".join(str(combo[name]) for name, _ in test.params)\n        try:\n            test(**combo)\n            print(f\"{test.__name__}[{case_id}] PASSED\")\n            passed += 1\n        except AssertionError:\n            print(f\"{test.__name__}[{case_id}] FAILED\")\n            failed += 1\n    print(f\"всего {len(combos)}: {passed} passed, {failed} failed\")\n\n\nrun(test_less)\n",
        "method": "Сочетания строятся постепенно: начинаем со списка из одного пустого словаря и для каждого параметра размножаем каждый частичный набор на все его значения. Параметр, обработанный первым, оказывается во внешнем цикле и меняется медленнее. Число тестов равно произведению длин списков значений — при параметризации легко получить сотни тестов, поэтому сочетания стоит выбирать осознанно.",
        "tests": [
          {
            "input": "0 1\n2 3",
            "expected": "test_less[2-0] PASSED\ntest_less[2-1] PASSED\ntest_less[3-0] PASSED\ntest_less[3-1] PASSED\nвсего 4: 4 passed, 0 failed"
          },
          {
            "input": "5\n1 5 9",
            "expected": "test_less[1-5] FAILED\ntest_less[5-5] FAILED\ntest_less[9-5] PASSED\nвсего 3: 1 passed, 2 failed"
          },
          {
            "input": "1 2 3\n2 4",
            "expected": "test_less[2-1] PASSED\ntest_less[2-2] FAILED\ntest_less[2-3] FAILED\ntest_less[4-1] PASSED\ntest_less[4-2] PASSED\ntest_less[4-3] PASSED\nвсего 6: 4 passed, 2 failed"
          }
        ]
      },
      {
        "q": "Напишите аналог pytest.approx для сравнения дробных чисел. Функция approx_equal(actual, expected, rel=1e-6, abs_tol=1e-12) возвращает True, если abs(actual - expected) <= max(rel * abs(expected), abs_tol). Для каждой пары чисел выведите результат обычного сравнения == и результат approx_equal.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 6). Далее n строк, в каждой: два дробных числа actual и expected через пробел и, возможно, третье число — своя относительная погрешность rel.\n\nВыходные данные:\nДля каждой строки: «==: True/False, approx: True/False».",
        "lang": "python",
        "solution": "def approx_equal(actual, expected, rel=1e-6, abs_tol=1e-12):\n    return abs(actual - expected) <= max(rel * abs(expected), abs_tol)\n\n\nn = int(input())\nfor _ in range(n):\n    parts = input().split()\n    actual = float(parts[0])\n    expected = float(parts[1])\n    if len(parts) == 3:\n        result = approx_equal(actual, expected, rel=float(parts[2]))\n    else:\n        result = approx_equal(actual, expected)\n    print(f\"==: {actual == expected}, approx: {result}\")\n",
        "method": "Дробные числа хранятся в двоичном виде приближённо, поэтому 0.1 + 0.2 даёт 0.30000000000000004 и сравнение == ложно. Сравнение с допуском — стандартный приём: относительный допуск масштабируется вместе с ожидаемым значением, а абсолютный нужен для сравнения с нулём (относительная погрешность от нуля — ноль). Именно так по умолчанию работает pytest.approx; в стандартной библиотеке есть похожая math.isclose.",
        "tests": [
          {
            "input": "2\n0.30000000000000004 0.3\n0.31 0.3",
            "expected": "==: False, approx: True\n==: False, approx: False"
          },
          {
            "input": "3\n3.14159 3.14 0.01\n1e-13 0\n100.0001 100",
            "expected": "==: False, approx: True\n==: False, approx: True\n==: False, approx: False"
          },
          {
            "input": "2\n2.5 2.5\n1000001 1000000",
            "expected": "==: True, approx: True\n==: False, approx: True"
          }
        ]
      },
      {
        "q": "Смоделируйте параметризованную фикстуру: один набор тестов прогоняется для каждой реализации. Есть две реализации подсчёта слов (перепишите без изменений):\n\ndef count_split(text):\n    return len(text.split())\n\ndef count_naive(text):\n    return text.count(\" \") + 1\n\nФикстура counter получает параметр (как request.param в pytest) и возвращает реализацию из словаря IMPLS = {\"split\": count_split, \"naive\": count_naive}; список параметров — [\"split\", \"naive\"]. Тест test_count(counter, text, expected) проверяет assert counter(text) == expected. Для каждого параметра фикстуры по порядку прогоните все случаи из ввода.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 5). Далее n строк вида «ожидаемое|текст»: ожидаемое число слов, вертикальная черта и сам текст (текст может быть пустым и содержать несколько пробелов подряд, но не начинается и не заканчивается пробелом).\n\nВыходные данные:\nПо строке на каждый прогон: «test_count[параметр-номер] PASSED» или «... FAILED» (номер случая с 1). После прогонов каждого параметра — строка «параметр: P из n».",
        "lang": "python",
        "solution": "def count_split(text):\n    return len(text.split())\n\n\ndef count_naive(text):\n    return text.count(\" \") + 1\n\n\nIMPLS = {\"split\": count_split, \"naive\": count_naive}\nPARAMS = [\"split\", \"naive\"]\n\n\ndef counter(param):\n    return IMPLS[param]\n\n\ndef test_count(counter, text, expected):\n    assert counter(text) == expected\n\n\nn = int(input())\ncases = []\nfor _ in range(n):\n    expected, text = input().split(\"|\", 1)\n    cases.append((text, int(expected)))\n\nfor param in PARAMS:\n    ok = 0\n    for i, (text, expected) in enumerate(cases, 1):\n        impl = counter(param)\n        try:\n            test_count(impl, text, expected)\n            print(f\"test_count[{param}-{i}] PASSED\")\n            ok += 1\n        except AssertionError:\n            print(f\"test_count[{param}-{i}] FAILED\")\n    print(f\"{param}: {ok} из {n}\")\n",
        "method": "split(\"|\", 1) делит строку только по первой черте, поэтому текст сохраняется целиком. Внешний цикл по параметрам фикстуры, внутренний — по случаям: так pytest запускает каждый тест для каждого значения params. Тесты те же, а наивная реализация проваливается на пустом тексте и на нескольких пробелах подряд — ради этого и проверяют несколько реализаций одним набором тестов.",
        "tests": [
          {
            "input": "2\n3|раз два три\n1|слово",
            "expected": "test_count[split-1] PASSED\ntest_count[split-2] PASSED\nsplit: 2 из 2\ntest_count[naive-1] PASSED\ntest_count[naive-2] PASSED\nnaive: 2 из 2"
          },
          {
            "input": "3\n0|\n2|два  пробела\n4|a b c d",
            "expected": "test_count[split-1] PASSED\ntest_count[split-2] PASSED\ntest_count[split-3] PASSED\nsplit: 3 из 3\ntest_count[naive-1] FAILED\ntest_count[naive-2] FAILED\ntest_count[naive-3] PASSED\nnaive: 1 из 3"
          },
          {
            "input": "1\n3|один   два три",
            "expected": "test_count[split-1] PASSED\nsplit: 1 из 1\ntest_count[naive-1] FAILED\nnaive: 0 из 1"
          }
        ]
      },
      {
        "q": "Установите pytest на своём компьютере (pip install pytest) и напишите небольшой проект с настоящими тестами.\n\nЧто сделать:\n1. Файл shop.py с классом Cart: методы add(name, price, qty=1), total() и remove(name) (если товара нет — ValueError).\n2. Файл conftest.py с фикстурой empty_cart и фикстурой filled_cart, которая использует empty_cart и добавляет два товара. Добавьте в фикстуру yield и print в уборке.\n3. Файл test_shop.py: тест total для пустой и заполненной корзины, параметризованный тест add с 4 наборами (имя, цена, количество, ожидаемая сумма) и своими ids, тест с маркером xfail и тест с skip.\n4. Запустите pytest -v, затем pytest -v -s (увидите print из уборки), pytest -k add и pytest --lf после того, как специально сломаете один тест.\n\nРезультат:\npytest -v показывает каждый тест отдельной строкой, параметризованные — с вашими ids в квадратных скобках, итоговая строка вида «6 passed, 1 skipped, 1 xfailed».",
        "lang": "python",
        "check": false,
        "solution": "# shop.py\nclass Cart:\n    def __init__(self):\n        self.items = {}\n\n    def add(self, name, price, qty=1):\n        old_price, old_qty = self.items.get(name, (price, 0))\n        self.items[name] = (price, old_qty + qty)\n\n    def total(self):\n        return sum(price * qty for price, qty in self.items.values())\n\n    def remove(self, name):\n        if name not in self.items:\n            raise ValueError(f\"нет товара {name}\")\n        del self.items[name]\n\n\n# conftest.py\nimport pytest\nfrom shop import Cart\n\n\n@pytest.fixture\ndef empty_cart():\n    return Cart()\n\n\n@pytest.fixture\ndef filled_cart(empty_cart):\n    empty_cart.add(\"хлеб\", 50)\n    empty_cart.add(\"молоко\", 90, qty=2)\n    yield empty_cart\n    print(\"уборка корзины\")\n\n\n# test_shop.py\nimport pytest\n\n\ndef test_empty_total(empty_cart):\n    assert empty_cart.total() == 0\n\n\ndef test_filled_total(filled_cart):\n    assert filled_cart.total() == 230\n\n\n@pytest.mark.parametrize(\"name, price, qty, expected\", [\n    (\"сыр\", 300, 1, 300),\n    (\"сок\", 120, 3, 360),\n    (\"вода\", 0, 5, 0),\n    (\"чай\", 99, 2, 198),\n], ids=[\"один\", \"три-сока\", \"бесплатно\", \"два-чая\"])\ndef test_add(empty_cart, name, price, qty, expected):\n    empty_cart.add(name, price, qty)\n    assert empty_cart.total() == expected\n\n\n@pytest.mark.xfail(reason=\"скидки ещё не реализованы\")\ndef test_discount(filled_cart):\n    assert filled_cart.total() == 200\n\n\n@pytest.mark.skip(reason=\"оплата появится позже\")\ndef test_pay(filled_cart):\n    ...\n",
        "method": "Фикстуры из conftest.py доступны во всех тестах папки без импорта. filled_cart получает empty_cart как параметр — pytest сам строит цепочку. Параметризованный тест с ids даёт понятные имена вроде test_add[три-сока], а маркеры skip и xfail видны в итоговой строке отдельными счётчиками. Ключ -s отключает перехват вывода, поэтому print из уборки становится виден."
      }
    ],
    "quiz": [
      {
        "q": "Какие функции pytest по умолчанию соберёт как тесты из файла test_calc.py?",
        "o": [
          "Все функции файла",
          "Функции, имена которых начинаются с test",
          "Только функции с декоратором @pytest.test",
          "Функции, которые заканчиваются на _check"
        ],
        "a": 1,
        "e": "pytest собирает файлы test_*.py и *_test.py, а в них — функции с именами на test и методы test* в классах Test* без __init__."
      },
      {
        "q": "Чем проверка в pytest отличается от проверки в unittest?",
        "o": [
          "В pytest нужен метод self.assertEqual",
          "В pytest проверки пишут через print",
          "В pytest используется обычный assert, а pytest сам показывает сравниваемые значения",
          "В pytest проверки невозможны без плагинов"
        ],
        "a": 2,
        "e": "pytest переписывает assert в тестовых файлах и при падении показывает промежуточные значения, поэтому отдельные методы assert* не нужны."
      },
      {
        "q": "Что выведет запуск: assert (1 == 2, \"ошибка\")?",
        "o": [
          "Ничего: непустой кортеж истинен, проверка всегда проходит",
          "AssertionError: ошибка",
          "SyntaxError",
          "AssertionError без сообщения"
        ],
        "a": 0,
        "e": "Скобки превращают условие и сообщение в кортеж из двух элементов, а непустой кортеж — это True. Правильно: assert 1 == 2, \"ошибка\"."
      },
      {
        "q": "Как тест получает фикстуру cart в pytest?",
        "o": [
          "Вызывает cart() в начале теста",
          "Импортирует её из conftest.py",
          "Наследует класс Fixture",
          "Объявляет параметр с именем cart"
        ],
        "a": 3,
        "e": "pytest читает имена параметров теста и подставляет значения фикстур с такими же именами. Вызывать фикстуру напрямую нельзя."
      },
      {
        "q": "Что делает код фикстуры после yield?",
        "o": [
          "Ничего, он никогда не выполняется",
          "Выполняется после теста как уборка, даже если тест упал",
          "Выполняется перед тестом",
          "Выполняется, только если тест прошёл"
        ],
        "a": 1,
        "e": "Код до yield — подготовка, значение yield получает тест, а код после yield — уборка, которую pytest выполняет после теста в любом случае."
      },
      {
        "q": "Фикстура объявлена с scope=\"module\". Сколько раз она создаётся для файла с пятью тестами, которые её используют?",
        "o": [
          "Пять раз",
          "Ни разу",
          "Один раз на файл",
          "Один раз на каждый класс"
        ],
        "a": 2,
        "e": "Область module означает одну фикстуру на весь тестовый файл; уборка выполняется после последнего теста файла."
      },
      {
        "q": "Зачем нужен файл conftest.py?",
        "o": [
          "Хранить фикстуры, общие для тестов папки, без импорта",
          "Хранить список тестов для запуска",
          "Отключать ненужные тесты",
          "Это обязательный файл с настройками Python"
        ],
        "a": 0,
        "e": "pytest загружает conftest.py автоматически, и его фикстуры видны всем тестам этой папки и вложенных."
      },
      {
        "q": "Сколько тестов создаст pytest для @pytest.mark.parametrize(\"x\", [1, 2, 3]) над @pytest.mark.parametrize(\"y\", [4, 5])?",
        "o": [
          "5",
          "3",
          "2",
          "6"
        ],
        "a": 3,
        "e": "Два декоратора parametrize дают все сочетания значений: 3 × 2 = 6 тестов."
      },
      {
        "q": "Почему параметризация лучше цикла по случаям внутри одного теста?",
        "o": [
          "Цикл в тестах запрещён синтаксисом",
          "Каждый случай становится отдельным тестом: падение одного не скрывает остальные, в отчёте видно, какой случай сломался",
          "Параметризованные тесты выполняются быстрее",
          "Цикл не умеет работать с assert"
        ],
        "a": 1,
        "e": "В цикле первое падение прерывает тест, остальные случаи не проверяются, а отчёт показывает один тест вместо многих."
      },
      {
        "q": "Что выдаст pytest для 0.1 + 0.2 == pytest.approx(0.3)?",
        "o": [
          "False, как и обычное ==",
          "TypeError",
          "True: approx сравнивает с допустимой погрешностью",
          "Предупреждение о дробях"
        ],
        "a": 2,
        "e": "approx по умолчанию допускает относительную погрешность 1e-6, поэтому 0.30000000000000004 считается равным 0.3."
      }
    ]
  },
  {
    "id": "pya-16-3",
    "body": "## О чём этот урок\nХорошие модульные тесты быстрые и изолированные: они проверяют одну функцию или класс, не трогая сеть, настоящую базу данных, часы и файловую систему. Но код почти всегда от чего-то зависит. В этом уроке разберём четыре темы, без которых не обходится тестирование реального проекта:\n\n- **Mock-объекты** — подменяем зависимости «двойниками» и проверяем, как с ними общался код;\n- **тестирование исключений** — проверяем, что код правильно сообщает об ошибках;\n- **интеграционное тестирование** — проверяем, что части системы работают вместе;\n- **покрытие кода** — измеряем, какие строки тесты вообще выполнили.\n\nМодуль `unittest.mock` входит в стандартную библиотеку, поэтому все примеры с ним работают и в приложении. Инструменты pytest и coverage — сторонние пакеты, их примеры запускайте на своём компьютере (`pip install pytest coverage pytest-cov`).\n\n## Mock-объекты\n\n### Зачем подменять зависимости\nПредставьте функцию, которая берёт курс валют с сайта банка и пересчитывает цену. Если тест обращается к настоящему сайту, он медленный, зависит от интернета и даёт разные результаты в разные дни. Решение — подменить настоящую зависимость **тестовым двойником** (test double). Двойники бывают разные:\n\n- **заглушка (stub)** — просто возвращает заранее заданные ответы;\n- **фейк (fake)** — упрощённая, но рабочая реализация (например, словарь вместо базы данных);\n- **мок (mock)** — двойник, который ещё и **запоминает**, как его вызывали, чтобы тест мог это проверить;\n- **шпион (spy)** — обёртка вокруг настоящего объекта, которая записывает вызовы и передаёт их дальше.\n\nСамое удобное, когда зависимость передаётся параметром, — тогда в тесте её легко заменить:\n\n```python\ndef price_in_rub(price_usd, get_rate):\n    return round(price_usd * get_rate(\"USD\"), 2)\n\ndef fake_rate(code):          # заглушка вместо обращения к сайту\n    return 90.0\n\nprint(price_in_rub(10, fake_rate))   # 900.0\n```\n\n### unittest.mock.Mock\nПисать заглушки руками утомительно. Класс `Mock` из модуля `unittest.mock` создаёт объект, который принимает любые вызовы и обращения к атрибутам и всё записывает:\n\n```python\nfrom unittest.mock import Mock\n\nget_rate = Mock(return_value=90.0)    # что вернуть при вызове\n\nprint(get_rate(\"USD\"))                # 90.0\nprint(get_rate(\"EUR\", fresh=True))    # 90.0\nprint(get_rate.called)                # True\nprint(get_rate.call_count)            # 2\nprint(get_rate.call_args)             # call('EUR', fresh=True)  — последний вызов\nprint(get_rate.call_args_list)        # [call('USD'), call('EUR', fresh=True)]\n```\n\nЛюбой атрибут мока — тоже мок, он создаётся при первом обращении. Поэтому мок может изображать целый объект:\n\n```python\napi = Mock()\napi.get_user.return_value = {\"name\": \"Аня\"}\n\nprint(api.get_user(7))             # {'name': 'Аня'}\nprint(api.get_user.call_args)      # call(7)\nprint(api.mock_calls)              # [call.get_user(7)]\n```\n\n`call_args` — объект `call`, у него есть `.args` (кортеж позиционных аргументов) и `.kwargs` (словарь именованных): `get_rate.call_args.args[0]` — это `'EUR'`.\n\n### Проверки вызовов\nУ мока есть методы-проверки; если условие не выполнено, они выбрасывают `AssertionError` (то есть тест падает):\n\n```python\nsend = Mock()\nsend(\"ann@example.com\", subject=\"Привет\")\n\nsend.assert_called()                                   # вызывали хотя бы раз\nsend.assert_called_once()                              # ровно один раз\nsend.assert_called_with(\"ann@example.com\", subject=\"Привет\")   # последний вызов\nsend.assert_called_once_with(\"ann@example.com\", subject=\"Привет\")\nsend.assert_any_call(\"ann@example.com\", subject=\"Привет\")      # хоть один такой вызов\nMock().assert_not_called()                             # ни разу\n```\n\nСбросить всю историю можно методом `reset_mock()`.\n\n> Опечатка в имени проверки опасна: у обычного атрибута мока любое имя «работает». Поэтому Mock выбрасывает AttributeError для неизвестных имён, начинающихся с assert, assret, asert и подобных, — но лучше просто писать имена внимательно.\n\n### side_effect: исключения, последовательности, функции\n`return_value` всегда возвращает одно и то же. `side_effect` даёт больше контроля:\n\n```python\nfrom unittest.mock import Mock\n\n# 1) исключение — мок выбросит его при вызове\nbroken = Mock(side_effect=ConnectionError(\"нет сети\"))\ntry:\n    broken()\nexcept ConnectionError as e:\n    print(\"ошибка:\", e)            # ошибка: нет сети\n\n# 2) последовательность — каждый вызов берёт следующий элемент\ndice = Mock(side_effect=[6, 2, 5])\nprint(dice(), dice(), dice())       # 6 2 5\n# четвёртый вызов выбросит StopIteration\n\n# элемент-исключение в последовательности будет выброшен\nflaky = Mock(side_effect=[TimeoutError(), \"данные\"])\ntry:\n    flaky()\nexcept TimeoutError:\n    print(\"первая попытка не удалась\")\nprint(flaky())                      # данные\n\n# 3) функция — вызывается с теми же аргументами, её результат возвращается\ndouble = Mock(side_effect=lambda x: x * 2)\nprint(double(21))                   # 42\n```\n\nПоследовательность из ошибок и успешного ответа — классический способ протестировать **повторные попытки** (retry): код должен пережить временные сбои.\n\n### MagicMock и магические методы\n`Mock` не поддерживает «магию»: `len(Mock())` даст `TypeError`. `MagicMock` — подкласс `Mock` с заранее настроенными магическими методами (`__len__`, `__iter__`, `__enter__`/`__exit__`, `__getitem__` и другими):\n\n```python\nfrom unittest.mock import MagicMock\n\nm = MagicMock()\nm.__len__.return_value = 3\nm.__iter__.return_value = iter([1, 2, 3])\nprint(len(m))          # 3\nprint(list(m))         # [1, 2, 3]\n\nwith m as inside:      # работает как контекстный менеджер\n    print(inside is m.__enter__.return_value)   # True\n```\n\n### spec: защита от опечаток\nМок принимает **любые** атрибуты, поэтому тест может «пройти» с опечаткой: `repo.sve(user)` вместо `repo.save(user)`. Параметр `spec` ограничивает мок атрибутами настоящего класса:\n\n```python\nfrom unittest.mock import Mock, create_autospec\n\nclass Repo:\n    def save(self, user):\n        ...\n\nrepo = Mock(spec=Repo)\nrepo.save(\"ann\")           # можно: такой метод есть\ntry:\n    repo.sve(\"ann\")        # опечатка\nexcept AttributeError as e:\n    print(\"AttributeError\")    # AttributeError\n\nstrict = create_autospec(Repo, instance=True)\nstrict.save(\"ann\")         # проверяется даже число аргументов\ntry:\n    strict.save()          # забыли аргумент\nexcept TypeError:\n    print(\"TypeError\")         # TypeError\n```\n\n### patch: подмена по имени\nЧасто зависимость не передаётся параметром, а берётся из модуля или класса. `patch` временно заменяет атрибут моком и **обязательно возвращает** оригинал после выхода из блока — даже если тест упал. Самый простой вариант — `patch.object(объект, \"имя_атрибута\")`:\n\n```python\nfrom unittest.mock import patch\n\nclass Weather:\n    def temperature(self):\n        raise RuntimeError(\"ходим в интернет\")   # в тестах так нельзя\n\ndef advice(weather):\n    return \"куртка\" if weather.temperature() < 10 else \"футболка\"\n\nwith patch.object(Weather, \"temperature\", return_value=5) as fake:\n    print(advice(Weather()))       # куртка\n    print(fake.call_count)         # 1\n# после блока у Weather снова настоящий метод\n```\n\n`patch` работает и как **декоратор** — мок передаётся тесту дополнительным аргументом:\n\n```python\n@patch.object(Weather, \"temperature\", return_value=25)\ndef test_hot(fake_temperature):\n    assert advice(Weather()) == \"футболка\"\n    fake_temperature.assert_called_once()\n```\n\nЕсть ещё `patch(\"путь.к.имени\")` строкой и `patch.dict(словарь, {...})` для временного изменения словаря (например, `os.environ`).\n\n### Главное правило patch: подменяйте там, где имя используется\nПусть модуль `shop/orders.py` написал `from shop.payments import charge` и вызывает `charge(...)`. Имя `charge` теперь живёт **в модуле orders**. Подмена `patch(\"shop.payments.charge\")` не сработает — orders держит старую ссылку. Правильно: `patch(\"shop.orders.charge\")`. Вспомните урок о пространствах имён: `from ... import` создаёт новое имя в импортирующем модуле.\n\n### Моки в pytest\nВ pytest для подмены есть встроенная фикстура `monkeypatch`, а плагин `pytest-mock` даёт фикстуру `mocker` — тот же `unittest.mock`, но откат делается автоматически после теста:\n\n```python\ndef test_advice(monkeypatch):\n    monkeypatch.setattr(Weather, \"temperature\", lambda self: 0)\n    assert advice(Weather()) == \"куртка\"\n\ndef test_advice_mocker(mocker):            # pip install pytest-mock\n    fake = mocker.patch.object(Weather, \"temperature\", return_value=30)\n    assert advice(Weather()) == \"футболка\"\n    fake.assert_called_once()\n```\n\n### Не увлекайтесь моками\nТест, где замокано всё, проверяет не поведение, а то, что код вызывает методы в определённом порядке. Такой тест ломается при любом рефакторинге и при этом может пропустить настоящую ошибку. Подменяйте **внешние границы**: сеть, время, случайность, платёжные системы, отправку писем. Собственную логику проверяйте по-настоящему.\n\n## Тестирование исключений\n\n### Почему это отдельная задача\nОшибочный ввод — часть контракта функции: `withdraw(-5)` должна выбросить `ValueError`, а не тихо уменьшить баланс. Тест должен проверить три вещи: исключение **было**, у него **правильный тип**, и (часто) **правильное сообщение**. Наивная запись забывает первый пункт:\n\n```python\ndef parse_age(text):\n    age = int(text)\n    if age < 0:\n        raise ValueError(\"возраст не может быть отрицательным\")\n    return age\n\n# ПЛОХО: если исключения не будет, тест молча пройдёт\ntry:\n    parse_age(\"-5\")\nexcept ValueError:\n    pass\n\n# Правильно вручную: else срабатывает, если исключения НЕ было\ntry:\n    parse_age(\"-5\")\nexcept ValueError as e:\n    print(\"ok:\", e)          # ok: возраст не может быть отрицательным\nelse:\n    raise AssertionError(\"ожидали ValueError\")\n```\n\n### unittest: assertRaises и assertRaisesRegex\nВ `unittest` для этого есть `assertRaises`. Удобнее всего — как контекстный менеджер; пойманное исключение доступно через `cm.exception`:\n\n```python\nimport unittest\n\nclass TestParseAge(unittest.TestCase):\n    def test_negative(self):\n        with self.assertRaises(ValueError) as cm:\n            parse_age(\"-5\")\n        self.assertIn(\"отрицательным\", str(cm.exception))\n\n    def test_not_a_number(self):\n        with self.assertRaises(ValueError):\n            parse_age(\"abc\")              # int(\"abc\") тоже даёт ValueError\n\n    def test_message(self):\n        with self.assertRaisesRegex(ValueError, \"отрицат\"):\n            parse_age(\"-1\")\n```\n\n`assertRaisesRegex` проверяет сообщение по регулярному выражению (подробно они будут в уроке о модуле `re`; простая подстрока — тоже корректное регулярное выражение). Есть и `assertWarns` для предупреждений.\n\nЕсли исключение не выброшено, тест падает с сообщением `AssertionError: ValueError not raised`. Если выброшено **другое** исключение, оно не перехватывается и тест завершается ошибкой (ERROR).\n\n### pytest.raises\nВ pytest то же делает `pytest.raises`:\n\n```python\nimport pytest\n\ndef test_negative():\n    with pytest.raises(ValueError, match=\"отрицательн\"):\n        parse_age(\"-5\")\n\ndef test_details():\n    with pytest.raises(ValueError) as excinfo:\n        parse_age(\"-5\")\n    assert \"возраст\" in str(excinfo.value)\n    assert excinfo.type is ValueError\n```\n\n`match` — регулярное выражение, которое ищется в тексте исключения. Если исключения не было, pytest сообщит `Failed: DID NOT RAISE <class 'ValueError'>`. Для параметризованных тестов, где одни случаи падают, а другие нет, используют `contextlib.nullcontext()` как «ожидание без исключения».\n\nВажно: внутри блока `with pytest.raises(...)` должна быть только та строка, которая должна выбросить исключение. Код после неё в блоке не выполнится:\n\n```python\nwith pytest.raises(ValueError):\n    parse_age(\"-5\")\n    assert False        # НЕ выполнится — исключение уже вылетело\n```\n\n### Как устроен raises: контекстный менеджер\nВы уже писали классы с `__enter__`/`__exit__`. `pytest.raises` — именно такой класс. `__exit__` получает тип исключения; если вернуть `True`, исключение считается обработанным и дальше не летит:\n\n```python\nclass raises:\n    def __init__(self, expected, contains=None):\n        self.expected = expected\n        self.contains = contains\n        self.value = None\n\n    def __enter__(self):\n        return self\n\n    def __exit__(self, exc_type, exc, tb):\n        if exc_type is None:\n            raise AssertionError(f\"DID NOT RAISE {self.expected.__name__}\")\n        if not issubclass(exc_type, self.expected):\n            return False                     # чужое исключение летит дальше\n        if self.contains is not None and self.contains not in str(exc):\n            raise AssertionError(f\"message mismatch: {exc}\")\n        self.value = exc\n        return True                          # исключение «проглочено»\n\nwith raises(ValueError, contains=\"отриц\") as r:\n    parse_age(\"-3\")\nprint(type(r.value).__name__)   # ValueError\n```\n\n### Проверка цепочки исключений и своих классов ошибок\nЕсли код перевыбрасывает ошибку через `raise NewError(...) from e`, тест может проверить и причину: `excinfo.value.__cause__` (в unittest — `cm.exception.__cause__`). Свои классы исключений проверяйте по самому точному типу: `pytest.raises(InsufficientFunds)` лучше, чем `pytest.raises(Exception)` — последний пропустит любую ошибку, даже опечатку в имени переменной (`NameError`).\n\n## Интеграционное тестирование\n\n### Пирамида тестов\nТесты делят по масштабу:\n\n- **модульные (unit)** — одна функция или класс, зависимости подменены. Их много, они быстрые;\n- **интеграционные** — несколько настоящих компонентов вместе: код + настоящая база данных, код + файловая система, два своих модуля;\n- **сквозные (end-to-end)** — вся система целиком, как её видит пользователь (например, через браузер). Их мало, они медленные.\n\nМодульные тесты проверяют каждую деталь, но не ловят ошибки **на стыках**: неправильный SQL-запрос, несовпадение формата данных между модулями, забытый `commit()`. Это задача интеграционных тестов.\n\n### Пример: сервис и настоящая база SQLite\nМодуль `sqlite3` из стандартной библиотеки умеет создавать базу прямо в памяти (`\":memory:\"`) — она быстрая, не оставляет файлов и идеально подходит для тестов:\n\n```python\nimport sqlite3\n\nclass UserRepo:\n    def __init__(self, conn):\n        self.conn = conn\n        conn.execute(\"CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY)\")\n\n    def add(self, name):\n        self.conn.execute(\"INSERT INTO users (name) VALUES (?)\", (name,))\n\n    def exists(self, name):\n        row = self.conn.execute(\"SELECT 1 FROM users WHERE name = ?\", (name,)).fetchone()\n        return row is not None\n\n    def count(self):\n        return self.conn.execute(\"SELECT COUNT(*) FROM users\").fetchone()[0]\n\nclass Registration:\n    def __init__(self, repo):\n        self.repo = repo\n\n    def register(self, name):\n        name = name.strip().lower()\n        if not name:\n            raise ValueError(\"пустое имя\")\n        if self.repo.exists(name):\n            raise ValueError(\"уже зарегистрирован\")\n        self.repo.add(name)\n\ndef test_registration_flow():\n    conn = sqlite3.connect(\":memory:\")\n    service = Registration(UserRepo(conn))\n    service.register(\"Ann\")\n    service.register(\" bob \")\n    try:\n        service.register(\"ANN\")              # тот же пользователь\n    except ValueError as e:\n        print(\"ожидаемо:\", e)\n    assert service.repo.count() == 2\n    conn.close()\n    print(\"интеграция OK\")\n\ntest_registration_flow()\n# ожидаемо: уже зарегистрирован\n# интеграция OK\n```\n\nЭтот тест проверяет одновременно логику сервиса, SQL-запросы репозитория и их совместную работу. Модульный тест с моком репозитория не заметил бы, например, ошибку в тексте SQL.\n\n### Изоляция интеграционных тестов\n- Каждый тест получает **свою** чистую базу или папку: в pytest — фикстурой (`sqlite3.connect(\":memory:\")` в фикстуре с `yield` и `conn.close()` в уборке) или встроенной `tmp_path`.\n- Если база общая и дорогая (настоящий PostgreSQL), каждый тест выполняется в транзакции, которая в конце откатывается (`rollback`).\n- Внешние сервисы, которыми вы не управляете (платёжный шлюз, чужой API), по-прежнему подменяют — или запускают их тестовые версии в контейнерах.\n\n```python\nimport sqlite3\nimport pytest\n\n@pytest.fixture\ndef conn():\n    c = sqlite3.connect(\":memory:\")\n    yield c\n    c.close()\n\n@pytest.mark.integration\ndef test_duplicate(conn):\n    service = Registration(UserRepo(conn))\n    service.register(\"ann\")\n    with pytest.raises(ValueError, match=\"уже\"):\n        service.register(\"Ann\")\n```\n\nИнтеграционные тесты медленнее, поэтому их помечают маркером и запускают отдельно: `pytest -m \"not integration\"` — быстрый прогон при разработке, `pytest` — полный перед отправкой кода.\n\n## Покрытие кода\n\n### Что такое покрытие\n**Покрытие** (coverage) — доля кода, которую выполнили тесты. Если строка ни разу не выполнилась во время тестов, про неё точно ничего не известно — она может содержать любую ошибку.\n\n- **Покрытие строк** (line coverage) — какой процент исполняемых строк выполнился хотя бы раз.\n- **Покрытие ветвей** (branch coverage) — для каждого `if` проверено ли и «да», и «нет». Строка `if x > 0: y = 1` может быть выполнена, но случай `x <= 0` так и не проверен — это покажет только покрытие ветвей.\n\n### coverage.py и pytest-cov\nСтандартный инструмент — пакет `coverage`:\n\n```bash\npip install coverage\ncoverage run -m pytest            # запустить тесты под наблюдением\ncoverage report -m                # таблица в терминале, -m = номера пропущенных строк\ncoverage html                     # подробный отчёт в папке htmlcov/\ncoverage run --branch -m pytest   # с покрытием ветвей\n```\n\n```text\nName          Stmts   Miss  Cover   Missing\n-------------------------------------------\ncalc.py           6      1    83%   5\ntest_calc.py      7      0   100%\n-------------------------------------------\nTOTAL            13      1    92%\n```\n\nКолонки: `Stmts` — исполняемые строки, `Miss` — невыполненные, `Cover` — процент, `Missing` — номера невыполненных строк. Здесь не протестирована строка 5 — ветка деления на ноль.\n\nС плагином `pytest-cov` всё делается одной командой:\n\n```bash\npip install pytest-cov\npytest --cov=calc --cov-report=term-missing\npytest --cov=calc --cov-fail-under=90     # упасть, если покрытие ниже 90%\n```\n\nНастройки хранят в `pyproject.toml` (или `.coveragerc`), а строки, которые не нужно учитывать, помечают комментарием `# pragma: no cover`:\n\n```text\n[tool.coverage.run]\nbranch = true\nsource = [\"calc\"]\n\n[tool.coverage.report]\nshow_missing = true\nfail_under = 90\n```\n\n### Как работает измерение покрытия\nИнтерпретатор умеет сообщать о каждой выполняемой строке. Функция `sys.settrace(tracer)` (модуль `sys` вы знаете) устанавливает «трассировщик»: Python вызывает его при входе в каждую функцию, а возвращённая им функция вызывается для каждой строки с событием `\"line\"` и номером строки `frame.f_lineno`. coverage.py использует этот механизм (а в новых версиях Python — более быстрый `sys.monitoring`). Маленький пример:\n\n```python\nimport sys\n\ndef sign(n):\n    if n > 0:\n        return \"плюс\"\n    elif n < 0:\n        return \"минус\"\n    return \"ноль\"\n\nexecuted = set()\n\ndef tracer(frame, event, arg):\n    if frame.f_code is sign.__code__:     # следим только за sign\n        if event == \"line\":\n            executed.add(frame.f_lineno - sign.__code__.co_firstlineno)\n        return tracer\n    return None\n\nsys.settrace(tracer)\nsign(5)\nsign(-5)\nsys.settrace(None)                        # обязательно выключаем\n\nprint(sorted(executed))   # [1, 2, 3, 4]\nprint(\"не выполнена строка 5: return 'ноль'\")\n```\n\nНомера здесь считаются от строки `def` (она нулевая). Строка 5 (`return \"ноль\"`) не выполнилась: случай `sign(0)` тесты не проверили.\n\n### 100% покрытия — не цель, а инструмент\n- Покрытие показывает, что код **выполнялся**, но не что его результат **проверили**. Тест без единого `assert` может дать 100%.\n- Высокое покрытие с плохими проверками хуже честных 80% с хорошими.\n- Полезнее всего смотреть на **непокрытые строки**: обычно это обработка ошибок и редкие ветки — именно там прячутся баги.\n- Разумный подход: требовать порог (`fail_under`) для нового кода и смотреть отчёт при ревью. Для проверки качества самих тестов существует **мутационное тестирование** (пакет `mutmut`): инструмент вносит в код маленькие ошибки («мутанты») и проверяет, что тесты их замечают.\n\n## Типичные ошибки\n- Мок без `spec` скрывает опечатки в именах методов.\n- `patch` указывает на модуль, где имя определено, а не где используется.\n- Проверка исключения через `try/except` без `else` или `fail` — тест проходит, даже если исключения не было.\n- `pytest.raises(Exception)` вместо конкретного типа ловит любые ошибки, включая опечатки.\n- Интеграционные тесты делят одну базу и мешают друг другу — давайте каждому тесту свою.\n- `sys.settrace` или подменённые атрибуты не возвращены на место — следующий код работает «странно». Используйте `with patch...` и всегда выключайте трассировку.\n- Погоня за 100% покрытия тестами без проверок.\n\n## Итоги\n- `unittest.mock.Mock` и `MagicMock` подменяют зависимости и записывают вызовы: `return_value`, `side_effect`, `call_count`, `call_args`, `assert_called_once_with`; `spec` и `create_autospec` защищают от опечаток.\n- `patch`, `patch.object`, `patch.dict` временно подменяют атрибуты и всегда возвращают оригинал; подменять нужно там, где имя используется.\n- Исключения проверяют через `assertRaises`/`assertRaisesRegex` в unittest и `pytest.raises(..., match=...)` в pytest; ручной вариант — `try/except/else`.\n- Интеграционные тесты проверяют стыки компонентов с настоящими зависимостями (например, SQLite в памяти), изолированные фикстурами.\n- Покрытие измеряют `coverage.py` или `pytest --cov`; оно находит непроверенный код, но не гарантирует качество проверок.\n",
    "tasks": [
      {
        "q": "Проверьте с помощью Mock, как функция отправляет уведомления. Функция (перепишите без изменений):\n\ndef send_alerts(temps, sender):\n    for t in temps:\n        if t > 30:\n            sender(f\"жарко: {t}\")\n        elif t < -20:\n            sender(f\"мороз: {t}\", urgent=True)\n\nВместо настоящей отправки передайте sender = Mock() из модуля unittest.mock, вызовите send_alerts и выведите, что записал мок.\n\nВходные данные:\nОдна строка — температуры, целые числа через пробел (от 1 до 10 чисел от -50 до 50).\n\nВыходные данные:\nПервая строка: «вызовов: N» (sender.call_count). Затем по строке на каждый вызов из sender.call_args_list: первый позиционный аргумент, пробел и слово «срочно», если был передан urgent=True, иначе «обычно». Последняя строка: «вызывали: True» или «вызывали: False» (sender.called).",
        "lang": "python",
        "solution": "from unittest.mock import Mock\n\n\ndef send_alerts(temps, sender):\n    for t in temps:\n        if t > 30:\n            sender(f\"жарко: {t}\")\n        elif t < -20:\n            sender(f\"мороз: {t}\", urgent=True)\n\n\ntemps = list(map(int, input().split()))\nsender = Mock()\nsend_alerts(temps, sender)\nprint(\"вызовов:\", sender.call_count)\nfor c in sender.call_args_list:\n    mark = \"срочно\" if c.kwargs.get(\"urgent\") else \"обычно\"\n    print(c.args[0], mark)\nprint(\"вызывали:\", sender.called)\n",
        "method": "Mock принимает любой вызов и записывает его аргументы. call_args_list — список объектов call, у каждого есть .args (кортеж позиционных аргументов) и .kwargs (словарь именованных). Печатаем именно их, а не repr объекта call, — так вывод не зависит от версии Python. Тест получился без настоящей рассылки: проверяется только то, что функция решила отправить.",
        "tests": [
          {
            "input": "35 10 -25 31",
            "expected": "вызовов: 3\nжарко: 35 обычно\nмороз: -25 срочно\nжарко: 31 обычно\nвызывали: True"
          },
          {
            "input": "0 5 -20 30",
            "expected": "вызовов: 0\nвызывали: False"
          },
          {
            "input": "-30",
            "expected": "вызовов: 1\nмороз: -30 срочно\nвызывали: True"
          }
        ]
      },
      {
        "q": "Протестируйте повторные попытки с помощью side_effect. Функция (перепишите без изменений):\n\ndef fetch_with_retry(fetch, attempts):\n    for _ in range(attempts):\n        try:\n            return fetch(\"/data\")\n        except ConnectionError:\n            pass\n    return None\n\nСоздайте fetch = Mock(side_effect=[...]) из ответов, описанных во вводе: слово err означает ConnectionError(\"сбой\"), слово timeout — TimeoutError(\"долго\"), любое другое слово — строку, которую вернёт вызов.\n\nВходные данные:\nПервая строка — целое число attempts (от 1 до 5). Вторая строка — ответы через пробел; их не меньше, чем attempts.\n\nВыходные данные:\nПервая строка: «результат: X», где X — вернувшееся значение, или «результат: None», если все попытки неудачны; если вылетело необработанное исключение — «необработанная ошибка: ИмяТипа». Вторая строка: «попыток: N» (fetch.call_count). Третья строка: «адрес: /data» — первый аргумент последнего вызова (fetch.call_args.args[0]).",
        "lang": "python",
        "solution": "from unittest.mock import Mock\n\n\ndef fetch_with_retry(fetch, attempts):\n    for _ in range(attempts):\n        try:\n            return fetch(\"/data\")\n        except ConnectionError:\n            pass\n    return None\n\n\nattempts = int(input())\neffects = []\nfor word in input().split():\n    if word == \"err\":\n        effects.append(ConnectionError(\"сбой\"))\n    elif word == \"timeout\":\n        effects.append(TimeoutError(\"долго\"))\n    else:\n        effects.append(word)\n\nfetch = Mock(side_effect=effects)\ntry:\n    print(\"результат:\", fetch_with_retry(fetch, attempts))\nexcept Exception as e:\n    print(\"необработанная ошибка:\", type(e).__name__)\nprint(\"попыток:\", fetch.call_count)\nprint(\"адрес:\", fetch.call_args.args[0])\n",
        "method": "Если side_effect — список, каждый вызов мока берёт следующий элемент: исключение выбрасывается, обычное значение возвращается. Так одним моком описывается сценарий «два сбоя, потом успех». TimeoutError не наследуется от ConnectionError, поэтому функция его не ловит — тест это и показывает. Мок записывает вызов, даже если тот закончился исключением, поэтому call_count считает все попытки.",
        "tests": [
          {
            "input": "3\nerr err данные",
            "expected": "результат: данные\nпопыток: 3\nадрес: /data"
          },
          {
            "input": "2\nerr err ok",
            "expected": "результат: None\nпопыток: 2\nадрес: /data"
          },
          {
            "input": "4\nerr timeout ok ok",
            "expected": "необработанная ошибка: TimeoutError\nпопыток: 2\nадрес: /data"
          }
        ]
      },
      {
        "q": "Покажите, как spec и create_autospec защищают от опечаток. Объявите класс:\n\nclass Repo:\n    def save(self, user):\n        pass\n\n    def find(self, name):\n        pass\n\nСоздайте repo = Mock(spec=Repo) и для каждого имени из первой строки ввода попробуйте получить атрибут через getattr(repo, имя). Затем создайте strict = create_autospec(Repo, instance=True) и вызовите strict.save с указанным во второй строке числом позиционных аргументов (каждый аргумент — строка \"u\").\n\nВходные данные:\nПервая строка — имена атрибутов через пробел (от 1 до 6 имён из латинских букв и _). Вторая строка — целое число k (от 0 до 3).\n\nВыходные данные:\nПо строке на имя: «имя: есть» или «имя: AttributeError». Последняя строка: «save с k арг.: ok» или «save с k арг.: TypeError».",
        "lang": "python",
        "solution": "from unittest.mock import Mock, create_autospec\n\n\nclass Repo:\n    def save(self, user):\n        pass\n\n    def find(self, name):\n        pass\n\n\nrepo = Mock(spec=Repo)\nfor name in input().split():\n    try:\n        getattr(repo, name)\n        print(f\"{name}: есть\")\n    except AttributeError:\n        print(f\"{name}: AttributeError\")\n\nk = int(input())\nstrict = create_autospec(Repo, instance=True)\ntry:\n    strict.save(*[\"u\"] * k)\n    print(f\"save с {k} арг.: ok\")\nexcept TypeError:\n    print(f\"save с {k} арг.: TypeError\")\n",
        "method": "Обычный Mock создаёт любой атрибут при обращении, поэтому опечатка repo.sve молча «сработает». С spec=Repo мок знает список настоящих атрибутов и на чужое имя бросает AttributeError. create_autospec идёт дальше и проверяет сигнатуру: save у экземпляра принимает ровно один аргумент (self подставляется сам), иначе TypeError — как у настоящего метода.",
        "tests": [
          {
            "input": "save sve find\n1",
            "expected": "save: есть\nsve: AttributeError\nfind: есть\nsave с 1 арг.: ok"
          },
          {
            "input": "delete find\n0",
            "expected": "delete: AttributeError\nfind: есть\nsave с 0 арг.: TypeError"
          },
          {
            "input": "save save_all\n2",
            "expected": "save: есть\nsave_all: AttributeError\nsave с 2 арг.: TypeError"
          }
        ]
      },
      {
        "q": "Подмените метод класса через patch.object. Объявите (без изменений):\n\nclass Clock:\n    def hour(self):\n        raise RuntimeError(\"настоящие часы в тестах не нужны\")\n\ndef greeting(clock):\n    h = clock.hour()\n    if h < 6:\n        return \"Доброй ночи\"\n    if h < 12:\n        return \"Доброе утро\"\n    if h < 18:\n        return \"Добрый день\"\n    return \"Добрый вечер\"\n\nДля каждого часа из ввода в блоке with patch.object(Clock, \"hour\", return_value=час) as fake вызовите greeting(Clock()) и проверьте fake.assert_called_once(). После всех блоков вызовите настоящий Clock().hour() и поймайте RuntimeError, чтобы убедиться, что оригинал восстановлен.\n\nВходные данные:\nОдна строка — часы через пробел (от 1 до 6 целых чисел от 0 до 23).\n\nВыходные данные:\nПо строке на час: «час: приветствие». Последняя строка: «оригинал восстановлен», если настоящий метод снова выбрасывает RuntimeError.",
        "lang": "python",
        "solution": "from unittest.mock import patch\n\n\nclass Clock:\n    def hour(self):\n        raise RuntimeError(\"настоящие часы в тестах не нужны\")\n\n\ndef greeting(clock):\n    h = clock.hour()\n    if h < 6:\n        return \"Доброй ночи\"\n    if h < 12:\n        return \"Доброе утро\"\n    if h < 18:\n        return \"Добрый день\"\n    return \"Добрый вечер\"\n\n\nfor h in map(int, input().split()):\n    with patch.object(Clock, \"hour\", return_value=h) as fake:\n        print(f\"{h}: {greeting(Clock())}\")\n        fake.assert_called_once()\n\ntry:\n    Clock().hour()\nexcept RuntimeError:\n    print(\"оригинал восстановлен\")\n",
        "method": "patch.object временно заменяет атрибут класса моком и возвращает оригинал при выходе из with — даже если внутри блока случилась ошибка. Поскольку метод подменён у класса, его получают все экземпляры, в том числе созданный внутри блока. Проверка после цикла важна: без восстановления подмена «протекла» бы в следующие тесты. В приложении это особенно заметно: все запуски идут в одном интерпретаторе.",
        "tests": [
          {
            "input": "3 9 15 21",
            "expected": "3: Доброй ночи\n9: Доброе утро\n15: Добрый день\n21: Добрый вечер\nоригинал восстановлен"
          },
          {
            "input": "0 12",
            "expected": "0: Доброй ночи\n12: Добрый день\nоригинал восстановлен"
          },
          {
            "input": "5 6 11 17 18 23",
            "expected": "5: Доброй ночи\n6: Доброе утро\n11: Доброе утро\n17: Добрый день\n18: Добрый вечер\n23: Добрый вечер\nоригинал восстановлен"
          }
        ]
      },
      {
        "q": "Используйте MagicMock как подделку функции открытия файла. Функция (перепишите без изменений):\n\ndef count_code_lines(opener, path):\n    count = 0\n    with opener(path, encoding=\"utf-8\") as f:\n        for line in f:\n            if not line.startswith(\"#\"):\n                count += 1\n    return count\n\nСоздайте opener = MagicMock() и настройте его так, чтобы with opener(...) as f отдавал список строк из ввода: opener.return_value.__enter__.return_value = lines. Вызовите функцию и выведите результаты проверок.\n\nВходные данные:\nПервая строка — путь к файлу (строка без пробелов). Вторая — целое число n (от 1 до 6). Далее n непустых строк «файла».\n\nВыходные данные:\nЧетыре строки: «строк кода: N»; «открыт: путь» (первый позиционный аргумент вызова opener); «кодировка: utf-8» (именованный аргумент encoding); «файл закрыт: True», если у объекта, возвращённого opener, был вызван __exit__ (opener.return_value.__exit__.called).",
        "lang": "python",
        "solution": "from unittest.mock import MagicMock\n\n\ndef count_code_lines(opener, path):\n    count = 0\n    with opener(path, encoding=\"utf-8\") as f:\n        for line in f:\n            if not line.startswith(\"#\"):\n                count += 1\n    return count\n\n\npath = input()\nn = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\n\nopener = MagicMock()\nopener.return_value.__enter__.return_value = lines\nprint(\"строк кода:\", count_code_lines(opener, path))\nprint(\"открыт:\", opener.call_args.args[0])\nprint(\"кодировка:\", opener.call_args.kwargs[\"encoding\"])\nprint(\"файл закрыт:\", opener.return_value.__exit__.called)\n",
        "method": "with вызывает у объекта __enter__ и __exit__. Обычный Mock их не поддерживает, а MagicMock — да. opener(...) возвращает opener.return_value, его __enter__ возвращает то, что мы настроили, — наш список строк, по нему и идёт цикл. Так функцию, работающую с файлом, проверяют без настоящего файла. В unittest.mock есть и готовая функция mock_open для той же задачи.",
        "tests": [
          {
            "input": "main.py\n3\n# комментарий\nx = 1\nprint(x)",
            "expected": "строк кода: 2\nоткрыт: main.py\nкодировка: utf-8\nфайл закрыт: True"
          },
          {
            "input": "a.txt\n2\n# один\n# два",
            "expected": "строк кода: 0\nоткрыт: a.txt\nкодировка: utf-8\nфайл закрыт: True"
          },
          {
            "input": "src/app.py\n4\nimport os\ndef f():\n    pass\n#end",
            "expected": "строк кода: 3\nоткрыт: src/app.py\nкодировка: utf-8\nфайл закрыт: True"
          }
        ]
      },
      {
        "q": "Проверьте исключения с помощью unittest. Объявите (без изменений; в функции есть ошибка — снятие нуля разрешено, хотя должно давать ValueError):\n\nclass InsufficientFunds(Exception):\n    pass\n\ndef withdraw(balance, amount):\n    if amount < 0:\n        raise ValueError(\"сумма должна быть положительной\")\n    if amount > balance:\n        raise InsufficientFunds(f\"не хватает {amount - balance}\")\n    return balance - amount\n\nСоздайте tc = unittest.TestCase() и для каждой проверки из ввода используйте with tc.assertRaises(Тип) as cm. Если ожидается «нет», просто вызовите функцию.\n\nВходные данные:\nПервая строка — баланс (целое число от 0 до 1000). Вторая — целое число n (от 1 до 5). Далее n строк: сумма (целое число от -100 до 2000) и ожидание — ValueError, InsufficientFunds или нет.\n\nВыходные данные:\nПо строке на проверку:\n«сумма: PASSED, Тип: сообщение исключения» — ожидаемое исключение выброшено;\n«сумма: PASSED, остаток X» — исключение не ожидалось и не было;\n«сумма: FAILED, текст AssertionError» — ожидаемое исключение не выброшено;\n«сумма: ERROR, ИмяТипа» — вылетело другое исключение.",
        "lang": "python",
        "solution": "import unittest\n\n\nclass InsufficientFunds(Exception):\n    pass\n\n\ndef withdraw(balance, amount):\n    if amount < 0:\n        raise ValueError(\"сумма должна быть положительной\")\n    if amount > balance:\n        raise InsufficientFunds(f\"не хватает {amount - balance}\")\n    return balance - amount\n\n\nEXC = {\"ValueError\": ValueError, \"InsufficientFunds\": InsufficientFunds}\ntc = unittest.TestCase()\nbalance = int(input())\nn = int(input())\nfor _ in range(n):\n    amount_text, expected = input().split()\n    amount = int(amount_text)\n    try:\n        if expected == \"нет\":\n            rest = withdraw(balance, amount)\n            print(f\"{amount}: PASSED, остаток {rest}\")\n        else:\n            with tc.assertRaises(EXC[expected]) as cm:\n                withdraw(balance, amount)\n            print(f\"{amount}: PASSED, {expected}: {cm.exception}\")\n    except AssertionError as e:\n        print(f\"{amount}: FAILED, {e}\")\n    except Exception as e:\n        print(f\"{amount}: ERROR, {type(e).__name__}\")\n",
        "method": "assertRaises как контекстный менеджер ловит исключение нужного типа, а пойманный объект кладёт в cm.exception. Если исключения не было, он сам выбрасывает AssertionError с текстом «ValueError not raised» — это и есть FAILED. Если вылетело исключение другого типа, assertRaises его не трогает и оно летит дальше — это ERROR. Экземпляр TestCase() без имени метода можно создать для таких проверок вне класса.",
        "tests": [
          {
            "input": "100\n3\n-5 ValueError\n150 InsufficientFunds\n40 нет",
            "expected": "-5: PASSED, ValueError: сумма должна быть положительной\n150: PASSED, InsufficientFunds: не хватает 50\n40: PASSED, остаток 60"
          },
          {
            "input": "50\n2\n0 ValueError\n60 ValueError",
            "expected": "0: FAILED, ValueError not raised\n60: ERROR, InsufficientFunds"
          },
          {
            "input": "10\n3\n10 нет\n11 InsufficientFunds\n-1 InsufficientFunds",
            "expected": "10: PASSED, остаток 0\n11: PASSED, InsufficientFunds: не хватает 1\n-1: ERROR, ValueError"
          }
        ]
      },
      {
        "q": "Напишите свой аналог pytest.raises и проверьте цепочку исключений. Объявите:\n\nclass ConfigError(Exception):\n    pass\n\ndef parse_port(text):\n    try:\n        port = int(text)\n    except ValueError as e:\n        raise ConfigError(f\"не число: {text}\") from e\n    if not 1 <= port <= 65535:\n        raise ConfigError(f\"вне диапазона: {port}\")\n    return port\n\nКласс raises(expected) — контекстный менеджер: __enter__ возвращает self; __exit__ при отсутствии исключения выбрасывает AssertionError(\"DID NOT RAISE ИмяТипа\"), при исключении другого типа возвращает False, а при нужном типе сохраняет исключение в self.value и возвращает True (исключение подавлено). Для каждой строки ввода выполните with raises(ConfigError) as r: parse_port(строка).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 5). Далее n строк, в каждой — текст без пробелов (возможный номер порта).\n\nВыходные данные:\nПо строке на каждую входную строку: «текст: DID NOT RAISE ConfigError», если исключения не было, иначе «текст: сообщение | причина: ИмяТипа» (тип из r.value.__cause__) или «текст: сообщение | причина: нет», если причины нет.",
        "lang": "python",
        "solution": "class ConfigError(Exception):\n    pass\n\n\ndef parse_port(text):\n    try:\n        port = int(text)\n    except ValueError as e:\n        raise ConfigError(f\"не число: {text}\") from e\n    if not 1 <= port <= 65535:\n        raise ConfigError(f\"вне диапазона: {port}\")\n    return port\n\n\nclass raises:\n    def __init__(self, expected):\n        self.expected = expected\n        self.value = None\n\n    def __enter__(self):\n        return self\n\n    def __exit__(self, exc_type, exc, tb):\n        if exc_type is None:\n            raise AssertionError(f\"DID NOT RAISE {self.expected.__name__}\")\n        if not issubclass(exc_type, self.expected):\n            return False\n        self.value = exc\n        return True\n\n\nn = int(input())\nfor _ in range(n):\n    line = input()\n    try:\n        with raises(ConfigError) as r:\n            parse_port(line)\n    except AssertionError as e:\n        print(f\"{line}: {e}\")\n        continue\n    cause = r.value.__cause__\n    cause_name = type(cause).__name__ if cause is not None else \"нет\"\n    print(f\"{line}: {r.value} | причина: {cause_name}\")\n",
        "method": "__exit__ получает тип, объект и traceback исключения (или три None). Возврат True означает «исключение обработано», и код после with продолжается. Запись raise ... from e сохраняет исходную ошибку в атрибуте __cause__ — тест может проверить, что ConfigError возник именно из-за ValueError.",
        "tests": [
          {
            "input": "3\nabc\n8080\n70000",
            "expected": "abc: не число: abc | причина: ValueError\n8080: DID NOT RAISE ConfigError\n70000: вне диапазона: 70000 | причина: нет"
          },
          {
            "input": "2\n0\n443",
            "expected": "0: вне диапазона: 0 | причина: нет\n443: DID NOT RAISE ConfigError"
          },
          {
            "input": "5\n12a\n-1\n1\n65535\n65536",
            "expected": "12a: не число: 12a | причина: ValueError\n-1: вне диапазона: -1 | причина: нет\n1: DID NOT RAISE ConfigError\n65535: DID NOT RAISE ConfigError\n65536: вне диапазона: 65536 | причина: нет"
          }
        ]
      },
      {
        "q": "Напишите интеграционный тест: сервис регистрации и настоящая база SQLite в памяти. Класс UserRepo(conn) в __init__ создаёт таблицу users (name TEXT PRIMARY KEY), методы add(name), exists(name) и names() (все имена, ORDER BY name). Класс Registration(repo), метод register(name): приводит имя к нижнему регистру после strip(); если имя пустое — ValueError(\"пустое имя\"); если уже есть — ValueError(\"уже зарегистрирован\"); иначе добавляет его. В конце проверьте через assert, что в базе ожидаемое количество имён, и закройте соединение.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 6). Далее n строк — имена (строки из букв, в разном регистре, либо символ «-», который означает пустое имя). Последняя строка — ожидаемое число пользователей в базе.\n\nВыходные данные:\nПо строке на имя: «имя_как_во_вводе: ok» или «имя_как_во_вводе: ошибка: сообщение». Затем «в базе: имена через запятую и пробел» (по алфавиту). Последняя строка: «проверка пройдена» или «проверка провалена: ожидали E, в базе K».",
        "lang": "python",
        "solution": "import sqlite3\n\n\nclass UserRepo:\n    def __init__(self, conn):\n        self.conn = conn\n        conn.execute(\"CREATE TABLE users (name TEXT PRIMARY KEY)\")\n\n    def add(self, name):\n        self.conn.execute(\"INSERT INTO users (name) VALUES (?)\", (name,))\n\n    def exists(self, name):\n        row = self.conn.execute(\"SELECT 1 FROM users WHERE name = ?\", (name,)).fetchone()\n        return row is not None\n\n    def names(self):\n        rows = self.conn.execute(\"SELECT name FROM users ORDER BY name\").fetchall()\n        return [row[0] for row in rows]\n\n\nclass Registration:\n    def __init__(self, repo):\n        self.repo = repo\n\n    def register(self, name):\n        name = name.strip().lower()\n        if not name:\n            raise ValueError(\"пустое имя\")\n        if self.repo.exists(name):\n            raise ValueError(\"уже зарегистрирован\")\n        self.repo.add(name)\n\n\nconn = sqlite3.connect(\":memory:\")\ntry:\n    repo = UserRepo(conn)\n    service = Registration(repo)\n    n = int(input())\n    for _ in range(n):\n        raw = input()\n        name = \"\" if raw == \"-\" else raw\n        try:\n            service.register(name)\n            print(f\"{raw}: ok\")\n        except ValueError as e:\n            print(f\"{raw}: ошибка: {e}\")\n    expected = int(input())\n    names = repo.names()\n    print(\"в базе:\", \", \".join(names))\n    try:\n        assert len(names) == expected, f\"ожидали {expected}, в базе {len(names)}\"\n        print(\"проверка пройдена\")\n    except AssertionError as e:\n        print(\"проверка провалена:\", e)\nfinally:\n    conn.close()\n",
        "method": "В отличие от модульного теста с моком репозитория, здесь работают настоящие SQL-запросы: ошибка в тексте запроса или в параметрах сразу проявится. База \":memory:\" создаётся заново при каждом запуске и исчезает после close(), поэтому тесты изолированы друг от друга. Соединение закрываем в finally — как уборку в фикстуре.",
        "tests": [
          {
            "input": "3\nAnn\nbob\nANN\n2",
            "expected": "Ann: ok\nbob: ok\nANN: ошибка: уже зарегистрирован\nв базе: ann, bob\nпроверка пройдена"
          },
          {
            "input": "2\n-\nZoe\n1",
            "expected": "-: ошибка: пустое имя\nZoe: ok\nв базе: zoe\nпроверка пройдена"
          },
          {
            "input": "4\nkate\nmax\nKate\nalex\n4",
            "expected": "kate: ok\nmax: ok\nKate: ошибка: уже зарегистрирован\nalex: ok\nв базе: alex, kate, max\nпроверка провалена: ожидали 4, в базе 3"
          }
        ]
      },
      {
        "q": "Измерьте покрытие строк функции с помощью sys.settrace, как это делает coverage.py. Функция (перепишите строка в строку, без пустых строк внутри):\n\ndef grade(score):\n    if score >= 90:\n        return \"отлично\"\n    if score >= 70:\n        return \"хорошо\"\n    if score >= 50:\n        return \"удовлетворительно\"\n    return \"плохо\"\n\nСтроки тела нумеруются от строки def (она нулевая): строки 1–7. Трассировщик tracer(frame, event, arg) реагирует только на кадры функции grade (frame.f_code is grade.__code__): при событии \"line\" добавляет в множество номер frame.f_lineno - grade.__code__.co_firstlineno и возвращает себя; для других кадров возвращает None. Включите трассировку, вызовите grade для каждого балла, выключите трассировку в finally (sys.settrace(None) — обязательно).\n\nВходные данные:\nОдна строка — баллы через пробел (от 1 до 6 целых чисел от 0 до 100).\n\nВыходные данные:\nПо строке на балл: «балл: оценка». Затем «выполнены: номера через пробел по возрастанию», «не выполнены: номера через пробел» (или «не выполнены: -», если таких нет) и «покрытие: P%» — целая часть от 100 * выполненные / 7.",
        "lang": "python",
        "solution": "import sys\n\n\ndef grade(score):\n    if score >= 90:\n        return \"отлично\"\n    if score >= 70:\n        return \"хорошо\"\n    if score >= 50:\n        return \"удовлетворительно\"\n    return \"плохо\"\n\n\nexecuted = set()\n\n\ndef tracer(frame, event, arg):\n    if frame.f_code is grade.__code__:\n        if event == \"line\":\n            executed.add(frame.f_lineno - grade.__code__.co_firstlineno)\n        return tracer\n    return None\n\n\nscores = list(map(int, input().split()))\nresults = []\nsys.settrace(tracer)\ntry:\n    for s in scores:\n        results.append(grade(s))\nfinally:\n    sys.settrace(None)\n\nfor s, r in zip(scores, results):\n    print(f\"{s}: {r}\")\nlines = sorted(executed)\nmissed = []\nfor i in range(1, 8):\n    if i not in executed:\n        missed.append(i)\nprint(\"выполнены:\", \" \".join(map(str, lines)))\nprint(\"не выполнены:\", \" \".join(map(str, missed)) if missed else \"-\")\nprint(f\"покрытие: {100 * len(lines) // 7}%\")\n",
        "method": "sys.settrace устанавливает глобальный трассировщик: при входе в каждую функцию Python вызывает его с событием \"call\", и если он вернул функцию, она получает события \"line\" для каждой выполняемой строки. Печать внутри трассировщика не нужна — копим номера в множестве и выводим после выключения. Выключение в finally обязательно: включённая трассировка замедляет всё последующее и мешает другим программам в том же интерпретаторе. Невыполненные строки — это непроверенные ветки, именно их показывает отчёт coverage.",
        "tests": [
          {
            "input": "95 40",
            "expected": "95: отлично\n40: плохо\nвыполнены: 1 2 3 5 7\nне выполнены: 4 6\nпокрытие: 71%"
          },
          {
            "input": "75 55 10",
            "expected": "75: хорошо\n55: удовлетворительно\n10: плохо\nвыполнены: 1 3 4 5 6 7\nне выполнены: 2\nпокрытие: 85%"
          },
          {
            "input": "100 80 60 0",
            "expected": "100: отлично\n80: хорошо\n60: удовлетворительно\n0: плохо\nвыполнены: 1 2 3 4 5 6 7\nне выполнены: -\nпокрытие: 100%"
          }
        ]
      },
      {
        "q": "На своём компьютере установите pytest, pytest-mock и pytest-cov (pip install pytest pytest-mock pytest-cov) и доведите покрытие небольшого модуля до 100% осмысленными тестами.\n\nЧто сделать:\n1. Файл weather.py: функция get_temperature(city), которая «ходит в интернет» (пусть просто выбрасывает RuntimeError), и функция advice(city): вызывает get_temperature; при ConnectionError возвращает «нет данных»; при температуре ниже 0 — «шапка», ниже 15 — «куртка», иначе — «футболка»; для пустого города выбрасывает ValueError(\"пустой город\").\n2. Файл test_weather.py: подмените get_temperature через mocker.patch(\"weather.get_temperature\", ...) (return_value и side_effect=ConnectionError), проверьте все ветки параметризацией, проверьте ValueError через pytest.raises(..., match=...) и что мок вызван с нужным городом (assert_called_once_with).\n3. Запустите pytest --cov=weather --cov-report=term-missing, посмотрите колонку Missing, добавьте недостающие тесты. Затем включите покрытие ветвей: pytest --cov=weather --cov-branch --cov-fail-under=100.\n\nРезультат:\nВсе тесты проходят, отчёт показывает weather.py с покрытием 100% и пустой колонкой Missing; при удалении одного из тестов команда с --cov-fail-under=100 завершается с ошибкой.",
        "lang": "python",
        "check": false,
        "solution": "# weather.py\ndef get_temperature(city):\n    raise RuntimeError(\"настоящий запрос к сервису погоды\")  # pragma: no cover\n\n\ndef advice(city):\n    if not city:\n        raise ValueError(\"пустой город\")\n    try:\n        t = get_temperature(city)\n    except ConnectionError:\n        return \"нет данных\"\n    if t < 0:\n        return \"шапка\"\n    if t < 15:\n        return \"куртка\"\n    return \"футболка\"\n\n\n# test_weather.py\nimport pytest\nimport weather\n\n\n@pytest.mark.parametrize(\"temp, expected\", [\n    (-5, \"шапка\"),\n    (0, \"куртка\"),\n    (14, \"куртка\"),\n    (15, \"футболка\"),\n])\ndef test_advice(mocker, temp, expected):\n    fake = mocker.patch(\"weather.get_temperature\", return_value=temp)\n    assert weather.advice(\"Казань\") == expected\n    fake.assert_called_once_with(\"Казань\")\n\n\ndef test_no_connection(mocker):\n    mocker.patch(\"weather.get_temperature\", side_effect=ConnectionError)\n    assert weather.advice(\"Омск\") == \"нет данных\"\n\n\ndef test_empty_city():\n    with pytest.raises(ValueError, match=\"пустой\"):\n        weather.advice(\"\")\n",
        "method": "patch указывает на имя там, где оно используется: advice ищет get_temperature в модуле weather, поэтому подменяем \"weather.get_temperature\". Граничные значения 0 и 15 в параметризации проверяют обе стороны каждого сравнения — это и даёт покрытие ветвей, а не только строк. Фикстура mocker сама отменяет подмены после каждого теста. Настоящая get_temperature в тестах никогда не выполняется (её всегда подменяют), поэтому её строку исключают из отчёта комментарием # pragma: no cover — иначе 100% не получить."
      }
    ],
    "quiz": [
      {
        "q": "Чем мок (mock) отличается от простой заглушки (stub)?",
        "o": [
          "Мок ещё и записывает, как его вызывали, чтобы тест мог это проверить",
          "Мок работает только с базами данных",
          "Заглушка всегда выбрасывает исключение",
          "Ничем, это синонимы"
        ],
        "a": 0,
        "e": "Заглушка просто возвращает заготовленные ответы, а мок дополнительно запоминает вызовы: call_count, call_args и т.д."
      },
      {
        "q": "m = Mock(side_effect=[1, ValueError(\"x\"), 3]). Что произойдёт при втором вызове m()?",
        "o": [
          "Вернётся 1",
          "Вернётся объект ValueError",
          "Будет выброшено исключение ValueError",
          "Вернётся 3"
        ],
        "a": 2,
        "e": "Каждый вызов берёт следующий элемент списка side_effect; если элемент — исключение, мок его выбрасывает."
      },
      {
        "q": "Зачем передавать spec=Repo при создании Mock?",
        "o": [
          "Чтобы мок вызывал настоящие методы Repo",
          "Чтобы обращение к несуществующему у Repo атрибуту давало AttributeError",
          "Чтобы мок стал быстрее",
          "Чтобы мок записывал вызовы"
        ],
        "a": 1,
        "e": "Без spec мок принимает любое имя, и опечатка в тесте остаётся незамеченной. spec ограничивает мок атрибутами настоящего класса."
      },
      {
        "q": "Модуль orders.py сделал from payments import charge и вызывает charge(). Какой patch подменит вызов внутри orders?",
        "o": [
          "patch(\"payments.charge\")",
          "patch(\"charge\")",
          "patch(\"unittest.charge\")",
          "patch(\"orders.charge\")"
        ],
        "a": 3,
        "e": "from ... import создаёт имя charge в модуле orders, и orders обращается именно к нему. Подменять нужно там, где имя используется."
      },
      {
        "q": "Чем MagicMock отличается от Mock?",
        "o": [
          "MagicMock поддерживает магические методы: len(), итерацию, with и т.п.",
          "MagicMock не записывает вызовы",
          "MagicMock подменяет модули целиком",
          "MagicMock работает только в pytest"
        ],
        "a": 0,
        "e": "MagicMock — подкласс Mock с настроенными __len__, __iter__, __enter__/__exit__ и другими магическими методами."
      },
      {
        "q": "Что плохого в таком тесте: try: f() except ValueError: pass?",
        "o": [
          "Ничего, это правильная проверка",
          "Он перехватывает слишком много исключений",
          "Если f() вообще не выбросит исключение, тест всё равно пройдёт",
          "Он не работает в Python 3"
        ],
        "a": 2,
        "e": "Без else с AssertionError (или assertRaises/pytest.raises) отсутствие исключения остаётся незамеченным."
      },
      {
        "q": "Что сделает pytest, если внутри with pytest.raises(ValueError): исключение не было выброшено?",
        "o": [
          "Тест пройдёт",
          "Тест упадёт с сообщением DID NOT RAISE",
          "Тест будет пропущен",
          "pytest выбросит ValueError сам"
        ],
        "a": 1,
        "e": "raises ожидает исключение; его отсутствие — провал теста «Failed: DID NOT RAISE <class 'ValueError'>»."
      },
      {
        "q": "Что проверяет интеграционный тест?",
        "o": [
          "Одну функцию с подменёнными зависимостями",
          "Только скорость работы программы",
          "Стиль кода",
          "Совместную работу нескольких настоящих компонентов, например кода и базы данных"
        ],
        "a": 3,
        "e": "Интеграционные тесты ловят ошибки на стыках: неверный SQL, несовпадение форматов между модулями, забытый commit."
      },
      {
        "q": "Отчёт coverage показал 100% покрытия строк. Что это гарантирует?",
        "o": [
          "Что каждая строка хотя бы раз выполнилась во время тестов",
          "Что в коде нет ошибок",
          "Что все ветки if проверены в обе стороны",
          "Что каждый результат проверен assert"
        ],
        "a": 0,
        "e": "Покрытие говорит только о выполнении строк. Тест без проверок может дать 100%, а ветки «нет» видны лишь в покрытии ветвей (--branch)."
      },
      {
        "q": "Какая команда запускает pytest с отчётом о покрытии и номерами непокрытых строк?",
        "o": [
          "pytest --lines",
          "pytest --cov=myapp --cov-report=term-missing",
          "coverage pytest -m",
          "pytest -x --missing"
        ],
        "a": 1,
        "e": "Плагин pytest-cov добавляет ключ --cov; term-missing выводит в терминал колонку Missing с номерами невыполненных строк."
      }
    ]
  }
]);
