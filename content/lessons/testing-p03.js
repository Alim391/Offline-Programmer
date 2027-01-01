addLessons("testing", [
 {
  "id": "ts-3-4",
  "body": "## Готовые фикстуры pytest\nНекоторые вещи нужны почти всем: временная папка, перехват напечатанного текста, временная замена настроек. Поэтому pytest поставляется с готовыми фикстурами. Ничего импортировать не надо: достаточно написать имя в параметрах теста. Остальные возможности добавляют плагины. В этом уроке разберём и то и другое, а ещё научимся быстро находить причину падения.\n\n## tmp_path: временная папка\nЕсли тест пишет в настоящий файл `data.txt`, он может испортить чужие данные, а второй запуск увидит остатки первого. Фикстура `tmp_path` даёт каждому тесту **свою пустую папку**. Это объект `pathlib.Path`, поэтому пути соединяют знаком `/`:\n```python\ndef save_names(path, names):\n    path.write_text(\"\\n\".join(names), encoding=\"utf-8\")\n\ndef test_names_are_saved_line_by_line(tmp_path):\n    target = tmp_path / \"names.txt\"\n\n    save_names(target, [\"Аня\", \"Боря\"])\n\n    assert target.read_text(encoding=\"utf-8\") == \"Аня\\nБоря\"\n```\nПапка лежит в системном каталоге для временных файлов, например `/tmp/pytest-of-root/pytest-1/test_save0`. pytest хранит папки трёх последних запусков, более старые удаляет. Поэтому после падения можно открыть файл и посмотреть, что в нём.\n\nЧтобы функцию можно было так проверить, она должна **принимать путь параметром**. Если путь записан внутри неё, тест не сможет подставить свою папку.\n\nДля фикстур с областью `session` обычный `tmp_path` не подходит, ведь его область — `function`. Вместо него есть `tmp_path_factory` с методом `mktemp(\"имя\")`.\n\nБез pytest то же самое делает стандартный модуль `tempfile`:\n```python\nfrom pathlib import Path\nfrom tempfile import TemporaryDirectory\n\nwith TemporaryDirectory() as folder:\n    target = Path(folder) / \"names.txt\"\n    target.write_text(\"Аня\", encoding=\"utf-8\")\n    print(target.exists())       # True\nprint(target.exists())           # False — папка удалена вместе с файлом\n```\n\n## capsys: что напечатала программа\nФункция печатает чек, а проверить нужно текст. Фикстура `capsys` перехватывает всё, что выводит `print`. Метод `readouterr()` возвращает объект с двумя частями: `out` — обычный вывод, `err` — вывод ошибок.\n```python\ndef print_receipt(items):\n    for name, price in items:\n        print(f\"{name}: {price}\")\n    print(f\"Итого: {sum(price for _, price in items)}\")\n\ndef test_receipt_text(capsys):\n    print_receipt([(\"чай\", 120), (\"мёд\", 380)])\n\n    output = capsys.readouterr().out\n\n    assert output == \"чай: 120\\nмёд: 380\\nИтого: 500\\n\"\n```\nНе забудьте про `\\n` в конце: его добавляет каждый `print`. После чтения накопленный текст очищается, и второй вызов `readouterr()` вернёт только новое.\n\nВ обычной программе вывод перехватывает `redirect_stdout` из модуля `contextlib`. Он направляет `print` в строку:\n```python\nimport io\nfrom contextlib import redirect_stdout\n\nbuffer = io.StringIO()\nwith redirect_stdout(buffer):\n    print(\"Итого: 500\")\nprint(repr(buffer.getvalue()))    # 'Итого: 500\\n'\n```\n\n## Monkeypatch: временная замена\nФикстура `monkeypatch` меняет что-нибудь на время теста, а потом **сама возвращает всё обратно**, даже если тест упал. Пусть курс валюты приходит из сети:\n```python\n# файл shop.py\ndef get_rate():\n    raise OSError(\"нет сети\")\n\ndef price_in_rub(dollars):\n    return dollars * get_rate()\n```\nВ тесте сеть не нужна. Заменим функцию `get_rate` в модуле `shop` на простую:\n```text\nimport shop\n\ndef test_price_uses_rate(monkeypatch):\n    monkeypatch.setattr(shop, \"get_rate\", lambda: 90)\n\n    assert shop.price_in_rub(10) == 900\n```\nСамые нужные методы:\n- `setattr(объект, \"имя\", значение)` — заменить атрибут модуля, класса или объекта;\n- `setenv(\"SHOP_MODE\", \"test\")` и `delenv(\"SHOP_MODE\", raising=False)` — переменные окружения;\n- `setitem(словарь, ключ, значение)` и `delitem` — запись в словаре;\n- `chdir(путь)` — сменить текущую папку.\n\nЕсли атрибута нет, `setattr` сообщит об ошибке `AttributeError`. Это хорошо: опечатка в имени не останется незамеченной.\n```python\nimport os\n\ndef mode():\n    return os.environ.get(\"SHOP_MODE\", \"prod\")\n\ndef test_mode_is_read_from_environment(monkeypatch):\n    monkeypatch.setenv(\"SHOP_MODE\", \"test\")\n    assert mode() == \"test\"\n\ndef test_default_mode(monkeypatch):\n    monkeypatch.delenv(\"SHOP_MODE\", raising=False)\n    assert mode() == \"prod\"\n```\nКак это устроено? Перед каждой заменой прежнее значение записывается в список, а в конце список проходят **с конца к началу**. Обратный порядок важен, если одно и то же меняли дважды.\n\n## Plugins: плагины\n**Плагин** — это дополнение, которое добавляет фикстуры, ключи или меняет отчёт. Их больше тысячи. Ставят плагин через `pip`, и pytest находит его сам. Список установленных виден в шапке отчёта, в строке `plugins:`.\n```bash\npython -m pip install pytest-mock pytest-xdist pytest-cov pytest-randomly\n```\nЧасто встречаются:\n- `pytest-mock` — удобные дублёры объектов;\n- `pytest-xdist` — запуск в несколько процессов;\n- `pytest-cov` — какая часть кода проверена, о нём будет отдельный урок;\n- `pytest-randomly` — перемешивает тесты и помогает найти зависимые;\n- `pytest-timeout` — прерывает зависший тест;\n- `pytest-html` — отчёт в виде страницы.\n\nНе ставьте плагины про запас. Каждый из них — ещё одна зависимость, которую нужно обновлять. Временно выключить установленный плагин можно ключом `-p no:имя`, например `-p no:randomly`.\n\n### pytest-mock\nПлагин добавляет фикстуру `mocker`. Метод `mocker.patch` заменяет объект по его полному имени, как и `monkeypatch`, но замена умеет ещё и запоминать вызовы:\n```text\nimport shop\n\ndef test_rate_is_requested_once(mocker):\n    get_rate = mocker.patch(\"shop.get_rate\", return_value=90)\n\n    assert shop.price_in_rub(10) == 900\n    get_rate.assert_called_once_with()\n```\nЗдесь `return_value` — ответ заменителя, а `assert_called_once_with()` проверяет, что его вызвали ровно один раз и без аргументов. После теста настоящая функция вернётся на место. Такие объекты называются mock, им посвящён следующий урок.\n\nЧто выбрать? Нужно просто подставить значение — берите `monkeypatch`. Нужно проверить, как вызывали, — `mocker`.\n\n## Parallel Testing и pytest-xdist\nКогда прогон длится десять минут, его перестают запускать. **Параллельное тестирование** делит тесты между несколькими процессами. За это отвечает `pytest-xdist` с ключом `-n`:\n```bash\npytest -n 4          # четыре процесса\npytest -n auto       # столько, сколько ядер у процессора\n```\nВосемь тестов, каждый из которых ждёт одну секунду, на нашей машине дали такие итоги:\n```text\npytest          8 passed in 8.01s\npytest -n 4     8 passed in 2.37s\n```\nУскорение вышло не в четыре раза: запуск процессов и обмен данными тоже занимают время. Для сотни мгновенных тестов `-n` может даже замедлить прогон.\n\nЧто важно знать:\n- порядок выполнения не определён, поэтому зависимые тесты начнут падать случайно;\n- фикстура `scope=\"session\"` создаётся **в каждом процессе**, а не одна на всех;\n- общий файл, порт или таблица базы приведут к столкновениям. Каждому тесту нужны свои: `tmp_path` с этим справляется;\n- `print` с ключом `-s` в таком режиме не виден.\n\nЕсли часть тестов обязана идти в одном процессе, ставят метку `@pytest.mark.xdist_group(\"имя\")` и запускают с ключом `--dist loadgroup`.\n\n## Failure Analysis: разбираем падение\nКрасный тест — это начало работы. Идите по шагам:\n- **прочитайте последнюю строку ошибки**, потом строку со знаком `>`: что сравнивали и что получили;\n- **повторите только этот тест** по его адресу. Если отдельно он проходит, виновата зависимость от других тестов;\n- **посмотрите данные**: ключ `-l` печатает все локальные переменные, раздел `Captured stdout call` показывает, что напечатал тест;\n- **решите, кто неправ**: программа, сам тест или требования. Не подгоняйте ожидаемое число под ответ программы, не разобравшись;\n- **исправьте и запустите всё**, а не только один тест.\n\nКлючи, которые при этом помогают:\n```bash\npytest --lf                # только упавшие в прошлый раз\npytest --sw                # остановиться на неудаче, в следующий раз продолжить с неё\npytest -l --tb=short       # локальные переменные и короткий след ошибки\npytest --pdb               # открыть отладчик в месте падения\npytest --durations=5       # пять самых долгих этапов\n```\n\n### Мигающие тесты\nТест, который на одном и том же коде то проходит, то падает, называют **мигающим** (flaky). Обычные причины: текущее время, случайные числа, сеть, порядок тестов, ожидание через `sleep`. Мигающий тест вреднее отсутствующего: команда привыкает, что «красный — это нормально», и пропускает настоящую ошибку. Такой тест чинят сразу или временно отключают меткой `skip` с причиной.\n\nЕсли тест падает только в общем прогоне, ищут, кто портит ему данные. Быстрый способ — деление пополам: запускаем половину предыдущих тестов и наш, потом половину от неё. Из тысячи тестов виновник находится примерно за десять прогонов.\n\n## Test Reports: отчёты\nЧеловеку хватает текста на экране. Серверу сборки нужен файл, который он сумеет прочитать. Для этого есть общепринятый формат JUnit XML:\n```bash\npytest --junitxml=report.xml                         # для сервера сборки\npytest --html=report.html --self-contained-html      # страница, нужен pytest-html\npytest -ra                                           # в конце список всех, кроме успешных\n```\nВнутри файла — вложенные элементы в угловых скобках. У каждого теста элемент `testcase` с именем и временем. Если тест упал, внутри лежит `failure`, если сломался при подготовке — `error`, если пропущен — `skipped`:\n```text\n<testsuite tests=\"2\" failures=\"1\">\n  <testcase classname=\"test_io\" name=\"test_save\" time=\"0.002\" />\n  <testcase classname=\"test_io\" name=\"test_bad\" time=\"0.001\">\n    <failure message=\"assert 1 == 2\">E   assert 1 == 2</failure>\n  </testcase>\n</testsuite>\n```\nПрочитать такой файл умеет стандартный модуль `xml.etree.ElementTree`. Нам хватит трёх вещей: `fromstring` разбирает текст, `iter(\"имя\")` перебирает элементы с этим именем, `get` читает атрибут, а `find` ищет вложенный элемент и возвращает `None`, если его нет.\n```python\nimport xml.etree.ElementTree as ET\n\ntext = \"\"\"<testsuite>\n<testcase name=\"test_save\" time=\"0.002\" />\n<testcase name=\"test_bad\" time=\"0.001\"><failure message=\"assert 1 == 2\" /></testcase>\n</testsuite>\"\"\"\n\nfor case in ET.fromstring(text).iter(\"testcase\"):\n    failure = case.find(\"failure\")\n    if failure is None:\n        print(case.get(\"name\"), \"ok\")\n    else:\n        print(case.get(\"name\"), \"-\", failure.get(\"message\"))\n# test_save ok\n# test_bad - assert 1 == 2\n```\n\n## Частые ошибки\n- **Писать `if failure:`** для элемента XML. Элемент без вложенных частей считается ложью, даже если он найден. Сравнивайте с `None`.\n- **Забывать про `\\n`** при проверке вывода через `capsys`.\n- **Заменять не там.** Если модуль сделал `from shop import get_rate`, у него своя копия имени, и менять нужно её.\n- **Включать `-n auto` для зависимых тестов.** Сначала уберите зависимости.\n- **Перезапускать мигающий тест до успеха.** Ошибка от этого не исчезает.\n\n## Итоги\n- `tmp_path` даёт отдельную папку, `capsys` — напечатанный текст, `monkeypatch` — временную замену с возвратом.\n- Плагины ставят через `pip`: `pytest-mock` проверяет вызовы, `pytest-xdist` запускает тесты параллельно.\n- Параллельно можно запускать только независимые тесты.\n- Падение разбирают по порядку: сообщение, один тест, данные, причина, полный прогон.\n- `--junitxml` создаёт отчёт для сервера сборки.",
  "tasks": [
   {
    "q": "Напишите тест с временной папкой. Функция add_line(path, text) дописывает строку text и перенос \"\\n\" в конец файла, создавая его при необходимости. Функция уже существует, импортировать её не нужно.\n\nЧто нужно написать:\nФункцию test_add_line с параметром tmp_path. В ней создайте путь к файлу notes.txt внутри временной папки, один раз вызовите add_line с текстом \"чай\" и проверьте через assert, что файл содержит \"чай\\n\".",
    "lang": "text",
    "starter": "def test_add_line(tmp_path):\n    ...",
    "solution": "def test_add_line(tmp_path):\n    path = tmp_path / \"notes.txt\"\n    add_line(path, \"чай\")\n    assert path.read_text(encoding=\"utf-8\") == \"чай\\n\"",
    "method": "Фикстура tmp_path — это объект Path, путь к файлу получают знаком деления. Кодировку указываем явно, иначе на разных компьютерах русский текст может прочитаться по-разному.",
    "tests": [
     {
      "check": "/^def test_add_line\\(\\s*tmp_path\\s*\\)\\s*:/m.test(code) && /tmp_path\\s*\\/\\s*[\"']notes\\.txt[\"']|tmp_path\\.joinpath\\(\\s*[\"']notes\\.txt[\"']\\s*\\)/.test(code)",
      "label": "Тест просит tmp_path и строит путь к файлу"
     },
     {
      "check": "(code.match(/^[ \\t]+add_line\\([^\\n]+,\\s*[\"']чай[\"']\\s*\\)/gm)||[]).length === 1",
      "label": "Функция вызвана один раз с текстом"
     },
     {
      "check": "/^[ \\t]+assert\\s+[^\\n]*==\\s*[\"']чай\\\\n[\"']/m.test(code) && /read_text\\(|\\.read\\(/.test(code)",
      "label": "Содержимое файла проверено"
     }
    ]
   },
   {
    "q": "Тесты независимы, но идут долго. Нужно установить плагин для параллельного запуска, а потом запустить тесты во всех доступных ядрах и сохранить отчёт report.xml в формате JUnit для сервера сборки.\n\nЧто нужно написать:\nДве команды: установка плагина через pip и запуск pytest.",
    "lang": "bash",
    "starter": "",
    "solution": "python -m pip install pytest-xdist\npytest -n auto --junitxml=report.xml",
    "method": "Ключ -n добавляет плагин xdist, без него pytest сообщит о неизвестном аргументе. Значение auto подстраивается под компьютер: на сервере сборки ядер может быть больше или меньше, чем у вас.",
    "tests": [
     {
      "check": "/^(python[\\d.]* -m )?pip3? install (-U |--upgrade )?(pytest )?pytest-xdist(\\[psutil\\])?$/.test((cmds[0]||{}).text||\"\")",
      "label": "Установлен pytest-xdist"
     },
     {
      "check": "cmds.length === 2 && /^(python[\\d.]* -m )?pytest( |$)/.test(cmds[1].text) && /(^| )(-n ?|-n=|--numprocesses[ =])(auto|logical)( |$)/.test(cmds[1].text)",
      "label": "Тесты запускаются во всех ядрах"
     },
     {
      "check": "/--junit-?xml[ =](\\.\\/)?report\\.xml( |$)/.test((cmds[1]||{}).text||\"\")",
      "label": "Сохраняется отчёт report.xml"
     }
    ]
   },
   {
    "q": "Найдите самые долгие тесты, как ключ --durations.\n\nВходные данные:\nВ первой строке два целых числа через пробел: n (от 1 до 200) — число тестов и k (от 1 до 200) — сколько показать. В следующих n строках — имя теста и время в миллисекундах (целое, от 1 до 100000).\n\nВыходные данные:\nНе больше k строк «T мс имя» от долгих к быстрым, при равном времени — по алфавиту. Последняя строка — «доля: P%» — сколько процентов общего времени занимают показанные тесты, округлено функцией round до целого.",
    "lang": "python",
    "starter": "",
    "solution": "n, k = map(int, input().split())\ntimes = []\nfor _ in range(n):\n    name, time = input().split()\n    times.append((name, int(time)))\ntop = sorted(times, key=lambda item: (-item[1], item[0]))[:k]\nfor name, time in top:\n    print(time, \"мс\", name)\nshare = sum(time for _, time in top) / sum(time for _, time in times)\nprint(f\"доля: {round(share * 100)}%\")",
    "method": "Отрицательное время в ключе сортировки ставит долгие тесты первыми, а имена при этом идут по алфавиту. Доля подсказывает, стоит ли ускорять эти несколько тестов: часто пара штук занимает почти всё время.",
    "tests": [
     {
      "input": "4 2\ntest_report 3000\ntest_sum 5\ntest_mail 900\ntest_name 95",
      "expected": "3000 мс test_report\n900 мс test_mail\nдоля: 98%"
     },
     {
      "input": "3 1\ntest_b 10\ntest_a 10\ntest_c 10",
      "expected": "10 мс test_a\nдоля: 33%"
     },
     {
      "input": "1 5\ntest_one 7",
      "expected": "7 мс test_one\nдоля: 100%"
     }
    ]
   },
   {
    "q": "Напишите функцию captured(func, *args), которая выполняет функцию и перехватывает её вывод, как capsys. Она возвращает пару: результат функции и напечатанный текст. На экран при этом ничего не попадает. С её помощью проверьте вывод функции print_receipt из заготовки.\n\nВходные данные:\nВ первой строке целое число n (от 0 до 50). В следующих n строках — товар (одно слово) и цена (целое число) через пробел.\n\nВыходные данные:\nПервая строка — repr перехваченного текста. Вторая строка — «строк: L, результат: R», где L — число строк в тексте, R — то, что вернула функция.",
    "lang": "python",
    "starter": "def print_receipt(items):\n    for name, price in items:\n        print(f\"{name}: {price}\")\n    total = sum(price for _, price in items)\n    print(f\"Итого: {total}\")\n    return total\n\ndef captured(func, *args):\n    ...",
    "solution": "import io\nfrom contextlib import redirect_stdout\n\ndef print_receipt(items):\n    for name, price in items:\n        print(f\"{name}: {price}\")\n    total = sum(price for _, price in items)\n    print(f\"Итого: {total}\")\n    return total\n\ndef captured(func, *args):\n    buffer = io.StringIO()\n    with redirect_stdout(buffer):\n        result = func(*args)\n    return result, buffer.getvalue()\n\nitems = []\nfor _ in range(int(input())):\n    name, price = input().split()\n    items.append((name, int(price)))\nresult, text = captured(print_receipt, items)\nprint(repr(text))\nprint(f\"строк: {len(text.splitlines())}, результат: {result}\")",
    "method": "Пока работает блок with, print пишет в строковый буфер. Запись repr показывает переносы строк явно, и видно, что текст заканчивается на \\n. Именно эту мелочь чаще всего забывают при проверке через capsys.",
    "tests": [
     {
      "input": "2\nчай 120\nмёд 380",
      "expected": "'чай: 120\\nмёд: 380\\nИтого: 500\\n'\nстрок: 3, результат: 500"
     },
     {
      "input": "0",
      "expected": "'Итого: 0\\n'\nстрок: 1, результат: 0"
     },
     {
      "input": "1\nсыр 7",
      "expected": "'сыр: 7\\nИтого: 7\\n'\nстрок: 2, результат: 7"
     }
    ]
   },
   {
    "q": "Напишите тесты для хранилища заметок в файле. По требованиям save(path, notes) записывает список строк, полностью заменяя старое содержимое, load(path) возвращает тот же список, а для несуществующего файла — пустой список. Допишите функцию run_tests(save, load, folder): верный вариант должен пройти все assert, испорченные — нет. Параметр folder — пустая временная папка (объект Path).\n\nВходные данные:\nОдна строка — вариант: good, appends, no_file, drops_last или loses_empty.\n\nВыходные данные:\nОдна строка: «passed», если тесты прошли, или «failed», если упали.",
    "lang": "python",
    "starter": "from pathlib import Path\nfrom tempfile import TemporaryDirectory\n\ndef make(append=False, no_file=False, drop=False, lose=False):\n    def save(path, notes):\n        with open(path, \"a\" if append else \"w\", encoding=\"utf-8\") as file:\n            for note in notes[:-1] if drop else notes:\n                file.write(note + \"\\n\")\n\n    def load(path):\n        if not no_file and not path.exists():\n            return []\n        lines = path.read_text(encoding=\"utf-8\").split(\"\\n\")[:-1]\n        return [line for line in lines if line] if lose else lines\n    return save, load\n\nvariants = {\"good\": make(), \"appends\": make(append=True), \"no_file\": make(no_file=True),\n            \"drops_last\": make(drop=True), \"loses_empty\": make(lose=True)}\n\ndef run_tests(save, load, folder):\n    path = folder / \"notes.txt\"\n    # допишите проверки\n\nsave, load = variants[input()]\nwith TemporaryDirectory() as name:\n    try:\n        run_tests(save, load, Path(name))\n        print(\"passed\")\n    except (AssertionError, OSError):\n        print(\"failed\")",
    "solution": "from pathlib import Path\nfrom tempfile import TemporaryDirectory\n\ndef make(append=False, no_file=False, drop=False, lose=False):\n    def save(path, notes):\n        with open(path, \"a\" if append else \"w\", encoding=\"utf-8\") as file:\n            for note in notes[:-1] if drop else notes:\n                file.write(note + \"\\n\")\n\n    def load(path):\n        if not no_file and not path.exists():\n            return []\n        lines = path.read_text(encoding=\"utf-8\").split(\"\\n\")[:-1]\n        return [line for line in lines if line] if lose else lines\n    return save, load\n\nvariants = {\"good\": make(), \"appends\": make(append=True), \"no_file\": make(no_file=True),\n            \"drops_last\": make(drop=True), \"loses_empty\": make(lose=True)}\n\ndef run_tests(save, load, folder):\n    path = folder / \"notes.txt\"\n    assert load(folder / \"missing.txt\") == []\n    save(path, [\"чай\", \"\", \"мёд\"])\n    assert load(path) == [\"чай\", \"\", \"мёд\"]\n    save(path, [\"сыр\"])\n    assert load(path) == [\"сыр\"]\n\nsave, load = variants[input()]\nwith TemporaryDirectory() as name:\n    try:\n        run_tests(save, load, Path(name))\n        print(\"passed\")\n    except (AssertionError, OSError):\n        print(\"failed\")",
    "method": "Проверяем «записали и прочитали обратно», повторную запись и отсутствие файла. Пустая строка внутри списка — граничный случай, без неё вариант loses_empty остался бы незамеченным. Всё происходит во временной папке, которая удалится сама.",
    "tests": [
     {
      "input": "good",
      "expected": "passed"
     },
     {
      "input": "appends",
      "expected": "failed"
     },
     {
      "input": "loses_empty",
      "expected": "failed"
     }
    ]
   },
   {
    "q": "Разберите историю прогонов и определите, что делать с каждым тестом. Исходы записаны от старых к новым: «.» — прошёл, «F» — упал, «-» — теста ещё не было. У каждого прогона известна версия кода.\n\nВходные данные:\nСтрока 1 — версии кода прогонов через пробел (от 1 до 30 слов). Строка 2 — целое число n (от 1 до 50). Дальше n строк — имя теста и строка исходов такой же длины, как число прогонов. Каждый тест был хотя бы в одном прогоне.\n\nВыходные данные:\nДля каждого теста строка «имя: вывод». Вывод — первый подходящий:\n«мигает» — на одной и той же версии тест и проходил, и падал;\n«сломан с ВЕРСИЯ» — последний исход F; ВЕРСИЯ — версия прогона, с которого начались неудачи подряд до самого конца;\n«исправен» — во всех остальных случаях.",
    "lang": "python",
    "starter": "",
    "solution": "versions = input().split()\n\ndef verdict(history):\n    seen = {}\n    for version, mark in zip(versions, history):\n        if mark != \"-\":\n            seen.setdefault(version, set()).add(mark)\n    if any(len(marks) == 2 for marks in seen.values()):\n        return \"мигает\"\n    runs = [(version, mark) for version, mark in zip(versions, history) if mark != \"-\"]\n    if runs[-1][1] == \".\":\n        return \"исправен\"\n    start = runs[-1][0]\n    for version, mark in reversed(runs):\n        if mark == \".\":\n            break\n        start = version\n    return f\"сломан с {start}\"\n\nfor _ in range(int(input())):\n    name, history = input().split()\n    print(f\"{name}: {verdict(history)}\")",
    "method": "Мигание определяют только внутри одной версии: если код менялся, разные исходы объяснимы. Для поломки идём от конца к началу, пока встречается F. Найденная версия показывает, какое изменение проверять первым.",
    "tests": [
     {
      "input": "v1 v1 v2 v2 v3\n3\ntest_sum ...FF\ntest_mail .F...\ntest_new --...",
      "expected": "test_sum: мигает\ntest_mail: мигает\ntest_new: исправен"
     },
     {
      "input": "v1 v2 v3 v4\n3\ntest_total ..FF\ntest_fixed FF..\ntest_old FFFF",
      "expected": "test_total: сломан с v3\ntest_fixed: исправен\ntest_old: сломан с v1"
     },
     {
      "input": "a b c\n1\ntest_x F-F",
      "expected": "test_x: сломан с a"
     }
    ]
   },
   {
    "q": "Прочитайте отчёт в формате JUnit XML и выведите краткую сводку.\n\nВходные данные:\nОдна строка — XML. Внутри элементы testcase с атрибутами classname, name и time (секунды, дробное число). У неудачных тестов внутри есть элемент failure или error с атрибутом message, у пропущенных — skipped.\n\nВыходные данные:\nДля каждого теста с failure или error строка «classname::name: message» в порядке отчёта. Затем строка «всего A, прошло B, неудач C, пропущено D», где C — failure и error вместе. Последняя строка — «время: T с», сумма времени с двумя знаками после запятой.",
    "lang": "python",
    "starter": "import xml.etree.ElementTree as ET\n\nroot = ET.fromstring(input())",
    "solution": "import xml.etree.ElementTree as ET\n\nroot = ET.fromstring(input())\ntotal = failed = skipped = 0\nseconds = 0.0\nfor case in root.iter(\"testcase\"):\n    total += 1\n    seconds += float(case.get(\"time\"))\n    for kind in (\"failure\", \"error\"):\n        problem = case.find(kind)\n        if problem is not None:\n            failed += 1\n            print(f\"{case.get('classname')}::{case.get('name')}: {problem.get('message')}\")\n    if case.find(\"skipped\") is not None:\n        skipped += 1\nprint(f\"всего {total}, прошло {total - failed - skipped}, неудач {failed}, пропущено {skipped}\")\nprint(f\"время: {seconds:.2f} с\")",
    "method": "Метод iter находит testcase на любой глубине, поэтому неважно, обёрнуты ли они в testsuites. Найденный элемент сравниваем с None. Считаем сами, а не берём готовые числа из заголовка: они могут отличаться у разных программ.",
    "tests": [
     {
      "input": "<testsuites><testsuite><testcase classname=\"test_io\" name=\"test_save\" time=\"0.25\" /><testcase classname=\"test_io\" name=\"test_bad\" time=\"0.5\"><failure message=\"assert 1 == 2\">E</failure></testcase></testsuite></testsuites>",
      "expected": "test_io::test_bad: assert 1 == 2\nвсего 2, прошло 1, неудач 1, пропущено 0\nвремя: 0.75 с"
     },
     {
      "input": "<testsuite><testcase classname=\"test_a\" name=\"test_win\" time=\"0\"><skipped message=\"только для Windows\" /></testcase><testcase classname=\"test_a\" name=\"test_db\" time=\"1.5\"><error message=\"нет базы\" /></testcase><testcase classname=\"test_b\" name=\"test_ok\" time=\"0.25\" /></testsuite>",
      "expected": "test_a::test_db: нет базы\nвсего 3, прошло 1, неудач 1, пропущено 1\nвремя: 1.75 с"
     },
     {
      "input": "<testsuite></testsuite>",
      "expected": "всего 0, прошло 0, неудач 0, пропущено 0\nвремя: 0.00 с"
     }
    ]
   },
   {
    "q": "Напишите свой MonkeyPatch. Методы setattr(target, name, value), setitem(mapping, key, value) и delitem(mapping, key) меняют данные и запоминают прежнее состояние, undo() возвращает всё назад. Если у объекта нет атрибута, setattr выбрасывает AttributeError и ничего не меняет. Ключа в словаре раньше могло не быть.\n\nВходные данные:\nПервая строка — начальный словарь config: пары ключ=значение через пробел. Вторая строка — целое число n (от 1 до 30). Дальше n команд: «item КЛЮЧ ЗНАЧЕНИЕ», «del КЛЮЧ» (ключ есть в словаре), «attr ИМЯ ЗНАЧЕНИЕ» — замена атрибута объекта shop. У shop есть атрибуты rate и city со значениями 90 и Минск.\n\nВыходные данные:\nДля каждой команды attr с неизвестным именем строка «нет атрибута ИМЯ». Затем две строки: «во время: ...» и «после undo: ...». В каждой — пары config по алфавиту ключей, потом rate и city в виде ключ=значение, всё через пробел.",
    "lang": "python",
    "starter": "class Shop:\n    def __init__(self):\n        self.rate = \"90\"\n        self.city = \"Минск\"\n\nclass MonkeyPatch:\n    def __init__(self):\n        self.saved = []\n\n    # допишите setattr, setitem, delitem и undo\n\ndef show(config, shop):\n    pairs = [f\"{key}={config[key]}\" for key in sorted(config)]\n    return \" \".join(pairs + [f\"rate={shop.rate}\", f\"city={shop.city}\"])",
    "solution": "MISSING = object()\n\nclass Shop:\n    def __init__(self):\n        self.rate = \"90\"\n        self.city = \"Минск\"\n\nclass MonkeyPatch:\n    def __init__(self):\n        self.saved = []\n\n    def setattr(self, target, name, value):\n        old = getattr(target, name)          # нет атрибута — будет AttributeError\n        self.saved.append(lambda: setattr(target, name, old))\n        setattr(target, name, value)\n\n    def remember(self, mapping, key):\n        old = mapping.get(key, MISSING)\n        if old is MISSING:\n            self.saved.append(lambda: mapping.pop(key, None))\n        else:\n            self.saved.append(lambda: mapping.update({key: old}))\n\n    def setitem(self, mapping, key, value):\n        self.remember(mapping, key)\n        mapping[key] = value\n\n    def delitem(self, mapping, key):\n        self.remember(mapping, key)\n        del mapping[key]\n\n    def undo(self):\n        while self.saved:\n            self.saved.pop()()\n\ndef show(config, shop):\n    pairs = [f\"{key}={config[key]}\" for key in sorted(config)]\n    return \" \".join(pairs + [f\"rate={shop.rate}\", f\"city={shop.city}\"])\n\nconfig = dict(pair.split(\"=\") for pair in input().split())\nshop = Shop()\npatch = MonkeyPatch()\nfor _ in range(int(input())):\n    command, name, *value = input().split()\n    if command == \"item\":\n        patch.setitem(config, name, value[0])\n    elif command == \"del\":\n        patch.delitem(config, name)\n    else:\n        try:\n            patch.setattr(shop, name, value[0])\n        except AttributeError:\n            print(\"нет атрибута\", name)\nprint(\"во время:\", show(config, shop))\npatch.undo()\nprint(\"после undo:\", show(config, shop))",
    "method": "Каждое действие отмены — маленькая функция в списке, а метод pop берёт их с конца. Если идти с начала, после двух замен одного ключа осталось бы промежуточное значение. Особый объект MISSING отличает «ключа не было» от «значение None».",
    "tests": [
     {
      "input": "mode=prod\n3\nitem mode test\nitem mode debug\nattr rate 1",
      "expected": "во время: mode=debug rate=1 city=Минск\nпосле undo: mode=prod rate=90 city=Минск"
     },
     {
      "input": "a=1 b=2\n3\ndel a\nitem c 3\nattr town Брест",
      "expected": "нет атрибута town\nво время: b=2 c=3 rate=90 city=Минск\nпосле undo: a=1 b=2 rate=90 city=Минск"
     },
     {
      "input": "x=1\n4\nitem new 5\ndel new\nitem new 6\nattr city Гомель",
      "expected": "во время: new=6 x=1 rate=90 city=Гомель\nпосле undo: x=1 rate=90 city=Минск"
     }
    ]
   },
   {
    "q": "Оцените выгоду от параллельного запуска. Тесты раздаются по порядку: очередной тест получает процесс, который освободится раньше всех (при равенстве — с меньшим номером). Запуск каждого процесса занимает одинаковое время, все стартуют одновременно. При одном процессе отдельный запуск не нужен.\n\nВходные данные:\nСтрока 1 — целое число w (от 1 до 32) — число процессов. Строка 2 — время запуска процесса в миллисекундах (целое, от 0 до 10000). Строка 3 — длительности тестов в миллисекундах через пробел (от 1 до 200 целых чисел от 1 до 100000).\n\nВыходные данные:\nПервая строка — «подряд: A мс, параллельно: B мс». Вторая строка — загрузка процессов: сумма длительностей тестов каждого процесса через пробел. Третья строка — «выгодно», если B меньше A, иначе «не выгодно».",
    "lang": "python",
    "starter": "",
    "solution": "workers = int(input())\nstart = int(input())\ntimes = list(map(int, input().split()))\n\nload = [0] * workers\nfor time in times:\n    free = load.index(min(load))\n    load[free] += time\none_by_one = sum(times)\ntogether = max(load) + (start if workers > 1 else 0)\nprint(f\"подряд: {one_by_one} мс, параллельно: {together} мс\")\nprint(*load)\nprint(\"выгодно\" if together < one_by_one else \"не выгодно\")",
    "method": "Метод index возвращает первый подходящий номер, так выполняется условие о равенстве. Время прогона определяет самый загруженный процесс. Если один тест идёт дольше всех остальных вместе, новые процессы уже не помогут: нужно ускорять сам тест.",
    "tests": [
     {
      "input": "4\n300\n1000 1000 1000 1000 1000 1000 1000 1000",
      "expected": "подряд: 8000 мс, параллельно: 2300 мс\n2000 2000 2000 2000\nвыгодно"
     },
     {
      "input": "3\n500\n10 20 5 5",
      "expected": "подряд: 40 мс, параллельно: 520 мс\n10 20 10\nне выгодно"
     },
     {
      "input": "1\n900\n30 40",
      "expected": "подряд: 70 мс, параллельно: 70 мс\n70\nне выгодно"
     }
    ]
   },
   {
    "q": "Найдите тест, который портит данные. Последний тест набора отдельно проходит, а в общем прогоне падает: один из предыдущих тестов оставляет после себя мусор. Ищите делением пополам: запускайте первую половину подозреваемых вместе с последним тестом. Если он упал, виновник в этой половине, иначе во второй. Первая половина из m тестов — это первые m // 2. Поиск закончен, когда остался один подозреваемый.\n\nВходные данные:\nСтрока 1 — имена тестов через пробел в порядке запуска (от 2 до 1000, имена разные). Строка 2 — имя виновника (один из них, не последний). Программа вправе использовать его только внутри функции fails.\n\nВыходные данные:\nДля каждого прогона строка «прогон N: K тестов, упал» или «прогон N: K тестов, прошёл», где K — число запущенных тестов вместе с последним. Последняя строка — «виновник: ИМЯ».",
    "lang": "python",
    "starter": "*suspects, victim = input().split()\npolluter = input()\n\ndef fails(selected):\n    \"\"\"Запускает выбранные тесты, затем victim. True, если victim упал.\"\"\"\n    return polluter in selected",
    "solution": "*suspects, victim = input().split()\npolluter = input()\n\ndef fails(selected):\n    \"\"\"Запускает выбранные тесты, затем victim. True, если victim упал.\"\"\"\n    return polluter in selected\n\nruns = 0\nwhile len(suspects) > 1:\n    half = suspects[:len(suspects) // 2]\n    runs += 1\n    failed = fails(half)\n    print(f\"прогон {runs}: {len(half) + 1} тестов, {'упал' if failed else 'прошёл'}\")\n    suspects = half if failed else suspects[len(half):]\nprint(\"виновник:\", suspects[0])",
    "method": "После каждого прогона подозреваемых становится вдвое меньше, поэтому из тысячи тестов виновник находится примерно за десять прогонов. Если в половине всё прошло, её проверять больше не нужно. Найдя виновника, чините его уборку, а не порядок тестов.",
    "tests": [
     {
      "input": "test_a test_b test_c test_d test_total\ntest_c",
      "expected": "прогон 1: 3 тестов, прошёл\nпрогон 2: 2 тестов, упал\nвиновник: test_c"
     },
     {
      "input": "test_a test_b\ntest_a",
      "expected": "виновник: test_a"
     },
     {
      "input": "t1 t2 t3 t4 t5 t6 t7 end\nt1",
      "expected": "прогон 1: 4 тестов, упал\nпрогон 2: 2 тестов, упал\nвиновник: t1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое tmp_path?",
    "o": [
     "Строка с именем текущей папки",
     "Функция, которая удаляет файлы",
     "Объект Path с отдельной папкой для теста",
     "Папка, общая для всех тестов"
    ],
    "a": 2,
    "e": "Каждый тест получает свою пустую папку в виде объекта pathlib.Path."
   },
   {
    "q": "Как получить напечатанный текст через capsys?",
    "o": [
     "capsys.readouterr().out",
     "capsys.text",
     "capsys.print()",
     "capsys.stdout.read()"
    ],
    "a": 0,
    "e": "Метод readouterr возвращает объект с частями out и err и очищает накопленное."
   },
   {
    "q": "Функция выполнила print(\"ок\"). Что окажется в out?",
    "o": [
     "\"ок\"",
     "\"ок\\n\"",
     "[\"ок\"]",
     "\"print ок\""
    ],
    "a": 1,
    "e": "Функция print добавляет в конце перенос строки, и его нужно учитывать в проверке."
   },
   {
    "q": "Когда monkeypatch возвращает исходные значения?",
    "o": [
     "После вызова import",
     "Только если тест прошёл",
     "Сам, после окончания теста",
     "После перезапуска pytest"
    ],
    "a": 2,
    "e": "Фикстура отменяет все замены при уборке, даже если тест упал."
   },
   {
    "q": "Чем mocker.patch отличается от monkeypatch.setattr?",
    "o": [
     "Работает только с классами",
     "Меняет файл программы на диске",
     "Замена запоминает, как её вызывали",
     "Не отменяет замену после теста"
    ],
    "a": 2,
    "e": "Объект-заменитель позволяет проверить число вызовов и аргументы."
   },
   {
    "q": "Какая команда запустит тесты в четырёх процессах?",
    "o": [
     "pytest -p 4",
     "pytest --jobs 4",
     "pytest -n 4",
     "pytest -x 4"
    ],
    "a": 2,
    "e": "Ключ -n добавляет плагин pytest-xdist."
   },
   {
    "q": "Сколько раз создастся фикстура scope=\"session\" при pytest -n 4?",
    "o": [
     "Один раз на все процессы",
     "По одному разу в каждом процессе",
     "Ни одного раза",
     "По разу на каждый тест"
    ],
    "a": 1,
    "e": "Процессы не делят память, поэтому у каждого своя копия такой фикстуры."
   },
   {
    "q": "Тест падает в общем прогоне, но проходит отдельно. Что это значит?",
    "o": [
     "Он написан без единого assert",
     "Он зависит от того, что сделали другие тесты",
     "В нём ошибка синтаксиса",
     "pytest установлен неправильно"
    ],
    "a": 1,
    "e": "Кто-то оставил изменённые данные. Виновника удобно искать делением пополам."
   },
   {
    "q": "Какой тест называют мигающим?",
    "o": [
     "Который выполняется дольше секунды",
     "Который помечен словом skip",
     "Который проверяет вывод на экран",
     "Который на одном коде то проходит, то падает"
    ],
    "a": 3,
    "e": "Причины обычно в времени, случайности, сети или порядке тестов."
   },
   {
    "q": "Зачем нужен ключ --junitxml=report.xml?",
    "o": [
     "Чтобы запускать тесты на Java",
     "Чтобы сохранить отчёт для сервера сборки",
     "Чтобы ускорить повторный прогон",
     "Чтобы прочитать тесты из файла"
    ],
    "a": 1,
    "e": "Формат JUnit XML понимают почти все системы автоматической сборки."
   }
  ]
 },
 {
  "id": "ts-4-1",
  "body": "## Зачем нужны ненастоящие объекты\nДо сих пор мы тестировали функции, которые получают данные и возвращают ответ. Но настоящая программа обращается к внешнему миру: списывает деньги, отправляет письма, запрашивает погоду с чужого сервера. Проверять такой код «по-настоящему» неудобно:\n- **опасно** — тест может списать реальные деньги или разослать письма клиентам;\n- **медленно** — каждый запрос по сети занимает десятки и сотни миллисекунд;\n- **ненадёжно** — чужой сервер недоступен, и тест падает, хотя наш код исправен;\n- **неудобно** — трудно заставить настоящий банк ответить «сервер перегружен» именно в момент теста.\n\nРешение такое же, как в кино: в опасной сцене вместо актёра снимается дублёр. **Mock-объект** — это объект-дублёр, который:\n- притворяется настоящим и отвечает так, как мы ему велели;\n- запоминает, как его вызывали, чтобы тест мог это проверить.\n\nВ Python всё нужное лежит в стандартном модуле `unittest.mock`. Он работает и в unittest, и в pytest.\n\n## Первый Mock\nПредставим функцию, которая оформляет заказ. Платёжный сервис она получает параметром, поэтому в тесте вместо него легко передать дублёра.\n```python\nfrom unittest.mock import Mock\n\ndef buy(price, bank):\n    if bank.charge(price):\n        return \"оплачено\"\n    return \"отказ\"\n\nbank = Mock()                       # дублёр банка\nbank.charge.return_value = True     # на вызов charge() отвечать True\nprint(buy(500, bank))               # оплачено\n\nbank.charge.return_value = False\nprint(buy(500, bank))               # отказ\n```\nМы нигде не описывали метод `charge`. Объект `Mock` создаёт атрибуты сам в момент первого обращения. Каждый такой атрибут — тоже `Mock`, его можно вызвать, и у него есть свои атрибуты.\n```python\nfrom unittest.mock import Mock\n\nm = Mock()\nprint(m.user is m.user)             # True — второй раз вернулся тот же объект\nm.user.name = \"Аня\"                 # обычное присваивание тоже работает\nprint(m.user.name)                  # Аня\nprint(type(m.anything()).__name__)  # Mock — без настройки вызов возвращает новый Mock\n```\n\n> Последняя строка важна: ненастроенный mock возвращает не `None`, а другой mock. А он в условии `if` считается истиной.\n\n## return_value: что ответить\nАтрибут `return_value` задаёт ответ на вызов. Его можно указать сразу при создании:\n```python\nfrom unittest.mock import Mock\n\nget_price = Mock(return_value=90)\nprint(get_price())                  # 90\nprint(get_price(\"яблоко\", 5))       # 90 — аргументы на ответ не влияют\n```\nНастройки вложенных методов удобно передать одним словарём: `Mock(**{\"charge.return_value\": True})`. Для цепочки вызовов `db.cursor().fetchone()` настраивают ответ ответа:\n```python\nfrom unittest.mock import Mock\n\ndb = Mock()\ndb.cursor.return_value.fetchone.return_value = (1, \"Аня\")\nprint(db.cursor().fetchone())       # (1, 'Аня')\n```\n\n## side_effect: ответ посложнее\n`return_value` всегда одинаков. Когда нужно поведение интереснее, используют `side_effect`. У него три режима.\n\n### Исключение\nЕсли присвоить класс или объект исключения, вызов это исключение выбросит. Так проверяют обработку аварий, которые в жизни случаются редко:\n```python\nfrom unittest.mock import Mock\n\ndef get_weather(client):\n    try:\n        return client.fetch()\n    except ConnectionError:\n        return \"нет связи\"\n\nclient = Mock()\nclient.fetch.side_effect = ConnectionError(\"сервер молчит\")\nprint(get_weather(client))          # нет связи\n```\n\n### Список ответов\nЕсли присвоить список, каждый вызов отдаёт следующий элемент. Если элемент — исключение, оно выбрасывается. Когда список закончится, лишний вызов вызовет `StopIteration`.\n```python\nfrom unittest.mock import Mock\n\nread = Mock(side_effect=[20, 21, TimeoutError()])\nprint(read())                       # 20\nprint(read())                       # 21\ntry:\n    read()\nexcept TimeoutError:\n    print(\"третий вызов упал\")      # третий вызов упал\n```\n\n### Функция\nЕсли присвоить функцию, mock вызовет её с теми же аргументами и вернёт её ответ. Удобно, когда ответ зависит от запроса:\n```python\nfrom unittest.mock import Mock\n\nprices = {\"чай\": 100, \"кофе\": 250}\nget_price = Mock(side_effect=lambda name: prices[name])\nprint(get_price(\"кофе\"))            # 250\nprint(get_price.call_count)         # 1 — вызовы при этом тоже записываются\n```\nЕсли заданы и `side_effect`, и `return_value`, главным будет `side_effect`. Чтобы отключить его, присвойте `None`.\n\n## Проверяем, как вызывали дублёра\nЧасто важен не ответ функции, а её **действие**: письмо отправлено, причём один раз и на верный адрес. Mock записывает каждый вызов:\n```python\nfrom unittest.mock import Mock\n\nsend = Mock()\nsend(\"anna@mail.ru\", subject=\"Привет\")\nsend(\"oleg@mail.ru\", subject=\"Чек\")\n\nprint(send.called)                      # True — вызывали хотя бы раз\nprint(send.call_count)                  # 2\nprint(send.call_args.args)              # ('oleg@mail.ru',) — последний вызов\nprint(send.call_args.kwargs)            # {'subject': 'Чек'}\nfor c in send.call_args_list:           # все вызовы по порядку\n    print(c.args[0])\n# anna@mail.ru\n# oleg@mail.ru\n```\n\n### assert_called_once()\nМетод проходит молча, если вызов был ровно один, и выбрасывает `AssertionError` в остальных случаях — и при нуле, и при двух вызовах. Это защита от двойного списания денег.\n```python\nfrom unittest.mock import Mock\n\npay = Mock()\npay(100)\npay.assert_called_once()            # всё в порядке, ничего не печатается\npay(100)\ntry:\n    pay.assert_called_once()\nexcept AssertionError as error:\n    print(str(error).splitlines()[0])\n# Expected 'mock' to have been called once. Called 2 times.\n```\n\n### assert_called_with()\nПроверяет аргументы **последнего** вызова. Аргументы должны совпасть полностью, включая способ передачи: `f(1)` и `f(x=1)` — разные вызовы для обычного Mock.\n```python\nfrom unittest.mock import Mock\n\npay = Mock()\npay(100, currency=\"RUB\")\npay.assert_called_with(100, currency=\"RUB\")     # верно\ntry:\n    pay.assert_called_with(200, currency=\"RUB\")\nexcept AssertionError as error:\n    print(\"AssertionError\")                      # AssertionError\n```\n\n### Родственные проверки\n- `assert_called_once_with(...)` — ровно один вызов и ровно с такими аргументами. Самая полезная из всех.\n- `assert_any_call(...)` — среди вызовов был хотя бы один такой.\n- `assert_not_called()` — не вызывали ни разу. Например, при пустой корзине банк трогать нельзя.\n- `assert_has_calls([call(1), call(2)])` — вызовы шли подряд в таком порядке. `call` импортируется из `unittest.mock`.\n\nЕсли один из аргументов неважен или заранее неизвестен, вместо него ставят `ANY`: он равен чему угодно.\n```python\nfrom unittest.mock import Mock, ANY\n\nsave = Mock()\nsave(\"заказ\", 1735689600)           # второе число — время, оно каждый раз новое\nsave.assert_called_once_with(\"заказ\", ANY)\nprint(ANY == 5, ANY == \"текст\")     # True True\n```\nМетод `reset_mock()` стирает записи о вызовах, но сохраняет настроенные ответы.\n\n## MagicMock\nОбычный `Mock` не умеет магические методы: `len(m)`, `m[0]`, `for x in m`, `with m`. `MagicMock` — это тот же `Mock`, в котором они уже подготовлены.\n```python\nfrom unittest.mock import Mock, MagicMock\n\ntry:\n    len(Mock())\nexcept TypeError as error:\n    print(error)                    # object of type 'Mock' has no len()\n\ncart = MagicMock()\nprint(len(cart), list(cart))        # 0 [] — ответы по умолчанию\ncart.__len__.return_value = 3\ncart.__getitem__.return_value = \"чай\"\nprint(len(cart), cart[0])           # 3 чай\n```\nЕщё один частый случай — дублёр для `with`. То, что попадёт в переменную после `as`, — это ответ метода `__enter__`:\n```python\nfrom unittest.mock import MagicMock\n\nopener = MagicMock()\nopener.return_value.__enter__.return_value.read.return_value = \"данные\"\nwith opener(\"a.txt\") as f:\n    print(f.read())                 # данные\nopener.assert_called_once_with(\"a.txt\")\n```\nЕсли магические методы не нужны, берите `Mock`: он раньше укажет на неожиданное использование.\n\n## spec: дублёр по образцу\nМягкость Mock опасна: он согласится на любой метод, даже с опечаткой. Допустим, в классе метод называется `charge`, а в коде по ошибке написано `chrage`. С обычным Mock тест пройдёт, а в жизни программа упадёт.\n\nПараметр `spec` передаёт образец — класс или объект. Дублёр разрешит только те имена, которые есть у образца.\n```python\nfrom unittest.mock import Mock\n\nclass Bank:\n    def charge(self, amount):\n        return True\n\nbank = Mock(spec=Bank)\nbank.charge(100)                    # такой метод есть\ntry:\n    bank.chrage(100)\nexcept AttributeError as error:\n    print(error)                    # Mock object has no attribute 'chrage'\nprint(isinstance(bank, Bank))       # True\n```\nУ `spec` есть предел: набор аргументов он не проверяет. Для этого служит `create_autospec` — он повторяет и сигнатуры методов.\n```python\nfrom unittest.mock import create_autospec\n\nclass Bank:\n    def charge(self, amount):\n        return True\n\nbank = create_autospec(Bank, instance=True)\ntry:\n    bank.charge(100, \"RUB\")\nexcept TypeError as error:\n    print(error)                    # too many positional arguments\n```\n> Хорошая привычка: создавать дублёра класса только со `spec` или через `create_autospec`.\n\n## Mock в настоящем тесте\nСоберём всё в тесте на unittest. Каждый тест создаёт дублёра в `setUp`, поэтому записи о вызовах не смешиваются.\n```python\nimport io\nimport unittest\nfrom unittest.mock import Mock\n\ndef checkout(total, bank, mailer):\n    if total <= 0:\n        return False\n    if not bank.charge(total):\n        return False\n    mailer.send(\"Оплачено: \" + str(total))\n    return True\n\nclass CheckoutTest(unittest.TestCase):\n    def setUp(self):\n        self.bank = Mock()\n        self.mailer = Mock()\n\n    def test_success_sends_one_letter(self):\n        self.bank.charge.return_value = True\n        self.assertTrue(checkout(300, self.bank, self.mailer))\n        self.bank.charge.assert_called_once_with(300)\n        self.mailer.send.assert_called_once_with(\"Оплачено: 300\")\n\n    def test_refusal_sends_nothing(self):\n        self.bank.charge.return_value = False\n        self.assertFalse(checkout(300, self.bank, self.mailer))\n        self.mailer.send.assert_not_called()\n\n    def test_empty_cart_does_not_touch_bank(self):\n        self.assertFalse(checkout(0, self.bank, self.mailer))\n        self.bank.charge.assert_not_called()\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(CheckoutTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(result.testsRun, len(result.failures), len(result.errors))    # 3 0 0\n```\nПоследние три строки запускают класс тестов прямо из программы и прячут подробный отчёт в `io.StringIO`. В обычном проекте они не нужны: там тесты запускает команда `python -m unittest`. Мы же будем так делать в задачах, чтобы увидеть короткий итог. `testsRun` — сколько тестов выполнено, `failures` — где не сошлась проверка, `errors` — где случилась другая ошибка.\n\n## Частые ошибки\n- Забыть скобки: `pay.assert_called_once` без `()` ничего не проверяет, и тест всегда зелёный.\n- Писать `assert pay.called_with(100)`. Такой проверки не существует. Современный Python распознаёт подобные опечатки и выбрасывает `AttributeError`, но старые версии молча возвращали истину.\n- Проверять `assert_called_with`, когда вызовов несколько: метод смотрит только на последний.\n- Подменить саму проверяемую функцию. Тогда тест проверяет mock, а не ваш код.\n- Ждать, что изменённый список сохранится в записи. Mock помнит **ссылку** на аргумент: если код потом очистит список, в `call_args` тоже будет пустой список.\n\n## Итоги\n- Mock — дублёр, который отвечает по заказу и запоминает вызовы.\n- `return_value` задаёт постоянный ответ, `side_effect` — исключение, очередь ответов или функцию.\n- `assert_called_once_with` проверяет и число вызовов, и аргументы.\n- `MagicMock` умеет `len`, индексы, `for` и `with`.\n- `spec` и `create_autospec` не дают дублёру принять то, чего нет у настоящего класса.",
  "tasks": [
   {
    "q": "В программе уже есть функция «total_price»: она спрашивает цену у параметра «get_price» и умножает её на количество. Создайте объект Mock, который на любой вызов отвечает заданной ценой, передайте его в функцию и напечатайте результат, а затем число вызовов дублёра.\n\nВходные данные:\nВ первой строке — целое число, цена (от 1 до 10000). Во второй строке — целое число, количество (от 1 до 100).\n\nВыходные данные:\nДве строки: в первой — результат функции, во второй — сколько раз был вызван дублёр.",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\ndef total_price(name, count, get_price):\n    return get_price(name) * count\n\nprice = int(input())\ncount = int(input())\n# создайте дублёра get_price и вызовите total_price(\"чай\", count, get_price)",
    "solution": "from unittest.mock import Mock\n\ndef total_price(name, count, get_price):\n    return get_price(name) * count\n\nprice = int(input())\ncount = int(input())\nget_price = Mock(return_value=price)\nprint(total_price(\"чай\", count, get_price))\nprint(get_price.call_count)",
    "method": "Ответ дублёра задаёт return_value. Функция вызывает его один раз, поэтому call_count равен 1. Аргумент «чай» на ответ не влияет: Mock отвечает одинаково на любой вызов.",
    "tests": [
     {
      "input": "100\n3",
      "expected": "300\n1"
     },
     {
      "input": "45\n10",
      "expected": "450\n1"
     },
     {
      "input": "9999\n1",
      "expected": "9999\n1"
     }
    ]
   },
   {
    "q": "Функция «notify» рассылает сообщения через параметр «send». Передайте ей Mock и по его записям напечатайте, кому и что было отправлено. Саму функцию не меняйте.\n\nВходные данные:\nОдна строка — имена через пробел (от 1 до 10 слов).\n\nВыходные данные:\nСначала по одной строке на каждый вызов дублёра в формате «имя: текст». В последней строке — число вызовов.",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\ndef notify(names, send):\n    for name in names:\n        if name[0].isupper():\n            send(name, text=\"Привет, \" + name + \"!\")\n\nnames = input().split()",
    "solution": "from unittest.mock import Mock\n\ndef notify(names, send):\n    for name in names:\n        if name[0].isupper():\n            send(name, text=\"Привет, \" + name + \"!\")\n\nnames = input().split()\nsend = Mock()\nnotify(names, send)\nfor c in send.call_args_list:\n    print(c.args[0] + \": \" + c.kwargs[\"text\"])\nprint(send.call_count)",
    "method": "Все вызовы хранятся в call_args_list. У каждой записи есть args — кортеж позиционных аргументов и kwargs — словарь именованных. Имена с маленькой буквы функция пропускает, поэтому в записях их нет.",
    "tests": [
     {
      "input": "Аня Олег",
      "expected": "Аня: Привет, Аня!\nОлег: Привет, Олег!\n2"
     },
     {
      "input": "Аня кот Вера",
      "expected": "Аня: Привет, Аня!\nВера: Привет, Вера!\n2"
     },
     {
      "input": "кот пёс",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Функция «average_temperature» три раза опрашивает датчик методом «read» и возвращает среднее. Сделайте дублёра датчика, который при первом, втором и третьем вызове отдаёт разные числа из входных данных.\n\nВходные данные:\nОдна строка — три целых числа через пробел (от -50 до 50).\n\nВыходные данные:\nОдно число — результат функции, округлённый до одного знака после точки, например 20.0.",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\ndef average_temperature(sensor):\n    values = [sensor.read() for _ in range(3)]\n    return sum(values) / 3\n\nnumbers = [int(x) for x in input().split()]",
    "solution": "from unittest.mock import Mock\n\ndef average_temperature(sensor):\n    values = [sensor.read() for _ in range(3)]\n    return sum(values) / 3\n\nnumbers = [int(x) for x in input().split()]\nsensor = Mock()\nsensor.read.side_effect = numbers\nprint(f\"{average_temperature(sensor):.1f}\")",
    "method": "Список в side_effect — это очередь ответов: каждый вызов забирает следующий элемент. Настраиваем именно метод read, а не весь объект sensor.",
    "tests": [
     {
      "input": "19 20 21",
      "expected": "20.0"
     },
     {
      "input": "-10 0 5",
      "expected": "-1.7"
     },
     {
      "input": "1 1 2",
      "expected": "1.3"
     }
    ]
   },
   {
    "q": "Напишите функцию «fetch_with_retry(client, attempts)». Она вызывает метод «client.fetch()». Если тот выбросил ConnectionError, функция пробует снова, но всего делает не больше «attempts» попыток. При успехе она возвращает ответ, а если все попытки неудачны — строку «нет связи». Проверьте функцию с дублёром: слово «сбой» во входных данных означает ConnectionError, любое другое слово — обычный ответ.\n\nВходные данные:\nВ первой строке — целое число attempts (от 1 до 5). Во второй строке — слова через пробел, ответы сервера по порядку (их не меньше, чем attempts).\n\nВыходные данные:\nДве строки: результат функции и число вызовов «fetch».",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\ndef fetch_with_retry(client, attempts):\n    return client.fetch()\n\nattempts = int(input())\nwords = input().split()",
    "solution": "from unittest.mock import Mock\n\ndef fetch_with_retry(client, attempts):\n    for _ in range(attempts):\n        try:\n            return client.fetch()\n        except ConnectionError:\n            pass\n    return \"нет связи\"\n\nattempts = int(input())\nwords = input().split()\nclient = Mock()\nclient.fetch.side_effect = [ConnectionError() if w == \"сбой\" else w for w in words]\nprint(fetch_with_retry(client, attempts))\nprint(client.fetch.call_count)",
    "method": "В списке side_effect можно смешать обычные ответы и исключения: исключения mock выбрасывает, остальное возвращает. Число вызовов показывает, что после успеха функция остановилась и лишних запросов не делала.",
    "tests": [
     {
      "input": "3\nсбой сбой погода",
      "expected": "погода\n3"
     },
     {
      "input": "2\nсбой сбой погода",
      "expected": "нет связи\n2"
     },
     {
      "input": "4\nсолнце сбой сбой сбой",
      "expected": "солнце\n1"
     }
    ]
   },
   {
    "q": "Функция «convert» переводит сумму в рубли, а курс валюты узнаёт у параметра «get_rate». Сделайте дублёра, ответ которого зависит от валюты: курсы заданы словарём «RATES». Если валюты в словаре нет, дублёр должен выбросить KeyError, а программа — напечатать «неизвестная валюта».\n\nВходные данные:\nВ первой строке — целое число, сумма (от 1 до 1000). Во второй строке — код валюты, например USD.\n\nВыходные данные:\nОдна строка: сумма в рублях или текст «неизвестная валюта».",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\nRATES = {\"USD\": 90, \"EUR\": 100, \"CNY\": 12}\n\ndef convert(amount, currency, get_rate):\n    return amount * get_rate(currency)\n\namount = int(input())\ncurrency = input()",
    "solution": "from unittest.mock import Mock\n\nRATES = {\"USD\": 90, \"EUR\": 100, \"CNY\": 12}\n\ndef convert(amount, currency, get_rate):\n    return amount * get_rate(currency)\n\namount = int(input())\ncurrency = input()\nget_rate = Mock(side_effect=lambda code: RATES[code])\ntry:\n    print(convert(amount, currency, get_rate))\nexcept KeyError:\n    print(\"неизвестная валюта\")",
    "method": "Функция в side_effect получает те же аргументы, что и сам дублёр, и её ответ становится ответом mock. Исключение из этой функции тоже выходит наружу, поэтому его ловит обычный try.",
    "tests": [
     {
      "input": "10\nUSD",
      "expected": "900"
     },
     {
      "input": "5\nCNY",
      "expected": "60"
     },
     {
      "input": "7\nGBP",
      "expected": "неизвестная валюта"
     }
    ]
   },
   {
    "q": "Есть три версии функции оплаты: одна правильная и две с ошибками. Допишите функцию «is_correct(pay)»: она создаёт дублёра банка, вызывает «pay(bank, 500)» и проверяет, что метод «charge» был вызван ровно один раз с аргументом 500. Верните True, если проверка прошла, и False, если mock сообщил об ошибке.\n\nВходные данные:\nОдна строка — номер версии: 1, 2 или 3.\n\nВыходные данные:\nОдно слово: «верно» или «ошибка».",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\ndef pay_a(bank, amount):\n    bank.charge(amount)\n    bank.charge(amount)\n\ndef pay_b(bank, amount):\n    bank.charge(amount)\n\ndef pay_c(bank, amount):\n    bank.charge(amount * 100)\n\ndef is_correct(pay):\n    return True\n\nversions = {\"1\": pay_a, \"2\": pay_b, \"3\": pay_c}\nprint(\"верно\" if is_correct(versions[input()]) else \"ошибка\")",
    "solution": "from unittest.mock import Mock\n\ndef pay_a(bank, amount):\n    bank.charge(amount)\n    bank.charge(amount)\n\ndef pay_b(bank, amount):\n    bank.charge(amount)\n\ndef pay_c(bank, amount):\n    bank.charge(amount * 100)\n\ndef is_correct(pay):\n    bank = Mock()\n    pay(bank, 500)\n    try:\n        bank.charge.assert_called_once_with(500)\n    except AssertionError:\n        return False\n    return True\n\nversions = {\"1\": pay_a, \"2\": pay_b, \"3\": pay_c}\nprint(\"верно\" if is_correct(versions[input()]) else \"ошибка\")",
    "method": "assert_called_once_with проверяет сразу два условия: число вызовов и аргументы. Метод assert_called_with пропустил бы версию 1, а assert_called_once — версию 3.",
    "tests": [
     {
      "input": "1",
      "expected": "ошибка"
     },
     {
      "input": "2",
      "expected": "верно"
     },
     {
      "input": "3",
      "expected": "ошибка"
     }
    ]
   },
   {
    "q": "Создайте дублёра класса «Storage» с параметром spec. Для каждого имени из входных данных попробуйте вызвать у дублёра метод с таким именем и сообщите, разрешён ли он.\n\nВходные данные:\nОдна строка — имена методов через пробел (от 1 до 10 слов).\n\nВыходные данные:\nПо одной строке на имя: «имя: есть» или «имя: нет».",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\nclass Storage:\n    def save(self, key, value):\n        pass\n\n    def load(self, key):\n        pass\n\n    def delete(self, key):\n        pass\n\nnames = input().split()",
    "solution": "from unittest.mock import Mock\n\nclass Storage:\n    def save(self, key, value):\n        pass\n\n    def load(self, key):\n        pass\n\n    def delete(self, key):\n        pass\n\nnames = input().split()\nstorage = Mock(spec=Storage)\nfor name in names:\n    try:\n        getattr(storage, name)()\n        print(name + \": есть\")\n    except AttributeError:\n        print(name + \": нет\")",
    "method": "Функция getattr берёт атрибут по имени из строки. Дублёр со spec знает только имена из класса Storage, а на остальные отвечает AttributeError. Обычный Mock согласился бы на любое имя. Аргументы методов spec не проверяет, поэтому пустой вызов проходит.",
    "tests": [
     {
      "input": "save load",
      "expected": "save: есть\nload: есть"
     },
     {
      "input": "sava delete",
      "expected": "sava: нет\ndelete: есть"
     },
     {
      "input": "remove clear",
      "expected": "remove: нет\nclear: нет"
     }
    ]
   },
   {
    "q": "Функция «describe» работает с корзиной через «len» и индексы. Настройте MagicMock так, чтобы длина корзины и её первый товар были взяты из входных данных, и напечатайте ответ функции.\n\nВходные данные:\nВ первой строке — целое число, длина корзины (от 0 до 100). Во второй строке — название товара.\n\nВыходные данные:\nОдна строка — ответ функции «describe».",
    "lang": "python",
    "starter": "from unittest.mock import MagicMock\n\ndef describe(cart):\n    if len(cart) == 0:\n        return \"корзина пуста\"\n    return \"товаров: \" + str(len(cart)) + \", первый: \" + cart[0]\n\nsize = int(input())\nfirst = input()",
    "solution": "from unittest.mock import MagicMock\n\ndef describe(cart):\n    if len(cart) == 0:\n        return \"корзина пуста\"\n    return \"товаров: \" + str(len(cart)) + \", первый: \" + cart[0]\n\nsize = int(input())\nfirst = input()\ncart = MagicMock()\ncart.__len__.return_value = size\ncart.__getitem__.return_value = first\nprint(describe(cart))",
    "method": "len(cart) вызывает метод __len__, а cart[0] — метод __getitem__. У MagicMock они уже есть, остаётся задать return_value. Обычный Mock здесь выбросил бы TypeError.",
    "tests": [
     {
      "input": "3\nчай",
      "expected": "товаров: 3, первый: чай"
     },
     {
      "input": "0\nчай",
      "expected": "корзина пуста"
     },
     {
      "input": "1\nмёд",
      "expected": "товаров: 1, первый: мёд"
     }
    ]
   },
   {
    "q": "Допишите в класс «RegisterTest» два теста для функции «register(name, db, mailer)». Правила функции: если «db.exists(name)» вернул True, она возвращает False и ничего не сохраняет и не отправляет; иначе один раз вызывает «db.save(name)», один раз «mailer.send(name)» и возвращает True. Назовите тесты «test_new_user» и «test_existing_user». Программа запустит их на версии функции с указанным номером: версия 1 правильная, в версии 2 забыта отправка письма, версия 3 сохраняет уже существующего пользователя.\n\nВходные данные:\nОдна строка — номер версии: 1, 2 или 3.\n\nВыходные данные:\nДве строки: «тестов: 2» и список имён упавших тестов через пробел или слово «нет». Печать уже написана в заготовке.",
    "lang": "python",
    "starter": "import io\nimport unittest\nfrom unittest.mock import Mock\n\nversion = input()\n\ndef register(name, db, mailer):\n    if db.exists(name):\n        if version == \"3\":\n            db.save(name)\n        return False\n    db.save(name)\n    if version != \"2\":\n        mailer.send(name)\n    return True\n\nclass RegisterTest(unittest.TestCase):\n    pass    # напишите здесь два теста\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(RegisterTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nfailed = [test.id().split(\".\")[-1] for test, _ in result.failures + result.errors]\nprint(\"тестов:\", result.testsRun)\nprint(\" \".join(failed) or \"нет\")",
    "solution": "import io\nimport unittest\nfrom unittest.mock import Mock\n\nversion = input()\n\ndef register(name, db, mailer):\n    if db.exists(name):\n        if version == \"3\":\n            db.save(name)\n        return False\n    db.save(name)\n    if version != \"2\":\n        mailer.send(name)\n    return True\n\nclass RegisterTest(unittest.TestCase):\n    def test_new_user(self):\n        db, mailer = Mock(), Mock()\n        db.exists.return_value = False\n        self.assertTrue(register(\"Аня\", db, mailer))\n        db.save.assert_called_once_with(\"Аня\")\n        mailer.send.assert_called_once_with(\"Аня\")\n\n    def test_existing_user(self):\n        db, mailer = Mock(), Mock()\n        db.exists.return_value = True\n        self.assertFalse(register(\"Аня\", db, mailer))\n        db.save.assert_not_called()\n        mailer.send.assert_not_called()\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(RegisterTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nfailed = [test.id().split(\".\")[-1] for test, _ in result.failures + result.errors]\nprint(\"тестов:\", result.testsRun)\nprint(\" \".join(failed) or \"нет\")",
    "method": "Для каждого сценария настраиваем ответ db.exists и проверяем не только результат, но и действия. Ошибки версий 2 и 3 не видны по возвращаемому значению: их ловят assert_called_once_with и assert_not_called.",
    "tests": [
     {
      "input": "1",
      "expected": "тестов: 2\nнет"
     },
     {
      "input": "2",
      "expected": "тестов: 2\ntest_new_user"
     },
     {
      "input": "3",
      "expected": "тестов: 2\ntest_existing_user"
     }
    ]
   },
   {
    "q": "Напишите свой маленький mock, чтобы понять, как он устроен. Класс «MiniMock» принимает в конструкторе «return_value». Вызов объекта с любыми позиционными аргументами записывает их в список и возвращает заданный ответ. Метод «check_once_with(*args)» возвращает строку «OK», если вызов был ровно один и аргументы совпали; «вызовов: N», если вызовов не один; «другие аргументы», если вызов один, но аргументы не те. Использовать unittest.mock нельзя.\n\nВходные данные:\nВ первой строке — ожидаемые аргументы, слова через пробел. Во второй строке — целое число n (от 0 до 5). В следующих n строках — аргументы очередного вызова, слова через пробел.\n\nВыходные данные:\nСначала n строк с ответом каждого вызова (объект создан с ответом «готово»), затем одна строка — результат «check_once_with».",
    "lang": "python",
    "starter": "class MiniMock:\n    def __init__(self, return_value=None):\n        self.return_value = return_value\n        self.calls = []\n\nexpected = input().split()\nn = int(input())",
    "solution": "class MiniMock:\n    def __init__(self, return_value=None):\n        self.return_value = return_value\n        self.calls = []\n\n    def __call__(self, *args):\n        self.calls.append(args)\n        return self.return_value\n\n    def check_once_with(self, *args):\n        if len(self.calls) != 1:\n            return \"вызовов: \" + str(len(self.calls))\n        if self.calls[0] != args:\n            return \"другие аргументы\"\n        return \"OK\"\n\nexpected = input().split()\nn = int(input())\nmock = MiniMock(\"готово\")\nfor _ in range(n):\n    print(mock(*input().split()))\nprint(mock.check_once_with(*expected))",
    "method": "Метод __call__ позволяет вызывать объект как функцию. Он запоминает кортеж args и возвращает заранее заданный ответ. Проверка сначала смотрит на число вызовов, потом сравнивает кортежи. Настоящий Mock устроен по той же идее.",
    "tests": [
     {
      "input": "чай 5\n1\nчай 5",
      "expected": "готово\nOK"
     },
     {
      "input": "чай 5\n2\nчай 5\nчай 5",
      "expected": "готово\nготово\nвызовов: 2"
     },
     {
      "input": "чай 5\n1\nчай 6",
      "expected": "готово\nдругие аргументы"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Для чего в тестах используют mock-объекты?",
    "o": [
     "Чтобы ускорить сам алгоритм проверяемой функции",
     "Чтобы заменить внешнюю зависимость управляемым дублёром",
     "Чтобы автоматически исправить найденные ошибки",
     "Чтобы измерить, какая часть кода выполнена"
    ],
    "a": 1,
    "e": "Дублёр отвечает так, как задано в тесте, и запоминает вызовы. Настоящий банк или сервер при этом не нужен."
   },
   {
    "q": "Что вернёт вызов Mock(), если ничего не настроить?",
    "o": [
     "Значение None",
     "Новый объект Mock",
     "Значение False",
     "Исключение TypeError"
    ],
    "a": 1,
    "e": "По умолчанию return_value — это ещё один Mock. В условии if он считается истиной, из-за чего тест может обмануть."
   },
   {
    "q": "Дано: read = Mock(side_effect=[1, 2]). Что произойдёт при третьем вызове read()?",
    "o": [
     "Снова вернётся число 1",
     "Возникнет StopIteration",
     "Вернётся последнее число 2",
     "Вернётся значение None"
    ],
    "a": 1,
    "e": "Список в side_effect — очередь ответов. Когда она закончилась, лишний вызов приводит к исключению."
   },
   {
    "q": "Функция должна списать деньги ровно один раз и ровно 500. Какая проверка надёжнее?",
    "o": [
     "charge.assert_called_once_with(500)",
     "charge.assert_called_with(500)",
     "charge.assert_any_call(500)",
     "charge.assert_called_once()"
    ],
    "a": 0,
    "e": "Только assert_called_once_with проверяет и число вызовов, и аргументы. Остальные пропустят двойное списание или неверную сумму."
   },
   {
    "q": "Чем MagicMock отличается от Mock?",
    "o": [
     "Он сам угадывает правильные ответы методов",
     "Он проверяет типы переданных аргументов",
     "Он обращается к настоящему объекту",
     "В нём подготовлены магические методы вроде __len__"
    ],
    "a": 3,
    "e": "MagicMock можно передать туда, где используют len, индексы, цикл for или with."
   },
   {
    "q": "Что даёт параметр spec=Bank?",
    "o": [
     "Дублёр разрешает только имена, которые есть у Bank",
     "Дублёр выполняет настоящие методы класса Bank",
     "Дублёр хранит данные между запусками тестов",
     "Дублёр проверяет число аргументов у методов"
    ],
    "a": 0,
    "e": "Обращение к несуществующему имени вызовет AttributeError. Число аргументов проверяет уже create_autospec."
   },
   {
    "q": "Как заставить метод client.fetch дублёра выбросить ConnectionError?",
    "o": [
     "client.fetch.return_value = ConnectionError()",
     "client.fetch = ConnectionError()",
     "client.fetch.side_effect = ConnectionError()",
     "client.fetch.called = ConnectionError()"
    ],
    "a": 2,
    "e": "Исключение в side_effect выбрасывается при вызове. В return_value оно просто вернулось бы как обычный объект."
   },
   {
    "q": "Были вызовы send(1), затем send(2). Что сделает send.assert_called_with(1)?",
    "o": [
     "Пройдёт, ведь такой вызов был в записях",
     "Выбросит AssertionError, ведь последний вызов другой",
     "Выбросит StopIteration, ведь вызовов два",
     "Вернёт False и продолжит выполнение теста"
    ],
    "a": 1,
    "e": "assert_called_with смотрит только на последний вызов. Для поиска среди всех есть assert_any_call."
   },
   {
    "q": "В тесте написано pay.assert_called_once без скобок. Чем это плохо?",
    "o": [
     "Тест сразу упадёт с синтаксической ошибкой",
     "Будет проверен только самый первый вызов",
     "Проверка не выполняется, и тест зелёный всегда",
     "Счётчик вызовов дублёра сбросится в ноль"
    ],
    "a": 2,
    "e": "Без скобок метод не вызывается, это просто обращение к атрибуту. Ошибку такой тест не поймает."
   },
   {
    "q": "Для чего нужен объект ANY из unittest.mock?",
    "o": [
     "Он равен любому значению при проверке аргументов",
     "Он создаёт случайные аргументы для вызова",
     "Он разрешает любые имена методов у дублёра",
     "Он отключает запись вызовов у дублёра"
    ],
    "a": 0,
    "e": "ANY ставят на место аргумента, который неважен или каждый раз новый, например времени."
   }
  ]
 },
 {
  "id": "ts-4-2",
  "body": "## Когда дублёра нельзя передать параметром\nВ прошлом уроке проверяемая функция получала банк или датчик **параметром**, и мы просто передавали Mock. Но часто зависимость спрятана внутри: функция сама импортирует модуль и вызывает `random.randint`, `time.time` или `requests.get`.\n```python\nimport random\n\ndef roll():\n    return \"победа\" if random.randint(1, 6) == 6 else \"мимо\"\n\nprint(roll() in (\"победа\", \"мимо\"))     # True — а что именно, заранее неизвестно\n```\nТест для такой функции невозможен: ответ каждый раз разный. Нужно на время теста подменить `random.randint`, а потом **обязательно вернуть обратно**, иначе подмена сломает остальные тесты.\n\nИменно это делает `patch` из `unittest.mock`:\n- запоминает старое значение;\n- ставит на его место дублёра (по умолчанию `MagicMock`);\n- после теста возвращает старое значение, даже если тест упал с ошибкой.\n\n## patch()\nФункция `patch` принимает строку — полный путь к имени: «модуль.имя». Удобнее всего начинать с формы `with`.\n```python\nimport random\nfrom unittest.mock import patch\n\ndef roll():\n    return \"победа\" if random.randint(1, 6) == 6 else \"мимо\"\n\nwith patch(\"random.randint\") as fake:\n    fake.return_value = 6\n    print(roll())                       # победа\n    fake.return_value = 2\n    print(roll())                       # мимо\n    fake.assert_called_with(1, 6)       # границы броска тоже проверили\n\nprint(random.randint(3, 3))             # 3 — снаружи снова настоящая функция\n```\nОтвет можно задать сразу: `patch(\"random.randint\", return_value=6)`. Работают и другие параметры Mock: `side_effect`, `autospec=True`.\n\n### Готовая замена вместо Mock\nВторой аргумент `patch` — объект, который нужно поставить. Тогда Mock не создаётся:\n```python\nimport math\nfrom unittest.mock import patch\n\nwith patch(\"math.pi\", 3):\n    print(math.pi)                      # 3\nprint(math.pi)                          # 3.141592653589793\n```\n\n### patch как декоратор\nЕсли подмена нужна на весь тест, `patch` ставят декоратором. Дублёр приходит в тест **дополнительным аргументом**:\n```python\nimport random\nfrom unittest.mock import patch\n\ndef pick(items):\n    return items[random.randrange(len(items))]\n\n@patch(\"random.randrange\")\ndef test_pick_last(fake_randrange):\n    fake_randrange.return_value = 2\n    assert pick([\"а\", \"б\", \"в\"]) == \"в\"\n    fake_randrange.assert_called_once_with(3)\n\ntest_pick_last()\nprint(\"тест прошёл\")                    # тест прошёл\n```\nДекораторов может быть несколько. Они применяются снизу вверх, поэтому **первым аргументом приходит дублёр нижнего декоратора**:\n```python\nimport os\nimport time\nfrom unittest.mock import patch\n\n@patch(\"time.time\", return_value=100)       # верхний — второй аргумент\n@patch(\"os.getcwd\", return_value=\"/work\")   # нижний — первый аргумент\ndef test_order(fake_getcwd, fake_time):\n    print(os.getcwd(), time.time())\n    fake_getcwd.assert_called_once_with()\n\ntest_order()                                # /work 100\n```\nЕсли замена указана явно, как `patch(\"math.pi\", 3)`, лишний аргумент в тест не передаётся.\n\nДекоратором можно пометить и весь класс `TestCase`: подмена сработает для каждого метода, чьё имя начинается с `test`.\n\n### patch в setUp\nКогда одна подмена нужна всем тестам класса, её запускают вручную: `start()` ставит дублёра, `stop()` убирает. Чтобы не забыть про `stop`, его сразу отдают в `addCleanup` — unittest вызовет его после каждого теста.\n```python\nimport io\nimport random\nimport unittest\nfrom unittest.mock import patch\n\nclass DiceTest(unittest.TestCase):\n    def setUp(self):\n        patcher = patch(\"random.randint\", return_value=6)\n        self.fake = patcher.start()\n        self.addCleanup(patcher.stop)\n\n    def test_six(self):\n        self.assertEqual(random.randint(1, 6), 6)\n        self.fake.assert_called_once_with(1, 6)\n\nsuite = unittest.defaultTestLoader.loadTestsFromTestCase(DiceTest)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(result.wasSuccessful())           # True\n```\n\n## patch.object()\nКогда объект уже под рукой, строка с путём не нужна. `patch.object(объект, \"имя\")` подменяет атрибут у модуля, класса или экземпляра. Опечатку в имени объекта заметит редактор, а путь-строку он не проверит.\n```python\nfrom unittest.mock import patch\n\nclass Bank:\n    def charge(self, amount):\n        raise RuntimeError(\"в тесте настоящий банк трогать нельзя\")\n\nclass Shop:\n    def __init__(self):\n        self.bank = Bank()              # зависимость создаётся внутри\n\n    def buy(self, price):\n        return \"чек\" if self.bank.charge(price) else \"отказ\"\n\nshop = Shop()\nwith patch.object(shop.bank, \"charge\", return_value=True) as fake:\n    print(shop.buy(100))                # чек\nfake.assert_called_once_with(100)       # записи доступны и после with\n```\nЕсли подменить метод у **класса**, изменятся все его объекты. При этом обычный Mock не получает `self`, а с `autospec=True` дублёр ведёт себя как настоящий метод: получает `self` и проверяет число аргументов.\n```python\nfrom unittest.mock import patch\n\nclass Bank:\n    def charge(self, amount):\n        return \"настоящий\"\n\nwith patch.object(Bank, \"charge\", autospec=True) as fake:\n    fake.return_value = \"дублёр\"\n    bank = Bank()\n    print(bank.charge(50))              # дублёр\n    fake.assert_called_once_with(bank, 50)\nprint(Bank().charge(50))                # настоящий\n```\n\n> Если у объекта нет такого атрибута, patch выбросит AttributeError. Это полезно: после переименования метода тест сразу подскажет, что подмена устарела.\n\n## patch.dict()\nНастройки программ часто лежат в словаре. Особенно в `os.environ` — словаре переменных окружения. `patch.dict` временно меняет словарь и потом восстанавливает его целиком.\n```python\nimport os\nfrom unittest.mock import patch\n\ndef database_url():\n    return os.environ.get(\"DB_URL\", \"local.db\")\n\nwith patch.dict(os.environ, {\"DB_URL\": \"test.db\"}):\n    print(database_url())               # test.db\nprint(\"DB_URL\" in os.environ)           # False\n```\nПо умолчанию новые ключи **добавляются** к старым. С параметром `clear=True` словарь сначала очищается:\n```python\nfrom unittest.mock import patch\n\nconfig = {\"debug\": False, \"lang\": \"ru\"}\nwith patch.dict(config, {\"debug\": True}):\n    print(config)                       # {'debug': True, 'lang': 'ru'}\nwith patch.dict(config, {\"debug\": True}, clear=True):\n    config[\"новый\"] = 1\n    print(config)                       # {'debug': True, 'новый': 1}\nprint(config)                           # {'debug': False, 'lang': 'ru'}\n```\nОбратите внимание: ключ, добавленный внутри блока, тоже исчез.\n\n## Где подменять\nЭто главный источник ошибок. Правило: **подменяйте имя там, где его ищет проверяемый код, а не там, где оно определено**.\n\nВспомним, как работает импорт. Строка `import weather` создаёт в модуле имя `weather`, и функция каждый раз ищет `weather.get` заново. А строка `from weather import get` копирует ссылку на функцию в **новое имя** внутри вашего модуля. Подмена в `weather` эту копию не затронет.\n\nСоздадим два небольших файла и убедимся:\n```python\nimport sys\nfrom pathlib import Path\nfrom unittest.mock import patch\n\nsys.path.insert(0, \"\")                  # искать модули в текущей папке\nPath(\"weather.py\").write_text(\"def get():\\n    return 'настоящая погода'\\n\", encoding=\"utf-8\")\nPath(\"report.py\").write_text(\n    \"from weather import get\\n\"\n    \"def make_report():\\n\"\n    \"    return 'Отчёт: ' + get()\\n\", encoding=\"utf-8\")\n\nimport report\n\nwith patch(\"weather.get\", return_value=\"дублёр\"):\n    print(report.make_report())         # Отчёт: настоящая погода\nwith patch(\"report.get\", return_value=\"дублёр\"):\n    print(report.make_report())         # Отчёт: дублёр\n```\nПервая подмена не сработала: `make_report` берёт имя `get` из своего модуля `report`. Вторая попала точно в цель.\n\nЗапомните два случая:\n- в коде `import weather` и вызов `weather.get()` — подменяйте `\"weather.get\"`;\n- в коде `from weather import get` и вызов `get()` — подменяйте `\"report.get\"`, где `report` — модуль с проверяемым кодом.\n\n## Dependency Mocking: два способа подмены зависимостей\nПодменять зависимости можно двумя путями.\n\n**Передать дублёра снаружи.** Функция принимает зависимость параметром. Это внедрение зависимостей (Dependency Injection), знакомое вам по курсу продвинутого Python. Тест простой и не знает, как устроены импорты.\n\n**Подменить через patch.** Код не меняется, но тест привязан к внутреннему устройству: переименовали модуль — тест сломался.\n\nХороший компромисс — параметр со значением по умолчанию: обычный код ничего не передаёт, а тест передаёт дублёра.\n```python\nimport random\n\ndef make_code(choose=random.choice):\n    return \"\".join(choose(\"ABC\") for _ in range(3))\n\nprint(len(make_code()))                         # 3 — обычная работа\nprint(make_code(choose=lambda letters: letters[0]))     # AAA — в тесте\n```\nПравило выбора: в своём новом коде передавайте зависимости параметрами, `patch` оставьте для чужого и старого кода и для границ вроде `os.environ`.\n\n## Время и случайность\nДва источника, из-за которых тесты то проходят, то падают, — часы и генератор случайных чисел.\n\n### Время\nФункцию `time.time` подменяют напрямую. Ещё полезнее подменить `time.sleep`: тест повторных попыток пройдёт мгновенно, и можно проверить длину пауз.\n```python\nimport time\nfrom unittest.mock import patch, call\n\ndef wait_and_retry(action, pauses):\n    for pause in pauses:\n        if action():\n            return True\n        time.sleep(pause)\n    return False\n\nwith patch(\"time.sleep\") as fake_sleep:\n    print(wait_and_retry(lambda: False, [1, 2, 4]))         # False\n    print(fake_sleep.call_args_list == [call(1), call(2), call(4)])     # True\n```\nС `datetime` хитрее: это встроенный тип, и заменить метод прямо у него нельзя.\n```python\nimport datetime\nfrom unittest.mock import patch\n\ntry:\n    with patch.object(datetime.date, \"today\"):\n        pass\nexcept TypeError as error:\n    print(\"TypeError:\", \"immutable type\" in str(error))     # TypeError: True\n```\nЕсть три выхода: подменить всё имя `date` в своём модуле, взять плагин вроде `freezegun` или `time-machine`, либо передавать «сегодня» параметром. Последний способ самый простой:\n```python\nfrom datetime import date\n\ndef is_weekend(today=None):\n    today = today or date.today()\n    return today.weekday() >= 5\n\nprint(is_weekend(date(2025, 3, 1)))     # True — суббота\nprint(is_weekend(date(2025, 3, 3)))     # False — понедельник\n```\n\n### Случайность\nКроме подмены `random`, помогает **зерно**: `random.Random(зерно)` создаёт отдельный генератор, который при одинаковом зерне выдаёт одинаковую последовательность.\n```python\nimport random\n\na = random.Random(42)\nb = random.Random(42)\nprint([a.randint(1, 6) for _ in range(5)] == [b.randint(1, 6) for _ in range(5)])   # True\n```\nЗерно подходит, когда важна повторяемость, а подмена — когда нужен конкретный исход, например «выпало 6».\n\n## Частые ошибки\n- Подменять имя в модуле, где оно определено, хотя код импортировал его через `from ... import ...`.\n- Перепутать порядок аргументов при нескольких декораторах: первый аргумент относится к нижнему.\n- Вызвать `start()` и забыть `stop()`: подмена останется и испортит другие тесты.\n- Импортировать имя в сам тест до подмены и потом вызывать его: `from random import randint` даёт копию настоящей функции.\n- Подменять всё подряд. Если в тесте пять `patch`, скорее всего, функцию пора разделить.\n\n## Итоги\n- `patch` временно заменяет имя и всегда возвращает его обратно.\n- `patch.object` меняет атрибут у объекта, `patch.dict` — содержимое словаря.\n- Подменяем там, где имя **используется**.\n- Время и случайность в тестах должны быть под контролем: подмена, параметр или зерно.\n- Если зависимость можно передать параметром, это проще, чем `patch`.",
  "tasks": [
   {
    "q": "Функция «roll» бросает кубик через «random.randint». С помощью patch сделайте так, чтобы кубик показал число из входных данных, и напечатайте ответ функции.\n\nВходные данные:\nОдна строка — целое число от 1 до 6.\n\nВыходные данные:\nОдна строка — ответ функции «roll».",
    "lang": "python",
    "starter": "import random\nfrom unittest.mock import patch\n\ndef roll():\n    value = random.randint(1, 6)\n    if value == 6:\n        return \"приз\"\n    return \"выпало \" + str(value)\n\nnumber = int(input())",
    "solution": "import random\nfrom unittest.mock import patch\n\ndef roll():\n    value = random.randint(1, 6)\n    if value == 6:\n        return \"приз\"\n    return \"выпало \" + str(value)\n\nnumber = int(input())\nwith patch(\"random.randint\", return_value=number):\n    print(roll())",
    "method": "Функция обращается к random.randint через модуль, поэтому подменяем имя «random.randint». После блока with настоящая функция возвращается на место.",
    "tests": [
     {
      "input": "6",
      "expected": "приз"
     },
     {
      "input": "3",
      "expected": "выпало 3"
     },
     {
      "input": "1",
      "expected": "выпало 1"
     }
    ]
   },
   {
    "q": "Функция «greeting» выбирает приветствие по часу, который даёт функция «time.localtime». Подмените её так, чтобы у ответа атрибут «tm_hour» был равен числу из входных данных.\n\nВходные данные:\nОдна строка — целое число, час (от 0 до 23).\n\nВыходные данные:\nОдна строка — ответ функции «greeting».",
    "lang": "python",
    "starter": "import time\nfrom unittest.mock import patch\n\ndef greeting():\n    hour = time.localtime().tm_hour\n    if hour < 6:\n        return \"Доброй ночи\"\n    if hour < 12:\n        return \"Доброе утро\"\n    if hour < 18:\n        return \"Добрый день\"\n    return \"Добрый вечер\"\n\nhour = int(input())",
    "solution": "import time\nfrom unittest.mock import patch\n\ndef greeting():\n    hour = time.localtime().tm_hour\n    if hour < 6:\n        return \"Доброй ночи\"\n    if hour < 12:\n        return \"Доброе утро\"\n    if hour < 18:\n        return \"Добрый день\"\n    return \"Добрый вечер\"\n\nhour = int(input())\nwith patch(\"time.localtime\") as fake:\n    fake.return_value.tm_hour = hour\n    print(greeting())",
    "method": "Ответ дублёра — тоже mock, поэтому у fake.return_value можно задать любой атрибут. Настоящие часы в тесте не участвуют, и результат не зависит от времени запуска.",
    "tests": [
     {
      "input": "5",
      "expected": "Доброй ночи"
     },
     {
      "input": "12",
      "expected": "Добрый день"
     },
     {
      "input": "23",
      "expected": "Добрый вечер"
     }
    ]
   },
   {
    "q": "У объекта «shop» внутри спрятан настоящий банк: его метод «charge» в тесте вызывать нельзя. Подмените этот метод через patch.object так, чтобы он отвечал True или False по слову из входных данных. Напечатайте ответ «shop.buy» и сумму, с которой вызвали банк.\n\nВходные данные:\nВ первой строке — целое число, цена (от 1 до 10000). Во второй строке — слово «да» (банк согласен) или «нет».\n\nВыходные данные:\nДве строки: ответ метода «buy» и сумма, переданная в «charge».",
    "lang": "python",
    "starter": "from unittest.mock import patch\n\nclass Bank:\n    def charge(self, amount):\n        raise RuntimeError(\"настоящий банк!\")\n\nclass Shop:\n    def __init__(self):\n        self.bank = Bank()\n\n    def buy(self, price):\n        delivery = 0 if price >= 1000 else 200\n        return \"оплачено\" if self.bank.charge(price + delivery) else \"отказ\"\n\nshop = Shop()\nprice = int(input())\nanswer = input() == \"да\"",
    "solution": "from unittest.mock import patch\n\nclass Bank:\n    def charge(self, amount):\n        raise RuntimeError(\"настоящий банк!\")\n\nclass Shop:\n    def __init__(self):\n        self.bank = Bank()\n\n    def buy(self, price):\n        delivery = 0 if price >= 1000 else 200\n        return \"оплачено\" if self.bank.charge(price + delivery) else \"отказ\"\n\nshop = Shop()\nprice = int(input())\nanswer = input() == \"да\"\nwith patch.object(shop.bank, \"charge\", return_value=answer) as fake:\n    print(shop.buy(price))\nprint(fake.call_args.args[0])",
    "method": "patch.object получает сам объект shop.bank и имя метода. Подмена действует только на этот экземпляр, поэтому self в записях вызова нет и сумма стоит первой. Записи дублёра можно читать и после выхода из with.",
    "tests": [
     {
      "input": "500\nда",
      "expected": "оплачено\n700"
     },
     {
      "input": "1000\nнет",
      "expected": "отказ\n1000"
     },
     {
      "input": "1500\nда",
      "expected": "оплачено\n1500"
     }
    ]
   },
   {
    "q": "Функция «settings» читает переменные окружения APP_MODE и APP_PORT. Установите их на время вызова через patch.dict, напечатайте ответ функции, а после блока with проверьте, что переменной APP_MODE в окружении снова нет.\n\nВходные данные:\nНесколько пар «имя=значение» в одной строке через пробел (от 1 до 3 пар), например «APP_MODE=test APP_PORT=9000».\n\nВыходные данные:\nДве строки: ответ функции и слово «чисто», если APP_MODE в окружении нет, иначе «мусор».",
    "lang": "python",
    "starter": "import os\nfrom unittest.mock import patch\n\ndef settings():\n    mode = os.environ.get(\"APP_MODE\", \"dev\")\n    port = int(os.environ.get(\"APP_PORT\", \"8000\"))\n    return mode + \":\" + str(port)\n\npairs = dict(part.split(\"=\") for part in input().split())",
    "solution": "import os\nfrom unittest.mock import patch\n\ndef settings():\n    mode = os.environ.get(\"APP_MODE\", \"dev\")\n    port = int(os.environ.get(\"APP_PORT\", \"8000\"))\n    return mode + \":\" + str(port)\n\npairs = dict(part.split(\"=\") for part in input().split())\nwith patch.dict(os.environ, pairs):\n    print(settings())\nprint(\"мусор\" if \"APP_MODE\" in os.environ else \"чисто\")",
    "method": "patch.dict добавляет ключи к словарю и после блока восстанавливает его. Присваивание os.environ[\"APP_MODE\"] = \"test\" без восстановления повлияло бы на все следующие тесты.",
    "tests": [
     {
      "input": "APP_MODE=test APP_PORT=9000",
      "expected": "test:9000\nчисто"
     },
     {
      "input": "APP_PORT=80",
      "expected": "dev:80\nчисто"
     },
     {
      "input": "APP_MODE=prod",
      "expected": "prod:8000\nчисто"
     }
    ]
   },
   {
    "q": "Напишите функцию «send_with_retry(send, attempts)». Она вызывает «send()»: если ответ True, возвращает True; если False — ждёт через «time.sleep» и пробует снова. Паузы удваиваются: 1, 2, 4, 8 секунд. После последней неудачной попытки паузы быть не должно, функция возвращает False. Подмените «time.sleep», чтобы программа не ждала по-настоящему, и напечатайте все паузы.\n\nВходные данные:\nВ первой строке — целое число attempts (от 1 до 5). Во второй строке — номер попытки, которая будет успешной (от 1 до 9; если он больше attempts, успеха не будет).\n\nВыходные данные:\nДве строки: True или False; паузы через пробел или слово «нет», если пауз не было.",
    "lang": "python",
    "starter": "import time\nfrom unittest.mock import Mock, patch\n\ndef send_with_retry(send, attempts):\n    return send()\n\nattempts = int(input())\nsuccess = int(input())\nsend = Mock(side_effect=[number == success for number in range(1, 10)])",
    "solution": "import time\nfrom unittest.mock import Mock, patch\n\ndef send_with_retry(send, attempts):\n    pause = 1\n    for number in range(1, attempts + 1):\n        if send():\n            return True\n        if number < attempts:\n            time.sleep(pause)\n            pause *= 2\n    return False\n\nattempts = int(input())\nsuccess = int(input())\nsend = Mock(side_effect=[number == success for number in range(1, 10)])\nwith patch(\"time.sleep\") as fake_sleep:\n    print(send_with_retry(send, attempts))\npauses = [str(c.args[0]) for c in fake_sleep.call_args_list]\nprint(\" \".join(pauses) or \"нет\")",
    "method": "Дублёр time.sleep записывает длину каждой паузы и не ждёт. Проверяем не только ответ, но и сами паузы: иначе не заметить лишнее ожидание после последней попытки.",
    "tests": [
     {
      "input": "4\n9",
      "expected": "False\n1 2 4"
     },
     {
      "input": "3\n2",
      "expected": "True\n1"
     },
     {
      "input": "1\n1",
      "expected": "True\nнет"
     }
    ]
   },
   {
    "q": "Определите, какое имя нужно указать в patch. Проверяемый код лежит в модуле «app», и он импортирует функцию одним из двух способов. Для «import M» с вызовом «M.f()» подменяют «M.f». Для «from M import f» подменяют «app.f». Если после импорта указано «as новое_имя», то код ищет именно новое имя.\n\nВходные данные:\nВ первой строке — строка импорта в одном из видов: «import M», «from M import f» или «from M import f as g». Во второй строке — имя функции f, которую надо подменить.\n\nВыходные данные:\nОдна строка — путь для patch.",
    "lang": "python",
    "starter": "line = input().split()\nname = input()",
    "solution": "line = input().split()\nname = input()\nif line[0] == \"import\":\n    print(line[1] + \".\" + name)\nelse:\n    print(\"app.\" + line[-1])",
    "method": "При «import M» функция каждый раз ищется внутри модуля M, поэтому подменяем там. При «from M import f» в модуле app появляется собственное имя. С «as» это имя другое, но в обоих случаях оно стоит последним словом строки.",
    "tests": [
     {
      "input": "import weather\nget",
      "expected": "weather.get"
     },
     {
      "input": "from weather import get\nget",
      "expected": "app.get"
     },
     {
      "input": "from random import randint as roll\nrandint",
      "expected": "app.roll"
     }
    ]
   },
   {
    "q": "Исправьте тест «test_prices». В нём два декоратора patch, но аргументы перепутаны, поэтому дублёры настроены неверно. Функция «price_with_bonus» складывает «random.randint(1, 10)» и «math.floor(цена)». Тест должен поставить случайный бонус из первой строки и округлённую цену из второй и напечатать результат. Декораторы и их порядок не меняйте.\n\nВходные данные:\nВ первой строке — целое число, бонус (от 1 до 10). Во второй строке — целое число, ответ «math.floor» (от 0 до 1000).\n\nВыходные данные:\nДве строки: сумма и строка вида «randint: A, floor: B», где A и B — значения, которые вернули дублёры.",
    "lang": "python",
    "starter": "import math\nimport random\nfrom unittest.mock import patch\n\nbonus = int(input())\nprice = int(input())\n\ndef price_with_bonus(value):\n    return random.randint(1, 10) + math.floor(value)\n\n@patch(\"random.randint\")\n@patch(\"math.floor\")\ndef test_prices(fake_randint, fake_floor):\n    fake_randint.return_value = bonus\n    fake_floor.return_value = price\n    print(price_with_bonus(99.9))\n    print(f\"randint: {random.randint(1, 10)}, floor: {math.floor(0)}\")\n\ntest_prices()",
    "solution": "import math\nimport random\nfrom unittest.mock import patch\n\nbonus = int(input())\nprice = int(input())\n\ndef price_with_bonus(value):\n    return random.randint(1, 10) + math.floor(value)\n\n@patch(\"random.randint\")\n@patch(\"math.floor\")\ndef test_prices(fake_floor, fake_randint):\n    fake_randint.return_value = bonus\n    fake_floor.return_value = price\n    print(price_with_bonus(99.9))\n    print(f\"randint: {random.randint(1, 10)}, floor: {math.floor(0)}\")\n\ntest_prices()",
    "method": "Декораторы применяются снизу вверх, поэтому первым аргументом приходит дублёр нижнего — math.floor. Сумма при перепутанных аргументах случайно совпадает, и ошибку выдаёт только вторая строка: одной проверки результата бывает мало.",
    "tests": [
     {
      "input": "5\n100",
      "expected": "105\nrandint: 5, floor: 100"
     },
     {
      "input": "1\n0",
      "expected": "1\nrandint: 1, floor: 0"
     },
     {
      "input": "10\n1000",
      "expected": "1010\nrandint: 10, floor: 1000"
     }
    ]
   },
   {
    "q": "Перепишите функцию «make_password» так, чтобы её можно было проверить без patch: пусть она принимает параметр «choose» со значением по умолчанию «random.choice» и вызывает его для каждой буквы. Затем вызовите её с дублёром, который отдаёт буквы из входных данных по очереди. После этого проверьте обычный вызов: длина пароля «make_password(8)» должна быть равна 8.\n\nВходные данные:\nОдна строка — слово из латинских букв (от 1 до 20 букв).\n\nВыходные данные:\nДве строки: пароль, собранный с дублёром (его длина равна длине слова), и длина обычного пароля.",
    "lang": "python",
    "starter": "import random\nfrom unittest.mock import Mock\n\nLETTERS = \"abcdefghijklmnopqrstuvwxyz\"\n\ndef make_password(length):\n    return \"\".join(random.choice(LETTERS) for _ in range(length))\n\nword = input()",
    "solution": "import random\nfrom unittest.mock import Mock\n\nLETTERS = \"abcdefghijklmnopqrstuvwxyz\"\n\ndef make_password(length, choose=random.choice):\n    return \"\".join(choose(LETTERS) for _ in range(length))\n\nword = input()\nchoose = Mock(side_effect=list(word))\nprint(make_password(len(word), choose))\nprint(len(make_password(8)))",
    "method": "Зависимость стала параметром со значением по умолчанию: обычный код вызывает функцию как раньше, а тест передаёт своего дублёра. Такой тест не зависит от того, как в модуле записан импорт.",
    "tests": [
     {
      "input": "secret",
      "expected": "secret\n8"
     },
     {
      "input": "a",
      "expected": "a\n8"
     },
     {
      "input": "QwertyQwerty",
      "expected": "QwertyQwerty\n8"
     }
    ]
   },
   {
    "q": "Напишите упрощённый аналог «patch.object»: класс «Swap(target, name, value)» для оператора with. При входе он запоминает старое значение атрибута и ставит новое, при выходе возвращает старое, даже если внутри случилась ошибка. Готовая часть программы проверит его на объекте «config».\n\nВходные данные:\nВ первой строке — новое значение атрибута «mode». Во второй строке — слово «ok» или «error»: во втором случае внутри with будет выброшена ошибка.\n\nВыходные данные:\nДве или три строки: значение внутри with; строка «ошибка поймана», если ошибка была; значение после with.",
    "lang": "python",
    "starter": "class Config:\n    pass\n\nclass Swap:\n    def __init__(self, target, name, value):\n        pass\n\nconfig = Config()\nconfig.mode = \"prod\"\nnew_mode = input()\nkind = input()\n# try:\n#     with Swap(config, \"mode\", new_mode):\n#         print(config.mode)\n#         if kind == \"error\":\n#             raise ValueError\n# except ValueError:\n#     print(\"ошибка поймана\")\n# print(config.mode)",
    "solution": "class Config:\n    pass\n\nclass Swap:\n    def __init__(self, target, name, value):\n        self.target = target\n        self.name = name\n        self.value = value\n\n    def __enter__(self):\n        self.old = getattr(self.target, self.name)\n        setattr(self.target, self.name, self.value)\n        return self.value\n\n    def __exit__(self, kind, error, trace):\n        setattr(self.target, self.name, self.old)\n        return False\n\nconfig = Config()\nconfig.mode = \"prod\"\nnew_mode = input()\nkind = input()\ntry:\n    with Swap(config, \"mode\", new_mode):\n        print(config.mode)\n        if kind == \"error\":\n            raise ValueError\nexcept ValueError:\n    print(\"ошибка поймана\")\nprint(config.mode)",
    "method": "Метод __enter__ запоминает и заменяет значение, __exit__ возвращает его. Python вызывает __exit__ и при ошибке, поэтому подмена не «протекает» в другие тесты. Ответ False означает, что ошибку прятать не нужно.",
    "tests": [
     {
      "input": "test\nok",
      "expected": "test\nprod"
     },
     {
      "input": "test\nerror",
      "expected": "test\nошибка поймана\nprod"
     },
     {
      "input": "debug\nerror",
      "expected": "debug\nошибка поймана\nprod"
     }
    ]
   },
   {
    "q": "Функция «lottery» зависит сразу от случайности и от времени: по выходным (в проверке — если «time.localtime().tm_wday» равен 5 или 6) выигрыш удваивается. Допишите функцию «expected_cases(version)»: она должна проверить функцию «version» на трёх случаях с подменой обеих зависимостей и вернуть число верных ответов. Случаи: число 100, день 2 — ответ 100; число 100, день 5 — ответ 200; число 0, день 6 — ответ 0.\n\nВходные данные:\nОдна строка — номер версии функции: 1, 2 или 3.\n\nВыходные данные:\nОдна строка вида «верно N из 3».",
    "lang": "python",
    "starter": "import random\nimport time\nfrom unittest.mock import patch\n\ndef lottery_a():\n    prize = random.randint(0, 1000)\n    return prize * 2 if time.localtime().tm_wday >= 5 else prize\n\ndef lottery_b():\n    prize = random.randint(0, 1000)\n    return prize * 2 if time.localtime().tm_wday > 5 else prize\n\ndef lottery_c():\n    prize = random.randint(0, 1000)\n    return prize * 2\n\nCASES = [(100, 2, 100), (100, 5, 200), (0, 6, 0)]\n\ndef expected_cases(version):\n    return 0\n\nversions = {\"1\": lottery_a, \"2\": lottery_b, \"3\": lottery_c}\nprint(\"верно\", expected_cases(versions[input()]), \"из 3\")",
    "solution": "import random\nimport time\nfrom unittest.mock import patch\n\ndef lottery_a():\n    prize = random.randint(0, 1000)\n    return prize * 2 if time.localtime().tm_wday >= 5 else prize\n\ndef lottery_b():\n    prize = random.randint(0, 1000)\n    return prize * 2 if time.localtime().tm_wday > 5 else prize\n\ndef lottery_c():\n    prize = random.randint(0, 1000)\n    return prize * 2\n\nCASES = [(100, 2, 100), (100, 5, 200), (0, 6, 0)]\n\ndef expected_cases(version):\n    good = 0\n    for number, day, answer in CASES:\n        with patch(\"random.randint\", return_value=number), patch(\"time.localtime\") as clock:\n            clock.return_value.tm_wday = day\n            if version() == answer:\n                good += 1\n    return good\n\nversions = {\"1\": lottery_a, \"2\": lottery_b, \"3\": lottery_c}\nprint(\"верно\", expected_cases(versions[input()]), \"из 3\")",
    "method": "В одном with можно поставить две подмены через запятую. Граничный день 5 находит ошибку «> 5», а будний день — забытое условие. Без подмены такие проверки пришлось бы ждать до субботы.",
    "tests": [
     {
      "input": "1",
      "expected": "верно 3 из 3"
     },
     {
      "input": "2",
      "expected": "верно 2 из 3"
     },
     {
      "input": "3",
      "expected": "верно 2 из 3"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает patch после окончания блока with?",
    "o": [
     "Оставляет дублёра до конца программы",
     "Возвращает прежнее значение подменённого имени",
     "Удаляет подменённое имя из модуля",
     "Перезапускает модуль с самого начала"
    ],
    "a": 1,
    "e": "patch запоминает старое значение и возвращает его, даже если внутри блока случилась ошибка."
   },
   {
    "q": "В модуле report написано «from weather import get». Что подменять в тесте функций report?",
    "o": [
     "weather.get",
     "report.weather.get",
     "report.get",
     "weather.report.get"
    ],
    "a": 2,
    "e": "Импорт создал в модуле report собственное имя get, и код ищет функцию именно там."
   },
   {
    "q": "В модуле report написано «import weather», вызов выглядит как weather.get(). Что подменять?",
    "o": [
     "report.get",
     "import.weather",
     "get.weather",
     "weather.get"
    ],
    "a": 3,
    "e": "Функция каждый раз ищется внутри модуля weather, поэтому замена в нём сработает."
   },
   {
    "q": "Над тестом два декоратора patch. Чей дублёр придёт первым аргументом?",
    "o": [
     "Дублёр верхнего декоратора",
     "Дублёр нижнего декоратора",
     "Тот, чьё имя раньше по алфавиту",
     "Порядок каждый раз случайный"
    ],
    "a": 1,
    "e": "Декораторы применяются снизу вверх, поэтому ближайший к функции даёт первый аргумент."
   },
   {
    "q": "Чем patch.object отличается от patch?",
    "o": [
     "Подменяет только переменные окружения программы",
     "Не возвращает старое значение после блока with",
     "Получает сам объект и имя атрибута, а не строку-путь",
     "Работает только с классами, но не с модулями"
    ],
    "a": 2,
    "e": "patch.object(shop.bank, \"charge\") удобен, когда объект уже под рукой: путь-строка не нужна."
   },
   {
    "q": "Как временно задать переменную окружения в тесте?",
    "o": [
     "patch.object(\"MODE\", os.environ, \"test\")",
     "patch(\"MODE\", os.environ, \"test\")",
     "patch.dict(os.environ, {\"MODE\": \"test\"})",
     "patch.start(os.environ, \"MODE\", \"test\")"
    ],
    "a": 2,
    "e": "patch.dict меняет словарь на время блока и затем полностью восстанавливает его."
   },
   {
    "q": "Зачем в тесте подменять time.sleep?",
    "o": [
     "Чтобы сделать паузы более точными",
     "Чтобы не ждать и проверить длину пауз",
     "Чтобы остановить настоящие часы системы",
     "Чтобы тест запускался строго по расписанию"
    ],
    "a": 1,
    "e": "Дублёр записывает аргументы и сразу возвращается, поэтому тест быстрый, а паузы видны в записях."
   },
   {
    "q": "Что даёт clear=True в patch.dict?",
    "o": [
     "После блока словарь навсегда остаётся пустым",
     "Удаляются записи о вызовах у дублёра словаря",
     "На время блока в словаре остаются только новые ключи",
     "Новые ключи добавляются к старым без замены"
    ],
    "a": 2,
    "e": "Без clear старые ключи остаются. После блока словарь в любом случае вернётся к прежнему виду."
   },
   {
    "q": "Вызвали patcher.start() в setUp. Что нужно сделать, чтобы подмена не осталась навсегда?",
    "o": [
     "Вызвать patcher.start() ещё один раз",
     "Удалить переменную patcher командой del",
     "Ничего: unittest вызовет stop сам",
     "Вызвать self.addCleanup(patcher.stop)"
    ],
    "a": 3,
    "e": "addCleanup гарантирует вызов stop после каждого теста, даже если он упал."
   },
   {
    "q": "Какой способ проще всего сделает тестируемой функцию, которая зависит от сегодняшней даты?",
    "o": [
     "Запускать тест только в нужный день",
     "Принимать дату необязательным параметром",
     "Менять системные часы перед тестом",
     "Вызывать функцию несколько раз подряд"
    ],
    "a": 1,
    "e": "Обычный код вызывает функцию без параметра, а тест передаёт нужную дату. Подмена не требуется."
   }
  ]
 },
 {
  "id": "ts-4-3",
  "body": "## Семья дублёров\nСлово «mock» часто используют для любой подмены. Но подмены бывают разными, и у них есть отдельные имена. Общее название — **дублёр** (test double). Вот вся семья:\n- **Dummy** (пустышка) — объект только для заполнения параметра, им никто не пользуется;\n- **Stub** (заглушка) — отвечает заранее заготовленными данными;\n- **Spy** (шпион) — записывает, как его вызывали; часто при этом работает настоящий код;\n- **Mock** — заранее знает, каких вызовов ждать, и тест проверяет, что они были;\n- **Fake** (упрощённая реализация) — работает по-настоящему, но проще: например, хранит данные в словаре вместо базы.\n\nКласс `Mock` из Python может сыграть роль заглушки, шпиона и мока. А вот fake обычно пишут сами. Различать роли полезно: от них зависит, **что** вы проверяете — результат или поведение.\n\n## Stubs: заглушки\nЗаглушка нужна, чтобы направить код по нужному пути. Тест смотрит на **ответ** функции и не интересуется, сколько раз вызвали заглушку. Для неё не обязательна библиотека, хватит обычной функции или класса.\n```python\ndef advice(get_temperature):\n    t = get_temperature(\"Москва\")\n    if t < 0:\n        return \"шапка\"\n    return \"кепка\"\n\nprint(advice(lambda city: -10))         # шапка\nprint(advice(lambda city: 25))          # кепка\n```\nЗаглушка-класс удобна, когда у зависимости несколько методов:\n```python\nclass StubUsers:\n    \"\"\"Всегда знает одного пользователя.\"\"\"\n    def find(self, user_id):\n        return {\"id\": user_id, \"name\": \"Аня\", \"vip\": True}\n\ndef discount(users, user_id):\n    return 20 if users.find(user_id)[\"vip\"] else 0\n\nprint(discount(StubUsers(), 7))         # 20\n```\nС `Mock` то же самое записывается короче: `Mock(return_value=-10)`.\n\n## Spies: шпионы\nШпион отвечает на вопрос «что код сделал с зависимостью?». Простейший шпион — свой класс со списком:\n```python\nclass SpyMailer:\n    def __init__(self):\n        self.sent = []\n\n    def send(self, address, text):\n        self.sent.append((address, text))\n\ndef register(email, mailer):\n    mailer.send(email.lower(), \"Добро пожаловать!\")\n\nmailer = SpyMailer()\nregister(\"Anna@Mail.ru\", mailer)\nprint(mailer.sent)      # [('anna@mail.ru', 'Добро пожаловать!')]\n```\nИногда настоящий код должен **сработать**, а мы хотим только подсмотреть. Для этого у `Mock` есть параметр `wraps`: вызов передаётся настоящему объекту, а запись сохраняется.\n```python\nfrom unittest.mock import Mock, patch\n\ndef slow_square(x):\n    return x * x\n\nspy = Mock(wraps=slow_square)\nprint(spy(5), spy(6))                   # 25 36 — ответы настоящие\nprint(spy.call_count)                   # 2 — и вызовы записаны\n\nclass Calculator:\n    def add(self, a, b):\n        return a + b\n\ncalc = Calculator()\nwith patch.object(calc, \"add\", wraps=calc.add) as add_spy:\n    print(calc.add(2, 3))               # 5\nadd_spy.assert_called_once_with(2, 3)\n```\nТипичная работа для шпиона — проверить кэш: второй запрос с тем же аргументом не должен дойти до медленной функции.\n```python\nfrom functools import lru_cache\nfrom unittest.mock import Mock\n\nspy = Mock(wraps=lambda x: x * x)\ncached = lru_cache(maxsize=None)(spy)\nprint(cached(4), cached(4), cached(5))  # 16 16 25\nprint(spy.call_count)                   # 2 — повторный запрос ответил кэш\n```\n> В pytest с плагином pytest-mock шпиона создаёт mocker.spy(объект, \"метод\").\n\n## Fake Objects: рабочие, но упрощённые\nFake ведёт себя как настоящий объект: сохранили — потом нашли. Он не «знает» заранее, что ему ответить, у него есть собственная логика.\n```python\nclass FakeUsers:\n    \"\"\"Хранилище пользователей в памяти вместо базы данных.\"\"\"\n    def __init__(self):\n        self.rows = {}\n        self.next_id = 1\n\n    def add(self, name):\n        if name in self.rows.values():\n            raise ValueError(\"имя занято\")\n        user_id = self.next_id\n        self.rows[user_id] = name\n        self.next_id += 1\n        return user_id\n\n    def get(self, user_id):\n        return self.rows.get(user_id)\n\nusers = FakeUsers()\nanna = users.add(\"Аня\")\nprint(users.get(anna))                  # Аня\nprint(users.get(999))                   # None\ntry:\n    users.add(\"Аня\")\nexcept ValueError as error:\n    print(error)                        # имя занято\n```\nСравните с заглушкой. Чтобы проверить сценарий «добавили двух, нашли второго», Mock пришлось бы настраивать на каждый вызов. А fake просто работает, и тест читается как рассказ.\n\nЧем fake платит за удобство:\n- его нужно написать и поддерживать;\n- в нём тоже бывают ошибки;\n- он может разойтись с настоящим объектом. Например, база различает имена «Аня» и «аня», а fake — нет.\n\n### Как не дать fake разойтись с оригиналом\nНапишите общий набор проверок и запускайте его и для fake, и для настоящего хранилища. Если оба проходят одни и те же тесты, подмене можно верить.\n```python\nimport sqlite3\n\nclass FakeStore:\n    def __init__(self):\n        self.data = {}\n    def save(self, key, value):\n        self.data[key] = value\n    def load(self, key):\n        return self.data.get(key)\n\nclass SqliteStore:\n    def __init__(self):\n        self.db = sqlite3.connect(\":memory:\")\n        self.db.execute(\"CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT)\")\n    def save(self, key, value):\n        self.db.execute(\"INSERT OR REPLACE INTO kv VALUES (?, ?)\", (key, value))\n    def load(self, key):\n        row = self.db.execute(\"SELECT v FROM kv WHERE k = ?\", (key,)).fetchone()\n        return row[0] if row else None\n\ndef check_store(store):\n    assert store.load(\"нет\") is None\n    store.save(\"a\", \"1\")\n    store.save(\"a\", \"2\")\n    assert store.load(\"a\") == \"2\"       # новое значение заменяет старое\n\nfor cls in (FakeStore, SqliteStore):\n    check_store(cls())\n    print(cls.__name__, \"прошёл\")\n# FakeStore прошёл\n# SqliteStore прошёл\n```\nВ pytest такой набор удобно оформить параметризованной фикстурой, а в unittest — базовым классом с тестами.\n\n## API Mocking: подмена чужого сервера\nПрограмма обращается к чужому API по HTTP. В модульных тестах настоящих запросов быть не должно. Подменить можно на трёх уровнях.\n\n**Уровень 1 — своя обёртка.** Спрячьте HTTP в отдельный класс, например `WeatherClient` с методом `temperature(city)`. Остальной код знает только этот класс, и в тестах вы заменяете его заглушкой. Это самый простой и прочный способ.\n\n**Уровень 2 — функция запроса.** Когда проверяем саму обёртку, подменяем функцию, которая ходит в сеть. Дублёр ответа должен повторять то, что использует код: код статуса и тело JSON.\n```python\nfrom unittest.mock import Mock\n\nclass WeatherClient:\n    def __init__(self, http_get):\n        self.http_get = http_get        # например, requests.get\n\n    def temperature(self, city):\n        response = self.http_get(\"https://example.com/weather\", params={\"city\": city}, timeout=5)\n        if response.status_code == 404:\n            return None\n        if response.status_code != 200:\n            raise RuntimeError(\"сервер ответил \" + str(response.status_code))\n        return response.json()[\"temp\"]\n\ndef fake_response(status, data=None):\n    response = Mock()\n    response.status_code = status\n    response.json.return_value = data\n    return response\n\nget = Mock(return_value=fake_response(200, {\"temp\": 7}))\nprint(WeatherClient(get).temperature(\"Омск\"))           # 7\nprint(get.call_args.kwargs[\"params\"])                   # {'city': 'Омск'}\n\nget.return_value = fake_response(404)\nprint(WeatherClient(get).temperature(\"Нигде\"))          # None\n\nget.return_value = fake_response(500)\ntry:\n    WeatherClient(get).temperature(\"Омск\")\nexcept RuntimeError as error:\n    print(error)                                        # сервер ответил 500\n```\n**Уровень 3 — сеть.** Готовые библиотеки `responses` (для requests) и `respx` (для httpx) перехватывают настоящие запросы и отвечают заготовками. Код остаётся нетронутым, поэтому такой тест ближе к жизни.\n\nКакие ответы стоит проверить для любого API:\n- успешный ответ с обычными данными;\n- пустой список вместо данных;\n- 404 — объекта нет, 401 или 403 — нет доступа;\n- 429 — слишком много запросов, 500 — авария на сервере;\n- истёк срок ожидания (timeout) и пропала связь;\n- неожиданный формат: нет нужного поля.\n\n> Подмена не заметит, что чужой сервер изменил формат ответа. Поэтому оставьте несколько отдельных тестов с настоящим API и запускайте их реже, например раз в сутки.\n\n## Database Mocking: подмена базы\nС базой есть четыре варианта, от лёгкого к честному.\n\n**Подменить курсор.** Настраивать `cursor.execute` и `fetchall` через Mock можно, но почти бесполезно: SQL-запрос при этом никто не выполняет, и опечатка в нём останется незамеченной.\n```python\nfrom unittest.mock import Mock\n\ndef count_adults(db):\n    return db.execute(\"SELEC count(*) FRO users WERE age >= 18\").fetchone()[0]\n\ndb = Mock()\ndb.execute.return_value.fetchone.return_value = (3,)\nprint(count_adults(db))     # 3 — тест зелёный, а в запросе три опечатки\n```\n**Подменить хранилище.** Весь SQL собирают в классе-репозитории, а для логики пишут fake в памяти. Так тестируют правила: скидки, лимиты, права.\n\n**Лёгкая база в памяти.** `sqlite3.connect(\":memory:\")` выполняет настоящий SQL за миллисекунды. Подходит для проверки репозитория, если программа не использует особенностей другой базы.\n\n**Такая же база, как в работе.** Например, PostgreSQL в контейнере. Самые честные тесты, но медленные. О них — в уроке про интеграционные тесты.\n\nОбычно сочетают: логику проверяют с fake, запросы — с настоящей базой.\n\n## Когда mock вредит\nДублёры полезны, но их избыток делает тесты бесполезными.\n\n### Тест повторяет код\n```python\nfrom unittest.mock import Mock\n\ndef total(prices, adder):\n    return adder(prices)\n\nadder = Mock(return_value=60)\nassert total([10, 20, 30], adder) == 60     # что мы проверили? только сам Mock\nprint(\"зелёный, но бесполезный\")            # зелёный, но бесполезный\n```\nЕсли убрать всю логику из функции и тест всё равно пройдёт, он ничего не проверяет.\n\n### Тест привязан к устройству кода\nТест требует, чтобы внутренние методы вызывались в точном порядке. Вы упростили код, результат тот же, а тест покраснел. Такой тест мешает улучшать программу. Проверяйте то, что видно снаружи: ответ, сохранённые данные, отправленное письмо.\n\n### Дублёр врёт\nMock отвечает `{\"temp\": 7}`, а настоящий сервер — `{\"temperature\": 7}`. Все тесты зелёные, программа не работает. Помогают `spec`, общие проверки для fake и редкие тесты с настоящим сервисом.\n\n### Как решить, что подменять\n- Подменяйте **границы**: сеть, платежи, почту, часы, случайность.\n- Не подменяйте простые объекты: числа, списки, словари, свои классы с чистой логикой. Они и так быстрые.\n- Не подменяйте чужую библиотеку напрямую по всему коду: спрячьте её в свою обёртку и подменяйте обёртку.\n- Нужен ответ — берите stub. Важно действие — spy или mock. Длинный сценарий с состоянием — fake.\n- Если подмен больше двух-трёх, функция делает слишком много. Разделите её.\n\n## Итоги\n- Stub отвечает заготовкой, spy записывает вызовы, fake работает по-настоящему, но проще.\n- `Mock(wraps=...)` вызывает настоящий код и ведёт запись.\n- Общие проверки для fake и оригинала не дают им разойтись.\n- API лучше прятать в свою обёртку; проверяйте и ошибочные ответы.\n- Mock вместо базы не видит ошибок в SQL.\n- Подменяйте границы системы, а не всё подряд.",
  "tasks": [
   {
    "q": "Определите вид дублёра по описанию. Правила: если в описании есть слово «записывает» — это spy; если есть слово «хранит» — fake; если есть слово «отвечает» — stub; иначе — dummy. Слова проверяйте в этом порядке.\n\nВходные данные:\nОдна строка — описание маленькими буквами.\n\nВыходные данные:\nОдно слово: spy, fake, stub или dummy.",
    "lang": "python",
    "starter": "",
    "solution": "text = input()\nif \"записывает\" in text:\n    print(\"spy\")\nelif \"хранит\" in text:\n    print(\"fake\")\nelif \"отвечает\" in text:\n    print(\"stub\")\nelse:\n    print(\"dummy\")",
    "method": "Порядок проверок важен: шпион может и отвечать, и записывать, но главная его черта — запись вызовов. Поэтому это условие стоит первым.",
    "tests": [
     {
      "input": "хранит заказы в словаре вместо базы",
      "expected": "fake"
     },
     {
      "input": "отвечает числом 5 и записывает вызовы",
      "expected": "spy"
     },
     {
      "input": "нужен только чтобы заполнить параметр",
      "expected": "dummy"
     }
    ]
   },
   {
    "q": "Напишите заглушку «StubUsers». Её метод «find(user_id)» для любого номера возвращает словарь с ключами «id» и «orders», где число заказов взято из входных данных. Функция «status» уже готова.\n\nВходные данные:\nОдна строка — целое число заказов (от 0 до 1000).\n\nВыходные данные:\nОдна строка — ответ функции «status».",
    "lang": "python",
    "starter": "def status(users, user_id):\n    user = users.find(user_id)\n    if user[\"orders\"] >= 10:\n        return f\"клиент {user['id']}: постоянный\"\n    return f\"клиент {user['id']}: новый\"\n\nclass StubUsers:\n    pass\n\norders = int(input())\n# print(status(StubUsers(orders), 42))",
    "solution": "def status(users, user_id):\n    user = users.find(user_id)\n    if user[\"orders\"] >= 10:\n        return f\"клиент {user['id']}: постоянный\"\n    return f\"клиент {user['id']}: новый\"\n\nclass StubUsers:\n    def __init__(self, orders):\n        self.orders = orders\n\n    def find(self, user_id):\n        return {\"id\": user_id, \"orders\": self.orders}\n\norders = int(input())\nprint(status(StubUsers(orders), 42))",
    "method": "Заглушка ничего не ищет: она отдаёт готовый словарь. Этого хватает, чтобы провести функцию по каждой из двух веток, включая граничное значение 10.",
    "tests": [
     {
      "input": "10",
      "expected": "клиент 42: постоянный"
     },
     {
      "input": "9",
      "expected": "клиент 42: новый"
     },
     {
      "input": "500",
      "expected": "клиент 42: постоянный"
     }
    ]
   },
   {
    "q": "Напишите шпиона «SpyLogger»: его метод «log(level, text)» запоминает вызовы. Функция «process» пишет в журнал сообщение о каждом числе. После её работы напечатайте только тексты с уровнем «error» и общее число записей.\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 20 чисел).\n\nВыходные данные:\nТексты ошибок, каждый на своей строке, в порядке появления; в последней строке — общее число записей в журнале.",
    "lang": "python",
    "starter": "def process(numbers, logger):\n    for n in numbers:\n        if n < 0:\n            logger.log(\"error\", \"отрицательное: \" + str(n))\n        else:\n            logger.log(\"info\", \"принято: \" + str(n))\n\nnumbers = [int(x) for x in input().split()]",
    "solution": "def process(numbers, logger):\n    for n in numbers:\n        if n < 0:\n            logger.log(\"error\", \"отрицательное: \" + str(n))\n        else:\n            logger.log(\"info\", \"принято: \" + str(n))\n\nclass SpyLogger:\n    def __init__(self):\n        self.records = []\n\n    def log(self, level, text):\n        self.records.append((level, text))\n\nnumbers = [int(x) for x in input().split()]\nlogger = SpyLogger()\nprocess(numbers, logger)\nfor level, text in logger.records:\n    if level == \"error\":\n        print(text)\nprint(len(logger.records))",
    "method": "Шпион складывает каждый вызов в список кортежей. После работы функции тест может выбрать нужные записи и проверить и тексты, и их число.",
    "tests": [
     {
      "input": "5 -3 7 -1",
      "expected": "отрицательное: -3\nотрицательное: -1\n4"
     },
     {
      "input": "1 2 3",
      "expected": "3"
     },
     {
      "input": "-8",
      "expected": "отрицательное: -8\n1"
     }
    ]
   },
   {
    "q": "Допишите класс «Cached»: он хранит уже найденные ответы и обращается к функции «func» только для новых аргументов. Проверьте его шпионом Mock с параметром wraps: напечатайте все ответы и число настоящих вызовов.\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 20 чисел).\n\nВыходные данные:\nВ первой строке — квадраты чисел через пробел. Во второй — сколько раз была вызвана настоящая функция.",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\ndef square(x):\n    return x * x\n\nclass Cached:\n    def __init__(self, func):\n        self.func = func\n\n    def __call__(self, x):\n        return self.func(x)\n\nnumbers = [int(x) for x in input().split()]",
    "solution": "from unittest.mock import Mock\n\ndef square(x):\n    return x * x\n\nclass Cached:\n    def __init__(self, func):\n        self.func = func\n        self.answers = {}\n\n    def __call__(self, x):\n        if x not in self.answers:\n            self.answers[x] = self.func(x)\n        return self.answers[x]\n\nnumbers = [int(x) for x in input().split()]\nspy = Mock(wraps=square)\ncached = Cached(spy)\nprint(*[cached(n) for n in numbers])\nprint(spy.call_count)",
    "method": "По ответам кэш не отличить от обычной функции: квадраты в любом случае верные. Разницу видит только шпион: wraps пропускает вызов к настоящей функции и считает обращения.",
    "tests": [
     {
      "input": "2 3 2 2",
      "expected": "4 9 4 4\n2"
     },
     {
      "input": "5 5 5",
      "expected": "25 25 25\n1"
     },
     {
      "input": "1 2 3",
      "expected": "1 4 9\n3"
     }
    ]
   },
   {
    "q": "Напишите класс «FakeWarehouse» — склад в памяти. Метод «add(name, count)» увеличивает остаток, метод «take(name, count)» уменьшает его, но если товара не хватает, выбрасывает ValueError и остаток не меняет, метод «left(name)» возвращает остаток (0 для неизвестного товара).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). В следующих n строках — команды: «add товар число», «take товар число» или «left товар».\n\nВыходные данные:\nДля каждой команды «left» — остаток. Для неудачной команды «take» — слово «мало». Остальные команды ничего не печатают.",
    "lang": "python",
    "starter": "class FakeWarehouse:\n    def __init__(self):\n        self.stock = {}\n\nn = int(input())",
    "solution": "class FakeWarehouse:\n    def __init__(self):\n        self.stock = {}\n\n    def add(self, name, count):\n        self.stock[name] = self.left(name) + count\n\n    def take(self, name, count):\n        if self.left(name) < count:\n            raise ValueError(\"не хватает\")\n        self.stock[name] -= count\n\n    def left(self, name):\n        return self.stock.get(name, 0)\n\nn = int(input())\nwarehouse = FakeWarehouse()\nfor _ in range(n):\n    command, name, *rest = input().split()\n    if command == \"left\":\n        print(warehouse.left(name))\n    elif command == \"add\":\n        warehouse.add(name, int(rest[0]))\n    else:\n        try:\n            warehouse.take(name, int(rest[0]))\n        except ValueError:\n            print(\"мало\")",
    "method": "Fake хранит состояние в словаре и соблюдает те же правила, что и настоящий склад. Проверка остатка идёт до изменения, поэтому неудачная команда ничего не портит.",
    "tests": [
     {
      "input": "3\nadd чай 5\ntake чай 2\nleft чай",
      "expected": "3"
     },
     {
      "input": "3\nadd чай 1\ntake чай 2\nleft чай",
      "expected": "мало\n1"
     },
     {
      "input": "2\nleft кофе\ntake кофе 1",
      "expected": "0\nмало"
     }
    ]
   },
   {
    "q": "Напишите функцию «price_of(client, item)» — обёртку над чужим API. Она вызывает «client.get(item)» и смотрит на «status_code» ответа: 200 — вернуть число «response.json()[\"price\"]»; 404 — вернуть строку «нет товара»; 429 — вернуть «позже»; любой другой код — «ошибка сервера». Если «client.get» выбросил TimeoutError, вернуть «нет ответа». Соберите дублёра по входным данным и напечатайте результат.\n\nВходные данные:\nВ первой строке — код ответа (целое число) или слово «timeout». Во второй строке — целое число, цена (для кодов, отличных от 200, её использовать не нужно).\n\nВыходные данные:\nОдна строка — результат функции.",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\ndef price_of(client, item):\n    return 0\n\ncode = input()\nprice = int(input())\nclient = Mock()",
    "solution": "from unittest.mock import Mock\n\ndef price_of(client, item):\n    try:\n        response = client.get(item)\n    except TimeoutError:\n        return \"нет ответа\"\n    if response.status_code == 200:\n        return response.json()[\"price\"]\n    if response.status_code == 404:\n        return \"нет товара\"\n    if response.status_code == 429:\n        return \"позже\"\n    return \"ошибка сервера\"\n\ncode = input()\nprice = int(input())\nclient = Mock()\nif code == \"timeout\":\n    client.get.side_effect = TimeoutError()\nelse:\n    client.get.return_value.status_code = int(code)\n    client.get.return_value.json.return_value = {\"price\": price}\nprint(price_of(client, \"чай\"))",
    "method": "Дублёр повторяет только то, чем пользуется код: status_code и json(). Обратите внимание на цепочку return_value: get() возвращает ответ, а json() — словарь. Аварию сети изображает side_effect.",
    "tests": [
     {
      "input": "200\n150",
      "expected": "150"
     },
     {
      "input": "429\n0",
      "expected": "позже"
     },
     {
      "input": "timeout\n0",
      "expected": "нет ответа"
     }
    ]
   },
   {
    "q": "Проверьте, не разошлись ли fake и настоящее хранилище. Напишите функцию «check(store)», которая возвращает «OK» или название первого нарушенного правила. Правила по порядку: «пусто» — «load» для неизвестного ключа возвращает None; «запись» — после «save(\"a\", \"1\")» метод «load(\"a\")» возвращает «1»; «замена» — после повторного «save(\"a\", \"2\")» возвращается «2».\n\nВходные данные:\nОдна строка — имя хранилища: sqlite, fake1 или fake2.\n\nВыходные данные:\nОдна строка — ответ функции «check».",
    "lang": "python",
    "starter": "import sqlite3\n\nclass SqliteStore:\n    def __init__(self):\n        self.db = sqlite3.connect(\":memory:\")\n        self.db.execute(\"CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT)\")\n\n    def save(self, key, value):\n        self.db.execute(\"INSERT OR REPLACE INTO kv VALUES (?, ?)\", (key, value))\n\n    def load(self, key):\n        row = self.db.execute(\"SELECT v FROM kv WHERE k = ?\", (key,)).fetchone()\n        return row[0] if row else None\n\nclass Fake1:\n    def __init__(self):\n        self.data = {}\n\n    def save(self, key, value):\n        self.data.setdefault(key, value)\n\n    def load(self, key):\n        return self.data.get(key)\n\nclass Fake2(Fake1):\n    def load(self, key):\n        return self.data.get(key, \"\")\n\ndef check(store):\n    return \"OK\"\n\nstores = {\"sqlite\": SqliteStore, \"fake1\": Fake1, \"fake2\": Fake2}\nprint(check(stores[input()]()))",
    "solution": "import sqlite3\n\nclass SqliteStore:\n    def __init__(self):\n        self.db = sqlite3.connect(\":memory:\")\n        self.db.execute(\"CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT)\")\n\n    def save(self, key, value):\n        self.db.execute(\"INSERT OR REPLACE INTO kv VALUES (?, ?)\", (key, value))\n\n    def load(self, key):\n        row = self.db.execute(\"SELECT v FROM kv WHERE k = ?\", (key,)).fetchone()\n        return row[0] if row else None\n\nclass Fake1:\n    def __init__(self):\n        self.data = {}\n\n    def save(self, key, value):\n        self.data.setdefault(key, value)\n\n    def load(self, key):\n        return self.data.get(key)\n\nclass Fake2(Fake1):\n    def load(self, key):\n        return self.data.get(key, \"\")\n\ndef check(store):\n    if store.load(\"нет\") is not None:\n        return \"пусто\"\n    store.save(\"a\", \"1\")\n    if store.load(\"a\") != \"1\":\n        return \"запись\"\n    store.save(\"a\", \"2\")\n    if store.load(\"a\") != \"2\":\n        return \"замена\"\n    return \"OK\"\n\nstores = {\"sqlite\": SqliteStore, \"fake1\": Fake1, \"fake2\": Fake2}\nprint(check(stores[input()]()))",
    "method": "Один набор правил запускается для всех хранилищ. Настоящая база его проходит, а у подделок находятся отличия: setdefault не заменяет старое значение, а пустая строка вместо None изменит поведение кода, который проверяет «is None».",
    "tests": [
     {
      "input": "sqlite",
      "expected": "OK"
     },
     {
      "input": "fake1",
      "expected": "замена"
     },
     {
      "input": "fake2",
      "expected": "пусто"
     }
    ]
   },
   {
    "q": "Mock вместо базы не видит ошибок в SQL. Напишите функцию «try_query(sql)»: она создаёт базу SQLite в памяти, таблицу «users(name TEXT, age INTEGER)» с тремя строками (Аня 20, Олег 15, Вера 30), выполняет запрос и возвращает число из первой строки и первого столбца. Если база сообщила об ошибке «sqlite3.OperationalError», верните слово «ошибка».\n\nВходные данные:\nОдна строка — SQL-запрос.\n\nВыходные данные:\nОдна строка — число или слово «ошибка».",
    "lang": "python",
    "starter": "import sqlite3\n\ndef try_query(sql):\n    db = sqlite3.connect(\":memory:\")\n\nprint(try_query(input()))",
    "solution": "import sqlite3\n\ndef try_query(sql):\n    db = sqlite3.connect(\":memory:\")\n    db.execute(\"CREATE TABLE users (name TEXT, age INTEGER)\")\n    db.executemany(\"INSERT INTO users VALUES (?, ?)\", [(\"Аня\", 20), (\"Олег\", 15), (\"Вера\", 30)])\n    try:\n        return db.execute(sql).fetchone()[0]\n    except sqlite3.OperationalError:\n        return \"ошибка\"\n\nprint(try_query(input()))",
    "method": "База в памяти выполняет запрос по-настоящему, поэтому опечатки в словах и именах столбцов сразу видны. Метод executemany вставляет сразу несколько строк. Такой тест работает за доли секунды.",
    "tests": [
     {
      "input": "SELECT count(*) FROM users WHERE age >= 18",
      "expected": "2"
     },
     {
      "input": "SELEC count(*) FROM users",
      "expected": "ошибка"
     },
     {
      "input": "SELECT max(age) FROM users",
      "expected": "30"
     }
    ]
   },
   {
    "q": "Функция регистрации пользуется тремя зависимостями. Соберите проверку с разными дублёрами: база — fake (словарь имя → почта), почта — spy, генератор кода — stub, всегда отвечающий 1234. Правила функции «register(name, email, db, mailer, make_code)»: если имя уже есть в «db», вернуть False и ничего не отправлять; иначе записать почту в «db», отправить письмо методом «mailer.send(email, текст)» с текстом «Код: 1234» и вернуть True. Напишите функцию и дублёров.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). В следующих n строках — имя и почта через пробел.\n\nВыходные данные:\nДля каждой регистрации — «да» или «нет». Затем все письма в формате «почта: текст», каждое на своей строке. В конце — число пользователей в базе.",
    "lang": "python",
    "starter": "def register(name, email, db, mailer, make_code):\n    return False\n\nn = int(input())",
    "solution": "def register(name, email, db, mailer, make_code):\n    if name in db:\n        return False\n    db[name] = email\n    mailer.send(email, \"Код: \" + str(make_code()))\n    return True\n\nclass SpyMailer:\n    def __init__(self):\n        self.sent = []\n\n    def send(self, email, text):\n        self.sent.append((email, text))\n\nn = int(input())\ndb = {}\nmailer = SpyMailer()\nfor _ in range(n):\n    name, email = input().split()\n    print(\"да\" if register(name, email, db, mailer, lambda: 1234) else \"нет\")\nfor email, text in mailer.sent:\n    print(email + \": \" + text)\nprint(len(db))",
    "method": "Для каждой зависимости выбран самый простой подходящий дублёр: состояние хранит словарь, действия записывает шпион, а случайный код заменяет lambda с постоянным ответом. Библиотека mock здесь даже не понадобилась.",
    "tests": [
     {
      "input": "2\nАня a@m.ru\nОлег o@m.ru",
      "expected": "да\nда\na@m.ru: Код: 1234\no@m.ru: Код: 1234\n2"
     },
     {
      "input": "3\nАня a@m.ru\nАня b@m.ru\nВера v@m.ru",
      "expected": "да\nнет\nда\na@m.ru: Код: 1234\nv@m.ru: Код: 1234\n2"
     },
     {
      "input": "1\nОлег o@m.ru",
      "expected": "да\no@m.ru: Код: 1234\n1"
     }
    ]
   },
   {
    "q": "Есть два теста функции скидки: «test_mock» подменяет сам расчёт, а «test_real» проверяет настоящий результат. Напишите программу, которая для указанной версии функции «discount» сообщит, что показал каждый тест. Правильная скидка: 10 процентов для суммы от 1000 рублей включительно, иначе скидки нет. Для «test_real» напишите две проверки: сумма 1000 даёт 900.0, сумма 999 даёт 999.\n\nВходные данные:\nОдна строка — номер версии: 1, 2 или 3.\n\nВыходные данные:\nДве строки: «test_mock: зелёный» или «test_mock: красный», затем так же для «test_real».",
    "lang": "python",
    "starter": "from unittest.mock import Mock\n\ndef discount_a(total):\n    return total * 0.9 if total >= 1000 else total\n\ndef discount_b(total):\n    return total * 0.9 if total > 1000 else total\n\ndef discount_c(total):\n    return 0\n\ndef test_mock(discount):\n    discount = Mock(return_value=900.0)\n    assert discount(1000) == 900.0\n\ndef test_real(discount):\n    pass    # напишите проверки\n\nversion = {\"1\": discount_a, \"2\": discount_b, \"3\": discount_c}[input()]",
    "solution": "from unittest.mock import Mock\n\ndef discount_a(total):\n    return total * 0.9 if total >= 1000 else total\n\ndef discount_b(total):\n    return total * 0.9 if total > 1000 else total\n\ndef discount_c(total):\n    return 0\n\ndef test_mock(discount):\n    discount = Mock(return_value=900.0)\n    assert discount(1000) == 900.0\n\ndef test_real(discount):\n    assert discount(1000) == 900.0\n    assert discount(999) == 999\n\nversion = {\"1\": discount_a, \"2\": discount_b, \"3\": discount_c}[input()]\nfor test in (test_mock, test_real):\n    try:\n        test(version)\n        print(test.__name__ + \": зелёный\")\n    except AssertionError:\n        print(test.__name__ + \": красный\")",
    "method": "test_mock зелёный всегда, даже для функции, которая возвращает ноль: он проверяет сам Mock. Чистый расчёт не нужно подменять, его надёжнее проверить на настоящих значениях и границе.",
    "tests": [
     {
      "input": "1",
      "expected": "test_mock: зелёный\ntest_real: зелёный"
     },
     {
      "input": "2",
      "expected": "test_mock: зелёный\ntest_real: красный"
     },
     {
      "input": "3",
      "expected": "test_mock: зелёный\ntest_real: красный"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем fake отличается от stub?",
    "o": [
     "У fake есть рабочая упрощённая логика и состояние",
     "Fake всегда создаётся автоматически классом Mock",
     "Fake умеет отвечать только одним значением",
     "Fake нужен лишь для заполнения параметра"
    ],
    "a": 0,
    "e": "Заглушка отдаёт заготовленный ответ, а fake действительно хранит и находит данные, только проще оригинала."
   },
   {
    "q": "Что делает Mock(wraps=func)?",
    "o": [
     "Вызывает настоящую функцию и записывает вызовы",
     "Полностью запрещает вызывать функцию func",
     "Возвращает новый Mock вместо ответа func",
     "Ускоряет функцию за счёт кэширования"
    ],
    "a": 0,
    "e": "Это шпион: поведение остаётся настоящим, а тест получает записи о вызовах."
   },
   {
    "q": "Нужно проверить, что письмо отправлено на верный адрес. Какой дублёр подходит?",
    "o": [
     "Dummy, который ничего не делает",
     "Stub, который отвечает числом",
     "Настоящий почтовый сервер",
     "Spy, который запоминает вызовы"
    ],
    "a": 3,
    "e": "Важно действие, а не ответ, поэтому нужны записи о вызовах."
   },
   {
    "q": "Как убедиться, что fake ведёт себя как настоящее хранилище?",
    "o": [
     "Сравнить размеры файлов с их исходным кодом",
     "Проверять fake отдельным набором с другими правилами",
     "Запускать для обоих один и тот же набор проверок",
     "Добавить в fake как можно больше методов"
    ],
    "a": 2,
    "e": "Если оба проходят общие проверки, подмене можно доверять."
   },
   {
    "q": "Почему подмена курсора базы через Mock малополезна?",
    "o": [
     "Mock не умеет возвращать кортежи и списки",
     "SQL-запрос не выполняется, и ошибки в нём не видны",
     "Подменённый курсор работает медленнее базы",
     "Курсор нельзя создать без подключения к сети"
    ],
    "a": 1,
    "e": "Mock примет любую строку, даже с опечатками. SQL лучше проверять на настоящей базе, хотя бы в памяти."
   },
   {
    "q": "Где лучше всего подменять чужой API в тестах бизнес-логики?",
    "o": [
     "На уровне своей обёртки над этим API",
     "В каждой функции отдельно, строка за строкой",
     "Внутри файлов установленной библиотеки",
     "Нигде: всегда нужен настоящий сервер"
    ],
    "a": 0,
    "e": "Когда весь HTTP спрятан в одном классе, остальной код и тесты не знают о сети."
   },
   {
    "q": "Все тесты с дублёрами зелёные, а программа с настоящим API не работает. Вероятная причина?",
    "o": [
     "Дублёр отвечает не так, как настоящий сервер",
     "Дублёры работают слишком быстро для программы",
     "В тестах использован pytest вместо unittest",
     "Тестов с дублёрами запущено слишком мало раз"
    ],
    "a": 0,
    "e": "Подмена не узнает, что формат ответа другой. Поэтому нужны и редкие проверки с настоящим сервисом."
   },
   {
    "q": "Что из этого не стоит подменять?",
    "o": [
     "Свою чистую функцию расчёта скидки",
     "Отправку писем покупателям магазина",
     "Списание денег с банковской карты",
     "Получение текущего времени системы"
    ],
    "a": 0,
    "e": "Чистая функция быстрая и предсказуемая. Подменяют границы: сеть, деньги, почту, часы."
   },
   {
    "q": "После упрощения кода результат прежний, но тест покраснел. О чём это говорит?",
    "o": [
     "Тест проверяет слишком много разных входов",
     "Упрощать рабочий код запрещено правилами",
     "В проекте нужно увеличить число дублёров",
     "Тест привязан к внутреннему устройству кода"
    ],
    "a": 3,
    "e": "Проверять нужно то, что видно снаружи, а не порядок внутренних вызовов."
   },
   {
    "q": "Какой дублёр нужен для длинного сценария «добавили, изменили, нашли»?",
    "o": [
     "Fake с хранением данных в памяти",
     "Stub с одним готовым ответом",
     "Dummy для заполнения параметра",
     "Mock с настройкой только return_value"
    ],
    "a": 0,
    "e": "Сценарий с состоянием проще всего проверить на объекте, который действительно хранит данные."
   }
  ]
 }
]);
