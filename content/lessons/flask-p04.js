addLessons("flask", [
 {
  "id": "fl-3-3",
  "body": "## Зачем тестировать сайт программой\nВы исправили форму входа. Работает ли теперь всё остальное: заметки, профиль, выход? Можно каждый раз открывать браузер и нажимать кнопки. На десятый раз вы что-нибудь пропустите. Автоматические тесты проверят сотню страниц за несколько секунд.\n\nИз курса о тестировании вы знаете pytest, фикстуры и правило «подготовить — сделать — проверить». Здесь мы научимся применять их к Flask: отправлять запросы без сервера, создавать чистую базу для каждого теста и проверять вход.\n\n## Flask Testing: с чего начать\nУстановка: `pip install pytest`. Расширение для тестов не нужно: всё уже есть в самом Flask. Обычная структура проекта:\n```text\nnotes/\n    __init__.py        фабрика create_app, модели, страницы\ntests/\n    conftest.py        общие фикстуры\n    test_pages.py\n    test_login.py\n    test_notes.py\n```\nЗапускают тесты из корня проекта:\n```bash\npython -m pytest\n```\nЗапись `python -m pytest` удобнее простой `pytest`: она добавляет текущую папку в пути поиска, и `import notes` сработает.\n\nДля тестов важна **фабрика** `create_app(config)`. Каждый тест получает своё приложение со своими настройками, и рабочая база в безопасности.\n\n## Тестовый клиент\nМетод `app.test_client()` создаёт «браузер без экрана». Он вызывает приложение напрямую, без сети и порта, поэтому работает очень быстро. Мы уже пользовались им в примерах, теперь разберём подробнее.\n```python\nfrom flask import Flask, redirect, request, session\n\napp = Flask(__name__)\napp.config.update(SECRET_KEY=\"test\", TESTING=True)\napp.json.ensure_ascii = False\n\n@app.get(\"/search\")\ndef search():\n    return {\"q\": request.args[\"q\"], \"lang\": request.headers.get(\"Accept-Language\")}\n\n@app.post(\"/hello\")\ndef hello():\n    session[\"name\"] = request.form[\"name\"]\n    return redirect(\"/me\")\n\n@app.get(\"/me\")\ndef me():\n    return f\"Вы - {session.get('name', 'гость')}\"\n\nclient = app.test_client()\n\nresponse = client.get(\"/search\", query_string={\"q\": \"чай и кофе\"}, headers={\"Accept-Language\": \"ru\"})\nprint(response.status_code, response.json)      # 200 {'lang': 'ru', 'q': 'чай и кофе'}\n\nresponse = client.post(\"/hello\", data={\"name\": \"Вера\"})\nprint(response.status_code, response.location)  # 302 /me\n\nresponse = client.post(\"/hello\", data={\"name\": \"Вера\"}, follow_redirects=True)\nprint(response.status_code, response.text)      # 200 Вы - Вера\nprint(response.request.path, len(response.history))     # /me 1\n\nprint(app.test_client().get(\"/me\").text)        # Вы - гость\n```\nЧто передать в запрос:\n- `query_string` — параметры адреса, клиент сам их закодирует;\n- `data` — поля формы, `json` — тело в формате JSON;\n- `headers` — заголовки;\n- `follow_redirects=True` — пройти по перенаправлениям до конца.\n\nЧто посмотреть в ответе: `status_code`, `text`, `json`, `headers`, `location`. Клиент хранит cookie, как настоящий браузер. Новый клиент — это новый посетитель.\n\n### Заглянуть в сессию\nИногда нужно проверить не страницу, а содержимое `session`. Если открыть клиент через `with`, данные последнего запроса остаются доступны. А `session_transaction` позволяет записать в сессию что-нибудь до запроса:\n```python\nfrom flask import Flask, session\n\napp = Flask(__name__)\napp.config.update(SECRET_KEY=\"test\", TESTING=True)\n\n@app.post(\"/cart/<item>\")\ndef add(item):\n    session[\"cart\"] = session.get(\"cart\", []) + [item]\n    return \"ок\"\n\nwith app.test_client() as client:\n    with client.session_transaction() as saved:\n        saved[\"cart\"] = [\"чай\"]                 # как будто товар уже лежал\n    client.post(\"/cart/кофе\")\n    print(session[\"cart\"])                      # ['чай', 'кофе']\n```\n\n### Что меняет TESTING\nОбычно ошибка в коде превращается в ответ 500. С настройкой `TESTING=True` исключение вылетает прямо в тест, и вы видите строку, где оно возникло:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\napp.add_url_rule(\"/\", view_func=lambda: str(1 / 0), endpoint=\"index\")\napp.logger.disabled = True                      # не печатать ошибку в журнал\n\nprint(app.test_client().get(\"/\").status_code)   # 500\napp.config[\"TESTING\"] = True\ntry:\n    app.test_client().get(\"/\")\nexcept ZeroDivisionError as error:\n    print(\"Поймали:\", error)                    # Поймали: division by zero\n```\nЕсли тест проверяет именно страницу ошибки 500, добавьте `PROPAGATE_EXCEPTIONS=False`.\n\n## Фикстуры\nСоздавать приложение и клиент в каждом тесте — лишние строки. Вынесем их в фикстуры. Файл `tests/conftest.py` pytest читает сам, импортировать его не нужно:\n```python\nimport pytest\nfrom notes import User, create_app, db\n\n@pytest.fixture\ndef app():\n    app = create_app({\n        \"TESTING\": True,\n        \"SQLALCHEMY_DATABASE_URI\": \"sqlite:///:memory:\",\n        \"WTF_CSRF_ENABLED\": False,\n    })\n    with app.app_context():\n        db.create_all()\n    yield app\n    with app.app_context():\n        db.drop_all()\n        db.engine.dispose()             # закрыть соединения с базой\n\n@pytest.fixture\ndef client(app):\n    return app.test_client()\n```\nПервый тест теперь занимает три строки. Файл `tests/test_pages.py`:\n```python\ndef test_index(client):\n    response = client.get(\"/\")\n    assert response.status_code == 200\n    assert \"Заметки\" in response.text\n```\nТест попросил `client`, тот попросил `app`, а pytest создал их по порядку. Всё до `yield` — подготовка, после — уборка.\n\nЗащита CSRF выключена настройкой: токен в каждом тесте только мешал бы. Проверьте её отдельным тестом, где она включена, чтобы не забыть про неё совсем.\n\n## Тестовая база\nТри правила:\n- **никогда не рабочая база.** Тесты удаляют таблицы. Адрес базы задаётся в фикстуре, а фабрика обязана его принять;\n- **чистая база для каждого теста.** Если тесты делят данные, они начинают зависеть от порядка запуска;\n- **тест сам создаёт то, что ему нужно**, а не надеется на «первого пользователя».\n\nФикстура без `scope` создаётся для каждого теста заново, а вместе с приложением создаётся и новая база в памяти. Поэтому данные не протекают.\n\nПроверяем и ответ, и результат в базе. Ответ «сохранено» ещё не доказывает, что данные сохранились. Файл `tests/test_notes.py`:\n```python\nfrom notes import Note, db\n\ndef test_note_is_saved(logged_in, app):\n    response = logged_in.post(\"/notes\", data={\"text\": \"  купить чай \"})\n    assert response.status_code == 302\n    with app.app_context():\n        notes = db.session.scalars(db.select(Note)).all()\n        assert [note.text for note in notes] == [\"купить чай\"]\n\ndef test_empty_note_is_rejected(logged_in, app):\n    assert logged_in.post(\"/notes\", data={\"text\": \"  \"}).status_code == 400\n    with app.app_context():\n        assert db.session.scalar(db.select(db.func.count(Note.id))) == 0\n```\nВторой тест проверяет, что при ошибке **ничего не изменилось**. О таких тестах часто забывают.\n\nБаза SQLite в памяти быстрая, но не во всём похожа на PostgreSQL: она мягче относится к типам и по умолчанию не следит за внешними ключами. Если на сервере PostgreSQL, самые важные тесты запускайте и с ней.\n\n### Ловушка: один контекст на весь тест\nХочется открыть `with app.app_context():` прямо вокруг `yield` и больше о нём не думать. Не делайте так. Flask использует открытый контекст вместо нового, и объект `g` становится общим для всех запросов теста. А Flask-Login хранит в нём текущего пользователя:\n```python\nfrom flask import Flask, g\n\napp = Flask(__name__)\n\n@app.get(\"/enter/<name>\")\ndef enter(name):\n    g.user = name\n    return \"ок\"\n\n@app.get(\"/who\")\ndef who():\n    return g.get(\"user\", \"гость\")\n\ndef scenario():\n    app.test_client().get(\"/enter/vera\")\n    return app.test_client().get(\"/who\").text       # другой посетитель!\n\nprint(scenario())               # гость\nwith app.app_context():\n    print(scenario())           # vera\n```\nС лишним контекстом совершенно другой клиент оказался Верой. Тест «гость не видит заметок» будет вести себя не так, как настоящий сайт. Открывайте контекст ненадолго: подготовили данные — закрыли.\n\nПо той же причине фикстура должна возвращать номер пользователя, а не сам объект: за пределами контекста SQLAlchemy не сможет догрузить его данные.\n\n## Тест входа\nБольшинство страниц закрыты. Добавим в `conftest.py` пользователя и вошедшего клиента:\n```python\nimport pytest\nfrom notes import User, db\n\n@pytest.fixture\ndef user(app):\n    with app.app_context():\n        user = User(email=\"vera@example.com\")\n        user.set_password(\"кот12345\")\n        db.session.add(user)\n        db.session.commit()\n        return user.id\n\n@pytest.fixture\ndef logged_in(client, user):\n    client.post(\"/login\", data={\"email\": \"vera@example.com\", \"password\": \"кот12345\"})\n    return client\n```\nТеперь сами тесты. Файл `tests/test_login.py`:\n```python\nimport pytest\n\ndef test_guest_goes_to_login(client):\n    response = client.get(\"/notes\")\n    assert response.status_code == 302\n    assert response.location == \"/login?next=%2Fnotes\"\n\ndef test_login(client, user):\n    response = client.post(\"/login\", data={\"email\": \"vera@example.com\", \"password\": \"кот12345\"},\n                           follow_redirects=True)\n    assert response.status_code == 200\n    assert response.request.path == \"/notes\"\n    assert \"Пока пусто\" in response.text\n\n@pytest.mark.parametrize(\"email, password\", [\n    (\"vera@example.com\", \"неверный\"),\n    (\"oleg@example.com\", \"кот12345\"),\n])\ndef test_wrong_login(client, user, email, password):\n    response = client.post(\"/login\", data={\"email\": email, \"password\": password})\n    assert response.status_code == 401\n    assert client.get(\"/notes\").status_code == 302      # по-прежнему гость\n```\nПоследняя строка важна. Мы проверили не только сообщение, но и то, что вход действительно не состоялся.\n\nТест `test_wrong_login` просит фикстуру `user`, хотя не использует её значение: без пользователя в базе неверный пароль проверить нельзя.\n\nСамая опасная ошибка сайтов — чужие данные. Поэтому нужен тест с **двумя** пользователями: первый создаёт заметку, второй входит через свой `app.test_client()` и не должен её видеть.\n\nЗапустим всё:\n```text\ntests/test_login.py .....                                                [ 62%]\ntests/test_notes.py ..                                                   [ 87%]\ntests/test_pages.py .                                                    [100%]\n\n============================== 8 passed in 0.82s ===============================\n```\nЕсли тест упал, pytest показывает, что именно не совпало:\n```text\n>           assert [note.text for note in notes] == [\"купить кофе\"]\nE           AssertionError: assert ['купить чай'] == ['купить кофе']\n```\n\n## Что ещё проверить\nНе нужно тестировать сам Flask. Проверяйте своё:\n- каждая страница открывается и отвечает верным кодом;\n- закрытые страницы закрыты: удобно перечислить их в `parametrize`;\n- форма принимает верные данные и отвергает неверные;\n- чужие данные недоступны.\n\nВнешние вещи — почту, оплату, чужие API — подменяют через `monkeypatch`, чтобы тест не отправил настоящее письмо. Подменяйте имя там, где его **используют**: если в `notes/views.py` написано `from notes.mail import send_mail`, то путь будет `\"notes.views.send_mail\"`.\n\nФункции без запросов, например генератор кода или расчёт скидки, проверяйте обычными тестами без клиента. Они ещё быстрее.\n\nСвои команды `flask` тоже проверяются: `app.test_cli_runner().invoke(args=[\"hello\"])` вернёт объект, в `output` которого лежит напечатанный текст.\n\n> Нашли ошибку на сайте — сначала напишите тест, который её повторяет, и только потом исправляйте. Она больше не вернётся незаметно.\n\n## Типичные ошибки\n- Проверка только кода 200. Страница с текстом «Ошибка» тоже может ответить 200.\n- Проверка всей страницы целиком: тест сломается от любого нового тега. Ищите важный кусок текста.\n- Один клиент на двух пользователей: cookie останутся от первого.\n- `scope=\"session\"` у базы без очистки между тестами.\n- Забытый `follow_redirects`, и тест ищет текст на пустой странице 302.\n\n## Итоги\n- `app.test_client()` отправляет запросы без сервера и хранит cookie; новый клиент — новый посетитель.\n- Фикстуры `app`, `client`, `logged_in` живут в `conftest.py`.\n- У каждого теста своя чистая база, её адрес передают в фабрику.\n- Контекст приложения открывают ненадолго, а не на весь тест.\n- Для входа проверяют удачу, неудачу, гостя и чужие данные.",
  "tasks": [
   {
    "q": "Напишите маленький отчёт о проверке страниц, похожий на отчёт pytest.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк: адрес, ожидаемый код и полученный код через пробел.\n\nВыходные данные:\nВ первой строке — по одному знаку на проверку подряд: точка, если коды равны, или F, если нет.\nДалее для каждой неудачи — строка «адрес: ждали A, получили B» в порядке ввода.\nВ последней строке — «N passed» или «M failed, N passed», если есть неудачи.",
    "lang": "python",
    "starter": "",
    "solution": "marks = \"\"\nfailures = []\nn = int(input())\nfor _ in range(n):\n    path, expected, actual = input().split()\n    if expected == actual:\n        marks += \".\"\n    else:\n        marks += \"F\"\n        failures.append(f\"{path}: ждали {expected}, получили {actual}\")\nprint(marks)\nfor line in failures:\n    print(line)\nif failures:\n    print(f\"{len(failures)} failed, {n - len(failures)} passed\")\nelse:\n    print(f\"{n} passed\")",
    "method": "Сначала собираем всё, потом печатаем: строка со знаками должна идти раньше подробностей. Коды сравниваем как строки, переводить их в числа незачем. Настоящий pytest тоже показывает сначала точки, затем причины и в конце итог.",
    "tests": [
     {
      "input": "3\n/ 200 200\n/notes 302 302\n/login 200 200",
      "expected": "...\n3 passed"
     },
     {
      "input": "4\n/ 200 200\n/admin 403 200\n/oops 404 500\n/login 200 200",
      "expected": ".FF.\n/admin: ждали 403, получили 200\n/oops: ждали 404, получили 500\n2 failed, 2 passed"
     },
     {
      "input": "1\n/ 200 500",
      "expected": "F\n/: ждали 200, получили 500\n1 failed, 0 passed"
     }
    ]
   },
   {
    "q": "Напишите первый тест страницы. Фикстура client уже есть в файле conftest.py.\n\nЧто нужно написать:\nФункцию test_about с фикстурой client. Она открывает адрес /about методом GET и проверяет двумя отдельными assert: код ответа равен 200 и в тексте ответа есть строка О проекте.",
    "lang": "text",
    "starter": "def about():\n    client.get(\"/about\")",
    "solution": "def test_about(client):\n    response = client.get(\"/about\")\n    assert response.status_code == 200\n    assert \"О проекте\" in response.text",
    "method": "Имя должно начинаться с test_, иначе pytest не найдёт функцию. Фикстуру просят параметром с тем же именем. Две отдельные проверки лучше одной с and: по отчёту сразу видно, что именно не сошлось.",
    "tests": [
     {
      "check": "has(/^def test_about\\(\\s*client\\s*(:\\s*\\w+\\s*)?\\)[^:\\n]*:/m)",
      "label": "Тест назван правильно и получает client"
     },
     {
      "check": "has(/client\\.get\\(\\s*[\"']\\/about[\"']\\s*\\)/) && has(/^assert (\\w+\\.status_code == (200|HTTPStatus\\.OK)|200 == \\w+\\.status_code)\\s*$/m)",
      "label": "Открыта страница /about и проверен код 200"
     },
     {
      "check": "has(/^assert (b?[\"']О проекте[\"']|[\"']О проекте[\"']\\.encode\\([^)]*\\)) in \\w+(\\.text|\\.data|\\.get_data\\((as_text\\s*=\\s*True)?\\)|\\.data\\.decode\\([^)]*\\))\\s*$/m)",
      "label": "Проверен текст страницы"
     }
    ]
   },
   {
    "q": "Тестовый клиент хранит cookie, а новый клиент начинает с чистого листа. Смоделируйте это для сайта со счётчиком посещений.\n\nСайт хранит счётчик в cookie клиента: при каждом открытии увеличивает его на 1 и отвечает новым значением.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n команд:\nnew имя — создать клиента (если имя уже есть, клиент заменяется новым);\nget имя — открыть страницу;\nclear имя — удалить cookie клиента.\nКлиент к моменту get и clear уже создан.\n\nВыходные данные:\nНа каждую команду get — строка «имя: число».",
    "lang": "python",
    "starter": "",
    "solution": "class Client:\n    def __init__(self):\n        self.cookies = {}\n\n    def get(self):\n        self.cookies[\"visits\"] = self.cookies.get(\"visits\", 0) + 1\n        return self.cookies[\"visits\"]\n\nclients = {}\nfor _ in range(int(input())):\n    command, name = input().split()\n    if command == \"new\":\n        clients[name] = Client()\n    elif command == \"clear\":\n        clients[name].cookies.clear()\n    else:\n        print(f\"{name}: {clients[name].get()}\")",
    "method": "Словарь cookie принадлежит объекту, поэтому посетители не мешают друг другу. Если бы cookies был атрибутом класса, все клиенты делили бы один словарь — в тестах это выглядело бы как чужой вход. Поэтому второго пользователя в тесте создают вторым вызовом test_client.",
    "tests": [
     {
      "input": "5\nnew vera\nget vera\nget vera\nnew oleg\nget oleg",
      "expected": "vera: 1\nvera: 2\noleg: 1"
     },
     {
      "input": "6\nnew a\nget a\nnew a\nget a\nclear a\nget a",
      "expected": "a: 1\na: 1\na: 1"
     },
     {
      "input": "7\nnew a\nnew b\nget a\nget b\nget a\nclear b\nget b",
      "expected": "a: 1\nb: 1\na: 2\nb: 1"
     }
    ]
   },
   {
    "q": "Напишите фикстуры для файла conftest.py. Строки import pytest и from shop import create_app, db уже есть.\n\nЧто нужно написать:\nФикстуру app: она создаёт приложение вызовом create_app со словарём настроек, в котором TESTING равно True, а SQLALCHEMY_DATABASE_URI — база SQLite в памяти. Внутри контекста приложения она создаёт таблицы и отдаёт app через yield или return. Весь тест внутри контекста работать не должен.\nФикстуру client: она получает app и возвращает тестовый клиент.",
    "lang": "text",
    "starter": "app = create_app()\nclient = app.test_client()",
    "solution": "@pytest.fixture\ndef app():\n    app = create_app({\"TESTING\": True, \"SQLALCHEMY_DATABASE_URI\": \"sqlite:///:memory:\"})\n    with app.app_context():\n        db.create_all()\n    yield app\n\n@pytest.fixture\ndef client(app):\n    return app.test_client()",
    "method": "Строка yield стоит без отступа блока with: контекст к этому времени уже закрыт, и каждый запрос откроет свой. Область действия у фикстур обычная, то есть новая база достаётся каждому тесту. Отдельная база в памяти гарантирует, что рабочие данные не пострадают.",
    "tests": [
     {
      "check": "(t => /@pytest\\.fixture(\\(\\s*\\))?\\s*def app\\(\\s*\\)[^:]*:/.test(t) && /create_app\\(/.test(t) && /([\"']TESTING[\"']\\s*:|TESTING\\s*=)\\s*True/.test(t) && /([\"']SQLALCHEMY_DATABASE_URI[\"']\\s*:|SQLALCHEMY_DATABASE_URI\\s*=)\\s*[\"']sqlite:\\/\\/(\\/:memory:)?[\"']/.test(t))(lines.join(\" \"))",
      "label": "Приложение создаётся с тестовыми настройками"
     },
     {
      "check": "(t => { const m = t.match(/^([ \\t]*)with \\w+\\.app_context\\(\\s*\\)\\s*:[ \\t]*\\n[ \\t]+db\\.create_all\\(\\s*\\)/m), y = t.match(/^([ \\t]*)(yield|return) \\w*app\\w*\\s*$/m); return !!m && !!y && y.index > m.index && y[1].length <= m[1].length; })(code.replace(/\\r/g, \"\"))",
      "label": "Таблицы создаются внутри короткого контекста"
     },
     {
      "check": "(t => /@pytest\\.fixture(\\(\\s*\\))?\\s*def client\\(\\s*app\\s*\\)[^:]*:\\s*(return|yield) app\\.test_client\\(\\s*\\)/.test(t))(lines.join(\" \"))",
      "label": "Фикстура client возвращает тестовый клиент"
     }
    ]
   },
   {
    "q": "Повторите работу параметра follow_redirects. Клиент открывает адрес; если страница перенаправляет, он идёт дальше и запоминает пройденные адреса в history.\n\nЕсли адрес встретился второй раз, клиент сообщает о зацикливании и останавливается. Адреса, которых нет в списке, отвечают 404.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк с описанием страниц: «адрес 200» или «адрес 302 новый_адрес». Затем строка с целым числом m (от 1 до 20) и m адресов, которые открывает клиент, по одному в строке.\n\nВыходные данные:\nДля каждого открытого адреса — строка «код адрес», где код и адрес — последней страницы. Если были перенаправления, в конце добавьте « через » и пройденные адреса через « -> ». При зацикливании — строка «цикл: адрес», где адрес — тот, который встретился повторно.",
    "lang": "python",
    "starter": "",
    "solution": "pages = {}\nfor _ in range(int(input())):\n    path, code, *target = input().split()\n    pages[path] = (code, target[0] if target else None)\n\ndef follow(path):\n    history = []\n    while True:\n        code, target = pages.get(path, (\"404\", None))\n        if target is None:\n            tail = f\" через {' -> '.join(history)}\" if history else \"\"\n            return f\"{code} {path}{tail}\"\n        history.append(path)\n        path = target\n        if path in history:\n            return f\"цикл: {path}\"\n\nfor _ in range(int(input())):\n    print(follow(input()))",
    "method": "Список history нужен дважды: показать путь и заметить повтор. Без проверки программа зависла бы на двух страницах, которые отправляют друг на друга. Так бывает на деле, если страница входа сама закрыта от гостей. Настоящий клиент в этом случае выбрасывает исключение ClientRedirectError.",
    "tests": [
     {
      "input": "4\n/ 200\n/old 302 /new\n/new 302 /\n/login 200\n2\n/old\n/login",
      "expected": "200 / через /old -> /new\n200 /login"
     },
     {
      "input": "3\n/a 302 /b\n/b 302 /a\n/c 302 /x\n3\n/a\n/c\n/zzz",
      "expected": "цикл: /a\n404 /x через /c\n404 /zzz"
     },
     {
      "input": "2\n/login 302 /login\n/start 302 /login\n1\n/start",
      "expected": "цикл: /login"
     }
    ]
   },
   {
    "q": "Посмотрите, как область действия фикстуры влияет на тесты. База — это просто число строк в ней. Фикстура с областью function создаёт пустую базу для каждого теста, с областью session — одну на весь запуск.\n\nКаждый тест добавляет в базу a строк и проверяет, что в ней стало ровно b строк.\n\nВходные данные:\nВ первой строке — function или session. Во второй — целое число n (от 1 до 50). Далее n строк: имя теста, числа a и b через пробел.\nВ последней строке — одно слово: прямо или обратно. Это порядок запуска тестов.\n\nВыходные данные:\nДля каждого теста в порядке запуска — строка «имя: passed» или «имя: failed, в базе K».",
    "lang": "python",
    "starter": "",
    "solution": "scope = input()\ntests = [input().split() for _ in range(int(input()))]\nif input() == \"обратно\":\n    tests.reverse()\nbase = 0\nfor name, added, expected in tests:\n    if scope == \"function\":\n        base = 0\n    base += int(added)\n    if base == int(expected):\n        print(f\"{name}: passed\")\n    else:\n        print(f\"{name}: failed, в базе {base}\")",
    "method": "С общей базой результат зависит от порядка: одни и те же тесты то проходят, то падают. С областью function порядок не важен, каждый тест видит только свои данные. Ради скорости базу иногда делают общей, но тогда после каждого теста её очищают.",
    "tests": [
     {
      "input": "function\n2\ntest_one 1 1\ntest_two 2 2\nобратно",
      "expected": "test_two: passed\ntest_one: passed"
     },
     {
      "input": "session\n2\ntest_one 1 1\ntest_two 2 3\nпрямо",
      "expected": "test_one: passed\ntest_two: passed"
     },
     {
      "input": "session\n2\ntest_one 1 1\ntest_two 2 3\nобратно",
      "expected": "test_two: failed, в базе 2\ntest_one: failed, в базе 3"
     }
    ]
   },
   {
    "q": "Одним тестом проверьте, что гость не может открыть закрытые страницы. Фикстура client и импорт pytest уже есть.\n\nЧто нужно написать:\nТест test_guest_is_redirected с параметрами через pytest.mark.parametrize. Он запускается для трёх адресов: /notes, /profile и /settings. Каждый запуск открывает адрес методом GET и проверяет, что код ответа 302, а адрес перенаправления начинается с /login.",
    "lang": "text",
    "starter": "def test_guest_is_redirected(client):\n    assert client.get(\"/notes\").status_code == 200",
    "solution": "@pytest.mark.parametrize(\"path\", [\"/notes\", \"/profile\", \"/settings\"])\ndef test_guest_is_redirected(client, path):\n    response = client.get(path)\n    assert response.status_code == 302\n    assert response.location.startswith(\"/login\")",
    "method": "С параметрами pytest покажет три отдельных теста, и по отчёту видно, какая страница осталась открытой. Если в цикле for упадёт первая проверка, остальные адреса не проверятся. Новую закрытую страницу добавляют одним словом в список. Полное сравнение адреса не годится: к /login добавится параметр next.",
    "tests": [
     {
      "check": "(t => { const m = t.match(/@pytest\\.mark\\.parametrize\\(\\s*[\"']\\w+[\"']\\s*,\\s*[\\[(]([\\s\\S]*?)[\\])]\\s*,?\\s*\\)\\s*def test_guest_is_redirected\\(/); return !!m && [\"/notes\", \"/profile\", \"/settings\"].every(p => new RegExp(\"[\\\"']\" + p + \"[\\\"']\").test(m[1])); })(lines.join(\" \"))",
      "label": "Три адреса переданы через parametrize"
     },
     {
      "check": "(t => { const m = t.match(/parametrize\\(\\s*[\"'](\\w+)[\"']/); return !!m && new RegExp(\"def test_guest_is_redirected\\\\((?=[^)]*\\\\bclient\\\\b)(?=[^)]*\\\\b\" + m[1] + \"\\\\b)[^)]*\\\\)\").test(t) && new RegExp(\"client\\\\.get\\\\(\\\\s*\" + m[1] + \"\\\\s*\\\\)\").test(t); })(lines.join(\" \"))",
      "label": "Адрес приходит параметром и открывается"
     },
     {
      "check": "has(/assert [^\\n]*status_code == 302\\b/) && has(/assert [^\\n]*(location|headers\\[\\s*[\"']Location[\"']\\s*\\])[^\\n]*(\\.startswith\\(\\s*[\"']\\/login[\"']\\s*\\)|\\.split\\([^)]*\\)\\[0\\] == [\"']\\/login[\"'])|assert [\"']\\/login[\"'] in [^\\n]*(location|headers\\[\\s*[\"']Location[\"']\\s*\\])/)",
      "label": "Проверены код 302 и адрес /login"
     }
    ]
   },
   {
    "q": "Напишите маленький механизм фикстур. Фикстура может просить другие фикстуры. Перед тестом они создаются, после теста убираются в обратном порядке.\n\nПравила: зависимости создаются раньше самой фикстуры, в том порядке, в каком перечислены. Каждая фикстура создаётся один раз за тест, даже если её просят несколько раз.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк: имя фикстуры и через пробел имена фикстур, которые она просит (может не быть ни одной). Циклов нет.\nЗатем целое число m (от 1 до 10) и m строк: имя теста и фикстуры, которые он просит.\n\nВыходные данные:\nДля каждого теста — строка вида «тест: +app +client тест -client -app»: создание со знаком «+», затем имя теста, затем уборка со знаком «-».",
    "lang": "python",
    "starter": "",
    "solution": "needs = {}\nfor _ in range(int(input())):\n    name, *parents = input().split()\n    needs[name] = parents\n\ndef create(name, order):\n    if name in order:\n        return\n    for parent in needs[name]:\n        create(parent, order)\n    order.append(name)\n\nfor _ in range(int(input())):\n    test, *wanted = input().split()\n    order = []\n    for name in wanted:\n        create(name, order)\n    steps = [f\"+{name}\" for name in order] + [test] + [f\"-{name}\" for name in reversed(order)]\n    print(f\"{test}: {' '.join(steps)}\")",
    "method": "Рекурсивная функция сначала создаёт всё, от чего зависит фикстура, и только потом её саму. Список order одновременно хранит порядок и помогает не создавать дважды. Обратный порядок уборки важен: нельзя удалить приложение, пока жив клиент, которому оно нужно.",
    "tests": [
     {
      "input": "3\napp\nclient app\nuser app\n2\ntest_index client\ntest_login client user",
      "expected": "test_index: +app +client test_index -client -app\ntest_login: +app +client +user test_login -user -client -app"
     },
     {
      "input": "4\napp\nclient app\nuser app\nlogged_in client user\n1\ntest_notes logged_in app",
      "expected": "test_notes: +app +client +user +logged_in test_notes -logged_in -user -client -app"
     },
     {
      "input": "1\napp\n1\ntest_sum",
      "expected": "test_sum: test_sum"
     }
    ]
   },
   {
    "q": "Напишите тест неудачного входа. Фикстуры client и user уже есть: user создаёт пользователя с почтой vera@example.com и паролем кот12345. Закрытая страница — /profile.\n\nЧто нужно написать:\nФункцию test_wrong_password с обеими фикстурами. Она отправляет на /login методом POST форму с полями email и password: почта верная, пароль любой другой. Затем проверяет, что код ответа 401 и что после этого страница /profile отвечает кодом 302.",
    "lang": "text",
    "starter": "def test_wrong_password(client):\n    response = client.post(\"/login\")",
    "solution": "def test_wrong_password(client, user):\n    response = client.post(\"/login\", data={\"email\": \"vera@example.com\", \"password\": \"неверный\"})\n    assert response.status_code == 401\n    assert client.get(\"/profile\").status_code == 302",
    "method": "Без фикстуры user тест прошёл бы по неверной причине: пользователя нет вообще. Вторая проверка доказывает, что посетитель остался гостем. Бывает ошибка, когда сайт показывает «неверный пароль», но пользователя уже записал в сессию.",
    "tests": [
     {
      "check": "has(/^def test_wrong_password\\((?=[^)]*\\bclient\\b)(?=[^)]*\\buser\\b)[^)]*\\)[^:\\n]*:/m)",
      "label": "Тест просит client и user"
     },
     {
      "check": "(t => /client\\.post\\(\\s*[\"']\\/login[\"']\\s*,[^#]*data\\s*=/.test(t) && /([\"']email[\"']\\s*:|\\bemail\\s*=)\\s*[\"']vera@example\\.com[\"']/.test(t) && /([\"']password[\"']\\s*:|\\bpassword\\s*=)\\s*[\"'](?!кот12345[\"'])[^\"']*[\"']/.test(t))(lines.join(\" \"))",
      "label": "Отправлена форма с верной почтой и неверным паролем"
     },
     {
      "check": "(t => { const a = t.search(/assert [^\\n]*status_code == 401\\b/), b = t.search(/client\\.get\\(\\s*[\"']\\/profile[\"']\\s*\\)/); return a >= 0 && b > t.search(/client\\.post\\(/) && /assert [^\\n]*status_code == 302\\b/.test(t); })(lines.join(\"\\n\"))",
      "label": "Проверены код 401 и закрытая страница"
     }
    ]
   },
   {
    "q": "Напишите проигрыватель сценариев для сайта заметок: он выполняет запросы от имени разных посетителей и сверяет коды.\n\nСайт работает так:\nPOST /login имя — любое имя из латинских букв входит: код 302;\nPOST /notes текст — гость получает 302, пустой текст — 400, иначе заметка сохраняется: 302;\nGET /notes/N — гость получает 302; если заметки N нет или она чужая — 404; своя — 200;\nPOST /logout — код 302, посетитель становится гостем.\nЗаметки нумеруются с 1 в общем порядке.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 100). Далее n строк: посетитель, ожидаемый код, метод, адрес и, если нужно, значение (одно слово). Если для POST /notes значения нет, текст пустой.\n\nВыходные данные:\nДля каждого шага, где код не совпал, — строка «шаг K: ждали A, получили B» (шаги с 1). В последней строке — «верно: X из N».",
    "lang": "python",
    "starter": "",
    "solution": "users = {}\nnotes = []\n\ndef handle(visitor, method, path, value):\n    if path == \"/login\":\n        users[visitor] = value\n        return 302\n    if path == \"/logout\":\n        users.pop(visitor, None)\n        return 302\n    name = users.get(visitor)\n    if name is None:\n        return 302\n    if method == \"POST\":\n        if not value:\n            return 400\n        notes.append(name)\n        return 302\n    number = int(path.rsplit(\"/\", 1)[1])\n    if 1 <= number <= len(notes) and notes[number - 1] == name:\n        return 200\n    return 404\n\nn = int(input())\ngood = 0\nfor step in range(1, n + 1):\n    visitor, expected, method, path, *rest = input().split()\n    code = handle(visitor, method, path, rest[0] if rest else \"\")\n    if code == int(expected):\n        good += 1\n    else:\n        print(f\"шаг {step}: ждали {expected}, получили {code}\")\nprint(f\"верно: {good} из {n}\")",
    "method": "Посетитель и пользователь — разные вещи: посетитель b1 — это браузер, а имя лежит в его сессии. Поэтому один человек может войти с двух браузеров и увидеть свои заметки в обоих. Для чужой заметки ответ 404, а не 403: так сайт не выдаёт, что она существует.",
    "tests": [
     {
      "input": "6\nb1 302 POST /notes tea\nb1 302 POST /login vera\nb1 302 POST /notes tea\nb1 200 GET /notes/1\nb2 302 POST /login oleg\nb2 404 GET /notes/1",
      "expected": "верно: 6 из 6"
     },
     {
      "input": "5\nb1 302 POST /login vera\nb1 302 POST /notes\nb1 302 POST /notes tea\nb1 302 POST /logout\nb1 200 GET /notes/1",
      "expected": "шаг 2: ждали 302, получили 400\nшаг 5: ждали 200, получили 302\nверно: 3 из 5"
     },
     {
      "input": "5\nb1 302 POST /login vera\nb1 302 POST /notes tea\nb2 302 POST /login vera\nb2 200 GET /notes/1\nb2 200 GET /notes/2",
      "expected": "шаг 5: ждали 200, получили 404\nверно: 4 из 5"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что нужно запустить, чтобы `app.test_client()` мог отправить запрос?",
    "o": [
     "Сервер командой `flask run`",
     "Браузер с открытой страницей сайта",
     "Ничего, он вызывает приложение напрямую",
     "Сервер Gunicorn на порту 8000"
    ],
    "a": 2,
    "e": "Тестовый клиент не использует сеть, поэтому тесты такие быстрые."
   },
   {
    "q": "Как в тесте изобразить двух разных посетителей?",
    "o": [
     "Создать два клиента вызовом `test_client()`",
     "Отправить два запроса одним клиентом",
     "Добавить параметр `user=2` к запросу",
     "Создать два приложения с разными портами"
    ],
    "a": 0,
    "e": "Каждый клиент хранит свои cookie, а значит, и свою сессию."
   },
   {
    "q": "Что меняет настройка `TESTING=True`?",
    "o": [
     "Все запросы автоматически становятся успешными",
     "Исключения из страниц вылетают прямо в тест",
     "Данные перестают записываться в базу",
     "Flask сам создаёт тестового пользователя"
    ],
    "a": 1,
    "e": "Без неё ошибка превратилась бы в ответ 500, и причину пришлось бы искать в журнале."
   },
   {
    "q": "Тест проверяет текст страницы после входа, но `response.text` содержит страницу перенаправления. Что добавить?",
    "o": [
     "`TESTING=False`",
     "`status_code=200`",
     "`follow_redirects=True`",
     "`session_transaction=True`"
    ],
    "a": 2,
    "e": "Клиент по умолчанию не переходит по перенаправлениям."
   },
   {
    "q": "Почему у каждого теста должна быть своя чистая база?",
    "o": [
     "Иначе pytest не найдёт тесты",
     "Иначе нельзя использовать фикстуры",
     "Иначе результат зависит от порядка запуска тестов",
     "Иначе Flask откажется запускаться"
    ],
    "a": 2,
    "e": "Данные одного теста не должны влиять на другой."
   },
   {
    "q": "Где pytest ищет общие фикстуры `app` и `client`?",
    "o": [
     "В файле `config.py`",
     "В файле `fixtures.json`",
     "В файле `conftest.py`",
     "В папке `templates`"
    ],
    "a": 2,
    "e": "Этот файл pytest читает сам, импортировать фикстуры из него не нужно."
   },
   {
    "q": "Чем опасен `app_context`, открытый на весь тест?",
    "o": [
     "База данных открывается только для чтения",
     "Объект `g` становится общим для всех запросов",
     "Клиент перестаёт хранить cookie",
     "Запросы POST превращаются в GET"
    ],
    "a": 1,
    "e": "Flask-Login хранит в g текущего пользователя, и гость может оказаться вошедшим."
   },
   {
    "q": "Как правильно отключить CSRF-защиту форм для тестов?",
    "o": [
     "Удалить `hidden_tag()` из шаблонов",
     "Передать `WTF_CSRF_ENABLED: False` в настройки тестового приложения",
     "Убрать `SECRET_KEY` из настроек",
     "Отправлять все формы методом GET"
    ],
    "a": 1,
    "e": "Меняется только тестовое приложение, рабочий сайт остаётся защищённым."
   },
   {
    "q": "Тест неверного пароля не просит фикстуру `user`. Чем это плохо?",
    "o": [
     "Тест нельзя будет запустить отдельно",
     "Код ответа станет 500",
     "Пароль попадёт в журнал",
     "Вход не удастся просто потому, что пользователя нет"
    ],
    "a": 3,
    "e": "Тест пройдёт, даже если пароль вообще не проверяется."
   },
   {
    "q": "Что проверить после запроса, который должен был отклонить пустую заметку?",
    "o": [
     "Только код 200",
     "Код 400 и то, что в базе ничего не появилось",
     "Только время ответа",
     "Что страница содержит тег `h1`"
    ],
    "a": 1,
    "e": "При ошибке данные не должны измениться, и это нужно доказать."
   }
  ]
 },
 {
  "id": "fl-3-4",
  "body": "## Быстрый и стойкий сайт\nПриложение работает, тесты проходят. Но вот приходят настоящие посетители, и появляются новые вопросы. Главная страница каждый раз считает одно и то же. Письмо отправляется три секунды, и всё это время человек смотрит на пустой экран. Кто-то шлёт тысячу запросов в минуту. А кто-то ищет дыры.\n\nВ этом уроке четыре инструмента: **кеш**, **фоновые задачи**, **ограничение запросов** и **защита**.\n\n## Flask-Caching\n**Кеш** — место, где лежат готовые результаты. Первый раз считаем и запоминаем, дальше отдаём готовое, пока не истечёт срок. Установка: `pip install Flask-Caching`.\n```python\nfrom flask import Flask, request\nfrom flask_caching import Cache\n\napp = Flask(__name__)\napp.config[\"CACHE_TYPE\"] = \"SimpleCache\"\ncache = Cache(app)\ncalls = []\n\n@app.get(\"/top\")\n@cache.cached(timeout=60)                           # маршрут сверху, кеш под ним\ndef top():\n    calls.append(\"top\")\n    return \"Лучшие товары\"\n\n@app.get(\"/search\")\n@cache.cached(timeout=60, query_string=True)        # учитывать параметры адреса\ndef search():\n    calls.append(request.args[\"q\"])\n    return f\"Найдено: {request.args['q']}\"\n\nclient = app.test_client()\nfor path in (\"/top\", \"/top\", \"/search?q=чай\", \"/search?q=кофе\", \"/search?q=чай\"):\n    client.get(path)\nprint(calls)        # ['top', 'чай', 'кофе']\n```\nПять запросов, а работали мы три раза.\n\nПо умолчанию ключ кеша — это путь **без параметров**. Если забыть `query_string=True`, все поиски покажут результат первого из них.\n\nГде хранится кеш, решает настройка `CACHE_TYPE`:\n- `SimpleCache` — в памяти процесса. Годится для разработки: у каждой копии программы кеш свой, и они расходятся;\n- `RedisCache` с адресом в `CACHE_REDIS_URL` — общий для всех копий, обычный выбор для сервера;\n- `NullCache` — ничего не хранит, удобен в тестах.\n\n### Кеш функции и отдельного значения\nЗапоминать можно и результат обычной функции с учётом аргументов, и любое значение вручную:\n```python\nfrom flask import Flask\nfrom flask_caching import Cache\n\napp = Flask(__name__)\napp.config[\"CACHE_TYPE\"] = \"SimpleCache\"\ncache = Cache(app)\ncalls = []\n\n@cache.memoize(timeout=300)\ndef rating(product_id):\n    calls.append(product_id)                    # здесь был бы тяжёлый запрос к базе\n    return product_id * 10\n\nwith app.app_context():\n    rating(1), rating(1), rating(2)\n    print(calls)                                # [1, 2]\n    cache.delete_memoized(rating, 1)            # товар 1 изменился\n    rating(1), rating(2)\n    print(calls)                                # [1, 2, 1]\n\n    cache.set(\"rate\", 92, timeout=60)\n    print(cache.get(\"rate\"), cache.get(\"нет такого\"))       # 92 None\n```\nСамое трудное в кеше — вовремя забыть старое. Есть два способа, их обычно соединяют: короткий срок (данные устареют, но ненадолго) и удаление при изменении.\n\n### Чего нельзя кешировать\nСтраницу, которая зависит от пользователя. Если поставить `cached` на `/profile`, то Анна откроет страницу первой, а Борис увидит **её** данные. Кешируйте общие куски, например список товаров, а личное считайте каждый раз. Не кешируют и формы: в них лежит CSRF-токен конкретного посетителя.\n\n> Сначала найдите, что медленно, и только потом добавляйте кеш. Часто хватает исправить N+1 или добавить индекс.\n\n## Celery: работа в фоне\nПосетителю не нужно ждать, пока уйдёт письмо, создастся отчёт или уменьшится фотография. Такую работу откладывают:\n- сайт кладёт задание в **очередь** и сразу отвечает;\n- отдельная программа, **работник** (worker), берёт задания и выполняет их.\n\n**Celery** — самая известная библиотека для этого. Очередь хранит **брокер** — обычно Redis или RabbitMQ. Установка: `pip install \"celery[redis]\"`.\n```python\nfrom celery import Celery\n\ncelery = Celery(\"shop\", broker=\"redis://localhost:6379/0\")\ncelery.conf.task_always_eager = True        # для примера: выполнять сразу, без очереди\nattempts = []\n\n@celery.task(autoretry_for=(ConnectionError,), retry_backoff=True, max_retries=3)\ndef send_letter(user_id):\n    attempts.append(user_id)\n    if len(attempts) < 3:\n        raise ConnectionError(\"почта не отвечает\")\n    return \"отправлено\"\n\nresult = send_letter.delay(7)               # не вызов, а «положить в очередь»\nprint(result.status, result.get())          # SUCCESS отправлено\nprint(len(attempts))                        # 3\n```\nЗдесь важны три вещи:\n- `send_letter.delay(7)` возвращается сразу. Обычный вызов `send_letter(7)` выполнит всё на месте;\n- `autoretry_for` повторяет задание при указанной ошибке, а `retry_backoff=True` делает паузы всё длиннее: примерно 1, 2, 4 секунды;\n- настройка `task_always_eager` нужна только примерам и тестам.\n\nРаботника запускают отдельной командой, рядом с сайтом:\n```bash\ncelery -A app.tasks worker --loglevel=info\n```\n\n### Вместе с Flask\nЗаданию обычно нужна база, а ей нужен контекст приложения. Поэтому Celery создают внутри фабрики и оборачивают каждое задание в `app_context`. Такой рецепт предлагает документация Flask:\n```python\nfrom celery import Celery, Task\nfrom flask import Flask, current_app\n\ndef celery_init_app(app):\n    class FlaskTask(Task):\n        def __call__(self, *args, **kwargs):\n            with app.app_context():\n                return self.run(*args, **kwargs)\n\n    celery_app = Celery(app.name, task_cls=FlaskTask)\n    celery_app.config_from_object(app.config[\"CELERY\"])\n    celery_app.set_default()\n    app.extensions[\"celery\"] = celery_app\n    return celery_app\n\napp = Flask(\"shop\")\napp.config[\"CELERY\"] = {\"broker_url\": \"redis://localhost:6379/0\", \"task_always_eager\": True}\ncelery_app = celery_init_app(app)\n\n@celery_app.task\ndef report():\n    return f\"Отчёт для {current_app.name}\"\n\nprint(report.delay().get())         # Отчёт для shop\n```\nВ отдельном файле `tasks.py` вместо `celery_app.task` пишут `@shared_task` из пакета `celery`: он не требует импортировать приложение.\n\nПравила для заданий:\n- **передавайте номер, а не объект**: `send_letter.delay(user.id)`. Задание уезжает в очередь в виде JSON, объект модели туда не поместится;\n- **вызывайте `delay` после `commit`**, иначе работник начнёт раньше и не найдёт запись;\n- **задание может выполниться дважды**, например после сбоя. Повтор не должен навредить: перед отправкой проверьте отметку «уже отправлено». Это свойство называется **идемпотентность**.\n\nЕсли заданий мало, а терять их не страшно, есть библиотеки проще: RQ, Dramatiq, Huey. Обычный поток `threading` на сайте не советуем: при перезапуске сервера работа пропадёт без следа.\n\n## Ограничение запросов\nБез предела любой может подбирать пароли или перегрузить сайт. Ограничение ставит расширение Flask-Limiter, установка — `pip install Flask-Limiter`:\n```python\nfrom flask import Flask\nfrom flask_limiter import Limiter\nfrom flask_limiter.util import get_remote_address\n\napp = Flask(__name__)\nlimiter = Limiter(get_remote_address, app=app, storage_uri=\"memory://\",\n                  default_limits=[\"200 per hour\"])\n\n@app.post(\"/login\")\n@limiter.limit(\"3 per minute\")\ndef login():\n    return \"ок\"\n\nclient = app.test_client()\nprint([client.post(\"/login\").status_code for _ in range(5)])\n# [200, 200, 200, 429, 429]\n```\nКод **429 Too Many Requests** означает «слишком часто». Вежливый сервер добавляет заголовок `Retry-After` с числом секунд до новой попытки.\n\nПервый аргумент — функция, которая говорит, **кого** считать. Здесь это IP-адрес. Но за одним адресом бывает целая школа, поэтому для вошедших лучше брать номер пользователя. На сервере вместо `memory://` указывают Redis: иначе у каждой копии программы будет свой счёт.\n\n### Ведро с жетонами\nПосмотрим, как считать самим. Популярный способ — **token bucket**, «ведро с жетонами». В ведре помещается несколько жетонов, они добавляются с постоянной скоростью. Запрос забирает жетон, а если ведро пусто — отказ.\n```python\nclass TokenBucket:\n    def __init__(self, capacity, rate):\n        self.capacity = capacity        # сколько помещается\n        self.rate = rate                # жетонов в секунду\n        self.tokens = capacity\n        self.updated = 0\n\n    def allow(self, now):\n        self.tokens = min(self.capacity, self.tokens + (now - self.updated) * self.rate)\n        self.updated = now\n        if self.tokens < 1:\n            return False\n        self.tokens -= 1\n        return True\n\nbucket = TokenBucket(capacity=3, rate=1)\nprint([bucket.allow(second) for second in (0, 0, 0, 0, 1, 1, 10)])\n# [True, True, True, False, True, False, True]\n```\nВедро разрешает короткий всплеск (сразу три запроса), но в среднем не больше одного в секунду. Никакого таймера нет: жетоны досчитываем в момент запроса.\n\n## Заголовки безопасности\nНесколько заголовков ответа просят браузер вести себя строже. Их добавляют ко всем страницам:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\nSECURITY_HEADERS = {\n    \"Content-Security-Policy\": \"default-src 'self'; object-src 'none'; frame-ancestors 'none'\",\n    \"X-Content-Type-Options\": \"nosniff\",\n    \"Referrer-Policy\": \"strict-origin-when-cross-origin\",\n    \"Strict-Transport-Security\": \"max-age=31536000\",\n}\n\n@app.after_request\ndef add_security_headers(response):\n    for name, value in SECURITY_HEADERS.items():\n        response.headers.setdefault(name, value)\n    return response\n\n@app.get(\"/\")\ndef index():\n    return \"ок\"\n\nprint(app.test_client().get(\"/\").headers[\"X-Content-Type-Options\"])     # nosniff\n```\nЧто они значат:\n- **Content-Security-Policy** (CSP) — откуда можно загружать скрипты, стили, картинки. `default-src 'self'` — только со своего сайта. Даже если вредный скрипт попал на страницу, браузер его не выполнит. Но и ваши скрипты прямо в HTML перестанут работать: перенесите их в файлы;\n- **frame-ancestors** внутри CSP — кто может показать сайт в рамке. `'none'` спасает от **clickjacking**, когда поверх вашей кнопки кладут чужую картинку. Для старых браузеров то же делает `X-Frame-Options: DENY`;\n- **X-Content-Type-Options: nosniff** — не угадывать тип файла;\n- **Strict-Transport-Security** (HSTS) — ходить только по HTTPS. Включайте, когда HTTPS уже надёжно работает;\n- **Referrer-Policy** — не выдавать другим сайтам полный адрес страницы.\n\nМетод `setdefault` не трогает заголовок, который страница уже поставила сама.\n\n> Новую политику CSP сначала включают в режиме наблюдения: заголовок `Content-Security-Policy-Report-Only` ничего не запрещает, но сообщает о нарушениях.\n\n## Частые уязвимости\n### Код в шаблоне\nJinja2 экранирует **значения**, но не защитит, если текст посетителя стал частью самого **шаблона**. Это SSTI, внедрение в шаблон:\n```python\nfrom flask import Flask, render_template_string\n\napp = Flask(__name__)\napp.config[\"SECRET_KEY\"] = \"секрет\"\nname = \"{{ config.SECRET_KEY }}\"                    # ввёл посетитель\n\nwith app.test_request_context():\n    print(render_template_string(f\"Привет, {name}\"))                    # Привет, секрет\n    print(render_template_string(\"Привет, {{ name }}\", name=name))      # Привет, {{ config.SECRET_KEY }}\n```\nВ первом случае сайт выдал свой ключ. Правило: текст шаблона всегда постоянный, данные передаются параметрами. И не ставьте фильтр `safe` на то, что прислал посетитель: это открывает дорогу **XSS**, чужому скрипту на вашей странице.\n\n### Чужие файлы и чужие адреса\nИмя файла из запроса может содержать `../../`. Такая атака называется **path traversal**. Функция `send_from_directory` не выпускает за пределы папки:\n```python\nfrom pathlib import Path\nfrom flask import Flask, send_from_directory\n\nPath(\"files\").mkdir()\nPath(\"files/a.txt\").write_text(\"можно\")\nPath(\"secret.txt\").write_text(\"нельзя\")\n\napp = Flask(__name__)\n\n@app.get(\"/files/<path:name>\")\ndef files(name):\n    return send_from_directory(Path(\"files\").absolute(), name)\n\nclient = app.test_client()\nwith client.get(\"/files/a.txt\") as response:\n    print(response.status_code)                             # 200\nprint(client.get(\"/files/../secret.txt\").status_code)       # 404\n```\nПохожая беда — сервер сам открывает адрес из запроса, например «загрузить фото по ссылке». Вор укажет внутренний адрес вашей сети, и сервер сходит туда за него. Это **SSRF**. Разрешайте только список известных сайтов.\n\n### Проверочный список\n- **SQL-инъекция** — значения только параметрами, через `db.select` или `:name`.\n- **CSRF** — токен во всех формах, GET ничего не меняет.\n- **Чужие данные (IDOR)** — проверять владельца, а не только вход. Ищите сразу по двум условиям: `where(Order.id == order_id, Order.user_id == current_user.id)`.\n- **Открытое перенаправление** — адрес `next` только своего сайта.\n- **Режим отладки на сервере** — в нём есть консоль, через которую можно выполнить любой код. Выключен всегда.\n- **Старые пакеты** — проверяйте командой `pip-audit`, она сверяет версии со списком известных дыр.\n\n## Итоги\n- `cache.cached` запоминает страницу, `cache.memoize` — результат функции. Личные страницы так не кешируют.\n- Долгую работу отдают Celery через `.delay(номер)`. Задание должно спокойно переносить повтор.\n- Ограничение частоты отвечает 429; ведро с жетонами допускает короткий всплеск.\n- Заголовки CSP, `nosniff` и HSTS добавляют ко всем ответам.\n- Данные посетителя не становятся частью шаблона, SQL, пути к файлу и адреса для сервера.",
  "tasks": [
   {
    "q": "Напишите модель кеша со сроком хранения.\n\nЗапрос страницы в момент time: если она есть в кеше и со времени сохранения прошло меньше timeout секунд, её отдаёт кеш. Иначе страница считается заново и сохраняется с новым временем.\n\nВходные данные:\nВ первой строке — целые числа timeout (от 1 до 1000) и n (от 1 до 100) через пробел. Далее n строк: время в секундах и адрес через пробел. Время не убывает.\n\nВыходные данные:\nДля каждого запроса — строка «адрес: из кеша» или «адрес: посчитано». В последней строке — «Посчитано: K из N».",
    "lang": "python",
    "starter": "",
    "solution": "timeout, n = map(int, input().split())\nsaved = {}\ncomputed = 0\nfor _ in range(n):\n    time, path = input().split()\n    time = int(time)\n    if path in saved and time - saved[path] < timeout:\n        print(f\"{path}: из кеша\")\n    else:\n        saved[path] = time\n        computed += 1\n        print(f\"{path}: посчитано\")\nprint(f\"Посчитано: {computed} из {n}\")",
    "method": "Время сохранения меняется только при новом подсчёте. Если обновлять его при каждом чтении, популярная страница не устареет никогда. Удалять старые записи необязательно: проверка срока их всё равно не пропустит.",
    "tests": [
     {
      "input": "60 5\n0 /top\n30 /top\n59 /new\n60 /top\n100 /new",
      "expected": "/top: посчитано\n/top: из кеша\n/new: посчитано\n/top: посчитано\n/new: из кеша\nПосчитано: 3 из 5"
     },
     {
      "input": "1 2\n5 /a\n5 /a",
      "expected": "/a: посчитано\n/a: из кеша\nПосчитано: 1 из 2"
     },
     {
      "input": "10 3\n0 /a\n9 /a\n18 /a",
      "expected": "/a: посчитано\n/a: из кеша\n/a: посчитано\nПосчитано: 2 из 3"
     }
    ]
   },
   {
    "q": "Страница каталога медленная и зависит от параметра category в адресе, например /catalog?category=tea. Добавьте ей кеш. Объекты app и cache уже созданы.\n\nЧто нужно написать:\nФункцию catalog для GET /catalog с декоратором кеша: срок 5 минут, параметры адреса учитываются. Тело функции: return build_catalog(request.args.get(\"category\")).",
    "lang": "text",
    "starter": "@cache.cached()\n@app.get(\"/catalog\")\ndef catalog():\n    return build_catalog(request.args.get(\"category\"))",
    "solution": "@app.get(\"/catalog\")\n@cache.cached(timeout=300, query_string=True)\ndef catalog():\n    return build_catalog(request.args.get(\"category\"))",
    "method": "Маршрут стоит сверху: он должен запомнить уже обёрнутую функцию. В начальном коде порядок обратный, и кеш не работал бы вовсе. Без query_string=True чай и кофе получили бы один ключ, и все увидели бы категорию, которую открыли первой.",
    "tests": [
     {
      "check": "has(/^@app\\.(get|route)\\(\\s*[\"']\\/catalog[\"'][^\\n]*\\n@cache\\.cached\\(/m) && !has(/@cache\\.cached\\([^\\n]*\\n@app/)",
      "label": "Маршрут стоит над кешем"
     },
     {
      "check": "has(/@cache\\.cached\\([^\\n]*(timeout\\s*=\\s*)?(300|5\\s*\\*\\s*60|60\\s*\\*\\s*5)\\b/)",
      "label": "Срок 5 минут"
     },
     {
      "check": "has(/@cache\\.cached\\([\\s\\S]*query_string\\s*=\\s*True[\\s\\S]*def catalog\\(\\s*\\)[^\\n]*:\\s*\\n?\\s*return build_catalog\\(/)",
      "label": "Параметры адреса учитываются, функция на месте"
     }
    ]
   },
   {
    "q": "Найдите ошибки неверного ключа кеша. Страница зависит от пути, параметров и пользователя. Кеш построен по одному из правил:\npath — ключ только из пути;\nquery — путь вместе с параметрами;\nuser — путь, параметры и пользователь.\n\nЕсли ключ уже есть в кеше, посетитель получает страницу того, кто открыл её первым. Ошибка — когда у сохранённой страницы другие параметры или другой пользователь.\n\nВходные данные:\nВ первой строке — правило. Во второй — целое число n (от 1 до 100). Далее n строк: пользователь и адрес через пробел. Параметры, если есть, идут после знака «?».\n\nВыходные данные:\nДля каждого запроса с ошибкой — строка «пользователь адрес <- пользователь адрес»: кто просил и чью страницу получил. Если ошибок нет — «Ошибок нет».",
    "lang": "python",
    "starter": "",
    "solution": "rule = input()\ncache = {}\nwrong = 0\nfor _ in range(int(input())):\n    user, url = input().split()\n    key = {\"path\": url.split(\"?\")[0], \"query\": url, \"user\": (user, url)}[rule]\n    owner = cache.setdefault(key, (user, url))\n    if owner != (user, url):\n        wrong += 1\n        print(f\"{user} {url} <- {owner[0]} {owner[1]}\")\nif not wrong:\n    print(\"Ошибок нет\")",
    "method": "Метод setdefault либо сохраняет новую страницу, либо возвращает сохранённую раньше. Правило простое: в ключе должно быть всё, от чего зависит результат. Но ключ с пользователем почти не даёт пользы: у каждого своя копия. Поэтому личные страницы обычно не кешируют целиком.",
    "tests": [
     {
      "input": "path\n4\nanna /search?q=tea\noleg /search?q=milk\nanna /search?q=tea\nanna /about",
      "expected": "oleg /search?q=milk <- anna /search?q=tea"
     },
     {
      "input": "query\n3\nanna /profile\noleg /profile\noleg /top?page=2",
      "expected": "oleg /profile <- anna /profile"
     },
     {
      "input": "user\n3\nanna /profile\noleg /profile\nanna /profile",
      "expected": "Ошибок нет"
     }
    ]
   },
   {
    "q": "Напишите ограничение запросов по способу «ведро с жетонами». У каждого посетителя своё ведро, в начале оно полное. Запрос забирает один жетон.\n\nЧтобы обойтись без дробей, считаем так: один новый жетон появляется каждые step секунд, отсчёт идёт от момента, когда ведро перестало быть полным. В полное ведро жетоны не добавляются.\n\nВходные данные:\nВ первой строке — целые числа capacity (вместимость, от 1 до 10), step (от 1 до 100) и n (от 1 до 100) через пробел. Далее n строк: время в секундах и имя посетителя. Время не убывает.\n\nВыходные данные:\nДля каждого запроса — «200, осталось K» или «429, подождите S», где S — сколько секунд осталось до нового жетона.",
    "lang": "python",
    "starter": "",
    "solution": "capacity, step, n = map(int, input().split())\nbuckets = {}\n\ndef request(now, name):\n    tokens, since = buckets.get(name, (capacity, now))\n    added = (now - since) // step\n    tokens += added\n    since += added * step\n    if tokens >= capacity:\n        tokens, since = capacity, now\n    if tokens == 0:\n        buckets[name] = (tokens, since)\n        return f\"429, подождите {step - (now - since)}\"\n    buckets[name] = (tokens - 1, since)\n    return f\"200, осталось {tokens - 1}\"\n\nfor _ in range(n):\n    time, name = input().split()\n    print(request(int(time), name))",
    "method": "Таймер не нужен: при каждом запросе считаем, сколько жетонов накопилось с отметки since. Отметку сдвигаем на целое число шагов, а не на текущее время, иначе пропадёт неполный шаг. Число S — это то, что кладут в заголовок Retry-After.",
    "tests": [
     {
      "input": "2 10 6\n0 anna\n3 anna\n5 anna\n10 anna\n12 oleg\n19 anna",
      "expected": "200, осталось 1\n200, осталось 0\n429, подождите 5\n200, осталось 0\n200, осталось 1\n429, подождите 1"
     },
     {
      "input": "1 5 4\n0 a\n4 a\n5 a\n100 a",
      "expected": "200, осталось 0\n429, подождите 1\n200, осталось 0\n200, осталось 0"
     },
     {
      "input": "3 2 5\n0 a\n0 a\n0 a\n5 a\n6 a",
      "expected": "200, осталось 2\n200, осталось 1\n200, осталось 0\n200, осталось 1\n200, осталось 1"
     }
    ]
   },
   {
    "q": "Отправьте письмо о заказе в фоне. Объекты app и db, модель Order, функция send_mail и все импорты уже есть.\n\nЧто нужно написать:\nЗадание send_order_mail с декоратором shared_task. Оно получает order_id, находит заказ через db.session.get и вызывает send_mail(order.email). При ошибке ConnectionError Celery сам повторяет задание, не больше 5 раз.\nФункцию create_order для POST /orders: она создаёт Order(email=request.form[\"email\"]), сохраняет его в базу, кладёт задание в очередь с номером заказа и возвращает текст Принято с кодом 202.",
    "lang": "text",
    "starter": "@app.post(\"/orders\")\ndef create_order():\n    order = Order(email=request.form[\"email\"])\n    send_mail(order.email)\n    return \"Принято\"",
    "solution": "@shared_task(autoretry_for=(ConnectionError,), retry_backoff=True, max_retries=5)\ndef send_order_mail(order_id):\n    order = db.session.get(Order, order_id)\n    send_mail(order.email)\n\n@app.post(\"/orders\")\ndef create_order():\n    order = Order(email=request.form[\"email\"])\n    db.session.add(order)\n    db.session.commit()\n    send_order_mail.delay(order.id)\n    return \"Принято\", 202",
    "method": "До commit у заказа нет номера, и работник его не нашёл бы. В очередь уходит номер, а не объект. Код 202 означает «принято, но ещё не выполнено». Посетитель получает ответ сразу, даже если почтовый сервер сейчас молчит.",
    "tests": [
     {
      "check": "(t => /@shared_task\\((?=[^@]*autoretry_for\\s*=\\s*[\\[(]\\s*ConnectionError\\s*,?\\s*[\\])])(?=[^@]*(max_retries\\s*=\\s*5|[\"']max_retries[\"']\\s*:\\s*5)\\b)[^@]*\\)\\s*def send_order_mail\\(\\s*(self\\s*,\\s*)?order_id[^)]*\\)/.test(t))(lines.join(\" \").replace(/autoretry_for\\s*=\\s*\\(ConnectionError\\)/, \"\"))",
      "label": "Задание с повторами при ConnectionError"
     },
     {
      "check": "has(/def send_order_mail\\([\\s\\S]*?db\\.session\\.get\\(\\s*Order\\s*,\\s*order_id\\s*\\)[\\s\\S]*?send_mail\\(\\s*\\w+\\.email\\s*\\)/)",
      "label": "Задание находит заказ по номеру и шлёт письмо"
     },
     {
      "check": "(t => { const a = t.search(/db\\.session\\.add\\(/), b = t.search(/db\\.session\\.commit\\(\\s*\\)/), c = t.search(/send_order_mail\\.(delay\\(\\s*(order_id\\s*=\\s*)?\\w+\\.id\\s*\\)|apply_async\\([^#]*\\.id\\b)/), d = t.search(/return\\s*\\(?\\s*[\"']Принято[.!]?[\"']\\s*,\\s*202\\b/); return a >= 0 && b > a && c > b && d > c; })(lines.join(\" \"))",
      "label": "Сначала commit, потом delay с номером, код 202"
     }
    ]
   },
   {
    "q": "Проверьте, что разрешит браузер при заданной политике CSP.\n\nПолитика состоит из правил через «; »: сначала имя, затем источники через пробел. Нас интересуют правила script-src, style-src и img-src. Если нужного правила нет, действует default-src, а если нет и его — разрешено всё.\nИсточники: 'self' — свой сайт, 'none' — ничего нельзя, https://имя — только этот сайт целиком.\n\nВходные данные:\nВ первой строке — адрес своего сайта вида https://имя. Во второй — политика. В третьей — целое число n (от 1 до 20). Далее n строк: вид файла (script, style или img) и его полный адрес вида https://имя/путь.\n\nВыходные данные:\nДля каждого файла — «да» или «нет».",
    "lang": "python",
    "starter": "",
    "solution": "site = input()\npolicy = {}\nfor rule in input().split(\"; \"):\n    name, *sources = rule.split()\n    policy[name] = sources\n\ndef allowed(kind, url):\n    sources = policy.get(f\"{kind}-src\", policy.get(\"default-src\"))\n    if sources is None:\n        return True\n    origin = \"/\".join(url.split(\"/\")[:3])\n    return origin in sources or (origin == site and \"'self'\" in sources)\n\nfor _ in range(int(input())):\n    print(\"да\" if allowed(*input().split()) else \"нет\")",
    "method": "Сравнивать нужно имя сайта целиком. Проверка startswith пропустила бы адрес https://cdn.example.evil.com. Заметьте: точное правило не дополняет default-src, а заменяет его. Поэтому при img-src с одним чужим сайтом свои картинки пропадут.",
    "tests": [
     {
      "input": "https://shop.ru\ndefault-src 'self'; script-src 'self' https://cdn.ru; img-src https://pics.ru\n5\nscript https://cdn.ru/vue.js\nscript https://cdn.ru.evil.com/x.js\nstyle https://shop.ru/main.css\nimg https://shop.ru/logo.png\nimg https://pics.ru/1.png",
      "expected": "да\nнет\nда\nнет\nда"
     },
     {
      "input": "https://a.ru\nscript-src 'none'\n2\nscript https://a.ru/app.js\nimg https://b.ru/x.png",
      "expected": "нет\nда"
     },
     {
      "input": "https://a.ru\ndefault-src 'self'\n2\nstyle https://a.ru/s.css\nstyle https://b.ru/s.css",
      "expected": "да\nнет"
     }
    ]
   },
   {
    "q": "В функции две уязвимости: SQL-инъекция и доступ к чужим счетам. Исправьте обе. Модель Invoice имеет поля id, user_id и total. Импорты, объекты app, db и current_user уже есть.\n\nЧто нужно написать:\nФункцию show_invoice целиком. Она ищет счёт средствами SQLAlchemy по двум условиям: номер равен invoice_id и владелец — текущий пользователь. Если счёта нет, отвечает 404. Иначе возвращает словарь с ключом total.",
    "lang": "text",
    "starter": "@app.get(\"/invoices/<invoice_id>\")\n@login_required\ndef show_invoice(invoice_id):\n    row = db.session.execute(text(f\"SELECT total FROM invoice WHERE id = {invoice_id}\")).first()\n    return {\"total\": row.total}",
    "solution": "@app.get(\"/invoices/<int:invoice_id>\")\n@login_required\ndef show_invoice(invoice_id):\n    query = db.select(Invoice).where(Invoice.id == invoice_id, Invoice.user_id == current_user.id)\n    invoice = db.session.scalar(query)\n    if invoice is None:\n        abort(404)\n    return {\"total\": invoice.total}",
    "method": "Условие на владельца стоит прямо в запросе: чужой счёт просто не находится, и ответ такой же, как для несуществующего. Значения передаются отдельно от SQL. Конвертер int дополнительно отсекает адреса с текстом. Можно написать и через get_or_404, но тогда владельца проверяют отдельной строкой.",
    "tests": [
     {
      "check": "!has(/text\\(\\s*f?[\"']/) && !has(/f[\"'][^\"']*SELECT/i) && has(/db\\.(select\\(\\s*Invoice|get_or_404\\(\\s*Invoice|one_or_404\\(|first_or_404\\(|session\\.get\\(\\s*Invoice)|Invoice\\.query/)",
      "label": "SQL не собирается из строк"
     },
     {
      "check": "has(/user_id\\s*(==|!=)\\s*current_user\\.(id|get_id\\(\\))/) || has(/current_user\\.id\\s*(==|!=)\\s*\\w+\\.user_id/) || has(/filter_by\\([^)]*user_id\\s*=\\s*current_user\\.id/)",
      "label": "Проверяется владелец счёта"
     },
     {
      "check": "has(/@app\\.(get|route)\\([^\\n]*\\n@login_required\\ndef show_invoice\\(\\s*invoice_id\\s*\\)/) && has(/abort\\(\\s*404|_or_404\\(|,\\s*404\\b/) && has(/return \\{\\s*[\"']total[\"']\\s*:|return (jsonify|dict)\\(/)",
      "label": "Защита входа на месте, нет счёта — ответ 404"
     }
    ]
   },
   {
    "q": "Повторите проверку пути, которую делает send_from_directory. Путь из запроса приводят к простому виду и не выпускают за пределы папки.\n\nПравила: части «.» и пустые пропускаются; «..» поднимает на одну папку вверх. Если путь начинается с «/», содержит «\\» или хотя бы в одном месте поднимается выше разрешённой папки, он запрещён. Пустой результат тоже запрещён.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n путей, по одному в строке.\n\nВыходные данные:\nДля каждого пути — простой вид (части через «/») или «404».",
    "lang": "python",
    "starter": "",
    "solution": "def safe_path(path):\n    if path.startswith(\"/\") or \"\\\\\" in path:\n        return None\n    parts = []\n    for part in path.split(\"/\"):\n        if part == \"..\":\n            if not parts:\n                return None\n            parts.pop()\n        elif part not in (\"\", \".\"):\n            parts.append(part)\n    return \"/\".join(parts) or None\n\nfor _ in range(int(input())):\n    print(safe_path(input()) or \"404\")",
    "method": "Список работает как стопка папок: «..» снимает верхнюю, а если снимать нечего, путь вышел наружу. Просто удалить «../» заменой нельзя: строка «....//» после такой чистки снова превратится в «../». В настоящем проекте берите готовую функцию Flask, а не свою.",
    "tests": [
     {
      "input": "4\na.txt\nimg/../a.txt\n../secret.txt\nimg/../../secret.txt",
      "expected": "a.txt\na.txt\n404\n404"
     },
     {
      "input": "4\n./docs//2026/./report.pdf\n/etc/passwd\ndocs\\secret\n..hidden/file",
      "expected": "docs/2026/report.pdf\n404\n404\n..hidden/file"
     },
     {
      "input": "3\ndocs/..\na/b/../../c\n...",
      "expected": "404\nc\n..."
     }
    ]
   },
   {
    "q": "Рассчитайте повторы фонового задания. Первая попытка начинается в момент start. Если она неудачна, следующая начинается через 1 секунду, потом через 2, 4, 8 и так далее: пауза удваивается, но не превышает cap секунд. Сами попытки занимают ноль времени.\n\nПовторов после первой попытки не больше max_retries.\n\nВходные данные:\nВ первой строке — целые числа max_retries (от 0 до 10) и cap (от 1 до 600). Во второй — целое число n (от 1 до 50). Далее n строк: имя задания, start и число неудач подряд, после которых сервис снова работает.\n\nВыходные данные:\nДля каждого задания — «имя: готово в T, попыток K» или «имя: отказ в T, попыток K», где T — время последней попытки.",
    "lang": "python",
    "starter": "",
    "solution": "max_retries, cap = map(int, input().split())\nfor _ in range(int(input())):\n    name, start, fails = input().split()\n    time, fails = int(start), int(fails)\n    retries = min(fails, max_retries)\n    for number in range(retries):\n        time += min(2 ** number, cap)\n    word = \"готово\" if fails <= max_retries else \"отказ\"\n    print(f\"{name}: {word} в {time}, попыток {retries + 1}\")",
    "method": "Пауза перед повтором с номером number равна двойке в этой степени, но не больше предела. Растущие паузы дают больному сервису время прийти в себя. В Celery за это отвечает retry_backoff, а предел называется retry_backoff_max; к паузе ещё добавляется случайность, чтобы тысяча заданий не повторилась одновременно.",
    "tests": [
     {
      "input": "3 600\n3\nmail 0 0\nreport 10 2\nphoto 5 9",
      "expected": "mail: готово в 0, попыток 1\nreport: готово в 13, попыток 3\nphoto: отказ в 12, попыток 4"
     },
     {
      "input": "5 3\n2\na 0 5\nb 100 6",
      "expected": "a: готово в 12, попыток 6\nb: отказ в 112, попыток 6"
     },
     {
      "input": "0 10\n2\nx 7 0\ny 7 1",
      "expected": "x: готово в 7, попыток 1\ny: отказ в 7, попыток 1"
     }
    ]
   },
   {
    "q": "Смоделируйте очередь заданий и нескольких работников. Задания берут по очереди. Каждое достаётся работнику, который освободится раньше всех; если таких несколько — с меньшим номером. Работник начинает, когда свободен он сам и задание уже пришло.\n\nЗадания с одинаковым ключом нужно выполнить один раз: если ключ уже встречался, задание пропускается и работника не занимает.\n\nВходные данные:\nВ первой строке — целые числа w (число работников, от 1 до 10) и n (от 1 до 100). Далее n строк: время прихода, длительность (не меньше 1) и ключ через пробел. Время прихода не убывает.\n\nВыходные данные:\nДля каждого задания — «ключ: работник R, A-B», где A и B — начало и конец, или «ключ: повтор, пропущено». Работники нумеруются с 1.\nВ последней строке — «Самое долгое ожидание: S», где ожидание — время от прихода до начала.",
    "lang": "python",
    "starter": "",
    "solution": "import heapq\n\nw, n = map(int, input().split())\nfree = [(0, number) for number in range(1, w + 1)]\ndone = set()\nlongest = 0\nfor _ in range(n):\n    came, length, key = input().split()\n    came, length = int(came), int(length)\n    if key in done:\n        print(f\"{key}: повтор, пропущено\")\n        continue\n    done.add(key)\n    ready, number = heapq.heappop(free)\n    start = max(ready, came)\n    heapq.heappush(free, (start + length, number))\n    longest = max(longest, start - came)\n    print(f\"{key}: работник {number}, {start}-{start + length}\")\nprint(f\"Самое долгое ожидание: {longest}\")",
    "method": "Куча из пар «когда освободится, номер» сразу выдаёт нужного работника: пары сравниваются сначала по времени, затем по номеру. Множество ключей — простая идемпотентность: повторно доставленное задание ничего не сделает. Если ожидание растёт, пора добавить работников.",
    "tests": [
     {
      "input": "2 4\n0 10 mail:1\n1 5 mail:2\n2 3 mail:3\n3 1 mail:1",
      "expected": "mail:1: работник 1, 0-10\nmail:2: работник 2, 1-6\nmail:3: работник 2, 6-9\nmail:1: повтор, пропущено\nСамое долгое ожидание: 4"
     },
     {
      "input": "1 3\n0 5 a\n0 5 b\n20 1 c",
      "expected": "a: работник 1, 0-5\nb: работник 1, 5-10\nc: работник 1, 20-21\nСамое долгое ожидание: 5"
     },
     {
      "input": "3 3\n4 2 x\n4 2 y\n4 2 x",
      "expected": "x: работник 1, 4-6\ny: работник 2, 4-6\nx: повтор, пропущено\nСамое долгое ожидание: 0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Страница `/search?q=...` обёрнута в `@cache.cached(timeout=60)` без других параметров. Что увидят посетители?",
    "o": [
     "Всегда свежий результат своего поиска",
     "Результат первого поиска на любой запрос",
     "Ошибку из-за знака вопроса в адресе",
     "Пустую страницу в течение минуты"
    ],
    "a": 1,
    "e": "По умолчанию ключ — путь без параметров. Нужен query_string=True."
   },
   {
    "q": "Почему нельзя просто кешировать страницу `/profile`?",
    "o": [
     "Кеш не умеет хранить HTML",
     "Один пользователь увидит данные другого",
     "Страница станет открываться медленнее",
     "Кеш удалит пользователя из базы"
    ],
    "a": 1,
    "e": "Ключ не зависит от пользователя, и все получат страницу того, кто пришёл первым."
   },
   {
    "q": "Что делает вызов `send_letter.delay(7)`?",
    "o": [
     "Ждёт 7 секунд и отправляет письмо",
     "Кладёт задание в очередь и сразу возвращается",
     "Отправляет письмо и ждёт окончания",
     "Отправляет 7 одинаковых писем"
    ],
    "a": 1,
    "e": "Работу сделает отдельная программа — работник Celery."
   },
   {
    "q": "Почему в задание передают `user.id`, а не объект `user`?",
    "o": [
     "Задание хранится в очереди как JSON, а данные объекта могут устареть",
     "Объект занимает слишком много строк кода",
     "Celery принимает только целые числа",
     "Так пользователь не увидит своё задание"
    ],
    "a": 0,
    "e": "Работник сам возьмёт из базы свежую запись по номеру."
   },
   {
    "q": "Задание случайно выполнилось дважды. Какое свойство спасает от вреда?",
    "o": [
     "Асинхронность",
     "Сериализация",
     "Наследование",
     "Идемпотентность"
    ],
    "a": 3,
    "e": "Идемпотентное задание при повторе не меняет результат, например не шлёт второе письмо."
   },
   {
    "q": "Какой код ответа означает «слишком много запросов»?",
    "o": [
     "429",
     "403",
     "409",
     "503"
    ],
    "a": 0,
    "e": "Вместе с ним полезно отправить заголовок Retry-After."
   },
   {
    "q": "Чем ведро с жетонами отличается от ровного ограничения «один запрос в секунду»?",
    "o": [
     "Никогда не отказывает посетителю",
     "Не требует знать текущее время",
     "Разрешает короткий всплеск запросов",
     "Работает только для одного посетителя"
    ],
    "a": 2,
    "e": "Накопленные жетоны можно потратить сразу, но средняя скорость остаётся ограниченной."
   },
   {
    "q": "Что ограничивает заголовок `Content-Security-Policy`?",
    "o": [
     "Сколько запросов в минуту делает посетитель",
     "Откуда страница может загружать скрипты и другие файлы",
     "Какие пользователи могут войти на сайт",
     "Сколько времени живёт cookie сессии"
    ],
    "a": 1,
    "e": "Это вторая линия защиты от XSS: чужой скрипт браузер не выполнит."
   },
   {
    "q": "Какая строка опасна, если `name` ввёл посетитель?",
    "o": [
     "`render_template_string(\"Привет, {{ name }}\", name=name)`",
     "`render_template(\"hello.html\", name=name)`",
     "`render_template_string(f\"Привет, {name}\")`",
     "`db.select(User).where(User.name == name)`"
    ],
    "a": 2,
    "e": "Текст посетителя становится частью шаблона, и выражения в двойных скобках выполнятся."
   },
   {
    "q": "Сайт проверяет вход, но любой покупатель открывает чужой заказ, меняя номер в адресе. Что забыли?",
    "o": [
     "Проверить владельца заказа",
     "Добавить заказам CSRF-токен",
     "Включить заголовок HSTS",
     "Поставить страницу в кеш"
    ],
    "a": 0,
    "e": "Вход отвечает на вопрос «кто вы», а не «ваш ли это заказ». Эту дыру называют IDOR."
   }
  ]
 },
 {
  "id": "fl-3-5",
  "body": "## Flask Deployment: с ноутбука на сервер\nКоманда `flask run` сама предупреждает: «This is a development server. Do not use it in a production deployment». Сервер разработки удобен, но не рассчитан на нагрузку и атаки. **Развёртывание** (deployment) — это перенос приложения туда, где им будут пользоваться люди.\n\nОбычная схема выглядит так:\n```text\nбраузер  →  Nginx  →  Gunicorn  →  Flask  →  база данных\n           (HTTPS,     (несколько    (ваш\n           статика)    процессов)    код)\n```\nУ каждого своя работа. Nginx встречает посетителей, отдаёт картинки и стили, держит HTTPS. Gunicorn запускает несколько копий приложения. Flask отвечает на запросы.\n\nЧем рабочий сервер отличается от вашего компьютера:\n- режим отладки выключен: в нём есть консоль, через которую посторонний выполнит любой код;\n- настройки и пароли приходят снаружи, а не из кода;\n- программа сама поднимается после сбоя и перезагрузки;\n- версии пакетов записаны точно: `pip freeze > requirements.txt`. Иначе на сервере окажутся другие.\n\n## Переменные окружения\nОдин и тот же код должен работать и на ноутбуке, и на сервере. Различия — адрес базы, ключ, уровень журнала — передают через **переменные окружения**.\n```python\nimport os\n\nos.environ.update(SECRET_KEY=\"длинный-случайный-ключ\", DEBUG=\"false\")      # на сервере это задают снаружи\n\ndef env_bool(name, default=False):\n    value = os.environ.get(name)\n    if value is None:\n        return default\n    return value.strip().lower() in {\"1\", \"true\", \"yes\", \"on\"}\n\nclass Config:\n    SECRET_KEY = os.environ[\"SECRET_KEY\"]                                   # обязательная\n    SQLALCHEMY_DATABASE_URI = os.environ.get(\"DATABASE_URL\", \"sqlite:///dev.db\")\n    LOG_LEVEL = os.environ.get(\"LOG_LEVEL\", \"INFO\")\n    SHOW_HINTS = env_bool(\"DEBUG\")\n\nprint(bool(\"false\"), Config.SHOW_HINTS)     # True False\nprint(Config.SQLALCHEMY_DATABASE_URI)       # sqlite:///dev.db\n```\nДве вещи, о которых забывают. Значение всегда строка, и `\"false\"` для Python истинно, поэтому нужна функция `env_bool`. А обязательный ключ читают через квадратные скобки: лучше сразу упасть при запуске, чем неделю работать с ключом `None`.\n\nНа сервере переменные часто лежат в файле `.env`:\n```text\nSECRET_KEY=5f1d9c...\nDATABASE_URL=postgresql+psycopg://shop:password@localhost/shop\n```\nФайл `.env` **никогда** не добавляют в Git. Вместо него кладут `.env.example` с именами без значений, чтобы коллега знал, что заполнить.\n\n## Gunicorn\n**Gunicorn** — сервер WSGI для Linux и macOS. Он принимает запросы и вызывает ваше приложение.\n```bash\npip install gunicorn\ngunicorn --workers 3 --bind 127.0.0.1:8000 \"app:create_app()\"\n```\nПоследний аргумент — «модуль:объект». Если приложение создаёт фабрика, пишут её вызов в кавычках. Если объект `app` лежит в файле `wsgi.py`, пишут `wsgi:app`. При запуске видно, что стартовали процессы:\n```text\n[INFO] Starting gunicorn 27.0.1\n[INFO] Listening at: http://127.0.0.1:8000 (29346)\n[INFO] Using worker: sync\n[INFO] Booting worker with pid: 29351\n[INFO] Booting worker with pid: 29361\n[INFO] Booting worker with pid: 29362\n```\nГлавный процесс запускает **работников** (workers). Если один упал, главный поднимет нового.\n\nСколько нужно работников? Обычное начало — `2 * число ядер + 1`. Дальше смотрят на память: каждый работник — отдельная копия приложения. Если оно занимает 150 МБ, то девять копий — это уже больше гигабайта.\n\nВажное следствие: **у работников нет общей памяти**. Счётчик в глобальной переменной у каждого будет свой. Общие данные держат в базе или Redis.\n\nНастройки удобно собрать в файл `gunicorn.conf.py`, Gunicorn прочитает его сам:\n```python\nimport os\n\nbind = os.environ.get(\"BIND\", \"127.0.0.1:8000\")\nworkers = int(os.environ.get(\"WEB_CONCURRENCY\", \"3\"))\nthreads = 2             # потоков в каждом работнике\ntimeout = 30            # работник молчит дольше 30 секунд — его перезапустят\naccesslog = \"-\"         # журнал запросов в стандартный вывод\n```\nОшибка `Worker failed to boot` значит, что приложение упало при запуске. Причина написана выше в журнале: обычно это забытая переменная или опечатка в импорте.\n\nЧтобы Gunicorn стартовал вместе с системой и поднимался после сбоя, его отдают службе `systemd` или контейнеру, о котором ниже.\n\n## Nginx\n**Nginx** стоит перед Gunicorn как **обратный прокси**: принимает запрос и передаёт его дальше. Зачем он нужен:\n- отдаёт статические файлы сам, не занимая Python;\n- держит HTTPS;\n- принимает медленных посетителей: Gunicorn получает запрос целиком и не ждёт;\n- отсекает слишком большие запросы.\n\n```text\nserver {\n    listen 80;\n    server_name shop.example;\n    client_max_body_size 5m;\n\n    location /static/ {\n        alias /srv/shop/app/static/;\n        expires 7d;\n    }\n\n    location / {\n        proxy_pass http://127.0.0.1:8000;\n        proxy_set_header Host $host;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n}\n```\nРазберём:\n- `location` выбирает, что делать с адресом. Запрос `/static/style.css` возьмётся с диска, остальные уйдут в Gunicorn;\n- `expires 7d` разрешает браузеру хранить файл неделю;\n- `proxy_set_header` передаёт то, что Gunicorn сам узнать не может: имя сайта, адрес посетителя и схему `http` или `https`.\n\nПосле изменений сначала проверяют файл, затем перечитывают без остановки:\n```bash\nsudo nginx -t && sudo systemctl reload nginx\n```\nБесплатный сертификат HTTPS получает программа `certbot`: команда `sudo certbot --nginx -d shop.example` сама допишет нужные строки.\n\nСтраница **502 Bad Gateway** означает: Nginx работает, а Gunicorn за ним не отвечает. Ищите причину в журнале приложения.\n\n### ProxyFix: настоящий адрес посетителя\nДля Flask все запросы теперь приходят от Nginx, с адреса `127.0.0.1` и по `http`. Сломаются и ограничение по IP, и ссылки с `https`. Слой `ProxyFix` берёт настоящие данные из заголовков:\n```python\nfrom flask import Flask, request\nfrom werkzeug.middleware.proxy_fix import ProxyFix\n\napp = Flask(__name__)\n\n@app.get(\"/\")\ndef index():\n    return f\"{request.remote_addr} {request.scheme}\"\n\nclient = app.test_client()\nheaders = {\"X-Forwarded-For\": \"6.6.6.6, 5.5.5.5\", \"X-Forwarded-Proto\": \"https\"}\nprint(client.get(\"/\", headers=headers).text)        # 127.0.0.1 http\n\napp.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)\nprint(client.get(\"/\", headers=headers).text)        # 5.5.5.5 https\n```\nЧисло `1` — сколько прокси стоит перед приложением. Почему взят **последний** адрес? Его дописал наш Nginx, ему можно верить. А `6.6.6.6` прислал сам посетитель и мог выдумать. Поэтому не ставьте число больше настоящего и не включайте `ProxyFix`, если прокси нет.\n\n## Docker\nНа сервере другая версия Python, нет нужной библиотеки, забыли пакет… **Docker** решает это: он упаковывает приложение вместе со всем окружением. Ему посвящён отдельный большой курс, а здесь — самое необходимое:\n- **образ** (image) — готовый «снимок»: система, Python, пакеты, ваш код;\n- **контейнер** — запущенный образ, отдельный от остальной системы процесс;\n- **Dockerfile** — рецепт, по которому собирают образ.\n\n```dockerfile\nFROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN useradd --create-home web\nUSER web\nEXPOSE 8000\nCMD [\"gunicorn\", \"--bind\", \"0.0.0.0:8000\", \"app:create_app()\"]\n```\nПо строкам:\n- `FROM` — с какого образа начать: маленькая система с Python 3.12;\n- `WORKDIR` — рабочая папка внутри образа;\n- `COPY` — скопировать файлы, `RUN` — выполнить команду при сборке;\n- `USER` — дальше работать обычным пользователем, а не администратором;\n- `EXPOSE` — пометка, какой порт слушает программа;\n- `CMD` — что запустить в контейнере.\n\nСначала копируют только `requirements.txt`. Docker запоминает каждый шаг, и пока список пакетов не изменился, он не ставит их заново.\n\nАдрес здесь `0.0.0.0`, а не `127.0.0.1`. Внутри контейнера `127.0.0.1` — это сам контейнер, и снаружи до программы не достучаться.\n\nСобрать образ и запустить контейнер:\n```bash\ndocker build -t shop .\ndocker run -d --name shop -p 127.0.0.1:8000:8000 --env-file .env shop\ndocker logs shop\n```\nФлаг `-t` даёт имя образу, `-d` запускает в фоне, `-p` связывает порт компьютера с портом контейнера, `--env-file` передаёт переменные. Секреты **не** копируют в образ: его может прочитать каждый, у кого он есть. Ненужное перечисляют в файле `.dockerignore`: `.env`, `.git`, `venv`, `instance`.\n\nКонтейнер временный: всё записанное внутри исчезнет вместе с ним. База живёт отдельно.\n\n## Проверка здоровья\nПроцесс запущен, но отвечает ли сайт? Для этого делают особый адрес. Его раз в несколько секунд открывает программа: балансировщик, Docker или служба наблюдения.\n```python\nfrom flask import Flask\nfrom flask_sqlalchemy import SQLAlchemy\nfrom sqlalchemy import text\n\napp = Flask(__name__)\napp.config[\"SQLALCHEMY_DATABASE_URI\"] = \"sqlite:///:memory:\"\ndb = SQLAlchemy(app)\n\n@app.get(\"/health\")\ndef health():\n    return {\"status\": \"ok\"}             # процесс жив\n\n@app.get(\"/ready\")\ndef ready():\n    try:\n        db.session.execute(text(\"SELECT 1\"))\n    except Exception:\n        app.logger.exception(\"База недоступна\")\n        return {\"status\": \"no database\"}, 503\n    return {\"status\": \"ok\"}             # можно присылать посетителей\n\nclient = app.test_client()\nprint(client.get(\"/health\").status_code, client.get(\"/ready\").get_json())   # 200 {'status': 'ok'}\n```\nПочему адресов два? `/health` отвечает на вопрос «не завис ли процесс?»; если нет ответа, его перезапускают. `/ready` — «готов ли работать?»; если нет, запросы временно отправляют другим копиям. Перезапуск приложения не починит упавшую базу, поэтому базу проверяет только второй адрес.\n\nКод **503** важнее текста: программы смотрят на него. Не показывайте в ответе пароли, версии и текст ошибки.\n\n## Порядок выпуска новой версии\n- Тесты прошли, версии пакетов записаны.\n- Сделана резервная копия базы.\n- Выполнены миграции: `flask --app app db upgrade`. Один раз, отдельной командой, а не в каждом работнике.\n- Запущена новая версия, `/ready` отвечает 200.\n- Просмотрен журнал: нет ли новых ошибок.\n- Есть план отката — прежний образ или прежняя версия в Git.\n\nПока новая версия запускается, старая ещё работает с уже изменённой базой. Поэтому столбец сначала перестают использовать в коде, а удаляют в следующем выпуске.\n\n## Типичные ошибки\n- `flask run` или `debug=True` на настоящем сервере.\n- `gunicorn` слушает `127.0.0.1` внутри контейнера.\n- SQLite в папке контейнера: после обновления база пуста.\n- Секреты в Dockerfile или в Git.\n- Сайт открывается без стилей: в `alias` указан неверный путь к папке `static`.\n\n## Итоги\n- Посетителя встречает Nginx, приложение запускает Gunicorn с несколькими работниками.\n- Настройки приходят из переменных окружения, обязательные — через `os.environ[\"ИМЯ\"]`.\n- За прокси нужен `ProxyFix` с точным числом прокси.\n- Образ Docker собирают по Dockerfile, внутри слушают `0.0.0.0`, работают не от администратора.\n- `/health` говорит, что процесс жив, `/ready` — что ему можно присылать запросы.",
  "tasks": [
   {
    "q": "Рассчитайте, сколько работников Gunicorn запустить на сервере.\n\nПо правилу нужно 2 * ядра + 1. Но все работники должны поместиться в память: 512 МБ оставляют системе, остальное делят между работниками. Если помещается меньше, берут сколько поместилось.\n\nВходные данные:\nТри целых числа, каждое в своей строке: число ядер (от 1 до 64), память сервера в МБ (от 512 до 262144) и память одного работника в МБ (от 1 до 4096).\n\nВыходные данные:\nЧисло работников. Если не помещается ни один — «Мало памяти».",
    "lang": "python",
    "starter": "",
    "solution": "cores = int(input())\nmemory = int(input())\nworker = int(input())\ncount = min(2 * cores + 1, (memory - 512) // worker)\nprint(count if count else \"Мало памяти\")",
    "method": "Ограничений два, и действует меньшее. Если запустить больше, чем помещается, система начнёт выгружать память на диск, и сайт станет медленнее, а не быстрее. Ноль в условии ложен, поэтому проверка короткая.",
    "tests": [
     {
      "input": "4\n8192\n150",
      "expected": "9"
     },
     {
      "input": "4\n1536\n200",
      "expected": "5"
     },
     {
      "input": "1\n600\n120",
      "expected": "Мало памяти"
     }
    ]
   },
   {
    "q": "Запустите приложение на Gunicorn. Фабрика create_app лежит в пакете shop.\n\nЧто нужно написать:\nОдну команду gunicorn: 4 работника, адрес 0.0.0.0 и порт 8000, предел молчания работника 60 секунд, приложение создаёт вызов create_app().",
    "lang": "bash",
    "starter": "flask --app shop run --debug",
    "solution": "gunicorn --workers 4 --bind 0.0.0.0:8000 --timeout 60 \"shop:create_app()\"",
    "method": "Кавычки обязательны: круглые скобки имеют для оболочки особый смысл. Короткие формы флагов — -w, -b и -t. Адрес 0.0.0.0 открывает порт всем, поэтому на обычном сервере за Nginx пишут 127.0.0.1, а 0.0.0.0 нужен в контейнере.",
    "tests": [
     {
      "check": "cmds.length === 1 && cmds.some(c => /^(python3? -m )?gunicorn( |$)/.test(c.text) && c.words.includes(\"shop:create_app()\"))",
      "label": "Запущен gunicorn с фабрикой shop:create_app()"
     },
     {
      "check": "cmds.some(c => / (-w ?|--workers[= ])4( |$)/.test(c.text) && / (-b ?|--bind[= ])0\\.0\\.0\\.0:8000( |$)/.test(c.text))",
      "label": "4 работника и порт 8000 на всех адресах"
     },
     {
      "check": "cmds.some(c => / (-t ?|--timeout[= ])60( |$)/.test(c.text))",
      "label": "Предел 60 секунд"
     }
    ]
   },
   {
    "q": "Напишите загрузку настроек из переменных окружения.\n\nКаждая настройка описана именем, видом (str, int или bool) и значением по умолчанию. Вместо значения по умолчанию может стоять знак «!» — тогда настройка обязательна. Для bool верны слова 1, true, yes и on в любом регистре, всё остальное — False.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк: имя, вид, значение по умолчанию. Затем целое число m (от 0 до 20) и m строк вида ИМЯ=значение — окружение. В значении тоже может быть знак «=».\n\nВыходные данные:\nЕсли есть ошибки, выведите только их, по одной в строке, в порядке описания: «ИМЯ: не задана» для обязательной настройки, «ИМЯ: нужно целое число», если int не получился.\nИначе для каждой настройки — строка «ИМЯ = значение», где значение напечатано через print после превращения в нужный вид.",
    "lang": "python",
    "starter": "",
    "solution": "specs = [input().split() for _ in range(int(input()))]\nenv = {}\nfor _ in range(int(input())):\n    name, _, value = input().partition(\"=\")\n    env[name] = value\n\ndef convert(kind, value):\n    if kind == \"int\":\n        return int(value)\n    if kind == \"bool\":\n        return value.strip().lower() in {\"1\", \"true\", \"yes\", \"on\"}\n    return value\n\nconfig, errors = {}, []\nfor name, kind, default in specs:\n    value = env.get(name, default)\n    if name not in env and default == \"!\":\n        errors.append(f\"{name}: не задана\")\n        continue\n    try:\n        config[name] = convert(kind, value)\n    except ValueError:\n        errors.append(f\"{name}: нужно целое число\")\nif errors:\n    print(\"\\n\".join(errors))\nelse:\n    for name, value in config.items():\n        print(f\"{name} = {value}\")",
    "method": "Собираем сразу все ошибки: иначе на сервере пришлось бы запускать программу снова и снова, узнавая по одной проблеме. Метод partition делит по первому знаку «=», и адрес базы с параметрами не сломается. Строка false превращается в False благодаря явному списку слов.",
    "tests": [
     {
      "input": "4\nSECRET_KEY str !\nPORT int 8000\nDEBUG bool false\nDATABASE_URL str sqlite\n3\nSECRET_KEY=abc==\nDEBUG=Yes\nDATABASE_URL=pg://h/db?ssl=on",
      "expected": "SECRET_KEY = abc==\nPORT = 8000\nDEBUG = True\nDATABASE_URL = pg://h/db?ssl=on"
     },
     {
      "input": "3\nSECRET_KEY str !\nPORT int 8000\nDEBUG bool true\n1\nPORT=abc",
      "expected": "SECRET_KEY: не задана\nPORT: нужно целое число"
     },
     {
      "input": "2\nDEBUG bool true\nWORKERS int !\n2\nDEBUG=false\nWORKERS=3",
      "expected": "DEBUG = False\nWORKERS = 3"
     }
    ]
   },
   {
    "q": "Напишите Dockerfile для приложения Flask. Список пакетов лежит в requirements.txt, в нём есть gunicorn.\n\nЧто нужно написать:\nОбраз python:3.12-slim, рабочая папка /app. Сначала копируется только requirements.txt и ставятся пакеты из него, затем копируется остальной код. Создаётся обычный пользователь web, и контейнер работает от его имени. Команда запуска в квадратных скобках: gunicorn с параметром --bind 0.0.0.0:8000 и приложением wsgi:app.",
    "lang": "dockerfile",
    "starter": "FROM python:3.12-slim\nCOPY . .\nRUN pip install flask\nCMD flask run",
    "solution": "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN useradd --create-home web\nUSER web\nCMD [\"gunicorn\", \"--bind\", \"0.0.0.0:8000\", \"wsgi:app\"]",
    "method": "Порядок строк экономит время: пока список пакетов прежний, Docker берёт готовый слой и не скачивает их снова. Пользователь web ограничивает вред, если приложение взломают. Если написать адрес 127.0.0.1, сайт будет доступен только внутри самого контейнера.",
    "tests": [
     {
      "check": "D.from[0].image === \"python:3.12-slim\" && D.workdir === \"/app\" && D.copy(\"requirements.txt\", \"/app/requirements.txt\") >= 0 && D.at(\"RUN\", /pip3? install[^&|;]*(-r ?|--requirement[ =])(\\.\\/)?requirements\\.txt/) > D.copy(\"requirements.txt\", \"/app/requirements.txt\") && D.copy(\".\", \"/app\") > D.at(\"RUN\", /pip3? install/)",
      "label": "Пакеты ставятся раньше, чем копируется весь код"
     },
     {
      "check": "D.has(\"RUN\", /(useradd|adduser)\\b.*\\bweb\\b/) && /^web(:\\w+)?$/.test(D.user || \"\")",
      "label": "Контейнер работает от пользователя web"
     },
     {
      "check": "(e => !!e && /^(python3? -m )?gunicorn /.test(e.join(\" \")) && /(--bind[= ]|-b ?)0\\.0\\.0\\.0:8000( |$)/.test(e.join(\" \")) && e.includes(\"wsgi:app\"))(D.exec(\"CMD\") || D.exec(\"ENTRYPOINT\"))",
      "label": "Запускается gunicorn на 0.0.0.0:8000"
     }
    ]
   },
   {
    "q": "Настройте Nginx перед приложением, которое слушает адрес 127.0.0.1:8000.\n\nЧто нужно написать:\nДва блока location для уже готового server.\nПервый — для адресов /static/: файлы берутся из папки /srv/shop/static/ и хранятся в браузере 7 дней.\nВторой — для всех остальных адресов /: запросы передаются приложению, и вместе с ними передаются заголовки Host, X-Forwarded-For и X-Forwarded-Proto.",
    "lang": "text",
    "starter": "location / {\n    root /srv/shop;\n}",
    "solution": "location /static/ {\n    alias /srv/shop/static/;\n    expires 7d;\n}\n\nlocation / {\n    proxy_pass http://127.0.0.1:8000;\n    proxy_set_header Host $host;\n    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n    proxy_set_header X-Forwarded-Proto $scheme;\n}",
    "method": "Nginx выбирает самое длинное подходящее начало адреса, поэтому /static/ побеждает, в каком бы порядке ни стояли блоки. Без заголовков Flask считал бы, что все запросы пришли с 127.0.0.1 по http. В конце каждой строки нужна точка с запятой.",
    "tests": [
     {
      "check": "(t => { const m = t.match(/location (\\^~ )?\\/static\\/?\\s*\\{([^}]*)\\}/); return !!m && /(alias \\/srv\\/shop\\/static\\/;|root \\/srv\\/shop\\/?;)/.test(m[2]) && /expires (7d|1w|168h|604800s?);/.test(m[2]); })(lines.join(\" \"))",
      "label": "Статика берётся с диска и хранится 7 дней"
     },
     {
      "check": "(t => { const m = t.match(/location \\/\\s*\\{([^}]*)\\}/); return !!m && /proxy_pass http:\\/\\/(127\\.0\\.0\\.1|localhost):8000\\/?;/.test(m[1]); })(lines.join(\" \"))",
      "label": "Остальное передаётся приложению"
     },
     {
      "check": "(t => { const m = t.match(/location \\/\\s*\\{([^}]*)\\}/), b = m ? m[1] : \"\"; return /proxy_set_header\\s+Host\\s+\\$(http_)?host;/i.test(b) && /proxy_set_header\\s+X-Forwarded-For\\s+\\$(proxy_add_x_forwarded_for|remote_addr);/i.test(b) && /proxy_set_header\\s+X-Forwarded-Proto\\s+\\$scheme;/i.test(b); })(lines.join(\" \"))",
      "label": "Переданы три заголовка"
     }
    ]
   },
   {
    "q": "Повторите работу ProxyFix. Найдите настоящий адрес посетителя по заголовку X-Forwarded-For.\n\nКаждый прокси дописывает в конец списка адрес того, от кого получил запрос. Мы доверяем только своим прокси, их число равно hops. Значит, настоящий адрес стоит на месте hops с конца. Если hops равно 0 или в списке меньше адресов, чем hops, берут адрес соединения.\n\nВходные данные:\nВ первой строке — целое число hops (от 0 до 5). Во второй — целое число n (от 1 до 50). Далее n строк: адрес соединения, пробел и заголовок — адреса через запятую (возможно, с пробелами) или «-», если заголовка нет.\n\nВыходные данные:\nДля каждого запроса — найденный адрес. Если в заголовке были адреса левее найденного, добавьте « (не верим: N)», где N — их число. Если взят адрес соединения, а заголовок не пуст, не верим всем его адресам.",
    "lang": "python",
    "starter": "",
    "solution": "hops = int(input())\nfor _ in range(int(input())):\n    remote, header = input().split(\" \", 1)\n    chain = [] if header == \"-\" else [part.strip() for part in header.split(\",\")]\n    if 0 < hops <= len(chain):\n        address, ignored = chain[-hops], len(chain) - hops\n    else:\n        address, ignored = remote, len(chain)\n    print(address + (f\" (не верим: {ignored})\" if ignored else \"\"))",
    "method": "Левую часть списка прислал сам посетитель и мог выдумать. Если брать первый адрес, вор обойдёт ограничение запросов, меняя заголовок. Поэтому отсчёт идёт с конца. Отдельно проверяем ноль: запись chain[-0] дала бы первый элемент.",
    "tests": [
     {
      "input": "1\n3\n127.0.0.1 5.5.5.5\n127.0.0.1 6.6.6.6, 5.5.5.5\n127.0.0.1 -",
      "expected": "5.5.5.5\n5.5.5.5 (не верим: 1)\n127.0.0.1"
     },
     {
      "input": "0\n2\n9.9.9.9 1.1.1.1,2.2.2.2\n9.9.9.9 -",
      "expected": "9.9.9.9 (не верим: 2)\n9.9.9.9"
     },
     {
      "input": "2\n3\n10.0.0.1 7.7.7.7, 5.5.5.5, 10.0.0.2\n10.0.0.1 5.5.5.5, 10.0.0.2\n10.0.0.1 5.5.5.5",
      "expected": "5.5.5.5 (не верим: 1)\n5.5.5.5\n10.0.0.1 (не верим: 1)"
     }
    ]
   },
   {
    "q": "Соберите образ и запустите контейнер.\n\nЧто нужно написать:\nДве команды docker. Первая собирает образ с именем shop из текущей папки. Вторая запускает контейнер из этого образа: в фоне, с именем web, порт 8000 компьютера связан с портом 8000 контейнера, переменные окружения берутся из файла .env.",
    "lang": "bash",
    "starter": "docker run shop",
    "solution": "docker build -t shop .\ndocker run -d --name web -p 8000:8000 --env-file .env shop",
    "method": "Точка в конце первой команды — папка с кодом и Dockerfile, её часто забывают. Во второй команде имя образа стоит после всех флагов: всё, что правее, Docker посчитает командой для контейнера. Слева в записи порта стоит порт компьютера, справа — контейнера.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.vals(\"tag\").some(t => t === \"shop\" || t === \"shop:latest\") && [\".\", \"./\"].includes(c.pos[0]))",
      "label": "Образ shop собран из текущей папки"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"detach\") && c.is(\"name\", \"web\") && (c.port(8000, 8000) || c.vals(\"publish\").includes(\"127.0.0.1:8000:8000\")) && [\"shop\", \"shop:latest\"].includes(c.pos[0]))",
      "label": "Контейнер web запущен в фоне с портом 8000"
     },
     {
      "check": "cmd(\"docker run\", c => c.vals(\"env-file\").some(f => [\".env\", \"./.env\"].includes(f))) && order(at(\"docker build\"), at(\"docker run\"))",
      "label": "Переменные берутся из файла .env, порядок верный"
     }
    ]
   },
   {
    "q": "Сделайте адрес проверки готовности. Объекты app и db и импорт text из sqlalchemy уже есть.\n\nЧто нужно написать:\nФункцию ready для GET /ready. Она выполняет в базе запрос SELECT 1 через db.session.execute. Если возникло исключение, возвращает словарь с ключом status и значением error и код 503. Иначе — словарь с ключом status и значением ok.",
    "lang": "text",
    "starter": "@app.get(\"/ready\")\ndef ready():\n    return {\"status\": \"ok\"}",
    "solution": "@app.get(\"/ready\")\ndef ready():\n    try:\n        db.session.execute(text(\"SELECT 1\"))\n    except Exception:\n        app.logger.exception(\"База недоступна\")\n        return {\"status\": \"error\"}, 503\n    return {\"status\": \"ok\"}",
    "method": "Самый дешёвый запрос показывает, что база отвечает. Балансировщик смотрит на код: при 503 он перестанет присылать посетителей этой копии. Подробности ошибки уходят в журнал, а не в ответ: адрес проверки часто виден всем.",
    "tests": [
     {
      "check": "has(/def ready\\(\\s*\\)[^\\n]*:[\\s\\S]*^try\\s*:[\\s\\S]*db\\.session\\.execute\\(\\s*(db\\.)?text\\(\\s*[\"']SELECT 1;?[\"']\\s*\\)\\s*\\)[\\s\\S]*^except\\b/im)",
      "label": "База проверяется запросом SELECT 1 внутри try"
     },
     {
      "check": "(t => { const i = t.search(/\\bexcept\\b/); return i >= 0 && /return\\s*\\(?\\s*(jsonify\\()?\\s*(\\{\\s*[\"']status[\"']\\s*:\\s*[\"']error[\"']\\s*\\}|(dict\\()?status\\s*=\\s*[\"']error[\"']\\s*\\)?)\\s*\\)?\\s*,\\s*503\\b/.test(t.slice(i)); })(lines.join(\" \"))",
      "label": "При ошибке — status error и код 503"
     },
     {
      "check": "has(/return\\s*\\(?\\s*(jsonify\\()?\\s*(\\{\\s*[\"']status[\"']\\s*:\\s*[\"']ok[\"']\\s*\\}|(dict\\()?status\\s*=\\s*[\"']ok[\"'])/) && has(/@app\\.(get|route)\\(\\s*[\"']\\/ready[\"']/)",
      "label": "Если база отвечает — status ok"
     }
    ]
   },
   {
    "q": "Напишите балансировщик с проверкой здоровья. Сначала все копии приложения в строю.\n\nПравила: копия выводится из строя после 3 неудачных проверок подряд и возвращается после 2 удачных подряд. Запросы раздаются по кругу в порядке списка, пропуская копии не в строю: следующая копия ищется после той, что получила прошлый запрос.\n\nВходные данные:\nВ первой строке — имена копий через пробел (от 1 до 10). Во второй — целое число n (от 1 до 200). Далее n событий:\ncheck имя ok или check имя fail — результат проверки;\nrequest — пришёл запрос.\n\nВыходные данные:\nДля каждого request — имя копии или «502», если в строю никого нет. Когда копия меняет состояние, выведите «имя: выведена» или «имя: возвращена».",
    "lang": "python",
    "starter": "",
    "solution": "names = input().split()\nalive = dict.fromkeys(names, True)\nstreak = dict.fromkeys(names, 0)\nlast = -1\n\ndef check(name, good):\n    if good == alive[name]:\n        streak[name] = 0\n        return\n    streak[name] += 1\n    if streak[name] == (3 if alive[name] else 2):\n        alive[name] = not alive[name]\n        streak[name] = 0\n        print(f\"{name}: {'возвращена' if alive[name] else 'выведена'}\")\n\ndef choose():\n    global last\n    for step in range(1, len(names) + 1):\n        index = (last + step) % len(names)\n        if alive[names[index]]:\n            last = index\n            return names[index]\n    return \"502\"\n\nfor _ in range(int(input())):\n    words = input().split()\n    if words[0] == \"check\":\n        check(words[1], words[2] == \"ok\")\n    else:\n        print(choose())",
    "method": "Считаем только результаты, которые спорят с текущим состоянием; согласный результат обнуляет счёт. Поэтому одна случайная ошибка ничего не меняет, и копия не мигает туда-сюда. Для круга помним номер последней копии и ищем следующую живую с остатком от деления.",
    "tests": [
     {
      "input": "a b\n9\nrequest\nrequest\ncheck a fail\ncheck a fail\ncheck a ok\ncheck a fail\nrequest\ncheck b fail\nrequest",
      "expected": "a\nb\na\nb"
     },
     {
      "input": "a b\n8\ncheck a fail\ncheck a fail\ncheck a fail\nrequest\nrequest\ncheck a ok\ncheck a ok\nrequest",
      "expected": "a: выведена\nb\nb\na: возвращена\na"
     },
     {
      "input": "x\n7\ncheck x fail\ncheck x fail\ncheck x fail\nrequest\ncheck x ok\ncheck x ok\nrequest",
      "expected": "x: выведена\n502\nx: возвращена\nx"
     }
    ]
   },
   {
    "q": "Смоделируйте постепенное обновление. Копии приложения обновляют по одной в порядке списка. После обновления копию проверяют: не больше tries раз, до первого успеха. Если успеха нет, обновление останавливается, и все уже обновлённые копии, включая неудачную, возвращаются на старую версию в обратном порядке.\n\nВходные данные:\nВ первой строке — старая версия, новая версия и tries (от 1 до 10) через пробел. Во второй — целое число n (от 1 до 20). Далее n строк: имя копии и номер проверки, на которой она ответит успешно, считая с 1; число 0 означает «никогда».\n\nВыходные данные:\nДля каждой обновлённой копии — «имя: версия, проверок K» или «имя: не отвечает, проверок K». При откате — строки «имя: откат на версия». В последней строке — «Готово: версия» или «Отменено: версия», где версия — та, что работает в итоге.",
    "lang": "python",
    "starter": "",
    "solution": "old, new, tries = input().split()\ntries = int(tries)\ninstances = [input().split() for _ in range(int(input()))]\nupdated = []\nfailed = False\nfor name, answer in instances:\n    answer = int(answer)\n    updated.append(name)\n    if 1 <= answer <= tries:\n        print(f\"{name}: {new}, проверок {answer}\")\n    else:\n        print(f\"{name}: не отвечает, проверок {tries}\")\n        failed = True\n        break\nif failed:\n    for name in reversed(updated):\n        print(f\"{name}: откат на {old}\")\n    print(f\"Отменено: {old}\")\nelse:\n    print(f\"Готово: {new}\")",
    "method": "Копия попадает в список updated до проверки, поэтому неудачная тоже вернётся на старую версию. Остальные копии всё это время обслуживают посетителей на прежней версии. Отсюда и правило для базы: новая схема должна подходить и старому, и новому коду.",
    "tests": [
     {
      "input": "1.0 1.1 3\n3\na 1\nb 3\nc 2",
      "expected": "a: 1.1, проверок 1\nb: 1.1, проверок 3\nc: 1.1, проверок 2\nГотово: 1.1"
     },
     {
      "input": "1.0 2.0 3\n3\na 1\nb 4\nc 1",
      "expected": "a: 2.0, проверок 1\nb: не отвечает, проверок 3\nb: откат на 1.0\na: откат на 1.0\nОтменено: 1.0"
     },
     {
      "input": "v5 v6 1\n1\nweb 0",
      "expected": "web: не отвечает, проверок 1\nweb: откат на v5\nОтменено: v5"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему на настоящем сервере не используют `flask run`?",
    "o": [
     "Он не умеет отвечать на запросы POST",
     "Это сервер для разработки, он не рассчитан на нагрузку и атаки",
     "Он работает только с SQLite",
     "Он требует подключения к интернету"
    ],
    "a": 1,
    "e": "Сам Flask печатает это предупреждение при запуске."
   },
   {
    "q": "В глобальной переменной считают посетителей, а Gunicorn запущен с 4 работниками. Что выйдет?",
    "o": [
     "Счёт будет общим и верным",
     "Gunicorn не запустится",
     "У каждого работника будет свой счёт",
     "Счётчик будет расти вчетверо быстрее"
    ],
    "a": 2,
    "e": "Работники — отдельные процессы без общей памяти. Общие данные хранят в базе или Redis."
   },
   {
    "q": "Сайт отвечает «502 Bad Gateway». Что это обычно значит?",
    "o": [
     "Посетитель ввёл неверный адрес страницы",
     "У посетителя устарела cookie сессии",
     "В браузере отключён JavaScript",
     "Nginx работает, а приложение за ним не отвечает"
    ],
    "a": 3,
    "e": "Nginx не получил ответа от Gunicorn. Причину ищут в журнале приложения."
   },
   {
    "q": "Переменная окружения `DEBUG` равна `\"false\"`. Что даст `bool(os.environ[\"DEBUG\"])`?",
    "o": [
     "`False`",
     "`True`",
     "`None`",
     "Ошибку `ValueError`"
    ],
    "a": 1,
    "e": "Любая непустая строка истинна, поэтому значение сравнивают со списком слов."
   },
   {
    "q": "Зачем читать ключ через `os.environ[\"SECRET_KEY\"]`, а не через `get`?",
    "o": [
     "Так значение читается быстрее",
     "Так строка превращается в число",
     "Без ключа программа сразу остановится с ошибкой",
     "Метод `get` не работает на сервере"
    ],
    "a": 2,
    "e": "Заметная ошибка при запуске лучше, чем работа с ключом None."
   },
   {
    "q": "Перед приложением стоит один Nginx. Какой адрес из `X-Forwarded-For` берёт `ProxyFix(x_for=1)`?",
    "o": [
     "Первый в списке",
     "Случайный из списка",
     "Последний в списке",
     "Самый короткий"
    ],
    "a": 2,
    "e": "Последний адрес дописал наш прокси. Остальные мог придумать посетитель."
   },
   {
    "q": "Почему в контейнере Gunicorn слушает `0.0.0.0`, а не `127.0.0.1`?",
    "o": [
     "Иначе контейнер нельзя остановить",
     "Иначе программа будет доступна только внутри контейнера",
     "Адрес `127.0.0.1` запрещён в Linux",
     "Так страницы шифруются сами"
    ],
    "a": 1,
    "e": "Внутри контейнера 127.0.0.1 — это он сам."
   },
   {
    "q": "Зачем в Dockerfile сначала копируют `requirements.txt`, а весь код — позже?",
    "o": [
     "Чтобы файл нельзя было прочитать",
     "Иначе Docker не найдёт Python",
     "Чтобы не ставить пакеты заново при каждом изменении кода",
     "Чтобы образ получил имя"
    ],
    "a": 2,
    "e": "Docker запоминает шаги. Пока список пакетов прежний, берётся готовый результат."
   },
   {
    "q": "База данных недоступна. Что должен ответить адрес `/ready`?",
    "o": [
     "Код 200 и текст ошибки",
     "Код 404",
     "Перенаправление на главную",
     "Код 503"
    ],
    "a": 3,
    "e": "Программы смотрят на код. Получив 503, балансировщик отправит запросы другим копиям."
   },
   {
    "q": "Где хранить пароль от базы для рабочего сервера?",
    "o": [
     "В файле `config.py` в Git",
     "В переменной окружения вне Git",
     "В Dockerfile, в инструкции `ENV`",
     "В шаблоне базовой страницы"
    ],
    "a": 1,
    "e": "Код и образ видят многие люди, а секрет должен знать только сервер."
   }
  ]
 },
 {
  "id": "fl-4-1",
  "body": "## Что мы построим\nДлинные адреса неудобны: их не продиктуешь по телефону и не напечатаешь на листовке. **Сервис коротких ссылок** хранит пару «код — адрес». Человек открывает `/k7Rm2xQ`, а попадает на длинную страницу.\n\nПроект небольшой, но в нём есть всё, что вы изучили: фабрика, блюпринты, база, JSON API, проверка данных, токены, ошибки, тесты и запуск на сервере. Мы пройдём путь от требований до запуска. Повторяйте его у себя: создавайте файлы по ходу урока.\n\n## Требования\nПрежде чем писать код, запишем, что сервис должен уметь. Так легче понять, когда работа закончена.\n- Создать короткую ссылку для адреса `http` или `https`. Код придумывает сервис или сам пользователь.\n- При открытии кода перенаправить на адрес. Нет такого кода — 404, срок истёк — 410.\n- Показать статистику: сколько переходов всего и по дням.\n- Удалить ссылку может только тот, кто её создал.\n\nСразу подумаем об опасностях. Пришлют `javascript:alert(1)` — такой адрес нельзя принимать. Попросят код `api` или `health` — он закроет наши же страницы. Два человека одновременно попросят один код — победить должен один.\n\nДоговоримся об адресах:\n```text\nPOST   /api/v1/links               создать            201, 409, 422\nGET    /api/v1/links/<код>/stats   статистика         200, 404\nDELETE /api/v1/links/<код>         удалить            204, 401, 404\nGET    /<код>                      перейти            302, 404, 410\nGET    /health                     проверка здоровья  200\n```\nИ о файлах:\n```text\nshortener/\n    __init__.py      фабрика create_app\n    extensions.py    db\n    models.py        таблицы\n    codes.py         генерация кода и проверка адреса\n    api.py           JSON API\n    pages.py         переход по ссылке\ntests/\n    conftest.py\n    test_codes.py\n    test_links.py\nrequirements.txt\nDockerfile\n```\n\n## Модель\nФайл `extensions.py` — две строки:\n```python\n# shortener/extensions.py\nfrom flask_sqlalchemy import SQLAlchemy\n\ndb = SQLAlchemy()\n```\nНужны две таблицы. `Link` — сама ссылка, `Click` — каждый переход:\n```python\n# shortener/models.py\nfrom datetime import date, datetime, timezone\n\nfrom sqlalchemy import ForeignKey, String\nfrom sqlalchemy.orm import Mapped, mapped_column\n\nfrom .extensions import db\n\ndef today():\n    return datetime.now(timezone.utc).date()\n\nclass Link(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    code: Mapped[str] = mapped_column(String(20), unique=True)\n    url: Mapped[str] = mapped_column(String(2000))\n    token_hash: Mapped[str] = mapped_column(String(64))\n    clicks: Mapped[int] = mapped_column(default=0)\n    expires_on: Mapped[date | None]\n\n    def is_expired(self):\n        return self.expires_on is not None and self.expires_on < today()\n\nclass Click(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    link_id: Mapped[int] = mapped_column(ForeignKey(\"link.id\"), index=True)\n    day: Mapped[date] = mapped_column(default=today)\n```\nПочему так:\n- `unique=True` у кода делает две вещи: не даёт создать одинаковые коды и ускоряет поиск, ведь уникальность держится на индексе;\n- счётчик `clicks` повторяет то, что можно посчитать по таблице `Click`. Зато общее число известно сразу, без пересчёта миллиона строк;\n- день хранится по времени UTC, чтобы он не зависел от настроек сервера;\n- токен владельца хранится как хеш, об этом ниже.\n\n## Генерация кода\nЕсть два пути. Первый — перевести номер записи в систему счисления с 62 знаками (цифры и буквы): номер 125 станет `21`. Коды короткие и не повторяются. Но их легко перебрать по порядку и прочитать чужие ссылки.\n\nВторой — случайный код. Мы выберем его. Из 62 знаков и длины 7 получается 62 в седьмой степени — больше трёх триллионов вариантов. Совпадения редки, но возможны, и мы их обработаем.\n```python\n# shortener/codes.py\nimport re\nimport secrets\nimport string\nfrom urllib.parse import urlsplit\n\nALPHABET = string.ascii_letters + string.digits\nRESERVED = {\"api\", \"health\", \"static\", \"admin\"}\n\ndef new_code(length=7):\n    return \"\".join(secrets.choice(ALPHABET) for _ in range(length))\n\ndef is_good_code(code):\n    return (isinstance(code, str) and re.fullmatch(r\"[A-Za-z0-9_-]{4,20}\", code) is not None\n            and code.lower() not in RESERVED)\n\ndef is_good_url(url, own_host):\n    if not isinstance(url, str) or len(url) > 2000 or re.search(r\"\\s\", url):\n        return False\n    try:\n        parts = urlsplit(url)\n        host = parts.hostname\n    except ValueError:\n        return False\n    return parts.scheme in {\"http\", \"https\"} and bool(host) and host != own_host\n\nif __name__ == \"__main__\":\n    print(len(new_code()), 62 ** 7)                                     # 7 3521614606208\n    print(is_good_code(\"my-shop\"), is_good_code(\"Health\"))              # True False\n    print(is_good_url(\"https://python.org/docs\", \"sho.rt\"))             # True\n    print(is_good_url(\"javascript:alert(1)\", \"sho.rt\"))                 # False\n    print(is_good_url(\"https://sho.rt/abcd\", \"sho.rt\"))                 # False\n```\nМодуль `secrets`, а не `random`: следующий код нельзя предсказать по предыдущим. Ссылка на самих себя запрещена, иначе две короткие ссылки отправят человека ходить по кругу.\n\nОбратите внимание: в этом файле нет ни Flask, ни базы. Такие функции легко проверять и переиспользовать.\n\n## API\nСоздание ссылки — самая содержательная часть. Читаем JSON, собираем ошибки, пробуем сохранить:\n```python\n# shortener/api.py\nimport hashlib\nimport hmac\nimport secrets\nfrom datetime import timedelta\n\nfrom flask import Blueprint, request, url_for\nfrom sqlalchemy.exc import IntegrityError\n\nfrom .codes import is_good_code, is_good_url, new_code\nfrom .extensions import db\nfrom .models import Click, Link, today\n\nbp = Blueprint(\"api\", __name__, url_prefix=\"/api/v1\")\n\ndef hash_token(token):\n    return hashlib.sha256(token.encode()).hexdigest()\n\ndef find(code):\n    return db.first_or_404(db.select(Link).where(Link.code == code))\n\ndef validate(data):\n    if not isinstance(data, dict):\n        return {\"body\": \"нужен объект JSON\"}\n    errors = {}\n    if not is_good_url(data.get(\"url\"), request.host.split(\":\")[0]):\n        errors[\"url\"] = \"нужен адрес http или https\"\n    if \"code\" in data and not is_good_code(data[\"code\"]):\n        errors[\"code\"] = \"от 4 до 20 латинских букв, цифр, - и _\"\n    days = data.get(\"days\")\n    if days is not None and (type(days) is not int or not 1 <= days <= 365):\n        errors[\"days\"] = \"целое число от 1 до 365\"\n    return errors\n\n@bp.post(\"/links\")\ndef create_link():\n    data = request.get_json()\n    errors = validate(data)\n    if errors:\n        return {\"error\": \"Проверьте поля\", \"fields\": errors}, 422\n\n    token = secrets.token_urlsafe(24)\n    days = data.get(\"days\")\n    for _ in range(5):\n        link = Link(code=data.get(\"code\") or new_code(), url=data[\"url\"], token_hash=hash_token(token),\n                    expires_on=today() + timedelta(days=days) if days else None)\n        db.session.add(link)\n        try:\n            db.session.commit()\n        except IntegrityError:              # такой код уже есть\n            db.session.rollback()\n            if \"code\" in data:\n                return {\"error\": \"Код уже занят\"}, 409\n            continue                        # случайный код: попробуем другой\n        return {\"code\": link.code, \"token\": token,\n                \"short_url\": url_for(\"pages.follow\", code=link.code, _external=True)}, 201\n    return {\"error\": \"Попробуйте позже\"}, 503\n\n@bp.get(\"/links/<code>/stats\")\ndef stats(code):\n    link = find(code)\n    rows = db.session.execute(\n        db.select(Click.day, db.func.count()).where(Click.link_id == link.id)\n        .group_by(Click.day).order_by(Click.day)\n    )\n    return {\"code\": link.code, \"clicks\": link.clicks,\n            \"days\": [{\"day\": day.isoformat(), \"clicks\": count} for day, count in rows]}\n\n@bp.delete(\"/links/<code>\")\ndef delete_link(code):\n    link = find(code)\n    token = request.headers.get(\"Authorization\", \"\").removeprefix(\"Bearer \")\n    if not hmac.compare_digest(hash_token(token), link.token_hash):\n        return {\"error\": \"Нужен токен владельца\"}, 401\n    db.session.execute(db.delete(Click).where(Click.link_id == link.id))\n    db.session.delete(link)\n    db.session.commit()\n    return \"\", 204\n```\nРазберём важное:\n- **занятый код узнаём от базы**, а не отдельным поиском. Между «проверил» и «записал» мог бы успеть другой запрос. Ограничение `unique` не обмануть;\n- случайному коду даём пять попыток, а выбранный человеком при совпадении сразу отвечает 409;\n- **токен владельца** показываем один раз, при создании. В базе лежит только его хеш. Регистрация не нужна, но чужой ссылку не удалит;\n- `db.first_or_404` выполняет запрос и сам отвечает 404, если ничего не нашлось.\n\n## Переход по ссылке\n```python\n# shortener/pages.py\nfrom flask import Blueprint, abort, redirect, request\n\nfrom .extensions import db\nfrom .models import Click, Link\n\nbp = Blueprint(\"pages\", __name__)\n\n@bp.get(\"/health\")\ndef health():\n    return {\"status\": \"ok\"}\n\n@bp.get(\"/<code>\")\ndef follow(code):\n    link = db.first_or_404(db.select(Link).where(Link.code == code))\n    if link.is_expired():\n        abort(410)\n    url = link.url\n    if request.method == \"GET\":             # HEAD шлют программы, его не считаем\n        db.session.execute(db.update(Link).where(Link.id == link.id).values(clicks=Link.clicks + 1))\n        db.session.add(Click(link_id=link.id))\n        db.session.commit()\n    return redirect(url, code=302)\n```\nЗдесь две тонкости.\n\n**Почему 302, а не 301?** Код 301 значит «переехало навсегда», и браузер его запоминает. Во второй раз он пойдёт сразу на длинный адрес, и мы не увидим перехода. К тому же удалить такую ссылку из чужого браузера нельзя.\n\n**Почему счётчик растёт в SQL?** Запись `link.clicks += 1` читает число, прибавляет единицу в Python и записывает обратно. Если два запроса одновременно прочитали 10, оба запишут 11, и один переход пропадёт. Выражение `Link.clicks + 1` внутри `update` превращается в `SET clicks = clicks + 1`: прибавляет сама база, и ничего не теряется.\n\n## Фабрика\nОсталось собрать части:\n```python\n# shortener/__init__.py\nimport os\n\nfrom flask import Flask\nfrom werkzeug.exceptions import HTTPException\n\nfrom .extensions import db\n\ndef create_app(config=None):\n    app = Flask(__name__)\n    app.config[\"SQLALCHEMY_DATABASE_URI\"] = os.environ.get(\"DATABASE_URL\", \"sqlite:///links.db\")\n    app.config[\"MAX_CONTENT_LENGTH\"] = 16 * 1024\n    app.config.update(config or {})\n    app.json.ensure_ascii = False\n\n    db.init_app(app)\n\n    from . import api, pages\n    app.register_blueprint(api.bp)\n    app.register_blueprint(pages.bp)\n\n    @app.errorhandler(HTTPException)\n    def http_error(error):\n        return {\"error\": error.name}, error.code\n\n    @app.cli.command(\"init-db\")\n    def init_db():\n        db.create_all()\n        print(\"Таблицы созданы\")\n\n    return app\n```\nАдрес `/<code>` ловит любое слово после косой черты. Но страницу `/health` он не перекроет: Flask сначала выбирает точные адреса. А запретный список `RESERVED` не даёт создать ссылку, которая никогда не откроется.\n\n## Статистика\nСтатистика по дням — это один запрос с `GROUP BY`, он уже есть в функции `stats`. Ответ выглядит так:\n```text\n{\"clicks\":3,\"code\":\"k7Rm2xQ\",\"days\":[{\"clicks\":3,\"day\":\"2027-01-01\"}]}\n```\nОсторожнее с личными данными. Хочется записывать IP-адрес и браузер каждого посетителя, но во многих странах это персональные данные с особыми правилами хранения. Для счётчика по дням они не нужны — значит, не собираем.\n\nЕсли переходов станут миллионы, запись в базу при каждом клике замедлит сервис. Тогда переходы складывают в очередь Redis, а фоновое задание раз в минуту записывает их пачкой.\n\n## Тесты\n```python\n# tests/conftest.py\nimport pytest\nfrom shortener import create_app\nfrom shortener.extensions import db\n\n@pytest.fixture\ndef app():\n    app = create_app({\"TESTING\": True, \"SQLALCHEMY_DATABASE_URI\": \"sqlite:///:memory:\"})\n    with app.app_context():\n        db.create_all()\n    yield app\n    with app.app_context():\n        db.drop_all()\n        db.engine.dispose()\n\n@pytest.fixture\ndef client(app):\n    return app.test_client()\n```\nСначала быстрые тесты функций, без клиента:\n```python\n# tests/test_codes.py\nimport pytest\nfrom shortener.codes import is_good_code, is_good_url\n\n@pytest.mark.parametrize(\"url, good\", [\n    (\"https://example.com/a?b=1\", True),\n    (\"ftp://example.com\", False),\n    (\"javascript:alert(1)\", False),\n    (\"https://\", False),\n    (\"https://sho.rt/abcd\", False),\n    (None, False),\n])\ndef test_url(url, good):\n    assert is_good_url(url, \"sho.rt\") is good\n\n@pytest.mark.parametrize(\"code, good\", [(\"shop-1\", True), (\"abc\", False), (\"a b c d\", False), (\"API\", False)])\ndef test_code(code, good):\n    assert is_good_code(code) is good\n```\nЗатем весь путь от создания до удаления и самые опасные места:\n```python\n# tests/test_links.py\nfrom datetime import date\n\nfrom shortener.extensions import db\nfrom shortener.models import Link\n\nURL = \"https://example.com/very/long\"\n\ndef create(client, **data):\n    return client.post(\"/api/v1/links\", json={\"url\": URL, **data})\n\ndef test_create_follow_and_stats(client):\n    created = create(client)\n    assert created.status_code == 201\n    code = created.json[\"code\"]\n    for _ in range(3):\n        response = client.get(f\"/{code}\")\n        assert (response.status_code, response.location) == (302, URL)\n    client.head(f\"/{code}\")\n    stats = client.get(f\"/api/v1/links/{code}/stats\").json\n    assert stats[\"clicks\"] == 3\n    assert [day[\"clicks\"] for day in stats[\"days\"]] == [3]\n\ndef test_busy_code(client):\n    assert create(client, code=\"shop\").status_code == 201\n    assert create(client, code=\"shop\").status_code == 409\n\ndef test_random_code_collision(client, monkeypatch):\n    codes = iter([\"aaaa\", \"aaaa\", \"bbbb\"])\n    monkeypatch.setattr(\"shortener.api.new_code\", lambda: next(codes))\n    assert create(client).json[\"code\"] == \"aaaa\"\n    assert create(client).json[\"code\"] == \"bbbb\"\n\ndef test_bad_data(client):\n    response = client.post(\"/api/v1/links\", json={\"url\": \"ftp://x\", \"days\": 0})\n    assert response.status_code == 422\n    assert set(response.json[\"fields\"]) == {\"url\", \"days\"}\n\ndef test_expired_link(client, app):\n    create(client, code=\"sale\", days=1)\n    with app.app_context():\n        db.session.execute(db.update(Link).values(expires_on=date(2020, 1, 1)))\n        db.session.commit()\n    assert client.get(\"/sale\").status_code == 410\n\ndef test_only_owner_deletes(client):\n    token = create(client, code=\"mine\").json[\"token\"]\n    assert client.delete(\"/api/v1/links/mine\").status_code == 401\n    headers = {\"Authorization\": f\"Bearer {token}\"}\n    assert client.delete(\"/api/v1/links/mine\", headers=headers).status_code == 204\n    assert client.get(\"/mine\").status_code == 404\n```\nЧтобы проверить совпадение случайных кодов, ждать три триллиона попыток не нужно: `monkeypatch` подменяет генератор. Запускаем `python -m pytest`:\n```text\ntests/test_codes.py ..........                                           [ 62%]\ntests/test_links.py ......                                               [100%]\n```\n\n## Запуск\nСначала у себя:\n```bash\nflask --app shortener init-db\nflask --app shortener run --debug\n```\nВ другом окне терминала создаём ссылку:\n```bash\ncurl -X POST http://127.0.0.1:5000/api/v1/links \\\n  -H \"Content-Type: application/json\" \\\n  -d '{\"url\": \"https://docs.python.org/3/\", \"code\": \"docs\"}'\n```\nОткройте в браузере `http://127.0.0.1:5000/docs` — попадёте в документацию Python.\n\nНа сервере, как в прошлом уроке:\n- `create_all` заменяют на Flask-Migrate, чтобы менять таблицы без потери данных;\n- адрес PostgreSQL передают в `DATABASE_URL`;\n- запускают `gunicorn --workers 3 --bind 127.0.0.1:8000 \"shortener:create_app()\"` за Nginx;\n- добавляют `ProxyFix`, иначе в `short_url` окажется неверный адрес;\n- ставят ограничение запросов на создание ссылок, иначе сервис завалят рекламой.\n\n### Куда развивать\n- Страница с формой на Flask-WTF, вход и список своих ссылок.\n- Кеш «код — адрес» в Redis: переходов в тысячи раз больше, чем созданий.\n- QR-код для каждой ссылки.\n- Проверка адресов по спискам мошеннических сайтов. Короткие ссылки любят использовать обманщики, поэтому предусмотрите кнопку «Пожаловаться».\n\n## Итоги\n- Работа начинается с требований, адресов и кодов ответа, а не с кода.\n- Уникальность и счётчики доверяют базе: `unique=True` и `SET clicks = clicks + 1`.\n- Логика без Flask живёт в отдельном файле и проверяется быстрыми тестами.\n- Для перехода берут 302, для истёкшей ссылки — 410.\n- Токен владельца показывают один раз, а хранят его хеш.",
  "tasks": [
   {
    "q": "Переведите номер записи в короткий код и обратно. Используйте систему счисления с основанием 62 и знаки в таком порядке: цифры 0–9, строчные буквы a–z, заглавные буквы A–Z.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк: «encode число» (целое от 0 до 10^18) или «decode код» (от 1 до 10 знаков алфавита).\n\nВыходные данные:\nДля каждой команды — код или число в отдельной строке. Ноль записывается как 0.",
    "lang": "python",
    "starter": "import string\n\nALPHABET = string.digits + string.ascii_lowercase + string.ascii_uppercase",
    "solution": "import string\n\nALPHABET = string.digits + string.ascii_lowercase + string.ascii_uppercase\n\ndef encode(number):\n    code = \"\"\n    while True:\n        number, rest = divmod(number, 62)\n        code = ALPHABET[rest] + code\n        if number == 0:\n            return code\n\ndef decode(code):\n    number = 0\n    for letter in code:\n        number = number * 62 + ALPHABET.index(letter)\n    return number\n\nfor _ in range(int(input())):\n    command, value = input().split()\n    print(encode(int(value)) if command == \"encode\" else decode(value))",
    "method": "Это обычный перевод между системами счисления: остатки от деления дают знаки справа налево. Проверка в конце цикла, а не в начале, правильно обрабатывает ноль. Такие коды идут подряд, и чужие ссылки легко перебрать, поэтому в проекте мы взяли случайные.",
    "tests": [
     {
      "input": "4\nencode 0\nencode 125\ndecode 21\nencode 61",
      "expected": "0\n21\n125\nZ"
     },
     {
      "input": "2\ndecode Z0\nencode 3844",
      "expected": "3782\n100"
     },
     {
      "input": "2\nencode 11\ndecode a",
      "expected": "b\n10"
     }
    ]
   },
   {
    "q": "Проверьте адреса, которые присылают в сервис.\n\nАдрес подходит, если в нём нет пробелов, схема — http или https (в любом регистре), есть имя сайта и это имя не совпадает с нашим (регистр не важен). Порт в имя не входит.\n\nВходные данные:\nВ первой строке — имя нашего сайта. Во второй — целое число n (от 1 до 30). Далее n строк с адресами.\n\nВыходные данные:\nДля каждого адреса — «да» или первая найденная причина: «пробел», «схема», «нет имени», «наш сайт». Причины проверяются в таком порядке.",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import urlsplit\n\nown = input().lower()\n\ndef check(url):\n    if \" \" in url:\n        return \"пробел\"\n    parts = urlsplit(url)\n    if parts.scheme not in {\"http\", \"https\"}:\n        return \"схема\"\n    if not parts.hostname:\n        return \"нет имени\"\n    if parts.hostname == own:\n        return \"наш сайт\"\n    return \"да\"\n\nfor _ in range(int(input())):\n    print(check(input()))",
    "method": "Функция urlsplit сама приводит схему к нижнему регистру, а hostname — и к нижнему регистру, и без порта и пароля. Проверять начало строки через startswith ненадёжно: адрес HTTPS:// тоже верный. Разрешаем список схем, а не запрещаем плохие: всех плохих не перечислить.",
    "tests": [
     {
      "input": "sho.rt\n5\nhttps://python.org/docs?a=1\njavascript:alert(1)\nHTTPS://SHO.RT:443/abcd\nhttp:///path\nhttps://a.ru/my file",
      "expected": "да\nсхема\nнаш сайт\nнет имени\nпробел"
     },
     {
      "input": "Example.com\n3\nhttp://example.com.evil.ru/\nhttp://user@example.com/\npython.org",
      "expected": "да\nнаш сайт\nсхема"
     },
     {
      "input": "s.io\n1\nhttp://s.iona/",
      "expected": "да"
     }
    ]
   },
   {
    "q": "Опишите модель короткой ссылки. Объект db, импорты Mapped, mapped_column и String уже есть.\n\nЧто нужно написать:\nКласс Link — наследник db.Model со столбцами:\nid — целое число, первичный ключ;\ncode — строка до 20 символов, обязательная и уникальная;\nurl — строка до 2000 символов, обязательная;\nclicks — целое число, по умолчанию 0.\nПодойдёт запись через Mapped или через db.Column.",
    "lang": "text",
    "starter": "class Link(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    code: Mapped[str]",
    "solution": "class Link(db.Model):\n    id: Mapped[int] = mapped_column(primary_key=True)\n    code: Mapped[str] = mapped_column(String(20), unique=True)\n    url: Mapped[str] = mapped_column(String(2000))\n    clicks: Mapped[int] = mapped_column(default=0)",
    "method": "Главное здесь — unique=True. Именно база решает спор двух одновременных запросов, проверка в Python такой спор проиграет. Заодно уникальность создаёт индекс, и поиск по коду остаётся быстрым при миллионах ссылок.",
    "tests": [
     {
      "check": "has(/^code\\s*:\\s*Mapped\\[\\s*str\\s*\\]\\s*=\\s*(db\\.)?mapped_column\\((?![^\\n]*nullable\\s*=\\s*True)(?=[^\\n]*unique\\s*=\\s*True)[^\\n]*String\\(\\s*(length\\s*=\\s*)?20\\s*\\)/m) || has(/^code\\s*=\\s*db\\.Column\\((?=[^\\n]*unique\\s*=\\s*True)(?=[^\\n]*nullable\\s*=\\s*False)\\s*db\\.String\\(\\s*(length\\s*=\\s*)?20\\s*\\)/m)",
      "label": "Код: до 20 символов, обязательный и уникальный"
     },
     {
      "check": "has(/^url\\s*:\\s*Mapped\\[\\s*str\\s*\\]\\s*=\\s*(db\\.)?mapped_column\\((?![^\\n]*nullable\\s*=\\s*True)[^\\n]*String\\(\\s*(length\\s*=\\s*)?2000\\s*\\)/m) || has(/^url\\s*=\\s*db\\.Column\\((?=[^\\n]*nullable\\s*=\\s*False)\\s*db\\.String\\(\\s*(length\\s*=\\s*)?2000\\s*\\)/m)",
      "label": "Адрес: до 2000 символов, обязательный"
     },
     {
      "check": "has(/^class Link\\(\\s*db\\.Model\\s*\\)\\s*:/m) && has(/^id\\b[^\\n]*primary_key\\s*=\\s*True/m) && has(/^clicks\\s*(:\\s*Mapped\\[\\s*int\\s*\\]\\s*=\\s*(db\\.)?mapped_column\\(|=\\s*db\\.Column\\(\\s*db\\.Integer)[^\\n]*default\\s*=\\s*0\\b/m)",
      "label": "Класс, первичный ключ и счётчик с нуля"
     }
    ]
   },
   {
    "q": "Выдавайте коды с учётом занятых. Генератор случайных кодов заменён готовым списком: он отдаёт коды по очереди.\n\nЗапрос «auto» берёт у генератора код; если он занят, берёт следующий, но всего не больше 3 попыток. Запрос «want код» просит определённый код. Он подходит, если в нём от 4 до 20 знаков, только латинские буквы, цифры, «-» и «_», и он не входит в запретный список api, health, static, admin (регистр не важен).\n\nВходные данные:\nВ первой строке — коды генератора через пробел; их хватит на все запросы. Во второй — целое число n (от 1 до 50). Далее n запросов.\n\nВыходные данные:\nДля каждого запроса — «201 код», «409» (код занят), «422» (код не подходит) или «503» (3 попытки не удались).",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nRESERVED = {\"api\", \"health\", \"static\", \"admin\"}\ngenerator = iter(input().split())\ntaken = set()\n\ndef save(code):\n    if code in taken:\n        return False\n    taken.add(code)\n    return True\n\ndef auto():\n    for _ in range(3):\n        code = next(generator)\n        if save(code):\n            return f\"201 {code}\"\n    return \"503\"\n\ndef want(code):\n    if not re.fullmatch(r\"[A-Za-z0-9_-]{4,20}\", code) or code.lower() in RESERVED:\n        return \"422\"\n    return f\"201 {code}\" if save(code) else \"409\"\n\nfor _ in range(int(input())):\n    words = input().split()\n    print(auto() if words[0] == \"auto\" else want(words[1]))",
    "method": "Функция save играет роль базы с уникальным столбцом: она либо записывает, либо сообщает, что занято. Случайный код при совпадении молча меняют, а выбранный человеком — нет: он ждёт именно его. Число попыток ограничено, чтобы запрос не завис.",
    "tests": [
     {
      "input": "aaaa aaaa bbbb cccc aaaa bbbb\n4\nauto\nauto\nwant cccc\nauto",
      "expected": "201 aaaa\n201 bbbb\n201 cccc\n503"
     },
     {
      "input": "k1k1\n5\nwant Health\nwant my-shop\nwant my-shop\nwant abc\nauto",
      "expected": "422\n201 my-shop\n409\n422\n201 k1k1"
     },
     {
      "input": "zzzz\n2\nwant скидка\nwant shop!",
      "expected": "422\n422"
     }
    ]
   },
   {
    "q": "Посчитайте статистику переходов по дням для ссылки с кодом sale.\n\nТаблицы:\nlink — ссылки: id, code, url;\nclick — переходы: id, link_id (номер ссылки), day (дата в виде ГГГГ-ММ-ДД).\n\nВыходные данные:\nСтолбцы: день и число переходов в этот день. Только ссылка с кодом sale. Порядок: от нового дня к старому. Дни без переходов не нужны. Показывайте не больше семи последних дней.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT click.day, COUNT(*) AS clicks\nFROM click\nJOIN link ON link.id = click.link_id\nWHERE link.code = 'sale'\nGROUP BY click.day\nORDER BY click.day DESC\nLIMIT 7;",
    "method": "Группируем переходы по дню и считаем строки в группе. Даты вида ГГГГ-ММ-ДД правильно сортируются даже как текст. В проекте то же делает db.select с group_by, а индекс на link_id не даёт базе просматривать чужие переходы.",
    "tests": [
     {
      "setup": "CREATE TABLE link (id INTEGER PRIMARY KEY, code TEXT UNIQUE, url TEXT);\nCREATE TABLE click (id INTEGER PRIMARY KEY, link_id INTEGER, day TEXT);\nINSERT INTO link VALUES (1, 'sale', 'https://a.ru'), (2, 'docs', 'https://b.ru');\nINSERT INTO click VALUES (1, 1, '2027-01-02'), (2, 1, '2027-01-01'), (3, 2, '2027-01-02'), (4, 1, '2027-01-02');",
      "expected": "2027-01-02|2\n2027-01-01|1"
     },
     {
      "setup": "CREATE TABLE link (id INTEGER PRIMARY KEY, code TEXT UNIQUE, url TEXT);\nCREATE TABLE click (id INTEGER PRIMARY KEY, link_id INTEGER, day TEXT);\nINSERT INTO link VALUES (7, 'sale', 'https://a.ru');\nINSERT INTO click VALUES (1, 7, '2026-12-31'), (2, 7, '2027-01-05'), (3, 7, '2027-01-04'), (4, 7, '2027-01-03'), (5, 7, '2027-01-02'), (6, 7, '2027-01-01'), (7, 7, '2026-12-30'), (8, 7, '2026-12-29'), (9, 7, '2026-12-29');",
      "expected": "2027-01-05|1\n2027-01-04|1\n2027-01-03|1\n2027-01-02|1\n2027-01-01|1\n2026-12-31|1\n2026-12-30|1"
     },
     {
      "setup": "CREATE TABLE link (id INTEGER PRIMARY KEY, code TEXT UNIQUE, url TEXT);\nCREATE TABLE click (id INTEGER PRIMARY KEY, link_id INTEGER, day TEXT);\nINSERT INTO link VALUES (1, 'SALE', 'https://a.ru'), (2, 'sale', 'https://b.ru');\nINSERT INTO click VALUES (1, 1, '2027-01-02'), (2, 2, '2027-01-02'), (3, 1, '2027-01-01');",
      "expected": "2027-01-02|1"
     }
    ]
   },
   {
    "q": "Напишите страницу перехода по короткой ссылке. Блюпринт bp, объект db, модель Link с полями id, code, url и clicks, а также импорты уже есть.\n\nЧто нужно написать:\nФункцию follow для GET /<code>. Она находит ссылку по коду или отвечает 404. Затем увеличивает clicks так, чтобы при одновременных запросах не терялись переходы: прибавляет база, через db.update или присваивание выражения Link.clicks + 1. Сохраняет изменения и перенаправляет на адрес ссылки с кодом 302.",
    "lang": "text",
    "starter": "@bp.get(\"/<code>\")\ndef follow(code):\n    link = db.session.scalar(db.select(Link).where(Link.code == code))\n    link.clicks += 1\n    return redirect(link.url, code=301)",
    "solution": "@bp.get(\"/<code>\")\ndef follow(code):\n    link = db.first_or_404(db.select(Link).where(Link.code == code))\n    db.session.execute(db.update(Link).where(Link.id == link.id).values(clicks=Link.clicks + 1))\n    db.session.commit()\n    return redirect(link.url)",
    "method": "В начальном коде четыре ошибки: нет ответа 404, счётчик считает Python, нет commit, а код 301 браузер запомнит навсегда. Функция redirect по умолчанию отвечает 302, поэтому код можно не указывать. Второй верный способ — записать link.clicks = Link.clicks + 1 и вызвать commit.",
    "tests": [
     {
      "check": "has(/db\\.(first_or_404|one_or_404)\\(/) || has(/first_or_404\\(/) || has(/if (not link|link is None)\\s*:\\s*\\n\\s*(return abort|abort)\\(\\s*404/)",
      "label": "Для неизвестного кода ответ 404"
     },
     {
      "check": "has(/(\\bclicks\\s*=\\s*|[\"']clicks[\"']\\s*:\\s*|Link\\.clicks\\s*:\\s*)Link\\.clicks \\+ 1/) && !has(/link\\.clicks\\s*\\+=|=\\s*link\\.clicks\\s*\\+/) && (t => { const a = t.search(/Link\\.clicks \\+ 1/), b = t.search(/db\\.session\\.commit\\(\\s*\\)/), c = t.search(/return redirect/); return a >= 0 && b > a && c > b; })(lines.join(\"\\n\"))",
      "label": "Прибавляет база, изменения сохранены"
     },
     {
      "check": "has(/return redirect\\(\\s*(link\\.)?url\\s*(,\\s*(code\\s*=\\s*)?302\\s*)?\\)/) && has(/def follow\\(\\s*code[^)]*\\)/)",
      "label": "Перенаправление с кодом 302"
     }
    ]
   },
   {
    "q": "Постройте отчёт о переходах по журналу. Каждая строка журнала: код ссылки, посетитель и источник — адрес страницы, с которой пришли, или «-», если источник неизвестен.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 200). Далее n строк: код, посетитель и источник через пробел. Источник — адрес вида https://имя/путь или «-».\n\nВыходные данные:\nДля каждого кода, по алфавиту, строка «код: переходов A, посетителей B, чаще всего ИМЯ». Посетителей считают без повторов. ИМЯ — имя сайта-источника, с которого пришли чаще всего; для «-» пишут «прямо»; при равенстве берут первое по алфавиту.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter, defaultdict\nfrom urllib.parse import urlsplit\n\nclicks = defaultdict(list)\nfor _ in range(int(input())):\n    code, visitor, source = input().split()\n    clicks[code].append((visitor, \"прямо\" if source == \"-\" else urlsplit(source).hostname))\n\nfor code in sorted(clicks):\n    visitors = {visitor for visitor, _ in clicks[code]}\n    sources = Counter(source for _, source in clicks[code])\n    best = min(sources, key=lambda name: (-sources[name], name))\n    print(f\"{code}: переходов {len(clicks[code])}, посетителей {len(visitors)}, чаще всего {best}\")",
    "method": "Разные страницы одного сайта — это один источник, поэтому из адреса берём только имя. Ключ с минусом ставит вперёд самое частое, а при равенстве сравнивает имена. Сам журнал велик, поэтому в настоящем сервисе такие отчёты считает фоновое задание.",
    "tests": [
     {
      "input": "5\nsale u1 https://vk.com/wall\nsale u2 https://vk.com/feed\nsale u1 https://ya.ru/\ndocs u1 -\ndocs u1 -",
      "expected": "docs: переходов 2, посетителей 1, чаще всего прямо\nsale: переходов 3, посетителей 2, чаще всего vk.com"
     },
     {
      "input": "2\na u1 https://b.ru/x\na u2 https://a.ru/y",
      "expected": "a: переходов 2, посетителей 2, чаще всего a.ru"
     },
     {
      "input": "3\nx u1 -\nx u2 https://t.me/c\nx u3 -",
      "expected": "x: переходов 3, посетителей 3, чаще всего прямо"
     }
    ]
   },
   {
    "q": "Напишите тест полного пути. Фикстура client уже есть в conftest.py.\n\nЧто нужно написать:\nФункцию test_link_works. Она создаёт ссылку: отправляет POST на /api/v1/links с JSON, где url равен https://example.com, а code равен test. Проверяет код ответа 201. Затем открывает /test и проверяет, что код ответа 302, а location равен https://example.com.",
    "lang": "text",
    "starter": "def test_link_works(client):\n    response = client.get(\"/test\")\n    assert response.status_code == 200",
    "solution": "def test_link_works(client):\n    created = client.post(\"/api/v1/links\", json={\"url\": \"https://example.com\", \"code\": \"test\"})\n    assert created.status_code == 201\n    response = client.get(\"/test\")\n    assert response.status_code == 302\n    assert response.location == \"https://example.com\"",
    "method": "Параметр json сам превратит словарь в тело и поставит нужный Content-Type. Клиент не идёт по перенаправлению, и это здесь удобно: проверяем и код, и адрес, а настоящий сайт example.com никто не открывает.",
    "tests": [
     {
      "check": "(t => /def test_link_works\\(\\s*client\\b/.test(t) && /client\\.post\\(\\s*[\"']\\/api\\/v1\\/links[\"']\\s*,\\s*json\\s*=/.test(t) && /([\"']url[\"']\\s*:|\\burl\\s*=)\\s*[\"']https:\\/\\/example\\.com[\"']/.test(t) && /([\"']code[\"']\\s*:|\\bcode\\s*=)\\s*[\"']test[\"']/.test(t))(lines.join(\" \"))",
      "label": "Ссылка создаётся через API в формате JSON"
     },
     {
      "check": "(t => { const a = t.search(/client\\.post\\(/), b = t.search(/assert [^\\n]*status_code == 201\\b/), c = t.search(/client\\.get\\(\\s*[\"']\\/test[\"']/); return a >= 0 && b > a && c > a; })(lines.join(\"\\n\"))",
      "label": "Проверен код 201, затем открыт /test"
     },
     {
      "check": "has(/assert [^\\n]*status_code == 302\\b/) && has(/assert [^\\n]*(location|headers\\[\\s*[\"']Location[\"']\\s*\\])\\s*==\\s*[\"']https:\\/\\/example\\.com[\"']/)",
      "label": "Проверены код 302 и адрес"
     }
    ]
   },
   {
    "q": "Определите ответ на переход по ссылке с ограничениями. У ссылки могут быть последний день работы и наибольшее число переходов.\n\nПравила по порядку: кода нет — 404; день позже последнего — 410; переходы уже исчерпаны — 410; иначе 302, и переход засчитывается.\nСсылка работает и в свой последний день.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк: код, последний день вида ГГГГ-ММ-ДД или «-», предел переходов или «-». Затем целое число m (от 1 до 100) и m строк: день и код.\n\nВыходные данные:\nДля каждого перехода — код ответа. Если это был последний разрешённый переход, добавьте « последний».",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import date\n\nlinks = {}\nfor _ in range(int(input())):\n    code, until, limit = input().split()\n    links[code] = {\n        \"until\": None if until == \"-\" else date.fromisoformat(until),\n        \"left\": None if limit == \"-\" else int(limit),\n    }\n\ndef follow(day, code):\n    link = links.get(code)\n    if link is None:\n        return \"404\"\n    if link[\"until\"] is not None and day > link[\"until\"]:\n        return \"410\"\n    if link[\"left\"] is None:\n        return \"302\"\n    if link[\"left\"] == 0:\n        return \"410\"\n    link[\"left\"] -= 1\n    return \"302 последний\" if link[\"left\"] == 0 else \"302\"\n\nfor _ in range(int(input())):\n    day, code = input().split()\n    print(follow(date.fromisoformat(day), code))",
    "method": "Храним не сделанные переходы, а оставшиеся: тогда проверка — сравнение с нулём. Отказ по сроку не тратит переходы. В базе такой предел тоже нужно проверять одним запросом UPDATE с условием left > 0, иначе два одновременных посетителя пройдут по последнему переходу оба.",
    "tests": [
     {
      "input": "3\nsale 2027-01-10 -\ngift - 2\ndocs - -\n6\n2027-01-10 sale\n2027-01-11 sale\n2027-01-11 gift\n2027-01-12 gift\n2027-01-13 gift\n2027-01-13 nope",
      "expected": "302\n410\n302\n302 последний\n410\n404"
     },
     {
      "input": "1\nonce 2026-12-31 1\n2\n2027-01-01 once\n2026-12-31 once",
      "expected": "410\n302 последний"
     },
     {
      "input": "1\na - 0\n2\n2027-01-01 a\n2027-01-01 b",
      "expected": "410\n404"
     }
    ]
   },
   {
    "q": "Соберите весь сервис в памяти. Ответ на каждый запрос — код и, если сказано, текст.\n\nЗапросы:\nPOST адрес [код] — создать ссылку. Адрес должен начинаться с http:// или https://, иначе «422». Если код указан и занят — «409». Если код не указан, берётся c1, c2, c3 и так далее: следующий номер, который ещё не занят. Ответ «201 код токен», где токен — t и номер созданной ссылки по порядку (t1, t2...);\nGET код — переход: «302 адрес» или «404»;\nSTATS код — «200 N», где N — число переходов, или «404»;\nDELETE код токен — «404», если кода нет; «401», если токен не от этой ссылки; иначе «204». После удаления код снова свободен.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 200). Далее n запросов. Слова разделены одним пробелом.\n\nВыходные данные:\nОтвет на каждый запрос в отдельной строке.",
    "lang": "python",
    "starter": "",
    "solution": "class Shortener:\n    def __init__(self):\n        self.links = {}\n        self.created = 0\n        self.number = 0\n\n    def free_code(self):\n        while True:\n            self.number += 1\n            code = f\"c{self.number}\"\n            if code not in self.links:\n                return code\n\n    def post(self, url, code=None):\n        if not url.startswith((\"http://\", \"https://\")):\n            return \"422\"\n        if code in self.links:\n            return \"409\"\n        code = code or self.free_code()\n        self.created += 1\n        self.links[code] = {\"url\": url, \"token\": f\"t{self.created}\", \"clicks\": 0}\n        return f\"201 {code} t{self.created}\"\n\n    def get(self, code):\n        if code not in self.links:\n            return \"404\"\n        self.links[code][\"clicks\"] += 1\n        return f\"302 {self.links[code]['url']}\"\n\n    def stats(self, code):\n        return f\"200 {self.links[code]['clicks']}\" if code in self.links else \"404\"\n\n    def delete(self, code, token):\n        if code not in self.links:\n            return \"404\"\n        if self.links[code][\"token\"] != token:\n            return \"401\"\n        del self.links[code]\n        return \"204\"\n\nservice = Shortener()\nroutes = {\"POST\": service.post, \"GET\": service.get, \"STATS\": service.stats, \"DELETE\": service.delete}\nfor _ in range(int(input())):\n    method, *args = input().split()\n    print(routes[method](*args))",
    "method": "Класс знает только правила и возвращает ответы, а чтение запросов лежит отдельно. Словарь routes заменяет цепочку условий — так же устроен выбор страницы во Flask. Номер автоматического кода и номер ссылки — разные счётчики: первый пропускает занятые коды.",
    "tests": [
     {
      "input": "7\nPOST https://a.ru\nPOST https://b.ru shop\nGET shop\nGET shop\nSTATS shop\nDELETE shop t1\nDELETE shop t2",
      "expected": "201 c1 t1\n201 shop t2\n302 https://b.ru\n302 https://b.ru\n200 2\n401\n204"
     },
     {
      "input": "7\nPOST ftp://a.ru\nPOST http://x.ru c1\nPOST http://y.ru\nPOST http://z.ru c1\nDELETE c1 t1\nPOST http://z.ru c1\nDELETE c1 t1",
      "expected": "422\n201 c1 t1\n201 c2 t2\n409\n204\n201 c1 t3\n401"
     },
     {
      "input": "3\nGET no\nSTATS no\nDELETE no t1",
      "expected": "404\n404\n404"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему для перехода выбрали код 302, а не 301?",
    "o": [
     "Код 301 браузер запомнит, и следующие переходы мы не увидим",
     "Код 301 разрешён только для картинок",
     "Код 302 работает быстрее на телефонах",
     "Flask не умеет отвечать кодом 301"
    ],
    "a": 0,
    "e": "Постоянное перенаправление хранится в браузере, и сервер выпадает из цепочки."
   },
   {
    "q": "Два запроса одновременно просят один и тот же код. Кто не даст создать дубликат?",
    "o": [
     "База данных, благодаря `unique=True`",
     "Функция `is_good_code`",
     "Модуль `secrets`",
     "Тестовый клиент"
    ],
    "a": 0,
    "e": "Проверка в Python может пройти у обоих запросов сразу, а ограничение базы — только у одного."
   },
   {
    "q": "Чем опасна запись `link.clicks += 1` при многих посетителях?",
    "o": [
     "Счётчик станет отрицательным",
     "Таблица перестанет открываться",
     "База сама удалит такую ссылку",
     "Одновременные переходы могут потеряться"
    ],
    "a": 3,
    "e": "Оба запроса прочитают старое число и запишут одинаковое новое. Прибавлять должна база."
   },
   {
    "q": "Почему код создаёт `secrets`, а не `random`?",
    "o": [
     "Модуль `random` не умеет выбирать буквы",
     "Коды из `secrets` никогда не повторяются",
     "Значения `secrets` нельзя предсказать",
     "Модуль `secrets` проверяет код в базе"
    ],
    "a": 2,
    "e": "Повторы возможны и там, и там, поэтому совпадения всё равно обрабатывают."
   },
   {
    "q": "Зачем запрещены коды `api` и `health`?",
    "o": [
     "В них слишком мало букв",
     "Эти адреса уже заняты самим сервисом",
     "Их не понимает браузер",
     "Такие слова запрещены в базе данных"
    ],
    "a": 1,
    "e": "Flask выберет точный адрес, и короткая ссылка с таким кодом никогда не сработает."
   },
   {
    "q": "Какой код ответа подходит для ссылки, срок которой истёк?",
    "o": [
     "410",
     "201",
     "401",
     "500"
    ],
    "a": 0,
    "e": "410 Gone означает: раньше было, но больше нет."
   },
   {
    "q": "Почему сервис не принимает адрес `javascript:alert(1)`?",
    "o": [
     "Это не адрес страницы, а код, который опасно запускать",
     "Он слишком короткий для сервиса",
     "В нём есть скобки, запрещённые в базе",
     "Такие адреса открываются только в Python"
    ],
    "a": 0,
    "e": "Разрешены только схемы http и https, всё остальное отклоняется."
   },
   {
    "q": "Что хранится в базе вместо токена владельца?",
    "o": [
     "Его хеш",
     "Сам токен открытым текстом",
     "Первая буква токена",
     "Пароль администратора"
    ],
    "a": 0,
    "e": "Если базу украдут, по хешу нельзя удалить чужие ссылки."
   },
   {
    "q": "Как в тесте проверить совпадение случайных кодов?",
    "o": [
     "Создать три триллиона ссылок",
     "Удалить из модели `unique=True`",
     "Запустить тест много раз подряд",
     "Подменить генератор через `monkeypatch`"
    ],
    "a": 3,
    "e": "Подмена отдаёт нужные коды по очереди, и редкий случай повторяется всегда."
   },
   {
    "q": "Чем на рабочем сервере заменяют `db.create_all()`?",
    "o": [
     "Миграциями Flask-Migrate",
     "Ручным созданием файла SQLite",
     "Командой `flask run --debug`",
     "Перезапуском Gunicorn"
    ],
    "a": 0,
    "e": "Миграции меняют уже существующие таблицы и сохраняют данные."
   }
  ]
 }
]);
