addLessons("automation", [
 {
  "id": "au-2-1",
  "body": "## Таблица, которую откроет любой коллега\nCSV удобен программам, но люди работают в Excel. Им нужны листы, заголовки, деньги с двумя знаками и итог внизу. Теперь такие таблицы будет собирать скрипт: прочитает чужие файлы `.xlsx`, посчитает итоги и сохранит отчёт.\n\n## openpyxl: книга, лист, ячейка\nБиблиотека `openpyxl` читает и создаёт файлы `.xlsx` без самого Excel, поэтому скрипт работает и на сервере. Её ставят в виртуальное окружение проекта:\n```bash\npython -m pip install openpyxl\n```\nТри главных понятия:\n- **книга** (`Workbook`) — весь файл;\n- **лист** (`Worksheet`) — одна вкладка книги;\n- **ячейка** (`Cell`) — одно значение. Её адрес состоит из буквы столбца и номера строки: `B3`.\n\n```python\nfrom openpyxl import Workbook, load_workbook\n\nbook = Workbook()              # новая книга сразу с одним листом\nsheet = book.active\nsheet.title = \"Продажи\"\nsheet.append([\"Товар\", \"Цена\", \"Количество\"])\nsheet.append([\"Чай\", 250, 4])\nsheet.append([\"Кофе\", 900.5, 2])\nsheet[\"D1\"] = \"Сумма\"\nsheet.cell(row=2, column=4, value=1000)\nbook.save(\"sales.xlsx\")\n\nbook = load_workbook(\"sales.xlsx\")\nsheet = book[\"Продажи\"]\nprint(book.sheetnames, sheet.max_row, sheet.max_column)    # ['Продажи'] 3 4\nprint(sheet[\"A2\"].value, sheet.cell(3, 2).value)           # Чай 900.5\nprint(sheet[\"D3\"].value)                                   # None\n```\n- `append()` дописывает строку под последней занятой.\n- Строки и столбцы нумеруются **с единицы**, а не с нуля.\n- У пустой ячейки значение `None`.\n- Без `save()` на диск ничего не попадёт. Если файл уже есть, `save()` молча заменит его.\n\n### Обход строк\nМетод `iter_rows()` выдаёт строки по очереди. С `values_only=True` приходят сразу значения, без объектов ячеек, а `min_row=2` пропускает заголовок:\n```python\nfrom openpyxl import Workbook\n\nbook = Workbook()\nsheet = book.active\nfor row in [[\"Товар\", \"Цена\"], [\"Чай\", 250], [None, None], [\"Кофе\", 900]]:\n    sheet.append(row)\n\ntotal = 0\nfor name, price in sheet.iter_rows(min_row=2, values_only=True):\n    if name is None:\n        continue\n    total += price\nprint(total)    # 1150\n```\nПроверка на `None` нужна почти всегда: в файлах от людей встречаются пустые строки, а `max_row` считает и те, где осталось только оформление.\n\n### Столбцы ищем по названию\nВставят новый столбец — и номер 2 укажет не туда. Надёжнее прочитать заголовок и сделать словарь для каждой строки:\n```python\nfrom openpyxl import Workbook\n\nbook = Workbook()\nsheet = book.active\nsheet.append([\"Код\", \"Товар\", \"Цена\"])\nsheet.append([\"007\", \"Чай\", 250])\n\nrows = sheet.iter_rows(values_only=True)\nheader = next(rows)\nrecords = [dict(zip(header, row)) for row in rows]\nprint(records[0][\"Цена\"], records[0][\"Код\"])    # 250 007\n```\n\n### Типы значений\nЯчейка хранит тип: число, текст, дату, логическое значение или формулу. Какой тип вы передали, такой и запишется. Число в виде строки `\"250\"` станет **текстом**, и функция СУММ его пропустит. Поэтому данные из CSV сначала превращают в `float`, `Decimal` или `date`, а коды вроде `007` нарочно оставляют строками, чтобы не исчезли нули.\n\nДату Excel хранит как число дней: 1 мая 2026 года — это 46143. `openpyxl` переводит его сам, но такие числа попадутся вам в чужих CSV. Отсчёт ведут от 30 декабря 1899 года:\n```python\nfrom datetime import date, timedelta\n\nprint(date(1899, 12, 30) + timedelta(days=46143))    # 2026-05-01\nprint((date(2026, 5, 1) - date(1899, 12, 30)).days)  # 46143\n```\nПравило верно для дат начиная с 1 марта 1900 года.\n\n### Что внутри файла\nФайл `.xlsx` — обычный ZIP-архив с документами XML. Это легко увидеть:\n```python\nimport zipfile\nfrom openpyxl import Workbook\n\nbook = Workbook()\nbook.active[\"B2\"] = 15\nbook.save(\"small.xlsx\")\nwith zipfile.ZipFile(\"small.xlsx\") as archive:\n    print(\"xl/worksheets/sheet1.xml\" in archive.namelist())    # True\n    xml = archive.read(\"xl/worksheets/sheet1.xml\").decode()\nstart = xml.index(\"<c \")\nprint(xml[start:xml.index(\"</c>\") + 4])    # <c r=\"B2\" t=\"n\"><v>15</v></c>\n```\nТег `c` — ячейка, `r` — её адрес, `t` — тип, `v` — значение. Сам Excel тексты обычно складывает в отдельный файл `xl/sharedStrings.xml`, а в ячейке с `t=\"s\"` оставляет номер строки из него, начиная с нуля. Если `t` нет, в ячейке число.\n\nСтарый формат `.xls` устроен иначе, `openpyxl` его не открывает. Такой файл пересохраняют в `.xlsx`.\n\n## Формулы и стили\n### Формулы\nСтрока, которая начинается с `=`, становится формулой. Функции пишут **по-английски** и с запятой между аргументами: `SUM`, `AVERAGE`, `IF`, `ROUND`. В русском Excel человек увидит привычные СУММ и ЕСЛИ.\n```python\nfrom openpyxl import Workbook, load_workbook\n\nbook = Workbook()\nsheet = book.active\nsheet.append([\"Товар\", \"Цена\", \"Количество\", \"Сумма\"])\nfor name, price, count in [(\"Чай\", 250, 4), (\"Кофе\", 900, 2)]:\n    row = sheet.max_row + 1\n    sheet.append([name, price, count, f\"=B{row}*C{row}\"])\nlast = sheet.max_row\nsheet.append([\"Итого\", None, None, f\"=SUM(D2:D{last})\"])\nbook.save(\"formula.xlsx\")\n\nprint(sheet[\"D2\"].value, sheet[\"D4\"].value)                # =B2*C2 =SUM(D2:D3)\nbook = load_workbook(\"formula.xlsx\", data_only=True)\nprint(book.active[\"D4\"].value)                             # None\n```\nПоследняя строка удивляет новичков. `openpyxl` **не вычисляет** формулы, он только хранит их текст. Результат считает Excel, когда открывает файл, и записывает его рядом при сохранении. Режим `data_only=True` читает этот сохранённый результат. Если файл создал скрипт и Excel его ещё не открывал, результата нет.\n\nОтсюда практическое правило:\n- нужны итоги **в самом скрипте** (для письма или проверки) — считайте их в Python;\n- человек будет менять числа в таблице — пишите формулы;\n- чужой файл откройте с `data_only=True`, чтобы получить числа. Но **не сохраняйте** такую книгу поверх исходной: вместо формул останутся числа.\n\n> Данные от посторонних людей могут начинаться с «=». Чтобы текст не стал формулой, после записи задайте тип ячейки: sheet[\"A3\"].data_type = \"s\".\n\n### Оформление\nСтили лежат в модуле `openpyxl.styles`. Стиль — отдельный объект, его присваивают ячейке целиком:\n```python\nfrom datetime import date\nfrom openpyxl import Workbook\nfrom openpyxl.styles import Alignment, Font, PatternFill\nfrom openpyxl.utils import get_column_letter\n\nbook = Workbook()\nsheet = book.active\nsheet.append([\"Дата\", \"Клиент\", \"Сумма\", \"Доля\"])\nsheet.append([date(2026, 5, 1), \"ООО «Ромашка»\", 120500.5, 0.25])\n\nfor cell in sheet[1]:                       # все ячейки первой строки\n    cell.font = Font(bold=True, color=\"FFFFFF\")\n    cell.fill = PatternFill(\"solid\", fgColor=\"2E7D32\")\n    cell.alignment = Alignment(horizontal=\"center\")\n\nsheet[\"A2\"].number_format = \"DD.MM.YYYY\"\nsheet[\"C2\"].number_format = \"#,##0.00\"\nsheet[\"D2\"].number_format = \"0%\"\n\nfor number, width in enumerate([12, 30, 14, 8], start=1):\n    sheet.column_dimensions[get_column_letter(number)].width = width\nsheet.freeze_panes = \"A2\"                   # шапка не уезжает при прокрутке\nsheet.auto_filter.ref = sheet.dimensions    # кнопки фильтра\nbook.save(\"style.xlsx\")\nprint(sheet[\"C2\"].value, sheet[\"C2\"].number_format, sheet.dimensions)\n# 120500.5 #,##0.00 A1:D2\n```\n- **Формат числа** меняет вид, а не значение: в ячейке по-прежнему `120500.5`. Запись `#,##0.00` значит «разделять тысячи и показывать две цифры после точки», а сами знаки возьмутся из настроек компьютера.\n- Проценты хранят долей: `0.25` с форматом `0%` выглядит как 25%.\n- `get_column_letter(28)` возвращает `AB`, а `column_index_from_string(\"AB\")` — `28`.\n- Стиля «для всего столбца» на готовых ячейках нет: пройдите по ним циклом.\n\n\n## Сводный отчёт\nТипичная задача: филиалы прислали по файлу, а начальнику нужен один. Снова работаем по шагам: собрать, проверить, посчитать, записать.\n```python\nfrom collections import defaultdict\nfrom pathlib import Path\nfrom openpyxl import Workbook, load_workbook\nfrom openpyxl.styles import Font\n\nNEED = {\"Товар\", \"Сумма\"}\n\ndef make_source(path, rows):                # заменяет присланные файлы\n    book = Workbook()\n    for row in rows:\n        book.active.append(row)\n    book.save(path)\n\nfolder = Path(\"branches\")\nfolder.mkdir()\nmake_source(folder / \"kazan.xlsx\", [[\"Товар\", \"Сумма\"], [\"Чай\", 100], [\"Кофе\", 300]])\nmake_source(folder / \"omsk.xlsx\", [[\"Сумма\", \"Товар\"], [50, \"Чай\"], [\"нет\", \"Кофе\"]])\nmake_source(folder / \"perm.xlsx\", [[\"Товар\", \"Цена\"], [\"Чай\", 10]])\n\ntotal = defaultdict(float)\nproblems = []\nfor path in sorted(folder.glob(\"*.xlsx\")):\n    if path.name.startswith(\"~$\"):          # временный файл открытой книги\n        continue\n    book = load_workbook(path, data_only=True)\n    rows = book.active.iter_rows(values_only=True)\n    header = next(rows)\n    if not NEED <= set(header):\n        problems.append(f\"{path.name}: нет столбцов {sorted(NEED - set(header))}\")\n        continue\n    for number, row in enumerate(rows, start=2):\n        record = dict(zip(header, row))\n        if not isinstance(record[\"Сумма\"], (int, float)):\n            problems.append(f\"{path.name}, строка {number}: сумма {record['Сумма']!r}\")\n            continue\n        total[record[\"Товар\"]] += record[\"Сумма\"]\n\nreport = Workbook()\nsheet = report.active\nsheet.title = \"Итоги\"\nsheet.append([\"Товар\", \"Сумма\"])\nfor name, amount in sorted(total.items(), key=lambda item: -item[1]):\n    sheet.append([name, amount])\nsheet.append([\"Всего\", f\"=SUM(B2:B{sheet.max_row})\"])\nfor cell in [*sheet[1], *sheet[sheet.max_row]]:\n    cell.font = Font(bold=True)\nerrors = report.create_sheet(\"Проблемы\")\nfor text in problems:\n    errors.append([text])\nreport.save(\"report.xlsx\")\n\nprint(dict(total))         # {'Чай': 150.0, 'Кофе': 300.0}\nprint(*problems, sep=\"\\n\")\n# omsk.xlsx, строка 3: сумма 'нет'\n# perm.xlsx: нет столбцов ['Сумма']\nprint(report.sheetnames)   # ['Итоги', 'Проблемы']\n```\nПорядок столбцов в файлах разный, но мы ищем их по названию. Проблемы не скрыты: для них есть отдельный лист. Папка с отчётом — не та, из которой мы читаем, иначе завтра скрипт примет вчерашний отчёт за исходные данные.\n\nСложный фирменный вид не рисуйте кодом. Пусть человек сделает пустой **шаблон** в Excel, а скрипт откроет его, впишет значения и сохранит **под новым именем**.\n\nБольшие файлы открывайте с `load_workbook(path, read_only=True)`: строки читаются по одной и не занимают всю память. После работы такую книгу закрывают методом `close()`.\n\n## pandas и Excel\nЗнакомый вам pandas тоже читает и пишет `.xlsx`, а внутри использует `openpyxl`, который нужно установить. Таблицу он берёт целиком, поэтому группировки получаются короткими:\n```python\nimport pandas as pd\nfrom openpyxl.styles import Font\n\npd.DataFrame({\"Код\": [\"007\", \"010\", \"007\"], \"Сумма\": [100, 250, 50]}).to_excel(\"in.xlsx\", index=False)\n\ndata = pd.read_excel(\"in.xlsx\", sheet_name=0, dtype={\"Код\": str})\nsummary = data.groupby(\"Код\", as_index=False)[\"Сумма\"].sum()\nwith pd.ExcelWriter(\"out.xlsx\", engine=\"openpyxl\") as writer:\n    summary.to_excel(writer, sheet_name=\"Итоги\", index=False)\n    data.to_excel(writer, sheet_name=\"Данные\", index=False)\n    sheet = writer.sheets[\"Итоги\"]          # обычный лист openpyxl\n    sheet.column_dimensions[\"A\"].width = 15\n    sheet[\"B2\"].font = Font(bold=True)\nprint(summary.values.tolist())    # [['007', 150], ['010', 250]]\n```\n- `index=False` убирает лишний столбец с номерами строк.\n- `dtype={\"Код\": str}` просит читать коды как текст.\n- `sheet_name=None` при чтении вернёт словарь со всеми листами сразу.\n- `ExcelWriter` позволяет записать несколько листов в один файл. Если вызвать `to_excel(\"out.xlsx\")` дважды, второй вызов заменит весь файл.\n\nЧто выбрать? Посчитать и соединить таблицы — pandas. Оформить, вставить формулы, заполнить шаблон — openpyxl.\n\n## Типичные ошибки\n- Файл открыт в Excel, и на Windows `save()` вызывает `PermissionError`. Сообщите об этом человеку или сохраните под другим именем.\n- Пишут `=СУММ(A1;A2)`. Excel ждёт в файле `=SUM(A1,A2)`, а вместо результата покажет ошибку.\n- Числа записывают строками, и итог в таблице равен нулю.\n- Правят чужой файл и сохраняют поверх: сложные элементы, например фигуры, openpyxl не сохранит. Работайте с копией.\n\n## Итоги\n- Книга состоит из листов, лист — из ячеек; счёт идёт с единицы.\n- Столбцы находите по заголовку, пустые строки пропускайте.\n- Формулы пишут по-английски, а считает их Excel, не Python.\n- Формат числа меняет вид значения, но не само значение.\n- Сводный отчёт показывает и итоги, и проблемы исходных файлов.\n- pandas считает, `openpyxl` оформляет.",
  "tasks": [
   {
    "q": "Переведите номер столбца Excel в буквы. После Z идёт AA, затем AB и так далее, после AZ — BA. Готовой функции здесь нет, напишите перевод сами.\n\nВходные данные:\nПервая строка — целое число n от 1 до 50.\nДальше n строк, в каждой — целое число от 1 до 16384 (номер столбца).\n\nВыходные данные:\nn строк: буквы столбца в порядке ввода.",
    "lang": "python",
    "starter": "",
    "solution": "def letters(number):\n    result = \"\"\n    while number:\n        number, rest = divmod(number - 1, 26)\n        result = chr(ord(\"A\") + rest) + result\n    return result\n\nfor _ in range(int(input())):\n    print(letters(int(input())))",
    "method": "Это похоже на перевод в систему счисления с 26 цифрами, но нуля в ней нет: цифры идут от 1 до 26. Поэтому перед делением вычитаем единицу. Остаток даёт последнюю букву, частное — всё, что левее. Число 16384 — последний столбец листа, XFD.",
    "tests": [
     {
      "input": "4\n1\n26\n27\n28",
      "expected": "A\nZ\nAA\nAB"
     },
     {
      "input": "3\n52\n53\n16384",
      "expected": "AZ\nBA\nXFD"
     },
     {
      "input": "2\n702\n703",
      "expected": "ZZ\nAAA"
     }
    ]
   },
   {
    "q": "Напишите код с openpyxl: создайте новую книгу, назовите её активный лист «Склад», добавьте строку заголовков «Товар», «Остаток» и строку «Чай», 15 методом append. Сохраните книгу в файл stock.xlsx.\n\nЧто нужно написать:\nКод на Python целиком, с импортом. Переменные называйте book и sheet. Остаток запишите числом, а не текстом.",
    "lang": "text",
    "starter": "from openpyxl import Workbook",
    "solution": "from openpyxl import Workbook\n\nbook = Workbook()\nsheet = book.active\nsheet.title = \"Склад\"\nsheet.append([\"Товар\", \"Остаток\"])\nsheet.append([\"Чай\", 15])\nbook.save(\"stock.xlsx\")",
    "method": "Новая книга уже содержит один лист, его отдаёт book.active. Метод append принимает список значений одной строки. Число пишем без кавычек, чтобы Excel мог его складывать. Сохранение стоит последним: всё, что сделано после него, в файл не попадёт.",
    "tests": [
     {
      "check": "has(/book\\s*=\\s*(openpyxl\\.)?Workbook\\(\\s*\\)/) && has(/sheet\\s*=\\s*book\\.active\\b/) && has(/sheet\\.title\\s*=\\s*[\"']Склад[\"']/)",
      "label": "Создана книга, взят и назван активный лист"
     },
     {
      "check": "has(/sheet\\.append\\(\\s*[\\[(]\\s*[\"']Товар[\"']\\s*,\\s*[\"']Остаток[\"']\\s*,?\\s*[\\])]\\s*\\)[\\s\\S]*sheet\\.append\\(\\s*[\\[(]\\s*[\"']Чай[\"']\\s*,\\s*15\\s*,?\\s*[\\])]\\s*\\)/)",
      "label": "Добавлены заголовки и строка с числом 15"
     },
     {
      "check": "has(/append[\\s\\S]*book\\.save\\(\\s*(filename\\s*=\\s*)?[\"']stock\\.xlsx[\"']\\s*\\)\\s*$/)",
      "label": "Книга сохранена в конце"
     }
    ]
   },
   {
    "q": "Превратите даты из чужой выгрузки в обычный вид. Excel хранит дату числом дней, отсчёт идёт от 30 декабря 1899 года. Дробная часть числа — это время суток: 0.5 означает полдень.\n\nВходные данные:\nПервая строка — целое число n от 1 до 50.\nДальше n строк, в каждой — число от 61 до 80000, целое или дробное с точкой.\n\nВыходные данные:\nn строк. Для целого числа — дата вида ДД.ММ.ГГГГ. Для числа с точкой — дата и время вида ДД.ММ.ГГГГ ЧЧ:ММ. Время округлите до ближайшей минуты.",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import datetime, timedelta\n\nSTART = datetime(1899, 12, 30)\nfor _ in range(int(input())):\n    text = input().strip()\n    if \".\" in text:\n        minutes = round(float(text) * 24 * 60)\n        print(f\"{START + timedelta(minutes=minutes):%d.%m.%Y %H:%M}\")\n    else:\n        print(f\"{START + timedelta(days=int(text)):%d.%m.%Y}\")",
    "method": "К начальной дате прибавляем нужное число дней через timedelta. Дробное число удобнее сразу перевести в целое количество минут: так исчезает погрешность дробей, а округление, которое переходит за полночь, само сдвинет дату. Такие числа появляются, когда столбец с датами сохранили в CSV в общем формате.",
    "tests": [
     {
      "input": "3\n46143\n46143.5\n45292",
      "expected": "01.05.2026\n01.05.2026 12:00\n01.01.2024"
     },
     {
      "input": "2\n61\n46023.99999",
      "expected": "01.03.1900\n02.01.2026 00:00"
     },
     {
      "input": "2\n46143.3958333\n60000.0",
      "expected": "01.05.2026 09:30\n08.04.2064 00:00"
     }
    ]
   },
   {
    "q": "Прочитайте лист так, как его хранит сам файл .xlsx. Соберите значения строк из XML листа. У ячейки c атрибут r — адрес, t — тип, значение лежит во вложенном теге v. Если t равен «s», то в v номер текста из списка общих строк, счёт с нуля. Если t нет, в v число. Пространства имён здесь убраны.\n\nВходные данные:\nПервая строка — общие тексты через «|» (хотя бы один).\nВторая строка — XML листа без переводов строк: тег sheetData, в нём теги row, в них теги c. Столбцов не больше 26, пустые ячейки пропущены и в XML не записаны.\n\nВыходные данные:\nПо одной строке на каждый тег row: значения ячеек от столбца A до последней ячейки этой строки через «;». На месте пропущенной ячейки — пустая строка. Если в row нет ячеек, выведите «-».",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\nshared = input().split(\"|\")\nroot = ET.fromstring(input())\nfor row in root.iter(\"row\"):\n    values = []\n    for cell in row.iter(\"c\"):\n        column = ord(cell.get(\"r\")[0]) - ord(\"A\")\n        while len(values) < column:\n            values.append(\"\")\n        text = cell.findtext(\"v\")\n        values.append(shared[int(text)] if cell.get(\"t\") == \"s\" else text)\n    print(\";\".join(values) if values else \"-\")",
    "method": "Файл не хранит пустые ячейки, поэтому порядковый номер тега c не равен номеру столбца. Столбец узнаём по букве адреса, а пропуски заполняем пустыми строками. Тексты Excel держит в отдельном списке: повторяющееся слово записано один раз, а в ячейках стоит его номер.",
    "tests": [
     {
      "input": "Товар|Цена|Чай\n<sheetData><row r=\"1\"><c r=\"A1\" t=\"s\"><v>0</v></c><c r=\"B1\" t=\"s\"><v>1</v></c></row><row r=\"2\"><c r=\"A2\" t=\"s\"><v>2</v></c><c r=\"B2\"><v>250</v></c></row></sheetData>",
      "expected": "Товар;Цена\nЧай;250"
     },
     {
      "input": "да\n<sheetData><row r=\"1\"><c r=\"B1\" t=\"s\"><v>0</v></c><c r=\"E1\"><v>0</v></c></row><row r=\"2\"></row><row r=\"3\"><c r=\"A3\"><v>1.5</v></c></row></sheetData>",
      "expected": ";да;;;0\n-\n1.5"
     },
     {
      "input": "x|y\n<sheetData><row r=\"5\"><c r=\"A5\" t=\"s\"><v>1</v></c><c r=\"B5\" t=\"s\"><v>1</v></c><c r=\"C5\" t=\"s\"><v>0</v></c></row></sheetData>",
      "expected": "y;y;x"
     }
    ]
   },
   {
    "q": "Оформите готовый лист отчёта с помощью openpyxl. В ячейку B10 запишите формулу суммы ячеек от B2 до B9, сделайте ячейку B10 жирной и задайте ей формат числа с разделением тысяч и двумя знаками после точки. Столбцу A задайте ширину 25, а первую строку закрепите при прокрутке.\n\nЧто нужно написать:\nКод на Python: импорт Font и пять действий с листом. Лист уже лежит в переменной sheet, открывать и сохранять книгу не нужно.",
    "lang": "text",
    "starter": "from openpyxl.styles import Font",
    "solution": "from openpyxl.styles import Font\n\nsheet[\"B10\"] = \"=SUM(B2:B9)\"\nsheet[\"B10\"].font = Font(bold=True)\nsheet[\"B10\"].number_format = \"#,##0.00\"\nsheet.column_dimensions[\"A\"].width = 25\nsheet.freeze_panes = \"A2\"",
    "method": "Формулу пишем английским именем функции. Формат числа меняет только внешний вид, сумма в ячейке остаётся точной. В freeze_panes указывают первую ячейку, которая должна прокручиваться: всё, что выше A2, остаётся на месте.",
    "tests": [
     {
      "check": "has(/sheet(\\[\\s*[\"']B10[\"']\\s*\\](\\.value)?\\s*=\\s*|\\.cell\\(\\s*(row\\s*=\\s*)?10\\s*,\\s*(column\\s*=\\s*)?2\\s*(,\\s*(value\\s*=\\s*)?|\\)\\.value\\s*=\\s*))[\"']=\\s*SUM\\(\\s*\\$?B\\$?2\\s*:\\s*\\$?B\\$?9\\s*\\)[\"']/i)",
      "label": "Формула суммы в B10"
     },
     {
      "check": "has(/\\.font\\s*=\\s*(\\w+\\.)*Font\\([^)]*\\b(bold|b)\\s*=\\s*True/) && has(/\\.number_format\\s*=\\s*[\"']#,##0\\.00[\"']/)",
      "label": "Жирный шрифт и формат числа"
     },
     {
      "check": "has(/column_dimensions\\[\\s*[\"']A[\"']\\s*\\]\\.width\\s*=\\s*25(\\.0)?\\s*$/m) && has(/sheet\\.freeze_panes\\s*=\\s*([\"']A2[\"']|sheet\\[\\s*[\"']A2[\"']\\s*\\])/)",
      "label": "Ширина столбца A и закреплённая шапка"
     }
    ]
   },
   {
    "q": "Решите, каким типом записать в Excel каждое значение из CSV. Проверяйте правила по порядку.\n1) Пустая строка — «пусто».\n2) Только цифры, первая из них 0, и цифр больше одной — «текст»: это код.\n3) Только цифры, и их больше 15 — «текст»: Excel потеряет последние цифры.\n4) Число: необязательный минус, цифры, между которыми могут быть пробелы, и необязательная дробная часть после точки или запятой — «число».\n5) Существующая дата вида ДД.ММ.ГГГГ — «дата».\n6) Всё остальное — «текст».\n\nВходные данные:\nПервая строка — целое число n от 1 до 50.\nДальше n строк: значения, возможно пустые. Пробелы по краям не важны.\n\nВыходные данные:\nn строк вида «тип» или «тип: значение». Для числа значение — с двумя знаками после точки, для даты — ГГГГ-ММ-ДД, для текста — сам текст без пробелов по краям. Для пустой строки — только слово «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom datetime import datetime\nfrom decimal import Decimal\n\ndef classify(text):\n    if not text:\n        return \"пусто\"\n    if re.fullmatch(r\"0[0-9]+|[0-9]{16,}\", text):\n        return f\"текст: {text}\"\n    if re.fullmatch(r\"-?[0-9][0-9 ]*([.,][0-9]+)?\", text):\n        number = Decimal(text.replace(\" \", \"\").replace(\",\", \".\"))\n        return f\"число: {number:.2f}\"\n    if re.fullmatch(r\"[0-9]{2}\\.[0-9]{2}\\.[0-9]{4}\", text):\n        try:\n            return f\"дата: {datetime.strptime(text, '%d.%m.%Y'):%Y-%m-%d}\"\n        except ValueError:\n            pass\n    return f\"текст: {text}\"\n\nfor _ in range(int(input())):\n    print(classify(input().strip()))",
    "method": "Порядок правил важен: код с ведущим нулём и длинный номер состоят из цифр, поэтому их отсекаем раньше, чем дойдём до чисел. Шаблон отличает дату по виду, а strptime проверяет, что такой день существует. Строка «=1+1» остаётся текстом: записывая её в книгу, задайте ячейке тип «s».",
    "tests": [
     {
      "input": "5\n1 200,50\n007\n01.05.2026\n\n=1+1",
      "expected": "число: 1200.50\nтекст: 007\nдата: 2026-05-01\nпусто\nтекст: =1+1"
     },
     {
      "input": "4\n31.02.2026\n-15\n4000123412341234\n0",
      "expected": "текст: 31.02.2026\nчисло: -15.00\nтекст: 4000123412341234\nчисло: 0.00"
     },
     {
      "input": "3\n  10.5\n12 шт\n0.1",
      "expected": "число: 10.50\nтекст: 12 шт\nчисло: 0.10"
     }
    ]
   },
   {
    "q": "Составьте отчёт с промежуточными итогами. Отсортируйте продажи по отделам и под каждым отделом поставьте строку с формулой суммы. В самом конце — общий итог, который складывает только промежуточные итоги.\n\nВходные данные:\nПервая строка — целое число n от 1 до 100.\nДальше n строк «отдел;товар;сумма»: тексты без точки с запятой, сумма — целое число от 0 до 1000000.\n\nВыходные данные:\nСтроки листа, начиная с первой. Ячейки столбцов A, B, C разделены знаком «;».\nПервая строка — «Отдел;Товар;Сумма». Дальше отделы по алфавиту, внутри отдела продажи в порядке ввода. После каждого отдела строка «Итого <отдел>;;=SUM(Cx:Cy)», где x и y — первая и последняя строка продаж отдела.\nПоследняя строка — «Всего;;=Ca+Cb+…» со ссылками на все промежуточные итоги.",
    "lang": "python",
    "starter": "",
    "solution": "groups = {}\nfor _ in range(int(input())):\n    department, product, amount = input().split(\";\")\n    groups.setdefault(department, []).append((product, amount))\n\nsheet = [[\"Отдел\", \"Товар\", \"Сумма\"]]\nsubtotals = []\nfor department in sorted(groups):\n    first = len(sheet) + 1\n    for product, amount in groups[department]:\n        sheet.append([department, product, amount])\n    sheet.append([f\"Итого {department}\", \"\", f\"=SUM(C{first}:C{len(sheet)})\"])\n    subtotals.append(f\"C{len(sheet)}\")\nsheet.append([\"Всего\", \"\", \"=\" + \"+\".join(subtotals)])\n\nfor row in sheet:\n    print(\";\".join(row))",
    "method": "Номер будущей строки всегда равен длине списка плюс один, поэтому считать его отдельно не нужно. Формулу составляем до вызова append, когда длина списка ещё указывает на последнюю продажу. Общий итог складывает промежуточные: сумма по всему столбцу посчитала бы каждую продажу дважды.",
    "tests": [
     {
      "input": "4\nЧай;Зелёный;100\nКофе;Арабика;300\nЧай;Чёрный;50\nКофе;Робуста;200",
      "expected": "Отдел;Товар;Сумма\nКофе;Арабика;300\nКофе;Робуста;200\nИтого Кофе;;=SUM(C2:C3)\nЧай;Зелёный;100\nЧай;Чёрный;50\nИтого Чай;;=SUM(C5:C6)\nВсего;;=C4+C7"
     },
     {
      "input": "1\nСыр;Гауда;0",
      "expected": "Отдел;Товар;Сумма\nСыр;Гауда;0\nИтого Сыр;;=SUM(C2:C2)\nВсего;;=C3"
     },
     {
      "input": "3\nВ;x;1\nБ;y;2\nА;z;3",
      "expected": "Отдел;Товар;Сумма\nА;z;3\nИтого А;;=SUM(C2:C2)\nБ;y;2\nИтого Б;;=SUM(C4:C4)\nВ;x;1\nИтого В;;=SUM(C6:C6)\nВсего;;=C3+C5+C7"
     }
    ]
   },
   {
    "q": "Напишите код с pandas, который собирает книгу report.xlsx из двух готовых таблиц. Таблицу summary запишите на лист «Итоги», таблицу data — на лист «Данные», обе без столбца с номерами строк.\n\nЧто нужно написать:\nКод на Python с импортом pandas под именем pd. Таблицы summary и data уже существуют. Откройте файл один раз через ExcelWriter и блок with, дайте ему имя writer.",
    "lang": "text",
    "starter": "import pandas as pd",
    "solution": "import pandas as pd\n\nwith pd.ExcelWriter(\"report.xlsx\", engine=\"openpyxl\") as writer:\n    summary.to_excel(writer, sheet_name=\"Итоги\", index=False)\n    data.to_excel(writer, sheet_name=\"Данные\", index=False)",
    "method": "Если передать в to_excel имя файла дважды, второй вызов заменит книгу, и лист «Итоги» пропадёт. Объект ExcelWriter держит книгу открытой, а блок with сохраняет её в конце. Параметр index=False убирает столбец 0, 1, 2, который людям не нужен.",
    "tests": [
     {
      "check": "has(/with\\s+(pd|pandas)\\.ExcelWriter\\(\\s*(path\\s*=\\s*)?[\"']report\\.xlsx[\"'][^)]*\\)\\s+as\\s+writer\\s*:/)",
      "label": "Файл открыт через ExcelWriter в блоке with"
     },
     {
      "check": "has(/summary\\.to_excel\\(\\s*(excel_writer\\s*=\\s*)?writer\\s*,(?=[^)]*[\"']Итоги[\"'])(?=[^)]*index\\s*=\\s*(False|0))[^)]*\\)/)",
      "label": "summary записана на лист «Итоги» без индекса"
     },
     {
      "check": "has(/data\\.to_excel\\(\\s*(excel_writer\\s*=\\s*)?writer\\s*,(?=[^)]*[\"']Данные[\"'])(?=[^)]*index\\s*=\\s*(False|0))[^)]*\\)/)",
      "label": "data записана на лист «Данные» без индекса"
     }
    ]
   },
   {
    "q": "Сведите файлы филиалов в один отчёт. Столбцы в файлах идут в разном порядке, их нужно искать по названию. Файл, где нет столбца «Товар» или «Сумма», целиком пропустите и запишите в проблемы. Строку, где сумма не целое неотрицательное число, тоже пропустите и запишите.\n\nВходные данные:\nПервая строка — целое число k от 1 до 10 (файлы).\nКаждый файл описан так: строка «имя;m», где m от 0 до 50 — число строк данных; строка заголовков; m строк данных. Ячейки разделены «;», их количество в строках одного файла одинаково.\n\nВыходные данные:\nСтроки «товар;сумма»: сначала большие суммы, при равенстве — по алфавиту. Затем строка «Всего;s».\nЗатем проблемы в порядке ввода: «имя: нет столбца X» (если нет обоих — «имя: нет столбца Сумма, Товар») или «имя, строка r: V», где r — номер строки в файле (заголовок — строка 1), V — содержимое ячейки с суммой.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import defaultdict\n\nNEED = {\"Товар\", \"Сумма\"}\ntotal = defaultdict(int)\nproblems = []\nfor _ in range(int(input())):\n    name, count = input().split(\";\")\n    header = input().split(\";\")\n    rows = [input().split(\";\") for _ in range(int(count))]\n    missing = NEED - set(header)\n    if missing:\n        problems.append(f\"{name}: нет столбца {', '.join(sorted(missing))}\")\n        continue\n    for number, row in enumerate(rows, start=2):\n        record = dict(zip(header, row))\n        if record[\"Сумма\"].isdecimal():\n            total[record[\"Товар\"]] += int(record[\"Сумма\"])\n        else:\n            problems.append(f\"{name}, строка {number}: {record['Сумма']}\")\n\nfor product, amount in sorted(total.items(), key=lambda item: (-item[1], item[0])):\n    print(f\"{product};{amount}\")\nprint(f\"Всего;{sum(total.values())}\")\nfor text in problems:\n    print(text)",
    "method": "Строки файла читаем полностью, даже если файл не подходит, иначе они попадут в следующий. Разность множеств сразу показывает, каких столбцов не хватает. Словарь из заголовка и строки убирает зависимость от порядка столбцов. Проблемы копим в списке: один плохой файл не останавливает отчёт.",
    "tests": [
     {
      "input": "3\nkazan;2\nТовар;Сумма\nЧай;100\nКофе;300\nomsk;2\nСумма;Склад;Товар\n50;1;Чай\nнет;2;Кофе\nperm;1\nТовар;Цена\nЧай;10",
      "expected": "Кофе;300\nЧай;150\nВсего;450\nomsk, строка 3: нет\nperm: нет столбца Сумма"
     },
     {
      "input": "1\na;1\nИмя;Возраст\nАнна;30",
      "expected": "Всего;0\na: нет столбца Сумма, Товар"
     },
     {
      "input": "2\na;2\nСумма;Товар\n5;Б\n-5;Б\nb;1\nТовар;Сумма\nА;5",
      "expected": "А;5\nБ;5\nВсего;10\na, строка 3: -5"
     }
    ]
   },
   {
    "q": "Напишите маленький вычислитель формул: посчитайте лист так, как это делает Excel. Формулы ссылаются на другие ячейки, в том числе на ячейки с формулами.\n\nВходные данные:\nПервая строка — целое число n от 1 до 50.\nДальше n строк «адрес значение»: адрес из одной заглавной латинской буквы и номера от 1 до 99. Значение — целое число от -1000 до 1000 или формула одного из двух видов: «=SUM(A1:B3)» (сумма прямоугольника) или «=A1*B1», где знак — «+», «-» или «*», а по краям адреса. Пробелов в формулах нет. Ячейки, которых нет в списке, равны 0.\nПоследняя строка — адреса через пробел.\n\nВыходные данные:\nДля каждого адреса из последней строки — строка «адрес = число». Если значение зависит само от себя (по кругу), вместо числа выведите «цикл».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\ncells = {}\nfor _ in range(int(input())):\n    address, value = input().split()\n    cells[address] = value\n\ndef expand(first, last):\n    for code in range(ord(first[0]), ord(last[0]) + 1):\n        for row in range(int(first[1:]), int(last[1:]) + 1):\n            yield f\"{chr(code)}{row}\"\n\ndef calc(address, path=()):\n    if address in path:\n        raise ValueError(\"цикл\")\n    text = cells.get(address, \"0\")\n    if not text.startswith(\"=\"):\n        return int(text)\n    path = (*path, address)\n    match = re.fullmatch(r\"=SUM\\(([A-Z]\\d+):([A-Z]\\d+)\\)\", text)\n    if match:\n        return sum(calc(item, path) for item in expand(*match.groups()))\n    left, sign, right = re.fullmatch(r\"=([A-Z]\\d+)([-+*])([A-Z]\\d+)\", text).groups()\n    a, b = calc(left, path), calc(right, path)\n    return {\"+\": a + b, \"-\": a - b, \"*\": a * b}[sign]\n\nfor address in input().split():\n    try:\n        print(address, \"=\", calc(address))\n    except ValueError:\n        print(address, \"= цикл\")",
    "method": "Функция calc вызывает сама себя для каждой ячейки из формулы. Кортеж path хранит путь от начальной ячейки: если адрес встретился второй раз, формула ходит по кругу, и рекурсия никогда бы не закончилась. Excel в таком случае показывает предупреждение о циклической ссылке. Сам openpyxl ничего подобного не делает, он только хранит текст формул.",
    "tests": [
     {
      "input": "6\nB2 250\nC2 4\nD2 =B2*C2\nD3 300\nD4 =SUM(D2:D3)\nD5 =D4-B2\nD4 D5",
      "expected": "D4 = 1300\nD5 = 1050"
     },
     {
      "input": "4\nA1 =B1+C1\nB1 =A1*C1\nC1 2\nA3 =SUM(A1:A2)\nA1 C1 A3 Z9",
      "expected": "A1 = цикл\nC1 = 2\nA3 = цикл\nZ9 = 0"
     },
     {
      "input": "5\nA1 1\nA2 2\nB1 3\nB2 -10\nC1 =SUM(A1:B2)\nC1",
      "expected": "C1 = -4"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое active у книги openpyxl?",
    "o": [
     "Ячейка, на которой стоит курсор",
     "Признак того, что книга сохранена",
     "Лист, который открыт в книге сейчас",
     "Список всех непустых листов книги"
    ],
    "a": 2,
    "e": "У новой книги всего один лист, его и возвращает book.active. К остальным обращаются по имени: book[\"Итоги\"]."
   },
   {
    "q": "Скрипт записал формулу и сохранил файл. Что вернёт эта ячейка при чтении с data_only=True?",
    "o": [
     "None, потому что формулу ещё никто не посчитал",
     "Результат, потому что openpyxl считает его сам",
     "Текст формулы вместе со знаком равенства",
     "Ноль, пока формулу не пересчитают вручную"
    ],
    "a": 0,
    "e": "Результат записывает Excel, когда открывает и сохраняет файл. Библиотека openpyxl формулы не вычисляет."
   },
   {
    "q": "Как правильно записать формулу суммы через openpyxl?",
    "o": [
     "=СУММ(B2:B9)",
     "=SUM(B2:B9)",
     "SUM(B2:B9)",
     "=SUM(B2;B9)"
    ],
    "a": 1,
    "e": "Внутри файла имена функций английские, в начале нужен знак «=», а диапазон пишут через двоеточие."
   },
   {
    "q": "В столбце «Сумма» функция СУММ показывает 0, хотя числа видны. Почему?",
    "o": [
     "У ячеек не задан формат числа",
     "В столбце больше тысячи строк",
     "Числа записаны в ячейки как строки",
     "Столбец уже, чем длина чисел"
    ],
    "a": 2,
    "e": "Текст «250» выглядит как число, но в сумме не участвует. Перед записью преобразуйте его в число."
   },
   {
    "q": "Что меняет number_format = \"#,##0.00\"?",
    "o": [
     "Значение: оно округляется до двух знаков",
     "Тип ячейки: число становится текстом",
     "Только вид числа, значение остаётся прежним",
     "Ширину столбца под число с копейками"
    ],
    "a": 2,
    "e": "В ячейке по-прежнему лежит исходное число со всеми знаками, и формулы берут именно его."
   },
   {
    "q": "Почему столбцы лучше искать по заголовку, а не по номеру?",
    "o": [
     "По номеру столбца openpyxl работает намного медленнее",
     "Номера столбцов доступны только для первого листа",
     "В присланном файле порядок столбцов может поменяться",
     "По номеру можно только записывать, но не читать"
    ],
    "a": 2,
    "e": "Вставленный столбец сдвинет номера, и скрипт молча посчитает не то. Название останется прежним."
   },
   {
    "q": "Что такое файл .xlsx внутри?",
    "o": [
     "Текстовая таблица с разделителем",
     "ZIP-архив с документами XML",
     "База данных SQLite с листами",
     "Зашифрованный двоичный файл"
    ],
    "a": 1,
    "e": "Его можно открыть модулем zipfile и увидеть листы в папке xl/worksheets."
   },
   {
    "q": "Вы дважды вызвали to_excel(\"out.xlsx\") с разными листами. Что будет в файле?",
    "o": [
     "Оба листа в порядке вызовов",
     "Только лист из второго вызова",
     "Только лист из первого вызова",
     "Один лист с двумя таблицами подряд"
    ],
    "a": 1,
    "e": "Каждый вызов с именем файла создаёт книгу заново. Чтобы листов было несколько, нужен ExcelWriter."
   },
   {
    "q": "Чем опасно открыть чужую книгу с data_only=True и сохранить её поверх?",
    "o": [
     "Файл превратится в старый формат .xls",
     "Из книги исчезнут все заголовки",
     "Числа в ячейках станут текстом",
     "Вместо формул в файле останутся числа"
    ],
    "a": 3,
    "e": "В этом режиме openpyxl не видит формул, поэтому и записать их обратно не может."
   },
   {
    "q": "Зачем в сводном отчёте отдельный лист «Проблемы»?",
    "o": [
     "Чтобы итоги на первом листе считались быстрее",
     "Чтобы человек узнал, какие данные не вошли в итог",
     "Чтобы Excel не показывал предупреждений при открытии",
     "Чтобы openpyxl смог сохранить книгу без ошибок"
    ],
    "a": 1,
    "e": "Отчёт, который молча пропустил целый филиал, хуже отсутствия отчёта: ему поверят."
   }
  ]
 },
 {
  "id": "au-2-2",
  "body": "## Отчёт — это ответ, а не данные\nТаблица на тысячу строк — это данные. **Отчёт** отвечает на вопрос человека: «Сколько продали? Лучше или хуже, чем в прошлом месяце? Что делать?» Поэтому хороший отчёт начинается с вывода, а подробности стоят ниже.\n\nУдобный порядок:\n- заголовок с периодом и датой составления;\n- главный вывод одной-двумя фразами;\n- таблица с ключевыми числами и, если нужно, график;\n- откуда взяты данные и что в них не вошло.\n\nФормат выбирают по тому, что с отчётом будут делать:\n- **Word** — договор или письмо, которое человек ещё поправит;\n- **PDF** — готовый документ: одинаково выглядит везде, его печатают и подписывают;\n- **HTML** — отчёт, который читают в браузере или в письме;\n- **Excel** — если получатель будет считать дальше сам.\n\n## Сначала данные, потом вид\nНе смешивайте расчёты с оформлением. Одна функция считает и возвращает обычный словарь, а другие превращают его в документ. Тогда расчёт легко проверить тестом, а новый формат не требует переписывать всё:\n```python\ndef build(sales, previous):\n    total = sum(amount for name, amount in sales)\n    change = (total - previous) / previous * 100 if previous else None\n    return {\"total\": total, \"change\": change, \"best\": max(sales, key=lambda s: s[1])[0]}\n\ndef conclusion(data):\n    if data[\"change\"] is None:\n        trend = \"сравнить не с чем\"\n    else:\n        word = \"больше\" if data[\"change\"] >= 0 else \"меньше\"\n        trend = f\"на {abs(data['change']):.1f}% {word}, чем в прошлом месяце\"\n    return f\"Продажи: {data['total']} руб., {trend}. Лидер — {data['best']}.\"\n\ndata = build([(\"Чай\", 300), (\"Кофе\", 780)], previous=1200)\nprint(conclusion(data))\n# Продажи: 1080 руб., на 10.0% меньше, чем в прошлом месяце. Лидер — Кофе.\n```\nОбратите внимание на `previous`: в первый месяц сравнивать не с чем, и деление на ноль сломало бы отчёт.\n\n## Word\nФайлы `.docx` создаёт библиотека `python-docx`. При установке и при импорте имена разные: `python -m pip install python-docx`, но `import docx`.\n\nДокумент состоит из **абзацев** (`paragraph`), а абзац — из **фрагментов** (`run`): кусков текста с одинаковым оформлением.\n```python\nfrom docx import Document\n\ndocument = Document()\ndocument.add_heading(\"Отчёт за май 2026\", level=1)\nparagraph = document.add_paragraph(\"Продажи: \")\nparagraph.add_run(\"1 080 руб.\").bold = True\n\ntable = document.add_table(rows=1, cols=2)\ntable.style = \"Table Grid\"                  # таблица с рамками\ntable.rows[0].cells[0].text = \"Товар\"\ntable.rows[0].cells[1].text = \"Сумма\"\nfor name, amount in [(\"Чай\", 300), (\"Кофе\", 780)]:\n    cells = table.add_row().cells\n    cells[0].text = name\n    cells[1].text = str(amount)             # только строки\ndocument.save(\"report.docx\")\n\ndocument = Document(\"report.docx\")\nprint([p.text for p in document.paragraphs])    # ['Отчёт за май 2026', 'Продажи: 1 080 руб.']\nprint([[c.text for c in row.cells] for row in document.tables[0].rows])\n# [['Товар', 'Сумма'], ['Чай', '300'], ['Кофе', '780']]\n```\nКартинку вставляет `document.add_picture(\"chart.png\", width=Cm(15))`, где `Cm` берут из `docx.shared`, а новую страницу начинает `document.add_page_break()`. Текст из таблиц в список `paragraphs` не попадает, его читают через `tables`.\n\n### Заполняем шаблон\nДоговор рисовать кодом не стоит. Человек готовит документ с метками вида `{{name}}`, а скрипт подставляет значения. Здесь ждёт ловушка: Word делит текст на фрагменты как ему удобно, и метка может оказаться разорванной.\n```python\nfrom docx import Document\n\ndef fill(paragraph, values):\n    text = paragraph.text\n    for key, value in values.items():\n        text = text.replace(\"{{\" + key + \"}}\", value)\n    if text != paragraph.text:\n        paragraph.runs[0].text = text\n        for run in paragraph.runs[1:]:\n            run.text = \"\"\n\ndocument = Document()\nparagraph = document.add_paragraph(\"Клиент: {{na\")\nparagraph.add_run(\"me}}\")\nprint([run.text for run in paragraph.runs])    # ['Клиент: {{na', 'me}}']\nfill(paragraph, {\"name\": \"ООО «Ромашка»\"})\nprint(paragraph.text)                          # Клиент: ООО «Ромашка»\n```\nФункция собирает текст абзаца целиком, меняет метку и кладёт всё в первый фрагмент. Цена — весь абзац получает оформление первого фрагмента, поэтому метку лучше держать в отдельном абзаце или ячейке. Ячейка таблицы тоже содержит абзацы: пройдите по `cell.paragraphs`. Если шаблоны сложные, с циклами и условиями, возьмите библиотеку `docxtpl`: она понимает знакомый вам синтаксис Jinja2.\n\nПосле заполнения проверьте, не осталось ли в документе `{{`. Отправить клиенту договор с меткой вместо имени очень неловко.\n\n## PDF\nPDF описывает страницу точно: вот буква, вот её место. Там обычно нет абзацев и таблиц, поэтому такой файл легко показать и трудно разобрать.\n\n### Прочитать, склеить, разделить\nС готовыми файлами работает библиотека `pypdf`. Чтобы было что читать, примеры сначала создают PDF с пустыми страницами:\n```python\nfrom pypdf import PdfReader, PdfWriter\n\ndef blank(path, pages):\n    writer = PdfWriter()\n    for _ in range(pages):\n        writer.add_blank_page(width=595, height=842)    # A4 в пунктах\n    writer.write(path)\n\nblank(\"act.pdf\", 1)\nblank(\"contract.pdf\", 5)\n\nwriter = PdfWriter()\nwriter.append(\"act.pdf\")                       # файл целиком\nwriter.append(\"contract.pdf\", pages=(0, 2))    # страницы с номерами 0 и 1\nwriter.write(\"all.pdf\")\n\nreader = PdfReader(\"all.pdf\")\nprint(len(reader.pages))                       # 3\nprint(repr(reader.pages[0].extract_text()))    # ''\n```\n- Страницы считаются **с нуля**, а в `pages=(0, 2)` конец не входит, как в срезе.\n- Отдельную страницу добавляет `writer.add_page(reader.pages[3])`.\n- `extract_text()` возвращает текст страницы. Порядок слов и пробелы бывают странными, ведь в файле записаны координаты, а не предложения.\n- Пустая строка часто значит, что страница — это **скан**, то есть картинка. Тогда нужно распознавание текста (OCR), например программа Tesseract.\n- Таблицы удобнее доставать библиотекой `pdfplumber`.\n- Файл с паролем открывают так: `PdfReader(\"x.pdf\", password=\"…\")`.\n\n> Найденные в PDF суммы всегда сверяйте с контрольным итогом: слипшиеся столбцы легко превращают 15 и 300 в 15300.\n\n### Создать PDF\nСоздаёт документы `reportlab`. Из готовых блоков составляют список, а библиотека сама делит его на страницы. Встроенные шрифты **не знают русских букв** и покажут квадраты, поэтому нужен файл шрифта `.ttf`. Возьмём DejaVu, который приходит вместе с `matplotlib`:\n```python\nfrom pathlib import Path\nimport matplotlib\nfrom pypdf import PdfReader\nfrom reportlab.lib.styles import ParagraphStyle\nfrom reportlab.pdfbase import pdfmetrics\nfrom reportlab.pdfbase.ttfonts import TTFont\nfrom reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table\n\nfont = Path(matplotlib.get_data_path()) / \"fonts/ttf/DejaVuSans.ttf\"\npdfmetrics.registerFont(TTFont(\"DejaVu\", font))\ntitle = ParagraphStyle(\"title\", fontName=\"DejaVu\", fontSize=18, leading=24)\n\ntable = Table([[\"Товар\", \"Сумма\"], [\"Чай\", \"300\"], [\"Кофе\", \"780\"]], repeatRows=1)\ntable.setStyle([\n    (\"FONTNAME\", (0, 0), (-1, -1), \"DejaVu\"),    # от первой ячейки до последней\n    (\"GRID\", (0, 0), (-1, -1), 0.5, \"grey\"),\n    (\"ALIGN\", (1, 0), (1, -1), \"RIGHT\"),\n])\nSimpleDocTemplate(\"report.pdf\").build([Paragraph(\"Отчёт за май\", title), Spacer(1, 12), table])\n\nprint(PdfReader(\"report.pdf\").pages[0].extract_text())\n# Отчёт за май\n# Товар Сумма\n# Чай 300\n# Кофе 780\n```\nАдрес ячейки здесь — пара «столбец, строка» с нуля, а `-1` значит «последний». `repeatRows=1` повторяет шапку на каждой странице. Внутри `Paragraph` работают простые теги вроде `<b>`, поэтому чужой текст пропускайте через `html.escape()`.\n\n### PDF из готового документа\nЧасто проще сделать HTML или Word и превратить его в PDF готовой программой:\n```bash\ngoogle-chrome --headless --print-to-pdf=report.pdf report.html\nsoffice --headless --convert-to pdf report.docx\n```\nПервая команда запускает браузер Chrome без окна, вторая — LibreOffice. Имя программы зависит от системы. Запускают их из скрипта через `subprocess.run([...], check=True)`.\n\n## HTML-отчёт\nБраузер есть у каждого, а HTML вы уже знаете. Отчёт делают **одним файлом**: стили кладут в `<style>`, картинки — внутрь страницы. Такой файл можно переслать, и ничего не потеряется.\n```python\nfrom html import escape\nfrom pathlib import Path\n\ndef html_report(title, rows):\n    body = \"\\n\".join(\n        f\"<tr><td>{escape(name)}</td><td class='num'>{amount}</td></tr>\" for name, amount in rows\n    )\n    return f\"\"\"<!DOCTYPE html>\n<html lang=\"ru\"><head><meta charset=\"utf-8\"><title>{escape(title)}</title>\n<style>td, th {{ border: 1px solid #ccc; padding: 6px }} .num {{ text-align: right }}</style>\n</head><body><h1>{escape(title)}</h1>\n<table><tr><th>Товар</th><th>Сумма</th></tr>\n{body}\n</table></body></html>\"\"\"\n\npage = html_report(\"Отчёт за май\", [(\"Чай <зелёный>\", 300)])\nPath(\"report.html\").write_text(page, encoding=\"utf-8\")\nprint(page.splitlines()[5])\n# <tr><td>Чай &lt;зелёный&gt;</td><td class='num'>300</td></tr>\n```\n`escape()` обязателен: название товара со знаком `<` сломает страницу, а чужой текст с тегом `<script>` выполнится в браузере читателя. Фигурные скобки стилей внутри f-строки удваивают. Когда страница становится больше, берите шаблоны Jinja2 с включённым `autoescape`.\n\n## Графики в отчёте\nГрафик нужен, чтобы увидеть то, чего не видно в числах: рост, провал, лидера. Сравнить несколько значений помогают столбцы, показать изменение по дням — линия. Если чисел два или три, хватит фразы.\n\nРисует графики `matplotlib`. Скрипт работает без экрана, поэтому включаем режим `Agg` и сохраняем картинку в память, а не показываем окно:\n```python\nimport base64\nimport io\nimport matplotlib\nmatplotlib.use(\"Agg\")                     # до импорта pyplot\nimport matplotlib.pyplot as plt\n\nfigure, axes = plt.subplots(figsize=(6, 3))\naxes.bar([\"Март\", \"Апрель\", \"Май\"], [900, 1200, 1080])\naxes.set_title(\"Продажи, руб.\")\naxes.set_ylim(bottom=0)                   # столбцы всегда от нуля\nbuffer = io.BytesIO()\nfigure.savefig(buffer, format=\"png\", dpi=150, bbox_inches=\"tight\")\nplt.close(figure)                         # освобождаем память\n\npicture = base64.b64encode(buffer.getvalue()).decode()\ntag = f'<img alt=\"Продажи по месяцам\" src=\"data:image/png;base64,{picture}\">'\nprint(tag[:70])    # <img alt=\"Продажи по месяцам\" src=\"data:image/png;base64,iVBORw0KGgoAA\n```\nЗапись `data:image/png;base64,…` кладёт картинку прямо в страницу. Для Word и PDF сохраните файл: `figure.savefig(\"chart.png\", dpi=150)`. Учтите, что многие почтовые программы картинки `data:` не показывают, для писем график прикладывают файлом.\n\nПравила честного графика: столбцы начинаются с нуля, оси подписаны, есть единицы измерения, цветов немного.\n\n## Типичные ошибки\n- Вместо русских букв в PDF квадраты: не подключён шрифт с кириллицей.\n- Метку в Word меняют в каждом `run` отдельно и не находят разорванную.\n- Забывают `plt.close()`: при ста графиках память заканчивается.\n- В отчёте нет периода и даты. Через неделю никто не поймёт, о чём он.\n- Не открывают готовый документ глазами. Хотя бы первый раз проверьте его сами.\n\n## Итоги\n- Отчёт начинается с вывода; расчёт отделён от оформления.\n- `python-docx` создаёт документы Word и заполняет шаблоны; текст лежит во фрагментах `run`.\n- `pypdf` читает, склеивает и делит PDF, `reportlab` создаёт новые.\n- HTML-отчёт — один файл со стилями и картинками внутри, чужой текст экранируется.\n- Графики сохраняем без экрана и закрываем после сохранения.",
  "tasks": [
   {
    "q": "Составьте главный вывод отчёта одной строкой: сравните продажи этого месяца с прошлым.\n\nВходные данные:\nПервая строка — целое число от 0 до 10000000: продажи прошлого месяца.\nВторая строка — целое число от 0 до 10000000: продажи этого месяца.\n\nВыходные данные:\nОдна строка «Продажи: s руб., вывод», где s — продажи этого месяца. Вывод:\n«рост на p%» или «падение на p%», где p — изменение относительно прошлого месяца без знака, с одним знаком после точки;\n«без изменений», если числа равны;\n«сравнить не с чем», если в прошлом месяце было 0, а в этом больше нуля.",
    "lang": "python",
    "starter": "",
    "solution": "previous = int(input())\ncurrent = int(input())\nif previous == current:\n    trend = \"без изменений\"\nelif previous == 0:\n    trend = \"сравнить не с чем\"\nelse:\n    percent = abs(current - previous) / previous * 100\n    trend = f\"{'рост' if current > previous else 'падение'} на {percent:.1f}%\"\nprint(f\"Продажи: {current} руб., {trend}\")",
    "method": "Сначала отсекаем особые случаи: равенство (в том числе два нуля) и ноль в знаменателе. Делим на прошлый месяц, потому что он — точка отсчёта. Слова «рост» и «падение» читаются легче, чем знак минус перед процентами.",
    "tests": [
     {
      "input": "1200\n1080",
      "expected": "Продажи: 1080 руб., падение на 10.0%"
     },
     {
      "input": "0\n500",
      "expected": "Продажи: 500 руб., сравнить не с чем"
     },
     {
      "input": "300\n400",
      "expected": "Продажи: 400 руб., рост на 33.3%"
     }
    ]
   },
   {
    "q": "Напишите код с python-docx: создайте документ с заголовком первого уровня «Акт», абзацем «Работы выполнены.» и жирным фрагментом «15 000 руб.» в отдельном абзаце. Сохраните документ в файл act.docx.\n\nЧто нужно написать:\nКод на Python целиком, с импортом. Переменную с документом назовите document.",
    "lang": "text",
    "starter": "from docx import Document",
    "solution": "from docx import Document\n\ndocument = Document()\ndocument.add_heading(\"Акт\", level=1)\ndocument.add_paragraph(\"Работы выполнены.\")\ndocument.add_paragraph().add_run(\"15 000 руб.\").bold = True\ndocument.save(\"act.docx\")",
    "method": "Библиотека ставится как python-docx, а импортируется как docx. Оформление принадлежит не абзацу, а фрагменту, поэтому жирный текст добавляем через add_run. Без save документ останется только в памяти.",
    "tests": [
     {
      "check": "has(/document\\s*=\\s*(docx\\.)?Document\\(\\s*\\)/) && has(/document\\.add_heading\\(\\s*(text\\s*=\\s*)?[\"']Акт[\"']\\s*(,\\s*(level\\s*=\\s*)?1\\s*)?\\)/)",
      "label": "Документ создан, есть заголовок первого уровня"
     },
     {
      "check": "has(/document\\.add_paragraph\\(\\s*(text\\s*=\\s*)?[\"']Работы выполнены\\.[\"']\\s*\\)/) && has(/\\.add_run\\(\\s*(text\\s*=\\s*)?[\"']15 000 руб\\.[\"']\\s*\\)/) && has(/\\.bold\\s*=\\s*True/)",
      "label": "Есть обычный абзац и жирный фрагмент"
     },
     {
      "check": "has(/add_run[\\s\\S]*document\\.save\\(\\s*[\"']act\\.docx[\"']\\s*\\)\\s*$/)",
      "label": "Документ сохранён в act.docx последним действием"
     }
    ]
   },
   {
    "q": "Сделайте строки таблицы для HTML-отчёта. Тексты могут содержать знаки &, <, > и кавычки, они должны показаться на странице как обычный текст. Отрицательные суммы нужно выделить классом bad.\n\nВходные данные:\nПервая строка — целое число n от 1 до 50.\nДальше n строк «название;сумма»: название без точки с запятой, сумма — целое число от -1000000 до 1000000.\n\nВыходные данные:\nn строк вида <tr><td>название</td><td>сумма</td></tr>. Для отрицательной суммы вторая ячейка открывается тегом <td class=\"bad\">. Тысячи в сумме разделите пробелом. Знаки &, <, >, двойные и одинарные кавычки замените так, как это делает html.escape.",
    "lang": "python",
    "starter": "",
    "solution": "from html import escape\n\nfor _ in range(int(input())):\n    name, amount = input().split(\";\")\n    amount = int(amount)\n    css = ' class=\"bad\"' if amount < 0 else \"\"\n    money = f\"{amount:,}\".replace(\",\", \" \")\n    print(f\"<tr><td>{escape(name)}</td><td{css}>{money}</td></tr>\")",
    "method": "Экранируем только данные, а теги пишем сами. Если применить escape ко всей готовой строке, на странице появятся видимые теги. Формат с запятой делит число на тысячи, затем запятую меняем на пробел.",
    "tests": [
     {
      "input": "2\nЧай <зелёный>;1200500\nВозврат;-3000",
      "expected": "<tr><td>Чай &lt;зелёный&gt;</td><td>1 200 500</td></tr>\n<tr><td>Возврат</td><td class=\"bad\">-3 000</td></tr>"
     },
     {
      "input": "1\n\"Сыр & Ко\";0",
      "expected": "<tr><td>&quot;Сыр &amp; Ко&quot;</td><td>0</td></tr>"
     },
     {
      "input": "2\n<script>alert(1)</script>;999\nd'Or;-1",
      "expected": "<tr><td>&lt;script&gt;alert(1)&lt;/script&gt;</td><td>999</td></tr>\n<tr><td>d&#x27;Or</td><td class=\"bad\">-1</td></tr>"
     }
    ]
   },
   {
    "q": "Превратите запись страниц, какую вводят при печати, в список номеров для pypdf. Человек считает страницы с единицы, а библиотека — с нуля.\n\nВходные данные:\nПервая строка — целое число n от 1 до 1000: сколько страниц в документе.\nВторая строка — части через запятую, вокруг них могут быть пробелы. Часть — это номер «5», диапазон «2-4», «от начала» «-3» или «до конца» «8-». Числа от 1 до 2000, в диапазоне первое не больше второго.\n\nВыходные данные:\nНомера страниц с нуля через пробел, в порядке записи. Повторную страницу пропустите, номера за пределами документа тоже. Если не осталось ни одной, выведите «Нет страниц».",
    "lang": "python",
    "starter": "",
    "solution": "count = int(input())\npages = []\nfor part in input().split(\",\"):\n    first, dash, last = part.strip().partition(\"-\")\n    start = int(first) if first else 1\n    if dash:\n        end = int(last) if last else count\n    else:\n        end = start\n    for page in range(start, min(end, count) + 1):\n        if page - 1 not in pages:\n            pages.append(page - 1)\nprint(*pages if pages else [\"Нет страниц\"])",
    "method": "Метод partition всегда возвращает три части, и по наличию дефиса видно, диапазон это или один номер. Пустое начало заменяем первой страницей, пустой конец — последней. Функция min не даёт выйти за конец документа. Единицу вычитаем в одном месте, когда кладём номер в список.",
    "tests": [
     {
      "input": "10\n1-3, 5, 8-",
      "expected": "0 1 2 4 7 8 9"
     },
     {
      "input": "4\n4,-2,2,100",
      "expected": "3 0 1"
     },
     {
      "input": "3\n7-9",
      "expected": "Нет страниц"
     }
    ]
   },
   {
    "q": "Напишите код с pypdf: возьмите из файла contract.pdf только первые три страницы, добавьте после них весь файл act.pdf и сохраните результат в client.pdf.\n\nЧто нужно написать:\nКод на Python целиком, с импортом. Переменную с новым документом назовите writer, страницы добавляйте методом append.",
    "lang": "text",
    "starter": "from pypdf import PdfWriter",
    "solution": "from pypdf import PdfWriter\n\nwriter = PdfWriter()\nwriter.append(\"contract.pdf\", pages=(0, 3))\nwriter.append(\"act.pdf\")\nwriter.write(\"client.pdf\")",
    "method": "Параметр pages работает как срез: от нулевой страницы до третьей, не включая её, — ровно три штуки. Порядок вызовов append задаёт порядок страниц в новом файле. Исходные файлы при этом не меняются.",
    "tests": [
     {
      "check": "has(/writer\\s*=\\s*(pypdf\\.)?PdfWriter\\(\\s*\\)/) && has(/writer\\.append\\(\\s*(fileobj\\s*=\\s*)?[\"']contract\\.pdf[\"']\\s*,\\s*pages\\s*=\\s*(\\(\\s*0\\s*,\\s*3\\s*(,\\s*1\\s*)?\\)|\\[\\s*0\\s*,\\s*1\\s*,\\s*2\\s*\\])\\s*\\)/)",
      "label": "Взяты первые три страницы договора"
     },
     {
      "check": "has(/contract\\.pdf[\\s\\S]*writer\\.append\\(\\s*(fileobj\\s*=\\s*)?[\"']act\\.pdf[\"']\\s*\\)/)",
      "label": "Акт целиком добавлен после договора"
     },
     {
      "check": "has(/act\\.pdf[\\s\\S]*writer\\.write\\(\\s*(stream\\s*=\\s*)?[\"']client\\.pdf[\"']\\s*\\)/)",
      "label": "Результат записан в client.pdf"
     }
    ]
   },
   {
    "q": "Почистите текст, извлечённый из PDF. В нём строки оборваны по ширине страницы, а слова перенесены дефисом. Соберите обычные абзацы.\n\nПравила. Пустая строка разделяет абзацы. Если строка внутри абзаца кончается дефисом, перед которым стоит буква, а следующая строка начинается с маленькой буквы, уберите дефис и склейте строки без пробела. В остальных случаях соединяйте строки одним пробелом. Строки, где только цифры, — это номера страниц, их удалите до склейки.\n\nВходные данные:\nНесколько строк текста (от 1 до 200). Пробелы по краям строк не важны. Хотя бы один абзац есть.\n\nВыходные данные:\nАбзацы, каждый на своей строке, без пустых строк между ними.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\n\nparagraphs = [\"\"]\nfor line in sys.stdin.read().splitlines():\n    line = line.strip()\n    if line.isdecimal():\n        continue\n    last = paragraphs[-1]\n    if not line:\n        if last:\n            paragraphs.append(\"\")\n    elif not last:\n        paragraphs[-1] = line\n    elif last.endswith(\"-\") and last[-2:-1].isalpha() and line[0].islower():\n        paragraphs[-1] = last[:-1] + line\n    else:\n        paragraphs[-1] = f\"{last} {line}\"\nfor text in paragraphs:\n    if text:\n        print(text)",
    "method": "Храним список абзацев и дописываем строку в последний. Номер страницы пропускаем первым: иначе он разорвал бы перенесённое слово. Дефис убираем только при двух условиях, поэтому тире в диалоге или запись «Санкт-» перед «Петербург» останутся. Полностью безошибочного правила нет: слово «кто-то», разорванное на дефисе, станет слитным, и такие тексты проверяют по словарю.",
    "tests": [
     {
      "input": "Продажи за май вы-\nросли на 10 процен-\nтов.\n\nЛидер — кофе.",
      "expected": "Продажи за май выросли на 10 процентов.\nЛидер — кофе."
     },
     {
      "input": "Офис в городе Санкт-\nПетербург закрыт,\n сум-\n12\nма 15 руб.",
      "expected": "Офис в городе Санкт- Петербург закрыт, сумма 15 руб."
     },
     {
      "input": "Раздел 5 -\nобщий",
      "expected": "Раздел 5 - общий"
     }
    ]
   },
   {
    "q": "Найдите в документе Word метки, которые скрипт забыл заполнить. Соберите во временной папке или в памяти файл .docx: ZIP-архив, где по имени word/document.xml лежит данный XML. Затем откройте архив и найдите метки вида {{имя}}, где имя — латинские буквы, цифры и подчёркивание. Word мог разорвать метку между фрагментами, поэтому сначала склейте тексты всех тегов w:t внутри абзаца w:p.\n\nВходные данные:\nОдна строка — XML документа. Приставка w означает пространство имён http://schemas.openxmlformats.org/wordprocessingml/2006/main. Абзацы нумеруются с 1 по порядку в документе, вложенных абзацев нет.\n\nВыходные данные:\nДля каждой метки строка «абзац k: имя» в порядке текста, повторы тоже выводите. Если меток нет, выведите «Документ готов».",
    "lang": "python",
    "starter": "",
    "solution": "import io\nimport re\nimport xml.etree.ElementTree as ET\nimport zipfile\n\nW = \"{http://schemas.openxmlformats.org/wordprocessingml/2006/main}\"\n\nfile = io.BytesIO()\nwith zipfile.ZipFile(file, \"w\") as archive:\n    archive.writestr(\"word/document.xml\", input())\n\nwith zipfile.ZipFile(file) as archive:\n    root = ET.fromstring(archive.read(\"word/document.xml\"))\n\nfound = False\nfor number, paragraph in enumerate(root.iter(f\"{W}p\"), start=1):\n    text = \"\".join(part.text or \"\" for part in paragraph.iter(f\"{W}t\"))\n    for name in re.findall(r\"\\{\\{(\\w+)\\}\\}\", text, re.ASCII):\n        print(f\"абзац {number}: {name}\")\n        found = True\nif not found:\n    print(\"Документ готов\")",
    "method": "Файл .docx устроен как .xlsx: архив с XML, текст лежит в word/document.xml. Имя тега в ElementTree включает адрес пространства имён в фигурных скобках. Поиск по одному фрагменту пропустил бы метку, разорванную на «{{na» и «me}}», поэтому шаблон применяем к тексту целого абзаца.",
    "tests": [
     {
      "input": "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body><w:p><w:r><w:t>Договор</w:t></w:r></w:p><w:p><w:r><w:t>Клиент: {{na</w:t></w:r><w:r><w:t>me}}, сумма {{sum_1}}</w:t></w:r></w:p></w:body></w:document>",
      "expected": "абзац 2: name\nабзац 2: sum_1"
     },
     {
      "input": "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body><w:p><w:r><w:t>Клиент: Анна</w:t></w:r></w:p><w:p/><w:p><w:r><w:t>{{ и }}</w:t></w:r></w:p></w:body></w:document>",
      "expected": "Документ готов"
     },
     {
      "input": "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body><w:p/><w:tbl><w:tr><w:tc><w:p><w:r><w:t>{</w:t></w:r><w:r><w:t>{day}</w:t></w:r><w:r><w:t>}</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:t>{{day}}</w:t></w:r></w:p></w:body></w:document>",
      "expected": "абзац 2: day\nабзац 3: day"
     }
    ]
   },
   {
    "q": "Напишите код, который рисует столбчатый график для отчёта и сохраняет его в файл chart.png. Скрипт запускается на сервере без экрана. Названия столбцов лежат в переменной months, высоты — в переменной sales.\n\nЧто нужно написать:\nКод на Python: включите режим Agg до импорта pyplot, создайте figure и axes через plt.subplots, нарисуйте столбцы, сохраните рисунок методом figure.savefig и закройте его.",
    "lang": "text",
    "starter": "import matplotlib\nimport matplotlib.pyplot as plt",
    "solution": "import matplotlib\nmatplotlib.use(\"Agg\")\nimport matplotlib.pyplot as plt\n\nfigure, axes = plt.subplots()\naxes.bar(months, sales)\nfigure.savefig(\"chart.png\", dpi=150)\nplt.close(figure)",
    "method": "Режим Agg рисует в память и не требует окна, поэтому скрипт не упадёт на сервере. Вызов plt.show() здесь не нужен: смотреть на окно некому. Закрытие рисунка освобождает память, это важно, когда графиков много.",
    "tests": [
     {
      "check": "has(/matplotlib\\.use\\(\\s*(backend\\s*=\\s*)?[\"']agg[\"'][^)]*\\)[\\s\\S]*(import\\s+matplotlib\\.pyplot\\s+as\\s+plt|from\\s+matplotlib\\s+import\\s+pyplot\\s+as\\s+plt)/i)",
      "label": "Режим Agg включён до импорта pyplot"
     },
     {
      "check": "has(/figure\\s*,\\s*axes\\s*=\\s*plt\\.subplots\\(/) && has(/axes\\.bar\\(\\s*(x\\s*=\\s*)?months\\s*,\\s*(height\\s*=\\s*)?sales\\b/)",
      "label": "Нарисованы столбцы по данным"
     },
     {
      "check": "has(/figure\\.savefig\\(\\s*(fname\\s*=\\s*)?[\"']chart\\.png[\"'][^)]*\\)[\\s\\S]*plt\\.close\\(\\s*(figure|[\"']all[\"'])?\\s*\\)/) && !has(/\\.show\\(/)",
      "label": "Рисунок сохранён, потом закрыт, окна нет"
     }
    ]
   },
   {
    "q": "Нарисуйте график без библиотек: постройте горизонтальные столбики в формате SVG, который понимает любой браузер. Самый длинный столбик имеет ширину 300, остальные пропорциональны. Высота столбика 20, расстояние между верхними краями соседних — 30, первый начинается на высоте 0.\n\nВходные данные:\nПервая строка — целое число n от 1 до 20.\nДальше n строк «название значение»: название — слово из букв и цифр, значение — целое число от 0 до 1000000.\n\nВыходные данные:\nПервая строка — <svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"H\">, где H равно n, умноженному на 30.\nДальше для каждого значения строка <rect x=\"0\" y=\"Y\" width=\"W\" height=\"20\"/> и строка <text x=\"T\" y=\"B\">название: значение</text>. W — ширина, округлённая функцией round до целого, T = W + 5, B = Y + 15. Если все значения равны 0, все ширины равны 0.\nПоследняя строка — </svg>.",
    "lang": "python",
    "starter": "",
    "solution": "rows = [input().split() for _ in range(int(input()))]\ntop = max(int(value) for name, value in rows) or 1\n\nprint(f'<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"{len(rows) * 30}\">')\nfor number, (name, value) in enumerate(rows):\n    y = number * 30\n    width = round(int(value) * 300 / top)\n    print(f'<rect x=\"0\" y=\"{y}\" width=\"{width}\" height=\"20\"/>')\n    print(f'<text x=\"{width + 5}\" y=\"{y + 15}\">{name}: {value}</text>')\nprint(\"</svg>\")",
    "method": "Масштаб — это отношение ширины рисунка к наибольшему значению. Столбики начинаются с нуля, поэтому длины можно честно сравнивать глазами. Запись «or 1» защищает от деления на ноль, когда продаж не было. Такой SVG вставляют прямо в HTML-отчёт, и отдельный файл с картинкой не нужен.",
    "tests": [
     {
      "input": "3\nМарт 900\nАпрель 1200\nМай 1080",
      "expected": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"90\">\n<rect x=\"0\" y=\"0\" width=\"225\" height=\"20\"/>\n<text x=\"230\" y=\"15\">Март: 900</text>\n<rect x=\"0\" y=\"30\" width=\"300\" height=\"20\"/>\n<text x=\"305\" y=\"45\">Апрель: 1200</text>\n<rect x=\"0\" y=\"60\" width=\"270\" height=\"20\"/>\n<text x=\"275\" y=\"75\">Май: 1080</text>\n</svg>"
     },
     {
      "input": "1\nПусто 0",
      "expected": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"30\">\n<rect x=\"0\" y=\"0\" width=\"0\" height=\"20\"/>\n<text x=\"5\" y=\"15\">Пусто: 0</text>\n</svg>"
     },
     {
      "input": "2\na 1\nb 3",
      "expected": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"60\">\n<rect x=\"0\" y=\"0\" width=\"100\" height=\"20\"/>\n<text x=\"105\" y=\"15\">a: 1</text>\n<rect x=\"0\" y=\"30\" width=\"300\" height=\"20\"/>\n<text x=\"305\" y=\"45\">b: 3</text>\n</svg>"
     }
    ]
   },
   {
    "q": "Разбейте длинную таблицу на страницы для печати. На каждой странице есть шапка, не больше k строк данных и промежуточный итог с начала документа. На последней странице вместо него стоит общий итог.\n\nВходные данные:\nПервая строка — целые числа n (от 1 до 200) и k (от 1 до 50) через пробел: число строк и строк на странице.\nДальше n строк «название;сумма»: название без точки с запятой, сумма — целое число от 0 до 1000000.\n\nВыходные данные:\nДля каждой страницы:\nстрока «Страница i из m»;\nесли страница не первая — строка «Перенос: s», где s — сумма всех предыдущих страниц;\nстроки «№. название — сумма», номера сквозные, с единицы;\nстрока «Итого на странице i: s», где s — сумма с начала документа, а на последней странице — строка «Всего: s».\nМежду страницами — пустая строка.",
    "lang": "python",
    "starter": "",
    "solution": "from itertools import batched\n\ncount, size = map(int, input().split())\nrows = [input().split(\";\") for _ in range(count)]\npages = list(batched(enumerate(rows, start=1), size))\ntotal = 0\nfor page, items in enumerate(pages, start=1):\n    if page > 1:\n        print()\n    print(f\"Страница {page} из {len(pages)}\")\n    if page > 1:\n        print(f\"Перенос: {total}\")\n    for number, (name, amount) in items:\n        print(f\"{number}. {name} — {amount}\")\n        total += int(amount)\n    if page < len(pages):\n        print(f\"Итого на странице {page}: {total}\")\n    else:\n        print(f\"Всего: {total}\")",
    "method": "Функция batched из itertools режет последовательность на куски по k элементов, последний кусок может быть короче. Сначала собираем список страниц: без него не узнать их общее количество для строки «из m». Нумеруем строки до разбиения, поэтому номера сами получаются сквозными. Сумму не сбрасываем между страницами: она и есть перенос.",
    "tests": [
     {
      "input": "5 2\nЧай;100\nКофе;300\nСыр;50\nХлеб;40\nМёд;10",
      "expected": "Страница 1 из 3\n1. Чай — 100\n2. Кофе — 300\nИтого на странице 1: 400\n\nСтраница 2 из 3\nПеренос: 400\n3. Сыр — 50\n4. Хлеб — 40\nИтого на странице 2: 490\n\nСтраница 3 из 3\nПеренос: 490\n5. Мёд — 10\nВсего: 500"
     },
     {
      "input": "1 50\nВода;0",
      "expected": "Страница 1 из 1\n1. Вода — 0\nВсего: 0"
     },
     {
      "input": "4 2\nа;1\nб;2\nв;3\nг;4",
      "expected": "Страница 1 из 2\n1. а — 1\n2. б — 2\nИтого на странице 1: 3\n\nСтраница 2 из 2\nПеренос: 3\n3. в — 3\n4. г — 4\nВсего: 10"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "С чего лучше начать отчёт для руководителя?",
    "o": [
     "С полной таблицы исходных данных",
     "С главного вывода в одной-двух фразах",
     "С описания работы скрипта по шагам",
     "С графика по каждому отдельному товару"
    ],
    "a": 1,
    "e": "Человек сразу получает ответ на свой вопрос, а подробности прочитает ниже, если понадобятся."
   },
   {
    "q": "Зачем расчёт отделяют от оформления?",
    "o": [
     "Тогда документы Word занимают заметно меньше места",
     "Расчёт можно проверить тестом и вывести в любом формате",
     "Иначе библиотеки python-docx и pypdf не установить вместе",
     "Так скрипт может работать без исходных данных"
    ],
    "a": 1,
    "e": "Функция расчёта возвращает словарь, а превратить его в HTML, PDF или письмо — отдельная задача."
   },
   {
    "q": "Как импортировать библиотеку, установленную командой pip install python-docx?",
    "o": [
     "import python_docx",
     "import docx",
     "import python-docx",
     "import word"
    ],
    "a": 1,
    "e": "Имя пакета для установки и имя модуля различаются. Такое встречается и у других библиотек."
   },
   {
    "q": "Скрипт не находит метку {{name}}, хотя в Word она видна. В чём дело?",
    "o": [
     "Метка разорвана между несколькими фрагментами run",
     "Word хранит фигурные скобки в виде картинки",
     "Метки можно писать только русскими буквами",
     "Документ нужно сначала превратить в PDF"
    ],
    "a": 0,
    "e": "Word делит абзац на фрагменты по-своему. Ищите метку в тексте всего абзаца, а не отдельного фрагмента."
   },
   {
    "q": "extract_text() вернул пустую строку, но на странице виден текст. Что это значит?",
    "o": [
     "Страница пустая, а текст дорисовал браузер",
     "В документе слишком много страниц для pypdf",
     "Нужно вызвать extract_text() ещё несколько раз",
     "Скорее всего, страница — скан, и нужно распознавание"
    ],
    "a": 3,
    "e": "В скане лежит картинка, текста в ней нет. Помогает распознавание, например Tesseract."
   },
   {
    "q": "Какие страницы возьмёт writer.append(\"a.pdf\", pages=(0, 2))?",
    "o": [
     "Первую и вторую",
     "Первую, вторую и третью",
     "Только вторую",
     "Вторую и третью"
    ],
    "a": 0,
    "e": "Счёт идёт с нуля, конец не входит, как в срезах и в range."
   },
   {
    "q": "В PDF от reportlab вместо русских букв квадраты. Как исправить?",
    "o": [
     "Сохранить программу в кодировке cp1251",
     "Увеличить размер шрифта в стиле",
     "Подключить файл шрифта с кириллицей",
     "Открыть файл в другой программе"
    ],
    "a": 2,
    "e": "Встроенные шрифты PDF не содержат русских букв. Нужен шрифт .ttf, зарегистрированный через registerFont."
   },
   {
    "q": "Зачем названия товаров в HTML-отчёте пропускают через escape()?",
    "o": [
     "Чтобы русские буквы правильно показались в браузере",
     "Чтобы знаки < и & показались текстом, а не стали разметкой",
     "Чтобы файл отчёта стал меньше и быстрее открывался",
     "Чтобы числа в таблице выровнялись по правому краю"
    ],
    "a": 1,
    "e": "Без этого название со знаком «<» сломает страницу, а чужой скрипт выполнится у читателя."
   },
   {
    "q": "Для чего включают matplotlib.use(\"Agg\")?",
    "o": [
     "Чтобы график сам выбрал подходящие цвета",
     "Чтобы столбцы начинались строго с нуля",
     "Чтобы рисовать в файл на компьютере без экрана",
     "Чтобы рисунок можно было менять в Word"
    ],
    "a": 2,
    "e": "На сервере открыть окно негде. Режим Agg рисует картинку в память, её сохраняет savefig."
   },
   {
    "q": "Как сделать HTML-отчёт с графиком одним файлом?",
    "o": [
     "Записать картинку внутрь страницы в виде base64",
     "Указать в src полный путь к картинке на диске",
     "Переименовать файл картинки в report.html",
     "Дописать байты картинки в конец страницы"
    ],
    "a": 0,
    "e": "Адрес вида data:image/png;base64,… содержит саму картинку, поэтому файл можно переслать целиком."
   }
  ]
 },
 {
  "id": "au-2-3",
  "body": "## Почта без рук\nОтчёт готов, осталось разослать его двадцати людям. Или наоборот: каждое утро приходят письма со счетами, и вложения нужно сложить в папку. И то и другое делает скрипт, причём модули для этого уже есть в Python.\n\nС почтой нужна особая осторожность. Удалённый файл можно вернуть из копии, а отправленное письмо — нельзя. Поэтому сначала вы будете отправлять письма учебному серверу на своём компьютере и только потом — настоящим людям.\n\nКто участвует в пересылке:\n- **SMTP** — правила, по которым письма **отправляют**. Модуль `smtplib`.\n- **IMAP** — правила, по которым письма **читают** на сервере. Модуль `imaplib`.\n- Модуль `email` собирает и разбирает сами письма, сеть ему не нужна.\n\n## Собираем письмо\nПисьмо — объект `EmailMessage`. Заголовки задают как ключи словаря, а текст — методом `set_content()`:\n```python\nfrom email.message import EmailMessage\n\nletter = EmailMessage()\nletter[\"From\"] = \"Отчёты <report@example.com>\"\nletter[\"To\"] = \"Анна <anna@example.com>, ivan@example.com\"\nletter[\"Subject\"] = \"Продажи за май\"\nletter.set_content(\"Добрый день!\\nПродажи: 1080 руб.\")\nletter.add_alternative(\"<h1>Продажи</h1><p>1080 руб.</p>\", subtype=\"html\")\n\nprint([a.addr_spec for a in letter[\"To\"].addresses])    # ['anna@example.com', 'ivan@example.com']\nprint(letter.get_content_type())                        # multipart/alternative\n```\n- Кому письмо: `To` — получатели, `Cc` — копия, `Bcc` — скрытая копия.\n- `add_alternative()` добавляет вариант в HTML. Программа получателя покажет его, а если не умеет — обычный текст.\n- Второе присваивание `letter[\"To\"] = ...` вызовет ошибку: сначала удалите старый заголовок через `del letter[\"To\"]`.\n- Перевод строки внутри заголовка запрещён, `EmailMessage` вызовет `ValueError`. Это защита: через лишнюю строку в теме злоумышленник мог бы добавить своих получателей.\n\n### Письмо с вложением\nВложение — это байты, их тип и имя файла. Тип записывают двумя словами через черту, например `application/pdf`. По расширению его подскажет `mimetypes`:\n```python\nimport mimetypes\nfrom email.message import EmailMessage\nfrom pathlib import Path\n\ndef attach(letter, path):\n    kind, encoding = mimetypes.guess_type(path.name)\n    if kind is None or encoding:                  # неизвестный или сжатый файл\n        kind = \"application/octet-stream\"\n    main, sub = kind.split(\"/\")\n    letter.add_attachment(path.read_bytes(), maintype=main, subtype=sub, filename=path.name)\n\nPath(\"отчёт.pdf\").write_bytes(b\"%PDF-1.7 ...\")\nletter = EmailMessage()\nletter.set_content(\"Отчёт во вложении.\")          # сначала текст\nattach(letter, Path(\"отчёт.pdf\"))                 # потом файлы\nfor part in letter.iter_attachments():\n    print(part.get_filename(), part.get_content_type())    # отчёт.pdf application/pdf\n```\nТип `application/octet-stream` означает «просто байты». Письмо кодирует файлы в Base64, поэтому они растут примерно на треть. Обычный предел — 20–25 МБ на письмо, большие файлы лучше выложить в хранилище и прислать ссылку.\n\n## smtplib: отправка\n### Учебный сервер\nУстановите пакет командой `python -m pip install aiosmtpd` и запустите в отдельном окне сервер, который никуда ничего не пересылает, а печатает письма на экран:\n```bash\npython -m aiosmtpd -n -l localhost:8025\n```\nТеперь отправим письмо ему:\n```python\nimport smtplib\nfrom email.message import EmailMessage\n\nletter = EmailMessage()\nletter[\"From\"] = \"report@example.com\"\nletter[\"To\"] = \"anna@example.com\"\nletter[\"Subject\"] = \"Проверка\"\nletter.set_content(\"Письмо дошло!\")\n\nwith smtplib.SMTP(\"localhost\", 8025, timeout=30) as server:\n    refused = server.send_message(letter)\nprint(refused)    # {}\n```\n`send_message()` сам берёт адреса из заголовков, а `Bcc` перед отправкой убирает, чтобы его никто не увидел. Метод возвращает словарь получателей, которых сервер не принял. Пустой словарь — приняты все. Если отвергли всех, будет исключение `SMTPRecipientsRefused`.\n\n### Настоящий сервер\nЗдесь добавляются шифрование и вход. Есть два варианта, какой нужен — написано в справке почтовой службы:\n- порт **465**: соединение шифруется сразу, класс `SMTP_SSL`;\n- порт **587**: начинается обычное соединение, затем его шифрует `starttls()`.\n\n```python\nimport os\nimport smtplib\nimport ssl\n\ndef send(letter):\n    context = ssl.create_default_context()        # проверяет сертификат сервера\n    with smtplib.SMTP(\"smtp.example.com\", 587, timeout=30) as server:\n        server.starttls(context=context)          # обязательно до входа\n        server.login(os.environ[\"MAIL_USER\"], os.environ[\"MAIL_PASSWORD\"])\n        server.send_message(letter)\n```\nДля порта 465 пишут `smtplib.SMTP_SSL(host, 465, context=context, timeout=30)`, а `starttls()` не нужен. Если войти до шифрования, пароль уйдёт по сети открытым.\n\n### Ошибки\nСервер отвечает трёхзначным кодом. Первая цифра говорит, что делать:\n- **2xx** — принято;\n- **4xx** — временная неудача: ящик занят, слишком часто пишете. Повторите позже, с паузой;\n- **5xx** — постоянная: нет такого адреса, письмо отвергнуто. Повтор бесполезен.\n\n```python\nimport smtplib\n\ndef decide(error):\n    if isinstance(error, smtplib.SMTPAuthenticationError):\n        return \"проверить логин и пароль\"\n    if isinstance(error, smtplib.SMTPResponseException):\n        return \"повторить позже\" if error.smtp_code < 500 else \"не повторять\"\n    return \"нет связи, повторить позже\"\n\nprint(decide(smtplib.SMTPDataError(451, b\"try later\")))      # повторить позже\nprint(decide(smtplib.SMTPDataError(554, b\"rejected\")))       # не повторять\nprint(decide(smtplib.SMTPAuthenticationError(535, b\"bad\")))  # проверить логин и пароль\n```\nОтвет «принято» не означает «доставлено». Если позже выяснится, что ящика нет, на адрес отправителя придёт письмо-отказ.\n\n## Пароли приложений\nОбычный пароль от почты скрипту не подойдёт: при двухэтапной проверке его недостаточно, а многие службы вообще не пускают с ним программы. Для них создают **пароль приложения** — отдельный длинный пароль:\n- у Gmail сначала включают двухэтапную аутентификацию, затем в настройках аккаунта Google создают пароль приложения из 16 букв;\n- в Яндекс Почте и Mail.ru он создаётся в настройках безопасности, а доступ по IMAP иногда нужно разрешить отдельно;\n- Outlook.com паролей для SMTP и IMAP больше не принимает, там нужен вход через OAuth;\n- в рабочей почте правила задаёт администратор.\n\nПочему это лучше основного пароля: его можно отозвать, не меняя главный, и он выдан одному скрипту. Но ящик он открывает, поэтому хранить его нужно как секрет: в переменной окружения или в файле `.env`, которого нет в Git. В коде и в журнале ему не место.\n\n> Для рассылок от имени компании берут не личный ящик, а почтовый сервис с API: у него есть отчёты о доставке и отписка.\n\n## Чтение почты\n### Разбираем письмо\nСервер отдаёт письмо байтами. В них русские буквы закодированы, например `=?utf-8?b?0KHRh9GR0YI=?=`. Разбор с `policy.default` превращает всё в обычный текст:\n```python\nfrom email import message_from_bytes, policy\nfrom email.message import EmailMessage\n\nsent = EmailMessage()\nsent[\"From\"] = \"Анна <anna@example.com>\"\nsent[\"Subject\"] = \"Счёт за май\"\nsent.set_content(\"Счёт во вложении.\")\nsent.add_attachment(b\"%PDF\", maintype=\"application\", subtype=\"pdf\", filename=\"../счёт.pdf\")\nraw = sent.as_bytes()                             # так письмо выглядит в сети\n\nletter = message_from_bytes(raw, policy=policy.default)\nsender = letter[\"From\"].addresses[0]\nprint(sender.display_name, sender.addr_spec)      # Анна anna@example.com\nprint(letter[\"Subject\"])                          # Счёт за май\nbody = letter.get_body(preferencelist=(\"plain\", \"html\"))\nprint(body.get_content().strip() if body else \"\") # Счёт во вложении.\nfor part in letter.iter_attachments():\n    name = (part.get_filename() or \"file\").replace(\"\\\\\", \"/\").split(\"/\")[-1]\n    print(name, part.get_content())               # счёт.pdf b'%PDF'\n```\nИмя вложения придумал отправитель, доверять ему нельзя. Путь `../счёт.pdf` записал бы файл в чужую папку, поэтому оставляем только часть после последней черты. По той же причине не открывайте вложения автоматически и проверяйте расширение и размер.\n\nПоле `From` тоже легко подделать. Нельзя запускать опасные действия только потому, что письмо «от директора».\n\n### Забираем с сервера\n```python\nimport imaplib\nimport os\nfrom email import message_from_bytes, policy\n\ndef show_new(host):                   # например, imap.example.com\n    with imaplib.IMAP4_SSL(host, timeout=30) as box:\n        box.login(os.environ[\"MAIL_USER\"], os.environ[\"MAIL_PASSWORD\"])\n        box.select(\"INBOX\", readonly=True)\n        status, data = box.uid(\"SEARCH\", \"UNSEEN\", \"SINCE\", \"01-May-2026\")\n        for uid in data[0].split():\n            status, parts = box.uid(\"FETCH\", uid, \"(BODY.PEEK[])\")\n            letter = message_from_bytes(parts[0][1], policy=policy.default)\n            print(uid.decode(), letter[\"Subject\"])\n```\n- `select()` выбирает папку. С `readonly=True` скрипт ничего не изменит в ящике.\n- `SEARCH` ищет по условиям: `UNSEEN` — непрочитанные, `SINCE` — начиная с даты, `FROM` и `SUBJECT` — по отправителю и теме. Месяц в дате пишут по-английски.\n- **UID** — постоянный номер письма в папке. Обычный порядковый номер меняется, когда другие письма удаляют.\n- `BODY.PEEK[]` берёт письмо целиком и не помечает его прочитанным.\n\nЧтобы завтра не обработать письмо второй раз, записывайте его UID в файл или базу **после** успешной обработки.\n\n## Правила рассылок\nТехнически разослать тысячу писем просто. Сделать так, чтобы их читали, а не жаловались, труднее.\n- **Только с согласия.** Рекламу шлют тем, кто сам подписался. Во многих странах это требование закона.\n- **Отписка в каждом письме**, простая и бесплатная. Список отписавшихся проверяют перед каждой отправкой.\n- **Каждому своё письмо.** Двадцать адресов в `To` увидят все двадцать человек: это утечка личных данных.\n- **Паузы и пределы.** У служб есть дневной лимит, у личного Gmail — около 500 получателей. Слишком быстрая отправка ведёт к блокировке.\n- **Журнал отправленного.** Скрипт упал на сотом письме — после запуска он должен продолжить со сто первого.\n\n```python\ndef mailing(people, unsubscribed, done, send):\n    for address in people:\n        address = address.strip().lower()\n        if address in unsubscribed or address in done:\n            continue\n        send(address)\n        done.add(address)          # в настоящем скрипте — сразу записать в файл\n\ndone = {\"anna@example.com\"}\nmailing([\"Anna@example.com\", \"ivan@example.com\", \"ivan@example.com \", \"oleg@example.com\"],\n        {\"oleg@example.com\"}, done, send=lambda address: print(\"письмо:\", address))\n# письмо: ivan@example.com\n```\nФункцию отправки мы передаём параметром. Для пробы годится `print`, для теста — `list.append`, для работы — настоящая `send`.\n\nПорядок первого запуска: проба с печатью, учебный сервер, письмо самому себе, письмо двум коллегам — и только потом весь список.\n\n## Типичные ошибки\n- Пароль лежит в коде и попадает в Git. Такой пароль сразу отзывают.\n- Нет `timeout`, и ночной скрипт висит до утра.\n- Повторяют отправку после ответа 5xx и портят репутацию адреса.\n- В цикле дописывают вложения в одно и то же письмо. Создавайте новый `EmailMessage` для каждого получателя.\n- Читают почту без `policy.default` и получают темы вида `=?utf-8?b?...`.\n\n## Итоги\n- `EmailMessage` собирает письмо, `smtplib` отправляет, `imaplib` читает.\n- Соединение шифруют до входа, пароль приложения хранят в окружении.\n- Ответ 4xx — повторить позже, 5xx — не повторять.\n- Имени вложения и полю From не доверяют.\n- В рассылке обязательны согласие, отписка, отдельные письма, паузы и журнал.",
  "tasks": [
   {
    "q": "Почистите список получателей. Адреса собраны из разных мест: часть с именем, часть без, есть повторы.\n\nВходные данные:\nПервая строка — целое число n от 1 до 100.\nДальше n строк вида «Имя <адрес>» или просто «адрес», вокруг могут быть пробелы. Знак < встречается только перед адресом.\n\nВыходные данные:\nУникальные адреса маленькими буквами в порядке первого появления, по одному в строке. Адрес подходит, если в нём ровно один знак @, а слева и справа от него есть хотя бы один символ. Неподходящие пропустите.\nПоследняя строка — «пропущено: k», где k — число неподходящих строк (повторы сюда не входят).",
    "lang": "python",
    "starter": "",
    "solution": "seen = []\nbad = 0\nfor _ in range(int(input())):\n    text = input().strip()\n    if \"<\" in text:\n        text = text.split(\"<\")[1].rstrip(\"> \")\n    address = text.strip().lower()\n    left, sign, right = address.partition(\"@\")\n    if not left or not right or \"@\" in right:\n        bad += 1\n    elif address not in seen:\n        seen.append(address)\nfor address in seen:\n    print(address)\nprint(\"пропущено:\", bad)",
    "method": "Сначала достаём адрес из угловых скобок, затем приводим его к одному виду, и только потом сравниваем. Метод partition делит строку по первому @: если в правой части есть ещё один, адрес неверный. Полностью проверить адрес можно только письмом, здесь мы отсекаем явный мусор.",
    "tests": [
     {
      "input": "5\nАнна <Anna@Example.com>\nivan@example.com\n  anna@example.com\nнет почты\noleg@@example.com",
      "expected": "anna@example.com\nivan@example.com\nпропущено: 2"
     },
     {
      "input": "2\n@example.com\nПётр <petr@>",
      "expected": "пропущено: 2"
     },
     {
      "input": "3\nИван Петров < IVAN@shop.example >\n\"ООО\" <info@shop.example>\ninfo@shop.example",
      "expected": "ivan@shop.example\ninfo@shop.example\nпропущено: 0"
     }
    ]
   },
   {
    "q": "Напишите функцию, которая отправляет готовое письмо letter через сервер smtp.example.com, порт 587. Соединение нужно зашифровать до входа. Логин лежит в переменной окружения MAIL_USER, пароль — в MAIL_PASSWORD.\n\nЧто нужно написать:\nКод на Python целиком: импорты и функцию send(letter). Соединение откройте через smtplib.SMTP в блоке with под именем server, задайте timeout. Логин и пароль берите из os.environ или os.getenv.",
    "lang": "text",
    "starter": "import os\nimport smtplib\n\ndef send(letter):\n    pass",
    "solution": "import os\nimport smtplib\nimport ssl\n\ndef send(letter):\n    context = ssl.create_default_context()\n    with smtplib.SMTP(\"smtp.example.com\", 587, timeout=30) as server:\n        server.starttls(context=context)\n        server.login(os.environ[\"MAIL_USER\"], os.environ[\"MAIL_PASSWORD\"])\n        server.send_message(letter)",
    "method": "Порядок здесь главный: сначала starttls, потом login, иначе пароль уйдёт по сети открытым. Контекст ssl проверяет сертификат сервера. Пароль берём из окружения, поэтому файл со скриптом можно спокойно положить в Git. Timeout не даст программе зависнуть навсегда.",
    "tests": [
     {
      "check": "has(/with\\s+(smtplib\\.)?SMTP\\(\\s*(host\\s*=\\s*)?[\"']smtp\\.example\\.com[\"']\\s*,\\s*(port\\s*=\\s*)?587\\s*,[^)]*timeout\\s*=\\s*\\d[^)]*\\)\\s+as\\s+server\\s*:/)",
      "label": "Соединение с нужным сервером, портом и timeout"
     },
     {
      "check": "has(/server\\.starttls\\([^\\n]*\\)[\\s\\S]*server\\.login\\(/)",
      "label": "Шифрование включено до входа"
     },
     {
      "check": "has(/environ(\\.get\\(|\\[)\\s*[\"']MAIL_PASSWORD[\"']|getenv\\(\\s*[\"']MAIL_PASSWORD[\"']/) && has(/environ(\\.get\\(|\\[)\\s*[\"']MAIL_USER[\"']|getenv\\(\\s*[\"']MAIL_USER[\"']/) && has(/server\\.login\\([\\s\\S]*server\\.send_message\\(\\s*(msg\\s*=\\s*)?letter\\s*\\)/)",
      "label": "Пароль из окружения, письмо отправлено после входа"
     }
    ]
   },
   {
    "q": "Разберите заголовки письма. Темы и имена с русскими буквами приходят закодированными, стандартный модуль email умеет их раскодировать.\n\nВходные данные:\nЗаголовки письма, как их передаёт сервер: от 2 до 20 строк, затем конец ввода. Всегда есть From с одним адресом и To с одним или несколькими адресами. Заголовка Subject может не быть.\n\nВыходные данные:\nСтрока «От: имя (адрес)», а если имени нет — «От: адрес».\nСтрока «Кому: k», где k — число получателей в заголовке To.\nСтрока «Тема: текст», а если темы нет — «Тема: без темы».",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nfrom email import message_from_string, policy\n\nletter = message_from_string(sys.stdin.read(), policy=policy.default)\nsender = letter[\"From\"].addresses[0]\nif sender.display_name:\n    print(f\"От: {sender.display_name} ({sender.addr_spec})\")\nelse:\n    print(f\"От: {sender.addr_spec}\")\nprint(\"Кому:\", len(letter[\"To\"].addresses))\nprint(\"Тема:\", letter[\"Subject\"] or \"без темы\")",
    "method": "С policy.default заголовок From — не просто строка: у него есть список addresses, а у каждого адреса — имя и addr_spec. Раскодирование происходит само. Отсутствующий заголовок даёт None, поэтому подставляем запасной текст через or.",
    "tests": [
     {
      "input": "From: =?utf-8?b?0JDQvdC90LA=?= <anna@example.com>\nTo: ivan@example.com, oleg@example.com\nSubject: =?utf-8?b?0KHRh9GR0YIg0LfQsCDQvNCw0Lk=?=",
      "expected": "От: Анна (anna@example.com)\nКому: 2\nТема: Счёт за май"
     },
     {
      "input": "To: info@example.com\nFrom: robot@example.com",
      "expected": "От: robot@example.com\nКому: 1\nТема: без темы"
     },
     {
      "input": "From: \"Shop, Ltd\" <shop@example.com>\nSubject: Order 15\nTo: \"Petrov, Ivan\" <ivan@example.com>",
      "expected": "От: Shop, Ltd (shop@example.com)\nКому: 1\nТема: Order 15"
     }
    ]
   },
   {
    "q": "Соберите письмо с вложениями через EmailMessage и проверьте его перед отправкой. Текст письма — «Файлы во вложении.». Содержимое файла — буква x, повторённая нужное число раз. Типы: .pdf — application/pdf, .png — image/png, .zip — application/zip, остальные — application/octet-stream. Регистр букв в расширении не важен.\n\nВходные данные:\nПервая строка — целое число n от 0 до 20.\nДальше n строк «имя размер»: имя файла без пробелов и его размер в байтах, целое число от 1 до 100000.\nПоследняя строка — наибольший разрешённый размер всего письма в байтах, целое число.\n\nВыходные данные:\nПервая строка — тип письма, который вернёт get_content_type().\nДальше для каждого вложения строка «имя тип размер», данные берите из самого письма.\nПоследняя строка — «можно отправлять», если длина letter.as_bytes() не больше разрешённой, иначе «слишком большое».",
    "lang": "python",
    "starter": "",
    "solution": "from email.message import EmailMessage\n\nKINDS = {\"pdf\": \"application/pdf\", \"png\": \"image/png\", \"zip\": \"application/zip\"}\n\nletter = EmailMessage()\nletter.set_content(\"Файлы во вложении.\")\nfor _ in range(int(input())):\n    name, size = input().split()\n    kind = KINDS.get(name.rpartition(\".\")[2].lower(), \"application/octet-stream\")\n    main, sub = kind.split(\"/\")\n    letter.add_attachment(b\"x\" * int(size), maintype=main, subtype=sub, filename=name)\nlimit = int(input())\n\nprint(letter.get_content_type())\nfor part in letter.iter_attachments():\n    print(part.get_filename(), part.get_content_type(), len(part.get_content()))\nprint(\"можно отправлять\" if len(letter.as_bytes()) <= limit else \"слишком большое\")",
    "method": "Как только в письме появляется вложение, его тип меняется на multipart/mixed: внутри теперь несколько частей. Размер проверяем у готового письма, а не у файлов, потому что Base64 увеличивает данные примерно на треть. Поэтому два файла по 50 000 байт не пройдут при пределе 120 000.",
    "tests": [
     {
      "input": "2\nact.PDF 1000\nlogo.png 500\n1000000",
      "expected": "multipart/mixed\nact.PDF application/pdf 1000\nlogo.png image/png 500\nможно отправлять"
     },
     {
      "input": "0\n5000",
      "expected": "text/plain\nможно отправлять"
     },
     {
      "input": "2\na.zip 50000\ndata.bin 50000\n120000",
      "expected": "multipart/mixed\na.zip application/zip 50000\ndata.bin application/octet-stream 50000\nслишком большое"
     }
    ]
   },
   {
    "q": "Напишите функцию, которая прикладывает к письму готовый PDF-файл. Она получает письмо letter и путь path (объект Path). Имя вложения должно совпасть с именем файла.\n\nЧто нужно написать:\nФункцию attach_pdf(letter, path) на Python: один вызов add_attachment с байтами файла, типом application/pdf и именем файла.",
    "lang": "text",
    "starter": "def attach_pdf(letter, path):\n    pass",
    "solution": "def attach_pdf(letter, path):\n    letter.add_attachment(\n        path.read_bytes(),\n        maintype=\"application\",\n        subtype=\"pdf\",\n        filename=path.name,\n    )",
    "method": "Файл читаем как байты: PDF не является текстом. Тип разделён на две части, maintype и subtype. Без параметра filename получатель увидит вложение без имени, а весь путь передавать не нужно: он раскроет устройство ваших папок.",
    "tests": [
     {
      "check": "has(/def\\s+attach_pdf\\(\\s*letter[^,)]*,\\s*path[^,)]*\\)/) && has(/letter\\.add_attachment\\(/) && has(/path\\.read_bytes\\(\\s*\\)|open\\(\\s*path\\s*,\\s*[\"']rb[\"']\\s*\\)|path\\.open\\(\\s*[\"']rb[\"']\\s*\\)/)",
      "label": "Функция передаёт байты файла"
     },
     {
      "check": "has(/maintype\\s*=\\s*[\"']application[\"']/) && has(/subtype\\s*=\\s*[\"']pdf[\"']/)",
      "label": "Указан тип application/pdf"
     },
     {
      "check": "has(/filename\\s*=\\s*(path\\.name\\b|os\\.path\\.basename\\(\\s*path\\s*\\))/)",
      "label": "Указано имя файла без пути"
     }
    ]
   },
   {
    "q": "Разложите входящие письма по папкам по правилам. Письмо уходит в папку первого правила, которое подошло. Если не подошло ни одно, оно остаётся в папке «Входящие».\n\nВходные данные:\nПервая строка — целое число r от 0 до 20.\nДальше r строк «поле;слово;папка»: поле — from, subject или file. Правило подходит, если слово встречается в отправителе, в теме или в имени файла вложения. Большие и маленькие буквы не различаются.\nЗатем целое число m от 1 до 100 и m строк «отправитель;тема;файл». Если вложения нет, на месте файла пусто.\n\nВыходные данные:\nm строк — папка для каждого письма, затем пустая строка, затем для каждой непустой папки строка «папка: количество» по алфавиту названий.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\nFIELDS = [\"from\", \"subject\", \"file\"]\nrules = [input().split(\";\") for _ in range(int(input()))]\ncount = Counter()\nfor _ in range(int(input())):\n    letter = dict(zip(FIELDS, input().lower().split(\";\")))\n    target = \"Входящие\"\n    for field, word, folder in rules:\n        if word.lower() in letter[field]:\n            target = folder\n            break\n    count[target] += 1\n    print(target)\nprint()\nfor folder, number in sorted(count.items()):\n    print(f\"{folder}: {number}\")",
    "method": "Правила лежат в данных, а не в цепочке if, поэтому новое правило не требует менять код. Порядок важен, и break останавливает поиск на первом подходящем. Словарь с именами полей позволяет обратиться к нужной части письма по тексту из правила.",
    "tests": [
     {
      "input": "3\nfile;.pdf;Документы\nsubject;счёт;Бухгалтерия\nfrom;@bank.example;Банк\n4\nanna@shop.example;Счёт за май;act.PDF\nanna@shop.example;СЧЁТ за июнь;\ninfo@bank.example;Выписка;\nivan@mail.example;Привет;",
      "expected": "Документы\nБухгалтерия\nБанк\nВходящие\n\nБанк: 1\nБухгалтерия: 1\nВходящие: 1\nДокументы: 1"
     },
     {
      "input": "0\n1\na@b.example;Тема;",
      "expected": "Входящие\n\nВходящие: 1"
     },
     {
      "input": "2\nsubject;отчёт;Отчёты\nsubject;отчёт за год;Архив\n2\na@b.example;Отчёт за год;\na@b.example;отчёт;",
      "expected": "Отчёты\nОтчёты\n\nОтчёты: 2"
     }
    ]
   },
   {
    "q": "Обработайте письмо целиком: достаньте текст и решите, какие вложения можно сохранить. Имени вложения доверять нельзя.\n\nПравила для имени. Возьмите часть после последней прямой или обратной черты, там всегда есть хотя бы один символ. Если имя начинается с точки, вложение отклоните. Разрешены только расширения .pdf, .csv и .txt в любом регистре, остальные вложения тоже отклоните.\n\nВходные данные:\nПисьмо целиком до конца ввода: заголовки, пустая строка, части. У каждого вложения есть имя. Введённый текст превратите в байты через encode() и разберите функцией message_from_bytes.\n\nВыходные данные:\nПервая строка — первая строка текста письма.\nДальше для каждого вложения по порядку: «сохранить имя (k байт)», где k — размер содержимого в байтах после раскодирования, или «отклонить имя». Имя в обоих случаях уже без пути.\nЕсли вложений нет, выведите «вложений нет».",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nfrom email import message_from_bytes, policy\n\nALLOWED = (\".pdf\", \".csv\", \".txt\")\nletter = message_from_bytes(sys.stdin.read().encode(), policy=policy.default)\nbody = letter.get_body(preferencelist=(\"plain\",))\nprint(body.get_content().splitlines()[0])\n\nparts = list(letter.iter_attachments())\nfor part in parts:\n    name = part.get_filename().replace(\"\\\\\", \"/\").split(\"/\")[-1]\n    if not name.startswith(\".\") and name.lower().endswith(ALLOWED):\n        print(f\"сохранить {name} ({len(part.get_payload(decode=True))} байт)\")\n    else:\n        print(f\"отклонить {name}\")\nif not parts:\n    print(\"вложений нет\")",
    "method": "Имя файла прислал посторонний человек, поэтому отрезаем от него всякий путь и сверяем расширение со списком разрешённых. Список разрешённых надёжнее списка запрещённых: новое опасное расширение в него не попадёт. Вызов get_payload(decode=True) снимает Base64 и возвращает байты для любого типа вложения.",
    "tests": [
     {
      "input": "From: anna@example.com\nSubject: Files\nMIME-Version: 1.0\nContent-Type: multipart/mixed; boundary=\"XX\"\n\n--XX\nContent-Type: text/plain; charset=\"utf-8\"\n\nДобрый день!\nФайлы внутри.\n--XX\nContent-Type: application/pdf\nContent-Transfer-Encoding: base64\nContent-Disposition: attachment; filename=\"../../act.PDF\"\n\nJVBERi0xLjc=\n--XX\nContent-Type: application/octet-stream\nContent-Transfer-Encoding: base64\nContent-Disposition: attachment; filename=\"photo.pdf.exe\"\n\nTVo=\n--XX--",
      "expected": "Добрый день!\nсохранить act.PDF (8 байт)\nотклонить photo.pdf.exe"
     },
     {
      "input": "From: ivan@example.com\nSubject: Hi\nContent-Type: text/plain; charset=\"utf-8\"\n\nПросто привет",
      "expected": "Просто привет\nвложений нет"
     },
     {
      "input": "From: bot@example.com\nMIME-Version: 1.0\nContent-Type: multipart/mixed; boundary=\"b1\"\n\n--b1\nContent-Type: text/plain; charset=\"utf-8\"\n\nReport\n--b1\nContent-Type: text/plain; charset=\"utf-8\"\nContent-Transfer-Encoding: base64\nContent-Disposition: attachment; filename=\"/etc/.txt\"\n\nYQ==\n--b1\nContent-Type: application/octet-stream\nContent-Transfer-Encoding: base64\nContent-Disposition: attachment; filename=\"day.csv\"\n\nYTtiCjE7Mg==\n--b1--",
      "expected": "Report\nотклонить .txt\nсохранить day.csv (7 байт)"
     }
    ]
   },
   {
    "q": "Составьте план рассылки и объясните каждый пропуск. Причины проверяйте по порядку: «отписался», «нет согласия», «уже отправлено», «повтор в списке» (адрес раньше в этом же списке уже получил решение «отправить»).\n\nВходные данные:\nПервая строка — отписавшиеся адреса через пробел или знак «-», если их нет.\nВторая строка — адреса из журнала отправленного через пробел или знак «-», если журнал пуст.\nТретья строка — целое число n от 1 до 100.\nДальше n строк «адрес согласие»: согласие — да или нет. Большие и маленькие буквы в адресах не различаются.\n\nВыходные данные:\nn строк в порядке ввода: «адрес: отправить» или «адрес: причина», адрес маленькими буквами.\nПоследняя строка — «к отправке: k».",
    "lang": "python",
    "starter": "",
    "solution": "unsubscribed = set(input().lower().split())\ndone = set(input().lower().split())\nplanned = set()\nfor _ in range(int(input())):\n    address, consent = input().lower().split()\n    if address in unsubscribed:\n        decision = \"отписался\"\n    elif consent != \"да\":\n        decision = \"нет согласия\"\n    elif address in done:\n        decision = \"уже отправлено\"\n    elif address in planned:\n        decision = \"повтор в списке\"\n    else:\n        decision = \"отправить\"\n        planned.add(address)\n    print(f\"{address}: {decision}\")\nprint(\"к отправке:\", len(planned))",
    "method": "Все адреса приводим к маленьким буквам ещё при чтении, иначе человек, который отписался как Anna@…, снова получит письмо. Знак «-» можно не обрабатывать отдельно: адреса с таким видом нет, и он ни с чем не совпадёт. Журнал отправленного позволяет запустить скрипт повторно после сбоя: вторых писем никто не получит.",
    "tests": [
     {
      "input": "Oleg@example.com\nanna@example.com\n6\nAnna@example.com да\nivan@example.com да\noleg@example.com да\nIVAN@example.com да\nvera@example.com нет\npetr@example.com да",
      "expected": "anna@example.com: уже отправлено\nivan@example.com: отправить\noleg@example.com: отписался\nivan@example.com: повтор в списке\nvera@example.com: нет согласия\npetr@example.com: отправить\nк отправке: 2"
     },
     {
      "input": "-\n-\n1\na@b.example да",
      "expected": "a@b.example: отправить\nк отправке: 1"
     },
     {
      "input": "x@y.example\nx@y.example z@y.example\n3\nx@y.example нет\nz@y.example нет\nz@y.example да",
      "expected": "x@y.example: отписался\nz@y.example: нет согласия\nz@y.example: уже отправлено\nк отправке: 0"
     }
    ]
   },
   {
    "q": "Смоделируйте очередь писем с повторами. Письма отправляются кругами. За круг каждое письмо из очереди пробуют отправить один раз в порядке ввода. Код 2xx — письмо доставлено серверу, 5xx — отказ навсегда. Код 4xx — письмо ждёт следующего круга, но попыток не больше трёх.\n\nВходные данные:\nПервая строка — целое число n от 1 до 50.\nДальше n строк: адрес и от одного до трёх кодов через пробел — ответы сервера на первую, вторую и третью попытки этого письма. Кодов хватает до окончательного решения, лишних может быть больше, чем нужно.\n\nВыходные данные:\nn строк в том порядке, в котором решалась судьба писем: «адрес: отправлено, попыток k», «адрес: отказ код» или «адрес: не удалось после 3 попыток».\nПоследняя строка — «кругов: c», сколько кругов понадобилось.",
    "lang": "python",
    "starter": "",
    "solution": "queue = []\nfor _ in range(int(input())):\n    address, *codes = input().split()\n    queue.append((address, codes))\n\nattempt = 0\nwhile queue:\n    attempt += 1\n    waiting = []\n    for address, codes in queue:\n        code = codes[attempt - 1]\n        if code.startswith(\"2\"):\n            print(f\"{address}: отправлено, попыток {attempt}\")\n        elif code.startswith(\"5\"):\n            print(f\"{address}: отказ {code}\")\n        elif attempt == 3:\n            print(f\"{address}: не удалось после 3 попыток\")\n        else:\n            waiting.append((address, codes))\n    queue = waiting\nprint(\"кругов:\", attempt)",
    "method": "Письма с временной ошибкой складываем в новый список waiting, а не удаляем остальные из queue прямо во время обхода. Номер круга совпадает с номером попытки для всех, кто ещё ждёт. В настоящем скрипте между кругами ставят паузу, и с каждым разом она растёт.",
    "tests": [
     {
      "input": "4\nanna@a.example 250\nivan@b.example 451 250\noleg@c.example 550\nvera@d.example 421 450 451",
      "expected": "anna@a.example: отправлено, попыток 1\noleg@c.example: отказ 550\nivan@b.example: отправлено, попыток 2\nvera@d.example: не удалось после 3 попыток\nкругов: 3"
     },
     {
      "input": "1\na@b.example 250 250",
      "expected": "a@b.example: отправлено, попыток 1\nкругов: 1"
     },
     {
      "input": "2\nx@b.example 450 554\ny@b.example 450 450 250",
      "expected": "x@b.example: отказ 554\ny@b.example: отправлено, попыток 3\nкругов: 3"
     }
    ]
   },
   {
    "q": "Разложите рассылку по дням. У вашей почтовой службы есть дневной предел, и, кроме того, нельзя слать слишком много писем за день на один домен (часть адреса после @). Каждый день проходите по оставшемуся списку сверху вниз и берите всех, кто помещается в оба предела.\n\nВходные данные:\nПервая строка — целые числа a и b через пробел (от 1 до 1000): предел писем в день и предел писем на один домен в день.\nВторая строка — целое число n от 1 до 200.\nДальше n строк — адреса без повторов, маленькими буквами.\n\nВыходные данные:\nДля каждого дня строка «День d (k): адреса», где k — число писем, а адреса идут через пробел в порядке отправки.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\nday_limit, domain_limit = map(int, input().split())\nqueue = [input().strip() for _ in range(int(input()))]\nday = 0\nwhile queue:\n    day += 1\n    today, later = [], []\n    domains = Counter()\n    for address in queue:\n        domain = address.split(\"@\")[1]\n        if len(today) < day_limit and domains[domain] < domain_limit:\n            today.append(address)\n            domains[domain] += 1\n        else:\n            later.append(address)\n    print(f\"День {day} ({len(today)}): {' '.join(today)}\")\n    queue = later",
    "method": "Каждый день делим список на «сегодня» и «потом», а счётчик доменов начинаем заново. Кто не поместился, остаётся в очереди в прежнем порядке. Бесконечным цикл не станет: оба предела не меньше единицы, поэтому первый адрес из очереди всегда уходит.",
    "tests": [
     {
      "input": "3 2\n6\na@x.example\nb@x.example\nc@x.example\nd@y.example\ne@y.example\nf@x.example",
      "expected": "День 1 (3): a@x.example b@x.example d@y.example\nДень 2 (3): c@x.example e@y.example f@x.example"
     },
     {
      "input": "100 1\n3\na@x.example\nb@x.example\nc@y.example",
      "expected": "День 1 (2): a@x.example c@y.example\nДень 2 (1): b@x.example"
     },
     {
      "input": "1 5\n2\nm@z.example\nk@w.example",
      "expected": "День 1 (1): m@z.example\nДень 2 (1): k@w.example"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какой модуль отправляет письма, а какой читает ящик на сервере?",
    "o": [
     "imaplib отправляет, smtplib читает",
     "smtplib отправляет, imaplib читает",
     "email отправляет, smtplib читает",
     "mimetypes отправляет, email читает"
    ],
    "a": 1,
    "e": "SMTP — протокол отправки, IMAP — протокол чтения. Модуль email работает только с содержимым письма."
   },
   {
    "q": "Почему starttls() вызывают до login()?",
    "o": [
     "Иначе сервер отправит письмо два раза",
     "Иначе в письме пропадут русские буквы",
     "Иначе пароль уйдёт по сети без шифрования",
     "Иначе письмо попадёт в скрытую копию"
    ],
    "a": 2,
    "e": "На порту 587 соединение начинается открытым. Шифрование включает starttls, и только после него можно называть пароль."
   },
   {
    "q": "Сервер ответил кодом 550. Что делать с этим адресом?",
    "o": [
     "Повторять отправку каждую минуту до успеха",
     "Отправить письмо с другим текстом темы",
     "Ничего, код 550 означает успешную доставку",
     "Не повторять отправку и разобраться с адресом"
    ],
    "a": 3,
    "e": "Коды 5xx — постоянный отказ. Повторяют только после временных ошибок 4xx."
   },
   {
    "q": "Что такое пароль приложения?",
    "o": [
     "Основной пароль от почты, записанный задом наперёд",
     "Отдельный пароль для программы, который можно отозвать",
     "Пароль, которым зашифрован файл со скриптом",
     "Код из сообщения, который меняется каждую минуту"
    ],
    "a": 1,
    "e": "Он не заменяет главный пароль и отзывается отдельно. Хранить его всё равно нужно как секрет."
   },
   {
    "q": "Вы поставили 50 адресов клиентов в поле To одного письма. Чем это плохо?",
    "o": [
     "Письмо получит только первый человек из списка",
     "Сервер превратит письмо в скрытую копию",
     "Каждый клиент увидит адреса всех остальных",
     "Тема такого письма не сможет быть русской"
    ],
    "a": 2,
    "e": "Это утечка личных данных. Каждому клиенту отправляют отдельное письмо."
   },
   {
    "q": "Почему имя файла вложения нельзя сразу использовать как путь для сохранения?",
    "o": [
     "В письме имя файла всегда записано без расширения",
     "Имя вложения нельзя прочитать до его сохранения",
     "В нём может быть путь вроде ../, ведущий в чужую папку",
     "Python запрещает русские буквы в именах файлов"
    ],
    "a": 2,
    "e": "Имя задаёт отправитель. Отбрасывайте путь и проверяйте расширение по списку разрешённых."
   },
   {
    "q": "Что вернёт send_message(), если сервер принял письмо для всех получателей?",
    "o": [
     "Значение True",
     "Пустой словарь",
     "Число получателей",
     "Строку «250 OK»"
    ],
    "a": 1,
    "e": "В словаре перечислены только отвергнутые адреса. Если отвергнуты все, метод вызывает исключение."
   },
   {
    "q": "Зачем при чтении письма указывают policy.default?",
    "o": [
     "Чтобы письмо сразу удалилось с почтового сервера",
     "Чтобы вложения сами сохранились в текущую папку",
     "Чтобы темы и имена раскодировались в обычный текст",
     "Чтобы прочитать письма без логина и пароля"
    ],
    "a": 2,
    "e": "С этой настройкой получается современный EmailMessage с методами get_body и iter_attachments."
   },
   {
    "q": "Скрипт рассылки упал на середине. Что позволит продолжить без повторных писем?",
    "o": [
     "Больший timeout соединения",
     "Второй почтовый ящик",
     "Скрытая копия самому себе",
     "Журнал отправленных адресов"
    ],
    "a": 3,
    "e": "Перед отправкой скрипт сверяется с журналом и пропускает тех, кому письмо уже ушло."
   },
   {
    "q": "Зачем нужен учебный SMTP-сервер на своём компьютере?",
    "o": [
     "Ускорить доставку писем в другие почтовые службы",
     "Проверить отправку, не посылая писем настоящим людям",
     "Обойти дневной предел почтовой службы",
     "Хранить пароль приложения в безопасном месте"
    ],
    "a": 1,
    "e": "Он принимает письмо и печатает его на экран. Ошибка в списке или тексте никому не навредит."
   }
  ]
 },
 {
  "id": "au-2-4",
  "body": "## Данные, которые лежат на сайте\nКаждое утро кто-то открывает пять сайтов, смотрит курс, цены конкурентов и новые объявления, а потом переписывает числа в таблицу. Скрипт сделает это сам: запросит страницу, найдёт нужное место и сохранит результат.\n\nПолучить данные можно тремя путями. Пробуйте их именно в таком порядке:\n- **API или готовый файл.** У сайта может быть описанный API, лента RSS или кнопка «Скачать CSV». Это самый надёжный путь: формат обещан.\n- **Разбор HTML.** API нет, но данные видны в коде страницы. Такой способ называют **парсингом** или скрапингом. Он ломается, когда меняется вёрстка.\n- **Управление браузером.** Данные появляются только после работы JavaScript. Это самый медленный способ, ему посвящены следующие уроки.\n\nПеред выбором откройте инструменты разработчика (F12), вкладку «Сеть», и обновите страницу. Часто видно, что страница сама запрашивает JSON с данными. Ещё проверьте «Просмотр кода страницы»: если нужного числа там нет, его дорисовал JavaScript, и обычный запрос его не увидит.\n\n## Учебный сайт\nТренироваться на чужих сайтах невежливо, поэтому запустим свой. Сохраните код в `shop.py` и запустите в отдельном окне:\n```python\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nfrom urllib.parse import parse_qs, urlsplit\n\nITEMS = [(\"Чай\", \"250\"), (\"Кофе\", \"900\"), (\"Мёд\", \"1 200\")]\n\nclass Shop(BaseHTTPRequestHandler):\n    def do_GET(self):\n        url = urlsplit(self.path)\n        kind, status = \"text/html; charset=utf-8\", 200\n        if url.path == \"/robots.txt\":\n            kind, body = \"text/plain\", \"User-agent: *\\nDisallow: /cart\\nCrawl-delay: 1\\n\"\n        elif url.path == \"/catalog\":\n            page = int(parse_qs(url.query).get(\"page\", [\"1\"])[0])\n            name, price = ITEMS[page - 1]\n            body = f'<div class=\"card\"><h2><a href=\"/item/{page}\">{name}</a></h2>'\n            body += f'<span class=\"price\">{price} ₽</span></div>'\n            if page < len(ITEMS):\n                body += f'<a rel=\"next\" href=\"/catalog?page={page + 1}\">Дальше</a>'\n        else:\n            status, body = 404, \"нет такой страницы\"\n        data = body.encode()\n        self.send_response(status)\n        self.send_header(\"Content-Type\", kind)\n        self.send_header(\"Content-Length\", str(len(data)))\n        self.end_headers()\n        self.wfile.write(data)\n\nThreadingHTTPServer((\"127.0.0.1\", 8000), Shop).serve_forever()\n```\n\n## Запросы из скрипта\nБиблиотека `requests` вам знакома. Для автоматизации важны четыре привычки:\n```python\nimport requests\n\nsession = requests.Session()\nsession.headers[\"User-Agent\"] = \"PriceWatch/1.0 (+https://example.com/bot)\"\n\nresponse = session.get(\"http://localhost:8000/catalog\", params={\"page\": 2}, timeout=(5, 30))\nresponse.raise_for_status()\nprint(response.url)                        # http://localhost:8000/catalog?page=2\nprint(response.headers[\"Content-Type\"])    # text/html; charset=utf-8\n\nresponse = session.get(\"http://localhost:8000/old\", timeout=(5, 30))\nprint(response.status_code, response.ok)   # 404 False\n```\n- **Сессия** держит соединение открытым и хранит cookies, поэтому серия запросов идёт быстрее.\n- **Таймаут** обязателен: без него скрипт может ждать вечно.\n- **raise_for_status()** превращает ответы 4xx и 5xx в исключение. Иначе скрипт примет страницу с ошибкой за данные.\n- **User-Agent** честно называет программу и даёт адрес, где о ней можно прочитать. Владелец сайта сможет вам написать, а не заблокировать.\n\n### Скачиваем файл\nБольшой файл не держат в памяти: его берут порциями. Сначала пишем во временное имя, а готовый файл переименовываем. Тогда обрыв связи не оставит половину файла под видом целого:\n```python\nfrom pathlib import Path\nimport requests\n\ndef download(url, path):\n    part = path.with_name(path.name + \".part\")\n    with requests.get(url, stream=True, timeout=(5, 60)) as response:\n        response.raise_for_status()\n        with open(part, \"wb\") as file:\n            for chunk in response.iter_content(chunk_size=65536):\n                file.write(chunk)\n    part.replace(path)\n\ndownload(\"http://localhost:8000/robots.txt\", Path(\"robots.txt\"))\nprint(Path(\"robots.txt\").stat().st_size)    # 45\n```\n\n## Разбор HTML\nС модулем `html.parser` вы уже работали. Для настоящих страниц удобнее **Beautiful Soup**: она строит дерево и ищет в нём по CSS-селекторам. Ставят её командой `python -m pip install beautifulsoup4`, а импортируют из `bs4`:\n```python\nfrom bs4 import BeautifulSoup\n\nhtml = \"\"\"\n<div class=\"card\" data-id=\"7\"><h2><a href=\"/item/7\">Чай  зелёный</a></h2>\n  <span class=\"price\">1 250 ₽</span></div>\n<div class=\"card\" data-id=\"8\"><h2><a href=\"/item/8\">Кофе</a></h2></div>\n\"\"\"\nsoup = BeautifulSoup(html, \"html.parser\")\nfor card in soup.select(\"div.card\"):\n    link = card.select_one(\"h2 a\")\n    price = card.select_one(\".price\")\n    title = \" \".join(link.get_text().split())\n    print(card[\"data-id\"], title, link[\"href\"], price.get_text(strip=True) if price else None)\n# 7 Чай зелёный /item/7 1 250 ₽\n# 8 Кофе /item/8 None\n```\n- `select()` возвращает список, `select_one()` — первый элемент или `None`.\n- Селекторы те же, что в CSS: `.price` — класс, `#main` — id, `h2 a` — вложенность, `a[rel=next]` — атрибут.\n- `get_text()` собирает текст со всех вложенных тегов, `card[\"data-id\"]` читает атрибут, а `link.get(\"title\")` вернёт `None`, если атрибута нет.\n\nГлавная ошибка новичка — `card.select_one(\".price\").get_text()` без проверки. У первого же товара без цены скрипт упадёт с `AttributeError`.\n\n### Таблица и числа\n```python\nimport re\nfrom decimal import Decimal\nfrom bs4 import BeautifulSoup\n\nhtml = \"<table><tr><th>Металл</th><th>Цена</th></tr><tr><td>Золото</td><td>1\\xa0092,50 руб.</td></tr></table>\"\nrows = []\nfor row in BeautifulSoup(html, \"html.parser\").select(\"tr\"):\n    rows.append([cell.get_text(strip=True) for cell in row.select(\"th, td\")])\n\ndef number(text):\n    match = re.search(r\"-?\\d[\\d\\s]*(?:[.,]\\d+)?\", text)\n    return Decimal(re.sub(r\"\\s\", \"\", match[0]).replace(\",\", \".\")) if match else None\n\nprint(rows[0], rows[1][0])         # ['Металл', 'Цена'] Золото\nprint(number(rows[1][1]))          # 1092.50\nprint(number(\"нет в наличии\"))     # None\n```\nВ числах на сайтах часто стоит неразрывный пробел, поэтому убираем `\\s`, а не только обычный.\n\n### Ссылки\nАдрес `/item/7` сам по себе запросить нельзя. Полный адрес строит `urljoin(адрес_страницы, ссылка)`:\n```python\nfrom urllib.parse import urldefrag, urljoin, urlsplit\n\npage = \"https://shop.example/catalog/tea?page=1\"\nprint(urljoin(page, \"/item/7\"))           # https://shop.example/item/7\nprint(urljoin(page, \"green\"))             # https://shop.example/catalog/green\nprint(urljoin(page, \"?page=2\"))           # https://shop.example/catalog/tea?page=2\nprint(urldefrag(\"https://shop.example/item/7#photo\").url)    # https://shop.example/item/7\nprint(urlsplit(page).netloc)              # shop.example\n```\nЧасть после `#` на сервер не уходит, поэтому её отрезают, чтобы не качать одну страницу дважды.\n\n### Выбирайте прочные признаки\nВёрстка меняется. Селектор `body > div:nth-child(3) > span` сломается первым. Надёжнее `id`, атрибуты `data-…` и осмысленные классы. И всегда проверяйте результат: если вчера было 300 товаров, а сегодня 0, это не распродажа, а новая вёрстка. Скрипт должен остановиться и сообщить, а не записать пустую таблицу.\n\n## robots.txt и правила\nФайл `/robots.txt` в корне сайта говорит программам, куда ходить не стоит. Читает его стандартный модуль:\n```python\nfrom urllib.robotparser import RobotFileParser\n\ntext = \"\"\"User-agent: *\nDisallow: /cart\nCrawl-delay: 2\n\"\"\"\nrules = RobotFileParser()\nrules.parse(text.splitlines())\nprint(rules.can_fetch(\"PriceWatch\", \"https://shop.example/catalog\"))    # True\nprint(rules.can_fetch(\"PriceWatch\", \"https://shop.example/cart/15\"))    # False\nprint(rules.crawl_delay(\"PriceWatch\"))                                  # 2\n```\n- `User-agent` — для кого правила, `*` — для всех остальных.\n- `Disallow` запрещает адреса с таким началом, `Allow` разрешает. По стандарту побеждает самое длинное подходящее правило. Старые версии модуля брали первое по порядку.\n- `Crawl-delay` — пауза между запросами в секундах. В стандарт она не входит, но просьба понятная.\n\nДля живого сайта вместо `parse()` вызывают `rules.set_url(адрес)` и `rules.read()`.\n\n`robots.txt` — просьба, а не замок, но соблюдать её нужно. Это ещё не все правила:\n- прочитайте **условия использования**: там может быть прямой запрет на автоматический сбор;\n- **личные данные** людей защищены законом, даже если они открыты всем;\n- тексты и фотографии охраняет **авторское право**: цену записать можно, чужую статью перепечатать — нет;\n- не обходите вход, капчу и блокировки. Если сайт против, попросите доступ или API;\n- не мешайте работе: сотни запросов в секунду похожи на атаку.\n\n## Паузы и повторы\nВежливый скрипт делает запросы по одному, с паузой, и не качает то, что уже скачал. А сбой сети не должен останавливать работу. Повторы вы настраивали в курсе о вебе, теперь соберём всё вместе:\n```python\nimport time\nfrom urllib.parse import urljoin\nimport requests\nfrom bs4 import BeautifulSoup\nfrom requests.adapters import HTTPAdapter\nfrom urllib3.util import Retry\n\ndef make_session():\n    retry = Retry(total=3, backoff_factor=1, status_forcelist=[429, 502, 503, 504])\n    session = requests.Session()\n    session.headers[\"User-Agent\"] = \"PriceWatch/1.0 (+https://example.com/bot)\"\n    for prefix in [\"http://\", \"https://\"]:\n        session.mount(prefix, HTTPAdapter(max_retries=retry))\n    return session\n\ndef collect(url, delay=1, max_pages=50):\n    result, seen = [], set()\n    with make_session() as session:\n        while url and url not in seen and len(seen) < max_pages:\n            if seen:\n                time.sleep(delay)\n            seen.add(url)\n            response = session.get(url, timeout=(5, 30))\n            response.raise_for_status()\n            soup = BeautifulSoup(response.text, \"html.parser\")\n            for card in soup.select(\".card\"):\n                title, price = card.select_one(\"h2\"), card.select_one(\".price\")\n                result.append((title.get_text(), price.get_text() if price else None))\n            link = soup.select_one(\"a[rel=next]\")\n            url = urljoin(url, link[\"href\"]) if link else None\n    return result\n\nprint(collect(\"http://localhost:8000/catalog\"))\n# [('Чай', '250 ₽'), ('Кофе', '900 ₽'), ('Мёд', '1 200 ₽')]\n```\nЧто здесь защищает и нас, и сайт:\n- пауза стоит **между** запросами, а не после последнего;\n- `seen` спасает от страниц, которые ссылаются друг на друга по кругу;\n- `max_pages` ограничивает работу, если что-то пошло не так;\n- `Retry` повторяет только временные ошибки, увеличивает паузы и слушается заголовка `Retry-After`. Ошибку `404` повторять бессмысленно, а `403` — это отказ, и его нужно уважать.\n\nПока вы отлаживаете разбор, сохраните страницу в файл и читайте её с диска. Десять запусков подряд не потребуют десяти запросов.\n\nЧасто нужны не все данные, а **изменения**: цена упала, товар исчез. Храните вчерашний результат в JSON и сравнивайте с ним сегодняшний. Получится короткое сообщение, которое приятно читать.\n\n## Типичные ошибки\n- Сразу пишут парсер, не проверив, есть ли API.\n- Ищут в `response.text` то, что рисует JavaScript.\n- Русские буквы превратились в кракозябры: сервер не назвал кодировку. Передайте в `BeautifulSoup` байты `response.content`, она прочитает её из страницы.\n- Отправляют запросы без паузы и получают `429` или блокировку.\n- Сохраняют пустой результат поверх хорошего вчерашнего.\n\n## Итоги\n- Сначала API или файл, потом разбор HTML, и только затем браузер.\n- Сессия, таймаут, `raise_for_status()` и честный User-Agent нужны всегда.\n- Beautiful Soup ищет по CSS-селекторам; результат `select_one()` проверяют на `None`.\n- Ссылки делают полными через `urljoin()`.\n- Правила сайта соблюдают, между запросами делают паузы, повторяют только временные ошибки.",
  "tasks": [
   {
    "q": "Подготовьте список страниц для обхода. По адресу страницы и найденным на ней ссылкам получите полные адреса. Отрежьте часть после #. Оставьте только адреса http и https того же сайта, что и страница (совпадает имя сайта вместе с портом). Повторы уберите.\n\nВходные данные:\nПервая строка — полный адрес страницы.\nВторая строка — целое число n от 1 до 50.\nДальше n строк — значения href, непустые.\n\nВыходные данные:\nПолные адреса по одному в строке в порядке первого появления. Если подходящих нет, выведите «Ссылок нет».",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import urldefrag, urljoin, urlsplit\n\npage = input()\nsite = urlsplit(page).netloc\nresult = []\nfor _ in range(int(input())):\n    url = urldefrag(urljoin(page, input())).url\n    parts = urlsplit(url)\n    if parts.scheme in (\"http\", \"https\") and parts.netloc == site and url not in result:\n        result.append(url)\nprint(\"\\n\".join(result) if result else \"Ссылок нет\")",
    "method": "Функция urljoin понимает все виды ссылок: от корня, от текущей папки, только с параметрами и полные. Сравниваем адреса после отрезания якоря, иначе одна страница попала бы в список несколько раз. Проверка схемы отсекает почтовые ссылки mailto и javascript.",
    "tests": [
     {
      "input": "https://shop.example/catalog/tea?page=1\n6\n/item/7\ngreen\n?page=2\n/item/7#photo\nhttps://other.example/item/7\nmailto:info@shop.example",
      "expected": "https://shop.example/item/7\nhttps://shop.example/catalog/green\nhttps://shop.example/catalog/tea?page=2"
     },
     {
      "input": "http://localhost:8000/a/b/\n3\n../c\nhttp://localhost/c\n//localhost:8000/d",
      "expected": "http://localhost:8000/a/c\nhttp://localhost:8000/d"
     },
     {
      "input": "https://a.example/\n2\nhttps://b.example/\ntel:+70000000000",
      "expected": "Ссылок нет"
     }
    ]
   },
   {
    "q": "Напишите запрос к API с библиотекой requests. Получите JSON по адресу https://api.example.com/prices с параметром city, равным kazan. При ответе с ошибкой должно возникнуть исключение, а ждать сервер вечно программа не должна.\n\nЧто нужно написать:\nКод на Python целиком, с импортом. Ответ сервера сохраните в переменную response, разобранный JSON — в переменную data. Параметр передайте через params.",
    "lang": "text",
    "starter": "import requests",
    "solution": "import requests\n\nresponse = requests.get(\n    \"https://api.example.com/prices\",\n    params={\"city\": \"kazan\"},\n    timeout=(5, 30),\n)\nresponse.raise_for_status()\ndata = response.json()",
    "method": "Словарь params сам закодирует значения в адресе. Без timeout скрипт может зависнуть, если сервер молчит. Вызов raise_for_status стоит раньше разбора: иначе программа попытается прочитать как данные страницу с сообщением об ошибке.",
    "tests": [
     {
      "check": "has(/response\\s*=\\s*(requests|session)\\.get\\(\\s*(url\\s*=\\s*)?[\"']https:\\/\\/api\\.example\\.com\\/prices\\/?[\"'][\\s\\S]*?params\\s*=\\s*(\\{\\s*[\"']city[\"']\\s*:\\s*[\"']kazan[\"']\\s*,?\\s*\\}|dict\\(\\s*city\\s*=\\s*[\"']kazan[\"']\\s*\\))/)",
      "label": "Запрос с параметром через params"
     },
     {
      "check": "has(/\\.get\\([\\s\\S]*?timeout\\s*=\\s*(\\(\\s*)?\\d/)",
      "label": "Задан timeout"
     },
     {
      "check": "has(/response\\.raise_for_status\\(\\s*\\)[\\s\\S]*data\\s*=\\s*response\\.json\\(\\s*\\)/)",
      "label": "Ошибка проверена до разбора JSON"
     }
    ]
   },
   {
    "q": "Превратите таблицу со страницы в CSV. Используйте html.parser из стандартной библиотеки.\n\nВходные данные:\nHTML-код страницы до конца ввода. В нём ровно одна таблица, вложенных таблиц нет. Закрыты все теги tr, td и th. Внутри ячейки могут быть другие теги, они не важны, нужен только текст.\n\nВыходные данные:\nСтроки таблицы в формате CSV с разделителем «;», так, как их пишет csv.writer. В тексте ячейки каждую группу пробелов и переводов строк замените одним пробелом, края обрежьте. Строки, где все ячейки пустые, пропустите. Текст вне ячеек не выводите.",
    "lang": "python",
    "starter": "",
    "solution": "import csv\nimport sys\nfrom html.parser import HTMLParser\n\nclass Table(HTMLParser):\n    def __init__(self):\n        super().__init__()\n        self.rows = []\n        self.cell = None\n\n    def handle_starttag(self, tag, attrs):\n        if tag == \"tr\":\n            self.rows.append([])\n        elif tag in (\"td\", \"th\"):\n            self.cell = []\n\n    def handle_data(self, data):\n        if self.cell is not None:\n            self.cell.append(data)\n\n    def handle_endtag(self, tag):\n        if tag in (\"td\", \"th\"):\n            self.rows[-1].append(\" \".join(\"\".join(self.cell).split()))\n            self.cell = None\n\nparser = Table()\nparser.feed(sys.stdin.read())\nparser.close()\nwriter = csv.writer(sys.stdout, delimiter=\";\", lineterminator=\"\\n\")\nwriter.writerows(row for row in parser.rows if any(row))",
    "method": "Признак «мы внутри ячейки» — список cell вместо None. Текст приходит кусками, потому что внутри ячейки бывают теги, поэтому куски сначала склеиваем и только потом чистим пробелы. Метод split без аргументов убирает и неразрывные пробелы. Кавычки вокруг ячейки с разделителем расставит csv.writer.",
    "tests": [
     {
      "input": "<h1>Цены</h1><table><tr><th>Товар</th><th>Цена</th></tr>\n<tr><td><a href=\"/1\">Чай <b>зелёный</b></a></td><td> 250 </td></tr>\n<tr><td></td><td></td></tr></table><p>Конец</p>",
      "expected": "Товар;Цена\nЧай зелёный;250"
     },
     {
      "input": "<table>\n<tr><td>Чай; кофе</td><td>1&nbsp;200\n₽</td><td></td></tr>\n</table>",
      "expected": "\"Чай; кофе\";1 200 ₽;"
     },
     {
      "input": "<TABLE><TR><TD>a &amp; b</TD></TR><TR><TD>c<BR>d</TD></TR></TABLE>",
      "expected": "a & b\ncd"
     }
    ]
   },
   {
    "q": "Решите по правилам robots.txt, можно ли скачивать страницы. Подходит правило, с которого начинается путь страницы. Если подошло несколько, побеждает самое длинное, а при равной длине — Allow. Если не подошло ни одного, страница разрешена. Пустое правило «Disallow:» ничего не запрещает. Знаков * и $ в правилах нет.\n\nВходные данные:\nПервая строка — целое число n от 0 до 30: строки правил, уже выбранные для нашего скрипта.\nДальше n строк вида «Allow: /путь», «Disallow: /путь» или «Disallow:».\nЗатем целое число m от 1 до 50 и m строк — пути страниц, начинаются с /.\n\nВыходные данные:\nm строк «путь: можно» или «путь: нельзя».",
    "lang": "python",
    "starter": "",
    "solution": "rules = []\nfor _ in range(int(input())):\n    kind, _, prefix = input().partition(\":\")\n    prefix = prefix.strip()\n    if prefix:\n        rules.append((prefix, kind.strip() == \"Allow\"))\n\nfor _ in range(int(input())):\n    path = input().strip()\n    found = [(len(prefix), allow) for prefix, allow in rules if path.startswith(prefix)]\n    allowed = max(found)[1] if found else True\n    print(f\"{path}: {'можно' if allowed else 'нельзя'}\")",
    "method": "Для каждого пути собираем подходящие правила как пары «длина, разрешено». Функция max сравнивает сначала длину, а при равенстве True больше False, поэтому Allow побеждает сам. Учтите, что правило /cart закрывает и /cartoon: сравнивается начало строки, а не папка.",
    "tests": [
     {
      "input": "3\nDisallow: /catalog\nAllow: /catalog/tea\nDisallow: /cart\n5\n/catalog/coffee\n/catalog/tea/green\n/cartoon\n/\n/about",
      "expected": "/catalog/coffee: нельзя\n/catalog/tea/green: можно\n/cartoon: нельзя\n/: можно\n/about: можно"
     },
     {
      "input": "1\nDisallow:\n1\n/any",
      "expected": "/any: можно"
     },
     {
      "input": "3\nDisallow: /\nAllow: /public\nDisallow: /public\n2\n/public/a\n/private",
      "expected": "/public/a: можно\n/private: нельзя"
     }
    ]
   },
   {
    "q": "Достаньте карточки товаров с помощью Beautiful Soup. Код страницы лежит в переменной html. Каждый товар — элемент div с классом card, внутри него название в теге h2 и цена в элементе с классом price. Цена есть не у всех товаров.\n\nЧто нужно написать:\nКод на Python с импортом. Создайте soup, обойдите карточки методом select и заполните список items кортежами «название, цена». Если цены нет, вместо неё должно быть None, и программа не должна падать.",
    "lang": "text",
    "starter": "from bs4 import BeautifulSoup\n\nitems = []",
    "solution": "from bs4 import BeautifulSoup\n\nitems = []\nsoup = BeautifulSoup(html, \"html.parser\")\nfor card in soup.select(\"div.card\"):\n    title = card.select_one(\"h2\").get_text(strip=True)\n    price = card.select_one(\".price\")\n    items.append((title, price.get_text(strip=True) if price else None))",
    "method": "Сначала находим карточку, а потом ищем название и цену внутри неё. Если собрать все названия и все цены двумя отдельными списками, первый же товар без цены сдвинет пары. Метод select_one возвращает None, когда элемента нет, поэтому перед get_text нужна проверка.",
    "tests": [
     {
      "check": "has(/soup\\s*=\\s*(bs4\\.)?BeautifulSoup\\(\\s*html\\s*,\\s*(features\\s*=\\s*)?[\"'](html\\.parser|lxml|html5lib)[\"']\\s*\\)/) && has(/soup\\.select\\(\\s*[\"'](div)?\\.card[\"']\\s*\\)/)",
      "label": "Страница разобрана, карточки найдены через select"
     },
     {
      "check": "!has(/soup\\.(select_one|find)\\(/) && has(/\\.(select_one|find)\\(\\s*[\"']h2[\"']\\s*\\)|\\.h2\\b/) && has(/\\.select_one\\(\\s*[\"']\\w*\\.price[\"']\\s*\\)|\\.find\\([^)]*(class_\\s*=\\s*[\"']price[\"']|[\"']class[\"']\\s*:\\s*[\"']price[\"'])[^)]*\\)/)",
      "label": "Название и цена взяты внутри карточки"
     },
     {
      "check": "has(/items\\.append\\(/) && has(/\\bif\\s+(not\\s+)?\\w+|except\\s+AttributeError/) && has(/None/)",
      "label": "Отсутствие цены проверено, список заполнен"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько времени скрипт потратит на паузы при повторах. После ответа 429, 502, 503 или 504 запрос повторяют. Если сервер прислал Retry-After, пауза равна этому числу. Иначе пауза перед первым повтором 1 секунда, перед вторым 2, перед третьим 4 и так далее (вдвое больше за каждый следующий повтор), но не больше 30. Остальные ответы окончательные. Всего разрешено не больше k попыток.\n\nВходные данные:\nПервая строка — целое число k от 1 до 10.\nВторая строка — целое число n от k до 20.\nДальше n строк — ответы сервера по порядку: «код» или «код секунды», где секунды — значение Retry-After, целое число от 0 до 600.\n\nВыходные данные:\nПервая строка — «попыток: a».\nВторая строка — «пауза: s», общее время пауз в секундах.\nТретья строка — «готово», если последний полученный код равен 200, «отказ код», если он окончательный, но другой, или «сдаёмся», если попытки кончились на временной ошибке.",
    "lang": "python",
    "starter": "",
    "solution": "RETRY = {\"429\", \"502\", \"503\", \"504\"}\n\nlimit = int(input())\nanswers = [input().split() for _ in range(int(input()))]\nwaited = 0\nfor attempt in range(1, limit + 1):\n    code, *after = answers[attempt - 1]\n    if code not in RETRY or attempt == limit:\n        break\n    waited += int(after[0]) if after else min(30, 2 ** (attempt - 1))\n\nprint(\"попыток:\", attempt)\nprint(\"пауза:\", waited)\nif code == \"200\":\n    print(\"готово\")\nelif code in RETRY:\n    print(\"сдаёмся\")\nelse:\n    print(\"отказ\", code)",
    "method": "Цикл останавливается в двух случаях: ответ окончательный или попытка последняя. После последней попытки ждать незачем, поэтому проверка стоит раньше подсчёта паузы. Степень двойки зависит от номера попытки, а не от того, прислал ли сервер Retry-After раньше. В настоящем скрипте к паузе добавляют немного случайности.",
    "tests": [
     {
      "input": "5\n5\n503\n429 10\n502\n200\n200",
      "expected": "попыток: 4\nпауза: 15\nготово"
     },
     {
      "input": "3\n3\n503\n503\n503",
      "expected": "попыток: 3\nпауза: 3\nсдаёмся"
     },
     {
      "input": "4\n4\n404\n200\n200\n200",
      "expected": "попыток: 1\nпауза: 0\nотказ 404"
     }
    ]
   },
   {
    "q": "Обойдите каталог по ссылкам «Дальше». Сайт здесь — словарь: для каждой страницы известны товары и адрес следующей страницы. Начните с первой описанной страницы. Остановитесь, если следующей страницы нет, если она уже посещена, если её не существует или если посещено m страниц.\n\nВходные данные:\nПервая строка — целые числа n (от 1 до 50) и m (от 1 до 50) через пробел: число описаний и предел страниц.\nДальше n строк «адрес|товары|следующая»: товары через запятую (может быть пусто), следующая — адрес или пусто. Адреса не повторяются.\n\nВыходные данные:\nПервая строка — посещённые адреса через пробел.\nВторая строка — уникальные товары через запятую и пробел в порядке появления или «нет товаров».\nТретья строка — причина остановки: «конец», «повтор», «нет страницы» или «предел». Причины проверяйте в этом порядке.",
    "lang": "python",
    "starter": "",
    "solution": "count, limit = map(int, input().split())\nsite = {}\nfor _ in range(count):\n    address, items, following = input().split(\"|\")\n    site[address] = (items.split(\",\") if items else [], following)\n\nurl = next(iter(site))\nseen, goods = [], []\nwhile True:\n    seen.append(url)\n    items, url = site[url]\n    for item in items:\n        if item not in goods:\n            goods.append(item)\n    if not url:\n        reason = \"конец\"\n    elif url in seen:\n        reason = \"повтор\"\n    elif url not in site:\n        reason = \"нет страницы\"\n    elif len(seen) == limit:\n        reason = \"предел\"\n    else:\n        continue\n    break\n\nprint(*seen)\nprint(\", \".join(goods) or \"нет товаров\")\nprint(reason)",
    "method": "Список посещённых адресов защищает от круга, а предел — от бесконечного каталога, где каждая страница создаёт новую ссылку. Причину остановки важно знать: «конец» значит, что собрано всё, а «предел» и «нет страницы» говорят, что данные неполные. Об этом скрипт должен написать в отчёте.",
    "tests": [
     {
      "input": "4 10\n/p1|чай,кофе|/p2\n/p2|кофе,мёд|/p3\n/p3||\n/p4|сыр|",
      "expected": "/p1 /p2 /p3\nчай, кофе, мёд\nконец"
     },
     {
      "input": "2 10\n/a||/b\n/b||/a",
      "expected": "/a /b\nнет товаров\nповтор"
     },
     {
      "input": "3 2\n/1|x|/2\n/2|y|/3\n/3|z|/9",
      "expected": "/1 /2\nx, y\nпредел"
     }
    ]
   },
   {
    "q": "Сообщите об изменениях на сайте. Сравните вчерашние цены с сегодняшними и покажите только важное. Но если сегодня найдено меньше половины вчерашнего количества товаров, скорее всего, сломался разбор страницы: сравнивать нельзя.\n\nВходные данные:\nПервая строка — целое число p от 0 до 100: наименьшее изменение цены в процентах, о котором нужно сообщить.\nВторая строка — целое число a от 1 до 100 и дальше a строк «товар;цена» — вчера.\nЗатем целое число b от 0 до 100 и b строк «товар;цена» — сегодня.\nЦены — целые числа от 1 до 1000000, товары в одном списке не повторяются.\n\nВыходные данные:\nЕсли сегодняшних товаров меньше половины вчерашних — одна строка «Проверьте разбор: было a, стало b».\nИначе по алфавиту названий строки: «+ товар: цена» для нового, «- товар» для исчезнувшего, «товар: было -> стало» для цены, которая изменилась не меньше чем на p процентов от вчерашней (равные цены не выводите). Если строк нет, выведите «Без изменений».",
    "lang": "python",
    "starter": "",
    "solution": "def read():\n    rows = [input().split(\";\") for _ in range(int(input()))]\n    return {name: int(price) for name, price in rows}\n\npercent = int(input())\nold, new = read(), read()\nif len(new) * 2 < len(old):\n    print(f\"Проверьте разбор: было {len(old)}, стало {len(new)}\")\nelse:\n    lines = []\n    for name in sorted(old.keys() | new.keys()):\n        if name not in old:\n            lines.append(f\"+ {name}: {new[name]}\")\n        elif name not in new:\n            lines.append(f\"- {name}\")\n        else:\n            change = abs(new[name] - old[name])\n            if change and change * 100 >= percent * old[name]:\n                lines.append(f\"{name}: {old[name]} -> {new[name]}\")\n    print(\"\\n\".join(lines) or \"Без изменений\")",
    "method": "Объединение ключей двух словарей даёт все товары сразу, и порядок вывода общий. Процент сравниваем через умножение, чтобы не связываться с дробями. Проверка в начале спасает от ложной тревоги: после смены вёрстки скрипт сообщил бы, что исчез весь магазин.",
    "tests": [
     {
      "input": "5\n4\nКофе;900\nМёд;1200\nСыр;500\nЧай;250\n4\nКофе;910\nМёд;1100\nХлеб;60\nЧай;250",
      "expected": "Мёд: 1200 -> 1100\n- Сыр\n+ Хлеб: 60"
     },
     {
      "input": "10\n3\na;100\nb;200\nc;300\n1\na;100",
      "expected": "Проверьте разбор: было 3, стало 1"
     },
     {
      "input": "10\n2\nx;100\ny;200\n2\nx;109\ny;181",
      "expected": "Без изменений"
     }
    ]
   },
   {
    "q": "Напишите функцию, которая скачивает большой файл порциями и не держит его целиком в памяти. Она получает адрес url и путь path (объект Path).\n\nЧто нужно написать:\nКод на Python целиком, с импортом requests и функцией download(url, path). Запрос должен идти в потоковом режиме и с timeout, ошибочный ответ должен вызвать исключение, а содержимое нужно записать в цикле по iter_content в файл, открытый в двоичном режиме.",
    "lang": "text",
    "starter": "import requests\n\ndef download(url, path):\n    pass",
    "solution": "import requests\n\ndef download(url, path):\n    with requests.get(url, stream=True, timeout=(5, 60)) as response:\n        response.raise_for_status()\n        with open(path, \"wb\") as file:\n            for chunk in response.iter_content(chunk_size=65536):\n                file.write(chunk)",
    "method": "Параметр stream=True просит не читать тело ответа сразу. Дальше iter_content отдаёт его порциями, и каждая сразу уходит на диск. Проверка ответа стоит до открытия файла: иначе на диске остался бы пустой файл или страница с ошибкой вместо архива.",
    "tests": [
     {
      "check": "has(/def\\s+download\\(\\s*url[^,)]*,\\s*path[^,)]*\\)/) && has(/\\.get\\(\\s*(url\\s*=\\s*)?url\\s*,(?=[\\s\\S]*?stream\\s*=\\s*True)(?=[\\s\\S]*?timeout\\s*=\\s*\\(?\\s*\\d)/)",
      "label": "Потоковый запрос с timeout"
     },
     {
      "check": "has(/raise_for_status\\(\\s*\\)[\\s\\S]*(open\\(\\s*path\\s*,\\s*(mode\\s*=\\s*)?[\"']wb[\"']|path\\.open\\(\\s*(mode\\s*=\\s*)?[\"']wb[\"'])/)",
      "label": "Ответ проверен до записи файла"
     },
     {
      "check": "has(/for\\s+(\\w+)\\s+in\\s+\\w+\\.iter_content\\([^)]*\\)\\s*:\\s*[\\s\\S]*\\.write\\(\\s*\\1\\s*\\)/) && !has(/\\.content\\b|\\.text\\b/)",
      "label": "Содержимое записано порциями"
     }
    ]
   },
   {
    "q": "Составьте расписание вежливого скачивания. Скрипт качает страницы по одной, каждая занимает ровно 1 секунду. Между началами двух запросов к одному сайту должно пройти не меньше d секунд, разные сайты друг другу не мешают. В каждый свободный момент скрипт берёт первую в оставшемся списке страницу, сайт которой уже можно беспокоить. Если таких нет, он ждёт до ближайшего момента, когда появится подходящая.\n\nВходные данные:\nПервая строка — целое число d от 1 до 60.\nВторая строка — целое число n от 1 до 100.\nДальше n строк — полные адреса страниц. Сайт — это имя из адреса, часть netloc.\n\nВыходные данные:\nn строк «t адрес» в порядке скачивания, где t — секунда начала запроса, отсчёт с 0.\nПоследняя строка — «всего: s», где s — секунда, когда закончился последний запрос.",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import urlsplit\n\ndelay = int(input())\nqueue = [input().strip() for _ in range(int(input()))]\nready = {urlsplit(url).netloc: 0 for url in queue}\nnow = 0\nwhile queue:\n    now = max(now, min(ready[urlsplit(url).netloc] for url in queue))\n    for url in queue:\n        if ready[urlsplit(url).netloc] <= now:\n            break\n    print(now, url)\n    queue.remove(url)\n    ready[urlsplit(url).netloc] = now + delay\n    now += 1\nprint(\"всего:\", now)",
    "method": "Словарь ready помнит, с какой секунды каждый сайт снова можно беспокоить. Сначала вычисляем момент, когда доступна хотя бы одна страница из очереди, а потом берём первую подходящую. Пока один сайт отдыхает, скрипт занят другим, поэтому паузы почти не удлиняют работу. Так устроены и настоящие программы обхода сайтов.",
    "tests": [
     {
      "input": "3\n5\nhttps://a.example/1\nhttps://a.example/2\nhttps://b.example/1\nhttps://a.example/3\nhttps://b.example/2",
      "expected": "0 https://a.example/1\n1 https://b.example/1\n3 https://a.example/2\n4 https://b.example/2\n6 https://a.example/3\nвсего: 7"
     },
     {
      "input": "1\n2\nhttps://a.example/1\nhttps://a.example/2",
      "expected": "0 https://a.example/1\n1 https://a.example/2\nвсего: 2"
     },
     {
      "input": "10\n3\nhttps://a.example/x\nhttp://a.example:8080/y\nhttps://a.example/z",
      "expected": "0 https://a.example/x\n1 http://a.example:8080/y\n10 https://a.example/z\nвсего: 11"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Вам нужны цены с сайта. Что проверить в первую очередь?",
    "o": [
     "Есть ли у сайта API или готовый файл с данными",
     "Можно ли открыть сайт из нескольких программ сразу",
     "Сколько классов CSS использует страница каталога",
     "Какая библиотека быстрее разбирает теги HTML"
    ],
    "a": 0,
    "e": "У API описан формат, и он не сломается при смене вёрстки. Разбор HTML — запасной путь."
   },
   {
    "q": "Цена видна в браузере, но в response.text её нет. Почему?",
    "o": [
     "Её добавил на страницу JavaScript после загрузки",
     "Библиотека requests удаляет числа из ответа",
     "В запросе был указан слишком большой timeout",
     "Сервер отправил страницу в кодировке UTF-8"
    ],
    "a": 0,
    "e": "requests не выполняет скрипты. Поищите во вкладке «Сеть» запрос с данными или управляйте браузером."
   },
   {
    "q": "Что вернёт card.select_one(\".price\"), если такого элемента нет?",
    "o": [
     "Пустую строку",
     "Пустой список",
     "Исключение KeyError",
     "None"
    ],
    "a": 3,
    "e": "Поэтому перед get_text() нужна проверка, иначе первый товар без цены остановит скрипт."
   },
   {
    "q": "Какой адрес даст urljoin(\"https://a.example/shop/tea\", \"/item/5\")?",
    "o": [
     "https://a.example/shop/item/5",
     "https://a.example/shop/tea/item/5",
     "https://a.example/item/5",
     "https://item/5"
    ],
    "a": 2,
    "e": "Черта в начале ссылки означает «от корня сайта», поэтому папка shop в адрес не входит."
   },
   {
    "q": "Что такое robots.txt?",
    "o": [
     "Пароль, который открывает программам доступ к сайту",
     "Просьба владельца, куда программам ходить не стоит",
     "Список программ, которым сайт передаёт свои данные",
     "Технический замок, который невозможно обойти"
    ],
    "a": 1,
    "e": "Файл ничего не блокирует, но вежливый скрипт его соблюдает вместе с условиями использования сайта."
   },
   {
    "q": "Сайт ответил кодом 403. Как поступить?",
    "o": [
     "Остановиться и узнать, разрешён ли такой доступ",
     "Сразу повторить запрос сто раз без паузы",
     "Менять адреса и имена, пока сайт не пустит",
     "Считать, что страница получена, и разобрать её"
    ],
    "a": 0,
    "e": "403 — это отказ, а не временный сбой. Повторяют ошибки вроде 429, 502, 503 и 504."
   },
   {
    "q": "Зачем скрипту честный User-Agent с адресом для связи?",
    "o": [
     "Владелец сайта поймёт, кто приходит, и сможет написать",
     "Без него библиотека requests не отправит запрос",
     "Он ускоряет загрузку страниц и картинок с сервера",
     "Он позволяет не соблюдать правила из robots.txt"
    ],
    "a": 0,
    "e": "Понятную программу скорее предупредят, чем заблокируют."
   },
   {
    "q": "Вчера скрипт нашёл 300 товаров, сегодня 0, ошибок нет. Что вероятнее всего?",
    "o": [
     "На сайте изменилась вёрстка, и селектор не подходит",
     "Магазин за ночь продал весь свой товар без остатка",
     "Библиотека Beautiful Soup удалила старые данные",
     "Сервер вернул код 404, и это увидел raise_for_status"
    ],
    "a": 0,
    "e": "Резкое падение количества — признак сломанного разбора. Скрипт должен сообщить о нём и не затирать старые данные."
   },
   {
    "q": "Зачем скачивать файл во временное имя с .part, а потом переименовывать?",
    "o": [
     "Чтобы сервер разрешил скачать файл большего размера",
     "Чтобы файл занимал на диске меньше места при загрузке",
     "Чтобы можно было обойтись без проверки кода ответа",
     "Чтобы обрыв связи не оставил половину под видом целого файла"
    ],
    "a": 3,
    "e": "Под настоящим именем файл появляется только тогда, когда он скачан целиком."
   },
   {
    "q": "Для чего при обходе страниц хранят множество посещённых адресов?",
    "o": [
     "Чтобы не ходить по кругу и не качать страницу дважды",
     "Чтобы сайт запомнил, какие страницы мы уже открыли",
     "Чтобы отправить все запросы одновременно",
     "Чтобы не читать файл robots.txt перед работой"
    ],
    "a": 0,
    "e": "Страницы часто ссылаются друг на друга. Ещё нужен предел количества страниц на случай ошибки."
   }
  ]
 }
]);
