// Продвинутый Python — блок 16: статический анализ, линтеры и форматирование; SOLID и рефакторинг.
addLessons("python-pro", [
  {
    "id": "pya-16-4",
    "body": "## Код читают чаще, чем пишут\nПрограмма, которая проходит тесты, — ещё не готовая программа. Её будут читать коллеги, вы сами через полгода, ревьюеры на код-ревью. Часть ошибок тесты не ловят: функция, которую никто не вызывает с неправильным типом в тестах, упадёт только в продакшене; неиспользуемый импорт ничего не ломает, но путает читателя; строка в 200 символов не влезает в окно редактора.\n\nВ этом уроке — три группы инструментов, которые проверяют код **без запуска** и делают его единообразным:\n\n- **статический анализ** — программы, которые читают исходный код и ищут ошибки, не выполняя его; главный пример в Python — проверка типов **mypy**;\n- **линтеры** — проверяют стиль и подозрительные места: неиспользуемые имена, слишком сложные функции, нарушения PEP 8 (**ruff**, **flake8**, **pylint**);\n- **форматтеры** — не ищут ошибки, а просто переписывают код в единый стиль (**black**, `ruff format`).\n\n> Эти инструменты — сторонние пакеты: их ставят через pip в виртуальное окружение проекта. В нашем приложении (Python в браузере) их нет, поэтому в теории показано, как их установить и запустить, а в задачах вы сами напишете мини-линтеры на модулях стандартной библиотеки `ast` и `tokenize` — именно так устроены настоящие инструменты внутри.\n\n## Статический анализ\n### Статический и динамический анализ\n**Динамический анализ** изучает программу во время работы: тесты, отладчик, профилировщик (`cProfile` из урока о профилировании), `tracemalloc`. Он видит только те пути выполнения, по которым программа реально прошла.\n\n**Статический анализ** изучает исходный текст: разбирает его на токены и синтаксическое дерево и проверяет правила. Плюсы: проверяется **весь** код, включая редкие ветки `except` и `else`, и это очень быстро. Минусы: Python — динамический язык, и анализатор не всегда может понять, что окажется в переменной, поэтому бывают ложные срабатывания и пропуски.\n\n```python\ndef greet(user):\n    if user is None:\n        return \"Привет, гость\"\n    return \"Привет, \" + user.nmae     # опечатка в атрибуте\n```\n\nТест `greet(None)` пройдёт, опечатка `nmae` проявится только когда придёт настоящий пользователь. Анализатор типов, который знает класс `user`, найдёт её сразу.\n\n### Как анализаторы читают код: tokenize и ast\nPython сам умеет разбирать свой код, и все инструменты пользуются этим.\n\n**`tokenize`** разбивает текст на **токены**: имена, числа, строки, операторы, комментарии, переводы строк, отступы. Это уровень «слов». Комментарии видны только здесь — в синтаксическое дерево они не попадают.\n\n```python\nimport io\nimport tokenize\n\ncode = 'x = 1  # счётчик\\ns = \"# не комментарий\"\\n'\nfor tok in tokenize.generate_tokens(io.StringIO(code).readline):\n    if tok.type == tokenize.COMMENT:\n        print(tok.start, tok.string)\n# (1, 7) # счётчик\n```\n\nМодуль `io` даёт `io.StringIO` — объект, который ведёт себя как открытый текстовый файл, но читает из строки. `generate_tokens` принимает функцию `readline`, которая возвращает очередную строку кода. У каждого токена есть `type` (сравнивается с константами `tokenize.NAME`, `tokenize.OP`, `tokenize.STRING`, `tokenize.COMMENT`, `tokenize.NUMBER`…), `string` — текст токена, `start` и `end` — пары (строка, столбец), строки считаются с 1, столбцы с 0. Обратите внимание: `#` внутри строки — это часть токена STRING, а не комментарий. Поэтому искать комментарии через `line.find(\"#\")` — ошибка, а через `tokenize` — правильно.\n\n**`ast`** (abstract syntax tree) строит **синтаксическое дерево**: уровень «предложений». `ast.parse(code)` возвращает узел `Module`, внутри которого узлы `FunctionDef`, `ClassDef`, `Assign`, `If`, `Call`, `Name` и т. д.\n\n```python\nimport ast\n\ncode = \"\"\"\nimport os\ndef area(w, h):\n    return w * h\nprint(area(2, 3))\n\"\"\"\ntree = ast.parse(code)\nfor node in ast.walk(tree):\n    if isinstance(node, ast.FunctionDef):\n        print(\"функция\", node.name, \"строка\", node.lineno)\n    elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name):\n        print(\"вызов\", node.func.id, \"строка\", node.lineno)\n# функция area строка 3\n# вызов print строка 5\n# вызов area строка 5\n```\n\nСамое нужное для своих проверок:\n\n- `ast.walk(tree)` — обходит **все** узлы дерева (порядок — «по уровням», поэтому для вывода результаты обычно сортируют по `lineno`);\n- `node.lineno`, `node.col_offset` — где узел начинается (строки с 1);\n- `ast.Name` — использование имени: `node.id` — само имя, `node.ctx` — `ast.Load()` (чтение) или `ast.Store()` (присваивание);\n- `ast.FunctionDef` — `name`, `args` (параметры: `args.args` — список `ast.arg` с полями `arg` и `annotation`), `returns` — аннотация результата или `None`, `body`, `decorator_list`;\n- `ast.Import` / `ast.ImportFrom` — `names`: список `alias` с полями `name` и `asname`;\n- `ast.Constant` — литерал, `value` — его значение;\n- `ast.Call` — вызов: `func`, `args`, `keywords` (каждый keyword имеет `arg` и `value`).\n\nДля больших проверок удобен класс `ast.NodeVisitor`: метод `visit_<ИмяУзла>` вызывается для каждого узла этого типа, а `self.generic_visit(node)` продолжает обход вглубь.\n\n```python\nimport ast\n\n\nclass CallCounter(ast.NodeVisitor):\n    def __init__(self):\n        self.count = 0\n\n    def visit_Call(self, node):\n        self.count += 1\n        self.generic_visit(node)     # без этого вложенные вызовы не посчитаются\n\nc = CallCounter()\nc.visit(ast.parse(\"print(len(input()))\"))\nprint(c.count)    # 3\n```\n\n`ast.parse` код **не выполняет** — именно поэтому анализ безопасен: можно проверить даже файл, который при запуске удалил бы что-нибудь с диска.\n\n### Проверка типов: mypy\n**mypy** — самый известный статический анализатор типов (другие: **pyright** от Microsoft — на нём работает подсветка в VS Code, **pytype**, **pyre**). Он читает аннотации из уроков о typing (`int`, `list[str]`, `Optional`, `Protocol`, `TypeVar`…) и проверяет, что код им соответствует. Сам интерпретатор Python аннотации не проверяет — это делает только внешний инструмент.\n\nУстановка и запуск (в терминале, внутри активированного виртуального окружения):\n\n```bash\npython -m pip install mypy\nmypy shop.py              # проверить файл\nmypy src/                 # проверить весь пакет\nmypy --strict src/        # строгий режим: все функции должны быть аннотированы\n```\n\nПусть в `shop.py` написано:\n\n```python\ndef total(prices: list[float], discount: float) -> float:\n    return sum(prices) * (1 - discount)\n\ndef label(name: str) -> str:\n    return name.upper()\n\nprint(total([10, 20], \"0.1\"))\nprint(label(None))\n```\n\nmypy выдаст примерно такое:\n\n```text\nshop.py:7: error: Argument 2 to \"total\" has incompatible type \"str\"; expected \"float\"  [arg-type]\nshop.py:8: error: Argument 1 to \"label\" has incompatible type \"None\"; expected \"str\"  [arg-type]\nFound 2 errors in 1 file (checked 1 source file)\n```\n\nКаждая строка: файл, номер строки, уровень, текст и в квадратных скобках **код ошибки**. Обратите внимание: `[10, 20]` — список `int`, а ожидается `list[float]` — ошибки нет: mypy считает, что `int` подходит туда, где ждут `float`.\n\nЧто ещё ловит mypy:\n\n- вызов метода, которого нет у типа (`user.nmae`);\n- забытую проверку на `None` у `Optional[str]` (`name.upper()`, когда `name` может быть `None`);\n- неправильный тип результата (`-> int`, а возвращается строка);\n- несовместимое переопределение метода в наследнике;\n- обращение к ключу, которого нет в `TypedDict`.\n\nФункции **без аннотаций** mypy по умолчанию не проверяет («untyped defs») — поэтому подключать его к старому проекту можно постепенно: аннотировать модуль за модулем. Флаг `--strict` (или `disallow_untyped_defs`) включает требование аннотировать всё.\n\nНастройки обычно пишут в `pyproject.toml`:\n\n```text\n[tool.mypy]\npython_version = \"3.12\"\nstrict = true\nignore_missing_imports = true\n```\n\nЕсли mypy ошибается, а вы уверены в коде, строку можно заглушить комментарием `# type: ignore[arg-type]` — обязательно с кодом ошибки, чтобы не спрятать заодно другие проблемы. Подсмотреть, какой тип mypy вывел для выражения, помогает `reveal_type(x)` — mypy напечатает тип при проверке.\n\n## Линтеры\n**Линтер** (от утилиты lint для языка C, «ворс») — программа, которая ищет в коде подозрительные и некрасивые места. Каждое правило имеет **код**: буква обозначает группу, цифры — конкретное правило. Самые частые:\n\n- `F401` — модуль импортирован, но не используется;\n- `F841` — локальной переменной присвоено значение, но оно нигде не читается;\n- `F821` — использовано неопределённое имя (опечатка!);\n- `E501` — слишком длинная строка;\n- `E302` — перед определением функции или класса верхнего уровня должно быть 2 пустые строки;\n- `E711` — сравнение с `None` через `==` вместо `is`;\n- `E722` — голый `except:` без типа исключения;\n- `W291` — пробелы в конце строки;\n- `C901` — функция слишком сложная (высокая цикломатическая сложность);\n- `N802` — имя функции не в стиле snake_case (плагин pep8-naming);\n- `B006` — изменяемое значение по умолчанию `def f(x=[])` (плагин bugbear) — ловушка, о которой шла речь в уроке о функциях.\n\n### flake8\n**flake8** — классический линтер, объединяющий три инструмента: **pyflakes** (логические ошибки: F-коды), **pycodestyle** (стиль PEP 8: E- и W-коды) и **mccabe** (сложность: C901). Расширяется плагинами (`flake8-bugbear`, `pep8-naming`…).\n\n```bash\npython -m pip install flake8\nflake8 app.py\n```\n\n```text\napp.py:1:1: F401 'os' imported but unused\napp.py:4:5: F841 local variable 'result' is assigned to but never used\napp.py:9:80: E501 line too long (95 > 79 characters)\n```\n\nФормат: `файл:строка:столбец: КОД сообщение`. Настройки — в файле `.flake8` или `setup.cfg` (секция `[flake8]`, например `max-line-length = 88`).\n\n### pylint\n**pylint** — самый «дотошный» линтер. Он строит модель всего проекта, понимает классы и наследование, проверяет количество аргументов, имена, документацию и выставляет коду **оценку** из 10.\n\n```bash\npython -m pip install pylint\npylint app.py\n```\n\n```text\napp.py:1:0: C0114: Missing module docstring (missing-module-docstring)\napp.py:1:0: W0611: Unused import os (unused-import)\napp.py:7:0: R0913: Too many arguments (7/5) (too-many-arguments)\nYour code has been rated at 6.43/10\n```\n\nБуквы в кодах pylint: **C** — соглашения (convention), **R** — рефакторинг (слишком сложно), **W** — предупреждения, **E** — вероятные ошибки, **F** — фатальные. pylint медленнее остальных и шумнее, поэтому в проектах его часто настраивают: отключают лишние проверки в `pyproject.toml` (секция `[tool.pylint.\"messages control\"]`, `disable = [...]`).\n\n### ruff\n**ruff** — современный линтер, написанный на Rust. Он в десятки–сотни раз быстрее flake8 и pylint и реализует большую часть их правил (и правила популярных плагинов) с теми же кодами, а ещё умеет сам исправлять многие проблемы. Сегодня это выбор по умолчанию для новых проектов.\n\n```bash\npython -m pip install ruff\nruff check .              # проверить весь проект\nruff check --fix .        # исправить то, что можно исправить автоматически\nruff check --select E,F,I,B,C90 .   # выбрать группы правил\nruff rule F401            # объяснение правила\n```\n\nПример вывода (формат зависит от версии ruff; это «короткий» формат `--output-format=concise`):\n\n```text\napp.py:1:8: F401 [*] `os` imported but unused\napp.py:12:5: E722 Do not use bare `except`\nFound 2 errors.\n[*] 1 fixable with the `--fix` option.\n```\n\nНастройка в `pyproject.toml`:\n\n```text\n[tool.ruff]\nline-length = 88\ntarget-version = \"py312\"\n\n[tool.ruff.lint]\nselect = [\"E\", \"F\", \"W\", \"I\", \"B\", \"N\", \"C90\"]\nignore = [\"E741\"]\n\n[tool.ruff.lint.mccabe]\nmax-complexity = 10\n```\n\nГруппа `I` — сортировка импортов (как инструмент isort), `B` — bugbear, `N` — именование, `C90` — сложность.\n\n### Отключение проверок в коде\nИногда правило мешает по делу. Тогда его отключают **точечно** и с кодом:\n\n```python\nfrom app import models  # noqa: F401   (импорт нужен ради побочного эффекта регистрации)\nvalue = compute()  # type: ignore[no-any-return]\n```\n\n`# noqa: КОД` понимают flake8 и ruff, `# pylint: disable=имя-проверки` — pylint, `# type: ignore[код]` — mypy. Голый `# noqa` без кода глушит всё в строке — так делать не стоит.\n\n### Цикломатическая сложность\nПравило `C901` (mccabe) считает **цикломатическую сложность** функции: число независимых путей через неё. Простой способ посчитать: 1 + количество точек ветвления — `if`/`elif`, циклов `for` и `while`, обработчиков `except`, тернарных `a if c else b`, частей `and`/`or` (каждая дополнительная часть — новый путь), `for` внутри comprehension, ветвей `case`.\n\n```python\ndef grade(score):              # 1\n    if score < 0 or score > 100:   # +1 (if) +1 (or)\n        return \"ошибка\"\n    if score >= 90:            # +1\n        return \"отлично\"\n    elif score >= 60:          # +1 (elif — это вложенный if)\n        return \"зачёт\"\n    return \"незачёт\"\n# сложность 5\n```\n\nФункции со сложностью выше 10 трудно тестировать (нужно много тестов, чтобы пройти все пути) и трудно читать — их разбивают на части (об этом следующий урок про рефакторинг).\n\n### Как устроен линтер внутри\nПочти каждое правило — это обход дерева `ast` или потока токенов. Вот упрощённое правило `E711` («сравнение с None через ==»):\n\n```python\nimport ast\n\ncode = \"\"\"\nif x == None:\n    pass\nif y is None:\n    pass\n\"\"\"\nfor node in ast.walk(ast.parse(code)):\n    if isinstance(node, ast.Compare):\n        for op, right in zip(node.ops, node.comparators):\n            if isinstance(op, (ast.Eq, ast.NotEq)) and isinstance(right, ast.Constant) and right.value is None:\n                print(f\"строка {node.lineno}: E711 используйте 'is None'\")\n# строка 2: E711 используйте 'is None'\n```\n\nВ задачах урока вы напишете подобные правила сами: длинные строки, комментарии, имена, пустые строки, аннотации, неиспользуемые импорты и переменные, сложность и даже маленькую проверку типов.\n\n## Форматирование кода\n### PEP 8 — стиль кода Python\n**PEP 8** — официальное руководство по стилю Python. Главные правила:\n\n- отступ — **4 пробела**, не табуляция;\n- длина строки — до **79** символов (многие команды договариваются о 88 или 100); длинные выражения переносят внутри скобок, а не обратным слешем;\n- **2 пустые строки** вокруг функций и классов верхнего уровня, **1** — между методами класса;\n- импорты — в начале файла, каждый модуль на своей строке, группами: стандартная библиотека, сторонние пакеты, свои модули (группы разделены пустой строкой);\n- пробелы вокруг `=` в присваивании и вокруг операторов сравнения и `+`/`-`; **без** пробелов вокруг `=` в именованных аргументах: `f(x=1)`; после запятой — пробел, перед — нет;\n- имена: `snake_case` для функций, переменных и модулей, `CapWords` для классов, `UPPER_CASE` для констант, `_имя` для «внутренних» атрибутов;\n- сравнение с `None` — только через `is` / `is not`; проверка пустоты — `if not items:`, а не `if len(items) == 0:`;\n- комментарий начинается с `# ` (решётка и пробел), встроенный комментарий отделяется от кода минимум двумя пробелами.\n\n```python\n# Плохо\nimport os,sys\ndef CalcTotal( items,Discount = 0 ):\n    if Discount==None : Discount=0\n    return sum(items)*(1-Discount)\nclass order_item: pass\n\n# Хорошо\nimport os\nimport sys\n\n\ndef calc_total(items, discount=0):\n    if discount is None:\n        discount = 0\n    return sum(items) * (1 - discount)\n\n\nclass OrderItem:\n    pass\n```\n\nЕсть и **PEP 257** — соглашения о docstring: строка документации в тройных кавычках сразу под `def`/`class`, первая строка — краткое описание в повелительном наклонении, заканчивается точкой.\n\n> Сам PEP 8 говорит: «Глупая последовательность — пугало маленьких умов». Согласованность внутри проекта важнее, чем буква руководства.\n\n### black — «бескомпромиссный» форматтер\nСпорить на код-ревью о пробелах и переносах — пустая трата времени. **black** решает вопрос радикально: он переписывает код в единый стиль, и настроек у него почти нет (по сути только длина строки, по умолчанию 88).\n\n```bash\npython -m pip install black\nblack app.py              # отформатировать файл на месте\nblack .                   # весь проект\nblack --check .           # только проверить (код возврата 1, если что-то изменилось бы) — для CI\nblack --diff app.py       # показать, что изменится, не меняя файл\n```\n\n```text\nreformatted app.py\nAll done! ✨ 🍰 ✨\n1 file reformatted.\n```\n\nБыло и стало:\n\n```python\n# до black\ndef calc(a,b ,c = 2):\n  return {'sum':a+b,'mul':a*b*c,\n     'items':[a,b,c]}\n\n# после black\ndef calc(a, b, c=2):\n    return {\"sum\": a + b, \"mul\": a * b * c, \"items\": [a, b, c]}\n```\n\nОсобенности black: двойные кавычки для строк, «магическая запятая» (если поставить запятую после последнего элемента, black оставит каждый элемент на своей строке), форматирование **безопасно** — black проверяет, что дерево `ast` до и после форматирования одинаковое, то есть поведение программы не меняется.\n\n### ruff format, isort и autopep8\n- **`ruff format`** — форматтер внутри ruff, практически совместимый с black, но гораздо быстрее. Многие проекты используют один инструмент ruff и как линтер, и как форматтер.\n- **isort** (или правила `I` в ruff: `ruff check --select I --fix`) — сортирует импорты по группам и по алфавиту.\n- **autopep8** — исправляет только нарушения PEP 8, оставляя остальное как есть; более мягкий, чем black.\n\n### Как всё это подключают в проекте\nТипичная схема:\n\n- настройки всех инструментов — в одном `pyproject.toml`;\n- редактор (VS Code, PyCharm) форматирует файл при сохранении и подсвечивает замечания линтера и mypy прямо в коде;\n- **pre-commit** — инструмент, который запускает проверки перед каждым `git commit`, и плохой код просто не попадает в репозиторий;\n- в **CI** (автоматической проверке на сервере) запускаются те же команды: `ruff check .`, `ruff format --check .`, `mypy src/`, `pytest`.\n\nПример `.pre-commit-config.yaml`:\n\n```text\nrepos:\n  - repo: https://github.com/astral-sh/ruff-pre-commit\n    rev: v0.8.0\n    hooks:\n      - id: ruff\n        args: [--fix]\n      - id: ruff-format\n  - repo: https://github.com/pre-commit/mirrors-mypy\n    rev: v1.13.0\n    hooks:\n      - id: mypy\n```\n\n```bash\npython -m pip install pre-commit\npre-commit install            # один раз: подключить хуки к git\npre-commit run --all-files    # прогнать вручную по всему проекту\n```\n\n## Типичные ошибки\n- Включить в старом проекте все правила сразу и получить 5 000 замечаний — команда просто перестанет смотреть на вывод. Включайте правила постепенно, начиная с `F` (настоящие ошибки).\n- Глушить проблемы голыми `# noqa` и `# type: ignore` без кода.\n- Запускать линтер только «иногда» вручную. Проверка полезна, когда она автоматическая: редактор, pre-commit, CI.\n- Путать роли: форматтер не найдёт ошибку, линтер не проверит типы, mypy не отформатирует код. Нужны все три.\n- Считать, что раз mypy молчит, типы верны везде: функции без аннотаций он по умолчанию пропускает.\n- Спорить о стиле на ревью вместо того, чтобы доверить его black/ruff format.\n- Искать комментарии или имена в коде поиском по строке — `#` бывает внутри строк, имя бывает частью другого имени. Для этого есть `tokenize` и `ast`.\n\n## Практические советы\n- Минимальный набор для нового проекта: `ruff check` + `ruff format` (или black) + `mypy`, всё настроено в `pyproject.toml` и запускается в pre-commit и CI.\n- Начинайте mypy с обычного режима, а для нового кода включайте `strict` по модулям.\n- Перед массовым переформатированием старого кода сделайте отдельный коммит «только форматирование», чтобы история изменений не смешивалась с логикой.\n- Читайте объяснения правил (`ruff rule КОД`): часто за «скучным» замечанием стоит реальная ошибка, например F821 — опечатка в имени.\n- Нужна своя проверка, которой нет в линтерах (например, «в модулях домена не вызывать print»)? Её можно написать на `ast` за полчаса — как в задачах этого урока.",
    "tasks": [
      {
        "q": "Напишите упрощённое правило E501 «слишком длинная строка». Программа получает предельную длину и текст программы и сообщает о каждой строке кода, которая длиннее предела.\n\nВходные данные:\nВ первой строке — целое число L (от 5 до 120), максимальная допустимая длина строки.\nВо второй строке — целое число n (от 1 до 30), количество строк кода.\nДалее n строк — код на Python (строки могут начинаться с пробелов).\n\nВыходные данные:\nДля каждой строки длиннее L символов, в порядке следования, выведите: номер строки (с 1), двоеточие, пробел, затем E501 line too long (длина > L), например: 3: E501 line too long (95 > 79).\nЕсли таких строк нет, выведите одну строку: Замечаний нет.",
        "lang": "python",
        "solution": "limit = int(input())\nn = int(input())\nproblems = 0\nfor number in range(1, n + 1):\n    line = input()\n    if len(line) > limit:\n        print(f\"{number}: E501 line too long ({len(line)} > {limit})\")\n        problems += 1\nif problems == 0:\n    print(\"Замечаний нет\")",
        "method": "Это самое простое правило линтера: ему не нужен ни ast, ни tokenize, достаточно длины каждой строки. Нумеруем строки с 1, как это делают flake8 и ruff, и считаем найденные проблемы, чтобы в конце вывести сообщение об их отсутствии. В настоящих инструментах предел задаётся в настройках: max-line-length = 88 в .flake8 или line-length = 88 в разделе [tool.ruff] файла pyproject.toml.",
        "tests": [
          {
            "input": "20\n4\nx = 1\ntotal_price = price * quantity + tax\n    return total_price\nprint(total_price)",
            "expected": "2: E501 line too long (36 > 20)\n3: E501 line too long (22 > 20)"
          },
          {
            "input": "79\n2\nimport os\nprint(os.name)",
            "expected": "Замечаний нет"
          },
          {
            "input": "10\n3\nabcdefghijk = 1\nshort = 2\n    value_here",
            "expected": "1: E501 line too long (15 > 10)\n3: E501 line too long (14 > 10)"
          }
        ]
      },
      {
        "q": "С помощью модуля tokenize найдите в коде все комментарии. Символ # внутри строкового литерала комментарием не является, поэтому искать решётку обычным поиском по строке нельзя.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20), количество строк кода.\nДалее n строк — синтаксически правильный код на Python без пустых строк.\n\nВыходные данные:\nДля каждого комментария в порядке появления выведите строку: номер строки, двоеточие, номер столбца (с 0), пробел и текст комментария вместе с решёткой, например 2:7 # счётчик.\nПоследней строкой выведите: Всего комментариев: k.",
        "lang": "python",
        "starter": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\n# ваш код\n",
        "solution": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\nimport io\nimport tokenize\n\ncount = 0\nfor tok in tokenize.generate_tokens(io.StringIO(code).readline):\n    if tok.type == tokenize.COMMENT:\n        row, col = tok.start\n        print(f\"{row}:{col} {tok.string}\")\n        count += 1\nprint(f\"Всего комментариев: {count}\")",
        "method": "Склеиваем строки кода в один текст и передаём tokenize.generate_tokens функцию readline объекта io.StringIO. Каждый токен имеет тип (сравниваем с tokenize.COMMENT), текст string и позицию start — пару (строка, столбец), где строки считаются с 1, а столбцы с 0. Строка \"# не комментарий\" целиком становится одним токеном STRING, поэтому ложных срабатываний нет.",
        "tests": [
          {
            "input": "3\nx = 1  # счётчик\ns = \"# не комментарий\"\n# итог\nprint(x, s)",
            "expected": "1:7 # счётчик\n3:0 # итог\nВсего комментариев: 2"
          },
          {
            "input": "2\nprint('#hashtag')\nname = '#'",
            "expected": "Всего комментариев: 0"
          },
          {
            "input": "4\n# Модуль расчёта\ndef area(w, h):  # площадь\n    return w * h  # формула\nprint(area(2, 3))",
            "expected": "1:0 # Модуль расчёта\n2:17 # площадь\n3:18 # формула\nВсего комментариев: 3"
          }
        ]
      },
      {
        "q": "Напишите правила E711 и E712 из pycodestyle: сравнение с None или с True/False через == или != вместо is / is not (или вместо простой проверки if x:). Используйте ast: найдите узлы ast.Compare и проверьте каждую пару соседних операндов.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20), количество строк кода.\nДалее n строк — синтаксически правильный код на Python без пустых строк.\n\nВыходные данные:\nДля каждой найденной пары выведите строку: строка L: КОД сравнение с ЗНАЧЕНИЕ через ОПЕРАТОР, где КОД — E711 для None и E712 для True/False, ЗНАЧЕНИЕ — None, True или False, ОПЕРАТОР — == или !=. Константа может стоять с любой стороны оператора. Строки выводите в порядке номеров строк кода, внутри одной строки — по столбцу начала сравнения.\nЕсли нарушений нет, выведите: Нарушений нет.",
        "lang": "python",
        "starter": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\n# ваш код\n",
        "solution": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\nimport ast\n\nfound = []\nfor node in ast.walk(ast.parse(code)):\n    if isinstance(node, ast.Compare):\n        operands = [node.left] + node.comparators\n        for i, op in enumerate(node.ops):\n            if not isinstance(op, (ast.Eq, ast.NotEq)):\n                continue\n            symbol = \"==\" if isinstance(op, ast.Eq) else \"!=\"\n            for side in (operands[i], operands[i + 1]):\n                if isinstance(side, ast.Constant) and (side.value is None or isinstance(side.value, bool)):\n                    rule = \"E711\" if side.value is None else \"E712\"\n                    found.append((node.lineno, node.col_offset, f\"строка {node.lineno}: {rule} сравнение с {side.value} через {symbol}\"))\n                    break\nfound.sort()\nif found:\n    for item in found:\n        print(item[2])\nelse:\n    print(\"Нарушений нет\")",
        "method": "В узле ast.Compare хранятся левый операнд left, список операторов ops и список правых операндов comparators: для a == b != c это left=a, ops=[Eq, NotEq], comparators=[b, c]. Поэтому пары соседей — это operands[i] и operands[i + 1] из списка [left] + comparators. Константы None, True, False в дереве — это ast.Constant; True и False отличаем через isinstance(value, bool). ast.walk обходит дерево по уровням, поэтому находки собираем в список и сортируем по (строка, столбец).",
        "tests": [
          {
            "input": "4\nif x == None:\n    pass\nif flag != True and y is None:\n    pass",
            "expected": "строка 1: E711 сравнение с None через ==\nстрока 3: E712 сравнение с True через !="
          },
          {
            "input": "3\nif x is None:\n    print('ok')\nresult = a == b",
            "expected": "Нарушений нет"
          },
          {
            "input": "2\nprint(None == value, done == False)\nok = (x != None)",
            "expected": "строка 1: E711 сравнение с None через ==\nстрока 1: E712 сравнение с False через ==\nстрока 2: E711 сравнение с None через !="
          }
        ]
      },
      {
        "q": "Напишите проверку имён по PEP 8 (как плагин pep8-naming): имена функций и методов должны быть в snake_case, имена классов — в CapWords.\n\nСчитайте так: имя функции правильное, если оно совпадает со своей версией в нижнем регистре (name == name.lower()). Имя класса правильное, если оно начинается с заглавной буквы и не содержит символа подчёркивания.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20), количество строк кода.\nДалее n строк — синтаксически правильный код на Python без пустых строк.\n\nВыходные данные:\nДля каждого нарушения в порядке номеров строк выведите строку: для функции — строка L: N802 функция ИМЯ, для класса — строка L: N801 класс ИМЯ.\nЕсли нарушений нет, выведите: Имена в порядке.",
        "lang": "python",
        "starter": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\n# ваш код\n",
        "solution": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\nimport ast\n\nproblems = []\nfor node in ast.walk(ast.parse(code)):\n    if isinstance(node, ast.FunctionDef):\n        if node.name != node.name.lower():\n            problems.append((node.lineno, f\"строка {node.lineno}: N802 функция {node.name}\"))\n    elif isinstance(node, ast.ClassDef):\n        name = node.name\n        if not name[0].isupper() or \"_\" in name:\n            problems.append((node.lineno, f\"строка {node.lineno}: N801 класс {name}\"))\nproblems.sort()\nif problems:\n    for _, text in problems:\n        print(text)\nelse:\n    print(\"Имена в порядке\")",
        "method": "Функции и методы — это узлы ast.FunctionDef (методы лежат внутри тела ClassDef, но ast.walk найдёт и их), классы — ast.ClassDef; имя хранится в поле name. Для snake_case достаточно сравнения с name.lower(): так проходят и подчёркивания, и цифры, и «магические» имена вроде __init__. Для CapWords проверяем первую букву через isupper() и отсутствие подчёркивания. Сортируем по номеру строки, потому что ast.walk идёт по уровням дерева.",
        "tests": [
          {
            "input": "4\nclass order_item:\n    def GetPrice(self):\n        return 1\ndef calcTotal(): pass",
            "expected": "строка 1: N801 класс order_item\nстрока 2: N802 функция GetPrice\nстрока 4: N802 функция calcTotal"
          },
          {
            "input": "5\nclass OrderItem:\n    def __init__(self):\n        self.x = 1\n    def get_price(self):\n        return self.x",
            "expected": "Имена в порядке"
          },
          {
            "input": "3\nclass HTTPClient: pass\nclass _Hidden: pass\ndef Main(): pass",
            "expected": "строка 2: N801 класс _Hidden\nстрока 3: N802 функция Main"
          }
        ]
      },
      {
        "q": "Проверьте аннотации типов, как mypy в строгом режиме (--strict требует аннотировать все функции). Для каждой функции найдите параметры без аннотации и отсутствие аннотации результата (-> тип). Параметры с именами self и cls не проверяйте.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20), количество строк кода.\nДалее n строк — синтаксически правильный код на Python без пустых строк.\n\nВыходные данные:\nДля каждой функции (и метода) в порядке номеров строк выведите строку:\nИМЯ: OK — если всё аннотировано;\nиначе ИМЯ: и через точку с запятой с пробелом части параметры без типа — a, b (имена через запятую с пробелом в порядке объявления, включая *args и **kwargs без звёздочек) и/или нет типа результата (первая часть идёт раньше второй).\nПоследней строкой выведите: Аннотировано функций: k из m.",
        "lang": "python",
        "starter": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\n# ваш код\n",
        "solution": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\nimport ast\n\nfuncs = []\nfor node in ast.walk(ast.parse(code)):\n    if isinstance(node, ast.FunctionDef):\n        funcs.append(node)\nfuncs.sort(key=lambda f: f.lineno)\n\ngood = 0\nfor func in funcs:\n    a = func.args\n    params = a.posonlyargs + a.args\n    if a.vararg:\n        params.append(a.vararg)\n    params += a.kwonlyargs\n    if a.kwarg:\n        params.append(a.kwarg)\n    missing = []\n    for p in params:\n        if p.arg not in (\"self\", \"cls\") and p.annotation is None:\n            missing.append(p.arg)\n    parts = []\n    if missing:\n        parts.append(\"параметры без типа — \" + \", \".join(missing))\n    if func.returns is None:\n        parts.append(\"нет типа результата\")\n    if parts:\n        print(f\"{func.name}: \" + \"; \".join(parts))\n    else:\n        print(f\"{func.name}: OK\")\n        good += 1\nprint(f\"Аннотировано функций: {good} из {len(funcs)}\")",
        "method": "Параметры функции лежат в node.args (объект ast.arguments): posonlyargs (до /), args (обычные), vararg (*args, может быть None), kwonlyargs (после *) и kwarg (**kwargs). Каждый параметр — ast.arg с полями arg (имя) и annotation (узел типа или None). Аннотация результата — поле returns узла FunctionDef. Порядок объявления в сигнатуре именно такой: обычные, *args, только-именованные, **kwargs. mypy --strict сообщает о таких функциях ошибкой no-untyped-def.",
        "tests": [
          {
            "input": "4\ndef area(w: float, h: float) -> float:\n    return w * h\ndef greet(name, times: int):\n    print(name * times)",
            "expected": "area: OK\ngreet: параметры без типа — name; нет типа результата\nАннотировано функций: 1 из 2"
          },
          {
            "input": "6\nclass Cart:\n    def __init__(self) -> None:\n        self.items = []\n    def add(self, item, *args, qty: int = 1, **opts):\n        self.items.append(item)\n    def total(self) -> int: return 0",
            "expected": "__init__: OK\nadd: параметры без типа — item, args, opts; нет типа результата\ntotal: OK\nАннотировано функций: 2 из 3"
          },
          {
            "input": "2\ndef f(x: int) -> int: return x\ndef g() -> str: return 'a'",
            "expected": "f: OK\ng: OK\nАннотировано функций: 2 из 2"
          }
        ]
      },
      {
        "q": "Напишите правило F401 из pyflakes: модуль или имя импортировано, но нигде не используется. Имя, под которым импорт доступен в коде: для import a.b — a, для import a as b — b, для from m import x — x, для from m import x as y — y. Использованием считается любое появление этого имени как ast.Name в коде (в том числе os в выражении os.path.join).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20), количество строк кода.\nДалее n строк — синтаксически правильный код на Python без пустых строк и без import *.\n\nВыходные данные:\nДля каждого неиспользованного импорта в порядке номеров строк (внутри строки — в порядке перечисления) выведите: строка L: F401 'ЧТО' imported but unused, где ЧТО — для import — полное имя модуля (с добавкой as имя, если есть), для from — модуль.имя (с добавкой as имя, если есть).\nЕсли таких нет, выведите: Все импорты используются.",
        "lang": "python",
        "starter": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\n# ваш код\n",
        "solution": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\nimport ast\n\ntree = ast.parse(code)\nimported = []\nused = set()\nfor node in ast.walk(tree):\n    if isinstance(node, ast.Import):\n        for alias in node.names:\n            bound = alias.asname or alias.name.split(\".\")[0]\n            shown = alias.name + (f\" as {alias.asname}\" if alias.asname else \"\")\n            imported.append((node.lineno, len(imported), bound, shown))\n    elif isinstance(node, ast.ImportFrom):\n        for alias in node.names:\n            bound = alias.asname or alias.name\n            shown = f\"{node.module}.{alias.name}\" + (f\" as {alias.asname}\" if alias.asname else \"\")\n            imported.append((node.lineno, len(imported), bound, shown))\n    elif isinstance(node, ast.Name):\n        used.add(node.id)\n\nunused = []\nfor item in sorted(imported):\n    if item[2] not in used:\n        unused.append(item)\nif unused:\n    for line, _, _, shown in unused:\n        print(f\"строка {line}: F401 '{shown}' imported but unused\")\nelse:\n    print(\"Все импорты используются\")",
        "method": "Импорты — узлы ast.Import и ast.ImportFrom, в поле names список alias с полями name и asname; у ImportFrom есть ещё module. Важно понять, какое имя импорт создаёт в программе: import os.path создаёт имя os, а import numpy as np — имя np. Использования собираем как множество id всех узлов ast.Name: в os.path.join узел Attribute содержит внутри Name(id='os'). Для стабильного порядка к каждой записи добавлен порядковый номер, и сортировка идёт по (строка, номер).",
        "tests": [
          {
            "input": "5\nimport os\nimport sys\nfrom math import sqrt, pi\nprint(os.path.join('a', 'b'))\nprint(pi)",
            "expected": "строка 2: F401 'sys' imported but unused\nстрока 3: F401 'math.sqrt' imported but unused"
          },
          {
            "input": "3\nimport json as js\nfrom collections import Counter as C\nprint(js.dumps(C('aab')))",
            "expected": "Все импорты используются"
          },
          {
            "input": "4\nimport os.path\nimport random as rnd\nfrom typing import Any\nx: Any = rnd.random",
            "expected": "строка 1: F401 'os.path' imported but unused"
          }
        ]
      },
      {
        "q": "Напишите упрощённое правило F841: локальной переменной в функции присвоено значение, но оно ни разу не читается. Проверяйте только простые присваивания вида имя = выражение (узлы ast.Assign, у которых цель — ast.Name), сделанные внутри функции. Чтением считается любой узел ast.Name с этим именем и контекстом ast.Load внутри той же функции. Имя _ не проверяйте.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 25), количество строк кода.\nДалее n строк — синтаксически правильный код на Python без пустых строк и без вложенных функций.\n\nВыходные данные:\nДля каждой неиспользованной переменной выведите строку: строка L: F841 переменная 'ИМЯ' в функции ФУНКЦИЯ не используется, где L — номер строки первого присваивания. Порядок — по номерам строк.\nЕсли таких нет, выведите: Мёртвых переменных нет.",
        "lang": "python",
        "starter": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\n# ваш код\n",
        "solution": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\nimport ast\n\nreport = []\nfor func in ast.walk(ast.parse(code)):\n    if not isinstance(func, ast.FunctionDef):\n        continue\n    assigned = {}\n    loaded = set()\n    for node in ast.walk(func):\n        if isinstance(node, ast.Assign):\n            for target in node.targets:\n                if isinstance(target, ast.Name) and target.id not in assigned:\n                    assigned[target.id] = node.lineno\n        elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):\n            loaded.add(node.id)\n    for name, line in assigned.items():\n        if name != \"_\" and name not in loaded:\n            report.append((line, f\"строка {line}: F841 переменная '{name}' в функции {func.name} не используется\"))\nreport.sort()\nif report:\n    for _, text in report:\n        print(text)\nelse:\n    print(\"Мёртвых переменных нет\")",
        "method": "Для каждой функции отдельно обходим её поддерево через ast.walk(func). В ast.Assign поле targets — список целей (a = b = 1 даёт две цели). Контекст ast.Name показывает, читается имя (ast.Load) или записывается (ast.Store). Сохраняем строку первого присваивания в словаре — он помнит порядок, — и в конце оставляем имена, которые ни разу не читались. Глобальные присваивания не проверяем: их могут импортировать из других модулей, поэтому настоящий F841 тоже касается только функций.",
        "tests": [
          {
            "input": "7\ndef total(items):\n    result = 0\n    count = len(items)\n    for x in items:\n        result = result + x\n    debug = 'ok'\n    return result",
            "expected": "строка 3: F841 переменная 'count' в функции total не используется\nстрока 6: F841 переменная 'debug' в функции total не используется"
          },
          {
            "input": "4\ndef f(a):\n    b = a * 2\n    _ = print(b)\n    return b",
            "expected": "Мёртвых переменных нет"
          },
          {
            "input": "6\ndef load():\n    data = open\n    return 1\ndef save(x):\n    tmp = y = x\n    return y",
            "expected": "строка 2: F841 переменная 'data' в функции load не используется\nстрока 5: F841 переменная 'tmp' в функции save не используется"
          }
        ]
      },
      {
        "q": "Посчитайте цикломатическую сложность каждой функции верхнего уровня, как правило C901 (mccabe), и отметьте слишком сложные.\n\nСложность = 1 + количество узлов If (elif — тоже If), For, While, IfExp (тернарный оператор), ExceptHandler (каждый except), comprehension (каждый for внутри списочного выражения), match_case (каждая ветка case) + для каждого узла BoolOp (and/or) количество его операндов минус 1.\n\nВходные данные:\nВ первой строке — целое число M (от 1 до 20), максимально допустимая сложность.\nВо второй строке — целое число n (от 1 до 30), количество строк кода.\nДалее n строк — синтаксически правильный код на Python без пустых строк и без вложенных функций.\n\nВыходные данные:\nДля каждой функции верхнего уровня в порядке объявления выведите строку ИМЯ: СЛОЖНОСТЬ, а если сложность больше M — добавьте через пробел C901 слишком сложная.",
        "lang": "python",
        "starter": "limit = int(input())\nn = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\n# ваш код\n",
        "solution": "import ast\n\nlimit = int(input())\nn = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\nBRANCHES = (ast.If, ast.For, ast.While, ast.IfExp, ast.ExceptHandler, ast.comprehension, ast.match_case)\n\n\ndef complexity(func):\n    result = 1\n    for node in ast.walk(func):\n        if isinstance(node, BRANCHES):\n            result += 1\n        elif isinstance(node, ast.BoolOp):\n            result += len(node.values) - 1\n    return result\n\n\nfor node in ast.parse(code).body:\n    if isinstance(node, ast.FunctionDef):\n        value = complexity(node)\n        line = f\"{node.name}: {value}\"\n        if value > limit:\n            line += \" C901 слишком сложная\"\n        print(line)",
        "method": "Функции верхнего уровня — это узлы FunctionDef прямо в tree.body (список инструкций модуля), поэтому их порядок совпадает с порядком объявления. Внутри функции ast.walk находит все точки ветвления. Цепочка a and b and c — один узел BoolOp с тремя values и даёт два дополнительных пути. Функции со сложностью больше 10 обычно разбивают на части: каждый путь требует своего теста.",
        "tests": [
          {
            "input": "3\n9\ndef grade(score):\n    if score < 0 or score > 100:\n        return 'ошибка'\n    if score >= 90:\n        return 'отлично'\n    elif score >= 60:\n        return 'зачёт'\n    return 'незачёт'\ndef hello(): print('hi')",
            "expected": "grade: 5 C901 слишком сложная\nhello: 1"
          },
          {
            "input": "10\n8\ndef parse(lines):\n    out = [int(x) for x in lines if x]\n    try:\n        return max(out) if out else 0\n    except ValueError:\n        return -1\n    except TypeError:\n        return -2",
            "expected": "parse: 5"
          },
          {
            "input": "2\n9\ndef route(cmd, a, b):\n    match cmd:\n        case 'go':\n            while a and b and a < b:\n                a += 1\n        case 'stop':\n            return 0\n    for i in range(a):\n        print(i)",
            "expected": "route: 7 C901 слишком сложная"
          }
        ]
      },
      {
        "q": "Напишите крошечную проверку типов в духе mypy. В коде есть функции, параметры которых аннотированы типами int, float, str или bool, и вызовы этих функций с позиционными аргументами. Проверьте вызовы, где аргумент — литерал (ast.Constant): тип литерала должен подходить к аннотации. Как в mypy: int подходит туда, где ждут float; bool подходит туда, где ждут int или float. Аргументы, которые не являются литералами, и параметры без аннотации не проверяйте. Вызовы функций, которых нет среди объявленных, пропускайте.\n\nТакже проверьте количество аргументов: если их больше, чем параметров, — ошибка Too many arguments; если меньше — ошибка Too few arguments (значений по умолчанию в задаче нет).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20), количество строк кода.\nДалее n строк — синтаксически правильный код на Python без пустых строк.\n\nВыходные данные:\nДля каждой ошибки в порядке номеров строк, а внутри строки — по столбцу вызова и по номеру аргумента, выведите одну из строк:\nстрока L: Argument K to \"ИМЯ\" has incompatible type \"ТИП\"; expected \"ОЖИДАЕМЫЙ\" — K считается с 1, ТИП — имя типа литерала (для None — None);\nстрока L: Too many arguments for \"ИМЯ\";\nстрока L: Too few arguments for \"ИМЯ\".\nЕсли количество аргументов неверно, типы в этом вызове не проверяйте.\nПоследней строкой: Found k errors, если ошибки есть, иначе Success: no issues found.",
        "lang": "python",
        "starter": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\n# ваш код\n",
        "solution": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ncode = \"\\n\".join(lines) + \"\\n\"\n\nimport ast\n\ntree = ast.parse(code)\nsignatures = {}\nfor node in ast.walk(tree):\n    if isinstance(node, ast.FunctionDef):\n        types = []\n        for p in node.args.args:\n            if isinstance(p.annotation, ast.Name):\n                types.append(p.annotation.id)\n            else:\n                types.append(None)\n        signatures[node.name] = types\n\nCOMPATIBLE = {\n    \"int\": {\"int\", \"bool\"},\n    \"float\": {\"float\", \"int\", \"bool\"},\n    \"str\": {\"str\"},\n    \"bool\": {\"bool\"},\n}\n\nerrors = []\nfor node in ast.walk(tree):\n    if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Name)):\n        continue\n    name = node.func.id\n    if name not in signatures:\n        continue\n    expected = signatures[name]\n    where = (node.lineno, node.col_offset)\n    if len(node.args) > len(expected):\n        errors.append((where, 0, f'строка {node.lineno}: Too many arguments for \"{name}\"'))\n        continue\n    if len(node.args) < len(expected):\n        errors.append((where, 0, f'строка {node.lineno}: Too few arguments for \"{name}\"'))\n        continue\n    for k, (arg, want) in enumerate(zip(node.args, expected), start=1):\n        if want is None or not isinstance(arg, ast.Constant):\n            continue\n        got = \"None\" if arg.value is None else type(arg.value).__name__\n        if got not in COMPATIBLE.get(want, {want}):\n            errors.append((where, k, f'строка {node.lineno}: Argument {k} to \"{name}\" has incompatible type \"{got}\"; expected \"{want}\"'))\n\nerrors.sort()\nfor _, _, text in errors:\n    print(text)\nif errors:\n    print(f\"Found {len(errors)} errors\")\nelse:\n    print(\"Success: no issues found\")",
        "method": "Сначала собираем «сигнатуры»: для каждой функции список имён типов из аннотаций (аннотация int в дереве — это ast.Name с id 'int'). Затем ищем вызовы ast.Call, у которых func — имя известной функции, и сравниваем число аргументов и типы литералов. Таблица COMPATIBLE повторяет правило mypy: int совместим с float, а bool — подкласс int. Ровно так работает настоящая проверка типов, только mypy умеет выводить типы любых выражений, а не только литералов.",
        "tests": [
          {
            "input": "5\ndef total(prices: float, discount: float) -> float:\n    return prices * (1 - discount)\ndef label(name: str) -> str:\n    return name.upper()\nprint(total(10, '0.1'), label(None), total(True, 0.5))",
            "expected": "строка 5: Argument 2 to \"total\" has incompatible type \"str\"; expected \"float\"\nстрока 5: Argument 1 to \"label\" has incompatible type \"None\"; expected \"str\"\nFound 2 errors"
          },
          {
            "input": "4\ndef area(w: int, h: int) -> int:\n    return w * h\nx = area(2, 3)\ny = area(x, 4)",
            "expected": "Success: no issues found"
          },
          {
            "input": "5\ndef move(dx: int, dy: int, fast: bool):\n    pass\nmove(1, 2)\nmove(1, 2.5, 1)\nmove(1, 2, True, 'x')",
            "expected": "строка 3: Too few arguments for \"move\"\nстрока 4: Argument 2 to \"move\" has incompatible type \"float\"; expected \"int\"\nстрока 4: Argument 3 to \"move\" has incompatible type \"int\"; expected \"bool\"\nстрока 5: Too many arguments for \"move\"\nFound 4 errors"
          }
        ]
      },
      {
        "q": "Настройте связку инструментов статического анализа в своём учебном проекте на компьютере (в приложении сторонние пакеты недоступны).\n\nЧто сделать:\n1) Создайте папку проекта и виртуальное окружение, активируйте его и установите ruff, black и mypy (python -m pip install ruff black mypy).\n2) Создайте файл shop.py с намеренными проблемами: неиспользуемый import os, переменная, которой присвоено значение, но оно не читается, сравнение x == None, строка длиннее 100 символов, вызов функции с аннотацией float строковым аргументом, «грязное» форматирование (нет пробелов вокруг операторов, одинарные кавычки).\n3) Создайте pyproject.toml с разделами [tool.ruff] (line-length = 88), [tool.ruff.lint] (select = [\"E\", \"F\", \"W\", \"I\", \"B\"]) и [tool.mypy] (strict = true).\n4) Запустите по очереди ruff check ., mypy shop.py, black --diff shop.py и прочитайте вывод: какие коды ошибок появились и на каких строках.\n5) Исправьте проблемы: часть — командой ruff check --fix ., форматирование — командой black ., типы — вручную. Повторите проверки.\n\nРезультат:\nПосле исправлений ruff check . печатает All checks passed!, mypy — Success: no issues found in 1 source file, а black --check . — сообщение о том, что все файлы уже отформатированы (1 file would be left unchanged).",
        "lang": "bash",
        "check": false,
        "solution": "python -m venv .venv\nsource .venv/bin/activate          # Windows: .venv\\Scripts\\activate\npython -m pip install ruff black mypy\n\n# pyproject.toml\n# [tool.ruff]\n# line-length = 88\n#\n# [tool.ruff.lint]\n# select = [\"E\", \"F\", \"W\", \"I\", \"B\"]\n#\n# [tool.mypy]\n# strict = true\n\nruff check .            # F401 'os' imported but unused, F841 ..., E711 ..., E501 ...\nmypy shop.py            # error: Argument 1 to \"total\" has incompatible type \"str\"; expected \"float\"\nblack --diff shop.py    # показывает, как изменится файл\n\nruff check --fix .      # убирает неиспользуемый импорт и т. п.\nblack .                 # переформатирует файл\n# вручную: x is None, удалить лишнюю переменную, исправить тип аргумента,\n# добавить аннотации, которых требует strict\n\nruff check .            # All checks passed!\nmypy shop.py            # Success: no issues found in 1 source file\nblack --check .         # All done! 1 file would be left unchanged.",
        "method": "Задача тренирует полный цикл работы с инструментами: установка в виртуальное окружение, единые настройки в pyproject.toml, чтение вывода (файл:строка:столбец: КОД сообщение), автоматические исправления и ручные правки. Обратите внимание на роли: ruff нашёл неиспользуемый импорт и сравнение с None, mypy — ошибку типа, black поменял только оформление. В реальном проекте эти же команды добавляют в pre-commit и в CI."
      }
    ],
    "quiz": [
      {
        "q": "Чем статический анализ отличается от динамического?",
        "o": [
          "Статический анализ запускает программу много раз подряд",
          "Статический анализ изучает исходный код без его выполнения, поэтому проверяет и те ветки, до которых тесты не дошли",
          "Статический анализ работает только с типами",
          "Разницы нет, это синонимы"
        ],
        "a": 1,
        "e": "Тесты и профилировщик видят только реально выполненные пути. Анализатор читает весь текст программы, включая редкие ветки."
      },
      {
        "q": "Почему комментарии в коде ищут через tokenize, а не через line.find('#')?",
        "o": [
          "tokenize работает быстрее",
          "find не умеет искать символ #",
          "Решётка внутри строкового литерала не комментарий, а tokenize отличает токен STRING от COMMENT",
          "В ast комментарии хранятся отдельно, а tokenize их копирует"
        ],
        "a": 2,
        "e": "В строке s = \"#тег\" решётка — часть строки. В дерево ast комментарии вообще не попадают, их видно только на уровне токенов."
      },
      {
        "q": "Что делает ast.parse(code)?",
        "o": [
          "Строит синтаксическое дерево, не выполняя код",
          "Выполняет код и возвращает результат",
          "Форматирует код по PEP 8",
          "Проверяет типы аргументов"
        ],
        "a": 0,
        "e": "ast.parse только разбирает текст. Поэтому анализировать можно даже опасный код — он не запустится."
      },
      {
        "q": "Какую ошибку найдёт mypy в вызове total([10, 20], \"0.1\"), если сигнатура def total(prices: list[float], discount: float) -> float?",
        "o": [
          "Ошибку в [10, 20]: это список int, а не float",
          "Ошибок нет: Python динамический",
          "Обе ошибки сразу",
          "Argument 2 has incompatible type \"str\"; expected \"float\""
        ],
        "a": 3,
        "e": "Для mypy int совместим с float, поэтому список [10, 20] подходит. А строка вместо float — ошибка arg-type."
      },
      {
        "q": "Какое правило линтера сообщает, что модуль импортирован, но не используется?",
        "o": [
          "E501",
          "F401",
          "C901",
          "E711"
        ],
        "a": 1,
        "e": "F-коды — от pyflakes (логические ошибки). F401 — unused import, E501 — длинная строка, C901 — сложность, E711 — сравнение с None через ==."
      },
      {
        "q": "Чем ruff отличается от flake8?",
        "o": [
          "ruff — форматтер, а не линтер",
          "ruff проверяет только типы",
          "ruff написан на Rust, во много раз быстрее, реализует правила flake8, плагинов и isort с теми же кодами и умеет исправлять часть проблем (--fix)",
          "ruff работает только внутри PyCharm"
        ],
        "a": 2,
        "e": "ruff — современная замена flake8, isort и части pylint, а ruff format — замена black."
      },
      {
        "q": "Что делает black --check .?",
        "o": [
          "Ничего не меняет и завершается с ошибкой, если какой-то файл был бы переформатирован",
          "Форматирует все файлы проекта",
          "Проверяет типы",
          "Ищет неиспользуемые импорты"
        ],
        "a": 0,
        "e": "Режим --check используют в CI и pre-commit: он только сообщает, соответствуют ли файлы стилю."
      },
      {
        "q": "Чему равна цикломатическая сложность функции с одним if и условием a and b внутри него?",
        "o": [
          "1",
          "2",
          "4",
          "3"
        ],
        "a": 3,
        "e": "1 базовый путь + 1 за if + 1 за дополнительный операнд and = 3."
      },
      {
        "q": "Как правильно заглушить замечание линтера в одной строке?",
        "o": [
          "Добавить голый # noqa",
          "Добавить # noqa: F401 с конкретным кодом и объяснить причину",
          "Отключить линтер во всём проекте",
          "Переименовать файл"
        ],
        "a": 1,
        "e": "Голый # noqa скрывает все замечания строки, включая будущие настоящие ошибки. Код правила ограничивает действие одной проверкой."
      },
      {
        "q": "Какое утверждение о PEP 8 верно?",
        "o": [
          "Длина строки по PEP 8 — ровно 120 символов",
          "Классы пишут в snake_case",
          "Отступ — 4 пробела, функции — snake_case, классы — CapWords, сравнение с None — через is",
          "Импорты располагают в конце файла"
        ],
        "a": 2,
        "e": "Это базовые правила PEP 8. Длина строки по PEP 8 — 79, но многие проекты договариваются о 88 или 100."
      }
    ]
  },
  {
    "id": "pya-16-5",
    "body": "## Хороший код — тот, который легко менять\nПрограммы живут долго: добавляются новые виды товаров, способы оплаты, форматы отчётов. Если каждое изменение требует правок в десяти местах и ломает что-то в одиннадцатом, проект застревает. Этот урок — о двух вещах, которые помогают коду оставаться гибким:\n\n- **SOLID** — пять принципов проектирования классов и модулей: как раскладывать обязанности и как связывать части программы;\n- **рефакторинг** — дисциплина улучшения уже написанного кода маленькими шагами **без изменения его поведения**.\n\nВы уже знаете всё нужное: классы и наследование, абстрактные классы `ABC` и миксины, композицию, `Protocol`, функции как объекты, тесты `unittest`. Теперь соберём это в инструменты проектирования.\n\n> Принципы — не законы, а сжатый опыт. Применяйте их, когда они делают код проще, а не ради галочки.\n\n## Принципы SOLID\nНазвание — первые буквы пяти принципов, которые сформулировал Роберт Мартин:\n\n- **S** — Single Responsibility Principle, принцип единственной ответственности;\n- **O** — Open/Closed Principle, принцип открытости/закрытости;\n- **L** — Liskov Substitution Principle, принцип подстановки Лисков;\n- **I** — Interface Segregation Principle, принцип разделения интерфейсов;\n- **D** — Dependency Inversion Principle, принцип инверсии зависимостей.\n\n### S — единственная ответственность\n**У класса (модуля, функции) должна быть одна причина для изменения.** «Причина» — это группа людей или требований: бухгалтерия меняет формулы, дизайнеры — вид отчёта, администраторы — место хранения. Если всё это в одном классе, любое изменение рискует задеть остальное.\n\n```python\n# Плохо: класс считает, форматирует и сохраняет\nclass Payroll:\n    def __init__(self, employees):\n        self.employees = employees          # список пар (имя, оклад)\n\n    def run(self, path):\n        total = 0\n        lines = []\n        for name, salary in self.employees:\n            tax = salary * 13 // 100\n            total += salary - tax\n            lines.append(f\"{name}: {salary - tax}\")\n        lines.append(f\"Итого: {total}\")\n        with open(path, \"w\", encoding=\"utf-8\") as f:\n            f.write(\"\\n\".join(lines))\n```\n\nЧтобы проверить формулу налога, придётся создавать файл; чтобы поменять формат — читать код расчёта. Разделим:\n\n```python\nclass SalaryCalculator:                     # причина изменений: формулы\n    TAX_PERCENT = 13\n\n    def net(self, salary):\n        return salary - salary * self.TAX_PERCENT // 100\n\n\nclass PayrollReport:                        # причина изменений: вид отчёта\n    def render(self, rows):\n        lines = [f\"{name}: {net}\" for name, net in rows]\n        lines.append(f\"Итого: {sum(net for _, net in rows)}\")\n        return \"\\n\".join(lines)\n\n\ncalc = SalaryCalculator()\nrows = [(name, calc.net(s)) for name, s in [(\"Аня\", 100000), (\"Боря\", 80000)]]\nprint(PayrollReport().render(rows))\n# Аня: 87000\n# Боря: 69600\n# Итого: 156600\n```\n\nСохранение в файл — третья маленькая функция. Каждую часть теперь можно тестировать и менять отдельно.\n\nПроверка на SRP: опишите класс одним предложением без союза «и». Признаки нарушения — класс-«бог» на сотни строк, названия вроде `Manager`, `Utils`, `Helper`, методы, которые не пользуются общими атрибутами (класс распадается на независимые куски). Это то, что в прошлых уроках называлось **низкой связностью (cohesion)**.\n\n### O — открытость/закрытость\n**Модуль открыт для расширения, но закрыт для изменения.** Новое поведение добавляется **новым кодом**, а не правкой старого, уже оттестированного. Главный враг OCP — длинная цепочка `if/elif` по «типу» объекта, которая повторяется в нескольких местах.\n\n```python\n# Плохо: каждая новая доставка — правка этой функции (и всех похожих)\ndef delivery_cost(kind, weight):\n    if kind == \"courier\":\n        return 300 + weight * 20\n    elif kind == \"post\":\n        return 150 + weight * 40\n    elif kind == \"pickup\":\n        return 0\n    raise ValueError(kind)\n```\n\nРешение — полиморфизм: у каждого варианта свой класс с общим методом, а код-клиент работает с любым из них.\n\n```python\nfrom abc import ABC, abstractmethod\n\n\nclass Delivery(ABC):\n    @abstractmethod\n    def cost(self, weight): ...\n\n\nclass Courier(Delivery):\n    def cost(self, weight):\n        return 300 + weight * 20\n\n\nclass Post(Delivery):\n    def cost(self, weight):\n        return 150 + weight * 40\n\n\nclass Pickup(Delivery):\n    def cost(self, weight):\n        return 0\n\n\nDELIVERIES = {\"courier\": Courier(), \"post\": Post(), \"pickup\": Pickup()}\n\n\ndef delivery_cost(kind, weight):\n    return DELIVERIES[kind].cost(weight)\n\n\nprint(delivery_cost(\"post\", 3))   # 270\n```\n\nНовый способ доставки — это новый класс и одна строка в словаре; функции, которые уже работают, не трогаются. В Python часто хватает и более лёгкого варианта — **словаря функций** (диспетчеризация через словарь): `{\"courier\": courier_cost, ...}`. Функции — тоже объекты, это вы знаете из урока о функциях высшего порядка.\n\n> OCP не значит «никогда не меняйте код». Он значит: спроектируйте **точки расширения** там, где изменения действительно ожидаются.\n\n### L — подстановка Лисков\n**Объект наследника должен работать везде, где ожидается объект базового класса, не ломая программу.** Наследник может делать больше, но не может нарушать обещания (контракт) родителя:\n\n- не требовать от аргументов большего, чем родитель (не сужать допустимые входы);\n- не возвращать «хуже», чем обещал родитель (другой тип, значения вне обещанного диапазона);\n- не бросать новые исключения там, где родитель работал;\n- не менять смысл метода.\n\nКлассическое нарушение — квадрат, унаследованный от прямоугольника:\n\n```python\nclass Rectangle:\n    def __init__(self, w, h):\n        self.w, self.h = w, h\n\n    def set_width(self, w):\n        self.w = w\n\n    def area(self):\n        return self.w * self.h\n\n\nclass Square(Rectangle):\n    def __init__(self, side):\n        super().__init__(side, side)\n\n    def set_width(self, w):          # чтобы оставаться квадратом...\n        self.w = self.h = w\n\n\ndef double_width(rect):\n    old = rect.area()\n    rect.set_width(rect.w * 2)\n    return rect.area() == old * 2    # обещание Rectangle: площадь удвоится\n\n\nprint(double_width(Rectangle(2, 3)))  # True\nprint(double_width(Square(2)))        # False — подстановка сломала логику\n```\n\nМатематически квадрат — прямоугольник, но **по поведению** изменяемый квадрат не может выполнить обещание «ширина меняется независимо от высоты». Решения: не наследовать `Square` от `Rectangle` (оба — наследники общей `Shape` с методом `area()`), или сделать фигуры неизменяемыми.\n\nЕщё один признак нарушения LSP — проверки `isinstance` в коде-клиенте: «если это `Penguin`, то не вызывай `fly()`». Если клиенту приходится знать конкретный подкласс, подстановка не работает. Правильно — исправить иерархию (например, `Bird` без `fly()` и отдельный `FlyingBird`) или исправить наследника так, чтобы он соблюдал контракт.\n\n### I — разделение интерфейсов\n**Клиенты не должны зависеть от методов, которыми не пользуются.** Лучше несколько маленьких интерфейсов, чем один «толстый». Если класс вынужден реализовать метод «для галочки» и бросать в нём `NotImplementedError`, интерфейс слишком большой (а заодно нарушается LSP).\n\n```python\nfrom abc import ABC, abstractmethod\n\n\n# Плохо: простой принтер обязан «уметь» сканировать\nclass Machine(ABC):\n    @abstractmethod\n    def print_doc(self, doc): ...\n    @abstractmethod\n    def scan(self): ...\n\n\n# Хорошо: маленькие интерфейсы и их сочетания\nclass Printer(ABC):\n    @abstractmethod\n    def print_doc(self, doc): ...\n\n\nclass Scanner(ABC):\n    @abstractmethod\n    def scan(self): ...\n\n\nclass SimplePrinter(Printer):\n    def print_doc(self, doc):\n        return f\"печать: {doc}\"\n\n\nclass Mfu(Printer, Scanner):                 # многофункциональное устройство\n    def print_doc(self, doc):\n        return f\"МФУ печать: {doc}\"\n\n    def scan(self):\n        return \"МФУ скан\"\n\n\ndevices = [SimplePrinter(), Mfu()]\nfor d in devices:\n    if isinstance(d, Scanner):\n        print(d.scan())                      # МФУ скан\n```\n\nВ Python роль маленьких интерфейсов отлично играют `Protocol` из урока о typing: функция объявляет, что ей нужен «объект с методом `scan()`», и ничего больше. Это и есть разделение интерфейсов: каждая функция требует ровно то, чем пользуется.\n\n### D — инверсия зависимостей\n**Модули верхнего уровня (бизнес-логика) не должны зависеть от модулей нижнего уровня (база данных, файлы, сеть, почта). И те и другие должны зависеть от абстракций.**\n\n```python\n# Плохо: сервис сам создаёт конкретные зависимости\nclass SmtpMailer:\n    def send(self, to, text):\n        print(f\"[SMTP] {to}: {text}\")\n\n\nclass SignupService:\n    def __init__(self):\n        self.mailer = SmtpMailer()          # жёстко зашито — не подменить в тесте\n\n    def signup(self, email):\n        self.mailer.send(email, \"Добро пожаловать!\")\n```\n\nИсправление — **внедрение зависимости** (dependency injection): сервис получает зависимость снаружи и знает о ней только то, что описано в абстракции.\n\n```python\nfrom typing import Protocol\n\n\nclass Mailer(Protocol):\n    def send(self, to: str, text: str) -> None: ...\n\n\nclass SignupService:\n    def __init__(self, mailer: Mailer):\n        self.mailer = mailer\n\n    def signup(self, email):\n        self.mailer.send(email, \"Добро пожаловать!\")\n\n\nclass FakeMailer:                           # для тестов\n    def __init__(self):\n        self.sent = []\n\n    def send(self, to, text):\n        self.sent.append(to)\n\n\nfake = FakeMailer()\nSignupService(fake).signup(\"a@b.ru\")\nprint(fake.sent)                            # ['a@b.ru']\nSignupService(SmtpMailer()).signup(\"c@d.ru\")  # [SMTP] c@d.ru: Добро пожаловать!\n```\n\nСлово «инверсия» означает, что направление зависимости перевернулось: раньше бизнес-логика зависела от SMTP, теперь и сервис, и `SmtpMailer` зависят от абстракции `Mailer`. Где-то наверху программы (в `main`, в «точке сборки») конкретные объекты создаются и передаются внутрь. Именно это делает возможными подмены из урока о Mock: в тест передаётся подделка вместо настоящей почты.\n\n### SOLID вместе и меры\nПринципы поддерживают друг друга: маленькие классы с одной ответственностью (S) легко подменять полиморфно (O), если они честно соблюдают контракт (L), зависят от узких интерфейсов (I) и получают зависимости снаружи (D). Но у SOLID есть цена: больше классов и файлов. Рядом всегда держите принципы **KISS** («делай проще») и **YAGNI** («тебе это не понадобится»): не стройте фабрику стратегий там, где сегодня один вариант и функция на пять строк. Абстракцию вводят, когда появился **второй** вариант или когда её требует тестирование.\n\n## Рефакторинг\n**Рефакторинг** — изменение внутренней структуры кода **без изменения его внешнего поведения**, чтобы код стало легче понимать и менять. Ключевое слово — «без изменения поведения»: если вместе с переделкой вы исправляете ошибку или добавляете функцию — это уже не рефакторинг, а смешение двух задач. Делайте их разными шагами (и разными коммитами).\n\n### Сначала — страховка тестами\nКак убедиться, что поведение не изменилось? Только тестами. Если тестов нет, сначала пишут **характеризующие тесты** (characterization tests, «золотой эталон»): запускают старый код на разных входах, записывают его вывод и фиксируют как ожидаемый — даже если он кажется странным. Задача рефакторинга — сохранить именно его.\n\n```python\nimport unittest\n\n\ndef old_price(p, kind):                    # старый запутанный код\n    if kind == \"vip\":\n        return p - p * 0.2 if p > 1000 else p - p * 0.1\n    return p\n\n\nclass GoldenMaster(unittest.TestCase):\n    cases = [(500, \"vip\", 450.0), (2000, \"vip\", 1600.0), (500, \"user\", 500)]\n\n    def test_same_output(self):\n        for p, kind, expected in self.cases:\n            with self.subTest(p=p, kind=kind):\n                self.assertEqual(old_price(p, kind), expected)\n```\n\nЦикл рефакторинга: **маленький шаг → запуск тестов → коммит**. Если тесты упали — откатить шаг, а не чинить «вперёд». Именно так устроены задачи этого урока: автоматическая проверка сравнивает вывод вашего переписанного кода с выводом исходного, то есть играет роль «золотого эталона».\n\n### Запахи кода\n**Запах кода** (code smell) — признак, что код стоит улучшить. Это не ошибка, программа работает, но менять её тяжело. Самые частые:\n\n- **длинная функция** — больше 20–30 строк, несколько уровней вложенности, комментарии-разделители «# шаг 2: считаем…»;\n- **дублирование** — одинаковые куски, скопированные с небольшими правками;\n- **магические числа и строки** — `if status == 3`, `price * 1.2` без объяснения;\n- **длинный список параметров** — `create(name, age, city, street, house, flat, phone, email)`;\n- **флаг-параметр** — `render(data, True, False)`: функция делает две разные вещи;\n- **глубокая вложенность** — «лесенка» из `if` на пять уровней;\n- **цепочки `if/elif` по типу** — то, что лечит OCP;\n- **завистливая функция** (feature envy) — метод больше работает с данными чужого объекта, чем своего;\n- **божественный объект** — класс, знающий всё обо всём (нарушение SRP);\n- **непонятные имена** — `x`, `tmp2`, `data`, `do_it`, `process`;\n- **глобальное изменяемое состояние** — функции читают и меняют глобальные переменные.\n\nЛинтеры из прошлого урока находят часть запахов автоматически: C901 — сложность, R0913 — слишком много аргументов, F841 — мёртвые переменные.\n\n### Приём: переименование\nСамый простой и самый полезный рефакторинг. Имя должно говорить, **что** это, а не как получено.\n\n```python\n# было\ndef calc(l):\n    r = 0\n    for x in l:\n        r += x[1] * x[2]\n    return r\n\n# стало\ndef order_total(items):\n    total = 0\n    for name, quantity, price in items:\n        total += quantity * price\n    return total\n```\n\nРаспаковка кортежа в цикле сразу дала имена «безымянным» индексам `x[1]`, `x[2]`.\n\n### Приём: константы вместо магических чисел\n```python\nVAT_RATE = 0.2\nFREE_SHIPPING_FROM = 3000\n\n\ndef final_price(price):\n    total = price + price * VAT_RATE\n    if total < FREE_SHIPPING_FROM:\n        total += 300\n    return total\n```\n\nЗначение меняется в одном месте, а у числа появилось имя, которое объясняет смысл.\n\n### Приём: выделение функции (Extract Function)\nЕсли кусок кода можно назвать — его можно вынести в функцию с этим именем. Это лечит и длинные функции, и дублирование.\n\n```python\n# было: одно и то же для двух списков\na = [3, 8, 1]\nb = [5, 5]\nprint(\"A:\", min(a), max(a), round(sum(a) / len(a), 1))\nprint(\"B:\", min(b), max(b), round(sum(b) / len(b), 1))\n\n# стало\ndef summary(values):\n    return min(values), max(values), round(sum(values) / len(values), 1)\n\nfor label, values in [(\"A\", a), (\"B\", b)]:\n    print(f\"{label}:\", *summary(values))\n# A: 1 8 4.0\n# B: 5 5 5.0\n```\n\nОбратное действие — **встраивание** (Inline Function): если функция ничего не добавляет к пониманию (`def get_x(p): return p.x`), её вызовы заменяют телом.\n\n### Приём: защитные условия (Guard Clauses)\nГлубокую вложенность заменяют ранними выходами: сначала отсекаем все ошибочные случаи, а основной сценарий идёт без отступов.\n\n```python\n# было\ndef withdraw(balance, amount):\n    if amount > 0:\n        if amount <= balance:\n            return balance - amount\n        else:\n            return \"недостаточно средств\"\n    else:\n        return \"неверная сумма\"\n\n# стало\ndef withdraw(balance, amount):\n    if amount <= 0:\n        return \"неверная сумма\"\n    if amount > balance:\n        return \"недостаточно средств\"\n    return balance - amount\n```\n\nВнимание к порядку проверок: если в старом коде сначала проверялась сумма, а потом баланс, то и в новом — так же. Иначе для входа, где нарушены оба условия, сообщение станет другим, и поведение изменится.\n\n### Приём: замена условия полиморфизмом или словарём\nЦепочку `if/elif` по виду операции заменяют словарём функций или набором классов (как в разделе об OCP):\n\n```python\n# было\ndef apply(op, a, b):\n    if op == \"+\":\n        return a + b\n    elif op == \"-\":\n        return a - b\n    elif op == \"*\":\n        return a * b\n    else:\n        return None\n\n# стало\nOPERATIONS = {\n    \"+\": lambda a, b: a + b,\n    \"-\": lambda a, b: a - b,\n    \"*\": lambda a, b: a * b,\n}\n\ndef apply(op, a, b):\n    func = OPERATIONS.get(op)\n    return func(a, b) if func else None\n```\n\n### Приём: объект-параметр и выделение класса\nДлинный список параметров, которые всегда ходят вместе, собирают в объект. Набор функций, которые передают друг другу одни и те же данные, собирают в класс.\n\n```python\n# было\ndef ship(name, city, street, house, weight): ...\n\n# стало\nclass Address:\n    def __init__(self, city, street, house):\n        self.city, self.street, self.house = city, street, house\n\ndef ship(name, address, weight): ...\n```\n\n### Приём: убрать глобальное состояние и внедрить зависимость\nФункция, которая читает глобальный `config` или сама вызывает `print`/`open`, трудно тестируется. Передайте данные параметрами, а «внешний мир» (вывод, файл, время, случайность) — зависимостью. Например, функция возвращает строки отчёта, а печатает их вызывающий код. Это тот же принцип D из SOLID, применённый маленькими шагами.\n\n### Поведение — это всё, что видно снаружи\nПри рефакторинге сохраняются: возвращаемые значения, напечатанный текст (вплоть до пробелов и порядка строк), исключения и их сообщения, побочные эффекты. Ловушки:\n\n- порядок вывода: был цикл по словарю в порядке вставки — не замените его на `set`;\n- вычисления с `float`: `price - price * 0.1` и `price * 0.9` могут отличаться в последнем знаке — при рефакторинге не «упрощайте» формулы, если точность важна;\n- порядок проверок в цепочке условий;\n- округление: `round` в Python округляет «к чётному», и место, где оно вызывается, влияет на результат.\n\n### Инструменты\nIDE (PyCharm, VS Code с расширением Python) умеют автоматические рефакторинги: Rename (переименует имя во всём проекте, учитывая области видимости, — в отличие от поиска-замены), Extract Method, Extract Variable, Inline, Change Signature. Линтеры показывают, где пахнет, mypy ловит места, сломанные переименованием, а тесты подтверждают, что поведение не изменилось.\n\n## Типичные ошибки\n- Рефакторить без тестов и «на глаз» — и ломать поведение в редких ветках.\n- Смешивать рефакторинг с новыми функциями в одном шаге: при ошибке непонятно, что её вызвало.\n- Делать гигантский шаг «перепишу всё заново» вместо серии маленьких проверяемых шагов.\n- Применять SOLID механически: интерфейс на каждый класс, фабрика для одной реализации — нарушение KISS и YAGNI.\n- Наследоваться ради повторного использования кода и получать нарушения LSP; часто правильнее композиция.\n- Проверять конкретные подклассы через `isinstance` в клиентском коде вместо полиморфизма.\n- «Упрощать» выражения с `float` или менять порядок проверок и считать это рефакторингом.\n\n## Практические советы\n- Правило бойскаута: оставляйте код немного чище, чем он был до вас, — переименуйте неясную переменную, вынесите константу.\n- Правило трёх: первый раз пишите, второй раз — поморщьтесь и скопируйте, на третий — выносите общее.\n- Ищите места, которые меняются чаще всего: рефакторинг там окупается быстрее всего.\n- Перед большой переделкой зафиксируйте поведение характеризующими тестами.\n- Внедряйте зависимости через конструктор: так их видно, и их легко подменить в тестах.\n- Если класс трудно протестировать — это почти всегда сигнал о проблеме дизайна (нарушены S или D).",
    "tasks": [
      {
        "q": "В стартовом коде — работающая, но нечитаемая функция расчёта заказа: однобуквенные имена, обращения по индексам x[1], x[2] и «магические» числа. Отрефакторьте её, не меняя поведения: переименуйте функцию в order_total, а переменные — в говорящие имена, вынесите числа в константы DISCOUNT_FROM, DISCOUNT_RATE, FREE_DELIVERY_FROM и DELIVERY_COST, в цикле распакуйте кортеж товара (name, quantity, price). Формулы и порядок шагов не меняйте: вывод должен совпадать с выводом исходной программы символ в символ.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10), количество позиций заказа.\nДалее n строк: название товара (одно слово), количество и цена (целые числа от 1 до 10000) через пробел.\n\nВыходные данные:\nОдно число — сумма заказа, как её печатает исходная программа.",
        "lang": "python",
        "starter": "def f(l):\n    r = 0\n    for x in l:\n        r = r + x[1] * x[2]\n    if r > 5000:\n        r = r - r * 0.1\n    if r < 3000:\n        r = r + 300\n    return r\n\n\nn = int(input())\nl = []\nfor i in range(n):\n    p = input().split()\n    l.append((p[0], int(p[1]), int(p[2])))\nprint(f(l))\n",
        "solution": "DISCOUNT_FROM = 5000\nDISCOUNT_RATE = 0.1\nFREE_DELIVERY_FROM = 3000\nDELIVERY_COST = 300\n\n\ndef order_total(items):\n    total = 0\n    for name, quantity, price in items:\n        total = total + quantity * price\n    if total > DISCOUNT_FROM:\n        total = total - total * DISCOUNT_RATE\n    if total < FREE_DELIVERY_FROM:\n        total = total + DELIVERY_COST\n    return total\n\n\ndef read_items():\n    count = int(input())\n    items = []\n    for _ in range(count):\n        name, quantity, price = input().split()\n        items.append((name, int(quantity), int(price)))\n    return items\n\n\nprint(order_total(read_items()))",
        "method": "Это два самых простых и самых полезных рефакторинга: переименование и замена магических чисел константами. Распаковка for name, quantity, price in items даёт имена «безымянным» индексам. Ловушка — формула скидки: заманчиво написать total * 0.9, но для float это может дать другой последний знак, а ещё сумма без скидки остаётся int (печатается без .0). Поэтому формулу r - r * 0.1 сохраняем буквально. Чтение входа вынесено в отдельную функцию read_items — это выделение функции.",
        "tests": [
          {
            "input": "2\nчай 2 100\nкофе 1 500",
            "expected": "1000"
          },
          {
            "input": "3\nноутбук 1 4000\nмышь 2 800\nковрик 1 300",
            "expected": "5310.0"
          },
          {
            "input": "1\nкресло 1 3000",
            "expected": "3000"
          }
        ]
      },
      {
        "q": "Стартовый код проверяет данные регистрации «лесенкой» из вложенных if. Перепишите функцию check_user с защитными условиями (guard clauses): каждая проверка — отдельный if с ранним return, без else и без вложенности; основной сценарий return \"OK\" — в конце функции без отступа внутри условий. Сообщения и порядок проверок должны остаться прежними: если нарушено несколько условий, выводится сообщение о первом из них в исходном порядке.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nДалее n строк вида логин;пароль;возраст — части разделены точкой с запятой, логин и пароль — строки (логин может содержать пробел), возраст — целое число.\n\nВыходные данные:\nn строк — результат проверки каждой записи (как в исходной программе).",
        "lang": "python",
        "starter": "def check_user(login, password, age):\n    if len(login) >= 3:\n        if \" \" not in login:\n            if len(password) >= 8:\n                if age >= 14:\n                    return \"OK\"\n                else:\n                    return \"слишком мал возраст\"\n            else:\n                return \"короткий пароль\"\n        else:\n            return \"пробел в логине\"\n    else:\n        return \"короткий логин\"\n\n\nn = int(input())\nfor i in range(n):\n    login, password, age = input().split(\";\")\n    print(check_user(login, password, int(age)))\n",
        "solution": "MIN_LOGIN = 3\nMIN_PASSWORD = 8\nMIN_AGE = 14\n\n\ndef check_user(login, password, age):\n    if len(login) < MIN_LOGIN:\n        return \"короткий логин\"\n    if \" \" in login:\n        return \"пробел в логине\"\n    if len(password) < MIN_PASSWORD:\n        return \"короткий пароль\"\n    if age < MIN_AGE:\n        return \"слишком мал возраст\"\n    return \"OK\"\n\n\nn = int(input())\nfor _ in range(n):\n    login, password, age = input().split(\";\")\n    print(check_user(login, password, int(age)))",
        "method": "Каждое условие из «лесенки» переворачиваем: if len(login) >= 3 превращается в if len(login) < 3 с немедленным return ошибки. Порядок проверок сохраняем строго тот же — именно он определяет, какое сообщение увидит пользователь, если ошибок несколько (например, короткий логин с пробелом). Заодно числа 3, 8 и 14 получили имена. Глубина вложенности упала с пяти уровней до одного, а цикломатическая сложность не изменилась — изменилась читаемость.",
        "tests": [
          {
            "input": "4\nanna;secret123;20\nab;12345678;30\nbig boss;password1;40\nkid;qwerty12;10",
            "expected": "OK\nкороткий логин\nпробел в логине\nслишком мал возраст"
          },
          {
            "input": "3\na b;123;5\nolga;short;16\nivan;longpassword;14",
            "expected": "пробел в логине\nкороткий пароль\nOK"
          },
          {
            "input": "2\nmax;12345678;13\nmax;1234567;13",
            "expected": "слишком мал возраст\nкороткий пароль"
          }
        ]
      },
      {
        "q": "В стартовом коде калькулятор написан длинной цепочкой if/elif по знаку операции. Замените цепочку словарём OPERATIONS «знак → функция» (lambda) и множеством DIVISIONS со знаками, для которых делитель 0 — ошибка. Функция calculate(a, op, b) должна вернуть то же, что и раньше. Чтобы добавить новую операцию, должно быть достаточно одной строки в словаре — сразу добавьте операцию max (наибольшее из a и b), которой в исходном коде не было.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nДалее n строк вида a знак b — целые числа и знак операции через пробел. Знаки: + - * / // % ** max, а также любые другие (неизвестные).\n\nВыходные данные:\nn строк — результат каждой операции; при делении на ноль — деление на ноль, для неизвестного знака — неизвестная операция.",
        "lang": "python",
        "starter": "def calculate(a, op, b):\n    if op == \"+\":\n        return a + b\n    elif op == \"-\":\n        return a - b\n    elif op == \"*\":\n        return a * b\n    elif op == \"/\":\n        if b == 0:\n            return \"деление на ноль\"\n        return a / b\n    elif op == \"//\":\n        if b == 0:\n            return \"деление на ноль\"\n        return a // b\n    elif op == \"%\":\n        if b == 0:\n            return \"деление на ноль\"\n        return a % b\n    elif op == \"**\":\n        return a ** b\n    else:\n        return \"неизвестная операция\"\n\n\nn = int(input())\nfor i in range(n):\n    a, op, b = input().split()\n    print(calculate(int(a), op, int(b)))\n",
        "solution": "OPERATIONS = {\n    \"+\": lambda a, b: a + b,\n    \"-\": lambda a, b: a - b,\n    \"*\": lambda a, b: a * b,\n    \"/\": lambda a, b: a / b,\n    \"//\": lambda a, b: a // b,\n    \"%\": lambda a, b: a % b,\n    \"**\": lambda a, b: a ** b,\n    \"max\": lambda a, b: max(a, b),\n}\nDIVISIONS = {\"/\", \"//\", \"%\"}\n\n\ndef calculate(a, op, b):\n    func = OPERATIONS.get(op)\n    if func is None:\n        return \"неизвестная операция\"\n    if op in DIVISIONS and b == 0:\n        return \"деление на ноль\"\n    return func(a, b)\n\n\nn = int(input())\nfor _ in range(n):\n    a, op, b = input().split()\n    print(calculate(int(a), op, int(b)))",
        "method": "Это «замена условия словарём» — лёгкий вариант принципа открытости/закрытости: новая операция добавляется данными (строкой в OPERATIONS), а функция calculate не меняется. Проверка деления на ноль была скопирована в три ветки — теперь она одна, через множество DIVISIONS. Порядок проверок важен: для неизвестного знака с делителем 0 исходный код отвечал «неизвестная операция», и новый — тоже, потому что неизвестный знак проверяется первым.",
        "tests": [
          {
            "input": "4\n7 + 5\n7 / 2\n7 // 0\n2 ** 10",
            "expected": "12\n3.5\nделение на ноль\n1024"
          },
          {
            "input": "3\n-7 % 3\n5 max 9\n1 ? 0",
            "expected": "2\n9\nнеизвестная операция"
          },
          {
            "input": "4\n10 - 25\n6 * 7\n9 / 3\n4 max -4",
            "expected": "-15\n42\n3.0\n4"
          }
        ]
      },
      {
        "q": "Стартовая программа считает статистику по трём группам чисел, и один и тот же блок кода скопирован в ней трижды с мелкими правками. Устраните дублирование выделением функции: напишите describe(values), которая возвращает строку статистики, и выводите результат в цикле по парам (название группы, числа). Вывод должен совпасть с исходным символ в символ.\n\nВходные данные:\nТри строки — целые числа через пробел (в каждой строке от 1 до 20 чисел): группы A, B и C.\n\nВыходные данные:\nТри строки, по одной на группу: название группы, двоеточие и статистика в формате исходной программы — минимум, максимум, среднее с двумя знаками после запятой и количество чисел строго выше среднего.",
        "lang": "python",
        "starter": "a = input().split()\nb = input().split()\nc = input().split()\n\nnums = []\nfor x in a:\n    nums.append(int(x))\navg = sum(nums) / len(nums)\nk = 0\nfor x in nums:\n    if x > avg:\n        k += 1\nprint(f\"A: мин {min(nums)}, макс {max(nums)}, среднее {avg:.2f}, выше среднего {k}\")\n\nnums2 = []\nfor x in b:\n    nums2.append(int(x))\navg2 = sum(nums2) / len(nums2)\nk2 = 0\nfor x in nums2:\n    if x > avg2:\n        k2 += 1\nprint(f\"B: мин {min(nums2)}, макс {max(nums2)}, среднее {avg2:.2f}, выше среднего {k2}\")\n\nnums3 = []\nfor x in c:\n    nums3.append(int(x))\navg3 = sum(nums3) / len(nums3)\nk3 = 0\nfor x in nums3:\n    if x > avg3:\n        k3 += 1\nprint(f\"C: мин {min(nums3)}, макс {max(nums3)}, среднее {avg3:.2f}, выше среднего {k3}\")\n",
        "solution": "def parse_numbers(line):\n    return [int(x) for x in line.split()]\n\n\ndef describe(values):\n    average = sum(values) / len(values)\n    above = len([x for x in values if x > average])\n    return f\"мин {min(values)}, макс {max(values)}, среднее {average:.2f}, выше среднего {above}\"\n\n\ngroups = []\nfor name in (\"A\", \"B\", \"C\"):\n    groups.append((name, parse_numbers(input())))\n\nfor name, values in groups:\n    print(f\"{name}: {describe(values)}\")",
        "method": "Три копии отличались только именами переменных и буквой группы — значит, отличия становятся параметрами, а общее тело — функцией. Функция describe возвращает строку, а не печатает её: так её проще тестировать и переиспользовать. Сначала читаем все три строки, потом печатаем — как и в исходной программе (для вывода это не важно, но лучше сохранять и порядок побочных эффектов). Если когда-нибудь появится группа D, достаточно добавить букву в кортеж.",
        "tests": [
          {
            "input": "3 8 1\n5 5\n10 -2 7 7",
            "expected": "A: мин 1, макс 8, среднее 4.00, выше среднего 1\nB: мин 5, макс 5, среднее 5.00, выше среднего 0\nC: мин -2, макс 10, среднее 5.50, выше среднего 3"
          },
          {
            "input": "1\n2 4 6 8\n100 0",
            "expected": "A: мин 1, макс 1, среднее 1.00, выше среднего 0\nB: мин 2, макс 8, среднее 5.00, выше среднего 2\nC: мин 0, макс 100, среднее 50.00, выше среднего 1"
          },
          {
            "input": "-5 -1\n9 9 9 10\n4",
            "expected": "A: мин -5, макс -1, среднее -3.00, выше среднего 1\nB: мин 9, макс 10, среднее 9.25, выше среднего 1\nC: мин 4, макс 4, среднее 4.00, выше среднего 0"
          }
        ]
      },
      {
        "q": "Класс GradeBook в стартовом коде делает всё сразу: разбирает строки, считает средние и формирует отчёт. Разделите обязанности (принцип единственной ответственности) так, чтобы у каждой части была одна причина для изменения:\n- функция parse_records(lines) — возвращает список пар (имя, список оценок);\n- класс GradeStats с конструктором GradeStats(records) и методами averages() (словарь имя → среднее) и best() (имя с наибольшим средним; при равенстве — первое по порядку);\n- функция format_report(records, stats) — возвращает список строк отчёта.\nВнизу программа читает ввод и печатает строки отчёта. Вывод должен совпасть с исходным.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nДалее n строк: имя ученика (одно слово) и его оценки (целые числа от 1 до 5, хотя бы одна) через пробел.\n\nВыходные данные:\nСтроки отчёта в формате исходной программы: по строке на ученика (имя, двоеточие, среднее с одним знаком после запятой), затем строка с лучшим учеником.",
        "lang": "python",
        "starter": "class GradeBook:\n    def run(self, lines):\n        data = []\n        for line in lines:\n            parts = line.split()\n            marks = []\n            for p in parts[1:]:\n                marks.append(int(p))\n            data.append((parts[0], marks))\n        best_name = None\n        best_avg = -1\n        for name, marks in data:\n            avg = sum(marks) / len(marks)\n            print(f\"{name}: {avg:.1f}\")\n            if avg > best_avg:\n                best_avg = avg\n                best_name = name\n        print(f\"Лучший: {best_name} ({best_avg:.1f})\")\n\n\nn = int(input())\nlines = []\nfor i in range(n):\n    lines.append(input())\nGradeBook().run(lines)\n",
        "solution": "def parse_records(lines):\n    records = []\n    for line in lines:\n        name, *marks = line.split()\n        records.append((name, [int(m) for m in marks]))\n    return records\n\n\nclass GradeStats:\n    def __init__(self, records):\n        self.records = records\n\n    def averages(self):\n        return {name: sum(marks) / len(marks) for name, marks in self.records}\n\n    def best(self):\n        avgs = self.averages()\n        best_name = None\n        for name in avgs:\n            if best_name is None or avgs[name] > avgs[best_name]:\n                best_name = name\n        return best_name\n\n\ndef format_report(records, stats):\n    avgs = stats.averages()\n    lines = []\n    for name, _ in records:\n        lines.append(f\"{name}: {avgs[name]:.1f}\")\n    best = stats.best()\n    lines.append(f\"Лучший: {best} ({avgs[best]:.1f})\")\n    return lines\n\n\nn = int(input())\nraw = []\nfor _ in range(n):\n    raw.append(input())\nrecords = parse_records(raw)\nfor line in format_report(records, GradeStats(records)):\n    print(line)",
        "method": "Три причины для изменения — формат входа, правила подсчёта и вид отчёта — теперь живут в трёх разных местах. GradeStats ничего не печатает и не знает формата строк, поэтому его легко проверить тестом; format_report возвращает строки, а печать осталась снаружи. Тонкое место — правило выбора лучшего: в исходном коде сравнение строгое (>), значит при равных средних побеждает первый. Новый best() сохраняет это поведение. Ловушка: если хранить средние в словаре с ключом-именем, повторяющиеся имена склеятся — в этой задаче имена уникальны, но о таком изменении поведения при рефакторинге нужно помнить.",
        "tests": [
          {
            "input": "3\nаня 5 4 5\nборя 3 4\nвика 5 5 4",
            "expected": "аня: 4.7\nборя: 3.5\nвика: 4.7\nЛучший: аня (4.7)"
          },
          {
            "input": "1\nдима 2",
            "expected": "дима: 2.0\nЛучший: дима (2.0)"
          },
          {
            "input": "4\nоля 4 4\nпетя 5 3\nрита 3 5 4\nсеня 4",
            "expected": "оля: 4.0\nпетя: 4.0\nрита: 4.0\nсеня: 4.0\nЛучший: оля (4.0)"
          }
        ]
      },
      {
        "q": "Функция delivery_cost в стартовом коде выбирает формулу цепочкой if/elif по названию способа доставки, и для каждого нового способа её приходится переписывать. Перестройте код по принципу открытости/закрытости: базовый класс Delivery с методом cost(weight), по подклассу на способ (Courier, Post, Pickup) и словарь DELIVERIES «название → объект». Функция delivery_cost(kind, weight) берёт объект из словаря. Затем расширьте систему, не меняя delivery_cost: добавьте класс Drone для способа drone — 500, если вес не больше 5, иначе ответ недоступно.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nДалее n строк: способ доставки (courier, post, pickup, drone или другое слово) и вес — целое число от 1 до 100 — через пробел.\n\nВыходные данные:\nn строк: стоимость доставки (целое число) по тем же формулам, что в стартовом коде, для drone — по новому правилу, для неизвестного способа — неизвестный способ.",
        "lang": "python",
        "starter": "def delivery_cost(kind, weight):\n    if kind == \"courier\":\n        return 300 + 20 * weight\n    elif kind == \"post\":\n        if weight > 20:\n            return \"недоступно\"\n        return 150 + 10 * weight\n    elif kind == \"pickup\":\n        return 0\n    else:\n        return \"неизвестный способ\"\n\n\nn = int(input())\nfor i in range(n):\n    kind, weight = input().split()\n    print(delivery_cost(kind, int(weight)))\n",
        "solution": "from abc import ABC, abstractmethod\n\n\nclass Delivery(ABC):\n    @abstractmethod\n    def cost(self, weight):\n        ...\n\n\nclass Courier(Delivery):\n    def cost(self, weight):\n        return 300 + 20 * weight\n\n\nclass Post(Delivery):\n    MAX_WEIGHT = 20\n\n    def cost(self, weight):\n        if weight > self.MAX_WEIGHT:\n            return \"недоступно\"\n        return 150 + 10 * weight\n\n\nclass Pickup(Delivery):\n    def cost(self, weight):\n        return 0\n\n\nclass Drone(Delivery):\n    MAX_WEIGHT = 5\n\n    def cost(self, weight):\n        if weight > self.MAX_WEIGHT:\n            return \"недоступно\"\n        return 500\n\n\nDELIVERIES = {\n    \"courier\": Courier(),\n    \"post\": Post(),\n    \"pickup\": Pickup(),\n    \"drone\": Drone(),\n}\n\n\ndef delivery_cost(kind, weight):\n    delivery = DELIVERIES.get(kind)\n    if delivery is None:\n        return \"неизвестный способ\"\n    return delivery.cost(weight)\n\n\nn = int(input())\nfor _ in range(n):\n    kind, weight = input().split()\n    print(delivery_cost(kind, int(weight)))",
        "method": "Код «закрыт для изменения» — delivery_cost больше не трогают — и «открыт для расширения»: новый способ доставки — это новый класс и строка в словаре. Абстрактный класс Delivery (из урока об ABC) фиксирует контракт: у каждого способа есть cost(weight). Для старых способов поведение сохранено, включая ответ недоступно для тяжёлых посылок почтой; drone — новая функциональность, добавленная отдельным шагом поверх рефакторинга.",
        "tests": [
          {
            "input": "4\ncourier 3\npost 25\npickup 50\ndrone 2",
            "expected": "360\nнедоступно\n0\n500"
          },
          {
            "input": "3\npost 20\ndrone 6\nboat 1",
            "expected": "350\nнедоступно\nнеизвестный способ"
          },
          {
            "input": "2\ncourier 10\ndrone 5",
            "expected": "500\n500"
          }
        ]
      },
      {
        "q": "В стартовом коде подкласс Deposit нарушает принцип подстановки Лисков: его withdraw выбрасывает исключение там, где базовый Account работает, поэтому функция process вынуждена проверять конкретные классы через isinstance. Отрефакторьте: у Account появится метод check(amount), который возвращает текст ошибки или None, каждый подкласс честно переопределяет его, а process работает с любым счётом одинаково, без isinstance. Вывод должен совпасть с исходным.\n\nВходные данные:\nВ первой строке — целое число m (от 1 до 5), количество счетов.\nДалее m строк: тип (обычный, вклад или кредит), имя счёта (одно слово), баланс (целое число) и только для кредита — лимит (целое неотрицательное число), через пробел.\nДалее строка с целым числом k (от 1 до 10), количество операций снятия.\nДалее k строк: имя счёта и сумма (целое положительное число).\n\nВыходные данные:\nk строк — результат каждой операции в формате исходной программы.",
        "lang": "python",
        "starter": "class Account:\n    def __init__(self, name, balance):\n        self.name = name\n        self.balance = balance\n\n    def withdraw(self, amount):\n        self.balance -= amount\n\n\nclass Deposit(Account):\n    def withdraw(self, amount):\n        raise ValueError(\"со вклада снимать нельзя\")\n\n\nclass Credit(Account):\n    def __init__(self, name, balance, limit):\n        super().__init__(name, balance)\n        self.limit = limit\n\n\ndef process(accounts, operations):\n    for name, amount in operations:\n        acc = accounts[name]\n        if isinstance(acc, Deposit):\n            print(f\"{name}: операция запрещена\")\n        elif isinstance(acc, Credit):\n            if acc.balance - amount < -acc.limit:\n                print(f\"{name}: превышен лимит\")\n            else:\n                acc.withdraw(amount)\n                print(f\"{name}: остаток {acc.balance}\")\n        else:\n            if amount > acc.balance:\n                print(f\"{name}: недостаточно средств\")\n            else:\n                acc.withdraw(amount)\n                print(f\"{name}: остаток {acc.balance}\")\n\n\naccounts = {}\nfor i in range(int(input())):\n    p = input().split()\n    if p[0] == \"вклад\":\n        accounts[p[1]] = Deposit(p[1], int(p[2]))\n    elif p[0] == \"кредит\":\n        accounts[p[1]] = Credit(p[1], int(p[2]), int(p[3]))\n    else:\n        accounts[p[1]] = Account(p[1], int(p[2]))\nops = []\nfor i in range(int(input())):\n    name, amount = input().split()\n    ops.append((name, int(amount)))\nprocess(accounts, ops)\n",
        "solution": "class Account:\n    def __init__(self, name, balance):\n        self.name = name\n        self.balance = balance\n\n    def check(self, amount):\n        if amount > self.balance:\n            return \"недостаточно средств\"\n        return None\n\n    def withdraw(self, amount):\n        error = self.check(amount)\n        if error is None:\n            self.balance -= amount\n        return error\n\n\nclass Deposit(Account):\n    def check(self, amount):\n        return \"операция запрещена\"\n\n\nclass Credit(Account):\n    def __init__(self, name, balance, limit):\n        super().__init__(name, balance)\n        self.limit = limit\n\n    def check(self, amount):\n        if self.balance - amount < -self.limit:\n            return \"превышен лимит\"\n        return None\n\n\ndef process(accounts, operations):\n    for name, amount in operations:\n        error = accounts[name].withdraw(amount)\n        if error is None:\n            print(f\"{name}: остаток {accounts[name].balance}\")\n        else:\n            print(f\"{name}: {error}\")\n\n\nKINDS = {\"обычный\": Account, \"вклад\": Deposit, \"кредит\": Credit}\n\naccounts = {}\nfor _ in range(int(input())):\n    kind, name, *numbers = input().split()\n    accounts[name] = KINDS[kind](name, *[int(x) for x in numbers])\noperations = []\nfor _ in range(int(input())):\n    name, amount = input().split()\n    operations.append((name, int(amount)))\nprocess(accounts, operations)",
        "method": "Подкласс не должен усиливать требования базового класса: если для Account вызов withdraw — нормальная операция, то и для любого наследника он не должен «взрываться». Теперь контракт один для всех: withdraw возвращает None при успехе или текст ошибки, а конкретные правила спрятаны в переопределённом check. Клиентский код process больше не знает о подклассах, и новый вид счёта не потребует его правки. Создание счетов тоже упростилось: словарь KINDS «тип → класс» и распаковка *numbers, потому что у кредита на одно число больше.",
        "tests": [
          {
            "input": "3\nобычный карта 1000\nвклад копилка 5000\nкредит кредитка 0 300\n5\nкарта 400\nкарта 700\nкопилка 10\nкредитка 300\nкредитка 1",
            "expected": "карта: остаток 600\nкарта: недостаточно средств\nкопилка: операция запрещена\nкредитка: остаток -300\nкредитка: превышен лимит"
          },
          {
            "input": "1\nобычный кошелёк 50\n2\nкошелёк 50\nкошелёк 1",
            "expected": "кошелёк: остаток 0\nкошелёк: недостаточно средств"
          },
          {
            "input": "2\nкредит долг 100 0\nвклад вклад1 1\n3\nдолг 100\nдолг 1\nвклад1 1",
            "expected": "долг: остаток 0\nдолг: превышен лимит\nвклад1: операция запрещена"
          }
        ]
      },
      {
        "q": "Спроектируйте устройства офиса по принципу разделения интерфейсов. Вместо одного «толстого» интерфейса со всеми действиями сделайте три маленьких абстрактных класса: Printer (метод print_doc), Scanner (метод scan_doc), Fax (метод fax_doc). Каждое устройство наследует только то, что умеет:\n- printer — класс SimplePrinter, только печать;\n- mfu — класс Mfu, печать и сканирование;\n- office — класс OfficeCenter, печать, сканирование и факс.\nМетоды возвращают строки: печать ДОКУМЕНТ, скан ДОКУМЕНТ, факс ДОКУМЕНТ. Диспетчер по названию действия (print, scan, fax) выбирает нужный интерфейс и через isinstance проверяет, поддерживает ли его устройство.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nДалее n строк: название устройства (printer, mfu или office), действие (print, scan или fax) и имя документа (одно слово) через пробел.\n\nВыходные данные:\nn строк: УСТРОЙСТВО: результат метода, а если устройство не поддерживает действие — УСТРОЙСТВО: не умеет ДЕЙСТВИЕ.",
        "lang": "python",
        "solution": "from abc import ABC, abstractmethod\n\n\nclass Printer(ABC):\n    @abstractmethod\n    def print_doc(self, doc):\n        ...\n\n\nclass Scanner(ABC):\n    @abstractmethod\n    def scan_doc(self, doc):\n        ...\n\n\nclass Fax(ABC):\n    @abstractmethod\n    def fax_doc(self, doc):\n        ...\n\n\nclass SimplePrinter(Printer):\n    def print_doc(self, doc):\n        return f\"печать {doc}\"\n\n\nclass Mfu(Printer, Scanner):\n    def print_doc(self, doc):\n        return f\"печать {doc}\"\n\n    def scan_doc(self, doc):\n        return f\"скан {doc}\"\n\n\nclass OfficeCenter(Mfu, Fax):\n    def fax_doc(self, doc):\n        return f\"факс {doc}\"\n\n\nACTIONS = {\n    \"print\": (Printer, lambda device, doc: device.print_doc(doc)),\n    \"scan\": (Scanner, lambda device, doc: device.scan_doc(doc)),\n    \"fax\": (Fax, lambda device, doc: device.fax_doc(doc)),\n}\nDEVICES = {\"printer\": SimplePrinter(), \"mfu\": Mfu(), \"office\": OfficeCenter()}\n\n\ndef run(device_name, action, doc):\n    device = DEVICES[device_name]\n    interface, call = ACTIONS[action]\n    if not isinstance(device, interface):\n        return f\"{device_name}: не умеет {action}\"\n    return f\"{device_name}: {call(device, doc)}\"\n\n\nn = int(input())\nfor _ in range(n):\n    print(run(*input().split()))",
        "method": "С одним большим интерфейсом SimplePrinter был бы обязан реализовать scan_doc и fax_doc «заглушками», которые бросают исключения, — и клиентам пришлось бы их ловить. Маленькие интерфейсы честно описывают возможности, а устройство собирается из нужных (множественное наследование абстрактных классов, как с миксинами). OfficeCenter наследует Mfu и добавляет Fax. Диспетчер спрашивает не «какой это класс?», а «поддерживает ли объект нужный интерфейс?» — это проверка возможности, а не конкретного типа, и новый аппарат не потребует правки run.",
        "tests": [
          {
            "input": "4\nprinter print отчёт\nprinter scan отчёт\nmfu scan паспорт\noffice fax договор",
            "expected": "printer: печать отчёт\nprinter: не умеет scan\nmfu: скан паспорт\noffice: факс договор"
          },
          {
            "input": "3\nmfu fax счёт\noffice print счёт\nprinter fax счёт",
            "expected": "mfu: не умеет fax\noffice: печать счёт\nprinter: не умеет fax"
          },
          {
            "input": "2\noffice scan фото\nmfu print фото",
            "expected": "office: скан фото\nmfu: печать фото"
          }
        ]
      },
      {
        "q": "Класс OrderService в стартовом коде сам создаёт хранилище (обычный словарь) и сам печатает уведомления через print — его невозможно проверить без вывода на экран и нельзя подключить другое хранилище. Примените инверсию зависимостей: OrderService(repository, notifier) получает зависимости в конструкторе; хранилище MemoryRepository (методы add(customer, price) и total(customer)), уведомитель — любой объект с методом send(text). Сделайте ListNotifier, который копит сообщения в списке messages; в конце программа печатает все накопленные сообщения по порядку и затем итоги. Видимый вывод должен совпасть с исходным.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nДалее n строк: имя покупателя (одно слово), товар (одно слово) и цена (целое число от 1 до 100000) через пробел.\n\nВыходные данные:\nВ формате исходной программы: сначала n строк уведомлений, затем строка Итоги: и по строке на каждого покупателя в порядке первого появления (имя и сумма его заказов).",
        "lang": "python",
        "starter": "class OrderService:\n    def __init__(self):\n        self.storage = {}\n\n    def place(self, customer, item, price):\n        if customer not in self.storage:\n            self.storage[customer] = 0\n        self.storage[customer] += price\n        if price >= 10000:\n            print(f\"[письмо] {customer}: крупный заказ {item} на {price}\")\n        else:\n            print(f\"[письмо] {customer}: заказ {item} принят\")\n\n    def report(self):\n        print(\"Итоги:\")\n        for customer in self.storage:\n            print(f\"{customer} {self.storage[customer]}\")\n\n\nservice = OrderService()\nfor i in range(int(input())):\n    customer, item, price = input().split()\n    service.place(customer, item, int(price))\nservice.report()\n",
        "solution": "BIG_ORDER = 10000\n\n\nclass MemoryRepository:\n    def __init__(self):\n        self._totals = {}\n\n    def add(self, customer, price):\n        self._totals[customer] = self._totals.get(customer, 0) + price\n\n    def customers(self):\n        return list(self._totals)\n\n    def total(self, customer):\n        return self._totals[customer]\n\n\nclass ListNotifier:\n    def __init__(self):\n        self.messages = []\n\n    def send(self, text):\n        self.messages.append(text)\n\n\nclass OrderService:\n    def __init__(self, repository, notifier):\n        self.repository = repository\n        self.notifier = notifier\n\n    def place(self, customer, item, price):\n        self.repository.add(customer, price)\n        if price >= BIG_ORDER:\n            self.notifier.send(f\"[письмо] {customer}: крупный заказ {item} на {price}\")\n        else:\n            self.notifier.send(f\"[письмо] {customer}: заказ {item} принят\")\n\n    def report_lines(self):\n        lines = [\"Итоги:\"]\n        for customer in self.repository.customers():\n            lines.append(f\"{customer} {self.repository.total(customer)}\")\n        return lines\n\n\nrepository = MemoryRepository()\nnotifier = ListNotifier()\nservice = OrderService(repository, notifier)\nfor _ in range(int(input())):\n    customer, item, price = input().split()\n    service.place(customer, item, int(price))\nfor message in notifier.messages:\n    print(message)\nfor line in service.report_lines():\n    print(line)",
        "method": "Бизнес-логика (OrderService) больше не зависит от конкретных деталей — словаря и print, — она зависит от «абстракций»: чего-то с методами add/total/customers и чего-то с методом send. Конкретные объекты создаются в одном месте внизу программы (точка сборки) и передаются внутрь. Подмена ListNotifier — это ровно то, что делают в тестах с Mock: можно проверить, какие письма ушли, ничего не печатая. Поскольку в исходной программе все письма печатались до итогов, печать накопленного списка перед итогами сохраняет видимый вывод.",
        "tests": [
          {
            "input": "3\nаня книга 500\nборя ноутбук 60000\nаня ручка 50",
            "expected": "[письмо] аня: заказ книга принят\n[письмо] боря: крупный заказ ноутбук на 60000\n[письмо] аня: заказ ручка принят\nИтоги:\nаня 550\nборя 60000"
          },
          {
            "input": "1\nвика телефон 10000",
            "expected": "[письмо] вика: крупный заказ телефон на 10000\nИтоги:\nвика 10000"
          },
          {
            "input": "4\nгоша чай 100\nдина кофе 9999\nгоша сахар 10001\nдина торт 1",
            "expected": "[письмо] гоша: заказ чай принят\n[письмо] дина: заказ кофе принят\n[письмо] гоша: крупный заказ сахар на 10001\n[письмо] дина: заказ торт принят\nИтоги:\nгоша 10101\nдина 10000"
          }
        ]
      },
      {
        "q": "Функция sales_report в стартовом коде длинная, использует глобальный счётчик и флаг-параметр detailed, из-за которого делает две разные вещи. Отрефакторьте, сохранив вывод: уберите глобальную переменную, напишите функцию totals_by_category(sales) (словарь категория → сумма в порядке первого появления), отдельные функции short_report(sales, totals) и detailed_report(sales, totals) с одинаковыми параметрами, которые возвращают списки строк, и словарь REPORTS «режим → функция» вместо флага.\n\nВходные данные:\nВ первой строке — режим: кратко или подробно.\nВо второй строке — целое число n (от 1 до 15), количество продаж.\nДалее n строк: категория (одно слово) и сумма продажи (целое число от 1 до 100000) через пробел.\n\nВыходные данные:\nСтроки отчёта в формате исходной программы для выбранного режима.",
        "lang": "python",
        "starter": "processed = 0\n\n\ndef sales_report(lines, detailed):\n    global processed\n    totals = {}\n    for line in lines:\n        cat, amount = line.split()\n        amount = int(amount)\n        processed += 1\n        if cat in totals:\n            totals[cat] = totals[cat] + amount\n        else:\n            totals[cat] = amount\n    if detailed:\n        for line in lines:\n            cat, amount = line.split()\n            print(f\"  {cat}: {amount}\")\n        print(\"По категориям:\")\n        for cat in sorted(totals):\n            share = totals[cat] * 100 / sum(totals.values())\n            print(f\"  {cat}: {totals[cat]} ({share:.1f}%)\")\n        print(f\"Обработано записей: {processed}\")\n    else:\n        best = None\n        for cat in totals:\n            if best is None or totals[cat] > totals[best]:\n                best = cat\n        print(f\"Всего: {sum(totals.values())}\")\n        print(f\"Лидер: {best}\")\n\n\nmode = input()\nlines = []\nfor i in range(int(input())):\n    lines.append(input())\nsales_report(lines, mode == \"подробно\")\n",
        "solution": "def parse_sales(lines):\n    sales = []\n    for line in lines:\n        category, amount = line.split()\n        sales.append((category, int(amount)))\n    return sales\n\n\ndef totals_by_category(sales):\n    totals = {}\n    for category, amount in sales:\n        totals[category] = totals.get(category, 0) + amount\n    return totals\n\n\ndef short_report(sales, totals):\n    leader = max(totals, key=totals.get)\n    return [f\"Всего: {sum(totals.values())}\", f\"Лидер: {leader}\"]\n\n\ndef detailed_report(sales, totals):\n    grand_total = sum(totals.values())\n    lines = [f\"  {category}: {amount}\" for category, amount in sales]\n    lines.append(\"По категориям:\")\n    for category in sorted(totals):\n        share = totals[category] * 100 / grand_total\n        lines.append(f\"  {category}: {totals[category]} ({share:.1f}%)\")\n    lines.append(f\"Обработано записей: {len(sales)}\")\n    return lines\n\n\nREPORTS = {\"кратко\": short_report, \"подробно\": detailed_report}\n\nmode = input()\nraw = []\nfor _ in range(int(input())):\n    raw.append(input())\nsales = parse_sales(raw)\nfor line in REPORTS[mode](sales, totals_by_category(sales)):\n    print(line)",
        "method": "Флаг-параметр — признак того, что внутри живут две функции; разделяем их и выбираем через словарь. Глобальный счётчик processed в исходной программе при единственном вызове равен числу записей, поэтому его заменяет len(sales) — функция больше не зависит от внешнего состояния, и повторный вызов не испортит результат. max(totals, key=totals.get) при равных суммах возвращает первую категорию — так же, как строгое сравнение > в исходном цикле. Обе функции отчёта принимают одинаковые параметры (sales, totals), чтобы их можно было вызывать единообразно из словаря REPORTS. Строку разбираем один раз в parse_sales, а не дважды, как раньше.",
        "tests": [
          {
            "input": "подробно\n4\nкниги 300\nигры 1200\nкниги 500\nмузыка 200",
            "expected": "  книги: 300\n  игры: 1200\n  книги: 500\n  музыка: 200\nПо категориям:\n  игры: 1200 (54.5%)\n  книги: 800 (36.4%)\n  музыка: 200 (9.1%)\nОбработано записей: 4"
          },
          {
            "input": "кратко\n3\nчай 100\nкофе 250\nчай 150",
            "expected": "Всего: 500\nЛидер: чай"
          },
          {
            "input": "кратко\n2\nа 5\nб 4",
            "expected": "Всего: 9\nЛидер: а"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Что означает принцип единственной ответственности (S)?",
        "o": [
          "У класса должен быть ровно один метод",
          "У класса или модуля должна быть одна причина для изменения",
          "В программе должен быть один класс",
          "Каждый класс должен иметь одного наследника"
        ],
        "a": 1,
        "e": "Если в классе смешаны расчёты, форматирование и хранение, его будут менять разные люди по разным причинам, и правки начнут мешать друг другу."
      },
      {
        "q": "Код с цепочкой if/elif по виду доставки переписали на классы и словарь «название → объект». Какой принцип теперь соблюдается?",
        "o": [
          "Открытости/закрытости: новый вид добавляется новым классом без правки существующего кода",
          "Подстановки Лисков",
          "Разделения интерфейсов",
          "Никакой, стало только сложнее"
        ],
        "a": 0,
        "e": "Код открыт для расширения (новый класс) и закрыт для изменения (функцию выбора не трогают)."
      },
      {
        "q": "Подкласс ReadOnlyList переопределяет append так, что тот бросает исключение. Что нарушено?",
        "o": [
          "Принцип единственной ответственности",
          "PEP 8",
          "Принцип инверсии зависимостей",
          "Принцип подстановки Лисков: наследник нельзя подставить туда, где ждут базовый класс"
        ],
        "a": 3,
        "e": "Клиентский код, рассчитанный на базовый список, сломается на наследнике. Наследник не должен усиливать требования и отказываться от обещаний базового класса."
      },
      {
        "q": "Какой признак чаще всего выдаёт нарушение LSP в клиентском коде?",
        "o": [
          "Длинные имена переменных",
          "Проверки isinstance на конкретные подклассы, чтобы обойти их особое поведение",
          "Использование словарей",
          "Наличие docstring"
        ],
        "a": 1,
        "e": "Если клиенту приходится спрашивать «а не Deposit ли это?», подклассы не взаимозаменяемы."
      },
      {
        "q": "Простой принтер вынужден реализовать методы scan и fax заглушками с raise NotImplementedError. Что поможет?",
        "o": [
          "Разделить большой интерфейс на маленькие (Printer, Scanner, Fax) и наследовать только нужные",
          "Удалить принтер",
          "Сделать методы статическими",
          "Добавить ещё один метод в интерфейс"
        ],
        "a": 0,
        "e": "Это принцип разделения интерфейсов: клиенты не должны зависеть от методов, которыми не пользуются."
      },
      {
        "q": "Что означает инверсия зависимостей (D)?",
        "o": [
          "Подклассы вызывают методы родителя в обратном порядке",
          "Модули импортируют друг друга по кругу",
          "Высокоуровневая логика зависит от абстракций, а конкретные реализации передаются ей снаружи (например, через конструктор)",
          "Все зависимости устанавливаются через pip"
        ],
        "a": 2,
        "e": "Сервис получает хранилище и уведомитель снаружи. Поэтому в тесте вместо них можно подставить подделки."
      },
      {
        "q": "Что такое рефакторинг?",
        "o": [
          "Исправление ошибок в коде",
          "Добавление новых функций",
          "Переписывание проекта с нуля",
          "Изменение внутренней структуры кода без изменения его внешнего поведения"
        ],
        "a": 3,
        "e": "Исправление ошибок и новые функции — отдельные задачи. Их не смешивают с рефакторингом в одном шаге."
      },
      {
        "q": "Что нужно сделать перед рефакторингом старого кода без тестов?",
        "o": [
          "Сразу переписать всё набело",
          "Написать характеризующие тесты, которые фиксируют текущее поведение (даже странное)",
          "Удалить старые комментарии",
          "Включить все правила линтера"
        ],
        "a": 1,
        "e": "Только тесты подтверждают, что поведение не изменилось. Характеризующие тесты записывают, что код делает сейчас."
      },
      {
        "q": "Вложенные проверки заменили защитными условиями. Что нужно обязательно сохранить?",
        "o": [
          "Порядок проверок: при нескольких нарушениях сообщение должно остаться тем же",
          "Количество else",
          "Глубину вложенности",
          "Имена переменных"
        ],
        "a": 0,
        "e": "Если поменять проверки местами, для входа с несколькими ошибками изменится результат, а это уже изменение поведения."
      },
      {
        "q": "Почему при рефакторинге не стоит менять price - price * 0.1 на price * 0.9?",
        "o": [
          "price * 0.9 работает медленнее",
          "Так запрещает PEP 8",
          "Для float результаты могут отличаться в последних знаках, и вывод программы изменится",
          "Это одно и то же, менять можно смело"
        ],
        "a": 2,
        "e": "Вещественная арифметика неточна: разные формулы дают разное округление. Рефакторинг должен сохранять поведение точно."
      }
    ]
  }
]);
