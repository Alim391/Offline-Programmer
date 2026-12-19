// Продвинутый Python — блок 18–19: зависимости и документирование; eval, exec, compile.
addLessons("python-pro", [
  {
    "id": "pya-18-5",
    "body": "## Где мы находимся\nВ уроках блока 18 вы разобрали архитектуру приложений, паттерны, принципы SOLID/DRY/KISS/YAGNI, обработку ошибок, логирование и конфигурацию. Остались две темы, без которых проект не живёт дольше пары недель: **зависимости** (какие чужие пакеты нужны программе и каких версий) и **документация** (как другой человек — или вы сами через полгода — поймёт, что делает код и как его запустить).\n\nОбе темы связаны с инструментами командной строки: `pip`, `venv`, `poetry`, `uv`, `sphinx`, `mkdocs`. В браузерной среде этого приложения они не запускаются, поэтому в уроке так:\n\n- теория описывает команды и файлы так, как вы будете пользоваться ими на своём компьютере;\n- автоматически проверяемые задачи моделируют «умную» часть этих инструментов на чистом Python: разбор строк `requirements.txt`, сравнение версий, проверку ограничений, чтение `pyproject.toml` через `tomllib`, генерацию документации из docstring через `inspect`;\n- одна задача без автопроверки — практикум на вашем компьютере.\n\n> Если вы понимаете, как устроены версии и спецификаторы, ошибки вида «ResolutionImpossible» и «No matching distribution found» перестают быть магией.\n\n## Управление зависимостями\n### Что такое зависимость\n**Зависимость** — это сторонний пакет, без которого ваш код не работает: `requests` для HTTP, `pandas` для таблиц, `pytest` для тестов. Пакеты публикуются в каталоге **PyPI** (Python Package Index), и у каждого пакета много **версий**.\n\nЗависимости бывают:\n\n- **прямые** — те, что вы импортируете сами (`requests`);\n- **транзитивные** — зависимости ваших зависимостей (`requests` тянет `urllib3`, `idna`, `certifi`, `charset-normalizer`);\n- **для разработки** — нужны только программисту, а не пользователю (`pytest`, `ruff`, `mypy`, `sphinx`);\n- **необязательные (extras)** — включаются по желанию: `pip install \"httpx[http2]\"`.\n\nГлавная задача управления зависимостями — **воспроизводимость**: программа должна одинаково работать на ноутбуке разработчика, на сервере CI и в продакшене. Для этого нужно (1) изолировать пакеты каждого проекта и (2) записать, какие именно версии использовались.\n\n### pip — установщик пакетов\n`pip` скачивает пакеты с PyPI и устанавливает их в текущее окружение Python. Всегда запускайте его как модуль того интерпретатора, которым пользуетесь, — так вы не перепутаете окружения:\n\n```bash\npython -m pip install requests            # последняя версия\npython -m pip install \"requests==2.32.3\"  # точная версия\npython -m pip install \"requests>=2.31,<3\" # диапазон\npython -m pip install -U requests        # обновить\npython -m pip uninstall requests\npython -m pip list                       # что установлено\npython -m pip show requests              # версия, зависимости, лицензия\npython -m pip freeze > requirements.txt  # «снимок» всех версий\npython -m pip install -r requirements.txt\n```\n\nКавычки вокруг `\"requests>=2.31\"` нужны, потому что командная оболочка воспринимает `>` как перенаправление вывода.\n\nУзнать версию установленного пакета можно и из кода — модулем `importlib.metadata`:\n\n```python\nfrom importlib.metadata import version, PackageNotFoundError\n\ntry:\n    print(version(\"requests\"))   # например, 2.32.3\nexcept PackageNotFoundError:\n    print(\"пакет не установлен\")\n```\n\n### venv — виртуальные окружения\nЕсли ставить всё в «системный» Python, проекты начинают мешать друг другу: одному нужен `Django 4`, другому `Django 5`. **Виртуальное окружение** — это отдельная папка со своей копией `site-packages`, куда pip ставит пакеты только для одного проекта.\n\n```bash\npython -m venv .venv                 # создать окружение в папке .venv\nsource .venv/bin/activate            # включить (Linux/macOS)\n.venv\\Scripts\\activate               # включить (Windows)\npython -m pip install -r requirements.txt\ndeactivate                           # выключить\n```\n\nПосле активации команды `python` и `pip` указывают внутрь `.venv`. Из программы можно проверить, запущена ли она в виртуальном окружении: у venv `sys.prefix` (папка окружения) отличается от `sys.base_prefix` (папка исходной установки Python).\n\n```python\nimport sys\n\nin_venv = sys.prefix != sys.base_prefix\nprint(\"виртуальное окружение\" if in_venv else \"системный Python\")\n```\n\nПравила хорошего тона:\n\n- одно окружение на один проект, папка обычно называется `.venv` и лежит в корне проекта;\n- папку окружения **не кладут в git** (добавьте `.venv/` в `.gitignore`) — она большая и зависит от компьютера; в репозиторий кладут только список зависимостей;\n- окружение не переносят копированием — его пересоздают командой из списка зависимостей.\n\n### requirements.txt и спецификаторы версий\n`requirements.txt` — самый старый и простой формат списка зависимостей: одна зависимость на строку.\n\n```text\n# основные зависимости\nrequests>=2.31,<3\nDjango~=5.0.4\npython-dateutil==2.9.0.post0\nhttpx[http2]>=0.27          # с extras\npywin32>=306; sys_platform == \"win32\"   # маркер окружения\n-r requirements-base.txt    # подключить другой файл\n```\n\nКаждая строка устроена по стандарту **PEP 508**: имя пакета, необязательные extras в квадратных скобках, список **спецификаторов** через запятую и необязательный **маркер** после `;`. Все спецификаторы должны выполняться одновременно (логическое «и»):\n\n- `==1.4.2` — ровно эта версия; `==1.4.*` — любая 1.4.x;\n- `!=1.5.0` — любая, кроме этой;\n- `>=`, `<=`, `>`, `<` — сравнения;\n- `~=1.4.2` — «совместимый выпуск»: `>=1.4.2` и `==1.4.*`, то есть то же, что `>=1.4.2,<1.5`; а `~=1.4` означает `>=1.4,<2`.\n\nИмена пакетов нечувствительны к регистру, а символы `-`, `_` и `.` считаются одинаковыми: `Python_Dateutil` и `python-dateutil` — один пакет. Это называется **нормализацией имени** (PEP 503): всё приводят к нижнему регистру и заменяют группы `-_.` на один `-`.\n\n```python\nimport re\n\ndef normalize(name):\n    return re.sub(r\"[-_.]+\", \"-\", name).lower()\n\nprint(normalize(\"Python_Dateutil\"))   # python-dateutil\nprint(normalize(\"zope.interface\"))    # zope-interface\n```\n\n### Два вида списков: ограничения и «замок»\nВажно различать два разных файла:\n\n- **абстрактные зависимости** — что нужно проекту и какие версии допустимы: `requests>=2.31,<3`. Их пишет человек;\n- **lock-файл (замок)** — точные версии **всех** пакетов, включая транзитивные, которые реально установлены и протестированы: `requests==2.32.3`, `urllib3==2.2.2`… Его генерирует инструмент (`pip freeze`, `pip-compile`, `poetry lock`, `uv lock`).\n\nДля **приложения** (сайт, бот, сервис) фиксируют всё в lock-файле — сборка должна быть повторяемой. Для **библиотеки**, которую будут ставить другие, наоборот, пишут широкие диапазоны: если ваша библиотека потребует `requests==2.32.3`, она станет несовместима с любым проектом, где нужна другая версия.\n\n> pip freeze выводит строки вида `имя==версия` для всего окружения, включая транзитивные пакеты. Сравнив два таких снимка, легко увидеть, что добавилось, удалилось и обновилось.\n\n### Семантическое версионирование\nЧтобы по номеру версии понимать, безопасно ли обновляться, большинство библиотек следуют **семантическому версионированию (SemVer)**: версия имеет вид `MAJOR.MINOR.PATCH`, например `2.31.0`.\n\n- **PATCH** (2.31.0 → 2.31.1) — исправления ошибок, без изменения интерфейса;\n- **MINOR** (2.31.1 → 2.32.0) — новые возможности, старый код продолжает работать; PATCH сбрасывается в 0;\n- **MAJOR** (2.32.0 → 3.0.0) — несовместимые изменения: что-то удалили или переименовали; MINOR и PATCH сбрасываются.\n\nОтсюда типичное ограничение «не выше следующей мажорной версии»: `>=2.31,<3`. Версии `0.x.y` по соглашению считаются нестабильными — там ломать совместимость может даже MINOR.\n\nPython-пакеты формально описывают версии стандартом **PEP 440**, он шире SemVer: бывают пред-релизы `1.0a1` (альфа), `1.0b2` (бета), `1.0rc1` (кандидат), пост-релизы `1.0.post1` и dev-версии `1.0.dev3`. Порядок такой: `1.0.dev3 < 1.0a1 < 1.0b2 < 1.0rc1 < 1.0 < 1.0.post1`. Pip по умолчанию не ставит пред-релизы, если его об этом не попросить (`--pre`).\n\n### Как правильно сравнивать версии\nГлавная ловушка: версии **нельзя** сравнивать как строки.\n\n```python\nprint(\"1.10.0\" > \"1.9.0\")   # False — строки сравниваются посимвольно: '1' < '9'\n```\n\nПравильно — разбить на числа и сравнивать кортежи (кортежи сравниваются поэлементно слева направо):\n\n```python\ndef parse(v):\n    parts = []\n    for p in v.split(\".\"):\n        parts.append(int(p))\n    while len(parts) > 1 and parts[-1] == 0:   # 1.2 и 1.2.0 — одна версия\n        parts.pop()\n    return tuple(parts)\n\nprint(parse(\"1.10.0\") > parse(\"1.9.0\"))   # True\nprint(parse(\"1.2\") == parse(\"1.2.0\"))     # True\nprint(max([\"0.9\", \"0.10.1\", \"0.10\"], key=parse))  # 0.10.1\n```\n\nУдаление хвостовых нулей важно: по PEP 440 `1.2` и `1.2.0` равны, а кортежи `(1, 2)` и `(1, 2, 0)` — нет. В реальных проектах для этого используют пакет `packaging` (`from packaging.version import Version`), который понимает весь PEP 440, включая `rc` и `post`; в задачах урока мы напишем упрощённый вариант сами.\n\n### Проверка спецификаторов и разрешение зависимостей\nКогда вы пишете `pip install a b`, pip собирает ограничения на каждый пакет от всех, кто его требует, и ищет версию, которая удовлетворяет **всем сразу**. Обычно выбирается **самая новая** подходящая. Если пакет `a` требует `urllib3<2`, а пакет `b` — `urllib3>=2`, подходящей версии нет, и pip сообщает о конфликте (`ResolutionImpossible`). Этот поиск называется **разрешением зависимостей** (resolving).\n\nУпрощённая проверка одного спецификатора:\n\n```python\ndef satisfies(version, spec):   # parse — из примера выше\n    for op in (\"~=\", \"==\", \"!=\", \">=\", \"<=\", \">\", \"<\"):\n        if spec.startswith(op):\n            target = parse(spec[len(op):])\n            break\n    v = parse(version)\n    if op == \"==\": return v == target\n    if op == \"!=\": return v != target\n    if op == \">=\": return v >= target\n    if op == \"<=\": return v <= target\n    if op == \">\":  return v > target\n    if op == \"<\":  return v < target\n    # ~=X.Y.Z: не меньше X.Y.Z и те же первые числа X.Y\n    prefix = spec[2:].split(\".\")[:-1]\n    head = version.split(\".\")\n    while len(head) < len(prefix):\n        head.append(\"0\")\n    for a, b in zip(prefix, head):\n        if int(a) != int(b):\n            return False\n    return v >= target\n\nprint(satisfies(\"1.4.7\", \"~=1.4.2\"))   # True\nprint(satisfies(\"1.5.0\", \"~=1.4.2\"))   # False\n```\n\nПорядок операторов в кортеже важен: `\">=\"` надо проверять раньше `\">\"`, иначе строка `>=1.0` распознается как `>` и версия `=1.0`.\n\n### pyproject.toml — современное описание проекта\nСегодня проект описывают одним файлом **`pyproject.toml`** (стандарты PEP 518, 621). Он в формате TOML, который вы читали модулем `tomllib`:\n\n```toml\n[build-system]\nrequires = [\"hatchling\"]\nbuild-backend = \"hatchling.build\"\n\n[project]\nname = \"weather-bot\"\nversion = \"1.3.0\"\ndescription = \"Телеграм-бот с прогнозом погоды\"\nreadme = \"README.md\"\nrequires-python = \">=3.11\"\ndependencies = [\n    \"httpx>=0.27,<1\",\n    \"pydantic~=2.7\",\n]\n\n[project.optional-dependencies]\ndev = [\"pytest>=8\", \"ruff\"]\ndocs = [\"mkdocs-material\"]\n\n[project.scripts]\nweather-bot = \"weather_bot.cli:main\"\n\n[tool.ruff]\nline-length = 100\n```\n\n- `[build-system]` — чем собирать пакет (setuptools, hatchling, poetry-core, flit…);\n- `[project]` — метаданные: имя, версия, описание, минимальная версия Python, **зависимости** в формате PEP 508;\n- `[project.optional-dependencies]` — группы extras: `pip install -e \".[dev]\"` поставит проект вместе с инструментами разработчика;\n- `[project.scripts]` — консольные команды, которые появятся после установки;\n- `[tool.*]` — настройки инструментов (ruff, mypy, pytest, poetry, uv) — так они не разбросаны по десятку файлов.\n\nПрочитать такой файл из Python — дело трёх строк:\n\n```python\nimport tomllib\n\nwith open(\"pyproject.toml\", \"rb\") as f:   # tomllib читает файл в двоичном режиме\n    data = tomllib.load(f)\n\nproject = data[\"project\"]\nprint(project[\"name\"], project[\"version\"])      # weather-bot 1.3.0\nprint(project[\"dependencies\"])                  # ['httpx>=0.27,<1', 'pydantic~=2.7']\nprint(sorted(project.get(\"optional-dependencies\", {})))   # ['dev', 'docs']\n```\n\nКоманда `pip install -e .` ставит ваш проект в **режиме редактирования**: Python видит пакет, но код берётся прямо из папки проекта, и правки сразу видны без переустановки.\n\n### poetry и uv\nПоверх pip и venv существуют инструменты «всё в одном»: они создают окружение, ведут список зависимостей в `pyproject.toml`, пишут lock-файл и собирают пакет.\n\n**Poetry**:\n\n```bash\npoetry new weather-bot      # заготовка проекта\npoetry add httpx            # добавить зависимость (+ обновить poetry.lock)\npoetry add --group dev pytest\npoetry install              # поставить всё по poetry.lock\npoetry run pytest           # запустить команду внутри окружения\npoetry lock                 # пересчитать замок\npoetry build                # собрать wheel и sdist\n```\n\n**uv** — очень быстрый менеджер (написан на Rust), умеет заменять pip, venv, pip-tools и pyenv:\n\n```bash\nuv init weather-bot         # новый проект с pyproject.toml\nuv add httpx                # добавить зависимость, обновить uv.lock\nuv add --dev pytest\nuv sync                     # привести .venv в точное соответствие с uv.lock\nuv run python main.py       # запуск в окружении проекта\nuv pip install requests     # совместимый с pip интерфейс\nuv python install 3.12      # скачать нужную версию Python\n```\n\nЕсть и промежуточный вариант — **pip-tools**: вы пишете `requirements.in` с ограничениями, а `pip-compile` превращает его в `requirements.txt` с точными версиями всех пакетов; `pip-sync` приводит окружение в соответствие.\n\nКакой бы инструмент ни выбрала команда, принцип одинаков: **человек пишет ограничения, машина пишет замок, оба файла лежат в git, окружение пересоздаётся из замка**.\n\n### Типичные ошибки с зависимостями\n- Ставить пакеты без виртуального окружения — проекты ломают друг друга.\n- Запускать `pip` от одного Python, а программу — другим: пакет «установлен», но `ModuleNotFoundError`. Лечится привычкой писать `python -m pip`.\n- Хранить в репозитории папку `.venv` — вместо файла со списком.\n- Не фиксировать версии в приложении: через месяц выходит новая мажорная версия, и сборка ломается «сама по себе».\n- Фиксировать точные версии в библиотеке — пользователи получают конфликты.\n- Сравнивать версии как строки.\n- Забыть добавить зависимость в `pyproject.toml`: у вас работает (пакет случайно установлен), у коллеги — нет.\n\n## Документирование проектов\n### Уровни документации\nДокументация бывает разной, и у каждого вида свой читатель:\n\n- **комментарии** — для того, кто читает этот кусок кода: объясняют *почему*, а не *что*;\n- **docstring** — описание модуля, класса или функции для того, кто ими *пользуется*; доступно из программы через `help()` и `__doc__`;\n- **README** — первая страница проекта: что это, как установить, как запустить;\n- **полная документация** (сайт) — руководства, примеры, справочник API; её собирают Sphinx или MkDocs, часто вставляя docstring автоматически;\n- **CHANGELOG** — история изменений по версиям, особенно важна при SemVer: из неё видно, что сломалось в MAJOR.\n\n### Docstring и PEP 257\nDocstring — строковый литерал, стоящий **первой инструкцией** модуля, класса или функции. Python сохраняет его в атрибут `__doc__`. Соглашения PEP 257:\n\n- всегда тройные двойные кавычки `\"\"\"...\"\"\"`;\n- первая строка — краткое описание в одну фразу, заканчивается точкой; пишут повелительно: «Вернуть сумму…», «Загрузить файл…»;\n- если нужно больше — пустая строка, затем подробности;\n- закрывающие кавычки многострочного docstring — на отдельной строке.\n\n```python\ndef area(width, height):\n    \"\"\"Вернуть площадь прямоугольника.\n\n    Ширина и высота должны быть неотрицательными.\n    \"\"\"\n    return width * height\n\nprint(area.__doc__.splitlines()[0])   # Вернуть площадь прямоугольника.\n```\n\nСтрока `__doc__` хранит отступы так, как они были в исходнике. Чтобы их убрать, используют `inspect.getdoc(obj)` (или `inspect.cleandoc(text)`): функция удаляет общий отступ и пустые строки по краям. Если у метода нет своего docstring, `getdoc` найдёт его у родительского класса.\n\n```python\nimport inspect\n\nprint(inspect.getdoc(area))\n# Вернуть площадь прямоугольника.\n#\n# Ширина и высота должны быть неотрицательными.\n```\n\n### Стили docstring: Google, NumPy, reStructuredText\nЧтобы описать параметры, результат и исключения единообразно (и чтобы инструменты могли это разобрать), используют один из трёх распространённых стилей.\n\n**Google style** — компактный и хорошо читаемый:\n\n```python\ndef transfer(amount, account, *, fee=0):\n    \"\"\"Перевести деньги на счёт.\n\n    Args:\n        amount: Сумма перевода в копейках.\n        account: Номер счёта получателя.\n        fee: Комиссия в копейках.\n\n    Returns:\n        Номер созданной операции.\n\n    Raises:\n        ValueError: Если сумма не положительная.\n    \"\"\"\n```\n\n**NumPy style** — секции с подчёркиванием, популярен в научных библиотеках:\n\n```python\ndef mean(values):\n    \"\"\"Вычислить среднее арифметическое.\n\n    Parameters\n    ----------\n    values : list of float\n        Непустой список чисел.\n\n    Returns\n    -------\n    float\n        Среднее значение.\n    \"\"\"\n```\n\n**reStructuredText (Sphinx) style** — поля с двоеточиями, родной формат Sphinx:\n\n```python\ndef connect(host, port=5432):\n    \"\"\"Подключиться к базе данных.\n\n    :param host: Адрес сервера.\n    :param port: Порт сервера.\n    :returns: Объект соединения.\n    :raises ConnectionError: Если сервер недоступен.\n    \"\"\"\n```\n\nКакой выбрать — неважно; важно, чтобы **весь проект** писал в одном стиле. Линтеры (например, `ruff` с правилами `D`/pydocstyle) проверяют соблюдение. Если в коде есть аннотации типов, типы в docstring не дублируют — инструменты возьмут их из сигнатуры.\n\nВ docstring удобно класть примеры в формате интерактивной сессии `>>>` — их проверит модуль `doctest` (вы изучали его в блоке 16), и документация никогда не устареет незаметно.\n\n### Генерация документации из кода: inspect\nВсе генераторы документации работают по одной схеме: импортируют модуль, обходят его объекты и читают `__doc__` и сигнатуры. Модуль `inspect` даёт для этого всё необходимое:\n\n```python\nimport inspect\n\ndef greet(name, greeting=\"Привет\", *, loud=False):\n    \"\"\"Поздороваться с человеком.\n\n    Args:\n        name: Имя.\n    \"\"\"\n    text = f\"{greeting}, {name}!\"\n    return text.upper() if loud else text\n\nsig = inspect.signature(greet)\nprint(f\"{greet.__name__}{sig}\")\n# greet(name, greeting='Привет', *, loud=False)\nfor p in sig.parameters.values():\n    print(p.name, p.kind.name, p.default is inspect.Parameter.empty)\n# name POSITIONAL_OR_KEYWORD True\n# greeting POSITIONAL_OR_KEYWORD False\n# loud KEYWORD_ONLY False\n\nsummary = (inspect.getdoc(greet) or \"\").splitlines()[0]\nprint(summary)   # Поздороваться с человеком.\n```\n\nНебольшой генератор справочника в формате Markdown:\n\n```python\ndef document(namespace):\n    lines = []\n    for name in sorted(namespace):\n        obj = namespace[name]\n        if inspect.isfunction(obj) and not name.startswith(\"_\"):\n            doc = inspect.getdoc(obj) or \"Нет описания.\"\n            lines.append(f\"### {name}{inspect.signature(obj)}\")\n            lines.append(doc.splitlines()[0])\n    return \"\\n\".join(lines)\n```\n\nИменно так устроены `pydoc` (встроенный: `python -m pydoc имя_модуля` печатает справку, `python -m pydoc -b` открывает её в браузере), расширение `sphinx.ext.autodoc` и плагин `mkdocstrings`.\n\n### README\nREADME — «лицо» проекта: его первым видят на GitHub и на странице пакета в PyPI. Обычно его пишут в Markdown (`README.md`). Хороший README отвечает на вопросы в таком порядке:\n\n- **название и одна фраза** — что это и зачем;\n- **возможности** — коротким списком;\n- **установка** — точные команды (`pip install ...` или `uv sync`);\n- **быстрый старт** — минимальный работающий пример, который можно скопировать;\n- **конфигурация** — переменные окружения, файлы настроек;\n- **разработка** — как поставить dev-зависимости, запустить тесты и линтер;\n- **лицензия** и ссылки на полную документацию и CHANGELOG.\n\n> Проверка README: новый человек на чистом компьютере должен запустить проект, ни разу не спросив вас. Если не получается — README неполон.\n\n### Sphinx\n**Sphinx** — классический генератор документации Python (на нём сделана документация самого Python). Исходники пишутся в reStructuredText (или в Markdown через расширение MyST), результат — HTML-сайт, PDF, ePub.\n\n```bash\npip install sphinx\nsphinx-quickstart docs         # создаёт docs/conf.py и docs/index.rst\nsphinx-build -b html docs docs/_build/html\n```\n\nВ `conf.py` подключают расширения:\n\n```python\nextensions = [\n    \"sphinx.ext.autodoc\",    # вставлять docstring из кода\n    \"sphinx.ext.napoleon\",   # понимать Google и NumPy стили\n    \"sphinx.ext.doctest\",    # проверять примеры из документации\n]\n```\n\nА в `.rst`-файле одна директива вставляет справочник целого модуля:\n\n```text\n.. automodule:: weather_bot.forecast\n   :members:\n```\n\n### MkDocs\n**MkDocs** — более простой генератор: страницы пишутся в Markdown, настройки — в одном файле `mkdocs.yml`. Очень популярна тема **Material for MkDocs**, а справочник API из docstring добавляет плагин **mkdocstrings**.\n\n```bash\npip install mkdocs-material \"mkdocstrings[python]\"\nmkdocs new .          # создаёт mkdocs.yml и docs/index.md\nmkdocs serve          # локальный сервер с автообновлением\nmkdocs build          # статический сайт в папку site/\n```\n\n```text\n# mkdocs.yml\nsite_name: Weather Bot\ntheme:\n  name: material\nplugins:\n  - search\n  - mkdocstrings\nnav:\n  - Главная: index.md\n  - Справочник API: api.md\n```\n\nВ `docs/api.md` достаточно строки `::: weather_bot.forecast` — плагин сам вставит описание всех функций и классов модуля. Готовый сайт публикуют, например, на GitHub Pages или Read the Docs, и пересобирают в CI при каждом изменении.\n\n### Типичные ошибки документации\n- Docstring повторяет код («Увеличивает i на 1») вместо описания смысла и контракта.\n- Документация устарела: параметр переименовали, а docstring — нет. Помогают doctest, линтеры и генерация справочника из кода.\n- Разные стили docstring в одном проекте.\n- README без команды установки или с примером, который не запускается.\n- Комментарии там, где лучше переименовать переменную.\n\n## Итоги\n- Изолируйте проекты виртуальными окружениями (`python -m venv .venv`), ставьте пакеты через `python -m pip`.\n- `requirements.txt` и `[project].dependencies` в `pyproject.toml` используют спецификаторы PEP 508: `==`, `!=`, `>=`, `<`, `~=`; имена пакетов нормализуются.\n- Различайте ограничения (пишет человек) и lock-файл с точными версиями (пишет инструмент: `pip freeze`, `pip-compile`, `poetry lock`, `uv lock`).\n- SemVer: MAJOR — ломает совместимость, MINOR — добавляет, PATCH — исправляет. Версии сравнивают как кортежи чисел, а не как строки.\n- `pyproject.toml` — единое описание проекта; читается модулем `tomllib`.\n- Docstring по PEP 257 в одном стиле (Google, NumPy или reST); `inspect.getdoc` и `inspect.signature` позволяют генерировать справочник из кода.\n- README — точка входа в проект; Sphinx и MkDocs собирают сайт документации, вставляя docstring автоматически.",
    "tasks": [
      {
        "q": "Реализуйте повышение версии по правилам семантического версионирования. Дана версия MAJOR.MINOR.PATCH и вид изменения: при «major» увеличьте MAJOR и обнулите MINOR и PATCH, при «minor» увеличьте MINOR и обнулите PATCH, при «patch» увеличьте только PATCH.\n\nВходные данные:\nДве строки:\n1) версия из трёх целых неотрицательных чисел через точку (каждое от 0 до 1000);\n2) одно из слов: major, minor, patch.\n\nВыходные данные:\nОдна строка — новая версия в том же формате.",
        "lang": "python",
        "solution": "version = input().strip()\nkind = input().strip()\nmajor, minor, patch = map(int, version.split(\".\"))\nif kind == \"major\":\n    major, minor, patch = major + 1, 0, 0\nelif kind == \"minor\":\n    minor, patch = minor + 1, 0\nelse:\n    patch += 1\nprint(f\"{major}.{minor}.{patch}\")",
        "method": "Разбиваем строку по точке и превращаем части в числа через map(int, ...). Главное правило SemVer: при повышении старшего числа все младшие сбрасываются в ноль — после MAJOR обнуляются MINOR и PATCH, после MINOR — только PATCH.",
        "tests": [
          {
            "input": "2.31.7\nminor",
            "expected": "2.32.0"
          },
          {
            "input": "0.9.12\nmajor",
            "expected": "1.0.0"
          },
          {
            "input": "1.4.9\npatch",
            "expected": "1.4.10"
          }
        ]
      },
      {
        "q": "Сравните две версии пакета правильно — как последовательности чисел, а не как строки. Версии могут иметь разное количество частей; недостающие части считаются нулями, поэтому 1.2 и 1.2.0 равны.\n\nВходные данные:\nДве строки — версии: от 1 до 4 целых неотрицательных чисел через точку.\n\nВыходные данные:\nОдна строка: первая версия, знак и вторая версия через пробел. Знак — «<», если первая версия меньше второй, «>», если больше, «==», если они равны. Версии печатайте так, как они даны.",
        "lang": "python",
        "solution": "def parse(v):\n    parts = list(map(int, v.split(\".\")))\n    while len(parts) > 1 and parts[-1] == 0:\n        parts.pop()\n    return tuple(parts)\n\na = input().strip()\nb = input().strip()\npa, pb = parse(a), parse(b)\nif pa < pb:\n    sign = \"<\"\nelif pa > pb:\n    sign = \">\"\nelse:\n    sign = \"==\"\nprint(a, sign, b)",
        "method": "Строки сравниваются посимвольно, поэтому «1.10» < «1.9» как строки. Превращаем версию в кортеж чисел — кортежи сравниваются поэлементно слева направо. Хвостовые нули отрезаем, чтобы (1, 2) и (1, 2, 0) стали одинаковыми.",
        "tests": [
          {
            "input": "1.10.0\n1.9.3",
            "expected": "1.10.0 > 1.9.3"
          },
          {
            "input": "1.2\n1.2.0",
            "expected": "1.2 == 1.2.0"
          },
          {
            "input": "0.9.9\n1.0",
            "expected": "0.9.9 < 1.0"
          }
        ]
      },
      {
        "q": "Разберите содержимое файла requirements.txt. Пропускайте пустые строки и комментарии (строка, начинающаяся с #; текст после # в конце строки тоже комментарий). Для каждой зависимости выведите нормализованное имя пакета (нижний регистр, любые группы символов «-», «_», «.» заменяются одним «-») и её спецификаторы без пробелов. Маркер окружения (часть после «;») и extras в квадратных скобках отбросьте.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20) — количество строк файла. Далее n строк файла. Имя пакета состоит из латинских букв, цифр и символов «-», «_», «.»; после него могут идти [extras], затем спецификаторы (==, !=, >=, <=, >, <, ~= с версиями, через запятую, возможно с пробелами).\n\nВыходные данные:\nДля каждой зависимости, отсортированных по нормализованному имени, одна строка: «имя спецификаторы» или «имя *», если спецификаторов нет.",
        "lang": "python",
        "solution": "import re\n\nn = int(input())\nresult = []\nfor _ in range(n):\n    line = input().split(\"#\")[0].split(\";\")[0].strip()\n    if not line:\n        continue\n    m = re.match(r\"([A-Za-z0-9._-]+)\\s*(\\[[^\\]]*\\])?\\s*(.*)\", line)\n    name = re.sub(r\"[-_.]+\", \"-\", m.group(1)).lower()\n    spec = m.group(3).replace(\" \", \"\")\n    result.append((name, spec or \"*\"))\nfor name, spec in sorted(result):\n    print(name, spec)",
        "method": "Сначала отрезаем комментарий (split по #) и маркер (split по ;). Регулярное выражение делит строку на три части: имя, необязательные [extras] и всё остальное — спецификаторы. Имя нормализуем по PEP 503: re.sub заменяет группы -_. на один дефис, lower() приводит к нижнему регистру. У спецификаторов убираем пробелы.",
        "tests": [
          {
            "input": "4\n# web\nrequests>=2.31, <3\n\nDjango~=5.0.4",
            "expected": "django ~=5.0.4\nrequests >=2.31,<3"
          },
          {
            "input": "5\nPython_Dateutil==2.9.0  # даты\nhttpx[http2] >= 0.27\nzope.interface\npywin32>=306; sys_platform == \"win32\"\nrich",
            "expected": "httpx >=0.27\npython-dateutil ==2.9.0\npywin32 >=306\nrich *\nzope-interface *"
          },
          {
            "input": "3\nNumPy>=1.26,!=1.26.1\npandas\n  # конец",
            "expected": "numpy >=1.26,!=1.26.1\npandas *"
          }
        ]
      },
      {
        "q": "Сравните два снимка окружения, сделанных командой pip freeze до и после обновления, и составьте отчёт: какие пакеты добавлены, удалены, а у каких изменилась версия.\n\nВходные данные:\nПервая строка — целое число n (от 0 до 20), затем n строк «имя==версия» — первый снимок. Затем строка с целым числом m (от 0 до 20) и m строк второго снимка. Имена в одном снимке не повторяются; имена сравнивайте без учёта регистра (выводите в нижнем регистре).\n\nВыходные данные:\nСтроки отчёта, отсортированные по имени пакета:\n«+ имя версия» — пакет появился;\n«- имя версия» — пакет исчез (версия из первого снимка);\n«~ имя старая -> новая» — версия изменилась.\nПакеты без изменений не выводите. Если изменений нет вовсе, выведите «Без изменений».",
        "lang": "python",
        "solution": "def read_snapshot():\n    n = int(input())\n    snap = {}\n    for _ in range(n):\n        name, version = input().strip().split(\"==\")\n        snap[name.lower()] = version\n    return snap\n\nold = read_snapshot()\nnew = read_snapshot()\nlines = []\nfor name in sorted(set(old) | set(new)):\n    if name not in old:\n        lines.append(f\"+ {name} {new[name]}\")\n    elif name not in new:\n        lines.append(f\"- {name} {old[name]}\")\n    elif old[name] != new[name]:\n        lines.append(f\"~ {name} {old[name]} -> {new[name]}\")\nprint(\"\\n\".join(lines) if lines else \"Без изменений\")",
        "method": "Каждый снимок превращаем в словарь «имя → версия». Объединение множеств ключей даёт все имена, их сортируем. Дальше три случая: имени нет в старом — добавлен, нет в новом — удалён, есть в обоих, но версии разные — обновлён.",
        "tests": [
          {
            "input": "3\nrequests==2.31.0\nurllib3==2.0.7\nidna==3.6\n4\nrequests==2.32.3\nurllib3==2.0.7\nidna==3.7\ncertifi==2024.7.4",
            "expected": "+ certifi 2024.7.4\n~ idna 3.6 -> 3.7\n~ requests 2.31.0 -> 2.32.3"
          },
          {
            "input": "2\nRich==13.7.1\nclick==8.1.7\n1\nclick==8.1.7",
            "expected": "- rich 13.7.1"
          },
          {
            "input": "1\nsix==1.16.0\n1\nSix==1.16.0",
            "expected": "Без изменений"
          }
        ]
      },
      {
        "q": "Проверьте, удовлетворяют ли версии пакета набору спецификаторов из requirements.txt. Все спецификаторы должны выполняться одновременно. Поддерживаются операторы ==, !=, >=, <=, >, < и ~=. Версии сравниваются как числа, недостающие части считаются нулями (1.2 == 1.2.0). Спецификатор ~=X.Y (или ~=X.Y.Z) означает: версия не меньше указанной и все её части, кроме последней, совпадают с версией в спецификаторе (~=1.4.2 — это >=1.4.2 и 1.4.*; ~=2.1 — это >=2.1 и 2.*).\n\nВходные данные:\nПервая строка — спецификаторы через запятую без пробелов (от 1 до 5 штук; у ~= в версии не меньше двух частей).\nВторая строка — версии для проверки через пробел (от 1 до 10), каждая из 1–4 целых чисел через точку.\n\nВыходные данные:\nДля каждой версии в исходном порядке строка «версия: Да» или «версия: Нет».",
        "lang": "python",
        "solution": "def nums(v):\n    return list(map(int, v.split(\".\")))\n\ndef key(v):\n    p = nums(v)\n    while len(p) > 1 and p[-1] == 0:\n        p.pop()\n    return tuple(p)\n\ndef check(version, spec):\n    for op in (\"~=\", \"==\", \"!=\", \">=\", \"<=\", \">\", \"<\"):\n        if spec.startswith(op):\n            break\n    target = spec[len(op):]\n    v, t = key(version), key(target)\n    if op == \"==\":\n        return v == t\n    if op == \"!=\":\n        return v != t\n    if op == \">=\":\n        return v >= t\n    if op == \"<=\":\n        return v <= t\n    if op == \">\":\n        return v > t\n    if op == \"<\":\n        return v < t\n    prefix = nums(target)[:-1]\n    head = nums(version)\n    while len(head) < len(prefix):\n        head.append(0)\n    return v >= t and head[:len(prefix)] == prefix\n\nspecs = input().strip().split(\",\")\nfor version in input().split():\n    ok = all(check(version, s) for s in specs)\n    print(f\"{version}: {'Да' if ok else 'Нет'}\")",
        "method": "Оператор отделяем от версии, проверяя префиксы в правильном порядке: двухсимвольные (>=, <=, ~=…) раньше односимвольных, иначе «>=1.0» распознается как «>» и «=1.0». Для сравнений используем кортежи без хвостовых нулей. Для ~= дополнительно сравниваем первые части версии (дополненной нулями) с префиксом спецификатора. all() проверяет, что выполнены все условия.",
        "tests": [
          {
            "input": ">=2.31,<3,!=2.32.0\n2.30.9 2.31 2.32.0 2.32.3 3.0",
            "expected": "2.30.9: Нет\n2.31: Да\n2.32.0: Нет\n2.32.3: Да\n3.0: Нет"
          },
          {
            "input": "~=1.4.2\n1.4.2 1.4.10 1.5.0 1.4 1.4.1",
            "expected": "1.4.2: Да\n1.4.10: Да\n1.5.0: Нет\n1.4: Нет\n1.4.1: Нет"
          },
          {
            "input": "~=2.1,!=2.3\n2.0 2.1 2.3.0 2.9.4 3.0.0",
            "expected": "2.0: Нет\n2.1: Да\n2.3.0: Нет\n2.9.4: Да\n3.0.0: Нет"
          }
        ]
      },
      {
        "q": "Найдите версию, которую выбрал бы установщик: несколько пакетов предъявляют требования к одной зависимости, и нужно выбрать самую новую из доступных версий, удовлетворяющую всем требованиям сразу. Если такой нет — сообщите о конфликте. Спецификаторы: ==, !=, >=, <=, >, < (без ~=); версии сравниваются как числа, недостающие части — нули.\n\nВходные данные:\nПервая строка — доступные версии зависимости через пробел (от 1 до 15).\nВторая строка — целое число k (от 1 до 5) — сколько пакетов предъявляют требования.\nДалее k строк вида «пакет: спецификаторы», спецификаторы через запятую без пробелов.\n\nВыходные данные:\nЕсли подходящая версия есть — одна строка «Выбрана версия X». Иначе — строка «Конфликт:» и затем строки с требованиями всех пакетов в исходном порядке в виде «пакет требует спецификаторы».",
        "lang": "python",
        "solution": "def key(v):\n    p = list(map(int, v.split(\".\")))\n    while len(p) > 1 and p[-1] == 0:\n        p.pop()\n    return tuple(p)\n\ndef check(version, spec):\n    for op in (\"==\", \"!=\", \">=\", \"<=\", \">\", \"<\"):\n        if spec.startswith(op):\n            break\n    v, t = key(version), key(spec[len(op):])\n    return {\"==\": v == t, \"!=\": v != t, \">=\": v >= t,\n            \"<=\": v <= t, \">\": v > t, \"<\": v < t}[op]\n\navailable = input().split()\nk = int(input())\nreqs = []\nfor _ in range(k):\n    pkg, specs = input().split(\":\")\n    reqs.append((pkg.strip(), specs.strip()))\nbest = None\nfor version in sorted(available, key=key, reverse=True):\n    ok = True\n    for pkg, specs in reqs:\n        for s in specs.split(\",\"):\n            if not check(version, s):\n                ok = False\n    if ok:\n        best = version\n        break\nif best:\n    print(\"Выбрана версия\", best)\nelse:\n    print(\"Конфликт:\")\n    for pkg, specs in reqs:\n        print(pkg, \"требует\", specs)",
        "method": "Так в упрощённом виде работает разрешение зависимостей: собираем все ограничения от всех пакетов и перебираем доступные версии от самой новой к старой (sorted с key=key и reverse=True). Первая версия, прошедшая все проверки, и есть ответ. Если не подошла ни одна — это конфликт, как ResolutionImpossible у pip.",
        "tests": [
          {
            "input": "1.26.4 2.0.7 2.2.1 2.2.2 1.25.11\n2\nrequests: >=1.21.1,<3\nbotocore: <2.2.2",
            "expected": "Выбрана версия 2.2.1"
          },
          {
            "input": "1.0 1.1 1.2 2.0\n2\na: <2\nb: >=2.0",
            "expected": "Конфликт:\na требует <2\nb требует >=2.0"
          },
          {
            "input": "0.9 0.10 0.10.1 0.11\n3\nx: >=0.9\ny: !=0.11\nz: <=0.10.1",
            "expected": "Выбрана версия 0.10.1"
          }
        ]
      },
      {
        "q": "Прочитайте файл pyproject.toml модулем tomllib и выведите сводку о проекте: имя и версию, требуемую версию Python, отсортированный список имён прямых зависимостей и группы необязательных зависимостей с числом пакетов в каждой.\n\nВходные данные:\nВ первой строке — целое число n (от 3 до 40), далее n строк корректного TOML. В таблице [project] всегда есть name и version; ключи requires-python, dependencies и таблица [project.optional-dependencies] могут отсутствовать. Каждая зависимость — строка, начинающаяся с имени пакета (латинские буквы, цифры, «-», «_», «.»), за которым идут спецификаторы или [extras].\n\nВыходные данные:\nСтроки:\n«Проект: имя версия»\n«Python: требование» (или «Python: любой», если ключа нет)\n«Зависимости: имена через запятую с пробелом» в нижнем регистре, по алфавиту (или «Зависимости: нет»)\nЗатем для каждой группы optional-dependencies по алфавиту: «[группа] число».",
        "lang": "python",
        "solution": "import re\nimport tomllib\n\nn = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\ndata = tomllib.loads(\"\\n\".join(lines))\nproject = data[\"project\"]\nprint(f\"Проект: {project['name']} {project['version']}\")\nprint(\"Python:\", project.get(\"requires-python\", \"любой\"))\nnames = []\nfor dep in project.get(\"dependencies\", []):\n    names.append(re.match(r\"[A-Za-z0-9._-]+\", dep).group().lower())\nprint(\"Зависимости:\", \", \".join(sorted(names)) if names else \"нет\")\ngroups = project.get(\"optional-dependencies\", {})\nfor group in sorted(groups):\n    print(f\"[{group}] {len(groups[group])}\")",
        "method": "tomllib.loads разбирает строку TOML в обычный словарь: таблица [project] становится data['project'], вложенная [project.optional-dependencies] — словарём внутри него. Для необязательных ключей используем get со значением по умолчанию. Имя пакета — начало строки зависимости, его вырезаем регулярным выражением.",
        "tests": [
          {
            "input": "16\n[build-system]\nrequires = [\"hatchling\"]\nbuild-backend = \"hatchling.build\"\n\n[project]\nname = \"weather-bot\"\nversion = \"1.3.0\"\nrequires-python = \">=3.11\"\ndependencies = [\n    \"httpx>=0.27,<1\",\n    \"Pydantic~=2.7\",\n    \"rich\",\n]\n\n[project.optional-dependencies]\ndev = [\"pytest>=8\", \"ruff\"]",
            "expected": "Проект: weather-bot 1.3.0\nPython: >=3.11\nЗависимости: httpx, pydantic, rich\n[dev] 2"
          },
          {
            "input": "4\n[project]\nname = \"tiny\"\nversion = \"0.1.0\"\n# без зависимостей",
            "expected": "Проект: tiny 0.1.0\nPython: любой\nЗависимости: нет"
          },
          {
            "input": "9\n[project]\nname = \"shop\"\nversion = \"2.0.0\"\ndependencies = [\"Django>=5\", \"celery[redis]>=5.3\"]\n[project.optional-dependencies]\ntest = [\"pytest\", \"pytest-django\", \"factory-boy\"]\ndocs = [\"mkdocs-material\"]\n[tool.ruff]\nline-length = 100",
            "expected": "Проект: shop 2.0.0\nPython: любой\nЗависимости: celery, django\n[docs] 1\n[test] 3"
          }
        ]
      },
      {
        "q": "Сгенерируйте справочник в формате Markdown по функциям «модуля», используя inspect. В программе уже есть функции с docstring (скопируйте их из стартового кода). Для каждого запрошенного имени выведите заголовок «### имя(сигнатура)» и первую строку docstring; если docstring нет — «Нет описания.»; если такой функции нет или имя начинается с «_» — строку «имя: не найдено».\n\nВходные данные:\nОдна строка — имена функций через пробел (от 1 до 6).\n\nВыходные данные:\nДля каждого имени в исходном порядке: либо две строки (заголовок и описание), либо одна строка «имя: не найдено».",
        "lang": "python",
        "starter": "import inspect\n\ndef area(width, height):\n    \"\"\"Вернуть площадь прямоугольника.\n\n    Ширина и высота неотрицательны.\n    \"\"\"\n    return width * height\n\ndef greet(name, greeting=\"Привет\", *, loud=False):\n    \"\"\"\n    Поздороваться с человеком.\n\n    Args:\n        name: Имя.\n    \"\"\"\n    text = f\"{greeting}, {name}!\"\n    return text.upper() if loud else text\n\ndef total(*prices, discount=0.0):\n    \"\"\"Сложить цены и применить скидку.\"\"\"\n    return sum(prices) * (1 - discount)\n\ndef ping():\n    return \"pong\"\n\ndef _secret():\n    \"\"\"Служебная функция.\"\"\"\n\n# ваш код: обойдите имена из input() и напечатайте справку\n",
        "solution": "import inspect\n\ndef area(width, height):\n    \"\"\"Вернуть площадь прямоугольника.\n\n    Ширина и высота неотрицательны.\n    \"\"\"\n    return width * height\n\ndef greet(name, greeting=\"Привет\", *, loud=False):\n    \"\"\"\n    Поздороваться с человеком.\n\n    Args:\n        name: Имя.\n    \"\"\"\n    text = f\"{greeting}, {name}!\"\n    return text.upper() if loud else text\n\ndef total(*prices, discount=0.0):\n    \"\"\"Сложить цены и применить скидку.\"\"\"\n    return sum(prices) * (1 - discount)\n\ndef ping():\n    return \"pong\"\n\ndef _secret():\n    \"\"\"Служебная функция.\"\"\"\n\nnamespace = dict(globals())\nfor name in input().split():\n    obj = namespace.get(name)\n    if not inspect.isfunction(obj) or name.startswith(\"_\"):\n        print(f\"{name}: не найдено\")\n        continue\n    doc = inspect.getdoc(obj)\n    print(f\"### {name}{inspect.signature(obj)}\")\n    print(doc.splitlines()[0] if doc else \"Нет описания.\")",
        "method": "globals() возвращает словарь всех имён модуля — это и есть «пространство», которое обходят генераторы документации. inspect.isfunction отсеивает не-функции (например, модуль inspect), inspect.signature даёт строку сигнатуры со значениями по умолчанию, а inspect.getdoc очищает отступы и пустые первые строки — поэтому у greet первая строка описания — «Поздороваться с человеком.», хотя в исходнике текст начинается со следующей строки.",
        "tests": [
          {
            "input": "area greet",
            "expected": "### area(width, height)\nВернуть площадь прямоугольника.\n### greet(name, greeting='Привет', *, loud=False)\nПоздороваться с человеком."
          },
          {
            "input": "total ping inspect",
            "expected": "### total(*prices, discount=0.0)\nСложить цены и применить скидку.\n### ping()\nНет описания.\ninspect: не найдено"
          },
          {
            "input": "_secret greet nothing area",
            "expected": "_secret: не найдено\n### greet(name, greeting='Привет', *, loud=False)\nПоздороваться с человеком.\nnothing: не найдено\n### area(width, height)\nВернуть площадь прямоугольника."
          }
        ]
      },
      {
        "q": "Разберите docstring в стиле Google и выведите список параметров, описание результата и исключения. Секция начинается строкой «Args:», «Returns:» или «Raises:» (с любым отступом); внутри Args и Raises каждый элемент — строка «имя: описание» с большим отступом, чем у заголовка секции; строки описания Returns просто склеиваются через пробел. Первая непустая строка docstring — краткое описание.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30), далее n строк docstring (без тройных кавычек).\n\nВыходные данные:\nСтроки:\n«Кратко: первая непустая строка без отступов»\nдля каждого параметра «param имя — описание»\n«returns — описание» (если секция Returns есть)\nдля каждого исключения «raises Имя — описание».",
        "lang": "python",
        "solution": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\nsummary = \"\"\nsection = None\nparams, raises, returns = [], [], []\nfor line in lines:\n    text = line.strip()\n    if not text:\n        continue\n    if not summary:\n        summary = text\n        continue\n    if text in (\"Args:\", \"Returns:\", \"Raises:\"):\n        section = text[:-1]\n        continue\n    if section == \"Args\":\n        name, desc = text.split(\":\", 1)\n        params.append((name.strip(), desc.strip()))\n    elif section == \"Raises\":\n        name, desc = text.split(\":\", 1)\n        raises.append((name.strip(), desc.strip()))\n    elif section == \"Returns\":\n        returns.append(text)\nprint(\"Кратко:\", summary)\nfor name, desc in params:\n    print(f\"param {name} — {desc}\")\nif returns:\n    print(\"returns —\", \" \".join(returns))\nfor name, desc in raises:\n    print(f\"raises {name} — {desc}\")",
        "method": "Это упрощённая версия того, что делает расширение sphinx.ext.napoleon: идём по строкам и помним текущую секцию. Строка-заголовок меняет секцию, остальные строки разбираются по её правилам. split(':', 1) делит строку только по первому двоеточию — в описании двоеточия тоже могут встречаться.",
        "tests": [
          {
            "input": "12\nПеревести деньги на счёт.\n\n    Args:\n        amount: Сумма в копейках.\n        account: Номер счёта: 20 цифр.\n\n    Returns:\n        Номер созданной\n        операции.\n\n    Raises:\n        ValueError: Если сумма не положительная.",
            "expected": "Кратко: Перевести деньги на счёт.\nparam amount — Сумма в копейках.\nparam account — Номер счёта: 20 цифр.\nreturns — Номер созданной операции.\nraises ValueError — Если сумма не положительная."
          },
          {
            "input": "4\n\nВернуть приветствие.\nArgs:\n    name: Имя человека.",
            "expected": "Кратко: Вернуть приветствие.\nparam name — Имя человека."
          },
          {
            "input": "6\nЗагрузить конфигурацию.\n\nReturns:\n    Словарь настроек.\nRaises:\n    FileNotFoundError: Нет файла.",
            "expected": "Кратко: Загрузить конфигурацию.\nreturns — Словарь настроек.\nraises FileNotFoundError — Нет файла."
          }
        ]
      },
      {
        "q": "Практикум на своём компьютере: создайте маленький проект с виртуальным окружением, зависимостями и документацией.\n\nЧто сделать:\n1) Создайте папку проекта и виртуальное окружение: python -m venv .venv, активируйте его.\n2) Установите пакет rich через python -m pip install \"rich>=13,<14\" и сохраните снимок: python -m pip freeze > requirements.txt.\n3) Напишите pyproject.toml с таблицами [build-system] и [project] (name, version, requires-python, dependencies с rich) и группой [project.optional-dependencies] dev = [\"pytest\"].\n4) Напишите модуль с двумя функциями, у каждой — docstring в стиле Google (Args, Returns).\n5) Напишите README.md с разделами: описание, установка, быстрый старт, разработка.\n6) Посмотрите справку модуля: python -m pydoc имя_модуля. По желанию: pip install mkdocs-material \"mkdocstrings[python]\", mkdocs new . и mkdocs serve.\n\nРезультат:\nВ папке есть .venv (не для git), requirements.txt с точными версиями (rich==… и его зависимости), pyproject.toml, модуль с docstring и README.md; команда pydoc печатает описания ваших функций.",
        "lang": "bash",
        "check": false,
        "solution": "python -m venv .venv\nsource .venv/bin/activate          # Windows: .venv\\Scripts\\activate\npython -m pip install \"rich>=13,<14\"\npython -m pip freeze > requirements.txt\n\n# pyproject.toml\n[build-system]\nrequires = [\"hatchling\"]\nbuild-backend = \"hatchling.build\"\n\n[project]\nname = \"hello-rich\"\nversion = \"0.1.0\"\nrequires-python = \">=3.11\"\ndependencies = [\"rich>=13,<14\"]\n\n[project.optional-dependencies]\ndev = [\"pytest\"]\n\n# hello_rich.py\ndef shout(text):\n    \"\"\"Вернуть текст заглавными буквами.\n\n    Args:\n        text: Исходная строка.\n\n    Returns:\n        Строка в верхнем регистре.\n    \"\"\"\n    return text.upper()\n\npython -m pydoc hello_rich",
        "method": "Окружение изолирует пакеты проекта; pip freeze фиксирует точные версии всех установленных пакетов (lock-снимок), а pyproject.toml хранит человеческие ограничения. Docstring в едином стиле превращаются в справку через pydoc, а в MkDocs/Sphinx — в страницу API."
      }
    ],
    "quiz": [
      {
        "q": "Зачем каждому проекту отдельное виртуальное окружение (venv)?",
        "o": [
          "Чтобы Python работал быстрее",
          "Чтобы пакеты и их версии одного проекта не мешали другим проектам и системному Python",
          "Чтобы не нужен был pip",
          "Чтобы код автоматически документировался"
        ],
        "a": 1,
        "e": "venv — отдельная папка site-packages для одного проекта: Django 4 в одном проекте и Django 5 в другом спокойно уживаются."
      },
      {
        "q": "Почему pip советуют запускать как «python -m pip», а не просто «pip»?",
        "o": [
          "Так пакеты скачиваются быстрее",
          "Это единственный способ поставить пакет из PyPI",
          "Так пакет гарантированно ставится в окружение именно того интерпретатора, которым вы запускаете программу",
          "Команда pip устарела и удалена"
        ],
        "a": 2,
        "e": "Команда pip может принадлежать другому Python. python -m pip всегда работает с тем интерпретатором, который вызван."
      },
      {
        "q": "Что означает спецификатор «requests~=2.31.0»?",
        "o": [
          ">=2.31.0 и <2.32 — любая 2.31.x не ниже 2.31.0",
          "Ровно 2.31.0",
          ">=2.31.0 и <3",
          "Любая версия, кроме 2.31.0"
        ],
        "a": 0,
        "e": "~= — «совместимый выпуск»: последняя часть может расти, остальные фиксированы. ~=2.31 означало бы >=2.31,<3."
      },
      {
        "q": "Что выведет print(\"1.10.0\" > \"1.9.0\")?",
        "o": [
          "True",
          "False",
          "TypeError",
          "None"
        ],
        "a": 1,
        "e": "Строки сравниваются посимвольно: на третьей позиции '1' < '9', поэтому False. Версии надо сравнивать как кортежи чисел."
      },
      {
        "q": "Библиотека перешла с версии 3.4.2 на 4.0.0. Что это значит по SemVer?",
        "o": [
          "Исправлены только ошибки",
          "Добавлены возможности без поломок",
          "Изменился только номер сборки",
          "Есть несовместимые изменения: старый код может перестать работать"
        ],
        "a": 3,
        "e": "Рост MAJOR сигнализирует о несовместимых изменениях API; поэтому зависимости часто ограничивают сверху: <4."
      },
      {
        "q": "Чем lock-файл (poetry.lock, uv.lock, результат pip freeze) отличается от списка зависимостей в pyproject.toml?",
        "o": [
          "Ничем, это одно и то же",
          "Lock-файл содержит точные версии всех пакетов, включая транзитивные, и генерируется инструментом; pyproject — допустимые диапазоны, которые пишет человек",
          "Lock-файл хранит пароли от PyPI",
          "В lock-файле только dev-зависимости"
        ],
        "a": 1,
        "e": "Ограничения описывают, что допустимо; замок — что именно установлено и протестировано, для воспроизводимой сборки."
      },
      {
        "q": "Где в pyproject.toml перечисляют обязательные зависимости пакета по стандарту PEP 621?",
        "o": [
          "[build-system].requires",
          "[tool.pip].packages",
          "[project].dependencies",
          "[project.scripts]"
        ],
        "a": 2,
        "e": "[project].dependencies — зависимости пакета; [build-system].requires — только то, что нужно для сборки (например, hatchling)."
      },
      {
        "q": "Какой вызов вернёт docstring функции f без лишних отступов (и найдёт docstring у родителя, если у метода своего нет)?",
        "o": [
          "inspect.getdoc(f)",
          "f.__name__",
          "str(f)",
          "inspect.signature(f)"
        ],
        "a": 0,
        "e": "getdoc очищает отступы как inspect.cleandoc и умеет наследовать docstring; f.__doc__ — «сырой» текст."
      },
      {
        "q": "Какой стиль docstring использует секции «Args:», «Returns:», «Raises:»?",
        "o": [
          "NumPy style",
          "reStructuredText (:param:)",
          "PEP 8 style",
          "Google style"
        ],
        "a": 3,
        "e": "Google style — секции с двоеточием и отступом. NumPy использует подчёркнутые заголовки Parameters/Returns, reST — поля :param x:."
      },
      {
        "q": "Что делает расширение Sphinx «sphinx.ext.autodoc» (или плагин mkdocstrings в MkDocs)?",
        "o": [
          "Проверяет орфографию в README",
          "Вставляет в документацию описания модулей, классов и функций, извлекая docstring и сигнатуры из кода",
          "Устанавливает зависимости проекта",
          "Переводит документацию на другие языки"
        ],
        "a": 1,
        "e": "Генераторы импортируют модуль и читают __doc__ и сигнатуры — так справочник API всегда соответствует коду."
      }
    ]
  },
  {
    "id": "pya-19-1",
    "body": "## Где мы находимся\nЭто первый урок последнего блока — о «внутренностях» Python. Вы уже умеете получать и менять атрибуты по имени (`getattr`, `setattr`), смотреть на пространства имён (`globals()`, `locals()`, `vars()`), создавать классы функцией `type()` и разбирать объекты через `inspect`. Следующий шаг: **выполнять код, который появился только во время работы программы**, — пришёл из строки, файла, конфигурации или был собран программой самостоятельно.\n\nДля этого во встроенных функциях есть три инструмента:\n\n- `eval(выражение)` — вычислить **выражение** и вернуть его значение;\n- `exec(код)` — выполнить **инструкции** (присваивания, циклы, определения функций и классов);\n- `compile(код, имя_файла, режим)` — превратить исходный текст в **объект кода**, который потом можно многократно передавать в `eval` или `exec`.\n\n> Динамическое выполнение — мощный, но опасный инструмент. Никогда не передавайте в `eval`/`exec` текст, который может прислать посторонний человек. Почему ограничение `__builtins__` не спасает и что делать вместо этого — тема следующего урока; здесь мы разбираем механику.\n\n## Выражения и инструкции\nЧтобы понять разницу между `eval` и `exec`, вспомним, из чего состоит код:\n\n- **выражение** (expression) — то, что имеет значение: `2 + 3`, `len(s)`, `x > 0 and y > 0`, `[1, 2, 3]`, `f(10)`, `a if c else b`;\n- **инструкция** (statement) — действие: `x = 5`, `for ...`, `if ...`, `def ...`, `class ...`, `import ...`, `return`, `del`.\n\nВызов функции — выражение, поэтому `print(\"hi\")` тоже выражение (его значение — `None`). А присваивание `x = 5` — инструкция, значения у неё нет. Исключение — «морж» `(y := 5)`: это выражение.\n\n## eval()\n### Как работает eval\n`eval(source, globals=None, locals=None)` разбирает строку как **одно выражение**, вычисляет его и **возвращает результат**.\n\n```python\nprint(eval(\"2 + 3 * 4\"))           # 14\nprint(eval(\"len('hello') * 2\"))    # 10\nprint(eval(\"[n * n for n in range(4)]\"))   # [0, 1, 4, 9]\n\nx = 7\nprint(eval(\"x * 10\"))              # 70 — видит переменные текущего места\n```\n\nБез дополнительных аргументов `eval` использует глобальные и локальные переменные того места, где его вызвали. Если передать инструкцию, будет `SyntaxError`:\n\n```python\ntry:\n    eval(\"y = 5\")\nexcept SyntaxError:\n    print(\"eval умеет только выражения\")\n```\n\n### Своё пространство имён: globals и locals\nВторой и третий аргументы — словари, которые станут глобальными и локальными переменными выражения. Так можно вычислять формулы с заданными значениями, не создавая переменных в программе:\n\n```python\nformula = \"price * qty * (1 - discount)\"\nvalues = {\"price\": 250, \"qty\": 4, \"discount\": 0.1}\nprint(eval(formula, {}, values))        # 900.0\n\nprint(eval(\"a + b\", {\"a\": 1, \"b\": 2}))  # 3 — один словарь для обоих\n```\n\nЕсли в словаре `globals` нет ключа `\"__builtins__\"`, Python **сам добавит** туда ссылку на встроенные функции — поэтому `len`, `print`, `abs` доступны внутри выражения. Чтобы их убрать, явно передают пустой словарь встроенных имён и затем по одной разрешают только нужные функции:\n\n```python\nsafe_globals = {\"__builtins__\": {}, \"abs\": abs, \"round\": round, \"min\": min, \"max\": max}\nprint(eval(\"round(abs(-7.456), 1)\", safe_globals))   # 7.5\ntry:\n    eval(\"len('abc')\", safe_globals)\nexcept NameError as e:\n    print(\"ошибка:\", e)                # ошибка: name 'len' is not defined\n```\n\nТакой «белый список» удобен для калькуляторов и формул в конфигурациях, но **не является защитой** от злонамеренного кода — через атрибуты объектов можно добраться до чего угодно. Это мы подробно разберём в следующем уроке.\n\nЗаметьте, что после `eval` в переданный словарь `globals` попадает ключ `__builtins__` (если его не было), а ключи `locals` не меняются — выражение не умеет присваивать (кроме `:=`).\n\n### eval и разбор данных\nЧастая ошибка новичков — превращать текст в данные через `eval`: `eval(input())` для списка чисел. Для **литералов** (числа, строки, списки, кортежи, словари, множества, True/False/None) есть безопасная функция `ast.literal_eval` из модуля `ast` (abstract syntax tree — дерево разбора кода). Она принимает только литералы и **ничего не выполняет**:\n\n```python\nimport ast\n\ndata = ast.literal_eval(\"{'a': [1, 2], 'b': (3, 4.5)}\")\nprint(data[\"b\"][1])                  # 4.5\n\ntry:\n    ast.literal_eval(\"__import__('os').getcwd()\")\nexcept ValueError:\n    print(\"это не литерал\")          # это не литерал\n```\n\nДля числа используйте `int()`/`float()`, для структур — `json.loads` или `ast.literal_eval`. `eval` — только когда нужно именно **вычислить выражение**.\n\n## exec()\n### Выполнение инструкций\n`exec(source, globals=None, locals=None)` выполняет произвольный код: несколько строк, присваивания, циклы, определения функций и классов. Возвращает **всегда `None`** — результат работы надо забирать из пространства имён.\n\n```python\ncode = \"\"\"\ntotal = 0\nfor i in range(1, 5):\n    total += i\nmessage = f\"сумма = {total}\"\n\"\"\"\nns = {}\nexec(code, ns)\nprint(ns[\"total\"], ns[\"message\"])    # 10 сумма = 10\nprint(exec(\"1 + 1\"))                 # None — значение выражения теряется\n```\n\nПередавать свой словарь — хорошая привычка: созданные кодом переменные окажутся в нём, а не перемешаются с переменными программы. Без словаря на уровне модуля `exec` пишет прямо в глобальные переменные:\n\n```python\nexec(\"created = 42\")\nprint(created)            # 42 — переменная появилась в модуле\n```\n\n### Определение функций и классов через exec\nКод в строке может определять функции и классы; потом их достают из словаря и вызывают как обычные:\n\n```python\nsrc = \"\"\"\ndef area(w, h):\n    return w * h\n\nclass Point:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\"\"\"\nns = {}\nexec(src, ns)\narea = ns[\"area\"]\nprint(area(3, 4))                    # 12\np = ns[\"Point\"](1, 2)\nprint(p.x + p.y)                     # 3\nprint(sorted(k for k in ns if not k.startswith(\"__\")))   # ['Point', 'area']\n```\n\nОбратите внимание на последнюю строку: в `ns` кроме ваших имён есть служебный `__builtins__`, поэтому его отфильтровывают.\n\n### exec внутри функции и locals()\nЛовушка: внутри функции `exec` **не может создать или изменить локальную переменную** функции так, чтобы её увидел последующий код. Локальные переменные функции хранятся в быстром массиве, а `locals()` возвращает лишь их копию (снимок).\n\n```python\ndef broken():\n    exec(\"value = 10\")\n    try:\n        print(value)\n    except NameError:\n        print(\"value не видна\")\n\nbroken()        # value не видна\n```\n\nПравильный способ — дать `exec` свой словарь и читать из него:\n\n```python\ndef works():\n    ns = {}\n    exec(\"value = 10\", ns)\n    return ns[\"value\"]\n\nprint(works())  # 10\n```\n\n### Два словаря: globals и locals у exec\nЕсли передать два разных словаря, код верхнего уровня пишет в `locals`, а функции, определённые в коде, ищут глобальные имена в `globals`. Получается поведение «как в теле класса», которое часто удивляет:\n\n```python\ng, l = {}, {}\nexec(\"k = 3\\ndef f():\\n    return k\\n\", g, l)\ntry:\n    l[\"f\"]()\nexcept NameError:\n    print(\"f не видит k\")      # k лежит в l, а функция ищет её в g\n```\n\nПоэтому для обычного «скрипта в строке» передавайте **один** словарь.\n\n## compile()\n### Объекты кода\nКаждый раз, когда вы передаёте в `eval`/`exec` строку, Python сначала **компилирует** её в байт-код, а потом выполняет. `compile()` позволяет сделать первый шаг отдельно и получить **объект кода** (`code`):\n\n```python\ncode = compile(\"a * 2 + b\", \"<formula>\", \"eval\")\nprint(type(code).__name__)          # code\nprint(eval(code, {\"a\": 5, \"b\": 1})) # 11\nprint(eval(code, {\"a\": 0, \"b\": 9})) # 9\n```\n\nАргументы `compile(source, filename, mode)`:\n\n- `source` — строка с кодом (или байты, или дерево `ast`);\n- `filename` — имя «файла», которое попадёт в сообщения об ошибках и трассировки. Для кода из строк принято писать в угловых скобках: `\"<string>\"`, `\"<formula>\"`, `\"<config line 3>\"`;\n- `mode` — режим.\n\n### Три режима\n- `\"eval\"` — ровно одно выражение; объект выполняют через `eval()`, который вернёт значение;\n- `\"exec\"` — любой код (модуль): последовательность инструкций; выполняют через `exec()`;\n- `\"single\"` — одна интерактивная инструкция, как в REPL: если это выражение и значение не `None`, оно **печатается** автоматически.\n\n```python\nexec(compile(\"10 * 3\", \"<repl>\", \"single\"))     # 30 — напечатано само\nexec(compile(\"x = 10 * 3\", \"<repl>\", \"single\")) # ничего не печатает\n```\n\nПо режиму можно проверить, чем является строка: если компиляция в `\"eval\"` проходит — это выражение; если нет, но проходит в `\"exec\"` — это инструкции; если не проходит никак — синтаксическая ошибка.\n\n```python\ndef kind(src):\n    try:\n        compile(src, \"<check>\", \"eval\")\n        return \"выражение\"\n    except SyntaxError:\n        pass\n    try:\n        compile(src, \"<check>\", \"exec\")\n        return \"инструкция\"\n    except SyntaxError:\n        return \"ошибка\"\n\nprint(kind(\"x + 1\"), kind(\"x = 1\"), kind(\"x = = 1\"))\n# выражение инструкция ошибка\n```\n\nОшибка компиляции сообщает имя файла и номер строки — это помогает понять, в каком фрагменте проблема:\n\n```python\ntry:\n    compile(\"a = 1\\nb = (2 +\\n\", \"<settings>\", \"exec\")\nexcept SyntaxError as e:\n    print(e.filename, e.lineno)    # <settings> 2\n```\n\n### Зачем компилировать заранее\nЕсли одно и то же выражение нужно вычислить тысячи раз (например, формулу для каждой строки таблицы), компиляция один раз и многократный `eval(code, ...)` быстрее, чем каждый раз разбирать строку:\n\n```python\ncode = compile(\"x * x - 3 * x + 2\", \"<f>\", \"eval\")\nresults = []\nfor x in range(5):\n    results.append(eval(code, {\"x\": x}))\nprint(results)     # [2, 0, 0, 2, 6]\n```\n\n### Что внутри объекта кода\nУ объекта кода есть атрибуты с префиксом `co_`. Полезнее всего:\n\n- `co_names` — глобальные имена и атрибуты, которые использует код (в порядке первого появления);\n- `co_varnames` — имена локальных переменных (для функций);\n- `co_consts` — константы, встроенные в код;\n- `co_filename` — тот самый `filename`.\n\n```python\ncode = compile(\"max(price, minimum) + tax\", \"<f>\", \"eval\")\nprint(code.co_names)     # ('max', 'price', 'minimum', 'tax')\nprint(code.co_filename)  # <f>\n```\n\nЭто позволяет, например, **до вычисления** проверить, что формула использует только разрешённые имена, и сообщить пользователю понятную ошибку вместо `NameError`. Посмотреть сам байт-код можно модулем `dis`: `dis.dis(code)` печатает инструкции виртуальной машины (их вид меняется между версиями Python, поэтому полагаться на него в программах не стоит).\n\nУ каждой функции объект кода лежит в атрибуте `__code__`:\n\n```python\ndef mul(a, b):\n    c = a * b\n    return c\n\nprint(mul.__code__.co_varnames)    # ('a', 'b', 'c')\nprint(mul.__code__.co_argcount)    # 2\n```\n\n## Динамическое выполнение кода\n### Где это используется на практике\nДинамическое выполнение встречается чаще, чем кажется:\n\n- **интерактивный интерпретатор** (REPL), Jupyter, отладчик `pdb` — выполняют введённые вами строки через `compile`/`exec`;\n- **стандартная библиотека** — `collections.namedtuple` и `dataclasses` генерируют исходный текст методов (`__init__`, `__repr__`, `__eq__`) и выполняют его через `exec`, потому что сгенерированный код работает так же быстро, как написанный руками;\n- **шаблонизаторы** (Jinja2) компилируют шаблон в Python-код один раз и затем быстро его выполняют;\n- **калькуляторы и формулы** в настройках — пользователь пишет `base * 1.2 + bonus`;\n- **плагины и конфигурации на Python** — файл настроек выполняется через `exec` в отдельном пространстве имён.\n\n### Генерация функций из шаблона\nПриём «собрать исходник строкой и выполнить» позволяет создавать функции по описанию:\n\n```python\ndef make_function(name, params, expr):\n    src = f\"def {name}({', '.join(params)}):\\n    return {expr}\\n\"\n    ns = {}\n    exec(src, ns)\n    return ns[name]\n\nhyp = make_function(\"hyp\", [\"a\", \"b\"], \"(a * a + b * b) ** 0.5\")\nprint(hyp(3, 4))           # 5.0\nprint(hyp.__name__)        # hyp\n```\n\nТо же для классов: так работает упрощённый `namedtuple`.\n\n```python\ndef make_record(cls_name, fields):\n    args = \", \".join(fields)\n    body = \"\"\n    for f in fields:\n        body += f\"        self.{f} = {f}\\n\"\n    parts = []\n    for f in fields:\n        parts.append(f\"{f}={{self.{f}!r}}\")\n    src = (\n        f\"class {cls_name}:\\n\"\n        f\"    def __init__(self, {args}):\\n\" + body +\n        f\"    def __repr__(self):\\n\"\n        f\"        return f\\\"{cls_name}({', '.join(parts)})\\\"\\n\"\n    )\n    ns = {}\n    exec(src, ns)\n    return ns[cls_name]\n\nUser = make_record(\"User\", [\"name\", \"age\"])\nprint(User(\"Ann\", 30))     # User(name='Ann', age=30)\n```\n\nПеред `exec` полезно проверить, что имена — допустимые идентификаторы (`name.isidentifier()`), иначе сгенерированный код будет синтаксически сломан или выполнит что-то неожиданное.\n\n### Мини-REPL\nСобрав всё вместе, легко написать свой интерактивный интерпретатор: каждую строку сначала пробуем как выражение (тогда печатаем значение), иначе выполняем как инструкцию — с общим пространством имён, чтобы переменные сохранялись между строками:\n\n```python\nns = {}\nfor line in [\"a = 5\", \"b = a * 2\", \"a + b\", \"print('ok')\"]:\n    try:\n        code = compile(line, \"<repl>\", \"eval\")\n    except SyntaxError:\n        exec(compile(line, \"<repl>\", \"exec\"), ns)\n    else:\n        result = eval(code, ns)\n        if result is not None:\n            print(result)\n# 15\n# ok\n```\n\n(`print('ok')` — выражение со значением `None`, поэтому второй раз ничего не печатается.) Модуль `code` стандартной библиотеки содержит готовый класс `InteractiveConsole`, построенный по этой же схеме.\n\n### Альтернативы динамическому выполнению\nПрежде чем писать `eval`, спросите себя, нельзя ли обойтись без него:\n\n- выбрать функцию по имени — словарь `{\"add\": add, \"sub\": sub}` или `getattr(obj, name)`;\n- превратить текст в данные — `int()`, `float()`, `json.loads`, `ast.literal_eval`;\n- выполнить арифметику по оператору — словарь из модуля `operator`: `{\"+\": operator.add, ...}`;\n- создать класс — функцией `type(name, bases, dict)` или фабрикой, без строк с кодом.\n\n```python\nimport operator\n\nOPS = {\"+\": operator.add, \"-\": operator.sub, \"*\": operator.mul}\na, op, b = \"6 * 7\".split()\nprint(OPS[op](int(a), int(b)))     # 42 — без eval\n```\n\nДинамический код сложнее отлаживать (нет файла с исходником, хуже трассировки), его не видят линтеры и проверки типов, и он открывает путь к внедрению кода. Используйте его, когда выгода очевидна: формулы пользователей в доверенной среде, генерация быстрого кода, инструменты разработчика.\n\n### Типичные ошибки\n- Передавать в `eval` инструкцию (`x = 1`) — `SyntaxError`; для инструкций нужен `exec`.\n- Ждать результата от `exec` — он всегда возвращает `None`.\n- Вызывать `exec` внутри функции без словаря и надеяться увидеть созданные переменные.\n- Не учитывать, что в словарь `globals` добавляется `__builtins__`, и печатать его вместе с «своими» переменными.\n- Считать `{\"__builtins__\": {}}` защитой от вредоносного кода.\n- Использовать `eval(input())` для чтения чисел и списков вместо `int()`, `json`, `ast.literal_eval`.\n- Каждый раз компилировать одну и ту же строку в цикле вместо одного `compile`.\n\n## Итоги\n- `eval(expr, globals, locals)` вычисляет одно выражение и возвращает значение.\n- `exec(code, globals, locals)` выполняет инструкции, возвращает `None`; результаты — в переданном словаре.\n- `compile(source, filename, mode)` создаёт объект кода; режимы `\"eval\"`, `\"exec\"`, `\"single\"`; объект можно выполнять многократно.\n- Атрибуты `co_names`, `co_varnames`, `co_consts` позволяют заглянуть в код до выполнения.\n- `__builtins__` автоматически добавляется в globals; пустой словарь встроенных имён ограничивает доступные функции, но не делает код безопасным.\n- Для данных используйте `ast.literal_eval`/`json`, для выбора действий — словари функций и `getattr`.",
    "tasks": [
      {
        "q": "Напишите калькулятор: вычислите каждое арифметическое выражение функцией eval с пустым набором встроенных имён ({\"__builtins__\": {}}). Если при вычислении возникло деление на ноль, выведите «деление на ноль».\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10). Далее n строк, в каждой — арифметическое выражение из целых чисел, скобок и операторов + - * / // % ** (результат по модулю не больше 10^18).\n\nВыходные данные:\nn строк — значения выражений (так, как их печатает print) или «деление на ноль».",
        "lang": "python",
        "solution": "n = int(input())\nfor _ in range(n):\n    expr = input()\n    try:\n        print(eval(expr, {\"__builtins__\": {}}))\n    except ZeroDivisionError:\n        print(\"деление на ноль\")",
        "method": "eval вычисляет одно выражение и возвращает его значение. Словарь {\"__builtins__\": {}} в качестве globals убирает встроенные функции: для арифметики они не нужны. Ошибки вычисления — обычные исключения, их ловим try/except.",
        "tests": [
          {
            "input": "3\n2 + 3 * 4\n(2 + 3) * 4\n7 / 2",
            "expected": "14\n20\n3.5"
          },
          {
            "input": "4\n2 ** 10\n17 // 5\n17 % 5\n1 / 0",
            "expected": "1024\n3\n2\nделение на ноль"
          },
          {
            "input": "2\n-(3 - 10) * 2\n10 // (5 - 5)",
            "expected": "14\nделение на ноль"
          }
        ]
      },
      {
        "q": "Вычислите формулу с переменными. Значения переменных передайте в eval третьим аргументом (словарь locals), а в globals разрешите только функции abs, min, max и round. Встроенные имена закройте пустым словарём.\n\nВходные данные:\nПервая строка — пары «имя=значение» через пробел (от 1 до 6 пар; значения — целые числа или числа с точкой; целые храните как int, с точкой — как float).\nВторая строка — выражение с этими переменными и функциями abs, min, max, round.\n\nВыходные данные:\nОдна строка — значение выражения (как печатает print).",
        "lang": "python",
        "solution": "pairs = input().split()\nvalues = {}\nfor pair in pairs:\n    name, raw = pair.split(\"=\")\n    values[name] = float(raw) if \".\" in raw else int(raw)\nsafe = {\"__builtins__\": {}, \"abs\": abs, \"min\": min, \"max\": max, \"round\": round}\nprint(eval(input(), safe, values))",
        "method": "globals и locals — это словари, в которых eval ищет имена. Переменные кладём в locals, разрешённые функции — в globals, а ключ «__builtins__» с пустым словарём не даёт Python подставить все встроенные функции автоматически.",
        "tests": [
          {
            "input": "price=250 qty=4 discount=0.1\nprice * qty * (1 - discount)",
            "expected": "900.0"
          },
          {
            "input": "a=-7 b=3\nmax(abs(a), b) * min(a, b)",
            "expected": "-49"
          },
          {
            "input": "x=2.345 y=10\nround(x * y, 1) + y // 3",
            "expected": "26.5"
          }
        ]
      },
      {
        "q": "Постройте таблицу значений функции. Скомпилируйте выражение один раз функцией compile в режиме \"eval\", затем вычислите его для каждого целого x от a до b включительно, передавая x в словаре.\n\nВходные данные:\nПервая строка — выражение от переменной x (целочисленная арифметика: + - * // % **, скобки).\nВторая строка — два целых числа a и b через пробел (-20 ≤ a ≤ b ≤ 20).\n\nВыходные данные:\nДля каждого x от a до b строка «x -> значение».",
        "lang": "python",
        "solution": "expr = input()\na, b = map(int, input().split())\ncode = compile(expr, \"<f>\", \"eval\")\nfor x in range(a, b + 1):\n    print(f\"{x} -> {eval(code, {'__builtins__': {}, 'x': x})}\")",
        "method": "compile превращает строку в объект кода один раз, а eval(code, ...) только выполняет готовый байт-код — это быстрее, чем разбирать строку на каждой итерации. Значение x подставляем через словарь globals.",
        "tests": [
          {
            "input": "x * x - 3 * x + 2\n0 4",
            "expected": "0 -> 2\n1 -> 0\n2 -> 0\n3 -> 2\n4 -> 6"
          },
          {
            "input": "x ** 3 // 2\n-2 2",
            "expected": "-2 -> -4\n-1 -> -1\n0 -> 0\n1 -> 0\n2 -> 4"
          },
          {
            "input": "(x % 3) * 10 + x\n5 9",
            "expected": "5 -> 25\n6 -> 6\n7 -> 17\n8 -> 28\n9 -> 9"
          }
        ]
      },
      {
        "q": "Выполните программу, данную в виде текста, функцией exec в отдельном словаре и выведите все переменные, которые она создала.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 15), далее n строк корректной программы на Python (с отступами). Программа ничего не печатает и создаёт переменные со значениями типов int, str, list, bool.\n\nВыходные данные:\nДля каждой созданной переменной (имена, не начинающиеся с «__»), по алфавиту, строка «имя = значение», где значение напечатано через repr. Функции и классы, если программа их создала, выводите как «имя = функция» или «имя = класс».",
        "lang": "python",
        "solution": "n = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\nns = {}\nexec(\"\\n\".join(lines), ns)\nfor name in sorted(ns):\n    if name.startswith(\"__\"):\n        continue\n    value = ns[name]\n    if isinstance(value, type):\n        print(f\"{name} = класс\")\n    elif callable(value):\n        print(f\"{name} = функция\")\n    else:\n        print(f\"{name} = {value!r}\")",
        "method": "exec выполняет инструкции и ничего не возвращает: всё, что создала программа, оказывается в переданном словаре. Python добавляет туда служебный ключ __builtins__, поэтому имена с «__» пропускаем. isinstance(value, type) отличает классы, callable — функции.",
        "tests": [
          {
            "input": "4\ntotal = 0\nfor i in range(1, 5):\n    total += i\nmsg = 'сумма ' + str(total)",
            "expected": "i = 4\nmsg = 'сумма 10'\ntotal = 10"
          },
          {
            "input": "5\ndef sq(v):\n    return v * v\nnums = [sq(k) for k in range(4)]\nok = len(nums) == 4\nk = 'k'",
            "expected": "k = 'k'\nnums = [0, 1, 4, 9]\nok = True\nsq = функция"
          },
          {
            "input": "3\nclass Box:\n    pass\nflag = isinstance(Box(), Box)\n_hidden = [1]",
            "expected": "Box = класс\nflag = True"
          }
        ]
      },
      {
        "q": "Определите, чем является каждая строка кода: выражением, инструкцией или синтаксической ошибкой. Используйте compile: сначала в режиме \"eval\", затем в режиме \"exec\". Код не выполняйте.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10), далее n строк — фрагменты кода в одну строку.\n\nВыходные данные:\nn строк: «выражение», «инструкция» или «ошибка».",
        "lang": "python",
        "solution": "def kind(src):\n    try:\n        compile(src, \"<check>\", \"eval\")\n        return \"выражение\"\n    except SyntaxError:\n        pass\n    try:\n        compile(src, \"<check>\", \"exec\")\n        return \"инструкция\"\n    except SyntaxError:\n        return \"ошибка\"\n\nn = int(input())\nfor _ in range(n):\n    print(kind(input()))",
        "method": "Режим eval принимает только одно выражение, режим exec — любые инструкции. Если строка компилируется в eval — это выражение (вызов print тоже). Если нет, но компилируется в exec — инструкция. Если не компилируется никак — SyntaxError. Компиляция ничего не выполняет, поэтому неизвестные имена ошибкой не считаются.",
        "tests": [
          {
            "input": "4\nx + 1\nx = 1\nprint('hi')\nx = = 1",
            "expected": "выражение\nинструкция\nвыражение\nошибка"
          },
          {
            "input": "3\nimport math\nfor i in range(3): pass\n(y := 5)",
            "expected": "инструкция\nинструкция\nвыражение"
          },
          {
            "input": "3\ndef f(:\n[1, 2, 3][0]\ndel a",
            "expected": "ошибка\nвыражение\nинструкция"
          }
        ]
      },
      {
        "q": "Проверьте формулу перед вычислением: скомпилируйте её и по атрибуту co_names объекта кода найдите имена, которые формула использует. Если среди них есть не разрешённые — выведите их, иначе вычислите формулу.\n\nВходные данные:\nПервая строка — разрешённые переменные в виде «имя=целое_число» через пробел (от 1 до 5).\nВторая строка — формула (выражение Python). Кроме переменных разрешены функции min и max.\n\nВыходные данные:\nЕсли все имена разрешены — одна строка «Результат: значение». Иначе — строка «Неизвестные имена: » и неразрешённые имена через запятую с пробелом в порядке их первого появления в co_names.",
        "lang": "python",
        "solution": "allowed = {}\nfor pair in input().split():\n    name, raw = pair.split(\"=\")\n    allowed[name] = int(raw)\nformula = input()\ncode = compile(formula, \"<formula>\", \"eval\")\nunknown = []\nfor name in code.co_names:\n    if name not in allowed and name not in (\"min\", \"max\"):\n        unknown.append(name)\nif unknown:\n    print(\"Неизвестные имена:\", \", \".join(unknown))\nelse:\n    env = {\"__builtins__\": {}, \"min\": min, \"max\": max}\n    env.update(allowed)\n    print(\"Результат:\", eval(code, env))",
        "method": "co_names — кортеж глобальных имён и атрибутов, которые использует код, в порядке первого появления. Проверив его до выполнения, мы даём пользователю понятное сообщение вместо NameError и не даём формуле обратиться, например, к атрибутам объектов (они тоже попадают в co_names).",
        "tests": [
          {
            "input": "base=100 bonus=20\nbase * 2 + bonus",
            "expected": "Результат: 220"
          },
          {
            "input": "a=1 b=2\nmax(a, c) + d * b",
            "expected": "Неизвестные имена: c, d"
          },
          {
            "input": "w=3 h=4\nw.__class__ + h",
            "expected": "Неизвестные имена: __class__"
          }
        ]
      },
      {
        "q": "Создайте функцию по описанию: соберите её исходный текст строкой, выполните через exec в отдельном словаре и вызовите с заданными аргументами. Если имя функции или параметра не является правильным идентификатором (str.isidentifier), не выполняйте код, а выведите «Недопустимое имя».\n\nВходные данные:\nПервая строка — имя функции.\nВторая строка — имена параметров через пробел (от 1 до 4).\nТретья строка — выражение, которое функция возвращает.\nЧетвёртая строка — целые аргументы вызова через пробел (столько же, сколько параметров).\n\nВыходные данные:\nДве строки: сгенерированная первая строка определения «def имя(параметры через запятую с пробелом):» и «имя(аргументы через запятую с пробелом) = результат». Либо одна строка «Недопустимое имя».",
        "lang": "python",
        "solution": "name = input().strip()\nparams = input().split()\nexpr = input().strip()\nargs = list(map(int, input().split()))\nif not name.isidentifier() or not all(p.isidentifier() for p in params):\n    print(\"Недопустимое имя\")\nelse:\n    header = f\"def {name}({', '.join(params)}):\"\n    ns = {}\n    exec(header + \"\\n    return \" + expr + \"\\n\", ns)\n    func = ns[name]\n    print(header)\n    print(f\"{name}({', '.join(map(str, args))}) = {func(*args)}\")",
        "method": "Так работают генераторы кода вроде namedtuple: исходник собирается f-строкой, выполняется exec в собственном словаре, а готовая функция достаётся из него по имени. Проверка isidentifier защищает от сломанного синтаксиса и подстановки лишнего кода в имя.",
        "tests": [
          {
            "input": "hyp2\na b\na * a + b * b\n3 4",
            "expected": "def hyp2(a, b):\nhyp2(3, 4) = 25"
          },
          {
            "input": "area\nw h k\n(w * h) // k\n7 6 4",
            "expected": "def area(w, h, k):\narea(7, 6, 4) = 10"
          },
          {
            "input": "bad-name\nx\nx + 1\n5",
            "expected": "Недопустимое имя"
          }
        ]
      },
      {
        "q": "Напишите мини-REPL: выполняйте строки по очереди в общем пространстве имён. Если строка — выражение, вычислите его и выведите значение, если оно не None. Иначе выполните строку как инструкцию. Если при выполнении строки возникло исключение, выведите «Ошибка: ИмяИсключения» и продолжайте со следующей строки.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 12), далее n строк кода (каждая — законченная однострочная инструкция или выражение).\n\nВыходные данные:\nВывод программы: значения выражений, текст функций print и сообщения об ошибках — в порядке выполнения.",
        "lang": "python",
        "solution": "ns = {}\nn = int(input())\nfor _ in range(n):\n    line = input()\n    try:\n        try:\n            code = compile(line, \"<repl>\", \"eval\")\n        except SyntaxError:\n            exec(compile(line, \"<repl>\", \"exec\"), ns)\n        else:\n            result = eval(code, ns)\n            if result is not None:\n                print(repr(result))\n    except Exception as e:\n        print(\"Ошибка:\", type(e).__name__)",
        "method": "Пробуем скомпилировать строку как выражение; если SyntaxError — это инструкция, выполняем её через exec. Один словарь ns на все строки сохраняет переменные между ними. Значение печатаем через repr, как интерактивный интерпретатор (строки — в кавычках). Внешний try ловит ошибки выполнения, в том числе синтаксические ошибки в режиме exec.",
        "tests": [
          {
            "input": "5\na = 5\nb = a * 2\na + b\nprint('ok')\n'итог'",
            "expected": "15\nok\n'итог'"
          },
          {
            "input": "4\nitems = [3, 1, 2]\nitems.sort()\nitems\nitems[5]",
            "expected": "[1, 2, 3]\nОшибка: IndexError"
          },
          {
            "input": "5\nx = 1 / 0\ny = 7\ny ** 2\nz\nif = 3",
            "expected": "Ошибка: ZeroDivisionError\n49\nОшибка: NameError\nОшибка: SyntaxError"
          }
        ]
      },
      {
        "q": "Выполните «файл настроек»: каждая непустая строка — инструкция Python. Выполняйте их по одной, компилируя с именем файла «<config line N>», где N — номер строки, в общем словаре. Если строка вызывает исключение, выведите имя файла из её объекта кода (co_filename) и имя исключения, и продолжайте. В конце выведите итоговые настройки.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 12), далее n строк (пустые строки пропускайте, но учитывайте в нумерации; нумерация с 1).\n\nВыходные данные:\nДля каждой ошибочной строки — «<config line N>: ИмяИсключения» (для синтаксической ошибки — «<config line N>: SyntaxError»). Затем строки «имя = значение» (repr значения) для всех созданных имён, не начинающихся с «_», по алфавиту; если таких нет — «Настроек нет».",
        "lang": "python",
        "solution": "n = int(input())\nns = {}\nfor number in range(1, n + 1):\n    line = input()\n    if not line.strip():\n        continue\n    filename = f\"<config line {number}>\"\n    try:\n        code = compile(line, filename, \"exec\")\n    except SyntaxError as e:\n        print(f\"{e.filename}: SyntaxError\")\n        continue\n    try:\n        exec(code, ns)\n    except Exception as e:\n        print(f\"{code.co_filename}: {type(e).__name__}\")\nnames = []\nfor name in sorted(ns):\n    if not name.startswith(\"_\"):\n        names.append(name)\nif names:\n    for name in names:\n        print(f\"{name} = {ns[name]!r}\")\nelse:\n    print(\"Настроек нет\")",
        "method": "Имя «файла» в compile попадает и в объект кода (co_filename), и в SyntaxError (e.filename), и в трассировки — так легко понять, какой фрагмент сломался. Общий словарь ns хранит настройки между строками, а служебный __builtins__ отсеиваем вместе с остальными именами на «_».",
        "tests": [
          {
            "input": "5\nDEBUG = True\nPORT = 8000 + 80\n\nHOSTS = ['a', 'b']\nTIMEOUT = PORT / 0",
            "expected": "<config line 5>: ZeroDivisionError\nDEBUG = True\nHOSTS = ['a', 'b']\nPORT = 8080"
          },
          {
            "input": "3\nname = 'shop'\nlimit = = 5\nlimit = len(name)",
            "expected": "<config line 2>: SyntaxError\nlimit = 4\nname = 'shop'"
          },
          {
            "input": "2\n_tmp = 1\nx = undefined_name",
            "expected": "<config line 2>: NameError\nНастроек нет"
          }
        ]
      },
      {
        "q": "Сгенерируйте класс-запись по описанию: соберите исходный текст класса с методами __init__ и __repr__, выведите этот текст, выполните его через exec и выведите repr созданного объекта. Метод __repr__ должен возвращать строку вида «Имя(поле1=значение1, поле2=значение2)», где значения показаны через repr.\n\nВходные данные:\nПервая строка — имя класса и имена полей через пробел (поля от 1 до 4; все имена — правильные идентификаторы).\nВторая строка — значения полей через точку с запятой «;»: целые числа записывайте как int, остальное — как строки.\n\nВыходные данные:\nСначала сгенерированный исходный текст класса строго в формате:\nclass Имя:\n    def __init__(self, поля через запятую с пробелом):\n        self.поле = поле   (по строке на каждое поле)\n    def __repr__(self):\n        return f\"Имя(поле={self.поле!r}, ...)\"\nЗатем одна строка — repr созданного объекта.",
        "lang": "python",
        "solution": "head = input().split()\ncls_name, fields = head[0], head[1:]\nraw_values = input().split(\";\")\nvalues = []\nfor raw in raw_values:\n    raw = raw.strip()\n    try:\n        values.append(int(raw))\n    except ValueError:\n        values.append(raw)\nlines = [f\"class {cls_name}:\"]\nlines.append(f\"    def __init__(self, {', '.join(fields)}):\")\nfor f in fields:\n    lines.append(f\"        self.{f} = {f}\")\nparts = []\nfor f in fields:\n    parts.append(f\"{f}={{self.{f}!r}}\")\nlines.append(\"    def __repr__(self):\")\nlines.append(f'        return f\"{cls_name}({\", \".join(parts)})\"')\nsrc = \"\\n\".join(lines)\nprint(src)\nns = {}\nexec(src, ns)\nobj = ns[cls_name](*values)\nprint(repr(obj))",
        "method": "Так в упрощённом виде работают namedtuple и dataclasses: генерируют исходник методов и выполняют его. Обратите внимание на двойные фигурные скобки: внутри нашей f-строки {{ и }} превращаются в одиночные — они нужны сгенерированной f-строке внутри __repr__.",
        "tests": [
          {
            "input": "User name age\nAnn; 30",
            "expected": "class User:\n    def __init__(self, name, age):\n        self.name = name\n        self.age = age\n    def __repr__(self):\n        return f\"User(name={self.name!r}, age={self.age!r})\"\nUser(name='Ann', age=30)"
          },
          {
            "input": "Point x y z\n1;-2;5",
            "expected": "class Point:\n    def __init__(self, x, y, z):\n        self.x = x\n        self.y = y\n        self.z = z\n    def __repr__(self):\n        return f\"Point(x={self.x!r}, y={self.y!r}, z={self.z!r})\"\nPoint(x=1, y=-2, z=5)"
          },
          {
            "input": "Book title\nPython",
            "expected": "class Book:\n    def __init__(self, title):\n        self.title = title\n    def __repr__(self):\n        return f\"Book(title={self.title!r})\"\nBook(title='Python')"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Чем eval отличается от exec?",
        "o": [
          "eval вычисляет одно выражение и возвращает его значение; exec выполняет инструкции и возвращает None",
          "eval быстрее, а в остальном они одинаковы",
          "exec работает только с файлами",
          "eval выполняет инструкции, exec — выражения"
        ],
        "a": 0,
        "e": "eval(\"2 + 3\") → 5; exec(\"x = 5\") создаёт переменную и возвращает None."
      },
      {
        "q": "Что произойдёт при вызове eval(\"x = 5\")?",
        "o": [
          "Создастся переменная x",
          "Вернётся 5",
          "SyntaxError: присваивание — инструкция, а не выражение",
          "Вернётся None"
        ],
        "a": 2,
        "e": "eval принимает только выражения. Для инструкций нужен exec (или «морж» (x := 5), который является выражением)."
      },
      {
        "q": "Что выведет код?\n\nns = {}\nexec(\"a = 2\\nb = a * 3\", ns)\nprint(ns[\"b\"])",
        "o": [
          "None",
          "6",
          "KeyError",
          "a * 3"
        ],
        "a": 1,
        "e": "exec выполняет инструкции в словаре ns, поэтому созданные переменные — ключи этого словаря."
      },
      {
        "q": "Какой ключ Python сам добавляет в словарь globals, переданный в eval/exec, если его там нет?",
        "o": [
          "__name__",
          "__file__",
          "__builtins__",
          "__main__"
        ],
        "a": 2,
        "e": "Python подставляет __builtins__, чтобы в коде были доступны встроенные функции. Поэтому при выводе «своих» переменных его фильтруют."
      },
      {
        "q": "Какой режим compile нужен для строки «for i in range(3): total += i»?",
        "o": [
          "\"eval\"",
          "\"exec\"",
          "\"expr\"",
          "Такую строку скомпилировать нельзя"
        ],
        "a": 1,
        "e": "Цикл — инструкция, поэтому режим \"exec\". Режим \"eval\" — для одного выражения, \"single\" — для одной интерактивной инструкции."
      },
      {
        "q": "Чем полезен второй аргумент compile — filename (например, \"<config line 3>\")?",
        "o": [
          "По нему Python ищет файл на диске",
          "Он попадает в сообщения об ошибках, трассировки и co_filename, помогая понять, какой фрагмент сломался",
          "Он задаёт кодировку текста",
          "Он ни на что не влияет"
        ],
        "a": 1,
        "e": "Для кода из строки файла нет, и имя в угловых скобках — договорённость, которую видно в traceback и SyntaxError.filename."
      },
      {
        "q": "Почему выгодно один раз вызвать compile(expr, \"<f>\", \"eval\") и затем много раз eval(code, ...)?",
        "o": [
          "Так код становится безопасным",
          "Так результат кэшируется и не пересчитывается",
          "Разбор и компиляция строки выполняются один раз, а дальше выполняется готовый байт-код",
          "Иначе eval не принимает словарь переменных"
        ],
        "a": 2,
        "e": "Строка, переданная в eval, каждый раз заново разбирается и компилируется; объект кода — нет."
      },
      {
        "q": "Что содержит атрибут co_names объекта кода, полученного compile(\"max(a, b) + c.real\", \"<f>\", \"eval\")?",
        "o": [
          "('max', 'a', 'b', 'c', 'real')",
          "('a', 'b', 'c')",
          "Значения переменных",
          "Номера строк"
        ],
        "a": 0,
        "e": "co_names — глобальные имена и имена атрибутов, используемые кодом, в порядке первого появления."
      },
      {
        "q": "Функция выполняет exec(\"v = 1\") без словаря, а затем print(v). Что будет?",
        "o": [
          "Напечатается 1",
          "Напечатается None",
          "SyntaxError",
          "NameError: exec не может создать локальную переменную функции, видимую дальше в коде"
        ],
        "a": 3,
        "e": "Внутри функции exec меняет лишь снимок locals(). Правильно: передать свой словарь ns и читать ns[\"v\"]."
      },
      {
        "q": "Как безопасно превратить строку \"[1, 2, {'a': 3}]\" в список Python?",
        "o": [
          "eval(s)",
          "exec(s)",
          "ast.literal_eval(s) — она принимает только литералы и ничего не выполняет",
          "compile(s, \"<s>\", \"eval\")"
        ],
        "a": 2,
        "e": "literal_eval разбирает числа, строки, списки, кортежи, словари, множества, True/False/None и отказывается выполнять вызовы и обращения к атрибутам."
      }
    ]
  }
]);
