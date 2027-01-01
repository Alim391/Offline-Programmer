addLessons("django", [
 {
  "id": "dj-3-2",
  "body": "## С чего начинать ускорение\nСайт открывается три секунды. Что делать: добавить кеш, купить сервер побольше, переписать всё на асинхронный код? Сначала — **измерить**. Почти всегда медленный сайт на Django — это лишние или тяжёлые запросы к базе. Поэтому порядок работы такой:\n- посчитать запросы и найти медленные;\n- убрать лишние запросы;\n- добавить индексы;\n- закешировать то, что читают часто, а меняют редко;\n- вынести долгую работу в фоновые задачи.\n\nЕсли начать с кеша, медленный запрос никуда не денется: он просто спрячется и вернётся, когда кеш опустеет.\n\nВ примерах — приложение `library` с моделями `Author` и `Book` (у книги есть `title`, `author`, `price`, `in_stock`). В базе 10 авторов и 20 000 книг.\n\n## Оптимизация запросов\n### Посчитать\nDjango умеет записывать все запросы, сделанные внутри блока `with`. Создайте файл `count_queries.py` рядом с `manage.py`:\n```python\nimport os\nimport django\nfrom django.db import connection\nfrom django.test.utils import CaptureQueriesContext\n\nos.environ.setdefault(\"DJANGO_SETTINGS_MODULE\", \"config.settings\")\n\n\ndef count(action):\n    with CaptureQueriesContext(connection) as queries:\n        action()\n    return len(queries)\n\n\ndef main():\n    django.setup()                       # включает Django вне manage.py\n    from library.models import Book\n\n    plain = Book.objects.all()[:50]\n    joined = Book.objects.select_related(\"author\")[:50]\n    print(count(lambda: [b.author.name for b in plain]))    # 51\n    print(count(lambda: [b.author.name for b in joined]))   # 1\n```\nВызовите `main()` в конце файла и запустите его. Первый вариант делает один запрос за книгами и ещё по одному за автором каждой книги. Это знакомая вам проблема **N+1**. На странице с 50 книгами она незаметна глазу в коде, зато видна в счётчике.\n\nДля работы в браузере есть пакет `django-debug-toolbar`: сбоку страницы он показывает число запросов, их время и текст. Ставьте его только для разработки.\n\n### Убрать лишнее\nГлавные приёмы:\n- `select_related(\"author\")` — связь «к одному», соединяет таблицы одним запросом;\n- `prefetch_related(\"books\")` — связь «ко многим», второй запрос сразу за всеми записями;\n- `exists()` вместо `if Book.objects.filter(...)`: база остановится на первой найденной записи;\n- `count()` вместо `len(...)`, если сами записи не нужны;\n- `aggregate(Sum(\"price\"))` вместо суммы в цикле. На 20 000 книг — 1 мс против 71 мс;\n- `bulk_create([...])` вместо `create` в цикле: один запрос вместо сотни;\n- `filter(...).update(...)` вместо `save()` в цикле.\n\nИногда из широкой таблицы нужны две колонки. Тогда помогают `only` и `values_list`:\n```python\nfrom library.models import Book\n\n\ndef titles():\n    light = Book.objects.only(\"title\")[:3]                     # объекты, загружены id и title\n    names = Book.objects.values_list(\"title\", flat=True)[:3]   # просто строки, без объектов\n    return [b.title for b in light], list(names)\n```\nОсторожно: если после `only(\"title\")` обратиться к `b.price`, Django молча сходит в базу за каждой ценой. Вместо одного запроса получится четыре.\n\nОгромную таблицу не читают целиком в память. `Book.objects.iterator(chunk_size=1000)` отдаёт записи порциями.\n\n### Защита от N+1 в новых версиях\nВ Django 6.1 у набора записей появился метод `fetch_mode`. Он решает, что делать, когда связь не загружена заранее:\n```python\nfrom django.db import models\nfrom library.models import Book\n\n\ndef two_modes():\n    peers = Book.objects.fetch_mode(models.FETCH_PEERS)[:50]   # 2 запроса: авторы сразу для всех 50\n    strict = Book.objects.fetch_mode(models.FETCH_RAISE)[:50]  # b.author вызовет FieldFetchBlocked\n    return peers, strict\n```\n`FETCH_PEERS` спасает забытый `select_related`, а `FETCH_RAISE` удобен в важных местах: ошибка сразу покажет лишний запрос. В старых версиях этих режимов нет.\n\n## Индексы\nКак найти слово в книге? Листать все страницы или открыть алфавитный указатель. **Индекс** — такой указатель для таблицы: отсортированные значения колонки и ссылки на строки. Без него база читает таблицу целиком.\n\nИндекс объявляют в `Meta`:\n```python\nfrom django.db import models\n\n\nclass Book(models.Model):\n    title = models.CharField(max_length=200)\n    price = models.PositiveIntegerField(default=0)\n\n    class Meta:\n        indexes = [\n            models.Index(fields=[\"price\", \"title\"], name=\"book_price_title_idx\"),\n        ]\n```\nДальше обычные `makemigrations` и `migrate`. План запроса показывает метод `explain()`. Вот ответ SQLite для `Book.objects.filter(price=5).explain()` до и после миграции:\n```text\nSCAN library_book                                                  ← прочитана вся таблица\nSEARCH library_book USING INDEX book_price_title_idx (price=?)     ← поиск по индексу\n```\nПравила, которые нужно помнить:\n- внешние ключи, `unique=True` и первичный ключ получают индекс сами;\n- **порядок полей важен**. Индекс `(price, title)` помогает искать по цене или по цене и названию, но не по одному названию. Так же в телефонной книге: по фамилии найти легко, по имени — нет;\n- сначала ставят поля, которые сравнивают на равенство, потом поле для диапазона или сортировки;\n- для одного поля можно написать `db_index=True`;\n- для частых условий есть частичный индекс: параметр `condition=models.Q(in_stock=True)` хранит только нужные строки.\n\nИндекс не бесплатный: он занимает место, и его обновляют при каждой записи. Поэтому индексируют то, по чему реально ищут, а не все колонки подряд. Поиск по середине строки (`icontains`) обычный индекс не ускоряет.\n\n## Django Cache\n**Кеш** — быстрое хранилище готовых ответов. Страницу с отчётом считают один раз, а следующие пять минут отдают копию. Плата за это — данные могут немного отстать.\n\n### Низкий уровень: cache.get и cache.set\n```python\nimport django\nfrom django.conf import settings\n\nsettings.configure()          # настройки по умолчанию, чтобы запустить пример отдельно\ndjango.setup()\n\nfrom django.core.cache import cache\n\ncache.set(\"top\", [1, 2, 3], timeout=60)   # хранить 60 секунд\nprint(cache.get(\"top\"))                   # [1, 2, 3]\nprint(cache.get(\"missing\"))               # None\nprint(cache.get(\"missing\", \"нет\"))        # нет\nprint(cache.add(\"top\", 0))                # False\ncache.set(\"visits\", 0)\nprint(cache.incr(\"visits\"))               # 1\ncache.delete(\"top\")\nprint(cache.get_or_set(\"top\", lambda: \"посчитали\", 60))   # посчитали\n```\n`add` записывает, только если ключа ещё нет, поэтому вернул `False`. `get_or_set` берёт значение из кеша, а если его нет — вызывает функцию и сохраняет ответ. Ей передают **саму функцию**, без скобок: со скобками тяжёлая работа выполнится при каждом вызове.\n\n`timeout=None` означает «хранить бессрочно», `timeout=0` — «не хранить». Если время не указано, берётся 300 секунд.\n\n### Страница и кусок шаблона\n```python\nfrom django.http import HttpResponse\nfrom django.views.decorators.cache import cache_page\n\n\n@cache_page(60 * 5)\ndef statistics(request):\n    return HttpResponse(\"тяжёлый отчёт\")\n```\nКлюч строится из полного адреса, поэтому `?page=1` и `?page=2` хранятся отдельно. В шаблоне кешируют часть страницы:\n```html\n{% load cache %}\n{% cache 300 sidebar user.pk %}\n  ... тяжёлый блок ...\n{% endcache %}\n```\nПосле времени и имени перечисляют всё, от чего зависит содержимое. Забыли `user.pk` — и Анна увидит блок Ивана. Это самая опасная ошибка с кешем: **личные данные под общим ключом**. Страницы с личными данными целиком не кешируют вообще.\n\n### Как сбрасывать\nПростой способ — короткий срок: витрина отстанет на минуту, и это никого не огорчит. Если отставать нельзя, ключ удаляют при изменении:\n```python\nfrom django.core.cache import cache\nfrom library.models import Book\n\nKEY = \"library:top-books\"\n\n\ndef top_books():\n    return cache.get_or_set(KEY, lambda: list(Book.objects.order_by(\"-price\")[:10]), 300)\n\n\ndef change_price(book, price):\n    book.price = price\n    book.save(update_fields=[\"price\"])\n    cache.delete(KEY)                    # следующий читатель посчитает заново\n```\nОбратите внимание на `list(...)`: он выполняет запрос внутри функции, и в кеш попадает готовый список.\n\nЕщё один приём — номер версии в ключе: `books:v7:page:2`. Увеличили номер — и все старые страницы разом стали не нужны, они исчезнут по сроку.\n\n## Redis\nПо умолчанию Django хранит кеш в памяти процесса (`LocMemCache`). На сервере процессов несколько, и у каждого свой кеш: один уже сбросил ключ, другой ещё показывает старое. После перезапуска всё пропадает.\n\n**Redis** — отдельная программа, которая хранит пары «ключ — значение» в оперативной памяти. Она одна на все процессы, поэтому кеш становится общим. Ставим библиотеку `python -m pip install redis` и пишем в `settings.py`:\n```python\nCACHES = {\n    \"default\": {\n        \"BACKEND\": \"django.core.cache.backends.redis.RedisCache\",\n        \"LOCATION\": \"redis://127.0.0.1:6379/1\",\n        \"KEY_PREFIX\": \"library\",\n        \"TIMEOUT\": 300,\n    }\n}\n```\nКод с `cache.get` и `cache.set` менять не нужно. Число `1` в конце адреса — номер базы внутри Redis, `KEY_PREFIX` отделяет ваш проект от соседних. Ключ `top` на самом деле хранится как `library:1:top`: префикс, версия, имя.\n\nКеш — не база данных. Redis может удалить ключ, когда кончится память, или опустеть после перезапуска. Программа должна работать и с пустым кешем, просто медленнее.\n\n## Celery: фоновые задачи\nПисьмо отправляется две секунды, отчёт в PDF — двадцать. Человек не должен ждать. Представление записывает **задачу** в очередь и сразу отвечает, а выполняет её другая программа — **работник** (worker). Самый известный инструмент для этого — **Celery**. Очередь обычно хранится в том же Redis; в этой роли его называют брокером.\n\nУстановка: `python -m pip install \"celery[redis]\"`. Файл `config/celery.py`:\n```python\nimport os\nfrom celery import Celery\n\nos.environ.setdefault(\"DJANGO_SETTINGS_MODULE\", \"config.settings\")\n\napp = Celery(\"config\")\napp.config_from_object(\"django.conf:settings\", namespace=\"CELERY\")\napp.autodiscover_tasks()                 # ищет tasks.py в каждом приложении\n```\nВ `config/__init__.py` добавьте `from .celery import app as celery_app`, а в `settings.py` — строку `CELERY_BROKER_URL = \"redis://127.0.0.1:6379/0\"`. Сама задача лежит в `library/tasks.py`:\n```python\nfrom celery import shared_task\nfrom library.models import Book\n\n\n@shared_task(autoretry_for=(ConnectionError,), retry_backoff=True, max_retries=3)\ndef notify_new_book(book_id):\n    book = Book.objects.filter(pk=book_id).first()\n    if book is None:\n        return \"книга уже удалена\"\n    return f\"письмо о книге «{book.title}» отправлено\"\n```\n```bash\ncelery -A config worker --loglevel=info\n# [tasks]\n#   . library.tasks.notify_new_book\n# ... celery@vm ready.\n# ... Task library.tasks.notify_new_book[7d6dd009-...] succeeded in 0.008s\n```\nЗапуск из кода: `notify_new_book.delay(book.pk)`. Вызов без `.delay` выполнит функцию прямо здесь, без очереди. Отложить на минуту: `notify_new_book.apply_async(args=[book.pk], countdown=60)`.\n\nЧетыре правила надёжных задач:\n- **Передавайте номер, а не объект.** Аргументы превращаются в JSON, а запись за это время могла измениться. Задача сама прочитает свежие данные.\n- **Отправляйте после транзакции.** Внутри `atomic()` работник может начать раньше, чем запись появится в базе. Для этого есть `notify_new_book.delay_on_commit(book.pk)`.\n- **Готовьтесь к повтору.** Задача может выполниться дважды. Второй запуск не должен списать деньги ещё раз. Такое свойство вы знаете как идемпотентность.\n- **Повторяйте с растущей паузой.** `retry_backoff=True` ждёт примерно 1, 2, 4 секунды (со случайным сдвигом), чтобы не добивать упавший сервис.\n\nЗадачи по расписанию отправляет отдельная программа: `celery -A config beat`. Её запускают в одном экземпляре, иначе каждая задача придёт дважды.\n\n> В Django 6.0 появился встроенный модуль django.tasks с декоратором task. Но работника в самом Django нет, поэтому в проектах по-прежнему чаще встречается Celery.\n\n## Асинхронные представления\nПредставление можно объявить через `async def`. Это полезно в одном случае: страница **ждёт** несколько внешних сервисов. Вместо очереди ожиданий они идут одновременно:\n```python\nimport asyncio\nfrom django.http import JsonResponse\nfrom library.models import Book\n\n\nasync def fetch(name, seconds):\n    await asyncio.sleep(seconds)         # здесь был бы запрос через httpx\n    return name\n\n\nasync def dashboard(request):\n    rate, weather = await asyncio.gather(fetch(\"курс\", 0.3), fetch(\"погода\", 0.3))\n    titles = [book.title async for book in Book.objects.all()[:2]]\n    total = await Book.objects.acount()\n    return JsonResponse({\"data\": [rate, weather], \"titles\": titles, \"total\": total})\n```\nДва ожидания по 0,3 секунды заняли вместе 0,3, а не 0,6.\n\nУ методов ORM, которые ходят в базу, есть асинхронные пары с буквой `a`: `aget`, `acreate`, `acount`, `afirst`, `asave`. По набору идут через `async for`. Обычный вызов внутри `async def` остановит программу:\n```text\nSynchronousOnlyOperation: You cannot call this from an async context - use a thread or sync_to_async.\n```\nТакую же ошибку даёт `book.author`, если автор не загружен заранее. Чужую синхронную функцию оборачивают: `await sync_to_async(function)(аргументы)`.\n\nЧего асинхронность **не** делает: не ускоряет базу и вычисления. Полную пользу она даёт только на ASGI-сервере (о нём — в уроке про развёртывание). Для обычных страниц пишите обычные функции.\n\n## Типичные ошибки\n- Добавить кеш, не посмотрев на число запросов.\n- Кешировать личную страницу под общим ключом.\n- Написать `get_or_set(key, compute())` со скобками.\n- Передать в задачу объект модели вместо номера.\n- Создать индекс `(a, b)` и ждать, что он ускорит поиск по `b`.\n\n## Итоги\n- Сначала измеряем запросы, потом ускоряем.\n- N+1 лечат `select_related` и `prefetch_related`, счёт и суммы отдают базе.\n- Индекс работает слева направо, план показывает `explain()`.\n- В ключ кеша входит всё, от чего зависит ответ. На сервере кеш общий — Redis.\n- Долгая работа — в Celery: номер вместо объекта, отправка после транзакции, готовность к повтору.\n- `async def` помогает ждать внешние сервисы, но не ускоряет базу.",
  "tasks": [
   {
    "q": "Напишите модель кеша со сроком хранения. Время задаётся в командах числом секунд от начала работы. Запись, сделанная в момент t на срок s секунд, доступна, пока текущее время меньше t + s.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 100). Каждая команда — одна строка: «время set ключ значение срок», «время get ключ» или «время delete ключ». Время и срок — целые неотрицательные числа, время не убывает. Ключи и значения без пробелов.\n\nВыходные данные:\nНа каждую команду get — одна строка: значение или None.",
    "lang": "python",
    "starter": "",
    "solution": "store = {}\nfor _ in range(int(input())):\n    now, command, key, *rest = input().split()\n    now = int(now)\n    if command == \"set\":\n        value, timeout = rest\n        store[key] = (value, now + int(timeout))\n    elif command == \"delete\":\n        store.pop(key, None)\n    else:\n        value, expires = store.get(key, (None, 0))\n        print(value if now < expires else None)",
    "method": "Вместе со значением храним момент, когда оно устареет. Повторный set заменяет и значение, и срок. При сроке 0 условие сразу ложно, поэтому запись не хранится — так же ведёт себя timeout=0 в Django.",
    "tests": [
     {
      "input": "5\n0 set top 100 60\n59 get top\n60 get top\n60 set top 200 10\n65 get top",
      "expected": "100\nNone\n200"
     },
     {
      "input": "4\n5 set a 1 0\n5 get a\n6 get b\n6 delete b",
      "expected": "None\nNone"
     },
     {
      "input": "5\n0 set k old 10\n8 set k new 10\n15 get k\n16 delete k\n16 get k",
      "expected": "new\nNone"
     }
    ]
   },
   {
    "q": "Посчитайте запросы к базе для страницы со списком записей. Сам список — всегда один запрос. Без подготовки каждая связь каждой записи добавляет ещё один запрос. Связь через select_related не добавляет запросов. Связь через prefetch_related добавляет один запрос на весь список, но если список пуст, этого запроса нет.\n\nВходные данные:\nВ первой строке — целое число записей n (от 0 до 10000). Во второй — целое число связей k (от 0 до 10). В каждой из следующих k строк — имя связи и способ через пробел: lazy, select или prefetch.\n\nВыходные данные:\nПервая строка — «запросов: X». Затем по одной строке «исправить: имя» для каждой связи lazy, из-за которой сделано больше одного запроса, в порядке ввода.",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\ntotal = 1\nbad = []\nfor _ in range(int(input())):\n    name, way = input().split()\n    if way == \"lazy\":\n        total += n\n        if n > 1:\n            bad.append(name)\n    elif way == \"prefetch\" and n > 0:\n        total += 1\nprint(\"запросов:\", total)\nfor name in bad:\n    print(\"исправить:\", name)",
    "method": "Отсюда и название N+1: один запрос за списком и N за связями. При двух ленивых связях их уже 2N+1. Для списка из одной записи разницы почти нет, поэтому проблему легко пропустить на маленькой учебной базе.",
    "tests": [
     {
      "input": "50\n3\nauthor lazy\npublisher select\ntags prefetch",
      "expected": "запросов: 52\nисправить: author"
     },
     {
      "input": "0\n2\nauthor lazy\ntags prefetch",
      "expected": "запросов: 1"
     },
     {
      "input": "20\n2\nauthor lazy\ngenre lazy",
      "expected": "запросов: 41\nисправить: author\nисправить: genre"
     }
    ]
   },
   {
    "q": "Закешируйте список жанров. Функция get_genres() должна брать его из кеша по ключу \"genres\", а если его там нет — читать из базы list(Genre.objects.all()) и хранить 600 секунд. Функция rename_genre(genre, name) меняет поле name, сохраняет запись и удаляет ключ из кеша.\n\nЧто нужно написать:\nИмпорт cache из django.core.cache и две функции: get_genres() и rename_genre(genre, name). Модель Genre уже импортирована. Можно использовать cache.get_or_set или пару cache.get и cache.set.",
    "lang": "text",
    "starter": "from .models import Genre",
    "solution": "from django.core.cache import cache\nfrom .models import Genre\n\n\ndef get_genres():\n    return cache.get_or_set(\"genres\", lambda: list(Genre.objects.all()), 600)\n\n\ndef rename_genre(genre, name):\n    genre.name = name\n    genre.save()\n    cache.delete(\"genres\")",
    "method": "В get_or_set передаём функцию, а не готовый список: тогда запрос выполнится, только если кеш пуст. Удаляем ключ после save: если удалить раньше, другой посетитель успеет положить в кеш старый список. При паре get и set проверяйте «is None», ведь пустой список — тоже правильный ответ.",
    "tests": [
     {
      "check": "has(/from\\s+django\\.core\\.cache\\s+import\\s+[^\\n]*\\bcache\\b/)",
      "label": "Импортирован cache"
     },
     {
      "check": "has(/def\\s+get_genres\\s*\\(\\s*\\)/) && (has(/cache\\.get_or_set\\(\\s*[\"']genres[\"']\\s*,\\s*(default\\s*=\\s*)?(lambda\\s*:|[A-Za-z_]\\w*\\s*,)[\\s\\S]*?(600|60\\s*\\*\\s*10|10\\s*\\*\\s*60)\\s*,?\\s*\\)/) || (has(/cache\\.get\\(\\s*[\"']genres[\"']/) && has(/cache\\.set\\(\\s*[\"']genres[\"']\\s*,[\\s\\S]*?(600|60\\s*\\*\\s*10|10\\s*\\*\\s*60)\\s*,?\\s*\\)/))) && has(/list\\(\\s*Genre\\.objects\\.(all\\(\\))?/)",
      "label": "Чтение через кеш на 600 секунд, без лишнего запроса"
     },
     {
      "check": "has(/def\\s+rename_genre\\s*\\(\\s*genre\\s*,\\s*name\\s*\\)[\\s\\S]*genre\\.name\\s*=\\s*name[\\s\\S]*genre\\.save\\([\\s\\S]*cache\\.delete\\(\\s*[\"']genres[\"']\\s*\\)/)",
      "label": "Ключ удаляется после сохранения"
     }
    ]
   },
   {
    "q": "Постройте ключ кеша для страницы. Адреса, которые ведут на одно и то же содержимое, должны давать один ключ. Параметры сортируются по имени, а при равных именах — по значению. Метки рекламы (имена, начинающиеся с utm_) отбрасываются. Если в пути начало /account/, страница личная и в ключ входит имя посетителя.\n\nВходные данные:\nВ первой строке — целое число запросов n (от 1 до 50). В каждой из следующих n строк — имя посетителя и адрес через пробел, например «anna /books/?page=2&q=sql». Знака «?» в адресе может не быть. У каждого параметра есть знак «=».\n\nВыходные данные:\nДля каждого запроса — строка «ключ: новый», если такой ключ встретился впервые, или «ключ: из кеша». Ключ имеет вид page:путь или page:путь?параметры. Для личной страницы он начинается с user:имя: вместо page:.",
    "lang": "python",
    "starter": "",
    "solution": "seen = set()\nfor _ in range(int(input())):\n    user, url = input().split()\n    path, _sep, query = url.partition(\"?\")\n    pairs = [part.split(\"=\", 1) for part in query.split(\"&\") if part]\n    pairs = sorted(pair for pair in pairs if not pair[0].startswith(\"utm_\"))\n    prefix = f\"user:{user}:\" if path.startswith(\"/account/\") else \"page:\"\n    key = prefix + path\n    if pairs:\n        key += \"?\" + \"&\".join(\"=\".join(pair) for pair in pairs)\n    print(f\"{key}: {'из кеша' if key in seen else 'новый'}\")\n    seen.add(key)",
    "method": "Хороший ключ содержит всё, от чего зависит ответ, и ничего лишнего. Без сортировки один отчёт хранился бы много раз. Без имени посетителя в личных страницах данные Анны увидел бы Иван.",
    "tests": [
     {
      "input": "3\nanna /books/?page=2&q=sql\nivan /books/?q=sql&utm_source=mail&page=2\nivan /books/",
      "expected": "page:/books/?page=2&q=sql: новый\npage:/books/?page=2&q=sql: из кеша\npage:/books/: новый"
     },
     {
      "input": "3\nanna /account/orders/\nivan /account/orders/\nanna /account/orders/?utm_id=5",
      "expected": "user:anna:/account/orders/: новый\nuser:ivan:/account/orders/: новый\nuser:anna:/account/orders/: из кеша"
     },
     {
      "input": "2\na /tags/?t=b&t=a\nb /tags/?t=a&t=b",
      "expected": "page:/tags/?t=a&t=b: новый\npage:/tags/?t=a&t=b: из кеша"
     }
    ]
   },
   {
    "q": "Найдите N+1 в журнале запросов. Запросы считаются одинаковыми по форме, если отличаются только числами. Каждое число (подряд идущие цифры, вокруг которых нет букв и знака подчёркивания) замените на знак «?». Форма подозрительна, если встретилась не меньше 3 раз.\n\nВходные данные:\nВ первой строке — целое число запросов n (от 1 до 200). В каждой из следующих n строк — время в миллисекундах (целое число), пробел и текст SQL.\n\nВыходные данные:\nДля каждой подозрительной формы — строка «раз: X, мс: Y, запрос», где Y — сумма времени. Порядок — по убыванию суммарного времени, при равенстве — по тексту формы. Если подозрительных форм нет — «повторов нет».",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom collections import defaultdict\n\ngroups = defaultdict(list)\nfor _ in range(int(input())):\n    ms, sql = input().split(\" \", 1)\n    groups[re.sub(r\"\\b\\d+\\b\", \"?\", sql)].append(int(ms))\nbad = [(-sum(times), sql, len(times)) for sql, times in groups.items() if len(times) >= 3]\nfor minus_total, sql, count in sorted(bad):\n    print(f\"раз: {count}, мс: {-minus_total}, {sql}\")\nif not bad:\n    print(\"повторов нет\")",
    "method": "Граница слова \\b с двух сторон защищает имена вроде book2: между буквой и цифрой границы нет. Один быстрый запрос не заметен, но 50 таких по 2 мс — это уже десятая часть секунды. Поэтому смотрим на сумму, а не на отдельный запрос.",
    "tests": [
     {
      "input": "5\n4 SELECT * FROM book LIMIT 50\n2 SELECT * FROM author WHERE id = 1\n3 SELECT * FROM author WHERE id = 7\n2 SELECT * FROM author WHERE id = 12\n1 SELECT * FROM genre2 WHERE id = 5",
      "expected": "раз: 3, мс: 7, SELECT * FROM author WHERE id = ?"
     },
     {
      "input": "2\n90 SELECT COUNT(*) FROM book\n80 SELECT COUNT(*) FROM book",
      "expected": "повторов нет"
     },
     {
      "input": "6\n1 SELECT * FROM tag WHERE id = 1\n1 SELECT * FROM tag WHERE id = 2\n1 SELECT * FROM tag WHERE id = 3\n5 SELECT * FROM log2 WHERE id = 1\n5 SELECT * FROM log2 WHERE id = 1\n5 SELECT * FROM log2 WHERE id = 9",
      "expected": "раз: 3, мс: 15, SELECT * FROM log2 WHERE id = ?\nраз: 3, мс: 3, SELECT * FROM tag WHERE id = ?"
     }
    ]
   },
   {
    "q": "Добавьте индекс модели Order. Самый частый запрос магазина — заказы с одним статусом, сначала новые: Order.objects.filter(status=\"new\").order_by(\"-created_at\").\n\nЧто нужно написать:\nВложенный класс Meta для модели Order со списком indexes. В нём один models.Index по двум полям в правильном порядке (у даты — обратная сортировка) с именем order_status_created_idx.",
    "lang": "text",
    "starter": "class Order(models.Model):\n    status = models.CharField(max_length=20)\n    created_at = models.DateTimeField(auto_now_add=True)",
    "solution": "class Order(models.Model):\n    status = models.CharField(max_length=20)\n    created_at = models.DateTimeField(auto_now_add=True)\n\n    class Meta:\n        indexes = [\n            models.Index(fields=[\"status\", \"-created_at\"], name=\"order_status_created_idx\"),\n        ]",
    "method": "Сначала поле с равенством, потом поле сортировки. База находит в индексе участок с нужным статусом, а внутри него строки уже лежат от новых к старым, и отдельная сортировка не нужна. Если поставить дату первой, придётся пройти заказы всех статусов.",
    "tests": [
     {
      "check": "/^class\\s+Order\\b[\\s\\S]*\\n[ \\t]+class\\s+Meta\\s*(\\(\\s*\\))?\\s*:/m.test(code)",
      "label": "Внутри модели есть класс Meta"
     },
     {
      "check": "has(/class\\s+Meta[\\s\\S]*\\bindexes\\s*=\\s*[\\[(]\\s*(models\\.)?Index\\(/)",
      "label": "Список indexes с models.Index"
     },
     {
      "check": "has(/Index\\((?=[^)]*fields\\s*=\\s*[\\[(]\\s*[\"']status[\"']\\s*,\\s*[\"']-created_at[\"']\\s*,?\\s*[\\])])(?=[\\s\\S]*?name\\s*=\\s*[\"']order_status_created_idx[\"'])/)",
      "label": "Поля в правильном порядке и имя индекса"
     }
    ]
   },
   {
    "q": "Узнайте, какая часть составного индекса поможет запросу. База идёт по полям индекса слева направо. Поле с условием на равенство (eq) используется, и можно идти дальше. Поле с условием на диапазон (range) используется, но дальше идти нельзя. Поле без условия останавливает движение.\n\nВходные данные:\nВ первой строке — поля индекса через пробел (от 1 до 5, без повторов). Во второй — целое число запросов n (от 1 до 20). В каждой из следующих n строк — условия через пробел в виде «поле:eq» или «поле:range» (от 1 до 5, поля не повторяются). Некоторых полей может не быть в индексе.\n\nВыходные данные:\nДля каждого запроса — строка: использованные поля через запятую с пробелом или «вся таблица», если индекс не помог.",
    "lang": "python",
    "starter": "",
    "solution": "index = input().split()\nfor _ in range(int(input())):\n    conditions = dict(part.split(\":\") for part in input().split())\n    used = []\n    for field in index:\n        if field not in conditions:\n            break\n        used.append(field)\n        if conditions[field] == \"range\":\n            break\n    print(\", \".join(used) or \"вся таблица\")",
    "method": "Порядок условий в самом запросе не важен, важен порядок полей в индексе. Поэтому идём по индексу, а условия ищем в словаре. Это упрощённая модель: настоящая база учитывает ещё размер таблицы и может сама решить прочитать её целиком.",
    "tests": [
     {
      "input": "status city created\n4\nstatus:eq\ncreated:range status:eq city:eq\ncity:eq created:eq\nstatus:eq created:range",
      "expected": "status\nstatus, city, created\nвся таблица\nstatus"
     },
     {
      "input": "price title\n2\ntitle:eq price:range\ntitle:eq",
      "expected": "price\nвся таблица"
     },
     {
      "input": "a b\n2\nb:range a:eq color:eq\ncolor:eq",
      "expected": "a, b\nвся таблица"
     }
    ]
   },
   {
    "q": "Напишите модель работника Celery с повторами. Задача запускается в момент 0. Если попытка закончилась ошибкой «сеть», следующая начинается через паузу: 1 секунда, затем 2, 4, 8 и так далее, но не больше 30. Ошибка «данные» повтора не заслуживает. Разрешено не больше m повторов после первой попытки. Сами попытки занимают 0 секунд.\n\nВходные данные:\nВ первой строке — целое число m (от 0 до 10). Во второй — результаты попыток через пробел: ok, сеть или данные. Результатов всегда хватает до конца работы задачи, лишние не нужны.\n\nВыходные данные:\nПо строке на каждую попытку: «0 с: сеть». В конце — «SUCCESS», если попытка удалась, или «FAILURE», если повторы закончились либо ошибка в данных.",
    "lang": "python",
    "starter": "",
    "solution": "limit = int(input())\nresults = input().split()\nnow = 0\nstate = \"FAILURE\"\nfor retry in range(limit + 1):\n    result = results[retry]\n    print(f\"{now} с: {result}\")\n    if result == \"ok\":\n        state = \"SUCCESS\"\n        break\n    if result == \"данные\":\n        break\n    now += min(2 ** retry, 30)\nprint(state)",
    "method": "Повторяют только временные ошибки. Если в задаче неверный адрес почты, он останется неверным и через минуту. Растущая пауза даёт упавшему сервису время подняться, а потолок не даёт ждать часами. В Celery за это отвечают autoretry_for, retry_backoff и retry_backoff_max.",
    "tests": [
     {
      "input": "3\nсеть сеть ok",
      "expected": "0 с: сеть\n1 с: сеть\n3 с: ok\nSUCCESS"
     },
     {
      "input": "2\nсеть сеть сеть ok",
      "expected": "0 с: сеть\n1 с: сеть\n3 с: сеть\nFAILURE"
     },
     {
      "input": "7\nсеть сеть сеть сеть сеть сеть данные",
      "expected": "0 с: сеть\n1 с: сеть\n3 с: сеть\n7 с: сеть\n15 с: сеть\n31 с: сеть\n61 с: данные\nFAILURE"
     }
    ]
   },
   {
    "q": "Вынесите отправку чека в Celery. Задача send_receipt получает номер заказа order_id, читает заказ из базы и вызывает готовую функцию email_receipt(order). Функция pay(order) внутри транзакции ставит order.paid = True и сохраняет заказ, а задачу отправляет только после подтверждения транзакции.\n\nЧто нужно написать:\nЗадачу send_receipt(order_id) с декоратором shared_task и функцию pay(order) с блоком transaction.atomic(). Модель Order и функция email_receipt уже импортированы. Для отправки подойдёт delay_on_commit или transaction.on_commit.",
    "lang": "text",
    "starter": "from celery import shared_task\nfrom django.db import transaction",
    "solution": "from celery import shared_task\nfrom django.db import transaction\n\n\n@shared_task\ndef send_receipt(order_id):\n    order = Order.objects.get(pk=order_id)\n    email_receipt(order)\n\n\ndef pay(order):\n    with transaction.atomic():\n        order.paid = True\n        order.save()\n        send_receipt.delay_on_commit(order.pk)",
    "method": "В задачу передаём order.pk: объект в очередь не положить, да и данные в нём устареют. Без ожидания транзакции возможны две беды: работник не увидит оплату или чек уйдёт, хотя транзакция отменилась.",
    "tests": [
     {
      "check": "has(/@shared_task[^\\n]*\\n\\s*def\\s+send_receipt\\s*\\(\\s*order_id\\b[^)]*\\)[^:]*:[\\s\\S]*Order\\.objects\\.[^\\n]*(pk|id)\\s*=\\s*order_id/) && has(/\\bemail_receipt\\(/)",
      "label": "Задача получает номер и сама читает заказ"
     },
     {
      "check": "has(/def\\s+pay\\s*\\(\\s*order\\s*\\)[^:]*:\\s*\\n\\s*with\\s+transaction\\.atomic\\(\\s*\\)\\s*:[\\s\\S]*order\\.paid\\s*=\\s*True[\\s\\S]*order\\.save\\(/) || has(/@transaction\\.atomic(\\(\\s*\\))?\\s*\\n\\s*def\\s+pay\\s*\\(\\s*order\\s*\\)[^:]*:[\\s\\S]*order\\.paid\\s*=\\s*True[\\s\\S]*order\\.save\\(/)",
      "label": "Сохранение внутри транзакции"
     },
     {
      "check": "has(/send_receipt\\.delay_on_commit\\(\\s*(order_id\\s*=\\s*)?order\\.(pk|id)\\s*\\)/) || has(/transaction\\.on_commit\\(\\s*(lambda\\s*:\\s*send_receipt\\.delay\\(\\s*(order_id\\s*=\\s*)?order\\.(pk|id)\\s*\\)|(functools\\.)?partial\\(\\s*send_receipt\\.delay\\s*,\\s*(order_id\\s*=\\s*)?order\\.(pk|id)\\s*\\))\\s*\\)/)",
      "label": "Задача уходит после подтверждения и с номером заказа"
     }
    ]
   },
   {
    "q": "Сравните обычное и асинхронное представление. Страница выполняет шаги один за другим. Каждый шаг — группа независимых запросов к внешним сервисам. Обычное представление ждёт все запросы по очереди. Асинхронное внутри шага ждёт их одновременно через gather, но одновременно работает не больше двух запросов: следующий по порядку начинается, как только освободилось место.\n\nВходные данные:\nВ первой строке — целое число шагов n (от 1 до 10). В каждой из следующих n строк — длительности запросов в миллисекундах через пробел (от 1 до 10 целых чисел от 1 до 1000).\n\nВыходные данные:\nПервая строка — «обычное: X мс», вторая — «асинхронное: Y мс».",
    "lang": "python",
    "starter": "",
    "solution": "import heapq\n\nnormal = 0\nparallel = 0\nfor _ in range(int(input())):\n    times = list(map(int, input().split()))\n    normal += sum(times)\n    workers = [0, 0]\n    for ms in times:\n        free_at = heapq.heappop(workers)\n        heapq.heappush(workers, free_at + ms)\n    parallel += max(workers)\nprint(f\"обычное: {normal} мс\")\nprint(f\"асинхронное: {parallel} мс\")",
    "method": "Для каждого из двух мест помним, когда оно освободится, и отдаём следующий запрос тому, кто раньше. Время шага — момент, когда закончит последний. Шаги зависят друг от друга, поэтому складываются. В настоящем коде такое ограничение задаёт asyncio.Semaphore(2), чтобы не завалить чужой сервис.",
    "tests": [
     {
      "input": "1\n300 300",
      "expected": "обычное: 600 мс\nасинхронное: 300 мс"
     },
     {
      "input": "2\n500 100 100 100\n50",
      "expected": "обычное: 850 мс\nасинхронное: 550 мс"
     },
     {
      "input": "3\n100\n200\n300",
      "expected": "обычное: 600 мс\nасинхронное: 600 мс"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Страница стала медленной. С чего начать?",
    "o": [
     "Подключить Redis и закешировать страницу",
     "Переписать представление через `async def`",
     "Посчитать запросы к базе и найти медленные",
     "Добавить индекс на каждое поле модели"
    ],
    "a": 2,
    "e": "Без измерений легко ускорить не то место. Кеш лишь спрячет плохой запрос."
   },
   {
    "q": "Цикл по 50 книгам обращается к `book.author.name`. Сколько запросов будет без `select_related`?",
    "o": [
     "51",
     "1",
     "2",
     "50"
    ],
    "a": 0,
    "e": "Один запрос за книгами и по одному за автором каждой книги."
   },
   {
    "q": "Индекс создан по полям `(price, title)`. Какой поиск он ускорит?",
    "o": [
     "`filter(title=\"Дюна\")`",
     "`filter(price=500)`",
     "`filter(title__icontains=\"юна\")`",
     "`filter(in_stock=True)`"
    ],
    "a": 1,
    "e": "Индекс читается слева направо. Без условия на первое поле он не поможет."
   },
   {
    "q": "Почему не стоит создавать индекс на каждую колонку?",
    "o": [
     "Django разрешает не больше трёх индексов",
     "Поиск по первичному ключу перестанет работать",
     "Запись замедлится, а место на диске вырастет",
     "Миграции не умеют создавать много индексов"
    ],
    "a": 2,
    "e": "Каждый индекс обновляется при каждой вставке и изменении."
   },
   {
    "q": "Что не так в вызове `cache.get_or_set(\"report\", build_report(), 60)`?",
    "o": [
     "Срок 60 слишком мал для такого метода",
     "Ключ обязан содержать имя приложения",
     "Отчёт строится при каждом вызове, даже если он есть в кеше",
     "Метод не принимает результаты функций"
    ],
    "a": 2,
    "e": "Со скобками функция выполняется до вызова get_or_set. Передавайте build_report без скобок."
   },
   {
    "q": "Зачем на сервере общий кеш в Redis вместо `LocMemCache`?",
    "o": [
     "Redis хранит данные вечно и не теряет их",
     "`LocMemCache` не поддерживает срок хранения",
     "У каждого процесса свой `LocMemCache`, и данные расходятся",
     "Без Redis не работает декоратор `cache_page`"
    ],
    "a": 2,
    "e": "Один процесс сбросит ключ, а другой продолжит отдавать старое значение."
   },
   {
    "q": "В шаблоне стоит `{% cache 300 profile %}`, внутри — имя и заказы посетителя. Чем это грозит?",
    "o": [
     "Блок будет строиться заново при каждом запросе",
     "Один посетитель увидит данные другого",
     "Django откажется показывать страницу гостю",
     "Заказы удалятся из базы через пять минут"
    ],
    "a": 1,
    "e": "Ключ общий для всех. Нужно добавить user.pk."
   },
   {
    "q": "Что правильно передать в задачу Celery?",
    "o": [
     "Объект модели: `task.delay(order)`",
     "Номер записи: `task.delay(order.pk)`",
     "Набор записей: `task.delay(Order.objects.all())`",
     "Запрос посетителя: `task.delay(request)`"
    ],
    "a": 1,
    "e": "Аргументы превращаются в JSON, а задача сама читает свежую запись по номеру."
   },
   {
    "q": "Зачем нужен `delay_on_commit`?",
    "o": [
     "Чтобы задача выполнилась ровно один раз",
     "Чтобы задача работала внутри той же транзакции",
     "Чтобы ответ пришёл раньше, чем сохранится запись",
     "Чтобы работник начал после подтверждения транзакции"
    ],
    "a": 3,
    "e": "Иначе работник может не найти запись или отправить письмо об отменённом заказе."
   },
   {
    "q": "Когда асинхронное представление даёт заметный выигрыш?",
    "o": [
     "Когда страница долго считает числа в цикле",
     "Когда страница ждёт несколько внешних сервисов",
     "Когда запросу к базе не хватает индекса",
     "Когда шаблон содержит много вложенных блоков"
    ],
    "a": 1,
    "e": "Асинхронность позволяет ждать одновременно. Вычисления и базу она не ускоряет."
   }
  ]
 },
 {
  "id": "dj-3-3",
  "body": "## Зачем Django свои инструменты для тестов\nВы уже умеете писать тесты на `unittest` и `pytest`. Но у сайта есть база данных, адреса, шаблоны, вход пользователя и письма. Проверять всё это руками в браузере после каждого изменения невозможно. В Django есть готовые помощники: отдельная база для тестов, клиент вместо браузера, проверка форм, писем и числа запросов.\n\nПримеры проверяют приложение `library` из прошлых уроков: список книг по адресу `/books/`, страница книги, добавление книги только после входа.\n\n## Первый тест: TestCase\nТесты лежат в файле `tests.py` приложения. Если их много, вместо файла делают папку `tests` с файлами `test_models.py`, `test_views.py` и пустым `__init__.py`. Оставлять и файл, и папку нельзя: имена совпадут.\n```python\n# library/tests.py\nfrom django.test import TestCase\nfrom django.urls import reverse\n\nfrom library.models import Author, Book\n\n\nclass BookListTests(TestCase):\n    @classmethod\n    def setUpTestData(cls):\n        cls.author = Author.objects.create(name=\"Станислав Лем\")\n        cls.book = Book.objects.create(title=\"Солярис\", author=cls.author, price=500)\n\n    def test_page_shows_book(self):\n        response = self.client.get(reverse(\"library:book_list\"))\n        self.assertEqual(response.status_code, 200)\n        self.assertContains(response, \"Солярис\")\n        self.assertTemplateUsed(response, \"library/book_list.html\")\n\n    def test_search_hides_other_books(self):\n        response = self.client.get(reverse(\"library:book_list\"), {\"q\": \"Дюна\"})\n        self.assertNotContains(response, \"Солярис\")\n        self.assertQuerySetEqual(response.context[\"books\"], [])\n\n    def test_unknown_book(self):\n        response = self.client.get(reverse(\"library:book_detail\", args=[999]))\n        self.assertEqual(response.status_code, 404)\n```\n```bash\npython manage.py test\n# Found 3 test(s).\n# Creating test database for alias 'default'...\n# System check identified no issues (0 silenced).\n# ...\n# ----------------------------------------------------------------------\n# Ran 3 tests in 0.009s\n#\n# OK\n# Destroying test database for alias 'default'...\n```\n\n### Что происходит с базой\nDjango создаёт **отдельную пустую базу** с именем `test_...`, применяет все миграции, а в конце удаляет её. Ваши настоящие данные тесты не видят и не портят. Для SQLite тестовая база живёт прямо в памяти.\n\nКаждый тест `TestCase` выполняется внутри транзакции, которая потом **отменяется**. Поэтому книга, созданная в одном тесте, не мешает другому, и порядок тестов не важен.\n\nДва места для подготовки данных:\n- `setUp` — вызывается перед каждым тестом;\n- `setUpTestData` — один раз на весь класс. Для двадцати тестов данные создаются один раз, поэтому он намного быстрее. Если тест изменит `self.book`, следующий тест всё равно получит исходный объект.\n\n### Какой класс выбрать\n- `SimpleTestCase` — без базы. Для функций, форм без моделей, адресов. Запрос к базе в нём вызовет ошибку — это защита от случайной медлительности;\n- `TestCase` — обычный выбор, с базой и откатом;\n- `TransactionTestCase` — без общей транзакции, после теста таблицы очищаются. Медленный, нужен редко: когда проверяют сами транзакции и блокировки;\n- `LiveServerTestCase` — запускает настоящий сервер для проверки через браузер.\n\n> Не наследуйте тесты с базой от unittest.TestCase: отката не будет, и тесты начнут мешать друг другу.\n\n## Клиент\n`self.client` — маленький браузер без экрана. Он не открывает сеть, а сразу передаёт запрос в Django: проходят middleware, адреса, представление и шаблон.\n\nЧто умеет:\n- `client.get(адрес, {\"q\": \"sql\"})` и `client.post(адрес, {...})`;\n- `follow=True` — пройти по перенаправлениям до конца;\n- `client.post(адрес, {...}, content_type=\"application/json\")` — отправить JSON;\n- `client.force_login(user)` — войти без пароля. Это быстрее, чем `client.login(username=..., password=...)`, который по-настоящему считает хеш.\n\nВ ответе есть всё обычное (`status_code`, `headers`, `content`) и то, чего нет у браузера: `response.context` — переменные шаблона.\n\nПроверим закрытую страницу и форму:\n```python\n# library/tests.py\nfrom django.contrib.auth import get_user_model\n\n\nclass BookCreateTests(TestCase):\n    @classmethod\n    def setUpTestData(cls):\n        cls.user = get_user_model().objects.create_user(\"anna\", password=\"Parol-12345\")\n        cls.author = Author.objects.create(name=\"Фрэнк Герберт\")\n        cls.url = reverse(\"library:book_create\")\n\n    def test_guest_goes_to_login(self):\n        response = self.client.get(self.url)\n        self.assertRedirects(response, f\"{reverse('accounts:login')}?next={self.url}\")\n\n    def test_user_creates_book(self):\n        self.client.force_login(self.user)\n        data = {\"title\": \"Дюна\", \"author\": self.author.pk, \"price\": 700}\n        response = self.client.post(self.url, data)\n        book = Book.objects.get(title=\"Дюна\")\n        self.assertRedirects(response, book.get_absolute_url())\n        self.assertEqual(book.owner, self.user)\n\n    def test_title_is_required(self):\n        self.client.force_login(self.user)\n        response = self.client.post(self.url, {\"title\": \"\", \"author\": self.author.pk, \"price\": 700})\n        self.assertEqual(response.status_code, 200)\n        self.assertFormError(response.context[\"form\"], \"title\", \"Обязательное поле.\")\n        self.assertFalse(Book.objects.exists())\n```\nЗаметьте, что проверяет второй тест: не только перенаправление, но и **след в базе** — книга появилась, и владелец верный. Ответ 302 сам по себе ничего не доказывает.\n\nТретий тест напоминает: форма с ошибкой возвращает код 200, а не 400. Поэтому проверяйте текст ошибки и то, что запись **не** создана.\n\nCSRF клиент по умолчанию не проверяет, токен в тестах не нужен. Если хотите проверить и его, создайте `Client(enforce_csrf_checks=True)`.\n\n## Фабрики\nПосмотрите на подготовку: чтобы создать книгу, нужен автор, а завтра понадобится ещё издательство. Если каждое поле писать в каждом тесте, одно новое обязательное поле сломает их все. **Фабрика** создаёт готовый объект со значениями по умолчанию, а тест указывает только то, что для него важно.\n\nПростая фабрика — обычная функция:\n```python\n# library/factories.py\nfrom itertools import count\n\nfrom library.models import Author, Book\n\nnumbers = count(1)\n\n\ndef make_book(**fields):\n    n = next(numbers)\n    if \"author\" not in fields:\n        fields[\"author\"] = Author.objects.create(name=f\"Автор {n}\")\n    return Book.objects.create(**{\"title\": f\"Книга {n}\", \"price\": 500, **fields})\n```\nТеперь `make_book(price=0)` читается как мысль: «бесплатная книга, остальное неважно».\n\nБиблиотека `factory_boy` делает то же самое с готовыми деталями. Ставим: `python -m pip install factory_boy`.\n```python\n# library/factories.py\nimport factory\n\n\nclass AuthorFactory(factory.django.DjangoModelFactory):\n    class Meta:\n        model = Author\n\n    name = factory.Sequence(lambda n: f\"Автор {n}\")\n\n\nclass BookFactory(factory.django.DjangoModelFactory):\n    class Meta:\n        model = Book\n\n    title = factory.Sequence(lambda n: f\"Книга {n}\")\n    author = factory.SubFactory(AuthorFactory)\n    price = 500\n```\n- `Sequence` даёт каждому объекту новый номер, поэтому значения не повторяются;\n- `SubFactory` создаёт связанный объект, если его не передали;\n- `BookFactory(title=\"Дюна\")` сохраняет запись, `BookFactory.build()` создаёт объект без записи в базу, `BookFactory.create_batch(5)` — сразу пять;\n- поле связанного объекта задают через два подчёркивания: `BookFactory(author__name=\"Лем\")`.\n\n## Проверка запросов\nВ прошлом уроке вы искали N+1 вручную. Тест не даст проблеме вернуться:\n```python\n# library/tests.py\nfrom library.factories import BookFactory\n\n\nclass QueryTests(TestCase):\n    def test_list_has_no_n_plus_one(self):\n        BookFactory.create_batch(8)\n        with self.assertNumQueries(2):          # сколько всего книг + сами книги с авторами\n            self.client.get(reverse(\"library:book_list\"))\n```\nЕсли убрать `select_related`, тест упадёт и покажет тексты всех запросов:\n```text\nAssertionError: 10 != 2 : 10 queries executed, 2 expected\nCaptured queries were:\n1. SELECT COUNT(*) AS \"__count\" FROM \"library_book\"\n2. SELECT \"library_book\".\"id\", \"library_book\".\"title\", ...\n3. SELECT \"library_author\".\"id\", \"library_author\".\"name\" ... WHERE \"library_author\".\"id\" = 1 LIMIT 21\n```\nВажно создать **несколько** записей с разными авторами. С одной книгой разница всего в один запрос, и ошибку легко не заметить.\n\n## Письма, настройки, транзакции\nВо время тестов письма никуда не уходят. Django складывает их в список `mail.outbox`. Настройку на время теста меняет `override_settings`. А действия из `transaction.on_commit` в `TestCase` сами не выполнятся: его транзакция никогда не подтверждается. Их запускает `captureOnCommitCallbacks`:\n```python\n# library/tests.py\nfrom django.core import mail\nfrom django.db import transaction\nfrom django.test import override_settings\n\n\ndef order_mail():\n    mail.send_mail(\"Заказ принят\", \"Спасибо!\", \"shop@example.com\", [\"anna@example.com\"])\n\n\nclass MailTests(TestCase):\n    def test_mail_after_commit(self):\n        with self.captureOnCommitCallbacks(execute=True):\n            transaction.on_commit(order_mail)\n            self.assertEqual(len(mail.outbox), 0)       # пока рано\n        self.assertEqual(len(mail.outbox), 1)\n        self.assertEqual(mail.outbox[0].subject, \"Заказ принят\")\n\n    @override_settings(DEBUG=True)\n    def test_setting(self):\n        from django.conf import settings\n        self.assertTrue(settings.DEBUG)\n```\nОбычно `DEBUG` в тестах равен `False`, даже если в `settings.py` стоит `True`.\n\nЧужие сервисы — оплату, погоду, SMS — подменяют через `unittest.mock.patch`, как в курсе по тестированию. Тест не должен ходить в интернет.\n\nЕщё одна ловушка — кеш: в отличие от базы, он между тестами **не** очищается. Если код им пользуется, вызовите `cache.clear()` в `setUp`.\n\n## Запуск\n```bash\npython manage.py test library                                  # одно приложение\npython manage.py test library.tests.BookListTests              # один класс\npython manage.py test -k search                                # тесты, в имени которых есть search\npython manage.py test --parallel                               # на всех ядрах процессора\npython manage.py test --keepdb                                 # не удалять тестовую базу\npython manage.py test --failfast                               # остановиться на первой ошибке\n```\n`--keepdb` экономит время, когда миграций много. Покрытие считают так: `coverage run manage.py test`, затем `coverage report`.\n\n## pytest-django\nМногим удобнее `pytest`: короткие функции, фикстуры, параметризация. Плагин `pytest-django` соединяет его с Django. Ставим `python -m pip install pytest-django` и создаём `pytest.ini` рядом с `manage.py`:\n```text\n[pytest]\nDJANGO_SETTINGS_MODULE = config.settings\npython_files = tests.py test_*.py\n```\nВторая строка нужна, чтобы pytest нашёл файлы `tests.py`: сам он ищет только `test_*.py` и `*_test.py`. Старые классы `TestCase` запустятся без изменений. Новый тест выглядит так:\n```python\n# library/test_views.py\nimport pytest\nfrom django.urls import reverse\n\nfrom library.factories import BookFactory\n\npytestmark = pytest.mark.django_db              # всем тестам файла нужна база\n\n\ndef test_list(client):\n    BookFactory(title=\"Дюна\")\n    response = client.get(reverse(\"library:book_list\"))\n    assert \"Дюна\" in response.text\n\n\n@pytest.mark.parametrize(\"name, code\", [(\"book_list\", 200), (\"book_create\", 302)])\ndef test_guest_access(client, name, code):\n    assert client.get(reverse(f\"library:{name}\")).status_code == code\n\n\ndef test_queries(client, django_assert_num_queries):\n    BookFactory.create_batch(5)\n    with django_assert_num_queries(2):\n        client.get(reverse(\"library:book_list\"))\n```\nБаза по умолчанию **закрыта**. Тест без метки `django_db` упадёт с подсказкой «Database access not allowed». Так быстрые тесты остаются быстрыми.\n\nГотовые фикстуры: `client`, `admin_client` (уже вошёл администратор), `django_user_model`, `settings` (изменения отменятся сами), `mailoutbox`, `db`.\n\n## Что проверять\n- свои правила: кто что может, что считается, что появляется в базе;\n- доступ к каждой закрытой странице: гость, чужой пользователь, владелец;\n- ошибки в формах и несуществующие записи;\n- каждую исправленную ошибку — отдельным тестом.\n\nНе нужно проверять сам Django: что `CharField` хранит текст, а `save()` сохраняет. Это уже проверили его авторы.\n\n## Типичные ошибки\n- Проверить только код 302 и не посмотреть в базу.\n- Написать адрес строкой вместо `reverse`: поменяется маршрут — сломаются все тесты.\n- Ждать письма от `on_commit` без `captureOnCommitCallbacks`.\n- Проверять число запросов на одной записи.\n- Забыть метку `django_db` в pytest.\n\n## Итоги\n- Тесты работают в отдельной базе, `TestCase` отменяет изменения после каждого теста.\n- Общие данные — в `setUpTestData`, объекты — через фабрики.\n- Клиент проходит весь путь запроса; проверяем ответ **и** базу.\n- `assertNumQueries` не даёт вернуться проблеме N+1.\n- `pytest-django` добавляет фикстуры и требует метку `django_db`.",
  "tasks": [
   {
    "q": "Напишите отчёт о запуске тестов. За каждый тест печатается один знак: точка — успех, F — проверка не сошлась, E — в тесте случилась другая ошибка, s — тест пропущен.\n\nВходные данные:\nВ первой строке — целое число тестов n (от 0 до 100). В каждой из следующих n строк — имя теста и результат через пробел: ok, fail, error или skip.\n\nВыходные данные:\nЕсли тестов нет — одна строка «NO TESTS RAN». Иначе первая строка — знаки всех тестов подряд, затем для каждого неудачного в порядке ввода строка «FAIL: имя» или «ERROR: имя», затем «Ran X tests». Последняя строка — «OK» или «FAILED (failures=A, errors=B)»; нулевые части не печатаются.",
    "lang": "python",
    "starter": "",
    "solution": "signs = {\"ok\": \".\", \"fail\": \"F\", \"error\": \"E\", \"skip\": \"s\"}\ntests = [input().split() for _ in range(int(input()))]\nif not tests:\n    print(\"NO TESTS RAN\")\nelse:\n    print(\"\".join(signs[result] for _name, result in tests))\n    for name, result in tests:\n        if result in (\"fail\", \"error\"):\n            print(f\"{result.upper()}: {name}\")\n    print(f\"Ran {len(tests)} tests\")\n    results = [result for _name, result in tests]\n    parts = []\n    for word, label in ((\"fail\", \"failures\"), (\"error\", \"errors\")):\n        if word in results:\n            parts.append(f\"{label}={results.count(word)}\")\n    print(f\"FAILED ({', '.join(parts)})\" if parts else \"OK\")",
    "method": "Разница между F и E важна. F — код работает, но результат не тот. E — программа сломалась раньше проверки: опечатка, нет записи, не тот адрес. Ноль найденных тестов — тоже проблема: скорее всего, имя файла или метода не начинается с test.",
    "tests": [
     {
      "input": "4\ntest_list ok\ntest_search fail\ntest_create error\ntest_skip skip",
      "expected": ".FEs\nFAIL: test_search\nERROR: test_create\nRan 4 tests\nFAILED (failures=1, errors=1)"
     },
     {
      "input": "0",
      "expected": "NO TESTS RAN"
     },
     {
      "input": "2\ntest_a ok\ntest_b skip",
      "expected": ".s\nRan 2 tests\nOK"
     }
    ]
   },
   {
    "q": "Покажите, как TestCase изолирует тесты. В начале класса создаются общие книги с ценами. Каждый тест меняет данные, в конце теста все изменения отменяются, и следующий тест снова видит исходное состояние.\n\nВходные данные:\nВ первой строке — общие книги через пробел в виде «название=цена» (от 1 до 10) или знак «-», если общих книг нет. Во второй — целое число тестов n (от 1 до 20). В каждой из следующих n строк — имя теста и команды через пробел: «set:название=цена» (создать или изменить), «del:название» (удалить, если есть) или «count» (записать число книг).\n\nВыходные данные:\nДля каждого теста — строка «имя: » и далее через пробел ответы команд count, затем знак «|» и сумма всех цен в конце теста. Ответы count и знак разделены пробелом, например «test_a: 2 3 | 900». Если команд count не было — «test_a: | 900».",
    "lang": "python",
    "starter": "",
    "solution": "shared = {}\nfor pair in input().split():\n    if pair != \"-\":\n        title, price = pair.split(\"=\")\n        shared[title] = int(price)\nfor _ in range(int(input())):\n    name, *commands = input().split()\n    data = dict(shared)\n    answers = []\n    for command in commands:\n        if command == \"count\":\n            answers.append(str(len(data)))\n            continue\n        action, value = command.split(\":\")\n        if action == \"set\":\n            title, price = value.split(\"=\")\n            data[title] = int(price)\n        else:\n            data.pop(value, None)\n    print(\" \".join([name + \":\", *answers, \"|\", str(sum(data.values()))]))",
    "method": "Копия словаря играет роль транзакции: тест меняет копию, а общие данные остаются прежними. Если работать с самим словарём shared, результат теста зависел бы от порядка запуска. Такие ошибки очень трудно искать.",
    "tests": [
     {
      "input": "dune=700 solaris=500\n3\ntest_add set:it=300 count\ntest_count count\ntest_sale set:dune=100 del:solaris count",
      "expected": "test_add: 3 | 1500\ntest_count: 2 | 1200\ntest_sale: 1 | 100"
     },
     {
      "input": "-\n2\ntest_empty count set:a=5 count\ntest_again count",
      "expected": "test_empty: 0 1 | 5\ntest_again: 0 | 0"
     },
     {
      "input": "a=1\n1\ntest_x del:b",
      "expected": "test_x: | 1"
     }
    ]
   },
   {
    "q": "Напишите тесты страницы со списком авторов. Адрес называется library:author_list, страница показывает имена всех авторов.\n\nЧто нужно написать:\nКласс AuthorListTests на основе TestCase. Метод setUpTestData создаёт автора с именем Лем. Тест test_list открывает страницу клиентом через reverse, проверяет код 200 и то, что на странице есть текст Лем.",
    "lang": "text",
    "starter": "from django.test import TestCase\nfrom django.urls import reverse\nfrom .models import Author",
    "solution": "from django.test import TestCase\nfrom django.urls import reverse\nfrom .models import Author\n\n\nclass AuthorListTests(TestCase):\n    @classmethod\n    def setUpTestData(cls):\n        cls.author = Author.objects.create(name=\"Лем\")\n\n    def test_list(self):\n        response = self.client.get(reverse(\"library:author_list\"))\n        self.assertEqual(response.status_code, 200)\n        self.assertContains(response, \"Лем\")",
    "method": "assertContains сам проверяет, что код равен 200, но отдельная проверка делает ошибку понятнее. Метод setUpTestData обязательно помечают classmethod, иначе тесты упадут ещё до запуска. Имя теста начинается с test, иначе Django его не найдёт.",
    "tests": [
     {
      "check": "has(/class\\s+AuthorListTests\\s*\\(\\s*(\\w+\\.)?TestCase\\s*\\)\\s*:/) && has(/@classmethod\\s*\\n\\s*def\\s+setUpTestData\\s*\\(\\s*cls\\s*\\)[^:]*:[\\s\\S]*Author\\.objects\\.(create|get_or_create)\\(\\s*name\\s*=\\s*[\"']Лем[\"']/)",
      "label": "Класс и подготовка данных"
     },
     {
      "check": "has(/def\\s+test_list\\s*\\(\\s*self\\s*\\)[\\s\\S]*self\\.client\\.get\\(\\s*(reverse\\(\\s*[\"']library:author_list[\"']\\s*\\)|\\w+\\s*\\))/) && has(/reverse\\(\\s*[\"']library:author_list[\"']\\s*\\)/)",
      "label": "Страница открыта клиентом через reverse"
     },
     {
      "check": "(has(/assertEqual\\(\\s*\\w+\\.status_code\\s*,\\s*200\\s*\\)/) || has(/assertEqual\\(\\s*200\\s*,\\s*\\w+\\.status_code\\s*\\)/) || has(/assertContains\\([^)]*status_code\\s*=\\s*200/)) && has(/assertContains\\(\\s*\\w+\\s*,\\s*[\"']Лем[\"']/)",
      "label": "Проверены код и текст"
     }
    ]
   },
   {
    "q": "Напишите фабрику книг. Номер n начинается с 1 и растёт с каждой созданной книгой. По умолчанию название — «Книга n», автор — «Автор n», цена — 500. Указанные поля заменяют значения по умолчанию.\n\nВходные данные:\nВ первой строке — целое число команд k (от 1 до 30). Каждая команда — одна строка: «one» или «batch число», а затем через пробел пары «поле=значение» (может не быть). Поля: title, author, price. Число — от 1 до 5. Значения без пробелов. Цена — целое число.\n\nВыходные данные:\nПо строке на каждую созданную книгу: «название | автор | цена». В конце — строка «авторов: X», где X — число разных имён авторов.",
    "lang": "python",
    "starter": "",
    "solution": "from itertools import count\n\nnumbers = count(1)\n\n\ndef make_book(**fields):\n    n = next(numbers)\n    return {\"title\": f\"Книга {n}\", \"author\": f\"Автор {n}\", \"price\": 500, **fields}\n\n\nbooks = []\nfor _ in range(int(input())):\n    command, *parts = input().split()\n    amount = int(parts.pop(0)) if command == \"batch\" else 1\n    fields = dict(part.split(\"=\", 1) for part in parts)\n    books += [make_book(**fields) for _ in range(amount)]\nfor book in books:\n    print(f\"{book['title']} | {book['author']} | {book['price']}\")\nprint(\"авторов:\", len({book[\"author\"] for book in books}))",
    "method": "Распаковка словарей слева направо: сначала значения по умолчанию, потом поля теста, поэтому последние побеждают. Счётчик растёт и тогда, когда название задано явно. Уникальные значения по умолчанию спасают от ошибок в полях с unique=True.",
    "tests": [
     {
      "input": "3\none title=Дюна\nbatch 2 author=Лем\none",
      "expected": "Дюна | Автор 1 | 500\nКнига 2 | Лем | 500\nКнига 3 | Лем | 500\nКнига 4 | Автор 4 | 500\nавторов: 3"
     },
     {
      "input": "1\none price=0",
      "expected": "Книга 1 | Автор 1 | 0\nавторов: 1"
     },
     {
      "input": "2\nbatch 3 title=Том price=90 author=Лем\nbatch 1",
      "expected": "Том | Лем | 90\nТом | Лем | 90\nТом | Лем | 90\nКнига 4 | Автор 4 | 500\nавторов: 2"
     }
    ]
   },
   {
    "q": "Запустите тесты тремя способами.\n\nЧто нужно написать:\nТри команды, каждая с новой строки: 1) только тесты класса BookCreateTests из файла library/tests.py; 2) все тесты, остановиться на первой ошибке и не удалять тестовую базу; 3) все тесты параллельно в 4 процесса.",
    "lang": "bash",
    "starter": "python manage.py test",
    "solution": "python manage.py test library.tests.BookCreateTests\npython manage.py test --failfast --keepdb\npython manage.py test --parallel 4",
    "method": "Путь к классу пишется через точки, как при импорте, и без .py. Один тест запускают так же: library.tests.BookCreateTests.test_guest_goes_to_login. С флагом --parallel у каждого процесса своя копия тестовой базы.",
    "tests": [
     {
      "check": "cmds.some(c => /manage\\.py test\\b/.test(c.text) && c.words.some(w => /^library\\.tests\\.BookCreateTests$/.test(w)) || (/manage\\.py test\\b/.test(c.text) && /(-k[= ]?|--k[= ]?)BookCreateTests\\b/.test(c.text)))",
      "label": "Запущен один класс"
     },
     {
      "check": "cmds.some(c => /manage\\.py test\\b/.test(c.text) && c.words.includes(\"--failfast\") && c.words.includes(\"--keepdb\"))",
      "label": "Остановка на первой ошибке и сохранение базы"
     },
     {
      "check": "cmds.some(c => /manage\\.py test\\b/.test(c.text) && /--parallel[= ]4(\\s|$)/.test(c.text))",
      "label": "Четыре процесса"
     }
    ]
   },
   {
    "q": "Напишите тесты доступа к странице добавления отзыва. Адрес называется library:review_create. Гость должен попасть на вход: accounts:login с параметром next. Вошедший пользователь отправляет поле text со значением «Отлично», после чего в базе есть один отзыв с этим текстом, и его автор (поле author) — этот пользователь.\n\nЧто нужно написать:\nКласс ReviewCreateTests на основе TestCase с двумя тестами: test_guest и test_user. Пользователь уже создан как self.user, адрес лежит в self.url. Используйте assertRedirects, force_login и проверку через Review.objects.get().",
    "lang": "text",
    "starter": "class ReviewCreateTests(TestCase):\n    @classmethod\n    def setUpTestData(cls):\n        cls.user = get_user_model().objects.create_user(\"anna\")\n        cls.url = reverse(\"library:review_create\")",
    "solution": "class ReviewCreateTests(TestCase):\n    @classmethod\n    def setUpTestData(cls):\n        cls.user = get_user_model().objects.create_user(\"anna\")\n        cls.url = reverse(\"library:review_create\")\n\n    def test_guest(self):\n        response = self.client.get(self.url)\n        self.assertRedirects(response, f\"{reverse('accounts:login')}?next={self.url}\")\n\n    def test_user(self):\n        self.client.force_login(self.user)\n        self.client.post(self.url, {\"text\": \"Отлично\"})\n        review = Review.objects.get()\n        self.assertEqual(review.text, \"Отлично\")\n        self.assertEqual(review.author, self.user)",
    "method": "Вызов get() без условий заодно проверяет, что запись ровно одна: если их ноль или две, будет ошибка. Проверка автора ловит частую беду — владельца, взятого из формы. force_login не тратит время на пароль.",
    "tests": [
     {
      "check": "has(/def\\s+test_guest\\s*\\(\\s*self\\s*\\)[\\s\\S]*self\\.client\\.(get|post)\\(\\s*self\\.url[\\s\\S]*assertRedirects\\(/) && has(/accounts:login|\\/accounts\\/login\\//) && has(/next[\"']?\\s*[=:]/)",
      "label": "Гость отправлен на вход с next"
     },
     {
      "check": "has(/self\\.client\\.force_login\\(\\s*self\\.user\\s*\\)[\\s\\S]*self\\.client\\.post\\(\\s*self\\.url\\s*,\\s*(data\\s*=\\s*)?(\\w+|\\{\\s*[\"']text[\"']\\s*:\\s*[\"']Отлично[\"']\\s*,?\\s*\\})/) && has(/[\"']text[\"']\\s*:\\s*[\"']Отлично[\"']/)",
      "label": "Вход и отправка отзыва"
     },
     {
      "check": "has(/Review\\.objects\\.(get|first|last)\\(/) && has(/assertEqual\\((?=[^\\n]*\\.text\\b)(?=[^\\n]*[\"']Отлично[\"'])/) && has(/assertEqual\\((?=[^\\n]*\\.author)(?=[^\\n]*self\\.user\\b)/)",
      "label": "В базе верный отзыв"
     }
    ]
   },
   {
    "q": "Напишите свой assertNumQueries — класс NumQueries для блока with. При входе он запоминает длину журнала запросов, при выходе сравнивает число новых запросов с ожидаемым. Если числа разные, бросает AssertionError с текстом «X != Y: » и списком новых запросов через «; ». Если внутри блока случилась своя ошибка, её нельзя прятать и подменять.\n\nВходные данные:\nВ первой строке — целое число проверок n (от 1 до 20). Каждая проверка — строка: ожидаемое число запросов, затем через пробел имена запросов (может не быть). Имя boom означает, что в этом месте код падает с ошибкой.\n\nВыходные данные:\nДля каждой проверки — «ok», «ошибка: текст AssertionError» или «сбой: boom».",
    "lang": "python",
    "starter": "log = []\n\n\ndef query(name):\n    if name == \"boom\":\n        raise RuntimeError(\"boom\")\n    log.append(name)\n\n\nclass NumQueries:\n    def __init__(self, expected):\n        self.expected = expected",
    "solution": "log = []\n\n\ndef query(name):\n    if name == \"boom\":\n        raise RuntimeError(\"boom\")\n    log.append(name)\n\n\nclass NumQueries:\n    def __init__(self, expected):\n        self.expected = expected\n\n    def __enter__(self):\n        self.start = len(log)\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        if exc_type is not None:\n            return\n        new = log[self.start:]\n        if len(new) != self.expected:\n            raise AssertionError(f\"{len(new)} != {self.expected}: \" + \"; \".join(new))\n\n\nfor _ in range(int(input())):\n    expected, *names = input().split()\n    try:\n        with NumQueries(int(expected)):\n            for name in names:\n                query(name)\n        print(\"ok\")\n    except AssertionError as error:\n        print(\"ошибка:\", error)\n    except RuntimeError as error:\n        print(\"сбой:\", error)",
    "method": "Журнал общий, поэтому сравниваем не всю длину, а только прирост. Если в блоке уже была ошибка, сразу выходим: метод вернёт None, и она полетит дальше. Иначе сообщение о числе запросов скрыло бы настоящую причину.",
    "tests": [
     {
      "input": "3\n2 count books\n1 books author author\n0",
      "expected": "ok\nошибка: 3 != 1: books; author; author\nok"
     },
     {
      "input": "2\n5 books boom tags\n1 tags",
      "expected": "сбой: boom\nok"
     },
     {
      "input": "1\n2 books",
      "expected": "ошибка: 1 != 2: books"
     }
    ]
   },
   {
    "q": "Смоделируйте transaction.on_commit. Если транзакции нет, действие выполняется сразу. Внутри транзакции действия копятся и выполняются при подтверждении самой внешней. При отмене вложенной транзакции пропадают действия, добавленные внутри неё; при отмене внешней — все.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 50). Каждая команда — одна строка: «begin», «commit», «rollback» или «on_commit имя». Команды commit и rollback встречаются только внутри транзакции. В конце все транзакции закрыты.\n\nВыходные данные:\nИмена действий в порядке выполнения, по одному на строке. Если ни одно не выполнено — «ничего».",
    "lang": "python",
    "starter": "",
    "solution": "stack = []\ndone = []\nfor _ in range(int(input())):\n    command, *name = input().split()\n    if command == \"begin\":\n        stack.append([])\n    elif command == \"on_commit\":\n        if stack:\n            stack[-1].append(name[0])\n        else:\n            done.append(name[0])\n    elif command == \"rollback\":\n        stack.pop()\n    else:\n        finished = stack.pop()\n        if stack:\n            stack[-1].extend(finished)\n        else:\n            done.extend(finished)\nprint(\"\\n\".join(done) or \"ничего\")",
    "method": "Каждый уровень стека хранит свои действия. Подтверждение вложенной транзакции ничего не запускает, а передаёт действия наружу. В TestCase есть ещё один внешний уровень, который всегда отменяется, — поэтому без captureOnCommitCallbacks письма из on_commit в тестах не появляются.",
    "tests": [
     {
      "input": "5\nbegin\non_commit mail\non_commit sms\ncommit\non_commit log",
      "expected": "mail\nsms\nlog"
     },
     {
      "input": "7\nbegin\non_commit a\nbegin\non_commit b\nrollback\non_commit c\ncommit",
      "expected": "a\nc"
     },
     {
      "input": "6\nbegin\nbegin\non_commit a\ncommit\non_commit b\nrollback",
      "expected": "ничего"
     }
    ]
   },
   {
    "q": "Найдите пробелы в тестах доступа. Каждую закрытую страницу нужно проверить для трёх посетителей: guest (гость), other (чужой), owner (владелец). Страницу со словом public достаточно проверить для guest. Ещё нужно найти тесты, где полученный код не совпал с ожидаемым.\n\nВходные данные:\nВ первой строке — целое число страниц p (от 1 до 20). В каждой из следующих p строк — имя страницы и вид через пробел: private или public. Затем строка с целым числом тестов t (от 0 до 60). В каждой из следующих t строк — страница, посетитель, ожидаемый код и полученный код через пробел. Страницы в тестах всегда из списка.\n\nВыходные данные:\nСначала для каждого несовпадения в порядке тестов: «дыра: страница посетитель 200 вместо 403» (сначала полученный код, потом ожидаемый). Затем для каждой страницы в порядке ввода, если есть пробелы: «нет теста: страница посетители» — посетители через пробел в порядке guest, other, owner. Если писать нечего — «всё проверено».",
    "lang": "python",
    "starter": "",
    "solution": "pages = {}\nfor _ in range(int(input())):\n    name, kind = input().split()\n    pages[name] = [\"guest\"] if kind == \"public\" else [\"guest\", \"other\", \"owner\"]\nchecked = set()\nreport = []\nfor _ in range(int(input())):\n    page, who, expected, actual = input().split()\n    checked.add((page, who))\n    if expected != actual:\n        report.append(f\"дыра: {page} {who} {actual} вместо {expected}\")\nfor page, needed in pages.items():\n    missing = [who for who in needed if (page, who) not in checked]\n    if missing:\n        report.append(f\"нет теста: {page} {' '.join(missing)}\")\nprint(\"\\n\".join(report) or \"всё проверено\")",
    "method": "Чаще всего забывают посетителя other: вошёл, но страница чужая. Именно здесь прячутся дыры, когда по номеру в адресе открывается чужой заказ. В настоящих тестах такую таблицу удобно записать через parametrize или subTest.",
    "tests": [
     {
      "input": "2\nedit private\nlist public\n4\nedit guest 302 302\nedit other 404 200\nedit owner 200 200\nlist guest 200 200",
      "expected": "дыра: edit other 200 вместо 404"
     },
     {
      "input": "2\nedit private\ndelete private\n2\nedit owner 200 200\ndelete guest 302 302",
      "expected": "нет теста: edit guest other\nнет теста: delete other owner"
     },
     {
      "input": "1\nabout public\n1\nabout guest 200 200",
      "expected": "всё проверено"
     }
    ]
   },
   {
    "q": "Перепишите проверку доступа на pytest-django. Гость открывает страницы библиотеки: library:book_list отвечает 200, library:book_create отвечает 302.\n\nЧто нужно написать:\nОдну функцию test_guest_access с меткой базы данных и параметризацией по имени адреса и коду. Функция получает фикстуру client, открывает страницу через reverse и сравнивает status_code с помощью assert.",
    "lang": "text",
    "starter": "import pytest\nfrom django.urls import reverse",
    "solution": "import pytest\nfrom django.urls import reverse\n\n\n@pytest.mark.django_db\n@pytest.mark.parametrize(\"name, code\", [\n    (\"library:book_list\", 200),\n    (\"library:book_create\", 302),\n])\ndef test_guest_access(client, name, code):\n    assert client.get(reverse(name)).status_code == code",
    "method": "Параметризация превращает одну функцию в два независимых теста: если сломается второй, первый всё равно покажет результат. Без метки django_db список книг не сможет обратиться к базе. Фикстура client — тот же клиент Django, каждый раз новый.",
    "tests": [
     {
      "check": "has(/@pytest\\.mark\\.django_db/) || has(/pytestmark\\s*=\\s*\\[?[^\\n]*pytest\\.mark\\.django_db/) || has(/def\\s+test_guest_access\\s*\\([^)]*\\bdb\\b/)",
      "label": "Есть метка django_db"
     },
     {
      "check": "has(/@pytest\\.mark\\.parametrize\\((?=[\\s\\S]*[\"'](library:)?book_list[\"']\\s*,\\s*200)(?=[\\s\\S]*[\"'](library:)?book_create[\"']\\s*,\\s*302)[\\s\\S]*def\\s+test_guest_access\\s*\\([^)]*\\bclient\\b/) && has(/library:/)",
      "label": "Параметризация с двумя страницами"
     },
     {
      "check": "has(/client\\.get\\(\\s*(reverse\\(|\\w+\\s*\\))/) && has(/reverse\\(/) && has(/assert\\s+[^\\n]*status_code\\s*==\\s*\\w+|assert\\s+\\w+\\s*==\\s*[^\\n]*status_code/)",
      "label": "Страница открыта и код проверен"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что будет с вашей рабочей базой после `python manage.py test`?",
    "o": [
     "Тестовые записи останутся в ней до очистки",
     "Ничего: тесты создают отдельную базу",
     "Она будет пересоздана по миграциям",
     "Все изменения в ней отменит транзакция"
    ],
    "a": 1,
    "e": "Django создаёт базу с приставкой test_ и удаляет её в конце."
   },
   {
    "q": "Почему книга, созданная в одном тесте `TestCase`, не видна в другом?",
    "o": [
     "Каждый тест получает новую базу с миграциями",
     "Тест идёт в транзакции, которая отменяется",
     "Django удаляет записи методом `delete()`",
     "Тесты запускаются в разных процессах"
    ],
    "a": 1,
    "e": "Откат транзакции намного быстрее, чем очистка таблиц."
   },
   {
    "q": "Чем `setUpTestData` лучше `setUp` для общих записей?",
    "o": [
     "Он работает в классах без доступа к базе",
     "Данные создаются один раз на класс",
     "Данные из него сохраняются между классами",
     "Его не нужно помечать как `classmethod`"
    ],
    "a": 1,
    "e": "Чем больше тестов в классе, тем заметнее выигрыш во времени."
   },
   {
    "q": "Форму отправили с ошибкой. Какой код вернёт обычный `CreateView`?",
    "o": [
     "200",
     "302",
     "400",
     "422"
    ],
    "a": 0,
    "e": "Страница просто показывается снова с сообщениями. Поэтому проверяют ошибки формы и базу."
   },
   {
    "q": "Тест проверяет только `status_code == 302` после отправки формы. Чего не хватает?",
    "o": [
     "Проверки заголовка `Content-Type`",
     "Проверки, что открылся файл шаблона",
     "Вызова `self.client.logout()` в конце",
     "Проверки самой записи в базе"
    ],
    "a": 3,
    "e": "Код 302 бывает и при перенаправлении на страницу входа."
   },
   {
    "q": "Зачем нужен `client.force_login(user)`?",
    "o": [
     "Он входит без пароля и экономит время на хеше",
     "Он выдаёт пользователю права администратора",
     "Он проверяет пароль по всем правилам",
     "Он отключает проверку доступа в представлениях"
    ],
    "a": 0,
    "e": "Проверка пароля нарочно медленная, в сотне тестов это заметно."
   },
   {
    "q": "Тест на `assertNumQueries` проходит с одной книгой, но на сайте есть N+1. Почему?",
    "o": [
     "`assertNumQueries` не считает запросы из шаблона",
     "Клиент тестов загружает связи заранее",
     "С одной книгой лишний запрос всего один",
     "В тестовой базе запросы объединяются в один"
    ],
    "a": 2,
    "e": "Создавайте несколько записей с разными связанными объектами."
   },
   {
    "q": "Письмо отправляется через `transaction.on_commit`, но в `TestCase` список `mail.outbox` пуст. Что делать?",
    "o": [
     "Указать в тесте настоящий почтовый сервер",
     "Обернуть код в `captureOnCommitCallbacks(execute=True)`",
     "Вызвать `transaction.commit()` внутри теста",
     "Поставить `DEBUG=True` через `override_settings`"
    ],
    "a": 1,
    "e": "Транзакция TestCase никогда не подтверждается, поэтому действия надо запустить явно."
   },
   {
    "q": "Что делает `factory.SubFactory(AuthorFactory)`?",
    "o": [
     "Наследует поля из другой фабрики",
     "Создаёт десять авторов для каждой книги",
     "Создаёт связанного автора, если его не передали",
     "Берёт случайного автора из базы"
    ],
    "a": 2,
    "e": "Так тест книги не обязан заботиться об авторе."
   },
   {
    "q": "Тест в pytest-django упал с «Database access not allowed». Как исправить?",
    "o": [
     "Поставить метку `@pytest.mark.django_db`",
     "Запустить `migrate` перед тестами",
     "Добавить базу в `INSTALLED_APPS`",
     "Переименовать файл в `tests.py`"
    ],
    "a": 0,
    "e": "По умолчанию доступ к базе закрыт, его открывают меткой или фикстурой db."
   }
  ]
 },
 {
  "id": "dj-4-1",
  "body": "## Зачем нужен Django REST Framework\nДо сих пор Django отвечал готовыми HTML-страницами. Мобильному приложению, программе на другом сервере или странице на JavaScript нужна не вёрстка, а данные в JSON. Такой набор адресов называют **API** — вы уже строили его на Flask и FastAPI.\n\nНа чистом Django хватило бы `JsonResponse`, но превращать модели в словари, проверять JSON, права и делить список на страницы пришлось бы самим. **Django REST Framework**, сокращённо **DRF**, делает всё это, опираясь на знакомые модели, права и тесты.\n\nСтавим в виртуальное окружение проекта:\n```bash\npython -m pip install djangorestframework\n```\nИ подключаем в настройках:\n```python\n# config/settings.py\nINSTALLED_APPS += [\"rest_framework\"]\n```\nПакет называется `djangorestframework`, а приложение — `rest_framework`. В своём проекте удобнее дописать строку прямо в список `INSTALLED_APPS`.\n\n### На чём учимся\nВо всех уроках раздела — приложение `blog` с такими моделями (импорты опущены):\n```text\nCategory   name\nTag        name\nPost       title, body, author → User, category → Category (можно пусто),\n           tags ↔ Tag, published, created_at\nComment    post → Post (related_name=\"comments\"), name, text\n```\nВ базе три поста: «Списки» и «Черновик» пользователя vera, «Индексы» пользователя oleg. Язык проекта — `LANGUAGE_CODE = \"ru\"`, поэтому ошибки будут по-русски. Примеры с пометкой `manage.py shell` запускайте в оболочке Django: модели она импортирует сама.\n\n## Что такое сериализатор\n**Сериализатор** (serializer) — переводчик между объектами Python и простыми данными, которые можно записать в JSON. Он работает в обе стороны:\n- **наружу**: объект модели → словарь. Это сериализация;\n- **внутрь**: словарь из запроса → проверка → чистые данные → объект в базе. Это десериализация.\n\nРоль та же, что у Pydantic в FastAPI, а устройство — как у формы Django: поля, `is_valid()`, методы проверки, `save()`. Только вместо HTML он понимает словари.\n\nНачнём с обычного `Serializer`, где все поля описаны вручную:\n```python\n# blog/serializers.py\nfrom rest_framework import serializers\nfrom .models import Category, Comment, Post, Tag\n\n\nclass FeedbackSerializer(serializers.Serializer):\n    name = serializers.CharField(max_length=50)\n    email = serializers.EmailField()\n    rating = serializers.IntegerField(min_value=1, max_value=5)\n    text = serializers.CharField(required=False, allow_blank=True)\n```\n```python\n# python manage.py shell\nfrom blog.serializers import FeedbackSerializer\n\ns = FeedbackSerializer(data={\"name\": \"  Ира \", \"email\": \"ira@example.com\", \"rating\": \"5\"})\nprint(s.is_valid())          # True\nprint(s.validated_data)      # {'name': 'Ира', 'email': 'ira@example.com', 'rating': 5}\n\nbad = FeedbackSerializer(data={\"name\": \"\", \"rating\": 9})\nprint(bad.is_valid())        # False\nfor field, messages in bad.errors.items():\n    print(field, [str(m) for m in messages])\n# name ['Это поле не может быть пустым.']\n# email ['Обязательное поле.']\n# rating ['Убедитесь, что это значение меньше либо равно 5.']\n```\nЧто здесь важно:\n- данные клиента передают параметром `data=`;\n- сначала `is_valid()`, потом `validated_data`. Без проверки DRF остановит программу с ошибкой;\n- в `validated_data` лежат уже **чистые** значения: пробелы по краям убраны, строка `\"5\"` стала числом `5`;\n- ошибки собраны сразу по всем полям, а не только первая;\n- лишние ключи молча пропускаются: в `validated_data` их не будет.\n\n### Главные настройки поля\n- `required=False` — ключ можно не присылать. По умолчанию поле обязательно;\n- `allow_blank=True` — разрешена пустая строка, `allow_null=True` — разрешён `null`;\n- `default=...` — значение, если ключа нет; поле сразу становится необязательным;\n- `read_only=True` — поле только отдаём. Если клиент его пришлёт, значение будет пропущено;\n- `write_only=True` — поле только принимаем и никогда не показываем. Так описывают пароль;\n- `source=\"...\"` — откуда брать значение, если имя в API отличается от имени в модели.\n\n> Не путайте `required`, `allow_blank` и `allow_null`: это три разных случая — «ключа нет», «строка пустая» и «прислали null».\n\n## ModelSerializer\n`ModelSerializer` строит поля сам, как `ModelForm`:\n```python\n# blog/serializers.py\nclass CategorySerializer(serializers.ModelSerializer):\n    class Meta:\n        model = Category\n        fields = [\"id\", \"name\"]\n```\nПосмотреть, что получилось, можно через `repr` — это лучший способ разобраться в чужом сериализаторе:\n```python\n# python manage.py shell\nfrom blog.serializers import CategorySerializer\n\nprint(repr(CategorySerializer()))\n# CategorySerializer():\n#     id = BigIntegerField(label='ID', read_only=True)\n#     name = CharField(label='Название', max_length=50, validators=[<UniqueValidator(queryset=Category.objects.all())>])\n```\nДлина взята из модели, первичный ключ доступен только для чтения, а из `unique=True` получилась проверка на повтор.\n\nТеперь запись. `save()` создаёт объект, если передали только `data`, и обновляет, если первым аргументом передали готовый объект:\n```python\n# python manage.py shell\nfrom blog.serializers import CategorySerializer\n\ns = CategorySerializer(data={\"name\": \"Сети\"})\ns.is_valid(raise_exception=True)\ncategory = s.save()                       # внутри вызван create()\nprint(category.pk, s.data)                # 3 {'id': 3, 'name': 'Сети'}\n\ns = CategorySerializer(category, data={\"name\": \"Сети и веб\"})\ns.is_valid(raise_exception=True)\nprint(s.save().name)                      # Сети и веб\n\nprint(CategorySerializer(Category.objects.all(), many=True).data)\n# [{'id': 1, 'name': 'Python'}, {'id': 2, 'name': 'Базы данных'}, {'id': 3, 'name': 'Сети и веб'}]\n```\n- `raise_exception=True` вместо `False` бросает исключение. Внутри представления DRF сам превратит его в ответ с кодом `400`;\n- `many=True` — признак списка. Без него сериализатор будет искать поле `name` у самого списка и упадёт;\n- `partial=True` разрешает прислать только часть полей. Так работает метод `PATCH`.\n\n### Всегда перечисляйте поля\nПисать `fields = \"__all__\"` удобно, но рискованно. Завтра в модель добавят служебное поле, и оно само попадёт в API. Например, `\"__all__\"` для модели пользователя отдаст хеш пароля. Перечисляйте поля явно.\n\nЕщё одна опасность — поля, которые клиент менять не должен. Если в `fields` есть обычное поле `author`, любой запишет пост от чужого имени. Закройте его:\n```python\n# blog/serializers.py\nclass PostWriteSerializer(serializers.ModelSerializer):\n    class Meta:\n        model = Post\n        fields = [\"id\", \"title\", \"body\", \"category\", \"author\", \"created_at\"]\n        read_only_fields = [\"author\", \"created_at\"]\n        extra_kwargs = {\"body\": {\"min_length\": 10}}\n```\n`read_only_fields` запрещает запись, `extra_kwargs` добавляет настройки, не переписывая поле целиком. Автора передают из кода, именованным аргументом `save()`:\n```python\n# python manage.py shell\nfrom blog.serializers import PostWriteSerializer\n\noleg = User.objects.get(username=\"oleg\")\ns = PostWriteSerializer(data={\"title\": \"Кортежи\", \"body\": \"Кортеж нельзя изменить.\", \"author\": 1})\ns.is_valid(raise_exception=True)\nprint(\"author\" in s.validated_data)       # False\npost = s.save(author=oleg)\nprint(post.author.username)               # oleg\n```\nКлиент прислал `author: 1`, но сериализатор это пропустил, а настоящий автор пришёл из кода.\n\n## Своя проверка\nЕсть три уровня, и срабатывают они по порядку:\n- **поле**: тип, длина, границы и функции из `validators=[...]`;\n- **метод `validate_<поле>`**: правило для одного поля. Получает значение и **обязан вернуть** его;\n- **метод `validate`**: правило для нескольких полей сразу. Получает словарь и возвращает словарь.\n\n```python\n# blog/serializers.py\ndef no_shouting(value):\n    if value.isupper():\n        raise serializers.ValidationError(\"Не пишите одними заглавными.\")\n\n\nclass EventSerializer(serializers.Serializer):\n    title = serializers.CharField(max_length=40, validators=[no_shouting])\n    start = serializers.DateField()\n    end = serializers.DateField()\n\n    def validate_title(self, value):\n        if \"спам\" in value.lower():\n            raise serializers.ValidationError(\"Запрещённое слово.\")\n        return value\n\n    def validate(self, data):\n        if data[\"end\"] < data[\"start\"]:\n            raise serializers.ValidationError(\"Конец раньше начала.\")\n        return data\n```\n```python\n# python manage.py shell\nfrom blog.serializers import EventSerializer\n\ndef errors(**data):\n    s = EventSerializer(data=data)\n    s.is_valid()\n    return {field: [str(m) for m in messages] for field, messages in s.errors.items()}\n\nprint(errors(title=\"ВСТРЕЧА\", start=\"2026-05-01\", end=\"2026-05-02\"))\n# {'title': ['Не пишите одними заглавными.']}\nprint(errors(title=\"Встреча\", start=\"2026-05-03\", end=\"2026-05-02\"))\n# {'non_field_errors': ['Конец раньше начала.']}\nprint(errors(title=\"Купи спам\", start=\"2026-05-03\", end=\"2026-05-02\"))\n# {'title': ['Запрещённое слово.']}\n```\nОбщие ошибки попадают под ключ `non_field_errors`. В последнем примере сообщения про даты нет: `validate` вызывается, **только если все поля прошли проверку**. Поэтому внутри можно смело брать `data[\"end\"]`.\n\nИсключение — `partial=True`: ключа может не быть. Тогда пишут `data.get(\"end\", self.instance.end)`: новое значение, а если его нет — старое из объекта.\n\n## Вычисляемые поля\nИногда в ответе нужно то, чего в модели нет. Есть два способа.\n\n**Через `source`.** Точка ведёт по связи, можно назвать и метод или свойство модели без аргументов:\n```python\n# blog/serializers.py\nclass PostListSerializer(serializers.ModelSerializer):\n    author = serializers.CharField(source=\"author.username\", read_only=True)\n    category = serializers.StringRelatedField()\n    minutes = serializers.SerializerMethodField()\n\n    class Meta:\n        model = Post\n        fields = [\"id\", \"title\", \"author\", \"category\", \"minutes\"]\n\n    def get_minutes(self, post):\n        return max(1, len(post.body.split()) // 200)\n```\n**Через `SerializerMethodField`.** DRF вызовет метод `get_<имя поля>` и передаст ему объект. Такое поле всегда только для чтения.\n```python\n# python manage.py shell\nfrom blog.serializers import PostListSerializer\n\nprint(PostListSerializer(Post.objects.get(title=\"Списки\")).data)\n# {'id': 1, 'title': 'Списки', 'author': 'vera', 'category': 'Python', 'minutes': 1}\n```\n`StringRelatedField` выводит связанный объект через его `__str__`. Если нужно знать, кто спрашивает, в методе доступен `self.context[\"request\"]`: представления DRF передают запрос сами.\n\n> Не делайте в `get_...` запросов к базе: для списка из 100 постов это 100 лишних запросов. Считайте заранее через `annotate`.\n\n## Вложенные сериализаторы\nПо умолчанию связь показывается числом — ключом связанного объекта (`PrimaryKeyRelatedField`). Часто клиенту удобнее сразу получить весь объект. Тогда один сериализатор ставят полем другого:\n```python\n# blog/serializers.py\nclass CommentSerializer(serializers.ModelSerializer):\n    class Meta:\n        model = Comment\n        fields = [\"id\", \"name\", \"text\"]\n\n\nclass PostDetailSerializer(serializers.ModelSerializer):\n    category = CategorySerializer(read_only=True)\n    comments = CommentSerializer(many=True, read_only=True)\n\n    class Meta:\n        model = Post\n        fields = [\"id\", \"title\", \"category\", \"comments\"]\n```\n```python\n# python manage.py shell\nfrom blog.serializers import PostDetailSerializer\n\nprint(PostDetailSerializer(Post.objects.get(title=\"Списки\")).data)\n# {'id': 1, 'title': 'Списки', 'category': {'id': 1, 'name': 'Python'},\n#  'comments': [{'id': 1, 'name': 'Ира', 'text': 'Спасибо!'},\n#               {'id': 2, 'name': 'Олег', 'text': 'Понятно'}]}\n```\nИмя `comments` — это `related_name` из модели. Если имя поля не совпадает с именем связи, укажите `source`.\n\n### Проблема N+1\nВложенность сама ходит по связям, поэтому список легко превращается в лавину запросов. Лекарство вы знаете: `select_related` и `prefetch_related`.\n```python\n# python manage.py shell\nfrom django.db import connection\nfrom django.test.utils import CaptureQueriesContext\nfrom blog.serializers import PostDetailSerializer\n\ndef count(queryset):\n    with CaptureQueriesContext(connection) as queries:\n        PostDetailSerializer(queryset, many=True).data\n    return len(queries)\n\nprint(count(Post.objects.all()))                       # 7\nprint(count(Post.objects.select_related(\"category\")\n                        .prefetch_related(\"comments\")))   # 2\n```\nПервый вариант: один запрос за постами и по два на каждый из трёх постов. Второй всегда обходится двумя запросами, сколько бы ни было постов.\n\n### Запись вложенных данных\nЧитать вложенное DRF умеет сам, а записывать — нет. Если убрать `read_only=True` и вызвать `save()`, он остановится с сообщением «The `.create()` method does not support writable nested fields by default». Решать, что делать со связанными объектами, должны вы, в своём `create`:\n```python\n# blog/serializers.py\nfrom django.db import transaction\n\n\nclass PostWithCommentsSerializer(serializers.ModelSerializer):\n    comments = CommentSerializer(many=True)\n\n    class Meta:\n        model = Post\n        fields = [\"id\", \"title\", \"body\", \"comments\"]\n\n    @transaction.atomic\n    def create(self, validated_data):\n        comments = validated_data.pop(\"comments\")\n        post = Post.objects.create(**validated_data)\n        Comment.objects.bulk_create([Comment(post=post, **item) for item in comments])\n        return post\n```\n```python\n# python manage.py shell\nfrom blog.serializers import PostWithCommentsSerializer\n\nvera = User.objects.get(username=\"vera\")\ns = PostWithCommentsSerializer(data={\n    \"title\": \"Множества\", \"body\": \"Без повторов.\",\n    \"comments\": [{\"name\": \"Ира\", \"text\": \"Коротко\"}, {\"name\": \"Олег\"}],\n})\nprint(s.is_valid(), s.errors[\"comments\"][1][\"text\"][0])      # False Обязательное поле.\n\ns = PostWithCommentsSerializer(data={\n    \"title\": \"Множества\", \"body\": \"Без повторов.\",\n    \"comments\": [{\"name\": \"Ира\", \"text\": \"Коротко\"}],\n})\ns.is_valid(raise_exception=True)\nprint(s.save(author=vera).comments.count())                  # 1\n```\nСначала вынимаем вложенный список через `pop`, иначе `Post.objects.create` получит незнакомое поле. `transaction.atomic` гарантирует «всё или ничего»: не останется поста без комментариев, если второй шаг упадёт. Ошибки вложенного списка хранятся по номеру элемента, считая с нуля: `{\"comments\": {\"1\": {\"text\": [...]}}}`.\n\nЧаще вложенную запись вообще не делают: отдают объект целиком, а принимают только ключ — `\"category\": 2`. Для этого и нужны два сериализатора: один для чтения, другой для записи.\n\n## Типичные ошибки\n- В методе `validate_title` забыли `return value` — в базу запишется `None`.\n- Обратились к `validated_data` без `is_valid()` — `AssertionError`.\n- Забыли `many=True` для списка или QuerySet — `AttributeError`.\n- Объявили поле в классе, но не добавили в `fields` — DRF сообщит об этом ошибкой.\n\n## Итоги\n- Сериализатор переводит объекты в простые данные и проверяет входящие.\n- Порядок работы: `data=` → `is_valid()` → `validated_data` → `save()`.\n- `ModelSerializer` берёт поля из модели. Список `fields` пишите явно, чужое закрывайте `read_only`, секретное — `write_only`.\n- Проверка идёт от поля к `validate_<поле>`, затем к общему `validate`.\n- Вычисляемое — через `source` или `SerializerMethodField`, вложенное — через другой сериализатор и с `prefetch_related`.",
  "tasks": [
   {
    "q": "Сериализатор отдаёт только те поля, которые перечислены в «fields», и именно в этом порядке. Повторите это поведение: возьмите из объекта нужные поля и напечатайте результат в JSON.\n\nВходные данные:\nВ первой строке — имена полей через пробел (от 1 до 10, все они есть в объекте). Во второй строке — объект в формате JSON.\n\nВыходные данные:\nОдна строка — JSON-объект с перечисленными полями в указанном порядке. Формат — как у json.dumps с параметром ensure_ascii=False.",
    "lang": "python",
    "starter": "import json\n\nfields = input().split()\nobj = json.loads(input())",
    "solution": "import json\n\nfields = input().split()\nobj = json.loads(input())\nprint(json.dumps({name: obj[name] for name in fields}, ensure_ascii=False))",
    "method": "Идём по списку полей, а не по объекту: тогда лишние ключи (например, пароль) не попадут в ответ, а порядок будет таким, как в fields. Словарь в Python сохраняет порядок добавления. Именно поэтому поля в сериализаторе перечисляют явно.",
    "tests": [
     {
      "input": "id title\n{\"id\": 1, \"title\": \"Списки\", \"secret\": \"x\"}",
      "expected": "{\"id\": 1, \"title\": \"Списки\"}"
     },
     {
      "input": "title id\n{\"id\": 7, \"title\": \"SQL\", \"views\": 10}",
      "expected": "{\"title\": \"SQL\", \"id\": 7}"
     },
     {
      "input": "username is_active\n{\"id\": 3, \"username\": \"vera\", \"password\": \"hash\", \"is_active\": true}",
      "expected": "{\"username\": \"vera\", \"is_active\": true}"
     }
    ]
   },
   {
    "q": "Есть модель Book с полями title, pages и price. Напишите для неё сериализатор BookSerializer на основе «ModelSerializer»: наружу идут поля id, title и pages. Поле price в API попасть не должно. Импорты уже есть в заготовке.\n\nЧто нужно написать:\nКод класса BookSerializer с вложенным классом Meta, в котором указаны model и fields.",
    "lang": "text",
    "starter": "from rest_framework import serializers\nfrom .models import Book",
    "solution": "from rest_framework import serializers\nfrom .models import Book\n\n\nclass BookSerializer(serializers.ModelSerializer):\n    class Meta:\n        model = Book\n        fields = [\"id\", \"title\", \"pages\"]",
    "method": "ModelSerializer сам построит поля по модели, ему нужны только модель и список имён. Перечисляем поля явно: цена не упомянута, значит, в ответ не попадёт. Вариант с exclude = [\"price\"] сработал бы сегодня, но открыл бы любое поле, добавленное в модель завтра.",
    "tests": [
     {
      "check": "/class\\s+BookSerializer\\s*\\(\\s*(serializers\\.)?ModelSerializer\\s*\\)\\s*:/.test(code)",
      "label": "Класс BookSerializer наследует ModelSerializer"
     },
     {
      "check": "/\\n[ \\t]+class\\s+Meta\\s*(\\(\\s*\\))?\\s*:[\\s\\S]*?\\n[ \\t]+model\\s*=\\s*Book\\b/.test(code)",
      "label": "Внутри есть class Meta с моделью Book"
     },
     {
      "check": "(() => { const m = code.match(/\\n[ \\t]+fields\\s*=\\s*[\\[(]([^\\])]*)[\\])]/); return !!m && (m[1].match(/[\"'](\\w+)[\"']/g) || []).map((x) => x.slice(1, -1)).sort().join() === \"id,pages,title\"; })()",
      "label": "В fields ровно id, title и pages"
     }
    ]
   },
   {
    "q": "Проверьте одно текстовое поле так, как это делает «CharField»: сначала уберите пробелы по краям, затем проверьте правила. Ошибка может быть только одна, правила идут по порядку: ключа нет — «Обязательное поле.», значение null — «Это поле не может быть пустым (null).», пустая строка — «Это поле не может быть пустым.», строка длиннее предела — «Не более N символов.» (вместо N подставьте предел).\n\nВходные данные:\nВ первой строке — имя поля. Во второй — наибольшая длина, целое число от 1 до 200. В третьей — JSON-объект, значение поля в нём — строка или null.\n\nВыходные данные:\nЕсли ошибок нет, выведите «OK: » и очищенное значение. Иначе — текст ошибки.",
    "lang": "python",
    "starter": "import json\n\nname = input()\nlimit = int(input())\ndata = json.loads(input())",
    "solution": "import json\n\n\ndef check(name, limit, data):\n    if name not in data:\n        return \"Обязательное поле.\"\n    value = data[name]\n    if value is None:\n        return \"Это поле не может быть пустым (null).\"\n    value = value.strip()\n    if value == \"\":\n        return \"Это поле не может быть пустым.\"\n    if len(value) > limit:\n        return f\"Не более {limit} символов.\"\n    return \"OK: \" + value\n\n\nname = input()\nlimit = int(input())\ndata = json.loads(input())\nprint(check(name, limit, data))",
    "method": "«Ключа нет», «прислали null» и «пустая строка» — три разных случая, им соответствуют required, allow_null и allow_blank. Проверять наличие ключа нужно оператором in: data.get(name) вернёт None и для отсутствующего ключа, и для null. Пробелы убираем до проверки длины, иначе строка из одних пробелов сойдёт за заполненную.",
    "tests": [
     {
      "input": "title\n10\n{\"title\": \"  Списки \"}",
      "expected": "OK: Списки"
     },
     {
      "input": "title\n5\n{\"title\": \"   \"}",
      "expected": "Это поле не может быть пустым."
     },
     {
      "input": "body\n3\n{\"title\": \"SQL\", \"body\": \"abcd\"}",
      "expected": "Не более 3 символов."
     }
    ]
   },
   {
    "q": "Сериализатор регистрации выдаёт в ответе пароль, а клиент может сам назначить себя сотрудником, прислав «is_staff». Исправьте класс Meta: пароль должен только приниматься, а is_staff — только показываться. Список fields не меняйте.\n\nЧто нужно написать:\nИсправленный сериализатор. Подойдут настройки внутри Meta (extra_kwargs, read_only_fields) или поля, объявленные в классе.",
    "lang": "text",
    "starter": "class RegisterSerializer(serializers.ModelSerializer):\n    class Meta:\n        model = User\n        fields = [\"id\", \"username\", \"password\", \"is_staff\"]",
    "solution": "class RegisterSerializer(serializers.ModelSerializer):\n    class Meta:\n        model = User\n        fields = [\"id\", \"username\", \"password\", \"is_staff\"]\n        read_only_fields = [\"is_staff\"]\n        extra_kwargs = {\"password\": {\"write_only\": True}}",
    "method": "write_only — поле принимается, но не попадает в ответ. read_only — наоборот: присланное значение пропускается. Учтите, что ModelSerializer сохранит пароль открытым текстом: в настоящей регистрации в методе create вызывают User.objects.create_user(**validated_data), он сохраняет хеш.",
    "tests": [
     {
      "check": "/password[\"']?\\s*(:\\s*\\{[^}]*[\"']write_only[\"']\\s*:\\s*True|=\\s*(serializers\\.)?CharField\\([^)]*write_only\\s*=\\s*True)/.test(code) || /password[\"']\\s*:\\s*dict\\([^)]*write_only\\s*=\\s*True/.test(code)",
      "label": "Пароль только для записи"
     },
     {
      "check": "/read_only_fields\\s*=\\s*[\\[(][^\\])]*[\"']is_staff[\"']/.test(code) || /is_staff[\"']?\\s*(:\\s*\\{[^}]*[\"']read_only[\"']\\s*:\\s*True|=\\s*(serializers\\.)?(BooleanField\\([^\\n]*read_only\\s*=\\s*True|ReadOnlyField\\())/.test(code)",
      "label": "Поле is_staff только для чтения"
     },
     {
      "check": "/fields\\s*=\\s*\\[\\s*[\"']id[\"']\\s*,\\s*[\"']username[\"']\\s*,\\s*[\"']password[\"']\\s*,\\s*[\"']is_staff[\"']\\s*,?\\s*\\]/.test(code) && /write_only/.test(code)",
      "label": "Список fields прежний, а что-то ещё добавлено"
     }
    ]
   },
   {
    "q": "Настройка «source» умеет идти по точкам: «author.username» означает «возьми author, а в нём username». Напишите функцию, которая находит такое значение. Если по дороге встретился null, результат тоже null.\n\nВходные данные:\nВ первой строке — JSON-объект, его связи — вложенные объекты или null. Во второй — число путей n (от 1 до 10). Далее n строк вида «имя=путь», например «author=author.username». Все ключи в объекте есть.\n\nВыходные данные:\nОдна строка — JSON-объект с указанными именами в порядке ввода. Формат — json.dumps с ensure_ascii=False.",
    "lang": "python",
    "starter": "import json\n\n\ndef resolve(obj, path):\n    pass",
    "solution": "import json\n\n\ndef resolve(obj, path):\n    for key in path.split(\".\"):\n        if obj is None:\n            return None\n        obj = obj[key]\n    return obj\n\n\nobj = json.loads(input())\nresult = {}\nfor _ in range(int(input())):\n    name, path = input().split(\"=\")\n    result[name] = resolve(obj, path)\nprint(json.dumps(result, ensure_ascii=False))",
    "method": "Идём по частям пути и на каждом шаге заменяем текущий объект вложенным. Проверка на None стоит до обращения по ключу: у поста без категории путь category.name даёт null, а не падение. В DRF для необязательной связи к такому полю добавляют default=None.",
    "tests": [
     {
      "input": "{\"id\": 1, \"author\": {\"username\": \"vera\", \"city\": {\"name\": \"Омск\"}}}\n2\nauthor=author.username\ncity=author.city.name",
      "expected": "{\"author\": \"vera\", \"city\": \"Омск\"}"
     },
     {
      "input": "{\"id\": 2, \"category\": null}\n2\npk=id\ncategory=category.name",
      "expected": "{\"pk\": 2, \"category\": null}"
     },
     {
      "input": "{\"title\": \"SQL\", \"category\": {\"name\": \"Базы данных\", \"parent\": null}}\n3\ntitle=title\nparent=category.parent.name\ncategory=category.name",
      "expected": "{\"title\": \"SQL\", \"parent\": null, \"category\": \"Базы данных\"}"
     }
    ]
   },
   {
    "q": "Добавьте к каждому посту вычисляемые поля, как это сделал бы «SerializerMethodField»: preview — первые 3 слова текста, а если слов больше трёх, то ещё многоточие «...» сразу после третьего слова; words — количество слов.\n\nВходные данные:\nВ первой строке — число постов n (от 1 до 20). Далее n строк вида «заголовок|текст». Текст не пустой, слова в нём разделены одним пробелом.\n\nВыходные данные:\nДля каждого поста одна строка: заголовок, preview и words через « | » (пробел, черта, пробел).",
    "lang": "python",
    "starter": "",
    "solution": "def get_preview(post):\n    words = post[\"body\"].split()\n    text = \" \".join(words[:3])\n    return text + \"...\" if len(words) > 3 else text\n\n\ndef get_words(post):\n    return len(post[\"body\"].split())\n\n\nfor _ in range(int(input())):\n    title, body = input().split(\"|\")\n    post = {\"title\": title, \"body\": body}\n    print(post[\"title\"], get_preview(post), get_words(post), sep=\" | \")",
    "method": "Каждое вычисляемое поле — отдельная функция get_<имя>, которая получает объект и возвращает значение. Ничего не хранится в базе, поэтому поле не может устареть. Граница: ровно три слова многоточия не дают.",
    "tests": [
     {
      "input": "1\nСписки|Список хранит значения по порядку",
      "expected": "Списки | Список хранит значения... | 5"
     },
     {
      "input": "2\nSQL|Язык запросов\nGit|Хранит историю файлов",
      "expected": "SQL | Язык запросов | 2\nGit | Хранит историю файлов | 3"
     },
     {
      "input": "2\nA|один два три четыре\nB|раз",
      "expected": "A | один два три... | 4\nB | раз | 1"
     }
    ]
   },
   {
    "q": "Метод PUT заменяет объект целиком, поэтому все обязательные поля должны прийти. Метод PATCH меняет часть полей (partial=True), и отсутствие ключа не ошибка. Напишите обновление объекта: поля объекта — title, body, published; обязательны title и body; незнакомые ключи пропускаются. Если в PUT нет необязательного поля, его старое значение остаётся.\n\nВходные данные:\nВ первой строке — метод, PUT или PATCH. Во второй — текущий объект в JSON. В третьей — присланные данные в JSON.\n\nВыходные данные:\nЕсли в PUT не хватает обязательных полей, выведите «400 » и их имена через запятую с пробелом в порядке title, body. Иначе — «200 » и обновлённый объект в JSON (json.dumps с ensure_ascii=False, порядок ключей как в текущем объекте).",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nFIELDS = [\"title\", \"body\", \"published\"]\nREQUIRED = [\"title\", \"body\"]\n\nmethod = input()\nobj = json.loads(input())\ndata = json.loads(input())\n\npartial = method == \"PATCH\"\nmissing = [] if partial else [name for name in REQUIRED if name not in data]\nif missing:\n    print(\"400\", \", \".join(missing))\nelse:\n    for name in FIELDS:\n        if name in data:\n            obj[name] = data[name]\n    print(\"200\", json.dumps(obj, ensure_ascii=False))",
    "method": "Разница между PUT и PATCH — одна строчка: при partial список недостающих полей не проверяем. Обновляем только известные поля, поэтому ключ id из запроса ничего не испортит. Присваивание существующему ключу не меняет его место в словаре, порядок сохраняется.",
    "tests": [
     {
      "input": "PATCH\n{\"id\": 1, \"title\": \"Списки\", \"body\": \"Текст\", \"published\": false}\n{\"published\": true, \"id\": 99}",
      "expected": "200 {\"id\": 1, \"title\": \"Списки\", \"body\": \"Текст\", \"published\": true}"
     },
     {
      "input": "PUT\n{\"id\": 1, \"title\": \"Списки\", \"body\": \"Текст\", \"published\": true}\n{\"published\": false}",
      "expected": "400 title, body"
     },
     {
      "input": "PUT\n{\"id\": 2, \"title\": \"A\", \"body\": \"B\", \"published\": true}\n{\"body\": \"D\", \"title\": \"C\", \"likes\": 5}",
      "expected": "200 {\"id\": 2, \"title\": \"C\", \"body\": \"D\", \"published\": true}"
     }
    ]
   },
   {
    "q": "Соберите вложенный ответ: посты и внутри каждого — его комментарии. Сделайте это как «prefetch_related»: сначала один раз разложите комментарии по номерам постов, затем соберите посты, а не просматривайте все комментарии для каждого поста.\n\nВходные данные:\nВ первой строке — числа p и c через пробел (p от 1 до 100, c от 0 до 1000). Далее p строк вида «номер;заголовок», затем c строк вида «номер поста;имя;текст». Комментарии могут относиться и к посту, которого нет в списке, — такие пропустите.\n\nВыходные данные:\nДля каждого поста в порядке ввода одна строка JSON с ключами id, title, comments. В comments — список объектов с ключами name и text в порядке ввода. Формат — json.dumps с ensure_ascii=False.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom collections import defaultdict\n\np, c = map(int, input().split())\nposts = [input().split(\";\") for _ in range(p)]\n\nby_post = defaultdict(list)\nfor _ in range(c):\n    post_id, name, text = input().split(\";\")\n    by_post[int(post_id)].append({\"name\": name, \"text\": text})\n\nfor post_id, title in posts:\n    post_id = int(post_id)\n    row = {\"id\": post_id, \"title\": title, \"comments\": by_post[post_id]}\n    print(json.dumps(row, ensure_ascii=False))",
    "method": "Именно так работает prefetch_related: второй запрос приносит все комментарии сразу, а Django раскладывает их по постам в памяти. Каждый комментарий просматриваем один раз, дальше берём готовый список по ключу. defaultdict сам даёт пустой список посту без комментариев.",
    "tests": [
     {
      "input": "2 2\n1;Списки\n2;Индексы\n1;Ира;Спасибо\n1;Олег;Понятно",
      "expected": "{\"id\": 1, \"title\": \"Списки\", \"comments\": [{\"name\": \"Ира\", \"text\": \"Спасибо\"}, {\"name\": \"Олег\", \"text\": \"Понятно\"}]}\n{\"id\": 2, \"title\": \"Индексы\", \"comments\": []}"
     },
     {
      "input": "1 0\n5;SQL",
      "expected": "{\"id\": 5, \"title\": \"SQL\", \"comments\": []}"
     },
     {
      "input": "2 3\n3;A\n1;B\n1;x;one\n9;y;two\n3;z;three",
      "expected": "{\"id\": 3, \"title\": \"A\", \"comments\": [{\"name\": \"z\", \"text\": \"three\"}]}\n{\"id\": 1, \"title\": \"B\", \"comments\": [{\"name\": \"x\", \"text\": \"one\"}]}"
     }
    ]
   },
   {
    "q": "Проверьте вложенный список комментариев. У каждого обязательны поля name и text, оба должны быть непустыми строками. Ошибки соберите так же, как «ListSerializer»: по номеру элемента, считая с нуля, и только для элементов с ошибками.\n\nВходные данные:\nОдна строка — JSON-список объектов (до 50 штук). Если ключ есть, его значение — строка.\n\nВыходные данные:\nЕсли ошибок нет, выведите «OK » и количество комментариев. Иначе для каждой ошибки выведите строку «номер.поле: причина», где причина — «required» (ключа нет) или «blank» (строка пустая или из одних пробелов). Порядок — по номеру элемента, внутри элемента сначала name, затем text.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\n\ndef check_comment(item):\n    errors = {}\n    for field in (\"name\", \"text\"):\n        if field not in item:\n            errors[field] = \"required\"\n        elif not item[field].strip():\n            errors[field] = \"blank\"\n    return errors\n\n\nitems = json.loads(input())\nerrors = {}\nfor index, item in enumerate(items):\n    found = check_comment(item)\n    if found:\n        errors[index] = found\n\nif not errors:\n    print(\"OK\", len(items))\nfor index, fields in errors.items():\n    for field, reason in fields.items():\n        print(f\"{index}.{field}: {reason}\")",
    "method": "Дочерняя проверка ничего не знает о списке: она получает один элемент и возвращает словарь ошибок. Внешняя часть вызывает её для каждого и складывает непустые результаты по номеру. Так же устроены вложенные сериализаторы, и клиент по номеру понимает, какую строку формы подсветить.",
    "tests": [
     {
      "input": "[{\"name\": \"Ира\", \"text\": \"Да\"}, {\"name\": \"Олег\"}]",
      "expected": "1.text: required"
     },
     {
      "input": "[{\"name\": \"Ира\", \"text\": \"Да\"}, {\"name\": \"Олег\", \"text\": \"Нет\"}]",
      "expected": "OK 2"
     },
     {
      "input": "[{\"text\": \" \"}, {\"name\": \"A\", \"text\": \"B\"}, {\"name\": \"\", \"text\": \"C\"}]",
      "expected": "0.name: required\n0.text: blank\n2.name: blank"
     }
    ]
   },
   {
    "q": "Соберите весь путь проверки брони, как в сериализаторе. Шаг 1, поля: guest — непустая строка после удаления пробелов по краям, иначе ошибка «guest: blank»; nights — целое число или строка из цифр от 1 до 30, иначе «nights: invalid»; beds — так же, от 1 до 4, иначе «beds: invalid». Шаг 2, метод validate_guest: имя «admin» в любом регистре запрещено — «guest: forbidden». Шаг 3, общий validate: если nights × beds больше 40 — «non_field_errors: too many». Общая проверка запускается, только если ошибок в полях нет.\n\nВходные данные:\nОдна строка — JSON-объект с ключами guest (строка), nights и beds (целое число или строка).\n\nВыходные данные:\nЕсли ошибок нет, выведите «valid » и очищенные данные в JSON: guest, nights, beds, где nights и beds — числа. Иначе — все ошибки, каждую на своей строке, в порядке guest, nights, beds.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\n\nclass Invalid(Exception):\n    pass\n\n\ndef integer(low, high):\n    def convert(value):\n        text = str(value)\n        if not (text.isascii() and text.isdigit()) or not low <= int(text) <= high:\n            raise Invalid(\"invalid\")\n        return int(text)\n    return convert\n\n\ndef guest_field(value):\n    value = value.strip()\n    if not value:\n        raise Invalid(\"blank\")\n    return value\n\n\ndef validate_guest(value):\n    if value.lower() == \"admin\":\n        raise Invalid(\"forbidden\")\n    return value\n\n\ndef validate(data):\n    if data[\"nights\"] * data[\"beds\"] > 40:\n        raise Invalid(\"too many\")\n    return data\n\n\nFIELDS = {\n    \"guest\": [guest_field, validate_guest],\n    \"nights\": [integer(1, 30)],\n    \"beds\": [integer(1, 4)],\n}\n\n\ndef run(raw):\n    clean, errors = {}, {}\n    for name, steps in FIELDS.items():\n        value = raw[name]\n        try:\n            for step in steps:\n                value = step(value)\n            clean[name] = value\n        except Invalid as error:\n            errors[name] = str(error)\n    if not errors:\n        try:\n            clean = validate(clean)\n        except Invalid as error:\n            errors[\"non_field_errors\"] = str(error)\n    return clean, errors\n\n\nclean, errors = run(json.loads(input()))\nif errors:\n    for name, text in errors.items():\n        print(f\"{name}: {text}\")\nelse:\n    print(\"valid\", json.dumps(clean, ensure_ascii=False))",
    "method": "У каждого поля есть цепочка шагов: каждый получает значение и возвращает очищенное или бросает ошибку. Ошибка одного поля не мешает проверить остальные, поэтому клиент видит всё сразу. Общая проверка идёт последней и только при чистых полях: иначе пришлось бы умножать непроверенные значения. Пары ключей и порядок вывода задаёт словарь FIELDS.",
    "tests": [
     {
      "input": "{\"guest\": \" Вера \", \"nights\": \"3\", \"beds\": 2}",
      "expected": "valid {\"guest\": \"Вера\", \"nights\": 3, \"beds\": 2}"
     },
     {
      "input": "{\"guest\": \"Admin\", \"nights\": 0, \"beds\": \"много\"}",
      "expected": "guest: forbidden\nnights: invalid\nbeds: invalid"
     },
     {
      "input": "{\"guest\": \"Олег\", \"nights\": 15, \"beds\": \"3\"}",
      "expected": "non_field_errors: too many"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает сериализатор в DRF?",
    "o": [
     "Связывает адреса с классами представлений и строит ссылки",
     "Переводит объекты в простые данные и проверяет входящие данные",
     "Хранит ответы в кеше, чтобы реже обращаться к базе данных",
     "Создаёт таблицы в базе данных по описанию моделей проекта"
    ],
    "a": 1,
    "e": "Сериализатор работает в обе стороны: наружу отдаёт словари, а внутрь принимает, проверяет и сохраняет данные."
   },
   {
    "q": "Какую строку нужно добавить в `INSTALLED_APPS`, чтобы подключить DRF?",
    "o": [
     "`\"djangorestframework\"`",
     "`\"django.contrib.rest\"`",
     "`\"rest_framework\"`",
     "`\"drf.serializers\"`"
    ],
    "a": 2,
    "e": "Имя пакета для pip — djangorestframework, а приложение называется rest_framework."
   },
   {
    "q": "Что произойдёт, если обратиться к `validated_data` до вызова `is_valid()`?",
    "o": [
     "Вернётся пустой словарь без ключей",
     "Вернутся исходные данные клиента",
     "Проверка запустится автоматически",
     "Возникнет ошибка `AssertionError`"
    ],
    "a": 3,
    "e": "DRF требует явной проверки: сначала is_valid(), потом validated_data."
   },
   {
    "q": "Чем опасен `fields = \"__all__\"`?",
    "o": [
     "Сериализатор перестаёт проверять входящие данные",
     "Новые поля модели сами окажутся видны в API",
     "Поля выводятся в случайном порядке при запросе",
     "Такой сериализатор нельзя использовать для списка"
    ],
    "a": 1,
    "e": "Служебное поле, добавленное в модель позже, попадёт наружу без вашего ведома. Перечисляйте поля явно."
   },
   {
    "q": "Поле пароля нужно принимать, но никогда не показывать в ответе. Какая настройка подходит?",
    "o": [
     "`read_only=True`",
     "`allow_null=True`",
     "`write_only=True`",
     "`required=False`"
    ],
    "a": 2,
    "e": "write_only означает «только на запись»: в serializer.data такого поля не будет."
   },
   {
    "q": "Метод `validate_title` проверяет заголовок, но не содержит `return`. Что случится с правильным заголовком?",
    "o": [
     "Он сохранится в прежнем виде, как прислал клиент",
     "Сериализатор посчитает данные неверными",
     "Вместо него в проверенных данных будет `None`",
     "Сработает общий метод `validate` вместо него"
    ],
    "a": 2,
    "e": "Функция без return возвращает None, и именно это значение попадёт в validated_data."
   },
   {
    "q": "Когда вызывается общий метод `validate`?",
    "o": [
     "До проверки отдельных полей",
     "Когда все поля прошли проверку",
     "Только при создании объекта",
     "Только если есть вложенные поля"
    ],
    "a": 1,
    "e": "Если в каком-то поле ошибка, до общей проверки дело не доходит, поэтому внутри validate данные уже чистые."
   },
   {
    "q": "Как назвать метод для поля `minutes = SerializerMethodField()`?",
    "o": [
     "`validate_minutes`",
     "`minutes_field`",
     "`get_minutes`",
     "`to_minutes`"
    ],
    "a": 2,
    "e": "По умолчанию DRF ищет метод get_<имя поля> и передаёт ему объект."
   },
   {
    "q": "Список постов с вложенными комментариями делает сотни запросов к базе. Что поможет?",
    "o": [
     "Добавить `many=True` ещё раз во вложенный сериализатор",
     "Заменить `ModelSerializer` на обычный `Serializer` без модели",
     "Передать в сериализатор параметр `partial=True`",
     "Взять посты через `prefetch_related(\"comments\")`"
    ],
    "a": 3,
    "e": "prefetch_related приносит все комментарии одним дополнительным запросом вместо запроса на каждый пост."
   },
   {
    "q": "Вложенный сериализатор сделали доступным для записи. Что ещё нужно?",
    "o": [
     "Ничего: DRF сам сохранит связанные объекты",
     "Написать свой метод `create`, который их сохранит",
     "Указать `fields = \"__all__\"` во внешнем классе",
     "Добавить во вложенный класс `read_only_fields`"
    ],
    "a": 1,
    "e": "По умолчанию create() не поддерживает вложенную запись и останавливается с ошибкой: правила сохранения задаёте вы."
   }
  ]
 },
 {
  "id": "dj-4-2",
  "body": "## Четыре уровня представлений\nСериализатор готовит данные, но кто-то должен принять запрос, найти объект и вернуть ответ. В DRF это можно написать четырьмя способами, от подробного к краткому:\n- `@api_view` — обычная функция;\n- `APIView` — класс с методами `get`, `post` и другими;\n- **generic views** — готовые классы для типичных действий со списком и объектом;\n- **ViewSet** — один класс на весь ресурс, а адреса к нему строит роутер.\n\nЧем выше уровень, тем меньше кода, но тем важнее понимать, что спрятано внутри. Поэтому пройдём снизу вверх, на одном примере — постах блога. Сериализатор возьмём такой:\n```python\n# blog/serializers.py\nfrom rest_framework import serializers\nfrom .models import Category, Comment, Post\n\n\nclass PostSerializer(serializers.ModelSerializer):\n    author = serializers.CharField(source=\"author.username\", read_only=True)\n\n    class Meta:\n        model = Post\n        fields = [\"id\", \"title\", \"body\", \"author\", \"published\"]\n\n\nclass CommentSerializer(serializers.ModelSerializer):\n    class Meta:\n        model = Comment\n        fields = [\"id\", \"name\", \"text\"]\n```\n\n> По умолчанию DRF пускает всех: запись и удаление открыты любому. Закрывать доступ будем в следующем уроке, а пока держите проект только у себя на компьютере.\n\n## Request и Response\nDRF оборачивает запрос Django в свой объект. Самое полезное в нём:\n- `request.data` — разобранное тело. Работает и для JSON, и для форм, и для любых методов, включая `PUT` и `PATCH`;\n- `request.query_params` — параметры после `?`. То же, что `request.GET`, но название честнее;\n- `request.user` — пользователь, `request.method` — метод.\n\nВозвращают `Response(данные, status=код)`. Данные — словарь или список. В JSON их превратит DRF, а в браузере покажет страницу с формами — **Browsable API**, на которой удобно пробовать запросы мышкой.\n\nКоды берите из модуля `status`, по имени смысл понятен сразу:\n```python\nfrom rest_framework import status\n\nprint(status.HTTP_201_CREATED, status.HTTP_204_NO_CONTENT, status.HTTP_404_NOT_FOUND)\n# 201 204 404\n```\n\n## Функция с `@api_view`\n```python\n# blog/api.py\nfrom rest_framework import generics, status, viewsets\nfrom rest_framework.decorators import action, api_view\nfrom rest_framework.generics import get_object_or_404\nfrom rest_framework.response import Response\nfrom rest_framework.views import APIView\n\nfrom .models import Category, Comment, Post\nfrom .serializers import CommentSerializer, PostSerializer\n\n\n@api_view([\"GET\"])\ndef stats(request):\n    return Response({\"posts\": Post.objects.count(), \"comments\": Comment.objects.count()})\n```\nДекоратор перечисляет разрешённые методы. На остальные DRF сам ответит `405 Method Not Allowed`. Функция хороша для одиночного адреса, который не похож на ресурс: статистика, проверка здоровья сервиса.\n\n## APIView\n`APIView` похож на класс `View` из Django: имя метода класса совпадает с методом HTTP.\n```python\n# blog/api.py\nclass PostListView(APIView):\n    def get(self, request):\n        posts = Post.objects.select_related(\"author\").order_by(\"id\")\n        return Response(PostSerializer(posts, many=True).data)\n\n    def post(self, request):\n        serializer = PostSerializer(data=request.data)\n        serializer.is_valid(raise_exception=True)\n        serializer.save(author=request.user)\n        return Response(serializer.data, status=status.HTTP_201_CREATED)\n\n\nclass PostItemView(APIView):\n    def get(self, request, pk):\n        post = get_object_or_404(Post, pk=pk)\n        return Response(PostSerializer(post).data)\n\n    def patch(self, request, pk):\n        post = get_object_or_404(Post, pk=pk)\n        serializer = PostSerializer(post, data=request.data, partial=True)\n        serializer.is_valid(raise_exception=True)\n        serializer.save()\n        return Response(serializer.data)\n\n    def delete(self, request, pk):\n        get_object_or_404(Post, pk=pk).delete()\n        return Response(status=status.HTTP_204_NO_CONTENT)\n```\n```python\n# blog/urls.py\nfrom django.urls import path\nfrom . import api\n\nurlpatterns = [\n    path(\"stats/\", api.stats),\n    path(\"posts/\", api.PostListView.as_view()),\n    path(\"posts/<int:pk>/\", api.PostItemView.as_view()),\n]\n```\n```python\n# config/urls.py\nfrom django.urls import include, path\n\nurlpatterns += [path(\"api/v0/\", include(\"blog.urls\"))]\n```\nПроверим без браузера. `APIClient` из DRF — это тестовый клиент Django, который умеет отправлять JSON. Имя `localhost` указываем, потому что Django проверяет заголовок `Host`:\n```python\n# python manage.py shell\nfrom rest_framework.test import APIClient\n\nclient = APIClient(SERVER_NAME=\"localhost\")\nclient.force_authenticate(User.objects.get(username=\"vera\"))\n\nr = client.post(\"/api/v0/posts/\", {\"title\": \"Срезы\", \"body\": \"Часть списка\"}, format=\"json\")\nprint(r.status_code, r.json())\n# 201 {'id': 4, 'title': 'Срезы', 'body': 'Часть списка', 'author': 'vera', 'published': False}\n\nr = client.post(\"/api/v0/posts/\", {\"title\": \"\"}, format=\"json\")\nprint(r.status_code, r.json())\n# 400 {'title': ['Это поле не может быть пустым.'], 'body': ['Обязательное поле.']}\n\nr = client.put(\"/api/v0/posts/4/\", {}, format=\"json\")\nprint(r.status_code, r.json(), r.headers[\"Allow\"])\n# 405 {'detail': 'Метод \"PUT\" не разрешен.'} GET, PATCH, DELETE, HEAD, OPTIONS\nprint(client.delete(\"/api/v0/posts/4/\").status_code)      # 204\nprint(client.get(\"/api/v0/posts/4/\").status_code)         # 404\n```\nМы ни разу не написали `try`. Исключения сериализатора, `404`, `405`, испорченный JSON DRF превращает в ответы сам: для этого у него есть общий обработчик исключений. Любую свою ошибку бросайте так же: `raise NotFound()`, `raise ValidationError({...})` из `rest_framework.exceptions`.\n\n## Generic Views\nСписки и карточки у всех ресурсов одинаковы, отличаются только модель и сериализатор. Их и указывают:\n```python\n# blog/api.py\nclass PostList(generics.ListCreateAPIView):\n    queryset = Post.objects.select_related(\"author\").order_by(\"id\")\n    serializer_class = PostSerializer\n\n    def perform_create(self, serializer):\n        serializer.save(author=self.request.user)\n\n\nclass PostDetail(generics.RetrieveUpdateDestroyAPIView):\n    queryset = Post.objects.select_related(\"author\")\n    serializer_class = PostSerializer\n```\nЭто полная замена двух классов выше, да ещё и с методом `PUT`. Названия складываются из действий:\n- `ListAPIView` — список, `CreateAPIView` — создание, `ListCreateAPIView` — и то и другое;\n- `RetrieveAPIView` — один объект, `UpdateAPIView` — изменение, `DestroyAPIView` — удаление;\n- `RetrieveUpdateAPIView`, `RetrieveDestroyAPIView` и `RetrieveUpdateDestroyAPIView` — сочетания.\n\n### Что можно переопределить\n- `get_queryset()` — какие объекты видны этому пользователю;\n- `get_serializer_class()` — какой сериализатор взять;\n- `perform_create`, `perform_update`, `perform_destroy` — что сделать при сохранении и удалении. Ответ и коды при этом не трогаем;\n- `lookup_field = \"slug\"` — искать объект не по `pk`, а по другому полю.\n\n```python\n# blog/api.py\nclass PostComments(generics.ListCreateAPIView):\n    serializer_class = CommentSerializer\n\n    def get_queryset(self):\n        return Comment.objects.filter(post_id=self.kwargs[\"pk\"]).order_by(\"id\")\n\n    def perform_create(self, serializer):\n        serializer.save(post=get_object_or_404(Post, pk=self.kwargs[\"pk\"]))\n```\nПараметры из адреса лежат в `self.kwargs`, запрос — в `self.request`.\n\n> Внутри методов вызывайте `self.get_queryset()`, а не `self.queryset`. Второй выполняется один раз и запоминается: следующие запросы увидят старые данные.\n\n## ViewSet\nСписку и объекту нужны два класса и два адреса, а queryset и сериализатор в них повторяются. `ViewSet` объединяет их. Методы в нём названы не по HTTP, а по действию:\n- `list` — `GET /posts/`, `create` — `POST /posts/`;\n- `retrieve` — `GET /posts/1/`, `update` — `PUT`, `partial_update` — `PATCH`, `destroy` — `DELETE`.\n\n```python\n# blog/api.py\nclass PostViewSet(viewsets.ModelViewSet):\n    queryset = Post.objects.select_related(\"author\").order_by(\"id\")\n    serializer_class = PostSerializer\n\n    def get_queryset(self):\n        posts = super().get_queryset()\n        if self.action == \"list\":\n            posts = posts.filter(published=True)\n        return posts\n\n    def perform_create(self, serializer):\n        serializer.save(author=self.request.user)\n\n    @action(detail=True, methods=[\"post\"])\n    def publish(self, request, pk=None):\n        post = self.get_object()\n        if post.published:\n            return Response({\"detail\": \"Уже опубликован.\"}, status=status.HTTP_409_CONFLICT)\n        post.published = True\n        post.save(update_fields=[\"published\"])\n        return Response(self.get_serializer(post).data)\n\n    @action(detail=False)\n    def titles(self, request):\n        return Response(list(self.get_queryset().values_list(\"title\", flat=True)))\n```\nИмя текущего действия лежит в `self.action`. По нему удобно менять набор объектов, сериализатор или права.\n\nГотовые основы:\n- `ModelViewSet` — все шесть действий;\n- `ReadOnlyModelViewSet` — только `list` и `retrieve`;\n- `GenericViewSet` плюс нужные примеси. Например, `mixins.ListModelMixin` и `mixins.CreateModelMixin` дают список и создание без изменения и удаления;\n- `ViewSet` — пустая основа, всё пишете сами.\n\n## Routers\nРоутер смотрит, какие действия есть в наборе, и сам строит адреса:\n```python\n# config/urls.py\nfrom rest_framework.routers import DefaultRouter\nfrom blog.api import PostViewSet\n\nrouter = DefaultRouter()\nrouter.register(\"posts\", PostViewSet, basename=\"post\")\nurlpatterns += [path(\"api/\", include(router.urls))]\n```\nПосмотрим на таблицу. Возьмём `SimpleRouter`, у него она короче:\n```python\n# python manage.py shell\nfrom rest_framework.routers import SimpleRouter\nfrom blog.api import PostViewSet\n\nrouter = SimpleRouter()\nrouter.register(\"posts\", PostViewSet, basename=\"post\")\nfor url in router.urls:\n    print(url.pattern, url.name, url.callback.actions)\n# ^posts/$ post-list {'get': 'list', 'post': 'create'}\n# ^posts/titles/$ post-titles {'get': 'titles'}\n# ^posts/(?P<pk>[^/.]+)/$ post-detail {'get': 'retrieve', 'put': 'update', 'patch': 'partial_update', 'delete': 'destroy'}\n# ^posts/(?P<pk>[^/.]+)/publish/$ post-publish {'post': 'publish'}\n```\n- Первый аргумент `register` — начало адреса, **без** косой черты.\n- `basename` — начало имён для `reverse(\"post-detail\", args=[1])`. Без него имя берётся от модели в `queryset`. Если `queryset` в классе нет, а есть только `get_queryset`, указать `basename` обязательно.\n- Адрес `titles/` стоит раньше адреса с `pk`, иначе слово `titles` приняли бы за ключ.\n- `DefaultRouter` добавляет корень API со ссылками на ресурсы и адреса с форматом: `/api/posts.json`.\n- Адреса заканчиваются косой чертой. Запрос `POST /api/posts` без неё не сработает.\n\n## Свои действия `@action`\nНе всё укладывается в «создать, изменить, удалить». «Опубликовать пост» — это действие над ресурсом. Декоратор `@action` добавляет для него адрес:\n- `detail=True` — действие над одним объектом: `/posts/1/publish/`, метод получает `pk`;\n- `detail=False` — над всем набором: `/posts/titles/`;\n- `methods=[\"post\"]` — разрешённые методы, по умолчанию только `GET`;\n- `url_path=\"make-public\"` — другой адрес вместо имени метода;\n- `permission_classes`, `serializer_class` — свои настройки только для этого действия.\n\n```python\n# python manage.py shell\nfrom rest_framework.test import APIClient\n\nclient = APIClient(SERVER_NAME=\"localhost\")\nprint(client.get(\"/api/posts/titles/\").json())          # ['Списки', 'Индексы', 'Черновик']\nprint(len(client.get(\"/api/posts/\").json()))            # 2\nprint(client.get(\"/api/posts/3/publish/\").status_code)  # 405\nr = client.post(\"/api/posts/3/publish/\")\nprint(r.status_code, r.json()[\"published\"])             # 200 True\nprint(client.post(\"/api/posts/3/publish/\").json())      # {'detail': 'Уже опубликован.'}\nprint(client.get(\"/api/\").json())\n# {'posts': 'http://localhost/api/posts/'}\n```\nЗдесь видна и ошибка: `titles` показал черновик. Фильтр стоит только для действия `list`, а у `titles` действие называется иначе. Проверяйте права и видимость для **каждого** своего действия.\n\nВсё, что меняет данные, делайте через `POST`. Запросы `GET` выполняют поисковые роботы, предзагрузка браузера и кеши, и никто из них не должен ничего опубликовать.\n\nОбъект внутри действия берите через `self.get_object()`: он учтёт `get_queryset()`, сам ответит `404` и проверит права на объект.\n\n## Что выбрать\n- Обычный ресурс с полным набором действий — `ModelViewSet` и роутер.\n- Одно-два действия, например только список, — generic view: лишних адресов не появится.\n- Особая логика, не связанная с моделью: вход, загрузка отчёта, обращение к чужому сервису — `APIView` или `@api_view`.\n\nНе берите `ModelViewSet` «на всякий случай»: вместе с ним приезжает `DELETE`, о котором легко забыть.\n\n## Типичные ошибки\n- Забыли `.as_view()` у класса в `urls.py`.\n- Вернули `Response` с кодом `200` после создания вместо `201`.\n- Передали автора из тела запроса, а не из `request.user`.\n- Написали `Post.objects.get(pk=pk)`: при отсутствии объекта клиент получит `500` вместо `404`.\n- Сделали действие `@action(detail=True)`, но забыли параметр `pk` в методе.\n- Написали `posts/` с косой чертой в `router.register`: адрес получится с двумя.\n\n## Итоги\n- `request.data` — тело, `request.query_params` — параметры, ответ — `Response` с кодом из `status`.\n- `APIView` — методы HTTP, generic views — готовые сочетания действий, `ViewSet` — действия одного ресурса в одном классе.\n- Поведение меняют в `get_queryset`, `get_serializer_class` и `perform_create`.\n- Роутер строит адреса и имена по действиям набора.\n- `@action` добавляет своё действие: `detail=True` — для объекта, `detail=False` — для набора. Меняет данные — значит, `POST`.",
  "tasks": [
   {
    "q": "«APIView» выбирает метод класса по методу HTTP, а если такого нет — отвечает 405 и перечисляет разрешённые в заголовке «Allow». Повторите это поведение.\n\nВходные данные:\nВ первой строке — методы, описанные в классе, через пробел (среди них могут быть GET, POST, PUT, PATCH, DELETE, без повторов). Во второй — метод запроса: один из этих пяти, HEAD или OPTIONS.\n\nВыходные данные:\nЕсли метод доступен, выведите «200». Иначе выведите «405 Allow: » и список доступных через запятую с пробелом. Доступные методы — это методы класса в порядке ввода, затем HEAD, если в классе есть GET, и в конце всегда OPTIONS.",
    "lang": "python",
    "starter": "methods = input().split()\nmethod = input()",
    "solution": "methods = input().split()\nmethod = input()\n\nallowed = methods + ([\"HEAD\"] if \"GET\" in methods else []) + [\"OPTIONS\"]\nif method in allowed:\n    print(\"200\")\nelse:\n    print(\"405 Allow: \" + \", \".join(allowed))",
    "method": "Сначала строим полный список доступных методов, затем одна проверка in. HEAD — это GET без тела, поэтому он появляется вместе с GET, а OPTIONS DRF описывает всегда. Различайте коды: 404 — нет такого адреса, 405 — адрес есть, но метод не подходит.",
    "tests": [
     {
      "input": "GET POST\nPOST",
      "expected": "200"
     },
     {
      "input": "GET PATCH DELETE\nPUT",
      "expected": "405 Allow: GET, PATCH, DELETE, HEAD, OPTIONS"
     },
     {
      "input": "POST\nHEAD",
      "expected": "405 Allow: POST, OPTIONS"
     }
    ]
   },
   {
    "q": "Определите код ответа, который дало бы стандартное представление DRF. Для create и update (а также partial_update) важно, верны ли данные; для всех действий с одним объектом (retrieve, update, partial_update, destroy) сначала проверяют, найден ли он.\n\nВходные данные:\nВ первой строке — число запросов n (от 1 до 50). Далее n строк по три слова: действие (list, create, retrieve, update, partial_update, destroy), «found» или «missing», «valid» или «invalid».\n\nВыходные данные:\nДля каждого запроса — код ответа на отдельной строке: 200, 201, 204, 400 или 404.",
    "lang": "python",
    "starter": "",
    "solution": "DETAIL = {\"retrieve\", \"update\", \"partial_update\", \"destroy\"}\nWITH_DATA = {\"create\", \"update\", \"partial_update\"}\nSUCCESS = {\"create\": 201, \"destroy\": 204}\n\nfor _ in range(int(input())):\n    action, found, valid = input().split()\n    if action in DETAIL and found == \"missing\":\n        print(404)\n    elif action in WITH_DATA and valid == \"invalid\":\n        print(400)\n    else:\n        print(SUCCESS.get(action, 200))",
    "method": "Порядок проверок такой же, как в DRF: сначала get_object() (404), затем is_valid() (400) и только потом успех. У списка не бывает 404: пустой список — это нормальный ответ 200. Особых кодов успеха два: 201 для создания и 204 для удаления, их удобно держать в словаре.",
    "tests": [
     {
      "input": "3\nlist missing valid\ncreate missing valid\ndestroy found valid",
      "expected": "200\n201\n204"
     },
     {
      "input": "3\nupdate missing invalid\npartial_update found invalid\nretrieve found invalid",
      "expected": "404\n400\n200"
     },
     {
      "input": "2\ncreate found invalid\ndestroy missing valid",
      "expected": "400\n404"
     }
    ]
   },
   {
    "q": "Напишите класс «TagListView» на основе APIView. На запрос GET он возвращает все теги, упорядоченные по name, через сериализатор TagSerializer. Классы APIView, Response, Tag и TagSerializer уже импортированы.\n\nЧто нужно написать:\nКод класса TagListView с методом get.",
    "lang": "text",
    "starter": "class TagListView(APIView):",
    "solution": "class TagListView(APIView):\n    def get(self, request):\n        tags = Tag.objects.order_by(\"name\")\n        return Response(TagSerializer(tags, many=True).data)",
    "method": "Три частые потери: many=True для набора объектов, .data у сериализатора и параметр request у метода. Без many=True сериализатор попробует найти поле name у самого QuerySet, а без .data в ответ попадёт объект сериализатора, который нельзя превратить в JSON.",
    "tests": [
     {
      "check": "/class\\s+TagListView\\s*\\(\\s*(views\\.)?APIView\\s*\\)\\s*:\\s*[\\s\\S]*?\\n[ \\t]+def\\s+get\\s*\\(\\s*self\\s*,\\s*request\\b/.test(code)",
      "label": "Метод get(self, request) в классе TagListView"
     },
     {
      "check": "/Tag\\.objects\\.(all\\(\\)\\.)?order_by\\(\\s*[\"']name[\"']\\s*\\)/.test(code)",
      "label": "Теги упорядочены по name"
     },
     {
      "check": "/TagSerializer\\([^)]*(\\([^)]*\\)[^)]*)*many\\s*=\\s*True\\s*,?\\s*\\)/.test(code) && /\\.data\\b/.test(code) && /return\\s+Response\\s*\\(/.test(code)",
      "label": "Данные сериализованы списком и возвращены в Response"
     }
    ]
   },
   {
    "q": "Есть набор «PostViewSet» в файле blog/api.py. Подключите его через DefaultRouter: адреса должны начинаться с /api/posts/, а имена для reverse — с «post» (например, post-list).\n\nЧто нужно написать:\nКод config/urls.py: импорты, создание роутера, регистрация набора и список urlpatterns.",
    "lang": "text",
    "starter": "from django.urls import include, path\nfrom rest_framework.routers import DefaultRouter\nfrom blog.api import PostViewSet",
    "solution": "from django.urls import include, path\nfrom rest_framework.routers import DefaultRouter\nfrom blog.api import PostViewSet\n\nrouter = DefaultRouter()\nrouter.register(\"posts\", PostViewSet, basename=\"post\")\n\nurlpatterns = [\n    path(\"api/\", include(router.urls)),\n]",
    "method": "Роутеру передают начало адреса без косых черт: он добавит их сам. Часть api/ задаёт path, поэтому в register её не пишут, иначе получится /api/api/posts/. Если в наборе есть queryset модели Post, basename=\"post\" получился бы и сам, но явная запись переживёт изменения в классе.",
    "tests": [
     {
      "check": "/\\w+\\s*=\\s*(routers\\.)?DefaultRouter\\(\\s*(trailing_slash\\s*=\\s*True)?\\s*\\)/.test(code)",
      "label": "Создан DefaultRouter"
     },
     {
      "check": "/\\.register\\(\\s*(prefix\\s*=\\s*)?r?[\"']posts[\"']\\s*,\\s*(viewset\\s*=\\s*)?(api\\.)?PostViewSet\\s*(,\\s*(basename\\s*=\\s*)?[\"']post[\"']\\s*,?\\s*)?\\)/.test(code)",
      "label": "Набор зарегистрирован под именем posts"
     },
     {
      "check": "/urlpatterns\\s*\\+?=/.test(code) && /path\\(\\s*[\"']api\\/[\"']\\s*,\\s*include\\(\\s*\\w+\\.urls\\s*\\)\\s*,?\\s*\\)/.test(code)",
      "label": "Адреса роутера подключены к /api/"
     }
    ]
   },
   {
    "q": "Подберите самый узкий готовый класс из «rest_framework.generics» для набора действий. Классы такие: CreateAPIView, ListAPIView, RetrieveAPIView, DestroyAPIView, UpdateAPIView, ListCreateAPIView, RetrieveUpdateAPIView, RetrieveDestroyAPIView, RetrieveUpdateDestroyAPIView. «Самый узкий» — тот, в котором есть все нужные действия и меньше всего лишних.\n\nВходные данные:\nВ первой строке — число наборов n (от 1 до 20). Далее n строк: действия через пробел из списка list, create, retrieve, update, destroy, порядок любой, без повторов.\n\nВыходные данные:\nДля каждого набора — имя класса. Если ни один класс не содержит всех действий, выведите «нужен ViewSet».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nNAMES = \"\"\"CreateAPIView ListAPIView RetrieveAPIView DestroyAPIView UpdateAPIView\nListCreateAPIView RetrieveUpdateAPIView RetrieveDestroyAPIView\nRetrieveUpdateDestroyAPIView\"\"\".split()\n\nclasses = {}\nfor name in NAMES:\n    words = re.findall(r\"[A-Z][a-z]+\", name.replace(\"APIView\", \"\"))\n    classes[name] = {word.lower() for word in words}\n\nfor _ in range(int(input())):\n    need = set(input().split())\n    fits = [name for name, actions in classes.items() if need <= actions]\n    print(min(fits, key=lambda name: len(classes[name])) if fits else \"нужен ViewSet\")",
    "method": "Имя класса само перечисляет действия, поэтому набор можно получить, разрезав его по заглавным буквам. Знак <= у множеств означает «все нужные действия есть в классе». Из подходящих берём тот, где действий меньше: лишнее действие — это лишний открытый адрес. Список и один объект в одном классе не живут: у них разные адреса.",
    "tests": [
     {
      "input": "3\ncreate list\nretrieve\ndestroy retrieve",
      "expected": "ListCreateAPIView\nRetrieveAPIView\nRetrieveDestroyAPIView"
     },
     {
      "input": "2\nupdate destroy\nlist retrieve",
      "expected": "RetrieveUpdateDestroyAPIView\nнужен ViewSet"
     },
     {
      "input": "3\nlist\nretrieve update\nlist create destroy",
      "expected": "ListAPIView\nRetrieveUpdateAPIView\nнужен ViewSet"
     }
    ]
   },
   {
    "q": "Напишите мини-роутер: по описанию набора выведите таблицу адресов, как это делает «SimpleRouter». Порядок строк: адрес списка, свои действия с detail=False, адрес объекта, свои действия с detail=True.\n\nВходные данные:\nВ первой строке — начало адреса и basename через пробел. Во второй — стандартные действия набора через пробел (list, create, retrieve, update, partial_update, destroy; хотя бы одно). В третьей — число своих действий k (от 0 до 10). Далее k строк «имя detail методы», где detail — 1 или 0, а методы перечислены через запятую маленькими буквами.\n\nВыходные данные:\nДля каждого адреса строка: адрес, имя и методы через пробел. Адрес вида «/posts/» или «/posts/<pk>/», имя вида «post-list», «post-detail» или «post-» и имя действия. Методы — большими буквами через запятую: у списка в порядке GET, POST; у объекта GET, PUT, PATCH, DELETE; у своих действий — в порядке ввода. Адрес без методов не выводите.",
    "lang": "python",
    "starter": "",
    "solution": "LIST = [(\"list\", \"GET\"), (\"create\", \"POST\")]\nDETAIL = [(\"retrieve\", \"GET\"), (\"update\", \"PUT\"), (\"partial_update\", \"PATCH\"), (\"destroy\", \"DELETE\")]\n\nprefix, basename = input().split()\nactions = set(input().split())\nextra = []\nfor _ in range(int(input())):\n    name, detail, methods = input().split()\n    extra.append((name, detail == \"1\", methods.upper()))\n\n\ndef show(url, name, methods):\n    if methods:\n        print(url, f\"{basename}-{name}\", methods)\n\n\nfor mapping, name, is_detail, url in [\n    (LIST, \"list\", False, f\"/{prefix}/\"),\n    (DETAIL, \"detail\", True, f\"/{prefix}/<pk>/\"),\n]:\n    show(url, name, \",\".join(method for action, method in mapping if action in actions))\n    for action, detail, methods in extra:\n        if detail == is_detail:\n            show(f\"{url}{action}/\", action, methods)",
    "method": "Роутер хранит две таблицы «действие — метод»: для списка и для объекта. Берём из них только те действия, что есть в наборе. Свои действия приписываются к соответствующему адресу. Порядок важен: /posts/titles/ должен идти раньше /posts/<pk>/, иначе titles примут за ключ.",
    "tests": [
     {
      "input": "posts post\nlist create retrieve update partial_update destroy\n2\npublish 1 post\ntitles 0 get",
      "expected": "/posts/ post-list GET,POST\n/posts/titles/ post-titles GET\n/posts/<pk>/ post-detail GET,PUT,PATCH,DELETE\n/posts/<pk>/publish/ post-publish POST"
     },
     {
      "input": "tags tag\nretrieve list\n0",
      "expected": "/tags/ tag-list GET\n/tags/<pk>/ tag-detail GET"
     },
     {
      "input": "orders order\ncreate\n1\ncancel 1 post,delete",
      "expected": "/orders/ order-list POST\n/orders/<pk>/cancel/ order-cancel POST,DELETE"
     }
    ]
   },
   {
    "q": "Добавьте в набор «PostViewSet» своё действие like: запрос POST /api/posts/1/like/ увеличивает поле likes поста на 1 и возвращает JSON с ключом likes. Пост берите через get_object(), чтобы сработали 404 и права.\n\nЧто нужно написать:\nМетод like с декоратором action внутри класса PostViewSet. Имена action, Response и F уже импортированы.",
    "lang": "text",
    "starter": "class PostViewSet(viewsets.ModelViewSet):\n    queryset = Post.objects.all()\n    serializer_class = PostSerializer",
    "solution": "class PostViewSet(viewsets.ModelViewSet):\n    queryset = Post.objects.all()\n    serializer_class = PostSerializer\n\n    @action(detail=True, methods=[\"post\"])\n    def like(self, request, pk=None):\n        post = self.get_object()\n        Post.objects.filter(pk=post.pk).update(likes=F(\"likes\") + 1)\n        post.refresh_from_db()\n        return Response({\"likes\": post.likes})",
    "method": "detail=True, потому что действие относится к одному посту, а methods=[\"post\"], потому что оно меняет данные. По умолчанию разрешён только GET, и без этой настройки лайк мог бы поставить поисковый робот. F(\"likes\") + 1 считает сама база, поэтому два одновременных лайка не потеряются. Простое post.likes += 1 с save() тест тоже примет, но при одновременных запросах оно может потерять лайк.",
    "tests": [
     {
      "check": "(() => { const m = code.match(/@action\\(([\\s\\S]*?)\\)\\s*\\n\\s*def\\s+like\\b/); return !!m && /detail\\s*=\\s*True/.test(m[1]) && /methods\\s*=\\s*[\\[(]\\s*[\"']post[\"']\\s*,?\\s*[\\])]/i.test(m[1]); })()",
      "label": "Действие для одного объекта, метод POST"
     },
     {
      "check": "/def\\s+like\\s*\\(\\s*self\\s*,\\s*request\\s*,\\s*(pk\\b|\\*args|\\*\\*kwargs)/.test(code) && /self\\.get_object\\(\\s*\\)/.test(code)",
      "label": "Метод like принимает request и pk, пост взят через get_object()"
     },
     {
      "check": "/likes\\s*(=\\s*[^\\n]*likes[\"']?\\)?\\s*\\+\\s*1|\\+=\\s*1)/.test(code) && /return\\s+Response\\(\\s*(\\{[^}]*[\"']likes[\"']\\s*:|dict\\(\\s*likes\\s*=)/.test(code)",
      "label": "Поле likes увеличено, ответ содержит likes"
     }
    ]
   },
   {
    "q": "Набор показывает разное в зависимости от «self.action» и пользователя. Правила видимости: действие list — только опубликованные посты; остальные действия — опубликованные и свои; сотрудник (staff) в любом действии видит всё. Если пост существует, но не виден, ответ всё равно 404, чтобы не выдать его наличие.\n\nВходные данные:\nВ первой строке — число постов n (от 1 до 50). Далее n строк «номер автор статус», статус — pub или draft. Затем число запросов q (от 1 до 50) и q строк: «пользователь роль действие номер». Роль — staff или user, действие — list, retrieve или destroy; для list вместо номера стоит «-».\n\nВыходные данные:\nДля list выведите «200» и номера видимых постов через пробел в порядке ввода (если их нет, только «200»). Для retrieve выведите 200 или 404, для destroy — 204 или 404. Удалённый пост больше не виден никому.",
    "lang": "python",
    "starter": "",
    "solution": "posts = {}\nfor _ in range(int(input())):\n    pk, author, status = input().split()\n    posts[pk] = (author, status == \"pub\")\n\n\ndef get_queryset(user, role, action):\n    if role == \"staff\":\n        return list(posts)\n    return [\n        pk for pk, (author, published) in posts.items()\n        if published or (action != \"list\" and author == user)\n    ]\n\n\nfor _ in range(int(input())):\n    user, role, action, pk = input().split()\n    visible = get_queryset(user, role, action)\n    if action == \"list\":\n        print(\" \".join([\"200\", *visible]))\n    elif pk not in visible:\n        print(404)\n    elif action == \"destroy\":\n        del posts[pk]\n        print(204)\n    else:\n        print(200)",
    "method": "Вся видимость собрана в одной функции get_queryset, а действия пользуются только её результатом. Поэтому забыть проверку в одном из них невозможно, а чужой черновик сам собой даёт 404. По этим правилам обычный пользователь может удалить и чужой опубликованный пост: видимость и право менять — разные вещи, права на объект разберём в следующем уроке.",
    "tests": [
     {
      "input": "3\n1 vera pub\n2 oleg draft\n3 vera draft\n4\nvera user list -\nvera user retrieve 3\nvera user retrieve 2\nroot staff list -",
      "expected": "200 1\n200\n404\n200 1 2 3"
     },
     {
      "input": "1\n7 vera draft\n3\noleg user list -\nvera user destroy 7\nvera user retrieve 7",
      "expected": "200\n204\n404"
     },
     {
      "input": "2\n1 a pub\n2 b pub\n3\nc user destroy 1\nc user list -\nc user retrieve 1",
      "expected": "204\n200 2\n404"
     }
    ]
   },
   {
    "q": "Напишите обработку адресов целиком: по методу и адресу определите действие набора, зарегистрированного как «posts». Стандартные действия есть все шесть. Свои действия: publish (detail=True, POST) и titles (detail=False, GET).\n\nВходные данные:\nВ первой строке — число запросов n (от 1 до 50). Далее n строк «метод адрес». Метод — GET, POST, PUT, PATCH или DELETE. Адрес может быть любым, без пробелов и параметров.\n\nВыходные данные:\nДля каждого запроса одна строка. Если адрес подошёл и метод разрешён — имя действия, а для адресов с ключом ещё « pk=» и ключ. Если адрес подошёл, а метод нет — «405». Если адрес не подошёл — «404». Ключ — любая непустая строка без косой черты и точки. Адрес без косой черты в конце не подходит.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nROUTES = [\n    (r\"/posts/\", {\"GET\": \"list\", \"POST\": \"create\"}),\n    (r\"/posts/titles/\", {\"GET\": \"titles\"}),\n    (r\"/posts/(?P<pk>[^/.]+)/\", {\"GET\": \"retrieve\", \"PUT\": \"update\",\n                                \"PATCH\": \"partial_update\", \"DELETE\": \"destroy\"}),\n    (r\"/posts/(?P<pk>[^/.]+)/publish/\", {\"POST\": \"publish\"}),\n]\n\n\ndef resolve(method, path):\n    for pattern, mapping in ROUTES:\n        match = re.fullmatch(pattern, path)\n        if match:\n            if method not in mapping:\n                return \"405\"\n            pk = match.groupdict().get(\"pk\")\n            return mapping[method] + (f\" pk={pk}\" if pk else \"\")\n    return \"404\"\n\n\nfor _ in range(int(input())):\n    print(resolve(*input().split()))",
    "method": "Таблица маршрутов — это список пар «выражение, словарь методов». Просматриваем её сверху вниз и останавливаемся на первом подходящем адресе, как делает Django: поэтому DELETE /posts/titles/ даёт 405, а не удаление поста с ключом titles. fullmatch требует совпадения всей строки, и адрес без последней косой черты не подойдёт.",
    "tests": [
     {
      "input": "4\nGET /posts/\nPATCH /posts/12/\nPOST /posts/12/publish/\nGET /posts/titles/",
      "expected": "list\npartial_update pk=12\npublish pk=12\ntitles"
     },
     {
      "input": "4\nDELETE /posts/\nGET /posts/5/publish/\nDELETE /posts/titles/\nGET /posts",
      "expected": "405\n405\n405\n404"
     },
     {
      "input": "3\nGET /posts/a.b/\nDELETE /posts/abc/\nPOST /tags/",
      "expected": "404\ndestroy pk=abc\n404"
     }
    ]
   },
   {
    "q": "Соберите работающий «набор» в памяти: класс с действиями, который принимает запросы и возвращает ответы. Пост — это номер, заголовок и признак публикации (сначала False). Номера выдаются подряд, начиная с 1, и не используются повторно.\n\nВходные данные:\nВ первой строке — число запросов n (от 1 до 100). Далее n строк одного из видов: «create заголовок» (заголовок может содержать пробелы или отсутствовать), «list», «retrieve номер», «rename номер заголовок» (заголовок не пустой), «publish номер», «destroy номер».\n\nВыходные данные:\nДля каждого запроса одна строка. create: «201 номер», а без заголовка — «400». list: «200» и номера всех постов через пробел. retrieve и rename: «200 заголовок True» или «200 заголовок False» — с текущим состоянием. publish: «200», а если пост уже опубликован — «409». destroy: «204». Если поста с таким номером нет — «404».",
    "lang": "python",
    "starter": "",
    "solution": "class NotFound(Exception):\n    pass\n\n\nclass PostSet:\n    def __init__(self):\n        self.posts = {}\n        self.last = 0\n\n    def get_object(self, pk):\n        if pk not in self.posts:\n            raise NotFound\n        return self.posts[pk]\n\n    def create(self, title=\"\"):\n        if not title.strip():\n            return \"400\"\n        self.last += 1\n        self.posts[str(self.last)] = {\"title\": title, \"published\": False}\n        return f\"201 {self.last}\"\n\n    def list(self):\n        return \" \".join([\"200\", *self.posts])\n\n    def retrieve(self, pk):\n        post = self.get_object(pk)\n        return f\"200 {post['title']} {post['published']}\"\n\n    def rename(self, args):\n        pk, title = args.split(\" \", 1)\n        self.get_object(pk)[\"title\"] = title\n        return self.retrieve(pk)\n\n    def publish(self, pk):\n        post = self.get_object(pk)\n        if post[\"published\"]:\n            return \"409\"\n        post[\"published\"] = True\n        return \"200\"\n\n    def destroy(self, pk):\n        self.get_object(pk)\n        del self.posts[pk]\n        return \"204\"\n\n    def dispatch(self, line):\n        name, *args = line.split(\" \", 1)\n        try:\n            return getattr(self, name)(*args)\n        except NotFound:\n            return \"404\"\n\n\napi = PostSet()\nfor _ in range(int(input())):\n    print(api.dispatch(input()))",
    "method": "Устройство то же, что у ViewSet: метод dispatch выбирает действие по имени, объект всегда достаёт get_object, а ошибка «не найдено» превращается в ответ в одном месте. Поэтому в действиях нет повторяющихся проверок. Номер хранится в отдельном счётчике: если брать длину словаря, после удаления номера начнут повторяться.",
    "tests": [
     {
      "input": "5\ncreate Списки\ncreate Мои записи\nlist\npublish 2\nretrieve 2",
      "expected": "201 1\n201 2\n200 1 2\n200\n200 Мои записи True"
     },
     {
      "input": "5\ncreate\ncreate A\ndestroy 1\ncreate B\nlist",
      "expected": "400\n201 1\n204\n201 2\n200 2"
     },
     {
      "input": "6\nlist\nretrieve 1\ncreate A\npublish 1\npublish 1\nrename 1 New name",
      "expected": "200\n404\n201 1\n200\n409\n200 New name True"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Где в DRF лежит разобранное тело запроса, в том числе JSON?",
    "o": [
     "`request.data`",
     "`request.POST`",
     "`request.query_params`",
     "`request.json`"
    ],
    "a": 0,
    "e": "request.data работает для JSON, форм и файлов и для любых методов, а query_params — это параметры адреса после знака вопроса."
   },
   {
    "q": "Какой код должен вернуть успешный запрос на создание объекта?",
    "o": [
     "201",
     "200",
     "204",
     "202"
    ],
    "a": 0,
    "e": "201 Created. Код 204 без тела обычно возвращают после удаления."
   },
   {
    "q": "Клиент отправил `DELETE` на адрес, где описаны только `get` и `post`. Что ответит DRF?",
    "o": [
     "404, потому что такого адреса не существует",
     "403, потому что у клиента нет прав",
     "500 из-за отсутствия метода в классе",
     "405 и заголовок `Allow` со списком методов"
    ],
    "a": 3,
    "e": "Адрес есть, но метод не поддерживается: это 405 Method Not Allowed."
   },
   {
    "q": "Где правильно указать автора при создании через generic view?",
    "o": [
     "В поле `author` тела запроса от клиента",
     "В атрибуте `queryset` самого класса",
     "В методе `perform_create` через `serializer.save(...)`",
     "В параметре `lookup_field`"
    ],
    "a": 2,
    "e": "perform_create создан для таких дополнений: serializer.save(author=self.request.user). Данным клиента доверять нельзя."
   },
   {
    "q": "Почему внутри методов вызывают `self.get_queryset()`, а не `self.queryset`?",
    "o": [
     "`self.queryset` доступен только в шаблонах",
     "`self.queryset` выполнится один раз и запомнит результат",
     "`self.get_queryset()` пропускает проверку прав",
     "`self.queryset` работает только с SQLite"
    ],
    "a": 1,
    "e": "Атрибут класса общий для всех запросов. Метод каждый раз возвращает свежую копию набора."
   },
   {
    "q": "Нужны только список и просмотр одного объекта, без изменений. Какой класс подойдёт лучше?",
    "o": [
     "`ReadOnlyModelViewSet`",
     "`ModelViewSet`",
     "`ListCreateAPIView`",
     "`DestroyAPIView`"
    ],
    "a": 0,
    "e": "ReadOnlyModelViewSet содержит ровно два действия: list и retrieve."
   },
   {
    "q": "Какой адрес создаст `@action(detail=True, methods=[\"post\"]) def publish(...)` в наборе `posts`?",
    "o": [
     "`/posts/<pk>/publish/`",
     "`/posts/publish/`",
     "`/publish/posts/<pk>/`",
     "`/posts/<pk>?publish=1`"
    ],
    "a": 0,
    "e": "detail=True означает действие над одним объектом, поэтому в адресе есть его ключ."
   },
   {
    "q": "Какой метод HTTP разрешён у `@action`, если не указать `methods`?",
    "o": [
     "GET",
     "POST",
     "Все методы",
     "PUT и PATCH"
    ],
    "a": 0,
    "e": "По умолчанию только GET. Для действий, меняющих данные, укажите methods=[\"post\"]."
   },
   {
    "q": "Когда при регистрации в роутере обязательно указать `basename`?",
    "o": [
     "Когда в наборе есть свои действия `@action`",
     "Когда используется `DefaultRouter`",
     "Когда в адресе есть косая черта",
     "Когда в классе нет атрибута `queryset`"
    ],
    "a": 3,
    "e": "Имя по умолчанию берётся из модели в queryset. Если его нет, роутеру неоткуда узнать имя."
   },
   {
    "q": "Зачем в своём действии брать объект через `self.get_object()`?",
    "o": [
     "Он учитывает `get_queryset`, отвечает 404 и проверяет права",
     "Это быстрее, потому что результат хранится в кеше",
     "Иначе нельзя вернуть `Response` с данными",
     "Так объект сам сохранится после изменений"
    ],
    "a": 0,
    "e": "Прямой Post.objects.get(pk=pk) обойдёт видимость и права на объект, а при отсутствии записи даст ошибку 500."
   }
  ]
 }
]);
