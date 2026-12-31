addLessons("git", [
 {
  "id": "git-5-4",
  "body": "## CI и CD простыми словами\n**CI** (непрерывная интеграция) — на каждое изменение сервер сам запускает проверки: тесты, форматирование, сборку. Сломанный код виден через минуты, а не через месяц. **CD** (непрерывная доставка) — если проверки прошли, сервер сам выкладывает новую версию.\n\nВ обзорном уроке вы видели первый workflow **GitHub Actions**. Теперь разберём его по косточкам и дойдём до безопасного выпуска версии.\n\n## Структура workflow\nWorkflow — это файл YAML в папке `.github/workflows`. Имя файла любое, например `ci.yml`.\n```yaml\nname: CI\non:\n  pull_request:\n  push:\n    branches: [main]\npermissions:\n  contents: read\njobs:\n  test:\n    runs-on: ubuntu-latest\n    timeout-minutes: 10\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: \"3.12\"\n      - name: Тесты\n        run: |\n          pip install -r requirements.txt\n          python -m unittest\n```\nЧитаем сверху вниз:\n- `on` — **события**, которые запускают workflow;\n- `permissions` — что ему разрешено;\n- `jobs` — **задачи**. Каждая получает чистый компьютер, его называют **runner**;\n- `runs-on` — какая система на этом компьютере: `ubuntu-latest`, `windows-latest`, `macos-latest`;\n- `steps` — **шаги**, идут по очереди. Упал один — следующие не запускаются;\n- `uses` — готовое действие, `with` — его параметры;\n- `run` — команды терминала. Черта `|` в YAML означает «дальше несколько строк текста».\n\nБез `actions/checkout` на компьютере **нет вашего кода**: это первый шаг почти всегда. По умолчанию он скачивает один коммит; если нужны история и теги, добавьте `with: fetch-depth: 0`.\n\nЧисло после `@` — версия действия. Новые главные версии выходят примерно раз в год, поэтому в старых статьях вы встретите `@v4`. Свежий номер смотрите на странице действия.\n\n> Версию Python берите в кавычки: число 3.10 YAML прочитает как 3.1.\n\n### Порядок задач\nЗадачи идут **одновременно**. Чтобы одна ждала другую, пишут `needs`:\n```yaml\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo \"тесты\"\n  deploy:\n    needs: test\n    if: github.ref == 'refs/heads/main'\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo \"выкладка\"\n```\nЕсли `test` упадёт, `deploy` не запустится. Условие `if` пропускает задачу или шаг. Здесь `github.ref` — ветка или тег, из-за которых всё началось. Такие данные называют **контекстом**, а в обычных полях их подставляют записью `${{ … }}`.\n\nФайлы между задачами **не сохраняются**: у каждой свой компьютер.\n\n## События и фильтры\nЧастые события:\n- `push` — отправлены коммиты или тег;\n- `pull_request` — PR открыли или добавили в него коммиты;\n- `workflow_dispatch` — ручной запуск кнопкой;\n- `schedule` — по расписанию;\n- `workflow_call` — запуск из другого workflow.\n\n```yaml\non:\n  push:\n    branches: [main, \"release/**\"]\n    tags: [\"v*\"]\n  pull_request:\n    paths-ignore: [\"docs/**\", \"**.md\"]\n  schedule:\n    - cron: \"0 3 * * 1\"\n  workflow_dispatch:\n```\nФильтры уточняют событие: `branches` — ветки, `tags` — теги, `paths` — запускать, только если изменились эти файлы, `paths-ignore` — не запускать, если изменились только они. Звёздочка `*` не переходит через косую черту, а `**` переходит. Шаблон, который начинается со звёздочки, берут в кавычки.\n\nРасписание `cron` — пять полей: минута, час, день месяца, месяц, день недели. Наш пример — понедельник, 3:00 по времени **UTC**. Запуск может опоздать, а берётся файл из основной ветки.\n\nЛовушка: если проверка обязательна для слияния, а workflow отброшен фильтром `paths`, PR навсегда останется ждать результата. Для обязательных проверок фильтры путей лучше не ставить.\n\n### Лишние запуски\nВы отправили три коммита подряд — нужен только последний запуск. `concurrency` оставляет в группе один:\n```yaml\nconcurrency:\n  group: ci-${{ github.ref }}\n  cancel-in-progress: true\n```\nДля выкладки на сервер `cancel-in-progress` ставят `false`: обрывать её посередине опасно.\n\n## Матрица\n**Матрица** размножает задачу на все сочетания значений:\n```yaml\njobs:\n  test:\n    runs-on: ${{ matrix.os }}\n    strategy:\n      fail-fast: false\n      matrix:\n        os: [ubuntu-latest, windows-latest]\n        python: [\"3.12\", \"3.13\", \"3.14\"]\n        exclude:\n          - os: windows-latest\n            python: \"3.12\"\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: ${{ matrix.python }}\n      - run: python -m unittest\n```\nДве системы и три версии — шесть сочетаний, минус одно исключение — пять задач. Ключ `include`, наоборот, добавляет отдельное сочетание. По умолчанию первая упавшая задача отменяет остальные; `fail-fast: false` позволяет увидеть все результаты. Предел — 256 задач на запуск.\n\nНе раздувайте матрицу: каждая задача тратит минуты.\n\n## Кеш и артефакты\nИх часто путают. **Кеш** — чтобы работать быстрее: скачанные библиотеки пригодятся в следующий раз. **Артефакт** — результат, который нужен людям или другой задаче: сборка, отчёт.\n\n### Кеш\nДля Python достаточно одной строки:\n```yaml\n- uses: actions/setup-python@v7\n  with:\n    python-version: \"3.12\"\n    cache: pip\n```\nДля остального есть отдельное действие:\n```yaml\n- uses: actions/cache@v6\n  with:\n    path: ~/.cache/pip\n    key: pip-${{ runner.os }}-${{ hashFiles('requirements.txt') }}\n    restore-keys: pip-${{ runner.os }}-\n```\n`key` — имя кеша. Функция `hashFiles` считает хеш файла: изменились зависимости — изменился ключ, создастся новый кеш. Если точного ключа нет, `restore-keys` разрешает взять похожий по началу имени.\n\nКеш без обращений живёт 7 дней, а может исчезнуть и раньше. Поэтому сборка обязана работать и без него. Секреты в кеш не кладут.\n\n### Артефакты\n```yaml\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: ./build.sh\n      - uses: actions/upload-artifact@v7\n        with:\n          name: site\n          path: dist/\n          retention-days: 7\n  deploy:\n    needs: build\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/download-artifact@v8\n        with:\n          name: site\n          path: dist/\n```\nТак выкладывают **ровно то, что проверили**, а не собирают заново. Отчёт о тестах полезен именно при падении, поэтому шагу загрузки добавляют `if: always()` — «выполнить, даже если раньше была ошибка».\n\n## Секреты и окружения\nСекреты хранят в настройках репозитория, а в шаг передают через `env`:\n```yaml\njobs:\n  deploy:\n    runs-on: ubuntu-latest\n    environment:\n      name: production\n      url: https://notes.example.com\n    steps:\n      - uses: actions/checkout@v7\n      - run: ./deploy.sh\n        env:\n          TOKEN: ${{ secrets.DEPLOY_TOKEN }}\n```\nВ журнале значение заменится на `***`. Но если секрет изменить (например, закодировать), замена не сработает, поэтому не печатайте его вообще.\n\n**Окружение** (environment) — место выкладки: `staging` для проверки, `production` для людей. У него свои секреты и правила: кто должен нажать «одобрить», из каких веток можно выкладывать. Задача остановится и подождёт одобрения. В закрытых репозиториях часть этих правил есть только на платных тарифах.\n\nЗапускам из форков секреты не передаются: иначе чужой PR мог бы их украсть. Событие `pull_request_target` даёт секреты и чужим PR, поэтому новичкам лучше его не применять.\n\n## Права GITHUB_TOKEN\nДля каждой задачи GitHub создаёт временный ключ — `GITHUB_TOKEN`. Им можно скачать код, выпустить релиз, написать комментарий. Когда задача закончится, ключ перестанет работать.\n\nПравило безопасности: **сначала минимум, потом добавляем**.\n```yaml\npermissions:\n  contents: read\njobs:\n  release:\n    runs-on: ubuntu-latest\n    permissions:\n      contents: write\n    steps:\n      - uses: actions/checkout@v7\n      - run: gh release create \"$GITHUB_REF_NAME\" --generate-notes\n        env:\n          GH_TOKEN: ${{ github.token }}\n```\nВесь файл получает только чтение, а писать может одна задача. Как только вы указали хотя бы одно право, все остальные становятся `none`. Частые права: `contents`, `pull-requests`, `issues`, `packages`, `pages`, `id-token`.\n\n### Опасная подстановка\nЗаголовок PR пишет кто угодно. Если вставить его прямо в `run`, внутри может оказаться чужая команда, и runner её выполнит:\n```yaml\n# ОПАСНО: заголовок станет частью команды\n- run: echo \"${{ github.event.pull_request.title }}\"\n```\nБезопасный способ — передать значение через переменную окружения. Тогда оно останется просто текстом:\n```yaml\n- run: echo \"$TITLE\"\n  env:\n    TITLE: ${{ github.event.pull_request.title }}\n```\nИ ещё: чужое действие `@v1` автор может незаметно подменить. Действия не от GitHub указывайте полным хешем коммита, а версию пишите в комментарии:\n```yaml\n- uses: someone/action@8f4b7f84864484a7bf31766abe9204da3cbe65b3  # v1.2.0\n```\n\n## Переиспользуемые workflow\nОдин и тот же файл в десяти проектах трудно править. Вынесите его в **переиспользуемый** workflow с событием `workflow_call`:\n```yaml\n# .github/workflows/python-tests.yml\nname: Python tests\non:\n  workflow_call:\n    inputs:\n      python-version:\n        type: string\n        default: \"3.12\"\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: ${{ inputs.python-version }}\n      - run: python -m unittest\n```\nВызывают его **на уровне задачи**, а не шага, и `runs-on` там не нужен:\n```yaml\nname: CI\non: [pull_request]\njobs:\n  tests:\n    uses: ./.github/workflows/python-tests.yml\n    with:\n      python-version: \"3.13\"\n```\nИз другого репозитория адрес пишут так: `team/shared/.github/workflows/python-tests.yml@v1`. Секреты сами не передаются: их перечисляют в `secrets` или пишут `secrets: inherit` — «передать все».\n\n## Когда workflow не работает\n- Не запустился — проверьте папку, событие и фильтры. Ошибку в YAML покажет вкладка Actions.\n- Упал — откройте журнал упавшего шага: `gh run view 123456 --log-failed`.\n- «Файл не найден» — забыли `checkout` или файл остался в другой задаче.\n- «Resource not accessible by integration» — не хватает права в `permissions`.\n- Локально работает, а там нет — на runner чистая система: проверьте версии и зависимости.\n\n## Итоги\n- Workflow: события → задачи → шаги; задачи параллельны, порядок задаёт `needs`.\n- Матрица проверяет все сочетания, `exclude` убирает лишние.\n- Кеш ускоряет, артефакт передаёт результат.\n- Права — минимум: `contents: read` и точечные добавления.\n- Чужой текст передавайте через `env`, а не прямо в `run`.\n- Общие проверки выносят в `workflow_call`.",
  "tasks": [
   {
    "q": "Напишите первый workflow, который запускает тесты при каждом Pull Request.\n\nЧто нужно написать:\nФайл workflow: событие pull_request; одна задача test на ubuntu-latest; три шага по порядку — скачать код действием actions/checkout, установить Python 3.12 действием actions/setup-python, выполнить команду python -m unittest.",
    "lang": "yaml",
    "starter": "name: CI\non:\njobs:",
    "solution": "name: CI\non:\n  pull_request:\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: \"3.12\"\n      - run: python -m unittest",
    "method": "Сначала код, потом Python, потом тесты. Версию берём в кавычки, чтобы YAML не принял её за дробное число. Вместо v7 подойдёт любая действующая версия, но лучше брать свежую.",
    "tests": [
     {
      "check": "(y.on === \"pull_request\" || (Array.isArray(y.on) ? y.on.includes(\"pull_request\") : \"pull_request\" in y.on)) && y.jobs.test[\"runs-on\"] === \"ubuntu-latest\"",
      "label": "Запуск на pull_request, задача test на ubuntu-latest"
     },
     {
      "check": "(s => { const a = s.findIndex(x => /^actions\\/checkout@(v\\d|[0-9a-f]{40})/.test(x.uses || \"\")), b = s.findIndex(x => /^actions\\/setup-python@(v\\d|[0-9a-f]{40})/.test(x.uses || \"\") && String((x.with || {})[\"python-version\"]) === \"3.12\"); return a >= 0 && b > a; })(y.jobs.test.steps)",
      "label": "Сначала скачан код, потом установлен Python 3.12"
     },
     {
      "check": "(s => /^\\s*python3? -m unittest( discover)?( -v)?\\s*$/.test(s[s.length - 1].run || \"\"))(y.jobs.test.steps)",
      "label": "Последними запускаются тесты"
     }
    ]
   },
   {
    "q": "Настройте только события запуска. Проверка нужна при отправке в ветку main и в любые ветки, имя которых начинается с release/. Для Pull Request она нужна, кроме случаев, когда изменились только файлы в папке docs. Ещё нужна кнопка ручного запуска.\n\nЧто нужно написать:\nЧасть workflow — только ключ on с тремя событиями: push с фильтром веток, pull_request с фильтром путей, workflow_dispatch. Остальные ключи не нужны.",
    "lang": "yaml",
    "starter": "on:",
    "solution": "on:\n  push:\n    branches: [main, \"release/**\"]\n  pull_request:\n    paths-ignore: [\"docs/**\"]\n  workflow_dispatch:",
    "method": "Две звёздочки подходят и для release/1.0, и для release/1.0/fix. Фильтр paths-ignore отбросит запуск, только если изменения лежат в docs целиком. У события без настроек после двоеточия ничего не пишут.",
    "tests": [
     {
      "check": "[].concat(y.on.push.branches).includes(\"main\") && [].concat(y.on.push.branches).some(b => /^release\\/\\*{1,2}$/.test(b)) && [].concat(y.on.push.branches).length === 2",
      "label": "Отправка в main и release/"
     },
     {
      "check": "[].concat(y.on.pull_request[\"paths-ignore\"]).every(p => /^docs\\/\\*\\*(\\/\\*)?$/.test(p)) || (p => p.length === 2 && p[0] === \"**\" && /^!docs\\/\\*\\*$/.test(p[1]))([].concat(y.on.pull_request.paths))",
      "label": "Для Pull Request пропускается папка docs"
     },
     {
      "check": "\"workflow_dispatch\" in y.on && Object.keys(y.on).length === 3",
      "label": "Есть ручной запуск и нет лишних событий"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько задач создаст матрица. Каждая ось — это список значений, задачи создаются для всех сочетаний. Затем из них убирают исключения.\n\nВходные данные:\nВ первой строке — целое число k, количество осей (от 1 до 5). Дальше k строк: название оси и её значения через пробел (от 1 до 10 значений). В последней строке — целое число исключений (от 0 до 50); каждое исключение убирает ровно одно сочетание, и все исключения разные.\n\nВыходные данные:\nОдна строка: число задач. Если задач больше 256, вместо числа выведите «слишком много».",
    "lang": "python",
    "starter": "",
    "solution": "k = int(input())\ntotal = 1\nfor i in range(k):\n    parts = input().split()\n    total *= len(parts) - 1\ntotal -= int(input())\nif total > 256:\n    print(\"слишком много\")\nelse:\n    print(total)",
    "method": "Число сочетаний — произведение длин всех списков. Первое слово в строке — название оси, поэтому вычитаем единицу. Начальное значение произведения — 1, а не 0.",
    "tests": [
     {
      "input": "2\nos ubuntu windows\npython 3.12 3.13 3.14\n1",
      "expected": "5"
     },
     {
      "input": "1\nnode 22\n0",
      "expected": "1"
     },
     {
      "input": "3\na 1 2 3 4 5 6 7\nb 1 2 3 4 5 6 7\nc 1 2 3 4 5 6\n10",
      "expected": "слишком много"
     }
    ]
   },
   {
    "q": "Проверьте проект в двух системах и на двух версиях Python сразу. Сочетание windows-latest и 3.13 не нужно. Все задачи должны дойти до конца, даже если одна упала.\n\nЧто нужно написать:\nWorkflow с событием push и задачей test. Матрица: ось os со значениями ubuntu-latest и windows-latest, ось python со значениями 3.13 и 3.14 в кавычках; одно исключение; отключённый fail-fast. Система и версия Python берутся из матрицы. Шаги: скачать код, установить Python, выполнить python -m unittest.",
    "lang": "yaml",
    "starter": "name: Matrix\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7",
    "solution": "name: Matrix\non: push\njobs:\n  test:\n    runs-on: ${{ matrix.os }}\n    strategy:\n      fail-fast: false\n      matrix:\n        os: [ubuntu-latest, windows-latest]\n        python: [\"3.13\", \"3.14\"]\n        exclude:\n          - os: windows-latest\n            python: \"3.13\"\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: ${{ matrix.python }}\n      - run: python -m unittest",
    "method": "Значения осей доступны через контекст matrix. Версия в исключении тоже пишется в кавычках: оно должно точно совпасть со значением оси. Всего получится три задачи.",
    "tests": [
     {
      "check": "(s => s[\"fail-fast\"] === false && s.matrix.os.slice().sort().join() === \"ubuntu-latest,windows-latest\" && s.matrix.python.map(String).sort().join() === \"3.13,3.14\" && s.matrix.python.every(v => typeof v === \"string\"))(y.jobs.test.strategy)",
      "label": "Матрица из двух осей и fail-fast выключен"
     },
     {
      "check": "(e => e.length === 1 && e[0].os === \"windows-latest\" && String(e[0].python) === \"3.13\")(y.jobs.test.strategy.matrix.exclude)",
      "label": "Убрано ровно одно лишнее сочетание"
     },
     {
      "check": "/^\\$\\{\\{\\s*matrix\\.os\\s*\\}\\}$/.test(y.jobs.test[\"runs-on\"]) && y.jobs.test.steps.some(x => /^actions\\/setup-python@/.test(x.uses || \"\") && /^\\$\\{\\{\\s*matrix\\.python\\s*\\}\\}$/.test(x.with[\"python-version\"])) && y.jobs.test.steps.some(x => /python3? -m unittest/.test(x.run || \"\")) && y.jobs.test.steps.some(x => /^actions\\/checkout@/.test(x.uses || \"\"))",
      "label": "Система и версия взяты из матрицы, тесты запускаются"
     }
    ]
   },
   {
    "q": "Workflow выполняет скрипт build.sh, который создаёт папку dist. Сделайте так, чтобы библиотеки pip брались из кеша, а папка dist сохранялась для скачивания, даже если какой-то из прежних шагов упал.\n\nЧто нужно написать:\nWorkflow с событием push и задачей build на ubuntu-latest. Шаги: скачать код; установить Python 3.12 с кешем pip (средствами самого действия setup-python); выполнить ./build.sh; сохранить папку dist как артефакт с именем site на 7 дней, причём этот шаг выполняется всегда.",
    "lang": "yaml",
    "starter": "name: Build\non: push\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: \"3.12\"\n      - run: ./build.sh",
    "solution": "name: Build\non: push\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: \"3.12\"\n          cache: pip\n      - run: ./build.sh\n      - uses: actions/upload-artifact@v7\n        if: always()\n        with:\n          name: site\n          path: dist/\n          retention-days: 7",
    "method": "Кеш включается параметром cache. Условие if: always() ставят у самого шага, рядом с uses, а не внутри with. Артефакт сохраняют после сборки: раньше папки dist ещё нет.",
    "tests": [
     {
      "check": "y.jobs.build.steps.some(x => /^actions\\/setup-python@/.test(x.uses || \"\") && x.with.cache === \"pip\" && String(x.with[\"python-version\"]) === \"3.12\") && /^actions\\/checkout@/.test(y.jobs.build.steps[0].uses)",
      "label": "Включён кеш pip, код скачан"
     },
     {
      "check": "(s => { const a = s.findIndex(x => /build\\.sh/.test(x.run || \"\")), b = s.findIndex(x => /^actions\\/upload-artifact@(v\\d|[0-9a-f]{40})/.test(x.uses || \"\") && x.with.name === \"site\" && /^(\\.\\/)?dist(\\/|\\/\\*\\*)?$/.test(x.with.path) && Number(x.with[\"retention-days\"]) === 7); return a >= 0 && b > a; })(y.jobs.build.steps)",
      "label": "Папка dist сохраняется после сборки как site на 7 дней"
     },
     {
      "check": "y.jobs.build.steps.some(x => /^actions\\/upload-artifact@/.test(x.uses || \"\") && /^(\\$\\{\\{\\s*)?(always\\(\\)|!\\s*cancelled\\(\\))(\\s*\\}\\})?$/.test(String(x.if)))",
      "label": "Шаг сохранения выполняется всегда"
     }
    ]
   },
   {
    "q": "Напишите программу, которая показывает итог каждой задачи workflow с учётом зависимостей needs. Задача пропускается, если хотя бы одна из тех, кого она ждёт, упала или была пропущена.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Дальше n строк: имя задачи, её собственный результат (ok или fail), который получится при запуске, и имена задач, которых она ждёт, — всё через пробел. Ожидаемых задач может не быть; они всегда описаны выше.\n\nВыходные данные:\nn строк в том же порядке: имя, двоеточие, пробел и итог — success, failure или skipped.",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nstatus = {}\nfor i in range(n):\n    parts = input().split()\n    name = parts[0]\n    ready = True\n    for need in parts[2:]:\n        if status[need] != \"success\":\n            ready = False\n    if not ready:\n        status[name] = \"skipped\"\n    elif parts[1] == \"ok\":\n        status[name] = \"success\"\n    else:\n        status[name] = \"failure\"\n    print(name + \": \" + status[name])",
    "method": "Итоги храним в словаре. Перед запуском задачи смотрим всех, кого она ждёт. Пропуск передаётся дальше по цепочке: skipped — это тоже не success.",
    "tests": [
     {
      "input": "3\ntest ok\nbuild ok test\ndeploy fail build test",
      "expected": "test: success\nbuild: success\ndeploy: failure"
     },
     {
      "input": "4\nlint ok\ntest fail\nbuild ok test lint\ndeploy ok build",
      "expected": "lint: success\ntest: failure\nbuild: skipped\ndeploy: skipped"
     },
     {
      "input": "1\ntest ok",
      "expected": "test: success"
     }
    ]
   },
   {
    "q": "Задача печатает заголовок Pull Request. Сейчас любой человек может вписать в заголовок команду, и она выполнится. К тому же у workflow слишком широкие права. Исправьте файл.\n\nЧто нужно написать:\nИсправленный workflow. Права всего файла — только чтение содержимого репозитория. Заголовок передаётся в шаг через переменную окружения TITLE, а команда печатает эту переменную в двойных кавычках. Внутри run не должно остаться подстановок с двойными фигурными скобками.",
    "lang": "yaml",
    "starter": "name: Title\non: pull_request\npermissions: write-all\njobs:\n  show:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo \"${{ github.event.pull_request.title }}\"",
    "solution": "name: Title\non: pull_request\npermissions:\n  contents: read\njobs:\n  show:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo \"$TITLE\"\n        env:\n          TITLE: ${{ github.event.pull_request.title }}",
    "method": "GitHub подставляет значение в двойных фигурных скобках до запуска команды, поэтому чужой текст становится частью скрипта. Переменную окружения оболочка читает уже как данные. Право contents: read автоматически ставит остальным none.",
    "tests": [
     {
      "check": "y.permissions && Object.keys(y.permissions).length === 1 && y.permissions.contents === \"read\" && Object.values(y.jobs).every(j => !j.permissions || JSON.stringify(j.permissions) === '{\"contents\":\"read\"}')",
      "label": "Разрешено только чтение содержимого"
     },
     {
      "check": "[y, y.jobs.show].concat(y.jobs.show.steps).some(x => /^\\$\\{\\{\\s*github\\.event\\.pull_request\\.title\\s*\\}\\}$/.test((x.env || {}).TITLE || \"\"))",
      "label": "Заголовок передан через переменную TITLE"
     },
     {
      "check": "y.jobs.show.steps.every(x => !/\\$\\{\\{/.test(x.run || \"\")) && y.jobs.show.steps.some(x => /(echo|printf .*) \"\\$(TITLE|\\{TITLE\\})\"/.test(x.run || \"\"))",
      "label": "Команда печатает переменную, подстановок в run нет"
     }
    ]
   },
   {
    "q": "Добавьте выкладку на сервер после тестов. Она идёт только из ветки main, только после успешных тестов, в окружение production.\n\nЧто нужно написать:\nВ данный файл добавьте задачу deploy на ubuntu-latest: она ждёт задачу test; выполняется, только если github.ref — это ветка main; использует окружение production; скачивает код и запускает ./deploy.sh, получая секрет DEPLOY_TOKEN через переменную окружения TOKEN.",
    "lang": "yaml",
    "starter": "name: Deploy\non:\n  push:\npermissions:\n  contents: read\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: python -m unittest",
    "solution": "name: Deploy\non:\n  push:\npermissions:\n  contents: read\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: python -m unittest\n  deploy:\n    needs: test\n    if: github.ref == 'refs/heads/main'\n    runs-on: ubuntu-latest\n    environment: production\n    steps:\n      - uses: actions/checkout@v7\n      - run: ./deploy.sh\n        env:\n          TOKEN: ${{ secrets.DEPLOY_TOKEN }}",
    "method": "Полное имя ветки — refs/heads/main, в условии строку берут в одинарные кавычки. Код нужно скачать ещё раз: у задачи deploy свой чистый компьютер. Окружение позволяет потребовать одобрение человека.",
    "tests": [
     {
      "check": "[].concat(y.jobs.deploy.needs).includes(\"test\") && !!y.jobs.test && /^(\\$\\{\\{\\s*)?(github\\.ref\\s*==\\s*'refs\\/heads\\/main'|github\\.ref_name\\s*==\\s*'main'|'refs\\/heads\\/main'\\s*==\\s*github\\.ref)(\\s*\\}\\})?$/.test(String(y.jobs.deploy.if).trim())",
      "label": "Задача deploy ждёт test и работает только из main"
     },
     {
      "check": "y.jobs.deploy.environment === \"production\" || y.jobs.deploy.environment.name === \"production\"",
      "label": "Указано окружение production"
     },
     {
      "check": "(s => { const a = s.findIndex(x => /^actions\\/checkout@/.test(x.uses || \"\")), b = s.findIndex(x => /^(\\.\\/|bash |sh )\\.?\\/?deploy\\.sh$|^\\.\\/deploy\\.sh$/.test((x.run || \"\").trim())); const e = Object.assign({}, y.jobs.deploy.env, (s[b] || {}).env); return a >= 0 && b > a && /^\\$\\{\\{\\s*secrets\\.DEPLOY_TOKEN\\s*\\}\\}$/.test(e.TOKEN || \"\"); })(y.jobs.deploy.steps)",
      "label": "Код скачан, скрипт получает секрет через TOKEN"
     }
    ]
   },
   {
    "q": "При отправке тега вида v1.2.3 должен сам появляться релиз на GitHub. Право записи дайте только той задаче, которой оно нужно.\n\nЧто нужно написать:\nWorkflow: событие push только для тегов, начинающихся с буквы v; права всего файла — только чтение содержимого; задача release на ubuntu-latest со своим правом записи содержимого. Её шаги: скачать код; выполнить gh release create \"$GITHUB_REF_NAME\" --generate-notes, передав встроенный токен через переменную GH_TOKEN.",
    "lang": "yaml",
    "starter": "name: Release\non:",
    "solution": "name: Release\non:\n  push:\n    tags: [\"v*\"]\npermissions:\n  contents: read\njobs:\n  release:\n    runs-on: ubuntu-latest\n    permissions:\n      contents: write\n    steps:\n      - uses: actions/checkout@v7\n      - run: gh release create \"$GITHUB_REF_NAME\" --generate-notes\n        env:\n          GH_TOKEN: ${{ github.token }}",
    "method": "Если указать у push только tags, отправка веток workflow не запустит. Переменную GITHUB_REF_NAME runner задаёт сам: в ней имя тега. Релиз — это запись, поэтому задаче нужно contents: write. Токен можно взять и как secrets.GITHUB_TOKEN.",
    "tests": [
     {
      "check": "Object.keys(y.on).join() === \"push\" && Object.keys(y.on.push).join() === \"tags\" && [].concat(y.on.push.tags).every(t => /^v(\\*|\\[0-9\\])/.test(t))",
      "label": "Запуск только по тегам на букву v"
     },
     {
      "check": "y.permissions.contents === \"read\" && Object.keys(y.permissions).length === 1 && y.jobs.release.permissions.contents === \"write\" && Object.keys(y.jobs.release.permissions).length === 1",
      "label": "Общее право — чтение, запись только у задачи release"
     },
     {
      "check": "(j => j.steps.some(x => /gh release create \"?\\$\\{?GITHUB_REF_NAME\\}?\"? .*--generate-notes/.test(x.run || \"\") && /^\\$\\{\\{\\s*(github\\.token|secrets\\.GITHUB_TOKEN)\\s*\\}\\}$/.test(Object.assign({}, y.env, j.env, x.env).GH_TOKEN || \"\")) && j.steps.some(x => /^actions\\/checkout@/.test(x.uses || \"\")))(y.jobs.release)",
      "label": "Релиз создаётся командой gh со встроенным токеном"
     }
    ]
   },
   {
    "q": "Вынесите тесты в переиспользуемый workflow и вызовите его.\n\nЧто нужно написать:\nДва файла в одном ответе, разделённые строкой из трёх дефисов. Первый — .github/workflows/tests.yml: событие workflow_call с параметром python-version типа string и значением по умолчанию 3.12 (в кавычках); задача test на ubuntu-latest скачивает код, ставит Python версии из параметра и выполняет python -m unittest. Второй — workflow с событием pull_request и задачей call, которая вызывает первый файл из этого же репозитория с версией 3.14.",
    "lang": "yaml",
    "starter": "name: Tests\non:\n  workflow_call:\n---\nname: CI\non: pull_request",
    "solution": "name: Tests\non:\n  workflow_call:\n    inputs:\n      python-version:\n        type: string\n        default: \"3.12\"\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: ${{ inputs.python-version }}\n      - run: python -m unittest\n---\nname: CI\non: pull_request\njobs:\n  call:\n    uses: ./.github/workflows/tests.yml\n    with:\n      python-version: \"3.14\"",
    "method": "Значение параметра читают через контекст inputs. Вызов стоит на уровне задачи: uses вместо runs-on и steps. Адрес внутри своего репозитория начинается с ./ и не имеет версии после знака @.",
    "tests": [
     {
      "check": "(i => i.type === \"string\" && i.default === \"3.12\")(docs[0].on.workflow_call.inputs[\"python-version\"])",
      "label": "Первый файл описывает параметр"
     },
     {
      "check": "(s => s.some(x => /^actions\\/checkout@/.test(x.uses || \"\")) && s.some(x => /^actions\\/setup-python@/.test(x.uses || \"\") && /^\\$\\{\\{\\s*inputs\\.python-version\\s*\\}\\}$/.test(x.with[\"python-version\"])) && s.some(x => /python3? -m unittest/.test(x.run || \"\")))(docs[0].jobs.test.steps)",
      "label": "Версия Python берётся из параметра, тесты запускаются"
     },
     {
      "check": "docs.length === 2 && JSON.stringify(docs[1].on).includes(\"pull_request\") && (j => j.uses === \"./.github/workflows/tests.yml\" && String(j.with[\"python-version\"]) === \"3.14\" && !j.steps && !j[\"runs-on\"])(docs[1].jobs.call)",
      "label": "Второй файл вызывает первый на уровне задачи"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Где должны лежать файлы workflow?",
    "o": [
     "В папке .git/workflows",
     "В корне проекта",
     "В папке .github/workflows",
     "В настройках аккаунта"
    ],
    "a": 2,
    "e": "GitHub ищет файлы только в папке .github/workflows."
   },
   {
    "q": "Как идут задачи одного workflow, если needs не указан?",
    "o": [
     "Одновременно",
     "По алфавиту",
     "По порядку в файле",
     "По одной в день"
    ],
    "a": 0,
    "e": "Порядок появляется только там, где есть needs."
   },
   {
    "q": "Почему в задаче deploy нет файлов, собранных в задаче build?",
    "o": [
     "Их удалил checkout",
     "У каждой задачи свой чистый компьютер",
     "Они попали в кеш",
     "Файлы видны только через час"
    ],
    "a": 1,
    "e": "Результат передают артефактом: upload-artifact и download-artifact."
   },
   {
    "q": "Сколько задач даст матрица: 3 версии Python, 2 системы и 1 исключение?",
    "o": [
     "3",
     "4",
     "5",
     "6"
    ],
    "a": 2,
    "e": "Три умножить на два — шесть, минус одно исключение."
   },
   {
    "q": "Чем кеш отличается от артефакта?",
    "o": [
     "Кеш видят только владельцы",
     "Артефакт удаляется сразу",
     "Кеш ускоряет работу, артефакт хранит результат",
     "Ничем, это одно и то же"
    ],
    "a": 2,
    "e": "Без кеша всё должно работать, только медленнее."
   },
   {
    "q": "Что означает permissions: contents: read в начале файла?",
    "o": [
     "Читать можно только README",
     "Секреты станут видны всем",
     "Токен может лишь читать репозиторий",
     "Workflow запускает только владелец"
    ],
    "a": 2,
    "e": "Остальные права при этом становятся none."
   },
   {
    "q": "Почему опасно писать заголовок PR прямо в run?",
    "o": [
     "Заголовок бывает слишком длинным",
     "В нём может быть чужая команда",
     "GitHub не разрешает кириллицу",
     "Заголовок виден всем"
    ],
    "a": 1,
    "e": "Текст подставляется до запуска и становится частью скрипта. Передавайте его через env."
   },
   {
    "q": "Когда выполнится шаг с условием if: always()?",
    "o": [
     "Только в ветке main",
     "Даже если прежний шаг упал",
     "Только после успешных шагов",
     "Каждый день по расписанию"
    ],
    "a": 1,
    "e": "Так сохраняют отчёты, которые нужнее всего именно при ошибке."
   },
   {
    "q": "По какому времени работает расписание cron?",
    "o": [
     "По времени владельца",
     "По времени Москвы",
     "По времени последнего коммита",
     "По времени UTC"
    ],
    "a": 3,
    "e": "Переведите нужный час в UTC. Запуск может немного опоздать."
   },
   {
    "q": "Как вызвать переиспользуемый workflow?",
    "o": [
     "Командой run в шаге",
     "Ключом uses на уровне задачи",
     "Событием schedule",
     "Командой git submodule"
    ],
    "a": 1,
    "e": "Вместо runs-on и steps у задачи стоит uses, а параметры передают через with."
   }
  ]
 },
 {
  "id": "git-5-5",
  "body": "## От чего защищаемся\nРепозиторий — это и код, и ключ к вашему серверу: всё, что попало в основную ветку, скоро окажется у пользователей. Поэтому защищаются от четырёх бед: кто-то выдаёт себя за вас; пароль попал в историю; в библиотеке нашли дыру; один человек случайно или нарочно ломает `main`. Для каждой беды есть свой инструмент, и большинство включается за минуты.\n\n## Подпись коммитов\nИмя автора в коммите — просто текст из настроек. Любой может написать чужое:\n```bash\ngit config user.name \"Директор компании\"\n```\nGit поверит. **Подпись** решает проблему: коммит подписывают закрытым ключом, который есть только у вас, а все остальные проверяют открытым. Подменить коммит, сохранив подпись, нельзя. На GitHub такой коммит получает зелёную метку **Verified**.\n\nПодпись говорит, **кто** сделал коммит и что его не меняли. Она не говорит, что код хороший.\n\n### Подпись ключом SSH\nЭто самый простой способ, он работает с Git 2.34. Подойдёт тот же вид ключа, что и для `git push`:\n```bash\nssh-keygen -t ed25519 -C anna@example.com\ngit config --global gpg.format ssh\ngit config --global user.signingkey ~/.ssh/id_ed25519.pub\ngit config --global commit.gpgsign true\ngit config --global tag.gpgSign true\n```\nЧто здесь сделано: подписи переключены на SSH, указан ключ, включена подпись всех коммитов и всех аннотированных тегов. Разовая подпись без последних двух строк — `git commit -S -m \"…\"` и `git tag -s v1.0.0 -m \"…\"`.\n\nЧтобы появилась метка Verified, добавьте открытый ключ на GitHub: **Settings → SSH and GPG keys → New SSH key**, вид ключа — **Signing Key**. Если этим же ключом вы отправляете код, его добавляют дважды: один раз для входа, второй — для подписи. Почта в коммите должна быть подтверждена в вашем аккаунте.\n\n### Подпись ключом GPG\n**GPG** — более старый способ, его ключи умеют истекать и отзываться:\n```bash\ngpg --full-generate-key\ngpg --list-secret-keys --keyid-format=long\n# sec   ed25519/68059BDDA5988132 2026-12-31 [SC] [expires: 2027-12-31]\ngit config --global user.signingkey 68059BDDA5988132\ngit config --global commit.gpgsign true\ngpg --armor --export 68059BDDA5988132\n```\nИдентификатор ключа стоит после косой черты. Последняя команда печатает открытый ключ, его вставляют на GitHub. Настройку `gpg.format` менять не нужно: GPG и так стоит по умолчанию.\n\n### Проверка\n```bash\ngit log --show-signature -1\n# Good \"git\" signature for anna@example.com with ED25519 key SHA256:rGXM...\ngit verify-commit HEAD\ngit tag -v v1.0.0\ngit log --format='%h %G? %s'\n# eb609dc N без подписи\n# b87253c G с подписью\n```\nБуква `G` — хорошая подпись, `N` — подписи нет, `B` — подпись плохая. Для проверки SSH-подписей на своём компьютере нужен список доверенных ключей:\n```bash\necho \"anna@example.com $(cat ~/.ssh/id_ed25519.pub)\" >> ~/.ssh/allowed_signers\ngit config --global gpg.ssh.allowedSignersFile ~/.ssh/allowed_signers\n```\nБез него Git напишет `allowedSignersFile needs to be configured`. Это не значит, что подпись плохая: Git просто не знает, кому верить.\n\n> Коммит после rebase создаётся заново, поэтому прежняя подпись к нему не относится: подписать должен тот, кто делал rebase.\n\n## Утёкший секрет: что делать\n**Секрет** — пароль, токен, закрытый ключ, строка подключения к базе. Программы-роботы просматривают новые коммиты на GitHub постоянно и находят ключи за минуты. Поэтому порядок действий важнее аккуратности:\n- **Отозвать.** Сразу отключите токен или смените пароль там, где его выдали. С этого момента украденное бесполезно.\n- **Проверить.** Посмотрите в журналах сервиса, не пользовался ли им кто-то чужой.\n- **Заменить.** Выпустите новый секрет и передайте его программе безопасно: через переменную окружения или хранилище секретов.\n- **Вычистить.** Уберите секрет из файлов, а при необходимости и из истории (`git filter-repo` из прошлого урока).\n- **Предупредить повторение.** Добавьте файл в `.gitignore`, включите проверки.\n\nСамая частая ошибка — удалить строку новым коммитом и успокоиться. Секрет остался в старом коммите, в форках и у тех, кто успел скачать. Вторая ошибка — начать с чистки истории: пока вы её чистите, ключ работает.\n\nГде именно утекло, покажет поиск по истории всех веток:\n```bash\ngit log --all --oneline -S \"example-secret-1\"\n# b1cd40b Удалить .env\n# 52dfce1 Добавить настройки\n```\nКлюч `-S` находит коммиты, где строка появилась или исчезла. Нижний в списке — виновник.\n\n### Как хранить правильно\nФайл с секретами лежит только на вашем компьютере, а в репозитории — образец без значений:\n```bash\ngit rm --cached .env\necho \".env\" >> .gitignore\ngit add .gitignore .env.example\ngit commit -m \"chore: не хранить .env\"\n```\nКлюч `--cached` убирает файл из Git, но оставляет на диске. Напомним: `.gitignore` не действует на файл, который Git уже отслеживает, поэтому без первой команды ничего не изменится.\n\nПрограмма читает секрет из окружения, а при его отсутствии честно останавливается. Смоделируем это словарём:\n```python\nenv = {\"PORT\": \"8000\"}\ntoken = env.get(\"API_TOKEN\")\nif token is None:\n    print(\"Нет API_TOKEN, запуск невозможен\")\n# Нет API_TOKEN, запуск невозможен\n```\nЗапасного значения «на всякий случай» в коде быть не должно: оно тоже станет секретом, который все видят.\n\n## Secret scanning\n**Secret scanning** — GitHub сам ищет в репозитории строки, похожие на ключи известных сервисов, во всей истории. Для открытых репозиториев это бесплатно. Нашёл — появится предупреждение на вкладке Security, а о некоторых ключах GitHub сразу сообщит сервису, и тот может отключить их сам.\n\n**Push protection** — следующая ступень: `push` с секретом отклоняется, и утечки не происходит. Вы уже видели такое сообщение в обзорном уроке. Правильный ответ на него — убрать секрет из коммита (например, `git commit --amend`, если коммит последний), а не нажимать «всё равно отправить».\n\nОбе функции включаются в настройках репозитория, в разделе безопасности кода. Но они знают не все виды секретов: пароль вида `qwerty123` не похож ни на что. Поэтому добавьте проверку и у себя, например хук gitleaks для инструмента pre-commit:\n```yaml\nrepos:\n  - repo: https://github.com/gitleaks/gitleaks\n    rev: v8.30.1\n    hooks:\n      - id: gitleaks\n```\n\n## Dependabot\nВаш проект состоит из чужих библиотек, и в них находят уязвимости. **Dependabot** делает три вещи:\n- **alerts** — предупреждает, что в вашей версии библиотеки есть известная дыра;\n- **security updates** — сам открывает PR с исправленной версией;\n- **version updates** — по расписанию предлагает свежие версии, даже если дыр нет.\n\nПервые две включаются в настройках. Для третьей нужен файл `.github/dependabot.yml`:\n```yaml\nversion: 2\nupdates:\n  - package-ecosystem: pip\n    directory: \"/\"\n    schedule:\n      interval: weekly\n    open-pull-requests-limit: 5\n    groups:\n      minor-and-patch:\n        update-types: [minor, patch]\n  - package-ecosystem: github-actions\n    directory: \"/\"\n    schedule:\n      interval: monthly\n```\nРазберём ключи:\n- `version: 2` — версия формата, всегда 2;\n- `package-ecosystem` — что обновлять: `pip`, `npm`, `docker`, `github-actions` и другие;\n- `directory` — где лежит файл зависимостей;\n- `interval` — как часто: `daily`, `weekly`, `monthly`;\n- `groups` — собрать мелкие обновления в один PR, чтобы не утонуть в десятках.\n\nPR от Dependabot — обычный PR. Вливать его можно, когда прошли тесты, а большие обновления — после чтения списка изменений.\n\n## Правила веток\nПравила ветки превращают договорённости в замки. На GitHub это **Rulesets**: Settings → Rules → Rulesets. Есть и более старый вид — Branch protection rules. Набор правил для `main`, с которого стоит начать:\n- **Require a pull request before merging** — в ветку попадают только через PR, минимум одно одобрение;\n- **Dismiss stale pull request approvals** — новый коммит в PR снимает старые одобрения. Иначе можно получить «да», а потом дописать что угодно;\n- **Require status checks to pass** — тесты зелёные;\n- **Block force pushes** и **Restrict deletions** — историю не переписать, ветку не удалить;\n- **Require signed commits** — если в команде подписывают коммиты.\n\nНесколько наборов складываются: действует самое строгое требование. Если один требует одного одобрения, а другой — двух, нужно два. Такой же набор сделайте для тегов `v*`, чтобы выпущенную версию нельзя было подменить.\n\nВ списке **Bypass** указывают, кому можно обойти правила. Чем он короче, тем лучше: администратор ошибается так же, как все. В бесплатном тарифе правила веток работают для открытых репозиториев, для закрытых нужен платный.\n\n## Доступы и роли\n**Принцип наименьших прав**: каждому — ровно столько, сколько нужно для работы. В репозитории организации пять ролей, каждая включает предыдущую:\n- **Read** — читать код, открывать задачи и обсуждать;\n- **Triage** — ещё управлять задачами и PR: метки, закрытие;\n- **Write** — ещё отправлять ветки и вливать PR;\n- **Maintain** — ещё часть настроек репозитория, без опасных действий;\n- **Admin** — всё, включая доступы, правила и удаление.\n\nРазработчику обычно хватает Write, переводчику или тестировщику — Triage. Роли удобнее выдавать **командам**, а не людям: человек сменил отдел — его убрали из команды, и доступ пропал везде.\n\nЕщё пять привычек:\n- включите двухфакторный вход и потребуйте его от всей организации;\n- берите **fine-grained** токены: на один репозиторий, с нужными правами и сроком;\n- программе для чтения одного репозитория дайте **deploy key**, а не личный ключ сотрудника;\n- раз в квартал просматривайте список людей, ключей и приложений;\n- при уходе человека закройте доступ в тот же день и смените общие секреты.\n\nДля чужих исследователей положите в проект файл `SECURITY.md`: куда сообщить об уязвимости. Писать о ней в открытую задачу нельзя.\n\n## Итоги\n- Подпись доказывает авторство: `gpg.format ssh`, `user.signingkey`, `commit.gpgsign true`.\n- Утёк секрет — сначала отозвать, потом всё остальное.\n- `.env` не хранят в Git; образец `.env.example` — хранят.\n- Push protection не пускает секреты, Dependabot следит за библиотеками.\n- Правила ветки: PR, одобрение, тесты, запрет force push.\n- Права выдают минимальные и регулярно пересматривают.",
  "tasks": [
   {
    "q": "Настройте подпись коммитов ключом SSH для всех своих проектов. Открытый ключ лежит в файле ~/.ssh/id_ed25519.pub.\n\nЧто нужно написать:\nТри команды git config с ключом --global: переключить подписи на формат ssh; указать файл ключа; включить подпись всех коммитов.",
    "lang": "bash",
    "starter": "",
    "solution": "git config --global gpg.format ssh\ngit config --global user.signingkey ~/.ssh/id_ed25519.pub\ngit config --global commit.gpgsign true",
    "method": "Без первой настройки Git будет искать ключ GPG. Указываем открытый ключ (.pub): закрытый Git найдёт рядом. Последняя настройка избавляет от ключа -S в каждом коммите.",
    "tests": [
     {
      "check": "cmd(\"git\", c => /^config (set )?--global gpg\\.format ssh$/i.test(c.pos.join(\" \")))",
      "label": "Формат подписи — ssh"
     },
     {
      "check": "cmd(\"git\", c => /^config (set )?--global user\\.signingkey (~|\\$HOME|\\$\\{HOME\\}|\\/\\S+)\\/\\.ssh\\/id_ed25519\\.pub$/i.test(c.pos.join(\" \")))",
      "label": "Указан файл открытого ключа"
     },
     {
      "check": "cmd(\"git\", c => /^config (set )?--global commit\\.gpgsign (true|1|yes|on)$/i.test(c.pos.join(\" \")))",
      "label": "Подпись включена для всех коммитов"
     }
    ]
   },
   {
    "q": "Токен от платёжного сервиса попал в открытый репозиторий. Расставьте действия в правильном порядке:\n1 — убрать токен из истории программой git filter-repo;\n2 — отозвать токен в платёжном сервисе;\n3 — выпустить новый токен и передать программе через переменную окружения;\n4 — проверить журналы сервиса: не пользовались ли токеном чужие.\n\nЧто нужно написать:\nЧетыре номера через пробел в том порядке, который дан в уроке.",
    "lang": "text",
    "starter": "",
    "solution": "2 4 3 1",
    "method": "Пока токен действует, им можно воспользоваться, поэтому первым делом его отзывают. Затем оценивают ущерб, возвращают программу к работе и только потом спокойно чистят историю.",
    "tests": [
     {
      "check": "(a => a.length === 4 && new Set(a).size === 4)(lines.join(\" \").match(/[1-4]/g) || [])",
      "label": "Указаны четыре разных номера"
     },
     {
      "check": "/^2/.test(lines.join(\"\").replace(/\\D/g, \"\")) && /1$/.test(lines.join(\"\").replace(/\\D/g, \"\"))",
      "label": "Первое действие верное, чистка истории — последняя"
     },
     {
      "check": "lines.join(\"\").replace(/\\D/g, \"\") === \"2431\"",
      "label": "Весь порядок верный"
     }
    ]
   },
   {
    "q": "Файл .env с паролями уже попал в коммит. Пароли вы сменили. Перестаньте хранить файл в Git, но оставьте его на диске.\n\nЧто нужно написать:\nКоманды по порядку: убрать .env из-под наблюдения Git, не удаляя с диска; дописать строку .env в файл .gitignore; добавить .gitignore в индекс; сделать коммит с сообщением «chore: не хранить .env».",
    "lang": "bash",
    "starter": "git rm .env",
    "solution": "git rm --cached .env\necho \".env\" >> .gitignore\ngit add .gitignore\ngit commit -m \"chore: не хранить .env\"",
    "method": "Без --cached файл удалится и с диска. Два знака >> дописывают строку в конец, а один знак > стёр бы прежний .gitignore. В старых коммитах файл остался, поэтому пароли обязательно меняют.",
    "tests": [
     {
      "check": "cmd(\"git\", c => /^rm (--cached (-- )?(\\.\\/)?\\.env|(\\.\\/)?\\.env --cached)$/.test(c.pos.join(\" \"))) && !cmd(\"rm\") && cmds.filter(c => c.name === \"git\" && c.pos[0] === \"rm\").length === 1",
      "label": "Файл убран из Git, но остался на диске"
     },
     {
      "check": "cmd(\"echo\", c => /^\\/?\\.env ?>> ?(\\.\\/)?\\.gitignore$/.test(c.pos.join(\" \"))) || cmd(\"printf\", c => />> ?(\\.\\/)?\\.gitignore$/.test(c.pos.join(\" \")) && /\\.env/.test(c.pos[0]))",
      "label": "Строка дописана в .gitignore, прежнее содержимое цело"
     },
     {
      "check": "order(cmds.findIndex(c => />>/.test(c.text)), at(\"git\", c => /^(add|stage) ((\\.\\/)?\\.gitignore|\\.|-A|--all)$/.test(c.pos.join(\" \"))), at(\"git\", c => /^commit (-m |--message[= ])chore: не хранить \\.env$/.test(c.pos.join(\" \"))))",
      "label": ".gitignore добавлен, затем сделан коммит"
     }
    ]
   },
   {
    "q": "Проверьте, где в истории побывал ключ example-secret-1 и нет ли его в текущих файлах.\n\nЧто нужно написать:\nДве команды. Первая ищет по всем веткам коммиты, где строка example-secret-1 появилась или исчезла, и выводит их коротко, по одному в строке. Вторая ищет эту же строку в отслеживаемых файлах текущей версии средствами Git.",
    "lang": "bash",
    "starter": "",
    "solution": "git log --all --oneline -S \"example-secret-1\"\ngit grep \"example-secret-1\"",
    "method": "Ключ -S смотрит на число вхождений строки в каждом коммите, поэтому находит и добавление, и удаление. Ключ --all нужен, чтобы не пропустить другие ветки. Пустой ответ git grep говорит только о текущей версии, а не об истории.",
    "tests": [
     {
      "check": "cmd(\"git\", c => c.pos[0] === \"log\" && /-S ?example-secret-1( |$)/.test(c.pos.join(\" \")))",
      "label": "Поиск по истории с ключом -S"
     },
     {
      "check": "cmd(\"git\", c => c.pos[0] === \"log\" && c.pos.some(x => x === \"--all\" || x === \"--branches\") && c.pos.some(x => /^--(oneline|format=oneline|pretty=oneline)$/.test(x)))",
      "label": "Просмотрены все ветки, вывод короткий"
     },
     {
      "check": "cmd(\"git\", c => c.pos[0] === \"grep\" && c.pos.includes(\"example-secret-1\"))",
      "label": "Проверены текущие файлы через git grep"
     }
    ]
   },
   {
    "q": "Напишите простой сканер секретов для хука. Он смотрит только на добавленные строки: они начинаются с одного знака «+». Строка подозрительна, если в ней (без учёта регистра) есть слово password, token или secret, а после него где-нибудь дальше стоит знак «=».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 200). Дальше n строк вывода git diff длиной до 200 символов; каждая начинается со знака «+», «-» или другого непустого символа. Строка, которая начинается с «+++», — заголовок файла, её пропускают.\n\nВыходные данные:\nНомера подозрительных строк (счёт с 1) по одному в строке. Если их нет — слово «чисто».",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nwords = [\"password\", \"token\", \"secret\"]\nfound = False\nfor number in range(1, n + 1):\n    line = input()\n    if not line.startswith(\"+\") or line.startswith(\"+++\"):\n        continue\n    text = line.lower()\n    bad = False\n    for word in words:\n        place = text.find(word)\n        if place != -1 and \"=\" in text[place:]:\n            bad = True\n    if bad:\n        print(number)\n        found = True\nif not found:\n    print(\"чисто\")",
    "method": "Удалённые строки новой утечки не создают, поэтому смотрим только на плюсы. Находим место слова и ищем знак равенства в остатке строки. Флаг bad нужен, чтобы строка с двумя словами напечаталась один раз.",
    "tests": [
     {
      "input": "5\n+++ b/config.py\n+DB_PASSWORD = \"qwerty\"\n-api_token = \"abc\"\n+print(\"token получен\")\n+secret_token = \"xyz\"",
      "expected": "2\n5"
     },
     {
      "input": "2\n+x = 1\n-password = \"1\"",
      "expected": "чисто"
     },
     {
      "input": "3\n+total = count of tokens\n+++ token = file\n+API_Token=1",
      "expected": "3"
     }
    ]
   },
   {
    "q": "Попросите Dependabot следить за проектом: раз в неделю — за библиотеками Python, раз в месяц — за действиями GitHub Actions. Файлы зависимостей лежат в корне.\n\nЧто нужно написать:\nФайл .github/dependabot.yml второй версии формата с двумя обновлениями: pip каждую неделю и github-actions каждый месяц. Для pip разрешите не больше 3 открытых PR.",
    "lang": "yaml",
    "starter": "version: 2\nupdates:",
    "solution": "version: 2\nupdates:\n  - package-ecosystem: pip\n    directory: \"/\"\n    schedule:\n      interval: weekly\n    open-pull-requests-limit: 3\n  - package-ecosystem: github-actions\n    directory: \"/\"\n    schedule:\n      interval: monthly",
    "method": "updates — список, каждый элемент начинается с дефиса. Ключ interval лежит внутри schedule. Для github-actions указывают корень: папку .github/workflows Dependabot найдёт сам.",
    "tests": [
     {
      "check": "y.version === 2 && y.updates.length === 2 && y.updates.every(u => u.directory === \"/\" || (Array.isArray(u.directories) && u.directories.includes(\"/\")))",
      "label": "Вторая версия формата и два обновления"
     },
     {
      "check": "y.updates.some(u => u[\"package-ecosystem\"] === \"pip\" && u.schedule.interval === \"weekly\" && u[\"open-pull-requests-limit\"] === 3)",
      "label": "Библиотеки Python — раз в неделю, не больше 3 PR"
     },
     {
      "check": "y.updates.some(u => u[\"package-ecosystem\"] === \"github-actions\" && u.schedule.interval === \"monthly\")",
      "label": "Действия GitHub Actions — раз в месяц"
     }
    ]
   },
   {
    "q": "Выпускается версия 2.0.0. Проверьте подпись последнего коммита, поставьте подписанный тег и убедитесь, что подпись тега верна. Автоматическая подпись тегов не включена.\n\nЧто нужно написать:\nЧетыре команды: показать последний коммит в журнале вместе с проверкой подписи; создать подписанный тег v2.0.0 с сообщением «Версия 2.0.0»; проверить подпись тега; отправить этот тег на origin.",
    "lang": "bash",
    "starter": "",
    "solution": "git log --show-signature -1\ngit tag -s v2.0.0 -m \"Версия 2.0.0\"\ngit tag -v v2.0.0\ngit push origin v2.0.0",
    "method": "Ключ -s создаёт аннотированный тег с подписью, а -a — без подписи. Маленькая -v у git tag означает verify, проверку. Тег сам на сервер не попадает, его отправляют отдельно.",
    "tests": [
     {
      "check": "cmd(\"git\", c => (c.pos[0] === \"log\" && c.pos.includes(\"--show-signature\") && /(^| )(-1|-n ?1|--max-count=1)( |$)/.test(c.pos.join(\" \"))) || /^show --show-signature/.test(c.pos.join(\" \")))",
      "label": "Подпись последнего коммита показана"
     },
     {
      "check": "cmd(\"git\", c => c.pos[0] === \"tag\" && c.pos.some(x => x === \"-s\" || x === \"--sign\") && c.pos.includes(\"v2.0.0\") && /(-m |--message[= ])Версия 2\\.0\\.0/.test(c.pos.join(\" \")))",
      "label": "Создан подписанный тег с сообщением"
     },
     {
      "check": "order(at(\"git\", c => c.pos[0] === \"tag\" && c.pos.some(x => x === \"-s\" || x === \"--sign\")), at(\"git\", c => /^(tag (-v|--verify)|verify-tag( -v)?) v2\\.0\\.0$/.test(c.pos.join(\" \"))), at(\"git\", c => /^push origin (tag )?(refs\\/tags\\/)?v2\\.0\\.0$/.test(c.pos.join(\" \"))))",
      "label": "Тег проверен и после этого отправлен"
     }
    ]
   },
   {
    "q": "Подберите человеку наименьшую роль, которой хватит для его работы. Роли по возрастанию: read, triage, write, maintain, admin; каждая включает возможности предыдущих. Действия: view и issue доступны с роли read; label и close — с triage; push и merge — с write; settings — с maintain; access и delete — с admin.\n\nВходные данные:\nОдна строка — названия нужных действий через пробел (от 1 до 20, только из списка выше).\n\nВыходные данные:\nОдна строка — название роли.",
    "lang": "python",
    "starter": "",
    "solution": "roles = [\"read\", \"triage\", \"write\", \"maintain\", \"admin\"]\nneed = {\n    \"view\": 0, \"issue\": 0,\n    \"label\": 1, \"close\": 1,\n    \"push\": 2, \"merge\": 2,\n    \"settings\": 3,\n    \"access\": 4, \"delete\": 4\n}\nlevel = 0\nfor action in input().split():\n    if need[action] > level:\n        level = need[action]\nprint(roles[level])",
    "method": "Роли упорядочены, поэтому каждому действию сопоставляем номер роли и берём наибольший. Это и есть принцип наименьших прав: меньше нельзя, больше не нужно.",
    "tests": [
     {
      "input": "view push issue",
      "expected": "write"
     },
     {
      "input": "issue view",
      "expected": "read"
     },
     {
      "input": "merge delete label",
      "expected": "admin"
     }
    ]
   },
   {
    "q": "Защитите основную ветку своего учебного репозитория (выполняется в браузере и терминале, проверяется вручную).\n\nЧто сделать:\n1) В открытом репозитории на GitHub зайдите в Settings → Rules → Rulesets и создайте новый набор для веток. Состояние — Active, цель — основная ветка.\n2) Включите Restrict deletions, Block force pushes и Require a pull request before merging с одним одобрением и снятием старых одобрений.\n3) В терминале сделайте пустой коммит прямо в main: git commit --allow-empty -m \"проверка защиты\". Выполните git push.\n4) Верните локальную ветку: git reset --hard origin/main.\n\nРезультат:\nСервер отклонил push и перечислил нарушенные правила. На GitHub нового коммита нет. После reset ветка main совпадает с origin/main.",
    "lang": "bash",
    "starter": "",
    "solution": "git switch main\ngit commit --allow-empty -m \"проверка защиты\"\ngit push\ngit reset --hard origin/main",
    "method": "Если push прошёл, проверьте состояние набора (Active, а не Disabled), выбранную ветку и список Bypass: возможно, там указаны вы сами. Перед reset --hard убедитесь через git status, что нет незаписанных изменений.",
    "check": false
   },
   {
    "q": "Напишите программу, которая проверяет правила ветки main. Влить PR можно, если выполнено всё: все коммиты подписаны; число действующих одобрений не меньше требуемого. Новый коммит снимает все прежние одобрения. Одобрение автора PR не считается, повторное одобрение того же человека считается один раз.\n\nВходные данные:\nВ первой строке — имя автора и требуемое число одобрений (целое от 0 до 10) через пробел. Во второй — целое число n (от 1 до 100). Дальше n событий по порядку: «commit signed», «commit unsigned» или «approve имя».\n\nВыходные данные:\nОдна строка: «можно»; или «нет подписи», если есть неподписанный коммит; или «нужно одобрений: K», где K — сколько ещё не хватает. Подпись проверяйте первой.",
    "lang": "python",
    "starter": "",
    "solution": "author, required = input().split()\nrequired = int(required)\nn = int(input())\nall_signed = True\napproved = set()\nfor i in range(n):\n    kind, value = input().split()\n    if kind == \"commit\":\n        approved.clear()\n        if value == \"unsigned\":\n            all_signed = False\n    elif value != author:\n        approved.add(value)\nif not all_signed:\n    print(\"нет подписи\")\nelif len(approved) < required:\n    print(\"нужно одобрений: \" + str(required - len(approved)))\nelse:\n    print(\"можно\")",
    "method": "Множество само убирает повторные одобрения. Каждый новый коммит его очищает: так работает правило Dismiss stale approvals. Признак подписи, наоборот, не сбрасывается: старый неподписанный коммит никуда не делся.",
    "tests": [
     {
      "input": "anna 2\n5\ncommit signed\napprove boris\napprove anna\napprove boris\napprove olga",
      "expected": "можно"
     },
     {
      "input": "anna 2\n4\ncommit signed\napprove boris\ncommit signed\napprove olga",
      "expected": "нужно одобрений: 1"
     },
     {
      "input": "ivan 0\n2\ncommit unsigned\ncommit signed",
      "expected": "нет подписи"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что доказывает подпись коммита?",
    "o": [
     "Что код работает без ошибок",
     "Кто сделал коммит и что его не меняли",
     "Что коммит прошёл ревью",
     "Что автор состоит в команде"
    ],
    "a": 1,
    "e": "О качестве кода подпись не говорит."
   },
   {
    "q": "Почему имени автора в коммите нельзя верить без подписи?",
    "o": [
     "GitHub меняет его сам",
     "Его берут из настроек, там может быть любое",
     "Имена часто совпадают",
     "Оно хранится зашифрованным"
    ],
    "a": 1,
    "e": "Значение user.name каждый пишет себе сам."
   },
   {
    "q": "Ключ API попал в открытый репозиторий. Что делать первым?",
    "o": [
     "Удалить строку новым коммитом",
     "Отозвать ключ в сервисе",
     "Почистить историю filter-repo",
     "Сделать репозиторий закрытым"
    ],
    "a": 1,
    "e": "Пока ключ действует, им могут воспользоваться. Остальное — потом."
   },
   {
    "q": "Что делает push protection?",
    "o": [
     "Не принимает push с найденным секретом",
     "Запрещает любой push в main",
     "Шифрует файлы при отправке",
     "Проверяет пароль пользователя"
    ],
    "a": 0,
    "e": "Секрет не попадает на сервер, и утечки не происходит."
   },
   {
    "q": "Файл .env уже в коммитах. Поможет ли одна строка в .gitignore?",
    "o": [
     "Да, файл сразу исчезнет",
     "Да, но только после push",
     "Нет, .gitignore не знает .env",
     "Нет, нужен ещё git rm --cached"
    ],
    "a": 3,
    "e": "На уже отслеживаемые файлы .gitignore не действует."
   },
   {
    "q": "Для чего нужен файл .github/dependabot.yml?",
    "o": [
     "Чтобы получать PR с новыми версиями",
     "Чтобы искать пароли в коде",
     "Чтобы подписывать коммиты",
     "Чтобы раздавать роли"
    ],
    "a": 0,
    "e": "В нём указано, какие зависимости и как часто обновлять."
   },
   {
    "q": "Зачем снимать старые одобрения после нового коммита?",
    "o": [
     "Чтобы ускорить тесты",
     "Чтобы закрыть задачу",
     "Иначе в одобренный PR можно дописать что угодно",
     "Иначе GitHub удалит ветку"
    ],
    "a": 2,
    "e": "Одобрили один код, а влили бы другой."
   },
   {
    "q": "Один набор правил требует одно одобрение, другой — два. Сколько нужно?",
    "o": [
     "Одно",
     "Два",
     "Ни одного",
     "Три"
    ],
    "a": 1,
    "e": "Наборы складываются, действует самое строгое требование."
   },
   {
    "q": "Какую роль дать тому, кто только расставляет метки в задачах?",
    "o": [
     "Admin",
     "Write",
     "Triage",
     "Maintain"
    ],
    "a": 2,
    "e": "Triage управляет задачами и PR, но не может отправлять код."
   },
   {
    "q": "Что показывает буква N в выводе git log --format='%h %G? %s'?",
    "o": [
     "Подписи нет",
     "Коммит новый",
     "Подпись верная",
     "Подпись истекла"
    ],
    "a": 0,
    "e": "G — хорошая подпись, B — плохая, N — коммит не подписан."
   }
  ]
 },
 {
  "id": "git-6-1",
  "body": "## Что мы собираем\nВы знаете ветки, Pull Request, теги, Actions и защиту репозитория по отдельности. В этом уроке соединим всё в одну историю: команда из трёх человек — Анна, Борис и Ольга — выпускает программу для заметок. Мы договоримся о ветках, выберем номер версии, опубликуем релиз, срочно исправим ошибку и откатим неудачное изменение. Каждый шаг вы сможете повторить в своём репозитории: этому посвящено последнее задание.\n\n## Стратегия веток\n**Стратегия веток** — ответ на три вопроса: где лежит готовый код, где ведут работу и откуда выпускают версии. Для большинства команд подходит простая схема:\n- `main` всегда рабочая: её можно выпустить в любую минуту;\n- каждая задача — короткая ветка от `main`: `feat/search`, `fix/empty-title`;\n- в `main` попадают только через PR с одобрением и зелёными тестами;\n- версия — это тег на коммите в `main`;\n- недоделанное, но уже влитое прячут за настройкой-выключателем, а не держат в ветке месяц.\n\nЭто **trunk-based** подход, он знаком вам по обзорному уроку. Когда его не хватает? Если нужно поддерживать **несколько версий сразу**: например, клиенты сидят и на 1.x, и на 2.x. Тогда для старой линии заводят ветку `release/1.x` и переносят туда исправления. Полный Git Flow с постоянной веткой `develop` сегодня берут редко: он оправдан, когда версии выходят раз в несколько месяцев.\n\n> Выбирайте самую простую схему, которая решает вашу задачу. Лишняя постоянная ветка — это лишние слияния каждую неделю.\n\n## Версии SemVer\n**SemVer** — договорённость о номере версии из трёх чисел: `MAJOR.MINOR.PATCH`, например `1.4.2`.\n- **PATCH** растёт, когда исправили ошибку, а всё остальное работает как раньше;\n- **MINOR** — когда добавили возможность, старое не сломано;\n- **MAJOR** — когда старые программы перестанут работать без переделки.\n\nКогда растёт старшее число, младшие обнуляются: после `1.4.2` идут `1.4.3`, `1.5.0` или `2.0.0`. Если в выпуске есть и исправления, и новая возможность, побеждает самое сильное изменение: получится `1.5.0`.\n\nЕщё два правила:\n- версии `0.x.y` — начальная разработка: ломать можно в любой момент;\n- предварительные версии пишут через дефис: `2.0.0-rc.1`. Они **младше** готовой `2.0.0`.\n\nСообщения Conventional Commits подсказывают номер сами: `fix` — PATCH, `feat` — MINOR, знак `!` — MAJOR.\n\nСравнивать версии как строки нельзя: числа в них сравниваются по отдельности.\n```python\nprint(\"1.10.0\" > \"1.9.0\")         # False — строки сравниваются по символам\na = [1, 10, 0]\nb = [1, 9, 0]\nprint(a > b)                      # True — списки сравниваются по числам\n```\nGit умеет это сам:\n```bash\ngit tag --sort=-v:refname\n# v1.10.0\n# v1.9.0\n```\n\n## CHANGELOG\n**CHANGELOG.md** — список изменений **для людей**. Пользователю не нужны «правки после ревью», ему важно: что нового, что исправлено, что сломается.\n```text\n# Changelog\n\n## [Unreleased]\n\n## [1.3.0] - 2026-03-02\n### Added\n- Поиск заметок по дате (#15).\n### Fixed\n- Программа не падает на пустом списке (#17).\n\n## [1.2.0] - 2026-02-10\n### Added\n- Список заметок.\n```\nЭто популярный вид записи — Keep a Changelog. Его правила:\n- новые версии сверху, у каждой дата в виде год-месяц-день;\n- разделы: `Added` — добавлено, `Changed` — изменено, `Fixed` — исправлено, `Removed` — удалено, `Security` — безопасность;\n- раздел `Unreleased` копит изменения до выпуска. Дописывают его в том же PR, где меняют код: потом никто не вспомнит.\n\nЧто вошло с прошлого выпуска, покажет Git:\n```bash\ngit describe --tags --abbrev=0\n# v1.2.0\ngit log v1.2.0..HEAD --oneline --no-merges\n# 5324387 docs: описать поиск\n# e4529b3 fix: не падать на пустом списке\n# c53e5f6 feat(search): искать заметки по дате\n```\nПервая команда находит ближайший тег в истории, вторая перечисляет коммиты после него без слияний. Здесь есть `feat`, значит, следующая версия — `1.3.0`.\n\n## Релиз\nПорядок выпуска всегда один и тот же. Запишите его в файл проекта, чтобы выпустить мог любой.\n\n**Подготовка.** Анна создаёт ветку, меняет номер версии в проекте и список изменений, открывает обычный PR:\n```bash\ngit switch main\ngit pull\ngit switch -c release/1.3.0\ngit add CHANGELOG.md\ngit commit -m \"chore: подготовить версию 1.3.0\"\ngit push -u origin release/1.3.0\ngh pr create --title \"chore: подготовить версию 1.3.0\" --body \"Выпуск 1.3.0\"\n```\n**Проверка.** Борис читает список изменений, тесты зелёные, PR вливают.\n\n**Тег.** Его ставят на **влитый** коммит в `main`, поэтому сначала обновляются:\n```bash\ngit switch main\ngit pull\ngit tag -a v1.3.0 -m \"Версия 1.3.0\"\ngit push origin v1.3.0\n```\n**Публикация.** Release на GitHub — это тег плюс описание и файлы:\n```bash\ngh release create v1.3.0 --verify-tag --title \"v1.3.0\" --generate-notes\n```\nКлюч `--generate-notes` составит описание из заголовков влитых PR, `--verify-tag` остановит команду, если тега нет на сервере. Без него `gh` создал бы тег сам, возможно, не там. Для пробной версии добавляют `--prerelease`, а готовые файлы дописывают в конец команды.\n\nПоследние два шага удобно отдать GitHub Actions: workflow на `push` тега `v*` соберёт программу и создаст релиз. Человек только ставит тег.\n\n> Выпущенный тег не двигают. Ошиблись — выпустите следующую версию: кто-то уже скачал эту.\n\n## Hotfix\nЧерез день после выпуска Ольга находит беду: заметка теряется при сохранении. А в `main` уже влили половину новой функции, выпускать её рано. Нужен **hotfix** — срочное исправление **от выпущенной версии**, а не от `main`:\n```bash\ngit fetch --tags\ngit switch -c hotfix/1.3.1 v1.3.0\ngit add notes.py\ngit commit -m \"fix: не терять заметки при сохранении\"\ngit push -u origin hotfix/1.3.1\n```\nСрочность не отменяет проверку: коллега читает правку, тесты проходят. Затем выпуск:\n```bash\ngit tag -a v1.3.1 -m \"Версия 1.3.1\"\ngit push origin v1.3.1\n```\nИ шаг, который забывают чаще всего: **вернуть исправление в main**. Иначе в версии 1.4.0 ошибка появится снова.\n```bash\ngit switch main\ngit pull\ngit switch -c fix/save-notes\ngit cherry-pick -x v1.3.1\ngit push -u origin fix/save-notes\n```\nДальше — обычный PR. Имя тега здесь работает как имя коммита, на котором он стоит.\n\nЕсли новых изменений в `main` ещё нет, всё проще: исправьте через обычный PR и поставьте тег `v1.3.1` на `main`.\n\n## Откат\nВыпустили версию, и стало хуже. Сначала **верните людям работающую программу**, а причину ищите потом. Есть два уровня.\n\n**Откат выкладки** — заново развернуть прошлую версию. Это минуты, код менять не нужно: достаточно запустить выкладку для тега `v1.2.0`. Если выкладка умеет принимать номер версии, откат так же прост, как выпуск.\n\n**Откат кода** — убрать плохое изменение из `main`. Общую ветку не переписывают, поэтому `reset` не подходит, нужен `revert`:\n```bash\ngit log --oneline --merges\n# 80e5fe4 Merge pull request #18\n# c40ba3b Merge pull request #15 from anna/feat/search\ngit revert -m 1 c40ba3b\n# Revert \"Merge pull request #15 from anna/feat/search\"\n```\nУ коммита слияния два родителя, и Git не знает, какую сторону оставить. Ключ `-m 1` отвечает: «считай главной первую» — то есть ветку, **в которую** вливали. Без него будет ошибка `is a merge but no -m option was given`. Если PR вливали кнопкой Squash and merge, это обычный коммит, и ключ `-m` не нужен.\n\n### Ловушка повторного слияния\nОшибку в `feat/search` исправили и хотят влить ветку снова. Но Git скажет `Already up to date` или вольёт только новые коммиты: старые уже есть в истории, хотя их действие отменено. Выход — сначала **отменить отмену**:\n```bash\ngit revert 06b9a45\n# Reapply \"Merge pull request #15 from anna/feat/search\"\n```\nЗдесь `06b9a45` — коммит с отменой. После этого добавляют исправление.\n\nБаза данных откатывается хуже кода. Если новая версия удалила столбец, старая его уже не найдёт. Поэтому сначала выпускают версию, которая перестала пользоваться столбцом, и только в следующей его удаляют.\n\nПосле аварии напишите короткий **разбор**: что случилось, как заметили, что изменим, чтобы не повторилось. Без поиска виноватых: ищут дыру в процессе, а не человека.\n\n## Чек-лист репозитория\nПроверьте свой проект перед тем, как показать его людям.\n\nФайлы:\n- `README.md` — что это, как запустить, как проверить;\n- `LICENSE` — без лицензии чужим людям нельзя пользоваться кодом;\n- `CHANGELOG.md`, `CONTRIBUTING.md` (как предложить изменение), `SECURITY.md`;\n- `.gitignore`, `.gitattributes`, образец настроек `.env.example`;\n- `.github` — шаблон PR, `CODEOWNERS`, `dependabot.yml`, папка `workflows`.\n\nНастройки:\n- правила для `main`: PR, одобрение, тесты, запрет force push; правила для тегов `v*`;\n- поиск секретов и push protection включены;\n- права `GITHUB_TOKEN` минимальные, выкладка — через окружение с одобрением;\n- ветки удаляются сами после слияния;\n- роли выданы командам, двухфакторный вход обязателен.\n\nПроцесс:\n- новичок запускает проект по README за полчаса;\n- выпуск и откат описаны и хотя бы раз проверены на деле.\n\n## Итоги\n- `main` всегда готова к выпуску, работа идёт в коротких ветках.\n- `fix` — PATCH, `feat` — MINOR, ломающее изменение — MAJOR.\n- Релиз: PR со списком изменений, слияние, тег на `main`, публикация.\n- Hotfix делают от тега и обязательно переносят в `main`.\n- Плохое слияние отменяют `git revert -m 1`, прошлую версию разворачивают по тегу.",
  "tasks": [
   {
    "q": "Сейчас выпущена версия 2.4.1. Определите следующий номер для трёх независимых случаев: исправлена опечатка в расчёте скидки; добавлена выгрузка в PDF и исправлены две ошибки; удалён старый способ входа, которым пользуются клиенты.\n\nЧто нужно написать:\nТри строки, по одному номеру версии вида 1.2.3 в каждой, в том же порядке.",
    "lang": "text",
    "starter": "",
    "solution": "2.4.2\n2.5.0\n3.0.0",
    "method": "Исправление увеличивает PATCH. Новая возможность — MINOR, и PATCH обнуляется, даже если вместе с ней вошли исправления. Удаление того, чем пользуются, ломает чужие программы: растёт MAJOR.",
    "tests": [
     {
      "check": "/^v?2\\.4\\.2$/.test(lines[0])",
      "label": "Исправление ошибки"
     },
     {
      "check": "/^v?2\\.5\\.0$/.test(lines[1])",
      "label": "Новая возможность"
     },
     {
      "check": "/^v?3\\.0\\.0$/.test(lines[2]) && lines.length === 3",
      "label": "Ломающее изменение, всего три строки"
     }
    ]
   },
   {
    "q": "Перед выпуском узнайте, что изменилось. Прошлая версия отмечена тегом v1.2.0.\n\nЧто нужно написать:\nДве команды: первая показывает имя ближайшего тега в истории текущей ветки (только имя, без лишних частей); вторая — коммиты от v1.2.0 до текущего, по одному в строке и без коммитов слияния.",
    "lang": "bash",
    "starter": "",
    "solution": "git describe --tags --abbrev=0\ngit log v1.2.0..HEAD --oneline --no-merges",
    "method": "Без --abbrev=0 команда describe добавит число коммитов после тега и короткий хеш. Две точки означают «после v1.2.0 и до HEAD включительно».",
    "tests": [
     {
      "check": "cmd(\"git\", c => c.pos[0] === \"describe\" && c.pos.includes(\"--abbrev=0\"))",
      "label": "Показан ближайший тег без лишних частей"
     },
     {
      "check": "cmd(\"git\", c => c.pos[0] === \"log\" && c.pos.some(x => /^v1\\.2\\.0\\.\\.(HEAD|@)?$/.test(x)))",
      "label": "Диапазон начинается с прошлой версии"
     },
     {
      "check": "cmd(\"git\", c => c.pos[0] === \"log\" && c.pos.some(x => /^--(oneline|format=oneline|pretty=oneline)$/.test(x)) && c.pos.some(x => x === \"--no-merges\" || x === \"--max-parents=1\"))",
      "label": "Вывод короткий, без слияний"
     }
    ]
   },
   {
    "q": "Напишите программу, которая по заголовкам коммитов выбирает номер следующей версии. Восклицательный знак прямо перед первым двоеточием — растёт MAJOR; тип feat — MINOR; тип fix — PATCH; остальные типы версию не меняют. Действует самое сильное изменение.\n\nВходные данные:\nВ первой строке — текущая версия вида 1.2.3. Во второй — целое число n (от 1 до 100). Дальше n строк — правильные заголовки Conventional Commits.\n\nВыходные данные:\nОдна строка — новая версия. Если выпускать нечего — «без выпуска».",
    "lang": "python",
    "starter": "",
    "solution": "major, minor, patch = input().split(\".\")\nmajor = int(major)\nminor = int(minor)\npatch = int(patch)\nn = int(input())\nlevel = 0\nfor i in range(n):\n    left = input().split(\":\", 1)[0]\n    kind = left.replace(\"!\", \"\").split(\"(\")[0]\n    if left.endswith(\"!\"):\n        now = 3\n    elif kind == \"feat\":\n        now = 2\n    elif kind == \"fix\":\n        now = 1\n    else:\n        now = 0\n    if now > level:\n        level = now\nif level == 3:\n    print(str(major + 1) + \".0.0\")\nelif level == 2:\n    print(str(major) + \".\" + str(minor + 1) + \".0\")\nelif level == 1:\n    print(str(major) + \".\" + str(minor) + \".\" + str(patch + 1))\nelse:\n    print(\"без выпуска\")",
    "method": "Каждому виду изменения даём силу от 0 до 3 и ищем наибольшую. Восклицательный знак проверяем только в части до двоеточия. При росте старшего числа младшие обнуляются.",
    "tests": [
     {
      "input": "1.2.9\n3\nfix: не падать на пустом списке\nfeat(search): искать по дате\ndocs: описать поиск!",
      "expected": "1.3.0"
     },
     {
      "input": "1.9.4\n2\nrefactor(api)!: убрать старый формат\nfix: опечатка",
      "expected": "2.0.0"
     },
     {
      "input": "0.3.0\n2\ndocs: обновить README\nchore: обновить библиотеки",
      "expected": "без выпуска"
     }
    ]
   },
   {
    "q": "Подготовьте запись в CHANGELOG.md о версии 1.3.0 от 2 марта 2026 года. В ней добавлен «Поиск заметок по дате» и исправлено «Падение на пустом списке».\n\nЧто нужно написать:\nЧасть файла в виде Keep a Changelog: заголовок второго уровня с номером версии в квадратных скобках и датой через дефис; раздел третьего уровня Added с одним пунктом; раздел третьего уровня Fixed с одним пунктом. Пункты начинаются с дефиса, тексты возьмите из условия.",
    "lang": "text",
    "starter": "## [1.3.0]",
    "solution": "## [1.3.0] - 2026-03-02\n### Added\n- Поиск заметок по дате\n### Fixed\n- Падение на пустом списке",
    "method": "Дату пишут как год-месяц-день: такой вид одинаково понимают в любой стране, и он правильно сортируется. Пункты описывают пользу для человека, а не имена файлов.",
    "tests": [
     {
      "check": "/^## \\[1\\.3\\.0\\] [-–—] 2026-03-02\\s*$/m.test(code)",
      "label": "Заголовок версии с датой"
     },
     {
      "check": "/^### Added\\s*\\n+\\s*[-*] Поиск заметок по дате[^\\n]*$/mi.test(code)",
      "label": "Раздел Added с нужным пунктом"
     },
     {
      "check": "/^### Added[\\s\\S]*^### Fixed\\s*\\n+\\s*[-*] Падение на пустом списке[^\\n]*$/mi.test(code)",
      "label": "Раздел Fixed с нужным пунктом идёт после Added"
     }
    ]
   },
   {
    "q": "PR с подготовкой версии 1.3.0 уже влит в main на сервере. Выпустите версию.\n\nЧто нужно написать:\nКоманды по порядку: перейти на main; забрать изменения; поставить аннотированный тег v1.3.0 с сообщением «Версия 1.3.0»; отправить этот тег на origin; создать релиз v1.3.0 через gh с автоматически составленным описанием, причём команда должна остановиться, если тега нет на сервере.",
    "lang": "bash",
    "starter": "",
    "solution": "git switch main\ngit pull\ngit tag -a v1.3.0 -m \"Версия 1.3.0\"\ngit push origin v1.3.0\ngh release create v1.3.0 --verify-tag --generate-notes",
    "method": "Тег должен стоять на влитом коммите, поэтому сначала pull. Обычный push тег не отправляет. Без --verify-tag программа gh сама создала бы недостающий тег, и он мог бы оказаться не на том коммите.",
    "tests": [
     {
      "check": "order(at(\"git\", c => /^(switch|checkout) main$/.test(c.pos.join(\" \"))), at(\"git\", c => c.pos[0] === \"pull\"), at(\"git\", c => c.pos[0] === \"tag\"))",
      "label": "Тег ставится на обновлённой main"
     },
     {
      "check": "order(at(\"git\", c => c.pos[0] === \"tag\" && /(^| )(-a|-s|--annotate|--sign|-m|-am)( |$)/.test(c.pos.join(\" \")) && c.pos.includes(\"v1.3.0\") && /(-m |-am |--message[= ])Версия 1\\.3\\.0/.test(c.pos.join(\" \"))), at(\"git\", c => /^push origin (tag )?(refs\\/tags\\/)?v1\\.3\\.0$/.test(c.pos.join(\" \")) || /^push (origin )?--(tags|follow-tags)( origin)?$/.test(c.pos.join(\" \"))))",
      "label": "Тег аннотированный или подписанный, с сообщением, и отправлен"
     },
     {
      "check": "order(at(\"git\", c => c.pos[0] === \"push\"), at(\"gh\", c => /^gh release create /.test(c.text) && c.words.includes(\"v1.3.0\") && c.words.includes(\"--verify-tag\") && c.words.includes(\"--generate-notes\")))",
      "label": "Релиз создан после отправки тега, с проверкой и описанием"
     }
    ]
   },
   {
    "q": "Напишите программу, которая из заголовков коммитов собирает список изменений. В список попадают только feat (раздел Added) и fix (раздел Fixed). Раздел без пунктов не печатается.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Дальше n строк — заголовки вида «тип: описание» или «тип(область): описание».\n\nВыходные данные:\nСначала раздел Added: строка «### Added» и пункты — дефис, пробел, описание — в исходном порядке. Затем так же раздел Fixed со строкой «### Fixed». Если нет ни одного пункта — строка «нет изменений».",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nadded = []\nfixed = []\nfor i in range(n):\n    left, text = input().split(\": \", 1)\n    kind = left.split(\"(\")[0]\n    if kind == \"feat\":\n        added.append(text)\n    elif kind == \"fix\":\n        fixed.append(text)\nif len(added) > 0:\n    print(\"### Added\")\n    for text in added:\n        print(\"- \" + text)\nif len(fixed) > 0:\n    print(\"### Fixed\")\n    for text in fixed:\n        print(\"- \" + text)\nif len(added) + len(fixed) == 0:\n    print(\"нет изменений\")",
    "method": "Коммиты идут вперемешку, поэтому сначала раскладываем описания по двум спискам, потом печатаем. Делим строку по первому «: », чтобы двоеточие внутри описания осталось на месте.",
    "tests": [
     {
      "input": "4\nfix: пустой список\nfeat(search): поиск по дате\ndocs: описание\nfeat: темы: тёмная и светлая",
      "expected": "### Added\n- поиск по дате\n- темы: тёмная и светлая\n### Fixed\n- пустой список"
     },
     {
      "input": "1\nfix(save): потеря заметок",
      "expected": "### Fixed\n- потеря заметок"
     },
     {
      "input": "2\ndocs: README\nchore: порядок",
      "expected": "нет изменений"
     }
    ]
   },
   {
    "q": "В выпущенной версии v1.3.0 заметки теряются при сохранении, а в main уже лежит недоделанная функция. Выпустите срочное исправление 1.3.1.\n\nЧто нужно написать:\nКоманды по порядку: создать ветку hotfix/1.3.1 от нужного места и перейти на неё; (файл notes.py вы уже исправили) добавить notes.py и сделать коммит «fix: не терять заметки»; поставить аннотированный тег v1.3.1 с любым сообщением и отправить его на origin; перейти на main; перенести туда исправление с отметкой, откуда оно взято.",
    "lang": "bash",
    "starter": "git switch main\ngit switch -c hotfix/1.3.1",
    "solution": "git switch -c hotfix/1.3.1 v1.3.0\ngit add notes.py\ngit commit -m \"fix: не терять заметки\"\ngit tag -a v1.3.1 -m \"Версия 1.3.1\"\ngit push origin v1.3.1\ngit switch main\ngit cherry-pick -x v1.3.1",
    "method": "Ветку начинаем от тега v1.3.0: если взять main, вместе с исправлением выйдет недоделанная функция. Последний шаг обязателен, иначе ошибка вернётся в следующей версии. В защищённую main исправление переносят через отдельную ветку и PR.",
    "tests": [
     {
      "check": "order(at(\"git\", c => /^(switch (-c|--create)|checkout -b) hotfix\\/1\\.3\\.1 (tags\\/|refs\\/tags\\/)?v1\\.3\\.0$/.test(c.pos.join(\" \"))), at(\"git\", c => /^(add|stage) /.test(c.pos.join(\" \"))), at(\"git\", c => /^commit (-m |--message[= ])fix: не терять заметки$/.test(c.pos.join(\" \"))))",
      "label": "Ветка создана от выпущенной версии v1.3.0, затем коммит"
     },
     {
      "check": "order(at(\"git\", c => c.pos[0] === \"commit\"), at(\"git\", c => c.pos[0] === \"tag\" && c.pos.includes(\"v1.3.1\") && /(^| )(-a|-s|-m|-am|--annotate|--sign)( |$)/.test(c.pos.join(\" \"))), at(\"git\", c => /^push (-u )?origin (hotfix\\/1\\.3\\.1 )?(tag )?(refs\\/tags\\/)?v1\\.3\\.1$/.test(c.pos.join(\" \")) || /^push (origin )?--(tags|follow-tags)( origin)?$/.test(c.pos.join(\" \"))))",
      "label": "Поставлен и отправлен тег v1.3.1"
     },
     {
      "check": "(i => i >= 0 && order(cmds.findIndex((c, k) => k > i && /^(switch|checkout) main$/.test(c.pos.join(\" \"))), at(\"git\", c => c.pos[0] === \"cherry-pick\" && c.pos.includes(\"-x\") && /^(v1\\.3\\.1|hotfix\\/1\\.3\\.1)$/.test(c.pos[c.pos.length - 1]) || c.pos.join(\" \") === \"cherry-pick hotfix/1.3.1 -x\" || c.pos.join(\" \") === \"cherry-pick v1.3.1 -x\")))(at(\"git\", c => c.pos[0] === \"tag\"))",
      "label": "Исправление перенесено в main с отметкой"
     }
    ]
   },
   {
    "q": "PR с поиском влили в main коммитом слияния c40ba3b, и программа стала падать. Отмените его. Позже ошибку нашли, и поиск нужно вернуть: коммит с отменой получил хеш 06b9a45.\n\nЧто нужно написать:\nТри команды: отменить слияние c40ba3b, оставив главной ветку main; отправить изменения на сервер; отменить саму отмену 06b9a45. Историю не переписывать.",
    "lang": "bash",
    "starter": "git revert c40ba3b",
    "solution": "git revert -m 1 c40ba3b\ngit push\ngit revert 06b9a45",
    "method": "У слияния два родителя, -m 1 выбирает первого — ту ветку, в которую вливали. Коммит 06b9a45 обычный, у него один родитель, поэтому ключ -m там вызовет ошибку. Повторный merge не помог бы: Git считает эти коммиты уже влитыми.",
    "tests": [
     {
      "check": "cmd(\"git\", c => c.pos[0] === \"revert\" && c.pos.includes(\"c40ba3b\") && /(^| )(-m ?1|--mainline[= ]1)( |$)/.test(c.pos.join(\" \"))) && !cmd(\"git\", c => c.pos[0] === \"revert\" && c.pos.includes(\"c40ba3b\") && !/-m|--mainline/.test(c.pos.join(\" \")))",
      "label": "Слияние отменено с выбором первого родителя"
     },
     {
      "check": "order(at(\"git\", c => c.pos.includes(\"c40ba3b\")), at(\"git\", c => /^push( (-u )?origin( main| HEAD)?)?$/.test(c.pos.join(\" \")))) && !cmd(\"git\", c => c.pos[0] === \"reset\" || c.pos.some(x => /^(-f|--force.*)$/.test(x)))",
      "label": "Изменение отправлено без переписывания истории"
     },
     {
      "check": "order(at(\"git\", c => c.pos[0] === \"push\"), at(\"git\", c => /^revert (--no-edit )?06b9a45( --no-edit)?$/.test(c.pos.join(\" \"))))",
      "label": "Отмена отменена обычным revert"
     }
    ]
   },
   {
    "q": "Напишите программу, которая выбирает версию для отката: самую новую из готовых версий, которая старше текущей. Предварительные версии (в них есть дефис) не подходят. Неудачные версии тоже не подходят.\n\nВходные данные:\nТри строки: текущая версия вида v1.2.3; все выпущенные теги через пробел (от 1 до 100, порядок любой, могут быть вида v2.0.0-rc.1); неудачные версии через пробел или знак «-», если таких нет.\n\nВыходные данные:\nОдна строка — тег для отката или «некуда откатываться».",
    "lang": "python",
    "starter": "",
    "solution": "def numbers(tag):\n    result = []\n    for part in tag[1:].split(\".\"):\n        result.append(int(part))\n    return result\n\n\ncurrent = numbers(input())\ntags = input().split()\nbad = input().split()\nbest = None\nfor tag in tags:\n    if \"-\" in tag or tag in bad:\n        continue\n    version = numbers(tag)\n    if version < current and (best is None or version > numbers(best)):\n        best = tag\nif best is None:\n    print(\"некуда откатываться\")\nelse:\n    print(best)",
    "method": "Функция превращает тег в список чисел: списки сравниваются по порядку, поэтому 1.10.0 больше, чем 1.9.0. Предварительные версии отбрасываем до разбора, иначе int упадёт на части «0-rc».",
    "tests": [
     {
      "input": "v1.10.1\nv1.9.0 v1.10.0 v1.10.1 v1.2.0 v1.10.1-rc.1\n-",
      "expected": "v1.10.0"
     },
     {
      "input": "v2.0.0\nv2.0.0 v1.9.3 v1.10.0 v2.0.0-rc.1\nv1.10.0",
      "expected": "v1.9.3"
     },
     {
      "input": "v1.0.0\nv1.0.0 v1.1.0\n-",
      "expected": "некуда откатываться"
     }
    ]
   },
   {
    "q": "Итоговый проект: проведите репозиторий через полный круг выпуска (выполняется в терминале и на GitHub, проверяется вручную). Можно позвать друга ревьюером или пройти всё одному.\n\nЧто сделать:\n1) Создайте открытый репозиторий с небольшой программой и тестом. Добавьте README.md, LICENSE, .gitignore, CHANGELOG.md и шаблон PR.\n2) Добавьте workflow, который запускает тесты на каждый PR, и второй — создающий релиз при отправке тега v*.\n3) Включите для main правила: только через PR, обязательная проверка тестов, запрет force push.\n4) Сделайте две задачи в двух ветках с сообщениями Conventional Commits, влейте их через PR.\n5) Выпустите версию 1.0.0: PR с изменением CHANGELOG.md, тег, релиз.\n6) Влейте в main ещё одно изменение. Затем выпустите hotfix 1.0.1 от тега v1.0.0 и перенесите исправление в main.\n7) Отмените последнее изменение из main командой git revert через PR.\n8) Пройдите по чек-листу репозитория из урока и исправьте то, чего не хватает.\n\nРезультат:\nНа вкладке Releases две версии, обе появились сами после отправки тегов. В версии 1.0.1 нет изменения из шага 6, а в main есть исправление из hotfix. Прямой push в main отклоняется, у всех PR зелёные проверки.",
    "lang": "bash",
    "starter": "",
    "solution": "git tag -a v1.0.0 -m \"Версия 1.0.0\"\ngit push origin v1.0.0\ngit switch -c hotfix/1.0.1 v1.0.0\ngit commit -am \"fix: исправить ошибку\"\ngit tag -a v1.0.1 -m \"Версия 1.0.1\"\ngit push origin hotfix/1.0.1 v1.0.1\ngit log --oneline v1.0.0..v1.0.1",
    "method": "Проверяйте каждый шаг командами, а не на глаз: git log v1.0.0..v1.0.1 --oneline должен показать только исправление, git branch --contains — в каких ветках лежит коммит. Если релиз не появился, откройте вкладку Actions: чаще всего не хватает права contents: write.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "В выпуске одна новая возможность и три исправления. Была версия 1.4.2. Какая будет?",
    "o": [
     "1.4.3",
     "1.5.0",
     "1.5.3",
     "2.0.0"
    ],
    "a": 1,
    "e": "Побеждает самое сильное изменение, а PATCH обнуляется."
   },
   {
    "q": "Какая версия новее?",
    "o": [
     "1.9.9",
     "1.10.0-rc.1",
     "1.10.0",
     "1.2.20"
    ],
    "a": 2,
    "e": "Числа сравнивают по отдельности: 10 больше 9. Предварительная rc младше готовой."
   },
   {
    "q": "Для кого пишут CHANGELOG?",
    "o": [
     "Для сервера GitHub Actions",
     "Для проверки подписи тегов",
     "Для подсчёта строк кода",
     "Для людей, которые пользуются программой"
    ],
    "a": 3,
    "e": "Поэтому в нём пишут о пользе и поломках, а не о внутренних правках."
   },
   {
    "q": "На какой коммит ставят тег версии?",
    "o": [
     "На первый коммит ветки",
     "На влитый коммит в main",
     "На коммит до слияния PR",
     "На любой, это не важно"
    ],
    "a": 1,
    "e": "Сначала обновляют main, потом ставят тег на то, что реально прошло проверки."
   },
   {
    "q": "От чего отделяют ветку hotfix, если в main уже есть недоделанное?",
    "o": [
     "От последнего коммита main",
     "От ветки другого коллеги",
     "От тега выпущенной версии",
     "От самого первого коммита"
    ],
    "a": 2,
    "e": "Иначе вместе с исправлением уйдёт недоделанная функция."
   },
   {
    "q": "Что чаще всего забывают после выпуска hotfix?",
    "o": [
     "Удалить репозиторий",
     "Сменить пароль",
     "Перенести исправление в main",
     "Обновить Git"
    ],
    "a": 2,
    "e": "Без этого ошибка вернётся в следующей обычной версии."
   },
   {
    "q": "Зачем в git revert -m 1 c40ba3b нужен ключ -m 1?",
    "o": [
     "Отменить один файл",
     "Выбрать главного родителя слияния",
     "Задать сообщение коммита",
     "Отменить не больше одной строки"
    ],
    "a": 1,
    "e": "У слияния два родителя; первый — ветка, в которую вливали."
   },
   {
    "q": "Почему нельзя передвинуть уже выпущенный тег?",
    "o": [
     "Git этого не умеет",
     "Тег хранится только локально",
     "Кто-то уже скачал старую версию",
     "Это удалит все ветки"
    ],
    "a": 2,
    "e": "Под одним номером окажутся разные программы. Выпускайте следующую версию."
   },
   {
    "q": "Новая версия сломала сайт. Что сделать первым?",
    "o": [
     "Найти виноватого",
     "Переписать историю main",
     "Удалить последний тег",
     "Вернуть прошлую работающую версию"
    ],
    "a": 3,
    "e": "Сначала помогают пользователям, причину ищут потом."
   },
   {
    "q": "Слияние отменили через revert, ветку исправили. Почему повторный merge не вернёт старые коммиты?",
    "o": [
     "Git удалил эти коммиты",
     "Git считает их уже влитыми",
     "Ветка стала закрытой",
     "Нужен другой сервер"
    ],
    "a": 1,
    "e": "Коммиты есть в истории, отменено их действие. Сначала отменяют саму отмену."
   }
  ]
 }
]);
