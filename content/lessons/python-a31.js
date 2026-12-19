// Продвинутый Python — блок 17: json, csv, pickle; регулярные выражения re.
addLessons("python-pro", [
  {
    "id": "pya-17-5",
    "body": "## Что мы уже знаем и что нового\nВ уроке про сериализацию (блок 14) вы познакомились с самими идеями: что такое сериализация и десериализация, какие типы JSON умеет хранить, зачем нужны `default` и `object_hook`, почему pickle опасен и как устроен CSV. Теперь разберём эти три модуля стандартной библиотеки **как инструменты**: все важные функции и параметры, классы `JSONEncoder` и `JSONDecoder`, диалекты и режимы кавычек `csv`, протоколы pickle и управление тем, *что именно* pickle сохраняет у объекта.\n\nКороткая памятка, когда что брать:\n\n- `json` — обмен с внешним миром (веб-API, конфиги, файлы для других программ); текст, понятный любому языку;\n- `csv` — таблицы: выгрузки из Excel и баз данных, отчёты, импорт списков;\n- `pickle` — сохранение объектов Python «как есть» для своей же программы (кэш, промежуточные результаты); только для доверенных данных.\n\nВо всех трёх модулях одинаковая схема имён: функция с буквой `s` на конце работает со **строкой** (или байтами), без неё — с **файлом**:\n\n```python\nimport json, pickle\ns = json.dumps({\"a\": 1})        # объект -> str\nobj = json.loads(s)             # str -> объект\n# json.dump(obj, f)  /  json.load(f)        — файл, открытый в текстовом режиме\nb = pickle.dumps([1, 2])        # объект -> bytes\n# pickle.dump(obj, f) / pickle.load(f)      — файл, открытый в режиме \"wb\" / \"rb\"\n```\n\n## json\n### dumps и dump: все параметры\nСигнатура: `json.dumps(obj, *, skipkeys=False, ensure_ascii=True, check_circular=True, allow_nan=True, cls=None, indent=None, separators=None, default=None, sort_keys=False)`. Все параметры передаются только по имени.\n\n- `indent` — отступ для «красивого» вывода: число пробелов или строка (например `\"\\t\"`); `indent=0` вставляет только переносы строк;\n- `separators=(между_элементами, между_ключом_и_значением)` — по умолчанию `(\", \", \": \")`, а при заданном `indent` — `(\",\", \": \")`; самый компактный вариант `(\",\", \":\")`;\n- `sort_keys=True` — ключи по алфавиту: одинаковые данные всегда дают одинаковый текст (удобно для сравнения, хешей, тестов);\n- `ensure_ascii=False` — не превращать кириллицу в `\\uXXXX`;\n- `skipkeys=True` — молча пропускать ключи неподходящих типов (например кортежи) вместо `TypeError`;\n- `allow_nan=False` — бросать `ValueError` на `nan` и `inf` (по стандарту JSON их нет, а Python по умолчанию пишет `NaN`/`Infinity`);\n- `check_circular` — проверка циклических ссылок; при цикле будет `ValueError: Circular reference detected`;\n- `default` и `cls` — для своих типов (ниже).\n\n```python\nimport json\n\ndata = {\"b\": 1, \"a\": [1, 2], \"ключ\": None, (1, 2): \"кортеж\"}\nprint(json.dumps(data, skipkeys=True, ensure_ascii=False, separators=(\",\", \":\")))\n# {\"b\":1,\"a\":[1,2],\"ключ\":null}\n\nprint(json.dumps(float(\"nan\")))         # NaN\ntry:\n    json.dumps([float(\"inf\")], allow_nan=False)\nexcept ValueError:\n    print(\"inf запрещена\")              # inf запрещена\n\nloop = []\nloop.append(loop)\ntry:\n    json.dumps(loop)\nexcept ValueError as e:\n    print(e)                            # Circular reference detected\n```\n\nОсторожно: `sort_keys=True` сравнивает ключи **до** того, как `skipkeys` их отбросит, поэтому смесь строк и кортежей с `sort_keys=True` даст `TypeError`. Ключи словаря в JSON — всегда строки. Числа, `True`, `None` в ключах превращаются в строки (`1` -> `\"1\"`, `True` -> `\"true\"`), и обратно уже не вернутся сами.\n\n### default: функция для «незнакомых» объектов\nЕсли `json` встречает объект, который не умеет записать, он вызывает `default(obj)`. Функция должна вернуть то, что JSON умеет записывать (словарь, список, строку, число), или бросить `TypeError` — так принято сообщать «я тоже не знаю этот тип».\n\n```python\nimport json\nfrom datetime import date\nfrom decimal import Decimal\n\ndef to_json(obj):\n    if isinstance(obj, date):\n        return obj.isoformat()\n    if isinstance(obj, Decimal):\n        return str(obj)\n    if isinstance(obj, set):\n        return sorted(obj)\n    raise TypeError(f\"не умею сериализовать {type(obj).__name__}\")\n\norder = {\"day\": date(2024, 5, 1), \"sum\": Decimal(\"10.50\"), \"tags\": {\"b\", \"a\"}}\nprint(json.dumps(order, default=to_json))\n# {\"day\": \"2024-05-01\", \"sum\": \"10.50\", \"tags\": [\"a\", \"b\"]}\n```\n\nВажно: `default` вызывается **только** для неизвестных типов. Подменить запись `int`, `str`, `list` или `dict` через `default` нельзя.\n\n### cls: свой JSONEncoder\nТот же приём оформляют классом: наследуют `json.JSONEncoder` и переопределяют метод `default(self, obj)`. Для «чужих» типов вызывают `super().default(obj)` — он и бросит стандартный `TypeError`. Класс передают параметром `cls=`.\n\n```python\nimport json\nfrom datetime import date\n\nclass AppEncoder(json.JSONEncoder):\n    def default(self, obj):\n        if isinstance(obj, date):\n            return {\"__date__\": obj.isoformat()}\n        if isinstance(obj, complex):\n            return [obj.real, obj.imag]\n        return super().default(obj)\n\nprint(json.dumps({\"d\": date(2024, 1, 2), \"z\": 1 + 2j}, cls=AppEncoder))\n# {\"d\": {\"__date__\": \"2024-01-02\"}, \"z\": [1.0, 2.0]}\n\nenc = AppEncoder(indent=None, sort_keys=True)   # те же параметры, что у dumps\nprint(enc.encode({\"b\": 2, \"a\": 1}))             # {\"a\": 1, \"b\": 2}\n```\n\nКласс удобнее функции, когда кодировщик используется во многих местах проекта или ему нужны свои настройки (их можно принять в `__init__` и передать остальное в `super().__init__(**kwargs)`). У кодировщика есть метод `iterencode(obj)` — генератор, выдающий JSON кусочками: так большой документ пишут в файл, не собирая огромную строку в памяти (именно так работает `json.dump`).\n\n### loads и load: все параметры\nСигнатура: `json.loads(s, *, cls=None, object_hook=None, parse_float=None, parse_int=None, parse_constant=None, object_pairs_hook=None)`. `s` может быть `str`, `bytes` или `bytearray` (байты в UTF-8/16/32).\n\n- `object_hook(d)` — вызывается для **каждого** разобранного JSON-объекта (словаря), начиная с самых вложенных; что вернёт функция — то и окажется в результате;\n- `object_pairs_hook(pairs)` — то же, но получает **список пар** `(ключ, значение)` в порядке из текста; позволяет, например, заметить повторяющиеся ключи (обычный `dict` молча оставит последний);\n- `parse_float`, `parse_int` — функции, которым передаётся **строка** с числом;\n- `parse_constant` — вызывается для `NaN`, `Infinity`, `-Infinity`.\n\n```python\nimport json\n\ndef tag_hook(d):\n    if \"__date__\" in d:\n        from datetime import date\n        return date.fromisoformat(d[\"__date__\"])\n    return d\n\nobj = json.loads('{\"d\": {\"__date__\": \"2024-01-02\"}, \"n\": 1}', object_hook=tag_hook)\nprint(obj[\"d\"].year, obj[\"n\"])      # 2024 1\n\ndef no_duplicates(pairs):\n    result = {}\n    for key, value in pairs:\n        if key in result:\n            raise ValueError(f\"повтор ключа {key!r}\")\n        result[key] = value\n    return result\n\nprint(json.loads('{\"a\": 1, \"a\": 2}'))                 # {'a': 2}\ntry:\n    json.loads('{\"a\": 1, \"a\": 2}', object_pairs_hook=no_duplicates)\nexcept ValueError as e:\n    print(e)                                          # повтор ключа 'a'\n\ndef reject(name):\n    raise ValueError(f\"константа {name} запрещена\")\n\ntry:\n    json.loads(\"[1, NaN]\", parse_constant=reject)\nexcept ValueError as e:\n    print(e)                                          # константа NaN запрещена\n```\n\nЕсли заданы оба хука, `object_pairs_hook` важнее, `object_hook` не вызывается.\n\n### JSONDecoder и raw_decode\n`json.JSONDecoder` — класс, который стоит за `loads`; параметр `cls=` позволяет подставить наследника. Полезный метод декодера — `raw_decode(s, idx=0)`: он разбирает **одно** JSON-значение, начиная с позиции `idx`, и возвращает пару `(значение, позиция_конца)`. Остаток строки он не трогает, поэтому так можно читать несколько JSON-значений, записанных подряд:\n\n```python\nimport json\n\ndec = json.JSONDecoder()\ntext = '{\"a\": 1} [2, 3] \"x\"'\npos = 0\nwhile pos < len(text):\n    while text[pos] == \" \":           # raw_decode не пропускает пробелы в начале\n        pos += 1\n    value, pos = dec.raw_decode(text, pos)\n    print(value)\n# {'a': 1}\n# [2, 3]\n# x\n```\n\nЧастый формат логов — **JSON Lines** (`.jsonl`): по одному JSON-объекту на строку. Читается он просто: `for line in f: rec = json.loads(line)`.\n\n### JSONDecodeError\nОшибка разбора — `json.JSONDecodeError`, наследник `ValueError`. У неё есть атрибуты `msg` (что не так), `pos` (позиция символа), `lineno` и `colno` (строка и столбец, с единицы) — по ним удобно показать пользователю место ошибки в большом файле.\n\n```python\nimport json\n\ntry:\n    json.loads('{\\n  \"a\": 1,\\n  \"b\": }')\nexcept json.JSONDecodeError as e:\n    print(e.lineno, e.colno, e.pos)    # 3 8 19\n```\n\nИз командной строки JSON можно проверить и отформатировать модулем `json.tool`: `python -m json.tool data.json` (или `--sort-keys`, `--indent 2`).\n\n## csv\n### reader и writer подробно\n`csv.reader(iterable, dialect=\"excel\", **fmtparams)` принимает любой итерируемый объект строк (файл, список строк, `io.StringIO`) и выдаёт списки полей. `csv.writer(fileobj, ...)` пишет строки методами `writerow(row)` и `writerows(rows)`.\n\nФайлы для `csv` всегда открывают с `newline=\"\"`: модуль сам разбирается с переносами строк, в том числе внутри полей в кавычках.\n\n```python\nimport csv\n\nwith open(\"out.csv\", \"w\", newline=\"\", encoding=\"utf-8\") as f:\n    w = csv.writer(f)\n    w.writerows([[\"id\", \"name\"], [1, \"Анна\"], [2, \"Борис\"]])\nwith open(\"out.csv\", newline=\"\", encoding=\"utf-8\") as f:\n    r = csv.reader(f)\n    for row in r:\n        print(r.line_num, row)\n# 1 ['id', 'name']\n# 2 ['1', 'Анна']\n# 3 ['2', 'Борис']\n```\n\nУ reader есть атрибут `line_num` — номер **физической** строки исходника, прочитанной последней (поле с переносом внутри кавычек занимает несколько строк). Его удобно выводить в сообщениях об ошибках. `writer.writerow` возвращает результат метода `write` файла — обычно число записанных символов. `None` записывается как пустая строка, числа — через `str()`.\n\n### Параметры формата\nЛюбой параметр диалекта можно передать прямо в `reader`/`writer`:\n\n- `delimiter` — разделитель полей (`\",\"`, `\";\"`, `\"\\t\"`, `\"|\"`), ровно один символ;\n- `quotechar` — символ кавычки, по умолчанию `\"`;\n- `doublequote` — кавычка внутри поля записывается удвоенной (`\"\"`), по умолчанию `True`;\n- `escapechar` — символ экранирования (например `\"\\\\\"`), если `doublequote=False` или `quoting=QUOTE_NONE`;\n- `skipinitialspace=True` — игнорировать пробелы сразу после разделителя (`a, b, c`);\n- `lineterminator` — конец строки при **записи**, по умолчанию `\"\\r\\n\"` (reader понимает любые переносы);\n- `strict=True` — бросать `csv.Error` на некорректном CSV вместо «как-нибудь» разобрать;\n- `quoting` — когда брать поля в кавычки (следующий раздел).\n\n```python\nimport csv\n\nrows = ['a; b ;\"c;d\"', '1; 2 ;3']\nfor row in csv.reader(rows, delimiter=\";\", skipinitialspace=True):\n    print(row)\n# ['a', 'b ', 'c;d']\n# ['1', '2 ', '3']\n```\n\nОбратите внимание: `skipinitialspace` убирает пробелы только **после** разделителя, хвостовой пробел в `'b '` остаётся — его снимают `strip()`.\n\n### Режимы кавычек quoting\nКонстанты модуля `csv`:\n\n- `QUOTE_MINIMAL` (по умолчанию) — кавычки только там, где без них нельзя: поле содержит разделитель, кавычку или перенос строки;\n- `QUOTE_ALL` — все поля в кавычках;\n- `QUOTE_NONNUMERIC` — writer берёт в кавычки все **не числа**; reader превращает все поля **без кавычек** в `float`;\n- `QUOTE_NONE` — никогда не ставить кавычки; спецсимволы экранируются `escapechar` (без него — `csv.Error`);\n- `QUOTE_STRINGS` и `QUOTE_NOTNULL` (с Python 3.12) — в кавычки только строки / всё, кроме `None`.\n\n```python\nimport csv, io\n\ndef show(**kw):\n    buf = io.StringIO()\n    csv.writer(buf, lineterminator=\"\\n\", **kw).writerow([\"Анна\", 5, 2.5, \"a,b\", None])\n    print(buf.getvalue(), end=\"\")\n\nshow()                                  # Анна,5,2.5,\"a,b\",\nshow(quoting=csv.QUOTE_ALL)             # \"Анна\",\"5\",\"2.5\",\"a,b\",\"\"\nshow(quoting=csv.QUOTE_NONNUMERIC)      # \"Анна\",5,2.5,\"a,b\",\"\"\nshow(quoting=csv.QUOTE_NONE, escapechar=\"\\\\\")   # Анна,5,2.5,a\\,b,\n\nfor row in csv.reader(['\"x\",1,2.5'], quoting=csv.QUOTE_NONNUMERIC):\n    print(row)                          # ['x', 1.0, 2.5]\n```\n\n`QUOTE_NONNUMERIC` при чтении — быстрый способ получить числа без ручного `float()`, но если поле без кавычек окажется не числом, будет `ValueError`.\n\n### DictReader\n`csv.DictReader(f, fieldnames=None, restkey=None, restval=None, dialect=\"excel\", ...)` выдаёт каждую строку как словарь `{заголовок: значение}`.\n\n- если `fieldnames` не задан, имена берутся из первой строки; прочитать их можно атрибутом `reader.fieldnames`;\n- если в строке **больше** полей, чем заголовков, лишние значения собираются в список под ключом `restkey` (по умолчанию ключ `None`);\n- если **меньше** — недостающие получают значение `restval` (по умолчанию `None`);\n- полностью пустые строки пропускаются.\n\n```python\nimport csv\n\nlines = [\"name,age\", \"Анна,30\", \"Борис\", \"Вера,25,лишнее,ещё\"]\nr = csv.DictReader(lines, restkey=\"extra\", restval=\"?\")\nprint(r.fieldnames)                 # ['name', 'age']\nfor rec in r:\n    print(rec)\n# {'name': 'Анна', 'age': '30'}\n# {'name': 'Борис', 'age': '?'}\n# {'name': 'Вера', 'age': '25', 'extra': ['лишнее', 'ещё']}\n\nno_header = [\"1,Анна\", \"2,Борис\"]\nfor rec in csv.DictReader(no_header, fieldnames=[\"id\", \"name\"]):\n    print(rec[\"id\"], rec[\"name\"])\n# 1 Анна\n# 2 Борис\n```\n\n### DictWriter\n`csv.DictWriter(f, fieldnames, restval=\"\", extrasaction=\"raise\", ...)` пишет словари. Список `fieldnames` обязателен — он задаёт **порядок столбцов**.\n\n- `writeheader()` — записать строку заголовков;\n- `restval` — что писать, если ключа нет в словаре;\n- `extrasaction=\"raise\"` (по умолчанию) — ключ, которого нет в `fieldnames`, вызывает `ValueError`; `\"ignore\"` — лишние ключи молча отбрасываются.\n\n```python\nimport csv, io\n\nbuf = io.StringIO()\nw = csv.DictWriter(buf, fieldnames=[\"name\", \"city\"], restval=\"-\",\n                   extrasaction=\"ignore\", lineterminator=\"\\n\")\nw.writeheader()\nw.writerow({\"name\": \"Анна\", \"city\": \"Пермь\", \"age\": 30})\nw.writerows([{\"name\": \"Борис\"}])\nprint(buf.getvalue(), end=\"\")\n# name,city\n# Анна,Пермь\n# Борис,-\n```\n\n### Диалекты\n**Диалект** — набор параметров формата под одним именем. Встроенные: `\"excel\"` (запятая, `\\r\\n`), `\"excel-tab\"` (табуляция), `\"unix\"` (`\\n` и `QUOTE_ALL`). Свой диалект регистрируют функцией `csv.register_dialect(имя, **параметры)` или классом-наследником `csv.Dialect` и дальше указывают по имени.\n\n```python\nimport csv, io\n\ncsv.register_dialect(\"semi\", delimiter=\";\", quoting=csv.QUOTE_MINIMAL, lineterminator=\"\\n\")\nprint(sorted(csv.list_dialects()))      # ['excel', 'excel-tab', 'semi', 'unix']\n\nbuf = io.StringIO()\ncsv.writer(buf, dialect=\"semi\").writerow([\"Анна\", \"1;2\"])\nprint(buf.getvalue(), end=\"\")           # Анна;\"1;2\"\nd = csv.get_dialect(\"semi\")\nprint(repr(d.delimiter))                # ';'\ncsv.unregister_dialect(\"semi\")          # реестр общий для всей программы — убираем за собой\n\nclass Pipe(csv.Dialect):\n    delimiter = \"|\"\n    quotechar = '\"'\n    quoting = csv.QUOTE_MINIMAL\n    lineterminator = \"\\n\"\n    doublequote = True\n    skipinitialspace = False\n\nprint(list(csv.reader([\"a|b|c\"], dialect=Pipe)))   # [['a', 'b', 'c']]\n```\n\nПараметры, переданные рядом с `dialect=`, перекрывают параметры диалекта: `csv.reader(f, dialect=\"excel\", delimiter=\";\")`.\n\n### Sniffer: угадать формат\n`csv.Sniffer().sniff(sample, delimiters=None)` анализирует кусок текста и возвращает класс диалекта с найденным разделителем и кавычками; `has_header(sample)` пытается угадать, есть ли строка заголовков. Это эвристика: на коротких или странных данных она ошибается, поэтому лучше ограничить выбор параметром `delimiters`.\n\n```python\nimport csv\n\nsample = \"name;city\\nАнна;Пермь\\nБорис;Тула\\n\"\ndialect = csv.Sniffer().sniff(sample, delimiters=\";,\\t\")\nprint(repr(dialect.delimiter))          # ';'\nprint(list(csv.reader(sample.splitlines(), dialect)))\n# [['name', 'city'], ['Анна', 'Пермь'], ['Борис', 'Тула']]\n```\n\n### Ошибки и ограничения\n- Некорректный CSV в режиме `strict=True` (или, например, `QUOTE_NONE` без `escapechar` при записи спецсимвола) вызывает `csv.Error`.\n- Очень длинное поле (больше `csv.field_size_limit()`, по умолчанию 131072 символа) тоже вызывает `csv.Error`; лимит можно поднять вызовом `csv.field_size_limit(новое_значение)`.\n- CSV не знает типов: все значения — строки (кроме `QUOTE_NONNUMERIC`), преобразуйте их сами.\n- Excel в русской локали ждёт `;` и иногда кодировку с BOM — для него пишут `encoding=\"utf-8-sig\"`.\n\n## pickle\n### Протоколы\nПротокол — версия двоичного формата pickle. Чем новее, тем компактнее и быстрее:\n\n- 0 — «текстовый» (печатаемые символы), самый старый;\n- 1 — старый двоичный;\n- 2 — Python 2.3+, эффективные классы нового стиля;\n- 3 — Python 3.0+, явная поддержка `bytes`;\n- 4 — Python 3.4+, очень большие объекты, больше типов;\n- 5 — Python 3.8+, внеполосные буферы (большие массивы данных без лишних копий).\n\n`pickle.DEFAULT_PROTOCOL` — протокол по умолчанию (в современных версиях 5), `pickle.HIGHEST_PROTOCOL` — самый новый из известных. Протокол задают параметром: `pickle.dumps(obj, protocol=2)`. **При чтении протокол указывать не нужно** — он записан в самих данных: начиная со 2-го протокола поток начинается байтом `0x80` и номером протокола.\n\n```python\nimport pickle\n\ndata = {\"a\": [1, 2, 3]}\nfor p in range(pickle.HIGHEST_PROTOCOL + 1):\n    raw = pickle.dumps(data, protocol=p)\n    print(p, raw[:2], pickle.loads(raw) == data)\n# 0 b'(d' True\n# 1 b'}q' True\n# 2 b'\\x80\\x02' True\n# 3 b'\\x80\\x03' True\n# 4 b'\\x80\\x04' True\n# 5 b'\\x80\\x05' True\n```\n\nСтарый протокол выбирают, только если данные должна прочитать более старая версия Python.\n\n### Pickler и Unpickler\n`pickle.dumps`/`loads` — сокращения для классов `pickle.Pickler(file, protocol)` и `pickle.Unpickler(file)`. Классы нужны, когда хочется подправить поведение. Например, в один файл можно записать **несколько** объектов подряд и прочитать их по очереди, пока не закончится файл (`EOFError`):\n\n```python\nimport pickle, io\n\nbuf = io.BytesIO()                 # двоичный «файл» в памяти, как StringIO для байтов\nfor item in [\"первый\", {\"n\": 2}, [3]]:\n    pickle.dump(item, buf)\nbuf.seek(0)                        # вернуться в начало\nwhile True:\n    try:\n        print(pickle.load(buf))\n    except EOFError:\n        break\n# первый\n# {'n': 2}\n# [3]\n```\n\n### Как pickle находит класс\nДля экземпляра вашего класса pickle сохраняет **имя модуля и имя класса** (`__module__` и `__qualname__`) и словарь атрибутов. При загрузке он импортирует модуль, берёт из него класс по имени, создаёт объект **без вызова `__init__`** и восстанавливает атрибуты. Отсюда правила:\n\n- функции и классы должны быть определены на верхнем уровне модуля (lambda, вложенные функции и классы внутри функций не сохраняются);\n- после переименования или переноса класса старые данные перестанут загружаться;\n- если программу выполняют через `exec` (так работает тренажёр в этом курсе), её классы не попадают в настоящий модуль `__main__`, и pickle их не найдёт: `PicklingError: ... attribute lookup Point on __main__ failed`. В задачах урока класс временно регистрируют в модуле `__main__` и убирают в конце:\n\n```python\nimport pickle, __main__\n\nclass Point:\n    def __init__(self, x, y):\n        self.x, self.y = x, y\n\n__main__.Point = Point          # в обычном скрипте эта строка ничего не меняет\ntry:\n    p = pickle.loads(pickle.dumps(Point(1, 2)))\n    print(p.x, p.y)             # 1 2\nfinally:\n    del __main__.Point          # уборка: не оставлять следов в общем модуле\n```\n\n### __getstate__ и __setstate__\nПо умолчанию pickle сохраняет весь `obj.__dict__`. Это не всегда правильно: у объекта может быть открытый файл, соединение, блокировка, кэш, который не нужно (или нельзя) сохранять. Тогда класс определяет:\n\n- `__getstate__(self)` — возвращает то, что будет сохранено (обычно копию словаря без лишних полей);\n- `__setstate__(self, state)` — получает это при загрузке и восстанавливает объект (в том числе пересоздаёт выброшенные поля).\n\n```python\nimport pickle, __main__\n\nclass Report:\n    def __init__(self, title):\n        self.title = title\n        self.cache = {}            # кэш не нужен в файле\n        self.version = 2\n\n    def __getstate__(self):\n        state = self.__dict__.copy()\n        del state[\"cache\"]\n        return state\n\n    def __setstate__(self, state):\n        state.setdefault(\"version\", 1)   # старые сохранения без version\n        self.__dict__.update(state)\n        self.cache = {}\n\n__main__.Report = Report\ntry:\n    r = Report(\"Итоги\")\n    r.cache[\"x\"] = 42\n    back = pickle.loads(pickle.dumps(r))\n    print(back.title, back.cache, back.version)   # Итоги {} 2\nfinally:\n    del __main__.Report\n```\n\n`__setstate__` — место для **миграции**: если в новой версии класса появилось поле, старые сохранения его не содержат, и метод подставляет значение по умолчанию. Начиная с Python 3.11 у всех объектов есть стандартный `object.__getstate__`, поэтому `super().__getstate__()` тоже работает.\n\n### __reduce__: как пересоздать объект\nСамый общий механизм — метод `__reduce__(self)`. Он возвращает кортеж `(вызываемый_объект, аргументы)`: при загрузке pickle вызовет `вызываемый_объект(*аргументы)`. Так сохраняют объекты, которым обязательно нужен `__init__` (например, чтобы пересчитать производные поля). Именно этот механизм делает pickle опасным: «вызываемым объектом» в подготовленных данных может оказаться что угодно, например функция запуска команд ОС.\n\n```python\nclass Temperature:\n    def __init__(self, celsius):\n        self.celsius = celsius\n        self.fahrenheit = celsius * 9 / 5 + 32\n\n    def __reduce__(self):\n        return (Temperature, (self.celsius,))   # при загрузке: Temperature(celsius)\n```\n\n### Что не сериализуется и копирование\n- lambda, генераторы, открытые файлы, сокеты, потоки, блокировки — `TypeError`/`PicklingError`/`AttributeError`;\n- рекурсивные структуры и общие ссылки сохраняются правильно (pickle запоминает уже записанные объекты);\n- `pickle.loads(pickle.dumps(obj))` даёт **глубокую копию** объекта — старый приём, хотя для копирования есть специальный модуль `copy`.\n\n### Безопасность ещё раз\n`pickle.load` на чужих данных — выполнение чужого кода. Если данные приходят по сети, от пользователя или из общего хранилища, выбирайте JSON. Если pickle всё же неизбежен, подписывайте данные (`hmac`) и проверяйте подпись **до** загрузки, либо ограничивайте разрешённые классы, переопределив `Unpickler.find_class(module, name)` — его вызывают для каждого класса или функции, которые нужно найти по имени:\n\n```python\nimport pickle, io\n\nclass SafeUnpickler(pickle.Unpickler):\n    def find_class(self, module, name):\n        if (module, name) in {(\"builtins\", \"complex\"), (\"builtins\", \"range\")}:\n            return super().find_class(module, name)\n        raise pickle.UnpicklingError(f\"запрещено: {module}.{name}\")\n\ndef safe_loads(raw):\n    return SafeUnpickler(io.BytesIO(raw)).load()\n\nprint(safe_loads(pickle.dumps(range(3))))            # range(0, 3)\nprint(safe_loads(pickle.dumps({1, 2})))              # {1, 2} — set, list, dict записываются\n                                                     # без find_class, их можно не разрешать\ntry:\n    safe_loads(pickle.dumps(print))\nexcept pickle.UnpicklingError as e:\n    print(e)                                          # запрещено: builtins.print\n```\n\n## Типичные ошибки\n- Путать `dump`/`dumps` и `load`/`loads`: функции с `s` работают со строками и байтами, без `s` — с файлами.\n- Забывать `newline=\"\"` при открытии CSV-файла (пустые строки в Windows, сломанные поля с переносами).\n- Ждать от CSV чисел: все поля — строки.\n- В `default`/`JSONEncoder.default` возвращать `None` для неизвестного типа вместо `TypeError` — ошибка тихо превратится в `null`.\n- Открывать pickle-файлы в текстовом режиме (`\"w\"` вместо `\"wb\"`).\n- Хранить pickle как долговременный формат: переименовали класс — данные не читаются.\n- Загружать pickle из ненадёжного источника.\n\n## Итоги\n- `json`: `dumps`/`dump` (`indent`, `separators`, `sort_keys`, `ensure_ascii`, `skipkeys`, `allow_nan`, `default`, `cls`), `JSONEncoder.default` и `iterencode`, `loads`/`load` (`object_hook`, `object_pairs_hook`, `parse_float`, `parse_int`, `parse_constant`), `JSONDecoder.raw_decode`, `JSONDecodeError` с `pos`/`lineno`/`colno`.\n- `csv`: `reader`/`writer` и `line_num`, параметры формата, `quoting` (`QUOTE_MINIMAL`, `QUOTE_ALL`, `QUOTE_NONNUMERIC`, `QUOTE_NONE`), `DictReader` (`fieldnames`, `restkey`, `restval`), `DictWriter` (`writeheader`, `restval`, `extrasaction`), диалекты (`register_dialect`, `csv.Dialect`), `Sniffer`.\n- `pickle`: протоколы 0–5, `Pickler`/`Unpickler`, несколько объектов в одном файле, поиск класса по имени, `__getstate__`/`__setstate__`, `__reduce__`, `find_class` для ограничения загрузки.",
    "tasks": [
      {
        "q": "Выведите JSON-объект в двух видах: «красиво» — с отступом из n пробелов и ключами по алфавиту, и максимально компактно — без пробелов после запятых и двоеточий, тоже с ключами по алфавиту. Кириллицу не экранируйте.\n\nВходные данные:\nДве строки:\n1) корректный JSON-объект в одну строку;\n2) целое число n — размер отступа (от 1 до 4).\n\nВыходные данные:\nСначала объект с отступом n (несколько строк, как его выводит json.dumps с indent=n), затем одна строка — компактная запись.",
        "lang": "python",
        "solution": "import json\n\ndata = json.loads(input())\nn = int(input())\nprint(json.dumps(data, indent=n, sort_keys=True, ensure_ascii=False))\nprint(json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(\",\", \":\")))",
        "method": "indent задаёт отступ и включает переносы строк, sort_keys упорядочивает ключи на всех уровнях вложенности. Для компактной записи нужен separators=(\",\", \":\"): по умолчанию после запятой и двоеточия стоят пробелы. ensure_ascii=False оставляет русские буквы как есть. Пустые список и словарь даже с отступом печатаются как [] и {}.",
        "tests": [
          {
            "input": "{\"name\": \"Анна\", \"skills\": [\"python\", \"sql\"], \"age\": 30}\n2",
            "expected": "{\n  \"age\": 30,\n  \"name\": \"Анна\",\n  \"skills\": [\n    \"python\",\n    \"sql\"\n  ]\n}\n{\"age\":30,\"name\":\"Анна\",\"skills\":[\"python\",\"sql\"]}"
          },
          {
            "input": "{\"b\": {\"y\": 1, \"x\": [true, null]}, \"a\": \"текст\"}\n4",
            "expected": "{\n    \"a\": \"текст\",\n    \"b\": {\n        \"x\": [\n            true,\n            null\n        ],\n        \"y\": 1\n    }\n}\n{\"a\":\"текст\",\"b\":{\"x\":[true,null],\"y\":1}}"
          },
          {
            "input": "{\"z\": [], \"k\": {}}\n1",
            "expected": "{\n \"k\": {},\n \"z\": []\n}\n{\"k\":{},\"z\":[]}"
          }
        ]
      },
      {
        "q": "Напишите класс-кодировщик ShopEncoder — наследник json.JSONEncoder, который умеет записывать даты (date) строкой ISO, десятичные числа (Decimal) строкой, а множества — отсортированным списком. Для остальных неизвестных типов вызывайте super().default(obj). Соберите из входных строк заказ и выведите его через json.dumps(..., cls=ShopEncoder, ensure_ascii=False).\n\nВходные данные:\nТри строки:\n1) дата заказа в формате ГГГГ-ММ-ДД;\n2) сумма — десятичное число с точкой (например 199.90);\n3) метки заказа — слова через пробел (могут повторяться).\n\nВыходные данные:\nОдна строка — JSON-объект с ключами в порядке date, total, tags, weekday, где weekday — номер дня недели (date.weekday(), 0 — понедельник), а tags — список различных меток по алфавиту.",
        "lang": "python",
        "solution": "import json\nfrom datetime import date\nfrom decimal import Decimal\n\nclass ShopEncoder(json.JSONEncoder):\n    def default(self, obj):\n        if isinstance(obj, date):\n            return obj.isoformat()\n        if isinstance(obj, Decimal):\n            return str(obj)\n        if isinstance(obj, set):\n            return sorted(obj)\n        return super().default(obj)\n\nd = date.fromisoformat(input())\ntotal = Decimal(input())\ntags = set(input().split())\norder = {\"date\": d, \"total\": total, \"tags\": tags, \"weekday\": d.weekday()}\nprint(json.dumps(order, cls=ShopEncoder, ensure_ascii=False))",
        "method": "json вызывает метод default только для объектов, которые сам не умеет записывать: date, Decimal и set. Вернуть нужно значение, понятное JSON, — строку или список. Целое число weekday кодировщик записывает сам. Decimal записываем строкой, чтобы не потерять точность (199.90 так и останется 199.90). super().default(obj) для остальных типов бросит стандартный TypeError.",
        "tests": [
          {
            "input": "2024-05-01\n199.90\nсрочно подарок срочно",
            "expected": "{\"date\": \"2024-05-01\", \"total\": \"199.90\", \"tags\": [\"подарок\", \"срочно\"], \"weekday\": 2}"
          },
          {
            "input": "2023-12-31\n0.50\nb a c a",
            "expected": "{\"date\": \"2023-12-31\", \"total\": \"0.50\", \"tags\": [\"a\", \"b\", \"c\"], \"weekday\": 6}"
          },
          {
            "input": "2025-02-14\n1000\nцветы",
            "expected": "{\"date\": \"2025-02-14\", \"total\": \"1000\", \"tags\": [\"цветы\"], \"weekday\": 4}"
          }
        ]
      },
      {
        "q": "В JSON-тексте один и тот же ключ может встретиться в объекте несколько раз — обычный json.loads молча оставляет последнее значение. С помощью object_pairs_hook найдите все такие повторы во всех объектах (включая вложенные).\n\nВходные данные:\nОдна строка — корректный JSON (объект или массив).\n\nВыходные данные:\nЕсли повторов нет — одна строка «Повторов нет». Иначе — по одной строке на каждый повтор в формате «ключ: старое -> новое», где значения записаны через json.dumps (с ensure_ascii=False), в том порядке, в котором json разбирает объекты (вложенные раньше внешних, внутри объекта — слева направо). Последней строкой выведите итоговый результат json.loads без хука (через json.dumps с ensure_ascii=False).",
        "lang": "python",
        "solution": "import json\n\ntext = input()\nfound = []\n\ndef hook(pairs):\n    result = {}\n    for key, value in pairs:\n        if key in result:\n            old = json.dumps(result[key], ensure_ascii=False)\n            new = json.dumps(value, ensure_ascii=False)\n            found.append(f\"{key}: {old} -> {new}\")\n        result[key] = value\n    return result\n\njson.loads(text, object_pairs_hook=hook)\nif found:\n    for line in found:\n        print(line)\nelse:\n    print(\"Повторов нет\")\nprint(json.dumps(json.loads(text), ensure_ascii=False))",
        "method": "object_pairs_hook получает список пар (ключ, значение) в том порядке, в котором они стоят в тексте, ещё до того, как из них сделан словарь, — поэтому только здесь повтор и можно заметить. Хук вызывается для каждого объекта, начиная с самых вложенных; что он вернёт, то и встанет на место объекта. Найденные повторы копим во внешнем списке.",
        "tests": [
          {
            "input": "{\"a\": 1, \"b\": 2, \"a\": 3}",
            "expected": "a: 1 -> 3\n{\"a\": 3, \"b\": 2}"
          },
          {
            "input": "{\"user\": {\"name\": \"Анна\", \"name\": \"Вера\"}, \"id\": 1, \"id\": \"x\", \"id\": null}",
            "expected": "name: \"Анна\" -> \"Вера\"\nid: 1 -> \"x\"\nid: \"x\" -> null\n{\"user\": {\"name\": \"Вера\"}, \"id\": null}"
          },
          {
            "input": "[{\"x\": 1}, {\"y\": [1, {\"x\": 2}]}]",
            "expected": "Повторов нет\n[{\"x\": 1}, {\"y\": [1, {\"x\": 2}]}]"
          }
        ]
      },
      {
        "q": "В строке записано несколько JSON-значений подряд, разделённых пробелами (как в потоке сообщений). Разберите их по очереди методом raw_decode объекта json.JSONDecoder. Если очередное значение разобрать не удалось, сообщите позицию ошибки и остановитесь.\n\nВходные данные:\nОдна непустая строка — JSON-значения через один или несколько пробелов.\n\nВыходные данные:\nДля каждого успешно разобранного значения — строка «тип: значение», где тип — имя типа Python (dict, list, str, int, float, bool, NoneType), а значение — снова записанное через json.dumps(..., ensure_ascii=False). Если встретилась ошибка — строка «Ошибка в позиции P» (P — атрибут pos исключения json.JSONDecodeError, отсчёт с нуля от начала всей строки), после чего разбор прекращается. Последняя строка — «Всего: K», где K — число успешно разобранных значений.",
        "lang": "python",
        "solution": "import json\n\ntext = input()\ndec = json.JSONDecoder()\npos = 0\ncount = 0\nwhile True:\n    while pos < len(text) and text[pos] == \" \":\n        pos += 1\n    if pos >= len(text):\n        break\n    try:\n        value, pos = dec.raw_decode(text, pos)\n    except json.JSONDecodeError as e:\n        print(f\"Ошибка в позиции {e.pos}\")\n        break\n    count += 1\n    print(f\"{type(value).__name__}: {json.dumps(value, ensure_ascii=False)}\")\nprint(f\"Всего: {count}\")",
        "method": "raw_decode(s, idx) разбирает одно значение начиная с позиции idx и возвращает пару (значение, позиция сразу после него), не трогая остаток строки. Пробелы перед значением он не пропускает, поэтому их пропускаем сами. Позиция в JSONDecodeError считается от начала всей строки, а не от idx, — это удобно для сообщения об ошибке.",
        "tests": [
          {
            "input": "{\"a\": 1} [1, 2]  \"привет\" 3.5 true null",
            "expected": "dict: {\"a\": 1}\nlist: [1, 2]\nstr: \"привет\"\nfloat: 3.5\nbool: true\nNoneType: null\nВсего: 6"
          },
          {
            "input": "1 2 {\"x\": } 4",
            "expected": "int: 1\nint: 2\nОшибка в позиции 10\nВсего: 2"
          },
          {
            "input": "[[]]   {}   7",
            "expected": "list: [[]]\ndict: {}\nint: 7\nВсего: 3"
          }
        ]
      },
      {
        "q": "Таблица сотрудников в CSV может быть «кривой»: в некоторых строках не хватает полей, в некоторых есть лишние. Прочитайте её через csv.DictReader с restkey=\"extra\" и restval=\"\" и выведите отчёт.\n\nВходные данные:\nВ первой строке — заголовок CSV (названия столбцов через запятую), во второй — целое число n (от 1 до 10), далее n строк CSV-данных (поля могут быть в кавычках и содержать запятые).\n\nВыходные данные:\nДля каждой строки данных — одна строка: значения всех столбцов заголовка через « | » (пустое значение выводите как «-»), а если были лишние поля — в конце « + лишние: » и лишние значения через запятую без пробелов. Последняя строка — «Столбцы: » и названия столбцов из атрибута fieldnames через запятую.",
        "lang": "python",
        "solution": "import csv\n\nheader = input()\nn = int(input())\nlines = [header] + [input() for _ in range(n)]\nreader = csv.DictReader(lines, restkey=\"extra\", restval=\"\")\nfor rec in reader:\n    parts = [rec[name] or \"-\" for name in reader.fieldnames]\n    line = \" | \".join(parts)\n    if \"extra\" in rec:\n        line += \" + лишние: \" + \",\".join(rec[\"extra\"])\n    print(line)\nprint(\"Столбцы: \" + \",\".join(reader.fieldnames))",
        "method": "Если в строке меньше полей, чем в заголовке, недостающие получают restval (здесь пустую строку, которую печатаем как «-»). Если больше — лишние значения складываются списком под ключом restkey. Атрибут fieldnames хранит имена из первой строки и сохраняет порядок столбцов. Кавычки и удвоенные кавычки внутри поля модуль csv снимает сам.",
        "tests": [
          {
            "input": "name,city,age\n3\nАнна,Пермь,30\n\"Иванов, Пётр\",Москва\nВера,Тула,25,лишнее,ещё",
            "expected": "Анна | Пермь | 30\nИванов, Пётр | Москва | -\nВера | Тула | 25 + лишние: лишнее,ещё\nСтолбцы: name,city,age"
          },
          {
            "input": "id,title\n2\n1\n2,\"Книга \"\"Python\"\"\",x",
            "expected": "1 | -\n2 | Книга \"Python\" + лишние: x\nСтолбцы: id,title"
          },
          {
            "input": "a,b,c,d\n1\n1,2,3,4",
            "expected": "1 | 2 | 3 | 4\nСтолбцы: a,b,c,d"
          }
        ]
      },
      {
        "q": "Запишите таблицу в CSV в заданном режиме кавычек модуля csv. Значения, состоящие только из цифр, перед записью превратите в int, остальные оставьте строками.\n\nВходные данные:\nВ первой строке — режим: MINIMAL, ALL, NONNUMERIC или NONE. Во второй — целое число n (от 1 до 5). Далее n строк, в каждой — поля строки таблицы, разделённые символом «|» (поля могут содержать запятые и кавычки).\n\nВыходные данные:\nn строк CSV, записанных csv.writer с разделителем «,», lineterminator=\"\\n\" и quoting=csv.QUOTE_<режим>; для режима NONE задайте escapechar=\"\\\\\" (обратная косая черта).",
        "lang": "python",
        "solution": "import csv, io\n\nmode = input()\nn = int(input())\nrows = []\nfor _ in range(n):\n    row = []\n    for field in input().split(\"|\"):\n        row.append(int(field) if field.isdigit() else field)\n    rows.append(row)\n\nquoting = getattr(csv, \"QUOTE_\" + mode)\nextra = {\"escapechar\": \"\\\\\"} if mode == \"NONE\" else {}\nbuf = io.StringIO()\nwriter = csv.writer(buf, lineterminator=\"\\n\", quoting=quoting, **extra)\nwriter.writerows(rows)\nprint(buf.getvalue(), end=\"\")",
        "method": "Константы режимов лежат в модуле csv под именами QUOTE_MINIMAL, QUOTE_ALL и т. д., поэтому их удобно получить через getattr(csv, \"QUOTE_\" + mode). MINIMAL берёт в кавычки только поля с запятой, кавычкой или переносом, NONNUMERIC — все нечисловые поля, а NONE кавычек не ставит совсем и экранирует разделитель символом escapechar. Без escapechar режим NONE на поле с запятой бросит csv.Error.",
        "tests": [
          {
            "input": "MINIMAL\n3\nАнна|30|Пермь, центр\nБорис|25|сказал \"да\"\nВера|7|Тула",
            "expected": "Анна,30,\"Пермь, центр\"\nБорис,25,\"сказал \"\"да\"\"\"\nВера,7,Тула"
          },
          {
            "input": "NONNUMERIC\n2\nАнна|30|Пермь, центр\nтовар|5|10",
            "expected": "\"Анна\",30,\"Пермь, центр\"\n\"товар\",5,10"
          },
          {
            "input": "NONE\n2\nАнна|30|Пермь, центр\nx|1|y",
            "expected": "Анна,30,Пермь\\, центр\nx,1,y"
          }
        ]
      },
      {
        "q": "Преобразуйте записи из формата JSON Lines (по одному JSON-объекту в строке) в CSV с заданным порядком столбцов. Используйте csv.DictWriter: недостающие ключи заполняйте значением «нет», а ключи, которых нет в списке столбцов, отбрасывайте.\n\nВходные данные:\nВ первой строке — названия столбцов через запятую. Во второй — целое число n (от 1 до 10). Далее n строк, в каждой — JSON-объект, значения которого — строки или целые числа.\n\nВыходные данные:\nCSV-текст: строка заголовков (writeheader), затем n строк данных; DictWriter с restval=\"нет\", extrasaction=\"ignore\" и lineterminator=\"\\n\".",
        "lang": "python",
        "solution": "import csv, io, json\n\nfields = input().split(\",\")\nn = int(input())\nbuf = io.StringIO()\nwriter = csv.DictWriter(buf, fieldnames=fields, restval=\"нет\",\n                        extrasaction=\"ignore\", lineterminator=\"\\n\")\nwriter.writeheader()\nfor _ in range(n):\n    writer.writerow(json.loads(input()))\nprint(buf.getvalue(), end=\"\")",
        "method": "Порядок столбцов задаёт fieldnames, а не порядок ключей в словаре. restval подставляется вместо отсутствующих ключей, extrasaction=\"ignore\" молча выбрасывает лишние (по умолчанию было бы ValueError). Кавычки вокруг полей с запятой или кавычкой DictWriter ставит сам.",
        "tests": [
          {
            "input": "name,city,age\n3\n{\"name\": \"Анна\", \"city\": \"Пермь\", \"age\": 30}\n{\"age\": 25, \"name\": \"Борис\", \"email\": \"b@x.ru\"}\n{\"name\": \"Вера, мл.\", \"city\": \"Тула\"}",
            "expected": "name,city,age\nАнна,Пермь,30\nБорис,нет,25\n\"Вера, мл.\",Тула,нет"
          },
          {
            "input": "id,title\n2\n{\"title\": \"Книга \\\"Python\\\"\", \"id\": 1}\n{\"id\": 2}",
            "expected": "id,title\n1,\"Книга \"\"Python\"\"\"\n2,нет"
          },
          {
            "input": "x\n1\n{\"y\": 1}",
            "expected": "x\nнет"
          }
        ]
      },
      {
        "q": "Файл может прийти с одним из разделителей «;», «,», «|» или табуляцией. Определите разделитель через csv.Sniffer().sniff(образец, delimiters=\";,|\\t\"), прочитайте таблицу полученным диалектом и посчитайте сумму числового столбца.\n\nВходные данные:\nВ первой строке — название числового столбца. Во второй — целое число n (от 2 до 10). Далее n строк таблицы: первая — заголовок, остальные — данные (значения столбца — целые числа).\n\nВыходные данные:\nДве строки:\n1) «Разделитель: » и название: точка с запятой, запятая, вертикальная черта или табуляция;\n2) «Сумма: » и сумма значений указанного столбца.",
        "lang": "python",
        "solution": "import csv\n\ncolumn = input()\nn = int(input())\nlines = [input() for _ in range(n)]\nsample = \"\\n\".join(lines) + \"\\n\"\ndialect = csv.Sniffer().sniff(sample, delimiters=\";,|\\t\")\nnames = {\";\": \"точка с запятой\", \",\": \"запятая\", \"|\": \"вертикальная черта\", \"\\t\": \"табуляция\"}\nprint(\"Разделитель:\", names[dialect.delimiter])\ntotal = 0\nfor rec in csv.DictReader(lines, dialect=dialect):\n    total += int(rec[column])\nprint(\"Сумма:\", total)",
        "method": "Sniffer анализирует, какой символ встречается в строках одинаковое число раз, и возвращает класс диалекта с атрибутом delimiter. Это эвристика, поэтому выбор ограничен параметром delimiters. Найденный диалект передаётся в DictReader так же, как имя встроенного диалекта. Все значения CSV — строки, сумму считаем после int().",
        "tests": [
          {
            "input": "amount\n4\nname;city;amount\nАнна;Пермь;100\nБорис;Тула;250\nВера;Омск;5",
            "expected": "Разделитель: точка с запятой\nСумма: 355"
          },
          {
            "input": "qty\n3\nitem|qty|price\nчай|3|120\nкофе|7|300",
            "expected": "Разделитель: вертикальная черта\nСумма: 10"
          },
          {
            "input": "b\n4\na\tb\tc\n1\t2\t3\n4\t5\t6\n7\t8\t9",
            "expected": "Разделитель: табуляция\nСумма: 15"
          }
        ]
      },
      {
        "q": "Класс Session хранит имя пользователя, список посещённых страниц и «соединение» connection, которое сохранять нельзя. Определите __getstate__, который выбрасывает connection, и __setstate__, который восстанавливает объект: connection делает равным строке «новое соединение», а если в сохранённых данных нет поля version (старый формат), ставит version = 1. Сохраните объект через pickle и загрузите обратно.\n\nВ среде проверки класс нужно временно зарегистрировать: import __main__; __main__.Session = Session перед сериализацией и del __main__.Session в блоке finally.\n\nВходные данные:\nТри строки:\n1) имя пользователя;\n2) страницы через пробел;\n3) слово new или old: new — объект текущей версии (version = 2), old — имитация старого сохранения: перед сериализацией удалите атрибут version у объекта (del obj.version).\n\nВыходные данные:\nЧетыре строки после загрузки: имя; страницы через запятую без пробелов; значение connection; значение version.",
        "lang": "python",
        "solution": "import pickle\nimport __main__\n\nclass Session:\n    def __init__(self, user, pages):\n        self.user = user\n        self.pages = pages\n        self.connection = \"открытое соединение\"\n        self.version = 2\n\n    def __getstate__(self):\n        state = self.__dict__.copy()\n        del state[\"connection\"]\n        return state\n\n    def __setstate__(self, state):\n        state.setdefault(\"version\", 1)\n        self.__dict__.update(state)\n        self.connection = \"новое соединение\"\n\nuser = input()\npages = input().split()\nkind = input()\n__main__.Session = Session\ntry:\n    s = Session(user, pages)\n    if kind == \"old\":\n        del s.version\n    back = pickle.loads(pickle.dumps(s))\n    print(back.user)\n    print(\",\".join(back.pages))\n    print(back.connection)\n    print(back.version)\nfinally:\n    del __main__.Session",
        "method": "pickle сохраняет то, что вернул __getstate__, — копию __dict__ без соединения (копию, чтобы не испортить живой объект). При загрузке объект создаётся без __init__, и pickle вызывает __setstate__ с сохранённым словарём: здесь восстанавливаем выброшенное поле и подставляем значения по умолчанию для старых версий данных — это и есть миграция формата.",
        "tests": [
          {
            "input": "anna\n/ /about /cart\nnew",
            "expected": "anna\n/,/about,/cart\nновое соединение\n2"
          },
          {
            "input": "boris\n/login\nold",
            "expected": "boris\n/login\nновое соединение\n1"
          },
          {
            "input": "вера\n/a /b\nold",
            "expected": "вера\n/a,/b\nновое соединение\n1"
          }
        ]
      },
      {
        "q": "Запишите несколько объектов подряд в один двоичный поток (io.BytesIO) через pickle.dump, а затем прочитайте их по одному «безопасным» распаковщиком — наследником pickle.Unpickler, у которого find_class разрешает только классы из белого списка и для остальных бросает pickle.UnpicklingError с текстом «запрещено: модуль.имя». Чтение идёт, пока не будет EOFError. На первом запрещённом объекте чтение прекращается: ошибка возникает посреди записи, и продолжать читать поток с этого места нельзя.\n\nВходные данные:\nВ первой строке — разрешённые имена в формате модуль.имя через пробел (например decimal.Decimal datetime.date) или слово нет. Во второй — целое число n (от 1 до 6). Далее n строк, каждая — описание объекта: «date ГГГГ-ММ-ДД», «decimal число», «fraction a b» (дробь a/b), «complex a b» (a + bj, a и b — целые) или «list слова...» (список строк).\n\nВыходные данные:\nДля каждого прочитанного объекта — строка с type(obj).__name__, двоеточием, пробелом и str(obj). При запрете — строка с текстом ошибки, и чтение прекращается. Последняя строка — «Прочитано: K», где K — число успешно прочитанных объектов.",
        "lang": "python",
        "solution": "import pickle, io\nfrom datetime import date\nfrom decimal import Decimal\nfrom fractions import Fraction\n\nallowed_line = input()\nallowed = set() if allowed_line == \"нет\" else set(allowed_line.split())\n\nclass SafeUnpickler(pickle.Unpickler):\n    def find_class(self, module, name):\n        if f\"{module}.{name}\" in allowed:\n            return super().find_class(module, name)\n        raise pickle.UnpicklingError(f\"запрещено: {module}.{name}\")\n\nn = int(input())\nbuf = io.BytesIO()\nfor _ in range(n):\n    kind, *args = input().split()\n    if kind == \"date\":\n        obj = date.fromisoformat(args[0])\n    elif kind == \"decimal\":\n        obj = Decimal(args[0])\n    elif kind == \"fraction\":\n        obj = Fraction(int(args[0]), int(args[1]))\n    elif kind == \"complex\":\n        obj = complex(int(args[0]), int(args[1]))\n    else:\n        obj = args\n    pickle.dump(obj, buf)\n\nbuf.seek(0)\nreader = SafeUnpickler(buf)\ncount = 0\nwhile True:\n    try:\n        obj = reader.load()\n    except EOFError:\n        break\n    except pickle.UnpicklingError as e:\n        print(e)\n        break\n    count += 1\n    print(f\"{type(obj).__name__}: {obj}\")\nprint(\"Прочитано:\", count)",
        "method": "Каждый вызов pickle.dump дописывает в поток отдельную запись, а каждый load читает ровно одну; конец данных сигнализирует EOFError. Для всего, что нужно найти по имени (классы date, Decimal, Fraction, функция complex), распаковщик вызывает find_class — здесь и стоит проверка белого списка. Списки и строки записываются без find_class, поэтому их разрешать не нужно.",
        "tests": [
          {
            "input": "datetime.date decimal.Decimal\n3\ndate 2024-05-01\ndecimal 1.50\nlist a b",
            "expected": "date: 2024-05-01\nDecimal: 1.50\nlist: ['a', 'b']\nПрочитано: 3"
          },
          {
            "input": "fractions.Fraction\n4\nfraction 2 4\nlist x\ncomplex 1 2\nfraction 1 3",
            "expected": "Fraction: 1/2\nlist: ['x']\nзапрещено: builtins.complex\nПрочитано: 2"
          },
          {
            "input": "нет\n2\nlist один два\ndate 2000-01-01",
            "expected": "list: ['один', 'два']\nзапрещено: datetime.date\nПрочитано: 1"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Что выведет код?\n\nimport json\nprint(json.dumps({\"b\": 1, \"a\": 2}, sort_keys=True, separators=(\",\", \":\")))",
        "o": [
          "{\"b\": 1, \"a\": 2}",
          "{\"a\":2,\"b\":1}",
          "{\"a\": 2, \"b\": 1}",
          "{'a': 2, 'b': 1}"
        ],
        "a": 1,
        "e": "sort_keys упорядочивает ключи, а separators=(\",\", \":\") убирает пробелы после запятой и двоеточия."
      },
      {
        "q": "Что должен сделать метод default наследника json.JSONEncoder для типа, который он не умеет кодировать?",
        "o": [
          "Вернуть None",
          "Вернуть пустую строку",
          "Вызвать super().default(obj), который бросит TypeError",
          "Вернуть str(obj)"
        ],
        "a": 2,
        "e": "Возврат None тихо превратит объект в null. Правильно — передать дело базовому классу, он бросит стандартный TypeError."
      },
      {
        "q": "Чем object_pairs_hook отличается от object_hook в json.loads?",
        "o": [
          "Он получает список пар (ключ, значение) в порядке из текста, ещё до построения словаря",
          "Он вызывается только для самого внешнего объекта",
          "Он вызывается для списков, а не для словарей",
          "Ничем, это синонимы"
        ],
        "a": 0,
        "e": "object_pairs_hook видит все пары, включая повторяющиеся ключи, и сам решает, что построить. Если заданы оба хука, побеждает object_pairs_hook."
      },
      {
        "q": "Что вернёт json.JSONDecoder().raw_decode('[1, 2] {\"a\": 3}')?",
        "o": [
          "Ошибку: лишние данные после JSON",
          "([1, 2], 6)",
          "[[1, 2], {'a': 3}]",
          "([1, 2], ' {\"a\": 3}')"
        ],
        "a": 1,
        "e": "raw_decode разбирает одно значение и возвращает его вместе с позицией конца (6), не трогая остаток строки. Обычный json.loads здесь бросил бы JSONDecodeError «Extra data»."
      },
      {
        "q": "Что выведет код?\n\nimport csv\nr = csv.DictReader([\"a,b\", \"1,2,3\"])\nprint(next(r))",
        "o": [
          "{'a': '1', 'b': '2'}",
          "Ошибка csv.Error",
          "{'a': '1', 'b': '2', None: ['3']}",
          "{'a': '1', 'b': '2,3'}"
        ],
        "a": 2,
        "e": "Лишние поля DictReader складывает списком под ключом restkey, который по умолчанию равен None."
      },
      {
        "q": "Какой режим quoting при чтении превращает все поля без кавычек в float?",
        "o": [
          "csv.QUOTE_ALL",
          "csv.QUOTE_MINIMAL",
          "csv.QUOTE_NONE",
          "csv.QUOTE_NONNUMERIC"
        ],
        "a": 3,
        "e": "QUOTE_NONNUMERIC: writer берёт в кавычки все нечисловые значения, reader считает поля без кавычек числами и преобразует их в float."
      },
      {
        "q": "Что произойдёт, если передать DictWriter словарь с ключом, которого нет в fieldnames (параметры по умолчанию)?",
        "o": [
          "ValueError",
          "Ключ будет записан в конец строки",
          "Ключ молча пропустится",
          "Будет добавлен новый столбец"
        ],
        "a": 0,
        "e": "По умолчанию extrasaction=\"raise\". Чтобы лишние ключи отбрасывались, нужен extrasaction=\"ignore\"."
      },
      {
        "q": "Зачем открывать CSV-файл с параметром newline=\"\"?",
        "o": [
          "Чтобы файл открывался быстрее",
          "Чтобы модуль csv сам обрабатывал переносы строк (в том числе внутри полей в кавычках) и не появлялись лишние пустые строки",
          "Чтобы убрать последнюю пустую строку",
          "Это нужно только для pickle"
        ],
        "a": 1,
        "e": "Без newline=\"\" текстовый режим сам переводит концы строк: на Windows появляются пустые строки, а переносы внутри полей могут исказиться."
      },
      {
        "q": "Нужно ли указывать протокол при загрузке pickle.loads(data)?",
        "o": [
          "Да, тот же, что при сохранении",
          "Да, всегда HIGHEST_PROTOCOL",
          "Нет, протокол записан в самих данных",
          "Нет, loads умеет читать только протокол 0"
        ],
        "a": 2,
        "e": "Номер протокола хранится в начале данных (байт 0x80 и номер), поэтому loads определяет его сам."
      },
      {
        "q": "Для чего у класса определяют __getstate__ и __setstate__?",
        "o": [
          "Чтобы класс можно было записать в JSON",
          "Чтобы управлять тем, что pickle сохраняет (например, исключить соединение или кэш) и как объект восстанавливается",
          "Чтобы ускорить вызов __init__",
          "Чтобы запретить копирование объекта"
        ],
        "a": 1,
        "e": "__getstate__ возвращает сохраняемое состояние, __setstate__ получает его при загрузке; это же место для миграции старых форматов."
      }
    ]
  },
  {
    "id": "pya-17-6",
    "body": "## Зачем нужны регулярные выражения\nМетоды строк (`find`, `split`, `replace`, `startswith`, `isdigit`) хороши, когда вы ищете **конкретный** текст. Но часто нужно найти текст по **образцу**: «все числа», «дата вида ДД.ММ.ГГГГ», «слово, повторённое дважды подряд», «e-mail», «строка лога с кодом ответа 5xx». Для этого есть **регулярные выражения** (regular expressions, regex) — маленький язык описания шаблонов текста. В Python он доступен через модуль стандартной библиотеки `re`.\n\n```python\nimport re\n\ntext = \"Заказ 15 от 03.04.2024, сумма 1290 руб., скидка 5%\"\nprint(re.findall(r\"\\d+\", text))                   # ['15', '03', '04', '2024', '1290', '5']\nprint(re.search(r\"\\d\\d\\.\\d\\d\\.\\d{4}\", text).group())   # 03.04.2024\n```\n\nРегулярные выражения есть почти во всех языках, редакторах кода и утилитах (grep, sed), и синтаксис у них очень похож — выучив его один раз, вы будете пользоваться им везде.\n\n### Сырые строки r\"...\"\nВ шаблонах много обратных косых черт: `\\d`, `\\w`, `\\.`. В обычной строке Python `\\` — начало escape-последовательности (`\\n`, `\\t`), и часть шаблонов сломается: `\"\\b\"` — это символ «backspace», а не граница слова. Поэтому шаблоны **всегда** пишут сырыми строками `r\"...\"`, в которых `\\` остаётся обычным символом.\n\n```python\nprint(len(\"\\b\"), len(r\"\\b\"))      # 1 2\nprint(re.findall(r\"\\bкот\\b\", \"кот котёнок кот\"))   # ['кот', 'кот']\nprint(re.findall(\"\\bкот\\b\", \"кот котёнок кот\"))    # [] — искали символ backspace\n```\n\n## Синтаксис шаблонов\n### Обычные символы и метасимволы\nБуквы и цифры в шаблоне означают сами себя: `r\"кот\"` ищет подстроку «кот». Особый смысл имеют **метасимволы**: `. ^ $ * + ? { } [ ] \\ | ( )`. Чтобы найти сам метасимвол, перед ним ставят `\\`: `\\.` — точка, `\\(` — скобка, `\\\\` — обратная косая черта. Функция `re.escape(s)` экранирует все спецсимволы строки — нужна, когда в шаблон вставляется текст пользователя:\n\n```python\nprint(re.escape(\"1+1=2?\"))                        # 1\\+1=2\\?\nword = \"c++\"\nprint(re.findall(re.escape(word), \"c c++ c++20\"))  # ['c++', 'c++']\n```\n\n### Классы символов\n- `.` — любой символ, **кроме** перевода строки `\\n` (с флагом `re.S` — вообще любой);\n- `[abc]` — один из перечисленных; `[a-z]`, `[0-9]`, `[а-яё]` — диапазоны; `[^abc]` — любой, **кроме** перечисленных;\n- внутри `[...]` большинство метасимволов теряют особый смысл: `[.+*]` — точка, плюс или звёздочка; дефис ставят первым или последним (`[-a-z]`), а `]` и `^` экранируют;\n- `\\d` — цифра, `\\D` — не цифра;\n- `\\w` — «словесный» символ: буква (любого алфавита, включая кириллицу), цифра или `_`; `\\W` — всё остальное;\n- `\\s` — пробельный символ (пробел, `\\t`, `\\n`, `\\r`, ...), `\\S` — непробельный.\n\n```python\nprint(re.findall(r\"[аеёиоуыэюя]\", \"привет, мир\"))   # ['и', 'е', 'и']\nprint(re.findall(r\"[^\\w\\s]\", \"Да! Нет? Ну...\"))     # ['!', '?', '.', '.', '.']\nprint(re.findall(r\"\\w+\", \"Ёжик_2 ест яблоко\"))      # ['Ёжик_2', 'ест', 'яблоко']\n```\n\nЛовушка кириллицы: диапазон `[а-я]` **не включает** букву `ё` (она стоит отдельно в таблице Unicode), поэтому пишут `[а-яё]`. Ещё одна: в Python 3 `\\d` и `\\w` понимают Unicode — `\\d` найдёт и арабско-индийские цифры вроде `٣`. Если нужны только ASCII-символы, используют флаг `re.ASCII` или явные классы `[0-9]`, `[A-Za-z0-9_]`.\n\n### Квантификаторы\nКвантификатор пишется **после** элемента и говорит, сколько раз он может повториться:\n\n- `*` — 0 или больше раз; `+` — 1 или больше; `?` — 0 или 1 (необязательный элемент);\n- `{n}` — ровно n раз; `{m,n}` — от m до n; `{m,}` — m и больше; `{,n}` — до n.\n\n```python\nprint(re.findall(r\"\\d{2,3}\", \"1 12 123 1234\"))     # ['12', '123', '123']\nprint(re.findall(r\"colou?r\", \"color colour\"))      # ['color', 'colour']\nprint(re.findall(r\"-?\\d+\", \"t = -5, 7, --3\"))      # ['-5', '7', '-3']\n```\n\nВ примере с `1234` первое совпадение забрало `123`, а остаток `4` уже не подходит под `\\d{2,3}`: поиск идёт слева направо, найденные фрагменты не перекрываются.\n\n### Жадные и ленивые квантификаторы\nПо умолчанию квантификаторы **жадные**: захватывают как можно больше символов. Если после квантификатора поставить `?` (`*?`, `+?`, `??`, `{m,n}?`), он станет **ленивым** — будет брать как можно меньше.\n\n```python\nhtml = \"<b>жирный</b> и <i>курсив</i>\"\nprint(re.findall(r\"<.+>\", html))     # ['<b>жирный</b> и <i>курсив</i>']\nprint(re.findall(r\"<.+?>\", html))    # ['<b>', '</b>', '<i>', '</i>']\nprint(re.findall(r\"<[^>]+>\", html))  # ['<b>', '</b>', '<i>', '</i>']\n```\n\nПоследний вариант — «всё, кроме закрывающей скобки» — часто лучше ленивого: он быстрее и точнее выражает намерение.\n\n### Якоря и границы\nЯкоря совпадают не с символом, а с **позицией**:\n\n- `^` — начало строки, `$` — конец строки (или позиция перед последним `\\n`); с флагом `re.M` — начало и конец **каждой** строки текста;\n- `\\A` и `\\Z` — начало и конец всего текста независимо от флагов;\n- `\\b` — граница слова (между `\\w` и не-`\\w`), `\\B` — «не граница».\n\n```python\nprint(re.findall(r\"\\bкот\", \"кот котёл скот\"))      # ['кот', 'кот']\nprint(re.findall(r\"\\Bкот\", \"кот котёл скот\"))      # ['кот'] — внутри слова «скот»\n```\n\n### Альтернатива |\n`A|B` — совпадение с `A` **или** с `B`. У `|` самый низкий приоритет: `r\"кот|пёс ест\"` — это «кот» или «пёс ест». Чтобы ограничить альтернативу, используют группу: `r\"(кот|пёс) ест\"`. Варианты проверяются **слева направо**, и берётся первый подошедший, поэтому длинные варианты ставят раньше коротких: `r\"\\d+\\.\\d+|\\d+\"`.\n\n### Группы\nКруглые скобки делают две вещи: объединяют часть шаблона (к группе можно применить квантификатор: `(ха)+`) и **запоминают** совпавший текст. Группы нумеруются с 1 по открывающим скобкам слева направо; группа 0 — всё совпадение.\n\n```python\nm = re.search(r\"(\\d{2})\\.(\\d{2})\\.(\\d{4})\", \"Дата: 03.04.2024.\")\nprint(m.group())          # 03.04.2024\nprint(m.group(1), m.group(3))   # 03 2024\nprint(m.groups())         # ('03', '04', '2024')\n```\n\n- `(?:...)` — **незахватывающая** группа: только объединяет, ничего не запоминает (и не сбивает нумерацию);\n- `(?P<имя>...)` — **именованная** группа; к ней обращаются `m.group(\"имя\")`, а все именованные группы сразу даёт `m.groupdict()`.\n\n```python\npattern = r\"(?P<user>[\\w.]+)@(?P<domain>(?:\\w+\\.)+\\w+)\"\nm = re.search(pattern, \"пишите на anna.k@mail.example.ru\")\nprint(m.group(\"user\"))    # anna.k\nprint(m.groupdict())      # {'user': 'anna.k', 'domain': 'mail.example.ru'}\n```\n\nЕсли группа под квантификатором совпала несколько раз, запоминается **последнее** повторение: `re.match(r\"(\\d)+\", \"123\").group(1)` — это `'3'`. Если группа не участвовала в совпадении (например, была в невыбранной ветке `|`), её значение — `None`.\n\n### Обратные ссылки\nВнутри шаблона можно сослаться на текст, уже совпавший с группой: `\\1`, `\\2` ... или `(?P=имя)`. Это позволяет искать **повторы**:\n\n```python\nprint(re.findall(r\"\\b(\\w+) \\1\\b\", \"это это тест тест ок\"))      # ['это', 'тест']\nprint(bool(re.fullmatch(r\"(?P<q>['\\\"]).*(?P=q)\", \"'текст'\")))   # True\nprint(bool(re.fullmatch(r\"(?P<q>['\\\"]).*(?P=q)\", \"'текст\\\"\")))  # False\n```\n\n### Опережающие и ретроспективные проверки\nПроверки (lookaround) смотрят вперёд или назад, **не захватывая** символы:\n\n- `X(?=Y)` — X, за которым идёт Y; `X(?!Y)` — X, за которым **не** идёт Y;\n- `(?<=Y)X` — X, перед которым Y; `(?<!Y)X` — X, перед которым **не** Y. Шаблон в ретроспективной проверке должен иметь фиксированную длину.\n\n```python\nprint(re.findall(r\"\\d+(?= руб)\", \"10 руб, 20 шт, 30 руб\"))   # ['10', '30']\nprint(re.findall(r\"(?<=\\$)\\d+\", \"$15 и 20 и $7\"))           # ['15', '7']\nprint(re.findall(r\"\\b\\d+\\b(?!%)\", \"5% 10 20%\"))             # ['10']\n```\n\nКлассический пример — проверка пароля несколькими опережающими проверками в начале строки: `r\"^(?=.*\\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$\"` — «есть цифра, есть строчная, есть заглавная, длина от 8».\n\n### Атомарные группы и сверхжадные квантификаторы\nС Python 3.11 есть `(?>...)` — атомарная группа — и сверхжадные (possessive) квантификаторы `*+`, `++`, `?+`, `{m,n}+`. Они забирают совпадение и **не отдают** его обратно при неудаче. Это защищает от катастрофического перебора (о нём ниже):\n\n```python\nprint(re.findall(r\"\\d+5\", \"12345\"))     # ['12345'] — \\d+ «отдал» цифру 5\nprint(re.findall(r\"\\d++5\", \"12345\"))    # [] — \\d++ ничего не отдаёт\n```\n\n### Условные шаблоны и комментарии\n`(?(1)да|нет)` — если группа 1 совпала, дальше должен идти шаблон «да», иначе «нет». Например, `r\"(<)?\\w+(?(1)>)\"` — слово, либо голое, либо в угловых скобках, но не «наполовину»:\n\n```python\nfor s in [\"<tag>\", \"tag\", \"<tag\"]:\n    print(s, bool(re.fullmatch(r\"(<)?\\w+(?(1)>)\", s)))\n# <tag> True\n# tag True\n# <tag False\n```\n\n`(?#...)` — комментарий внутри шаблона (удобнее флаг `re.X`, см. ниже).\n\n## Функции модуля re\n### search, match, fullmatch\nВсе три возвращают объект **Match** при совпадении или `None`:\n\n- `re.search(p, s)` — ищет первое совпадение **где угодно** в строке;\n- `re.match(p, s)` — только **в начале** строки;\n- `re.fullmatch(p, s)` — строка должна совпасть **целиком** — именно его используют для проверки формата (индекс, телефон, логин).\n\n```python\ns = \"id: 42\"\nprint(re.search(r\"\\d+\", s))            # <re.Match object; span=(4, 6), match='42'>\nprint(re.match(r\"\\d+\", s))             # None\nprint(re.fullmatch(r\"\\d+\", \"42\"))      # <re.Match object; span=(0, 2), match='42'>\nprint(re.fullmatch(r\"\\d+\", \"42a\"))     # None\n\nm = re.search(r\"\\d+\", s)\nif m:                                  # всегда проверяйте на None!\n    print(int(m.group()))              # 42\n```\n\nОшибка новичков — `re.search(...).group()` без проверки: если совпадения нет, получите `AttributeError: 'NoneType' object has no attribute 'group'`. Удобно писать с оператором `:=`: `if (m := re.search(p, s)):`.\n\n### findall и finditer\n`re.findall(p, s)` возвращает **список** всех непересекающихся совпадений. Его результат зависит от числа групп в шаблоне:\n\n- групп нет — список строк-совпадений;\n- одна группа — список значений этой группы;\n- несколько групп — список **кортежей** групп.\n\n```python\ntext = \"a=1, b=22, c=333\"\nprint(re.findall(r\"\\w=\\d+\", text))        # ['a=1', 'b=22', 'c=333']\nprint(re.findall(r\"\\w=(\\d+)\", text))      # ['1', '22', '333']\nprint(re.findall(r\"(\\w)=(\\d+)\", text))    # [('a', '1'), ('b', '22'), ('c', '333')]\nprint(re.findall(r\"(?:\\w)=\\d+\", text))    # ['a=1', 'b=22', 'c=333']\n```\n\nОтсюда частый сюрприз: добавили скобки «для группировки» — и `findall` вдруг стал возвращать только их содержимое. Используйте `(?:...)`.\n\n`re.finditer(p, s)` возвращает **итератор Match-объектов** — у каждого есть позиция, группы, именованные группы. Он экономит память на больших текстах и даёт больше информации:\n\n```python\nfor m in re.finditer(r\"(?P<key>\\w)=(?P<val>\\d+)\", \"a=1, b=22\"):\n    print(m.start(), m[\"key\"], int(m[\"val\"]))\n# 0 a 1\n# 5 b 22\n```\n\n### sub и subn\n`re.sub(p, repl, s, count=0, flags=0)` заменяет совпадения и возвращает новую строку. `count` ограничивает число замен (передавайте его **по имени**: позиционная передача `count` и `flags` устарела с Python 3.13). `re.subn` делает то же и возвращает пару `(новая_строка, число_замен)`.\n\nВ строке замены можно ссылаться на группы: `\\1`, `\\g<1>`, `\\g<имя>`, а `\\g<0>` — всё совпадение. Строку замены тоже пишут сырой.\n\n```python\nprint(re.sub(r\"(\\d{2})\\.(\\d{2})\\.(\\d{4})\", r\"\\3-\\2-\\1\", \"03.04.2024 и 31.12.2023\"))\n# 2024-04-03 и 2023-12-31\nprint(re.sub(r\"\\s+\", \" \", \"много    пробелов \\t тут\"))   # много пробелов тут\nprint(re.sub(r\"\\d\", \"#\", \"a1b2c3\", count=2))             # a#b#c3\nprint(re.subn(r\"кот\", \"пёс\", \"кот и кот\"))               # ('пёс и пёс', 2)\nprint(re.sub(r\"(?P<w>\\w+)\", r\"[\\g<w>]\", \"ab cd\"))        # [ab] [cd]\n```\n\nВместо строки можно передать **функцию**: она получает Match-объект и возвращает строку замены. Это позволяет вычислять замену:\n\n```python\ndef double(m):\n    return str(int(m.group()) * 2)\n\nprint(re.sub(r\"\\d+\", double, \"3 яблока и 10 груш\"))     # 6 яблока и 20 груш\nprint(re.sub(r\"\\b\\w\", lambda m: m.group().upper(), \"иван петров\"))   # Иван Петров\n```\n\n### split\n`re.split(p, s, maxsplit=0)` разбивает строку по совпадениям шаблона — по нескольким разным разделителям сразу. Если в шаблоне есть **группы**, совпавшие разделители тоже попадают в результат:\n\n```python\nprint(re.split(r\"[,;\\s]+\", \"a, b;c  d\"))         # ['a', 'b', 'c', 'd']\nprint(re.split(r\"([+-])\", \"10+20-5\"))            # ['10', '+', '20', '-', '5']\nprint(re.split(r\",\", \"a,b,c,d\", maxsplit=2))     # ['a', 'b', 'c,d']\nprint(re.split(r\",\", \",a,\"))                      # ['', 'a', '']\n```\n\n### compile и объект Pattern\n`re.compile(p, flags=0)` превращает шаблон в объект **Pattern**. У него те же методы (`search`, `match`, `fullmatch`, `findall`, `finditer`, `sub`, `subn`, `split`) — без первого аргумента-шаблона, но с дополнительными `pos` и `endpos` (искать только в части строки). Атрибуты: `pattern` (исходный текст), `flags`, `groups` (число групп), `groupindex` (словарь «имя группы -> номер»).\n\n```python\nDATE = re.compile(r\"(?P<d>\\d{2})\\.(?P<m>\\d{2})\\.(?P<y>\\d{4})\")\nprint(DATE.groups, DATE.groupindex)      # 3 {'d': 1, 'm': 2, 'y': 3}\nprint(DATE.search(\"до 01.02.2024\").group(\"y\"))     # 2024\nprint(DATE.search(\"01.01.2000 и 02.02.2002\", 5))   # <re.Match object; span=(13, 23), match='02.02.2002'>\n```\n\nМодуль `re` и сам кэширует скомпилированные шаблоны, поэтому выигрыш в скорости от `compile` обычно небольшой. Главное достоинство — **читаемость**: шаблон получает имя (`DATE`, `EMAIL`), объявляется один раз на уровне модуля и переиспользуется. Кэш можно очистить `re.purge()`.\n\n## Объект Match\n- `m.group()` / `m.group(0)` — всё совпадение; `m.group(1)`, `m.group(\"имя\")`, `m.group(1, 2)` — кортеж нескольких групп; `m[1]`, `m[\"имя\"]` — короткая запись;\n- `m.groups(default=None)` — кортеж всех групп; `m.groupdict(default=None)` — словарь именованных; `default` подставляется вместо `None` у неучаствовавших групп;\n- `m.start(g)`, `m.end(g)`, `m.span(g)` — позиции совпадения или группы (`end` — индекс **после** последнего символа);\n- `m.expand(r\"\\2-\\1\")` — подставить группы в строку-шаблон, как в `sub`;\n- `m.lastgroup` — имя последней совпавшей именованной группы, `m.lastindex` — её номер;\n- `m.string`, `m.re`, `m.pos`, `m.endpos` — исходная строка, шаблон и границы поиска.\n\n```python\nm = re.search(r\"(\\w+)@(\\w+)?\\.ru\", \"почта: ivan@.ru\")\nprint(m.span(), m.group(1))           # (7, 15) ivan\nprint(m.groups())                     # ('ivan', None)\nprint(m.groups(default=\"-\"))          # ('ivan', '-')\nprint(m.expand(r\"\\1 на ru\"))          # ivan на ru\n```\n\n### Токенизатор на lastgroup\nПриём из документации Python: собрать альтернативу из именованных групп и по `lastgroup` узнавать, какой вид токена совпал. Так пишутся простые разборщики выражений и конфигов:\n\n```python\nTOKEN = re.compile(r\"(?P<NUM>\\d+(?:\\.\\d+)?)|(?P<NAME>[A-Za-z_]\\w*)|(?P<OP>[-+*/=()])|(?P<SKIP>\\s+)|(?P<ERR>.)\")\nfor m in TOKEN.finditer(\"x = 3.5*(y+2)\"):\n    if m.lastgroup != \"SKIP\":\n        print(m.lastgroup, m.group())\n# NAME x\n# OP =\n# NUM 3.5\n# OP *\n# OP (\n# NAME y\n# OP +\n# NUM 2\n# OP )\n```\n\n## Флаги\nФлаги меняют поведение шаблона. Их передают параметром `flags=` и объединяют через `|`, либо пишут прямо в начале шаблона: `(?i)`, `(?im)`. Можно и локально: `(?i:...)` — только для части шаблона.\n\n- `re.I` / `re.IGNORECASE` — без учёта регистра (работает и для кириллицы);\n- `re.M` / `re.MULTILINE` — `^` и `$` срабатывают в начале/конце **каждой строки**;\n- `re.S` / `re.DOTALL` — `.` совпадает и с `\\n`;\n- `re.X` / `re.VERBOSE` — «подробный» режим: пробелы и переносы в шаблоне игнорируются, после `#` — комментарий (пробел, который нужно искать, пишут как `\\ ` или `[ ]`);\n- `re.A` / `re.ASCII` — `\\w`, `\\d`, `\\s`, `\\b` только для ASCII.\n\n```python\ntext = \"Первая строка\\nвторая СТРОКА\\nтретья\"\nprint(re.findall(r\"^\\w+\", text))                  # ['Первая']\nprint(re.findall(r\"^\\w+\", text, flags=re.M))      # ['Первая', 'вторая', 'третья']\nprint(re.findall(r\"строка\", text, flags=re.I))    # ['строка', 'СТРОКА']\nprint(re.search(r\"строка.вторая\", text, flags=re.S | re.I) is not None)   # True\nprint(re.findall(r\"\\w+\", \"кот cat\", flags=re.A))  # ['cat']\n\nPHONE = re.compile(r\"\"\"\n    \\+7                # код страны\n    [\\s-]?\\(?(\\d{3})\\)?  # код оператора, скобки необязательны\n    [\\s-]?(\\d{3})      # первые три цифры\n    [\\s-]?(\\d{2})      # ещё две\n    [\\s-]?(\\d{2})      # и последние две\n\"\"\", re.X)\nprint(PHONE.fullmatch(\"+7 (912) 345-67-89\").groups())   # ('912', '345', '67', '89')\n```\n\n## Ошибки, производительность и границы применимости\n### re.error\nНекорректный шаблон вызывает исключение `re.error` с атрибутами `msg`, `pattern` и `pos` (где ошибка). Если шаблон приходит от пользователя, оборачивайте компиляцию в `try`:\n\n```python\nfor p in [r\"\\d+\", r\"(\\d+\", r\"[a-\"]:\n    try:\n        re.compile(p)\n        print(p, \"ок\")\n    except re.error as e:\n        print(p, \"ошибка в позиции\", e.pos)\n# \\d+ ок\n# (\\d+ ошибка в позиции 0\n# [a- ошибка в позиции 0\n```\n\n### Катастрофический перебор\nДвижок `re` — с **возвратами** (backtracking): если продолжение не подошло, он пробует другие варианты разбиения. Шаблоны с вложенными квантификаторами вроде `(a+)+$` или `(\\w+\\s?)+$` на неподходящей строке могут перебирать экспоненциальное число вариантов: строка из 30 символов будет обрабатываться минуты. Это реальная уязвимость (ReDoS) для сервисов, принимающих шаблоны или длинные строки от пользователей. Защита: избегать вложенных квантификаторов над одним и тем же текстом, использовать точные классы (`[^,]*` вместо `.*`), атомарные группы и сверхжадные квантификаторы, ограничивать длину входа.\n\n### Когда регулярные выражения не нужны\n- Простые операции быстрее и понятнее методами строк: `s.startswith(\"http\")`, `\"@\" in s`, `s.split(\",\")`, `s.isdigit()`.\n- Вложенные структуры (HTML, JSON, XML, выражения со скобками любой глубины) регулярными выражениями правильно не разобрать — для них есть `json`, `html.parser`, `xml.etree` и полноценные парсеры.\n- Слишком сложный шаблон — повод разбить задачу на шаги или написать его в режиме `re.X` с комментариями.\n\n## Типичные ошибки\n- Шаблон без `r\"...\"`: `\"\\b\"`, `\"\\1\"` в обычной строке — это управляющие символы.\n- `re.match` вместо `re.search` (ищет только с начала строки) или `search` вместо `fullmatch` при проверке формата: `re.search(r\"\\d{6}\", \"1234567\")` найдёт «индекс» внутри 7 цифр.\n- Вызов `.group()` у результата без проверки на `None`.\n- Лишние захватывающие скобки меняют результат `findall` и `split` — используйте `(?:...)`.\n- Жадный `.*` захватывает слишком много — используйте `.*?` или класс `[^...]`.\n- Забытое экранирование точки: `r\"3.14\"` совпадёт и с `\"3x14\"`.\n- Диапазон `[а-я]` без `ё`.\n- Передача `count`/`maxsplit`/`flags` позиционно (`re.sub(p, r, s, 2)`) — в Python 3.13 это устаревший синтаксис, пишите по имени.\n\n## Итоги\n- Шаблоны пишут сырыми строками; метасимволы экранируют `\\` или `re.escape`.\n- Классы `[...]`, `\\d \\w \\s` и их отрицания, `.`; квантификаторы `* + ? {m,n}`, ленивые `*?`, сверхжадные `*+`; якоря `^ $ \\A \\Z \\b \\B`; альтернатива `|`.\n- Группы: захватывающие, `(?:...)`, именованные `(?P<имя>...)`, обратные ссылки `\\1` и `(?P=имя)`, проверки `(?=) (?!) (?<=) (?<!)`, атомарные `(?>...)`, условные `(?(1)...)`.\n- Функции: `search`, `match`, `fullmatch`, `findall` (результат зависит от групп), `finditer`, `sub`/`subn` (с функцией замены и `\\g<имя>`), `split`, `escape`, `compile`.\n- Match: `group`, `groups`, `groupdict`, `start`/`end`/`span`, `expand`, `lastgroup`; Pattern: `groups`, `groupindex`, `pos`/`endpos`.\n- Флаги `I`, `M`, `S`, `X`, `A` и встроенные `(?i)`; ошибки `re.error`; осторожно с катастрофическим перебором.",
    "tasks": [
      {
        "q": "Найдите в тексте все числа: целые и десятичные (с точкой), возможно со знаком минус прямо перед числом. Число — это одна или несколько цифр, за которыми может идти точка и ещё одна или несколько цифр.\n\nВходные данные:\nОдна строка — произвольный текст.\n\nВыходные данные:\nТри строки:\n1) найденные числа в порядке появления через пробел (так, как они записаны в тексте) или слово нет, если чисел нет;\n2) количество найденных чисел;\n3) их сумма, округлённая до 2 знаков после запятой (формат с ровно двумя знаками, например 3.50).",
        "lang": "python",
        "solution": "import re\n\ntext = input()\nnums = re.findall(r\"-?\\d+(?:\\.\\d+)?\", text)\nprint(\" \".join(nums) if nums else \"нет\")\nprint(len(nums))\ntotal = 0\nfor x in nums:\n    total += float(x)\nprint(f\"{total:.2f}\")",
        "method": "Шаблон -?\\d+(?:\\.\\d+)? читается так: необязательный минус, цифры, затем необязательная группа «точка и цифры». Группа незахватывающая — иначе findall вернул бы не числа целиком, а только содержимое скобок. В «2.0.1» первое совпадение — 2.0, затем точка не подходит, и отдельно находится 1.",
        "tests": [
          {
            "input": "Температура -5.5, потом 3 и 10.25 градусов",
            "expected": "-5.5 3 10.25\n3\n7.75"
          },
          {
            "input": "Версия 2.0.1 вышла 12 мая",
            "expected": "2.0 1 12\n3\n15.00"
          },
          {
            "input": "Никаких чисел тут",
            "expected": "нет\n0\n0.00"
          }
        ]
      },
      {
        "q": "Определите для каждой строки, что это за запись: почтовый индекс, телефон, e-mail или что-то другое. Используйте re.fullmatch (строка должна совпадать с шаблоном целиком).\n\nПравила:\n- индекс — ровно 6 цифр;\n- телефон — +7 или 8, затем ровно 10 цифр (без пробелов и других символов);\n- e-mail — имя из латинских букв, цифр, точек, подчёркиваний и дефисов, затем @, затем одна или несколько частей из латинских букв, цифр и дефисов, разделённых точками, и в конце точка и домен верхнего уровня из 2–6 латинских букв.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10), далее n строк.\n\nВыходные данные:\nn строк: для каждой входной строки — слово индекс, телефон, email или неизвестно.",
        "lang": "python",
        "solution": "import re\n\nRULES = [\n    (\"индекс\", re.compile(r\"\\d{6}\")),\n    (\"телефон\", re.compile(r\"(?:\\+7|8)\\d{10}\")),\n    (\"email\", re.compile(r\"[\\w.-]+@(?:[A-Za-z0-9-]+\\.)+[A-Za-z]{2,6}\", re.ASCII)),\n]\n\nn = int(input())\nfor _ in range(n):\n    s = input()\n    kind = \"неизвестно\"\n    for name, pattern in RULES:\n        if pattern.fullmatch(s):\n            kind = name\n            break\n    print(kind)",
        "method": "fullmatch, в отличие от search, не найдёт «индекс» внутри 7 цифр: шаблон обязан покрыть всю строку. Шаблоны скомпилированы один раз и проверяются по очереди. Флаг re.ASCII сужает \\w до латиницы, цифр и подчёркивания, поэтому кириллический адрес не проходит. Точку внутри класса [\\w.-] экранировать не нужно, а вне класса — нужно (\\.).",
        "tests": [
          {
            "input": "4\n614000\n+79123456789\nanna.k@mail.example.ru\n1234567",
            "expected": "индекс\nтелефон\nemail\nнеизвестно"
          },
          {
            "input": "3\n89001112233\nbad@mail\n+7912345678",
            "expected": "телефон\nнеизвестно\nнеизвестно"
          },
          {
            "input": "4\nи.иванов@почта.рф\nx_y-z@a-b.org\n000000\n8 900 111 22 33",
            "expected": "неизвестно\nemail\nиндекс\nнеизвестно"
          }
        ]
      },
      {
        "q": "Замените в тексте все даты вида ДД.ММ.ГГГГ на формат ГГГГ-ММ-ДД. Дата — это ровно две цифры, точка, две цифры, точка, четыре цифры, и она не должна быть частью более длинной последовательности цифр (используйте \\b). Посчитайте число замен с помощью re.subn.\n\nВходные данные:\nОдна строка — текст.\n\nВыходные данные:\nДве строки:\n1) текст после замены;\n2) число замен.",
        "lang": "python",
        "solution": "import re\n\ntext = input()\nresult, count = re.subn(r\"\\b(\\d{2})\\.(\\d{2})\\.(\\d{4})\\b\", r\"\\3-\\2-\\1\", text)\nprint(result)\nprint(count)",
        "method": "Три захватывающие группы запоминают день, месяц и год, а в строке замены \\3-\\2-\\1 они переставлены. Границы \\b не дают сработать внутри 123.45.67890: перед «23» стоит цифра. subn возвращает пару (новая строка, число замен), поэтому второй проход для подсчёта не нужен.",
        "tests": [
          {
            "input": "Встреча 03.04.2024, отчёт до 31.12.2023.",
            "expected": "Встреча 2024-04-03, отчёт до 2023-12-31.\n2"
          },
          {
            "input": "Номер 123.45.67890 и дата 01.01.2000",
            "expected": "Номер 123.45.67890 и дата 2000-01-01\n1"
          },
          {
            "input": "Дат нет, только 12.2024",
            "expected": "Дат нет, только 12.2024\n0"
          }
        ]
      },
      {
        "q": "Разберите строки журнала с помощью шаблона с именованными группами. Формат корректной строки: дата ГГГГ-ММ-ДД, пробел, время ЧЧ:ММ:СС, пробел, уровень (одно из слов INFO, WARNING, ERROR), пробел, имя модуля в квадратных скобках (латинские буквы, цифры, подчёркивание), пробел и текст сообщения до конца строки.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10), далее n строк журнала (часть строк может не соответствовать формату).\n\nВыходные данные:\nСначала для каждой строки уровня ERROR — строка «время модуль: сообщение» (в порядке появления). Затем строки «INFO: a», «WARNING: b», «ERROR: c» с количеством строк каждого уровня, и последней — «Неверных строк: k».",
        "lang": "python",
        "solution": "import re\n\nLINE = re.compile(\n    r\"(?P<date>\\d{4}-\\d{2}-\\d{2}) (?P<time>\\d{2}:\\d{2}:\\d{2}) \"\n    r\"(?P<level>INFO|WARNING|ERROR) \\[(?P<module>\\w+)\\] (?P<msg>.*)\"\n)\n\nn = int(input())\ncounts = {\"INFO\": 0, \"WARNING\": 0, \"ERROR\": 0}\nbad = 0\nfor _ in range(n):\n    m = LINE.fullmatch(input())\n    if m is None:\n        bad += 1\n        continue\n    rec = m.groupdict()\n    counts[rec[\"level\"]] += 1\n    if rec[\"level\"] == \"ERROR\":\n        print(f\"{rec['time']} {rec['module']}: {rec['msg']}\")\nfor level in [\"INFO\", \"WARNING\", \"ERROR\"]:\n    print(f\"{level}: {counts[level]}\")\nprint(\"Неверных строк:\", bad)",
        "method": "Именованные группы делают код понятным: rec[\"level\"] читается лучше, чем m.group(3). fullmatch гарантирует, что вся строка соответствует формату (строка с DEBUG или с месяцем из одной цифры отбрасывается). Квадратные скобки — метасимволы, поэтому они экранированы. Длинный шаблон разбит на две сырые строки, которые Python склеивает автоматически.",
        "tests": [
          {
            "input": "4\n2024-05-01 12:00:03 INFO [auth] вход: anna\n2024-05-01 12:00:09 ERROR [db] нет соединения\nмусор\n2024-05-01 12:01:00 ERROR [auth] неверный пароль",
            "expected": "12:00:09 db: нет соединения\n12:01:00 auth: неверный пароль\nINFO: 1\nWARNING: 0\nERROR: 2\nНеверных строк: 1"
          },
          {
            "input": "3\n2024-05-02 08:00:00 WARNING [disk] мало места\n2024-05-02 08:00:01 DEBUG [x] отладка\n2024-05-02 08:00:02 INFO [web] GET /",
            "expected": "INFO: 1\nWARNING: 1\nERROR: 0\nНеверных строк: 1"
          },
          {
            "input": "2\n2024-05-03 23:59:59 ERROR [pay_2] таймаут [повтор]\n2024-5-03 23:59:59 ERROR [pay] таймаут",
            "expected": "23:59:59 pay_2: таймаут [повтор]\nINFO: 0\nWARNING: 0\nERROR: 1\nНеверных строк: 1"
          }
        ]
      },
      {
        "q": "Повысьте все цены в тексте на p процентов. Цена — это целое число, после которого идёт пробел (необязательный) и слово «руб». Числа, за которыми не идёт «руб», не меняйте. Новая цена округляется до целого функцией round. Используйте re.sub с функцией замены и опережающую проверку (?=...).\n\nВходные данные:\nДве строки:\n1) текст;\n2) целое число p — процент повышения (от 0 до 100).\n\nВыходные данные:\nОдна строка — текст с новыми ценами.",
        "lang": "python",
        "solution": "import re\n\ntext = input()\np = int(input())\n\ndef raise_price(m):\n    return str(round(int(m.group()) * (100 + p) / 100))\n\nprint(re.sub(r\"\\b\\d+(?= ?руб)\", raise_price, text))",
        "method": "Опережающая проверка (?= ?руб) требует, чтобы после числа шло «руб», но сама в совпадение не входит — заменяется только число, а слово остаётся на месте. Функция замены получает объект Match и возвращает строку, поэтому новую цену можно вычислить. \\b в начале не даёт взять хвост числа, если перед ним буквы или цифры.",
        "tests": [
          {
            "input": "Чай 120 руб, кофе 250руб, 3 штуки\n10",
            "expected": "Чай 132 руб, кофе 275руб, 3 штуки"
          },
          {
            "input": "Итого: 999 руб. Скидка 10 процентов, доставка 0 руб\n15",
            "expected": "Итого: 1149 руб. Скидка 10 процентов, доставка 0 руб"
          },
          {
            "input": "Цена 1000 руб (было 1200 руб), 5 дней\n0",
            "expected": "Цена 1000 руб (было 1200 руб), 5 дней"
          }
        ]
      },
      {
        "q": "Вычислите выражение из целых неотрицательных чисел и знаков + и - (без скобок), записанное с произвольными пробелами. Разбейте его функцией re.split с захватывающей группой, чтобы знаки попали в результат, и посчитайте слева направо.\n\nВходные данные:\nОдна строка — выражение: число, затем ноль или больше пар «знак число»; вокруг знаков могут стоять пробелы.\n\nВыходные данные:\nДве строки:\n1) части выражения после разбиения и удаления пробелов, через пробел;\n2) значение выражения.",
        "lang": "python",
        "solution": "import re\n\nexpr = input()\nparts = [p.strip() for p in re.split(r\"([+-])\", expr)]\nprint(\" \".join(parts))\nresult = int(parts[0])\nfor i in range(1, len(parts), 2):\n    if parts[i] == \"+\":\n        result += int(parts[i + 1])\n    else:\n        result -= int(parts[i + 1])\nprint(result)",
        "method": "Если в шаблоне split есть группа, найденные разделители тоже попадают в список, и он чередуется: число, знак, число, знак... Поэтому знаки стоят на нечётных позициях, а числа — на чётных. Пробелы остались внутри частей, их снимает strip().",
        "tests": [
          {
            "input": "10 + 20 - 5",
            "expected": "10 + 20 - 5\n25"
          },
          {
            "input": "100-1-1-1",
            "expected": "100 - 1 - 1 - 1\n97"
          },
          {
            "input": "  7  ",
            "expected": "7\n7"
          }
        ]
      },
      {
        "q": "Найдите в тексте слова, повторённые два и более раз подряд (без учёта регистра: «Это это» — тоже повтор), и исправьте текст, оставив только первое слово каждой серии. Слово — последовательность символов \\w, слова в серии разделены пробельными символами. Используйте обратную ссылку и флаг re.IGNORECASE.\n\nВходные данные:\nОдна строка — текст.\n\nВыходные данные:\nДве строки:\n1) повторённые слова (в том виде, в каком записано первое слово серии) через запятую и пробел в порядке появления, или слово нет;\n2) исправленный текст.",
        "lang": "python",
        "solution": "import re\n\ntext = input()\npattern = re.compile(r\"\\b(\\w+)(?:\\s+\\1\\b)+\", re.IGNORECASE)\nfound = [m.group(1) for m in pattern.finditer(text)]\nprint(\", \".join(found) if found else \"нет\")\nprint(pattern.sub(r\"\\1\", text))",
        "method": "Группа (\\w+) запоминает слово, а \\1 требует ровно такой же текст (с флагом I — без учёта регистра). Квантификатор + после незахватывающей группы «пробелы и снова то же слово» собирает всю серию. \\b после \\1 не даёт принять начало другого слова за повтор (в «нет Нетушки» повтора нет). В замене \\1 оставляет только первое слово.",
        "tests": [
          {
            "input": "Это это очень очень очень важно",
            "expected": "Это, очень\nЭто очень важно"
          },
          {
            "input": "Я пошёл в в магазин, а он — в кино кино.",
            "expected": "в, кино\nЯ пошёл в магазин, а он — в кино."
          },
          {
            "input": "Повторов здесь нет, нет? Нетушки",
            "expected": "нет\nПовторов здесь нет, нет? Нетушки"
          }
        ]
      },
      {
        "q": "Подсветите в тексте все вхождения поискового запроса пользователя без учёта регистра: оберните каждое найденное вхождение в квадратные скобки, сохранив его исходное написание. Запрос может содержать спецсимволы регулярных выражений (точки, плюсы, скобки), которые должны искаться буквально — используйте re.escape.\n\nВходные данные:\nДве строки:\n1) текст;\n2) непустой поисковый запрос.\n\nВыходные данные:\nДве строки:\n1) текст с подсветкой;\n2) «Найдено: k», где k — число вхождений.",
        "lang": "python",
        "solution": "import re\n\ntext = input()\nquery = input()\npattern = re.compile(re.escape(query), re.IGNORECASE)\nresult, count = pattern.subn(lambda m: \"[\" + m.group() + \"]\", text)\nprint(result)\nprint(\"Найдено:\", count)",
        "method": "Без re.escape запрос «c++» был бы ошибочным шаблоном (два квантификатора подряд), а «(руб.)» — группой с «любым символом». re.escape превращает текст в шаблон, совпадающий буквально. Функция замены возвращает найденный фрагмент как есть, поэтому регистр сохраняется; то же можно записать строкой замены r\"[\\g<0>]\".",
        "tests": [
          {
            "input": "Учим C++ и c++20, а не C#\nc++",
            "expected": "Учим [C++] и [c++]20, а не C#\nНайдено: 2"
          },
          {
            "input": "Python и PYTHON и Pythonista\npython",
            "expected": "[Python] и [PYTHON] и [Python]ista\nНайдено: 3"
          },
          {
            "input": "Цена (руб.) указана, цена (руб) — нет\nцена (руб.)",
            "expected": "[Цена (руб.)] указана, цена (руб) — нет\nНайдено: 1"
          }
        ]
      },
      {
        "q": "Напишите токенизатор арифметических выражений на основе одного шаблона с именованными группами и атрибута lastgroup. Виды токенов: NUM — целое или десятичное число (цифры, затем необязательно точка и цифры), NAME — имя (латинская буква или _, затем латинские буквы, цифры, _), OP — один из символов + - * / = ( ), SKIP — пробелы (не выводятся). Любой другой символ — ошибка.\n\nВходные данные:\nОдна строка — выражение.\n\nВыходные данные:\nПо одной строке на токен: «ВИД значение». Если встретился недопустимый символ — вместо дальнейших токенов одна строка «Ошибка: символ X в позиции P» (P — индекс с нуля), после чего разбор прекращается. Последняя строка — «Токенов: k» (число выведенных токенов без SKIP).",
        "lang": "python",
        "solution": "import re\n\nTOKEN = re.compile(\n    r\"(?P<NUM>\\d+(?:\\.\\d+)?)\"\n    r\"|(?P<NAME>[A-Za-z_][A-Za-z0-9_]*)\"\n    r\"|(?P<OP>[-+*/=()])\"\n    r\"|(?P<SKIP>\\s+)\"\n    r\"|(?P<ERR>.)\"\n)\n\ncount = 0\nfor m in TOKEN.finditer(input()):\n    kind = m.lastgroup\n    if kind == \"SKIP\":\n        continue\n    if kind == \"ERR\":\n        print(f\"Ошибка: символ {m.group()} в позиции {m.start()}\")\n        break\n    print(kind, m.group())\n    count += 1\nprint(\"Токенов:\", count)",
        "method": "Альтернативы проверяются слева направо, и в каждой позиции срабатывает первая подошедшая; ERR с точкой стоит последней и ловит всё остальное. lastgroup сообщает имя группы, которая совпала, — это и есть вид токена. finditer идёт по строке без пропусков, потому что любой символ подходит хотя бы под ERR, а позиция ошибки — m.start().",
        "tests": [
          {
            "input": "x = 3.5*(y_1+2)",
            "expected": "NAME x\nOP =\nNUM 3.5\nOP *\nOP (\nNAME y_1\nOP +\nNUM 2\nOP )\nТокенов: 9"
          },
          {
            "input": "total = price * 1.2 # налог",
            "expected": "NAME total\nOP =\nNAME price\nOP *\nNUM 1.2\nОшибка: символ # в позиции 20\nТокенов: 5"
          },
          {
            "input": "a/b-10",
            "expected": "NAME a\nOP /\nNAME b\nOP -\nNUM 10\nТокенов: 5"
          }
        ]
      },
      {
        "q": "Разберите конфигурационный файл в стиле INI одним шаблоном с флагами re.MULTILINE и re.VERBOSE. Строка секции — «[имя]», строка параметра — «ключ = значение» (вокруг = могут быть пробелы, значение — до конца строки без хвостовых пробелов), строки, начинающиеся с ; или #, и пустые строки игнорируются. Параметры до первой секции относятся к секции main.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 12), далее n строк файла.\n\nВыходные данные:\nВсе параметры в виде «секция.ключ=значение», отсортированные по строке «секция.ключ» (если ключ в секции повторяется, действует последнее значение), затем строка «Секций: k» — число различных секций, в которых есть хотя бы один параметр.",
        "lang": "python",
        "solution": "import re\n\nn = int(input())\ntext = \"\\n\".join(input() for _ in range(n))\n\nLINE = re.compile(r\"\"\"\n    ^\\s*\\[(?P<section>[^\\]]+)\\]\\s*$          # [секция]\n  | ^\\s*(?P<key>\\w+)\\s*=\\s*(?P<value>.*?)\\s*$   # ключ = значение\n\"\"\", re.MULTILINE | re.VERBOSE)\n\nsection = \"main\"\nparams = {}\nfor m in LINE.finditer(text):\n    if m.group(\"section\") is not None:\n        section = m.group(\"section\").strip()\n    else:\n        params[section + \".\" + m.group(\"key\")] = m.group(\"value\")\n\nfor name in sorted(params):\n    print(f\"{name}={params[name]}\")\nprint(\"Секций:\", len({name.split(\".\")[0] for name in params}))",
        "method": "С флагом MULTILINE ^ и $ срабатывают в начале и конце каждой строки текста, поэтому finditer по всему файлу находит строки секций и параметров, а комментарии просто не совпадают ни с одной ветвью. Флаг VERBOSE разрешает разбить шаблон на строки и снабдить комментариями. Ленивый .*? вместе с \\s*$ отрезает хвостовые пробелы значения, а знак = после первого входит в значение. Секция без параметров в подсчёт не попадает.",
        "tests": [
          {
            "input": "7\ndebug = true\n[server]\nhost = localhost\nport=8080\n; комментарий\n[db]\nname = shop  ",
            "expected": "db.name=shop\nmain.debug=true\nserver.host=localhost\nserver.port=8080\nСекций: 3"
          },
          {
            "input": "6\n# только комментарии и одна секция\n[app]\ntitle = Мой магазин\ntitle = Магазин 2.0\n\nmode = prod",
            "expected": "app.mode=prod\napp.title=Магазин 2.0\nСекций: 1"
          },
          {
            "input": "3\n[empty]\n[x]\nk = v = w",
            "expected": "x.k=v = w\nСекций: 1"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Почему шаблоны регулярных выражений пишут сырыми строками r\"...\"?",
        "o": [
          "Так они работают быстрее",
          "В обычной строке \\b, \\1 и другие последовательности превращаются в управляющие символы, и шаблон ломается",
          "Без r модуль re бросает ошибку на любой шаблон",
          "Сырые строки поддерживают кириллицу"
        ],
        "a": 1,
        "e": "Например, \"\\b\" — это символ backspace, а r\"\\b\" — граница слова. Сырая строка оставляет обратную косую черту как есть."
      },
      {
        "q": "Чем re.match отличается от re.search?",
        "o": [
          "match ищет совпадение только в начале строки, search — в любом месте",
          "match возвращает список, search — объект Match",
          "match учитывает регистр, search — нет",
          "Ничем"
        ],
        "a": 0,
        "e": "Для проверки, что строка целиком подходит под шаблон, используют третью функцию — re.fullmatch."
      },
      {
        "q": "Что выведет код?\n\nimport re\nprint(re.findall(r\"(\\w)=(\\d)\", \"a=1 b=2\"))",
        "o": [
          "['a=1', 'b=2']",
          "['a', '1', 'b', '2']",
          "['1', '2']",
          "[('a', '1'), ('b', '2')]"
        ],
        "a": 3,
        "e": "Если в шаблоне несколько групп, findall возвращает список кортежей значений групп."
      },
      {
        "q": "Что выведет код?\n\nimport re\nprint(re.findall(r\"<.+?>\", \"<a><b>\"))",
        "o": [
          "['<a><b>']",
          "['<a>', '<b>']",
          "['a', 'b']",
          "[]"
        ],
        "a": 1,
        "e": "+? — ленивый квантификатор: берёт как можно меньше символов, поэтому каждое совпадение заканчивается на первой «>». Жадный .+ захватил бы всю строку."
      },
      {
        "q": "Что найдёт шаблон r\"\\d+(?= руб)\" в строке \"10 руб, 20 шт\"?",
        "o": [
          "'10 руб'",
          "'10' и '20'",
          "'10'",
          "' руб'"
        ],
        "a": 2,
        "e": "Опережающая проверка (?=...) требует, чтобы дальше шло « руб», но сама в совпадение не входит."
      },
      {
        "q": "Что выведет код?\n\nimport re\nprint(re.sub(r\"(\\w+) (\\w+)\", r\"\\2 \\1\", \"привет мир\"))",
        "o": [
          "мир привет",
          "привет мир",
          "\\2 \\1",
          "Ошибка"
        ],
        "a": 0,
        "e": "В строке замены \\1 и \\2 — ссылки на группы, здесь слова меняются местами."
      },
      {
        "q": "Какой флаг заставляет ^ и $ срабатывать в начале и конце каждой строки текста?",
        "o": [
          "re.S (DOTALL)",
          "re.I (IGNORECASE)",
          "re.X (VERBOSE)",
          "re.M (MULTILINE)"
        ],
        "a": 3,
        "e": "re.M — многострочный режим. re.S разрешает точке совпадать с \\n, re.I отключает учёт регистра, re.X разрешает пробелы и комментарии в шаблоне."
      },
      {
        "q": "Что выведет код?\n\nimport re\nprint(re.split(r\"([,;])\", \"a,b;c\"))",
        "o": [
          "['a', 'b', 'c']",
          "['a', ',', 'b', ';', 'c']",
          "['a,b;c']",
          "[',', ';']"
        ],
        "a": 1,
        "e": "Если в шаблоне split есть захватывающая группа, найденные разделители тоже попадают в результат."
      },
      {
        "q": "Какой шаблон проверяет, что пароль содержит хотя бы одну цифру и одну заглавную латинскую букву и имеет длину не меньше 8?",
        "o": [
          "r\"\\d[A-Z].{8,}\"",
          "r\"[\\dA-Z]{8,}\"",
          "r\"^(?=.*\\d)(?=.*[A-Z]).{8,}$\"",
          "r\"^.{8,}(\\d|[A-Z])$\""
        ],
        "a": 2,
        "e": "Опережающие проверки в начале строки проверяют условия, не сдвигая позицию, а .{8,} затем проверяет длину. Остальные варианты требуют определённого порядка символов или разрешают только цифры и буквы."
      },
      {
        "q": "Зачем нужна функция re.escape?",
        "o": [
          "Чтобы превратить произвольный текст (например, ввод пользователя) в шаблон, совпадающий с ним буквально",
          "Чтобы удалить из строки все спецсимволы",
          "Чтобы ускорить поиск",
          "Чтобы скомпилировать шаблон"
        ],
        "a": 0,
        "e": "re.escape ставит \\ перед всеми спецсимволами: «c++» превращается в шаблон c\\+\\+, который ищет именно «c++»."
      }
    ]
  }
]);
