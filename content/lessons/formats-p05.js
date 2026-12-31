addLessons("formats", [
 {
  "id": "fm-7-1",
  "body": "## Задача проекта\nМагазину присылают списки товаров. Один поставщик шлёт CSV из Excel, второй — JSON из своей программы, третий — XML из старой системы. Нам нужен один инструмент, который:\n- прочитает любой из трёх форматов;\n- проверит данные и отделит плохие записи от хороших;\n- запишет результат в нужном формате;\n- покажет отчёт: сколько принято, сколько отклонено и почему.\n\nВ этом уроке мы соберём такой конвертер по частям, а в задачах вы напишете каждую часть сами. Здесь пригодится почти всё, что было в курсе.\n\n## Единая модель данных\nПервая мысль — написать функции «CSV в JSON», «JSON в XML», «XML в CSV» и так далее. Для трёх форматов их нужно 6, для пяти — 20. И в каждой придётся повторять проверки.\n\nПравильнее завести одну общую форму данных посередине:\n```text\nCSV  ─┐                    ┌─ CSV\nJSON ─┼─→ список Product ──┼─ JSON\nXML  ─┘    (проверено)     └─ XML\n```\nТеперь на каждый формат нужны только две функции: **читатель** и **писатель**. Новый формат не затрагивает старые. А проверка пишется один раз, потому что работает с моделью и не знает, откуда пришли данные.\n\nМодель опишем классом данных:\n```python\nfrom dataclasses import dataclass, field\nfrom decimal import Decimal\n\n@dataclass\nclass Product:\n    id: int\n    name: str\n    price: Decimal\n    tags: list[str] = field(default_factory=list)\n\ntea = Product(1, \"Чай\", Decimal(\"120.50\"), [\"чёрный\"])\nprint(tea.price * 2)        # 241.00\n```\nЦена — `Decimal`, а не `float`: деньги считают точно. `default_factory=list` создаёт новый пустой список для каждого товара.\n\n### Форматы умеют разное\nПрежде чем писать код, решим, как модель выглядит в каждом формате:\n- **CSV** плоский: списка в нём нет, поэтому метки складываем в одну ячейку через `|`;\n- **JSON** умеет списки, но не знает `Decimal`: цену пишем строкой, чтобы не потерять точность;\n- **XML** хранит всё текстом: метки — повторяющиеся элементы `tag`.\n\nТакое решение записывают в документации. Иначе через год никто не вспомнит, почему в ячейке стоит палочка.\n\n## Чтение CSV, JSON, XML\nДоговоримся: каждый читатель получает **текст** и возвращает список обычных словарей с **сырыми** строками. Преобразованием типов и проверкой займётся следующий слой.\n```python\nimport csv\nimport io\nimport json\nimport xml.etree.ElementTree as ET\n\ndef read_csv(text):\n    rows = csv.DictReader(io.StringIO(text))\n    return [{**row, \"tags\": [t for t in (row.get(\"tags\") or \"\").split(\"|\") if t]} for row in rows]\n\ndef read_json(text):\n    data = json.loads(text)\n    if not isinstance(data, list):\n        raise ValueError(\"ожидался список записей\")\n    return data\n\ndef read_xml(text):\n    return [\n        {\n            \"id\": item.get(\"id\"),\n            \"name\": item.findtext(\"name\"),\n            \"price\": item.findtext(\"price\"),\n            \"tags\": [t.text or \"\" for t in item.findall(\"tags/tag\")],\n        }\n        for item in ET.fromstring(text).iter(\"product\")\n    ]\n\nprint(read_csv(\"id,name,price,tags\\n1,Чай,120.50,чёрный|листовой\\n\"))\n# [{'id': '1', 'name': 'Чай', 'price': '120.50', 'tags': ['чёрный', 'листовой']}]\nprint(read_json('[{\"id\": 1, \"name\": \"Чай\", \"price\": \"120.50\", \"tags\": []}]'))\n# [{'id': 1, 'name': 'Чай', 'price': '120.50', 'tags': []}]\nprint(read_xml('<products><product id=\"1\"><name>Чай</name><price>120.50</price></product></products>'))\n# [{'id': '1', 'name': 'Чай', 'price': '120.50', 'tags': []}]\n```\nВсе три дают почти одинаковую форму. Различие осталось одно: в JSON `id` — число, а в остальных — строка. С ним справится проверка.\n\nМелочи, о которых легко забыть:\n- файлы из Excel начинаются с BOM — открывайте их с кодировкой `utf-8-sig`;\n- файл CSV открывают с `newline=\"\"`;\n- чужой XML с `DOCTYPE` лучше отклонить, как в уроке о безопасности.\n\n### Как узнать формат\nОбычно хватает расширения файла: `Path(name).suffix.lower()`. Если его нет, помогает первый непустой символ: `<` — XML, `{` или `[` — JSON, иначе CSV. Но пользователь должен иметь возможность указать формат сам: угадывание иногда ошибается.\n\n## Проверка\nПроверка берёт сырой словарь и делает из него `Product` — или объясняет, что не так. Собираем **все** ошибки записи сразу, а не только первую:\n```python\nfrom decimal import Decimal, InvalidOperation\n\ndef parse_price(value):\n    text = str(value).replace(\" \", \"\").replace(\"\\u00a0\", \"\").replace(\",\", \".\")\n    try:\n        price = Decimal(text)\n    except InvalidOperation:\n        raise ValueError(f\"price: не число «{value}»\") from None\n    if not price.is_finite() or price < 0:\n        raise ValueError(f\"price: недопустимо «{value}»\")\n    return price\n\nfor value in [\"1 200,50\", \"дорого\", \"-5\"]:\n    try:\n        print(parse_price(value))\n    except ValueError as e:\n        print(e)\n# 1200.50\n# price: не число «дорого»\n# price: недопустимо «-5»\n```\nСимвол `\\u00a0` — неразрывный пробел, его любит вставлять Excel. Метод `is_finite()` отсекает `NaN` и бесконечность: `Decimal(\"NaN\")` создаётся без ошибки.\n\nПроверки бывают трёх уровней:\n- **поле**: число ли это, не пустая ли строка;\n- **запись**: согласуются ли поля между собой, например дата начала раньше даты конца;\n- **весь набор**: нет ли двух товаров с одним `id`.\n\n> Не исправляйте данные молча. Убрать пробелы можно, а придумать цену вместо пропущенной — нельзя.\n\n## Обработка ошибок\nОшибки делятся на два рода, и вести себя с ними нужно по-разному:\n- **ошибка файла** — не разбирается JSON, нет нужного столбца. Продолжать нечего: сообщаем и останавливаемся;\n- **ошибка записи** — в строке 7 плохая цена. Остальные записи ни в чём не виноваты: откладываем плохую и идём дальше.\n\nРазные библиотеки сообщают об ошибке файла по-разному: `json.JSONDecodeError`, `ET.ParseError`, `csv.Error`. Приведём их к одному своему исключению, чтобы остальной код не знал о библиотеках:\n```python\nimport json\nimport xml.etree.ElementTree as ET\n\nclass FormatError(Exception):\n    \"\"\"Файл целиком не удалось прочитать.\"\"\"\n\ndef safe_read(reader, text):\n    try:\n        return reader(text)\n    except (json.JSONDecodeError, ET.ParseError, ValueError) as e:\n        raise FormatError(f\"файл не читается: {e}\") from e\n\ntry:\n    safe_read(json.loads, \"[1, 2\")\nexcept FormatError as e:\n    print(e)      # файл не читается: Expecting ',' delimiter: line 1 column 6 (char 5)\n```\nЗапись `from e` сохраняет исходную ошибку: в полном сообщении об ошибке будут видны обе.\n\n## Запись\nПисатель получает список `Product` и возвращает текст. Не склеивайте форматы руками — экранированием занимаются библиотеки.\n\nСам файл записывайте **безопасно**. Если программа упадёт на середине, старый файл не должен погибнуть. Приём простой: пишем во временный файл рядом, а потом одним действием заменяем:\n```python\nfrom pathlib import Path\n\ndef save(path, text):\n    path = Path(path)\n    temp = path.with_name(path.name + \".tmp\")\n    temp.write_text(text, encoding=\"utf-8\", newline=\"\")\n    temp.replace(path)\n\nsave(\"out.csv\", \"id,name\\n1,Чай\\n\")\nprint(Path(\"out.csv\").read_text(encoding=\"utf-8\").splitlines())    # ['id,name', '1,Чай']\n```\n`replace` заменяет файл целиком: другая программа увидит либо старую версию, либо новую, но не половину.\n\n## Отчёт\nОтчёт нужен человеку, который запустил программу: всё ли прошло, что исправить и где. Хороший отчёт содержит количество прочитанных, принятых и отклонённых записей, список причин с **номерами записей** и итоги для сверки, например сумму цен. Числа должны сходиться: прочитано = принято + отклонено.\n\nОтчёт печатают отдельно от данных — в поток ошибок `sys.stderr`. Тогда команду можно соединять с другими через `|`, и отчёт не попадёт внутрь JSON.\n\n## Собираем вместе\nНиже вся программа целиком. Читателей и писателей храним в словарях: чтобы добавить формат, допишите две функции и две строки.\n```python\nimport csv\nimport io\nimport json\nimport xml.etree.ElementTree as ET\nfrom collections import Counter\nfrom dataclasses import dataclass, field\nfrom decimal import Decimal, InvalidOperation\n\nclass FormatError(Exception):\n    pass\n\n@dataclass\nclass Product:\n    id: int\n    name: str\n    price: Decimal\n    tags: list[str] = field(default_factory=list)\n\n# --- чтение ---\ndef read_csv(text):\n    return [{**row, \"tags\": [t for t in (row.get(\"tags\") or \"\").split(\"|\") if t]}\n            for row in csv.DictReader(io.StringIO(text))]\n\ndef read_xml(text):\n    return [{\"id\": p.get(\"id\"), \"name\": p.findtext(\"name\"), \"price\": p.findtext(\"price\"),\n             \"tags\": [t.text or \"\" for t in p.findall(\"tags/tag\")]}\n            for p in ET.fromstring(text).iter(\"product\")]\n\n# --- запись ---\ndef write_csv(products):\n    out = io.StringIO()\n    writer = csv.writer(out, lineterminator=\"\\n\")\n    writer.writerow([\"id\", \"name\", \"price\", \"tags\"])\n    writer.writerows([p.id, p.name, p.price, \"|\".join(p.tags)] for p in products)\n    return out.getvalue()\n\ndef write_json(products):\n    rows = [{\"id\": p.id, \"name\": p.name, \"price\": str(p.price), \"tags\": p.tags} for p in products]\n    return json.dumps(rows, ensure_ascii=False, indent=2)\n\ndef write_xml(products):\n    root = ET.Element(\"products\")\n    for p in products:\n        item = ET.SubElement(root, \"product\", id=str(p.id))\n        ET.SubElement(item, \"name\").text = p.name\n        ET.SubElement(item, \"price\").text = str(p.price)\n        tags = ET.SubElement(item, \"tags\")\n        for tag in p.tags:\n            ET.SubElement(tags, \"tag\").text = tag\n    ET.indent(root)\n    return ET.tostring(root, encoding=\"unicode\")\n\nREADERS = {\"csv\": read_csv, \"json\": json.loads, \"xml\": read_xml}\nWRITERS = {\"csv\": write_csv, \"json\": write_json, \"xml\": write_xml}\n\n# --- проверка ---\ndef to_product(raw, seen):\n    errors = []\n    id_text = str(raw.get(\"id\") or \"\")\n    if not (id_text.isascii() and id_text.isdigit()):\n        errors.append(\"id: нужно целое число\")\n    elif int(id_text) in seen:\n        errors.append(\"id: повтор\")\n    name = str(raw.get(\"name\") or \"\").strip()\n    if not name:\n        errors.append(\"name: пусто\")\n    price = Decimal(0)\n    try:\n        price = Decimal(str(raw.get(\"price\")).replace(\" \", \"\").replace(\",\", \".\"))\n        if not price.is_finite() or price < 0:\n            errors.append(\"price: недопустимо\")\n    except InvalidOperation:\n        errors.append(\"price: не число\")\n    if errors:\n        return None, errors\n    seen.add(int(id_text))\n    return Product(int(id_text), name, price, list(raw.get(\"tags\") or [])), []\n\n# --- всё вместе ---\ndef convert(text, source, target):\n    try:\n        rows = READERS[source](text)\n    except (ValueError, ET.ParseError, csv.Error) as e:\n        raise FormatError(f\"{source}: файл не читается: {e}\") from e\n    good, bad, seen = [], [], set()\n    for number, raw in enumerate(rows, 1):\n        product, errors = to_product(raw, seen)\n        if errors:\n            bad.append((number, errors))\n        else:\n            good.append(product)\n    return WRITERS[target](good), good, bad\n\ndef report(good, bad):\n    lines = [f\"прочитано {len(good) + len(bad)}, принято {len(good)}, отклонено {len(bad)}\"]\n    lines += [f\"  запись {number}: {'; '.join(errors)}\" for number, errors in bad]\n    reasons = Counter(error for _, errors in bad for error in errors)\n    lines += [f\"  всего «{reason}»: {count}\" for reason, count in reasons.most_common()]\n    return \"\\n\".join(lines)\n\nsource = \"\"\"id,name,price,tags\n1,Чай & мёд,\"120,50\",чёрный|листовой\nx,,дорого,\n1,Кофе,300,\n\"\"\"\ntext, good, bad = convert(source, \"csv\", \"xml\")\nprint(text)\nprint(report(good, bad))\n# <products>\n#   <product id=\"1\">\n#     <name>Чай &amp; мёд</name>\n#     <price>120.50</price>\n#     <tags>\n#       <tag>чёрный</tag>\n#       <tag>листовой</tag>\n#     </tags>\n#   </product>\n# </products>\n# прочитано 3, принято 1, отклонено 2\n#   запись 2: id: нужно целое число; name: пусто; price: не число\n#   запись 3: id: повтор\n#   всего «id: нужно целое число»: 1\n#   всего «name: пусто»: 1\n#   всего «price: не число»: 1\n#   всего «id: повтор»: 1\n```\nЧтобы превратить это в команду, добавьте `argparse` с именами файлов и функцию `save()`. Возвращайте код завершения: 0 — всё хорошо, 1 — есть отклонённые записи, 2 — файл не прочитан. По нему другие программы поймут результат.\n\n## Как проверить конвертер\n- **Туда и обратно**: CSV → JSON → CSV должен дать те же данные. Сравнивайте записи, а не текст: пробелы и кавычки могут отличаться.\n- **Трудные данные**: запятая, кавычка и перевод строки в названии, знаки `&` и `<`, пустой файл, один товар, русские буквы.\n- **Плохие данные**: обрезанный файл, лишний столбец, повтор `id`.\n\nКуда развивать проект: добавить YAML и TOML, читать большие файлы по частям через генераторы, брать описание полей из файла настроек, сохранять отклонённые записи отдельным файлом.\n\n## Итоги\n- Общая модель посередине: на каждый формат только читатель и писатель.\n- Читатель отдаёт сырые данные, проверка превращает их в модель.\n- Ошибка файла останавливает работу, ошибка записи — нет.\n- Деньги храним в `Decimal`, экранирование оставляем библиотекам.\n- Файл записываем через временный, отчёт печатаем отдельно от данных.\n- Проверяем преобразованием туда и обратно.",
  "tasks": [
   {
    "q": "Напишите определитель формата по содержимому.\n\nВходные данные:\nВесь ввод — текст файла. В начале могут стоять BOM (символ \\ufeff), пробелы и пустые строки.\n\nВыходные данные:\nОдно слово: «xml», если первый значимый символ — <; «json», если это { или [ и текст разбирается как JSON; «csv», если в первой непустой строке есть запятая или точка с запятой; иначе «неизвестно».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport sys\n\ndef detect(text):\n    text = text.lstrip(\"\\ufeff \\t\\r\\n\")\n    if text.startswith(\"<\"):\n        return \"xml\"\n    if text.startswith((\"{\", \"[\")):\n        try:\n            json.loads(text)\n            return \"json\"\n        except json.JSONDecodeError:\n            pass\n    first = text.split(\"\\n\")[0]\n    if \",\" in first or \";\" in first:\n        return \"csv\"\n    return \"неизвестно\"\n\nprint(detect(sys.stdin.read()))",
    "method": "lstrip со списком символов убирает BOM и пробелы в начале. Скобки в начале ещё не означают JSON: первая ячейка CSV тоже может начинаться со скобки, поэтому пробуем разобрать, а при неудаче проверяем дальше.",
    "tests": [
     {
      "input": "  <shop/>",
      "expected": "xml"
     },
     {
      "input": "[акция] чай,120\nкофе,300",
      "expected": "csv"
     },
     {
      "input": "{\"a\": 1}",
      "expected": "json"
     }
    ]
   },
   {
    "q": "Приведите цены от разных поставщиков к одному виду.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 30). В следующих n строках — цены, как их прислали: могут быть пробелы, запятая вместо точки, знак ₽ или слово руб. в конце.\n\nВыходные данные:\nДля каждой цены — число ровно с двумя знаками после точки, посчитанное через Decimal, или слово «ошибка», если это не число или оно меньше нуля. В последней строке «Сумма: …» для правильных цен, тоже с двумя знаками.",
    "lang": "python",
    "starter": "",
    "solution": "from decimal import Decimal, InvalidOperation\n\ntotal = Decimal(0)\nfor _ in range(int(input())):\n    text = input().strip().removesuffix(\"₽\").removesuffix(\"руб.\")\n    text = text.replace(\" \", \"\").replace(\",\", \".\")\n    try:\n        price = Decimal(text)\n        if not price.is_finite() or price < 0:\n            raise ValueError\n    except (InvalidOperation, ValueError):\n        print(\"ошибка\")\n        continue\n    total += price\n    print(f\"{price:.2f}\")\nprint(f\"Сумма: {total:.2f}\")",
    "method": "Сначала убираем обозначение валюты, потом пробелы и заменяем запятую. Decimal считает копейки точно, float дал бы погрешность. Проверка is_finite нужна из-за слова NaN: для Decimal это допустимое значение, хотя и не цена. Метод removesuffix убирает указанный конец строки, если он есть.",
    "tests": [
     {
      "input": "4\n1 200,50 ₽\n99\nдорого\n0.10 руб.",
      "expected": "1200.50\n99.00\nошибка\n0.10\nСумма: 1299.60"
     },
     {
      "input": "3\n-5\nNaN\n0",
      "expected": "ошибка\nошибка\n0.00\nСумма: 0.00"
     },
     {
      "input": "2\n0,1\n0,2",
      "expected": "0.10\n0.20\nСумма: 0.30"
     }
    ]
   },
   {
    "q": "Переведите CSV в JSON с правильными типами.\n\nВходные данные:\nВесь ввод — файл CSV с заголовком id,name,price,active (порядок столбцов может быть другим). id — целое число, price — дробное, active — yes или no. Значения могут быть в кавычках.\n\nВыходные данные:\nДля каждой записи одна строка — JSON-объект с ключами в порядке id, name, price, active (json.dumps с ensure_ascii=False). id — число, price — число (float), active — true или false. Пустая цена превращается в null.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport io\nimport json\nimport sys\n\nfor row in csv.DictReader(io.StringIO(sys.stdin.read())):\n    record = {\n        \"id\": int(row[\"id\"]),\n        \"name\": row[\"name\"],\n        \"price\": float(row[\"price\"]) if row[\"price\"] else None,\n        \"active\": row[\"active\"] == \"yes\",\n    }\n    print(json.dumps(record, ensure_ascii=False))",
    "method": "DictReader обращается к столбцам по имени, поэтому их порядок в файле неважен. В CSV всё — строки, типы задаём явно. Разбирать строки через split(\",\") нельзя: запятая внутри кавычек сломала бы запись. Такой вывод, по объекту в строке, — это JSON Lines.",
    "tests": [
     {
      "input": "id,name,price,active\n1,Чай,120.5,yes\n2,\"Соль, перец\",,no",
      "expected": "{\"id\": 1, \"name\": \"Чай\", \"price\": 120.5, \"active\": true}\n{\"id\": 2, \"name\": \"Соль, перец\", \"price\": null, \"active\": false}"
     },
     {
      "input": "active,price,name,id\nyes,10,\"Кафе \"\"Юг\"\"\",7",
      "expected": "{\"id\": 7, \"name\": \"Кафе \\\"Юг\\\"\", \"price\": 10.0, \"active\": true}"
     },
     {
      "input": "id,name,price,active\n5,A & B,0,no",
      "expected": "{\"id\": 5, \"name\": \"A & B\", \"price\": 0.0, \"active\": false}"
     }
    ]
   },
   {
    "q": "Напишите писателя XML для записей из JSON.\n\nВходные данные:\nОдна строка — JSON-список объектов с ключами id (целое число), name (строка) и tags (список строк, ключа может не быть).\n\nВыходные данные:\nXML с отступом в два пробела: корень products, в нём для каждой записи product с атрибутом id, внутри name с названием и, если метки есть, элемент tags с элементами tag. Если меток нет, элемент tags не создаётся.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport xml.etree.ElementTree as ET\n\nroot = ET.Element(\"products\")\nfor row in json.loads(input()):\n    item = ET.SubElement(root, \"product\", id=str(row[\"id\"]))\n    ET.SubElement(item, \"name\").text = row[\"name\"]\n    if row.get(\"tags\"):\n        tags = ET.SubElement(item, \"tags\")\n        for tag in row[\"tags\"]:\n            ET.SubElement(tags, \"tag\").text = tag\nET.indent(root, space=\"  \")\nprint(ET.tostring(root, encoding=\"unicode\"))",
    "method": "Список в XML — это повторяющиеся элементы внутри общего. row.get(\"tags\") обрабатывает сразу два случая: ключа нет и список пустой. Число id переводим в строку, иначе запись закончится ошибкой TypeError.",
    "tests": [
     {
      "input": "[{\"id\": 1, \"name\": \"Чай & мёд\", \"tags\": [\"a\", \"b\"]}]",
      "expected": "<products>\n  <product id=\"1\">\n    <name>Чай &amp; мёд</name>\n    <tags>\n      <tag>a</tag>\n      <tag>b</tag>\n    </tags>\n  </product>\n</products>"
     },
     {
      "input": "[{\"id\": 2, \"name\": \"Кофе\"}, {\"id\": 3, \"name\": \"Соль\", \"tags\": []}]",
      "expected": "<products>\n  <product id=\"2\">\n    <name>Кофе</name>\n  </product>\n  <product id=\"3\">\n    <name>Соль</name>\n  </product>\n</products>"
     },
     {
      "input": "[]",
      "expected": "<products />"
     }
    ]
   },
   {
    "q": "Переведите XML в CSV, не зная названий полей заранее.\n\nВходные данные:\nОдна строка — XML: корень, внутри записи с одинаковым именем тега, внутри записи — элементы-поля с текстом. У разных записей могут быть разные поля, внутри одной записи имена не повторяются.\n\nВыходные данные:\nCSV с заголовком (модуль csv, lineterminator=\"\\n\"). Столбцы — все встреченные поля в порядке первого появления. Если поля у записи нет или оно пустое, ячейка пустая.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\nimport xml.etree.ElementTree as ET\n\nrows = []\ncolumns = {}\nfor item in ET.fromstring(input()):\n    row = {field.tag: field.text or \"\" for field in item}\n    rows.append(row)\n    columns.update(dict.fromkeys(row))\nwriter = csv.DictWriter(sys.stdout, fieldnames=list(columns), restval=\"\", lineterminator=\"\\n\")\nwriter.writeheader()\nwriter.writerows(rows)",
    "method": "Сначала читаем все записи и собираем названия столбцов: по первой записи судить нельзя. Словарь вместо множества сохраняет порядок появления. restval задаёт, что писать в отсутствующие ячейки. У пустого элемента text равен None, поэтому нужна замена на пустую строку.",
    "tests": [
     {
      "input": "<s><p><id>1</id><name>Чай</name></p><p><id>2</id><price>300</price></p></s>",
      "expected": "id,name,price\n1,Чай,\n2,,300"
     },
     {
      "input": "<list><row><a>x, y</a><b/></row></list>",
      "expected": "a,b\n\"x, y\","
     },
     {
      "input": "<d><r><z>1</z><a>2</a></r><r><a>3</a><z>4</z></r></d>",
      "expected": "z,a\n1,2\n4,3"
     }
    ]
   },
   {
    "q": "Напишите слой проверки записей с отчётом о причинах.\n\nВходные данные:\nОдна строка — JSON-список объектов. Правила: id — целое число больше нуля и не повторяется среди принятых записей; name — непустая строка (одни пробелы не считаются); qty — целое число от 0 до 1000. Логические значения числами не считаются.\n\nВыходные данные:\nДля каждой плохой записи строка «запись N: поля», где N — номер с единицы, а поля — имена неверных полей через запятую и пробел в порядке id, name, qty. Затем строка «Принято: a, отклонено: b». Затем для каждого поля, в котором были ошибки, строка «поле: сколько раз» — по убыванию количества, при равенстве по алфавиту.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom collections import Counter\n\ndef is_int(value):\n    return isinstance(value, int) and not isinstance(value, bool)\n\nseen = set()\nreasons = Counter()\nrejected = 0\nrows = json.loads(input())\nfor number, row in enumerate(rows, 1):\n    bad = []\n    id_, name, qty = row.get(\"id\"), row.get(\"name\"), row.get(\"qty\")\n    if not is_int(id_) or id_ <= 0 or id_ in seen:\n        bad.append(\"id\")\n    if not isinstance(name, str) or not name.strip():\n        bad.append(\"name\")\n    if not is_int(qty) or not 0 <= qty <= 1000:\n        bad.append(\"qty\")\n    if bad:\n        rejected += 1\n        reasons.update(bad)\n        print(f\"запись {number}: {', '.join(bad)}\")\n    else:\n        seen.add(id_)\nprint(f\"Принято: {len(rows) - rejected}, отклонено: {rejected}\")\nfor field, count in sorted(reasons.items(), key=lambda pair: (-pair[1], pair[0])):\n    print(f\"{field}: {count}\")",
    "method": "Проверяем все поля, а не останавливаемся на первой ошибке: человек исправит запись за один раз. id запоминаем только у принятых записей. Порядок в условиях важен: сначала тип, потом сравнение, иначе сравнение None с нулём вызовет TypeError.",
    "tests": [
     {
      "input": "[{\"id\": 1, \"name\": \"Чай\", \"qty\": 5}, {\"id\": 1, \"name\": \" \", \"qty\": 5}, {\"id\": \"2\", \"name\": \"Кофе\", \"qty\": 1001}]",
      "expected": "запись 2: id, name\nзапись 3: id, qty\nПринято: 1, отклонено: 2\nid: 2\nname: 1\nqty: 1"
     },
     {
      "input": "[{\"id\": 3, \"name\": \"A\", \"qty\": 0}, {\"id\": 4, \"name\": \"B\", \"qty\": 1000}]",
      "expected": "Принято: 2, отклонено: 0"
     },
     {
      "input": "[{\"id\": 5, \"name\": \"\", \"qty\": 1}, {\"id\": 5, \"name\": \"Мёд\", \"qty\": true}, {\"id\": 5, \"name\": \"Мёд\", \"qty\": 7}]",
      "expected": "запись 1: name\nзапись 2: qty\nПринято: 1, отклонено: 2\nname: 1\nqty: 1"
     }
    ]
   },
   {
    "q": "Разверните вложенный JSON в плоскую таблицу CSV.\n\nВходные данные:\nОдна строка — JSON-список объектов. Значения — строки, целые числа, null, вложенные объекты и списки строк.\n\nВыходные данные:\nCSV с заголовком (lineterminator=\"\\n\"). Имя столбца для вложенного значения — путь через точку, например address.city. Список строк складывается в одну ячейку через знак |. Столбцы расположены по алфавиту. null и отсутствующие значения — пустые ячейки. Для защиты от CSV-инъекции к строковой ячейке, которая начинается с =, +, - или @, в начало добавляется апостроф.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport json\nimport sys\n\ndef flatten(record, prefix=\"\"):\n    flat = {}\n    for key, value in record.items():\n        if isinstance(value, dict):\n            flat.update(flatten(value, f\"{prefix}{key}.\"))\n        else:\n            if isinstance(value, list):\n                value = \"|\".join(value)\n            if isinstance(value, str) and value.startswith((\"=\", \"+\", \"-\", \"@\")):\n                value = \"'\" + value\n            flat[prefix + key] = value\n    return flat\n\nrows = [flatten(record) for record in json.loads(input())]\ncolumns = sorted({name for row in rows for name in row})\nwriter = csv.DictWriter(sys.stdout, fieldnames=columns, restval=\"\", lineterminator=\"\\n\")\nwriter.writeheader()\nwriter.writerows(rows)",
    "method": "Рекурсия передаёт вниз начало имени столбца. None модуль csv сам пишет пустой ячейкой. Апостроф добавляем только строкам: отрицательное число -5 безопасно и должно остаться числом. Строка с формулой иначе выполнилась бы при открытии в Excel.",
    "tests": [
     {
      "input": "[{\"id\": 1, \"address\": {\"city\": \"Уфа\", \"zip\": null}, \"tags\": [\"a\", \"b\"]}, {\"id\": 2, \"note\": \"=1+1\"}]",
      "expected": "address.city,address.zip,id,note,tags\nУфа,,1,,a|b\n,,2,'=1+1,"
     },
     {
      "input": "[{\"n\": -5, \"s\": \"-5\"}]",
      "expected": "n,s\n-5,'-5"
     },
     {
      "input": "[{\"a\": {\"b\": {\"c\": \"x, y\"}}}, {\"a\": {\"b\": {\"c\": \"z\"}, \"d\": 1}}]",
      "expected": "a.b.c,a.d\n\"x, y\",\nz,1"
     }
    ]
   },
   {
    "q": "Сверьте данные до и после преобразования: исходный CSV и полученный JSON.\n\nВходные данные:\nСначала CSV с заголовком (первый столбец — id), затем строка =====, затем одна строка — JSON-список объектов. Значения в JSON могут быть числами, в CSV всё — строки: значения равны, если совпадают после превращения в строку. Набор полей одинаковый, id внутри каждого файла не повторяются.\n\nВыходные данные:\nСообщения по порядку: для каждого id из CSV в порядке файла — «id: потерян», если его нет в JSON, или «id: поле: было A, стало B» для каждого отличия в порядке столбцов. Затем для каждого id, который есть только в JSON, — «id: лишний». Если отличий нет — «Данные совпадают».",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport io\nimport json\nimport sys\n\ntable, document = sys.stdin.read().split(\"\\n=====\\n\")\nbefore = {row[\"id\"]: row for row in csv.DictReader(io.StringIO(table))}\nafter = {str(row[\"id\"]): row for row in json.loads(document)}\nmessages = []\nfor key, row in before.items():\n    if key not in after:\n        messages.append(f\"{key}: потерян\")\n        continue\n    for name, value in row.items():\n        new = str(after[key][name])\n        if value != new:\n            messages.append(f\"{key}: {name}: было {value}, стало {new}\")\nmessages += [f\"{key}: лишний\" for key in after if key not in before]\nprint(\"\\n\".join(messages) if messages else \"Данные совпадают\")",
    "method": "Оба набора превращаем в словари по id, тогда порядок записей неважен. id в JSON — число, поэтому приводим его к строке. Второй тест показывает типичную потерю: артикул 007 стал числом 7. Сверка находит такие ошибки, которые глазами не заметить.",
    "tests": [
     {
      "input": "id,name,price\n1,Чай,120\n2,Кофе,300\n=====\n[{\"id\": 2, \"name\": \"Кофе\", \"price\": 300}, {\"id\": 1, \"name\": \"Чай\", \"price\": 120}]",
      "expected": "Данные совпадают"
     },
     {
      "input": "id,code,name\n1,007,Чай\n2,15,Кофе\n=====\n[{\"id\": 1, \"code\": 7, \"name\": \"Чай зелёный\"}, {\"id\": 3, \"code\": 1, \"name\": \"Соль\"}]",
      "expected": "1: code: было 007, стало 7\n1: name: было Чай, стало Чай зелёный\n2: потерян\n3: лишний"
     },
     {
      "input": "id,x\n5,1.50\n=====\n[{\"id\": 5, \"x\": 1.5}]",
      "expected": "5: x: было 1.50, стало 1.5"
     }
    ]
   },
   {
    "q": "Соберите универсальный конвертер с читателями и писателями.\n\nВходные данные:\nПервая строка — два слова через пробел: исходный и нужный формат (csv, json или xml). Остальной ввод — данные. Записи состоят из одинаковых полей, все значения — строки, записей хотя бы одна. CSV — с заголовком. JSON — список объектов. XML — корень, внутри записи, внутри записей элементы-поля (пустых нет).\n\nВыходные данные:\nДанные в нужном формате. csv: с заголовком, lineterminator=\"\\n\". json: одна строка json.dumps с ensure_ascii=False. xml: корень rows, записи row, отступ два пробела. Если входные данные не разбираются, выведите «Ошибка: не удалось прочитать » и название формата.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport io\nimport json\nimport sys\nimport xml.etree.ElementTree as ET\n\ndef read_csv(text):\n    return list(csv.DictReader(io.StringIO(text)))\n\ndef read_xml(text):\n    return [{field.tag: field.text for field in row} for row in ET.fromstring(text)]\n\ndef write_csv(rows):\n    out = io.StringIO()\n    writer = csv.DictWriter(out, fieldnames=list(rows[0]), lineterminator=\"\\n\")\n    writer.writeheader()\n    writer.writerows(rows)\n    return out.getvalue()\n\ndef write_json(rows):\n    return json.dumps(rows, ensure_ascii=False)\n\ndef write_xml(rows):\n    root = ET.Element(\"rows\")\n    for row in rows:\n        item = ET.SubElement(root, \"row\")\n        for name, value in row.items():\n            ET.SubElement(item, name).text = value\n    ET.indent(root, space=\"  \")\n    return ET.tostring(root, encoding=\"unicode\")\n\nREADERS = {\"csv\": read_csv, \"json\": json.loads, \"xml\": read_xml}\nWRITERS = {\"csv\": write_csv, \"json\": write_json, \"xml\": write_xml}\n\nsource, target = input().split()\ntry:\n    rows = READERS[source](sys.stdin.read())\nexcept (ValueError, ET.ParseError):\n    print(f\"Ошибка: не удалось прочитать {source}\")\nelse:\n    print(WRITERS[target](rows))",
    "method": "Общая модель здесь — список словарей. Словари READERS и WRITERS заменяют девять отдельных функций и длинную цепочку if. JSONDecodeError — разновидность ValueError, а ParseError нужно назвать отдельно. Блок else у try выполняется, только если чтение удалось.",
    "tests": [
     {
      "input": "csv xml\nid,name\n1,Чай & мёд\n2,\"Соль, перец\"",
      "expected": "<rows>\n  <row>\n    <id>1</id>\n    <name>Чай &amp; мёд</name>\n  </row>\n  <row>\n    <id>2</id>\n    <name>Соль, перец</name>\n  </row>\n</rows>"
     },
     {
      "input": "xml csv\n<shop><p><id>1</id><name>Кафе \"Юг\"</name></p></shop>",
      "expected": "id,name\n1,\"Кафе \"\"Юг\"\"\""
     },
     {
      "input": "json csv\n[{\"id\": \"1\"",
      "expected": "Ошибка: не удалось прочитать json"
     }
    ]
   },
   {
    "q": "Итоговая задача: приёмник прайс-листов. Прочитайте товары из нескольких файлов разных форматов, проверьте, объедините и выведите отчёт.\n\nВходные данные:\nНесколько файлов подряд. Перед каждым стоит строка вида «== имя.расширение», расширение — csv, json или xml. CSV: заголовок id,name,price. JSON: список объектов с теми же ключами. XML: корень и элементы product с атрибутом id и потомками name и price.\n\nВыходные данные:\nДля каждого файла по порядку: если он не разбирается — «имя: файл не читается», иначе «имя: принято a, отклонено b». Запись принимается, если id — целое неотрицательное число (строка из цифр или число), name не пустое, price — неотрицательное число (Decimal). Если такой id уже был принят раньше, новая запись заменяет старую. Потом пустая строка и принятые товары по возрастанию id: «id;name;price», цена с двумя знаками. Последняя строка — «Итого: k товаров на сумму s», сумма с двумя знаками.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport io\nimport json\nimport re\nimport sys\nimport xml.etree.ElementTree as ET\nfrom decimal import Decimal, InvalidOperation\n\ndef read_csv(text):\n    return list(csv.DictReader(io.StringIO(text)))\n\ndef read_xml(text):\n    return [{\"id\": p.get(\"id\"), \"name\": p.findtext(\"name\"), \"price\": p.findtext(\"price\")}\n            for p in ET.fromstring(text).iter(\"product\")]\n\nREADERS = {\"csv\": read_csv, \"json\": json.loads, \"xml\": read_xml}\n\ndef check(raw):\n    id_text = str(raw.get(\"id\"))\n    name = raw.get(\"name\") or \"\"\n    if not re.fullmatch(r\"[0-9]+\", id_text) or not name:\n        return None\n    try:\n        price = Decimal(str(raw.get(\"price\")))\n    except InvalidOperation:\n        return None\n    if not price.is_finite() or price < 0:\n        return None\n    return int(id_text), name, price\n\nproducts = {}\nparts = re.split(r\"^== (.+)\\n\", sys.stdin.read(), flags=re.M)\nfor file_name, text in zip(parts[1::2], parts[2::2]):\n    kind = file_name.rsplit(\".\", 1)[1]\n    try:\n        rows = READERS[kind](text)\n    except (ValueError, ET.ParseError):\n        print(f\"{file_name}: файл не читается\")\n        continue\n    checked = [check(row) for row in rows]\n    good = [item for item in checked if item]\n    for id_, name, price in good:\n        products[id_] = (name, price)\n    print(f\"{file_name}: принято {len(good)}, отклонено {len(rows) - len(good)}\")\nprint()\nfor id_ in sorted(products):\n    name, price = products[id_]\n    print(f\"{id_};{name};{price:.2f}\")\ntotal = sum((price for _, price in products.values()), Decimal(0))\nprint(f\"Итого: {len(products)} товаров на сумму {total:.2f}\")",
    "method": "re.split со скобками в образце оставляет имена файлов в списке: на нечётных местах имена, на чётных — тексты. Срезы с шагом 2 собирают их в пары. Плохой файл не мешает остальным, плохая запись не мешает файлу. Словарь по id сам выполняет замену старой записи. Отсутствующие поля дают None, и проверка их отклоняет.",
    "tests": [
     {
      "input": "== a.csv\nid,name,price\n1,Чай,120.50\nx,Кофе,300\n== b.json\n[{\"id\": 1, \"name\": \"Чай чёрный\", \"price\": 130}, {\"id\": 2, \"name\": \"Мёд\", \"price\": \"0.05\"}]\n== c.xml\n<products><product id=\"3\"><name>Соль &amp; перец</name><price>45</price></product></products>",
      "expected": "a.csv: принято 1, отклонено 1\nb.json: принято 2, отклонено 0\nc.xml: принято 1, отклонено 0\n\n1;Чай чёрный;130.00\n2;Мёд;0.05\n3;Соль & перец;45.00\nИтого: 3 товаров на сумму 175.05"
     },
     {
      "input": "== bad.json\n[{\"id\": 1\n== ok.csv\nid,name,price\n10,\"Кофе, зерно\",300",
      "expected": "bad.json: файл не читается\nok.csv: принято 1, отклонено 0\n\n10;Кофе, зерно;300.00\nИтого: 1 товаров на сумму 300.00"
     },
     {
      "input": "== x.xml\n<products><product id=\"1\"><name>A</name></product><product id=\"2\"><price>5</price></product></products>",
      "expected": "x.xml: принято 0, отклонено 2\n\nИтого: 0 товаров на сумму 0.00"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Зачем нужна единая модель данных посередине конвертера?",
    "o": [
     "Чтобы файлы занимали меньше места",
     "Чтобы не нужно было проверять данные",
     "Чтобы на каждый формат писать только читателя и писателя",
     "Чтобы программа работала без библиотек"
    ],
    "a": 2,
    "e": "Без модели для пяти форматов понадобилось бы 20 функций «из одного в другой»."
   },
   {
    "q": "Где правильнее проверять данные?",
    "o": [
     "В одном слое между чтением и записью",
     "В каждом читателе по-своему",
     "В каждом писателе перед записью",
     "Только в отчёте"
    ],
    "a": 0,
    "e": "Общая проверка пишется один раз и одинакова для всех форматов."
   },
   {
    "q": "В строке 7 файла плохая цена. Как поступить конвертеру?",
    "o": [
     "Остановить работу и удалить файл",
     "Отклонить эту запись, указать её номер и продолжить",
     "Подставить цену 0 и ничего не сообщать",
     "Пропустить все строки после седьмой"
    ],
    "a": 1,
    "e": "Ошибка одной записи не должна мешать остальным, но и скрывать её нельзя."
   },
   {
    "q": "Файл JSON обрезан и не разбирается. Что делать?",
    "o": [
     "Прочитать его как CSV",
     "Записать пустой результат и сообщить об успехе",
     "Сообщить об ошибке файла и не продолжать с ним",
     "Угадать недостающие скобки"
    ],
    "a": 2,
    "e": "Верить части испорченного файла нельзя."
   },
   {
    "q": "Почему цену хранят в Decimal?",
    "o": [
     "Он занимает меньше памяти",
     "Он сам добавляет знак валюты",
     "Он считает десятичные дроби точно",
     "Его умеет записывать модуль json"
    ],
    "a": 2,
    "e": "У float копейки накапливают погрешность: 0.1 + 0.2 не равно 0.3. А json, наоборот, Decimal сам не пишет."
   },
   {
    "q": "Зачем писать сначала во временный файл?",
    "o": [
     "Так запись идёт быстрее",
     "Так файл сжимается",
     "При сбое старый файл останется целым",
     "Иначе нельзя выбрать кодировку"
    ],
    "a": 2,
    "e": "Готовый временный файл заменяет старый одним действием."
   },
   {
    "q": "Что даёт запись raise FormatError(...) from e?",
    "o": [
     "Скрывает исходную ошибку",
     "Сохраняет исходную ошибку как причину новой",
     "Повторяет чтение файла",
     "Превращает ошибку в предупреждение"
    ],
    "a": 1,
    "e": "Остальной код ловит одно своё исключение, а подробности не теряются."
   },
   {
    "q": "Как положить список меток в CSV?",
    "o": [
     "Никак, CSV хранит только числа",
     "Договориться о разделителе внутри ячейки и описать это",
     "CSV сам создаст вложенную таблицу",
     "Записать метки в имя файла"
    ],
    "a": 1,
    "e": "CSV плоский, поэтому список складывают в одну ячейку, например через знак |."
   },
   {
    "q": "Почему отчёт печатают в sys.stderr, а не вместе с данными?",
    "o": [
     "В stderr текст печатается быстрее",
     "Иначе не видны русские буквы",
     "Так требует формат JSON",
     "Чтобы отчёт не попал внутрь результата"
    ],
    "a": 3,
    "e": "Данные идут в обычный вывод, и их можно передать другой программе."
   },
   {
    "q": "Как надёжнее всего проверить конвертер?",
    "o": [
     "Посмотреть, что файл создался",
     "Преобразовать туда и обратно и сравнить записи",
     "Сравнить размеры файлов",
     "Запустить программу два раза подряд"
    ],
    "a": 1,
    "e": "Сравнивают именно записи: пробелы и кавычки в тексте могут отличаться и без потери данных."
   }
  ]
 }
]);
