addLessons("basics", [
 {
  "id": "basics-7-1",
  "body": "## От идеи до программы\nВы прошли весь курс, и пора собрать всё вместе. Мы сделаем программу «Учёт расходов»: она запоминает траты, показывает список, считает отчёт по категориям и хранит данные в файле. Проект небольшой, но путь у него настоящий: требования, данные, функции, проверки, тесты.\n\nЧитайте урок с открытым редактором и набирайте код сами. Программа будет расти частями, и после каждой части её можно запустить.\n\n## Требования\nИдея «хочу следить за деньгами» слишком расплывчата, писать по ней код рано. Сначала ответим на вопросы: кто пользуется, что вводит, что хочет увидеть?\n\nПервая версия **должна**:\n- добавлять трату: сумма, категория и необязательная заметка;\n- показывать список трат с номерами;\n- удалять трату по номеру;\n- показывать отчёт: общая сумма и доля каждой категории;\n- хранить траты между запусками;\n- не падать при неправильном вводе.\n\nПервая версия **не должна**: рисовать графики, работать с разными валютами, вести доходы. Это хорошие идеи для второй версии. Записывайте такие «потом», чтобы они не растянули первую версию до бесконечности.\n\nТеперь представим разговор с программой. Такой пример заменяет страницу описаний:\n```text\n> добавить 250 еда обед с коллегами\nДобавлено: 250, еда\n> добавить сто такси\nСумма должна быть целым числом больше нуля\n> отчёт\nВсего: 250\nеда: 250 (100%)\n> выход\nДо встречи!\n```\n\n## Структура данных\nЧто мы знаем об одной трате? Сумму, категорию, заметку. Это набор **именованных** свойств, значит, подходит словарь. Трат много, и порядок важен — значит, список словарей:\n```python\nexpenses = [\n    {\"amount\": 250, \"category\": \"еда\", \"note\": \"обед\"},\n    {\"amount\": 90, \"category\": \"транспорт\", \"note\": \"\"}\n]\nprint(expenses[0][\"category\"])    # еда\nprint(len(expenses))              # 2\n```\nПочему не три отдельных списка — суммы, категории, заметки? При удалении пришлось бы менять все три, и однажды они разошлись бы.\n\nСумму храним **целым числом** рублей. Дробные числа неточны, вы видели это на примере `0.1 + 0.2`. Если нужны копейки, деньги хранят в копейках и делят на 100 только при показе.\n\n## Функции проекта\nРазобьём программу на части по правилу «одна функция — одно дело»:\n- `parse_amount` — превратить текст в сумму или сообщить, что нельзя;\n- `add_expense`, `delete_expense` — изменить список;\n- `make_list`, `make_report` — подготовить текст для показа;\n- `execute` — понять команду и вызвать нужную функцию;\n- `save`, `load` — работа с файлом;\n- `main` — разговор с пользователем.\n\nВажное решение: печатает только `main`. Остальные функции **возвращают** результат. Так их легко проверять через `assert`, а позже к ним можно приделать сайт или окно с кнопками, ничего не переписывая.\n\nНачнём с простого:\n```python\ndef add_expense(expenses, amount, category, note):\n    expenses.append({\"amount\": amount, \"category\": category, \"note\": note})\n\ndef get_total(expenses):\n    total = 0\n    for expense in expenses:\n        total += expense[\"amount\"]\n    return total\n\nexpenses = []\nadd_expense(expenses, 250, \"еда\", \"обед\")\nadd_expense(expenses, 90, \"транспорт\", \"\")\nprint(get_total(expenses))    # 340\n```\nФункция `add_expense` ничего не возвращает: она меняет переданный список. Это работает, потому что внутрь попадает ссылка на тот же список, а не копия.\n\n## Проверка ввода\nПользователь может написать «сто», «-50» или «0». Договоримся: функция вернёт сумму, а если текст не подходит — особое значение `None`, «ничего».\n```python\ndef parse_amount(text):\n    try:\n        amount = int(text)\n    except ValueError:\n        return None\n    if amount <= 0:\n        return None\n    return amount\n\nprint(parse_amount(\"250\"))    # 250\nprint(parse_amount(\"сто\"))    # None\nprint(parse_amount(\"-50\"))    # None\n```\nС `None` сравнивают словом `is`: `if amount is None`. Обратная проверка — `if amount is not None`. Проверка стоит **на входе**, поэтому все остальные функции могут быть уверены: в списке только правильные суммы.\n\n> Сообщение об ошибке должно подсказывать, что делать. «Сумма должна быть целым числом больше нуля» помогает, а «Ошибка 7» — нет.\n\n## Разбор команд\nКоманда — строка, первое слово которой говорит, что делать. Разрежем её на слова:\n```python\ntext = \"добавить 250 еда обед с коллегами\"\nparts = text.split()\nprint(parts[0])               # добавить\nprint(parts[1:3])             # ['250', 'еда']\nprint(\" \".join(parts[3:]))    # обед с коллегами\nprint([\"список\"][3:])         # []\n```\nЗаметка состоит из скольких угодно слов, поэтому берём все части с четвёртой и склеиваем. Последняя строка показывает удобное свойство срезов: если элементов не хватает, получится пустой список, а не ошибка.\n\nА вот обращение `parts[1]` при нехватке слов вызовет `IndexError`. Поэтому сначала проверяем длину списка, потом берём элементы.\n\n## Отчёт\nДля отчёта нужна сумма по каждой категории — знакомый подсчёт в словаре:\n```python\ndef totals_by_category(expenses):\n    totals = {}\n    for expense in expenses:\n        category = expense[\"category\"]\n        if category not in totals:\n            totals[category] = 0\n        totals[category] += expense[\"amount\"]\n    return totals\n\nexpenses = [\n    {\"amount\": 100, \"category\": \"кино\", \"note\": \"\"},\n    {\"amount\": 250, \"category\": \"еда\", \"note\": \"\"},\n    {\"amount\": 50, \"category\": \"еда\", \"note\": \"чай\"}\n]\nprint(totals_by_category(expenses))    # {'кино': 100, 'еда': 300}\n```\nСамые большие расходы хочется видеть первыми. Применим идею сортировки выбором: много раз находим наибольшую категорию среди ещё не взятых.\n```python\ndef biggest_first(totals):\n    result = []\n    while len(result) < len(totals):\n        best = \"\"\n        for name in totals:\n            if name not in result:\n                if best == \"\" or totals[name] > totals[best]:\n                    best = name\n        result.append(best)\n    return result\n\ntotals = {\"кино\": 100, \"еда\": 300}\nfor name in biggest_first(totals):\n    print(name, totals[name], str(totals[name] * 100 // 400) + \"%\")\n# еда 300 75%\n# кино 100 25%\n```\nДоля в процентах — это `часть * 100 // всего`. Деление нацело отбрасывает дробь, поэтому сумма долей может оказаться чуть меньше 100: это не ошибка, а округление. Если трат нет, общая сумма равна нулю и делить на неё нельзя, такой случай обработаем отдельно.\n\n## Сохранение в файл\nОдна трата — одна строка, части разделены точкой с запятой: `250;еда;обед`. Если пользователь сам напишет точку с запятой, формат сломается, поэтому заменим её запятой ещё при добавлении.\n```python\ndef save(expenses, name):\n    with open(name, \"w\", encoding=\"utf-8\") as file:\n        for expense in expenses:\n            parts = [str(expense[\"amount\"]), expense[\"category\"], expense[\"note\"]]\n            file.write(\";\".join(parts) + \"\\n\")\n\ndef load(name):\n    expenses = []\n    try:\n        with open(name, encoding=\"utf-8\") as file:\n            for line in file:\n                amount, category, note = line.strip().split(\";\")\n                expenses.append({\"amount\": int(amount), \"category\": category, \"note\": note})\n    except FileNotFoundError:\n        pass\n    return expenses\n\nprint(load(\"money_test.txt\"))    # []\nsave([{\"amount\": 250, \"category\": \"еда\", \"note\": \"обед\"}], \"money_test.txt\")\nprint(load(\"money_test.txt\"))\n# [{'amount': 250, 'category': 'еда', 'note': 'обед'}]\n```\nПри первом запуске файла нет, и это нормально: начинаем с пустого списка. Здесь `pass` уместен, потому что мы ждём именно эту ошибку и знаем, почему она безобидна.\n\n## Программа целиком\nСоединяем части. Функции для подсчёта вам уже знакомы, новое здесь — `execute` и `main`:\n```python\nFILE_NAME = \"expenses.txt\"\nHELP = \"Команды: добавить, список, удалить, отчёт, выход\"\n\ndef parse_amount(text):\n    try:\n        amount = int(text)\n    except ValueError:\n        return None\n    if amount <= 0:\n        return None\n    return amount\n\ndef add_expense(expenses, parts):\n    if len(parts) < 3:\n        return \"Формат: добавить сумма категория заметка\"\n    amount = parse_amount(parts[1])\n    if amount is None:\n        return \"Сумма должна быть целым числом больше нуля\"\n    category = parts[2].lower().replace(\";\", \",\")\n    note = \" \".join(parts[3:]).replace(\";\", \",\")\n    expenses.append({\"amount\": amount, \"category\": category, \"note\": note})\n    return \"Добавлено: \" + str(amount) + \", \" + category\n\ndef delete_expense(expenses, parts):\n    number = None\n    if len(parts) == 2:\n        number = parse_amount(parts[1])\n    if number is None or number > len(expenses):\n        return \"Нет траты с таким номером\"\n    expenses.pop(number - 1)\n    return \"Удалено\"\n\ndef make_list(expenses):\n    if len(expenses) == 0:\n        return \"Трат пока нет\"\n    lines = []\n    for i in range(len(expenses)):\n        item = expenses[i]\n        line = str(i + 1) + \". \" + str(item[\"amount\"]) + \" \" + item[\"category\"] + \" \" + item[\"note\"]\n        lines.append(line.strip())\n    return \"\\n\".join(lines)\n\ndef totals_by_category(expenses):\n    totals = {}\n    for expense in expenses:\n        category = expense[\"category\"]\n        if category not in totals:\n            totals[category] = 0\n        totals[category] += expense[\"amount\"]\n    return totals\n\ndef biggest_first(totals):\n    result = []\n    while len(result) < len(totals):\n        best = \"\"\n        for name in totals:\n            if name not in result:\n                if best == \"\" or totals[name] > totals[best]:\n                    best = name\n        result.append(best)\n    return result\n\ndef make_report(expenses):\n    if len(expenses) == 0:\n        return \"Трат пока нет\"\n    totals = totals_by_category(expenses)\n    total = 0\n    for name in totals:\n        total += totals[name]\n    lines = [\"Всего: \" + str(total)]\n    for name in biggest_first(totals):\n        percent = totals[name] * 100 // total\n        lines.append(name + \": \" + str(totals[name]) + \" (\" + str(percent) + \"%)\")\n    return \"\\n\".join(lines)\n\ndef execute(expenses, text):\n    parts = text.split()\n    if len(parts) == 0:\n        return HELP\n    command = parts[0].lower()\n    if command == \"добавить\":\n        return add_expense(expenses, parts)\n    if command == \"удалить\":\n        return delete_expense(expenses, parts)\n    if command == \"список\":\n        return make_list(expenses)\n    if command == \"отчёт\":\n        return make_report(expenses)\n    return HELP\n\ndef save(expenses, name):\n    with open(name, \"w\", encoding=\"utf-8\") as file:\n        for expense in expenses:\n            parts = [str(expense[\"amount\"]), expense[\"category\"], expense[\"note\"]]\n            file.write(\";\".join(parts) + \"\\n\")\n\ndef load(name):\n    expenses = []\n    try:\n        with open(name, encoding=\"utf-8\") as file:\n            for line in file:\n                amount, category, note = line.strip().split(\";\")\n                expenses.append({\"amount\": int(amount), \"category\": category, \"note\": note})\n    except FileNotFoundError:\n        pass\n    return expenses\n\ndef main():\n    expenses = load(FILE_NAME)\n    print(HELP)\n    text = input(\"> \")\n    while text.strip().lower() != \"выход\":\n        print(execute(expenses, text))\n        save(expenses, FILE_NAME)\n        text = input(\"> \")\n    print(\"До встречи!\")\n\nmain()\n```\nОбратите внимание на несколько решений:\n- `add_expense` теперь сама разбирает части команды и возвращает **текст ответа**. Мы немного изменили её по сравнению с черновиком — это обычный рефакторинг.\n- Для номера удаляемой траты пригодилась `parse_amount`: ей тоже нужно целое число больше нуля. Раз она служит двум целям, ей подошло бы более общее имя `parse_positive`. Переименуйте её сами.\n- Пользователь видит номера с единицы, а список нумеруется с нуля, отсюда `number - 1`.\n- Сохраняем после каждой команды: если компьютер выключится, данные не пропадут.\n- `input(\"> \")` печатает приглашение и ждёт строку.\n\n## Тестирование\nФункция `execute` принимает список и текст, а возвращает строку. Значит, можно проверить почти всю программу без клавиатуры. Поместите проверки в функцию и вызывайте её перед `main()`:\n```text\ndef run_tests():\n    expenses = []\n    assert execute(expenses, \"список\") == \"Трат пока нет\"\n    assert execute(expenses, \"добавить 100 еда\") == \"Добавлено: 100, еда\"\n    assert execute(expenses, \"добавить сто еда\") == \"Сумма должна быть целым числом больше нуля\"\n    assert len(expenses) == 1\n    assert execute(expenses, \"удалить 2\") == \"Нет траты с таким номером\"\n    assert execute(expenses, \"удалить 1\") == \"Удалено\"\n    assert expenses == []\n```\nПроверьте список случаев: пустая строка, неизвестная команда, команда без аргументов, сумма 0, номер 0, удаление из пустого списка, отчёт без трат, две категории с равной суммой. Затем закройте программу, запустите снова и убедитесь, что траты на месте.\n\nФайл — тоже ввод. Если кто-то исправит его руками и испортит строку, наша `load` упадёт с `ValueError`. Как пропускать такие строки, вы решите в одной из задач.\n\n## Что дальше\nПервая версия готова. Идеи для следующих:\n- дата траты и отчёт за месяц;\n- лимит на категорию и предупреждение;\n- команда «отменить»;\n- поиск по заметкам.\n\nДобавляйте по **одной** возможности: требование, тест, код, коммит. Положите проект в репозиторий Git, напишите README с примером разговора — и у вас есть первая работа для портфолио.\n\n## Итоги\n- Начинаем с требований и примера работы, а не с кода.\n- Структура данных определяет, насколько простыми будут функции.\n- Вычисления отделены от ввода и вывода, поэтому их легко тестировать.\n- Ввод проверяем на границе программы и отвечаем понятным сообщением.\n- Маленькая законченная версия лучше большой недоделанной.",
  "tasks": [
   {
    "q": "Начнём с самого простого: посчитайте общую сумму трат.\n\nВходные данные:\nВ первой строке целое число n (от 0 до 100). Далее n строк: сумма (целое число от 1 до 100000) и категория (одно слово) через пробел.\n\nВыходные данные:\nОдна строка: «Всего: » и сумма трат. Если трат нет, выведите «Трат пока нет».",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\ntotal = 0\nfor i in range(n):\n    amount, category = input().split()\n    total += int(amount)\nif n == 0:\n    print(\"Трат пока нет\")\nelse:\n    print(\"Всего:\", total)",
    "method": "Строку разрезаем на две части, сумму превращаем в число и накапливаем. Случай без трат проверяем отдельно: «Всего: 0» выглядело бы для пользователя странно.",
    "tests": [
     {
      "input": "3\n250 еда\n90 транспорт\n60 еда",
      "expected": "Всего: 400"
     },
     {
      "input": "0",
      "expected": "Трат пока нет"
     },
     {
      "input": "1\n5 чай",
      "expected": "Всего: 5"
     }
    ]
   },
   {
    "q": "Проверьте сумму, которую ввёл пользователь. Подходит целое число от 1 до 1000000.\n\nВходные данные:\nОдна строка — любой текст, возможно пустой (до 50 символов).\n\nВыходные данные:\nОдна строка: «Принято: » и число; «Это не целое число», если текст не превращается в целое число; «Сумма вне диапазона», если число меньше 1 или больше 1000000.",
    "lang": "python",
    "starter": "",
    "solution": "MAX_AMOUNT = 1000000\n\ndef check_amount(text):\n    try:\n        amount = int(text)\n    except ValueError:\n        return \"Это не целое число\"\n    if amount < 1 or amount > MAX_AMOUNT:\n        return \"Сумма вне диапазона\"\n    return \"Принято: \" + str(amount)\n\nprint(check_amount(input()))",
    "method": "Сначала выясняем, число ли это, и только потом сравниваем с границами. Точные сообщения помогают пользователю понять, что именно исправить.",
    "tests": [
     {
      "input": "250",
      "expected": "Принято: 250"
     },
     {
      "input": "12.5",
      "expected": "Это не целое число"
     },
     {
      "input": "0",
      "expected": "Сумма вне диапазона"
     }
    ]
   },
   {
    "q": "Разберите команду добавления на части.\n\nВходные данные:\nОдна строка вида «добавить сумма категория заметка». Сумма — целое число, категория — одно слово. Заметка может состоять из нескольких слов или отсутствовать.\n\nВыходные данные:\nТри строки: «Сумма: », «Категория: », «Заметка: » и соответствующие значения. Категорию выводите маленькими буквами. Если заметки нет, вместо неё выведите слово «нет».",
    "lang": "python",
    "starter": "",
    "solution": "parts = input().split()\nnote = \" \".join(parts[3:])\nif note == \"\":\n    note = \"нет\"\nprint(\"Сумма:\", parts[1])\nprint(\"Категория:\", parts[2].lower())\nprint(\"Заметка:\", note)",
    "method": "Срез parts[3:] берёт все слова заметки, сколько бы их ни было, а без заметки даёт пустой список. Маленькие буквы нужны, чтобы «Еда» и «еда» не стали разными категориями.",
    "tests": [
     {
      "input": "добавить 250 Еда обед с коллегами",
      "expected": "Сумма: 250\nКатегория: еда\nЗаметка: обед с коллегами"
     },
     {
      "input": "добавить 90 такси",
      "expected": "Сумма: 90\nКатегория: такси\nЗаметка: нет"
     },
     {
      "input": "добавить 1200 ДОМ лампа",
      "expected": "Сумма: 1200\nКатегория: дом\nЗаметка: лампа"
     }
    ]
   },
   {
    "q": "Покажите траты только одной категории, сохранив их номера из общего списка.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Далее n строк: сумма (от 1 до 100000) и категория (одно слово) через пробел. В последней строке категория, которую ищут.\n\nВыходные данные:\nДля каждой подходящей траты строка вида «2. 90»: номер в общем списке (с единицы), точка, пробел и сумма. Если таких трат нет, выведите «Ничего не найдено».",
    "lang": "python",
    "starter": "",
    "solution": "expenses = []\nfor i in range(int(input())):\n    amount, category = input().split()\n    expenses.append({\"amount\": amount, \"category\": category})\nwanted = input()\n\nfound = False\nfor i in range(len(expenses)):\n    if expenses[i][\"category\"] == wanted:\n        print(str(i + 1) + \". \" + expenses[i][\"amount\"])\n        found = True\nif not found:\n    print(\"Ничего не найдено\")",
    "method": "Искомая категория приходит последней, поэтому траты сначала нужно сохранить. Номер берём из общего списка: по нему пользователь потом сможет удалить трату. Флаг found помнит, было ли хоть одно совпадение.",
    "tests": [
     {
      "input": "3\n250 еда\n90 такси\n60 еда\nеда",
      "expected": "1. 250\n3. 60"
     },
     {
      "input": "1\n500 дом\nкино",
      "expected": "Ничего не найдено"
     },
     {
      "input": "2\n10 чай\n90 такси\nтакси",
      "expected": "2. 90"
     }
    ]
   },
   {
    "q": "Следите за лимитом. Найдите трату, после которой общая сумма впервые стала больше лимита.\n\nВходные данные:\nВ первой строке лимит (целое число от 1 до 1000000). Во второй строке суммы трат через пробел (от 1 до 100 целых чисел от 1 до 100000).\n\nВыходные данные:\nЕсли лимит превышен: «Лимит превышен на трате номер » и её номер, с единицы. Иначе: «Осталось: » и разница между лимитом и суммой всех трат.",
    "lang": "python",
    "starter": "",
    "solution": "def find_overrun(limit, amounts):\n    total = 0\n    for i in range(len(amounts)):\n        total += amounts[i]\n        if total > limit:\n            return i + 1\n    return None\n\nlimit = int(input())\namounts = [int(x) for x in input().split()]\nnumber = find_overrun(limit, amounts)\nif number is None:\n    print(\"Осталось:\", limit - sum(amounts))\nelse:\n    print(\"Лимит превышен на трате номер\", number)",
    "method": "Копим сумму и после каждой траты сравниваем с лимитом. return сразу прекращает поиск. Сумма, равная лимиту, его ещё не превышает, поэтому сравнение строгое. Если превышения не было, функция возвращает None.",
    "tests": [
     {
      "input": "500\n200 250 100 30",
      "expected": "Лимит превышен на трате номер 3"
     },
     {
      "input": "500\n200 300",
      "expected": "Осталось: 0"
     },
     {
      "input": "1000\n100 50",
      "expected": "Осталось: 850"
     }
    ]
   },
   {
    "q": "Загрузите траты из файла так, чтобы испорченные строки не ломали программу. Сначала запишите полученные строки в файл expenses.txt, затем прочитайте его. Правильная строка состоит ровно из трёх частей, разделённых точкой с запятой, а первая часть — целое число больше нуля.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Далее n строк файла, например «250;еда;обед». Заметка может быть пустой. Среди строк могут быть испорченные.\n\nВыходные данные:\nТри строки: «Загружено: » и количество правильных строк; «Испорчено: » и количество остальных; «Сумма: » и сумма правильных трат.",
    "lang": "python",
    "starter": "",
    "solution": "FILE_NAME = \"expenses.txt\"\n\ndef parse_line(line):\n    parts = line.split(\";\")\n    if len(parts) != 3:\n        return None\n    try:\n        amount = int(parts[0])\n    except ValueError:\n        return None\n    if amount <= 0:\n        return None\n    return {\"amount\": amount, \"category\": parts[1], \"note\": parts[2]}\n\nn = int(input())\nwith open(FILE_NAME, \"w\", encoding=\"utf-8\") as file:\n    for i in range(n):\n        file.write(input() + \"\\n\")\n\nexpenses = []\nbroken = 0\nwith open(FILE_NAME, encoding=\"utf-8\") as file:\n    for line in file:\n        expense = parse_line(line.strip())\n        if expense is None:\n            broken += 1\n        else:\n            expenses.append(expense)\n\ntotal = 0\nfor expense in expenses:\n    total += expense[\"amount\"]\nprint(\"Загружено:\", len(expenses))\nprint(\"Испорчено:\", broken)\nprint(\"Сумма:\", total)",
    "method": "Разбор одной строки вынесен в функцию: она возвращает словарь или None. Чтение файла при этом остаётся простым, а плохая строка не мешает остальным. Пустая заметка — это нормально: split всё равно даёт три части.",
    "tests": [
     {
      "input": "3\n250;еда;обед\nсто;кино;\n90;такси;",
      "expected": "Загружено: 2\nИспорчено: 1\nСумма: 340"
     },
     {
      "input": "2\n100;еда\n-5;чай;утро",
      "expected": "Загружено: 0\nИспорчено: 2\nСумма: 0"
     },
     {
      "input": "1\n70;дом;лампа",
      "expected": "Загружено: 1\nИспорчено: 0\nСумма: 70"
     }
    ]
   },
   {
    "q": "Составьте отчёт по категориям, начиная с самых больших расходов.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Далее n строк: сумма (от 1 до 100000) и категория (одно слово) через пробел.\n\nВыходные данные:\nДля каждой категории строка вида «еда: 300 (75%)»: название, сумма и доля от всех трат в процентах, округлённая вниз до целого. Порядок — по убыванию суммы. При равных суммах раньше идёт категория, которая раньше встретилась во вводе.",
    "lang": "python",
    "starter": "",
    "solution": "def biggest_first(totals):\n    result = []\n    while len(result) < len(totals):\n        best = \"\"\n        for name in totals:\n            if name not in result:\n                if best == \"\" or totals[name] > totals[best]:\n                    best = name\n        result.append(best)\n    return result\n\ntotals = {}\ntotal = 0\nfor i in range(int(input())):\n    amount, category = input().split()\n    if category not in totals:\n        totals[category] = 0\n    totals[category] += int(amount)\n    total += int(amount)\n\nfor name in biggest_first(totals):\n    percent = totals[name] * 100 // total\n    print(name + \": \" + str(totals[name]) + \" (\" + str(percent) + \"%)\")",
    "method": "Словарь копит суммы, а затем выбираем наибольшую из оставшихся. Словарь помнит порядок добавления, и сравнение строгое, поэтому при равенстве первой остаётся более ранняя категория.",
    "tests": [
     {
      "input": "3\n100 кино\n250 еда\n50 еда",
      "expected": "еда: 300 (75%)\nкино: 100 (25%)"
     },
     {
      "input": "3\n10 а\n10 б\n10 в",
      "expected": "а: 10 (33%)\nб: 10 (33%)\nв: 10 (33%)"
     },
     {
      "input": "1\n700 дом",
      "expected": "дом: 700 (100%)"
     }
    ]
   },
   {
    "q": "Добавьте в проект удаление с возможностью отмены.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Далее n команд: «добавить сумма» (целое число от 1 до 100000), «удалить номер» (целое число, номера с единицы) или «отменить» — вернуть последнюю удалённую трату в конец списка. Если номера нет в списке или возвращать нечего, команда ничего не делает. Отмен подряд может быть несколько.\n\nВыходные данные:\nОдна строка — оставшиеся суммы через пробел или слово «Пусто».",
    "lang": "python",
    "starter": "",
    "solution": "amounts = []\ndeleted = []\nfor i in range(int(input())):\n    parts = input().split()\n    if parts[0] == \"добавить\":\n        amounts.append(parts[1])\n    elif parts[0] == \"удалить\":\n        number = int(parts[1])\n        if number >= 1 and number <= len(amounts):\n            deleted.append(amounts.pop(number - 1))\n    elif len(deleted) > 0:\n        amounts.append(deleted.pop())\n\nif len(amounts) == 0:\n    print(\"Пусто\")\nelse:\n    print(\" \".join(amounts))",
    "method": "Удалённые траты складываем в стек: последняя удалённая вернётся первой. Проверка номера обязательна: номер 0 превратился бы в индекс -1 и молча удалил последний элемент.",
    "tests": [
     {
      "input": "5\nдобавить 100\nдобавить 200\nдобавить 300\nудалить 1\nотменить",
      "expected": "200 300 100"
     },
     {
      "input": "4\nдобавить 50\nудалить 0\nудалить 1\nудалить 1",
      "expected": "Пусто"
     },
     {
      "input": "6\nдобавить 10\nдобавить 20\nудалить 2\nудалить 1\nотменить\nотменить",
      "expected": "10 20"
     }
    ]
   },
   {
    "q": "Сделайте отчёт по месяцам и покажите, как менялись расходы.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Далее n строк: дата в виде ГГГГ-ММ-ДД и сумма (целое число от 1 до 100000) через пробел. Даты идут по порядку, от ранних к поздним.\n\nВыходные данные:\nДля каждого месяца, в котором были траты, строка вида «2025-03: 500 (+200)»: месяц, сумма и разница с предыдущим месяцем из отчёта. Для роста ставьте знак «+», для уменьшения «-», а если сумма не изменилась, пишите (0). У первого месяца скобок нет.",
    "lang": "python",
    "starter": "",
    "solution": "def format_change(change):\n    if change > 0:\n        return \"+\" + str(change)\n    return str(change)\n\nmonths = {}\nfor i in range(int(input())):\n    date, amount = input().split()\n    month = date[:7]\n    if month not in months:\n        months[month] = 0\n    months[month] += int(amount)\n\nprevious = None\nfor month in months:\n    line = month + \": \" + str(months[month])\n    if previous is not None:\n        line += \" (\" + format_change(months[month] - previous) + \")\"\n    print(line)\n    previous = months[month]",
    "method": "Первые семь символов даты — это год и месяц, они и становятся ключом словаря. Минус у отрицательных чисел str ставит сам, поэтому вручную добавляем только плюс. Значение None в previous означает «предыдущего месяца ещё не было».",
    "tests": [
     {
      "input": "4\n2025-01-30 300\n2025-02-01 200\n2025-02-14 300\n2025-03-08 100",
      "expected": "2025-01: 300\n2025-02: 500 (+200)\n2025-03: 100 (-400)"
     },
     {
      "input": "2\n2024-12-31 70\n2025-01-01 70",
      "expected": "2024-12: 70\n2025-01: 70 (0)"
     },
     {
      "input": "1\n2025-06-05 999",
      "expected": "2025-06: 999"
     }
    ]
   },
   {
    "q": "Соберите проект целиком, без сохранения в файл. Программа выполняет команды, пока не встретит «выход».\n\nВходные данные:\nОт 1 до 100 строк, последняя — «выход». Команды: «добавить сумма категория» (лишние слова после категории не учитывайте), «удалить номер», «список», «итог». В командах возможны ошибки, строка может быть и пустой.\n\nВыходные данные:\nНа каждую команду, кроме «выход», ответ:\n«добавить» — «Добавлено». Если не хватает частей или сумма не является целым числом больше нуля — «Неверная трата».\n«удалить» — «Удалено». Если номер не указан, не является числом или такой траты нет — «Нет такой траты».\n«список» — строки вида «1. 250 еда» или «Пусто».\n«итог» — «Всего: » и сумма (0, если трат нет).\nНа всё остальное — «Неизвестная команда». После «выход» выведите «До встречи!».",
    "lang": "python",
    "starter": "def execute(expenses, text):\n    # верните текст ответа на команду\n    return \"Неизвестная команда\"\n\nexpenses = []\ntext = input()\nwhile text != \"выход\":\n    print(execute(expenses, text))\n    text = input()\nprint(\"До встречи!\")",
    "solution": "def parse_positive(parts, index):\n    if len(parts) <= index:\n        return None\n    try:\n        number = int(parts[index])\n    except ValueError:\n        return None\n    if number <= 0:\n        return None\n    return number\n\ndef add(expenses, parts):\n    amount = parse_positive(parts, 1)\n    if amount is None or len(parts) < 3:\n        return \"Неверная трата\"\n    expenses.append({\"amount\": amount, \"category\": parts[2]})\n    return \"Добавлено\"\n\ndef delete(expenses, parts):\n    number = parse_positive(parts, 1)\n    if number is None or number > len(expenses):\n        return \"Нет такой траты\"\n    expenses.pop(number - 1)\n    return \"Удалено\"\n\ndef make_list(expenses):\n    if len(expenses) == 0:\n        return \"Пусто\"\n    lines = []\n    for i in range(len(expenses)):\n        item = expenses[i]\n        lines.append(str(i + 1) + \". \" + str(item[\"amount\"]) + \" \" + item[\"category\"])\n    return \"\\n\".join(lines)\n\ndef make_total(expenses):\n    total = 0\n    for expense in expenses:\n        total += expense[\"amount\"]\n    return \"Всего: \" + str(total)\n\ndef execute(expenses, text):\n    parts = text.split()\n    if len(parts) == 0:\n        return \"Неизвестная команда\"\n    if parts[0] == \"добавить\":\n        return add(expenses, parts)\n    if parts[0] == \"удалить\":\n        return delete(expenses, parts)\n    if parts[0] == \"список\":\n        return make_list(expenses)\n    if parts[0] == \"итог\":\n        return make_total(expenses)\n    return \"Неизвестная команда\"\n\nexpenses = []\ntext = input()\nwhile text != \"выход\":\n    print(execute(expenses, text))\n    text = input()\nprint(\"До встречи!\")",
    "method": "Каждая команда — отдельная функция, которая возвращает текст, а печатает только главный цикл. Проверка «целое число больше нуля» нужна и сумме, и номеру, поэтому она вынесена в одну функцию вместе с проверкой, что такая часть вообще есть.",
    "tests": [
     {
      "input": "добавить 250 еда\nдобавить 90 такси домой\nсписок\nудалить 1\nитог\nвыход",
      "expected": "Добавлено\nДобавлено\n1. 250 еда\n2. 90 такси\nУдалено\nВсего: 90\nДо встречи!"
     },
     {
      "input": "добавить сто еда\nдобавить 100\nудалить 0\nудалить\nсписок\n\nвыход",
      "expected": "Неверная трата\nНеверная трата\nНет такой траты\nНет такой траты\nПусто\nНеизвестная команда\nДо встречи!"
     },
     {
      "input": "итог\nпривет\nдобавить 5 чай\nудалить 2\nудалить 1\nсписок\nвыход",
      "expected": "Всего: 0\nНеизвестная команда\nДобавлено\nНет такой траты\nУдалено\nПусто\nДо встречи!"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "С чего правильно начать проект?",
    "o": [
     "С выбора цветов",
     "С написания главного цикла",
     "Со списка требований",
     "С сохранения в файл"
    ],
    "a": 2,
    "e": "Требования отвечают, что должна делать программа и чего в первой версии не будет."
   },
   {
    "q": "Почему траты хранятся в виде списка словарей?",
    "o": [
     "Порядок сохраняется, а у свойств есть имена",
     "Словари занимают меньше места на диске",
     "Python не умеет хранить числа в списке",
     "Так программа работает без функций"
    ],
    "a": 0,
    "e": "Список хранит много трат по порядку, словарь описывает одну трату."
   },
   {
    "q": "Почему сумму храним целым числом?",
    "o": [
     "Целые числа красивее",
     "Дробные числа хранятся неточно",
     "Дробные нельзя складывать",
     "input возвращает целые числа"
    ],
    "a": 1,
    "e": "Погрешности накапливаются, а в деньгах это недопустимо. Копейки тоже считают целыми."
   },
   {
    "q": "Почему функции проекта возвращают текст, а не печатают его?",
    "o": [
     "Печать работает только в main",
     "Так программа короче",
     "Так их легко проверять тестами",
     "Функции не умеют печатать"
    ],
    "a": 2,
    "e": "Возвращённое значение можно сравнить через assert или показать другим способом."
   },
   {
    "q": "Что возвращает parse_amount(\"сто\") в нашем проекте?",
    "o": [
     "100",
     "0",
     "None",
     "Ошибку ValueError"
    ],
    "a": 2,
    "e": "Функция сама перехватывает ValueError и возвращает None — знак, что суммы нет."
   },
   {
    "q": "Пользователь удаляет трату номер 3. Какой индекс у неё в списке?",
    "o": [
     "3",
     "4",
     "2",
     "-3"
    ],
    "a": 2,
    "e": "Люди считают с единицы, список — с нуля, поэтому вычитаем один."
   },
   {
    "q": "Почему номер 0 при удалении нужно проверять?",
    "o": [
     "Python не знает числа 0",
     "Индекс -1 удалит последнюю трату",
     "Список всегда пустой",
     "Программа зависнет"
    ],
    "a": 1,
    "e": "0 - 1 равно -1, а это правильный индекс последнего элемента. Ошибка была бы незаметной."
   },
   {
    "q": "Что будет при отчёте без трат, если этот случай не обработать?",
    "o": [
     "Отчёт за прошлый месяц",
     "Возможно деление на ноль",
     "Файл удалится",
     "Компьютер перезагрузится"
    ],
    "a": 1,
    "e": "Доля считается делением на общую сумму. Пустой случай лучше проверить заранее."
   },
   {
    "q": "Зачем заменять точку с запятой в заметке?",
    "o": [
     "Она запрещена в русском языке",
     "Она занимает много места",
     "Python не умеет её печатать",
     "Она разделяет части строки в файле"
    ],
    "a": 3,
    "e": "Лишний разделитель дал бы четыре части вместо трёх, и загрузка сломалась бы."
   },
   {
    "q": "Как лучше развивать готовую первую версию?",
    "o": [
     "Переписать её на другом языке",
     "Добавлять по одной возможности с тестом",
     "Добавить десять функций за раз",
     "Удалить проверки ради скорости"
    ],
    "a": 1,
    "e": "Маленькие шаги легко проверить, а при ошибке понятно, что её вызвало."
   }
  ]
 }
]);
