addLessons("fastapi", [
 {
  "id": "fa-3-3",
  "body": "## Что мы уже знаем и чего не хватает\nВы пользовались зависимостями: функция готовит пагинацию или пользователя, `Depends` просит FastAPI вызвать её и передать результат. Этого хватает для маленького API. В большом появляются вопросы:\n- как сделать зависимость с настройками: «пусти только редактора», «не больше 50 строк»;\n- когда закроется соединение с базой — до ответа или после;\n- что случится, если обработчик упал, а зависимость уже что-то открыла;\n- как закрыть один раздел целиком и не забыть ни одного адреса;\n- как подменить часть приложения в тесте и не испортить остальные тесты.\n\nРазберём всё по порядку.\n\n## Depends: как читать объявление\nЗапись `Annotated[Тип, Depends(функция)]` состоит из двух частей. Тип нужен редактору и вам, FastAPI его здесь не проверяет. Важна функция: её параметры разбираются по тем же правилам, что у обработчика. Они берутся из пути, строки запроса, заголовков, тела или из других зависимостей.\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, Header\nfrom fastapi.testclient import TestClient\n\ndef get_language(accept_language: Annotated[str, Header()] = \"ru\") -> str:\n    return accept_language.split(\",\")[0].split(\"-\")[0].lower()\n\nLanguage = Annotated[str, Depends(get_language)]      # короткое имя на весь проект\n\napp = FastAPI()\n\n@app.get(\"/hello\")\ndef hello(language: Language):\n    return {\"ru\": \"Привет\", \"en\": \"Hello\"}.get(language, \"Hello\")\n\nclient = TestClient(app)\nprint(client.get(\"/hello\", headers={\"Accept-Language\": \"en-US,en\"}).json())     # Hello\nprint(client.get(\"/hello\", headers={\"Accept-Language\": \"ru\"}).json())           # Привет\n```\nДва правила, на которых спотыкаются:\n- пишите `Depends(get_language)` без скобок вызова. `Depends(get_language())` вызовет функцию один раз при запуске и передаст FastAPI строку вместо функции;\n- имя `Language = Annotated[...]` заводите сразу. Если поменяется способ получить язык, правка будет в одном месте.\n\nЗависимость может быть `def` или `async def`, смешивать их можно свободно. Обычную `def` FastAPI запускает в потоке, как и обработчик. Короткой функции без ожиданий выгоднее быть `async def`: не тратится время на передачу в поток.\n\n## Зависимости-классы\n`Depends` принимает всё, что можно вызвать. Класс тоже вызывают, и получается объект. Параметры `__init__` станут параметрами запроса:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, Query\nfrom fastapi.testclient import TestClient\n\nclass Pagination:\n    def __init__(\n        self,\n        page: Annotated[int, Query(ge=1)] = 1,\n        size: Annotated[int, Query(ge=1, le=100)] = 20,\n    ):\n        self.limit = size\n        self.offset = (page - 1) * size\n\napp = FastAPI()\n\n@app.get(\"/books\")\ndef books(pages: Annotated[Pagination, Depends()]):       # класс указан один раз\n    return [pages.limit, pages.offset]\n\nclient = TestClient(app)\nprint(client.get(\"/books?page=3&size=10\").json())     # [10, 20]\nprint(client.get(\"/books?size=500\").status_code)      # 422\n```\nЧем это лучше функции со словарём? Редактор подскажет `pages.offset`, а опечатка в `pages[\"ofset\"]` нашлась бы только при запуске. Пустые скобки `Depends()` означают «возьми класс из типа», чтобы не писать `Pagination` дважды.\n\n### Зависимость с настройками\nНужна проверка роли. Роли у адресов разные, а писать по функции на каждую не хочется. Создадим объект с настройкой и научим его вызываться — для этого есть метод `__call__`:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, Header, HTTPException\nfrom fastapi.testclient import TestClient\n\nclass RequireRole:\n    def __init__(self, *roles: str):              # вызывается один раз, при запуске\n        self.roles = roles\n\n    def __call__(self, x_role: Annotated[str, Header()] = \"guest\") -> str:    # на каждый запрос\n        if x_role not in self.roles:\n            raise HTTPException(403, f\"Нужна роль: {', '.join(self.roles)}\")\n        return x_role\n\napp = FastAPI()\n\n@app.delete(\"/books/{book_id}\")\ndef delete(book_id: int, role: Annotated[str, Depends(RequireRole(\"admin\", \"editor\"))]):\n    return f\"удалил {role}\"\n\nclient = TestClient(app)\nprint(client.delete(\"/books/1\").json())\n# {'detail': 'Нужна роль: admin, editor'}\nprint(client.delete(\"/books/1\", headers={\"X-Role\": \"editor\"}).json())      # удалил editor\n```\nЗдесь роль берётся прямо из заголовка, чтобы пример остался коротким. В жизни так нельзя: заголовок клиент напишет любой. Настоящую роль дадут токен и база, к ним мы придём через два урока.\n\nНе храните в таком объекте данные запроса: он один на все запросы. Строка `self.user = ...` внутри `__call__` перемешает пользователей. Возвращайте данные через `return`.\n\n## Зависимости с yield\nФайл, соединение, блокировку нужно не только открыть, но и закрыть. Функция с `yield` делится на две части: до `yield` — подготовка, после — уборка. Вы узнаете знакомый `contextmanager`, FastAPI именно его внутри и использует.\n\nПосмотрим на порядок событий, записывая их в список:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, HTTPException\nfrom fastapi.testclient import TestClient\n\nlog = []\n\ndef get_session():\n    log.append(\"открыть\")\n    try:\n        yield \"сессия\"\n    except Exception as e:\n        log.append(f\"откат: {type(e).__name__}\")\n        raise                                    # обязательно передать дальше\n    else:\n        log.append(\"сохранить\")\n    finally:\n        log.append(\"закрыть\")\n\nSession = Annotated[str, Depends(get_session)]\napp = FastAPI()\n\n@app.get(\"/good\")\ndef good(session: Session):\n    log.append(\"обработчик\")\n\n@app.get(\"/bad\")\ndef bad(session: Session):\n    raise HTTPException(409, \"занято\")\n\nclient = TestClient(app)\nclient.get(\"/good\")\nprint(log)       # ['открыть', 'обработчик', 'сохранить', 'закрыть']\nlog.clear()\nprint(client.get(\"/bad\").status_code, log)\n# 409 ['открыть', 'откат: HTTPException', 'закрыть']\n```\nИсключение обработчика возникает прямо в точке `yield`. Поэтому `try` вокруг неё работает как обычно:\n- `except` — что-то пошло не так, изменения отменяем;\n- `else` — всё хорошо, сохраняем;\n- `finally` — закрываем в любом случае.\n\nФункция с `yield` должна отдать значение ровно один раз.\n\n### Не глотайте исключение\nЕсли в `except` забыть `raise`, обработчик ответа не вернул, а об ошибке никто не узнал. FastAPI нечего отправить, и клиент получит `500` вместо вашего `409`. Можно бросить другое исключение: например, поймать ошибку базы и поднять `HTTPException(409)`. Молчать нельзя.\n\n### Когда выполняется уборка\nПо умолчанию код после `yield` работает **после отправки ответа**. Это удобно для потоковых ответов, но опасно для базы. Допустим, сохранение после `yield` не удалось. Ответ «200, заказ принят» уже у клиента, а заказа нет.\n\nВремя уборки задаёт параметр `scope`:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, HTTPException\nfrom fastapi.testclient import TestClient\n\ndef get_session():\n    yield \"сессия\"\n    raise HTTPException(409, \"сохранить не удалось\")       # сбой при уборке\n\napp = FastAPI()\n\n@app.get(\"/late\")\ndef late(session: Annotated[str, Depends(get_session)]):\n    return \"принято\"\n\n@app.get(\"/safe\")\ndef safe(session: Annotated[str, Depends(get_session, scope=\"function\")]):\n    return \"принято\"\n\nclient = TestClient(app, raise_server_exceptions=False)\nprint(client.get(\"/late\").status_code, client.get(\"/late\").json())     # 200 принято\nprint(client.get(\"/safe\").status_code, client.get(\"/safe\").json())\n# 409 {'detail': 'сохранить не удалось'}\n```\nЗначения `scope`:\n- `\"request\"` — уборка после отправки ответа, так по умолчанию у функций с `yield`;\n- `\"function\"` — уборка сразу после обработчика, до отправки. Берите для сохранения в базу;\n- `\"lifespan\"` — один раз на всё приложение: подготовка при запуске, уборка при остановке. Появилось в новых версиях, подходит для набора соединений.\n\nДолгоживущая зависимость не может опираться на короткую: `request`, который просит `function`, — ошибка уже при запуске. Ведь короткая закроется раньше, чем длинная закончит работу.\n\n> Параметр scope у Depends появился в FastAPI 0.121, а значение \"lifespan\" — ещё позже. В старом проекте сначала посмотрите версию: pip show fastapi.\n\n## Цепочки\nЗависимость просит другую зависимость, та — третью. FastAPI сам построит дерево и вызовет всё снизу вверх. Результат запоминается на время запроса, поэтому `get_user` ниже сработает один раз, хотя нужен дважды:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, Header, HTTPException\nfrom fastapi.testclient import TestClient\n\nusers = {\"t1\": {\"name\": \"Анна\", \"active\": True}, \"t2\": {\"name\": \"Олег\", \"active\": False}}\ncalls = []\n\ndef get_user(x_token: Annotated[str, Header()] = \"\") -> dict:\n    calls.append(\"get_user\")\n    if x_token not in users:\n        raise HTTPException(401, \"Представьтесь\", headers={\"WWW-Authenticate\": \"Token\"})\n    return users[x_token]\n\nUser = Annotated[dict, Depends(get_user)]\n\ndef get_active_user(user: User) -> dict:\n    if not user[\"active\"]:\n        raise HTTPException(403, \"Учётная запись отключена\")\n    return user\n\nActiveUser = Annotated[dict, Depends(get_active_user)]\n\napp = FastAPI()\n\n@app.get(\"/me\")\ndef me(user: User, active: ActiveUser):\n    return user[\"name\"]\n\nclient = TestClient(app)\nprint(client.get(\"/me\", headers={\"X-Token\": \"t1\"}).json(), calls)     # Анна ['get_user']\nprint(client.get(\"/me\", headers={\"X-Token\": \"t2\"}).status_code)       # 403\nprint(client.get(\"/me\").status_code)                                  # 401\n```\nКаждое звено делает одно дело. Обработчик просит `ActiveUser` и точно знает: раз код выполняется, пользователь есть и он активен. Никаких `if user is None`.\n\nКак работает запоминание:\n- ключ — сама функция. Два объекта `RequireRole(\"admin\")` — разные ключи, проверка пройдёт дважды;\n- память живёт один запрос. Для соседнего запроса всё вызовется заново;\n- `Depends(func, use_cache=False)` отключает запоминание. Нужно редко: скажем, когда функция выдаёт каждый раз новый номер.\n\nУборка в цепочке идёт в обратном порядке: кто открылся последним, закрывается первым. Иначе сессия пыталась бы сохраниться через уже закрытое соединение.\n\n## Зависимости роутера\nИногда важен не результат, а сама проверка: пустить или не пустить. Такие зависимости пишут списком в `dependencies`, на любом уровне:\n```python\nfrom fastapi import APIRouter, Depends, FastAPI\nfrom fastapi.testclient import TestClient\n\nlog = []\n\ndef step(name):\n    def dependency():\n        log.append(name)\n    return dependency\n\napp = FastAPI(dependencies=[Depends(step(\"приложение\"))])\nrouter = APIRouter(prefix=\"/admin\", dependencies=[Depends(step(\"роутер\"))])\n\n@router.get(\"/stats\", dependencies=[Depends(step(\"адрес\"))])\ndef stats(value: None = Depends(step(\"параметр\"))):\n    log.append(\"обработчик\")\n\napp.include_router(router, dependencies=[Depends(step(\"подключение\"))])\nTestClient(app).get(\"/admin/stats\")\nprint(log)\n# ['приложение', 'подключение', 'роутер', 'адрес', 'параметр', 'обработчик']\n```\nПорядок простой: снаружи внутрь. Если один шаг бросил исключение, следующие не выполняются.\n\nГлавная польза — безопасность по умолчанию. Защита стоит на роутере `/admin`, и новый адрес в нём закрыт сразу, даже если автор забыл о проверке. Ставить проверку на каждый адрес отдельно — значит однажды забыть.\n\nРезультат таких зависимостей обработчик не получает. Если нужен и пользователь, добавьте обычный параметр `user: User`: благодаря запоминанию повторного похода в базу не будет.\n\n### Зависимость или middleware?\n- **Middleware** видит все запросы, даже к несуществующим адресам, но не знает параметров обработчика. Подходит для журнала и заголовков.\n- **Зависимость** подключается к выбранным адресам, получает проверенные данные, видна в документации и легко подменяется в тестах. Подходит для входа, прав, сессий.\n\n## Подмена в тестах\nСловарь `app.dependency_overrides` хранит пары «настоящая функция — замена». Новое здесь — как пользоваться им аккуратно. Первое: замена сама может быть зависимостью с параметрами или с `yield`. Второе: после теста словарь надо вернуть в прежнее состояние, даже если тест упал.\n```python\nfrom contextlib import contextmanager\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI\nfrom fastapi.testclient import TestClient\n\ndef get_rate() -> float:\n    raise RuntimeError(\"в тестах нельзя ходить к банку\")\n\napp = FastAPI()\n\n@app.get(\"/price\")\ndef price(rate: Annotated[float, Depends(get_rate)]):\n    return 100 * rate\n\n@contextmanager\ndef override(app, replacements):\n    before = app.dependency_overrides.copy()\n    app.dependency_overrides.update(replacements)\n    try:\n        yield TestClient(app)\n    finally:\n        app.dependency_overrides = before\n\nwith override(app, {get_rate: lambda: 2.5}) as client:\n    print(client.get(\"/price\").json())        # 250.0\nprint(app.dependency_overrides)               # {}\n```\nВ `pytest` то же самое пишут фикстурой: `yield client`, а после — `app.dependency_overrides.clear()`.\n\nЧто обычно подменяют:\n- внешние сервисы: курс валют, почту, оплату;\n- время: зависимость `get_now` делает проверяемым всё, что связано со сроками;\n- базу — на временную;\n- текущего пользователя, но не везде. Оставьте хотя бы несколько тестов с настоящим входом, иначе поломку защиты никто не заметит.\n\nЧастые причины, почему подмена «не работает»:\n- ключом стала обёртка: в коде `Depends(get_rate)`, а подменяют другую функцию с тем же именем из другого файла;\n- у `RequireRole(\"admin\")` каждый раз новый объект. Сохраните его в переменную `require_admin = RequireRole(\"admin\")` и используйте её и в обработчике, и как ключ. Или подменяйте то, на что он опирается, — `get_user`;\n- функцию вызвали напрямую, без `Depends`. Подмена действует только на то, что вызывает сам FastAPI.\n\n> Если для теста приходится подменять десять зависимостей, обработчик делает слишком много. Вынесите часть работы в обычный класс.\n\n## Типичные ошибки\n- `Depends(func())` со скобками вызова.\n- Данные запроса, сохранённые в `self` общего объекта-зависимости.\n- `except` вокруг `yield` без `raise`: клиент получает непонятный `500`.\n- Сохранение в базу после `yield` без `scope=\"function\"`: клиент узнаёт об успехе раньше, чем он случился.\n- Подмена, которую забыли убрать после теста.\n\n## Итоги\n- Зависимость — всё, что можно вызвать: функция, класс, объект с `__call__`.\n- Класс даёт удобные поля, объект с `__call__` — проверку с настройками.\n- `yield` делит зависимость на подготовку и уборку; исключение приходит в точку `yield`, его передают дальше.\n- `scope=\"function\"` завершает уборку до отправки ответа.\n- В цепочке каждая функция вызывается один раз за запрос, уборка идёт в обратном порядке.\n- Зависимости роутера закрывают весь раздел сразу.\n- Подмену делают по самой функции и обязательно снимают.",
  "tasks": [
   {
    "q": "Напишите класс Pagination, который станет зависимостью для списков. Как его вызовет FastAPI, показано в заготовке: значения уже разобраны из строки запроса.\n\nВходные данные:\nОдна строка с парами «имя=число» через пробел; встречаются только имена page и size, каждое не больше одного раза, хотя бы одно есть. Числа целые, от 1 до 1000.\n\nВыходные данные:\nОдна строка «limit=N offset=M». По умолчанию page равно 1, size — 20. Если size больше 100, берётся 100.",
    "lang": "python",
    "starter": "class Pagination:\n    ...   # допишите __init__ с параметрами page и size\n\nparams = dict(pair.split(\"=\") for pair in input().split())\npages = Pagination(**{name: int(value) for name, value in params.items()})\nprint(f\"limit={pages.limit} offset={pages.offset}\")",
    "solution": "class Pagination:\n    def __init__(self, page: int = 1, size: int = 20):\n        self.limit = min(size, 100)\n        self.offset = (page - 1) * self.limit\n\nparams = dict(pair.split(\"=\") for pair in input().split())\npages = Pagination(**{name: int(value) for name, value in params.items()})\nprint(f\"limit={pages.limit} offset={pages.offset}\")",
    "method": "Параметры __init__ играют роль параметров запроса, поэтому у них есть аннотации и значения по умолчанию. Смещение считаем по уже урезанному размеру: иначе между страницами появились бы дыры. Обработчик потом пишет pages.offset и не повторяет формулу.",
    "tests": [
     {
      "input": "page=3 size=10",
      "expected": "limit=10 offset=20"
     },
     {
      "input": "page=2",
      "expected": "limit=20 offset=20"
     },
     {
      "input": "size=500 page=2",
      "expected": "limit=100 offset=100"
     }
    ]
   },
   {
    "q": "Напишите проверку остатка, которую можно настроить: один и тот же класс должен годиться для разных границ.\n\nЧто нужно написать:\nКласс MinBalance. В __init__ он получает целое число amount и запоминает его. При вызове объекта он получает user — словарь из зависимости get_user — и, если user[\"balance\"] меньше границы, бросает HTTPException с кодом 402 и любым текстом; иначе возвращает user. Импорты есть, функция get_user написана. Затем — переменная require_100 с объектом для границы 100.",
    "lang": "text",
    "starter": "",
    "solution": "class MinBalance:\n    def __init__(self, amount: int):\n        self.amount = amount\n\n    def __call__(self, user: Annotated[dict, Depends(get_user)]) -> dict:\n        if user[\"balance\"] < self.amount:\n            raise HTTPException(402, \"Пополните счёт\")\n        return user\n\n\nrequire_100 = MinBalance(100)",
    "method": "Граница известна при запуске, поэтому её место в __init__. Пользователь у каждого запроса свой, он приходит в __call__ через Depends и не хранится в self. Объект записан в переменную: тогда его можно использовать в нескольких адресах с общим запоминанием и подменять в тестах.",
    "tests": [
     {
      "check": "(t => /^class\\s+MinBalance\\b[^\\n]*:/m.test(t) && /def\\s+__init__\\(\\s*self\\s*,\\s*amount\\b[^)]*\\)[^\\n]*:\\s*\\n\\s+self\\.\\w+\\s*=\\s*amount\\b/.test(t) && /^require_100\\s*(:\\s*MinBalance\\s*)?=\\s*MinBalance\\(\\s*(amount\\s*=\\s*)?100\\s*\\)/m.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Граница запоминается при создании объекта"
     },
     {
      "check": "(t => /def\\s+__call__\\(\\s*self\\s*,\\s*user\\s*:\\s*(Annotated\\[\\s*\\w+(\\[[^\\]]*\\])?\\s*,\\s*Depends\\(\\s*get_user\\s*\\)\\s*\\]|\\w+(\\[[^\\]]*\\])?\\s*=\\s*Depends\\(\\s*get_user\\s*\\))/.test(t) && !/self\\.\\w+\\s*=\\s*user\\b/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Вызов получает пользователя из get_user"
     },
     {
      "check": "(t => /(user\\[[\"']balance[\"']\\]\\s*<\\s*self\\.\\w+|self\\.\\w+\\s*>\\s*user\\[[\"']balance[\"']\\]|user\\[[\"']balance[\"']\\]\\s*>=\\s*self\\.\\w+|self\\.\\w+\\s*<=\\s*user\\[[\"']balance[\"']\\])/.test(t) && /raise\\s+HTTPException\\(\\s*(status_code\\s*=\\s*)?(402|status\\.HTTP_402_PAYMENT_REQUIRED)\\b/.test(t) && /return\\s+user\\b/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "При нехватке денег — ошибка 402, иначе вернуть user"
     }
    ]
   },
   {
    "q": "Проверьте, не опирается ли долгоживущая зависимость на короткую.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30). Далее n строк вида «имя scope: зав1 зав2 ...»; scope — function, request или lifespan, после двоеточия может ничего не быть. Все упомянутые зависимости описаны, порядок строк любой.\n\nВыходные данные:\nДля каждой ошибки строка «ИМЯ (scope) не может зависеть от ИМЯ (scope)»: сначала в порядке строк ввода, внутри строки — в порядке перечисления. Ошибка — когда зависимость живёт дольше той, на которую опирается: lifespan дольше request, request дольше function. Если ошибок нет — «ok».",
    "lang": "python",
    "starter": "",
    "solution": "rank = {\"function\": 0, \"request\": 1, \"lifespan\": 2}\nscopes, needs = {}, {}\nfor _ in range(int(input())):\n    head, _, tail = input().partition(\":\")\n    name, scope = head.split()\n    scopes[name] = scope\n    needs[name] = tail.split()\n\nfound = False\nfor name, deps in needs.items():\n    for dep in deps:\n        if rank[scopes[name]] > rank[scopes[dep]]:\n            found = True\n            print(f\"{name} ({scopes[name]}) не может зависеть от {dep} ({scopes[dep]})\")\nif not found:\n    print(\"ok\")",
    "method": "Сначала читаем всё описание: зависимость может встретиться раньше той, на которую опирается. Слова превращаем в числа, и правило становится одним сравнением. Проверять достаточно прямые связи: если каждая соседняя пара верна, верна и вся цепочка.",
    "tests": [
     {
      "input": "3\nget_user request: get_session\nget_session function:\nget_pool lifespan:",
      "expected": "get_user (request) не может зависеть от get_session (function)"
     },
     {
      "input": "3\npool lifespan:\nsession function: pool\nuser function: session pool",
      "expected": "ok"
     },
     {
      "input": "4\ncache lifespan: settings user\nsettings lifespan:\nuser request: log\nlog function: settings",
      "expected": "cache (lifespan) не может зависеть от user (request)\nuser (request) не может зависеть от log (function)"
     }
    ]
   },
   {
    "q": "Определите, какие шаги выполнятся при запросе к админке и чем он закончится. Порядок уровней тот же, что в уроке.\n\nВходные данные:\nПять строк в случайном порядке, вида «уровень: шаг1 шаг2 ...». Уровни: app, include, router, route, param. После двоеточия может ничего не быть. Шаг «auth!401» проверку не проходит и отвечает указанным кодом, шаг без восклицательного знака проходит. Шестая строка — код успешного ответа.\n\nВыходные данные:\nДве строки. Первая — имена выполненных шагов (без кода) через пробел, включая неудачный; если дошло до обработчика, последним идёт слово handler. Вторая — код ответа. Одинаковый шаг за запрос выполняется только один раз, при первой встрече.",
    "lang": "python",
    "starter": "",
    "solution": "levels = {}\nfor _ in range(5):\n    level, _, steps = input().partition(\":\")\n    levels[level] = steps.split()\nsuccess = input().strip()\n\ndone, code = [], success\nfor level in (\"app\", \"include\", \"router\", \"route\", \"param\"):\n    for step in levels[level]:\n        name, _, failure = step.partition(\"!\")\n        if name in done:\n            continue\n        done.append(name)\n        if failure:\n            code = failure\n            break\n    if code != success:\n        break\nelse:\n    done.append(\"handler\")\n\nprint(*done)\nprint(code)",
    "method": "Уровни перебираются снаружи внутрь независимо от порядка строк ввода. Первая неудача прекращает всё, поэтому нужны два break; слово handler добавляет ветка else цикла — она работает, только если break не было. Список done одновременно служит памятью запроса: знакомая зависимость второй раз не вызывается.",
    "tests": [
     {
      "input": "param: session user\nrouter: auth\napp: log\nroute: admin!403\ninclude:\n200",
      "expected": "log auth admin\n403"
     },
     {
      "input": "app:\ninclude: limit\nrouter: user\nroute: user rights\nparam: session user\n201",
      "expected": "limit user rights session handler\n201"
     },
     {
      "input": "route: rights!403\nparam: session\napp: log key!401\nrouter: user\ninclude: limit\n200",
      "expected": "log key\n401"
     }
    ]
   },
   {
    "q": "Напишите зависимость для сессии базы данных, которая не обманет клиента: сохранение должно завершиться до отправки ответа.\n\nЧто нужно написать:\nФункцию get_session без параметров: она создаёт session = SessionLocal(), отдаёт её через yield, при любой ошибке вызывает session.rollback() и передаёт исключение дальше, при успехе вызывает session.commit(), а в конце всегда session.close(). Ниже — имя Db = Annotated[...], чтобы обработчик получал Session из этой зависимости с уборкой до ответа. Импорты уже есть.",
    "lang": "text",
    "starter": "",
    "solution": "def get_session():\n    session = SessionLocal()\n    try:\n        yield session\n        session.commit()\n    except Exception:\n        session.rollback()\n        raise\n    finally:\n        session.close()\n\n\nDb = Annotated[Session, Depends(get_session, scope=\"function\")]",
    "method": "Commit стоит сразу после yield внутри try: если само сохранение не удалось, сработает тот же откат. Вариант с else тоже верен. Слово raise без аргументов передаёт исходное исключение дальше, и клиент получит правильный код. Scope=\"function\" переносит уборку до отправки ответа, поэтому сбой сохранения успеет стать ошибкой.",
    "tests": [
     {
      "check": "(t => /def\\s+get_session\\(\\s*\\)[^\\n]*:/.test(t) && /session\\s*=\\s*SessionLocal\\(\\s*\\)/.test(t) && /try\\s*:\\s*\\n\\s*yield\\s+session\\b/.test(t) && (t.match(/\\byield\\b/g) || []).length === 1 && /finally\\s*:\\s*\\n\\s*session\\.close\\(\\s*\\)/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Сессия создаётся, отдаётся и всегда закрывается"
     },
     {
      "check": "(t => { const c = t.indexOf(\"session.commit()\"); return c > t.indexOf(\"yield\") && !/finally\\s*:[\\s\\S]*session\\.commit/.test(t) && /except(\\s+(Exception|BaseException)(\\s+as\\s+\\w+)?)?\\s*:\\s*\\n\\s*session\\.rollback\\(\\s*\\)\\s*\\n\\s*raise\\b/.test(t) && !/except[^\\n]*\\n\\s*session\\.commit/.test(t); })(code.replace(/#.*$/gm, \"\").replace(/commit\\(\\s*\\)/g, \"commit()\"))",
      "label": "Успех сохраняется, ошибка откатывается и идёт дальше"
     },
     {
      "check": "(t => /^Db\\s*(:\\s*TypeAlias\\s*)?=\\s*Annotated\\[\\s*Session\\s*,\\s*Depends\\(\\s*(?=[^)]*\\bget_session\\b)(?!get_session\\()[^)]*scope\\s*=\\s*[\"']function[\"'][^)]*\\)\\s*,?\\s*\\]/m.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Имя Db завершает уборку до ответа"
     }
    ]
   },
   {
    "q": "Найдите, где понадобятся подмены: по дереву зависимостей определите, какие адреса обращаются к внешнему сервису и по какой цепочке.\n\nВходные данные:\nПервая строка — имя зависимости, которая ходит наружу. Вторая — целое число n (от 1 до 40), далее n строк «имя: зав1 зав2 ...» (после двоеточия может ничего не быть). Имена адресов начинаются с «/», у них только одно объявление; кругов нет. Если зависимость не описана отдельной строкой, у неё нет своих зависимостей.\n\nВыходные данные:\nДля каждого адреса в порядке ввода, который прямо или через цепочку зависит от внешнего сервиса, — строка «АДРЕС -> ... -> СЕРВИС» с кратчайшей цепочкой; при равной длине берётся та, что раньше по порядку перечисления. Если таких адресов нет — «нет».",
    "lang": "python",
    "starter": "",
    "solution": "from collections import deque\n\ntarget = input().strip()\ngraph = {}\nfor _ in range(int(input())):\n    name, _, deps = input().partition(\":\")\n    graph[name.strip()] = deps.split()\n\ndef chain(start):\n    queue, seen = deque([[start]]), {start}\n    while queue:\n        path = queue.popleft()\n        if path[-1] == target:\n            return path\n        for dep in graph.get(path[-1], []):\n            if dep not in seen:\n                seen.add(dep)\n                queue.append(path + [dep])\n    return None\n\nfound = [path for name in graph if name.startswith(\"/\") and (path := chain(name))]\nfor path in found:\n    print(\" -> \".join(path))\nif not found:\n    print(\"нет\")",
    "method": "Поиск в ширину обходит дерево слоями, поэтому первая найденная цепочка — кратчайшая, а порядок в очереди сохраняет порядок перечисления. В очереди лежат целые пути, чтобы не восстанавливать их потом. В настоящем проекте такая цепочка подсказывает, что одна подмена внизу закроет сразу много адресов.",
    "tests": [
     {
      "input": "bank\n5\n/price: get_rate\n/books: session\nget_rate: cache bank\ncache: bank\n/order: user cart",
      "expected": "/price -> get_rate -> bank"
     },
     {
      "input": "mail\n6\n/signup: user notify\n/reset: notify\nuser: audit\naudit: mail\nnotify: sender\nsender: mail",
      "expected": "/signup -> user -> audit -> mail\n/reset -> notify -> sender -> mail"
     },
     {
      "input": "bank\n2\n/books: session\nsession:",
      "expected": "нет"
     }
    ]
   },
   {
    "q": "Напишите фикстуру pytest, которая выдаёт клиент с подменённым временем.\n\nЧто нужно написать:\nФикстуру client: она подменяет в приложении app зависимость get_now функцией, возвращающей datetime(2030, 1, 1), отдаёт через yield объект TestClient(app), а после теста очищает подмены. Затем тест test_sale(client): запрос GET /sale возвращает код 200. Импорты app, get_now, TestClient, datetime и pytest уже есть.",
    "lang": "text",
    "starter": "",
    "solution": "@pytest.fixture\ndef client():\n    app.dependency_overrides[get_now] = lambda: datetime(2030, 1, 1)\n    yield TestClient(app)\n    app.dependency_overrides.clear()\n\n\ndef test_sale(client):\n    response = client.get(\"/sale\")\n    assert response.status_code == 200",
    "method": "Ключ словаря — сама функция get_now без скобок, а значение — тоже функция, которую вызовет FastAPI. Код фикстуры после yield pytest выполнит, даже если тест упал, поэтому подмена не протечёт дальше. Время, полученное через зависимость, позволяет проверить распродажу, не дожидаясь её даты.",
    "tests": [
     {
      "check": "(t => /@pytest\\.fixture(\\(\\s*\\))?\\s*\\n\\s*def\\s+client\\(\\s*\\)[^\\n]*:/.test(t) && (/dependency_overrides\\[\\s*get_now\\s*\\]\\s*=\\s*lambda\\s*:\\s*datetime\\(\\s*2030\\s*,\\s*1\\s*,\\s*1\\s*\\)/.test(t) || (/def\\s+(\\w+)\\(\\s*\\)[^\\n]*:\\s*\\n\\s*return\\s+datetime\\(\\s*2030\\s*,\\s*1\\s*,\\s*1\\s*\\)[\\s\\S]*dependency_overrides\\[\\s*get_now\\s*\\]\\s*=\\s*\\1\\b(?!\\()/.test(t))))(code.replace(/#.*$/gm, \"\"))",
      "label": "Фикстура подменяет get_now функцией"
     },
     {
      "check": "(t => { const y = t.search(/yield\\s+(TestClient\\(\\s*app\\s*\\)|\\w+)/); const c = t.search(/dependency_overrides(\\.clear\\(\\s*\\)|\\.pop\\(\\s*get_now|\\s*=\\s*\\{\\s*\\})|del\\s+app\\.dependency_overrides\\[\\s*get_now/); return /TestClient\\(\\s*app\\s*\\)/.test(t) && y >= 0 && c > y; })(code.replace(/#.*$/gm, \"\"))",
      "label": "Клиент отдаётся через yield, потом подмены снимаются"
     },
     {
      "check": "(t => /def\\s+test_sale\\(\\s*client\\s*\\)[^\\n]*:/.test(t) && /client\\.get\\(\\s*[\"']\\/sale[\"']\\s*\\)/.test(t) && /assert\\s+[^\\n]*status_code\\s*==\\s*200\\b/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Тест проверяет код ответа"
     }
    ]
   },
   {
    "q": "Напишите менеджер контекста override, который временно подменяет зависимости и возвращает прежние подмены при выходе, даже после ошибки. Приложение и сценарий есть в заготовке.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк: «with ИМЯ ЗНАЧЕНИЕ» — войти в блок с подменой, «exit» — выйти из последнего открытого блока, «error» — выйти из него из-за ошибки, «get» — вызвать обе зависимости. Имя — rate или user. Команды exit и error встречаются, только если есть открытый блок.\n\nВыходные данные:\nДля каждой команды get — строка «rate=... user=...». Без подмен значения равны bank и guest. После внутреннего блока снова действует подмена внешнего.",
    "lang": "python",
    "starter": "class App:\n    def __init__(self):\n        self.dependency_overrides = {}\n\n    def call(self, func):\n        return self.dependency_overrides.get(func, func)()\n\ndef get_rate():\n    return \"bank\"\n\ndef get_user():\n    return \"guest\"\n\n# напишите override(app, replacements)\n\napp = App()\nfunctions = {\"rate\": get_rate, \"user\": get_user}\nopened = []\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"with\":\n        name, value = args\n        block = override(app, {functions[name]: lambda value=value: value})\n        block.__enter__()\n        opened.append(block)\n    elif command == \"exit\":\n        opened.pop().__exit__(None, None, None)\n    elif command == \"error\":\n        try:\n            error = ValueError(\"тест упал\")\n            opened.pop().__exit__(ValueError, error, None)\n        except ValueError:\n            pass\n    else:\n        print(f\"rate={app.call(get_rate)} user={app.call(get_user)}\")",
    "solution": "from contextlib import contextmanager\n\nclass App:\n    def __init__(self):\n        self.dependency_overrides = {}\n\n    def call(self, func):\n        return self.dependency_overrides.get(func, func)()\n\ndef get_rate():\n    return \"bank\"\n\ndef get_user():\n    return \"guest\"\n\n@contextmanager\ndef override(app, replacements):\n    before = app.dependency_overrides.copy()\n    app.dependency_overrides.update(replacements)\n    try:\n        yield app\n    finally:\n        app.dependency_overrides = before\n\napp = App()\nfunctions = {\"rate\": get_rate, \"user\": get_user}\nopened = []\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"with\":\n        name, value = args\n        block = override(app, {functions[name]: lambda value=value: value})\n        block.__enter__()\n        opened.append(block)\n    elif command == \"exit\":\n        opened.pop().__exit__(None, None, None)\n    elif command == \"error\":\n        try:\n            error = ValueError(\"тест упал\")\n            opened.pop().__exit__(ValueError, error, None)\n        except ValueError:\n            pass\n    else:\n        print(f\"rate={app.call(get_rate)} user={app.call(get_user)}\")",
    "method": "Перед подменой сохраняем копию словаря, а на выходе ставим её обратно. Простой clear сломал бы вложенные блоки: вместе со своей подменой исчезла бы чужая. Блок finally работает и при ошибке теста. Копия нужна обязательно: без copy переменная before указывала бы на тот же изменённый словарь.",
    "tests": [
     {
      "input": "5\nget\nwith rate 2.5\nget\nexit\nget",
      "expected": "rate=bank user=guest\nrate=2.5 user=guest\nrate=bank user=guest"
     },
     {
      "input": "7\nwith user anna\nwith user root\nget\nerror\nget\nexit\nget",
      "expected": "rate=bank user=root\nrate=bank user=anna\nrate=bank user=guest"
     },
     {
      "input": "6\nwith rate 1\nwith user oleg\nwith rate 3\nget\nerror\nget",
      "expected": "rate=3 user=oleg\nrate=1 user=oleg"
     }
    ]
   },
   {
    "q": "Напишите внедрение зависимостей: функцию solve, которая читает параметры через inspect, сама вызывает зависимости и помнит результаты в пределах запроса.\n\nВходные данные:\nОдна строка — параметры запроса парами «имя=значение» через пробел (от 1 до 5 пар). Значения page и size — целые числа.\n\nВыходные данные:\nСценарий в заготовке печатает всё сам: строки «call ИМЯ» при каждом вызове зависимости, результат обработчика или «422 ИМЯ», если нет обязательного параметра. Правила solve: параметр с метаданными Depends получает результат зависимости; остальные берутся из запроса и приводятся к типу аннотации (int или str); если в запросе его нет — берётся значение по умолчанию, а без него бросается Missing с именем параметра. Каждая функция вызывается не больше одного раза, зависимости решаются в порядке параметров.",
    "lang": "python",
    "starter": "import inspect\nfrom typing import Annotated, get_args, get_origin\n\nclass Depends:\n    def __init__(self, func):\n        self.func = func\n\nclass Missing(Exception):\n    pass\n\ndef get_db():\n    print(\"call get_db\")\n    return \"db\"\n\ndef get_user(token: str, db: Annotated[str, Depends(get_db)]):\n    print(\"call get_user\")\n    return f\"{token}@{db}\"\n\ndef get_page(page: int = 1, size: int = 10):\n    print(\"call get_page\")\n    return (page - 1) * size\n\ndef handler(user: Annotated[str, Depends(get_user)], offset: Annotated[int, Depends(get_page)],\n            db: Annotated[str, Depends(get_db)], q: str = \"-\"):\n    return f\"{user} offset={offset} {db} q={q}\"\n\ndef solve(func, query, cache):\n    ...   # верните результат вызова func\n\nquery = dict(pair.split(\"=\", 1) for pair in input().split())\ntry:\n    print(solve(handler, query, {}))\nexcept Missing as e:\n    print(\"422\", e)",
    "solution": "import inspect\nfrom typing import Annotated, get_args, get_origin\n\nclass Depends:\n    def __init__(self, func):\n        self.func = func\n\nclass Missing(Exception):\n    pass\n\ndef get_db():\n    print(\"call get_db\")\n    return \"db\"\n\ndef get_user(token: str, db: Annotated[str, Depends(get_db)]):\n    print(\"call get_user\")\n    return f\"{token}@{db}\"\n\ndef get_page(page: int = 1, size: int = 10):\n    print(\"call get_page\")\n    return (page - 1) * size\n\ndef handler(user: Annotated[str, Depends(get_user)], offset: Annotated[int, Depends(get_page)],\n            db: Annotated[str, Depends(get_db)], q: str = \"-\"):\n    return f\"{user} offset={offset} {db} q={q}\"\n\ndef solve(func, query, cache):\n    if func in cache:\n        return cache[func]\n    values = {}\n    for name, param in inspect.signature(func).parameters.items():\n        hint = param.annotation\n        if get_origin(hint) is Annotated:\n            values[name] = solve(get_args(hint)[1].func, query, cache)\n        elif name in query:\n            values[name] = hint(query[name])\n        elif param.default is not inspect.Parameter.empty:\n            values[name] = param.default\n        else:\n            raise Missing(name)\n    cache[func] = func(**values)\n    return cache[func]\n\nquery = dict(pair.split(\"=\", 1) for pair in input().split())\ntry:\n    print(solve(handler, query, {}))\nexcept Missing as e:\n    print(\"422\", e)",
    "method": "Функция solve вызывает сама себя для каждой зависимости: обработчик для неё — такая же функция, как остальные. Get_origin узнаёт Annotated, а get_args достаёт его содержимое: тип и метаданные. Словарь cache один на запрос, его ключ — сама функция, поэтому get_db сработает единственный раз.",
    "tests": [
     {
      "input": "token=anna page=3 q=чай",
      "expected": "call get_db\ncall get_user\ncall get_page\nanna@db offset=20 db q=чай"
     },
     {
      "input": "page=2",
      "expected": "422 token"
     },
     {
      "input": "token=t size=5",
      "expected": "call get_db\ncall get_user\ncall get_page\nt@db offset=0 db q=-"
     }
    ]
   },
   {
    "q": "Добавьте зависимостям с yield правильную уборку. Напишите функцию run(names, action): она открывает зависимости по порядку, вызывает action() и убирает их в обратном порядке, передавая исключение внутрь генераторов. Зависимости и сценарий есть в заготовке.\n\nВходные данные:\nДве строки: имена зависимостей через пробел (от 1 до 6, из набора conn, session, convert, file) и что делает обработчик: ok, KeyError или ValueError.\n\nВыходные данные:\nСценарий сам печатает события и итог: «200 ok» или «error ТИП» с именем исключения, которое вышло из run. При успехе каждый генератор просто продолжается. При ошибке исключение бросается в точку yield самой внутренней зависимости. Если она подняла другое исключение, внешним достаётся уже новое. Если проглотила — ошибки больше нет для внешних, но run в конце бросает RuntimeError, ведь ответа нет.",
    "lang": "python",
    "starter": "def conn():\n    print(\"conn open\")\n    try:\n        yield\n    finally:\n        print(\"conn close\")\n\ndef session():\n    print(\"session open\")\n    try:\n        yield\n    except Exception as e:\n        print(\"session rollback\", type(e).__name__)\n        raise\n    else:\n        print(\"session commit\")\n\ndef convert():\n    try:\n        yield\n    except KeyError as e:\n        raise LookupError(\"нет записи\") from e\n\ndef file():\n    try:\n        yield\n    except ValueError:\n        print(\"file swallowed\")          # ошибка: нет raise\n\ndef run(names, action):\n    ...\n\ndef action():\n    print(\"handler\")\n    if mode != \"ok\":\n        raise {\"KeyError\": KeyError, \"ValueError\": ValueError}[mode](\"сбой\")\n    return \"ok\"\n\nnames = [globals()[name] for name in input().split()]\nmode = input().strip()\ntry:\n    print(200, run(names, action))\nexcept Exception as e:\n    print(\"error\", type(e).__name__)",
    "solution": "def conn():\n    print(\"conn open\")\n    try:\n        yield\n    finally:\n        print(\"conn close\")\n\ndef session():\n    print(\"session open\")\n    try:\n        yield\n    except Exception as e:\n        print(\"session rollback\", type(e).__name__)\n        raise\n    else:\n        print(\"session commit\")\n\ndef convert():\n    try:\n        yield\n    except KeyError as e:\n        raise LookupError(\"нет записи\") from e\n\ndef file():\n    try:\n        yield\n    except ValueError:\n        print(\"file swallowed\")          # ошибка: нет raise\n\ndef run(names, action):\n    opened = []\n    for func in names:\n        generator = func()\n        next(generator)\n        opened.append(generator)\n    error, result, answered = None, None, False\n    try:\n        result = action()\n        answered = True\n    except Exception as e:\n        error = e\n    for generator in reversed(opened):\n        try:\n            if error is None:\n                next(generator, None)\n            else:\n                current, error = error, None\n                generator.throw(current)\n        except StopIteration:\n            pass\n        except Exception as e:\n            error = e\n    if error is not None:\n        raise error\n    if not answered:\n        raise RuntimeError(\"обработчик не дал ответа\")\n    return result\n\ndef action():\n    print(\"handler\")\n    if mode != \"ok\":\n        raise {\"KeyError\": KeyError, \"ValueError\": ValueError}[mode](\"сбой\")\n    return \"ok\"\n\nnames = [globals()[name] for name in input().split()]\nmode = input().strip()\ntry:\n    print(200, run(names, action))\nexcept Exception as e:\n    print(\"error\", type(e).__name__)",
    "method": "Метод throw будит генератор исключением прямо в точке yield. Дальше возможны три исхода: генератор закончился (StopIteration) — ошибку проглотили; вышло то же или новое исключение — его получит следующий. Поэтому перед throw мы сбрасываем error, а в except записываем снова. То же самое делает вложенный with, и можно написать run через contextmanager и ExitStack.",
    "tests": [
     {
      "input": "conn session\nok",
      "expected": "conn open\nsession open\nhandler\nsession commit\nconn close\n200 ok"
     },
     {
      "input": "conn session convert\nKeyError",
      "expected": "conn open\nsession open\nhandler\nsession rollback LookupError\nconn close\nerror LookupError"
     },
     {
      "input": "session file\nValueError",
      "expected": "session open\nhandler\nfile swallowed\nsession commit\nerror RuntimeError"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что произойдёт при записи Depends(get_user()) со скобками вызова?",
    "o": [
     "FastAPI вызовет функцию дважды за один запрос",
     "Ничего особенного, обе записи одинаковы",
     "Функция вызовется при запуске, а не в запросе",
     "Результат функции запомнится на один запрос"
    ],
    "a": 2,
    "e": "Depends должен получить саму функцию. Со скобками она выполнится сразу, без запроса и его данных."
   },
   {
    "q": "Что означает pages: Annotated[Pagination, Depends()]?",
    "o": [
     "FastAPI создаст объект Pagination из запроса",
     "Параметр pages можно не передавать в запросе",
     "Клиент должен прислать Pagination в теле",
     "Зависимость отключена до первого вызова"
    ],
    "a": 0,
    "e": "Пустые скобки значат «возьми класс из типа». Параметры его __init__ читаются из запроса."
   },
   {
    "q": "Почему в объекте RequireRole(\"admin\") нельзя хранить self.user?",
    "o": [
     "Потому что у класса с __call__ нет полей",
     "Потому что объект один на все запросы",
     "Потому что FastAPI очищает поля объекта",
     "Потому что роль важнее, чем пользователь"
    ],
    "a": 1,
    "e": "Одновременные запросы перезапишут поле друг друга, и один пользователь получит данные другого."
   },
   {
    "q": "Обработчик бросил исключение. Что увидит зависимость с yield?",
    "o": [
     "Ничего, её код после yield не выполнится",
     "Значение None, которое вернёт yield",
     "Это же исключение в точке yield",
     "Ответ с кодом 500, который можно изменить"
    ],
    "a": 2,
    "e": "Поэтому вокруг yield пишут try, except и finally: так же работает contextmanager."
   },
   {
    "q": "В except вокруг yield забыли raise, а обработчик бросил ошибку 409. Что получит клиент?",
    "o": [
     "Код 409, как и было задумано",
     "Код 200 с пустым телом ответа",
     "Код 500: исключение потерялось, ответа нет",
     "Код 422 с описанием зависимости"
    ],
    "a": 2,
    "e": "Зависимость проглотила исключение, обработчик ничего не вернул, и FastAPI нечего отправить."
   },
   {
    "q": "Зачем зависимости, сохраняющей данные, нужен scope=\"function\"?",
    "o": [
     "Чтобы сессия стала общей для всех запросов",
     "Чтобы зависимость вызывалась без потока",
     "Чтобы сбой сохранения успел стать ошибкой",
     "Чтобы отключить откат при исключении"
    ],
    "a": 2,
    "e": "По умолчанию уборка идёт после отправки ответа: клиент увидит успех, даже если сохранить не удалось."
   },
   {
    "q": "Функцию get_db просят и обработчик, и get_user. Сколько раз она вызовется за запрос?",
    "o": [
     "Ни разу, пока её не вызовут явно",
     "Один раз, результат запомнится",
     "Два раза, по числу мест",
     "Один раз за всё время работы сервера"
    ],
    "a": 1,
    "e": "Запоминание действует в пределах одного запроса. Отключить его можно через use_cache=False."
   },
   {
    "q": "Чем хороша проверка входа в dependencies роутера?",
    "o": [
     "Её результат сразу попадает в обработчик",
     "Новый адрес раздела сразу закрыт",
     "Она работает быстрее обычного параметра",
     "Она проверяет адреса, которых не существует"
    ],
    "a": 1,
    "e": "Защита по умолчанию спасает от забывчивости. За результатом добавляют обычный параметр с тем же Depends."
   },
   {
    "q": "В каком порядке убираются зависимости с yield в цепочке?",
    "o": [
     "В том же порядке, в каком открывались",
     "В случайном, порядок не определён",
     "Все одновременно, сразу после ответа",
     "В обратном: последняя открытая — первой"
    ],
    "a": 3,
    "e": "Сессия опирается на соединение, поэтому закрыться должна раньше него."
   },
   {
    "q": "Почему подмена RequireRole(\"admin\") в тесте может не сработать?",
    "o": [
     "Объекты с __call__ подменять запрещено",
     "Новый объект — другой ключ словаря",
     "Подмены действуют только на middleware",
     "Нужно сначала перезапустить TestClient"
    ],
    "a": 1,
    "e": "В словаре ищут тот же самый объект. Сохраните его в переменную или подмените get_user, на который он опирается."
   }
  ]
 },
 {
  "id": "fa-3-4",
  "body": "## От словаря к базе\nКаталог книг из урока о CRUD хранил данные в словаре. При перезапуске всё пропадало, а два процесса сервера видели бы два разных каталога. Пора подключить настоящую базу.\n\nМодели, сессию и запросы SQLAlchemy вы уже изучали. Здесь другой вопрос: как встроить их в FastAPI, чтобы соединения не терялись, ошибки базы превращались в понятные ответы, а обработчики оставались короткими. Обычно приложение делят на слои:\n```text\nобработчик      принимает запрос, возвращает схему      знает об HTTP\nрепозиторий     ищет и сохраняет книги                  знает о SQLAlchemy\nмодель          описывает таблицу                       знает о столбцах\n```\nКаждый слой обращается только к следующему. Тогда базу можно сменить, не трогая адреса, а проверить запросы — не поднимая сервер.\n\n## Database Integration: один движок на приложение\n**Движок** (`engine`) хранит адрес базы и набор готовых соединений — **пул**. Открывать соединение долго, поэтому запрос берёт свободное из пула и возвращает обратно. Отсюда правило: движок создаётся **один раз**, при запуске.\n```python\nfrom sqlalchemy import create_engine\n\nengine = create_engine(\n    \"postgresql+psycopg://shop:secret@localhost/shop\",    # в проекте — из настроек\n    pool_size=5,            # столько соединений держим постоянно\n    max_overflow=10,        # столько можно открыть сверх того на время\n    pool_timeout=30,        # сколько секунд ждать свободное\n    pool_pre_ping=True,     # перед выдачей проверить, живо ли соединение\n)\nprint(engine.url)           # postgresql+psycopg://shop:***@localhost/shop\n```\nК базе эта программа ещё не обращалась: соединение откроется при первом запросе. Заметьте, что при печати пароль скрыт. Но сам адрес храните в переменной окружения, а не в коде.\n\n### Сколько соединений просить\nКаждый процесс сервера создаёт **свой** пул. Четыре процесса с настройками `5 + 10` займут до 60 соединений. У PostgreSQL по умолчанию разрешено 100 на всех, включая скрипты и соседние программы. Если превысить предел, новые запросы получат ошибку. Поэтому считают так: процессы × (pool_size + max_overflow) должно быть меньше предела с запасом.\n\n## Сессия: своя на каждый запрос\n**Сессия** помнит загруженные объекты и ведёт транзакцию. Общая сессия для всех запросов — беда: один пользователь сохранит недоделанные изменения другого, а ошибка одного сломает остальных. Значит, сессию выдаёт зависимость с `yield`:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, HTTPException\nfrom fastapi.testclient import TestClient\nfrom sqlalchemy import String, create_engine\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker\nfrom sqlalchemy.pool import StaticPool\n\nengine = create_engine(\"sqlite://\", connect_args={\"check_same_thread\": False}, poolclass=StaticPool)\nSessionLocal = sessionmaker(engine)\n\nclass Base(DeclarativeBase):\n    pass\n\nclass Book(Base):\n    __tablename__ = \"books\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str] = mapped_column(String(100))\n\ndef get_session():\n    with SessionLocal() as session:      # закроет сессию и откатит несохранённое\n        yield session\n        session.commit()                 # сюда попадаем только без ошибок\n\nDb = Annotated[Session, Depends(get_session, scope=\"function\")]\napp = FastAPI()\n\n@app.post(\"/books\", status_code=201)\ndef create(title: str, db: Db) -> int:\n    book = Book(title=title)\n    db.add(book)\n    db.flush()                           # отправить INSERT и получить id\n    if title == \"сбой\":\n        raise HTTPException(409, \"Передумали\")\n    return book.id\n\n@app.get(\"/books/{book_id}\")\ndef read(book_id: int, db: Db) -> str:\n    book = db.get(Book, book_id)\n    if book is None:\n        raise HTTPException(404, \"Книга не найдена\")\n    return book.title\n\nBase.metadata.create_all(engine)         # только для примера, дальше будет Alembic\nclient = TestClient(app)\nprint(client.post(\"/books?title=Мы\").json())                  # 1\nprint(client.post(\"/books?title=сбой\").status_code)           # 409\nprint(client.get(\"/books/1\").json())                          # Мы\nprint(client.get(\"/books/2\").json())                          # {'detail': 'Книга не найдена'}\n```\nВторая книга уже получила `INSERT`, но исключение прервало обработчик, и `with` откатил транзакцию. Весь запрос — одна транзакция: либо сохранилось всё, либо ничего.\n\nРазница между двумя методами:\n- `flush()` отправляет SQL, но транзакция открыта, другие её не видят, можно отменить;\n- `commit()` фиксирует изменения навсегда.\n\nНастройка `scope=\"function\"` вам знакома: `commit` закончится до отправки ответа, и сбой не превратится в ложное «сохранено».\n\n> Строка с StaticPool нужна только базе SQLite в памяти: она живёт внутри одного соединения, поэтому всем запросам даём одно и то же. Для файла sqlite:///shop.db и для PostgreSQL этих параметров не пишут.\n\nС обычной `Session` пишите обработчики через `def`. В `async def` ожидание базы остановит весь сервер.\n\n## Модели и схемы\nВ проекте появятся два похожих класса «книга», и это нормально:\n- **модель SQLAlchemy** описывает таблицу: типы столбцов, ключи, связи;\n- **схема Pydantic** описывает JSON: что принять и что показать.\n\nУ них разные причины меняться. Столбец `cost` с закупочной ценой нужен базе, а клиенту его видеть нельзя. Чтобы схема умела читать атрибуты объекта, а не только ключи словаря, включите `from_attributes`:\n```python\nfrom pydantic import BaseModel, ConfigDict\nfrom sqlalchemy import ForeignKey\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship\n\nclass Base(DeclarativeBase):\n    pass\n\nclass Author(Base):\n    __tablename__ = \"authors\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str]\n\nclass Book(Base):\n    __tablename__ = \"books\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str]\n    cost: Mapped[int]\n    author_id: Mapped[int] = mapped_column(ForeignKey(\"authors.id\"))\n    author: Mapped[Author] = relationship()\n\nclass AuthorOut(BaseModel):\n    model_config = ConfigDict(from_attributes=True)\n    name: str\n\nclass BookOut(BaseModel):\n    model_config = ConfigDict(from_attributes=True)\n    id: int\n    title: str\n    author: AuthorOut\n\nbook = Book(id=1, title=\"Мы\", cost=90, author=Author(name=\"Замятин\"))\nprint(BookOut.model_validate(book).model_dump())\n# {'id': 1, 'title': 'Мы', 'author': {'name': 'Замятин'}}\n```\nВ обработчике вызывать `model_validate` не нужно. Укажите тип ответа `-> BookOut` и верните объект модели: FastAPI сам включает чтение атрибутов. Закупочная цена в ответ не попадёт.\n\n### Скрытые запросы при превращении в JSON\nСхема читает `book.author`, и для каждой книги SQLAlchemy незаметно сходит в базу. Сто книг — сто лишних запросов, та самая проблема N+1. В `select` заранее попросите связанные данные: `select(Book).options(selectinload(Book.author))`. Правило простое: есть в схеме ответа вложенный объект — должна быть и загрузка в запросе.\n\n## Ошибки базы — в понятные ответы\nАртикул книги уникален. Можно сначала проверить, нет ли такого, а потом вставить. Но между двумя шагами успеет вклиниться другой запрос. Поэтому последнее слово всегда за ограничением `UNIQUE`, а мы ловим его ошибку:\n```python\nfrom sqlalchemy import create_engine\nfrom sqlalchemy.exc import IntegrityError\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column\n\nclass Base(DeclarativeBase):\n    pass\n\nclass Book(Base):\n    __tablename__ = \"books\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    sku: Mapped[str] = mapped_column(unique=True)\n\nclass SkuTaken(Exception):\n    pass\n\ndef add(session, sku):\n    try:\n        with session.begin_nested():          # точка сохранения\n            session.add(Book(sku=sku))\n    except IntegrityError as e:\n        raise SkuTaken(sku) from e\n\nengine = create_engine(\"sqlite://\")\nBase.metadata.create_all(engine)\nwith Session(engine) as session:\n    add(session, \"A-1\")\n    try:\n        add(session, \"A-1\")\n    except SkuTaken as e:\n        print(\"занят:\", e)                    # занят: A-1\n    add(session, \"A-2\")\n    session.commit()\n    print(session.query(Book).count())        # 2\n```\nПосле ошибки транзакция испорчена, и сессия откажется работать до отката. **Точка сохранения** `begin_nested()` ограничивает ущерб: откатывается только неудачная вставка. Исключение `SkuTaken` превратит в `409` обработчик из урока об ошибках.\n\n`IntegrityError` сообщает о любом нарушении: не только `UNIQUE`, но и внешний ключ, и пустое обязательное поле. Ловите её вокруг одной операции, где причина ясна.\n\n## Репозиторий\n**Репозиторий** — класс, в котором собраны все запросы к одной таблице. Обработчик просит «найди страницу книг» и не знает слова `select`.\n```python\nfrom sqlalchemy import create_engine, func, select\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column\n\nclass Base(DeclarativeBase):\n    pass\n\nclass Book(Base):\n    __tablename__ = \"books\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str]\n    year: Mapped[int]\n\nclass BookRepository:\n    sorts = {\"year\": Book.year, \"title\": Book.title, \"id\": Book.id}      # белый список\n\n    def __init__(self, session: Session):\n        self.session = session\n\n    def add(self, **data) -> Book:\n        book = Book(**data)\n        self.session.add(book)\n        self.session.flush()\n        return book\n\n    def page(self, *, year_from=None, sort=\"id\", limit=20, offset=0):\n        query = select(Book)\n        if year_from is not None:\n            query = query.where(Book.year >= year_from)\n        total = self.session.scalar(select(func.count()).select_from(query.subquery()))\n        query = query.order_by(self.sorts[sort], Book.id).limit(limit).offset(offset)\n        return list(self.session.scalars(query)), total\n\nengine = create_engine(\"sqlite://\")\nBase.metadata.create_all(engine)\nwith Session(engine) as session:\n    books = BookRepository(session)\n    for title, year in [(\"Мы\", 1924), (\"Дюна\", 1965), (\"Солярис\", 1961)]:\n        books.add(title=title, year=year)\n    rows, total = books.page(year_from=1960, sort=\"year\", limit=1)\n    print([b.title for b in rows], total)          # ['Солярис'] 2\n```\nЗапрос собирается по частям: каждое условие добавляет `where`. Общее количество считаем до `limit`, по тем же условиям.\n\nРепозиторий **не вызывает** `commit`. Он не знает, последний ли это шаг: оформление заказа сохраняет заказ, списывает товар и пишет в журнал. Фиксирует всё сразу тот, кто начал, — зависимость. Подключить репозиторий к обработчику помогает зависимость-класс:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI\nfrom fastapi.testclient import TestClient\n\ndef get_session():\n    yield [\"Мы\", \"Дюна\"]                    # вместо настоящей сессии\n\nDb = Annotated[list, Depends(get_session, scope=\"function\")]\n\nclass BookRepository:\n    def __init__(self, session: Db):        # FastAPI сам передаст сессию\n        self.session = session\n\n    def count(self):\n        return len(self.session)\n\nBooks = Annotated[BookRepository, Depends()]\napp = FastAPI()\n\n@app.get(\"/books/count\")\ndef count(books: Books) -> int:\n    return books.count()\n\nprint(TestClient(app).get(\"/books/count\").json())      # 2\n```\n\n### Одновременное списание\nДвое покупают последнюю книгу. Оба прочитали `stock = 1`, оба уменьшили и записали `0`. Продано две книги из одной. Чтение и запись надо слить в одну команду, пусть решает база:\n```python\nfrom sqlalchemy import create_engine, update\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column\n\nclass Base(DeclarativeBase):\n    pass\n\nclass Book(Base):\n    __tablename__ = \"books\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    stock: Mapped[int]\n\ndef take(session, book_id, count):\n    done = session.execute(\n        update(Book)\n        .where(Book.id == book_id, Book.stock >= count)\n        .values(stock=Book.stock - count)\n    )\n    return done.rowcount == 1            # 0 строк — книги нет или не хватило\n\nengine = create_engine(\"sqlite://\")\nBase.metadata.create_all(engine)\nwith Session(engine) as session:\n    session.add(Book(id=1, stock=1))\n    session.flush()\n    print(take(session, 1, 1), take(session, 1, 1))      # True False\n```\n\n## Асинхронный движок\nЕсли обработчики написаны через `async def`, база тоже должна уметь ждать. Понадобится асинхронный драйвер: `asyncpg` для PostgreSQL или `aiosqlite` для SQLite. Отличий немного:\n```python\nimport asyncio\nfrom sqlalchemy import ForeignKey, select\nfrom sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine\nfrom sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, selectinload\n\nimport aiosqlite                                      # pip install \"sqlalchemy[asyncio]\" aiosqlite\n\nclass Base(DeclarativeBase):\n    pass\n\nclass Author(Base):\n    __tablename__ = \"authors\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    name: Mapped[str]\n    books: Mapped[list[\"Book\"]] = relationship()\n\nclass Book(Base):\n    __tablename__ = \"books\"\n    id: Mapped[int] = mapped_column(primary_key=True)\n    title: Mapped[str]\n    author_id: Mapped[int] = mapped_column(ForeignKey(\"authors.id\"))\n\nengine = create_async_engine(\"sqlite+aiosqlite:///library.db\")\nSessionLocal = async_sessionmaker(engine, expire_on_commit=False)\n\nasync def main():\n    async with engine.begin() as connection:\n        await connection.run_sync(Base.metadata.create_all)\n    async with SessionLocal() as session:\n        session.add(Author(name=\"Лем\", books=[Book(title=\"Солярис\"), Book(title=\"Эдем\")]))\n        await session.commit()\n    async with SessionLocal() as session:\n        author = await session.scalar(select(Author).options(selectinload(Author.books)))\n        print(author.name, len(author.books))         # Лем 2\n    await engine.dispose()\n\nasyncio.run(main())\n```\nЧто запомнить:\n- `await` нужен всему, что обращается к базе: `scalar`, `scalars`, `execute`, `get`, `flush`, `commit`. Метод `add` ничего не отправляет, он без `await`;\n- **ленивая загрузка не работает**. Обращение к `author.books` без `selectinload` закончится ошибкой `MissingGreenlet`: в простом чтении атрибута негде написать `await`;\n- по той же причине ставят `expire_on_commit=False`. Иначе после `commit` сессия забудет значения, и чтение `book.title` снова потребует базы;\n- одну сессию нельзя делить между задачами `asyncio.gather`.\n\nЗависимость выглядит почти так же: `async def get_session()`, внутри `async with SessionLocal() as session`, `yield session` и `await session.commit()`.\n\nНужен ли асинхронный вариант? Он выигрывает, когда запрос ждёт сразу нескольких служб и клиентов очень много. Обычному API хватает `def` и простой сессии: меньше ловушек, больше библиотек. Смешивать оба способа в одном проекте не стоит.\n\n## Alembic: база меняется вместе с кодом\nВо Flask вы пользовались Alembic через обёртку. Здесь обёртки нет, команды пишут напрямую:\n```bash\npip install alembic\nalembic init migrations                                   # один раз: папка и alembic.ini\nalembic revision --autogenerate -m \"create books\"         # сравнить модели с базой\nalembic upgrade head                                      # выполнить новые миграции\n```\nПосле `init` нужно исправить `migrations/env.py`, иначе Alembic не узнает ни о моделях, ни о базе. Замените строку с `target_metadata` и добавьте адрес:\n```text\nfrom app.config import settings\nfrom app.models import Base\n\nconfig.set_main_option(\"sqlalchemy.url\", settings.database_url.replace(\"%\", \"%%\"))\ntarget_metadata = Base.metadata\n```\nМодуль `app.models` должен импортировать **все** модели. О тех, что не импортированы, `Base.metadata` не знает, и Alembic предложит удалить их таблицы. Знак `%` удваивают, потому что в файлах настроек он служебный, а в паролях встречается.\n\nВот что получилось после добавления столбца `stock`:\n```text\nINFO  [alembic.autogenerate.compare.tables] Detected added column 'books.stock'\nGenerating /app/migrations/versions/94aed38bcbbf_add_stock.py ...  done\n\ndef upgrade() -> None:\n    op.add_column('books', sa.Column('stock', sa.Integer(), server_default='0', nullable=False))\n\ndef downgrade() -> None:\n    op.drop_column('books', 'stock')\n```\nПолезные команды:\n- `alembic current` — где сейчас база, `alembic history` — вся цепочка;\n- `alembic downgrade -1` — отменить последнюю;\n- `alembic upgrade head --sql` — показать SQL, ничего не выполняя;\n- `alembic check` — завершится ошибкой, если модели изменили, а миграцию забыли. Поставьте её в проверку перед слиянием.\n\n### Две головы\nВера и Олег создали миграции в своих ветках, обе после `94ae`. После слияния у цепочки два конца, и `upgrade head` откажется выбирать: `Multiple head revisions are present`. Команда `alembic merge heads -m \"merge\"` создаст пустую миграцию, которая соединит концы.\n\n### Изменения без остановки сервера\nВо время обновления старый и новый код какое-то время работают вместе. Если миграция сразу переименует столбец, старый код упадёт. Поэтому опасное изменение делят:\n- добавить новый столбец, пока необязательный, и выложить код, который пишет в оба;\n- перенести старые данные;\n- выложить код, который читает только новый, и лишь потом удалить старый столбец.\n\nМиграции выполняют отдельной командой **до** запуска новой версии. Если вызывать `upgrade` при старте приложения, четыре процесса начнут менять базу одновременно.\n\n## Типичные ошибки\n- Движок создаётся внутри обработчика: на каждый запрос новый пул, соединения кончаются.\n- `async def` с обычной `Session`: сервер стоит, пока отвечает база.\n- `commit` в каждом методе репозитория: половина заказа сохранена, половина нет.\n- Проверка «нет ли такого» без ограничения `UNIQUE` в базе.\n- `create_all` на рабочем сервере вместо миграций.\n- Автоматическая миграция выполнена без чтения: переименование превратилось в удаление.\n\n## Итоги\n- Движок один на процесс, сессия одна на запрос, транзакция — один запрос целиком.\n- Зависимость открывает сессию, сохраняет при успехе, откатывает при ошибке — до отправки ответа.\n- Модель описывает таблицу, схема — JSON; их связывает `from_attributes`.\n- Уникальность охраняет база, `IntegrityError` переводим в `409`.\n- Репозиторий прячет запросы и не вызывает `commit`.\n- В асинхронном варианте нет ленивой загрузки: просите связи заранее.\n- Alembic ведёт цепочку миграций; файл читают глазами, выполняют до запуска.",
  "tasks": [
   {
    "q": "Проверьте, хватит ли базе соединений при таких настройках приложения.\n\nВходные данные:\nОдна строка из пяти целых чисел через пробел: servers — число серверов (1–50), workers — процессов на каждом (1–64), pool_size (1–100), max_overflow (0–100) и limit — предел соединений базы (10–10000).\n\nВыходные данные:\nДве строки. Первая — «max=N»: сколько соединений могут занять все процессы. Вторая: «ok», если N не больше limit − 10 (десять соединений оставляем для администратора); иначе «pool_size=K» — наибольшее значение pool_size от 1, при котором с тем же max_overflow всё поместится, или «невозможно», если такого нет.",
    "lang": "python",
    "starter": "",
    "solution": "servers, workers, pool_size, overflow, limit = map(int, input().split())\nprocesses = servers * workers\ntotal = processes * (pool_size + overflow)\nfree = limit - 10\nprint(f\"max={total}\")\nif total <= free:\n    print(\"ok\")\nelse:\n    best = free // processes - overflow\n    print(f\"pool_size={best}\" if best >= 1 else \"невозможно\")",
    "method": "Пул у каждого процесса свой, поэтому умножаем на число процессов, а не только серверов. Чтобы найти границу, делим доступные соединения поровну с округлением вниз и вычитаем запас max_overflow. Если соединений всё равно мало, между приложением и PostgreSQL ставят посредника, например PgBouncer.",
    "tests": [
     {
      "input": "2 4 5 10 100",
      "expected": "max=120\npool_size=1"
     },
     {
      "input": "1 2 5 10 100",
      "expected": "max=30\nok"
     },
     {
      "input": "4 8 10 5 100",
      "expected": "max=480\nневозможно"
     }
    ]
   },
   {
    "q": "Опишите книгу дважды: как таблицу и как ответ API. Класс Base и все импорты уже есть.\n\nЧто нужно написать:\nМодель SQLAlchemy Book: таблица books; id — целое, первичный ключ; sku — строка String(20), уникальная; title — строка String(100); cost — целое. Затем схему Pydantic BookOut, которая умеет читать атрибуты объекта и содержит только id, sku и title.",
    "lang": "text",
    "starter": "",
    "solution": "class Book(Base):\n    __tablename__ = \"books\"\n\n    id: Mapped[int] = mapped_column(primary_key=True)\n    sku: Mapped[str] = mapped_column(String(20), unique=True)\n    title: Mapped[str] = mapped_column(String(100))\n    cost: Mapped[int]\n\n\nclass BookOut(BaseModel):\n    model_config = ConfigDict(from_attributes=True)\n\n    id: int\n    sku: str\n    title: str",
    "method": "Уникальность артикула живёт в таблице: только база устоит перед двумя запросами сразу. Закупочной цены cost нет в схеме, поэтому клиент её не увидит, даже если обработчик вернёт объект модели целиком. Столбец без дополнительных свойств достаточно объявить через Mapped.",
    "tests": [
     {
      "check": "(t => { const c = (t.match(/^class\\s+Book\\(\\s*Base\\s*\\)\\s*:([\\s\\S]*?)(?=^class\\s|$(?![\\s\\S]))/m) || [])[1] || \"\"; return /__tablename__\\s*=\\s*[\"']books[\"']/.test(c) && /\\bid\\s*:\\s*Mapped\\[int\\]\\s*=\\s*mapped_column\\([^\\n]*primary_key\\s*=\\s*True/.test(c); })(code.replace(/#.*$/gm, \"\"))",
      "label": "Модель Book с таблицей и первичным ключом"
     },
     {
      "check": "(t => { const c = (t.match(/^class\\s+Book\\(\\s*Base\\s*\\)\\s*:([\\s\\S]*?)(?=^class\\s|$(?![\\s\\S]))/m) || [])[1] || \"\"; return /\\bsku\\s*:\\s*Mapped\\[str\\]\\s*=\\s*mapped_column\\((?=[^\\n]*String\\(\\s*(length\\s*=\\s*)?20\\s*\\))(?=[^\\n]*unique\\s*=\\s*True)/.test(c) && /\\btitle\\s*:\\s*Mapped\\[str\\]\\s*=\\s*mapped_column\\(\\s*String\\(\\s*(length\\s*=\\s*)?100\\s*\\)/.test(c) && /\\bcost\\s*:\\s*Mapped\\[int\\]/.test(c); })(code.replace(/#.*$/gm, \"\"))",
      "label": "Столбцы sku, title и cost"
     },
     {
      "check": "(t => { const c = (t.match(/^class\\s+BookOut\\(\\s*BaseModel\\s*\\)\\s*:([\\s\\S]*?)(?=^class\\s|$(?![\\s\\S]))/m) || [])[1] || \"\"; return /model_config\\s*=\\s*(ConfigDict\\([^\\n]*from_attributes\\s*=\\s*True|\\{[^\\n]*[\"']from_attributes[\"']\\s*:\\s*True)/.test(c) && /^\\s+id\\s*:\\s*int\\b/m.test(c) && /^\\s+sku\\s*:\\s*str\\b/m.test(c) && /^\\s+title\\s*:\\s*str\\b/m.test(c) && !/\\bcost\\b/.test(c); })(code.replace(/#.*$/gm, \"\"))",
      "label": "Схема читает атрибуты и не показывает cost"
     }
    ]
   },
   {
    "q": "Покупатель берёт 2 экземпляра книги с номером 7. Спишите их так, чтобы при одновременных покупках остаток не ушёл в минус.\n\nТаблицы:\nbooks(id — номер, title — название, stock — остаток, целое число не меньше 0). Книги с номером 7 может не быть.\n\nВыходные данные:\nПервая команда одним действием уменьшает остаток книги 7 на 2, но только если экземпляров достаточно. Вторая команда показывает id и stock всех книг, по возрастанию id.",
    "lang": "sql",
    "starter": "",
    "solution": "UPDATE books SET stock = stock - 2 WHERE id = 7 AND stock >= 2;\nSELECT id, stock FROM books ORDER BY id;",
    "method": "Проверка остатка и списание стоят в одной команде, поэтому второй покупатель увидит уже новый остаток. Отдельный SELECT перед UPDATE оставил бы щель между чтением и записью. Сервер понимает результат по числу изменённых строк: ноль значит, что книги нет или её не хватило.",
    "tests": [
     {
      "setup": "CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, stock INTEGER);\nINSERT INTO books VALUES (1, 'Мы', 5), (7, 'Дюна', 2);",
      "expected": "1|5\n7|0"
     },
     {
      "setup": "CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, stock INTEGER);\nINSERT INTO books VALUES (3, 'Эдем', 4), (7, 'Дюна', 1);",
      "expected": "3|4\n7|1"
     },
     {
      "setup": "CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, stock INTEGER);\nINSERT INTO books VALUES (8, 'Солярис', 9), (7, 'Дюна', 10), (2, 'Мы', 0);",
      "expected": "2|0\n7|8\n8|9"
     }
    ]
   },
   {
    "q": "Повторите работу from_attributes: превратите объекты моделей в словари по описанию схемы, в том числе вложенные.\n\nВходные данные:\nДве строки JSON. Первая — данные объекта: вложенные объекты и списки станут объектами с атрибутами, это делает заготовка. Вторая — схема: объект, где ключ — имя поля, а значение — null (взять как есть), вложенная схема (для связанного объекта или null) или список из одной схемы (для списка объектов).\n\nВыходные данные:\nОдна строка JSON (json.dumps с ensure_ascii=False) только с полями схемы и в её порядке. Если у объекта нет нужного атрибута — строка «нет поля ПУТЬ», где путь — имена через точку, например author.name; номера элементов списка не пишутся. Сообщается о первом недостающем поле.",
    "lang": "python",
    "starter": "import json\nfrom types import SimpleNamespace\n\ndef read(obj, schema, path=\"\"):\n    ...   # верните словарь или бросьте LookupError с путём\n\ndata = json.loads(input(), object_hook=lambda d: SimpleNamespace(**d))\nschema = json.loads(input())\ntry:\n    print(json.dumps(read(data, schema), ensure_ascii=False))\nexcept LookupError as e:\n    print(\"нет поля\", e)",
    "solution": "import json\nfrom types import SimpleNamespace\n\ndef read(obj, schema, path=\"\"):\n    result = {}\n    for name, rule in schema.items():\n        if not hasattr(obj, name):\n            raise LookupError(path + name)\n        value = getattr(obj, name)\n        if isinstance(rule, list):\n            value = [read(item, rule[0], f\"{path}{name}.\") for item in value]\n        elif rule is not None and value is not None:\n            value = read(value, rule, f\"{path}{name}.\")\n        result[name] = value\n    return result\n\ndata = json.loads(input(), object_hook=lambda d: SimpleNamespace(**d))\nschema = json.loads(input())\ntry:\n    print(json.dumps(read(data, schema), ensure_ascii=False))\nexcept LookupError as e:\n    print(\"нет поля\", e)",
    "method": "Идём по схеме, а не по объекту: лишние атрибуты вроде закупочной цены просто не попадут в ответ. Для вложенных данных функция вызывает себя с удлинённым путём. В настоящей модели каждое обращение getattr к связи может оказаться походом в базу — вот откуда берётся проблема N+1.",
    "tests": [
     {
      "input": "{\"id\": 1, \"title\": \"Мы\", \"cost\": 90, \"author\": {\"id\": 5, \"name\": \"Замятин\"}}\n{\"title\": null, \"author\": {\"name\": null}}",
      "expected": "{\"title\": \"Мы\", \"author\": {\"name\": \"Замятин\"}}"
     },
     {
      "input": "{\"id\": 2, \"author\": null, \"reviews\": [{\"stars\": 5, \"ip\": \"10.0.0.1\"}, {\"stars\": 3, \"ip\": \"10.0.0.2\"}]}\n{\"id\": null, \"author\": {\"name\": null}, \"reviews\": [{\"stars\": null}]}",
      "expected": "{\"id\": 2, \"author\": null, \"reviews\": [{\"stars\": 5}, {\"stars\": 3}]}"
     },
     {
      "input": "{\"id\": 3, \"author\": {\"id\": 8}}\n{\"id\": null, \"author\": {\"name\": null}}",
      "expected": "нет поля author.name"
     }
    ]
   },
   {
    "q": "Напишите репозиторий книг поверх sqlite3. Он не знает о кодах HTTP и не вызывает commit; сценарий есть в заготовке.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 30), далее n команд: «add АРТИКУЛ ГОД», «find АРТИКУЛ», «page ГОД LIMIT OFFSET» (книги не старше этого года издания, то есть year >= ГОД, по возрастанию года, затем id).\n\nВыходные данные:\nПо строке на команду. Add — «201 ID»; если артикул занят — «409». Find — «200 АРТИКУЛ ГОД» или «404». Page — «200 [АРТИКУЛЫ через пробел] total=N», где N — число подходящих книг без учёта страницы.",
    "lang": "python",
    "starter": "import sqlite3\n\nclass SkuTaken(Exception):\n    pass\n\nclass BookRepository:\n    def __init__(self, connection):\n        self.connection = connection\n\n    # допишите add(sku, year) -> id, find(sku) -> (sku, year) или None,\n    # page(year, limit, offset) -> (список артикулов, общее число)\n\nconnection = sqlite3.connect(\":memory:\")\nconnection.execute(\"CREATE TABLE books (id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE, year INTEGER NOT NULL)\")\nbooks = BookRepository(connection)\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"add\":\n        try:\n            print(201, books.add(args[0], int(args[1])))\n        except SkuTaken:\n            print(409)\n    elif command == \"find\":\n        book = books.find(args[0])\n        print(*((200, *book) if book else (404,)))\n    else:\n        rows, total = books.page(*map(int, args))\n        print(f\"200 [{' '.join(rows)}] total={total}\")",
    "solution": "import sqlite3\n\nclass SkuTaken(Exception):\n    pass\n\nclass BookRepository:\n    def __init__(self, connection):\n        self.connection = connection\n\n    def add(self, sku, year):\n        try:\n            cursor = self.connection.execute(\"INSERT INTO books (sku, year) VALUES (?, ?)\", (sku, year))\n        except sqlite3.IntegrityError as e:\n            raise SkuTaken(sku) from e\n        return cursor.lastrowid\n\n    def find(self, sku):\n        return self.connection.execute(\"SELECT sku, year FROM books WHERE sku = ?\", (sku,)).fetchone()\n\n    def page(self, year, limit, offset):\n        total = self.connection.execute(\"SELECT COUNT(*) FROM books WHERE year >= ?\", (year,)).fetchone()[0]\n        rows = self.connection.execute(\n            \"SELECT sku FROM books WHERE year >= ? ORDER BY year, id LIMIT ? OFFSET ?\",\n            (year, limit, offset),\n        )\n        return [sku for (sku,) in rows], total\n\nconnection = sqlite3.connect(\":memory:\")\nconnection.execute(\"CREATE TABLE books (id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE, year INTEGER NOT NULL)\")\nbooks = BookRepository(connection)\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"add\":\n        try:\n            print(201, books.add(args[0], int(args[1])))\n        except SkuTaken:\n            print(409)\n    elif command == \"find\":\n        book = books.find(args[0])\n        print(*((200, *book) if book else (404,)))\n    else:\n        rows, total = books.page(*map(int, args))\n        print(f\"200 [{' '.join(rows)}] total={total}\")",
    "method": "Занятый артикул обнаруживает сама база, а репозиторий переводит её ошибку на язык магазина. Значения передаются через знаки вопроса: так невозможна SQL-инъекция. Количество считаем с тем же условием, но без LIMIT. Вторая сортировка по id делает порядок однозначным, когда годы совпали.",
    "tests": [
     {
      "input": "5\nadd A-1 1965\nadd A-2 1924\nadd A-1 2000\nfind A-2\nfind A-3",
      "expected": "201 1\n201 2\n409\n200 A-2 1924\n404"
     },
     {
      "input": "5\nadd x 1961\nadd y 1950\nadd z 1961\npage 1960 1 1\npage 1900 10 0",
      "expected": "201 1\n201 2\n201 3\n200 [z] total=2\n200 [y x z] total=3"
     },
     {
      "input": "3\npage 2000 5 0\nfind a\nadd a 1999",
      "expected": "200 [] total=0\n404\n201 1"
     }
    ]
   },
   {
    "q": "Оформите заказ целиком или никак: товары списываются и заказ записывается в одной транзакции.\n\nВходные данные:\nПервая строка — остатки парами «товар=число» через пробел. Вторая — целое число n (от 1 до 20), далее n заказов: строка с парами «товар=число» через пробел (числа от 1, товары внутри заказа не повторяются).\n\nВыходные данные:\nПо строке на заказ: «201 НОМЕР» (номера удачных заказов идут подряд с 1); «404 ТОВАР», если товара нет; «409 ТОВАР», если его не хватает — для первого неподходящего товара в порядке перечисления. После неудачи остатки должны остаться прежними. В конце строка с остатками «товар=число» через пробел в исходном порядке.",
    "lang": "python",
    "starter": "",
    "solution": "import sqlite3\n\nclass OrderError(Exception):\n    pass\n\ndef place(connection, items):\n    with connection:\n        for item in items:\n            name, count = item.split(\"=\")\n            done = connection.execute(\n                \"UPDATE goods SET stock = stock - ? WHERE name = ? AND stock >= ?\",\n                (int(count), name, int(count)),\n            )\n            if done.rowcount == 0:\n                known = connection.execute(\"SELECT 1 FROM goods WHERE name = ?\", (name,)).fetchone()\n                raise OrderError(f\"{409 if known else 404} {name}\")\n        return connection.execute(\"INSERT INTO orders (body) VALUES (?)\", (\" \".join(items),)).lastrowid\n\nconnection = sqlite3.connect(\":memory:\")\nconnection.execute(\"CREATE TABLE goods (id INTEGER PRIMARY KEY, name TEXT UNIQUE, stock INTEGER)\")\nconnection.execute(\"CREATE TABLE orders (id INTEGER PRIMARY KEY, body TEXT)\")\nwith connection:\n    connection.executemany(\"INSERT INTO goods (name, stock) VALUES (?, ?)\",\n                           [pair.split(\"=\") for pair in input().split()])\n\nfor _ in range(int(input())):\n    try:\n        print(201, place(connection, input().split()))\n    except OrderError as e:\n        print(e)\nrows = connection.execute(\"SELECT name, stock FROM goods ORDER BY id\")\nprint(*(f\"{name}={stock}\" for name, stock in rows))",
    "method": "Конструкция «with connection» у sqlite3 делает commit при успехе и rollback при исключении — как наша зависимость с сессией. Поэтому достаточно бросить ошибку на любом шаге, и уже списанные товары вернутся сами. Решение без базы тоже возможно: сначала проверить все позиции, потом списывать, но при одновременных заказах оно ненадёжно.",
    "tests": [
     {
      "input": "tea=5 milk=2\n3\ntea=2 milk=3\ntea=2 milk=1\ntea=4",
      "expected": "409 milk\n201 1\n409 tea\ntea=3 milk=1"
     },
     {
      "input": "pen=1\n3\npen=1 ink=1\npen=1\npen=1",
      "expected": "404 ink\n201 1\n409 pen\npen=0"
     },
     {
      "input": "a=3 b=3 c=0\n2\na=1 b=1\nb=2 a=2",
      "expected": "201 1\n201 2\na=0 b=0 c=0"
     }
    ]
   },
   {
    "q": "Переведите обработчик на асинхронную работу с базой.\n\nЧто нужно написать:\nТот же обработчик read_author как корутину. Параметр db теперь имеет тип AsyncDb (AsyncSession из зависимости). Автора получите одним запросом select(Author) с условием по номеру и заранее загруженными книгами author.books через selectinload. Адрес, имя, проверка на None с ошибкой 404 и ответ остаются прежними. Импорты уже есть.",
    "lang": "text",
    "starter": "@app.get(\"/authors/{author_id}\")\ndef read_author(author_id: int, db: Db) -> AuthorOut:\n    author = db.get(Author, author_id)\n    if author is None:\n        raise HTTPException(404, \"Автор не найден\")\n    return author",
    "solution": "@app.get(\"/authors/{author_id}\")\nasync def read_author(author_id: int, db: AsyncDb) -> AuthorOut:\n    query = (\n        select(Author)\n        .where(Author.id == author_id)\n        .options(selectinload(Author.books))\n    )\n    author = await db.scalar(query)\n    if author is None:\n        raise HTTPException(404, \"Автор не найден\")\n    return author",
    "method": "Схема ответа прочитает author.books уже после запроса, а ленивой загрузки в асинхронной сессии нет: без selectinload клиент получил бы 500. Метод scalar возвращает первый объект или None и требует await. Если await забыть, author окажется корутиной, проверка на None пройдёт, и ошибка проявится далеко от причины.",
    "tests": [
     {
      "check": "(t => /@app\\.get\\(\\s*[\"']\\/authors\\/\\{author_id\\}[\"']\\s*\\)\\s*\\n\\s*async\\s+def\\s+read_author\\(\\s*author_id\\s*:\\s*int\\s*,\\s*db\\s*:\\s*AsyncDb\\s*,?\\s*\\)\\s*->\\s*AuthorOut\\s*:/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Обработчик стал корутиной и получает AsyncDb"
     },
     {
      "check": "(t => /select\\(\\s*Author\\s*\\)/.test(t) && (/\\.(where|filter)\\(\\s*(Author\\.id\\s*==\\s*author_id|author_id\\s*==\\s*Author\\.id)\\s*\\)/.test(t) || /\\.filter_by\\(\\s*id\\s*=\\s*author_id\\s*\\)/.test(t)) && /\\.options\\(\\s*selectinload\\(\\s*Author\\.books\\s*\\)\\s*,?\\s*\\)/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Запрос ищет по номеру и загружает книги"
     },
     {
      "check": "(t => /await\\s+db\\.(scalar|scalars|execute)\\(/.test(t) && !/(?<!await\\s)db\\.(scalar|scalars|execute|get)\\(/.test(t) && /if\\s+(author\\s+is\\s+None|not\\s+author)\\s*:\\s*\\n\\s*raise\\s+HTTPException\\(\\s*(status_code\\s*=\\s*)?404\\b/.test(t) && /return\\s+author\\b/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Обращение к базе ждут, ответ 404 сохранён"
     }
    ]
   },
   {
    "q": "Проект уже настроен для Alembic. В модель добавили столбец, проведите изменение через миграцию.\n\nЧто нужно написать:\nПять команд терминала по порядку: создать миграцию автоматически, сравнив модели с базой, с пояснением add rating; показать SQL обновления до последней миграции, не выполняя его; выполнить все новые миграции; посмотреть, на какой миграции сейчас база; проверить, что модели и база больше не различаются.",
    "lang": "bash",
    "starter": "",
    "solution": "alembic revision --autogenerate -m \"add rating\"\nalembic upgrade head --sql\nalembic upgrade head\nalembic current\nalembic check",
    "method": "Между первой и второй командой файл миграции открывают и читают: автоматика не отличит переименование от удаления. Ключ --sql работает вхолостую, поэтому им удобно показать изменения администратору базы. Команда check нужна прежде всего в проверках перед слиянием: она завершается ошибкой, если миграцию забыли.",
    "tests": [
     {
      "check": "cmds.length === 5 && cmds[0].name === \"alembic\" && cmds[0].pos[0] === \"revision\" && cmds[0].pos.includes(\"--autogenerate\") && (cmds[0].pos.some((p, i, a) => (p === \"-m\" || p === \"--message\") && a[i + 1] === \"add rating\") || cmds[0].pos.some(p => /^(-m=?|--message=)add rating$/.test(p)))",
      "label": "Миграция создана автоматически и с пояснением"
     },
     {
      "check": "cmds.length === 5 && cmds[1].name === \"alembic\" && cmds[1].pos.filter(p => p !== \"--sql\").join(\" \") === \"upgrade head\" && cmds[1].pos.includes(\"--sql\") && cmds[2].name === \"alembic\" && /^upgrade heads?$/.test(cmds[2].pos.join(\" \"))",
      "label": "Сначала показан SQL, затем миграции выполнены"
     },
     {
      "check": "cmds.length === 5 && cmds[3].name === \"alembic\" && /^current( -v| --verbose)?$/.test(cmds[3].pos.join(\" \")) && cmds[4].name === \"alembic\" && cmds[4].pos.join(\" \") === \"check\"",
      "label": "Проверены положение базы и совпадение с моделями"
     }
    ]
   },
   {
    "q": "Повторите alembic upgrade head: по файлам миграций определите, что осталось выполнить.\n\nВходные данные:\nПервая строка — номер миграции, на которой сейчас база, или «-», если база пустая. Вторая — целое число n (от 1 до 50), далее n строк «НОМЕР ПРЕДЫДУЩАЯ пояснение»; у первой миграции предыдущая — «-», пояснение состоит из одного или нескольких слов. Файлы идут в случайном порядке, цепочка начинается с одной миграции, номер базы есть среди файлов.\n\nВыходные данные:\nЕсли у цепочки несколько концов — строка «Multiple heads: » и номера концов по алфавиту через запятую с пробелом. Иначе строки «Running upgrade ПРЕДЫДУЩАЯ -> НОМЕР, пояснение» в порядке выполнения; для первой миграции вместо предыдущей — пусто, то есть «Running upgrade  -> НОМЕР». Если выполнять нечего — «up to date».",
    "lang": "python",
    "starter": "",
    "solution": "current = input().strip()\nparent, note = {}, {}\nfor _ in range(int(input())):\n    number, previous, text = input().split(maxsplit=2)\n    parent[number], note[number] = previous, text\n\nheads = sorted(set(parent) - set(parent.values()))\nif len(heads) > 1:\n    print(\"Multiple heads:\", \", \".join(heads))\nelse:\n    path, number = [], heads[0]\n    while number != current and number != \"-\":\n        path.append(number)\n        number = parent[number]\n    for number in reversed(path):\n        previous = parent[number] if parent[number] != \"-\" else \"\"\n        print(f\"Running upgrade {previous} -> {number}, {note[number]}\")\n    if not path:\n        print(\"up to date\")",
    "method": "Каждая миграция помнит только предыдущую, поэтому идём от конца к началу и потом переворачиваем список. Конец цепочки — номер, на который никто не ссылается; его даёт разность множеств. Два конца означают, что миграции создали в двух ветках Git, и автоматически выбрать порядок нельзя.",
    "tests": [
     {
      "input": "a1\n4\nc3 b2 add stock\na1 - create books\nd4 c3 add rating\nb2 a1 add author",
      "expected": "Running upgrade a1 -> b2, add author\nRunning upgrade b2 -> c3, add stock\nRunning upgrade c3 -> d4, add rating"
     },
     {
      "input": "-\n2\nb2 a1 add year\na1 - create books",
      "expected": "Running upgrade  -> a1, create books\nRunning upgrade a1 -> b2, add year"
     },
     {
      "input": "a1\n4\na1 - create books\nf9 b2 add price\nb2 a1 add author\ne5 b2 add stock",
      "expected": "Multiple heads: e5, f9"
     }
    ]
   },
   {
    "q": "Напишите маленький autogenerate: сравните описание моделей с настоящей базой SQLite и выведите команды миграции.\n\nВходные данные:\nПервая строка — команды SQL, создающие таблицы базы, в одной строке через точку с запятой (может быть «-», тогда база пустая). Вторая строка — описание моделей в JSON: {\"таблица\": {\"столбец\": \"ТИП\", ...}, ...}; типы — INTEGER или TEXT.\n\nВыходные данные:\nПо строке на изменение. Сначала новые таблицы в порядке моделей: «create_table ТАБЛИЦА (столбцы через запятую с пробелом)». Затем для таблиц, которые есть и там и там, в порядке моделей: «add_column ТАБЛИЦА.СТОЛБЕЦ ТИП» в порядке модели, потом «alter_type ТАБЛИЦА.СТОЛБЕЦ СТАРЫЙ -> НОВЫЙ» в порядке модели, потом «drop_column ТАБЛИЦА.СТОЛБЕЦ» в порядке базы. В конце лишние таблицы базы по алфавиту: «drop_table ТАБЛИЦА». Если изменений нет — «No changes».",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport sqlite3\n\nscript = input().strip()\nmodels = json.loads(input())\n\nconnection = sqlite3.connect(\":memory:\")\nif script != \"-\":\n    connection.executescript(script)\nnames = connection.execute(\"SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name\").fetchall()\nbase = {}\nfor (table,) in names:\n    columns = connection.execute(\"SELECT name, type FROM pragma_table_info(?) ORDER BY cid\", (table,))\n    base[table] = dict(columns.fetchall())\n\nchanges = []\nfor table, columns in models.items():\n    if table not in base:\n        changes.append(f\"create_table {table} ({', '.join(columns)})\")\nfor table, columns in models.items():\n    if table not in base:\n        continue\n    old = base[table]\n    changes += [f\"add_column {table}.{name} {kind}\" for name, kind in columns.items() if name not in old]\n    changes += [f\"alter_type {table}.{name} {old[name]} -> {kind}\"\n                for name, kind in columns.items() if name in old and old[name] != kind]\n    changes += [f\"drop_column {table}.{name}\" for name in old if name not in columns]\nchanges += [f\"drop_table {table}\" for table in base if table not in models]\nprint(\"\\n\".join(changes) or \"No changes\")",
    "method": "База сама рассказывает о себе: список таблиц лежит в sqlite_master, столбцы возвращает pragma_table_info. Обе стороны приводим к одинаковым словарям, и дальше работает обычное сравнение ключей и значений. Во втором примере видно, почему миграции читают глазами: переименование выглядит как удаление и добавление, и данные старого столбца пропали бы.",
    "tests": [
     {
      "input": "CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT); CREATE TABLE logs (id INTEGER)\n{\"books\": {\"id\": \"INTEGER\", \"title\": \"TEXT\", \"stock\": \"INTEGER\"}, \"authors\": {\"id\": \"INTEGER\", \"name\": \"TEXT\"}}",
      "expected": "create_table authors (id, name)\nadd_column books.stock INTEGER\ndrop_table logs"
     },
     {
      "input": "CREATE TABLE users (id INTEGER PRIMARY KEY, title TEXT, age TEXT)\n{\"users\": {\"id\": \"INTEGER\", \"name\": \"TEXT\", \"age\": \"INTEGER\"}}",
      "expected": "add_column users.name TEXT\nalter_type users.age TEXT -> INTEGER\ndrop_column users.title"
     },
     {
      "input": "CREATE TABLE a (id INTEGER)\n{\"a\": {\"id\": \"INTEGER\"}}",
      "expected": "No changes"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Сколько движков SQLAlchemy нужно обычному приложению?",
    "o": [
     "По одному на каждый запрос клиента",
     "Один на процесс, созданный при запуске",
     "По одному на каждую таблицу базы",
     "По одному на каждый файл с роутером"
    ],
    "a": 1,
    "e": "В движке живёт пул соединений. Новый движок в каждом запросе лишает пул смысла и исчерпывает соединения."
   },
   {
    "q": "Почему нельзя иметь одну сессию на всё приложение?",
    "o": [
     "Сессия закрывается сама через минуту",
     "Запросы смешают изменения и ошибки",
     "Сессия умеет выполнять только один запрос",
     "Тогда не будет работать документация"
    ],
    "a": 1,
    "e": "Сессия ведёт транзакцию. Общая транзакция разных пользователей сохранит чужие недоделанные изменения."
   },
   {
    "q": "Чем flush отличается от commit?",
    "o": [
     "Сохраняет данные навсегда, но медленнее",
     "Отправляет SQL, но транзакцию не завершает",
     "Очищает сессию от загруженных объектов",
     "Работает только с асинхронным движком"
    ],
    "a": 1,
    "e": "После flush известен id новой строки, но изменения ещё можно откатить."
   },
   {
    "q": "Зачем отдельно описывать модель таблицы и схему ответа?",
    "o": [
     "Чтобы внутренние столбцы не ушли клиенту",
     "Так требует синтаксис SQLAlchemy",
     "Чтобы ответы приходили быстрее",
     "Чтобы не писать миграции для таблиц"
    ],
    "a": 0,
    "e": "Таблица и JSON меняются по разным причинам. В схеме перечислено только то, что можно показать."
   },
   {
    "q": "Вы проверили, что почта свободна, и вставили строку. Зачем ещё UNIQUE в базе?",
    "o": [
     "Чтобы запрос SELECT выполнялся дважды",
     "Без него нельзя поймать исключение в Python",
     "Чтобы почта хранилась в нижнем регистре",
     "Между проверкой и вставкой успеет другой запрос"
    ],
    "a": 3,
    "e": "Надёжную уникальность даёт только база. Нарушение приходит как IntegrityError, его переводят в 409."
   },
   {
    "q": "Почему репозиторий не должен вызывать commit?",
    "o": [
     "Он не знает, последний ли это шаг операции",
     "Commit разрешён только в асинхронном коде",
     "Commit внутри класса всегда бросает ошибку",
     "Репозиторий работает вообще без сессии"
    ],
    "a": 0,
    "e": "Заказ состоит из нескольких шагов. Фиксирует их вместе тот, кто управляет запросом, — зависимость."
   },
   {
    "q": "Что будет при чтении author.books в асинхронной сессии без selectinload?",
    "o": [
     "Вернётся пустой список книг",
     "Книги загрузятся, но медленнее",
     "Ошибка MissingGreenlet",
     "Вернётся корутина, которую надо ждать"
    ],
    "a": 2,
    "e": "Ленивая загрузка должна сходить в базу, а в обычном чтении атрибута негде написать await."
   },
   {
    "q": "Alembic предложил удалить таблицу, хотя модель в проекте есть. В чём вероятная причина?",
    "o": [
     "В таблице слишком много строк",
     "Файл с моделью не импортирован в env.py",
     "У таблицы нет первичного ключа",
     "Миграцию запустили дважды подряд"
    ],
    "a": 1,
    "e": "Base.metadata знает только об импортированных моделях. Остальные таблицы кажутся лишними."
   },
   {
    "q": "Что делает команда alembic check?",
    "o": [
     "Выполняет все новые миграции",
     "Показывает SQL последней миграции",
     "Сообщает, что модели и база различаются",
     "Проверяет скорость запросов к базе"
    ],
    "a": 2,
    "e": "Она завершается ошибкой, если для изменений в моделях не создана миграция. Удобно для автоматических проверок."
   },
   {
    "q": "Почему миграции не запускают внутри приложения при старте?",
    "o": [
     "Несколько процессов начнут менять базу сразу",
     "Alembic нельзя установить вместе с FastAPI",
     "Миграции работают только при включённой документации",
     "При старте ещё нет переменных окружения"
    ],
    "a": 0,
    "e": "Миграцию выполняют отдельным шагом до запуска новой версии, ровно один раз."
   }
  ]
 },
 {
  "id": "fa-3-5",
  "body": "## Вход, который нельзя обойти\nВ обзоре OAuth2 токеном была случайная строка из словаря, а пользователь — записью рядом. Сегодня соберём настоящий вход: надёжное хранение паролей, подписанный токен со сроком, обновление без повторного ввода пароля и права.\n\nВесь путь выглядит так:\n```text\n1. Клиент присылает логин и пароль            POST /token\n2. Сервер сверяет пароль с хешем из базы\n3. Сервер выдаёт короткий access и длинный refresh\n4. Клиент прикладывает access к запросам      Authorization: Bearer ...\n5. Access истёк: клиент меняет refresh на новую пару\n```\nНа каждом шаге есть свои ловушки, и большинство взломов API начинается именно с них.\n\n## Хеширование паролей\nЗачем нужны соль и медленная функция, вы знаете из Flask. Там хеш считал Werkzeug. В FastAPI своего инструмента нет, берут отдельный пакет. Сегодня первый выбор — алгоритм **Argon2id**: он требует не только времени, но и много памяти, поэтому перебор на видеокартах обходится дорого.\n```python\nfrom argon2 import PasswordHasher                       # pip install argon2-cffi\nfrom argon2.exceptions import VerifyMismatchError\n\nhasher = PasswordHasher()\nstored = hasher.hash(\"кот на крыше\")\nprint(stored[:29])                                      # $argon2id$v=19$m=65536,t=3,p=\n\nprint(hasher.verify(stored, \"кот на крыше\"))            # True\ntry:\n    hasher.verify(stored, \"пёс\")\nexcept VerifyMismatchError:\n    print(\"пароль не подошёл\")                          # пароль не подошёл\n\nold = PasswordHasher(time_cost=1).hash(\"кот на крыше\")\nprint(hasher.check_needs_rehash(old))                   # True\n```\nЧитаем строку хеша: алгоритм `argon2id`, 65536 килобайт памяти, три прохода, дальше — число потоков, соль и сам хеш. Всё нужное для проверки лежит внутри, отдельный столбец для соли не нужен.\n\nМетод `check_needs_rehash` помогает усилить защиту со временем. Компьютеры ускорились — вы подняли параметры. Пересчитать старые хеши нельзя, паролей вы не знаете. Но при удачном входе пароль как раз у вас в руках: в эту секунду и сохраните новый хеш.\n\nВ документации FastAPI встретится пакет `pwdlib` — удобная обёртка над тем же Argon2. В старых проектах живёт `passlib`, он давно не обновляется.\n\n### Не подсказывайте, кто зарегистрирован\nВот вход, который выглядит правильно:\n```text\nесли пользователя нет        -> «Нет такого пользователя»       ответ за 1 мс\nесли пароль не подошёл       -> «Неверный пароль»               ответ за 60 мс\n```\nЗлоумышленник перебирает почтовые адреса и узнаёт, кто у вас зарегистрирован. Даже если сделать тексты одинаковыми, выдаст время: для несуществующего пользователя медленный хеш не считался. Решение — **всегда** проверять хеш. Если пользователя нет, проверяют заранее посчитанный хеш-заглушку, а ответ в обоих случаях один: «Неверный логин или пароль».\n\nЕщё два правила:\n- ограничьте длину пароля сверху, например 128 символами: длиннее всё равно никто не введёт, а сервер не будет разбирать мегабайты;\n- хеширование занимает процессор. В `async def` оно остановит все запросы, поэтому вход пишите через `def`.\n\n## JWT: токен, который проверяется без базы\nСлучайный токен нужно искать в базе при каждом запросе. **JWT** устроен иначе: данные лежат прямо в нём, а подпись доказывает, что их выдали вы. Три части через точку:\n```text\nзаголовок . данные . подпись\n{\"alg\":\"HS256\",\"typ\":\"JWT\"} . {\"sub\":\"7\",\"exp\":1900000000} . HMAC-SHA256\n```\nПервые две части — обычный JSON в записи Base64url. Это **не шифрование**. Прочитать их может каждый, ключ для этого не нужен:\n```python\nimport base64\nimport json\nimport jwt                                          # pip install pyjwt\n\nKEY = \"учебный-ключ-замените-случайным\"             # больше 32 байт\ntoken = jwt.encode({\"sub\": \"7\", \"role\": \"user\"}, KEY, algorithm=\"HS256\")\n\nmiddle = token.split(\".\")[1]\nmiddle += \"=\" * (-len(middle) % 4)                  # вернуть отброшенные знаки =\nprint(json.loads(base64.urlsafe_b64decode(middle)))\n# {'sub': '7', 'role': 'user'}\n```\nПоэтому в токен не кладут пароли, телефоны и внутренние заметки. Зато **изменить** данные незаметно нельзя: подпись перестанет сходиться, а посчитать новую без ключа не получится.\n\n### Стандартные поля\n- `sub` — кто: номер пользователя, обязательно **строкой**;\n- `exp` — до какого времени действует, в секундах с 1970 года;\n- `iat` — когда выдан;\n- `jti` — номер самого токена, чтобы можно было отозвать один;\n- `iss` и `aud` — кто выдал и для какой службы предназначен.\n\n### Проверка\n```python\nfrom datetime import datetime, timedelta, timezone\nimport jwt\n\nKEY = \"учебный-ключ-замените-случайным\"\nnow = datetime.now(timezone.utc)\n\ndef check(token):\n    try:\n        data = jwt.decode(token, KEY, algorithms=[\"HS256\"], options={\"require\": [\"exp\", \"sub\"]})\n        return \"пользователь \" + data[\"sub\"]\n    except jwt.InvalidTokenError as e:\n        return type(e).__name__\n\ngood = jwt.encode({\"sub\": \"7\", \"exp\": now + timedelta(minutes=15)}, KEY, algorithm=\"HS256\")\nold = jwt.encode({\"sub\": \"7\", \"exp\": now - timedelta(minutes=1)}, KEY, algorithm=\"HS256\")\nfake = jwt.encode({\"sub\": \"1\", \"exp\": now + timedelta(days=9)}, KEY + \"?\", algorithm=\"HS256\")\nunsigned = jwt.encode({\"sub\": \"1\", \"exp\": now + timedelta(days=9)}, None, algorithm=\"none\")\neternal = jwt.encode({\"sub\": \"7\"}, KEY, algorithm=\"HS256\")\n\nfor token in (good, old, fake, unsigned, eternal):\n    print(check(token))\n# пользователь 7\n# ExpiredSignatureError\n# InvalidSignatureError\n# InvalidAlgorithmError\n# MissingRequiredClaimError\n```\nВсе ошибки — наследники `InvalidTokenError`, так что хватает одного `except`.\n\nПочему список `algorithms` обязателен? Название алгоритма лежит в заголовке, а заголовок пишет клиент. Если верить ему, злоумышленник укажет `none` — «без подписи» — и станет кем угодно. Алгоритм выбирает сервер.\n\nПочему `require`? Токен без `exp` подписан верно и действовал бы вечно.\n\nКлюч создайте один раз командой `python -c \"import secrets; print(secrets.token_hex(32))\"` и храните в переменной окружения. Кто знает ключ, тот выпустит токен любого пользователя.\n\n## OAuth2 Password Flow\nЭто самый простой способ получить токен по стандарту OAuth2: клиент прямо присылает логин и пароль. Особенности, на которых ошибаются:\n- данные идут **формой**, а не JSON, поля называются строго `username` и `password`, даже если входят по почте. Нужен пакет `python-multipart`;\n- ответ содержит `access_token` и `token_type` со значением `bearer`;\n- полезно добавить `expires_in` — срок в секундах.\n\nPassword Flow годится, только когда клиент — ваше собственное приложение: пароль проходит через его руки. Чужим программам пароль не доверяют. Для «Войти через…» служит другой путь, Authorization Code с PKCE: пароль вводят на странице самого сервиса, а программа получает лишь код. В проекте новой версии стандарта, OAuth 2.1, парольный способ убран. Для своего сайта и мобильного приложения он по-прежнему работает, но выставлять его наружу не стоит.\n\n## Access и refresh\nКакой срок дать токену? Долгий опасен: украденный JWT нельзя отозвать, ведь сервер не ходит за ним в базу. Короткий неудобен: вводить пароль каждые 15 минут никто не станет. Поэтому токенов два:\n- **access** живёт 5–30 минут, прикладывается к каждому запросу, проверяется без базы;\n- **refresh** живёт дни или недели, отправляется только на один адрес `/refresh` и **хранится в базе** — значит, его можно отозвать.\n\nRefresh — обычная случайная строка. В базу пишут её SHA-256, как делали с токенами во Flask: украденная база не даст готовых ключей.\n\n### Ротация\nКаждый refresh одноразовый. Обменяли — старый погашен, выдан новый. Это даёт способ заметить кражу. Если погашенный токен пришёл **второй раз**, им владеют двое: хозяин и вор. Кто из них кто, неизвестно, поэтому отзывают всю цепочку, и обоим придётся вводить пароль.\n```python\nimport hashlib\nimport secrets\n\ntable = {}                       # хеш -> {\"user\", \"family\", \"used\"}\n\ndef digest(token):\n    return hashlib.sha256(token.encode()).hexdigest()\n\ndef issue(user, family=None):\n    token = secrets.token_urlsafe(32)\n    table[digest(token)] = {\"user\": user, \"family\": family or secrets.token_hex(8), \"used\": False}\n    return token\n\ndef rotate(token):\n    row = table.get(digest(token))\n    if row is None:\n        return None\n    if row[\"used\"]:                                       # повтор: токен украли\n        for key in [k for k, r in table.items() if r[\"family\"] == row[\"family\"]]:\n            del table[key]\n        return None\n    row[\"used\"] = True\n    return issue(row[\"user\"], row[\"family\"])\n\nfirst = issue(\"анна\")\nsecond = rotate(first)           # обычное обновление\nprint(second is not None)        # True\nprint(rotate(first))             # None\nprint(rotate(second))            # None\n```\nПоследняя строка самая интересная: `second` был годным, но после повтора `first` цепочку отозвали целиком.\n\n### Где клиенту хранить токены\nСайту в браузере refresh лучше отдавать в cookie с флагами `HttpOnly`, `Secure` и `SameSite`: скрипт страницы её не прочитает. В `localStorage` токен достанется любому чужому скрипту. Мобильное приложение использует защищённое хранилище системы.\n\n### Как выгнать пользователя сразу\nAccess доживёт свои минуты даже после выхода. Если это недопустимо, заведите у пользователя число `token_version` и положите его в токен. При смене пароля число увеличивают, и старые токены не совпадут. Цена — чтение пользователя из базы при каждом запросе; часто оно и так есть.\n\n## Роли и scopes\nДва похожих слова отвечают на разные вопросы:\n- **роль** — кто этот человек: `user`, `editor`, `admin`. Хранится в базе;\n- **scope** — что разрешено **этому токену**: `books:read`, `books:write`. Администратор может выдать программе токен только на чтение.\n\nПрава запроса — пересечение: токен не даёт больше, чем может сам пользователь.\n\nВ FastAPI для scopes есть `Security` — это `Depends` с перечнем прав. Зависимость узнаёт перечень через параметр типа `SecurityScopes`, где собраны требования всей цепочки:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI, HTTPException, Security\nfrom fastapi.security import OAuth2PasswordBearer, SecurityScopes\nfrom fastapi.testclient import TestClient\n\noauth2 = OAuth2PasswordBearer(\n    tokenUrl=\"token\",\n    scopes={\"books:read\": \"Читать книги\", \"books:write\": \"Изменять книги\"},\n)\ngranted = {\"t1\": {\"books:read\"}}                 # вместо разбора JWT\n\ndef check_scopes(need: SecurityScopes, token: Annotated[str, Depends(oauth2)]):\n    missing = [s for s in need.scopes if s not in granted.get(token, set())]\n    if missing:\n        raise HTTPException(\n            403, f\"Не хватает прав: {' '.join(missing)}\",\n            headers={\"WWW-Authenticate\": f'Bearer error=\"insufficient_scope\", scope=\"{need.scope_str}\"'},\n        )\n\napp = FastAPI()\n\n@app.get(\"/books\", dependencies=[Security(check_scopes, scopes=[\"books:read\"])])\ndef books():\n    return [\"Мы\"]\n\n@app.post(\"/books\", dependencies=[Security(check_scopes, scopes=[\"books:write\"])])\ndef create():\n    return \"создано\"\n\nclient = TestClient(app, headers={\"Authorization\": \"Bearer t1\"})\nprint(client.get(\"/books\").json())          # ['Мы']\nprint(client.post(\"/books\").json())         # {'detail': 'Не хватает прав: books:write'}\nprint(TestClient(app).get(\"/books\").json())          # {'detail': 'Not authenticated'}\n```\nДля маленького API хватит ролей: класс `RequireRole` из урока о зависимостях. Scopes нужны, когда к вам подключаются чужие программы. Список прав виден в документации, в окне кнопки Authorize.\n\n## API Security: о чём забывают чаще всего\n**Чужие записи.** Пользователь вошёл и просит `GET /orders/5`. Токен верный, роль подходит, но заказ не его. Если не проверить владельца, достаточно менять число в адресе. Это самая частая дыра в API. Надёжно — искать сразу с условием: `where(Order.id == order_id, Order.user_id == user.id)`. Не нашлось — `404`: так мы не подтверждаем, что заказ существует.\n\n**Перебор паролей.** Ограничьте число попыток на пару «логин и адрес», после превышения отвечайте `429`. Полностью запирать логин по числу ошибок опасно: злоумышленник запрёт кого захочет.\n\n**Права из тела запроса.** Поле `role` не должно приниматься при регистрации: клиент пришлёт `admin`.\n\n**Следы в журнале.** Не записывайте заголовок `Authorization` и тело `/token`.\n\n**Транспорт.** Токен даёт доступ любому, кто его увидел. Снаружи — только HTTPS.\n\n**401 и 403.** Токена нет или он негоден — `401` с заголовком `WWW-Authenticate`. Токен в порядке, но прав мало — `403`.\n\n## Всё вместе\nПолный вход с паролем, JWT и проверкой владельца. Пользователи и заказы лежат в словарях, чтобы пример запускался без базы:\n```python\nfrom datetime import datetime, timedelta, timezone\nfrom typing import Annotated\nimport jwt\nfrom argon2 import PasswordHasher\nfrom argon2.exceptions import VerifyMismatchError\nfrom fastapi import Depends, FastAPI, HTTPException\nfrom fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm\nfrom fastapi.testclient import TestClient\n\nKEY = \"учебный-ключ-замените-случайным\"       # в проекте — из настроек\nLIFETIME = timedelta(minutes=15)\nhasher = PasswordHasher()\nDUMMY = hasher.hash(\"заглушка\")\n\nusers = {\n    1: {\"id\": 1, \"login\": \"anna\", \"hash\": hasher.hash(\"кот-7\"), \"role\": \"user\"},\n    2: {\"id\": 2, \"login\": \"oleg\", \"hash\": hasher.hash(\"пёс-9\"), \"role\": \"admin\"},\n}\norders = {5: {\"id\": 5, \"user_id\": 1}, 6: {\"id\": 6, \"user_id\": 2}}\n\ndef authenticate(login, password):\n    user = next((u for u in users.values() if u[\"login\"] == login), None)\n    try:\n        hasher.verify(user[\"hash\"] if user else DUMMY, password)     # считаем хеш всегда\n    except VerifyMismatchError:\n        return None\n    return user\n\ndef create_access(user):\n    payload = {\"sub\": str(user[\"id\"]), \"type\": \"access\",\n               \"exp\": datetime.now(timezone.utc) + LIFETIME}\n    return jwt.encode(payload, KEY, algorithm=\"HS256\")\n\noauth2 = OAuth2PasswordBearer(tokenUrl=\"token\")\n\ndef get_user(token: Annotated[str, Depends(oauth2)]) -> dict:\n    error = HTTPException(401, \"Войдите заново\", headers={\"WWW-Authenticate\": \"Bearer\"})\n    try:\n        data = jwt.decode(token, KEY, algorithms=[\"HS256\"], options={\"require\": [\"exp\", \"sub\"]})\n        user = users.get(int(data[\"sub\"]))\n    except (jwt.InvalidTokenError, ValueError):\n        raise error\n    if user is None or data.get(\"type\") != \"access\":\n        raise error\n    return user\n\nUser = Annotated[dict, Depends(get_user)]\napp = FastAPI()\n\n@app.post(\"/token\")\ndef login(form: Annotated[OAuth2PasswordRequestForm, Depends()]):\n    user = authenticate(form.username, form.password)\n    if user is None:\n        raise HTTPException(401, \"Неверный логин или пароль\", headers={\"WWW-Authenticate\": \"Bearer\"})\n    return {\"access_token\": create_access(user), \"token_type\": \"bearer\",\n            \"expires_in\": int(LIFETIME.total_seconds())}\n\n@app.get(\"/orders/{order_id}\")\ndef read_order(order_id: int, user: User):\n    order = orders.get(order_id)\n    if order is None or (order[\"user_id\"] != user[\"id\"] and user[\"role\"] != \"admin\"):\n        raise HTTPException(404, \"Заказ не найден\")\n    return order\n\nclient = TestClient(app)\nprint(client.post(\"/token\", data={\"username\": \"anna\", \"password\": \"пёс\"}).json())\n# {'detail': 'Неверный логин или пароль'}\nanswer = client.post(\"/token\", data={\"username\": \"anna\", \"password\": \"кот-7\"}).json()\nprint(answer[\"token_type\"], answer[\"expires_in\"])                # bearer 900\nclient.headers[\"Authorization\"] = \"Bearer \" + answer[\"access_token\"]\nprint(client.get(\"/orders/5\").json())                            # {'id': 5, 'user_id': 1}\nprint(client.get(\"/orders/6\").status_code)                       # 404\nprint(client.get(\"/orders/5\", headers={\"Authorization\": \"Bearer abc\"}).status_code)    # 401\n```\nРоль читается из базы, а не из токена: если Олега лишат прав, он потеряет их сразу, а не через 15 минут. Поле `type` не даст подставить вместо access другой ваш токен — например, из письма для сброса пароля, подписанный тем же ключом.\n\n> Если защитой занимаетесь не только вы, рассмотрите готовые серверы входа, например Keycloak. Чужой проверенный код надёжнее своего нового.\n\n## Типичные ошибки\n- Чувствительные данные в JWT: он подписан, но не зашифрован.\n- Номер пользователя в `sub` числом: PyJWT ответит `InvalidSubjectError`.\n- Access на месяц «для удобства»: украденный токен не отозвать.\n- Ключ подписи в Git или слово `secret` вместо случайной строки.\n- Проверили вход, но не проверили владельца записи.\n- Разные ответы на неверный логин и неверный пароль.\n\n## Итоги\n- Пароли хранят как Argon2id, хеш обновляют при удачном входе, проверяют его всегда.\n- JWT виден всем, но его нельзя подделать; сервер сам задаёт алгоритм и требует `exp`.\n- Access короткий и без базы, refresh длинный, одноразовый и в базе.\n- Повтор погашенного refresh — признак кражи, отзывают всю цепочку.\n- Роль описывает человека, scope — токен, действует пересечение.\n- Кроме входа всегда проверяют владельца записи.",
  "tasks": [
   {
    "q": "Загляните внутрь JWT, не зная ключа.\n\nВходные данные:\nДве строки: токен — три части через точку, вторая — JSON-объект в Base64url без знаков «=», в нём есть строка sub и целое число exp; текущее время — целое число секунд.\n\nВыходные данные:\nДве строки. Первая — «sub=ЗНАЧЕНИЕ». Вторая — «осталось N», где N — сколько секунд ещё действует токен, или «истёк», если текущее время не меньше exp.",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport json\n\ntoken = input().strip()\nnow = int(input())\npart = token.split(\".\")[1]\npart += \"=\" * (-len(part) % 4)\ndata = json.loads(base64.urlsafe_b64decode(part))\nprint(f\"sub={data['sub']}\")\nprint(f\"осталось {data['exp'] - now}\" if now < data[\"exp\"] else \"истёк\")",
    "method": "Длина записи Base64 должна делиться на четыре, поэтому возвращаем отброшенные знаки «=»: выражение -len % 4 даёт от 0 до 3. Ключ не понадобился, и это главный вывод: в токене нельзя хранить тайны. Но и доверять прочитанному без проверки подписи сервер не имеет права.",
    "tests": [
     {
      "input": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI3IiwiZXhwIjoxMDAwfQ.x\n900",
      "expected": "sub=7\nосталось 100"
     },
     {
      "input": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI3IiwiZXhwIjoxMDAwfQ.x\n1000",
      "expected": "sub=7\nистёк"
     },
     {
      "input": "e30.eyJzdWIiOiJhbm5hIiwiZXhwIjoxOTAwMDAwMDAwfQ.zzz\n1899999999",
      "expected": "sub=anna\nосталось 1"
     }
    ]
   },
   {
    "q": "Найдите права, с которыми выполнится запрос, и решите, пускать ли его. Право действует, если оно есть и у роли пользователя, и у токена.\n\nВходные данные:\nЧетыре строки. Первая — роль: user, editor или admin. Вторая — scopes токена через пробел. Третья — scopes, которых требует адрес, через пробел. Четвёртая — слово yes или no: прошёл ли токен проверку подписи и срока. Права ролей: user — books:read; editor — books:read и books:write; admin — books:read, books:write и users:write.\n\nВыходные данные:\nОдна строка: «401», если токен негоден; «200», если хватает всех прав; иначе «403 нужны: ПРАВА» — недостающие через пробел в порядке третьей строки.",
    "lang": "python",
    "starter": "",
    "solution": "roles = {\n    \"user\": {\"books:read\"},\n    \"editor\": {\"books:read\", \"books:write\"},\n    \"admin\": {\"books:read\", \"books:write\", \"users:write\"},\n}\nallowed = roles[input().strip()] & set(input().split())\nneed = input().split()\nvalid = input().strip() == \"yes\"\nmissing = [scope for scope in need if scope not in allowed]\n\nif not valid:\n    print(401)\nelif missing:\n    print(\"403 нужны:\", *missing)\nelse:\n    print(200)",
    "method": "Пересечение множеств записывается знаком «&»: токен сужает права человека, но не расширяет их. Годность токена проверяем раньше прав, ведь негодному токену нельзя верить и в списке прав. Недостающее собираем списком, а не множеством, чтобы сохранить порядок.",
    "tests": [
     {
      "input": "admin\nbooks:read\nbooks:write users:write\nyes",
      "expected": "403 нужны: books:write users:write"
     },
     {
      "input": "editor\nbooks:read books:write users:write\nbooks:write\nyes",
      "expected": "200"
     },
     {
      "input": "admin\nbooks:read books:write users:write\nusers:write\nno",
      "expected": "401"
     }
    ]
   },
   {
    "q": "Напишите функцию, которая выдаёт access-токен. Импортированы jwt, datetime, timedelta и timezone, ключ лежит в settings.secret_key.\n\nЧто нужно написать:\nФункцию create_access(user_id: int) -> str. В данных токена три поля: sub — номер пользователя в том виде, которого требует PyJWT; type — строка access; exp — время через 15 минут от текущего в часовом поясе UTC. Токен подписывается алгоритмом HS256 и возвращается.",
    "lang": "text",
    "starter": "",
    "solution": "def create_access(user_id: int) -> str:\n    payload = {\n        \"sub\": str(user_id),\n        \"type\": \"access\",\n        \"exp\": datetime.now(timezone.utc) + timedelta(minutes=15),\n    }\n    return jwt.encode(payload, settings.secret_key, algorithm=\"HS256\")",
    "method": "PyJWT сам превращает datetime в секунды, но время должно быть в UTC: datetime.now() без пояса сдвинет срок на несколько часов. Поле sub по стандарту — строка, число не пройдёт проверку при чтении. Тип токена защищает от подмены: токен из письма для сброса пароля не сойдёт за access.",
    "tests": [
     {
      "check": "(t => /def\\s+create_access\\(\\s*user_id\\b[^)]*\\)[^\\n]*:/.test(t) && /([\"']sub[\"']\\s*(:|\\]\\s*=)|\\bsub\\s*=)\\s*(str\\(\\s*user_id\\s*\\)|f[\"']\\{user_id\\}[\"'])/.test(t) && /([\"']type[\"']\\s*(:|\\]\\s*=)|\\btype\\s*=)\\s*[\"']access[\"']/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Номер стал строкой, указан тип токена"
     },
     {
      "check": "(t => /datetime\\.now\\(\\s*(tz\\s*=\\s*)?timezone\\.utc\\s*\\)\\s*\\+\\s*timedelta\\(\\s*(minutes\\s*=\\s*15|seconds\\s*=\\s*(900|15\\s*\\*\\s*60))\\s*\\)|timedelta\\(\\s*minutes\\s*=\\s*15\\s*\\)\\s*\\+\\s*datetime\\.now\\(\\s*(tz\\s*=\\s*)?timezone\\.utc\\s*\\)/.test(t) && /[\"']exp[\"']|\\bexp\\s*=/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Срок — 15 минут в UTC"
     },
     {
      "check": "(t => /jwt\\.encode\\([\\s\\S]*settings\\.secret_key[\\s\\S]*[\"']HS256[\"']\\s*,?\\s*\\)/.test(t) && (/return\\s+jwt\\.encode\\(/.test(t) || /(\\w+)\\s*(:\\s*str\\s*)?=\\s*jwt\\.encode\\([\\s\\S]*return\\s+\\1\\b/.test(t)))(code.replace(/#.*$/gm, \"\"))",
      "label": "Токен подписан ключом из настроек и возвращён"
     }
    ]
   },
   {
    "q": "Исправьте вход так, чтобы он не выдавал, кто зарегистрирован: медленная проверка хеша должна выполняться при каждой попытке ровно один раз, а отказ всегда выглядит одинаково.\n\nВходные данные:\nПервая строка — пользователи парами «логин:хеш» через пробел; хеш имеет вид h(пароль) — это учебная замена настоящего. Вторая — целое число n (от 1 до 20), далее n строк «логин пароль». Пароли — слова без пробелов и скобок.\n\nВыходные данные:\nДля каждой попытки две строки: «verify» (её печатает функция verify из заготовки) и «200 ЛОГИН» или «401 Неверный логин или пароль».",
    "lang": "python",
    "starter": "def verify(password, stored):            # медленная проверка, менять не нужно\n    print(\"verify\")\n    return stored == f\"h({password})\"\n\nDUMMY = \"h()\"                            # хеш, к которому не подходит ни один пароль\nusers = dict(item.split(\":\", 1) for item in input().split())\n\ndef login(name, password):\n    if name not in users:\n        return \"404 Нет такого пользователя\"\n    if not verify(password, users[name]):\n        return \"401 Неверный пароль\"\n    return f\"200 {name}\"\n\nfor _ in range(int(input())):\n    print(login(*input().split()))",
    "solution": "def verify(password, stored):            # медленная проверка, менять не нужно\n    print(\"verify\")\n    return stored == f\"h({password})\"\n\nDUMMY = \"h()\"                            # хеш, к которому не подходит ни один пароль\nusers = dict(item.split(\":\", 1) for item in input().split())\n\ndef login(name, password):\n    correct = verify(password, users.get(name, DUMMY))\n    if name not in users or not correct:\n        return \"401 Неверный логин или пароль\"\n    return f\"200 {name}\"\n\nfor _ in range(int(input())):\n    print(login(*input().split()))",
    "method": "Метод get подставляет хеш-заглушку, и проверка выполняется для любого логина: время ответа больше ничего не выдаёт. Результат сохраняем в переменную до условия: запись «name in users and verify(...)» пропустила бы проверку. Условие «name not in users» оставлено на случай, если кто-то угадает пароль заглушки.",
    "tests": [
     {
      "input": "anna:h(cat) oleg:h(dog)\n3\nanna cat\nanna dog\nvera cat",
      "expected": "verify\n200 anna\nverify\n401 Неверный логин или пароль\nverify\n401 Неверный логин или пароль"
     },
     {
      "input": "root:h(1)\n1\nRoot 1",
      "expected": "verify\n401 Неверный логин или пароль"
     },
     {
      "input": "a:h(x) b:h(y)\n2\nb y\nc h()",
      "expected": "verify\n200 b\nverify\n401 Неверный логин или пароль"
     }
    ]
   },
   {
    "q": "Выпустите JWT без библиотеки PyJWT.\n\nВходные данные:\nТри строки: ключ; номер пользователя (целое число); время окончания exp (целое число секунд).\n\nВыходные данные:\nОдна строка — токен. Заголовок — {\"alg\":\"HS256\",\"typ\":\"JWT\"}, данные — {\"sub\":\"НОМЕР\",\"exp\":ЧИСЛО}, поля именно в таком порядке, JSON без пробелов. Обе части — в Base64url без знаков «=», соединены точкой. Подпись — HMAC-SHA256 от этой строки с ключом (всё в UTF-8), записывается так же и добавляется через точку.",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport hashlib\nimport hmac\nimport json\n\ndef encode(data: bytes) -> str:\n    return base64.urlsafe_b64encode(data).rstrip(b\"=\").decode()\n\ndef part(value) -> str:\n    return encode(json.dumps(value, separators=(\",\", \":\")).encode())\n\nkey = input()\npayload = {\"sub\": input().strip(), \"exp\": int(input())}\ntext = part({\"alg\": \"HS256\", \"typ\": \"JWT\"}) + \".\" + part(payload)\nsignature = hmac.new(key.encode(), text.encode(), hashlib.sha256).digest()\nprint(text + \".\" + encode(signature))",
    "method": "Подписывается не JSON, а уже закодированная строка из двух частей: поэтому лишний пробел в JSON меняет весь токен, и separators здесь обязательны. Метод digest даёт сами байты, а hexdigest дал бы другую, более длинную запись. Номер пользователя остаётся строкой, срок — числом.",
    "tests": [
     {
      "input": "key-of-the-course-0123456789-abcdef\n7\n1900000000",
      "expected": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI3IiwiZXhwIjoxOTAwMDAwMDAwfQ.gMJsQcd32NcYfHkAIafKKO-WtpO2Xi0ammK0jY0GYQw"
     },
     {
      "input": "ключ\n42\n1000",
      "expected": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0MiIsImV4cCI6MTAwMH0.T3llx1Us-lLFuf-b7ycF-oqF4Lp2k31PhMDGnCOGKEI"
     },
     {
      "input": "key-of-the-course-0123456789-abcdef\n8\n1900000000",
      "expected": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4IiwiZXhwIjoxOTAwMDAwMDAwfQ.Ci5nPEqNOoBhmIfzxBaUWo2lucogRDSp5zVTDs6TfZM"
     }
    ]
   },
   {
    "q": "Напишите зависимость, которая по токену находит пользователя. Импорты есть, oauth2 — это OAuth2PasswordBearer, ключ — settings.secret_key, функция find_user(user_id: int) возвращает пользователя или None.\n\nЧто нужно написать:\nФункцию get_user с параметром token из зависимости oauth2. Она проверяет токен через jwt.decode с единственным разрешённым алгоритмом HS256 и обязательными полями exp и sub, а при любой ошибке токена бросает HTTPException 401 с заголовком WWW-Authenticate: Bearer. Если пользователь не найден — такая же ошибка. Иначе возвращает пользователя. Считайте, что в верном токене sub — всегда число в виде строки.",
    "lang": "text",
    "starter": "",
    "solution": "def get_user(token: Annotated[str, Depends(oauth2)]):\n    error = HTTPException(401, \"Войдите заново\", headers={\"WWW-Authenticate\": \"Bearer\"})\n    try:\n        data = jwt.decode(\n            token,\n            settings.secret_key,\n            algorithms=[\"HS256\"],\n            options={\"require\": [\"exp\", \"sub\"]},\n        )\n    except jwt.InvalidTokenError:\n        raise error\n    user = find_user(int(data[\"sub\"]))\n    if user is None:\n        raise error\n    return user",
    "method": "Один объект ошибки используется дважды: клиент не узнает, что именно не понравилось серверу. InvalidTokenError — предок ошибок подписи, срока и формата. Поле require отсекает вечные токены без exp. Пользователя всё равно ищем в базе: его могли удалить уже после выдачи токена.",
    "tests": [
     {
      "check": "(t => /def\\s+get_user\\(\\s*token\\s*:\\s*(Annotated\\[\\s*str\\s*,\\s*Depends\\(\\s*oauth2\\s*\\)\\s*\\]|str\\s*=\\s*Depends\\(\\s*oauth2\\s*\\))/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Токен приходит из oauth2"
     },
     {
      "check": "(t => /jwt\\.decode\\(\\s*(jwt\\s*=\\s*)?token\\s*,\\s*(key\\s*=\\s*)?settings\\.secret_key\\s*,/.test(t) && /algorithms\\s*=\\s*[\\[(]\\s*[\"']HS256[\"']\\s*,?\\s*[\\])]/.test(t) && /[\"']require[\"']\\s*:\\s*[\\[(](\\s*[\"']exp[\"']\\s*,\\s*[\"']sub[\"']|\\s*[\"']sub[\"']\\s*,\\s*[\"']exp[\"'])\\s*,?\\s*[\\])]/.test(t) && !/verify_(signature|exp)[\"']?\\s*[:=]\\s*False/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Алгоритм задан сервером, exp и sub обязательны"
     },
     {
      "check": "(t => /except\\s*\\(?\\s*(jwt\\.)?(exceptions\\.)?(InvalidTokenError|PyJWTError)\\b/.test(t) && /HTTPException\\(\\s*(status_code\\s*=\\s*)?(401|status\\.HTTP_401_UNAUTHORIZED)\\b/.test(t) && /[\"']WWW-Authenticate[\"']\\s*:\\s*[\"']Bearer[\"']/i.test(t) && (t.match(/\\braise\\b/g) || []).length >= 2 && /find_user\\(\\s*int\\(/.test(t) && /(is\\s+None|if\\s+not\\s+\\w+|is\\s+not\\s+None|if\\s+user\\s*:)/.test(t) && /return\\s+\\w+/.test(t))(code.replace(/#.*$/gm, \"\"))",
      "label": "Ошибка токена и неизвестный пользователь дают 401"
     }
    ]
   },
   {
    "q": "Напишите правила доступа к заказам магазина.\n\nВходные данные:\nПервая строка — заказы вида «номер:владелец:состояние» через пробел; состояние — new или paid. Вторая — целое число n (от 1 до 30), далее n строк «логин роль действие номер»; роль — user, support или admin, действие — read, cancel или refund.\n\nВыходные данные:\nПо строке на запрос — код. Читать можно владельцу, support и admin. Отменять (cancel) — владельцу и admin, причём только заказ new, иначе 409. Возвращать деньги (refund) — только admin и только для paid, иначе 409. Если заказа нет или пользователь не может его даже читать — 404. Если читать может, а действие ему запрещено — 403. Права проверяются раньше состояния. Успех — 200; он ничего не меняет в заказах.",
    "lang": "python",
    "starter": "",
    "solution": "orders = {}\nfor item in input().split():\n    number, owner, state = item.split(\":\")\n    orders[number] = (owner, state)\n\ndef decide(login, role, action, number):\n    if number not in orders:\n        return 404\n    owner, state = orders[number]\n    roles = {role} | ({\"owner\"} if login == owner else set())\n    allowed = {\n        \"read\": {\"owner\", \"support\", \"admin\"},\n        \"cancel\": {\"owner\", \"admin\"},\n        \"refund\": {\"admin\"},\n    }\n    if not roles & allowed[\"read\"]:\n        return 404\n    if not roles & allowed[action]:\n        return 403\n    needed = {\"cancel\": \"new\", \"refund\": \"paid\"}.get(action, state)\n    return 200 if state == needed else 409\n\nfor _ in range(int(input())):\n    print(decide(*input().split()))",
    "method": "Владелец — это роль по отношению к конкретному заказу, поэтому добавляем её к обычной роли и дальше сравниваем множества. Чужому пользователю отвечаем 404: код 403 подтвердил бы, что заказ существует, и позволил бы пересчитать все заказы магазина. Таблица правил собрана в одном словаре, её легко прочитать и проверить.",
    "tests": [
     {
      "input": "5:anna:new 6:oleg:paid\n6\nanna user read 5\nanna user read 6\nanna user cancel 5\noleg user cancel 6\noleg user refund 6\nvera admin refund 6",
      "expected": "200\n404\n200\n409\n403\n200"
     },
     {
      "input": "1:anna:paid\n5\nkira support read 1\nkira support refund 1\nkira support cancel 2\nroot admin cancel 1\nanna user cancel 1",
      "expected": "200\n403\n404\n409\n409"
     },
     {
      "input": "9:kira:new\n3\nkira support cancel 9\nivan support cancel 9\nivan admin refund 9",
      "expected": "200\n403\n409"
     }
    ]
   },
   {
    "q": "Реализуйте обмен refresh-токенов с ротацией и обнаружением кражи.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 40), далее n команд: «login ИМЯ», «refresh ТОКЕН», «logout ТОКЕН». Токены называются t1, t2, t3… и выдаются по порядку.\n\nВыходные данные:\nПо строке на команду. Login начинает новую цепочку и печатает новый токен. Refresh с годным токеном гасит его и печатает новый токен той же цепочки. Погашенный токен отзывает всю цепочку: «401 reuse ИМЯ»; если цепочка уже отозвана или токен неизвестен — «401». Logout по токену живой цепочки отзывает её: «204»; при неизвестном токене или уже отозванной цепочке тоже «204».",
    "lang": "python",
    "starter": "",
    "solution": "tokens = {}            # токен -> [имя, номер цепочки, погашен ли]\nrevoked = set()\n\ndef issue(user, family):\n    token = f\"t{len(tokens) + 1}\"\n    tokens[token] = [user, family, False]\n    return token\n\ndef refresh(token):\n    if token not in tokens or tokens[token][1] in revoked:\n        return \"401\"\n    user, family, used = tokens[token]\n    if used:\n        revoked.add(family)\n        return f\"401 reuse {user}\"\n    tokens[token][2] = True\n    return issue(user, family)\n\nfor number in range(int(input())):\n    command, value = input().split()\n    if command == \"login\":\n        print(issue(value, number))\n    elif command == \"refresh\":\n        print(refresh(value))\n    else:\n        if value in tokens:\n            revoked.add(tokens[value][1])\n        print(204)",
    "method": "Погашенные токены нельзя удалять сразу: только помня их, сервер отличит повтор от случайной строки. Номер цепочки связывает все токены одного входа, поэтому вход с другого устройства не страдает. Выход отвечает одинаково в любом случае: клиенту всё равно, а подсказок злоумышленнику меньше.",
    "tests": [
     {
      "input": "5\nlogin anna\nrefresh t1\nrefresh t1\nrefresh t2\nlogin anna",
      "expected": "t1\nt2\n401 reuse anna\n401\nt3"
     },
     {
      "input": "6\nlogin anna\nlogin oleg\nlogout t1\nrefresh t1\nrefresh t2\nrefresh t9",
      "expected": "t1\nt2\n204\n401\nt3\n401"
     },
     {
      "input": "7\nlogin a\nlogin a\nrefresh t2\nrefresh t2\nrefresh t1\nlogout t2\nrefresh t4",
      "expected": "t1\nt2\nt3\n401 reuse a\nt4\n204\nt5"
     }
    ]
   },
   {
    "q": "Защитите вход от перебора: считайте неудачные попытки за последние 60 секунд.\n\nВходные данные:\nПервая строка — целое число limit (от 1 до 10). Вторая — целое число n (от 1 до 50), далее n строк «время логин адрес итог»: время — целое число секунд, не убывает; итог — ok или bad (верен ли пароль).\n\nВыходные данные:\nПо строке на попытку. Ключ счётчика — пара из логина без учёта регистра и адреса. Если на момент попытки у пары уже есть limit неудач не старше 60 секунд (неудача ровно 60 секунд назад уже не считается) — «429 СЕКУНДЫ»: через сколько секунд освободится место; такая попытка пароль не проверяет и не учитывается. Иначе «200» или «401». Удачный вход очищает счётчик пары.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import defaultdict, deque\n\nlimit = int(input())\nfailures = defaultdict(deque)\nfor _ in range(int(input())):\n    moment, login, address, result = input().split()\n    now = int(moment)\n    times = failures[login.lower(), address]\n    while times and now - times[0] >= 60:\n        times.popleft()\n    if len(times) >= limit:\n        print(429, times[0] + 60 - now)\n    elif result == \"ok\":\n        times.clear()\n        print(200)\n    else:\n        times.append(now)\n        print(401)",
    "method": "Очередь хранит время неудач: старые уходят слева, новые приходят справа. Место освободится, когда устареет самая ранняя, отсюда время ожидания для заголовка Retry-After. Ключ с адресом не даёт чужому человеку запереть логин хозяина. Регистр логина убираем, иначе Anna и anna дали бы перебору двойной запас.",
    "tests": [
     {
      "input": "2\n6\n0 anna 1.1.1.1 bad\n10 Anna 1.1.1.1 bad\n20 anna 1.1.1.1 ok\n20 anna 2.2.2.2 ok\n60 anna 1.1.1.1 ok\n61 anna 1.1.1.1 bad",
      "expected": "401\n401\n429 40\n200\n200\n401"
     },
     {
      "input": "1\n4\n5 oleg x bad\n64 oleg x bad\n65 oleg x bad\n66 oleg x ok",
      "expected": "401\n429 1\n401\n429 59"
     },
     {
      "input": "3\n5\n1 a x bad\n2 a x bad\n3 a x ok\n4 a x bad\n5 a x bad",
      "expected": "401\n401\n200\n401\n401"
     }
    ]
   },
   {
    "q": "Соберите полную проверку запроса: функция authorize получает заголовок Authorization и возвращает ответ. Выпуск токенов и сценарий есть в заготовке.\n\nВходные данные:\nПервая строка — пользователи «номер:роль:версия» через пробел. Вторая — текущее время (целое число). Третья — заголовок: схема (слово Bearer или другое) и описание токена, по которому заготовка его выпускает, в виде JSON с полями key (ключ), alg и data (данные); вместо описания может быть слово garbage. Четвёртая — нужная роль: user или admin.\n\nВыходные данные:\nОдна строка — первое подходящее: «401 scheme» — схема не Bearer (регистр букв не важен); «401 format» — токен не из трёх частей или его части не разбираются; «401 algorithm» — alg не HS256; «401 signature» — подпись не совпала; «401 claims» — нет sub, exp или type либо type не access; «401 expired» — текущее время не меньше exp; «401 user» — пользователя нет или ver в данных не равен его версии; «403» — роль не подходит (admin подходит везде); иначе «200 НОМЕР».",
    "lang": "python",
    "starter": "import base64\nimport hashlib\nimport hmac\nimport json\n\nKEY = \"server-key-0123456789-0123456789-abc\"\n\ndef encode(data):\n    return base64.urlsafe_b64encode(data).rstrip(b\"=\").decode()\n\ndef decode(text):\n    return base64.urlsafe_b64decode(text + \"=\" * (-len(text) % 4))\n\ndef sign(text, key):\n    return encode(hmac.new(key.encode(), text.encode(), hashlib.sha256).digest())\n\ndef make(spec):\n    if spec == \"garbage\":\n        return \"abc.def\"\n    spec = json.loads(spec)\n    text = \".\".join(encode(json.dumps(part).encode()) for part in ({\"alg\": spec[\"alg\"]}, spec[\"data\"]))\n    return text + \".\" + sign(text, spec[\"key\"])\n\ndef authorize(header, role, users, now):\n    ...   # верните строку ответа\n\nusers = {}\nfor item in input().split():\n    number, user_role, version = item.split(\":\")\n    users[number] = {\"role\": user_role, \"version\": int(version)}\nnow = int(input())\nscheme, spec = input().split(maxsplit=1)\nprint(authorize(f\"{scheme} {make(spec)}\", input().strip(), users, now))",
    "solution": "import base64\nimport hashlib\nimport hmac\nimport json\n\nKEY = \"server-key-0123456789-0123456789-abc\"\n\ndef encode(data):\n    return base64.urlsafe_b64encode(data).rstrip(b\"=\").decode()\n\ndef decode(text):\n    return base64.urlsafe_b64decode(text + \"=\" * (-len(text) % 4))\n\ndef sign(text, key):\n    return encode(hmac.new(key.encode(), text.encode(), hashlib.sha256).digest())\n\ndef make(spec):\n    if spec == \"garbage\":\n        return \"abc.def\"\n    spec = json.loads(spec)\n    text = \".\".join(encode(json.dumps(part).encode()) for part in ({\"alg\": spec[\"alg\"]}, spec[\"data\"]))\n    return text + \".\" + sign(text, spec[\"key\"])\n\ndef authorize(header, role, users, now):\n    scheme, _, token = header.partition(\" \")\n    if scheme.lower() != \"bearer\":\n        return \"401 scheme\"\n    try:\n        head, body, signature = token.split(\".\")\n        algorithm = json.loads(decode(head))[\"alg\"]\n        data = json.loads(decode(body))\n    except (ValueError, KeyError):\n        return \"401 format\"\n    if algorithm != \"HS256\":\n        return \"401 algorithm\"\n    if not hmac.compare_digest(sign(f\"{head}.{body}\", KEY), signature):\n        return \"401 signature\"\n    if not {\"sub\", \"exp\", \"type\"} <= data.keys() or data[\"type\"] != \"access\":\n        return \"401 claims\"\n    if now >= data[\"exp\"]:\n        return \"401 expired\"\n    user = users.get(data[\"sub\"])\n    if user is None or data.get(\"ver\") != user[\"version\"]:\n        return \"401 user\"\n    if user[\"role\"] not in (role, \"admin\"):\n        return \"403\"\n    return f\"200 {data['sub']}\"\n\nusers = {}\nfor item in input().split():\n    number, user_role, version = item.split(\":\")\n    users[number] = {\"role\": user_role, \"version\": int(version)}\nnow = int(input())\nscheme, spec = input().split(maxsplit=1)\nprint(authorize(f\"{scheme} {make(spec)}\", input().strip(), users, now))",
    "method": "Порядок проверок важен: данным нельзя верить, пока не сошлась подпись, а подпись нельзя считать способом, который назвал клиент. Сравнение через compare_digest не выдаёт временем, сколько знаков совпало. Роль берём у пользователя, а не из токена, и версия позволяет отозвать все токены разом. Подробные причины хороши для журнала, клиенту в настоящем API отдают одну общую фразу.",
    "tests": [
     {
      "input": "7:user:2 1:admin:0\n1000\nbearer {\"key\": \"server-key-0123456789-0123456789-abc\", \"alg\": \"HS256\", \"data\": {\"sub\": \"7\", \"exp\": 1500, \"type\": \"access\", \"ver\": 2, \"role\": \"admin\"}}\nadmin",
      "expected": "403"
     },
     {
      "input": "7:user:2 1:admin:0\n1000\nBearer {\"key\": \"guess\", \"alg\": \"HS256\", \"data\": {\"sub\": \"1\", \"exp\": 1500, \"type\": \"access\", \"ver\": 0}}\nuser",
      "expected": "401 signature"
     },
     {
      "input": "7:user:2 1:admin:0\n1499\nBearer {\"key\": \"server-key-0123456789-0123456789-abc\", \"alg\": \"HS256\", \"data\": {\"sub\": \"1\", \"exp\": 1500, \"type\": \"access\", \"ver\": 0}}\nuser",
      "expected": "200 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему пароли хешируют Argon2, а не SHA-256?",
    "o": [
     "SHA-256 можно расшифровать, зная ключ",
     "Argon2 медленный и требует много памяти",
     "Argon2 даёт более короткую строку",
     "SHA-256 не умеет работать с кириллицей"
    ],
    "a": 1,
    "e": "Быстрый хеш удобен для перебора миллиардов вариантов. Argon2 делает каждую попытку дорогой."
   },
   {
    "q": "Пользователя с таким логином нет. Зачем всё равно проверять хеш-заглушку?",
    "o": [
     "Чтобы создать пользователя автоматически",
     "Чтобы записать неверный пароль в журнал",
     "Чтобы время ответа не выдало, что его нет",
     "Чтобы проверка работала без соли"
    ],
    "a": 2,
    "e": "Без проверки отказ приходит намного быстрее, и по времени можно узнать, какие логины существуют."
   },
   {
    "q": "Кто может прочитать данные внутри JWT с подписью HS256?",
    "o": [
     "Только сервер, знающий ключ",
     "Только пользователь, которому он выдан",
     "Никто, пока не истечёт срок",
     "Любой, у кого есть сам токен"
    ],
    "a": 3,
    "e": "Данные лишь записаны в Base64url. Подпись мешает их подделать, но не прочитать."
   },
   {
    "q": "Зачем в jwt.decode передавать algorithms=[\"HS256\"]?",
    "o": [
     "Чтобы токен занимал меньше места",
     "Чтобы клиент не мог выбрать способ подписи",
     "Чтобы срок действия проверялся точнее",
     "Чтобы можно было не передавать ключ"
    ],
    "a": 1,
    "e": "Имя алгоритма в заголовке токена пишет клиент. Поверив ему, сервер мог бы принять токен без подписи."
   },
   {
    "q": "Чем refresh-токен отличается от access?",
    "o": [
     "Он прикладывается к каждому запросу",
     "Он выдаётся только администраторам",
     "Он живёт дольше и хранится в базе",
     "Он содержит зашифрованный пароль"
    ],
    "a": 2,
    "e": "Поэтому refresh можно отозвать, а access проверяют без базы и делают коротким."
   },
   {
    "q": "Погашенный refresh-токен пришёл второй раз. Что делать?",
    "o": [
     "Выдать новую пару, ведь подпись верна",
     "Ничего, это обычный повтор запроса",
     "Отозвать всю цепочку и потребовать вход",
     "Продлить срок access ещё на 15 минут"
    ],
    "a": 2,
    "e": "Значит, токен есть у двоих. Кто из них хозяин, неизвестно, поэтому отзывают всё."
   },
   {
    "q": "В каком виде клиент присылает логин и пароль в Password Flow?",
    "o": [
     "Объектом JSON с полями login и pass",
     "Полями формы username и password",
     "Двумя параметрами в адресе запроса",
     "Заголовком Authorization: Bearer"
    ],
    "a": 1,
    "e": "Так требует стандарт OAuth2. В FastAPI эти поля читает OAuth2PasswordRequestForm."
   },
   {
    "q": "Чем scope отличается от роли?",
    "o": [
     "Scope хранится в базе, а роль — только в токене",
     "Scope есть у программ, а роль — у браузеров",
     "Scope ограничивает токен, роль описывает человека",
     "Это два названия одного и того же"
    ],
    "a": 2,
    "e": "Администратор может выдать программе токен только на чтение. Действует пересечение прав роли и токена."
   },
   {
    "q": "Анна вошла и запросила чужой заказ. Почему лучше ответить 404, а не 200 или 403?",
    "o": [
     "Код 403 браузеры показывают как ошибку сети",
     "Код 404 быстрее обрабатывается сервером",
     "Код 403 разрешён только для администраторов",
     "Код 404 не подтверждает, что заказ есть"
    ],
    "a": 3,
    "e": "Проверять владельца нужно обязательно, а ответ «нет прав» позволил бы пересчитать существующие заказы."
   },
   {
    "q": "Где сайту в браузере надёжнее хранить refresh-токен?",
    "o": [
     "В localStorage страницы",
     "В cookie с флагом HttpOnly",
     "В адресной строке страницы",
     "В переменной окружения браузера"
    ],
    "a": 1,
    "e": "Cookie с HttpOnly не читается скриптами, поэтому вредоносный код на странице не сможет унести токен."
   }
  ]
 },
 {
  "id": "fastapi-113-3",
  "body": "## О чём этот урок\nВы уже умеете писать CRUD, проверять данные, работать с базой и пускать пользователей по токену. Это ядро любого API. Но между «работает у меня» и «работает у людей» лежит ещё десяток тем: браузерная защита CORS, живые соединения, документация для коллег, открытие и закрытие ресурсов, тесты, выкладка на сервер.\n\nЭтот урок — карта. Каждую тему мы разберём на маленьком работающем примере, чтобы стало понятно, что это и зачем. Следующие уроки вернутся к ним и раскроют подробно. Примеры используют `TestClient`: он отправляет запросы приложению прямо в программе, поэтому сервер запускать не нужно.\n\n## Async Endpoints: какой обработчик писать\nFastAPI принимает и `def`, и `async def`, но выполняет их по-разному:\n- `async def` работает в **цикле событий** — одном потоке, где живут все запросы сразу. Пока обработчик ждёт на `await`, сервер занят другими;\n- обычный `def` FastAPI сам отправляет в отдельный поток, чтобы он никому не мешал.\n\nИмя потока легко увидеть:\n```python\nimport threading\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\nloop_threads = []\n\n@app.get(\"/async\")\nasync def async_way():\n    loop_threads.append(threading.current_thread().name)\n    return {}\n\n@app.get(\"/plain\")\ndef plain_way():\n    return {\"same_thread\": threading.current_thread().name in loop_threads}\n\nwith TestClient(app) as client:\n    client.get(\"/async\")\n    print(client.get(\"/plain\").json())      # {'same_thread': False}\n```\nПравило выбора: если внутри есть `await` — пишите `async def`. Если библиотека обычная, без `await` (например, `requests`), — пишите `def`. Самая опасная смесь — `async def` с обычным `time.sleep` или `requests.get` внутри: один такой запрос останавливает **всех**. Почему так и как это измерить, разберём в следующем уроке.\n\n## OpenAPI: описание, которое пишется само\n**OpenAPI** — стандарт описания API в виде JSON: какие есть адреса, параметры, тела и ответы. FastAPI строит такое описание из ваших аннотаций и отдаёт по адресу `/openapi.json`. Его можно улучшать прямо в коде:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel\n\nclass Book(BaseModel):\n    id: int\n    title: str\n\napp = FastAPI(title=\"Библиотека\", version=\"1.2.0\")\n\n@app.get(\"/books/{book_id}\", tags=[\"books\"], summary=\"Одна книга\",\n         responses={404: {\"description\": \"Книги нет\"}})\ndef read_book(book_id: int) -> Book:\n    \"\"\"Возвращает книгу по номеру.\"\"\"\n    return Book(id=book_id, title=\"Дюна\")\n\nschema = TestClient(app).get(\"/openapi.json\").json()\nprint(schema[\"openapi\"], schema[\"info\"][\"title\"])      # 3.1.0 Библиотека\noperation = schema[\"paths\"][\"/books/{book_id}\"][\"get\"]\nprint(operation[\"summary\"], operation[\"tags\"])         # Одна книга ['books']\nprint(list(operation[\"responses\"]))                    # ['200', '404', '422']\n```\nЧто на что влияет:\n- `tags` собирает операции в группы;\n- `summary` — короткий заголовок, строка документации функции — подробное описание;\n- `responses` перечисляет дополнительные ответы. Код `422` добавлен сам, потому что есть параметр с проверкой;\n- `deprecated=True` помечает адрес устаревшим, `include_in_schema=False` прячет его из описания. Спрятать — не значит защитить: сам адрес работает.\n\nЗачем это нужно? По файлу OpenAPI другие программы создают код клиента на TypeScript или Kotlin, импортируют запросы в Postman и проверяют, что новая версия API не сломала старую.\n\n## Swagger UI и ReDoc\nПо одному и тому же описанию FastAPI рисует две страницы:\n- **Swagger UI** на `/docs` — можно раскрыть операцию, нажать «Try it out» и отправить настоящий запрос. Удобна разработчику;\n- **ReDoc** на `/redoc` — чистая страница для чтения, без отправки запросов. Удобна тем, кто подключается к вашему API.\n\nАдреса меняются, а в закрытом сервисе страницы часто выключают:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\n\nclosed = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)\nclient = TestClient(closed)\nprint([client.get(path).status_code for path in (\"/docs\", \"/redoc\", \"/openapi.json\")])\n# [404, 404, 404]\n```\nЕсли выключить только `openapi_url`, обе страницы тоже исчезнут: им нечего показывать.\n\n> Обе страницы загружают свои скрипты из интернета. Без сети на них будет пусто, хотя /openapi.json откроется.\n\n## Lifespan Events: включить и выключить\nСоединения с базой открывают один раз при старте, а закрывают при остановке. Для этого служит **lifespan** — «время жизни» приложения. Это асинхронный контекстный менеджер: код до `yield` выполняется до первого запроса, код после — при остановке.\n```python\nfrom contextlib import asynccontextmanager\nfrom fastapi import FastAPI, Request\nfrom fastapi.testclient import TestClient\n\n@asynccontextmanager\nasync def lifespan(app: FastAPI):\n    print(\"старт: открываем ресурсы\")\n    app.state.greeting = \"Привет\"\n    yield\n    print(\"стоп: закрываем ресурсы\")\n\napp = FastAPI(lifespan=lifespan)\n\n@app.get(\"/\")\ndef home(request: Request):\n    return request.app.state.greeting\n\nwith TestClient(app) as client:\n    print(client.get(\"/\").json())\n# старт: открываем ресурсы\n# Привет\n# стоп: закрываем ресурсы\n```\n`app.state` — место для общих объектов приложения. Обратите внимание на `with`: без него `TestClient` не запускает lifespan, и атрибута `greeting` не будет.\n\nВ свежих версиях FastAPI то же можно записать зависимостью. Она запускается один раз на всё приложение, а не на каждый запрос:\n```python\nfrom typing import Annotated\nfrom fastapi import Depends, FastAPI\nfrom fastapi.testclient import TestClient\n\nasync def get_pool():\n    print(\"открыли\")\n    yield {\"used\": 0}\n    print(\"закрыли\")\n\nPool = Annotated[dict, Depends(get_pool, scope=\"lifespan\")]\napp = FastAPI()\n\n@app.get(\"/\")\ndef home(pool: Pool):\n    pool[\"used\"] += 1\n    return pool[\"used\"]\n\nwith TestClient(app) as client:\n    print(client.get(\"/\").json(), client.get(\"/\").json())\n# открыли\n# 1 2\n# закрыли\n```\nВ старом коде встретится `@app.on_event(\"startup\")`. Он объявлен устаревшим, в новом коде его не используйте.\n\n## Database Integration: база и время жизни\nВы уже подключали SQLAlchemy. Теперь видно, куда встаёт каждая часть:\n- **движок** с набором соединений — один на приложение, его создают при старте и закрывают в lifespan (`engine.dispose()`);\n- **сессия** — своя на каждый запрос, её даёт зависимость с `yield`;\n- **таблицы** создаёт Alembic отдельной командой до запуска, а не само приложение.\n\nЧастая ошибка — создавать движок внутри обработчика. Тогда каждый запрос заново подключается к базе, и под нагрузкой она перестаёт принимать соединения.\n\n## CORS: кому разрешает браузер\n**Источник** (origin) — это схема, хост и порт вместе. Страница `https://shop.example` и API `https://api.shop.example` — разные источники. Браузер по умолчанию не даёт скрипту страницы прочитать ответ с чужого источника. **CORS** — способ сервера сказать: «этому источнику можно».\n```python\nfrom fastapi import FastAPI\nfrom fastapi.middleware.cors import CORSMiddleware\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\napp.add_middleware(\n    CORSMiddleware,\n    allow_origins=[\"https://shop.example\"],\n    allow_methods=[\"GET\", \"POST\"],\n    allow_headers=[\"Authorization\"],\n)\n\n@app.get(\"/items\")\ndef items():\n    return [\"книга\"]\n\nclient = TestClient(app)\nfor origin in (\"https://shop.example\", \"https://evil.example\"):\n    answer = client.get(\"/items\", headers={\"Origin\": origin})\n    print(answer.status_code, answer.headers.get(\"access-control-allow-origin\"))\n# 200 https://shop.example\n# 200 None\n```\nВторой ответ тоже `200`! Сервер выполнил запрос, просто не дал разрешения, и читать ответ запретит **браузер**. Поэтому CORS не заменяет вход по токену: `curl` и чужой сервер на него не смотрят.\n\nПеред «непростым» запросом (например, с заголовком `Authorization` или методом `DELETE`) браузер сначала спрашивает разрешение запросом `OPTIONS`. Это **предварительный запрос**, preflight. Middleware отвечает на него само.\n\n## WebSockets: разговор без перезвона\nОбычный HTTP — это «вопрос — ответ». **WebSocket** держит соединение открытым, и обе стороны пишут когда захотят. Так делают чаты, игры и живые графики.\n```python\nfrom fastapi import FastAPI, WebSocket, WebSocketDisconnect\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\n@app.websocket(\"/echo\")\nasync def echo(socket: WebSocket):\n    await socket.accept()\n    try:\n        while True:\n            text = await socket.receive_text()\n            await socket.send_text(text.upper())\n    except WebSocketDisconnect:\n        print(\"клиент ушёл\")\n\nwith TestClient(app).websocket_connect(\"/echo\") as socket:\n    for word in (\"привет\", \"пока\"):\n        socket.send_text(word)\n        print(socket.receive_text())\n# ПРИВЕТ\n# ПОКА\n# клиент ушёл\n```\nПорядок такой: `accept()` принимает соединение, дальше идёт цикл обмена, а уход клиента приходит исключением `WebSocketDisconnect`. Адреса WebSocket начинаются с `ws://` или защищённого `wss://`, и в OpenAPI они не попадают.\n\n## JWT и API Security: повторим главное\n**JWT** — это три части через точку: заголовок, данные и подпись. Первые две лишь закодированы, их прочтёт любой. Подпись не скрывает данные, а защищает от подделки.\n```python\nimport jwt\n\nKEY = \"учебный-ключ-длиной-не-меньше-32-байтов\"\ntoken = jwt.encode({\"sub\": \"7\"}, KEY, algorithm=\"HS256\")\nprint(token.count(\".\"))                                    # 2\nprint(jwt.decode(token, KEY, algorithms=[\"HS256\"]))        # {'sub': '7'}\ntry:\n    jwt.decode(token, KEY + \"!\", algorithms=[\"HS256\"])\nexcept jwt.InvalidSignatureError:\n    print(\"подпись не подходит\")                           # подпись не подходит\n```\nКороткий список защиты, к которому мы вернёмся в уроке о безопасности:\n- ключ берут из переменных окружения, а не из кода;\n- у токена есть срок `exp`, алгоритм при проверке указан явно;\n- владельца записи проверяют в каждом обработчике: «вошёл» ещё не значит «можно смотреть чужое»;\n- в ответ отдают схему без лишних полей, снаружи работает только HTTPS.\n\n## Testing: проверка без сервера\nВсе примеры выше — почти готовые тесты. Осталось заменить `print` на `assert` и положить функцию в файл `test_*.py`:\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\n@app.get(\"/health\")\ndef health():\n    return {\"status\": \"ok\"}\n\ndef test_health():\n    response = TestClient(app).get(\"/health\")\n    assert response.status_code == 200\n    assert response.json() == {\"status\": \"ok\"}\n\ntest_health()\nprint(\"тест пройден\")      # тест пройден\n```\nОтдельный урок покажет подмену базы и асинхронные тесты.\n\n## Deployment: от ноутбука к серверу\n**Развёртывание** — запуск приложения там, где им пользуются. Команда для разработки и команда для сервера разные:\n```bash\nfastapi dev main.py                      # перезапуск при правке, только ваш компьютер\nfastapi run main.py --workers 4          # без перезапуска, 4 процесса, слушает все адреса\n```\nСнаружи обычно стоит Nginx: он принимает HTTPS и передаёт запросы приложению. Настройки приходят из переменных окружения, а адрес `/health` отвечает, жив ли сервис. У каждого из четырёх процессов **своя память**: словарь с данными в одном процессе другой не увидит.\n\n## Типичные ошибки\n- Поставили `allow_origins=[\"*\"]` и решили, что защитили API. Это, наоборот, разрешение для всех.\n- Написали адрес источника с косой чертой на конце: `https://shop.example/`. Браузер присылает без неё, строки не совпадут.\n- Создали `TestClient(app)` без `with` и удивляются, что lifespan не сработал.\n- Хранят список WebSocket-соединений в словаре и запускают несколько процессов: люди в одном чате не видят друг друга.\n- Запустили `fastapi dev` на сервере.\n\n## Итоги\n- `async def` — для кода с `await`, `def` — для обычных библиотек.\n- OpenAPI строится из аннотаций, Swagger UI и ReDoc — два вида на него.\n- Lifespan открывает общие ресурсы при старте и закрывает при остановке.\n- CORS управляет браузером, а не защищает сервер.\n- WebSocket — постоянное двустороннее соединение.\n- Токены, тесты и настройки окружения нужны до выкладки, а не после.",
  "tasks": [
   {
    "q": "Определите источник (origin) по адресу страницы. Источник — это схема, хост и порт. Если порт в адресе не указан или он стандартный (80 для http, 443 для https), в источнике порта нет.\n\nВходные данные:\nОдна строка — адрес, который начинается с «http://» или «https://». В нём могут быть порт, путь и параметры, например «https://shop.example:443/cart?id=5». Хост записан маленькими буквами.\n\nВыходные данные:\nОдна строка — источник, например «https://shop.example». Без косой черты на конце.",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import urlsplit\n\nurl = urlsplit(input().strip())\ndefault = {\"http\": 80, \"https\": 443}[url.scheme]\norigin = f\"{url.scheme}://{url.hostname}\"\nif url.port and url.port != default:\n    origin += f\":{url.port}\"\nprint(origin)",
    "method": "Функция urlsplit разбирает адрес, а поле port хранит уже число или None. Стандартный порт браузер в заголовок Origin не пишет, поэтому и мы его убираем. Путь и параметры к источнику не относятся.",
    "tests": [
     {
      "input": "https://shop.example:443/cart?id=5",
      "expected": "https://shop.example"
     },
     {
      "input": "http://localhost:3000/",
      "expected": "http://localhost:3000"
     },
     {
      "input": "http://shop.example:443/a/b",
      "expected": "http://shop.example:443"
     }
    ]
   },
   {
    "q": "Ответьте за CORSMiddleware: какой заголовок разрешения получит каждый запрос.\n\nВходные данные:\nВ первой строке разрешённые источники через пробел либо один знак «*» (можно всем). Во второй строке целое число n (от 1 до 20). Далее n строк — значения заголовка Origin.\n\nВыходные данные:\nДля каждого запроса одна строка: сам источник, если он есть в списке; «*», если разрешено всем; «нет», если источник не разрешён. Сравнение точное, с учётом каждого символа.",
    "lang": "python",
    "starter": "",
    "solution": "allowed = input().split()\nfor _ in range(int(input())):\n    origin = input().strip()\n    if \"*\" in allowed:\n        print(\"*\")\n    elif origin in allowed:\n        print(origin)\n    else:\n        print(\"нет\")",
    "method": "CORS сравнивает источник целиком, как строку. Поэтому лишняя косая черта, другой порт или http вместо https означают отказ. Сам ответ сервер при этом отдаёт, а прочитать его скрипту не даёт браузер.",
    "tests": [
     {
      "input": "https://shop.example http://localhost:3000\n3\nhttps://shop.example\nhttps://shop.example/\nhttp://localhost:8080",
      "expected": "https://shop.example\nнет\nнет"
     },
     {
      "input": "*\n2\nhttps://a.example\nhttp://b.example",
      "expected": "*\n*"
     },
     {
      "input": "https://a.example\n2\nhttp://a.example\nhttps://a.example",
      "expected": "нет\nhttps://a.example"
     }
    ]
   },
   {
    "q": "Прочитайте данные внутри JWT, не проверяя подпись. Это покажет, почему в токен нельзя класть секреты. Вторая часть токена — это JSON в кодировке base64url, у которой в конце убраны знаки «=».\n\nВходные данные:\nОдна строка — токен из трёх частей, разделённых точками.\n\nВыходные данные:\nПоля из второй части в алфавитном порядке, по одному в строке, в виде «имя = значение». Значения — только строки и целые числа.",
    "lang": "python",
    "starter": "import base64\nimport json\n\ntoken = input().strip()",
    "solution": "import base64\nimport json\n\ntoken = input().strip()\npart = token.split(\".\")[1]\npart += \"=\" * (-len(part) % 4)\ndata = json.loads(base64.urlsafe_b64decode(part))\nfor name in sorted(data):\n    print(f\"{name} = {data[name]}\")",
    "method": "Длина строки base64 должна делиться на 4, недостающие знаки «=» возвращает выражение -len(part) % 4. Ключ для чтения не понадобился: подпись доказывает, что данные не подменили, но не прячет их.",
    "tests": [
     {
      "input": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI3In0.abc",
      "expected": "sub = 7"
     },
     {
      "input": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI3Iiwicm9sZSI6ImFkbWluIn0.abc",
      "expected": "role = admin\nsub = 7"
     },
     {
      "input": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ2ZXJhIiwiZXhwIjoxMDB9.abc",
      "expected": "exp = 100\nsub = vera"
     }
    ]
   },
   {
    "q": "Напечатайте оглавление API по его описанию OpenAPI. Устаревшие операции пометьте.\n\nВходные данные:\nОдна строка — JSON с ключом paths. Внутри него для каждого пути — словарь, где ключ — метод маленькими буквами, а значение — словарь операции. В операции может быть «summary» (строка) и «deprecated» (true или false).\n\nВыходные данные:\nПо одной строке на операцию в том порядке, в каком они записаны: метод большими буквами, путь, знак «—» и summary, всё через один пробел. Если summary нет, выведите вместо него «без описания». Для устаревшей операции в конце добавьте « (устарело)».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nschema = json.loads(input())\nfor path, methods in schema[\"paths\"].items():\n    for method, operation in methods.items():\n        line = f\"{method.upper()} {path} — {operation.get('summary', 'без описания')}\"\n        if operation.get(\"deprecated\"):\n            line += \" (устарело)\"\n        print(line)",
    "method": "Описание OpenAPI — обычный вложенный словарь, поэтому хватает двух циклов. Необязательные поля читаем через get. Так же по этому файлу работают страницы документации и программы, создающие код клиента.",
    "tests": [
     {
      "input": "{\"paths\": {\"/books\": {\"get\": {\"summary\": \"Список книг\"}, \"post\": {\"summary\": \"Новая книга\"}}}}",
      "expected": "GET /books — Список книг\nPOST /books — Новая книга"
     },
     {
      "input": "{\"paths\": {\"/health\": {\"get\": {}}, \"/old\": {\"delete\": {\"summary\": \"Удалить\", \"deprecated\": true}}}}",
      "expected": "GET /health — без описания\nDELETE /old — Удалить (устарело)"
     },
     {
      "input": "{\"paths\": {\"/a/{id}\": {\"put\": {\"deprecated\": true}, \"get\": {\"summary\": \"Одна\", \"deprecated\": false}}}}",
      "expected": "PUT /a/{id} — без описания (устарело)\nGET /a/{id} — Одна"
     }
    ]
   },
   {
    "q": "Смоделируйте lifespan. Напишите асинхронный контекстный менеджер, который при старте открывает ресурсы по порядку, а при остановке закрывает их в обратном порядке, даже если приложение упало с ошибкой.\n\nВходные данные:\nВ первой строке имена ресурсов через пробел (от 1 до 10). Во второй строке запросы через пробел (от 1 до 10), каждый — одно слово. Слово «crash» означает ошибку: приложение останавливается, остальные запросы не выполняются.\n\nВыходные данные:\nДля каждого ресурса строка «открыт имя». Затем для каждого выполненного запроса строка «запрос слово», а для crash — строка «авария». В конце строки «закрыт имя» в обратном порядке.",
    "lang": "python",
    "starter": "import asyncio\nfrom contextlib import asynccontextmanager\n\n@asynccontextmanager\nasync def lifespan(names):\n    yield",
    "solution": "import asyncio\nfrom contextlib import asynccontextmanager\n\n@asynccontextmanager\nasync def lifespan(names):\n    for name in names:\n        print(\"открыт\", name)\n    try:\n        yield\n    finally:\n        for name in reversed(names):\n            print(\"закрыт\", name)\n\nasync def main():\n    names = input().split()\n    requests = input().split()\n    try:\n        async with lifespan(names):\n            for word in requests:\n                if word == \"crash\":\n                    print(\"авария\")\n                    raise RuntimeError(\"crash\")\n                print(\"запрос\", word)\n    except RuntimeError:\n        pass\n\nasyncio.run(main())",
    "method": "Код до yield — это старт, после — остановка. Блок finally гарантирует закрытие и при ошибке. Порядок обратный, потому что поздние ресурсы часто опираются на ранние: сначала закрываем то, что открыли последним.",
    "tests": [
     {
      "input": "db cache\na b",
      "expected": "открыт db\nоткрыт cache\nзапрос a\nзапрос b\nзакрыт cache\nзакрыт db"
     },
     {
      "input": "db\ncrash b",
      "expected": "открыт db\nавария\nзакрыт db"
     },
     {
      "input": "x y z\na crash c",
      "expected": "открыт x\nоткрыт y\nоткрыт z\nзапрос a\nавария\nзакрыт z\nзакрыт y\nзакрыт x"
     }
    ]
   },
   {
    "q": "Смоделируйте обработчик WebSocket на очереди сообщений. Клиент шлёт события, сервер отвечает, пока клиент не уйдёт.\n\nВходные данные:\nНесколько строк до конца ввода (от 1 до 30), последняя — всегда «close». Остальные имеют вид «text сообщение» или «ping». Сообщение непустое, в нём могут быть пробелы.\n\nВыходные данные:\nСначала строка «accept». На «ping» выведите «pong», на «text сообщение» — «echo сообщение». На «close» выведите «disconnect, сообщений: k», где k — сколько было строк text, и завершите работу.",
    "lang": "python",
    "starter": "class WebSocketDisconnect(Exception):\n    pass\n\ndef receive():\n    line = input()\n    if line == \"close\":\n        raise WebSocketDisconnect\n    return line",
    "solution": "class WebSocketDisconnect(Exception):\n    pass\n\ndef receive():\n    line = input()\n    if line == \"close\":\n        raise WebSocketDisconnect\n    return line\n\nprint(\"accept\")\ncount = 0\ntry:\n    while True:\n        line = receive()\n        if line == \"ping\":\n            print(\"pong\")\n        else:\n            count += 1\n            print(\"echo\", line.removeprefix(\"text \"))\nexcept WebSocketDisconnect:\n    print(f\"disconnect, сообщений: {count}\")",
    "method": "Бесконечный цикл заканчивается исключением — именно так устроен настоящий обработчик. Уход клиента здесь не ошибка, а обычное событие, поэтому его ловят и прибирают за клиентом.",
    "tests": [
     {
      "input": "text привет\nping\ntext как дела\nclose",
      "expected": "accept\necho привет\npong\necho как дела\ndisconnect, сообщений: 2"
     },
     {
      "input": "close",
      "expected": "accept\ndisconnect, сообщений: 0"
     },
     {
      "input": "ping\ntext ping\nclose",
      "expected": "accept\npong\necho ping\ndisconnect, сообщений: 1"
     }
    ]
   },
   {
    "q": "Ответьте на предварительный запрос браузера (preflight). Разрешение даётся, только если подходят источник, метод и все заголовки.\n\nВходные данные:\nШесть строк. Первые три — настройки сервера: разрешённые источники, методы и заголовки через пробел. Следующие три — что спрашивает браузер: источник, метод и заголовки через пробел (последняя строка может быть пустой). Регистр букв в именах заголовков не важен, методы всегда большими буквами.\n\nВыходные данные:\nОдна строка. «200 OK», если всё разрешено. Иначе «400» и через пробел то, что не подошло, через запятую с пробелом в порядке: origin, method, headers.",
    "lang": "python",
    "starter": "",
    "solution": "origins = input().split()\nmethods = input().split()\nheaders = input().lower().split()\norigin = input().strip()\nmethod = input().strip()\nasked = input().lower().split()\n\nfailures = []\nif origin not in origins:\n    failures.append(\"origin\")\nif method not in methods:\n    failures.append(\"method\")\nif any(name not in headers for name in asked):\n    failures.append(\"headers\")\nprint(\"400 \" + \", \".join(failures) if failures else \"200 OK\")",
    "method": "Так же рассуждает CORSMiddleware: собирает все несовпадения и отвечает кодом 400. Имена заголовков в HTTP не зависят от регистра, поэтому обе стороны приводим к маленьким буквам. Если такой отказ виден в браузере, сравните свои настройки с тем, что он спросил.",
    "tests": [
     {
      "input": "https://shop.example\nGET POST\nAuthorization\nhttps://shop.example\nPOST\nauthorization",
      "expected": "200 OK"
     },
     {
      "input": "https://shop.example\nGET\nAuthorization\nhttps://evil.example\nDELETE\nX-Secret",
      "expected": "400 origin, method, headers"
     },
     {
      "input": "https://a.example https://b.example\nGET PUT\nX-Id Authorization\nhttps://b.example\nPATCH\nx-id",
      "expected": "400 method"
     }
    ]
   },
   {
    "q": "Проверьте, не сломает ли новая версия API старых клиентов. Сравните два описания операций.\n\nВходные данные:\nДве строки — JSON: старое и новое описание. Каждое — словарь, где ключ — операция вида «GET /books», а значение — словарь с двумя списками: «required» (обязательные параметры) и «response» (поля ответа).\n\nВыходные данные:\nСписок ломающих изменений, по одному в строке. Операции старого описания берите в алфавитном порядке. Для каждой: если операции больше нет — «удалена операция ОПЕРАЦИЯ». Иначе сначала для каждого нового обязательного параметра «ОПЕРАЦИЯ: новый обязательный параметр ИМЯ», затем для каждого исчезнувшего поля ответа «ОПЕРАЦИЯ: пропало поле ИМЯ»; имена в алфавитном порядке. Если таких изменений нет, выведите «совместимо».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nold = json.loads(input())\nnew = json.loads(input())\nproblems = []\nfor name in sorted(old):\n    if name not in new:\n        problems.append(f\"удалена операция {name}\")\n        continue\n    before, after = old[name], new[name]\n    for param in sorted(set(after[\"required\"]) - set(before[\"required\"])):\n        problems.append(f\"{name}: новый обязательный параметр {param}\")\n    for field in sorted(set(before[\"response\"]) - set(after[\"response\"])):\n        problems.append(f\"{name}: пропало поле {field}\")\nprint(\"\\n\".join(problems) or \"совместимо\")",
    "method": "Старый клиент не знает о новом обязательном параметре и ждёт прежних полей. А вот новая операция или лишнее поле в ответе ему не мешают, поэтому их не считаем. Разность множеств сразу даёт и добавленное, и пропавшее.",
    "tests": [
     {
      "input": "{\"GET /books\": {\"required\": [], \"response\": [\"id\", \"title\"]}}\n{\"GET /books\": {\"required\": [], \"response\": [\"id\", \"title\", \"year\"]}, \"POST /books\": {\"required\": [\"title\"], \"response\": [\"id\"]}}",
      "expected": "совместимо"
     },
     {
      "input": "{\"GET /books\": {\"required\": [], \"response\": [\"id\", \"title\"]}, \"DELETE /books\": {\"required\": [\"id\"], \"response\": []}}\n{\"GET /books\": {\"required\": [\"page\", \"lang\"], \"response\": [\"id\"]}}",
      "expected": "удалена операция DELETE /books\nGET /books: новый обязательный параметр lang\nGET /books: новый обязательный параметр page\nGET /books: пропало поле title"
     },
     {
      "input": "{\"GET /a\": {\"required\": [\"id\"], \"response\": [\"name\"]}}\n{\"GET /a\": {\"required\": [], \"response\": [\"title\"]}}",
      "expected": "GET /a: пропало поле name"
     }
    ]
   },
   {
    "q": "Подключите к приложению app защиту CORS. Сайт открыт по адресу https://app.example, ему нужны методы GET, POST и DELETE и заголовок Authorization.\n\nЧто нужно написать:\nКод на Python: импорт CORSMiddleware из fastapi.middleware.cors и вызов app.add_middleware. В нём укажите allow_origins (только один этот источник), allow_methods (три метода) и allow_headers (один заголовок). Звёздочку «*» не используйте. Приложение app уже создано, создавать его не нужно.",
    "lang": "text",
    "starter": "",
    "solution": "from fastapi.middleware.cors import CORSMiddleware\n\napp.add_middleware(\n    CORSMiddleware,\n    allow_origins=[\"https://app.example\"],\n    allow_methods=[\"GET\", \"POST\", \"DELETE\"],\n    allow_headers=[\"Authorization\"],\n)",
    "method": "Middleware передаём классом, без скобок вызова, а настройки — именованными аргументами. Источник пишем без косой черты в конце. Перечислять методы и заголовки лучше явно: звёздочка разрешает больше, чем нужно сайту.",
    "tests": [
     {
      "check": "/from\\s+(fastapi|starlette)\\.middleware\\.cors\\s+import\\s+CORSMiddleware/.test(code) && /app\\.add_middleware\\(\\s*CORSMiddleware\\s*,/.test(code)",
      "label": "CORSMiddleware импортирован и подключён через app.add_middleware"
     },
     {
      "check": "/allow_origins\\s*=\\s*[\\[(]\\s*[\"']https:\\/\\/app\\.example[\"']\\s*,?\\s*[\\])]/.test(code) && !/[\"']\\*[\"']/.test(code)",
      "label": "Разрешён ровно один источник https://app.example"
     },
     {
      "check": "(() => { const m = (code.match(/allow_methods\\s*=\\s*[\\[(]([^\\])]*)[\\])]/) || [])[1] || \"\"; const w = (m.match(/[A-Z]+/g) || []).sort().join(); return w === \"DELETE,GET,POST\" && /allow_headers\\s*=\\s*[\\[(]\\s*[\"']authorization[\"']\\s*,?\\s*[\\])]/i.test(code); })()",
      "label": "Указаны методы GET, POST, DELETE и заголовок Authorization"
     }
    ]
   },
   {
    "q": "Соберите на своём компьютере приложение, в котором работают сразу несколько тем урока.\n\nЧто сделать:\nСоздайте main.py с приложением FastAPI, у которого заданы title и version. Добавьте lifespan, который при старте кладёт в app.state.started текущее время, а при остановке печатает «стоп». Добавьте адрес GET /health, возвращающий status и started, с тегом service и коротким описанием summary. Добавьте WebSocket /echo из урока и CORSMiddleware для http://localhost:3000. Напишите файл test_main.py: проверьте /health, эхо и заголовок access-control-allow-origin. Запустите pytest, затем fastapi dev main.py и откройте /docs и /redoc.\n\nРезультат:\nТесты проходят. На странице /docs видна группа service с адресом /health, адреса /echo в ней нет. После остановки сервера клавишами Ctrl+C в терминале напечатано «стоп».",
    "lang": "python",
    "starter": "",
    "solution": "# main.py\nfrom contextlib import asynccontextmanager\nfrom datetime import datetime, timezone\n\nfrom fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect\nfrom fastapi.middleware.cors import CORSMiddleware\n\n@asynccontextmanager\nasync def lifespan(app: FastAPI):\n    app.state.started = datetime.now(timezone.utc)\n    yield\n    print(\"стоп\")\n\napp = FastAPI(title=\"Обзор\", version=\"1.0.0\", lifespan=lifespan)\napp.add_middleware(CORSMiddleware, allow_origins=[\"http://localhost:3000\"])\n\n@app.get(\"/health\", tags=[\"service\"], summary=\"Жив ли сервис\")\ndef health(request: Request):\n    return {\"status\": \"ok\", \"started\": request.app.state.started}\n\n@app.websocket(\"/echo\")\nasync def echo(socket: WebSocket):\n    await socket.accept()\n    try:\n        while True:\n            await socket.send_text((await socket.receive_text()).upper())\n    except WebSocketDisconnect:\n        pass\n\n# test_main.py\nfrom fastapi.testclient import TestClient\nfrom main import app\n\ndef test_health_and_cors():\n    with TestClient(app) as client:\n        answer = client.get(\"/health\", headers={\"Origin\": \"http://localhost:3000\"})\n    assert answer.json()[\"status\"] == \"ok\"\n    assert answer.headers[\"access-control-allow-origin\"] == \"http://localhost:3000\"\n\ndef test_echo():\n    with TestClient(app).websocket_connect(\"/echo\") as socket:\n        socket.send_text(\"да\")\n        assert socket.receive_text() == \"ДА\"",
    "method": "В тесте /health клиент открыт через with: иначе lifespan не запустится и started не появится. Время FastAPI сам превращает в строку. WebSocket не виден в /docs, потому что OpenAPI описывает только обычные запросы.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "Сайт с чужого источника отправил простой GET, а CORS его не разрешает. Что произойдёт?",
    "o": [
     "Сервер ответит как обычно, но браузер не отдаст ответ скрипту страницы",
     "Сервер вернёт код 403 и не станет выполнять функцию-обработчик",
     "Браузер не отправит запрос, сервер о нём ничего не узнает",
     "FastAPI разорвёт соединение и запишет предупреждение в журнал"
    ],
    "a": 0,
    "e": "CORS — это правило для браузера. Простой запрос выполняется, но без разрешающего заголовка прочитать ответ нельзя."
   },
   {
    "q": "Какие из этих источников считаются одинаковыми?",
    "o": [
     "https://a.example и https://a.example:443",
     "https://a.example и http://a.example",
     "https://a.example и https://www.a.example",
     "https://a.example:8000 и https://a.example:9000"
    ],
    "a": 0,
    "e": "Источник — схема, хост и порт. Порт 443 для https стандартный, поэтому его можно не писать."
   },
   {
    "q": "Когда выполняется код после yield в функции lifespan?",
    "o": [
     "После каждого запроса, перед ответом",
     "После каждого запроса, вслед за ответом",
     "Сразу после старта, до первого запроса",
     "Один раз, при остановке приложения"
    ],
    "a": 3,
    "e": "До yield — запуск, после — остановка. Запросы обрабатываются, пока функция «стоит» на yield."
   },
   {
    "q": "Тест создаёт TestClient(app) без with, а обработчик читает app.state.db из lifespan. Что будет?",
    "o": [
     "Всё сработает: lifespan запустится при первом запросе",
     "Всё сработает: lifespan запускается при импорте приложения",
     "Ошибка: lifespan не запускался, и атрибута нет",
     "Ответ 404: без with маршруты приложения не регистрируются"
    ],
    "a": 2,
    "e": "Запуск и остановку TestClient выполняет только как контекстный менеджер."
   },
   {
    "q": "Внутри обработчика нужна обычная библиотека без await, которая ждёт сеть. Как его объявить?",
    "o": [
     "Через async def: так любой код становится неблокирующим",
     "Через def: FastAPI выполнит его в отдельном потоке",
     "Через async def и поставить await перед вызовом библиотеки",
     "Через def, но тогда другие запросы будут ждать его конца"
    ],
    "a": 1,
    "e": "async def выполняется в общем цикле событий, и обычный долгий вызов остановил бы всех."
   },
   {
    "q": "Откуда Swagger UI и ReDoc берут данные о ваших адресах?",
    "o": [
     "Из описания OpenAPI по адресу /openapi.json",
     "Из файла README, лежащего рядом с main.py",
     "Из журнала запросов, которые уже приходили",
     "Из таблицы маршрутов в базе данных проекта"
    ],
    "a": 0,
    "e": "Обе страницы — только способ показать один и тот же JSON."
   },
   {
    "q": "Что делает include_in_schema=False у операции?",
    "o": [
     "Убирает её из документации, но адрес продолжает работать",
     "Закрывает адрес для всех, у кого нет токена доступа",
     "Отключает проверку параметров и тела запроса",
     "Удаляет маршрут, и запрос к нему вернёт код 404"
    ],
    "a": 0,
    "e": "Скрытый адрес может найти кто угодно, поэтому защищать его всё равно нужно."
   },
   {
    "q": "Как обработчик WebSocket узнаёт, что клиент ушёл?",
    "o": [
     "receive_text() вызывает исключение WebSocketDisconnect",
     "receive_text() возвращает пустую строку вместо текста",
     "Переменная socket сама становится равной None",
     "FastAPI останавливает приложение и запускает его снова"
    ],
    "a": 0,
    "e": "Исключение ловят, чтобы прибрать за клиентом: убрать его из списка, закрыть ресурсы."
   },
   {
    "q": "Что защищает подпись JWT?",
    "o": [
     "Данные токена от чтения посторонними",
     "Токен от кражи из памяти браузера",
     "Сервер от слишком частых запросов",
     "Данные токена от незаметного изменения"
    ],
    "a": 3,
    "e": "Содержимое JWT прочтёт любой. Подпись показывает, что его не подменили."
   },
   {
    "q": "Сервер запущен с --workers 4, а счётчик посещений лежит в обычной переменной. Что увидят люди?",
    "o": [
     "Разные числа: у каждого процесса своя переменная",
     "Верное число: процессы делят общую память Python",
     "Ошибку при старте: нельзя иметь глобальные переменные",
     "Число в четыре раза больше, чем было посещений"
    ],
    "a": 0,
    "e": "Процессы не делят память. Общие данные хранят в базе или в Redis."
   }
  ]
 }
]);
