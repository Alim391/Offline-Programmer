addLessons("formats", [
 {
  "id": "fm-2-4",
  "body": "## Две взрослые проблемы JSON\nСинтаксически правильный документ ещё не значит правильный по смыслу. `{\"age\": \"минус пять\"}` — отличный JSON, но программе он не подойдёт. Поэтому первая тема урока — **проверка данных по схеме**.\n\nВторая проблема — размер. Пока файл занимает килобайты, `json.load()` прекрасен. Когда он весит гигабайты, программа съедает всю память. Вторая тема — **большие файлы и потоковое чтение**.\n\n## JSON Schema: описание правильного документа\n**JSON Schema** — это стандарт, который описывает, как должен выглядеть документ: какие в нём поля, каких типов, что обязательно. Сама схема — тоже JSON. Её понимают библиотеки на всех языках, редакторы кода и генераторы документации API.\n\nЗачем отдельное описание, если можно написать десяток `if`? Схему читают обе стороны обмена, её можно хранить рядом с данными, а проверку по ней выполняет готовый код.\n\nСхема для пользователя:\n```json\n{\n  \"$schema\": \"https://json-schema.org/draft/2020-12/schema\",\n  \"type\": \"object\",\n  \"properties\": {\n    \"name\": {\"type\": \"string\", \"minLength\": 1},\n    \"age\": {\"type\": \"integer\", \"minimum\": 0, \"maximum\": 150},\n    \"role\": {\"enum\": [\"admin\", \"user\"]},\n    \"tags\": {\"type\": \"array\", \"items\": {\"type\": \"string\"}}\n  },\n  \"required\": [\"name\", \"age\"],\n  \"additionalProperties\": false\n}\n```\nСтрока `$schema` говорит, по какой версии стандарта написана схема. Актуальная называется 2020-12. Остальные слова — правила, разберём их по очереди.\n\n## Проверка типов и обязательных полей\n### type — тип значения\nДопустимы семь имён: `object`, `array`, `string`, `number`, `integer`, `boolean`, `null`. Можно указать список, если подходит несколько: `{\"type\": [\"string\", \"null\"]}` — строка или `null`.\n\nЕсть две тонкости. `number` — это любое число, а `integer` — число без дробной части, причём `5.0` тоже считается целым. И `true` — не число, хотя в Python `isinstance(True, int)` истинно. Учтём это в своей проверке:\n```python\ndef is_type(value, name):\n    if isinstance(value, bool):\n        return name == \"boolean\"\n    if name == \"integer\":\n        return isinstance(value, int) or (isinstance(value, float) and value.is_integer())\n    kinds = {\n        \"object\": dict, \"array\": list, \"string\": str,\n        \"number\": (int, float), \"null\": type(None),\n    }\n    return name in kinds and isinstance(value, kinds[name])\n\nprint(is_type(5, \"integer\"), is_type(5.0, \"integer\"), is_type(True, \"integer\"))\n# True True False\nprint(is_type(None, \"null\"), is_type(True, \"boolean\"), is_type(5, \"boolean\"))\n# True True False\n```\n\n### properties и required\n`properties` описывает, **каким** должно быть поле, если оно есть. А должно ли оно быть, решает отдельный список `required`. Это самая частая путаница: поле, описанное в `properties`, но забытое в `required`, можно спокойно пропустить.\n\nИ ещё: `required` требует наличия ключа, а не «заполненности». Документ `{\"name\": null}` проходит проверку `required`, но не проходит `\"type\": \"string\"`.\n\n### additionalProperties\nПо умолчанию лишние поля **разрешены**. `\"additionalProperties\": false` их запрещает. Для настроек это полезно: опечатка `\"prot\": 8080` сразу станет ошибкой. А для данных, которые приходят от чужого сервера, запрет опасен: завтра там добавят новое поле, и ваша программа откажется работать.\n\n### Ограничения значений\n- числа: `minimum` и `maximum` (границы входят), `exclusiveMinimum` и `exclusiveMaximum` (границы не входят), `multipleOf`;\n- строки: `minLength`, `maxLength`, `pattern` — регулярное выражение;\n- массивы: `items` — схема каждого элемента, `minItems`, `maxItems`, `uniqueItems`;\n- любые значения: `enum` — список допустимых, `const` — единственное допустимое.\n\nПравило действует только на свой тип: `minimum` для строки просто не проверяется. Поэтому почти всегда рядом пишут `type`. Ещё одна ловушка — `pattern`: он ищет совпадение **в любом месте** строки, как `re.search`. Для полного совпадения ставьте `^` в начале и `$` в конце.\n\n### Повторное использование и сочетания\nОдинаковые куски выносят в `$defs` и ссылаются на них через `$ref`. Адрес после решётки — уже знакомый вам JSON Pointer:\n```json\n{\n  \"$defs\": {\"money\": {\"type\": \"integer\", \"minimum\": 0}},\n  \"type\": \"object\",\n  \"properties\": {\n    \"price\": {\"$ref\": \"#/$defs/money\"},\n    \"delivery\": {\"$ref\": \"#/$defs/money\"}\n  }\n}\n```\nСхемы можно сочетать: `anyOf` — подходит хотя бы одна, `allOf` — все сразу, `oneOf` — ровно одна, `not` — не подходит.\n\n## Свой маленький валидатор\nПроверка по схеме — это обход двух деревьев одновременно: документа и схемы. Вот ядро, которое понимает `type`, `required`, `properties` и `items`:\n```python\ndef is_type(value, name):\n    if isinstance(value, bool):\n        return name == \"boolean\"\n    kinds = {\"object\": dict, \"array\": list, \"string\": str,\n             \"integer\": int, \"number\": (int, float), \"null\": type(None)}\n    return name in kinds and isinstance(value, kinds[name])\n\ndef validate(value, schema, path=\"\"):\n    if \"type\" in schema and not is_type(value, schema[\"type\"]):\n        yield f\"{path or '/'}: ожидался тип {schema['type']}\"\n        return\n    if isinstance(value, dict):\n        for name in schema.get(\"required\", []):\n            if name not in value:\n                yield f\"{path or '/'}: нет поля {name}\"\n        for name, sub in schema.get(\"properties\", {}).items():\n            if name in value:\n                yield from validate(value[name], sub, f\"{path}/{name}\")\n    elif isinstance(value, list) and \"items\" in schema:\n        for i, item in enumerate(value):\n            yield from validate(item, schema[\"items\"], f\"{path}/{i}\")\n\nschema = {\n    \"type\": \"object\",\n    \"required\": [\"name\", \"age\"],\n    \"properties\": {\n        \"name\": {\"type\": \"string\"},\n        \"tags\": {\"type\": \"array\", \"items\": {\"type\": \"string\"}},\n    },\n}\nfor error in validate({\"name\": 5, \"tags\": [\"a\", 7]}, schema):\n    print(error)\n# /: нет поля age\n# /name: ожидался тип string\n# /tags/1: ожидался тип string\n```\nФункция сообщает **все** ошибки, а не только первую: человеку удобнее исправить их за один раз. Если тип уже неверный, дальше этот узел не проверяем — остальные сообщения были бы бессмысленны.\n\nВ рабочих проектах берут готовую библиотеку `jsonschema`. Её ставят отдельно, командой `pip install jsonschema`:\n```python\nfrom jsonschema import Draft202012Validator\n\nschema = {\"type\": \"object\", \"required\": [\"age\"],\n          \"properties\": {\"age\": {\"type\": \"integer\", \"minimum\": 0}}}\nvalidator = Draft202012Validator(schema)\nfor error in validator.iter_errors({\"age\": -5}):\n    print(error.json_path, error.message)\n# $.age -5 is less than the minimum of 0\n```\nУчтите, что слово `format` (например, `\"format\": \"email\"`) по умолчанию лишь подсказка: строгую проверку нужно включать отдельно.\n\n## Работа с большими JSON-файлами\nФункция `json.load()` читает весь файл в строку, а затем строит из него объекты. Объекты Python занимают заметно больше места, чем текст. Замер на массиве из 200 000 небольших записей: файл 10 МБ превратился примерно в 60 МБ памяти. Файл на 2 ГБ легко потребует больше 10 ГБ.\n\nВыходы есть такие:\n- хранить данные так, чтобы их можно было читать по частям, — формат JSON Lines;\n- читать обычный JSON потоково: брать элементы массива по одному;\n- если документ нужен часто и по-разному — загрузить его в базу данных.\n\n## JSON Lines\n**JSON Lines** (расширение `.jsonl`, его же называют NDJSON) — очень простая идея: **одна строка файла — один JSON-документ**. Общих скобок и запятых между записями нет.\n```text\n{\"id\": 1, \"event\": \"login\"}\n{\"id\": 2, \"event\": \"buy\", \"sum\": 300}\n{\"id\": 3, \"event\": \"logout\"}\n```\nВесь файл целиком — неправильный JSON, `json.load()` выдаст `Extra data`. Зато появляются важные достоинства:\n- читаем по одной строке, памяти нужно на одну запись;\n- новую запись дописываем в конец режимом `\"a\"`, не трогая остальное;\n- испорченная строка портит только себя, а не весь файл;\n- файл легко разрезать на части и обработать их параллельно.\n\nПоэтому в JSON Lines хранят журналы событий, выгрузки из баз и наборы данных для обучения моделей. Правила: кодировка UTF-8, перевод строки `\\n`, никаких отступов внутри записи — документ обязан поместиться в одну строку. Настоящий перевод строки внутри текста не мешает: `dumps()` запишет его как `\\n` двумя символами.\n```python\nimport json\n\nevents = [{\"id\": 1, \"text\": \"первая\\nвторая\"}, {\"id\": 2, \"text\": \"ок\"}]\nwith open(\"log.jsonl\", \"w\", encoding=\"utf-8\") as f:\n    for event in events:\n        f.write(json.dumps(event, ensure_ascii=False) + \"\\n\")\n\nwith open(\"log.jsonl\", \"a\", encoding=\"utf-8\") as f:\n    f.write(json.dumps({\"id\": 3, \"text\": \"дописали\"}, ensure_ascii=False) + \"\\n\")\n\nwith open(\"log.jsonl\", encoding=\"utf-8\") as f:\n    for line in f:\n        print(json.loads(line)[\"id\"], end=\" \")\n# 1 2 3\n```\n\n## Потоковое чтение\n**Потоковая** обработка держит в памяти только текущую запись. Для JSON Lines удобно написать генератор, который заодно пропускает пустые строки и собирает ошибки:\n```python\nimport io\nimport json\n\ndef read_jsonl(file, errors):\n    for number, line in enumerate(file, 1):\n        if not line.strip():\n            continue\n        try:\n            yield json.loads(line)\n        except json.JSONDecodeError as error:\n            errors.append(f\"строка {number}: {error.msg}\")\n\nsource = io.StringIO('{\"sum\": 100}\\n\\n{\"sum\": oops}\\n{\"sum\": 50}\\n')\nerrors = []\nprint(sum(row[\"sum\"] for row in read_jsonl(source, errors)))    # 150\nprint(errors)    # ['строка 3: Expecting value']\n```\nГенератор читает строку только тогда, когда её попросили. Вся сумма считается без единого списка. Но стоит написать `list(read_jsonl(...))` или отсортировать записи — и всё снова окажется в памяти.\n\nЗаписывать обработанные данные выгодно **порциями** (batch): например, вставлять в базу по 1000 строк, а не по одной. Порцию собирает функция `islice()` из `itertools`:\n```python\nfrom itertools import islice\n\ndef batches(items, size):\n    iterator = iter(items)\n    while batch := list(islice(iterator, size)):\n        yield batch\n\nprint(list(batches(range(7), 3)))    # [[0, 1, 2], [3, 4, 5], [6]]\n```\nВ Python 3.12 есть и готовая функция `itertools.batched()`, она выдаёт кортежи.\n\n### Когда файл — один огромный массив\nЕсли данные уже пришли в виде `[{...}, {...}, ...]`, построчно их не прочитать. Помогает метод `raw_decode()` объекта `json.JSONDecoder`. Он разбирает **одно** значение с начала строки и сообщает, где оно закончилось, а остаток не считает ошибкой:\n```python\nimport json\n\ndecoder = json.JSONDecoder()\ntext = '{\"a\": 1} {\"b\": 2}'\nvalue, end = decoder.raw_decode(text)\nprint(value, end)          # {'a': 1} 8\nprint(repr(text[end:]))    # ' {\"b\": 2}'\n```\nПробелы в начале строки `raw_decode()` сам не пропускает, их убирает `lstrip()`. Теперь можно читать файл кусками и доставать объекты по одному:\n```python\nimport io\nimport json\n\ndef read_array(file, size=65536):\n    decoder = json.JSONDecoder()\n    buffer = file.read(size).lstrip()\n    if not buffer.startswith(\"[\"):\n        raise ValueError(\"ожидался массив\")\n    buffer = buffer[1:]\n    while True:\n        buffer = buffer.lstrip().removeprefix(\",\").lstrip()\n        if buffer.startswith(\"]\"):\n            return\n        try:\n            item, end = decoder.raw_decode(buffer)\n        except json.JSONDecodeError:\n            chunk = file.read(size)\n            if not chunk:\n                raise\n            buffer += chunk\n            continue\n        yield item\n        buffer = buffer[end:]\n\nsource = io.StringIO('[{\"id\": 1}, {\"id\": 2},\\n {\"id\": 3}]')\nfor item in read_array(source, size=8):\n    print(item)\n# {'id': 1}\n# {'id': 2}\n# {'id': 3}\n```\nЕсли объект в буфере неполный, возникает ошибка разбора — тогда добавляем следующий кусок и пробуем снова. Ошибка на конце файла уже настоящая. Функция рассчитана на массив объектов: с числами она могла бы принять половину числа `12` за целое `1`.\n\nВ рабочих проектах для этого есть библиотека `ijson`: она выдаёт элементы по указанному пути и надёжно работает с любыми значениями.\n\n> Выбираете формат для большой выгрузки сами? Берите JSON Lines и сжимайте файл gzip: повторяющиеся имена ключей сжимаются очень хорошо.\n\n## Типичные ошибки\n- Описали поле в `properties` и решили, что оно обязательно. Нужен ещё `required`.\n- Проверяют целое через `isinstance(value, int)` и пропускают `true`.\n- Пишут JSON Lines с `indent=2`: запись расползается на несколько строк, и файл не читается.\n- Читают `.jsonl` через `f.readlines()`: все строки сразу попадают в память. Перебирайте сам файл.\n- Останавливают обработку миллиона записей из-за одной плохой. Считайте ошибки и сообщайте о них в конце.\n\n## Итоги\n- JSON Schema описывает документ: `type`, `properties`, `required`, `items`, ограничения.\n- `required` — о наличии ключа, `properties` — о содержимом; лишние поля разрешены, пока нет `additionalProperties: false`.\n- Валидатор обходит документ и схему вместе и сообщает все ошибки с адресами.\n- `json.load()` держит в памяти весь документ, а это в разы больше файла.\n- JSON Lines: одна строка — один документ, удобно дописывать и читать потоком.\n- Большой массив читают кусками с `raw_decode()` или библиотекой ijson.",
  "tasks": [
   {
    "q": "Проверьте, подходит ли значение под тип JSON Schema. Помните: число без дробной части, даже записанное как 5.0, — это integer; любое число — number; true и false — только boolean.\n\nВходные данные:\nПервая строка — JSON-значение.\nВторая строка — имя типа: object, array, string, number, integer, boolean или null.\n\nВыходные данные:\nОдно слово: «Да» или «Нет».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\n\ndef is_type(value, name):\n    if isinstance(value, bool):\n        return name == \"boolean\"\n    if name == \"integer\":\n        return isinstance(value, int) or (isinstance(value, float) and value.is_integer())\n    kinds = {\n        \"object\": dict, \"array\": list, \"string\": str,\n        \"number\": (int, float), \"null\": type(None),\n    }\n    return name in kinds and isinstance(value, kinds[name])\n\n\nvalue = json.loads(input())\nprint(\"Да\" if is_type(value, input()) else \"Нет\")",
    "method": "Логические значения разбираем первыми и отдельно: в Python они считаются целыми числами. Имени boolean нет в словаре kinds, поэтому для всех остальных значений проверка на boolean даёт «Нет».",
    "tests": [
     {
      "input": "5.0\ninteger",
      "expected": "Да"
     },
     {
      "input": "true\ninteger",
      "expected": "Нет"
     },
     {
      "input": "[]\narray",
      "expected": "Да"
     }
    ]
   },
   {
    "q": "Проверьте поля объекта: каких обязательных не хватает и какие лишние.\n\nВходные данные:\nПервая строка — JSON-объект, который нужно проверить.\nВторая строка — JSON-объект схемы с ключами properties (объект, его ключи — разрешённые поля) и required (массив имён обязательных полей).\n\nВыходные данные:\nСначала для каждого недостающего поля в порядке массива required строка «нет поля: X». Затем для каждого лишнего поля в порядке документа строка «лишнее поле: X». Если проблем нет — «Верно».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndata = json.loads(input())\nschema = json.loads(input())\nproblems = [f\"нет поля: {name}\" for name in schema[\"required\"] if name not in data]\nproblems += [f\"лишнее поле: {name}\" for name in data if name not in schema[\"properties\"]]\nprint(\"\\n\".join(problems) or \"Верно\")",
    "method": "required проверяет только наличие ключа: поле со значением null присутствует. Лишними считаются ключи, которых нет в properties, так работает additionalProperties: false.",
    "tests": [
     {
      "input": "{\"name\": null, \"prot\": 80}\n{\"properties\": {\"name\": {}, \"port\": {}}, \"required\": [\"name\", \"port\"]}",
      "expected": "нет поля: port\nлишнее поле: prot"
     },
     {
      "input": "{\"name\": \"a\"}\n{\"properties\": {\"name\": {}, \"port\": {}}, \"required\": [\"name\"]}",
      "expected": "Верно"
     },
     {
      "input": "{}\n{\"properties\": {\"a\": {}, \"b\": {}}, \"required\": [\"b\", \"a\"]}",
      "expected": "нет поля: b\nнет поля: a"
     }
    ]
   },
   {
    "q": "Переведите массив событий в формат JSON Lines. Оставьте только события с уровнем error.\n\nВходные данные:\nНесколько строк — один JSON-документ: массив объектов. У каждого есть ключ level (строка), остальные ключи могут быть любыми.\n\nВыходные данные:\nДля каждого подходящего события одна строка — его JSON без лишних пробелов, порядок ключей прежний, русские буквы остаются буквами. Если таких событий нет, выведите слово «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport sys\n\nevents = json.load(sys.stdin)\nerrors = [event for event in events if event[\"level\"] == \"error\"]\nfor event in errors:\n    print(json.dumps(event, ensure_ascii=False, separators=(\",\", \":\")))\nif not errors:\n    print(\"пусто\")",
    "method": "Каждая запись превращается в отдельный документ в одну строку. Перевод строки внутри текста dumps запишет двумя символами \\n, поэтому запись не разорвётся, это видно в третьем примере.",
    "tests": [
     {
      "input": "[\n  {\"id\": 1, \"level\": \"info\"},\n  {\"id\": 2, \"level\": \"error\", \"text\": \"Нет связи\"}\n]",
      "expected": "{\"id\":2,\"level\":\"error\",\"text\":\"Нет связи\"}"
     },
     {
      "input": "[{\"level\": \"info\"}]",
      "expected": "пусто"
     },
     {
      "input": "[{\"level\": \"error\", \"text\": \"a\\nb\"},\n {\"level\": \"error\", \"data\": {\"x\": [1, 2]}}]",
      "expected": "{\"level\":\"error\",\"text\":\"a\\nb\"}\n{\"level\":\"error\",\"data\":{\"x\":[1,2]}}"
     }
    ]
   },
   {
    "q": "Обработайте журнал продаж в формате JSON Lines. Испорченные строки не должны останавливать программу.\n\nВходные данные:\nНесколько строк (от 1 до 1000). Правильная строка — JSON-объект с ключом sum (целое число). Строка может быть пустой — её пропускают молча. Строка может быть испорченной, то есть не быть правильным JSON.\n\nВыходные данные:\nПервая строка: «Записей: k, сумма: s» — по правильным строкам.\nВторая строка: «Ошибки в строках: » и номера испорченных строк через запятую с пробелом (нумерация с единицы, пустые строки тоже считаются) или «Ошибок нет».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport sys\n\ncount = total = 0\nbad = []\nfor number, line in enumerate(sys.stdin, 1):\n    if not line.strip():\n        continue\n    try:\n        record = json.loads(line)\n    except json.JSONDecodeError:\n        bad.append(str(number))\n        continue\n    count += 1\n    total += record[\"sum\"]\n\nprint(f\"Записей: {count}, сумма: {total}\")\nprint(\"Ошибки в строках: \" + \", \".join(bad) if bad else \"Ошибок нет\")",
    "method": "sys.stdin перебираем как файл, по одной строке, поэтому память не растёт. В try стоит только разбор: если поместить туда и подсчёт, можно случайно скрыть другую ошибку. enumerate с началом 1 даёт номера, по которым запись легко найти в файле.",
    "tests": [
     {
      "input": "{\"sum\": 100}\n{\"sum\": oops}\n\n{\"sum\": 50}",
      "expected": "Записей: 2, сумма: 150\nОшибки в строках: 2"
     },
     {
      "input": "{\"sum\": 7, \"city\": \"Рим\"}",
      "expected": "Записей: 1, сумма: 7\nОшибок нет"
     },
     {
      "input": "{\"sum\": 1\n\n{\"sum\": 2}}\n{\"sum\": -5}",
      "expected": "Записей: 1, сумма: -5\nОшибки в строках: 1, 3"
     }
    ]
   },
   {
    "q": "Напишите схему для настроек сервера. Валидатор уже готов, менять его не нужно: заполните только словарь SCHEMA. Требования: документ — объект; host — строка, обязательное поле; port — целое число от 1 до 65535, обязательное поле; mode — одно из значений «dev» или «prod», необязательное; других полей быть не должно.\n\nВходные данные:\nОдна строка — JSON-документ с настройками.\n\nВыходные данные:\nСлово «Верно» или «Неверно». Его печатает готовая часть программы.",
    "lang": "python",
    "starter": "import json\n\n\ndef is_type(value, name):\n    if isinstance(value, bool):\n        return name == \"boolean\"\n    kinds = {\"object\": dict, \"array\": list, \"string\": str,\n             \"integer\": int, \"number\": (int, float), \"null\": type(None)}\n    return name in kinds and isinstance(value, kinds[name])\n\n\ndef ok(value, schema):\n    if \"type\" in schema and not is_type(value, schema[\"type\"]):\n        return False\n    if \"enum\" in schema and value not in schema[\"enum\"]:\n        return False\n    if isinstance(value, (int, float)):\n        if value < schema.get(\"minimum\", value) or value > schema.get(\"maximum\", value):\n            return False\n    if isinstance(value, dict):\n        fields = schema.get(\"properties\", {})\n        if any(name not in value for name in schema.get(\"required\", [])):\n            return False\n        if schema.get(\"additionalProperties\") is False and set(value) - set(fields):\n            return False\n        return all(ok(value[name], sub) for name, sub in fields.items() if name in value)\n    return True\n\n\n# заполните схему\nSCHEMA = {}\n\nprint(\"Верно\" if ok(json.loads(input()), SCHEMA) else \"Неверно\")",
    "solution": "import json\n\n\ndef is_type(value, name):\n    if isinstance(value, bool):\n        return name == \"boolean\"\n    kinds = {\"object\": dict, \"array\": list, \"string\": str,\n             \"integer\": int, \"number\": (int, float), \"null\": type(None)}\n    return name in kinds and isinstance(value, kinds[name])\n\n\ndef ok(value, schema):\n    if \"type\" in schema and not is_type(value, schema[\"type\"]):\n        return False\n    if \"enum\" in schema and value not in schema[\"enum\"]:\n        return False\n    if isinstance(value, (int, float)):\n        if value < schema.get(\"minimum\", value) or value > schema.get(\"maximum\", value):\n            return False\n    if isinstance(value, dict):\n        fields = schema.get(\"properties\", {})\n        if any(name not in value for name in schema.get(\"required\", [])):\n            return False\n        if schema.get(\"additionalProperties\") is False and set(value) - set(fields):\n            return False\n        return all(ok(value[name], sub) for name, sub in fields.items() if name in value)\n    return True\n\n\nSCHEMA = {\n    \"type\": \"object\",\n    \"properties\": {\n        \"host\": {\"type\": \"string\"},\n        \"port\": {\"type\": \"integer\", \"minimum\": 1, \"maximum\": 65535},\n        \"mode\": {\"enum\": [\"dev\", \"prod\"]},\n    },\n    \"required\": [\"host\", \"port\"],\n    \"additionalProperties\": False,\n}\n\nprint(\"Верно\" if ok(json.loads(input()), SCHEMA) else \"Неверно\")",
    "method": "Каждое требование превращается в одно правило: тип — type, границы — minimum и maximum, набор значений — enum, обязательность — required, запрет лишнего — additionalProperties. Схема записана словарём Python, поэтому False с большой буквы; в файле .json было бы false.",
    "tests": [
     {
      "input": "{\"host\": \"localhost\", \"port\": 8080}",
      "expected": "Верно"
     },
     {
      "input": "{\"host\": \"localhost\", \"port\": 70000, \"mode\": \"dev\"}",
      "expected": "Неверно"
     },
     {
      "input": "{\"host\": \"localhost\", \"port\": 80, \"prot\": 81}",
      "expected": "Неверно"
     }
    ]
   },
   {
    "q": "Проверьте одно значение по ограничениям схемы и перечислите нарушенные правила. Для чисел действуют minimum, maximum и exclusiveMinimum. Для строк — minLength, maxLength и pattern (совпадение ищется в любом месте строки). Для любых значений — enum. Правило, которое не относится к типу значения, пропускается.\n\nВходные данные:\nПервая строка — JSON-значение: число или строка.\nВторая строка — JSON-объект схемы, в нём только перечисленные правила.\n\nВыходные данные:\nИмена нарушенных правил через пробел в том порядке, в котором они записаны в схеме. Если нарушений нет — «Верно».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport re\n\nRULES = {\n    \"minimum\": (float, lambda v, limit: v >= limit),\n    \"maximum\": (float, lambda v, limit: v <= limit),\n    \"exclusiveMinimum\": (float, lambda v, limit: v > limit),\n    \"minLength\": (str, lambda v, limit: len(v) >= limit),\n    \"maxLength\": (str, lambda v, limit: len(v) <= limit),\n    \"pattern\": (str, lambda v, limit: re.search(limit, v) is not None),\n    \"enum\": (object, lambda v, limit: v in limit),\n}\n\nvalue = json.loads(input(), parse_int=float)\nschema = json.loads(input())\nbroken = []\nfor name, limit in schema.items():\n    kind, check = RULES[name]\n    if isinstance(value, kind) and not check(value, limit):\n        broken.append(name)\nprint(\" \".join(broken) or \"Верно\")",
    "method": "Правила собраны в таблицу: имя, к какому типу относится и функция проверки. Добавить новое правило — значит дописать одну строку, цепочка из if не нужна. parse_int=float превращает все числа значения во float, тогда для чисел хватает одного типа. object подходит любому значению.",
    "tests": [
     {
      "input": "5\n{\"minimum\": 5, \"exclusiveMinimum\": 5, \"minLength\": 10}",
      "expected": "exclusiveMinimum"
     },
     {
      "input": "\"ab-1\"\n{\"minLength\": 5, \"pattern\": \"[0-9]\", \"maxLength\": 3, \"enum\": [\"ab-1\"]}",
      "expected": "minLength maxLength"
     },
     {
      "input": "\"2026-05-01\"\n{\"pattern\": \"^\\\\d{4}-\\\\d{2}-\\\\d{2}$\", \"maximum\": 1}",
      "expected": "Верно"
     }
    ]
   },
   {
    "q": "Загрузите записи порциями, как при вставке в базу данных. Каждая порция, кроме последней, содержит ровно k записей.\n\nВходные данные:\nПервая строка — размер порции k (целое число от 1 до 100).\nСледующие строки (от 1 до 1000) — записи в формате JSON Lines, объекты с ключами id (целое) и sum (целое).\n\nВыходные данные:\nДля каждой порции строка «Порция p: id a-b, сумма s», где p — номер порции с единицы, a и b — id первой и последней записи порции, s — сумма значений sum в ней.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport sys\nfrom itertools import islice\n\n\ndef batches(items, size):\n    iterator = iter(items)\n    while batch := list(islice(iterator, size)):\n        yield batch\n\n\nsize = int(input())\nrecords = (json.loads(line) for line in sys.stdin)\nfor number, batch in enumerate(batches(records, size), 1):\n    total = sum(record[\"sum\"] for record in batch)\n    print(f\"Порция {number}: id {batch[0]['id']}-{batch[-1]['id']}, сумма {total}\")",
    "method": "Выражение в круглых скобках — генератор, записи читаются по мере надобности. islice берёт из него очередные k штук, а когда записи кончились, возвращает пустой список, и цикл завершается. В памяти находится только одна порция.",
    "tests": [
     {
      "input": "2\n{\"id\": 1, \"sum\": 10}\n{\"id\": 2, \"sum\": 20}\n{\"id\": 3, \"sum\": 5}",
      "expected": "Порция 1: id 1-2, сумма 30\nПорция 2: id 3-3, сумма 5"
     },
     {
      "input": "10\n{\"id\": 7, \"sum\": 1}\n{\"id\": 9, \"sum\": 2}",
      "expected": "Порция 1: id 7-9, сумма 3"
     },
     {
      "input": "1\n{\"id\": 4, \"sum\": 0}\n{\"id\": 5, \"sum\": -2}",
      "expected": "Порция 1: id 4-4, сумма 0\nПорция 2: id 5-5, сумма -2"
     }
    ]
   },
   {
    "q": "Программа получила поток, в котором документы JSON записаны друг за другом: в одной строке их может быть несколько, а один документ может занимать несколько строк. Между документами могут стоять пробелы и переводы строк, а могут и не стоять. Разделите поток на документы.\n\nВходные данные:\nНесколько строк — от 1 до 100 объектов или массивов JSON подряд. Все они правильные.\n\nВыходные данные:\nКаждый документ на отдельной строке без лишних пробелов, русские буквы остаются буквами. В последней строке — «Всего: k».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport sys\n\ndecoder = json.JSONDecoder()\nrest = sys.stdin.read().strip()\ncount = 0\nwhile rest:\n    value, end = decoder.raw_decode(rest)\n    print(json.dumps(value, ensure_ascii=False, separators=(\",\", \":\")))\n    count += 1\n    rest = rest[end:].lstrip()\nprint(\"Всего:\", count)",
    "method": "json.loads остановился бы с ошибкой Extra data. Метод raw_decode разбирает одно значение и возвращает позицию, где оно закончилось. Отрезаем разобранную часть, убираем пробелы и повторяем. Искать закрывающую скобку вручную не стоит: она может стоять и внутри строки.",
    "tests": [
     {
      "input": "{\"a\": 1}{\"b\": 2} [3,\n4]",
      "expected": "{\"a\":1}\n{\"b\":2}\n[3,4]\nВсего: 3"
     },
     {
      "input": "{\"text\": \"}{ скобки\"}",
      "expected": "{\"text\":\"}{ скобки\"}\nВсего: 1"
     },
     {
      "input": "[][]\n\n{\n \"имя\": \"Ия\"\n}",
      "expected": "[]\n[]\n{\"имя\":\"Ия\"}\nВсего: 3"
     }
    ]
   },
   {
    "q": "Напишите валидатор, который понимает правила type, required, properties, additionalProperties (только значение false) и items. Он должен найти все ошибки.\n\nВходные данные:\nПервая строка — JSON-схема. В type — одно имя типа: object, array, string, number, integer, boolean или null. Дробных чисел в документе нет.\nВторая строка — проверяемый JSON-документ.\n\nВыходные данные:\nПо одной строке на ошибку: «адрес: текст». Адрес — JSON Pointer, для всего документа — «/». Порядок для каждого узла: сначала тип — «ожидался тип X» (если он неверен, узел дальше не проверяется); затем недостающие поля в порядке required — «нет поля X»; затем лишние поля в порядке документа — «лишнее поле X»; затем ошибки внутри полей в порядке properties или элементов массива по порядку. Если ошибок нет — «Верно».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\n\ndef is_type(value, name):\n    if isinstance(value, bool):\n        return name == \"boolean\"\n    kinds = {\"object\": dict, \"array\": list, \"string\": str,\n             \"integer\": int, \"number\": (int, float), \"null\": type(None)}\n    return name in kinds and isinstance(value, kinds[name])\n\n\ndef validate(value, schema, path=\"\"):\n    here = path or \"/\"\n    if \"type\" in schema and not is_type(value, schema[\"type\"]):\n        yield f\"{here}: ожидался тип {schema['type']}\"\n        return\n    if isinstance(value, dict):\n        fields = schema.get(\"properties\", {})\n        for name in schema.get(\"required\", []):\n            if name not in value:\n                yield f\"{here}: нет поля {name}\"\n        if schema.get(\"additionalProperties\") is False:\n            for name in value:\n                if name not in fields:\n                    yield f\"{here}: лишнее поле {name}\"\n        for name, sub in fields.items():\n            if name in value:\n                yield from validate(value[name], sub, f\"{path}/{name}\")\n    elif isinstance(value, list):\n        for index, item in enumerate(value):\n            yield from validate(item, schema.get(\"items\", {}), f\"{path}/{index}\")\n\n\nschema = json.loads(input())\ndocument = json.loads(input())\nprint(\"\\n\".join(validate(document, schema)) or \"Верно\")",
    "method": "Обходим документ и схему одновременно: вместе со значением передаём вниз его часть схемы и адрес. return после неверного типа не даёт искать поля у числа. Пустая схема {} разрешает всё, поэтому для массива без items проверка ничего не находит.",
    "tests": [
     {
      "input": "{\"type\": \"object\", \"required\": [\"name\", \"age\"], \"properties\": {\"name\": {\"type\": \"string\"}, \"tags\": {\"type\": \"array\", \"items\": {\"type\": \"string\"}}}}\n{\"name\": 5, \"tags\": [\"a\", 7]}",
      "expected": "/: нет поля age\n/name: ожидался тип string\n/tags/1: ожидался тип string"
     },
     {
      "input": "{\"type\": \"array\", \"items\": {\"type\": \"object\", \"properties\": {\"id\": {\"type\": \"integer\"}}, \"required\": [\"id\"], \"additionalProperties\": false}}\n[{\"id\": 1}, {\"id\": true, \"x\": 0}, {}]",
      "expected": "/1: лишнее поле x\n/1/id: ожидался тип integer\n/2: нет поля id"
     },
     {
      "input": "{\"type\": \"object\", \"properties\": {\"a\": {\"type\": \"null\"}}}\n{\"a\": null, \"b\": 1}",
      "expected": "Верно"
     }
    ]
   },
   {
    "q": "Составьте схему по примерам данных. Такой черновик помогает описать чужую выгрузку, к которой нет документации.\n\nВходные данные:\nНесколько строк (от 1 до 1000) — плоские объекты в формате JSON Lines. Значения: строки, целые и дробные числа, true, false, null.\n\nВыходные данные:\nОдна строка — JSON-объект с отсортированными ключами на всех уровнях и русскими буквами. В нём type равен «object»; properties — для каждого поля объект с ключом type; required — отсортированный массив полей, которые есть во всех записях. Тип поля — одно имя, если встретился один тип, или отсортированный массив имён. Целые числа — «integer», дробные — «number». Если у поля встретились и те, и другие, остаётся только «number».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport sys\n\n\ndef type_name(value):\n    if value is None:\n        return \"null\"\n    names = {bool: \"boolean\", int: \"integer\", float: \"number\", str: \"string\"}\n    return names[type(value)]\n\n\ncount = 0\ntypes = {}\nseen = {}\nfor line in sys.stdin:\n    count += 1\n    for key, value in json.loads(line).items():\n        types.setdefault(key, set()).add(type_name(value))\n        seen[key] = seen.get(key, 0) + 1\n\nproperties = {}\nfor key, names in types.items():\n    if \"number\" in names:\n        names.discard(\"integer\")\n    ordered = sorted(names)\n    properties[key] = {\"type\": ordered[0] if len(ordered) == 1 else ordered}\n\nschema = {\n    \"type\": \"object\",\n    \"properties\": properties,\n    \"required\": sorted(key for key in seen if seen[key] == count),\n}\nprint(json.dumps(schema, ensure_ascii=False, sort_keys=True))",
    "method": "Читаем записи потоком и храним только сводку: какие типы встретились у поля и сколько раз оно было. Обязательными считаем поля, которые встретились в каждой записи. type(value) в отличие от isinstance различает bool и int. Черновик нужно проверить глазами: по примерам нельзя узнать все правила.",
    "tests": [
     {
      "input": "{\"id\": 1, \"name\": \"Анна\"}\n{\"id\": 2, \"name\": null, \"vip\": true}",
      "expected": "{\"properties\": {\"id\": {\"type\": \"integer\"}, \"name\": {\"type\": [\"null\", \"string\"]}, \"vip\": {\"type\": \"boolean\"}}, \"required\": [\"id\", \"name\"], \"type\": \"object\"}"
     },
     {
      "input": "{\"цена\": 5}\n{\"цена\": 7.5}",
      "expected": "{\"properties\": {\"цена\": {\"type\": \"number\"}}, \"required\": [\"цена\"], \"type\": \"object\"}"
     },
     {
      "input": "{\"b\": 1}\n{\"a\": \"x\"}",
      "expected": "{\"properties\": {\"a\": {\"type\": \"string\"}, \"b\": {\"type\": \"integer\"}}, \"required\": [], \"type\": \"object\"}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что описывает JSON Schema?",
    "o": [
     "Как сжать документ перед отправкой",
     "В каком порядке читать строки файла",
     "Какие поля и типы должны быть в документе",
     "Как показать документ на экране"
    ],
    "a": 2,
    "e": "Схема — это описание правильного документа, по которому его проверяет готовая программа."
   },
   {
    "q": "Поле описано в properties, но его нет в required. Что это значит?",
    "o": [
     "Поле можно пропустить",
     "Поле запрещено",
     "Поле обязательно",
     "Схема написана с ошибкой"
    ],
    "a": 0,
    "e": "properties задаёт правила для значения, если поле есть. Обязательность задаёт только required."
   },
   {
    "q": "Что по умолчанию происходит с полями, которых нет в схеме?",
    "o": [
     "Они вызывают ошибку проверки",
     "Они разрешены",
     "Они удаляются из документа",
     "Они превращаются в null"
    ],
    "a": 1,
    "e": "Запретить их можно правилом additionalProperties: false."
   },
   {
    "q": "Подходит ли значение true под тип integer в JSON Schema?",
    "o": [
     "Да, потому что True равно 1",
     "Да, но только в новых версиях",
     "Нет, это тип boolean",
     "Зависит от правила minimum"
    ],
    "a": 2,
    "e": "В Python bool — разновидность int, поэтому в своей проверке это нужно учесть отдельно."
   },
   {
    "q": "Как правило pattern ищет совпадение?",
    "o": [
     "Только в начале строки",
     "Только по всей строке целиком",
     "В любом месте строки",
     "Только в конце строки"
    ],
    "a": 2,
    "e": "Для полного совпадения выражение нужно окружить знаками ^ и $."
   },
   {
    "q": "Почему json.load() плохо подходит для файла в несколько гигабайт?",
    "o": [
     "Он не умеет читать файлы больше 1 ГБ",
     "Он пропускает часть записей в больших файлах",
     "Он держит весь документ в памяти целиком",
     "Он работает только с кодировкой ASCII"
    ],
    "a": 2,
    "e": "Объекты Python занимают в несколько раз больше места, чем текст файла."
   },
   {
    "q": "Как устроен файл JSON Lines?",
    "o": [
     "Один массив, у которого каждый элемент на своей строке",
     "Каждая строка — отдельный JSON-документ",
     "Один объект с отступами",
     "Строки с ключами чередуются со строками значений"
    ],
    "a": 1,
    "e": "Общих скобок и запятых между записями нет, поэтому файл читают построчно."
   },
   {
    "q": "Как добавить запись в конец большого файла .jsonl?",
    "o": [
     "Прочитать всё, добавить в список и записать заново",
     "Открыть в режиме \"a\" и дописать строку",
     "Вставить запись перед последней скобкой",
     "Преобразовать файл в обычный массив"
    ],
    "a": 1,
    "e": "Записи не связаны между собой, поэтому старое содержимое трогать не нужно."
   },
   {
    "q": "Что возвращает метод raw_decode()?",
    "o": [
     "Только первую строку документа",
     "Список всех ошибок документа",
     "Исходный текст без пробелов",
     "Значение и позицию, где оно закончилось"
    ],
    "a": 3,
    "e": "Остаток текста он не считает ошибкой, и поэтому можно разобрать несколько документов подряд."
   },
   {
    "q": "Какая запись лишает потоковую обработку смысла?",
    "o": [
     "for line in file",
     "rows = list(read_jsonl(file))",
     "total += row[\"sum\"]",
     "yield json.loads(line)"
    ],
    "a": 1,
    "e": "list() собирает все записи в память, и выигрыш от генератора пропадает."
   }
  ]
 },
 {
  "id": "fm-3-1",
  "body": "## Самый простой формат с самыми хитрыми деталями\n**CSV** (comma-separated values — «значения через запятую») — текстовый формат для таблиц. Банк отдаёт в нём выписку, магазин — список товаров, Excel открывает его двойным щелчком. Каждая строка файла — строка таблицы, а значения отделены запятыми:\n```text\nname,city,age\nАнна,Рим,30\nОлег,Осло,25\n```\nКажется, что достаточно `line.split(\",\")`. Это верно ровно до первого адреса «Рим, ул. Мира». В этом уроке вы узнаете, как CSV устроен на самом деле и как читать его модулем `csv` без сюрпризов.\n\n## Синтаксис CSV\nДолгое время строгих правил не было, каждая программа писала по-своему. Самые распространённые договорённости собраны в документе RFC 4180:\n- одна запись — одна строка, в конце `\\r\\n` (на практике встречается и `\\n`);\n- первая строка может быть заголовком с именами столбцов;\n- значения разделены запятой, во всех строках их поровну;\n- если внутри значения есть запятая, кавычка или перевод строки, всё значение заключают в двойные кавычки;\n- кавычку внутри такого значения удваивают;\n- пробелы — часть значения.\n\nПосмотрим на сложную строку:\n```text\nid,title,note\n1,\"Чай, чёрный\",\"Сорт \"\"Ассам\"\"\"\n2,Мёд,\"Липовый\nсобран в июле\"\n```\nЗдесь две записи, хотя строк в файле четыре вместе с заголовком. У первой поле title — `Чай, чёрный`, а note — `Сорт \"Ассам\"`. У второй note содержит настоящий перевод строки. Простое деление по запятым и по строкам сломалось бы на каждом из этих случаев.\n\nЧего в CSV **нет**: типов, вложенности, информации о кодировке и разделителе. Всё это нужно знать заранее или выяснять.\n\n## csv.reader(): строки как списки\nМодуль `csv` входит в стандартную библиотеку. Функция `csv.reader()` принимает открытый файл и возвращает итератор. На каждом шаге он выдаёт список строк:\n```python\nimport csv\n\nwith open(\"tea.csv\", \"w\", encoding=\"utf-8\", newline=\"\") as f:\n    f.write('id,title,price\\n1,\"Чай, чёрный\",300\\n2,Мёд,750\\n')\n\nwith open(\"tea.csv\", encoding=\"utf-8\", newline=\"\") as f:\n    for row in csv.reader(f):\n        print(row)\n# ['id', 'title', 'price']\n# ['1', 'Чай, чёрный', '300']\n# ['2', 'Мёд', '750']\n```\nКавычки исчезли, а запятая внутри названия осталась на месте. Обратите внимание: `'300'` — строка.\n\n### Зачем newline=\"\"\nПереводы строк внутри кавычек — часть данных. Без `newline=\"\"` Python заменит `\\r\\n` на `\\n` ещё до того, как текст увидит модуль `csv`, и значения изменятся. Документация рекомендует всегда открывать файлы CSV с `newline=\"\"`: модуль сам разберётся со всеми вариантами.\n\n### Не только файл\nФункции подойдёт любой объект, который выдаёт строки: `sys.stdin`, список строк или `io.StringIO`:\n```python\nimport csv\nimport io\n\ntext = \"a,b\\n1,\\n\\n3,4\\n\"\nprint(list(csv.reader(io.StringIO(text))))    # [['a', 'b'], ['1', ''], [], ['3', '4']]\nprint(next(csv.reader([\"x,y,z\"])))            # ['x', 'y', 'z']\n```\nПустое значение превращается в пустую строку `''`, а полностью пустая строка файла — в пустой список `[]`. Поэтому в цикле часто пишут `if not row: continue`.\n\n> Не разбивайте текст для csv.reader через split или splitlines без keepends=True: пропадут переводы строк внутри кавычек. Передавайте сам файл или io.StringIO.\n\n## Преобразование типов\nCSV хранит только текст, типы восстанавливаете вы. Забытое преобразование — ошибка номер один, причём программа не всегда падает:\n```python\nrows = [[\"чай\", \"300\"], [\"мёд\", \"75\"], [\"сыр\", \"1000\"]]\nprint(max(row[1] for row in rows))         # 75\nprint(max(int(row[1]) for row in rows))    # 1000\n```\nПервая строка сравнивает **тексты**: «7» больше «3» и «1». Пустые значения преобразуйте отдельно, иначе `int(\"\")` вызовет `ValueError`:\n```python\ndef to_int(text):\n    text = text.strip()\n    return int(text) if text else None\n\nprint(to_int(\" 42 \"), to_int(\"\"))    # 42 None\n```\nНе всё, что похоже на число, — число. Телефон, индекс `00100` и артикул оставляйте строками: `int(\"00100\")` навсегда потеряет нули.\n\n## Заголовки\nЗаголовок — обычная первая строка, `csv.reader()` её никак не выделяет. Забрать её помогает `next()`:\n```python\nimport csv\nimport io\n\ntext = \"city,temp\\nРим,25\\nОсло,14\\n\"\nreader = csv.reader(io.StringIO(text))\nheader = next(reader)\nprint(header)                 # ['city', 'temp']\nindex = header.index(\"temp\")\nprint([int(row[index]) for row in reader])    # [25, 14]\n```\nМы ищем номер столбца по имени, а не пишем `row[1]`. Если завтра столбцы поменяют местами, программа продолжит работать. Если файл может быть совсем пустым, вызывайте `next(reader, None)`: обычный `next()` вызовет `StopIteration`.\n\nВ жизни заголовки бывают неаккуратными: « Цена », «ЦЕНА», «Дата заказа». Их приводят к единому виду — убирают пробелы по краям и переводят в нижний регистр.\n\n## csv.DictReader(): строки как словари\nОбращаться к столбцам по имени удобнее, поэтому есть `csv.DictReader()`. Он сам читает заголовок, а каждую запись выдаёт словарём:\n```python\nimport csv\nimport io\n\ntext = \"name,city,age\\nАнна,Рим,30\\nОлег,Осло,25\\n\"\nreader = csv.DictReader(io.StringIO(text))\nprint(reader.fieldnames)    # ['name', 'city', 'age']\nfor row in reader:\n    print(row[\"name\"], int(row[\"age\"]) + 1)\n# Анна 31\n# Олег 26\n```\nЕсли заголовка в файле нет, передайте имена сами: `csv.DictReader(f, fieldnames=[\"name\", \"city\", \"age\"])`. Но если он есть, а вы передали `fieldnames`, строка заголовка станет обычной записью.\n\n### Если значений больше или меньше\n```python\nimport csv\nimport io\n\ntext = \"a,b\\n1\\n1,2,3\\n\"\nfor row in csv.DictReader(io.StringIO(text)):\n    print(row)\n# {'a': '1', 'b': None}\n# {'a': '1', 'b': '2', None: ['3']}\n```\n- Не хватает значений — остальные ключи получают `None` (меняется параметром `restval`).\n- Значений слишком много — лишние попадают в список под ключом `None` (меняется параметром `restkey`).\n\nОшибки при этом нет! Проверка `None in row` или `None in row.values()` помогает заметить сломанные строки. Полностью пустые строки `DictReader` пропускает сам. А одинаковые имена в заголовке приведут к потере столбца: в словаре останется последнее значение.\n\nЧто выбрать? `DictReader` понятнее и устойчивее к перестановке столбцов. `reader` быстрее и подходит, если заголовка нет или нужно проверить точное число значений.\n\n## Разделители\nЗапятая — лишь один из вариантов:\n- `;` — так сохраняет CSV русский Excel, потому что запятая в русских числах отделяет дробную часть;\n- `\\t` — табуляция, такие файлы называют **TSV**;\n- `|` — встречается в выгрузках старых систем.\n\nРазделитель задают параметром `delimiter`:\n```python\nimport csv\nimport io\n\ntext = \"товар;цена\\nЧай;1 299,50\\n\"\nfor row in csv.DictReader(io.StringIO(text), delimiter=\";\"):\n    price = float(row[\"цена\"].replace(\" \", \"\").replace(\",\", \".\"))\n    print(row[\"товар\"], price)    # Чай 1299.5\n```\nРусская запись числа — с пробелом между тысячами и запятой — требует подготовки. Иногда вместо обычного пробела стоит неразрывный, его код `\\xa0`: добавьте ещё одну замену.\n\nЕсли указать не тот разделитель, исключения не будет. Вы просто получите строки из одного значения: `['товар;цена']`. Увидели такое — проверьте `delimiter`.\n\n### Как угадать разделитель\nПростой способ — посчитать, какой из кандидатов чаще встречается в заголовке. Готовый вариант — класс `csv.Sniffer`:\n```python\nimport csv\n\nsample = \"name;city;age\\nАнна;Рим;30\\nОлег;Осло;25\\n\"\ndialect = csv.Sniffer().sniff(sample, delimiters=\",;\\t|\")\nprint(dialect.delimiter)    # ;\n```\nОн только догадывается и на коротких или необычных данных ошибается, а если не нашёл ответ — вызывает `csv.Error`. Когда формат известен, указывайте разделитель явно.\n\n## Кавычки\nЗа кавычки отвечают несколько параметров. Обычно менять их не нужно, но знать полезно:\n- `quotechar` — какой символ служит кавычкой, по умолчанию `\"`;\n- `doublequote=True` — кавычка внутри значения удвоена. Это стандарт;\n- `escapechar` — символ экранирования, если файл пишет `\\\"` вместо `\"\"`;\n- `skipinitialspace=True` — пропускать пробел сразу после разделителя;\n- `quoting=csv.QUOTE_NONE` — считать кавычки обычными символами.\n\nСамый полезный из них — `skipinitialspace`. Кавычка открывает значение, только если стоит **сразу** после разделителя. Один лишний пробел меняет всё:\n```python\nimport csv\n\nline = ['1, \"Чай, чёрный\"']\nprint(next(csv.reader(line)))                            # ['1', ' \"Чай', ' чёрный\"']\nprint(next(csv.reader(line, skipinitialspace=True)))     # ['1', 'Чай, чёрный']\n```\nПо умолчанию `csv.reader` очень терпелив: незакрытую кавычку он не считает ошибкой и просто дочитывает значение до конца файла. С параметром `strict=True` он вызовет `csv.Error`:\n```python\nimport csv\n\nline = ['1,\"Чай']\nprint(list(csv.reader(line)))    # [['1', 'Чай']]\ntry:\n    list(csv.reader(line, strict=True))\nexcept csv.Error as error:\n    print(error)                 # unexpected end of data\n```\n\n## Кодировка CSV\nВ самом файле кодировка не записана. Для русских таблиц чаще всего встречаются:\n- UTF-8 с BOM — «CSV UTF-8» из Excel;\n- UTF-8 без BOM — почти все остальные программы;\n- cp1251 — обычный «CSV» из русского Excel и старые программы.\n\nBOM особенно коварен именно здесь: он прилипает к имени первого столбца.\n```python\nimport csv\nimport io\n\nraw = b\"\\xef\\xbb\\xbfid,name\\r\\n1,Anna\\r\\n\"\nrow = next(csv.DictReader(io.StringIO(raw.decode(\"utf-8\"))))\nprint(\"id\" in row, list(row))    # False ['\\ufeffid', 'name']\nrow = next(csv.DictReader(io.StringIO(raw.decode(\"utf-8-sig\"))))\nprint(\"id\" in row, list(row))    # True ['id', 'name']\n```\nЕсли `row[\"id\"]` вызывает `KeyError`, а на экране столбец `id` виден, — почти наверняка дело в BOM. Поэтому чужие CSV открывают так:\n```python\nimport csv\n\ndef open_csv(path):\n    for encoding in (\"utf-8-sig\", \"cp1251\"):\n        try:\n            with open(path, encoding=encoding, newline=\"\") as f:\n                return list(csv.DictReader(f))\n        except UnicodeDecodeError:\n            continue\n    raise ValueError(\"неизвестная кодировка\")\n\nwith open(\"old.csv\", \"w\", encoding=\"cp1251\", newline=\"\") as f:\n    f.write(\"город\\nРим\\n\")\nprint(open_csv(\"old.csv\"))    # [{'город': 'Рим'}]\n```\n\n## Номер строки для сообщений\nУ `reader` и `DictReader` есть атрибут `line_num` — сколько строк **файла** уже прочитано. Из-за переводов строк внутри кавычек он не всегда равен номеру записи, зато по нему легко найти место в редакторе:\n```python\nimport csv\nimport io\n\nreader = csv.reader(io.StringIO('a,b\\n\"x\\ny\",1\\n2\\n'))\nfor row in reader:\n    print(reader.line_num, len(row))\n# 1 2\n# 3 2\n# 4 1\n```\n\n## Типичные ошибки\n- Делят строки через `split(\",\")` и ломаются на первой запятой в кавычках.\n- Сравнивают и сортируют числа как строки.\n- Открывают файл без `newline=\"\"` и без `encoding`.\n- Пишут `int(row[\"age\"])`, не подумав о пустых значениях.\n- Проходят `reader` второй раз и ничего не получают: это итератор, он уже закончился.\n\n## Итоги\n- CSV — таблица в тексте: запись на строку, значения через разделитель, особые значения в кавычках.\n- `csv.reader()` выдаёт списки, `csv.DictReader()` — словари с ключами из заголовка.\n- Все значения — строки, типы восстанавливают сами.\n- `delimiter` задаёт разделитель, `skipinitialspace` убирает пробел после него.\n- Файл открывают с `newline=\"\"` и кодировкой `utf-8-sig`, запасной вариант — `cp1251`.\n- Недостающие и лишние значения `DictReader` молча помечает через `None`.",
  "tasks": [
   {
    "q": "Разберите одну строку CSV и покажите её значения. Внутри кавычек могут быть запятые и удвоенные кавычки.\n\nВходные данные:\nОдна строка — правильная запись CSV с разделителем-запятой (от 1 до 300 символов).\n\nВыходные данные:\nКаждое значение на отдельной строке в квадратных скобках. Пустое значение выводится как «[]».",
    "lang": "python",
    "starter": "",
    "solution": "import csv\n\nrow = next(csv.reader([input()]))\nfor value in row:\n    print(f\"[{value}]\")",
    "method": "csv.reader принимает любой набор строк, поэтому одну строку кладём в список. next берёт первую запись. Обычный split разорвал бы значение с запятой внутри кавычек.",
    "tests": [
     {
      "input": "1,\"Чай, чёрный\",300",
      "expected": "[1]\n[Чай, чёрный]\n[300]"
     },
     {
      "input": "\"Сорт \"\"Ассам\"\"\",,ок",
      "expected": "[Сорт \"Ассам\"]\n[]\n[ок]"
     },
     {
      "input": "один",
      "expected": "[один]"
     }
    ]
   },
   {
    "q": "Прочитайте таблицу температур и найдите самую высокую.\n\nВходные данные:\nНесколько строк в формате CSV с разделителем-запятой. Первая строка — заголовок city,temp. Дальше от 1 до 100 записей: город и температура (целое число от -60 до 60).\n\nВыходные данные:\nОдна строка: «город: температура» — для самого тёплого города. Если таких несколько, берётся первый.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\nreader = csv.reader(sys.stdin)\nnext(reader)\nbest = max(reader, key=lambda row: int(row[1]))\nprint(f\"{best[0]}: {best[1]}\")",
    "method": "Заголовок пропускаем через next, иначе int(\"temp\") вызовет ошибку. Сравниваем обязательно числа: как строки «9» больше, чем «25». Функция max перебирает оставшиеся строки сама и при равенстве оставляет первую.",
    "tests": [
     {
      "input": "city,temp\nОсло,9\nРим,25\nМинск,14",
      "expected": "Рим: 25"
     },
     {
      "input": "city,temp\nЯкутск,-41\nНорильск,-30",
      "expected": "Норильск: -30"
     },
     {
      "input": "city,temp\n\"Рим, центр\",20\nРим,20",
      "expected": "Рим, центр: 20"
     }
    ]
   },
   {
    "q": "Напечатайте список контактов. Столбцы в файле могут идти в любом порядке, и среди них бывают лишние.\n\nВходные данные:\nНесколько строк в формате CSV с разделителем-запятой. Первая строка — заголовок, в нём обязательно есть столбцы name, phone и city. Дальше от 1 до 100 записей. Телефон может быть пустым.\n\nВыходные данные:\nДля каждой записи строка «имя (город): телефон». Если телефон пустой — «имя (город): нет телефона».",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\nfor row in csv.DictReader(sys.stdin):\n    phone = row[\"phone\"] or \"нет телефона\"\n    print(f\"{row['name']} ({row['city']}): {phone}\")",
    "method": "DictReader сам читает заголовок и даёт словарь, поэтому порядок столбцов не важен. Пустое значение — это пустая строка, она считается ложной, и or подставляет запасной текст.",
    "tests": [
     {
      "input": "name,phone,city\nАнна,111-22,Рим\nОлег,,Осло",
      "expected": "Анна (Рим): 111-22\nОлег (Осло): нет телефона"
     },
     {
      "input": "id,city,name,phone\n7,Минск,Ира,0033",
      "expected": "Ира (Минск): 0033"
     },
     {
      "input": "city,phone,name\n\"Рим, Италия\",5,\"Ли \"\"Б\"\" Н\"",
      "expected": "Ли \"Б\" Н (Рим, Италия): 5"
     }
    ]
   },
   {
    "q": "Посчитайте стоимость склада по файлу из русского Excel. Разделитель — точка с запятой, дробная часть отделена запятой, между тысячами может стоять пробел.\n\nВходные данные:\nНесколько строк. Первая — заголовок: товар;цена;количество. Дальше от 1 до 100 записей: название (строка), цена (не больше двух цифр после запятой, например «1 299,50») и количество (целое число от 0 до 10000).\n\nВыходные данные:\nОдна строка — сумма «цена × количество» по всем записям ровно с двумя знаками после точки, например: 2599.00.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\nfrom decimal import Decimal\n\ntotal = Decimal(0)\nfor row in csv.DictReader(sys.stdin, delimiter=\";\"):\n    price = Decimal(row[\"цена\"].replace(\" \", \"\").replace(\",\", \".\"))\n    total += price * int(row[\"количество\"])\nprint(f\"{total:.2f}\")",
    "method": "Указываем delimiter, а цену приводим к виду, понятному Python: убираем пробелы и меняем запятую на точку. Деньги считаем в Decimal, чтобы не копилась погрешность float.",
    "tests": [
     {
      "input": "товар;цена;количество\nЧайник;1 299,50;2",
      "expected": "2599.00"
     },
     {
      "input": "товар;цена;количество\nРучка;0,10;3\nМел;5;10",
      "expected": "50.30"
     },
     {
      "input": "товар;цена;количество\n\"Бумага; А4\";350,5;0",
      "expected": "0.00"
     }
    ]
   },
   {
    "q": "Определите разделитель файла по заголовку. Кандидаты: запятая, точка с запятой, табуляция и вертикальная черта. Разделителем считается тот, который встречается в заголовке чаще всех. Затем разберите файл.\n\nВходные данные:\nНесколько строк. Первая — заголовок из 2–10 имён без кавычек, разделитель в нём встречается чаще остальных кандидатов. Дальше от 1 до 50 записей.\n\nВыходные данные:\nПервая строка — название разделителя: «запятая», «точка с запятой», «табуляция» или «черта».\nЗатем каждая запись без заголовка: её значения через « / » (пробел, косая черта, пробел).",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\nNAMES = {\",\": \"запятая\", \";\": \"точка с запятой\", \"\\t\": \"табуляция\", \"|\": \"черта\"}\n\nheader = sys.stdin.readline()\ndelimiter = max(NAMES, key=header.count)\nprint(NAMES[delimiter])\nfor row in csv.reader(sys.stdin, delimiter=delimiter):\n    print(\" / \".join(row))",
    "method": "Читаем заголовок отдельно методом readline и считаем в нём каждого кандидата. max с ключом header.count возвращает символ, который встретился чаще. Остаток потока продолжает читать csv.reader. По строкам с данными считать хуже: там запятые часто стоят внутри чисел.",
    "tests": [
     {
      "input": "name;price\nЧай;12,50\nМёд;\"7;0\"",
      "expected": "точка с запятой\nЧай / 12,50\nМёд / 7;0"
     },
     {
      "input": "a,b,c\n1,,3",
      "expected": "запятая\n1 /  / 3"
     },
     {
      "input": "id|note, comment|x\n5|да, нет|0",
      "expected": "черта\n5 / да, нет / 0"
     }
    ]
   },
   {
    "q": "Приведите заголовок таблицы в порядок. Для каждого имени: уберите пробелы по краям, переведите в нижний регистр, каждую группу пробелов внутри замените одним «_». Пустое имя замените на «column_N», где N — номер столбца с единицы. Если имя уже встречалось левее, добавьте к нему «_2», «_3» и так далее.\n\nВходные данные:\nОдна строка — заголовок CSV с разделителем-запятой (от 1 до 20 столбцов). Исходные имена не заканчиваются на «_» и число.\n\nВыходные данные:\nГотовые имена, каждое на отдельной строке.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\n\nseen = {}\nfor number, name in enumerate(next(csv.reader([input()])), 1):\n    name = \"_\".join(name.lower().split()) or f\"column_{number}\"\n    seen[name] = seen.get(name, 0) + 1\n    print(name if seen[name] == 1 else f\"{name}_{seen[name]}\")",
    "method": "split без аргументов убирает пробелы по краям и делит по любым группам пробелов, а join соединяет части. Словарь seen считает повторы. Без этой обработки DictReader потерял бы один из одинаковых столбцов.",
    "tests": [
     {
      "input": " Имя ,Дата  заказа,ЦЕНА",
      "expected": "имя\nдата_заказа\nцена"
     },
     {
      "input": "id,Цена,,цена, ЦЕНА",
      "expected": "id\nцена\ncolumn_3\nцена_2\nцена_3"
     },
     {
      "input": "\"Город, страна\",Name",
      "expected": "город,_страна\nname"
     }
    ]
   },
   {
    "q": "В заметках внутри кавычек бывают переводы строк, поэтому строк в файле больше, чем записей. Посчитайте и то и другое.\n\nВходные данные:\nНесколько строк (от 2 до 500) в формате CSV с разделителем-запятой. Первая строка — заголовок id,note. Пустых записей нет.\n\nВыходные данные:\nПервая строка: «Записей: k» (без заголовка).\nВторая строка: «Строк файла: m» (вместе с заголовком).\nТретья строка: «Самая длинная: id X, строк n» — запись, у которой в note больше всего строк текста. Если таких несколько, берётся первая.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\nreader = csv.DictReader(sys.stdin)\nrows = list(reader)\nlongest = max(rows, key=lambda row: row[\"note\"].count(\"\\n\"))\nprint(\"Записей:\", len(rows))\nprint(\"Строк файла:\", reader.line_num)\nprint(f\"Самая длинная: id {longest['id']}, строк {longest['note'].count(chr(10)) + 1}\")",
    "method": "Модуль csv сам склеивает значение, которое продолжается на следующей строке. line_num показывает число прочитанных строк файла, а не записей. chr(10) — это символ перевода строки; количество строк текста на один больше, чем количество переводов.",
    "tests": [
     {
      "input": "id,note\n1,коротко\n2,\"первая\nвторая\"",
      "expected": "Записей: 2\nСтрок файла: 4\nСамая длинная: id 2, строк 2"
     },
     {
      "input": "id,note\n5,a\n6,b",
      "expected": "Записей: 2\nСтрок файла: 3\nСамая длинная: id 5, строк 1"
     },
     {
      "input": "id,note\n1,\"a\n\nb\"\n2,\"c\nd\"",
      "expected": "Записей: 2\nСтрок файла: 6\nСамая длинная: id 1, строк 3"
     }
    ]
   },
   {
    "q": "Найдите в таблице сломанные записи: те, в которых значений не столько, сколько столбцов в заголовке. Полностью пустые строки пропускайте.\n\nВходные данные:\nНесколько строк (от 1 до 500) в формате CSV с разделителем-запятой. Первая строка — заголовок.\n\nВыходные данные:\nДля каждой сломанной записи строка «строка n: значений k вместо m», где n — номер строки файла, на которой запись закончилась (с единицы). В конце всегда строка «Исправных: c» — количество правильных записей без заголовка.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\nreader = csv.reader(sys.stdin)\nwidth = len(next(reader))\ngood = 0\nfor row in reader:\n    if not row:\n        continue\n    if len(row) == width:\n        good += 1\n    else:\n        print(f\"строка {reader.line_num}: значений {len(row)} вместо {width}\")\nprint(\"Исправных:\", good)",
    "method": "Здесь удобнее csv.reader: длина списка сразу показывает число значений. DictReader скрыл бы проблему, подставив None. Номер берём из line_num, потому что запись может занимать несколько строк и счётчик записей не совпал бы с номером в редакторе.",
    "tests": [
     {
      "input": "id,name\n1,Анна\n2\n3,Олег,лишнее",
      "expected": "строка 3: значений 1 вместо 2\nстрока 4: значений 3 вместо 2\nИсправных: 1"
     },
     {
      "input": "a,b,c\n1,2,3\n\n4,\"5,6\",7",
      "expected": "Исправных: 2"
     },
     {
      "input": "a,b\n\"x\ny\",1\nz",
      "expected": "строка 4: значений 1 вместо 2\nИсправных: 1"
     }
    ]
   },
   {
    "q": "Прочитайте CSV-файл с неизвестной кодировкой. Сначала попробуйте utf-8-sig, при ошибке — cp1251. Затем выведите значения первого столбца.\n\nВходные данные:\nОдна строка — все байты файла в шестнадцатеричном виде через пробел. В файле таблица с разделителем «;», первая строка — заголовок, строки заканчиваются байтами 0d 0a.\n\nВыходные данные:\nПервая строка — кодировка: «utf-8-sig» или «cp1251».\nВторая строка — имя первого столбца и его длина в символах через пробел.\nДальше — значения первого столбца, каждое на отдельной строке.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport io\n\ndata = bytes.fromhex(input())\nfor encoding in (\"utf-8-sig\", \"cp1251\"):\n    try:\n        text = data.decode(encoding)\n        break\n    except UnicodeDecodeError:\n        continue\n\nreader = csv.reader(io.StringIO(text, newline=\"\"), delimiter=\";\")\nname = next(reader)[0]\nprint(encoding)\nprint(name, len(name))\nfor row in reader:\n    print(row[0])",
    "method": "utf-8-sig подходит для файлов и с BOM, и без него. Длина имени помогает убедиться, что невидимая метка исчезла. io.StringIO превращает текст в подобие открытого файла, newline=\"\" сохраняет переводы строк такими, какие они есть.",
    "tests": [
     {
      "input": "ef bb bf 69 64 3b 6e 0d 0a 37 3b 61 0d 0a",
      "expected": "utf-8-sig\nid 2\n7"
     },
     {
      "input": "e8 ec ff 3b 78 0d 0a c0 ed ed e0 3b 31 0d 0a ce eb e5 e3 3b 32 0d 0a",
      "expected": "cp1251\nимя 3\nАнна\nОлег"
     },
     {
      "input": "d0 b3 d0 be d0 b4 3b 6e 0d 0a 32 30 32 36 3b 31 0d 0a",
      "expected": "utf-8-sig\nгод 3\n2026"
     }
    ]
   },
   {
    "q": "Обработайте выгрузку продаж. Перед таблицей программа учёта добавила несколько строк с описанием отчёта, их нужно пропустить. Таблица начинается со строки заголовка, первое имя в которой — «Категория».\n\nВходные данные:\nНесколько строк: от 0 до 10 строк описания, затем заголовок Категория;Товар;Сумма, затем от 1 до 200 записей. Разделитель — точка с запятой. Сумма — целое число или пусто, если продаж не было. Последней может быть строка, в которой первое значение — «Итого», её учитывать не нужно.\n\nВыходные данные:\nДля каждой категории строка «категория: сумма (товаров: k)», где k — число записей этой категории, включая записи с пустой суммой. Порядок — по убыванию суммы, при равенстве — по алфавиту категорий.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\nreader = csv.reader(sys.stdin, delimiter=\";\")\nfor header in reader:\n    if header and header[0] == \"Категория\":\n        break\n\ntotals = {}\ncounts = {}\nfor row in reader:\n    if not row or row[0] == \"Итого\":\n        continue\n    record = dict(zip(header, row))\n    category = record[\"Категория\"]\n    totals[category] = totals.get(category, 0) + int(record[\"Сумма\"] or 0)\n    counts[category] = counts.get(category, 0) + 1\n\nfor category in sorted(totals, key=lambda c: (-totals[c], c)):\n    print(f\"{category}: {totals[category]} (товаров: {counts[category]})\")",
    "method": "Один и тот же reader проходим двумя циклами: первый останавливается на заголовке, второй продолжает со следующей строки. Словарь записи собираем сами через zip. Выражение record[\"Сумма\"] or 0 заменяет пустое значение нулём, иначе int(\"\") вызвал бы ошибку.",
    "tests": [
     {
      "input": "Отчёт о продажах\nПериод: май; июнь\n\nКатегория;Товар;Сумма\nЧай;Ассам;300\nМёд;Липовый;750\nЧай;Улун;500\nИтого;;1550",
      "expected": "Чай: 800 (товаров: 2)\nМёд: 750 (товаров: 1)"
     },
     {
      "input": "Категория;Товар;Сумма\nСыр;Гауда;\nХлеб;Ржаной;0",
      "expected": "Сыр: 0 (товаров: 1)\nХлеб: 0 (товаров: 1)"
     },
     {
      "input": "Склад \"Север\"\nКатегория;Товар;Сумма\nA;\"x;y\";5\nB;z;7",
      "expected": "B: 7 (товаров: 1)\nA: 5 (товаров: 1)"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему строку CSV нельзя надёжно разобрать через split(\",\")?",
    "o": [
     "Метод split не умеет работать с русскими буквами",
     "Запятая может стоять внутри значения в кавычках",
     "Метод split всегда возвращает числа",
     "В CSV запятые запрещены"
    ],
    "a": 1,
    "e": "split не знает о кавычках и разорвёт значение «Рим, центр» на две части."
   },
   {
    "q": "Как внутри значения в кавычках записывают саму кавычку?",
    "o": [
     "\\\"",
     "\"\"",
     "'",
     "&quot;"
    ],
    "a": 1,
    "e": "По правилам RFC 4180 кавычку удваивают."
   },
   {
    "q": "Какого типа значения выдаёт csv.reader()?",
    "o": [
     "Тип определяется по содержимому",
     "Все значения — строки",
     "Числа — int, остальное — str",
     "Все значения — bytes"
    ],
    "a": 1,
    "e": "CSV не хранит типы, поэтому числа и даты преобразуют вручную."
   },
   {
    "q": "Откуда csv.DictReader берёт ключи словаря по умолчанию?",
    "o": [
     "Из первой строки файла",
     "Из имени файла",
     "Из параметра delimiter",
     "Ключи — номера столбцов"
    ],
    "a": 0,
    "e": "Первая строка считается заголовком. Другие имена можно передать в fieldnames."
   },
   {
    "q": "Что сделает DictReader, если в записи не хватает значений?",
    "o": [
     "Вызовет исключение csv.Error",
     "Пропустит эту запись целиком",
     "Возьмёт значения из предыдущей записи",
     "Поставит None для недостающих ключей"
    ],
    "a": 3,
    "e": "Ошибки не будет, поэтому неполные записи нужно проверять самому."
   },
   {
    "q": "Какой разделитель обычно использует русский Excel?",
    "o": [
     "Точку с запятой",
     "Запятую",
     "Двоеточие",
     "Пробел"
    ],
    "a": 0,
    "e": "Запятая в русских числах отделяет дробную часть, поэтому столбцы разделяют точкой с запятой."
   },
   {
    "q": "Зачем файл CSV открывают с newline=\"\"?",
    "o": [
     "Чтобы удалить пустые строки таблицы",
     "Чтобы файл читался быстрее",
     "Чтобы переводы строк обрабатывал сам модуль csv",
     "Чтобы убрать BOM в начале файла"
    ],
    "a": 2,
    "e": "Переводы строк внутри кавычек — часть данных, и Python не должен их менять."
   },
   {
    "q": "row[\"id\"] вызывает KeyError, хотя столбец id в файле есть. Самая вероятная причина?",
    "o": [
     "В файле слишком много строк",
     "К имени столбца прилип BOM",
     "Столбец id нельзя читать первым",
     "Значения id записаны числами"
    ],
    "a": 1,
    "e": "Имя столбца стало '\\ufeffid'. Помогает кодировка utf-8-sig."
   },
   {
    "q": "Прочитали файл и получили строки вида ['a;b;c']. Что исправить?",
    "o": [
     "Указать encoding=\"cp1251\"",
     "Указать newline=\"\"",
     "Указать delimiter=\";\"",
     "Указать strict=True"
    ],
    "a": 2,
    "e": "Разделитель не совпал, и вся строка стала одним значением."
   },
   {
    "q": "Что показывает reader.line_num?",
    "o": [
     "Число прочитанных строк файла",
     "Количество столбцов",
     "Номер текущего столбца",
     "Число записей без заголовка"
    ],
    "a": 0,
    "e": "Одна запись может занимать несколько строк файла, поэтому line_num не всегда равен номеру записи."
   }
  ]
 },
 {
  "id": "fm-3-2",
  "body": "## От чтения к производству\nЧитать чужие таблицы вы умеете. Теперь научимся создавать свои так, чтобы они открывались у всех: у коллеги в Excel, в базе данных, в чужой программе. Затем разберём, как проверять таблицу до загрузки, как обработать файл, который не помещается в память, и почему обычная ячейка может быть опасной.\n\n## csv.writer(): запись списков\nСобирать строку через `\",\".join(row)` нельзя по той же причине, по которой нельзя читать через `split`: запятая или кавычка внутри значения сломает таблицу. Функция `csv.writer()` берёт открытый файл и возвращает объект, который сам расставит кавычки:\n```python\nimport csv\n\nwith open(\"tea.csv\", \"w\", encoding=\"utf-8\", newline=\"\") as f:\n    writer = csv.writer(f)\n    writer.writerow([\"id\", \"title\", \"note\"])\n    writer.writerows([\n        [1, \"Чай, чёрный\", 'Сорт \"Ассам\"'],\n        [2, \"Мёд\", None],\n    ])\n\nwith open(\"tea.csv\", encoding=\"utf-8\") as f:\n    print(f.read())\n# id,title,note\n# 1,\"Чай, чёрный\",\"Сорт \"\"Ассам\"\"\"\n# 2,Мёд,\n```\n- `writerow()` пишет одну запись, `writerows()` — сразу много;\n- числа превращаются в текст сами;\n- `None` становится пустым значением, и отличить его потом от пустой строки нельзя.\n\n### Частая ошибка: строка вместо списка\n`writerow` ждёт набор значений. Строка — это тоже набор, только из букв:\n```python\nimport csv\nimport sys\n\nwriter = csv.writer(sys.stdout, lineterminator=\"\\n\")\nwriter.writerow(\"чай\")      # ч,а,й\nwriter.writerow([\"чай\"])    # чай\n```\n\n### Перевод строки и newline=\"\"\nПо умолчанию `writer` заканчивает записи символами `\\r\\n`, как требует RFC 4180. Если открыть файл без `newline=\"\"`, Windows превратит `\\n` в `\\r\\n` ещё раз, получится `\\r\\r\\n`, и в Excel между записями появятся пустые строки. Поэтому `newline=\"\"` при записи обязателен.\n\nДругой конец записи задаёт параметр `lineterminator=\"\\n\"`. Мы будем использовать его при печати на экран.\n\n## csv.DictWriter(): запись словарей\nЕсли данные хранятся в словарях, удобнее `csv.DictWriter()`. Ему нужен список столбцов `fieldnames`, он же определяет порядок. Заголовок сам не пишется, его добавляет `writeheader()`:\n```python\nimport csv\nimport sys\n\nrows = [{\"name\": \"Анна\", \"age\": 30}, {\"age\": 25, \"name\": \"Олег\"}]\nwriter = csv.DictWriter(sys.stdout, fieldnames=[\"name\", \"age\"], lineterminator=\"\\n\")\nwriter.writeheader()\nwriter.writerows(rows)\n# name,age\n# Анна,30\n# Олег,25\n```\nЧто делать с неполными и лишними ключами:\n- нет ключа — запишется значение параметра `restval`, по умолчанию пустая строка;\n- есть лишний ключ — `ValueError`. Параметр `extrasaction=\"ignore\"` молча пропустит его.\n\n```python\nimport csv\nimport sys\n\nwriter = csv.DictWriter(sys.stdout, [\"id\", \"city\"], restval=\"?\",\n                        extrasaction=\"ignore\", lineterminator=\"\\n\")\nwriter.writerow({\"id\": 1, \"password\": \"qwerty\"})    # 1,?\n```\nСтрогое поведение по умолчанию полезно: опечатка в имени ключа не останется незамеченной. А с `\"ignore\"` список `fieldnames` работает как белый список: наружу уйдут только разрешённые столбцы.\n\n## Когда ставить кавычки\nПараметр `quoting` управляет расстановкой кавычек:\n```python\nimport csv\nimport sys\n\nrow = [5, \"чай\", \"a,b\"]\nfor mode in (csv.QUOTE_MINIMAL, csv.QUOTE_ALL, csv.QUOTE_NONNUMERIC):\n    csv.writer(sys.stdout, quoting=mode, lineterminator=\"\\n\").writerow(row)\n# 5,чай,\"a,b\"\n# \"5\",\"чай\",\"a,b\"\n# 5,\"чай\",\"a,b\"\n```\n- `QUOTE_MINIMAL` — только где без них нельзя. Это значение по умолчанию;\n- `QUOTE_ALL` — вокруг каждого значения;\n- `QUOTE_NONNUMERIC` — вокруг всего, кроме чисел;\n- `QUOTE_NONE` — никогда. Тогда для разделителя внутри значения нужен `escapechar`, иначе возникнет `csv.Error`.\n\n## Диалекты\nРазделитель, кавычки и конец строки вместе называют **диалектом**. Чтобы не повторять их в каждом вызове, диалекту дают имя. Готовых три: `excel` (по умолчанию), `excel-tab` (табуляция) и `unix` (все значения в кавычках, конец записи `\\n`). Свой регистрируют так:\n```python\nimport csv\nimport io\n\ncsv.register_dialect(\"ru-excel\", delimiter=\";\", lineterminator=\"\\n\")\nout = io.StringIO()\ncsv.writer(out, dialect=\"ru-excel\").writerow([\"Чай\", \"12,50\", \"a;b\"])\nprint(out.getvalue())    # Чай;12,50;\"a;b\"\nprint(next(csv.reader(['Чай;\"a;b\"'], dialect=\"ru-excel\")))    # ['Чай', 'a;b']\n```\nЗапятая в цене теперь обычный символ, а точка с запятой потребовала кавычек. Список всех имён возвращает `csv.list_dialects()`.\n\n## Проверка CSV\nДанные из чужого файла проверяют **до** загрузки. Проверки идут от общего к частному:\n- **структура**: нужные столбцы есть, в каждой записи верное число значений;\n- **типы**: число действительно число, дата — дата;\n- **смысл**: цена не отрицательная, статус из известного списка;\n- **связи между записями**: номера не повторяются.\n\nУдобно описать столбцы таблицей функций, где каждая функция превращает текст в значение или вызывает `ValueError`:\n```python\nimport csv\nimport io\nfrom datetime import date\n\ndef positive_int(text):\n    value = int(text)\n    if value <= 0:\n        raise ValueError(\"нужно число больше нуля\")\n    return value\n\nCOLUMNS = {\"id\": positive_int, \"day\": date.fromisoformat}\n\ndef check(file):\n    reader = csv.DictReader(file)\n    missing = [name for name in COLUMNS if name not in (reader.fieldnames or [])]\n    if missing:\n        raise ValueError(f\"нет столбцов: {missing}\")\n    good, errors = [], []\n    for row in reader:\n        record = {}\n        for name, convert in COLUMNS.items():\n            try:\n                record[name] = convert(row[name])\n            except (ValueError, TypeError):\n                errors.append(f\"строка {reader.line_num}, {name}: {row[name]!r}\")\n        if len(record) == len(COLUMNS):\n            good.append(record)\n    return good, errors\n\ntext = \"id,day\\n1,2026-05-01\\n-5,2026-05-02\\n3,вчера\\n\"\ngood, errors = check(io.StringIO(text))\nprint(len(good))    # 1\nprint(errors)       # [\"строка 3, id: '-5'\", \"строка 4, day: 'вчера'\"]\n```\n`TypeError` ловим для неполных записей: там вместо текста будет `None`. Функция собирает все ошибки сразу, с номером строки и столбцом. С таким отчётом человек исправит файл за один подход.\n\nЧто делать с плохими записями, решают заранее. Либо «всё или ничего» — файл с ошибкой не загружается совсем. Либо хорошие записи загружаются, а плохие складываются в отдельный файл. Молча пропускать их нельзя.\n\n## Обработка больших CSV\n`csv.reader` и `DictReader` — потоковые: в памяти находится одна запись. Главное — не превращать их в список. Чтение и запись можно вести одновременно, и тогда размер файла не важен:\n```python\nimport csv\n\nwith open(\"big.csv\", \"w\", encoding=\"utf-8\", newline=\"\") as f:\n    writer = csv.writer(f)\n    writer.writerow([\"id\", \"sum\"])\n    writer.writerows([i, i % 100] for i in range(10000))\n\nwith (open(\"big.csv\", encoding=\"utf-8\", newline=\"\") as source,\n      open(\"small.csv\", \"w\", encoding=\"utf-8\", newline=\"\") as target):\n    reader = csv.DictReader(source)\n    writer = csv.DictWriter(target, reader.fieldnames)\n    writer.writeheader()\n    count = 0\n    for row in reader:\n        if int(row[\"sum\"]) >= 98:\n            writer.writerow(row)\n            count += 1\nprint(count)    # 200\n```\n`writerows()` тоже принимает генератор, поэтому и создание большого файла не требует памяти.\n\nНесколько советов для больших файлов:\n- суммы, количество, максимум и группировка по небольшому числу категорий считаются за один проход;\n- сортировка требует всех данных сразу. Для огромных файлов загрузите таблицу в SQLite или разрежьте её на части;\n- `csv.reader` быстрее, чем `DictReader`: не создаётся словарь для каждой записи;\n- значение длиннее 131072 символов вызовет `csv.Error`. Предел меняет `csv.field_size_limit()`. Но сначала проверьте, не потеряна ли в файле закрывающая кавычка.\n\n## CSV и Excel\nExcel открывает CSV двойным щелчком, но у него свои привычки:\n- **кодировка**: без BOM Excel может принять UTF-8 за местную кодировку и показать кракозябры. Пишите с `encoding=\"utf-8-sig\"`;\n- **разделитель** зависит от настроек системы: в русской это `;`. Можно добавить первой строкой `sep=;`, Excel её поймёт. Но другие программы примут её за данные;\n- **ведущие нули** исчезают: `00100` станет числом 100;\n- **длинные номера** теряют точность: Excel хранит только 15 значащих цифр, поэтому у номера карты из 16 цифр последняя превратится в ноль;\n- **похожее на дату** становится датой: артикул `1-2` превращается в «1 февраля» или «2 января».\n\nВ самом файле данные при этом целы, портит их показ и, главное, повторное сохранение. Если таблица предназначена для людей, надёжнее готовить настоящий файл `.xlsx`, например библиотекой `openpyxl`: в нём у ячеек есть типы. CSV оставьте для обмена между программами.\n```python\nimport csv\n\nwith open(\"report.csv\", \"w\", encoding=\"utf-8-sig\", newline=\"\") as f:\n    writer = csv.writer(f, delimiter=\";\")\n    writer.writerow([\"Товар\", \"Цена\"])\n    writer.writerow([\"Чай\", f\"{12.5:.2f}\".replace(\".\", \",\")])\n\nwith open(\"report.csv\", \"rb\") as f:\n    print(f.read()[:3])    # b'\\xef\\xbb\\xbf'\n```\n\n## CSV-инъекция\nТабличные программы считают ячейку, которая начинается со знака `=`, **формулой**. Причём кавычки CSV от этого не спасают: они исчезают при разборе. Представьте: на вашем сайте есть поле «Имя», а раз в неделю бухгалтер скачивает список пользователей в CSV. Посетитель вписал в имя формулу — и она окажется на компьютере бухгалтера. Формула может подменить видимое значение или отправить содержимое соседних ячеек на чужой адрес. Это и есть **CSV-инъекция** (formula injection).\n\nОпасны значения, которые начинаются с `=`, `+`, `-`, `@`, а также с табуляции или возврата каретки. Обычная защита — поставить перед таким значением апостроф, тогда программа покажет его как текст:\n```python\nDANGEROUS = (\"=\", \"+\", \"-\", \"@\", \"\\t\", \"\\r\")\n\ndef safe_cell(value):\n    if isinstance(value, str) and value.startswith(DANGEROUS):\n        return \"'\" + value\n    return value\n\nprint(safe_cell(\"=1+1\"))     # '=1+1\nprint(safe_cell(\"Анна\"))     # Анна\nprint(safe_cell(-5))         # -5\n```\nНастоящее число `-5` мы не трогаем: проверяем только строки. Поэтому числа преобразуйте в `int` или `Decimal` раньше, чем вызывать защиту.\n\nУ способа есть цена: данные меняются. Телефон `+7 999` получит апостроф, и другая программа прочитает его вместе с ним. Поэтому защиту включают в выгрузках **для людей**, а в обмене между программами оставляют данные как есть. Полной гарантии апостроф не даёт, ведь программы ведут себя по-разному. Для важных отчётов лучше `.xlsx`, где ячейке явно задан текстовый тип.\n\n> Правило шире CSV: данные от пользователя безопасны, только пока их не начали исполнять. Место защиты — там, где данные выходят в другую систему.\n\n## Типичные ошибки\n- Забыли `newline=\"\"` и получили пустые строки между записями в Excel.\n- Передали в `writerow` строку вместо списка.\n- Забыли `writeheader()`, и первая запись стала заголовком.\n- Дописывают в файл режимом `\"a\"` и каждый раз снова пишут заголовок.\n- Проверяют данные уже после загрузки половины файла в базу.\n\n## Итоги\n- `csv.writer` пишет списки, `csv.DictWriter` — словари; кавычки они ставят сами.\n- `fieldnames` задаёт порядок столбцов, `extrasaction=\"ignore\"` отбрасывает лишнее.\n- Диалект — набор настроек под одним именем.\n- Проверка: структура, типы, смысл, повторы; ошибки собирают с номерами строк.\n- Большие файлы читают и пишут одновременно, по одной записи.\n- Для Excel: `utf-8-sig`, точка с запятой, защита от формул в начале ячейки.",
  "tasks": [
   {
    "q": "Создайте одну запись CSV из готовых значений.\n\nВходные данные:\nПервая строка — количество значений n (целое число от 1 до 20).\nСледующие n строк — значения (от 1 до 100 символов, могут содержать запятые и кавычки).\n\nВыходные данные:\nОдна строка — запись CSV с разделителем-запятой. Кавычки стоят только там, где они необходимы.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\nvalues = [input() for _ in range(int(input()))]\ncsv.writer(sys.stdout, lineterminator=\"\\n\").writerow(values)",
    "method": "Список целиком передаём в writerow, а правила кавычек знает модуль csv. sys.stdout подходит вместо файла, потому что у него есть метод write.",
    "tests": [
     {
      "input": "3\n1\nЧай, чёрный\n300",
      "expected": "1,\"Чай, чёрный\",300"
     },
     {
      "input": "2\nСорт \"Ассам\"\nок",
      "expected": "\"Сорт \"\"Ассам\"\"\",ок"
     },
     {
      "input": "1\nпросто текст",
      "expected": "просто текст"
     }
    ]
   },
   {
    "q": "Подготовьте таблицу для другого отдела: оставьте только нужные столбцы в нужном порядке.\n\nВходные данные:\nПервая строка — имена нужных столбцов через запятую (от 1 до 10, все они есть в таблице).\nОстальные строки — таблица CSV с разделителем-запятой: заголовок и от 0 до 100 записей.\n\nВыходные данные:\nТаблица CSV с разделителем-запятой: заголовок из нужных столбцов и все записи. Кавычки только там, где они необходимы.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\ncolumns = input().split(\",\")\nreader = csv.DictReader(sys.stdin)\nwriter = csv.DictWriter(sys.stdout, columns, extrasaction=\"ignore\", lineterminator=\"\\n\")\nwriter.writeheader()\nwriter.writerows(reader)",
    "method": "fieldnames задаёт и порядок, и белый список столбцов, а extrasaction=\"ignore\" отбрасывает остальные. reader можно передать прямо в writerows: записи пройдут по одной, без списка в памяти.",
    "tests": [
     {
      "input": "phone,name\nid,name,phone,password\n1,Анна,111,qwerty\n2,\"Ли, Олег\",222,abc",
      "expected": "phone,name\n111,Анна\n222,\"Ли, Олег\""
     },
     {
      "input": "b\na,b,c",
      "expected": "b"
     },
     {
      "input": "c,a,b\na,b,c\n1,,\"x \"\"y\"\"\"",
      "expected": "c,a,b\n\"x \"\"y\"\"\",1,"
     }
    ]
   },
   {
    "q": "Превратите записи JSON Lines в таблицу CSV.\n\nВходные данные:\nПервая строка — имена столбцов через запятую (от 1 до 10).\nДальше от 1 до 100 строк — плоские JSON-объекты. В них может не хватать ключей и могут быть лишние. Значения — строки, целые числа, true, false или null.\n\nВыходные данные:\nТаблица CSV с разделителем «;» и заголовком. Лишние ключи отбрасываются, вместо недостающих ключей и null остаётся пустое значение. true записывается как «да», false — как «нет».",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport json\nimport sys\n\nWORDS = {True: \"да\", False: \"нет\"}\n\ncolumns = input().split(\",\")\nwriter = csv.DictWriter(sys.stdout, columns, delimiter=\";\",\n                        extrasaction=\"ignore\", lineterminator=\"\\n\")\nwriter.writeheader()\nfor line in sys.stdin:\n    record = json.loads(line)\n    for key, value in record.items():\n        if isinstance(value, bool):\n            record[key] = WORDS[value]\n    writer.writerow(record)",
    "method": "Недостающие ключи и None модуль csv сам превращает в пустые значения. Логические значения без обработки записались бы как True и False. Проверка isinstance нужна, потому что 1 == True: поиск числа 1 в словаре WORDS дал бы «да».",
    "tests": [
     {
      "input": "id,name,vip\n{\"id\": 1, \"name\": \"Анна\", \"vip\": true}\n{\"name\": \"Олег\", \"id\": 2, \"extra\": 5}",
      "expected": "id;name;vip\n1;Анна;да\n2;Олег;"
     },
     {
      "input": "a,b\n{\"a\": null, \"b\": false}\n{\"a\": \"x;y\", \"b\": 1}",
      "expected": "a;b\n;нет\n\"x;y\";1"
     },
     {
      "input": "n\n{\"n\": 0}\n{\"n\": \"текст, да\"}",
      "expected": "n\n0\nтекст, да"
     }
    ]
   },
   {
    "q": "Запишите таблицу в указанном диалекте. Диалекты: «excel-ru» — разделитель «;», кавычки по необходимости; «tsv» — разделитель табуляция, кавычки по необходимости; «strict» — разделитель «,», все значения в кавычках.\n\nВходные данные:\nПервая строка — имя диалекта.\nОстальные строки (от 1 до 100) — таблица CSV с разделителем-запятой.\n\nВыходные данные:\nТа же таблица в указанном диалекте. Каждая запись заканчивается обычным переводом строки.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\ncsv.register_dialect(\"excel-ru\", delimiter=\";\", lineterminator=\"\\n\")\ncsv.register_dialect(\"tsv\", delimiter=\"\\t\", lineterminator=\"\\n\")\ncsv.register_dialect(\"strict\", quoting=csv.QUOTE_ALL, lineterminator=\"\\n\")\n\nname = input()\ncsv.writer(sys.stdout, dialect=name).writerows(csv.reader(sys.stdin))",
    "method": "Регистрируем три набора настроек под именами, и выбор диалекта не требует ни одного if. Замена запятых на точки с запятой через replace испортила бы значения: в первом примере запятая внутри цены должна остаться.",
    "tests": [
     {
      "input": "excel-ru\nтовар,цена\nЧай,\"12,50\"\na;b,1",
      "expected": "товар;цена\nЧай;12,50\n\"a;b\";1"
     },
     {
      "input": "strict\nid,note\n1,\n2,\"он \"\"да\"\"\"",
      "expected": "\"id\",\"note\"\n\"1\",\"\"\n\"2\",\"он \"\"да\"\"\""
     },
     {
      "input": "tsv\na,b\n\"1,5\",x y",
      "expected": "a\tb\n1,5\tx y"
     }
    ]
   },
   {
    "q": "Защитите выгрузку от CSV-инъекции. Если значение начинается с «=», «+», «-» или «@», перед ним ставится апостроф. Исключение: значение, которое целиком является целым или десятичным числом с точкой (например, «-5» или «+3.14»), не меняется.\n\nВходные данные:\nНесколько строк (от 1 до 100) — таблица CSV с разделителем-запятой, без пустых записей.\n\nВыходные данные:\nТа же таблица с защитой, кавычки только там, где они необходимы. Последняя строка: «Исправлено: k», где k — количество изменённых значений.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport re\nimport sys\n\nNUMBER = re.compile(r\"[+-]?\\d+(\\.\\d+)?\")\nfixed = 0\n\n\ndef safe(value):\n    global fixed\n    if value.startswith((\"=\", \"+\", \"-\", \"@\")) and not NUMBER.fullmatch(value):\n        fixed += 1\n        return \"'\" + value\n    return value\n\n\nwriter = csv.writer(sys.stdout, lineterminator=\"\\n\")\nfor row in csv.reader(sys.stdin):\n    writer.writerow([safe(value) for value in row])\nprint(\"Исправлено:\", fixed)",
    "method": "Проверяем значение после разбора CSV, а не исходный текст: кавычки формулу не останавливают. startswith принимает кортеж вариантов. fullmatch требует, чтобы числом была вся строка, иначе «-5+A1» прошло бы как число.",
    "tests": [
     {
      "input": "name,sum\n=1+1,-5\nАнна,100",
      "expected": "name,sum\n'=1+1,-5\nАнна,100\nИсправлено: 1"
     },
     {
      "input": "\"=SUM(A1,B1)\",+3.14\n-5+A1,@cmd",
      "expected": "\"'=SUM(A1,B1)\",+3.14\n'-5+A1,'@cmd\nИсправлено: 3"
     },
     {
      "input": "a,b\n1-2,x=y",
      "expected": "a,b\n1-2,x=y\nИсправлено: 0"
     }
    ]
   },
   {
    "q": "Проверьте таблицу товаров перед загрузкой. Правила: id — целое число больше нуля; name — не пустое; price — целое число от 0; id не должен повторяться среди записей (сравнивается только правильный id).\n\nВходные данные:\nНесколько строк — таблица CSV с разделителем-запятой. Заголовок id,name,price, дальше от 1 до 200 записей, в каждой ровно три значения и нет переводов строк внутри.\n\nВыходные данные:\nДля каждой ошибки строка «строка n, столбец: причина», где n — номер строки файла с единицы. Причины: для id — «неверный номер» или «повтор»; для name — «пусто»; для price — «неверная цена». Порядок: по строкам, внутри строки id, name, price. В конце — «Верных записей: k».",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\n\ndef to_int(text, minimum):\n    try:\n        value = int(text)\n    except ValueError:\n        return None\n    return value if value >= minimum else None\n\n\nseen = set()\ngood = 0\nreader = csv.DictReader(sys.stdin)\nfor row in reader:\n    errors = []\n    number = to_int(row[\"id\"], 1)\n    if number is None:\n        errors.append(\"id: неверный номер\")\n    elif number in seen:\n        errors.append(\"id: повтор\")\n    else:\n        seen.add(number)\n    if not row[\"name\"].strip():\n        errors.append(\"name: пусто\")\n    if to_int(row[\"price\"], 0) is None:\n        errors.append(\"price: неверная цена\")\n    for error in errors:\n        print(f\"строка {reader.line_num}, {error}\")\n    good += not errors\nprint(\"Верных записей:\", good)",
    "method": "Проверяем все столбцы записи и собираем ошибки в список, а не останавливаемся на первой. Сравниваем с None явно: цена 0 правильная, но сама по себе считается ложью. Выражение good += not errors прибавляет True, то есть единицу, когда список пуст.",
    "tests": [
     {
      "input": "id,name,price\n1,Чай,300\n1,,750\nx,Сыр,-5",
      "expected": "строка 3, id: повтор\nстрока 3, name: пусто\nстрока 4, id: неверный номер\nстрока 4, price: неверная цена\nВерных записей: 1"
     },
     {
      "input": "id,name,price\n5,Мел,0\n7,\"Клей, 50 г\",12",
      "expected": "Верных записей: 2"
     },
     {
      "input": "id,name,price\n0,Лак,1.5\n2, ,7",
      "expected": "строка 2, id: неверный номер\nстрока 2, price: неверная цена\nстрока 3, name: пусто\nВерных записей: 0"
     }
    ]
   },
   {
    "q": "Разрежьте большую таблицу на части. В каждой части должен быть заголовок и не больше k записей. Записи читайте потоком: таблица может не поместиться в память.\n\nВходные данные:\nПервая строка — целое число k (от 1 до 1000).\nОстальные строки — таблица CSV с разделителем-запятой: заголовок и от 0 до 10000 записей.\n\nВыходные данные:\nДля каждой части: строка «# часть p» (p с единицы), затем заголовок и записи части в формате CSV. Если записей нет, выведите «Нет данных».",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\nsize = int(input())\nreader = csv.reader(sys.stdin)\nwriter = csv.writer(sys.stdout, lineterminator=\"\\n\")\nheader = next(reader)\ncount = 0\nfor row in reader:\n    if count % size == 0:\n        print(\"# часть\", count // size + 1)\n        writer.writerow(header)\n    writer.writerow(row)\n    count += 1\nif count == 0:\n    print(\"Нет данных\")",
    "method": "Новая часть начинается, когда номер записи делится на размер без остатка. В памяти хранятся только заголовок и текущая запись. Делить файл просто по строкам нельзя: запись с переводом строки в кавычках разорвалась бы. Такой случай есть в третьем примере.",
    "tests": [
     {
      "input": "2\nid,name\n1,a\n2,b\n3,c",
      "expected": "# часть 1\nid,name\n1,a\n2,b\n# часть 2\nid,name\n3,c"
     },
     {
      "input": "5\nid,name",
      "expected": "Нет данных"
     },
     {
      "input": "1\nid,note\n1,\"x\ny\"\n2,\"p,q\"",
      "expected": "# часть 1\nid,note\n1,\"x\ny\"\n# часть 2\nid,note\n2,\"p,q\""
     }
    ]
   },
   {
    "q": "Обработайте выгрузку платежей за один проход и подготовьте итоговую таблицу для Excel.\n\nВходные данные:\nНесколько строк — таблица CSV с разделителем-запятой. Заголовок day,shop,sum, дальше от 1 до 10000 записей: дата ГГГГ-ММ-ДД, название магазина, сумма в копейках (целое число от 0).\n\nВыходные данные:\nТаблица CSV с разделителем «;» и заголовком Магазин;Платежей;Сумма;Максимум. Одна запись на магазин, по алфавиту. Сумма и максимум — в рублях, ровно два знака после запятой, дробная часть отделена запятой (например: 12,50).",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\n\ndef rubles(kopecks):\n    return f\"{kopecks // 100},{kopecks % 100:02d}\"\n\n\nstats = {}\nfor row in csv.DictReader(sys.stdin):\n    amount = int(row[\"sum\"])\n    item = stats.setdefault(row[\"shop\"], [0, 0, 0])\n    item[0] += 1\n    item[1] += amount\n    item[2] = max(item[2], amount)\n\nwriter = csv.writer(sys.stdout, delimiter=\";\", lineterminator=\"\\n\")\nwriter.writerow([\"Магазин\", \"Платежей\", \"Сумма\", \"Максимум\"])\nfor shop, (count, total, biggest) in sorted(stats.items()):\n    writer.writerow([shop, count, rubles(total), rubles(biggest)])",
    "method": "Для каждого магазина храним три числа и обновляем их по ходу чтения, поэтому память зависит от числа магазинов, а не записей. Копейки — целые, погрешности нет. Формат 02d дополняет копейки нулём: 5 копеек — это «0,05».",
    "tests": [
     {
      "input": "day,shop,sum\n2026-05-01,Север,1250\n2026-05-01,Берег,100\n2026-05-02,Север,5",
      "expected": "Магазин;Платежей;Сумма;Максимум\nБерег;1;1,00;1,00\nСевер;2;12,55;12,50"
     },
     {
      "input": "day,shop,sum\n2026-01-01,\"Лес; дом\",0",
      "expected": "Магазин;Платежей;Сумма;Максимум\n\"Лес; дом\";1;0,00;0,00"
     },
     {
      "input": "day,shop,sum\n2026-01-01,A,100000\n2026-01-02,A,250099\n2026-01-03,A,1",
      "expected": "Магазин;Платежей;Сумма;Максимум\nA;3;3501,00;2500,99"
     }
    ]
   },
   {
    "q": "Превратите вложенные объекты JSON в плоскую таблицу CSV. Вложенные ключи соединяются точкой: {\"size\": {\"w\": 5}} даёт столбец size.w. Массив простых значений записывается в одну ячейку через «|».\n\nВходные данные:\nОдна строка — JSON-массив объектов (от 1 до 100). Наборы ключей у объектов могут отличаться. Значения — строки, целые числа, null, непустые объекты и массивы строк или целых чисел.\n\nВыходные данные:\nТаблица CSV с разделителем-запятой. Столбцы — все встретившиеся имена в порядке первого появления. Для отсутствующих значений и null — пусто.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport json\nimport sys\n\n\ndef flatten(node, prefix=\"\"):\n    result = {}\n    for key, value in node.items():\n        name = prefix + key\n        if isinstance(value, dict):\n            result.update(flatten(value, name + \".\"))\n        elif isinstance(value, list):\n            result[name] = \"|\".join(str(item) for item in value)\n        else:\n            result[name] = value\n    return result\n\n\nrows = [flatten(item) for item in json.loads(input())]\ncolumns = list(dict.fromkeys(name for row in rows for name in row))\nwriter = csv.DictWriter(sys.stdout, columns, lineterminator=\"\\n\")\nwriter.writeheader()\nwriter.writerows(rows)",
    "method": "Сначала выравниваем каждый объект, затем собираем общий список столбцов. dict.fromkeys убирает повторы и сохраняет порядок, в отличие от множества. Без общего списка DictWriter вызвал бы ValueError на объекте с новым ключом.",
    "tests": [
     {
      "input": "[{\"id\": 1, \"size\": {\"w\": 5, \"h\": 7}}, {\"id\": 2, \"tags\": [\"чай\", \"мёд\"]}]",
      "expected": "id,size.w,size.h,tags\n1,5,7,\n2,,,чай|мёд"
     },
     {
      "input": "[{\"a\": {\"b\": {\"c\": null}}, \"t\": \"x, y\"}]",
      "expected": "a.b.c,t\n,\"x, y\""
     },
     {
      "input": "[{\"n\": [1, 2]}, {\"m\": 0}, {\"n\": [], \"m\": 3}]",
      "expected": "n,m\n1|2,\n,0\n,3"
     }
    ]
   },
   {
    "q": "Обновите справочник товаров. Есть старая таблица и таблица изменений. Действие «add» добавляет запись, «update» меняет существующую (пустые значения в изменениях оставляют старое значение), «delete» удаляет по id. Неприменимые изменения — add для существующего id, update и delete для отсутствующего — нужно пропустить и посчитать.\n\nВходные данные:\nСтарая таблица CSV с заголовком id,name,price и от 0 до 100 записей. Затем строка «===». Затем таблица изменений с заголовком action,id,name,price и от 1 до 100 записей. Разделитель — запятая, id — целое число. Значения не содержат переводов строк.\n\nВыходные данные:\nНовая таблица CSV с заголовком id,name,price, записи по возрастанию id как числа. Последняя строка: «Пропущено: k».",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\n\nFIELDS = [\"id\", \"name\", \"price\"]\n\nlines = sys.stdin.read().splitlines()\nmiddle = lines.index(\"===\")\ngoods = {row[\"id\"]: row for row in csv.DictReader(lines[:middle])}\nskipped = 0\nfor change in csv.DictReader(lines[middle + 1:]):\n    action = change.pop(\"action\")\n    key = change[\"id\"]\n    if (action == \"add\") == (key in goods):\n        skipped += 1\n    elif action == \"add\":\n        goods[key] = change\n    elif action == \"delete\":\n        del goods[key]\n    else:\n        goods[key].update({k: v for k, v in change.items() if v})\n\nwriter = csv.DictWriter(sys.stdout, FIELDS, lineterminator=\"\\n\")\nwriter.writeheader()\nwriter.writerows(sorted(goods.values(), key=lambda row: int(row[\"id\"])))\nprint(\"Пропущено:\", skipped)",
    "method": "Словарь по id даёт мгновенный поиск записи. Условие (action == \"add\") == (key in goods) коротко описывает все неприменимые случаи: добавляем то, что уже есть, или меняем то, чего нет. Делить ввод через splitlines здесь можно только потому, что переводов строк внутри значений нет. Сортируем по int, иначе «10» окажется раньше «9».",
    "tests": [
     {
      "input": "id,name,price\n9,Чай,300\n10,Мёд,750\n===\naction,id,name,price\nupdate,9,,350\ndelete,10,,\nadd,2,\"Сыр, козий\",900",
      "expected": "id,name,price\n2,\"Сыр, козий\",900\n9,Чай,350\nПропущено: 0"
     },
     {
      "input": "id,name,price\n1,A,5\n===\naction,id,name,price\nadd,1,B,6\nupdate,7,X,1\ndelete,8,,",
      "expected": "id,name,price\n1,A,5\nПропущено: 3"
     },
     {
      "input": "id,name,price\n===\naction,id,name,price\nadd,10,Z,1\nadd,9,Y,2\ndelete,10,,\nadd,10,W,3",
      "expected": "id,name,price\n9,Y,2\n10,W,3\nПропущено: 0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему CSV не стоит собирать через \",\".join(row)?",
    "o": [
     "Метод join работает только с числами",
     "Запятые и кавычки внутри значений сломают запись",
     "Получится файл в кодировке cp1251",
     "Метод join добавит лишние пробелы"
    ],
    "a": 1,
    "e": "csv.writer сам заключает такие значения в кавычки и удваивает кавычки внутри."
   },
   {
    "q": "Что запишет writer.writerow(\"чай\")?",
    "o": [
     "чай",
     "\"чай\"",
     "ч,а,й",
     "Ничего, будет ошибка"
    ],
    "a": 2,
    "e": "Строка — набор букв, и каждая становится отдельным значением. Нужен список: [\"чай\"]."
   },
   {
    "q": "Между записями в Excel появились пустые строки. Что забыли?",
    "o": [
     "Вызвать writeheader()",
     "Указать delimiter=\";\"",
     "Указать encoding=\"utf-8-sig\"",
     "Открыть файл с newline=\"\""
    ],
    "a": 3,
    "e": "Без newline=\"\" на Windows конец записи удваивается и превращается в \\r\\r\\n."
   },
   {
    "q": "Что по умолчанию сделает DictWriter, если в словаре есть лишний ключ?",
    "o": [
     "Добавит новый столбец",
     "Вызовет ValueError",
     "Молча пропустит этот ключ",
     "Запишет значение в последний столбец"
    ],
    "a": 1,
    "e": "Пропускать лишние ключи разрешает параметр extrasaction=\"ignore\"."
   },
   {
    "q": "Что такое диалект в модуле csv?",
    "o": [
     "Язык, на котором написан заголовок",
     "Кодировка файла с таблицей",
     "Набор настроек формата под одним именем",
     "Список типов для каждого столбца"
    ],
    "a": 2,
    "e": "В диалект входят разделитель, правила кавычек и конец записи."
   },
   {
    "q": "Какое значение опасно в выгрузке для Excel?",
    "o": [
     "Анна =)",
     "\"Чай, чёрный\"",
     "=HYPERLINK(\"...\")",
     "1-2-3"
    ],
    "a": 2,
    "e": "Ячейка, которая начинается со знака =, считается формулой."
   },
   {
    "q": "Помогают ли от CSV-инъекции кавычки вокруг значения?",
    "o": [
     "Да, если кавычки двойные",
     "Нет, при разборе они исчезают",
     "Да, если указать QUOTE_ALL",
     "Да, но только в новых версиях Excel"
    ],
    "a": 1,
    "e": "После разбора ячейка всё равно начинается со знака =. Обычно добавляют апостроф в начало."
   },
   {
    "q": "Как обработать CSV, который больше оперативной памяти?",
    "o": [
     "Прочитать через list(csv.reader(f))",
     "Прочитать через f.read() и splitlines()",
     "Перебирать reader и сразу писать результат",
     "Сначала перевести его в один JSON-массив"
    ],
    "a": 2,
    "e": "reader выдаёт записи по одной, поэтому в памяти находится только текущая."
   },
   {
    "q": "Зачем при записи для Excel указывают encoding=\"utf-8-sig\"?",
    "o": [
     "Файл становится меньше",
     "Числа сохраняют ведущие нули",
     "Разделителем становится точка с запятой",
     "BOM подсказывает Excel, что файл в UTF-8"
    ],
    "a": 3,
    "e": "Без метки Excel может принять текст за местную кодировку и показать кракозябры."
   },
   {
    "q": "Что произойдёт с номером из 16 цифр, если открыть CSV в Excel?",
    "o": [
     "Он разделится на две ячейки",
     "Последняя цифра станет нулём",
     "Excel откажется открывать файл",
     "Он сохранится без изменений"
    ],
    "a": 1,
    "e": "Excel хранит только 15 значащих цифр числа."
   }
  ]
 },
 {
  "id": "fm-4-1",
  "body": "## Формат, который держит банки и документы\n**XML** (eXtensible Markup Language — «расширяемый язык разметки») старше JSON и многословнее его. Но он никуда не делся: на нём говорят банки, государственные сервисы, бухгалтерские программы, ленты новостей RSS, карты сайтов sitemap, векторные картинки SVG. Внутри файлов `.docx` и `.xlsx` тоже лежит XML. Рано или поздно вам пришлют именно его.\n\nXML похож на HTML, который вы уже знаете: те же теги в угловых скобках. Но в HTML набор тегов задан заранее, а в XML вы **придумываете их сами**. HTML описывает страницу, XML — любые данные.\n\n## Структура XML\nРассмотрим документ:\n```xml\n<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!-- каталог магазина -->\n<catalog currency=\"RUB\">\n  <book id=\"1\" lang=\"ru\">\n    <title>Мёртвые души</title>\n    <price>450</price>\n  </book>\n  <book id=\"2\">\n    <title>Dune</title>\n    <price>900</price>\n    <sale/>\n  </book>\n</catalog>\n```\nИз чего он состоит:\n- **объявление** `<?xml ...?>` — версия и кодировка. Оно необязательно, но если есть, стоит в самом начале, перед ним нельзя оставить даже пробел;\n- **корневой элемент** — здесь `catalog`. Он ровно один, всё остальное лежит внутри него;\n- **вложенные элементы** — `book`, `title`, `price`;\n- **атрибуты** — `id=\"1\"`, `currency=\"RUB\"`;\n- **комментарий** — `<!-- ... -->`.\n\nДокумент — дерево, как и JSON. У каждого элемента, кроме корня, есть один родитель и может быть сколько угодно детей.\n\n### Правила строже, чем в HTML\nБраузер простит незакрытый тег, а парсер XML — нет: при любой ошибке он откажется читать документ. Правильно записанный документ называют **корректным** (well-formed). Требования такие:\n- корневой элемент ровно один;\n- каждый тег закрыт: `<title>...</title>` или коротко `<sale/>`;\n- теги вложены правильно: `<a><b></b></a>`, но не `<a><b></a></b>`;\n- регистр важен: `<Title>` и `</title>` — разные имена;\n- значения атрибутов всегда в кавычках, двойных или одинарных;\n- одинаковых атрибутов у одного элемента быть не может.\n\n### Особые символы\nЗнак `<` начинает тег, а `&` — замену, поэтому в тексте их записывают иначе:\n```text\n&lt;    <          &quot;   \"\n&gt;    >          &apos;   '\n&amp;   &          &#1071;  символ по номеру Unicode, здесь «Я»\n```\nЕсли особых символов много, например внутри лежит кусок кода, используют **CDATA** — блок, который читается как есть: `<code><![CDATA[if (a < b && b > 0)]]></code>`. Парсер отдаст вам уже готовый текст и в том, и в другом случае.\n\n## Элементы XML\n**Элемент** — это открывающий тег, содержимое и закрывающий тег вместе. Содержимым бывает:\n- текст: `<price>450</price>`;\n- другие элементы: `<book><title>...</title></book>`;\n- и то и другое вперемешку: `<p>Привет, <b>мир</b>!</p>`. Это называют смешанным содержимым;\n- ничего: `<sale/>`. Сам факт, что элемент есть, уже несёт смысл.\n\nСписок в XML — просто повторяющиеся элементы с одним именем, как два `book` выше. Специальной записи для массива нет. Поэтому по документу с **одной** книгой не понять, список это или одиночное значение: это нужно знать из описания формата.\n\n## Атрибуты XML\n**Атрибут** — пара «имя=\"значение\"» внутри открывающего тега. Чем он отличается от вложенного элемента?\n- атрибут — всегда текст, внутрь него ничего не вложить;\n- имя атрибута в элементе не повторяется;\n- порядок атрибутов не имеет значения, а порядок элементов — имеет.\n\nОбычно атрибутами записывают сведения **о** данных: номер, язык, единицу измерения. А сами данные кладут в элементы. Но это привычка, а не закон: в чужих документах встретится всё.\n\nТипов в XML нет: и `450`, и `id=\"1\"` — просто текст. Числа и даты вы преобразуете сами, как в CSV.\n\n## Разбор XML: модуль xml.etree.ElementTree\nВ стандартной библиотеке есть несколько инструментов для XML. Самый удобный — `xml.etree.ElementTree`. Имя длинное, поэтому его принято сокращать до `ET`:\n```python\nimport xml.etree.ElementTree as ET\n\ntext = '<book id=\"1\" lang=\"ru\"><title>Мёртвые души</title><price>450</price></book>'\nbook = ET.fromstring(text)\nprint(book.tag)          # book\nprint(book.attrib)       # {'id': '1', 'lang': 'ru'}\nprint(len(book))         # 2\nprint(book[0].tag)       # title\nprint(book[0].text)      # Мёртвые души\n```\nФункция `ET.fromstring()` разбирает строку и возвращает **корневой элемент** — объект `Element`. Что у него есть:\n- `tag` — имя;\n- `attrib` — словарь атрибутов;\n- `text` — текст сразу после открывающего тега или `None`;\n- дети: элемент ведёт себя как список, работают `len()`, индексы и цикл `for`.\n\n### Чтение из файла\nФункция `ET.parse()` принимает имя файла или открытый файл, в том числе `sys.stdin`. Она возвращает объект дерева, а корень даёт метод `getroot()`:\n```python\nimport xml.etree.ElementTree as ET\n\nwith open(\"shop.xml\", \"wb\") as f:\n    f.write('<?xml version=\"1.0\" encoding=\"windows-1251\"?><shop>Чай</shop>'.encode(\"cp1251\"))\n\nroot = ET.parse(\"shop.xml\").getroot()\nprint(root.tag, root.text)    # shop Чай\n```\nЗаметьте: кодировку мы не указывали, парсер прочитал её из объявления. Поэтому файлы XML передают по имени или открывают в двоичном режиме `\"rb\"`, а кодировку оставляют парсеру.\n\n### Обход дерева\nПростой цикл перебирает **прямых детей**:\n```python\nimport xml.etree.ElementTree as ET\n\nroot = ET.fromstring(\"\"\"\n<catalog>\n  <book id=\"1\"><title>Мёртвые души</title></book>\n  <book id=\"2\"><title>Dune</title></book>\n</catalog>\n\"\"\".strip())\nfor book in root:\n    print(book.get(\"id\"), book[0].text)\n# 1 Мёртвые души\n# 2 Dune\n```\nМетод `strip()` здесь убирает перевод строки перед корнем. Без объявления он безвреден, но с `<?xml` в начале вызвал бы ошибку.\n\nМетод `get()` читает атрибут. Если атрибута нет, он вернёт `None` или запасное значение: `book.get(\"lang\", \"ru\")`. Запись `book.attrib[\"lang\"]` вызвала бы `KeyError`.\n\n### Текст бывает None и с пробелами\nУ пустого элемента `text` равен `None`, а не пустой строке. А отступы и переводы строк между тегами парсер честно сохраняет:\n```python\nimport xml.etree.ElementTree as ET\n\nroot = ET.fromstring(\"<a>\\n  <b/>\\n  <c> 5 </c>\\n</a>\")\nprint(repr(root.text))       # '\\n  '\nprint(root[0].text)          # None\nprint(repr(root[1].text))    # ' 5 '\nprint((root[0].text or \"\").strip() == \"\")    # True\n```\nПоэтому `element.text.strip()` однажды упадёт с `AttributeError`. Безопасная запись — `(element.text or \"\").strip()`.\n\n## Поиск элементов\n### find, findall, findtext\nТри главных метода ищут среди **прямых детей** по имени:\n- `find(\"title\")` — первый подходящий элемент или `None`;\n- `findall(\"book\")` — список всех, возможно пустой;\n- `findtext(\"price\")` — сразу текст первого подходящего. Если элемента нет — `None` или запасное значение, если элемент пустой — `\"\"`.\n\n```python\nimport xml.etree.ElementTree as ET\n\nroot = ET.fromstring(\"\"\"<catalog>\n  <book><title>Мёртвые души</title><price>450</price></book>\n  <book><title>Dune</title></book>\n</catalog>\"\"\")\nfor book in root.findall(\"book\"):\n    print(book.findtext(\"title\"), int(book.findtext(\"price\", \"0\")))\n# Мёртвые души 450\n# Dune 0\nprint(root.find(\"title\"))    # None\n```\nПоследняя строка показывает: `title` не найден, потому что он внук, а не прямой ребёнок. Цепочка `root.find(\"title\").text` в таком случае даст самую частую ошибку при работе с XML: `AttributeError: 'NoneType' object has no attribute 'text'`.\n\n### Пути и поиск на любой глубине\nВместо имени можно написать **путь**. Шаги разделяют косой чертой, `.//` означает «на любой глубине», `*` — любое имя, а в квадратных скобках ставят условие:\n```python\nimport xml.etree.ElementTree as ET\n\nroot = ET.fromstring(\"\"\"<catalog>\n  <book id=\"1\"><info><title>Мёртвые души</title></info></book>\n  <book id=\"2\" lang=\"en\"><info><title>Dune</title></info></book>\n</catalog>\"\"\")\nprint(root.find(\"book/info/title\").text)                         # Мёртвые души\nprint([t.text for t in root.findall(\".//title\")])                # ['Мёртвые души', 'Dune']\nprint(root.find(\"book[@id='2']/info/title\").text)                # Dune\nprint([b.get(\"id\") for b in root.findall(\"book[@lang]\")])        # ['2']\n```\n`[@id='2']` — атрибут с таким значением, `[@lang]` — атрибут просто есть. Это часть языка XPath, подробно он будет в следующем уроке.\n\n### iter — перебор всего дерева\nМетод `iter()` проходит сам элемент и всех его потомков сверху вниз, а `iter(\"price\")` — только элементы с этим именем:\n```python\nimport xml.etree.ElementTree as ET\n\nroot = ET.fromstring(\"<a><b><price>5</price></b><price>7</price></a>\")\nprint([e.tag for e in root.iter()])                      # ['a', 'b', 'price', 'price']\nprint(sum(int(e.text) for e in root.iter(\"price\")))      # 12\n```\n\n> Проверяйте находку через «is not None». Запись if element: проверяет, есть ли у элемента дети, и найденный <price>5</price> окажется ложным.\n\n## Смешанное содержимое: tail и itertext\nГде хранится текст, который стоит **после** вложенного тега? В атрибуте `tail` самого вложенного элемента:\n```python\nimport xml.etree.ElementTree as ET\n\np = ET.fromstring(\"<p>Привет, <b>мир</b>! Как <i>дела</i>?</p>\")\nprint(repr(p.text))           # 'Привет, '\nprint(repr(p[0].text))        # 'мир'\nprint(repr(p[0].tail))        # '! Как '\nprint(\"\".join(p.itertext()))  # Привет, мир! Как дела?\n```\nМетод `itertext()` выдаёт по порядку все куски текста, поэтому собирать `text` и `tail` вручную не нужно.\n\n## Ошибки разбора\nНекорректный документ вызывает исключение `ET.ParseError`. Место ошибки — в атрибуте `position`: номер строки с единицы и столбец с нуля.\n```python\nimport xml.etree.ElementTree as ET\n\ntry:\n    ET.fromstring(\"<a>\\n<b></a>\")\nexcept ET.ParseError as error:\n    print(error)             # mismatched tag: line 2, column 5\n    print(error.position)    # (2, 5)\n```\nЧастые сообщения:\n- `mismatched tag` — закрывающий тег не совпал с открывающим;\n- `not well-formed (invalid token)` — неэкранированные `<` или `&`, атрибут без кавычек;\n- `no element found` — документ пуст или оборвался;\n- `junk after document element` — второй корневой элемент;\n- `XML or text declaration not at start of entity` — перед `<?xml` есть пробел или перевод строки.\n\nКорректность — это только верный синтаксис. Есть ли в документе нужные элементы, программа проверяет сама или с помощью схемы XSD, это аналог JSON Schema для XML.\n\nИ предупреждение: документы от незнакомых людей могут быть устроены так, чтобы «съесть» всю память. Об опасностях и защите расскажет отдельный урок.\n\n## Типичные ошибки\n- Пишут `root.find(\"title\").text`, не проверив, что элемент нашёлся.\n- Ищут внука через `find(\"title\")` вместо `find(\".//title\")`.\n- Проверяют `if element:` вместо `if element is not None:`.\n- Забывают, что `text` пустого элемента — `None`.\n- Разбирают XML регулярными выражениями: первый же комментарий или CDATA всё сломает.\n\n## Итоги\n- XML — дерево элементов с одним корнем, тегами, атрибутами и текстом; ошибок в синтаксисе он не прощает.\n- `<` и `&` в тексте записывают как `&lt;` и `&amp;`.\n- `ET.fromstring()` разбирает строку, `ET.parse()` — файл.\n- У элемента есть `tag`, `attrib`, `text`, `tail` и дети; атрибут читают через `get()`.\n- `find`, `findall`, `findtext` ищут среди детей, `.//имя` и `iter()` — на любой глубине.\n- Все значения — текст, числа преобразуют сами; ошибка синтаксиса — `ET.ParseError`.",
  "tasks": [
   {
    "q": "Прочитайте XML и расскажите о корневом элементе.\n\nВходные данные:\nОдна строка — корректный XML-документ (от 1 до 1000 символов).\n\nВыходные данные:\nПервая строка: «Корень: X» — имя корневого элемента.\nВторая строка: «Атрибутов: a».\nТретья строка: «Детей: d» — количество прямых детей.",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\nroot = ET.fromstring(input())\nprint(\"Корень:\", root.tag)\nprint(\"Атрибутов:\", len(root.attrib))\nprint(\"Детей:\", len(root))",
    "method": "fromstring сразу возвращает корневой элемент. Его длина — это число прямых детей: внуки, как title в первом примере, не считаются.",
    "tests": [
     {
      "input": "<catalog currency=\"RUB\"><book><title>Dune</title></book><book/></catalog>",
      "expected": "Корень: catalog\nАтрибутов: 1\nДетей: 2"
     },
     {
      "input": "<note>текст</note>",
      "expected": "Корень: note\nАтрибутов: 0\nДетей: 0"
     },
     {
      "input": "<point x=\"1\" y=\"2\"><!-- точка --><z/></point>",
      "expected": "Корень: point\nАтрибутов: 2\nДетей: 1"
     }
    ]
   },
   {
    "q": "Выведите список книг с ценами.\n\nВходные данные:\nНесколько строк — XML-документ. В корневом элементе catalog лежат элементы book (от 1 до 100), в каждом есть title (название) и price (целое число).\n\nВыходные данные:\nДля каждой книги строка «название — цена». В конце строка «Итого: s» — сумма цен.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport xml.etree.ElementTree as ET\n\nroot = ET.parse(sys.stdin).getroot()\ntotal = 0\nfor book in root.findall(\"book\"):\n    price = int(book.findtext(\"price\"))\n    total += price\n    print(f\"{book.findtext('title')} — {price}\")\nprint(\"Итого:\", total)",
    "method": "ET.parse читает весь поток, поэтому документ может занимать сколько угодно строк. findtext сразу даёт текст ребёнка, а порядок title и price внутри книги не важен. Цена — текст, для суммы её нужно превратить в int.",
    "tests": [
     {
      "input": "<catalog>\n  <book><title>Мёртвые души</title><price>450</price></book>\n  <book><price>900</price><title>Dune</title></book>\n</catalog>",
      "expected": "Мёртвые души — 450\nDune — 900\nИтого: 1350"
     },
     {
      "input": "<catalog><book><title>Том &amp; Джерри</title><price>0</price></book></catalog>",
      "expected": "Том & Джерри — 0\nИтого: 0"
     },
     {
      "input": "<catalog>\n  <!-- новинки -->\n  <book>\n    <title><![CDATA[a < b]]></title>\n    <price>15</price>\n  </book>\n</catalog>",
      "expected": "a < b — 15\nИтого: 15"
     }
    ]
   },
   {
    "q": "Прочитайте настройки серверов из атрибутов.\n\nВходные данные:\nНесколько строк — XML-документ с корнем servers. В нём элементы server (от 1 до 50). Атрибут host есть всегда. Атрибута port может не быть, тогда порт равен 80. Атрибут enabled со значением «no» означает, что сервер выключен; если атрибута нет или в нём другое значение, сервер включён.\n\nВыходные данные:\nДля каждого включённого сервера строка «host:port». В конце строка «Выключено: k».",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport xml.etree.ElementTree as ET\n\nroot = ET.parse(sys.stdin).getroot()\ndisabled = 0\nfor server in root.findall(\"server\"):\n    if server.get(\"enabled\") == \"no\":\n        disabled += 1\n    else:\n        print(f\"{server.get('host')}:{server.get('port', '80')}\")\nprint(\"Выключено:\", disabled)",
    "method": "Метод get со вторым аргументом подставляет значение по умолчанию. Для отсутствующего enabled он вернёт None, а None не равно «no», поэтому отдельная проверка не нужна.",
    "tests": [
     {
      "input": "<servers>\n  <server host=\"a.local\" port=\"8080\"/>\n  <server host=\"b.local\" enabled=\"no\"/>\n  <server host=\"c.local\"/>\n</servers>",
      "expected": "a.local:8080\nc.local:80\nВыключено: 1"
     },
     {
      "input": "<servers><server enabled=\"yes\" host=\"x\"/></servers>",
      "expected": "x:80\nВыключено: 0"
     },
     {
      "input": "<servers>\n  <server host=\"q\" port=\"1\" enabled=\"no\"></server>\n  <server host=\"w\" port=\"2\" enabled=\"no\"></server>\n</servers>",
      "expected": "Выключено: 2"
     }
    ]
   },
   {
    "q": "Проверьте, корректен ли XML-документ, и если нет, укажите строку с ошибкой.\n\nВходные данные:\nОт 1 до 100 строк — текст, который должен быть XML-документом.\n\nВыходные данные:\nДля корректного документа: «Корректный, элементов: k», где k — количество всех элементов вместе с корнем. Иначе: «Ошибка в строке n» — номер строки, на которой остановился разбор (с единицы).",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport xml.etree.ElementTree as ET\n\ntry:\n    root = ET.fromstring(sys.stdin.read())\n    print(\"Корректный, элементов:\", len(list(root.iter())))\nexcept ET.ParseError as error:\n    print(\"Ошибка в строке\", error.position[0])",
    "method": "position — пара «строка, столбец». Метод iter без имени обходит всё дерево, включая сам корень. Во втором примере теги закрыты не в том порядке, а в третьем знак & не экранирован.",
    "tests": [
     {
      "input": "<a>\n  <b/>\n  <c><d/></c>\n</a>",
      "expected": "Корректный, элементов: 4"
     },
     {
      "input": "<a>\n  <b><c></b></c>\n</a>",
      "expected": "Ошибка в строке 2"
     },
     {
      "input": "<shop>\n  <name>Чай</name>\n  <name>Чай & кофе</name>\n</shop>",
      "expected": "Ошибка в строке 3"
     }
    ]
   },
   {
    "q": "Посчитайте стоимость заказа. Данные неполные: у товара может не быть количества или цены, а элементы могут быть пустыми.\n\nВходные данные:\nНесколько строк — XML-документ с корнем order. В нём элементы item (от 0 до 100). В item есть элемент name и могут быть элементы qty (целое число, возможно с пробелами вокруг) и price (целое число, возможно с пробелами вокруг). Если qty нет или он пуст, количество равно 1. Если price нет или он пуст, товар в сумму не входит.\n\nВыходные данные:\nПервая строка: «Сумма: s».\nВторая строка: «Без цены: » и имена товаров без цены через запятую с пробелом или слово «нет».",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport xml.etree.ElementTree as ET\n\n\ndef number(item, name):\n    text = (item.findtext(name) or \"\").strip()\n    return int(text) if text else None\n\n\nroot = ET.parse(sys.stdin).getroot()\ntotal = 0\nunknown = []\nfor item in root.findall(\"item\"):\n    price = number(item, \"price\")\n    qty = number(item, \"qty\")\n    if price is None:\n        unknown.append(item.findtext(\"name\"))\n    else:\n        total += price * (1 if qty is None else qty)\nprint(\"Сумма:\", total)\nprint(\"Без цены:\", \", \".join(unknown) or \"нет\")",
    "method": "Функция number собирает в одном месте все случаи: элемента нет, элемент пуст, вокруг числа пробелы. С None сравниваем явно, потому что количество 0 — настоящее значение, а запись qty or 1 превратила бы его в 1.",
    "tests": [
     {
      "input": "<order>\n  <item><name>Чай</name><qty> 2 </qty><price>300</price></item>\n  <item><name>Мёд</name><price>750</price></item>\n  <item><name>Сыр</name><qty>3</qty><price/></item>\n</order>",
      "expected": "Сумма: 1350\nБез цены: Сыр"
     },
     {
      "input": "<order/>",
      "expected": "Сумма: 0\nБез цены: нет"
     },
     {
      "input": "<order>\n  <item><name>A</name><qty>0</qty><price>10</price></item>\n  <item><name>B</name></item>\n  <item><name>C</name><qty></qty><price>\n    5\n  </price></item>\n</order>",
      "expected": "Сумма: 5\nБез цены: B"
     }
    ]
   },
   {
    "q": "Нарисуйте дерево документа.\n\nВходные данные:\nНесколько строк — корректный XML-документ (глубина не больше 20).\n\nВыходные данные:\nДля каждого элемента строка: два пробела на каждый уровень вложенности (у корня отступа нет) и имя. Если есть атрибуты, после имени через пробел в квадратных скобках идут их имена через запятую с пробелом в порядке документа. Если у элемента есть непустой текст сразу после открывающего тега, в конце добавляется «: » и этот текст без пробелов по краям.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport xml.etree.ElementTree as ET\n\n\ndef show(element, level=0):\n    line = \"  \" * level + element.tag\n    if element.attrib:\n        line += f\" [{', '.join(element.attrib)}]\"\n    text = (element.text or \"\").strip()\n    if text:\n        line += f\": {text}\"\n    print(line)\n    for child in element:\n        show(child, level + 1)\n\n\nshow(ET.parse(sys.stdin).getroot())",
    "method": "Функция печатает элемент и вызывает себя для каждого ребёнка, увеличивая уровень. В отличие от iter рекурсия знает глубину. strip убирает отступы между тегами: иначе они попали бы в вывод как текст.",
    "tests": [
     {
      "input": "<catalog currency=\"RUB\">\n  <book id=\"1\" lang=\"ru\">\n    <title>Мёртвые души</title>\n    <sale/>\n  </book>\n</catalog>",
      "expected": "catalog [currency]\n  book [id, lang]\n    title: Мёртвые души\n    sale"
     },
     {
      "input": "<note to=\"Анна\">Привет</note>",
      "expected": "note [to]: Привет"
     },
     {
      "input": "<a> x <b>1</b><c><d/></c></a>",
      "expected": "a: x\n  b: 1\n  c\n    d"
     }
    ]
   },
   {
    "q": "Извлеките из статьи чистый текст без тегов. Внутри абзацев встречаются вложенные элементы: выделение, ссылки, сноски.\n\nВходные данные:\nНесколько строк — XML-документ с корнем article. Абзацы — элементы p на любой глубине, внутри p других p нет.\n\nВыходные данные:\nКаждый абзац на отдельной строке. Любые группы пробелов и переводов строк внутри заменены одним пробелом, пробелов по краям нет. Пустые абзацы не выводятся. В последней строке: «Слов: k» — сколько всего слов в выведенных абзацах (слова разделены пробелами).",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport xml.etree.ElementTree as ET\n\nroot = ET.parse(sys.stdin).getroot()\ncount = 0\nfor paragraph in root.iter(\"p\"):\n    words = \"\".join(paragraph.itertext()).split()\n    if words:\n        print(\" \".join(words))\n        count += len(words)\nprint(\"Слов:\", count)",
    "method": "p.text вернул бы только начало абзаца до первого вложенного тега, а текст после него хранится в tail. itertext собирает все куски по порядку. Куски склеиваем пустой строкой, а не пробелом: иначе перед восклицательным знаком появился бы лишний пробел.",
    "tests": [
     {
      "input": "<article>\n  <p>Привет, <b>мир</b>! Как\n     <i>дела</i>?</p>\n</article>",
      "expected": "Привет, мир! Как дела?\nСлов: 4"
     },
     {
      "input": "<article><part><p>Один</p><p> </p></part><p/><p><a href=\"x\">Два</a> три</p></article>",
      "expected": "Один\nДва три\nСлов: 3"
     },
     {
      "input": "<article><title>Пусто</title></article>",
      "expected": "Слов: 0"
     }
    ]
   },
   {
    "q": "Обработайте ленту новостей в формате, похожем на RSS. Отберите новости нужного раздела.\n\nВходные данные:\nПервая строка — название раздела.\nОстальные строки — XML-документ: корень rss, в нём channel, в нём элементы item (от 0 до 100). В item есть title, pubDate (дата ГГГГ-ММ-ДД) и от 0 до 10 элементов category с названиями разделов.\n\nВыходные данные:\nНовости раздела, самые новые первыми, при одинаковой дате — в порядке документа. Каждая на строке «дата заголовок». Если подходящих нет — «Новостей нет». Регистр букв в названии раздела важен.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport xml.etree.ElementTree as ET\n\nsection = input()\nroot = ET.fromstring(sys.stdin.read())\nnews = []\nfor item in root.findall(\"channel/item\"):\n    sections = [category.text for category in item.findall(\"category\")]\n    if section in sections:\n        news.append((item.findtext(\"pubDate\"), item.findtext(\"title\")))\nnews.sort(key=lambda pair: pair[0], reverse=True)\nfor day, title in news:\n    print(day, title)\nif not news:\n    print(\"Новостей нет\")",
    "method": "Путь channel/item спускается сразу на два уровня. Разделов у новости несколько, поэтому берём findall, а не find. Даты в виде ГГГГ-ММ-ДД правильно сортируются как текст. Сортировка устойчива и с reverse=True: новости с одинаковой датой остаются в порядке документа.",
    "tests": [
     {
      "input": "Наука\n<rss><channel><title>Лента</title>\n  <item><title>Комета</title><pubDate>2026-05-01</pubDate><category>Наука</category></item>\n  <item><title>Матч</title><pubDate>2026-05-03</pubDate><category>Спорт</category></item>\n  <item><title>Робот</title><pubDate>2026-05-02</pubDate><category>Техника</category><category>Наука</category></item>\n</channel></rss>",
      "expected": "2026-05-02 Робот\n2026-05-01 Комета"
     },
     {
      "input": "Кино\n<rss><channel><item><title>A</title><pubDate>2026-01-01</pubDate></item></channel></rss>",
      "expected": "Новостей нет"
     },
     {
      "input": "X\n<rss><channel>\n<item><title>первая</title><pubDate>2026-01-01</pubDate><category>X</category></item>\n<item><title>вторая</title><pubDate>2026-01-01</pubDate><category>X</category></item>\n<item><title>старая</title><pubDate>2025-12-31</pubDate><category>X</category></item>\n</channel></rss>",
      "expected": "2026-01-01 первая\n2026-01-01 вторая\n2025-12-31 старая"
     }
    ]
   },
   {
    "q": "Проверьте ссылки внутри документа. У элементов может быть атрибут id — это их номер. Атрибут ref ссылается на элемент с таким id. И те и другие встречаются у любых элементов на любой глубине.\n\nВходные данные:\nНесколько строк — корректный XML-документ.\n\nВыходные данные:\nСначала повторяющиеся id, по алфавиту, каждый один раз: «повтор id: X». Затем битые ссылки в порядке документа: «битая ссылка: элемент -> X», где элемент — имя элемента с атрибутом ref. Если проблем нет — «Всё в порядке».",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport xml.etree.ElementTree as ET\nfrom collections import Counter\n\nroot = ET.parse(sys.stdin).getroot()\nids = Counter(e.get(\"id\") for e in root.findall(\".//*[@id]\"))\nif root.get(\"id\") is not None:\n    ids[root.get(\"id\")] += 1\n\nproblems = [f\"повтор id: {name}\" for name in sorted(ids) if ids[name] > 1]\nfor element in root.iter():\n    target = element.get(\"ref\")\n    if target is not None and target not in ids:\n        problems.append(f\"битая ссылка: {element.tag} -> {target}\")\nprint(\"\\n\".join(problems) or \"Всё в порядке\")",
    "method": "Ссылка может стоять раньше, чем элемент, на который она указывает, поэтому сначала собираем все id и лишь потом проверяем ref. Путь .//*[@id] находит потомков с атрибутом id, но не сам корень, его проверяем отдельно. Можно обойтись и одним iter, он корень включает.",
    "tests": [
     {
      "input": "<doc>\n  <link ref=\"b\"/>\n  <user id=\"a\"/>\n  <user id=\"b\"><friend ref=\"z\"/></user>\n  <user id=\"a\"/>\n</doc>",
      "expected": "повтор id: a\nбитая ссылка: friend -> z"
     },
     {
      "input": "<doc id=\"top\"><p><see ref=\"top\"/></p></doc>",
      "expected": "Всё в порядке"
     },
     {
      "input": "<x ref=\"1\"><y id=\"2\"/><z ref=\"2\"/><w ref=\"3\" id=\"2\"/></x>",
      "expected": "повтор id: 2\nбитая ссылка: x -> 1\nбитая ссылка: w -> 3"
     }
    ]
   },
   {
    "q": "Переведите XML в JSON по правилам. Элемент без атрибутов и без детей превращается в строку с его текстом (без пробелов по краям), а пустой — в null. Любой другой элемент превращается в объект: сначала атрибуты с ключами «@имя», затем дети по именам. Если детей с одним именем несколько, их значения собираются в массив на месте первого из них. Если у такого элемента есть собственный непустой текст, он добавляется последним под ключом «#text».\n\nВходные данные:\nНесколько строк — корректный XML-документ. Текста после закрывающих тегов вложенных элементов, кроме пробелов, нет.\n\nВыходные данные:\nОдна строка — JSON-объект с единственным ключом, именем корня. Русские буквы остаются буквами.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport sys\nimport xml.etree.ElementTree as ET\n\n\ndef convert(element):\n    text = (element.text or \"\").strip()\n    if not element.attrib and len(element) == 0:\n        return text or None\n    result = {f\"@{name}\": value for name, value in element.attrib.items()}\n    groups = {}\n    for child in element:\n        groups.setdefault(child.tag, []).append(convert(child))\n    for name, values in groups.items():\n        result[name] = values[0] if len(values) == 1 else values\n    if text:\n        result[\"#text\"] = text\n    return result\n\n\nroot = ET.parse(sys.stdin).getroot()\nprint(json.dumps({root.tag: convert(root)}, ensure_ascii=False))",
    "method": "Группируем детей по имени: словарь groups сохраняет порядок первого появления. Знаки @ и # отделяют атрибуты и текст от детей, чтобы имена не столкнулись. Посмотрите на первый и третий примеры: одна книга становится объектом, а две — массивом. Из-за этого при настоящем обмене заранее договариваются, какие элементы всегда считать списками.",
    "tests": [
     {
      "input": "<catalog>\n  <book id=\"1\"><title>Dune</title><sale/></book>\n</catalog>",
      "expected": "{\"catalog\": {\"book\": {\"@id\": \"1\", \"title\": \"Dune\", \"sale\": null}}}"
     },
     {
      "input": "<name>Анна</name>",
      "expected": "{\"name\": \"Анна\"}"
     },
     {
      "input": "<catalog>\n  <book>A</book>\n  <price currency=\"RUB\">450</price>\n  <book>B</book>\n</catalog>",
      "expected": "{\"catalog\": {\"book\": [\"A\", \"B\"], \"price\": {\"@currency\": \"RUB\", \"#text\": \"450\"}}}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Сколько корневых элементов должно быть в XML-документе?",
    "o": [
     "Ровно один",
     "Не меньше двух",
     "Сколько угодно",
     "Ни одного, корень необязателен"
    ],
    "a": 0,
    "e": "Все элементы лежат внутри одного корня. Второй корень вызовет ошибку junk after document element."
   },
   {
    "q": "Как записать знак & в тексте XML?",
    "o": [
     "&amp;",
     "&&",
     "\\&",
     "%26"
    ],
    "a": 0,
    "e": "Знак & начинает замену, поэтому сам он записывается как &amp;."
   },
   {
    "q": "Какой документ записан корректно?",
    "o": [
     "<a><b></a></b>",
     "<a x=5></a>",
     "<a></A>",
     "<a><b/></a>"
    ],
    "a": 3,
    "e": "Теги закрывают в обратном порядке, регистр важен, значения атрибутов пишут в кавычках."
   },
   {
    "q": "Что вернёт element.text для пустого элемента <sale/>?",
    "o": [
     "Пустую строку",
     "Строку \"sale\"",
     "None",
     "Исключение ParseError"
    ],
    "a": 2,
    "e": "Поэтому безопасно писать (element.text or \"\").strip()."
   },
   {
    "q": "Чем find() отличается от findall()?",
    "o": [
     "find() ищет по атрибуту, findall() — по тегу",
     "find() даёт первый элемент, findall() — список всех",
     "find() ищет в глубину, findall() — среди детей",
     "find() возвращает текст, findall() — элементы"
    ],
    "a": 1,
    "e": "Если ничего не нашлось, find() вернёт None, а findall() — пустой список."
   },
   {
    "q": "Как найти элементы price на любой глубине?",
    "o": [
     "root.findall(\".//price\")",
     "root.findall(\"price\")",
     "root.findall(\"/price\")",
     "root.get(\"price\")"
    ],
    "a": 0,
    "e": "Простое имя ищет только среди прямых детей, а .// — среди всех потомков."
   },
   {
    "q": "Что вернёт book.get(\"lang\"), если такого атрибута нет?",
    "o": [
     "None",
     "Исключение KeyError",
     "Пустую строку",
     "Значение \"ru\""
    ],
    "a": 0,
    "e": "Запасное значение можно передать вторым аргументом: book.get(\"lang\", \"ru\")."
   },
   {
    "q": "Где хранится текст «!» в записи <p>Привет, <b>мир</b>!</p>?",
    "o": [
     "В b.tail",
     "В p.text",
     "В b.text",
     "В p.tail"
    ],
    "a": 0,
    "e": "tail — текст сразу после закрывающего тега элемента. Весь текст целиком даёт itertext()."
   },
   {
    "q": "Почему опасна проверка if element: для найденного элемента?",
    "o": [
     "Она удаляет элемент из дерева",
     "Она работает только для корня",
     "Она вызывает ParseError",
     "Элемент без детей считается ложным"
    ],
    "a": 3,
    "e": "Правильная проверка — if element is not None."
   },
   {
    "q": "Откуда ET.parse(\"file.xml\") узнаёт кодировку файла?",
    "o": [
     "Из объявления <?xml ...?>",
     "Из имени файла",
     "Всегда использует cp1251",
     "Из имени корневого элемента"
    ],
    "a": 0,
    "e": "Поэтому файл лучше передавать по имени или открывать в режиме \"rb\". Без объявления и BOM считается, что это UTF-8."
   }
  ]
 }
]);
