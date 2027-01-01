addLessons("django", [
 {
  "id": "dj-2-3",
  "body": "## Зачем нужны представления-классы\nДо сих пор каждое представление было функцией. Посмотрите на три страницы любого сайта: список книг, список авторов, список заказов. Функции для них почти одинаковы: взять записи из базы, разбить на страницы, положить в контекст, отрисовать шаблон. Меняются только модель и имя шаблона.\n\n**Class-Based Views** (CBV, представления на основе классов) убирают это повторение. Общий ход работы уже написан в классах Django, а вы указываете только отличия: какая модель, какой шаблон, сколько записей на странице.\n\nВ уроке используем приложение `library` с двумя моделями:\n```python\nfrom django.db import models\nfrom django.urls import reverse\n\n\nclass Author(models.Model):\n    name = models.CharField(max_length=100)\n\n\nclass Book(models.Model):\n    title = models.CharField(max_length=200)\n    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name=\"books\")\n    price = models.PositiveIntegerField(default=0)\n    in_stock = models.BooleanField(default=True)\n\n    class Meta:\n        ordering = [\"title\"]\n\n    def __str__(self):\n        return self.title\n\n    def get_absolute_url(self):\n        return reverse(\"library:book_detail\", args=[self.pk])\n```\n\n## Класс View: один метод на каждый метод HTTP\nБазовый класс называется `View`. В функции мы писали `if request.method == \"POST\"`. В классе для каждого метода HTTP есть свой метод с именем маленькими буквами:\n```python\nfrom django.http import HttpResponse\nfrom django.views import View\n\n\nclass HelloView(View):\n    def get(self, request):\n        return HttpResponse(\"Привет!\")\n\n    def post(self, request):\n        return HttpResponse(\"Данные получены\")\n```\nВ `urls.py` класс подключают через `as_view()`:\n```python\nfrom django.urls import path\nfrom . import views\n\napp_name = \"library\"\nurlpatterns = [\n    path(\"hello/\", views.HelloView.as_view(), name=\"hello\"),\n]\n```\nФункция `path` ждёт именно функцию, а не класс. Метод `as_view()` создаёт такую функцию. На каждый запрос она делает три шага:\n- создаёт **новый** объект класса, поэтому данные разных посетителей не смешиваются;\n- сохраняет в нём `self.request`, `self.args` и `self.kwargs` (параметры пути);\n- вызывает `dispatch()`, а тот находит метод `get`, `post` или другой по имени HTTP-метода.\n\nЕсли метода нет, Django сам отвечает `405 Method Not Allowed` и перечисляет разрешённые методы в заголовке `Allow`. Запрос `PUT` к нашей странице получит 405 и `Allow: GET, POST, HEAD, OPTIONS`. Ответ на `HEAD` появляется вместе с `get`, а `options` есть у каждого `View`.\n\nСмысл `dispatch` легко показать на обычном Python:\n```python\nclass MiniView:\n    @classmethod\n    def as_view(cls):\n        def view(method, **kwargs):\n            self = cls()                                  # новый объект на каждый запрос\n            self.kwargs = kwargs\n            handler = getattr(self, method.lower(), None)\n            return handler(**kwargs) if handler else \"405\"\n        return view\n\n\nclass BookView(MiniView):\n    def get(self, pk):\n        return f\"книга {pk}\"\n\n\nview = BookView.as_view()\nprint(view(\"GET\", pk=5))     # книга 5\nprint(view(\"DELETE\", pk=5))  # 405\n```\n\n## TemplateView: просто страница\nДля страницы «О нас» запросы к базе не нужны. Хватит имени шаблона:\n```python\nfrom django.views.generic import TemplateView\n\n\nclass AboutView(TemplateView):\n    template_name = \"about.html\"\n```\nМожно обойтись без своего класса: `path(\"about/\", TemplateView.as_view(template_name=\"about.html\"))`. Через `as_view()` передают только те имена, которые уже есть в классе. Опечатка сразу даст `TypeError`.\n\n## ListView: список записей\n```python\nfrom django.views.generic import ListView\nfrom .models import Book\n\n\nclass BookListView(ListView):\n    model = Book\n```\nЭто полностью рабочее представление. Остальное Django берёт из соглашений:\n- записи — `Book.objects.all()`;\n- шаблон — `library/book_list.html`, то есть «приложение/модель_list.html»;\n- переменные шаблона — `object_list` и `book_list`, обе указывают на один список.\n\nСоглашения можно заменить своими значениями: `template_name` — шаблон, `context_object_name` — понятное имя списка в шаблоне.\n\n### Свой набор записей\nЧтобы отобрать записи, переопределяют метод `get_queryset()`. Здесь доступен `self.request`:\n```python\nfrom django.views.generic import ListView\nfrom .models import Book\n\n\nclass BookListView(ListView):\n    model = Book\n    context_object_name = \"books\"\n\n    def get_queryset(self):\n        books = super().get_queryset().select_related(\"author\")\n        query = self.request.GET.get(\"q\", \"\")\n        if query:\n            books = books.filter(title__icontains=query)\n        return books\n\n    def get_context_data(self, **kwargs):\n        context = super().get_context_data(**kwargs)\n        context[\"query\"] = self.request.GET.get(\"q\", \"\")\n        return context\n```\nМетод `get_context_data()` добавляет в контекст свои переменные. Сначала обязательно вызовите `super()`: он вернёт словарь, в котором уже лежат список и данные о страницах. В конце не забудьте `return context`.\n\n## Пагинация\nТысячу книг нельзя показывать на одной странице: это долго и неудобно. **Пагинация** делит список на части. В `ListView` достаточно одной строки:\n```python\nfrom django.views.generic import ListView\nfrom .models import Book\n\n\nclass BookListView(ListView):\n    model = Book\n    paginate_by = 10\n```\nНомер страницы берётся из адреса: `/books/?page=3`. Значение `last` означает последнюю страницу. Несуществующий номер даёт ответ 404.\n\nВнутри работает класс `Paginator`. Он годится и для функций, и для обычных списков:\n```python\nfrom django.core.paginator import Paginator\n\nbooks = [f\"Книга {i}\" for i in range(1, 24)]\npaginator = Paginator(books, 10)\npage = paginator.get_page(3)\nprint(paginator.count, paginator.num_pages)   # 23 3\nprint(page.object_list)                       # ['Книга 21', 'Книга 22', 'Книга 23']\nprint(page.start_index(), page.end_index())   # 21 23\nprint(page.has_previous(), page.has_next())   # True False\nprint(paginator.get_page(\"abc\").number)       # 1\nprint(paginator.get_page(99).number)          # 3\n```\nМетод `get_page` прощает ошибки: вместо мусора даёт первую страницу, вместо слишком большого номера — последнюю. `ListView` строже и отвечает 404.\n\nВ шаблон приходят `page_obj` (текущая страница), `paginator` и `is_paginated` (есть ли больше одной страницы):\n```html\n<ul>\n{% for book in books %}\n  <li><a href=\"{{ book.get_absolute_url }}\">{{ book.title }}</a></li>\n{% empty %}\n  <li>Книг пока нет</li>\n{% endfor %}\n</ul>\n{% if is_paginated %}\n  {% if page_obj.has_previous %}\n    <a href=\"{% querystring page=page_obj.previous_page_number %}\">Назад</a>\n  {% endif %}\n  Страница {{ page_obj.number }} из {{ paginator.num_pages }}\n  {% if page_obj.has_next %}\n    <a href=\"{% querystring page=page_obj.next_page_number %}\">Вперёд</a>\n  {% endif %}\n{% endif %}\n```\nТег `{% querystring %}` (Django 5.1 и новее) берёт текущие параметры адреса и меняет в них только `page`. Поэтому поиск `?q=django` не теряется при переходе на вторую страницу. Если написать `href=\"?page=2\"`, поиск сбросится.\n\n> Список для пагинации должен быть отсортирован. Иначе Django выдаст UnorderedObjectListWarning, а одна запись может попасть на две страницы сразу.\n\n## DetailView: одна запись\n```python\nfrom django.views.generic import DetailView\nfrom .models import Book\n\n\nclass BookDetailView(DetailView):\n    model = Book\n```\nВ маршруте нужен параметр `pk`: `path(\"<int:pk>/\", views.BookDetailView.as_view(), name=\"book_detail\")`. `DetailView` сам найдёт книгу и ответит 404, если её нет. Шаблон — `library/book_detail.html`, переменные — `object` и `book`. Вместо `pk` можно использовать поле-слаг: `<slug:slug>/`.\n\nЕсли в маршруте нет ни `pk`, ни `slug`, получите `AttributeError` с текстом «must be called with either an object pk or a slug in the URLconf».\n\n## CreateView, UpdateView, DeleteView\n`CreateView` сам создаёт ModelForm, показывает её, проверяет и сохраняет запись:\n```python\nfrom django.urls import reverse_lazy\nfrom django.views.generic import CreateView, DeleteView, UpdateView\nfrom .models import Book\n\n\nclass BookCreateView(CreateView):\n    model = Book\n    fields = [\"title\", \"author\", \"price\"]\n\n    def form_valid(self, form):\n        form.instance.in_stock = False      # новая книга ещё едет на склад\n        return super().form_valid(form)\n\n\nclass BookUpdateView(UpdateView):\n    model = Book\n    fields = [\"title\", \"price\"]\n\n\nclass BookDeleteView(DeleteView):\n    model = Book\n    success_url = reverse_lazy(\"library:book_list\")\n```\nХод работы тот же, что вы писали вручную:\n- `GET` — пустая форма, шаблон `library/book_form.html`;\n- `POST` с ошибками — та же страница с кодом 200 и сообщениями;\n- `POST` без ошибок — `form_valid()`, сохранение и перенаправление 302.\n\nКуда перенаправить? Сначала берётся `success_url`, а если его нет — `get_absolute_url()` сохранённой записи. Вместо `fields` можно указать готовую форму: `form_class = BookForm`.\n\nМетод `form_valid` — удобное место для полей, которых нет в форме. `form.instance` — это ещё не сохранённая запись.\n\n`UpdateView` использует тот же шаблон `book_form.html`, но форма заполнена. `DeleteView` на `GET` показывает страницу подтверждения `book_confirm_delete.html`, а удаляет только на `POST`.\n\n### Почему reverse_lazy\nАтрибут класса вычисляется при загрузке файла, когда маршруты ещё не готовы. `reverse` в этом месте вызовет ошибку. `reverse_lazy` отложит вычисление до первого использования. Внутри методов подходит обычный `reverse`.\n\n## Mixins: собираем поведение из частей\n**Миксин** — небольшой класс, который добавляет одну возможность. Сам по себе он не работает, его подмешивают к представлению. Сделаем заголовок страницы и отбор книг в наличии:\n```python\nfrom django.views.generic import ListView\nfrom .models import Book\n\n\nclass TitleMixin:\n    title = \"\"\n\n    def get_context_data(self, **kwargs):\n        context = super().get_context_data(**kwargs)\n        context[\"title\"] = self.title\n        return context\n\n\nclass InStockMixin:\n    def get_queryset(self):\n        return super().get_queryset().filter(in_stock=True)\n\n\nclass BookListView(TitleMixin, InStockMixin, ListView):\n    model = Book\n    title = \"Книги в наличии\"\n```\nКаждый миксин вызывает `super()` и передаёт работу дальше. Порядок поиска методов (MRO) идёт слева направо, поэтому **миксины пишут слева, а класс Django — последним**. Проверим, что будет при ошибке:\n```python\nclass ListBase:\n    def get_queryset(self):\n        return [\"в наличии\", \"нет в наличии\"]\n\n\nclass InStockMixin:\n    def get_queryset(self):\n        return [b for b in super().get_queryset() if b == \"в наличии\"]\n\n\nclass Good(InStockMixin, ListBase):\n    pass\n\n\nclass Bad(ListBase, InStockMixin):\n    pass\n\n\nprint(Good().get_queryset())  # ['в наличии']\nprint(Bad().get_queryset())   # ['в наличии', 'нет в наличии']\n```\nВо втором случае метод нашёлся в `ListBase`, который `super()` не вызывает. Миксин молча не сработал, и ошибки никто не увидел. Сами классы Django тоже собраны из миксинов: посмотрите `BookListView.__mro__`.\n\n## Функция или класс\nОба способа правильные, их можно смешивать в одном проекте.\n- **Класс** хорош для типовых страниц: список, карточка, создание, изменение, удаление. Мало кода, легко повторно использовать.\n- **Функция** лучше, когда логика необычная: несколько форм на странице, длинная последовательность шагов. Её проще читать сверху вниз.\n\nХороший признак: если вы переопределили пять методов класса и боретесь с ним, напишите функцию. Если третий раз копируете функцию и меняете в ней модель, возьмите класс.\n\n## Типичные ошибки\n- `path(\"hello/\", HelloView)` без `as_view()` — `TypeError: View.__init__() takes 1 positional argument but 2 were given`.\n- `CreateView` без `fields` и `form_class` — ошибка `ImproperlyConfigured`.\n- Метод без `return`: «The view … didn't return an HttpResponse object. It returned None instead».\n- `queryset = Book.objects.all()` безопасен, а `queryset = list(Book.objects.all())` — нет: список прочитается один раз при запуске и застынет.\n- Данные одного запроса нельзя хранить в атрибуте класса: он общий для всех. Пишите их в `self`.\n\n## Итоги\n- Класс-представление подключают через `as_view()`, на каждый запрос создаётся новый объект.\n- `ListView` и `DetailView` показывают записи, `CreateView`, `UpdateView`, `DeleteView` меняют их.\n- Отбор записей — в `get_queryset()`, свои переменные — в `get_context_data()`, дополнительные поля — в `form_valid()`.\n- `paginate_by` включает страницы, но нужен порядок сортировки.\n- Миксины стоят слева и всегда вызывают `super()`.",
  "tasks": [
   {
    "q": "Изобразите метод dispatch. У представления есть несколько обработчиков. По методу запроса решите, что ответить.\n\nПравила: если обработчик для метода есть, он вызывается. Метод HEAD работает, если есть GET. Иначе ответ — 405 и список разрешённых методов: HEAD добавляется сразу после GET, остальные идут в порядке ввода. Метод OPTIONS в этой задаче не учитываем.\n\nВходные данные:\nВ первой строке — методы, для которых есть обработчики, маленькими буквами через пробел (от 1 до 5, без повторов, head среди них нет). Во второй строке — метод запроса большими буквами.\n\nВыходные данные:\nОдна строка: «200 имя_обработчика», например «200 get» (для HEAD это тоже get), или «405 Allow: GET, HEAD, POST» со списком через запятую и пробел.",
    "lang": "python",
    "starter": "",
    "solution": "handlers = input().split()\nmethod = input().strip().lower()\nname = \"get\" if method == \"head\" else method\nif name in handlers:\n    print(\"200\", name)\nelse:\n    allow = []\n    for handler in handlers:\n        allow.append(handler.upper())\n        if handler == \"get\":\n            allow.append(\"HEAD\")\n    print(\"405 Allow:\", \", \".join(allow))",
    "method": "Имя HTTP-метода переводим в нижний регистр и ищем обработчик с таким именем. Так же поступает View.dispatch. Для HEAD Django использует обработчик get, поэтому он доступен вместе с ним.",
    "tests": [
     {
      "input": "get post\nPOST",
      "expected": "200 post"
     },
     {
      "input": "post get\nDELETE",
      "expected": "405 Allow: POST, GET, HEAD"
     },
     {
      "input": "get\nHEAD",
      "expected": "200 get"
     }
    ]
   },
   {
    "q": "Найдите имя шаблона, которое классы Django возьмут по соглашению. Окончания: ListView — list, DetailView — detail, CreateView и UpdateView — form, DeleteView — confirm_delete. Путь состоит из приложения, косой черты, имени модели маленькими буквами, подчёркивания, окончания и «.html».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). В каждой из следующих n строк — класс, приложение и модель через пробел, например «ListView library Book». Иногда в строке есть четвёртое слово — значение template_name, тогда берётся оно.\n\nВыходные данные:\nn строк — путь к шаблону для каждого представления.",
    "lang": "python",
    "starter": "",
    "solution": "SUFFIX = {\n    \"ListView\": \"list\",\n    \"DetailView\": \"detail\",\n    \"CreateView\": \"form\",\n    \"UpdateView\": \"form\",\n    \"DeleteView\": \"confirm_delete\",\n}\nfor _ in range(int(input())):\n    parts = input().split()\n    if len(parts) == 4:\n        print(parts[3])\n    else:\n        view, app, model = parts\n        print(f\"{app}/{model.lower()}_{SUFFIX[view]}.html\")",
    "method": "Соглашения хранятся в словаре. Явное template_name всегда важнее. Обратите внимание: создание и изменение используют один шаблон формы.",
    "tests": [
     {
      "input": "2\nListView library Book\nDeleteView library Book",
      "expected": "library/book_list.html\nlibrary/book_confirm_delete.html"
     },
     {
      "input": "3\nCreateView shop OrderItem\nUpdateView shop OrderItem\nDetailView shop Order shop/receipt.html",
      "expected": "shop/orderitem_form.html\nshop/orderitem_form.html\nshop/receipt.html"
     },
     {
      "input": "1\nDetailView blog Post",
      "expected": "blog/post_detail.html"
     }
    ]
   },
   {
    "q": "Напишите представление-класс PingView на основе View. На запрос GET оно отвечает текстом pong через HttpResponse. Ниже добавьте маршрут для файла urls.py.\n\nЧто нужно написать:\nИмпорты HttpResponse и View, класс PingView с методом get, затем одну строку path с адресом ping/, представлением PingView и именем ping. Весь ответ — код на Python, список urlpatterns можно не писать.",
    "lang": "text",
    "starter": "from django.http import HttpResponse\nfrom django.urls import path",
    "solution": "from django.http import HttpResponse\nfrom django.urls import path\nfrom django.views import View\n\n\nclass PingView(View):\n    def get(self, request):\n        return HttpResponse(\"pong\")\n\n\npath(\"ping/\", PingView.as_view(), name=\"ping\")",
    "method": "Метод класса назван так же, как метод HTTP, и возвращает ответ. В path передаём не сам класс, а результат PingView.as_view() — функцию, которую ждёт Django.",
    "tests": [
     {
      "check": "has(/from\\s+django\\.views(\\.generic|\\.generic\\.base)?\\s+import\\s+[^\\n]*\\bView\\b/) && has(/class\\s+PingView\\s*\\(\\s*View\\s*\\)\\s*:/)",
      "label": "Класс PingView наследует View"
     },
     {
      "check": "has(/def\\s+get\\s*\\(\\s*self\\s*,\\s*request\\b[^)]*\\)[^:]*:[\\s\\S]*return\\s+HttpResponse\\s*\\(\\s*(content\\s*=\\s*)?[\"']pong[\"']/)",
      "label": "Метод get возвращает pong"
     },
     {
      "check": "has(/path\\s*\\(\\s*[\"']ping\\/[\"']\\s*,\\s*(views\\.)?PingView\\.as_view\\(\\s*\\)\\s*,\\s*name\\s*=\\s*[\"']ping[\"']\\s*,?\\s*\\)/)",
      "label": "Маршрут использует as_view()"
     }
    ]
   },
   {
    "q": "Сосчитайте страницу так, как это делает ListView с параметром paginate_by. Номер страницы приходит из адреса: целое число или слово last (последняя страница). Если номер меньше 1, больше числа страниц или вообще не число, ответ — 404. Пустой список считается одной пустой страницей.\n\nВходные данные:\nВ первой строке — два целых числа: количество записей (от 0 до 10000) и записей на странице (от 1 до 100). Во второй строке — номер страницы из адреса, одно слово.\n\nВыходные данные:\nЕсли страница есть: в первой строке «Страница 3 из 3», во второй «записи 21-23» (номера первой и последней записи, счёт с 1) или «записей нет» для пустого списка. Иначе — одно число 404.",
    "lang": "python",
    "starter": "",
    "solution": "count, per_page = map(int, input().split())\nraw = input().strip()\npages = max(1, (count + per_page - 1) // per_page)\nif raw == \"last\":\n    number = pages\nelse:\n    try:\n        number = int(raw)\n    except ValueError:\n        number = 0\nif not 1 <= number <= pages:\n    print(404)\nelse:\n    print(f\"Страница {number} из {pages}\")\n    start = (number - 1) * per_page + 1\n    end = min(number * per_page, count)\n    print(f\"записи {start}-{end}\" if count else \"записей нет\")",
    "method": "Число страниц — деление с округлением вверх. Последняя страница может быть неполной, поэтому конец ограничиваем через min. Мусор в адресе превращаем в заведомо неверный номер и обрабатываем в одном месте.",
    "tests": [
     {
      "input": "23 10\nlast",
      "expected": "Страница 3 из 3\nзаписи 21-23"
     },
     {
      "input": "20 10\n3",
      "expected": "404"
     },
     {
      "input": "0 10\n1",
      "expected": "Страница 1 из 1\nзаписей нет"
     }
    ]
   },
   {
    "q": "Напишите представление BookListView для модели Book. На странице должно быть 20 книг, в шаблоне список называется books. Показывайте только книги в наличии: поле in_stock равно True.\n\nЧто нужно написать:\nКласс BookListView на основе ListView. Отбор сделайте в методе get_queryset через super(). Импорты уже есть.",
    "lang": "text",
    "starter": "from django.views.generic import ListView\nfrom .models import Book",
    "solution": "from django.views.generic import ListView\nfrom .models import Book\n\n\nclass BookListView(ListView):\n    model = Book\n    context_object_name = \"books\"\n    paginate_by = 20\n\n    def get_queryset(self):\n        return super().get_queryset().filter(in_stock=True)",
    "method": "Три атрибута описывают отличия от стандартного поведения. В get_queryset берём набор из базового класса и сужаем его. Запрос остаётся ленивым, поэтому пагинация прочитает из базы только нужные 20 строк.",
    "tests": [
     {
      "check": "has(/class\\s+BookListView\\s*\\(\\s*ListView\\s*\\)\\s*:/) && has(/^model\\s*=\\s*Book$/m)",
      "label": "Класс и модель указаны"
     },
     {
      "check": "has(/^paginate_by\\s*=\\s*20$/m) && has(/^context_object_name\\s*=\\s*[\"']books[\"']$/m)",
      "label": "20 книг на странице, имя books"
     },
     {
      "check": "has(/def\\s+get_queryset\\s*\\(\\s*self\\s*\\)[^:]*:[\\s\\S]*super\\(\\)\\.get_queryset\\(\\s*\\)[\\s\\S]*\\.filter\\(\\s*in_stock\\s*=\\s*True\\s*\\)/) && has(/return\\b/)",
      "label": "Отбор в get_queryset через super()"
     }
    ]
   },
   {
    "q": "Проверьте, как миксины собирают контекст. Каждый миксин добавляет в словарь одну пару по образцу:\ncontext = super().get_context_data(); context[ключ] = значение; return context.\nБазовый класс возвращает пустой словарь. Создайте классы через type(имя, базовые_классы, атрибуты) или рассуждайте по MRO.\n\nВходные данные:\nВ первой строке — целое число миксинов n (от 1 до 10). В каждой из следующих n строк — имя миксина, ключ и значение (слова без пробелов) через пробел. Миксины перечислены слева направо, как в заголовке класса. Имена миксинов разные, ключи могут повторяться.\n\nВыходные данные:\nИтоговый контекст: пары «ключ=значение», по одной на строке, в алфавитном порядке ключей.",
    "lang": "python",
    "starter": "",
    "solution": "class Base:\n    def get_context_data(self):\n        return {}\n\n\ndef make_mixin(name, key, value):\n    def get_context_data(self):\n        context = super(mixin, self).get_context_data()\n        context[key] = value\n        return context\n\n    mixin = type(name, (), {\"get_context_data\": get_context_data})\n    return mixin\n\n\nmixins = [make_mixin(*input().split()) for _ in range(int(input()))]\nPage = type(\"Page\", (*mixins, Base), {})\nfor key, value in sorted(Page().get_context_data().items()):\n    print(f\"{key}={value}\")",
    "method": "Вызовы super() уходят направо, до Base, а запись в словарь идёт на обратном пути — справа налево. Значит, самый левый миксин пишет последним и побеждает при одинаковых ключах. В функции, созданной вне класса, короткий super() не работает, поэтому указаны класс и self. Простое решение без классов: пройти миксины справа налево и записывать пары в словарь.",
    "tests": [
     {
      "input": "2\nTitleMixin title Книги\nMenuMixin menu main",
      "expected": "menu=main\ntitle=Книги"
     },
     {
      "input": "3\nAMixin title левый\nBMixin title средний\nCMixin title правый",
      "expected": "title=левый"
     },
     {
      "input": "3\nAMixin x 1\nBMixin y 2\nCMixin x 3",
      "expected": "x=1\ny=2"
     }
    ]
   },
   {
    "q": "Смоделируйте поиск записи в DetailView. Запрос содержит параметр пути pk или slug. Если параметр называется иначе, Django сообщает о неверной настройке. Если записи нет — ответ 404.\n\nВходные данные:\nВ первой строке — целое число книг n (от 1 до 100). В каждой из следующих n строк — pk (целое число), slug (слово) и название (одно или несколько слов) через пробел. Затем целое число запросов m (от 1 до 100) и m строк вида «имя=значение», например pk=3 или slug=dune. Значение pk всегда целое.\n\nВыходные данные:\nm строк: «200 название», «404» или «ошибка: нужен pk или slug».",
    "lang": "python",
    "starter": "",
    "solution": "by_pk, by_slug = {}, {}\nfor _ in range(int(input())):\n    pk, slug, title = input().split(maxsplit=2)\n    by_pk[int(pk)] = title\n    by_slug[slug] = title\nfor _ in range(int(input())):\n    name, value = input().split(\"=\", 1)\n    if name == \"pk\":\n        title = by_pk.get(int(value))\n    elif name == \"slug\":\n        title = by_slug.get(value)\n    else:\n        print(\"ошибка: нужен pk или slug\")\n        continue\n    print(\"404\" if title is None else f\"200 {title}\")",
    "method": "Два словаря дают быстрый поиск по каждому полю. Отсутствие записи — обычная ситуация для посетителя (404), а неверное имя параметра — ошибка программиста, поэтому ответы разные.",
    "tests": [
     {
      "input": "2\n1 dune Дюна\n2 solaris Солярис\n3\npk=2\nslug=dune\npk=9",
      "expected": "200 Солярис\n200 Дюна\n404"
     },
     {
      "input": "1\n7 war Война и мир\n2\nid=7\nslug=war",
      "expected": "ошибка: нужен pk или slug\n200 Война и мир"
     },
     {
      "input": "1\n1 a Книга\n2\nslug=b\npk=01",
      "expected": "404\n200 Книга"
     }
    ]
   },
   {
    "q": "Исправьте код коллеги. Страница должна показывать только дешёвые книги, но показывает все. Кроме того, при импорте файла возникает ошибка в success_url.\n\nЧто нужно написать:\nПолный исправленный код. Поставьте миксин на правильное место в классе CheapBookListView, в миксине сужайте набор из super(), а в BookDeleteView замените reverse на функцию, которую можно вызывать в атрибуте класса. Порог цены остаётся прежним: price__lt=500.",
    "lang": "text",
    "starter": "from django.urls import reverse\nfrom django.views.generic import DeleteView, ListView\nfrom .models import Book\n\n\nclass CheapMixin:\n    def get_queryset(self):\n        return Book.objects.filter(price__lt=500)\n\n\nclass CheapBookListView(ListView, CheapMixin):\n    model = Book\n\n\nclass BookDeleteView(DeleteView):\n    model = Book\n    success_url = reverse(\"library:book_list\")",
    "solution": "from django.urls import reverse_lazy\nfrom django.views.generic import DeleteView, ListView\nfrom .models import Book\n\n\nclass CheapMixin:\n    def get_queryset(self):\n        return super().get_queryset().filter(price__lt=500)\n\n\nclass CheapBookListView(CheapMixin, ListView):\n    model = Book\n\n\nclass BookDeleteView(DeleteView):\n    model = Book\n    success_url = reverse_lazy(\"library:book_list\")",
    "method": "Поиск метода идёт слева направо, поэтому ListView.get_queryset закрывал метод миксина. Вызов super() вместо Book.objects позволяет сочетать миксин с другими отборами. Функция reverse_lazy откладывает поиск адреса до первого запроса, когда маршруты уже загружены.",
    "tests": [
     {
      "check": "has(/class\\s+CheapBookListView\\s*\\(\\s*CheapMixin\\s*,\\s*ListView\\s*,?\\s*\\)\\s*:/)",
      "label": "Миксин стоит перед ListView"
     },
     {
      "check": "has(/class\\s+CheapMixin[\\s\\S]*def\\s+get_queryset[\\s\\S]*super\\(\\)\\.get_queryset\\(\\s*\\)[\\s\\S]*\\.filter\\(\\s*price__lt\\s*=\\s*500\\s*\\)[\\s\\S]*class\\s+CheapBookListView/)",
      "label": "Миксин продолжает цепочку super()"
     },
     {
      "check": "has(/import\\s+[^\\n]*\\breverse_lazy\\b/) && has(/success_url\\s*=\\s*reverse_lazy\\s*\\(\\s*[\"']library:book_list[\"']\\s*\\)/)",
      "label": "Используется reverse_lazy"
     }
    ]
   },
   {
    "q": "Смоделируйте CreateView с методами form_valid и form_invalid. Форма книги имеет поля title (обязательно, не длиннее 20 символов) и price (целое число от 0). Ошибка одного поля не мешает проверить другое. Правильная книга сохраняется и получает следующий номер, начиная с 1.\n\nВходные данные:\nВ первой строке — целое число запросов n (от 1 до 50). Каждый запрос — одна строка: слово GET или «POST title|price», например «POST Дюна|500». Поля разделены символом |, вокруг них могут быть лишние пробелы, само поле может быть пустым.\n\nВыходные данные:\nДля GET — «200 пустая форма». Для правильного POST — «302 /books/номер/». Для ошибочного — «200 ошибки: » и имена неверных полей через запятую и пробел, сначала title, потом price. В последней строке — «сохранено: k».",
    "lang": "python",
    "starter": "class CreateView:\n    def post(self, data):\n        errors = self.validate(data)\n        if errors:\n            return self.form_invalid(errors)\n        return self.form_valid(data)\n\n\nclass BookCreateView(CreateView):\n    saved = []",
    "solution": "class CreateView:\n    def get(self):\n        return \"200 пустая форма\"\n\n    def post(self, data):\n        errors = self.validate(data)\n        if errors:\n            return self.form_invalid(errors)\n        return self.form_valid(data)\n\n    def form_invalid(self, errors):\n        return \"200 ошибки: \" + \", \".join(errors)\n\n\nclass BookCreateView(CreateView):\n    saved = []\n\n    def validate(self, data):\n        errors = []\n        if not data[\"title\"] or len(data[\"title\"]) > 20:\n            errors.append(\"title\")\n        try:\n            ok = int(data[\"price\"]) >= 0\n        except ValueError:\n            ok = False\n        if not ok:\n            errors.append(\"price\")\n        return errors\n\n    def form_valid(self, data):\n        self.saved.append(data)\n        return f\"302 /books/{len(self.saved)}/\"\n\n\nfor _ in range(int(input())):\n    line = input()\n    view = BookCreateView()\n    if line.strip() == \"GET\":\n        print(view.get())\n    else:\n        title, price = line.removeprefix(\"POST\").split(\"|\")\n        print(view.post({\"title\": title.strip(), \"price\": price.strip()}))\nprint(\"сохранено:\", len(BookCreateView.saved))",
    "method": "Общий ход работы живёт в базовом классе, а подробности — в наследнике. Для каждого запроса создаётся новый объект, как в as_view(). Список saved здесь играет роль базы данных, поэтому он нарочно общий. Ошибки формы возвращают код 200 с той же страницей, а успех — перенаправление.",
    "tests": [
     {
      "input": "3\nGET\nPOST Дюна|500\nPOST |-1",
      "expected": "200 пустая форма\n302 /books/1/\n200 ошибки: title, price\nсохранено: 1"
     },
     {
      "input": "3\nPOST Очень длинное название книги|10\nPOST Солярис|много\nPOST Солярис | 0",
      "expected": "200 ошибки: title\n200 ошибки: price\n302 /books/1/\nсохранено: 1"
     },
     {
      "input": "2\nPOST А|1\nPOST Б|2",
      "expected": "302 /books/1/\n302 /books/2/\nсохранено: 2"
     }
    ]
   },
   {
    "q": "Соберите маленький ListView с поиском, сортировкой и страницами. Порядок работы: отбор, затем сортировка, затем деление на страницы.\n\nПоиск q — без учёта регистра, подстрока в названии. Сортировка ordering — одно из значений title, -title, price, -price; любое другое значение заменяется на title. При равных ценах книги идут по названию от А к Я в обоих направлениях. Страница page — целое число; если такой страницы нет, ответ 404. Пустой результат считается одной пустой страницей.\n\nВходные данные:\nВ первой строке — целое число книг n (от 1 до 100) и размер страницы (от 1 до 20). В каждой из следующих n строк — «название;цена», названия не повторяются. В последней строке — параметры в виде «q=дюна&ordering=-price&page=1». Любой параметр может отсутствовать: тогда q пустой, ordering равен title, page равен 1. Строка может быть пустой.\n\nВыходные данные:\nСтроки «название — цена» выбранной страницы, затем «страница X из Y». Если страницы нет — только число 404.",
    "lang": "python",
    "starter": "",
    "solution": "class ListView:\n    paginate_by = 10\n    ordering_fields = (\"title\", \"-title\", \"price\", \"-price\")\n\n    def __init__(self, items, params):\n        self.items = items\n        self.params = params\n\n    def get_queryset(self):\n        query = self.params.get(\"q\", \"\").lower()\n        return [b for b in self.items if query in b[0].lower()]\n\n    def sort(self, books):\n        ordering = self.params.get(\"ordering\", \"title\")\n        if ordering not in self.ordering_fields:\n            ordering = \"title\"\n        books = sorted(books, key=lambda b: b[0])\n        index = 0 if ordering.endswith(\"title\") else 1\n        return sorted(books, key=lambda b: b[index], reverse=ordering.startswith(\"-\"))\n\n    def render(self):\n        books = self.sort(self.get_queryset())\n        size = self.paginate_by\n        pages = max(1, (len(books) + size - 1) // size)\n        number = int(self.params.get(\"page\", \"1\"))\n        if not 1 <= number <= pages:\n            return \"404\"\n        part = books[(number - 1) * size:number * size]\n        lines = [f\"{title} — {price}\" for title, price in part]\n        return \"\\n\".join(lines + [f\"страница {number} из {pages}\"])\n\n\nn, ListView.paginate_by = map(int, input().split())\nitems = []\nfor _ in range(n):\n    title, price = input().split(\";\")\n    items.append((title, int(price)))\ntry:\n    raw = input().strip()\nexcept EOFError:\n    raw = \"\"\nparams = dict(pair.split(\"=\", 1) for pair in raw.split(\"&\") if pair)\nprint(ListView(items, params).render())",
    "method": "Каждый шаг — отдельный метод, поэтому наследник сможет заменить один из них. Сортировка в Python устойчивая, даже с reverse=True: сначала сортируем по названию, потом по цене, и порядок названий сохраняется. Список разрешённых значений сортировки важен и в настоящем проекте: нельзя передавать в order_by любую строку из адреса.",
    "tests": [
     {
      "input": "4 2\nДюна;500\nСолярис;300\nДети Дюны;500\nПикник;200\nordering=-price&page=1",
      "expected": "Дети Дюны — 500\nДюна — 500\nстраница 1 из 2"
     },
     {
      "input": "4 2\nДюна;500\nСолярис;300\nДети Дюны;600\nПикник;200\nq=ДЮН&ordering=secret",
      "expected": "Дети Дюны — 600\nДюна — 500\nстраница 1 из 1"
     },
     {
      "input": "2 2\nДюна;500\nСолярис;300\npage=2",
      "expected": "404"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Зачем в urls.py пишут BookListView.as_view(), а не просто BookListView?",
    "o": [
     "так Django заранее загружает записи модели из базы",
     "так класс получает имя маршрута из параметра name",
     "path ждёт функцию, и as_view() создаёт её из класса",
     "без скобок Django не найдёт шаблон этого класса"
    ],
    "a": 2,
    "e": "path вызывает представление как функцию с request. as_view() возвращает функцию, которая на каждый запрос создаёт новый объект класса."
   },
   {
    "q": "Класс наследует View и имеет только метод get. Что получит запрос DELETE?",
    "o": [
     "ответ 405 Method Not Allowed",
     "ответ 404 Not Found",
     "ответ 500 с текстом ошибки",
     "результат метода get"
    ],
    "a": 0,
    "e": "Метод dispatch не находит обработчик delete и отвечает 405, перечисляя разрешённые методы в заголовке Allow."
   },
   {
    "q": "Какой шаблон по умолчанию возьмёт ListView с моделью Book из приложения library?",
    "o": [
     "library/books.html",
     "library/book_list.html",
     "book/library_list.html",
     "library/list_book.html"
    ],
    "a": 1,
    "e": "Соглашение: приложение, косая черта, модель маленькими буквами и окончание _list.html."
   },
   {
    "q": "Где правильнее отобрать записи по параметру из адреса?",
    "o": [
     "в атрибуте класса queryset",
     "в методе as_view()",
     "в методе get_queryset()",
     "в методе __str__ модели"
    ],
    "a": 2,
    "e": "В get_queryset() доступен self.request. Атрибут класса вычисляется при загрузке файла, когда запроса ещё нет."
   },
   {
    "q": "Почему миксин с методом get_queryset пишут левее ListView?",
    "o": [
     "Django загружает классы слева направо и правые не видит",
     "иначе Python сообщит о синтаксической ошибке",
     "Python ищет методы слева направо, и миксин должен сработать первым",
     "левый класс получает доступ к базе данных раньше"
    ],
    "a": 2,
    "e": "Если ListView левее, его get_queryset найдётся первым и не вызовет super(). Миксин молча не сработает."
   },
   {
    "q": "Список разбит на страницы без сортировки. Чем это опасно?",
    "o": [
     "Django покажет только первую страницу",
     "база данных удалит повторяющиеся записи",
     "одна запись может оказаться на двух страницах, а другая пропасть",
     "все страницы станут длиннее, чем paginate_by"
    ],
    "a": 2,
    "e": "Без сортировки база может вернуть строки в разном порядке для разных страниц. Django предупреждает об этом: UnorderedObjectListWarning."
   },
   {
    "q": "Форма в CreateView заполнена с ошибкой. Что ответит сервер?",
    "o": [
     "302 и перенаправление на список",
     "200 и ту же страницу с формой и сообщениями",
     "404, потому что запись не создана",
     "405, потому что метод POST запрещён"
    ],
    "a": 1,
    "e": "Ошибка ввода — обычная ситуация: форма показывается снова с введёнными данными. Перенаправление бывает только после сохранения."
   },
   {
    "q": "Почему в success_url используют reverse_lazy?",
    "o": [
     "reverse работает только внутри шаблонов",
     "атрибут класса вычисляется, когда маршруты ещё не загружены",
     "reverse_lazy быстрее отправляет ответ пользователю",
     "reverse нельзя использовать с именами приложений"
    ],
    "a": 1,
    "e": "reverse_lazy откладывает поиск адреса до первого использования. Внутри методов обычный reverse тоже подходит."
   },
   {
    "q": "Что сделает paginate_by = 10 при запросе ?page=99, если страниц всего три?",
    "o": [
     "откроется третья страница",
     "откроется первая страница",
     "откроется пустая страница 99",
     "представление ответит 404"
    ],
    "a": 3,
    "e": "ListView строго проверяет номер. Прощает ошибки только метод get_page класса Paginator."
   },
   {
    "q": "Когда функция обычно лучше класса?",
    "o": [
     "когда нужно показать список записей со страницами",
     "когда логика страницы необычная и состоит из многих своих шагов",
     "когда одинаковый код повторяется для пяти моделей",
     "когда страница просто выводит одну запись"
    ],
    "a": 1,
    "e": "Типовые страницы короче на классах. Необычный сценарий легче читать в функции, сверху вниз."
   }
  ]
 },
 {
  "id": "dj-2-4",
  "body": "## Что такое аутентификация\n**Аутентификация** отвечает на вопрос «кто вы?». Человек вводит имя и пароль, сайт проверяет их и запоминает посетителя до выхода. Следующий вопрос — «что вам можно?» — называется авторизацией, ему посвящён следующий урок.\n\nПисать вход самому опасно: легко ошибиться в хранении пароля или в перенаправлении. В Django всё готово. За это отвечает приложение `django.contrib.auth`, которое `startproject` уже добавил в `INSTALLED_APPS`, и `AuthenticationMiddleware` в настройке `MIDDLEWARE`. Оно кладёт текущего посетителя в `request.user`.\n\n## Пользователи\nПользователь — обычная модель с готовыми полями:\n- `username` — имя для входа, не повторяется;\n- `password` — **хеш** пароля, а не сам пароль;\n- `email`, `first_name`, `last_name`;\n- `is_active` — можно ли входить. Вместо удаления человека часто ставят `False`;\n- `is_staff` — пускать ли в админ-панель;\n- `is_superuser` — можно всё, без проверки прав;\n- `last_login`, `date_joined` — даты.\n\nАдминистратора создают командой `python manage.py createsuperuser`. Обычного пользователя в коде создают так:\n```python\nfrom django.contrib.auth import authenticate, get_user_model\n\ndef demo():                                    # вызовите в python manage.py shell\n    User = get_user_model()\n    user = User.objects.create_user(\"anna\", email=\"anna@example.com\", password=\"Kniga-2030\")\n    print(user.password[:28])                  # pbkdf2_sha256$1500000$xYd0q7\n    print(user.check_password(\"Kniga-2030\"))   # True\n    print(authenticate(username=\"anna\", password=\"bad\"))         # None\n    print(authenticate(username=\"anna\", password=\"Kniga-2030\"))  # anna\n```\nЗапомните три правила:\n- создавайте через `create_user`, а не `create`. Метод `create` запишет пароль открытым текстом, и войти с ним будет нельзя;\n- меняйте пароль через `user.set_password(\"новый\")`, а затем `user.save()`;\n- проверяйте вход через `authenticate()`. Она возвращает пользователя или `None`. Если `is_active` равно `False`, тоже будет `None`.\n\n### Как хранится пароль\nСтрока в базе состоит из четырёх частей через `$`: алгоритм, число повторов, соль и хеш. **Хеш** нельзя превратить обратно в пароль. **Соль** — случайная добавка, своя у каждого: одинаковые пароли дают разные хеши. Большое число повторов нарочно делает проверку медленной, чтобы украденную базу было дорого подбирать. Идея в миниатюре:\n```python\nimport hashlib\n\ndef make_hash(password, salt):\n    return hashlib.sha256((salt + password).encode()).hexdigest()\n\nprint(make_hash(\"12345\", \"aa\")[:12])  # 8947e92ac952\nprint(make_hash(\"12345\", \"bb\")[:12])  # 1d13e49fe493\n```\nЭто только учебная модель. Один проход sha256 слишком быстрый, в настоящем проекте оставьте хеширование Django.\n\n## Своя модель пользователя\nРано или поздно понадобится телефон, дата рождения или вход по почте. Поэтому **в новом проекте сразу создавайте свою модель**, даже пустую, до первой команды `migrate`. Поменять модель в работающем проекте очень трудно: на неё ссылаются другие таблицы.\n\nСоздайте приложение `accounts`, добавьте его в `INSTALLED_APPS`. Файл `accounts/models.py`:\n```python\nfrom django.contrib.auth.models import AbstractUser\nfrom django.db import models\n\n\nclass User(AbstractUser):\n    phone = models.CharField(\"телефон\", max_length=20, blank=True)\n```\nИ строка в `settings.py`:\n```python\nAUTH_USER_MODEL = \"accounts.User\"   # приложение.Модель\n```\nТеперь `makemigrations` и `migrate`. `AbstractUser` сохраняет все стандартные поля. Есть ещё `AbstractBaseUser` — почти пустая основа, где всё пишут сами. Для большинства проектов хватает первого.\n\nБольше нигде не пишите `from django.contrib.auth.models import User`. Используйте:\n- в моделях — `settings.AUTH_USER_MODEL`: `models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)`;\n- в остальном коде — функцию `get_user_model()`.\n\n## Вход и выход\nГотовые представления лежат в `django.contrib.auth.views`. Файл `accounts/urls.py`:\n```python\nfrom django.contrib.auth import views as auth_views\nfrom django.urls import path\n\napp_name = \"accounts\"\nurlpatterns = [\n    path(\"login/\", auth_views.LoginView.as_view(), name=\"login\"),\n    path(\"logout/\", auth_views.LogoutView.as_view(), name=\"logout\"),\n]\n```\nТри настройки в `settings.py` говорят, куда вести человека:\n```python\nLOGIN_URL = \"accounts:login\"                 # куда отправить гостя\nLOGIN_REDIRECT_URL = \"library:book_list\"     # куда после входа\nLOGOUT_REDIRECT_URL = \"library:book_list\"    # куда после выхода\n```\nШаблон входа нужно создать самим: `templates/registration/login.html`.\n```html\n<h1>Вход</h1>\n<form method=\"post\">\n  {% csrf_token %}\n  {{ form.as_p }}\n  <button>Войти</button>\n</form>\n```\nПри ошибке Django не уточняет, что именно неверно: имя или пароль. Это сделано специально, иначе злоумышленник узнал бы, какие имена существуют.\n\n### Выход — только POST\nНачиная с Django 5.0 `LogoutView` отвечает на GET-запрос кодом 405. Ссылка `<a href=\"/accounts/logout/\">` не сработает, нужна маленькая форма. Меню сайта:\n```html\n{% if user.is_authenticated %}\n  Привет, {{ user.username }}!\n  <form method=\"post\" action=\"{% url 'accounts:logout' %}\">\n    {% csrf_token %}\n    <button>Выйти</button>\n  </form>\n{% else %}\n  <a href=\"{% url 'accounts:login' %}\">Войти</a>\n{% endif %}\n```\nПричина простая. Переход по ссылке не должен ничего менять: иначе чужая страница с картинкой `src=\".../logout/\"` выкидывала бы людей с сайта.\n\nПеременная `user` есть в каждом шаблоне. У гостя это `AnonymousUser`: имя пустое, `is_authenticated` равно `False`. Это свойство, а не метод: пишите его без скобок.\n\n### Вход в своём коде\nВнутри `LoginView` работают две функции, и иногда они нужны отдельно:\n- `authenticate(request, username=..., password=...)` проверяет данные;\n- `login(request, user)` запоминает пользователя в сессии. При этом ключ сессии меняется, чтобы чужой старый ключ не подошёл. `logout(request)` очищает сессию полностью.\n\n## Регистрация\nСтраницы регистрации в Django нет, зато есть форма `UserCreationForm`. Она спрашивает пароль дважды, проверяет его и сохраняет хеш. Со своей моделью пользователя форму надо унаследовать. Файл `accounts/forms.py`:\n```python\nfrom django.contrib.auth.forms import UserCreationForm\nfrom .models import User\n\n\nclass RegisterForm(UserCreationForm):\n    class Meta(UserCreationForm.Meta):\n        model = User\n        fields = [\"username\", \"email\"]\n```\nПоля паролей писать в `fields` не надо: они объявлены в самой форме. Представление:\n```python\nfrom django.contrib.auth import login\nfrom django.urls import reverse_lazy\nfrom django.views.generic import CreateView\nfrom .forms import RegisterForm\n\n\nclass RegisterView(CreateView):\n    form_class = RegisterForm\n    template_name = \"registration/register.html\"\n    success_url = reverse_lazy(\"accounts:profile\")\n\n    def form_valid(self, form):\n        response = super().form_valid(form)   # пользователь сохранён\n        login(self.request, self.object)      # сразу входим\n        return response\n```\n\n### Проверка пароля\nПравила записаны в настройке `AUTH_PASSWORD_VALIDATORS`. По умолчанию их четыре: пароль не похож на данные пользователя, не короче 8 символов, не входит в список распространённых, не состоит из одних цифр. Для пароля `12345` форма покажет сразу три сообщения: слишком короткий, слишком распространён, только цифры.\n\nПравила работают в формах. Метод `create_user` их **не** проверяет; в своём коде вызывайте `validate_password(пароль, user)` из `django.contrib.auth.password_validation`.\n\n## Смена пароля\nГотовы и страница смены пароля, и восстановление по письму:\n```python\nfrom django.contrib.auth import views as auth_views\nfrom django.urls import path, reverse_lazy\n\nurlpatterns = [\n    path(\"password/\", auth_views.PasswordChangeView.as_view(\n        template_name=\"registration/change.html\",\n        success_url=reverse_lazy(\"accounts:profile\"),\n    ), name=\"password_change\"),\n]\n```\n`PasswordChangeView` просит старый пароль и дважды новый. После смены **остальные сессии этого человека закрываются**: в сессии хранится отпечаток хеша пароля, и он больше не совпадает. Вход на других устройствах придётся повторить, а текущий сохранится. Если меняете пароль вручную через `set_password`, вызовите `update_session_auth_hash(request, user)`, иначе человека выкинет и здесь.\n\nИмя шаблона мы указали своё не случайно. Стандартное имя `registration/password_change_form.html` есть и у админ-панели, поэтому вместо вашей страницы может открыться её.\n\nВосстановление — цепочка из четырёх представлений: `PasswordResetView` (ввод почты), `PasswordResetDoneView`, `PasswordResetConfirmView` (ссылка из письма), `PasswordResetCompleteView`. Ссылка одноразовая и действует трое суток (настройка `PASSWORD_RESET_TIMEOUT`, 259200 секунд). Для разработки письма выводят в терминал:\n```python\nMAILERS = {\n    \"default\": {\"BACKEND\": \"django.core.mail.backends.console.EmailBackend\"},\n}\n```\nТак пишут с Django 6.1, и `startproject` уже добавил эту настройку. В более старых версиях и проектах вы встретите одну строку: `EMAIL_BACKEND = \"django.core.mail.backends.console.EmailBackend\"`.\n\n## login_required: страницы только для своих\n```python\nfrom django.contrib.auth.decorators import login_required\nfrom django.shortcuts import render\n\n\n@login_required\ndef profile(request):\n    return render(request, \"accounts/profile.html\")\n```\nГость получит перенаправление на `/accounts/login/?next=/accounts/profile/`. Параметр `next` запоминает, куда он шёл, и после входа `LoginView` вернёт его туда. Для классов есть миксин, он стоит **самым левым**:\n```python\nfrom django.contrib.auth.mixins import LoginRequiredMixin\nfrom django.views.generic import ListView\nfrom .models import Book\n\n\nclass MyBooksView(LoginRequiredMixin, ListView):\n    model = Book\n\n    def get_queryset(self):\n        return super().get_queryset().filter(owner=self.request.user)\n```\nЗдесь у книги есть поле `owner` — внешний ключ на пользователя. В представлении создания его заполняют в `form_valid`: `form.instance.owner = self.request.user`. Никогда не берите владельца из поля формы: посетитель подставит чужой номер.\n\nЕсли закрыт почти весь сайт, удобнее обратный порядок (Django 5.1 и новее). Добавьте `django.contrib.auth.middleware.LoginRequiredMiddleware` в `MIDDLEWARE` после `AuthenticationMiddleware`, а открытые страницы пометьте декоратором `@login_not_required`. Тогда забытая страница окажется закрытой, а не открытой.\n\n### Опасный next\nПараметр `next` пишет посетитель. Если слепо перенаправлять по нему, злоумышленник пришлёт ссылку `/login/?next=https://evil.example/`: человек войдёт на настоящем сайте и окажется на поддельном. `LoginView` такой адрес проверяет и не использует. В своём коде делайте так же:\n```python\nfrom django.utils.http import url_has_allowed_host_and_scheme\n\nfor url in [\"/books/\", \"https://evil.example/\", \"//evil.example/\"]:\n    print(url, url_has_allowed_host_and_scheme(url, allowed_hosts={\"shop.ru\"}))\n# /books/ True\n# https://evil.example/ False\n# //evil.example/ False\n```\nАдрес с двумя косыми в начале выглядит как внутренний, но браузер откроет чужой сайт.\n\n## Типичные ошибки\n- Сначала выполнили `migrate`, а потом решили завести свою модель пользователя. Делайте это первым шагом проекта.\n- `User.objects.create(username=\"a\", password=\"123\")` — в базе открытый пароль.\n- Забыли проверить `user.is_authenticated` и обратились к полю `phone`: у `AnonymousUser` его нет, будет `AttributeError`.\n- Скрыли ссылку в шаблоне, но не закрыли само представление. Адрес можно ввести вручную.\n\n## Итоги\n- `request.user` — текущий пользователь или `AnonymousUser`.\n- Пароль хранится хешем с солью; создавайте людей через `create_user`.\n- Своя модель на основе `AbstractUser` и `AUTH_USER_MODEL` — до первой миграции.\n- Вход, выход, смена и восстановление пароля уже написаны, нужны маршруты и шаблоны.\n- Страницы закрывают через `login_required` или `LoginRequiredMixin`.",
  "tasks": [
   {
    "q": "Разберите строки из поля password. Правильная строка состоит ровно из четырёх непустых частей через знак $: алгоритм, число повторов (целое), соль, хеш. Всё остальное означает, что пароль записали открытым текстом.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). В каждой из следующих n строк — имя пользователя и значение поля password через пробел. Пробелов внутри значения нет.\n\nВыходные данные:\nn строк. Для правильной строки: «anna: pbkdf2_sha256, повторов 1500000, соль xYd0». Для неправильной: «raw: ОПАСНО, открытый пароль».",
    "lang": "python",
    "starter": "",
    "solution": "for _ in range(int(input())):\n    name, value = input().split(maxsplit=1)\n    parts = value.split(\"$\")\n    if len(parts) == 4 and all(parts) and parts[1].isdigit():\n        algorithm, count, salt, digest = parts\n        print(f\"{name}: {algorithm}, повторов {count}, соль {salt}\")\n    else:\n        print(f\"{name}: ОПАСНО, открытый пароль\")",
    "method": "Функция all(parts) проверяет, что пустых частей нет. Строка без знаков $ появляется, если пользователя создали методом create вместо create_user. Сам пароль в сообщении не печатаем: журналы читают многие.",
    "tests": [
     {
      "input": "2\nanna pbkdf2_sha256$1500000$xYd0$En7lBEZz\nraw 12345",
      "expected": "anna: pbkdf2_sha256, повторов 1500000, соль xYd0\nraw: ОПАСНО, открытый пароль"
     },
     {
      "input": "2\nivan qwe$rty\nolga pbkdf2_sha256$много$aa$bb",
      "expected": "ivan: ОПАСНО, открытый пароль\nolga: ОПАСНО, открытый пароль"
     },
     {
      "input": "1\npetr scrypt$16384$ab12$ff09",
      "expected": "petr: scrypt, повторов 16384, соль ab12"
     }
    ]
   },
   {
    "q": "Напишите кусок шаблона для меню сайта. Вошедший пользователь видит своё имя и кнопку выхода, гость — ссылку на вход. Помните, что выход работает только методом POST.\n\nЧто нужно написать:\nШаблон Django: условие if по свойству is_authenticated с веткой else; имя через переменную user.username; форма с методом post, адресом маршрута accounts:logout, тегом csrf_token и кнопкой; для гостя — ссылка на маршрут accounts:login. Адреса получайте тегом url.",
    "lang": "text",
    "starter": "{% if user.is_authenticated %}\n\n{% endif %}",
    "solution": "{% if user.is_authenticated %}\n  {{ user.username }}\n  <form method=\"post\" action=\"{% url 'accounts:logout' %}\">\n    {% csrf_token %}\n    <button>Выйти</button>\n  </form>\n{% else %}\n  <a href=\"{% url 'accounts:login' %}\">Войти</a>\n{% endif %}",
    "method": "Ссылка отправляет запрос GET, а LogoutView отвечает на него кодом 405, поэтому нужна форма. Без csrf_token запрос POST будет отклонён с кодом 403. Свойство is_authenticated пишется без скобок.",
    "tests": [
     {
      "check": "has(/\\{%\\s*if\\s+(request\\.)?user\\.is_authenticated\\s*%\\}[\\s\\S]*\\{%\\s*else\\s*%\\}[\\s\\S]*\\{%\\s*endif\\s*%\\}/) && has(/\\{\\{\\s*(request\\.)?user(\\.username|\\.get_username)?\\s*\\}\\}/)",
      "label": "Есть условие с веткой для гостя и имя"
     },
     {
      "check": "has(/<form\\b(?=[^%>]*method\\s*=\\s*[\"']?post)?(?=[\\s\\S]*?\\{%\\s*url\\s+[\"']accounts:logout[\"']\\s*%\\})/i) && has(/method\\s*=\\s*[\"']?post/i) && has(/<form[\\s\\S]*\\{%\\s*csrf_token\\s*%\\}[\\s\\S]*<(button|input)\\b[\\s\\S]*<\\/form>/i) && !has(/<a\\b[^>]*accounts:logout/i)",
      "label": "Выход — форма POST с csrf_token и кнопкой"
     },
     {
      "check": "has(/else\\s*%\\}[\\s\\S]*<a\\s[^>]*href\\s*=\\s*[\"']?\\s*\\{%\\s*url\\s+[\"']accounts:login[\"']\\s*%\\}/i)",
      "label": "Гостю показана ссылка на вход"
     }
    ]
   },
   {
    "q": "Проверьте новый пароль по четырём правилам, похожим на правила Django:\n- длина меньше 8 символов — «короткий»;\n- пароль есть в списке распространённых — «распространённый»;\n- состоит только из цифр — «только цифры»;\n- содержит имя пользователя или само содержится в имени — «похож на имя».\nВторое и четвёртое правила не учитывают регистр букв.\n\nВходные данные:\nВ первой строке — распространённые пароли через пробел (от 1 до 100). Во второй — имя пользователя. В третьей — целое число паролей n (от 1 до 20), затем n строк с паролями без пробелов.\n\nВыходные данные:\nn строк: «подходит» или нарушенные правила через запятую и пробел в том порядке, в котором они перечислены в условии.",
    "lang": "python",
    "starter": "",
    "solution": "common = {p.lower() for p in input().split()}\nusername = input().strip().lower()\n\nRULES = [\n    (\"короткий\", lambda p: len(p) < 8),\n    (\"распространённый\", lambda p: p.lower() in common),\n    (\"только цифры\", lambda p: p.isdigit()),\n    (\"похож на имя\", lambda p: username in p.lower() or p.lower() in username),\n]\nfor _ in range(int(input())):\n    password = input().strip()\n    errors = [text for text, broken in RULES if broken(password)]\n    print(\", \".join(errors) or \"подходит\")",
    "method": "Правила хранятся списком, поэтому легко добавить новое. Django тоже показывает все нарушения сразу: человеку не придётся исправлять пароль по одному замечанию. Настоящее сравнение с именем сложнее, оно измеряет похожесть строк.",
    "tests": [
     {
      "input": "12345 qwerty password\nanna\n3\n12345\nAnna-sova-77\nSova-77-les",
      "expected": "короткий, распространённый, только цифры\nпохож на имя\nподходит"
     },
     {
      "input": "qwertyui 11111111\nolga\n2\nQwertyUI\n11111111",
      "expected": "распространённый\nраспространённый, только цифры"
     },
     {
      "input": "abc\naleksandr\n2\nsandr\n2030203020",
      "expected": "короткий, похож на имя\nтолько цифры"
     }
    ]
   },
   {
    "q": "Создайте свою модель пользователя для нового проекта. Кроме стандартных полей у пользователя должна быть дата рождения birthday, которую можно не указывать. Приложение называется accounts, модель — User.\n\nЧто нужно написать:\nСодержимое models.py: импорты, класс User на основе AbstractUser, поле birthday типа DateField с параметрами null=True и blank=True. Ниже — одна строка для settings.py с настройкой AUTH_USER_MODEL.",
    "lang": "text",
    "starter": "from django.db import models",
    "solution": "from django.contrib.auth.models import AbstractUser\nfrom django.db import models\n\n\nclass User(AbstractUser):\n    birthday = models.DateField(null=True, blank=True)\n\n\nAUTH_USER_MODEL = \"accounts.User\"",
    "method": "AbstractUser уже содержит имя, почту, пароль и флаги, мы только добавляем поле. null=True разрешает пустое значение в базе, blank=True — в форме. Настройка хранит строку «приложение.Модель», а не путь к файлу. Сделайте это до первой команды migrate.",
    "tests": [
     {
      "check": "has(/from\\s+django\\.contrib\\.auth\\.models\\s+import\\s+[^\\n]*\\bAbstractUser\\b/) && has(/class\\s+User\\s*\\(\\s*AbstractUser\\s*,?\\s*\\)\\s*:/)",
      "label": "Класс User наследует AbstractUser"
     },
     {
      "check": "has(/birthday\\s*=\\s*models\\.DateField\\s*\\((?=[^)]*null\\s*=\\s*True)(?=[^)]*blank\\s*=\\s*True)[^)]*\\)/)",
      "label": "Поле birthday необязательное"
     },
     {
      "check": "has(/^AUTH_USER_MODEL\\s*=\\s*[\"']accounts\\.User[\"']$/m)",
      "label": "Настройка указывает на accounts.User"
     }
    ]
   },
   {
    "q": "Смоделируйте login_required. Вошедший пользователь получает страницу, гость — перенаправление на страницу входа с параметром next. В next кладут весь адрес, но знаки, у которых есть особый смысл (например ? = &) и буквы не из латиницы, кодируют функцией quote из urllib.parse. Знак / остаётся как есть: quote(адрес, safe=\"/\").\n\nВходные данные:\nВ первой строке — закрытые адреса: начала путей через пробел (от 1 до 10), например «/profile/ /orders/». Во второй — целое число запросов n (от 1 до 20). В каждой из следующих n строк — слово guest или user и адрес запроса через пробел. В адресе нет пробелов.\n\nВыходные данные:\nn строк: «200» или «302 /login/?next=закодированный_адрес».",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import quote\n\nclosed = tuple(input().split())\nfor _ in range(int(input())):\n    who, url = input().split()\n    if who == \"guest\" and url.startswith(closed):\n        print(\"302 /login/?next=\" + quote(url, safe=\"/\"))\n    else:\n        print(\"200\")",
    "method": "Метод startswith принимает кортеж вариантов. Без кодирования адрес «/orders/?page=2&sort=date» сломался бы: после знака & начался бы новый параметр, и next потерял бы конец.",
    "tests": [
     {
      "input": "/profile/ /orders/\n3\nguest /orders/?page=2&sort=date\nuser /orders/\nguest /books/",
      "expected": "302 /login/?next=/orders/%3Fpage%3D2%26sort%3Ddate\n200\n200"
     },
     {
      "input": "/my/\n2\nguest /my/\nguest /my/книги/",
      "expected": "302 /login/?next=/my/\n302 /login/?next=/my/%D0%BA%D0%BD%D0%B8%D0%B3%D0%B8/"
     },
     {
      "input": "/admin/\n1\nuser /admin/",
      "expected": "200"
     }
    ]
   },
   {
    "q": "Напишите форму регистрации RegisterForm для своей модели пользователя и представление RegisterView, которое сразу выполняет вход.\n\nЧто нужно написать:\nКласс RegisterForm на основе UserCreationForm с вложенным классом Meta: модель User, поля username и email. Класс RegisterView на основе CreateView: form_class, template_name \"registration/register.html\", success_url с reverse_lazy(\"accounts:profile\") и метод form_valid, который вызывает super().form_valid(form), затем login(self.request, self.object) и возвращает ответ. Импорты уже есть.",
    "lang": "text",
    "starter": "from django.contrib.auth import login\nfrom django.contrib.auth.forms import UserCreationForm\nfrom django.urls import reverse_lazy\nfrom django.views.generic import CreateView\nfrom .models import User",
    "solution": "from django.contrib.auth import login\nfrom django.contrib.auth.forms import UserCreationForm\nfrom django.urls import reverse_lazy\nfrom django.views.generic import CreateView\nfrom .models import User\n\n\nclass RegisterForm(UserCreationForm):\n    class Meta(UserCreationForm.Meta):\n        model = User\n        fields = [\"username\", \"email\"]\n\n\nclass RegisterView(CreateView):\n    form_class = RegisterForm\n    template_name = \"registration/register.html\"\n    success_url = reverse_lazy(\"accounts:profile\")\n\n    def form_valid(self, form):\n        response = super().form_valid(form)\n        login(self.request, self.object)\n        return response",
    "method": "Базовая форма привязана к стандартной модели, поэтому в Meta указываем свою. Поля паролей форма добавляет сама. Войти можно только после super().form_valid(form): до этого пользователь ещё не сохранён и self.object пуст.",
    "tests": [
     {
      "check": "has(/class\\s+RegisterForm\\s*\\(\\s*UserCreationForm\\s*\\)\\s*:\\s*class\\s+Meta\\b[^:]*:/) && has(/^model\\s*=\\s*(User|get_user_model\\(\\))$/m) && has(/fields\\s*=\\s*[\\[(]\\s*[\"']username[\"']\\s*,\\s*[\"']email[\"']\\s*,?\\s*[\\])]/)",
      "label": "Форма связана со своей моделью"
     },
     {
      "check": "has(/class\\s+RegisterView\\s*\\(\\s*CreateView\\s*\\)\\s*:/) && has(/^form_class\\s*=\\s*RegisterForm$/m) && has(/template_name\\s*=\\s*[\"']registration\\/register\\.html[\"']/) && has(/success_url\\s*=\\s*reverse_lazy\\(\\s*[\"']accounts:profile[\"']\\s*\\)/)",
      "label": "Представление настроено"
     },
     {
      "check": "has(/def\\s+form_valid\\s*\\(\\s*self\\s*,\\s*form\\s*\\)[^:]*:[\\s\\S]*super\\(\\)\\.form_valid\\(\\s*form\\s*\\)[\\s\\S]*\\blogin\\(\\s*self\\.request\\s*,\\s*(user\\s*=\\s*)?(self\\.object|user)\\b[^)]*\\)[\\s\\S]*return\\b/)",
      "label": "Вход после сохранения"
     }
    ]
   },
   {
    "q": "Напишите учебную модель входа с функциями create_user, authenticate и set_active. Пароль хранится как sha256 от строки «соль + пароль», солью для простоты служит имя пользователя. Функция authenticate возвращает пользователя или None; неактивный пользователь войти не может.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 50). Каждая команда — одна строка:\n«create имя пароль», «login имя пароль», «block имя», «show имя». Имена и пароли без пробелов. Команды block и show всегда называют существующего пользователя.\n\nВыходные данные:\ncreate: «создан» или «имя занято». login: «вход выполнен» или «неверное имя или пароль» (одинаковый ответ на все причины отказа). block: «заблокирован». show: первые 8 символов хеша.",
    "lang": "python",
    "starter": "import hashlib\n\nusers = {}\n\ndef make_hash(name, password):\n    return hashlib.sha256((name + password).encode()).hexdigest()",
    "solution": "import hashlib\n\nusers = {}\n\n\ndef make_hash(name, password):\n    return hashlib.sha256((name + password).encode()).hexdigest()\n\n\ndef create_user(name, password):\n    if name in users:\n        return \"имя занято\"\n    users[name] = {\"password\": make_hash(name, password), \"is_active\": True}\n    return \"создан\"\n\n\ndef authenticate(name, password):\n    user = users.get(name)\n    if user is None or user[\"password\"] != make_hash(name, password):\n        return None\n    return user if user[\"is_active\"] else None\n\n\nfor _ in range(int(input())):\n    command, name, *rest = input().split()\n    if command == \"create\":\n        print(create_user(name, rest[0]))\n    elif command == \"login\":\n        ok = authenticate(name, rest[0]) is not None\n        print(\"вход выполнен\" if ok else \"неверное имя или пароль\")\n    elif command == \"block\":\n        users[name][\"is_active\"] = False\n        print(\"заблокирован\")\n    else:\n        print(users[name][\"password\"][:8])",
    "method": "Хеш вычисляем заново и сравниваем с сохранённым: сам пароль нигде не лежит. Ответ на неверное имя и неверный пароль одинаков, чтобы нельзя было узнать чужие имена. В настоящем проекте соль случайная, а хеширование медленное, этим занимается Django.",
    "tests": [
     {
      "input": "4\ncreate anna sova77\nlogin anna sova77\nlogin anna SOVA77\nlogin olga sova77",
      "expected": "создан\nвход выполнен\nневерное имя или пароль\nневерное имя или пароль"
     },
     {
      "input": "5\ncreate ivan a1\ncreate ivan b2\nlogin ivan b2\nblock ivan\nlogin ivan a1",
      "expected": "создан\nимя занято\nневерное имя или пароль\nзаблокирован\nневерное имя или пароль"
     },
     {
      "input": "4\ncreate a 12345\ncreate b 12345\nshow a\nshow b",
      "expected": "создан\nсоздан\n62080f96\ne3601389"
     }
    ]
   },
   {
    "q": "Защитите вход от опасного параметра next. Решите, куда перенаправить человека.\n\nАдрес разрешён в двух случаях: он начинается с одной косой черты, а второй символ не косая / и не обратная косая \\; или он начинается с «https://» и имя сайта после этого (до следующей косой черты, знака ? или конца строки) совпадает с нашим. Во всех остальных случаях, включая пустой next, нужен адрес по умолчанию.\n\nВходные данные:\nВ первой строке — имя нашего сайта, например shop.ru. Во второй — адрес по умолчанию. В третьей — целое число n (от 1 до 20). В каждой из следующих n строк — «next=значение», значение может быть пустым.\n\nВыходные данные:\nn строк — адрес перенаправления: само значение next или адрес по умолчанию.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nhost = input().strip()\ndefault = input().strip()\n\n\ndef is_safe(url):\n    if re.match(r\"/(?![/\\\\])\", url):\n        return True\n    found = re.match(r\"https://([^/?]*)\", url)\n    return bool(found) and found[1] == host\n\n\nfor _ in range(int(input())):\n    url = input().strip().removeprefix(\"next=\")\n    print(url if is_safe(url) else default)",
    "method": "Проверяем, что адрес точно хороший, а не ищем плохие: забытый вариант окажется закрытым. Запись (?![/\\\\]) означает «дальше не стоит косая черта». Имя сайта сравниваем целиком, иначе подойдёт https://shop.ru.evil.example/. В проекте используйте готовую функцию url_has_allowed_host_and_scheme: она знает ещё больше хитростей.",
    "tests": [
     {
      "input": "shop.ru\n/books/\n4\nnext=/orders/?page=2\nnext=//evil.example/\nnext=https://shop.ru/cart/\nnext=https://shop.ru.evil.example/",
      "expected": "/orders/?page=2\n/books/\nhttps://shop.ru/cart/\n/books/"
     },
     {
      "input": "shop.ru\n/\n3\nnext=\nnext=/\nnext=/\\evil.example",
      "expected": "/\n/\n/"
     },
     {
      "input": "my.site\n/home/\n3\nnext=javascript:alert(1)\nnext=http://my.site/\nnext=https://my.site",
      "expected": "/home/\n/home/\nhttps://my.site"
     }
    ]
   },
   {
    "q": "Закройте две страницы от гостей. Функция profile показывает профиль, класс OrderListView — заказы. Каждый пользователь должен видеть только свои заказы: у модели Order есть поле user.\n\nЧто нужно написать:\nПолный код: импорты декоратора login_required и миксина LoginRequiredMixin, декоратор над функцией, миксин в классе на правильном месте, метод get_queryset с отбором user=self.request.user через super().",
    "lang": "text",
    "starter": "from django.shortcuts import render\nfrom django.views.generic import ListView\nfrom .models import Order\n\n\ndef profile(request):\n    return render(request, \"accounts/profile.html\")\n\n\nclass OrderListView(ListView):\n    model = Order",
    "solution": "from django.contrib.auth.decorators import login_required\nfrom django.contrib.auth.mixins import LoginRequiredMixin\nfrom django.shortcuts import render\nfrom django.views.generic import ListView\nfrom .models import Order\n\n\n@login_required\ndef profile(request):\n    return render(request, \"accounts/profile.html\")\n\n\nclass OrderListView(LoginRequiredMixin, ListView):\n    model = Order\n\n    def get_queryset(self):\n        return super().get_queryset().filter(user=self.request.user)",
    "method": "Декоратор проверяет вход до вызова функции. Миксин стоит слева, чтобы его dispatch сработал раньше обработчика get. Одной проверки входа мало: без отбора по user любой вошедший увидел бы чужие заказы.",
    "tests": [
     {
      "check": "has(/import\\s+[^\\n]*\\blogin_required\\b/) && has(/@login_required(\\(\\s*\\))?\\s*\\ndef\\s+profile\\s*\\(/)",
      "label": "Функция закрыта декоратором"
     },
     {
      "check": "has(/import\\s+[^\\n]*\\bLoginRequiredMixin\\b/) && has(/class\\s+OrderListView\\s*\\(\\s*LoginRequiredMixin\\s*,\\s*ListView\\s*,?\\s*\\)\\s*:/)",
      "label": "Миксин стоит левее ListView"
     },
     {
      "check": "has(/def\\s+get_queryset\\s*\\(\\s*self\\s*\\)[^:]*:[\\s\\S]*super\\(\\)\\.get_queryset\\(\\s*\\)[\\s\\S]*\\.filter\\(\\s*user\\s*=\\s*self\\.request\\.user\\s*\\)/) && has(/return\\b/)",
      "label": "Видны только свои заказы"
     }
    ]
   },
   {
    "q": "Смоделируйте сессии и смену пароля. При входе создаётся сессия: её номер — s1, s2, s3 и так далее по порядку входов. В сессии хранятся имя и отпечаток пароля. Сессия действует, пока отпечаток совпадает с текущим паролем пользователя.\n\nПри смене пароля текущая сессия получает новый отпечаток и продолжает работать, остальные сессии этого пользователя становятся недействительными. Если новый пароль равен старому, ни одна сессия не теряется. Выход удаляет сессию.\n\nВходные данные:\nВ первой строке — целое число пользователей k (от 1 до 10), затем k строк «имя пароль». Далее целое число команд n (от 1 до 50) и n строк: «login имя пароль», «open сессия», «change сессия новый_пароль», «logout сессия». Имя в login всегда известно. Неизвестная или удалённая сессия считается гостем.\n\nВыходные данные:\nlogin: номер сессии или «отказ». open: имя пользователя или «гость». change: «пароль изменён» или «гость», если сессия недействительна. logout: «выход» в любом случае.",
    "lang": "python",
    "starter": "",
    "solution": "passwords = {}\nfor _ in range(int(input())):\n    name, password = input().split()\n    passwords[name] = password\nsessions = {}\ncreated = 0\n\n\ndef get_user(key):\n    session = sessions.get(key)\n    if session and session[\"hash\"] == passwords[session[\"user\"]]:\n        return session[\"user\"]\n    return None\n\n\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"login\":\n        name, password = args\n        if passwords[name] != password:\n            print(\"отказ\")\n            continue\n        created += 1\n        sessions[f\"s{created}\"] = {\"user\": name, \"hash\": password}\n        print(f\"s{created}\")\n    elif command == \"open\":\n        print(get_user(args[0]) or \"гость\")\n    elif command == \"change\":\n        key, new = args\n        user = get_user(key)\n        if user is None:\n            print(\"гость\")\n            continue\n        passwords[user] = new\n        sessions[key][\"hash\"] = new\n        print(\"пароль изменён\")\n    else:\n        sessions.pop(args[0], None)\n        print(\"выход\")",
    "method": "Не нужно искать и удалять чужие сессии: они сами перестают совпадать с новым паролем. Так работает и Django. Строка sessions[key][\"hash\"] = new — аналог функции update_session_auth_hash. Если её забыть, человек сам себя выкинет с сайта. Ради простоты в модели хранится сам пароль; Django хранит отпечаток его хеша.",
    "tests": [
     {
      "input": "1\nanna old\n6\nlogin anna old\nlogin anna old\nchange s1 new\nopen s1\nopen s2\nlogin anna old",
      "expected": "s1\ns2\nпароль изменён\nanna\nгость\nотказ"
     },
     {
      "input": "2\na 1\nb 2\n6\nlogin a 1\nlogin b 2\nchange s1 9\nopen s2\nlogout s1\nopen s1",
      "expected": "s1\ns2\nпароль изменён\nb\nвыход\nгость"
     },
     {
      "input": "1\nivan p\n5\nlogin ivan p\nlogin ivan p\nchange s2 q\nchange s1 z\nopen s7",
      "expected": "s1\ns2\nпароль изменён\nгость\nгость"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "На какой вопрос отвечает аутентификация?",
    "o": [
     "что этому посетителю разрешено",
     "кто этот посетитель",
     "сколько страниц он открыл",
     "с какого устройства он пришёл"
    ],
    "a": 1,
    "e": "Аутентификация устанавливает личность. Права проверяет авторизация, это следующий шаг."
   },
   {
    "q": "Почему пользователя создают методом create_user, а не create?",
    "o": [
     "create_user отправляет письмо с подтверждением",
     "create_user сохраняет хеш пароля, а create — открытый текст",
     "create не умеет работать с моделью пользователя",
     "create_user сразу выполняет вход на сайт"
    ],
    "a": 1,
    "e": "После create в базе лежит сам пароль. Это опасно, и войти тоже не получится: проверка ждёт строку с хешем."
   },
   {
    "q": "Зачем к паролю добавляют соль?",
    "o": [
     "чтобы пароль можно было восстановить из хеша",
     "чтобы у одинаковых паролей были разные хеши",
     "чтобы строка в базе стала короче",
     "чтобы пароль прошёл проверку на длину"
    ],
    "a": 1,
    "e": "Соль случайна и своя у каждого. Злоумышленник не сможет взломать всех сразу по готовой таблице хешей."
   },
   {
    "q": "Когда лучше создать свою модель пользователя?",
    "o": [
     "в начале проекта, до первой команды migrate",
     "когда понадобится первое дополнительное поле",
     "после того, как зарегистрируются первые люди",
     "только перед запуском на сервере"
    ],
    "a": 0,
    "e": "На таблицу пользователей ссылаются другие таблицы, и позже сменить модель очень трудно."
   },
   {
    "q": "Как сослаться на пользователя в поле ForeignKey другой модели?",
    "o": [
     "через request.user",
     "через строку \"auth.User\" в любом проекте",
     "через функцию authenticate()",
     "через settings.AUTH_USER_MODEL"
    ],
    "a": 3,
    "e": "Настройка всегда указывает на действующую модель, даже если её заменили своей."
   },
   {
    "q": "Ссылка на LogoutView возвращает 405. Почему?",
    "o": [
     "выход принимает только POST, а ссылка отправляет GET",
     "в шаблоне забыли тег csrf_token",
     "пользователь уже вышел из системы",
     "для выхода нужны права администратора"
    ],
    "a": 0,
    "e": "С Django 5.0 выход работает только методом POST. Нужна форма с csrf_token и кнопкой."
   },
   {
    "q": "Что увидит гость, открыв страницу с @login_required?",
    "o": [
     "ответ 404, как будто страницы нет",
     "ту же страницу, но без имени пользователя",
     "перенаправление на страницу входа с параметром next",
     "ответ 500 с описанием ошибки"
    ],
    "a": 2,
    "e": "Декоратор отвечает 302, а в next записывает исходный адрес, чтобы вернуть человека после входа."
   },
   {
    "q": "Где должен стоять LoginRequiredMixin?",
    "o": [
     "самым правым, после ListView",
     "самым левым в списке базовых классов",
     "внутри метода get_queryset",
     "в атрибуте template_name"
    ],
    "a": 1,
    "e": "Поиск методов идёт слева направо. Проверка входа должна сработать раньше, чем код представления."
   },
   {
    "q": "Чем опасен непроверенный параметр next?",
    "o": [
     "он раскрывает пароль в адресной строке",
     "он удаляет сессию пользователя",
     "после входа человека можно увести на поддельный сайт",
     "он даёт гостю права администратора"
    ],
    "a": 2,
    "e": "Это открытое перенаправление. LoginView проверяет адрес сам, а в своём коде нужна url_has_allowed_host_and_scheme."
   },
   {
    "q": "Пользователь сменил пароль через PasswordChangeView. Что будет с его входом на другом устройстве?",
    "o": [
     "та сессия перестанет действовать, нужен новый вход",
     "ничего, сессия проживёт до конца срока",
     "сессия перейдёт на новый пароль сама",
     "учётная запись станет неактивной"
    ],
    "a": 0,
    "e": "В сессии хранится отпечаток хеша пароля. После смены он не совпадает, поэтому старые входы закрываются."
   }
  ]
 },
 {
  "id": "dj-2-5",
  "body": "## Авторизация: что вам разрешено\nВ прошлом уроке сайт научился узнавать посетителя. **Авторизация** отвечает на следующий вопрос: что этому человеку можно? Редактор меняет книги, продавец видит заказы, обычный читатель только читает.\n\nПроверка доступа даёт один из трёх ответов:\n- гость — `302`, перенаправление на страницу входа;\n- вошёл, но права нет — `403 Forbidden`, «доступ запрещён»;\n- право есть — страница открывается.\n\nГлавное правило: проверка стоит **на сервере, в представлении**. Спрятанная кнопка ничего не защищает, ведь адрес можно ввести вручную.\n\n## Права (Permissions)\nПраво — запись в базе данных с коротким именем. После `migrate` Django сам создаёт для каждой модели четыре права. Для модели `Book` из приложения `library` это:\n- `library.add_book` — добавлять;\n- `library.change_book` — изменять;\n- `library.delete_book` — удалять;\n- `library.view_book` — смотреть.\n\nПолное имя всегда состоит из приложения, точки, действия, подчёркивания и модели маленькими буквами. Права удобно выдавать в админ-панели, на странице пользователя или группы. Сама админ-панель использует их же: сотрудник с `is_staff` видит только те модели, на которые у него есть права.\n\nПроверка в коде:\n```python\ndef can_edit(request):\n    user = request.user\n    print(user.has_perm(\"library.change_book\"))                            # одно право\n    print(user.has_perms([\"library.change_book\", \"library.delete_book\"]))  # все сразу\n```\nСуперпользователь получает `True` на любой вопрос, даже если имя права написано с ошибкой. Поэтому проверяйте сайт под обычной учётной записью. Пользователь с `is_active=False` получает `False` всегда.\n\n### Своё право\nЧетырёх стандартных прав не всегда хватает. Публикация — не то же самое, что изменение. Своё право объявляют в классе `Meta`:\n```python\nfrom django.db import models\n\n\nclass Book(models.Model):\n    title = models.CharField(max_length=200)\n\n    class Meta:\n        permissions = [(\"publish_book\", \"Может публиковать книги\")]\n```\nПервая строка пары — имя для кода, вторая — описание для людей. После `makemigrations` и `migrate` право появится в админ-панели. Проверяют его так же: `user.has_perm(\"library.publish_book\")`.\n\n## Группы\nВыдавать права каждому сотруднику по отдельности неудобно. **Группа** — это набор прав с именем, например «Редакторы». Человек получает права всех своих групп и свои личные.\n```python\nfrom django.contrib.auth import get_user_model\nfrom django.contrib.auth.models import Group, Permission\n\ndef make_editor(username):                     # выполните в python manage.py shell\n    group, created = Group.objects.get_or_create(name=\"Редакторы\")\n    group.permissions.add(Permission.objects.get(\n        content_type__app_label=\"library\", codename=\"change_book\"))\n    user = get_user_model().objects.get(username=username)\n    user.groups.add(group)\n```\nОдин `codename` может встретиться в двух приложениях, поэтому при поиске указывают и `content_type__app_label`.\n\nПришёл новый редактор — добавили в группу. Ушёл — убрали. В коде при этом проверяйте **право**, а не название группы: группу переименуют, и условие `name=\"Редакторы\"` сломается.\n\n### Права запоминаются в объекте\nПри первой проверке Django читает права из базы и хранит их в объекте пользователя. Если выдать право и тут же спросить тот же объект, ответ будет старым. Получите пользователя заново: `User.objects.get(pk=user.pk)`. Вызов `refresh_from_db()` не поможет: он обновляет поля, но не список прав. На сайте проблемы нет: каждый запрос загружает пользователя заново.\n\n## Закрываем страницы\nДля функции есть декоратор `permission_required`, для класса — миксин:\n```python\nfrom django.contrib.auth.decorators import login_required, permission_required\nfrom django.contrib.auth.mixins import PermissionRequiredMixin\nfrom django.shortcuts import get_object_or_404, redirect\nfrom django.views.generic import UpdateView\nfrom .models import Book\n\n\n@login_required\n@permission_required(\"library.publish_book\", raise_exception=True)\ndef publish(request, pk):\n    book = get_object_or_404(Book, pk=pk)\n    return redirect(book)\n\n\nclass BookUpdateView(PermissionRequiredMixin, UpdateView):\n    model = Book\n    fields = [\"title\", \"price\"]\n    permission_required = \"library.change_book\"\n```\nЗдесь есть тонкость. Декоратор `permission_required` без `raise_exception=True` отправляет на страницу входа **всех**, у кого нет права, даже уже вошедших. Человек вводит пароль, возвращается и снова видит вход. С `raise_exception=True` будет ответ 403, а `login_required` выше отправит гостя на вход. Декораторы проверяются сверху вниз.\n\nМиксин умнее: гостю он отвечает 302, вошедшему без права — 403.\n\nЕсли проверка сложнее, есть `UserPassesTestMixin` с методом `test_func`, который возвращает `True` или `False`. Внутри функции можно выбросить исключение:\n```python\nfrom django.core.exceptions import PermissionDenied\n\ndef report(request):\n    if not request.user.is_staff:\n        raise PermissionDenied          # посетитель увидит страницу 403\n```\nСвой вид страницы ошибки задаёт шаблон `403.html` в папке шаблонов.\n\n### Права в шаблоне\nВ шаблонах доступна переменная `perms`. Ею прячут лишние кнопки:\n```html\n{% if perms.library.change_book %}\n  <a href=\"{% url 'library:book_update' book.pk %}\">Изменить</a>\n{% endif %}\n```\nЭто удобство, а не защита. Само представление тоже должно проверять право.\n\n## Права на объект\nПраво `change_book` разрешает менять **любую** книгу. Часто нужно другое: каждый меняет только свои записи. Стандартная проверка про конкретные объекты не знает. Вызов `user.has_perm(\"library.change_book\", book)` с объектом вернёт `False` даже тому, у кого общее право есть (кроме суперпользователя).\n\nЕсть три подхода.\n\n**Сузить набор записей.** Самый простой и надёжный:\n```python\nfrom django.contrib.auth.mixins import LoginRequiredMixin\nfrom django.views.generic import UpdateView\nfrom .models import Book\n\n\nclass MyBookUpdateView(LoginRequiredMixin, UpdateView):\n    model = Book\n    fields = [\"title\", \"price\"]\n\n    def get_queryset(self):\n        return super().get_queryset().filter(owner=self.request.user)\n```\nЧужая книга не найдётся, и ответ будет 404. Это даже лучше, чем 403: посторонний не узнает, что запись существует.\n\n**Проверить объект.** Подходит, когда правило сложнее:\n```python\nfrom django.contrib.auth.mixins import UserPassesTestMixin\nfrom django.views.generic import UpdateView\nfrom .models import Book\n\n\nclass SharedBookUpdateView(UserPassesTestMixin, UpdateView):\n    model = Book\n    fields = [\"title\", \"price\"]\n\n    def test_func(self):\n        user, book = self.request.user, self.get_object()\n        return book.owner_id == user.pk or user.has_perm(\"library.change_book\")\n```\n\n**Научить has_perm.** Свой класс-проверку (backend) пишут, если правило нужно во многих местах. Файл `library/backends.py`:\n```python\nfrom django.contrib.auth.backends import BaseBackend\n\n\nclass BookOwnerBackend(BaseBackend):\n    def has_perm(self, user_obj, perm, obj=None):\n        return (\n            perm == \"library.change_book\"\n            and obj is not None\n            and user_obj.is_active\n            and obj.owner_id == user_obj.pk\n        )\n```\n```python\nAUTHENTICATION_BACKENDS = [\n    \"django.contrib.auth.backends.ModelBackend\",\n    \"library.backends.BookOwnerBackend\",\n]\n```\nDjango спрашивает проверки по очереди, хватает одного `True`. Теперь `has_perm(\"library.change_book\", book)` вернёт `True` владельцу.\n\nЗабытая проверка объекта — одна из самых частых дыр на сайтах. Посетитель меняет в адресе `/orders/15/` на `/orders/16/` и видит чужой заказ. Для каждой страницы с номером в адресе спрашивайте себя: а чей это объект?\n\n## Сессии\nHTTP не помнит прошлых запросов. **Сессия** — данные одного посетителя между запросами. В браузере лежит только cookie `sessionid` со случайным ключом, а сами данные — в таблице `django_session`. Сессия есть и у гостя, на ней держится и вход.\n\nРаботают с ней как со словарём:\n```python\nfrom django.http import HttpResponse\n\n\ndef counter(request):\n    visits = request.session.get(\"visits\", 0) + 1\n    request.session[\"visits\"] = visits\n    return HttpResponse(f\"Вы здесь в {visits}-й раз\")\n\n\ndef clear_cart(request):\n    request.session.pop(\"cart\", None)\n    return HttpResponse(\"Корзина пуста\")\n```\n\n### Ловушка с вложенными данными\nDjango сохраняет сессию, только если изменился **сам словарь сессии**: появился ключ, заменилось или удалилось значение. Изменение внутри списка он не замечает:\n```python\ndef add_wrong(request, pk):\n    request.session.setdefault(\"cart\", [])\n    request.session[\"cart\"].append(pk)       # корзина есть — изменение не сохранится!\n\ndef add_right(request, pk):\n    cart = request.session.get(\"cart\", [])\n    cart.append(pk)\n    request.session[\"cart\"] = cart           # новое присваивание, сессия сохранится\n```\nВторой способ — явно отметить изменение: `request.session.modified = True`.\n\nДанные сессии превращаются в JSON. Отсюда ещё одна ловушка: числовые ключи словаря станут строками. Записали `{5: 1}`, в следующем запросе получили `{\"5\": 1}`. Поэтому сразу используйте `str(pk)`. Объекты моделей в сессию не кладут, хранят только их номера.\n\n### Срок и безопасность\n```python\nSESSION_COOKIE_AGE = 60 * 60 * 24 * 14   # две недели, это значение по умолчанию\nSESSION_COOKIE_SECURE = True             # только по HTTPS, включают на сервере\n```\nФлаг `HttpOnly` включён сразу: код JavaScript не прочитает ключ сессии. Просроченные записи сами не удаляются, раз в день запускайте `python manage.py clearsessions`.\n\nПри входе корзина гостя сохраняется, а ключ сессии меняется. При выходе сессия очищается полностью.\n\n## Сообщения (Messages)\nПосле отправки формы мы перенаправляем человека на другую страницу. Как сказать ему «Книга добавлена»? Контекст не доживёт до следующего запроса. Для этого есть приложение `messages`: оно хранит сообщение до первого показа.\n```python\nfrom django.contrib import messages\nfrom django.shortcuts import redirect\n\n\ndef save_book(request):\n    messages.success(request, \"Книга добавлена\")\n    return redirect(\"library:book_list\")\n```\nУровни по возрастанию: `debug` (10), `info` (20), `success` (25), `warning` (30), `error` (40). Уровень `debug` по умолчанию не показывается. В базовом шаблоне выводим всё накопленное:\n```html\n{% for message in messages %}\n  <p class=\"{{ message.tags }}\">{{ message }}</p>\n{% endfor %}\n```\n`message.tags` — название уровня, по нему задают цвет в CSS. Перебор в цикле очищает список: после обновления страницы сообщение исчезнет. Если шаблон сообщений не выводит, они накопятся и появятся все разом на другой странице.\n\nДля классов есть миксин `SuccessMessageMixin`:\n```python\nfrom django.contrib.messages.views import SuccessMessageMixin\nfrom django.views.generic import CreateView\nfrom .models import Book\n\n\nclass BookCreateView(SuccessMessageMixin, CreateView):\n    model = Book\n    fields = [\"title\", \"author\", \"price\"]\n    success_message = \"Книга «%(title)s» добавлена\"\n```\nВместо `%(title)s` подставится поле формы.\n\n## Типичные ошибки\n- Проверили `is_authenticated` и забыли про владельца записи.\n- Написали `has_perm(\"change_book\")` без имени приложения: всегда `False`, кроме суперпользователя.\n- Всё проверяли под суперпользователем и не заметили закрытых страниц.\n- Изменили список внутри сессии и не присвоили его заново.\n- Положили в сессию цены. Храните номера и количество, а цену берите из базы.\n\n## Итоги\n- Авторизация решает, что разрешено: 302 для гостя, 403 без права, 200 с правом.\n- Права имеют вид `приложение.действие_модель`, выдают их через группы.\n- Страницы закрывают `permission_required`, `PermissionRequiredMixin`, `UserPassesTestMixin`.\n- Доступ к своим записям надёжнее всего ограничить в `get_queryset()`.\n- Сессия хранит небольшие данные посетителя, вложенные изменения нужно присваивать заново.\n- Сообщения живут до первого показа и хорошо сочетаются с перенаправлением.",
  "tasks": [
   {
    "q": "Посчитайте, с каким кодом ответит страница, закрытая миксином PermissionRequiredMixin. Гость получает 302, вошедший без права — 403, вошедший с правом — 200. Суперпользователю можно всё.\n\nВходные данные:\nВ первой строке — нужное право, например library.change_book. Во второй — целое число запросов n (от 1 до 20). В каждой из следующих n строк — слово guest, super или user, а после слова user через пробел — права этого пользователя (их может не быть).\n\nВыходные данные:\nn строк — коды ответов.",
    "lang": "python",
    "starter": "",
    "solution": "need = input().strip()\nfor _ in range(int(input())):\n    kind, *perms = input().split()\n    if kind == \"guest\":\n        print(302)\n    elif kind == \"super\" or need in perms:\n        print(200)\n    else:\n        print(403)",
    "method": "Сначала выясняем, кто перед нами, и только потом проверяем право. Сравниваем полное имя: change_book без приложения — это другая строка, и доступа она не даёт.",
    "tests": [
     {
      "input": "library.change_book\n4\nguest\nuser library.view_book library.change_book\nuser library.view_book\nsuper",
      "expected": "302\n200\n403\n200"
     },
     {
      "input": "shop.add_order\n2\nuser add_order\nuser",
      "expected": "403\n403"
     },
     {
      "input": "blog.view_post\n1\nuser blog.view_post",
      "expected": "200"
     }
    ]
   },
   {
    "q": "Сосчитайте полный список прав пользователей. Человек получает личные права и права всех своих групп. Неактивный пользователь не имеет прав совсем.\n\nВходные данные:\nВ первой строке — целое число групп g (от 0 до 20). В каждой из следующих g строк — «имя: право право …» (хотя бы одно право). Затем целое число пользователей u (от 1 до 20). В каждой из следующих u строк — четыре части через точку с запятой: имя; active или blocked; группы через пробел; личные права через пробел. Третья и четвёртая части могут быть пустыми. Все группы известны.\n\nВыходные данные:\nu строк вида «anna: право, право» — права без повторов в алфавитном порядке через запятую и пробел, или «anna: нет прав».",
    "lang": "python",
    "starter": "",
    "solution": "groups = {}\nfor _ in range(int(input())):\n    name, perms = input().split(\":\")\n    groups[name] = set(perms.split())\nfor _ in range(int(input())):\n    name, state, own_groups, own_perms = input().split(\";\")\n    perms = set(own_perms.split())\n    for group in own_groups.split():\n        perms |= groups[group]\n    if state.strip() != \"active\":\n        perms = set()\n    print(f\"{name}: {', '.join(sorted(perms)) or 'нет прав'}\")",
    "method": "Множество само убирает повторы: одно право могло прийти из двух групп. Примерно так же Django собирает права в методе get_all_permissions.",
    "tests": [
     {
      "input": "2\neditors: library.change_book library.view_book\nsellers: shop.view_order library.view_book\n3\nanna;active;editors sellers;\nboris;blocked;editors;shop.add_order\nvera;active;;",
      "expected": "anna: library.change_book, library.view_book, shop.view_order\nboris: нет прав\nvera: нет прав"
     },
     {
      "input": "0\n1\nivan;active;;blog.add_post blog.add_post",
      "expected": "ivan: blog.add_post"
     },
     {
      "input": "1\nall: a.view_x\n2\np;active;all;a.add_x\nq;active;all;",
      "expected": "p: a.add_x, a.view_x\nq: a.view_x"
     }
    ]
   },
   {
    "q": "Закройте две страницы правами. Функция delete_book требует право library.delete_book: гостя отправляет на вход, а вошедшему без права отвечает 403. Класс BookUpdateView требует право library.change_book.\n\nЧто нужно написать:\nПолный код с двумя декораторами над функцией в правильном порядке (сначала login_required, под ним permission_required с параметром raise_exception=True) и с миксином PermissionRequiredMixin в классе. Добавьте недостающие импорты.",
    "lang": "text",
    "starter": "from django.shortcuts import get_object_or_404, redirect\nfrom django.views.generic import UpdateView\nfrom .models import Book\n\n\ndef delete_book(request, pk):\n    get_object_or_404(Book, pk=pk).delete()\n    return redirect(\"library:book_list\")\n\n\nclass BookUpdateView(UpdateView):\n    model = Book\n    fields = [\"title\", \"price\"]",
    "solution": "from django.contrib.auth.decorators import login_required, permission_required\nfrom django.contrib.auth.mixins import PermissionRequiredMixin\nfrom django.shortcuts import get_object_or_404, redirect\nfrom django.views.generic import UpdateView\nfrom .models import Book\n\n\n@login_required\n@permission_required(\"library.delete_book\", raise_exception=True)\ndef delete_book(request, pk):\n    get_object_or_404(Book, pk=pk).delete()\n    return redirect(\"library:book_list\")\n\n\nclass BookUpdateView(PermissionRequiredMixin, UpdateView):\n    model = Book\n    fields = [\"title\", \"price\"]\n    permission_required = \"library.change_book\"",
    "method": "Декораторы проверяются сверху вниз. Если поменять их местами, гость увидит 403 вместо страницы входа. Миксин сам различает эти два случая. В настоящем проекте удаление дополнительно ограничивают методом POST.",
    "tests": [
     {
      "check": "has(/@login_required(\\(\\s*\\))?\\s*\\n\\s*@permission_required\\(\\s*(perm\\s*=\\s*)?[\"']library\\.delete_book[\"']\\s*,\\s*raise_exception\\s*=\\s*True\\s*,?\\s*\\)\\s*\\n\\s*def\\s+delete_book/)",
      "label": "Декораторы стоят в правильном порядке"
     },
     {
      "check": "has(/class\\s+BookUpdateView\\s*\\(\\s*PermissionRequiredMixin\\s*,\\s*UpdateView\\s*,?\\s*\\)/) && has(/^permission_required\\s*=\\s*[\\[(]?\\s*[\"']library\\.change_book[\"']/m)",
      "label": "Класс использует миксин и право"
     },
     {
      "check": "has(/from\\s+django\\.contrib\\.auth\\.decorators\\s+import[^\\n]*\\blogin_required\\b/) && has(/from\\s+django\\.contrib\\.auth\\.decorators\\s+import[^\\n]*\\bpermission_required\\b/) && has(/from\\s+django\\.contrib\\.auth\\.mixins\\s+import[^\\n]*\\bPermissionRequiredMixin\\b/)",
      "label": "Всё импортировано"
     }
    ]
   },
   {
    "q": "Добавьте в проект своё право «Может возвращать деньги» с именем refund_order и покажите кнопку только тем, у кого оно есть. Приложение называется shop, модель — Order.\n\nЧто нужно написать:\nСначала класс Meta модели Order с атрибутом permissions. Затем кусок шаблона: условие if через переменную perms, внутри любая кнопка button с текстом «Вернуть деньги», закрывающий endif.",
    "lang": "text",
    "starter": "class Order(models.Model):\n    total = models.PositiveIntegerField()",
    "solution": "class Order(models.Model):\n    total = models.PositiveIntegerField()\n\n    class Meta:\n        permissions = [(\"refund_order\", \"Может возвращать деньги\")]\n\n\n{% if perms.shop.refund_order %}\n  <button>Вернуть деньги</button>\n{% endif %}",
    "method": "В permissions лежит список пар: имя для кода и описание. Имя приложения туда не пишут, Django добавит его сам. В шаблоне право пишется через точки без кавычек. Не забудьте проверить то же право в представлении: скрытая кнопка не защищает.",
    "tests": [
     {
      "check": "has(/class\\s+Meta\\s*(\\(\\s*\\))?\\s*:[\\s\\S]*permissions\\s*=\\s*[\\[(]\\s*[\\[(]\\s*[\"']refund_order[\"']\\s*,\\s*[\"']Может возвращать деньги[\"']\\s*,?\\s*[\\])]\\s*,?\\s*[\\])]/)",
      "label": "Право объявлено в Meta"
     },
     {
      "check": "has(/\\{%\\s*if\\s+perms\\.shop\\.refund_order\\s*%\\}/) || has(/\\{%\\s*if\\s+[\"']shop\\.refund_order[\"']\\s+in\\s+perms\\s*%\\}/)",
      "label": "Условие проверяет shop.refund_order"
     },
     {
      "check": "has(/\\{%\\s*if[^%]*%\\}[\\s\\S]*<button\\b[^>]*>\\s*Вернуть деньги\\s*<\\/button>[\\s\\S]*\\{%\\s*endif\\s*%\\}/i)",
      "label": "Кнопка находится внутри условия"
     }
    ]
   },
   {
    "q": "Покажите ловушку сессии. Есть один посетитель и его корзина — список номеров в сессии. В начале сессия пустая. На каждый запрос сервер заново читает сессию из базы, выполняет действие и записывает её обратно, только если она отмечена как изменённая.\n\nДействия:\n«append 5» — если ключа cart нет, создать пустой список (это отмечает сессию), затем добавить 5 внутрь списка (это сессию не отмечает);\n«assign 5» — взять список, добавить 5 и присвоить его заново (сессия отмечена);\n«mark 5» — то же, что append, но в конце modified = True;\n«clear» — удалить ключ cart (если он был, сессия отмечена).\n\nВходные данные:\nВ первой строке — целое число запросов n (от 1 до 30). Затем n строк с действиями, номер товара — целое число.\n\nВыходные данные:\nПосле каждого запроса — содержимое корзины в базе: номера через пробел или слово «пусто», если список пуст или ключа нет.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndatabase = \"{}\"\nfor _ in range(int(input())):\n    action, *args = input().split()\n    session = json.loads(database)\n    modified = False\n    if action == \"clear\":\n        modified = session.pop(\"cart\", None) is not None\n    else:\n        if \"cart\" not in session:\n            session[\"cart\"] = []\n            modified = True\n        session[\"cart\"].append(int(args[0]))\n        if action in (\"assign\", \"mark\"):\n            modified = True\n    if modified:\n        database = json.dumps(session)\n    cart = json.loads(database).get(\"cart\", [])\n    print(*cart) if cart else print(\"пусто\")",
    "method": "Хранение в виде строки JSON помогает: несохранённые изменения действительно теряются. Самое коварное — первый append: он сохраняется, потому что в том же запросе создан ключ. На проверке всё выглядит исправным, а второй товар пропадает.",
    "tests": [
     {
      "input": "4\nappend 5\nappend 7\nassign 8\nclear",
      "expected": "5\n5\n5 8\nпусто"
     },
     {
      "input": "3\nmark 1\nmark 2\nappend 3",
      "expected": "1\n1 2\n1 2"
     },
     {
      "input": "3\nclear\nappend 4\nappend 4",
      "expected": "пусто\n4\n4"
     }
    ]
   },
   {
    "q": "Напишите учебное хранилище сообщений. Каждый запрос либо добавляет сообщения и перенаправляет, либо показывает страницу. При показе выводятся все накопленные сообщения, после чего список очищается. Сообщения с уровнем ниже минимального не сохраняются.\n\nУровни: debug 10, info 20, success 25, warning 30, error 40.\n\nВходные данные:\nВ первой строке — минимальный уровень (слово). Во второй — целое число действий n (от 1 до 50). В каждой из следующих n строк — «уровень текст» (текст может состоять из нескольких слов) или слово show.\n\nВыходные данные:\nНа каждое действие show — строки «[уровень] текст» в порядке добавления, а если сообщений нет — строка «сообщений нет». В конце, если остались непоказанные сообщения, строка «ждут показа: k».",
    "lang": "python",
    "starter": "",
    "solution": "LEVELS = {\"debug\": 10, \"info\": 20, \"success\": 25, \"warning\": 30, \"error\": 40}\nminimum = LEVELS[input().strip()]\nqueue = []\nfor _ in range(int(input())):\n    line = input().strip()\n    if line == \"show\":\n        if not queue:\n            print(\"сообщений нет\")\n        for level, text in queue:\n            print(f\"[{level}] {text}\")\n        queue.clear()\n    else:\n        level, text = line.split(maxsplit=1)\n        if LEVELS[level] >= minimum:\n            queue.append((level, text))\nif queue:\n    print(\"ждут показа:\", len(queue))",
    "method": "Сообщение переживает перенаправление, но показывается один раз. Если страница не выводит сообщения, они копятся — это видно по последней строке ответа.",
    "tests": [
     {
      "input": "info\n5\ndebug начали сохранять\nsuccess Книга добавлена\nshow\nshow\nwarning Осталась одна копия",
      "expected": "[success] Книга добавлена\nсообщений нет\nждут показа: 1"
     },
     {
      "input": "error\n3\nwarning мало места\nerror Файл не загружен\nshow",
      "expected": "[error] Файл не загружен"
     },
     {
      "input": "debug\n4\ndebug шаг один\ninfo шаг два\nerror сбой\nshow",
      "expected": "[debug] шаг один\n[info] шаг два\n[error] сбой"
     }
    ]
   },
   {
    "q": "Напишите представление add_to_cart(request, pk), которое добавляет книгу в корзину. Корзина лежит в сессии под ключом cart: это словарь «номер книги → количество».\n\nЧто нужно написать:\nФункцию, которая: берёт корзину через request.session.get(\"cart\", {}); превращает pk в строку через str; увеличивает количество на 1; присваивает корзину обратно в request.session[\"cart\"]; добавляет сообщение messages.success с любым текстом; возвращает redirect на маршрут library:book_list. Добавьте импорты messages и redirect.",
    "lang": "text",
    "starter": "def add_to_cart(request, pk):\n    pass",
    "solution": "from django.contrib import messages\nfrom django.shortcuts import redirect\n\n\ndef add_to_cart(request, pk):\n    cart = request.session.get(\"cart\", {})\n    key = str(pk)\n    cart[key] = cart.get(key, 0) + 1\n    request.session[\"cart\"] = cart\n    messages.success(request, \"Книга в корзине\")\n    return redirect(\"library:book_list\")",
    "method": "Строковый ключ нужен из-за JSON: числовой ключ 5 после сохранения станет \"5\", и книга попала бы в корзину дважды. Присваивание в конце сообщает Django, что сессию надо записать.",
    "tests": [
     {
      "check": "has(/request\\.session\\.get\\(\\s*[\"']cart[\"']\\s*,\\s*(\\{\\s*\\}|dict\\(\\s*\\))\\s*\\)/) && has(/\\bstr\\(\\s*pk\\s*\\)/) && has(/\\+=?\\s*1\\b/)",
      "label": "Ключ словаря — строка, количество растёт"
     },
     {
      "check": "has(/request\\.session\\[\\s*[\"']cart[\"']\\s*\\]\\s*=\\s*\\w+/)",
      "label": "Корзина присвоена обратно"
     },
     {
      "check": "has(/from\\s+django\\.contrib\\s+import\\s+[^\\n]*\\bmessages\\b/) && has(/import\\s+[^\\n]*\\bredirect\\b/) && has(/messages\\.success\\(\\s*request\\s*,\\s*f?[\"'][^\"']+[\"']/) && has(/return\\s+redirect\\(\\s*[\"']library:book_list[\"']\\s*\\)/)",
      "label": "Есть сообщение и перенаправление"
     }
    ]
   },
   {
    "q": "Проверьте доступ к конкретной книге. Правила:\n- смотреть (view) опубликованную книгу может любой, даже гость;\n- неопубликованную видят только владелец и те, у кого есть право library.change_book;\n- менять (change) могут владелец и те, у кого есть право library.change_book;\n- удалять (delete) может только владелец, причём только неопубликованную книгу.\n\nОтвет 404 означает, что человеку нельзя даже видеть книгу или её нет. Если видеть можно, а действие запрещено, то гость получает 302, остальные — 403. Иначе 200.\n\nВходные данные:\nВ первой строке — целое число книг k (от 1 до 20), затем k строк: номер, владелец, слово public или draft через пробел. Далее — имена пользователей с правом library.change_book через пробел в одной строке или слово «нет». Затем целое число запросов n (от 1 до 30) и n строк: имя пользователя или guest, действие, номер книги.\n\nВыходные данные:\nn строк — коды ответов.",
    "lang": "python",
    "starter": "",
    "solution": "books = {}\nfor _ in range(int(input())):\n    pk, owner, state = input().split()\n    books[pk] = (owner, state == \"public\")\neditors = set(input().split()) - {\"нет\"}\n\n\ndef respond(user, action, pk):\n    if pk not in books:\n        return 404\n    owner, public = books[pk]\n    is_owner = user == owner\n    is_editor = user in editors\n    if not (public or is_owner or is_editor):\n        return 404\n    allowed = {\n        \"view\": True,\n        \"change\": is_owner or is_editor,\n        \"delete\": is_owner and not public,\n    }[action]\n    if allowed:\n        return 200\n    return 302 if user == \"guest\" else 403\n\n\nfor _ in range(int(input())):\n    print(respond(*input().split()))",
    "method": "Сначала решаем, видна ли запись: чужой черновик должен выглядеть несуществующим. Только потом проверяем действие. Такой порядок не выдаёт посторонним, какие номера заняты.",
    "tests": [
     {
      "input": "2\n1 anna public\n2 anna draft\nboris\n6\nguest view 1\nguest change 1\nguest view 2\nboris change 2\nboris delete 2\nanna delete 2",
      "expected": "200\n302\n404\n200\n403\n200"
     },
     {
      "input": "1\n7 ivan public\nнет\n4\nivan delete 7\nivan change 7\nolga change 7\nolga view 8",
      "expected": "403\n200\n403\n404"
     },
     {
      "input": "1\n3 vera draft\nнет\n2\nvera view 3\nolga delete 3",
      "expected": "200\n404"
     }
    ]
   },
   {
    "q": "Напишите класс ReviewUpdateView для модели Review. Изменять отзыв может его автор (поле author) или сотрудник, у которого is_staff равно True.\n\nЧто нужно написать:\nИмпорты UserPassesTestMixin и UpdateView, модель Review из .models, класс с миксином на правильном месте, атрибуты model и fields с одним полем text, метод test_func. В методе получите отзыв через self.get_object() и верните результат сравнения.",
    "lang": "text",
    "starter": "from .models import Review",
    "solution": "from django.contrib.auth.mixins import UserPassesTestMixin\nfrom django.views.generic import UpdateView\nfrom .models import Review\n\n\nclass ReviewUpdateView(UserPassesTestMixin, UpdateView):\n    model = Review\n    fields = [\"text\"]\n\n    def test_func(self):\n        review = self.get_object()\n        return review.author == self.request.user or self.request.user.is_staff",
    "method": "Метод test_func вызывается до обработчика. Гость при отказе попадёт на страницу входа, а вошедший увидит 403. Слово or важно: с and автору пришлось бы ещё быть сотрудником.",
    "tests": [
     {
      "check": "has(/from\\s+django\\.contrib\\.auth\\.mixins\\s+import[^\\n]*\\bUserPassesTestMixin\\b/) && has(/class\\s+ReviewUpdateView\\s*\\(\\s*(LoginRequiredMixin\\s*,\\s*)?UserPassesTestMixin\\s*,\\s*UpdateView\\s*,?\\s*\\)/)",
      "label": "Миксин импортирован и стоит слева"
     },
     {
      "check": "has(/^model\\s*=\\s*Review$/m) && has(/^fields\\s*=\\s*[\\[(]\\s*[\"']text[\"']\\s*,?\\s*[\\])]$/m)",
      "label": "Указаны модель и поле text"
     },
     {
      "check": "has(/def\\s+test_func\\s*\\(\\s*self\\s*\\)[^:]*:[\\s\\S]*self\\.get_object\\(\\s*\\)/) && has(/author(_id)?\\s*==|==\\s*[\\w.()]+\\.author/) && has(/is_staff/) && has(/\\bor\\b|\\bif\\b|\\bany\\(/) && has(/return\\b/)",
      "label": "test_func проверяет автора или сотрудника"
     }
    ]
   },
   {
    "q": "Проведите проверку доступа перед увольнением группы. Руководитель хочет удалить группу и спрашивает, кто из людей потеряет какие права. Право не теряется, если оно есть у человека лично или приходит из другой его группы. Суперпользователи ничего не теряют.\n\nВходные данные:\nВ первой строке — целое число групп g (от 1 до 20), затем g строк «имя: право право …». Далее — целое число людей u (от 1 до 30), затем u строк вида «имя; группы через пробел; личные права через пробел». Вторая и третья части могут быть пустыми. У суперпользователя перед именем стоит знак *. В последней строке — имя удаляемой группы.\n\nВыходные данные:\nДля каждого, кто потеряет хотя бы одно право, — строка «имя теряет: право, право» (права по алфавиту). Люди идут в порядке ввода. Если не теряет никто — «никто ничего не потеряет».",
    "lang": "python",
    "starter": "",
    "solution": "groups = {}\nfor _ in range(int(input())):\n    name, perms = input().split(\":\")\n    groups[name.strip()] = set(perms.split())\npeople = []\nfor _ in range(int(input())):\n    name, own_groups, own_perms = input().split(\";\")\n    people.append((name.strip(), own_groups.split(), set(own_perms.split())))\ntarget = input().strip()\n\n\ndef collect(own_groups, own_perms):\n    return own_perms.union(*(groups[g] for g in own_groups))\n\n\nfound = False\nfor name, own_groups, own_perms in people:\n    if name.startswith(\"*\"):\n        continue\n    before = collect(own_groups, own_perms)\n    after = collect([g for g in own_groups if g != target], own_perms)\n    lost = before - after\n    if lost:\n        found = True\n        print(f\"{name} теряет: {', '.join(sorted(lost))}\")\nif not found:\n    print(\"никто ничего не потеряет\")",
    "method": "Самый надёжный приём — посчитать права до и после и найти разность множеств. Тогда не нужно отдельно разбирать личные права и пересечения групп. Метод union принимает сразу несколько множеств, а без них возвращает копию.",
    "tests": [
     {
      "input": "2\neditors: library.change_book library.view_book\nsellers: library.view_book shop.view_order\n4\nanna; editors sellers;\nboris; editors; library.change_book\n*root; editors;\nvera; sellers;\neditors",
      "expected": "anna теряет: library.change_book\nboris теряет: library.view_book"
     },
     {
      "input": "1\nstaff: a.add_x\n2\nivan; staff; a.add_x\nolga; ;\nstaff",
      "expected": "никто ничего не потеряет"
     },
     {
      "input": "2\na: x.view_y x.add_y\nb: x.view_y\n1\npetr; a;\na",
      "expected": "petr теряет: x.add_y, x.view_y"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Вошедший пользователь открыл страницу, на которую у него нет права. Какой код ответа правильный?",
    "o": [
     "302 на страницу входа",
     "403",
     "500",
     "201"
    ],
    "a": 1,
    "e": "Личность уже известна, повторный вход не поможет. Код 403 означает «доступ запрещён»."
   },
   {
    "q": "Какое право нужно, чтобы изменять модель Book приложения library?",
    "o": [
     "change.library_book",
     "book.library_change",
     "library.change_book",
     "library.Book.change"
    ],
    "a": 2,
    "e": "Имя строится так: приложение, точка, действие, подчёркивание, модель маленькими буквами."
   },
   {
    "q": "Почему в коде лучше проверять право, а не название группы?",
    "o": [
     "проверка названия группы вызывает ошибку",
     "права хранятся в сессии, а группы нет",
     "группы видны только в админ-панели",
     "группу могут переименовать или дать право другой группе"
    ],
    "a": 3,
    "e": "Право описывает действие и не меняется. Состав и названия групп меняет администратор."
   },
   {
    "q": "Право только что добавили в группу через group.permissions.add, а has_perm у того же объекта user возвращает False. Почему?",
    "o": [
     "право начнёт действовать только через сутки",
     "права уже прочитаны и запомнены в объекте user",
     "нужно перезапустить сервер разработки",
     "has_perm работает только для суперпользователя"
    ],
    "a": 1,
    "e": "Django запоминает права при первой проверке. Получите пользователя из базы заново; на сайте это происходит на каждом запросе."
   },
   {
    "q": "Что сделает permission_required без raise_exception=True, если вошедший человек не имеет права?",
    "o": [
     "покажет страницу 403",
     "откроет страницу только для чтения",
     "отправит его на страницу входа, хотя он уже вошёл",
     "выдаст ему право автоматически"
    ],
    "a": 2,
    "e": "Это частая причина «замкнутого круга». С raise_exception=True человек увидит понятный ответ 403."
   },
   {
    "q": "Как проще всего разрешить изменять только свои записи?",
    "o": [
     "спрятать кнопку «Изменить» в шаблоне",
     "выдать каждому право change_book",
     "отобрать записи владельца в get_queryset()",
     "проверить, что пользователь вошёл на сайт"
    ],
    "a": 2,
    "e": "Чужая запись просто не найдётся, ответ будет 404. Спрятанная кнопка адрес не защищает."
   },
   {
    "q": "Где по умолчанию лежат данные сессии?",
    "o": [
     "целиком в cookie браузера",
     "в таблице базы данных, а в cookie — только ключ",
     "в оперативной памяти процесса",
     "в скрытом поле каждой формы"
    ],
    "a": 1,
    "e": "Браузер хранит случайный ключ sessionid, по нему Django находит запись в таблице django_session."
   },
   {
    "q": "Код request.session[\"cart\"].append(5) не сохраняет товар. Почему?",
    "o": [
     "в сессии нельзя хранить списки",
     "метод append не работает с числами",
     "Django не замечает изменений внутри вложенного списка",
     "у гостя не бывает сессии"
    ],
    "a": 2,
    "e": "Сессия записывается, когда изменён сам её словарь. Присвойте список заново или поставьте modified = True."
   },
   {
    "q": "В сессию записали словарь {5: 1}. Что будет в следующем запросе?",
    "o": [
     "{5: 1}: всё без изменений",
     "пустой словарь",
     "ошибка при чтении сессии",
     "{\"5\": 1}: ключ стал строкой"
    ],
    "a": 3,
    "e": "Данные проходят через JSON, а там ключи бывают только строками. Используйте str(pk) сразу."
   },
   {
    "q": "Когда сообщение messages.success исчезнет?",
    "o": [
     "через две недели вместе с cookie",
     "после первого показа в шаблоне",
     "сразу после перенаправления",
     "когда пользователь выйдет с сайта"
    ],
    "a": 1,
    "e": "Сообщение ждёт, пока его переберут в цикле. Поэтому оно переживает перенаправление и не повторяется."
   }
  ]
 },
 {
  "id": "dj-3-1",
  "body": "## Код, который работает на каждом запросе\nИногда одно и то же нужно всему сайту: записать время ответа, проверить вход, добавить заголовок, показать в шапке число товаров в корзине. Копировать это в каждое представление — плохая идея. В уроке разберём четыре инструмента для общего кода: middleware, сигналы, команды `manage.py` и контекстные процессоры. И главное: когда какой из них **не** нужен.\n\n## Middleware\n**Middleware** (промежуточный слой) — код вокруг представления. Запрос проходит через слои внутрь, ответ возвращается через них же наружу, в обратном порядке. Это похоже на луковицу: представление — в центре.\n\nСписок слоёв лежит в настройке `MIDDLEWARE`. После `startproject` он такой:\n```python\nMIDDLEWARE = [\n    \"django.middleware.security.SecurityMiddleware\",\n    \"django.contrib.sessions.middleware.SessionMiddleware\",\n    \"django.middleware.common.CommonMiddleware\",\n    \"django.middleware.csrf.CsrfViewMiddleware\",\n    \"django.contrib.auth.middleware.AuthenticationMiddleware\",\n    \"django.contrib.messages.middleware.MessageMiddleware\",\n    \"django.middleware.clickjacking.XFrameOptionsMiddleware\",\n]\n```\n**Порядок важен.** `AuthenticationMiddleware` узнаёт пользователя по сессии, поэтому стоит ниже `SessionMiddleware`. Если поменять их местами, `request.session` ещё не будет, и сайт упадёт с ошибкой.\n\n### Свой слой\nСлой — класс с двумя методами. `__init__` вызывается один раз при запуске сервера, `__call__` — на каждый запрос. Файл `config/middleware.py`:\n```python\nimport logging\nimport time\n\nlogger = logging.getLogger(__name__)\n\n\nclass TimingMiddleware:\n    def __init__(self, get_response):\n        self.get_response = get_response            # следующий слой или представление\n\n    def __call__(self, request):\n        start = time.perf_counter()                 # код до представления\n        response = self.get_response(request)\n        ms = (time.perf_counter() - start) * 1000   # код после представления\n        logger.info(\"%s %s %s\", request.method, request.path, response.status_code)\n        response.headers[\"X-Time-Ms\"] = f\"{ms:.1f}\"\n        return response\n```\nПодключаем строкой `\"config.middleware.TimingMiddleware\"` в `MIDDLEWARE`. Чтобы измерять всё время, ставим её первой.\n\nПосмотрим на порядок без Django. Слои просто оборачивают друг друга:\n```python\ndef make_layer(name, get_response):\n    def layer(request):\n        print(name, \"вход\")\n        response = get_response(request)\n        print(name, \"выход\")\n        return response\n    return layer\n\n\ndef view(request):\n    print(\"представление\", request)\n    return 200\n\n\nhandler = view\nfor name in reversed([\"A\", \"B\"]):       # первый в списке окажется снаружи\n    handler = make_layer(name, handler)\nprint(handler(\"/books/\"))\n# A вход\n# B вход\n# представление /books/\n# B выход\n# A выход\n# 200\n```\n\n### Короткий путь\nСлой может не вызывать `get_response`, а сразу вернуть свой ответ. Тогда до представления и до внутренних слоёв запрос не дойдёт. Так закрывают сайт на ремонт:\n```python\nfrom django.conf import settings\nfrom django.http import HttpResponse\n\n\nclass MaintenanceMiddleware:\n    def __init__(self, get_response):\n        self.get_response = get_response\n\n    def __call__(self, request):\n        if settings.MAINTENANCE and not request.path.startswith(\"/admin/\"):\n            return HttpResponse(\"Идут работы, скоро вернёмся\", status=503)\n        return self.get_response(request)\n```\nЗдесь `MAINTENANCE = False` — наша собственная настройка в `settings.py`.\n\nУ слоя могут быть и дополнительные методы:\n- `process_view(request, view_func, view_args, view_kwargs)` — прямо перед представлением, когда оно уже выбрано;\n- `process_exception(request, exception)` — если представление выбросило исключение.\n\nОбычно они не нужны. Ещё одна тонкость: исключение из представления не «пролетает» через ваш `try`. Django превращает его в ответ с кодом 500 раньше, поэтому в `__call__` проверяйте `response.status_code` или пишите `process_exception`.\n\nMiddleware выполняется на **каждом** запросе. Один лишний запрос к базе в нём замедлит весь сайт. Если код нужен трём страницам, возьмите декоратор или миксин.\n\n## Сигналы (Signals)\n**Сигнал** — объявление «случилось событие». Отправитель не знает, кто его слушает. Слушатели-функции называются **получателями** (receivers). Самые нужные сигналы:\n- `pre_save`, `post_save` — до и после сохранения записи;\n- `pre_delete`, `post_delete` — до и после удаления;\n- `m2m_changed` — изменилась связь «многие ко многим»;\n- `user_logged_in`, `user_login_failed` — вход и неудачная попытка.\n\nКак это устроено, видно на своём сигнале:\n```python\nfrom django.dispatch import Signal\n\norder_paid = Signal()\n\n\ndef send_receipt(sender, order_id, **kwargs):\n    print(\"чек для заказа\", order_id)\n    return \"ok\"\n\n\norder_paid.connect(send_receipt)\nresults = order_paid.send(sender=\"shop\", order_id=15)   # чек для заказа 15\nprint([answer for receiver, answer in results])         # ['ok']\n```\nПолучатель — обычная функция, и вызывается она **сразу**, в том же запросе. Сигнал не делает работу фоновой и не ускоряет её. Если получатель упадёт, упадёт и тот код, который отправил сигнал. Метод `send_robust` ловит ошибки получателей и возвращает их в списке.\n\n### Сигнал после сохранения\nСоздадим профиль вместе с пользователем. Файл `accounts/signals.py`:\n```python\nfrom django.conf import settings\nfrom django.db.models.signals import post_save\nfrom django.dispatch import receiver\nfrom .models import Profile\n\n\n@receiver(post_save, sender=settings.AUTH_USER_MODEL)\ndef create_profile(sender, instance, created, **kwargs):\n    if created:\n        Profile.objects.create(user=instance)\n```\n- `sender` — чью модель слушаем. Без него функция сработает на сохранение **любой** модели;\n- `instance` — сохранённая запись;\n- `created` — `True`, если запись новая;\n- `**kwargs` обязателен: Django передаёт и другие значения.\n\nФайл сам не загрузится. Его импортируют в `accounts/apps.py`, в методе `ready`:\n```python\nfrom django.apps import AppConfig\n\n\nclass AccountsConfig(AppConfig):\n    name = \"accounts\"\n\n    def ready(self):\n        from . import signals  # noqa: F401 — импорт подключает получателей\n```\nЗабытый `ready()` — причина номер один, почему «сигнал не работает».\n\n### Когда сигнал не приходит\n`post_save` отправляет метод `save()` (его вызывает и `create()`). Но массовые действия идут прямо в базу и сигналов сохранения не посылают:\n- `Book.objects.filter(...).update(price=100)` — сигнала нет;\n- `Book.objects.bulk_create([...])` и `bulk_update` — сигнала нет;\n- `Book.objects.filter(...).delete()` — `post_delete` придёт для каждой записи.\n\nЗначит, нельзя строить на `post_save` то, что обязано быть точным, например остаток денег на счёте.\n\n### Письмо и транзакция\nЕсли сохранение идёт внутри транзакции, а она потом отменится, письмо уже улетит. Поэтому внешние действия откладывают до подтверждения:\n```python\nfrom django.db import transaction\n\n\ndef save_order(order, send_mail):\n    with transaction.atomic():\n        order.save()\n        transaction.on_commit(lambda: send_mail(order.pk))   # только после успешной записи\n```\n\n## Когда не нужны сигналы\nСигналы выглядят красиво, но прячут логику. Вы читаете `book.save()` и не видите, что где-то отправляется письмо и меняются две таблицы. Искать такую ошибку долго.\n\n**Сигнал уместен**, когда отправитель чужой: модель из Django или из библиотеки, и её код менять нельзя. Или когда вы сами пишете библиотеку, и другие люди должны подключить свои действия.\n\n**Сигнал не нужен**, если оба конца в вашем проекте. Напишите обычную функцию:\n```python\nfrom django.db import transaction\nfrom .models import Profile, User\n\n\n@transaction.atomic\ndef register_user(username, password):\n    user = User.objects.create_user(username, password=password)\n    Profile.objects.create(user=user)\n    return user\n```\nВесь сценарий в одном месте, его легко прочитать и проверить. Если действие касается только полей самой записи, подойдёт и переопределённый метод `save()` модели.\n\n## Свои команды manage.py\nВы уже запускали `migrate` и `createsuperuser`. Свою команду пишут для работ без браузера: загрузить каталог, очистить старые записи, пересчитать цены. У неё сразу есть доступ к моделям и настройкам.\n\nМесто файла строго задано. Имя файла — имя команды:\n```text\nlibrary/\n  management/\n    __init__.py\n    commands/\n      __init__.py\n      discount.py\n```\n```python\nfrom django.core.management.base import BaseCommand, CommandError\nfrom library.models import Book\n\n\nclass Command(BaseCommand):\n    help = \"Снижает цену книг на указанный процент\"\n\n    def add_arguments(self, parser):\n        parser.add_argument(\"percent\", type=int, help=\"скидка от 1 до 90\")\n        parser.add_argument(\"--author\", help=\"только книги этого автора\")\n        parser.add_argument(\"--dry-run\", action=\"store_true\", help=\"показать, но не менять\")\n\n    def handle(self, *args, **options):\n        percent = options[\"percent\"]\n        if not 1 <= percent <= 90:\n            raise CommandError(\"Скидка должна быть от 1 до 90\")\n        books = Book.objects.all()\n        if options[\"author\"]:\n            books = books.filter(author__name=options[\"author\"])\n        for book in books:\n            new_price = book.price * (100 - percent) // 100\n            self.stdout.write(f\"{book.title}: {book.price} -> {new_price}\")\n            if not options[\"dry_run\"]:\n                book.price = new_price\n                book.save(update_fields=[\"price\"])\n        self.stdout.write(self.style.SUCCESS(\"Готово\"))\n```\n```bash\npython manage.py discount 10 --dry-run\n# Дюна: 700 -> 630\n# Готово\npython manage.py discount 95\n# CommandError: Скидка должна быть от 1 до 90\n```\nРазберём важное:\n- имя без черточек (`percent`) — обязательный аргумент, имя с `--` — необязательный;\n- `action=\"store_true\"` — флаг без значения: указан — `True`, не указан — `False`;\n- в `options` черта превращается в подчёркивание: `--dry-run` читаем как `options[\"dry_run\"]`;\n- вывод идёт через `self.stdout.write`, а не `print`: так его можно поймать в тестах;\n- `CommandError` печатает короткое сообщение и завершает программу с кодом 1. Планировщик увидит, что задание не удалось.\n\nИз кода команду вызывают так: `call_command(\"discount\", 10, dry_run=True)`, функция лежит в `django.core.management`. По расписанию её запускает cron или другой планировщик сервера.\n\n> Добавляйте --dry-run ко всем командам, которые меняют или удаляют много данных.\n\n## Контекстные процессоры\nНазвание сайта и число товаров в корзине нужны в каждом шаблоне. **Контекстный процессор** — функция, которая получает запрос и возвращает словарь. Его содержимое попадает во все шаблоны. Файл `library/context_processors.py`:\n```python\ndef site_info(request):\n    cart = request.session.get(\"cart\", {})\n    return {\"site_name\": \"Книжная полка\", \"cart_count\": sum(cart.values())}\n```\nПуть к функции добавляют в `settings.py`, в список `TEMPLATES[0][\"OPTIONS\"][\"context_processors\"]`: `\"library.context_processors.site_info\"`. Теперь в любом шаблоне работает `{{ cart_count }}`.\n\nПеременные `request`, `user`, `perms` и `messages` появились в ваших шаблонах именно так: их добавляют готовые процессоры.\n\nЗапомните три правила:\n- процессор всегда возвращает словарь, хотя бы пустой;\n- он работает при каждой отрисовке через `render`, поэтому без тяжёлых запросов к базе;\n- если представление передало переменную с тем же именем, победит **значение представления**.\n\n## Что выбрать\n- Нужно каждому запросу и ответу — middleware.\n- Нужно каждому шаблону — контекстный процессор.\n- Нужно нескольким страницам — декоратор или миксин.\n- Нужно запускать вручную или по расписанию — команда.\n- Нужно откликнуться на событие в чужом коде — сигнал.\n- Во всех остальных случаях — обычная функция.\n\n## Итоги\n- Middleware оборачивает представление: вход сверху вниз, выход снизу вверх.\n- Слой может ответить сам и не пустить запрос дальше.\n- Сигнал вызывает получателей сразу, а `update()` и `bulk_create()` его не посылают.\n- Получателей подключают в `AppConfig.ready()`.\n- Команда — класс `Command` в `management/commands`, ошибки — через `CommandError`.\n- Контекстный процессор возвращает словарь для всех шаблонов.",
  "tasks": [
   {
    "q": "Покажите путь запроса через слои middleware. Слои перечислены в порядке настройки MIDDLEWARE. Один из слоёв может остановить запрос: он отвечает сам, и дальше запрос не идёт. У остановившего слоя строки выхода нет, он сразу отвечает.\n\nВходные данные:\nВ первой строке — имена слоёв через пробел (от 1 до 10, без повторов). Во второй — имя слоя, который останавливает запрос, или знак «-», если таких нет.\n\nВыходные данные:\nШаги по одному на строке: «имя: вход», «имя: стоп», «представление», «имя: выход».",
    "lang": "python",
    "starter": "",
    "solution": "layers = input().split()\nstopper = input().strip()\n\n\ndef run(index):\n    if index == len(layers):\n        print(\"представление\")\n        return\n    name = layers[index]\n    if name == stopper:\n        print(f\"{name}: стоп\")\n        return\n    print(f\"{name}: вход\")\n    run(index + 1)\n    print(f\"{name}: выход\")\n\n\nrun(0)",
    "method": "Рекурсия точно повторяет устройство луковицы: вызов run(index + 1) играет роль get_response. Код до него выполняется по пути внутрь, код после — по пути наружу. Слои ниже остановившего запрос не увидят.",
    "tests": [
     {
      "input": "timing session auth\n-",
      "expected": "timing: вход\nsession: вход\nauth: вход\nпредставление\nauth: выход\nsession: выход\ntiming: выход"
     },
     {
      "input": "timing repair auth\nrepair",
      "expected": "timing: вход\nrepair: стоп\ntiming: выход"
     },
     {
      "input": "repair auth\nrepair",
      "expected": "repair: стоп"
     }
    ]
   },
   {
    "q": "Проверьте порядок слоёв в настройке. Даны правила вида «первый раньше второго». Правило нарушено, если оба слоя есть в списке, но стоят наоборот, или если второй слой есть, а первого нет совсем. Если второго слоя нет, правило не проверяется.\n\nВходные данные:\nВ первой строке — слои из MIDDLEWARE через пробел (от 1 до 20, без повторов). Во второй — целое число правил n (от 1 до 20). В каждой из следующих n строк — два имени слоёв через пробел.\n\nВыходные данные:\nДля каждого нарушенного правила в порядке ввода: «auth: нужен session выше», если порядок неверный, или «auth: не хватает session», если первого слоя нет. Если нарушений нет — «порядок верный».",
    "lang": "python",
    "starter": "",
    "solution": "layers = input().split()\nposition = {name: i for i, name in enumerate(layers)}\nproblems = []\nfor _ in range(int(input())):\n    first, second = input().split()\n    if second not in position:\n        continue\n    if first not in position:\n        problems.append(f\"{second}: не хватает {first}\")\n    elif position[first] > position[second]:\n        problems.append(f\"{second}: нужен {first} выше\")\nprint(\"\\n\".join(problems) or \"порядок верный\")",
    "method": "Словарь позиций позволяет сравнивать места без повторного поиска. Похожие проверки есть в самом Django: если сообщениям не хватает сессий, команда check сообщит об этом.",
    "tests": [
     {
      "input": "security auth session messages\n3\nsession auth\nsession messages\ncsrf auth",
      "expected": "auth: нужен session выше\nauth: не хватает csrf"
     },
     {
      "input": "security session auth messages\n2\nsession auth\nauth messages",
      "expected": "порядок верный"
     },
     {
      "input": "auth\n2\nsession auth\nsession messages",
      "expected": "auth: не хватает session"
     }
    ]
   },
   {
    "q": "Напишите свой слой VersionMiddleware. К каждому ответу он добавляет заголовок X-App-Version со значением \"2.1\".\n\nЧто нужно написать:\nКласс VersionMiddleware с методами __init__(self, get_response) и __call__(self, request). В __call__ получите ответ, запишите заголовок через response.headers или response и верните ответ.",
    "lang": "text",
    "starter": "class VersionMiddleware:",
    "solution": "class VersionMiddleware:\n    def __init__(self, get_response):\n        self.get_response = get_response\n\n    def __call__(self, request):\n        response = self.get_response(request)\n        response.headers[\"X-App-Version\"] = \"2.1\"\n        return response",
    "method": "Заголовок добавляется после вызова get_response: до него ответа ещё нет. Если забыть return, посетитель получит ошибку вместо страницы. Останется добавить путь к классу в MIDDLEWARE.",
    "tests": [
     {
      "check": "has(/def\\s+__init__\\s*\\(\\s*self\\s*,\\s*get_response\\s*\\)[^:]*:\\s*\\n\\s*self\\.(\\w+)\\s*=\\s*get_response/)",
      "label": "Метод __init__ сохраняет get_response"
     },
     {
      "check": "has(/def\\s+__call__\\s*\\(\\s*self\\s*,\\s*request\\s*\\)[^:]*:[\\s\\S]*=\\s*self\\.\\w+\\(\\s*request\\s*\\)/)",
      "label": "Метод __call__ вызывает следующий слой"
     },
     {
      "check": "has(/self\\.\\w+\\(\\s*request\\s*\\)[\\s\\S]*(\\w+)(\\.headers)?\\[\\s*[\"']X-App-Version[\"']\\s*\\]\\s*=\\s*[\"']2\\.1[\"'][\\s\\S]*\\breturn\\s+\\1\\b/i)",
      "label": "Заголовок записан, ответ возвращён"
     }
    ]
   },
   {
    "q": "Напишите свой класс Signal с методами connect(receiver, sender=None) и send(sender, **kwargs). Если при подключении указан отправитель, получатель слушает только его. Один и тот же получатель с тем же отправителем подключается лишь раз. Метод send возвращает список ответов в порядке подключения.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 50). Каждая команда — одна строка: «connect имя», «connect имя отправитель» или «send отправитель запись». Слова без пробелов.\n\nВыходные данные:\nНа каждую команду send — одна строка: для каждого вызванного получателя «имя(запись)» через пробел, или «никто не слушает».",
    "lang": "python",
    "starter": "class Signal:\n    def __init__(self):\n        self.receivers = []\n\ndef make_receiver(name):\n    def receiver(sender, instance, **kwargs):\n        return f\"{name}({instance})\"\n    return receiver",
    "solution": "class Signal:\n    def __init__(self):\n        self.receivers = []\n\n    def connect(self, receiver, sender=None):\n        if (receiver, sender) not in self.receivers:\n            self.receivers.append((receiver, sender))\n\n    def send(self, sender, **kwargs):\n        return [\n            receiver(sender=sender, **kwargs)\n            for receiver, wanted in self.receivers\n            if wanted is None or wanted == sender\n        ]\n\n\ndef make_receiver(name):\n    def receiver(sender, instance, **kwargs):\n        return f\"{name}({instance})\"\n    return receiver\n\n\npost_save = Signal()\nfunctions = {}\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"connect\":\n        name, *sender = args\n        if name not in functions:\n            functions[name] = make_receiver(name)\n        post_save.connect(functions[name], *sender)\n    else:\n        sender, instance = args\n        answers = post_save.send(sender, instance=instance)\n        print(*answers) if answers else print(\"никто не слушает\")",
    "method": "Функции хранятся в словаре, чтобы повторная команда connect дала тот же объект: новая функция с тем же именем считалась бы другим получателем. Получатели вызываются сразу и по очереди, как в Django. Отправитель None означает «слушать всех».",
    "tests": [
     {
      "input": "5\nconnect log\nconnect profile User\nsend User anna\nsend Book dune\nconnect log",
      "expected": "log(anna) profile(anna)\nlog(dune)"
     },
     {
      "input": "4\nsend User ivan\nconnect a Book\nconnect a Book\nsend Book x1",
      "expected": "никто не слушает\na(x1)"
     },
     {
      "input": "5\nconnect a Book\nconnect a\nsend Book b1\nsend User u1\nconnect a",
      "expected": "a(b1) a(b1)\na(u1)"
     }
    ]
   },
   {
    "q": "Напишите получателя сигнала. Когда создаётся новый заказ Order, нужно создать запись журнала: OrderLog.objects.create(order=instance, text=\"создан\"). При изменении старого заказа ничего делать не нужно.\n\nЧто нужно написать:\nИмпорты post_save, receiver и двух моделей из .models; функцию log_order с декоратором receiver для сигнала post_save и отправителя Order. Функция принимает sender, instance, created и **kwargs.",
    "lang": "text",
    "starter": "from django.db.models.signals import post_save",
    "solution": "from django.db.models.signals import post_save\nfrom django.dispatch import receiver\nfrom .models import Order, OrderLog\n\n\n@receiver(post_save, sender=Order)\ndef log_order(sender, instance, created, **kwargs):\n    if created:\n        OrderLog.objects.create(order=instance, text=\"создан\")",
    "method": "Без sender=Order функция сработает на каждую модель, в том числе на сам OrderLog: создание записи журнала вызовет сигнал, тот создаст новую запись, и так до ошибки. Без проверки created журнал получит строку «создан» при каждом изменении.",
    "tests": [
     {
      "check": "has(/from\\s+django\\.dispatch\\s+import\\s+[^\\n]*\\breceiver\\b/) && has(/from\\s+\\.models\\s+import\\s+[^\\n]*\\bOrder\\b/) && has(/from\\s+\\.models\\s+import\\s+[^\\n]*\\bOrderLog\\b/)",
      "label": "Импортированы receiver и модели"
     },
     {
      "check": "has(/@receiver\\(\\s*(signal\\s*=\\s*)?\\[?\\s*post_save\\s*\\]?\\s*,\\s*sender\\s*=\\s*Order\\s*,?[^)]*\\)\\s*\\n\\s*def\\s+log_order\\s*\\(\\s*sender\\s*,\\s*instance\\s*,\\s*created\\s*,[^)]*\\*\\*\\w+\\s*\\)/)",
      "label": "Декоратор слушает только Order"
     },
     {
      "check": "has(/if\\s+(not\\s+created\\s*:\\s*return|created\\s*(is\\s+True|==\\s*True)?\\s*:)[\\s\\S]*OrderLog\\.objects\\.create\\((?=[^)]*order\\s*=\\s*instance)(?=[^)]*text\\s*=\\s*[\"']создан[\"'])/)",
      "label": "Запись создаётся только для нового заказа"
     }
    ]
   },
   {
    "q": "Запустите свои команды Django. В проекте есть команда discount: обязательный аргумент — процент, необязательный --author принимает имя автора, флаг --dry-run только показывает изменения.\n\nЧто нужно написать:\nТри команды, каждая с новой строки: 1) показать справку по команде discount через manage.py; 2) посмотреть, что изменит скидка 15 процентов, но ничего не менять; 3) применить скидку 20 процентов к книгам автора Иван Бунин по-настоящему.",
    "lang": "bash",
    "starter": "python manage.py",
    "solution": "python manage.py help discount\npython manage.py discount 15 --dry-run\npython manage.py discount 20 --author \"Иван Бунин\"",
    "method": "Имя из двух слов берём в кавычки, иначе «Бунин» окажется лишним аргументом. Справку можно получить и так: python manage.py discount --help. Порядок флагов и аргументов значения не имеет.",
    "tests": [
     {
      "check": "cmds.some(c => /manage\\.py$|django-admin$/.test(c.words.find(w => /manage\\.py$|django-admin$/.test(w)) || \"\") && c.words.includes(\"discount\") && c.words.some(w => /^(help|--help|-h)$/.test(w)))",
      "label": "Показана справка"
     },
     {
      "check": "cmds.some(c => c.words.some(w => /manage\\.py$/.test(w)) && c.words.includes(\"discount\") && c.words.includes(\"15\") && c.words.includes(\"--dry-run\") && !/--author/.test(c.text))",
      "label": "Пробный запуск со скидкой 15"
     },
     {
      "check": "cmds.some(c => c.words.some(w => /manage\\.py$/.test(w)) && c.words.includes(\"discount\") && c.words.includes(\"20\") && !c.words.includes(\"--dry-run\") && (c.words.includes(\"--author=Иван Бунин\") || c.words[c.words.indexOf(\"--author\") + 1] === \"Иван Бунин\"))",
      "label": "Скидка 20 для одного автора применена"
     }
    ]
   },
   {
    "q": "Соберите контекст шаблона. Процессоры работают по порядку, следующий перекрывает одинаковые имена предыдущего. Переменные представления важнее всех процессоров. Процессор, который вернул None, — это ошибка.\n\nВходные данные:\nВ первой строке — целое число процессоров n (от 0 до 10). В каждой из следующих n строк — имя процессора, двоеточие и пары «ключ=значение» через пробел (может не быть ни одной) или слово None. В последней строке — пары представления через пробел (строка может быть пустой). Значения без пробелов.\n\nВыходные данные:\nЕсли какой-то процессор вернул None — одна строка «ошибка: имя вернул None» для первого такого. Иначе строки «ключ=значение (источник)» по алфавиту ключей, источник — имя процессора или слово view. Если контекст пуст — «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "def parse(text):\n    return dict(pair.split(\"=\", 1) for pair in text.split())\n\n\ncontext = {}\nbroken = None\nfor _ in range(int(input())):\n    name, text = input().split(\":\", 1)\n    if text.strip() == \"None\":\n        broken = broken or name\n        continue\n    for key, value in parse(text).items():\n        context[key] = (value, name)\ntry:\n    line = input()\nexcept EOFError:\n    line = \"\"\nfor key, value in parse(line).items():\n    context[key] = (value, \"view\")\nif broken:\n    print(f\"ошибка: {broken} вернул None\")\nelif not context:\n    print(\"пусто\")\nelse:\n    for key, (value, source) in sorted(context.items()):\n        print(f\"{key}={value} ({source})\")",
    "method": "Кто записал последним, тот и победил, поэтому представление обрабатываем в конце. Источник храним рядом со значением: так легко найти, откуда взялась переменная. В настоящем Django возвращённое None приводит к ошибке при отрисовке.",
    "tests": [
     {
      "input": "2\nauth: user=anna perms=3\nsite: site_name=Полка user=гость\ntitle=Книги site_name=Склад",
      "expected": "perms=3 (auth)\nsite_name=Склад (view)\ntitle=Книги (view)\nuser=гость (site)"
     },
     {
      "input": "2\nauth: user=anna\ncart: None\ntitle=Книги",
      "expected": "ошибка: cart вернул None"
     },
     {
      "input": "1\nempty:",
      "expected": "пусто"
     }
    ]
   },
   {
    "q": "Напишите команду clear_orders, которая удаляет старые заказы со статусом \"draft\".\n\nЧто нужно написать:\nПолный файл команды: импорты BaseCommand и модели Order из shop.models, класс Command с атрибутом help (любой текст), методом add_arguments с флагом --dry-run (action=\"store_true\") и методом handle. В handle отберите заказы через filter(status=\"draft\"), выведите их количество через self.stdout.write, а удаляйте методом delete() только без флага --dry-run.",
    "lang": "text",
    "starter": "from django.core.management.base import BaseCommand",
    "solution": "from django.core.management.base import BaseCommand\nfrom shop.models import Order\n\n\nclass Command(BaseCommand):\n    help = \"Удаляет черновики заказов\"\n\n    def add_arguments(self, parser):\n        parser.add_argument(\"--dry-run\", action=\"store_true\")\n\n    def handle(self, *args, **options):\n        orders = Order.objects.filter(status=\"draft\")\n        self.stdout.write(f\"Найдено заказов: {orders.count()}\")\n        if not options[\"dry_run\"]:\n            orders.delete()",
    "method": "Класс обязательно называется Command, а имя команды берётся из имени файла clear_orders.py. Флаг --dry-run в словаре options хранится как dry_run. Количество выводим до удаления, иначе считать будет нечего.",
    "tests": [
     {
      "check": "has(/from\\s+shop\\.models\\s+import\\s+[^\\n]*\\bOrder\\b/) && has(/class\\s+Command\\s*\\(\\s*BaseCommand\\s*\\)\\s*:/) && has(/^help\\s*=\\s*[\"'(]/m)",
      "label": "Класс Command с текстом help"
     },
     {
      "check": "has(/def\\s+add_arguments\\s*\\(\\s*self\\s*,\\s*parser\\s*\\)[^:]*:[\\s\\S]*parser\\.add_argument\\((?=[^)]*[\"']--dry-run[\"'])(?=[^)]*action\\s*=\\s*[\"']store_true[\"'])/)",
      "label": "Флаг --dry-run объявлен"
     },
     {
      "check": "has(/def\\s+handle\\s*\\(\\s*self\\s*,\\s*\\*args\\s*,\\s*\\*\\*options\\s*\\)/) && has(/\\.filter\\(\\s*status\\s*=\\s*[\"']draft[\"']\\s*\\)/) && has(/self\\.stdout\\.write\\(/) && has(/(if\\s+not\\s+(options\\[\\s*[\"']dry_run[\"']\\s*\\]|options\\.get\\(\\s*[\"']dry_run[\"'][^)]*\\)|dry_run)\\s*:[\\s\\S]*\\.delete\\(\\s*\\)|if\\s+(options\\[\\s*[\"']dry_run[\"']\\s*\\]|options\\.get\\(\\s*[\"']dry_run[\"'][^)]*\\)|dry_run)\\s*:[\\s\\S]*(return|else)[\\s\\S]*\\.delete\\(\\s*\\))/)",
      "label": "Вывод и удаление без флага"
     }
    ]
   },
   {
    "q": "Найдите, когда счётчик разойдётся с базой. Программист хранит число книг отдельно: получатель post_save прибавляет 1 для новой записи, получатель post_delete вычитает 1. Но массовое создание сигналов не посылает.\n\nОперации:\n«create k» — k раз вызван create(), сигнал есть каждый раз;\n«bulk_create k» — одна массовая вставка k записей, сигналов нет;\n«update» — массовое изменение цен, сигналов нет, число книг не меняется;\n«save» — сохранена существующая запись, сигнал есть, но created равно False;\n«delete k» — удалено k записей через filter().delete(), сигнал есть для каждой. В базе всегда достаточно записей.\n\nВходные данные:\nВ первой строке — целое число операций n (от 1 до 50), затем n строк с операциями; k — целое число от 1 до 1000. В начале и база, и счётчик равны 0.\n\nВыходные данные:\nПосле каждой операции — «база X, счётчик Y». Затем строка «расхождение после операции i» с номером первой операции, после которой числа стали разными, или «расхождения нет».",
    "lang": "python",
    "starter": "",
    "solution": "real = counter = 0\nfirst = None\nfor number in range(1, int(input()) + 1):\n    name, *args = input().split()\n    count = int(args[0]) if args else 0\n    if name == \"create\":\n        real += count\n        counter += count\n    elif name == \"bulk_create\":\n        real += count\n    elif name == \"delete\":\n        real -= count\n        counter -= count\n    print(f\"база {real}, счётчик {counter}\")\n    if first is None and real != counter:\n        first = number\nprint(\"расхождения нет\" if first is None else f\"расхождение после операции {first}\")",
    "method": "Ошибка появляется тихо: операция bulk_create прошла успешно, а счётчик отстал навсегда. Поэтому важные числа считают запросом count() или обновляют явно в той же транзакции, а не сигналом.",
    "tests": [
     {
      "input": "4\ncreate 3\nsave\nbulk_create 10\ndelete 2",
      "expected": "база 3, счётчик 3\nбаза 3, счётчик 3\nбаза 13, счётчик 3\nбаза 11, счётчик 1\nрасхождение после операции 3"
     },
     {
      "input": "3\ncreate 5\nupdate\ndelete 5",
      "expected": "база 5, счётчик 5\nбаза 5, счётчик 5\nбаза 0, счётчик 0\nрасхождения нет"
     },
     {
      "input": "1\nbulk_create 2",
      "expected": "база 2, счётчик 0\nрасхождение после операции 1"
     }
    ]
   },
   {
    "q": "Соберите цепочку из трёх слоёв и представления, как это делает Django. Слои идут в таком порядке:\n1) StatsMiddleware — считает все ответы по кодам;\n2) LimitMiddleware — не больше limit запросов с одного адреса за последние window секунд. Запрос в момент t учитывает принятые запросы с временем больше t - window. Лишний запрос получает 429 и сам не учитывается;\n3) AuthMiddleware — пути, которые начинаются с /admin/, доступны только пользователю root, остальным ответ 403.\nПредставление отвечает 404 для путей, которых нет в списке известных, иначе 200.\n\nВходные данные:\nВ первой строке — целые числа limit (от 1 до 100) и window (от 1 до 3600). Во второй — известные пути через пробел. В третьей — целое число запросов n (от 1 до 100). В каждой из следующих n строк: время в секундах (целое, не убывает), адрес ip, имя пользователя и путь через пробел.\n\nВыходные данные:\nn строк с кодами ответов, затем статистика «код: количество» по возрастанию кодов.",
    "lang": "python",
    "starter": "class StatsMiddleware:\n    def __init__(self, get_response):\n        self.get_response = get_response\n        self.codes = {}\n\n    def __call__(self, request):\n        status = self.get_response(request)\n        return status",
    "solution": "from collections import Counter, defaultdict\n\n\nclass StatsMiddleware:\n    def __init__(self, get_response):\n        self.get_response = get_response\n        self.codes = Counter()\n\n    def __call__(self, request):\n        status = self.get_response(request)\n        self.codes[status] += 1\n        return status\n\n\nclass LimitMiddleware:\n    def __init__(self, get_response):\n        self.get_response = get_response\n        self.history = defaultdict(list)\n\n    def __call__(self, request):\n        now, ip = request[\"time\"], request[\"ip\"]\n        recent = [t for t in self.history[ip] if t > now - window]\n        self.history[ip] = recent\n        if len(recent) >= limit:\n            return 429\n        recent.append(now)\n        return self.get_response(request)\n\n\nclass AuthMiddleware:\n    def __init__(self, get_response):\n        self.get_response = get_response\n\n    def __call__(self, request):\n        if request[\"path\"].startswith(\"/admin/\") and request[\"user\"] != \"root\":\n            return 403\n        return self.get_response(request)\n\n\ndef view(request):\n    return 200 if request[\"path\"] in known else 404\n\n\nlimit, window = map(int, input().split())\nknown = set(input().split())\nhandler = view\nfor layer in reversed([StatsMiddleware, LimitMiddleware, AuthMiddleware]):\n    handler = layer(handler)\nfor _ in range(int(input())):\n    time, ip, user, path = input().split()\n    print(handler({\"time\": int(time), \"ip\": ip, \"user\": user, \"path\": path}))\nfor code, count in sorted(handler.codes.items()):\n    print(f\"{code}: {count}\")",
    "method": "Слои оборачиваются с конца списка, поэтому первый оказывается снаружи и видит даже ответы 429. Объект слоя один на всё время работы, так что история живёт между запросами. На настоящем сервере процессов несколько, и память у каждого своя: такие счётчики хранят в общем кеше, о нём следующий урок.",
    "tests": [
     {
      "input": "2 10\n/ /admin/\n5\n0 1.1.1.1 guest /\n1 1.1.1.1 guest /admin/\n2 1.1.1.1 guest /\n3 2.2.2.2 root /admin/\n10 1.1.1.1 guest /nope",
      "expected": "200\n403\n429\n200\n404\n200: 2\n403: 1\n404: 1\n429: 1"
     },
     {
      "input": "1 5\n/a\n3\n0 x u /a\n4 x u /a\n5 x u /a",
      "expected": "200\n429\n200\n200: 2\n429: 1"
     },
     {
      "input": "5 5\n/\n1\n0 x root /admin/panel",
      "expected": "404\n404: 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "В MIDDLEWARE записаны слои A, B, C. Кто первым увидит ответ представления?",
    "o": [
     "слой C",
     "слой A",
     "слой B",
     "все одновременно"
    ],
    "a": 0,
    "e": "Запрос идёт сверху вниз, а ответ возвращается снизу вверх. Ближе всех к представлению последний слой."
   },
   {
    "q": "Слой вернул HttpResponse и не вызвал get_response. Что произойдёт?",
    "o": [
     "представление и внутренние слои не выполнятся",
     "Django вызовет представление сам после этого слоя",
     "посетитель получит ошибку 500",
     "ответ объединится с ответом представления"
    ],
    "a": 0,
    "e": "Это «короткий путь». Ответ вернётся наружу через слои, которые стоят выше."
   },
   {
    "q": "Почему SessionMiddleware стоит раньше AuthenticationMiddleware?",
    "o": [
     "так сделано по алфавиту",
     "сессия создаётся только для администраторов",
     "иначе не загрузятся статические файлы",
     "пользователя узнают по данным сессии"
    ],
    "a": 3,
    "e": "Слой аутентификации читает request.session. Если сессии ещё нет, он сообщит об ошибке настройки."
   },
   {
    "q": "Какая операция отправит сигнал post_save?",
    "o": [
     "Book.objects.filter(pk=1).update(price=5)",
     "Book.objects.bulk_create(books)",
     "book.save()",
     "Book.objects.bulk_update(books, [\"price\"])"
    ],
    "a": 2,
    "e": "Массовые операции пишут прямо в базу и не вызывают save(), поэтому сигналов сохранения нет."
   },
   {
    "q": "Получатель написан в signals.py, но не срабатывает. Что проверить первым?",
    "o": [
     "есть ли у модели метод __str__",
     "импортирован ли файл в методе ready() класса AppConfig",
     "включён ли режим DEBUG",
     "добавлен ли файл в список MIDDLEWARE"
    ],
    "a": 1,
    "e": "Декоратор receiver выполняется при импорте файла. Если файл никто не импортировал, подключения не было."
   },
   {
    "q": "Сигнал отправляет письмо, это занимает три секунды. Что почувствует посетитель?",
    "o": [
     "страница будет открываться на три секунды дольше",
     "ничего, сигналы работают в фоне",
     "страница откроется сразу, а письмо придёт позже",
     "сервер ответит кодом 429"
    ],
    "a": 0,
    "e": "Получатели вызываются сразу, в том же запросе. Для долгой работы нужны фоновые задачи."
   },
   {
    "q": "Когда сигнал действительно уместен?",
    "o": [
     "нужно откликнуться на событие в модели чужой библиотеки",
     "нужно вызвать соседнюю функцию своего проекта",
     "нужно ускорить сохранение записи",
     "нужно передать переменную в шаблон"
    ],
    "a": 0,
    "e": "Чужой код менять нельзя, а сигнал позволяет подключиться к нему. В своём проекте понятнее обычная функция."
   },
   {
    "q": "Где должен лежать файл своей команды discount приложения library?",
    "o": [
     "library/management/commands/discount.py",
     "library/commands/discount.py",
     "config/manage/discount.py",
     "library/management/discount.py"
    ],
    "a": 0,
    "e": "Django ищет команды только в папке management/commands установленных приложений. Имя файла становится именем команды."
   },
   {
    "q": "Как прочитать флаг --dry-run внутри handle?",
    "o": [
     "options[\"--dry-run\"]",
     "args[\"dry-run\"]",
     "self.dry_run",
     "options[\"dry_run\"]"
    ],
    "a": 3,
    "e": "Ведущие черточки отбрасываются, а чёрточка внутри имени становится подчёркиванием."
   },
   {
    "q": "И контекстный процессор, и представление передали переменную title. Что увидит шаблон?",
    "o": [
     "значение из представления",
     "значение из процессора",
     "оба значения через пробел",
     "ошибку о повторном имени"
    ],
    "a": 0,
    "e": "Данные представления важнее: они точнее описывают конкретную страницу."
   }
  ]
 }
]);
