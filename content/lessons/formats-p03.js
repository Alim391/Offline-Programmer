addLessons("formats", [
 {
  "id": "fm-4-2",
  "body": "## От чтения к записи\nВ прошлом уроке вы научились разбирать XML и находить в нём элементы. Теперь пойдём в обратную сторону: создадим документ из данных программы, изменим готовый документ и сохраним его. Ещё мы разберём две темы, без которых не прочитать настоящие файлы: **пространства имён** (они есть в RSS, SVG, документах Word и Excel, картах сайта) и **XPath** — короткий язык для поиска по дереву.\n\nПревращение дерева объектов в текст XML называется **сериализацией** (XML Serialization). Обратное действие, разбор, — десериализация.\n\n## Создание документа\nДокумент собирают из элементов. `ET.Element` создаёт корень, а `ET.SubElement` — сразу создаёт потомка и прикрепляет его к родителю:\n```python\nimport xml.etree.ElementTree as ET\n\nshop = ET.Element(\"shop\", {\"city\": \"Казань\"})\nitem = ET.SubElement(shop, \"item\", {\"id\": \"1\"})\nname = ET.SubElement(item, \"name\")\nname.text = \"Чай\"\nprice = ET.SubElement(item, \"price\")\nprice.text = str(120)\n\nprint(ET.tostring(shop, encoding=\"unicode\"))\n# <shop city=\"Казань\"><item id=\"1\"><name>Чай</name><price>120</price></item></shop>\n```\nЧто важно запомнить:\n- второй аргумент — словарь атрибутов, его можно не указывать;\n- текст элемента лежит в `text`, его задают отдельной строкой;\n- и текст, и значения атрибутов должны быть **строками**, числа переводят через `str()`.\n\nЕсли забыть `str()`, ошибка появится не там, где вы её сделали, а позже, при записи:\n```python\nimport xml.etree.ElementTree as ET\n\nprice = ET.Element(\"price\")\nprice.text = 120            # здесь тихо\ntry:\n    ET.tostring(price)\nexcept TypeError as e:\n    print(e)                # cannot serialize 120 (type int)\n```\n\n### Готовый элемент и append\nЭлемент можно создать отдельно и прикрепить потом. Для этого есть `append()` (в конец) и `insert(позиция, элемент)`:\n```python\nimport xml.etree.ElementTree as ET\n\nmenu = ET.Element(\"menu\")\nmenu.append(ET.Element(\"soup\"))\nmenu.insert(0, ET.Element(\"salad\"))\nprint([child.tag for child in menu])       # ['salad', 'soup']\n```\n\n## Сериализация: строка, байты, файл\n### tostring и encoding\n`ET.tostring(элемент)` без настроек возвращает **байты** в ASCII, где русские буквы заменены кодами. Обычно нужен один из двух других вариантов:\n```python\nimport xml.etree.ElementTree as ET\n\ne = ET.Element(\"name\")\ne.text = \"Чай\"\nprint(ET.tostring(e))\n# b'<name>&#1063;&#1072;&#1081;</name>'\nprint(ET.tostring(e, encoding=\"unicode\"))\n# <name>Чай</name>\ndata = ET.tostring(e, encoding=\"utf-8\", xml_declaration=True)\nprint(data.decode(\"utf-8\"))\n# <?xml version='1.0' encoding='utf-8'?>\n# <name>Чай</name>\n```\n- `encoding=\"unicode\"` — обычная строка `str`, удобно печатать;\n- `encoding=\"utf-8\"` — байты для файла или сети. Вместе с `xml_declaration=True` в начале появится объявление.\n\nКоды вида `&#1063;` — тоже правильный XML, любая программа прочитает их как буквы. Просто человеку так неудобно.\n\n### Экранирование делается само\nЗнаки `<`, `>` и `&` в тексте и кавычки в атрибутах нужно заменять. `ElementTree` делает это за вас:\n```python\nimport xml.etree.ElementTree as ET\n\ne = ET.Element(\"q\", {\"title\": 'Кафе \"Юг\"'})\ne.text = \"если a < b & b > 0\"\nprint(ET.tostring(e, encoding=\"unicode\"))\n# <q title=\"Кафе &quot;Юг&quot;\">если a &lt; b &amp; b &gt; 0</q>\n```\nПоэтому не собирайте XML сложением строк: `\"<name>\" + name + \"</name>\"` сломается на первом же названии вроде «Рога & Копыта», а злоумышленник сможет вставить в документ свои теги.\n\n### Отступы\nПо умолчанию всё пишется в одну строку. Функция `ET.indent()` расставляет переводы строк и отступы прямо в дереве:\n```python\nimport xml.etree.ElementTree as ET\n\nroot = ET.fromstring(\"<shop><item><name>Чай</name></item><item/></shop>\")\nET.indent(root, space=\"  \")\nprint(ET.tostring(root, encoding=\"unicode\"))\n# <shop>\n#   <item>\n#     <name>Чай</name>\n#   </item>\n#   <item />\n# </shop>\n```\nПустой элемент записан как `<item />`. Если получателю нужна пара тегов, добавьте `short_empty_elements=False` — выйдет `<item></item>`. Для XML это одно и то же.\n\n### Запись в файл\nДля файла дерево оборачивают в `ET.ElementTree` и вызывают `write()`:\n```python\nimport xml.etree.ElementTree as ET\n\nroot = ET.Element(\"shop\")\nET.SubElement(root, \"item\").text = \"Чай\"\nET.ElementTree(root).write(\"shop.xml\", encoding=\"utf-8\", xml_declaration=True)\n\nagain = ET.parse(\"shop.xml\").getroot()\nprint(again.find(\"item\").text)      # Чай\n```\nПрочитать только что записанный файл — хорошая привычка: так вы проверяете, что документ получился правильным.\n\n## Изменение документа\nДерево после разбора можно менять: присвоить новый `text`, вызвать `set()` для атрибута, удалить потомка методом `remove()`.\n```python\nimport xml.etree.ElementTree as ET\n\nroot = ET.fromstring('<shop><item id=\"1\">Чай</item><item id=\"2\">Кофе</item></shop>')\nfirst = root.find(\"item\")\nfirst.text = \"Зелёный чай\"\nfirst.set(\"sale\", \"yes\")\ndel first.attrib[\"id\"]\nprint(ET.tostring(root, encoding=\"unicode\"))\n# <shop><item sale=\"yes\">Зелёный чай</item><item id=\"2\">Кофе</item></shop>\n```\n\n### Ловушка: удаление во время обхода\nМетод `remove()` вызывают у **родителя**. И нельзя удалять потомков, пока по ним же идёт цикл: часть элементов будет пропущена. Перебирайте копию — `list(root)` или результат `findall()`:\n```python\nimport xml.etree.ElementTree as ET\n\ntext = \"<r><x/><x/><x/></r>\"\nroot = ET.fromstring(text)\nfor child in root:              # ошибка: обходим и удаляем одновременно\n    root.remove(child)\nprint(len(root))                # 1\n\nroot = ET.fromstring(text)\nfor child in list(root):        # правильно: обходим копию\n    root.remove(child)\nprint(len(root))                # 0\n```\nЭлемент не знает своего родителя. Если нужно удалить элемент из глубины, обойдите всех возможных родителей: `for parent in root.iter()`, а внутри — `for child in list(parent)`.\n\n## Пространства имён\n### Зачем они нужны\nПредставьте документ, где смешаны данные двух программ: у книги есть `title` (название), а у автора — тоже `title` (обращение, «доктор»). Чтобы имена не путались, каждому набору тегов дают уникальное имя — **пространство имён** (namespace). Обычно оно выглядит как адрес сайта, но это просто строка: по этому адресу никто не ходит.\n```text\n<book xmlns=\"http://example.com/book\" xmlns:p=\"http://example.com/person\">\n  <title>Анна Каренина</title>\n  <p:title>граф</p:title>\n</book>\n```\n- `xmlns=\"…\"` — пространство **по умолчанию**: в него попадает сам элемент и все потомки без префикса;\n- `xmlns:p=\"…\"` — пространство с **префиксом** `p`: в него попадают только теги `p:…`;\n- на атрибуты без префикса пространство по умолчанию не действует.\n\n### Как это видит ElementTree\nРазборщик подставляет полный адрес в фигурных скобках. Поэтому простой поиск по имени ничего не находит — это самая частая жалоба новичков на XML:\n```python\nimport xml.etree.ElementTree as ET\n\ntext = \"\"\"<book xmlns=\"http://example.com/book\" xmlns:p=\"http://example.com/person\">\n<title>Анна Каренина</title><p:title>граф</p:title></book>\"\"\"\nroot = ET.fromstring(text)\nprint(root.tag)                 # {http://example.com/book}book\nprint(root.find(\"title\"))       # None\n\nns = {\"b\": \"http://example.com/book\", \"who\": \"http://example.com/person\"}\nprint(root.find(\"b:title\", ns).text)       # Анна Каренина\nprint(root.find(\"who:title\", ns).text)     # граф\nprint(root.find(\"{*}title\").text)          # Анна Каренина\n```\nВторым аргументом `find`, `findall` и `findtext` принимают словарь «префикс — адрес». Префиксы в словаре **ваши собственные**: в файле был `p`, у нас `who`, и всё работает, ведь сравниваются адреса. Запись `{*}title` означает «тег `title` из любого пространства».\n\n### Запись с пространством имён\nПри создании указывают полное имя, а красивый префикс регистрируют заранее. Без регистрации получатся префиксы `ns0`, `ns1`:\n```python\nimport xml.etree.ElementTree as ET\n\nSVG = \"http://www.w3.org/2000/svg\"\nET.register_namespace(\"\", SVG)          # пустой префикс: пространство по умолчанию\nsvg = ET.Element(f\"{{{SVG}}}svg\", {\"width\": \"20\"})\nET.SubElement(svg, f\"{{{SVG}}}circle\", {\"r\": \"5\"})\nprint(ET.tostring(svg, encoding=\"unicode\"))\n# <svg xmlns=\"http://www.w3.org/2000/svg\" width=\"20\"><circle r=\"5\" /></svg>\n```\nВ f-строке `{{` даёт одну скобку, поэтому рядом стоят три. Можно написать проще: `\"{\" + SVG + \"}svg\"`.\n\n> Регистрация действует на всю программу, поэтому её пишут один раз, в начале файла.\n\n## XPath: поиск по дереву\n**XPath** — язык путей, похожих на пути к файлам. `ElementTree` понимает его основную часть:\n- `item/name` — `name` внутри `item`;\n- `.//name` — `name` на любой глубине;\n- `*` — любой элемент;\n- `item[@id]` — есть атрибут `id`;\n- `item[@id='2']` — атрибут равен значению;\n- `item[name='Чай']` — у элемента есть потомок `name` с таким текстом;\n- `item[2]` — второй по счёту (счёт с **единицы**), `item[last()]` — последний;\n- `..` — родитель.\n\n```python\nimport xml.etree.ElementTree as ET\n\nroot = ET.fromstring(\"\"\"<shop>\n<item id=\"1\" kind=\"tea\"><name>Чай</name><price>120</price></item>\n<item id=\"2\" kind=\"coffee\"><name>Кофе</name><price>300</price></item>\n<box><item id=\"3\" kind=\"tea\"><name>Мате</name><price>250</price></item></box>\n</shop>\"\"\")\nprint([e.text for e in root.findall(\"item/name\")])                  # ['Чай', 'Кофе']\nprint([e.text for e in root.findall(\".//item[@kind='tea']/name\")])  # ['Чай', 'Мате']\nprint(root.find(\"item[2]/name\").text)                               # Кофе\nprint(root.find(\"item[last()]\").get(\"id\"))                          # 2\nprint(root.findtext(\".//item[name='Мате']/price\"))                  # 250\nprint([e.tag for e in root.findall(\".//item[@id='3']/..\")])         # ['box']\n```\nНесколько условий пишут подряд: `item[@kind='tea'][price='120']`.\n\nЧего в `ElementTree` **нет**: сравнений «больше — меньше» (`price > 100`), функций `contains()` и `count()`, выбора значения атрибута через `/@id`. Берите элементы и проверяйте условие в Python: `[e for e in root.iter(\"item\") if int(e.findtext(\"price\")) > 200]`. Полный XPath 1.0 есть в сторонней библиотеке `lxml`, в методе `xpath()`.\n\n## XSLT: превращение одного документа в другой\n**XSLT** — язык преобразований: вы описываете правила «встретил такой элемент — выведи вот это», а программа-процессор применяет их к документу. Сами правила тоже записаны в XML. Так из данных получают HTML-страницу или XML другого вида.\n\nОсновные команды:\n- `<xsl:template match=\"…\">` — правило для элементов, подходящих под путь XPath;\n- `<xsl:value-of select=\"…\"/>` — вставить текст;\n- `<xsl:for-each select=\"…\">` — повторить для каждого;\n- `<xsl:apply-templates/>` — применить правила к потомкам.\n\nВ стандартной библиотеке Python процессора XSLT нет, его берут из `lxml` (`pip install lxml`):\n```python\nfrom lxml import etree\n\ndata = etree.XML(\"<shop><item>Чай</item><item>Кофе</item></shop>\")\nrules = etree.XML(\"\"\"<xsl:stylesheet version=\"1.0\"\n    xmlns:xsl=\"http://www.w3.org/1999/XSL/Transform\">\n<xsl:output omit-xml-declaration=\"yes\"/>\n<xsl:template match=\"shop\">\n<ul><xsl:apply-templates select=\"item\"/></ul>\n</xsl:template>\n<xsl:template match=\"item\">\n<li><xsl:value-of select=\".\"/></li>\n</xsl:template>\n</xsl:stylesheet>\"\"\")\ntransform = etree.XSLT(rules)\nprint(str(transform(data)).strip())     # <ul><li>Чай</li><li>Кофе</li></ul>\n```\nТочка в `select=\".\"` — «текущий элемент». В новых проектах такое преобразование чаще пишут обычным кодом: прочитали дерево, построили другое. Но XSLT живёт в банках, издательствах и государственных системах, поэтому уметь читать его полезно. Чужие файлы XSLT запускать опасно: это программа, и она может обращаться к файлам.\n\n## Итоги\n- `Element` и `SubElement` создают дерево, `tostring` и `write` превращают его в текст.\n- `encoding=\"unicode\"` даёт строку, `encoding=\"utf-8\"` — байты; `ET.indent()` добавляет отступы.\n- Экранирование делает библиотека, склеивать XML из строк нельзя.\n- При удалении обходите копию списка потомков.\n- Имя тега с пространством — это `{адрес}имя`; для поиска передают словарь префиксов.\n- XPath коротко описывает путь: `.//item[@id='2']/name`.\n- XSLT — правила преобразования документа, в Python для них нужен `lxml`.",
  "tasks": [
   {
    "q": "Создайте XML-документ из одного элемента: заметка с автором.\n\nВходные данные:\nДве строки: имя автора и текст заметки (каждая от 1 до 100 символов, могут встречаться знаки <, > и &).\n\nВыходные данные:\nОдна строка — элемент note с атрибутом author и текстом заметки внутри. Специальные знаки должны быть экранированы (так делает ET.tostring).",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\nauthor = input()\ntext = input()\nnote = ET.Element(\"note\", {\"author\": author})\nnote.text = text\nprint(ET.tostring(note, encoding=\"unicode\"))",
    "method": "Создаём элемент с атрибутом, отдельно задаём text и превращаем в строку. encoding=\"unicode\" нужен, чтобы получить обычную строку, а не байты. Экранировать вручную не надо: библиотека сама заменит & на &amp; и < на &lt;.",
    "tests": [
     {
      "input": "Анна\nКупить молоко",
      "expected": "<note author=\"Анна\">Купить молоко</note>"
     },
     {
      "input": "Рога & Копыта\n2 < 3",
      "expected": "<note author=\"Рога &amp; Копыта\">2 &lt; 3</note>"
     },
     {
      "input": "Bob\na > b",
      "expected": "<note author=\"Bob\">a &gt; b</note>"
     }
    ]
   },
   {
    "q": "Постройте каталог товаров с красивыми отступами.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). В следующих n строках — название и цена через точку с запятой, например «Чай;120».\n\nВыходные данные:\nXML-документ с отступом в два пробела: корень shop, в нём для каждого товара элемент item с атрибутом price и названием в качестве текста. Порядок товаров как во входных данных.",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\nshop = ET.Element(\"shop\")\nfor _ in range(int(input())):\n    name, price = input().split(\";\")\n    item = ET.SubElement(shop, \"item\", {\"price\": price})\n    item.text = name\nET.indent(shop, space=\"  \")\nprint(ET.tostring(shop, encoding=\"unicode\"))",
    "method": "SubElement создаёт потомка и сразу прикрепляет его к корню. Цена после split уже строка, поэтому str() не нужен. ET.indent() вызывают один раз, когда дерево готово, прямо перед записью.",
    "tests": [
     {
      "input": "2\nЧай;120\nКофе;300",
      "expected": "<shop>\n  <item price=\"120\">Чай</item>\n  <item price=\"300\">Кофе</item>\n</shop>"
     },
     {
      "input": "1\nСоль & перец;45",
      "expected": "<shop>\n  <item price=\"45\">Соль &amp; перец</item>\n</shop>"
     },
     {
      "input": "3\nA;1\nB;2\nC;3",
      "expected": "<shop>\n  <item price=\"1\">A</item>\n  <item price=\"2\">B</item>\n  <item price=\"3\">C</item>\n</shop>"
     }
    ]
   },
   {
    "q": "Повысьте цены в готовом документе. Новая цена равна старой плюс p процентов, дробная часть отбрасывается.\n\nВходные данные:\nПервая строка — целое число p (от 0 до 100). Вторая строка — XML-документ в одну строку; элементы с тегом price на любой глубине содержат целые числа от 0 до 100000.\n\nВыходные данные:\nОдна строка — документ с новыми ценами. Остальное не меняется.",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\np = int(input())\nroot = ET.fromstring(input())\nfor price in root.iter(\"price\"):\n    price.text = str(int(price.text) * (100 + p) // 100)\nprint(ET.tostring(root, encoding=\"unicode\"))",
    "method": "iter(\"price\") находит элементы на любой глубине. Текст переводим в число, считаем в целых числах и обязательно возвращаем строку: число в text вызовет ошибку при записи. Операция // отбрасывает дробную часть.",
    "tests": [
     {
      "input": "10\n<shop><item><name>Чай</name><price>120</price></item></shop>",
      "expected": "<shop><item><name>Чай</name><price>132</price></item></shop>"
     },
     {
      "input": "5\n<shop><price>99</price><box><price>10</price></box></shop>",
      "expected": "<shop><price>103</price><box><price>10</price></box></shop>"
     },
     {
      "input": "0\n<shop><price>7</price></shop>",
      "expected": "<shop><price>7</price></shop>"
     }
    ]
   },
   {
    "q": "Удалите из каталога товары, которых нет на складе.\n\nВходные данные:\nОдна строка — XML-документ: корень shop, внутри только элементы item с атрибутом stock (целое число от 0 до 1000) и текстом-названием.\n\nВыходные данные:\nПервая строка — сколько товаров удалено. Вторая строка — документ без товаров, у которых stock равен 0.",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\nroot = ET.fromstring(input())\nempty = root.findall(\"item[@stock='0']\")\nfor item in empty:\n    root.remove(item)\nprint(len(empty))\nprint(ET.tostring(root, encoding=\"unicode\"))",
    "method": "findall возвращает отдельный список, поэтому удалять из root во время обхода безопасно. Если перебирать сам root, соседние товары с нулём будут пропущены: первый тест проверяет именно это. Удаляет всегда родитель: root.remove(item).",
    "tests": [
     {
      "input": "<shop><item stock=\"0\">Чай</item><item stock=\"0\">Кофе</item><item stock=\"5\">Мёд</item></shop>",
      "expected": "2\n<shop><item stock=\"5\">Мёд</item></shop>"
     },
     {
      "input": "<shop><item stock=\"10\">Чай</item></shop>",
      "expected": "0\n<shop><item stock=\"10\">Чай</item></shop>"
     },
     {
      "input": "<shop><item stock=\"0\">Чай</item></shop>",
      "expected": "1\n<shop />"
     }
    ]
   },
   {
    "q": "В документе смешаны элементы разных программ. Найдите все элементы title, которые принадлежат нужному пространству имён.\n\nВходные данные:\nПервая строка — адрес пространства имён. Вторая строка — XML-документ в одну строку. У каждого title есть текст.\n\nВыходные данные:\nТексты подходящих элементов title с любой глубины, каждый на своей строке, в порядке документа. Если таких нет, выведите «Не найдено».",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\nuri = input()\nroot = ET.fromstring(input())\nfound = root.findall(\".//n:title\", {\"n\": uri})\nif not found:\n    print(\"Не найдено\")\nfor title in found:\n    print(title.text)",
    "method": "Префикс n придуман нами: в словаре он связан с адресом, а сравниваются только адреса. Какие префиксы были в самом документе, неважно. Можно искать и по полному имени: root.iter(\"{\" + uri + \"}title\").",
    "tests": [
     {
      "input": "http://ex.com/book\n<b xmlns=\"http://ex.com/book\" xmlns:p=\"http://ex.com/man\"><title>Мастер</title><p:title>доктор</p:title></b>",
      "expected": "Мастер"
     },
     {
      "input": "http://ex.com/man\n<b xmlns=\"http://ex.com/book\" xmlns:p=\"http://ex.com/man\"><title>Мастер</title><p:title>доктор</p:title><x><p:title>граф</p:title></x></b>",
      "expected": "доктор\nграф"
     },
     {
      "input": "http://ex.com/book\n<b><title>Без пространства</title></b>",
      "expected": "Не найдено"
     }
    ]
   },
   {
    "q": "Найдите в библиотеке книги на нужном языке с помощью XPath.\n\nВходные данные:\nПервая строка — код языка из латинских букв (например, ru). Вторая строка — XML-документ в одну строку: внутри library на разной глубине лежат элементы book с атрибутом lang и потомками title и year (год — целое число).\n\nВыходные данные:\nДля каждой подходящей книги строка «название (год)» в порядке документа. Последняя строка — «Всего: k», где k — количество найденных книг.",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\nlang = input()\nroot = ET.fromstring(input())\nbooks = root.findall(f\".//book[@lang='{lang}']\")\nfor book in books:\n    print(f\"{book.findtext('title')} ({book.findtext('year')})\")\nprint(f\"Всего: {len(books)}\")",
    "method": "Путь .//book[@lang='ru'] означает: элемент book на любой глубине, у которого атрибут lang равен ru. Значение внутри условия стоит в кавычках. Подставлять в путь можно только проверенные данные: кавычка внутри значения сломала бы выражение.",
    "tests": [
     {
      "input": "ru\n<library><book lang=\"ru\"><title>Идиот</title><year>1869</year></book><shelf><book lang=\"ru\"><title>Мы</title><year>1924</year></book><book lang=\"en\"><title>Dune</title><year>1965</year></book></shelf></library>",
      "expected": "Идиот (1869)\nМы (1924)\nВсего: 2"
     },
     {
      "input": "en\n<library><book lang=\"en\"><title>Dune</title><year>1965</year></book><book lang=\"de\"><title>Faust</title><year>1808</year></book></library>",
      "expected": "Dune (1965)\nВсего: 1"
     },
     {
      "input": "fr\n<library><book lang=\"de\"><title>Faust</title><year>1808</year></book></library>",
      "expected": "Всего: 0"
     }
    ]
   },
   {
    "q": "Создайте карту сайта для поисковых систем. Это XML с пространством имён http://www.sitemaps.org/schemas/sitemap/0.9 по умолчанию.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). В следующих n строках — адреса страниц (могут содержать знак &).\n\nВыходные данные:\nПервая строка — объявление <?xml version='1.0' encoding='utf-8'?>. Дальше документ с отступом в два пробела: корень urlset, в нём для каждого адреса элемент url, а внутри него loc с адресом. Теги выводятся без префиксов.",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\nNS = \"http://www.sitemaps.org/schemas/sitemap/0.9\"\nET.register_namespace(\"\", NS)\nroot = ET.Element(\"{\" + NS + \"}urlset\")\nfor _ in range(int(input())):\n    url = ET.SubElement(root, \"{\" + NS + \"}url\")\n    ET.SubElement(url, \"{\" + NS + \"}loc\").text = input()\nET.indent(root, space=\"  \")\ndata = ET.tostring(root, encoding=\"utf-8\", xml_declaration=True)\nprint(data.decode(\"utf-8\"))",
    "method": "Имя каждого элемента пишем полностью: адрес в фигурных скобках и тег. register_namespace с пустым префиксом просит записать это пространство как xmlns без префикса, иначе появятся ns0. С encoding=\"utf-8\" получаются байты, для печати их декодируем.",
    "tests": [
     {
      "input": "1\nhttps://example.com/",
      "expected": "<?xml version='1.0' encoding='utf-8'?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url>\n    <loc>https://example.com/</loc>\n  </url>\n</urlset>"
     },
     {
      "input": "2\nhttps://example.com/a\nhttps://example.com/?x=1&y=2",
      "expected": "<?xml version='1.0' encoding='utf-8'?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url>\n    <loc>https://example.com/a</loc>\n  </url>\n  <url>\n    <loc>https://example.com/?x=1&amp;y=2</loc>\n  </url>\n</urlset>"
     },
     {
      "input": "1\nhttps://example.com/чай",
      "expected": "<?xml version='1.0' encoding='utf-8'?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url>\n    <loc>https://example.com/чай</loc>\n  </url>\n</urlset>"
     }
    ]
   },
   {
    "q": "Напишите правило XSLT: каждый элемент book превращается в пункт списка li, внутри которого стоит текст его потомка title.\n\nЧто нужно написать:\nОдин шаблон xsl:template для элемента book. Внутри него — тег li, а в теге — команда xsl:value-of, которая берёт title. Остальную часть файла (xsl:stylesheet) писать не нужно.",
    "lang": "text",
    "starter": "",
    "solution": "<xsl:template match=\"book\">\n  <li><xsl:value-of select=\"title\"/></li>\n</xsl:template>",
    "method": "В match пишут, для какого элемента правило, а в select — путь XPath относительно этого элемента. Теги без префикса xsl попадают в результат как есть. Команда value-of закрыта сразу косой чертой, а шаблон — парным тегом.",
    "tests": [
     {
      "check": "/<xsl:template\\s+match\\s*=\\s*([\"'])(\\/\\/|\\.\\/\\/)?book\\1\\s*>/.test(code)",
      "label": "Есть шаблон для элемента book"
     },
     {
      "check": "/<li>\\s*<xsl:value-of\\s+select\\s*=\\s*([\"'])(\\.\\/|child::)?title(\\/text\\(\\))?\\1\\s*(\\/>|>\\s*<\\/xsl:value-of>)\\s*<\\/li>/.test(code)",
      "label": "Внутри li стоит value-of с выбором title"
     },
     {
      "check": "/<xsl:template[^>]*>[\\s\\S]*<\\/li>[\\s\\S]*<\\/xsl:template>\\s*$/.test(code)",
      "label": "Шаблон закрыт после li"
     }
    ]
   },
   {
    "q": "Для каждого листа дерева (элемента без потомков) выведите путь к нему в стиле XPath и его текст.\n\nВходные данные:\nОдна строка — XML-документ без пространств имён. У каждого листа есть текст.\n\nВыходные данные:\nДля каждого листа в порядке документа строка «путь = текст». Путь начинается с косой черты и имени корня. К каждому тегу, кроме корня, добавлен номер в квадратных скобках: каким по счёту он стоит среди соседей с таким же именем, начиная с 1. Пример: /shop/item[2]/name[1] = Чай",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\ndef walk(element, path):\n    if len(element) == 0:\n        print(f\"{path} = {element.text}\")\n        return\n    counts = {}\n    for child in element:\n        counts[child.tag] = counts.get(child.tag, 0) + 1\n        walk(child, f\"{path}/{child.tag}[{counts[child.tag]}]\")\n\nroot = ET.fromstring(input())\nwalk(root, \"/\" + root.tag)",
    "method": "Рекурсия передаёт вниз уже готовую часть пути. Счётчик имён свой у каждого родителя, поэтому словарь создаётся внутри функции. Нумерация в XPath идёт с единицы и отдельно для каждого имени тега.",
    "tests": [
     {
      "input": "<shop><item><name>Чай</name><price>120</price></item><item><name>Кофе</name></item></shop>",
      "expected": "/shop/item[1]/name[1] = Чай\n/shop/item[1]/price[1] = 120\n/shop/item[2]/name[1] = Кофе"
     },
     {
      "input": "<note>Привет</note>",
      "expected": "/note = Привет"
     },
     {
      "input": "<a><b>1</b><c>2</c><b>3</b></a>",
      "expected": "/a/b[1] = 1\n/a/c[1] = 2\n/a/b[2] = 3"
     }
    ]
   },
   {
    "q": "Обновите каталог по файлу изменений. Если товар с таким id уже есть, у него меняется цена. Если нет — товар добавляется в конец. Товар с ценой 0 в файле изменений удаляется из каталога (если его и не было, ничего не происходит).\n\nВходные данные:\nДве строки, в каждой XML-документ. Первая — каталог, вторая — изменения. Оба устроены одинаково: корень, внутри элементы item с атрибутами id и price (целые числа). Внутри одного документа id не повторяются.\n\nВыходные данные:\nОдна строка — обновлённый каталог.",
    "lang": "python",
    "starter": "",
    "solution": "import xml.etree.ElementTree as ET\n\ncatalog = ET.fromstring(input())\nchanges = ET.fromstring(input())\nknown = {item.get(\"id\"): item for item in catalog.findall(\"item\")}\nfor change in changes.findall(\"item\"):\n    old = known.get(change.get(\"id\"))\n    if change.get(\"price\") == \"0\":\n        if old is not None:\n            catalog.remove(old)\n    elif old is not None:\n        old.set(\"price\", change.get(\"price\"))\n    else:\n        catalog.append(change)\nprint(ET.tostring(catalog, encoding=\"unicode\"))",
    "method": "Словарь «id — элемент» заменяет поиск по дереву для каждого изменения. Наличие проверяем через is not None: элемент без потомков в условии if old считался бы ложным. Элемент из второго документа можно прямо прикрепить к первому через append.",
    "tests": [
     {
      "input": "<shop><item id=\"1\" price=\"10\" /><item id=\"2\" price=\"20\" /></shop>\n<diff><item id=\"2\" price=\"25\" /><item id=\"3\" price=\"30\" /></diff>",
      "expected": "<shop><item id=\"1\" price=\"10\" /><item id=\"2\" price=\"25\" /><item id=\"3\" price=\"30\" /></shop>"
     },
     {
      "input": "<shop><item id=\"1\" price=\"10\" /><item id=\"2\" price=\"20\" /></shop>\n<diff><item id=\"1\" price=\"0\" /><item id=\"9\" price=\"0\" /></diff>",
      "expected": "<shop><item id=\"2\" price=\"20\" /></shop>"
     },
     {
      "input": "<shop />\n<diff><item id=\"5\" price=\"50\" /></diff>",
      "expected": "<shop><item id=\"5\" price=\"50\" /></shop>"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает ET.SubElement(shop, \"item\")?",
    "o": [
     "Ищет item внутри shop",
     "Создаёт item отдельно от дерева",
     "Создаёт item и прикрепляет его к shop",
     "Удаляет item из shop"
    ],
    "a": 2,
    "e": "SubElement соединяет два действия: создание элемента и добавление его к родителю."
   },
   {
    "q": "Что вернёт ET.tostring(root, encoding=\"unicode\")?",
    "o": [
     "Обычную строку str",
     "Байты в кодировке UTF-8",
     "Байты в кодировке ASCII",
     "Объект ElementTree"
    ],
    "a": 0,
    "e": "Значение unicode — особый случай: результат будет строкой, а не байтами."
   },
   {
    "q": "Что случится, если записать price.text = 120 и вызвать tostring?",
    "o": [
     "Число превратится в строку само",
     "Ошибка TypeError возникнет при записи",
     "Элемент останется пустым",
     "Ошибка возникнет в строке с присваиванием"
    ],
    "a": 1,
    "e": "Присваивание проходит тихо, а сериализация требует строку. Нужен str(120)."
   },
   {
    "q": "Почему опасно удалять потомков прямо в цикле for child in root?",
    "o": [
     "Python запрещает метод remove()",
     "Удалится сам корень документа",
     "Часть элементов будет пропущена",
     "Файл на диске будет испорчен"
    ],
    "a": 2,
    "e": "Список сдвигается во время обхода. Перебирайте копию: list(root) или findall()."
   },
   {
    "q": "В документе есть xmlns=\"http://ex.com/a\". Почему root.find(\"title\") вернул None?",
    "o": [
     "Файл записан с ошибкой",
     "Нужно искать методом iter",
     "Полное имя тега — {http://ex.com/a}title",
     "Сначала нужно открыть этот адрес в сети"
    ],
    "a": 2,
    "e": "Пространство имён входит в имя тега, поэтому нужен словарь префиксов или {*}title."
   },
   {
    "q": "В файле префикс dc, а в вашем словаре тот же адрес записан как x. Найдёт ли поиск x:title?",
    "o": [
     "Нет, префиксы должны совпадать",
     "Да, но только в корневом элементе",
     "Да, сравниваются адреса, а не префиксы",
     "Нет, будет ошибка разбора"
    ],
    "a": 2,
    "e": "Префикс — лишь короткое местное имя для адреса."
   },
   {
    "q": "Что найдёт путь .//item[@id='3']?",
    "o": [
     "Третий элемент item по счёту",
     "Элемент item на любой глубине с атрибутом id, равным 3",
     "Элемент item с тремя потомками",
     "Первые три элемента item"
    ],
    "a": 1,
    "e": "Знак @ обозначает атрибут, а .// — поиск на любой глубине."
   },
   {
    "q": "Какой элемент выберет путь item[1]?",
    "o": [
     "Второй item: счёт идёт с нуля",
     "Первый item: счёт идёт с единицы",
     "Элемент item с текстом 1",
     "Элемент item с атрибутом 1"
    ],
    "a": 1,
    "e": "В XPath нумерация начинается с 1, в отличие от списков Python."
   },
   {
    "q": "Чего не умеет XPath в ElementTree?",
    "o": [
     "Искать по атрибуту",
     "Искать на любой глубине",
     "Брать последний элемент",
     "Сравнивать числа: price > 100"
    ],
    "a": 3,
    "e": "Сравнения «больше — меньше» и функции вроде contains есть только в полном XPath, например в lxml."
   },
   {
    "q": "Для чего нужен XSLT?",
    "o": [
     "Для сжатия больших документов",
     "Для преобразования XML в другой документ по правилам",
     "Для проверки типов данных в документе",
     "Для шифрования элементов"
    ],
    "a": 1,
    "e": "Шаблоны XSLT описывают, во что превратить каждый элемент: в HTML, текст или другой XML."
   }
  ]
 },
 {
  "id": "fm-4-3",
  "body": "## Три способа читать XML\n`ElementTree` подходит для большинства задач, но не для всех. Иногда нужно сохранить комментарии и точный вид документа. Иногда файл занимает несколько гигабайт и не помещается в память. А иногда файл прислал незнакомец, и он может быть опасен. В этом уроке разберём инструменты для каждого случая.\n\nПодходов к чтению два:\n- **дерево**: весь документ загружается в память, по нему можно ходить в любую сторону. Так работают `ElementTree` и `xml.dom`;\n- **поток событий**: разборщик идёт по файлу от начала к концу и сообщает «начался тег», «встретился текст», «тег закончился». Память почти не расходуется, но вернуться назад нельзя. Так работает `xml.sax`.\n\nФункция `iterparse` из `ElementTree` стоит посередине: она выдаёт события, но при этом строит элементы.\n\n## xml.dom: документ как дерево узлов\n**DOM** (Document Object Model) — стандартная модель документа, одинаковая в разных языках. Если вы видели в браузере `document.getElementsByTagName`, здесь те же имена. В Python есть лёгкая реализация — `xml.dom.minidom`:\n```python\nfrom xml.dom import minidom\n\ndoc = minidom.parseString('<shop><item id=\"1\">Чай</item><item id=\"2\">Кофе</item></shop>')\nroot = doc.documentElement\nprint(root.tagName)                          # shop\nfor item in doc.getElementsByTagName(\"item\"):\n    print(item.getAttribute(\"id\"), item.firstChild.data)\n# 1 Чай\n# 2 Кофе\n```\nФайл читают функцией `minidom.parse(\"shop.xml\")`.\n\n### Всё — узел\nГлавное отличие от `ElementTree`: в DOM отдельным **узлом** становится не только элемент, но и текст, и комментарий, и даже перевод строки между тегами. Текст элемента — это его дочерний узел, поэтому мы писали `item.firstChild.data`.\n```python\nfrom xml.dom import minidom\n\ndoc = minidom.parseString(\"<a><!--цены--><b>1</b>\\n</a>\")\nfor node in doc.documentElement.childNodes:\n    print(node.nodeName, node.nodeType)\n# #comment 8\n# b 1\n# #text 3\n```\nТип узла — число. Чтобы не помнить их, сравнивайте с именами `node.ELEMENT_NODE` (1), `node.TEXT_NODE` (3), `node.COMMENT_NODE` (8). У пустого элемента `firstChild` равен `None`, и обращение к `.data` упадёт — проверяйте.\n\n> Метод getElementsByTagName ищет на любой глубине, а не только среди прямых потомков.\n\n### Изменение и запись\nУзлы создаёт документ, а прикрепляет родитель:\n```python\nfrom xml.dom import minidom\n\ndoc = minidom.parseString('<shop><!--не удалять--><item id=\"1\"/></shop>')\nitem = doc.createElement(\"item\")\nitem.setAttribute(\"id\", \"2\")\nitem.appendChild(doc.createTextNode(\"Чай & мёд\"))\ndoc.documentElement.appendChild(item)\nprint(doc.documentElement.toxml())\n# <shop><!--не удалять--><item id=\"1\"/><item id=\"2\">Чай &amp; мёд</item></shop>\n```\n- `toxml()` возвращает текст, `toprettyxml(indent=\"  \")` — текст с отступами;\n- у документа (`doc.toxml()`) в начале добавится объявление `<?xml version=\"1.0\" ?>`;\n- удаляют узел так: `node.parentNode.removeChild(node)`. Здесь элемент **знает** родителя.\n\nКомментарий сохранился. `ElementTree` при обычном чтении комментарии выбрасывает, поэтому для правки чужих файлов настроек DOM удобнее. Цена — громоздкий код и большой расход памяти.\n\n## xml.sax: события вместо дерева\n**SAX** (Simple API for XML) ничего не хранит. Вы пишете класс-обработчик, а разборщик вызывает его методы по мере чтения:\n- `startElement(name, attrs)` — открылся тег, атрибуты лежат в `attrs`;\n- `characters(text)` — пришёл кусок текста;\n- `endElement(name)` — тег закрылся;\n- `startDocument()` и `endDocument()` — начало и конец.\n\n```python\nimport xml.sax\n\nclass Counter(xml.sax.ContentHandler):\n    def __init__(self):\n        super().__init__()\n        self.items = 0\n\n    def startElement(self, name, attrs):\n        if name == \"item\":\n            self.items += 1\n            print(\"товар\", attrs[\"id\"])\n\nhandler = Counter()\nxml.sax.parseString('<shop><item id=\"7\"/><item id=\"8\"/></shop>', handler)\nprint(handler.items)\n# товар 7\n# товар 8\n# 2\n```\nДля файла вызывают `xml.sax.parse(\"shop.xml\", handler)`. Необязательный атрибут берут через `attrs.get(\"sale\")`.\n\n### Ловушка: текст приходит кусками\nРазборщик вправе отдать один текст за несколько вызовов `characters`. Это случается у знаков `&amp;`, переводов строк и на границе прочитанных блоков файла:\n```python\nimport xml.sax\n\nclass Show(xml.sax.ContentHandler):\n    def characters(self, text):\n        print(repr(text))\n\nxml.sax.parseString(\"<name>Чай &amp; мёд</name>\", Show())\n# 'Чай '\n# '&'\n# ' мёд'\n```\nПоэтому правильный приём такой: при открытии тега завести пустой список, в `characters` добавлять в него куски, а при закрытии — соединить:\n```python\nimport xml.sax\n\nclass Names(xml.sax.ContentHandler):\n    def __init__(self):\n        super().__init__()\n        self.names = []\n        self.parts = None            # None: мы не внутри name\n\n    def startElement(self, name, attrs):\n        if name == \"name\":\n            self.parts = []\n\n    def characters(self, text):\n        if self.parts is not None:\n            self.parts.append(text)\n\n    def endElement(self, name):\n        if name == \"name\":\n            self.names.append(\"\".join(self.parts))\n            self.parts = None\n\nhandler = Names()\nxml.sax.parseString(\"<s><name>Чай &amp; мёд</name><id>1</id><name>Кофе</name></s>\", handler)\nprint(handler.names)                 # ['Чай & мёд', 'Кофе']\n```\nОбработчик сам помнит, где он находится: дерева нет, спросить не у кого. Это и есть главная трудность SAX.\n\n## iterparse: события и элементы вместе\n`ET.iterparse()` читает файл постепенно и выдаёт пары «событие, элемент». По умолчанию событие одно — `end`: элемент закрылся, значит, его атрибуты, текст и все потомки уже прочитаны.\n```python\nimport io\nimport xml.etree.ElementTree as ET\n\ndata = \"<shop><item><name>Чай</name><price>120</price></item></shop>\"\nfor event, element in ET.iterparse(io.BytesIO(data.encode(\"utf-8\"))):\n    print(event, element.tag)\n# end name\n# end price\n# end item\n# end shop\n```\nПервым аргументом идёт имя файла или файловый объект. Здесь `io.BytesIO` изображает файл в памяти — так удобно пробовать примеры и решать задачи.\n\nОбратите внимание на порядок: сначала закрываются потомки, потом родитель. Событие `start` включают отдельно: `events=(\"start\", \"end\")`. В момент `start` доступны только имя и атрибуты: текст и потомки могут быть ещё не прочитаны.\n\n## Большие XML\n### Зачем экономить память\nДерево в памяти обычно занимает в несколько раз больше места, чем файл на диске: на каждый элемент создаются объекты. Файл в 2 ГБ может потребовать 10 ГБ и больше. При этом сами записи обычно маленькие и независимые: прочитали товар, посчитали, забыли.\n\n### clear() после обработки\nОдного `iterparse` мало: он всё равно собирает дерево. Память освобождает `element.clear()` — метод стирает у элемента текст, атрибуты и потомков:\n```python\nimport io\nimport xml.etree.ElementTree as ET\n\nrows = \"\".join(f\"<item><price>{n}</price></item>\" for n in range(1, 1001))\nsource = io.BytesIO(f\"<shop>{rows}</shop>\".encode(\"utf-8\"))\n\ntotal = 0\nevents = ET.iterparse(source, events=(\"start\", \"end\"))\n_, root = next(events)                    # самое первое событие: открылся корень\nfor event, element in events:\n    if event == \"end\" and element.tag == \"item\":\n        total += int(element.findtext(\"price\"))\n        root.clear()                      # отцепляем обработанные товары\nprint(total)                              # 500500\n```\nМы очищаем **корень**, а не только товар. После `element.clear()` в корне остались бы тысячи пустых элементов `item`, а `root.clear()` убирает и их.\n\nДве ошибки, которые встречаются чаще всего:\n- вызвать `clear()` для каждого элемента подряд: к моменту закрытия `item` его `price` уже стёрт. Очищайте только целую запись;\n- сохранить сами элементы в список. Сохраняйте нужные значения: строки и числа.\n\n### Что выбрать\n- Файл небольшой, нужны данные — `ElementTree`.\n- Нужно поправить документ и сохранить комментарии — `minidom`.\n- Файл огромный, записи однотипные — `iterparse` с очисткой.\n- Огромный файл и нужна максимальная экономия или обработка на лету — `sax`.\n\n## Опасности внешних сущностей\n### Что такое сущность\nВ начале XML-документа может стоять описание **DTD** — блок `<!DOCTYPE …>`. В нём разрешено объявлять **сущности**: сокращения, которые разборщик заменит на текст.\n```python\nimport xml.etree.ElementTree as ET\n\ntext = '<!DOCTYPE r [<!ENTITY firm \"ООО Ромашка\">]><r>&firm;</r>'\nprint(ET.fromstring(text).text)           # ООО Ромашка\n```\nУдобно, но на этой возможности построены две известные атаки.\n\n### Атака 1: внешняя сущность (XXE)\nСущность может ссылаться на файл или адрес: `<!ENTITY a SYSTEM \"file:///etc/passwd\">`. Доверчивый разборщик прочитает файл **сервера** и вставит его в документ, а программа покажет текст злоумышленнику. Таким же способом сервер заставляют отправлять запросы во внутреннюю сеть. Это называется **XXE** — XML External Entity.\n\nСтандартные модули Python внешние сущности по умолчанию не загружают. `ElementTree` сообщает об ошибке:\n```python\nimport xml.etree.ElementTree as ET\n\ntext = '<!DOCTYPE r [<!ENTITY a SYSTEM \"file:///etc/passwd\">]><r>&a;</r>'\ntry:\n    ET.fromstring(text)\nexcept ET.ParseError as e:\n    print(\"отказ:\", str(e).split(\":\")[0])     # отказ: undefined entity &a;\n```\nВ `xml.sax` загрузка внешних сущностей тоже выключена, начиная с Python 3.7.1. Не включайте её для чужих данных (настройка называется `feature_external_ges`). В `lxml` для недоверенных файлов создают разборщик с настройками `resolve_entities=False` и `no_network=True`.\n\n### Атака 2: «миллиард смешков»\nСущности можно вкладывать: `a1` — это десять раз `a0`, `a2` — десять раз `a1` и так далее. Девять уровней дают миллиард копий: документ размером с килобайт разворачивается в гигабайты и съедает память. Атака называется **billion laughs**, потому что в первом примере повторялось слово «lol».\n\nБиблиотека Expat, на которой построены модули Python, с версии 2.4.0 следит за разрастанием и останавливает разбор с ошибкой `limit on input amplification factor … breached`. Но версия на чужом сервере может быть старой, а настройки — другими.\n\n### Как защититься\nОбычным данным DTD не нужен. Поэтому самое надёжное правило — **отказывать любому документу с DOCTYPE**. Искать подстроку в тексте плохо: слово может стоять в комментарии или файл может быть в другой кодировке. Лучше спросить сам разборщик:\n```python\nfrom xml.parsers import expat\nimport xml.etree.ElementTree as ET\n\nclass ForbiddenXML(ValueError):\n    pass\n\ndef forbid(name, system_id, public_id, has_internal):\n    raise ForbiddenXML(\"DTD запрещён\")\n\ndef safe_parse(text):\n    checker = expat.ParserCreate()\n    checker.StartDoctypeDeclHandler = forbid\n    checker.Parse(text, True)              # первый проход: только проверка\n    return ET.fromstring(text)             # второй: обычный разбор\n\nprint(safe_parse(\"<r>всё хорошо</r>\").text)          # всё хорошо\ntry:\n    safe_parse('<!DOCTYPE r [<!ENTITY a \"x\">]><r>&a;</r>')\nexcept ForbiddenXML as e:\n    print(e)                                         # DTD запрещён\n```\n`StartDoctypeDeclHandler` вызывается сразу, как только разборщик встретил `<!DOCTYPE`, — раньше, чем начнут разворачиваться сущности. Если документ испорчен, `Parse` вызовет `expat.ExpatError`.\n\nГотовое решение — сторонняя библиотека `defusedxml`: её функции называются так же, а опасные возможности запрещены. Дополнительно ограничивайте размер принимаемого файла и время обработки.\n\n> Правило для любых форматов: данные от незнакомца сначала ограничиваем и проверяем, потом разбираем.\n\n## Итоги\n- DOM хранит все узлы: элементы, тексты, комментарии; удобен для точной правки.\n- SAX вызывает методы обработчика и почти не тратит память; текст приходит кусками.\n- `iterparse` отдаёт готовый элемент на событии `end`; память освобождает `clear()`.\n- Сущности и DTD позволяют читать файлы сервера (XXE) и раздувать память.\n- Для чужих данных документ с DOCTYPE лучше сразу отклонять.",
  "tasks": [
   {
    "q": "С помощью xml.dom.minidom выведите список товаров.\n\nВходные данные:\nОдна строка — XML-документ. Элементы item лежат на любой глубине, у каждого есть атрибут id и непустой текст (без вложенных тегов и без знаков <, >, &).\n\nВыходные данные:\nДля каждого item в порядке документа строка «id: текст».",
    "lang": "python",
    "starter": "",
    "solution": "from xml.dom import minidom\n\ndoc = minidom.parseString(input())\nfor item in doc.getElementsByTagName(\"item\"):\n    print(f\"{item.getAttribute('id')}: {item.firstChild.data}\")",
    "method": "getElementsByTagName ищет на любой глубине. Текст элемента в DOM — отдельный дочерний узел, поэтому берём firstChild и его data.",
    "tests": [
     {
      "input": "<shop><item id=\"1\">Чай</item><item id=\"2\">Кофе</item></shop>",
      "expected": "1: Чай\n2: Кофе"
     },
     {
      "input": "<shop><box><item id=\"7\">Мёд</item></box><item id=\"3\">Соль</item></shop>",
      "expected": "7: Мёд\n3: Соль"
     },
     {
      "input": "<item id=\"0\">Один</item>",
      "expected": "0: Один"
     }
    ]
   },
   {
    "q": "Измените номер порта в файле настроек, не потеряв комментарии.\n\nВходные данные:\nПервая строка — новый номер порта (целое число от 1 до 65535). Вторая строка — XML-документ, в нём ровно один элемент server с атрибутом port, а также комментарии.\n\nВыходные данные:\nОдна строка — корневой элемент документа с новым значением port (без объявления <?xml …?>). Комментарии остаются на месте.",
    "lang": "python",
    "starter": "",
    "solution": "from xml.dom import minidom\n\nport = input()\ndoc = minidom.parseString(input())\nserver = doc.getElementsByTagName(\"server\")[0]\nserver.setAttribute(\"port\", port)\nprint(doc.documentElement.toxml())",
    "method": "ElementTree при чтении выбросил бы комментарии, поэтому берём minidom. Вызов toxml() у корневого элемента, а не у документа, даёт текст без объявления.",
    "tests": [
     {
      "input": "8080\n<config><!--главный сервер--><server port=\"80\"/></config>",
      "expected": "<config><!--главный сервер--><server port=\"8080\"/></config>"
     },
     {
      "input": "443\n<config><server host=\"a\" port=\"80\"/><!--конец--></config>",
      "expected": "<config><server host=\"a\" port=\"443\"/><!--конец--></config>"
     },
     {
      "input": "5000\n<server port=\"1\">дом<!--?--></server>",
      "expected": "<server port=\"5000\">дом<!--?--></server>"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько в документе узлов каждого вида: элементов, текстов и комментариев.\n\nВходные данные:\nОдна строка — XML-документ (без комментариев снаружи корневого элемента).\n\nВыходные данные:\nТри числа через пробел: количество элементов (вместе с корнем), текстовых узлов и комментариев. Текстовые узлы из одних пробелов тоже считаются.",
    "lang": "python",
    "starter": "",
    "solution": "from xml.dom import minidom\n\ndef walk(node):\n    counts[node.nodeType] = counts.get(node.nodeType, 0) + 1\n    for child in node.childNodes:\n        walk(child)\n\ncounts = {}\nroot = minidom.parseString(input()).documentElement\nwalk(root)\nprint(counts.get(root.ELEMENT_NODE, 0), counts.get(root.TEXT_NODE, 0), counts.get(root.COMMENT_NODE, 0))",
    "method": "Рекурсивно обходим childNodes и считаем nodeType. У текста и комментария список потомков пустой, поэтому отдельная проверка не нужна. В последнем тесте пробел между тегами — самостоятельный текстовый узел.",
    "tests": [
     {
      "input": "<a><b>1</b><!--x--><c/></a>",
      "expected": "3 1 1"
     },
     {
      "input": "<a/>",
      "expected": "1 0 0"
     },
     {
      "input": "<a><b/> <b/> <!--1--><!--2--></a>",
      "expected": "3 2 2"
     }
    ]
   },
   {
    "q": "Посчитайте теги с помощью xml.sax, не строя дерево.\n\nВходные данные:\nОдна строка — XML-документ.\n\nВыходные данные:\nДля каждого имени тега строка «имя: количество». Строки отсортированы по имени.",
    "lang": "python",
    "starter": "",
    "solution": "import xml.sax\n\nclass Tags(xml.sax.ContentHandler):\n    def __init__(self):\n        super().__init__()\n        self.counts = {}\n\n    def startElement(self, name, attrs):\n        self.counts[name] = self.counts.get(name, 0) + 1\n\nhandler = Tags()\nxml.sax.parseString(input(), handler)\nfor name, count in sorted(handler.counts.items()):\n    print(f\"{name}: {count}\")",
    "method": "Метод startElement вызывается один раз на каждый открытый тег, в том числе на пустой вида <x/>. Результат храним в самом обработчике и читаем после разбора.",
    "tests": [
     {
      "input": "<shop><item/><item/><box><item/></box></shop>",
      "expected": "box: 1\nitem: 3\nshop: 1"
     },
     {
      "input": "<a>текст</a>",
      "expected": "a: 1"
     },
     {
      "input": "<z><y><x/></y><y/></z>",
      "expected": "x: 1\ny: 2\nz: 1"
     }
    ]
   },
   {
    "q": "Найдите самое глубокое место документа. Глубина корня равна 1, его потомков — 2 и так далее. Используйте xml.sax.\n\nВходные данные:\nОдна строка — XML-документ.\n\nВыходные данные:\nОдна строка: наибольшая глубина и путь к первому элементу на этой глубине через косую черту, например «3 shop/box/item».",
    "lang": "python",
    "starter": "",
    "solution": "import xml.sax\n\nclass Deep(xml.sax.ContentHandler):\n    def __init__(self):\n        super().__init__()\n        self.stack = []\n        self.best = []\n\n    def startElement(self, name, attrs):\n        self.stack.append(name)\n        if len(self.stack) > len(self.best):\n            self.best = self.stack.copy()\n\n    def endElement(self, name):\n        self.stack.pop()\n\nhandler = Deep()\nxml.sax.parseString(input(), handler)\nprint(len(handler.best), \"/\".join(handler.best))",
    "method": "SAX не помнит, где находится, поэтому ведём стек открытых тегов: открылся — добавили, закрылся — убрали. Длина стека и есть глубина. Лучший путь копируем, иначе он изменится вместе со стеком. Строгое сравнение оставляет первый из одинаково глубоких.",
    "tests": [
     {
      "input": "<shop><box><item/></box><item/></shop>",
      "expected": "3 shop/box/item"
     },
     {
      "input": "<a/>",
      "expected": "1 a"
     },
     {
      "input": "<a><b/><c><d/></c><e><f/></e></a>",
      "expected": "3 a/c/d"
     }
    ]
   },
   {
    "q": "Соберите названия товаров через xml.sax. Помните, что текст может прийти кусками.\n\nВходные данные:\nОдна строка — XML-документ. Элементы name содержат только текст, в нём могут быть замены вида &amp; и &lt;. Другие элементы тоже могут содержать текст.\n\nВыходные данные:\nКаждое название на своей строке в порядке документа. Последняя строка — общая длина всех названий в символах.",
    "lang": "python",
    "starter": "",
    "solution": "import xml.sax\n\nclass Names(xml.sax.ContentHandler):\n    def __init__(self):\n        super().__init__()\n        self.names = []\n        self.parts = None\n\n    def startElement(self, name, attrs):\n        if name == \"name\":\n            self.parts = []\n\n    def characters(self, text):\n        if self.parts is not None:\n            self.parts.append(text)\n\n    def endElement(self, name):\n        if name == \"name\":\n            self.names.append(\"\".join(self.parts))\n            self.parts = None\n\nhandler = Names()\nxml.sax.parseString(input(), handler)\nfor name in handler.names:\n    print(name)\nprint(sum(len(name) for name in handler.names))",
    "method": "Список parts заводим при открытии name и соединяем при закрытии. Если печатать прямо в characters, название со знаком & развалится на несколько строк. Значение None отмечает, что мы не внутри name, и чужой текст не попадёт в ответ.",
    "tests": [
     {
      "input": "<s><name>Чай &amp; мёд</name><id>1</id><name>Кофе</name></s>",
      "expected": "Чай & мёд\nКофе\n13"
     },
     {
      "input": "<s><name>a&lt;b</name></s>",
      "expected": "a<b\n3"
     },
     {
      "input": "<s><id>5</id></s>",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Посчитайте выручку по городам, читая документ по частям через iterparse.\n\nВходные данные:\nОдна строка — XML-документ: корень sales, в нём элементы sale с потомками city (название) и sum (целое число от 0 до 1000000).\n\nВыходные данные:\nДля каждого города строка «город сумма», по убыванию суммы, при равенстве — по названию.",
    "lang": "python",
    "starter": "",
    "solution": "import io\nimport xml.etree.ElementTree as ET\n\nsource = io.BytesIO(input().encode(\"utf-8\"))\ntotals = {}\nevents = ET.iterparse(source, events=(\"start\", \"end\"))\n_, root = next(events)\nfor event, element in events:\n    if event == \"end\" and element.tag == \"sale\":\n        city = element.findtext(\"city\")\n        totals[city] = totals.get(city, 0) + int(element.findtext(\"sum\"))\n        root.clear()\nfor city, total in sorted(totals.items(), key=lambda pair: (-pair[1], pair[0])):\n    print(city, total)",
    "method": "Строку превращаем в файл в памяти через BytesIO. Обрабатываем запись, когда закрылся sale: к этому моменту его потомки прочитаны. root.clear() освобождает память, в словаре остаются только суммы. Минус перед суммой даёт убывание вместе с обычным порядком названий.",
    "tests": [
     {
      "input": "<sales><sale><city>Омск</city><sum>100</sum></sale><sale><city>Тула</city><sum>300</sum></sale><sale><city>Омск</city><sum>50</sum></sale></sales>",
      "expected": "Тула 300\nОмск 150"
     },
     {
      "input": "<sales><sale><city>Б</city><sum>5</sum></sale><sale><city>А</city><sum>5</sum></sale></sales>",
      "expected": "А 5\nБ 5"
     },
     {
      "input": "<sales><sale><city>Уфа</city><sum>0</sum></sale></sales>",
      "expected": "Уфа 0"
     }
    ]
   },
   {
    "q": "Нарисуйте схему документа: имена тегов с отступами и атрибутами. Используйте события start и end из iterparse.\n\nВходные данные:\nОдна строка — XML-документ.\n\nВыходные данные:\nДля каждого элемента в порядке открытия одна строка: отступ (два пробела на каждый уровень, у корня отступа нет), имя тега и дальше для каждого атрибута пробел и имя=значение в порядке документа.",
    "lang": "python",
    "starter": "",
    "solution": "import io\nimport xml.etree.ElementTree as ET\n\nlevel = 0\nsource = io.BytesIO(input().encode(\"utf-8\"))\nfor event, element in ET.iterparse(source, events=(\"start\", \"end\")):\n    if event == \"start\":\n        attrs = \"\".join(f\" {key}={value}\" for key, value in element.attrib.items())\n        print(\"  \" * level + element.tag + attrs)\n        level += 1\n    else:\n        level -= 1",
    "method": "На событии start увеличиваем уровень, на end уменьшаем. Имя и атрибуты доступны уже на start, а вот текст и потомков там читать ещё рано.",
    "tests": [
     {
      "input": "<shop city=\"Уфа\"><item id=\"1\" kind=\"tea\"/><box><item id=\"2\"/></box></shop>",
      "expected": "shop city=Уфа\n  item id=1 kind=tea\n  box\n    item id=2"
     },
     {
      "input": "<a/>",
      "expected": "a"
     },
     {
      "input": "<a><b><c>1</c></b><d x=\"0\"/></a>",
      "expected": "a\n  b\n    c\n  d x=0"
     }
    ]
   },
   {
    "q": "Напишите приёмник чужих документов: он отказывает файлам с DOCTYPE и сообщает об ошибках разбора.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 10). В следующих n строках — по одному документу. Слово DOCTYPE может встретиться и внутри комментария: такой документ безопасен.\n\nВыходные данные:\nДля каждого документа одна строка: «Отклонено», если в нём есть DTD; «Ошибка», если это неправильный XML; иначе «Принято: имя корневого тега».",
    "lang": "python",
    "starter": "",
    "solution": "from xml.parsers import expat\nimport xml.etree.ElementTree as ET\n\nclass ForbiddenXML(ValueError):\n    pass\n\ndef forbid(name, system_id, public_id, has_internal):\n    raise ForbiddenXML\n\ndef inspect(text):\n    checker = expat.ParserCreate()\n    checker.StartDoctypeDeclHandler = forbid\n    try:\n        checker.Parse(text, True)\n    except ForbiddenXML:\n        return \"Отклонено\"\n    except expat.ExpatError:\n        return \"Ошибка\"\n    return \"Принято: \" + ET.fromstring(text).tag\n\nfor _ in range(int(input())):\n    print(inspect(input()))",
    "method": "Обработчик начала DOCTYPE вызывает наше исключение раньше, чем развернутся сущности. Поиск подстроки не подошёл бы: слово в комментарии безопасно, и второй документ первого теста это проверяет. Для каждого документа нужен новый разборщик: использовать его повторно нельзя.",
    "tests": [
     {
      "input": "3\n<!DOCTYPE r [<!ENTITY a \"x\">]><r>&a;</r>\n<r><!-- <!DOCTYPE x> --></r>\n<r><b></r>",
      "expected": "Отклонено\nПринято: r\nОшибка"
     },
     {
      "input": "1\n<shop><item/></shop>",
      "expected": "Принято: shop"
     },
     {
      "input": "2\nпросто текст\n<!DOCTYPE a SYSTEM \"http://ex.com/a.dtd\"><a/>",
      "expected": "Ошибка\nОтклонено"
     }
    ]
   },
   {
    "q": "Оцените опасность «миллиарда смешков», не разворачивая сущности. Даны определения сущностей, нужно посчитать, какой длины получится последняя из них.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках — определения вида «имя=значение». Имя состоит из латинских букв и цифр. Значение — непустая строка, в которой ссылки записаны как &имя; и указывают только на сущности из предыдущих строк. Отдельных знаков & нет.\n\nВыходные данные:\nПервая строка — длина полностью развёрнутого значения последней сущности. Вторая строка — «Опасно», если длина больше 1000000, иначе «Можно».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nsizes = {}\nlast = \"\"\nfor _ in range(int(input())):\n    last, value = input().split(\"=\", 1)\n    links = re.findall(r\"&(\\w+);\", value)\n    plain = re.sub(r\"&\\w+;\", \"\", value)\n    sizes[last] = len(plain) + sum(sizes[name] for name in links)\nprint(sizes[last])\nprint(\"Опасно\" if sizes[last] > 1000000 else \"Можно\")",
    "method": "Строить сам текст нельзя: он может занять гигабайты. Храним только длины. Длина значения — это обычные символы плюс длины всех сущностей, на которые оно ссылается. split(\"=\", 1) делит только по первому знаку равенства.",
    "tests": [
     {
      "input": "3\na=lol\nb=&a;&a;&a;\nc=&b;-&b;",
      "expected": "19\nМожно"
     },
     {
      "input": "8\nx0=0123456789\nx1=&x0;&x0;&x0;&x0;&x0;&x0;&x0;&x0;&x0;&x0;\nx2=&x1;&x1;&x1;&x1;&x1;&x1;&x1;&x1;&x1;&x1;\nx3=&x2;&x2;&x2;&x2;&x2;&x2;&x2;&x2;&x2;&x2;\nx4=&x3;&x3;&x3;&x3;&x3;&x3;&x3;&x3;&x3;&x3;\nx5=&x4;&x4;&x4;&x4;&x4;&x4;&x4;&x4;&x4;&x4;\nx6=&x5;&x5;&x5;&x5;&x5;&x5;&x5;&x5;&x5;&x5;\nx7=&x6;&x6;&x6;&x6;&x6;&x6;&x6;&x6;&x6;&x6;",
      "expected": "100000000\nОпасно"
     },
     {
      "input": "1\nfirm=ООО=Ромашка",
      "expected": "11\nМожно"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем DOM отличается от SAX?",
    "o": [
     "DOM читает только файлы, SAX — только строки",
     "DOM хранит весь документ в памяти, SAX сообщает о событиях",
     "DOM умеет писать, SAX умеет только проверять",
     "DOM работает быстрее SAX на огромных файлах"
    ],
    "a": 1,
    "e": "DOM строит дерево узлов, а SAX вызывает методы обработчика по ходу чтения."
   },
   {
    "q": "Как в minidom получить текст элемента item, внутри которого только текст?",
    "o": [
     "item.text",
     "item.firstChild.data",
     "item.value",
     "item.getText()"
    ],
    "a": 1,
    "e": "В DOM текст — отдельный дочерний узел, его содержимое лежит в data."
   },
   {
    "q": "Нужно поправить чужой XML и сохранить комментарии. Что взять?",
    "o": [
     "ElementTree со стандартным чтением",
     "xml.dom.minidom",
     "Модуль csv",
     "xml.sax с пустым обработчиком"
    ],
    "a": 1,
    "e": "ElementTree при обычном чтении выбрасывает комментарии, а DOM хранит их как узлы."
   },
   {
    "q": "Почему в SAX нельзя считать, что characters принесёт весь текст сразу?",
    "o": [
     "Один текст может прийти несколькими кусками",
     "Метод вызывается только один раз на документ",
     "Метод получает байты, а не строку",
     "Текст приходит в обратном порядке"
    ],
    "a": 0,
    "e": "Куски собирают в список и соединяют, когда тег закрылся."
   },
   {
    "q": "Что уже прочитано, когда iterparse выдаёт событие end для item?",
    "o": [
     "Только имя и атрибуты item",
     "Весь документ до самого конца",
     "Только первый потомок item",
     "Атрибуты, текст и все потомки item"
    ],
    "a": 3,
    "e": "Событие end означает, что элемент закрылся, значит, он прочитан целиком."
   },
   {
    "q": "Зачем вызывают root.clear() при чтении большого файла?",
    "o": [
     "Чтобы освободить память от обработанных записей",
     "Чтобы удалить файл после чтения",
     "Чтобы начать чтение с начала",
     "Чтобы пропустить ошибки разбора"
    ],
    "a": 0,
    "e": "iterparse продолжает собирать дерево, и без очистки оно вырастет до размеров всего документа."
   },
   {
    "q": "Что случится, если вызывать clear() для каждого закрытого элемента подряд?",
    "o": [
     "Ничего, так и нужно делать",
     "Программа зациклится",
     "К закрытию записи её потомки будут уже пустыми",
     "Разбор станет вдвое точнее"
    ],
    "a": 2,
    "e": "Потомки закрываются раньше родителя, поэтому очищают только целую запись."
   },
   {
    "q": "Что такое XXE?",
    "o": [
     "Ошибка в кодировке документа",
     "Атака, при которой разборщик читает файлы через внешнюю сущность",
     "Способ сжатия больших XML",
     "Расширенный вариант языка XPath"
    ],
    "a": 1,
    "e": "Сущность SYSTEM ссылается на файл или адрес, и доверчивый разборщик вставляет его содержимое."
   },
   {
    "q": "Чем опасна атака «миллиард смешков»?",
    "o": [
     "Документ меняет пароли пользователей",
     "Документ удаляет комментарии",
     "Маленький документ разворачивается в гигабайты",
     "Документ подменяет кодировку"
    ],
    "a": 2,
    "e": "Вложенные сущности умножают размер на каждом уровне и съедают память."
   },
   {
    "q": "Какая защита для чужих XML самая простая и надёжная?",
    "o": [
     "Отклонять документы с DOCTYPE и ограничивать размер",
     "Искать в тексте слово password",
     "Читать файл только через SAX",
     "Переименовывать файл перед чтением"
    ],
    "a": 0,
    "e": "Обычным данным DTD не нужен, а без него нет ни внешних, ни вложенных сущностей."
   }
  ]
 },
 {
  "id": "fm-5-1",
  "body": "## Формат, который пишут люди\nJSON хорош для обмена между программами, но писать его руками неудобно: кавычки, скобки, нельзя оставить комментарий. **YAML** придумали для файлов, которые человек читает и правит сам. На нём описывают настройки программ, сборку в GitHub Actions, контейнеры в Docker Compose, серверы в Kubernetes и Ansible.\n\nОдни и те же данные в JSON и в YAML:\n```text\n{\"name\": \"Кафе\", \"open\": true, \"menu\": [\"чай\", \"кофе\"]}\n```\n```yaml\n# Комментарий начинается с решётки\nname: Кафе\nopen: true\nmenu:\n  - чай\n  - кофе\n```\nФайлы имеют расширение `.yaml` или `.yml`. Почти любой документ JSON является и правильным YAML.\n\n## Синтаксис YAML\n### Словари\nПара пишется как `ключ: значение`. После двоеточия **обязателен пробел**. Вложенность показывают отступом, обычно в два пробела:\n```yaml\nserver:\n  host: localhost\n  port: 8080\n  limits:\n    memory: 512\n```\nПравила отступов:\n- только пробелы: **табуляция запрещена**, будет ошибка;\n- соседи одного уровня стоят ровно друг под другом;\n- сколько именно пробелов, решаете вы, но одинаково во всём файле.\n\n### Списки\nЭлемент начинается с дефиса и пробела. Список словарей записывают так: первый ключ стоит сразу после дефиса, остальные — под ним:\n```yaml\nusers:\n  - name: Анна\n    age: 30\n  - name: Олег\n    age: 25\n```\nЭто список из двух словарей. Ключ `age` стоит под `name`, а не под дефисом.\n\nКороткая запись в скобках, как в JSON, тоже разрешена: `ports: [80, 443]`, `point: {x: 1, y: 2}`. Пустой список и пустой словарь записывают только так: `[]` и `{}`.\n\n### Простые значения\n- числа: `42`, `3.14`;\n- логические: `true`, `false`;\n- пусто: `null`, `~` или просто ничего после двоеточия;\n- строки: обычно без кавычек.\n\nКавычки бывают двух видов. В **одинарных** всё понимается буквально: `'C:\\new'`. В **двойных** работают замены: `\"строка\\nещё строка\"`. Кавычки обязательны, если строка начинается со знаков `*`, `&`, `@`, `%`, `!`, `[`, `{`, `#`, содержит двоеточие с пробелом или похожа на число, но должна остаться строкой.\n\n### Длинный текст\nДля текста в несколько строк есть два знака. `|` сохраняет переводы строк, `>` склеивает строки в одну через пробел:\n```yaml\nscript: |\n  cd app\n  python main.py\ndescription: >\n  Это длинное описание,\n  которое станет одной строкой.\n```\nЗначение `script` — две строки. В обоих случаях в конце остаётся один перевод строки. Если он мешает, пишут `|-` или `>-`.\n\n### Несколько документов\nВ одном файле может лежать несколько документов, их разделяет строка из трёх дефисов `---`. Так часто устроены файлы Kubernetes.\n\n## Чтение: safe_load\nВ стандартной библиотеке Python модуля для YAML **нет**. Самый популярный — PyYAML: устанавливается командой `pip install pyyaml`, а подключается как `import yaml`. В само приложение он не входит, поэтому примеры с ним запускайте на своём компьютере; для задач урока он не нужен.\n```python\nimport yaml\n\ntext = \"\"\"\nname: Кафе\nopen: true\nmenu:\n  - title: чай\n    price: 120\n  - title: кофе\n    price: 300\n\"\"\"\ndata = yaml.safe_load(text)\nprint(data[\"open\"], data[\"menu\"][1][\"title\"])     # True кофе\nprint(type(data[\"menu\"][0][\"price\"]))             # <class 'int'>\n```\nРазбор YAML (YAML Parsing) даёт обычные словари, списки, строки и числа. `safe_load()` принимает строку или открытый файл:\n```python\nimport yaml\n\nwith open(\"config.yaml\", \"w\", encoding=\"utf-8\") as f:\n    f.write(\"port: 8080\\n---\\nport: 9090\\n\")\nwith open(\"config.yaml\", encoding=\"utf-8\") as f:\n    for doc in yaml.safe_load_all(f):        # все документы файла по очереди\n        print(doc)\n# {'port': 8080}\n# {'port': 9090}\n```\nПустой файл даёт `None`, а не пустой словарь. Поэтому в программах часто пишут `data = yaml.safe_load(f) or {}`.\n\n### Почему именно safe\nYAML позволяет записать в файле указание создать любой объект Python, например вызвать функцию `os.system`. Функция `yaml.load()` с загрузчиком `UnsafeLoader` выполнит его, и чужой файл настроек запустит команду на вашем компьютере. `safe_load()` создаёт только простые типы, а на подозрительное указание отвечает ошибкой:\n```python\nimport yaml\n\nevil = \"x: !!python/object/apply:os.getcwd []\"\ntry:\n    yaml.safe_load(evil)\nexcept yaml.YAMLError as e:\n    print(type(e).__name__)                  # ConstructorError\n```\n> Всегда используйте safe_load. Для обычных данных других функций чтения не нужно.\n\n## Запись: safe_dump\nYAML Serialization — превращение данных Python в текст YAML:\n```python\nimport yaml\n\ndata = {\"name\": \"Кафе\", \"ports\": [80, 443], \"version\": \"1.10\", \"owner\": None}\nprint(yaml.safe_dump(data, allow_unicode=True, sort_keys=False))\n# name: Кафе\n# ports:\n# - 80\n# - 443\n# version: '1.10'\n# owner: null\n```\nДва параметра нужны почти всегда:\n- `allow_unicode=True` — иначе русские буквы превратятся в коды `\\u041A…`;\n- `sort_keys=False` — иначе ключи встанут по алфавиту.\n\nСтроку `\"1.10\"` библиотека сама взяла в кавычки, чтобы при чтении она не стала числом. Чтобы записать в файл, передайте его вторым аргументом: `yaml.safe_dump(data, f, allow_unicode=True)`. Незнакомый объект, например экземпляр вашего класса, вызовет `RepresenterError` — превратите его в словарь заранее.\n\nПри чтении и повторной записи **комментарии пропадают**: в словаре им нет места. Если их нужно сохранить, берут библиотеку `ruamel.yaml`.\n\n## Ловушки YAML\nYAML сам угадывает тип значения, и иногда угадывает не то. PyYAML следует старой версии стандарта, YAML 1.1:\n```python\nimport yaml\n\ntext = \"\"\"\ncountry: NO\nanswer: yes\nversion: 1.10\nstart: 12:30\ncode: 010\nday: 2026-01-05\n\"\"\"\nfor key, value in yaml.safe_load(text).items():\n    print(key, repr(value))\n# country False\n# answer True\n# version 1.1\n# start 750\n# code 8\n# day datetime.date(2026, 1, 5)\n```\nРазберём:\n- `NO`, `yes`, `on`, `off` стали логическими значениями. Код Норвегии `NO` превратился в `False` — это так известно, что получило имя «норвежская проблема»;\n- версия `1.10` стала числом 1.1 — ноль потерян;\n- время `12:30` прочитано как число в шестидесятеричной системе: 12 × 60 + 30;\n- `010` — восьмеричное число 8;\n- дата стала объектом `date`.\n\nВ новом стандарте YAML 1.2 `yes`, `NO` и `12:30` — обычные строки, поэтому разные программы читают один файл по-разному. Лекарство одно: **если это строка, которую можно принять за другое, берите её в кавычки**: `country: \"NO\"`, `version: \"1.10\"`.\n\nЕщё несколько частых ошибок:\n- `port:8080` без пробела — это не пара, а просто строка «port:8080»;\n- `title: Урок 1: начало` — ошибка: двоеточие с пробелом внутри значения, нужны кавычки;\n- `color: #ff0000` — значение пустое: после пробела решётка начинает комментарий;\n- два одинаковых ключа: PyYAML молча оставит последний, другие программы сообщат об ошибке.\n\n## Проверка YAML\nYAML Validation состоит из двух шагов. Первый — правильный ли **синтаксис**. При ошибке возникает `yaml.YAMLError`, а в поле `problem_mark` лежит место:\n```python\nimport yaml\n\ntry:\n    yaml.safe_load(\"title: Урок 1: начало\")\nexcept yaml.YAMLError as e:\n    mark = e.problem_mark\n    print(e.problem)                                      # mapping values are not allowed here\n    print(\"строка\", mark.line + 1, \"столбец\", mark.column + 1)     # строка 1 столбец 14\n```\nСчёт строк и столбцов в `problem_mark` идёт с нуля, поэтому прибавляем единицу.\n\nВторой шаг — правильные ли **данные**: есть ли нужные ключи, тот ли тип. После `safe_load` это обычный словарь, и проверяют его как в уроке о JSON Schema: можно взять ту же схему и ту же библиотеку `jsonschema` или написать проверки самому:\n```python\ndef check(config):\n    errors = []\n    port = config.get(\"port\")\n    if not isinstance(port, int) or isinstance(port, bool):\n        errors.append(\"port: нужно целое число\")\n    elif not 1 <= port <= 65535:\n        errors.append(\"port: число от 1 до 65535\")\n    if not isinstance(config.get(\"name\"), str):\n        errors.append(\"name: нужна строка\")\n    return errors\n\nprint(check({\"port\": \"80\", \"name\": \"Кафе\"}))    # ['port: нужно целое число']\nprint(check({\"port\": 8080, \"name\": \"Кафе\"}))    # []\n```\nПроверка `bool` не лишняя: в Python `True` считается разновидностью `int`. Для синтаксиса есть и готовая программа командной строки — `yamllint`.\n\n## Якоря\nЧтобы не повторять одинаковые куски, часть документа помечают **якорем** `&имя`, а потом ссылаются на неё через `*имя`. Знак `<<:` вливает словарь в текущий:\n```python\nimport yaml\n\ntext = \"\"\"\nbase: &defaults\n  timeout: 30\n  debug: false\ndev:\n  <<: *defaults\n  debug: true\nprod: *defaults\n\"\"\"\ndata = yaml.safe_load(text)\nprint(data[\"dev\"])       # {'timeout': 30, 'debug': True}\nprint(data[\"prod\"])      # {'timeout': 30, 'debug': False}\n```\n- `&defaults` — «запомни этот кусок под именем»;\n- `*defaults` — «подставь его сюда целиком»;\n- `<<: *defaults` — «добавь его ключи»; ключи, написанные рядом, важнее.\n\nЯкорь объявляют **выше**, чем используют, и действует он в пределах одного документа. Слияние неглубокое: вложенный словарь заменяется целиком, а не дополняется. Знак `<<` поддерживают не все программы, проверяйте в их документации.\n\nВложенными ссылками можно раздуть память, как в атаке «миллиард смешков» из урока об XML. `safe_load` от этого не защищает, поэтому размер чужих файлов ограничивают.\n\n## Итоги\n- YAML — формат для людей: отступы вместо скобок, есть комментарии.\n- Отступы только пробелами, после двоеточия и дефиса — пробел.\n- Читаем через `safe_load()`, пишем через `safe_dump()` с `allow_unicode=True` и `sort_keys=False`.\n- Версии, коды, время и слова `yes`/`no` берём в кавычки, если нужны строки.\n- `|` хранит переводы строк, `>` склеивает строки.\n- Проверяем и синтаксис, и содержимое.\n- `&имя`, `*имя` и `<<:` убирают повторы.",
  "tasks": [
   {
    "q": "Опишите настройки сервера на YAML.\n\nЧто нужно написать:\nДокумент с ключами: name — строка «shop», debug — логическое «ложь», server — вложенный словарь, в котором host — строка localhost, а port — число 8080.",
    "lang": "yaml",
    "starter": "",
    "solution": "name: shop\ndebug: false\nserver:\n  host: localhost\n  port: 8080",
    "method": "Вложенный словарь начинается после ключа server с новой строки и с отступом. Число и false пишем без кавычек: в кавычках это были бы строки.",
    "tests": [
     {
      "check": "y.name === \"shop\" && y.debug === false",
      "label": "name и debug заданы верно"
     },
     {
      "check": "y.server.host === \"localhost\"",
      "label": "server — словарь с host"
     },
     {
      "check": "y.server.port === 8080",
      "label": "port — число 8080"
     }
    ]
   },
   {
    "q": "Запишите список пользователей на YAML.\n\nЧто нужно написать:\nКлюч users со списком из двух словарей. Первый: name — Анна, age — 30, roles — список из admin и editor. Второй: name — Олег, age — 25, roles — пустой список.",
    "lang": "yaml",
    "starter": "",
    "solution": "users:\n  - name: Анна\n    age: 30\n    roles:\n      - admin\n      - editor\n  - name: Олег\n    age: 25\n    roles: []",
    "method": "Первый ключ словаря стоит сразу после дефиса, остальные — ровно под ним. Пустой список записывают только скобками: если после roles ничего не написать, получится null.",
    "tests": [
     {
      "check": "Array.isArray(y.users) && y.users.length === 2 && y.users[0].name === \"Анна\" && y.users[1].name === \"Олег\"",
      "label": "В users два человека с именами Анна и Олег"
     },
     {
      "check": "y.users[0].age === 30 && y.users[1].age === 25",
      "label": "Возраст — числа 30 и 25"
     },
     {
      "check": "y.users[0].roles.join() === \"admin,editor\" && Array.isArray(y.users[1].roles) && y.users[1].roles.length === 0",
      "label": "Роли: список из двух и пустой список"
     }
    ]
   },
   {
    "q": "Исправьте файл настроек: все четыре значения должны остаться строками в любой программе, в том числе в PyYAML.\n\nЧто нужно написать:\nТот же документ с теми же ключами и значениями, но country (NO), version (1.10), opens (12:30) и color (#ff0000) записаны как строки.",
    "lang": "yaml",
    "starter": "country: NO\nversion: 1.10\nopens: 12:30\ncolor: #ff0000",
    "solution": "country: \"NO\"\nversion: \"1.10\"\nopens: \"12:30\"\ncolor: \"#ff0000\"",
    "method": "Без кавычек PyYAML прочитает NO как False, 1.10 — как число 1.1, 12:30 — как 750, а решётка после пробела начнёт комментарий. Подходят и одинарные, и двойные кавычки.",
    "tests": [
     {
      "check": "y.country === \"NO\" && /^\\s*country:\\s*[\"']/m.test(code)",
      "label": "country — строка в кавычках"
     },
     {
      "check": "y.version === \"1.10\" && y.opens === \"12:30\" && /^\\s*opens:\\s*[\"']/m.test(code)",
      "label": "version и opens — строки в кавычках"
     },
     {
      "check": "y.color === \"#ff0000\"",
      "label": "color не потерялся в комментарии"
     }
    ]
   },
   {
    "q": "Запишите длинные тексты двумя способами.\n\nЧто нужно написать:\nДокумент с двумя ключами. Ключ script — две строки с сохранённым переводом строки: «cd app» и «python main.py», через знак |. Ключ about — текст, записанный в файле на двух строках, но при чтении склеенный в одну: «Магазин чая и кофе» (перенос после слова «чая»), через знак >.",
    "lang": "yaml",
    "starter": "",
    "solution": "script: |\n  cd app\n  python main.py\nabout: >\n  Магазин чая\n  и кофе",
    "method": "Знак | сохраняет переводы строк, поэтому годится для команд. Знак > заменяет одиночный перенос пробелом. Сам текст идёт со следующей строки и обязательно с отступом. Варианты |- и >- тоже подходят: они лишь убирают последний перевод строки.",
    "tests": [
     {
      "check": "y.script.trim() === \"cd app\\npython main.py\"",
      "label": "script состоит из двух строк"
     },
     {
      "check": "y.about.trim() === \"Магазин чая и кофе\"",
      "label": "about прочитан как одна строка"
     },
     {
      "check": "/script:\\s*\\|/.test(code) && /about:\\s*>/.test(code) && /чая\\s*\\n\\s+и кофе/.test(code)",
      "label": "Использованы знаки | и >, текст about разбит на две строки"
     }
    ]
   },
   {
    "q": "Уберите повторы с помощью якоря.\n\nЧто нужно написать:\nСловарь base с ключами timeout: 30 и retries: 3, помеченный якорем с именем common. Словарь dev вливает его через << и добавляет debug: true. Словарь prod вливает его через << и заменяет timeout на 60. Числа 30 и 3 должны встретиться в файле один раз.",
    "lang": "yaml",
    "starter": "",
    "solution": "base: &common\n  timeout: 30\n  retries: 3\ndev:\n  <<: *common\n  debug: true\nprod:\n  <<: *common\n  timeout: 60",
    "method": "Якорь ставится после ключа base, а сам словарь идёт ниже. Ключ, написанный рядом со слиянием, важнее влитого, поэтому timeout в prod равен 60.",
    "tests": [
     {
      "check": "/base:\\s*&common\\b/.test(code) && y.base.timeout === 30 && y.base.retries === 3",
      "label": "base помечен якорем common"
     },
     {
      "check": "y.dev.timeout === 30 && y.dev.retries === 3 && y.dev.debug === true && y.dev !== y.base",
      "label": "dev получил общие настройки и debug"
     },
     {
      "check": "y.prod.timeout === 60 && y.prod.retries === 3 && (code.match(/\\*common\\b/g) || []).length === 2 && (code.match(/retries/g) || []).length === 1",
      "label": "prod заменил timeout, значения не повторяются"
     }
    ]
   },
   {
    "q": "Напишите определитель типа: как PyYAML поймёт значение без кавычек. Правила упрощены.\n\nВходные данные:\nОдна строка (от 1 до 50 символов без пробелов по краям) — значение, записанное после двоеточия.\n\nВыходные данные:\nОдно слово: null — для null или ~; bool — для true, false, yes, no, on, off; int — для целого числа (возможен минус в начале); float — для числа, в котором цифры, одна точка и снова цифры (возможен минус); str — для всего остального. Слова (кроме null, который пишется маленькими буквами) распознаются в трёх видах: yes, Yes, YES.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\ntext = input()\nwords = []\nfor word in [\"true\", \"false\", \"yes\", \"no\", \"on\", \"off\"]:\n    words += [word, word.capitalize(), word.upper()]\nif text in [\"null\", \"~\"]:\n    print(\"null\")\nelif text in words:\n    print(\"bool\")\nelif re.fullmatch(r\"-?[0-9]+\", text):\n    print(\"int\")\nelif re.fullmatch(r\"-?[0-9]+\\.[0-9]+\", text):\n    print(\"float\")\nelse:\n    print(\"str\")",
    "method": "Строим список всех допустимых написаний и проверяем по порядку. fullmatch требует, чтобы образцу соответствовала вся строка целиком, иначе 1.10.2 сошло бы за число. Именно из-за таких правил код Норвегии становится логическим значением.",
    "tests": [
     {
      "input": "NO",
      "expected": "bool"
     },
     {
      "input": "1.10",
      "expected": "float"
     },
     {
      "input": "1.10.2",
      "expected": "str"
     }
    ]
   },
   {
    "q": "Переведите JSON в YAML.\n\nВходные данные:\nОдна строка — JSON-объект. Значения: строки, целые числа, true, false, null, вложенные непустые объекты и непустые списки, в которых лежат только простые значения.\n\nВыходные данные:\nYAML с отступом в два пробела на уровень. Простое значение: «ключ: значение». Объект: «ключ:», ниже с отступом его пары. Список: «ключ:», ниже с отступом в два пробела строки «- значение». Все строковые значения берутся в двойные кавычки, ключи пишутся без кавычек. Порядок ключей сохраняется.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef scalar(value):\n    return json.dumps(value, ensure_ascii=False)\n\ndef dump(data, level):\n    pad = \"  \" * level\n    for key, value in data.items():\n        if isinstance(value, dict):\n            print(f\"{pad}{key}:\")\n            dump(value, level + 1)\n        elif isinstance(value, list):\n            print(f\"{pad}{key}:\")\n            for item in value:\n                print(f\"{pad}  - {scalar(item)}\")\n        else:\n            print(f\"{pad}{key}: {scalar(value)}\")\n\ndump(json.loads(input()), 0)",
    "method": "Запись простых значений в JSON и YAML совпадает, поэтому их печатает json.dumps: он сам ставит кавычки и пишет true и null. Для вложенных объектов функция вызывает себя с уровнем на единицу больше. Кавычки у всех строк защищают от ловушек вроде NO и 1.10.",
    "tests": [
     {
      "input": "{\"name\": \"Кафе\", \"open\": true, \"server\": {\"port\": 80, \"tls\": null}}",
      "expected": "name: \"Кафе\"\nopen: true\nserver:\n  port: 80\n  tls: null"
     },
     {
      "input": "{\"country\": \"NO\", \"tags\": [\"a\", 1, false]}",
      "expected": "country: \"NO\"\ntags:\n  - \"a\"\n  - 1\n  - false"
     },
     {
      "input": "{\"a\": {\"b\": {\"c\": 1}, \"d\": [\"x\"]}, \"e\": \"1.10\"}",
      "expected": "a:\n  b:\n    c: 1\n  d:\n    - \"x\"\ne: \"1.10\""
     }
    ]
   },
   {
    "q": "Разберите простой YAML: только словари, вложенные отступами по два пробела, без списков и комментариев.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках — документ. Строка вида «ключ:» открывает вложенный словарь, строка «ключ: значение» задаёт строковое значение. Ключи без двоеточий.\n\nВыходные данные:\nДля каждого значения строка «путь=значение» в порядке документа. Путь — все ключи от верхнего уровня через точку, например server.limits.memory=512",
    "lang": "python",
    "starter": "",
    "solution": "path = []\nfor _ in range(int(input())):\n    line = input()\n    text = line.lstrip(\" \")\n    level = (len(line) - len(text)) // 2\n    key, _, value = text.partition(\":\")\n    path = path[:level] + [key]\n    if value.strip():\n        print(\".\".join(path) + \"=\" + value.strip())",
    "method": "Число пробелов в начале показывает уровень. Обрезаем путь до этого уровня и добавляем текущий ключ: так возврат наружу происходит сам собой. partition делит строку по первому двоеточию, поэтому двоеточие в значении не мешает.",
    "tests": [
     {
      "input": "5\nname: shop\nserver:\n  host: localhost\n  limits:\n    memory: 512",
      "expected": "name=shop\nserver.host=localhost\nserver.limits.memory=512"
     },
     {
      "input": "5\na:\n  b:\n    c: 1\n  d: 2\ne: http://ex.com",
      "expected": "a.b.c=1\na.d=2\ne=http://ex.com"
     },
     {
      "input": "1\nx: 1",
      "expected": "x=1"
     }
    ]
   },
   {
    "q": "Напишите проверку файла YAML на частые ошибки оформления.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках — документ, в котором есть только верхний уровень и пары вида «ключ: значение».\n\nВыходные данные:\nДля каждой строки с ошибкой — «строка N: сообщение» (номера с 1). Проверки идут в таком порядке, сообщается только первая подходящая: «табуляция», если строка начинается с символа табуляции; «нет двоеточия», если двоеточия нет; «нет пробела после двоеточия», если сразу после первого двоеточия стоит не пробел; «повтор ключа», если такой ключ уже встречался в строке без ошибок. Пустые строки и строки, начинающиеся с решётки, пропускаются. Если ошибок нет, выведите «OK».",
    "lang": "python",
    "starter": "",
    "solution": "seen = set()\nerrors = 0\nfor number in range(1, int(input()) + 1):\n    line = input()\n    if not line or line.startswith(\"#\"):\n        continue\n    key, colon, value = line.partition(\":\")\n    if line.startswith(\"\\t\"):\n        message = \"табуляция\"\n    elif not colon:\n        message = \"нет двоеточия\"\n    elif value and not value.startswith(\" \"):\n        message = \"нет пробела после двоеточия\"\n    elif key in seen:\n        message = \"повтор ключа\"\n    else:\n        seen.add(key)\n        continue\n    errors += 1\n    print(f\"строка {number}: {message}\")\nif errors == 0:\n    print(\"OK\")",
    "method": "Порядок веток повторяет порядок проверок из условия. Если двоеточия нет, partition вернёт пустой второй элемент. Строка «ключ:» без значения правильная, поэтому сначала проверяем, что value не пустое. Повтор ключей особенно важен: PyYAML о нём не предупредит.",
    "tests": [
     {
      "input": "5\n# настройки\nport:8080\nname: a\nname: b\nпросто текст",
      "expected": "строка 2: нет пробела после двоеточия\nстрока 4: повтор ключа\nстрока 5: нет двоеточия"
     },
     {
      "input": "3\nname: shop\n\nowner:",
      "expected": "OK"
     },
     {
      "input": "2\na: 1\n\tb: 2",
      "expected": "строка 2: табуляция"
     }
    ]
   },
   {
    "q": "Проверьте содержимое настроек, которые уже прочитаны из YAML.\n\nВходные данные:\nОдна строка — JSON-объект, в который превратились настройки.\n\nВыходные данные:\nСписок ошибок в таком порядке, каждая на своей строке. «name: нужна непустая строка» — если name нет или это не строка или она пустая. «port: нужно целое число от 1 до 65535» — если port нет, это не целое число или оно вне диапазона (true и false числами не считаются). «tags[i]: нужна строка» — для каждого элемента списка tags, который не является строкой (i с нуля); если tags есть, но это не список — «tags: нужен список»; если tags нет, это не ошибка. Если ошибок нет, выведите «Настройки верны».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nconfig = json.loads(input())\nerrors = []\nname = config.get(\"name\")\nif not isinstance(name, str) or name == \"\":\n    errors.append(\"name: нужна непустая строка\")\nport = config.get(\"port\")\nif not isinstance(port, int) or isinstance(port, bool) or not 1 <= port <= 65535:\n    errors.append(\"port: нужно целое число от 1 до 65535\")\ntags = config.get(\"tags\", [])\nif not isinstance(tags, list):\n    errors.append(\"tags: нужен список\")\nelse:\n    for i, tag in enumerate(tags):\n        if not isinstance(tag, str):\n            errors.append(f\"tags[{i}]: нужна строка\")\nprint(\"\\n\".join(errors) if errors else \"Настройки верны\")",
    "method": "Собираем все ошибки в список, чтобы человек исправил их за один раз. Проверка bool стоит до сравнения с диапазоном: True для Python равно 1 и прошло бы как порт. Значение NO без кавычек стало бы False — второй тест показывает, как такая ошибка ловится проверкой.",
    "tests": [
     {
      "input": "{\"name\": \"shop\", \"port\": 8080, \"tags\": [\"a\", \"b\"]}",
      "expected": "Настройки верны"
     },
     {
      "input": "{\"name\": false, \"port\": true, \"tags\": [\"ru\", false, 1.1]}",
      "expected": "name: нужна непустая строка\nport: нужно целое число от 1 до 65535\ntags[1]: нужна строка\ntags[2]: нужна строка"
     },
     {
      "input": "{\"port\": 70000, \"tags\": \"a\", \"name\": \"\"}",
      "expected": "name: нужна непустая строка\nport: нужно целое число от 1 до 65535\ntags: нужен список"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем YAML удобнее JSON для файлов настроек?",
    "o": [
     "Он всегда занимает меньше памяти",
     "В нём есть комментарии и меньше скобок и кавычек",
     "Он встроен в стандартную библиотеку Python",
     "В нём нельзя ошибиться с типом значения"
    ],
    "a": 1,
    "e": "YAML рассчитан на человека. Модуль для него в Python устанавливают отдельно."
   },
   {
    "q": "Чем можно делать отступы в YAML?",
    "o": [
     "Только табуляцией",
     "Пробелами или табуляцией, как удобно",
     "Только пробелами",
     "Точками"
    ],
    "a": 2,
    "e": "Символ табуляции в отступе — ошибка разбора."
   },
   {
    "q": "Что прочитает PyYAML из строки country: NO?",
    "o": [
     "Строку «NO»",
     "Значение None",
     "Ошибку разбора",
     "Логическое значение False"
    ],
    "a": 3,
    "e": "В YAML 1.1 слова no и off означают «ложь». Нужны кавычки: \"NO\"."
   },
   {
    "q": "Почему для чтения берут safe_load, а не загрузчик UnsafeLoader?",
    "o": [
     "Она исправляет ошибки в отступах",
     "Чужой файл не сможет выполнить код на вашем компьютере",
     "Она сохраняет комментарии",
     "Она читает файл по частям"
    ],
    "a": 1,
    "e": "safe_load создаёт только простые типы данных и отказывается создавать произвольные объекты."
   },
   {
    "q": "Чем отличаются знаки | и > перед многострочным текстом?",
    "o": [
     "| для чисел, > для строк",
     "| склеивает строки, > сохраняет переводы",
     "| сохраняет переводы строк, > склеивает строки через пробел",
     "Разницы нет"
    ],
    "a": 2,
    "e": "Для команд и кода берут |, для длинных описаний — >."
   },
   {
    "q": "Что получится из строки color: #ff0000?",
    "o": [
     "Строка «#ff0000»",
     "Число",
     "Пустое значение: после решётки идёт комментарий",
     "Ошибка разбора"
    ],
    "a": 2,
    "e": "Решётка после пробела начинает комментарий, поэтому цвет берут в кавычки."
   },
   {
    "q": "Зачем в safe_dump передают allow_unicode=True?",
    "o": [
     "Чтобы отсортировать ключи",
     "Чтобы русские буквы записались буквами, а не кодами",
     "Чтобы сохранить комментарии",
     "Чтобы записать несколько документов"
    ],
    "a": 1,
    "e": "Без этого параметра буквы превратятся в последовательности вида \\u0427."
   },
   {
    "q": "Что делает запись <<: *defaults внутри словаря?",
    "o": [
     "Удаляет ключи с именем defaults",
     "Объявляет новый якорь defaults",
     "Добавляет в словарь ключи из куска с якорем defaults",
     "Открывает файл defaults.yaml"
    ],
    "a": 2,
    "e": "Звёздочка ссылается на якорь, а << вливает его ключи; написанные рядом ключи важнее."
   },
   {
    "q": "Что вернёт yaml.safe_load для пустого файла?",
    "o": [
     "Пустой словарь",
     "Пустую строку",
     "Ошибку YAMLError",
     "None"
    ],
    "a": 3,
    "e": "Поэтому часто пишут yaml.safe_load(f) or {}."
   },
   {
    "q": "В файле два одинаковых ключа на одном уровне. Что сделает PyYAML?",
    "o": [
     "Сообщит об ошибке",
     "Молча оставит последнее значение",
     "Соединит значения в список",
     "Оставит первое значение"
    ],
    "a": 1,
    "e": "Другие программы могут считать это ошибкой, поэтому повторы ищут проверкой, например yamllint."
   }
  ]
 },
 {
  "id": "fm-5-2",
  "body": "## Зачем выносить настройки из кода\nУ любой программы есть значения, которые меняются отдельно от кода: адрес базы данных, номер порта, пароль, режим отладки. На вашем компьютере они одни, на сервере другие. Если записать их прямо в коде, для каждого места придётся держать свою версию программы, а пароль окажется в Git.\n\nПоэтому настройки хранят **снаружи**: в файлах конфигурации и переменных окружения. Код остаётся одним и тем же. В этом уроке разберём три простых формата — TOML, INI и .env — и научимся соединять настройки из разных мест.\n\n## TOML\n**TOML** — современный формат настроек. Вы уже могли видеть его в файле `pyproject.toml`, где описывают проекты Python. Он похож на YAML тем, что удобен человеку, но **не угадывает типы**: строка всегда в кавычках, а отступы ничего не значат.\n```text\n# Комментарий\ntitle = \"Магазин\"\ndebug = false\nworkers = 4\ntimeout = 2.5\nstarted = 2026-01-05\n\n[server]\nhost = \"localhost\"\nports = [8080, 8443]\n\n[server.limits]\nmemory = 512\n\n[[users]]\nname = \"Анна\"\n\n[[users]]\nname = \"Олег\"\n```\nКак это читать:\n- `ключ = значение` — пара, вокруг знака равенства можно ставить пробелы;\n- `[server]` — **таблица**, то есть вложенный словарь; все пары ниже относятся к ней до следующего заголовка;\n- `[server.limits]` — словарь внутри словаря;\n- `[[users]]` с двойными скобками — очередной элемент **списка словарей**.\n\nОтсюда главное правило: пары верхнего уровня пишут **до** первого заголовка в скобках. Если дописать `workers = 4` в конец файла, ключ попадёт в последнюю таблицу.\n\nСтроки в двойных кавычках понимают `\\n` и `\\t`, а в одинарных всё буквально: `'C:\\new'`. Для длинного текста есть тройные кавычки. Большие числа можно разделять: `1_000_000`. Значения `null` в TOML нет: если значения нет, ключ просто не пишут.\n\n### Модуль tomllib\nНачиная с Python 3.11, модуль `tomllib` входит в стандартную библиотеку:\n```python\nimport tomllib\n\ntext = \"\"\"\ntitle = \"Магазин\"\nstarted = 2026-01-05\n[server]\nhost = \"localhost\"\nports = [8080, 8443]\n[[users]]\nname = \"Анна\"\n[[users]]\nname = \"Олег\"\n\"\"\"\nconfig = tomllib.loads(text)\nprint(config[\"server\"][\"ports\"][0])             # 8080\nprint([user[\"name\"] for user in config[\"users\"]])     # ['Анна', 'Олег']\nprint(repr(config[\"started\"]))                  # datetime.date(2026, 1, 5)\n```\nДля файла есть `tomllib.load()`. Файл открывают в **двоичном** режиме `\"rb\"`: модуль сам следит за кодировкой UTF-8. С обычным `\"r\"` будет ошибка `TypeError`.\n```python\nimport tomllib\n\nwith open(\"app.toml\", \"w\", encoding=\"utf-8\") as f:\n    f.write('name = \"shop\"\\nname = \"bar\"\\n')\nwith open(\"app.toml\", \"rb\") as f:\n    try:\n        tomllib.load(f)\n    except tomllib.TOMLDecodeError as e:\n        print(e)          # Cannot overwrite a value (at line 2, column 13)\n```\nПовтор ключа в TOML — ошибка, и это хорошо: опечатка не пройдёт незаметно.\n\nЗаписывать TOML модуль **не умеет**. Для записи ставят `tomli-w`, а если нужно изменить файл и сохранить комментарии — `tomlkit`.\n\n## INI\n**INI** — старый и очень простой формат: разделы в квадратных скобках и пары внутри них.\n```text\n[DEFAULT]\ntimeout = 30\n\n[database]\nhost = localhost\nport = 5432\n; это комментарий, и строка с решёткой тоже\ndebug = yes\n\n[cache]\ntimeout = 5\n```\nВложенности и списков нет, строки пишут без кавычек. Единого стандарта тоже нет: разные программы понимают мелочи по-своему. INI встречается в настройках `tox`, `mypy`, `systemd` и старых программах.\n\n### Модуль configparser\n```python\nimport configparser\n\ntext = \"\"\"\n[DEFAULT]\ntimeout = 30\n[database]\nHost = localhost\nport = 5432\ndebug = yes\n\"\"\"\nconfig = configparser.ConfigParser()\nconfig.read_string(text)\ndb = config[\"database\"]\nprint(config.sections())                  # ['database']\nprint(repr(db[\"port\"]))                   # '5432'\nprint(db.getint(\"port\"))                  # 5432\nprint(db.getboolean(\"debug\"))             # True\nprint(db[\"timeout\"])                      # 30\nprint(db.get(\"user\", \"admin\"))            # admin\nprint(list(db))                           # ['host', 'port', 'debug', 'timeout']\n```\nЧто здесь важно:\n- **все значения — строки**. Для других типов есть `getint()`, `getfloat()` и `getboolean()`;\n- `getboolean` понимает `yes/no`, `on/off`, `true/false`, `1/0`, на прочее отвечает `ValueError`;\n- раздел `DEFAULT` особый: его значения видны во всех разделах, а в `sections()` его нет;\n- имена ключей приводятся к маленьким буквам: `Host` стал `host`. Отключить это можно строкой `config.optionxform = str` до чтения;\n- у раздела можно спросить запасное значение: `db.get(\"user\", \"admin\")`.\n\nФайл читают методом `config.read(\"app.ini\", encoding=\"utf-8\")`. Будьте внимательны: если файла нет, ошибки **не будет**. Метод возвращает список прочитанных файлов — проверьте, что он не пустой.\n\nЗапись выполняет метод `write()`, он принимает открытый файл:\n```python\nimport configparser\nimport sys\n\nconfig = configparser.ConfigParser()\nconfig[\"server\"] = {\"host\": \"localhost\", \"port\": \"8080\"}\nconfig[\"server\"][\"debug\"] = \"no\"\nconfig.write(sys.stdout)\n# [server]\n# host = localhost\n# port = 8080\n# debug = no\n```\nПрисваивать можно только строки: `config[\"server\"][\"port\"] = 8080` вызовет `TypeError`. Комментарии при записи теряются.\n\n### Ловушка со знаком процента\nПо умолчанию `%(имя)s` внутри значения заменяется значением другого ключа, а одинокий `%` считается ошибкой. Пароль `50%off` сломает чтение. Если подстановка не нужна, отключите её: `ConfigParser(interpolation=None)`.\n\n## Файлы .env\n**Переменные окружения** — это пары «имя — значение», которые операционная система передаёт программе при запуске. В Python они лежат в словаре `os.environ`, и значения там **всегда строки**. Так на серверах передают пароли и ключи: они не попадают в код.\n\nНа своём компьютере задавать десяток переменных руками неудобно, поэтому их складывают в файл `.env`:\n```text\n# настройки для разработки\nDATABASE_URL=postgresql://localhost/shop\nSECRET_KEY=\"не-настоящий-ключ\"\nDEBUG=true\n```\nПравила: имя большими буквами, знак равенства **без пробелов**, по одной паре в строке. Стандарта у формата нет. Обычно файл читает библиотека `python-dotenv`:\n```python\nimport os\nfrom dotenv import load_dotenv\n\nwith open(\".env\", \"w\", encoding=\"utf-8\") as f:\n    f.write('DEBUG=true\\nSHOP_CITY=\"Казань\"\\n')\nos.environ[\"DEBUG\"] = \"false\"        # эта переменная уже была задана\nload_dotenv(\".env\")\nprint(os.environ[\"SHOP_CITY\"])       # Казань\nprint(os.environ[\"DEBUG\"])           # false\nprint(os.getenv(\"NO_SUCH_NAME\", \"запасное\"))    # запасное\n```\n`load_dotenv` не заменяет уже заданные переменные: настоящее окружение важнее файла.\n\n### Ловушка с логическими значениями\n```python\nprint(bool(\"false\"))                              # True: строка не пустая\nprint(\"false\".lower() in (\"1\", \"true\", \"yes\"))    # False: правильная проверка\n```\n\n### Безопасность\n- Добавьте `.env` в `.gitignore`. Рядом положите `.env.example` с именами переменных, но без настоящих значений.\n- Если секрет попал в Git, недостаточно удалить файл: он остался в истории. Секрет нужно **заменить**.\n- Не печатайте все настройки в журнал. Секреты прячьте: `SECRET_KEY=***`.\n\n## Порядок источников настроек\nНастройка может встретиться сразу в нескольких местах. Договорились, что более «близкий к запуску» источник важнее. Обычный порядок от слабого к сильному:\n- значения по умолчанию в коде;\n- файл конфигурации;\n- файл `.env`;\n- переменные окружения;\n- параметры командной строки.\n\nКаждый следующий перекрывает предыдущий. Так файл хранит общие настройки, а на одном сервере порт меняют одной переменной, не трогая файл.\n\nУдобнее всего собрать это через `ChainMap`: он ищет ключ в словарях по очереди, поэтому самый важный ставят **первым**.\n```python\nfrom collections import ChainMap\n\ndefaults = {\"host\": \"localhost\", \"port\": \"8000\", \"debug\": \"false\"}\nfrom_file = {\"port\": \"8080\"}\nfrom_env = {\"debug\": \"true\"}\nsettings = ChainMap(from_env, from_file, defaults)\nprint(settings[\"debug\"], settings[\"port\"], settings[\"host\"])    # true 8080 localhost\n```\n\nЕсли настройки вложенные, простое перекрытие потеряет часть данных: словарь `server` из второго файла целиком заменит первый. Нужно **глубокое слияние**: когда с обеих сторон словари, сливаем их внутри, иначе берём новое значение.\n```python\ndef merge(base, extra):\n    result = dict(base)\n    for key, value in extra.items():\n        if isinstance(value, dict) and isinstance(result.get(key), dict):\n            result[key] = merge(result[key], value)\n        else:\n            result[key] = value\n    return result\n\nbase = {\"server\": {\"host\": \"a\", \"port\": 80}}\nextra = {\"server\": {\"port\": 443}}\nprint({**base, **extra})      # {'server': {'port': 443}}\nprint(merge(base, extra))     # {'server': {'host': 'a', 'port': 443}}\n```\n\n## Работа с конфигурациями в программе\nХорошая программа читает настройки **один раз при запуске**, проверяет их и складывает в объект с понятными полями. Если что-то не так, она сразу останавливается с ясным сообщением, а не падает через час в случайном месте.\n```python\nfrom dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass Settings:\n    host: str\n    port: int\n    debug: bool\n\ndef load(raw):\n    port = int(raw.get(\"port\", \"8000\"))\n    if not 1 <= port <= 65535:\n        raise ValueError(f\"port: {port} вне диапазона 1-65535\")\n    debug = raw.get(\"debug\", \"false\").lower() in (\"1\", \"true\", \"yes\", \"on\")\n    return Settings(raw.get(\"host\", \"localhost\"), port, debug)\n\nprint(load({\"port\": \"8080\", \"debug\": \"Yes\"}))\n# Settings(host='localhost', port=8080, debug=True)\ntry:\n    load({\"port\": \"99999\"})\nexcept ValueError as e:\n    print(e)          # port: 99999 вне диапазона 1-65535\n```\nПараметр `frozen=True` запрещает менять настройки после загрузки. Остальной код получает готовый объект и не знает, откуда пришли значения.\n\nКакой формат выбрать:\n- новый проект на Python — TOML;\n- секреты и то, что отличается на каждом сервере, — переменные окружения и `.env`;\n- этого требует готовая программа (Docker Compose, Kubernetes) — YAML;\n- поддержка старых файлов — INI.\n\n### Как прочитать весь ввод в задачах\nВ задачах этого урока файл приходит на вход программы целиком. Прочитать его одной строкой текста поможет `sys.stdin.read()`: он забирает всё до конца, вместе с переводами строк.\n\n## Итоги\n- Настройки живут отдельно от кода, секреты — отдельно от Git.\n- TOML: типы явные, `[таблица]`, `[[список таблиц]]`; читает `tomllib`, файл открываем в режиме `\"rb\"`.\n- INI: разделы и строки; `getint`, `getboolean`, особый раздел `DEFAULT`.\n- `.env` и `os.environ` дают только строки; `bool(\"false\")` — это `True`.\n- Порядок: по умолчанию, файл, `.env`, окружение, командная строка.\n- Настройки проверяют один раз при запуске.",
  "tasks": [
   {
    "q": "Прочитайте описание проекта в формате TOML.\n\nВходные данные:\nВесь ввод — документ TOML. В нём есть таблица project с ключами name и version (строки) и, возможно, dependencies (список строк).\n\nВыходные данные:\nПервая строка — имя и версия через пробел. Вторая — «Зависимостей: k», где k — длина списка dependencies (0, если его нет).",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport tomllib\n\nproject = tomllib.loads(sys.stdin.read())[\"project\"]\nprint(project[\"name\"], project[\"version\"])\nprint(f\"Зависимостей: {len(project.get('dependencies', []))}\")",
    "method": "Документ занимает несколько строк, поэтому читаем весь ввод через sys.stdin.read(). Для строки вызываем loads. Необязательный ключ берём методом get с пустым списком.",
    "tests": [
     {
      "input": "[project]\nname = \"shop\"\nversion = \"1.10\"\ndependencies = [\"flask\", \"pyyaml>=6\"]",
      "expected": "shop 1.10\nЗависимостей: 2"
     },
     {
      "input": "# без зависимостей\n[project]\nversion = '0.1'\nname = \"демо\"",
      "expected": "демо 0.1\nЗависимостей: 0"
     },
     {
      "input": "[tool.x]\nname = \"другое\"\n[project]\nname = \"a\"\nversion = \"2\"\ndependencies = [\n  \"b\", # комментарий\n]",
      "expected": "a 2\nЗависимостей: 1"
     }
    ]
   },
   {
    "q": "Напишите файл настроек в формате TOML.\n\nЧто нужно написать:\nКлюч верхнего уровня debug со значением «ложь». Таблица с заголовком [server] и ключами host (строка localhost) и port (число 8080). Список таблиц с заголовками [[users]] из двух элементов, в каждом один ключ name: сначала anna, затем oleg.",
    "lang": "text",
    "starter": "",
    "solution": "debug = false\n\n[server]\nhost = \"localhost\"\nport = 8080\n\n[[users]]\nname = \"anna\"\n\n[[users]]\nname = \"oleg\"",
    "method": "Ключ debug должен стоять до первого заголовка, иначе он попадёт в таблицу. Строки в TOML всегда в кавычках, числа и false — без них. Каждый заголовок [[users]] начинает новый элемент списка.",
    "tests": [
     {
      "check": "/^debug\\s*=\\s*false\\s*(#.*)?$/m.test(code.split(/^\\s*\\[/m)[0])",
      "label": "debug = false стоит до первой таблицы"
     },
     {
      "check": "(() => { const s = (code.split(/^\\s*\\[server\\]\\s*(?:#.*)?$/m)[1] || \"\").split(/^\\s*\\[/m)[0]; return /^\\s*host\\s*=\\s*([\"'])localhost\\1/m.test(s) && /^\\s*port\\s*=\\s*8080\\s*(#.*)?$/m.test(s); })()",
      "label": "Таблица server: host — строка, port — число"
     },
     {
      "check": "(() => { const u = code.split(/^\\s*\\[\\[users\\]\\]\\s*(?:#.*)?$/m).slice(1).map((x) => (x.split(/^\\s*\\[/m)[0].match(/^\\s*name\\s*=\\s*([\"'])(.*?)\\1/m) || [])[2]); return u.length === 2 && u[0] === \"anna\" && u[1] === \"oleg\"; })()",
      "label": "Список users из двух таблиц: anna, oleg"
     }
    ]
   },
   {
    "q": "Ответьте на запросы к файлу INI.\n\nВходные данные:\nСначала строки файла INI, затем строка =====, затем запросы до конца ввода (от 1 до 20), по одному в строке: раздел и ключ через пробел. В файле может быть раздел DEFAULT.\n\nВыходные данные:\nДля каждого запроса строка со значением. Если нет раздела — «нет раздела», если в разделе нет ключа (и в DEFAULT его тоже нет) — «нет ключа».",
    "lang": "python",
    "starter": "",
    "solution": "import configparser\nimport sys\n\ntext, queries = sys.stdin.read().split(\"\\n=====\\n\")\nconfig = configparser.ConfigParser(interpolation=None)\nconfig.read_string(text)\nfor query in queries.split(\"\\n\"):\n    if not query:\n        continue\n    section, key = query.split()\n    if section not in config:\n        print(\"нет раздела\")\n    else:\n        print(config[section].get(key, \"нет ключа\"))",
    "method": "Весь ввод делим на файл и запросы по строке-разделителю. Значения из DEFAULT configparser подставляет сам. Параметр interpolation=None нужен, чтобы знак процента в значении не вызвал ошибку. Регистр ключа неважен: библиотека приводит его к маленьким буквам.",
    "tests": [
     {
      "input": "[DEFAULT]\ntimeout = 30\n[db]\nHost = localhost\n[cache]\ntimeout = 5\n=====\ndb host\ndb timeout\ncache timeout\nweb port",
      "expected": "localhost\n30\n5\nнет раздела"
     },
     {
      "input": "[auth]\npassword = 50%off\n=====\nauth password\nauth login",
      "expected": "50%off\nнет ключа"
     },
     {
      "input": "[a]\nx = 1\ny = два слова\n=====\na y",
      "expected": "два слова"
     }
    ]
   },
   {
    "q": "Напишите свой разбор файла .env.\n\nВходные данные:\nВесь ввод — файл. Пустые строки и строки, начинающиеся с решётки, пропускаются. Остальные имеют вид ИМЯ=значение, иногда со словом export и пробелом в начале. Значение может быть целиком в одинарных или двойных кавычках. В значении могут быть знаки равенства.\n\nВыходные данные:\nДля каждой переменной строка «ИМЯ -> [значение]» без кавычек, в порядке первого появления. Если имя повторяется, берётся последнее значение.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\n\nvalues = {}\nfor line in sys.stdin.read().split(\"\\n\"):\n    line = line.strip()\n    if not line or line.startswith(\"#\"):\n        continue\n    line = line.removeprefix(\"export \")\n    name, _, value = line.partition(\"=\")\n    if len(value) >= 2 and value[0] == value[-1] and value[0] in \"\\\"'\":\n        value = value[1:-1]\n    values[name] = value\nfor name, value in values.items():\n    print(f\"{name} -> [{value}]\")",
    "method": "partition делит по первому знаку равенства, поэтому адреса с параметрами не ломаются. Кавычки снимаем только парой, если первый и последний знаки одинаковые. Словарь помнит порядок первого появления ключа, а присваивание меняет лишь значение. Метод removeprefix убирает указанное начало строки, если оно есть.",
    "tests": [
     {
      "input": "# база\nDATABASE_URL=postgresql://localhost/shop?a=1\nexport SECRET=\"два слова\"",
      "expected": "DATABASE_URL -> [postgresql://localhost/shop?a=1]\nSECRET -> [два слова]"
     },
     {
      "input": "A=1\nB=\nA='2'",
      "expected": "A -> [2]\nB -> []"
     },
     {
      "input": "NAME=\"О'Коннор\"\n\nQ=\"",
      "expected": "NAME -> [О'Коннор]\nQ -> [\"]"
     }
    ]
   },
   {
    "q": "Правильно прочитайте логические переменные окружения.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). В следующих n строках — пары ИМЯ=значение.\n\nВыходные данные:\nДля каждой пары строка «ИМЯ: включено», «ИМЯ: выключено» или «ИМЯ: ошибка». Включено — 1, true, yes, on. Выключено — 0, false, no, off или пустое значение. Регистр букв и пробелы по краям значения не важны.",
    "lang": "python",
    "starter": "",
    "solution": "ON = {\"1\", \"true\", \"yes\", \"on\"}\nOFF = {\"0\", \"false\", \"no\", \"off\", \"\"}\nfor _ in range(int(input())):\n    name, _, value = input().partition(\"=\")\n    value = value.strip().lower()\n    if value in ON:\n        print(f\"{name}: включено\")\n    elif value in OFF:\n        print(f\"{name}: выключено\")\n    else:\n        print(f\"{name}: ошибка\")",
    "method": "bool(value) здесь не годится: любая непустая строка, даже false, даст True. Сравниваем с двумя наборами слов. Непонятное значение лучше назвать ошибкой, чем молча считать выключенным.",
    "tests": [
     {
      "input": "3\nDEBUG=True\nCACHE=off\nMAIL=maybe",
      "expected": "DEBUG: включено\nCACHE: выключено\nMAIL: ошибка"
     },
     {
      "input": "2\nA=\nB= YES",
      "expected": "A: выключено\nB: включено"
     },
     {
      "input": "2\nX=0\nY=2",
      "expected": "X: выключено\nY: ошибка"
     }
    ]
   },
   {
    "q": "Соедините настройки из нескольких источников и покажите, откуда взято каждое значение.\n\nВходные данные:\nЧетыре строки. Каждая — JSON-объект со строковыми значениями (может быть пустым). Порядок: значения по умолчанию, файл, переменные окружения, командная строка. Каждый следующий источник важнее предыдущего.\n\nВыходные данные:\nДля каждого ключа по алфавиту строка «ключ=значение (источник)». Источники называются default, file, env, cli.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nresult = {}\nfor source in [\"default\", \"file\", \"env\", \"cli\"]:\n    for key, value in json.loads(input()).items():\n        result[key] = (value, source)\nfor key in sorted(result):\n    value, source = result[key]\n    print(f\"{key}={value} ({source})\")",
    "method": "Идём от слабого источника к сильному, и каждый следующий просто перезаписывает значение вместе с именем источника. ChainMap дал бы те же значения, но не сказал бы, откуда они. Такой вывод очень помогает понять, почему программа взяла «не тот» порт.",
    "tests": [
     {
      "input": "{\"host\": \"localhost\", \"port\": \"8000\", \"debug\": \"false\"}\n{\"port\": \"8080\"}\n{\"debug\": \"true\", \"port\": \"9000\"}\n{\"port\": \"5000\"}",
      "expected": "debug=true (env)\nhost=localhost (default)\nport=5000 (cli)"
     },
     {
      "input": "{\"a\": \"1\"}\n{}\n{}\n{}",
      "expected": "a=1 (default)"
     },
     {
      "input": "{}\n{\"b\": \"2\", \"a\": \"1\"}\n{\"a\": \"\"}\n{}",
      "expected": "a= (env)\nb=2 (file)"
     }
    ]
   },
   {
    "q": "Измените значение в файле INI и выведите новый файл.\n\nВходные данные:\nПервая строка — раздел, ключ и новое значение через пробел (значение без пробелов). Остальной ввод — файл INI без раздела DEFAULT. Если раздела нет, его нужно создать; если нет ключа — добавить.\n\nВыходные данные:\nИзменённый файл в том виде, в каком его пишет configparser (пустая строка в конце роли не играет). Регистр букв в именах ключей должен сохраниться.",
    "lang": "python",
    "starter": "",
    "solution": "import configparser\nimport sys\n\nsection, key, value = input().split()\nconfig = configparser.ConfigParser(interpolation=None)\nconfig.optionxform = str\nconfig.read_string(sys.stdin.read())\nif section not in config:\n    config[section] = {}\nconfig[section][key] = value\nconfig.write(sys.stdout)",
    "method": "Строка config.optionxform = str до чтения отключает приведение ключей к маленьким буквам. После input() метод read() заберёт остальной ввод. Вместо файла в write можно передать sys.stdout: он тоже умеет принимать текст.",
    "tests": [
     {
      "input": "server Port 9000\n[server]\nHost=localhost\nPort=8080\n[db]\nname=shop",
      "expected": "[server]\nHost = localhost\nPort = 9000\n\n[db]\nname = shop"
     },
     {
      "input": "cache size 10\n[server]\nhost = a",
      "expected": "[server]\nhost = a\n\n[cache]\nsize = 10"
     },
     {
      "input": "a c 3\n[a]\nb: 2",
      "expected": "[a]\nb = 2\nc = 3"
     }
    ]
   },
   {
    "q": "Превратите настройки TOML в переменные окружения.\n\nВходные данные:\nВесь ввод — документ TOML. Значения: строки, целые числа, логические и вложенные таблицы. Списков нет.\n\nВыходные данные:\nДля каждого значения строка ИМЯ=значение, отсортированные по имени. Имя — путь из ключей большими буквами, части соединены двумя подчёркиваниями. Логические значения записываются как true и false.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport tomllib\n\ndef flatten(data, prefix):\n    for key, value in data.items():\n        name = prefix + key.upper()\n        if isinstance(value, dict):\n            yield from flatten(value, name + \"__\")\n        elif isinstance(value, bool):\n            yield name, \"true\" if value else \"false\"\n        else:\n            yield name, str(value)\n\nfor name, value in sorted(flatten(tomllib.loads(sys.stdin.read()), \"\")):\n    print(f\"{name}={value}\")",
    "method": "Генератор обходит словари рекурсивно, накапливая начало имени. Два подчёркивания отделяют уровни, потому что одно часто встречается внутри самих имён, как в max_size. Логические значения обрабатываем отдельно: str(True) дал бы True с большой буквы.",
    "tests": [
     {
      "input": "debug = true\n[server]\nport = 8080\n[server.limits]\nmax_size = 1_000",
      "expected": "DEBUG=true\nSERVER__LIMITS__MAX_SIZE=1000\nSERVER__PORT=8080"
     },
     {
      "input": "[db]\nurl = \"postgresql://localhost/shop\"\necho = false",
      "expected": "DB__ECHO=false\nDB__URL=postgresql://localhost/shop"
     },
     {
      "input": "b.c = 1\na = 'x'",
      "expected": "A=x\nB__C=1"
     }
    ]
   },
   {
    "q": "Загрузите настройки в проверенный объект и безопасно их покажите.\n\nВходные данные:\nВесь ввод — документ TOML с возможными ключами верхнего уровня: host (по умолчанию localhost), port (по умолчанию 8000), secret (обязательный).\n\nВыходные данные:\nЕсли документ не разбирается — «Ошибка в файле». Если есть ошибки в значениях, выведите их в таком порядке: «host: нужна строка», «port: нужно целое число от 1 до 65535», «secret: нужна строка не короче 8 символов» (в том числе если ключа нет). Затем для каждого лишнего ключа по алфавиту — «неизвестный ключ: имя». Если ошибок нет, выведите три строки: host=…, port=… и secret=***",
    "lang": "python",
    "starter": "",
    "solution": "import sys\nimport tomllib\nfrom dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass Settings:\n    host: str\n    port: int\n    secret: str\n\ndef load(raw):\n    host = raw.get(\"host\", \"localhost\")\n    port = raw.get(\"port\", 8000)\n    secret = raw.get(\"secret\")\n    errors = []\n    if not isinstance(host, str):\n        errors.append(\"host: нужна строка\")\n    if not isinstance(port, int) or isinstance(port, bool) or not 1 <= port <= 65535:\n        errors.append(\"port: нужно целое число от 1 до 65535\")\n    if not isinstance(secret, str) or len(secret) < 8:\n        errors.append(\"secret: нужна строка не короче 8 символов\")\n    for key in sorted(set(raw) - {\"host\", \"port\", \"secret\"}):\n        errors.append(f\"неизвестный ключ: {key}\")\n    if errors:\n        raise ValueError(\"\\n\".join(errors))\n    return Settings(host, port, secret)\n\ntry:\n    settings = load(tomllib.loads(sys.stdin.read()))\n    print(f\"host={settings.host}\\nport={settings.port}\\nsecret=***\")\nexcept tomllib.TOMLDecodeError:\n    print(\"Ошибка в файле\")\nexcept ValueError as e:\n    print(e)",
    "method": "Собираем все ошибки сразу, а неизвестные ключи тоже считаем ошибкой: так ловятся опечатки вроде prot. TOMLDecodeError — разновидность ValueError, поэтому его ветка except стоит первой. Сам секрет в вывод не попадает.",
    "tests": [
     {
      "input": "port = 8080\nsecret = \"очень-секретно\"",
      "expected": "host=localhost\nport=8080\nsecret=***"
     },
     {
      "input": "prot = 8080\nhost = 5\nport = \"80\"",
      "expected": "host: нужна строка\nport: нужно целое число от 1 до 65535\nsecret: нужна строка не короче 8 символов\nнеизвестный ключ: prot"
     },
     {
      "input": "host = localhost",
      "expected": "Ошибка в файле"
     }
    ]
   },
   {
    "q": "Выполните глубокое слияние двух файлов TOML: общего и местного.\n\nВходные данные:\nДва документа TOML, разделённые строкой =====. Второй важнее первого.\n\nВыходные данные:\nОдна строка — результат в формате JSON (json.dumps с ensure_ascii=False и sort_keys=True). Если ключ в обоих файлах — таблица, таблицы сливаются внутри. Во всех остальных случаях, в том числе для списков, берётся значение из второго файла.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport sys\nimport tomllib\n\ndef merge(base, extra):\n    result = dict(base)\n    for key, value in extra.items():\n        if isinstance(value, dict) and isinstance(result.get(key), dict):\n            result[key] = merge(result[key], value)\n        else:\n            result[key] = value\n    return result\n\nfirst, second = sys.stdin.read().split(\"\\n=====\\n\")\nprint(json.dumps(merge(tomllib.loads(first), tomllib.loads(second)), ensure_ascii=False, sort_keys=True))",
    "method": "Рекурсия нужна только тогда, когда с обеих сторон словари. Обычное объединение {**a, **b} потеряло бы host в первом тесте. Копия dict(base) защищает исходные данные от изменения.",
    "tests": [
     {
      "input": "debug = false\n[server]\nhost = \"localhost\"\nport = 80\n=====\n[server]\nport = 443",
      "expected": "{\"debug\": false, \"server\": {\"host\": \"localhost\", \"port\": 443}}"
     },
     {
      "input": "tags = [1, 2]\n[a.b]\nx = 1\n[a.c]\ny = 1\n=====\ntags = [3]\n[a.b]\nz = 2",
      "expected": "{\"a\": {\"b\": {\"x\": 1, \"z\": 2}, \"c\": {\"y\": 1}}, \"tags\": [3]}"
     },
     {
      "input": "[db]\nname = \"shop\"\n=====\ndb = \"нет\"",
      "expected": "{\"db\": \"нет\"}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Зачем хранить настройки отдельно от кода?",
    "o": [
     "Один и тот же код работает в разных местах, а пароли не попадают в Git",
     "Программа так всегда работает быстрее",
     "Python не умеет хранить числа внутри кода",
     "Так файл с кодом быстрее открывается"
    ],
    "a": 0,
    "e": "Меняются только настройки, а код остаётся одним и тем же на всех компьютерах."
   },
   {
    "q": "Как открыть файл для tomllib.load()?",
    "o": [
     "open(\"a.toml\", \"rb\")",
     "open(\"a.toml\", \"r\")",
     "open(\"a.toml\", \"w\")",
     "Открывать не нужно, хватит имени файла"
    ],
    "a": 0,
    "e": "Модуль требует двоичный режим и сам разбирает UTF-8."
   },
   {
    "q": "Что означает [[users]] в TOML?",
    "o": [
     "Таблица внутри таблицы users",
     "Комментарий с именем users",
     "Ссылка на таблицу users",
     "Очередной элемент списка таблиц users"
    ],
    "a": 3,
    "e": "Каждый заголовок в двойных скобках добавляет в список новый словарь."
   },
   {
    "q": "Ключ верхнего уровня дописали в конец файла TOML после [server]. Куда он попадёт?",
    "o": [
     "На верхний уровень",
     "Будет ошибка разбора",
     "В таблицу server",
     "В отдельную безымянную таблицу"
    ],
    "a": 2,
    "e": "Все пары относятся к последнему заголовку, поэтому общие ключи пишут в начале файла."
   },
   {
    "q": "Какого типа значение config[\"db\"][\"port\"] после чтения INI?",
    "o": [
     "int",
     "str",
     "float",
     "Зависит от записи в файле"
    ],
    "a": 1,
    "e": "В INI всё хранится строками. Число даёт config[\"db\"].getint(\"port\")."
   },
   {
    "q": "Что сделает configparser, если файла, переданного в read(), нет?",
    "o": [
     "Молча продолжит, вернув список без этого файла",
     "Создаст этот файл",
     "Вызовет FileNotFoundError",
     "Завершит программу"
    ],
    "a": 0,
    "e": "Поэтому проверяйте список, который возвращает read()."
   },
   {
    "q": "Чему равно bool(\"false\")?",
    "o": [
     "True",
     "False",
     "None",
     "Будет ошибка ValueError"
    ],
    "a": 0,
    "e": "Любая непустая строка истинна. Значение нужно сравнить со словами true, yes, 1."
   },
   {
    "q": "Файл .env с настоящим паролем попал в Git. Что делать?",
    "o": [
     "Сменить пароль и добавить .env в .gitignore",
     "Удалить файл в следующем коммите, этого хватит",
     "Переименовать файл",
     "Ничего, если репозиторий закрытый"
    ],
    "a": 0,
    "e": "Файл остаётся в истории, поэтому старый пароль считается раскрытым."
   },
   {
    "q": "Порт задан в файле и в переменной окружения. Какой обычно победит?",
    "o": [
     "Из файла",
     "Больший из двух",
     "Программа сообщит об ошибке",
     "Из переменной окружения"
    ],
    "a": 3,
    "e": "Источник, который ближе к запуску, важнее: по умолчанию, файл, .env, окружение, командная строка."
   },
   {
    "q": "Что неверно в записи {**base, **extra} для вложенных настроек?",
    "o": [
     "Вложенный словарь из extra целиком заменит словарь из base",
     "Она меняет исходные словари",
     "Она сортирует ключи",
     "Она работает только для строк"
    ],
    "a": 0,
    "e": "Чтобы дополнить вложенные словари, нужно глубокое слияние."
   }
  ]
 }
]);
