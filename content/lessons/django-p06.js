addLessons("django", [
 {
  "id": "dj-6-1",
  "body": "## Что мы построим\nСоберём всё изученное в один законченный проект: **блог с API**. Посетители читают посты в браузере, авторы пишут и редактируют свои, а мобильное приложение получает те же данные в JSON. Проект небольшой, но устроен как настоящий: с правами, тестами и настройками для сервера.\n\nПовторяйте шаги у себя на компьютере. Весь код урока рабочий, его можно собрать файл за файлом.\n\n## Требования\nПрежде чем писать код, запишем, что должно получиться. Это сбережёт часы переделок.\n\nКто пользуется:\n- **гость** читает опубликованные посты и комментарии;\n- **автор** (любой вошедший) пишет посты, видит свои черновики, меняет и удаляет только своё, оставляет комментарии;\n- **администратор** управляет всем через админ-панель.\n\nПравила:\n- черновик видит только его автор; для остальных его как будто нет — ответ `404`;\n- автора поста ставит сервер, а не форма;\n- список делится на страницы по 5 постов, есть поиск по заголовку;\n- API соблюдает **те же** правила, что и страницы;\n- список не делает лишних запросов к базе.\n\nПоследняя проверка требований — «как я узнаю, что это работает?». Каждое правило выше превратится в тест.\n\n### Начало\n```bash\nmkdir blog_project\ncd blog_project\npython -m venv .venv\nsource .venv/bin/activate\npython -m pip install django djangorestframework\ndjango-admin startproject config .\npython manage.py startapp accounts\npython manage.py startapp blog\ngit init\n```\nВ Windows окружение включают командой `.venv\\Scripts\\activate`. Сразу создайте `.gitignore` со строками `.venv/`, `.env`, `db.sqlite3`, `__pycache__/`, `staticfiles/`.\n\nВ конец `settings.py` добавляем своё:\n```python\n# config/settings.py\nimport os\n\nINSTALLED_APPS += [\"rest_framework\", \"rest_framework.authtoken\", \"accounts\", \"blog\"]\nAUTH_USER_MODEL = \"accounts.User\"\nLANGUAGE_CODE = \"ru\"\n\nLOGIN_URL = \"login\"\nLOGIN_REDIRECT_URL = \"blog:post_list\"\nLOGOUT_REDIRECT_URL = \"blog:post_list\"\n\nREST_FRAMEWORK = {\n    \"DEFAULT_AUTHENTICATION_CLASSES\": [\n        \"rest_framework.authentication.TokenAuthentication\",\n        \"rest_framework.authentication.SessionAuthentication\",\n    ],\n    \"DEFAULT_PERMISSION_CLASSES\": [\"rest_framework.permissions.IsAuthenticatedOrReadOnly\"],\n    \"DEFAULT_PAGINATION_CLASS\": \"rest_framework.pagination.PageNumberPagination\",\n    \"PAGE_SIZE\": 5,\n    \"DEFAULT_THROTTLE_RATES\": {\"login\": \"5/min\"},\n}\n```\n\n## Модели\nСвоя модель пользователя — до первой миграции, даже если она пустая:\n```python\n# accounts/models.py\nfrom django.contrib.auth.models import AbstractUser\n\n\nclass User(AbstractUser):\n    pass\n```\nГлавное решение проекта — где хранить правило «кто что видит». Если написать условие в каждом представлении, однажды его забудут. Поэтому правило живёт в **одном месте**, в наборе записей модели:\n```python\n# blog/models.py\nfrom django.conf import settings\nfrom django.db import models\nfrom django.db.models import Count, Q\nfrom django.urls import reverse\n\n\nclass Tag(models.Model):\n    name = models.CharField(\"название\", max_length=30, unique=True)\n\n    def __str__(self):\n        return self.name\n\n\nclass PostQuerySet(models.QuerySet):\n    def visible_to(self, user):\n        if user.is_authenticated:\n            return self.filter(Q(published=True) | Q(author=user))\n        return self.filter(published=True)\n\n    def for_list(self):\n        return (\n            self.select_related(\"author\")\n            .prefetch_related(\"tags\")\n            .annotate(comment_count=Count(\"comments\"))\n            .order_by(\"-created_at\", \"-id\")\n        )\n\n\nclass Post(models.Model):\n    title = models.CharField(\"заголовок\", max_length=100)\n    body = models.TextField(\"текст\")\n    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name=\"posts\")\n    tags = models.ManyToManyField(Tag, blank=True, related_name=\"posts\", verbose_name=\"метки\")\n    published = models.BooleanField(\"опубликовано\", default=False)\n    created_at = models.DateTimeField(\"создано\", auto_now_add=True)\n\n    objects = PostQuerySet.as_manager()\n\n    class Meta:\n        ordering = [\"-created_at\", \"-id\"]\n        indexes = [models.Index(fields=[\"published\", \"-created_at\"], name=\"post_published_idx\")]\n\n    def __str__(self):\n        return self.title\n\n    def get_absolute_url(self):\n        return reverse(\"blog:post_detail\", args=[self.pk])\n\n\nclass Comment(models.Model):\n    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name=\"comments\")\n    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)\n    text = models.TextField(\"текст\", max_length=1000)\n    created_at = models.DateTimeField(auto_now_add=True)\n\n    class Meta:\n        ordering = [\"created_at\", \"id\"]\n```\nРазберём решения:\n- `as_manager()` превращает набор записей в менеджер. Методы можно соединять: `Post.objects.visible_to(user).for_list()`;\n- сортировка заканчивается на `-id`: даже при одинаковом времени порядок постоянный, и пагинация не путается;\n- в `for_list` порядок указан ещё раз, и это не лишнее. Если в запросе есть `annotate` с подсчётом, Django **не применяет** сортировку из `Meta`. Без `order_by` посты пришли бы в случайном порядке, а тесты показали бы предупреждение `UnorderedObjectListWarning`;\n- индекс повторяет самый частый запрос — опубликованные, сначала новые.\n\nАдмин-панель — самый быстрый способ получить рабочее место администратора:\n```python\n# blog/admin.py\nfrom django.contrib import admin\n\nfrom .models import Post, Tag\n\n\n@admin.register(Post)\nclass PostAdmin(admin.ModelAdmin):\n    list_display = [\"title\", \"author\", \"published\", \"created_at\"]\n    list_filter = [\"published\", \"tags\"]\n    search_fields = [\"title\", \"author__username\"]\n\n\nadmin.site.register(Tag)\n```\n```bash\npython manage.py makemigrations\npython manage.py migrate\npython manage.py createsuperuser\n```\nМодель `User` тоже зарегистрируйте, в `accounts/admin.py`: `admin.site.register(User, UserAdmin)`, где `UserAdmin` берётся из `django.contrib.auth.admin`.\n\n## Страницы\nТри страницы для чтения и три для автора. Классы представлений берут на себя почти всё:\n```python\n# blog/views.py\nfrom django.contrib.auth.decorators import login_required\nfrom django.contrib.auth.mixins import LoginRequiredMixin\nfrom django.shortcuts import get_object_or_404, redirect\nfrom django.urls import reverse_lazy\nfrom django.views.decorators.http import require_POST\nfrom django.views.generic import CreateView, DeleteView, DetailView, ListView, UpdateView\n\nfrom .forms import CommentForm\nfrom .models import Post\n\n\nclass PostListView(ListView):\n    paginate_by = 5\n    context_object_name = \"posts\"\n\n    def get_queryset(self):\n        posts = Post.objects.visible_to(self.request.user).for_list()\n        query = self.request.GET.get(\"q\", \"\").strip()\n        return posts.filter(title__icontains=query) if query else posts\n\n\nclass PostDetailView(DetailView):\n    def get_queryset(self):\n        return Post.objects.visible_to(self.request.user).select_related(\"author\")\n\n    def get_context_data(self, **kwargs):\n        context = super().get_context_data(**kwargs)\n        context[\"comments\"] = self.object.comments.select_related(\"author\")\n        context[\"form\"] = CommentForm()\n        return context\n\n\nclass PostCreateView(LoginRequiredMixin, CreateView):\n    model = Post\n    fields = [\"title\", \"body\", \"tags\", \"published\"]\n\n    def form_valid(self, form):\n        form.instance.author = self.request.user\n        return super().form_valid(form)\n\n\nclass OwnPostMixin(LoginRequiredMixin):\n    def get_queryset(self):\n        return Post.objects.filter(author=self.request.user)\n\n\nclass PostUpdateView(OwnPostMixin, UpdateView):\n    fields = [\"title\", \"body\", \"tags\", \"published\"]\n\n\nclass PostDeleteView(OwnPostMixin, DeleteView):\n    success_url = reverse_lazy(\"blog:post_list\")\n\n\n@require_POST\n@login_required\ndef add_comment(request, pk):\n    post = get_object_or_404(Post.objects.visible_to(request.user), pk=pk)\n    form = CommentForm(request.POST)\n    if form.is_valid():\n        form.instance.post = post\n        form.instance.author = request.user\n        form.save()\n    return redirect(post)\n```\n```python\n# blog/forms.py\nfrom django import forms\n\nfrom .models import Comment\n\n\nclass CommentForm(forms.ModelForm):\n    class Meta:\n        model = Comment\n        fields = [\"text\"]\n```\n```python\n# blog/urls.py\nfrom django.urls import path\n\nfrom . import views\n\napp_name = \"blog\"\nurlpatterns = [\n    path(\"\", views.PostListView.as_view(), name=\"post_list\"),\n    path(\"posts/new/\", views.PostCreateView.as_view(), name=\"post_create\"),\n    path(\"posts/<int:pk>/\", views.PostDetailView.as_view(), name=\"post_detail\"),\n    path(\"posts/<int:pk>/edit/\", views.PostUpdateView.as_view(), name=\"post_update\"),\n    path(\"posts/<int:pk>/delete/\", views.PostDeleteView.as_view(), name=\"post_delete\"),\n    path(\"posts/<int:pk>/comment/\", views.add_comment, name=\"add_comment\"),\n]\n```\nШаблоны. Общая основа и страница списка:\n```html\n{# blog/templates/blog/base.html #}\n<!doctype html>\n<html lang=\"ru\">\n<head><meta charset=\"utf-8\"><title>{% block title %}Блог{% endblock %}</title></head>\n<body>\n<nav>\n  <a href=\"{% url 'blog:post_list' %}\">Все посты</a>\n  {% if user.is_authenticated %}\n    <a href=\"{% url 'blog:post_create' %}\">Написать</a>\n    <form method=\"post\" action=\"{% url 'logout' %}\">{% csrf_token %}<button>Выйти ({{ user.username }})</button></form>\n  {% else %}\n    <a href=\"{% url 'login' %}\">Войти</a>\n  {% endif %}\n</nav>\n{% block content %}{% endblock %}\n</body>\n</html>\n```\n```html\n{# blog/templates/blog/post_list.html #}\n{% extends \"blog/base.html\" %}\n{% block content %}\n<form><input name=\"q\" value=\"{{ request.GET.q }}\" aria-label=\"Поиск\"><button>Найти</button></form>\n{% for post in posts %}\n  <article>\n    <h2><a href=\"{{ post.get_absolute_url }}\">{{ post.title }}</a>{% if not post.published %} (черновик){% endif %}</h2>\n    <p>{{ post.author.username }}, {{ post.created_at|date:\"d.m.Y\" }}, комментариев: {{ post.comment_count }}</p>\n    <p>{% for tag in post.tags.all %}#{{ tag.name }} {% endfor %}</p>\n  </article>\n{% empty %}\n  <p>Ничего не найдено</p>\n{% endfor %}\n{% if page_obj.has_previous %}<a href=\"{% querystring page=page_obj.previous_page_number %}\">Назад</a>{% endif %}\n{% if page_obj.has_next %}<a href=\"{% querystring page=page_obj.next_page_number %}\">Вперёд</a>{% endif %}\n{% endblock %}\n```\nСтраница поста и формы:\n```html\n{# blog/templates/blog/post_detail.html #}\n{% extends \"blog/base.html\" %}\n{% block title %}{{ post.title }}{% endblock %}\n{% block content %}\n<h1>{{ post.title }}</h1>\n{{ post.body|linebreaks }}\n{% if post.author == user %}\n  <a href=\"{% url 'blog:post_update' post.pk %}\">Изменить</a>\n  <a href=\"{% url 'blog:post_delete' post.pk %}\">Удалить</a>\n{% endif %}\n{% for comment in comments %}<p><b>{{ comment.author.username }}</b>: {{ comment.text }}</p>{% endfor %}\n{% if user.is_authenticated %}\n<form method=\"post\" action=\"{% url 'blog:add_comment' post.pk %}\">{% csrf_token %}{{ form.as_p }}<button>Отправить</button></form>\n{% endif %}\n{% endblock %}\n```\n```html\n{# blog/templates/blog/post_form.html #}\n{% extends \"blog/base.html\" %}\n{% block content %}\n<form method=\"post\">{% csrf_token %}{{ form.as_p }}<button>Сохранить</button></form>\n{% endblock %}\n```\nСделайте по этому же образцу ещё два файла: `blog/post_confirm_delete.html` с вопросом и кнопкой «Удалить» и `registration/login.html` с кнопкой «Войти». Оба — форма с `method=\"post\"` и `csrf_token`.\n\n## Права\nПосмотрите, как мало отдельных проверок понадобилось:\n- чужой черновик не найдётся: его нет в `visible_to`;\n- чужой пост нельзя изменить: его нет в `get_queryset` у `OwnPostMixin`;\n- гостя на вход отправит `LoginRequiredMixin`;\n- автора подставляет `form_valid`, в форме такого поля нет.\n\nКнопки «Изменить» и «Удалить» скрыты от чужих, но это лишь удобство. Защищает сервер.\n\n## API\nДля приложения нужны те же посты в JSON. Правило видимости уже написано — просто зовём его:\n```python\n# blog/serializers.py\nfrom rest_framework import serializers\n\nfrom .models import Comment, Post, Tag\n\n\nclass PostSerializer(serializers.ModelSerializer):\n    author = serializers.CharField(source=\"author.username\", read_only=True)\n    tags = serializers.SlugRelatedField(slug_field=\"name\", many=True, queryset=Tag.objects.all(), required=False)\n    comment_count = serializers.IntegerField(read_only=True, default=0)\n\n    class Meta:\n        model = Post\n        fields = [\"id\", \"title\", \"body\", \"author\", \"tags\", \"published\", \"created_at\", \"comment_count\"]\n\n    def validate_title(self, value):\n        if len(value) < 3:\n            raise serializers.ValidationError(\"Заголовок короче трёх символов.\")\n        return value\n\n\nclass CommentSerializer(serializers.ModelSerializer):\n    author = serializers.CharField(source=\"author.username\", read_only=True)\n\n    class Meta:\n        model = Comment\n        fields = [\"id\", \"author\", \"text\", \"created_at\"]\n```\n`SlugRelatedField` показывает связь не номером, а значением поля: вместо `\"tags\": [1, 2]` клиент видит `\"tags\": [\"python\", \"sql\"]` и присылает так же.\n```python\n# blog/api.py\nfrom rest_framework import filters, permissions, status, viewsets\nfrom rest_framework.authtoken.views import ObtainAuthToken\nfrom rest_framework.decorators import action\nfrom rest_framework.response import Response\nfrom rest_framework.throttling import ScopedRateThrottle\n\nfrom .models import Post\nfrom .serializers import CommentSerializer, PostSerializer\n\n\nclass IsAuthorOrReadOnly(permissions.BasePermission):\n    def has_object_permission(self, request, view, obj):\n        return request.method in permissions.SAFE_METHODS or obj.author_id == request.user.pk\n\n\nclass PostViewSet(viewsets.ModelViewSet):\n    serializer_class = PostSerializer\n    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsAuthorOrReadOnly]\n    filter_backends = [filters.SearchFilter]\n    search_fields = [\"title\"]\n\n    def get_queryset(self):\n        return Post.objects.visible_to(self.request.user).for_list()\n\n    def perform_create(self, serializer):\n        serializer.save(author=self.request.user)\n\n    @action(detail=True, methods=[\"get\", \"post\"], permission_classes=[permissions.IsAuthenticatedOrReadOnly])\n    def comments(self, request, pk=None):\n        post = self.get_object()\n        if request.method == \"GET\":\n            comments = post.comments.select_related(\"author\")\n            return Response(CommentSerializer(comments, many=True).data)\n        serializer = CommentSerializer(data=request.data)\n        serializer.is_valid(raise_exception=True)\n        serializer.save(post=post, author=request.user)\n        return Response(serializer.data, status=status.HTTP_201_CREATED)\n\n\nclass LoginView(ObtainAuthToken):\n    throttle_classes = [ScopedRateThrottle]\n    throttle_scope = \"login\"\n```\nУ действия `comments` свои права: комментировать чужой пост можно, а менять — нет. Без этой строки сработал бы `IsAuthorOrReadOnly`, и писать комментарии смог бы только автор поста.\n\nСоединяем всё в главном файле адресов:\n```python\n# config/urls.py\nfrom django.contrib import admin\nfrom django.contrib.auth import views as auth_views\nfrom django.urls import include, path\nfrom rest_framework.routers import DefaultRouter\n\nfrom blog import api\n\nrouter = DefaultRouter()\nrouter.register(\"posts\", api.PostViewSet, basename=\"post\")\n\nurlpatterns = [\n    path(\"admin/\", admin.site.urls),\n    path(\"login/\", auth_views.LoginView.as_view(), name=\"login\"),\n    path(\"logout/\", auth_views.LogoutView.as_view(), name=\"logout\"),\n    path(\"api/\", include(router.urls)),\n    path(\"api/login/\", api.LoginView.as_view()),\n    path(\"\", include(\"blog.urls\")),\n]\n```\n\n## Тесты\nБерём список требований и идём по нему сверху вниз. Каждое правило проверяем и на страницах, и в API:\n```python\n# blog/tests.py\nfrom django.contrib.auth import get_user_model\nfrom django.core.cache import cache\nfrom django.urls import reverse\nfrom rest_framework.test import APITestCase\n\nfrom .models import Comment, Post, Tag\n\n\nclass BlogTests(APITestCase):\n    @classmethod\n    def setUpTestData(cls):\n        User = get_user_model()\n        cls.vera = User.objects.create_user(\"vera\", password=\"Parol-12345\")\n        cls.oleg = User.objects.create_user(\"oleg\", password=\"Parol-12345\")\n        cls.post = Post.objects.create(title=\"Списки\", body=\"Текст\", author=cls.vera, published=True)\n        cls.draft = Post.objects.create(title=\"Черновик\", body=\"Текст\", author=cls.vera)\n        cls.post.tags.add(Tag.objects.create(name=\"python\"))\n\n    def setUp(self):\n        cache.clear()                     # счётчики ограничения частоты живут в кеше\n\n    def test_draft_is_visible_only_to_author(self):\n        for who, code in [(None, 404), (self.oleg, 404), (self.vera, 200)]:\n            if who:\n                self.client.force_login(who)\n            for url in [self.draft.get_absolute_url(), reverse(\"post-detail\", args=[self.draft.pk])]:\n                with self.subTest(who=who, url=url):\n                    self.assertEqual(self.client.get(url).status_code, code)\n\n    def test_guest_is_sent_to_login(self):\n        url = reverse(\"blog:post_create\")\n        self.assertRedirects(self.client.get(url), f\"{reverse('login')}?next={url}\")\n\n    def test_server_sets_author(self):\n        self.client.force_login(self.oleg)\n        self.client.post(reverse(\"blog:post_create\"), {\"title\": \"Мой\", \"body\": \"Т\", \"author\": self.vera.pk})\n        self.assertEqual(Post.objects.get(title=\"Мой\").author, self.oleg)\n\n    def test_stranger_cannot_change_post(self):\n        self.client.force_login(self.oleg)\n        page = self.client.post(reverse(\"blog:post_delete\", args=[self.post.pk]))\n        api = self.client.patch(reverse(\"post-detail\", args=[self.post.pk]), {\"title\": \"Взлом\"})\n        self.assertEqual((page.status_code, api.status_code), (404, 403))\n        self.post.refresh_from_db()\n        self.assertEqual(self.post.title, \"Списки\")\n\n    def test_comment_is_escaped(self):\n        self.client.force_login(self.oleg)\n        url = reverse(\"post-comments\", args=[self.post.pk])\n        self.assertEqual(self.client.post(url, {\"text\": \"<script>x</script>\"}).status_code, 201)\n        page = self.client.get(self.post.get_absolute_url())\n        self.assertContains(page, \"&lt;script&gt;\")\n        self.assertNotContains(page, \"<script>\")\n\n    def test_api_login_and_create(self):\n        token = self.client.post(\"/api/login/\", {\"username\": \"oleg\", \"password\": \"Parol-12345\"}).json()[\"token\"]\n        self.client.credentials(HTTP_AUTHORIZATION=\"Token \" + token)\n        url = reverse(\"post-list\")\n        bad = self.client.post(url, {\"title\": \"Ой\", \"body\": \"Т\"}, format=\"json\")\n        good = self.client.post(url, {\"title\": \"Из API\", \"body\": \"Т\", \"tags\": [\"python\"]}, format=\"json\")\n        self.assertEqual(bad.json(), {\"title\": [\"Заголовок короче трёх символов.\"]})\n        self.assertEqual((good.status_code, good.json()[\"author\"]), (201, \"oleg\"))\n\n    def test_list_has_constant_number_of_queries(self):\n        for number in range(4):\n            post = Post.objects.create(title=f\"П{number}\", body=\"Т\", author=self.oleg, published=True)\n            Comment.objects.create(post=post, author=self.vera, text=\"Да\")\n        for url in [reverse(\"blog:post_list\"), reverse(\"post-list\")]:\n            with self.subTest(url=url), self.assertNumQueries(3):\n                self.client.get(url)      # сколько всего, посты с авторами, метки\n```\n```bash\npython manage.py test\n# Found 7 test(s).\n# ...\n# Ran 7 tests in 0.645s\n#\n# OK\n```\nТесты написаны рядом с кодом не для красоты. Завтра вы поменяете `visible_to`, и они сразу скажут, не открылись ли черновики.\n\n## Запуск\nДома всё просто: `python manage.py runserver`, заходим на `/admin/`, создаём пару меток и постов. API удобно смотреть в браузере по адресу `/api/posts/`.\n\nПеред сервером пройдите список из двух прошлых уроков:\n- секреты и имя сайта — в переменных окружения, `DEBUG` выключен;\n- `python manage.py check --deploy` без замечаний;\n- PostgreSQL, `collectstatic`, Gunicorn за Nginx или Docker;\n- резервная копия базы и журнал ошибок.\n\nИ напишите `README.md`: что это за проект, как запустить, как прогнать тесты. Через полгода самым благодарным читателем будете вы сами.\n\n### Куда развивать\n- регистрация и профиль автора;\n- картинка к посту с проверкой файла;\n- письмо автору о новом комментарии — через Celery и `delay_on_commit`;\n- кеш боковой панели с популярными метками;\n- фильтр по меткам и документация OpenAPI.\n\nДобавляйте по одному: требование, тест, код, коммит.\n\n## Итоги\n- Проект начинается с требований, и каждое из них становится тестом.\n- Правило видимости живёт в одном месте — в `PostQuerySet.visible_to`. Страницы и API зовут его.\n- Владельца ставит сервер, чужие записи не попадают в `get_queryset`.\n- Список загружает связи заранее, а тест следит за числом запросов.\n- Путь на сервер — настройки из окружения, `check --deploy`, миграции, статика, Gunicorn и Nginx.\n\nВы прошли путь от первой страницы до проекта, который можно показать работодателю. Поздравляем!",
  "tasks": [
   {
    "q": "Сделайте краткое начало поста для списка. Если текст не длиннее n знаков, выводим его целиком. Иначе берём столько целых слов с начала, чтобы вместе с пробелами между ними и знаком «…» в конце получилось не больше n знаков. Если не помещается даже первое слово, режем его: первые n − 1 знаков и «…».\n\nВходные данные:\nВ первой строке — целое число n (от 2 до 200). Во второй — текст поста (от 1 до 1000 знаков, слова разделены одним пробелом, по краям пробелов нет).\n\nВыходные данные:\nОдна строка — начало поста.",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\ntext = input()\nif len(text) <= n:\n    print(text)\nelse:\n    result = \"\"\n    for word in text.split():\n        candidate = f\"{result} {word}\".strip()\n        if len(candidate) + 1 > n:\n            break\n        result = candidate\n    print((result or text[:n - 1]) + \"…\")",
    "method": "Проверяем длину вместе с многоточием — это один знак, а не три точки. Похожую работу в шаблоне делает фильтр truncatechars, но он режет посреди слова. Такое начало лучше считать при выводе, а в базе хранить полный текст.",
    "tests": [
     {
      "input": "15\nСписок хранит значения по порядку",
      "expected": "Список хранит…"
     },
     {
      "input": "33\nСписок хранит значения по порядку",
      "expected": "Список хранит значения по порядку"
     },
     {
      "input": "5\nИндексирование базы",
      "expected": "Инде…"
     }
    ]
   },
   {
    "q": "Постройте ленту блога для посетителя. Опубликованные посты видят все, черновик — только его автор. Сначала идут новые: по убыванию даты, при равной дате — по убыванию номера.\n\nВходные данные:\nВ первой строке — имя посетителя или знак «-» для гостя. Во второй — размер страницы и номер страницы через пробел (от 1 до 100). В третьей — целое число постов n (от 1 до 100). В каждой из следующих n строк — номер, автор, дата вида 2026-03-01, pub или draft и заголовок (остаток строки) через пробел.\n\nВыходные данные:\nЕсли страницы нет — «404» (первая страница есть всегда). Иначе посты страницы по одному на строке: «номер заголовок», для черновика с добавлением « (черновик)». Если лента пуста — «Ничего не найдено».",
    "lang": "python",
    "starter": "",
    "solution": "user = input()\nsize, page = map(int, input().split())\nposts = []\nfor _ in range(int(input())):\n    number, author, date, state, title = input().split(\" \", 4)\n    if state == \"pub\" or author == user:\n        posts.append((date, int(number), state, title))\nposts.sort(reverse=True)\npages = max(1, -(-len(posts) // size))\nif page > pages:\n    print(404)\nelif not posts:\n    print(\"Ничего не найдено\")\nelse:\n    for _date, number, state, title in posts[(page - 1) * size:page * size]:\n        print(number, title + (\" (черновик)\" if state == \"draft\" else \"\"))",
    "method": "Сначала отбираем видимые посты, и только потом делим на страницы. Если сделать наоборот, страницы окажутся разной длины, а по пустым местам можно будет догадаться о чужих черновиках. Номера уникальны, поэтому сортировка никогда не дойдёт до сравнения состояний.",
    "tests": [
     {
      "input": "vera\n2 1\n4\n1 vera 2026-03-01 pub Списки\n2 oleg 2026-03-02 draft Тайна\n3 vera 2026-03-03 draft Мой план\n4 oleg 2026-03-01 pub Индексы в базе",
      "expected": "3 Мой план (черновик)\n4 Индексы в базе"
     },
     {
      "input": "-\n5 1\n2\n1 vera 2026-03-01 draft Списки\n2 oleg 2026-03-02 draft Тайна",
      "expected": "Ничего не найдено"
     },
     {
      "input": "oleg\n1 3\n2\n1 vera 2026-03-01 pub Списки\n2 oleg 2026-03-02 draft Тайна",
      "expected": "404"
     }
    ]
   },
   {
    "q": "Добавьте в блог закладки: пользователь сохраняет пост, чтобы прочитать позже. Один пост можно добавить в закладки только один раз.\n\nЧто нужно написать:\nМодель Bookmark с полями user (внешний ключ на settings.AUTH_USER_MODEL), post (внешний ключ на Post) и created_at (заполняется само при создании). При удалении пользователя или поста закладка удаляется. В Meta — ограничение UniqueConstraint по полям user и post с именем unique_bookmark.",
    "lang": "text",
    "starter": "from django.conf import settings\nfrom django.db import models",
    "solution": "from django.conf import settings\nfrom django.db import models\n\n\nclass Bookmark(models.Model):\n    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name=\"bookmarks\")\n    post = models.ForeignKey(\"Post\", on_delete=models.CASCADE, related_name=\"bookmarks\")\n    created_at = models.DateTimeField(auto_now_add=True)\n\n    class Meta:\n        constraints = [\n            models.UniqueConstraint(fields=[\"user\", \"post\"], name=\"unique_bookmark\"),\n        ]",
    "method": "Ограничение UniqueConstraint живёт в самой базе: она откажет в повторе, даже если два запроса пришли одновременно. Проверка «а нет ли уже такой» в коде от этого не спасает. В представлении удобно использовать get_or_create.",
    "tests": [
     {
      "check": "has(/class\\s+Bookmark\\s*\\(\\s*models\\.Model\\s*\\)/) && has(/\\buser\\s*=\\s*models\\.ForeignKey\\((?=[^\\n]*|\\s)[\\s\\S]*?settings\\.AUTH_USER_MODEL[\\s\\S]*?on_delete\\s*=\\s*models\\.CASCADE/) && has(/\\bpost\\s*=\\s*models\\.ForeignKey\\(\\s*(to\\s*=\\s*)?[\"']?(blog\\.)?Post[\"']?\\s*,[\\s\\S]*?on_delete\\s*=\\s*models\\.CASCADE/)",
      "label": "Две связи с удалением вместе с владельцем"
     },
     {
      "check": "has(/created_at\\s*=\\s*models\\.DateTimeField\\([^)\\n]*(auto_now_add\\s*=\\s*True|default\\s*=\\s*(timezone\\.)?now\\b(?!\\())/)",
      "label": "Дата заполняется сама"
     },
     {
      "check": "has(/constraints\\s*=\\s*[\\[(]\\s*(models\\.)?UniqueConstraint\\((?=[\\s\\S]*?fields\\s*=\\s*[\\[(]\\s*([\"']user[\"']\\s*,\\s*[\"']post[\"']|[\"']post[\"']\\s*,\\s*[\"']user[\"'])\\s*,?\\s*[\\])])(?=[\\s\\S]*?name\\s*=\\s*[\"']unique_bookmark[\"'])/)",
      "label": "Повтор запрещён ограничением базы"
     }
    ]
   },
   {
    "q": "Соберите облако меток для боковой панели. Считаются только опубликованные посты. Метка без опубликованных постов не показывается. Размер шрифта — от 1 до 3: у самых частых 3, у остальных — 1 + 2 * count // max, где count — число постов метки, max — наибольшее число.\n\nВходные данные:\nВ первой строке — целое число постов n (от 1 до 100). В каждой из следующих n строк — pub или draft, затем метки через пробел (может не быть, в одном посте метки не повторяются).\n\nВыходные данные:\nПо строке на метку: «метка количество размер». Порядок — по убыванию количества, при равенстве — по алфавиту. Если показывать нечего — «меток нет».",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\ncounts = Counter()\nfor _ in range(int(input())):\n    state, *tags = input().split()\n    if state == \"pub\":\n        counts.update(tags)\nif counts:\n    biggest = max(counts.values())\n    for tag, count in sorted(counts.items(), key=lambda pair: (-pair[1], pair[0])):\n        print(tag, count, 1 + 2 * count // biggest)\nelse:\n    print(\"меток нет\")",
    "method": "При count, равном max, формула даёт 1 + 2 = 3, так что отдельное условие не нужно. В Django число считает база: Tag.objects.annotate(n=Count(\"posts\", filter=Q(posts__published=True))).filter(n__gt=0). Панель видна на каждой странице, поэтому её хорошо закешировать.",
    "tests": [
     {
      "input": "4\npub python sql\npub python\ndraft python sql secret\npub python web",
      "expected": "python 3 3\nsql 1 1\nweb 1 1"
     },
     {
      "input": "2\ndraft python\npub",
      "expected": "меток нет"
     },
     {
      "input": "3\npub b a\npub b\npub c a",
      "expected": "a 2 3\nb 2 3\nc 1 2"
     }
    ]
   },
   {
    "q": "Напишите правило видимости комментариев. Комментарий может быть скрыт модератором (поле hidden). Скрытый комментарий видят только его автор и сотрудники (is_staff).\n\nЧто нужно написать:\nКласс CommentQuerySet на основе models.QuerySet с методом visible_to(self, user). Сотрудник получает все комментарии; другой вошедший — не скрытые и свои; гость — только не скрытые. Используйте объект Q.",
    "lang": "text",
    "starter": "from django.db import models\nfrom django.db.models import Q",
    "solution": "from django.db import models\nfrom django.db.models import Q\n\n\nclass CommentQuerySet(models.QuerySet):\n    def visible_to(self, user):\n        if user.is_staff:\n            return self\n        if user.is_authenticated:\n            return self.filter(Q(hidden=False) | Q(author=user))\n        return self.filter(hidden=False)",
    "method": "У гостя is_staff тоже есть и равно False, поэтому первая проверка безопасна. Передавать гостя в Q(author=user) нельзя: AnonymousUser не запись базы, и будет ошибка. Правило в одном месте одинаково работает для страниц, API и подсчётов.",
    "tests": [
     {
      "check": "has(/class\\s+CommentQuerySet\\s*\\(\\s*(models\\.)?QuerySet\\s*\\)\\s*:/) && has(/def\\s+visible_to\\s*\\(\\s*self\\s*,\\s*user\\s*\\)/)",
      "label": "Набор записей с методом visible_to"
     },
     {
      "check": "has(/if\\s+user\\.is_staff\\s*:\\s*\\n?\\s*return\\s+self(\\.all\\(\\s*\\))?\\s*$/m) && has(/user\\.is_(authenticated|anonymous)\\b/)",
      "label": "Сотрудник видит всё, проверен вход"
     },
     {
      "check": "has(/(Q\\(\\s*hidden\\s*=\\s*False\\s*\\)|~Q\\(\\s*hidden\\s*=\\s*True\\s*\\))\\s*\\|\\s*Q\\(\\s*author(_id)?\\s*=\\s*user(\\.pk|\\.id)?\\s*\\)|Q\\(\\s*author(_id)?\\s*=\\s*user(\\.pk|\\.id)?\\s*\\)\\s*\\|\\s*(Q\\(\\s*hidden\\s*=\\s*False\\s*\\)|~Q\\(\\s*hidden\\s*=\\s*True\\s*\\))/) && has(/\\.(filter\\(\\s*hidden\\s*=\\s*False\\s*\\)|exclude\\(\\s*hidden\\s*=\\s*True\\s*\\))/)",
      "label": "Отбор не скрытых и своих"
     }
    ]
   },
   {
    "q": "Предскажите код ответа блога. Правила — из урока. Страницы: page view (чтение), page edit (форма изменения), page delete (удаление). API: api GET, api PATCH, api DELETE. Данные запросов всегда верные, токен CSRF на месте.\n\nВходные данные:\nВ первой строке — автор поста и состояние через пробел: pub или draft. Во второй — целое число запросов n (от 1 до 30). В каждой из следующих n строк — посетитель (имя или знак «-» для гостя), вид (page или api) и действие через пробел. Действия страниц — view, edit (открыть форму, GET), delete (отправить, POST). Удаление в этой задаче ничего не меняет для следующих запросов.\n\nВыходные данные:\nДля каждого запроса — код: 200, 204, 302, 401, 403 или 404. Успешное удаление на странице даёт 302, через API — 204. Гость на страницах edit и delete — 302, в API при PATCH и DELETE — 401.",
    "lang": "python",
    "starter": "",
    "solution": "author, state = input().split()\nfor _ in range(int(input())):\n    user, kind, command = input().split()\n    visible = state == \"pub\" or user == author\n    reading = command in (\"view\", \"GET\")\n    if not reading and user == \"-\":\n        code = 302 if kind == \"page\" else 401\n    elif not visible:\n        code = 404\n    elif reading:\n        code = 200\n    elif user != author:\n        code = 404 if kind == \"page\" else 403\n    elif command in (\"edit\", \"PATCH\"):\n        code = 200\n    else:\n        code = 302 if kind == \"page\" else 204\n    print(code)",
    "method": "Порядок проверок повторяет порядок в самом фреймворке: сначала вход, затем поиск объекта среди видимых, затем право на объект. Чужой опубликованный пост даёт на странице 404 (его нет среди своих), а в API 403: его видно, но менять нельзя.",
    "tests": [
     {
      "input": "vera pub\n6\n- page view\n- page edit\n- api PATCH\noleg page edit\noleg api DELETE\nvera api DELETE",
      "expected": "200\n302\n401\n404\n403\n204"
     },
     {
      "input": "vera draft\n5\n- page view\noleg api GET\noleg api PATCH\nvera page view\nvera page delete",
      "expected": "404\n404\n404\n200\n302"
     },
     {
      "input": "ira pub\n4\nira page edit\nira api PATCH\n- api GET\n- page delete",
      "expected": "200\n200\n200\n302"
     }
    ]
   },
   {
    "q": "Напишите сериализатор постов для отдельного адреса «короткий список».\n\nЧто нужно написать:\nКласс PostShortSerializer на основе serializers.ModelSerializer для модели Post. Поля: id, title, author и excerpt. Поле author — имя пользователя, только для чтения. Поле excerpt — вычисляемое (SerializerMethodField): первые 100 знаков текста поста body.",
    "lang": "text",
    "starter": "from rest_framework import serializers\nfrom .models import Post",
    "solution": "from rest_framework import serializers\nfrom .models import Post\n\n\nclass PostShortSerializer(serializers.ModelSerializer):\n    author = serializers.CharField(source=\"author.username\", read_only=True)\n    excerpt = serializers.SerializerMethodField()\n\n    class Meta:\n        model = Post\n        fields = [\"id\", \"title\", \"author\", \"excerpt\"]\n\n    def get_excerpt(self, post):\n        return post.body[:100]",
    "method": "Метод для поля excerpt называется get_excerpt — по имени поля. Автора отдаём именем и только на чтение, чтобы его нельзя было подменить. Набор записей для такого сериализатора должен вызвать select_related(\"author\"), иначе появится N+1.",
    "tests": [
     {
      "check": "has(/author\\s*=\\s*serializers\\.(CharField|ReadOnlyField|SlugRelatedField|StringRelatedField)\\((?=[^\\n]*(source\\s*=\\s*[\"']author\\.username[\"']|slug_field\\s*=\\s*[\"']username[\"']|\\)))/) && (has(/author\\s*=[^\\n]*read_only\\s*=\\s*True/) || has(/author\\s*=\\s*serializers\\.(ReadOnlyField\\(\\s*source\\s*=\\s*[\"']author\\.username|StringRelatedField)/))",
      "label": "Автор — имя только для чтения"
     },
     {
      "check": "has(/excerpt\\s*=\\s*serializers\\.SerializerMethodField\\(/) && has(/def\\s+get_excerpt\\s*\\(\\s*self\\s*,\\s*(\\w+)[^)]*\\)[^:]*:[\\s\\S]*\\breturn\\s+\\1\\.body\\[\\s*0?\\s*:\\s*100\\s*\\]/)",
      "label": "Поле excerpt считает первые 100 знаков"
     },
     {
      "check": "has(/model\\s*=\\s*Post\\b/) && has(/fields\\s*=\\s*[\\[(](?=[^\\])]*[\"']id[\"'])(?=[^\\])]*[\"']title[\"'])(?=[^\\])]*[\"']author[\"'])(?=[^\\])]*[\"']excerpt[\"'])/)",
      "label": "В Meta указаны модель и четыре поля"
     }
    ]
   },
   {
    "q": "Проверьте данные нового поста, как это делает сериализатор. Поле title: обязательно, строка, после удаления пробелов по краям длина от 3 до 100. Поле body: обязательно, непустая строка. Поле tags: необязательно, список известных меток.\n\nВходные данные:\nВ первой строке — известные метки через пробел. Во второй — тело запроса: объект JSON одной строкой (разобрать его можно всегда).\n\nВыходные данные:\nЕсли есть ошибки — первая строка «400», затем ошибки в порядке title, body, tags: «поле: текст». Тексты: «обязательное поле» (ключа нет), «нужна строка», «пустое значение», «короче 3», «длиннее 100», «нужен список», «нет метки X» (первая неизвестная). Если всё верно — «201» и JSON с ключами title, body, tags (метки без повторов в порядке появления, по умолчанию пустой список); лишние ключи отбрасываются. Поле body тоже очищается от пробелов по краям.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nknown = input().split()\ndata = json.loads(input())\nerrors = {}\nclean = {}\n\n\ndef check_text(field):\n    if field not in data:\n        return \"обязательное поле\"\n    value = data[field]\n    if not isinstance(value, str):\n        return \"нужна строка\"\n    clean[field] = value.strip()\n    if not clean[field]:\n        return \"пустое значение\"\n    if field == \"title\" and len(clean[field]) < 3:\n        return \"короче 3\"\n    if field == \"title\" and len(clean[field]) > 100:\n        return \"длиннее 100\"\n    return \"\"\n\n\ndef check_tags():\n    tags = data.get(\"tags\", [])\n    if not isinstance(tags, list):\n        return \"нужен список\"\n    for tag in tags:\n        if tag not in known:\n            return f\"нет метки {tag}\"\n    clean[\"tags\"] = list(dict.fromkeys(tags))\n    return \"\"\n\n\nfor field, error in ((\"title\", check_text(\"title\")), (\"body\", check_text(\"body\")), (\"tags\", check_tags())):\n    if error:\n        errors[field] = error\nif errors:\n    print(400)\n    for field, error in errors.items():\n        print(f\"{field}: {error}\")\nelse:\n    print(201)\n    print(json.dumps(clean, ensure_ascii=False))",
    "method": "Собираем все ошибки сразу, чтобы клиент исправил их за один раз. В ответ идут только известные поля: если бы мы сохранили присланный словарь целиком, клиент мог бы подставить author или published. Такая защита в DRF получается сама — из списка fields.",
    "tests": [
     {
      "input": "python sql\n{\"title\": \"  Списки \", \"body\": \"Текст\", \"tags\": [\"sql\", \"python\", \"sql\"], \"author\": \"admin\"}",
      "expected": "201\n{\"title\": \"Списки\", \"body\": \"Текст\", \"tags\": [\"sql\", \"python\"]}"
     },
     {
      "input": "python\n{\"title\": \"Ой\", \"tags\": [\"python\", \"java\"]}",
      "expected": "400\ntitle: короче 3\nbody: обязательное поле\ntags: нет метки java"
     },
     {
      "input": "python\n{\"title\": 5, \"body\": \"   \", \"tags\": \"python\"}",
      "expected": "400\ntitle: нужна строка\nbody: пустое значение\ntags: нужен список"
     }
    ]
   },
   {
    "q": "Напишите тест на самое важное правило блога: чужой черновик не виден ни на странице, ни в API, ни в списке.\n\nЧто нужно написать:\nКласс DraftTests на основе APITestCase с одним тестом test_stranger_cannot_see_draft. Черновик уже создан как self.draft (заголовок «Тайна»), посторонний — self.stranger. В тесте войдите через force_login, затем проверьте: страница self.draft.get_absolute_url() даёт 404; адрес API reverse(\"post-detail\", args=[self.draft.pk]) даёт 404; на странице reverse(\"blog:post_list\") нет текста «Тайна».",
    "lang": "text",
    "starter": "class DraftTests(APITestCase):\n    @classmethod\n    def setUpTestData(cls):\n        User = get_user_model()\n        cls.stranger = User.objects.create_user(\"oleg\")\n        author = User.objects.create_user(\"vera\")\n        cls.draft = Post.objects.create(title=\"Тайна\", body=\"...\", author=author)",
    "solution": "class DraftTests(APITestCase):\n    @classmethod\n    def setUpTestData(cls):\n        User = get_user_model()\n        cls.stranger = User.objects.create_user(\"oleg\")\n        author = User.objects.create_user(\"vera\")\n        cls.draft = Post.objects.create(title=\"Тайна\", body=\"...\", author=author)\n\n    def test_stranger_cannot_see_draft(self):\n        self.client.force_login(self.stranger)\n        page = self.client.get(self.draft.get_absolute_url())\n        api = self.client.get(reverse(\"post-detail\", args=[self.draft.pk]))\n        self.assertEqual(page.status_code, 404)\n        self.assertEqual(api.status_code, 404)\n        self.assertNotContains(self.client.get(reverse(\"blog:post_list\")), \"Тайна\")",
    "method": "Список легко забыть: страница поста закрыта, а заголовок черновика виден в ленте. Проверяем именно вошедшего постороннего — для гостя правила часто работают, а для «просто другого пользователя» ломаются чаще всего.",
    "tests": [
     {
      "check": "has(/def\\s+test_stranger_cannot_see_draft\\s*\\(\\s*self\\s*\\)[\\s\\S]*self\\.client\\.force_login\\(\\s*self\\.stranger\\s*\\)/)",
      "label": "Посторонний вошёл на сайт"
     },
     {
      "check": "has(/self\\.draft\\.get_absolute_url\\(\\s*\\)/) && has(/reverse\\(\\s*[\"']post-detail[\"']\\s*,\\s*(args\\s*=\\s*[\\[(]\\s*self\\.draft\\.(pk|id)\\s*,?\\s*[\\])]|kwargs\\s*=\\s*\\{\\s*[\"']pk[\"']\\s*:\\s*self\\.draft\\.(pk|id)\\s*\\})\\s*\\)/) && (lines.filter(l => /assertEqual\\(.*status_code.*404|assertEqual\\(.*404.*status_code/.test(l)).length >= 2 || (has(/for\\s+\\w+\\s+in\\b/) && has(/assertEqual\\([^\\n]*(status_code[^\\n]*404|404[^\\n]*status_code)/)) || has(/assertEqual\\([^\\n]*status_code[^\\n]*status_code[^\\n]*404\\s*,\\s*404/))",
      "label": "Страница и API отвечают 404"
     },
     {
      "check": "has(/reverse\\(\\s*[\"']blog:post_list[\"']\\s*\\)/) && has(/assertNotContains\\([\\s\\S]*?[\"']Тайна[\"']/)",
      "label": "В списке черновика нет"
     }
    ]
   },
   {
    "q": "Соберите мини-API блога целиком. Посты хранятся в памяти, номера идут с 1 и не используются повторно. Правила те же: черновик видит только автор, менять и удалять может только автор, гость только читает.\n\nВходные данные:\nВ первой строке — целое число запросов n (от 1 до 50). В каждой из следующих n строк — посетитель (имя или «-»), метод, путь и, для POST и PATCH, тело JSON (остаток строки). Пути: «/posts/» для GET и POST, «/posts/номер/» для GET, PATCH и DELETE. Тело — объект с полями title (строка) и published (логическое), для POST title есть всегда, published по умолчанию false. Поле author в теле надо пропускать.\n\nВыходные данные:\nДля каждого запроса — строка «код» и, если есть что показать, через пробел JSON. Список: 200 и массив номеров видимых постов по убыванию. Пост: 200 (GET, PATCH) или 201 (POST) и объект с ключами id, title, author, published. Удаление: «204». Ошибки без тела: 401 — гость меняет данные, 404 — пост не найден или не виден, 403 — пост чужой, 405 — метод не подходит к пути. Сначала проверяется метод (405), затем вход (401).",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nposts = {}\nlast_id = 0\nALLOWED = {\"list\": (\"GET\", \"POST\"), \"item\": (\"GET\", \"PATCH\", \"DELETE\")}\n\n\ndef handle(user, method, path, body):\n    global last_id\n    number = path.removeprefix(\"/posts/\").strip(\"/\")\n    if method not in ALLOWED[\"item\" if number else \"list\"]:\n        return 405, None\n    if method != \"GET\" and user == \"-\":\n        return 401, None\n    visible = {i: p for i, p in posts.items() if p[\"published\"] or p[\"author\"] == user}\n    if not number:\n        if method == \"GET\":\n            return 200, sorted(visible, reverse=True)\n        last_id += 1\n        posts[last_id] = {\"id\": last_id, \"title\": body[\"title\"], \"author\": user,\n                          \"published\": body.get(\"published\", False)}\n        return 201, posts[last_id]\n    post = visible.get(int(number))\n    if post is None:\n        return 404, None\n    if method == \"GET\":\n        return 200, post\n    if post[\"author\"] != user:\n        return 403, None\n    if method == \"DELETE\":\n        del posts[post[\"id\"]]\n        return 204, None\n    for field in (\"title\", \"published\"):\n        if field in body:\n            post[field] = body[field]\n    return 200, post\n\n\nfor _ in range(int(input())):\n    user, method, path, *rest = input().split(\" \", 3)\n    code, answer = handle(user, method, path, json.loads(rest[0]) if rest else {})\n    print(code if answer is None else f\"{code} {json.dumps(answer, ensure_ascii=False)}\")",
    "method": "Функция возвращает код и данные, а печать — в одном месте: так её легко проверить тестом. Поиск идёт только среди видимых постов, поэтому чужой черновик даёт 404 сам собой. Поля для изменения перечислены явно, и author подменить нельзя. Счётчик номеров хранится отдельно: после удаления номер не должен достаться другому посту.",
    "tests": [
     {
      "input": "7\nvera POST /posts/ {\"title\": \"Списки\", \"author\": \"admin\"}\noleg GET /posts/1/\nvera PATCH /posts/1/ {\"published\": true}\noleg GET /posts/\noleg PATCH /posts/1/ {\"title\": \"Взлом\"}\n- DELETE /posts/1/\nvera DELETE /posts/1/",
      "expected": "201 {\"id\": 1, \"title\": \"Списки\", \"author\": \"vera\", \"published\": false}\n404\n200 {\"id\": 1, \"title\": \"Списки\", \"author\": \"vera\", \"published\": true}\n200 [1]\n403\n401\n204"
     },
     {
      "input": "5\n- PATCH /posts/ {\"title\": \"x\"}\n- POST /posts/ {\"title\": \"x\"}\n- GET /posts/\n- POST /posts/1/ {\"title\": \"x\"}\n- GET /posts/1/",
      "expected": "405\n401\n200 []\n405\n404"
     },
     {
      "input": "6\na POST /posts/ {\"title\": \"один\", \"published\": true}\nb POST /posts/ {\"title\": \"два\"}\na DELETE /posts/1/\na POST /posts/ {\"title\": \"три\"}\na GET /posts/\nb GET /posts/2/",
      "expected": "201 {\"id\": 1, \"title\": \"один\", \"author\": \"a\", \"published\": true}\n201 {\"id\": 2, \"title\": \"два\", \"author\": \"b\", \"published\": false}\n204\n201 {\"id\": 3, \"title\": \"три\", \"author\": \"a\", \"published\": false}\n200 [3]\n200 {\"id\": 2, \"title\": \"два\", \"author\": \"b\", \"published\": false}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему правило видимости написано в `PostQuerySet.visible_to`, а не в каждом представлении?",
    "o": [
     "Так запросы к базе выполняются быстрее",
     "Иначе Django не создаст миграцию",
     "Его нельзя забыть в одном из мест",
     "Шаблоны умеют вызывать только менеджеры"
    ],
    "a": 2,
    "e": "Страницы и API используют одно правило, и меняется оно тоже в одном месте."
   },
   {
    "q": "Посторонний открывает чужой черновик. Почему ответ 404, а не 403?",
    "o": [
     "Так он не узнает, что черновик существует",
     "Код 403 предназначен только для API",
     "Django не умеет отвечать 403 из `DetailView`",
     "Черновик ещё не сохранён в базе"
    ],
    "a": 0,
    "e": "Ответ 403 подтвердил бы, что пост с таким номером есть."
   },
   {
    "q": "Что будет, если добавить `author` в поля формы создания поста?",
    "o": [
     "Форма перестанет проходить проверку",
     "Посетитель сможет написать от чужого имени",
     "Автором всегда станет администратор",
     "Поле автоматически станет скрытым"
    ],
    "a": 1,
    "e": "Владельца ставит сервер в form_valid или perform_create."
   },
   {
    "q": "Зачем в сортировке `[\"-created_at\", \"-id\"]` второе поле?",
    "o": [
     "Чтобы база не использовала индекс по дате",
     "Чтобы старые посты показывались первыми",
     "Чтобы порядок был однозначным",
     "Чтобы можно было искать посты по номеру"
    ],
    "a": 2,
    "e": "Иначе пост может попасть на две страницы сразу или не попасть ни на одну."
   },
   {
    "q": "Зачем действию `comments` в API дали свои `permission_classes`?",
    "o": [
     "Чтобы комментарии могли читать только вошедшие",
     "Чтобы отключить аутентификацию по токену",
     "Чтобы комментировать мог не только автор",
     "Чтобы ускорить загрузку списка комментариев"
    ],
    "a": 2,
    "e": "Общее право IsAuthorOrReadOnly не пустило бы чужой POST к объекту."
   },
   {
    "q": "Когда нужно создать свою модель `User`?",
    "o": [
     "Когда понадобится первое новое поле",
     "После настройки админ-панели",
     "До первой команды `migrate`",
     "Перед переносом на сервер"
    ],
    "a": 2,
    "e": "Поменять модель в проекте с готовыми таблицами очень трудно."
   },
   {
    "q": "Тест проверяет, что список делает ровно 3 запроса. Какую ошибку он поймает?",
    "o": [
     "Открытый чужой черновик в ленте",
     "Забытый `prefetch_related` для меток",
     "Неверный порядок постов на странице",
     "Отсутствие индекса по дате"
    ],
    "a": 1,
    "e": "Без предзагрузки для каждого поста появится свой запрос за метками."
   },
   {
    "q": "Кнопка «Удалить» скрыта в шаблоне от чужих. Достаточно ли этого?",
    "o": [
     "Да, адрес без кнопки узнать нельзя",
     "Нет, проверять владельца должен сервер",
     "Да, если включён CSRF-токен",
     "Нет, кнопку нужно скрыть ещё и стилями"
    ],
    "a": 1,
    "e": "Адрес легко набрать вручную. Поэтому get_queryset отдаёт только свои посты."
   },
   {
    "q": "Почему в `setUp` тестов вызывается `cache.clear()`?",
    "o": [
     "Иначе база не отменит изменения теста",
     "Кеш занимает место в тестовой базе",
     "Без этого `force_login` не работает",
     "Счётчики ограничения входа хранятся в кеше"
    ],
    "a": 3,
    "e": "Кеш между тестами не очищается, и вход мог бы получить 429."
   },
   {
    "q": "Что делать первым, добавляя в проект новую возможность?",
    "o": [
     "Написать код и сразу обновить сервер",
     "Сформулировать проверяемое требование",
     "Придумать оформление страницы",
     "Подобрать готовую библиотеку"
    ],
    "a": 1,
    "e": "Понятное требование сразу подсказывает и тест, и границы работы."
   }
  ]
 }
]);
