addLessons("django", [
 {
  "id": "dj-1-5",
  "body": "## Django ORM: запросы без SQL\nТаблица готова, пора с ней работать. **ORM** (Object-Relational Mapping) переводит код на Python в SQL. Вы пишете `Book.objects.filter(price__lt=200)`, Django составляет `SELECT ... WHERE price < 200` и возвращает готовые объекты `Book`.\n\nЗачем это нужно, если вы уже знаете SQL:\n- один и тот же код работает с SQLite, PostgreSQL и MySQL;\n- значения передаются отдельно от запроса, поэтому SQL-инъекции не страшны;\n- результат — обычные объекты с методами, а не строки таблицы.\n\nSQL при этом не забывайте: понимая, какой запрос получится, вы пишете быстрый код.\n\nВсе примеры ниже выполнены в консоли `python manage.py shell` с моделью `Book` из прошлого урока. Она сама импортирует модели. В файле проекта понадобится строка `from books.models import Book`.\n\n## Менеджер objects и создание записей\nУ каждой модели есть **менеджер** `objects` — вход ко всем запросам. Добавим первую книгу:\n```python\n>>> book = Book.objects.create(title=\"Вий\", author=\"Н. Гоголь\", genre=\"story\", price=150, pages=96)\n>>> book.pk\n1\n```\nМетод `create()` создаёт объект и сразу сохраняет. Это то же самое, что `Book(...)` и `save()`. Много записей выгоднее добавить одним запросом через `bulk_create()`:\n```python\n>>> new_books = Book.objects.bulk_create([\n...     Book(title=\"Мастер и Маргарита\", author=\"М. Булгаков\", genre=\"novel\", price=450, pages=480),\n...     Book(title=\"Идиот\", author=\"Ф. Достоевский\", genre=\"novel\", price=390, pages=640),\n...     Book(title=\"Нос\", author=\"Н. Гоголь\", genre=\"story\", price=120, pages=64, in_stock=False),\n...     Book(title=\"Мцыри\", author=\"М. Лермонтов\", genre=\"poem\", price=90, pages=48),\n...     Book(title=\"Демон\", author=\"М. Лермонтов\", genre=\"poem\", price=110),\n... ])\n>>> Book.objects.count()\n6\n```\nУ «Демона» число страниц не указано, в базе там `NULL`. Это пригодится дальше.\n\n## QuerySet: набор записей\nБольшинство методов возвращает **QuerySet** — описание запроса и его результат:\n```python\n>>> Book.objects.all()\n<QuerySet [<Book: Вий (Н. Гоголь)>, <Book: Демон (М. Лермонтов)>, <Book: Идиот (Ф. Достоевский)>, <Book: Мастер и Маргарита (М. Булгаков)>, <Book: Мцыри (М. Лермонтов)>, <Book: Нос (Н. Гоголь)>]>\n```\nКниги идут по алфавиту: сработала настройка `ordering = [\"title\"]` из `Meta`. QuerySet перебирают циклом, как список:\n```python\n>>> for book in Book.objects.all():\n...     if book.price > 300:\n...         print(book.title, book.price)\nИдиот 390.00\nМастер и Маргарита 450.00\n```\nТак писать можно, но не нужно: из базы придут все книги, а лишние отбросит Python. При ста тысячах книг страница зависнет. Отбор — работа базы, и для него есть `filter()`.\n\n## filter, exclude и get\n### filter — оставить подходящие\n```python\n>>> Book.objects.filter(author=\"Н. Гоголь\")\n<QuerySet [<Book: Вий (Н. Гоголь)>, <Book: Нос (Н. Гоголь)>]>\n>>> Book.objects.filter(author=\"Н. Гоголь\", in_stock=True)\n<QuerySet [<Book: Вий (Н. Гоголь)>]>\n```\nУсловия через запятую соединяются словом **AND**: должны выполниться все. Если ничего не нашлось, вернётся пустой QuerySet, а не ошибка.\n\n### exclude — убрать подходящие\n```python\n>>> Book.objects.exclude(genre=\"novel\").filter(price__lt=120)\n<QuerySet [<Book: Демон (М. Лермонтов)>, <Book: Мцыри (М. Лермонтов)>]>\n```\nМетоды можно соединять цепочкой. Каждый возвращает **новый** QuerySet, а прежний не меняется. Поэтому результат нужно сохранить: `books = books.filter(...)`. Отдельная строка `books.filter(...)` ничего не изменит.\n\n### get — ровно одна запись\nМетод `get()` возвращает сам объект, а не набор:\n```python\n>>> Book.objects.get(pk=1)\n<Book: Вий (Н. Гоголь)>\n```\nОн требует, чтобы запись была **ровно одна**, иначе возникает исключение:\n```python\n>>> try:\n...     Book.objects.get(title=\"Ревизор\")\n... except Book.DoesNotExist:\n...     print(\"Такой книги нет\")\nТакой книги нет\n>>> try:\n...     Book.objects.get(author=\"Н. Гоголь\")\n... except Book.MultipleObjectsReturned as error:\n...     print(error)\nget() returned more than one Book -- it returned 2!\n```\nПоэтому `get()` используют с уникальными полями, чаще всего с `pk`. Если запись может отсутствовать, удобен `first()`: он вернёт первую запись или `None`.\n\nВ представлении вместо `try` пишут готовую функцию. Она сама покажет страницу 404:\n```python\nfrom django.shortcuts import get_object_or_404, render\n\nfrom .models import Book\n\n\ndef book_detail(request, book_id):\n    book = get_object_or_404(Book, pk=book_id)\n    return render(request, \"books/book_detail.html\", {\"book\": book})\n```\n\n## Поиск по полям\nЗнаки `<` и `>` в параметрах написать нельзя, поэтому сравнение указывают **после двух подчёркиваний**: `price__lt=200`. Такие окончания называют lookups.\n### Числа и даты\n- `price__gt`, `price__gte` — больше; больше или равно;\n- `price__lt`, `price__lte` — меньше; меньше или равно;\n- `price__range=(100, 200)` — от 100 до 200, обе границы входят;\n- `created_at__year=2027`, `created_at__month=3`, `created_at__date=...` — часть даты.\n\n### Текст\n- `title__contains=\"ас\"` — содержит; `title__icontains` — содержит без учёта регистра;\n- `title__startswith`, `title__endswith` — начинается и заканчивается, с буквой `i` впереди (`istartswith`) регистр не важен;\n- `title__iexact` — равно без учёта регистра;\n- `title__regex=r\"^М\"` — подходит под регулярное выражение.\n\n### Списки и NULL\n- `genre__in=[\"story\", \"poem\"]` — одно из значений;\n- `pages__isnull=True` — значение не задано. Сравнение `pages=None` означает то же самое.\n\n```python\n>>> Book.objects.filter(price__gte=110, price__lt=200)\n<QuerySet [<Book: Вий (Н. Гоголь)>, <Book: Демон (М. Лермонтов)>, <Book: Нос (Н. Гоголь)>]>\n>>> Book.objects.filter(title__startswith=\"М\", genre__in=[\"poem\", \"story\"])\n<QuerySet [<Book: Мцыри (М. Лермонтов)>]>\n>>> Book.objects.filter(pages__isnull=True)\n<QuerySet [<Book: Демон (М. Лермонтов)>]>\n```\nПомните про `NULL`: в `pages__lt=100` «Демон» не попадёт, ведь его объём неизвестен. Зато `exclude(pages__gte=100)` его оставит.\n\n### Ловушка SQLite и русские буквы\nSQLite умеет не различать регистр **только у латинских букв**. Поэтому поиск без учёта регистра для русского текста здесь не работает:\n```python\n>>> Book.objects.filter(title__icontains=\"вий\").count()\n0\n>>> Book.objects.filter(title__icontains=\"Вий\").count()\n1\n```\nВ PostgreSQL и MySQL обе строки нашли бы книгу. Это не ошибка вашего кода, а ещё одна причина разрабатывать на той же базе, что и на сервере.\n\n## Сортировка и срезы\n```python\n>>> Book.objects.order_by(\"-price\")[:3]\n<QuerySet [<Book: Мастер и Маргарита (М. Булгаков)>, <Book: Идиот (Ф. Достоевский)>, <Book: Вий (Н. Гоголь)>]>\n>>> [book.title for book in Book.objects.order_by(\"author\", \"-price\")]\n['Мастер и Маргарита', 'Демон', 'Мцыри', 'Вий', 'Нос', 'Идиот']\n```\nМинус означает «по убыванию». Второе поле работает, когда первые равны. `order_by()` полностью **заменяет** порядок из `Meta`, а `reverse()` разворачивает текущий.\n\nСрез `[:3]` превращается в `LIMIT 3`, а `[10:20]` — в `LIMIT 10 OFFSET 10`. Отрицательные номера запрещены: вместо `[-1]` берите `last()`. После среза нельзя вызвать `filter()` или `order_by()`, поэтому срез делают последним.\n\n## Ленивость\nQuerySet **ленив**: пока результат не нужен, запроса к базе нет. Проверим. Список `connection.queries` хранит выполненные запросы (только при `DEBUG = True`), а `reset_queries()` его очищает:\n```python\n>>> from django.db import connection, reset_queries\n>>> reset_queries()\n>>> books = Book.objects.filter(genre=\"story\")\n>>> books = books.exclude(in_stock=False).order_by(\"price\")\n>>> len(connection.queries)\n0\n>>> for book in books:\n...     print(book.title)\nВий\n>>> len(connection.queries)\n1\n```\nДве строки подготовки не стоили ничего, а цикл отправил **один** общий запрос. Благодаря этому условия удобно добавлять по одному, через `if`.\n\nЗапрос выполняется, когда вы:\n- перебираете QuerySet в цикле или в шаблоне;\n- вызываете `list()`, `len()`, `bool()` или проверяете `if books`;\n- печатаете его или берёте один элемент: `books[0]`;\n- вызываете `get()`, `first()`, `count()`, `exists()`.\n\n### Кеш результата\nПосле перебора QuerySet запоминает объекты, и второй цикл по **той же переменной** базу не тревожит. Но каждый новый вызов `Book.objects.filter(...)` — новый набор с пустым кешем:\n```python\n>>> reset_queries()\n>>> books = Book.objects.all()\n>>> titles = [book.title for book in books]\n>>> prices = [book.price for book in books]\n>>> len(connection.queries)\n1\n>>> titles = [book.title for book in Book.objects.all()]\n>>> len(connection.queries)\n2\n```\n\n### Что выбрать: count, len, exists\nНужно только число — `count()`: база посчитает сама. Нужно узнать, есть ли хоть одна запись, — `exists()`. Если объекты всё равно понадобятся, переберите набор, а длину узнайте через `len(books)`: второго запроса не будет.\n\n### Посмотреть SQL\n```python\n>>> print(Book.objects.filter(price__lt=100).values(\"title\").query)\nSELECT \"books_book\".\"title\" AS \"title\" FROM \"books_book\" WHERE \"books_book\".\"price\" < 100 ORDER BY 1 ASC\n```\nЗапись `ORDER BY 1` значит «по первому столбцу», то есть по названию. Это главный инструмент, если результат непонятен. Текст нужен только для чтения: кавычек вокруг строк в нём нет.\n\n## Только нужные поля\n```python\n>>> Book.objects.filter(genre=\"poem\").values(\"title\", \"price\")\n<QuerySet [{'title': 'Демон', 'price': Decimal('110.00')}, {'title': 'Мцыри', 'price': Decimal('90.00')}]>\n>>> Book.objects.filter(genre=\"poem\").values_list(\"title\", flat=True)\n<QuerySet ['Демон', 'Мцыри']>\n>>> Book.objects.order_by(\"genre\").values_list(\"genre\", flat=True).distinct()\n<QuerySet ['novel', 'poem', 'story']>\n```\n`values()` даёт словари, `values_list()` — кортежи, а с `flat=True` и одним полем — сами значения. `distinct()` убирает повторы. Перед ним задайте сортировку по тому же полю: иначе в запрос попадёт `title` из `Meta`, и повторы останутся.\n\n## Изменение и удаление\nОдин объект меняют через атрибуты и `save()`:\n```python\n>>> book = Book.objects.get(title=\"Вий\")\n>>> book.price = 170\n>>> book.save(update_fields=[\"price\"])\n```\nПараметр `update_fields` записывает только указанные столбцы. Так вы не затрёте чужое изменение соседнего поля.\n\nДля группы записей есть методы набора. Они выполняют один запрос:\n```python\n>>> Book.objects.filter(genre=\"poem\").update(in_stock=False)\n2\n>>> Book.objects.filter(title=\"Нос\").delete()\n(1, {'books.Book': 1})\n```\n`update()` возвращает число изменённых строк, `delete()` — число удалённых и подробности по моделям. Учтите: `update()` не вызывает `save()` у объектов и не обновляет поля с `auto_now`.\n\nСтрока `Book.objects.all().delete()` без вопросов удалит всё. Перед удалением замените `delete()` на `count()` и проверьте число.\n\n### Найти или создать\n```python\n>>> Book.objects.get_or_create(title=\"Вий\", author=\"Н. Гоголь\", defaults={\"price\": 200})\n(<Book: Вий (Н. Гоголь)>, False)\n```\nИщет по основным параметрам. Если записи нет, создаёт её, добавив значения из `defaults`. Второй элемент ответа говорит, создана ли запись. Похожий `update_or_create()` найденную запись обновит.\n\n## Всё вместе: каталог с фильтрами\n```python\nfrom django.shortcuts import render\n\nfrom .models import Book\n\n\ndef book_list(request):\n    books = Book.objects.filter(in_stock=True)\n    word = request.GET.get(\"q\", \"\").strip()\n    if word:\n        books = books.filter(title__icontains=word)\n    genre = request.GET.get(\"genre\")\n    if genre in Book.Genre.values:\n        books = books.filter(genre=genre)\n    books = books.order_by(\"price\", \"title\")[:20]\n    return render(request, \"books/book_list.html\", {\"books\": books})\n```\nЗдесь работает ленивость: сколько бы условий ни добавилось, база получит один запрос, когда шаблон начнёт цикл. Значение `genre` мы сверяем со списком `Book.Genre.values`, чтобы не искать по выдуманному жанру.\n\n## Типичные ошибки\n- **Одно подчёркивание**: `price_lt=100` вызовет `FieldError: Cannot resolve keyword 'price_lt' into field`.\n- **Потерянный результат**: `books.filter(...)` без присваивания.\n- **`filter()` вместо `get()`**: у QuerySet нет атрибута `title`, он есть у объекта.\n- **Сравнение с `None` после `get()`**: метод не возвращает `None`, он бросает исключение.\n- **Отбор в Python**: цикл с `if` по всей таблице вместо `filter()`.\n- **Запрос внутри цикла**: `get()` на каждом шаге — это сотня запросов вместо одного с `pk__in`.\n\n> Не уверены в запросе — напечатайте его через print(books.query) и прочитайте как обычный SQL.\n\n## Итоги\n- `objects` — менеджер, его методы возвращают QuerySet.\n- `filter` и `exclude` отбирают, `get` возвращает ровно один объект или исключение.\n- Сравнения пишут после двух подчёркиваний: `price__lt`, `title__icontains`, `pages__isnull`.\n- `order_by(\"-price\")` сортирует, срез превращается в `LIMIT`.\n- Запрос выполняется, только когда нужен результат, и запоминается в переменной.\n- `update` и `delete` у набора меняют много строк одним запросом.",
  "tasks": [
   {
    "q": "Напишите три запроса к модели «Book» с полями title, genre, price, in_stock.\n\nЧто нужно написать:\nТри присваивания, каждое на своей строке. «cheap» — книги, которые есть в наличии и стоят меньше 200. «others» — все книги, кроме книг жанра novel. «top» — пять самых дорогих книг, от дорогой к дешёвой.",
    "lang": "text",
    "starter": "cheap = Book.objects.all()\nothers = Book.objects.all()\ntop = Book.objects.all()",
    "solution": "cheap = Book.objects.filter(in_stock=True, price__lt=200)\nothers = Book.objects.exclude(genre=\"novel\")\ntop = Book.objects.order_by(\"-price\")[:5]",
    "method": "Условия через запятую соединяются словом AND. Знак «меньше» записывают окончанием __lt после двух подчёркиваний. Срез идёт последним: после него менять запрос уже нельзя.",
    "tests": [
     {
      "check": "has(/^cheap\\s*=\\s*Book\\.objects(?=.*\\bin_stock\\s*=\\s*True\\b)(?=.*\\bprice__lt\\s*=\\s*200\\b)(?!.*exclude)(\\.all\\(\\))?\\.filter\\(.*\\)$/m)",
      "label": "cheap: в наличии и дешевле 200"
     },
     {
      "check": "has(/^others\\s*=\\s*Book\\.objects(\\.all\\(\\))?\\.exclude\\(\\s*genre\\s*=\\s*([\"']novel[\"']|Book\\.Genre\\.NOVEL)\\s*\\)$/m)",
      "label": "others: исключён жанр novel"
     },
     {
      "check": "has(/^top\\s*=\\s*Book\\.objects(\\.all\\(\\))?\\.order_by\\(\\s*[\"']-price[\"']\\s*(,.*)?\\)\\[\\s*0?\\s*:\\s*5\\s*\\]$/m)",
      "label": "top: сортировка по убыванию цены и срез"
     }
    ]
   },
   {
    "q": "Переведите условие Django в условие SQL.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). В каждой из следующих n строк — условие без пробелов в виде «поле=число» или «поле__сравнение=число». Сравнения: lt, lte, gt, gte, isnull. У isnull вместо числа стоит True или False.\n\nВыходные данные:\nДля каждого условия — строка SQL: поле, пробел, знак (=, <, <=, >, >=), пробел, число. Для isnull — «поле IS NULL» или «поле IS NOT NULL».",
    "lang": "python",
    "starter": "",
    "solution": "SIGNS = {\"\": \"=\", \"lt\": \"<\", \"lte\": \"<=\", \"gt\": \">\", \"gte\": \">=\"}\n\nfor _ in range(int(input())):\n    left, value = input().split(\"=\")\n    field, _sep, lookup = left.partition(\"__\")\n    if lookup == \"isnull\":\n        print(field, \"IS NULL\" if value == \"True\" else \"IS NOT NULL\")\n    else:\n        print(field, SIGNS[lookup], value)",
    "method": "Метод partition делит строку по первому двойному подчёркиванию. Если его нет, последняя часть пустая, и по словарю получается знак «равно». Одиночное подчёркивание в имени поля, например in_stock, не мешает.",
    "tests": [
     {
      "input": "3\nprice__lt=200\npages=96\nprice__gte=50",
      "expected": "price < 200\npages = 96\nprice >= 50"
     },
     {
      "input": "2\npages__isnull=True\npage_count__isnull=False",
      "expected": "pages IS NULL\npage_count IS NOT NULL"
     },
     {
      "input": "2\nprice__lte=10\nin_stock__gt=0",
      "expected": "price <= 10\nin_stock > 0"
     }
    ]
   },
   {
    "q": "Напишите SQL, который Django составит для цепочки: filter(in_stock=True, price__range=(100, 400)), exclude(genre=\"poem\"), order_by(\"-price\", \"title\"), срез [:3].\n\nТаблицы:\nbooks_book — книги: id (целое число), title (текст), genre (текст), price (целое число), in_stock (0 или 1).\n\nВыходные данные:\nСтолбцы title и price. Не больше трёх строк, порядок — по убыванию цены, при равной цене — по названию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT title, price\nFROM books_book\nWHERE in_stock = 1 AND price BETWEEN 100 AND 400 AND NOT (genre = 'poem')\nORDER BY price DESC, title\nLIMIT 3;",
    "method": "Lookup range превращается в BETWEEN, и обе границы входят. Метод exclude даёт NOT (...), минус в order_by — DESC, срез — LIMIT. Вся цепочка — один запрос.",
    "tests": [
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text, genre text, price integer, in_stock integer);\nINSERT INTO books_book VALUES (1,'Вий','story',150,1),(2,'Идиот','novel',390,1),(3,'Нос','story',120,0),(4,'Демон','poem',110,1),(5,'Атлас','novel',900,1);",
      "expected": "Идиот|390\nВий|150"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text, genre text, price integer, in_stock integer);\nINSERT INTO books_book VALUES (1,'Б','story',400,1),(2,'А','novel',400,1),(3,'В','story',100,1),(4,'Г','story',99,1),(5,'Д','novel',401,1);",
      "expected": "А|400\nБ|400\nВ|100"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text, genre text, price integer, in_stock integer);\nINSERT INTO books_book VALUES (1,'Один','story',200,1),(2,'Два','novel',300,1),(3,'Три','story',250,1),(4,'Четыре','story',110,1);",
      "expected": "Два|300\nТри|250\nОдин|200"
     }
    ]
   },
   {
    "q": "Сделайте поиск «ровно одна запись», как метод get.\n\nВходные данные:\nВ первой строке — целое число книг n (от 0 до 50). В каждой из следующих n строк — номер, название и автор через точку с запятой. Затем целое число запросов m (от 1 до 20) и m строк вида «id=значение», «title=значение» или «author=значение».\n\nВыходные данные:\nДля каждого запроса — название книги, если подошла одна. Если ни одной — «DoesNotExist». Если подошло несколько — «MultipleObjectsReturned: k», где k — их число.",
    "lang": "python",
    "starter": "",
    "solution": "books = []\nfor _ in range(int(input())):\n    pk, title, author = input().split(\";\")\n    books.append({\"id\": pk, \"title\": title, \"author\": author})\n\nfor _ in range(int(input())):\n    field, value = input().split(\"=\", 1)\n    found = [book for book in books if book[field] == value]\n    if len(found) == 1:\n        print(found[0][\"title\"])\n    elif not found:\n        print(\"DoesNotExist\")\n    else:\n        print(f\"MultipleObjectsReturned: {len(found)}\")",
    "method": "Метод get считает две ситуации ошибкой: записи нет и записей несколько. Молча вернуть первую из нескольких было бы опасно: вы изменили бы случайную книгу. Поэтому get вызывают с уникальным полем.",
    "tests": [
     {
      "input": "3\n1;Вий;Гоголь\n2;Нос;Гоголь\n3;Идиот;Достоевский\n3\nid=2\nauthor=Гоголь\ntitle=Ревизор",
      "expected": "Нос\nMultipleObjectsReturned: 2\nDoesNotExist"
     },
     {
      "input": "0\n1\nid=1",
      "expected": "DoesNotExist"
     },
     {
      "input": "2\n7;Мцыри;Лермонтов\n8;Демон;Лермонтов\n2\ntitle=Демон\nauthor=Пушкин",
      "expected": "Демон\nDoesNotExist"
     }
    ]
   },
   {
    "q": "Отсортируйте книги так, как это делает order_by с несколькими полями.\n\nВходные данные:\nВ первой строке — поля сортировки через пробел, перед полем может стоять минус. Поля: title (строка), price (целое число), pages (целое число). Во второй — целое число книг n (от 1 до 100). В каждой из следующих n строк — название, цена и число страниц через точку с запятой.\n\nВыходные данные:\nНазвания книг в нужном порядке, по одному на строке. Минус означает убывание. Если все поля равны, сохраняется порядок ввода.",
    "lang": "python",
    "starter": "",
    "solution": "fields = input().split()\nbooks = []\nfor _ in range(int(input())):\n    title, price, pages = input().split(\";\")\n    books.append({\"title\": title, \"price\": int(price), \"pages\": int(pages)})\nfor field in reversed(fields):\n    name = field.removeprefix(\"-\")\n    books.sort(key=lambda book: book[name], reverse=field.startswith(\"-\"))\nfor book in books:\n    print(book[\"title\"])",
    "method": "Сортировка в Python устойчива: равные элементы не меняются местами, даже с reverse=True. Поэтому можно сортировать по одному полю, начиная с последнего. Первое поле применяется последним и становится главным.",
    "tests": [
     {
      "input": "-price title\n4\nНос;120;64\nВий;150;96\nАтлас;150;200\nДемон;110;50",
      "expected": "Атлас\nВий\nНос\nДемон"
     },
     {
      "input": "pages\n3\nБ;10;300\nА;20;100\nВ;30;200",
      "expected": "А\nВ\nБ"
     },
     {
      "input": "price -pages\n4\nодин;5;10\nдва;5;30\nтри;5;10\nчетыре;1;1",
      "expected": "четыре\nдва\nодин\nтри"
     }
    ]
   },
   {
    "q": "Допишите представление каталога: поиск по названию и страница одной книги. Модель «Book» и функции render и get_object_or_404 уже импортированы.\n\nЧто нужно написать:\nВ функции book_list: если слово word не пустое, оставьте в books книги, название которых содержит word без учёта регистра. Результат запишите в ту же переменную books. В функции book_detail: получите в переменную book книгу с первичным ключом book_id так, чтобы для неизвестного номера открылась страница 404.",
    "lang": "text",
    "starter": "def book_list(request):\n    books = Book.objects.order_by(\"title\")\n    word = request.GET.get(\"q\", \"\")\n    return render(request, \"books/book_list.html\", {\"books\": books})\n\n\ndef book_detail(request, book_id):\n    book = None\n    return render(request, \"books/book_detail.html\", {\"book\": book})",
    "solution": "def book_list(request):\n    books = Book.objects.order_by(\"title\")\n    word = request.GET.get(\"q\", \"\")\n    if word:\n        books = books.filter(title__icontains=word)\n    return render(request, \"books/book_list.html\", {\"books\": books})\n\n\ndef book_detail(request, book_id):\n    book = get_object_or_404(Book, pk=book_id)\n    return render(request, \"books/book_detail.html\", {\"book\": book})",
    "method": "QuerySet ленив, поэтому условие можно добавить позже: запрос выполнится один раз, в шаблоне. Метод filter возвращает новый набор, и его обязательно присваивают. Функция get_object_or_404 заменяет get с обработкой DoesNotExist.",
    "tests": [
     {
      "check": "has(/^if\\s+\\(?\\s*(word|word\\s*!=\\s*([\"'])\\2|len\\(\\s*word\\s*\\)(\\s*>\\s*0)?)\\s*\\)?\\s*:\\s*books\\s*=/m)",
      "label": "Условие добавлено только для непустого слова"
     },
     {
      "check": "has(/^(if\\s+[^\\n]*:\\s*)?books\\s*=\\s*books\\.filter\\(\\s*title__icontains\\s*=\\s*word\\s*\\)$/m)",
      "label": "Поиск без учёта регистра, результат сохранён"
     },
     {
      "check": "has(/^book\\s*=\\s*get_object_or_404\\(\\s*(Book|Book\\.objects(\\.all\\(\\))?)\\s*,\\s*(pk|id)\\s*=\\s*book_id\\s*\\)$/m) && !has(/^book\\s*=\\s*None$/m)",
      "label": "Для неизвестного номера — страница 404"
     }
    ]
   },
   {
    "q": "Посчитайте запросы к базе. Для одной переменной с QuerySet известны действия по порядку.\n\nВходные данные:\nОдна строка — действия через пробел (от 1 до 50). Действия: new — создать новый набор Book.objects.all(); filter и order_by — заменить набор новым с добавленным условием; for, len, list — перебрать весь набор; count и exists — узнать число или наличие записей. Первое действие всегда new.\n\nВыходные данные:\nОдно целое число — сколько запросов получит база. Перебор заполняет кеш набора. Пока кеш заполнен, for, len, list, count и exists запросов не делают. У нового набора кеш пуст. Действия count и exists сами кеш не заполняют.",
    "lang": "python",
    "starter": "",
    "solution": "queries = 0\ncached = False\nfor action in input().split():\n    if action in (\"new\", \"filter\", \"order_by\"):\n        cached = False\n    elif not cached:\n        queries += 1\n        if action in (\"for\", \"len\", \"list\"):\n            cached = True\nprint(queries)",
    "method": "Достаточно помнить одно: заполнен ли кеш текущего набора. Подготовка запроса бесплатна, но создаёт новый набор с пустым кешем. Поэтому count перед циклом — лишний запрос, а len после цикла — нет.",
    "tests": [
     {
      "input": "new filter order_by for len",
      "expected": "1"
     },
     {
      "input": "new count exists for filter for",
      "expected": "4"
     },
     {
      "input": "new filter filter order_by",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Выполните на SQL три действия Django: update цены, delete книг и запрос различных жанров с их числом.\n\nТаблицы:\nbooks_book — книги: id (целое число), title (текст), genre (текст), price (целое число), pages (целое число или NULL).\n\nВыходные данные:\nСначала увеличьте цену на 50 всем книгам жанра «novel». Затем удалите книги, у которых число страниц не указано. Последним запросом выведите оставшиеся книги: столбцы title, genre, price в порядке возрастания id.",
    "lang": "sql",
    "starter": "SELECT title, genre, price FROM books_book ORDER BY id;",
    "solution": "UPDATE books_book SET price = price + 50 WHERE genre = 'novel';\nDELETE FROM books_book WHERE pages IS NULL;\nSELECT title, genre, price FROM books_book ORDER BY id;",
    "method": "Методы набора update и delete выполняют по одному запросу на всю группу. Условие pages__isnull=True даёт IS NULL: сравнение pages = NULL не нашло бы ничего. Без WHERE обе команды затронули бы всю таблицу.",
    "tests": [
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text, genre text, price integer, pages integer);\nINSERT INTO books_book VALUES (1,'Вий','story',150,96),(2,'Идиот','novel',390,640),(3,'Демон','poem',110,NULL);",
      "expected": "Вий|story|150\nИдиот|novel|440"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text, genre text, price integer, pages integer);\nINSERT INTO books_book VALUES (4,'Бесы','novel',300,NULL),(2,'Нос','story',120,64);",
      "expected": "Нос|story|120"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text, genre text, price integer, pages integer);\nINSERT INTO books_book VALUES (3,'Обломов','novel',10,500),(1,'Отцы и дети','novel',20,300);",
      "expected": "Отцы и дети|novel|70\nОбломов|novel|60"
     }
    ]
   },
   {
    "q": "Повторите метод get_or_create для таблицы товаров.\n\nВходные данные:\nВ первой строке — целое число обращений n (от 1 до 50). В каждой из следующих n строк — название товара и цена из defaults (целое число) через точку с запятой. Вначале таблица пуста, номера выдаются с 1.\n\nВыходные данные:\nДля каждого обращения — строка «номер цена True», если товар создан, или «номер цена False», если найден. У найденного товара цена берётся из таблицы. Последней строкой — «всего k», где k — число товаров.",
    "lang": "python",
    "starter": "table = {}\n\ndef get_or_create(name, price):\n    return None, False",
    "solution": "table = {}\n\ndef get_or_create(name, price):\n    if name in table:\n        return table[name], False\n    table[name] = {\"pk\": len(table) + 1, \"price\": price}\n    return table[name], True\n\nfor _ in range(int(input())):\n    name, price = input().split(\";\")\n    item, created = get_or_create(name, int(price))\n    print(item[\"pk\"], item[\"price\"], created)\nprint(\"всего\", len(table))",
    "method": "Поиск идёт только по названию, а цена из defaults используется лишь при создании. Поэтому у найденного товара остаётся старая цена. Чтобы цена обновлялась, в Django берут update_or_create.",
    "tests": [
     {
      "input": "3\nРучка;30\nТетрадь;50\nРучка;99",
      "expected": "1 30 True\n2 50 True\n1 30 False\nвсего 2"
     },
     {
      "input": "1\nМел;5",
      "expected": "1 5 True\nвсего 1"
     },
     {
      "input": "4\nА;1\nА;2\nА;3\nБ;4",
      "expected": "1 1 True\n1 1 False\n1 1 False\n2 4 True\nвсего 2"
     }
    ]
   },
   {
    "q": "Напишите свой маленький ленивый QuerySet. Класс «QuerySet» хранит список действий и выполняет их, только когда его перебирают.\n\nВходные данные:\nВ первой строке — целые числа через пробел: цены товаров (от 1 до 100 чисел). Во второй — целое число команд n (от 1 до 30). В каждой из следующих n строк — команда: «filter lt k», «filter gte k», «exclude lt k», «exclude gte k» (k — целое), «order asc», «order desc», «show» или «reset». Команда reset возвращает набор всех цен в исходном порядке.\n\nВыходные данные:\nНа каждую команду show — строка с ценами через пробел или «пусто». Последней строкой — «запросов: k»: сколько раз набор пришлось вычислять. Повторный show без изменений между ними берёт результат из кеша и не считается.",
    "lang": "python",
    "starter": "",
    "solution": "class QuerySet:\n    queries = 0\n\n    def __init__(self, data, steps=()):\n        self.data = data\n        self.steps = steps\n        self.cache = None\n\n    def add(self, step):\n        return QuerySet(self.data, self.steps + (step,))\n\n    def __iter__(self):\n        if self.cache is None:\n            QuerySet.queries += 1\n            result = self.data\n            for step in self.steps:\n                result = step(result)\n            self.cache = list(result)\n        return iter(self.cache)\n\ndef condition(kind, lookup, k):\n    def step(rows):\n        for price in rows:\n            matched = price < k if lookup == \"lt\" else price >= k\n            if matched == (kind == \"filter\"):\n                yield price\n    return step\n\nprices = [int(x) for x in input().split()]\nitems = QuerySet(prices)\nfor _ in range(int(input())):\n    name, *args = input().split()\n    if name == \"show\":\n        print(\" \".join(str(p) for p in items) or \"пусто\")\n    elif name == \"reset\":\n        items = QuerySet(prices)\n    elif name == \"order\":\n        down = args[0] == \"desc\"\n        items = items.add(lambda rows, down=down: sorted(rows, reverse=down))\n    else:\n        items = items.add(condition(name, args[0], int(args[1])))\nprint(\"запросов:\", QuerySet.queries)",
    "method": "Каждая команда возвращает новый объект с удлинённым списком шагов, а данные не трогает. Работа начинается в методе __iter__, результат попадает в кеш этого объекта. Так же устроен настоящий QuerySet, только вместо шагов он собирает SQL. Параметр down=down в lambda запоминает значение сразу.",
    "tests": [
     {
      "input": "150 450 90 120\n5\nfilter lt 400\norder desc\nshow\nshow\nexclude lt 100",
      "expected": "150 120 90\n150 120 90\nзапросов: 1"
     },
     {
      "input": "10 20 30\n6\nfilter gte 50\nshow\nreset\nshow\nexclude gte 20\nshow",
      "expected": "пусто\n10 20 30\n10\nзапросов: 3"
     },
     {
      "input": "5 1\n2\norder asc\nfilter lt 3",
      "expected": "запросов: 0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что вернёт Book.objects.filter(price__lt=100), если дешёвых книг нет?",
    "o": [
     "Значение None",
     "Исключение DoesNotExist",
     "Пустой QuerySet",
     "Ошибку базы данных"
    ],
    "a": 2,
    "e": "Исключение бросает только get(), а filter() спокойно возвращает пустой набор."
   },
   {
    "q": "Когда get() вызовет MultipleObjectsReturned?",
    "o": [
     "Когда условию подходят две или больше записей",
     "Когда условию не подходит ни одна запись",
     "Когда метод вызвали второй раз подряд",
     "Когда у модели больше одного поля"
    ],
    "a": 0,
    "e": "get() требует ровно одну запись, поэтому его используют с уникальным полем."
   },
   {
    "q": "Как записать условие «цена не меньше 100»?",
    "o": [
     "price_gte=100",
     "price__gte=100",
     "price>=100",
     "price__gt=100"
    ],
    "a": 1,
    "e": "gte означает greater than or equal; перед сравнением стоят два подчёркивания."
   },
   {
    "q": "Что изменит строка books.filter(in_stock=True) без присваивания?",
    "o": [
     "Переменная books потеряет лишние книги",
     "Лишние книги удалятся из базы данных",
     "Ничего: новый набор никуда не сохранён",
     "Все книги в базе станут доступными"
    ],
    "a": 2,
    "e": "Методы возвращают новый QuerySet, а исходный не меняется."
   },
   {
    "q": "Сколько запросов выполнят строки a = Book.objects.all() и b = a.filter(pages=96)?",
    "o": [
     "Один, потому что оба набора объединятся",
     "Два, по одному на каждую строку",
     "Ни одного, потому что результат ещё не нужен",
     "Столько, сколько книг в таблице"
    ],
    "a": 2,
    "e": "QuerySet ленив: база получит запрос только при переборе или печати."
   },
   {
    "q": "Во что превращается срез [:5] у QuerySet?",
    "o": [
     "В загрузку всей таблицы и обрезку списка",
     "В пять отдельных запросов к базе",
     "В LIMIT 5 внутри запроса SQL",
     "В условие WHERE id меньше пяти"
    ],
    "a": 2,
    "e": "База отдаёт только пять строк, поэтому срез дешёвый."
   },
   {
    "q": "Как проще узнать число книг, если сами книги не нужны?",
    "o": [
     "len(Book.objects.all())",
     "Book.objects.count()",
     "len(list(Book.objects.all()))",
     "Book.objects.get().count"
    ],
    "a": 1,
    "e": "count() просит базу посчитать строки и не загружает объекты."
   },
   {
    "q": "Почему icontains=\"вий\" в SQLite не находит книгу «Вий»?",
    "o": [
     "Метод icontains всегда учитывает регистр букв",
     "SQLite не различает регистр только у латинских букв",
     "В SQLite нельзя хранить русский текст",
     "Для поиска по тексту нужен метод get()"
    ],
    "a": 1,
    "e": "В PostgreSQL и MySQL такой поиск работает и для русских букв."
   },
   {
    "q": "Чем удобна функция get_object_or_404?",
    "o": [
     "Она возвращает все записи с кодом 404",
     "Она создаёт запись, если её ещё нет",
     "Она ускоряет запрос в четыреста раз",
     "Вместо исключения посетитель увидит страницу 404"
    ],
    "a": 3,
    "e": "Функция вызывает get() и превращает DoesNotExist в ответ 404."
   },
   {
    "q": "Что делает Book.objects.filter(genre=\"poem\").update(in_stock=False)?",
    "o": [
     "Загружает книги и сохраняет их по одной",
     "Меняет все найденные строки одним запросом",
     "Меняет только первую найденную книгу",
     "Готовит изменение, но ждёт вызова save()"
    ],
    "a": 1,
    "e": "update() выполняется сразу и возвращает число изменённых строк."
   }
  ]
 },
 {
  "id": "dj-1-6",
  "body": "## Что такое админ-панель\nКаждому сайту нужен служебный раздел: добавить книгу, исправить цену, удалить грубый отзыв. Писать такие страницы самому долго. Django **создаёт их по вашим моделям**: список записей, формы, поиск, фильтры, проверку данных и журнал изменений. Это и есть админ-панель (admin), одна из главных причин любить Django.\n\nВажно понимать, для кого она:\n- админка — для **сотрудников**, которым вы доверяете;\n- для покупателей пишут обычные страницы со своим видом и правилами.\n\nПриложение `django.contrib.admin` уже есть в `INSTALLED_APPS`, а адрес — в `config/urls.py`:\n```python\nfrom django.contrib import admin\nfrom django.urls import include, path\n\nurlpatterns = [\n    path(\"admin/\", admin.site.urls),\n    path(\"\", include(\"books.urls\")),\n]\n```\n\n## Первый вход\nНужен пользователь с правом входа. Сначала выполняют миграции: они создают таблицу пользователей. Затем создают **суперпользователя**, которому разрешено всё:\n```text\n$ python manage.py createsuperuser\nИмя пользователя (leave blank to use 'root'): admin\nАдрес электронной почты: admin@example.com\nPassword:\nPassword (again):\nSuperuser created successfully.\n```\nЗнаки пароля на экране не появляются, это нормально. Слишком простой пароль Django заметит: предупредит, что он короткий или состоит только из цифр, и спросит, точно ли его оставить. На настоящем сайте не соглашайтесь.\n\nЗапустите `runserver` и откройте `http://127.0.0.1:8000/admin/`. После входа вы увидите разделы «Группы» и «Пользователи». Книг пока нет: модель нужно зарегистрировать.\n\n### Кого пускают в админку\nУ пользователя есть два признака. `is_staff` разрешает вход в админку, но не даёт прав на модели: их выдают отдельно. `is_superuser` разрешает все действия без проверки прав. Команда `createsuperuser` включает оба. Сотрудникам хватает первого и нужных прав.\n\n## Регистрация модели\nНастройки админки пишут в файле `admin.py` приложения:\n```python\nfrom django.contrib import admin\n\nfrom .models import Book\n\nadmin.site.register(Book)\n```\nОбновите страницу — появится раздел «Книги». Можно добавлять, менять и удалять записи. Вид полей взят из модели:\n- `choices` превратились в выпадающий список;\n- `BooleanField` — в галочку, `DateField` — в календарь;\n- название раздела взято из `verbose_name_plural`, подписи полей — из их `verbose_name`;\n- строки списка подписаны методом `__str__`.\n\nЕсли вместо книг вы видите `Book object (1)`, в модели нет `__str__`.\n\n## ModelAdmin: настройка вида\nЧтобы менять вид и поведение, создают класс-наследник `ModelAdmin`. Декоратор `@admin.register(Book)` заменяет вызов `admin.site.register`:\n```python\nfrom django.contrib import admin\n\nfrom .models import Book\n\n\n@admin.register(Book)\nclass BookAdmin(admin.ModelAdmin):\n    list_display = [\"title\", \"author\", \"genre\", \"price\", \"in_stock\"]\n    list_filter = [\"genre\", \"in_stock\"]\n    search_fields = [\"title\", \"author\"]\n    ordering = [\"title\"]\n    list_per_page = 50\n```\nПяти строк хватило, чтобы страница стала рабочим инструментом. Разберём их подробнее.\n\n## Списки\n`list_display` — столбцы таблицы. По щелчку на заголовок список сортируется, по щелчку на первый столбец открывается запись. Другие полезные настройки:\n- `list_editable = [\"price\"]` — менять цену прямо в списке. Поле должно быть в `list_display` и не может быть первым столбцом: там ссылка;\n- `ordering` — порядок строк, правила как у `order_by`;\n- `list_per_page` — строк на странице, по умолчанию 100;\n- `date_hierarchy = \"created_at\"` — переходы по годам, месяцам и дням над списком.\n\n### Свой столбец\nСтолбцом может быть и метод. Он получает объект `obj` и возвращает значение:\n```python\n@admin.register(Book)\nclass BookAdmin(admin.ModelAdmin):\n    list_display = [\"title\", \"price\", \"is_cheap\"]\n\n    @admin.display(description=\"дешёвая\", boolean=True, ordering=\"price\")\n    def is_cheap(self, obj):\n        return obj.price < 200\n```\nПараметры `@admin.display`: `description` — заголовок, `boolean=True` — значок вместо слов True и False, `ordering` — поле для сортировки. Без `ordering` по такому столбцу сортировать нельзя: база не знает о вашем методе.\n\nМетод вызывается для **каждой** строки. Запрос к базе внутри него при ста строках превратится в сто запросов.\n\n## Фильтры\n`list_filter` добавляет панель фильтров. Для поля с `choices` в ней будут его варианты, для логического — «Да» и «Нет», для даты — «Сегодня», «Последние 7 дней» и другие. Ссылка «Показать счётчики» выводит число записей у каждого варианта.\n\nНужное условие не всегда совпадает с полем. Тогда пишут свой фильтр:\n```python\nclass PriceFilter(admin.SimpleListFilter):\n    title = \"цена\"\n    parameter_name = \"price_level\"\n\n    def lookups(self, request, model_admin):\n        return [(\"low\", \"дешевле 200\"), (\"high\", \"от 200\")]\n\n    def queryset(self, request, queryset):\n        if self.value() == \"low\":\n            return queryset.filter(price__lt=200)\n        if self.value() == \"high\":\n            return queryset.filter(price__gte=200)\n        return queryset\n```\n`lookups` возвращает пары «код, надпись», код попадает в адрес: `?price_level=low`. `queryset` получает набор записей и отбирает нужные. Если фильтр не выбран, `value()` вернёт `None`, и набор остаётся полным. Сам класс, без кавычек, добавляют в список: `list_filter = [\"genre\", PriceFilter]`.\n\n## Поиск\n`search_fields` включает строку поиска. Введённый текст делится на слова. Каждое слово должно найтись **хотя бы в одном** из полей. Запрос «Гоголь Вий» найдёт книгу, у которой автор содержит «Гоголь», а название — «Вий».\n\nПо умолчанию поиск идёт по части слова без учёта регистра (`icontains`). Это можно изменить:\n- `\"title__startswith\"` — только начало поля;\n- `\"isbn__exact\"` — точное совпадение, удобно для кодов;\n- `\"=title\"`, `\"^title\"` — короткая запись для `iexact` и `istartswith`.\n\nПро русские буквы вы уже знаете: SQLite различает их регистр, поэтому «гоголь» с маленькой буквы ничего не найдёт. В PostgreSQL поиск сработает.\n\n## Действия\n**Действие** (action) применяется сразу ко всем отмеченным записям. Одно есть всегда: «Удалить выбранные». Добавим своё:\n```python\nfrom django.contrib import admin, messages\n\nfrom .models import Book\n\n\n@admin.register(Book)\nclass BookAdmin(admin.ModelAdmin):\n    actions = [\"make_unavailable\"]\n\n    @admin.action(description=\"Снять с продажи\")\n    def make_unavailable(self, request, queryset):\n        count = queryset.update(in_stock=False)\n        self.message_user(request, f\"Снято с продажи: {count}\", messages.SUCCESS)\n```\nОтметьте книги галочками, выберите действие в списке и нажмите «Запустить». Метод получит QuerySet **отмеченных** книг, поэтому подойдёт знакомый `update()`. `message_user` показывает сообщение над списком, последний параметр задаёт его цвет: `SUCCESS`, `WARNING`, `ERROR`.\n\nТри предупреждения:\n- своё действие выполняется сразу, без вопроса «вы уверены?»;\n- `update()` не вызывает метод `save()` модели и не пишет записей в журнал;\n- если действие опасно, ограничьте его: `@admin.action(permissions=[\"delete\"], ...)` покажет его только тем, кому можно удалять.\n\n## Форма записи\nСтраницу одной книги тоже настраивают:\n```python\n@admin.register(Book)\nclass BookAdmin(admin.ModelAdmin):\n    readonly_fields = [\"created_at\"]\n    fieldsets = [\n        (\"Главное\", {\"fields\": [\"title\", \"author\", \"genre\"]}),\n        (\"Продажа\", {\"fields\": [\"price\", \"in_stock\"]}),\n        (\"Подробности\", {\n            \"fields\": [\"pages\", \"published\", \"created_at\"],\n            \"classes\": [\"collapse\"],\n        }),\n    ]\n```\n`fieldsets` делит форму на части с заголовками, класс `collapse` сворачивает часть. Если части не нужны, хватит `fields = [\"title\", \"price\"]`. `readonly_fields` показывает значение без права его менять. Поле `created_at` с `auto_now_add` **обязано** быть здесь, иначе будет `FieldError: 'created_at' cannot be specified for Book model form as it is a non-editable field`.\n\n## Inline: связанные записи на одной странице\nУ книги бывают отзывы. Один отзыв относится к одной книге, а отзывов у книги много. Из курса баз данных вы знаете, что для этого в таблице отзывов хранят номер книги — внешний ключ. В Django его описывает поле `ForeignKey`:\n```python\nclass Review(models.Model):\n    book = models.ForeignKey(Book, on_delete=models.CASCADE, verbose_name=\"книга\")\n    name = models.CharField(\"имя\", max_length=60)\n    rating = models.PositiveSmallIntegerField(\"оценка\", default=5)\n    text = models.TextField(\"отзыв\", blank=True)\n\n    def __str__(self):\n        return f\"{self.name}: {self.rating}\"\n```\nПервый параметр — модель, на которую ссылаемся. `on_delete=models.CASCADE` означает: удалили книгу — удалились её отзывы. Связям посвящён весь следующий урок, а пока нам хватит этого. После добавления модели выполните `makemigrations` и `migrate`.\n\n**Inline** показывает отзывы прямо на странице книги:\n```python\nfrom django.contrib import admin\n\nfrom .models import Book, Review\n\n\nclass ReviewInline(admin.TabularInline):\n    model = Review\n    extra = 1\n\n\n@admin.register(Book)\nclass BookAdmin(admin.ModelAdmin):\n    inlines = [ReviewInline]\n```\nКнига и все её отзывы сохраняются одной кнопкой. Что здесь настраивают:\n- `TabularInline` — строки таблицы, `StackedInline` — поля друг под другом, для длинных форм;\n- `extra` — сколько пустых строк показать для новых записей, по умолчанию 3;\n- `max_num` — предел числа записей, `can_delete = False` — запретить удаление.\n\nInline пишут для модели, в которой **лежит** `ForeignKey`, а подключают к той, на которую он указывает.\n\n## Удаление и журнал\nПри удалении админка сначала показывает, **что ещё исчезнет**: с книгой пропадут и её отзывы. Прочитайте этот список до подтверждения.\n\nСсылка «История» на странице записи показывает, кто и когда её менял. Туда попадают изменения через формы админки. Правки из консоли и через `update()` не записываются.\n\n## Название и безопасность\nЗаголовки меняют в `config/urls.py`:\n```python\nadmin.site.site_header = \"Книжный магазин\"\nadmin.site.site_title = \"Магазин\"\nadmin.site.index_title = \"Управление\"\n```\nАдминка даёт власть над всеми данными, поэтому:\n- придумайте длинный пароль и не используйте один вход на всех;\n- не делайте сотрудников суперпользователями без нужды;\n- на сервере открывайте её только по HTTPS;\n- смените адрес `admin/` на другой: это не защита, но уменьшит число попыток угадать пароль.\n\n## Типичные ошибки\n- **Модели нет в админке** — не зарегистрирована или приложение не добавлено в `INSTALLED_APPS`.\n- **`no such table: auth_user`** — забыли `migrate` перед `createsuperuser`.\n- **`admin.E108`** при запуске — опечатка в имени поля в `list_display`.\n- **`admin.E124`** — первый столбец попал в `list_editable`.\n- **Кортеж без запятой**: `list_filter = (\"genre\")` — это строка, а не список. С квадратными скобками ошибиться труднее.\n- **Админка вместо сайта**: если вы переделываете её для покупателей, пора писать свои страницы.\n\n> Настройте админку сразу после моделей: ею удобно наполнять сайт тестовыми данными.\n\n## Итоги\n- Админка строится по моделям, нужна лишь регистрация в `admin.py`.\n- `createsuperuser` создаёт пользователя со всеми правами, `is_staff` разрешает вход.\n- `list_display`, `list_filter`, `search_fields` настраивают список.\n- `@admin.display` описывает свой столбец, `@admin.action` — действие над отмеченными записями.\n- Inline редактирует связанные записи на странице главной.\n- Это инструмент для сотрудников, его нужно беречь.",
  "tasks": [
   {
    "q": "Зарегистрируйте в админке модель «Author» с полями name, country и is_active.\n\nЧто нужно написать:\nКод файла admin.py после импортов. Класс «AuthorAdmin», зарегистрированный для модели Author. В списке показаны столбцы name, country, is_active в этом порядке. Есть фильтры по country и is_active и поиск по полю name.",
    "lang": "text",
    "starter": "admin.site.register(Author)",
    "solution": "@admin.register(Author)\nclass AuthorAdmin(admin.ModelAdmin):\n    list_display = [\"name\", \"country\", \"is_active\"]\n    list_filter = [\"country\", \"is_active\"]\n    search_fields = [\"name\"]",
    "method": "Декоратор связывает модель и класс настроек. Все три настройки — списки имён полей, даже если поле одно. Поиск по name поймёт и часть имени.",
    "tests": [
     {
      "check": "has(/^class\\s+AuthorAdmin\\(\\s*(admin\\.)?ModelAdmin\\s*\\)\\s*:$/m) && (has(/^@(admin\\.)?register\\(\\s*Author\\s*\\)\\nclass\\s+AuthorAdmin/m) || has(/^admin\\.site\\.register\\(\\s*Author\\s*,\\s*(admin_class\\s*=\\s*)?AuthorAdmin\\s*\\)$/m))",
      "label": "Класс AuthorAdmin связан с моделью Author"
     },
     {
      "check": "has(/^list_display\\s*=\\s*[\\[(]\\s*([\"'])name\\1\\s*,\\s*([\"'])country\\2\\s*,\\s*([\"'])is_active\\3\\s*,?\\s*[\\])]$/m)",
      "label": "Столбцы name, country, is_active"
     },
     {
      "check": "has(/^list_filter\\s*=\\s*[\\[(]\\s*([\"'])(country|is_active)\\1\\s*,\\s*([\"'])(?!\\2)(country|is_active)\\3\\s*,?\\s*[\\])]$/m) && has(/^search_fields\\s*=\\s*(\\[\\s*([\"'])name\\2\\s*,?\\s*\\]|\\(\\s*([\"'])name\\3\\s*,\\s*\\))$/m)",
      "label": "Фильтры и поиск заданы списками"
     }
    ]
   },
   {
    "q": "Подготовьте новый проект к первому входу в админку. Таблиц в базе ещё нет.\n\nЧто нужно написать:\nТри команды manage.py по порядку: создать таблицы; создать суперпользователя с именем admin (имя передайте параметром команды); запустить сервер разработки.",
    "lang": "bash",
    "starter": "python manage.py shell",
    "solution": "python manage.py migrate\npython manage.py createsuperuser --username admin\npython manage.py runserver",
    "method": "Суперпользователь хранится в таблице auth_user, поэтому сначала нужен migrate. Почту и пароль команда спросит сама. Пароль не передают параметром: он остался бы в истории команд.",
    "tests": [
     {
      "check": "cmds.length >= 3 && /manage\\.py migrate$/.test(cmds[0].text)",
      "label": "Первой выполнена команда migrate"
     },
     {
      "check": "cmds.some(c => /manage\\.py createsuperuser\\b/.test(c.text) && /\\s--username(\\s+|=)admin(\\s|$)/.test(c.text))",
      "label": "Суперпользователь получает имя admin"
     },
     {
      "check": "(() => { const t = cmds.map(c => c.text), f = r => t.findIndex(x => r.test(x)); const a = f(/manage\\.py migrate/), b = f(/manage\\.py createsuperuser/), d = f(/manage\\.py runserver(\\s+\\S+)?$/); return a >= 0 && a < b && b < d; })()",
      "label": "Порядок: migrate, createsuperuser, runserver"
     }
    ]
   },
   {
    "q": "Повторите поиск админки. Запрос делится на слова, и каждое слово должно встретиться хотя бы в одном поле книги. Регистр букв не важен.\n\nВходные данные:\nВ первой строке — целое число книг n (от 1 до 50). В каждой из следующих n строк — название и автор через точку с запятой. В последней строке — поисковый запрос: одно или несколько слов через пробел.\n\nВыходные данные:\nНазвания подходящих книг в порядке ввода, по одному на строке. Если ничего не найдено — «0 результатов».",
    "lang": "python",
    "starter": "",
    "solution": "books = [input().split(\";\") for _ in range(int(input()))]\nwords = input().lower().split()\nfound = [book for book in books\n         if all(any(word in field.lower() for field in book) for word in words)]\nfor book in found:\n    print(book[0])\nif not found:\n    print(\"0 результатов\")",
    "method": "Функция all отвечает за «каждое слово», any внутри неё — за «хотя бы в одном поле». Если поменять их местами, получится другое условие: все слова в одном поле. Тогда запрос «Гоголь Вий» ничего не нашёл бы.",
    "tests": [
     {
      "input": "3\nВий;Н. Гоголь\nНос;Н. Гоголь\nИдиот;Ф. Достоевский\nгоголь вий",
      "expected": "Вий"
     },
     {
      "input": "3\nВий;Н. Гоголь\nНос;Н. Гоголь\nИдиот;Ф. Достоевский\nго",
      "expected": "Вий\nНос"
     },
     {
      "input": "2\nВий;Н. Гоголь\nИдиот;Ф. Достоевский\nвий достоевский",
      "expected": "0 результатов"
     }
    ]
   },
   {
    "q": "Напишите SQL-запрос, который админка отправит базе: фильтр «жанр — novel», строка поиска «Бул», сортировка по убыванию цены.\n\nТаблицы:\nbooks_book — книги: id (целое число), title (текст), author (текст), genre (текст), price (целое число).\n\nВыходные данные:\nСтолбцы title, author, price. Слово «Бул» должно встречаться в названии или в авторе. Порядок — по убыванию цены, при равной цене — по возрастанию id.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT title, author, price\nFROM books_book\nWHERE genre = 'novel' AND (title LIKE '%Бул%' OR author LIKE '%Бул%')\nORDER BY price DESC, id;",
    "method": "Скобки вокруг OR обязательны. Без них условие о жанре относилось бы только к названию, и в ответ попали бы книги других жанров. Django ставит такие скобки сам.",
    "tests": [
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text, author text, genre text, price integer);\nINSERT INTO books_book VALUES (1,'Мастер и Маргарита','М. Булгаков','novel',450),(2,'Морфий','М. Булгаков','story',130),(3,'Белая гвардия','М. Булгаков','novel',500),(4,'Идиот','Ф. Достоевский','novel',390);",
      "expected": "Белая гвардия|М. Булгаков|500\nМастер и Маргарита|М. Булгаков|450"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text, author text, genre text, price integer);\nINSERT INTO books_book VALUES (1,'Тарас Бульба','Н. Гоголь','story',200),(2,'Булочник','А. Петров','novel',100);",
      "expected": "Булочник|А. Петров|100"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text, author text, genre text, price integer);\nINSERT INTO books_book VALUES (7,'Булат','Б. Иванов','novel',100),(5,'Сад','А. Булкин','novel',100),(6,'Дом','В. Серов','novel',900);",
      "expected": "Сад|А. Булкин|100\nБулат|Б. Иванов|100"
     }
    ]
   },
   {
    "q": "Напечатайте таблицу админки по настройке list_display.\n\nВходные данные:\nВ первой строке — имена столбцов через пробел. Возможны title, pages, in_stock и свой столбец is_cheap. Во второй — целое число книг n (от 1 до 30). В каждой из следующих n строк — название, цена (целое число), страницы (целое число или пусто) и наличие (1 или 0) через точку с запятой.\n\nВыходные данные:\nДля каждой книги — значения столбцов через « | ». Логические значения in_stock и is_cheap показываются знаком «+» или «-». Книга дешёвая, если цена меньше 200. Если страницы не указаны, выводится «(пусто)».",
    "lang": "python",
    "starter": "",
    "solution": "def mark(value):\n    return \"+\" if value else \"-\"\n\nCOLUMNS = {\n    \"title\": lambda book: book[\"title\"],\n    \"pages\": lambda book: book[\"pages\"] or \"(пусто)\",\n    \"in_stock\": lambda book: mark(book[\"stock\"] == \"1\"),\n    \"is_cheap\": lambda book: mark(int(book[\"price\"]) < 200),\n}\n\nlist_display = input().split()\nfor _ in range(int(input())):\n    title, price, pages, stock = input().split(\";\")\n    book = {\"title\": title, \"price\": price, \"pages\": pages, \"stock\": stock}\n    print(\" | \".join(COLUMNS[name](book) for name in list_display))",
    "method": "Каждый столбец — функция, которая получает объект и возвращает текст. Поля и свои методы работают одинаково, поэтому в list_display их можно смешивать. Параметр boolean=True в @admin.display делает то же, что наша функция mark.",
    "tests": [
     {
      "input": "title is_cheap in_stock\n2\nВий;150;96;1\nИдиот;390;640;0",
      "expected": "Вий | + | +\nИдиот | - | -"
     },
     {
      "input": "pages title\n2\nДемон;110;;1\nНос;120;64;1",
      "expected": "(пусто) | Демон\n64 | Нос"
     },
     {
      "input": "is_cheap\n2\nА;200;10;1\nБ;199;10;0",
      "expected": "-\n+"
     }
    ]
   },
   {
    "q": "Посчитайте числа для панели фильтров, как по ссылке «Показать счётчики».\n\nВходные данные:\nВ первой строке — варианты поля через точку с запятой в виде «код=Надпись». Во второй — коды записей через пробел (от 1 до 100 кодов). Все коды есть среди вариантов.\n\nВыходные данные:\nСначала строка «Все (k)», где k — число записей. Затем для каждого варианта в порядке первой строки — «Надпись (k)», даже если k равно нулю.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\nchoices = [item.split(\"=\") for item in input().split(\";\")]\ncodes = input().split()\ncounts = Counter(codes)\nprint(f\"Все ({len(codes)})\")\nfor code, label in choices:\n    print(f\"{label} ({counts[code]})\")",
    "method": "Counter возвращает 0 для кода, которого нет, поэтому пустой вариант обрабатывать отдельно не нужно. Порядок берём из вариантов модели, а не из данных: так панель выглядит одинаково при любом наполнении.",
    "tests": [
     {
      "input": "novel=Роман;story=Повесть;poem=Поэма\nstory novel story",
      "expected": "Все (3)\nРоман (1)\nПовесть (2)\nПоэма (0)"
     },
     {
      "input": "1=Да;0=Нет\n0 0 0 1",
      "expected": "Все (4)\nДа (1)\nНет (3)"
     },
     {
      "input": "new=Новый\nnew",
      "expected": "Все (1)\nНовый (1)"
     }
    ]
   },
   {
    "q": "Добавьте действие «Вернуть в продажу» для отмеченных книг.\n\nЧто нужно написать:\nДопишите класс «BookAdmin». Включите действие в настройку actions. Метод «make_available» с параметрами self, request, queryset одним запросом записывает отмеченным книгам in_stock=True и показывает сотруднику сообщение методом message_user. Надпись действия — «Вернуть в продажу».",
    "lang": "text",
    "starter": "@admin.register(Book)\nclass BookAdmin(admin.ModelAdmin):\n    list_display = [\"title\", \"in_stock\"]",
    "solution": "@admin.register(Book)\nclass BookAdmin(admin.ModelAdmin):\n    list_display = [\"title\", \"in_stock\"]\n    actions = [\"make_available\"]\n\n    @admin.action(description=\"Вернуть в продажу\")\n    def make_available(self, request, queryset):\n        count = queryset.update(in_stock=True)\n        self.message_user(request, f\"Возвращено в продажу: {count}\")",
    "method": "В queryset лежат только отмеченные записи, поэтому дополнительный отбор не нужен. Метод update меняет их одним запросом и возвращает число строк — его удобно показать. Если забыть actions, метод есть, а в списке действий его не будет.",
    "tests": [
     {
      "check": "has(/^actions\\s*=\\s*(\\[\\s*([\"'])make_available\\2\\s*,?\\s*\\]|\\(\\s*([\"'])make_available\\3\\s*,\\s*\\))$/m) && has(/^@admin\\.action\\([^)]*description\\s*=\\s*([\"'])Вернуть в продажу\\1[^)]*\\)\\ndef\\s+make_available\\(\\s*self\\s*,\\s*request\\s*,\\s*queryset\\s*\\)\\s*:/m)",
      "label": "Действие включено и подписано"
     },
     {
      "check": "has(/^(\\w+\\s*=\\s*)?queryset\\.update\\(\\s*in_stock\\s*=\\s*True\\s*\\)$/m) || has(/message_user\\([\\s\\S]*queryset\\.update\\(\\s*in_stock\\s*=\\s*True\\s*\\)/)",
      "label": "Отмеченные книги меняются одним запросом"
     },
     {
      "check": "has(/self\\.message_user\\(\\s*request\\s*,\\s*\\S/)",
      "label": "Сотрудник видит сообщение"
     }
    ]
   },
   {
    "q": "Подготовьте страницу подтверждения для действия «Удалить выбранные»: покажите, что исчезнет вместе с книгами.\n\nВходные данные:\nВ первой строке — целое число книг n (от 1 до 30), затем n строк «номер;название». Дальше целое число отзывов m (от 0 до 50), затем m строк «номер книги;имя автора отзыва». В последней строке — номера отмеченных книг через пробел, по возрастанию.\n\nВыходные данные:\nПервая строка — «Книги: a», вторая — «Отзывы: b»: сколько записей будет удалено. Затем для каждой отмеченной книги — строка с её названием, а под ней по строке «- имя» для каждого её отзыва в порядке ввода.",
    "lang": "python",
    "starter": "",
    "solution": "titles = {}\nfor _ in range(int(input())):\n    pk, title = input().split(\";\")\n    titles[pk] = title\nreviews = {pk: [] for pk in titles}\nfor _ in range(int(input())):\n    pk, name = input().split(\";\")\n    reviews[pk].append(name)\nselected = input().split()\nprint(\"Книги:\", len(selected))\nprint(\"Отзывы:\", sum(len(reviews[pk]) for pk in selected))\nfor pk in selected:\n    print(titles[pk])\n    for name in reviews[pk]:\n        print(\"-\", name)",
    "method": "Сначала раскладываем отзывы по книгам, чтобы не искать их заново для каждой отмеченной. Именно так действует on_delete=CASCADE: вместе с книгой удаляется всё, что на неё ссылается. Поэтому админка показывает список до удаления.",
    "tests": [
     {
      "input": "2\n1;Вий\n2;Нос\n3\n1;Анна\n2;Пётр\n1;Иван\n1",
      "expected": "Книги: 1\nОтзывы: 2\nВий\n- Анна\n- Иван"
     },
     {
      "input": "3\n1;А\n2;Б\n3;В\n1\n2;Ольга\n1 3",
      "expected": "Книги: 2\nОтзывы: 0\nА\nВ"
     },
     {
      "input": "2\n5;Демон\n6;Мцыри\n2\n6;Лев\n5;Яна\n5 6",
      "expected": "Книги: 2\nОтзывы: 2\nДемон\n- Яна\nМцыри\n- Лев"
     }
    ]
   },
   {
    "q": "Покажите главы курса на странице самого курса. В модели «Chapter» есть ForeignKey на модель «Course».\n\nЧто нужно написать:\nКод admin.py после импортов. Класс «ChapterInline» — вложенная таблица для модели Chapter с двумя пустыми строками для новых глав. Класс «CourseAdmin», зарегистрированный для модели Course, подключает эту таблицу.",
    "lang": "text",
    "starter": "admin.site.register(Course)\nadmin.site.register(Chapter)",
    "solution": "class ChapterInline(admin.TabularInline):\n    model = Chapter\n    extra = 2\n\n\n@admin.register(Course)\nclass CourseAdmin(admin.ModelAdmin):\n    inlines = [ChapterInline]",
    "method": "Inline пишут для модели с внешним ключом, а подключают к той, на которую ключ указывает. В inlines кладут сам класс, без кавычек, поэтому он должен быть описан выше.",
    "tests": [
     {
      "check": "has(/^class\\s+ChapterInline\\(\\s*(admin\\.)?TabularInline\\s*\\)\\s*:$/m) && has(/^model\\s*=\\s*Chapter$/m)",
      "label": "ChapterInline — таблица для модели Chapter"
     },
     {
      "check": "has(/^extra\\s*=\\s*2$/m)",
      "label": "Две пустые строки для новых глав"
     },
     {
      "check": "has(/^class\\s+ChapterInline[\\s\\S]*^class\\s+CourseAdmin\\(\\s*(admin\\.)?ModelAdmin\\s*\\)\\s*:[\\s\\S]*^inlines\\s*=\\s*(\\[\\s*ChapterInline\\s*,?\\s*\\]|\\(\\s*ChapterInline\\s*,\\s*\\))$/m) && (has(/^@(admin\\.)?register\\(\\s*Course\\s*\\)\\nclass\\s+CourseAdmin/m) || has(/^admin\\.site\\.register\\(\\s*Course\\s*,\\s*(admin_class\\s*=\\s*)?CourseAdmin\\s*\\)$/m))",
      "label": "Таблица подключена к странице курса"
     }
    ]
   },
   {
    "q": "Напишите маленькую админку: она решает, какую страницу показать и можно ли это пользователю.\n\nВходные данные:\nВ первой строке — зарегистрированные модели через пробел в виде приложение.модель, например books.book. Во второй — целое число запросов n (от 1 до 30). В каждой из следующих n строк — вид пользователя и адрес через пробел. Вид: guest (не вошёл), user (обычный), staff (is_staff с правом только смотреть), super (is_superuser). Адреса: /admin/, /admin/приложение/модель/, /admin/приложение/модель/add/ и /admin/приложение/модель/номер/change/, номер — целое число.\n\nВыходные данные:\nДля каждого запроса — одна строка. Для guest и user всегда «302 вход». Неизвестная модель или другой вид адреса — «404». Для /admin/ — «200 главная». Для списка — «200 список модель». Для add — «200 новая модель», но staff получает «403». Для change — «200 модель номер», а staff получает «200 модель номер просмотр».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nregistry = set(input().split())\nPATTERN = re.compile(r\"/admin/(\\w+)/(\\w+)/(?:(add)/|(\\d+)/change/)?\")\n\ndef page(user, url):\n    if user in (\"guest\", \"user\"):\n        return \"302 вход\"\n    if url == \"/admin/\":\n        return \"200 главная\"\n    match = PATTERN.fullmatch(url)\n    if not match or f\"{match[1]}.{match[2]}\" not in registry:\n        return \"404\"\n    model = match[2]\n    if match[3]:\n        return \"403\" if user == \"staff\" else f\"200 новая {model}\"\n    if match[4]:\n        return f\"200 {model} {match[4]}\" + (\" просмотр\" if user == \"staff\" else \"\")\n    return f\"200 список {model}\"\n\nfor _ in range(int(input())):\n    user, url = input().split()\n    print(page(user, url))",
    "method": "Порядок проверок важен: сначала вход, потом существование страницы, в конце права. Так посторонний не узнает даже того, какие модели есть на сайте. Одна регулярная запись с необязательной частью описывает все три страницы модели.",
    "tests": [
     {
      "input": "books.book auth.user\n5\nguest /admin/\nsuper /admin/\nsuper /admin/books/book/\nsuper /admin/books/book/7/change/\nsuper /admin/books/review/",
      "expected": "302 вход\n200 главная\n200 список book\n200 book 7\n404"
     },
     {
      "input": "books.book\n4\nstaff /admin/books/book/add/\nstaff /admin/books/book/3/change/\nuser /admin/books/book/\nstaff /admin/books/book/",
      "expected": "403\n200 book 3 просмотр\n302 вход\n200 список book"
     },
     {
      "input": "shop.item\n4\nsuper /admin/shop/item/add/\nsuper /admin/shop/item/x/change/\nguest /admin/nope/nope/\nsuper /admin/shop/",
      "expected": "200 новая item\n404\n302 вход\n404"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Для кого предназначена админ-панель Django?",
    "o": [
     "Для любых посетителей сайта",
     "Для сотрудников, которым доверяют данные",
     "Для поисковых систем и роботов",
     "Для автоматических тестов проекта"
    ],
    "a": 1,
    "e": "Покупателям пишут обычные страницы со своими правилами."
   },
   {
    "q": "Что нужно сделать, чтобы модель появилась в админке?",
    "o": [
     "Написать для неё шаблон admin.html",
     "Зарегистрировать её в файле admin.py",
     "Добавить её имя в настройку DATABASES",
     "Перезаписать метод save() у модели"
    ],
    "a": 1,
    "e": "Достаточно admin.site.register(Book) или декоратора @admin.register(Book)."
   },
   {
    "q": "Почему createsuperuser сообщает «no such table: auth_user»?",
    "o": [
     "Не запущен сервер разработки",
     "Не выполнена команда migrate",
     "Выбран слишком простой пароль",
     "Модель Book не зарегистрирована"
    ],
    "a": 1,
    "e": "Пользователи хранятся в таблице, которую создают миграции приложения auth."
   },
   {
    "q": "Что означает настройка list_editable = [\"price\"]?",
    "o": [
     "Цену можно менять прямо в списке записей",
     "Цену можно менять только в консоли",
     "Столбец с ценой скрыт из списка",
     "По столбцу с ценой включён поиск"
    ],
    "a": 0,
    "e": "Такое поле должно быть в list_display и не может быть первым столбцом."
   },
   {
    "q": "Как админка ищет запрос из двух слов?",
    "o": [
     "Оба слова должны стоять рядом в одном поле",
     "Достаточно, чтобы нашлось любое из двух слов",
     "Второе слово запроса всегда отбрасывается",
     "Каждое слово должно найтись хотя бы в одном поле"
    ],
    "a": 3,
    "e": "Поэтому «Гоголь Вий» находит книгу по автору и названию сразу."
   },
   {
    "q": "Что получает метод действия в параметре queryset?",
    "o": [
     "Записи, отмеченные галочками в списке",
     "Все записи таблицы без исключения",
     "Только первую запись на странице",
     "Текст последнего запроса SQL"
    ],
    "a": 0,
    "e": "К набору применяют update() или перебирают его циклом."
   },
   {
    "q": "Зачем свой столбец описывают с ordering=\"price\"?",
    "o": [
     "Чтобы в нём всегда выводилась цена книги",
     "Чтобы его могли менять только сотрудники",
     "Чтобы по нему можно было сортировать список",
     "Чтобы он стал первым столбцом таблицы"
    ],
    "a": 2,
    "e": "База не знает о методе Python, поэтому ей называют настоящее поле."
   },
   {
    "q": "К какой модели подключают Inline с отзывами о книге?",
    "o": [
     "К отзыву, в котором лежит внешний ключ",
     "К книге, на которую указывает внешний ключ",
     "К пользователю, который оставил отзыв",
     "К любой модели из того же приложения"
    ],
    "a": 1,
    "e": "Класс описывают для Review, а добавляют в inlines класса BookAdmin."
   },
   {
    "q": "Почему created_at с auto_now_add указывают в readonly_fields?",
    "o": [
     "Без этого дата создания не запишется в базу данных",
     "Поля с датами никогда не показывают в админке",
     "Это поле нельзя менять, и в обычной форме оно вызовет ошибку",
     "Так дата будет обновляться при каждом сохранении"
    ],
    "a": 2,
    "e": "Django заполняет поле сам и считает его нередактируемым."
   },
   {
    "q": "Что разрешает признак is_staff?",
    "o": [
     "Войти в админку, но без прав на модели",
     "Выполнять любые действия на всём сайте",
     "Менять код проекта через браузер",
     "Получать письма об ошибках сайта"
    ],
    "a": 0,
    "e": "Права на модели выдают отдельно, а всё сразу разрешает is_superuser."
   }
  ]
 },
 {
  "id": "dj-2-1",
  "body": "## Почему данные делят на таблицы\nВ прошлых уроках автор был строкой внутри книги. Это неудобно: «Н. Гоголь» и «Гоголь Н.» станут разными людьми, а дату рождения придётся повторять в каждой книге. Правильнее хранить авторов отдельно, а в книге — **связь** с автором.\n\nИз курса баз данных вы знаете три вида связей. В Django у каждого есть своё поле:\n- **один ко многим** — `ForeignKey`: у автора много книг, у книги один автор;\n- **многие ко многим** — `ManyToManyField`: у книги много меток, у метки много книг;\n- **один к одному** — `OneToOneField`: у книги один паспорт с ISBN.\n\nВот модели этого урока:\n```python\nfrom django.db import models\n\n\nclass Author(models.Model):\n    name = models.CharField(\"имя\", max_length=120, unique=True)\n\n    def __str__(self):\n        return self.name\n\n\nclass Tag(models.Model):\n    name = models.CharField(\"название\", max_length=40, unique=True)\n\n    def __str__(self):\n        return self.name\n\n\nclass Book(models.Model):\n    title = models.CharField(\"название\", max_length=200)\n    author = models.ForeignKey(Author, on_delete=models.PROTECT, related_name=\"books\")\n    tags = models.ManyToManyField(Tag, related_name=\"books\", blank=True)\n    price = models.PositiveIntegerField(\"цена\")\n    stock = models.PositiveIntegerField(\"остаток\", default=0)\n\n    class Meta:\n        ordering = [\"title\"]\n\n    def __str__(self):\n        return self.title\n\n\nclass Passport(models.Model):\n    book = models.OneToOneField(Book, on_delete=models.CASCADE, related_name=\"passport\")\n    isbn = models.CharField(\"ISBN\", max_length=17)\n\n\nclass Review(models.Model):\n    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name=\"reviews\")\n    name = models.CharField(\"имя\", max_length=60)\n    rating = models.PositiveSmallIntegerField(\"оценка\", default=5)\n```\nЕсли повторяете урок в старом проекте, проще начать с чистой базы: превратить текст в связь одной командой нельзя, понадобилась бы миграция с переносом данных.\n\n## ForeignKey: один ко многим\nПоле `author` хранит номер автора в столбце `author_id`. В Python же вы работаете с объектами:\n```python\n>>> gogol = Author.objects.create(name=\"Н. Гоголь\")\n>>> bulgakov = Author.objects.create(name=\"М. Булгаков\")\n>>> pushkin = Author.objects.create(name=\"А. Пушкин\")\n>>> viy = Book.objects.create(title=\"Вий\", author=gogol, price=150, stock=3)\n>>> nose = Book.objects.create(title=\"Нос\", author=gogol, price=120)\n>>> master = Book.objects.create(title=\"Мастер и Маргарита\", author=bulgakov, price=450, stock=5)\n>>> viy.author.name\n'Н. Гоголь'\n>>> viy.author_id\n1\n```\n### Обратная сторона и related_name\nОт автора к книгам ведёт имя из `related_name`. Это менеджер, у него есть все знакомые методы:\n```python\n>>> gogol.books.all()\n<QuerySet [<Book: Вий>, <Book: Нос>]>\n>>> gogol.books.filter(stock__gt=0).count()\n1\n```\nБез `related_name` имя было бы `gogol.book_set`. Задавайте понятное имя во множественном числе.\n\n### on_delete: что делать при удалении\nПараметр обязателен. Он отвечает, что будет с книгами, если удаляют автора:\n- `CASCADE` — удалить вместе с ним. Годится для частей целого: отзывы книги, строки заказа;\n- `PROTECT` — запретить удаление, пока есть ссылки. Годится для важных данных;\n- `SET_NULL` — оставить запись, а ссылку сделать пустой. Поле должно иметь `null=True`;\n- `SET_DEFAULT` — подставить значение из `default`.\n\n```python\n>>> from django.db.models import ProtectedError\n>>> try:\n...     gogol.delete()\n... except ProtectedError as error:\n...     print(len(error.protected_objects), \"книги мешают удалению\")\n2 книги мешают удалению\n```\n\n## ManyToMany: многие ко многим\nОбычный столбец не может хранить несколько меток. Поэтому Django создаёт **промежуточную таблицу** `books_book_tags` с парами «книга — метка». Вы её почти не замечаете:\n```python\n>>> classic = Tag.objects.create(name=\"классика\")\n>>> mystic = Tag.objects.create(name=\"мистика\")\n>>> viy.tags.add(classic, mystic)\n>>> master.tags.set([classic, mystic])\n>>> nose.tags.add(classic)\n>>> viy.tags.remove(classic)\n>>> [tag.name for tag in viy.tags.all()]\n['мистика']\n>>> mystic.books.count()\n2\n```\nМетод `add` добавляет, повтор не страшен; `remove` убирает, `set` заменяет весь набор, `clear` очищает. Запись в базу идёт сразу, `save()` не нужен. Но сама книга уже должна быть сохранена: без номера пару не составить.\n\nЕсли у самой связи есть данные, например количество товара в заказе, таблицу описывают отдельной моделью и указывают её: `models.ManyToManyField(Product, through=\"OrderItem\")`.\n\n## OneToOne: один к одному\nЭто `ForeignKey` с запретом повторов. С обратной стороны получается **один объект**, а не набор:\n```python\n>>> passport = Passport.objects.create(book=viy, isbn=\"978-5-00-000001-1\")\n>>> viy.passport.isbn\n'978-5-00-000001-1'\n>>> hasattr(nose, \"passport\")\nFalse\n```\nЕсли паспорта нет, обращение `nose.passport` вызовет исключение `RelatedObjectDoesNotExist`. Так часто отделяют редкие или объёмные данные, например профиль пользователя.\n\n## Поиск через связи\nДва подчёркивания ведут и в соседнюю таблицу. Django сам добавит `JOIN`:\n```python\n>>> Book.objects.filter(author__name=\"Н. Гоголь\")\n<QuerySet [<Book: Вий>, <Book: Нос>]>\n>>> Author.objects.filter(books__price__gt=400)\n<QuerySet [<Author: М. Булгаков>]>\n>>> Author.objects.filter(books__price__lt=200)\n<QuerySet [<Author: Н. Гоголь>, <Author: Н. Гоголь>]>\n```\nПочему Гоголь появился дважды? `JOIN` дал по строке на каждую подходящую книгу. Повторы убирает `distinct()`. Помните о нём всегда, когда условие идёт в сторону «многих».\n\n## Проблема N+1 и select_related\nВыведем книги с авторами и посчитаем запросы:\n```python\n>>> from django.db import connection, reset_queries\n>>> reset_queries()\n>>> for book in Book.objects.all():\n...     print(book.title, \"-\", book.author.name)\nВий - Н. Гоголь\nМастер и Маргарита - М. Булгаков\nНос - Н. Гоголь\n>>> len(connection.queries)\n4\n```\nОдин запрос за книгами и ещё по одному за автором **каждой** книги. Для 100 книг это 101 запрос. Такую ошибку называют **N+1**, и она — самая частая причина медленных страниц.\n\n`select_related()` просит взять авторов сразу, через `JOIN`:\n```python\n>>> reset_queries()\n>>> for book in Book.objects.select_related(\"author\"):\n...     name = book.author.name\n>>> len(connection.queries)\n1\n```\nОн подходит там, где с другой стороны **один** объект: `ForeignKey` и `OneToOneField`. По цепочке тоже можно: `Review.objects.select_related(\"book__author\")`.\n\n## prefetch_related\nДля «многих» — меток или отзывов — `JOIN` размножил бы строки. Поэтому `prefetch_related()` делает **второй запрос** и раскладывает результат в Python:\n```python\n>>> reset_queries()\n>>> for book in Book.objects.prefetch_related(\"tags\"):\n...     print(book.title, [tag.name for tag in book.tags.all()])\nВий ['мистика']\nМастер и Маргарита ['классика', 'мистика']\nНос ['классика']\n>>> len(connection.queries)\n2\n```\nЗапросов всегда два, сколько бы ни было книг. Второй выглядит так: `... WHERE book_id IN (1, 3, 2)`. Оба метода можно соединять: `Book.objects.select_related(\"author\").prefetch_related(\"tags\", \"reviews\")`.\n\nВнутри цикла вызывайте только `all()`. Любой `filter()` — новый запрос, и загруженное не поможет. Нужен отбор — опишите его заранее объектом `Prefetch`:\n```python\n>>> from django.db.models import Prefetch\n>>> good = Review.objects.filter(rating__gte=4)\n>>> books = Book.objects.prefetch_related(Prefetch(\"reviews\", queryset=good, to_attr=\"good_reviews\"))\n>>> [len(book.good_reviews) for book in books]\n[0, 0, 0]\n```\nОтзывов пока нет, поэтому списки пусты.\n\n### Подстраховка в Django 6.1\nВ версии 6.1 появились **режимы загрузки**. С `FETCH_PEERS` первое обращение к автору загрузит авторов сразу для **всех** книг набора:\n```python\n>>> from django.db import models\n>>> reset_queries()\n>>> for book in Book.objects.fetch_mode(models.FETCH_PEERS):\n...     name = book.author.name\n>>> len(connection.queries)\n2\n```\nЭто спасает от забытой загрузки, но в старых версиях такого метода нет, а `select_related` обошёлся бы одним запросом.\n\n## aggregate и annotate\nСчитать суммы и средние должна база. Функции берут из `django.db.models`: `Count`, `Sum`, `Avg`, `Min`, `Max`.\n\n`aggregate()` даёт **один итог** по всему набору — словарь:\n```python\n>>> from django.db.models import Avg, Count, Sum\n>>> Book.objects.aggregate(total=Sum(\"stock\"), middle=Avg(\"price\"))\n{'total': 8, 'middle': 240.0}\n```\nДля пустого набора `Sum` вернёт `None`. Чтобы получить ноль, пишут `Sum(\"stock\", default=0)`.\n\n`annotate()` добавляет число **каждому объекту**, это `GROUP BY` из SQL:\n```python\n>>> authors = Author.objects.annotate(book_count=Count(\"books\")).order_by(\"-book_count\", \"name\")\n>>> for author in authors:\n...     print(author.name, author.book_count)\nН. Гоголь 2\nМ. Булгаков 1\nА. Пушкин 0\n>>> authors.filter(book_count__gte=2)\n<QuerySet [<Author: Н. Гоголь>]>\n```\nПо новому полю можно сортировать и отбирать, `filter` после `annotate` превратится в `HAVING`. Сортировку задавайте явно: при группировке порядок из `Meta` не действует.\n\nЕсли считать **две** связи сразу, числа перемножатся: 2 метки и 3 отзыва дадут 6 и 6. Спасает `distinct=True`: `Count(\"tags\", distinct=True)`.\n\n## Q: сложные условия\nЗапятая в `filter()` означает только «и». Для «или» и «не» условия заворачивают в `Q`:\n```python\n>>> from django.db.models import F, Q\n>>> Book.objects.filter(Q(price__lt=130) | Q(author=bulgakov))\n<QuerySet [<Book: Мастер и Маргарита>, <Book: Нос>]>\n>>> Book.objects.filter(~Q(tags=classic), price__lt=200)\n<QuerySet [<Book: Вий>]>\n```\nЗнак `|` — «или», `&` — «и», `~` — «не». Каждое условие берут в свои скобки `Q(...)`. Обычные условия пишут **после** всех `Q`. Условие можно собирать по частям, это удобно для поиска: `query = Q(title__icontains=word) | Q(author__name__icontains=word)`.\n\n## F: значение из самой строки\n`F(\"stock\")` означает «то, что лежит в столбце stock». С ним сравнивают два столбца и меняют число **внутри базы**:\n```python\n>>> Book.objects.filter(price__gt=F(\"stock\") * 50)\n<QuerySet [<Book: Мастер и Маргарита>, <Book: Нос>]>\n>>> Book.objects.filter(pk=viy.pk, stock__gt=0).update(stock=F(\"stock\") - 1)\n1\n>>> viy.refresh_from_db()\n>>> viy.stock\n2\n```\nПочему не `viy.stock -= 1` и `save()`? Представьте двух покупателей сразу. Оба прочитали 3, оба записали 2 — одна продажа потеряна. Это **состояние гонки**. С `F` база сама вычитает единицу дважды, и останется 1. Условие `stock__gt=0` не даст продать то, чего нет: если `update` вернул 0, товар закончился.\n\n## Менеджеры: свои слова для запросов\nЕсли условие «книги в наличии» повторяется в пяти местах, дайте ему имя. Методы пишут в наследнике `QuerySet`:\n```python\nclass BookQuerySet(models.QuerySet):\n    def in_stock(self):\n        return self.filter(stock__gt=0)\n\n    def cheaper(self, price):\n        return self.filter(price__lt=price)\n\n\nclass Book(models.Model):\n    # поля те же\n    objects = BookQuerySet.as_manager()\n```\nТеперь запрос читается как фраза, и методы соединяются в цепочку:\n```python\n>>> Book.objects.in_stock().cheaper(200)\n<BookQuerySet [<Book: Вий>]>\n>>> gogol.books.in_stock().count()\n1\n```\nМенеджеру можно изменить и сам исходный набор, переопределив `get_queryset()`:\n```python\nclass InStockManager(models.Manager):\n    def get_queryset(self):\n        return super().get_queryset().filter(stock__gt=0)\n```\nТакой менеджер добавляют **вторым**: `available = InStockManager()`. Если сделать его главным `objects`, админка не увидит закончившиеся книги, и вы удивитесь пропаже. Миграция после этих изменений не нужна: таблица прежняя.\n\n## Типичные ошибки\n- **N+1** в шаблоне: `{{ book.author.name }}` внутри цикла без `select_related`.\n- **`select_related(\"tags\")`** для многих — `FieldError`, нужен `prefetch_related`.\n- **`CASCADE` по привычке**: удалили категорию и потеряли товары. Подумайте о `PROTECT`.\n- **Повторы** при условии на «многих» — добавьте `distinct()`.\n- **`or` вместо `|`** между `Q`: Python молча возьмёт только первое условие.\n- **Чтение, вычитание, `save()`** вместо `F` — потерянные продажи.\n\n> Открыли страницу — посчитайте запросы. Если их число растёт вместе с числом строк, ищите N+1.\n\n## Итоги\n- `ForeignKey`, `ManyToManyField`, `OneToOneField` описывают три вида связей.\n- `on_delete` решает судьбу записей при удалении, `related_name` называет обратную сторону.\n- `select_related` — `JOIN` для одного объекта, `prefetch_related` — второй запрос для многих.\n- `aggregate` даёт один итог, `annotate` — число каждому объекту.\n- `Q` нужен для «или» и «не», `F` — для значения из столбца.\n- Повторяющиеся условия прячут в методы своего `QuerySet`.",
  "tasks": [
   {
    "q": "Опишите связи модели урока. Модели «Course» и «Skill» уже есть.\n\nЧто нужно написать:\nКласс «Lesson» — модель Django. Поле «title» — текст до 150 символов. Поле «course» — связь «один ко многим» с Course: при удалении курса уроки удаляются, с обратной стороны уроки доступны по имени lessons. Поле «skills» — связь «многие ко многим» со Skill, с обратной стороны — тоже lessons.",
    "lang": "text",
    "starter": "class Lesson(models.Model):\n    title = models.CharField(max_length=150)\n    course = models.CharField(max_length=150)\n    skills = models.TextField()",
    "solution": "class Lesson(models.Model):\n    title = models.CharField(max_length=150)\n    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name=\"lessons\")\n    skills = models.ManyToManyField(Skill, related_name=\"lessons\")",
    "method": "ForeignKey пишут на стороне «многих»: урок знает свой курс. У ManyToManyField параметра on_delete нет: при удалении исчезает только пара в промежуточной таблице. Одинаковые related_name не мешают друг другу, ведь они принадлежат разным моделям.",
    "tests": [
     {
      "check": "has(/^course\\s*=\\s*models\\.ForeignKey\\(\\s*(to\\s*=\\s*)?([\"']?)Course\\2\\s*,(?=.*related_name\\s*=\\s*[\"']lessons[\"']).*\\)$/m)",
      "label": "course — ForeignKey с именем обратной связи"
     },
     {
      "check": "has(/^course\\s*=\\s*models\\.ForeignKey\\(.*(on_delete\\s*=\\s*|Course[\"']?\\s*,\\s*)models\\.CASCADE\\b.*\\)$/m)",
      "label": "Уроки удаляются вместе с курсом"
     },
     {
      "check": "has(/^skills\\s*=\\s*models\\.ManyToManyField\\(\\s*(to\\s*=\\s*)?([\"']?)Skill\\2\\s*,(?=.*related_name\\s*=\\s*[\"']lessons[\"'])(?!.*on_delete).*\\)$/m)",
      "label": "skills — ManyToManyField без on_delete"
     }
    ]
   },
   {
    "q": "Напишите SQL для запроса Book.objects.filter(author__country=\"Россия\", stock__gt=0).order_by(\"title\") с именем автора.\n\nТаблицы:\nbooks_author — авторы: id (целое число), name (текст), country (текст).\nbooks_book — книги: id (целое число), title (текст), author_id (номер автора), stock (целое число).\n\nВыходные данные:\nСтолбцы: название книги и имя автора. Порядок — по названию книги.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT books_book.title, books_author.name\nFROM books_book\nJOIN books_author ON books_book.author_id = books_author.id\nWHERE books_author.country = 'Россия' AND books_book.stock > 0\nORDER BY books_book.title;",
    "method": "Запись author__country ведёт в таблицу авторов, поэтому появляется JOIN по столбцу author_id. Если добавить select_related, Django возьмёт и остальные столбцы автора тем же запросом.",
    "tests": [
     {
      "setup": "CREATE TABLE books_author (id integer PRIMARY KEY, name text, country text);\nCREATE TABLE books_book (id integer PRIMARY KEY, title text, author_id integer, stock integer);\nINSERT INTO books_author VALUES (1,'Гоголь','Россия'),(2,'Дюма','Франция');\nINSERT INTO books_book VALUES (1,'Нос',1,0),(2,'Вий',1,3),(3,'Три мушкетёра',2,4);",
      "expected": "Вий|Гоголь"
     },
     {
      "setup": "CREATE TABLE books_author (id integer PRIMARY KEY, name text, country text);\nCREATE TABLE books_book (id integer PRIMARY KEY, title text, author_id integer, stock integer);\nINSERT INTO books_author VALUES (5,'Бунин','Россия'),(6,'Чехов','Россия');\nINSERT INTO books_book VALUES (1,'Чайка',6,1),(2,'Антоновские яблоки',5,2),(3,'Дядя Ваня',6,8);",
      "expected": "Антоновские яблоки|Бунин\nДядя Ваня|Чехов\nЧайка|Чехов"
     },
     {
      "setup": "CREATE TABLE books_author (id integer PRIMARY KEY, name text, country text);\nCREATE TABLE books_book (id integer PRIMARY KEY, title text, author_id integer, stock integer);\nINSERT INTO books_author VALUES (1,'Гёте','Германия'),(2,'Лесков','Россия');\nINSERT INTO books_book VALUES (1,'Фауст',1,9),(2,'Левша',2,1);",
      "expected": "Левша|Лесков"
     }
    ]
   },
   {
    "q": "Посчитайте запросы к базе для страницы со списком книг.\n\nВходные данные:\nВ первой строке — целое число книг n (от 0 до 1000). Во второй — связи, которые показывает страница для каждой книги, через пробел: author (один объект), tags и reviews (много объектов), или слово «нет». В третьей — что загружено заранее: записи select:имя и prefetch:имя через пробел, или слово «нет».\n\nВыходные данные:\nОдно целое число — сколько запросов будет выполнено. Список книг — 1 запрос. Каждая запись select запросов не добавляет, каждая prefetch добавляет 1, если книги есть. Связь, которую не загрузили заранее, требует по запросу на каждую книгу. Запись select допустима только для author: если она указана для tags или reviews, выведите «FieldError».",
    "lang": "python",
    "starter": "",
    "solution": "def read():\n    line = input()\n    return [] if line == \"нет\" else line.split()\n\nn = int(input())\nshown = read()\nloaded = [item.split(\":\") for item in read()]\nif any(kind == \"select\" and name != \"author\" for kind, name in loaded):\n    print(\"FieldError\")\nelse:\n    total = 1\n    if n:\n        total += sum(kind == \"prefetch\" for kind, name in loaded)\n    ready = {name for kind, name in loaded}\n    total += n * sum(name not in ready for name in shown)\n    print(total)",
    "method": "Формула показывает суть N+1: незагруженная связь умножается на число книг, а загруженная стоит ноль или один запрос. Заметьте, что лишний prefetch тоже имеет цену: запрос выполнится, даже если страница эту связь не показывает.",
    "tests": [
     {
      "input": "100\nauthor tags\nнет",
      "expected": "201"
     },
     {
      "input": "100\nauthor tags\nselect:author prefetch:tags",
      "expected": "2"
     },
     {
      "input": "5\ntags\nselect:tags",
      "expected": "FieldError"
     }
    ]
   },
   {
    "q": "Напишите SQL для запроса Author.objects.annotate(n=Count(\"books\")).filter(n__lte=1).order_by(\"name\").\n\nТаблицы:\nbooks_author — авторы: id (целое число), name (текст).\nbooks_book — книги: id (целое число), title (текст), author_id (номер автора).\n\nВыходные данные:\nСтолбцы: имя автора и число его книг. В ответ попадают авторы, у которых не больше одной книги, в том числе совсем без книг (число 0). Порядок — по имени.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT books_author.name, COUNT(books_book.id) AS n\nFROM books_author\nLEFT JOIN books_book ON books_book.author_id = books_author.id\nGROUP BY books_author.id, books_author.name\nHAVING COUNT(books_book.id) <= 1\nORDER BY books_author.name;",
    "method": "Нужен LEFT JOIN: обычный JOIN потерял бы авторов без книг. Считаем books_book.id, а не звёздочку, иначе у автора без книг получилась бы единица. Отбор по посчитанному числу идёт в HAVING.",
    "tests": [
     {
      "setup": "CREATE TABLE books_author (id integer PRIMARY KEY, name text);\nCREATE TABLE books_book (id integer PRIMARY KEY, title text, author_id integer);\nINSERT INTO books_author VALUES (1,'Гоголь'),(2,'Булгаков'),(3,'Пушкин');\nINSERT INTO books_book VALUES (1,'Вий',1),(2,'Нос',1),(3,'Морфий',2);",
      "expected": "Булгаков|1\nПушкин|0"
     },
     {
      "setup": "CREATE TABLE books_author (id integer PRIMARY KEY, name text);\nCREATE TABLE books_book (id integer PRIMARY KEY, title text, author_id integer);\nINSERT INTO books_author VALUES (1,'Чехов');",
      "expected": "Чехов|0"
     },
     {
      "setup": "CREATE TABLE books_author (id integer PRIMARY KEY, name text);\nCREATE TABLE books_book (id integer PRIMARY KEY, title text, author_id integer);\nINSERT INTO books_author VALUES (1,'Бунин'),(2,'Лесков'),(3,'Грин');\nINSERT INTO books_book VALUES (1,'Левша',2),(2,'Алые паруса',3),(3,'Тёмные аллеи',1),(4,'Бегущая по волнам',3);",
      "expected": "Бунин|1\nЛесков|1"
     }
    ]
   },
   {
    "q": "Напишите свой класс «Q», чтобы условия можно было соединять знаками |, & и ~.\n\nВходные данные:\nПервые три строки — условия a, b и c в виде «поле lookup число» через пробел. Поля: price, stock, pages. Lookup: lt, gt или exact. В четвёртой строке — целое число книг n (от 1 до 50). В каждой из следующих n строк — название, price, stock и pages через точку с запятой, числа целые.\n\nВыходные данные:\nНазвания книг, для которых верно условие (a | b) & ~c, в порядке ввода, по одному на строке. Если таких нет — «пусто».",
    "lang": "python",
    "starter": "class Q:\n    def __init__(self, check):\n        self.check = check\n\n    def __or__(self, other):\n        return Q(lambda book: self.check(book) or other.check(book))",
    "solution": "class Q:\n    def __init__(self, check):\n        self.check = check\n\n    def __or__(self, other):\n        return Q(lambda book: self.check(book) or other.check(book))\n\n    def __and__(self, other):\n        return Q(lambda book: self.check(book) and other.check(book))\n\n    def __invert__(self):\n        return Q(lambda book: not self.check(book))\n\ndef condition():\n    field, lookup, number = input().split()\n    number = int(number)\n    if lookup == \"lt\":\n        return Q(lambda book: book[field] < number)\n    if lookup == \"gt\":\n        return Q(lambda book: book[field] > number)\n    return Q(lambda book: book[field] == number)\n\na, b, c = condition(), condition(), condition()\nquery = (a | b) & ~c\nfound = False\nfor _ in range(int(input())):\n    title, *numbers = input().split(\";\")\n    book = dict(zip([\"price\", \"stock\", \"pages\"], map(int, numbers)))\n    if query.check(book):\n        found = True\n        print(title)\nif not found:\n    print(\"пусто\")",
    "method": "Знаки |, & и ~ — это методы __or__, __and__ и __invert__. Каждый возвращает новый Q, поэтому выражения можно соединять сколько угодно. Слова or и and так переопределить нельзя, поэтому с настоящим Q они работают неправильно.",
    "tests": [
     {
      "input": "price lt 130\nprice gt 400\nstock exact 0\n4\nВий;150;3;96\nНос;120;0;64\nМастер и Маргарита;450;5;480\nМцыри;90;7;48",
      "expected": "Мастер и Маргарита\nМцыри"
     },
     {
      "input": "pages gt 100\npages lt 50\nprice gt 10\n2\nА;20;1;200\nБ;30;1;20",
      "expected": "пусто"
     },
     {
      "input": "stock exact 1\nstock exact 2\npages exact 7\n3\nодин;1;1;7\nдва;1;2;8\nтри;1;3;9",
      "expected": "два"
     }
    ]
   },
   {
    "q": "Напишите три строки для магазина с моделями этого урока: Book (author, tags, price, stock), Author и Tag. Импорты F и Q уже есть.\n\nЧто нужно написать:\n«books» — все книги, для которых заранее загружены автор (тем же запросом, через JOIN) и метки (вторым запросом). «found» — книги, которые дешевле 100 или которых на складе 0. Третья строка без присваивания: одним запросом поднимите цену всех книг на 10, используя значение из столбца.",
    "lang": "text",
    "starter": "books = Book.objects.all()\nfound = Book.objects.filter(price__lt=100, stock=0)",
    "solution": "books = Book.objects.select_related(\"author\").prefetch_related(\"tags\")\nfound = Book.objects.filter(Q(price__lt=100) | Q(stock=0))\nBook.objects.update(price=F(\"price\") + 10)",
    "method": "Автор у книги один — select_related, меток много — prefetch_related. Запятая в filter означает «и», поэтому для «или» нужен Q. Выражение с F вычисляет база, и цена каждой строки растёт от своего значения.",
    "tests": [
     {
      "check": "has(/^books\\s*=\\s*Book\\.objects(?=.*\\.select_related\\(\\s*[\"']author[\"']\\s*\\))(?=.*\\.prefetch_related\\(\\s*[\"']tags[\"']\\s*\\))(\\.(all|select_related|prefetch_related)\\([^()]*\\))+$/m)",
      "label": "Автор загружен через JOIN, метки — вторым запросом"
     },
     {
      "check": "has(/^found\\s*=\\s*Book\\.objects(\\.all\\(\\))?\\.filter\\(\\s*(Q\\(\\s*price__lt\\s*=\\s*100\\s*\\)\\s*\\|\\s*Q\\(\\s*stock(__exact)?\\s*=\\s*0\\s*\\)|Q\\(\\s*stock(__exact)?\\s*=\\s*0\\s*\\)\\s*\\|\\s*Q\\(\\s*price__lt\\s*=\\s*100\\s*\\))\\s*\\)$/m)",
      "label": "Условие «или» собрано из Q"
     },
     {
      "check": "has(/^(\\w+\\s*=\\s*)?Book\\.objects(\\.all\\(\\))?\\.update\\(\\s*price\\s*=\\s*(F\\(\\s*[\"']price[\"']\\s*\\)\\s*\\+\\s*10|10\\s*\\+\\s*F\\(\\s*[\"']price[\"']\\s*\\))\\s*\\)$/m)",
      "label": "Цена растёт внутри базы"
     }
    ]
   },
   {
    "q": "Удалите автора по правилам on_delete.\n\nВходные данные:\nВ первой строке — правило: CASCADE, PROTECT или SET_NULL. Во второй — целое число книг n (от 1 до 50). В каждой из следующих n строк — название книги и имя автора через точку с запятой. В последней строке — имя автора, которого удаляют.\n\nВыходные данные:\nЕсли правило PROTECT и у автора есть книги — одна строка «ProtectedError: k», где k — число его книг. Иначе — оставшиеся книги в порядке ввода, строки «название;автор». Вместо пустой ссылки пишется NULL. Если книг не осталось — «книг нет».",
    "lang": "python",
    "starter": "",
    "solution": "rule = input()\nbooks = [input().split(\";\") for _ in range(int(input()))]\nauthor = input()\ncount = sum(name == author for title, name in books)\nif rule == \"PROTECT\" and count:\n    print(f\"ProtectedError: {count}\")\nelse:\n    if rule == \"CASCADE\":\n        books = [book for book in books if book[1] != author]\n    elif rule == \"SET_NULL\":\n        books = [[title, \"NULL\" if name == author else name] for title, name in books]\n    for title, name in books:\n        print(f\"{title};{name}\")\n    if not books:\n        print(\"книг нет\")",
    "method": "При CASCADE пропадают записи, при SET_NULL — только ссылка, при PROTECT удаление не начинается вовсе. Если у автора нет книг, все три правила ведут себя одинаково. Выбирая правило, спросите себя: имеет ли запись смысл без того, на что она ссылается?",
    "tests": [
     {
      "input": "CASCADE\n3\nВий;Гоголь\nИдиот;Достоевский\nНос;Гоголь\nГоголь",
      "expected": "Идиот;Достоевский"
     },
     {
      "input": "PROTECT\n2\nВий;Гоголь\nНос;Гоголь\nГоголь",
      "expected": "ProtectedError: 2"
     },
     {
      "input": "SET_NULL\n2\nВий;Гоголь\nИдиот;Достоевский\nГоголь",
      "expected": "Вий;NULL\nИдиот;Достоевский"
     }
    ]
   },
   {
    "q": "Повторите работу prefetch_related: один запрос за всеми отзывами и раскладка по книгам.\n\nВходные данные:\nВ первой строке — целое число книг n (от 1 до 50), затем n строк «номер;название». Дальше целое число отзывов m (от 0 до 200), затем m строк «номер книги;оценка», оценка — целое число от 1 до 5. Среди отзывов могут быть отзывы о книгах не из списка.\n\nВыходные данные:\nПервая строка — условие второго запроса: «WHERE book_id IN (номера через запятую и пробел)» в порядке книг. Затем для каждой книги — «название: оценки через пробел» или «название: нет отзывов».",
    "lang": "python",
    "starter": "",
    "solution": "books = [input().split(\";\") for _ in range(int(input()))]\nreviews = [input().split(\";\") for _ in range(int(input()))]\n\nprint(f\"WHERE book_id IN ({', '.join(pk for pk, title in books)})\")\nby_book = {pk: [] for pk, title in books}\nfor pk, rating in reviews:\n    if pk in by_book:\n        by_book[pk].append(rating)\nfor pk, title in books:\n    print(f\"{title}:\", \" \".join(by_book[pk]) or \"нет отзывов\")",
    "method": "Словарь «номер книги — список отзывов» позволяет разложить все отзывы за один проход. Поиск отзывов внутри цикла по книгам был бы тем же N+1, только в Python. Django делает то же самое и кладёт результат в кеш каждой книги.",
    "tests": [
     {
      "input": "2\n1;Вий\n4;Нос\n4\n4;5\n1;3\n4;2\n9;1",
      "expected": "WHERE book_id IN (1, 4)\nВий: 3\nНос: 5 2"
     },
     {
      "input": "1\n7;Идиот\n0",
      "expected": "WHERE book_id IN (7)\nИдиот: нет отзывов"
     },
     {
      "input": "3\n3;В\n1;А\n2;Б\n2\n2;4\n3;4",
      "expected": "WHERE book_id IN (3, 1, 2)\nВ: 4\nА: нет отзывов\nБ: 4"
     }
    ]
   },
   {
    "q": "Дайте имена частым запросам модели «Article» с полями is_published (логическое) и views (целое число).\n\nЧто нужно написать:\nКласс «ArticleQuerySet» — наследник QuerySet с двумя методами. «published» без параметров оставляет опубликованные статьи. «popular» с параметром limit оставляет статьи, у которых views не меньше limit. В класс Article добавьте менеджер objects на основе этого класса.",
    "lang": "text",
    "starter": "class Article(models.Model):\n    is_published = models.BooleanField(default=False)\n    views = models.PositiveIntegerField(default=0)",
    "solution": "class ArticleQuerySet(models.QuerySet):\n    def published(self):\n        return self.filter(is_published=True)\n\n    def popular(self, limit):\n        return self.filter(views__gte=limit)\n\n\nclass Article(models.Model):\n    is_published = models.BooleanField(default=False)\n    views = models.PositiveIntegerField(default=0)\n\n    objects = ArticleQuerySet.as_manager()",
    "method": "Методы обращаются к self, то есть к текущему набору, поэтому их можно соединять: Article.objects.published().popular(100). Если забыть return, метод вернёт None, и цепочка оборвётся.",
    "tests": [
     {
      "check": "has(/^class\\s+ArticleQuerySet\\(\\s*(models\\.)?QuerySet\\s*\\)\\s*:$/m) && has(/^def\\s+published\\(\\s*self\\s*\\)\\s*:\\nreturn\\s+self\\.filter\\(\\s*is_published\\s*=\\s*True\\s*\\)$/m)",
      "label": "Метод published отбирает опубликованные"
     },
     {
      "check": "has(/^def\\s+popular\\(\\s*self\\s*,\\s*limit\\b[^)]*\\)\\s*:\\nreturn\\s+self\\.filter\\(\\s*(views__gte\\s*=\\s*limit|views__gt\\s*=\\s*limit\\s*-\\s*1)\\s*\\)$/m)",
      "label": "Метод popular принимает limit"
     },
     {
      "check": "has(/^class\\s+ArticleQuerySet[\\s\\S]*^class\\s+Article\\(\\s*(models\\.)?Model\\s*\\)\\s*:[\\s\\S]*^objects\\s*=\\s*(ArticleQuerySet\\.as_manager\\(\\)|models\\.Manager\\.from_queryset\\(\\s*ArticleQuerySet\\s*\\)\\(\\))$/m)",
      "label": "Модель использует новый менеджер"
     }
    ]
   },
   {
    "q": "Посчитайте для каждой книги число меток и число отзывов одним запросом, как Count(\"tags\", distinct=True) и Count(\"reviews\", distinct=True).\n\nТаблицы:\nbooks_book — книги: id (целое число), title (текст).\nbooks_book_tags — пары: id (целое число), book_id (номер книги), tag_id (номер метки).\nbooks_review — отзывы: id (целое число), book_id (номер книги), rating (целое число).\n\nВыходные данные:\nСтолбцы: название, число меток, число отзывов. В ответе все книги, даже без меток и отзывов. Порядок — по возрастанию id книги.",
    "lang": "sql",
    "starter": "SELECT b.title, COUNT(t.id), COUNT(r.id)\nFROM books_book b\nLEFT JOIN books_book_tags t ON t.book_id = b.id\nLEFT JOIN books_review r ON r.book_id = b.id\nGROUP BY b.id, b.title\nORDER BY b.id;",
    "solution": "SELECT b.title, COUNT(DISTINCT t.id), COUNT(DISTINCT r.id)\nFROM books_book b\nLEFT JOIN books_book_tags t ON t.book_id = b.id\nLEFT JOIN books_review r ON r.book_id = b.id\nGROUP BY b.id, b.title\nORDER BY b.id;",
    "method": "Два JOIN дают все сочетания метки и отзыва: две метки и три отзыва — шесть строк. Простой COUNT посчитает строки, а COUNT(DISTINCT ...) — разные номера. Для суммы и среднего distinct не поможет, там нужны отдельные подзапросы.",
    "tests": [
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text);\nCREATE TABLE books_book_tags (id integer PRIMARY KEY, book_id integer, tag_id integer);\nCREATE TABLE books_review (id integer PRIMARY KEY, book_id integer, rating integer);\nINSERT INTO books_book VALUES (1,'Вий'),(2,'Нос');\nINSERT INTO books_book_tags VALUES (1,1,1),(2,1,2);\nINSERT INTO books_review VALUES (1,1,5),(2,1,4),(3,1,5);",
      "expected": "Вий|2|3\nНос|0|0"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text);\nCREATE TABLE books_book_tags (id integer PRIMARY KEY, book_id integer, tag_id integer);\nCREATE TABLE books_review (id integer PRIMARY KEY, book_id integer, rating integer);\nINSERT INTO books_book VALUES (1,'Идиот'),(2,'Бесы'),(3,'Игрок');\nINSERT INTO books_book_tags VALUES (1,2,1),(2,3,1),(3,3,2),(4,3,3);\nINSERT INTO books_review VALUES (1,1,5),(2,3,1),(3,3,2);",
      "expected": "Идиот|0|1\nБесы|1|0\nИгрок|3|2"
     },
     {
      "setup": "CREATE TABLE books_book (id integer PRIMARY KEY, title text);\nCREATE TABLE books_book_tags (id integer PRIMARY KEY, book_id integer, tag_id integer);\nCREATE TABLE books_review (id integer PRIMARY KEY, book_id integer, rating integer);\nINSERT INTO books_book VALUES (9,'Левша');\nINSERT INTO books_book_tags VALUES (1,9,1),(2,9,2);\nINSERT INTO books_review VALUES (1,9,3),(2,9,3);",
      "expected": "Левша|2|2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "У автора много книг, у книги один автор. Где и какое поле описать?",
    "o": [
     "ForeignKey на книгу в модели автора",
     "ForeignKey на автора в модели книги",
     "ManyToManyField в модели автора",
     "OneToOneField в модели книги"
    ],
    "a": 1,
    "e": "Внешний ключ лежит на стороне «многих»."
   },
   {
    "q": "Что делает on_delete=models.PROTECT?",
    "o": [
     "Удаляет все записи, которые на неё ссылаются",
     "Делает ссылку в других записях пустой",
     "Не даёт удалить запись, пока на неё ссылаются",
     "Закрывает таблицу паролем от изменений"
    ],
    "a": 2,
    "e": "При попытке удаления возникнет ProtectedError."
   },
   {
    "q": "Для чего нужен related_name=\"books\"?",
    "o": [
     "Чтобы переименовать таблицу в базе данных",
     "Чтобы показать название модели в админке",
     "Чтобы ускорить поиск авторов по имени",
     "Чтобы получать книги автора через author.books"
    ],
    "a": 3,
    "e": "Без него обратная связь называлась бы author.book_set."
   },
   {
    "q": "Страница выводит 50 книг и имя автора каждой без предзагрузки. Сколько запросов?",
    "o": [
     "1",
     "51",
     "2",
     "100"
    ],
    "a": 1,
    "e": "Один запрос за книгами и по одному за каждым автором — это проблема N+1."
   },
   {
    "q": "Что выбрать, чтобы заранее загрузить метки книг (ManyToMany)?",
    "o": [
     "select_related(\"tags\")",
     "annotate(\"tags\")",
     "prefetch_related(\"tags\")",
     "order_by(\"tags\")"
    ],
    "a": 2,
    "e": "Меток много, поэтому их загружают отдельным вторым запросом."
   },
   {
    "q": "Чем aggregate отличается от annotate?",
    "o": [
     "aggregate работает в Python, annotate — в базе данных",
     "aggregate только складывает, annotate только считает",
     "aggregate даёт один итог, annotate — значение каждому объекту",
     "aggregate меняет таблицу, annotate её только читает"
    ],
    "a": 2,
    "e": "aggregate возвращает словарь, annotate — QuerySet с новым полем."
   },
   {
    "q": "Как записать «цена меньше 100 или остаток 0»?",
    "o": [
     "filter(price__lt=100, stock=0)",
     "filter(Q(price__lt=100) | Q(stock=0))",
     "filter(Q(price__lt=100) or Q(stock=0))",
     "filter(price__lt=100).filter(stock=0)"
    ],
    "a": 1,
    "e": "Запятая и цепочка означают «и», а слово or оставит только первое условие."
   },
   {
    "q": "Зачем писать update(stock=F(\"stock\") - 1), а не book.stock -= 1 и save()?",
    "o": [
     "Такая запись работает только для целых чисел от нуля",
     "Метод save() не умеет записывать уменьшенные числа",
     "Вычитает сама база, и одновременные продажи не теряются",
     "Так изменение остаётся только в памяти до перезапуска"
    ],
    "a": 2,
    "e": "При чтении и записи из Python два покупателя могут записать одно и то же число."
   },
   {
    "q": "Почему Author.objects.filter(books__price__lt=200) может вернуть автора дважды?",
    "o": [
     "В таблице авторов есть две одинаковые записи",
     "Запрос по ошибке выполнился два раза подряд",
     "У автора обязательно должно быть две книги",
     "JOIN даёт по строке на каждую подходящую книгу"
    ],
    "a": 3,
    "e": "Повторы убирает distinct()."
   },
   {
    "q": "Почему менеджер, который скрывает часть записей, не стоит называть objects?",
    "o": [
     "Django запрещает менять менеджер с таким именем",
     "Скрытые записи пропадут и из админки, и из обычных запросов",
     "Для этого пришлось бы заново создать все таблицы",
     "Такой менеджер работает только в консоли Django"
    ],
    "a": 1,
    "e": "Оставьте objects полным, а отборный менеджер добавьте вторым."
   }
  ]
 },
 {
  "id": "dj-2-2",
  "body": "## Зачем нужен класс формы\nПосетитель заполняет форму, сервер получает строки из `request.POST`. Вы делали это во Flask и знаете, сколько здесь работы: вывести поля, превратить строки в числа, проверить каждое значение, показать ошибки и не потерять уже введённый текст.\n\nКласс формы в Django берёт всё это на себя:\n- рисует поля HTML;\n- **проверяет** данные и превращает их в нужные типы;\n- хранит ошибки рядом с полями;\n- показывает форму снова с введёнными значениями.\n\nПроверка в браузере (`required`, `max`) — только удобство. Её легко обойти, отправив запрос без страницы. Настоящая проверка всегда на сервере.\n\n## Первая форма\nФормы пишут в файле `forms.py` приложения. Поля похожи на поля моделей, но берутся из `django.forms`:\n```python\nfrom django import forms\n\n\nclass ReviewForm(forms.Form):\n    name = forms.CharField(label=\"Ваше имя\", max_length=60)\n    rating = forms.IntegerField(label=\"Оценка\", min_value=1, max_value=5)\n    text = forms.CharField(label=\"Отзыв\", widget=forms.Textarea, required=False)\n```\nВсе поля **обязательны**, пока не указано `required=False`. Самые нужные:\n- `CharField`, `EmailField`, `URLField` — текст с проверкой вида;\n- `IntegerField`, `DecimalField`, `DateField` — числа и дата;\n- `BooleanField` — галочка. Без `required=False` её **обязательно** отметить: так делают «Согласен с правилами»;\n- `ChoiceField(choices=[...])` — один вариант из списка;\n- `ModelChoiceField(queryset=...)` — выбор записи из базы;\n- `FileField`, `ImageField` — файл и картинка.\n\n**Виджет** отвечает за внешний вид: `forms.Textarea`, `forms.PasswordInput`, `forms.DateInput(attrs={\"type\": \"date\"})`. В `attrs` передают любые атрибуты HTML, например класс CSS. Поле проверяет, виджет рисует.\n\n## Проверка данных\nФорма с данными называется **связанной**. Передаём словарь и спрашиваем `is_valid()`:\n```python\n>>> form = ReviewForm({\"name\": \"  Анна \", \"rating\": \"5\"})\n>>> form.is_valid()\nTrue\n>>> form.cleaned_data\n{'name': 'Анна', 'rating': 5, 'text': ''}\n```\nВ `cleaned_data` лежат **чистые** данные: пробелы по краям убраны, оценка стала числом. Берите значения только отсюда, а не из `request.POST`. Если есть ошибки:\n```python\n>>> form = ReviewForm({\"name\": \"\", \"rating\": \"7\"})\n>>> form.is_valid()\nFalse\n>>> form.errors[\"rating\"]\n['Убедитесь, что это значение меньше либо равно 5.']\n>>> print(form.errors.as_text())\n* name\n  * Обязательное поле.\n* rating\n  * Убедитесь, что это значение меньше либо равно 5.\n```\nФорма проверяет **все** поля, чтобы человек исправил ошибки за один раз. Поля с ошибкой в `cleaned_data` не попадают.\n\n## Форма в представлении\nОдно представление обслуживает и показ, и отправку:\n```python\nfrom django.shortcuts import get_object_or_404, redirect, render\n\nfrom .forms import ReviewForm\nfrom .models import Book, Review\n\n\ndef add_review(request, book_id):\n    book = get_object_or_404(Book, pk=book_id)\n    if request.method == \"POST\":\n        form = ReviewForm(request.POST)\n        if form.is_valid():\n            Review.objects.create(\n                book=book,\n                name=form.cleaned_data[\"name\"],\n                rating=form.cleaned_data[\"rating\"],\n            )\n            return redirect(\"books:detail\", book_id=book.pk)\n    else:\n        form = ReviewForm()\n    return render(request, \"books/review_form.html\", {\"form\": form, \"book\": book})\n```\nПроследите три пути:\n- **GET** — пустая форма;\n- **POST с ошибками** — та же форма, но с данными и сообщениями, потому что `render` стоит вне `if`;\n- **верный POST** — сохранение и `redirect`. Без перенаправления кнопка «Обновить» отправила бы отзыв ещё раз.\n\n## Форма в шаблоне\n```html\n<form method=\"post\">\n  {% csrf_token %}\n  {{ form }}\n  <button>Отправить</button>\n</form>\n```\n`{{ form }}` выводит подписи, поля и ошибки, но тег `<form>` и кнопку пишете вы. Вид можно поменять: `{{ form.as_p }}` обернёт каждое поле в абзац. Полную власть над разметкой даёт вывод по частям:\n```html\n{{ form.non_field_errors }}\n{% for field in form %}\n  <div class=\"field\">\n    {{ field.label_tag }} {{ field }}\n    {{ field.errors }}\n  </div>\n{% endfor %}\n```\nДля одного поля `name` Django создаст такой HTML:\n```html\n<input type=\"text\" name=\"name\" maxlength=\"60\" required id=\"id_name\">\n```\n\n## CSRF: защита от чужих форм\nВы вошли на сайт банка и открыли другую вкладку со страницей злоумышленника. На ней спрятана форма, которая отправляет запрос в банк. Браузер сам приложит ваши куки, и банк решит, что перевод делаете вы. Это атака **CSRF** — подделка межсайтового запроса.\n\nЗащита основана на секрете. Django кладёт случайный **токен** в куку `csrftoken`, а тег `{% csrf_token %}` — в скрытое поле формы:\n```html\n<input type=\"hidden\" name=\"csrfmiddlewaretoken\" value=\"fK3...\">\n```\nПри отправке `CsrfViewMiddleware` сверяет их. Чужой сайт не может прочитать вашу куку, поэтому токена не знает. Дополнительно Django сверяет заголовок `Origin`: с какого сайта пришёл запрос.\n\nПравила:\n- в каждой форме с `method=\"post\"` пишите `{% csrf_token %}`. Без него будет ответ **403** «CSRF token missing»;\n- в формах с `method=\"get\"` токен не нужен: он попал бы в адрес. Но и менять данные по GET **нельзя**, защита на него не действует;\n- в формы, которые отправляются на чужой сайт, токен не вставляют;\n- декоратор `@csrf_exempt` отключает защиту. Он уместен, когда запрос шлёт другая программа с собственной подписью, но не для «починки» ошибки 403;\n- запрос из JavaScript передаёт токен в заголовке `X-CSRFToken`.\n\n## ModelForm: форма по модели\nПоля книги уже описаны в модели. Повторять их незачем, `ModelForm` возьмёт всё оттуда:\n```python\nclass BookForm(forms.ModelForm):\n    class Meta:\n        model = Book\n        fields = [\"title\", \"author\", \"price\", \"stock\"]\n        labels = {\"stock\": \"Сколько на складе\"}\n        widgets = {\"title\": forms.TextInput(attrs={\"autofocus\": True})}\n```\n`ForeignKey` станет списком авторов, `max_length` и `choices` будут проверены. Главное отличие — метод `save()`, который создаёт запись:\n```python\n>>> author = Author.objects.create(name=\"Н. Гоголь\")\n>>> form = BookForm({\"title\": \"Вий\", \"author\": author.pk, \"price\": \"150\", \"stock\": \"3\"})\n>>> form.is_valid()\nTrue\n>>> book = form.save()\n>>> book.pk, book.price\n(1, 150)\n```\nДля **изменения** передайте запись в `instance`. Форма покажет её значения, а `save()` обновит ту же строку:\n```python\n>>> form = BookForm({\"title\": \"Вий\", \"author\": author.pk, \"price\": \"170\", \"stock\": \"3\"}, instance=book)\n>>> form.is_valid(), form.changed_data\n(True, ['price'])\n>>> form.save().pk, Book.objects.count()\n(1, 1)\n```\nЗабыли `instance` — вместо изменения появится вторая книга.\n\n### Всегда перечисляйте поля\nВместо списка можно написать `fields = \"__all__\"`, но это опасно. Добавите в модель служебное поле, например `is_approved`, и оно само появится в форме для посетителей. Список в `fields` — это ещё и защита: лишние данные из запроса форма не примет.\n\n### save(commit=False)\nИногда часть данных форма не знает: книгу для отзыва берут из адреса. Тогда просим объект **без записи** в базу, дополняем его и сохраняем:\n```python\nreview = form.save(commit=False)\nreview.book = book\nreview.save()\nform.save_m2m()     # нужно, если в форме есть поля ManyToMany\n```\n\n## Своя проверка: clean\nDjango проверяет типы и длину, а правила магазина знаете только вы.\n\n### Одно поле: clean_имя\nМетод `clean_title` проверит поле `title`. Он берёт значение из `cleaned_data` и **обязательно возвращает** его:\n```python\nclass OrderForm(forms.Form):\n    WAYS = [(\"pickup\", \"Самовывоз\"), (\"courier\", \"Курьер\")]\n\n    phone = forms.CharField(label=\"Телефон\")\n    delivery = forms.ChoiceField(label=\"Доставка\", choices=WAYS)\n    address = forms.CharField(label=\"Адрес\", required=False)\n\n    def clean_phone(self):\n        digits = \"\".join(ch for ch in self.cleaned_data[\"phone\"] if ch.isdigit())\n        if len(digits) != 11:\n            raise forms.ValidationError(\"В номере должно быть 11 цифр.\")\n        return digits\n\n    def clean(self):\n        data = super().clean()\n        if data.get(\"delivery\") == \"courier\" and not data.get(\"address\"):\n            self.add_error(\"address\", \"Для курьера нужен адрес.\")\n        return data\n```\n```python\n>>> form = OrderForm({\"phone\": \"8 (900) 123-45-67\", \"delivery\": \"courier\"})\n>>> form.is_valid()\nFalse\n>>> form.errors[\"address\"]\n['Для курьера нужен адрес.']\n>>> form.cleaned_data[\"phone\"]\n'89001234567'\n```\nЕсли забыть `return`, значение превратится в `None`.\n\n### Несколько полей: clean\nМетод `clean()` вызывается после проверки всех полей и видит их вместе. Берите значения через `get`: поля с ошибкой в словаре нет, и квадратные скобки вызвали бы `KeyError`. Есть два способа сообщить об ошибке:\n- `self.add_error(\"address\", \"...\")` — у конкретного поля;\n- `raise forms.ValidationError(\"...\")` — у всей формы, её выведет `{{ form.non_field_errors }}`.\n\n### Порядок проверки\n- сначала поле само проверяет значение: обязательность, тип, границы;\n- затем вызывается `clean_имя`, если ошибок у поля нет;\n- после всех полей — общий `clean()`;\n- у `ModelForm` последними идут проверки модели: `choices`, `unique` и ограничения.\n\nПравило, которое нужно в нескольких формах, пишут отдельной функцией-валидатором и передают полю: `validators=[check_isbn]`.\n\n## Загрузка файлов\nФайл хранят в папке, а в базе — только **путь** к нему. Понадобятся четыре шага.\n\n**Модель.** `cover = models.FileField(upload_to=\"covers/\", blank=True)`. Для картинок есть `ImageField`: он проверяет, что файл действительно картинка, но требует установить пакет Pillow.\n\n**Настройки.** Загруженные файлы называют *media* и хранят отдельно от статики:\n```python\nMEDIA_URL = \"media/\"\nMEDIA_ROOT = BASE_DIR / \"media\"\n```\n**Шаблон.** Без атрибута `enctype` браузер отправит только имя файла:\n```html\n<form method=\"post\" enctype=\"multipart/form-data\">\n  {% csrf_token %}\n  {{ form }}\n  <button>Загрузить</button>\n</form>\n```\n**Представление.** Файлы приходят отдельно, в `request.FILES`. Это второй параметр формы:\n```python\nform = BookForm(request.POST, request.FILES, instance=book)\n```\nОстальное сделает `form.save()`. Если имя занято, Django допишет к нему случайные знаки. В шаблоне адрес файла — `{{ book.cover.url }}`. Чтобы сервер разработки показывал файлы, добавьте в конец `config/urls.py`:\n```python\nfrom django.conf import settings\nfrom django.conf.urls.static import static\n\nurlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)\n```\nЭта строка работает только при `DEBUG = True`, на сервере файлы отдаёт Nginx.\n\n### Проверяйте чужие файлы\nФайл от посетителя — чужие данные. Ограничьте размер и расширение:\n```python\nfrom django.core.validators import FileExtensionValidator\n\n\nclass CoverForm(forms.Form):\n    cover = forms.FileField(validators=[FileExtensionValidator([\"jpg\", \"png\"])])\n\n    def clean_cover(self):\n        cover = self.cleaned_data[\"cover\"]\n        if cover.size > 2 * 1024 * 1024:\n            raise forms.ValidationError(\"Файл больше 2 МБ.\")\n        return cover\n```\nУ файла есть `name`, `size` в байтах и `content_type`. Последнему не верьте: его присылает браузер, и подделать его легко. Никогда не разрешайте файлы `.html` и `.svg` без нужды: в них может быть чужой JavaScript.\n\n## Типичные ошибки\n- **Данные из `request.POST`** после `is_valid()` вместо `cleaned_data`.\n- **`form.cleaned_data` до `is_valid()`** — `AttributeError`: словаря ещё нет.\n- **Нет `{% csrf_token %}`** — ответ 403.\n- **Файл не приходит** — забыт `enctype` или `request.FILES`.\n- **Нет ответа при ошибке**: `render` спрятан внутри `else`, и представление вернуло `None`.\n- **`clean_title` без `return`** — значение пропало.\n\n> Если форма «ничего не делает», напечатайте form.errors: ошибка есть, но шаблон её не выводит.\n\n## Итоги\n- Форма рисует поля, проверяет данные и хранит ошибки.\n- После `is_valid()` берите значения из `cleaned_data`, после сохранения делайте `redirect`.\n- `ModelForm` строится по модели, `save()` создаёт или обновляет запись через `instance`.\n- `clean_имя` проверяет одно поле, `clean` — несколько вместе.\n- `{% csrf_token %}` обязателен в каждой форме с POST.\n- Файлам нужны `enctype`, `request.FILES` и проверка размера и типа.",
  "tasks": [
   {
    "q": "Опишите форму обратной связи.\n\nЧто нужно написать:\nКласс «ContactForm» — обычная форма Django (не ModelForm). Поле «email» — адрес почты. Поле «age» — целое число от 14 до 120. Поле «message» — текст до 1000 символов с виджетом Textarea. Поле «copy» — необязательная галочка. Импорт forms уже есть.",
    "lang": "text",
    "starter": "class ContactForm(forms.Form):\n    email = forms.CharField()\n    age = forms.CharField()",
    "solution": "class ContactForm(forms.Form):\n    email = forms.EmailField()\n    age = forms.IntegerField(min_value=14, max_value=120)\n    message = forms.CharField(max_length=1000, widget=forms.Textarea)\n    copy = forms.BooleanField(required=False)",
    "method": "Тип поля сразу даёт проверку: EmailField проверит вид адреса, IntegerField — число и границы. Отдельного поля для длинного текста в формах нет, меняют только виджет. Галочке нужен required=False, иначе форма потребует её отметить.",
    "tests": [
     {
      "check": "has(/^class\\s+ContactForm\\(\\s*forms\\.Form\\s*\\)\\s*:$/m) && has(/^email\\s*=\\s*forms\\.EmailField\\(.*\\)$/m) && has(/^age\\s*=\\s*forms\\.IntegerField\\((?=.*min_value\\s*=\\s*14\\b)(?=.*max_value\\s*=\\s*120\\b).*\\)$/m)",
      "label": "Почта и возраст проверяются типом поля"
     },
     {
      "check": "has(/^message\\s*=\\s*forms\\.CharField\\((?=[\\s\\S]*?max_length\\s*=\\s*1000\\b)(?=[\\s\\S]*?widget\\s*=\\s*forms\\.Textarea\\b)/m)",
      "label": "Сообщение — до 1000 символов в Textarea"
     },
     {
      "check": "has(/^copy\\s*=\\s*forms\\.BooleanField\\(.*required\\s*=\\s*False.*\\)$/m)",
      "label": "Галочку можно не отмечать"
     }
    ]
   },
   {
    "q": "Напишите HTML, который Django создал бы для формы с полями name = CharField(label=\"Имя\", max_length=40) и rating = IntegerField(label=\"Оценка\", min_value=1, max_value=5).\n\nЧто должно быть на странице:\nФорма, которая отправляется методом post. Текстовое поле с именем name и числовое поле с именем rating. Оба обязательны. У name наибольшая длина 40, у rating границы 1 и 5. У каждого поля есть подпись label, связанная с ним по id: id_name и id_rating. Скрытое поле csrfmiddlewaretoken с любым непустым значением. Кнопка отправки.",
    "lang": "html",
    "starter": "<form>\n  Имя <input>\n  Оценка <input>\n</form>",
    "solution": "<form method=\"post\">\n  <input type=\"hidden\" name=\"csrfmiddlewaretoken\" value=\"fK3xQ9\">\n  <div>\n    <label for=\"id_name\">Имя:</label>\n    <input type=\"text\" name=\"name\" maxlength=\"40\" required id=\"id_name\">\n  </div>\n  <div>\n    <label for=\"id_rating\">Оценка:</label>\n    <input type=\"number\" name=\"rating\" min=\"1\" max=\"5\" required id=\"id_rating\">\n  </div>\n  <button>Отправить</button>\n</form>",
    "method": "Имена полей становятся атрибутами name, а id получает приставку id_. Границы и длина попадают в HTML, но сервер всё равно проверит их заново. Кнопку внутри формы Django сам не добавляет.",
    "tests": [
     {
      "check": "(() => { const f = doc.querySelector('form'); if (!f || (f.getAttribute('method') || '').toLowerCase() !== 'post') return false; const t = f.querySelector('input[type=\"hidden\"][name=\"csrfmiddlewaretoken\"]'); return !!t && !!t.getAttribute('value') && !!f.querySelector('button:not([type=\"button\"]), input[type=\"submit\"]'); })()",
      "label": "Форма отправляется методом post, есть токен и кнопка"
     },
     {
      "check": "(() => { const a = doc.querySelector('form input[name=\"name\"]'), b = doc.querySelector('form input[name=\"rating\"]'); return !!a && !!b && ['text', null].includes(a.getAttribute('type')) && a.hasAttribute('required') && a.getAttribute('maxlength') === '40' && b.getAttribute('type') === 'number' && b.hasAttribute('required') && b.getAttribute('min') === '1' && b.getAttribute('max') === '5'; })()",
      "label": "Поля name и rating обязательны и ограничены"
     },
     {
      "check": "['name', 'rating'].every(n => { const i = doc.querySelector('form input[name=\"' + n + '\"]'); const l = doc.querySelector('label[for=\"id_' + n + '\"]'); return !!i && i.getAttribute('id') === 'id_' + n && !!l && l.textContent.trim() !== ''; })",
      "label": "Подписи связаны с полями по id"
     }
    ]
   },
   {
    "q": "Превратите строки запроса в чистые данные, как это делают поля формы.\n\nВходные данные:\nВ первой строке — целое число полей n (от 1 до 20). В каждой из следующих n строк — тип поля, имя и присланное значение через точку с запятой. Типы: char, int, bool, date. Значение может быть пустым и может иметь пробелы по краям.\n\nВыходные данные:\nДля каждого поля — строка «имя = значение», где значение напечатано функцией repr. Для char — строка без пробелов по краям. Для int — целое число. Для bool — True, если прислано on, иначе False. Для date — дата в виде год-месяц-день; на входе она записана как день.месяц.год, например '2027-03-08'. Если число или дату прочитать нельзя, выведите «имя: ошибка».",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import datetime\n\ndef clean(kind, value):\n    value = value.strip()\n    if kind == \"int\":\n        return int(value)\n    if kind == \"bool\":\n        return value == \"on\"\n    if kind == \"date\":\n        return str(datetime.strptime(value, \"%d.%m.%Y\").date())\n    return value\n\nfor _ in range(int(input())):\n    kind, name, value = input().split(\";\")\n    try:\n        print(name, \"=\", repr(clean(kind, value)))\n    except ValueError:\n        print(f\"{name}: ошибка\")",
    "method": "Браузер всегда присылает строки, а программе нужны числа, даты и логические значения. И int, и strptime сообщают о плохих данных одним исключением ValueError, поэтому хватает одного try. Неотмеченную галочку браузер не присылает совсем, отсюда False.",
    "tests": [
     {
      "input": "4\nchar;name;  Анна \nint;rating;5\nbool;agree;on\ndate;born;08.03.2027",
      "expected": "name = 'Анна'\nrating = 5\nagree = True\nborn = '2027-03-08'"
     },
     {
      "input": "3\nint;rating;пять\ndate;born;31.02.2027\nbool;agree;",
      "expected": "rating: ошибка\nborn: ошибка\nagree = False"
     },
     {
      "input": "2\nchar;text;\nint;age; 42",
      "expected": "text = ''\nage = 42"
     }
    ]
   },
   {
    "q": "Напишите форму по модели «Review» и сохраните её в представлении. У модели есть поля book (ForeignKey), name, rating и is_approved (служебное).\n\nЧто нужно написать:\nКласс «ReviewForm» — ModelForm для модели Review. Посетитель заполняет только name и rating: перечислите их списком. Ниже — три строки, которые выполняются после проверки: получить из form объект review без записи в базу; записать в его поле book переменную book; сохранить объект.",
    "lang": "text",
    "starter": "class ReviewForm(forms.ModelForm):\n    class Meta:\n        model = Review\n        fields = \"__all__\"\n\nreview = form.save()",
    "solution": "class ReviewForm(forms.ModelForm):\n    class Meta:\n        model = Review\n        fields = [\"name\", \"rating\"]\n\nreview = form.save(commit=False)\nreview.book = book\nreview.save()",
    "method": "Поля book и is_approved посетитель менять не должен, поэтому их нет в fields: даже если он допишет их в запрос, форма их пропустит. Обычный save() упал бы, ведь у отзыва ещё нет книги. Поэтому сначала берём объект с commit=False.",
    "tests": [
     {
      "check": "has(/^class\\s+ReviewForm\\(\\s*(forms\\.)?ModelForm\\s*\\)\\s*:\\nclass\\s+Meta(\\(\\s*\\))?\\s*:/m) && has(/^model\\s*=\\s*Review$/m)",
      "label": "Форма построена по модели Review"
     },
     {
      "check": "has(/^fields\\s*=\\s*[\\[(]\\s*([\"'])(name|rating)\\1\\s*,\\s*([\"'])(?!\\2)(name|rating)\\3\\s*,?\\s*[\\])]$/m) && !has(\"__all__\")",
      "label": "В форме только name и rating"
     },
     {
      "check": "has(/^review\\s*=\\s*form\\.save\\(\\s*commit\\s*=\\s*False\\s*\\)\\nreview\\.(book\\s*=\\s*book|book_id\\s*=\\s*book\\.(pk|id))\\nreview\\.save\\(\\s*\\)$/m)",
      "label": "Книга добавлена до записи в базу"
     }
    ]
   },
   {
    "q": "Определите, что сделает ModelForm.save(): создаст запись или обновит только изменённые поля.\n\nВходные данные:\nВ первой строке — номер записи instance или слово «нет». Во второй — целое число полей n (от 1 до 20). В каждой из следующих n строк — имя поля, старое значение и присланное значение через точку с запятой. Если instance нет, старые значения пустые.\n\nВыходные данные:\nЕсли instance нет — строка «INSERT» и затем строки «имя = присланное значение» для всех полей. Если есть — строка «UPDATE id=номер» и такие же строки только для изменённых полей. Если не изменилось ни одно — «UPDATE id=номер» и «без изменений». Пробелы по краям присланного значения отбрасываются до сравнения.",
    "lang": "python",
    "starter": "",
    "solution": "pk = input()\nchanged = []\nfor _ in range(int(input())):\n    name, old, new = input().split(\";\")\n    new = new.strip()\n    if pk == \"нет\" or new != old:\n        changed.append(f\"{name} = {new}\")\nprint(\"INSERT\" if pk == \"нет\" else f\"UPDATE id={pk}\")\nprint(\"\\n\".join(changed) if changed else \"без изменений\")",
    "method": "Разница между созданием и изменением — только в instance. Список изменённых имён в Django хранится в form.changed_data. Пробелы убираем до сравнения, иначе «Вий» и «Вий » считались бы разными значениями.",
    "tests": [
     {
      "input": "7\n3\ntitle;Вий;Вий \nprice;150;170\nstock;3;3",
      "expected": "UPDATE id=7\nprice = 170"
     },
     {
      "input": "нет\n2\ntitle;;Нос\nprice;;120",
      "expected": "INSERT\ntitle = Нос\nprice = 120"
     },
     {
      "input": "4\n1\ntitle;Идиот; Идиот",
      "expected": "UPDATE id=4\nбез изменений"
     }
    ]
   },
   {
    "q": "Напишите представление для изменения книги. Функции get_object_or_404, redirect и render, модель Book и форма BookForm уже импортированы.\n\nЧто нужно написать:\nФункция «edit_book» с параметрами request и book_id. Найдите книгу по первичному ключу, для неизвестного номера — 404. Если метод запроса POST, создайте форму из request.POST с этой книгой в instance; если она верна — сохраните и перенаправьте на маршрут «books:list». Для других методов создайте форму с instance без данных. В конце верните шаблон books/book_form.html с формой form.",
    "lang": "text",
    "starter": "def edit_book(request, book_id):\n    form = BookForm(request.POST)\n    form.save()\n    return render(request, \"books/book_form.html\", {\"form\": form})",
    "solution": "def edit_book(request, book_id):\n    book = get_object_or_404(Book, pk=book_id)\n    if request.method == \"POST\":\n        form = BookForm(request.POST, instance=book)\n        if form.is_valid():\n            form.save()\n            return redirect(\"books:list\")\n    else:\n        form = BookForm(instance=book)\n    return render(request, \"books/book_form.html\", {\"form\": form})",
    "method": "Последняя строка стоит вне условий: она показывает и чистую форму, и форму с ошибками. Без instance метод save() создал бы вторую книгу. Перенаправление после сохранения защищает от повторной отправки при обновлении страницы.",
    "tests": [
     {
      "check": "has(/^(\\w+)\\s*=\\s*get_object_or_404\\(\\s*Book\\s*,\\s*(pk|id)\\s*=\\s*book_id\\s*\\)$/m) && (() => { const b = code.match(/(\\w+)\\s*=\\s*get_object_or_404/)[1]; const n = new RegExp(\"BookForm\\\\(\\\\s*(data\\\\s*=\\\\s*)?request\\\\.POST\\\\s*,\\\\s*instance\\\\s*=\\\\s*\" + b + \"\\\\s*\\\\)\"), g = new RegExp(\"BookForm\\\\(\\\\s*(request\\\\.POST or None\\\\s*,\\\\s*)?instance\\\\s*=\\\\s*\" + b + \"\\\\s*\\\\)\"); return n.test(code) && g.test(code); })()",
      "label": "Книга найдена и передана в обе формы"
     },
     {
      "check": "has(/request\\.method\\s*==\\s*([\"'])POST\\1/) && has(/^if\\s+form\\.is_valid\\(\\s*\\)\\s*:\\n(\\w+\\s*=\\s*)?form\\.save\\(\\s*\\)\\nreturn\\s+redirect\\(\\s*([\"'])books:list\\2\\s*\\)$/m) && (code.match(/form\\.save\\(/g) || []).length === 1",
      "label": "Сохранение — только после проверки, затем redirect"
     },
     {
      "check": "/^(    |\\t)return\\s+render\\(\\s*request\\s*,\\s*([\"'])books\\/book_form\\.html\\2\\s*,[\\s\\S]*[\"']form[\"']\\s*:\\s*form\\b[\\s\\S]*\\)\\s*$/m.test(code)",
      "label": "render стоит вне условий"
     }
    ]
   },
   {
    "q": "Проверьте запросы на подделку, как это делает CsrfViewMiddleware.\n\nВходные данные:\nВ первой строке — адрес сайта, например https://shop.ru. Во второй — целое число запросов n (от 1 до 30). В каждой из следующих n строк четыре слова через пробел: метод, заголовок Origin, токен из куки, токен из формы. Вместо отсутствующего значения стоит минус.\n\nВыходные данные:\nДля каждого запроса — одна строка. Методы GET, HEAD и OPTIONS не проверяются: «200». Для остальных проверки идут по порядку: Origin указан и не равен адресу сайта — «403 чужой сайт»; нет токена в куке — «403 нет куки»; нет токена в форме — «403 нет токена»; токены разные — «403 неверный токен»; иначе «200».",
    "lang": "python",
    "starter": "",
    "solution": "from hmac import compare_digest\n\nsite = input()\n\ndef check(method, origin, cookie, token):\n    if method in (\"GET\", \"HEAD\", \"OPTIONS\"):\n        return \"200\"\n    if origin not in (\"-\", site):\n        return \"403 чужой сайт\"\n    if cookie == \"-\":\n        return \"403 нет куки\"\n    if token == \"-\":\n        return \"403 нет токена\"\n    if not compare_digest(cookie.encode(), token.encode()):\n        return \"403 неверный токен\"\n    return \"200\"\n\nfor _ in range(int(input())):\n    print(check(*input().split()))",
    "method": "Чужой сайт может заставить браузер отправить куку, но прочитать её не может, поэтому не знает, что писать в форме. Функция compare_digest сравнивает строки за одинаковое время, чтобы по скорости ответа нельзя было угадывать токен. Обычное сравнение дало бы тот же ответ. Запросы GET не проверяются, поэтому они не должны ничего менять.",
    "tests": [
     {
      "input": "https://shop.ru\n4\nGET - - -\nPOST https://shop.ru abc abc\nPOST https://evil.ru abc -\nPOST https://shop.ru abc -",
      "expected": "200\n200\n403 чужой сайт\n403 нет токена"
     },
     {
      "input": "https://a.ru\n3\nPOST - - abc\nDELETE - x1 x2\nPUT - x1 x1",
      "expected": "403 нет куки\n403 неверный токен\n200"
     },
     {
      "input": "http://localhost:8000\n2\nPOST http://localhost:8001 t t\nHEAD https://evil.ru - -",
      "expected": "403 чужой сайт\n200"
     }
    ]
   },
   {
    "q": "Исправьте шаблон загрузки обложки: сейчас сервер отвечает 403, а после отключения защиты файл всё равно не приходит.\n\nЧто нужно написать:\nФорму с методом post и атрибутом enctype, который нужен для передачи файлов. Внутри — тег с токеном CSRF, затем форма Django из переменной form и кнопка отправки.",
    "lang": "text",
    "starter": "<form method=\"post\">\n  {{ form }}\n  <button>Загрузить</button>\n</form>",
    "solution": "<form method=\"post\" enctype=\"multipart/form-data\">\n  {% csrf_token %}\n  {{ form }}\n  <button>Загрузить</button>\n</form>",
    "method": "Ответ 403 — признак забытого токена. Без enctype браузер отправляет только имя файла, и request.FILES остаётся пустым. Отключать защиту через csrf_exempt не нужно: причина в шаблоне.",
    "tests": [
     {
      "check": "has(/<form\\b(?=[^>]*\\bmethod\\s*=\\s*[\"']?post\\b)(?=[^>]*\\benctype\\s*=\\s*[\"']?multipart\\/form-data\\b)[^>]*>/i)",
      "label": "Форма умеет передавать файлы методом post"
     },
     {
      "check": "has(/<form\\b[^>]*>[\\s\\S]*\\{%\\s*csrf_token\\s*%\\}[\\s\\S]*<\\/form>/i)",
      "label": "Токен CSRF стоит внутри формы"
     },
     {
      "check": "has(/<form\\b[^>]*>[\\s\\S]*\\{\\{\\s*form(\\.as_(p|div|table|ul))?\\s*\\}\\}[\\s\\S]*(<button\\b(?![^>]*type\\s*=\\s*[\"']?(button|reset))|<input\\b[^>]*type\\s*=\\s*[\"']?submit)[\\s\\S]*<\\/form>/i)",
      "label": "Поля выведены, есть кнопка отправки"
     }
    ]
   },
   {
    "q": "Проверьте загруженные файлы и выберите им имена для хранения.\n\nВходные данные:\nВ первой строке — разрешённые расширения через пробел, маленькими буквами, например jpg png. Во второй — наибольший размер в байтах. В третьей — целое число файлов n (от 1 до 30). В каждой из следующих n строк — имя файла и размер в байтах через точку с запятой.\n\nВыходные данные:\nДля каждого файла — одна строка. Расширение — часть имени после последней точки, регистр не важен. Если точки нет или расширение не разрешено — «имя: тип не разрешён». Если размер больше предела — «имя: слишком большой». Иначе — «covers/имя». Если такое имя уже сохранено, перед последней точкой добавьте _2, при следующем совпадении _3 и так далее. Имена сравниваются с учётом регистра.",
    "lang": "python",
    "starter": "",
    "solution": "allowed = set(input().split())\nlimit = int(input())\nsaved = set()\nfor _ in range(int(input())):\n    name, size = input().split(\";\")\n    stem, dot, ext = name.rpartition(\".\")\n    if not dot or ext.lower() not in allowed:\n        print(f\"{name}: тип не разрешён\")\n        continue\n    if int(size) > limit:\n        print(f\"{name}: слишком большой\")\n        continue\n    final, number = name, 1\n    while final in saved:\n        number += 1\n        final = f\"{stem}_{number}.{ext}\"\n    saved.add(final)\n    print(f\"covers/{final}\")",
    "method": "Список разрешённых расширений надёжнее списка запрещённых: забытый опасный тип не пройдёт. Метод rpartition делит имя по последней точке, поэтому photo.png.html не притворится картинкой. Django вместо номера дописывает случайные знаки, чтобы имя соседнего файла нельзя было угадать.",
    "tests": [
     {
      "input": "jpg png\n2000\n5\nviy.jpg;1500\nviy.jpg;900\nphoto.png.html;10\nbig.png;2001\nviy.jpg;5",
      "expected": "covers/viy.jpg\ncovers/viy_2.jpg\nphoto.png.html: тип не разрешён\nbig.png: слишком большой\ncovers/viy_3.jpg"
     },
     {
      "input": "pdf\n100\n3\nREADME;5\nBook.PDF;100\nbook.pdf;1",
      "expected": "README: тип не разрешён\ncovers/Book.PDF\ncovers/book.pdf"
     },
     {
      "input": "png\n10\n3\na_2.png;1\na.png;1\na.png;2",
      "expected": "covers/a_2.png\ncovers/a.png\ncovers/a_3.png"
     }
    ]
   },
   {
    "q": "Напишите базовый класс «Form», который сам находит методы clean_имя и вызывает их, а затем общий clean. На его основе проверьте форму регистрации.\n\nВходные данные:\nТри строки: имя пользователя, пароль, повтор пароля. Любая строка может быть пустой.\n\nВыходные данные:\nОшибки в виде «поле: текст» в порядке полей username, password, password2, затем общие ошибки формы в виде «__all__: текст». Правила: пустое поле — «обязательное поле», другие проверки этого поля не идут; username короче 3 символов — «слишком короткое»; password короче 8 — «слишком короткий», иначе если он состоит только из цифр — «только цифры». Общая проверка идёт, только если password и password2 прошли проверку: если они разные — «пароли не совпадают». Если ошибок нет — «сохранено: имя», где имя — username маленькими буквами.",
    "lang": "python",
    "starter": "class ValidationError(Exception):\n    pass\n\n\nclass Form:\n    fields = []\n\n    def __init__(self, data):\n        self.data = data\n        self.cleaned_data = {}\n        self.errors = {}\n\n    def clean(self):\n        pass\n\n\nclass RegisterForm(Form):\n    fields = [\"username\", \"password\", \"password2\"]",
    "solution": "class ValidationError(Exception):\n    pass\n\n\nclass Form:\n    fields = []\n\n    def __init__(self, data):\n        self.data = data\n        self.cleaned_data = {}\n        self.errors = {}\n\n    def is_valid(self):\n        for name in self.fields:\n            try:\n                if not self.data[name]:\n                    raise ValidationError(\"обязательное поле\")\n                self.cleaned_data[name] = self.data[name]\n                method = getattr(self, f\"clean_{name}\", None)\n                if method:\n                    self.cleaned_data[name] = method()\n            except ValidationError as error:\n                self.errors[name] = str(error)\n                self.cleaned_data.pop(name, None)\n        try:\n            self.clean()\n        except ValidationError as error:\n            self.errors[\"__all__\"] = str(error)\n        return not self.errors\n\n    def clean(self):\n        pass\n\n\nclass RegisterForm(Form):\n    fields = [\"username\", \"password\", \"password2\"]\n\n    def clean_username(self):\n        value = self.cleaned_data[\"username\"]\n        if len(value) < 3:\n            raise ValidationError(\"слишком короткое\")\n        return value.lower()\n\n    def clean_password(self):\n        value = self.cleaned_data[\"password\"]\n        if len(value) < 8:\n            raise ValidationError(\"слишком короткий\")\n        if value.isdigit():\n            raise ValidationError(\"только цифры\")\n        return value\n\n    def clean(self):\n        first = self.cleaned_data.get(\"password\")\n        second = self.cleaned_data.get(\"password2\")\n        if first and second and first != second:\n            raise ValidationError(\"пароли не совпадают\")\n\n\nform = RegisterForm({name: input() for name in RegisterForm.fields})\nif form.is_valid():\n    print(\"сохранено:\", form.cleaned_data[\"username\"])\nfor name, text in form.errors.items():\n    print(f\"{name}: {text}\")",
    "method": "Функция getattr ищет метод по имени, собранному из строки. Базовый класс ничего не знает о регистрации, а форма — о порядке вызовов. Поле с ошибкой удаляется из cleaned_data, поэтому в общем clean значения берут через get. Точно так же работает настоящий Django.",
    "tests": [
     {
      "input": "Anna\nKniga-2030\nKniga-2030",
      "expected": "сохранено: anna"
     },
     {
      "input": "Al\n12345678\n12345678",
      "expected": "username: слишком короткое\npassword: только цифры"
     },
     {
      "input": "Peter\nKniga-2030\nkniga-2030",
      "expected": "__all__: пароли не совпадают"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему проверки в браузере недостаточно?",
    "o": [
     "Запрос можно отправить в обход страницы",
     "Браузеры не поддерживают атрибут required",
     "Она работает только для числовых полей",
     "Браузер проверяет данные после сервера"
    ],
    "a": 0,
    "e": "Атрибуты HTML — удобство, а безопасность обеспечивает проверка на сервере."
   },
   {
    "q": "Откуда брать данные после form.is_valid()?",
    "o": [
     "Из form.cleaned_data",
     "Из request.POST",
     "Из request.GET",
     "Из form.errors"
    ],
    "a": 0,
    "e": "В cleaned_data лежат проверенные значения нужных типов."
   },
   {
    "q": "Зачем после успешного сохранения делать redirect?",
    "o": [
     "Чтобы данные успели записаться в базу данных",
     "Чтобы проверить данные формы второй раз подряд",
     "Чтобы браузер удалил куку с токеном CSRF",
     "Чтобы обновление страницы не отправило форму ещё раз"
    ],
    "a": 3,
    "e": "После перенаправления браузер обновляет уже обычную страницу GET."
   },
   {
    "q": "Какую атаку останавливает тег csrf_token?",
    "o": [
     "Вставку SQL-кода в поле поиска на сайте",
     "Подбор пароля по словарю частых слов",
     "Отправку формы от вашего имени с чужого сайта",
     "Запуск чужого JavaScript в тексте отзыва"
    ],
    "a": 2,
    "e": "Чужой сайт не знает токена, поэтому Django отклонит запрос."
   },
   {
    "q": "Что увидит посетитель, если забыть csrf_token в форме с POST?",
    "o": [
     "Ответ 404",
     "Ответ 403",
     "Ответ 500",
     "Пустую форму"
    ],
    "a": 1,
    "e": "CsrfViewMiddleware отклоняет запрос до вызова представления."
   },
   {
    "q": "Чем опасна настройка fields = \"__all__\"?",
    "o": [
     "Новые служебные поля модели сами попадут в форму",
     "Форма перестанет проверять длину текста",
     "Форма начнёт сохранять записи дважды",
     "Поля выведутся в случайном порядке"
    ],
    "a": 0,
    "e": "Список имён явно говорит, что посетителю разрешено менять."
   },
   {
    "q": "Что произойдёт при form.save(), если забыть instance при изменении книги?",
    "o": [
     "Появится новая книга, а старая не изменится",
     "Изменятся все книги, которые есть в таблице",
     "Django сам найдёт книгу по её названию",
     "Книга удалится и создастся с тем же номером"
    ],
    "a": 0,
    "e": "instance говорит форме, какую запись обновлять."
   },
   {
    "q": "Для чего нужен form.save(commit=False)?",
    "o": [
     "Чтобы дополнить объект до записи в базу",
     "Чтобы сохранить форму без проверки данных",
     "Чтобы отменить последнее сохранение",
     "Чтобы сохранить только изменённые поля"
    ],
    "a": 0,
    "e": "Метод возвращает объект, но save() у него вызываете вы сами."
   },
   {
    "q": "Где проверить, что дата окончания позже даты начала?",
    "o": [
     "В методе clean_start() формы",
     "В параметре max_length поля",
     "В шаблоне с помощью тега if",
     "В методе clean() формы"
    ],
    "a": 3,
    "e": "clean() вызывается после всех полей и видит их значения вместе."
   },
   {
    "q": "Файл не приходит на сервер, request.FILES пуст. Какая причина вероятнее?",
    "o": [
     "У формы нет enctype=\"multipart/form-data\"",
     "У формы нет метода clean() для файла",
     "В базе данных закончилось свободное место",
     "В настройке MEDIA_URL указан неверный адрес"
    ],
    "a": 0,
    "e": "Без этого атрибута браузер отправляет только имя файла."
   }
  ]
 }
]);
