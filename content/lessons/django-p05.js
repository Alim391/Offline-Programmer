addLessons("django", [
 {
  "id": "dj-4-3",
  "body": "## Три вопроса перед каждым запросом\nПрежде чем выполнить ваш метод, DRF задаёт три вопроса, строго по порядку:\n- **кто это?** — аутентификация (authentication);\n- **можно ли ему это?** — права (permissions);\n- **не слишком ли часто?** — ограничение запросов (throttling).\n\nЕсли на каком-то шаге ответ «нет», метод не вызывается совсем, а клиент получает `401`, `403` или `429`. Ещё одна проверка, **права на объект**, происходит позже, когда объект уже найден.\n\nНастройки по умолчанию лежат в словаре `REST_FRAMEWORK`. Их можно поменять для отдельного класса атрибутами `authentication_classes`, `permission_classes`, `throttle_classes`.\n\nСамая важная настройка — закрыть всё сразу. Изначально в DRF стоит `AllowAny`, то есть «можно всем»:\n```python\n# config/settings.py\nINSTALLED_APPS += [\"rest_framework\", \"rest_framework.authtoken\"]\n\nREST_FRAMEWORK = {\n    \"DEFAULT_AUTHENTICATION_CLASSES\": [\n        \"rest_framework.authentication.TokenAuthentication\",\n        \"rest_framework.authentication.SessionAuthentication\",\n    ],\n    \"DEFAULT_PERMISSION_CLASSES\": [\"rest_framework.permissions.IsAuthenticated\"],\n    \"DEFAULT_THROTTLE_CLASSES\": [\"rest_framework.throttling.ScopedRateThrottle\"],\n    \"DEFAULT_THROTTLE_RATES\": {\"login\": \"3/min\"},\n}\n```\nТеперь новый адрес закрыт, даже если о правах забыли. Открывают адреса по одному и осознанно.\n\n## Аутентификация: кто пришёл\nКаждый класс из списка смотрит на запрос и говорит одно из трёх: «узнал» — возвращает пользователя; «это не мой способ» — возвращает `None`, и очередь переходит к следующему классу; «данные неверные» — сразу ошибка. Если не узнал никто, `request.user` — это `AnonymousUser`.\n\nГотовые способы:\n- `SessionAuthentication` — обычный вход Django через cookie `sessionid`. Подходит, когда страницы и API живут на одном сайте. Требует CSRF-токен на изменяющие запросы;\n- `TokenAuthentication` — строка-ключ в заголовке. Подходит мобильным приложениям и программам;\n- `BasicAuthentication` — логин и пароль в каждом запросе. Только для опытов, и только через HTTPS.\n\n### 401 и 403\n- **401 Unauthorized** — «не знаю, кто вы»: ключа нет или он неверный. В ответе обязан быть заголовок `WWW-Authenticate` с названием способа входа;\n- **403 Forbidden** — «знаю, кто вы, но вам нельзя».\n\nЕсть хитрость: код для неузнанного клиента решает **первый** класс в списке. `SessionAuthentication` не умеет сообщать заголовок `WWW-Authenticate`, и если он первый, вместо `401` придёт `403`. Поэтому выше первым стоит `TokenAuthentication`.\n\n## Токены DRF\nПриложение `rest_framework.authtoken` добавляет таблицу токенов: после подключения выполните `python manage.py migrate`. У каждого пользователя один ключ из 40 символов. Готовое представление выдаёт его в обмен на логин и пароль:\n```python\n# blog/api.py\nfrom rest_framework import permissions, serializers, status, viewsets\nfrom rest_framework.authtoken.models import Token\nfrom rest_framework.authtoken.views import ObtainAuthToken\nfrom rest_framework.response import Response\nfrom rest_framework.views import APIView\n\nfrom .models import Post\n\n\nclass LoginView(ObtainAuthToken):\n    throttle_classes = ObtainAuthToken.throttle_classes\n\n\nclass LogoutView(APIView):\n    def post(self, request):\n        Token.objects.filter(user=request.user).delete()\n        return Response(status=status.HTTP_204_NO_CONTENT)\n\n\nclass MeView(APIView):\n    def get(self, request):\n        return Response({\"id\": request.user.pk, \"username\": request.user.username})\n```\n```python\n# config/urls.py\nfrom django.urls import path\nfrom blog import api\n\nurlpatterns += [\n    path(\"api/login/\", api.LoginView.as_view()),\n    path(\"api/logout/\", api.LogoutView.as_view()),\n    path(\"api/me/\", api.MeView.as_view()),\n]\n```\n```python\n# python manage.py shell\nfrom rest_framework.test import APIClient\n\nclient = APIClient(SERVER_NAME=\"localhost\")\nr = client.get(\"/api/me/\")\nprint(r.status_code, r.headers[\"WWW-Authenticate\"], r.json())\n# 401 Token {'detail': 'Учетные данные не были предоставлены.'}\n\nr = client.post(\"/api/login/\", {\"username\": \"vera\", \"password\": \"Parol-12345\"})\ntoken = r.json()[\"token\"]\nprint(r.status_code, len(token))                       # 200 40\n\nauth = {\"authorization\": f\"Token {token}\"}\nprint(client.get(\"/api/me/\", headers=auth).json())     # {'id': 1, 'username': 'vera'}\nprint(client.post(\"/api/logout/\", headers=auth).status_code)     # 204\nprint(client.get(\"/api/me/\", headers=auth).json())     # {'detail': 'Недействительный токен.'}\n```\nФормат заголовка: слово `Token`, пробел, ключ. Частая ошибка — прислать один ключ без слова.\n\nТокен равен паролю: кто его получил, тот и вошёл. У встроенных токенов есть слабые места: они **не истекают** сами и лежат в базе открытым текстом. Для серьёзного проекта берут готовый пакет с хешированными и истекающими токенами (например, `django-rest-knox`) или JWT.\n\n## JWT\nС JWT вы знакомы по FastAPI. Напомним: это строка из трёх частей `заголовок.данные.подпись`. Сервер не ищет её в базе, а проверяет подпись. Данные внутри **не зашифрованы**, прочитать их может каждый, поэтому секретов там быть не должно.\n\nДля DRF есть пакет `djangorestframework-simplejwt`:\n```bash\npython -m pip install djangorestframework-simplejwt\n```\n```python\n# config/settings.py\nfrom datetime import timedelta\n\nREST_FRAMEWORK[\"DEFAULT_AUTHENTICATION_CLASSES\"].append(\n    \"rest_framework_simplejwt.authentication.JWTAuthentication\"\n)\nSIMPLE_JWT = {\n    \"ACCESS_TOKEN_LIFETIME\": timedelta(minutes=10),\n    \"REFRESH_TOKEN_LIFETIME\": timedelta(days=7),\n}\n```\n```python\n# config/urls.py\nfrom rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView\n\nurlpatterns += [\n    path(\"api/token/\", TokenObtainPairView.as_view()),\n    path(\"api/token/refresh/\", TokenRefreshView.as_view()),\n]\n```\n```python\n# python manage.py shell\nimport base64, json\nfrom rest_framework.test import APIClient\n\nclient = APIClient(SERVER_NAME=\"localhost\")\npair = client.post(\"/api/token/\", {\"username\": \"vera\", \"password\": \"Parol-12345\"}).json()\nprint(sorted(pair))                                    # ['access', 'refresh']\n\nauth = {\"authorization\": \"Bearer \" + pair[\"access\"]}\nprint(client.get(\"/api/me/\", headers=auth).json())     # {'id': 1, 'username': 'vera'}\n\npart = pair[\"access\"].split(\".\")[1]\ndata = json.loads(base64.urlsafe_b64decode(part + \"=\" * (-len(part) % 4)))\nprint(data[\"token_type\"], data[\"exp\"] - data[\"iat\"])   # access 600\nnew = client.post(\"/api/token/refresh/\", {\"refresh\": pair[\"refresh\"]}).json()\nprint(list(new))                                       # ['access']\n```\n- **access** живёт минуты, его прикладывают к каждому запросу: `Authorization: Bearer ...`;\n- **refresh** живёт дни и нужен только для получения нового access.\n\nПлюс JWT — проверка подписи без таблицы токенов. Минус — выданный access нельзя отозвать до конца срока. Поэтому срок короткий, а refresh при выходе заносят в чёрный список (у пакета есть приложение `token_blacklist`).\n\nЧто выбрать? Свой сайт и API на одном домене — сессии. Мобильное приложение или чужие программы — токены. JWT полезен, когда один вход принимают несколько сервисов. «Потому что модно» — не причина.\n\n> В браузере не храните токены в `localStorage`: при XSS их украдёт любой скрипт. Cookie с `HttpOnly` и `Secure` надёжнее.\n\n## Права: что можно\nГотовые классы:\n- `AllowAny` — всем, `IsAuthenticated` — вошедшим, `IsAdminUser` — тем, у кого `is_staff=True`;\n- `IsAuthenticatedOrReadOnly` — читать всем, менять вошедшим;\n- `DjangoModelPermissions` — по обычным правам Django: для `POST` нужно `blog.add_post`, для `PUT` и `PATCH` — `blog.change_post`, для `DELETE` — `blog.delete_post`. Здесь работают знакомые вам группы.\n\nКлассы можно соединять знаками `|` (или), `&` (и), `~` (не). Если в списке несколько классов, должны согласиться **все**.\n\nСвой класс — это метод `has_permission(self, request, view)`, который возвращает `True` или `False`. Безопасные методы `GET`, `HEAD`, `OPTIONS` собраны в `permissions.SAFE_METHODS`.\n\n## Права на объект\n`has_permission` не знает, о каком посте речь. Правило «менять может только автор» пишут в `has_object_permission`:\n```python\n# blog/permissions.py\nfrom rest_framework import permissions\n\n\nclass IsAuthorOrReadOnly(permissions.BasePermission):\n    message = \"Менять пост может только автор.\"\n\n    def has_object_permission(self, request, view, obj):\n        if request.method in permissions.SAFE_METHODS:\n            return True\n        return obj.author_id == request.user.pk\n```\n```python\n# blog/api.py\nfrom .permissions import IsAuthorOrReadOnly\n\n\nclass PostSerializer(serializers.ModelSerializer):\n    class Meta:\n        model = Post\n        fields = [\"id\", \"title\", \"body\"]\n\n\nclass PostViewSet(viewsets.ModelViewSet):\n    serializer_class = PostSerializer\n    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsAuthorOrReadOnly]\n\n    def get_queryset(self):\n        posts = Post.objects.order_by(\"id\")\n        if self.request.user.is_authenticated:\n            return posts.filter(published=True) | posts.filter(author=self.request.user)\n        return posts.filter(published=True)\n\n    def perform_create(self, serializer):\n        serializer.save(author=self.request.user)\n```\n```python\n# config/urls.py\nfrom django.urls import include, path\nfrom rest_framework.routers import DefaultRouter\n\nrouter = DefaultRouter()\nrouter.register(\"posts\", api.PostViewSet, basename=\"post\")\nurlpatterns += [path(\"api/\", include(router.urls))]\n```\n```python\n# python manage.py shell\nfrom rest_framework.test import APIClient\n\nclient = APIClient(SERVER_NAME=\"localhost\")\nnew = {\"title\": \"Новый заголовок\"}\nprint(client.patch(\"/api/posts/1/\", new).status_code)      # 401\n\nclient.force_authenticate(User.objects.get(username=\"oleg\"))\nr = client.patch(\"/api/posts/1/\", new)\nprint(r.status_code, r.json())     # 403 {'detail': 'Менять пост может только автор.'}\nprint(client.patch(\"/api/posts/2/\", new).status_code)      # 200\nprint(client.get(\"/api/posts/3/\").status_code)             # 404\n```\nПост 1 принадлежит vera, поэтому oleg получил `403`. Пост 3 — чужой черновик: `get_queryset` его не показывает, и ответ `404` не выдаёт, что такой пост вообще есть.\n\n### Где права на объект НЕ сработают\n- **В списке.** DRF не проверяет каждый объект, это было бы медленно. Ограничивайте список в `get_queryset`.\n- **При создании.** Объекта ещё нет, проверить можно только `has_permission` и данные в сериализаторе.\n- **Если достали объект сами.** Проверку запускает `self.get_object()`. После `Post.objects.get(...)` вызовите `self.check_object_permissions(request, post)`.\n\nУязвимость, когда чужой объект открывается простой заменой номера в адресе, называется **IDOR**. Это одна из самых частых дыр в API. Надёжная защита — `get_queryset`, который возвращает только доступные объекты, и тест «чужой пользователь получает 404 или 403».\n\nДля разных действий права можно менять методом `get_permissions`:\n```python\n# blog/api.py\nclass StaffDeleteViewSet(PostViewSet):\n    def get_permissions(self):\n        if self.action == \"destroy\":\n            return [permissions.IsAdminUser()]\n        return super().get_permissions()\n```\nОбратите внимание на скобки: метод возвращает **объекты**, а атрибут `permission_classes` — классы.\n\n## Throttling: не слишком ли часто\nОграничение запросов спасает от перебора паролей, случайных бесконечных циклов и дорогих операций. Скорость записывают строкой `число/период`, период — `s`, `m`, `h` или `d` (можно целиком: `100/hour`).\n\n- `AnonRateThrottle` считает запросы анонимов по IP, скорость под ключом `anon`;\n- `UserRateThrottle` считает вошедших по номеру пользователя, а анонимов по IP, ключ `user`;\n- `ScopedRateThrottle` действует только там, где в классе указан `throttle_scope`. Удобен для входа, писем, поиска.\n\nВ `ObtainAuthToken` ограничение отключено: там пустой `throttle_classes`. Нашему классу входа, который просто повторил эту настройку, его нужно вернуть. Исправляем:\n```python\n# blog/api.py\nfrom rest_framework.throttling import ScopedRateThrottle\n\n\nclass LoginView(ObtainAuthToken):\n    throttle_classes = [ScopedRateThrottle]\n    throttle_scope = \"login\"\n```\n```python\n# python manage.py shell\nfrom rest_framework.test import APIClient\n\nclient = APIClient(SERVER_NAME=\"localhost\")\nfor attempt in range(4):\n    r = client.post(\"/api/login/\", {\"username\": \"vera\", \"password\": \"guess\"})\n    print(r.status_code, end=\" \")\n# 400 400 400 429\nprint(r.headers[\"Retry-After\"])                            # 60\n```\nПревысили — получили `429 Too Many Requests` и заголовок `Retry-After`: через сколько секунд приходить.\n\n### Как это устроено\nDRF хранит в кеше время последних запросов клиента и выбрасывает те, что старше периода. Осталось меньше нормы — пропускает. Отсюда практические выводы:\n- кеш по умолчанию у каждого процесса свой. При четырёх процессах норма вырастет в четыре раза. Нужен общий кеш — Redis;\n- считается это не мгновенно, и при одновременных запросах пара лишних проскочит. Для точного учёта денег или квот это не годится;\n- за обратным прокси все клиенты приходят с одного адреса, а настоящий стоит в `X-Forwarded-For`. Этот заголовок может подделать кто угодно, поэтому укажите `NUM_PROXIES` — число своих прокси. Тогда DRF возьмёт адрес, который записал именно ваш прокси.\n\nОграничение в приложении не защищает от настоящей атаки большим потоком: запрос уже дошёл до Python. Первый рубеж — Nginx или сеть доставки.\n\n## Типичные ошибки\n- Оставили `AllowAny` по умолчанию и забыли закрыть один адрес.\n- Проверили права на объект, но отдали в списке всё подряд.\n- Положили в JWT пароль или личные данные.\n- Вернули в `get_permissions` классы без скобок.\n- Не ограничили адрес входа и восстановления пароля.\n- Ответили разными текстами на «нет такого логина» и «неверный пароль»: так перебирают пользователей.\n\n## Итоги\n- Порядок: кто → можно ли → не часто ли → метод → права на объект.\n- `401` — не узнали, `403` — нельзя, `429` — слишком часто, `404` — чужое, о котором не говорим.\n- По умолчанию ставьте `IsAuthenticated` и открывайте адреса осознанно.\n- Сессии — для своего сайта, токены — для программ, JWT — короткий access плюс refresh.\n- Чужое прячет `get_queryset`, изменение запрещает `has_object_permission`.\n- Вход ограничивайте `ScopedRateThrottle`, кеш берите общий.",
  "tasks": [
   {
    "q": "Разберите заголовок «Authorization» так, как это делает TokenAuthentication. Ключевое слово Token сравнивают без учёта регистра.\n\nВходные данные:\nОдна строка — значение заголовка. Она может быть пустой. Части разделены одним или несколькими пробелами.\n\nВыходные данные:\nОдна строка: «skip», если заголовок пустой или первое слово — не Token; «error: no credentials», если после слова Token ничего нет; «error: spaces», если частей больше двух; иначе «key: » и ключ.",
    "lang": "python",
    "starter": "header = input()",
    "solution": "header = input()\nparts = header.split()\n\nif not parts or parts[0].lower() != \"token\":\n    print(\"skip\")\nelif len(parts) == 1:\n    print(\"error: no credentials\")\nelif len(parts) > 2:\n    print(\"error: spaces\")\nelse:\n    print(\"key: \" + parts[1])",
    "method": "Важно различать «это не мой способ» и «способ мой, но данные испорчены». В первом случае возвращают None, и заголовок Bearer достанется следующему классу. Во втором сразу ошибка 401. split() без аргументов сам справляется с лишними пробелами и пустой строкой.",
    "tests": [
     {
      "input": "Token 9944b0",
      "expected": "key: 9944b0"
     },
     {
      "input": "Bearer abc.def.ghi",
      "expected": "skip"
     },
     {
      "input": "token ab cd",
      "expected": "error: spaces"
     }
    ]
   },
   {
    "q": "Определите ответ на запрос по классу прав. Первым способом входа стоит TokenAuthentication, поэтому неузнанный клиент получает 401, а узнанный, которому нельзя, — 403. Безопасные методы — GET, HEAD, OPTIONS.\n\nВходные данные:\nВ первой строке — число запросов n (от 1 до 50). Далее n строк «кто метод класс». Кто — anon, user или staff. Класс — AllowAny, IsAuthenticated, IsAdminUser или IsAuthenticatedOrReadOnly.\n\nВыходные данные:\nДля каждого запроса — 200, 401 или 403 на отдельной строке.",
    "lang": "python",
    "starter": "",
    "solution": "SAFE = (\"GET\", \"HEAD\", \"OPTIONS\")\n\nRULES = {\n    \"AllowAny\": lambda who, method: True,\n    \"IsAuthenticated\": lambda who, method: who != \"anon\",\n    \"IsAdminUser\": lambda who, method: who == \"staff\",\n    \"IsAuthenticatedOrReadOnly\": lambda who, method: method in SAFE or who != \"anon\",\n}\n\nfor _ in range(int(input())):\n    who, method, rule = input().split()\n    if RULES[rule](who, method):\n        print(200)\n    else:\n        print(401 if who == \"anon\" else 403)",
    "method": "Права отвечают только «да» или «нет». Код отказа выбирают отдельно: анониму предлагают представиться (401), а известному пользователю представляться заново бесполезно (403). Словарь функций удобнее длинной цепочки if: новый класс прав — одна строка.",
    "tests": [
     {
      "input": "4\nanon GET IsAuthenticatedOrReadOnly\nanon POST IsAuthenticatedOrReadOnly\nuser DELETE IsAuthenticatedOrReadOnly\nuser GET IsAdminUser",
      "expected": "200\n401\n200\n403"
     },
     {
      "input": "3\nanon DELETE AllowAny\nstaff POST IsAdminUser\nanon GET IsAdminUser",
      "expected": "200\n200\n401"
     },
     {
      "input": "2\nuser HEAD IsAuthenticated\nanon OPTIONS IsAuthenticated",
      "expected": "200\n401"
     }
    ]
   },
   {
    "q": "Закройте всё API по умолчанию. В настройках укажите: входят по токену (класс TokenAuthentication), работать могут только вошедшие (класс IsAuthenticated).\n\nЧто нужно написать:\nСловарь REST_FRAMEWORK для settings.py с двумя ключами — для способов входа и для прав. Классы укажите строками с полным путём.",
    "lang": "text",
    "starter": "REST_FRAMEWORK = {\n}",
    "solution": "REST_FRAMEWORK = {\n    \"DEFAULT_AUTHENTICATION_CLASSES\": [\n        \"rest_framework.authentication.TokenAuthentication\",\n    ],\n    \"DEFAULT_PERMISSION_CLASSES\": [\n        \"rest_framework.permissions.IsAuthenticated\",\n    ],\n}",
    "method": "Значения — списки строк, даже если класс один: DRF сам импортирует их при запуске. Путь пишут целиком, с модулем authentication или permissions. Теперь забытый permission_classes означает «закрыто», а не «открыто всем». Для TokenAuthentication ещё нужно приложение rest_framework.authtoken.",
    "tests": [
     {
      "check": "/^\\s*REST_FRAMEWORK\\s*=\\s*(\\{|dict\\()/m.test(code)",
      "label": "Это словарь REST_FRAMEWORK"
     },
     {
      "check": "/DEFAULT_AUTHENTICATION_CLASSES[\"']?\\s*[:=]\\s*[\\[(]\\s*[\"']rest_framework\\.authentication\\.TokenAuthentication[\"']\\s*,?\\s*[\\])]/.test(code)",
      "label": "Вход по токену"
     },
     {
      "check": "/DEFAULT_PERMISSION_CLASSES[\"']?\\s*[:=]\\s*[\\[(]\\s*[\"']rest_framework\\.permissions\\.IsAuthenticated[\"']\\s*,?\\s*[\\])]/.test(code)",
      "label": "Только для вошедших"
     }
    ]
   },
   {
    "q": "Напишите класс прав «IsOwner» для записей личного дневника: работать с записью, даже просто читать её, может только владелец. Владелец хранится в поле owner записи.\n\nЧто нужно написать:\nКласс IsOwner, наследник BasePermission, с проверкой прав на объект. Модуль permissions уже импортирован.",
    "lang": "text",
    "starter": "from rest_framework import permissions",
    "solution": "from rest_framework import permissions\n\n\nclass IsOwner(permissions.BasePermission):\n    def has_object_permission(self, request, view, obj):\n        return obj.owner_id == request.user.pk",
    "method": "Дневник личный, поэтому исключения для безопасных методов здесь нет: SAFE_METHODS пропустил бы чтение чужого. Сравнение owner_id с request.user.pk не делает лишнего запроса за владельцем, хотя obj.owner == request.user тоже верно. Помните, что в списке эта проверка не работает: там нужен get_queryset с фильтром по владельцу.",
    "tests": [
     {
      "check": "/class\\s+IsOwner\\s*\\(\\s*(permissions\\.)?BasePermission\\s*\\)\\s*:/.test(code)",
      "label": "Класс IsOwner наследует BasePermission"
     },
     {
      "check": "/def\\s+has_object_permission\\s*\\(\\s*self\\s*,\\s*request\\s*,\\s*view\\s*,\\s*\\w+\\s*\\)/.test(code)",
      "label": "Метод has_object_permission(self, request, view, obj)"
     },
     {
      "check": "(/\\.owner(_id|\\.(pk|id))?\\s*==\\s*request\\.user(\\.(pk|id))?/.test(code) || /request\\.user(\\.(pk|id))?\\s*==\\s*\\w+\\.owner(_id|\\.(pk|id))?/.test(code)) && !/SAFE_METHODS|[\"']GET[\"']|return\\s+True\\s*$/m.test(code)",
      "label": "Сравнивается владелец и нет поблажки для чтения"
     }
    ]
   },
   {
    "q": "Класс «DjangoModelPermissions» сопоставляет метод HTTP и право Django: POST — add, PUT и PATCH — change, DELETE — delete, для GET, HEAD и OPTIONS особое право не нужно. Полное имя права — «приложение.действие_модель». Проверьте запросы вошедшего пользователя, который состоит в группах.\n\nВходные данные:\nВ первой строке — число групп g (от 1 до 10). Далее g строк: имя группы и её права через пробел (прав может не быть). Затем строка с группами пользователя через пробел (может быть пустой). Затем число запросов q (от 1 до 30) и q строк «метод приложение модель», модель записана маленькими буквами.\n\nВыходные данные:\nДля каждого запроса — «200», если прав хватает, иначе «403 » и имя недостающего права.",
    "lang": "python",
    "starter": "",
    "solution": "ACTIONS = {\"POST\": \"add\", \"PUT\": \"change\", \"PATCH\": \"change\", \"DELETE\": \"delete\"}\n\ngroups = {}\nfor _ in range(int(input())):\n    name, *perms = input().split()\n    groups[name] = set(perms)\n\nhave = set()\nfor name in input().split():\n    have |= groups[name]\n\nfor _ in range(int(input())):\n    method, app, model = input().split()\n    action = ACTIONS.get(method)\n    need = f\"{app}.{action}_{model}\"\n    if action is None or need in have:\n        print(200)\n    else:\n        print(403, need)",
    "method": "Права всех групп складываются в одно множество — так делает и Django. Дальше по методу строим имя права и проверяем, есть ли оно. Чтение здесь разрешено любому вошедшему: право view этот класс не требует, и если чтение тоже нужно ограничить, класс переопределяют.",
    "tests": [
     {
      "input": "2\neditors blog.add_post blog.change_post\nmoders blog.delete_comment\neditors\n3\nGET blog post\nPATCH blog post\nDELETE blog post",
      "expected": "200\n200\n403 blog.delete_post"
     },
     {
      "input": "2\neditors blog.add_post\nmoders blog.delete_comment\neditors moders\n2\nDELETE blog comment\nPUT blog comment",
      "expected": "200\n403 blog.change_comment"
     },
     {
      "input": "1\nempty\n\n1\nPOST shop order",
      "expected": "403 shop.add_order"
     }
    ]
   },
   {
    "q": "Повторите ограничение запросов из DRF. Сервер помнит время принятых запросов клиента. Когда приходит новый, из памяти удаляются те, что сделаны «период» секунд назад или раньше. Если осталось меньше нормы — запрос принят и запоминается, иначе отказ. Отказанные запросы не запоминаются.\n\nВходные данные:\nВ первой строке — скорость вида «число/период», где период — s, m, h, d или полное слово (sec, min, hour, day); значение имеет первая буква. Во второй — число запросов n (от 1 до 100). Далее n строк «секунда клиент»: целое время по неубыванию и имя клиента.\n\nВыходные данные:\nДля каждого запроса — «200», а при отказе «429 » и через сколько секунд освободится место: период минус возраст самого старого запомненного запроса.",
    "lang": "python",
    "starter": "",
    "solution": "SECONDS = {\"s\": 1, \"m\": 60, \"h\": 3600, \"d\": 86400}\n\nnumber, period = input().split(\"/\")\nlimit, duration = int(number), SECONDS[period[0]]\n\nhistory = {}\nfor _ in range(int(input())):\n    second, client = input().split()\n    now = int(second)\n    times = [t for t in history.get(client, []) if t > now - duration]\n    if len(times) < limit:\n        times.append(now)\n        print(200)\n    else:\n        print(429, duration - (now - times[0]))\n    history[client] = times",
    "method": "Это «скользящее окно»: помним не счётчик, а сами моменты запросов. У каждого клиента свой список, ключом в DRF служит номер пользователя или IP. Старые записи отбрасываем при каждом обращении, поэтому память не растёт. Самый старый запрос стоит первым, по нему и считается Retry-After.",
    "tests": [
     {
      "input": "2/min\n4\n0 vera\n10 vera\n30 vera\n60 vera",
      "expected": "200\n200\n429 30\n200"
     },
     {
      "input": "1/s\n3\n5 a\n5 b\n5 a",
      "expected": "200\n200\n429 1"
     },
     {
      "input": "3/hour\n5\n0 x\n100 x\n200 x\n3599 x\n3650 x",
      "expected": "200\n200\n200\n429 1\n200"
     }
    ]
   },
   {
    "q": "Определите адрес клиента за обратными прокси, как это делает DRF с настройкой NUM_PROXIES. Каждый прокси дописывает в конец заголовка X-Forwarded-For адрес того, кто к нему обратился. Если NUM_PROXIES равен 0 или заголовка нет, берут адрес соединения. Иначе из списка адресов берут тот, что стоит на месте NUM_PROXIES с конца; если адресов меньше, берут первый.\n\nВходные данные:\nВ первой строке — число NUM_PROXIES (от 0 до 5). Во второй — адрес соединения. В третьей — значение X-Forwarded-For: адреса через запятую, возможно с пробелами, или «-», если заголовка нет.\n\nВыходные данные:\nОдна строка — адрес, по которому надо считать запросы.",
    "lang": "python",
    "starter": "",
    "solution": "proxies = int(input())\nremote = input().strip()\nforwarded = input().strip()\n\nif proxies == 0 or forwarded == \"-\":\n    print(remote)\nelse:\n    addresses = [part.strip() for part in forwarded.split(\",\")]\n    print(addresses[-min(proxies, len(addresses))])",
    "method": "Доверять можно только тем записям, которые сделали свои прокси, а они всегда в конце. Начало списка присылает сам клиент и может написать там что угодно. Если брать первый адрес, злоумышленник будет менять его в каждом запросе и обойдёт ограничение.",
    "tests": [
     {
      "input": "1\n10.0.0.5\n1.1.1.1, 203.0.113.7",
      "expected": "203.0.113.7"
     },
     {
      "input": "0\n198.51.100.2\n6.6.6.6",
      "expected": "198.51.100.2"
     },
     {
      "input": "3\n10.0.0.5\n203.0.113.9,10.0.0.2",
      "expected": "203.0.113.9"
     }
    ]
   },
   {
    "q": "Проверьте токен JWT с алгоритмом HS256 средствами стандартной библиотеки. Токен — это три части через точку: заголовок, данные и подпись, все в base64url без знаков «=». Подпись — HMAC-SHA256 от строки «заголовок.данные» с секретом. Сначала проверьте подпись, затем срок exp.\n\nВходные данные:\nВ первой строке — секрет. Во второй — текущее время в секундах, целое число. В третьей — токен. В данных всегда есть ключи user_id и exp (целое число).\n\nВыходные данные:\nОдна строка: «malformed», если частей не три; «bad signature», если подпись не сошлась; «expired», если текущее время больше или равно exp; иначе «user » и значение user_id.",
    "lang": "python",
    "starter": "import base64\nimport hashlib\nimport hmac\nimport json\n\n\ndef b64(data):\n    return base64.urlsafe_b64encode(data).rstrip(b\"=\").decode()\n\n\ndef unb64(text):\n    return base64.urlsafe_b64decode(text + \"=\" * (-len(text) % 4))",
    "solution": "import base64\nimport hashlib\nimport hmac\nimport json\n\n\ndef b64(data):\n    return base64.urlsafe_b64encode(data).rstrip(b\"=\").decode()\n\n\ndef unb64(text):\n    return base64.urlsafe_b64decode(text + \"=\" * (-len(text) % 4))\n\n\ndef check(secret, now, token):\n    parts = token.split(\".\")\n    if len(parts) != 3:\n        return \"malformed\"\n    head, payload, signature = parts\n    digest = hmac.new(secret.encode(), f\"{head}.{payload}\".encode(), hashlib.sha256).digest()\n    if not hmac.compare_digest(b64(digest).encode(), signature.encode()):\n        return \"bad signature\"\n    data = json.loads(unb64(payload))\n    if now >= data[\"exp\"]:\n        return \"expired\"\n    return f\"user {data['user_id']}\"\n\n\nsecret = input()\nnow = int(input())\nprint(check(secret, now, input()))",
    "method": "Данные можно читать только после проверки подписи: до этого их мог написать кто угодно. compare_digest сравнивает за одинаковое время, и по скорости ответа нельзя подбирать подпись. Алгоритм мы задаём сами и не берём его из заголовка токена — иначе клиент мог бы прислать «без подписи». В настоящем проекте всё это делает библиотека.",
    "tests": [
     {
      "input": "blog-secret\n1700000000\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjo3LCJleHAiOjE3MDAwMDA2MDB9.TffLn5Pc_75SdZx5ogFiyxuWeQim7hViHLtFF66AJB4",
      "expected": "user 7"
     },
     {
      "input": "blog-secret\n1700000000\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJleHAiOjE3MDAwMDA2MDB9.J7i7PugRVE5j1z_WEsbMSBBMjVCdEqKWssgC1MMSXL8",
      "expected": "bad signature"
     },
     {
      "input": "key2\n1700000600\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjozLCJleHAiOjE3MDAwMDA2MDB9.mJDt2asK2qck-kUgfHTYByUwjshy-klMr_ZZw34doGA",
      "expected": "expired"
     }
    ]
   },
   {
    "q": "Смоделируйте работу refresh-токенов с заменой: каждый refresh можно использовать один раз, взамен выдаётся новый. Если кто-то предъявил уже использованный токен, значит, его украли: вход (сессию) нужно закрыть целиком. Токены называются r1, r2, r3… — номера общие и идут подряд по мере выдачи.\n\nВходные данные:\nВ первой строке — число событий n (от 1 до 100). Далее n строк: «login имя» — новый вход; «refresh токен» — обмен токена; «logout токен» — закрыть вход, которому принадлежит токен.\n\nВыходные данные:\nДля каждого события одна строка. login — «токен». refresh — новый токен; «401», если токен неизвестен или его вход закрыт; «401 reuse», если токен уже использован, а вход ещё открыт (после этого вход закрывается). logout — всегда «204», даже если токен неизвестен.",
    "lang": "python",
    "starter": "",
    "solution": "from itertools import count\n\nnumbers = count(1)\nsession_of = {}\nused = set()\nclosed = set()\n\n\ndef issue(session):\n    token = f\"r{next(numbers)}\"\n    session_of[token] = session\n    return token\n\n\ndef refresh(token):\n    session = session_of.get(token)\n    if session is None or session in closed:\n        return \"401\"\n    if token in used:\n        closed.add(session)\n        return \"401 reuse\"\n    used.add(token)\n    return issue(session)\n\n\nfor index in range(1, int(input()) + 1):\n    command, value = input().split()\n    if command == \"login\":\n        print(issue(index))\n    elif command == \"refresh\":\n        print(refresh(value))\n    else:\n        if value in session_of:\n            closed.add(session_of[value])\n        print(\"204\")",
    "method": "Каждый токен помнит свой вход, а вход — это номер события, в котором он появился. Одноразовость нужна, чтобы заметить кражу: если старый токен пришёл второй раз, им пользуются двое, и мы не знаем, кто настоящий. Закрываем весь вход — настоящий пользователь просто войдёт заново. В simplejwt за это отвечают настройки ROTATE_REFRESH_TOKENS и BLACKLIST_AFTER_ROTATION.",
    "tests": [
     {
      "input": "5\nlogin vera\nrefresh r1\nrefresh r1\nrefresh r2\nlogin vera",
      "expected": "r1\nr2\n401 reuse\n401\nr3"
     },
     {
      "input": "4\nlogin a\nlogin b\nlogout r1\nrefresh r2",
      "expected": "r1\nr2\n204\nr3"
     },
     {
      "input": "3\nrefresh r9\nlogout r9\nlogin x",
      "expected": "401\n204\nr1"
     }
    ]
   },
   {
    "q": "Соберите весь путь запроса к постам в порядке DRF: кто → права → частота → видимость объекта → права на объект. Правила: читать (GET) могут все, остальное — только вошедшие; каждый клиент может сделать не больше лимита запросов, прошедших проверку прав (время не учитываем); чужой черновик даёт 404; менять и удалять пост может только автор.\n\nВходные данные:\nВ первой строке — числа u, p, q и лимит через пробел (каждое от 1 до 50). Далее u строк «токен имя», затем p строк «номер автор статус» (статус — pub или draft), затем q строк «токен метод номер». Вместо токена у анонима стоит «-». Метод — GET, PATCH или DELETE. Анонимы считаются одним клиентом.\n\nВыходные данные:\nДля каждого запроса — код: 401, если токен неизвестен или аноним пытается менять; 429, если лимит исчерпан; 404, если поста нет или он не виден; 403, если пост чужой; 200 для успешных GET и PATCH; 204 для DELETE. Удалённый пост исчезает.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\nu, p, q, limit = map(int, input().split())\nusers = dict(input().split() for _ in range(u))\nposts = {}\nfor _ in range(p):\n    pk, author, status = input().split()\n    posts[pk] = (author, status == \"pub\")\nused = Counter()\n\n\ndef handle(token, method, pk):\n    if token != \"-\" and token not in users:\n        return 401\n    user = users.get(token)\n    if user is None and method != \"GET\":\n        return 401\n    if used[user] >= limit:\n        return 429\n    used[user] += 1\n    author, published = posts.get(pk, (None, False))\n    if author is None or not (published or author == user):\n        return 404\n    if method != \"GET\" and author != user:\n        return 403\n    if method == \"DELETE\":\n        del posts[pk]\n        return 204\n    return 200\n\n\nfor _ in range(q):\n    print(handle(*input().split()))",
    "method": "Порядок проверок задаёт ответ. Неверный токен — 401 даже для чтения: клиент думает, что вошёл, и должен узнать о проблеме. Лимит проверяется до поиска поста, чтобы перебор номеров упирался в 429. Видимость раньше прав на объект: для чужого черновика ответ 404, а не 403. Запросы, отклонённые на первых шагах, лимит не тратят, потому что до счётчика не дошли.",
    "tests": [
     {
      "input": "2 3 5 10\nt1 vera\nt2 oleg\n1 vera pub\n2 oleg draft\n3 vera draft\nt2 PATCH 1\nt1 GET 2\n- GET 1\n- DELETE 1\nbad GET 1",
      "expected": "403\n404\n200\n401\n401"
     },
     {
      "input": "1 1 4 2\nt1 vera\n5 vera draft\nt1 GET 5\nt1 GET 9\nt1 DELETE 5\n- GET 5",
      "expected": "200\n404\n429\n404"
     },
     {
      "input": "1 1 3 5\nk ann\n1 ann pub\nk PATCH 1\nk DELETE 1\n- GET 1",
      "expected": "200\n204\n404"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "В каком порядке DRF проверяет запрос?",
    "o": [
     "Права, затем аутентификация, затем частота запросов",
     "Частота запросов, затем права, затем аутентификация",
     "Аутентификация, затем права, затем частота запросов",
     "Аутентификация, затем частота запросов, затем права"
    ],
    "a": 2,
    "e": "Сначала узнаём, кто пришёл, потом — можно ли ему, и только потом считаем частоту."
   },
   {
    "q": "Чем ответ 401 отличается от 403?",
    "o": [
     "401 — клиент не узнан, 403 — узнан, но ему нельзя",
     "401 — адреса нет, 403 — метод не поддерживается",
     "401 — ошибка в данных, 403 — ошибка на сервере",
     "Ничем, это два равнозначных кода отказа"
    ],
    "a": 0,
    "e": "При 401 имеет смысл войти заново, а при 403 повторный вход не поможет."
   },
   {
    "q": "Какие права действуют в DRF, если ничего не настроить?",
    "o": [
     "`IsAuthenticated`: доступ только вошедшим",
     "`AllowAny`: доступ разрешён всем",
     "`IsAdminUser`: доступ только сотрудникам",
     "`IsAuthenticatedOrReadOnly`: всем только чтение"
    ],
    "a": 1,
    "e": "По умолчанию API открыто. Поэтому в settings сразу указывают IsAuthenticated."
   },
   {
    "q": "Какой заголовок отправляет клиент для `TokenAuthentication`?",
    "o": [
     "`Token: Authorization 9944b0`",
     "`Authorization: 9944b0`",
     "`Authorization: Token 9944b0`",
     "`X-Auth-Token: 9944b0`"
    ],
    "a": 2,
    "e": "Нужны и слово Token, и ключ через пробел. Bearer по умолчанию используют в JWT."
   },
   {
    "q": "Что верно про данные внутри JWT?",
    "o": [
     "Они зашифрованы секретным ключом сервера",
     "Их может изменить клиент без последствий",
     "Их может прочитать любой, у кого есть токен",
     "Они хранятся только в базе данных сервера"
    ],
    "a": 2,
    "e": "JWT подписан, а не зашифрован. Изменить незаметно нельзя, прочитать — можно."
   },
   {
    "q": "Почему срок жизни access-токена делают коротким?",
    "o": [
     "Длинный срок увеличивает размер токена",
     "Иначе подпись перестаёт сходиться через час",
     "Выданный токен нельзя просто отозвать до конца срока",
     "Браузер не хранит заголовки дольше десяти минут"
    ],
    "a": 2,
    "e": "Сервер проверяет только подпись и срок, поэтому украденный токен действует, пока не истечёт."
   },
   {
    "q": "Класс `IsAuthorOrReadOnly` с `has_object_permission` подключён, но в списке видны чужие черновики. Почему?",
    "o": [
     "Метод надо было назвать `has_permission`",
     "Для списка права на объект не проверяются",
     "В списке не хватает параметра `many=True`",
     "Класс прав подключили не первым в списке"
    ],
    "a": 1,
    "e": "DRF не проверяет каждый объект списка. Видимость ограничивают в get_queryset."
   },
   {
    "q": "Зачем на чужой черновик отвечать 404, а не 403?",
    "o": [
     "Потому что код 403 DRF не поддерживает",
     "Чтобы не подтверждать, что такой объект существует",
     "Чтобы браузер не запомнил этот ответ в кеше",
     "Потому что 404 не учитывается при подсчёте частоты"
    ],
    "a": 1,
    "e": "По ответам 403 можно перебором узнать, какие номера заняты."
   },
   {
    "q": "Ограничение «10/min» работает, но на сервере с четырьмя процессами пропускает до 40 запросов. В чём дело?",
    "o": [
     "Скорость надо записывать полным словом `10/minute`",
     "Ограничения не работают для вошедших пользователей",
     "Процессы по очереди сбрасывают время на сервере",
     "У каждого процесса свой кеш со своим счётчиком"
    ],
    "a": 3,
    "e": "По умолчанию кеш хранится в памяти процесса. Нужен общий кеш, например Redis."
   },
   {
    "q": "Что должен вернуть метод `get_permissions` в наборе?",
    "o": [
     "Список строк с путями к классам",
     "Список объектов: `[IsAdminUser()]`",
     "Одно значение `True` или `False`",
     "Список классов: `[IsAdminUser]`"
    ],
    "a": 1,
    "e": "Метод возвращает созданные объекты, со скобками. Классы без скобок указывают в атрибуте permission_classes."
   }
  ]
 },
 {
  "id": "dj-4-4",
  "body": "## От рабочего API к удобному\nНаше API создаёт, показывает и защищает посты. Но пока им неудобно пользоваться: список отдаёт сразу всё, найти нужное нельзя, а узнать о возможностях можно только из кода. В этом уроке добавим то, что есть у любого серьёзного API: страницы, фильтры, версии, разные форматы, документацию и тесты.\n\nУчимся на том же приложении `blog`. В базе три поста: «Списки» (1 марта), «Индексы» (2 марта) и «Черновик» (3 марта). Чтобы поставить всё нужное, выполните `python -m pip install django-filter drf-spectacular` и допишите в настройки:\n```python\n# config/settings.py\nINSTALLED_APPS += [\"django_filters\", \"drf_spectacular\"]\n\nREST_FRAMEWORK = {\n    \"DEFAULT_PAGINATION_CLASS\": \"rest_framework.pagination.PageNumberPagination\",\n    \"PAGE_SIZE\": 2,\n    \"DEFAULT_SCHEMA_CLASS\": \"drf_spectacular.openapi.AutoSchema\",\n}\nSPECTACULAR_SETTINGS = {\"TITLE\": \"API блога\", \"VERSION\": \"1.0.0\"}\n```\nВ своём проекте добавьте эти три ключа к словарю `REST_FRAMEWORK` из прошлого урока, а не вместо него: там уже есть права и аутентификация.\n\n## Pagination\n**Пагинация** — выдача списка по частям. Без неё список из миллиона постов положит и сервер, и телефон клиента. В DRF три готовых вида.\n\n### По номеру страницы\nЕё мы уже включили в настройках. Обычно пишут свой класс, чтобы клиент мог менять размер страницы в разумных пределах:\n```python\n# blog/api.py\nimport csv\nimport io\n\nimport django_filters\nfrom django_filters.rest_framework import DjangoFilterBackend\nfrom rest_framework import filters, pagination, parsers, permissions, renderers, serializers, versioning, viewsets\nfrom rest_framework.response import Response\nfrom rest_framework.views import APIView\n\nfrom .models import Post\n\n\nclass PostPagination(pagination.PageNumberPagination):\n    page_size = 2\n    page_size_query_param = \"page_size\"\n    max_page_size = 100\n```\nОтвет становится словарём, а сами записи переезжают в ключ `results`:\n```json\n{\n  \"count\": 3,\n  \"next\": \"http://localhost:8000/api/posts/?page=2\",\n  \"previous\": null,\n  \"results\": [{\"id\": 1, \"title\": \"Списки\"}, {\"id\": 2, \"title\": \"Индексы\"}]\n}\n```\nКлиенту не нужно собирать адрес самому: он просто идёт по ссылке `next`, пока она не станет `null`. Страница, которой нет, даёт `404`.\n\nВсегда задавайте `max_page_size`. Иначе запрос `?page_size=1000000` вернёт вас к исходной проблеме.\n\n### Сдвиг и количество\n`LimitOffsetPagination` понимает `?limit=10&offset=20`: пропустить 20, отдать 10. Это удобно для таблиц с произвольной прокруткой.\n\n### Курсор\nУ первых двух видов есть слабые места. Чтобы отдать сотую тысячу записей, база всё равно проходит все предыдущие. А если во время чтения появился новый пост, все записи сдвинутся, и последняя запись первой страницы повторится на второй.\n\n`CursorPagination` запоминает не номер, а **место**: «после поста от 2 марта»:\n```python\n# blog/api.py\nclass FeedPagination(pagination.CursorPagination):\n    page_size = 1\n    ordering = \"-created_at\"\n```\nСсылка `next` получается такой: `/api/feed/?cursor=cD0yMDI2LTAz...`. Внутри закодировано значение поля сортировки, и база сразу находит нужное место по индексу. Плата: нельзя перейти на страницу 50 и нет поля `count`.\n\nКак выбрать:\n- номер страницы — каталог, админка, где нужны «страница 3 из 12»;\n- курсор — лента, журнал, сообщения: данных много, и они всё время добавляются.\n\n> Порядок записей должен быть однозначным. Сортируете по полю с повторами — добавьте вторым id.\n\n## Filtering\n### Поиск и сортировка\nДва фильтра есть в самом DRF, третий даёт пакет `django-filter`. Соберём их вместе:\n```python\n# blog/api.py\nclass PostSerializer(serializers.ModelSerializer):\n    author = serializers.CharField(source=\"author.username\", read_only=True)\n\n    class Meta:\n        model = Post\n        fields = [\"id\", \"title\", \"author\", \"published\", \"created_at\"]\n\n\nclass PostFilter(django_filters.FilterSet):\n    created_after = django_filters.DateFilter(field_name=\"created_at\", lookup_expr=\"date__gte\")\n\n    class Meta:\n        model = Post\n        fields = [\"published\", \"category\"]\n\n\nclass PostViewSet(viewsets.ModelViewSet):\n    queryset = Post.objects.select_related(\"author\").order_by(\"id\")\n    serializer_class = PostSerializer\n    permission_classes = [permissions.IsAuthenticatedOrReadOnly]\n    pagination_class = PostPagination\n    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]\n    filterset_class = PostFilter\n    search_fields = [\"title\", \"body\"]\n    ordering_fields = [\"created_at\", \"title\"]\n\n    def perform_create(self, serializer):\n        serializer.save(author=self.request.user)\n\n\nclass FeedViewSet(viewsets.ReadOnlyModelViewSet):\n    queryset = Post.objects.select_related(\"author\")\n    serializer_class = PostSerializer\n    pagination_class = FeedPagination\n```\n```python\n# config/urls.py\nfrom django.urls import include\nfrom rest_framework.routers import DefaultRouter\nfrom blog import api\n\nrouter = DefaultRouter()\nrouter.register(\"posts\", api.PostViewSet, basename=\"post\")\nrouter.register(\"feed\", api.FeedViewSet, basename=\"feed\")\nurlpatterns += [path(\"api/\", include(router.urls))]\n```\nПопробуем:\n```python\n# python manage.py shell\nfrom rest_framework.test import APIClient\n\nclient = APIClient(SERVER_NAME=\"localhost\")\n\n\ndef titles(params):\n    data = client.get(\"/api/posts/\", params).json()\n    return data[\"count\"], [post[\"title\"] for post in data[\"results\"]]\n\n\nprint(titles({}))                                # (3, ['Списки', 'Индексы'])\nprint(titles({\"page\": 2}))                       # (3, ['Черновик'])\nprint(titles({\"published\": \"true\"}))             # (2, ['Списки', 'Индексы'])\nprint(titles({\"created_after\": \"2026-03-02\"}))   # (2, ['Индексы', 'Черновик'])\nprint(titles({\"search\": \"поиск\"}))               # (1, ['Индексы'])\nprint(titles({\"ordering\": \"-created_at\"}))       # (3, ['Черновик', 'Индексы'])\nprint(titles({\"ordering\": \"author__password\"}))  # (3, ['Списки', 'Индексы'])\n\nfirst = client.get(\"/api/feed/\").json()\nsecond = client.get(first[\"next\"]).json()\nprint(first[\"results\"][0][\"title\"], \"->\", second[\"results\"][0][\"title\"])   # Черновик -> Индексы\n```\nРазберём детали:\n- `DjangoFilterBackend` — точные условия. Простой случай — `filterset_fields = [\"published\", \"category\"]`, а для «больше», «после даты» пишут класс `FilterSet`;\n- `SearchFilter` — параметр `search`, ищет во всех `search_fields`. Слова через пробел должны найтись **все**;\n- `OrderingFilter` — параметр `ordering`, минус означает обратный порядок.\n\nСписок `ordering_fields` — это защита. Недопустимое поле `author__password` молча пропущено, и порядок остался обычным. Без списка можно сортировать по любому полю сериализатора. А значение `\"__all__\"` разрешит вообще любые поля модели — по порядку записей можно будет угадывать скрытые данные.\n\nОпечатку в имени параметра (`?publishd=true`) DRF тоже не заметит и отдаст весь список. Документация помогает клиентам не ошибаться.\n\n> Поля, по которым фильтруют и сортируют, — первые кандидаты на индекс.\n\n## Versioning\nМобильное приложение нельзя обновить у всех за один день. Если переименовать поле, старые версии сломаются. Поэтому новое поведение выпускают под новым номером, а старое какое-то время живёт рядом.\n\nСамый понятный способ — номер в адресе:\n```python\n# blog/api.py\nclass PostV2Serializer(PostSerializer):\n    class Meta(PostSerializer.Meta):\n        fields = [\"id\", \"title\", \"author\"]\n\n\nclass PathVersioning(versioning.URLPathVersioning):\n    default_version = \"v1\"\n    allowed_versions = [\"v1\", \"v2\"]\n\n\nclass VersionedPostViewSet(viewsets.ReadOnlyModelViewSet):\n    queryset = Post.objects.select_related(\"author\").order_by(\"id\")\n    versioning_class = PathVersioning\n\n    def get_serializer_class(self):\n        return PostV2Serializer if self.request.version == \"v2\" else PostSerializer\n```\n```python\n# config/urls.py\nversioned = DefaultRouter()\nversioned.register(\"posts\", api.VersionedPostViewSet, basename=\"versioned\")\nurlpatterns += [path(\"api/<version>/\", include(versioned.urls))]\n```\n```python\n# python manage.py shell\nfrom rest_framework.test import APIClient\n\nclient = APIClient(SERVER_NAME=\"localhost\")\nprint(list(client.get(\"/api/v1/posts/1/\").json()))   # ['id', 'title', 'author', 'published', 'created_at']\nprint(list(client.get(\"/api/v2/posts/1/\").json()))   # ['id', 'title', 'author']\nprint(client.get(\"/api/v9/posts/1/\").status_code)    # 404\n```\nСписок `allowed_versions` обязателен: без него `v9` спокойно отработал бы как первая версия. Для всего проекта те же значения задают ключами `DEFAULT_VERSIONING_CLASS`, `DEFAULT_VERSION` и `ALLOWED_VERSIONS`.\n\nДругой способ — `AcceptHeaderVersioning`: номер в заголовке `Accept: application/json; version=2`. Адреса остаются чистыми, но проверить такое в браузере труднее.\n\nНовая версия нужна, только если изменение **ломает** клиентов: поле удалили, переименовали, сменили тип. Добавить новое необязательное поле можно и без неё.\n\n## Parsers\n**Парсер** (parser) читает тело запроса и наполняет `request.data`. Выбор идёт по заголовку `Content-Type`:\n- `JSONParser` — `application/json`;\n- `FormParser` — обычная форма;\n- `MultiPartParser` — форма с файлами;\n- `FileUploadParser` — тело целиком и есть файл.\n\nПервые три включены сразу. Адрес, который принимает только файл, ограничивают:\n```python\n# blog/api.py\nclass CoverView(APIView):\n    parser_classes = [parsers.MultiPartParser]\n    permission_classes = [permissions.IsAuthenticated]\n\n    def post(self, request):\n        file = request.data[\"file\"]\n        return Response({\"name\": file.name, \"size\": file.size})\n```\nЕсли прислать сюда JSON, ответом будет `415 Unsupported Media Type`. Если JSON записан с ошибкой, `JSONParser` сам ответит `400`.\n\n## Renderers\n**Рендерер** (renderer) делает обратное: превращает данные ответа в байты. Клиент просит формат заголовком `Accept` или параметром `?format=`. Сразу работают JSON и страница для браузера (`BrowsableAPIRenderer`). Добавим выгрузку в CSV:\n```python\n# blog/api.py\nclass CSVRenderer(renderers.BaseRenderer):\n    media_type = \"text/csv\"\n    format = \"csv\"\n    charset = \"utf-8\"\n\n    def render(self, data, accepted_media_type=None, renderer_context=None):\n        rows = data.get(\"results\", [data]) if isinstance(data, dict) else data\n        if not rows:\n            return \"\"\n        output = io.StringIO()\n        writer = csv.DictWriter(output, fieldnames=list(rows[0]))\n        writer.writeheader()\n        writer.writerows(rows)\n        return output.getvalue()\n\n\nclass PostExportViewSet(PostViewSet):\n    http_method_names = [\"get\", \"head\", \"options\"]\n    renderer_classes = [renderers.JSONRenderer, CSVRenderer]\n```\n```python\n# config/urls.py\nrouter.register(\"export\", api.PostExportViewSet, basename=\"export\")\nurlpatterns += [path(\"api/\", include(router.urls))]\n```\n```python\n# python manage.py shell\nfrom rest_framework.test import APIClient\n\nclient = APIClient(SERVER_NAME=\"localhost\")\nresponse = client.get(\"/api/export/1/\", headers={\"accept\": \"text/csv\"})\nprint(response.headers[\"Content-Type\"])        # text/csv; charset=utf-8\nprint(response.text)\n# id,title,author,published,created_at\n# 1,Списки,vera,True,2026-03-01T10:00:00Z\nbad = client.get(\"/api/export/1/\", headers={\"accept\": \"application/xml\"})\nprint(bad.status_code)                         # 406\n```\nКод `406 Not Acceptable` означает: «такого формата у меня нет».\n\nНа рабочем сервере страницу Browsable API обычно отключают: оставляют в `DEFAULT_RENDERER_CLASSES` только `JSONRenderer`.\n\n## API Documentation\nВы уже видели, как FastAPI сам строит документацию по стандарту OpenAPI. В DRF это делает пакет `drf-spectacular`: он читает сериализаторы, фильтры и адреса.\n```python\n# config/urls.py\nfrom drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView\n\nurlpatterns += [\n    path(\"api/schema/\", SpectacularAPIView.as_view(), name=\"schema\"),\n    path(\"api/docs/\", SpectacularSwaggerView.as_view(url_name=\"schema\")),\n]\n```\nПо адресу `/api/docs/` откроется Swagger UI, где запросы можно выполнять мышкой. Саму схему сохраняют в файл:\n```bash\npython manage.py spectacular --file schema.yml --validate\n```\nТам, где пакет не может угадать сам (например, в `APIView`), помогают подсказкой — декоратором `@extend_schema(request=..., responses=...)` из `drf_spectacular.utils`.\n\n## API Testing\nДля API есть `APITestCase` — тот же `TestCase`, но с клиентом `APIClient`. Клиент умеет отправлять JSON (`format=\"json\"`) и входить без токена: `force_authenticate(user)`.\n```python\n# blog/tests.py\nfrom django.contrib.auth import get_user_model\nfrom django.urls import reverse\nfrom rest_framework.test import APITestCase\n\nfrom blog.models import Post\n\n\nclass PostApiTests(APITestCase):\n    @classmethod\n    def setUpTestData(cls):\n        cls.vera = get_user_model().objects.create_user(\"vera\")\n        for number in range(3):\n            Post.objects.create(title=f\"Пост {number}\", body=\"...\", author=cls.vera)\n        cls.url = reverse(\"post-list\")\n\n    def test_pages(self):\n        data = self.client.get(self.url, {\"page_size\": 2}).json()\n        self.assertEqual(data[\"count\"], 3)\n        self.assertEqual(len(data[\"results\"]), 2)\n        self.assertIsNotNone(data[\"next\"])\n\n    def test_guest_cannot_create(self):\n        response = self.client.post(self.url, {\"title\": \"Нет\"}, format=\"json\")\n        self.assertIn(response.status_code, (401, 403))\n        self.assertEqual(Post.objects.count(), 3)\n\n    def test_author_is_current_user(self):\n        self.client.force_authenticate(self.vera)\n        response = self.client.post(self.url, {\"title\": \"Новый\"}, format=\"json\")\n        self.assertEqual(response.status_code, 201)\n        self.assertEqual(Post.objects.get(title=\"Новый\").author, self.vera)\n```\nЧто стоит проверить у каждого ресурса: код и тело успешного ответа, ошибку в данных (400), гостя (401), чужого пользователя (403 или 404), число запросов через `assertNumQueries`.\n\n`force_authenticate` обходит сам вход. Поэтому хотя бы один тест должен войти по-настоящему, с токеном в заголовке: `self.client.credentials(HTTP_AUTHORIZATION=\"Token \" + key)`.\n\n## Типичные ошибки\n- Включить пагинацию и забыть, что ответ стал словарём: цикл по нему у клиента идёт по ключам.\n- Не ограничить размер страницы через `max_page_size`.\n- Поставить `ordering_fields = \"__all__\"`.\n- Включить версии без списка разрешённых.\n- Тестировать только успешный путь.\n\n## Итоги\n- Пагинация обязательна для любого растущего списка; курсор не сбивается от новых записей.\n- Три фильтра: точные условия, `search`, `ordering`. Поля для них перечисляют явно.\n- Версия нужна для изменений, которые ломают клиентов.\n- Парсер выбирают по `Content-Type` (иначе 415), рендерер — по `Accept` (иначе 406).\n- `drf-spectacular` строит схему OpenAPI, а `APITestCase` проверяет API изнутри.",
  "tasks": [
   {
    "q": "Повторите ответ PageNumberPagination для списка записей с номерами от 1 до n.\n\nВходные данные:\nВ первой строке — целое число записей n (от 0 до 1000). Во второй — размер страницы по умолчанию и наибольший размер через пробел (от 1 до 100). В третьей — параметры запроса page и page_size через пробел: целые числа от 0 до 10000 или знак «-», если параметр не указан.\n\nВыходные данные:\nЕсли page_size не указан или равен 0, берётся размер по умолчанию; слишком большой уменьшается до наибольшего. Без page показывается страница 1. Если страницы нет — одна строка «404». Страница 1 есть всегда, даже пустая. Иначе четыре строки: «count: X», «next: номер» или «next: null», «previous: номер» или «previous: null», «results: » и номера записей через пробел (для пустого списка — «results: -»).",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\ndefault, biggest = map(int, input().split())\npage_text, size_text = input().split()\nsize = default if size_text in (\"-\", \"0\") else min(int(size_text), biggest)\npage = 1 if page_text == \"-\" else int(page_text)\npages = max(1, (n + size - 1) // size)\nif not 1 <= page <= pages:\n    print(404)\nelse:\n    start = (page - 1) * size\n    results = range(start + 1, min(start + size, n) + 1)\n    print(\"count:\", n)\n    print(\"next:\", page + 1 if page < pages else \"null\")\n    print(\"previous:\", page - 1 if page > 1 else \"null\")\n    print(\"results:\", *results if results else \"-\")",
    "method": "Число страниц — деление с округлением вверх. Наибольший размер защищает сервер: клиент не сможет попросить всю таблицу. Обратите внимание на пустой список: первая страница существует всегда, это не ошибка 404.",
    "tests": [
     {
      "input": "5\n2 100\n2 -",
      "expected": "count: 5\nnext: 3\nprevious: 1\nresults: 3 4"
     },
     {
      "input": "7\n2 5\n- 1000",
      "expected": "count: 7\nnext: 2\nprevious: null\nresults: 1 2 3 4 5"
     },
     {
      "input": "4\n2 10\n3 -",
      "expected": "404"
     }
    ]
   },
   {
    "q": "Напишите курсорную пагинацию ленты. Записи идут от новых к старым: по убыванию даты, а при равных датах — по убыванию номера. Курсор — это пара «дата,номер» последней показанной записи. Следующая страница — записи, которые идут в ленте после неё.\n\nВходные данные:\nВ первой строке — целое число команд n (от 1 до 100) и размер страницы s (от 1 до 10) через пробел. Каждая команда — одна строка: «add дата номер» (добавить запись, дата вида 2026-03-01, номер — целое число без повторов), «first» (показать начало ленты) или «next» (показать следующую страницу после последней показанной записи). Команда next идёт только после first.\n\nВыходные данные:\nНа каждую команду first и next — строка с номерами записей через пробел и, если дальше есть ещё записи, « | курсор». Если записей на странице нет — «пусто», и место в ленте не меняется.",
    "lang": "python",
    "starter": "",
    "solution": "n, size = map(int, input().split())\nposts = []\nlast = None\nfor _ in range(n):\n    command, *args = input().split()\n    if command == \"add\":\n        posts.append((args[0], int(args[1])))\n        continue\n    if command == \"first\":\n        last = None\n    feed = sorted((p for p in posts if last is None or p < last), reverse=True)\n    page = feed[:size]\n    if not page:\n        print(\"пусто\")\n        continue\n    last = page[-1]\n    line = \" \".join(str(number) for _date, number in page)\n    if len(feed) > size:\n        line += f\" | {last[0]},{last[1]}\"\n    print(line)",
    "method": "Кортежи сравниваются по порядку: сначала дата, затем номер. Поэтому записи с одной датой не теряются и не повторяются. Новая запись попадает в начало ленты и не сдвигает следующую страницу — в этом главное отличие от номера страницы.",
    "tests": [
     {
      "input": "7 2\nadd 2026-03-01 1\nadd 2026-03-02 2\nadd 2026-03-02 3\nfirst\nadd 2026-03-05 4\nnext\nfirst",
      "expected": "3 2 | 2026-03-02,2\n1\n4 3 | 2026-03-02,3"
     },
     {
      "input": "5 1\nadd 2026-01-01 7\nfirst\nnext\nadd 2025-12-31 8\nnext",
      "expected": "7\nпусто\n8"
     },
     {
      "input": "2 5\nfirst\nnext",
      "expected": "пусто\nпусто"
     }
    ]
   },
   {
    "q": "Напишите класс пагинации BookPagination: по 20 записей на странице, клиент может попросить другой размер параметром limit, но не больше 50.\n\nЧто нужно написать:\nИмпорт и класс BookPagination на основе PageNumberPagination с тремя атрибутами.",
    "lang": "text",
    "starter": "class BookPagination",
    "solution": "from rest_framework.pagination import PageNumberPagination\n\n\nclass BookPagination(PageNumberPagination):\n    page_size = 20\n    page_size_query_param = \"limit\"\n    max_page_size = 50",
    "method": "Без page_size_query_param клиент не сможет менять размер, а без max_page_size сможет попросить хоть миллион. Класс подключают атрибутом pagination_class в наборе — со своим размером для каждого ресурса.",
    "tests": [
     {
      "check": "has(/from\\s+rest_framework(\\.pagination)?\\s+import\\s+[^\\n]*\\b(PageNumberPagination|pagination)\\b/) && has(/class\\s+BookPagination\\s*\\(\\s*(pagination\\.)?PageNumberPagination\\s*\\)\\s*:/)",
      "label": "Класс унаследован от PageNumberPagination"
     },
     {
      "check": "has(/^page_size\\s*=\\s*20$/m)",
      "label": "По умолчанию 20 записей"
     },
     {
      "check": "has(/^page_size_query_param\\s*=\\s*[\"']limit[\"']$/m) && has(/^max_page_size\\s*=\\s*50$/m)",
      "label": "Параметр limit и предел 50"
     }
    ]
   },
   {
    "q": "Повторите работу фильтров списка товаров. Параметры: search — часть названия без учёта регистра; min_price — цена не меньше; ordering — поле сортировки, с минусом впереди — обратный порядок. Сортировать разрешено только по price и name. Недопустимое поле и неизвестный параметр молча пропускаются. При равных значениях и без сортировки сохраняется порядок ввода.\n\nВходные данные:\nВ первой строке — целое число товаров n (от 1 до 50). В каждой из следующих n строк — название и цена через пробел (название без пробелов, цена — целое число). В последней строке — параметры через «&» в виде «имя=значение» (строка может быть пустой, имена не повторяются, min_price — целое число).\n\nВыходные данные:\nНазвания подходящих товаров по одному на строке или «[]», если таких нет.",
    "lang": "python",
    "starter": "",
    "solution": "items = []\nfor _ in range(int(input())):\n    name, price = input().split()\n    items.append({\"name\": name, \"price\": int(price)})\ntry:\n    query = input()\nexcept EOFError:\n    query = \"\"\nparams = dict(part.split(\"=\", 1) for part in query.split(\"&\") if part)\nif \"search\" in params:\n    items = [x for x in items if params[\"search\"].lower() in x[\"name\"].lower()]\nif \"min_price\" in params:\n    items = [x for x in items if x[\"price\"] >= int(params[\"min_price\"])]\nordering = params.get(\"ordering\", \"\")\nfield = ordering.removeprefix(\"-\")\nif field in (\"price\", \"name\"):\n    items.sort(key=lambda x: x[field], reverse=ordering.startswith(\"-\"))\nprint(\"\\n\".join(x[\"name\"] for x in items) or \"[]\")",
    "method": "Сначала отбираем, потом сортируем. Список разрешённых полей — защита: без него клиент мог бы упорядочить записи по скрытому полю и угадать его значения. Метод sort устойчив: при равных значениях порядок не меняется и с reverse=True.",
    "tests": [
     {
      "input": "4\nЛампа 900\nСтол 5000\nлампада 300\nСтул 900\nsearch=ламп&ordering=price",
      "expected": "лампада\nЛампа"
     },
     {
      "input": "4\nЛампа 900\nСтол 5000\nПолка 300\nСтул 900\nmin_price=900&ordering=-price&page=2",
      "expected": "Стол\nЛампа\nСтул"
     },
     {
      "input": "2\nЛампа 900\nСтол 5000\nordering=secret&min_price=9000",
      "expected": "[]"
     }
    ]
   },
   {
    "q": "Напишите выбор парсера. Тип тела указан в Content-Type, после точки с запятой могут идти параметры, например «application/json; charset=utf-8»; регистр букв в типе не важен. Поддерживаются application/json (тело — объект JSON) и application/x-www-form-urlencoded (пары «имя=значение» через «&», без закодированных знаков).\n\nВходные данные:\nВ первой строке — значение Content-Type. Во второй — тело запроса одной строкой.\n\nВыходные данные:\nДля другого типа — «415». Если тело не читается как JSON или это не объект — «400». Иначе первая строка «200», затем поля по алфавиту имён, по одному на строке: «имя: значение (тип)». Для значений JSON тип — str, int, float, bool, list, dict или NoneType, для формы всегда str. Значения печатайте обычным print.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ncontent_type = input().split(\";\")[0].strip().lower()\nbody = input()\ndata = None\nif content_type == \"application/json\":\n    try:\n        data = json.loads(body)\n    except ValueError:\n        pass\n    status = 200 if isinstance(data, dict) else 400\nelif content_type == \"application/x-www-form-urlencoded\":\n    data = dict(part.split(\"=\", 1) for part in body.split(\"&\") if part)\n    status = 200\nelse:\n    status = 415\nprint(status)\nif status == 200:\n    for name, value in sorted(data.items()):\n        print(f\"{name}: {value} ({type(value).__name__})\")",
    "method": "Параметры вроде charset отбрасываем, иначе обычный заголовок браузера не совпадёт с типом. Из формы всё приходит строками, а JSON хранит числа и логические значения. Поэтому типы приводит сериализатор — он одинаково поймёт «5» и 5.",
    "tests": [
     {
      "input": "application/json; charset=utf-8\n{\"title\": \"Дюна\", \"price\": 700, \"sale\": true}",
      "expected": "200\nprice: 700 (int)\nsale: True (bool)\ntitle: Дюна (str)"
     },
     {
      "input": "Application/X-WWW-Form-Urlencoded\ntitle=Дюна&price=700",
      "expected": "200\nprice: 700 (str)\ntitle: Дюна (str)"
     },
     {
      "input": "application/json\n{\"title\": \"Дюна\",}",
      "expected": "400"
     }
    ]
   },
   {
    "q": "Настройте фильтры набора. Товары можно отбирать по полям in_stock и brand, искать по названию и описанию (name, description), а сортировать — только по price и created_at.\n\nЧто нужно написать:\nКласс ProductViewSet на основе viewsets.ReadOnlyModelViewSet с атрибутами filter_backends (три фильтра), filterset_fields, search_fields и ordering_fields. Атрибуты queryset и serializer_class уже есть в заготовке.",
    "lang": "text",
    "starter": "from django_filters.rest_framework import DjangoFilterBackend\nfrom rest_framework import filters, viewsets\n\n\nclass ProductViewSet(viewsets.ReadOnlyModelViewSet):\n    queryset = Product.objects.order_by(\"id\")\n    serializer_class = ProductSerializer",
    "solution": "from django_filters.rest_framework import DjangoFilterBackend\nfrom rest_framework import filters, viewsets\n\n\nclass ProductViewSet(viewsets.ReadOnlyModelViewSet):\n    queryset = Product.objects.order_by(\"id\")\n    serializer_class = ProductSerializer\n    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]\n    filterset_fields = [\"in_stock\", \"brand\"]\n    search_fields = [\"name\", \"description\"]\n    ordering_fields = [\"price\", \"created_at\"]",
    "method": "Каждый фильтр читает свой атрибут. Если забыть фильтр в filter_backends, его атрибут просто не работает, и ошибки не будет: параметр ?search= молча пропустят. Поэтому фильтры стоит проверить тестом.",
    "tests": [
     {
      "check": "has(/filter_backends\\s*=\\s*[\\[(](?=[^\\])]*DjangoFilterBackend)(?=[^\\])]*SearchFilter)(?=[^\\])]*OrderingFilter)/)",
      "label": "Подключены три фильтра"
     },
     {
      "check": "has(/filterset_fields\\s*=\\s*[\\[(](?=[^\\])]*[\"']in_stock[\"'])(?=[^\\])]*[\"']brand[\"'])/) && has(/search_fields\\s*=\\s*[\\[(](?=[^\\])]*[\"']name[\"'])(?=[^\\])]*[\"']description[\"'])/)",
      "label": "Точные условия и поиск"
     },
     {
      "check": "has(/ordering_fields\\s*=\\s*[\\[(]\\s*([\"']price[\"']\\s*,\\s*[\"']created_at[\"']|[\"']created_at[\"']\\s*,\\s*[\"']price[\"'])\\s*,?\\s*[\\])]/)",
      "label": "Сортировка только по двум полям"
     }
    ]
   },
   {
    "q": "Выберите формат ответа по заголовку Accept. Клиент перечисляет типы через запятую; у типа может быть вес «;q=число» от 0 до 1, без него вес равен 1. Берётся тип с наибольшим весом, который сервер умеет; при равных весах — тот, что раньше в заголовке. Запись «*/*» подходит к любому формату, «text/*» — к любому с началом «text/»; тогда берётся первый подходящий в списке сервера. Вес 0 означает «не присылать», такую запись пропускайте.\n\nВходные данные:\nВ первой строке — форматы сервера через пробел (от 1 до 10). Во второй — целое число запросов n (от 1 до 20). В каждой из следующих n строк — значение Accept.\n\nВыходные данные:\nДля каждого запроса — выбранный формат или «406».",
    "lang": "python",
    "starter": "",
    "solution": "formats = input().split()\n\n\ndef choose(accept):\n    wanted = []\n    for part in accept.split(\",\"):\n        name, *params = [piece.strip() for piece in part.split(\";\")]\n        weight = 1.0\n        for param in params:\n            if param.startswith(\"q=\"):\n                weight = float(param[2:])\n        if weight > 0:\n            wanted.append((weight, name))\n    wanted.sort(key=lambda pair: -pair[0])\n    for _weight, name in wanted:\n        for item in formats:\n            if name in (\"*/*\", item) or (name.endswith(\"/*\") and item.startswith(name[:-1])):\n                return item\n    return \"406\"\n\n\nfor _ in range(int(input())):\n    print(choose(input()))",
    "method": "Устойчивая сортировка по весу сохраняет порядок заголовка при равенстве. Внешний цикл идёт по желаниям клиента, внутренний — по форматам сервера, поэтому желание клиента важнее. Это упрощённая модель: DRF вместо весов смотрит на точность типа.",
    "tests": [
     {
      "input": "application/json text/csv text/html\n4\ntext/csv\napplication/xml, text/*;q=0.5\napplication/xml\n*/*",
      "expected": "text/csv\ntext/csv\n406\napplication/json"
     },
     {
      "input": "application/json text/html\n2\napplication/json;q=0.3, text/html;q=0.9\ntext/html;q=0, */*;q=0.1",
      "expected": "text/html\napplication/json"
     },
     {
      "input": "text/csv\n2\napplication/json, text/csv;q=0.2\ntext/html, image/*",
      "expected": "text/csv\n406"
     }
    ]
   },
   {
    "q": "Обратитесь к API из терминала программой curl. Адрес списка: http://localhost:8000/api/posts/\n\nЧто нужно написать:\nТри команды curl, каждая с новой строки: 1) получить вторую страницу, в которой по 10 записей (параметры page и page_size); 2) получить список в формате CSV с помощью заголовка Accept: text/csv; 3) отправить POST с телом JSON {\"title\": \"Привет\"}, указав заголовок Content-Type: application/json.",
    "lang": "bash",
    "starter": "curl http://localhost:8000/api/posts/",
    "solution": "curl \"http://localhost:8000/api/posts/?page=2&page_size=10\"\ncurl -H \"Accept: text/csv\" http://localhost:8000/api/posts/\ncurl -X POST -H \"Content-Type: application/json\" -d '{\"title\": \"Привет\"}' http://localhost:8000/api/posts/",
    "method": "Адрес с «&» обязательно берём в кавычки: без них терминал решит, что команда закончилась, и запустит её в фоне, а второй параметр потеряется. С флагом -d программа curl сама выбирает метод POST. Без Content-Type тело ушло бы как форма.",
    "tests": [
     {
      "check": "cmds.some(c => c.name === \"curl\" && c.words.some(w => /\\/api\\/posts\\/\\?/.test(w) && /[?&]page=2(&|$)/.test(w) && /[?&]page_size=10(&|$)/.test(w)))",
      "label": "Вторая страница по 10 записей"
     },
     {
      "check": "cmds.some(c => c.name === \"curl\" && /api\\/posts\\//.test(c.text) && /accept:\\s*text\\/csv/i.test(c.text))",
      "label": "Запрошен формат CSV"
     },
     {
      "check": "cmds.some(c => c.name === \"curl\" && /api\\/posts\\//.test(c.text) && (/content-type:\\s*application\\/json/i.test(c.text) || c.words.includes(\"--json\")) && /\\{\\s*\"title\"\\s*:\\s*\"Привет\"\\s*\\}/.test(c.text) && /(^|\\s)(-d|--data|--data-raw|--json|--data-binary)/.test(c.text) && !/-X\\s*(GET|PUT|PATCH)/.test(c.text))",
      "label": "Отправлен JSON методом POST"
     }
    ]
   },
   {
    "q": "Напишите ответы API с версиями. Версия берётся из адреса вида /api/v1/books/5/. В версии v1 книга имеет поля title и author (имя строкой). В v2 поле author заменено на authors — список имён, и добавлено поле price.\n\nВходные данные:\nВ первой строке — поддерживаемые версии через пробел (v1, v2 или обе). Во второй — устаревшие версии через пробел или знак «-». В третьей — книга: номер, название, цена и авторы через запятую, разделённые знаком «|», например «5|Солярис|500|Лем». В четвёртой — целое число запросов n (от 1 до 20). В каждой из следующих n строк — адрес.\n\nВыходные данные:\nДля каждого запроса — «404», если адрес не такого вида, версия не поддерживается или номер книги другой. Иначе — JSON книги с ключами в порядке id, title, затем author (v1, первый автор) или authors и price (v2), русские буквы без кодов. Для устаревшей версии в конце строки добавляется « (устарела)».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport re\n\nsupported = input().split()\ndeprecated = input().split()\nnumber, title, price, authors = input().split(\"|\")\nauthors = authors.split(\",\")\nfor _ in range(int(input())):\n    match = re.fullmatch(r\"/api/(v\\d+)/books/(\\d+)/\", input().strip())\n    if not match or match[1] not in supported or match[2] != number:\n        print(404)\n        continue\n    version = match[1]\n    book = {\"id\": int(number), \"title\": title}\n    if version == \"v1\":\n        book[\"author\"] = authors[0]\n    else:\n        book[\"authors\"] = authors\n        book[\"price\"] = int(price)\n    note = \" (устарела)\" if version in deprecated else \"\"\n    print(json.dumps(book, ensure_ascii=False) + note)",
    "method": "Данные в базе одни, меняется только их вид для клиента — в DRF этим занимаются разные сериализаторы. Список поддерживаемых версий проверяем явно. Об устаревании предупреждают заранее: в настоящем API — заголовком ответа и в документации.",
    "tests": [
     {
      "input": "v1 v2\nv1\n5|Солярис|500|Лем\n3\n/api/v1/books/5/\n/api/v2/books/5/\n/api/v3/books/5/",
      "expected": "{\"id\": 5, \"title\": \"Солярис\", \"author\": \"Лем\"} (устарела)\n{\"id\": 5, \"title\": \"Солярис\", \"authors\": [\"Лем\"], \"price\": 500}\n404"
     },
     {
      "input": "v2\n-\n8|Пикник|400|Аркадий,Борис\n4\n/api/v1/books/8/\n/api/v2/books/8/\n/api/v2/books/9/\n/api/v2/books/8",
      "expected": "404\n{\"id\": 8, \"title\": \"Пикник\", \"authors\": [\"Аркадий\", \"Борис\"], \"price\": 400}\n404\n404"
     },
     {
      "input": "v1\n-\n1|Дюна|700|Герберт,Андерсон\n2\n/api/v1/books/1/\n/books/1/",
      "expected": "{\"id\": 1, \"title\": \"Дюна\", \"author\": \"Герберт\"}\n404"
     }
    ]
   },
   {
    "q": "Напишите тесты API заметок. Список доступен по имени адреса note-list. Гость при отправке заметки получает код 401. Вошедший пользователь отправляет {\"text\": \"Купить хлеб\"} и получает 201, а заметка в базе принадлежит ему (поле owner).\n\nЧто нужно написать:\nКласс NoteApiTests на основе APITestCase с тестами test_guest и test_create. Пользователь уже создан как self.user, адрес лежит в self.url. Данные отправляйте в формате JSON, вход — через force_authenticate.",
    "lang": "text",
    "starter": "class NoteApiTests(APITestCase):\n    @classmethod\n    def setUpTestData(cls):\n        cls.user = get_user_model().objects.create_user(\"anna\")\n        cls.url = reverse(\"note-list\")",
    "solution": "class NoteApiTests(APITestCase):\n    @classmethod\n    def setUpTestData(cls):\n        cls.user = get_user_model().objects.create_user(\"anna\")\n        cls.url = reverse(\"note-list\")\n\n    def test_guest(self):\n        response = self.client.post(self.url, {\"text\": \"Купить хлеб\"}, format=\"json\")\n        self.assertEqual(response.status_code, 401)\n\n    def test_create(self):\n        self.client.force_authenticate(self.user)\n        response = self.client.post(self.url, {\"text\": \"Купить хлеб\"}, format=\"json\")\n        self.assertEqual(response.status_code, 201)\n        self.assertEqual(Note.objects.get().owner, self.user)",
    "method": "Без format=\"json\" клиент отправит форму, и ошибки в разборе JSON тест не заметит. Последняя проверка самая ценная: она доказывает, что владельца поставил сервер. В тесте гостя можно добавить и проверку, что заметок в базе нет.",
    "tests": [
     {
      "check": "has(/def\\s+test_guest\\s*\\(\\s*self\\s*\\)[\\s\\S]*self\\.client\\.post\\([\\s\\S]*assertEqual\\((?=[^\\n]*status_code)(?=[^\\n]*401)/)",
      "label": "Гость получает 401"
     },
     {
      "check": "has(/force_authenticate\\(\\s*(user\\s*=\\s*)?self\\.user\\s*\\)[\\s\\S]*self\\.client\\.post\\([\\s\\S]*?(format\\s*=\\s*[\"']json[\"']|content_type\\s*=\\s*[\"']application\\/json[\"'])/) && has(/[\"']text[\"']\\s*:\\s*[\"']Купить хлеб[\"']/)",
      "label": "Вход и отправка JSON"
     },
     {
      "check": "has(/assertEqual\\((?=[^\\n]*status_code)(?=[^\\n]*201)/) && has(/assertEqual\\((?=[^\\n]*\\.owner)(?=[^\\n]*self\\.user\\b)/)",
      "label": "Проверены код 201 и владелец"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Клиент получал список `[...]`. Вы включили `PageNumberPagination`. Что изменится в ответе?",
    "o": [
     "Ничего, список просто станет короче",
     "Придёт словарь, а записи будут в `results`",
     "Записи разделятся на вложенные списки",
     "Номер страницы добавится к каждой записи"
    ],
    "a": 1,
    "e": "Появятся ключи count, next, previous и results. Старых клиентов это сломает."
   },
   {
    "q": "Зачем нужен `max_page_size`?",
    "o": [
     "Чтобы задать размер страницы по умолчанию",
     "Чтобы клиент не запросил сразу всю таблицу",
     "Чтобы ограничить число страниц в списке",
     "Чтобы база заранее готовила страницы"
    ],
    "a": 1,
    "e": "Без него ?page_size=1000000 обойдёт пагинацию."
   },
   {
    "q": "Чем курсор лучше номера страницы для ленты новостей?",
    "o": [
     "Можно сразу перейти на пятидесятую страницу",
     "Новые записи не сдвигают следующую страницу",
     "В ответе есть точное число всех записей",
     "Клиент может сам выбирать порядок сортировки"
    ],
    "a": 1,
    "e": "Курсор запоминает место, а не номер. Зато прыгать по страницам и узнать count нельзя."
   },
   {
    "q": "Почему `ordering_fields = \"__all__\"` — плохая идея?",
    "o": [
     "По порядку записей можно угадывать скрытые поля",
     "Сортировка по всем полям сразу запутает клиента",
     "Такое значение вызывает ошибку при запуске",
     "Параметр `search` перестаёт работать"
    ],
    "a": 0,
    "e": "Перечисляйте только те поля, которые не жалко показать."
   },
   {
    "q": "Клиент отправил `?publishd=true` с опечаткой. Что ответит DRF?",
    "o": [
     "Код 400 и список допустимых имён",
     "Пустой список записей",
     "Код 404: такого адреса нет",
     "Обычный список без этого фильтра"
    ],
    "a": 3,
    "e": "Неизвестные параметры пропускаются молча."
   },
   {
    "q": "Какое изменение требует новой версии API?",
    "o": [
     "Поле `name` переименовано в `title`",
     "Добавлено необязательное поле в ответ",
     "Ускорен запрос к базе данных",
     "Появился новый отдельный адрес"
    ],
    "a": 0,
    "e": "Старые клиенты ждут name и сломаются. Остальные изменения им не мешают."
   },
   {
    "q": "Сервер вернул 415. О чём это говорит?",
    "o": [
     "Он не умеет отдавать запрошенный формат",
     "Данные прочитаны, но не прошли проверку",
     "Он не умеет читать присланный тип тела",
     "Тело запроса слишком большое"
    ],
    "a": 2,
    "e": "415 — про Content-Type запроса. Формат ответа из Accept — это 406."
   },
   {
    "q": "Что выбирает рендерер в DRF?",
    "o": [
     "Заголовок `Content-Type` запроса",
     "Заголовок `Accept` или параметр `format`",
     "Метод запроса: `GET` или `POST`",
     "Порядок полей в сериализаторе"
    ],
    "a": 1,
    "e": "Клиент просит формат ответа, сервер находит подходящий рендерер."
   },
   {
    "q": "Откуда `drf-spectacular` узнаёт о полях ответа?",
    "o": [
     "Из комментариев в файле `urls.py`",
     "Из файла `schema.yml`, который пишут вручную",
     "Из сериализаторов, фильтров и адресов проекта",
     "Из настоящих ответов, которые он записывает"
    ],
    "a": 2,
    "e": "Схема строится по коду, поэтому не отстаёт от него."
   },
   {
    "q": "Все тесты API входят через `force_authenticate`. Чего они не заметят?",
    "o": [
     "Поломки самого входа по токену",
     "Ошибки в правах на объект",
     "Лишнего поля в сериализаторе",
     "Неверного кода ответа при создании"
    ],
    "a": 0,
    "e": "Этот метод обходит аутентификацию. Нужен хотя бы один тест с настоящим токеном."
   }
  ]
 },
 {
  "id": "dj-5-1",
  "body": "## Безопасность: что уже есть и что на вас\nСайт в интернете начинают проверять на прочность в первые же часы: программы перебирают адреса, пароли и известные ошибки. Хорошая новость: Django из коробки закрывает многие дыры. Плохая: почти каждую защиту можно случайно отключить одной строкой.\n\nDjango сам:\n- подставляет значения в SQL безопасно, если вы пользуетесь ORM;\n- экранирует текст в шаблонах;\n- требует CSRF-токен в формах;\n- хранит хеши паролей, а не пароли;\n- запрещает показывать сайт внутри чужой рамки (`X-Frame-Options: DENY`).\n\nНа вас остаются настройки сервера, проверка прав, загруженные файлы и секреты. В уроке мы смотрим на уязвимый код, чтобы **узнавать и исправлять** его. Пробовать такие приёмы на чужих сайтах незаконно.\n\n## Проверка `check --deploy`\nНастройки после `startproject` удобны для разработки и опасны для интернета. Django умеет проверить их сам:\n```bash\npython manage.py check --deploy\n# WARNINGS:\n# ?: (security.W004) You have not set a value for the SECURE_HSTS_SECONDS setting. ...\n# ?: (security.W008) Your SECURE_SSL_REDIRECT setting is not set to True. ...\n# ?: (security.W009) Your SECRET_KEY has less than 50 characters, ... or it's prefixed with 'django-insecure-' ...\n# ?: (security.W012) SESSION_COOKIE_SECURE is not set to True. ...\n# ?: (security.W016) ... you have not set CSRF_COOKIE_SECURE to True. ...\n# ?: (security.W018) You should not have DEBUG set to True in deployment.\n# ?: (security.W020) ALLOWED_HOSTS must not be empty in deployment.\n```\nВывод сокращён. Команду запускают **с настройками сервера**, а не с домашними. Её удобно поставить в автоматическую проверку: с параметром `--fail-level WARNING` любое замечание завершит команду с кодом 1. Новый проект может получить и ошибку `mail.E001`: письма, которые печатаются в терминал, на сервере никто не увидит.\n\n### DEBUG\nПри `DEBUG = True` страница ошибки показывает кусок кода, значения переменных, адреса и настройки. Для вас это подсказка, для взломщика — карта. На сервере всегда `DEBUG = False`.\n\n### ALLOWED_HOSTS\nБраузер присылает имя сайта в заголовке `Host`, но программа может прислать там что угодно. Из этого имени строятся ссылки, например в письме для сброса пароля. Без проверки письмо увело бы человека на чужой сайт. Поэтому имена перечисляют явно:\n```python\nALLOWED_HOSTS = [\"blog.example.com\", \".example.org\"]   # точка впереди — домен и все поддомены\n```\nНа запрос с чужим именем Django ответит `400`. Значение `[\"*\"]` отключает защиту.\n\n## Секреты\nСекрет — всё, что даёт доступ: `SECRET_KEY`, пароль базы, ключи оплаты и почты. Ключом `SECRET_KEY` Django подписывает сессии и ссылки сброса пароля. Кто узнал ключ, сможет подделать подпись.\n\nГлавное правило: **секретов нет в коде**. Даже удалённая строка навсегда остаётся в истории Git. Секреты читают из переменных окружения:\n```python\nimport os\n\nSECRET_KEY = os.environ[\"DJANGO_SECRET_KEY\"]            # нет переменной — программа не запустится\nDEBUG = os.environ.get(\"DJANGO_DEBUG\") == \"1\"           # по умолчанию выключено\nALLOWED_HOSTS = os.environ.get(\"DJANGO_ALLOWED_HOSTS\", \"\").split(\",\")\n```\nДве детали:\n- для секрета берём `os.environ[...]` без запасного значения. Пусть сайт честно упадёт при запуске, чем тихо заработает с ключом `\"changeme\"`;\n- переменные — это строки. Запись `bool(os.environ.get(\"DJANGO_DEBUG\"))` даст `True` даже для текста `\"False\"`.\n\nНовый ключ создают так:\n```bash\npython -c \"from django.core.management.utils import get_random_secret_key as k; print(k())\"\n```\nДома переменные удобно держать в файле `.env` (его читает пакет `python-dotenv`). Файл `.env` сразу добавьте в `.gitignore`, а в Git положите `.env.example` с именами без значений.\n\n**Если секрет утёк**, удалять коммит мало: считайте, что его уже скопировали. Создайте новый ключ, старый отзовите. Для `SECRET_KEY` есть мягкий переход: новый ключ в `SECRET_KEY`, старый — в списке `SECRET_KEY_FALLBACKS`. Подписывать Django будет новым, а старые сессии пока останутся рабочими. Через пару недель старый ключ убирают. При настоящей утечке убирайте сразу: пусть все войдут заново.\n\n## Настройки HTTPS\nПо обычному HTTP пароль и ключ сессии видны всем по дороге: в кафе, у провайдера. Поэтому весь сайт переводят на HTTPS:\n```python\nSECURE_SSL_REDIRECT = True              # с http на https\nSESSION_COOKIE_SECURE = True            # ключ сессии только по https\nCSRF_COOKIE_SECURE = True\nSECURE_HSTS_SECONDS = 3600              # браузер сам запомнит https на час\nCSRF_TRUSTED_ORIGINS = [\"https://blog.example.com\"]\nSECURE_PROXY_SSL_HEADER = (\"HTTP_X_FORWARDED_PROTO\", \"https\")\n```\nТеперь запрос по `http://` получает `301` на `https://`, а ответ содержит `Strict-Transport-Security: max-age=3600`.\n\n**HSTS** — обещание браузеру: «ближайшее время открывай меня только по HTTPS». Отменить его нельзя, пока не выйдет срок. Поэтому начинают с часа, а когда всё работает, увеличивают до года (`31536000`). Параметр `SECURE_HSTS_INCLUDE_SUBDOMAINS` включайте, только если HTTPS есть на **всех** поддоменах.\n\n**SECURE_PROXY_SSL_HEADER** нужен, когда перед Django стоит Nginx: он принимает HTTPS, а внутрь передаёт обычный HTTP. Без этой настройки Django видит «http», снова отправляет на https — и получается бесконечное перенаправление. Включайте её, только если прокси **сам** записывает заголовок `X-Forwarded-Proto` и затирает присланный клиентом. Иначе его подделает кто угодно.\n\n`CSRF_TRUSTED_ORIGINS` спасает от отказа «CSRF verification failed» в формах, когда имя сайта меняется по дороге. Пишется вместе с `https://`.\n\n## Инъекции\n**SQL-инъекция** — когда текст посетителя становится частью команды базе. Опасный код:\n```python\nfrom django.contrib.auth import get_user_model\n\n\ndef find_wrong(name):\n    sql = f\"SELECT * FROM auth_user WHERE username = '{name}'\"       # ОПАСНО\n    return list(get_user_model().objects.raw(sql))\n\n\ndef find_right(name):\n    sql = \"SELECT * FROM auth_user WHERE username = %s\"\n    return list(get_user_model().objects.raw(sql, [name]))           # значение отдельно\n```\nВ базе двое. Для имени `x' OR '1'='1` первая функция вернула **обоих**: кавычка закрыла строку, и условие стало всегда верным. Вторая вернула пустой список: для неё это просто странное имя.\n\nПравила защиты:\n- пользуйтесь ORM: `User.objects.filter(username=name)` подставляет значения безопасно;\n- в `raw()` и `cursor.execute()` значения передавайте вторым аргументом. Кавычки вокруг `%s` не ставьте;\n- имя колонки или направление сортировки параметром передать нельзя. Сравните его со списком разрешённых;\n- не передавайте словарь от посетителя прямо в `filter(**request.GET.dict())`: он допишет условие вроде `author__password__startswith` и по ответам угадает скрытое поле.\n\nТо же правило работает для команд системы: вместо `os.system(f\"convert {name}\")` используйте `subprocess.run([\"convert\", name])`, где аргументы — список.\n\n## XSS\n**XSS** — чужой JavaScript на вашей странице. Он выполнится у посетителя от его имени: прочитает данные, отправит форму. Самый простой путь — комментарий со `<script>`.\n\nШаблоны Django экранируют текст сами. Смотрите, что меняет `safe`:\n```python\nfrom django.conf import settings\nfrom django.template import Context, Engine\n\nsettings.configure()\ntext = \"<script>alert(1)</script>\"\ntemplate = Engine().from_string(\"{{ text }} | {{ text|safe }}\")\nprint(template.render(Context({\"text\": text})))\n# &lt;script&gt;alert(1)&lt;/script&gt; | <script>alert(1)</script>\n```\nСлева — безвредный текст, справа — работающий скрипт. Фильтр `safe` и функция `mark_safe` означают не «сделай безопасным», а «я ручаюсь, что здесь безопасно». Для текста посетителей они запрещены.\n\nЕсли HTML нужно собрать в коде, берите `format_html`, он экранирует подставленное:\n```python\nfrom django.conf import settings\n\nsettings.configure()\n\nfrom django.utils.html import format_html\n\nprint(format_html(\"<b>{}</b>\", \"<script>\"))   # <b>&lt;script&gt;</b>\n```\nДругие места, о которых забывают:\n- атрибуты без кавычек: `<a title={{ name }}>`. Всегда пишите кавычки;\n- ссылка от посетителя: `href=\"{{ url }}\"` пропустит `javascript:...`. Проверяйте, что адрес начинается с `https://`;\n- данные для скрипта: вместо `var data = \"{{ data }}\"` используйте фильтр `{{ data|json_script:\"data\" }}`;\n- редактор с форматированием. Такой HTML чистят специальной библиотекой со списком разрешённых тегов, например `nh3`.\n\n### Вторая линия: CSP\nЗаголовок **Content-Security-Policy** говорит браузеру, откуда можно брать скрипты. Даже если XSS нашли, чужой скрипт не запустится. С версии 6.0 это встроено в Django:\n```python\nfrom django.utils.csp import CSP\n\n# в MIDDLEWARE добавьте \"django.middleware.csp.ContentSecurityPolicyMiddleware\"\nSECURE_CSP = {\n    \"default-src\": [CSP.SELF],\n    \"script-src\": [CSP.SELF],\n    \"frame-ancestors\": [CSP.NONE],\n}\n```\nОтвет получит заголовок `default-src 'self'; script-src 'self'; frame-ancestors 'none'`. Скрипты прямо в HTML при этом перестанут работать, их переносят в файлы. Чтобы сначала посмотреть на нарушения и ничего не сломать, используйте настройку `SECURE_CSP_REPORT_ONLY`.\n\n## Загрузка файлов\nПосетитель присылает файл — то есть любые данные под любым именем. Имя `cat.png` и заголовок `Content-Type: image/png` написал он сам, верить им нельзя. Чего боимся: огромного файла, страницы со скриптом под видом картинки, программы, которую сервер запустит.\n```python\nimport uuid\nfrom pathlib import Path\n\nfrom django import forms\n\nMAX_SIZE = 2 * 1024 * 1024\n\n\ndef avatar_path(instance, filename):                      # для поля: upload_to=avatar_path\n    return f\"avatars/{uuid.uuid4().hex}{Path(filename).suffix.lower()}\"\n\n\nclass AvatarForm(forms.Form):\n    avatar = forms.ImageField()\n\n    def clean_avatar(self):\n        file = self.cleaned_data[\"avatar\"]\n        if file.size > MAX_SIZE:\n            raise forms.ValidationError(\"Файл больше 2 МБ\")\n        if file.image.format not in {\"JPEG\", \"PNG\", \"WEBP\"}:\n            raise forms.ValidationError(\"Нужен JPEG, PNG или WebP\")\n        return file\n```\n`ImageField` (нужен пакет `Pillow`) открывает картинку и смотрит **содержимое**: текст с именем `cat.png` не пройдёт. Но форматов он знает десятки, поэтому нужные перечисляем сами. Новое случайное имя убирает сразу несколько бед: чужие пути, одинаковые имена, угадывание адреса.\n\nЕщё правила:\n- предел размера ставят и на Nginx, чтобы большой файл не дошёл до Python;\n- папку `MEDIA_ROOT` держат отдельно от кода, ничего из неё не запускают;\n- файлы посетителей лучше раздавать с отдельного домена. Тогда скрипт в присланном SVG или HTML не доберётся до сессий сайта;\n- закрытые файлы отдаёт представление после проверки прав, а не прямая ссылка.\n\n## Доступ и перебор\nСамая частая дыра — не хитрая атака, а забытая проверка. Повторим в одном месте:\n- адрес с номером объекта: ищем только среди своих, `get_object_or_404(Order, pk=pk, owner=request.user)`;\n- изменение и удаление — только `POST`, с CSRF-токеном. Декоратор `csrf_exempt` — почти всегда ошибка;\n- вход ограничивают по числу попыток. Для API — throttling, для сайта — пакет `django-axes`;\n- в админ-панель пускают немногих, с длинными паролями и вторым шагом входа.\n\nЕщё одна привычка — обновления. Выпуски Django с исправлениями (последняя цифра версии) ставят сразу. Известные дыры в установленных пакетах ищет программа `pip-audit`.\n\n> В журнал не пишут пароли, токены и номера карт: журналы читает гораздо больше людей, чем базу.\n\n## Типичные ошибки\n- Запасное значение для секретного ключа в коде.\n- `mark_safe(f\"...{текст посетителя}...\")`.\n- Сразу поставить HSTS на год.\n- Проверять только расширение файла.\n- Запустить `check --deploy` с домашними настройками и успокоиться.\n\n## Итоги\n- `check --deploy` находит опасные настройки: `DEBUG`, ключ, имена, HTTPS.\n- Секреты живут в переменных окружения, утёкший секрет меняют.\n- Значения в SQL передают отдельно от команды, имена колонок — по списку.\n- Шаблоны экранируют сами: не отключайте это через `safe`. CSP — вторая линия защиты.\n- У файла проверяют размер и содержимое, имя придумывают своё.\n- Каждая страница с номером в адресе проверяет владельца.",
  "tasks": [
   {
    "q": "Напишите маленький аналог check --deploy. Проверьте настройки и выведите замечания.\n\nВходные данные:\nВ первой строке — целое число настроек n (от 0 до 20). В каждой из следующих n строк — «ИМЯ=значение» без пробелов вокруг знака «=». Значение ALLOWED_HOSTS — имена через запятую, может быть пустым.\n\nВыходные данные:\nЗамечания строго в таком порядке, каждое с новой строки: «DEBUG: выключите», если DEBUG равно True; «SECRET_KEY: слабый ключ», если ключа нет, он короче 50 знаков или начинается с django-insecure-; «ALLOWED_HOSTS: пусто», если настройки нет или она пустая; «ALLOWED_HOSTS: разрешены все», если среди имён есть *; «SESSION_COOKIE_SECURE: включите», если значение не True. Последняя строка — «замечаний: X».",
    "lang": "python",
    "starter": "",
    "solution": "settings = dict(input().split(\"=\", 1) for _ in range(int(input())))\nissues = []\nif settings.get(\"DEBUG\") == \"True\":\n    issues.append(\"DEBUG: выключите\")\nkey = settings.get(\"SECRET_KEY\", \"\")\nif len(key) < 50 or key.startswith(\"django-insecure-\"):\n    issues.append(\"SECRET_KEY: слабый ключ\")\nhosts = [host for host in settings.get(\"ALLOWED_HOSTS\", \"\").split(\",\") if host]\nif not hosts:\n    issues.append(\"ALLOWED_HOSTS: пусто\")\nelif \"*\" in hosts:\n    issues.append(\"ALLOWED_HOSTS: разрешены все\")\nif settings.get(\"SESSION_COOKIE_SECURE\") != \"True\":\n    issues.append(\"SESSION_COOKIE_SECURE: включите\")\nfor issue in issues:\n    print(issue)\nprint(\"замечаний:\", len(issues))",
    "method": "Отсутствующую настройку считаем небезопасной — так поступает и Django. Настройка DEBUG в самом Django по умолчанию False, поэтому без неё замечания нет. Разделяем строку только по первому знаку «=»: он может встретиться внутри ключа.",
    "tests": [
     {
      "input": "3\nDEBUG=True\nSECRET_KEY=django-insecure-0123456789012345678901234567890123456789abc\nALLOWED_HOSTS=",
      "expected": "DEBUG: выключите\nSECRET_KEY: слабый ключ\nALLOWED_HOSTS: пусто\nSESSION_COOKIE_SECURE: включите\nзамечаний: 4"
     },
     {
      "input": "4\nDEBUG=False\nSECRET_KEY=q=7xk29dmvz0p1w8r5t3y6u4i2o9a7s5d3f1g8h6j4k2l0z9x7c5\nALLOWED_HOSTS=blog.example.com\nSESSION_COOKIE_SECURE=True",
      "expected": "замечаний: 0"
     },
     {
      "input": "3\nSECRET_KEY=changeme\nALLOWED_HOSTS=blog.example.com,*\nSESSION_COOKIE_SECURE=True",
      "expected": "SECRET_KEY: слабый ключ\nALLOWED_HOSTS: разрешены все\nзамечаний: 2"
     }
    ]
   },
   {
    "q": "Исправьте SQL-инъекцию. Функция ищет книги по названию и собирает запрос из текста посетителя. Перепишите её так, чтобы значение передавалось отдельно, или замените запрос на ORM.\n\nЧто нужно написать:\nФункцию search(title), которая безопасно возвращает книги с точным названием title. Таблица называется library_book, модель Book уже импортирована.",
    "lang": "text",
    "starter": "def search(title):\n    sql = f\"SELECT * FROM library_book WHERE title = '{title}'\"\n    return Book.objects.raw(sql)",
    "solution": "def search(title):\n    sql = \"SELECT * FROM library_book WHERE title = %s\"\n    return Book.objects.raw(sql, [title])",
    "method": "Знак %s здесь — место для значения, а не форматирование строки. Команда и данные уходят в базу отдельно, поэтому кавычка в названии остаётся просто кавычкой. Самый короткий вариант — Book.objects.filter(title=title), он защищён так же.",
    "tests": [
     {
      "check": "has(/def\\s+search\\s*\\(\\s*title\\b[^)]*\\)[^:]*:/)",
      "label": "Есть функция search(title)"
     },
     {
      "check": "!/\\bf[\"']|\\.format\\(|[\"']\\s*%\\s*[\\w(]|[\"']\\s*\\+|\\+\\s*[\"']|'%s'|\"%s\"|\\{\\s*title/.test(code)",
      "label": "Текст посетителя не вклеен в команду"
     },
     {
      "check": "has(/\\.raw\\([\\s\\S]*?,\\s*(params\\s*=\\s*)?[\\[(]\\s*title\\s*,?\\s*[\\])]|\\.raw\\([\\s\\S]*?,\\s*(params\\s*=\\s*)?\\{[^}]*:\\s*title\\s*,?\\s*\\}/) || has(/Book\\.objects\\.filter\\(\\s*title(__exact)?\\s*=\\s*title\\s*\\)/)",
      "label": "Значение передано безопасно"
     }
    ]
   },
   {
    "q": "Напишите мини-шаблонизатор с экранированием. Запись {{ имя }} заменяется значением, в котором знаки экранированы: & на &amp;, < на &lt;, > на &gt;, двойная кавычка на &quot;, одинарная на &#x27;. Запись {{ имя|safe }} вставляет значение как есть. Пробелы внутри скобок могут быть или отсутствовать. Неизвестное имя даёт пустую строку.\n\nВходные данные:\nВ первой строке — шаблон. Во второй — целое число переменных n (от 0 до 10). В каждой из следующих n строк — «имя=значение»; имя состоит из латинских букв, значение может содержать любые знаки.\n\nВыходные данные:\nПервая строка — результат. Если в шаблоне есть safe, вторая строка — «проверьте: » и имена переменных с safe через пробел в порядке появления (с повторами).",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom html import escape\n\ntemplate = input()\nvalues = dict(input().split(\"=\", 1) for _ in range(int(input())))\nrisky = []\n\n\ndef replace(match):\n    name, safe = match.groups()\n    value = values.get(name, \"\")\n    if safe:\n        risky.append(name)\n        return value\n    return escape(value)\n\n\nprint(re.sub(r\"\\{\\{\\s*(\\w+)(\\|safe)?\\s*\\}\\}\", replace, template))\nif risky:\n    print(\"проверьте:\", *risky)",
    "method": "Функция escape из модуля html меняет ровно эти пять знаков. Амперсанд важно заменить первым, иначе испортятся уже готовые замены, — библиотека об этом помнит. Экранирование происходит один раз, при выводе, а в базе хранится исходный текст.",
    "tests": [
     {
      "input": "<p>{{ name }}</p>\n1\nname=<script>alert('hi')</script>",
      "expected": "<p>&lt;script&gt;alert(&#x27;hi&#x27;)&lt;/script&gt;</p>"
     },
     {
      "input": "<b>{{title}}</b>{{ body|safe }}{{ other }}\n2\ntitle=Tom & \"Jerry\"\nbody=<i>ok</i>",
      "expected": "<b>Tom &amp; &quot;Jerry&quot;</b><i>ok</i>\nпроверьте: body"
     },
     {
      "input": "{{ a }} {{ b|safe }} {{ b|safe }}\n1\nb=x=1",
      "expected": " x=1 x=1\nпроверьте: b b"
     }
    ]
   },
   {
    "q": "Напишите кусок настроек для рабочего сервера.\n\nЧто нужно написать:\nСтроки settings.py: 1) секретный ключ из обязательной переменной окружения DJANGO_SECRET_KEY без запасного значения; 2) DEBUG выключен; 3) перенаправление на HTTPS, cookie сессии и CSRF только по HTTPS; 4) HSTS на один час.",
    "lang": "text",
    "starter": "import os",
    "solution": "import os\n\nSECRET_KEY = os.environ[\"DJANGO_SECRET_KEY\"]\nDEBUG = False\nSECURE_SSL_REDIRECT = True\nSESSION_COOKIE_SECURE = True\nCSRF_COOKIE_SECURE = True\nSECURE_HSTS_SECONDS = 3600",
    "method": "Квадратные скобки заставят программу упасть при запуске, если ключ забыли. Это лучше, чем работать с известным всем ключом. Срок HSTS начинаем с малого: браузеры запомнят его, и досрочно отменить обещание нельзя.",
    "tests": [
     {
      "check": "has(/^SECRET_KEY\\s*=\\s*(os\\.)?(environ\\[\\s*[\"']DJANGO_SECRET_KEY[\"']\\s*\\]|environ\\.__getitem__\\(\\s*[\"']DJANGO_SECRET_KEY[\"']\\s*\\))\\s*(#.*)?$/m) && has(/^DEBUG\\s*=\\s*False\\s*(#.*)?$/m)",
      "label": "Ключ из обязательной переменной, DEBUG выключен"
     },
     {
      "check": "has(/^SECURE_SSL_REDIRECT\\s*=\\s*True\\s*(#.*)?$/m) && has(/^SESSION_COOKIE_SECURE\\s*=\\s*True\\s*(#.*)?$/m) && has(/^CSRF_COOKIE_SECURE\\s*=\\s*True\\s*(#.*)?$/m)",
      "label": "HTTPS и защищённые cookie"
     },
     {
      "check": "has(/^SECURE_HSTS_SECONDS\\s*=\\s*(3600|3_600|60\\s*\\*\\s*60)\\s*(#.*)?$/m)",
      "label": "HSTS на один час"
     }
    ]
   },
   {
    "q": "Проверьте заголовок Host по списку ALLOWED_HOSTS. Правила: обычное имя должно совпасть полностью; имя с точкой впереди подходит к самому домену и ко всем его поддоменам; знак * подходит ко всему. Регистр букв не важен, номер порта после двоеточия отбрасывается, точка в самом конце имени хоста — тоже.\n\nВходные данные:\nВ первой строке — список ALLOWED_HOSTS через пробел (от 1 до 10). Во второй — целое число запросов n (от 1 до 30). В каждой из следующих n строк — значение Host.\n\nВыходные данные:\nДля каждого запроса — «200» или «400».",
    "lang": "python",
    "starter": "",
    "solution": "allowed = input().lower().split()\n\n\ndef is_allowed(host):\n    host = host.lower().split(\":\")[0].removesuffix(\".\")\n    for pattern in allowed:\n        if pattern == \"*\" or pattern == host:\n            return True\n        if pattern.startswith(\".\") and (host == pattern[1:] or host.endswith(pattern)):\n            return True\n    return False\n\n\nfor _ in range(int(input())):\n    print(200 if is_allowed(input().strip()) else 400)",
    "method": "Проверка endswith(\".example.org\") вместе с точкой важна: без неё подошёл бы чужой сайт evilexample.org. Похожие ошибки часто встречаются и в проверке ссылок для перенаправления.",
    "tests": [
     {
      "input": "blog.example.com .example.org\n5\nblog.example.com\nBLOG.example.com:8000\nwww.blog.example.com\nexample.org\nevilexample.org",
      "expected": "200\n200\n400\n200\n400"
     },
     {
      "input": ".shop.ru\n3\na.b.shop.ru\nshop.ru.\nshop.ru.evil.com",
      "expected": "200\n200\n400"
     },
     {
      "input": "*\n1\nanything.test",
      "expected": "200"
     }
    ]
   },
   {
    "q": "Проверьте загруженные картинки по первым байтам. Сигнатуры: PNG начинается с байтов 89504e47, JPEG — с ffd8ff, GIF — с 47494638. Разрешены только PNG и JPEG размером не больше 2 МБ (2097152 байта).\n\nВходные данные:\nВ первой строке — целое число файлов n (от 1 до 30). В каждой из следующих n строк — имя файла (без пробелов), размер в байтах и первые байты в шестнадцатеричном виде через пробел.\n\nВыходные данные:\nДля каждого файла — первая подходящая строка: «имя: слишком большой»; «имя: это не картинка», если сигнатура неизвестна; «имя: формат GIF запрещён»; «имя: расширение не совпадает», если расширение не подходит к содержимому (для PNG — png, для JPEG — jpg или jpeg, регистр не важен); «имя: принят как номер.расширение», где номер — порядковый номер принятого файла с 1, а расширение — png или jpg.",
    "lang": "python",
    "starter": "",
    "solution": "SIGNATURES = {\"89504e47\": \"PNG\", \"ffd8ff\": \"JPEG\", \"47494638\": \"GIF\"}\nEXTENSIONS = {\"PNG\": (\"png\",), \"JPEG\": (\"jpg\", \"jpeg\")}\naccepted = 0\n\n\ndef check(name, size, head):\n    global accepted\n    if size > 2 * 1024 * 1024:\n        return \"слишком большой\"\n    kind = None\n    for start, title in SIGNATURES.items():\n        if head.lower().startswith(start):\n            kind = title\n    if kind is None:\n        return \"это не картинка\"\n    if kind == \"GIF\":\n        return \"формат GIF запрещён\"\n    if name.rpartition(\".\")[2].lower() not in EXTENSIONS[kind]:\n        return \"расширение не совпадает\"\n    accepted += 1\n    return f\"принят как {accepted}.{EXTENSIONS[kind][0]}\"\n\n\nfor _ in range(int(input())):\n    name, size, head = input().split()\n    print(f\"{name}: {check(name, int(size), head)}\")",
    "method": "Имя файла придумал посетитель, поэтому решает содержимое. Размер проверяем раньше всего: незачем разбирать огромный файл. Сохраняем под своим именем, так пути вида ../../ просто исчезают. Сигнатура — лишь первый шаг, в Django картинку целиком проверит ImageField.",
    "tests": [
     {
      "input": "4\ncat.PNG 1000 89504e470d0a\n../../dog.jpeg 2097152 FFD8FFE000\npage.png 500 3c73637269\nbig.png 2097153 89504e47",
      "expected": "cat.PNG: принят как 1.png\n../../dog.jpeg: принят как 2.jpg\npage.png: это не картинка\nbig.png: слишком большой"
     },
     {
      "input": "2\nfun.gif 10 4749463839\nphoto.png 10 ffd8ffe1",
      "expected": "fun.gif: формат GIF запрещён\nphoto.png: расширение не совпадает"
     },
     {
      "input": "1\npng 5 89504e47",
      "expected": "png: принят как 1.png"
     }
    ]
   },
   {
    "q": "Найдите секреты в коде перед отправкой в Git. Подозрительная строка — присваивание «ИМЯ = \"значение\"», где в имени есть SECRET, PASSWORD, TOKEN или KEY (в любом регистре), а справа стоит непустая строка в одинарных или двойных кавычках. Чтение из окружения подозрительным не считается. Строки, которые начинаются с #, тоже проверяются.\n\nВходные данные:\nВ первой строке — целое число строк кода n (от 1 до 100). Далее n строк кода. Пробелы вокруг знака «=» могут быть или отсутствовать. Имя состоит из букв, цифр и знаков подчёркивания.\n\nВыходные данные:\nДля каждой подозрительной строки: «строка N: ИМЯ = » и значение, в котором показаны только первые 2 знака, а остальные заменены на ***. Значение короче 6 знаков скрывается целиком: «***». Если находок нет — «чисто».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\npattern = re.compile(r\"\"\"^\\s*#?\\s*(\\w*(?:SECRET|PASSWORD|TOKEN|KEY)\\w*)\\s*=\\s*([\"'])(.+?)\\2\"\"\", re.I)\nfound = False\nfor number in range(1, int(input()) + 1):\n    match = pattern.match(input())\n    if match:\n        found = True\n        name, _quote, value = match.groups()\n        shown = value[:2] + \"***\" if len(value) >= 6 else \"***\"\n        print(f\"строка {number}: {name} = {shown}\")\nif not found:\n    print(\"чисто\")",
    "method": "Закомментированный пароль утекает так же, как живой, поэтому знак # не спасает. В отчёт не пишем секрет целиком: отчёт сам может попасть в журнал. Настоящие программы вроде gitleaks знают сотни видов ключей, их ставят в проверку перед коммитом.",
    "tests": [
     {
      "input": "4\nSECRET_KEY = \"q8w7e6r5t4\"\nDEBUG = \"False\"\n# db_password='12345'\nTOKEN = os.environ[\"API_TOKEN\"]",
      "expected": "строка 1: SECRET_KEY = q8***\nстрока 3: db_password = ***"
     },
     {
      "input": "2\nSECRET_KEY = os.environ[\"DJANGO_SECRET_KEY\"]\nPASSWORD = \"\"",
      "expected": "чисто"
     },
     {
      "input": "2\nx = 1\npayment_token = 'live_9f8e7d'",
      "expected": "строка 2: payment_token = li***"
     }
    ]
   },
   {
    "q": "Исправьте опасное представление. Сейчас любой посетитель может удалить чужой заказ, открыв ссылку.\n\nЧто нужно написать:\nФункцию delete_order(request, pk), которая доступна только вошедшим, принимает только POST, ищет заказ среди заказов текущего пользователя (поле owner) и отвечает 404, если не нашла. После удаления — перенаправление на адрес shop:order_list. Нужные импорты уже сделаны: login_required, require_POST, get_object_or_404, redirect.",
    "lang": "text",
    "starter": "def delete_order(request, pk):\n    order = Order.objects.get(pk=pk)\n    order.delete()\n    return redirect(\"shop:order_list\")",
    "solution": "@login_required\n@require_POST\ndef delete_order(request, pk):\n    order = get_object_or_404(Order, pk=pk, owner=request.user)\n    order.delete()\n    return redirect(\"shop:order_list\")",
    "method": "Здесь было три ошибки: гость, чужой заказ и удаление по GET. Последнюю легко недооценить: картинка с таким адресом на чужом сайте удалила бы заказ сама. Поиск сразу по двум условиям отвечает 404 и не выдаёт, что заказ существует.",
    "tests": [
     {
      "check": "has(/@login_required\\b[^\\n]*\\n([^\\n]*\\n)*def\\s+delete_order/) && (has(/@require_POST\\b/) || has(/@require_http_methods\\(\\s*\\[\\s*[\"']POST[\"']\\s*\\]\\s*\\)/))",
      "label": "Только для вошедших и только POST"
     },
     {
      "check": "has(/get_object_or_404\\((?=[^\\n]*\\bOrder\\b)(?=[^\\n]*(pk|id)\\s*=\\s*pk)(?=[^\\n]*owner\\s*=\\s*request\\.user)/) || has(/get_object_or_404\\(\\s*request\\.user\\.\\w+(\\.all\\(\\))?\\s*,\\s*(pk|id)\\s*=\\s*pk\\s*\\)/)",
      "label": "Заказ ищется среди своих, иначе 404"
     },
     {
      "check": "has(/order\\.delete\\(\\s*\\)[\\s\\S]*redirect\\(\\s*[\"']shop:order_list[\"']\\s*\\)/) && !has(/csrf_exempt|Order\\.objects\\.get\\(/)",
      "label": "Удаление и перенаправление на месте"
     }
    ]
   },
   {
    "q": "Ограничьте перебор паролей. После k неудачных попыток подряд для пары «имя и адрес» вход закрывается на t секунд с момента последней неудачи. Пока вход закрыт, попытка отклоняется, даже если пароль верный, и не продлевает срок. После срока счётчик начинается с нуля. Удачный вход тоже обнуляет счётчик.\n\nВходные данные:\nВ первой строке — числа k (от 1 до 10) и t (от 1 до 3600) через пробел. Во второй — целое число попыток n (от 1 до 100). В каждой из следующих n строк — время в секундах (целое, не убывает), имя, IP-адрес и результат проверки пароля: ok или bad.\n\nВыходные данные:\nДля каждой попытки: «вход», «ошибка» или «закрыто: X с», где X — сколько секунд осталось. Вход закрыт, пока текущее время меньше момента открытия.",
    "lang": "python",
    "starter": "",
    "solution": "limit, lock = map(int, input().split())\nfails = {}\nopens_at = {}\nfor _ in range(int(input())):\n    time, name, ip, result = input().split()\n    time = int(time)\n    key = (name, ip)\n    if time < opens_at.get(key, 0):\n        print(f\"закрыто: {opens_at[key] - time} с\")\n        continue\n    if result == \"ok\":\n        fails[key] = 0\n        print(\"вход\")\n        continue\n    fails[key] = fails.get(key, 0) + 1\n    if fails[key] == limit:\n        opens_at[key] = time + lock\n        fails[key] = 0\n    print(\"ошибка\")",
    "method": "Если закрывать вход только по имени, посторонний сможет нарочно не пускать хозяина. Если только по адресу — пострадает целый офис с одним IP. Пара «имя и адрес» — разумная середина. На сервере счётчик хранят в общем кеше, как вы видели в уроке про Redis.",
    "tests": [
     {
      "input": "2 60\n6\n0 anna 10.0.0.1 bad\n5 anna 10.0.0.1 bad\n10 anna 10.0.0.1 ok\n11 anna 10.0.0.2 ok\n65 anna 10.0.0.1 bad\n66 anna 10.0.0.1 ok",
      "expected": "ошибка\nошибка\nзакрыто: 55 с\nвход\nошибка\nвход"
     },
     {
      "input": "1 10\n3\n1 bob 1.1.1.1 bad\n1 bob 1.1.1.1 bad\n11 bob 1.1.1.1 ok",
      "expected": "ошибка\nзакрыто: 10 с\nвход"
     },
     {
      "input": "3 100\n5\n0 ira 2.2.2.2 bad\n1 ira 2.2.2.2 bad\n2 ira 2.2.2.2 ok\n3 ira 2.2.2.2 bad\n4 ira 2.2.2.2 ok",
      "expected": "ошибка\nошибка\nвход\nошибка\nвход"
     }
    ]
   },
   {
    "q": "Смоделируйте замену SECRET_KEY. Подпись значения — первые 8 знаков HMAC-SHA256 в шестнадцатеричном виде: hmac.new(ключ, значение, \"sha256\").hexdigest(), где ключ и значение переведены в байты методом encode(). Подписывают всегда текущим ключом, а проверяют сначала текущим, затем старыми.\n\nВходные данные:\nВ первой строке — первый ключ. Во второй — целое число команд n (от 1 до 30). Каждая команда — одна строка: «sign значение», «check значение подпись», «rotate ключ» (новый ключ становится текущим, прежний — старым) или «forget» (забыть все старые ключи). Вместо подписи в check может стоять знак «@»: это подпись из последней команды sign. Слова без пробелов.\n\nВыходные данные:\nДля check: «верно», если подпись сделана текущим ключом; «верно, старый ключ», если одним из старых; иначе «подделка». Для остальных команд ничего не выводите.",
    "lang": "python",
    "starter": "",
    "solution": "import hmac\n\n\ndef signature(key, value):\n    return hmac.new(key.encode(), value.encode(), \"sha256\").hexdigest()[:8]\n\n\ncurrent = input()\nfallbacks = []\nlast = \"\"\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"sign\":\n        last = signature(current, args[0])\n    elif command == \"rotate\":\n        fallbacks.insert(0, current)\n        current = args[0]\n    elif command == \"forget\":\n        fallbacks.clear()\n    else:\n        value, given = args\n        given = last if given == \"@\" else given\n        if hmac.compare_digest(signature(current, value).encode(), given.encode()):\n            print(\"верно\")\n        elif any(hmac.compare_digest(signature(key, value).encode(), given.encode()) for key in fallbacks):\n            print(\"верно, старый ключ\")\n        else:\n            print(\"подделка\")",
    "method": "Так работает SECRET_KEY_FALLBACKS: старые сессии живут, пока прежний ключ в списке. Функция compare_digest сравнивает строки за одинаковое время, поэтому по скорости ответа подпись не угадать. После настоящей утечки старый ключ оставлять нельзя: им уже могут подписывать чужие.",
    "tests": [
     {
      "input": "old-key\n6\nsign user=5\ncheck user=5 @\nrotate new-key\ncheck user=5 @\nforget\ncheck user=5 @",
      "expected": "верно\nверно, старый ключ\nподделка"
     },
     {
      "input": "k1\n3\nsign user=5\ncheck user=1 @\ncheck user=5 00000000",
      "expected": "подделка\nподделка"
     },
     {
      "input": "a\n6\nsign x\nrotate b\nrotate c\ncheck x @\nsign x\ncheck x @",
      "expected": "верно, старый ключ\nверно"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем опасен `DEBUG = True` на рабочем сервере?",
    "o": [
     "Сайт перестаёт работать по HTTPS",
     "Ошибка показывает код и настройки",
     "Пароли начинают храниться открытым текстом",
     "Отключается проверка CSRF-токена"
    ],
    "a": 1,
    "e": "Взломщик узнаёт устройство сайта, просто вызвав ошибку."
   },
   {
    "q": "Что делает `python manage.py check --deploy`?",
    "o": [
     "Отправляет проект на сервер",
     "Ищет SQL-инъекции в коде представлений",
     "Проверяет настройки на опасные значения",
     "Запускает тесты с настройками сервера"
    ],
    "a": 2,
    "e": "Команда смотрит только настройки, ошибки в вашем коде она не найдёт."
   },
   {
    "q": "Ключ оплаты попал в Git, коммит уже отправлен. Что сделать в первую очередь?",
    "o": [
     "Удалить строку с ключом и сделать новый коммит",
     "Добавить файл в `.gitignore`",
     "Сделать репозиторий закрытым",
     "Выпустить новый ключ, отозвать старый"
    ],
    "a": 3,
    "e": "Ключ остался в истории, его могли скопировать. Помогает только замена."
   },
   {
    "q": "Какой вызов защищён от SQL-инъекции?",
    "o": [
     "`Book.objects.raw(\"... WHERE title = '%s'\" % title)`",
     "`Book.objects.raw(\"... WHERE title = %s\", [title])`",
     "`Book.objects.raw(f\"... WHERE title = '{title}'\")`",
     "`Book.objects.raw(\"... WHERE title = '\" + title + \"'\")`"
    ],
    "a": 1,
    "e": "Только в первом случае значение уходит отдельно от команды."
   },
   {
    "q": "Что на самом деле означает фильтр `safe`?",
    "o": [
     "Убрать из текста опасные теги",
     "Экранировать текст дважды",
     "Вывести текст как есть, без экранирования",
     "Разрешить только теги `b` и `i`"
    ],
    "a": 2,
    "e": "Вы ручаетесь за безопасность текста. Для данных посетителей так делать нельзя."
   },
   {
    "q": "Почему HSTS не включают сразу на год?",
    "o": [
     "Браузеры не принимают срок больше месяца",
     "Django замедлит каждый ответ сайта",
     "При поломке HTTPS отменить его будет нельзя",
     "Первый год cookie не будут работать"
    ],
    "a": 2,
    "e": "Браузер запоминает обещание на весь срок. Начинают с часа."
   },
   {
    "q": "После установки Nginx сайт бесконечно перенаправляет на HTTPS. Чего не хватает?",
    "o": [
     "`SECURE_HSTS_PRELOAD`",
     "`SECURE_PROXY_SSL_HEADER`",
     "`SESSION_COOKIE_SECURE`",
     "`CSRF_TRUSTED_ORIGINS`"
    ],
    "a": 1,
    "e": "Django видит внутренний http и не знает, что снаружи уже https."
   },
   {
    "q": "Посетитель загрузил файл `cat.png`, внутри которого HTML со скриптом. Что его остановит?",
    "o": [
     "Проверка расширения файла",
     "Проверка присланного `Content-Type`",
     "Проверка содержимого файла",
     "Перевод имени в нижний регистр"
    ],
    "a": 2,
    "e": "Имя и тип присылает сам посетитель. Верить можно только содержимому."
   },
   {
    "q": "Почему `ALLOWED_HOSTS = [\"*\"]` опасно?",
    "o": [
     "База данных станет открыта для входа из интернета",
     "Любой сайт сможет показать вас в рамке",
     "Посетители смогут войти без пароля",
     "В письмо о сбросе пароля попадёт чужой адрес"
    ],
    "a": 3,
    "e": "Ссылки строятся из заголовка Host, а его легко подделать."
   },
   {
    "q": "Что даёт заголовок Content-Security-Policy?",
    "o": [
     "Шифрует данные между браузером и сервером",
     "Не даёт браузеру запускать чужие скрипты",
     "Экранирует текст в шаблонах вместо Django",
     "Проверяет пароль на утечки"
    ],
    "a": 1,
    "e": "Это вторая линия: она помогает, даже если в коде нашлась XSS."
   }
  ]
 },
 {
  "id": "dj-5-2",
  "body": "## От компьютера до сервера\n`runserver` удобен дома, но для интернета не годится: он не рассчитан на нагрузку и не проверялся на безопасность, о чём сам предупреждает при запуске. На сервере работает цепочка программ, где у каждой своя роль:\n```text\nбраузер → Nginx (HTTPS, статика) → Gunicorn (запускает Django) → Django → PostgreSQL\n```\nВ уроке соберём эту цепочку по частям для проекта `blog`, который лежит в папке `/srv/blog` на сервере с Linux. Затем упакуем то же самое в Docker и научимся обновлять сайт без остановки.\n\n### Что подготовить\n- файл `requirements.txt` с точными версиями: `python -m pip freeze > requirements.txt`. Иначе сервер поставит другие версии, чем у вас;\n- настройки из переменных окружения, как в прошлом уроке: ключ, `DEBUG`, имена, база;\n- пройденные тесты и `check --deploy`.\n\n## PostgreSQL\nSQLite — один файл, и писать в него одновременно может только один процесс. На сервере процессов много, поэтому берут PostgreSQL. Он работает отдельной программой, как вы видели в курсе по базам данных. Ставим драйвер `python -m pip install \"psycopg[binary]\"` и меняем настройку:\n```python\n# config/settings.py\nimport os\n\nDATABASES = {\n    \"default\": {\n        \"ENGINE\": \"django.db.backends.postgresql\",\n        \"NAME\": os.environ[\"DB_NAME\"],\n        \"USER\": os.environ[\"DB_USER\"],\n        \"PASSWORD\": os.environ[\"DB_PASSWORD\"],\n        \"HOST\": os.environ.get(\"DB_HOST\", \"127.0.0.1\"),\n        \"PORT\": os.environ.get(\"DB_PORT\", \"5432\"),\n        \"CONN_MAX_AGE\": 60,\n        \"CONN_HEALTH_CHECKS\": True,\n    }\n}\n```\nКод моделей и запросов не меняется — в этом сила ORM. Новые параметры:\n- `CONN_MAX_AGE` — держать соединение с базой открытым до 60 секунд, а не открывать заново на каждый запрос;\n- `CONN_HEALTH_CHECKS` — перед использованием старого соединения проверить, что оно живо.\n\nПользователь базы для сайта должен быть обычным, а не администратором `postgres`. И сразу настройте резервные копии: `pg_dump -Fc blog > blog.dump` по расписанию, с хранением **на другом** сервере. Копия, которую ни разу не пробовали восстановить, не считается.\n\nЛучше и дома работать с PostgreSQL: некоторые вещи ведут себя иначе. Например, поиск `icontains` без учёта регистра для русских букв в SQLite не работает, а в PostgreSQL с обычной русской или универсальной локалью работает.\n\n## Gunicorn и ASGI\nNginx не умеет выполнять Python. Посредник между ним и Django — **сервер приложений**. Договорённость, как они общаются, называется **WSGI**, и `startproject` уже создал файл `config/wsgi.py`. Самый привычный сервер — **Gunicorn**:\n```bash\npython -m pip install gunicorn\ngunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3\n# [INFO] Starting gunicorn 27.0.1\n# [INFO] Listening at: http://127.0.0.1:8000 (29684)\n# [INFO] Using worker: sync\n# [INFO] Booting worker with pid: 29686\n# [INFO] Booting worker with pid: 29687\n# [INFO] Booting worker with pid: 29688\n```\nАдрес `config.wsgi:application` читается так: модуль `config/wsgi.py`, переменная `application`.\n\n**Работник** (worker) — отдельный процесс с копией Django. Обычный работник обслуживает один запрос за раз. Начинают с числа «ядра × 2 + 1» и смотрят на память: каждый работник занимает её отдельно. Если страницы в основном ждут базу, добавьте потоки: `--threads 4`.\n\nАдрес `127.0.0.1` означает, что достучаться до Gunicorn можно только с самого сервера. Снаружи запросы примет Nginx.\n\n### Когда нужен ASGI\n**ASGI** — договорённость для асинхронного кода, файл `config/asgi.py`. Она нужна, если у вас `async def` представления с долгим ожиданием, WebSocket или потоковые ответы. Тогда запускают Uvicorn, знакомый по FastAPI:\n```bash\nuvicorn config.asgi:application --host 127.0.0.1 --port 8000 --workers 3\n```\nЕсли всё это не используется, оставайтесь на WSGI: он проще.\n\n### Чтобы сайт поднимался сам\nЗакрыли терминал — программа остановилась. За постоянными программами в Linux следит **systemd**. Опишем ему сайт в файле `/etc/systemd/system/blog.service`:\n```ini\n[Unit]\nDescription=Blog (Django, Gunicorn)\nAfter=network.target\n\n[Service]\nUser=blog\nWorkingDirectory=/srv/blog\nEnvironmentFile=/etc/blog.env\nExecStart=/srv/blog/.venv/bin/gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3\nExecReload=/bin/kill -HUP $MAINPID\nRestart=always\n\n[Install]\nWantedBy=multi-user.target\n```\n- `User=blog` — отдельный пользователь без лишних прав, не `root`;\n- `EnvironmentFile` — файл с переменными, который читает только администратор;\n- `Restart=always` — поднять после падения.\n\n```bash\nsudo systemctl enable --now blog      # запустить сейчас и при каждом включении сервера\nsudo systemctl status blog            # работает ли\njournalctl -u blog -n 50              # последние 50 строк журнала\n```\n\n## collectstatic\nПри `DEBUG = False` Django **не раздаёт** файлы CSS и JavaScript: сайт внезапно открывается без оформления. Раздавать файлы — работа Nginx, он делает это в разы быстрее. Но статика разбросана по приложениям, в том числе внутри админ-панели. Её собирают в одну папку:\n```python\n# config/settings.py\nSTATIC_URL = \"/static/\"\nSTATIC_ROOT = BASE_DIR / \"staticfiles\"\nSTORAGES = {\n    \"default\": {\"BACKEND\": \"django.core.files.storage.FileSystemStorage\"},\n    \"staticfiles\": {\"BACKEND\": \"django.contrib.staticfiles.storage.ManifestStaticFilesStorage\"},\n}\n```\n```bash\npython manage.py collectstatic --noinput\n# 157 static files copied to '/srv/blog/staticfiles', 157 post-processed.\n```\nФлаг `--noinput` отключает вопрос «вы уверены?»: при автоматической установке ответить некому.\n\n`ManifestStaticFilesStorage` добавляет к имени отпечаток содержимого: `base.css` превращается в `base.6398cd16ee3d.css`, а тег `{% static %}` сам подставляет новое имя. Поэтому браузеру можно разрешить хранить файл хоть год: изменится содержимое — изменится и имя.\n\nПапку `staticfiles` не кладут в Git и не правят руками. Если в шаблоне указан файл, которого нет, с этим хранилищем страница упадёт с ошибкой 500 — это обнаружит опечатку сразу.\n\nНе путайте: `STATIC_ROOT` — файлы проекта, `MEDIA_ROOT` — загрузки посетителей. Вторые в резервную копию входят обязательно.\n\n## Nginx\n**Nginx** принимает запросы из интернета: расшифровывает HTTPS, сам отдаёт файлы, остальное передаёт Gunicorn. Такую роль называют обратным прокси. Файл `/etc/nginx/sites-available/blog`:\n```nginx\nserver {\n    listen 80;\n    server_name blog.example.com;\n    return 301 https://$host$request_uri;\n}\n\nserver {\n    listen 443 ssl;\n    server_name blog.example.com;\n    ssl_certificate /etc/letsencrypt/live/blog.example.com/fullchain.pem;\n    ssl_certificate_key /etc/letsencrypt/live/blog.example.com/privkey.pem;\n    client_max_body_size 5m;\n\n    location /static/ {\n        alias /srv/blog/staticfiles/;\n        expires 1y;\n    }\n\n    location /media/ {\n        alias /srv/blog/media/;\n    }\n\n    location / {\n        proxy_pass http://127.0.0.1:8000;\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n}\n```\n- первый блок отправляет всех с HTTP на HTTPS;\n- `location` выбирает правило по началу адреса, побеждает самое длинное совпадение;\n- `alias` заменяет начало адреса на папку. Косая черта в конце нужна с обеих сторон;\n- `Host` передаёт настоящее имя сайта, иначе Django увидит `127.0.0.1:8000` и ответит `400` из-за `ALLOWED_HOSTS`;\n- `X-Forwarded-Proto` говорит, что снаружи был HTTPS. Его читает настройка `SECURE_PROXY_SSL_HEADER`.\n\n```bash\nsudo ln -s /etc/nginx/sites-available/blog /etc/nginx/sites-enabled/\nsudo nginx -t                       # проверить файл, ничего не меняя\nsudo systemctl reload nginx         # применить без остановки\n```\nБесплатный сертификат выдаёт Let's Encrypt, его получает и продлевает программа `certbot`.\n\nСамый частый ответ при поломках — `502 Bad Gateway`. Он означает: Nginx жив, а Gunicorn не отвечает. Смотрите `journalctl -u blog`.\n\n## Docker\nУстановка по шагам зависит от системы на сервере: там другая версия Python, здесь не хватает библиотеки. **Docker** упаковывает программу вместе со всем её окружением в **образ**. Из образа запускают **контейнер** — отдельный процесс, который везде ведёт себя одинаково. Подробно это разбирает следующий курс, здесь — готовый пример с пояснениями.\n\nРецепт образа лежит в файле `Dockerfile`:\n```dockerfile\nFROM python:3.13-slim\nENV PYTHONUNBUFFERED=1\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN DJANGO_SECRET_KEY=build DB_NAME=x DB_USER=x DB_PASSWORD=x python manage.py collectstatic --noinput\nRUN useradd --no-create-home app\nUSER app\nCMD [\"gunicorn\", \"config.wsgi:application\", \"--bind\", \"0.0.0.0:8000\", \"--workers\", \"3\"]\n```\n- `FROM` — за основу берём готовый образ с Python;\n- `COPY` — копирует файлы внутрь, `RUN` — выполняет команду во время сборки. Список пакетов копируем отдельно и раньше кода: пока он не изменился, пакеты не ставятся заново;\n- для `collectstatic` даём временные значения: к базе эта команда не обращается, а настройки без переменных не загрузятся;\n- `USER app` — программа работает без прав администратора;\n- `CMD` — что запустить. Адрес `0.0.0.0` нужен, чтобы в контейнер можно было попасть снаружи.\n\nРядом создайте `.dockerignore` со строками `.env`, `.git`, `.venv`: иначе секреты окажутся внутри образа.\n\nСайту нужны ещё база и общая сеть. Несколько контейнеров описывают в `compose.yaml`:\n```yaml\nservices:\n  web:\n    build: .\n    env_file: .env\n    environment:\n      DB_HOST: db\n    ports:\n      - \"127.0.0.1:8000:8000\"\n    depends_on:\n      db:\n        condition: service_healthy\n  db:\n    image: postgres:17\n    environment:\n      POSTGRES_DB: ${DB_NAME}\n      POSTGRES_USER: ${DB_USER}\n      POSTGRES_PASSWORD: ${DB_PASSWORD}\n    volumes:\n      - dbdata:/var/lib/postgresql/data\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U ${DB_USER} -d ${DB_NAME}\"]\n      interval: 5s\n      retries: 10\nvolumes:\n  dbdata:\n```\nИмя службы `db` работает как адрес базы. Данные лежат в **томе** `dbdata`: без него база исчезла бы вместе с контейнером. Проверка `healthcheck` заставляет сайт дождаться готовой базы.\n```bash\ndocker compose build\ndocker compose run --rm web python manage.py migrate    # один раз на выпуск, отдельной командой\ndocker compose up -d                                    # запустить в фоне\n```\nМиграции не прячут в `CMD`: если контейнеров три, они запустят их одновременно.\n\nСтатику в контейнере часто отдаёт сам Django через пакет `whitenoise`: его слой `whitenoise.middleware.WhiteNoiseMiddleware` ставят в `MIDDLEWARE` сразу после `SecurityMiddleware`.\n\n## Порядок выпуска\nКаждое обновление — одни и те же шаги:\n```bash\ngit pull\npython -m pip install -r requirements.txt\npython manage.py migrate\npython manage.py collectstatic --noinput\nsudo systemctl reload blog\n```\nКоманда `reload` посылает Gunicorn сигнал HUP: он запускает новых работников, а старые сначала заканчивают свои запросы. Посетители ничего не замечают. Шаги записывают в скрипт, а позже поручают системе автоматической сборки.\n\nДобавьте в проект простую страницу `/health/`, которая отвечает 200. По ней скрипт и наблюдение поймут, что новая версия жива.\n\n## Миграции без простоя\nВо время выпуска несколько секунд рядом работают **старый код и новая база**. Отсюда правило: после миграции старый код должен продолжать работать.\n\nЧто ломается:\n- удалили колонку — старый код ещё читает её и падает;\n- переименовали поле — для базы это то же, что удалить и создать;\n- добавили обязательное поле. Посмотрим, что делает Django:\n\n```bash\npython manage.py sqlmigrate blog 0002\n# ALTER TABLE \"blog_post\" ADD COLUMN \"views\" integer DEFAULT 0 NOT NULL;\n# ALTER TABLE \"blog_post\" ALTER COLUMN \"views\" DROP DEFAULT;\n```\nЗначение по умолчанию тут же убрано: Django подставляет `default` сам, в Python. Старый код про поле не знает, база получит запись без `views` и откажет. Помогает `db_default` (Django 5.0 и новее): значение остаётся в самой базе.\n```python\nfrom django.db import models\n\n\nclass Post(models.Model):\n    views = models.IntegerField(default=0, db_default=0)\n```\nОпасное изменение делят на несколько выпусков — приём «расширить, перенести, убрать». Переименуем `title` в `name`:\n- выпуск 1: добавить поле `name`, которое может быть пустым. Код пишет в оба поля, читает старое;\n- перенос: скопировать старые значения порциями, отдельной командой;\n- выпуск 2: код читает и пишет только `name`;\n- выпуск 3: удалить `title`.\n\nЕщё две опасности на больших таблицах. Обычное создание индекса в PostgreSQL не даёт писать в таблицу, пока индекс не готов. Операция `AddIndexConcurrently` из `django.contrib.postgres.operations` строит его без остановки, но в классе миграции нужно указать `atomic = False`. А перенос миллионов строк одной командой надолго займёт таблицу, поэтому работают порциями по тысяче.\n\n> Перед миграцией на сервере всегда читайте sqlmigrate и делайте копию базы.\n\n## Типичные ошибки\n- Открыть `runserver` в интернет.\n- Забыть `collectstatic` и удивиться странице без стилей.\n- Забыть `proxy_set_header Host` и получить 400 на каждый запрос.\n- Запустить сайт от `root`.\n- Удалить поле в том же выпуске, где его перестали использовать.\n\n## Итоги\n- Nginx принимает HTTPS и раздаёт файлы, Gunicorn запускает Django, данные хранит PostgreSQL.\n- WSGI — обычный выбор, ASGI — для асинхронного кода.\n- `collectstatic` собирает статику, отпечаток в имени решает проблему старого кеша.\n- systemd или Docker следят, чтобы сайт работал постоянно.\n- Выпуск — один и тот же набор шагов: пакеты, миграции, статика, перезапуск, проверка.\n- После миграции старый код обязан работать: сначала расширяем, потом убираем.",
  "tasks": [
   {
    "q": "Посчитайте число работников Gunicorn. По процессору подходит «ядра × 2 + 1». Но каждый работник занимает память, а часть памяти нужно оставить системе и базе. Берём меньшее из двух чисел.\n\nВходные данные:\nВ первой строке — три целых числа через пробел: число ядер (от 1 до 64), вся память в МБ (от 256 до 262144) и память для системы в МБ (от 0 до 100000). Во второй — память одного работника в МБ (от 20 до 2000).\n\nВыходные данные:\nЕсли не помещается ни один работник — одна строка «не хватает памяти». Иначе первая строка — команда «gunicorn config.wsgi:application --workers X», вторая — «ограничение: процессор» или «ограничение: память». Если оба числа равны, пишите «процессор».",
    "lang": "python",
    "starter": "",
    "solution": "cores, memory, reserved = map(int, input().split())\none = int(input())\nby_cpu = cores * 2 + 1\nby_memory = (memory - reserved) // one\nif by_memory < 1:\n    print(\"не хватает памяти\")\nelse:\n    print(f\"gunicorn config.wsgi:application --workers {min(by_cpu, by_memory)}\")\n    print(\"ограничение:\", \"процессор\" if by_cpu <= by_memory else \"память\")",
    "method": "Если работников больше, чем помещается в память, сервер начнёт использовать диск вместо памяти, и всё станет в сотни раз медленнее. Формула — лишь начало: точное число подбирают под нагрузкой.",
    "tests": [
     {
      "input": "2 4096 1024\n150",
      "expected": "gunicorn config.wsgi:application --workers 5\nограничение: процессор"
     },
     {
      "input": "8 2048 1024\n200",
      "expected": "gunicorn config.wsgi:application --workers 5\nограничение: память"
     },
     {
      "input": "1 512 600\n100",
      "expected": "не хватает памяти"
     }
    ]
   },
   {
    "q": "Запишите команды выпуска. Код уже обновлён, пакеты поставлены.\n\nЧто нужно написать:\nЧетыре команды по порядку, каждая с новой строки: 1) проверить настройки перед работой на сервере; 2) применить миграции; 3) собрать статику без вопросов; 4) запустить Gunicorn с приложением config.wsgi:application на адресе 127.0.0.1:8000 с четырьмя работниками.",
    "lang": "bash",
    "starter": "python manage.py check",
    "solution": "python manage.py check --deploy\npython manage.py migrate\npython manage.py collectstatic --noinput\ngunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 4",
    "method": "Миграции идут до запуска нового кода: он уже ждёт новые колонки. Без --noinput команда остановится на вопросе, и скрипт зависнет. Адрес 127.0.0.1 закрывает Gunicorn от прямых запросов из интернета.",
    "tests": [
     {
      "check": "(() => { const i = cmds.findIndex(c => /manage\\.py check\\b/.test(c.text) && c.words.includes(\"--deploy\")), j = cmds.findIndex(c => /manage\\.py migrate(\\s|$)/.test(c.text)); return i >= 0 && j > i; })()",
      "label": "Проверка настроек и миграции по порядку"
     },
     {
      "check": "cmds.some(c => /manage\\.py collectstatic\\b/.test(c.text) && c.words.some(w => w === \"--noinput\" || w === \"--no-input\"))",
      "label": "Статика собрана без вопросов"
     },
     {
      "check": "(() => { const c = cmds[cmds.length - 1]; return /(^|\\/|\\s)gunicorn\\s/.test(c.text) && c.words.includes(\"config.wsgi:application\") && /(-b[ =]?|--bind[ =])127\\.0\\.0\\.1:8000(\\s|$)/.test(c.text) && /(-w[ =]?|--workers[ =])4(\\s|$)/.test(c.text); })()",
      "label": "Gunicorn запущен последним с нужными параметрами"
     }
    ]
   },
   {
    "q": "Повторите работу ManifestStaticFilesStorage. К имени файла перед последним расширением добавляется отпечаток — первые 12 знаков MD5 от содержимого в кодировке UTF-8. Сравните две версии сайта и найдите файлы, которые браузеру придётся скачать заново.\n\nВходные данные:\nВ первой строке — целое число файлов старой версии a (от 0 до 20). В каждой из следующих a строк — имя файла и содержимое через пробел (содержимое — остаток строки). Затем так же число файлов b (от 1 до 20) и b строк новой версии. В каждом имени есть точка.\n\nВыходные данные:\nДля каждого файла новой версии в порядке ввода — имя с отпечатком, затем через пробел: «кеш», если файл с таким же полным именем был в старой версии, или «скачать». Последняя строка — «скачать файлов: X».",
    "lang": "python",
    "starter": "import hashlib\n\n# пример: hashlib.md5(\"текст\".encode()).hexdigest()[:12]",
    "solution": "import hashlib\n\n\ndef read_files():\n    names = []\n    for _ in range(int(input())):\n        name, content = input().split(\" \", 1)\n        mark = hashlib.md5(content.encode()).hexdigest()[:12]\n        stem, _dot, suffix = name.rpartition(\".\")\n        names.append(f\"{stem}.{mark}.{suffix}\")\n    return names\n\n\nold = set(read_files())\nnew = read_files()\nfor name in new:\n    print(name, \"кеш\" if name in old else \"скачать\")\nprint(\"скачать файлов:\", sum(name not in old for name in new))",
    "method": "Имя зависит только от содержимого, поэтому неизменный файл сохраняет своё имя, и браузер берёт его из кеша. Изменённый получает новый адрес, и старая копия никому не мешает. MD5 здесь служит отпечатком, а не защитой: для паролей он не годится.",
    "tests": [
     {
      "input": "2\nbase.css body{color:red}\napp.js run()\n2\nbase.css body{color:red}\napp.js run(1)",
      "expected": "base.6700e3e57796.css кеш\napp.64b1d6656775.js скачать\nскачать файлов: 1"
     },
     {
      "input": "0\n1\njs/lib.min.js x = 1",
      "expected": "js/lib.min.d37ffc54b67c.js скачать\nскачать файлов: 1"
     },
     {
      "input": "1\na.css p{}\n1\nb.css p{}",
      "expected": "b.7a4751fa9748.css скачать\nскачать файлов: 1"
     }
    ]
   },
   {
    "q": "Напишите часть настройки Nginx для сайта shop. Gunicorn слушает адрес 127.0.0.1:8000, собранная статика лежит в папке /srv/shop/staticfiles/.\n\nЧто нужно написать:\nДва блока location: для /static/ — с директивой alias на папку статики; для / — с proxy_pass на Gunicorn и заголовками Host (значение $host) и X-Forwarded-Proto (значение $scheme).",
    "lang": "text",
    "starter": "location /static/ {\n}",
    "solution": "location /static/ {\n    alias /srv/shop/staticfiles/;\n}\n\nlocation / {\n    proxy_pass http://127.0.0.1:8000;\n    proxy_set_header Host $host;\n    proxy_set_header X-Forwarded-Proto $scheme;\n}",
    "method": "Если забыть косую черту в конце alias, адрес /static/app.css превратится в /srv/shop/staticfilesapp.css, и файл не найдётся. Без Host Django увидит внутренний адрес и ответит 400, а без X-Forwarded-Proto может начаться бесконечное перенаправление на HTTPS.",
    "tests": [
     {
      "check": "has(/location\\s+(\\^~\\s+)?\\/static\\/\\s*\\{[^}]*\\b(alias\\s+\\/srv\\/shop\\/staticfiles\\/)\\s*;[^}]*\\}/)",
      "label": "Статика берётся из папки"
     },
     {
      "check": "has(/location\\s+\\/\\s*\\{[^}]*proxy_pass\\s+http:\\/\\/(127\\.0\\.0\\.1|localhost):8000\\s*;[^}]*\\}/)",
      "label": "Остальное передаётся Gunicorn"
     },
     {
      "check": "has(/location\\s+\\/\\s*\\{(?=[^}]*proxy_set_header\\s+Host\\s+\\$(host|http_host)\\s*;)(?=[^}]*proxy_set_header\\s+X-Forwarded-Proto\\s+\\$scheme\\s*;)/i)",
      "label": "Переданы два заголовка"
     }
    ]
   },
   {
    "q": "Повторите выбор правила в Nginx. Подходит location, с которого начинается путь запроса; если таких несколько, побеждает самый длинный. Для правила alias начало пути заменяется папкой. Для proxy запрос уходит приложению.\n\nВходные данные:\nВ первой строке — целое число правил n (от 1 до 10). В каждой из следующих n строк — начало пути, вид (alias или proxy) и папка либо адрес через пробел. Затем целое число запросов m (от 1 до 30) и m строк с путями; после знака «?» могут идти параметры.\n\nВыходные данные:\nДля каждого запроса: «файл: путь» для alias (без параметров), «приложение: адрес и путь» для proxy — адрес и путь с параметрами слитно, или «404», если правила нет. Если в пути после замены есть часть «..», выведите «400».",
    "lang": "python",
    "starter": "",
    "solution": "rules = [input().split() for _ in range(int(input()))]\nrules.sort(key=lambda rule: -len(rule[0]))\nfor _ in range(int(input())):\n    url = input().strip()\n    path = url.split(\"?\")[0]\n    for prefix, kind, target in rules:\n        if path.startswith(prefix):\n            break\n    else:\n        print(404)\n        continue\n    if kind == \"proxy\":\n        print(f\"приложение: {target}{url}\")\n        continue\n    file = target + path[len(prefix):]\n    print(400 if \"..\" in file.split(\"/\") else f\"файл: {file}\")",
    "method": "После сортировки по длине первое подходящее правило и есть самое длинное. Конструкция for с else срабатывает, когда цикл закончился без break. Проверка «..» не даёт выйти из папки статики к файлам проекта.",
    "tests": [
     {
      "input": "3\n/ proxy http://127.0.0.1:8000\n/static/ alias /srv/blog/staticfiles/\n/static/big/ alias /mnt/big/\n4\n/posts/?page=2\n/static/app.css?v=5\n/static/big/video.mp4\n/static",
      "expected": "приложение: http://127.0.0.1:8000/posts/?page=2\nфайл: /srv/blog/staticfiles/app.css\nфайл: /mnt/big/video.mp4\nприложение: http://127.0.0.1:8000/static"
     },
     {
      "input": "1\n/static/ alias /srv/s/\n3\n/\n/static/../settings.py\n/static/a..b.css",
      "expected": "404\n400\nфайл: /srv/s/a..b.css"
     },
     {
      "input": "1\n/media/ alias /srv/media\n1\n/media/cat.png",
      "expected": "файл: /srv/mediacat.png"
     }
    ]
   },
   {
    "q": "Переведите проект на PostgreSQL.\n\nЧто нужно написать:\nНастройку DATABASES с базой default. Движок — PostgreSQL. Имя, пользователь и пароль берутся из обязательных переменных окружения DB_NAME, DB_USER и DB_PASSWORD (без запасных значений). Адрес — из DB_HOST, по умолчанию 127.0.0.1. Соединение живёт до 60 секунд (CONN_MAX_AGE).",
    "lang": "text",
    "starter": "import os\n\nDATABASES = {\n    \"default\": {\n        \"ENGINE\": \"django.db.backends.sqlite3\",\n    }\n}",
    "solution": "import os\n\nDATABASES = {\n    \"default\": {\n        \"ENGINE\": \"django.db.backends.postgresql\",\n        \"NAME\": os.environ[\"DB_NAME\"],\n        \"USER\": os.environ[\"DB_USER\"],\n        \"PASSWORD\": os.environ[\"DB_PASSWORD\"],\n        \"HOST\": os.environ.get(\"DB_HOST\", \"127.0.0.1\"),\n        \"CONN_MAX_AGE\": 60,\n    }\n}",
    "method": "Для пароля нет разумного значения по умолчанию, поэтому без переменной программа должна остановиться сразу. Адрес, наоборот, предсказуем, и запасное значение удобно. Порт можно не указывать: драйвер возьмёт 5432.",
    "tests": [
     {
      "check": "has(/[\"']ENGINE[\"']\\s*:\\s*[\"']django\\.db\\.backends\\.postgresql[\"']/) && !has(/sqlite3/)",
      "label": "Выбран PostgreSQL"
     },
     {
      "check": "has(/[\"']NAME[\"']\\s*:\\s*(os\\.)?environ\\[\\s*[\"']DB_NAME[\"']\\s*\\]/) && has(/[\"']USER[\"']\\s*:\\s*(os\\.)?environ\\[\\s*[\"']DB_USER[\"']\\s*\\]/) && has(/[\"']PASSWORD[\"']\\s*:\\s*(os\\.)?environ\\[\\s*[\"']DB_PASSWORD[\"']\\s*\\]/)",
      "label": "Имя, пользователь и пароль обязательны"
     },
     {
      "check": "has(/[\"']HOST[\"']\\s*:\\s*(os\\.)?(environ\\.get|getenv)\\(\\s*[\"']DB_HOST[\"']\\s*,\\s*[\"'](127\\.0\\.0\\.1|localhost)[\"']\\s*\\)/) && has(/[\"']CONN_MAX_AGE[\"']\\s*:\\s*60\\b/)",
      "label": "Адрес с запасным значением и время соединения"
     }
    ]
   },
   {
    "q": "Напишите Dockerfile для проекта Django. Модуль проекта называется config.\n\nЧто нужно написать:\nОснова — python:3.13-slim; рабочая папка /app; сначала копируется requirements.txt и ставятся пакеты из него, потом копируется остальной код; создаётся пользователь app, и программа работает от его имени; команда запуска — Gunicorn с config.wsgi:application на адресе 0.0.0.0:8000.",
    "lang": "dockerfile",
    "starter": "FROM python:3.13-slim",
    "solution": "FROM python:3.13-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN useradd --no-create-home app\nUSER app\nCMD [\"gunicorn\", \"config.wsgi:application\", \"--bind\", \"0.0.0.0:8000\"]",
    "method": "Порядок копирования экономит минуты: пока requirements.txt не изменился, Docker берёт готовый слой с пакетами. Адрес 0.0.0.0 обязателен: с 127.0.0.1 программа слышала бы только саму себя внутри контейнера. Запуск не от администратора ограничивает вред, если сайт взломают.",
    "tests": [
     {
      "check": "/^python:3\\.13(\\.\\d+)?-slim/.test(D.from[0].image) && D.last.workdir === \"/app\"",
      "label": "Основа и рабочая папка"
     },
     {
      "check": "D.copy(\"requirements.txt\", \"/app/requirements.txt\") >= 0 && D.at(\"RUN\", /pip3? install[^&|;]*(-r|--requirement)[ =]?\\S*requirements\\.txt/) > D.copy(\"requirements.txt\", \"/app/requirements.txt\") && D.copy(\".\", \"/app\") > D.at(\"RUN\", /pip3? install/)",
      "label": "Сначала пакеты, потом код"
     },
     {
      "check": "/^app(:|$)/.test(D.last.user || \"\") && D.has(\"RUN\", /useradd|adduser/) && /^(python3? -m )?gunicorn /.test(D.last.words(\"CMD\")) && /config\\.wsgi(:application)?(\\s|$)/.test(D.last.words(\"CMD\")) && /(-b|--bind)[ =]?0\\.0\\.0\\.0:8000(\\s|$)/.test(D.last.words(\"CMD\"))",
      "label": "Обычный пользователь и запуск Gunicorn"
     }
    ]
   },
   {
    "q": "Проверьте, можно ли выпустить миграцию без остановки сайта. Пока идёт выпуск, старый код работает с новой базой.\n\nВходные данные:\nВ первой строке — поля, которые использует старый код, через пробел (от 1 до 20). Во второй — целое число операций n (от 1 до 20). В каждой из следующих n строк — операция: «add поле null», «add поле default», «add поле db_default», «add поле required», «remove поле», «rename старое новое», «index поле» или «index_concurrently поле».\n\nВыходные данные:\nДля каждой операции — «ok» или «опасно: причина». Причины: «старый код не заполнит поле» — для add с default и required; «старый код использует поле» — для remove и rename, если поле есть в списке; «таблица закрыта для записи» — для index. Последняя строка — «выпускать» или «разделить на части».",
    "lang": "python",
    "starter": "",
    "solution": "used = set(input().split())\nsafe = True\nfor _ in range(int(input())):\n    command, field, *extra = input().split()\n    reason = \"\"\n    if command == \"add\" and extra[0] in (\"default\", \"required\"):\n        reason = \"старый код не заполнит поле\"\n    elif command in (\"remove\", \"rename\") and field in used:\n        reason = \"старый код использует поле\"\n    elif command == \"index\":\n        reason = \"таблица закрыта для записи\"\n    if reason:\n        safe = False\n    print(f\"опасно: {reason}\" if reason else \"ok\")\nprint(\"выпускать\" if safe else \"разделить на части\")",
    "method": "Обычный default живёт только в Python-коде новой версии, поэтому старый код оставит поле пустым и получит отказ базы. С db_default значение подставит сама база. Удалять поле можно, когда его не использует уже работающий на сервере код.",
    "tests": [
     {
      "input": "title body author\n4\nadd views default\nadd likes db_default\nadd subtitle null\nindex created_at",
      "expected": "опасно: старый код не заполнит поле\nok\nok\nопасно: таблица закрыта для записи\nразделить на части"
     },
     {
      "input": "title body\n3\nremove old_title\nindex_concurrently title\nadd rating db_default",
      "expected": "ok\nok\nok\nвыпускать"
     },
     {
      "input": "title body\n2\nrename title name\nremove body",
      "expected": "опасно: старый код использует поле\nопасно: старый код использует поле\nразделить на части"
     }
    ]
   },
   {
    "q": "Опишите сайт и базу в compose.yaml.\n\nЧто нужно написать:\nДве службы. web: собирается из текущей папки, переменные берёт из файла .env, адрес базы DB_HOST равен db, порт 8000 открыт наружу как 8000, ждёт готовности db (условие service_healthy). db: образ postgres:17, данные в томе dbdata по пути /var/lib/postgresql/data, проверка healthcheck командой pg_isready. Том dbdata объявлен в конце файла.",
    "lang": "yaml",
    "starter": "services:\n  web:\n    build: .",
    "solution": "services:\n  web:\n    build: .\n    env_file: .env\n    environment:\n      DB_HOST: db\n    ports:\n      - \"8000:8000\"\n    depends_on:\n      db:\n        condition: service_healthy\n  db:\n    image: postgres:17\n    env_file: .env\n    volumes:\n      - dbdata:/var/lib/postgresql/data\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U postgres\"]\n      interval: 5s\n      retries: 10\nvolumes:\n  dbdata:",
    "method": "Имя службы служит её адресом внутри общей сети, поэтому DB_HOST равен db, а не localhost. Порт базы наружу не открываем: он нужен только сайту. Без тома данные пропали бы при удалении контейнера.",
    "tests": [
     {
      "check": "svc(\"web\").ok && !!svc(\"web\").build && [\".\", \"./\"].includes(svc(\"web\").build.context) && svc(\"web\").envFile.includes(\".env\") && svc(\"web\").env(\"DB_HOST\") === \"db\"",
      "label": "Сайт собирается и получает настройки"
     },
     {
      "check": "(svc(\"web\").port(8000, 8000) || svc(\"web\").ports.some(p => /^127\\.0\\.0\\.1:8000:8000$/.test(String(p)))) && svc(\"web\").dep(\"db\") === \"service_healthy\"",
      "label": "Порт открыт, сайт ждёт готовую базу"
     },
     {
      "check": "/^postgres:17/.test(svc(\"db\").image || \"\") && !!svc(\"db\").vol(\"dbdata\", \"/var/lib/postgresql/data\") && !!svc(\"db\").health && /pg_isready/.test(svc(\"db\").health.text) && !!y.volumes && \"dbdata\" in y.volumes",
      "label": "База с томом и проверкой готовности"
     }
    ]
   },
   {
    "q": "Смоделируйте постепенный выпуск. Серверы обновляются по одному в порядке списка. После обновления скрипт делает до 3 запросов к /health/; сервер здоров, как только получен ответ 200. Если все 3 ответа другие, выпуск останавливается, и уже обновлённые серверы, включая этот, возвращаются на старую версию в обратном порядке.\n\nВходные данные:\nВ первой строке — старая и новая версии через пробел. Во второй — целое число серверов n (от 1 до 10). В каждой из следующих n строк — имя сервера и три кода ответа через пробел.\n\nВыходные данные:\nДля каждого обновлённого сервера — «имя: новая_версия ok (попытка N)» или «имя: новая_версия ошибка». После ошибки — строки «откат имя: старая_версия». Последняя строка — «выпуск: версия», где версия — та, что осталась на серверах.",
    "lang": "python",
    "starter": "",
    "solution": "old, new = input().split()\nservers = [input().split() for _ in range(int(input()))]\nupdated = []\nresult = new\nfor name, *codes in servers:\n    updated.append(name)\n    if \"200\" in codes:\n        print(f\"{name}: {new} ok (попытка {codes.index('200') + 1})\")\n        continue\n    print(f\"{name}: {new} ошибка\")\n    for done in reversed(updated):\n        print(f\"откат {done}: {old}\")\n    result = old\n    break\nprint(\"выпуск:\", result)",
    "method": "Повторные проверки нужны, потому что программа запускается не мгновенно. Серверы после ошибки мы не трогаем: они всё время работали на старой версии, и посетители ничего не заметили. Откат возможен, только если миграции совместимы со старым кодом.",
    "tests": [
     {
      "input": "1.4 1.5\n3\nweb1 502 200 200\nweb2 200 200 200\nweb3 200 502 502",
      "expected": "web1: 1.5 ok (попытка 2)\nweb2: 1.5 ok (попытка 1)\nweb3: 1.5 ok (попытка 1)\nвыпуск: 1.5"
     },
     {
      "input": "2.0 2.1\n3\na 200 200 200\nb 502 500 502\nc 200 200 200",
      "expected": "a: 2.1 ok (попытка 1)\nb: 2.1 ошибка\nоткат b: 2.0\nоткат a: 2.0\nвыпуск: 2.0"
     },
     {
      "input": "1 2\n1\nsolo 404 404 200",
      "expected": "solo: 2 ok (попытка 3)\nвыпуск: 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему `runserver` не запускают в интернете?",
    "o": [
     "Он не рассчитан на нагрузку",
     "Он умеет отдавать только JSON",
     "Он работает не дольше одного часа",
     "Он не поддерживает шаблоны Django"
    ],
    "a": 0,
    "e": "Это сервер для разработки, о чём он сам предупреждает при запуске."
   },
   {
    "q": "Сайт с `DEBUG = False` открылся без стилей. Что проверить в первую очередь?",
    "o": [
     "Выполнен ли `collectstatic`",
     "Применены ли все миграции",
     "Верно ли указан `SECRET_KEY` в окружении",
     "Хватает ли работников у Gunicorn"
    ],
    "a": 0,
    "e": "При DEBUG = False Django сам статику не раздаёт."
   },
   {
    "q": "Nginx отвечает `502 Bad Gateway`. Что это значит?",
    "o": [
     "В Nginx закончился срок сертификата",
     "Django не нашёл нужную страницу",
     "Посетитель прислал слишком большой файл",
     "Nginx не смог получить ответ от Gunicorn"
    ],
    "a": 3,
    "e": "Nginx жив, проблема за ним. Смотрите журнал службы с Gunicorn."
   },
   {
    "q": "Зачем к имени файла статики добавляют отпечаток `base.6398cd16ee3d.css`?",
    "o": [
     "Чтобы файл нельзя было скачать без ссылки",
     "Чтобы Nginx проверял файл на вирусы",
     "Чтобы браузер не показал старый файл",
     "Чтобы в папке не было одинаковых имён"
    ],
    "a": 2,
    "e": "Содержимое изменилось — изменилось имя, и старая копия из кеша не мешает."
   },
   {
    "q": "Когда стоит выбрать ASGI вместо WSGI?",
    "o": [
     "Всегда: он быстрее на любых страницах",
     "Когда есть WebSocket или долгие `async def`",
     "Когда сайт работает через HTTPS",
     "Когда база данных — PostgreSQL"
    ],
    "a": 1,
    "e": "Для обычных страниц WSGI проще и работает не хуже."
   },
   {
    "q": "Почему Gunicorn слушает `127.0.0.1`, а не внешний адрес?",
    "o": [
     "Чтобы все запросы шли через Nginx",
     "Чтобы работники делили общую память",
     "Чтобы быстрее открывались соединения с базой",
     "Чтобы работал флаг `--workers`"
    ],
    "a": 0,
    "e": "Прямой доступ обошёл бы HTTPS, предел размера файла и другие правила Nginx."
   },
   {
    "q": "Nginx настроен без `proxy_set_header Host $host`. Что увидит посетитель?",
    "o": [
     "Ошибку 400 на каждой странице",
     "Страницу без картинок",
     "Бесконечную загрузку сайта",
     "Страницу входа вместо главной"
    ],
    "a": 0,
    "e": "Django получит имя 127.0.0.1:8000, которого нет в ALLOWED_HOSTS."
   },
   {
    "q": "Почему в `Dockerfile` файл `requirements.txt` копируют раньше кода?",
    "o": [
     "Иначе пакеты ставились бы заново",
     "Иначе `pip` не найдёт интернет",
     "Иначе код окажется недоступен для записи",
     "Так образ автоматически становится меньше"
    ],
    "a": 0,
    "e": "Docker повторно использует слои, которые не изменились."
   },
   {
    "q": "Нужно удалить поле модели без остановки сайта. Как поступить?",
    "o": [
     "Удалить поле и код вместе, одним выпуском ночью",
     "Сначала удалить поле, потом исправить код",
     "Переименовать поле, чтобы код его не нашёл",
     "Сначала убрать поле из кода, потом из базы"
    ],
    "a": 3,
    "e": "Пока работает старый код, колонка должна существовать."
   },
   {
    "q": "Почему `migrate` не стоит запускать внутри `CMD` контейнера?",
    "o": [
     "Несколько контейнеров запустят его одновременно",
     "Внутри контейнера нет доступа к базе",
     "Команда `migrate` требует прав администратора",
     "Docker не сохранит журнал миграций"
    ],
    "a": 0,
    "e": "Миграции выполняют один раз на выпуск, отдельной командой."
   }
  ]
 }
]);
